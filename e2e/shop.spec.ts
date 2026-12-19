import { expect, test } from '@playwright/test';

import { login, newApiContext, type Admin } from './fixtures/api';
import { createShopEvent, createTableCode, ordersOf } from './fixtures/seed';

/*
 * Rauchtest des Shops gegen eine echte API: Veranstaltung im Testmodus,
 * Artikel in den Warenkorb, Testbestellung abschicken, Bestaetigung sehen —
 * einmal zur Abholung und einmal ueber einen Tisch-QR-Code.
 */

let admin: Admin;

test.beforeAll(async () => {
  admin = await login(await newApiContext());
});

test.afterAll(async () => {
  await admin?.api.dispose();
});

test('test checkout: add to cart, pay with the test payment, see the confirmation', async ({ page }) => {
  const event = await createShopEvent(admin, [
    { name: 'Apfelschorle', price: 2.5 },
    { name: 'Bratwurst', price: 3.5 },
  ]);

  await page.goto(`/${event.id}`);
  await expect(page.getByRole('heading', { level: 1, name: event.name })).toBeVisible();
  await expect(page.getByTestId('test-mode-banner')).toBeVisible();

  await page.getByRole('button', { name: 'Apfelschorle hinzufügen' }).click();
  await page.getByRole('button', { name: 'Bratwurst hinzufügen' }).click();
  await page.getByRole('button', { name: 'Apfelschorle mehr' }).click();
  await page.getByRole('button', { name: /^Zur Kasse · 8,50/ }).click();

  await expect(page).toHaveURL(new RegExp(`/${event.id}/checkout$`));
  await expect(page.getByTestId('test-payment-method')).toBeVisible();
  await page.getByRole('textbox', { name: 'E-Mail' }).fill('gast@example.org');
  await page.getByRole('textbox', { name: 'Vorname' }).fill('Gina');
  await page.getByRole('textbox', { name: 'Nachname' }).fill('Gast');
  await page.getByTestId('checkout-submit').click();

  await expect(page).toHaveURL(/\/checkout\/return\?checkoutId=/);
  await expect(page.getByRole('heading', { name: 'Vielen Dank!' })).toBeVisible();
  const orderNumber = page.getByLabel(/^Bestellnummer /);
  await expect(orderNumber).toBeVisible();

  const orders = await ordersOf(admin, event.id);
  expect(orders).toHaveLength(1);
  expect(orders[0]).toMatchObject({
    orderNumber: (await orderNumber.textContent())?.trim(),
    isTest: true,
    paymentStatus: 'paid',
    total: 8.5,
    fulfillmentType: 'counter_pickup',
    customerName: 'Gina Gast',
  });
});

test('table QR code: the shop opens for the table and the order is assigned to it', async ({ page }) => {
  const event = await createShopEvent(admin, [{ name: 'Radler', price: 3 }]);
  const { code, tableLabel } = await createTableCode(admin, event.id);

  await page.goto(`/t/${code}`);
  await expect(page).toHaveURL(new RegExp(`/${event.id}$`));
  await expect(page.getByTestId('table-banner')).toContainText(`Tisch ${tableLabel}`);

  await page.getByRole('button', { name: 'Radler hinzufügen' }).click();
  await page.getByRole('button', { name: /^Zur Kasse/ }).click();

  await expect(page.getByTestId('checkout-table-locked')).toContainText(tableLabel);
  await page.getByRole('textbox', { name: 'E-Mail' }).fill('tisch@example.org');
  await page.getByRole('textbox', { name: 'Vorname' }).fill('Tom');
  await page.getByRole('textbox', { name: 'Nachname' }).fill('Tisch');
  await page.getByTestId('checkout-submit').click();

  await expect(page.getByRole('heading', { name: 'Vielen Dank!' })).toBeVisible();

  const orders = await ordersOf(admin, event.id);
  expect(orders).toHaveLength(1);
  expect(orders[0]).toMatchObject({
    isTest: true,
    tableNumber: tableLabel,
    fulfillmentType: 'table_service',
    total: 3,
  });
});
