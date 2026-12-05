import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { dirname, extname, join, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const databaseManifest = JSON.parse(
  readFileSync(join(root, 'database', 'manifest.json'), 'utf8'),
);
const abilityAssetManifest = JSON.parse(
  readFileSync(
    join(root, 'database', databaseManifest.records.abilityImageAssets),
    'utf8',
  ),
);
const weaponAssetManifest = JSON.parse(
  readFileSync(
    join(
      root,
      'database',
      `weapon-image-assets.v${databaseManifest.gameVersion}.json`,
    ),
    'utf8',
  ),
);
const sourceIndex = JSON.parse(
  readFileSync(
    join(root, 'database', databaseManifest.records.sources),
    'utf8',
  ),
);
const expectedRobotsPolicy = readFileSync(
  join(root, 'public', 'robots.txt'),
  'utf8',
)
  .replaceAll('\r\n', '\n')
  .trim();
const leannySource = sourceIndex.sources?.find(
  (source) => source.id === 'leanny-splat3',
);
const leannyParameterPath = leannySource?.upstreamPaths?.find((path) =>
  path.startsWith('data/parameter/'),
);
if (!leannySource?.sourceCommit || !leannyParameterPath) {
  throw new Error('数据库来源索引缺少 Leanny 参数提交或路径。');
}
const leannyParameterDirectory = leannyParameterPath.slice(
  0,
  leannyParameterPath.lastIndexOf('/') + 1,
);
const leannyParameterUrlMarker = `github.com/Leanny/splat3/blob/${leannySource.sourceCommit}/${leannyParameterDirectory}`;
const port = await new Promise((resolvePort, rejectPort) => {
  const server = createServer();
  server.once('error', rejectPort);
  server.listen(0, '127.0.0.1', () => {
    const address = server.address();
    if (!address || typeof address === 'string') {
      server.close();
      rejectPort(new Error('无法分配生产预览端口'));
      return;
    }
    server.close((error) =>
      error ? rejectPort(error) : resolvePort(address.port),
    );
  });
});
const origin = `http://127.0.0.1:${port}`;
const expectedHeaders = {
  'content-security-policy':
    "default-src 'self'; base-uri 'self'; connect-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; frame-src 'none'; img-src 'self' data: blob:; manifest-src 'self'; object-src 'none'; script-src 'self' 'unsafe-inline'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:",
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  'permissions-policy':
    'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'x-permitted-cross-domain-policies': 'none',
};
const forbiddenFontHosts = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const MUTATION_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];
// The full release gate performs CPU-heavy coverage and bundling immediately
// before this preview. Keep mutation probes bounded, but leave enough room for
// a cold Windows worker to return the framework-generated 405 response.
const READ_ONLY_PROBE_TIMEOUT_MS = 10_000;

async function assertPortReleased(retries = 20) {
  for (let attempt = 0; attempt < retries; attempt += 1) {
    const released = await new Promise((resolveReleased) => {
      const server = createServer();
      server.once('error', () => resolveReleased(false));
      server.listen(port, '127.0.0.1', () =>
        server.close(() => resolveReleased(true)),
      );
    });
    if (released) return;
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 100));
  }
  throw new Error(`生产预览退出后仍占用测试端口 ${port}。`);
}

function assertNoThirdPartyEmbeddedResources(html) {
  for (const tagMatch of html.matchAll(
    /<(script|img|link|iframe|source|video|audio)\b[^>]*>/gi,
  )) {
    const tag = tagMatch[0];
    for (const attributeMatch of tag.matchAll(
      /\b(?:src|srcset|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
    )) {
      const value = (
        attributeMatch[1] ??
        attributeMatch[2] ??
        attributeMatch[3] ??
        ''
      ).trim();
      if (/(?:^|[\s,])(?:https?:)?\/\//i.test(value)) {
        throw new Error(`首页不应嵌入第三方资源：${value}`);
      }
    }
  }
}

function assertNoThirdPartyStyleResources(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      assertNoThirdPartyStyleResources(path);
      continue;
    }
    if (extname(entry.name) !== '.css') continue;
    const contents = readFileSync(path, 'utf8');
    const externalUrl = contents.match(
      /(?:url\(\s*['"]?|@import\s+['"])((?:https?:)?\/\/[^)'"\s;]+)/i,
    )?.[1];
    if (externalUrl) {
      throw new Error(`页面样式不应嵌入第三方资源：${externalUrl}`);
    }
  }
}

function assertNoThirdPartyFontHosts(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      assertNoThirdPartyFontHosts(path);
      continue;
    }
    if (!['.css', '.html', '.js'].includes(extname(entry.name))) continue;
    const contents = readFileSync(path, 'utf8');
    const forbiddenHost = forbiddenFontHosts.find((host) =>
      contents.includes(host),
    );
    if (forbiddenHost) {
      throw new Error(`生产产物不应加载第三方字体资源：${forbiddenHost}`);
    }
  }
}

function assertSecurityHeaders(response, label) {
  for (const [name, expected] of Object.entries(expectedHeaders)) {
    const actual = response.headers.get(name);
    if (actual !== expected) {
      throw new Error(`${label} ${name} 响应头不匹配：${actual ?? '缺失'}`);
    }
  }
}

function assertNoApplicationCookies(response, label) {
  if (response.headers.has('set-cookie')) {
    throw new Error(`${label}不应设置应用 Cookie。`);
  }
}

function assertRscCacheVariation(response) {
  const vary = new Set(
    (response.headers.get('vary') ?? '')
      .split(',')
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean),
  );
  for (const required of [
    'rsc',
    'next-router-state-tree',
    'next-router-prefetch',
    'next-router-segment-prefetch',
  ]) {
    if (!vary.has(required)) {
      throw new Error(
        `首页 Vary 缺少 ${required}，可能混淆 HTML 与 RSC 缓存。`,
      );
    }
  }
}

function assertStaticAssetSecurityHeaders(response, label) {
  for (const [name, expected] of [
    ['cross-origin-resource-policy', 'same-origin'],
    ['x-content-type-options', 'nosniff'],
  ]) {
    const actual = response.headers.get(name);
    if (actual !== expected) {
      throw new Error(`${label} ${name} 响应头不匹配：${actual ?? '缺失'}`);
    }
  }
}

function assertPublicAssetCaching(response, label) {
  const expected = 'public, max-age=86400, stale-while-revalidate=604800';
  const actual = response.headers.get('cache-control');
  if (actual !== expected) {
    throw new Error(`${label} Cache-Control 不匹配：${actual ?? '缺失'}`);
  }
}

function assertHashedAssetCaching(response, label) {
  const expected = 'public, max-age=31536000, immutable';
  const actual = response.headers.get('cache-control');
  if (actual !== expected) {
    throw new Error(`${label} Cache-Control 不匹配：${actual ?? '缺失'}`);
  }
}

let output = '';
const preview = spawn(
  process.execPath,
  [resolve(root, 'scripts/start-production.mjs'), '--port', String(port)],
  { cwd: root, env: { ...process.env, CI: 'true' }, windowsHide: true },
);

for (const stream of [preview.stdout, preview.stderr]) {
  stream.setEncoding('utf8');
  stream.on('data', (chunk) => {
    output = `${output}${chunk}`.slice(-16_000);
  });
}

async function waitForResponse(path) {
  let lastError;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (preview.exitCode !== null) {
      throw new Error(`生产预览提前退出（${preview.exitCode}）。\n${output}`);
    }
    try {
      return await fetch(`${origin}${path}`, {
        signal: AbortSignal.timeout(1000),
      });
    } catch (error) {
      lastError = error;
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
    }
  }
  throw new Error(`生产预览未在期限内就绪：${String(lastError)}\n${output}`);
}

async function fetchReadOnlyBoundary(path, method) {
  try {
    return await fetch(`${origin}${path}`, {
      method,
      ...(MUTATION_METHODS.includes(method)
        ? {
            headers: { 'Content-Type': 'application/json' },
            body: '{}',
          }
        : {}),
      signal: AbortSignal.timeout(READ_ONLY_PROBE_TIMEOUT_MS),
    });
  } catch (error) {
    throw new Error(
      `${path} ${method} 只读边界请求失败：${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
}

try {
  const page = await waitForResponse('/');
  if (!page.ok) throw new Error(`首页返回 ${page.status}。`);
  assertSecurityHeaders(page, '首页');
  assertNoApplicationCookies(page, '首页');
  assertRscCacheVariation(page);
  const pageBody = await page.text();
  const pageBytes = Buffer.byteLength(pageBody);
  if (pageBytes > 140_000) {
    throw new Error(
      `首页服务端 HTML 超过 140 kB 预算（${pageBytes} bytes），请检查是否误内联完整数据库或非首屏内容。`,
    );
  }
  console.log(`首页服务端 HTML：${(pageBytes / 1000).toFixed(1)} kB。`);

  const browserStateProbe = 'inklab-browser-state-probe';
  const sharedPage = await waitForResponse(
    `/?w=${browserStateProbe}&g=${browserStateProbe}`,
  );
  assertSecurityHeaders(sharedPage, '配装分享网址');
  assertNoApplicationCookies(sharedPage, '配装分享网址');
  const sharedPageBody = await sharedPage.text();
  if (
    !sharedPage.ok ||
    sharedPageBody.includes(browserStateProbe) ||
    sharedPageBody !== pageBody
  ) {
    throw new Error(
      '配装分享参数不应进入服务端 HTML；武器、槽位与分析焦点必须继续只在浏览器中恢复。',
    );
  }
  for (const marker of [
    '<html lang="zh-CN"',
    'INKLAB · Splatoon 3 配装实验室',
    '配装实验室',
    'GAME CLIENT / VER.',
    'DATASET / VER.',
    'name="description"',
    '非官方 Splatoon 3 玩家研究工具',
    '鲑鱼跑轮换编成',
    'name="viewport"',
    'name="theme-color"',
    'name="format-detection"',
    'telephone=no',
    'address=no',
    'email=no',
    'rel="manifest"',
    'href="/site.webmanifest"',
    'property="og:title"',
    'class="javascript-required"',
    'Data provided by Lean',
    '逐字段数值、来源与证据边界',
    '不代表整把武器研究完成度',
    '报告数据问题',
    'template=data-report.yml',
    `dataset_version=Ver.%20${databaseManifest.gameVersion}`,
    '提交证据记录',
    'template=evidence-report.yml',
    'evidence_type=',
    leannyParameterUrlMarker,
    'AGPL-3.0 · 不提供担保',
    'INKLAB 贡献者（在新窗口打开）',
    'github.com/wezoItachi/inklab/graphs/contributors',
    'docs/DATA_AND_ASSETS.md',
    'SECURITY.md',
  ]) {
    if (!pageBody.includes(marker)) {
      throw new Error(`首页缺少服务端渲染标记：${marker}`);
    }
  }
  const visiblePageText = pageBody
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, '');
  for (const marker of [
    `GAME CLIENT / VER.${databaseManifest.compatibleClientVersion}`,
    `DATASET / VER.${databaseManifest.gameVersion}`,
  ]) {
    if (!visiblePageText.includes(marker)) {
      throw new Error(`首页可见状态缺少当前版本：${marker}`);
    }
  }
  const headingLevels = [...pageBody.matchAll(/<h([1-6])\b/gi)].map((match) =>
    Number(match[1]),
  );
  if (headingLevels[0] !== 1) {
    throw new Error('首页必须从一级标题开始。');
  }
  if (headingLevels.filter((level) => level === 1).length !== 1) {
    throw new Error('首页必须只包含一个一级标题。');
  }
  for (let index = 1; index < headingLevels.length; index += 1) {
    if (headingLevels[index] > headingLevels[index - 1] + 1) {
      throw new Error(
        `首页标题层级跳跃：h${headingLevels[index - 1]} 后直接出现 h${headingLevels[index]}。`,
      );
    }
  }
  for (const forbiddenHost of forbiddenFontHosts) {
    if (pageBody.includes(forbiddenHost)) {
      throw new Error(`首页不应加载第三方字体资源：${forbiddenHost}`);
    }
  }
  assertNoThirdPartyEmbeddedResources(pageBody);
  const hashedAssetPath = pageBody.match(
    /(?:href|src)="(\/_next\/static\/[^"?]+\.(?:css|js))"/i,
  )?.[1];
  if (!hashedAssetPath) throw new Error('首页缺少内容哈希静态资源入口。');
  const hashedAsset = await waitForResponse(hashedAssetPath);
  if (!hashedAsset.ok)
    throw new Error(`内容哈希静态资源返回 ${hashedAsset.status}。`);
  assertNoApplicationCookies(hashedAsset, '内容哈希静态资源');
  assertStaticAssetSecurityHeaders(hashedAsset, '内容哈希静态资源');
  assertHashedAssetCaching(hashedAsset, '内容哈希静态资源');
  assertNoThirdPartyStyleResources(resolve(root, 'dist', 'client'));
  if (
    /<link\s+rel="preload"\s+as="image"\s+href="\/assets\/abilities\//i.test(
      pageBody,
    )
  ) {
    throw new Error('首页不应预取尚未进入可见区域的装备能力图标。');
  }
  assertNoThirdPartyFontHosts(resolve(root, 'dist', 'client'));

  if (weaponAssetManifest.gameVersion !== databaseManifest.gameVersion)
    throw new Error('武器图片清单版本与当前参数数据集不一致。');
  const weaponAssetConcurrency = 16;
  for (
    let offset = 0;
    offset < weaponAssetManifest.assets.length;
    offset += weaponAssetConcurrency
  ) {
    await Promise.all(
      weaponAssetManifest.assets
        .slice(offset, offset + weaponAssetConcurrency)
        .map(async (asset) => {
          const label = `${asset.kind} 武器图片 ${asset.id}`;
          const assetResponse = await waitForResponse(asset.relativePath);
          if (!assetResponse.ok)
            throw new Error(`${label} 返回 ${assetResponse.status}。`);
          assertNoApplicationCookies(assetResponse, label);
          assertStaticAssetSecurityHeaders(assetResponse, label);
          assertPublicAssetCaching(assetResponse, label);
          const contentType = assetResponse.headers.get('content-type');
          if (!contentType || !/^image\/png(?:\s*;|$)/i.test(contentType))
            throw new Error(
              `${label} Content-Type 无效：${contentType ?? '缺失'}`,
            );
          const bytes = Buffer.from(await assetResponse.arrayBuffer());
          if (bytes.byteLength !== asset.byteLength)
            throw new Error(`${label} 生产字节数与来源清单不一致。`);
          const digest = createHash('sha256').update(bytes).digest('hex');
          if (digest !== asset.sha256)
            throw new Error(`${label} 生产哈希与来源清单不一致。`);
        }),
    );
  }
  for (const asset of abilityAssetManifest.assets) {
    const assetResponse = await waitForResponse(
      `/assets/abilities/${asset.file}`,
    );
    if (!assetResponse.ok)
      throw new Error(`能力图标 ${asset.file} 返回 ${assetResponse.status}。`);
    assertNoApplicationCookies(assetResponse, `能力图标 ${asset.file}`);
    assertStaticAssetSecurityHeaders(assetResponse, `能力图标 ${asset.file}`);
    assertPublicAssetCaching(assetResponse, `能力图标 ${asset.file}`);
    const contentType = assetResponse.headers.get('content-type');
    if (!contentType || !/^image\/avif(?:\s*;|$)/i.test(contentType))
      throw new Error(
        `能力图标 ${asset.file} Content-Type 无效：${contentType ?? '缺失'}`,
      );
    const bytes = Buffer.from(await assetResponse.arrayBuffer());
    if (bytes.byteLength !== asset.bytes)
      throw new Error(`能力图标 ${asset.file} 生产字节数与来源清单不一致。`);
    const digest = createHash('sha256').update(bytes).digest('hex');
    if (digest !== asset.sha256)
      throw new Error(`能力图标 ${asset.file} 生产哈希与来源清单不一致。`);
  }

  const manifestResponse = await waitForResponse('/site.webmanifest');
  assertNoApplicationCookies(manifestResponse, '站点清单');
  assertStaticAssetSecurityHeaders(manifestResponse, '站点清单');
  const manifestContentType = manifestResponse.headers.get('content-type');
  if (
    !manifestContentType ||
    !/(?:application|text)\/(?:manifest\+json|json)/i.test(manifestContentType)
  ) {
    throw new Error(
      `站点清单 Content-Type 无效：${manifestContentType ?? '缺失'}`,
    );
  }
  const manifest = await manifestResponse.json();
  if (
    !manifestResponse.ok ||
    manifest.name !== 'INKLAB · Splatoon 3 配装实验室' ||
    manifest.short_name !== 'INKLAB' ||
    typeof manifest.description !== 'string' ||
    !manifest.description.includes('配装') ||
    !manifest.description.includes('鲑鱼跑') ||
    manifest.start_url !== '/' ||
    manifest.scope !== '/' ||
    manifest.display !== 'browser' ||
    manifest.prefer_related_applications !== false ||
    manifest.lang !== 'zh-CN' ||
    manifest.theme_color !== '#6d4aff' ||
    !Array.isArray(manifest.icons) ||
    !manifest.icons.some(
      (icon) => icon?.src === '/favicon.svg' && icon?.type === 'image/svg+xml',
    )
  ) {
    throw new Error(`站点清单响应无效：${JSON.stringify(manifest)}`);
  }

  const robots = await waitForResponse('/robots.txt');
  assertNoApplicationCookies(robots, '搜索引擎规则');
  assertStaticAssetSecurityHeaders(robots, '搜索引擎规则');
  const robotsBody = (await robots.text()).replaceAll('\r\n', '\n').trim();
  if (!robots.ok)
    throw new Error(`搜索引擎规则响应无效：${robots.status} ${robotsBody}`);
  if (robotsBody !== expectedRobotsPolicy)
    throw new Error(
      '生产产物中的 robots.txt 与当前源码不一致；请先运行 pnpm build，再执行生产预览检查。',
    );

  const favicon = await waitForResponse('/favicon.svg');
  assertNoApplicationCookies(favicon, '站点图标');
  assertStaticAssetSecurityHeaders(favicon, '站点图标');
  if (
    !favicon.ok ||
    !/^image\/svg\+xml(?:\s*;|$)/i.test(
      favicon.headers.get('content-type') ?? '',
    )
  ) {
    throw new Error(
      `站点图标响应无效：${favicon.status} ${favicon.headers.get('content-type') ?? '缺失类型'}`,
    );
  }

  const health = await waitForResponse('/api/health');
  assertSecurityHeaders(health, '健康接口');
  assertNoApplicationCookies(health, '健康接口');
  if (health.headers.get('cache-control') !== 'no-store') {
    throw new Error('健康检查不得被浏览器或共享缓存保存。');
  }
  if (health.headers.get('x-content-type-options') !== 'nosniff') {
    throw new Error('健康检查缺少 nosniff 响应头。');
  }
  if (health.headers.get('x-robots-tag') !== 'noindex, nofollow') {
    throw new Error('健康检查不得进入搜索引擎索引。');
  }
  const healthBody = await health.json();
  if (
    !health.ok ||
    healthBody.status !== 'ok' ||
    healthBody.service !== 'inklab' ||
    healthBody.schemaVersion !== 2 ||
    healthBody.gameData?.parameterVersion !== databaseManifest.gameVersion ||
    healthBody.gameData?.compatibleClientVersion !==
      databaseManifest.compatibleClientVersion ||
    healthBody.gameData?.updatedAt !== databaseManifest.updatedAt
  ) {
    throw new Error(
      `健康检查响应无效：${health.status} ${JSON.stringify(healthBody)}`,
    );
  }

  for (const apiPath of ['/api/health', '/api/salmon-schedule']) {
    for (const method of MUTATION_METHODS) {
      const mutationAttempt = await fetchReadOnlyBoundary(apiPath, method);
      const label = `${apiPath} ${method} 只读边界`;
      assertSecurityHeaders(mutationAttempt, label);
      assertNoApplicationCookies(mutationAttempt, label);
      if (mutationAttempt.status !== 405) {
        throw new Error(
          `${apiPath} 不应接受 ${method} 写入请求：${mutationAttempt.status}。`,
        );
      }
    }

    const optionsAttempt = await fetchReadOnlyBoundary(apiPath, 'OPTIONS');
    const optionsLabel = `${apiPath} OPTIONS 只读边界`;
    assertSecurityHeaders(optionsAttempt, optionsLabel);
    assertNoApplicationCookies(optionsAttempt, optionsLabel);
    const allowedMethods = new Set(
      (optionsAttempt.headers.get('allow') ?? '')
        .split(',')
        .map((method) => method.trim().toUpperCase())
        .filter(Boolean),
    );
    if (
      optionsAttempt.status !== 204 ||
      !allowedMethods.has('GET') ||
      !allowedMethods.has('HEAD') ||
      !allowedMethods.has('OPTIONS') ||
      MUTATION_METHODS.some((method) => allowedMethods.has(method))
    ) {
      throw new Error(
        `${apiPath} OPTIONS 方法边界无效：${optionsAttempt.status} ${[...allowedMethods].join(', ') || '缺少 Allow'}。`,
      );
    }
    if (optionsAttempt.headers.has('access-control-allow-origin')) {
      throw new Error(`${apiPath} 不应默认开放跨站 API 读取。`);
    }
  }

  const notFound = await waitForResponse('/missing-public-route');
  assertSecurityHeaders(notFound, '404 页面');
  assertNoApplicationCookies(notFound, '404 页面');
  const notFoundBody = await notFound.text();
  if (
    notFound.status !== 404 ||
    !notFoundBody.includes('这个实验区不存在') ||
    !notFoundBody.includes('返回 INKLAB 首页') ||
    !notFoundBody.includes('查看源代码') ||
    !notFoundBody.includes('github.com/wezoItachi/inklab')
  ) {
    throw new Error(`404 页面无效：${notFound.status}`);
  }

  console.log(
    '生产预览检查通过：首页服务端内容、配装分享的浏览器本地边界、参数纠错与待验证证据入口、法律与来源入口、移动站点清单、搜索引擎规则、无应用 Cookie 边界、元数据、标题层级、安全响应头、同源资源边界、能力与武器图片产物、字体隐私、只读接口边界、健康接口与 404 页面均正常。',
  );
} finally {
  if (preview.exitCode === null) preview.kill('SIGTERM');
  await Promise.race([
    new Promise((resolveExit) => preview.once('exit', resolveExit)),
    new Promise((resolveTimeout) => setTimeout(resolveTimeout, 3000)),
  ]);
  if (preview.exitCode === null) preview.kill('SIGKILL');
}

await assertPortReleased();

function containsFiles(directory) {
  if (!existsSync(directory)) return false;

  return readdirSync(directory, { withFileTypes: true }).some((entry) =>
    entry.isDirectory()
      ? containsFiles(join(directory, entry.name))
      : entry.isFile(),
  );
}

if (containsFiles(join(root, 'dist', 'server', '.wrangler'))) {
  throw new Error(
    '生产预览不应在 dist/server 内写入 Wrangler／Miniflare 本地状态文件。',
  );
}
