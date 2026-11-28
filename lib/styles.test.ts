import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

void test('every referenced CSS custom property is declared', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  const declared = new Set(
    [...stylesheet.matchAll(/(--[a-z0-9-]+)\s*:/gi)].map((match) => match[1]),
  );
  const referenced = new Set(
    [...stylesheet.matchAll(/var\((--[a-z0-9-]+)/gi)].map((match) => match[1]),
  );
  const missing = [...referenced].filter((name) => !declared.has(name)).sort();
  assert.deepEqual(missing, []);
});

void test('laboratory motion respects the browser reduction preference', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(stylesheet, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(stylesheet, /transition-duration:\s*0\.01ms !important/);
  assert.match(stylesheet, /animation-iteration-count:\s*1 !important/);
});

void test('high contrast mode preserves focus and selected controls', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(stylesheet, /@media \(forced-colors: active\)/);
  assert.match(stylesheet, /outline:\s*3px solid Highlight/);
  assert.match(stylesheet, /button\[aria-pressed='true'\]/);
});

void test('native disclosure controls receive the shared keyboard focus ring', () => {
  const stylesheet = readFileSync('app/globals.css', 'utf8');
  assert.match(
    stylesheet,
    /:where\([\s\S]*?summary,[\s\S]*?\):focus-visible\s*\{/,
  );
});
