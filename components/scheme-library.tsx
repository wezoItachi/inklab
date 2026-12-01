'use client';

import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { Copy, Plus, Search, Sparkles, Zap } from 'lucide-react';
import { AbilityIcon } from '@/components/ability-icon';
import { abilities } from '@/lib/abilities';
import { buildLoadoutShareUrl } from '@/lib/loadout-share';
import { copyTextToClipboard } from '@/lib/clipboard';
import { tryReplaceHistoryUrl } from '@/lib/browser-history';
import type { EditableLoadoutSlot } from '@/lib/loadouts';
import {
  cloneSchemeSlots,
  exampleSchemes,
  gameModes,
  schemeMatchesFilters,
  schemeMatchesQuery,
  type ExampleScheme,
  type SchemeFilters,
} from '@/lib/schemes';
import { DATA_VERSION, getWeapon } from '@/lib/weapon-catalog';
import {
  getMainWeaponAssetUrl,
  getSpecialWeaponAssetUrl,
  getSubWeaponAssetUrl,
} from '@/lib/weapon-assets';

export function SchemeLibrary({
  onOpen,
  query,
  setQuery,
  filters,
  setFilters,
}: {
  onOpen: (
    weaponId: string,
    slots: EditableLoadoutSlot[],
    focusAbilityId: string,
  ) => void;
  query: string;
  setQuery: Dispatch<SetStateAction<string>>;
  filters: SchemeFilters;
  setFilters: Dispatch<SetStateAction<SchemeFilters>>;
}) {
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const copyResetTimer = useRef<number | null>(null);
  const copyOperationId = useRef(0);
  const allTags = [...new Set(exampleSchemes.flatMap((scheme) => scheme.tags))];
  const schemeWeapons = [
    ...new Set(exampleSchemes.map((scheme) => scheme.weaponId)),
  ].map(getWeapon);
  const activeFilterCount = Object.values(filters).reduce(
    (total, values) => total + values.length,
    0,
  );
  const toggleFilter = (key: keyof SchemeFilters, value: string) =>
    setFilters((current) => {
      const values = current[key] as readonly string[];
      return {
        ...current,
        [key]: values.includes(value)
          ? values.filter((item) => item !== value)
          : [...values, value],
      } as SchemeFilters;
    });
  const clearConditions = () => {
    setQuery('');
    setFilters({ tags: [], modes: [], weaponIds: [] });
    window.requestAnimationFrame(() => searchRef.current?.focus());
  };
  const hasActiveConditions = activeFilterCount > 0 || query.trim().length > 0;
  const visibleSchemes = exampleSchemes.filter(
    (scheme) =>
      schemeMatchesFilters(scheme, filters) &&
      schemeMatchesQuery(scheme, getWeapon(scheme.weaponId).name, query),
  );
  useEffect(
    () => () => {
      copyOperationId.current += 1;
      if (copyResetTimer.current !== null)
        window.clearTimeout(copyResetTimer.current);
    },
    [],
  );
  const copyScheme = async (scheme: ExampleScheme) => {
    const operationId = ++copyOperationId.current;
    if (copyResetTimer.current !== null) {
      window.clearTimeout(copyResetTimer.current);
      copyResetTimer.current = null;
    }
    setCopyStatus(null);
    const url = buildLoadoutShareUrl(
      window.location.origin,
      window.location.pathname,
      {
        weaponId: scheme.weaponId,
        slots: cloneSchemeSlots(scheme),
        focusAbilityId: scheme.focusAbilityId,
      },
    );
    setCopyStatus(`copying:${scheme.id}`);
    const copied = await copyTextToClipboard(url);
    if (operationId !== copyOperationId.current) return;
    if (copied) {
      setCopyStatus(scheme.id);
      copyResetTimer.current = window.setTimeout(() => {
        setCopyStatus(null);
        copyResetTimer.current = null;
      }, 1800);
    } else {
      setCopyStatus(
        `${tryReplaceHistoryUrl(window.history, url) ? 'error' : 'unavailable'}:${scheme.id}`,
      );
    }
  };
  return (
    <section className="workspace library-page">
      <output className="visually-hidden" aria-live="polite" aria-atomic="true">
        {copyStatus?.startsWith('copying:')
          ? '正在复制分享链接。'
          : copyStatus?.startsWith('error:')
            ? '分享链接复制失败，链接已写入浏览器地址栏。'
            : copyStatus?.startsWith('unavailable:')
              ? '分享链接复制失败，浏览器也拒绝更新地址栏。'
              : copyStatus
                ? '分享链接已复制。'
                : ''}
      </output>
      <div className="intro">
        <div>
          <em>PLAYER BUILDS / SAMPLE</em>
          <h1>玩家方案示例库</h1>
          <p>选择一套完整的 57AP 示例，再带回实验室继续比较和微调。</p>
        </div>
        <button
          type="button"
          className="primary compact"
          disabled
          title="账号与投稿将在 Community Beta 开放"
        >
          <Plus size={15} /> 投稿暂未开放
        </button>
      </div>
      <div className="library-toolbar">
        <div>
          <span className="library-scope-label">
            {activeFilterCount > 0 || query.trim() ? '筛选结果' : '全部示例'}
          </span>
          <span id="scheme-library-count" aria-live="polite" aria-atomic="true">
            <span className="visually-hidden">玩家方案筛选结果：</span>
            {visibleSchemes.length} / {exampleSchemes.length}
          </span>
        </div>
        <label>
          <Search size={14} />
          <span className="visually-hidden">搜索玩家方案</span>
          <input
            ref={searchRef}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            aria-controls="scheme-library-results"
            aria-describedby="scheme-library-count"
            maxLength={80}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索武器、标签或说明（空格组合）"
          />
        </label>
      </div>
      <section className="scheme-filter-board">
        <header>
          <div>
            <b>组合标签筛选</b>
            <span>同组内任一符合 · 不同组同时符合</span>
          </div>
          <button
            type="button"
            onClick={clearConditions}
            disabled={!hasActiveConditions}
          >
            清除全部条件
            {activeFilterCount > 0 ? ` (${activeFilterCount} 个筛选)` : ''}
            {query.trim() ? '（含搜索词）' : ''}
          </button>
        </header>
        <FilterRow label="方案标签">
          {allTags.map((tag) => (
            <button
              type="button"
              className={filters.tags.includes(tag) ? 'active' : ''}
              aria-pressed={filters.tags.includes(tag)}
              key={tag}
              onClick={() => toggleFilter('tags', tag)}
            >
              {tag}
            </button>
          ))}
        </FilterRow>
        <FilterRow label="对战模式">
          {gameModes.map((mode) => (
            <button
              type="button"
              className={filters.modes.includes(mode.id) ? 'active' : ''}
              aria-pressed={filters.modes.includes(mode.id)}
              key={mode.id}
              onClick={() => toggleFilter('modes', mode.id)}
            >
              {mode.label}
            </button>
          ))}
        </FilterRow>
        <FilterRow label="使用武器">
          {schemeWeapons.map((weapon) => (
            <button
              type="button"
              className={filters.weaponIds.includes(weapon.id) ? 'active' : ''}
              aria-pressed={filters.weaponIds.includes(weapon.id)}
              key={weapon.id}
              onClick={() => toggleFilter('weaponIds', weapon.id)}
            >
              <span>{weapon.badge}</span>
              {weapon.name}
            </button>
          ))}
        </FilterRow>
      </section>
      <div className="build-gallery">
        <div id="scheme-library-results" className="build-list">
          {visibleSchemes.map((scheme) => {
            const schemeWeapon = getWeapon(scheme.weaponId);
            const schemeFocusAbility = abilities.find(
              ({ id }) => id === scheme.focusAbilityId,
            );
            return (
              <article className="build-card" key={scheme.id}>
                <div className="build-card-title">
                  <div>
                    {scheme.tags.map((tag) => (
                      <button
                        type="button"
                        className={filters.tags.includes(tag) ? 'active' : ''}
                        aria-pressed={filters.tags.includes(tag)}
                        onClick={() => toggleFilter('tags', tag)}
                        key={tag}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                  <div className="build-card-side">
                    <div className="build-modes">
                      {scheme.modes.map((modeId) => (
                        <button
                          type="button"
                          className={`build-mode mode-${modeId} ${filters.modes.includes(modeId) ? 'active' : ''}`}
                          aria-pressed={filters.modes.includes(modeId)}
                          onClick={() => toggleFilter('modes', modeId)}
                          key={modeId}
                        >
                          {gameModes.find(({ id }) => id === modeId)?.label}
                        </button>
                      ))}
                    </div>
                    <small>内置示例 · 非攻略结论</small>
                  </div>
                </div>
                <h2 className="build-name">{scheme.title}</h2>
                <div className="build-meta">
                  <b>INKLAB 示例</b>
                  <span>{scheme.id.replace('sample-', '方案 #')}</span>
                  <span>首要分析 · {schemeFocusAbility?.short}</span>
                  <time aria-label={`参数数据版本 ${DATA_VERSION}`}>
                    参数 Ver. {DATA_VERSION}
                  </time>
                </div>
                <div className="build-weapon">
                  <div className="build-weapon-visual">
                    {/* oxlint-disable-next-line next/no-img-element -- Audited local weapon artwork is served without altering its recorded bytes. */}
                    <img
                      className="build-main-image"
                      src={getMainWeaponAssetUrl(schemeWeapon.id)}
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
                    <span aria-hidden="true">{schemeWeapon.badge}</span>
                    <div>
                      {/* oxlint-disable-next-line next/no-img-element -- Audited local weapon artwork is served without altering its recorded bytes. */}
                      <img
                        src={getSubWeaponAssetUrl(schemeWeapon.sub.id)}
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
                      {/* oxlint-disable-next-line next/no-img-element -- Audited local weapon artwork is served without altering its recorded bytes. */}
                      <img
                        src={getSpecialWeaponAssetUrl(schemeWeapon.specialId)}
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
                    </div>
                  </div>
                  <div>
                    <small>使用武器</small>
                    <button
                      type="button"
                      className={
                        filters.weaponIds.includes(schemeWeapon.id)
                          ? 'active'
                          : ''
                      }
                      aria-pressed={filters.weaponIds.includes(schemeWeapon.id)}
                      onClick={() => toggleFilter('weaponIds', schemeWeapon.id)}
                    >
                      {schemeWeapon.name}
                    </button>
                    <em>
                      {schemeWeapon.sub.name} · {schemeWeapon.special}
                    </em>
                  </div>
                </div>
                <div className="submitted-gears">
                  {['头部', '服装', '鞋子'].map((part, row) => (
                    <div className="submitted-gear" key={part}>
                      <div
                        className={
                          'gear-reference ' +
                          (row === 2 ? 'with-reference' : '')
                        }
                      >
                        <span>
                          {row === 0 ? '帽' : row === 1 ? '衣' : '鞋'}
                        </span>
                        <small>
                          {row === 2 ? '可作为微调起点' : part + ' · 57AP 结构'}
                        </small>
                      </div>
                      <section>
                        {scheme.slots
                          .slice(row * 4, row * 4 + 4)
                          .map(([id, ap], i) => (
                            <div
                              className={i === 0 ? 'main' : ''}
                              key={`${id}-${i}`}
                            >
                              <AbilityIcon
                                ability={abilities.find((a) => a.id === id)}
                                small
                              />
                              <em>{ap}</em>
                            </div>
                          ))}
                      </section>
                    </div>
                  ))}
                </div>
                <div className="author-note">
                  <b>示例边界</b>
                  <p>{scheme.note}</p>
                </div>
                <div className="build-actions">
                  <button
                    type="button"
                    disabled={copyStatus?.startsWith('copying:')}
                    aria-busy={copyStatus === `copying:${scheme.id}`}
                    onClick={() => copyScheme(scheme)}
                  >
                    <Copy size={14} />{' '}
                    {copyStatus === scheme.id
                      ? '链接已复制'
                      : copyStatus === 'copying:' + scheme.id
                        ? '正在复制'
                        : copyStatus === 'error:' + scheme.id
                          ? '复制失败'
                          : copyStatus === 'unavailable:' + scheme.id
                            ? '无法复制'
                            : '复制分享链接'}
                  </button>
                  <button
                    type="button"
                    className="lab-action"
                    onClick={() =>
                      onOpen(
                        scheme.weaponId,
                        cloneSchemeSlots(scheme),
                        scheme.focusAbilityId,
                      )
                    }
                  >
                    <Zap size={14} /> 打开实验室微调
                  </button>
                </div>
                {copyStatus === `error:${scheme.id}` ? (
                  <p className="share-copy-feedback">
                    链接已写入浏览器地址栏，可直接从地址栏复制。
                  </p>
                ) : copyStatus === `unavailable:${scheme.id}` ? (
                  <p className="share-copy-feedback error">
                    浏览器阻止了剪贴板与地址更新，请检查权限后重试。
                  </p>
                ) : null}
              </article>
            );
          })}
          {visibleSchemes.length === 0 ? (
            <output className="library-empty">
              <Search size={20} />
              <b>没有匹配的示例</b>
              <span>换一个武器名称或玩法标签试试。</span>
              <button type="button" onClick={clearConditions}>
                查看全部示例
              </button>
            </output>
          ) : null}
        </div>
        <aside className="card-anatomy">
          <small>真实可用的示例流程</small>
          <ol>
            <li>
              <b>01 搜索与标签</b>
              <span>按武器、玩法标签和说明筛选</span>
            </li>
            <li>
              <b>02 完整结构</b>
              <span>每套都包含 3 个主技能和 9 个小技能</span>
            </li>
            <li>
              <b>03 分享链接</b>
              <span>复制后可直接恢复武器与 57AP 配装</span>
            </li>
            <li>
              <b>04 带回实验室</b>
              <span>一键载入为自定义配装并继续替换能力</span>
            </li>
          </ol>
          <div>
            <Sparkles size={15} />
            <p>
              这里暂时只提供经过结构校验的内置示例；账号、投稿和审核仍留在
              Community Beta。
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}

function FilterRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="scheme-filter-row">
      <legend>{label}</legend>
      <div>{children}</div>
    </fieldset>
  );
}
