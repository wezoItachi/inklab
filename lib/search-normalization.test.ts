import assert from 'node:assert/strict';
import test from 'node:test';
import {
  matchesSearchTokens,
  normalizeSearchText,
} from './search-normalization.ts';

void test('shared search normalization handles full-width text and whitespace', () => {
  assert.equal(normalizeSearchText('  ＩＳＳ　副省  '), 'iss 副省');
});

void test('shared search tokens can match across separate metadata fields', () => {
  assert.equal(matchesSearchTokens(['提升游速', '机动'], '机动 游速'), true);
  assert.equal(matchesSearchTokens(['提升游速', '机动'], '机动 副武'), false);
  assert.equal(matchesSearchTokens(['任意内容'], '　 '), true);
});
