import assert from 'node:assert/strict';
import test from 'node:test';
import { tryReplaceHistoryUrl } from './browser-history.ts';

void test('history replacement reports success without changing the target', () => {
  let nextUrl = '';
  const result = tryReplaceHistoryUrl(
    {
      replaceState(_data, _unused, url) {
        nextUrl = String(url);
      },
    },
    '/?v=1#lab',
  );
  assert.equal(result, true);
  assert.equal(nextUrl, '/?v=1#lab');
});

void test('history replacement contains restricted-browser exceptions', () => {
  assert.equal(
    tryReplaceHistoryUrl(
      {
        replaceState() {
          throw new DOMException('blocked', 'SecurityError');
        },
      },
      '/?v=1#lab',
    ),
    false,
  );
});
