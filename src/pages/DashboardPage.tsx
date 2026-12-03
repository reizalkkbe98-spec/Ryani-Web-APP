import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CreditCard,
  Package,
  Store,
  TrendingUp,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { NavigationTab, PaymentMethod } from '../types';
import { formatDateTime, formatNumber, formatRupiah } from '../utils/format';

interface DashboardPageProps {
  onNavigate: (tab: NavigationTab) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { state } = useStore();

  const metrics = useMemo(() => {
    const warehouseTotalQty = state.inventory.reduce((sum, i) => sum + i.qty, 0);
    const warehouseAssetValue = state.inventory.reduce((sum, i) => sum + i.qty * i.hargaJual, 0);

    const partnerSummaries = state.partners.map((partner) => {
      const stocks = state.partnerStocks.filter(
        (ps) => ps.partnerId === partner.id || ps.mitra === partner.namaMitra
      );
      const qty = stocks.reduce((s, i) => s + i.qty, 0);
      const value = stocks.reduce((s, i) => s + i.qty * i.hargaJual, 0);
      return { partner, qty, value };
    });

    const totalPartnerQty = partnerSummaries.reduce((s, p) => s + p.qty, 0);
    const totalPartnerValue = partnerSummaries.reduce((s, p) => s + p.value, 0);

    const activeEvents = state.events.filter((e) => e.status === 'Aktif');
    const activeEventIds = new Set(activeEvents.map((e) => e.id));
    const activeEventStocks = state.eventStocks.filter((es) => activeEventIds.has(es.eventId));
    const eventQty = activeEventStocks.reduce((sum, i) => sum + i.qty, 0);
    const eventValue = activeEventStocks.reduce((sum, i) => sum + i.qty * i.hargaJual, 0);

    const totalRevenue = state.transactions.reduce((sum, tx) => sum + tx.totalBayar, 0);

    // Channel totals dynamically covering Gudang Ryani, all Partners, and Event
    const channelEntries: { key: string; label: string; count: number; total: number }[] = [
      { key: 'ryani', label: 'Gudang Ryani (Butik Utama)', count: 0, total: 0 },
      ...state.partners.map((p) => ({
        key: `partner:${p.id}`,
        label: `Mitra ${p.namaMitra}`,
        count: 0,
        total: 0,
      })),
      { key: 'event', label: 'Event & Bazar', count: 0, total: 0 },
    ];

    const paymentMap: Record<PaymentMethod, { count: number; total: number }> = {
      Tunai: { count: 0, total: 0 },
      'Transfer Bank': { count: 0, total: 0 },
      QRIS: { count: 0, total: 0 },
      'Kartu Debit/Kredit': { count: 0, total: 0 },
    };

    for (const tx of state.transactions) {
      if (tx.lokasiTipe === 'Gudang Ryani') {
        channelEntries[0].count += 1;
        channelEntries[0].total += tx.totalBayar;
      } else if (tx.lokasiTipe === 'Event') {
        const evEntry = channelEntries[channelEntries.length - 1];
        evEntry.count += 1;
        evEntry.total += tx.totalBayar;
      } else {
        const matchedPartner = state.partners.find(
          (p) =>
            p.id === tx.lokasiId ||
            p.namaMitra === tx.lokasiId ||
            p.namaMitra === tx.lokasiTipe ||
            `Mitra ${p.namaMitra}` === tx.lokasiNama
        );
        if (matchedPartner) {
          const target = channelEntries.find((e) => e.key === `partner:${matchedPartner.id}`);
          if (target) {
            target.count += 1;
            target.total += tx.totalBayar;
          }
        }
      }

      if (paymentMap[tx.metodePembayaran]) {
        paymentMap[tx.metodePembayaran].count += 1;
        paymentMap[tx.metodePembayaran].total += tx.totalBayar;
      }
    }

    const lowStockItems = state.inventory
      .filter((i) => i.qty <= (i.minStok ?? state.settings.lowStockThreshold))
      .sort((a, b) => a.qty - b.qty);

    const partnerThreshold = state.settings.partnerLowStockThreshold ?? 3;
    const lowPartnerStocks = state.partnerStocks
      .filter((ps) => ps.qty <= partnerThreshold)
      .sort((a, b) => a.qty - b.qty);

    return {
      warehouseTotalQty,
      warehouseAssetValue,
      warehouseSkuCount: state.inventory.length,
      partnerSummaries,
      totalPartnerQty,
      totalPartnerValue,
      activeEventsCount: activeEvents.length,
      eventQty,
      eventValue,
      totalRevenue,
      totalTransactions: state.transactions.length,
      channelEntries,
      paymentMap,
      lowStockItems,
      lowPartnerStocks,
      partnerThreshold,
    };
  }, [state]);

  const paymentMethods: PaymentMethod[] = [
    'Tunai',
    'Transfer Bank',
    'QRIS',
    'Kartu Debit/Kredit',
  ];

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-[#6B6560]">
            <span>Nilai Aset Gudang Ryani</span>
            <Package className="w-4 h-4 text-[#B08D57]" />
          </div>
          <div className="mt-2 font-serif text-2xl font-semibold text-[#1C1917] tabular-nums">
            {formatRupiah(metrics.warehouseAssetValue)}
          </div>
          <div className="mt-2 text-xs text-[#6B6560] tabular-nums">
            {formatNumber(metrics.warehouseTotalQty)} pcs · {formatNumber(metrics.warehouseSkuCount)} SKU
          </div>
        </div>

        <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-[#6B6560]">
            <span>Total Stok di Mitra ({metrics.partnerSummaries.length})</span>
            <Store className="w-4 h-4 text-[#B08D57]" />
          </div>
          <div className="mt-2 font-serif text-2xl font-semibold text-[#1C1917] tabular-nums">
            {formatNumber(metrics.totalPartnerQty)} pcs
          </div>
          <div className="mt-2 text-xs text-[#6B6560] tabular-nums truncate">
            Nilai: {formatRupiah(metrics.totalPartnerValue)}
          </div>
        </div>

        <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-[#6B6560]">
            <span>Stok Event Aktif</span>
            <CalendarDays className="w-4 h-4 text-[#B08D57]" />
          </div>
          <div className="mt-2 font-serif text-2xl font-semibold text-[#1C1917] tabular-nums">
            {formatNumber(metrics.eventQty)} pcs
          </div>
          <div className="mt-2 text-xs text-[#6B6560] tabular-nums">
            {metrics.activeEventsCount} event aktif · {formatRupiah(metrics.eventValue)}
          </div>
        </div>

        <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5">
          <div className="flex items-center justify-between text-xs text-[#6B6560]">
            <span>Pendapatan Bersih (Net)</span>
            <TrendingUp className="w-4 h-4 text-[#B08D57]" />
          </div>
          <div className="mt-2 font-serif text-2xl font-semibold text-[#1C1917] tabular-nums">
            {formatRupiah(metrics.totalRevenue)}
          </div>
          <div className="mt-2 text-xs text-[#6B6560] tabular-nums">
            {formatNumber(metrics.totalTransactions)} catatan transaksi &amp; retur
          </div>
        </div>
      </section>

      {/* Ringkasan Stok per Mitra */}
      <section className="ryani-surface border border-[#E6E0D6] rounded-lg p-5">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E6E0D6]">
          <h2 className="font-serif text-lg font-semibold text-[#1C1917]">
            Sebaran Stok per Mitra Distribusi
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('partners')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#937343] hover:text-[#1C1917]"
          >
            <span>Kelola Stok &amp; Tambah Mitra</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {metrics.partnerSummaries.map(({ partner, qty, value }) => (
            <div
              key={partner.id}
              className="border border-[#E6E0D6] bg-[#FAF8F5]/60 rounded-md px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1C1917] truncate">
                  {partner.namaMitra}
                </p>
                <p className="text-xs text-[#6B6560]">
                  {partner.kodeMitra} · {partner.aktif ? 'Aktif' : 'Nonaktif'}
                </p>
              </div>
              <div className="text-right tabular-nums shrink-0">
                <p className="text-sm font-semibold text-[#1C1917]">{formatNumber(qty)} pcs</p>
                <p className="text-xs text-[#6B6560]">{formatRupiah(value)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Revenue per Channel & Payment Method Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 ryani-surface border border-[#E6E0D6] rounded-lg p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E6E0D6]">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                Pendapatan Bersih per Kanal Penjualan
              </h2>
              <p className="text-xs text-[#6B6560] mt-0.5 tabular-nums">
                Total Net: {formatRupiah(metrics.totalRevenue)}
              </p>
            </div>
            <TrendingUp className="w-5 h-5 text-[#B08D57] shrink-0" />
          </div>

          <div className="mt-5 space-y-4">
            {metrics.channelEntries.map((ch) => {
              const pct =
                metrics.totalRevenue > 0
                  ? Math.max(0, Math.round((ch.total / metrics.totalRevenue) * 100))
                  : 0;
              return (
                <div key={ch.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm gap-2">
                    <span className="font-medium text-[#1C1917]">{ch.label}</span>
                    <span className="tabular-nums font-semibold text-[#1C1917]">
                      {formatRupiah(ch.total)}{' '}
                      <span className="text-xs font-normal text-[#6B6560]">
                        ({ch.count} trx · {pct}%)
                      </span>
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#FAF8F5] border border-[#E6E0D6]/70 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#B08D57] transition-all duration-300"
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 ryani-surface border border-[#E6E0D6] rounded-lg p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E6E0D6]">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                Rekap Metode Pembayaran
              </h2>
              <p className="text-xs text-[#6B6560] mt-0.5">
                Distribusi transaksi bersih lintas pembayaran
              </p>
            </div>
            <CreditCard className="w-5 h-5 text-[#B08D57] shrink-0" />
          </div>

          <div className="mt-4 divide-y divide-[#E6E0D6]">
            {paymentMethods.map((method) => {
              const stat = metrics.paymentMap[method];
              return (
                <div key={method} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-[#1C1917]">{method}</p>
                    <p className="text-xs text-[#6B6560] tabular-nums">
                      {formatNumber(stat.count)} transaksi
                    </p>
                  </div>
                  <div className="text-right font-semibold text-sm text-[#1C1917] tabular-nums">
                    {formatRupiah(stat.total)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Low Stock Alerts (Gudang & Mitra) + Recent Mutations */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 ryani-surface border border-[#E6E0D6] rounded-lg p-6 flex flex-col space-y-5">
          <div>
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E6E0D6]">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#B45309]" />
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  Stok Menipis Gudang &amp; Mitra
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#937343] hover:text-[#1C1917] whitespace-nowrap shrink-0"
              >
                <span>Gudang</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {metrics.lowStockItems.length === 0 ? (
              <p className="py-4 text-xs text-[#6B6560]">Stok Gudang Ryani dalam level aman.</p>
            ) : (
              <div className="mt-2 divide-y divide-[#E6E0D6]">
                {metrics.lowStockItems.slice(0, 4).map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1C1917] truncate">
                        {item.namaItem}
                      </p>
                      <p className="text-xs text-[#6B6560]">
                        Gudang Ryani · Size {item.size}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold tabular-nums shrink-0 ${
                        item.qty === 0 ? 'text-[#9F5A62]' : 'text-[#B45309]'
                      }`}
                    >
                      {item.qty} pcs
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-[#E6E0D6]">
            <div className="flex items-center justify-between gap-3 mb-2">
              <span className="text-xs font-semibold text-[#6B6560] uppercase tracking-wider">
                Menipis / Habis di Mitra (&le; {metrics.partnerThreshold} pcs)
              </span>
              <button
                type="button"
                onClick={() => onNavigate('partners')}
                className="text-xs font-medium text-[#937343] hover:text-[#1C1917]"
              >
                Lihat Mitra
              </button>
            </div>
            {metrics.lowPartnerStocks.length === 0 ? (
              <p className="py-2 text-xs text-[#6B6560]">Seluruh stok mitra dalam kondisi aman.</p>
            ) : (
              <div className="divide-y divide-[#E6E0D6]">
                {metrics.lowPartnerStocks.slice(0, 4).map((ps) => (
                  <div key={ps.id} className="py-2 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#1C1917] truncate">{ps.namaItem}</p>
                      <p className="text-[11px] text-[#6B6560]">
                        Mitra {ps.mitra} · Size {ps.size}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold tabular-nums shrink-0 ${
                        ps.qty === 0 ? 'text-[#9F5A62]' : 'text-[#B45309]'
                      }`}
                    >
                      {ps.qty === 0 ? 'Habis (0)' : `${ps.qty} pcs`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 ryani-surface border border-[#E6E0D6] rounded-lg p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E6E0D6]">
            <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
              Riwayat Mutasi Terbaru
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('mutations')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#937343] hover:text-[#1C1917] whitespace-nowrap shrink-0"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {state.mutations.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#6B6560]">
              Belum ada aktivitas mutasi barang yang tercatat.
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                    <th className="text-left py-2 pr-3 font-medium">Waktu</th>
                    <th className="text-left py-2 px-3 font-medium">Aktivitas</th>
                    <th className="text-left py-2 px-3 font-medium">Produk</th>
                    <th className="text-right py-2 pl-3 font-medium">Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E0D6]">
                  {state.mutations.slice(0, 7).map((mut) => (
                    <tr key={mut.id} className="hover:bg-[#FAF8F5]/70">
                      <td className="py-2.5 pr-3 text-xs text-[#6B6560] whitespace-nowrap tabular-nums">
                        {formatDateTime(mut.tanggal)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-[#1C1917] text-xs">{mut.jenis}</div>
                        <div className="text-[11px] text-[#6B6560]">
                          {mut.dariLokasi} → {mut.keLokasi}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-xs font-medium text-[#1C1917]">{mut.namaItem}</div>
                        <div className="text-[11px] text-[#6B6560]">
                          {mut.varian} · Size {mut.size}
                        </div>
                      </td>
                      <td className="py-2.5 pl-3 text-right font-semibold tabular-nums text-xs">
                        {mut.qty} pcs
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
