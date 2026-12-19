import {
  MAX_ABILITY_POINTS,
  representableAbilityPoints,
} from '@/lib/ability-curves';
import { useRef, type ReactNode } from 'react';
import type { Ability } from '@/lib/abilities';
import { AbilityIcon } from './ability-icon';

type CurveProps = {
  ability?: Ability;
  label: string;
  context: string;
  unit: string;
  digits: number;
  sample: (value: number) => number | undefined;
  ap: number;
  equippedAp: number;
  isPreview: boolean;
  setAp: (value: number) => void;
  clearPreview: () => void;
  lowerIsBetter?: boolean;
  discrete?: boolean;
  stops?: readonly number[];
  stopLabel?: (value: number) => string;
  children?: ReactNode;
};

export function AbilityReadout({
  ability,
  label,
  context,
  unit,
  digits,
  sample,
  ap,
  equippedAp,
  isPreview,
  setAp,
  clearPreview,
  lowerIsBetter = false,
  discrete = false,
  stops = [3, 6, 10, 20, 30, 57],
  stopLabel,
  children,
}: CurveProps) {
  const sliderRef = useRef<HTMLInputElement>(null);
  const points: number[] = [];
  for (let value = 0; value <= MAX_ABILITY_POINTS; value++) {
    const point = sample(value);
    if (point === undefined || !Number.isFinite(point))
      return <p className="effect-boundary">缺少完整参数，暂不绘制曲线。</p>;
    points.push(point);
  }
  const min = Math.min(...points),
    max = Math.max(...points);
  const x = (value: number) => (value / MAX_ABILITY_POINTS) * 570;
  const y = (point: number) =>
    max === min ? 80 : 150 - (140 * (point - min)) / (max - min);
  const line = points
    .map((point, index) => {
      const step =
        discrete && index > 0
          ? x(index) + ',' + y(points[index - 1]) + ' '
          : '';
      return step + x(index) + ',' + y(point);
    })
    .join(' ');
  const compareAp = isPreview ? equippedAp : 0;
  const current = points[ap],
    base = points[compareAp];
  const change =
    unit === '%' || base === 0 ? current - base : (current / base - 1) * 100;
  const delta =
    unit === '%'
      ? change.toFixed(digits) + ' 个百分点'
      : base === 0
        ? change.toFixed(digits) + unit
        : change.toFixed(1) + '%';
  const favorable = lowerIsBetter ? change <= 0 : change >= 0;
  return (
    <div className="speed-readout">
      <div className="speed-title">
        <AbilityIcon ability={ability} />
        <div>
          <small>{context}</small>
          <strong>
            {label} · {isPreview ? '试算' : '配装'} <span>{ap} AP</span>
          </strong>
        </div>
      </div>
      <div className="speed-values" aria-live="polite">
        <span>
          <b>{current.toFixed(digits)}</b> {unit}
        </span>
        <span className={favorable ? 'gain' : 'loss'}>
          较{isPreview ? '配装' : ''} {compareAp} AP {change > 0 ? '+' : ''}
          {delta}
        </span>
      </div>
      <div className="speed-plot">
        <div aria-hidden="true">
          <span>{max.toFixed(digits)}</span>
          <span>
            {max === min ? '' : ((max + min) / 2).toFixed(digits || 1)}
          </span>
          <span>{min.toFixed(digits)}</span>
        </div>
        <div className="speed-trace">
          <svg
            viewBox="0 0 570 160"
            preserveAspectRatio="none"
            role="img"
            aria-label={
              label +
              '收益曲线，0 AP ' +
              points[0].toFixed(digits) +
              '，57 AP ' +
              points[MAX_ABILITY_POINTS].toFixed(digits) +
              unit
            }
          >
            {[10, 80, 150].map((v) => (
              <path
                key={v}
                d={'M0 ' + v + ' H570'}
                stroke="#d7d9e6"
                strokeDasharray="5 5"
              />
            ))}
            <polygon
              points={'0,150 ' + line + ' 570,150'}
              fill="#7350ff"
              opacity=".09"
            />
            <polyline
              points={line}
              stroke="#6941ed"
              fill="none"
              strokeWidth="3"
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1={x(ap)}
              x2={x(ap)}
              y1={y(current)}
              y2="150"
              stroke="#5131bc"
              strokeDasharray="4 3"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {isPreview && (
            <i
              className="speed-origin"
              style={{
                left: (equippedAp / MAX_ABILITY_POINTS) * 100 + '%',
                top: y(points[equippedAp]) / 1.6 + '%',
              }}
            />
          )}
          <i
            style={{
              left: (ap / MAX_ABILITY_POINTS) * 100 + '%',
              top: y(current) / 1.6 + '%',
            }}
          />
          <input
            ref={sliderRef}
            type="range"
            min={0}
            max={MAX_ABILITY_POINTS}
            step={1}
            value={ap}
            aria-label={label + ' AP 试算'}
            aria-valuetext={ap + ' AP，' + current.toFixed(digits) + unit}
            onChange={(event) => {
              const next = event.currentTarget.valueAsNumber;
              if (next === equippedAp) clearPreview();
              else setAp(next);
            }}
          />
          <div className="speed-axis" aria-hidden="true">
            {[0, 10, 20, 30, 40, 50, 57].map((v) => (
              <span
                key={v}
                style={{ left: (v / MAX_ABILITY_POINTS) * 100 + '%' }}
              >
                {v}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="speed-tools">
        <span>
          {isPreview
            ? '○ 配装 ' + equippedAp + ' AP · 试算不改配装'
            : '拖动曲线试算 AP'}
        </span>
        {isPreview && (
          <button
            type="button"
            onClick={() => {
              clearPreview();
              sliderRef.current?.focus({ preventScroll: true });
            }}
          >
            恢复配装值
          </button>
        )}
      </div>
      {!representableAbilityPoints.includes(ap) && (
        <small>仅为曲线采样，常规槽位无法组合出此 AP。</small>
      )}
      <div className="speed-stops">
        {stops.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={value === ap}
            onClick={() =>
              value === equippedAp ? clearPreview() : setAp(value)
            }
          >
            {value} AP {stopLabel?.(value) && <small>{stopLabel(value)}</small>}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
