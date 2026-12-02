import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { validateAvifAsset } from '../scripts/avif-validation.mjs';

function box(type: string, payload: Buffer) {
  const output = Buffer.alloc(8 + payload.byteLength);
  output.writeUInt32BE(output.byteLength, 0);
  output.write(type, 4, 4, 'ascii');
  payload.copy(output, 8);
  return output;
}

function spatialExtent(width = 126, height = 126) {
  const payload = Buffer.alloc(12);
  payload.writeUInt32BE(width, 4);
  payload.writeUInt32BE(height, 8);
  return box('ispe', payload);
}

function exampleAvif(
  metadata = Buffer.concat([Buffer.alloc(4), spatialExtent()]),
) {
  return Buffer.concat([
    box('ftyp', Buffer.from('avif\0\0\0\0avifmif1', 'binary')),
    box('meta', metadata),
    box('mdat', Buffer.from([1])),
  ]);
}

void test('every published ability icon has a bounded metadata-free AVIF container', async () => {
  const directory = new URL('../public/assets/abilities/', import.meta.url);
  for (const file of await readdir(directory)) {
    const bytes = await readFile(new URL(file, directory));
    assert.doesNotThrow(() => validateAvifAsset(bytes), file);
  }
});

void test('AVIF validation rejects metadata and unexpected top-level boxes', () => {
  assert.doesNotThrow(() => validateAvifAsset(exampleAvif()));
  assert.throws(
    () =>
      validateAvifAsset(
        exampleAvif(
          Buffer.concat([
            Buffer.alloc(4),
            spatialExtent(),
            Buffer.from('Exif'),
          ]),
        ),
      ),
    /forbidden metadata marker/,
  );
  assert.throws(
    () =>
      validateAvifAsset(
        Buffer.concat([exampleAvif(), box('free', Buffer.from([1]))]),
      ),
    /Unexpected AVIF top-level boxes/,
  );
});

void test('AVIF validation rejects malformed sizes and empty media data', () => {
  const malformed = exampleAvif();
  malformed.writeUInt32BE(malformed.byteLength + 1, 0);
  assert.throws(() => validateAvifAsset(malformed), /Invalid AVIF box size/);
  const emptyMedia = Buffer.concat([
    box('ftyp', Buffer.from('avif\0\0\0\0avifmif1', 'binary')),
    box('meta', Buffer.concat([Buffer.alloc(4), spatialExtent()])),
    box('mdat', Buffer.alloc(0)),
  ]);
  assert.throws(() => validateAvifAsset(emptyMedia), /media data box is empty/);
});

void test('AVIF validation bounds dimensions and requires matching alpha size', () => {
  assert.throws(
    () =>
      validateAvifAsset(
        exampleAvif(Buffer.concat([Buffer.alloc(4), spatialExtent(4096, 1)])),
      ),
    /spatial extent exceeds/,
  );
  assert.throws(
    () =>
      validateAvifAsset(
        exampleAvif(
          Buffer.concat([
            Buffer.alloc(4),
            spatialExtent(126, 126),
            spatialExtent(64, 64),
          ]),
        ),
      ),
    /dimensions do not match/,
  );
});
