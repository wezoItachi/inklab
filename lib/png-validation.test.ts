import assert from 'node:assert/strict';
import test from 'node:test';
import { validatePngAsset } from '../scripts/png-validation.mjs';

function pngHeader(width: number, height: number) {
  const bytes = Uint8Array.from([
    137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 0, 0,
    0, 0, 0,
  ]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

void test('weapon image import accepts bounded PNG dimensions', () => {
  assert.deepEqual(validatePngAsset(pngHeader(1024, 512)), {
    width: 1024,
    height: 512,
  });
});

void test('weapon image import rejects malformed and oversized PNG headers', () => {
  assert.throws(() => validatePngAsset(new Uint8Array(8)), /Invalid PNG/);
  const invalidSignature = pngHeader(64, 64);
  invalidSignature[0] = 0;
  assert.throws(() => validatePngAsset(invalidSignature), /signature/);
  const invalidChunk = pngHeader(64, 64);
  invalidChunk[15] = 0;
  assert.throws(() => validatePngAsset(invalidChunk), /IHDR/);
  assert.throws(() => validatePngAsset(pngHeader(0, 64)), /dimensions/);
  assert.throws(() => validatePngAsset(pngHeader(4097, 64)), /dimensions/);
  assert.throws(() => validatePngAsset(pngHeader(4096, 4096)), /dimensions/);
  assert.throws(
    () => validatePngAsset(pngHeader(4096, 4096), { maxPixels: 1_000_000 }),
    /dimensions/,
  );
});
