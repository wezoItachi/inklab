import assert from 'node:assert/strict';
import { access, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repositoryRoot = fileURLToPath(new URL('../', import.meta.url));
const markdownLinkPattern = /!?\[[^\]]*\]\(\s*(<[^>]+>|[^\s)]+)/g;

async function collectMarkdownFiles(directory: string): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectMarkdownFiles(entryPath)));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      files.push(entryPath);
    }
  }
  return files;
}

async function collectRootMarkdownFiles(): Promise<string[]> {
  return (await readdir(repositoryRoot, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => path.join(repositoryRoot, entry.name));
}

function resolveLocalLink(
  sourceFile: string,
  rawTarget: string,
): string | null {
  const target = rawTarget.startsWith('<')
    ? rawTarget.slice(1, rawTarget.endsWith('>') ? -1 : undefined)
    : rawTarget;

  if (
    target.startsWith('#') ||
    target.startsWith('/') ||
    /^[a-z][a-z\d+.-]*:/i.test(target)
  ) {
    return null;
  }

  const fileTarget = target.split(/[?#]/, 1)[0];
  if (!fileTarget) return null;

  return path.resolve(path.dirname(sourceFile), decodeURIComponent(fileTarget));
}

void test('published Markdown keeps local links resolvable and external links encrypted', async () => {
  const documents = [
    ...(await collectRootMarkdownFiles()),
    ...(await collectMarkdownFiles(path.join(repositoryRoot, 'docs'))),
    ...(await collectMarkdownFiles(path.join(repositoryRoot, '.github'))),
    ...(await collectMarkdownFiles(path.join(repositoryRoot, 'database'))),
  ];
  const failures: string[] = [];

  for (const document of documents) {
    const source = await readFile(document, 'utf8');
    for (const match of source.matchAll(markdownLinkPattern)) {
      const unwrappedTarget = match[1].startsWith('<')
        ? match[1].slice(1, match[1].endsWith('>') ? -1 : undefined)
        : match[1];
      if (/^http:\/\//i.test(unwrappedTarget)) {
        failures.push(
          `${path.relative(repositoryRoot, document)}: insecure external link ${match[1]}`,
        );
        continue;
      }

      let resolved: string | null;
      try {
        resolved = resolveLocalLink(document, match[1]);
      } catch {
        failures.push(
          `${path.relative(repositoryRoot, document)}: invalid encoded link ${match[1]}`,
        );
        continue;
      }
      if (!resolved) continue;

      const relativeTarget = path.relative(repositoryRoot, resolved);
      if (relativeTarget.startsWith('..') || path.isAbsolute(relativeTarget)) {
        failures.push(
          `${path.relative(repositoryRoot, document)}: link escapes repository ${match[1]}`,
        );
        continue;
      }

      try {
        await access(resolved);
      } catch {
        failures.push(
          `${path.relative(repositoryRoot, document)}: missing ${relativeTarget}`,
        );
      }
    }
  }

  assert.deepEqual(failures, []);
});
