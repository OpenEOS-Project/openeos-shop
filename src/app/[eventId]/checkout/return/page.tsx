'use client';

import { useEffect } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle, XCircle, Loading02 } from '@untitledui/icons';

import { shopApi } from '@/lib/api';
import { ShopHeader } from '@/components/shop-header';
import { ShopLegalFooter } from '@/components/shop-legal';
import { TestModeBanner } from '@/components/test-mode';
import { useCartStore } from '@/stores/cart-store';

const cardStyle: React.CSSProperties = {
  textAlign: 'center',
  padding: 32,
  borderRadius: 16,
  background: 'var(--paper-2)',
  border: '1px solid color-mix(in oklab, var(--ink) 8%, transparent)',
};

const iconBubbleStyle: React.CSSProperties = {
  width: 72,
  height: 72,
  borderRadius: 999,
  margin: '0 auto 18px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

export default function CheckoutReturnPage() {
  const params = useParams<{ eventId: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const eventId = params.eventId;
  const checkoutId = search.get('checkoutId');
  const clearCart = useCartStore((s) => s.clear);

  const verifyQuery = useQuery({
    queryKey: ['shop-verify', checkoutId],
    queryFn: () => shopApi.verifyCheckout(checkoutId!),
    enabled: !!checkoutId,
    refetchInterval: (q) => {
      const status = q.state.data?.data.status;
      return status === 'pending' ? 2000 : false;
    },
  });

  // Fuer die Fusszeile (Impressum/Datenschutz des Vereins).
  const shopQuery = useQuery({
    queryKey: ['shop', eventId],
    queryFn: () => shopApi.getShop(eventId),
    enabled: !!eventId,
    retry: false,
  });

  const status = verifyQuery.data?.data.status;
  const orderNumber = verifyQuery.data?.data.orderNumber;
  const isTestOrder = verifyQuery.data?.data.test === true;

  useEffect(() => {
    if (status === 'paid') {
      clearCart();
    }
  }, [status, clearCart]);

  let content: React.ReactNode;

  if (!checkoutId) {
    content = (
      <div className="empty">
        <h1>Ungültiger Link</h1>
        <p>Es fehlt eine Checkout-ID.</p>
      </div>
    );
  } else if (status === 'paid') {
    content = (
      <div className="shop-wrap" style={{ padding: '64px 0', maxWidth: 560 }}>
        {isTestOrder && <TestModeBanner context="done" />}
        <div style={cardStyle}>
          <div
            aria-hidden="true"
            style={{
              ...iconBubbleStyle,
              background: 'color-mix(in oklab, var(--green-soft) 70%, var(--paper))',
            }}
          >
            <CheckCircle style={{ width: 36, height: 36, color: 'var(--green-ink)' }} />
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 800, margin: 0 }}>Vielen Dank!</h1>
          <p style={{ color: 'var(--mute)', marginTop: 8 }}>
            {isTestOrder
              ? 'Deine Testbestellung wurde aufgenommen und ist an die Küche gegangen.'
              : 'Deine Bestellung wurde erfolgreich aufgenommen.'}
          </p>
          {orderNumber && (
            <p
              aria-label={`Bestellnummer ${orderNumber}`}
              className="mono"
              style={{
                marginTop: 20,
                padding: '10px 14px',
                background: 'var(--paper)',
                border: '1px solid color-mix(in oklab, var(--ink) 10%, transparent)',
                borderRadius: 10,
                display: 'inline-block',
                fontWeight: 700,
              }}
            >
              {orderNumber}
            </p>
          )}
          {!isTestOrder && (
            <p style={{ fontSize: 13, color: 'var(--mute)', marginTop: 20 }}>
              Eine Bestätigung wird per E-Mail verschickt.
            </p>
          )}
          <button
            type="button"
            className="btn btn--ghost"
            style={{ marginTop: 24 }}
            onClick={() => router.replace(`/${eventId}`)}
          >
            Zum Shop
          </button>
        </div>
      </div>
    );
  } else if (status === 'failed' || status === 'cancelled') {
    content = (
      <div className="shop-wrap" style={{ padding: '64px 0', maxWidth: 560 }}>
        <div style={cardStyle}>
          <div
            aria-hidden="true"
            style={{
              ...iconBubbleStyle,
              background: 'color-mix(in oklab, var(--red) 12%, var(--paper))',
            }}
          >
            <XCircle style={{ width: 36, height: 36, color: 'var(--red)' }} />
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>
            {status === 'cancelled' ? 'Zahlung abgebrochen' : 'Zahlung fehlgeschlagen'}
          </h1>
          <p style={{ color: 'var(--mute)', marginTop: 8 }}>
            Dein Warenkorb ist noch da — versuch es einfach noch einmal.
          </p>
          <button
            type="button"
            className="btn btn--primary"
            style={{ marginTop: 24 }}
            onClick={() => router.replace(`/${eventId}/checkout`)}
          >
            Zurück zur Kasse
          </button>
        </div>
      </div>
    );
  } else {
    content = (
      <div className="shop-wrap" style={{ padding: '64px 0', maxWidth: 560 }}>
        <div style={cardStyle}>
          <Loading02
            aria-hidden="true"
            style={{
              width: 32,
              height: 32,
              color: 'var(--green-ink)',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 12px',
            }}
          />
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Zahlung wird verifiziert …</h1>
          <p style={{ color: 'var(--mute)', marginTop: 6 }}>
            Bitte warte einen Moment. Wir prüfen die Zahlung bei SumUp.
          </p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <>
      <ShopHeader href={`/${eventId}`} label="Zurück zum Shop" />
      {/* Statuswechsel (wird geprüft → bezahlt/fehlgeschlagen) werden
          angesagt (WCAG 4.1.3). */}
      <main id="main" tabIndex={-1} aria-live="polite" aria-busy={!!checkoutId && (!status || status === 'pending')}>
        {content}
      </main>
      <ShopLegalFooter legal={shopQuery.data?.data.legal} eventId={eventId} />
    </>
  );
}
