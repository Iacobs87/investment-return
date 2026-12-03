import { useMemo, useState } from 'react';
import { CaseCard } from '../components/CaseCard';
import { Notice } from '../components/ui';
import { aggregateStrategy, isValidStrategy } from '../engine/aggregate';
import type { CaseResult, CaseType } from '../engine/types';
import { eur, pct, periodLabel } from '../lib/format';
import { typeShort } from '../lib/labels';
import { useStore } from '../state/store';
import { Signed } from '../components/ui';

export function Dashboard() {
  const { cases, dataset } = useStore();
  const [period, setPeriod] = useState('all');
  const [kind, setKind] = useState<'all' | CaseType>('all');
  const [real, setReal] = useState(false);

  const periods = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of cases) m.set(`${c.effective.startDate}|${c.effective.months}`, periodLabel(c.effective.startDate, c.effective.months));
    return [...m.entries()];
  }, [cases]);

  const shown = cases.filter(
    (c) => (period === 'all' || `${c.effective.startDate}|${c.effective.months}` === period) && (kind === 'all' || c.effective.type === kind),
  );

  return (
    <>
      <div className="page-head">
        <h1>Panou</h1>
        <p className="lead">
          Șase cazuri: investiții imobiliare reale, alternative ETF istorice (cu date neverificate) și scenarii ipotetice. Data evaluării:{' '}
          {dataset.valuationDate}.
        </p>
      </div>

      <div className="filters" role="group" aria-label="Filtre">
        <label>
          Perioadă
          <select value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="all">Toate</option>
            {periods.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label>
          Clasă de active
          <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            <option value="all">Toate</option>
            {(Object.keys(typeShort) as CaseType[]).map((t) => (
              <option key={t} value={t}>
                {typeShort[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={real} onChange={(e) => setReal(e.target.checked)} />
          Evidențiază randamentul real
        </label>
      </div>

      <div className="grid cards">
        {shown.map((c) => (
          <CaseCard key={c.original.id} cs={c} real={real} />
        ))}
        {shown.length === 0 && <p className="muted">Niciun caz pentru filtrele alese.</p>}
      </div>

      <Notice tone="info">
        Pentru imobiliare, valoarea finală este o <strong>estimare de vânzare</strong>, nu o vânzare realizată. ROI este total (neanualizat); randamentul
        anualizat este IRR pe fluxuri lunare (imobiliare) sau CAGR (ETF/acțiuni).
      </Notice>

      <StrategyTable />
    </>
  );
}

export function StrategyTable() {
  const { cases, dataset } = useStore();
  const rows = dataset.strategyGroups.map((ids) => {
    const members = cases.filter((c) => ids.includes(c.original.id));
    const results = members.map((m) => m.result).filter((r): r is CaseResult => r !== null);
    const valid = isValidStrategy(members.map((m) => m.effective)) && results.length === members.length;
    const agg = valid ? aggregateStrategy(members.map((m) => m.effective), results) : null;
    const type = members[0]?.effective.type;
    return { ids, agg, valid, type };
  });

  return (
    <section className="section" aria-labelledby="strategies-title">
      <h2 id="strategies-title">Strategii (agregate)</h2>
      <p className="muted">
        Fiecare strategie adună investiții independente de același tip. Strategiile sunt <strong>alternative care se exclud reciproc</strong> — nu se
        adună într-un singur portofoliu.
      </p>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Tabel strategii">
        <table>
          <thead>
            <tr>
              <th scope="col">Strategie</th>
              <th scope="col">Capital contribuit</th>
              <th scope="col">Valoare cumulată brută</th>
              <th scope="col">Profit</th>
              <th scope="col">ROI agregat (neanualizat)</th>
              <th scope="col">XIRR agregat (ACT/365)</th>
              <th scope="col">Randament real agregat</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ ids, agg, valid, type }) => (
              <tr key={ids.join('+')}>
                <th scope="row">
                  {ids.map((i) => `#${i}`).join(' + ')} {type && <span className="muted">({typeShort[type]})</span>}
                </th>
                {agg ? (
                  <>
                    <td>{eur(agg.contributedCapital)}</td>
                    <td>{eur(agg.grossAccumulated)}</td>
                    <td>
                      <Signed value={agg.profit} />
                    </td>
                    <td>{pct(agg.roi)}</td>
                    <td>{pct(agg.xirr)}</td>
                    <td className="muted">indisponibil¹</td>
                  </>
                ) : (
                  <td colSpan={6} className="muted">
                    {valid ? 'Date invalide într-unul dintre cazuri.' : 'Grup invalid: amestecă tipuri de investiții (nu se pot aduna).'}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="footnote">
        XIRR agregat folosește fluxurile datate ale tuturor cazurilor din strategie (presupunere: ziua 1 a lunii de start, fluxuri la sfârșit de
        lună). ¹ Randamentul real agregat necesită o bază comună a indicelui de prețuri și serii lunare validate; factorii furnizați au baze diferite.
      </p>
    </section>
  );
}
