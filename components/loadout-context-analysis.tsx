import type { Weapon } from '@/lib/weapon-catalog';
import type { EquippedAbilityTotal } from '@/lib/loadout-context-analysis';
import { buildLoadoutContextSections } from '@/lib/loadout-context-analysis';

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
  return (
    <>
      {sections.map((section, index) => (
        <details
          open={
            index === 0 ||
            section.metrics.some((metric) =>
              metricMatchesAbility(metric, selectedAbilityId),
            )
          }
          key={section.id}
        >
          <summary>
            <span>{section.title}</span>
            <b>{section.summary}</b>
          </summary>
          <div className="context-analysis-grid">
            {section.metrics.map((metric) => {
              const abilityId = metric.abilityId;
              const isPrimarySelected = metric.abilityId === selectedAbilityId;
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
      ))}
    </>
  );
}
