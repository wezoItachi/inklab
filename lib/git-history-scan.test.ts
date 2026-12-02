import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { findHistoryPatternMatches } from '../scripts/git-history-scan.mjs';

function git(cwd: string, ...args: string[]) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    windowsHide: true,
  }).trim();
}

void test('history scan catches both introduction and removal of sensitive text', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'inklab-history-scan-'));
  try {
    git(root, 'init', '--quiet');
    git(root, 'config', 'user.name', 'INKLAB Test');
    git(root, 'config', 'user.email', 'inklab-test@example.invalid');
    git(root, 'config', 'core.autocrlf', 'false');
    await mkdir(path.join(root, 'docs'));
    await writeFile(path.join(root, 'README.md'), 'safe\n');
    git(root, 'add', 'README.md');
    git(root, 'commit', '--quiet', '-m', 'safe root');

    const leakPath = path.join(root, 'docs', 'temporary.md');
    const tokenPrefix = ['github', 'pat'].join('_');
    await writeFile(
      leakPath,
      `token: ${tokenPrefix}_${'abcdefghijklmnopqrst'}\n`,
    );
    git(root, 'add', 'docs/temporary.md');
    git(root, 'commit', '--quiet', '-m', 'introduce leak');
    const introduction = git(root, 'rev-parse', 'HEAD');

    await rm(leakPath);
    git(root, 'add', '--all');
    git(root, 'commit', '--quiet', '-m', 'remove leak');
    const removal = git(root, 'rev-parse', 'HEAD');

    const matches = findHistoryPatternMatches({
      cwd: root,
      pattern: `${tokenPrefix}_[A-Za-z0-9_]{20,}`,
    });
    assert.deepEqual(
      matches.map(({ revision, file }) => ({ revision, file })),
      [
        { revision: removal, file: 'docs/temporary.md' },
        { revision: introduction, file: 'docs/temporary.md' },
      ],
    );
    assert.deepEqual(
      findHistoryPatternMatches({ cwd: root, pattern: 'not_present_123' }),
      [],
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
