import { Badge, Notice } from '../components/ui';
import { statusLabel } from '../lib/labels';
import { useStore } from '../state/store';

export function Methodology() {
  const { dataset, cases } = useStore();
  const infl = statusLabel(dataset.inflation.status);
  const etfs = cases.filter((c) => c.effective.type === 'etf_historical_alternative');
  return (
    <>
      <div className="page-head">
        <h1>Metodologie</h1>
        <p className="lead">Cum se calculează fiecare indicator și ce limitări au datele.</p>
      </div>

      <section className="section">
        <h2>Starea datelor</h2>
        <div className="card">
          <ul className="plain status-list">
            <li>
              <Badge tone={infl.tone}>{infl.text}</Badge> Factori de inflație ({dataset.inflation.method}). {dataset.inflation.notes}
            </li>
            {etfs.map((e) =>
              e.effective.type === 'etf_historical_alternative' ? (
                <li key={e.original.id}>
                  <Badge tone={statusLabel(e.effective.priceStatus).tone}>{statusLabel(e.effective.priceStatus).text}</Badge> Prețuri {e.effective.ticker} pentru
                  cazul #{e.original.id}
                  {e.effective.entryPriceDate ? '' : ' (fără dată exactă a prețului de intrare)'}.
                </li>
              ) : null,
            )}
            <li>
              <Badge tone="warn">Estimare</Badge> Prețurile de vânzare ale apartamentelor sunt estimări, nu tranzacții.
            </li>
            <li>
              <Badge tone="info">Ipotetic</Badge> Randamentul acțiunilor (CAGR) este presupus, nu istoric.
            </li>
          </ul>
          <Notice tone="warn">
            Înainte de a considera datele „verificate”: verifică prețurile ETF (aceeași bază, fără split-uri neajustate) la un furnizor de încredere și
            indicele HICP la Eurostat. Nu există serie de prețuri an cu an; aplicația nu inventează observații.
          </Notice>
        </div>
      </section>

      <section className="section prose">
        <h2>Indicatori</h2>
        <h3>ROI (randament total)</h3>
        <p>
          ROI = profit / capital contribuit. Este un procent pe toată perioada, <strong>neanualizat</strong>. ROI împărțit la numărul de ani nu este
          randament anual.
        </p>
        <h3>CAGR</h3>
        <p>
          CAGR = (valoare finală / capital)^(12/N) − 1, pentru o singură investiție la t=0 fără fluxuri intermediare. Media aritmetică a
          randamentelor anuale nu este CAGR. Randamente negative sunt valide peste −100%.
        </p>
        <h3>IRR și XIRR</h3>
        <p>
          Pentru imobiliare, banii intră și ies lunar (chirie, costuri). IRR este rata lunară r pentru care Σ CFₘ / (1+r)^m = 0, anualizată ca
          (1+r)^12 − 1. Convenție: capitalul inițial la t=0, fluxurile la sfârșit de lună, vânzarea în luna N. Rădăcina se caută prin intervale cu
          schimbare de semn și bisecție; dacă nu există, IRR e „indisponibil”, iar dacă fluxurile își schimbă semnul de mai multe ori se afișează un
          avertisment.
        </p>
        <p>
          XIRR folosește date exacte și convenția ACT/365. Ziua 1 a lunii de start este o presupunere. XIRR diferă puțin de IRR-ul lunar și este
          etichetat separat; comparațiile folosesc modelul lunar.
        </p>
        <h3>Inflație</h3>
        <p>
          F este factorul cumulat al indicelui de prețuri pe perioadă. Inflația anualizată = F^(12/N) − 1. Fără serii lunare validate, aplicația
          folosește aproximarea uniformă Fₘ = F^(m/N).
        </p>
        <ul>
          <li>
            <strong>Profit real din fluxuri</strong> = Σ CFₘ / Fₘ: fiecare flux este exprimat în banii de la start.
          </li>
          <li>
            <strong>Putere de cumpărare a sumei finale</strong> = suma finală / F: cât valorează suma finală dacă e ținută cash. Diferența față de
            suma nominală este eroziune din inflație, nu pierdere din investiție.
          </li>
          <li>
            <strong>Randament real anualizat</strong> = (1 + nominal) / F^(12/N) − 1.
          </li>
          <li>
            Puterea de cumpărare a investițiilor cu date de start diferite nu se compară direct fără o bază comună; de aceea randamentul real agregat al
            strategiilor este „indisponibil”.
          </li>
          <li>Indicele folosit este cel al zonei euro, nu puterea de cumpărare în România (IPC + curs valutar).</li>
        </ul>
        <h3>Monedă, comisioane și taxe</h3>
        <p>
          Totul este în EUR. Un ETF cotat în EUR nu este acoperit valutar: expunerea la USD rămâne. ETF-ul cu acumulare are dividendele și
          cheltuielile (TER) incluse în preț; nu se adaugă dividende și nu se scade TER a doua oară. Comisioanele (la intrare) și taxele (la ieșire)
          sunt zero dacă nu le introduci: aceasta este o presupunere de model, nu consultanță fiscală.
        </p>
        <h3>Comparație corectă</h3>
        <ul>
          <li>Imobiliarul poate necesita mai mult capital decât alternativa (costuri ulterioare). Diferența este afișată explicit.</li>
          <li>Chiria încasată nu este reinvestită implicit; alternativele își reinvestesc integral câștigurile.</li>
          <li>Scenariul cu capital egalizat investește aceleași contribuții datate doar în alternative cu model de creștere (ipotetic). Pentru ETF ar fi nevoie de o serie completă de prețuri.</li>
          <li>Strategiile (ex. ambele apartamente) se adună; alternativele care se exclud reciproc nu se adună niciodată într-un portofoliu.</li>
        </ul>
      </section>
    </>
  );
}
