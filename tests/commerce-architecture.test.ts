import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// SM-1a (D-290): `commerce` é puro e não depende de sectores, fiscal, persistência, apps ou serviços.
const REPOSITORY_ROOT = fileURLToPath(new URL('..', import.meta.url));
const PACKAGE_ROOT = path.join(REPOSITORY_ROOT, 'packages', 'commerce');
const SOURCE_ROOT = path.join(PACKAGE_ROOT, 'src');
const APPROVED_WORKSPACE_IMPORTS = new Set(['@kil-business/shared-types']);

interface PackageManifest {
  readonly name: string;
  readonly type: string;
  readonly sideEffects: boolean;
  readonly exports: Readonly<Record<string, unknown>>;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly devDependencies?: Readonly<Record<string, string>>;
  readonly peerDependencies?: Readonly<Record<string, string>>;
  readonly optionalDependencies?: Readonly<Record<string, string>>;
}

const readManifest = (directory: string): PackageManifest =>
  JSON.parse(readFileSync(path.join(directory, 'package.json'), 'utf8')) as PackageManifest;

const listSourceFiles = (): readonly string[] =>
  readdirSync(SOURCE_ROOT, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name));

const importedSpecifiers = (sourceFile: string, source: string): readonly string[] => {
  const tree = ts.createSourceFile(sourceFile, source, ts.ScriptTarget.ESNext, true);
  const specifiers = [...tree.referencedFiles, ...tree.typeReferenceDirectives, ...tree.libReferenceDirectives].map(
    ({ fileName }) => `reference:${fileName}`,
  );
  const visit = (node: ts.Node): void => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier !== undefined) {
      if (ts.isStringLiteral(node.moduleSpecifier)) specifiers.push(node.moduleSpecifier.text);
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      const literal = node.argument.literal;
      if (ts.isStringLiteral(literal)) specifiers.push(literal.text);
    } else if (
      ts.isImportEqualsDeclaration(node) ||
      (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) ||
      (ts.isIdentifier(node) && node.text === 'require')
    ) {
      specifiers.push('dynamic or CommonJS module loading');
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return specifiers;
};

const workspaceManifests = (): readonly { readonly directory: string; readonly manifest: PackageManifest }[] =>
  ['apps', 'services', 'packages'].flatMap((group) =>
    readdirSync(path.join(REPOSITORY_ROOT, group), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.join(REPOSITORY_ROOT, group, entry.name))
      .filter((directory) => {
        try {
          readManifest(directory);
          return true;
        } catch {
          return false;
        }
      })
      .map((directory) => ({ directory, manifest: readManifest(directory) })),
  );

describe('commerce package architecture (SM-1a)', () => {
  it('[CM-A01] exposes only the package root, without side effects', () => {
    const manifest = readManifest(PACKAGE_ROOT);
    expect(manifest).toMatchObject({ name: '@kil-business/commerce', type: 'module', sideEffects: false });
    expect(manifest.exports).toEqual({
      '.': { source: './src/index.ts', types: './dist/index.d.ts', default: './dist/index.js' },
    });
  });

  it('[CM-A02] has no external dependency and depends only on shared-types', () => {
    const manifest = readManifest(PACKAGE_ROOT);
    expect(manifest.dependencies).toEqual({ '@kil-business/shared-types': 'workspace:*' });
    expect(manifest.devDependencies).toEqual({ typescript: 'catalog:' });
    expect(manifest.peerDependencies).toBeUndefined();
    expect(manifest.optionalDependencies).toBeUndefined();
  });

  it('[CM-A03] keeps every source import relative or on the approved workspace contract', () => {
    const forbiddenModules = /retail-supermarket|fiscal|database|accounting|licensing|crypto-primitives|apps\/|services\//;
    for (const sourceFile of listSourceFiles()) {
      expect(sourceFile, sourceFile).toMatch(/\.ts$/);
      const source = readFileSync(sourceFile, 'utf8');
      for (const specifier of importedSpecifiers(sourceFile, source)) {
        const label = `${path.relative(REPOSITORY_ROOT, sourceFile)}: ${specifier}`;
        expect(specifier, label).not.toMatch(forbiddenModules);
        if (specifier.startsWith('.')) {
          const target = path.resolve(path.dirname(sourceFile), specifier.replace(/\.js$/, '.ts'));
          expect(target.startsWith(SOURCE_ROOT), label).toBe(true);
        } else {
          expect(APPROVED_WORKSPACE_IMPORTS.has(specifier), label).toBe(true);
        }
      }
    }
  });

  it('[CM-A04] uses no binary floating point, clock, randomness, I/O or registered symbols', () => {
    const forbiddenSource =
      /\b(?:parseFloat|parseInt|toFixed|toPrecision|Math|Date|performance|fetch|process|localStorage|XMLHttpRequest|WebSocket|eval)\b|\bNumber\(|Symbol\.for|new Function/;
    for (const sourceFile of listSourceFiles()) {
      expect(readFileSync(sourceFile, 'utf8'), sourceFile).not.toMatch(forbiddenSource);
    }
  });

  it('[CM-A06] publishes exactly the approved API, with no public brand check', async () => {
    const publicApi = await import('../packages/commerce/src/index');
    const names = Object.keys(publicApi).sort();
    expect(names).toEqual(
      [
        'ARIT_DEMO_1',
        'TAX_DEMO_A',
        'createAritDemo1Policy',
        'createTaxDemoAPolicy',
        'COMMERCE_ERROR_REASONS',
        'CommercialQuantity',
        'CommerceDomainError',
        'DiscountPercentage',
        'InputQuantity',
        'Money',
        'ProductUnitSpec',
        'TaxRate',
        'UNIT_SCALE',
        'UnitPrice',
        'accumulatedFinalReturn',
        'allocateLargestRemainder',
        'roundHalfUp',
        'toCommercialQuantity',
      ].sort(),
    );
    expect(names.filter((name) => /^(?:is|has)[A-Z]/.test(name))).toEqual([]);
    // SM-1b M1 (D-291 (3)): o contrato aditivo é só o método `validateReadings` da política, sem
    // nova exportação de execução nem verificação de marca pública.
    const policyMembers = Object.keys(publicApi.createAritDemo1Policy()).sort();
    expect(policyMembers).toEqual(
      [
        'allocate',
        'calculateAccumulatedFinalReturn',
        'calculateDocument',
        'classification',
        'reference',
        'taxBreakdown',
        'validateReadings',
      ].sort(),
    );
    expect(policyMembers.filter((name) => /^(?:is|has)[A-Z]/.test(name))).toEqual([]);
  });

  // SM-1b (D-291 (6)): substitui a proibição global da SM-1a por uma lista explícita de consumidores.
  it('[CM-A05] [SM1B-13] has exactly one consumer, retail-supermarket, as a workspace dependency', () => {
    const consumers: string[] = [];
    for (const { directory, manifest } of workspaceManifests()) {
      if (directory === PACKAGE_ROOT) continue;
      const relative = path.relative(REPOSITORY_ROOT, directory).split(path.sep).join('/');
      for (const field of ['devDependencies', 'peerDependencies', 'optionalDependencies'] as const) {
        expect(Object.keys(manifest[field] ?? {}), `${relative} ${field}`).not.toContain('@kil-business/commerce');
      }
      const version = manifest.dependencies?.['@kil-business/commerce'];
      if (version === undefined) continue;
      consumers.push(relative);
      expect(version, relative).toBe('workspace:*');
    }
    expect(consumers).toEqual(['packages/retail-supermarket']);
    // A dependência inversa continua proibida (CM-A02 e CM-A03 inalterados).
    expect(Object.keys(readManifest(PACKAGE_ROOT).dependencies ?? {})).not.toContain('@kil-business/retail-supermarket');
  });
});
