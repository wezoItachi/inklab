'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  ClipboardCopy,
  ExternalLink,
  RefreshCw,
  Waves,
} from 'lucide-react';
import {
  DEFAULT_SALMON_COMPOSITION_IDS,
  getCompositionAnalysis,
  getSalmonTaskCoverage,
  hasSameSalmonComposition,
  GRIZZCO_FAMILY,
  grizzcoWeapons,
  isRandomSalmonWeaponName,
  matchSalmonWeapon,
  prioritizeSalmonProfileBacklog,
  regularSalmonWeapons,
  salmonWeapons,
  selectActiveRotation,
  type SalmonRotation,
  type SalmonWeapon,
} from '@/lib/salmon-run';
import {
  getSalmonScheduleBoundaryTime,
  getSalmonScheduleRefreshDelay,
  getSalmonRotationOptions,
  getSalmonRotationTimingLabel,
  isSalmonScheduleUpcoming,
  localizeSalmonStageName,
  parseSalmonScheduleEnvelope,
  readSalmonScheduleCache,
  shouldRefreshSalmonSchedule,
  writeSalmonScheduleCache,
  type SalmonScheduleEnvelope,
  type SalmonScheduleStatus,
} from '@/lib/salmon-schedule';
import { WeaponPicker } from '@/components/weapon-picker';
import type { WeaponPickerItem } from '@/lib/weapon-picker';
import {
  analyzeTargetActions,
  compareSalmonPressure,
  getSalmonWeaponPerformance,
  parseSalmonTargetHealth,
  rushTargets,
  salmonPressurePresets,
  salmonTargets,
  salmonWeaponPerformance,
  SALMON_MODEL_VERSION,
  type SalmonPressureStrategy,
} from '@/lib/salmon-pressure';
import {
  assessSalmonComposition,
  assessSalmonEvents,
  countSalmonEventTones,
  getSalmonEventBriefing,
  getSalmonEventPreflight,
  SALMON_ASSESSMENT_MODEL_VERSION,
} from '@/lib/salmon-assessment';
import {
  getSalmonEventEvidenceSubmissionUrl,
  salmonEventAssessmentProtocolUrl,
  salmonEventEvidenceSubmissionUrl,
  salmonPressureEvidenceSubmissionUrl,
  salmonPressureProtocolUrl,
} from '@/lib/salmon-evidence';
import { copyTextToClipboard } from '@/lib/clipboard';
import { DATA_VERSION } from '@/lib/data-release';
import { buildSalmonExperimentSummary } from '@/lib/salmon-share';
import {
  buildSalmonShareUrl,
  hasSalmonShareQuery,
  parseSalmonShareQuery,
} from '@/lib/salmon-share-query';
import { getNestedPageAnchorId } from '@/lib/page-navigation';
import { tryReplaceHistoryUrl } from '@/lib/browser-history';
import { getSalmonActionProfileBlock } from '@/lib/salmon-action-profile-blocks';

const salmonWeaponPickerItems: readonly WeaponPickerItem[] = salmonWeapons.map(
  (weapon) => ({
    id: weapon.id,
    name: weapon.name,
    family: weapon.family,
    meta: `${weapon.family === GRIZZCO_FAMILY ? '熊武' : '打工武器'} · ${
      weapon.profileSource === 'weapon-draft' ? '逐武器草案' : '武器族默认'
    }`,
    tags: weapon.tags,
  }),
);
const reviewedSalmonProfiles = salmonWeapons.filter(
  ({ profileSource }) => profileSource === 'weapon-draft',
).length;
const fallbackSalmonProfiles = salmonWeapons.filter(
  ({ profileSource }) => profileSource === 'family-default',
);
const defaultSalmonTarget =
  salmonTargets.find(({ id }) => id === 'rush-goldie') ?? salmonTargets[0];

function isMatchedWeapon(
  weapon: SalmonWeapon | undefined,
): weapon is SalmonWeapon {
  return weapon !== undefined;
}

export function SalmonRunLab() {
  const [selectedIds, setSelectedIds] = useState<string[]>([
      ...DEFAULT_SALMON_COMPOSITION_IDS,
    ]),
    [rotation, setRotation] = useState<SalmonRotation | null>(null),
    [scheduleRotations, setScheduleRotations] = useState<
      readonly SalmonRotation[]
    >([]);
  const [status, setStatus] = useState<SalmonScheduleStatus>('loading'),
    [scheduleFetchedAt, setScheduleFetchedAt] = useState<string | null>(null),
    [pressureStrategy, setPressureStrategy] =
      useState<SalmonPressureStrategy>('synchronized');
  const [targetId, setTargetId] = useState(defaultSalmonTarget.id),
    [customTargetHealth, setCustomTargetHealth] = useState(
      defaultSalmonTarget.health,
    ),
    [targetHealthInput, setTargetHealthInput] = useState(
      String(defaultSalmonTarget.health),
    ),
    [targetHealthMessage, setTargetHealthMessage] = useState<string | null>(
      null,
    ),
    [summaryCopyState, setSummaryCopyState] = useState<
      'idle' | 'copying' | 'copied' | 'failed'
    >('idle'),
    [shareCopyState, setShareCopyState] = useState<
      'idle' | 'copying' | 'copied' | 'failed'
    >('idle'),
    [sharedDataVersion, setSharedDataVersion] = useState<string | null>(null),
    [sharedAssessmentModelVersion, setSharedAssessmentModelVersion] = useState<
      string | null | undefined
    >(undefined),
    [sharedPressureModelVersion, setSharedPressureModelVersion] = useState<
      string | null | undefined
    >(undefined),
    [shareInputInvalid, setShareInputInvalid] = useState(false),
    [anchoredEventId, setAnchoredEventId] = useState<string | null>(null);
  const manuallyEdited = useRef(false);
  const rotationRef = useRef<SalmonRotation | null>(null);
  const refreshSchedule = useRef<() => void>(() => {});
  const scheduleRequest = useRef<AbortController | null>(null);
  const summaryCopyOperationId = useRef(0);
  const shareCopyOperationId = useRef(0);
  const importedShareSignature = useRef<string | null>(null);
  const selected = selectedIds.map(
    (id) => salmonWeapons.find((item) => item.id === id) ?? salmonWeapons[0],
  );
  const analysis = getCompositionAnalysis(selected);
  const taskCoverage = getSalmonTaskCoverage(selected);
  const compositionAssessment = assessSalmonComposition(selected);
  const eventAssessments = assessSalmonEvents(selected);
  const eventToneCounts = countSalmonEventTones(eventAssessments);
  const eventBriefing = getSalmonEventBriefing(eventAssessments);
  const eventPreflight = getSalmonEventPreflight(eventAssessments);
  const reviewedProfileCount = selected.filter(
    ({ profileSource }) => profileSource === 'weapon-draft',
  ).length;
  const selectedFallbackIds = new Set(
    selected
      .filter(({ profileSource }) => profileSource === 'family-default')
      .map(({ id }) => id),
  );
  const orderedFallbackProfiles = prioritizeSalmonProfileBacklog(
    fallbackSalmonProfiles,
    selectedFallbackIds,
  );
  const liveMatches =
    rotation?.weapons.map((item) => matchSalmonWeapon(item.name)) ?? [];
  const canApplyLive = liveMatches.length === 4 && liveMatches.every(Boolean);
  const rotationCompositionMatches =
    canApplyLive &&
    hasSameSalmonComposition(
      selectedIds,
      liveMatches.filter(isMatchedWeapon).map(({ id }) => id),
    );
  const hasRandomLiveWeapons =
    rotation?.weapons.some((item) => isRandomSalmonWeaponName(item.name)) ??
    false;
  const verifiedDps = selectedIds.filter(
    (id) => getSalmonWeaponPerformance(id) !== null,
  ).length;
  const pressure = compareSalmonPressure(selectedIds, pressureStrategy);
  const pressureComparison =
    pressure.limit.ready && pressure.routine.ready
      ? { limit: pressure.limit, routine: pressure.routine }
      : null;
  const selectedTarget =
    salmonTargets.find((target) => target.id === targetId) ?? salmonTargets[0];
  const rotationTimingLabel = rotation
    ? getSalmonRotationTimingLabel(rotation, scheduleRotations)
    : '当期轮换';
  const targetSolutions = selected.map((weapon) => {
    const performance = getSalmonWeaponPerformance(weapon.id);
    return performance
      ? {
          weapon,
          limit: analyzeTargetActions(performance.limit, customTargetHealth),
          routine: analyzeTargetActions(
            performance.routine,
            customTargetHealth,
          ),
          performance,
        }
      : null;
  });
  const actionScale = Math.max(
    1,
    ...targetSolutions.flatMap((solution) =>
      solution
        ? [solution.limit.requiredActions, solution.routine.requiredActions]
        : [],
    ),
  );
  const experimentSummary = buildSalmonExperimentSummary({
    dataVersion: DATA_VERSION,
    weapons: selected,
    composition: compositionAssessment,
    events: eventAssessments,
    preflight: eventPreflight,
    taskCoverage,
    pressureTarget: {
      name: selectedTarget.name,
      category: selectedTarget.category,
      health: customTargetHealth,
      referenceHealth: selectedTarget.health,
      healthExpression: selectedTarget.healthExpression,
      note: selectedTarget.note,
      readyWeapons: verifiedDps,
      actionResults: targetSolutions.flatMap((solution, index) =>
        solution
          ? [
              {
                slot: index + 1,
                name: solution.weapon.name,
                limit: {
                  label: solution.performance.limit.label,
                  ...solution.limit,
                },
                routine: {
                  label: solution.performance.routine.label,
                  ...solution.routine,
                },
              },
            ]
          : [],
      ),
      blockedWeapons: selected.flatMap((weapon, index) => {
        if (getSalmonWeaponPerformance(weapon.id)) return [];
        return [
          {
            slot: index + 1,
            name: weapon.name,
            reason:
              getSalmonActionProfileBlock(weapon.name)?.label ??
              '完整动作周期待核验',
          },
        ];
      }),
    },
    rotationContext: rotation
      ? {
          timingLabel: rotationTimingLabel,
          stage: localizeSalmonStageName(rotation.stage),
          startTime: rotation.startTime,
          endTime: rotation.endTime,
          compositionMatches: rotationCompositionMatches,
          hasRandomWeapons: hasRandomLiveWeapons,
        }
      : null,
  });
  const targetCategories = [
    ...new Set(salmonTargets.map((target) => target.category)),
  ];
  const rotationWindow = rotation
    ? `${new Date(rotation.startTime).toLocaleString('zh-CN', {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })} — ${new Date(rotation.endTime).toLocaleString('zh-CN', {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })}`
    : null;
  const rotationIsUpcoming = rotation
    ? isSalmonScheduleUpcoming(rotation.startTime)
    : false;
  const rotationBoundaryTime = rotation
    ? getSalmonScheduleBoundaryTime(rotation)
    : undefined;

  const invalidateSummaryCopy = () => {
    summaryCopyOperationId.current += 1;
    setSummaryCopyState('idle');
    shareCopyOperationId.current += 1;
    setShareCopyState('idle');
  };

  const acceptSchedule = (
    envelope: SalmonScheduleEnvelope,
    mode: 'live' | 'cached',
  ) => {
    const options = getSalmonRotationOptions(envelope.rotations);
    const retained = rotationRef.current
      ? options.find(
          ({ startTime, endTime }) =>
            startTime === rotationRef.current?.startTime &&
            endTime === rotationRef.current?.endTime,
        )
      : undefined;
    const active = retained ?? selectActiveRotation(options);
    if (!active) throw new Error('no regular rotation');
    setScheduleRotations(options);
    rotationRef.current = active;
    setRotation(active);
    invalidateSummaryCopy();
    setStatus(mode);
    setScheduleFetchedAt(envelope.fetchedAt);
    const matches = active.weapons.map((item) => matchSalmonWeapon(item.name));
    const matchedWeapons = matches.filter(isMatchedWeapon);
    if (
      !manuallyEdited.current &&
      matches.length === 4 &&
      matchedWeapons.length === 4
    )
      setSelectedIds(matchedWeapons.map((item) => item.id));
  };
  const getScheduleStorage = () => {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  };
  const fetchSchedule = async (signal?: AbortSignal) => {
    const response = await fetch('/api/salmon-schedule', {
      referrerPolicy: 'no-referrer',
      signal,
    });
    if (!response.ok) throw new Error(`schedule ${response.status}`);
    const envelope = parseSalmonScheduleEnvelope(await response.json());
    if (!envelope) throw new Error('invalid schedule envelope');
    return envelope;
  };
  const acceptCachedSchedule = () => {
    const storage = getScheduleStorage();
    if (!storage) return false;
    const cached = readSalmonScheduleCache(storage);
    if (!cached) return false;
    try {
      acceptSchedule(cached, 'cached');
      return true;
    } catch {
      return false;
    }
  };
  const retainUsableInMemorySchedule = () => {
    if (!rotationRef.current || !selectActiveRotation([rotationRef.current]))
      return false;
    setStatus('cached');
    return true;
  };
  const requestSchedule = () => {
    scheduleRequest.current?.abort();
    const controller = new AbortController();
    let timedOut = false;
    const timeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 12_000);
    scheduleRequest.current = controller;
    void fetchSchedule(controller.signal)
      .then((envelope) => {
        if (controller.signal.aborted) return;
        acceptSchedule(envelope, 'live');
        const storage = getScheduleStorage();
        if (storage) writeSalmonScheduleCache(storage, envelope);
      })
      .catch(() => {
        if (controller.signal.aborted && !timedOut) return;
        if (!acceptCachedSchedule() && !retainUsableInMemorySchedule()) {
          rotationRef.current = null;
          setRotation(null);
          setScheduleRotations([]);
          setScheduleFetchedAt(null);
          setStatus('error');
        }
      })
      .finally(() => {
        window.clearTimeout(timeout);
        if (scheduleRequest.current === controller)
          scheduleRequest.current = null;
      });
  };
  const loadSchedule = () => {
    setStatus('loading');
    requestSchedule();
  };
  useEffect(() => {
    refreshSchedule.current = loadSchedule;
  });
  useEffect(
    () => () => {
      summaryCopyOperationId.current += 1;
      shareCopyOperationId.current += 1;
    },
    [],
  );
  useEffect(() => {
    const search = window.location.search;
    const shared = parseSalmonShareQuery(search);
    if (!shared) {
      if (!hasSalmonShareQuery(search)) return;
      const timer = window.setTimeout(() => setShareInputInvalid(true), 0);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      manuallyEdited.current = true;
      importedShareSignature.current = `${shared.weaponIds.join('.')}:${shared.targetId}:${shared.targetHealth}`;
      setShareInputInvalid(false);
      setSharedDataVersion(shared.dataVersion);
      setSharedAssessmentModelVersion(shared.assessmentModelVersion);
      setSharedPressureModelVersion(shared.pressureModelVersion);
      setSelectedIds([...shared.weaponIds]);
      setTargetId(shared.targetId);
      setCustomTargetHealth(shared.targetHealth);
      setTargetHealthInput(String(shared.targetHealth));
      setTargetHealthMessage(null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!importedShareSignature.current) return;
    const signature = `${selectedIds.join('.')}:${targetId}:${customTargetHealth}`;
    if (signature === importedShareSignature.current) return;
    const replaced = tryReplaceHistoryUrl(
      window.history,
      buildSalmonShareUrl(window.location.href, {
        dataVersion: DATA_VERSION,
        assessmentModelVersion: SALMON_ASSESSMENT_MODEL_VERSION,
        pressureModelVersion: SALMON_MODEL_VERSION,
        weaponIds: selectedIds as [string, string, string, string],
        targetId,
        targetHealth: customTargetHealth,
      }),
    );
    if (replaced) {
      importedShareSignature.current = signature;
      window.queueMicrotask(() => {
        setSharedDataVersion(DATA_VERSION);
        setSharedAssessmentModelVersion(SALMON_ASSESSMENT_MODEL_VERSION);
        setSharedPressureModelVersion(SALMON_MODEL_VERSION);
      });
    }
  }, [customTargetHealth, selectedIds, targetId]);
  useEffect(() => {
    let frame: number | null = null;
    const syncEventAnchor = () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      const anchorId = getNestedPageAnchorId(window.location.hash);
      const eventId = anchorId?.startsWith('salmon-event-')
        ? anchorId.slice('salmon-event-'.length)
        : null;
      setAnchoredEventId(eventId);
      if (!anchorId || !eventId) return;
      frame = window.requestAnimationFrame(() => {
        const target = document.getElementById(anchorId);
        target?.scrollIntoView({ block: 'start' });
        target?.focus({ preventScroll: true });
      });
    };
    syncEventAnchor();
    window.addEventListener('hashchange', syncEventAnchor);
    return () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', syncEventAnchor);
    };
  }, []);
  useEffect(() => {
    const cacheRestoreTimer = window.setTimeout(() => {
      if (scheduleRequest.current && acceptCachedSchedule())
        setStatus('refreshing');
    }, 0);
    requestSchedule();
    return () => {
      window.clearTimeout(cacheRestoreTimer);
      scheduleRequest.current?.abort();
      scheduleRequest.current = null;
    };
  }, []);
  useEffect(() => {
    if (!rotationBoundaryTime) return;
    const timer = window.setTimeout(
      () => refreshSchedule.current(),
      getSalmonScheduleRefreshDelay(rotationBoundaryTime),
    );
    return () => window.clearTimeout(timer);
  }, [rotationBoundaryTime]);
  useEffect(() => {
    const refreshStaleSchedule = () => {
      if (
        document.visibilityState === 'visible' &&
        !scheduleRequest.current &&
        shouldRefreshSalmonSchedule(status, rotationBoundaryTime ?? null)
      )
        refreshSchedule.current();
    };
    window.addEventListener('focus', refreshStaleSchedule);
    window.addEventListener('online', refreshStaleSchedule);
    document.addEventListener('visibilitychange', refreshStaleSchedule);
    return () => {
      window.removeEventListener('focus', refreshStaleSchedule);
      window.removeEventListener('online', refreshStaleSchedule);
      document.removeEventListener('visibilitychange', refreshStaleSchedule);
    };
  }, [rotationBoundaryTime, status]);
  const replaceWeapon = (index: number, id: string) => {
    manuallyEdited.current = true;
    invalidateSummaryCopy();
    setSelectedIds((current) =>
      current.map((value, i) => (i === index ? id : value)),
    );
  };
  const applyLive = () => {
    if (!canApplyLive) return;
    manuallyEdited.current = true;
    invalidateSummaryCopy();
    setSelectedIds(liveMatches.filter(isMatchedWeapon).map((item) => item.id));
  };
  const selectScheduleRotation = (startTime: string) => {
    const next = scheduleRotations.find((item) => item.startTime === startTime);
    if (!next) return;
    rotationRef.current = next;
    setRotation(next);
    invalidateSummaryCopy();
  };
  const applyPressurePreset = (weaponIds: readonly string[]) => {
    manuallyEdited.current = true;
    invalidateSummaryCopy();
    setSelectedIds([...weaponIds]);
  };
  const copyExperimentSummary = async () => {
    if (summaryCopyState === 'copying') return;
    shareCopyOperationId.current += 1;
    setShareCopyState('idle');
    const operationId = summaryCopyOperationId.current + 1;
    summaryCopyOperationId.current = operationId;
    setSummaryCopyState('copying');
    const copied = await copyTextToClipboard(experimentSummary);
    if (summaryCopyOperationId.current !== operationId) return;
    setSummaryCopyState(copied ? 'copied' : 'failed');
  };
  const copyShareLink = async () => {
    if (shareCopyState === 'copying') return;
    summaryCopyOperationId.current += 1;
    setSummaryCopyState('idle');
    const operationId = shareCopyOperationId.current + 1;
    shareCopyOperationId.current = operationId;
    setShareCopyState('copying');
    const copied = await copyTextToClipboard(
      buildSalmonShareUrl(window.location.href, {
        dataVersion: DATA_VERSION,
        assessmentModelVersion: SALMON_ASSESSMENT_MODEL_VERSION,
        pressureModelVersion: SALMON_MODEL_VERSION,
        weaponIds: selectedIds as [string, string, string, string],
        targetId,
        targetHealth: customTargetHealth,
      }),
    );
    if (shareCopyOperationId.current !== operationId) return;
    setShareCopyState(copied ? 'copied' : 'failed');
  };
  const selectTarget = (id: string) => {
    const target = salmonTargets.find((item) => item.id === id);
    if (!target) return;
    setTargetId(id);
    setCustomTargetHealth(target.health);
    setTargetHealthInput(String(target.health));
    setTargetHealthMessage(null);
    invalidateSummaryCopy();
  };
  const updateTargetHealth = (raw: string) => {
    invalidateSummaryCopy();
    setTargetHealthInput(raw);
    const parsed = parseSalmonTargetHealth(raw);
    setTargetHealthMessage(parsed.message);
    if (parsed.value !== null) setCustomTargetHealth(parsed.value);
  };
  const normalizeTargetHealth = () => {
    if (targetHealthMessage === null) return;
    setTargetHealthInput(String(customTargetHealth));
    setTargetHealthMessage(null);
  };

  return (
    <section className="workspace salmon-page">
      <div className="intro">
        <div>
          <em>SALMON RUN LAB / FIELD-002</em>
          <h1>鲑鱼跑实验室</h1>
          <p>
            手动组成四把打工武器，先检查职能覆盖，再逐步接入已核验的 Wave 与 DPS
            模型。
          </p>
          <div className="lab-protocol field">
            <span>
              <i /> 压力实验待命
            </span>
            <b>PROTOCOL / COOP-PRESSURE</b>
            <small>未核验项不会输出结论</small>
          </div>
        </div>
        <span className="version-pill">打工编成分析</span>
      </div>
      <section
        className="salmon-live-card lab-instrument"
        data-instrument="LIVE ROTATION / INPUT"
      >
        {shareInputInvalid ? (
          <output className="salmon-share-version-note error">
            此鲑鱼跑实验链接缺少必要字段或包含未知输入，链接参数已忽略；页面继续使用当前轮换或安全默认编成。
          </output>
        ) : null}
        {sharedDataVersion && sharedDataVersion !== DATA_VERSION ? (
          <output className="salmon-share-version-note">
            此实验链接记录于 Ver. {sharedDataVersion}；当前按 Ver.{' '}
            {DATA_VERSION} 重新计算，链接不会保留旧版评价结论。
          </output>
        ) : null}
        {sharedAssessmentModelVersion === null ? (
          <output className="salmon-share-version-note">
            此早期实验链接未记录评价规则版本；当前按规则{' '}
            {SALMON_ASSESSMENT_MODEL_VERSION} 重新计算，不保留旧版评级。
          </output>
        ) : sharedAssessmentModelVersion &&
          sharedAssessmentModelVersion !== SALMON_ASSESSMENT_MODEL_VERSION ? (
          <output className="salmon-share-version-note">
            此实验链接记录于评价规则 {sharedAssessmentModelVersion}；当前按规则{' '}
            {SALMON_ASSESSMENT_MODEL_VERSION} 重新计算，不保留旧版评级。
          </output>
        ) : null}
        {sharedPressureModelVersion === null ? (
          <output className="salmon-share-version-note">
            此早期实验链接未记录动作模型版本；当前按模型 {SALMON_MODEL_VERSION}{' '}
            重新计算，不保留旧版动作结果。
          </output>
        ) : sharedPressureModelVersion &&
          sharedPressureModelVersion !== SALMON_MODEL_VERSION ? (
          <output className="salmon-share-version-note">
            此实验链接记录于动作模型 {sharedPressureModelVersion}；当前按模型{' '}
            {SALMON_MODEL_VERSION} 重新计算，不保留旧版动作结果。
          </output>
        ) : null}
        <div className="salmon-live-head">
          <div>
            <span className="salmon-kicker">
              <Waves size={15} />
              {rotationTimingLabel}
            </span>
            <h2>
              {(rotation && localizeSalmonStageName(rotation.stage)) ??
                (status === 'loading' ? '正在读取地图…' : '暂时无法读取')}
            </h2>
            {rotationWindow && (
              <p className="salmon-live-window">
                {rotationTimingLabel} · {rotationWindow}
              </p>
            )}
          </div>
          <div className="salmon-live-actions">
            <button
              type="button"
              onClick={loadSchedule}
              disabled={status === 'loading' || status === 'refreshing'}
              aria-busy={status === 'loading' || status === 'refreshing'}
            >
              <RefreshCw size={14} />
              {status === 'loading'
                ? '读取中'
                : status === 'refreshing'
                  ? '刷新中'
                  : '刷新'}
            </button>
            <a
              href="https://splatoon3.ink/salmonrun"
              target="_blank"
              rel="noreferrer"
              aria-label="在新窗口查看 splatoon3.ink 地图详情与更换时间"
            >
              地图详情与更换时间
              <ExternalLink size={13} />
            </a>
          </div>
        </div>
        {rotation && scheduleRotations.length > 1 ? (
          <label className="salmon-rotation-picker">
            <span>研究轮换</span>
            <select
              value={rotation.startTime}
              onChange={(event) => selectScheduleRotation(event.target.value)}
            >
              {scheduleRotations.map((item) => {
                const timing = getSalmonRotationTimingLabel(
                  item,
                  scheduleRotations,
                ).replace('轮换', '');
                return (
                  <option key={item.startTime} value={item.startTime}>
                    {timing} ·{' '}
                    {new Date(item.startTime).toLocaleString('zh-CN', {
                      month: 'numeric',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    · {localizeSalmonStageName(item.stage)}
                  </option>
                );
              })}
            </select>
            <small>选择后可查看并采用该期四武器；不会自动覆盖手动编成。</small>
          </label>
        ) : null}
        {rotation ? (
          <div className="salmon-live-weapons">
            {rotation.weapons.map((item, index) => (
              <span key={`${item.id}-${index}`} title={item.name}>
                <b>0{index + 1}</b>
                {matchSalmonWeapon(item.name)?.name ??
                  (isRandomSalmonWeaponName(item.name)
                    ? '随机武器'
                    : item.name)}
              </span>
            ))}
          </div>
        ) : null}
        <output aria-live="polite" className={`salmon-fetch-state ${status}`}>
          {status === 'live' ? (
            <Check size={14} />
          ) : status === 'loading' || status === 'refreshing' ? (
            <RefreshCw size={14} />
          ) : (
            <AlertTriangle size={14} />
          )}
          <span>
            {status === 'live'
              ? `日程已校验 · ${scheduleFetchedAt ? new Date(scheduleFetchedAt).toLocaleString('zh-CN') : '刚刚更新'}`
              : status === 'refreshing'
                ? `已恢复最近一次已校验数据，正在刷新实时日程 · ${scheduleFetchedAt ? new Date(scheduleFetchedAt).toLocaleString('zh-CN') : '更新时间未知'}`
                : status === 'cached'
                  ? `上游暂时不可用，正在使用最近一次已校验数据 · ${scheduleFetchedAt ? new Date(scheduleFetchedAt).toLocaleString('zh-CN') : '更新时间未知'}`
                  : status === 'error'
                    ? '实时数据与本地缓存均不可用，不影响下方手动分析。'
                    : '正在通过 INKLAB 日程接口校验 splatoon3.ink 公开数据…'}
          </span>
        </output>
        <div className="salmon-source-note">
          <span>
            日程来源：
            <a
              href="https://splatoon3.ink"
              target="_blank"
              rel="noreferrer"
              aria-label="splatoon3.ink（在新窗口打开）"
            >
              splatoon3.ink
            </a>
            。当前仅经 INKLAB 接口读取地图与武器名称，不复制上游图片素材。
            页面会在{rotationIsUpcoming ? '所选轮换开始' : '本期轮换结束'}
            后自动刷新。
            {!canApplyLive && rotation ? (
              <small id="salmon-live-apply-reason">
                {hasRandomLiveWeapons
                  ? '所选轮换为随机武器，开工前没有固定四武器可带入；下方手动编成仍可使用。'
                  : '所选轮换至少一把武器尚未匹配本地目录，不能整组带入；下方手动编成仍可使用。'}
              </small>
            ) : null}
          </span>
          <button
            type="button"
            disabled={!canApplyLive}
            aria-describedby={
              !canApplyLive && rotation ? 'salmon-live-apply-reason' : undefined
            }
            title={
              canApplyLive
                ? '把所选轮换四把武器带入下方'
                : hasRandomLiveWeapons
                  ? '随机武器轮换不能作为固定四武器带入'
                  : '所选轮换中有尚未建立标签的武器'
            }
            onClick={applyLive}
          >
            采用{rotationTimingLabel.replace('轮换', '')}编成
          </button>
        </div>
      </section>

      <div className="salmon-lab-grid">
        <section
          className="salmon-editor lab-instrument"
          data-instrument="COMPOSITION / INPUT"
        >
          <div className="salmon-section-head">
            <span>01</span>
            <div>
              <h2>手动编成四把武器</h2>
              <p>
                已收录 {regularSalmonWeapons.length} 把常规武器 +{' '}
                {grizzcoWeapons.length} 把熊武，共 {salmonWeapons.length} 把；
                {reviewedSalmonProfiles}{' '}
                把已单独整理标签，其余沿用武器族默认。可重复选择并测试
                AAAA、AABC、AABB、ABCD 等职能结构。
              </p>
            </div>
          </div>
          <div className="salmon-slots">
            {selected.map((weapon, index) => (
              <article key={index}>
                <header>
                  <b>0{index + 1}</b>
                  <span>
                    {weapon.role === 'frontline'
                      ? '近身位'
                      : weapon.role === 'flex'
                        ? '机动位'
                        : weapon.role === 'ranged'
                          ? '远程位'
                          : '控场位'}
                  </span>
                </header>
                <WeaponPicker
                  items={salmonWeaponPickerItems}
                  value={weapon.id}
                  onChange={(id) => replaceWeapon(index, id)}
                  title={`选择第 ${index + 1} 把打工武器`}
                  description="可按武器种类浏览，或搜索射程、机动性与清杂等标签。"
                  triggerClassName="salmon-weapon-picker-trigger"
                  triggerLabel={`更换第 ${index + 1} 把打工武器，当前为${weapon.name}`}
                  trigger={
                    <span>
                      <small>点击更换</small>
                      <b>{weapon.name}</b>
                    </span>
                  }
                />
                <div>
                  {weapon.family === GRIZZCO_FAMILY && <small>熊武</small>}
                  <small
                    className={`profile-${weapon.profileSource}`}
                    title={
                      weapon.profileSource === 'weapon-draft'
                        ? '这把武器已经单独整理职能标签；仍属于待校准草案。'
                        : '这把武器暂时沿用武器族默认标签，评价会自动降低置信度。'
                    }
                  >
                    {weapon.profileSource === 'weapon-draft'
                      ? '逐武器草案'
                      : '武器族默认'}
                  </small>
                  {weapon.tags.map((tag) => (
                    <small key={tag}>{tag}</small>
                  ))}
                </div>
                {weapon.parameterSource && (
                  <p title={weapon.parameterSource}>
                    可追溯参数已入库 · 复杂动作仍待核验
                  </p>
                )}
              </article>
            ))}
          </div>
          <section className="salmon-task-coverage">
            <h3>
              <Activity size={18} />
              任务候选
            </h3>
            <p>按标签匹配，非固定分工。</p>
            <p className="task-legend">
              <span>✓ 逐武器草案</span>
              <span>○ 武器族默认</span>
              <span>— 暂无匹配</span>
            </p>
            <table
              className="salmon-matrix"
              aria-label="五类任务与四个武器槽位"
            >
              <thead>
                <tr>
                  <th scope="col">任务</th>
                  {selected.map((weapon, index) => (
                    <th key={index} scope="col" title={weapon.name}>
                      0{index + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {taskCoverage.map((task) => (
                  <tr key={task.id} className={task.status}>
                    <th scope="row">
                      {task.label}
                      {task.status === 'gap' && <small>缺口</small>}
                    </th>
                    {selected.map((weapon, index) => {
                      const candidate = task.candidates.find(
                        (item) => item.slot === index + 1,
                      );
                      const fallback =
                        candidate?.profileSource === 'family-default';
                      const description =
                        weapon.name +
                        ' · ' +
                        (!candidate
                          ? '暂无匹配'
                          : fallback
                            ? '武器族默认'
                            : '逐武器草案');
                      return (
                        <td
                          key={index}
                          title={description}
                          aria-label={description}
                        >
                          <span
                            className={
                              !candidate
                                ? 'none'
                                : fallback
                                  ? 'family'
                                  : 'draft'
                            }
                          >
                            {!candidate ? '—' : fallback ? '○' : '✓'}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <ol className="salmon-slot-key">
              {selected.map((weapon, index) => (
                <li key={index}>
                  <b>0{index + 1}</b>
                  {weapon.name}
                </li>
              ))}
            </ol>
            <details>
              <summary>查看各任务的补位建议</summary>
              <ul>
                {taskCoverage.map((task) => (
                  <li className={task.status} key={task.id}>
                    <b>{task.label}</b>
                    <span>
                      {task.candidates
                        .map(
                          (item) =>
                            item.weaponName +
                            (item.profileSource === 'family-default'
                              ? '（武器族默认）'
                              : ''),
                        )
                        .join(' · ') || '当前标签无明确候选'}
                    </span>
                    <small>{task.description}</small>
                  </li>
                ))}
              </ul>
            </details>
          </section>
          <div className="salmon-draft-note">
            <AlertTriangle size={15} />
            <p>
              <b>编成标签草案</b>
              　当前四把中有 {reviewedProfileCount}{' '}
              把已单独整理标签；其余沿用武器族默认值并自动降低评价置信度。标签只用于第一层系统初评，不是玩家胜率或社区排名。
            </p>
          </div>
          <details className="salmon-profile-backlog">
            <summary>
              查看仍沿用武器族默认的 {fallbackSalmonProfiles.length} 把武器
            </summary>
            <p>
              名单只表示逐武器标签尚未复核，不表示这些武器较弱或缺少参数；当前编成内的缺口会优先置顶。
            </p>
            <ul>
              {orderedFallbackProfiles.map((weapon) => (
                <li
                  className={
                    selectedFallbackIds.has(weapon.id) ? 'is-current' : ''
                  }
                  key={weapon.id}
                >
                  <small>{weapon.family}</small>
                  <span>{weapon.name}</span>
                  {selectedFallbackIds.has(weapon.id) && <b>当前编成</b>}
                </li>
              ))}
            </ul>
          </details>
        </section>

        <aside
          className="salmon-results lab-instrument"
          id="composition-results"
          tabIndex={-1}
          data-instrument="COMPOSITION / OUTPUT"
        >
          <div className="salmon-section-head">
            <span>02</span>
            <div>
              <h2>编成结构分析</h2>
              <p>检查任务分工和八种特殊事件的风险。</p>
            </div>
          </div>
          <div
            className={`salmon-verdict ${compositionAssessment.grade}`}
            aria-label={`INKLAB 系统初评：${compositionAssessment.label}`}
          >
            <small>INKLAB SYSTEM ASSESSMENT / 系统初评</small>
            <strong>{compositionAssessment.label}</strong>
            <b>{compositionAssessment.recommendation}</b>
            <p>{compositionAssessment.summary}</p>
            <span>
              {compositionAssessment.profileBasis} · 武器层
              {compositionAssessment.confidence === 'medium'
                ? '中置信'
                : '低置信'}{' '}
              · 同标签模型相对判断
            </span>
            <span className="salmon-verdict-boundary">
              {compositionAssessment.boundary}
            </span>
            <details>
              <summary>职能重复结构</summary>
              <em>开发诊断：{analysis.pattern} · 仅表示职能重复结构</em>
            </details>
          </div>
          <div className="salmon-findings">
            <h3>
              <Check size={14} />
              标签候选覆盖
            </h3>
            {analysis.strengths.map((item) => (
              <p className="good" key={item}>
                {item}
              </p>
            ))}
            <h3>
              <AlertTriangle size={14} />
              要留意
            </h3>
            {analysis.warnings.length ? (
              analysis.warnings.map((item) => (
                <p className="warn" key={item}>
                  {item}
                </p>
              ))
            ) : (
              <p className="good">标签层暂无明显空缺，这不等于实战结论。</p>
            )}
          </div>
          <div className="salmon-preflight">
            <h3>
              <Waves size={14} />
              开工前确认
            </h3>
            <p>按当前四武器，从八种黑夜事件中优先列出三项；不是通关预测。</p>
            <ol>
              {eventPreflight.map((item) => (
                <li className={item.tone} key={item.eventId}>
                  <a href={`#salmon-event-${item.eventId}`}>
                    {item.eventName}
                    <em>{item.label}</em>
                  </a>
                  <span>{item.attention}</span>
                  <small>{item.boundary}</small>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>

      <section
        className="salmon-event-panel lab-instrument"
        data-instrument="SPECIAL WAVE / ASSESSMENT"
      >
        <div className="salmon-section-head">
          <span>03</span>
          <div>
            <h2>特殊事件适配度</h2>
            <p>
              根据当前四把武器的职能标签给出难度倾向；地图、潮位、点位、操作门槛和玩家熟练度尚未计入。
            </p>
          </div>
        </div>
        <div
          className={`salmon-event-briefing ${eventBriefing.tone}`}
          aria-label="本期特殊事件标签简报"
        >
          <small>EVENT BRIEF / 本期简报</small>
          <strong>{eventBriefing.headline}</strong>
          <p>{eventBriefing.detail}</p>
        </div>
        <div
          className="salmon-event-overview"
          aria-label="八种特殊事件压力分布"
        >
          <span className="easy">
            <small>较低压力</small>
            <strong>{eventToneCounts.easy}</strong>
          </span>
          <span className="steady">
            <small>中等压力</small>
            <strong>{eventToneCounts.steady}</strong>
          </span>
          <span className="caution">
            <small>需要留意</small>
            <strong>{eventToneCounts.caution}</strong>
          </span>
          <span className="hard">
            <small>高压倾向</small>
            <strong>{eventToneCounts.hard}</strong>
          </span>
        </div>
        <nav className="salmon-event-links" aria-label="按事件跳转查看依据">
          {eventAssessments.map((event) => (
            <a
              key={event.id}
              href={`#salmon-event-${event.id}`}
              className={event.tone}
            >
              <b>{event.name}</b>
              <span>{event.label}</span>
            </a>
          ))}
        </nav>
        <details className="salmon-model-info">
          <summary>评估范围 · 仅含武器标签，地图与潮位待接入</summary>
          <div className="salmon-event-scope" aria-label="特殊事件评价范围">
            <p>
              <small>评价规则</small>
              <strong>{SALMON_ASSESSMENT_MODEL_VERSION}</strong>
            </p>
            <p>
              <small>当前输入</small>
              <strong>四武器职能标签</strong>
            </p>
            <p>
              <small>逐武器草案</small>
              <strong>{reviewedProfileCount} / 4</strong>
            </p>
            <p className="pending">
              <small>场景层</small>
              <strong>地图／潮位待接入</strong>
            </p>
            <p className="pending">
              <small>路线层</small>
              <strong>逐图策略未接入</strong>
            </p>
            <p className="pending">
              <small>玩家层</small>
              <strong>熟练度待校准</strong>
            </p>
            <p className="pending">
              <small>执行层</small>
              <strong>连点／蓄力等门槛未量化</strong>
            </p>
            <p className="pending">
              <small>组队语境</small>
              <strong>自由匹配／固定队待确认</strong>
            </p>
          </div>
        </details>
        <div className="salmon-event-legend" aria-label="特殊事件评估线索图例">
          <span className="advantage">有利线索</span>
          <span className="risk">风险线索</span>
          <span className="context">场景待接入</span>
          <small>颜色只辅助阅读，结论以文字与置信度为准。</small>
        </div>
        <div className="salmon-event-grid">
          {eventAssessments.map((event) => (
            <article
              className={`${event.tone}${
                anchoredEventId === event.id ? ' is-anchored' : ''
              }`}
              id={`salmon-event-${event.id}`}
              key={event.id}
              tabIndex={-1}
            >
              <header>
                <div>
                  <small>{event.influence}</small>
                  <h3>
                    {event.name}
                    {event.alias && <span>{event.alias}</span>}
                  </h3>
                </div>
                <strong>{event.label}</strong>
              </header>
              <p>{event.summary}</p>
              <div
                className="salmon-event-factors"
                aria-label={`${event.name}评估依据`}
              >
                {event.factors.map((factor) => (
                  <span className={factor.status} key={factor.label}>
                    {factor.label}
                  </span>
                ))}
              </div>
              <details className="salmon-event-tasks">
                <summary>查看四武器职责线索</summary>
                <ul>
                  {event.weaponTasks.map((item, index) => (
                    <li key={`${item.weaponId}-${index}`}>
                      <span>{item.weaponName}</span>
                      <b>{item.tasks.join(' · ')}</b>
                      <small>
                        {item.profileSource === 'weapon-draft'
                          ? '逐武器草案'
                          : '武器族默认'}
                      </small>
                    </li>
                  ))}
                </ul>
                <a
                  className="salmon-event-evidence-link"
                  href={getSalmonEventEvidenceSubmissionUrl(event.name, {
                    stage: rotation
                      ? localizeSalmonStageName(rotation.stage)
                      : null,
                    weapons: selected.map(({ name }) => name),
                    rotationWindow: rotation
                      ? {
                          startTime: rotation.startTime,
                          endTime: rotation.endTime,
                        }
                      : null,
                    compositionMatchesRotation: rotationCompositionMatches,
                    rotationHasRandomWeapons: hasRandomLiveWeapons,
                  })}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`提交${event.name}地图、潮位、点位或路线证据（在新窗口打开）`}
                >
                  提交此关场景／路线证据
                  <ExternalLink size={11} aria-hidden="true" />
                </a>
              </details>
              <small className="salmon-event-confidence">
                {event.profileBasis} · 武器层
                {event.confidence === 'medium' ? '中置信' : '低置信'}
              </small>
            </article>
          ))}
        </div>
        <p className="salmon-event-boundary">
          这是 INKLAB
          的可解释武器标签初评，不是社区共识或通关保证；四档只用于本站同一标签模型内比较，不映射胜率或其他工具分数。卡片会把武器线索与尚未计入的场景因素分开。狂潮会继续以下方独立
          DPS 压力实验为准；其余事件将在地图与经许可的社区样本接入后分层校准。
          连点、蓄力、瞄准与走位等操作门槛尚未量化，标签层潜力不等于普通玩家可稳定兑现的表现。
          当前不计算寻找金鲑鱼开阀顺序、狂潮站位或烤架鱼引导路线；这些结论必须绑定地图、潮位与版本，不能由四武器标签代替。
          EX WAVE 与白天普通 WAVE
          不属于这八种黑夜特殊事件，当前没有被这些卡片评价。
        </p>
        <nav
          className="salmon-evidence-actions"
          aria-label="鲑鱼跑特殊事件实验与证据操作"
        >
          <button
            type="button"
            onClick={() => void copyExperimentSummary()}
            disabled={summaryCopyState === 'copying'}
          >
            <ClipboardCopy size={12} aria-hidden="true" />
            {summaryCopyState === 'copying'
              ? '正在复制'
              : summaryCopyState === 'copied'
                ? '已复制实验摘要'
                : summaryCopyState === 'failed'
                  ? '复制失败，请重试'
                  : '复制实验摘要'}
          </button>
          <button
            type="button"
            onClick={() => void copyShareLink()}
            disabled={shareCopyState === 'copying'}
          >
            <ClipboardCopy size={12} aria-hidden="true" />
            {shareCopyState === 'copying'
              ? '正在复制链接'
              : shareCopyState === 'copied'
                ? '已复制可复现链接'
                : shareCopyState === 'failed'
                  ? '链接复制失败，请重试'
                  : '复制可复现链接'}
          </button>
          <a
            href={salmonEventAssessmentProtocolUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="查看特殊事件评价协议（在新窗口打开）"
          >
            查看评价协议 <ExternalLink size={12} aria-hidden="true" />
          </a>
          <a
            href={salmonEventEvidenceSubmissionUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="提交地图、潮位、路线或特殊事件证据（在新窗口打开）"
          >
            提交场景／路线证据 <ExternalLink size={12} aria-hidden="true" />
          </a>
        </nav>
        <p className="salmon-share-boundary">
          可复现链接只恢复四武器、目标、生命值与事件位置；轮换时间、地图和八关结论请以复制的实验摘要为准。
          如有游戏内打工剧本分享代码，可附在证据表单中帮助重现作业条件；它不是原局录像，并可能在游戏更新后失效。
        </p>
        <p className="visually-hidden" aria-live="polite">
          {summaryCopyState === 'copied'
            ? '鲑鱼跑实验摘要已复制。'
            : summaryCopyState === 'failed'
              ? '鲑鱼跑实验摘要复制失败。'
              : shareCopyState === 'copied'
                ? '鲑鱼跑可复现链接已复制。'
                : shareCopyState === 'failed'
                  ? '鲑鱼跑可复现链接复制失败。'
                  : ''}
        </p>
      </section>

      <section
        className="glowfly-panel lab-instrument"
        data-instrument="DPS PRESSURE / OUTPUT"
      >
        <div className="glowfly-head">
          <div>
            <span>
              <Activity size={15} />
              实验 04
            </span>
            <h2>光蝇纯输出压力测试</h2>
            <p>
              先对照“理论极限手法”和“日常手法基准”的主武器动作输出；持续回墨、副武器、特殊武器、地图、潮位、点位、走位与漏弹暂不进入模型。
            </p>
          </div>
          <div className="wave-tabs" title="等待核验打工回墨与墨锁后启用">
            <button
              type="button"
              disabled
              className={pressureStrategy === 'synchronized' ? 'active' : ''}
              aria-pressed={pressureStrategy === 'synchronized'}
              onClick={() => setPressureStrategy('synchronized')}
            >
              同时循环 · 待验证
            </button>
            <button
              type="button"
              disabled
              className={pressureStrategy === 'staggered' ? 'active' : ''}
              aria-pressed={pressureStrategy === 'staggered'}
              onClick={() => setPressureStrategy('staggered')}
            >
              交替循环 · 待验证
            </button>
          </div>
        </div>
        <div className="pressure-presets" id="action-samples" tabIndex={-1}>
          <b>动作模型样本</b>
          {salmonPressurePresets.map((preset) => (
            <button
              type="button"
              key={preset.id}
              aria-pressed={preset.weaponIds.every(
                (id, i) => selectedIds[i] === id,
              )}
              onClick={() => applyPressurePreset(preset.weaponIds)}
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              const results = document.getElementById('composition-results');
              results?.focus({ preventScroll: true });
              results?.scrollIntoView({ block: 'start' });
            }}
          >
            ↑ 查看编成总评
          </button>
        </div>
        <div className="glowfly-grid">
          <div className="glowfly-readiness">
            <small>参数就绪度</small>
            <strong>{verifiedDps} / 4</strong>
            <div>
              <i style={{ width: `${(verifiedDps / 4) * 100}%` }} />
            </div>
            <p>
              {pressureComparison
                ? '这套编成可对照极限与日常两种主武器动作输出。'
                : `${salmonWeapons.length} 把武器已有部分来源参数；其中 ${salmonWeaponPerformance.length} 把已建立可用于本实验的双手法动作模型，其余继续显示待核验。`}
            </p>
          </div>
          <div className="glowfly-weapons">
            {selected.map((weapon, index) => {
              const performance = getSalmonWeaponPerformance(weapon.id);
              const actionBlock = getSalmonActionProfileBlock(weapon.name);
              return (
                <span key={index}>
                  <b>{weapon.name}</b>
                  {performance ? (
                    <>
                      <em>
                        极限{' '}
                        {Math.round(
                          (performance.limit.damagePerAction * 60) /
                            performance.limit.actionFrames,
                        )}{' '}
                        动作 DPS · {performance.limit.label}
                      </em>
                      <small>
                        日常{' '}
                        {Math.round(
                          (performance.routine.damagePerAction * 60) /
                            performance.routine.actionFrames,
                        )}{' '}
                        动作 DPS · {performance.routine.label}
                      </small>
                      {performance.limit.label !== performance.routine.label ? (
                        <i>{performance.limit.note}</i>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <em>两种手法均待核验</em>
                      <small>
                        {actionBlock?.label ?? '完整动作周期待核验'}
                      </small>
                    </>
                  )}
                </span>
              );
            })}
          </div>
          <div className="glowfly-model">
            {pressureComparison ? (
              <>
                <b>主武器动作窗口 · 双基准</b>
                <span>
                  极限动作输出合计：
                  {pressureComparison.limit.combinedActionDps.toFixed(0)} DPS
                </span>
                <span>
                  日常动作输出合计：
                  {pressureComparison.routine.combinedActionDps.toFixed(0)} DPS
                </span>
                <span>持续 DPS 暂停输出</span>
                <span>打工回墨、射后墨锁与鱿鱼滚行回墨均待核验</span>
                <span>同步／交替循环将在上述参数完成后启用</span>
              </>
            ) : (
              <>
                <b>等待补齐双手法参数</b>
                <span>需要伤害、动作周期、耗墨与有效输出手法</span>
                <span>不会把满蓄力自动当成最高 DPS</span>
                <span>不会对未核验武器输出过线结论</span>
              </>
            )}
          </div>
        </div>
        <section className="salmon-target-lab">
          <div className="salmon-target-head">
            <div>
              <small>自由目标实验 / 不使用图片素材</small>
              <h3>用当前四把武器试算目标生命值</h3>
              <p>
                目标按钮只会填入公开参考生命值；你也可以直接修改
                HP。结果不计破甲、无敌阶段、走位、射程和多目标机制。
              </p>
            </div>
            <label>
              目标生命值
              <input
                aria-label="自定义目标生命值"
                type="number"
                min="1"
                max="100000"
                step="1"
                value={targetHealthInput}
                aria-invalid={targetHealthMessage !== null}
                aria-describedby="salmon-target-health-status"
                onChange={(event) => updateTargetHealth(event.target.value)}
                onBlur={normalizeTargetHealth}
              />
              <span>HP</span>
              <output
                id="salmon-target-health-status"
                className={targetHealthMessage ? 'error' : ''}
                aria-live="polite"
              >
                {targetHealthMessage ?? '范围 1–100000'}
              </output>
            </label>
          </div>
          <div className="salmon-target-groups">
            {targetCategories.map((category) => (
              <fieldset className="salmon-target-group" key={category}>
                <legend className="visually-hidden">{category}</legend>
                <b aria-hidden="true">{category}</b>
                <div className="salmon-target-buttons">
                  {salmonTargets
                    .filter((target) => target.category === category)
                    .map((target) => (
                      <button
                        type="button"
                        aria-pressed={target.id === targetId}
                        className={target.id === targetId ? 'active' : ''}
                        key={target.id}
                        onClick={() => selectTarget(target.id)}
                      >
                        <span>{target.name}</span>
                        <small>{target.health} HP</small>
                      </button>
                    ))}
                </div>
              </fieldset>
            ))}
          </div>
          <div className="salmon-target-result comparison">
            <aside className="salmon-target-profile">
              <div>
                <small>TARGET / 当前目标</small>
                <strong>{selectedTarget.name}</strong>
                <b>{customTargetHealth} HP</b>
                {selectedTarget.healthExpression !==
                String(selectedTarget.health) ? (
                  <small>
                    参考构成 / {selectedTarget.healthExpression} ={' '}
                    {selectedTarget.health} HP
                  </small>
                ) : null}
                <p>
                  {selectedTarget.note}；手动修改 HP 后仍保留此目标的机制说明。
                </p>
              </div>
              <div
                className="salmon-target-image-slot"
                aria-label={`${selectedTarget.name}目标图片待接入`}
              >
                <span>目标图像预留区</span>
                <strong>{selectedTarget.name}</strong>
                <small>IMAGE ASSET / PENDING</small>
              </div>
            </aside>
            <div className="salmon-weapon-results">
              <p className="action-caption">
                {targetSolutions.some(Boolean)
                  ? '所需动作次数 · 同一目标下按次数比较，未计入动作耗时。'
                  : '当前四把武器的动作参数均待核验。'}
                {!targetSolutions.some(Boolean) && (
                  <button
                    type="button"
                    onClick={() => {
                      const samples = document.getElementById('action-samples');
                      samples?.focus({ preventScroll: true });
                      samples?.scrollIntoView({ block: 'center' });
                    }}
                  >
                    查看动作模型样本
                  </button>
                )}
              </p>
              {targetSolutions.map((solution, index) =>
                solution ? (
                  <article key={index}>
                    <header>
                      <small>0{index + 1} / WEAPON</small>
                      <b>{solution.weapon.name}</b>
                    </header>
                    <section>
                      <div className="action-compare">
                        {(['limit', 'routine'] as const).map((mode) => (
                          <div key={mode}>
                            <span>{mode === 'limit' ? '极限' : '日常'}</span>
                            <div aria-hidden="true">
                              <i
                                style={{
                                  width:
                                    (solution[mode].requiredActions /
                                      actionScale) *
                                      100 +
                                    '%',
                                }}
                              />
                            </div>
                            <b>{solution[mode].requiredActions} 次</b>
                          </div>
                        ))}
                      </div>
                      <details>
                        <summary>动作与伤害明细</summary>
                        <small className="salmon-action-labels">
                          极限手法 · {solution.performance.limit.label} /
                          日常手法 · {solution.performance.routine.label}
                        </small>
                        <strong>
                          {solution.performance.limit.label}：
                          {solution.limit.damageEquivalent.toFixed(2)} 确 → 实际{' '}
                          {solution.limit.requiredActions} 次动作
                        </strong>
                        <p>
                          极限 {solution.performance.limit.label}：
                          {solution.performance.limit.damagePerAction} ×{' '}
                          {solution.limit.requiredActions} ={' '}
                          {solution.limit.totalDamage}，溢出{' '}
                          {solution.limit.overkill}；日常{' '}
                          {solution.performance.routine.label}：
                          {solution.routine.damageEquivalent.toFixed(2)}{' '}
                          次动作等价 → 实际 {solution.routine.requiredActions}{' '}
                          次，
                          {solution.performance.routine.damagePerAction} ×{' '}
                          {solution.routine.requiredActions} ={' '}
                          {solution.routine.totalDamage}，溢出{' '}
                          {solution.routine.overkill}。
                        </p>
                      </details>
                    </section>
                  </article>
                ) : (
                  <article className="pending" key={index}>
                    <header>
                      <small>0{index + 1} / WEAPON</small>
                      <b>{selected[index].name}</b>
                    </header>
                    <section>
                      <strong>动作参数待核验</strong>
                      <p>
                        {getSalmonActionProfileBlock(selected[index].name)
                          ?.label ?? '完整动作周期待核验'}
                        ；不使用其他武器的参数代算。
                      </p>
                    </section>
                  </article>
                ),
              )}
            </div>
          </div>
        </section>
        <p className="glowfly-boundary">
          <AlertTriangle size={14} />
          <span>
            <b>当前先建立“极限／日常”两条主武器输出线。</b>WAVE
            与危险度对应的单位时间生命值压力尚未核验，因此暂不显示“过线／不过线”；副武器和特殊武器完全排除。狂潮中鲑鱼与金鲑鱼血量目前分别按{' '}
            {rushTargets[0].health} / {rushTargets[1].health} HP 建立参考目标。
          </span>
        </p>
        <nav
          className="salmon-evidence-actions"
          aria-label="鲑鱼跑压力模型证据入口"
        >
          <a
            href={salmonPressureProtocolUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="查看当前鲑鱼跑验证边界（在新窗口打开）"
          >
            查看验证边界 <ExternalLink size={12} aria-hidden="true" />
          </a>
          <a
            href={salmonPressureEvidenceSubmissionUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="提交鲑鱼跑实机证据（在新窗口打开）"
          >
            提交实机证据 <ExternalLink size={12} aria-hidden="true" />
          </a>
        </nav>
      </section>
    </section>
  );
}
