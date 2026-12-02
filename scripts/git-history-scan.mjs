import { spawnSync } from 'node:child_process';

const commitMarker = '__INKLAB_HISTORY_COMMIT__';

function runGit(cwd, args) {
  const result = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(
      result.stderr || `git ${args[0]} failed with ${result.status}`,
    );
  return result.stdout;
}

export function getHistoryCommitMessages({ cwd = process.cwd() } = {}) {
  const tokens = runGit(cwd, ['log', '--all', '--format=%H%x00%B%x00']).split(
    '\0',
  );
  const entries = [];
  for (let index = 0; index + 1 < tokens.length; index += 2) {
    const revision = tokens[index].trim();
    if (!revision) continue;
    entries.push({ revision, message: tokens[index + 1] });
  }
  return entries;
}

export function getHistoryFileNames({ cwd = process.cwd() } = {}) {
  return [
    ...new Set(
      runGit(cwd, ['log', '--all', '--name-only', '-z', '--pretty=format:'])
        .split('\0')
        .filter((file) => file.length > 0),
    ),
  ];
}

export function findHistoryPatternMatches({ pattern, cwd = process.cwd() }) {
  const output = runGit(cwd, [
    'log',
    '--all',
    '-m',
    `--format=${commitMarker}%H`,
    '--name-only',
    '-z',
    '-G',
    pattern,
    '--',
  ]);

  let revision = null;
  const matches = new Map();
  for (const rawToken of output.split('\0')) {
    const token = rawToken.replace(/^\r?\n/, '');
    if (token.startsWith(commitMarker)) {
      revision = token.slice(commitMarker.length);
    } else if (revision && token) {
      matches.set(`${revision}\0${token}`, { revision, file: token });
    }
  }
  return [...matches.values()];
}
