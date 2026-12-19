import { useState } from 'react';
import type { Weapon } from '@/lib/weapon-catalog';
import {
  buildLoadoutContextSections,
  filterLoadoutContextSections,
  summarizeLoadoutContextEvidence,
  type ContextMetricFilter,
  type EquippedAbilityTotal,
} from '@/lib/loadout-context-analysis';

const stateLabels = {
  verified: '已核对',
  'weapon-specific': '武器专属',
  equipped: '已装备',
  pending: '待核验',
  empty: '未投入',
} as const;

const evidenceLabels = {
  verified: '已核对',
  'weapon-specific': '武器专属',
  'fixed-rule': '已核对＋固定规则',
  pending: '待核验',
  'not-applicable': '无需计算',
} as const;

const evidenceFilters: readonly {
  id: ContextMetricFilter;
  label: string;
  count: (
    summary: ReturnType<typeof summarizeLoadoutContextEvidence>,
  ) => number;
}[] = [
  { id: 'all', label: '全部', count: ({ visible }) => visible },
  { id: 'equipped', label: '有投入', count: ({ equipped }) => equipped },
  { id: 'verified', label: '已核对', count: ({ verified }) => verified },
  {
    id: 'weapon-specific',
    label: '武器专属',
    count: ({ weaponSpecific }) => weaponSpecific,
  },
  { id: 'fixed-rule', label: '固定规则', count: ({ fixedRule }) => fixedRule },
  { id: 'pending', label: '待核验', count: ({ pending }) => pending },
] as const;

function metricMatchesAbility(
  metric: { abilityId?: string; relatedAbilityIds?: readonly string[] },
  selectedAbilityId: string,
) {
  return (
    metric.abilityId === selectedAbilityId ||
    metric.relatedAbilityIds?.includes(selectedAbilityId) === true
  );
}

export function LoadoutContextAnalysis({
  weapon,
  totals,
  selectedAbilityId,
  onSelectAbility,
}: {
  weapon: Weapon;
  totals: readonly EquippedAbilityTotal[];
  selectedAbilityId: string;
  onSelectAbility: (abilityId: string) => void;
}) {
  const sections = buildLoadoutContextSections(weapon, totals);
  const evidence = summarizeLoadoutContextEvidence(sections);
  const [evidenceFilter, setEvidenceFilter] =
    useState<ContextMetricFilter>('all');
  const selectedFilterCount =
    evidenceFilters.find(({ id }) => id === evidenceFilter)?.count(evidence) ??
    evidence.visible;
  const effectiveEvidenceFilter =
    evidenceFilter !== 'all' && selectedFilterCount === 0
      ? 'all'
      : evidenceFilter;
  const visibleSections = filterLoadoutContextSections(
    sections,
    effectiveEvidenceFilter,
  );
  const activeFilterLabel =
    evidenceFilters.find(({ id }) => id === effectiveEvidenceFilter)?.label ??
    '全部';
  return (
    <>
      <section
        className="context-evidence-overview"
        aria-label={`当前六区证据快照：${evidence.ready} 项证据可用，${evidence.equipped} 项有投入，${evidence.weaponSpecific} 项武器专属，${evidence.pending} 项待核验`}
      >
        <header>
          <div>
            <small>CONTEXT EVIDENCE</small>
            <strong>六区分析</strong>
          </div>
          <span>{evidence.ready} 项证据可用</span>
        </header>
        <p>
          六区和复制摘要仅按实装计算，不含曲线试算。证据数量不代表整把武器的研究进度。
        </p>
        <fieldset
          className="context-evidence-filters"
          aria-label="筛选六区分析指标"
        >
          <div>
            {evidenceFilters.map(({ id, label, count }) => {
              const metricCount = count(evidence);
              return (
                <button
                  type="button"
                  aria-pressed={effectiveEvidenceFilter === id}
                  disabled={id !== 'all' && metricCount === 0}
                  key={id}
                  onClick={() => setEvidenceFilter(id)}
                >
                  {label} <b>{metricCount}</b>
                </button>
              );
            })}
          </div>
        </fieldset>
        <p className="context-evidence-filter-status" aria-live="polite">
          当前显示：{activeFilterLabel} ·{' '}
          {visibleSections.reduce(
            (total, section) => total + section.metrics.length,
            0,
          )}{' '}
          项指标
        </p>
      </section>
      {visibleSections.map((section, index) => {
        const originalMetricCount =
          sections.find(({ id }) => id === section.id)?.metrics.length ??
          section.metrics.length;
        return (
          <details
            open={
              effectiveEvidenceFilter !== 'all' ||
              index === 0 ||
              section.metrics.some((metric) =>
                metricMatchesAbility(metric, selectedAbilityId),
              )
            }
            key={section.id}
          >
            <summary>
              <span>{section.title}</span>
              <b>
                {section.summary}
                {effectiveEvidenceFilter !== 'all' &&
                  ` · ${section.metrics.length}/${originalMetricCount} 项`}
              </b>
            </summary>
            <div className="context-analysis-grid">
              {section.metrics.map((metric) => {
                const abilityId = metric.abilityId;
                const isPrimarySelected =
                  metric.abilityId === selectedAbilityId;
                const isSelected = metricMatchesAbility(
                  metric,
                  selectedAbilityId,
                );
                return (
                  <article
                    className={`${metric.state}${isSelected ? ' selected' : ''}`}
                    key={metric.label}
                  >
                    <div className="context-metric-heading">
                      <small>{metric.label}</small>
                      <span
                        className="context-metric-states"
                        aria-label={
                          metric.state === 'equipped'
                            ? `配装状态：${stateLabels[metric.state]}；证据状态：${evidenceLabels[metric.evidenceState]}`
                            : `证据状态：${stateLabels[metric.state]}`
                        }
                      >
                        <em>{stateLabels[metric.state]}</em>
                        {metric.state === 'equipped' && (
                          <em className={`evidence-${metric.evidenceState}`}>
                            {evidenceLabels[metric.evidenceState]}
                          </em>
                        )}
                      </span>
                    </div>
                    <strong>{metric.value}</strong>
                    <p>{metric.note}</p>
                    {abilityId && (
                      <button
                        type="button"
                        className="context-analysis-link"
                        aria-pressed={isPrimarySelected}
                        onClick={() => onSelectAbility(abilityId)}
                      >
                        {isPrimarySelected
                          ? '当前正在分析'
                          : isSelected
                            ? '查看关联曲线'
                            : '查看单项分析'}
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          </details>
        );
      })}
    </>
  );
}
