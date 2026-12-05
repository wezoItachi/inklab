import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const log = readFileSync(
  'docs/verification/Salmon-community-sample-log-2026-12-05.md',
  'utf8',
);

void test('Salmon community sample log keeps every source bounded and reviewable', () => {
  const sections = log.split(/^## \d+\. /m).slice(1);
  assert.equal(sections.length, 4);
  for (const section of sections) {
    assert.match(section, /https:\/\//);
    assert.match(section, /- 来源语境：/);
    assert.match(section, /- 结论类型：/);
    assert.match(section, /- 转化问题：/);
    assert.match(section, /- 当前处理：/);
    assert.match(section, /- 许可状态：/);
    assert.match(section, /- 版本状态：版本待复核。/);
  }
  assert.match(log, /没有修改任何武器标签、事件分数或数值参数/);
  assert.match(log, /Ver\. 12\.0\.1/);
  assert.match(log, /Ver\. 12\.0\.0/);
});
