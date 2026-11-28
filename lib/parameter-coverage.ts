import type { ParameterVerificationStatus } from '../database/schema.ts';

export type ParameterCoverageCounts = Record<
  ParameterVerificationStatus,
  number
> & { total: number };

export function getParameterCoverageStats(summary: ParameterCoverageCounts) {
  const applicableTotal = summary.total - summary['not-applicable'];
  const incomplete = summary.pending + summary.demo;
  return {
    applicableTotal,
    incomplete,
    isComplete: incomplete === 0,
    verifiedPercent:
      applicableTotal === 0
        ? 100
        : Math.round((summary.verified / applicableTotal) * 100),
  };
}
