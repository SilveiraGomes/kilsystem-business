import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// RS-A (SM-1b, D-291 (6), SM-1b-D-M §7): `retail-supermarket` é puro, depende só de `commerce` e de
// `shared-types`, e nenhum pacote depende dele neste incremento.
const REPOSITORY_ROOT = fileURLToPath(new URL('..', import.meta.url));
const PACKAGE_ROOT = path.join(REPOSITORY_ROOT, 'packages', 'retail-supermarket');
const SOURCE_ROOT = path.join(PACKAGE_ROOT, 'src');
const PACKAGE_NAME = '@kil-business/retail-supermarket';
const APPROVED_WORKSPACE_IMPORTS = new Set(['@kil-business/commerce', '@kil-business/shared-types']);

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

interface WorkspacePackage {
  readonly relative: string;
  readonly manifest: PackageManifest;
}

const workspacePackages = (): readonly WorkspacePackage[] =>
  ['apps', 'services', 'packages'].flatMap((group) =>
    readdirSync(path.join(REPOSITORY_ROOT, group), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.join(REPOSITORY_ROOT, group, entry.name))
      .flatMap((directory) => {
        try {
          return [{ relative: path.relative(REPOSITORY_ROOT, directory).split(path.sep).join('/'), manifest: readManifest(directory) }];
        } catch {
          return [];
        }
      }),
  );

const declaredDependencies = (manifest: PackageManifest): readonly string[] =>
  Object.keys({
    ...manifest.dependencies,
    ...manifest.devDependencies,
    ...manifest.peerDependencies,
    ...manifest.optionalDependencies,
  });

describe('retail-supermarket package architecture (RS-A, SM-1b)', () => {
  it('[RS-A01] exposes only the package root with the source condition, without side effects', () => {
    const manifest = readManifest(PACKAGE_ROOT);
    expect(manifest).toMatchObject({ name: PACKAGE_NAME, type: 'module', sideEffects: false });
    expect(manifest.exports).toEqual({
      '.': { source: './src/index.ts', types: './dist/index.d.ts', default: './dist/index.js' },
    });
  });

  it('[RS-A02] depends only on commerce and shared-types, with no external dependency', () => {
    const manifest = readManifest(PACKAGE_ROOT);
    expect(manifest.dependencies).toEqual({
      '@kil-business/commerce': 'workspace:*',
      '@kil-business/shared-types': 'workspace:*',
    });
    expect(manifest.devDependencies).toEqual({ typescript: 'catalog:' });
    expect(manifest.peerDependencies).toBeUndefined();
    expect(manifest.optionalDependencies).toBeUndefined();
  });

  it('[RS-A03] keeps every source import relative or on commerce and shared-types', () => {
    const forbiddenModules = /^node:|electron|fiscal|database|accounting|licensing|crypto-primitives|\/ui\b|apps\/|services\//;
    for (const sourceFile of listSourceFiles()) {
      expect(sourceFile, sourceFile).toMatch(/\.ts$/);
      for (const specifier of importedSpecifiers(sourceFile, readFileSync(sourceFile, 'utf8'))) {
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

  it('[RS-A04] uses no binary floating point, clock, randomness, I/O, registered symbols or brand checks', () => {
    const forbiddenSource =
      /\b(?:parseFloat|parseInt|toFixed|toPrecision|Math|Date|performance|fetch|process|localStorage|XMLHttpRequest|WebSocket|eval|isMoney|isCommercialQuantity|isProductUnitSpec|isUnitPrice)\b|\bNumber\(|Symbol\.for|new Function|#[a-zA-Z]+\s+in\b/;
    for (const sourceFile of listSourceFiles()) {
      expect(readFileSync(sourceFile, 'utf8'), sourceFile).not.toMatch(forbiddenSource);
    }
  });

  it('[RS-A05] publishes exactly the approved API', async () => {
    const publicApi = await import('../packages/retail-supermarket/src/index');
    expect(Object.keys(publicApi).sort()).toEqual(['mergeUnitReadings']);
  });

  it('[RS-A06] is a leaf: no workspace package depends on it, no sector depends on another, no cycle', () => {
    const packages = workspacePackages();
    const names = new Map(packages.map((entry) => [entry.manifest.name, entry]));
    for (const { relative, manifest } of packages) {
      expect(declaredDependencies(manifest), relative).not.toContain(PACKAGE_NAME);
      // Pacotes sectoriais (`retail-*`) não dependem de outro sector (SM-1-D §5).
      if (/\/retail-/.test(relative)) {
        const sectors = declaredDependencies(manifest).filter((name) => /^@kil-business\/retail-/.test(name));
        expect(sectors, relative).toEqual([]);
      }
    }
    // Nenhum ciclo entre manifestos do workspace (profundidade com marcação).
    const state = new Map<string, 'visiting' | 'done'>();
    const visit = (name: string, trail: readonly string[]): void => {
      const mark = state.get(name);
      expect(mark, [...trail, name].join(' -> ')).not.toBe('visiting');
      if (mark === 'done') return;
      state.set(name, 'visiting');
      const entry = names.get(name);
      if (entry !== undefined) {
        for (const dependency of declaredDependencies(entry.manifest)) {
          if (names.has(dependency)) visit(dependency, [...trail, name]);
        }
      }
      state.set(name, 'done');
    };
    for (const name of names.keys()) visit(name, []);
    expect(names.has(PACKAGE_NAME)).toBe(true);
  });
});
