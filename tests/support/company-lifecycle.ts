import {
  createSqliteLifecyclePersistence,
  type SqliteDatabase,
} from '../../packages/database/src/index';
import {
  restoreCompany,
  type Branch,
  type BranchStatus,
  type Company,
  type CompanyRepository,
  type CompanyStatus,
  type LifecycleChannel,
  type TenantContext,
} from '../../packages/shared-types/src/index';
import { contextFor, TEST_TAX_ID_POLICY } from './fixtures';

/*
 * E1.07-D3-PD78-C2 (migração 11): a empresa só nasce em DRAFT e o estado só muda pelo canal interno de
 * ciclo de vida. Estes auxiliares EXCLUSIVOS DE TESTES persistem uma entidade já construída
 * (`newCompany()` continua a devolver uma empresa ACTIVE válida) percorrendo transições permitidas, para
 * que a linha guardada seja igual à entidade e as asserções existentes se mantenham.
 */

/** Canal de ciclo de vida sobre uma ligação, com a política fiscal fictícia dos testes. */
export const testLifecycle = (database: SqliteDatabase): LifecycleChannel =>
  createSqliteLifecyclePersistence(database, { taxIdPolicy: TEST_TAX_ID_POLICY });

/** Caminho permitido desde DRAFT até cada estado (DP-PD78-07). */
const PATH_FROM_DRAFT: Readonly<Record<CompanyStatus, readonly CompanyStatus[]>> = Object.freeze({
  DRAFT: [],
  ACTIVE: ['ACTIVE'],
  SUSPENDED: ['ACTIVE', 'SUSPENDED'],
  INACTIVE: ['INACTIVE'],
});

/**
 * Cria `company` em DRAFT pelo repositório e leva-a ao seu estado pelo canal; as transições usam
 * `company.updatedAt`, pelo que o registo guardado fica igual a `company`.
 */
export const persistCompany = async (
  companies: CompanyRepository,
  lifecycle: LifecycleChannel,
  company: Company,
  context: TenantContext = contextFor(company.tenantId),
): Promise<Company> => {
  await companies.create(context, restoreCompany({ ...company, status: 'DRAFT', updatedAt: company.createdAt }));
  let status: CompanyStatus = 'DRAFT';
  for (const next of PATH_FROM_DRAFT[company.status]) {
    await lifecycle.companies.changeStatus(context, { at: company.updatedAt, expected: status, id: company.id, next });
    status = next;
  }
  return company;
};

/** Muda o estado de uma empresa pelo canal e devolve o registo guardado. */
export const changeCompanyStatus = async (
  lifecycle: LifecycleChannel,
  company: Company,
  next: CompanyStatus,
  at: Date | string,
  context: TenantContext = contextFor(company.tenantId),
): Promise<Company> =>
  (await lifecycle.companies.changeStatus(context, { at, expected: company.status, id: company.id, next })).record;

/** Muda o estado de um estabelecimento pelo canal e devolve o registo guardado. */
export const changeBranchStatus = async (
  lifecycle: LifecycleChannel,
  branch: Branch,
  next: BranchStatus,
  at: Date | string,
  context: TenantContext = contextFor(branch.tenantId),
): Promise<Branch> =>
  (await lifecycle.branches.changeStatus(context, { at, expected: branch.status, id: branch.id, next })).record;
