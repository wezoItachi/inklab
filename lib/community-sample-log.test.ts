import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const log = readFileSync(
  'docs/verification/Salmon-community-sample-log-2026-12-05.md',
  'utf8',
);
const permissionTemplate = readFileSync(
  'docs/verification/Salmon-community-permission-request-template.md',
  'utf8',
);

void test('Salmon community sample log keeps every source bounded and reviewable', () => {
  const sections = log.split(/^## \d+\. /m).slice(1);
  assert.equal(sections.length, 7);
  for (const section of sections) {
    assert.match(section, /https:\/\//);
    assert.match(section, /- 来源语境：/);
    assert.match(section, /- 结论类型：/);
    assert.match(section, /- 转化问题：/);
    assert.match(section, /- 当前处理：/);
    assert.match(section, /- 许可状态：/);
    assert.match(section, /- 版本状态：版本待复核。/);
    assert.match(section, /自由匹配／固定队/);
    assert.match(section, /是否语音/);
  }
  assert.match(log, /没有修改任何武器标签、事件分数或数值参数/);
  assert.match(log, /YouTube 公开 oEmbed 元数据核对/);
  assert.match(log, /发布于 2026-02-14/);
  assert.match(log, /发布于 2026-03-24/);
  assert.match(log, /第二集另行讨论特殊武器与七张地图/);
  assert.doesNotMatch(log, /发布日期仍待/);
  assert.match(log, /纸面潜力与自由匹配执行门槛可能相反/);
  assert.match(log, /目标动作次数与持续输出需要分开/);
  assert.match(log, /等价次数、真实次数、总伤害和溢出伤害/);
  assert.match(log, /发布于 2026-11-20/);
  assert.match(log, /Ver\. 12\.0\.1/);
  assert.match(log, /Ver\. 12\.0\.0/);
});

void test('Salmon community permission request stays source-specific', () => {
  assert.match(permissionTemplate, /本模板不会自动发送/);
  assert.match(permissionTemplate, /作品标题、公开链接与发布日期/);
  assert.match(
    permissionTemplate,
    /游戏版本、地图、潮位、事件、目标玩家层、自由匹配／固定队及是否语音/,
  );
  assert.match(permissionTemplate, /自由匹配或固定队／是否语音/);
  assert.match(permissionTemplate, /不自动覆盖其他作品或未来更新/);
  assert.match(permissionTemplate, /同意转述结论不等于同意复制截图/);
  assert.match(
    permissionTemplate,
    /网页展示不自动等于同意素材进入公开源码仓库/,
  );
  assert.match(permissionTemplate, /作者只能许可其有权许可的原创部分/);
});
