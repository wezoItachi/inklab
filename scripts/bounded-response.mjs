export async function readBoundedResponseBytes(response, maxBytes, label) {
  if (!response.body) return Buffer.alloc(0);
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes)
        throw new Error(`${label} exceeds ${maxBytes} bytes`);
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks, size);
  } catch (error) {
    try {
      await reader.cancel();
    } catch {
      // Preserve the read or size error if canceling a broken stream also fails.
    }
    throw error;
  }
}
