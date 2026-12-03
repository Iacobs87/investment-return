import { CaseEditor } from '../components/CaseEditor';
import { Badge, Notice, TypeBadge } from '../components/ui';
import { computeCase } from '../engine/compute';
import type { CaseResult } from '../engine/types';
import { eur, pct } from '../lib/format';
import { href } from '../lib/router';
import { useStore } from '../state/store';

type Pick = (r: CaseResult) => number | null;
const ROWS: { label: string; pick: Pick; kind: 'eur' | 'pct' }[] = [
  { label: 'Capital contribuit', pick: (r) => r.contributedCapital, kind: 'eur' },
  { label: 'Valoare finală activ', pick: (r) => r.endingAssetValue, kind: 'eur' },
  { label: 'Distribuții', pick: (r) => r.distributions, kind: 'eur' },
  { label: 'Valoare cumulată brută', pick: (r) => r.grossAccumulated, kind: 'eur' },
  { label: 'Profit', pick: (r) => r.profit, kind: 'eur' },
  { label: 'ROI total', pick: (r) => r.roi, kind: 'pct' },
  { label: 'Randament anualizat', pick: (r) => r.annualizedReturn, kind: 'pct' },
  { label: 'Inflație anualizată', pick: (r) => r.annualInflation, kind: 'pct' },
  { label: 'Randament real anualizat', pick: (r) => r.realAnnualizedReturn, kind: 'pct' },
  { label: 'Profit real din fluxuri', pick: (r) => r.realCashFlowProfit, kind: 'eur' },
  { label: 'Putere de cumpărare sumă finală', pick: (r) => r.cashHeldPurchasingPower, kind: 'eur' },
];

export function ScenarioLab({ id }: { id?: number }) {
  const { cases, dataset, get, resetAllEdits, edits } = useStore();
  const selected = get(id ?? cases[0]?.original.id ?? 0) ?? cases[0];
  if (!selected) return <Notice tone="error">Nu există cazuri.</Notice>;
  const original = computeCase(selected.original, dataset.inflation);
  const scenario = selected.result;
  const anyEdits = Object.values(edits).some((e) => e && Object.keys(e).length > 0);

  return (
    <>
      <div className="page-head">
        <h1>Laborator de scenarii</h1>
        <p className="lead">
          Modifică ipotezele și vezi imediat efectul. Modificările se aplică în toată aplicația (panou, comparații) până le resetezi.
        </p>
      </div>
      <div className="filters">
        <label>
          Caz
          <select value={selected.original.id} onChange={(e) => (window.location.hash = href({ name: 'scenarios', id: Number(e.target.value) }))}>
            {cases.map((c) => (
              <option key={c.original.id} value={c.original.id}>
                #{c.original.id} {c.effective.label}
                {c.edited ? ' (modificat)' : ''}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn btn-ghost" onClick={resetAllEdits} disabled={!anyEdits}>
          Resetează toate cazurile
        </button>
      </div>
      <div className="card-badges">
        <TypeBadge type={selected.effective.type} />
        {selected.edited && <Badge tone="edit">Modificat</Badge>}
      </div>
      {selected.effective.type === 'stocks_hypothetical' && (
        <Notice tone="info">Randamentul (CAGR) este ipotetic — implicit 20% din brief, nu o performanță istorică.</Notice>
      )}
      {selected.effective.type === 'etf_historical_alternative' && (
        <Notice tone="warn">Prețurile ETF sunt intrări neverificate. Schimbarea perioadei nu schimbă prețurile — ajustează-le manual.</Notice>
      )}
      <div className="detail-layout">
        <CaseEditor cs={selected} scenario />
        <section className="card" aria-live="polite">
          <h2>Original vs scenariu</h2>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Original vs scenariu">
            <table>
              <thead>
                <tr>
                  <th scope="col">Indicator</th>
                  <th scope="col">Original</th>
                  <th scope="col">Scenariu</th>
                  <th scope="col">Diferență</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => {
                  const a = row.pick(original);
                  const b = scenario ? row.pick(scenario) : null;
                  const fmt = (v: number | null) => (row.kind === 'eur' ? eur(v) : pct(v));
                  const d = a !== null && b !== null ? b - a : null;
                  return (
                    <tr key={row.label}>
                      <th scope="row">{row.label}</th>
                      <td>{fmt(a)}</td>
                      <td>{scenario ? fmt(b) : <span className="muted">invalid</span>}</td>
                      <td>
                        {d === null || Math.abs(d) < 1e-9 ? (
                          <span className="muted">—</span>
                        ) : (
                          <span className="delta">
                            {d > 0 ? '▲ +' : '▼ '}
                            {row.kind === 'eur' ? eur(d) : `${(d * 100).toLocaleString('ro-RO', { maximumFractionDigits: 2 })} pp`}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="footnote">
            Diferența de randament e în puncte procentuale (pp). Taxele și comisioanele sunt zero dacă nu le introduci (presupunere de model).
          </p>
        </section>
      </div>
    </>
  );
}
