import { AlertTriangle, Lock01 } from '@untitledui/icons';

/**
 * Testmodus der Veranstaltung (auch jede Demo-Veranstaltung): Der Shop
 * nimmt Bestellungen mit einer Testzahlung an — kein echtes Geld, keine
 * Bestätigungsmail. Die Bestellung geht als Testbestellung an die Küche und
 * verschwindet, sobald der Verein die Veranstaltung aktiviert.
 */
export function TestModeBanner({ context = 'shop' }: { context?: 'shop' | 'checkout' | 'done' }) {
  return (
    <div className="shop-banner shop-banner--test" role="note" data-testid="test-mode-banner">
      <AlertTriangle aria-hidden="true" style={{ width: 18, height: 18, flexShrink: 0 }} />
      <span>
        <span className="shop-banner__tag mono">TEST</span> <b>Testmodus – kein echtes Geld.</b>{' '}
        {context === 'done'
          ? 'Das war eine Testbestellung: Es wurde nichts abgebucht und keine E-Mail verschickt.'
          : context === 'checkout'
            ? 'Du bezahlst mit einer Testzahlung. Die Bestellung geht als Testbestellung an die Küche.'
            : 'Du kannst alles ausprobieren: Bestellungen werden mit einer Testzahlung abgeschlossen und als Testbestellungen markiert.'}
      </span>
    </div>
  );
}

/** Ersetzt im Testmodus die Zahlungsarten von SumUp an der Kasse. */
export function TestPaymentMethod() {
  return (
    <div
      data-testid="test-payment-method"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        padding: '14px 16px',
        borderRadius: 12,
        background: '#fef3c7',
        border: '1px solid #f59e0b',
        color: '#78350f',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700 }}>
        <Lock01 aria-hidden="true" style={{ width: 14, height: 14 }} />
        Testzahlung (kein echtes Geld)
      </div>
      <p style={{ margin: 0, fontSize: 13 }}>
        Die Veranstaltung ist im Testmodus. Statt einer echten Zahlung wird die Bestellung mit einer Testzahlung
        abgeschlossen – es wird nichts abgebucht und keine E-Mail verschickt.
      </p>
    </div>
  );
}
