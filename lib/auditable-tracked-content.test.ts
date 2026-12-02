import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { readAuditableTrackedContent } from '../scripts/auditable-tracked-content.mjs';

void test('public scanner only exempts registered binary asset locations', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'inklab-public-file-'));
  try {
    const source = path.join(root, 'content.bin');
    await writeFile(source, Uint8Array.from([0xff, 0x00, 0xfe]));
    assert.equal(
      readAuditableTrackedContent('public/assets/abilities/QR.avif', source),
      null,
    );
    assert.equal(
      readAuditableTrackedContent(
        'public/assets/weapons/main/main-0.png',
        source,
      ),
      null,
    );
    assert.throws(
      () => readAuditableTrackedContent('docs/private.bin', source),
      /非 UTF-8 二进制内容/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

void test('public scanner accepts strict UTF-8 text but rejects embedded NUL', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'inklab-public-file-'));
  try {
    const source = path.join(root, 'content.txt');
    await writeFile(source, '公开文本\n');
    assert.equal(
      readAuditableTrackedContent('docs/public.md', source),
      '公开文本\n',
    );
    await writeFile(source, 'prefix\0suffix');
    assert.throws(
      () => readAuditableTrackedContent('docs/public.md', source),
      /NUL 二进制内容/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
