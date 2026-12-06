import { useQuery } from '@tanstack/react-query';

import { shopApi } from '@/lib/api';
import type { CurrencyDefinition } from '@/lib/money/types';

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
  return data?.data.currencyDefinition ?? (data?.data.currency || 'EUR');
}
