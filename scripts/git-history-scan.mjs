import { spawnSync } from 'node:child_process';

const commitMarker = '__INKLAB_HISTORY_COMMIT__';

export function findHistoryPatternMatches({ pattern, cwd = process.cwd() }) {
  const result = spawnSync(
    'git',
    [
      'log',
      '--all',
      '-m',
      `--format=${commitMarker}%H`,
      '--name-only',
      '-z',
      '-G',
      pattern,
      '--',
    ],
    {
      cwd,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      windowsHide: true,
    },
  );
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(result.stderr || `git log failed with ${result.status}`);

  let revision = null;
  const matches = new Map();
  for (const rawToken of result.stdout.split('\0')) {
    const token = rawToken.replace(/^\r?\n/, '');
    if (token.startsWith(commitMarker)) {
      revision = token.slice(commitMarker.length);
    } else if (revision && token) {
      matches.set(`${revision}\0${token}`, { revision, file: token });
    }
  }
  return [...matches.values()];
}
