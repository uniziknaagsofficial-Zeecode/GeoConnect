import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { AdminStats } from '../../../shared/types';
import { formatNumber } from '../lib/format';

type Day = AdminStats['daily'][number];
type SeriesKey = 'downloads' | 'views';

/*
 * Colours validated with the dataviz palette checker against the card surface
 * (#f7f3ea): lightness band, chroma floor, colour-blind separation (ΔE 9.7) and
 * 3:1 contrast all pass. The brand bottle green itself is too dark to use as a mark.
 */
const SERIES: { key: SeriesKey; label: string; color: string }[] = [
  { key: 'downloads', label: 'Downloads', color: 'var(--chart-downloads)' },
  { key: 'views', label: 'Previews', color: 'var(--chart-views)' },
];

const PLOT_HEIGHT = 220;
const AXIS_BAND = 30;
const TOP = 12;

const tickDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const compact = new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 });

function toDate(value: string): Date {
  return new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
}

/** Round axis maximum and tick step: 1, 2 or 5 × 10ⁿ. */
function niceScale(max: number, count = 4): { top: number; step: number } {
  if (max <= 0) return { top: count, step: 1 };
  const raw = max / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? 10 * power;
  const niceStep = Math.max(1, step);
  return { top: Math.ceil(max / niceStep) * niceStep, step: niceStep };
}

function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export function ActivityChart({ daily, refreshing }: { daily: Day[]; refreshing?: boolean }) {
  const [wrapRef, width] = useWidth<HTMLDivElement>(720);
  const [active, setActive] = useState<number | null>(null);
  const descriptionId = useId();

  const narrow = width < 520;
  const max = Math.max(0, ...daily.flatMap((day) => [day.downloads, day.views]));
  const { top, step } = niceScale(max);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const tickLabel = (value: number) => (top >= 10_000 ? compact.format(value) : formatNumber(value));

  const left = 12 + Math.max(...ticks.map((tick) => tickLabel(tick).length)) * 7.5;
  const last = daily.length - 1;
  const lastValues = daily[last] ?? { downloads: 0, views: 0, date: '' };

  const y = (value: number) => TOP + PLOT_HEIGHT - (value / top) * PLOT_HEIGHT;

  // Direct end labels sit right of the plot, unless they would collide or there's no room.
  const labelGap = Math.abs(y(lastValues.downloads) - y(lastValues.views));
  const directLabels = !narrow && labelGap >= 18;
  const right = directLabels ? 112 : 14;
  const plotWidth = Math.max(10, width - left - right);
  const x = (index: number) => left + (last > 0 ? (index / last) * plotWidth : plotWidth / 2);

  const paths = Object.fromEntries(
    SERIES.map((series) => [
      series.key,
      daily.map((day, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(day[series.key]).toFixed(1)}`).join(''),
    ]),
  ) as Record<SeriesKey, string>;

  const xTickIndexes = narrow ? [0, Math.round(last / 2), last] : [0, 7, 14, 21, last].filter((i) => i <= last);

  const onPointerMove = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const fraction = (event.clientX - box.left) / box.width;
    setActive(Math.min(last, Math.max(0, Math.round(fraction * last))));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, (current: number) => number> = {
      ArrowLeft: (c) => c - 1,
      ArrowRight: (c) => c + 1,
      Home: () => 0,
      End: () => last,
    };
    if (event.key === 'Escape') return setActive(null);
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    setActive((current) => Math.min(last, Math.max(0, move(current ?? last))));
  };

  const activeDay = active !== null ? daily[active] : undefined;
  const tooltipLeft = active !== null ? x(active) : 0;
  const flip = tooltipLeft > width * 0.6;

  return (
    <figure className={['chart', refreshing && 'chart--refreshing'].filter(Boolean).join(' ')}>
      <ul className="chart-legend" aria-label="Legend">
        {SERIES.map((series) => (
          <li key={series.key}>
            <span className="chart-key" style={{ background: series.color }} aria-hidden="true" />
            {series.label}
          </li>
        ))}
      </ul>

      <div
        ref={wrapRef}
        className="chart__plot"
        tabIndex={0}
        role="group"
        aria-label="Daily downloads and previews over the last 30 days"
        aria-describedby={descriptionId}
        onKeyDown={onKeyDown}
        onFocus={() => setActive((current) => current ?? last)}
        onBlur={() => setActive(null)}
      >
        <p id={descriptionId} className="visually-hidden">
          Use the left and right arrow keys to read each day. The same figures are in the table below the chart.
        </p>
        <svg width={width} height={TOP + PLOT_HEIGHT + AXIS_BAND} aria-hidden="true" focusable="false">
          {ticks.map((tick) => (
            <g key={tick}>
              <line className="chart__grid" x1={left} x2={left + plotWidth} y1={y(tick)} y2={y(tick)} />
              <text className="chart__tick" x={left - 10} y={y(tick)} dy="0.32em" textAnchor="end">
                {tickLabel(tick)}
              </text>
            </g>
          ))}
          {xTickIndexes.map((index, i) => (
            <text
              key={index}
              className="chart__tick"
              x={x(index)}
              y={TOP + PLOT_HEIGHT + 20}
              textAnchor={i === 0 ? 'start' : i === xTickIndexes.length - 1 ? 'end' : 'middle'}
            >
              {daily[index] ? tickDate.format(toDate(daily[index].date)) : ''}
            </text>
          ))}

          {active !== null && (
            <line className="chart__crosshair" x1={x(active)} x2={x(active)} y1={TOP} y2={TOP + PLOT_HEIGHT} />
          )}

          {/* Previews first so downloads, the headline measure, draw on top. */}
          {[...SERIES].reverse().map((series) => (
            <path key={series.key} className="chart__line" d={paths[series.key]} style={{ stroke: series.color }} />
          ))}

          {SERIES.map((series) => {
            const index = active ?? last;
            const day = daily[index];
            if (!day) return null;
            return (
              <circle
                key={series.key}
                className="chart__dot"
                cx={x(index)}
                cy={y(day[series.key])}
                r={4}
                style={{ fill: series.color }}
              />
            );
          })}

          {directLabels &&
            SERIES.map((series) => (
              <text
                key={series.key}
                className="chart__end-label"
                x={left + plotWidth + 12}
                y={y(lastValues[series.key])}
                dy="0.32em"
              >
                <tspan className="chart__end-value">{formatNumber(lastValues[series.key])}</tspan>
                <tspan dx="0.35em">{series.label.toLowerCase()}</tspan>
              </text>
            ))}

          <rect
            className="chart__hit"
            x={left}
            y={TOP}
            width={plotWidth}
            height={PLOT_HEIGHT}
            onPointerMove={onPointerMove}
            onPointerLeave={() => setActive(null)}
          />
        </svg>

        {activeDay && (
          <div
            className="chart-tooltip"
            style={{
              left: flip ? undefined : tooltipLeft + 14,
              right: flip ? width - tooltipLeft + 14 : undefined,
            }}
            aria-live="polite"
          >
            <p className="chart-tooltip__date">{longDate.format(toDate(activeDay.date))}</p>
            {SERIES.map((series) => (
              <p key={series.key} className="chart-tooltip__row">
                <span className="chart-tooltip__key" style={{ background: series.color }} aria-hidden="true" />
                <strong>{formatNumber(activeDay[series.key])}</strong>
                <span>{series.label}</span>
              </p>
            ))}
          </div>
        )}
      </div>

      <details className="chart-table">
        <summary>Show as a table</summary>
        <div className="chart-table__scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col" className="num">
                  Downloads
                </th>
                <th scope="col" className="num">
                  Previews
                </th>
              </tr>
            </thead>
            <tbody>
              {[...daily].reverse().map((day) => (
                <tr key={day.date}>
                  <th scope="row">{longDate.format(toDate(day.date))}</th>
                  <td className="num">{formatNumber(day.downloads)}</td>
                  <td className="num">{formatNumber(day.views)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td className="num">{formatNumber(daily.reduce((sum, day) => sum + day.downloads, 0))}</td>
                <td className="num">{formatNumber(daily.reduce((sum, day) => sum + day.views, 0))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </details>
    </figure>
  );
}
