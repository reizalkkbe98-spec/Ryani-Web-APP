import React from 'react';
import { AppSettings, MutationLog } from '../../types';
import { formatDateOnly, formatDateTime, formatNumber } from '../../utils/format';
import { RyaniBrandMark, RyaniPrintWatermark } from '../brand/RyaniBrandMark';

interface MutationsReportPrintContentProps {
  mutations: MutationLog[];
  settings: AppSettings;
  sourceLabel: string;
  typeLabel: string;
  startDate: string;
  endDate: string;
  searchQuery: string;
}

export const MutationsReportPrintContent: React.FC<MutationsReportPrintContentProps> = ({
  mutations,
  settings,
  sourceLabel,
  typeLabel,
  startDate,
  endDate,
  searchQuery,
}) => {
  const totalQty = mutations.reduce((sum, m) => sum + m.qty, 0);
  const typeSummaryMap = new Map<string, { count: number; qty: number }>();
  mutations.forEach((m) => {
    const prev = typeSummaryMap.get(m.jenis) || { count: 0, qty: 0 };
    typeSummaryMap.set(m.jenis, {
      count: prev.count + 1,
      qty: prev.qty + m.qty,
    });
  });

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
            Laporan Riwayat Mutasi Barang
          </h2>
          <p className="text-[11px] sm:text-xs text-[#6B6560] mt-0.5 tabular-nums">
            Dicetak: {formatDateTime(new Date().toISOString())}
          </p>
        </div>
      </div>

      {/* Parameter Filter */}
      <div className="grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 gap-3 sm:gap-4 py-3 border-b border-[#E6E0D6] text-xs">
        <div>
          <span className="text-[#6B6560] block">Sumber Mutasi / Bagian</span>
          <span className="font-semibold">{sourceLabel}</span>
        </div>
        <div>
          <span className="text-[#6B6560] block">Jenis Mutasi</span>
          <span className="font-semibold">{typeLabel}</span>
        </div>
        <div>
          <span className="text-[#6B6560] block">Periode Tanggal</span>
          <span className="font-semibold tabular-nums">
            {startDate ? formatDateOnly(startDate) : 'Awal'} —{' '}
            {endDate ? formatDateOnly(endDate) : 'Sekarang'}
          </span>
        </div>
        <div>
          <span className="text-[#6B6560] block">Kata Kunci Pencarian</span>
          <span className="font-semibold">{searchQuery.trim() || 'Semua Item'}</span>
        </div>
      </div>

      {/* Ringkasan Eksekutif Mutasi */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3 my-4 print-avoid-break">
        <div className="border border-[#E6E0D6] p-2.5 sm:p-3">
          <span className="text-[10.5px] sm:text-[11px] text-[#6B6560]">Total Catatan Mutasi</span>
          <div className="text-sm sm:text-base font-semibold tabular-nums mt-0.5">
            {formatNumber(mutations.length)} Aktivitas
          </div>
        </div>
        <div className="border border-[#E6E0D6] p-2.5 sm:p-3">
          <span className="text-[10.5px] sm:text-[11px] text-[#6B6560]">Total Unit Bergerak</span>
          <div className="text-sm sm:text-base font-semibold tabular-nums mt-0.5">
            {formatNumber(totalQty)} pcs
          </div>
        </div>
        <div className="border border-[#E6E0D6] p-2.5 sm:p-3 bg-[#FAF8F5]">
          <span className="text-[10.5px] sm:text-[11px] text-[#6B6560]">Ragam Jenis Mutasi</span>
          <div className="text-sm sm:text-base font-semibold tabular-nums mt-0.5">
            {formatNumber(typeSummaryMap.size)} Kategori
          </div>
        </div>
      </div>

      {/* Rekap Ringkas per Jenis Mutasi */}
      {typeSummaryMap.size > 0 && (
        <div className="mb-5 print-avoid-break">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B6560] mb-2">
            Rekapitulasi per Jenis Mutasi
          </h3>
          <div className="w-full overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[400px] sm:min-w-full print:min-w-0 border-collapse text-[10.5px] border border-[#E6E0D6]">
              <thead>
                <tr className="bg-[#FAF8F5] border-b border-[#E6E0D6]">
                  <th className="text-left py-2 px-3 font-semibold whitespace-nowrap">
                    Jenis Aktivitas Mutasi
                  </th>
                  <th className="text-right py-2 px-3 font-semibold whitespace-nowrap">Frekuensi</th>
                  <th className="text-right py-2 px-3 font-semibold whitespace-nowrap">Total Qty</th>
                </tr>
              </thead>
              <tbody>
                {Array.from(typeSummaryMap.entries()).map(([jenis, stat]) => (
                  <tr key={jenis} className="border-b border-[#E6E0D6]">
                    <td className="py-1.5 px-3 font-medium whitespace-nowrap">{jenis}</td>
                    <td className="py-1.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {formatNumber(stat.count)} catatan
                    </td>
                    <td className="py-1.5 px-3 text-right tabular-nums font-semibold whitespace-nowrap">
                      {formatNumber(stat.qty)} pcs
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tabel Rincian Mutasi */}
      <div className="mb-6">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B6560]">
            Rincian Pergerakan Barang
          </h3>
          <span className="sm:hidden print:hidden text-[10px] font-medium text-[#937343] whitespace-nowrap">
            Geser tabel →
          </span>
        </div>
        <div className="w-full overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-[740px] print:min-w-0 border-collapse text-[10px] border border-[#E6E0D6]">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#E6E0D6]">
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">Waktu</th>
                <th className="text-left py-2 px-2 font-semibold whitespace-nowrap">Jenis Mutasi</th>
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
                    Tidak ada catatan mutasi yang sesuai dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                mutations.map((m) => (
                  <tr key={m.id} className="border-b border-[#E6E0D6] print-avoid-break">
                    <td className="py-1.5 px-2 tabular-nums whitespace-nowrap">
                      {formatDateTime(m.tanggal)}
                    </td>
                    <td className="py-1.5 px-2 font-medium whitespace-nowrap">{m.jenis}</td>
                    <td className="py-1.5 px-2 whitespace-nowrap">
                      {m.dariLokasi} → {m.keLokasi}
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap">
                      <span className="font-mono">{m.kodeItem}</span> · {m.namaItem} ({m.varian} ·{' '}
                      {m.size})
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
          <p className="text-[#6B6560]">Admin Inventori RYANI,</p>
          <div className="h-14" />
          <p className="font-semibold border-t border-[#1C1917]/40 inline-block px-4 sm:px-8 pt-1">
            Operasional Gudang
          </p>
        </div>
        <div className="text-center">
          <p className="text-[#6B6560]">Mengetahui / Menyetujui,</p>
          <div className="h-14" />
          <p className="font-semibold border-t border-[#1C1917]/40 inline-block px-4 sm:px-8 pt-1">
            Pimpinan Butik RYaNi
          </p>
        </div>
      </div>
      </div>
    </div>
  );
};
