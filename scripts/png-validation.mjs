const pngSignature = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
const ihdrType = Uint8Array.from([73, 72, 68, 82]);

const bytesEqualAt = (bytes, expected, offset) =>
  expected.every((value, index) => bytes[offset + index] === value);

export function validatePngAsset(
  bytes,
  { maxDimension = 4096, maxPixels = 4_194_304 } = {},
) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 24)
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
  return { width, height };
}
