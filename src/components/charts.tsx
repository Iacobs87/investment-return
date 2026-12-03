// Accessible, dependency-free charts. Every chart has visible values and a text/table equivalent.
import { useId, useMemo, useState } from 'react';
import { eur, monthLabel } from '../lib/format';
import { flowDate, parseIsoDate } from '../engine/dates';

export interface BarItem {
  key: string;
  label: string;
  value: number | null;
  series: 1 | 2 | 3;
  note?: string;
}

/** Horizontal bars, one axis, zero baseline. Values are direct-labelled; null shows "indisponibil". */
export function BarList({ title, items, format, caption }: { title: string; items: BarItem[]; format: (v: number) => string; caption?: string }) {
  const vals = items.map((i) => i.value).filter((v): v is number => v !== null && Number.isFinite(v));
  const lo = Math.min(0, ...vals);
  const hi = Math.max(0, ...vals);
  const span = hi - lo || 1;
  const zero = ((0 - lo) / span) * 100;
  return (
    <figure className="barlist">
      <figcaption>
        <strong>{title}</strong>
        {caption && <span className="muted"> · {caption}</span>}
      </figcaption>
      <ul>
        {items.map((it) => {
          const v = it.value;
          const ok = v !== null && Number.isFinite(v);
          const left = ok ? ((Math.min(v, 0) - lo) / span) * 100 : 0;
          const width = ok ? (Math.abs(v) / span) * 100 : 0;
          const text = ok ? format(v) : 'indisponibil';
          return (
            <li key={it.key} title={`${it.label}: ${text}`}>
              <span className="bar-label">{it.label}</span>
              <span className="bar-track" aria-hidden="true">
                {lo < 0 && <span className="bar-zero" style={{ left: `${zero}%` }} />}
                {ok && <span className={`bar s${it.series}${v < 0 ? ' neg' : ''}`} style={{ left: `${left}%`, width: `max(${width}%, 2px)` }} />}
              </span>
              <span className="bar-value">
                {text}
                {ok && v < 0 && <span className="sign-word"> ▼</span>}
                {it.note && <small> {it.note}</small>}
              </span>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

/** Cumulative net cash position (Σ flows up to month m). Single series, one EUR axis, hover crosshair. */
export function CumulativeCashChart({ flows, startDate }: { flows: number[]; startDate: string }) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const start = parseIsoDate(startDate);
  const cum = useMemo(() => {
    let s = 0;
    return flows.map((f) => (s += f));
  }, [flows]);
  const N = flows.length - 1;
  const W = 640;
  const H = 220;
  const pad = { l: 8, r: 8, t: 12, b: 22 };
  const lo = Math.min(0, ...cum);
  const hi = Math.max(0, ...cum);
  const span = hi - lo || 1;
  const x = (m: number) => pad.l + (m / Math.max(N, 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + ((hi - v) / span) * (H - pad.t - pad.b);
  // Step path: value holds until the next month-end flow.
  let d = `M ${x(0)} ${y(cum[0]!)}`;
  for (let m = 1; m <= N; m++) d += ` H ${x(m)} V ${y(cum[m]!)}`;
  const label = (m: number) => (start ? (m === 0 ? `start ${monthLabel(start)}` : `sfârșit ${monthLabel(flowDate(start, m))}`) : `luna ${m}`);
  const breakEven = cum.findIndex((v) => v >= 0);
  const summary = `Poziția cumulată de numerar pornește de la ${eur(cum[0])} și ajunge la ${eur(cum[N])} după ${N} luni. ${
    breakEven >= 0 ? `Devine pozitivă în ${label(breakEven)}.` : 'Nu devine pozitivă în perioadă.'
  }`;

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const m = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * N);
    setHover(Math.max(0, Math.min(N, m)));
  };

  return (
    <figure className="linechart">
      <figcaption>
        <strong>Poziția cumulată de numerar (nominal)</strong>
        <span className="muted"> · Σ fluxuri până la luna m; include vânzarea estimată la final</span>
      </figcaption>
      <div className="chart-wrap">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-labelledby={`${id}-desc`}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          preserveAspectRatio="none"
        >
          <desc id={`${id}-desc`}>{summary}</desc>
          <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} className="axis-zero" />
          <path d={d} className="line s1" vectorEffect="non-scaling-stroke" />
          {hover !== null && (
            <>
              <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} className="crosshair" vectorEffect="non-scaling-stroke" />
            </>
          )}
        </svg>
        {hover !== null && (
          <div className="tooltip" style={{ left: `${(x(hover) / W) * 100}%` }} role="status">
            <div>{label(hover)}</div>
            <div>
              Flux: <strong>{eur(flows[hover])}</strong>
            </div>
            <div>
              Cumulat: <strong>{eur(cum[hover])}</strong>
            </div>
          </div>
        )}
        <div className="y-labels" aria-hidden="true">
          <span style={{ top: `${(y(hi) / H) * 100}%` }}>{eur(hi)}</span>
          {lo < 0 && hi > 0 && <span style={{ top: `${(y(0) / H) * 100}%` }}>0 EUR</span>}
          <span style={{ top: `${(y(lo) / H) * 100}%` }}>{eur(lo)}</span>
        </div>
        <div className="axis-labels" aria-hidden="true">
          <span>{label(0)}</span>
          <span>{label(N)}</span>
        </div>
      </div>
      <p className="sr-text">{summary}</p>
    </figure>
  );
}
