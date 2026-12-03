# Investment Return App — notes for Claude Code

- Brief and source of truth: `private-data/handoff/` (SPEC, CALCULATIONS, ACCEPTANCE), gitignored.
- The user chose (2026-12-03) to publish their real six cases: `src/data/cases.json` is the built-in dataset on the public site. `tests/golden.test.ts` holds the ACCEPTANCE.md values.
- Before any push: `npm run typecheck && npm test && npm run build`. Do not push or publish without the user's explicit approval.
- Engine (`src/engine/`) is pure and UI-free; no rounding until display (`src/lib/format.ts`).
- Never invent market prices, inflation series or citations. Hypothetical returns stay labelled hypothetical.
- Windows: run Vitest from `D:/...` (uppercase drive) in Git Bash; Playwright browsers are in `D:\Apps\ms-playwright` (set `PLAYWRIGHT_BROWSERS_PATH`).
