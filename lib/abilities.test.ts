import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { validateAvifAsset } from '../scripts/avif-validation.mjs';
import abilityImageManifest from '../database/ability-image-assets.json' with { type: 'json' };
import sourcesDocument from '../database/sources.json' with { type: 'json' };
import {
  abilities,
  abilityAssetCodes,
  abilityGroups,
  abilityMatchesQuery,
  canPlaceAbilityInSlot,
  filterAbilitiesForSlot,
  filterExclusiveAbilitiesForPart,
  getAbility,
  getAbilityAssetUrl,
  getAbilityPartForSlot,
  getAbilitySearchRecovery,
  abilityParts,
  toggleSelectedPart,
} from './abilities.ts';

void test('ability catalog contains 26 unique ids with known groups', () => {
  assert.equal(abilities.length, 26);
  assert.equal(new Set(abilities.map(({ id }) => id)).size, abilities.length);
  abilities.forEach(({ group }) =>
    assert.ok(abilityGroups.includes(group as (typeof abilityGroups)[number])),
  );
});

void test('every ability has a local icon asset', () => {
  abilities.forEach(({ id }) => {
    const code = abilityAssetCodes[id];
    assert.ok(code, `missing asset code for ${id}`);
    assert.equal(
      existsSync(
        new URL(`../public/assets/abilities/${code}.avif`, import.meta.url),
      ),
      true,
      `missing icon for ${id}`,
    );
  });
});

void test('ability icon directory contains exactly the registered assets', async () => {
  const registered = Object.values(abilityAssetCodes)
    .map((code) => `${code}.avif`)
    .sort();
  const files = (
    await readdir(new URL('../public/assets/abilities/', import.meta.url), {
      withFileTypes: true,
    })
  )
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort();

  assert.deepEqual(files, registered);
  assert.equal(new Set(registered).size, abilities.length);
  for (const file of registered) {
    const bytes = await readFile(
      new URL(`../public/assets/abilities/${file}`, import.meta.url),
    );
    assert.equal(
      bytes.subarray(4, 12).toString('ascii'),
      'ftypavif',
      `${file} must remain an AVIF file`,
    );
    validateAvifAsset(bytes);
  }
});

void test('ability icons match their fixed upstream content manifest', async () => {
  assert.equal(abilityImageManifest.schemaVersion, 1);
  assert.equal(abilityImageManifest.source.repository, 'sendou-ink/assets');
  assert.match(abilityImageManifest.source.commit, /^[0-9a-f]{40}$/);
  assert.equal(abilityImageManifest.source.directory, 'assets/img/abilities');
  assert.equal(abilityImageManifest.assets.length, abilities.length);
  assert.equal(
    new Set(abilityImageManifest.assets.map(({ code }) => code)).size,
    abilities.length,
  );

  for (const asset of abilityImageManifest.assets) {
    assert.equal(asset.file, `${asset.code}.avif`);
    assert.equal(Object.values(abilityAssetCodes).includes(asset.code), true);
    const bytes = await readFile(
      new URL(`../public/assets/abilities/${asset.file}`, import.meta.url),
    );
    assert.equal(bytes.byteLength, asset.bytes, asset.file);
    assert.equal(
      createHash('sha256').update(bytes).digest('hex'),
      asset.sha256,
      asset.file,
    );
    assert.equal(
      createHash('sha1')
        .update(`blob ${bytes.byteLength}\0`)
        .update(bytes)
        .digest('hex'),
      asset.gitBlobSha,
      asset.file,
    );
  }
});

void test('ability icon source index is pinned to the same immutable snapshot', () => {
  const source = sourcesDocument.sources.find(
    ({ id }) => id === 'sendou-ability-assets',
  );
  assert.ok(source);
  assert.equal(source.commit, abilityImageManifest.source.commit);
  assert.equal(source.directory, abilityImageManifest.source.directory);
  assert.equal(
    source.url,
    `https://github.com/sendou-ink/assets/tree/${source.commit}/${source.directory}`,
  );
  assert.equal(source.authorization, 'permission-without-attribution');
  assert.equal(
    source.permissionRecord,
    'https://github.com/sendou-ink/assets/issues/37#issuecomment-6000744990',
  );
});

void test('ability lookup and asset URLs fail safely', () => {
  assert.equal(getAbility('iss')?.short, '副省');
  assert.equal(getAbility('missing'), undefined);
  assert.equal(getAbilityAssetUrl('iss'), '/assets/abilities/ISS.avif');
  assert.equal(getAbilityAssetUrl('missing'), undefined);
});

void test('ability search shares one normalized vocabulary across views', () => {
  const subSaver = getAbility('iss')!;
  assert.equal(abilityMatchesQuery(subSaver, ' ISS '), true);
  assert.equal(abilityMatchesQuery(subSaver, 'ＩＳＳ 续航'), true);
  assert.equal(abilityMatchesQuery(subSaver, '副省'), true);
  assert.equal(abilityMatchesQuery(subSaver, '不存在'), false);
  assert.deepEqual(
    filterAbilitiesForSlot({
      slotIndex: 1,
      filterGroup: '全部',
      query: 'iss',
    }).map(({ id }) => id),
    ['iss'],
  );
});

void test('gear parts expose only their own exclusive main abilities', () => {
  assert.equal(getAbilityPartForSlot(0).id, 'head');
  assert.equal(getAbilityPartForSlot(5).id, 'clothes');
  assert.equal(getAbilityPartForSlot(11).id, 'shoes');

  const headExclusive = filterAbilitiesForSlot({
    slotIndex: 0,
    filterGroup: '限定',
  });
  assert.ok(headExclusive.length > 0);
  assert.ok(headExclusive.every(({ group }) => group === '头部限定'));

  const clothesExclusive = filterAbilitiesForSlot({
    slotIndex: 4,
    filterGroup: '限定',
  });
  assert.ok(clothesExclusive.every(({ group }) => group === '服装限定'));

  const shoesExclusive = filterAbilitiesForSlot({
    slotIndex: 8,
    filterGroup: '限定',
  });
  assert.ok(shoesExclusive.every(({ group }) => group === '鞋子限定'));
});

void test('exclusive abilities never appear for an additional ability slot', () => {
  const visible = filterAbilitiesForSlot({ slotIndex: 1, filterGroup: '全部' });
  assert.equal(
    visible.some(({ group }) => group.endsWith('限定')),
    false,
  );
  assert.deepEqual(
    filterAbilitiesForSlot({ slotIndex: 1, filterGroup: '限定' }),
    [],
  );
});

void test('each gear part exposes its exclusive abilities in a separate shelf', () => {
  const head = filterExclusiveAbilitiesForPart({
    partId: 'head',
    filterGroup: '全部',
  });
  assert.ok(head.length > 0);
  assert.ok(head.every(({ group }) => group === '头部限定'));
  assert.deepEqual(
    filterExclusiveAbilitiesForPart({ partId: 'head', filterGroup: '机动' }),
    [],
  );
  assert.deepEqual(
    filterExclusiveAbilitiesForPart({
      partId: 'shoes',
      filterGroup: '限定',
    }).map(({ id }) => id),
    ['stealth', 'object', 'drop'],
  );
});

void test('drag placement enforces exclusive ability gear rules', () => {
  assert.equal(canPlaceAbilityInSlot('ssu', 7), true);
  assert.equal(canPlaceAbilityInSlot('og', 0), true);
  assert.equal(canPlaceAbilityInSlot('og', 1), false);
  assert.equal(canPlaceAbilityInSlot('og', 4), false);
  assert.equal(canPlaceAbilityInSlot('ninja', 4), true);
  assert.equal(canPlaceAbilityInSlot('stealth', 8), true);
  assert.equal(canPlaceAbilityInSlot('unknown', 0), false);
});

void test('clicking the active gear part again clears the whole part selection', () => {
  assert.equal(toggleSelectedPart(2, 0), null);
  assert.equal(toggleSelectedPart(4, 0), 0);
  assert.equal(toggleSelectedPart(null, 8), 8);
});

void test('empty ability searches preserve terms and prefer the same gear over a part switch', () => {
  assert.equal(getAbilitySearchRecovery(1, '    '), null);
  assert.equal(getAbilitySearchRecovery(0, '无对应的碎片'), null);
  assert.deepEqual(getAbilitySearchRecovery(2, '回墨'), { kind: 'category' });
  assert.deepEqual(getAbilitySearchRecovery(6, '隐游'), { kind: 'category' });
  assert.deepEqual(getAbilitySearchRecovery(1, '隐游'), {
    kind: 'parts',
    parts: [abilityParts[1]],
  });
  assert.deepEqual(getAbilitySearchRecovery(4, '隐跳'), {
    kind: 'parts',
    parts: [abilityParts[2]],
  });
});
void test('cross-part suggestions lead to legal primary slots for every exclusive ability', () => {
  for (const ability of abilities.filter((a) => a.group.endsWith('限定'))) {
    const expected = abilityParts.find(
      (p) => p.exclusiveGroup === ability.group,
    )!;
    for (const source of abilityParts.filter((p) => p !== expected)) {
      const result = getAbilitySearchRecovery(
        source.firstSlot + 2,
        ability.name,
      );
      assert.equal(result?.kind, 'parts', ability.name);
      if (result?.kind === 'parts') {
        assert.ok(result.parts.includes(expected));
        for (const part of result.parts) {
          assert.ok(canPlaceAbilityInSlot(ability.id, part.firstSlot));
        }
      }
    }
  }
});
