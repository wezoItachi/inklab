import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canvasToPngBlob,
  formatExportDataVersionLabel,
  formatExportApLabel,
  formatExportSlotAp,
  exportLoadoutPng,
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
  assert.equal(formatExportApLabel(57), 'ABILITY POINTS / 57AP');
  assert.equal(
    formatExportApLabel(57, 9),
    '槽位 57AP · 生效 66AP（服装追加 +9AP）',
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
  await assert.rejects(
    canvasToPngBlob({
      toBlob: () => {
        throw new Error('encoder unavailable');
      },
    }),
    /encoder unavailable/,
  );
});

void test('font readiness never blocks a local export indefinitely', async () => {
  await waitForDocumentFonts(undefined);
  await waitForDocumentFonts(Promise.resolve());
  await waitForDocumentFonts(Promise.reject(new Error('font failed')));
  await waitForDocumentFonts(new Promise(() => {}), 1);
});

void test('complete PNG export remains usable when every optional image falls back', async () => {
  const originalDocument = globalThis.document;
  const originalImage = globalThis.Image;
  let clicked = 0;
  let removed = 0;
  let appended = 0;
  let download = '';

  const labels: { text: string; x: number; y: number }[] = [];
  const context = new Proxy(
    {
      fillText: (text: string, x: number, y: number) =>
        labels.push({ text, x, y }),
      measureText: (text: string) => ({ width: Array.from(text).length * 8 }),
    },
    {
      get(target, property) {
        if (property in target) return target[property as keyof typeof target];
        return () => undefined;
      },
      set(target, property, value) {
        Reflect.set(target, property, value);
        return true;
      },
    },
  );
  const anchor = {
    hidden: false,
    href: '',
    set download(value: string) {
      download = value;
    },
    click: () => {
      clicked += 1;
    },
    remove: () => {
      removed += 1;
      if (clicked === 3) throw new Error('DOM cleanup unavailable');
    },
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => context,
    toBlob: (callback: BlobCallback) =>
      callback(new Blob(['png'], { type: 'image/png' })),
  };

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      fonts: { ready: Promise.resolve() },
      createElement: (name: string) => (name === 'canvas' ? canvas : anchor),
      body: {
        appendChild: () => {
          appended += 1;
        },
      },
    },
  });
  Object.defineProperty(globalThis, 'Image', {
    configurable: true,
    value: class MockImage {
      src = '';
      naturalWidth = 100;
      naturalHeight = 50;

      decode() {
        return this.src.includes('fail')
          ? Promise.reject(new Error('decode failed'))
          : Promise.resolve();
      }
    },
  });

  try {
    await exportLoadoutPng({
      title: 'N-ZAP89: 实验配装',
      author: '',
      tags: ['机动', '续航', '前线', '雨帘', '额外'],
      note: '所有图片失败时仍应导出可辨认的文字卡片。'.repeat(80),
      dataVersion: '12.0.0',
      weapon: {
        name: 'N-ZAP89',
        badge: '89',
        family: '射击枪',
        sub: '机器人炸弹',
        special: '诱饵烟花',
      },
      slots: Array.from({ length: 12 }, (_, index) => ({
        short: index % 2 === 0 ? '主省' : '游速',
        ap: index % 4 === 0 ? 10 : 3,
      })),
      totals: Array.from({ length: 12 }, (_, index) => ({
        short: `能力${index + 1}`,
        ap: index + 3,
      })),
    });

    assert.equal(canvas.width, 1200);
    assert.equal(canvas.height, 630);
    assert.equal(clicked, 1);
    assert.equal(appended, 1);
    assert.equal(removed, 1);
    assert.equal(download, 'N-ZAP89-实验配装.png');
    const totals = labels.filter(
      ({ text, x, y }) =>
        x >= 806 && y >= 158 && y < 508 && /^\d+AP$/.test(text),
    );
    assert.deepEqual(
      totals.map((t) => t.text),
      Array.from({ length: 12 }, (_, i) => i + 3 + 'AP'),
    );
    assert.equal(new Set(totals.map((t) => t.x + ',' + t.y)).size, 12);
    labels.length = 0;

    await exportLoadoutPng({
      title: '图片版',
      author: '测试者',
      tags: [],
      note: '已载入的本地图片应按原比例绘制。',
      dataVersion: '12.0.0',
      weapon: {
        name: 'N-ZAP89',
        badge: '89',
        family: '射击枪',
        sub: '机器人炸弹',
        special: '诱饵烟花',
        mainImageUrl: '/main.png',
        subImageUrl: '/sub.png',
        specialImageUrl: '/special.png',
      },
      slots: Array.from({ length: 12 }, () => ({
        short: '游速',
        ap: 3,
        iconUrl: '/ability.png',
      })),
      totals: [{ short: '游速', ap: 36, iconUrl: '/fail.png' }],
    });

    assert.equal(clicked, 2);
    assert.equal(appended, 2);
    assert.equal(removed, 2);
    assert.equal(download, '图片版.png');
    assert.ok(labels.some(({ text, x }) => x >= 806 && text === '36AP'));
    labels.length = 0;

    await assert.doesNotReject(
      exportLoadoutPng({
        title: '清理容错',
        author: '',
        tags: [],
        note: '下载已触发时，移除临时链接失败不应让导出失败。',
        dataVersion: '12.0.0',
        weapon: {
          name: 'N-ZAP89',
          badge: '89',
          family: '射击枪',
          sub: '机器人炸弹',
          special: '诱饵烟花',
        },
        slots: [],
        totals: [],
      }),
    );
    assert.ok(labels.some(({ text }) => text === '无已装备能力'));
    assert.equal(clicked, 3);
    assert.equal(appended, 3);
    assert.equal(removed, 3);
    assert.equal(download, '清理容错.png');
  } finally {
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: originalDocument,
    });
    Object.defineProperty(globalThis, 'Image', {
      configurable: true,
      value: originalImage,
    });
  }
});
