import { expect, test, type Page } from '@playwright/test';

async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test.beforeEach(async ({ page }) => {
  // Track every non-local request: the app must never call out.
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.hostname !== '127.0.0.1' && url.protocol !== 'data:' && url.protocol !== 'blob:') throw new Error(`External request: ${req.url()}`);
  });
});

test('dashboard shows six cards with labels and no overflow', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByText('Datele mele')).toBeVisible();
  await expect(page.locator('.case-card')).toHaveCount(6);
  await expect(page.getByText('Investiție reală').first()).toBeVisible();
  await expect(page.getByText('Ipotetic', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Strategii (agregate)' })).toBeVisible();
  await noHorizontalOverflow(page);
});

test('all pages render without overflow and keyboard nav works', async ({ page }) => {
  for (const hash of ['#/comparatii', '#/caz/1', '#/caz/3', '#/scenarii/5', '#/metodologie', '#/date']) {
    await page.goto(`./${hash}`);
    await expect(page.locator('h1')).toBeVisible();
    await noHorizontalOverflow(page);
  }
  // Skip link is first in tab order and moves on to the brand link.
  await page.goto('./');
  await page.locator('.skip').focus();
  await expect(page.locator('.skip')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator('.brand')).toBeFocused();
});

test('comparisons: nominal/real toggle and text alternatives', async ({ page }) => {
  await page.goto('./#/comparatii');
  await expect(page.getByText('Comparație imperfectă:').first()).toBeVisible();
  await page.getByRole('radio', { name: /Real/ }).click();
  await expect(page.getByText('Putere de cumpărare a sumei finale').first()).toBeVisible();
  await page.getByLabel('Scenariu cu capital egalizat').check();
  await expect(page.getByText(/lipsește o serie completă/).first()).toBeVisible();
});

test('editing an input updates the dashboard; reset restores', async ({ page }) => {
  await page.goto('./#/caz/1');
  const gross = () => page.locator('.card', { hasText: 'Rezultat nominal' }).locator('.metric', { hasText: 'Valoare cumulată brută' }).locator('dd');
  const before = await gross().innerText();
  const sale = page.getByLabel('Preț de vânzare estimat');
  await sale.fill('150000');
  await expect(gross()).not.toHaveText(before);
  // Edits live in memory (no opt-in storage), so navigate in-app instead of reloading.
  await page.getByRole('link', { name: 'Panou', exact: true }).click();
  await expect(page.locator('.case-card').first().getByText('Modificat')).toBeVisible();
  await page.locator('.case-card').first().getByRole('link', { name: /Detalii/ }).click();
  await page.getByRole('button', { name: 'Resetează cazul' }).click();
  await expect(gross()).toHaveText(before);
});

test('scenario lab: negative CAGR is accepted, invalid input shows error', async ({ page }) => {
  await page.goto('./#/scenarii/5');
  const cagr = page.getByLabel('CAGR presupus (anual)');
  await cagr.fill('-10');
  await expect(page.locator('table').getByText(/[−-]10,00\s?%/).first()).toBeVisible();
  await cagr.fill('abc');
  await expect(page.getByText('Introdu un număr valid.')).toBeVisible();
});

test('import: invalid JSON fails safely, valid JSON imports locally, clear storage', async ({ page }) => {
  await page.goto('./#/date');
  await page.locator('input[type=file]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{ nope') });
  await expect(page.getByText('Fișierul nu a fost importat.')).toBeVisible();
  await expect(page.getByText('Datele mele')).toBeVisible();

  const synthetic = {
    schemaVersion: 1,
    currency: 'EUR',
    locale: 'ro-RO',
    valuationDate: '2026-01-01',
    inflation: { method: 'test', status: 'test' },
    cases: [
      { id: 1, type: 'stocks_hypothetical', label: 'Import test', startDate: '2025-01-01', months: 12, initialCapital: 1000, inflationFactor: 1.02, annualCagr: 0.05, taxes: 0, fees: 0 },
    ],
    comparisonGroups: [[1]],
    strategyGroups: [[1]],
  };
  await page.getByLabel('Salvează datele importate în acest browser (localStorage)').check();
  await page.locator('input[type=file]').setInputFiles({ name: 'ok.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(synthetic)) });
  await expect(page.getByText('Date importate local')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('investment-return:data:v1'))).toContain('Import test');

  await page.reload();
  await expect(page.getByText('Date importate local')).toBeVisible();
  await page.getByRole('button', { name: 'Șterge datele salvate' }).click();
  expect(await page.evaluate(() => localStorage.getItem('investment-return:data:v1'))).toBeNull();
  await page.getByRole('button', { name: 'Revino la datele incluse în site' }).click();
  await expect(page.getByText('Datele mele')).toBeVisible();
});

test('dark theme toggle applies', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('Temă').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
