import type { CaseState } from '../state/store';
import { eur, pct, periodLabel, years } from '../lib/format';
import { href } from '../lib/router';
import { Badge, Metric, Signed, TypeBadge } from './ui';

export function CaseCard({ cs, real }: { cs: CaseState; real: boolean }) {
  const c = cs.effective;
  const r = cs.result;
  return (
    <article className="card case-card" aria-labelledby={`case-${c.id}-title`}>
      <header>
        <div className="card-badges">
          <TypeBadge type={c.type} />
          {cs.edited && <Badge tone="edit">Modificat</Badge>}
        </div>
        <h3 id={`case-${c.id}-title`}>
          <span className="case-num">#{c.id}</span> {c.label}
        </h3>
        <p className="muted">
          {periodLabel(c.startDate, c.months)} · {c.months} luni ({years(c.months)})
        </p>
      </header>
      {!r ? (
        <p className="field-error" role="alert">
          Date invalide: {cs.errors.map((e) => `${e.path} ${e.message}`).join('; ')}
        </p>
      ) : (
        <dl className="metrics">
          <Metric label="Capital contribuit">{eur(r.contributedCapital)}</Metric>
          <Metric
            label={c.type === 'real_estate' ? 'Valoare finală (estimare vânzare)' : c.type === 'stocks_hypothetical' ? 'Valoare finală (simulată)' : 'Valoare finală ETF'}
          >
            {eur(r.endingAssetValue)}
          </Metric>
          <Metric label="Distribuții (chirie încasată)">{c.type === 'real_estate' ? eur(r.distributions) : <span className="muted">— (acumulare)</span>}</Metric>
          <Metric label="Valoare cumulată brută">{eur(r.grossAccumulated)}</Metric>
          <Metric label="Profit">
            <Signed value={r.profit} />
          </Metric>
          <Metric label="ROI (total, neanualizat)">
            <Signed value={r.roi} kind="pct" />
          </Metric>
          <Metric label={`Randament anualizat (${r.annualizedLabel})`}>{pct(r.annualizedReturn)}</Metric>
          <Metric label="Randament real anualizat">
            <span className={real ? 'emph' : ''}>{pct(r.realAnnualizedReturn)}</span>
          </Metric>
        </dl>
      )}
      <footer>
        <a href={href({ name: 'case', id: c.id })}>Detalii și editare →</a>
      </footer>
    </article>
  );
}
