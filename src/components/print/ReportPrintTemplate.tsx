import React from 'react';
import { AppSettings, PaymentMethod, SaleTransaction } from '../../types';
import { formatDateOnly, formatDateTime, formatNumber, formatRupiah } from '../../utils/format';
import { RyaniBrandMark, RyaniPrintWatermark } from '../brand/RyaniBrandMark';

interface ReportPrintContentProps {
  transactions: SaleTransaction[];
  settings: AppSettings;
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
}

export const ReportPrintContent: React.FC<ReportPrintContentProps> = ({
  transactions,
  settings,
  startDate,
  endDate,
  locationLabel,
  cashierLabel,
  paymentLabel,
  paymentBreakdown,
  grossSales,
  salesSubtotalBeforeDiscount,
  returnTotal,
  totalDiscount,
  netSubtotal,
  discountedTxCount,
  totalRevenue,
  totalItemsSold,
}) => {
  const paymentMethods: PaymentMethod[] = [
    'Tunai',
    'Transfer Bank',
    'QRIS',
    'Kartu Debit/Kredit',
  ];

  return (
    <div className="print-report-box relative bg-white text-[#1C1917] p-2">
      <RyaniPrintWatermark
        mode="a4"
        enabled={settings.showWatermarkOnReport ?? true}
        opacity={settings.printWatermarkOpacity ?? 0.08}
      />
      <div className="relative z-10">
      {/* Kop Butik RYaNi */}
      <div className="flex flex-col sm:flex-row sm:items-end print:flex-row print:items-end justify-between gap-2.5 pb-4 border-b-2 border-[#1C1917]">
        <div>
          {settings.showLogoOnReport ?? true ? (
            <RyaniBrandMark
              variant="editorial"
              className="h-12 sm:h-14 w-auto mb-1"
              title="Logo RYaNi"
            />
          ) : (
            <h1 className="font-serif text-3xl font-bold tracking-[0.2em] text-[#1C1917]">
              RYaNi
            </h1>
          )}
          {settings.showBoutiqueSlogan && settings.boutiqueSlogan?.trim() && (
            <p className="font-serif italic text-xs text-[#937343] mt-0.5">
              &ldquo;{settings.boutiqueSlogan.trim()}&rdquo;
            </p>
          )}
          <p className="text-[11px] sm:text-xs text-[#6B6560] mt-1">
            {settings.boutiqueAddress} · Telp: {settings.boutiquePhone}
          </p>
        </div>
        <div className="sm:text-right print:text-right">
          <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1C1917]">
            Laporan Penjualan Terpadu
          </h2>
          <p className="text-[11px] sm:text-xs text-[#6B6560] mt-0.5 tabular-nums">
            Dicetak: {formatDateTime(new Date().toISOString())}
          </p>
        </div>
      </div>

      {/* Ringkasan Parameter Filter */}
      <div className="grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 gap-3 sm:gap-4 py-3 border-b border-[#E6E0D6] text-xs">
        <div>
          <span className="text-[#6B6560] block">Periode Laporan</span>
          <span className="font-semibold tabular-nums">
            {startDate ? formatDateOnly(startDate) : 'Awal'} —{' '}
            {endDate ? formatDateOnly(endDate) : 'Sekarang'}
          </span>
        </div>
        <div>
          <span className="text-[#6B6560] block">Lokasi / Kanal</span>
          <span className="font-semibold">{locationLabel}</span>
        </div>
        <div>
          <span className="text-[#6B6560] block">Kasir</span>
          <span className="font-semibold">{cashierLabel}</span>
        </div>
        <div>
          <span className="text-[#6B6560] block">Metode Pembayaran</span>
          <span className="font-semibold">{paymentLabel}</span>
        </div>
      </div>

      {/* Ringkasan Eksekutif, Diskon & Retur */}
      <div className="grid grid-cols-2 sm:grid-cols-5 print:grid-cols-5 gap-2 sm:gap-2.5 my-4 print-avoid-break">
        <div className="border border-[#E6E0D6] p-2.5">
          <span className="text-[10.5px] text-[#6B6560]">Penjualan Kotor</span>
          <div className="text-xs sm:text-sm font-semibold tabular-nums mt-0.5">
            {formatRupiah(grossSales)}
          </div>
          <span className="text-[9.5px] text-[#6B6560] tabular-nums block">
            Subtotal: {formatRupiah(salesSubtotalBeforeDiscount)}
          </span>
        </div>
        <div className="border border-[#E6E0D6] p-2.5">
          <span className="text-[10.5px] text-[#6B6560]">Total Diskon</span>
          <div className="text-xs sm:text-sm font-semibold text-[#937343] tabular-nums mt-0.5">
            {totalDiscount > 0
              ? `-${formatRupiah(totalDiscount)}`
              : totalDiscount < 0
              ? `+${formatRupiah(Math.abs(totalDiscount))}`
              : 'Rp 0'}
          </div>
          <span className="text-[9.5px] text-[#6B6560] tabular-nums block">
            {formatNumber(discountedTxCount)} nota berdiskon
          </span>
        </div>
        <div className="border border-[#E6E0D6] p-2.5">
          <span className="text-[10.5px] text-[#6B6560]">Total Retur</span>
          <div className="text-xs sm:text-sm font-semibold text-[#9F5A62] tabular-nums mt-0.5">
            -{formatRupiah(returnTotal)}
          </div>
        </div>
        <div className="border border-[#E6E0D6] p-2.5">
          <span className="text-[10.5px] text-[#6B6560]">Item Terjual Bersih</span>
          <div className="text-xs sm:text-sm font-semibold tabular-nums mt-0.5">
            {formatNumber(totalItemsSold)} Pcs
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 print:col-span-1 border border-[#E6E0D6] p-2.5 bg-[#FAF8F5]">
          <span className="text-[10.5px] text-[#6B6560]">Pendapatan Bersih (Net)</span>
          <div className="text-sm font-bold tabular-nums mt-0.5 text-[#1C1917]">
            {formatRupiah(totalRevenue)}
          </div>
        </div>
      </div>

      {/* Rekap per Metode Pembayaran */}
      <div className="mb-5 print-avoid-break">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B6560] mb-2">
          Rekapitulasi Bersih per Metode Pembayaran
        </h3>
        <div className="w-full overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-[420px] sm:min-w-full print:min-w-0 border-collapse text-xs border border-[#E6E0D6]">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#E6E0D6]">
                <th className="text-left py-2 px-3 font-semibold whitespace-nowrap">
                  Metode Pembayaran
                </th>
                <th className="text-right py-2 px-3 font-semibold whitespace-nowrap">
                  Jumlah Catatan
                </th>
                <th className="text-right py-2 px-3 font-semibold whitespace-nowrap">
                  Total Nominal Bersih
                </th>
              </tr>
            </thead>
            <tbody>
              {paymentMethods.map((method) => (
                <tr key={method} className="border-b border-[#E6E0D6]">
                  <td className="py-1.5 px-3 whitespace-nowrap">{method}</td>
                  <td className="py-1.5 px-3 text-right tabular-nums whitespace-nowrap">
                    {formatNumber(paymentBreakdown[method]?.count || 0)}
                  </td>
                  <td className="py-1.5 px-3 text-right tabular-nums font-medium whitespace-nowrap">
                    {formatRupiah(paymentBreakdown[method]?.total || 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabel Rincian Transaksi */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B6560]">
            Rincian Transaksi &amp; Retur Penjualan
          </h3>
          <span className="sm:hidden print:hidden text-[10px] font-medium text-[#937343] whitespace-nowrap">
            Geser tabel →
          </span>
        </div>
        <div className="w-full overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-[860px] print:min-w-0 border-collapse text-[10px] border border-[#E6E0D6]">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#E6E0D6]">
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">
                  No. Transaksi
                </th>
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">Jenis</th>
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">Tanggal</th>
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">Lokasi</th>
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">Kasir</th>
                <th className="text-right py-2 px-2 font-semibold whitespace-nowrap">Qty</th>
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">Metode</th>
                <th className="text-right py-2 px-2 font-semibold whitespace-nowrap">Subtotal</th>
                <th className="text-right py-2 px-2 font-semibold whitespace-nowrap">
                  Diskon (Nominal)
                </th>
                <th className="text-right py-2 px-2 font-semibold whitespace-nowrap">Total</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((tx) => {
                const isReturn = tx.jenisTransaksi === 'Retur Penjualan' || tx.totalBayar < 0;
                const totalQty = tx.items.reduce((acc, i) => acc + i.qty, 0);
                return (
                  <tr key={tx.id} className="border-b border-[#E6E0D6] print-avoid-break">
                    <td className="py-1.5 px-2 font-mono whitespace-nowrap">
                      {tx.noTransaksi}
                    </td>
                    <td className="py-1.5 px-2 font-medium whitespace-nowrap">
                      {isReturn ? 'Retur' : 'Penjualan'}
                    </td>
                    <td className="py-1.5 px-2 tabular-nums whitespace-nowrap">
                      {formatDateTime(tx.tanggal)}
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap print:whitespace-normal">
                      {tx.lokasiNama}
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap">{tx.namaKasir}</td>
                    <td className="py-1.5 px-2 text-right tabular-nums whitespace-nowrap">
                      {isReturn ? `-${totalQty}` : totalQty} pcs
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap print:whitespace-normal">
                      {tx.metodePembayaran}
                      {tx.referensiPembayaran ? ` (${tx.referensiPembayaran})` : ''}
                    </td>
                    <td className="py-1.5 px-2 text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(tx.subtotal)}
                    </td>
                    <td className="py-1.5 px-2 text-right tabular-nums text-[#937343] whitespace-nowrap">
                      {tx.diskon > 0
                        ? `-${formatRupiah(tx.diskon)}`
                        : tx.diskon < 0
                        ? `+${formatRupiah(Math.abs(tx.diskon))}`
                        : 'Rp 0'}
                    </td>
                    <td className="py-1.5 px-2 text-right font-semibold tabular-nums whitespace-nowrap">
                      {formatRupiah(tx.totalBayar)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-[#FAF8F5] border-t-2 border-[#1C1917]/30 font-semibold">
                <td colSpan={7} className="py-2 px-2 text-right whitespace-nowrap">
                  Total Keseluruhan ({transactions.length} catatan · {formatNumber(totalItemsSold)}{' '}
                  pcs bersih):
                </td>
                <td className="py-2 px-2 text-right tabular-nums whitespace-nowrap">
                  {formatRupiah(netSubtotal)}
                </td>
                <td className="py-2 px-2 text-right tabular-nums text-[#937343] whitespace-nowrap">
                  {totalDiscount > 0
                    ? `-${formatRupiah(totalDiscount)}`
                    : totalDiscount < 0
                    ? `+${formatRupiah(Math.abs(totalDiscount))}`
                    : 'Rp 0'}
                </td>
                <td className="py-2 px-2 text-right tabular-nums font-bold whitespace-nowrap">
                  {formatRupiah(totalRevenue)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Blok Tanda Tangan */}
      <div className="mt-8 sm:mt-10 grid grid-cols-2 gap-6 sm:gap-12 print:gap-12 text-xs print-avoid-break">
        <div className="text-center">
          <p className="text-[#6B6560]">Dibuat Oleh,</p>
          <div className="h-14 sm:h-16" />
          <p className="font-semibold border-t border-[#1C1917]/40 inline-block px-4 sm:px-8 pt-1">
            Admin Operasional RYANI
          </p>
        </div>
        <div className="text-center">
          <p className="text-[#6B6560]">Mengetahui / Menyetujui,</p>
          <div className="h-14 sm:h-16" />
          <p className="font-semibold border-t border-[#1C1917]/40 inline-block px-4 sm:px-8 pt-1">
            Pimpinan Butik RYaNi
          </p>
        </div>
      </div>
      </div>
    </div>
  );
};
