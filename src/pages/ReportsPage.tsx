import React, { useMemo, useState } from 'react';
import { CalendarClock, Edit3, FileText, Printer, Receipt, RotateCcw } from 'lucide-react';
import { EditTransactionDateModal } from '../components/transactions/EditTransactionDateModal';
import { EditTransactionModal } from '../components/transactions/EditTransactionModal';
import { SaleReturnModal } from '../components/transactions/SaleReturnModal';
import { useStore } from '../context/StoreContext';
import { PaymentMethod, SaleTransaction, TransactionKind } from '../types';
import { formatDateTime, formatNumber, formatRupiah, toYmdDate } from '../utils/format';

interface ReportsPageProps {
  onOpenReceipt: (tx: SaleTransaction) => void;
  onPrintA4Report: (reportPayload: {
    transactions: SaleTransaction[];
    startDate: string;
    endDate: string;
    locationLabel: string;
    cashierLabel: string;
    paymentLabel: string;
    paymentBreakdown: Record<PaymentMethod, { count: number; total: number }>;
    grossSales: number;
    salesSubtotalBeforeDiscount: number;
    returnTotal: number;
    totalDiscount: number;
    netSubtotal: number;
    discountedTxCount: number;
    totalRevenue: number;
    totalItemsSold: number;
  }) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'Tunai',
  'Transfer Bank',
  'QRIS',
  'Kartu Debit/Kredit',
];

export const ReportsPage: React.FC<ReportsPageProps> = ({
  onOpenReceipt,
  onPrintA4Report,
}) => {
  const { state, updateTransactionDate, processSaleReturn, editSaleTransaction, addToast } =
    useStore();

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [locationFilter, setLocationFilter] = useState('Semua');
  const [cashierFilter, setCashierFilter] = useState('Semua');
  const [paymentFilter, setPaymentFilter] = useState<'Semua' | PaymentMethod>('Semua');
  const [kindFilter, setKindFilter] = useState<'Semua' | TransactionKind>('Semua');

  const [dateEditTx, setDateEditTx] = useState<SaleTransaction | null>(null);
  const [editTx, setEditTx] = useState<SaleTransaction | null>(null);
  const [saleReturnTx, setSaleReturnTx] = useState<SaleTransaction | null>(null);

  const locationOptions = useMemo(() => {
    const opts: { value: string; label: string }[] = [
      { value: 'Semua', label: 'Semua Lokasi / Kanal' },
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
    return state.transactions.filter((tx) => {
      const txYmd = toYmdDate(tx.tanggal);
      if (startDate && txYmd < startDate) return false;
      if (endDate && txYmd > endDate) return false;

      if (locationFilter !== 'Semua') {
        if (locationFilter.startsWith('event:')) {
          const evId = locationFilter.replace('event:', '');
          if (!(tx.lokasiTipe === 'Event' && tx.lokasiId === evId)) return false;
        } else if (locationFilter === 'ryani') {
          if (tx.lokasiTipe !== 'Gudang Ryani') return false;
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

      if (cashierFilter !== 'Semua' && tx.kasirId !== cashierFilter) return false;
      if (paymentFilter !== 'Semua' && tx.metodePembayaran !== paymentFilter) return false;

      const txKind: TransactionKind =
        tx.jenisTransaksi === 'Retur Penjualan' || tx.totalBayar < 0
          ? 'Retur Penjualan'
          : 'Penjualan';
      if (kindFilter !== 'Semua' && txKind !== kindFilter) return false;

      return true;
    });
  }, [
    state.transactions,
    state.partners,
    startDate,
    endDate,
    locationFilter,
    cashierFilter,
    paymentFilter,
    kindFilter,
  ]);

  const summary = useMemo(() => {
    const paymentBreakdown: Record<PaymentMethod, { count: number; total: number }> = {
      Tunai: { count: 0, total: 0 },
      'Transfer Bank': { count: 0, total: 0 },
      QRIS: { count: 0, total: 0 },
      'Kartu Debit/Kredit': { count: 0, total: 0 },
    };

    let grossSales = 0;
    let salesSubtotalBeforeDiscount = 0;
    let returnTotal = 0;
    let totalDiscount = 0;
    let netSubtotal = 0;
    let discountedTxCount = 0;
    let totalItemsSold = 0;

    for (const tx of filteredTransactions) {
      const isReturn = tx.jenisTransaksi === 'Retur Penjualan' || tx.totalBayar < 0;
      const qtySum = tx.items.reduce((s, i) => s + i.qty, 0);
      const txDiskon = Number(tx.diskon || 0);
      const txSubtotal = Number(tx.subtotal || 0);

      totalDiscount += txDiskon;
      netSubtotal += txSubtotal;

      if (isReturn) {
        returnTotal += Math.abs(tx.totalBayar);
        totalItemsSold -= qtySum;
      } else {
        grossSales += tx.totalBayar;
        salesSubtotalBeforeDiscount += txSubtotal;
        totalItemsSold += qtySum;
        if (txDiskon > 0) {
          discountedTxCount += 1;
        }
      }

      if (paymentBreakdown[tx.metodePembayaran]) {
        paymentBreakdown[tx.metodePembayaran].count += 1;
        paymentBreakdown[tx.metodePembayaran].total += tx.totalBayar;
      }
    }

    return {
      paymentBreakdown,
      grossSales,
      salesSubtotalBeforeDiscount,
      returnTotal,
      totalDiscount,
      netSubtotal,
      discountedTxCount,
      totalRevenue: grossSales - returnTotal,
      totalItemsSold,
    };
  }, [filteredTransactions]);

  const applyDatePreset = (preset: 'today' | '7days' | 'month' | 'all') => {
    const today = new Date();
    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
      return;
    }
    const end = toYmdDate(today);
    if (preset === 'today') {
      setStartDate(end);
      setEndDate(end);
    } else if (preset === '7days') {
      const start = new Date(today);
      start.setDate(start.getDate() - 6);
      setStartDate(toYmdDate(start));
      setEndDate(end);
    } else {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      setStartDate(toYmdDate(start));
      setEndDate(end);
    }
  };

  const handlePrintPdf = () => {
    if (filteredTransactions.length === 0) {
      addToast({
        type: 'warning',
        title: 'Data Laporan Kosong',
        description:
          'Tidak ada transaksi yang sesuai filter tanggal atau lokasi saat ini. Ubah filter terlebih dahulu sebelum mencetak PDF.',
      });
      return;
    }

    const locationLabel =
      locationOptions.find((o) => o.value === locationFilter)?.label || 'Semua Lokasi';
    const cashierLabel =
      cashierFilter === 'Semua'
        ? 'Semua Kasir'
        : state.cashiers.find((c) => c.id === cashierFilter)?.namaKasir || 'Semua Kasir';
    const paymentLabel = paymentFilter === 'Semua' ? 'Semua Metode' : paymentFilter;

    onPrintA4Report({
      transactions: filteredTransactions,
      startDate,
      endDate,
      locationLabel,
      cashierLabel,
      paymentLabel,
      paymentBreakdown: summary.paymentBreakdown,
      grossSales: summary.grossSales,
      salesSubtotalBeforeDiscount: summary.salesSubtotalBeforeDiscount,
      returnTotal: summary.returnTotal,
      totalDiscount: summary.totalDiscount,
      netSubtotal: summary.netSubtotal,
      discountedTxCount: summary.discountedTxCount,
      totalRevenue: summary.totalRevenue,
      totalItemsSold: summary.totalItemsSold,
    });
  };

  return (
    <div className="space-y-6">
      {/* Filter Panel */}
      <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6E0D6]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#6B6560] mr-1">Rentang Cepat:</span>
            <button
              type="button"
              onClick={() => applyDatePreset('today')}
              className="px-2.5 py-1 text-xs bg-[#FAF8F5] border border-[#E6E0D6] rounded hover:bg-[#F5EFE6]"
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => applyDatePreset('7days')}
              className="px-2.5 py-1 text-xs bg-[#FAF8F5] border border-[#E6E0D6] rounded hover:bg-[#F5EFE6]"
            >
              7 Hari
            </button>
            <button
              type="button"
              onClick={() => applyDatePreset('month')}
              className="px-2.5 py-1 text-xs bg-[#FAF8F5] border border-[#E6E0D6] rounded hover:bg-[#F5EFE6]"
            >
              Bulan Ini
            </button>
            <button
              type="button"
              onClick={() => applyDatePreset('all')}
              className="px-2.5 py-1 text-xs bg-[#FAF8F5] border border-[#E6E0D6] rounded hover:bg-[#F5EFE6]"
            >
              Semua Waktu
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Printer className="w-4 h-4 text-[#B08D57]" />
            <span>Cetak Laporan PDF (A4)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#6B6560] mb-1">Tanggal Mulai</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6B6560] mb-1">Tanggal Akhir</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6B6560] mb-1">Lokasi / Kanal</label>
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
            <label className="block text-xs font-medium text-[#6B6560] mb-1">Nama Kasir</label>
            <select
              value={cashierFilter}
              onChange={(e) => setCashierFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            >
              <option value="Semua">Semua Kasir</option>
              {state.cashiers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.namaKasir}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6B6560] mb-1">
              Metode Pembayaran
            </label>
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as 'Semua' | PaymentMethod)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            >
              <option value="Semua">Semua Metode</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6B6560] mb-1">
              Jenis Transaksi
            </label>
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
        </div>
      </div>

      {/* Ringkasan Penjualan Bersih, Diskon & Retur */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
          <span className="text-xs text-[#6B6560]">Penjualan Kotor (Bruto)</span>
          <div className="mt-1 font-serif text-xl font-semibold text-[#1C1917] tabular-nums">
            {formatRupiah(summary.grossSales)}
          </div>
          <span className="text-[11px] text-[#6B6560] tabular-nums block mt-0.5">
            Subtotal awal: {formatRupiah(summary.salesSubtotalBeforeDiscount)}
          </span>
        </div>
        <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
          <span className="text-xs text-[#6B6560]">Total Diskon</span>
          <div className="mt-1 font-serif text-xl font-semibold text-[#937343] tabular-nums">
            {summary.totalDiscount > 0
              ? `-${formatRupiah(summary.totalDiscount)}`
              : summary.totalDiscount < 0
              ? `+${formatRupiah(Math.abs(summary.totalDiscount))}`
              : 'Rp 0'}
          </div>
          <span className="text-[11px] text-[#6B6560] tabular-nums block mt-0.5">
            {formatNumber(summary.discountedTxCount)} transaksi berdiskon
          </span>
        </div>
        <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
          <span className="text-xs text-[#6B6560]">Total Retur Penjualan</span>
          <div className="mt-1 font-serif text-xl font-semibold text-[#9F5A62] tabular-nums">
            -{formatRupiah(summary.returnTotal)}
          </div>
        </div>
        <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
          <span className="text-xs text-[#6B6560]">Item Terjual Bersih</span>
          <div className="mt-1 font-serif text-xl font-semibold text-[#1C1917] tabular-nums">
            {formatNumber(summary.totalItemsSold)} Pcs{' '}
            <span className="text-xs font-sans font-normal text-[#6B6560]">
              ({filteredTransactions.length} catatan)
            </span>
          </div>
        </div>
        <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4 sm:col-span-2 lg:col-span-1">
          <span className="text-xs text-[#6B6560]">Pendapatan Bersih (Net)</span>
          <div className="mt-1 font-serif text-2xl font-bold text-[#1C1917] tabular-nums">
            {formatRupiah(summary.totalRevenue)}
          </div>
        </div>
      </div>

      {/* Rekap Subtotal per Metode Pembayaran */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {PAYMENT_METHODS.map((method) => (
          <div key={method} className="ryani-surface border border-[#E6E0D6] rounded-lg px-4 py-3.5">
            <span className="text-xs text-[#6B6560]">{method}</span>
            <div className="mt-1 text-base font-semibold text-[#1C1917] tabular-nums">
              {formatRupiah(summary.paymentBreakdown[method].total)}
            </div>
            <span className="text-[11px] text-[#6B6560] tabular-nums">
              {formatNumber(summary.paymentBreakdown[method].count)} transaksi
            </span>
          </div>
        ))}
      </div>

      {/* Tabel Rincian Transaksi */}
      <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5">
        <div className="flex items-center gap-2 pb-3 border-b border-[#E6E0D6]">
          <FileText className="w-4 h-4 text-[#B08D57]" />
          <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
            Rincian Transaksi &amp; Retur Penjualan
          </h2>
        </div>

        <div className="overflow-x-auto pt-2">
          {filteredTransactions.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#6B6560]">
              Tidak ada data transaksi yang sesuai dengan filter laporan saat ini.
            </div>
          ) : (
            <table className="w-full text-sm border-collapse min-w-[1120px]">
              <thead>
                <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                  <th className="py-3 pr-3 text-left font-medium">No. Transaksi</th>
                  <th className="py-3 px-3 text-left font-medium">Jenis</th>
                  <th className="py-3 px-3 text-left font-medium">Tanggal &amp; Jam</th>
                  <th className="py-3 px-3 text-left font-medium">Lokasi / Kanal</th>
                  <th className="py-3 px-3 text-left font-medium">Kasir</th>
                  <th className="py-3 px-3 text-left font-medium">Rincian Item</th>
                  <th className="py-3 px-3 text-left font-medium">Metode</th>
                  <th className="py-3 px-3 text-right font-medium">Subtotal</th>
                  <th className="py-3 px-3 text-right font-medium">Diskon (Nominal)</th>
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
                          className={`font-semibold ${
                            isReturn ? 'text-[#9F5A62]' : 'text-[#15803D]'
                          }`}
                        >
                          {isReturn ? 'Retur Penjualan' : 'Penjualan'}
                        </span>
                        {!isReturn && tx.statusRetur && tx.statusRetur !== 'Normal' && (
                          <span className="block text-[10.5px] text-[#B45309]">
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
                        <div className="text-[11px] text-[#6B6560] truncate max-w-[200px]">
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
                      <td
                        className={`py-3 px-3 text-right tabular-nums whitespace-nowrap text-xs ${
                          tx.subtotal < 0 ? 'text-[#9F5A62]' : 'text-[#44403C]'
                        }`}
                      >
                        {formatRupiah(tx.subtotal)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap text-xs">
                        {tx.diskon > 0 ? (
                          <span className="font-semibold text-[#937343]">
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
              <tfoot>
                <tr className="border-t-2 border-[#E6E0D6] bg-[#FAF8F5]/80 text-xs font-semibold text-[#1C1917]">
                  <td colSpan={7} className="py-3 pr-3 text-right">
                    Total Rekap ({filteredTransactions.length} catatan ·{' '}
                    {formatNumber(summary.totalItemsSold)} pcs bersih):
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                    {formatRupiah(summary.netSubtotal)}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap text-[#937343]">
                    {summary.totalDiscount > 0
                      ? `-${formatRupiah(summary.totalDiscount)}`
                      : summary.totalDiscount < 0
                      ? `+${formatRupiah(Math.abs(summary.totalDiscount))}`
                      : 'Rp 0'}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap font-bold">
                    {formatRupiah(summary.totalRevenue)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </div>

      {/* Modal Edit Tanggal Transaksi */}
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

      {/* Modal Edit Transaksi Lengkap */}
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

      {/* Modal Retur Penjualan */}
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
