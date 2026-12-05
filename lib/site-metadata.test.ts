import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

void test('mobile web metadata keeps the browser-only product boundary explicit', () => {
  const layout = readFileSync('app/layout.tsx', 'utf8');
  const styles = readFileSync('app/globals.css', 'utf8');
  const pngExporter = readFileSync('lib/export-loadout-png.ts', 'utf8');
  const purple = styles.match(/--purple:\s*(#[\da-f]{6})/i)?.[1];
  const acid = styles.match(/--acid:\s*(#[\da-f]{6})/i)?.[1];
  const ink = styles.match(/--ink:\s*(#[\da-f]{6})/i)?.[1];
  assert.ok(purple);
  assert.ok(acid);
  assert.ok(ink);
  assert.doesNotMatch(styles, /#6842ff/i);
  assert.match(layout, /applicationName: 'INKLAB'/);
  const descriptions = [
    ...layout.matchAll(/description:\s*\n?\s*'([^']+)'/g),
  ].map(([, text]) => text);
  assert.equal(descriptions.length, 3);
  assert.equal(
    descriptions.every((text) => text.includes('非官方')),
    true,
  );
  assert.equal(
    descriptions.every((text) => text.includes('鲑鱼跑')),
    true,
  );
  assert.match(layout, /manifest: '\/site\.webmanifest'/);
  assert.match(
    layout,
    /formatDetection:\s*{\s*telephone: false,\s*address: false,\s*email: false,/,
  );
  assert.match(layout, new RegExp(`themeColor: '${purple}'`, 'i'));

  const manifest = JSON.parse(
    readFileSync('public/site.webmanifest', 'utf8'),
  ) as {
    name: string;
    short_name: string;
    start_url: string;
    scope: string;
    display: string;
    description: string;
    prefer_related_applications: boolean;
    lang: string;
    theme_color: string;
    icons: { src: string; type: string }[];
  };
  assert.equal(manifest.name, 'INKLAB · Splatoon 3 配装实验室');
  assert.equal(manifest.short_name, 'INKLAB');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'browser');
  assert.match(manifest.description, /非官方/);
  assert.match(manifest.description, /配装/);
  assert.match(manifest.description, /鲑鱼跑/);
  assert.equal(manifest.prefer_related_applications, false);
  assert.equal(manifest.lang, 'zh-CN');
  assert.equal(manifest.theme_color.toLowerCase(), purple.toLowerCase());
  assert.deepEqual(manifest.icons, [
    { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
  ]);

  const favicon = readFileSync('public/favicon.svg', 'utf8');
  assert.match(favicon, /^<svg\b/);
  for (const color of [purple, acid, ink])
    assert.match(favicon, new RegExp(color, 'i'));
  for (const color of [purple, acid, ink])
    assert.match(pngExporter, new RegExp(color, 'i'));
  assert.doesNotMatch(favicon, /<(?:script|foreignObject)\b|\bon\w+\s*=/i);
});
