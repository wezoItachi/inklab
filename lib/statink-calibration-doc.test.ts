import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const plan = readFileSync(
  'docs/verification/Statink-salmon-calibration-plan.md',
  'utf8',
);

void test('stat.ink calibration plan remains review-gated and offline', () => {
  assert.match(plan, /尚未获准导入，也不参与当前页面计算/);
  assert.match(plan, /由维护者人工下载原始 CSV/);
  assert.match(
    plan,
    /不得由公开网页、浏览器客户端或定时任务直接请求 stat\.ink/,
  );
  assert.match(plan, /schema 字段增删、重排或类型漂移必须使导入失败/);
  assert.match(plan, /Git 忽略的本地临时区/);
});

void test('stat.ink calibration plan minimizes personal data and discloses bias', () => {
  for (const field of [
    'game-ver',
    'stage',
    'hazard-level',
    'title-before',
    'cleared-waves',
    'golden-quota',
    'weapon',
  ])
    assert.ok(plan.includes('`' + field + '`'), field);
  assert.match(plan, /明确丢弃的字段/);
  assert.match(plan, /可用于回溯单次作业的标识/);
  assert.match(plan, /排除私密作业与存在断线玩家的作业/);
  assert.match(plan, /不能用自愿投稿样本代表全部玩家/);
});
