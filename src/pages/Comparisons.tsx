import { useState } from 'react';
import { BarList, type BarItem } from '../components/charts';
import { Notice, Signed, TypeBadge } from '../components/ui';
import { aggregateStrategy, isValidStrategy, matchedAlternative } from '../engine/aggregate';
import type { CaseResult, InvestmentCase, RealEstateCase } from '../engine/types';
import { eur, pct, periodLabel } from '../lib/format';
import { typeSeries, typeShort } from '../lib/labels';
import { href } from '../lib/router';
import { useStore, type CaseState } from '../state/store';
import { StrategyTable } from './Dashboard';

function distributionTreatment(c: InvestmentCase): string {
  if (c.type === 'real_estate') return c.reinvestRent ? `Chirie netă reinvestită la ${pct(c.reinvestmentRate ?? 0)} (presupus)` : 'Chirie încasată, nereinvestită';
  if (c.type === 'etf_historical_alternative') return c.accumulating ? 'Dividende reinvestite în preț (acumulare)' : 'Distribuire — neacceptat în model';
  return 'Capitalizare ipotetică (CAGR)';
}

export function Comparisons() {
  const { cases, dataset } = useStore();
  const [real, setReal] = useState(false);
  const [matched, setMatched] = useState(false);

  return (
    <>
      <div className="page-head">
        <h1>Comparații</h1>
        <p className="lead">Aceeași fereastră de investiție, alternative care se exclud reciproc. Comută între valori nominale și reale.</p>
      </div>
      <div className="filters" role="group" aria-label="Opțiuni comparație">
        <div className="segmented" role="radiogroup" aria-label="Valori">
          <button type="button" role="radio" aria-checked={!real} className={!real ? 'on' : ''} onClick={() => setReal(false)}>
            Nominal
          </button>
          <button type="button" role="radio" aria-checked={real} className={real ? 'on' : ''} onClick={() => setReal(true)}>
            Real (ajustat cu inflația)
          </button>
        </div>
        <label className="check">
          <input type="checkbox" checked={matched} onChange={(e) => setMatched(e.target.checked)} />
          Scenariu cu capital egalizat
        </label>
      </div>
      <Legend />

      {dataset.comparisonGroups.map((ids) => (
        <ComparisonGroup key={ids.join('-')} members={cases.filter((c) => ids.includes(c.original.id))} real={real} matched={matched} />
      ))}

      <StrategyBars />
      <StrategyTable />
    </>
  );
}

function Legend() {
  return (
    <ul className="legend" aria-label="Legendă clase de active">
      {(['real_estate', 'etf_historical_alternative', 'stocks_hypothetical'] as const).map((t) => (
        <li key={t}>
          <span className={`swatch s${typeSeries[t]}`} aria-hidden="true" /> {typeShort[t]}
        </li>
      ))}
    </ul>
  );
}

function ComparisonGroup({ members, real, matched }: { members: CaseState[]; real: boolean; matched: boolean }) {
  const { dataset } = useStore();
  const re = members.find((m) => m.effective.type === 'real_estate')?.effective as RealEstateCase | undefined;
  const reRes = members.find((m) => m.effective.type === 'real_estate')?.result ?? null;
  const ok = members.every((m) => m.result);
  const title = members.map((m) => `#${m.original.id}`).join(' / ');
  const first = members[0]?.effective;

  const notices: string[] = [];
  if (re && reRes) {
    for (const m of members) {
      if (m === members.find((x) => x.effective.type === 'real_estate') || !m.result) continue;
      const diff = reRes.contributedCapital - m.result.contributedCapital;
      if (Math.abs(diff) >= 0.5)
        notices.push(
          `Capital diferit: imobiliarul #${re.id} a necesitat ${eur(reRes.contributedCapital)}, alternativa #${m.original.id} pornește cu ${eur(m.result.contributedCapital)} (diferență ${eur(diff)}).`,
        );
      if (m.effective.months !== re.months) notices.push(`Perioade diferite: #${re.id} are ${re.months} luni, #${m.original.id} are ${m.effective.months} luni.`);
    }
    if (!re.reinvestRent && reRes.distributions > 0)
      notices.push(`Chiria de ${eur(reRes.distributions)} a fost încasată, nu reinvestită; alternativele își reinvestesc integral câștigurile.`);
  }

  const items = (pick: (r: CaseResult) => number | null): BarItem[] =>
    members.map((m) => ({ key: String(m.original.id), label: `#${m.original.id} ${m.effective.label}`, value: m.result ? pick(m.result) : null, series: typeSeries[m.effective.type] }));

  const matchedRows =
    matched && re
      ? members
          .filter((m) => m.effective.type !== 'real_estate')
          .map((m) => ({ cs: m, res: matchedAlternative(re, m.effective, dataset.inflation) }))
      : [];

  return (
    <section className="section" aria-labelledby={`cmp-${title}`}>
      <h2 id={`cmp-${title}`}>
        Cazurile {title} {first && <span className="muted">· {periodLabel(first.startDate, first.months)}</span>}
      </h2>
      {notices.length > 0 && (
        <Notice tone="warn" title="Comparație imperfectă:">
          <ul className="plain">
            {notices.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Notice>
      )}
      {!ok && <Notice tone="error">Un caz din grup are date invalide. Corectează-l în pagina de detaliu.</Notice>}

      <div className="grid two">
        {real ? (
          <>
            <BarList title="Putere de cumpărare a sumei finale" caption="valoare cumulată / F, în banii de la start" items={items((r) => r.cashHeldPurchasingPower)} format={(v) => eur(v)} />
            <BarList title="Randament real anualizat" items={items((r) => r.realAnnualizedReturn)} format={(v) => pct(v)} />
          </>
        ) : (
          <>
            <BarList title="Valoare cumulată brută" caption="valoare finală + distribuții" items={items((r) => r.grossAccumulated)} format={(v) => eur(v)} />
            <BarList title="Randament anualizat nominal" caption="IRR (imobiliar) / CAGR" items={items((r) => r.annualizedReturn)} format={(v) => pct(v)} />
          </>
        )}
      </div>

      <div className="table-scroll" tabIndex={0} role="region" aria-label={`Tabel comparație ${title}`}>
        <table className="compare">
          <thead>
            <tr>
              <th scope="col">Indicator</th>
              {members.map((m) => (
                <th scope="col" key={m.original.id}>
                  <a href={href({ name: 'case', id: m.original.id })}>
                    #{m.original.id} {m.effective.label}
                  </a>
                  <div>
                    <TypeBadge type={m.effective.type} />
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <Row label="Capital contribuit" members={members} cell={(r) => eur(r.contributedCapital)} />
            <tr>
              <th scope="row">Tratarea distribuțiilor</th>
              {members.map((m) => (
                <td key={m.original.id}>{distributionTreatment(m.effective)}</td>
              ))}
            </tr>
            {!real ? (
              <>
                <Row label="Valoare finală activ" members={members} cell={(r, c) => `${eur(r.endingAssetValue)}${c.type === 'real_estate' ? ' (estimare)' : ''}`} />
                <Row label="Distribuții încasate" members={members} cell={(r) => eur(r.distributions)} />
                <Row label="Valoare cumulată brută" members={members} cell={(r) => eur(r.grossAccumulated)} />
                <Row label="Profit" members={members} cell={(r) => <Signed value={r.profit} />} />
                <Row label="ROI (total)" members={members} cell={(r) => pct(r.roi)} />
                <Row label="Randament anualizat" members={members} cell={(r) => `${pct(r.annualizedReturn)} (${r.annualizedLabel})`} />
              </>
            ) : (
              <>
                <Row label="Inflație anualizată (model uniform)" members={members} cell={(r) => pct(r.annualInflation)} />
                <Row label="Profit real din fluxuri (Σ CF/Fₘ)" members={members} cell={(r) => <Signed value={r.realCashFlowProfit} />} />
                <Row label="ROI real" members={members} cell={(r) => pct(r.realRoi)} />
                <Row label="Putere de cumpărare sumă finală (cash)" members={members} cell={(r) => eur(r.cashHeldPurchasingPower)} />
                <Row label="Eroziune din inflație (nu e pierdere)" members={members} cell={(r) => eur(r.inflationErosion)} />
                <Row label="Randament real anualizat" members={members} cell={(r) => pct(r.realAnnualizedReturn)} />
              </>
            )}
          </tbody>
        </table>
      </div>

      {matched && (
        <div className="matched">
          <h3>Capital egalizat</h3>
          <p className="muted">
            Alternativa primește aceleași contribuții datate ca imobiliarul (amenajare la t=0, costuri ulterioare la sfârșit de lună). Chiria rămâne
            nereinvestită.
          </p>
          <ul className="plain">
            {matchedRows.map(({ cs, res }) => (
              <li key={cs.original.id}>
                <strong>
                  #{cs.original.id} {cs.effective.label}:
                </strong>{' '}
                {res.available ? (
                  <>
                    capital {eur(res.result.contributedCapital)}, valoare finală {eur(res.result.grossAccumulated)}, profit <Signed value={res.result.profit} />,{' '}
                    {real ? <>real anualizat {pct(res.result.realAnnualizedReturn)}</> : <>IRR {pct(res.result.annualizedReturn)}</>} (ipotetic)
                  </>
                ) : (
                  <span className="muted">
                    indisponibil — {res.reason === 'no_price_series' ? 'lipsește o serie completă și validată de prețuri ETF pentru contribuțiile intermediare.' : 'nu se aplică.'}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Row({ label, members, cell }: { label: string; members: CaseState[]; cell: (r: CaseResult, c: InvestmentCase) => React.ReactNode }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      {members.map((m) => (
        <td key={m.original.id}>{m.result ? cell(m.result, m.effective) : <span className="muted">invalid</span>}</td>
      ))}
    </tr>
  );
}

function StrategyBars() {
  const { cases, dataset } = useStore();
  const items: BarItem[] = [];
  for (const ids of dataset.strategyGroups) {
    const members = cases.filter((c) => ids.includes(c.original.id));
    const results = members.map((m) => m.result).filter((r): r is CaseResult => r !== null);
    const type = members[0]?.effective.type;
    if (!type || !isValidStrategy(members.map((m) => m.effective)) || results.length !== members.length) continue;
    const agg = aggregateStrategy(members.map((m) => m.effective), results);
    items.push({ key: ids.join('+'), label: `${ids.map((i) => `#${i}`).join(' + ')} ${typeShort[type]}`, value: agg.profit, series: typeSeries[type], note: `ROI ${pct(agg.roi)}` });
  }
  return (
    <section className="section">
      <h2>Strategii: profit nominal agregat</h2>
      <BarList title="Profit nominal pe strategie" caption="sumă a investițiilor independente din fiecare strategie" items={items} format={(v) => eur(v)} />
    </section>
  );
}
