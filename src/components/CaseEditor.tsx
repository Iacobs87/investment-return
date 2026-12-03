// Editable inputs for one case. Every change recalculates immediately via the store.
import { useState } from 'react';
import { MAX_MONTHS } from '../engine/validate';
import type { DatedAmount, InvestmentCase, RealEstateCase } from '../engine/types';
import { useStore, type CaseState } from '../state/store';
import { eur, pct } from '../lib/format';
import { NumberField } from './ui';

export function CaseEditor({ cs, scenario = false }: { cs: CaseState; scenario?: boolean }) {
  const { setEdit, resetCase } = useStore();
  const c = cs.effective;
  const o = cs.original;
  const set = (patch: Partial<InvestmentCase>) => setEdit(c.id, patch);
  const annualInfl = Math.pow(c.inflationFactor, 12 / c.months) - 1;
  const origAnnualInfl = Math.pow(o.inflationFactor, 12 / o.months) - 1;

  return (
    <section className="editor" aria-label={`Date de intrare pentru cazul ${c.id}`}>
      <div className="editor-head">
        <h3>{scenario ? 'Ipoteze scenariu' : 'Date de intrare'}</h3>
        <button type="button" className="btn btn-ghost" onClick={() => resetCase(c.id)} disabled={!cs.edited}>
          Resetează cazul
        </button>
      </div>
      <div className="fields">
        {c.type === 'real_estate' && o.type === 'real_estate' && (
          <>
            {!scenario && (
              <>
                <NumberField
                  label="Preț de achiziție"
                  unit="€"
                  min={0}
                  value={c.purchasePrice}
                  original={o.purchasePrice}
                  onChange={(v) => set({ purchasePrice: v, initialCapital: v + c.initialFitOut } as Partial<RealEstateCase>)}
                />
                <NumberField
                  label="Amenajare inițială"
                  unit="€"
                  min={0}
                  value={c.initialFitOut}
                  original={o.initialFitOut}
                  onChange={(v) => set({ initialFitOut: v, initialCapital: c.purchasePrice + v } as Partial<RealEstateCase>)}
                />
              </>
            )}
            <NumberField label="Chirie lunară" unit="€" min={0} value={c.monthlyRent} original={o.monthlyRent} onChange={(v) => set({ monthlyRent: v })} />
            <NumberField
              label="Grad de neocupare (vacanță)"
              unit="%"
              percent
              min={0}
              max={1}
              value={1 - c.occupancy}
              original={1 - o.occupancy}
              onChange={(v) => set({ occupancy: 1 - v })}
              hint={<span>Ocupare: {pct(c.occupancy)}</span>}
            />
            <NumberField
              label="Costuri ulterioare (total)"
              unit="€"
              min={0}
              value={c.additionalCosts}
              original={o.additionalCosts}
              onChange={(v) => set({ additionalCosts: v })}
              hint="Repartizate uniform la sfârșit de lună (datele exacte nu sunt cunoscute)."
            />
            <NumberField
              label="Preț de vânzare estimat"
              unit="€"
              min={0}
              value={c.saleEstimate}
              original={o.saleEstimate}
              onChange={(v) => set({ saleEstimate: v })}
              hint="Estimare, nu vânzare realizată."
            />
          </>
        )}
        {c.type === 'etf_historical_alternative' && o.type === 'etf_historical_alternative' && (
          <>
            <NumberField label="Capital investit" unit="€" min={0} value={c.initialCapital} original={o.initialCapital} onChange={(v) => set({ initialCapital: v })} />
            <NumberField label={`Preț intrare ${c.ticker}`} unit="€" min={0.0001} value={c.entryPrice} original={o.entryPrice} onChange={(v) => set({ entryPrice: v })} />
            <NumberField label={`Preț ieșire ${c.ticker}`} unit="€" min={0} value={c.exitPrice} original={o.exitPrice} onChange={(v) => set({ exitPrice: v })} />
          </>
        )}
        {c.type === 'stocks_hypothetical' && o.type === 'stocks_hypothetical' && (
          <>
            <NumberField label="Capital investit" unit="€" min={0} value={c.initialCapital} original={o.initialCapital} onChange={(v) => set({ initialCapital: v })} />
            <NumberField
              label="CAGR presupus (anual)"
              unit="%"
              percent
              min={-0.9999}
              value={c.annualCagr}
              original={o.annualCagr}
              onChange={(v) => set({ annualCagr: v })}
              hint="Ipotetic. Valori negative permise peste −100%."
            />
          </>
        )}
        <NumberField
          label="Perioadă de deținere"
          unit="luni"
          integer
          min={1}
          max={MAX_MONTHS}
          value={c.months}
          original={o.months}
          onChange={(v) => set({ months: v })}
          hint={c.type === 'etf_historical_alternative' ? 'Atenție: prețurile ETF nu se ajustează automat la altă perioadă.' : `${(c.months / 12).toLocaleString('ro-RO', { maximumFractionDigits: 2 })} ani`}
        />
        {scenario ? (
          <NumberField
            label="Inflație anuală presupusă"
            unit="%"
            percent
            min={-0.5}
            value={annualInfl}
            original={origAnnualInfl}
            onChange={(v) => set({ inflationFactor: Math.pow(1 + v, c.months / 12) })}
            hint={<span>Factor cumulat F = {c.inflationFactor.toLocaleString('ro-RO', { maximumFractionDigits: 4 })}</span>}
          />
        ) : (
          <NumberField
            label="Factor cumulat de inflație F"
            unit="×"
            min={0.0001}
            value={c.inflationFactor}
            original={o.inflationFactor}
            onChange={(v) => set({ inflationFactor: v })}
            hint={<span>≈ {pct(annualInfl)} pe an (model uniform)</span>}
          />
        )}
        <NumberField label="Comisioane la intrare" unit="€" min={0} value={c.fees} original={o.fees} onChange={(v) => set({ fees: v })} hint="0 = presupunere de model." />
        <NumberField label="Taxe la ieșire" unit="€" min={0} value={c.taxes} original={o.taxes} onChange={(v) => set({ taxes: v })} hint="0 = presupunere de model, nu consultanță fiscală." />
      </div>

      {c.type === 'real_estate' && (
        <>
          <ExtraCosts months={c.months} items={c.extraCosts ?? []} onChange={(extraCosts) => set({ extraCosts } as Partial<RealEstateCase>)} />
          <fieldset className="reinvest">
            <legend>Reinvestirea chiriei (opțional)</legend>
            <label className="check">
              <input type="checkbox" checked={!!c.reinvestRent} onChange={(e) => set({ reinvestRent: e.target.checked, reinvestmentRate: c.reinvestmentRate ?? 0 } as Partial<RealEstateCase>)} />
              Reinvestesc chiria netă (după costuri) până la vânzare
            </label>
            {c.reinvestRent && (
              <NumberField
                label="Rată de reinvestire presupusă (anual)"
                unit="%"
                percent
                min={-0.9999}
                value={c.reinvestmentRate ?? 0}
                onChange={(v) => set({ reinvestmentRate: v } as Partial<RealEstateCase>)}
                hint="Rată presupusă explicit — nu randamentul istoric al unui ETF (nu există serie completă de prețuri)."
              />
            )}
          </fieldset>
        </>
      )}
      {cs.errors.length > 0 && (
        <ul className="errors" role="alert">
          {cs.errors.map((e) => (
            <li key={e.path + e.message}>
              {e.path}: {e.message}
            </li>
          ))}
        </ul>
      )}
      {cs.warnings.length > 0 && (
        <ul className="warnings">
          {cs.warnings.map((e) => (
            <li key={e.path + e.message}>
              <span aria-hidden="true">⚠</span> {e.message}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ExtraCosts({ months, items, onChange }: { months: number; items: DatedAmount[]; onChange: (x: DatedAmount[]) => void }) {
  const [month, setMonth] = useState('12');
  const [amount, setAmount] = useState('1000');
  const [label, setLabel] = useState('');
  const m = Number(month);
  const a = Number(amount.replace(',', '.'));
  const valid = Number.isInteger(m) && m >= 1 && m <= months && Number.isFinite(a) && a >= 0;
  return (
    <fieldset className="extra-costs">
      <legend>Costuri suplimentare datate</legend>
      {items.length > 0 ? (
        <ul>
          {items.map((it, i) => (
            <li key={i}>
              Luna {it.month}: {eur(it.amount)} {it.label && <span className="muted">({it.label})</span>}{' '}
              <button type="button" className="btn btn-link" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Șterge costul din luna ${it.month}`}>
                Șterge
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Niciun cost suplimentar.</p>
      )}
      <div className="inline-form">
        <label>
          Luna (1–{months})
          <input type="number" min={1} max={months} value={month} onChange={(e) => setMonth(e.target.value)} />
        </label>
        <label>
          Sumă €
          <input type="text" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label>
          Descriere
          <input type="text" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="ex. reparație" />
        </label>
        <button type="button" className="btn" disabled={!valid} onClick={() => onChange([...items, { month: m, amount: a, ...(label ? { label } : {}) }])}>
          Adaugă cost
        </button>
      </div>
    </fieldset>
  );
}
