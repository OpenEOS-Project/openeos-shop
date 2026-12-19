import { apiPatch, apiPost, login, newApiContext, TEST_ADMIN, TEST_ORG, API_URL } from './fixtures/api';

/**
 * Bringt die API in den Zustand, den die Tests voraussetzen — wie in
 * openeos-web ueber die Ersteinrichtung einer eigenstaendigen Installation
 * (DEPLOYMENT_MODE=selfhosted) und nicht per SQL-Seed. Jeder Schritt ist
 * wiederholbar: lokal laeuft die Suite beliebig oft gegen dieselbe
 * Datenbank.
 */
async function globalSetup() {
  const api = await newApiContext();
  try {
    const health = await api.get('health');
    if (!health.ok()) throw new Error(`API unter ${API_URL} antwortet mit ${health.status()}`);

    const status = (await (await api.get('setup/status')).json()).data;
    if (status.deployment?.mode !== 'selfhosted') {
      throw new Error(
        `API laeuft im Modus "${status.deployment?.mode}", erwartet ist DEPLOYMENT_MODE=selfhosted`,
      );
    }
    if (status.required) {
      const setupToken = process.env.E2E_SETUP_TOKEN ?? '';
      await apiPost(api, 'setup', setupToken ? { 'X-Setup-Token': setupToken } : {}, {
        mode: 'single',
        email: TEST_ADMIN.email,
        password: TEST_ADMIN.password,
        firstName: TEST_ADMIN.firstName,
        lastName: TEST_ADMIN.lastName,
        organizationName: TEST_ORG.name,
      });
    }

    // Ohne Impressum und Datenschutzhinweis des Vereins nimmt der Shop
    // keine Bestellung an (LEGAL_INFO_MISSING).
    const admin = await login(api);
    await apiPatch(api, `organizations/${admin.organizationId}`, admin.headers, {
      settings: {
        legal: {
          imprintText: 'E2E Verein, Teststraße 1, 12345 Teststadt',
          privacyText: 'Testinstallation für automatische Tests.',
        },
      },
    });
  } finally {
    await api.dispose();
  }
}

export default globalSetup;
