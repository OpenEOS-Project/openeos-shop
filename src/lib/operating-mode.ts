import type { ShopInfo } from '@/lib/api';

/**
 * Kann in diesem Shop online (mit Vorkasse) bestellt werden?
 *
 * In der Betriebsart „Nur Bons“ (`orders_only`) kassiert der Verein
 * außerhalb von OpenEOS — der Shop zeigt dann nur den Hinweis
 * „Bestellungen nur vor Ort“. Ältere APIs kennen das Feld noch nicht;
 * fehlt es, bleibt alles wie bisher (bestellbar).
 */
export function isOnlineOrderingAvailable(info: ShopInfo | null | undefined): boolean {
  if (!info) return true;
  const flag = info.shop?.onlineOrderingAvailable ?? info.onlineOrderingAvailable;
  if (flag === false) return false;
  const mode = info.shop?.operatingMode ?? info.operatingMode;
  return mode !== 'orders_only';
}

/**
 * Kann online bezahlt werden? Im Shop nur mit SumUp Online; ist SumUp beim
 * Verein nicht eingerichtet, meldet die API `onlinePaymentAvailable: false`
 * und der Shop zeigt „Online-Bestellung ist gerade nicht möglich“ statt
 * an der Kasse zu scheitern. Im Testmodus wird mit der Testzahlung bezahlt
 * — die braucht kein SumUp. Fehlt das Feld (ältere API): wie bisher.
 */
export function isOnlinePaymentAvailable(info: ShopInfo | null | undefined): boolean {
  if (!info) return true;
  if (info.shop?.testMode === true) return true;
  return info.shop?.onlinePaymentAvailable !== false;
}
