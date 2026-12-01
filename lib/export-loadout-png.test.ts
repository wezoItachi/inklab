import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canvasToPngBlob,
  formatExportDataVersionLabel,
  formatExportSlotAp,
  getExportLoadoutAp,
  getExportTagSummary,
  sanitizePngFilename,
  waitForDocumentFonts,
} from './export-loadout-png.ts';
import { normalizeCardText, normalizeTags } from './export-loadout-metadata.ts';

void test('tag input accepts Chinese and western separators and removes duplicates', () => {
  assert.deepEqual(normalizeTags('前线, 机动，57AP、前线 57ap ５７ＡＰ 续航'), [
    '前线',
    '机动',
    '57AP',
    '续航',
  ]);
});

void test('tag export is capped to keep the image layout stable', () => {
  assert.equal(normalizeTags('一 二 三 四 五 六').length, 5);
  assert.deepEqual(getExportTagSummary(['一', '二', '三', '四', '五']), {
    visible: ['一', '二', '三', '四'],
    hiddenCount: 1,
  });
  assert.deepEqual(getExportTagSummary(['一', '二']), {
    visible: ['一', '二'],
    hiddenCount: 0,
  });
});

void test('card text collapses line breaks and removes control characters', () => {
  assert.equal(
    normalizeCardText('  第一行\n\u0000 第二行  ', 20),
    '第一行 第二行',
  );
  assert.equal(normalizeCardText('一二三四五六', 4), '一二三四');
  assert.equal(normalizeCardText('配装🎨测试', 3), '配装🎨');
  assert.equal(normalizeCardText('安全\u202e名称', 20), '安全 名称');
  assert.deepEqual(normalizeTags('正常，\u0000异常标签'), ['正常', '异常标签']);
});

void test('PNG filenames remove filesystem-reserved characters', () => {
  assert.equal(
    sanitizePngFilename(' N-ZAP89: 双投/机动 '),
    'N-ZAP89-双投-机动.png',
  );
  assert.equal(sanitizePngFilename('   '), 'inklab-loadout.png');
  assert.equal(sanitizePngFilename('CON'), 'inklab-CON.png');
  assert.equal(sanitizePngFilename('NUL.'), 'inklab-NUL.png');
  assert.equal(sanitizePngFilename('安全\u202e名称'), '安全名称.png');
  assert.equal(
    sanitizePngFilename(`${'配'.repeat(63)}🎨额外文字`),
    `${'配'.repeat(63)}🎨.png`,
  );
  assert.equal(
    sanitizePngFilename(`${'a'.repeat(63)}.truncated`),
    `${'a'.repeat(63)}.png`,
  );
});

void test('PNG export reports actual equipped AP and labels empty slots honestly', () => {
  const slots = [
    { short: '主省', ap: 10 },
    { short: '游速', ap: 3 },
    { short: '空槽', ap: 0 },
  ];
  assert.equal(getExportLoadoutAp(slots), 13);
  assert.equal(formatExportSlotAp(10), '10AP');
  assert.equal(formatExportSlotAp(0), '未装备');
  assert.equal(
    formatExportDataVersionLabel('12.0.0'),
    '非官方玩家工具 · 参数 Ver. 12.0.0',
  );
});

void test('PNG encoding resolves, rejects null output, and times out safely', async () => {
  const blob = new Blob(['png'], { type: 'image/png' });
  assert.equal(
    await canvasToPngBlob({ toBlob: (callback) => callback(blob) }),
    blob,
  );
  await assert.rejects(
    canvasToPngBlob({ toBlob: (callback) => callback(null) }),
    /PNG export failed/,
  );
  await assert.rejects(
    canvasToPngBlob({ toBlob: () => undefined }, 1),
    /PNG encoding timeout/,
  );
});

void test('font readiness never blocks a local export indefinitely', async () => {
  await waitForDocumentFonts(undefined);
  await waitForDocumentFonts(Promise.resolve());
  await waitForDocumentFonts(Promise.reject(new Error('font failed')));
  await waitForDocumentFonts(new Promise(() => {}), 1);
});
