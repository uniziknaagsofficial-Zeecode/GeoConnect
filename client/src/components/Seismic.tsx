// The seismogram is the site's recurring motif: in the logo, the hero, the
// patterned bands and the loading indicator.
import { useMemo } from 'react';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface TraceOptions {
  width: number;
  height: number;
  seed?: number;
  samples?: number;
  /** Where the first (P) and main (S) arrivals land, as fractions of the width. */
  pArrival?: number;
  sArrival?: number;
  /** Background noise level, 0–1 of half the height. */
  noise?: number;
}

/** Builds an SVG path that looks like a seismometer recording of an earthquake. */
export function seismogramPath({
  width,
  height,
  seed = 7,
  samples = 420,
  pArrival = 0.34,
  sArrival = 0.52,
  noise = 0.05,
}: TraceOptions): string {
  const random = mulberry32(seed);
  const mid = height / 2;
  const points: string[] = [];
  let phase = 0;
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    let envelope = noise;
    if (t >= pArrival) envelope = Math.max(envelope, 0.38 * Math.exp(-(t - pArrival) * 9));
    if (t >= sArrival) envelope = Math.max(envelope, 0.96 * Math.exp(-(t - sArrival) * 5.5));
    phase += 0.9 + random() * 1.4;
    const value = envelope * (0.65 * Math.sin(phase) + 0.35 * (random() * 2 - 1));
    const x = (t * width).toFixed(1);
    const y = (mid - value * mid * 0.95).toFixed(1);
    points.push(`${i === 0 ? 'M' : 'L'}${x} ${y}`);
  }
  return points.join('');
}

interface SeismicTraceProps {
  className?: string;
  seed?: number;
  /** Draws the line in on first render. */
  animate?: boolean;
  pArrival?: number;
  sArrival?: number;
  noise?: number;
  strokeWidth?: number;
}

export function SeismicTrace({ className, seed, animate, pArrival, sArrival, noise, strokeWidth = 1.6 }: SeismicTraceProps) {
  const d = useMemo(
    () => seismogramPath({ width: 1440, height: 160, seed, pArrival, sArrival, noise }),
    [seed, pArrival, sArrival, noise],
  );
  return (
    <svg
      className={['seismic-trace', animate && 'seismic-trace--draw', className].filter(Boolean).join(' ')}
      viewBox="0 0 1440 160"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d={d} pathLength={1} fill="none" stroke="currentColor" strokeWidth={strokeWidth} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/** A patterned band of stacked traces, after Woonpact's patterned dividers. */
export function SeismicBand({ className, rows = 7 }: { className?: string; rows?: number }) {
  const paths = useMemo(
    () =>
      Array.from({ length: rows }, (_, i) =>
        seismogramPath({
          width: 1440,
          height: 60,
          seed: 31 + i * 17,
          samples: 360,
          pArrival: 0.18 + i * 0.07,
          sArrival: 0.3 + i * 0.08,
          noise: 0.08,
        }),
      ),
    [rows],
  );
  const highlight = Math.floor(rows / 2);
  return (
    <svg
      className={['seismic-band', className].filter(Boolean).join(' ')}
      viewBox={`0 0 1440 ${rows * 44 + 16}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {paths.map((d, i) => (
        <path
          key={i}
          d={d}
          transform={`translate(0 ${i * 44 - 6})`}
          className={i === highlight ? 'seismic-band__hot' : undefined}
          fill="none"
          stroke="currentColor"
          strokeWidth={i === highlight ? 1.8 : 1.1}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

/** Loading indicator: a pulse travelling along a short trace. */
export function SeismicLoader({ label = 'Loading', className }: { label?: string; className?: string }) {
  const d = useMemo(() => seismogramPath({ width: 240, height: 60, seed: 3, samples: 90, pArrival: 0.25, sArrival: 0.45, noise: 0.12 }), []);
  return (
    <div className={['loader', className].filter(Boolean).join(' ')} role="status" aria-live="polite">
      <svg viewBox="0 0 240 60" className="loader__trace" aria-hidden="true" focusable="false">
        <path d={d} pathLength={1} className="loader__base" />
        <path d={d} pathLength={1} className="loader__pulse" />
      </svg>
      <span className="loader__label">{label}…</span>
    </div>
  );
}
