import { CumulativeCashChart } from '../components/charts';
import { CaseEditor } from '../components/CaseEditor';
import { Badge, Metric, Notice, Signed, TypeBadge, Warnings } from '../components/ui';
import { flowDate, parseIsoDate } from '../engine/dates';
import type { CaseResult, InvestmentCase } from '../engine/types';
import { dateLabel, eur, monthLabel, num, pct, periodLabel, years } from '../lib/format';
import { statusLabel } from '../lib/labels';
import { href } from '../lib/router';
import { useStore } from '../state/store';

export function CaseDetail({ id }: { id: number }) {
  const { get, dataset } = useStore();
  const cs = get(id);
  if (!cs) return <Notice tone="error">Cazul #{id} nu există în setul de date curent.</Notice>;
  const c = cs.effective;
  const r = cs.result;

  return (
    <>
      <div className="page-head">
        <p>
          <a href={href({ name: 'dashboard' })}>← Panou</a>
        </p>
        <div className="card-badges">
          <TypeBadge type={c.type} />
          {cs.edited && <Badge tone="edit">Modificat față de original</Badge>}
        </div>
        <h1>
          #{c.id} {c.label}
        </h1>
        <p className="lead">
          {periodLabel(c.startDate, c.months)} · {c.months} luni ({years(c.months)}) · evaluare {dateLabel(dataset.valuationDate)}
        </p>
        <p>
          <a href={href({ name: 'scenarios', id: c.id })}>Deschide în laboratorul de scenarii →</a>
        </p>
      </div>

      <div className="detail-layout">
        <CaseEditor cs={cs} />
        <div>
          {r ? <Results c={c} r={r} /> : <Notice tone="error">Rezultatele nu pot fi calculate până nu corectezi datele invalide.</Notice>}
        </div>
      </div>

      {r && (
        <>
          <section className="section">
            <h2>Fluxuri de numerar</h2>
            <CumulativeCashChart flows={r.flows} startDate={c.startDate} />
            <Schedule c={c} r={r} />
          </section>
          <Formulas c={c} />
        </>
      )}
      <Provenance c={c} />
    </>
  );
}

function Results({ c, r }: { c: InvestmentCase; r: CaseResult }) {
  const b = r.breakdown;
  return (
    <>
      <section className="card">
        <h2>Rezultat nominal</h2>
        <dl className="metrics">
          <Metric label="Capital contribuit">{eur(r.contributedCapital)}</Metric>
          <Metric label={c.type === 'real_estate' ? 'Valoare finală (estimare vânzare)' : 'Valoare finală'}>{eur(r.endingAssetValue)}</Metric>
          <Metric label="Distribuții (chirie)">{eur(r.distributions)}</Metric>
          <Metric label="Valoare cumulată brută">{eur(r.grossAccumulated)}</Metric>
          {r.netTerminalCash !== null && (
            <Metric label="Numerar final net (costuri plătite din chirie)" sub="S + R − C">
              {eur(r.netTerminalCash)}
            </Metric>
          )}
          <Metric label="Profit">
            <Signed value={r.profit} />
          </Metric>
          <Metric label="ROI total (neanualizat)">{pct(r.roi)}</Metric>
          <Metric label={`Randament anualizat (${r.annualizedLabel})`} sub={c.type === 'real_estate' ? 'IRR lunar anualizat: (1+r)^12 − 1' : undefined}>
            {pct(r.annualizedReturn)}
          </Metric>
          <Metric label="XIRR (ACT/365, date exacte)" sub="Presupunere: ziua 1; diferă ușor de IRR lunar">
            {pct(r.xirr)}
          </Metric>
        </dl>
      </section>

      <section className="card">
        <h2>Impactul inflației</h2>
        <dl className="metrics">
          <Metric label="Factor cumulat F">{num(c.inflationFactor)}</Metric>
          <Metric label="Inflație anualizată" sub="F^(12/N) − 1">
            {pct(r.annualInflation)}
          </Metric>
          <Metric label="Randament real anualizat">{pct(r.realAnnualizedReturn)}</Metric>
          <Metric label="Profit real din fluxuri" sub="Σ CFₘ / Fₘ, în banii de la start">
            <Signed value={r.realCashFlowProfit} />
          </Metric>
          <Metric label="ROI real" sub="profit real / contribuții deflatate">
            {pct(r.realRoi)}
          </Metric>
          <Metric label="Putere de cumpărare a sumei finale (cash)" sub="valoare cumulată brută / F">
            {eur(r.cashHeldPurchasingPower)}
          </Metric>
          {r.netCashHeldPurchasingPower !== null && (
            <Metric label="Idem, pe numerarul net" sub="(S + R − C) / F">
              {eur(r.netCashHeldPurchasingPower)}
            </Metric>
          )}
          <Metric label="Eroziune din inflație" sub="nu este pierdere din investiție">
            {eur(r.inflationErosion)}
          </Metric>
        </dl>
        <p className="footnote">
          Profitul real din fluxuri și puterea de cumpărare a sumei finale sunt mărimi diferite: primul deflatează fiecare flux la data lui, a doua
          presupune că suma finală e ținută cash.
        </p>
      </section>

      <section className="card">
        <h2>Descompunere</h2>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Descompunere">
          <table>
            <tbody>
              <tr>
                <th scope="row">{c.type === 'real_estate' ? 'Preț de achiziție' : 'Investiție inițială'}</th>
                <td>{eur(b.initialInvestment)}</td>
              </tr>
              {c.type === 'real_estate' && (
                <>
                  <tr>
                    <th scope="row">Amenajare inițială</th>
                    <td>{eur(b.fitOut)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Costuri ulterioare</th>
                    <td>{eur(b.laterCosts)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Costuri suplimentare datate</th>
                    <td>{eur(b.extraCosts)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Chirie încasată</th>
                    <td>{eur(b.rentCollected)}</td>
                  </tr>
                  {b.reinvestmentGain !== 0 && (
                    <tr>
                      <th scope="row">Câștig din reinvestirea chiriei (rată presupusă)</th>
                      <td>
                        <Signed value={b.reinvestmentGain} />
                      </td>
                    </tr>
                  )}
                </>
              )}
              {c.type === 'stocks_hypothetical' && b.extraCosts > 0 && (
                <tr>
                  <th scope="row">Contribuții suplimentare</th>
                  <td>{eur(b.extraCosts)}</td>
                </tr>
              )}
              {b.etfUnits !== null && (
                <tr>
                  <th scope="row">Unități ETF (fracționare)</th>
                  <td>{num(b.etfUnits)}</td>
                </tr>
              )}
              <tr>
                <th scope="row">{c.type === 'real_estate' ? 'Apreciere (vânzare − achiziție − amenajare)' : 'Creștere de valoare'}</th>
                <td>
                  <Signed value={b.appreciation} />
                </td>
              </tr>
              <tr>
                <th scope="row">Comisioane / taxe</th>
                <td>
                  {eur(b.fees)} / {eur(b.taxes)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        {c.type === 'real_estate' && (
          <>
            <h3>Randament din chirie (brut)</h3>
            <dl className="metrics">
              <Metric label="La prețul de achiziție">{pct(b.grossYieldOnPurchase)}</Metric>
              <Metric label="La costul total (P + amenajare + costuri)">{pct(b.grossYieldOnTotalCost)}</Metric>
              <Metric label="La valoarea de vânzare estimată">{pct(b.grossYieldOnSale)}</Metric>
              <Metric label="Net de costuri recurente, la costul total" sub="fără taxe (neintroduse)">
                {pct(b.netYieldOnTotalCost)}
              </Metric>
            </dl>
          </>
        )}
        <Warnings codes={r.warnings} />
      </section>
    </>
  );
}

function Schedule({ c, r }: { c: InvestmentCase; r: CaseResult }) {
  const start = parseIsoDate(c.startDate);
  // Yearly totals of the monthly model (labelled by holding year).
  const yearsRows: { year: number; from: number; to: number; total: number }[] = [];
  for (let m = 0; m <= r.months; m++) {
    const y = m === 0 ? 0 : Math.ceil(m / 12);
    let row = yearsRows.find((x) => x.year === y);
    if (!row) yearsRows.push((row = { year: y, from: m, to: m, total: 0 }));
    row.to = m;
    row.total += r.flows[m] ?? 0;
  }
  const lbl = (m: number) => (start ? (m === 0 ? monthLabel(start) + ' (t=0)' : monthLabel(flowDate(start, m))) : `luna ${m}`);
  return (
    <>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Fluxuri pe ani de deținere">
        <table>
          <caption>Fluxuri nete pe ani de deținere (negativ = bani investiți)</caption>
          <thead>
            <tr>
              <th scope="col">An</th>
              <th scope="col">Luni</th>
              <th scope="col">Flux net</th>
            </tr>
          </thead>
          <tbody>
            {yearsRows.map((y) => (
              <tr key={y.year}>
                <th scope="row">{y.year === 0 ? 'Start' : y.year}</th>
                <td>{y.from === y.to ? lbl(y.from) : `${lbl(y.from)} – ${lbl(y.to)}`}</td>
                <td>{eur(y.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details>
        <summary>Tabel lunar complet ({r.months + 1} rânduri)</summary>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Fluxuri lunare">
          <table>
            <thead>
              <tr>
                <th scope="col">m</th>
                <th scope="col">Dată (sfârșit de lună)</th>
                <th scope="col">Flux</th>
                <th scope="col">Flux real (/Fₘ)</th>
              </tr>
            </thead>
            <tbody>
              {r.flows.map((f, m) => (
                <tr key={m}>
                  <td>{m}</td>
                  <td>{lbl(m)}</td>
                  <td>{eur(f, true)}</td>
                  <td>{eur(f / Math.pow(c.inflationFactor, m / r.months), true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

function Formulas({ c }: { c: InvestmentCase }) {
  return (
    <section className="section">
      <h2>Formule folosite</h2>
      <div className="card formulas">
        {c.type === 'real_estate' && (
          <ul>
            <li>P = preț + amenajare; C = costuri ulterioare; R = chirie × ocupare × N; S = vânzare estimată.</li>
            <li>Capital contribuit = P + C · Valoare cumulată brută = S + R · Profit = S + R − P − C · ROI = profit / (P + C).</li>
            <li>Fluxuri lunare: −P la t=0; (chirie − C/N) la fiecare sfârșit de lună; + S în luna N. IRR anual = (1 + IRR lunar)^12 − 1.</li>
            <li>IRR se calculează prin căutarea intervalelor cu schimbare de semn și bisecție; dacă nu există rădăcină, e „indisponibil”.</li>
          </ul>
        )}
        {c.type === 'etf_historical_alternative' && (
          <ul>
            <li>Unități = P / preț intrare (fracționare). Valoare finală = P × preț ieșire / preț intrare.</li>
            <li>ETF cu acumulare: dividendele și TER sunt deja în preț — nu se adaugă dividende și nu se scade TER a doua oară.</li>
            <li>CAGR = (final / P)^(12/N) − 1. Cotația în EUR nu înseamnă acoperire valutară.</li>
          </ul>
        )}
        {c.type === 'stocks_hypothetical' && (
          <ul>
            <li>Valoare finală = P × (1 + CAGR)^(N/12). Profit = final − P. ROI = final / P − 1.</li>
            <li>Randamentul este ipotetic și presupus, nu performanță istorică. Media aritmetică nu este CAGR.</li>
          </ul>
        )}
        <ul>
          <li>Inflație: Fₘ = F^(m/N) (aproximare uniformă). Inflație anuală = F^(12/N) − 1.</li>
          <li>Randament real anualizat = (1 + randament nominal) / F^(12/N) − 1 (echivalent cu IRR pe fluxuri deflatate în modelul uniform).</li>
          <li>Profit real din fluxuri = Σ CFₘ / Fₘ. ROI real = profit real / contribuții deflatate.</li>
        </ul>
      </div>
    </section>
  );
}

function Provenance({ c }: { c: InvestmentCase }) {
  const { dataset } = useStore();
  const infl = statusLabel(dataset.inflation.status);
  return (
    <section className="section">
      <h2>Proveniența datelor</h2>
      <div className="card">
        <dl className="metrics">
          <Metric label="Inflație">
            <Badge tone={infl.tone}>{infl.text}</Badge> <span className="muted">{dataset.inflation.method}</span>
          </Metric>
          {dataset.inflation.notes && <Metric label="Note inflație">{dataset.inflation.notes}</Metric>}
          {c.type === 'etf_historical_alternative' && (
            <>
              <Metric label="Instrument">
                {c.ticker}
                {c.isin ? ` · ${c.isin}` : ''} · {c.accumulating ? 'acumulare' : 'distribuire'} · {c.currencyHedged ? 'cu acoperire valutară' : 'fără acoperire valutară'}
              </Metric>
              <Metric label="Preț intrare">
                {eur(c.entryPrice, true)} · data: {dateLabel(c.entryPriceDate)}
              </Metric>
              <Metric label="Preț ieșire">
                {eur(c.exitPrice, true)} · data: {dateLabel(c.exitPriceDate)}
              </Metric>
              <Metric label="Stare prețuri">
                <Badge tone={statusLabel(c.priceStatus).tone}>{statusLabel(c.priceStatus).text}</Badge> <span className="muted">{c.priceStatus}</span>
              </Metric>
            </>
          )}
          {c.type === 'real_estate' && <Metric label="Valoare de vânzare">Estimare introdusă de utilizator, nu tranzacție realizată.</Metric>}
          {c.type === 'stocks_hypothetical' && <Metric label="Randament">Ipoteză, nu date de piață.</Metric>}
        </dl>
        {c.type === 'etf_historical_alternative' && (
          <p className="footnote">
            Nu există serie de prețuri an cu an: se folosesc doar prețurile de start și final. Verifică prețurile la un furnizor de încredere (aceeași
            bază, fără split-uri neajustate) înainte de a le considera verificate.
          </p>
        )}
      </div>
    </section>
  );
}
