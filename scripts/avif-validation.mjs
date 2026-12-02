const MAX_AVIF_BYTES = 1024 * 1024;
const MAX_AVIF_DIMENSION = 1024;
const expectedTopLevelBoxes = ['ftyp', 'meta', 'mdat'];
const forbiddenMetadataMarkers = [
  'Exif',
  'mime',
  'xml ',
  'uuid',
  'XMP_',
  'http://ns.adobe.com/xap',
];

function readBox(bytes, offset) {
  if (offset + 8 > bytes.byteLength) throw new Error('Truncated AVIF box');
  let size = bytes.readUInt32BE(offset);
  const type = bytes.toString('ascii', offset + 4, offset + 8);
  let headerBytes = 8;
  if (!/^[\x20-\x7e]{4}$/.test(type)) throw new Error('Invalid AVIF box type');
  if (size === 1) {
    if (offset + 16 > bytes.byteLength)
      throw new Error('Truncated extended AVIF box');
    const extendedSize = bytes.readBigUInt64BE(offset + 8);
    if (extendedSize > BigInt(Number.MAX_SAFE_INTEGER))
      throw new Error('AVIF box is too large');
    size = Number(extendedSize);
    headerBytes = 16;
  } else if (size === 0) {
    size = bytes.byteLength - offset;
  }
  if (size < headerBytes || offset + size > bytes.byteLength)
    throw new Error('Invalid AVIF box size');
  return {
    type,
    payloadStart: offset + headerBytes,
    end: offset + size,
  };
}

export function validateAvifAsset(input) {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (bytes.byteLength < 24) throw new Error('AVIF asset is too small');
  if (bytes.byteLength > MAX_AVIF_BYTES)
    throw new Error(`AVIF asset exceeds ${MAX_AVIF_BYTES} bytes`);

  const boxes = [];
  let offset = 0;
  while (offset < bytes.byteLength) {
    const box = readBox(bytes, offset);
    boxes.push(box);
    offset = box.end;
  }
  if (offset !== bytes.byteLength) throw new Error('Trailing AVIF bytes');
  if (
    boxes.length !== expectedTopLevelBoxes.length ||
    boxes.some((box, index) => box.type !== expectedTopLevelBoxes[index])
  ) {
    throw new Error('Unexpected AVIF top-level boxes');
  }

  const [fileType, metadata, mediaData] = boxes;
  const fileTypePayload = bytes.subarray(fileType.payloadStart, fileType.end);
  if (
    fileTypePayload.byteLength < 8 ||
    fileTypePayload.toString('ascii', 0, 4) !== 'avif'
  ) {
    throw new Error('AVIF asset has an invalid major brand');
  }
  if (metadata.end - metadata.payloadStart < 4)
    throw new Error('AVIF metadata box is empty');
  const metadataPayload = bytes.subarray(metadata.payloadStart, metadata.end);
  for (const marker of forbiddenMetadataMarkers) {
    if (metadataPayload.includes(marker))
      throw new Error(`AVIF contains forbidden metadata marker: ${marker}`);
  }
  const spatialExtents = [];
  let spatialOffset = 0;
  while (
    (spatialOffset = metadataPayload.indexOf('ispe', spatialOffset)) >= 0
  ) {
    if (spatialOffset < 4 || spatialOffset + 16 > metadataPayload.byteLength)
      throw new Error('Truncated AVIF spatial extent');
    const boxSize = metadataPayload.readUInt32BE(spatialOffset - 4);
    if (
      boxSize < 20 ||
      spatialOffset - 4 + boxSize > metadataPayload.byteLength
    ) {
      throw new Error('Invalid AVIF spatial extent box');
    }
    const width = metadataPayload.readUInt32BE(spatialOffset + 8);
    const height = metadataPayload.readUInt32BE(spatialOffset + 12);
    if (
      width === 0 ||
      height === 0 ||
      width > MAX_AVIF_DIMENSION ||
      height > MAX_AVIF_DIMENSION
    ) {
      throw new Error('AVIF spatial extent exceeds the icon boundary');
    }
    spatialExtents.push(`${width}x${height}`);
    spatialOffset += 4;
  }
  if (spatialExtents.length === 0)
    throw new Error('AVIF spatial extent is missing');
  if (new Set(spatialExtents).size !== 1)
    throw new Error('AVIF color and alpha dimensions do not match');
  if (mediaData.end <= mediaData.payloadStart)
    throw new Error('AVIF media data box is empty');
}
