import { useEffect, useId, useState, type ReactNode } from 'react';
import type { CaseType, WarningCode } from '../engine/types';
import { pct, eur, signWord } from '../lib/format';
import { typeLabel, typeSeries, warningText } from '../lib/labels';

export function TypeBadge({ type }: { type: CaseType }) {
  return (
    <span className={`badge badge-type s${typeSeries[type]}`}>
      <span className="swatch" aria-hidden="true" />
      {typeLabel[type]}
    </span>
  );
}

export function Badge({ tone, children }: { tone: 'ok' | 'warn' | 'demo' | 'info' | 'edit'; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function Notice({ tone = 'warn', title, children }: { tone?: 'warn' | 'info' | 'demo' | 'error'; title?: string; children: ReactNode }) {
  const icon = tone === 'error' ? '⛔' : tone === 'warn' ? '⚠' : tone === 'demo' ? '◆' : 'ℹ';
  return (
    <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : 'note'}>
      <span className="notice-icon" aria-hidden="true">{icon}</span>
      <div>
        {title && <strong>{title} </strong>}
        {children}
      </div>
    </div>
  );
}

export function Warnings({ codes, skip = [] }: { codes: WarningCode[]; skip?: WarningCode[] }) {
  const shown = codes.filter((c) => !skip.includes(c));
  if (!shown.length) return null;
  return (
    <ul className="warnings">
      {shown.map((c) => (
        <li key={c}>
          <span aria-hidden="true">⚠</span> {warningText[c]}
        </li>
      ))}
    </ul>
  );
}

/** Money value with a gain/loss word, so meaning never depends on color alone. */
export function Signed({ value, kind = 'eur' }: { value: number | null; kind?: 'eur' | 'pct' }) {
  if (value === null || !Number.isFinite(value)) return <span className="muted">indisponibil</span>;
  const w = signWord(value);
  const cls = w === 'câștig' ? 'gain' : w === 'pierdere' ? 'loss' : '';
  return (
    <span className={cls}>
      {kind === 'eur' ? eur(value) : pct(value)}
      {w !== 'zero' && <span className="sign-word"> ({w === 'câștig' ? '▲ câștig' : '▼ pierdere'})</span>}
    </span>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  original?: number;
  unit?: '€' | '%' | 'luni' | '×' | '';
  /** Display as percent (value 0.2 shows 20). */
  percent?: boolean;
  min?: number;
  max?: number;
  step?: number;
  hint?: ReactNode;
  integer?: boolean;
}

function toDisplay(v: number, percent?: boolean) {
  if (!Number.isFinite(v)) return '';
  return String(percent ? Math.round(v * 100 * 1e8) / 1e8 : v);
}

export function NumberField({ label, value, onChange, original, unit = '', percent, min, max, step, hint, integer }: NumberFieldProps) {
  const id = useId();
  const [text, setText] = useState(toDisplay(value, percent));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const parsed = Number(text.replace(',', '.'));
    const asValue = percent ? parsed / 100 : parsed;
    if (!(Number.isFinite(parsed) && Math.abs(asValue - value) < 1e-12)) {
      setText(toDisplay(value, percent));
      setError(null);
    }
  }, [value, percent]);

  const commit = (raw: string) => {
    setText(raw);
    const trimmed = raw.trim().replace(',', '.');
    const n = Number(trimmed);
    if (trimmed === '' || !Number.isFinite(n)) return setError('Introdu un număr valid.');
    if (integer && !Number.isInteger(n)) return setError('Introdu un număr întreg.');
    const v = percent ? n / 100 : n;
    if (min !== undefined && v < min) return setError(`Minim ${percent ? min * 100 : min}${unit === '%' ? '%' : ''}.`);
    if (max !== undefined && v > max) return setError(`Maxim ${percent ? max * 100 : max}${unit === '%' ? '%' : ''}.`);
    setError(null);
    onChange(v);
  };

  const changed = original !== undefined && Math.abs(original - value) > 1e-12;
  return (
    <div className={`field${changed ? ' field-changed' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="field-input">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          value={text}
          step={step}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint`}
          onChange={(e) => commit(e.target.value)}
        />
        {unit && <span className="unit">{unit}</span>}
      </div>
      <div id={`${id}-hint`} className="field-hint">
        {error && <span className="field-error">{error} </span>}
        {changed && (
          <span>
            Original: {percent ? pct(original) : unit === '€' ? eur(original, true) : original}{' '}
          </span>
        )}
        {hint}
      </div>
    </div>
  );
}

export function Metric({ label, children, sub }: { label: ReactNode; children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="metric">
      <dt>{label}</dt>
      <dd>
        {children}
        {sub && <small>{sub}</small>}
      </dd>
    </div>
  );
}
