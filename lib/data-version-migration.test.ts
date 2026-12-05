import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import test from 'node:test';
import manifest from '../database/manifest.json' with { type: 'json' };
import sourcesDocument from '../database/sources.json' with { type: 'json' };

const projectRoot = new URL('../', import.meta.url);
const checkedDirectories = ['app', 'components', 'lib', 'scripts'] as const;
const checkedExtensions = new Set(['.ts', '.tsx', '.mjs']);

async function collectSourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(new URL(`${directory}/`, projectRoot), {
    withFileTypes: true,
  });
  const files: string[] = [];

  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectSourceFiles(path)));
      continue;
    }
    if (checkedExtensions.has(extname(entry.name))) {
      files.push(path);
    }
  }

  return files;
}

void test('runtime and import scripts stay pinned to the manifest data snapshot', async () => {
  const recordMismatches = Object.entries(manifest.records)
    .filter(([, fileName]) => fileName.includes('.v'))
    .flatMap(([recordName, fileName]) => {
      const match = fileName.match(/\.v(\d+\.\d+\.\d+)\.json$/);
      return match?.[1] === manifest.gameVersion
        ? []
        : [`manifest.records.${recordName}: ${fileName}`];
    });
  assert.deepEqual(
    recordMismatches,
    [],
    `versioned manifest records must match manifest.gameVersion (${manifest.gameVersion})`,
  );

  const sourceFiles = (
    await Promise.all(checkedDirectories.map(collectSourceFiles))
  ).flat();
  const mismatches: string[] = [];
  const versionPattern = /\.v(\d+\.\d+\.\d+)\.json/g;

  for (const sourceFile of sourceFiles) {
    if (sourceFile.endsWith('.test.ts')) continue;
    const content = await readFile(new URL(sourceFile, projectRoot), 'utf8');
    for (const match of content.matchAll(versionPattern)) {
      if (match[1] !== manifest.gameVersion) {
        mismatches.push(`${sourceFile}: v${match[1]}`);
      }
    }
  }

  assert.deepEqual(
    mismatches,
    [],
    `versioned database references must match manifest.gameVersion (${manifest.gameVersion})`,
  );
});

void test('Leanny import paths stay aligned with the registered upstream snapshot', async () => {
  const leannySource = sourcesDocument.sources.find(
    (source) => source.id === 'leanny-splat3',
  );
  assert.ok(leannySource);
  assert.equal(leannySource.latestObservedVersion, manifest.gameVersion);

  const upstreamVersion = manifest.gameVersion.replaceAll('.', '');
  assert.ok(
    leannySource.upstreamPaths.some((path) =>
      path.includes(`/parameter/${upstreamVersion}/`),
    ),
  );
  assert.ok(
    leannySource.upstreamPaths.some((path) =>
      path.includes(`/mush/${upstreamVersion}/`),
    ),
  );

  const sourceFiles = (
    await Promise.all(checkedDirectories.map(collectSourceFiles))
  ).flat();
  const mismatches: string[] = [];
  const pathPattern = /data\/(?:parameter|mush)\/(\d+)\//g;

  for (const sourceFile of sourceFiles) {
    if (sourceFile.endsWith('.test.ts')) continue;
    const content = await readFile(new URL(sourceFile, projectRoot), 'utf8');
    for (const match of content.matchAll(pathPattern)) {
      if (match[1] !== upstreamVersion) {
        mismatches.push(`${sourceFile}: ${match[0]}`);
      }
    }
  }

  assert.deepEqual(
    mismatches,
    [],
    `Leanny source paths must match the registered ${upstreamVersion} snapshot`,
  );
});
