import { Check, ArrowRight, ArrowLeftRight, ChevronRight } from 'lucide-react';
import { getAbility, abilityParts } from '@/lib/abilities';
import {
  compareLoadouts,
  type ComparisonReference,
} from '@/lib/loadout-comparison';
import type { ComparisonProps } from './loadout-comparison';
import { AbilityIcon } from './ability-icon';

function SlotValue({ id }: { id: string | null }) {
  if (!id) return <span>空槽</span>;
  const ability = getAbility(id);
  return (
    <span title={ability?.name}>
      <AbilityIcon small ability={ability} />
      {ability?.short}
    </span>
  );
}

export default function ComparisonResults({
  weapon,
  reference,
  current,
  onEdit,
  onSwap,
  onEnd,
  onAnalyze,
}: Omit<ComparisonProps, 'onPin' | 'recommendations' | 'reference'> & {
  reference: ComparisonReference;
}) {
  const { before, after, changes, rows } = compareLoadouts(
    weapon,
    reference.slots,
    current.slots,
  );
  return (
    <>
      <div className="comparison-pair" aria-live="polite" aria-atomic="true">
        {[before, after].map(({ used, effective }, i) => (
          <div key={i}>
            <small>
              {i ? '当前' : '对照'} · {used} AP
              {used !== effective ? ' / 生效 ' + effective + ' AP' : ''}
            </small>
            <strong>{i ? current.name : reference.name}</strong>
          </div>
        ))}
      </div>
      <div className="comparison-tools">
        <button type="button" onClick={onEdit}>
          继续编辑
        </button>
        <button
          type="button"
          onClick={onSwap}
          disabled={!changes.length}
          title="将对照装入槽位，当前配装保留为新对照"
        >
          <ArrowLeftRight size={15} />
          互换配装
        </button>
        <button type="button" onClick={onEnd}>
          结束对比
        </button>
      </div>
      {!changes.length ? (
        <p>两套配装相同。试着替换一颗碎片，再点快捷栏的「对比」。</p>
      ) : (
        <details className="comparison-slots" open={!rows.length}>
          <summary>{changes.length} 个槽位不同 · 查看替换明细</summary>
          {changes.map(({ index, before: oldId, after: newId }) => (
            <div key={index}>
              <b>
                {abilityParts[Math.floor(index / 4)].label}
                {index % 4 === 0 ? '主槽' : '追加 ' + (index % 4)}
              </b>
              <SlotValue id={oldId} />
              <ArrowRight size={16} aria-label="换成" />
              <SlotValue id={newId} />
            </div>
          ))}
        </details>
      )}
      {!!changes.length && !rows.length && (
        <p>只有槽位排列变化，生效 AP 与已计算的效果相同。</p>
      )}
      {!!rows.length && (
        <>
          <p>
            对照 → 当前 · 按实际装备计算，不含曲线试算。点击能力查看当前分析。
          </p>
          {rows.map(({ ability, from, to, metrics, rule }) => (
            <article key={ability.id}>
              <button type="button" onClick={() => onAnalyze(ability.id)}>
                <AbilityIcon small ability={ability} />
                <strong>{ability.short}</strong>
                <span>
                  {rule
                    ? to
                      ? '新装备'
                      : '已移除'
                    : from === to
                      ? '固定修正'
                      : from + ' → ' + to + ' AP'}
                </span>
                <ChevronRight size={16} />
              </button>
              {rule ? (
                <p>
                  {rule.activation} · {rule.target}
                </p>
              ) : !metrics.length ? (
                <p>当前套装的相关参数待核验，仅比较投入。</p>
              ) : (
                metrics.map(
                  ({ label, before: left, after: right, delta }, i) => (
                    <div key={i} className="comparison-line">
                      <span>{label}</span>
                      {left === right ? (
                        <b>
                          <Check size={14} />
                          仍为 {right}
                        </b>
                      ) : (
                        <b>
                          {left} <ArrowRight size={14} aria-label="变为" />{' '}
                          <strong>{right}</strong>
                          {delta && (
                            <span className="comparison-delta">{delta}</span>
                          )}
                        </b>
                      )}
                    </div>
                  ),
                )
              )}
            </article>
          ))}
        </>
      )}
      <p>
        仅在本页保留对照。互换会更新当前配装及本机记录，分享与导出只包含当前配装。
      </p>
    </>
  );
}
