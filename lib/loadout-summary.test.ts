import assert from 'node:assert/strict';
import test from 'node:test';
import { compareLoadouts } from './loadout-comparison.ts';
import {
  buildLoadoutContextSections,
  filterLoadoutContextSections,
} from './loadout-context-analysis.ts';
import { abilities } from './abilities.ts';
import { clearLoadout, clonePresetSlots } from './loadouts.ts';
import { buildLoadoutTextSummary } from './loadout-summary.ts';
import {
  getWeaponDisplayRole,
  hasReviewedWeaponRole,
  weapons,
} from './weapons.ts';

void test('battle loadout summary preserves the complete editable build', () => {
  const weapon = weapons[2];
  const slots = clonePresetSlots(1);
  slots[0] = ['subp', 10];
  const summary = buildLoadoutTextSummary({
    dataVersion: '12.0.0',
    weapon,
    slots,
    focusAbilityId: 'ism',
    shareUrl: 'https://inklab.example/?v=1#lab',
  });

  assert.match(summary, /^INKLAB 对战配装摘要/m);
  assert.match(summary, /数据版本：Ver\. 12\.0\.0/);
  assert.match(
    summary,
    new RegExp(
      `武器：${weapon.name} · ${weapon.family} · ${getWeaponDisplayRole(weapon)}`,
    ),
  );
  assert.match(
    summary,
    new RegExp(`套装：${weapon.sub.name} / ${weapon.special}`),
  );
  assert.match(summary, /装备能力槽位：57 \/ 57 AP/);
  assert.doesNotMatch(summary, /生效能力合计/);
  assert.equal(summary.match(/^- (?:帽|衣|鞋)：/gm)?.length, 3);
  assert.match(summary, /能力合计：/);
  assert.match(summary, /当前分析：提升墨汁效率（主要武器） · 配装内 \d+AP/);
  assert.match(
    summary,
    /当前六区证据：可用 \d+ 项 · 已核对 \d+ · 武器专属 \d+ · 固定规则 \d+ · 待核验 \d+ · 有投入 \d+/,
  );
  const contextEvidenceLine = summary
    .split('\n')
    .find((line) => line.startsWith('当前六区证据：'));
  assert.doesNotMatch(contextEvidenceLine ?? '', /\d+\/\d+|百分比|完成度/);
  assert.match(summary, /分析快照：/);
  assert.match(summary, /已装备 · 证据已核对/);
  assert.match(summary, /已装备 · 武器专属/);
  const contextSnapshot = summary
    .split('分析快照：\n')[1]
    ?.split('\n可恢复链接：')[0];
  assert.equal(contextSnapshot?.match(/^- /gm)?.length, 6);
  assert.match(summary, /主要武器与当前配装：主武省墨/);
  assert.match(summary, /特殊武器循环：大招增加/);
  assert.match(summary, /可恢复链接：https:\/\/inklab\.example\/\?v=1#lab/);
  assert.match(summary, /不代表社区主流、胜率或最优配装/);
  assert.doesNotMatch(summary, /undefined|null|NaN/);
});

void test('battle loadout summary keeps empty slots and unequipped analysis honest', () => {
  const summary = buildLoadoutTextSummary({
    dataVersion: '12.0.0',
    weapon: weapons[0],
    slots: clearLoadout(clonePresetSlots(0)),
    focusAbilityId: abilities[0].id,
    shareUrl: 'https://inklab.example/#lab',
  });

  assert.match(summary, /装备能力槽位：0 \/ 57 AP/);
  assert.equal(summary.match(/空槽 (?:10|3)AP/g)?.length, 12);
  assert.match(summary, /能力合计：无已装备能力/);
  assert.match(summary, /当前分析：.+ · 配装内 0AP/);
  assert.match(summary, /当前六区证据：可用 \d+ 项/);
  assert.match(summary, /移动与返场：当前配装 未投入（未投入）/);
});

void test('battle loadout summary distinguishes Ability Doubler effective AP from slot capacity', () => {
  const slots = clearLoadout(clonePresetSlots(0));
  slots[4] = ['doubler', 10];
  slots[5] = ['ssu', 3];
  slots[6] = ['ssu', 3];
  slots[7] = ['qsj', 3];
  const summary = buildLoadoutTextSummary({
    dataVersion: '12.0.0',
    weapon: weapons[0],
    slots,
    focusAbilityId: 'ssu',
    shareUrl: 'https://inklab.example/#lab',
  });

  assert.match(summary, /装备能力槽位：19 \/ 57 AP/);
  assert.match(summary, /生效能力合计：28AP（额外 \+9AP）/);
  assert.match(
    summary,
    /能力合计（服装追加能力已按 2 倍计入）：游速 12AP \/ 倍增 10AP \/ 快跳 6AP/,
  );
  assert.match(summary, /当前分析：提升鱿鱼冲刺速度 · 配装内 12AP/);
});

void test('every battle weapon keeps a complete 66AP Ability Doubler summary', () => {
  const slots = clonePresetSlots(0);
  slots[4] = ['doubler', 10];
  slots[5] = ['ssu', 3];
  slots[6] = ['qsj', 3];
  slots[7] = ['inkres', 3];

  for (const weapon of weapons) {
    const summary = buildLoadoutTextSummary({
      dataVersion: '12.0.0',
      weapon,
      slots,
      focusAbilityId: 'ssu',
      shareUrl: `https://inklab.example/?w=${weapon.id}&a=doubler#lab`,
    });

    assert.match(summary, /装备能力槽位：57 \/ 57 AP/, weapon.id);
    assert.match(summary, /生效能力合计：66AP（额外 \+9AP）/, weapon.id);
    assert.match(summary, /当前六区证据：可用 \d+ 项/, weapon.id);
    assert.equal(
      summary
        .split('分析快照：\n')[1]
        ?.split('\n可恢复链接：')[0]
        ?.match(/^- /gm)?.length,
      6,
      weapon.id,
    );
    assert.ok(summary.length < 3_500, weapon.id);
    assert.doesNotMatch(summary, /undefined|null|NaN|Infinity/, weapon.id);
  }
});

void test('every battle weapon produces a bounded shareable text summary', () => {
  const slots = clonePresetSlots(2);
  for (const weapon of weapons) {
    const summary = buildLoadoutTextSummary({
      dataVersion: '12.0.0',
      weapon,
      slots,
      focusAbilityId: 'qsj',
      shareUrl: `https://inklab.example/?w=${weapon.id}#lab`,
    });
    assert.ok(summary.length < 3_500, weapon.id);
    assert.match(summary, new RegExp(`武器：${weapon.name}`), weapon.id);
    assert.match(
      summary,
      hasReviewedWeaponRole(weapon)
        ? /边界：系统建议使用武器族、已复核个体定位与已核对套装/
        : /边界：系统建议仅使用武器族与已核对套装，个体打法定位尚未复核/,
      weapon.id,
    );
    assert.doesNotMatch(summary, /打法定位待验证/, weapon.id);
    assert.doesNotMatch(summary, /undefined|null|NaN/, weapon.id);
    const contextEvidenceLine = summary
      .split('\n')
      .find((line) => line.startsWith('当前六区证据：'));
    assert.ok(contextEvidenceLine, weapon.id);
    assert.doesNotMatch(
      contextEvidenceLine,
      /\d+\/\d+|百分比|完成度/,
      weapon.id,
    );
  }
});

void test('every battle weapon and ability produces a bounded reproducible analysis summary', () => {
  for (const weapon of weapons) {
    for (const ability of abilities) {
      const slots = clearLoadout(clonePresetSlots(0));
      const focusedSlot =
        ability.group === '头部限定'
          ? 0
          : ability.group === '服装限定'
            ? 4
            : ability.group === '鞋子限定'
              ? 8
              : 1;
      slots[focusedSlot] = [ability.id, focusedSlot % 4 === 0 ? 10 : 3];
      const summary = buildLoadoutTextSummary({
        dataVersion: '12.0.0',
        weapon,
        slots,
        focusAbilityId: ability.id,
        shareUrl: `https://inklab.example/?w=${weapon.id}&a=${ability.id}#lab`,
      });

      assert.ok(summary.length < 3_500, `${weapon.name} / ${ability.name}`);
      assert.match(
        summary,
        new RegExp(`当前分析：${ability.name} · 配装内 (?:3|10)AP`),
        `${weapon.name} / ${ability.name}`,
      );
      assert.equal(
        summary
          .split('分析快照：\n')[1]
          ?.split('\n可恢复链接：')[0]
          ?.match(/^- /gm)?.length,
        6,
        `${weapon.name} / ${ability.name}`,
      );
      assert.doesNotMatch(
        summary,
        /undefined|null|NaN|Infinity/,
        `${weapon.name} / ${ability.name}`,
      );
    }
  }
});

void test('summary and comparison report the same equipped ink cost, counts and next reachable AP across kits', () => {
  const empty = clearLoadout(clonePresetSlots(0));
  const slots = clearLoadout(clonePresetSlots(0));
  slots[0] = ['iss', 10];
  slots[4] = ['ism', 10];
  for (const weapon of weapons) {
    const text = buildLoadoutTextSummary({
      dataVersion: '12.0.0',
      weapon,
      slots,
      focusAbilityId: 'iss',
      shareUrl: '#lab',
    });
    const { rows } = compareLoadouts(weapon, empty, slots);
    const sub = rows.find((r) => r.ability.id === 'iss')!.metrics;
    const line = text
      .split('\n')
      .find((l) => l.startsWith('- 次要武器实际影响'))!;
    assert.ok(line.includes('占整槽 ' + sub[0].after), weapon.name);
    assert.ok(line.includes('完整使用 ' + sub[1].after + ' 次'), weapon.name);
    assert.ok(line.includes(sub[2].after), weapon.name);
    const main = rows.find((r) => r.ability.id === 'ism')!.metrics;
    const head = text
      .split('\n')
      .find((l) => l.startsWith('- 主要武器与当前配装'))!;
    for (let i = 0; i < main.length; i += 2) {
      assert.ok(
        head.includes(main[i].after + '，满墨 ' + main[i + 1].after + ' 次'),
        weapon.name,
      );
    }
    if (weapon.upstreamId === 10)
      assert.ok(line.includes('基础耗墨 占整槽 ' + sub[0].before));
  }
});

void test('equipped missing effects keep AP, both evidence filters and no positive result', () => {
  const kit = weapons[0];
  const weapon = {
    ...kit,
    specialId: 'unknown',
    sub: { ...kit.sub, id: 'unknown', baseInkCost: null, inkSaverLevel: null },
  };
  const slots = clearLoadout(clonePresetSlots(0));
  const totals = ['iss', 'subp', 'spu'].map((id, i) => {
    slots[i + 1] = [id, 3];
    return { id, ap: 3 };
  });
  const sections = buildLoadoutContextSections(weapon, totals);
  const text = buildLoadoutTextSummary({
    dataVersion: '12.0.0',
    weapon,
    slots,
    focusAbilityId: 'iss',
    shareUrl: '#lab',
  });
  for (const filter of ['equipped', 'pending'] as const) {
    const metrics = filterLoadoutContextSections(sections, filter).flatMap(
      (s) => s.metrics,
    );
    for (const { id } of totals) {
      const m = metrics.find((v) => v.abilityId === id)!;
      assert.equal(m.evidenceState, 'pending');
      assert.ok(
        text.includes(
          m.label +
            ' 3 AP · ' +
            (id === 'iss' ? '耗墨' : '性能') +
            '参数待核验（已装备 · 待核验）',
        ),
      );
    }
  }
  assert.doesNotMatch(text, /已核对套装|下一档|已达标/);
});

void test('power metric units and recovery frames match the comparison for every kit', () => {
  const empty = clearLoadout(clonePresetSlots(0));
  const slots = clearLoadout(clonePresetSlots(0));
  slots[1] = ['subp', 3];
  slots[2] = ['spu', 3];
  slots[3] = ['iru', 3];
  for (const weapon of weapons) {
    const text = buildLoadoutTextSummary({
      dataVersion: '12.0.0',
      weapon,
      slots,
      focusAbilityId: 'iru',
      shareUrl: '#lab',
    });
    for (const row of compareLoadouts(weapon, empty, slots).rows) {
      if (row.ability.id === 'iru') {
        for (const m of row.metrics)
          assert.ok(text.includes(m.after), weapon.name);
      } else if (row.metrics.length) {
        const first = row.metrics[0];
        assert.ok(text.includes(first.label + ' ' + first.after), weapon.name);
      }
    }
    assert.doesNotMatch(text, /。；/);
  }
});
