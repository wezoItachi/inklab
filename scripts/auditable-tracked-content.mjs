import { readFileSync } from 'node:fs';

const allowedBinaryAssets = [
  /^public\/assets\/abilities\/[A-Z0-9-]+\.avif$/,
  /^public\/assets\/weapons\/(?:main|sub|special)\/[a-z0-9.-]+\.png$/,
];
const utf8Decoder = new TextDecoder('utf-8', { fatal: true });

export function readAuditableTrackedContent(file, sourcePath = file) {
  const bytes = readFileSync(sourcePath);
  if (allowedBinaryAssets.some((pattern) => pattern.test(file))) return null;
  let content;
  try {
    content = utf8Decoder.decode(bytes);
  } catch {
    throw new Error('包含未登记的非 UTF-8 二进制内容');
  }
  if (content.includes('\0')) throw new Error('包含未登记的 NUL 二进制内容');
  return content;
}
