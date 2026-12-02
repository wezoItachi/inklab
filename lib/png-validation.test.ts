import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculatePngCrc,
  validatePngAsset,
} from '../scripts/png-validation.mjs';

function writeChunkCrc(
  bytes: Uint8Array,
  typeOffset: number,
  dataLength: number,
) {
  const view = new DataView(bytes.buffer);
  const dataEnd = typeOffset + 4 + dataLength;
  view.setUint32(dataEnd, calculatePngCrc(bytes, typeOffset, dataEnd));
}

function minimalPng(width: number, height: number) {
  const bytes = new Uint8Array(57);
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10], 0);
  bytes.set([0, 0, 0, 13, 73, 72, 68, 82], 8);
  bytes.set([8, 6, 0, 0, 0], 24);
  bytes.set([0, 0, 0, 0, 73, 68, 65, 84, 0, 0, 0, 0], 33);
  bytes.set([0, 0, 0, 0, 73, 69, 78, 68, 0, 0, 0, 0], 45);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  writeChunkCrc(bytes, 12, 13);
  writeChunkCrc(bytes, 37, 0);
  writeChunkCrc(bytes, 49, 0);
  return bytes;
}

function pngWithChunk(type: string, data: Uint8Array) {
  const base = minimalPng(64, 64);
  const bytes = new Uint8Array(base.byteLength + 12 + data.byteLength);
  bytes.set(base.subarray(0, 33));
  const view = new DataView(bytes.buffer);
  view.setUint32(33, data.byteLength);
  bytes.set(Buffer.from(type, 'ascii'), 37);
  bytes.set(data, 41);
  writeChunkCrc(bytes, 37, data.byteLength);
  bytes.set(base.subarray(33), 45 + data.byteLength);
  return bytes;
}

void test('PNG CRC implementation preserves the standard IEND checksum', () => {
  assert.equal(
    calculatePngCrc(Uint8Array.from([73, 69, 78, 68]), 0, 4),
    0xae426082,
  );
});

void test('weapon image import accepts bounded PNG dimensions', () => {
  assert.deepEqual(validatePngAsset(minimalPng(1024, 512)), {
    width: 1024,
    height: 512,
  });
});

void test('weapon image import rejects malformed and oversized PNG headers', () => {
  assert.throws(() => validatePngAsset(new Uint8Array(8)), /Invalid PNG/);
  const invalidSignature = minimalPng(64, 64);
  invalidSignature[0] = 0;
  assert.throws(() => validatePngAsset(invalidSignature), /signature/);
  const invalidChunk = minimalPng(64, 64);
  invalidChunk[15] = 0;
  assert.throws(() => validatePngAsset(invalidChunk), /IHDR/);
  const invalidCrc = minimalPng(64, 64);
  invalidCrc[32] ^= 1;
  assert.throws(() => validatePngAsset(invalidCrc), /CRC/);
  const invalidFields = minimalPng(64, 64);
  invalidFields[24] = 3;
  assert.throws(() => validatePngAsset(invalidFields), /IHDR fields/);
  assert.throws(() => validatePngAsset(minimalPng(0, 64)), /dimensions/);
  assert.throws(() => validatePngAsset(minimalPng(4097, 64)), /dimensions/);
  assert.throws(() => validatePngAsset(minimalPng(4096, 4096)), /dimensions/);
  assert.throws(
    () => validatePngAsset(minimalPng(4096, 4096), { maxPixels: 1_000_000 }),
    /dimensions/,
  );
});

void test('weapon image import rejects truncated or trailing PNG chunks', () => {
  assert.throws(
    () => validatePngAsset(minimalPng(64, 64).subarray(0, 56)),
    /PNG/,
  );
  const missingIend = minimalPng(64, 64);
  missingIend[49] = 73;
  missingIend[50] = 68;
  missingIend[51] = 65;
  missingIend[52] = 84;
  writeChunkCrc(missingIend, 49, 0);
  assert.throws(() => validatePngAsset(missingIend), /IEND/);
  const missingIdat = minimalPng(64, 64);
  missingIdat[37] = 97;
  missingIdat[38] = 66;
  missingIdat[39] = 67;
  missingIdat[40] = 68;
  writeChunkCrc(missingIdat, 37, 0);
  assert.throws(() => validatePngAsset(missingIdat), /IEND/);
  const trailing = new Uint8Array(58);
  trailing.set(minimalPng(64, 64));
  assert.throws(() => validatePngAsset(trailing), /IEND/);
});

void test('weapon image import rejects embedded public metadata', () => {
  for (const type of ['eXIf', 'iCCP', 'iTXt', 'tEXt', 'tIME', 'zTXt']) {
    assert.throws(
      () => validatePngAsset(pngWithChunk(type, Uint8Array.from([1, 2, 3]))),
      new RegExp(`metadata chunk is not allowed: ${type}`),
    );
  }
});
