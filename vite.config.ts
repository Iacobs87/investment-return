import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { existsSync } from 'node:fs';
import type { Plugin } from 'vite';

// Production-only Content-Security-Policy: connect-src 'none' means the page cannot send data anywhere.
// Not used in dev because Vite's HMR needs a websocket and an inline preamble.
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; form-action 'none'; base-uri 'self'; object-src 'none'";
const cspPlugin = (): Plugin => ({
  name: 'csp-meta',
  apply: 'build',
  transformIndexHtml: (html) => html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
});

// Private golden tests live in the gitignored private-data/ folder and only run when present locally.
const privateTests = existsSync('private-data') ? ['private-data/**/*.test.ts'] : [];

export default defineConfig({
  // Relative base so the build works under https://<user>.github.io/<repo>/ without configuration.
  base: './',
  plugins: [react(), cspPlugin()],
  build: { sourcemap: false },
  test: {
    include: ['tests/**/*.test.ts', ...privateTests],
    environment: 'node',
  },
});
