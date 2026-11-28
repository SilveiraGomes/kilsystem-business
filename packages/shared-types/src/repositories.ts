import type { Branch } from './branch.js';
import type { Company } from './company.js';
import { TenantMismatchError } from './errors.js';
import type { BranchId, CompanyId, TenantId } from './identifiers.js';
import type { TenantContext } from './tenant-context.js';

/*
 * Contratos de repositório multiempresa. Todas as implementações (memória em testes,
 * SQLite e PostgreSQL em etapas futuras) devem garantir:
 *
 * - contexto ausente ou inválido: `TenantContextError`;
 * - registo cujo `tenantId` difere do contexto: `TenantMismatchError`;
 * - leitura de registo de outro tenant: `undefined`, indistinguível de inexistente;
 * - alteração de registo de outro tenant: `RecordNotFoundError`, sem revelar a existência do registo;
 * - registo estruturalmente inválido (ex.: objecto forjado): `DomainValidationError`;
 * - identificador repetido: `RecordConflictError('duplicate-id')`;
 * - `createdAt` alterado numa actualização: `RecordConflictError('immutable-field')`.
 *
 * Empresas e estabelecimentos nunca são eliminados nem substituídos (D-222, D-253): os contratos
 * não têm eliminação física e a base recusa-a (migração 10). Um registo deixa de operar por
 * alteração do estado, nunca por remoção; os identificadores nunca são reutilizados.
 *
 * Ciclo de vida (migração 11): estes contratos não mudam estados. `update` com um estado diferente
 * do guardado é recusado (`status-mismatch`); as transições passam só pelo canal interno
 * (`CompanyLifecycle`/`BranchLifecycle`), que não faz parte destes contratos (DP-C2P-06).
 */

export interface CompanyRepository {
  findById(context: TenantContext, id: CompanyId): Promise<Company | undefined>;
  /**
   * Recusa um segundo registo no mesmo tenant (D-016, D-023) com `RecordConflictError`; depois das
   * verificações de identidade, recusa criar fora de `DRAFT` (`company-not-draft`, DP-C2P-02).
   */
  create(context: TenantContext, company: Company): Promise<void>;
  /**
   * Altera dados não identificadores. Recusa `status` diferente do guardado (`status-mismatch`) e,
   * fora de `DRAFT`, a jurisdição alterada e um NIF definido alterado ou removido
   * (`immutable-field`; DP-PD78-05, DP-C2P-04).
   */
  update(context: TenantContext, company: Company): Promise<void>;
}

export interface BranchRepository {
  findById(context: TenantContext, id: BranchId): Promise<Branch | undefined>;
  /** Ordenados por código. */
  listByCompany(context: TenantContext, companyId: CompanyId): Promise<readonly Branch[]>;
  /**
   * Exige que a empresa indicada exista no tenant do contexto (`RecordNotFoundError`), que esteja
   * `DRAFT` ou `ACTIVE` (`RecordConflictError('company-not-open')`, DP-PD78-08) e que o código
   * normalizado seja único na empresa (`RecordConflictError('duplicate-branch-code')`, D-026).
   */
  create(context: TenantContext, branch: Branch): Promise<void>;
  /**
   * Exige a empresa no tenant e o código livre; o código nunca é tomado de outro estabelecimento.
   * O sector é imutável (`RecordConflictError('immutable-field')`, DP-PD78-04) e o estado não muda
   * (`status-mismatch`, migração 11).
   */
  update(context: TenantContext, branch: Branch): Promise<void>;
}

export const assertSameTenant = (
  context: TenantContext,
  record: { readonly tenantId: TenantId },
): void => {
  if (record.tenantId !== context.tenantId) throw new TenantMismatchError();
};
