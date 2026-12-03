import { useEffect } from 'react';
import { href, useRoute, type Route } from './lib/router';
import { useStore, type Theme } from './state/store';
import { Dashboard } from './pages/Dashboard';
import { Comparisons } from './pages/Comparisons';
import { CaseDetail } from './pages/CaseDetail';
import { ScenarioLab } from './pages/ScenarioLab';
import { Methodology } from './pages/Methodology';
import { DataPage } from './pages/DataPage';

const NAV: { route: Route; label: string; match: Route['name'][] }[] = [
  { route: { name: 'dashboard' }, label: 'Panou', match: ['dashboard', 'case'] },
  { route: { name: 'comparisons' }, label: 'Comparații', match: ['comparisons'] },
  { route: { name: 'scenarios' }, label: 'Scenarii', match: ['scenarios'] },
  { route: { name: 'methodology' }, label: 'Metodologie', match: ['methodology'] },
  { route: { name: 'data' }, label: 'Date', match: ['data'] },
];

const TITLES: Record<Route['name'], string> = {
  dashboard: 'Panou',
  comparisons: 'Comparații',
  case: 'Detaliu caz',
  scenarios: 'Scenarii',
  methodology: 'Metodologie',
  data: 'Date',
};

export function App() {
  const route = useRoute();
  const { isBuiltin, persisted, theme, setTheme, edits, dataset } = useStore();
  const editedCount = Object.values(edits).filter((e) => e && Object.keys(e).length).length;

  useEffect(() => {
    document.title = `${TITLES[route.name]} · Randament investiții`;
  }, [route.name]);

  return (
    <>
      <a className="skip" href="#main">
        Sari la conținut
      </a>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href={href({ name: 'dashboard' })}>
            <span className="brand-mark" aria-hidden="true">
              ↗
            </span>
            Randament investiții
          </a>
          <nav aria-label="Navigare principală">
            <ul>
              {NAV.map((n) => (
                <li key={n.label}>
                  <a href={href(n.route)} aria-current={n.match.includes(route.name) ? 'page' : undefined}>
                    {n.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <label className="theme">
            <span className="visually-hidden">Temă</span>
            <select value={theme} onChange={(e) => setTheme(e.target.value as Theme)} aria-label="Temă">
              <option value="system">Temă: sistem</option>
              <option value="light">Temă: luminoasă</option>
              <option value="dark">Temă: întunecată</option>
            </select>
          </label>
        </div>
      </header>

      <div className={`databar ${isBuiltin ? 'databar-builtin' : 'databar-personal'}`} role="status">
        <div className="databar-inner">
          {isBuiltin ? (
            <>
              <strong>Datele mele</strong> — cele 6 cazuri, evaluare {dataset.valuationDate}. Prețurile ETF și inflația sunt estimări neverificate.{' '}
              <a href={href({ name: 'methodology' })}>Detalii →</a>
            </>
          ) : (
            <>
              <strong>Date importate local</strong> — {persisted ? 'salvate în acest browser' : 'doar în memorie'}; nu sunt trimise nicăieri.{' '}
              <a href={href({ name: 'data' })}>Gestionează →</a>
            </>
          )}
          {editedCount > 0 && <span className="databar-edits"> · {editedCount} caz(uri) modificate</span>}
        </div>
      </div>

      <main id="main" className="container">
        {route.name === 'dashboard' && <Dashboard />}
        {route.name === 'comparisons' && <Comparisons />}
        {route.name === 'case' && <CaseDetail id={route.id} />}
        {route.name === 'scenarios' && <ScenarioLab id={route.id} />}
        {route.name === 'methodology' && <Methodology />}
        {route.name === 'data' && <DataPage />}
      </main>

      <footer className="site-footer">
        <div className="container">
          Instrument educațional, nu consultanță financiară sau fiscală. Datele ETF și de inflație sunt neverificate; randamentele ipotetice nu sunt
          istorice. Fără server, fără analytics.
        </div>
      </footer>
    </>
  );
}
