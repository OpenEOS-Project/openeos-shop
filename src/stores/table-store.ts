'use client';

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Tisch aus dem gescannten QR-Code, je Veranstaltung. Liegt im
 * sessionStorage: ein neuer Tab ohne Scan bestellt wieder ganz normal, ein
 * Neuladen behält den Tisch. Der Code geht beim Bezahlen an die API, die den
 * Tisch daraus selbst bestimmt — hier steht er nur für die Anzeige.
 */
export interface TableLock {
  eventId: string;
  code: string;
  tableNumber: string;
}

interface TableState {
  lock: TableLock | null;
  setLock: (lock: TableLock) => void;
  clear: () => void;
}

export const useTableStore = create<TableState>()(
  persist(
    (set) => ({
      lock: null,
      setLock: (lock) => set({ lock }),
      clear: () => set({ lock: null }),
    }),
    {
      name: 'openeos-shop-table',
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);

/** Tisch für diese Veranstaltung (sonst null). */
export function useTableLock(eventId: string): TableLock | null {
  const lock = useTableStore((s) => s.lock);
  return lock && lock.eventId === eventId ? lock : null;
}
