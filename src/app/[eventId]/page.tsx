'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { ShoppingCart01, Clock, Trash01, X, MarkerPin01 } from '@untitledui/icons';

import {
  shopApi,
  type ShopProduct,
  type ShopCategory,
  type ShopMeta,
  type ShopEvent,
  type ShopWindow,
  type SelectedOption,
} from '@/lib/api';
import {
  useCartStore,
  useCartHydration,
  cartCount,
  cartTotal,
  lineUnitPrice,
  type CartItem,
} from '@/stores/cart-store';
import { ProductOptionsSheet } from './components/product-options-sheet';
import { LegalMissingNotice, ShopLegalFooter, isLegalInfoMissing } from '@/components/shop-legal';
import { ProductImage } from '@/components/product-image';
import { CategoryIcon } from '@/components/category-icon';
import {
  ONLINE_PAYMENT_UNAVAILABLE_HINT,
  OnSiteOnlyNotice,
  OnlinePaymentUnavailableNotice,
} from '@/components/on-site-only-notice';
import { isOnlineOrderingAvailable, isOnlinePaymentAvailable } from '@/lib/operating-mode';
import { formatPrice } from '@/lib/format';
import { ShopHeader } from '@/components/shop-header';
import { TestModeBanner } from '@/components/test-mode';
import { useTableLock } from '@/stores/table-store';
import { useDialogFocus } from '@/hooks/use-dialog-focus';

const WINDOW_DAY = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
const WINDOW_TIME = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });

/** Ein Fenster als "Sa., 05.09. · 18:00 – 03:00". */
function formatWindow(window: ShopWindow): { label: string; window: string } {
  const from = new Date(window.start);
  const until = new Date(window.end);
  return {
    label: WINDOW_DAY.format(from),
    window: `${WINDOW_TIME.format(from)} – ${WINDOW_TIME.format(until)}`,
  };
}

/** Das Fenster, das gerade läuft oder als nächstes beginnt. */
function upcomingWindow(meta: ShopMeta): ShopWindow | null {
  const now = Date.now();
  return (
    meta.windows.find((w) => now < new Date(w.end).getTime()) ?? null
  );
}

export default function ShopEventPage() {
  const params = useParams<{ eventId: string }>();
  const router = useRouter();
  const eventId = params.eventId;
  const items = useCartStore((s) => s.items);
  const addItem = useCartStore((s) => s.addItem);
  const decrement = useCartStore((s) => s.decrement);
  const remove = useCartStore((s) => s.remove);
  const setEventId = useCartStore((s) => s.setEventId);
  const clearCart = useCartStore((s) => s.clear);
  const cartHydrated = useCartHydration();

  const [optionsForProduct, setOptionsForProduct] = useState<ShopProduct | null>(null);
  /** Ansage für Screenreader nach Änderungen am Warenkorb (WCAG 4.1.3). */
  const [cartAnnouncement, setCartAnnouncement] = useState('');
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [closing, setClosing] = useState(false);
  const dragStartY = useRef<number | null>(null);

  const closeMobileSheet = useCallback(() => {
    setClosing(true);
    setDragOffset(0);
    window.setTimeout(() => {
      setClosing(false);
      setMobileCartOpen(false);
    }, 200);
  }, []);

  const handleSheetTouchStart = (e: React.TouchEvent) => {
    dragStartY.current = e.touches[0].clientY;
  };
  const handleSheetTouchMove = (e: React.TouchEvent) => {
    if (dragStartY.current === null) return;
    const delta = e.touches[0].clientY - dragStartY.current;
    setDragOffset(delta > 0 ? delta : 0);
  };
  const handleSheetTouchEnd = () => {
    if (dragStartY.current === null) return;
    if (dragOffset > 100) {
      closeMobileSheet();
    } else {
      setDragOffset(0);
    }
    dragStartY.current = null;
  };

  useEffect(() => {
    setEventId(eventId);
  }, [eventId, setEventId]);

  // Schliesst die mobile Warenkorb-Sheet, sobald der Warenkorb leer wird —
  // egal ob durch Entfernen des letzten Artikels, Event-Wechsel (siehe
  // setEventId oben) oder einen initial schon leeren, aber noch nicht
  // hydrierten Store. Statt eines Effekts (der einen zusaetzlichen
  // Render-Durchlauf braeuchte und kurz die leere Sheet aufblitzen liesse)
  // wird der Wechsel waehrend des Renderns erkannt und der State direkt
  // angepasst — das von React dokumentierte Muster fuer "State anhand einer
  // Aenderung eines anderen Werts anpassen" (Vorwert in einem State statt in
  // einem Ref, da Refs waehrend des Renderns nicht gelesen/geschrieben
  // werden duerfen).
  const cartIsEmpty = cartHydrated && items.length === 0;
  const [prevCartIsEmpty, setPrevCartIsEmpty] = useState(cartIsEmpty);
  if (cartIsEmpty !== prevCartIsEmpty) {
    setPrevCartIsEmpty(cartIsEmpty);
    if (cartIsEmpty && mobileCartOpen) {
      setMobileCartOpen(false);
    }
  }

  const shopQuery = useQuery({
    queryKey: ['shop', eventId],
    queryFn: () => shopApi.getShop(eventId),
    enabled: !!eventId,
    retry: false,
  });

  // Betriebsart „Nur Bons“: keine Speisekarte, keine Preise, kein Warenkorb.
  const orderingAvailable = isOnlineOrderingAvailable(shopQuery.data?.data);
  // Über einen Tisch-QR-Code gekommen: Bestellung geht an diesen Tisch.
  const tableLock = useTableLock(eventId);
  const tableServiceOn = shopQuery.data?.data.shop.tableService !== false;

  // Ein gespeicherter Warenkorb dieser Veranstaltung ist dann wertlos.
  // Erst nach der Hydration leeren, sonst stellt persist ihn wieder her;
  // setEventId (oben) hat den Warenkorb bereits dieser Veranstaltung zugeordnet.
  useEffect(() => {
    if (cartHydrated && !orderingAvailable) {
      clearCart();
    }
  }, [cartHydrated, orderingAvailable, clearCart]);

  const categoriesQuery = useQuery({
    queryKey: ['shop-categories', eventId],
    queryFn: () => shopApi.getCategories(eventId),
    enabled: shopQuery.isSuccess && orderingAvailable,
  });

  const productsQuery = useQuery({
    queryKey: ['shop-products', eventId],
    queryFn: () => shopApi.getProducts(eventId),
    enabled: shopQuery.isSuccess && orderingAvailable,
  });

  const products = productsQuery.data?.data ?? [];
  const categories = categoriesQuery.data?.data ?? [];
  const currency = shopQuery.data?.data.currency || 'EUR';
  const shopMeta = shopQuery.data?.data.shop;
  const isOpen = shopMeta?.isOpenNow ?? true;
  const isTest = shopMeta?.testMode ?? false;
  const legal = shopQuery.data?.data.legal;
  // Ohne Impressum und Datenschutzhinweis des Vereins keine Bestellung —
  // Speisekarte bleibt sichtbar, Warenkorb und Kasse nicht.
  const legalMissing = isLegalInfoMissing(legal);
  // Ohne SumUp beim Verein (und außerhalb des Testmodus) kann niemand
  // bezahlen — Speisekarte ja, Warenkorb und Kasse nein.
  const paymentUnavailable = !isOnlinePaymentAvailable(shopQuery.data?.data);
  const orderBlocked = legalMissing || paymentUnavailable;
  const canOrder = isOpen && !orderBlocked;
  const isPresale = shopMeta?.state === 'presale';
  const isLive =
    shopQuery.data?.data.event.status === 'active' &&
    !isTest &&
    !isPresale &&
    shopMeta?.isOpenNow === true &&
    !orderBlocked;
  const serviceFee = shopMeta?.serviceFee ?? 0;
  const event = shopQuery.data?.data.event;

  const grouped = useMemo(() => {
    const byCat = new Map<string, { category: ShopCategory | null; items: ShopProduct[] }>();
    for (const c of categories) {
      byCat.set(c.id, { category: c, items: [] });
    }
    const uncategorised: ShopProduct[] = [];
    for (const p of products) {
      if (p.categoryId && byCat.has(p.categoryId)) {
        byCat.get(p.categoryId)!.items.push(p);
      } else {
        uncategorised.push(p);
      }
    }
    const list = Array.from(byCat.values()).filter((g) => g.items.length > 0);
    if (uncategorised.length) {
      list.push({ category: null, items: uncategorised });
    }
    return list;
  }, [categories, products]);

  if (shopQuery.isLoading) {
    return (
      <main id="main" className="empty" aria-busy="true">
        <h1>Shop wird geladen …</h1>
      </main>
    );
  }

  if (shopQuery.isError || !event) {
    return (
      <>
        <ShopHeader href="/" label="OpenEOS Shop – Startseite" />
        <main id="main" className="empty">
          <h1>Shop nicht gefunden</h1>
          <p>Dieser Event-Shop ist nicht aktiviert oder die ID ist ungültig.</p>
        </main>
      </>
    );
  }

  if (!orderingAvailable) {
    return (
      <>
        <ShopHeader href="/" label="OpenEOS Shop – Startseite">
          <div className="shop-header">
            <span className="shop-header__crumb">
              <b>{event.organizationName}</b> · Online-Shop
            </span>
          </div>
        </ShopHeader>

        <main id="main" tabIndex={-1} className="shop-wrap">
          <EventHero event={event} />
          <OnSiteOnlyNotice organizationName={event.organizationName} />
        </main>

        <ShopLegalFooter legal={shopQuery.data?.data.legal} eventId={eventId} />
      </>
    );
  }

  const count = cartCount(items as CartItem[]);
  const itemsTotal = cartTotal(items as CartItem[]);
  const total = itemsTotal + (items.length > 0 ? serviceFee : 0);

  const announce = (message: string) => {
    // Gleiche Meldung zweimal hintereinander soll erneut angesagt werden.
    setCartAnnouncement((prev) => (prev === message ? `${message}\u00a0` : message));
  };

  const handleProductAdd = (product: ShopProduct) => {
    if (product.options?.groups && product.options.groups.length > 0) {
      setOptionsForProduct(product);
      return;
    }
    addItem({ productId: product.id, name: product.name, unitPrice: product.price });
    announce(`${product.name} in den Warenkorb gelegt.`);
  };

  const handleOptionsConfirm = (product: ShopProduct, options: SelectedOption[]) => {
    addItem({
      productId: product.id,
      name: product.name,
      unitPrice: product.price,
      options,
    });
    announce(`${product.name} in den Warenkorb gelegt.`);
    setOptionsForProduct(null);
  };

  const handleDecrement = (signature: string) => {
    const line = items.find((i) => i.signature === signature);
    decrement(signature);
    if (line) {
      announce(
        line.quantity > 1
          ? `${line.name}: Menge ${line.quantity - 1}.`
          : `${line.name} aus dem Warenkorb entfernt.`,
      );
    }
  };
  const handleIncrement = (item: Omit<CartItem, 'quantity' | 'signature'>) => {
    const line = items.find((i) => i.productId === item.productId && i.options === item.options);
    addItem(item);
    announce(line ? `${item.name}: Menge ${line.quantity + 1}.` : `${item.name} in den Warenkorb gelegt.`);
  };
  const handleRemove = (signature: string) => {
    const line = items.find((i) => i.signature === signature);
    remove(signature);
    if (line) announce(`${line.name} aus dem Warenkorb entfernt.`);
  };

  return (
    <>
      {/* Logo und Kontextstreifen */}
      <ShopHeader href="/" label="OpenEOS Shop – Startseite">
      <div className="shop-header">
        <span className="shop-header__crumb">
          <b>{event.organizationName}</b> · Online-Shop
        </span>
        {/* LIVE nur, wenn wirklich bestellt werden kann: Veranstaltung aktiv
            (nicht Testmodus) und gerade innerhalb der Öffnungszeiten. Im
            Testmodus meldet die API isOpenNow immer true — dort steht TEST. */}
        {isTest ? (
          <span className="mono" style={{ color: 'var(--mute-2)' }}>TEST</span>
        ) : isPresale && !orderBlocked ? (
          <span className="mono shop-header__live">VORVERKAUF</span>
        ) : isLive ? (
          <span className="mono shop-header__live">LIVE</span>
        ) : null}
      </div>
      </ShopHeader>

      <main id="main" tabIndex={-1} className="shop-wrap">
        {/* Ansagen zum Warenkorb; bleibt dauerhaft im DOM, damit Screenreader
            Änderungen mitbekommen. */}
        <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {cartAnnouncement}
          {cartAnnouncement && count > 0 ? ` Warenkorb: ${count} Artikel, ${formatPrice(total, currency)}.` : ''}
        </p>
        {/* Test mode banner */}
        {isTest && <TestModeBanner />}

        {/* Tisch aus dem QR-Code */}
        {tableLock && tableServiceOn && (
          <div className="shop-banner shop-banner--table" role="note" data-testid="table-banner">
            <MarkerPin01 aria-hidden="true" style={{ width: 18, height: 18, flexShrink: 0 }} />
            <span>
              <b>Du bestellst für Tisch {tableLock.tableNumber}.</b> Wir bringen dir alles an den Tisch.
            </span>
          </div>
        )}

        {/* Vorverkauf: echte Bestellungen schon vor der Veranstaltung. */}
        {isPresale && shopMeta?.presale?.until && (
          <div className="shop-banner shop-banner--presale">
            <Clock aria-hidden="true" style={{ width: 18, height: 18, flexShrink: 0 }} />
            <span>
              <b>Vorverkauf.</b> Du kannst schon jetzt bestellen – bis{' '}
              {WINDOW_DAY.format(new Date(shopMeta.presale.until))} um{' '}
              {WINDOW_TIME.format(new Date(shopMeta.presale.until))} Uhr.
            </span>
          </div>
        )}

        <EventHero event={event} />

        {legalMissing && <LegalMissingNotice legal={legal} />}
        {!legalMissing && paymentUnavailable && <OnlinePaymentUnavailableNotice />}

        {/* Closed-state */}
        {!isOpen && shopMeta && (
          <ClosedCard meta={shopMeta} event={event} />
        )}

        {/* Layout: products on the left, sticky cart on the right */}
        <div className="shop-layout">
          <div className="shop-layout__products">
            {grouped.length === 0 ? (
              <div className="empty">
                <h2>Keine Artikel</h2>
                <p>Noch sind keine Artikel verfügbar — schau später noch einmal vorbei.</p>
              </div>
            ) : (
              <>
                {grouped.length > 1 && (
                  <nav className="shop-cat-jumps" aria-label="Kategorien">
                    {grouped.map((group, idx) => {
                      const id = group.category?.id ?? `uncat-${idx}`;
                      return (
                        <a
                          key={id}
                          href={`#cat-${id}`}
                          className="shop-cat-jumps__chip"
                        >
                          <CategoryIcon icon={group.category?.icon} size={16} />
                          {group.category?.name ?? 'Sonstiges'}
                        </a>
                      );
                    })}
                  </nav>
                )}
                {grouped.map((group, idx) => {
                  const id = group.category?.id ?? `uncat-${idx}`;
                  return (
                    <section key={id} id={`cat-${id}`} className="shop-cat-section">
                      <h2 className="shop-cat-section__title">
                        <CategoryIcon icon={group.category?.icon} size={22} />
                        {group.category?.name ?? 'Sonstiges'}
                      </h2>
                      {group.category?.description && (
                        <p className="shop-cat-section__sub">{group.category.description}</p>
                      )}
                      <div className="products products--in-section">
                        {group.items.map((p) => (
                          <ProductCard
                            key={p.id}
                            product={p}
                            currency={currency}
                            disabled={!canOrder}
                            onAdd={() => handleProductAdd(p)}
                          />
                        ))}
                      </div>
                    </section>
                  );
                })}
              </>
            )}
          </div>

          {/* Sticky cart sidebar (md+) */}
          <aside className="shop-layout__cart" aria-labelledby="shop-cart-title">
            <div className="shop-cart">
              <div className="shop-cart__head">
                <h2 className="shop-cart__title" id="shop-cart-title">
                  <ShoppingCart01 aria-hidden="true" style={{ width: 18, height: 18, color: 'var(--green-ink)' }} />
                  Warenkorb
                </h2>
                {count > 0 && !orderBlocked && (
                  <span className="shop-cart__count">
                    {count}
                    <span className="sr-only"> Artikel</span>
                  </span>
                )}
              </div>
              {legalMissing ? (
                <p className="shop-cart__hint">
                  Bestellen ist erst möglich, wenn der Veranstalter Impressum und Datenschutzhinweis hinterlegt hat.
                </p>
              ) : paymentUnavailable ? (
                <p className="shop-cart__hint">
                  {ONLINE_PAYMENT_UNAVAILABLE_HINT}
                </p>
              ) : items.length === 0 ? (
                <p className="shop-cart__empty">Dein Warenkorb ist leer</p>
              ) : (
                <>
                  <div className="shop-cart__items">
                    {items.map((i) => (
                      <CartLine
                        key={i.signature ?? i.productId}
                        item={i}
                        currency={currency}
                        onDecrement={handleDecrement}
                        onIncrement={handleIncrement}
                        onRemove={handleRemove}
                      />
                    ))}
                  </div>
                  {serviceFee > 0 && (
                    <div className="shop-cart__fee-row">
                      <span>Zwischensumme</span>
                      <span className="mono">{formatPrice(itemsTotal, currency)}</span>
                    </div>
                  )}
                  {serviceFee > 0 && (
                    <div className="shop-cart__fee-row">
                      <span>Servicegebühr</span>
                      <span className="mono">{formatPrice(serviceFee, currency)}</span>
                    </div>
                  )}
                  <div className="shop-cart__total">
                    <span>Gesamt</span>
                    <span className="mono">{formatPrice(total, currency)}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn--primary"
                    style={{ width: '100%', marginTop: 14, padding: '12px 16px' }}
                    disabled={!isOpen}
                    onClick={() => router.push(`/${eventId}/checkout`)}
                  >
                    Zur Kasse · {formatPrice(total, currency)}
                  </button>
                </>
              )}
              {!isOpen && !orderBlocked && (
                <p className="shop-cart__hint">Bestellungen sind außerhalb der Öffnungszeiten nicht möglich.</p>
              )}
            </div>
          </aside>
        </div>
      </main>

      {/* Impressum und Datenschutz des Vereins, darunter die Plattform */}
      <ShopLegalFooter legal={legal} eventId={eventId} cartBar={count > 0 && canOrder} />

      {/* Floating cart bar — mobile only */}
      {count > 0 && canOrder && (
        <button
          className="cart-bar shop-cart-bar--mobile"
          type="button"
          aria-haspopup="dialog"
          aria-expanded={mobileCartOpen}
          onClick={() => setMobileCartOpen(true)}
        >
          <span className="cart-bar__count">
            {count}
            <span className="sr-only"> Artikel im</span>
          </span>
          <ShoppingCart01 aria-hidden="true" style={{ width: 18, height: 18, flexShrink: 0 }} />
          <span className="cart-bar__label">Warenkorb</span>
          <span className="cart-bar__total mono">{formatPrice(total, currency)}</span>
        </button>
      )}

      {mobileCartOpen && (
        <MobileCartSheet
          closing={closing}
          dragOffset={dragOffset}
          onClose={closeMobileSheet}
          onTouchStart={handleSheetTouchStart}
          onTouchMove={handleSheetTouchMove}
          onTouchEnd={handleSheetTouchEnd}
        >
          <div className="cart-sheet__items">
            {items.map((i) => (
              <CartLine
                key={i.signature ?? i.productId}
                item={i}
                currency={currency}
                onDecrement={handleDecrement}
                onIncrement={handleIncrement}
                onRemove={handleRemove}
              />
            ))}
          </div>
          {serviceFee > 0 && (
            <div className="shop-cart__fee-row">
              <span>Zwischensumme</span>
              <span className="mono">{formatPrice(itemsTotal, currency)}</span>
            </div>
          )}
          {serviceFee > 0 && (
            <div className="shop-cart__fee-row">
              <span>Servicegebühr</span>
              <span className="mono">{formatPrice(serviceFee, currency)}</span>
            </div>
          )}
          <div className="shop-cart__total">
            <span>Gesamt</span>
            <span className="mono">{formatPrice(total, currency)}</span>
          </div>
          <button
            type="button"
            className="btn btn--primary"
            style={{ width: '100%', marginTop: 14, padding: '12px 16px' }}
            disabled={items.length === 0}
            onClick={() => router.push(`/${eventId}/checkout`)}
          >
            Zur Kasse · {formatPrice(total, currency)}
          </button>
        </MobileCartSheet>
      )}

      {optionsForProduct && (
        <ProductOptionsSheet
          // key erzwingt eine frische Instanz pro Produkt, damit die
          // Auswahl darin garantiert mit den Defaults des neuen Produkts
          // startet (siehe product-options-sheet.tsx).
          key={optionsForProduct.id}
          product={optionsForProduct}
          currency={currency}
          onClose={() => setOptionsForProduct(null)}
          onConfirm={(opts) => handleOptionsConfirm(optionsForProduct, opts)}
        />
      )}
    </>
  );
}

/**
 * Warenkorb als Bottom-Sheet auf dem Handy: modaler Dialog mit Fokus im
 * Sheet, Escape zum Schließen und Rückkehr des Fokus auf die Leiste.
 */
function MobileCartSheet({
  closing,
  dragOffset,
  onClose,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  children,
}: {
  closing: boolean;
  dragOffset: number;
  onClose: () => void;
  onTouchStart: (e: React.TouchEvent) => void;
  onTouchMove: (e: React.TouchEvent) => void;
  onTouchEnd: () => void;
  children: React.ReactNode;
}) {
  const dialogRef = useDialogFocus<HTMLDivElement>(onClose);
  return (
    <div className="cart-sheet__overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-sheet-title"
        tabIndex={-1}
        className={`cart-sheet${closing ? ' cart-sheet--closing' : ''}`}
        style={dragOffset > 0 && !closing ? { transform: `translateY(${dragOffset}px)`, animation: 'none' } : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="cart-sheet__handle"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onTouchCancel={onTouchEnd}
          aria-hidden="true"
        />
        <div className="cart-sheet__head">
          <h2 className="cart-sheet__title" id="cart-sheet-title">
            <ShoppingCart01 aria-hidden="true" style={{ width: 18, height: 18, color: 'var(--green-ink)' }} />
            Warenkorb
          </h2>
          <button type="button" className="cart-sheet__close" aria-label="Warenkorb schließen" onClick={onClose}>
            <X aria-hidden="true" style={{ width: 20, height: 20 }} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Verein, Datum, Name und Beschreibung der Veranstaltung. */
function EventHero({ event }: { event: ShopEvent }) {
  return (
    <section className="shop-hero">
      <div className="shop-hero__meta">
        <b>{event.organizationName}</b>
        {event.startDate && (
          <>
            <span style={{ opacity: 0.4 }}>·</span>
            <span>{new Date(event.startDate).toLocaleDateString('de-DE')}</span>
          </>
        )}
      </div>
      <h1>{event.name}</h1>
      {event.description && (
        <p style={{ color: 'var(--mute)', fontSize: 16, marginTop: 14, maxWidth: 720 }}>
          {event.description}
        </p>
      )}
    </section>
  );
}

interface ProductCardProps {
  product: ShopProduct;
  currency: string;
  disabled: boolean;
  onAdd: () => void;
}

interface CartLineProps {
  item: CartItem;
  currency: string;
  onDecrement: (signature: string) => void;
  onIncrement: (item: Omit<CartItem, 'quantity' | 'signature'>) => void;
  onRemove: (signature: string) => void;
}

/** Eine Warenkorbzeile — gleich in der Seitenleiste und im mobilen Sheet. */
function CartLine({ item, currency, onDecrement, onIncrement, onRemove }: CartLineProps) {
  const { signature } = item;
  return (
    <div className="shop-cart__row">
      <div className="shop-cart__row-left">
        <div style={{ minWidth: 0 }}>
          <div className="shop-cart__name">{item.name}</div>
          {item.options && item.options.length > 0 && (
            <div className="shop-cart__opts">
              {item.options.map((o) => (o.excluded ? `ohne ${o.option}` : `+ ${o.option}`)).join(' · ')}
            </div>
          )}
        </div>
      </div>
      <span className="shop-cart__price mono">{formatPrice(lineUnitPrice(item) * item.quantity, currency)}</span>
      <div className="shop-cart__controls">
        <div className="shop-cart__stepper">
          <button
            type="button"
            aria-label={`${item.name} weniger`}
            onClick={() => signature && onDecrement(signature)}
          >
            −
          </button>
          <span aria-label={`Menge: ${item.quantity}`}>{item.quantity}</span>
          <button
            type="button"
            aria-label={`${item.name} mehr`}
            onClick={() =>
              signature &&
              onIncrement({ productId: item.productId, name: item.name, unitPrice: item.unitPrice, options: item.options })
            }
          >
            +
          </button>
        </div>
        <button
          type="button"
          className="shop-cart__remove"
          aria-label={`${item.name} entfernen`}
          onClick={() => signature && onRemove(signature)}
        >
          <Trash01 aria-hidden="true" style={{ width: 18, height: 18 }} />
        </button>
      </div>
    </div>
  );
}

function ProductCard({ product, currency, disabled, onAdd }: ProductCardProps) {
  return (
    <div className={disabled ? 'card card--disabled' : 'card'}>
      {/* Bild ist Schmuck: der Name steht direkt darunter als Überschrift. */}
      <div className="card__image" aria-hidden="true">
        <ProductImage imageUrl={product.imageUrl} productName={product.name} decorative />
      </div>
      <div className="card__body">
        <h3 className="card__title">{product.name}</h3>
        {product.description && <p className="card__sub">{product.description}</p>}
      </div>
      <div className="card__foot">
        <span className="card__price">{formatPrice(product.price, currency)}</span>
        <button
          type="button"
          className="btn btn--primary"
          onClick={onAdd}
          disabled={disabled}
          aria-label={`${product.name} hinzufügen`}
          aria-haspopup={product.options?.groups?.length ? 'dialog' : undefined}
        >
          Hinzufügen
        </button>
      </div>
    </div>
  );
}

function ClosedCard({ meta, event }: { meta: ShopMeta; event: ShopEvent }) {
  /* Einmal beim Einhaengen statt bei jedem Durchlauf. `Date.now()` direkt im
     Rumpf ist nicht seiteneffektfrei: Server und Browser lesen verschiedene
     Zeiten, und die Meldung nach dem Abgleich wiche von der aus der
     Auslieferung ab. Mit dem Startwert steht in beiden dieselbe Zeit. */
  const [now] = useState(() => Date.now());
  const fmtDate = (d: Date) => d.toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' });
  const next = upcomingWindow(meta);

  let title = 'Shop ist gerade geschlossen';
  let message: string;

  if (meta.state === 'ended') {
    // Phase „Beendet“ (API): auch ein später eingetragenes Fenster zählt nicht mehr.
    title = 'Veranstaltung ist beendet';
    message = 'Es können keine Bestellungen mehr aufgegeben werden.';
  } else if (event.phase === 'planned' && meta.presale?.enabled && meta.nextOpening) {
    // Vorverkauf außerhalb seiner Zeiten (Wochentags-Tabelle) — die nächste
    // Öffnung nennt die API.
    const opensAt = new Date(meta.nextOpening);
    title = 'Shop ist gerade geschlossen';
    message = `Bestellungen sind ab ${WINDOW_DAY.format(opensAt)} um ${WINDOW_TIME.format(opensAt)} möglich.`;
  } else if (meta.windows.length === 0) {
    // Ohne Fenster gibt es keinen Zeitraum, auf den man vertrösten könnte.
    title = 'Shop ist nicht verfügbar';
    message = 'Für diese Veranstaltung sind keine Öffnungszeiten hinterlegt.';
  } else if (!next) {
    const last = meta.windows[meta.windows.length - 1];
    title = 'Veranstaltung ist beendet';
    message = `Die Veranstaltung lief bis zum ${fmtDate(new Date(last.end))}. Es können keine Bestellungen mehr aufgegeben werden.`;
  } else {
    const opensAt = new Date(next.start);
    const sameDay = new Date(opensAt).toDateString() === new Date(now).toDateString();
    title = opensAt.getTime() > now ? 'Shop ist noch nicht geöffnet' : title;
    message = sameDay
      ? `Heute ab ${WINDOW_TIME.format(opensAt)} können Bestellungen aufgegeben werden.`
      : `Bestellungen sind ab ${WINDOW_DAY.format(opensAt)} um ${WINDOW_TIME.format(opensAt)} möglich.`;
  }

  const schedule = meta.windows.slice(0, 14).map(formatWindow);

  return (
    <div className="shop-banner shop-banner--closed" role="status">
      <Clock aria-hidden="true" style={{ width: 22, height: 22, flexShrink: 0, color: 'var(--green-ink)' }} />
      <div style={{ minWidth: 0 }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: 'var(--ink)' }}>{title}</h2>
        <p style={{ fontSize: 13, color: 'var(--mute)', margin: '4px 0 0' }}>{message}</p>
        {schedule.length > 0 && (
          <ul className="shop-hours-list">
            {schedule.map((d, index) => (
              <li key={`${d.label}-${index}`}>
                <span className="shop-hours-list__day">{d.label}</span>
                <span className="mono">{d.window}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
