import assert from 'node:assert/strict';
import test from 'node:test';
import { abilities } from './abilities.ts';
import {
  createDefaultEditorState,
  describeImportedBuild,
  getFocusedAbilitySlotIndex,
  getRestoredEditorDataVersion,
  resolveInitialEditorState,
  getPersistedBuildDataVersion,
} from './editor-state.ts';

void test('stale local builds keep their source version until the loadout changes', () => {
  assert.equal(
    getPersistedBuildDataVersion({
      restoredSource: 'local',
      restoredDataVersion: '11.3.0',
      restoredStateKey: 'weapon|slots',
      currentStateKey: 'weapon|slots',
      currentDataVersion: '12.0.0',
    }),
    '11.3.0',
  );
  assert.equal(
    getPersistedBuildDataVersion({
      restoredSource: 'local',
      restoredDataVersion: null,
      restoredStateKey: 'weapon|slots',
      currentStateKey: 'weapon|slots',
      currentDataVersion: '12.0.0',
    }),
    null,
  );
  assert.equal(
    getPersistedBuildDataVersion({
      restoredSource: 'local',
      restoredDataVersion: '11.3.0',
      restoredStateKey: 'weapon|slots',
      currentStateKey: 'weapon|edited-slots',
      currentDataVersion: '12.0.0',
    }),
    '12.0.0',
  );
  assert.equal(
    getPersistedBuildDataVersion({
      restoredSource: 'url',
      restoredDataVersion: '11.3.0',
      restoredStateKey: 'weapon|slots',
      currentStateKey: 'weapon|slots',
      currentDataVersion: '12.0.0',
    }),
    '12.0.0',
  );
});
import { encodeLoadoutQuery } from './loadout-share.ts';
import { clonePresetSlots } from './loadouts.ts';
import { weapons } from './weapons.ts';

const weaponIds = new Set(weapons.map(({ id }) => id));
const abilityIds = new Set(abilities.map(({ id }) => id));

void test('URL state wins over a different locally saved build', () => {
  const urlLoadout = {
    weaponId: weapons[1].id,
    slots: clonePresetSlots(1),
    focusAbilityId: 'ism',
  };
  const localLoadout = { weaponId: weapons[2].id, slots: clonePresetSlots(2) };
  const restored = resolveInitialEditorState({
    urlSearch: encodeLoadoutQuery(urlLoadout),
    savedSearch: encodeLoadoutQuery(localLoadout),
    defaultWeaponId: weapons[0].id,
    weaponIds,
    abilityIds,
  });

  assert.equal(restored.source, 'url');
  assert.equal(restored.state.weaponId, urlLoadout.weaponId);
  assert.deepEqual(restored.state.slots, urlLoadout.slots);
  assert.equal(restored.state.focus, 'ism');
});

void test('local state restores when the URL has no valid build', () => {
  const localLoadout = { weaponId: weapons[3].id, slots: clonePresetSlots(2) };
  const restored = resolveInitialEditorState({
    urlSearch: '?w=unknown&g=invalid',
    savedSearch: encodeLoadoutQuery(localLoadout),
    defaultWeaponId: weapons[0].id,
    weaponIds,
    abilityIds,
  });

  assert.equal(restored.source, 'local');
  assert.equal(restored.state.weaponId, localLoadout.weaponId);
  assert.equal(restored.state.activePreset, -1);
  assert.equal(restored.state.focus, localLoadout.slots[0][0]);
  assert.equal(restored.state.selectedSlot, 0);
});

void test('restored data version follows the state source rather than the rejected input', () => {
  assert.equal(
    getRestoredEditorDataVersion({
      source: 'url',
      urlSearch: '?d=11.3.0',
      savedSearch: '?d=12.0.0',
    }),
    '11.3.0',
  );
  assert.equal(
    getRestoredEditorDataVersion({
      source: 'local',
      urlSearch: '?d=broken',
      savedSearch: '?d=11.3.0',
    }),
    '11.3.0',
  );
  assert.equal(
    getRestoredEditorDataVersion({
      source: 'default',
      urlSearch: '?d=11.3.0',
      savedSearch: '?d=11.3.0',
    }),
    undefined,
  );
});

void test('cross-version warnings distinguish links, local builds, and unknown versions', () => {
  assert.deepEqual(
    describeImportedBuild({ dataVersion: '11.3.0', source: 'url' }, '12.0.0'),
    {
      short: '由参数 11.3.0 链接导入 · 当前按 12.0.0 重新计算',
      announcement:
        '已从参数数据 11.3.0 的分享链接导入；当前页面按 12.0.0 数据重新计算。',
    },
  );
  assert.deepEqual(
    describeImportedBuild({ dataVersion: '11.3.0', source: 'local' }, '12.0.0'),
    {
      short: '由参数 11.3.0 的本机配装恢复 · 当前按 12.0.0 重新计算',
      announcement:
        '已恢复参数数据 11.3.0 的本机配装；当前页面按 12.0.0 数据重新计算。',
    },
  );
  assert.match(
    describeImportedBuild({ dataVersion: null, source: 'url' }, '12.0.0')
      .announcement,
    /未记录参数版本的旧分享链接导入/,
  );
  assert.match(
    describeImportedBuild({ dataVersion: null, source: 'local' }, '12.0.0')
      .announcement,
    /恢复未记录参数版本的本机旧配装/,
  );
});

void test('unsupported shared-link versions preserve a valid local build', () => {
  const localLoadout = { weaponId: weapons[6].id, slots: clonePresetSlots(1) };
  const restored = resolveInitialEditorState({
    urlSearch: `${encodeLoadoutQuery({
      weaponId: weapons[7].id,
      slots: clonePresetSlots(2),
    })}&v=2`,
    savedSearch: encodeLoadoutQuery(localLoadout),
    defaultWeaponId: weapons[0].id,
    weaponIds,
    abilityIds,
  });

  assert.equal(restored.source, 'local');
  assert.equal(restored.state.weaponId, localLoadout.weaponId);
  assert.deepEqual(restored.state.slots, localLoadout.slots);
});

void test('ambiguous shared links never overwrite a valid local build', () => {
  const sharedLoadout = {
    weaponId: weapons[8].id,
    slots: clonePresetSlots(2),
  };
  const localLoadout = { weaponId: weapons[9].id, slots: clonePresetSlots(0) };
  const restored = resolveInitialEditorState({
    urlSearch: `${encodeLoadoutQuery(sharedLoadout)}&w=${weapons[10].id}`,
    savedSearch: encodeLoadoutQuery(localLoadout),
    defaultWeaponId: weapons[0].id,
    weaponIds,
    abilityIds,
  });

  assert.equal(restored.source, 'local');
  assert.equal(restored.state.weaponId, localLoadout.weaponId);
  assert.deepEqual(restored.state.slots, localLoadout.slots);
});

void test('oversized shared links fall back without parsing or losing local state', () => {
  const localLoadout = { weaponId: weapons[11].id, slots: clonePresetSlots(1) };
  const restored = resolveInitialEditorState({
    urlSearch: `?w=${weapons[12].id}&g=${'x'.repeat(2_100)}`,
    savedSearch: encodeLoadoutQuery(localLoadout),
    defaultWeaponId: weapons[0].id,
    weaponIds,
    abilityIds,
  });

  assert.equal(restored.source, 'local');
  assert.equal(restored.state.weaponId, localLoadout.weaponId);
  assert.deepEqual(restored.state.slots, localLoadout.slots);
});

void test('a stale optional analysis id does not discard a valid shared build', () => {
  const sharedLoadout = {
    weaponId: weapons[4].id,
    slots: clonePresetSlots(1),
  };
  const restored = resolveInitialEditorState({
    urlSearch: `${encodeLoadoutQuery(sharedLoadout)}&a=removed-ability`,
    savedSearch: null,
    defaultWeaponId: weapons[0].id,
    weaponIds,
    abilityIds,
  });

  assert.equal(restored.source, 'url');
  assert.equal(restored.state.weaponId, sharedLoadout.weaponId);
  assert.deepEqual(restored.state.slots, sharedLoadout.slots);
  assert.equal(restored.state.focus, sharedLoadout.slots[0][0]);
});

void test('invalid persisted state falls back to the first preset', () => {
  const restored = resolveInitialEditorState({
    urlSearch: '',
    savedSearch: 'w=missing&g=broken',
    defaultWeaponId: weapons[0].id,
    weaponIds,
    abilityIds,
  });

  assert.equal(restored.source, 'default');
  assert.deepEqual(restored.state, createDefaultEditorState(weapons[0].id));
});

void test('a changed weapon and custom slots survive a persistence round trip', () => {
  const slots = clonePresetSlots(0);
  slots[0] = ['iss', 10];
  const changed = {
    weaponId: weapons[5].id,
    slots,
    focusAbilityId: 'subp',
  };
  const restored = resolveInitialEditorState({
    urlSearch: '',
    savedSearch: encodeLoadoutQuery(changed),
    defaultWeaponId: weapons[0].id,
    weaponIds,
    abilityIds,
  });

  assert.equal(restored.state.weaponId, weapons[5].id);
  assert.deepEqual(restored.state.slots, slots);
  assert.equal(restored.state.activePreset, -1);
  assert.equal(restored.state.focus, 'subp');
});

void test('restored analysis selects the equipped ability slot and correct gear part', () => {
  const slots = clonePresetSlots(0);
  slots[8] = ['stealth', 10];
  const restored = resolveInitialEditorState({
    urlSearch: encodeLoadoutQuery({
      weaponId: weapons[0].id,
      slots,
      focusAbilityId: 'stealth',
    }),
    savedSearch: null,
    defaultWeaponId: weapons[0].id,
    weaponIds,
    abilityIds,
  });

  assert.equal(restored.state.focus, 'stealth');
  assert.equal(restored.state.selectedSlot, 8);

  const unEquipped = resolveInitialEditorState({
    urlSearch: encodeLoadoutQuery({
      weaponId: weapons[0].id,
      slots: clonePresetSlots(0),
      focusAbilityId: 'drop',
    }),
    savedSearch: null,
    defaultWeaponId: weapons[0].id,
    weaponIds,
    abilityIds,
  });
  assert.equal(unEquipped.state.focus, 'drop');
  assert.equal(unEquipped.state.selectedSlot, 8);
});

void test('scheme imports can select the slot that contains their primary analysis ability', () => {
  const slots = clonePresetSlots(0);
  slots[2] = ['subp', 3];
  assert.equal(getFocusedAbilitySlotIndex(slots, 'subp'), 2);
  assert.equal(getFocusedAbilitySlotIndex(slots, 'ninja'), 4);
  assert.equal(getFocusedAbilitySlotIndex(slots, 'iss'), 0);
});

void test('mixed planner fields never import a loadout over the local build', () => {
  const shared = encodeLoadoutQuery({
    weaponId: weapons[8].id,
    slots: clonePresetSlots(2),
  });
  const local = { weaponId: weapons[9].id, slots: clonePresetSlots(0) };
  for (const field of [
    'upv=1',
    'upd=12.0.0',
    '%75pw=one.two',
    'upg=verified-first',
    'upp=auto',
    'upm',
  ]) {
    const input = {
      urlSearch: '?' + shared + '&' + field,
      defaultWeaponId: weapons[0].id,
      weaponIds,
      abilityIds,
    };
    const restored = resolveInitialEditorState({
      ...input,
      savedSearch: encodeLoadoutQuery(local),
    });
    assert.equal(restored.source, 'local', field);
    assert.equal(restored.state.weaponId, local.weaponId);
    assert.deepEqual(restored.state.slots, local.slots);
    assert.equal(resolveInitialEditorState(input).source, 'default');
  }
});
