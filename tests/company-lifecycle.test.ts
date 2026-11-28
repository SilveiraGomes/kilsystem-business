import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  createSqliteAuthorizationPersistence,
  createSqliteLifecyclePersistence,
  createSqliteMembershipPersistence,
  createSqliteTenantPersistence,
  createSqliteUserDirectory,
  inspectMigrations,
  MIGRATIONS,
  migrationChecksum,
  openSqliteDatabase,
  runMigrations,
  type Migration,
  type SqliteDatabase,
} from '../packages/database/src/index';
import {
  BRANCH_STATUS_TRANSITIONS,
  COMPANY_STATUS_TRANSITIONS,
  COMPANY_STATUSES,
  createBranch,
  createTaxIdPolicy,
  deactivateCompany,
  EMPTY_TAX_ID_POLICY,
  isCompanyTransitionAllowed,
  LifecycleTransitionError,
  OPEN_COMPANY_STATUSES,
  parseBranchId,
  parseJurisdiction,
  parseTenantId,
  RecordNotFoundError,
  restoreCompany,
  type Branch,
  type BranchId,
  type BranchStatus,
  type Company,
  type CompanyMembership,
  type CompanyStatus,
  type LifecycleChannel,
  type TaxIdPolicy,
  type TenantContext,
  type User,
} from '../packages/shared-types/src/index';
import { assignCompanyWide, grantTo, newRole } from './support/authorization-fixtures';
import { changeBranchStatus, changeCompanyStatus, persistCompany, testLifecycle } from './support/company-lifecycle';
import { branchInput, contextFor, CREATED_AT, newCompany, newId, TEST_JURISDICTION, TEST_TAX_ID_POLICY, UPDATED_AT } from './support/fixtures';
import { newCompanyMembership, newUser } from './support/identity-fixtures';
import { createServiceUnderTest, lifecycleOf, serviceConfig, type ServiceUnderTest } from './support/local-service-harness';
import { stopServicesThenDisposeNow } from './support/service-cleanup';
import { createTemporaryDatabase, type TemporaryDatabase } from './support/sqlite-harness';

/*
 * E1.07-D3-PD78-C2 — migração 11: ciclo de vida empresarial (D-259, D-260; especificação C2-P, revisão
 * C2-P-M). Matriz C2-S (esquema), C2-H (histórico), C2-M (migração), C2-R (canal e política fiscal),
 * C2-C (concorrência) e C2-I (isolamento), com SQLite real, bases descartáveis e dados fictícios. Os
 * ensaios SQL correm nas quatro combinações de foreign_keys/recursive_triggers e comparam o estado
 * persistido depois de cada tentativa recusada.
 */

/** Somas publicadas das migrações 1 a 10 (`main` = `93511d4`); a migração 11 não as altera. */
const PUBLISHED_CHECKSUMS_1_TO_10 = [
  'c70164d253bed3637177a1a434282a3fb9e4d16c294134dd2f6ec61dbf734b61',
  'b05636332e82baa7250873473b7c91fd0a571ec07e2b90b7ee2d236fd9bfc2d0',
  '340d886e73aae09527f46db3e3dbecfa9afc7b9fafa126e0267cea9d1d1a1f53',
  '95e09724388a7dce7e6c5588a55f3c35ee98f7a7202356885720dd7d1cdedf6e',
  'd404e58df245f3a42ed9970be395b0ae90cc7b8d0c08cdcb14d5da871823b7a4',
  'f7bf395b5827dfb64a4b2c661416b77e3dfc168c0276d6509315d174f5b3d09f',
  'a6dd64de16b2734d15be2a4714b9e6d7bb0eea9ad66a352b38eecdb758e59f7d',
  'b152678abefadee615ad90dfd487fe2e9ded8ac1e3ba7db69d332d16815d7e3f',
  'cb70c62866e74c94fab0275d21c33b4601adca6eccad5bed14bfa55c173fc779',
  '63056894ac6173e4b251b55668cafacbfa1b3f56e4da6bc54eb21aecffd4bf43',
];

const MIGRATED_TO_10 = MIGRATIONS.slice(0, 10);
const LATEST = MIGRATIONS[10] as Migration;

const LIFECYCLE_TRIGGERS = [
  'branch_status_events_immutable',
  'branch_status_events_insert_matches_branch',
  'branch_status_events_never_deleted',
  'branches_created_in_open_company',
  'branches_reactivated_in_open_company',
  'branches_status_event_on_insert',
  'branches_status_event_on_transition',
  'companies_created_as_draft',
  'companies_jurisdiction_fixed_after_draft',
  'companies_nif_preserved_after_draft',
  'companies_status_event_on_insert',
  'companies_status_event_on_transition',
  'companies_status_transition_allowed',
  'company_status_events_immutable',
  'company_status_events_insert_matches_company',
  'company_status_events_never_deleted',
];

const CONFIGURATIONS = [
  { foreignKeys: true, label: 'foreign_keys ON, recursive_triggers OFF', recursiveTriggers: false },
  { foreignKeys: false, label: 'foreign_keys OFF, recursive_triggers OFF', recursiveTriggers: false },
  { foreignKeys: true, label: 'foreign_keys ON, recursive_triggers ON', recursiveTriggers: true },
  { foreignKeys: false, label: 'foreign_keys OFF, recursive_triggers ON', recursiveTriggers: true },
] as const;

type Configuration = (typeof CONFIGURATIONS)[number];

const applyPragmas = (database: SqliteDatabase, { foreignKeys, recursiveTriggers }: Configuration): void => {
  database.pragma(`foreign_keys = ${foreignKeys ? 'ON' : 'OFF'}`);
  database.pragma(`recursive_triggers = ${recursiveTriggers ? 'ON' : 'OFF'}`);
  expect(database.pragma('foreign_keys', { simple: true })).toBe(foreignKeys ? 1 : 0);
  expect(database.pragma('recursive_triggers', { simple: true })).toBe(recursiveTriggers ? 1 : 0);
};

const TRANSITION_REFUSED = /constraint failed: companies status transition is not allowed/;
const CREATED_AS_DRAFT = /constraint failed: companies are created as DRAFT/;
const JURISDICTION_FIXED = /constraint failed: companies jurisdiction is fixed after DRAFT/;
const NIF_PRESERVED = /constraint failed: companies nif is preserved after DRAFT/;
const BRANCH_NOT_CREATED = /constraint failed: branches are created only in DRAFT or ACTIVE companies/;
const BRANCH_NOT_REACTIVATED = /constraint failed: branches are reactivated only in DRAFT or ACTIVE companies/;
const COMPANY_EVENT_GUARD = /constraint failed: company_status_events only records the current company status/;
const COMPANY_EVENT_IMMUTABLE = /constraint failed: company_status_events are immutable/;
const COMPANY_EVENT_NEVER_DELETED = /constraint failed: company_status_events are never deleted/;
const COMPANY_EVENT_CHANGE = /CHECK constraint failed: company_status_events_change/;
const BRANCH_EVENT_GUARD = /constraint failed: branch_status_events only records the current branch status/;
const BRANCH_EVENT_IMMUTABLE = /constraint failed: branch_status_events are immutable/;
const BRANCH_EVENT_NEVER_DELETED = /constraint failed: branch_status_events are never deleted/;
const BRANCH_EVENT_CHANGE = /CHECK constraint failed: branch_status_events_change/;
const ACTIVE_REQUIRES_NIF = /companies_active_requires_nif/;

const SNAPSHOT_TABLES = [
  'companies',
  'branches',
  'company_status_events',
  'branch_status_events',
  'users',
  'local_sessions',
  'company_memberships',
  'branch_memberships',
  'roles',
  'role_permissions',
  'role_assignments',
] as const;

const snapshot = (database: SqliteDatabase): Record<string, unknown[]> =>
  Object.fromEntries(
    SNAPSHOT_TABLES.map((table) => [table, database.prepare(`SELECT rowid, * FROM ${table} ORDER BY rowid`).all()]),
  );

interface EventRow {
  readonly sequence: number;
  readonly tenant_id: string;
  readonly company_id: string;
  readonly branch_id?: string;
  readonly kind: string;
  readonly previous_status: string | null;
  readonly new_status: string;
  readonly occurred_at: string;
}

const companyEvents = (database: SqliteDatabase, companyId?: string): EventRow[] =>
  (companyId === undefined
    ? database.prepare('SELECT * FROM company_status_events ORDER BY sequence').all()
    : database.prepare('SELECT * FROM company_status_events WHERE company_id = ? ORDER BY sequence').all(companyId)) as EventRow[];

const branchEvents = (database: SqliteDatabase, branchId?: string): EventRow[] =>
  (branchId === undefined
    ? database.prepare('SELECT * FROM branch_status_events ORDER BY sequence').all()
    : database.prepare('SELECT * FROM branch_status_events WHERE branch_id = ? ORDER BY sequence').all(branchId)) as EventRow[];

const statusOf = (database: SqliteDatabase, table: 'companies' | 'branches', id: string): unknown =>
  database.prepare(`SELECT status FROM ${table} WHERE id = ?`).pluck().get(id);

/** O estado actual é o `new_status` do último evento; as sequências são contínuas; sem FK pendentes. */
const assertHistoryInvariant = (database: SqliteDatabase, label = ''): void => {
  for (const [table, events, key] of [
    ['companies', 'company_status_events', 'company_id'],
    ['branches', 'branch_status_events', 'branch_id'],
  ] as const) {
    const mismatched = database
      .prepare(
        `SELECT id FROM ${table} WHERE status IS NOT (
           SELECT new_status FROM ${events} WHERE ${key} = ${table}.id ORDER BY sequence DESC LIMIT 1)`,
      )
      .pluck()
      .all();
    expect(mismatched, `${label} ${table}`).toEqual([]);
    const sequences = database.prepare(`SELECT sequence FROM ${events} ORDER BY sequence`).pluck().all();
    expect(sequences, `${label} ${events}`).toEqual(sequences.map((_value, index) => index + 1));
  }
  expect(database.prepare('PRAGMA foreign_key_check').all(), label).toEqual([]);
};

const triggerNames = (database: SqliteDatabase): unknown[] =>
  database.prepare("SELECT name FROM sqlite_schema WHERE type = 'trigger' ORDER BY name").pluck().all();

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

interface Seed {
  /** DRAFT sem NIF, sem estabelecimentos. */
  readonly bareDraft: Company;
  /** Um registo por estado da empresa (todos com NIF válido para a política de teste). */
  readonly companies: Readonly<Record<CompanyStatus, Company>>;
  /** Por estado da empresa: um estabelecimento ACTIVE e um INACTIVE. */
  readonly open: Readonly<Record<CompanyStatus, Branch>>;
  readonly closed: Readonly<Record<CompanyStatus, Branch>>;
  readonly user: User;
  /** COMPANY_WIDE na empresa ACTIVE, com perfil e atribuição. */
  readonly membership: CompanyMembership;
  readonly sessionId: string;
}

/**
 * Estado típico, escrito pelos repositórios e pelo canal como a aplicação o escreveria. As empresas
 * SUSPENDED e INACTIVE têm estabelecimentos criados antes de saírem de DRAFT/ACTIVE.
 */
const seed = async (database: SqliteDatabase): Promise<Seed> => {
  const tenant = createSqliteTenantPersistence(database);
  const lifecycle = testLifecycle(database);
  const bareDraft = newCompany({ legalName: 'Rascunho Sem NIF, Lda.', nif: undefined, status: 'DRAFT' });
  const initial: Record<CompanyStatus, Company> = {
    DRAFT: newCompany({ legalName: 'Rascunho, Lda.', nif: 'NIF-TESTE-0002', status: 'DRAFT' }),
    ACTIVE: newCompany({ legalName: 'Activa, Lda.', nif: 'NIF-TESTE-0003' }),
    SUSPENDED: newCompany({ legalName: 'Suspensa, Lda.', nif: 'NIF-TESTE-0004' }),
    INACTIVE: newCompany({ legalName: 'Abandonada, Lda.', nif: 'NIF-TESTE-0005', status: 'DRAFT' }),
  };
  await persistCompany(tenant.companies, lifecycle, bareDraft);
  for (const company of Object.values(initial)) await persistCompany(tenant.companies, lifecycle, company);
  const open = {} as Record<CompanyStatus, Branch>;
  const closed = {} as Record<CompanyStatus, Branch>;
  for (const status of COMPANY_STATUSES) {
    const company = initial[status];
    const context = contextFor(company.tenantId);
    open[status] = createBranch(branchInput(company, { code: 'ABERTO', name: `Aberto ${status}` }));
    const closing = createBranch(branchInput(company, { code: 'FECHADO', name: `Fechado ${status}`, sectorType: 'PHARMACY' }));
    await tenant.branches.create(context, open[status]);
    await tenant.branches.create(context, closing);
    closed[status] = await changeBranchStatus(lifecycle, closing, 'INACTIVE', UPDATED_AT, context);
  }
  const companies: Record<CompanyStatus, Company> = {
    ...initial,
    SUSPENDED: await changeCompanyStatus(lifecycle, initial.SUSPENDED, 'SUSPENDED', UPDATED_AT),
    INACTIVE: await changeCompanyStatus(lifecycle, initial.INACTIVE, 'INACTIVE', UPDATED_AT),
  };

  const user = newUser();
  await createSqliteUserDirectory(database).create(user);
  const membership = newCompanyMembership(user, companies.ACTIVE);
  const activeContext = contextFor(companies.ACTIVE.tenantId);
  await createSqliteMembershipPersistence(database).companyMemberships.create(activeContext, membership);
  const authorization = createSqliteAuthorizationPersistence(database);
  const role = newRole(companies.ACTIVE);
  await authorization.roles.create(activeContext, role);
  await authorization.rolePermissions.add(activeContext, grantTo(role, 'company.read'));
  await authorization.roleAssignments.create(activeContext, assignCompanyWide(role, membership));
  const sessionId = randomUUID();
  database
    .prepare(
      `INSERT INTO local_sessions (id, user_id, token_digest, security_version, credential_version, service_run_id,
         created_at, last_activity_at, absolute_expires_at) VALUES (?, ?, ?, 1, 1, ?, ?, ?, ?)`,
    )
    .run(sessionId, user.id, randomBytes(32), randomBytes(16).toString('hex'), CREATED_AT, CREATED_AT, UPDATED_AT);
  return { bareDraft, closed, companies, membership, open, sessionId, user };
};

const LATER = '2026-11-14T09:00:00.000Z';

describe('E1.07-D3-PD78-C2 company lifecycle (migration 11)', () => {
  const temporaries: TemporaryDatabase[] = [];
  const running: ServiceUnderTest[] = [];
  const extraConnections: SqliteDatabase[] = [];

  const fresh = (migrations: readonly Migration[] = MIGRATIONS): { database: SqliteDatabase; temporary: TemporaryDatabase } => {
    const temporary = createTemporaryDatabase();
    temporaries.push(temporary);
    const database = temporary.open();
    runMigrations(database, migrations);
    return { database, temporary };
  };

  const fileHash = (filename: string): string => createHash('sha256').update(readFileSync(filename)).digest('hex');

  beforeEach(() => {
    expect(temporaries).toEqual([]);
    expect(running).toEqual([]);
    expect(extraConnections).toEqual([]);
  });

  afterEach(async () => {
    for (const connection of extraConnections.splice(0)) if (connection.open) connection.close();
    // PD87-C2 (PD-57): as bases só são apagadas depois de parar os serviços e confirmar as ligações fechadas.
    await stopServicesThenDisposeNow(running.splice(0), {
      dispose: () => {
        for (const temporary of temporaries.splice(0)) temporary.dispose();
      },
    });
  });

  describe('domain tables (pure)', () => {
    it('[C2-D01] freezes exactly the seven company transitions and the two branch transitions', () => {
      const pairs = COMPANY_STATUSES.flatMap((from) => COMPANY_STATUSES.filter((to) => isCompanyTransitionAllowed(from, to)).map((to) => `${from}>${to}`));
      expect(pairs).toEqual([
        'DRAFT>ACTIVE',
        'DRAFT>INACTIVE',
        'ACTIVE>SUSPENDED',
        'ACTIVE>INACTIVE',
        'SUSPENDED>ACTIVE',
        'SUSPENDED>INACTIVE',
        'INACTIVE>ACTIVE',
      ]);
      expect(COMPANY_STATUSES.some((from) => isCompanyTransitionAllowed(from, 'DRAFT'))).toBe(false);
      expect(BRANCH_STATUS_TRANSITIONS).toEqual({ ACTIVE: ['INACTIVE'], INACTIVE: ['ACTIVE'] });
      expect(OPEN_COMPANY_STATUSES).toEqual(['DRAFT', 'ACTIVE']);
      for (const table of [COMPANY_STATUS_TRANSITIONS, BRANCH_STATUS_TRANSITIONS, OPEN_COMPANY_STATUSES]) {
        expect(Object.isFrozen(table)).toBe(true);
      }
      for (const list of [...Object.values(COMPANY_STATUS_TRANSITIONS), ...Object.values(BRANCH_STATUS_TRANSITIONS)]) {
        expect(Object.isFrozen(list)).toBe(true);
        expect(() => (list as unknown as string[]).push('DRAFT')).toThrow(TypeError);
      }
      expect(() => {
        (COMPANY_STATUS_TRANSITIONS as unknown as Record<string, unknown>)['INACTIVE'] = ['DRAFT'];
      }).toThrow(TypeError);
      expect(isCompanyTransitionAllowed('INACTIVE', 'DRAFT')).toBe(false);
    });
  });

  describe('schema (C2-S)', () => {
    it.each(CONFIGURATIONS)('[C2-S01] allows by SQL exactly the seven company transitions, one event each, with $label', async (configuration) => {
      const { database } = fresh();
      const s = await seed(database);
      applyPragmas(database, configuration);
      const before = snapshot(database);
      const accepted: string[] = [];
      for (const from of COMPANY_STATUSES) {
        for (const to of COMPANY_STATUSES) {
          const { id } = s.companies[from];
          const label = `${from} -> ${to}`;
          const eventsBefore = companyEvents(database).length;
          database.exec('BEGIN');
          try {
            const run = (): unknown => database.prepare('UPDATE companies SET status = ?, updated_at = ? WHERE id = ?').run(to, LATER, id);
            if (from === to) {
              run();
              expect(companyEvents(database), label).toHaveLength(eventsBefore);
            } else if (isCompanyTransitionAllowed(from, to)) {
              run();
              accepted.push(`${from}>${to}`);
              const added = companyEvents(database).slice(eventsBefore);
              expect(added, label).toEqual([
                {
                  company_id: id,
                  kind: 'TRANSITION',
                  new_status: to,
                  occurred_at: LATER,
                  previous_status: from,
                  sequence: eventsBefore + 1,
                  tenant_id: s.companies[from].tenantId,
                },
              ]);
              assertHistoryInvariant(database, label);
            } else {
              expect(run, label).toThrow(TRANSITION_REFUSED);
            }
          } finally {
            database.exec('ROLLBACK');
          }
          expect(snapshot(database), label).toEqual(before);
        }
      }
      expect(accepted).toHaveLength(7);
    });

    it.each(CONFIGURATIONS)('[C2-S02] multi-row statements, conflict clauses and no-change statements with $label', async (configuration) => {
      const { database } = fresh();
      const s = await seed(database);
      applyPragmas(database, configuration);
      const before = snapshot(database);
      const ids = [s.companies.DRAFT.id, s.companies.ACTIVE.id, s.companies.SUSPENDED.id];
      const inList = ids.map((id) => `'${id}'`).join(', ');

      database.exec('BEGIN');
      const start = companyEvents(database).length;
      database.exec(`UPDATE companies SET status = 'INACTIVE', updated_at = '${LATER}' WHERE id IN (${inList})`);
      const added = companyEvents(database).slice(start);
      expect(added.map((event) => event.sequence)).toEqual([start + 1, start + 2, start + 3]);
      expect(added.map((event) => [event.company_id, event.previous_status, event.new_status]).sort()).toEqual(
        [
          [s.companies.DRAFT.id, 'DRAFT', 'INACTIVE'],
          [s.companies.ACTIVE.id, 'ACTIVE', 'INACTIVE'],
          [s.companies.SUSPENDED.id, 'SUSPENDED', 'INACTIVE'],
        ].sort(),
      );
      assertHistoryInvariant(database, 'multi-row');
      database.exec('ROLLBACK');
      expect(snapshot(database)).toEqual(before);

      // Uma linha proibida entre várias recusa a instrução inteira, com qualquer cláusula de conflito.
      for (const clause of ['', 'OR ABORT', 'OR FAIL', 'OR IGNORE', 'OR REPLACE', 'OR ROLLBACK']) {
        const sql = `UPDATE ${clause} companies SET status = 'SUSPENDED' WHERE id IN ('${s.companies.ACTIVE.id}', '${s.companies.DRAFT.id}')`;
        expect(() => database.exec(sql), clause).toThrow(TRANSITION_REFUSED);
        expect(snapshot(database), clause).toEqual(before);
        expect(() => database.exec(`UPDATE ${clause} companies SET status = 'DRAFT' WHERE id = '${s.companies.ACTIVE.id}'`), clause).toThrow(
          TRANSITION_REFUSED,
        );
        expect(snapshot(database), clause).toEqual(before);
      }

      // Sem mudança de estado: aceite, sem eventos (também sobre várias linhas e com o próprio valor).
      database.exec('BEGIN');
      database.exec(`UPDATE companies SET status = status, legal_name = legal_name || ' (rev.)'`);
      database.exec(`UPDATE branches SET status = status, name = name || ' (rev.)'`);
      expect(snapshot(database)['company_status_events']).toEqual(before['company_status_events']);
      expect(snapshot(database)['branch_status_events']).toEqual(before['branch_status_events']);
      // Estabelecimentos: só as linhas que mudam geram evento (WHEN da escrita).
      const branchStart = branchEvents(database).length;
      database.exec(`UPDATE branches SET status = 'INACTIVE', updated_at = '${LATER}' WHERE company_id = '${s.companies.ACTIVE.id}'`);
      expect(branchEvents(database).slice(branchStart)).toEqual([
        {
          branch_id: s.open.ACTIVE.id,
          company_id: s.companies.ACTIVE.id,
          kind: 'TRANSITION',
          new_status: 'INACTIVE',
          occurred_at: LATER,
          previous_status: 'ACTIVE',
          sequence: branchStart + 1,
          tenant_id: s.companies.ACTIVE.tenantId,
        },
      ]);
      assertHistoryInvariant(database, 'branches multi-row');
      database.exec('ROLLBACK');
      expect(snapshot(database)).toEqual(before);
    });

    it.each(CONFIGURATIONS)('[C2-S03] creates companies only as DRAFT, by SQL, with $label', async (configuration) => {
      const { database } = fresh();
      await seed(database);
      applyPragmas(database, configuration);
      const before = snapshot(database);
      const insert = (status: string, clause = ''): void => {
        database
          .prepare(
            `INSERT ${clause} INTO companies (id, tenant_id, jurisdiction, legal_name, nif, status, created_at, updated_at)
             VALUES (?, ?, 'ZZ', 'Nova, Lda.', 'NIF-TESTE-0010', ?, ?, ?)`,
          )
          .run(newId(), newId(), status, CREATED_AT, CREATED_AT);
      };
      for (const status of ['ACTIVE', 'SUSPENDED', 'INACTIVE']) {
        for (const clause of ['', 'OR IGNORE', 'OR REPLACE', 'OR FAIL']) {
          expect(() => insert(status, clause), `${status} ${clause}`).toThrow(CREATED_AS_DRAFT);
          expect(snapshot(database), `${status} ${clause}`).toEqual(before);
        }
      }
      database.exec('BEGIN');
      const start = companyEvents(database).length;
      insert('DRAFT');
      const [created] = companyEvents(database).slice(start);
      expect(created).toMatchObject({ kind: 'CREATED', new_status: 'DRAFT', occurred_at: CREATED_AT, previous_status: null });
      assertHistoryInvariant(database, 'DRAFT insert');
      database.exec('ROLLBACK');
    });

    it.each(CONFIGURATIONS)('[C2-S04] jurisdiction is editable only in DRAFT, and DRAFT is never re-entered, with $label', async (configuration) => {
      const { database } = fresh();
      const s = await seed(database);
      applyPragmas(database, configuration);
      const before = snapshot(database);
      const tryIn = (label: string, sql: string, refusal?: RegExp): void => {
        database.exec('BEGIN');
        try {
          if (refusal === undefined) database.exec(sql);
          else expect(() => database.exec(sql), label).toThrow(refusal);
          assertHistoryInvariant(database, label);
        } finally {
          database.exec('ROLLBACK');
        }
        expect(snapshot(database), label).toEqual(before);
      };
      for (const status of COMPANY_STATUSES) {
        const { id } = s.companies[status];
        tryIn(`${status} new jurisdiction`, `UPDATE companies SET jurisdiction = 'PT' WHERE id = '${id}'`, status === 'DRAFT' ? undefined : JURISDICTION_FIXED);
        tryIn(`${status} same jurisdiction`, `UPDATE companies SET jurisdiction = '${TEST_JURISDICTION}' WHERE id = '${id}'`);
      }
      const active = s.companies.ACTIVE.id;
      tryIn('DRAFT -> ACTIVE with a new jurisdiction', `UPDATE companies SET status = 'ACTIVE', jurisdiction = 'PT' WHERE id = '${s.companies.DRAFT.id}'`);
      tryIn('ACTIVE -> DRAFT', `UPDATE companies SET status = 'DRAFT' WHERE id = '${active}'`, TRANSITION_REFUSED);
      // As duas guardas recusam esta instrução; o SQLite executa primeiro o trigger criado por último.
      tryIn(
        'ACTIVE -> DRAFT with a new jurisdiction',
        `UPDATE companies SET status = 'DRAFT', jurisdiction = 'PT' WHERE id = '${active}'`,
        /constraint failed: companies (status transition is not allowed|jurisdiction is fixed after DRAFT)/,
      );
      tryIn(
        'ACTIVE -> DRAFT -> (PT) -> ACTIVE (RV-PD78PM-01)',
        `UPDATE companies SET status = 'DRAFT' WHERE id = '${active}';
         UPDATE companies SET jurisdiction = 'PT' WHERE id = '${active}';
         UPDATE companies SET status = 'ACTIVE' WHERE id = '${active}'`,
        TRANSITION_REFUSED,
      );
      tryIn(
        'DRAFT -> INACTIVE, then a new jurisdiction',
        `UPDATE companies SET status = 'INACTIVE' WHERE id = '${s.bareDraft.id}'; UPDATE companies SET jurisdiction = 'PT' WHERE id = '${s.bareDraft.id}'`,
        JURISDICTION_FIXED,
      );
    });

    it.each(CONFIGURATIONS)('[C2-S05] a defined NIF is preserved outside DRAFT; a missing NIF can be set, with $label', async (configuration) => {
      const { database } = fresh();
      const s = await seed(database);
      applyPragmas(database, configuration);
      const before = snapshot(database);
      const tryIn = (label: string, sql: string, refusal?: RegExp): void => {
        database.exec('BEGIN');
        try {
          if (refusal === undefined) database.exec(sql);
          else expect(() => database.exec(sql), label).toThrow(refusal);
        } finally {
          database.exec('ROLLBACK');
        }
        expect(snapshot(database), label).toEqual(before);
      };
      for (const status of COMPANY_STATUSES) {
        const { id, nif } = s.companies[status];
        const draft = status === 'DRAFT';
        tryIn(`${status} NIF changed`, `UPDATE companies SET nif = 'NIF-TESTE-0099' WHERE id = '${id}'`, draft ? undefined : NIF_PRESERVED);
        // Em ACTIVE, o CHECK de migração 1 também recusaria NULL; o trigger da 11 corre antes.
        tryIn(`${status} NIF removed`, `UPDATE companies SET nif = NULL WHERE id = '${id}'`, draft ? undefined : NIF_PRESERVED);
        tryIn(`${status} NIF unchanged`, `UPDATE companies SET nif = '${nif ?? ''}' WHERE id = '${id}'`);
      }
      tryIn('DRAFT -> INACTIVE removing the NIF in the same statement', `UPDATE companies SET status = 'INACTIVE', nif = NULL WHERE id = '${s.companies.DRAFT.id}'`);
      tryIn(
        'abandoned draft without NIF receives one (NULL -> value)',
        `UPDATE companies SET status = 'INACTIVE' WHERE id = '${s.bareDraft.id}'; UPDATE companies SET nif = 'NIF-TESTE-0011' WHERE id = '${s.bareDraft.id}'`,
      );
      tryIn('DRAFT without NIF -> ACTIVE (CHECK of migration 1)', `UPDATE companies SET status = 'ACTIVE' WHERE id = '${s.bareDraft.id}'`, ACTIVE_REQUIRES_NIF);
    });

    it.each(CONFIGURATIONS)('[C2-S06] branches are created and reactivated only in DRAFT or ACTIVE companies, with $label', async (configuration) => {
      const { database } = fresh();
      const s = await seed(database);
      applyPragmas(database, configuration);
      const before = snapshot(database);
      const insertBranch = (company: Company, status: BranchStatus, overrides: { tenantId?: string; companyId?: string } = {}): void => {
        database
          .prepare(
            `INSERT INTO branches (id, tenant_id, company_id, name, code, sector_type, status, created_at, updated_at)
             VALUES (?, ?, ?, 'Novo', ?, 'SUPERMARKET', ?, ?, ?)`,
          )
          .run(newId(), overrides.tenantId ?? company.tenantId, overrides.companyId ?? company.id, `N-${status}`, status, CREATED_AT, CREATED_AT);
      };
      const attempt = (label: string, action: () => void, refusal?: RegExp): void => {
        database.exec('BEGIN');
        try {
          if (refusal === undefined) action();
          else expect(action, label).toThrow(refusal);
          assertHistoryInvariant(database, label);
        } finally {
          database.exec('ROLLBACK');
        }
        expect(snapshot(database), label).toEqual(before);
      };
      for (const status of COMPANY_STATUSES) {
        const company = s.companies[status];
        const open = OPEN_COMPANY_STATUSES.includes(status);
        for (const branchStatus of ['ACTIVE', 'INACTIVE'] as const) {
          attempt(`create ${branchStatus} in ${status}`, () => insertBranch(company, branchStatus), open ? undefined : BRANCH_NOT_CREATED);
        }
        attempt(
          `reactivate in ${status}`,
          () => database.prepare("UPDATE branches SET status = 'ACTIVE' WHERE id = ?").run(s.closed[status].id),
          open ? undefined : BRANCH_NOT_REACTIVATED,
        );
        attempt(`deactivate in ${status}`, () => database.prepare("UPDATE branches SET status = 'INACTIVE' WHERE id = ?").run(s.open[status].id));
        attempt(`rename in ${status}`, () => database.prepare("UPDATE branches SET name = 'Renomeado', code = 'OUTRO' WHERE id = ?").run(s.closed[status].id));
      }
      attempt('create in a missing company', () => insertBranch(s.companies.ACTIVE, 'ACTIVE', { companyId: newId() }), BRANCH_NOT_CREATED);
      attempt(
        'create with the company of another tenant',
        () => insertBranch(s.companies.ACTIVE, 'ACTIVE', { tenantId: s.companies.DRAFT.tenantId }),
        BRANCH_NOT_CREATED,
      );
    });

    it.each(CONFIGURATIONS)('[C2-S07] no company transition changes branches, memberships, roles or assignments (no cascade) with $label', async (configuration) => {
      const { database } = fresh();
      const s = await seed(database);
      applyPragmas(database, configuration);
      const dependants = (): unknown => {
        const all = snapshot(database);
        return { ...all, companies: undefined, company_status_events: undefined };
      };
      const before = dependants();
      const paths: readonly (readonly [CompanyStatus, readonly CompanyStatus[]])[] = [
        ['ACTIVE', ['SUSPENDED', 'ACTIVE', 'INACTIVE', 'ACTIVE']],
        ['DRAFT', ['INACTIVE', 'ACTIVE', 'SUSPENDED', 'INACTIVE']],
      ];
      database.exec('BEGIN');
      for (const [start, steps] of paths) {
        for (const next of steps) {
          database.prepare('UPDATE companies SET status = ? WHERE id = ?').run(next, s.companies[start].id);
          expect(dependants(), `${start} -> ${next}`).toEqual(before);
        }
      }
      assertHistoryInvariant(database);
      database.exec('ROLLBACK');
    });

    it('[C2-S08] creates exactly the sixteen triggers, two tables and two indexes of migration 11', () => {
      const { database } = fresh();
      const definitions = database
        .prepare("SELECT name, tbl_name, sql FROM sqlite_schema WHERE type = 'trigger' AND name IN (SELECT value FROM json_each(?)) ORDER BY name")
        .all(JSON.stringify(LIFECYCLE_TRIGGERS)) as { name: string; tbl_name: string; sql: string }[];
      expect(definitions.map((row) => row.name)).toEqual([...LIFECYCLE_TRIGGERS].sort());
      for (const { name, sql } of definitions) {
        const writer = /_event_on_(insert|transition)$/.test(name);
        expect(sql, name).toMatch(writer ? /\bAFTER (INSERT|UPDATE OF status) ON (companies|branches)\b/ : /\bBEFORE (INSERT|UPDATE|DELETE)\b/);
        if (!writer) expect(sql, name).toMatch(/RAISE\(ABORT, 'constraint failed: /);
      }
      expect(
        database
          .prepare("SELECT type, name FROM sqlite_schema WHERE name LIKE '%status_events%' AND name NOT LIKE 'sqlite_%' AND type IN ('table', 'index') ORDER BY name")
          .all(),
      ).toEqual([
        { name: 'branch_status_events', type: 'table' },
        { name: 'branch_status_events_branch_idx', type: 'index' },
        { name: 'company_status_events', type: 'table' },
        { name: 'company_status_events_company_idx', type: 'index' },
      ]);
      // DP-C2P-07: sem guardas de rowid nas tabelas de histórico; ROWID_GUARDED_TABLES (PD-76) inalterado.
      expect(LATEST.sql).not.toMatch(/rowid_positive|NEW\.rowid/);
      expect(database.prepare("SELECT sql FROM sqlite_schema WHERE name = 'company_status_events'").pluck().get()).toMatch(/\) STRICT$/);
    });
  });

  describe('history (C2-H)', () => {
    it('[C2-H01] writes CREATED and TRANSITION events by trigger, with occurred_at from the row', async () => {
      const { database } = fresh();
      const tenant = createSqliteTenantPersistence(database);
      const lifecycle = testLifecycle(database);
      const company = newCompany({ status: 'DRAFT' });
      const context = contextFor(company.tenantId);
      await tenant.companies.create(context, company);
      const branch = createBranch(branchInput(company, { status: 'INACTIVE' }));
      await tenant.branches.create(context, branch);
      const active = await changeCompanyStatus(lifecycle, company, 'ACTIVE', LATER);
      await changeBranchStatus(lifecycle, branch, 'ACTIVE', LATER);
      // DP-C2P-11: o instante é o do chamador; pode ser anterior ao do evento anterior (a ordem é a sequência).
      await changeCompanyStatus(lifecycle, active, 'SUSPENDED', UPDATED_AT);

      expect(companyEvents(database, company.id)).toEqual([
        { company_id: company.id, kind: 'CREATED', new_status: 'DRAFT', occurred_at: CREATED_AT, previous_status: null, sequence: 1, tenant_id: company.tenantId },
        { company_id: company.id, kind: 'TRANSITION', new_status: 'ACTIVE', occurred_at: LATER, previous_status: 'DRAFT', sequence: 2, tenant_id: company.tenantId },
        { company_id: company.id, kind: 'TRANSITION', new_status: 'SUSPENDED', occurred_at: UPDATED_AT, previous_status: 'ACTIVE', sequence: 3, tenant_id: company.tenantId },
      ]);
      expect(branchEvents(database, branch.id)).toEqual([
        { branch_id: branch.id, company_id: company.id, kind: 'CREATED', new_status: 'INACTIVE', occurred_at: CREATED_AT, previous_status: null, sequence: 1, tenant_id: company.tenantId },
        { branch_id: branch.id, company_id: company.id, kind: 'TRANSITION', new_status: 'ACTIVE', occurred_at: LATER, previous_status: 'INACTIVE', sequence: 2, tenant_id: company.tenantId },
      ]);
      // O `update` comum (nomes) não gera eventos.
      await tenant.companies.update(context, restoreCompany({ ...company, legalName: 'Outro Nome, Lda.', status: 'SUSPENDED', updatedAt: UPDATED_AT }));
      expect(companyEvents(database, company.id)).toHaveLength(3);
      assertHistoryInvariant(database);
    });

    it.each(CONFIGURATIONS)('[C2-H02] refuses forged, chained, replaced, upserted, updated and deleted events with $label', async (configuration) => {
      const { database } = fresh();
      const s = await seed(database);
      applyPragmas(database, configuration);
      const before = snapshot(database);
      const active = s.companies.ACTIVE;
      const other = s.companies.DRAFT;
      const nextCompany = companyEvents(database).length + 1;
      const lastCompany = nextCompany - 1;
      const nextBranch = branchEvents(database).length + 1;
      const openBranch = s.open.ACTIVE;
      const companyEvent = (
        values: { sequence?: number; tenant?: string; company?: string; kind: string; previous: string | null; next: string; rowid?: number },
        verb = 'INSERT',
        tail = '',
      ): string =>
        `${verb} INTO company_status_events (${values.rowid === undefined ? '' : 'rowid, '}sequence, tenant_id, company_id, kind, previous_status, new_status, occurred_at)
         VALUES (${values.rowid === undefined ? '' : `${values.rowid}, `}${values.sequence ?? nextCompany}, '${values.tenant ?? active.tenantId}', '${values.company ?? active.id}',
           '${values.kind}', ${values.previous === null ? 'NULL' : `'${values.previous}'`}, '${values.next}', '${LATER}') ${tail}`;
      const branchEvent = (
        values: { sequence?: number; tenant?: string; company?: string; branch?: string; kind: string; previous: string | null; next: string; rowid?: number },
        verb = 'INSERT',
        tail = '',
      ): string =>
        `${verb} INTO branch_status_events (${values.rowid === undefined ? '' : 'rowid, '}sequence, tenant_id, company_id, branch_id, kind, previous_status, new_status, occurred_at)
         VALUES (${values.rowid === undefined ? '' : `${values.rowid}, `}${values.sequence ?? nextBranch}, '${values.tenant ?? active.tenantId}', '${values.company ?? active.id}',
           '${values.branch ?? openBranch.id}', '${values.kind}', ${values.previous === null ? 'NULL' : `'${values.previous}'`}, '${values.next}', '${LATER}') ${tail}`;

      const attacks: readonly (readonly [string, string, RegExp])[] = [
        ['company BASELINE forged with the current status', companyEvent({ kind: 'BASELINE', next: 'ACTIVE', previous: null }), COMPANY_EVENT_GUARD],
        ['company CREATED duplicated', companyEvent({ kind: 'CREATED', next: 'ACTIVE', previous: null }), COMPANY_EVENT_GUARD],
        ['company TRANSITION repeated (ACTIVE -> ACTIVE)', companyEvent({ kind: 'TRANSITION', next: 'ACTIVE', previous: 'ACTIVE' }), COMPANY_EVENT_CHANGE],
        ['company TRANSITION chained but contrary to the current status', companyEvent({ kind: 'TRANSITION', next: 'SUSPENDED', previous: 'ACTIVE' }), COMPANY_EVENT_GUARD],
        ['company TRANSITION with a wrong previous status', companyEvent({ kind: 'TRANSITION', next: 'ACTIVE', previous: 'DRAFT' }), COMPANY_EVENT_GUARD],
        ['company event with the tenant of another company', companyEvent({ kind: 'CREATED', next: 'ACTIVE', previous: null, tenant: other.tenantId }), COMPANY_EVENT_GUARD],
        ['company event for a missing company', companyEvent({ company: newId(), kind: 'CREATED', next: 'DRAFT', previous: null }), COMPANY_EVENT_GUARD],
        ['company event with a sequence gap', companyEvent({ kind: 'TRANSITION', next: 'ACTIVE', previous: 'ACTIVE', sequence: nextCompany + 5 }), COMPANY_EVENT_GUARD],
        ['company event repeating the last sequence', companyEvent({ kind: 'TRANSITION', next: 'SUSPENDED', previous: 'ACTIVE', sequence: lastCompany }), COMPANY_EVENT_GUARD],
        ['company INSERT OR REPLACE on sequence 1', companyEvent({ kind: 'TRANSITION', next: 'SUSPENDED', previous: 'ACTIVE', sequence: 1 }, 'INSERT OR REPLACE'), COMPANY_EVENT_GUARD],
        ['company REPLACE on the last sequence', companyEvent({ kind: 'TRANSITION', next: 'SUSPENDED', previous: 'ACTIVE', sequence: lastCompany }, 'REPLACE'), COMPANY_EVENT_GUARD],
        ['company REPLACE on an existing rowid', companyEvent({ kind: 'TRANSITION', next: 'SUSPENDED', previous: 'ACTIVE', rowid: 1 }, 'REPLACE'), COMPANY_EVENT_GUARD],
        ['company event with rowid 0', companyEvent({ kind: 'TRANSITION', next: 'SUSPENDED', previous: 'ACTIVE', rowid: 0 }), COMPANY_EVENT_GUARD],
        ['company event with rowid -1', companyEvent({ kind: 'TRANSITION', next: 'SUSPENDED', previous: 'ACTIVE', rowid: -1 }), COMPANY_EVENT_GUARD],
        ['company event with a huge rowid', companyEvent({ kind: 'TRANSITION', next: 'SUSPENDED', previous: 'ACTIVE', rowid: 9007199254740000 }), COMPANY_EVENT_GUARD],
        [
          'company UPSERT on sequence 1, DO UPDATE',
          companyEvent({ kind: 'TRANSITION', next: 'SUSPENDED', previous: 'ACTIVE', sequence: 1 }, 'INSERT', "ON CONFLICT (sequence) DO UPDATE SET occurred_at = 'x'"),
          COMPANY_EVENT_GUARD,
        ],
        ['company UPSERT on sequence 1, DO NOTHING', companyEvent({ kind: 'CREATED', next: 'ACTIVE', previous: null, sequence: 1 }, 'INSERT', 'ON CONFLICT DO NOTHING'), COMPANY_EVENT_GUARD],
        [
          'company events forged for every company in one statement',
          `INSERT INTO company_status_events (sequence, tenant_id, company_id, kind, previous_status, new_status, occurred_at)
           SELECT ${nextCompany} + row_number() OVER (ORDER BY rowid) - 1, tenant_id, id, 'BASELINE', NULL, status, '${LATER}' FROM companies`,
          COMPANY_EVENT_GUARD,
        ],
        ['company event occurred_at updated', `UPDATE company_status_events SET occurred_at = '${LATER}' WHERE sequence = 1`, COMPANY_EVENT_IMMUTABLE],
        ['company event rowid updated', 'UPDATE company_status_events SET rowid = 999 WHERE sequence = 1', COMPANY_EVENT_IMMUTABLE],
        ['company UPDATE OR REPLACE colliding on sequence', 'UPDATE OR REPLACE company_status_events SET sequence = 1 WHERE sequence = 2', COMPANY_EVENT_IMMUTABLE],
        ['company UPDATE OR REPLACE colliding on rowid', 'UPDATE OR REPLACE company_status_events SET rowid = 1 WHERE rowid = 2', COMPANY_EVENT_IMMUTABLE],
        ['company events deleted', 'DELETE FROM company_status_events', COMPANY_EVENT_NEVER_DELETED],
        ['company event deleted by sequence', `DELETE FROM company_status_events WHERE sequence = ${lastCompany}`, COMPANY_EVENT_NEVER_DELETED],
        ['company event deleted by rowid', 'DELETE FROM company_status_events WHERE rowid = 1', COMPANY_EVENT_NEVER_DELETED],
        ['branch BASELINE forged', branchEvent({ kind: 'BASELINE', next: 'ACTIVE', previous: null }), BRANCH_EVENT_GUARD],
        ['branch CREATED duplicated', branchEvent({ kind: 'CREATED', next: 'ACTIVE', previous: null }), BRANCH_EVENT_GUARD],
        ['branch TRANSITION repeated', branchEvent({ kind: 'TRANSITION', next: 'ACTIVE', previous: 'ACTIVE' }), BRANCH_EVENT_CHANGE],
        ['branch TRANSITION contrary to the current status', branchEvent({ kind: 'TRANSITION', next: 'INACTIVE', previous: 'ACTIVE' }), BRANCH_EVENT_GUARD],
        ['branch TRANSITION with a wrong previous status', branchEvent({ kind: 'TRANSITION', next: 'ACTIVE', previous: 'INACTIVE' }), BRANCH_EVENT_GUARD],
        ['branch event with another company', branchEvent({ company: other.id, kind: 'CREATED', next: 'ACTIVE', previous: null, tenant: other.tenantId }), BRANCH_EVENT_GUARD],
        ['branch event with a sequence gap', branchEvent({ kind: 'TRANSITION', next: 'ACTIVE', previous: 'ACTIVE', sequence: nextBranch + 3 }), BRANCH_EVENT_GUARD],
        ['branch INSERT OR REPLACE on sequence 1', branchEvent({ kind: 'TRANSITION', next: 'INACTIVE', previous: 'ACTIVE', sequence: 1 }, 'INSERT OR REPLACE'), BRANCH_EVENT_GUARD],
        ['branch REPLACE on an existing rowid', branchEvent({ kind: 'TRANSITION', next: 'INACTIVE', previous: 'ACTIVE', rowid: 1 }, 'REPLACE'), BRANCH_EVENT_GUARD],
        ['branch event with rowid 0', branchEvent({ kind: 'TRANSITION', next: 'INACTIVE', previous: 'ACTIVE', rowid: 0 }), BRANCH_EVENT_GUARD],
        [
          'branch UPSERT on sequence 1',
          branchEvent({ kind: 'TRANSITION', next: 'INACTIVE', previous: 'ACTIVE', sequence: 1 }, 'INSERT', "ON CONFLICT (sequence) DO UPDATE SET occurred_at = 'x'"),
          BRANCH_EVENT_GUARD,
        ],
        ['branch event updated', `UPDATE branch_status_events SET new_status = 'INACTIVE' WHERE sequence = 1`, BRANCH_EVENT_IMMUTABLE],
        ['branch UPDATE OR REPLACE colliding on sequence', 'UPDATE OR REPLACE branch_status_events SET sequence = 1 WHERE sequence = 2', BRANCH_EVENT_IMMUTABLE],
        ['branch events deleted', 'DELETE FROM branch_status_events', BRANCH_EVENT_NEVER_DELETED],
      ];
      expect(attacks).toHaveLength(39);
      for (const [label, sql, refusal] of attacks) {
        expect(() => database.exec(sql), label).toThrow(refusal);
        expect(snapshot(database), label).toEqual(before);
        assertHistoryInvariant(database, label);
      }
      expect(database.inTransaction).toBe(false);
    });

    it.each(CONFIGURATIONS)('[C2-H03] a rolled-back transaction or savepoint leaves no event, with $label', async (configuration) => {
      const { database } = fresh();
      const s = await seed(database);
      applyPragmas(database, configuration);
      const before = snapshot(database);
      database.exec('BEGIN');
      database.prepare("UPDATE companies SET status = 'SUSPENDED' WHERE id = ?").run(s.companies.ACTIVE.id);
      database.exec('ROLLBACK');
      expect(snapshot(database)).toEqual(before);

      database.exec('BEGIN');
      database.exec('SAVEPOINT transition');
      database.prepare("UPDATE companies SET status = 'SUSPENDED' WHERE id = ?").run(s.companies.ACTIVE.id);
      database.prepare("UPDATE branches SET status = 'INACTIVE' WHERE id = ?").run(s.open.ACTIVE.id);
      expect(companyEvents(database)).toHaveLength((before['company_status_events'] ?? []).length + 1);
      database.exec('ROLLBACK TO transition');
      database.exec('RELEASE transition');
      database.exec('COMMIT');
      expect(snapshot(database)).toEqual(before);
      assertHistoryInvariant(database);
    });
  });

  describe('migration (C2-M)', () => {
    it('[C2-M01] installs migration 11 on a new database; only additive objects; checksums 1-10 unchanged', () => {
      const { database } = fresh([]);
      expect(runMigrations(database)).toEqual({ applied: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], currentVersion: 11 });
      expect(MIGRATIONS.slice(0, 10).map(migrationChecksum)).toEqual(PUBLISHED_CHECKSUMS_1_TO_10);
      expect(LATEST).toMatchObject({ name: 'company_and_branch_lifecycle', version: 11 });
      expect(Object.isFrozen(LATEST)).toBe(true);
      const sql = LATEST.sql;
      expect(sql).not.toMatch(/\b(ALTER TABLE|DROP|DELETE FROM)\b|\bUPDATE\s+\w+\s+SET\b/i);
      expect([...sql.matchAll(/CREATE TRIGGER (\w+)/g)].map((match) => match[1]).sort()).toEqual([...LIFECYCLE_TRIGGERS].sort());
      expect([...sql.matchAll(/CREATE TABLE (\w+)/g)].map((match) => match[1])).toEqual(['company_status_events', 'branch_status_events']);
      // Só a linha de base insere dados, por INSERT ... SELECT, antes das guardas do histórico.
      const inserts = [...sql.matchAll(/^INSERT INTO (\w+)/gm)].map((match) => match[1]);
      expect(inserts).toEqual(['company_status_events', 'branch_status_events']);
      expect(sql.indexOf('INSERT INTO company_status_events')).toBeLessThan(sql.indexOf('CREATE TRIGGER company_status_events_insert_matches_company'));
      expect(triggerNames(database)).toEqual(expect.arrayContaining(LIFECYCLE_TRIGGERS));
      expect(database.prepare('SELECT checksum FROM schema_migrations ORDER BY version').pluck().all()).toEqual([
        ...PUBLISHED_CHECKSUMS_1_TO_10,
        migrationChecksum(LATEST),
      ]);
      expect(companyEvents(database)).toEqual([]);
      expect(branchEvents(database)).toEqual([]);
    });

    it('[C2-M02] upgrades a v10 database with data in every state: rows preserved, BASELINE per row, nothing refused', async () => {
      const { database } = fresh(MIGRATED_TO_10);
      // Dados v10 escritos por SQL, como a v10 os aceitava (incluindo os que a 11 já não aceitaria criar).
      const legacy = {
        draftForeign: { id: newId(), jurisdiction: 'PT', nif: null, status: 'DRAFT', tenant: newId() },
        active: { id: newId(), jurisdiction: 'ZZ', nif: 'NIF-TESTE-0021', status: 'ACTIVE', tenant: newId() },
        suspendedWithoutNif: { id: newId(), jurisdiction: 'ZZ', nif: null, status: 'SUSPENDED', tenant: newId() },
        inactive: { id: newId(), jurisdiction: 'ZZ', nif: 'NIF-TESTE-0023', status: 'INACTIVE', tenant: newId() },
        inactiveWithoutNif: { id: newId(), jurisdiction: 'ZZ', nif: null, status: 'INACTIVE', tenant: newId() },
      } as const;
      for (const row of Object.values(legacy)) {
        database
          .prepare(
            `INSERT INTO companies (id, tenant_id, jurisdiction, legal_name, nif, status, created_at, updated_at)
             VALUES (?, ?, ?, 'Legado, Lda.', ?, ?, ?, ?)`,
          )
          .run(row.id, row.tenant, row.jurisdiction, row.nif, row.status, CREATED_AT, UPDATED_AT);
      }
      const branches = [
        { company: legacy.active, id: newId(), status: 'ACTIVE' },
        { company: legacy.active, id: newId(), status: 'INACTIVE' },
        // Estabelecimento ACTIVE numa empresa INACTIVE (P15): aceite pela v10, mantém-se.
        { company: legacy.inactive, id: newId(), status: 'ACTIVE' },
        { company: legacy.suspendedWithoutNif, id: newId(), status: 'INACTIVE' },
      ] as const;
      branches.forEach((branch, index) => {
        database
          .prepare(
            `INSERT INTO branches (id, tenant_id, company_id, name, code, sector_type, status, created_at, updated_at)
             VALUES (?, ?, ?, 'Legado', ?, 'SUPERMARKET', ?, ?, ?)`,
          )
          .run(branch.id, branch.company.tenant, branch.company.id, `L-${index}`, branch.status, CREATED_AT, UPDATED_AT);
      });
      // Associação ACTIVE numa empresa INACTIVE (P17): a 11 não a restringe (DP-C2P-08).
      const user = newUser();
      await createSqliteUserDirectory(database).create(user);
      database
        .prepare(
          `INSERT INTO company_memberships (id, user_id, tenant_id, company_id, scope, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'COMPANY_WIDE', 'ACTIVE', ?, ?)`,
        )
        .run(newId(), user.id, legacy.inactive.tenant, legacy.inactive.id, CREATED_AT, CREATED_AT);
      const tables = database
        .prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'schema_migrations' ORDER BY name")
        .pluck()
        .all() as string[];
      const rowsOf = (): Record<string, unknown[]> =>
        Object.fromEntries(tables.map((table) => [table, database.prepare(`SELECT rowid, * FROM ${table} ORDER BY rowid`).all()]));
      const before = rowsOf();
      const checksumsBefore = database.prepare('SELECT version, checksum, applied_at FROM schema_migrations ORDER BY version').all();
      expect(inspectMigrations(database)).toMatchObject({ appliedVersions: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], pendingVersions: [11] });
      const windowStart = new Date().toISOString();

      expect(runMigrations(database)).toEqual({ applied: [11], currentVersion: 11 });

      const windowEnd = new Date().toISOString();
      expect(rowsOf()).toEqual(before);
      expect(database.prepare('SELECT version, checksum, applied_at FROM schema_migrations WHERE version <= 10 ORDER BY version').all()).toEqual(
        checksumsBefore,
      );
      const companyRows = database.prepare('SELECT tenant_id, id, status FROM companies ORDER BY rowid').all() as {
        tenant_id: string;
        id: string;
        status: string;
      }[];
      const baseline = companyEvents(database);
      const withoutInstant = ({ occurred_at: instant, ...rest }: EventRow): Omit<EventRow, 'occurred_at'> => {
        expect(instant).toMatch(ISO_INSTANT);
        return rest;
      };
      expect(baseline.map(withoutInstant)).toEqual(
        companyRows.map((row, index) => ({
          company_id: row.id,
          kind: 'BASELINE',
          new_status: row.status,
          previous_status: null,
          sequence: index + 1,
          tenant_id: row.tenant_id,
        })),
      );
      expect(new Set(baseline.map((event) => event.new_status))).toEqual(new Set(COMPANY_STATUSES));
      const branchRows = database.prepare('SELECT tenant_id, company_id, id, status FROM branches ORDER BY rowid').all() as {
        tenant_id: string;
        company_id: string;
        id: string;
        status: string;
      }[];
      const branchBaseline = branchEvents(database);
      expect(branchBaseline.map(withoutInstant)).toEqual(
        branchRows.map((row, index) => ({
          branch_id: row.id,
          company_id: row.company_id,
          kind: 'BASELINE',
          new_status: row.status,
          previous_status: null,
          sequence: index + 1,
          tenant_id: row.tenant_id,
        })),
      );
      expect(new Set(branchBaseline.map((event) => event.new_status))).toEqual(new Set(['ACTIVE', 'INACTIVE']));
      for (const event of [...baseline, ...branchBaseline]) {
        expect(event.occurred_at).toMatch(ISO_INSTANT);
        expect(event.occurred_at >= windowStart.slice(0, 19) && event.occurred_at.slice(0, 19) <= windowEnd.slice(0, 19)).toBe(true);
      }
      expect(database.prepare('PRAGMA integrity_check').pluck().get()).toBe('ok');
      assertHistoryInvariant(database, 'after upgrade');
      expect(runMigrations(database)).toEqual({ applied: [], currentVersion: 11 });

      // Empresa SUSPENDED sem NIF herdada da v10: sem NIF não reactiva; com NIF (NULL -> valor) reactiva.
      const lifecycle = testLifecycle(database);
      const tenant = createSqliteTenantPersistence(database);
      const context = contextFor(parseTenantId(legacy.suspendedWithoutNif.tenant));
      const reactivate = (): Promise<unknown> =>
        lifecycle.companies.changeStatus(context, { at: LATER, expected: 'SUSPENDED', id: legacy.suspendedWithoutNif.id as never, next: 'ACTIVE' });
      await expect(reactivate()).rejects.toMatchObject({ reason: 'tax-id-policy-failed' });
      const stored = await tenant.companies.findById(context, legacy.suspendedWithoutNif.id as never);
      await tenant.companies.update(context, restoreCompany({ ...(stored as Company), nif: 'NIF-TESTE-0042' }));
      await expect(reactivate()).resolves.toMatchObject({ outcome: 'applied', previous: 'SUSPENDED', record: { nif: 'NIF-TESTE-0042', status: 'ACTIVE' } });
      expect(companyEvents(database, legacy.suspendedWithoutNif.id).map((event) => [event.kind, event.previous_status, event.new_status])).toEqual([
        ['BASELINE', null, 'SUSPENDED'],
        ['TRANSITION', 'SUSPENDED', 'ACTIVE'],
      ]);
      assertHistoryInvariant(database, 'after reactivation');
    });

    it.each([
      ['at the end', (sql: string) => `${sql}\nSELECT * FROM missing_table;`],
      [
        'in the middle',
        (sql: string) => {
          const parts = sql.split('CREATE TRIGGER');
          return [...parts.slice(0, 6), ' missing_guard AFTER INSERT ON missing_table BEGIN SELECT 1; END;\n', ...parts.slice(6)].join('CREATE TRIGGER');
        },
      ],
    ])('[C2-M03] rolls back a migration 11 failing %s, leaving no table, event or trigger', (_where, breakSql) => {
      const { database } = fresh(MIGRATED_TO_10);
      database
        .prepare(
          `INSERT INTO companies (id, tenant_id, jurisdiction, legal_name, nif, status, created_at, updated_at)
           VALUES (?, ?, 'ZZ', 'Legado, Lda.', 'NIF-TESTE-0031', 'ACTIVE', ?, ?)`,
        )
        .run(newId(), newId(), CREATED_AT, CREATED_AT);
      const objects = (): unknown[] => database.prepare('SELECT type, name FROM sqlite_schema ORDER BY name').all();
      const before = { objects: objects(), rows: database.prepare('SELECT rowid, * FROM companies').all() };
      const broken = breakSql(LATEST.sql);
      expect(broken).not.toBe(LATEST.sql);

      expect(() => runMigrations(database, [...MIGRATED_TO_10, { ...LATEST, sql: broken }])).toThrow(/missing_table/);

      expect(objects()).toEqual(before.objects);
      expect(database.prepare('SELECT rowid, * FROM companies').all()).toEqual(before.rows);
      expect(database.prepare("SELECT count(*) FROM sqlite_schema WHERE name LIKE '%status_event%'").pluck().get()).toBe(0);
      expect(inspectMigrations(database)).toMatchObject({ pendingVersions: [11] });
      expect(runMigrations(database)).toEqual({ applied: [11], currentVersion: 11 });
      expect(companyEvents(database)).toHaveLength(1);
    });

    it('[C2-M04] refuses a downgrade and an altered migration 11 without touching the file', async () => {
      const { database, temporary } = fresh();
      await seed(database);
      database.close();
      const hashBefore = fileHash(temporary.filename);
      const reopened = temporary.open();

      expect(() => runMigrations(reopened, MIGRATED_TO_10)).toThrow(/unknown-schema-version/);
      expect(() => inspectMigrations(reopened, MIGRATED_TO_10)).toThrow(/unknown-schema-version/);
      expect(() => inspectMigrations(reopened, [...MIGRATED_TO_10, { ...LATEST, sql: `${LATEST.sql}\n` }])).toThrow(/migration-checksum-mismatch/);
      expect(() =>
        runMigrations(reopened, [...MIGRATED_TO_10, { ...LATEST, sql: LATEST.sql.replace("OLD.status IS NOT 'DRAFT'", "OLD.status = 'ACTIVE'") }]),
      ).toThrow(/migration-checksum-mismatch/);
      reopened.close();
      expect(fileHash(temporary.filename)).toBe(hashBefore);
    });

    it('[C2-M05] the local service refuses migration 11 under the strict policy, then applies it and exposes no transition', async () => {
      const { database, temporary } = fresh(MIGRATED_TO_10);
      const company = newCompany();
      database
        .prepare(
          `INSERT INTO companies (id, tenant_id, jurisdiction, legal_name, nif, status, created_at, updated_at)
           VALUES (?, ?, 'ZZ', ?, ?, 'ACTIVE', ?, ?)`,
        )
        .run(company.id, company.tenantId, company.legalName, company.nif, company.createdAt, company.updatedAt);
      database.close();
      const hashBefore = fileHash(temporary.filename);
      const strict = createServiceUnderTest(
        serviceConfig(temporary.filename, { startupPolicy: { onMissingDatabase: 'fail', onPendingMigrations: 'fail' } }),
      );
      running.push(strict);
      await expect(strict.service.start()).rejects.toMatchObject({ reason: 'pending-migrations' });
      expect(fileHash(temporary.filename)).toBe(hashBefore);

      const applying = createServiceUnderTest(serviceConfig(temporary.filename));
      running.push(applying);
      await applying.service.start();
      expect(applying.service.startupReport).toMatchObject({ appliedMigrations: [11], schemaVersion: 11 });
      const { service } = applying;
      const context = contextFor(company.tenantId);
      await expect(service.companies.findById(context, company.id)).resolves.toEqual(company);

      // C2-R04: nenhuma transição exposta pelo serviço, nem nas fachadas nem nos stores da transacção.
      // @ts-expect-error -- CompanyRepository has no changeStatus (DP-C2P-06).
      expect(service.companies.changeStatus).toBeUndefined();
      // @ts-expect-error -- BranchRepository has no changeStatus (DP-C2P-06).
      expect(service.branches.changeStatus).toBeUndefined();
      expect(Object.keys(service.companies).sort()).toEqual(['create', 'findById', 'update']);
      expect(Object.keys(service.branches).sort()).toEqual(['create', 'findById', 'listByCompany', 'update']);
      expect(
        service.transaction((stores) => ({
          branches: Object.keys(stores.branches).sort(),
          companies: Object.keys(stores.companies).sort(),
          exposed: 'changeStatus' in stores.companies || 'changeStatus' in stores.branches,
          keys: Object.keys(stores).sort(),
        })),
      ).toEqual({ branches: ['create', 'findById', 'listByCompany', 'update'], companies: ['create', 'findById', 'update'], exposed: false, keys: ['branches', 'companies'] });
      expect(Object.keys(service).filter((key) => /lifecycle|status/i.test(key))).toEqual([]);

      // O `update` comum não muda o estado, pela fachada nem pelos stores.
      await expect(service.companies.update(context, deactivateCompany(company, UPDATED_AT))).rejects.toMatchObject({ reason: 'status-mismatch' });
      let refused: unknown;
      try {
        service.transaction((stores) => stores.companies.update(context, deactivateCompany(company, UPDATED_AT)));
      } catch (error) {
        refused = error;
      }
      expect(refused).toMatchObject({ name: 'RecordConflictError', reason: 'status-mismatch' });
      await expect(service.companies.create(context, newCompany({ tenantId: company.tenantId }))).rejects.toMatchObject({
        reason: 'tenant-already-has-company',
      });
      await applying.service.stop();
    });

    it('[C2-M06] the PD-76 pre-check still refuses a v10 database with a legacy non-positive company rowid', async () => {
      const { database, temporary } = fresh(MIGRATIONS.slice(0, 6));
      const legacy = newCompany();
      database
        .prepare(
          `INSERT INTO companies (rowid, id, tenant_id, jurisdiction, legal_name, nif, status, created_at, updated_at)
           VALUES (-3, ?, ?, 'ZZ', 'Legado, Lda.', 'NIF-TESTE-0001', 'ACTIVE', ?, ?)`,
        )
        .run(legacy.id, legacy.tenantId, CREATED_AT, CREATED_AT);
      runMigrations(database, MIGRATED_TO_10);
      database.close();
      const hashBefore = fileHash(temporary.filename);

      const applying = createServiceUnderTest(serviceConfig(temporary.filename));
      running.push(applying);
      await expect(applying.service.start()).rejects.toMatchObject({ reason: 'legacy-rowid-incompatible' });
      await applying.service.stop();
      expect(fileHash(temporary.filename)).toBe(hashBefore);
      const reopened = temporary.open();
      expect(inspectMigrations(reopened)).toMatchObject({ pendingVersions: [11] });
      reopened.close();
    });

    it('[C2-M07] a second applier that saw migration 11 pending before the first committed fails closed, with no double application', () => {
      const { temporary } = fresh(MIGRATED_TO_10);
      const first = temporary.open();
      const second = temporary.open();
      first.prepare(
        `INSERT INTO companies (id, tenant_id, jurisdiction, legal_name, nif, status, created_at, updated_at)
         VALUES (?, ?, 'ZZ', 'Legado, Lda.', NULL, 'DRAFT', ?, ?)`,
      ).run(newId(), newId(), CREATED_AT, CREATED_AT);
      // Janela real do executor: a segunda aplicação inspecciona (11 pendente) e só depois abre a sua
      // transacção. A primeira aplicação corre e confirma precisamente nessa janela.
      let reads = 0;
      const racing: Migration = {
        name: LATEST.name,
        sql: LATEST.sql,
        get version(): number {
          reads += 1;
          if (reads === 3) expect(runMigrations(first)).toEqual({ applied: [11], currentVersion: 11 });
          return 11;
        },
      };
      expect(() => runMigrations(second, [...MIGRATED_TO_10, racing])).toThrow(/already exists/);
      expect(reads).toBeGreaterThanOrEqual(3);
      for (const connection of [first, second]) {
        expect(connection.prepare('SELECT version FROM schema_migrations ORDER BY version').pluck().all()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
        expect(connection.prepare('SELECT count(*) FROM company_status_events').pluck().get()).toBe(1);
        expect(connection.inTransaction).toBe(false);
      }
      expect(triggerNames(second)).toEqual(expect.arrayContaining(LIFECYCLE_TRIGGERS));
      expect(runMigrations(second)).toEqual({ applied: [], currentVersion: 11 });
      assertHistoryInvariant(second);
    });

    it('[C2-M08] keeps the checksum of migration 11 unpinned until published (D-254 §3) while 1-10 stay pinned', () => {
      const { database } = fresh();
      const registered = database.prepare('SELECT checksum FROM schema_migrations WHERE version = 11').pluck().get();
      expect(registered).toBe(migrationChecksum(LATEST));
      expect(registered).toBe(createHash('sha256').update(LATEST.sql, 'utf8').digest('hex'));
      expect(migrationChecksum({ ...LATEST, sql: `${LATEST.sql} ` })).not.toBe(registered);
      expect(MIGRATIONS.slice(0, 10).map(migrationChecksum)).toEqual(PUBLISHED_CHECKSUMS_1_TO_10);
    });
  });

  describe('lifecycle channel and tax policy (C2-R)', () => {
    const activationOf = async (lifecycle: LifecycleChannel, database: SqliteDatabase): Promise<{ draft: Company; outcome: Promise<unknown> }> => {
      const draft = newCompany({ status: 'DRAFT' });
      await createSqliteTenantPersistence(database).companies.create(contextFor(draft.tenantId), draft);
      return { draft, outcome: changeCompanyStatus(lifecycle, draft, 'ACTIVE', LATER) };
    };

    it('[C2-R03] fails closed on activation with the empty, omitted or an invalid tax policy; other transitions still work', async () => {
      const { database } = fresh();
      const throwing = { ruleFor: (): never => { throw new Error('política avariada'); } } as TaxIdPolicy;
      const forgedRule = { ruleFor: () => ({ isValid: (): never => { throw new Error('regra avariada'); }, jurisdiction: 'ZZ', source: 'x' }) } as unknown as TaxIdPolicy;
      const compositions: readonly (readonly [string, LifecycleChannel])[] = [
        ['EMPTY_TAX_ID_POLICY (explicit)', createSqliteLifecyclePersistence(database, { taxIdPolicy: EMPTY_TAX_ID_POLICY })],
        ['options without a policy', createSqliteLifecyclePersistence(database, {} as never)],
        ['undefined options', createSqliteLifecyclePersistence(database, undefined as never)],
        ['null policy', createSqliteLifecyclePersistence(database, { taxIdPolicy: null as never })],
        ['policy without ruleFor', createSqliteLifecyclePersistence(database, { taxIdPolicy: {} as never })],
        ['policy with a non-function ruleFor', createSqliteLifecyclePersistence(database, { taxIdPolicy: { ruleFor: 1 } as never })],
        ['policy whose ruleFor throws', createSqliteLifecyclePersistence(database, { taxIdPolicy: throwing })],
        ['policy whose rule throws', createSqliteLifecyclePersistence(database, { taxIdPolicy: forgedRule })],
      ];
      for (const [label, lifecycle] of compositions) {
        const { draft, outcome } = await activationOf(lifecycle, database);
        await expect(outcome, label).rejects.toMatchObject({ name: LifecycleTransitionError.name, reason: 'tax-id-policy-failed' });
        expect(statusOf(database, 'companies', draft.id), label).toBe('DRAFT');
        // A política só intervém na entrada em ACTIVE: abandonar o rascunho continua possível.
        const abandoned = await changeCompanyStatus(lifecycle, draft, 'INACTIVE', LATER);
        await expect(changeCompanyStatus(lifecycle, abandoned, 'ACTIVE', LATER), label).rejects.toMatchObject({ reason: 'tax-id-policy-failed' });
      }
      // Reactivação de uma empresa suspensa com a política vazia: recusada; suspender/desactivar não dependem dela.
      const test = testLifecycle(database);
      const empty = createSqliteLifecyclePersistence(database, { taxIdPolicy: EMPTY_TAX_ID_POLICY });
      const { outcome } = await activationOf(test, database);
      const active = ((await outcome) as Company);
      const suspended = await changeCompanyStatus(empty, active, 'SUSPENDED', LATER);
      await expect(changeCompanyStatus(empty, suspended, 'ACTIVE', LATER)).rejects.toMatchObject({ reason: 'tax-id-policy-failed' });
      await expect(changeCompanyStatus(empty, suspended, 'INACTIVE', LATER)).resolves.toMatchObject({ status: 'INACTIVE' });
      assertHistoryInvariant(database);
    });

    it('[C2-R03] the test policy accepts a valid NIF and refuses an invalid one; the policy is read once at composition', async () => {
      const { database } = fresh();
      const options: { taxIdPolicy: TaxIdPolicy } = { taxIdPolicy: TEST_TAX_ID_POLICY };
      const lifecycle = createSqliteLifecyclePersistence(database, options);
      options.taxIdPolicy = createTaxIdPolicy([
        { isValid: () => true, jurisdiction: parseJurisdiction('ZZ'), source: 'Regra fictícia permissiva, só de teste' },
      ]);
      const invalid = newCompany({ nif: 'NIF-INVALIDO', status: 'DRAFT' });
      await createSqliteTenantPersistence(database).companies.create(contextFor(invalid.tenantId), invalid);
      await expect(changeCompanyStatus(lifecycle, invalid, 'ACTIVE', LATER)).rejects.toMatchObject({ reason: 'tax-id-policy-failed' });
      const { outcome } = await activationOf(lifecycle, database);
      await expect(outcome).resolves.toMatchObject({ status: 'ACTIVE' });
      expect(Object.isFrozen(lifecycle)).toBe(true);
      expect(Object.keys(lifecycle).sort()).toEqual(['branches', 'companies']);
    });

    it('[C2-R05] first activation and reactivation are distinguishable from the history (input for DP-C2P-12)', async () => {
      const { database } = fresh();
      const lifecycle = testLifecycle(database);
      const tenant = createSqliteTenantPersistence(database);
      const everActiveBefore = (companyId: string): boolean =>
        database
          .prepare(
            `SELECT EXISTS (SELECT 1 FROM company_status_events WHERE company_id = ? AND new_status = 'ACTIVE'
               AND sequence < (SELECT max(sequence) FROM company_status_events WHERE company_id = ?))`,
          )
          .pluck()
          .get(companyId, companyId) === 1;
      const first = newCompany({ status: 'DRAFT' });
      const abandoned = newCompany({ status: 'DRAFT' });
      const reactivated = newCompany({ status: 'DRAFT' });
      for (const company of [first, abandoned, reactivated]) await tenant.companies.create(contextFor(company.tenantId), company);
      await changeCompanyStatus(lifecycle, first, 'ACTIVE', LATER);
      const inactive = await changeCompanyStatus(lifecycle, abandoned, 'INACTIVE', LATER);
      await changeCompanyStatus(lifecycle, inactive, 'ACTIVE', LATER);
      const once = await changeCompanyStatus(lifecycle, reactivated, 'ACTIVE', LATER);
      const suspended = await changeCompanyStatus(lifecycle, once, 'SUSPENDED', LATER);
      await changeCompanyStatus(lifecycle, suspended, 'ACTIVE', LATER);
      // DRAFT -> ACTIVE e DRAFT -> INACTIVE -> ACTIVE nunca estiveram ACTIVE antes; a reactivação sim.
      expect([first, abandoned, reactivated].map((company) => everActiveBefore(company.id))).toEqual([false, false, true]);
      expect(companyEvents(database, abandoned.id).map((event) => event.previous_status)).toEqual([null, 'DRAFT', 'INACTIVE']);
    });

    it('[C2-R06] the compare-and-set refuses a write interleaved during validation (concurrent-change, not applied)', async () => {
      const { database } = fresh();
      const draft = newCompany({ status: 'DRAFT' });
      await createSqliteTenantPersistence(database).companies.create(contextFor(draft.tenantId), draft);
      // Regra fictícia que escreve na mesma ligação entre a leitura e a escrita do canal.
      const meddling = createTaxIdPolicy([
        {
          isValid: () => {
            database.prepare("UPDATE companies SET status = 'INACTIVE', updated_at = ? WHERE id = ?").run(UPDATED_AT, draft.id);
            return true;
          },
          jurisdiction: parseJurisdiction('ZZ'),
          source: 'Regra fictícia de teste que escreve durante a validação',
        },
      ]);
      const lifecycle = createSqliteLifecyclePersistence(database, { taxIdPolicy: meddling });
      const eventsBefore = companyEvents(database, draft.id);

      await expect(changeCompanyStatus(lifecycle, draft, 'ACTIVE', LATER)).rejects.toMatchObject({
        name: LifecycleTransitionError.name,
        reason: 'concurrent-change',
      });

      // A transacção inteira é revertida, incluindo a escrita intercalada.
      expect(statusOf(database, 'companies', draft.id)).toBe('DRAFT');
      expect(companyEvents(database, draft.id)).toEqual(eventsBefore);
      assertHistoryInvariant(database);
    });
  });

  describe('concurrency (C2-C)', () => {
    const secondConnection = (filename: string): SqliteDatabase => {
      const connection = openSqliteDatabase({ busyTimeoutMs: 0, filename });
      extraConnections.push(connection);
      return connection;
    };

    it('[C2-C01] two connections, same transition from the same expected status: exactly one applies', async () => {
      const { database, temporary } = fresh();
      const s = await seed(database);
      const other = secondConnection(temporary.filename);
      const a = testLifecycle(database);
      const b = testLifecycle(other);
      const company = s.companies.ACTIVE;
      const eventsBefore = companyEvents(database, company.id).length;

      // B sem bloqueio enquanto A detém a escrita: conflito concorrente, nada escrito.
      database.exec('BEGIN IMMEDIATE');
      await expect(changeCompanyStatus(b, company, 'SUSPENDED', LATER)).rejects.toMatchObject({ reason: 'concurrent-change' });
      database.exec('ROLLBACK');

      await expect(changeCompanyStatus(a, company, 'SUSPENDED', LATER)).resolves.toMatchObject({ status: 'SUSPENDED' });
      // B com o estado esperado antigo, depois do commit de A: estado obsoleto — também quando o par
      // pedido seria, a partir do estado actual, "sem mudança" ou uma transição proibida.
      for (const next of ['SUSPENDED', 'INACTIVE', 'ACTIVE'] as const) {
        await expect(b.companies.changeStatus(contextFor(company.tenantId), { at: LATER, expected: 'ACTIVE', id: company.id, next })).rejects.toMatchObject({
          reason: 'stale-status',
        });
      }
      expect(companyEvents(other, company.id)).toHaveLength(eventsBefore + 1);
      assertHistoryInvariant(other);
    });

    it('[C2-C02] alternating connections keep sequences unique and contiguous', async () => {
      const { database, temporary } = fresh();
      const s = await seed(database);
      const other = secondConnection(temporary.filename);
      const channels = [testLifecycle(database), testLifecycle(other)];
      let turn = 0;
      for (const status of ['DRAFT', 'ACTIVE', 'SUSPENDED'] as const) {
        const channel = channels[turn % 2] as LifecycleChannel;
        turn += 1;
        await changeCompanyStatus(channel, s.companies[status], 'INACTIVE', LATER);
        const branch = s.open[status];
        await changeBranchStatus(channels[turn % 2] as LifecycleChannel, branch, 'INACTIVE', LATER);
      }
      assertHistoryInvariant(database);
      assertHistoryInvariant(other);
      expect(companyEvents(database)).toEqual(companyEvents(other));
    });
  });

  describe('isolation (C2-I)', () => {
    it('[C2-I01] tenant A cannot change or reach the state of tenant B, by the channel or by forged history', async () => {
      const { database } = fresh();
      const s = await seed(database);
      const lifecycle = testLifecycle(database);
      const before = snapshot(database);
      const intruder = contextFor(s.companies.DRAFT.tenantId);
      const target = s.companies.ACTIVE;
      await expect(lifecycle.companies.changeStatus(intruder, { at: LATER, expected: 'ACTIVE', id: target.id, next: 'SUSPENDED' })).rejects.toMatchObject({
        name: 'RecordNotFoundError',
      });
      await expect(lifecycle.branches.changeStatus(intruder, { at: LATER, expected: 'ACTIVE', id: s.open.ACTIVE.id, next: 'INACTIVE' })).rejects.toMatchObject({
        name: 'RecordNotFoundError',
      });
      expect(snapshot(database)).toEqual(before);
      // Nenhuma leitura do histórico é exposta (DP-C2P-05).
      expect(Object.keys(lifecycle.companies)).toEqual(['changeStatus']);
      expect(Object.keys(lifecycle.branches)).toEqual(['changeStatus']);
    });

    it('[C2-I03] after each transition, eligibility follows the state and sessions are not revoked (D-122, D-157, D-159)', async () => {
      const { database } = fresh();
      const s = await seed(database);
      const lifecycle = testLifecycle(database);
      const { scopes } = createSqliteMembershipPersistence(database);
      const company = s.companies.ACTIVE;
      const context = contextFor(company.tenantId);
      const sessions = (): unknown => database.prepare('SELECT revoked_at FROM local_sessions WHERE id = ?').pluck().get(s.sessionId);
      await expect(scopes.evaluate(context, s.user.id)).resolves.toMatchObject({ companyOperational: true, eligible: true });
      let current = company;
      for (const [next, operational] of [['SUSPENDED', false], ['ACTIVE', true], ['INACTIVE', false], ['ACTIVE', true]] as const) {
        current = await changeCompanyStatus(lifecycle, current, next, LATER);
        await expect(scopes.evaluate(context, s.user.id), next).resolves.toMatchObject({ companyOperational: operational, eligible: true });
        expect(sessions(), next).toBeNull();
      }
      expect(database.prepare('SELECT status FROM company_memberships WHERE id = ?').pluck().get(s.membership.id)).toBe('ACTIVE');
      expect(database.prepare("SELECT count(*) FROM role_assignments WHERE status = 'ACTIVE'").pluck().get()).toBe(1);
    });
  });

  /*
   * E1.07-PD90 (RV-C2M-01): o canal lê o estabelecimento e compara o estado esperado antes de ler a
   * empresa. Sem o filtro de tenant nessa leitura, o resultado de um pedido estrangeiro passaria a
   * depender do estado real do estabelecimento (`stale-status`, `unchanged` ou `RecordNotFoundError`
   * de `Company`): um oráculo de existência e de estado entre tenants. Estes testes exigem que um
   * estabelecimento de outro tenant seja indistinguível de um identificador inexistente.
   */
  describe('branch read isolation in the lifecycle channel (PD90-I)', () => {
    interface TenantFixture {
      readonly label: string;
      readonly context: TenantContext;
      readonly company: Company;
      /** Estabelecimento ACTIVE. */
      readonly open: Branch;
      /** Estabelecimento INACTIVE. */
      readonly closed: Branch;
    }

    const BRANCH_STATES = ['ACTIVE', 'INACTIVE'] as const satisfies readonly BranchStatus[];
    /** Os quatro pares (esperado, seguinte): esperado errado, igual ao seguinte e transição real. */
    const REQUESTS = BRANCH_STATES.flatMap((expected) => BRANCH_STATES.map((next) => ({ expected, next })));

    /** Tenant independente: uma empresa ACTIVE (D-016) com um estabelecimento ACTIVE e outro INACTIVE. */
    const tenantWith = async (database: SqliteDatabase, label: string, prefix: string, nif: string): Promise<TenantFixture> => {
      const tenant = createSqliteTenantPersistence(database);
      const lifecycle = testLifecycle(database);
      const company = newCompany({ legalName: `${label}, Lda.`, nif });
      const context = contextFor(company.tenantId);
      await persistCompany(tenant.companies, lifecycle, company, context);
      const open = createBranch(branchInput(company, { code: `${prefix}-ABERTO`, name: `${label} aberto` }));
      const closing = createBranch(branchInput(company, { code: `${prefix}-FECHADO`, name: `${label} fechado`, sectorType: 'PHARMACY' }));
      await tenant.branches.create(context, open);
      await tenant.branches.create(context, closing);
      const closed = await changeBranchStatus(lifecycle, closing, 'INACTIVE', UPDATED_AT, context);
      return { closed, company, context, label, open };
    };

    const twoTenants = async (database: SqliteDatabase): Promise<readonly [TenantFixture, TenantFixture]> => {
      const a = await tenantWith(database, 'Tenant A', 'A', 'NIF-TESTE-0101');
      const b = await tenantWith(database, 'Tenant B', 'B', 'NIF-TESTE-0202');
      // Identidades distintas: nenhum identificador nem código de um tenant existe no outro.
      expect(a.company.tenantId).not.toBe(b.company.tenantId);
      expect(a.company.id).not.toBe(b.company.id);
      expect(new Set([a.open.id, a.closed.id, b.open.id, b.closed.id]).size).toBe(4);
      expect(new Set([a.open.code, a.closed.code, b.open.code, b.closed.code]).size).toBe(4);
      expect([a.open.status, a.closed.status, b.open.status, b.closed.status]).toEqual(['ACTIVE', 'INACTIVE', 'ACTIVE', 'INACTIVE']);
      return [a, b];
    };

    /** O que o chamador consegue observar de um pedido: o resultado ou o erro (classe, tipo, motivo, texto). */
    const observe = async (lifecycle: LifecycleChannel, context: TenantContext, id: BranchId, expected: BranchStatus, next: BranchStatus): Promise<unknown> => {
      try {
        const result = await lifecycle.branches.changeStatus(context, { at: LATER, expected, id, next });
        return { outcome: result.outcome, record: result.record };
      } catch (error) {
        if (!(error instanceof Error)) return { thrown: error };
        const { kind, reason } = error as { kind?: unknown; reason?: unknown };
        return { kind, message: error.message, name: error.name, reason };
      }
    };

    it.each(CONFIGURATIONS)(
      '[PD90-I01] a branch of another tenant is indistinguishable from a missing one, for every expected status, with $label',
      async (configuration) => {
        const { database } = fresh();
        applyPragmas(database, configuration);
        const [a, b] = await twoTenants(database);
        const lifecycle = testLifecycle(database);
        const before = snapshot(database);
        const missingId = parseBranchId(newId());

        for (const [intruder, owner] of [[a, b], [b, a]] as const) {
          for (const { expected, next } of REQUESTS) {
            const request = `${intruder.label} -> ${owner.label}, expected ${expected}, next ${next}`;
            const missing = await observe(lifecycle, intruder.context, missingId, expected, next);
            expect(missing, `${request} (missing id)`).toEqual({
              kind: 'Branch',
              message: new RecordNotFoundError('Branch').message,
              name: 'RecordNotFoundError',
              reason: undefined,
            });
            for (const foreign of [owner.open, owner.closed]) {
              const label = `${request}, foreign branch ${foreign.status}`;
              const observed = await observe(lifecycle, intruder.context, foreign.id, expected, next);
              // Sem diferença observável: o mesmo erro de um identificador inexistente, qualquer que seja
              // o estado real do estabelecimento estrangeiro e o estado esperado pedido.
              expect(observed, label).toEqual(missing);
              // Em particular, um estado esperado errado não denuncia o estado real.
              expect(observed, label).not.toMatchObject({ name: LifecycleTransitionError.name });
              expect(observed, label).not.toMatchObject({ reason: 'stale-status' });
              expect(observed, label).not.toMatchObject({ reason: 'status-mismatch' });
            }
          }
          // Também a leitura pelos repositórios não alcança o estabelecimento nem a empresa do outro tenant.
          const tenant = createSqliteTenantPersistence(database);
          for (const foreign of [owner.open, owner.closed]) {
            await expect(tenant.branches.findById(intruder.context, foreign.id)).resolves.toBeUndefined();
          }
          await expect(tenant.branches.listByCompany(intruder.context, owner.company.id)).resolves.toEqual([]);
        }

        // Nenhuma alteração de estado e nenhum evento novo, em nenhuma tabela.
        expect(snapshot(database)).toEqual(before);
        assertHistoryInvariant(database, configuration.label);
      },
    );

    it.each(CONFIGURATIONS)(
      '[PD90-I02] after the refused foreign requests, each tenant still changes its own branches, with $label',
      async (configuration) => {
        const { database } = fresh();
        applyPragmas(database, configuration);
        const [a, b] = await twoTenants(database);
        const lifecycle = testLifecycle(database);
        await expect(lifecycle.branches.changeStatus(a.context, { at: LATER, expected: 'INACTIVE', id: b.open.id, next: 'ACTIVE' })).rejects.toMatchObject({
          kind: 'Branch',
          name: 'RecordNotFoundError',
        });
        const branchEventsBefore = branchEvents(database).length;
        const foreignRows = (owner: TenantFixture): unknown =>
          database.prepare('SELECT rowid, * FROM branches WHERE tenant_id = ? ORDER BY rowid').all(owner.company.tenantId);
        const bBefore = foreignRows(b);

        // A desactiva o seu estabelecimento: aplicado, um evento TRANSITION do tenant A; B intacto.
        const deactivated = await lifecycle.branches.changeStatus(a.context, { at: LATER, expected: 'ACTIVE', id: a.open.id, next: 'INACTIVE' });
        expect(deactivated).toMatchObject({ outcome: 'applied', previous: 'ACTIVE', record: { id: a.open.id, status: 'INACTIVE', tenantId: a.company.tenantId } });
        expect(branchEvents(database, a.open.id).at(-1)).toMatchObject({
          kind: 'TRANSITION',
          new_status: 'INACTIVE',
          previous_status: 'ACTIVE',
          tenant_id: a.company.tenantId,
        });
        expect(foreignRows(b)).toEqual(bBefore);

        // B reactiva o seu estabelecimento inactivo: aplicado, com o seu próprio contexto.
        const reactivated = await lifecycle.branches.changeStatus(b.context, { at: LATER, expected: 'INACTIVE', id: b.closed.id, next: 'ACTIVE' });
        expect(reactivated).toMatchObject({ outcome: 'applied', previous: 'INACTIVE', record: { id: b.closed.id, status: 'ACTIVE', tenantId: b.company.tenantId } });
        // O estado esperado errado no próprio tenant continua a ser um estado obsoleto, sem evento.
        await expect(lifecycle.branches.changeStatus(b.context, { at: LATER, expected: 'INACTIVE', id: b.open.id, next: 'ACTIVE' })).rejects.toMatchObject({
          name: LifecycleTransitionError.name,
          reason: 'stale-status',
        });
        expect(branchEvents(database)).toHaveLength(branchEventsBefore + 2);
        expect(statusOf(database, 'branches', a.open.id)).toBe('INACTIVE');
        expect(statusOf(database, 'branches', b.closed.id)).toBe('ACTIVE');
        expect(statusOf(database, 'branches', b.open.id)).toBe('ACTIVE');
        assertHistoryInvariant(database, configuration.label);
      },
    );
  });

  describe('service composition (C2-R04)', () => {
    it('[C2-R04] the running service offers no lifecycle channel; the test channel works only through its own connection', async () => {
      const temporary = createTemporaryDatabase();
      temporaries.push(temporary);
      const underTest = createServiceUnderTest(serviceConfig(temporary.filename));
      running.push(underTest);
      await underTest.service.start();
      const { service } = underTest;
      const company = newCompany();
      await persistCompany(service.companies, lifecycleOf(underTest), company);
      await expect(service.companies.findById(contextFor(company.tenantId), company.id)).resolves.toEqual(company);
      expect('changeStatus' in service.companies).toBe(false);
      expect('changeStatus' in service.branches).toBe(false);
      expect(service.transaction((stores) => 'changeStatus' in stores.companies || 'changeStatus' in stores.branches)).toBe(false);
      expect('changeStatus' in createSqliteTenantPersistence(underTest.connections[0] as SqliteDatabase).companies).toBe(false);
      await underTest.service.stop();
    });
  });
});
