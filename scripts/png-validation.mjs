const pngSignature = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
const ihdrType = Uint8Array.from([73, 72, 68, 82]);
const idatType = Uint8Array.from([73, 68, 65, 84]);
const iendType = Uint8Array.from([73, 69, 78, 68]);
const rejectedMetadataChunkTypes = new Set([
  'eXIf',
  'iCCP',
  'iTXt',
  'tEXt',
  'tIME',
  'zTXt',
]);
const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit += 1)
    crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  return crc >>> 0;
});

const bytesEqualAt = (bytes, expected, offset) =>
  expected.every((value, index) => bytes[offset + index] === value);

export function calculatePngCrc(bytes, start, end) {
  let crc = 0xffffffff;
  for (let index = start; index < end; index += 1)
    crc = crcTable[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function validatePngAsset(
  bytes,
  { maxDimension = 4096, maxPixels = 4_194_304 } = {},
) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 57)
    throw new Error('Invalid PNG header');
  if (!bytesEqualAt(bytes, pngSignature, 0))
    throw new Error('Invalid PNG signature');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(8) !== 13 || !bytesEqualAt(bytes, ihdrType, 12))
    throw new Error('Invalid PNG IHDR');
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (
    width < 1 ||
    height < 1 ||
    width > maxDimension ||
    height > maxDimension ||
    width * height > maxPixels
  )
    throw new Error(`Unsafe PNG dimensions: ${width}x${height}`);

  const bitDepth = bytes[24];
  const colorType = bytes[25];
  const validBitDepths = {
    0: [1, 2, 4, 8, 16],
    2: [8, 16],
    3: [1, 2, 4, 8],
    4: [8, 16],
    6: [8, 16],
  }[colorType];
  if (
    !validBitDepths?.includes(bitDepth) ||
    bytes[26] !== 0 ||
    bytes[27] !== 0 ||
    (bytes[28] !== 0 && bytes[28] !== 1)
  )
    throw new Error('Invalid PNG IHDR fields');

  let offset = 8;
  let sawIdat = false;
  let sawIend = false;
  while (offset < bytes.byteLength) {
    if (offset + 12 > bytes.byteLength) throw new Error('Truncated PNG chunk');
    const chunkLength = view.getUint32(offset);
    const typeOffset = offset + 4;
    const dataOffset = typeOffset + 4;
    if (chunkLength > bytes.byteLength - dataOffset - 4)
      throw new Error('Truncated PNG chunk data');
    const dataEnd = dataOffset + chunkLength;
    const chunkEnd = dataEnd + 4;
    if (
      ![0, 1, 2, 3].every((index) => {
        const value = bytes[typeOffset + index];
        return (value >= 65 && value <= 90) || (value >= 97 && value <= 122);
      })
    )
      throw new Error('Invalid PNG chunk type');
    const chunkType = String.fromCharCode(
      bytes[typeOffset],
      bytes[typeOffset + 1],
      bytes[typeOffset + 2],
      bytes[typeOffset + 3],
    );
    if (rejectedMetadataChunkTypes.has(chunkType))
      throw new Error(`PNG metadata chunk is not allowed: ${chunkType}`);
    if (calculatePngCrc(bytes, typeOffset, dataEnd) !== view.getUint32(dataEnd))
      throw new Error('Invalid PNG chunk CRC');
    if (offset === 8) {
      if (chunkLength !== 13 || !bytesEqualAt(bytes, ihdrType, typeOffset))
        throw new Error('Invalid PNG IHDR');
    } else if (bytesEqualAt(bytes, ihdrType, typeOffset)) {
      throw new Error('Duplicate PNG IHDR');
    }
    if (bytesEqualAt(bytes, idatType, typeOffset)) sawIdat = true;
    if (bytesEqualAt(bytes, iendType, typeOffset)) {
      if (!sawIdat || chunkLength !== 0 || chunkEnd !== bytes.byteLength)
        throw new Error('Invalid PNG IEND');
      sawIend = true;
      break;
    }
    offset = chunkEnd;
  }
  if (!sawIend) throw new Error('Missing PNG IEND');
  return { width, height };
}
