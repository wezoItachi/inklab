import { copyFile, mkdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';

export async function prepareFilePromotion({
  source,
  destination,
  backupPath,
  transactionId,
}) {
  const temporaryDestination = `${destination}.${transactionId}.inklab-import`;
  await Promise.all([
    mkdir(path.dirname(destination), { recursive: true }),
    mkdir(path.dirname(backupPath), { recursive: true }),
  ]);
  let existed = true;
  try {
    await copyFile(source, temporaryDestination);
    try {
      await copyFile(destination, backupPath);
    } catch (error) {
      if (error?.code === 'ENOENT') existed = false;
      else throw error;
    }
    return {
      backupPath,
      destination,
      existed,
      temporaryDestination,
      transactionId,
    };
  } catch (error) {
    await rm(temporaryDestination, { force: true });
    throw error;
  }
}

export async function commitFilePromotions(plans) {
  const committed = [];
  try {
    if (
      new Set(plans.map(({ destination }) => destination)).size !== plans.length
    )
      throw new Error('File promotion destinations must be unique');
    for (const plan of plans) {
      await rename(plan.temporaryDestination, plan.destination);
      committed.push(plan);
    }
  } catch (promotionError) {
    const rollbackErrors = [];
    for (const plan of committed.reverse()) {
      try {
        if (!plan.existed) {
          await rm(plan.destination, { force: true });
          continue;
        }
        const rollbackTemporaryPath = `${plan.destination}.${plan.transactionId}.inklab-rollback`;
        try {
          await copyFile(plan.backupPath, rollbackTemporaryPath);
          await rename(rollbackTemporaryPath, plan.destination);
        } finally {
          await rm(rollbackTemporaryPath, { force: true });
        }
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    if (rollbackErrors.length)
      throw new AggregateError(
        [promotionError, ...rollbackErrors],
        'File promotion failed and rollback was incomplete',
      );
    throw promotionError;
  } finally {
    await discardFilePromotions(plans);
  }
}

export async function discardFilePromotions(plans) {
  await Promise.all(
    plans.map(({ temporaryDestination }) =>
      rm(temporaryDestination, { force: true }),
    ),
  );
}
