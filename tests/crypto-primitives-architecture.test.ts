import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const REPOSITORY_ROOT = fileURLToPath(new URL('..', import.meta.url));
const PACKAGE_ROOT = path.join(REPOSITORY_ROOT, 'packages', 'crypto-primitives');
const SOURCE_ROOT = path.join(PACKAGE_ROOT, 'src');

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
    .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
    .map((entry) => path.join(entry.parentPath, entry.name));

const importedSpecifiers = (source: string): readonly string[] => {
  const specifiers: string[] = [];
  const patterns = [
    /\b(?:import|export)\s+(?:type\s+)?(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];

  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const specifier = match[1];
      if (specifier !== undefined) specifiers.push(specifier);
    }
  }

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
      name: '@kil-business/crypto-primitives',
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
      'decodeBase64Url',
      'encodeBase64Url',
      'parseKilInstant',
    ]);
  });

  it('[CP-A02] keeps production and test dependencies in their approved roles', () => {
    const manifest = readManifest();

    expect(manifest.dependencies ?? {}).toEqual({});
    expect(manifest.devDependencies).toEqual({ typescript: 'catalog:' });
  });

  it('[CP-A03] keeps every production import inside the approved pure graph', () => {
    const allowedExternalImports = new Set(['@noble/curves/ed25519.js', 'node:crypto']);
    const forbiddenSource =
      /\b(?:electron|fastify|better-sqlite3|fetch|WebSocket|process\.env|TenantContext|authentication|authorization)\b/;

    for (const sourceFile of listSourceFiles()) {
      const source = readFileSync(sourceFile, 'utf8');
      expect(source, sourceFile).not.toMatch(forbiddenSource);

      for (const specifier of importedSpecifiers(source)) {
        if (specifier.startsWith('.')) {
          const resolved = resolveSourceImport(sourceFile, specifier);
          expect(resolved.startsWith(`${SOURCE_ROOT}${path.sep}`), `${sourceFile}: ${specifier}`).toBe(true);
          expect(existsSync(resolved), `${sourceFile}: ${specifier}`).toBe(true);
          continue;
        }

        expect(allowedExternalImports.has(specifier), `${sourceFile}: ${specifier}`).toBe(true);
      }
    }
  });

  it('[CP-A04] has no dependency on applications, services or persistence packages', () => {
    const forbiddenImport =
      /(?:^|\/)(?:apps|services)(?:\/|$)|@kil-business\/(?:database|shared-types)|node:(?:fs|net|http|https|http2|tls|dgram|dns|child_process|worker_threads)/;

    for (const sourceFile of listSourceFiles()) {
      const source = readFileSync(sourceFile, 'utf8');
      for (const specifier of importedSpecifiers(source)) {
        expect(specifier, sourceFile).not.toMatch(forbiddenImport);
      }
    }
  });
});
