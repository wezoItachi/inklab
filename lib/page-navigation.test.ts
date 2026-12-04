import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getNestedPageAnchorId,
  getPageHash,
  getPageTitle,
  LOCAL_LAB_MODE_KEY,
  pageIds,
  parseSavedLabMode,
  parsePageHash,
  resolveInitialLabMode,
} from './page-navigation.ts';

void test('page hashes resolve every public Web section', () => {
  assert.equal(parsePageHash('#lab'), 'lab');
  assert.equal(parsePageHash('#salmon'), 'salmon');
  assert.equal(parsePageHash('#wiki'), 'wiki');
  assert.equal(parsePageHash('#library'), 'library');
  assert.equal(parsePageHash('#motion'), 'motion');
  assert.equal(parsePageHash('#salmon-event-mudmouth'), 'salmon');
});

void test('page hash parsing is tolerant and safely defaults to the laboratory', () => {
  assert.equal(parsePageHash(' #SALMON '), 'salmon');
  assert.equal(parsePageHash(''), 'lab');
  assert.equal(parsePageHash('#unknown'), 'lab');
});

void test('nested page anchors stay inside their owning section', () => {
  assert.equal(
    getNestedPageAnchorId('#salmon-event-mudmouth'),
    'salmon-event-mudmouth',
  );
  assert.equal(getNestedPageAnchorId('#salmon'), null);
  assert.equal(getNestedPageAnchorId('#unknown'), null);
});

void test('page hash generation keeps section links stable', () => {
  assert.equal(getPageHash('lab'), '#lab');
  assert.equal(getPageHash('library'), '#library');
});

void test('every public section receives a distinct browser title', () => {
  const titles = pageIds.map((page) => getPageTitle(page));
  assert.equal(new Set(titles).size, pageIds.length);
  for (const title of titles) assert.match(title, /INKLAB/);
});

void test('shared gear planning has its own browser title', () => {
  assert.equal(getPageTitle('lab', 'planner'), '通用装备规划 · INKLAB');
  assert.notEqual(getPageTitle('lab', 'planner'), getPageTitle('lab'));
});

void test('saved laboratory mode accepts only known local values', () => {
  assert.equal(LOCAL_LAB_MODE_KEY, 'inklab:lab-mode:v1');
  assert.equal(parseSavedLabMode('planner'), 'planner');
  assert.equal(parseSavedLabMode('single'), 'single');
  assert.equal(parseSavedLabMode('wiki'), null);
  assert.equal(parseSavedLabMode(null), null);
});

void test('a valid shared loadout always takes priority over the saved laboratory mode', () => {
  assert.equal(resolveInitialLabMode('planner', true), 'single');
  assert.equal(resolveInitialLabMode('planner', false), 'planner');
  assert.equal(resolveInitialLabMode('wiki', false), 'single');
  assert.equal(resolveInitialLabMode(null, false), 'single');
});
