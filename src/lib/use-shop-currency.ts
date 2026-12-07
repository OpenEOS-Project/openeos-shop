import { useQuery } from '@tanstack/react-query';

import { shopApi, type ShopInfo } from '@/lib/api';
import type { CurrencyDefinition } from '@/lib/money/types';

/** Descriptor der API, sonst Währungscode (ältere API), sonst EUR. */
export function shopCurrencyOf(info: ShopInfo | undefined): CurrencyDefinition | string {
  return info?.currencyDefinition ?? (info?.currency || 'EUR');
}

/**
 * Währung des Shops: Descriptor der API, sonst Währungscode (ältere API), sonst EUR.
 * Teilt sich den react-query-Cache `['shop', eventId]` mit den Seiten.
 */
export function useShopCurrency(eventId: string): CurrencyDefinition | string {
  const { data } = useQuery({
    queryKey: ['shop', eventId],
    queryFn: () => shopApi.getShop(eventId),
    enabled: !!eventId,
    retry: false,
  });
  return shopCurrencyOf(data?.data);
}
