/**
 * Laufzeit-Konfiguration des Shops.
 *
 * `NEXT_PUBLIC_API_URL` wird beim `next build` fest in das Bundle
 * geschrieben. Im veroeffentlichten Abbild steht damit `api.openeos.de` —
 * wer den Shop zu seiner eigenen Installation betreibt, musste das Abbild
 * bisher selbst neu bauen. Der Wert kommt deshalb zur Laufzeit aus dem
 * Next-Server (`output: 'standalone'`) und wird im Wurzel-Layout als
 * Inline-Script in die Seite geschrieben.
 *
 * Anders als im Dashboard schliesst dieser Wert das `/api`-Suffix ein —
 * so war es hier schon immer.
 */
export const RUNTIME_CONFIG_GLOBAL = '__OPENEOS_SHOP_RUNTIME_CONFIG__';

export interface RuntimeConfig {
  apiUrl: string;
  /**
   * Ziel des Links "Quellcode" (AGPL-3.0 § 13). Wer eine geaenderte Fassung
   * betreibt, muss hier auf deren Quellcode zeigen.
   */
  sourceUrl: string;
}

/** Quellcode des unveraenderten OpenEOS (Shop, API, Verwaltung). */
export const DEFAULT_SOURCE_URL = 'https://github.com/OpenEOS-Project';

const BUILD_TIME_FALLBACK: RuntimeConfig = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3010/api',
  sourceUrl: process.env.NEXT_PUBLIC_SOURCE_URL || DEFAULT_SOURCE_URL,
};

/** Nur serverseitig aufrufen — im Browser sind diese Variablen leer. */
export function readServerRuntimeConfig(): RuntimeConfig {
  return {
    apiUrl: process.env.API_URL || BUILD_TIME_FALLBACK.apiUrl,
    sourceUrl: process.env.SOURCE_URL || BUILD_TIME_FALLBACK.sourceUrl,
  };
}

function initialConfig(): RuntimeConfig {
  if (typeof window === 'undefined') return readServerRuntimeConfig();

  const injected = (window as unknown as Record<string, unknown>)[RUNTIME_CONFIG_GLOBAL];
  if (injected && typeof injected === 'object') {
    const { apiUrl, sourceUrl } = injected as Partial<RuntimeConfig>;
    if (apiUrl) return { apiUrl, sourceUrl: sourceUrl || BUILD_TIME_FALLBACK.sourceUrl };
  }
  return BUILD_TIME_FALLBACK;
}

/* Modulwert statt Context: `api.ts` ist ein gewoehnliches Modul und wird
   auch ausserhalb von React benutzt. */
const current: RuntimeConfig = initialConfig();

export function getApiBase(): string {
  return current.apiUrl.replace(/\/$/, '');
}

/** Ziel des Quellcode-Links (AGPL-3.0 § 13). */
export function getSourceUrl(): string {
  return current.sourceUrl.replace(/\/$/, '');
}

/**
 * Zeigt `SOURCE_URL` auf eine eigene, geaenderte Fassung? Nur dann steht der
 * Quellcode-Link im Fuss des Shops (AGPL-3.0 § 13
 * verpflichtet, wer eine geaenderte Fassung anbietet).
 */
export function hasCustomSource(): boolean {
  return getSourceUrl() !== DEFAULT_SOURCE_URL;
}
