// App state: dataset (built-in or locally imported), per-case edits, opt-in local persistence, theme.
// Nothing here makes network requests. Imported data never leaves the browser.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import builtinJson from '../data/cases.json';
import { computeCase } from '../engine/compute';
import { validateCase, validateDataset, type FieldError } from '../engine/validate';
import type { CaseResult, Dataset, InvestmentCase } from '../engine/types';

const STORAGE_KEY = 'investment-return:data:v1';
const THEME_KEY = 'investment-return:theme';

export type Edits = Record<number, Partial<InvestmentCase>>;
export type Theme = 'system' | 'light' | 'dark';

export interface CaseState {
  original: InvestmentCase;
  effective: InvestmentCase;
  edited: boolean;
  errors: FieldError[];
  warnings: FieldError[];
  result: CaseResult | null;
}

interface Store {
  dataset: Dataset;
  isBuiltin: boolean;
  persisted: boolean;
  cases: CaseState[];
  get: (id: number) => CaseState | undefined;
  edits: Edits;
  setEdit: (id: number, patch: Partial<InvestmentCase>) => void;
  resetCase: (id: number) => void;
  resetAllEdits: () => void;
  importDataset: (ds: Dataset, persist: boolean) => void;
  setPersist: (persist: boolean) => void;
  loadBuiltin: () => void;
  clearStorage: () => void;
  exportJson: (withEdits: boolean) => string;
  theme: Theme;
  setTheme: (t: Theme) => void;
}

const builtinValidation = validateDataset(builtinJson);
if (!builtinValidation.ok) throw new Error('Built-in dataset invalid');
export const BUILTIN: Dataset = builtinValidation.dataset;

interface Persisted {
  dataset: Dataset;
  edits: Edits;
}

function readStored(): Persisted | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Persisted;
    const v = validateDataset(p.dataset);
    return v.ok ? { dataset: v.dataset, edits: p.edits ?? {} } : null;
  } catch {
    return null;
  }
}

export function applyEdits(c: InvestmentCase, patch: Partial<InvestmentCase> | undefined): InvestmentCase {
  return patch ? ({ ...c, ...patch } as InvestmentCase) : c;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const stored = useMemo(readStored, []);
  const [dataset, setDataset] = useState<Dataset>(stored?.dataset ?? BUILTIN);
  const [edits, setEdits] = useState<Edits>(stored?.edits ?? {});
  const [persisted, setPersisted] = useState<boolean>(stored !== null);
  const [theme, setThemeState] = useState<Theme>(() => (localStorage.getItem(THEME_KEY) as Theme) || 'system');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
  }, [theme]);

  // Persist only when the user explicitly opted in.
  useEffect(() => {
    if (!persisted) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ dataset, edits }));
    } catch {
      /* storage full or disabled: keep working in memory */
    }
  }, [dataset, edits, persisted]);

  const cases = useMemo<CaseState[]>(
    () =>
      dataset.cases.map((original) => {
        const effective = applyEdits(original, edits[original.id]);
        const v = validateCase(effective, `caz ${original.id}`, dataset.valuationDate);
        let result: CaseResult | null = null;
        if (v.errors.length === 0) {
          try {
            result = computeCase(effective, dataset.inflation);
          } catch {
            result = null;
          }
        }
        return { original, effective, edited: !!edits[original.id] && Object.keys(edits[original.id]!).length > 0, errors: v.errors, warnings: v.warnings, result };
      }),
    [dataset, edits],
  );

  const get = useCallback((id: number) => cases.find((c) => c.original.id === id), [cases]);

  const setEdit = useCallback((id: number, patch: Partial<InvestmentCase>) => {
    setEdits((prev) => {
      const original = dataset.cases.find((c) => c.id === id);
      const merged: Record<string, unknown> = { ...(prev[id] ?? {}), ...patch };
      // Drop keys equal to the original so "edited" reflects real differences.
      if (original) {
        for (const k of Object.keys(merged)) {
          if (JSON.stringify((original as unknown as Record<string, unknown>)[k]) === JSON.stringify(merged[k])) delete merged[k];
        }
      }
      return { ...prev, [id]: merged as Partial<InvestmentCase> };
    });
  }, [dataset]);

  const resetCase = useCallback((id: number) => {
    setEdits((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const store: Store = {
    dataset,
    isBuiltin: dataset.dataKind === 'builtin',
    persisted,
    cases,
    get,
    edits,
    setEdit,
    resetCase,
    resetAllEdits: () => setEdits({}),
    importDataset: (ds, persist) => {
      setDataset({ ...ds, dataKind: 'personal' });
      setEdits({});
      if (!persist) localStorage.removeItem(STORAGE_KEY);
      setPersisted(persist);
    },
    setPersist: (persist) => {
      if (!persist) localStorage.removeItem(STORAGE_KEY);
      setPersisted(persist);
    },
    loadBuiltin: () => {
      setDataset(BUILTIN);
      setEdits({});
      localStorage.removeItem(STORAGE_KEY);
      setPersisted(false);
    },
    clearStorage: () => {
      localStorage.removeItem(STORAGE_KEY);
      setPersisted(false);
    },
    exportJson: (withEdits) => {
      const out: Dataset = withEdits ? { ...dataset, cases: cases.map((c) => c.effective) } : dataset;
      return JSON.stringify(out, null, 2);
    },
    theme,
    setTheme: (t) => {
      localStorage.setItem(THEME_KEY, t);
      setThemeState(t);
    },
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
