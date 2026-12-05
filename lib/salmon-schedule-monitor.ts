const TRANSIENT_UPSTREAM_STATUS = /^upstream (?:408|429|5\d\d)$/;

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
