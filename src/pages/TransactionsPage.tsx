import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Edit3,
  Receipt,
  RotateCcw,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { EditTransactionDateModal } from '../components/transactions/EditTransactionDateModal';
import { EditTransactionModal } from '../components/transactions/EditTransactionModal';
import { SaleReturnModal } from '../components/transactions/SaleReturnModal';
import { useStore } from '../context/StoreContext';
import { SaleTransaction, TransactionKind } from '../types';
import { formatDateTime, formatNumber, formatRupiah, toYmdDate } from '../utils/format';

interface TransactionsPageProps {
  onOpenReceipt: (tx: SaleTransaction) => void;
  onNavigatePos: () => void;
}

export const TransactionsPage: React.FC<TransactionsPageProps> = ({
  onOpenReceipt,
  onNavigatePos,
}) => {
  const { state, updateTransactionDate, editSaleTransaction, processSaleReturn, addToast } =
    useStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('Semua');
  const [kindFilter, setKindFilter] = useState<'Semua' | TransactionKind>('Semua');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [dateEditTx, setDateEditTx] = useState<SaleTransaction | null>(null);
  const [editTx, setEditTx] = useState<SaleTransaction | null>(null);
  const [saleReturnTx, setSaleReturnTx] = useState<SaleTransaction | null>(null);

  const locationOptions = useMemo(() => {
    const opts: { value: string; label: string }[] = [
      { value: 'Semua', label: 'Semua Kanal / Lokasi' },
      { value: 'ryani', label: 'Gudang Ryani' },
      ...state.partners.map((p) => ({
        value: `partner:${p.id}`,
        label: `Mitra ${p.namaMitra}`,
      })),
    ];
    state.events.forEach((ev) => {
      opts.push({
        value: `event:${ev.id}`,
        label: `Event: ${ev.namaEvent} (${ev.status})`,
      });
    });
    return opts;
  }, [state.partners, state.events]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.transactions.filter((tx) => {
      const txYmd = toYmdDate(tx.tanggal);
      if (startDate && txYmd < startDate) return false;
      if (endDate && txYmd > endDate) return false;

      if (locationFilter !== 'Semua') {
        if (locationFilter === 'ryani' && tx.lokasiTipe !== 'Gudang Ryani') return false;
        if (locationFilter.startsWith('event:')) {
          const evId = locationFilter.replace('event:', '');
          if (!(tx.lokasiTipe === 'Event' && tx.lokasiId === evId)) return false;
        } else if (locationFilter.startsWith('partner:')) {
          const partnerId = locationFilter.replace('partner:', '');
          const partner = state.partners.find((p) => p.id === partnerId);
          const matchPartner =
            tx.lokasiId === partnerId ||
            (partner &&
              (tx.lokasiId === partner.namaMitra ||
                tx.lokasiTipe === partner.namaMitra ||
                tx.lokasiNama === `Mitra ${partner.namaMitra}`));
          if (!matchPartner) return false;
        }
      }

      const txKind: TransactionKind =
        tx.jenisTransaksi === 'Retur Penjualan' || tx.totalBayar < 0
          ? 'Retur Penjualan'
          : 'Penjualan';
      if (kindFilter !== 'Semua' && txKind !== kindFilter) return false;

      if (!q) return true;
      return (
        tx.noTransaksi.toLowerCase().includes(q) ||
        tx.namaKasir.toLowerCase().includes(q) ||
        tx.lokasiNama.toLowerCase().includes(q) ||
        tx.metodePembayaran.toLowerCase().includes(q) ||
        tx.items.some(
          (i) =>
            i.namaItem.toLowerCase().includes(q) ||
            i.kodeItem.toLowerCase().includes(q) ||
            i.varian.toLowerCase().includes(q)
        )
      );
    });
  }, [
    state.transactions,
    state.partners,
    searchQuery,
    locationFilter,
    kindFilter,
    startDate,
    endDate,
  ]);

  const summary = useMemo(() => {
    let salesCount = 0;
    let returnCount = 0;
    let netTotal = 0;
    let returnAmount = 0;
    let totalDiscount = 0;
    filteredTransactions.forEach((tx) => {
      const isReturn = tx.jenisTransaksi === 'Retur Penjualan' || tx.totalBayar < 0;
      totalDiscount += Number(tx.diskon || 0);
      if (isReturn) {
        returnCount += 1;
        returnAmount += Math.abs(tx.totalBayar);
      } else {
        salesCount += 1;
      }
      netTotal += tx.totalBayar;
    });
    return { salesCount, returnCount, netTotal, returnAmount, totalDiscount };
  }, [filteredTransactions]);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
          <span className="text-xs text-[#6B6560]">Catatan Transaksi Penjualan</span>
          <div className="mt-1 font-serif text-2xl font-semibold text-[#1C1917] tabular-nums">
            {formatNumber(summary.salesCount)} Nota
          </div>
        </div>
        <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
          <span className="text-xs text-[#6B6560]">Total Retur Penjualan</span>
          <div className="mt-1 font-serif text-2xl font-semibold text-[#9F5A62] tabular-nums">
            {formatNumber(summary.returnCount)} Retur · -{formatRupiah(summary.returnAmount)}
          </div>
        </div>
        <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
          <span className="text-xs text-[#6B6560]">Nilai Transaksi Bersih (Filter)</span>
          <div className="mt-1 font-serif text-2xl font-semibold text-[#1C1917] tabular-nums">
            {formatRupiah(summary.netTotal)}
          </div>
          {summary.totalDiscount !== 0 && (
            <span className="text-[11px] text-[#937343] tabular-nums block mt-0.5">
              Total diskon: {summary.totalDiscount > 0 ? `-${formatRupiah(summary.totalDiscount)}` : formatRupiah(summary.totalDiscount)}
            </span>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6E0D6]">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
              Daftar Riwayat &amp; Retur Transaksi
            </h2>
            <p className="text-xs text-[#6B6560] mt-0.5">
              Kelola edit item transaksi, ubah tanggal, proses retur pelanggan, dan cetak ulang struk
              58mm/80mm.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigatePos}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <ShoppingBag className="w-4 h-4 text-[#B08D57]" />
            <span>Transaksi Baru (POS)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-[#6B6560] mb-1">Cari Transaksi</label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="No. struk, produk, kasir, atau lokasi..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#6B6560] mb-1">Kanal / Lokasi</label>
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            >
              {locationOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#6B6560] mb-1">Jenis</label>
            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as 'Semua' | TransactionKind)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            >
              <option value="Semua">Semua Jenis</option>
              <option value="Penjualan">Penjualan</option>
              <option value="Retur Penjualan">Retur Penjualan</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-[#6B6560] mb-1">Dari</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-2 py-2 text-xs tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#6B6560] mb-1">Sampai</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-2 py-2 text-xs tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
          </div>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden space-y-3 pt-2 border-t border-[#E6E0D6]">
          {filteredTransactions.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#6B6560]">
              Tidak ada transaksi yang sesuai dengan filter.
            </div>
          ) : (
            filteredTransactions.map((tx) => {
              const isReturn = tx.jenisTransaksi === 'Retur Penjualan' || tx.totalBayar < 0;
              const hasReturnable =
                !isReturn && tx.items.some((it) => it.qty - (it.qtyDiretur || 0) > 0);
              return (
                <div
                  key={tx.id}
                  className="bg-white border border-[#E6E0D6] rounded-lg p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-semibold text-[#1C1917]">
                        {tx.noTransaksi}
                      </span>
                      <p className="text-[11px] text-[#6B6560] tabular-nums mt-0.5">
                        {formatDateTime(tx.tanggal)}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold rounded border whitespace-nowrap ${
                        isReturn
                          ? 'bg-[#FDF4F4] border-[#EBCFD1] text-[#9F5A62]'
                          : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                      }`}
                    >
                      {isReturn ? 'Retur' : 'Penjualan'}
                    </span>
                  </div>

                  <div className="text-xs text-[#44403C] space-y-1">
                    <p>
                      <span className="text-[#6B6560]">Lokasi:</span>{' '}
                      <span className="font-medium text-[#1C1917]">{tx.lokasiNama}</span> ·{' '}
                      {tx.namaKasir}
                    </p>
                    <p className="text-[#6B6560]">
                      {tx.items.map((i) => `${i.namaItem} (${i.qty})`).join(', ')}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#E6E0D6]">
                    <div>
                      <span className="text-[11px] text-[#6B6560] block">
                        {tx.metodePembayaran}
                        {tx.diskon > 0 ? ` · Diskon -${formatRupiah(tx.diskon)}` : ''}
                      </span>
                      <span
                        className={`text-sm font-bold tabular-nums ${
                          tx.totalBayar < 0 ? 'text-[#9F5A62]' : 'text-[#1C1917]'
                        }`}
                      >
                        {formatRupiah(tx.totalBayar)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {!isReturn && (
                        <button
                          type="button"
                          onClick={() => setEditTx(tx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#F5EFE6] border border-[#E6E0D6] rounded"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#937343]" />
                          <span>Edit</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDateEditTx(tx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#FAF8F5] border border-[#E6E0D6] rounded"
                      >
                        <CalendarClock className="w-3.5 h-3.5 text-[#B08D57]" />
                        <span>Tanggal</span>
                      </button>
                      {hasReturnable && (
                        <button
                          type="button"
                          onClick={() => setSaleReturnTx(tx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#9F5A62] bg-[#FDF4F4] border border-[#EBCFD1] rounded"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Retur</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(tx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-[#E6E0D6] rounded"
                      >
                        <Receipt className="w-3.5 h-3.5 text-[#B08D57]" />
                        <span>Struk</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto border-t border-[#E6E0D6] pt-2">
          {filteredTransactions.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#6B6560]">
              Tidak ada data transaksi yang sesuai dengan pencarian saat ini.
            </div>
          ) : (
            <table className="w-full text-sm border-collapse min-w-[1020px]">
              <thead>
                <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                  <th className="py-3 pr-3 text-left font-medium">No. Transaksi</th>
                  <th className="py-3 px-3 text-left font-medium">Jenis &amp; Status</th>
                  <th className="py-3 px-3 text-left font-medium">Tanggal &amp; Jam</th>
                  <th className="py-3 px-3 text-left font-medium">Lokasi / Kanal</th>
                  <th className="py-3 px-3 text-left font-medium">Kasir</th>
                  <th className="py-3 px-3 text-left font-medium">Rincian Item</th>
                  <th className="py-3 px-3 text-left font-medium">Metode</th>
                  <th className="py-3 px-3 text-right font-medium">Diskon</th>
                  <th className="py-3 px-3 text-right font-medium">Total</th>
                  <th className="py-3 pl-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E0D6]">
                {filteredTransactions.map((tx) => {
                  const isReturn = tx.jenisTransaksi === 'Retur Penjualan' || tx.totalBayar < 0;
                  const totalQty = tx.items.reduce((s, i) => s + i.qty, 0);
                  const hasReturnable =
                    !isReturn && tx.items.some((it) => it.qty - (it.qtyDiretur || 0) > 0);
                  return (
                    <tr key={tx.id} className="hover:bg-[#FAF8F5]/80">
                      <td className="py-3 pr-3 font-mono text-xs font-medium text-[#1C1917] whitespace-nowrap">
                        {tx.noTransaksi}
                        {tx.referensiTransaksiAsal && (
                          <span className="block text-[10.5px] font-sans text-[#6B6560]">
                            Asal: {tx.referensiTransaksiAsal}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded border ${
                            isReturn
                              ? 'bg-[#FDF4F4] border-[#EBCFD1] text-[#9F5A62]'
                              : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                          }`}
                        >
                          {isReturn ? 'Retur Penjualan' : 'Penjualan'}
                        </span>
                        {!isReturn && tx.statusRetur && tx.statusRetur !== 'Normal' && (
                          <span className="block text-[10.5px] text-[#B45309] mt-0.5">
                            {tx.statusRetur}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-[#44403C] whitespace-nowrap tabular-nums">
                        {formatDateTime(tx.tanggal)}
                      </td>
                      <td className="py-3 px-3 text-xs text-[#1C1917]">{tx.lokasiNama}</td>
                      <td className="py-3 px-3 text-xs text-[#44403C]">{tx.namaKasir}</td>
                      <td className="py-3 px-3 text-xs text-[#44403C]">
                        <div className="font-medium text-[#1C1917] tabular-nums">
                          {totalQty} pcs ({tx.items.length} item)
                        </div>
                        <div className="text-[11px] text-[#6B6560] truncate max-w-[210px]">
                          {tx.items.map((i) => `${i.namaItem} (${i.qty})`).join(', ')}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <div className="font-medium text-[#1C1917]">{tx.metodePembayaran}</div>
                        {tx.referensiPembayaran && (
                          <div className="text-[11px] text-[#6B6560] truncate max-w-[140px]">
                            {tx.referensiPembayaran}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right text-xs tabular-nums whitespace-nowrap">
                        {tx.diskon > 0 ? (
                          <span className="font-medium text-[#937343]">
                            -{formatRupiah(tx.diskon)}
                          </span>
                        ) : tx.diskon < 0 ? (
                          <span className="text-[#6B6560]">
                            +{formatRupiah(Math.abs(tx.diskon))}
                          </span>
                        ) : (
                          <span className="text-[#6B6560]">Rp 0</span>
                        )}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-semibold tabular-nums whitespace-nowrap ${
                          tx.totalBayar < 0 ? 'text-[#9F5A62]' : 'text-[#1C1917]'
                        }`}
                      >
                        {formatRupiah(tx.totalBayar)}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {!isReturn && (
                            <button
                              type="button"
                              onClick={() => setEditTx(tx)}
                              title="Edit Lengkap Transaksi & Item"
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#1C1917] bg-[#F5EFE6] border border-[#E6E0D6] hover:bg-[#EDE4D6] rounded transition-colors whitespace-nowrap"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#937343]" />
                              <span>Edit</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDateEditTx(tx)}
                            title="Ubah Tanggal Transaksi"
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#1C1917] bg-[#FAF8F5] border border-[#E6E0D6] hover:bg-[#F5EFE6] rounded transition-colors whitespace-nowrap"
                          >
                            <CalendarClock className="w-3.5 h-3.5 text-[#B08D57]" />
                            <span>Tanggal</span>
                          </button>
                          {hasReturnable && (
                            <button
                              type="button"
                              onClick={() => setSaleReturnTx(tx)}
                              title="Retur Penjualan"
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#9F5A62] bg-[#FDF4F4] border border-[#EBCFD1] hover:bg-[#F9E8E8] rounded transition-colors whitespace-nowrap"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Retur</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(tx)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#1C1917] bg-white border border-[#E6E0D6] hover:bg-[#FAF8F5] rounded transition-colors whitespace-nowrap"
                          >
                            <Receipt className="w-3.5 h-3.5 text-[#B08D57]" />
                            <span>Struk</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modals */}
      <EditTransactionDateModal
        transaction={dateEditTx}
        onClose={() => setDateEditTx(null)}
        onSave={async (txId, newIsoDate) => {
          const res = await updateTransactionDate(txId, newIsoDate);
          addToast({
            type: res.success ? 'success' : 'error',
            title: res.success ? 'Tanggal Diperbarui' : 'Gagal Mengubah Tanggal',
            description: res.message,
          });
        }}
      />

      <EditTransactionModal
        transaction={editTx}
        state={state}
        onClose={() => setEditTx(null)}
        onSave={(payload) => {
          const res = editSaleTransaction(payload);
          addToast({
            type: res.success ? 'success' : 'error',
            title: res.success ? 'Transaksi Diperbarui' : 'Gagal Mengubah Transaksi',
            description: res.message,
          });
          return res.success;
        }}
      />

      <SaleReturnModal
        transaction={saleReturnTx}
        cashiers={state.cashiers}
        onClose={() => setSaleReturnTx(null)}
        onConfirmReturn={(payload) => {
          const res = processSaleReturn(payload);
          addToast({
            type: res.success ? 'success' : 'error',
            title: res.success ? 'Retur Penjualan Tercatat' : 'Retur Gagal',
            description: res.message,
          });
        }}
      />
    </div>
  );
};
