import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const document = readFileSync('docs/PRODUCT_POSITIONING_2026-12-05.md', 'utf8');

void test('product positioning keeps Public Alpha focused and source-backed', () => {
  const links = [...document.matchAll(/\[[^\]]+\]\((https:\/\/[^)]+)\)/g)].map(
    (match) => match[1],
  );
  assert.ok(new Set(links).size >= 10);
  assert.equal(
    links.every((link) => URL.canParse(link)),
    true,
  );
  assert.match(document, /不是随机调查/);
  assert.match(document, /不代表需求人数、支持率或市场规模/);
  assert.match(document, /赛事组织、队伍招募、聊天、关注关系/);
  assert.match(document, /账号登录、Nintendo 令牌/);
  assert.match(document, /不读取账号、不导入个人战绩/);
  assert.match(document, /证据状态直接进入界面/);
  assert.match(document, /对战与鲑鱼跑共用边界/);
});
