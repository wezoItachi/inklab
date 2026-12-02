import { createHash } from 'node:crypto';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePngAsset } from './png-validation.mjs';

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const gameVersion = '12.0.0';
const catalogCommit = 'b669d55e0eef1f1a7f18cb7468c636ed7746c189';
const checkedAt = '2026-11-20';
const sourceBaseUrl = 'https://leanny.github.io/splat3';
const assetTimeoutMs = 15_000;
const maxAssetBytes = 5 * 1024 * 1024;
const workRoot = path.join(projectRoot, 'work');

async function readJson(relativePath) {
  return JSON.parse(
    await readFile(path.join(projectRoot, relativePath), 'utf8'),
  );
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

const [mainDatabase, subDatabase, specialDatabase] = await Promise.all([
  readJson(`database/main-weapons.v${gameVersion}.json`),
  readJson(`database/sub-weapons.v${gameVersion}.json`),
  readJson(`database/special-weapons.v${gameVersion}.json`),
]);

const requests = [
  ...mainDatabase.weapons.map((weapon) => ({
    kind: 'main',
    id: weapon.id,
    upstreamId: weapon.upstreamRowId,
    sourcePath: `/images/weapon_flat/Path_Wst_${weapon.upstreamRowId}.png`,
  })),
  ...subDatabase.subWeapons.map((weapon) => ({
    kind: 'sub',
    id: weapon.id,
    upstreamId: weapon.upstreamId,
    sourcePath: `/images/subspe/Wsb_${weapon.upstreamId}00.png`,
  })),
  ...specialDatabase.specialWeapons.map((weapon) => ({
    kind: 'special',
    id: weapon.id,
    upstreamId: weapon.upstreamId,
    sourcePath: `/images/subspe/Wsp_${weapon.upstreamId}00.png`,
  })),
];

async function importAsset(request, stageRoot) {
  if (!/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(request.id))
    throw new Error(`Unsafe local asset id: ${request.id}`);
  if (!/^[A-Za-z0-9_]+$/.test(String(request.upstreamId)))
    throw new Error(`Unsafe upstream asset id: ${request.upstreamId}`);
  const sourceUrl = `${sourceBaseUrl}${request.sourcePath}`;
  const response = await fetch(sourceUrl, {
    redirect: 'error',
    signal: AbortSignal.timeout(assetTimeoutMs),
  });
  if (!response.ok) throw new Error(`${response.status} ${sourceUrl}`);
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.startsWith('image/png')) {
    throw new Error(`Unexpected content type ${contentType}: ${sourceUrl}`);
  }
  const declaredSize = Number(response.headers.get('content-length'));
  if (Number.isFinite(declaredSize) && declaredSize > maxAssetBytes)
    throw new Error(`Asset exceeds ${maxAssetBytes} bytes: ${sourceUrl}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength > maxAssetBytes)
    throw new Error(`Asset exceeds ${maxAssetBytes} bytes: ${sourceUrl}`);
  try {
    validatePngAsset(bytes);
  } catch (error) {
    throw new Error(`${error.message}: ${sourceUrl}`);
  }
  const relativePath = `assets/weapons/${request.kind}/${request.id}.png`;
  const stagedPath = path.join(stageRoot, relativePath);
  await mkdir(path.dirname(stagedPath), { recursive: true });
  await writeFile(stagedPath, bytes);
  return {
    ...request,
    sourceUrl,
    relativePath: `/${relativePath}`,
    byteLength: bytes.byteLength,
    sha256: sha256(bytes),
  };
}

async function promoteAsset(relativePath, stageRoot) {
  const normalizedPath = relativePath.replace(/^\//, '');
  const source = path.join(stageRoot, normalizedPath);
  const destination = path.join(projectRoot, 'public', normalizedPath);
  const temporaryDestination = `${destination}.${path.basename(
    stageRoot,
  )}.inklab-import`;
  await mkdir(path.dirname(destination), { recursive: true });
  try {
    await copyFile(source, temporaryDestination);
    await rename(temporaryDestination, destination);
  } finally {
    await rm(temporaryDestination, { force: true });
  }
}

await mkdir(workRoot, { recursive: true });
const stageRoot = await mkdtemp(path.join(workRoot, 'weapon-assets-'));
const resolvedStageRoot = path.resolve(stageRoot);
const resolvedWorkRoot = `${path.resolve(workRoot)}${path.sep}`;
if (!resolvedStageRoot.startsWith(resolvedWorkRoot)) {
  throw new Error(`Unsafe staging path: ${stageRoot}`);
}

try {
  const imported = [];
  const concurrency = 12;
  for (let offset = 0; offset < requests.length; offset += concurrency) {
    const results = await Promise.allSettled(
      requests
        .slice(offset, offset + concurrency)
        .map((request) => importAsset(request, stageRoot)),
    );
    const failures = results.filter((result) => result.status === 'rejected');
    if (failures.length > 0) {
      throw new AggregateError(
        failures.map(({ reason }) => reason),
        `Failed to import ${failures.length} weapon image assets`,
      );
    }
    imported.push(
      ...results.map((result) => {
        if (result.status !== 'fulfilled')
          throw new Error('Unreachable rejected weapon image result');
        return result.value;
      }),
    );
    process.stdout.write(`\r已校验 ${imported.length}/${requests.length}`);
  }
  process.stdout.write('\n');

  const manifest = {
    gameVersion,
    checkedAt,
    catalogCommit,
    sourceBaseUrl,
    attribution: 'Data provided by Lean',
    authorizationUrl:
      'https://github.com/Leanny/splat3/issues/7#issuecomment-6402785216',
    note: "Nintendo retains the underlying rights to the game images. These files are not relicensed under INKLAB's AGPL-3.0-only license.",
    counts: {
      main: imported.filter(({ kind }) => kind === 'main').length,
      sub: imported.filter(({ kind }) => kind === 'sub').length,
      special: imported.filter(({ kind }) => kind === 'special').length,
      total: imported.length,
    },
    assets: imported,
  };

  for (const asset of imported) {
    await promoteAsset(asset.relativePath, stageRoot);
  }

  const manifestPath = path.join(
    projectRoot,
    `database/weapon-image-assets.v${gameVersion}.json`,
  );
  const temporaryManifestPath = `${manifestPath}.${path.basename(
    stageRoot,
  )}.inklab-import`;
  try {
    await writeFile(
      temporaryManifestPath,
      `${JSON.stringify(manifest, null, 2)}\n`,
    );
    await rename(temporaryManifestPath, manifestPath);
  } finally {
    await rm(temporaryManifestPath, { force: true });
  }

  console.log(
    `完成：${manifest.counts.main} 主武器、${manifest.counts.sub} 副武器、${manifest.counts.special} 特殊武器。`,
  );
} finally {
  await rm(stageRoot, { recursive: true, force: true });
}
