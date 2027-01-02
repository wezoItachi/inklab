'use client';
import {
  Suspense,
  lazy,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  Check,
  ClipboardCopy,
  Copy,
  Download,
  Eraser,
  Layers,
  Plus,
  RotateCcw,
  Search,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  COMPATIBLE_CLIENT_VERSION,
  DATA_VERSION,
  DATA_UPDATED_AT,
  getWeapon,
  getWeaponDisplayRole,
  hasReviewedWeaponRole,
  weapons,
  type Weapon,
} from '@/lib/weapon-catalog';

import {
  calculateAbilityTotals,
  calculateEffectiveAbilityTotals,
  clearLoadout,
  clearLoadoutSlot,
  getNextLoadoutSlotIndex,
  replaceLoadoutSlot,
  totalAp,
  type EditableLoadoutSlot,
} from '@/lib/loadouts';
import {
  compareRecommendationToSlots,
  findClosestRecommendationIndex,
  findMatchingRecommendationIndex,
  getSystemRecommendations,
  replaceGearPartFromRecommendation,
  summarizeRecommendationAp,
  type RecommendationGearPart,
} from '@/lib/system-recommendations';
import {
  normalizeCardText,
  normalizeTags,
} from '@/lib/export-loadout-metadata';
import {
  abilities,
  abilityFilterGroups,
  abilityParts,
  canPlaceAbilityInSlot,
  filterAbilitiesForSlot,
  getAbilitySearchRecovery,
  filterExclusiveAbilitiesForPart,
  getAbilityAssetUrl,
  getAbilityPartForSlot,
  toggleSelectedPart,
  type AbilityFilterGroup,
} from '@/lib/abilities';
import { AbilityIcon } from '@/components/ability-icon';
import type { ComparisonReference } from '@/lib/loadout-comparison';
import { CommunitySamplePanel } from '@/components/community-sample-panel';
import {
  buildLoadoutShareUrl,
  encodeLoadoutBuildKey,
  encodeLoadoutQuery,
  hasLoadoutShareQuery,
  LOCAL_LOADOUT_KEY,
} from '@/lib/loadout-share';
import {
  describeImportedBuild,
  getFocusedAbilitySlotIndex,
  getPersistedBuildDataVersion,
  getRestoredEditorDataVersion,
  resolveInitialEditorState,
  type ImportedBuildState,
} from '@/lib/editor-state';
import { copyTextToClipboard } from '@/lib/clipboard';
import { tryReplaceHistoryUrl } from '@/lib/browser-history';
import { withTimeout } from '@/lib/promise-timeout';
import { WeaponPicker } from '@/components/weapon-picker';
import { SectionErrorBoundary } from '@/components/section-error-boundary';
import type { WeaponPickerItem } from '@/lib/weapon-picker';
import {
  getNestedPageAnchorId,
  getPageHash,
  getPageTitle,
  LOCAL_LAB_MODE_KEY,
  parsePageHash,
  resolveInitialLabMode,
  type LabMode,
  type PageId,
} from '@/lib/page-navigation';
import {
  buildAbilityContext,
  getAbilityLabScopeNote,
} from '@/lib/ability-context';
import {
  getAbilityLabPanelKind,
  summarizeAbilityLabRoutes,
} from '@/lib/ability-lab-routing';
import { getAbilityModelCoverageNote } from '@/lib/ability-model-coverage';
import { getAbilityCurveDefinition } from '@/lib/ability-curves';
import {
  getMainWeaponAssetUrl,
  getSpecialWeaponAssetUrl,
  getSubWeaponAssetUrl,
} from '@/lib/weapon-assets';
import {
  createDefaultUniversalPlannerViewState,
  encodeUniversalPlannerState,
  encodeUniversalPlannerViewKey,
  getPersistedUniversalPlannerModelVersion,
  LOCAL_UNIVERSAL_PLANNER_KEY,
  restoreUniversalPlannerStateSnapshot,
  UNIVERSAL_PLANNER_MODEL_VERSION,
  type UniversalPlannerViewState,
} from '@/lib/universal-planner';
import {
  buildUniversalPlannerShareUrl,
  resolveUniversalPlannerShareInput,
} from '@/lib/universal-planner-share';
import type { SchemeFilters } from '@/lib/schemes';
import {
  INITIAL_STORAGE_AVAILABILITY,
  recordStorageRead,
  recordStorageWrite,
  summarizeStorageAvailability,
} from '@/lib/storage-availability';

const reviewedWeaponRoleCount = weapons.filter(hasReviewedWeaponRole).length;

const SalmonRunLab = lazy(() =>
  import('@/components/salmon-run-lab').then(({ SalmonRunLab }) => ({
    default: SalmonRunLab,
  })),
);

const AbilityWiki = lazy(() =>
  import('@/components/ability-wiki').then(({ AbilityWiki }) => ({
    default: AbilityWiki,
  })),
);

const SchemeLibrary = lazy(() =>
  import('@/components/scheme-library').then(({ SchemeLibrary }) => ({
    default: SchemeLibrary,
  })),
);

const MotionLab = lazy(() =>
  import('@/components/motion-lab').then(({ MotionLab }) => ({
    default: MotionLab,
  })),
);

const UniversalPlanner = lazy(() =>
  import('@/components/universal-planner').then(({ UniversalPlanner }) => ({
    default: UniversalPlanner,
  })),
);

const MainWeaponVerification = lazy(() =>
  import('@/components/main-weapon-verification').then(
    ({ MainWeaponVerification }) => ({ default: MainWeaponVerification }),
  ),
);

const MainWeaponEfficiencyPanel = lazy(() =>
  import('@/components/main-weapon-efficiency-panel').then(
    ({ MainWeaponEfficiencyPanel }) => ({ default: MainWeaponEfficiencyPanel }),
  ),
);

const MainInkSaverPanel = lazy(() =>
  import('@/components/main-ink-saver-panel').then(({ MainInkSaverPanel }) => ({
    default: MainInkSaverPanel,
  })),
);

const SubInkSaverPanel = lazy(() =>
  import('@/components/sub-ink-saver-panel').then(({ SubInkSaverPanel }) => ({
    default: SubInkSaverPanel,
  })),
);

const SubPowerPanel = lazy(() =>
  import('@/components/sub-power-panel').then(({ SubPowerPanel }) => ({
    default: SubPowerPanel,
  })),
);

const InkRecoveryPanel = lazy(() =>
  import('@/components/ink-recovery-panel').then(({ InkRecoveryPanel }) => ({
    default: InkRecoveryPanel,
  })),
);

const QuickSuperJumpPanel = lazy(() =>
  import('@/components/quick-super-jump-panel').then(
    ({ QuickSuperJumpPanel }) => ({ default: QuickSuperJumpPanel }),
  ),
);

const MovementSpeedPanel = lazy(() =>
  import('@/components/movement-speed-panel').then(
    ({ MovementSpeedPanel }) => ({ default: MovementSpeedPanel }),
  ),
);

const ActionIntensifyPanel = lazy(() =>
  import('@/components/action-intensify-panel').then(
    ({ ActionIntensifyPanel }) => ({ default: ActionIntensifyPanel }),
  ),
);

const EnemyInkResistancePanel = lazy(() =>
  import('@/components/enemy-ink-resistance-panel').then(
    ({ EnemyInkResistancePanel }) => ({ default: EnemyInkResistancePanel }),
  ),
);

const SpecialGaugePanel = lazy(() =>
  import('@/components/special-gauge-panel').then(({ SpecialGaugePanel }) => ({
    default: SpecialGaugePanel,
  })),
);

const SpecialPowerPanel = lazy(() =>
  import('@/components/special-power-panel').then(({ SpecialPowerPanel }) => ({
    default: SpecialPowerPanel,
  })),
);

const QuickRespawnPanel = lazy(() =>
  import('@/components/quick-respawn-panel').then(({ QuickRespawnPanel }) => ({
    default: QuickRespawnPanel,
  })),
);

const SubResistancePanel = lazy(() =>
  import('@/components/sub-resistance-panel').then(
    ({ SubResistancePanel }) => ({ default: SubResistancePanel }),
  ),
);

const FixedAbilityPanel = lazy(() =>
  import('@/components/fixed-ability-panel').then(({ FixedAbilityPanel }) => ({
    default: FixedAbilityPanel,
  })),
);

const LoadoutComparison = lazy(() =>
  import('@/components/loadout-comparison').then(({ LoadoutComparison }) => ({
    default: LoadoutComparison,
  })),
);

const LoadoutContextAnalysis = lazy(() =>
  import('@/components/loadout-context-analysis').then(
    ({ LoadoutContextAnalysis }) => ({ default: LoadoutContextAnalysis }),
  ),
);

const initialRecommendations = getSystemRecommendations(
  getWeapon(weapons[0].id),
);
const initialSlots = initialRecommendations[0].slots.map(
  (slot) => [...slot] as EditableLoadoutSlot,
);
const mainWeaponPickerItems: readonly WeaponPickerItem[] = weapons.map(
  (weapon) => ({
    id: weapon.id,
    name: weapon.name,
    family: weapon.family,
    badge: weapon.badge,
    imageUrl: getMainWeaponAssetUrl(weapon.id),
    meta: `${weapon.sub.name} · ${weapon.special}`,
    tags: [getWeaponDisplayRole(weapon)],
  }),
);
const describeAbilityApChanges = (
  changes: readonly { id: string; ap: number }[],
) =>
  changes
    .map(({ id, ap }) => {
      const ability = abilities.find((item) => item.id === id);
      return `${ability?.short ?? id} ${ap}AP`;
    })
    .join('、');
const describeChangedParts = (
  parts: readonly ('head' | 'clothes' | 'shoes')[],
) =>
  parts
    .map((part) => ({ head: '头', clothes: '衣', shoes: '鞋' })[part])
    .join('／');
const focusWorkspaceStart = () =>
  window.requestAnimationFrame(() =>
    document.getElementById('workspace-start')?.focus({ preventScroll: false }),
  );
const labStops = [
  ['loadout-editor', '编辑配装'],
  ['loadout-results', '配装结果'],
  ['ability-analysis', '单项分析'],
  ['loadout-context', '六区分析'],
] as const;

function jumpToLabSection(id: (typeof labStops)[number][0]) {
  const target = document.getElementById(id);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'start', behavior: 'instant' });
}

export default function Home() {
  const [page, setPage] = useState<PageId>('lab'),
    [labMode, setLabMode] = useState<LabMode>('single');
  const [plannerState, setPlannerState] = useState<UniversalPlannerViewState>(
    createDefaultUniversalPlannerViewState,
  );
  const [wikiQuery, setWikiQuery] = useState('');
  const [wikiFilters, setWikiFilters] = useState<string[]>([]);
  const [libraryQuery, setLibraryQuery] = useState('');
  const [libraryFilters, setLibraryFilters] = useState<SchemeFilters>({
    tags: [],
    modes: [],
    weaponIds: [],
  });
  const [weaponId, setWeaponId] = useState(weapons[0].id);
  const comparisonDialog = useRef<HTMLDialogElement>(null);
  const [showComparison, setShowComparison] = useState(false);
  const [references, setReferences] = useState<
    ReadonlyMap<string, ComparisonReference>
  >(() => new Map());
  const reference = references.get(weaponId);
  const primaryNavRef = useRef<HTMLElement>(null);
  const [group, setGroup] = useState<AbilityFilterGroup>('全部'),
    [query, setQuery] = useState('');
  const [cardTitle, setCardTitle] = useState(''),
    [cardAuthor, setCardAuthor] = useState(''),
    [cardTags, setCardTags] = useState(''),
    [cardNote, setCardNote] = useState('');
  const [exportStatus, setExportStatus] = useState<
    'idle' | 'working' | 'saved' | 'error'
  >('idle');
  const [slots, setSlots] = useState<EditableLoadoutSlot[]>(initialSlots),
    [focus, setFocus] = useState(initialRecommendations[0].focusAbilityId);
  const [clearedSlots, setClearedSlots] = useState<
    EditableLoadoutSlot[] | null
  >(null);
  const [clearNotice, setClearNotice] = useState<
    'idle' | 'cleared' | 'restored'
  >('idle');
  const [recommendationSource, setRecommendationSource] = useState<
    'system' | 'community'
  >('system');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(0);
  const [draggedAbilityId, setDraggedAbilityId] = useState<string | null>(null);
  const [analysisApPreview, setAnalysisApPreview] = useState<number | null>(
    null,
  );
  const [shareStatus, setShareStatus] = useState<
    'idle' | 'copying' | 'copied' | 'error' | 'unavailable'
  >('idle');
  const [summaryCopyStatus, setSummaryCopyStatus] = useState<
    'idle' | 'copying' | 'copied' | 'error'
  >('idle');
  const [localReady, setLocalReady] = useState(false);
  const [syncShareUrl, setSyncShareUrl] = useState(false);
  const [syncPlannerShareUrl, setSyncPlannerShareUrl] = useState(false);
  const [restoreNotice, setRestoreNotice] = useState<
    | 'url'
    | 'planner-url'
    | 'planner-local'
    | 'local'
    | 'invalid'
    | 'planner-invalid'
    | null
  >(null);
  const [importedShare, setImportedShare] = useState<
    ImportedBuildState & {
      stateKey: string;
    }
  >();
  const [importedPlannerShare, setImportedPlannerShare] = useState<{
    dataVersion: string;
    modelVersion: string | null;
    stateKey: string;
    source: 'link' | 'browser';
  }>();
  const [storageAreas, setStorageAreas] = useState(
    INITIAL_STORAGE_AVAILABILITY,
  );
  const storageStatus = summarizeStorageAvailability(storageAreas);
  const shareResetTimer = useRef<number | null>(null);
  const summaryCopyResetTimer = useRef<number | null>(null);
  const exportResetTimer = useRef<number | null>(null);
  const shareOperationId = useRef(0);
  const summaryCopyOperationId = useRef(0);
  const exportOperationId = useRef(0);
  const abilitySearchRef = useRef<HTMLInputElement>(null);
  const clearLoadoutButtonRef = useRef<HTMLButtonElement>(null);
  const undoClearButtonRef = useRef<HTMLButtonElement>(null);
  const exportInFlight = useRef(false);
  useEffect(
    () => () => {
      shareOperationId.current += 1;
      summaryCopyOperationId.current += 1;
      exportOperationId.current += 1;
      exportInFlight.current = false;
      if (shareResetTimer.current !== null)
        window.clearTimeout(shareResetTimer.current);
      if (summaryCopyResetTimer.current !== null)
        window.clearTimeout(summaryCopyResetTimer.current);
      if (exportResetTimer.current !== null)
        window.clearTimeout(exportResetTimer.current);
    },
    [],
  );
  useEffect(() => {
    const syncPageFromHash = () => {
      const hash = window.location.hash;
      setPage(parsePageHash(hash));
      if (!getNestedPageAnchorId(hash)) focusWorkspaceStart();
    };
    const initialSync = window.setTimeout(
      () => setPage(parsePageHash(window.location.hash)),
      0,
    );
    window.addEventListener('hashchange', syncPageFromHash);
    return () => {
      window.clearTimeout(initialSync);
      window.removeEventListener('hashchange', syncPageFromHash);
    };
  }, []);
  useEffect(() => {
    document.title = getPageTitle(page, labMode);
  }, [labMode, page]);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const navigation = primaryNavRef.current;
      const active = navigation?.querySelector<HTMLElement>(
        '[aria-current="page"]',
      );
      if (
        !navigation ||
        !active ||
        navigation.scrollWidth <= navigation.clientWidth
      )
        return;
      const centered =
        active.offsetLeft - (navigation.clientWidth - active.offsetWidth) / 2;
      navigation.scrollLeft = Math.min(
        Math.max(0, centered),
        navigation.scrollWidth - navigation.clientWidth,
      );
    });
    return () => window.cancelAnimationFrame(frame);
  }, [page]);
  const selectedPart =
    selectedSlot === null ? null : getAbilityPartForSlot(selectedSlot);
  const filtered =
    selectedSlot === null
      ? []
      : filterAbilitiesForSlot({
          slotIndex: selectedSlot,
          filterGroup: group,
          query,
        }).filter(({ group: abilityGroup }) => !abilityGroup.endsWith('限定'));
  const exclusiveAbilities =
    selectedPart === null
      ? []
      : filterExclusiveAbilitiesForPart({
          partId: selectedPart.id,
          filterGroup: group,
          query,
        });
  const recovery =
    selectedSlot !== null && !filtered.length && !exclusiveAbilities.length
      ? getAbilitySearchRecovery(selectedSlot, query)
      : null;
  const focusAbilityResults = (firstButton = false) => {
    const pool = document.getElementById('ability-pool-results');
    if (!pool) return;
    const target = firstButton ? (pool.querySelector('button') ?? pool) : pool;
    target.focus({ preventScroll: true });
    abilitySearchRef.current?.scrollIntoView({
      block: 'start',
      behavior: 'instant',
    });
  };
  const showMatchingAbilities = (firstSlot?: number) => {
    if (firstSlot !== undefined) setSelectedSlot(firstSlot);
    setGroup('全部');
    window.requestAnimationFrame(() => focusAbilityResults());
  };
  const rawTotals = useMemo(
    () =>
      calculateAbilityTotals(slots).map(({ id, ap }) => ({
        a: abilities.find((x) => x.id === id),
        ap,
      })),
    [slots],
  );
  const totals = useMemo(
    () =>
      calculateEffectiveAbilityTotals(slots).map(({ id, ap }) => ({
        a: abilities.find((x) => x.id === id),
        ap,
      })),
    [slots],
  );
  const equippedAp = totalAp(slots);
  const effectiveAp = totals.reduce((sum, item) => sum + item.ap, 0);
  const abilityRouteSummary = useMemo(
    () =>
      summarizeAbilityLabRoutes(totals.flatMap(({ a }) => (a ? [a.id] : []))),
    [totals],
  );
  const equippedFocusAp = totals.find((x) => x.a?.id === focus)?.ap ?? 0;
  const focusedAbility = abilities.find(({ id }) => id === focus) ?? null;
  const focusedAbilityIsEquipped = totals.some(({ a }) => a?.id === focus);
  const currentAp = analysisApPreview ?? equippedFocusAp;
  const weapon = getWeapon(weaponId);
  const recommendations = useMemo(
    () => getSystemRecommendations(weapon),
    [weapon],
  );
  const activePreset = useMemo(
    () => findMatchingRecommendationIndex(slots, recommendations),
    [recommendations, slots],
  );
  const recommendationComparisons = useMemo(
    () =>
      recommendations.map((recommendation) =>
        compareRecommendationToSlots(slots, recommendation),
      ),
    [recommendations, slots],
  );
  const closestRecommendationIndex = useMemo(
    () => findClosestRecommendationIndex(slots, recommendations),
    [recommendations, slots],
  );
  const explainedRecommendationIndex =
    activePreset >= 0 ? activePreset : closestRecommendationIndex;
  const explainedRecommendation =
    recommendations[explainedRecommendationIndex] ?? null;
  const currentPresetName = recommendations[activePreset]?.name ?? '自定义配装';
  const currentComparison = { name: currentPresetName, slots, focus };
  const changedSlotCount = reference?.slots.filter(
    ([id], index) => id !== slots[index][0],
  ).length;
  const currentBuildStateKey = encodeLoadoutBuildKey({
    weaponId,
    slots,
  });
  const activeImportedShare =
    importedShare?.stateKey === currentBuildStateKey ? importedShare : null;
  const importedBuildWarning = activeImportedShare
    ? describeImportedBuild(activeImportedShare, DATA_VERSION)
    : null;
  const activeImportedPlannerShare =
    importedPlannerShare?.stateKey ===
    encodeUniversalPlannerViewKey(plannerState)
      ? importedPlannerShare
      : null;
  useEffect(() => {
    let noticeTimer: number | undefined;
    const timer = window.setTimeout(() => {
      const weaponIds = new Set(weapons.map(({ id }) => id)),
        abilityIds = new Set(abilities.map(({ id }) => id));
      let saved: string | null = null;
      let savedPlanner: string | null = null;
      let savedLabMode: string | null = null;
      try {
        saved = localStorage.getItem(LOCAL_LOADOUT_KEY);
        savedPlanner = localStorage.getItem(LOCAL_UNIVERSAL_PLANNER_KEY);
        savedLabMode = localStorage.getItem(LOCAL_LAB_MODE_KEY);
        setStorageAreas(recordStorageRead(true));
      } catch {
        setStorageAreas(recordStorageRead(false));
      }
      const restored = resolveInitialEditorState({
        urlSearch: window.location.search,
        savedSearch: saved,
        defaultWeaponId: weapons[0].id,
        weaponIds,
        abilityIds,
      });
      const restoredPlanner = restoreUniversalPlannerStateSnapshot(
        savedPlanner,
        weaponIds,
        DATA_VERSION,
      );
      const plannerShareInput = resolveUniversalPlannerShareInput({
        search: window.location.search,
        validWeaponIds: weaponIds,
        conflictsWithLoadout: hasLoadoutShareQuery(window.location.search),
      });
      const sharedPlanner = plannerShareInput.shared;
      if (sharedPlanner) {
        const sharedPlannerState = {
          selectedIds: sharedPlanner.selectedIds,
          goal: sharedPlanner.goal,
          selectedPartId: sharedPlanner.selectedPartId,
        };
        setPlannerState(sharedPlannerState);
        setImportedPlannerShare({
          dataVersion: sharedPlanner.dataVersion,
          modelVersion: sharedPlanner.modelVersion,
          stateKey: encodeUniversalPlannerViewKey(sharedPlannerState),
          source: 'link',
        });
        setSyncPlannerShareUrl(true);
      } else if (restoredPlanner) {
        setPlannerState(restoredPlanner.state);
        if (restoredPlanner.modelVersion !== UNIVERSAL_PLANNER_MODEL_VERSION) {
          setImportedPlannerShare({
            dataVersion: restoredPlanner.dataVersion,
            modelVersion: restoredPlanner.modelVersion,
            stateKey: encodeUniversalPlannerViewKey(restoredPlanner.state),
            source: 'browser',
          });
        }
      }
      const invalidShare =
        hasLoadoutShareQuery(window.location.search) &&
        restored.source !== 'url';
      const restoredDataVersion = getRestoredEditorDataVersion({
        source: restored.source,
        urlSearch: window.location.search,
        savedSearch: saved,
      });
      if (restored.source !== 'default') {
        setWeaponId(restored.state.weaponId);
        setSlots(restored.state.slots);
        setFocus(restored.state.focus);
        setSelectedSlot(restored.state.selectedSlot);
        if (!restoredDataVersion || restoredDataVersion !== DATA_VERSION)
          setImportedShare({
            dataVersion: restoredDataVersion ?? null,
            source: restored.source,
            stateKey: encodeLoadoutBuildKey({
              weaponId: restored.state.weaponId,
              slots: restored.state.slots,
            }),
          });
      }
      if (plannerShareInput.invalid) {
        setRestoreNotice('planner-invalid');
        noticeTimer = window.setTimeout(() => setRestoreNotice(null), 5000);
      } else if (sharedPlanner) {
        setRestoreNotice('planner-url');
        noticeTimer = window.setTimeout(() => setRestoreNotice(null), 5000);
      } else if (
        restoredPlanner &&
        restoredPlanner.modelVersion !== UNIVERSAL_PLANNER_MODEL_VERSION &&
        savedLabMode === 'planner'
      ) {
        setRestoreNotice('planner-local');
        noticeTimer = window.setTimeout(() => setRestoreNotice(null), 5000);
      } else if (invalidShare) {
        setRestoreNotice('invalid');
        noticeTimer = window.setTimeout(() => setRestoreNotice(null), 5000);
      } else if (restoredPlanner && savedLabMode === 'planner') {
        setRestoreNotice('local');
        noticeTimer = window.setTimeout(() => setRestoreNotice(null), 5000);
      } else if (restored.source !== 'default') {
        setRestoreNotice(restored.source);
        noticeTimer = window.setTimeout(() => setRestoreNotice(null), 5000);
      }
      setLabMode(
        sharedPlanner
          ? 'planner'
          : resolveInitialLabMode(savedLabMode, restored.source === 'url'),
      );
      if (restored.source === 'url') setSyncShareUrl(true);
      setLocalReady(true);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (noticeTimer !== undefined) window.clearTimeout(noticeTimer);
    };
  }, []);
  useEffect(() => {
    if (localReady) {
      let storageWriteSucceeded: boolean;
      let shareUrlUpdateFailed = false;
      const persistedDataVersion = getPersistedBuildDataVersion({
        restoredSource: importedShare?.source ?? null,
        restoredDataVersion: importedShare?.dataVersion ?? null,
        restoredStateKey: importedShare?.stateKey ?? null,
        currentStateKey: currentBuildStateKey,
        currentDataVersion: DATA_VERSION,
      });
      try {
        localStorage.setItem(
          LOCAL_LOADOUT_KEY,
          encodeLoadoutQuery(
            { weaponId, slots, focusAbilityId: focus },
            persistedDataVersion,
          ),
        );
        storageWriteSucceeded = true;
      } catch {
        storageWriteSucceeded = false;
      }
      if (syncShareUrl) {
        const updated = tryReplaceHistoryUrl(
          window.history,
          buildLoadoutShareUrl(
            window.location.origin,
            window.location.pathname,
            { weaponId, slots, focusAbilityId: focus },
            window.location.hash || '#lab',
          ),
        );
        shareUrlUpdateFailed = !updated;
      }
      const timer = window.setTimeout(() => {
        setStorageAreas((current) =>
          recordStorageWrite(current, 'loadout', storageWriteSucceeded),
        );
        if (shareUrlUpdateFailed) setSyncShareUrl(false);
      }, 0);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [
    currentBuildStateKey,
    focus,
    importedShare,
    localReady,
    slots,
    syncShareUrl,
    weaponId,
  ]);
  useEffect(() => {
    if (!localReady) return undefined;
    let storageWriteSucceeded: boolean;
    let plannerUrlUpdateFailed = false;
    const plannerStateKey = encodeUniversalPlannerViewKey(plannerState);
    const persistedModelVersion = getPersistedUniversalPlannerModelVersion({
      restoredSource: importedPlannerShare?.source ?? null,
      restoredModelVersion: importedPlannerShare?.modelVersion ?? null,
      restoredStateKey: importedPlannerShare?.stateKey ?? null,
      currentStateKey: plannerStateKey,
      currentModelVersion: UNIVERSAL_PLANNER_MODEL_VERSION,
    });
    try {
      localStorage.setItem(
        LOCAL_UNIVERSAL_PLANNER_KEY,
        encodeUniversalPlannerState(
          plannerState,
          DATA_VERSION,
          persistedModelVersion,
        ),
      );
      storageWriteSucceeded = true;
    } catch {
      storageWriteSucceeded = false;
    }
    if (
      syncPlannerShareUrl &&
      importedPlannerShare?.stateKey !== plannerStateKey
    ) {
      plannerUrlUpdateFailed = !tryReplaceHistoryUrl(
        window.history,
        buildUniversalPlannerShareUrl(window.location.href, plannerState),
      );
    }
    const timer = window.setTimeout(() => {
      setStorageAreas((current) =>
        recordStorageWrite(current, 'planner', storageWriteSucceeded),
      );
      if (plannerUrlUpdateFailed) setSyncPlannerShareUrl(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [importedPlannerShare, localReady, plannerState, syncPlannerShareUrl]);
  useEffect(() => {
    if (!localReady) return undefined;
    let storageWriteSucceeded: boolean;
    try {
      localStorage.setItem(LOCAL_LAB_MODE_KEY, labMode);
      storageWriteSucceeded = true;
    } catch {
      storageWriteSucceeded = false;
    }
    const statusTimer = window.setTimeout(
      () =>
        setStorageAreas((current) =>
          recordStorageWrite(current, 'lab-mode', storageWriteSucceeded),
        ),
      0,
    );
    return () => {
      window.clearTimeout(statusTimer);
    };
  }, [labMode, localReady]);
  useEffect(() => {
    if (clearNotice === 'idle') return undefined;
    const timer = window.setTimeout(() => {
      setClearNotice('idle');
      setClearedSlots(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [clearNotice]);
  useEffect(() => {
    if (!clearedSlots || slots.every(([abilityId]) => abilityId === null))
      return undefined;
    const timer = window.setTimeout(() => {
      setClearedSlots(null);
      setClearNotice('idle');
    }, 0);
    return () => window.clearTimeout(timer);
  }, [clearedSlots, slots]);
  useEffect(() => {
    if (!localReady) return undefined;
    shareOperationId.current += 1;
    summaryCopyOperationId.current += 1;
    if (shareResetTimer.current !== null) {
      window.clearTimeout(shareResetTimer.current);
      shareResetTimer.current = null;
    }
    if (summaryCopyResetTimer.current !== null) {
      window.clearTimeout(summaryCopyResetTimer.current);
      summaryCopyResetTimer.current = null;
    }
    const timer = window.setTimeout(() => {
      setShareStatus('idle');
      setSummaryCopyStatus('idle');
    }, 0);
    return () => window.clearTimeout(timer);
  }, [focus, localReady, slots, weaponId]);
  const applyRecommendation = (i: number) => {
    const recommendation = recommendations[i];
    if (!recommendation) return;
    const nextSlots = recommendation.slots.map(
      (slot) => [...slot] as EditableLoadoutSlot,
    );
    setSlots(nextSlots);
    setSelectedSlot(
      getFocusedAbilitySlotIndex(nextSlots, recommendation.focusAbilityId),
    );
    setFocus(recommendation.focusAbilityId);
    setAnalysisApPreview(null);
  };
  const applyRecommendationPart = (part: RecommendationGearPart) => {
    const recommendation = recommendations[closestRecommendationIndex];
    if (!recommendation) return;
    const partIndex = { head: 0, clothes: 1, shoes: 2 }[part];
    setSlots(replaceGearPartFromRecommendation(slots, recommendation, part));
    setSelectedSlot(partIndex * 4);
    setFocus(recommendation.slots[partIndex * 4]?.[0] ?? focus);
    setAnalysisApPreview(null);
    window.requestAnimationFrame(() => {
      document
        .querySelector<HTMLButtonElement>(
          `[data-slot-index="${partIndex * 4}"]`,
        )
        ?.focus();
    });
  };
  const openPlannerWeapon = (nextWeaponId: string) => {
    const nextWeapon = getWeapon(nextWeaponId);
    const mainRecommendation = getSystemRecommendations(nextWeapon)[0];
    setWeaponId(nextWeapon.id);
    setSlots(
      mainRecommendation.slots.map((slot) => [...slot] as EditableLoadoutSlot),
    );
    setSelectedSlot(0);
    setFocus(mainRecommendation.focusAbilityId);
    setAnalysisApPreview(null);
    setLabMode('single');
    focusWorkspaceStart();
  };
  const selectWeapon = (nextWeaponId: string) => {
    setWeaponId(nextWeaponId);
    setAnalysisApPreview(null);
  };
  const navigatePage = (nextPage: PageId) => {
    setPage(nextPage);
    const nextHash = getPageHash(nextPage);
    if (window.location.hash !== nextHash) window.location.hash = nextHash;
    focusWorkspaceStart();
  };
  const navigateFromLink = (
    event: ReactMouseEvent<HTMLAnchorElement>,
    nextPage: PageId,
    resetLabMode = false,
  ) => {
    if (
      event.button !== 0 ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    event.preventDefault();
    navigatePage(nextPage);
    if (resetLabMode) setLabMode('single');
  };
  const openScheme = (
    nextWeaponId: string,
    nextSlots: EditableLoadoutSlot[],
    nextFocusAbilityId: string,
  ) => {
    setRestoreNotice(null);
    setImportedShare(undefined);
    setWeaponId(nextWeaponId);
    setSlots(nextSlots);
    setSelectedSlot(getFocusedAbilitySlotIndex(nextSlots, nextFocusAbilityId));
    setFocus(nextFocusAbilityId);
    setAnalysisApPreview(null);
    navigatePage('lab');
    setLabMode('single');
  };
  const selectAnalysis = (id: string) => {
    setFocus(id);
    setAnalysisApPreview(null);
  };
  const selectLoadoutSlot = (index: number) => {
    if (selectedSlot === index) {
      setSlots((current) => clearLoadoutSlot(current, index));
      setAnalysisApPreview(null);
      return;
    }
    setSelectedSlot(index);
    if (index % 4 !== 0 && group === '限定') setGroup('全部');
  };
  const selectAbilityPart = (firstSlot: number) => {
    setSelectedSlot((current) => toggleSelectedPart(current, firstSlot));
  };
  const selectAbilityGroup = (nextGroup: AbilityFilterGroup) => {
    setGroup(nextGroup);
    if (nextGroup === '限定' && selectedSlot !== null && selectedSlot % 4 !== 0)
      setSelectedSlot(getAbilityPartForSlot(selectedSlot).firstSlot);
  };
  const placeAbility = (id: string, index: number, advance: boolean) => {
    if (!canPlaceAbilityInSlot(id, index)) return;
    setSlots((current) => replaceLoadoutSlot(current, index, id));
    setFocus(id);
    setAnalysisApPreview(null);
    const next = advance ? getNextLoadoutSlotIndex(index) : index;
    setSelectedSlot(next);
    if (next % 4 !== 0 && group === '限定') setGroup('全部');
  };
  // The exclusive pool changes height as sequential fills move between gear parts.
  // Keep the tapped fragment under the pointer through that render.
  const tappedFragment = useRef<{
    button: HTMLButtonElement;
    top: number;
  } | null>(null);
  useLayoutEffect(() => {
    const anchor = tappedFragment.current;
    tappedFragment.current = null;
    if (!anchor?.button.isConnected) return;
    const dy = anchor.button.getBoundingClientRect().top - anchor.top;
    if (Math.abs(dy) >= 1) window.scrollBy({ top: dy, behavior: 'instant' });
  }, [slots]);
  const replaceSelectedSlot = (
    id: string,
    event: ReactMouseEvent<HTMLButtonElement>,
  ) => {
    if (selectedSlot === null) return;
    if (event.detail > 0) {
      const button = event.currentTarget;
      tappedFragment.current = {
        button,
        top: button.getBoundingClientRect().top,
      };
    }
    placeAbility(id, selectedSlot, true);
  };
  const updateReference = (choice?: ComparisonReference) => {
    setReferences((previous) => {
      const next = new Map(previous);
      if (choice) next.set(weaponId, choice);
      else next.delete(weaponId);
      return next;
    });
  };
  const openComparison = () => {
    setShowComparison(true);
    comparisonDialog.current?.showModal();
    comparisonDialog.current?.scrollTo(0, 0);
  };
  const editAfterComparison = () => {
    comparisonDialog.current?.close();
    if (selectedSlot === null) setSelectedSlot(0);
    window.requestAnimationFrame(() => {
      const button = document.getElementById('comparison-status');
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: 'start' });
    });
  };
  const swapComparison = () => {
    if (!reference) return;
    updateReference(currentComparison);
    setSlots(reference.slots.map(([id, ap]) => [id, ap]));
    setFocus(reference.focus);
    const index = getFocusedAbilitySlotIndex(reference.slots, reference.focus);
    setSelectedSlot(index);
    if (index % 4 !== 0 && group === '限定') setGroup('全部');
    setAnalysisApPreview(null);
    setClearNotice('idle');
    setClearedSlots(null);
  };
  const resetLoadout = () => {
    setClearedSlots(slots.map((slot) => [...slot] as EditableLoadoutSlot));
    setSlots(clearLoadout(slots));
    setSelectedSlot(0);
    setAnalysisApPreview(null);
    setClearNotice('cleared');
    window.requestAnimationFrame(() => undoClearButtonRef.current?.focus());
  };
  const undoResetLoadout = () => {
    if (!clearedSlots) return;
    setSlots(clearedSlots.map((slot) => [...slot] as EditableLoadoutSlot));
    setSelectedSlot(0);
    setAnalysisApPreview(null);
    setClearedSlots(null);
    setClearNotice('restored');
    window.requestAnimationFrame(() => clearLoadoutButtonRef.current?.focus());
  };
  const copyShareLink = async () => {
    const operationId = ++shareOperationId.current;
    if (shareResetTimer.current !== null) {
      window.clearTimeout(shareResetTimer.current);
      shareResetTimer.current = null;
    }
    setShareStatus('copying');
    const url = buildLoadoutShareUrl(
      window.location.origin,
      window.location.pathname,
      {
        weaponId,
        slots,
        focusAbilityId: focus,
      },
    );
    const addressUpdated = tryReplaceHistoryUrl(window.history, url);
    setSyncShareUrl(addressUpdated);
    const copied = await copyTextToClipboard(url);
    if (operationId !== shareOperationId.current) return;
    if (copied) {
      setShareStatus('copied');
      shareResetTimer.current = window.setTimeout(() => {
        setShareStatus('idle');
        shareResetTimer.current = null;
      }, 1800);
    } else {
      setShareStatus(addressUpdated ? 'error' : 'unavailable');
    }
  };
  const copyLoadoutSummary = async () => {
    const operationId = ++summaryCopyOperationId.current;
    if (summaryCopyResetTimer.current !== null) {
      window.clearTimeout(summaryCopyResetTimer.current);
      summaryCopyResetTimer.current = null;
    }
    setSummaryCopyStatus('copying');
    const url = buildLoadoutShareUrl(
      window.location.origin,
      window.location.pathname,
      {
        weaponId,
        slots,
        focusAbilityId: focus,
      },
    );
    const addressUpdated = tryReplaceHistoryUrl(window.history, url);
    setSyncShareUrl(addressUpdated);
    try {
      const { buildLoadoutTextSummary } = await withTimeout(
        import('@/lib/loadout-summary'),
        10_000,
        'loadout summary module timeout',
      );
      if (operationId !== summaryCopyOperationId.current) return;
      const copied = await copyTextToClipboard(
        buildLoadoutTextSummary({
          dataVersion: DATA_VERSION,
          weapon,
          slots,
          focusAbilityId: focus,
          shareUrl: url,
        }),
      );
      if (operationId !== summaryCopyOperationId.current) return;
      setSummaryCopyStatus(copied ? 'copied' : 'error');
      if (copied)
        summaryCopyResetTimer.current = window.setTimeout(() => {
          setSummaryCopyStatus('idle');
          summaryCopyResetTimer.current = null;
        }, 1800);
    } catch {
      if (operationId === summaryCopyOperationId.current)
        setSummaryCopyStatus('error');
    }
  };
  const savePng = async () => {
    if (exportInFlight.current) return;
    exportInFlight.current = true;
    const operationId = ++exportOperationId.current;
    if (exportResetTimer.current !== null) {
      window.clearTimeout(exportResetTimer.current);
      exportResetTimer.current = null;
    }
    setExportStatus('working');
    const title =
      normalizeCardText(cardTitle, 30) ||
      `${weapon.name} · ${currentPresetName}`;
    const tags = normalizeTags(cardTags);
    if (!tags.length) {
      tags.push(weapon.family, currentPresetName, `槽位${equippedAp}AP`);
      if (effectiveAp !== equippedAp) tags.push(`生效${effectiveAp}AP`);
    }
    try {
      const { exportLoadoutPng } = await withTimeout(
        import('@/lib/export-loadout-png'),
        10_000,
        'loadout export module timeout',
      );
      await exportLoadoutPng({
        title,
        author: normalizeCardText(cardAuthor, 18) || '匿名玩家',
        tags,
        note:
          normalizeCardText(cardNote, 70) ||
          `围绕 ${weapon.name} 的 ${currentPresetName} 方向继续微调。`,
        dataVersion: DATA_VERSION,
        weapon: {
          name: weapon.name,
          badge: weapon.badge,
          family: weapon.family,
          sub: weapon.sub.name,
          special: weapon.special,
          mainImageUrl: getMainWeaponAssetUrl(weapon.id),
          subImageUrl: getSubWeaponAssetUrl(weapon.sub.id),
          specialImageUrl: getSpecialWeaponAssetUrl(weapon.specialId),
        },
        slots: slots.map(([id, ap]) => {
          const ability = abilities.find((item) => item.id === id);
          return {
            short: ability?.short || '空槽',
            ap: id ? ap : 0,
            iconUrl: id ? getAbilityAssetUrl(id) : undefined,
          };
        }),
        totals: totals.map(({ a, ap }) => ({
          short: a?.short || '未知',
          ap,
          iconUrl: a ? getAbilityAssetUrl(a.id) : undefined,
        })),
        effectiveApBonus: effectiveAp - equippedAp,
      });
      if (operationId !== exportOperationId.current) return;
      setExportStatus('saved');
      exportResetTimer.current = window.setTimeout(() => {
        setExportStatus('idle');
        exportResetTimer.current = null;
      }, 1800);
    } catch {
      if (operationId === exportOperationId.current) setExportStatus('error');
    } finally {
      if (operationId === exportOperationId.current)
        exportInFlight.current = false;
    }
  };
  const pageMeta = {
    lab: { code: 'LAB-01', label: '配装实验区', zone: 'city' },
    salmon: { code: 'FIELD-02', label: '鲑鱼跑压力实验区', zone: 'field' },
    wiki: { code: 'INDEX-03', label: '能力资料索引', zone: 'city' },
    library: { code: 'ARCHIVE-04', label: '玩家样本档案', zone: 'city' },
    motion: { code: 'RIG-05', label: '操作校准区', zone: 'field' },
  }[page];
  const restoreStatusText =
    restoreNotice === 'url'
      ? (importedBuildWarning?.announcement ??
        '已从分享链接导入武器、完整槽位状态与当前分析能力。')
      : restoreNotice === 'planner-url'
        ? activeImportedPlannerShare &&
          (activeImportedPlannerShare.dataVersion !== DATA_VERSION ||
            activeImportedPlannerShare.modelVersion !==
              UNIVERSAL_PLANNER_MODEL_VERSION)
          ? `已从数据 Ver. ${activeImportedPlannerShare.dataVersion}／规则 ${activeImportedPlannerShare.modelVersion ?? '未记录'} 的规划链接导入条件；当前按数据 Ver. ${DATA_VERSION}／规则 ${UNIVERSAL_PLANNER_MODEL_VERSION} 重新计算。`
          : '已从分享链接导入比较武器、排序目标与检查部位。'
        : restoreNotice === 'planner-local'
          ? `已恢复规则 ${activeImportedPlannerShare?.modelVersion ?? '未记录'} 的本机规划条件；当前按规则 ${UNIVERSAL_PLANNER_MODEL_VERSION} 重新计算。`
          : restoreNotice === 'local'
            ? labMode === 'planner'
              ? '已恢复此浏览器上次保存的通用规划条件。'
              : (importedBuildWarning?.announcement ??
                '已恢复此浏览器上次保存的配装与分析能力。')
            : restoreNotice === 'invalid'
              ? '分享链接无效，已使用安全回退配装；原地址保持不变。'
              : restoreNotice === 'planner-invalid'
                ? '通用规划链接无效或与单套配装链接冲突。未导入链接中的配装或规划，原地址保持不变。'
                : '';
  const operationAnnouncement =
    exportStatus === 'saved'
      ? '配装图片已保存。'
      : exportStatus === 'error'
        ? '配装图片保存失败，可以重试。'
        : shareStatus === 'copied'
          ? '分享链接已复制。'
          : shareStatus === 'copying'
            ? '正在复制分享链接。'
            : shareStatus === 'error'
              ? '分享链接复制失败，链接已写入浏览器地址栏。'
              : shareStatus === 'unavailable'
                ? '分享链接复制失败，浏览器也拒绝更新地址栏。'
                : summaryCopyStatus === 'copied'
                  ? '配装摘要已复制。'
                  : summaryCopyStatus === 'copying'
                    ? '正在复制配装摘要。'
                    : summaryCopyStatus === 'error'
                      ? '配装摘要复制失败，可以重试。'
                      : restoreStatusText
                        ? restoreStatusText
                        : clearNotice === 'cleared'
                          ? '配装已清空，五秒内可以撤销。'
                          : clearNotice === 'restored'
                            ? '已撤销清空并恢复原配装。'
                            : storageStatus === 'unavailable'
                              ? '部分本地保存不可用，请查看当前配装或通用规划中的具体提示。'
                              : '';
  return (
    <main className={`lab-surface zone-${pageMeta.zone}`}>
      <a
        className="skip-link"
        href="#workspace-start"
        onClick={(event) => {
          event.preventDefault();
          focusWorkspaceStart();
        }}
      >
        跳到当前实验区
      </a>
      <output className="visually-hidden" aria-live="polite" aria-atomic="true">
        {operationAnnouncement}
      </output>
      <header className="topbar">
        <div className="brand">
          <span>S3</span>
          <div>
            INKLAB <b>墨水研究与配装实验室</b>
          </div>
        </div>
        <nav ref={primaryNavRef} aria-label="主要栏目">
          <a
            href={getPageHash('lab')}
            data-code="01"
            className={page === 'lab' ? 'active' : ''}
            aria-current={page === 'lab' ? 'page' : undefined}
            onClick={(event) => navigateFromLink(event, 'lab', true)}
          >
            实验室
          </a>
          <a
            href={getPageHash('salmon')}
            data-code="02"
            className={page === 'salmon' ? 'active' : ''}
            aria-current={page === 'salmon' ? 'page' : undefined}
            onClick={(event) => navigateFromLink(event, 'salmon')}
          >
            鲑鱼跑实验室
          </a>
          <a
            href={getPageHash('wiki')}
            data-code="03"
            className={page === 'wiki' ? 'active' : ''}
            aria-current={page === 'wiki' ? 'page' : undefined}
            onClick={(event) => navigateFromLink(event, 'wiki')}
          >
            能力百科
          </a>
          <a
            href={getPageHash('library')}
            data-code="04"
            className={page === 'library' ? 'active' : ''}
            aria-current={page === 'library' ? 'page' : undefined}
            onClick={(event) => navigateFromLink(event, 'library')}
          >
            玩家方案
          </a>
          <a
            href={getPageHash('motion')}
            data-code="05"
            className={page === 'motion' ? 'active' : ''}
            aria-current={page === 'motion' ? 'page' : undefined}
            onClick={(event) => navigateFromLink(event, 'motion')}
          >
            操作实验
          </a>
        </nav>
        <output className="ghost lab-system-status" aria-label="本地系统在线">
          <i /> 系统在线 <small>LOCAL</small>
        </output>
      </header>
      <div className="lab-telemetry" aria-label="当前实验室状态">
        <span>
          <i /> INKLAB RESEARCH SYSTEM
        </span>
        <b>
          {pageMeta.code} / {pageMeta.label}
        </b>
        <span>
          GAME CLIENT / VER.{COMPATIBLE_CLIENT_VERSION} · DATASET / VER.
          {DATA_VERSION} · {DATA_UPDATED_AT}
        </span>
        <span>SESSION / LOCAL</span>
      </div>
      <span
        id="workspace-start"
        className="workspace-focus-anchor"
        tabIndex={-1}
      >
        <span className="visually-hidden">{pageMeta.label}内容开始</span>
      </span>
      <SectionErrorBoundary
        key={page === 'lab' ? `${page}:${labMode}` : page}
        sectionLabel={pageMeta.label}
      >
        {page === 'salmon' ? (
          <Suspense
            fallback={
              <section
                className="workspace page-loading-state"
                aria-live="polite"
              >
                <small>SALMON RUN LAB / LOADING</small>
                <h1>正在载入鲑鱼跑实验室…</h1>
                <p>正在准备打工武器、轮换与压力实验数据。</p>
              </section>
            }
          >
            <SalmonRunLab />
          </Suspense>
        ) : page === 'wiki' ? (
          <Suspense
            fallback={
              <section
                className="workspace page-loading-state"
                aria-live="polite"
              >
                <small>ABILITY INDEX / LOADING</small>
                <h1>正在载入能力百科…</h1>
                <p>正在准备能力目录、筛选和核验状态。</p>
              </section>
            }
          >
            <AbilityWiki
              focus={focus}
              setFocus={selectAnalysis}
              query={wikiQuery}
              setQuery={setWikiQuery}
              filters={wikiFilters}
              setFilters={setWikiFilters}
              onOpenLab={() => {
                navigatePage('lab');
                setLabMode('single');
                setSelectedSlot(getFocusedAbilitySlotIndex(slots, focus));
              }}
            />
          </Suspense>
        ) : page === 'library' ? (
          <Suspense
            fallback={
              <section
                className="workspace page-loading-state"
                aria-live="polite"
              >
                <small>PLAYER BUILDS / LOADING</small>
                <h1>正在载入玩家方案库…</h1>
                <p>正在准备组合标签、完整配装与分享入口。</p>
              </section>
            }
          >
            <SchemeLibrary
              onOpen={openScheme}
              query={libraryQuery}
              setQuery={setLibraryQuery}
              filters={libraryFilters}
              setFilters={setLibraryFilters}
            />
          </Suspense>
        ) : page === 'motion' ? (
          <Suspense
            fallback={
              <section
                className="workspace page-loading-state"
                aria-live="polite"
              >
                <small>CONTROL LAB / LOADING</small>
                <h1>正在载入鱿鱼滚行练习器…</h1>
                <p>正在准备输入监听、练习判定与行动轨迹。</p>
              </section>
            }
          >
            <MotionLab />
          </Suspense>
        ) : (
          <>
            <fieldset
              className="lab-switch"
              disabled={!localReady}
              aria-busy={!localReady}
            >
              <legend className="visually-hidden">配装实验模式</legend>
              <button
                type="button"
                className={labMode === 'single' ? 'active' : ''}
                aria-pressed={labMode === 'single'}
                onClick={() => setLabMode('single')}
              >
                <Zap size={15} /> 单套配装分析
              </button>
              <button
                type="button"
                className={labMode === 'planner' ? 'active' : ''}
                aria-pressed={labMode === 'planner'}
                onClick={() => setLabMode('planner')}
              >
                <Layers size={15} /> 通用装备规划
              </button>
            </fieldset>
            {restoreStatusText ? (
              <output
                className={`lab-restore-notice${restoreNotice?.includes('invalid') ? ' error' : ''}`}
              >
                {restoreStatusText}
              </output>
            ) : null}
            {labMode === 'planner' ? (
              <Suspense
                fallback={
                  <section
                    className="workspace page-loading-state"
                    aria-live="polite"
                  >
                    <small>SHARED GEAR / LOADING</small>
                    <h1>正在载入通用装备规划…</h1>
                    <p>正在准备多武器需求与实验分支草案。</p>
                  </section>
                }
              >
                <UniversalPlanner
                  onOpenWeapon={openPlannerWeapon}
                  state={plannerState}
                  onStateChange={(nextState) => {
                    setPlannerState(nextState);
                    setImportedPlannerShare(undefined);
                  }}
                  persistenceStatus={storageAreas.planner}
                  importedDataVersion={
                    activeImportedPlannerShare?.dataVersion ?? null
                  }
                  importedModelVersion={
                    activeImportedPlannerShare?.modelVersion ?? null
                  }
                  importedSource={activeImportedPlannerShare?.source ?? null}
                />
              </Suspense>
            ) : (
              <section
                className="workspace analyzer-workspace"
                inert={!localReady}
                aria-busy={!localReady}
              >
                <div className="intro">
                  <div>
                    <em>WEAPON LAB / EXP-001</em>
                    <h1>武器配装分析器</h1>
                    <p>选择武器，调整装备槽位，再查看这套配装的实际收益。</p>
                    <div className="lab-protocol">
                      <span>
                        <i /> 实验运行中
                      </span>
                      <b>PROTOCOL / LOADOUT-ANALYSIS</b>
                      <small>输入可随时修改</small>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="primary compact"
                    disabled={exportStatus === 'working'}
                    aria-busy={exportStatus === 'working'}
                    onClick={savePng}
                  >
                    {exportStatus === 'saved' ? (
                      <Check size={15} />
                    ) : (
                      <Download size={15} />
                    )}{' '}
                    {exportStatus === 'working'
                      ? '正在生成'
                      : exportStatus === 'saved'
                        ? '已保存 PNG'
                        : exportStatus === 'error'
                          ? '保存失败，重试'
                          : '保存配装图'}
                  </button>
                </div>
                <nav className="lab-jumps" aria-label="配装分析快捷导航">
                  {labStops.map(([id, label]) => (
                    <button
                      type="button"
                      key={id}
                      aria-controls={id}
                      onClick={() => jumpToLabSection(id)}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="compare-trigger"
                    aria-haspopup="dialog"
                    aria-label={
                      reference
                        ? '配装对比，' + changedSlotCount + ' 个槽位不同'
                        : '配装对比'
                    }
                    onClick={openComparison}
                  >
                    对比{reference && <b>{changedSlotCount}</b>}
                  </button>
                </nav>
                <dialog
                  className="comparison"
                  ref={comparisonDialog}
                  aria-label="配装对比"
                  onClose={() => setShowComparison(false)}
                >
                  <header>
                    <h2>配装对比</h2>
                    <span>{weapon.name}</span>
                    <button
                      type="button"
                      onClick={() => comparisonDialog.current?.close()}
                      aria-label="关闭对比"
                    >
                      关闭
                    </button>
                  </header>
                  {showComparison && (
                    <SectionErrorBoundary sectionLabel="配装对比">
                      <Suspense fallback={<p>正在计算配装差异…</p>}>
                        <LoadoutComparison
                          weapon={weapon}
                          recommendations={recommendations}
                          reference={reference}
                          current={currentComparison}
                          onPin={(choice, edit) => {
                            updateReference(choice);
                            if (edit) editAfterComparison();
                          }}
                          onEnd={() => {
                            updateReference();
                            comparisonDialog.current?.close();
                            window.requestAnimationFrame(() => {
                              document
                                .querySelector<HTMLButtonElement>(
                                  '.compare-trigger',
                                )
                                ?.focus();
                            });
                          }}
                          onSwap={swapComparison}
                          onEdit={editAfterComparison}
                          onAnalyze={(id) => {
                            comparisonDialog.current?.close();
                            selectAnalysis(id);
                            window.requestAnimationFrame(() =>
                              jumpToLabSection('ability-analysis'),
                            );
                          }}
                        />
                      </Suspense>
                    </SectionErrorBoundary>
                  )}
                </dialog>
                <div className="layout analyzer-layout">
                  <section className="builder control-column">
                    <Title n="01" text="要分析的武器">
                      <small>
                        {weapons.length} 把可选 · {reviewedWeaponRoleCount}{' '}
                        把个体定位已复核 · 全部至少 1 项参数已核对
                      </small>
                    </Title>
                    <div className="weapon-kit-card">
                      <div className="specimen-meta">
                        <span>
                          SAMPLE / WPN-
                          {String(weapon.upstreamId).padStart(4, '0')}
                        </span>
                        <b>
                          <i /> 数据样本已装载
                        </b>
                      </div>
                      <header className="weapon-kit-title">
                        <WeaponPicker
                          items={mainWeaponPickerItems}
                          value={weaponId}
                          onChange={selectWeapon}
                          title="选择要分析的武器"
                          description="按武器种类浏览，或搜索名称、副武器、特殊武器与已复核定位标签。"
                          triggerClassName="weapon-title-picker"
                          triggerLabel={`更换武器，当前为${weapon.name}`}
                          trigger={<span>{weapon.name}</span>}
                        />
                      </header>
                      <div className="weapon-kit-visual">
                        <div className="weapon-main-visual">
                          <div className="weapon-image-placeholder">
                            <span>MAIN WEAPON / 主武器大图</span>
                            {/* oxlint-disable-next-line next/no-img-element -- Versioned local PNGs keep their audited upstream bytes and hashes. */}
                            <img
                              key={weapon.id}
                              src={getMainWeaponAssetUrl(weapon.id)}
                              alt=""
                              decoding="async"
                              fetchPriority="high"
                              onLoad={(event) => {
                                event.currentTarget.hidden = false;
                              }}
                              onError={(event) => {
                                event.currentTarget.hidden = true;
                              }}
                            />
                            <strong>主武器图片暂不可用</strong>
                            <em>IMAGE SOURCE / LEAN</em>
                          </div>
                          <p>
                            <b>{weapon.family}</b>
                            <span>{getWeaponDisplayRole(weapon)}</span>
                          </p>
                        </div>
                        <div className="weapon-side-visuals">
                          <div>
                            <span>SUB / 副武器</span>
                            {/* oxlint-disable-next-line next/no-img-element -- Versioned local PNGs keep their audited upstream bytes and hashes. */}
                            <img
                              key={weapon.sub.id}
                              src={getSubWeaponAssetUrl(weapon.sub.id)}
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
                            <strong>{weapon.sub.name}</strong>
                            <small>Data provided by Lean</small>
                          </div>
                          <div>
                            <span>SPECIAL / 特殊武器</span>
                            {/* oxlint-disable-next-line next/no-img-element -- Versioned local PNGs keep their audited upstream bytes and hashes. */}
                            <img
                              key={weapon.specialId}
                              src={getSpecialWeaponAssetUrl(weapon.specialId)}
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
                            <strong>{weapon.special}</strong>
                            <small>Data provided by Lean</small>
                          </div>
                        </div>
                      </div>
                    </div>
                    <Title n="02" text="推荐配装">
                      {recommendationSource === 'system' ? (
                        <button
                          type="button"
                          aria-pressed={activePreset === 0}
                          onClick={() => applyRecommendation(0)}
                        >
                          {activePreset === 0 ? (
                            <Check size={14} />
                          ) : (
                            <RotateCcw size={14} />
                          )}
                          {activePreset === 0
                            ? '主武基础型已采用'
                            : '恢复主武基础型'}
                        </button>
                      ) : (
                        <small>社区模块预留</small>
                      )}
                    </Title>
                    <fieldset className="recommendation-source-tabs">
                      <legend className="visually-hidden">推荐来源</legend>
                      <button
                        type="button"
                        aria-pressed={recommendationSource === 'system'}
                        className={
                          recommendationSource === 'system' ? 'active' : ''
                        }
                        onClick={() => setRecommendationSource('system')}
                      >
                        系统建议<small>规则生成</small>
                      </button>
                      <button
                        type="button"
                        aria-pressed={recommendationSource === 'community'}
                        className={
                          recommendationSource === 'community' ? 'active' : ''
                        }
                        onClick={() => setRecommendationSource('community')}
                      >
                        玩家样本<small>投稿聚类</small>
                      </button>
                    </fieldset>
                    {recommendationSource === 'system' ? (
                      <>
                        <div className="system-recommendation-note">
                          <b>原型推断</b>
                          <span>
                            {hasReviewedWeaponRole(weapon)
                              ? '使用武器族、已复核个体定位与已核对套装，不含外部或内测样本'
                              : '仅使用武器族与已核对套装；个体打法定位尚未复核，不含外部或内测样本'}
                          </span>
                        </div>
                        <div className="presets vertical system-presets">
                          {recommendations.map((recommendation, i) => (
                            <button
                              type="button"
                              aria-pressed={activePreset === i}
                              aria-describedby={`preset-abilities-${i}`}
                              aria-label={`${activePreset === i ? '当前已采用' : '应用'}${recommendation.name}`}
                              className={
                                activePreset === i
                                  ? 'picked'
                                  : activePreset < 0 &&
                                      closestRecommendationIndex === i
                                    ? 'closest'
                                    : ''
                              }
                              key={recommendation.id}
                              onClick={() => applyRecommendation(i)}
                            >
                              <strong>{recommendation.name}</strong>
                              <span
                                className="preset-icons"
                                id={`preset-abilities-${i}`}
                              >
                                {summarizeRecommendationAp(
                                  recommendation.slots,
                                ).map(({ abilityId, ap }) => {
                                  const ability = abilities.find(
                                    (a) => a.id === abilityId,
                                  );
                                  return (
                                    <span
                                      key={abilityId}
                                      title={ability?.name ?? abilityId}
                                    >
                                      <AbilityIcon small ability={ability} />
                                      <span className="visually-hidden">
                                        {ability?.name ?? abilityId}{' '}
                                      </span>
                                      <b>{ap}</b>
                                      <span className="visually-hidden">
                                        {' '}
                                        AP，
                                      </span>
                                    </span>
                                  );
                                })}
                              </span>
                              <span className="recommendation-match">
                                {activePreset === i
                                  ? '已采用 · 57 AP'
                                  : (activePreset < 0 &&
                                    closestRecommendationIndex === i
                                      ? '最接近 · '
                                      : '') +
                                    '相同 ' +
                                    recommendationComparisons[i]
                                      .sharedAbilityAp +
                                    '/57 AP · 差异 ' +
                                    (describeChangedParts(
                                      recommendationComparisons[i].changedParts,
                                    ) || '无')}
                              </span>
                              <span className="recommendation-action">
                                {activePreset === i ? (
                                  <Check size={14} />
                                ) : (
                                  <Plus size={14} />
                                )}
                                {activePreset === i ? '已选' : '应用'}
                              </span>
                            </button>
                          ))}
                        </div>
                        {explainedRecommendation && (
                          <details className="system-evidence">
                            <summary>推荐依据与适用条件</summary>
                            {recommendations.map((item) => (
                              <div key={item.id}>
                                <b>{item.name}</b>
                                <p>{item.desc}</p>
                                <p>{item.rationale}</p>
                              </div>
                            ))}
                            <b>
                              {activePreset >= 0 ? '当前方案' : '最近模板'} ·{' '}
                              {explainedRecommendation.name}
                            </b>
                            {explainedRecommendation.evidence.map((item) => (
                              <span key={item}>· {item}</span>
                            ))}
                            <output className="recommendation-applied-status">
                              {activePreset >= 0
                                ? '已应用到当前配装 · 共 57AP'
                                : `当前为自定义配装 · 与该模板能力投入相同 ${recommendationComparisons[explainedRecommendationIndex]?.sharedAbilityAp ?? 0}/57AP`}
                            </output>
                            <small>
                              {activePreset >= 0
                                ? '建议强度尚未由对局或玩家样本验证'
                                : '最近模板仅用于解释与局部采用，不会覆盖当前配装'}
                            </small>
                          </details>
                        )}
                      </>
                    ) : (
                      <CommunitySamplePanel weaponId={weapon.id} />
                    )}
                    <section
                      className="loadout-title"
                      id="loadout-editor"
                      tabIndex={-1}
                      aria-label="编辑配装"
                    >
                      <div>
                        <h3>{currentPresetName}</h3>
                        <small
                          className={
                            importedBuildWarning
                              ? 'imported-version-warning'
                              : undefined
                          }
                        >
                          {importedBuildWarning
                            ? importedBuildWarning.short
                            : restoreNotice === 'url'
                              ? '已从分享链接导入 · 可继续修改'
                              : restoreNotice === 'local'
                                ? '已恢复上次配装与分析能力'
                                : restoreNotice === 'invalid'
                                  ? '分享链接无效 · 已使用安全回退配装'
                                  : !localReady ||
                                      storageAreas.loadout === 'checking'
                                    ? '正在读取本机配装'
                                    : storageAreas.loadout === 'available'
                                      ? '已自动保存在此浏览器'
                                      : '本地存储不可用 · 可复制链接保留配装'}
                        </small>
                        {activePreset < 0 && (
                          <>
                            <span className="custom-loadout-diff">
                              最接近“
                              {
                                recommendations[closestRecommendationIndex]
                                  ?.name
                              }
                              ”：能力投入相同{' '}
                              {
                                recommendationComparisons[
                                  closestRecommendationIndex
                                ]?.sharedAbilityAp
                              }
                              /57AP ·{' '}
                              {
                                recommendationComparisons[
                                  closestRecommendationIndex
                                ]?.changedSlots
                              }{' '}
                              个槽位不同 · 需调整{' '}
                              {describeChangedParts(
                                recommendationComparisons[
                                  closestRecommendationIndex
                                ]?.changedParts ?? [],
                              ) || '无'}
                            </span>
                            <span className="custom-loadout-adjustments">
                              {recommendationComparisons[
                                closestRecommendationIndex
                              ]?.missingAbilityAp.length > 0 && (
                                <>
                                  相对模板少{' '}
                                  {describeAbilityApChanges(
                                    recommendationComparisons[
                                      closestRecommendationIndex
                                    ].missingAbilityAp,
                                  )}
                                </>
                              )}
                              {recommendationComparisons[
                                closestRecommendationIndex
                              ]?.extraAbilityAp.length > 0 && (
                                <>
                                  {' · '}当前多{' '}
                                  {describeAbilityApChanges(
                                    recommendationComparisons[
                                      closestRecommendationIndex
                                    ].extraAbilityAp,
                                  )}
                                </>
                              )}
                              {' · '}虚线槽位为与最近模板不同的位置
                            </span>
                            <span
                              className="custom-loadout-part-actions"
                              aria-label="按部位采用最近系统模板"
                            >
                              {recommendationComparisons[
                                closestRecommendationIndex
                              ]?.changedParts.map((part) => (
                                <button
                                  type="button"
                                  key={part}
                                  onClick={() => applyRecommendationPart(part)}
                                >
                                  仅替换
                                  {
                                    {
                                      head: '头部',
                                      clothes: '服装',
                                      shoes: '鞋子',
                                    }[part]
                                  }
                                </button>
                              ))}
                            </span>
                          </>
                        )}
                        <details className="share-scope-note">
                          <summary>分享范围 · 不含作者、标签或备注</summary>
                          分享链接包含参数 Ver. {DATA_VERSION}、当前武器、12
                          个槽位（当前 {equippedAp}
                          AP
                          {effectiveAp !== equippedAp
                            ? `，倍增后生效 ${effectiveAp} AP`
                            : ''}
                          ）与正在查看的能力；配装摘要另含主副特、逐槽、能力合计与完整配装分析快照。
                        </details>
                        {shareStatus === 'error' ? (
                          <p className="share-copy-feedback">
                            链接已写入浏览器地址栏，可直接从地址栏复制。
                          </p>
                        ) : shareStatus === 'unavailable' ? (
                          <p className="share-copy-feedback error">
                            浏览器阻止了剪贴板与地址更新，请检查权限后重试。
                          </p>
                        ) : null}
                        {summaryCopyStatus === 'error' ? (
                          <p className="share-copy-feedback error">
                            配装摘要只在本机生成；复制失败时请检查浏览器剪贴板权限后重试。
                          </p>
                        ) : null}
                      </div>
                      <div className="loadout-actions">
                        <button
                          ref={clearLoadoutButtonRef}
                          type="button"
                          disabled={equippedAp === 0}
                          onClick={resetLoadout}
                        >
                          <Eraser size={13} />
                          清空配装
                        </button>
                        {clearedSlots ? (
                          <button
                            ref={undoClearButtonRef}
                            type="button"
                            onClick={undoResetLoadout}
                          >
                            <RotateCcw size={13} />
                            撤销清空
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={summaryCopyStatus === 'copying'}
                          aria-busy={summaryCopyStatus === 'copying'}
                          onClick={copyLoadoutSummary}
                        >
                          <ClipboardCopy size={13} />
                          {summaryCopyStatus === 'copied'
                            ? '摘要已复制'
                            : summaryCopyStatus === 'copying'
                              ? '正在复制摘要'
                              : summaryCopyStatus === 'error'
                                ? '摘要复制失败'
                                : '复制配装摘要'}
                        </button>
                        <button
                          type="button"
                          disabled={shareStatus === 'copying'}
                          aria-busy={shareStatus === 'copying'}
                          onClick={copyShareLink}
                        >
                          <Copy size={13} />
                          {shareStatus === 'copied'
                            ? '链接已复制'
                            : shareStatus === 'copying'
                              ? '正在复制'
                              : shareStatus === 'error'
                                ? '复制失败'
                                : shareStatus === 'unavailable'
                                  ? '无法复制'
                                  : '复制分享链接'}
                        </button>
                        <b>
                          槽位 {equippedAp} / 57 AP
                          {effectiveAp !== equippedAp &&
                            ` · 生效 ${effectiveAp} AP`}
                        </b>
                      </div>
                    </section>
                    {reference && (
                      <button
                        type="button"
                        id="comparison-status"
                        aria-haspopup="dialog"
                        onClick={openComparison}
                      >
                        已固定「{reference.name}」 ·{' '}
                        {changedSlotCount
                          ? `${changedSlotCount} 个槽位不同`
                          : '槽位相同'}{' '}
                        · 查看对比
                      </button>
                    )}
                    <div className="gear-stack compact-gears">
                      {['头部', '服装', '鞋子'].map((g, r) => (
                        <div className="gear" key={g}>
                          <div>
                            <span>{['帽', '衣', '鞋'][r]}</span>
                            <small>{g}</small>
                          </div>
                          <section>
                            {slots
                              .slice(r * 4, r * 4 + 4)
                              .map(([id, ap], i) => {
                                const index = r * 4 + i,
                                  isSelected = selectedSlot === index,
                                  slotAbility = abilities.find(
                                    (ability) => ability.id === id,
                                  ),
                                  differsFromClosest =
                                    activePreset < 0 &&
                                    recommendationComparisons[
                                      closestRecommendationIndex
                                    ]?.changedSlotIndices.includes(index),
                                  canDrop =
                                    draggedAbilityId !== null &&
                                    canPlaceAbilityInSlot(
                                      draggedAbilityId,
                                      index,
                                    );
                                return (
                                  <button
                                    type="button"
                                    data-slot-index={index}
                                    aria-label={`${g}${i === 0 ? '主技能' : '小技能'}槽位${slotAbility ? `，当前为${slotAbility.name}` : '，当前为空'}${differsFromClosest ? '，与最近系统模板不同' : ''}`}
                                    aria-pressed={isSelected}
                                    title={
                                      isSelected && slotAbility
                                        ? `再次点击移除${slotAbility.name}`
                                        : `选择${g}${i === 0 ? '主技能' : '小技能'}槽位`
                                    }
                                    className={`${i === 0 ? 'main ' : ''}${isSelected ? 'selected-slot ' : ''}${id === null ? 'empty-slot ' : ''}${canDrop ? 'drag-available ' : ''}${differsFromClosest ? 'template-difference' : ''}`}
                                    key={index}
                                    onClick={() => selectLoadoutSlot(index)}
                                    onDragOver={(event) => {
                                      if (canDrop) {
                                        event.preventDefault();
                                        event.dataTransfer.dropEffect = 'copy';
                                      }
                                    }}
                                    onDrop={(event) => {
                                      event.preventDefault();
                                      const abilityId =
                                        event.dataTransfer.getData(
                                          'text/plain',
                                        );
                                      if (abilityId)
                                        placeAbility(abilityId, index, false);
                                      setDraggedAbilityId(null);
                                    }}
                                  >
                                    <AbilityIcon small ability={slotAbility} />
                                    {id !== null && <em>{ap}</em>}
                                  </button>
                                );
                              })}
                          </section>
                        </div>
                      ))}
                    </div>
                    <Title n="03" text="装备能力碎片">
                      <small>
                        {selectedPart && selectedSlot !== null
                          ? `${selectedPart.label} · 第 ${(selectedSlot % 4) + 1} 槽 · 点击连续填装，或拖到任意槽位`
                          : '未选择槽位 · 点击配装槽或装备部位开始'}
                      </small>
                    </Title>
                    <fieldset className="ability-part-tabs">
                      <legend className="visually-hidden">装备部位</legend>
                      {abilityParts.map((part) => {
                        const active = selectedPart?.id === part.id;
                        return (
                          <button
                            type="button"
                            aria-pressed={active}
                            className={active ? 'active' : ''}
                            key={part.id}
                            onClick={() => selectAbilityPart(part.firstSlot)}
                          >
                            <b>{part.label}</b>
                            <small>
                              {part.id === 'head'
                                ? '头'
                                : part.id === 'clothes'
                                  ? '身'
                                  : '脚'}
                            </small>
                          </button>
                        );
                      })}
                    </fieldset>
                    <div className="filter mini-filter ability-category-filter">
                      <fieldset className="ability-filter-group">
                        <legend className="visually-hidden">
                          能力分类筛选
                        </legend>
                        {abilityFilterGroups.map((filterGroup) => (
                          <button
                            type="button"
                            key={filterGroup}
                            className={group === filterGroup ? 'active' : ''}
                            aria-pressed={group === filterGroup}
                            onClick={() => selectAbilityGroup(filterGroup)}
                          >
                            {filterGroup}
                          </button>
                        ))}
                      </fieldset>
                      <output
                        id="ability-filter-count"
                        className="ability-filter-count"
                        aria-live="polite"
                        aria-atomic="true"
                      >
                        {selectedSlot === null
                          ? '先选择装备部位'
                          : `${group} · ${exclusiveAbilities.length + filtered.length} 项`}
                      </output>
                      <label>
                        <Search size={14} />
                        <span className="visually-hidden">搜索装备能力</span>
                        <input
                          ref={abilitySearchRef}
                          type="search"
                          enterKeyHint="search"
                          autoComplete="off"
                          spellCheck={false}
                          aria-controls="ability-pool-results"
                          aria-describedby="ability-filter-count"
                          maxLength={80}
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          onKeyDown={(event) => {
                            if (
                              event.nativeEvent.isComposing ||
                              event.defaultPrevented ||
                              event.altKey ||
                              event.ctrlKey ||
                              event.metaKey ||
                              event.shiftKey
                            )
                              return;
                            if (
                              event.key === 'Enter' ||
                              event.key === 'ArrowDown'
                            ) {
                              event.preventDefault();
                              focusAbilityResults(event.key === 'ArrowDown');
                            }
                          }}
                          placeholder="搜索能力名称（空格组合）"
                        />
                      </label>
                    </div>
                    <section
                      id="ability-pool-results"
                      aria-label="碎片搜索结果"
                      aria-describedby="ability-filter-count"
                      tabIndex={-1}
                      className={
                        selectedSlot === null
                          ? 'stone-pool-empty'
                          : 'stone-pool-groups'
                      }
                    >
                      {selectedSlot === null ? (
                        <>
                          <b>当前没有选中槽位</b>
                          <span>
                            选择上方头部、服装、鞋子，或直接点击配装中的能力槽。
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              selectAbilityPart(0);
                              window.requestAnimationFrame(() =>
                                abilitySearchRef.current?.focus(),
                              );
                            }}
                          >
                            从头部开始
                          </button>
                        </>
                      ) : (
                        <>
                          {exclusiveAbilities.length > 0 && (
                            <section className="exclusive-ability-shelf">
                              <header>
                                <b>{selectedPart?.label}限定能力</b>
                                <span>仅可装入对应部位的主技能格</span>
                              </header>
                              <div className="stone-pool stone-pool-exclusive">
                                {exclusiveAbilities.map((a) => (
                                  <button
                                    type="button"
                                    draggable
                                    aria-label={a.name}
                                    title={`${a.name}：点击装入${selectedPart?.label}主技能格，或拖动放入`}
                                    key={a.id}
                                    onClick={() =>
                                      selectedPart &&
                                      placeAbility(
                                        a.id,
                                        selectedPart.firstSlot,
                                        true,
                                      )
                                    }
                                    onDragStart={(event) => {
                                      event.dataTransfer.setData(
                                        'text/plain',
                                        a.id,
                                      );
                                      event.dataTransfer.effectAllowed = 'copy';
                                      setDraggedAbilityId(a.id);
                                    }}
                                    onDragEnd={() => setDraggedAbilityId(null)}
                                  >
                                    <AbilityIcon ability={a} />
                                    <small>{a.name}</small>
                                  </button>
                                ))}
                              </div>
                            </section>
                          )}
                          {exclusiveAbilities.length > 0 &&
                            filtered.length > 0 && (
                              <div className="stone-pool-divider">
                                <span>通用能力碎片</span>
                              </div>
                            )}
                          {filtered.length > 0 && (
                            <div className="stone-pool">
                              {filtered.map((a) => (
                                <button
                                  type="button"
                                  draggable
                                  aria-label={a.name}
                                  title={`${a.name}：点击填入第 ${selectedSlot + 1} 槽，或拖到其他槽位`}
                                  key={a.id}
                                  onClick={(event) =>
                                    replaceSelectedSlot(a.id, event)
                                  }
                                  onDragStart={(event) => {
                                    event.dataTransfer.setData(
                                      'text/plain',
                                      a.id,
                                    );
                                    event.dataTransfer.effectAllowed = 'copy';
                                    setDraggedAbilityId(a.id);
                                  }}
                                  onDragEnd={() => setDraggedAbilityId(null)}
                                >
                                  <AbilityIcon ability={a} />
                                  <small>{a.name}</small>
                                </button>
                              ))}
                            </div>
                          )}
                          {exclusiveAbilities.length === 0 &&
                            filtered.length === 0 && (
                              <div className="stone-pool-empty">
                                {recovery?.kind === 'category' ? (
                                  <>
                                    <b>其他分类有匹配的碎片</b>
                                    <button
                                      type="button"
                                      onClick={() => showMatchingAbilities()}
                                    >
                                      在全部分类中搜索
                                    </button>
                                  </>
                                ) : recovery?.kind === 'parts' ? (
                                  <>
                                    <b>匹配的能力限定在其他部位</b>
                                    {recovery.parts.map((part) => (
                                      <button
                                        type="button"
                                        key={part.id}
                                        onClick={() =>
                                          showMatchingAbilities(part.firstSlot)
                                        }
                                      >
                                        切换到{part.label}主槽
                                      </button>
                                    ))}
                                  </>
                                ) : (
                                  <>
                                    <b>没有符合条件的碎片</b>
                                    <span>试试能力简称或其他关键词。</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setGroup('全部');
                                        setQuery('');
                                        window.requestAnimationFrame(() =>
                                          abilitySearchRef.current?.focus(),
                                        );
                                      }}
                                    >
                                      查看全部可用碎片
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                        </>
                      )}
                    </section>
                  </section>
                  <aside className="analysis-column">
                    <section
                      className="analysis-head"
                      id="loadout-results"
                      tabIndex={-1}
                      aria-label="配装结果"
                    >
                      <div>
                        <small>MEASUREMENT CONSOLE / LIVE</small>
                        <h2>{weapon.name} 的配装结果</h2>
                      </div>
                      <span>
                        <i /> 参数版本 {DATA_VERSION}
                      </span>
                    </section>
                    <div className="context-strip">
                      <div>
                        <b>主要武器</b>
                        <span>{weapon.name}</span>
                      </div>
                      <div>
                        <b>次要武器</b>
                        <span>{weapon.sub.name}</span>
                      </div>
                      <div>
                        <b>特殊武器</b>
                        <span>{weapon.special}</span>
                      </div>
                    </div>
                    <Suspense
                      fallback={
                        <p className="parameter-public-note">
                          正在读取参数核验状态…
                        </p>
                      }
                    >
                      <MainWeaponVerification weaponId={weapon.id} />
                    </Suspense>
                    <details className="export-settings export-settings-collapsible">
                      <summary>
                        <div>
                          <Download size={16} />
                          <span>
                            <b>配装图片信息</b>
                            <small>可选 · 留空会自动生成</small>
                          </span>
                        </div>
                        <em>展开填写</em>
                      </summary>
                      <div className="export-fields">
                        <label>
                          标题
                          <input
                            maxLength={30}
                            value={cardTitle}
                            onChange={(e) => setCardTitle(e.target.value)}
                            placeholder={`${weapon.name} · ${currentPresetName}`}
                          />
                        </label>
                        <label>
                          作者
                          <input
                            maxLength={18}
                            value={cardAuthor}
                            onChange={(e) => setCardAuthor(e.target.value)}
                            placeholder="匿名玩家"
                          />
                        </label>
                        <label className="wide">
                          标签
                          <input
                            maxLength={40}
                            value={cardTags}
                            onChange={(e) => setCardTags(e.target.value)}
                            placeholder={`${weapon.family}，${currentPresetName}，槽位${equippedAp}AP${effectiveAp !== equippedAp ? `，生效${effectiveAp}AP` : ''}`}
                          />
                        </label>
                        <label className="wide">
                          一句话
                          <textarea
                            maxLength={70}
                            rows={2}
                            value={cardNote}
                            onChange={(e) => setCardNote(e.target.value)}
                            placeholder={`围绕 ${weapon.name} 的 ${currentPresetName} 方向继续微调。`}
                          />
                        </label>
                        <p>
                          这些内容只用于生成本机
                          PNG，不会上传服务器。标签可用空格、逗号或顿号分隔，最多取前
                          5 个且自动去重。
                        </p>
                      </div>
                    </details>
                    <section
                      className="analysis-summary"
                      id="ability-analysis"
                      aria-label="单项分析"
                      tabIndex={-1}
                    >
                      <h3>
                        选择要分析的能力 <small>切换分析不会修改配装</small>
                      </h3>
                      <div
                        className="analysis-model-summary"
                        aria-label={`当前配装 ${abilityRouteSummary.total} 项能力的模型覆盖`}
                      >
                        <span>已装备 {abilityRouteSummary.total}</span>
                        {abilityRouteSummary.universal > 0 && (
                          <span>通用曲线 {abilityRouteSummary.universal}</span>
                        )}
                        {abilityRouteSummary.weaponSpecific > 0 && (
                          <span>
                            武器专属 {abilityRouteSummary.weaponSpecific}
                          </span>
                        )}
                        {abilityRouteSummary.fixed > 0 && (
                          <span>固定规则 {abilityRouteSummary.fixed}</span>
                        )}
                        {abilityRouteSummary.unsupported > 0 && (
                          <span className="pending">
                            待支持 {abilityRouteSummary.unsupported}
                          </span>
                        )}
                      </div>
                      <div>
                        {!focusedAbilityIsEquipped && focusedAbility && (
                          <button
                            type="button"
                            aria-pressed="true"
                            className="selected-analysis preview-analysis"
                            onClick={() => selectAnalysis(focusedAbility.id)}
                          >
                            <AbilityIcon small ability={focusedAbility} />
                            <span>{focusedAbility.short}</span>
                            <b>{currentAp}AP</b>
                            <em>未装备试算</em>
                          </button>
                        )}
                        {totals.map((x) => (
                          <button
                            type="button"
                            aria-pressed={focus === x.a?.id}
                            className={
                              focus === x.a?.id ? 'selected-analysis' : ''
                            }
                            key={x.a?.id}
                            onClick={() => selectAnalysis(x.a?.id || 'iss')}
                          >
                            <AbilityIcon small ability={x.a} />
                            <span>{x.a?.short}</span>
                            <b>{x.ap}AP</b>
                            {rawTotals.find(({ a }) => a?.id === x.a?.id)
                              ?.ap !== x.ap && <em>倍增后</em>}
                          </button>
                        ))}
                      </div>
                    </section>
                    <EffectPanel
                      weapon={weapon}
                      slots={slots}
                      id={focus}
                      ap={currentAp}
                      setAp={setAnalysisApPreview}
                      isPreview={analysisApPreview !== null}
                      equippedAp={equippedFocusAp}
                      clearPreview={() => setAnalysisApPreview(null)}
                      hasStealthJump={totals.some(
                        ({ a }) => a?.id === 'stealth',
                      )}
                      hasNinjaSquid={totals.some(({ a }) => a?.id === 'ninja')}
                      hasRespawnPunisher={totals.some(
                        ({ a }) => a?.id === 'rp',
                      )}
                      swimSpeedAp={
                        totals.find(({ a }) => a?.id === 'ssu')?.ap ?? 0
                      }
                      quickJumpAp={
                        totals.find(({ a }) => a?.id === 'qsj')?.ap ?? 0
                      }
                      quickRespawnAp={
                        totals.find(({ a }) => a?.id === 'qr')?.ap ?? 0
                      }
                      specialSaverAp={
                        totals.find(({ a }) => a?.id === 'ss')?.ap ?? 0
                      }
                    />
                    <div className="accordions">
                      <Suspense
                        fallback={
                          <p className="parameter-public-note">
                            正在载入武器分析…
                          </p>
                        }
                      >
                        <MainWeaponEfficiencyPanel weaponId={weapon.id} />
                      </Suspense>
                      <section
                        className="accordions"
                        id="loadout-context"
                        aria-label="六区分析"
                        tabIndex={-1}
                      >
                        <Suspense
                          fallback={
                            <p className="parameter-public-note">
                              正在整理当前配装上下文…
                            </p>
                          }
                        >
                          <LoadoutContextAnalysis
                            weapon={weapon}
                            totals={totals.map(({ a, ap }) => ({
                              id: a?.id ?? '',
                              ap,
                            }))}
                            selectedAbilityId={focus}
                            onSelectAbility={(abilityId) => {
                              selectAnalysis(abilityId);
                              window.requestAnimationFrame(() => {
                                jumpToLabSection('ability-analysis');
                              });
                            }}
                          />
                        </Suspense>
                      </section>
                    </div>
                    <div className="notice">
                      <Check size={15} />
                      <p>
                        <b>分析上下文已随当前武器与套装同步</b>
                        <br />
                        当前结论以 {weapon.name}、{weapon.sub.name}、
                        {weapon.special} 与现有槽位 {equippedAp}AP
                        {effectiveAp !== equippedAp
                          ? `、生效 ${effectiveAp}AP`
                          : ''}
                        配装为前提。
                      </p>
                    </div>
                    <p className="note">
                      套装关系已核对 · {getAbilityModelCoverageNote()} ·
                      射程换算、完整动作周期与实机动作边界继续逐项核验
                    </p>
                  </aside>
                </div>
              </section>
            )}
          </>
        )}
      </SectionErrorBoundary>
      <footer className="legal-footer">
        <b>INKLAB 是非官方玩家工具</b>
        <span>
          © 2026 wezoItachi 与 INKLAB
          贡献者。Splatoon、所用游戏内图标与武器图片的商标和版权归 Nintendo
          及相应权利人所有。本站仅将这些素材用于内容辨认，与 Nintendo
          无隶属、授权或合作关系。
        </span>
        <a
          href="https://github.com/sendou-ink/assets"
          target="_blank"
          rel="noreferrer"
          aria-label="图标来源（在新窗口打开）"
        >
          图标来源
        </a>
        <a
          href="https://github.com/wezoItachi/inklab"
          target="_blank"
          rel="noreferrer"
          aria-label="INKLAB 源代码（在新窗口打开）"
        >
          源代码
        </a>
        <a
          href="https://github.com/wezoItachi/inklab/graphs/contributors"
          target="_blank"
          rel="noreferrer"
          aria-label="INKLAB 贡献者（在新窗口打开）"
        >
          贡献者
        </a>
        <a
          href="https://github.com/wezoItachi/inklab/blob/main/LICENSE"
          target="_blank"
          rel="noreferrer"
          aria-label="AGPL-3.0 许可证与不提供担保说明（在新窗口打开）"
        >
          AGPL-3.0 · 不提供担保
        </a>
        <a
          href="https://github.com/wezoItachi/inklab/blob/main/docs/PRIVACY.md"
          target="_blank"
          rel="noreferrer"
          aria-label="隐私说明（在新窗口打开）"
        >
          隐私说明
        </a>
        <a
          href="https://github.com/wezoItachi/inklab/blob/main/docs/FAQ.md"
          target="_blank"
          rel="noreferrer"
          aria-label="常见问题（在新窗口打开）"
        >
          常见问题
        </a>
        <a
          href="https://github.com/wezoItachi/inklab/blob/main/docs/DISCLAIMER.md"
          target="_blank"
          rel="noreferrer"
          aria-label="免责声明（在新窗口打开）"
        >
          免责声明
        </a>
        <a
          href="https://github.com/wezoItachi/inklab/blob/main/docs/DATA_AND_ASSETS.md"
          target="_blank"
          rel="noreferrer"
          aria-label="数据与素材来源（在新窗口打开）"
        >
          数据与素材来源
        </a>
        <a
          href="https://github.com/wezoItachi/inklab/blob/main/SECURITY.md"
          target="_blank"
          rel="noreferrer"
          aria-label="安全说明与私密报告方式（在新窗口打开）"
        >
          安全说明
        </a>
        <a
          href="https://github.com/wezoItachi/inklab/issues"
          target="_blank"
          rel="noreferrer"
          aria-label="问题与反馈（在新窗口打开）"
        >
          问题与反馈
        </a>
        <span className="weapon-data-credit">
          <a
            href="https://github.com/Leanny/splat3"
            target="_blank"
            rel="noreferrer"
            aria-label="Data provided by Lean（在新窗口打开）"
          >
            Data provided by Lean
          </a>
          <em aria-label={`参数数据版本 ${DATA_VERSION}`}>
            Ver. {DATA_VERSION}
          </em>
        </span>
      </footer>
    </main>
  );
}
function Title({
  n,
  text,
  children,
}: {
  n: string;
  text: string;
  children: React.ReactNode;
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
function EffectPanel({
  weapon,
  slots,
  id,
  ap,
  setAp,
  isPreview,
  equippedAp,
  clearPreview,
  hasStealthJump,
  hasNinjaSquid,
  hasRespawnPunisher,
  swimSpeedAp,
  quickJumpAp,
  quickRespawnAp,
  specialSaverAp,
}: {
  weapon: Weapon;
  slots: readonly EditableLoadoutSlot[];
  id: string;
  ap: number;
  setAp: (ap: number) => void;
  isPreview: boolean;
  equippedAp: number;
  clearPreview: () => void;
  hasStealthJump: boolean;
  hasNinjaSquid: boolean;
  hasRespawnPunisher: boolean;
  swimSpeedAp: number;
  quickJumpAp: number;
  quickRespawnAp: number;
  specialSaverAp: number;
}) {
  const a = abilities.find((x) => x.id === id);
  const panelKind = getAbilityLabPanelKind(id);
  const movementAbilityId = id === 'ssu' || id === 'rsu' ? id : null;
  const specialGaugeAbilityId = id === 'scu' || id === 'ss' ? id : null;
  const fixedAbility = a && panelKind === 'fixed-linked' ? a : null;
  const genericContext = a ? buildAbilityContext(a, weapon, ap) : null;
  const curve = getAbilityCurveDefinition(id);
  return (
    <section className="effect-panel">
      <div className="effect-head">
        <div>
          <span>03</span>
          <h3>
            {a?.short}
            {curve.status === 'not-applicable'
              ? ' · 生效条件'
              : curve.status === 'weapon-specific'
                ? ' · 套装效果'
                : '收益曲线'}
          </h3>
        </div>
        <b>
          <Zap size={13} /> 武器上下文
        </b>
      </div>
      {panelKind === 'main-ink-saver' ? (
        <Suspense
          fallback={<p className="parameter-public-note">正在计算主武省墨…</p>}
        >
          <MainInkSaverPanel
            key={weapon.id}
            weapon={weapon}
            ability={a}
            ap={ap}
            setAp={setAp}
            isPreview={isPreview}
            equippedAp={equippedAp}
            clearPreview={clearPreview}
            dataVersion={DATA_VERSION}
          />
        </Suspense>
      ) : panelKind === 'sub-ink-saver' ? (
        <Suspense
          fallback={<p className="parameter-public-note">正在计算副武省墨…</p>}
        >
          <SubInkSaverPanel
            weapon={weapon}
            ability={a}
            ap={ap}
            setAp={setAp}
            isPreview={isPreview}
            equippedAp={equippedAp}
            clearPreview={clearPreview}
            dataVersion={DATA_VERSION}
          />
        </Suspense>
      ) : panelKind === 'ink-recovery' ? (
        <Suspense
          fallback={<p className="parameter-public-note">正在计算回墨时间…</p>}
        >
          <InkRecoveryPanel
            weapon={weapon}
            ability={a}
            ap={ap}
            setAp={setAp}
            isPreview={isPreview}
            equippedAp={equippedAp}
            clearPreview={clearPreview}
          />
        </Suspense>
      ) : panelKind === 'quick-super-jump' ? (
        <Suspense
          fallback={
            <p className="parameter-public-note">正在计算超级跳跃时间…</p>
          }
        >
          <QuickSuperJumpPanel
            weapon={weapon}
            ability={a}
            ap={ap}
            setAp={setAp}
            isPreview={isPreview}
            equippedAp={equippedAp}
            clearPreview={clearPreview}
            hasStealthJump={hasStealthJump}
          />
        </Suspense>
      ) : panelKind === 'movement-speed' && movementAbilityId ? (
        <Suspense
          fallback={<p className="parameter-public-note">正在计算移动速度…</p>}
        >
          <MovementSpeedPanel
            weapon={weapon}
            ability={a}
            abilityId={movementAbilityId}
            ap={ap}
            setAp={setAp}
            isPreview={isPreview}
            equippedAp={equippedAp}
            clearPreview={clearPreview}
            hasNinjaSquid={hasNinjaSquid}
          />
        </Suspense>
      ) : panelKind === 'action-intensify' ? (
        <Suspense
          fallback={<p className="parameter-public-note">正在计算行动强化…</p>}
        >
          <ActionIntensifyPanel
            weapon={weapon}
            ability={a}
            ap={ap}
            setAp={setAp}
            isPreview={isPreview}
            equippedAp={equippedAp}
            clearPreview={clearPreview}
          />
        </Suspense>
      ) : panelKind === 'enemy-ink-resistance' ? (
        <Suspense
          fallback={<p className="parameter-public-note">正在计算敌墨影响…</p>}
        >
          <EnemyInkResistancePanel
            weapon={weapon}
            ability={a}
            ap={ap}
            setAp={setAp}
            isPreview={isPreview}
            equippedAp={equippedAp}
            clearPreview={clearPreview}
          />
        </Suspense>
      ) : panelKind === 'special-gauge' && specialGaugeAbilityId ? (
        <Suspense
          fallback={
            <p className="parameter-public-note">正在计算特殊武器槽…</p>
          }
        >
          <SpecialGaugePanel
            weapon={weapon}
            ability={a}
            abilityId={specialGaugeAbilityId}
            ap={ap}
            setAp={setAp}
            isPreview={isPreview}
            equippedAp={equippedAp}
            clearPreview={clearPreview}
            hasRespawnPunisher={hasRespawnPunisher}
            catalogWeaponCount={weapons.length}
            dataVersion={DATA_VERSION}
          />
        </Suspense>
      ) : panelKind === 'quick-respawn' ? (
        <Suspense
          fallback={<p className="parameter-public-note">正在计算复活时间…</p>}
        >
          <QuickRespawnPanel
            weapon={weapon}
            ability={a}
            ap={ap}
            setAp={setAp}
            isPreview={isPreview}
            equippedAp={equippedAp}
            clearPreview={clearPreview}
            hasRespawnPunisher={hasRespawnPunisher}
          />
        </Suspense>
      ) : panelKind === 'sub-power' ? (
        <Suspense
          fallback={
            <p className="parameter-public-note">正在计算副武器性能…</p>
          }
        >
          <SubPowerPanel
            weapon={weapon}
            ability={a}
            ap={ap}
            setAp={setAp}
            isPreview={isPreview}
            equippedAp={equippedAp}
            clearPreview={clearPreview}
          />
        </Suspense>
      ) : panelKind === 'sub-resistance' ? (
        <Suspense
          fallback={
            <p className="parameter-public-note">正在计算副武器影响…</p>
          }
        >
          <SubResistancePanel
            weapon={weapon}
            ability={a}
            ap={ap}
            setAp={setAp}
            isPreview={isPreview}
            equippedAp={equippedAp}
            clearPreview={clearPreview}
          />
        </Suspense>
      ) : panelKind === 'special-power' ? (
        <Suspense
          fallback={
            <p className="parameter-public-note">正在计算特殊武器性能…</p>
          }
        >
          <SpecialPowerPanel
            weapon={weapon}
            ability={a}
            ap={ap}
            setAp={setAp}
            isPreview={isPreview}
            equippedAp={equippedAp}
            clearPreview={clearPreview}
          />
        </Suspense>
      ) : fixedAbility ? (
        <Suspense
          fallback={
            <p className="parameter-public-note">正在计算固定能力边界…</p>
          }
        >
          <FixedAbilityPanel
            weapon={weapon}
            ability={fixedAbility}
            slots={slots}
            swimSpeedAp={swimSpeedAp}
            quickJumpAp={quickJumpAp}
            quickRespawnAp={quickRespawnAp}
            specialSaverAp={specialSaverAp}
            isEquipped={equippedAp > 0}
          />
        </Suspense>
      ) : (
        <>
          <div className="effect-main generic">
            <AbilityIcon ability={a} />
            <div>
              <small>
                {weapon.name} ·{' '}
                {panelKind === 'fixed-rule'
                  ? equippedAp > 0
                    ? '当前配装已装备'
                    : '规则预览 · 当前未装备'
                  : `当前 ${ap}AP`}
              </small>
              <strong>{a?.name}</strong>
              <p>
                {getAbilityLabScopeNote(
                  genericContext?.verification ?? 'curve-pending',
                )}
              </p>
            </div>
            <span>
              {curve.status === 'not-applicable'
                ? '固定能力 · 曲线不适用'
                : genericContext?.verification === 'rule-only'
                  ? '规则已识别'
                  : '曲线待验证'}
            </span>
          </div>
          {genericContext && (
            <div className="ability-context-grid">
              <article>
                <small>实验区</small>
                <strong>{genericContext.experimentArea}</strong>
                <p>按能力分类进入对应的实验与证据队列。</p>
              </article>
              <article>
                <small>生效条件</small>
                <strong>{genericContext.activation}</strong>
                <p>先区分常驻、条件触发与部位限定，不混成同一种 AP。</p>
              </article>
              <article>
                <small>当前作用对象</small>
                <strong>{genericContext.target}</strong>
                <p>{genericContext.targetNote}</p>
              </article>
            </div>
          )}
          {genericContext && (
            <p className="judgement">
              <TrendingUp size={14} />
              <b>当前结论：</b>
              {genericContext.conclusion}
            </p>
          )}
        </>
      )}
    </section>
  );
}
