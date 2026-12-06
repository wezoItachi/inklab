const TRANSIENT_UPSTREAM_STATUS = /^upstream (?:408|429|5\d\d)$/;
const MAX_ERROR_DESCRIPTION_LENGTH = 240;

function describeErrorPart(value: unknown) {
  if (value instanceof Error) return value.message;
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const code = (value as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  return String(value);
}

export function describeSalmonScheduleError(error: unknown) {
  const parts = [describeErrorPart(error)];
  if (error instanceof Error && error.cause !== undefined) {
    parts.push(describeErrorPart(error.cause));
    if (error.cause && typeof error.cause === 'object') {
      const code = (error.cause as { code?: unknown }).code;
      if (typeof code === 'string') parts.push(code);
    }
  }
  return [...new Set(parts)]
    .join(' · ')
    .replace(/[\p{Cc}\p{Cf}]+/gu, ' ')
    .trim()
    .slice(0, MAX_ERROR_DESCRIPTION_LENGTH);
}

export function isTransientSalmonScheduleError(error: unknown) {
  if (error instanceof TypeError) return true;
  if (error instanceof DOMException)
    return error.name === 'AbortError' || error.name === 'TimeoutError';
  return (
    error instanceof Error && TRANSIENT_UPSTREAM_STATUS.test(error.message)
  );
}

export async function fetchSalmonScheduleWithSingleRetry<T>(
  operation: () => Promise<T>,
  wait: () => Promise<void> = () =>
    new Promise((resolve) => setTimeout(resolve, 1_000)),
  onRetry: (error: unknown) => void = () => {},
) {
  try {
    return await operation();
  } catch (error) {
    if (!isTransientSalmonScheduleError(error)) throw error;
    onRetry(error);
    await wait();
    return operation();
  }
}
