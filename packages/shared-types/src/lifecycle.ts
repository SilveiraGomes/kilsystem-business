import { createBranch, type Branch, type BranchStatus } from './branch.js';
import { restoreCompany, type Company, type CompanyStatus } from './company.js';
import { LifecycleTransitionError, RecordConflictError } from './errors.js';
import type { BranchId, CompanyId } from './identifiers.js';
import { assertValidTaxId, type TaxIdPolicy } from './tax-identification.js';
import type { TenantContext } from './tenant-context.js';
import { parseTimestamp, type Timestamp } from './validation.js';

/*
 * Ciclo de vida empresarial (migração 11, E1.07-D3-PD78-C2; DP-PD78-07, DP-PD78-08, DP-C2P-01 a 04).
 * Regras puras: não verificam autoridade (D-146), não escrevem nem conhecem a concorrência. A base
 * impõe as mesmas regras por triggers (defesa em profundidade); a validação fiscal só existe aqui.
 */

/** Estado inicial e único ponto de entrada de uma empresa; nenhuma transição volta a ele (DP-C2P-02). */
export const INITIAL_COMPANY_STATUS = 'DRAFT' satisfies CompanyStatus;

/**
 * Sete transições empresariais (DP-PD78-07, DP-C2P-01). Congelada, também em cada lista (PD-64).
 * `INACTIVE → ACTIVE` é a reactivação controlada: revalida o NIF e terá autoridade própria (D3-A).
 */
export const COMPANY_STATUS_TRANSITIONS: Readonly<Record<CompanyStatus, readonly CompanyStatus[]>> = Object.freeze({
  DRAFT: Object.freeze(['ACTIVE', 'INACTIVE'] as const),
  ACTIVE: Object.freeze(['SUSPENDED', 'INACTIVE'] as const),
  SUSPENDED: Object.freeze(['ACTIVE', 'INACTIVE'] as const),
  INACTIVE: Object.freeze(['ACTIVE'] as const),
});

/** Desactivação sempre permitida; reactivação só com a empresa aberta (DP-PD78-08). Congelada. */
export const BRANCH_STATUS_TRANSITIONS: Readonly<Record<BranchStatus, readonly BranchStatus[]>> = Object.freeze({
  ACTIVE: Object.freeze(['INACTIVE'] as const),
  INACTIVE: Object.freeze(['ACTIVE'] as const),
});

/** Estados da empresa em que se criam ou reactivam estabelecimentos (DP-PD78-08). Congelada. */
export const OPEN_COMPANY_STATUSES: readonly CompanyStatus[] = Object.freeze(['DRAFT', 'ACTIVE'] as const);

export const isCompanyTransitionAllowed = (from: CompanyStatus, to: CompanyStatus): boolean =>
  COMPANY_STATUS_TRANSITIONS[from].includes(to);

export const isBranchTransitionAllowed = (from: BranchStatus, to: BranchStatus): boolean =>
  BRANCH_STATUS_TRANSITIONS[from].includes(to);

export const isCompanyOpen = (status: CompanyStatus): boolean => OPEN_COMPANY_STATUSES.includes(status);

/** Instante de uma transição: ISO 8601 válido e não anterior à criação do registo. */
export const parseTransitionInstant = (at: unknown, createdAt: Timestamp): Timestamp => {
  let instant: Timestamp;
  try {
    instant = parseTimestamp(at, 'at');
  } catch (error) {
    throw new LifecycleTransitionError('invalid-instant', { cause: error });
  }
  if (Date.parse(instant) < Date.parse(createdAt)) throw new LifecycleTransitionError('invalid-instant');
  return instant;
};

/**
 * Entrada em `ACTIVE` (activação ou reactivação): o NIF tem de cumprir a regra da jurisdição
 * (D-024, D-030). Falha fechada: sem política, política sem regra, política inválida ou que lance,
 * a entrada é recusada; nenhuma regra fiscal é inventada aqui (PD-09).
 */
const assertActivationAllowed = (company: Company, policy: TaxIdPolicy): void => {
  try {
    assertValidTaxId(company.jurisdiction, company.nif, policy);
  } catch (error) {
    throw new LifecycleTransitionError('tax-id-policy-failed', { cause: error });
  }
};

/** Aplica uma transição permitida da empresa; recusa pares fora da tabela (não verifica autoridade). */
export const transitionCompanyStatus = (
  company: Company,
  next: CompanyStatus,
  at: unknown,
  policy: TaxIdPolicy,
): Company => {
  if (!isCompanyTransitionAllowed(company.status, next)) throw new LifecycleTransitionError('transition-not-allowed');
  const updatedAt = parseTransitionInstant(at, company.createdAt);
  if (next === 'ACTIVE') assertActivationAllowed(company, policy);
  return restoreCompany({ ...company, status: next, updatedAt });
};

/** Aplica uma transição do estabelecimento; a reactivação exige a empresa aberta (DP-PD78-08). */
export const transitionBranchStatus = (
  branch: Branch,
  next: BranchStatus,
  at: unknown,
  companyStatus: CompanyStatus,
): Branch => {
  if (!isBranchTransitionAllowed(branch.status, next)) throw new LifecycleTransitionError('transition-not-allowed');
  const updatedAt = parseTransitionInstant(at, branch.createdAt);
  if (next === 'ACTIVE' && !isCompanyOpen(companyStatus)) throw new LifecycleTransitionError('company-not-open');
  return createBranch({ ...branch, status: next, updatedAt });
};

/**
 * Regras do `update` comum de uma empresa (migração 11), comuns a todas as implementações de
 * `CompanyRepository`: `createdAt` imutável; estado igual ao guardado (`status-mismatch`); fora de
 * `DRAFT`, jurisdição fixa (DP-PD78-05) e NIF definido preservado (D-055, DP-C2P-04). Um NIF
 * ausente pode ser definido fora de `DRAFT` (rascunho abandonado, empresa herdada da v10).
 */
export const assertCompanyUpdatable = (current: Company, candidate: Company): void => {
  if (current.createdAt !== candidate.createdAt) throw new RecordConflictError('immutable-field');
  if (current.status !== candidate.status) throw new RecordConflictError('status-mismatch');
  if (current.status === INITIAL_COMPANY_STATUS) return;
  if (current.jurisdiction !== candidate.jurisdiction) throw new RecordConflictError('immutable-field');
  if (current.nif !== undefined && current.nif !== candidate.nif) throw new RecordConflictError('immutable-field');
};

/** Regras do `update` comum de um estabelecimento: criação e sector imutáveis; estado igual ao guardado. */
export const assertBranchUpdatable = (current: Branch, candidate: Branch): void => {
  if (current.createdAt !== candidate.createdAt || current.sectorType !== candidate.sectorType) {
    throw new RecordConflictError('immutable-field');
  }
  if (current.status !== candidate.status) throw new RecordConflictError('status-mismatch');
};

/** Pedido de transição com compare-and-set: `expected` é o estado que o chamador leu. */
export interface StatusTransitionRequest<Id, Status> {
  readonly id: Id;
  readonly expected: Status;
  readonly next: Status;
  readonly at: Date | string;
}

/**
 * `applied`: a transição foi escrita (com o evento `TRANSITION`). `unchanged`: `expected === next`
 * e o estado guardado é esse; nada é escrito e não há evento (regra 1 da §5.1).
 */
export type StatusTransitionResult<Entity, Status> =
  | { readonly outcome: 'applied'; readonly previous: Status; readonly record: Entity }
  | { readonly outcome: 'unchanged'; readonly record: Entity };

/**
 * Canal INTERNO de ciclo de vida (DP-C2P-06, RV-C2PM-01). Não pertence a `CompanyRepository`,
 * `BranchRepository` nem a `TenantStores`, e o serviço local não o expõe: sem autoridade (D3-A),
 * uma transição exposta seria autoridade implícita. Erros:
 * - contexto inválido: `TenantContextError`; pedido malformado: `DomainValidationError`;
 * - registo inexistente ou de outro tenant: `RecordNotFoundError`;
 * - recusas de ciclo de vida: `LifecycleTransitionError` com o motivo tipado.
 */
export interface CompanyLifecycle {
  changeStatus(
    context: TenantContext,
    request: StatusTransitionRequest<CompanyId, CompanyStatus>,
  ): Promise<StatusTransitionResult<Company, CompanyStatus>>;
}

export interface BranchLifecycle {
  changeStatus(
    context: TenantContext,
    request: StatusTransitionRequest<BranchId, BranchStatus>,
  ): Promise<StatusTransitionResult<Branch, BranchStatus>>;
}

export interface LifecycleChannel {
  readonly companies: CompanyLifecycle;
  readonly branches: BranchLifecycle;
}
