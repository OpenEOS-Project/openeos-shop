'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';

import { ShopApiError, shopApi } from '@/lib/api';
import { ShopHeader } from '@/components/shop-header';
import { useTableStore } from '@/stores/table-store';

type Failure = 'code' | 'shop' | 'network';

/**
 * Ziel der Tisch-QR-Codes (`/t/<code>`): löst den Code über die API auf,
 * merkt sich den Tisch für diese Veranstaltung und leitet in den Shop
 * weiter. Dort ist „An den Tisch“ mit diesem Tisch fest eingestellt.
 */
export default function TableCodePage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const setLock = useTableStore((s) => s.setLock);
  const clearLock = useTableStore((s) => s.clear);
  const [failure, setFailure] = useState<Failure | null>(null);

  useEffect(() => {
    let cancelled = false;
    shopApi
      .resolveTableCode(params.code)
      .then(({ data }) => {
        if (cancelled) return;
        if (data.tableService) {
          setLock({ eventId: data.eventId, code: data.code, tableNumber: data.tableNumber });
        } else {
          // „An den Tisch“ ist aus: normal bestellen (Abholung).
          clearLock();
        }
        router.replace(`/${data.eventId}`);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ShopApiError && error.code === 'SHOP_NOT_FOUND') setFailure('shop');
        else if (error instanceof ShopApiError && error.status === 404) setFailure('code');
        else setFailure('network');
      });
    return () => {
      cancelled = true;
    };
  }, [params.code, router, setLock, clearLock]);

  if (!failure) {
    return (
      <div className="not-found">
        <ShopHeader href="/" label="OpenEOS Shop – Startseite" />
        <main id="main" tabIndex={-1} className="not-found__main" aria-busy="true">
          <p className="not-found__text" role="status">
            Einen Moment, wir suchen deinen Tisch …
          </p>
        </main>
      </div>
    );
  }

  const copy: Record<Failure, { title: string; text: string }> = {
    code: {
      title: 'Tisch-QR-Code ungültig',
      text: 'Diesen Code gibt es nicht (mehr). Sag bitte kurz am Stand Bescheid – oder bestell direkt an der Theke.',
    },
    shop: {
      title: 'Gerade keine Bestellung möglich',
      text: 'Hier nimmt im Moment kein Shop Bestellungen an. Bestell bitte direkt an der Theke.',
    },
    network: {
      title: 'Keine Verbindung',
      text: 'Wir konnten deinen Tisch gerade nicht laden. Prüf deine Internetverbindung und scanne den Code noch einmal.',
    },
  };

  return (
    <div className="not-found">
      <ShopHeader href="/" label="OpenEOS Shop – Startseite" />
      <main id="main" tabIndex={-1} className="not-found__main">
        <span className="not-found__code mono">Tisch-QR-Code</span>
        <h1 className="not-found__title">{copy[failure].title}</h1>
        <p className="not-found__text">{copy[failure].text}</p>
        {failure === 'network' ? (
          <button type="button" className="btn btn--ghost" onClick={() => window.location.reload()}>
            Noch einmal versuchen
          </button>
        ) : (
          <Link href="/" className="btn btn--ghost">
            Zur Startseite
          </Link>
        )}
      </main>
    </div>
  );
}
