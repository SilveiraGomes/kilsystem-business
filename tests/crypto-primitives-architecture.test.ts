import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const REPOSITORY_ROOT = fileURLToPath(new URL('..', import.meta.url));
const PACKAGE_ROOT = path.join(REPOSITORY_ROOT, 'packages', 'crypto-primitives');
const SOURCE_ROOT = path.join(PACKAGE_ROOT, 'src');
const APPROVED_RUNTIME_IMPORTS = new Set(['node:crypto', '@noble/curves/ed25519.js']);

interface PackageManifest {
  readonly name: string;
  readonly type: string;
  readonly sideEffects: boolean;
  readonly exports: Readonly<Record<string, unknown>>;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly devDependencies?: Readonly<Record<string, string>>;
}

const readManifest = (): PackageManifest =>
  JSON.parse(readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8')) as PackageManifest;

const listSourceFiles = (): readonly string[] =>
  readdirSync(SOURCE_ROOT, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.[cm]?[jt]sx?$/.test(entry.name))
    .map((entry) => path.join(entry.parentPath, entry.name));

const importedSpecifiers = (sourceFile: string, source: string): readonly string[] => {
  const tree = ts.createSourceFile(sourceFile, source, ts.ScriptTarget.ESNext, true);
  const specifiers = [
    ...tree.referencedFiles,
    ...tree.typeReferenceDirectives,
    ...tree.libReferenceDirectives,
  ].map(({ fileName }) => `reference:${fileName}`);

  const collect = (node: ts.Node | undefined): void => {
    if (node !== undefined && ts.isStringLiteral(node)) specifiers.push(node.text);
  };

  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      collect(node.moduleSpecifier);
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      collect(node.argument.literal);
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

const resolveSourceImport = (sourceFile: string, specifier: string): string => {
  const candidate = path.resolve(path.dirname(sourceFile), specifier);
  return candidate.endsWith('.js') ? `${candidate.slice(0, -3)}.ts` : candidate;
};

describe('crypto primitives package architecture', () => {
  it('[CP-A01] exposes only the package root and the approved checkpoint API', async () => {
    const manifest = readManifest();

    expect(manifest).toMatchObject({
      name: '@kil/crypto-primitives',
      type: 'module',
      sideEffects: false,
    });
    expect(manifest.exports).toEqual({
      '.': {
        source: './src/index.ts',
        types: './dist/index.d.ts',
        default: './dist/index.js',
      },
    });

    const publicApi = await import('../packages/crypto-primitives/src/index');
    expect(Object.keys(publicApi).sort()).toEqual([
      'assertIJsonValue',
      'canonicalizeJcs',
      'decodeBase64Url',
      'digestFactorVerifier',
      'digestSignedEnvelope',
      'digestTypedObject',
      'encodeBase64Url',
      'encodeSha256Digest',
      'parseKilInstant',
      'parseStrictJson',
      'sha256',
      'verifyEd25519',
    ]);
  });

  it('[CP-A02] keeps production and test dependencies in their approved roles', () => {
    const manifest = readManifest();

    expect(manifest.dependencies).toEqual({ '@noble/curves': '2.4.0' });
    expect(manifest.devDependencies).toEqual({
      canonicalize: '5.1.0',
      'libsodium-wrappers-sumo': '0.8.4',
      typescript: 'catalog:',
    });
  });

  it('[CP-A03] keeps every production import inside the approved pure graph', () => {
    const forbiddenSource =
      /\b(?:fetch|WebSocket|XMLHttpRequest|process|Date|performance|TenantContext|authentication|authorization)\b/;

    for (const sourceFile of listSourceFiles()) {
      const source = readFileSync(sourceFile, 'utf8');
      expect(source, sourceFile).not.toMatch(forbiddenSource);

      for (const specifier of importedSpecifiers(sourceFile, source)) {
        const label = `${sourceFile}: ${specifier}`;
        if (APPROVED_RUNTIME_IMPORTS.has(specifier)) continue;
        expect(specifier, label).toMatch(/^\.\.?\//);
        const resolved = resolveSourceImport(sourceFile, specifier);
        expect(resolved.startsWith(`${SOURCE_ROOT}${path.sep}`), label).toBe(true);
        expect(existsSync(resolved), label).toBe(true);
      }
    }
  });

  it('[CP-A04] detects dependencies in re-exports, type imports and alternate loaders', () => {
    const sample = [
      '/// <reference types="node" />',
      'export * from "electron";',
      'type DB = import("node:sqlite").DatabaseSync;',
      'import(moduleName);',
      'require(moduleName);',
    ].join('\n');
    expect(importedSpecifiers('sample.ts', sample)).toEqual([
      'reference:node',
      'electron',
      'node:sqlite',
      'dynamic or CommonJS module loading',
      'dynamic or CommonJS module loading',
    ]);
  });
});
