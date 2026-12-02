import assert from 'node:assert/strict';
import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  commitFilePromotions,
  discardFilePromotions,
  prepareFilePromotion,
} from '../scripts/file-promotion-transaction.mjs';

async function createPlan(
  root: string,
  name: string,
  sourceText: string,
  destinationText?: string,
) {
  const source = path.join(root, 'sources', name);
  const destination = path.join(root, 'live', name);
  const backupPath = path.join(root, 'backups', name);
  await mkdir(path.dirname(source), { recursive: true });
  await writeFile(source, sourceText);
  if (destinationText !== undefined) {
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, destinationText);
  }
  return prepareFilePromotion({
    source,
    destination,
    backupPath,
    transactionId: 'test-transaction',
  });
}

void test('file promotion commits a prepared replacement set', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'inklab-promotion-'));
  try {
    const plans = await Promise.all([
      createPlan(root, 'existing.png', 'new existing', 'old existing'),
      createPlan(root, 'new.png', 'brand new'),
    ]);
    await commitFilePromotions(plans);
    assert.equal(
      await readFile(path.join(root, 'live', 'existing.png'), 'utf8'),
      'new existing',
    );
    assert.equal(
      await readFile(path.join(root, 'live', 'new.png'), 'utf8'),
      'brand new',
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

void test('file promotion restores every committed file after a later failure', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'inklab-promotion-'));
  try {
    const plans = [
      await createPlan(root, 'existing.png', 'new existing', 'old existing'),
      await createPlan(root, 'new.png', 'brand new'),
      await createPlan(root, 'blocked.png', 'cannot commit'),
    ];
    await mkdir(plans[2].destination, { recursive: true });

    await assert.rejects(() => commitFilePromotions(plans));
    assert.equal(
      await readFile(path.join(root, 'live', 'existing.png'), 'utf8'),
      'old existing',
    );
    await assert.rejects(() => access(path.join(root, 'live', 'new.png')));
    for (const plan of plans)
      await assert.rejects(() => access(plan.temporaryDestination));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

void test('prepared promotion files can be discarded before commit', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'inklab-promotion-'));
  try {
    const plans = [await createPlan(root, 'pending.png', 'not committed')];
    await discardFilePromotions(plans);
    await assert.rejects(() => access(plans[0].temporaryDestination));
    await assert.rejects(() => access(plans[0].destination));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

void test('file promotion rejects duplicate live destinations before commit', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'inklab-promotion-'));
  try {
    const first = await createPlan(
      root,
      'duplicate.png',
      'first replacement',
      'original',
    );
    const secondSource = path.join(root, 'sources', 'second.png');
    await writeFile(secondSource, 'second replacement');
    const second = await prepareFilePromotion({
      source: secondSource,
      destination: first.destination,
      backupPath: path.join(root, 'backups', 'second.png'),
      transactionId: 'second-transaction',
    });
    await assert.rejects(
      () => commitFilePromotions([first, second]),
      /destinations must be unique/,
    );
    assert.equal(await readFile(first.destination, 'utf8'), 'original');
    for (const plan of [first, second])
      await assert.rejects(() => access(plan.temporaryDestination));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

void test('failed promotion preparation removes its temporary replacement', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'inklab-promotion-'));
  try {
    const source = path.join(root, 'source.png');
    const destination = path.join(root, 'live', 'blocked.png');
    await writeFile(source, 'replacement');
    await mkdir(destination, { recursive: true });
    const temporaryDestination = `${destination}.test-transaction.inklab-import`;
    await assert.rejects(() =>
      prepareFilePromotion({
        source,
        destination,
        backupPath: path.join(root, 'backups', 'blocked.png'),
        transactionId: 'test-transaction',
      }),
    );
    await assert.rejects(() => access(temporaryDestination));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
