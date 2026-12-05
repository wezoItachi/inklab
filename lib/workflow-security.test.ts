import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const workflowDirectory = '.github/workflows';
const workflows = readdirSync(workflowDirectory)
  .filter((file) => /\.ya?ml$/i.test(file))
  .map((file) => ({
    file,
    source: readFileSync(`${workflowDirectory}/${file}`, 'utf8'),
  }));

void test('every GitHub Actions workflow keeps the repository permission boundary', () => {
  assert.ok(workflows.length > 0);
  for (const { file, source } of workflows) {
    assert.match(source, /^permissions:\s*$/m, `${file}: missing permissions`);
    assert.match(
      source,
      /^\s+contents: read\s*$/m,
      `${file}: repository contents must stay read-only`,
    );
    assert.doesNotMatch(source, /^\s*permissions:\s*write-all\s*$/m, file);
    assert.doesNotMatch(source, /^\s*contents:\s*write\s*$/m, file);
    const writePermissions = [
      ...source.matchAll(/^\s+([a-z-]+):\s*write\s*$/gm),
    ].map((match) => match[1]);
    assert.deepEqual(
      writePermissions,
      file === 'codeql.yml' ? ['security-events'] : [],
      `${file}: unexpected write permission`,
    );
    assert.doesNotMatch(source, /\bsecrets\.[A-Za-z_][A-Za-z\d_]*\b/, file);
    assert.doesNotMatch(
      source,
      /^\s*(?:pull_request_target|workflow_run|issue_comment):\s*$/m,
      `${file}: privileged event requires a separate security review`,
    );
  }
});

void test('every GitHub Actions job is bounded and every action is immutable', () => {
  for (const { file, source } of workflows) {
    const jobSection = source.split(/^jobs:\s*$/m)[1];
    assert.ok(jobSection, `${file}: missing jobs section`);
    const jobs = jobSection.match(/^\s{2}[a-zA-Z][\w-]*:\s*$/gm) ?? [];
    const timeouts = source.match(/^\s+timeout-minutes:\s*\d+\s*$/gm) ?? [];
    assert.ok(jobs.length > 0, `${file}: no jobs found`);
    assert.equal(
      timeouts.length,
      jobs.length,
      `${file}: every job needs a timeout`,
    );

    const actions = [...source.matchAll(/^\s*uses:\s*([^\s#]+)/gm)].map(
      (match) => match[1],
    );
    assert.ok(actions.length > 0, `${file}: no external actions found`);
    for (const action of actions)
      assert.match(
        action,
        /@[0-9a-f]{40}$/,
        `${file}: unpinned action ${action}`,
      );

    if (/uses:\s*actions\/checkout@/m.test(source)) {
      assert.match(
        source,
        /uses:\s*actions\/checkout@[0-9a-f]{40}[^\n]*\n\s+with:\s*\n(?:\s+[^\n]+\n)*?\s+persist-credentials:\s*false/m,
        `${file}: checkout must not retain credentials`,
      );
    }
  }
});
