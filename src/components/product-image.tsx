'use client';

import { PosIcon, getIcon } from '@openeos/pos-icons';

/**
 * Bild eines Produkts — dieselbe Reihenfolge wie Verwaltung und Kasse
 * (openeos-web `resolveProductIcon`):
 *
 * 1. `product.icon`      `pos-icon:<id>` aus @openeos/pos-icons; Altbestand
 *                        `oe:<name>` über `OE_TO_POS_ICON`
 * 2. `product.imageUrl`  `pos-icon:<id>` (Altbestand) oder Foto-URL
 * 3. sonst `null`        der Shop zeigt den Namen bzw. das Kategorie-Icon
 */
export type ProductPicture = { kind: 'pos-icon'; id: string } | { kind: 'photo'; url: string };

const POS_PREFIX = 'pos-icon:';
const OE_PREFIX = 'oe:';
const POS_ICON_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PHOTO = /^(https?:|data:|blob:|\/)/i;

/** Wie openeos-web `OE_TO_POS_ICON`: Produkt-Linien-Icons aus 0.4. */
const OE_TO_POS_ICON: Readonly<Record<string, string>> = {
  beer: 'pils',
  wine: 'wein',
  soda: 'cola',
  water: 'wasser',
  bottle: 'apfelschorle',
  sausage: 'grillwurst-brot',
  fries: 'pommes',
  flame: 'steak',
};

function posIcon(id: string | undefined): ProductPicture | null {
  if (!id || !POS_ICON_ID.test(id) || !getIcon(id)) return null;
  return { kind: 'pos-icon', id };
}

function parseValue(value: string | null | undefined): ProductPicture | null {
  const raw = value?.trim();
  if (!raw) return null;
  if (raw.startsWith(POS_PREFIX)) return posIcon(raw.slice(POS_PREFIX.length).toLowerCase());
  if (raw.startsWith(OE_PREFIX)) return posIcon(OE_TO_POS_ICON[raw.slice(OE_PREFIX.length)]);
  return PHOTO.test(raw) ? { kind: 'photo', url: raw } : null;
}

export function resolveProductPicture(product: {
  icon?: string | null;
  imageUrl?: string | null;
}): ProductPicture | null {
  return parseValue(product.icon) ?? parseValue(product.imageUrl);
}

interface ProductImageProps {
  product: { icon?: string | null; imageUrl?: string | null; name: string };
  /** Pixel size for the icon variant; for URL images this is ignored (image fills its parent). */
  iconSize?: number;
  /** Name steht daneben als Text — Bild dann ohne Alternativtext (WCAG 1.1.1). */
  decorative?: boolean;
}

export function ProductImage({ product, iconSize = 96, decorative = false }: ProductImageProps) {
  const alt = decorative ? '' : product.name;
  const picture = resolveProductPicture(product);
  if (picture?.kind === 'pos-icon') {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'color-mix(in oklab, var(--green-soft) 50%, var(--paper))',
        }}
      >
        <PosIcon id={picture.id} size={iconSize} alt={alt} />
      </div>
    );
  }

  if (picture?.kind === 'photo') {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={picture.url}
        alt={alt}
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
    );
  }

  return <span>{product.name}</span>;
}
