import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { readAuditableTrackedContent } from './auditable-tracked-content.mjs';
import { privateCredentialPatterns } from './private-content-patterns.mjs';
import {
  getHistoryFileNames,
  findHistoryPatternMatches,
  getHistoryCommitMessages,
} from './git-history-scan.mjs';

const includeHistory = process.argv.includes('--history');

function git(...args) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  });
}

const forbiddenNames = [
  /(^|\/|\\)\.env(?:\.|$)/i,
  /(^|\/|\\)\.dev\.vars(?:\.|$)/i,
  /(^|\/|\\)(?:handoff|decisions)[^/\\]*\.md$/i,
  /(^|\/|\\)(?:id_rsa|credentials|secrets?|tokens?)(?:\.|$)/i,
  /\.(?:pem|key|p12|pfx)$/i,
  /(^|\/|\\)codex-clipboard-[^/\\]+\.(?:png|jpe?g|webp)$/i,
];

const privateContentPatterns = [
  {
    label: '本机绝对路径',
    pattern:
      /(?:[A-Z]:[\\/](?:Users|CodexWorkspace|inklab|temp)(?:[\\/]|\b)|\/(?:Users|home)\/[^/\s]+\/)/i,
  },
  ...privateCredentialPatterns,
];

function scanNames(entries, scope) {
  return entries.flatMap((entry) =>
    forbiddenNames.some((pattern) => pattern.test(entry))
      ? [`${scope}: ${entry}`]
      : [],
  );
}

function scanPortableNameCollisions(entries, scope) {
  const grouped = Map.groupBy(entries, (entry) =>
    entry.replaceAll('\\', '/').normalize('NFC').toLocaleLowerCase('en-US'),
  );
  return [...grouped.values()].flatMap((files) =>
    new Set(files).size > 1
      ? [`${scope}: 跨平台文件名冲突（${files.join('、')}）`]
      : [],
  );
}

function scanContent(file, content, scope) {
  if (content.includes('\0')) return [];
  return privateContentPatterns.flatMap(({ label, pattern }) =>
    pattern.test(content) ? [`${scope}: ${file}（${label}）`] : [],
  );
}

function scanLocalMarkdownLinks(file, content) {
  if (!file.toLowerCase().endsWith('.md')) return [];
  const failures = [];
  const links = content.matchAll(
    /!?\[[^\]]*\]\((?:<([^>]+)>|([^)\s]+))(?:\s+"[^"]*")?\)/g,
  );
  for (const [, angleTarget, plainTarget] of links) {
    const rawTarget = angleTarget ?? plainTarget;
    if (/^http:\/\//i.test(rawTarget) || rawTarget.startsWith('//')) {
      failures.push(
        `当前文档: ${file}（外部链接必须使用 HTTPS：${rawTarget}）`,
      );
      continue;
    }
    if (
      !rawTarget ||
      rawTarget.startsWith('#') ||
      rawTarget.startsWith('/') ||
      rawTarget.startsWith('//') ||
      /^[a-z][a-z\d+.-]*:/i.test(rawTarget)
    )
      continue;
    const path = rawTarget.split(/[?#]/, 1)[0];
    if (!path) continue;
    let decodedPath;
    try {
      decodedPath = decodeURIComponent(path);
    } catch {
      failures.push(`当前文档: ${file}（链接编码无效：${rawTarget}）`);
      continue;
    }
    const resolvedTarget = resolve(dirname(file), decodedPath);
    const repositoryTarget = relative(process.cwd(), resolvedTarget);
    if (
      repositoryTarget === '..' ||
      repositoryTarget.startsWith(`..${sep}`) ||
      isAbsolute(repositoryTarget)
    ) {
      failures.push(`当前文档: ${file}（本地链接越出仓库：${rawTarget}）`);
      continue;
    }
    if (!existsSync(resolvedTarget)) {
      failures.push(`当前文档: ${file}（本地链接不存在：${rawTarget}）`);
    }
  }
  return failures;
}

function scanSvgSafety(file, content) {
  if (!file.toLowerCase().endsWith('.svg')) return [];
  const unsafePattern =
    /<(?:script|foreignObject)\b|\bon[a-z]+\s*=|\b(?:href|xlink:href)\s*=\s*["']\s*(?:https?:|\/\/|data:)/i;
  return unsafePattern.test(content)
    ? [`当前 SVG: ${file}（包含脚本、事件、外部或嵌入式内容）`]
    : [];
}

const calendarDateFields = new Set([
  'checkedAt',
  'generatedAt',
  'importedAt',
  'resolvedAt',
  'updatedAt',
]);

function isIsoCalendarDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function scanJsonCalendarDates(file, content) {
  if (!file.startsWith('database/') || !file.endsWith('.json')) return [];
  let document;
  try {
    document = JSON.parse(content);
  } catch {
    return [`当前数据库: ${file}（JSON 无法解析）`];
  }
  const failures = [];
  const inspect = (value, path) => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => inspect(item, `${path}[${index}]`));
      return;
    }
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      const childPath = path ? `${path}.${key}` : key;
      if (
        calendarDateFields.has(key) &&
        (typeof child !== 'string' || !isIsoCalendarDate(child))
      )
        failures.push(
          `当前数据库: ${file}（${childPath} 不是有效的 YYYY-MM-DD 日期）`,
        );
      inspect(child, childPath);
    }
  };
  inspect(document, '');
  return failures;
}

const trackedFiles = git('ls-files', '-z').split('\0').filter(Boolean);
const failures = scanNames(trackedFiles, '当前文件名');
failures.push(...scanPortableNameCollisions(trackedFiles, '当前索引'));
const trackedIndexEntries = git('ls-files', '-s', '-z')
  .split('\0')
  .filter(Boolean);
for (const entry of trackedIndexEntries) {
  const match = /^(\d{6}) [0-9a-f]+ \d+\t([\s\S]+)$/.exec(entry);
  if (!match) {
    failures.push(`当前索引: 无法解析 Git 条目：${entry}`);
    continue;
  }
  const [, mode, file] = match;
  if (mode === '120000') {
    failures.push(
      `当前索引: ${file}（不允许跟踪符号链接，避免公开检查读取工作区外文件）`,
    );
  } else if (mode === '160000') {
    failures.push(
      `当前索引: ${file}（不允许未纳入当前来源与许可证审计的 Git 子模块）`,
    );
  }
}

const packageMetadata = JSON.parse(readFileSync('package.json', 'utf8'));
const hostingConfig = JSON.parse(readFileSync('.openai/hosting.json', 'utf8'));
if (hostingConfig.d1 !== null || hostingConfig.r2 !== null) {
  failures.push(
    '当前配置: 只读 Public Alpha 不应在部署确认前绑定 D1 或 R2 存储',
  );
}
const packageMetadataRequirements = [
  ['name', packageMetadata.name, 'inklab'],
  [
    'description',
    packageMetadata.description,
    'Splatoon 3 对战配装与鲑鱼跑研究工具',
  ],
  ['license', packageMetadata.license, 'AGPL-3.0-only'],
  [
    'repository.url',
    packageMetadata.repository?.url,
    'https://github.com/wezoItachi/inklab.git',
  ],
  [
    'homepage',
    packageMetadata.homepage,
    'https://github.com/wezoItachi/inklab#readme',
  ],
  [
    'bugs.url',
    packageMetadata.bugs?.url,
    'https://github.com/wezoItachi/inklab/issues',
  ],
];
for (const [field, actual, expected] of packageMetadataRequirements) {
  if (actual !== expected)
    failures.push(`当前配置: package.json 的 ${field} 必须保持为 ${expected}`);
}
if (packageMetadata.private !== true) {
  failures.push(
    '当前配置: package.json 必须保留 private=true，避免误发布为 npm 包',
  );
}
if (
  !packageMetadata.scripts?.['check:release']?.includes('pnpm check:licenses')
) {
  failures.push('当前配置: 完整发布门禁必须保留生产依赖许可证清单核对');
}
const maintainedFormatCommand =
  'oxfmt --check app components lib scripts database/schema.ts .github package.json tsconfig.json .oxfmtrc.json .oxlintrc.json pnpm-workspace.yaml next.config.ts vite.config.ts';
const maintainedFormatWriteCommand = maintainedFormatCommand.replace(
  ' --check',
  '',
);
if (packageMetadata.scripts?.['format'] !== maintainedFormatWriteCommand) {
  failures.push('当前配置: 自动格式化不得默认重排生成数据库或历史文档');
}
if (packageMetadata.scripts?.['check:format'] !== maintainedFormatCommand) {
  failures.push(
    '当前配置: 格式门禁必须覆盖手写源码、数据库结构、仓库自动化与项目配置',
  );
}
if (
  !packageMetadata.scripts?.['check']?.includes('pnpm check:format') ||
  !packageMetadata.scripts?.['check:release']?.includes('pnpm check:format')
) {
  failures.push('当前配置: 日常与完整发布门禁必须保留手写源码格式核对');
}

for (const [group, dependencies] of Object.entries({
  dependencies: packageMetadata.dependencies,
  devDependencies: packageMetadata.devDependencies,
})) {
  for (const [name, version] of Object.entries(dependencies ?? {})) {
    if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
      failures.push(
        `当前配置: package.json ${group}.${name} 必须使用精确版本，当前为 ${version}`,
      );
    }
  }
}

const projectNodeVersion = readFileSync('.node-version', 'utf8').trim();
const npmConfig = readFileSync('.npmrc', 'utf8');
const pnpmWorkspaceConfig = readFileSync('pnpm-workspace.yaml', 'utf8');
if (
  projectNodeVersion !== '22.13.0' ||
  packageMetadata.engines?.node !== '>=22.13.0' ||
  packageMetadata.packageManager !== 'pnpm@11.29.0' ||
  !packageMetadata.devDependencies?.['@types/node']?.startsWith('22.')
) {
  failures.push(
    '当前配置: .node-version、package.json engines、@types/node 与 packageManager 必须保持 Node 22.13.0 最低线和 pnpm 11.29.0',
  );
}
if (!/^store-dir=\.\.\/\.pnpm-store$/m.test(npmConfig)) {
  failures.push(
    '当前配置: pnpm store 必须继续固定在工作区 .pnpm-store，不得回退到磁盘根目录',
  );
}
const weakenedPnpmPolicies = [
  /^\s*minimumReleaseAge:\s*0\s*$/m,
  /^\s*blockExoticSubdeps:\s*false\s*$/m,
  /^\s*strictDepBuilds:\s*false\s*$/m,
  /^\s*dangerouslyAllowAllBuilds:\s*true\s*$/m,
];
if (weakenedPnpmPolicies.some((pattern) => pattern.test(pnpmWorkspaceConfig))) {
  failures.push(
    '当前配置: 不得关闭 pnpm 11 的最小发布年龄、特殊依赖或构建脚本默认保护',
  );
}
if (!/^minimumReleaseAge:\s*1440\s*$/m.test(pnpmWorkspaceConfig)) {
  failures.push(
    '当前配置: pnpm 最小发布时间必须显式保持为 1440 分钟，不能依赖工具默认值',
  );
}
const allowedBuildScripts = pnpmWorkspaceConfig
  .match(/^allowBuilds:\r?\n((?: {2}[^\r\n]+\r?\n?)+)/m)?.[1]
  ?.split(/\r?\n/)
  .filter(Boolean)
  .map((line) => line.match(/^ {2}([^:]+):\s*true\s*$/)?.[1]);
if (
  !allowedBuildScripts ||
  allowedBuildScripts.some((name) => !name) ||
  allowedBuildScripts.sort().join(',') !== 'esbuild,sharp,workerd'
) {
  failures.push(
    '当前配置: 依赖安装脚本只允许已复核的 esbuild、sharp 与 workerd',
  );
}
if (!/^\s{2}ws:\s+8\.23\.0\s*$/m.test(pnpmWorkspaceConfig)) {
  failures.push(
    '当前配置: Cloudflare／Miniflare 的 ws 传递依赖必须继续锁定到已修复的 8.23.0 或经审计的新版本',
  );
}
if (!/^\s{2}terser:\s+5\.51\.3\s*$/m.test(pnpmWorkspaceConfig)) {
  failures.push(
    '当前配置: 生产构建链的 terser 传递依赖必须继续锁定到已修复的 5.51.3 或经审计的新版本',
  );
}

const robotsPolicy = readFileSync('public/robots.txt', 'utf8');
if (
  !robotsPolicy.includes('User-agent: *') ||
  !robotsPolicy.includes('Allow: /') ||
  !robotsPolicy.includes('Disallow: /api/') ||
  !robotsPolicy.includes('Disallow: /*?*')
) {
  failures.push(
    '当前配置: robots.txt 必须允许公开页面，并排除 /api/ 机器接口与包含分享状态的查询网址',
  );
}

const qualityWorkflow = readFileSync('.github/workflows/quality.yml', 'utf8');
if (
  !/node-version:\s*22\b/.test(qualityWorkflow) ||
  !/version:\s*11\.29\.0\b/.test(qualityWorkflow)
) {
  failures.push('当前配置: Quality 工作流必须继续使用 Node 22 与 pnpm 11.29.0');
}
if (!/run:\s*pnpm check:licenses\b/.test(qualityWorkflow)) {
  failures.push('当前配置: Quality 工作流必须核对生产依赖许可证清单');
}
if (!/run:\s*pnpm check:format\b/.test(qualityWorkflow)) {
  failures.push('当前配置: Quality 工作流必须核对手写源码格式');
}
if (!/run:\s*git diff --exit-code\b/.test(qualityWorkflow)) {
  failures.push(
    '当前配置: Quality 工作流必须确认完整检查没有改写受版本控制文件',
  );
}
if (
  !/git diff --check "origin\/\$BASE_REF\.\.\.\$HEAD_SHA"/.test(
    qualityWorkflow,
  ) ||
  !/git diff --check "\$BEFORE_SHA\.\.\$HEAD_SHA"/.test(qualityWorkflow)
) {
  failures.push(
    '当前配置: Quality 空白错误检查必须覆盖 PR 或 push 的实际提交范围，不能只检查干净工作树',
  );
}

const dependabotConfig = readFileSync('.github/dependabot.yml', 'utf8');
const dependabotGroupsBlock = dependabotConfig.match(
  /^    groups:\r?\n([\s\S]*?)(?=^    \S|(?![\s\S]))/m,
)?.[1];
for (const group of [
  ['production-minor-and-patch', 'production'],
  ['development-minor-and-patch', 'development'],
]) {
  const [name, dependencyType] = group;
  const rule = new RegExp(
    `^      ${name}:\\r?\\n        dependency-type: ${dependencyType}\\r?\\n        update-types:\\r?\\n          - minor\\r?\\n          - patch$`,
    'm',
  );
  if (!dependabotGroupsBlock || !rule.test(dependabotGroupsBlock)) {
    failures.push(
      `当前配置: Dependabot 必须在 groups 下保留 ${dependencyType} 次版本／补丁分组，避免低风险更新占满 PR 队列`,
    );
  }
}
for (const dependency of ['@types/node', 'typescript']) {
  const escapedDependency = dependency.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const majorIgnore = new RegExp(
    `ignore:[\\s\\S]*?dependency-name:\\s*["']?${escapedDependency}["']?[\\s\\S]*?update-types:[\\s\\S]*?- version-update:semver-major`,
  );
  if (!majorIgnore.test(dependabotConfig)) {
    failures.push(
      `当前配置: Dependabot 必须忽略 ${dependency} 的跨主版本更新，运行时与类型基线升级需要独立评审`,
    );
  }
}
for (const [dependency, version] of [
  ['lucide-react', '1.84.0'],
  ['oxlint', '1.96.0'],
]) {
  const exactIgnore = new RegExp(
    `dependency-name:\\s*["']?${dependency}["']?[\\s\\S]*?versions:\\s*\\r?\\n\\s*-\\s*["']${version.replace(/\\./g, '\\\\.')}["']`,
  );
  if (!exactIgnore.test(dependabotConfig)) {
    failures.push(
      `当前配置: Dependabot 必须精确隔离已复现不兼容的 ${dependency} ${version}，且不能隐藏所有后续版本`,
    );
  }
}

for (const workflowFile of [
  '.github/workflows/quality.yml',
  '.github/workflows/codeql.yml',
]) {
  const workflow = readFileSync(workflowFile, 'utf8');
  for (const match of workflow.matchAll(/^\s*uses:\s*([^\s#]+)/gm)) {
    if (!/@[0-9a-f]{40}$/.test(match[1])) {
      failures.push(
        `当前配置: ${workflowFile} 的第三方 Action 必须锁定到完整提交 SHA：${match[1]}`,
      );
    }
  }
}

const issueTemplateRequirements = [
  {
    file: '.github/ISSUE_TEMPLATE/bug-report.yml',
    requiredText: ['label: 页面显示的版本信息', 'GAME CLIENT 与 DATASET'],
  },
  {
    file: '.github/ISSUE_TEMPLATE/data-report.yml',
    requiredText: [
      'label: 实测游戏客户端版本',
      'label: INKLAB 参数数据集版本',
      'id: dataset_version',
      'id: target',
      '不要用本站参数版本代替',
      '密码、令牌、个人数据或未修复漏洞的完整利用步骤',
    ],
  },
  {
    file: '.github/ISSUE_TEMPLATE/feature-request.yml',
    requiredText: [
      '配装分析、能力资料、鲑鱼跑实验或操作练习',
      '密码、令牌、个人数据、未公开素材或未修复漏洞的完整利用步骤',
    ],
  },
  {
    file: '.github/ISSUE_TEMPLATE/evidence-report.yml',
    requiredText: [
      'label: 实测游戏客户端版本',
      'label: INKLAB 参数数据集版本',
      'id: dataset_version',
      'label: INKLAB 评价规则版本（仅配置评价证据）',
      'id: assessment_model_version',
      'label: 证据类型',
      'id: evidence_type',
      'id: target',
      'id: conditions',
      'id: salmon_scenario_code',
      'label: 打工剧本分享代码（仅鲑鱼跑，可选）',
      '打工剧本分享代码请使用下方独立可选字段',
      '不要在这里重复填写',
      'label: 操作与计时方法',
      'label: 原始录像、截图或逐帧记录',
      'label: 重复次数与逐次结果',
      '仍未排除的变量',
      '打工剧本分享代码',
      '不是原局录像',
      '密码、令牌、个人数据或未修复漏洞的完整利用步骤',
    ],
  },
];
for (const requirement of issueTemplateRequirements) {
  const content = readFileSync(requirement.file, 'utf8');
  if (requirement.requiredText.some((text) => !content.includes(text))) {
    failures.push(
      `当前配置: ${requirement.file} 必须继续保留其版本、安全与证据边界`,
    );
  }
}

const salmonEvidenceRoute = readFileSync('lib/salmon-evidence.ts', 'utf8');
const salmonEvidenceView = readFileSync(
  'components/salmon-run-lab.tsx',
  'utf8',
);
for (const marker of [
  'Salmon-pressure-v12.0.0.md',
  'template=evidence-report.yml',
  'dataset_version=',
  'assessment_model_version=',
  'evidence_type=',
  '鲑鱼跑回墨、墨锁或持续输出',
  '鲑鱼跑地图、潮位、路线或特殊事件策略',
  'Salmon-special-event-assessment-v12.0.0.md',
  '危险度 / EVP 层级',
  '手动四武器，该期含随机武器',
]) {
  if (!salmonEvidenceRoute.includes(marker)) {
    failures.push(`当前配置: 鲑鱼跑证据路由缺少 ${marker}`);
  }
}
for (const marker of [
  'salmonPressureProtocolUrl',
  'salmonPressureEvidenceSubmissionUrl',
  'salmonEventAssessmentProtocolUrl',
  'salmonEventEvidenceSubmissionUrl',
  '查看验证边界',
  '提交实机证据',
  '查看评价协议',
  '提交场景／路线证据',
  '游戏内打工剧本分享代码',
  '不是原局录像',
  '查看四武器职责线索',
  '开工前确认',
  '复制实验摘要',
  '逐武器草案',
  '武器族默认',
  '不映射胜率或其他工具分数',
]) {
  if (!salmonEvidenceView.includes(marker)) {
    failures.push(`当前页面: 鲑鱼跑压力实验缺少 ${marker}`);
  }
}

const issueTemplateConfig = readFileSync(
  '.github/ISSUE_TEMPLATE/config.yml',
  'utf8',
);
if (
  !issueTemplateConfig.includes('blank_issues_enabled: false') ||
  !issueTemplateConfig.includes(
    'https://github.com/wezoItachi/inklab/security/advisories/new',
  )
) {
  failures.push(
    '当前配置: Issue 入口必须关闭空白表单并保留 GitHub 私密漏洞报告链接',
  );
}

const contributionGuide = readFileSync('CONTRIBUTING.md', 'utf8');
if (
  !contributionGuide.includes('GAME CLIENT／DATASET') ||
  !contributionGuide.includes('docs/DEVELOPMENT_HANDOFF.md') ||
  /显示的 CLIENT／DATASET/.test(contributionGuide)
) {
  failures.push(
    '当前文档: CONTRIBUTING.md 必须区分游戏客户端与数据集版本，并链接开发交接入口',
  );
}

const securityGuide = readFileSync('SECURITY.md', 'utf8');
if (
  !securityGuide.includes(
    'https://github.com/wezoItachi/inklab/security/advisories/new',
  ) ||
  !securityGuide.includes('POST／PUT／PATCH／DELETE 全部返回 405') ||
  !securityGuide.includes('OPTIONS 不向跨站来源开放读取')
) {
  failures.push(
    '当前文档: SECURITY.md 必须保留 GitHub 私密漏洞报告入口与只读 API 方法边界',
  );
}

const projectNpmrc = readFileSync('.npmrc', 'utf8');
if (!/^store-dir=\.\.\/\.pnpm-store$/m.test(projectNpmrc)) {
  failures.push(
    '当前配置: .npmrc 必须把 pnpm store 固定在工作区 .pnpm-store，避免回退到磁盘根目录',
  );
}

const viteConfig = readFileSync('vite.config.ts', 'utf8');
const developmentStarter = readFileSync(
  'scripts/start-development.mjs',
  'utf8',
);
const productionStarter = readFileSync('scripts/start-production.mjs', 'utf8');
const weaponImageImporter = readFileSync(
  'scripts/import-leanny-weapon-images.mjs',
  'utf8',
);
const filePromotionTransaction = readFileSync(
  'scripts/file-promotion-transaction.mjs',
  'utf8',
);
const boundedResponseReader = readFileSync(
  'scripts/bounded-response.mjs',
  'utf8',
);
const pngValidator = readFileSync('scripts/png-validation.mjs', 'utf8');
const localToolStateRequirements = [
  {
    file: 'vite.config.ts',
    content: viteConfig,
    patterns: [
      /WRANGLER_LOG_PATH'\] \?\?= '\.wrangler\/logs'/,
      /MINIFLARE_REGISTRY_PATH'\] \?\?= '\.wrangler\/registry'/,
    ],
  },
  {
    file: 'scripts/start-development.mjs',
    content: developmentStarter,
    patterns: [
      /MINIFLARE_REGISTRY_PATH: resolve\(root, '\.wrangler\/registry'\)/,
      /WRANGLER_LOG_PATH: resolve\(root, '\.wrangler\/logs'\)/,
      /XDG_CONFIG_HOME: resolve\(root, '\.wrangler\/config'\)/,
      /resolve\(root, 'node_modules\/vite\/bin\/vite\.js'\)/,
      /'taskkill',[\s\S]*?'\/T',[\s\S]*?'\/F'/,
      /chunk\.includes\(3\)/,
    ],
  },
  {
    file: 'scripts/start-production.mjs',
    content: productionStarter,
    patterns: [
      /MINIFLARE_REGISTRY_PATH: resolve\(root, '\.wrangler\/registry'\)/,
      /WRANGLER_LOG_PATH: resolve\(root, '\.wrangler\/logs'\)/,
      /XDG_CONFIG_HOME: resolve\(root, '\.wrangler\/config'\)/,
      /const persistence = resolve\(root, '\.wrangler\/state'\)/,
      /'--persist-to',\s*persistence/,
      /'taskkill',[\s\S]*?'\/T',[\s\S]*?'\/F'/,
    ],
  },
];

if (packageMetadata.scripts?.dev !== 'node scripts/start-development.mjs') {
  failures.push(
    '当前配置: pnpm dev 必须经过项目内开发启动器，避免工具状态写入工作区外',
  );
}
if (packageMetadata.scripts?.start !== 'node scripts/start-production.mjs') {
  failures.push(
    '当前配置: pnpm start 必须经过项目内生产启动器，避免本地状态进入部署目录',
  );
}

for (const requirement of localToolStateRequirements) {
  if (
    requirement.patterns.some((pattern) => !pattern.test(requirement.content))
  ) {
    failures.push(
      `当前配置: ${requirement.file} 必须把 Wrangler、Miniflare 与 XDG 状态限制在项目 .wrangler 目录`,
    );
  }
}

for (const pattern of [
  /AbortSignal\.timeout\(assetTimeoutMs\)/,
  /redirect: 'error'/,
  /response\.status !== 200/,
  /\^image\\\/png\(\?:\\s\*;\|\$\)\/i/,
  /declaredSize > maxAssetBytes/,
  /readBoundedResponseBytes\([\s\S]*?maxAssetBytes/,
  /validatePngAsset\(bytes\)/,
  /\^\[a-z0-9\]\+\(\?:\[\.-\]\[a-z0-9\]\+\)\*\$/,
  /\^\[A-Za-z0-9_\]\+\$/,
]) {
  if (!pattern.test(weaponImageImporter)) {
    failures.push(
      '当前脚本: 武器图片导入器必须保留超时、重定向、体积、PNG 校验与安全资源标识边界',
    );
    break;
  }
}

for (const pattern of [
  /size \+= value\.byteLength/,
  /if \(size > maxBytes\)/,
  /chunks\.push\(Buffer\.from\(value\)\)/,
  /await reader\.cancel\(\)/,
]) {
  if (!pattern.test(boundedResponseReader)) {
    failures.push(
      '当前脚本: 外部二进制响应必须边读边限制真实字节数，并在超限或读取失败时取消响应流',
    );
    break;
  }
}

for (const pattern of [
  /bytesEqualAt\(bytes, pngSignature, 0\)/,
  /view\.getUint32\(8\) !== 13/,
  /width > maxDimension/,
  /height > maxDimension/,
  /width \* height > maxPixels/,
  /bytesEqualAt\(bytes, idatType, typeOffset\)/,
  /bytesEqualAt\(bytes, iendType, typeOffset\)/,
  /rejectedMetadataChunkTypes\.has\(chunkType\)/,
  /chunkEnd !== bytes\.byteLength/,
  /calculatePngCrc\(bytes, typeOffset, dataEnd\)/,
]) {
  if (!pattern.test(pngValidator)) {
    failures.push(
      '当前脚本: PNG 校验器必须保留签名、IHDR、单边尺寸与总像素边界',
    );
    break;
  }
}

for (const pattern of [
  /mkdtemp\(path\.join\(workRoot, 'weapon-assets-'\)\)/,
  /Promise\.allSettled\(/,
  /promotionInputs = \[[\s\S]*?imported\.map\([\s\S]*?stagedManifestPath/,
  /prepareFilePromotion\(/,
  /commitFilePromotions\(promotionPlans\)/,
  /discardFilePromotions\(promotionPlans\)/,
  /finally \{[\s\S]*?rm\(stageRoot, \{ recursive: true, force: true \}\)/,
]) {
  if (!pattern.test(weaponImageImporter)) {
    failures.push(
      '当前脚本: 武器图片导入器必须先完整暂存与校验，再替换公开素材和来源清单，并清理临时目录',
    );
    break;
  }
}

for (const pattern of [
  /File promotion destinations must be unique/,
  /copyFile\(destination, backupPath\)/,
  /rename\(plan\.temporaryDestination, plan\.destination\)/,
  /if \(!plan\.existed\)/,
  /copyFile\(plan\.backupPath, rollbackTemporaryPath\)/,
  /rollback was incomplete/,
  /discardFilePromotions\(plans\)/,
]) {
  if (!pattern.test(filePromotionTransaction)) {
    failures.push(
      '当前脚本: 文件发布事务必须在替换失败时恢复旧文件、移除新文件并清理临时文件',
    );
    break;
  }
}

for (const file of trackedFiles) {
  try {
    const content = readAuditableTrackedContent(file);
    if (content === null) continue;
    failures.push(...scanContent(file, content, '当前内容'));
    failures.push(...scanLocalMarkdownLinks(file, content));
    failures.push(...scanSvgSafety(file, content));
    failures.push(...scanJsonCalendarDates(file, content));
  } catch (error) {
    failures.push(
      `当前内容: ${file}（${error instanceof Error ? error.message : '无法读取'}）`,
    );
  }
}

if (includeHistory) {
  for (const { revision, message } of getHistoryCommitMessages()) {
    failures.push(
      ...scanContent(
        '提交说明',
        message,
        `历史提交信息 ${revision.slice(0, 12)}`,
      ),
    );
  }

  const historicalEntries = getHistoryFileNames();
  failures.push(...scanNames(historicalEntries, '历史文件名'));

  const historicalPattern = [
    '([A-Z]:[\\\\/](Users|CodexWorkspace|inklab|temp)([\\\\/]|$)|/(Users|home)/[^/[:space:]]+/)',
    '-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----',
    '(github_pat_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|npm_[A-Za-z0-9]{30,}|glpat-[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|sk-[A-Za-z0-9_-]{20,})',
    '(postgres(ql)?|mysql|mongodb(\\+srv)?):\\/\\/[^:/[:space:]]+:[^@/[:space:]]+@',
    '(^|[[:space:]])(_authToken|//[^[:space:]=]+:_authToken)[[:space:]]*=[[:space:]]*[^$<{[:space:]#][^[:space:]#]{7,}',
    '(^|[[:space:]])aws_secret_access_key[[:space:]]*=[[:space:]]*[A-Za-z0-9/+=]{30,}',
    'Authorization[[:space:]]*:[[:space:]]*Bearer[[:space:]]+[A-Za-z0-9._~+/=-]{20,}',
  ].join('|');
  for (const { revision, file } of findHistoryPatternMatches({
    pattern: historicalPattern,
  })) {
    let details = [];
    try {
      details = scanContent(
        file,
        git('show', `${revision}:${file}`),
        '历史内容',
      );
    } catch {
      // A removal commit still proves the sensitive text existed in a
      // reachable parent; the matching patch remains a release failure.
    }
    failures.push(
      ...(details.length
        ? details
        : [`历史补丁: ${revision}:${file}（敏感模式）`]),
    );
  }
}

const uniqueFailures = [...new Set(failures)];
if (uniqueFailures.length > 0) {
  console.error('公开内容检查未通过：');
  for (const failure of uniqueFailures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    includeHistory
      ? '当前文件、仓库内文档链接与全部可达 Git 历史通过公开内容检查。'
      : '当前跟踪文件与仓库内文档链接通过公开内容检查。',
  );
}
