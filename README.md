# Randament investiții

Compară investiții imobiliare cu alternative ETF (S&P 500 cu acumulare) și cu portofolii de acțiuni ipotetice, pe aceeași fereastră de timp: randament nominal și real (ajustat cu inflația), fluxuri de numerar, cost de oportunitate.

Site static (React + TypeScript + Vite), fără backend, fără chei API, fără analytics. Interfață în română, sumele în EUR (ro-RO).

> **Site-ul include cele 6 cazuri reale** (`src/data/cases.json`), publice prin alegerea proprietarului. Oricine are linkul le poate vedea. Pagina nu face nicio cerere de rețea (Content-Security-Policy cu `connect-src 'none'`).

## Pagini

| Rută | Ce conține |
| --- | --- |
| `#/` | Panou: 6 carduri (tip, perioadă, capital, valoare finală, distribuții, profit, ROI, randament anualizat, randament real), filtre, agregate pe strategii |
| `#/comparatii` | 1/3/5 și 2/4/6 alăturate, comutare nominal/real, avertismente de capital diferit și chirie nereinvestită, scenariu cu capital egalizat, strategii 1+2 / 3+4 / 5+6 |
| `#/caz/:id` | Date de intrare editabile (original vs modificat, resetare), descompunere, randament din chirie, impactul inflației, fluxuri de numerar, formule, proveniența datelor |
| `#/scenarii` | Laborator: CAGR, preț de vânzare, chirie, vacanță, costuri datate, perioadă, inflație, reinvestirea chiriei; original vs scenariu |
| `#/metodologie` | ROI, CAGR, IRR/XIRR, inflație, monedă, comisioane și taxe, starea datelor |
| `#/date` | Import / export JSON, salvare locală opțională, ștergerea datelor |

## Rulare locală

```bash
npm install
npm run dev          # http://127.0.0.1:5173
npm test             # teste de calcul + valorile de referință din ACCEPTANCE.md (Vitest)
npm run typecheck
npm run build        # site static în ./dist
npm run preview      # servește ./dist pe http://127.0.0.1:4173
```

Teste în browser (Playwright, desktop + 390 px). Browserul e instalat pe D:, așa că setează calea înainte:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = 'D:\Apps\ms-playwright'
npx playwright install chromium   # o singură dată
npm run build; npm run test:e2e
```

> Windows / Git Bash: rulează Vitest dintr-o cale cu litera de unitate mare (`cd D:/ProjectsVSCode/InvestmentReturn`). Cu `/d/...` Vitest se încarcă de două ori și testele eșuează cu „Cannot read properties of undefined (reading 'config')”. În PowerShell funcționează normal.

## Datele

- **Datele incluse în site:** `src/data/cases.json`. Modifică acest fișier ca să schimbi cifrele pentru toată lumea (după push).
- Testele din `tests/golden.test.ts` verifică rezultatele față de ACCEPTANCE.md. Dacă schimbi cifrele, actualizează și valorile de referință.
- Modificările făcute pe site (pagina caz / Scenarii) rămân doar în browserul tău. **Date → Exportă** le salvează ca fișier JSON.
- **Date → Alege fișierul** încarcă local un alt set de cazuri (nu se trimite nicăieri). „Revino la datele incluse în site” anulează importul.
- `private-data/` (documentele originale de predare și arhiva) rămâne în `.gitignore`.

### Format JSON

```json
{
  "schemaVersion": 1,
  "currency": "EUR",
  "valuationDate": "AAAA-LL-ZZ",
  "inflation": { "method": "...", "status": "unverified_...|verified" },
  "cases": [
    { "id": 1, "type": "real_estate", "label": "...", "startDate": "AAAA-LL-ZZ", "months": 0, "initialCapital": 0,
      "purchasePrice": 0, "initialFitOut": 0, "monthlyRent": 0, "occupancy": 1, "additionalCosts": 0,
      "costTiming": "uniform_month_end_estimate", "saleEstimate": 0, "inflationFactor": 1, "taxes": 0, "fees": 0 },
    { "id": 3, "type": "etf_historical_alternative", "ticker": "...", "accumulating": true, "currencyHedged": false,
      "entryPrice": 0, "exitPrice": 0, "entryPriceDate": null, "exitPriceDate": null, "priceStatus": "...", "...": "câmpurile comune" },
    { "id": 5, "type": "stocks_hypothetical", "annualCagr": 0.2, "...": "câmpurile comune" }
  ],
  "comparisonGroups": [[1, 3, 5]],
  "strategyGroups": [[1], [3], [5]]
}
```

Exemplu complet: `src/data/cases.json`.

## Publicare pe GitHub Pages

1. Creează un repo pe GitHub și urcă folderul pe `main`.
2. În repo: **Settings → Pages → Source: GitHub Actions**.
3. Opțional, aprobare manuală la fiecare publicare: **Settings → Environments → github-pages → Required reviewers**.
4. `.github/workflows/deploy.yml` rulează typecheck, teste și build, apoi publică la `https://<user>.github.io/<repo>/`.

`base` este relativ (`./`) și rutele folosesc hash (`#/...`), deci nu trebuie configurat nimic pentru numele repo-ului.

## Presupuneri de model

- Model lunar: capitalul inițial la t=0, chiria și costurile la sfârșit de lună, vânzarea în luna N. Durata = luni / 12.
- Ziua 1 a lunii de start este o presupunere (afectează doar XIRR, etichetat separat).
- Costurile ulterioare fără date exacte sunt repartizate uniform (C/N pe lună).
- Ocuparea implicită este 100%. Taxele și comisioanele sunt zero dacă nu sunt introduse; comisioanele se plătesc la intrare, taxele la ieșire.
- Inflație uniformă Fₘ = F^(m/N) până există serii lunare validate (HICP Eurostat). Randamentul real agregat al strategiilor e „indisponibil”, pentru că factorii au baze diferite.
- ETF: unități fracționare, acumulare în preț (fără dividende adăugate, fără TER scăzut de două ori), fără conversie valutară.
- Reinvestirea chiriei (opțională) folosește o rată presupusă explicit; costurile se consideră plătite din chirie în acest mod.
- Scenariul cu capital egalizat e disponibil doar pentru alternativa ipotetică; pentru ETF ar fi nevoie de o serie completă de prețuri.
- Prețurile ETF și factorii de inflație **nu sunt verificați**. Verifică prețurile ETF (aceeași bursă și bază) și HICP înainte de a schimba `priceStatus` / `inflation.status` în `verified`.
