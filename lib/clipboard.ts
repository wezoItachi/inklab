export type ClipboardWriter = {
  writeText: (text: string) => Promise<void>;
};

type CopyTextOptions = {
  clipboard?: ClipboardWriter | null;
  fallback?: (text: string) => boolean;
  timeoutMs?: number;
};

const DEFAULT_CLIPBOARD_TIMEOUT_MS = 2_000;

async function writeClipboardWithTimeout(
  clipboard: ClipboardWriter,
  text: string,
  timeoutMs: number,
) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      clipboard.writeText(text),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error('clipboard write timed out')),
          Math.max(0, timeoutMs),
        );
      }),
    ]);
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
  }
}

function browserClipboard(): ClipboardWriter | null {
  return typeof navigator === 'undefined'
    ? null
    : (navigator.clipboard ?? null);
}

function legacyCopyText(text: string) {
  if (typeof document === 'undefined') return false;
  const activeElement =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.readOnly = true;
  textarea.tabIndex = -1;
  textarea.setAttribute('aria-hidden', 'true');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  let appended = false;
  try {
    document.body.appendChild(textarea);
    appended = true;
    textarea.select();
    // oxlint-disable-next-line typescript/no-deprecated -- Intentional fallback for browsers that deny the modern Clipboard API.
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    try {
      if (appended) textarea.remove();
    } catch {
      // A hostile DOM shim must not prevent the original focus from returning.
    }
    try {
      activeElement?.focus({ preventScroll: true });
    } catch {
      // Focus restoration is best effort and must not turn a copy result into an exception.
    }
  }
}

export async function copyTextToClipboard(
  text: string,
  options: CopyTextOptions = {},
) {
  const clipboard =
    'clipboard' in options ? options.clipboard : browserClipboard();
  if (clipboard) {
    try {
      await writeClipboardWithTimeout(
        clipboard,
        text,
        options.timeoutMs ?? DEFAULT_CLIPBOARD_TIMEOUT_MS,
      );
      return true;
    } catch {
      // Permission-denied and embedded browsers can still support the legacy path.
    }
  }
  try {
    return (options.fallback ?? legacyCopyText)(text);
  } catch {
    return false;
  }
}
