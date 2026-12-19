import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright-Rauchtest des Shops (Vorbild: openeos-web).
 *
 * Braucht eine laufende API im Modus DEPLOYMENT_MODE=selfhosted (Adresse in
 * API_URL, ohne `/api`, Standard http://localhost:3001). Konto und
 * Rechtstexte richtet e2e/global-setup.ts ein, die Veranstaltungen legen
 * die Tests selbst an.
 */
const baseURL = process.env.BASE_URL || 'http://localhost:3004';
const port = new URL(baseURL).port || '3004';
const apiUrl = (process.env.API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI
    ? [['html', { open: 'never' }], ['github'], ['list']]
    : [['html', { open: 'never' }], ['list']],

  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
  },

  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],

  // In der CI der fertige Produktions-Build (derselbe Server wie im Image),
  // lokal der Entwicklungsserver, sofern nicht schon einer laeuft. Der Shop
  // erwartet die API-Adresse mit `/api` (lib/runtime-config.ts).
  webServer: {
    command: process.env.CI ? 'node .next/standalone/server.js' : 'pnpm dev',
    url: `${baseURL}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
    env: {
      PORT: port,
      HOSTNAME: '0.0.0.0',
      API_URL: `${apiUrl}/api`,
    },
  },

  globalSetup: './e2e/global-setup.ts',

  timeout: 30 * 1000,
  expect: { timeout: 10 * 1000 },
});
