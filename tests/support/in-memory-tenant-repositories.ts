import {
  assertBranchUpdatable,
  assertCompanyUpdatable,
  assertSameTenant,
  assertTenantContext,
  BRANCH_STATUSES,
  COMPANY_STATUSES,
  createBranch,
  INITIAL_COMPANY_STATUS,
  isCompanyOpen,
  LifecycleTransitionError,
  parseBranchId,
  parseCompanyId,
  parseOneOf,
  parseTimestamp,
  RecordConflictError,
  RecordNotFoundError,
  restoreCompany,
  transitionBranchStatus,
  transitionCompanyStatus,
  type Branch,
  type BranchId,
  type BranchLifecycle,
  type BranchRepository,
  type Company,
  type CompanyId,
  type CompanyLifecycle,
  type CompanyRepository,
  type TenantContext,
} from '../../packages/shared-types/src/index';
import { TEST_TAX_ID_POLICY } from './fixtures';
import type { TenantRepositoryHarness } from './tenant-repository-contract';

/*
 * Implementação em memória EXCLUSIVA PARA TESTES. Não é persistência real, não sobrevive ao
 * processo e não deve ser importada por código de produção. Serve de referência executável
 * da suite de contrato, ao lado da implementação SQLite de `packages/database`. Replica à mão as
 * regras da migração 11 (criação em DRAFT, estabelecimentos em empresa aberta, `update` sem estado
 * e o canal de ciclo de vida); a suite de contrato garante a paridade com o SQLite.
 */

// Converte excepções síncronas em promessas rejeitadas, como numa implementação assíncrona real.
const settle = <T>(operation: () => T): Promise<T> =>
  new Promise<T>((resolve) => {
    resolve(operation());
  });

const parseInstant = (value: unknown): string => {
  try {
    return parseTimestamp(value, 'at');
  } catch (error) {
    throw new LifecycleTransitionError('invalid-instant', { cause: error });
  }
};

export const createInMemoryTenantRepositories = (): TenantRepositoryHarness => {
  const companies = new Map<CompanyId, Company>();
  const branches = new Map<BranchId, Branch>();

  const companyInTenant = (context: TenantContext, id: CompanyId): Company | undefined => {
    const company = companies.get(id);
    return company?.tenantId === context.tenantId ? company : undefined;
  };

  const branchInTenant = (context: TenantContext, id: BranchId): Branch | undefined => {
    const branch = branches.get(id);
    return branch?.tenantId === context.tenantId ? branch : undefined;
  };

  const assertBranchWritable = (context: TenantContext, branch: Branch): Company => {
    const company = companyInTenant(context, branch.companyId);
    if (!company) throw new RecordNotFoundError('Company');
    const codeTaken = [...branches.values()].some(
      (existing) =>
        existing.companyId === branch.companyId && existing.code === branch.code && existing.id !== branch.id,
    );
    if (codeTaken) throw new RecordConflictError('duplicate-branch-code');
    return company;
  };

  const companyRepository: CompanyRepository = {
    findById: (context, id) =>
      settle(() => {
        assertTenantContext(context);
        return companyInTenant(context, id);
      }),
    create: (context, candidate) =>
      settle(() => {
        assertTenantContext(context);
        const company = restoreCompany(candidate);
        assertSameTenant(context, company);
        if (companies.has(company.id)) throw new RecordConflictError('duplicate-id');
        if ([...companies.values()].some((existing) => existing.tenantId === context.tenantId)) {
          throw new RecordConflictError('tenant-already-has-company');
        }
        if (company.status !== INITIAL_COMPANY_STATUS) throw new RecordConflictError('company-not-draft');
        companies.set(company.id, company);
      }),
    update: (context, candidate) =>
      settle(() => {
        assertTenantContext(context);
        const company = restoreCompany(candidate);
        assertSameTenant(context, company);
        const current = companyInTenant(context, company.id);
        if (!current) throw new RecordNotFoundError('Company');
        assertCompanyUpdatable(current, company);
        companies.set(company.id, company);
      }),
  };

  const branchRepository: BranchRepository = {
    findById: (context, id) =>
      settle(() => {
        assertTenantContext(context);
        return branchInTenant(context, id);
      }),
    listByCompany: (context, companyId) =>
      settle(() => {
        assertTenantContext(context);
        return [...branches.values()]
          .filter((branch) => branch.tenantId === context.tenantId && branch.companyId === companyId)
          .sort((left, right) => (left.code < right.code ? -1 : left.code > right.code ? 1 : 0));
      }),
    create: (context, candidate) =>
      settle(() => {
        assertTenantContext(context);
        const branch = createBranch(candidate);
        assertSameTenant(context, branch);
        const company = assertBranchWritable(context, branch);
        if (branches.has(branch.id)) throw new RecordConflictError('duplicate-id');
        if (!isCompanyOpen(company.status)) throw new RecordConflictError('company-not-open');
        branches.set(branch.id, branch);
      }),
    update: (context, candidate) =>
      settle(() => {
        assertTenantContext(context);
        const branch = createBranch(candidate);
        assertSameTenant(context, branch);
        const current = branchInTenant(context, branch.id);
        if (!current) throw new RecordNotFoundError('Branch');
        assertBranchWritable(context, branch);
        assertBranchUpdatable(current, branch);
        branches.set(branch.id, branch);
      }),
  };

  const companyLifecycle: CompanyLifecycle = {
    changeStatus: (context, request) =>
      settle(() => {
        assertTenantContext(context);
        const id = parseCompanyId(request.id, 'id');
        const expected = parseOneOf(request.expected, COMPANY_STATUSES, 'expected');
        const next = parseOneOf(request.next, COMPANY_STATUSES, 'next');
        const at = parseInstant(request.at);
        const current = companyInTenant(context, id);
        if (!current) throw new RecordNotFoundError('Company');
        if (current.status !== expected) throw new LifecycleTransitionError('stale-status');
        if (expected === next) return { outcome: 'unchanged', record: current } as const;
        const record = transitionCompanyStatus(current, next, at, TEST_TAX_ID_POLICY);
        companies.set(id, record);
        return { outcome: 'applied', previous: expected, record } as const;
      }),
  };

  const branchLifecycle: BranchLifecycle = {
    changeStatus: (context, request) =>
      settle(() => {
        assertTenantContext(context);
        const id = parseBranchId(request.id, 'id');
        const expected = parseOneOf(request.expected, BRANCH_STATUSES, 'expected');
        const next = parseOneOf(request.next, BRANCH_STATUSES, 'next');
        const at = parseInstant(request.at);
        const current = branchInTenant(context, id);
        if (!current) throw new RecordNotFoundError('Branch');
        if (current.status !== expected) throw new LifecycleTransitionError('stale-status');
        if (expected === next) return { outcome: 'unchanged', record: current } as const;
        const company = companyInTenant(context, current.companyId);
        if (!company) throw new RecordNotFoundError('Company');
        const record = transitionBranchStatus(current, next, at, company.status);
        branches.set(id, record);
        return { outcome: 'applied', previous: expected, record } as const;
      }),
  };

  return {
    branches: branchRepository,
    companies: companyRepository,
    lifecycle: { branches: branchLifecycle, companies: companyLifecycle },
  };
};
