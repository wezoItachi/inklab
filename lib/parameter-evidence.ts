import sourceDocument from '../database/sources.json' with { type: 'json' };
import type { MainWeaponParameterField } from '../database/schema.ts';

type ParameterSourceRecord = {
  id: string;
  label: string;
  url?: string;
  sourceCommit?: string;
  checkedAt: string;
};

export type ParameterEvidenceReference = {
  label: string;
  checkedAt: string;
  href?: string;
  upstreamPath?: string;
};

const parameterSources = sourceDocument.sources as ParameterSourceRecord[];

const encodeRepositoryPath = (path: string) =>
  path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

export function getParameterEvidenceReference(
  field: MainWeaponParameterField,
): ParameterEvidenceReference | null {
  if (!field.sourceId) return null;
  const source = parameterSources.find(({ id }) => id === field.sourceId);
  if (!source) return null;

  const upstreamPath = field.upstreamPath;
  const repositoryPath = upstreamPath?.split('#', 1)[0];
  const safeSourceUrl = source.url?.startsWith('https://')
    ? source.url
    : undefined;
  const hasReviewableRepositoryPath =
    safeSourceUrl?.startsWith('https://github.com/') &&
    /^[a-z0-9][a-z0-9_./-]*$/i.test(repositoryPath ?? '') &&
    !repositoryPath?.split('/').includes('..') &&
    /^[a-f0-9]{40}$/.test(source.sourceCommit ?? '');
  const reviewableRepositoryPath = hasReviewableRepositoryPath
    ? repositoryPath
    : undefined;
  return {
    label: source.label,
    checkedAt: field.checkedAt ?? source.checkedAt,
    href: reviewableRepositoryPath
      ? `${safeSourceUrl}/blob/${source.sourceCommit}/${encodeRepositoryPath(reviewableRepositoryPath)}`
      : safeSourceUrl,
    upstreamPath,
  };
}
