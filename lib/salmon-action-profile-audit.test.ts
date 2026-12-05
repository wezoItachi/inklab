import assert from 'node:assert/strict';
import test from 'node:test';
import { salmonActionProfileCandidates } from './salmon-action-profile-audit.ts';
import {
  getSalmonActionProfileBlock,
  salmonActionProfileKnownBlocks,
} from './salmon-action-profile-blocks.ts';

void test('single-shot candidates cannot silently bypass complete action semantics', () => {
  assert.deepEqual(
    salmonActionProfileCandidates.map(({ name, reason }) => ({
      name,
      reason,
    })),
    [
      { name: 'L3卷管枪', reason: 'burst-cycle-incomplete' },
      { name: 'H3卷管枪', reason: 'burst-cycle-incomplete' },
      { name: '开瓶喷泉枪', reason: 'firing-mode-cycle-incomplete' },
      {
        name: '溅镀枪',
        reason: 'post-dodge-damage-not-explicit',
      },
      {
        name: '斯普拉机动枪',
        reason: 'post-dodge-damage-not-explicit',
      },
      {
        name: '双重清洁枪',
        reason: 'post-dodge-damage-not-explicit',
      },
      {
        name: '四重弹跳手枪 黑',
        reason: 'post-dodge-damage-not-explicit',
      },
    ],
  );
  assert.equal(
    salmonActionProfileCandidates.some(
      ({ reason }) => reason === 'unclassified',
    ),
    false,
  );
  assert.deepEqual(
    salmonActionProfileKnownBlocks.map(({ name, reason }) => ({
      name,
      reason,
    })),
    salmonActionProfileCandidates.map(({ name, reason }) => ({
      name,
      reason,
    })),
  );
});

void test('known action blockers have player-facing explanations', () => {
  assert.equal(
    getSalmonActionProfileBlock('L3卷管枪')?.label,
    '三连发完整动作周期待核验',
  );
  assert.equal(
    getSalmonActionProfileBlock('溅镀枪')?.label,
    '翻滚后伤害未显式给出',
  );
  assert.equal(getSalmonActionProfileBlock('斯普拉滚筒'), null);
});
