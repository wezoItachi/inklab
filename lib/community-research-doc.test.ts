import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const document = readFileSync('docs/COMMUNITY_RESEARCH_2026-12-05.md', 'utf8');
const reviewProtocol = readFileSync(
  'docs/verification/Salmon-community-analysis-review.md',
  'utf8',
);

void test('community research counts source groups without claiming a player survey', () => {
  const observations = document
    .split('## 观察到的现有方案')[1]
    ?.split('## 对 INKLAB 的直接结论')[0]
    ?.split('\n')
    .filter((line) => line.startsWith('- '));
  const declaredCount = Number(
    document.match(/本轮正文共记录 (\d+) 组可复核观察/)?.[1],
  );
  assert.equal(declaredCount, observations?.length);
  assert.ok(
    observations?.every((observation) =>
      /\[[^\]]+\]\(https:\/\//.test(observation),
    ),
    'every observation must point back to at least one public HTTPS source',
  );
  assert.match(document, /不代表玩家人数、投票比例或市场规模/);
  assert.match(document, /不构成随机抽样/);
  const directionCounts = [
    ...document.matchAll(/^\|[^|]+\|\s+(\d+)\s+\|/gm),
  ].map((match) => Number(match[1]));
  assert.equal(directionCounts.length, 7);
  for (const count of directionCounts)
    assert.ok(count <= (observations?.length ?? 0));
  for (const status of [
    'Public Alpha 已实现',
    '证据门禁',
    '已实现骨架，继续复核',
    '等待维护者与样本',
    'Public Alpha 延后',
    '分享与证据入口已实现',
  ])
    assert.match(document, new RegExp(status));
});

void test('community research external references remain explicit HTTPS links', () => {
  const links = [...document.matchAll(/\[[^\]]+\]\((https:\/\/[^)]+)\)/g)].map(
    (match) => match[1],
  );
  assert.ok(links.length >= 18);
  assert.ok(new Set(links).size >= 18);
  assert.equal(
    links.every((link) => URL.canParse(link)),
    true,
  );
});

void test('community research keeps permission and evidence boundaries explicit', () => {
  assert.match(document, /不把单篇帖子、单位作者或其他工具的评分复制/);
  assert.match(document, /须先取得作者许可/);
  assert.match(document, /不进入当前无账号、无上传的 Public Alpha/);
  assert.match(document, /Salmon-community-analysis-review\.md/);
  assert.match(document, /不建立脱离版本、地图和玩家层级的“全武器绝对梯度榜”/);
  assert.match(document, /不声称生成或导入游戏内打工剧本分享代码/);
  assert.match(document, /不在 Public Alpha 内暗示已经读取游戏回放/);
  assert.match(document, /旧攻略只能作为待复核问题/);
  assert.match(document, /非固定岗位/);
  assert.match(document, /当前 Web-only Public Alpha 不实现提醒/);
  assert.match(document, /不请求通知权限或在后台追踪用户偏好/);
  assert.match(document, /账号系统、安全与服务重量会显著增加/);
  assert.match(document, /不因“工具聚合”诉求提前接管 Nintendo 登录或玩家历史/);
  assert.match(document, /把武器标签潜力与执行门槛分开/);
  assert.match(document, /纸面标签完整而声称普通玩家能稳定兑现理论潜力/);
  assert.match(document, /寻找金鲑鱼路线分析工具/);
  assert.match(document, /不移植旧作地图逻辑/);
  assert.match(document, /每张地图、潮位和版本建立自有可复核规则与测试/);
  assert.match(document, /目标生命值对应几次攻击/);
  assert.match(document, /不把所有武器压成一个持续 DPS/);
  assert.match(document, /Nintendo 的\[官方更新记录\]/);
  assert.match(document, /Salmon Run\.ink 的场景代码提交页/);
  assert.match(document, /剧本分享代码只作为可选复现语境/);
  assert.match(
    reviewProtocol,
    /剧本分享代码不能代替原始录像、重复次数或结论边界/,
  );
  assert.match(reviewProtocol, /版本待复核/);
  assert.match(reviewProtocol, /参数数据集版本/);
  assert.match(reviewProtocol, /不能把 `family-default` 升为 `weapon-draft`/);
});

void test('future stat.ink calibration stays offline, aggregate, and review-gated', () => {
  assert.match(document, /Splatoon 3 Salmon Run results CSV/);
  assert.match(document, /不接入玩家账号、会话、投稿凭据或个人战绩上传工具/);
  assert.match(document, /原始快照不直接进入前端包/);
  assert.match(document, /不得保留玩家名、外部账号标识或可回溯个人的自由文本/);
  assert.match(document, /样本数、时间范围、目标玩家层、版本和缺失偏差/);
  assert.match(document, /不对 stat\.ink 建立浏览器直连或并发任务/);
});
