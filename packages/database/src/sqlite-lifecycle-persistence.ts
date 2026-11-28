import type Database from 'better-sqlite3';

import {
  assertTenantContext,
  BRANCH_STATUSES,
  COMPANY_STATUSES,
  EMPTY_TAX_ID_POLICY,
  LifecycleTransitionError,
  parseBranchId,
  parseCompanyId,
  parseOneOf,
  parseTimestamp,
  RecordNotFoundError,
  transitionBranchStatus,
  transitionCompanyStatus,
  type BranchLifecycle,
  type CompanyLifecycle,
  type LifecycleChannel,
  type TaxIdPolicy,
  type TenantContext,
} from '@kil-business/shared-types';

import { isSqliteBusy, type SqliteDatabase } from './connection.js';
import { BRANCH_COLUMNS, COMPANY_COLUMNS, toBranch, toCompany } from './sqlite-rows.js';
import { prepareAll, settle } from './sqlite-support.js';

export interface SqliteLifecyclePersistenceOptions {
  /**
   * Política fiscal aplicada a qualquer entrada em `ACTIVE` (D-024, D-030). Dependência explícita:
   * o tipo exige-a. Em execução, a sua ausência é substituída por `EMPTY_TAX_ID_POLICY` (falha
   * fechada) e uma política inválida faz falhar a activação; nunca a contorna.
   */
  readonly taxIdPolicy: TaxIdPolicy;
}

export type SqliteLifecyclePersistence = LifecycleChannel;

// Compare-and-set: só altera a linha se o estado ainda for o esperado; o tenant filtra sempre.
const SQL = {
  companyById: `SELECT ${COMPANY_COLUMNS} FROM companies WHERE tenant_id = @tenantId AND id = @id`,
  branchById: `SELECT ${BRANCH_COLUMNS} FROM branches WHERE tenant_id = @tenantId AND id = @id`,
  companyStatus: 'UPDATE companies SET status = @next, updated_at = @at WHERE tenant_id = @tenantId AND id = @id AND status = @expected',
  branchStatus: `UPDATE branches SET status = @next, updated_at = @at
    WHERE tenant_id = @tenantId AND id = @id AND company_id = @companyId AND status = @expected`,
} as const;

interface ParsedRequest<Id, Status> {
  readonly id: Id;
  readonly expected: Status;
  readonly next: Status;
  readonly at: string;
}

const parseRequest = <Id, const Statuses extends readonly string[]>(
  request: unknown,
  parseId: (value: unknown, field: string) => Id,
  statuses: Statuses,
): ParsedRequest<Id, Statuses[number]> => {
  const candidate = (typeof request === 'object' && request !== null ? request : {}) as Record<string, unknown>;
  const id = parseId(candidate['id'], 'id');
  const expected = parseOneOf(candidate['expected'], statuses, 'expected');
  const next = parseOneOf(candidate['next'], statuses, 'next');
  let at: string;
  try {
    at = parseTimestamp(candidate['at'], 'at');
  } catch (error) {
    throw new LifecycleTransitionError('invalid-instant', { cause: error });
  }
  return { at, expected, id, next };
};

/**
 * Composição INTERNA de persistência para transições controladas de estado (migração 11,
 * E1.07-D3-PD78-C2; DP-C2P-06, RV-C2PM-01). Não é exposta pelo serviço local nem entregue em
 * `TenantStores`, e não verifica autoridade: os consumidores serão as operações autorizadas da D3-A.
 *
 * Cada `changeStatus` corre numa transacção `IMMEDIATE` própria: lê de novo o registo no tenant,
 * compara o estado esperado ANTES da tabela de transições (uma corrida nunca aparece como transição
 * proibida), aplica as regras puras do domínio e escreve com compare-and-set. O evento de histórico
 * é escrito pelo trigger, na mesma instrução.
 */
export const createSqliteLifecyclePersistence = (
  database: SqliteDatabase,
  options: SqliteLifecyclePersistenceOptions,
): SqliteLifecyclePersistence => {
  const statements: Record<keyof typeof SQL, Database.Statement> = prepareAll(database, SQL);
  // Lida uma vez, na composição: alterações posteriores ao objecto de opções não têm efeito.
  const taxIdPolicy: TaxIdPolicy = (options as Partial<SqliteLifecyclePersistenceOptions> | undefined)?.taxIdPolicy ?? EMPTY_TAX_ID_POLICY;

  const immediate = <T>(operation: () => T): Promise<T> =>
    settle(() => {
      try {
        return database.transaction(operation).immediate();
      } catch (error) {
        if (isSqliteBusy(error)) throw new LifecycleTransitionError('concurrent-change', { cause: error });
        throw error;
      }
    });

  const read = <T>(statement: Database.Statement, context: TenantContext, id: string, convert: (row: unknown) => T): T | undefined => {
    const row: unknown = statement.get({ id, tenantId: context.tenantId });
    return row === undefined ? undefined : convert(row);
  };

  const companies: CompanyLifecycle = {
    changeStatus: (context, request) =>
      immediate(() => {
        assertTenantContext(context);
        const { at, expected, id, next } = parseRequest(request, parseCompanyId, COMPANY_STATUSES);
        const current = read(statements.companyById, context, id, toCompany);
        if (!current) throw new RecordNotFoundError('Company');
        if (current.status !== expected) throw new LifecycleTransitionError('stale-status');
        if (expected === next) return { outcome: 'unchanged', record: current } as const;
        const target = transitionCompanyStatus(current, next, at, taxIdPolicy);
        const result = statements.companyStatus.run({ at: target.updatedAt, expected, id, next, tenantId: context.tenantId });
        if (result.changes !== 1) throw new LifecycleTransitionError('concurrent-change');
        const record = read(statements.companyById, context, id, toCompany);
        if (!record) throw new LifecycleTransitionError('concurrent-change');
        return { outcome: 'applied', previous: expected, record } as const;
      }),
  };

  const branches: BranchLifecycle = {
    changeStatus: (context, request) =>
      immediate(() => {
        assertTenantContext(context);
        const { at, expected, id, next } = parseRequest(request, parseBranchId, BRANCH_STATUSES);
        const current = read(statements.branchById, context, id, toBranch);
        if (!current) throw new RecordNotFoundError('Branch');
        if (current.status !== expected) throw new LifecycleTransitionError('stale-status');
        if (expected === next) return { outcome: 'unchanged', record: current } as const;
        const company = read(statements.companyById, context, current.companyId, toCompany);
        if (!company) throw new RecordNotFoundError('Company');
        const target = transitionBranchStatus(current, next, at, company.status);
        const result = statements.branchStatus.run({
          at: target.updatedAt,
          companyId: current.companyId,
          expected,
          id,
          next,
          tenantId: context.tenantId,
        });
        if (result.changes !== 1) throw new LifecycleTransitionError('concurrent-change');
        const record = read(statements.branchById, context, id, toBranch);
        if (!record) throw new LifecycleTransitionError('concurrent-change');
        return { outcome: 'applied', previous: expected, record } as const;
      }),
  };

  return Object.freeze({ branches: Object.freeze(branches), companies: Object.freeze(companies) });
};
