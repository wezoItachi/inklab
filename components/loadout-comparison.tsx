import { lazy } from 'react';
import { ChevronRight, Pin } from 'lucide-react';
import { getAbility } from '@/lib/abilities';
import { calculateEffectiveAbilityTotals, totalAp } from '@/lib/loadouts';
import type { ComparisonReference } from '@/lib/loadout-comparison';
import type { SystemRecommendation } from '@/lib/system-recommendations';
import type { Weapon } from '@/lib/weapon-catalog';
import { AbilityIcon } from './ability-icon';

export type ComparisonProps = {
  weapon: Weapon;
  current: ComparisonReference;
  reference?: ComparisonReference;
  recommendations: readonly SystemRecommendation[];
  onPin: (choice: ComparisonReference, edit: boolean) => void;
  onEnd: () => void;
  onSwap: () => void;
  onEdit: () => void;
  onAnalyze: (abilityId: string) => void;
};

function ChoiceIcons({ choice }: { choice: ComparisonReference }) {
  const totals = calculateEffectiveAbilityTotals(choice.slots);
  if (!totals.length) return <span>空配装 · 0 AP</span>;
  return (
    <span className="comparison-icons">
      {totals.map(({ id, ap }) => {
        const ability = getAbility(id);
        return (
          <span key={id} title={ability?.name}>
            <AbilityIcon small ability={ability} />
            <span className="visually-hidden">{ability?.name}</span>
            {ap}
          </span>
        );
      })}
    </span>
  );
}

const ComparisonResults = lazy(() => import('./comparison-results'));

export function LoadoutComparison({
  weapon,
  current,
  reference,
  recommendations,
  onPin,
  onEnd,
  onSwap,
  onEdit,
  onAnalyze,
}: ComparisonProps) {
  if (!reference) {
    return (
      <>
        <p>
          先固定一套配装，再换碎片查看收益。每把武器单独对比，刷新页面后清除。
        </p>
        <button
          type="button"
          className="compare-choice current"
          onClick={() => onPin(current, true)}
        >
          <strong>
            <Pin size={16} />
            固定当前配装 · {totalAp(current.slots)} AP
          </strong>
          <ChoiceIcons choice={current} />
        </button>
        <h3>或选一套系统建议作对照</h3>
        {recommendations.map((template) => {
          const choice = {
            name: template.name,
            slots: template.slots,
            focus: template.focusAbilityId,
          };
          return (
            <button
              type="button"
              key={template.id}
              className="compare-choice"
              onClick={() => onPin(choice, false)}
            >
              <strong>
                {template.name}
                <ChevronRight size={16} />
              </strong>
              <ChoiceIcons choice={choice} />
            </button>
          );
        })}
        <p>选择对照不会替换当前槽位。图标旁的数字为生效 AP。</p>
      </>
    );
  }

  return (
    <ComparisonResults
      {...{ weapon, current, reference, onEnd, onSwap, onEdit, onAnalyze }}
    />
  );
}
