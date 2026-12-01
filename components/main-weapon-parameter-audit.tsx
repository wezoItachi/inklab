'use client';

import { useRef, useState } from 'react';
import {
  getMainWeaponParameters,
  getWeapon,
  summarizeMainWeaponParameters,
} from '@/lib/weapons';
import {
  getDataCorrectionSubmissionHref,
  getFieldEvidenceSubmissionHref,
  getWeaponFieldVerificationRoute,
  getWeaponVerificationRouteSummary,
} from '@/lib/battle-verification-queue';
import { getParameterCoverageStats } from '@/lib/parameter-coverage';
import {
  formatParameterUnit,
  formatParameterValue,
} from '@/lib/parameter-display';
import { getParameterEvidenceReference } from '@/lib/parameter-evidence';
import { verificationStatusLabels } from '@/lib/weapon-parameter-status';
import {
  filterParameterAuditFields,
  type ParameterAuditStatusFilter,
} from '@/lib/parameter-audit-filter';

type ParameterAuditFilter = ParameterAuditStatusFilter;

const parameterAuditFilterLabels: Readonly<
  Record<ParameterAuditFilter, string>
> = {
  all: '全部',
  verified: '已核对',
  pending: '待验证',
  'not-applicable': '不适用',
  demo: '原型',
};

export function MainWeaponParameterAudit({ weaponId }: { weaponId: string }) {
  const [filter, setFilter] = useState<ParameterAuditFilter>('all');
  const [query, setQuery] = useState('');
  const [auditOpen, setAuditOpen] = useState(false);
  const auditRef = useRef<HTMLDetailsElement>(null);
  const record = getMainWeaponParameters(weaponId);
  const weapon = getWeapon(weaponId);
  const summary = summarizeMainWeaponParameters(weaponId);
  const { applicableTotal, isComplete, verifiedPercent } =
    getParameterCoverageStats(summary);
  const verificationRoutes = getWeaponVerificationRouteSummary(weaponId);
  const filterCounts: Readonly<Record<ParameterAuditFilter, number>> = {
    all: record.parameters.length,
    verified: summary.verified,
    pending: summary.pending,
    'not-applicable': summary['not-applicable'],
    demo: summary.demo,
  };
  const availableFilters = (
    Object.keys(parameterAuditFilterLabels) as ParameterAuditFilter[]
  ).filter((id) => id === 'all' || filterCounts[id] > 0);
  const visibleParameters = filterParameterAuditFields(
    record.parameters,
    filter,
    query,
  );
  const openAuditFilter = (nextFilter: ParameterAuditFilter) => {
    setFilter(nextFilter);
    setQuery('');
    setAuditOpen(true);
    window.requestAnimationFrame(() => {
      auditRef.current?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
        block: 'start',
      });
      auditRef.current
        ?.querySelector<HTMLElement>('summary')
        ?.focus({ preventScroll: true });
    });
  };
  const coveragePanel = (
    <section className="parameter-public-audit" aria-label="主武器参数核验进度">
      <header>
        <span>
          <b>主武参数覆盖</b>
          <small>
            {summary.verified}/{applicableTotal} 项已核对
          </small>
        </span>
        <strong>{verifiedPercent}%</strong>
      </header>
      <progress
        className="parameter-coverage-track"
        aria-label="主武参数已核对比例"
        value={verifiedPercent}
        max={100}
      />
      {!isComplete ? (
        <p>
          {summary.pending > 0 ? `仍有 ${summary.pending} 项待验证` : ''}
          {summary.pending > 0 && summary.demo > 0 ? '；' : ''}
          {summary.demo > 0 ? `${summary.demo} 项仍为原型演示` : ''}
          {summary['not-applicable'] > 0
            ? `；另有 ${summary['not-applicable']} 项机制不适用`
            : ''}
          。未完成字段不用于精确攻略结论；覆盖率只统计当前已建且适用字段，不代表整把武器研究完成度。
        </p>
      ) : (
        <p>
          当前已建的适用字段均已核对
          {summary['not-applicable'] > 0
            ? `；另有 ${summary['not-applicable']} 项机制不适用`
            : ''}
          。这只代表现有字段覆盖，不代表整把武器研究完成度或所有机制均已建模。
        </p>
      )}
      {summary.pending > 0 || summary['not-applicable'] > 0 ? (
        <div className="parameter-audit-shortcuts">
          {summary.pending > 0 ? (
            <button
              type="button"
              aria-controls="main-parameter-audit"
              onClick={() => openAuditFilter('pending')}
            >
              查看 {summary.pending} 项待验证字段
            </button>
          ) : null}
          {summary['not-applicable'] > 0 ? (
            <button
              type="button"
              aria-controls="main-parameter-audit"
              onClick={() => openAuditFilter('not-applicable')}
            >
              查看 {summary['not-applicable']} 项不适用字段
            </button>
          ) : null}
        </div>
      ) : null}
      {verificationRoutes.breakdown.length > 0 ? (
        <details>
          <summary>
            查看剩余证据路线
            <em>{verificationRoutes.total} 项</em>
          </summary>
          <div className="parameter-route-list">
            {verificationRoutes.breakdown.map((route) => (
              <article key={route.category}>
                <span>
                  <b>{route.label}</b>
                  <em>×{route.count}</em>
                </span>
                <p>{route.note}</p>
                <div className="parameter-route-actions">
                  <a
                    href={route.protocolHref}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${route.protocolLabel}（在新窗口打开）`}
                  >
                    打开{route.protocolLabel}
                  </a>
                  {route.boundaryHref && route.boundaryLabel ? (
                    <a
                      href={route.boundaryHref}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${route.boundaryLabel}（在新窗口打开）`}
                    >
                      查看{route.boundaryLabel}
                    </a>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );

  return (
    <>
      {coveragePanel}
      <details
        id="main-parameter-audit"
        ref={auditRef}
        className="parameter-audit"
        open={auditOpen}
        onToggle={(event) => setAuditOpen(event.currentTarget.open)}
      >
        <summary tabIndex={0}>
          <span>
            <b>主武器参数核验表</b>
            <small>逐字段数值、来源与证据边界</small>
          </span>
          <em>
            {summary.verified}/{applicableTotal} 已核对 · {verifiedPercent}%
            {summary['not-applicable'] > 0
              ? ` · ${summary['not-applicable']} 不适用`
              : ''}
          </em>
        </summary>
        <fieldset className="parameter-audit-filters">
          <legend>按核验状态筛选字段</legend>
          {availableFilters.map((id) => (
            <button
              type="button"
              aria-pressed={filter === id}
              key={id}
              onClick={() => setFilter(id)}
            >
              {parameterAuditFilterLabels[id]}
              <small>{filterCounts[id]}</small>
            </button>
          ))}
          <label className="parameter-audit-search">
            <span className="visually-hidden">搜索参数字段</span>
            <input
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
              aria-controls="main-parameter-audit-results"
              aria-describedby="main-parameter-audit-count"
              maxLength={80}
              value={query}
              placeholder="搜索名称、字段或说明"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <output
            id="main-parameter-audit-count"
            aria-live="polite"
            aria-atomic="true"
          >
            当前显示：{visibleParameters.length} / {filterCounts[filter]} 项
          </output>
        </fieldset>
        <div
          id="main-parameter-audit-results"
          className="parameter-audit-table"
        >
          {visibleParameters.length === 0 ? (
            <div className="parameter-audit-empty">
              <p>没有符合当前状态与搜索条件的参数字段。</p>
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setQuery('');
                }}
              >
                清除筛选并查看全部
              </button>
            </div>
          ) : null}
          {visibleParameters.map((parameter) => {
            const evidence = getParameterEvidenceReference(parameter);
            const pendingRoute =
              parameter.status === 'pending'
                ? getWeaponFieldVerificationRoute(weaponId, parameter.key)
                : null;
            return (
              <div
                className={`parameter-audit-row ${parameter.status}`}
                key={parameter.key}
              >
                <span>
                  <b>{parameter.label}</b>
                  <code>{parameter.key}</code>
                </span>
                <strong>{formatParameterValue(parameter)}</strong>
                <small>{formatParameterUnit(parameter.unit)}</small>
                <em>{verificationStatusLabels[parameter.status]}</em>
                <p>{parameter.note}</p>
                <div className="parameter-audit-evidence">
                  {evidence ? (
                    <>
                      <span>
                        证据来源：
                        {evidence.href ? (
                          <a
                            href={evidence.href}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`${parameter.label}的${evidence.label}证据（在新窗口打开）`}
                          >
                            {evidence.label}
                          </a>
                        ) : (
                          evidence.label
                        )}
                        {' · '}核对 {evidence.checkedAt}
                      </span>
                      {evidence.upstreamPath ? (
                        <code>{evidence.upstreamPath}</code>
                      ) : null}
                      {parameter.status === 'verified' ||
                      parameter.status === 'not-applicable' ? (
                        <a
                          className="parameter-evidence-report"
                          href={getDataCorrectionSubmissionHref(
                            weapon.name,
                            parameter.label,
                            parameter.key,
                          )}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`报告${parameter.label}的${parameter.status === 'verified' ? '数据问题' : '分类问题'}（在新窗口打开）`}
                        >
                          {parameter.status === 'verified'
                            ? '报告数据问题'
                            : '报告分类问题'}
                        </a>
                      ) : null}
                    </>
                  ) : pendingRoute ? (
                    <span>
                      下一证据：
                      <a
                        href={pendingRoute.protocolHref}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${parameter.label}的${pendingRoute.protocolLabel}（在新窗口打开）`}
                      >
                        {pendingRoute.protocolLabel}
                      </a>
                      {pendingRoute.boundaryHref &&
                      pendingRoute.boundaryLabel ? (
                        <>
                          {' · '}
                          <a
                            href={pendingRoute.boundaryHref}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`${parameter.label}的${pendingRoute.boundaryLabel}（在新窗口打开）`}
                          >
                            {pendingRoute.boundaryLabel}
                          </a>
                        </>
                      ) : null}
                      {' · '}
                      <a
                        href={getFieldEvidenceSubmissionHref(
                          weapon.name,
                          parameter.label,
                          parameter.key,
                          pendingRoute.category,
                        )}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`提交${parameter.label}的实机参数证据（在新窗口打开）`}
                      >
                        提交证据记录
                      </a>
                      {' · '}
                      {pendingRoute.label}
                    </span>
                  ) : (
                    <span>
                      证据状态：
                      {parameter.status === 'pending'
                        ? '尚待按既定路线采集或定位来源'
                        : '当前记录没有可公开跳转的单一来源'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </details>
    </>
  );
}
