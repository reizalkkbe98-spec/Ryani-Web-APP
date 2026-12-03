import React from 'react';
import { AppSettings, EventInfo, EventStockItem, MutationLog } from '../../types';
import { formatDateTime, formatNumber, formatRupiah, formatShortDate } from '../../utils/format';
import { getStockStatusMeta } from '../../utils/stockStatus';
import { RyaniBrandMark, RyaniPrintWatermark } from '../brand/RyaniBrandMark';

export interface EventStockReportRow extends EventStockItem {
  eventName: string;
  eventStatus: string;
}

interface EventStockReportPrintContentProps {
  scopeTitle: string;
  eventMeta?: EventInfo | null;
  stocks: EventStockReportRow[];
  mutations: MutationLog[];
  settings: AppSettings;
  lowStockThreshold: number;
  statusFilterLabel: string;
  showEventColumn: boolean;
}

export const EventStockReportPrintContent: React.FC<EventStockReportPrintContentProps> = ({
  scopeTitle,
  eventMeta,
  stocks,
  mutations,
  settings,
  lowStockThreshold,
  statusFilterLabel,
  showEventColumn,
}) => {
  const totalStokAwal = stocks.reduce((s, i) => s + i.stokAwal, 0);
  const totalTerjual = stocks.reduce((s, i) => s + i.terjual, 0);
  const totalDikembalikan = stocks.reduce((s, i) => s + i.dikembalikan, 0);
  const totalSisa = stocks.reduce((s, i) => s + i.qty, 0);
  const totalNilaiSisa = stocks.reduce((s, i) => s + i.qty * i.hargaJual, 0);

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
            Laporan Sisa Stok Event / Bazar
          </h2>
          <p className="text-[11px] sm:text-xs text-[#6B6560] mt-0.5 tabular-nums">
            Dicetak: {formatDateTime(new Date().toISOString())}
          </p>
        </div>
      </div>

      {/* Info Scope Event & Filter */}
      <div className="grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 gap-3 sm:gap-4 py-3 border-b border-[#E6E0D6] text-xs">
        <div>
          <span className="text-[#6B6560] block">Cakupan Event</span>
          <span className="font-semibold">{scopeTitle}</span>
        </div>
        <div>
          <span className="text-[#6B6560] block">Lokasi / Periode</span>
          <span className="font-semibold">
            {eventMeta
              ? `${eventMeta.lokasi} (${formatShortDate(eventMeta.tanggalMulai)} – ${formatShortDate(
                  eventMeta.tanggalSelesai
                )})`
              : 'Seluruh Event Terdaftar'}
          </span>
        </div>
        <div>
          <span className="text-[#6B6560] block">Filter Status Stok</span>
          <span className="font-semibold">{statusFilterLabel}</span>
        </div>
        <div>
          <span className="text-[#6B6560] block">Batas Sisa Menipis</span>
          <span className="font-semibold tabular-nums">&le; {lowStockThreshold} pcs</span>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 gap-2 sm:gap-3 my-4 print-avoid-break">
        <div className="border border-[#E6E0D6] p-2.5 sm:p-3">
          <span className="text-[10.5px] sm:text-[11px] text-[#6B6560]">Stok Awal (Terfilter)</span>
          <div className="text-sm sm:text-base font-semibold tabular-nums mt-0.5">
            {formatNumber(totalStokAwal)} pcs ({stocks.length} item)
          </div>
        </div>
        <div className="border border-[#E6E0D6] p-2.5 sm:p-3">
          <span className="text-[10.5px] sm:text-[11px] text-[#6B6560]">Terjual (Terfilter)</span>
          <div className="text-sm sm:text-base font-semibold tabular-nums mt-0.5 text-[#15803D]">
            {formatNumber(totalTerjual)} pcs
          </div>
        </div>
        <div className="border border-[#E6E0D6] p-2.5 sm:p-3">
          <span className="text-[10.5px] sm:text-[11px] text-[#6B6560]">Sisa Stok Aktif</span>
          <div className="text-sm sm:text-base font-semibold tabular-nums mt-0.5 text-[#937343]">
            {formatNumber(totalSisa)} pcs
          </div>
          <span className="text-[9.5px] sm:text-[10px] text-[#6B6560] tabular-nums block">
            Dikembalikan ke Ryani: {formatNumber(totalDikembalikan)} pcs
          </span>
        </div>
        <div className="border border-[#E6E0D6] p-2.5 sm:p-3 bg-[#FAF8F5]">
          <span className="text-[10.5px] sm:text-[11px] text-[#6B6560]">Nilai Sisa Stok Aktif</span>
          <div className="text-sm sm:text-base font-bold tabular-nums mt-0.5">
            {formatRupiah(totalNilaiSisa)}
          </div>
        </div>
      </div>

      {/* Tabel Rincian Sisa Stok Event */}
      <div className="mb-5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B6560]">
            Rincian Sisa Stok Produk Event
          </h3>
          <span className="sm:hidden print:hidden text-[10px] font-medium text-[#937343] whitespace-nowrap">
            Geser tabel →
          </span>
        </div>
        <div className="w-full overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-[840px] print:min-w-0 border-collapse text-[10px] border border-[#E6E0D6]">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#E6E0D6]">
                {showEventColumn && (
                  <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">Event</th>
                )}
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">
                  Kode &amp; Produk
                </th>
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">
                  Varian &amp; Size
                </th>
                <th className="text-right py-2 px-2 font-semibold whitespace-nowrap">Awal</th>
                <th className="text-right py-2 px-2 font-semibold whitespace-nowrap">Terjual</th>
                <th className="text-right py-2 px-2 font-semibold whitespace-nowrap">Kembali</th>
                <th className="text-right py-2 px-2 font-semibold whitespace-nowrap">Sisa Qty</th>
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">Keterangan</th>
                <th className="text-right py-2 px-2 font-semibold whitespace-nowrap">Harga</th>
                <th className="text-right py-2 px-2 font-semibold whitespace-nowrap">Nilai Sisa</th>
              </tr>
            </thead>
            <tbody>
              {stocks.length === 0 ? (
                <tr>
                  <td colSpan={showEventColumn ? 10 : 9} className="py-4 text-center text-[#6B6560]">
                    Tidak ada data stok event yang sesuai dengan filter keterangan stok.
                  </td>
                </tr>
              ) : (
                stocks.map((es) => {
                  const status = getStockStatusMeta(es.qty, lowStockThreshold);
                  return (
                    <tr key={es.id} className="border-b border-[#E6E0D6] print-avoid-break">
                      {showEventColumn && (
                        <td className="py-1.5 px-2 whitespace-nowrap">
                          <span className="font-medium">{es.eventName}</span>
                          <span className="block text-[9px] text-[#6B6560]">{es.eventStatus}</span>
                        </td>
                      )}
                      <td className="py-1.5 px-2 whitespace-nowrap">
                        <span className="font-mono text-[9.5px]">{es.kodeItem}</span> ·{' '}
                        <span className="font-medium">{es.namaItem}</span>
                      </td>
                      <td className="py-1.5 px-2 whitespace-nowrap">
                        {es.varian} · {es.size}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums whitespace-nowrap">
                        {formatNumber(es.stokAwal)}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums text-[#15803D] whitespace-nowrap">
                        {formatNumber(es.terjual)}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums text-[#6B6560] whitespace-nowrap">
                        {formatNumber(es.dikembalikan)}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums font-semibold whitespace-nowrap">
                        {formatNumber(es.qty)} pcs
                      </td>
                      <td className={`py-1.5 px-2 font-semibold whitespace-nowrap ${status.textClass}`}>
                        {status.label}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums whitespace-nowrap">
                        {formatRupiah(es.hargaJual)}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums font-semibold whitespace-nowrap">
                        {formatRupiah(es.qty * es.hargaJual)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabel Riwayat Mutasi Event */}
      <div className="mb-6">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B6560]">
            Riwayat Alokasi &amp; Pengembalian Event (20 Terbaru)
          </h3>
          <span className="sm:hidden print:hidden text-[10px] font-medium text-[#937343] whitespace-nowrap">
            Geser tabel →
          </span>
        </div>
        <div className="w-full overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-[700px] print:min-w-0 border-collapse text-[10px] border border-[#E6E0D6]">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#E6E0D6]">
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">Waktu</th>
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">Jenis</th>
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">Dari → Ke</th>
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">Produk</th>
                <th className="text-right py-2 px-2 font-semibold whitespace-nowrap">Qty</th>
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {mutations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-4 text-center text-[#6B6560]">
                    Belum ada riwayat mutasi untuk cakupan event ini.
                  </td>
                </tr>
              ) : (
                mutations.slice(0, 20).map((m) => (
                  <tr key={m.id} className="border-b border-[#E6E0D6] print-avoid-break">
                    <td className="py-1.5 px-2 tabular-nums whitespace-nowrap">
                      {formatDateTime(m.tanggal)}
                    </td>
                    <td className="py-1.5 px-2 font-medium whitespace-nowrap">{m.jenis}</td>
                    <td className="py-1.5 px-2 whitespace-nowrap">
                      {m.dariLokasi} → {m.keLokasi}
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap">
                      {m.namaItem} ({m.size})
                    </td>
                    <td className="py-1.5 px-2 text-right tabular-nums font-semibold whitespace-nowrap">
                      {formatNumber(m.qty)} pcs
                    </td>
                    <td className="py-1.5 px-2 min-w-[160px]">{m.keterangan}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Blok Tanda Tangan */}
      <div className="mt-8 grid grid-cols-2 gap-6 sm:gap-12 print:gap-12 text-xs print-avoid-break">
        <div className="text-center">
          <p className="text-[#6B6560]">Penanggung Jawab Event,</p>
          <div className="h-14" />
          <p className="font-semibold border-t border-[#1C1917]/40 inline-block px-4 sm:px-8 pt-1">
            Tim Bazar RYANI
          </p>
        </div>
        <div className="text-center">
          <p className="text-[#6B6560]">Admin Gudang RYANI,</p>
          <div className="h-14" />
          <p className="font-semibold border-t border-[#1C1917]/40 inline-block px-4 sm:px-8 pt-1">
            Kepala Gudang
          </p>
        </div>
      </div>
      </div>
    </div>
  );
};
