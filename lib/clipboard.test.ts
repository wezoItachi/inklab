import assert from 'node:assert/strict';
import test from 'node:test';
import { copyTextToClipboard } from './clipboard.ts';

void test('clipboard writer succeeds without invoking the fallback', async () => {
  let copied = '';
  let fallbackCalls = 0;
  const result = await copyTextToClipboard('share-url', {
    clipboard: {
      writeText: async (text) => {
        copied = text;
      },
    },
    fallback: () => {
      fallbackCalls += 1;
      return true;
    },
  });
  assert.equal(result, true);
  assert.equal(copied, 'share-url');
  assert.equal(fallbackCalls, 0);
});

void test('browser clipboard is discovered when no writer is injected', async () => {
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    'navigator',
  );
  let copied = '';
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      clipboard: {
        writeText: async (text: string) => {
          copied = text;
        },
      },
    },
  });
  try {
    assert.equal(await copyTextToClipboard('auto-writer'), true);
    assert.equal(copied, 'auto-writer');
  } finally {
    if (navigatorDescriptor)
      Object.defineProperty(globalThis, 'navigator', navigatorDescriptor);
    else Reflect.deleteProperty(globalThis, 'navigator');
  }
});

void test('clipboard rejection falls back without losing the share text', async () => {
  let fallbackText = '';
  const result = await copyTextToClipboard('share-url', {
    clipboard: {
      writeText: () => Promise.reject(new Error('permission denied')),
    },
    fallback: (text) => {
      fallbackText = text;
      return true;
    },
  });
  assert.equal(result, true);
  assert.equal(fallbackText, 'share-url');
});

void test('clipboard timeout falls back instead of blocking sharing indefinitely', async () => {
  let fallbackText = '';
  const result = await copyTextToClipboard('share-url', {
    clipboard: {
      writeText: () => new Promise(() => {}),
    },
    fallback: (text) => {
      fallbackText = text;
      return true;
    },
    timeoutMs: 1,
  });
  assert.equal(result, true);
  assert.equal(fallbackText, 'share-url');
});

void test('concurrent share copies preserve invocation order', async () => {
  const writes: string[] = [];
  let releaseFirst: (() => void) | undefined;
  const clipboard = {
    writeText: (text: string) => {
      writes.push(text);
      if (text !== 'first') return Promise.resolve();
      return new Promise<void>((resolve) => {
        releaseFirst = resolve;
      });
    },
  };

  const first = copyTextToClipboard('first', { clipboard });
  const second = copyTextToClipboard('second', { clipboard });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(writes, ['first']);
  assert.ok(releaseFirst);
  releaseFirst();
  assert.deepEqual(await Promise.all([first, second]), [true, true]);
  assert.deepEqual(writes, ['first', 'second']);
});

void test('copy failure remains explicit when no method succeeds', async () => {
  assert.equal(
    await copyTextToClipboard('server-rendered-share', { clipboard: null }),
    false,
  );
  assert.equal(
    await copyTextToClipboard('share-url', {
      clipboard: null,
      fallback: () => false,
    }),
    false,
  );
  assert.equal(
    await copyTextToClipboard('share-url', {
      clipboard: null,
      fallback: () => {
        throw new Error('legacy copy failed');
      },
    }),
    false,
  );
});

void test('clipboard capability access failures fall back without poisoning the queue', async () => {
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    'navigator',
  );
  const hostileOptions = Object.defineProperty(
    {
      fallback: (text: string) => text === 'recovered',
    },
    'clipboard',
    {
      get() {
        throw new Error('clipboard discovery failed');
      },
    },
  );
  assert.equal(await copyTextToClipboard('recovered', hostileOptions), true);
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    get() {
      throw new Error('navigator blocked');
    },
  });
  try {
    assert.equal(
      await copyTextToClipboard('next', {
        fallback: (text) => text === 'next',
      }),
      true,
    );
  } finally {
    if (navigatorDescriptor)
      Object.defineProperty(globalThis, 'navigator', navigatorDescriptor);
    else Reflect.deleteProperty(globalThis, 'navigator');
  }
});

void test('legacy copy exceptions remain explicit and restore the active element', async () => {
  const documentDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    'document',
  );
  const htmlElementDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    'HTMLElement',
  );
  let focusRestored = false;
  let textareaRemoved = false;

  class FakeHTMLElement {
    focus() {
      focusRestored = true;
    }
  }
  const textarea = {
    value: '',
    readOnly: false,
    tabIndex: 0,
    style: { position: '', opacity: '' },
    setAttribute() {},
    select() {},
    remove() {
      textareaRemoved = true;
    },
  };
  const fakeDocument = {
    activeElement: new FakeHTMLElement(),
    createElement: () => textarea,
    body: { appendChild() {} },
    execCommand: () => {
      throw new Error('copy unavailable');
    },
  };

  Object.defineProperty(globalThis, 'HTMLElement', {
    configurable: true,
    value: FakeHTMLElement,
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: fakeDocument,
  });
  try {
    assert.equal(
      await copyTextToClipboard('share-url', { clipboard: null }),
      false,
    );
    assert.equal(textarea.value, 'share-url');
    assert.equal(textareaRemoved, true);
    assert.equal(focusRestored, true);
  } finally {
    if (documentDescriptor)
      Object.defineProperty(globalThis, 'document', documentDescriptor);
    else Reflect.deleteProperty(globalThis, 'document');
    if (htmlElementDescriptor)
      Object.defineProperty(globalThis, 'HTMLElement', htmlElementDescriptor);
    else Reflect.deleteProperty(globalThis, 'HTMLElement');
  }
});

void test('legacy selection failures still remove the temporary input', async () => {
  const documentDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    'document',
  );
  const htmlElementDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    'HTMLElement',
  );
  let focusRestored = false;
  let textareaRemoved = false;

  class FakeHTMLElement {
    focus() {
      focusRestored = true;
    }
  }
  const textarea = {
    value: '',
    readOnly: false,
    tabIndex: 0,
    style: { position: '', opacity: '' },
    setAttribute() {},
    select() {
      throw new Error('selection unavailable');
    },
    remove() {
      textareaRemoved = true;
    },
  };
  Object.defineProperty(globalThis, 'HTMLElement', {
    configurable: true,
    value: FakeHTMLElement,
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      activeElement: new FakeHTMLElement(),
      createElement: () => textarea,
      body: { appendChild() {} },
      execCommand: () => true,
    },
  });
  try {
    assert.equal(
      await copyTextToClipboard('share-url', { clipboard: null }),
      false,
    );
    assert.equal(textareaRemoved, true);
    assert.equal(focusRestored, true);
  } finally {
    if (documentDescriptor)
      Object.defineProperty(globalThis, 'document', documentDescriptor);
    else Reflect.deleteProperty(globalThis, 'document');
    if (htmlElementDescriptor)
      Object.defineProperty(globalThis, 'HTMLElement', htmlElementDescriptor);
    else Reflect.deleteProperty(globalThis, 'HTMLElement');
  }
});

void test('legacy cleanup failures do not replace a successful copy result', async () => {
  const documentDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    'document',
  );
  const htmlElementDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    'HTMLElement',
  );

  class FakeHTMLElement {
    focus() {
      throw new Error('focus blocked');
    }
  }
  const textarea = {
    value: '',
    readOnly: false,
    tabIndex: 0,
    style: { position: '', opacity: '' },
    setAttribute() {},
    select() {},
    remove() {
      throw new Error('remove blocked');
    },
  };
  Object.defineProperty(globalThis, 'HTMLElement', {
    configurable: true,
    value: FakeHTMLElement,
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      activeElement: new FakeHTMLElement(),
      createElement: () => textarea,
      body: { appendChild() {} },
      execCommand: () => true,
    },
  });
  try {
    assert.equal(
      await copyTextToClipboard('share-url', { clipboard: null }),
      true,
    );
  } finally {
    if (documentDescriptor)
      Object.defineProperty(globalThis, 'document', documentDescriptor);
    else Reflect.deleteProperty(globalThis, 'document');
    if (htmlElementDescriptor)
      Object.defineProperty(globalThis, 'HTMLElement', htmlElementDescriptor);
    else Reflect.deleteProperty(globalThis, 'HTMLElement');
  }
});
