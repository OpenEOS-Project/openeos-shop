import { apiPatch, apiPost, ensureOk, type Admin } from './api';

/*
 * Testdaten ueber die API: eine Veranstaltung im Testmodus mit
 * eingeschaltetem Shop und ein paar Produkten. Jeder Test legt seine
 * eigene an — Testveranstaltungen haben ein Bestellkontingent, und so
 * kommen sich die Tests nicht in die Quere.
 */

export interface ShopEvent {
  id: string;
  name: string;
  products: Array<{ id: string; name: string; price: number }>;
}

/** Drei Grossbuchstaben fuer eindeutige Namen je Lauf. */
export function stamp(): string {
  return Array.from({ length: 3 }, () => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join('');
}

export async function createShopEvent(
  admin: Admin,
  products: Array<{ name: string; price: number }>,
): Promise<ShopEvent> {
  const org = admin.organizationId;
  const name = `Shop-Smoke ${stamp()}`;
  const event = await apiPost(admin.api, `organizations/${org}/events`, admin.headers, {
    name,
    startDate: new Date().toISOString(),
  });
  await apiPost(admin.api, `organizations/${org}/events/${event.id}/test`, admin.headers);
  await apiPatch(admin.api, `organizations/${org}/events/${event.id}`, admin.headers, {
    settings: { shop: { enabled: true } },
  });
  const category = await apiPost(admin.api, `events/${event.id}/categories`, admin.headers, {
    name: 'Getränke',
  });
  const created: ShopEvent['products'] = [];
  for (const product of products) {
    const p = await apiPost(admin.api, `events/${event.id}/products`, admin.headers, {
      categoryId: category.id,
      ...product,
    });
    created.push({ id: p.id, ...product });
  }
  return { id: event.id, name, products: created };
}

/** Tisch in einem eigenen Bereich und ein Tisch-QR-Code fuer die Veranstaltung. */
export async function createTableCode(
  admin: Admin,
  eventId: string,
): Promise<{ code: string; tableLabel: string }> {
  const org = admin.organizationId;
  const prefix = stamp();
  const area = await apiPost(admin.api, `organizations/${org}/table-areas`, admin.headers, {
    name: `Bereich ${prefix}`,
  });
  const tables = await apiPost<Array<{ id: string; label: string }>>(
    admin.api,
    `organizations/${org}/tables/bulk`,
    admin.headers,
    { areaId: area.id, prefix, start: 1, count: 1, padding: 2 },
  );
  const qr = await apiPost<{ code: string }>(admin.api, `organizations/${org}/qr-codes`, admin.headers, {
    type: 'table',
    eventId,
    tableId: tables[0].id,
  });
  return { code: qr.code, tableLabel: tables[0].label };
}

export interface ShopOrder {
  orderNumber: string;
  isTest: boolean;
  source: string;
  paymentStatus: string;
  total: number;
  tableNumber: string | null;
  fulfillmentType: string;
  customerName: string | null;
}

export async function ordersOf(admin: Admin, eventId: string): Promise<ShopOrder[]> {
  const res = await admin.api.get(`organizations/${admin.organizationId}/orders`, {
    headers: admin.headers,
    params: { eventId },
  });
  await ensureOk(res, 'Bestellungen laden');
  return (await res.json()).data as ShopOrder[];
}
