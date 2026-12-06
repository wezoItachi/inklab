'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Check,
  ClipboardCopy,
  Layers,
  Link2,
  Plus,
  X,
} from 'lucide-react';
import { WeaponPicker } from '@/components/weapon-picker';
import { abilities } from '@/lib/abilities';
import { copyTextToClipboard } from '@/lib/clipboard';
import { DATA_VERSION } from '@/lib/data-release';
import { getMainWeaponAssetUrl } from '@/lib/weapon-assets';
import {
  buildUniversalGearPlan,
  createDefaultUniversalPlannerViewState,
  isDefaultUniversalPlannerViewState,
  UNIVERSAL_PLANNER_MODEL_VERSION,
  type PlannerGoal,
  type UniversalPlannerViewState,
} from '@/lib/universal-planner';
import { buildUniversalPlannerTextSummary } from '@/lib/universal-planner-summary';
import { buildUniversalPlannerShareUrl } from '@/lib/universal-planner-share';
import {
  getWeapon,
  getWeaponDisplayRole,
  weapons,
  type Weapon,
} from '@/lib/weapon-catalog';
import type { WeaponPickerItem } from '@/lib/weapon-picker';

const pickerItems: readonly WeaponPickerItem[] = weapons.map((weapon) => ({
  id: weapon.id,
  name: weapon.name,
  family: weapon.family,
  badge: weapon.badge,
  imageUrl: getMainWeaponAssetUrl(weapon.id),
  meta: `${weapon.sub.name} · ${weapon.special}`,
  tags: [getWeaponDisplayRole(weapon)],
}));

const goals: ReadonlyArray<{
  id: PlannerGoal;
  label: string;
  description: string;
}> = [
  {
    id: 'shared-slots',
    label: '共通槽最多',
    description: '优先选择主能力与三个小技能中完全相同槽位最多的部位。',
  },
  {
    id: 'main-conflict',
    label: '主能力冲突最少',
    description: '优先减少需要分别制作的主能力版本，再比较共通小技能。',
  },
  {
    id: 'verified-first',
    label: '已核验优先',
    description: '优先选择正式接入 AP 曲线的共通槽，再比较整体共通度。',
  },
];

const abilityShort = (id: string) =>
  abilities.find((ability) => ability.id === id)?.short ?? id;

export function UniversalPlanner({
  onOpenWeapon,
  state,
  onStateChange,
  persistenceStatus,
  importedDataVersion,
  importedModelVersion,
  importedSource,
}: {
  onOpenWeapon: (weaponId: string) => void;
  state: UniversalPlannerViewState;
  onStateChange: (state: UniversalPlannerViewState) => void;
  persistenceStatus: 'checking' | 'available' | 'unavailable';
  importedDataVersion: string | null;
  importedModelVersion: string | null;
  importedSource: 'link' | 'browser' | null;
}) {
  const { selectedIds, goal, selectedPartId } = state;
  const selectedWeapons = useMemo(
    () => selectedIds.map((id) => getWeapon(id)),
    [selectedIds],
  );
  const availablePickerItems = useMemo(
    () => pickerItems.filter(({ id }) => !selectedIds.includes(id)),
    [selectedIds],
  );
  const plan = useMemo(
    () => buildUniversalGearPlan(selectedWeapons, goal, selectedPartId),
    [goal, selectedPartId, selectedWeapons],
  );
  const goalLabel = goals.find((item) => item.id === goal)?.label ?? goal;
  const goalDescription =
    goals.find((item) => item.id === goal)?.description ?? '';

  const addWeapon = (id: string) => {
    if (selectedIds.includes(id) || selectedIds.length >= 5) return;
    onStateChange({ ...state, selectedIds: [...selectedIds, id] });
  };
  const removeWeapon = (id: string) => {
    if (selectedIds.length <= 2) return;
    onStateChange({
      ...state,
      selectedIds: selectedIds.filter((item) => item !== id),
    });
    window.requestAnimationFrame(() => {
      document.querySelector<HTMLButtonElement>('.planner-add-weapon')?.focus();
    });
  };
  const restoreDefaultState = () => {
    onStateChange(createDefaultUniversalPlannerViewState());
    window.requestAnimationFrame(() => {
      document.querySelector<HTMLButtonElement>('.planner-add-weapon')?.focus();
    });
  };
  const restoreRecommendedPart = () => {
    onStateChange({ ...state, selectedPartId: null });
    window.requestAnimationFrame(() => {
      document
        .querySelector<HTMLButtonElement>('.planner-part-list button.active')
        ?.focus();
    });
  };

  return (
    <section className="workspace planner-page">
      <div className="intro">
        <div>
          <em>SHARED GEAR / 002</em>
          <h1>多武器通用装备规划</h1>
          <p>比较现有系统建议，找出可以共用的装备槽与主能力冲突。</p>
        </div>
        <span
          className="version-pill"
          aria-label={`实时比较 ${selectedWeapons.length} 把武器，规划规则 ${UNIVERSAL_PLANNER_MODEL_VERSION}`}
        >
          实时比较 · {selectedWeapons.length} 把武器 · 规则{' '}
          {UNIVERSAL_PLANNER_MODEL_VERSION}
        </span>
      </div>
      <div className="planner-grid">
        <section className="planner-controls">
          {importedDataVersion &&
          (importedDataVersion !== DATA_VERSION ||
            importedModelVersion !== UNIVERSAL_PLANNER_MODEL_VERSION) ? (
            <output className="planner-version-warning">
              此{importedSource === 'browser' ? '浏览器规划' : '规划链接'}
              记录于数据 Ver. {importedDataVersion}／规则{' '}
              {importedModelVersion ?? '未记录'}；当前按数据 Ver. {DATA_VERSION}
              ／规则 {UNIVERSAL_PLANNER_MODEL_VERSION}{' '}
              的系统建议重新计算。首次修改武器、排序目标或检查部位后，此提示会消失。
            </output>
          ) : null}
          <Title n="01" text="选择要比较的武器">
            <WeaponPicker
              items={availablePickerItems}
              value=""
              onChange={addWeapon}
              title="添加比较武器"
              description="最多同时比较五把武器；已加入的武器不会重复添加。"
              triggerClassName="planner-add-weapon"
              triggerLabel={
                selectedIds.length >= 5 ? '已达到五把武器上限' : '添加武器'
              }
              triggerTitle={
                selectedIds.length >= 5 ? '最多同时比较五把武器' : undefined
              }
              closeFocusFallbackSelector=".planner-selected-weapon:last-child > button:not(:disabled)"
              disabled={selectedIds.length >= 5}
              trigger={
                <>
                  <Plus size={14} /> 添加武器
                </>
              }
            />
          </Title>
          <div className="weapon-list">
            {selectedWeapons.map((weapon) => (
              <SelectedWeapon
                key={weapon.id}
                weapon={weapon}
                removable={selectedWeapons.length > 2}
                onRemove={() => removeWeapon(weapon.id)}
              />
            ))}
          </div>
          <p
            className={`planner-limit planner-persistence-${persistenceStatus}`}
            aria-live="polite"
            aria-atomic="true"
          >
            至少保留 2 把，最多 5
            把。比较依据是每把武器当前的“主武基础型”系统建议；
            {persistenceStatus === 'checking'
              ? '正在读取此浏览器中的规划条件。'
              : persistenceStatus === 'available'
                ? '武器、排序目标与手动检查部位已保存在此浏览器。'
                : '本地存储不可用，刷新后会恢复示例组合。'}
          </p>
          {!isDefaultUniversalPlannerViewState(state) ? (
            <button
              type="button"
              className="planner-reset-state"
              onClick={restoreDefaultState}
            >
              恢复示例武器与默认排序
            </button>
          ) : null}
          <Title n="02" text="排序目标">
            <small>只改变候选部位排序，不改变原始建议</small>
          </Title>
          <div className="goal-pills">
            {goals.map((item) => (
              <button
                type="button"
                className={goal === item.id ? 'active' : ''}
                aria-pressed={goal === item.id}
                onClick={() => {
                  onStateChange({
                    ...state,
                    goal: item.id,
                    selectedPartId: null,
                  });
                }}
                key={item.id}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p
            className="planner-goal-note"
            aria-live="polite"
            aria-atomic="true"
          >
            <b>{goalLabel}</b>
            {goalDescription}
          </p>
          <Title n="03" text="三个部位的比较结果">
            <small>共通槽包含相同主能力和相同小技能</small>
          </Title>
          <div className="planner-part-list">
            {plan.candidates.map((candidate) => (
              <button
                type="button"
                className={
                  plan.candidate?.partId === candidate.partId ? 'active' : ''
                }
                key={candidate.partId}
                aria-pressed={plan.candidate?.partId === candidate.partId}
                aria-label={`${candidate.partLabel}，${candidate.commonSlotCount}/4 共通槽，${candidate.mainAbilityIds.length} 种主能力${selectedPartId === candidate.partId ? '；再次点击返回系统推荐部位' : '；点击手动检查此部位'}`}
                title={
                  selectedPartId === candidate.partId
                    ? '再次点击返回系统推荐部位'
                    : '手动检查此部位'
                }
                onClick={() =>
                  onStateChange({
                    ...state,
                    selectedPartId:
                      selectedPartId === candidate.partId
                        ? null
                        : candidate.partId,
                  })
                }
              >
                <b>{candidate.partLabel}</b>
                <span>{candidate.commonSlotCount}/4 共通槽</span>
                <small>{candidate.mainAbilityIds.length} 种主能力</small>
              </button>
            ))}
          </div>
          {selectedPartId && (
            <button
              type="button"
              className="planner-auto-part"
              onClick={restoreRecommendedPart}
            >
              恢复系统推荐部位
            </button>
          )}
        </section>
        <aside className="planner-result">
          <output
            className="visually-hidden"
            aria-live="polite"
            aria-atomic="true"
          >
            {plan.candidate
              ? `已比较 ${plan.selectedCount} 把武器；${selectedPartId ? '手动检查' : `按${goalLabel}推荐`}${plan.candidate.partLabel}，共通度 ${plan.candidate.compatibilityPercent}%`
              : `当前选择 ${plan.selectedCount} 把武器；至少需要两把武器`}
          </output>
          {plan.candidate ? (
            <PlannerResult
              key={`${goal}:${selectedPartId ?? 'auto'}:${selectedIds.join(',')}`}
              plan={plan}
              candidate={plan.candidate}
              goal={goal}
              isManualSelection={selectedPartId !== null}
              shareState={state}
              onOpenWeapon={onOpenWeapon}
            />
          ) : (
            <div className="planner-empty">
              <Layers size={28} />
              <h2>至少选择两把武器</h2>
              <p>加入第二把武器后才会计算共通装备结构。</p>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}

function SelectedWeapon({
  weapon,
  removable,
  onRemove,
}: {
  weapon: Weapon;
  removable: boolean;
  onRemove: () => void;
}) {
  return (
    <article className="planner-selected-weapon">
      <span className="planner-weapon-image" aria-hidden="true">
        {/* oxlint-disable-next-line next/no-img-element -- Versioned local weapon images retain audited upstream bytes. */}
        <img
          src={getMainWeaponAssetUrl(weapon.id)}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={(event) => {
            event.currentTarget.hidden = false;
          }}
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
        <b>{weapon.badge || weapon.name.slice(0, 1)}</b>
      </span>
      <div>
        <b>{weapon.name}</b>
        <small>
          {weapon.family} · {getWeaponDisplayRole(weapon)}
        </small>
        <em>
          {weapon.sub.name} · {weapon.special}
        </em>
      </div>
      <button
        type="button"
        aria-label={`移除${weapon.name}`}
        disabled={!removable}
        title={removable ? '移出比较' : '至少保留两把武器'}
        onClick={onRemove}
      >
        <X size={14} />
      </button>
    </article>
  );
}

function PlannerResult({
  plan,
  candidate,
  goal,
  isManualSelection,
  shareState,
  onOpenWeapon,
}: {
  plan: ReturnType<typeof buildUniversalGearPlan>;
  candidate: NonNullable<
    ReturnType<typeof buildUniversalGearPlan>['candidate']
  >;
  goal: PlannerGoal;
  isManualSelection: boolean;
  shareState: UniversalPlannerViewState;
  onOpenWeapon: (weaponId: string) => void;
}) {
  const [copyStatus, setCopyStatus] = useState<
    'idle' | 'copying' | 'copied' | 'error'
  >('idle');
  const [copyKind, setCopyKind] = useState<'summary' | 'link' | null>(null);
  const copyOperationId = useRef(0);
  const copyResetTimer = useRef<number | null>(null);
  const commonMain = candidate.commonMainAbilityId
    ? abilityShort(candidate.commonMainAbilityId)
    : null;
  const goalLabel = goals.find((item) => item.id === goal)?.label ?? goal;
  useEffect(
    () => () => {
      copyOperationId.current += 1;
      if (copyResetTimer.current !== null)
        window.clearTimeout(copyResetTimer.current);
    },
    [],
  );
  const copyPlannerContent = async (kind: 'summary' | 'link') => {
    const operationId = ++copyOperationId.current;
    if (copyResetTimer.current !== null) {
      window.clearTimeout(copyResetTimer.current);
      copyResetTimer.current = null;
    }
    setCopyKind(kind);
    setCopyStatus('copying');
    const shareUrl = buildUniversalPlannerShareUrl(
      window.location.href,
      shareState,
    );
    const copied = await copyTextToClipboard(
      kind === 'link'
        ? shareUrl
        : buildUniversalPlannerTextSummary({
            dataVersion: DATA_VERSION,
            modelVersion: UNIVERSAL_PLANNER_MODEL_VERSION,
            plan,
            goalLabel,
            isManualSelection,
            shareUrl,
          }),
    );
    if (operationId !== copyOperationId.current) return;
    setCopyStatus(copied ? 'copied' : 'error');
    if (copied)
      copyResetTimer.current = window.setTimeout(() => {
        setCopyStatus('idle');
        setCopyKind(null);
        copyResetTimer.current = null;
      }, 1800);
  };
  return (
    <>
      <div className="result-kicker">
        <span>
          {isManualSelection
            ? 'INSPECTION / 手动检查'
            : `RECOMMENDATION / ${goalLabel}`}
        </span>
        <span className="result-actions">
          <button
            type="button"
            disabled={copyStatus === 'copying'}
            aria-busy={copyStatus === 'copying' && copyKind === 'link'}
            onClick={() => copyPlannerContent('link')}
          >
            <Link2 size={13} />
            {copyKind === 'link' && copyStatus === 'copied'
              ? '规划链接已复制'
              : copyKind === 'link' && copyStatus === 'copying'
                ? '正在复制链接'
                : copyKind === 'link' && copyStatus === 'error'
                  ? '链接复制失败，重试'
                  : '复制规划链接'}
          </button>
          <button
            type="button"
            disabled={copyStatus === 'copying'}
            aria-busy={copyStatus === 'copying' && copyKind === 'summary'}
            onClick={() => copyPlannerContent('summary')}
          >
            <ClipboardCopy size={13} />
            {copyKind === 'summary' && copyStatus === 'copied'
              ? '规划摘要已复制'
              : copyKind === 'summary' && copyStatus === 'copying'
                ? '正在复制摘要'
                : copyKind === 'summary' && copyStatus === 'error'
                  ? '摘要复制失败，重试'
                  : '复制规划摘要'}
          </button>
        </span>
      </div>
      <output className="visually-hidden" aria-live="polite">
        {copyStatus === 'copied'
          ? copyKind === 'link'
            ? '通用装备规划链接已复制。'
            : '通用装备规划摘要已复制。'
          : copyStatus === 'error'
            ? copyKind === 'link'
              ? '通用装备规划链接复制失败，可以重试。'
              : '通用装备规划摘要复制失败，可以重试。'
            : ''}
      </output>
      <div className="recommend-title">
        <div className="gear-symbol">
          <Layers />
        </div>
        <div>
          <small>
            {isManualSelection ? '正在检查选定部位' : '当前比较中共通度最高'}
          </small>
          <h2>{candidate.partLabel}模块</h2>
        </div>
        <b>共通 {candidate.compatibilityPercent}%</b>
      </div>
      <div className="why-grid">
        <div>
          <span>共通小技能</span>
          <b>{candidate.sharedSubAbilityIds.length}/3 槽</b>
          <small>
            {candidate.sharedSubAbilityIds.map(abilityShort).join(' · ') ||
              '没有完全相同的小技能'}
          </small>
        </div>
        <div>
          <span>主能力</span>
          <b className={commonMain ? 'good' : ''}>
            {commonMain ?? `${candidate.mainAbilityIds.length} 种冲突`}
          </b>
          <small>
            {commonMain ? '可直接共用同一主能力' : '需要分别制作对应版本'}
          </small>
        </div>
        <div>
          <span>已核验曲线槽</span>
          <b className="big">{candidate.verifiedCommonSlotCount}</b>
          <small>只统计当前已正式接入的 AP 曲线</small>
        </div>
      </div>
      <div className="decision">
        <h3>系统结论</h3>
        <p>
          {candidate.sharedSubAbilityIds.length === 3
            ? `${candidate.partLabel}的三个小技能在所选武器建议中完全一致。`
            : `${candidate.partLabel}目前有 ${candidate.sharedSubAbilityIds.length} 个可以直接复用的小技能槽。`}
          {commonMain
            ? ' 主能力也一致，可以作为一件完整通用装备继续实验。'
            : ' 但主能力不一致，因此应理解为“共通小技能模板”，不是同一件装备能覆盖全部武器。'}
        </p>
        {plan.weaponRequirements.map((requirement) => (
          <div className="trade" key={requirement.weaponId}>
            <Check size={15} />
            <span>
              <b>{requirement.weaponName}</b> · {candidate.partLabel}主能力{' '}
              {requirement.mainAbilityName}
              <small className="trade-allocation">
                依据：{requirement.recommendationBasis} · 整套 57AP：
                {requirement.allocation
                  .map(({ abilityName, ap }) => `${abilityName} ${ap}AP`)
                  .join(' · ')}
              </small>
            </span>
            <button
              type="button"
              onClick={() => onOpenWeapon(requirement.weaponId)}
              aria-label={`载入${requirement.weaponName}的主武基础型并进入单套分析`}
            >
              进入单套分析 <ArrowRight size={12} />
            </button>
          </div>
        ))}
      </div>
      <h3 className="candidate-title">
        共通槽结构 <small>来自当前系统建议，不是玩家统计</small>
      </h3>
      <div className="planner-slot-result">
        <span className={commonMain ? 'shared' : 'conflict'}>
          <b>主</b>
          <small>{commonMain ?? '按武器区分'}</small>
        </span>
        {Array.from({ length: 3 }, (_, index) => {
          const abilityId = candidate.sharedSubAbilityIds[index];
          return (
            <span className={abilityId ? 'shared' : 'empty'} key={index}>
              <b>小</b>
              <small>{abilityId ? abilityShort(abilityId) : '不共通'}</small>
            </span>
          );
        })}
      </div>
      <p className="note">
        当前不读取玩家库存、装备品牌或真实碎片数量，因此不估算购买难度与碎片节省量。结果会随所选武器和排序目标即时重算。
      </p>
    </>
  );
}

function Title({
  n,
  text,
  children,
}: {
  n: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <div className="title">
      <div>
        <span>{n}</span>
        <h2>{text}</h2>
      </div>
      {children}
    </div>
  );
}
