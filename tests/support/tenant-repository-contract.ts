import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  COMPANY_STATUSES,
  createBranch,
  deactivateBranch,
  deactivateCompany,
  DomainValidationError,
  LifecycleTransitionError,
  RecordNotFoundError,
  restoreCompany,
  SECTOR_TYPES,
  TenantContextError,
  TenantMismatchError,
  type Branch,
  type BranchRepository,
  type Company,
  type CompanyLifecycle,
  type CompanyRepository,
  type CompanyStatus,
  type LifecycleChannel,
  type TenantContext,
} from '../../packages/shared-types/src/index';
import { changeBranchStatus, changeCompanyStatus, persistCompany } from './company-lifecycle';
import { branchInput, contextFor, CREATED_AT, newCompany, newId, UPDATED_AT } from './fixtures';

export interface TenantRepositories {
  readonly companies: CompanyRepository;
  readonly branches: BranchRepository;
  /** Canal interno de ciclo de vida (migração 11); não pertence aos repositórios (DP-C2P-06). */
  readonly lifecycle: LifecycleChannel;
}

export interface TenantRepositoryHarness extends TenantRepositories {
  /** Liberta recursos (ex.: fecha a ligação e apaga a base temporária). */
  readonly dispose?: () => void | Promise<void>;
}

interface Scenario {
  readonly contextA: TenantContext;
  readonly contextB: TenantContext;
  readonly companyA: Company;
  readonly companyB: Company;
  readonly pharmacyA: Branch;
  readonly restaurantA: Branch;
  readonly supermarketB: Branch;
}

const seed = async ({ branches, companies, lifecycle }: TenantRepositories): Promise<Scenario> => {
  const companyA = newCompany({ legalName: 'Tenant A, Lda.' });
  const companyB = newCompany({ legalName: 'Tenant B, Lda.' });
  const contextA = contextFor(companyA.tenantId);
  const contextB = contextFor(companyB.tenantId);
  const pharmacyA = createBranch(branchInput(companyA, { code: 'A-FAR', sectorType: 'PHARMACY' }));
  const restaurantA = createBranch(branchInput(companyA, { code: 'A-RES', sectorType: 'RESTAURANT' }));
  const supermarketB = createBranch(branchInput(companyB, { code: 'B-SUP', sectorType: 'SUPERMARKET' }));

  // Migração 11: criadas em DRAFT e activadas pelo canal; os registos guardados são iguais a companyA/B.
  await persistCompany(companies, lifecycle, companyA, contextA);
  await persistCompany(companies, lifecycle, companyB, contextB);
  await branches.create(contextA, pharmacyA);
  await branches.create(contextA, restaurantA);
  await branches.create(contextB, supermarketB);

  return { companyA, companyB, contextA, contextB, pharmacyA, restaurantA, supermarketB };
};

/**
 * Suite de contrato reutilizável: qualquer implementação de repositório multiempresa
 * (memória, SQLite, PostgreSQL) deve passar exactamente estes testes (D-021).
 */
export const describeTenantRepositoryContract = (
  implementation: string,
  createRepositories: () => TenantRepositoryHarness | Promise<TenantRepositoryHarness>,
): void => {
  describe(`Multi-tenant repository contract (${implementation})`, () => {
    let repositories: TenantRepositoryHarness;
    let scenario: Scenario;

    beforeEach(async () => {
      repositories = await createRepositories();
      scenario = await seed(repositories);
    });

    afterEach(async () => {
      await repositories.dispose?.();
    });

    describe('positive isolation', () => {
      it('lets each tenant read its own company and branches', async () => {
        const { companyA, companyB, contextA, contextB, pharmacyA, supermarketB } = scenario;

        await expect(repositories.companies.findById(contextA, companyA.id)).resolves.toEqual(companyA);
        await expect(repositories.companies.findById(contextB, companyB.id)).resolves.toEqual(companyB);
        await expect(repositories.branches.findById(contextA, pharmacyA.id)).resolves.toEqual(pharmacyA);
        await expect(repositories.branches.findById(contextB, supermarketB.id)).resolves.toEqual(supermarketB);
      });

      it('allows updates within the same tenant', async () => {
        const { companyA, contextA, pharmacyA } = scenario;
        const renamedCompany = newCompany({ ...companyA, tradeName: 'Marca A', updatedAt: UPDATED_AT });
        const renamedBranch = createBranch({ ...pharmacyA, name: 'Farmácia Central', updatedAt: UPDATED_AT });

        await repositories.companies.update(contextA, renamedCompany);
        await repositories.branches.update(contextA, renamedBranch);

        await expect(repositories.companies.findById(contextA, companyA.id)).resolves.toEqual(renamedCompany);
        await expect(repositories.branches.findById(contextA, pharmacyA.id)).resolves.toEqual(renamedBranch);
      });

      it('keeps exactly one company per tenant (D-016, D-023)', async () => {
        const { companyA, contextA } = scenario;
        const second = newCompany({ tenantId: companyA.tenantId });

        await expect(repositories.companies.create(contextA, second)).rejects.toMatchObject({
          reason: 'tenant-already-has-company',
        });
      });

      it('rejects identifiers that already exist', async () => {
        const { companyA, contextA, pharmacyA } = scenario;
        const sameCompanyId = newCompany({ id: companyA.id });
        const sameBranchId = createBranch(branchInput(companyA, { code: 'A-NEW', id: pharmacyA.id }));

        await expect(
          repositories.companies.create(contextFor(sameCompanyId.tenantId), sameCompanyId),
        ).rejects.toMatchObject({ reason: 'duplicate-id' });
        await expect(repositories.branches.create(contextA, sameBranchId)).rejects.toMatchObject({
          reason: 'duplicate-id',
        });
      });

      it('rejects changes to the creation timestamp', async () => {
        const { companyA, contextA, pharmacyA } = scenario;
        const earlier = '2026-01-01T00:00:00.000Z';

        await expect(
          repositories.companies.update(contextA, newCompany({ ...companyA, createdAt: earlier })),
        ).rejects.toMatchObject({ reason: 'immutable-field' });
        await expect(
          repositories.branches.update(contextA, createBranch({ ...pharmacyA, createdAt: earlier })),
        ).rejects.toMatchObject({ reason: 'immutable-field' });
      });

      it('re-validates records instead of trusting forged objects', async () => {
        const { companyA, contextA, pharmacyA } = scenario;
        const forgedCompany = { ...companyA, status: 'DELETED' } as unknown as Company;
        const forgedBranch = { ...pharmacyA, sectorType: 'CASINO' } as unknown as Branch;

        await expect(repositories.companies.update(contextA, forgedCompany)).rejects.toBeInstanceOf(
          DomainValidationError,
        );
        await expect(repositories.branches.update(contextA, forgedBranch)).rejects.toBeInstanceOf(
          DomainValidationError,
        );
        await expect(repositories.companies.findById(contextA, companyA.id)).resolves.toEqual(companyA);
      });
    });

    describe('branch association', () => {
      it('lists only the branches of the requested company, ordered by code', async () => {
        const { companyA, contextA, pharmacyA, restaurantA } = scenario;

        const listed = await repositories.branches.listByCompany(contextA, companyA.id);

        expect(listed).toEqual([pharmacyA, restaurantA]);
        expect(listed.every((branch) => branch.companyId === companyA.id)).toBe(true);
      });

      it('rejects a branch that points to a company of another tenant', async () => {
        const { companyA, companyB, contextA } = scenario;
        const forged = createBranch(branchInput(companyA, { companyId: companyB.id }));

        await expect(repositories.branches.create(contextA, forged)).rejects.toBeInstanceOf(RecordNotFoundError);
      });

      it('rejects a branch that points to a non-existent company', async () => {
        const { companyA, contextA } = scenario;
        const orphan = createBranch(branchInput(companyA, { companyId: newId() }));

        await expect(repositories.branches.create(contextA, orphan)).rejects.toBeInstanceOf(RecordNotFoundError);
      });

      it('rejects a branch whose tenant differs from the context', async () => {
        const { companyB, contextA } = scenario;
        const foreign = createBranch(branchInput(companyB));

        await expect(repositories.branches.create(contextA, foreign)).rejects.toBeInstanceOf(TenantMismatchError);
      });

      it('exposes no physical deletion of companies or branches (D-222, D-253)', async () => {
        const { companyA, contextA, pharmacyA } = scenario;

        // @ts-expect-error -- CompanyRepository has no delete (DP-PD78-01).
        expect(repositories.companies.delete).toBeUndefined();
        // @ts-expect-error -- BranchRepository has no delete (DP-PD78-01).
        expect(repositories.branches.delete).toBeUndefined();
        expect('delete' in repositories.companies).toBe(false);
        expect('delete' in repositories.branches).toBe(false);
        expect(Object.keys(repositories.companies).sort()).toEqual(['create', 'findById', 'update']);
        expect(Object.keys(repositories.branches).sort()).toEqual(['create', 'findById', 'listByCompany', 'update']);

        await expect(repositories.companies.findById(contextA, companyA.id)).resolves.toEqual(companyA);
        await expect(repositories.branches.findById(contextA, pharmacyA.id)).resolves.toEqual(pharmacyA);
      });

      it('keeps deactivated identities and never lets them be re-used (D-222)', async () => {
        const { companyA, contextA, pharmacyA } = scenario;
        const inactiveBranch = deactivateBranch(pharmacyA, UPDATED_AT);
        const inactiveCompany = deactivateCompany(companyA, UPDATED_AT);
        // Migração 11: a desactivação passa pelo canal de ciclo de vida; o `update` comum recusa-a.
        await expect(repositories.branches.update(contextA, inactiveBranch)).rejects.toMatchObject({ reason: 'status-mismatch' });
        await expect(repositories.companies.update(contextA, inactiveCompany)).rejects.toMatchObject({ reason: 'status-mismatch' });
        await expect(changeBranchStatus(repositories.lifecycle, pharmacyA, 'INACTIVE', UPDATED_AT, contextA)).resolves.toEqual(inactiveBranch);
        await expect(changeCompanyStatus(repositories.lifecycle, companyA, 'INACTIVE', UPDATED_AT, contextA)).resolves.toEqual(inactiveCompany);

        const sameCompanyId = newCompany({ id: companyA.id });
        await expect(
          repositories.companies.create(contextFor(sameCompanyId.tenantId), sameCompanyId),
        ).rejects.toMatchObject({ reason: 'duplicate-id' });
        await expect(
          repositories.companies.create(contextA, newCompany({ tenantId: companyA.tenantId })),
        ).rejects.toMatchObject({ reason: 'tenant-already-has-company' });
        await expect(
          repositories.branches.create(contextA, createBranch(branchInput(companyA, { code: 'A-NEW', id: pharmacyA.id }))),
        ).rejects.toMatchObject({ reason: 'duplicate-id' });
        await expect(
          repositories.branches.create(contextA, createBranch(branchInput(companyA, { code: pharmacyA.code }))),
        ).rejects.toMatchObject({ reason: 'duplicate-branch-code' });

        await expect(repositories.companies.findById(contextA, companyA.id)).resolves.toEqual(inactiveCompany);
        await expect(repositories.branches.findById(contextA, pharmacyA.id)).resolves.toEqual(inactiveBranch);
        await expect(repositories.branches.listByCompany(contextA, companyA.id)).resolves.toHaveLength(2);
      });

      it('reactivates a deactivated branch without changing its identity', async () => {
        const { contextA, pharmacyA } = scenario;
        const inactive = await changeBranchStatus(repositories.lifecycle, pharmacyA, 'INACTIVE', UPDATED_AT, contextA);
        const reactivated = createBranch({ ...pharmacyA, status: 'ACTIVE', updatedAt: UPDATED_AT });

        await expect(repositories.branches.update(contextA, reactivated)).rejects.toMatchObject({ reason: 'status-mismatch' });
        await changeBranchStatus(repositories.lifecycle, inactive, 'ACTIVE', UPDATED_AT, contextA);

        await expect(repositories.branches.findById(contextA, pharmacyA.id)).resolves.toEqual(reactivated);
      });

      it('supports logical deactivation without deleting data (D-027)', async () => {
        const { companyA, contextA, pharmacyA } = scenario;

        await changeBranchStatus(repositories.lifecycle, pharmacyA, 'INACTIVE', UPDATED_AT, contextA);
        await changeCompanyStatus(repositories.lifecycle, companyA, 'INACTIVE', UPDATED_AT, contextA);

        await expect(repositories.companies.findById(contextA, companyA.id)).resolves.toMatchObject({
          status: 'INACTIVE',
        });
        await expect(repositories.branches.findById(contextA, pharmacyA.id)).resolves.toMatchObject({
          status: 'INACTIVE',
        });
      });
    });

    describe('branch code uniqueness (D-026)', () => {
      it('rejects a normalised duplicate code within the same company', async () => {
        const { companyA, contextA } = scenario;
        const duplicate = createBranch(branchInput(companyA, { code: '  a-far ' }));

        expect(duplicate.code).toBe('A-FAR');
        await expect(repositories.branches.create(contextA, duplicate)).rejects.toMatchObject({
          reason: 'duplicate-branch-code',
        });
      });

      it('rejects renaming a branch to a code already used in the company', async () => {
        const { contextA, pharmacyA } = scenario;
        const clash = createBranch({ ...pharmacyA, code: 'a-res', updatedAt: UPDATED_AT });

        await expect(repositories.branches.update(contextA, clash)).rejects.toMatchObject({
          reason: 'duplicate-branch-code',
        });
      });

      it('allows a free code, the unchanged code and a code freed by a sibling (DP-PD78-03)', async () => {
        const { contextA, pharmacyA, restaurantA } = scenario;
        const unchanged = createBranch({ ...pharmacyA, name: 'Farmácia Norte', updatedAt: UPDATED_AT });
        const moved = createBranch({ ...unchanged, code: 'A-FAR-2' });
        const takesFreedCode = createBranch({ ...restaurantA, code: pharmacyA.code, updatedAt: UPDATED_AT });

        await repositories.branches.update(contextA, unchanged);
        await repositories.branches.update(contextA, moved);
        await repositories.branches.update(contextA, takesFreedCode);

        await expect(repositories.branches.findById(contextA, pharmacyA.id)).resolves.toEqual(moved);
        await expect(repositories.branches.findById(contextA, restaurantA.id)).resolves.toEqual(takesFreedCode);
      });

      it('keeps the sibling intact when a code change is refused', async () => {
        const { contextA, pharmacyA, restaurantA } = scenario;
        const clash = createBranch({ ...restaurantA, code: pharmacyA.code, updatedAt: UPDATED_AT });

        await expect(repositories.branches.update(contextA, clash)).rejects.toMatchObject({
          reason: 'duplicate-branch-code',
        });

        await expect(repositories.branches.findById(contextA, pharmacyA.id)).resolves.toEqual(pharmacyA);
        await expect(repositories.branches.findById(contextA, restaurantA.id)).resolves.toEqual(restaurantA);
      });

      it('allows the same code in another company', async () => {
        const { companyB, contextB } = scenario;
        const sameCode = createBranch(branchInput(companyB, { code: 'A-FAR' }));

        await repositories.branches.create(contextB, sameCode);

        await expect(repositories.branches.findById(contextB, sameCode.id)).resolves.toEqual(sameCode);
      });
    });

    describe('branch sector (DP-PD78-04)', () => {
      it('rejects changing the sector of an existing branch', async () => {
        const { contextA, pharmacyA } = scenario;
        const resectored = createBranch({ ...pharmacyA, sectorType: 'SUPERMARKET', updatedAt: UPDATED_AT });

        await expect(repositories.branches.update(contextA, resectored)).rejects.toMatchObject({
          reason: 'immutable-field',
        });

        await expect(repositories.branches.findById(contextA, pharmacyA.id)).resolves.toEqual(pharmacyA);
      });
    });

    describe('cross-tenant read', () => {
      it('hides records of tenant A from tenant B', async () => {
        const { companyA, contextB, pharmacyA } = scenario;

        await expect(repositories.companies.findById(contextB, companyA.id)).resolves.toBeUndefined();
        await expect(repositories.branches.findById(contextB, pharmacyA.id)).resolves.toBeUndefined();
        await expect(repositories.branches.listByCompany(contextB, companyA.id)).resolves.toEqual([]);
      });
    });

    describe('cross-tenant update', () => {
      it('rejects records that declare another tenant', async () => {
        const { companyA, contextB, pharmacyA } = scenario;
        const changedCompany = newCompany({ ...companyA, legalName: 'Alterado por B', updatedAt: UPDATED_AT });
        const changedBranch = createBranch({ ...pharmacyA, name: 'Alterado por B', updatedAt: UPDATED_AT });

        await expect(repositories.companies.update(contextB, changedCompany)).rejects.toBeInstanceOf(TenantMismatchError);
        await expect(repositories.branches.update(contextB, changedBranch)).rejects.toBeInstanceOf(TenantMismatchError);
      });

      it('rejects records re-labelled with the caller tenant', async () => {
        const { companyA, companyB, contextA, contextB, pharmacyA } = scenario;
        const forgedCompany = newCompany({ ...companyA, legalName: 'Forjado', tenantId: contextB.tenantId });
        const forgedBranch = createBranch({
          ...pharmacyA,
          companyId: companyB.id,
          name: 'Forjado',
          tenantId: contextB.tenantId,
        });

        await expect(repositories.companies.update(contextB, forgedCompany)).rejects.toBeInstanceOf(RecordNotFoundError);
        await expect(repositories.branches.update(contextB, forgedBranch)).rejects.toBeInstanceOf(RecordNotFoundError);

        await expect(repositories.companies.findById(contextA, companyA.id)).resolves.toEqual(companyA);
        await expect(repositories.branches.findById(contextA, pharmacyA.id)).resolves.toEqual(pharmacyA);
      });
    });

    describe('cross-tenant deactivation', () => {
      it('rejects deactivation of records owned by another tenant', async () => {
        const { companyA, companyB, contextA, contextB, pharmacyA } = scenario;
        const inactiveCompany = deactivateCompany(companyA, UPDATED_AT);
        const inactiveBranch = deactivateBranch(pharmacyA, UPDATED_AT);
        const relabelledCompany = newCompany({ ...inactiveCompany, tenantId: contextB.tenantId });
        const relabelledBranch = createBranch({ ...inactiveBranch, companyId: companyB.id, tenantId: contextB.tenantId });

        await expect(repositories.companies.update(contextB, inactiveCompany)).rejects.toBeInstanceOf(TenantMismatchError);
        await expect(repositories.branches.update(contextB, inactiveBranch)).rejects.toBeInstanceOf(TenantMismatchError);
        await expect(repositories.companies.update(contextB, relabelledCompany)).rejects.toBeInstanceOf(RecordNotFoundError);
        await expect(repositories.branches.update(contextB, relabelledBranch)).rejects.toBeInstanceOf(RecordNotFoundError);
        // C2-I01: o canal de ciclo de vida também não alcança registos de outro tenant.
        await expect(changeCompanyStatus(repositories.lifecycle, companyA, 'INACTIVE', UPDATED_AT, contextB)).rejects.toBeInstanceOf(
          RecordNotFoundError,
        );
        await expect(changeBranchStatus(repositories.lifecycle, pharmacyA, 'INACTIVE', UPDATED_AT, contextB)).rejects.toBeInstanceOf(
          RecordNotFoundError,
        );

        await expect(repositories.companies.findById(contextA, companyA.id)).resolves.toEqual(companyA);
        await expect(repositories.branches.findById(contextA, pharmacyA.id)).resolves.toEqual(pharmacyA);
        await expect(repositories.companies.findById(contextB, companyB.id)).resolves.toEqual(companyB);
      });

      it('[PD90-K01] reports a foreign branch as a missing Branch for every expected status, without any change', async () => {
        const { contextA, contextB, pharmacyA, restaurantA, supermarketB } = scenario;
        const closedA = await changeBranchStatus(repositories.lifecycle, restaurantA, 'INACTIVE', UPDATED_AT, contextA);
        const foreign = [
          [contextB, pharmacyA],
          [contextB, closedA],
          [contextA, supermarketB],
        ] as const;
        for (const [intruder, branch] of foreign) {
          for (const expected of ['ACTIVE', 'INACTIVE'] as const) {
            for (const next of ['ACTIVE', 'INACTIVE'] as const) {
              const label = `${branch.code} (${branch.status}), expected ${expected}, next ${next}`;
              const attempt = repositories.lifecycle.branches.changeStatus(intruder, { at: UPDATED_AT, expected, id: branch.id, next });
              await expect(attempt, label).rejects.toBeInstanceOf(RecordNotFoundError);
              await expect(attempt, label).rejects.toMatchObject({ kind: 'Branch' });
            }
          }
        }
        await expect(repositories.branches.findById(contextA, pharmacyA.id)).resolves.toEqual(pharmacyA);
        await expect(repositories.branches.findById(contextA, restaurantA.id)).resolves.toEqual(closedA);
        await expect(repositories.branches.findById(contextB, supermarketB.id)).resolves.toEqual(supermarketB);
      });
    });

    describe('operations without tenant context', () => {
      const operations: readonly (readonly [string, (context: TenantContext) => Promise<unknown>])[] = [
        ['companies.findById', (context) => repositories.companies.findById(context, scenario.companyA.id)],
        ['companies.create', (context) => repositories.companies.create(context, newCompany())],
        ['companies.update', (context) => repositories.companies.update(context, scenario.companyA)],
        ['companies.update (deactivation)', (context) =>
          repositories.companies.update(context, deactivateCompany(scenario.companyA, UPDATED_AT))],
        ['branches.findById', (context) => repositories.branches.findById(context, scenario.pharmacyA.id)],
        ['branches.listByCompany', (context) => repositories.branches.listByCompany(context, scenario.companyA.id)],
        ['branches.create', (context) => repositories.branches.create(context, createBranch(branchInput(scenario.companyA)))],
        ['branches.update', (context) => repositories.branches.update(context, scenario.pharmacyA)],
        ['branches.update (deactivation)', (context) =>
          repositories.branches.update(context, deactivateBranch(scenario.pharmacyA, UPDATED_AT))],
        // Chamada directa ao canal: os auxiliares têm contexto por omissão, que esconderia `undefined`.
        ['lifecycle.companies.changeStatus', (context) =>
          repositories.lifecycle.companies.changeStatus(context, {
            at: UPDATED_AT,
            expected: 'ACTIVE',
            id: scenario.companyA.id,
            next: 'SUSPENDED',
          })],
        ['lifecycle.branches.changeStatus', (context) =>
          repositories.lifecycle.branches.changeStatus(context, {
            at: UPDATED_AT,
            expected: 'ACTIVE',
            id: scenario.pharmacyA.id,
            next: 'INACTIVE',
          })],
      ];

      it.each(operations)('%s rejects a missing context', async (_name, operation) => {
        await expect(operation(undefined as unknown as TenantContext)).rejects.toMatchObject({
          name: TenantContextError.name,
          reason: 'missing',
        });
        await expect(operation(null as unknown as TenantContext)).rejects.toBeInstanceOf(TenantContextError);
      });

      it.each(operations)('%s rejects a malformed context', async (_name, operation) => {
        const malformed = [
          {},
          { actorId: 'user:x', correlationId: 'c-1', tenantId: 'not-a-uuid' },
          { actorId: '', correlationId: 'c-1', tenantId: scenario.companyA.tenantId },
          { actorId: 'user:x', correlationId: '  ', tenantId: scenario.companyA.tenantId },
          { actorId: 'user:x', correlationId: 'c-1', tenantId: scenario.companyA.tenantId.toUpperCase() },
        ];

        for (const context of malformed) {
          await expect(operation(context as unknown as TenantContext)).rejects.toMatchObject({
            name: TenantContextError.name,
            reason: 'invalid',
          });
        }
      });

      it('leaves stored data untouched after rejected operations', async () => {
        const { companyA, contextA } = scenario;
        await expect(
          repositories.companies.update(undefined as unknown as TenantContext, deactivateCompany(companyA, UPDATED_AT)),
        ).rejects.toBeInstanceOf(TenantContextError);

        await expect(repositories.companies.findById(contextA, companyA.id)).resolves.toEqual(companyA);
      });
    });

    describe('company statuses (D-025)', () => {
      it.each(COMPANY_STATUSES)('stores and reads a %s company', async (status) => {
        const company = newCompany({ nif: status === 'DRAFT' ? undefined : 'NIF-TESTE-0003', status });
        const context = contextFor(company.tenantId);

        // Migração 11: só DRAFT é criado directamente; os outros estados chegam pelo canal.
        if (status !== 'DRAFT') {
          await expect(repositories.companies.create(context, company)).rejects.toMatchObject({ reason: 'company-not-draft' });
          await expect(repositories.companies.findById(context, company.id)).resolves.toBeUndefined();
        }
        await persistCompany(repositories.companies, repositories.lifecycle, company, context);

        await expect(repositories.companies.findById(context, company.id)).resolves.toEqual(company);
      });

      it('promotes a draft company once it is valid', async () => {
        const draft = newCompany({ nif: undefined, status: 'DRAFT' });
        const context = contextFor(draft.tenantId);
        await repositories.companies.create(context, draft);

        const active = newCompany({ ...draft, nif: 'NIF-TESTE-0004', status: 'ACTIVE', updatedAt: UPDATED_AT });
        // O NIF é configurado no rascunho; a activação é uma transição do canal, não um `update`.
        await expect(repositories.companies.update(context, active)).rejects.toMatchObject({ reason: 'status-mismatch' });
        const configured = await repositories.companies
          .update(context, newCompany({ ...active, status: 'DRAFT' }))
          .then(() => repositories.companies.findById(context, draft.id));
        await changeCompanyStatus(repositories.lifecycle, configured as Company, 'ACTIVE', UPDATED_AT, context);

        await expect(repositories.companies.findById(context, draft.id)).resolves.toEqual(active);
        expect(active.createdAt).toBe(CREATED_AT);
      });
    });

    describe('lifecycle (migration 11, E1.07-D3-PD78-C2)', () => {
      const COMPANY_PAIRS = COMPANY_STATUSES.flatMap((from) => COMPANY_STATUSES.map((to) => [from, to] as const));
      const ALLOWED = new Set(['DRAFT>ACTIVE', 'DRAFT>INACTIVE', 'ACTIVE>SUSPENDED', 'ACTIVE>INACTIVE', 'SUSPENDED>ACTIVE', 'SUSPENDED>INACTIVE', 'INACTIVE>ACTIVE']);

      /** Empresa nova, já persistida no estado `status` (com NIF válido para a política de teste). */
      const companyIn = async (status: CompanyStatus): Promise<{ company: Company; context: TenantContext }> => {
        const company = newCompany({ status });
        const context = contextFor(company.tenantId);
        await persistCompany(repositories.companies, repositories.lifecycle, company, context);
        return { company, context };
      };

      it.each(COMPANY_PAIRS)('[C2-R02] company %s -> %s: only the seven transitions apply; no-change is unchanged', async (from, to) => {
        const { company, context } = await companyIn(from);
        const request = { at: UPDATED_AT, expected: from, id: company.id, next: to };
        if (from === to) {
          await expect(repositories.lifecycle.companies.changeStatus(context, request)).resolves.toEqual({ outcome: 'unchanged', record: company });
          await expect(repositories.companies.findById(context, company.id)).resolves.toEqual(company);
        } else if (ALLOWED.has(`${from}>${to}`)) {
          const record = newCompany({ ...company, status: to, updatedAt: UPDATED_AT });
          await expect(repositories.lifecycle.companies.changeStatus(context, request)).resolves.toEqual({
            outcome: 'applied',
            previous: from,
            record,
          });
          await expect(repositories.companies.findById(context, company.id)).resolves.toEqual(record);
        } else {
          await expect(repositories.lifecycle.companies.changeStatus(context, request)).rejects.toMatchObject({
            name: LifecycleTransitionError.name,
            reason: 'transition-not-allowed',
          });
          await expect(repositories.companies.findById(context, company.id)).resolves.toEqual(company);
        }
      });

      it('[C2-R02] reports a stale expected status before the transition table (no masking as forbidden)', async () => {
        const { company, context } = await companyIn('ACTIVE');
        await changeCompanyStatus(repositories.lifecycle, company, 'INACTIVE', UPDATED_AT, context);
        // ACTIVE -> SUSPENDED é permitido; INACTIVE -> SUSPENDED não: o motivo é o estado obsoleto. Também
        // quando o próprio par pedido é proibido (ACTIVE -> DRAFT): a comparação vem antes da tabela.
        for (const next of ['SUSPENDED', 'INACTIVE', 'ACTIVE', 'DRAFT'] as const) {
          await expect(
            repositories.lifecycle.companies.changeStatus(context, { at: UPDATED_AT, expected: 'ACTIVE', id: company.id, next }),
          ).rejects.toMatchObject({ reason: 'stale-status' });
        }
        await expect(repositories.companies.findById(context, company.id)).resolves.toMatchObject({ status: 'INACTIVE' });
      });

      it('[C2-R02] reports a stale expected branch status before the transition table and before no-change', async () => {
        const { contextA, pharmacyA } = scenario;
        const inactive = await changeBranchStatus(repositories.lifecycle, pharmacyA, 'INACTIVE', UPDATED_AT, contextA);
        for (const [expected, next] of [
          ['ACTIVE', 'INACTIVE'],
          ['ACTIVE', 'ACTIVE'],
        ] as const) {
          await expect(
            repositories.lifecycle.branches.changeStatus(contextA, { at: UPDATED_AT, expected, id: pharmacyA.id, next }),
          ).rejects.toMatchObject({ name: LifecycleTransitionError.name, reason: 'stale-status' });
        }
        await expect(changeBranchStatus(repositories.lifecycle, inactive, 'INACTIVE', UPDATED_AT, contextA)).resolves.toEqual(inactive);
        await expect(repositories.branches.findById(contextA, pharmacyA.id)).resolves.toEqual(inactive);
      });

      it('[C2-R02] refuses invalid instants and malformed requests without writing', async () => {
        const { company, context } = await companyIn('ACTIVE');
        for (const at of ['2020-01-01T00:00:00.000Z', 'ontem', '', new Date(Number.NaN)]) {
          await expect(
            repositories.lifecycle.companies.changeStatus(context, { at, expected: 'ACTIVE', id: company.id, next: 'SUSPENDED' }),
          ).rejects.toMatchObject({ reason: 'invalid-instant' });
        }
        const forged = [
          { at: UPDATED_AT, expected: 'ARCHIVED', id: company.id, next: 'SUSPENDED' },
          { at: UPDATED_AT, expected: 'ACTIVE', id: company.id, next: 'DELETED' },
          { at: UPDATED_AT, expected: 'ACTIVE', id: 'not-a-uuid', next: 'SUSPENDED' },
        ];
        for (const request of forged) {
          await expect(
            repositories.lifecycle.companies.changeStatus(context, request as unknown as Parameters<CompanyLifecycle['changeStatus']>[1]),
          ).rejects.toBeInstanceOf(DomainValidationError);
        }
        await expect(repositories.companies.findById(context, company.id)).resolves.toEqual(company);
      });

      it('[C2-R03] entering ACTIVE requires a NIF accepted by the tax policy (activation and reactivation)', async () => {
        const invalid = newCompany({ nif: 'NIF-INVALIDO', status: 'DRAFT' });
        const missing = newCompany({ nif: undefined, status: 'DRAFT' });
        for (const draft of [invalid, missing]) {
          const context = contextFor(draft.tenantId);
          await repositories.companies.create(context, draft);
          await expect(changeCompanyStatus(repositories.lifecycle, draft, 'ACTIVE', UPDATED_AT, context)).rejects.toMatchObject({
            reason: 'tax-id-policy-failed',
          });
          await expect(repositories.companies.findById(context, draft.id)).resolves.toEqual(draft);
          // Um rascunho abandonado continua sem activação possível com o NIF inválido.
          const abandoned = await changeCompanyStatus(repositories.lifecycle, draft, 'INACTIVE', UPDATED_AT, context);
          await expect(changeCompanyStatus(repositories.lifecycle, abandoned, 'ACTIVE', UPDATED_AT, context)).rejects.toMatchObject({
            reason: 'tax-id-policy-failed',
          });
        }
      });

      it('[C2-R01] update keeps the status, and outside DRAFT the jurisdiction and a defined NIF', async () => {
        const { companyA, contextA, pharmacyA } = scenario;
        const attempts: readonly (readonly [Company, string])[] = [
          [restoreCompany({ ...companyA, status: 'SUSPENDED', updatedAt: UPDATED_AT }), 'status-mismatch'],
          [restoreCompany({ ...companyA, status: 'DRAFT', updatedAt: UPDATED_AT }), 'status-mismatch'],
          [restoreCompany({ ...companyA, jurisdiction: 'PT', updatedAt: UPDATED_AT }), 'immutable-field'],
          [restoreCompany({ ...companyA, nif: 'NIF-TESTE-0099', updatedAt: UPDATED_AT }), 'immutable-field'],
          [restoreCompany({ ...companyA, nif: undefined, status: 'INACTIVE', updatedAt: UPDATED_AT }), 'status-mismatch'],
        ];
        for (const [candidate, reason] of attempts) {
          await expect(repositories.companies.update(contextA, candidate)).rejects.toMatchObject({ reason });
        }
        await expect(repositories.branches.update(contextA, deactivateBranch(pharmacyA, UPDATED_AT))).rejects.toMatchObject({
          reason: 'status-mismatch',
        });
        await expect(repositories.companies.findById(contextA, companyA.id)).resolves.toEqual(companyA);
        await expect(repositories.branches.findById(contextA, pharmacyA.id)).resolves.toEqual(pharmacyA);

        const suspended = await changeCompanyStatus(repositories.lifecycle, companyA, 'SUSPENDED', UPDATED_AT, contextA);
        for (const candidate of [
          restoreCompany({ ...suspended, jurisdiction: 'PT' }),
          restoreCompany({ ...suspended, nif: undefined }),
          restoreCompany({ ...suspended, nif: 'NIF-TESTE-0099' }),
        ]) {
          await expect(repositories.companies.update(contextA, candidate)).rejects.toMatchObject({ reason: 'immutable-field' });
        }
        // Nomes continuam editáveis em qualquer estado.
        const renamed = restoreCompany({ ...suspended, legalName: 'Tenant A Renomeada, Lda.', tradeName: 'Marca A' });
        await repositories.companies.update(contextA, renamed);
        await expect(repositories.companies.findById(contextA, companyA.id)).resolves.toEqual(renamed);
      });

      it('[C2-R01] in DRAFT the jurisdiction and NIF are editable; an abandoned draft may receive a missing NIF only', async () => {
        const draft = newCompany({ nif: undefined, status: 'DRAFT' });
        const context = contextFor(draft.tenantId);
        await repositories.companies.create(context, draft);
        const configured = restoreCompany({ ...draft, jurisdiction: 'PT', nif: 'NIF-RASCUNHO', updatedAt: UPDATED_AT });
        await repositories.companies.update(context, configured);
        const cleared = restoreCompany({ ...configured, jurisdiction: 'ZZ', nif: undefined });
        await repositories.companies.update(context, cleared);
        await expect(repositories.companies.findById(context, draft.id)).resolves.toEqual(cleared);

        const abandoned = await changeCompanyStatus(repositories.lifecycle, cleared, 'INACTIVE', UPDATED_AT, context);
        await expect(repositories.companies.update(context, restoreCompany({ ...abandoned, jurisdiction: 'PT' }))).rejects.toMatchObject({
          reason: 'immutable-field',
        });
        const withNif = restoreCompany({ ...abandoned, nif: 'NIF-TESTE-0007' });
        await repositories.companies.update(context, withNif);
        await expect(repositories.companies.update(context, restoreCompany({ ...withNif, nif: 'NIF-TESTE-0008' }))).rejects.toMatchObject({
          reason: 'immutable-field',
        });
        // Reactivação controlada de um rascunho abandonado, depois de definido um NIF válido.
        const active = await changeCompanyStatus(repositories.lifecycle, withNif, 'ACTIVE', UPDATED_AT, context);
        expect(active).toEqual(restoreCompany({ ...withNif, status: 'ACTIVE' }));
      });

      it('[C2-S06] branches are created and reactivated only in DRAFT or ACTIVE companies; deactivation is always allowed', async () => {
        for (const status of COMPANY_STATUSES) {
          const { company, context } = await companyIn(status);
          const open = status === 'DRAFT' || status === 'ACTIVE';
          for (const branchStatus of ['ACTIVE', 'INACTIVE'] as const) {
            const candidate = createBranch(branchInput(company, { code: `C-${branchStatus}`, status: branchStatus }));
            const created = repositories.branches.create(context, candidate);
            if (open) await created;
            else await expect(created, `${status} ${branchStatus}`).rejects.toMatchObject({ reason: 'company-not-open' });
          }
          if (open) {
            await expect(repositories.branches.listByCompany(context, company.id)).resolves.toHaveLength(2);
          } else {
            await expect(repositories.branches.listByCompany(context, company.id)).resolves.toEqual([]);
          }
        }

        // Estabelecimentos criados com a empresa aberta, depois de a empresa sair de ACTIVE.
        const { companyA, contextA, pharmacyA, restaurantA } = scenario;
        const inactive = await changeBranchStatus(repositories.lifecycle, restaurantA, 'INACTIVE', UPDATED_AT, contextA);
        const suspended = await changeCompanyStatus(repositories.lifecycle, companyA, 'SUSPENDED', UPDATED_AT, contextA);
        await expect(changeBranchStatus(repositories.lifecycle, inactive, 'ACTIVE', UPDATED_AT, contextA)).rejects.toMatchObject({
          reason: 'company-not-open',
        });
        await changeBranchStatus(repositories.lifecycle, pharmacyA, 'INACTIVE', UPDATED_AT, contextA);
        const renamed = createBranch({ ...inactive, code: 'A-RES-2', name: 'Restaurante Renomeado' });
        await repositories.branches.update(contextA, renamed);
        await changeCompanyStatus(repositories.lifecycle, suspended, 'ACTIVE', UPDATED_AT, contextA);
        await expect(changeBranchStatus(repositories.lifecycle, renamed, 'ACTIVE', UPDATED_AT, contextA)).resolves.toEqual(
          createBranch({ ...renamed, status: 'ACTIVE' }),
        );
      });

      it('[C2-S07] no company transition changes any branch (no cascade)', async () => {
        const { companyA, contextA, pharmacyA, restaurantA } = scenario;
        const inactiveRestaurant = await changeBranchStatus(repositories.lifecycle, restaurantA, 'INACTIVE', UPDATED_AT, contextA);
        let company = companyA;
        for (const next of ['SUSPENDED', 'ACTIVE', 'INACTIVE', 'ACTIVE'] as const) {
          company = await changeCompanyStatus(repositories.lifecycle, company, next, UPDATED_AT, contextA);
          await expect(repositories.branches.listByCompany(contextA, companyA.id)).resolves.toEqual([pharmacyA, inactiveRestaurant]);
        }
      });
    });

    describe('sectors (D-018)', () => {
      it('stores and isolates branches of every sector consistently', async () => {
        const { companyA, contextA, contextB } = scenario;

        for (const sectorType of SECTOR_TYPES) {
          const branch = createBranch(branchInput(companyA, { code: `A-${sectorType}`, sectorType }));
          await repositories.branches.create(contextA, branch);

          await expect(repositories.branches.findById(contextA, branch.id)).resolves.toEqual(branch);
          await expect(repositories.branches.findById(contextB, branch.id)).resolves.toBeUndefined();
        }

        const listed = await repositories.branches.listByCompany(contextA, companyA.id);
        const sectors = new Set(listed.map((branch) => branch.sectorType));
        expect([...sectors].sort()).toEqual([...SECTOR_TYPES].sort());
      });
    });
  });
};

