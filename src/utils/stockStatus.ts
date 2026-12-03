export type StockStatusKey = 'available' | 'low' | 'empty';

export const ALL_STOCK_STATUSES: StockStatusKey[] = ['available', 'low', 'empty'];

export interface StockStatusMeta {
  key: StockStatusKey;
  label: string;
  textClass: string;
  badgeClass: string;
}

export function getStockStatusMeta(qty: number, threshold: number): StockStatusMeta {
  const safeQty = Math.trunc(Number(qty) || 0);
  const safeThreshold = Math.max(0, Math.trunc(Number(threshold) || 0));

  if (safeQty <= 0) {
    return {
      key: 'empty',
      label: 'Habis',
      textClass: 'text-[#9F5A62]',
      badgeClass: 'bg-[#FDF4F4] border-[#EBCFD1] text-[#9F5A62]',
    };
  }
  if (safeQty <= safeThreshold) {
    return {
      key: 'low',
      label: 'Stok Menipis',
      textClass: 'text-[#B45309]',
      badgeClass: 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]',
    };
  }
  return {
    key: 'available',
    label: 'Masih Ada',
    textClass: 'text-[#15803D]',
    badgeClass: 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]',
  };
}

export const STOCK_STATUS_LABELS: Record<StockStatusKey, string> = {
  available: 'Masih Ada',
  low: 'Stok Menipis',
  empty: 'Habis',
};

export function formatStockStatusFilterLabel(selected: StockStatusKey[]): string {
  if (selected.length === ALL_STOCK_STATUSES.length) {
    return 'Semua Status (Masih Ada, Stok Menipis, Habis)';
  }
  if (selected.length === 0) {
    return 'Tidak Ada Status Dipilih';
  }
  return ALL_STOCK_STATUSES.filter((k) => selected.includes(k))
    .map((k) => STOCK_STATUS_LABELS[k])
    .join(', ');
}
