import { useSyncExternalStore } from "react";

const LIMIT = 30;
const slot = (tillId: string) => `honest-till:sales:${tillId}`;
const listeners = new Set<() => void>();

/** Ids of the codes shown on this device, newest first. The ledger knows which were paid. */
export function useRecentSales(tillId: string): string[] {
  const text = useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => localStorage.getItem(slot(tillId)) ?? "",
  );
  return text ? text.split(",") : [];
}

export function rememberSale(tillId: string, saleId: string) {
  const known = (localStorage.getItem(slot(tillId)) ?? "").split(",").filter(Boolean);
  if (known.includes(saleId)) return;
  localStorage.setItem(slot(tillId), [saleId, ...known].slice(0, LIMIT).join(","));
  listeners.forEach((notify) => notify());
}
