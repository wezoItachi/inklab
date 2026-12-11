import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import gapReport from '../database/battle-parameter-gap-report.v12.0.0.json' with { type: 'json' };
import verificationQueue from '../database/battle-parameter-verification-queue.v12.0.0.json' with { type: 'json' };
import weaponAssetManifest from '../database/weapon-image-assets.v12.0.0.json' with { type: 'json' };
import packageMetadata from '../package.json' with { type: 'json' };
import { actionIntensifyData } from './action-intensify.ts';
import { abilities } from './abilities.ts';
import { analyzeMainWeaponRangeEvidence } from './main-weapon-range-evidence.ts';
import { actionMovementData } from './movement-speed.ts';
import { salmonTargets, salmonWeaponPerformance } from './salmon-pressure.ts';
import {
  grizzcoWeapons,
  regularSalmonWeapons,
  salmonWeapons,
} from './salmon-run.ts';
import { specialGaugeData } from './special-gauge.ts';
import { UNIVERSAL_PLANNER_MODEL_VERSION } from './universal-planner.ts';
import {
  COMPATIBLE_CLIENT_VERSION,
  DATA_VERSION,
  getMainWeaponParameters,
  weapons,
} from './weapons.ts';

void test('public README stays aligned with the current catalogs and versions', async () => {
  const document = await readFile(
    new URL('../README.md', import.meta.url),
    'utf8',
  );
  assert.match(document, new RegExp(`${weapons.length} 把对战武器`));
  assert.match(document, /非官方对战配装与鲑鱼跑研究工具/);
  assert.match(document, /Public Alpha（公开测试）/);
  assert.match(document, /能力点数（AP）/);
  assert.match(packageMetadata.description, /对战配装与鲑鱼跑研究工具/);
  assert.match(document, /## 怎么使用/);
  assert.ok(
    document.indexOf('## 怎么使用') < document.indexOf('## 项目维护者'),
    '访客应先看到使用流程，再看到维护者信息',
  );
  const usageSection = document.split('## 怎么使用\n')[1]?.split('\n## ')[0];
  assert.equal(usageSection?.match(/^\d\. /gm)?.length, 4);
  assert.match(usageSection ?? '', /复制分享链接/);
  assert.match(document, /当前方案均为内置演示，不代表真实社区投稿/);
  assert.match(document, /网站尚未正式上线/);
  assert.match(
    document,
    new RegExp(`兼容游戏客户端 Ver\\. ${COMPATIBLE_CLIENT_VERSION}`),
  );
  assert.match(
    document,
    new RegExp(`参数数据仍准确标记为 Ver\\. ${DATA_VERSION}`),
  );
  assert.match(document, /系统建议是便于继续修改的研究起点/);
  assert.doesNotMatch(
    document,
    /WAKE_UP_CHECKLIST|DEVELOPMENT_HANDOFF|人工短清单|开发交接总入口|社区研究记录/,
  );
  assert.doesNotMatch(document, /pnpm check:release|Wrangler|Miniflare/);
  const monitoringDocument = await readFile(
    new URL('../docs/RUNTIME_MONITORING.md', import.meta.url),
    'utf8',
  );
  assert.match(monitoringDocument, /网站运行健康/);
  assert.match(monitoringDocument, /上游兼容监测/);
  assert.match(monitoringDocument, /不代表 INKLAB 网站宕机/);
  assert.match(
    monitoringDocument,
    /不会自动更新数据库、迁移版本或改写站内内容/,
  );
  assert.match(monitoringDocument, /Game Version Compatibility/);
  assert.match(monitoringDocument, /兼容性哨兵/);
  assert.match(monitoringDocument, /POST／PUT／PATCH／DELETE 返回 `405/);
  assert.match(monitoringDocument, /OPTIONS 的 `Allow` 不包含写入方法/);
  assert.match(monitoringDocument, /不默认发送跨站读取许可/);
  assert.match(monitoringDocument, /浏览器请求不会用 `no-store` 绕过缓存层/);
  assert.match(
    monitoringDocument,
    /服务端读取第三方端点的子请求也按 .*单一的按状态码规则.*仅让上游 HTTP 200 响应保留一小时边缘缓存/,
  );
  assert.match(monitoringDocument, /其他状态不缓存/);
  assert.match(
    monitoringDocument,
    /不把与 `s-maxage` 冲突的 `stale-while-revalidate` 写成实际保证/,
  );
  const contributingDocument = await readFile(
    new URL('../CONTRIBUTING.md', import.meta.url),
    'utf8',
  );
  assert.match(contributingDocument, /发布时间不足 1440 分钟/);
  assert.match(contributingDocument, /pnpm check:version-live/);
  assert.match(contributingDocument, /行 90%、分支 80%、函数 90%/);
  assert.match(contributingDocument, /项目自身已忽略的 `.wrangler\/`/);
  const securityDocument = await readFile(
    new URL('../SECURITY.md', import.meta.url),
    'utf8',
  );
  assert.match(securityDocument, /security-events: write/);
  assert.match(securityDocument, /安装脚本只允许已经复核的三个构建依赖/);
  assert.match(securityDocument, /页面级来源策略只发送站点来源/);
  assert.match(
    securityDocument,
    /不会把分享网址的路径或查询参数作为 `Referer`/,
  );
  const pullRequestTemplate = await readFile(
    new URL('../.github/pull_request_template.md', import.meta.url),
    'utf8',
  );
  assert.match(pullRequestTemplate, /pnpm check:version-live/);
  assert.match(pullRequestTemplate, /未绕过 1440 分钟冷静期/);
  assert.match(pullRequestTemplate, /最小权限、任务超时或第三方动作提交固定/);
  assert.match(
    monitoringDocument,
    new RegExp(`"parameterVersion": "${DATA_VERSION.replaceAll('.', '\\.')}"`),
  );
  assert.match(
    monitoringDocument,
    new RegExp(
      `"compatibleClientVersion": "${COMPATIBLE_CLIENT_VERSION.replaceAll('.', '\\.')}"`,
    ),
  );
  assert.match(document, /http:\/\/localhost:5173\//);
  assert.doesNotMatch(document, /http:\/\/localhost:3000\//);
  const viteConfig = await readFile(
    new URL('../vite.config.ts', import.meta.url),
    'utf8',
  );
  assert.match(viteConfig, /port:\s*5173/);
  assert.match(viteConfig, /strictPort:\s*true/);
  const publicReadinessCheck = await readFile(
    new URL('../scripts/check-public-readiness.mjs', import.meta.url),
    'utf8',
  );
  assert.ok(
    publicReadinessCheck.includes('if (/^http:\\/\\//i.test(rawTarget) ||'),
  );
  assert.match(publicReadinessCheck, /rawTarget[.]startsWith\('\/\/'\)/);
  assert.match(publicReadinessCheck, /外部链接必须使用 HTTPS/);
  assert.match(publicReadinessCheck, /本地链接越出仓库/);
});

void test('dependency review headline stays aligned with current build patches', async () => {
  const document = await readFile(
    new URL('../docs/DEPENDENCY_REVIEW.md', import.meta.url),
    'utf8',
  );
  const workspaceConfig = await readFile(
    new URL('../pnpm-workspace.yaml', import.meta.url),
    'utf8',
  );
  const oxlintConfig = await readFile(
    new URL('../.oxlintrc.json', import.meta.url),
    'utf8',
  );
  assert.match(workspaceConfig, /^minimumReleaseAge:\s*1440\s*$/m);
  assert.match(workspaceConfig, /^allowBuilds:\s*\n(?: {2}\S+: true\s*\n){3}/m);
  assert.match(document, /显式设置.*minimumReleaseAge: 1440/);
  assert.match(document, /不依赖不同 pnpm 发行版的默认值/);
  assert.match(document, /esbuild.*sharp.*workerd.*三项明确允许列表/);
  assert.doesNotMatch(oxlintConfig, /react\/react-compiler/);
  assert.match(oxlintConfig, /react\/unsupported-syntax/);
  assert.match(document, /`react\/react-compiler` 合并规则拆为逐类规则/);
  const currentReview = document.split('## 已处理', 1)[0];
  for (const name of [
    '@cloudflare/workers-types',
    '@vitejs/plugin-rsc',
    'oxfmt',
    'wrangler',
  ] as const) {
    const version = packageMetadata.devDependencies[name];
    assert.match(
      currentReview,
      new RegExp(
        `${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^\\n]*${version.replace(/\./g, '\\.')}\\b`,
      ),
    );
  }
});

void test('public FAQ preserves the Salmon route-layer boundary', async () => {
  const document = await readFile(
    new URL('../docs/FAQ.md', import.meta.url),
    'utf8',
  );
  assert.match(document, /路线层同样尚未接入/);
  assert.match(document, /整套生效合计最高可以达到 66AP/);
  assert.match(
    document,
    new RegExp(
      `其余 ${weapons.filter(({ role }) => role === '打法定位待验证').length} 把会明确显示`,
    ),
  );
  assert.match(
    document,
    /通用装备规划可以单独复制同时记录参数数据版本与规划规则版本/,
  );
  assert.match(document, /不计算寻找金鲑鱼开阀顺序、狂潮站位或烤架鱼引导路线/);
  assert.match(document, /轮换起止时间和四武器/);
  assert.match(document, /固定班表但手动武器与该期不同/);
  assert.match(document, /随机武器班表下使用手动编成/);
  assert.match(document, /未绑定实时班表/);
  assert.match(document, /游戏内打工剧本分享代码/);
  assert.match(document, /分享代码[^。]*不是原局录像/);
  assert.match(
    document,
    /完整查询参数仍会作为请求网址发送给未来的托管基础设施/,
  );
  assert.match(document, /分享链接不是保密容器/);
  assert.match(document, /页面后续加载资源时只发送站点来源/);
  assert.match(document, /刷新本站日程接口时则完全关闭 `Referer`/);
  assert.doesNotMatch(document, /这些操作都不会上传到服务器/);
});

void test('manual review queue stays aligned with generated verification counts', async () => {
  const document = await readFile(
    new URL('../docs/MANUAL_REVIEW_QUEUE.md', import.meta.url),
    'utf8',
  );
  const wakeUpChecklist = await readFile(
    new URL('../docs/WAKE_UP_CHECKLIST_2026-12-06.md', import.meta.url),
    'utf8',
  );
  assert.match(document, /WAKE_UP_CHECKLIST_2026-12-06\.md/);
  assert.match(wakeUpChecklist, /复制配装摘要/);
  assert.match(wakeUpChecklist, /槽位 57AP／生效 66AP/);
  assert.match(wakeUpChecklist, /Nintendo 规则来源/);
  assert.match(wakeUpChecklist, /复制规划链接/);
  assert.match(wakeUpChecklist, /“逐武器定位已复核／仅武器族回退”依据/);
  assert.match(wakeUpChecklist, /六区分析快照/);
  assert.match(wakeUpChecklist, /580 项全量测试/);
  assert.match(wakeUpChecklist, /故意不显示完成百分比/);
  assert.match(wakeUpChecklist, /全部 GitHub Actions 工作流另有统一安全门禁/);
  assert.match(wakeUpChecklist, /显式等待新版本发布满 1440 分钟/);
  assert.match(wakeUpChecklist, /没有修改锁文件或依赖版本/);
  assert.match(wakeUpChecklist, /联网生产依赖审计没有发现已知漏洞/);
  assert.match(wakeUpChecklist, /7 个已经被主分支替代的 Dependabot PR/);
  assert.match(wakeUpChecklist, /没有替你关闭/);
  assert.match(wakeUpChecklist, /普通 EVP 自由匹配/);
  assert.match(wakeUpChecklist, /46 把仍沿用武器族默认标签/);
  const pendingBattleRoles = weapons.filter(
    ({ role }) => role === '打法定位待验证',
  ).length;
  assert.match(
    wakeUpChecklist,
    new RegExp(`${pendingBattleRoles} 把仍使用武器族回退的对战武器`),
  );
  assert.match(wakeUpChecklist, /搜索“个体定位待验证”/);
  assert.match(
    document,
    new RegExp(`${pendingBattleRoles} 把对战武器个体打法定位`),
  );
  assert.match(document, /“逐武器定位已复核／仅武器族回退”依据/);
  assert.match(
    document,
    /简体中文词干已按固定 Leanny 本地化快照核对为“打工剧本”/,
  );
  assert.match(document, /不再要求维护者补菜单截图才能关闭该术语项/);
  assert.match(document, /“分享代码”不冒充上游独立本地化键/);
  assert.match(
    document,
    new RegExp(
      `${verificationQueue.summary.pendingFieldOccurrences} 次待验证字段出现`,
    ),
  );
  assert.match(
    document,
    new RegExp(`归并成 ${verificationQueue.summary.groupedTasks} 组任务`),
  );
  assert.match(
    document,
    new RegExp(`${gapReport.summary.notApplicableFields} 次“机制不适用”`),
  );
  const rangeEvidence = weapons.map((weapon) =>
    analyzeMainWeaponRangeEvidence(
      getMainWeaponParameters(weapon.id),
      weapon.family,
    ),
  );
  const sourceBacked = rangeEvidence.filter(
    ({ status }) => status === 'source-backed-primitives',
  ).length;
  const definitionReady = rangeEvidence.length - sourceBacked;
  assert.match(
    document,
    new RegExp(`${sourceBacked} 把武器具有至少一项来源基础字段`),
  );
  assert.match(
    document,
    new RegExp(`${definitionReady} 把仍没有可展示的射程数值`),
  );
  const actionCycleCategory = verificationQueue.categories.find(
    ({ category }) => category === 'action-cycle-controlled-capture-required',
  );
  assert.ok(actionCycleCategory);
  assert.match(
    document,
    new RegExp(`共有 ${actionCycleCategory.fieldOccurrences} 个待关闭周期字段`),
  );
  const capabilityCategory = verificationQueue.categories.find(
    ({ category }) =>
      category === 'runtime-default-or-capability-observation-required',
  );
  assert.ok(capabilityCategory);
  const rechargeCount = capabilityCategory.groups.find(
    ({ key }) => key === 'canRecharge',
  )?.count;
  const canopyLaunchCount = capabilityCategory.groups.find(
    ({ key }) => key === 'canLaunchCanopy',
  )?.count;
  assert.ok(rechargeCount);
  assert.ok(canopyLaunchCount);
  assert.match(document, new RegExp(`${rechargeCount} 个加特林续蓄`));
  assert.match(document, new RegExp(`${canopyLaunchCount} 个伞面发射开关`));
  const reviewedSalmonProfiles = salmonWeapons.filter(
    ({ profileSource }) => profileSource === 'weapon-draft',
  ).length;
  const defaultSalmonProfiles = salmonWeapons.length - reviewedSalmonProfiles;
  assert.match(
    document,
    new RegExp(
      `当前 ${salmonWeapons.length} 把打工武器中有 ${reviewedSalmonProfiles} 把具备逐武器草案标签，${defaultSalmonProfiles} 把仍沿用武器族默认值`,
    ),
  );
  assert.match(document, /展开后的多职责提示、复制实验摘要和复制可复现链接/);
  assert.match(document, /普通 EVP 自由匹配/);
  assert.match(document, /排除 EX WAVE 与白天普通 WAVE/);
  assert.match(document, /自由匹配／固定队与是否语音/);
  assert.match(document, /轮换起止时间与四把武器/);
  assert.match(document, /固定班表但手动武器与该期不同/);
  assert.match(document, /随机武器班表下使用手动编成/);
  assert.match(document, /未绑定实时班表/);
  assert.match(document, /六组社区内容样本/);
  assert.match(document, /第五组两段公开视频/);
});

void test('database guide stays aligned with generated verification counts', async () => {
  const document = await readFile(
    new URL('../database/README.md', import.meta.url),
    'utf8',
  );
  assert.match(
    document,
    new RegExp(
      `剩余 ${verificationQueue.summary.pendingFieldOccurrences} 次待验证字段`,
    ),
  );
  assert.match(
    document,
    new RegExp(`归并为 ${verificationQueue.summary.categories} 类`),
  );
  assert.match(
    document,
    new RegExp(`${verificationQueue.summary.groupedTasks} 组可执行核验任务`),
  );
  assert.match(
    document,
    /pnpm data:refresh-remaining-verification -- --source-dir/,
  );
});

void test('public verification summaries stay aligned with generated counts', async () => {
  const dataGuide = await readFile(
    new URL('../docs/DATA_AND_ASSETS.md', import.meta.url),
    'utf8',
  );
  const roadmap = await readFile(
    new URL('../docs/ROADMAP.md', import.meta.url),
    'utf8',
  );
  const transition = await readFile(
    new URL(
      '../docs/verification/Version-transition-v12.0.0.md',
      import.meta.url,
    ),
    'utf8',
  );
  const releaseChecklist = await readFile(
    new URL('../docs/PUBLIC_RELEASE_CHECKLIST.md', import.meta.url),
    'utf8',
  );
  const authorization = await readFile(
    new URL('../docs/PUBLIC_READINESS_AND_AUTHORIZATION.md', import.meta.url),
    'utf8',
  );
  assert.match(
    dataGuide,
    new RegExp(`${verificationQueue.summary.pendingFieldOccurrences} 次待验证`),
  );
  assert.match(
    roadmap,
    new RegExp(
      `${verificationQueue.summary.pendingFieldOccurrences} 次待验证，归并为 ${verificationQueue.summary.groupedTasks} 组任务`,
    ),
  );
  assert.match(roadmap, new RegExp(`全部 ${weapons.length} 把对战主武器`));
  assert.match(
    roadmap,
    new RegExp(`鲑鱼跑 ${salmonWeapons.length} 把武器选择`),
  );
  assert.match(
    roadmap,
    new RegExp(
      `${regularSalmonWeapons.length} 把常规打工武器与 ${grizzcoWeapons.length} 把熊武`,
    ),
  );
  assert.match(
    dataGuide,
    new RegExp(`Ver\\. ${DATA_VERSION} 的 ${weapons.length} 把对战武器名称`),
  );
  assert.match(
    dataGuide,
    new RegExp(`${salmonWeapons.length} 把打工武器的来源参数`),
  );
  assert.match(dataGuide, /splatoon3\.ink\/wiki\/Data-Access/);
  assert.match(dataGuide, /避免高于每小时一次取数/);
  assert.match(dataGuide, /使用数据的产品免费提供/);
  assert.match(
    dataGuide,
    new RegExp(
      `启用 ${salmonWeaponPerformance.length} 把动作边界已经解释清楚的武器`,
    ),
  );
  assert.match(dataGuide, new RegExp(`${salmonTargets.length} 个自由目标`));
  assert.match(dataGuide, new RegExp(`${salmonTargets.length} 组生命值`));
  assert.match(
    releaseChecklist,
    new RegExp(`${salmonWeapons.length} 把鲑鱼跑武器的部分参数`),
  );
  assert.match(
    releaseChecklist,
    new RegExp(`当前 ${salmonWeaponPerformance.length} 把动作模型`),
  );
  assert.match(
    authorization,
    new RegExp(
      `${actionMovementData.counts.weaponsWithStates} 套武器已接入来源完整的动作走速`,
    ),
  );
  assert.match(
    authorization,
    new RegExp(
      `${actionIntensifyData.counts.weaponsWithJumpSpreadEffect} 套可计算行动强化跳跃扩散`,
    ),
  );
  assert.match(
    authorization,
    new RegExp(
      `${specialGaugeData.records.length} 套已固定实际特殊武器必要点数`,
    ),
  );
  assert.match(authorization, new RegExp(`${abilities.length} 个装备能力图标`));
  assert.match(
    dataGuide,
    new RegExp(`文件范围：${abilities.length} 个装备能力图标`),
  );
  assert.match(
    dataGuide,
    new RegExp(
      `页面实际自托管的 ${weaponAssetManifest.counts.total} 张对战武器图片`,
    ),
  );
  assert.match(
    dataGuide,
    new RegExp(
      `${weaponAssetManifest.counts.main} 张对战主武器、${weaponAssetManifest.counts.sub} 张副武器、${weaponAssetManifest.counts.special} 张特殊武器，共 ${weaponAssetManifest.counts.total} 张`,
    ),
  );
  assert.match(
    transition,
    new RegExp(
      `${gapReport.summary.totalFields} 个规范化字段，其中 ${gapReport.summary.verifiedFields} 个已核对、${gapReport.summary.notApplicableFields} 个不适用、${gapReport.summary.pendingFields} 个待验证`,
    ),
  );
});

void test('development handoff stays aligned with the active release', async () => {
  const document = await readFile(
    new URL('../docs/DEVELOPMENT_HANDOFF.md', import.meta.url),
    'utf8',
  );
  assert.match(document, new RegExp(`参数数据集：Ver[.] ${DATA_VERSION}`));
  assert.match(
    document,
    new RegExp(`兼容游戏客户端：Ver[.] ${COMPATIBLE_CLIENT_VERSION}`),
  );
  assert.match(document, new RegExp(`${weapons.length} 把主武器`));
  assert.match(
    document,
    new RegExp(
      `${regularSalmonWeapons.length} 把常规武器与 ${grizzcoWeapons.length} 把熊武`,
    ),
  );
  assert.match(
    document,
    new RegExp(`${salmonWeaponPerformance.length} 把武器已有`),
  );
  assert.match(document, new RegExp(`${abilities.length} 项能力均有明确路由`));
  assert.match(document, new RegExp(UNIVERSAL_PLANNER_MODEL_VERSION));
  assert.match(document, /每把武器“逐武器定位已复核／仅武器族回退”依据/);
  assert.match(document, /pnpm check:release/);
  assert.match(document, /pnpm check:public -- --history/);
  assert.match(document, /minimumReleaseAge: 1440/);
  assert.match(document, /`esbuild`、`sharp` 和 `workerd`/);
  assert.match(document, /固定 40 位提交哈希/);
  assert.match(
    document,
    /只有 CodeQL 工作流允许额外的 `security-events: write`/,
  );
  assert.match(document, /不能代替下述由 CI 固定运行环境给出的发布结果/);
  assert.match(document, /Omitted-field-semantics-audit-v12[.]0[.]0[.]md/);
  assert.match(document, /打工剧本分享代码可作为独立可选复现语境/);
  assert.match(document, /不是原局录像/);
});

void test('roadmap records the reproducible shared gear workflow', async () => {
  const roadmap = await readFile(
    new URL('../docs/ROADMAP.md', import.meta.url),
    'utf8',
  );
  assert.match(roadmap, /可独立复制的版本化规划链接/);
  assert.match(roadmap, /旧版本重算警示、编辑后地址同步/);
  assert.match(roadmap, /不含库存、品牌和真实碎片数量/);
  assert.match(roadmap, /操作 GIF 录制计划/);
  const demoPlan = await readFile(
    new URL('../docs/GIF_DEMO_CAPTURE_PLAN.md', import.meta.url),
    'utf8',
  );
  assert.match(demoPlan, /对战配装实验室/);
  assert.match(demoPlan, /鲑鱼跑实验室/);
  assert.match(demoPlan, /不登录账号/);
  assert.match(demoPlan, /不包含第三方视频、封面或社区作者画面/);
});

void test('omitted-field audit preserves the evidence boundary', async () => {
  const document = await readFile(
    new URL(
      '../docs/verification/Omitted-field-semantics-audit-v12.0.0.md',
      import.meta.url,
    ),
    'utf8',
  );
  assert.match(document, /b669d55e0eef1f1a7f18cb7468c636ed7746c189/);
  assert.match(document, /5724392238bc47cc05ac849128a697e8c1b62a62/);
  assert.match(document, /9 个加特林 `canRecharge`/);
  assert.match(document, /6 个伞 `canLaunchCanopy`/);
  assert.match(document, /不会把缺失值升级成已核对值/);

  const manualQueue = await readFile(
    new URL('../docs/MANUAL_REVIEW_QUEUE.md', import.meta.url),
    'utf8',
  );
  assert.match(manualQueue, /Omitted-field-semantics-audit-v12[.]0[.]0[.]md/);
});

void test('historical source audit points readers to the current dataset', async () => {
  const document = await readFile(
    new URL('../docs/SOURCE_AUDIT_2026-10-19.md', import.meta.url),
    'utf8',
  );
  assert.match(document, /第三方来源审计快照/);
  assert.match(document, /只描述当时状态/);
  assert.match(document, /当前参数数据集为 Ver[.] 12[.]0[.]0/);
  assert.match(document, /b669d55e0eef1f1a7f18cb7468c636ed7746c189/);
  assert.match(document, /14 把动作边界已经解释清楚/);
  assert.match(document, /2026-10-19 固定证据快照/);
});

void test('current evidence routes do not ask contributors to record 11.3.0', async () => {
  const files = [
    'Range-measurement-protocol-v12.0.0.md',
    'Action-cycle-capture-protocol-v12.0.0.md',
    'Capability-observation-protocol-v12.0.0.md',
  ];
  for (const file of files) {
    const document = await readFile(
      new URL(`../docs/verification/${file}`, import.meta.url),
      'utf8',
    );
    assert.match(document, /参数数据集固定为 Ver[.] 12[.]0[.]0/);
    assert.match(document, /实际运行的游戏客户端版本/);
    assert.match(document, /不得|不能/);
  }

  const manualQueue = await readFile(
    new URL('../docs/MANUAL_REVIEW_QUEUE.md', import.meta.url),
    'utf8',
  );
  assert.doesNotMatch(manualQueue, /protocol-v11[.]3[.]0/);
});

void test('privacy notice discloses laboratory local storage and share precedence', async () => {
  const document = await readFile(
    new URL('../docs/PRIVACY.md', import.meta.url),
    'utf8',
  );
  assert.match(document, /通用装备规划另会保存/);
  assert.match(document, /所选 2–5 把武器/);
  assert.match(document, /上次使用的是单套分析还是通用规划/);
  assert.match(document, /分享网址始终优先打开单套分析/);
  assert.match(document, /附加配装分享参数前后的服务端 HTML 完全一致/);
  assert.match(document, /武器、槽位和分析焦点继续只在浏览器中恢复/);
  assert.match(
    document,
    /页面级 `Referrer-Policy` 只允许后续资源请求携带站点来源/,
  );
  assert.match(document, /不携带分享网址的路径与查询参数/);
  assert.match(document, /避开 `\/api\/` 和所有带 `\?` 的分享网址/);
  assert.match(document, /不是访问控制或保密机制/);
  assert.match(document, /敏感信息仍不得放入分享链接/);
  assert.match(document, /查询参数仍会作为请求网址发送给未来托管基础设施/);
  assert.match(document, /是否记录完整查询、保存期限与删除渠道/);
  assert.match(document, /通用规划的旧数据集状态会安全回退/);
  assert.match(document, /规则版本不同或早期未记录规则版本的本机规划/);
  assert.match(document, /另行记录规划规则版本/);
  assert.match(document, /当期与未来常规轮换/);
  assert.match(document, /日程集合会保存在浏览器本地存储中/);
});
