import { withTimeout } from './promise-timeout.ts';

export type ClipboardWriter = {
  writeText: (text: string) => Promise<void>;
};

type CopyTextOptions = {
  clipboard?: ClipboardWriter | null;
  fallback?: (text: string) => boolean;
  timeoutMs?: number;
};

const DEFAULT_CLIPBOARD_TIMEOUT_MS = 2_000;
let copyQueue: Promise<void> = Promise.resolve();

async function writeClipboardWithTimeout(
  clipboard: ClipboardWriter,
  text: string,
  timeoutMs: number,
) {
  await withTimeout(
    clipboard.writeText(text),
    timeoutMs,
    'clipboard write timed out',
  );
}

function browserClipboard(): ClipboardWriter | null {
  try {
    return typeof navigator === 'undefined'
      ? null
      : (navigator.clipboard ?? null);
  } catch {
    return null;
  }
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

async function performCopyText(text: string, options: CopyTextOptions = {}) {
  let clipboard: ClipboardWriter | null = null;
  try {
    clipboard =
      'clipboard' in options ? (options.clipboard ?? null) : browserClipboard();
  } catch {
    // Capability access can throw in restricted or hostile embedded browsers.
  }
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

export function copyTextToClipboard(
  text: string,
  options: CopyTextOptions = {},
) {
  const operation = copyQueue.then(
    () => performCopyText(text, options),
    () => performCopyText(text, options),
  );
  copyQueue = operation.then(
    () => undefined,
    () => undefined,
  );
  return operation;
}
