'use client';

import { PosIcon } from '@openeos/pos-icons';
import { Icon, isIconName, legacyIcon, type IconName } from '@openeos/ui/icons';

/**
 * Was ein gespeicherter Kategorie-Icon-Wert anzeigt — dieselben Regeln wie
 * in der Verwaltung und Kasse (openeos-web `parseCategoryValue`):
 *
 * - `oe:<name>`      Linien-Icon aus @openeos/ui (Lucide)
 * - `pos-icon:<id>`  Altbestand: Bild aus @openeos/pos-icons
 * - Emoji            Altbestand: über `legacyIcon` als Linien-Icon, sonst
 *                    das Emoji selbst
 *
 * Alles andere (unbekannter `oe:`-Name, Tippfehler, freier Text) ergibt
 * `null` — dann zeigt der Shop kein Icon statt des Rohwerts.
 */
export type CategoryIconSource =
  | { kind: 'icon'; name: IconName }
  | { kind: 'pos-icon'; id: string }
  | { kind: 'emoji'; text: string };

const OE_PREFIX = 'oe:';
const POS_PREFIX = 'pos-icon:';
const POS_ICON_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Ein einzelnes Emoji (ggf. mit Variationsselektor, Hautton oder ZWJ-Folge). */
const EMOJI = /^\p{Extended_Pictographic}(?:\p{Emoji_Modifier}|️|‍\p{Extended_Pictographic})*$/u;

export function parseCategoryIcon(value: string | null | undefined): CategoryIconSource | null {
  const raw = value?.trim();
  if (!raw) return null;

  if (raw.startsWith(OE_PREFIX)) {
    const name = raw.slice(OE_PREFIX.length);
    return isIconName(name) ? { kind: 'icon', name } : null;
  }

  if (raw.startsWith(POS_PREFIX)) {
    const id = raw.slice(POS_PREFIX.length).toLowerCase();
    return POS_ICON_ID.test(id) ? { kind: 'pos-icon', id } : null;
  }

  const mapped = legacyIcon(raw);
  if (mapped) return { kind: 'icon', name: mapped };
  return EMOJI.test(raw) ? { kind: 'emoji', text: raw } : null;
}

interface CategoryIconProps {
  icon: string | null | undefined;
  /** Kantenlänge in px. */
  size?: number;
}

/** Dekoratives Kategorie-Icon; der Kategoriename steht immer daneben. */
export function CategoryIcon({ icon, size = 18 }: CategoryIconProps) {
  const source = parseCategoryIcon(icon);
  if (!source) return null;

  if (source.kind === 'icon') {
    // Breite/Höhe explizit: der Shop lädt das Stylesheet von @openeos/ui
    // (`.oe-icon`) nicht, wie die übrigen Icons im Shop.
    return <Icon name={source.name} width={size} height={size} className="category-icon" />;
  }
  if (source.kind === 'pos-icon') {
    return (
      <span className="category-icon" aria-hidden="true">
        <PosIcon id={source.id} size={size} alt="" />
      </span>
    );
  }
  return (
    <span className="category-icon" aria-hidden="true" style={{ fontSize: size, lineHeight: 1 }}>
      {source.text}
    </span>
  );
}
