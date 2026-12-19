import { request, type APIRequestContext, type APIResponse } from '@playwright/test';

/**
 * Direkter Zugang zur API fuer die Testvorbereitung (Konto, Veranstaltung,
 * Produkte, Tisch-QR-Code). Was ein Test prueft, laeuft ueber den Shop.
 * Vorbild: e2e/fixtures/api.ts in openeos-web.
 */

/** Basis-URL der API ohne `/api`. */
export const API_URL = (process.env.API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');

/** Administrator aus der Ersteinrichtung (wie in openeos-web). */
export const TEST_ADMIN = {
  email: 'admin@openeos.local',
  password: 'Admin123!',
  firstName: 'Erika',
  lastName: 'Admin',
};

export const TEST_ORG = { name: 'E2E Verein' };

export interface Admin {
  api: APIRequestContext;
  headers: Record<string, string>;
  organizationId: string;
}

export async function newApiContext(): Promise<APIRequestContext> {
  return request.newContext({ baseURL: `${API_URL}/api/` });
}

export async function ensureOk(res: APIResponse, what: string) {
  if (!res.ok()) {
    throw new Error(`${what} fehlgeschlagen: ${res.status()} ${await res.text()}`);
  }
}

/** POST und die `data` der Antwort, oder ein Fehler mit dem Text der API. */
export async function apiPost<T = { id: string }>(
  api: APIRequestContext,
  path: string,
  headers: Record<string, string>,
  data?: unknown,
): Promise<T> {
  const res = await api.post(path, { headers, data });
  await ensureOk(res, `POST ${path}`);
  return (await res.json()).data as T;
}

export async function apiPatch(
  api: APIRequestContext,
  path: string,
  headers: Record<string, string>,
  data: unknown,
): Promise<void> {
  const res = await api.patch(path, { headers, data });
  await ensureOk(res, `PATCH ${path}`);
}

export async function login(api: APIRequestContext): Promise<Admin> {
  const res = await api.post('auth/login', {
    data: { email: TEST_ADMIN.email, password: TEST_ADMIN.password },
  });
  await ensureOk(res, `Anmeldung als ${TEST_ADMIN.email}`);
  const data = (await res.json()).data as {
    accessToken: string;
    user: { userOrganizations: Array<{ organizationId: string }> };
  };
  return {
    api,
    headers: { authorization: `Bearer ${data.accessToken}` },
    organizationId: data.user.userOrganizations[0].organizationId,
  };
}
