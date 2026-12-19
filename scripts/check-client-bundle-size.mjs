import { gzipSync } from 'node:zlib';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { privateCredentialPatterns } from './private-content-patterns.mjs';

const clientDirectory = join('dist', 'client');
const serverDirectory = join('dist', 'server');
const manifestPath = join('dist', 'client', '.vite', 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

function collectFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? collectFiles(path) : [path];
  });
}

const clientFiles = collectFiles(clientDirectory);
const serverFiles = collectFiles(serverDirectory);
const clientOutputBytes = clientFiles.reduce(
  (total, file) => total + readFileSync(file).byteLength,
  0,
);
const serverOutputBytes = serverFiles.reduce(
  (total, file) => total + readFileSync(file).byteLength,
  0,
);
console.log(
  `部署产物：客户端 ${(clientOutputBytes / 1_000_000).toFixed(1)} MB，服务端 ${(serverOutputBytes / 1_000_000).toFixed(1)} MB。`,
);
if (clientOutputBytes > 7_000_000 || serverOutputBytes > 12_000_000) {
  throw new Error(
    '部署产物超过客户端 7 MB／服务端 12 MB 预算，请检查是否误打包数据库、素材或开发依赖。',
  );
}
const auditableOutputFiles = [...clientFiles, ...serverFiles].filter((file) =>
  /\.(?:css|html|js|json|map|txt|webmanifest)$/.test(file),
);
const privateOutputPatterns = [
  { label: '本机工作区路径', pattern: /CodexWorkspace/i },
  { label: 'Windows 用户目录', pattern: /[A-Z]:[\\/]Users[\\/]/i },
  { label: '本地文件地址', pattern: /file:\/\//i },
  ...privateCredentialPatterns,
];
for (const file of auditableOutputFiles) {
  const content = readFileSync(file, 'utf8');
  const exposed = privateOutputPatterns.find(({ pattern }) =>
    pattern.test(content),
  );
  if (exposed) throw new Error(`浏览器产物泄露${exposed.label}：${file}`);
}
console.log('客户端与服务端文本产物未包含本机路径、访问令牌或私钥正文。');

const publicSourceMaps = clientFiles.filter((file) => file.endsWith('.map'));
if (publicSourceMaps.length) {
  throw new Error(
    `浏览器产物不应发布 source map：${publicSourceMaps.slice(0, 3).join('、')}`,
  );
}
const sourceMapReferences = clientFiles.filter(
  (file) =>
    /\.(?:css|js)$/.test(file) &&
    /sourceMappingURL\s*=/.test(readFileSync(file, 'utf8')),
);
if (sourceMapReferences.length) {
  throw new Error(
    `浏览器产物不应包含 source map 引用：${sourceMapReferences.slice(0, 3).join('、')}`,
  );
}
console.log('浏览器产物未发布 source map 文件或引用。');

const clientScriptFiles = clientFiles.filter((file) => file.endsWith('.js'));
const clientScriptRawBytes = clientScriptFiles.reduce(
  (total, file) => total + readFileSync(file).byteLength,
  0,
);
const clientScriptGzipBytes = clientScriptFiles.reduce(
  (total, file) => total + gzipSync(readFileSync(file)).byteLength,
  0,
);
console.log(
  `浏览器脚本总量：${clientScriptFiles.length} 个文件，${(clientScriptRawBytes / 1000).toFixed(1)} kB，gzip ${(clientScriptGzipBytes / 1000).toFixed(1)} kB。`,
);
if (clientScriptRawBytes > 2_400_000 || clientScriptGzipBytes > 420_000) {
  throw new Error(
    '浏览器脚本总量超过 2.4 MB／gzip 420 kB 预算，请检查按需模块是否累计膨胀或重复打包。',
  );
}

const cssDirectory = join(clientDirectory, '_next', 'static', 'css');
const cssFiles = readdirSync(cssDirectory).filter((file) =>
  file.endsWith('.css'),
);
if (cssFiles.length === 0) throw new Error('生产构建未生成页面样式文件。');
const cssSource = Buffer.concat(
  cssFiles.map((file) => readFileSync(join(cssDirectory, file))),
);
const cssRawBytes = cssSource.byteLength;
const cssGzipBytes = gzipSync(cssSource).byteLength;
console.log(
  `页面样式：${(cssRawBytes / 1000).toFixed(1)} kB，gzip ${(cssGzipBytes / 1000).toFixed(1)} kB。`,
);
if (cssRawBytes > 150_000 || cssGzipBytes > 28_000) {
  throw new Error(
    '页面样式超过 150 kB／gzip 28 kB 预算，请检查是否重复引入样式、重新启用未使用工具类或未拆除遗留规则。',
  );
}

function manifestEntryByName(name) {
  return Object.entries(manifest).find(([, entry]) => entry.name === name);
}

function readManifestFile(entry) {
  return readFileSync(join(clientDirectory, entry.file));
}

const pageChunkEntry = manifestEntryByName('page');
if (!pageChunkEntry) {
  throw new Error('构建清单中未找到首页脚本。');
}

const globalErrorEntry = manifestEntryByName('global-error');
if (!globalErrorEntry) {
  throw new Error('生产构建未生成自定义根布局故障恢复脚本。');
}
const globalErrorSource = readManifestFile(globalErrorEntry[1]).toString(
  'utf8',
);
if (!globalErrorSource.includes('实验室界面未能完整启动')) {
  throw new Error('根布局故障恢复脚本缺少 INKLAB 自定义恢复界面。');
}
console.log(`根布局故障恢复检查通过：${globalErrorEntry[1].file}。`);

const [, pageChunk] = pageChunkEntry;
const source = readManifestFile(pageChunk);
const rawBytes = source.byteLength;
const gzipBytes = gzipSync(source).byteLength;
const rawLimit = 260_000;
const gzipLimit = 50_000;

console.log(
  `首页脚本 ${pageChunk.file}：${(rawBytes / 1000).toFixed(1)} kB，gzip ${(gzipBytes / 1000).toFixed(1)} kB。`,
);

if (rawBytes > rawLimit || gzipBytes > gzipLimit) {
  throw new Error(
    `首页脚本超过预算：原始上限 ${(rawLimit / 1000).toFixed(0)} kB，gzip 上限 ${(gzipLimit / 1000).toFixed(0)} kB。请优先拆分非首屏分区。`,
  );
}

const lazySections = [
  ['comparison-results', '配装差异计算'],
  ['salmon-run-lab', '鲑鱼跑实验室'],
  ['loadout-comparison', '配装对比'],
  ['ability-wiki', '能力百科'],
  ['scheme-library', '玩家方案库'],
  ['motion-lab', '鱿鱼滚行练习器'],
  ['universal-planner', '通用装备规划'],
  ['main-weapon-verification', '主武参数核验状态'],
  ['main-weapon-efficiency-panel', '主武参数分析'],
  ['main-ink-saver-panel', '主武省墨分析'],
  ['sub-ink-saver-panel', '副武省墨分析'],
  ['sub-power-panel', '副武器性能分析'],
  ['ink-recovery-panel', '对战回墨分析'],
  ['quick-super-jump-panel', '超级跳跃时间分析'],
  ['movement-speed-panel', '游速与走速分析'],
  ['action-intensify-panel', '行动强化分析'],
  ['enemy-ink-resistance-panel', '对手墨汁影响分析'],
  ['special-gauge-panel', '特殊武器槽分析'],
  ['special-power-panel', '特殊武器性能分析'],
  ['quick-respawn-panel', '条件复活时间分析'],
  ['sub-resistance-panel', '次要武器影响分析'],
  ['fixed-ability-panel', '固定主能力配装联动'],
  ['loadout-context-analysis', '当前配装上下文分析'],
  ['loadout-summary', '纯文本配装摘要'],
  ['export-loadout-png', '配装图片生成器'],
];

for (const [prefix, label] of lazySections) {
  const chunkEntry = manifestEntryByName(prefix);
  if (!chunkEntry) {
    throw new Error(`${label}未生成独立脚本，按需加载可能已经回退。`);
  }

  console.log(`按需模块检查通过：${chunkEntry[1].file}（${prefix}）。`);
}

const plannerChunkEntry = manifestEntryByName('universal-planner');
const plannerChunkSource = readManifestFile(plannerChunkEntry[1]).toString(
  'utf8',
);
const plannerModelSource = readFileSync(
  join('lib', 'universal-planner.ts'),
  'utf8',
);
const plannerModelVersion = plannerModelSource.match(
  /UNIVERSAL_PLANNER_MODEL_VERSION = '([^']+)'/,
)?.[1];
if (!plannerModelVersion) {
  throw new Error('无法从通用装备规划源码读取当前规则版本。');
}
if (
  !plannerChunkSource.includes(plannerModelVersion) ||
  !plannerChunkSource.includes('实时比较') ||
  !plannerChunkSource.includes('规划规则')
) {
  throw new Error('通用装备规划生产脚本未公开当前规则版本。');
}
console.log(`通用装备规划规则标识检查通过：${plannerModelVersion}。`);

const verificationChunkEntry = manifestEntryByName('main-weapon-verification');
const verificationSource = readManifestFile(verificationChunkEntry[1]);
const verificationRawBytes = verificationSource.byteLength;
const verificationGzipBytes = gzipSync(verificationSource).byteLength;
console.log(
  `主武证据索引：${(verificationRawBytes / 1000).toFixed(1)} kB，gzip ${(verificationGzipBytes / 1000).toFixed(1)} kB。`,
);
if (verificationRawBytes > 70_000 || verificationGzipBytes > 18_000) {
  throw new Error(
    '主武证据索引超过 70 kB／gzip 18 kB 预算，请保留紧凑字段映射，不要把完整维护队列载入页面。',
  );
}

function collectImportedNames(entryKey, visited = new Set()) {
  if (visited.has(entryKey)) return visited;
  visited.add(entryKey);
  const entry = manifest[entryKey];
  for (const importedKey of entry?.imports ?? []) {
    collectImportedNames(importedKey, visited);
  }
  return visited;
}

const pageImportedNames = [...collectImportedNames(pageChunkEntry[0])].map(
  (key) => manifest[key]?.name,
);
if (pageImportedNames.includes('export-loadout-png')) {
  throw new Error('首页重新静态加载了配装图片生成器。');
}
if (pageImportedNames.includes('loadout-summary')) {
  throw new Error('首页重新静态加载了纯文本配装摘要及其完整分析引擎。');
}

const parameterChunkEntry = manifestEntryByName('weapons');
if (!parameterChunkEntry) {
  throw new Error('未找到主武参数数据库脚本，无法执行参数包预算检查。');
}
const [, parameterChunk] = parameterChunkEntry;
const parameterSource = readManifestFile(parameterChunk);
const parameterRawBytes = parameterSource.byteLength;
const parameterGzipBytes = gzipSync(parameterSource).byteLength;
console.log(
  `主武参数数据库：${(parameterRawBytes / 1000).toFixed(1)} kB，gzip ${(parameterGzipBytes / 1000).toFixed(1)} kB。`,
);
if (parameterRawBytes > 900_000 || parameterGzipBytes > 35_000) {
  throw new Error('主武参数数据库超过独立包预算，请检查是否误并入其他数据。');
}

for (const [featureName, label] of [
  ['salmon-run-lab', '鲑鱼跑实验室'],
  ['loadout-comparison', '配装对比'],
  ['ability-wiki', '能力百科'],
  ['scheme-library', '玩家方案库'],
  ['motion-lab', '操作实验'],
  ['universal-planner', '通用装备规划'],
]) {
  const featureEntry = manifestEntryByName(featureName);
  if (!featureEntry) throw new Error(`${label}缺少构建清单记录。`);
  const importedNames = [...collectImportedNames(featureEntry[0])].map(
    (key) => manifest[key]?.name,
  );
  if (importedNames.includes('weapons')) {
    throw new Error(`${label}误加载完整主武参数数据库。`);
  }
  console.log(`${label}未加载完整主武参数数据库。`);
}

const salmonLabEntry = manifestEntryByName('salmon-run-lab');
if (!salmonLabEntry) throw new Error('鲑鱼跑实验室缺少构建清单记录。');
const salmonLabSources = [...collectImportedNames(salmonLabEntry[0])]
  .map((key) => manifest[key])
  .filter(Boolean)
  .map((entry) => readManifestFile(entry).toString('utf8'))
  .join('\n');
for (const forbiddenMarker of [
  'unresolvedParameterKeys',
  'damageFalloffStartFrames',
  'postDodgeSpreadDegrees',
]) {
  if (salmonLabSources.includes(forbiddenMarker)) {
    throw new Error(
      `鲑鱼跑实验室误加载完整打工参数记录：${forbiddenMarker}。请把用户可见摘要与维护审计拆分。`,
    );
  }
}
console.log('鲑鱼跑实验室未加载完整打工参数记录。');
