import React from 'react';
import { AppSettings, PrintWidth, SaleTransaction } from '../../types';
import { formatDateTime, formatRupiah } from '../../utils/format';
import { RyaniBrandMark, RyaniPrintWatermark } from '../brand/RyaniBrandMark';

interface ReceiptPrintContentProps {
  transaction: SaleTransaction;
  settings: AppSettings;
  printWidth: PrintWidth;
  isPreview?: boolean;
}

export const ReceiptPrintContent: React.FC<ReceiptPrintContentProps> = ({
  transaction,
  settings,
  printWidth,
  isPreview = false,
}) => {
  const is58 = printWidth === 'thermal-58';
  const isReturn = transaction.jenisTransaksi === 'Retur Penjualan' || transaction.totalBayar < 0;

  return (
    <div
      className={`print-receipt-box relative overflow-hidden font-mono text-[#1C1917] bg-white ${
        isPreview
          ? `mx-auto border border-[#E6E0D6] p-4 shadow-sm ${
              is58 ? 'w-[240px] text-[10.5px]' : 'w-[320px] text-[11.5px]'
            }`
          : ''
      }`}
    >
      <RyaniPrintWatermark
        mode="receipt"
        enabled={settings.showWatermarkOnReceipt ?? true}
        opacity={settings.printWatermarkOpacity ?? 0.08}
        is58={is58}
      />

      <div className="relative z-10">
        {/* Header Elegan RYaNi */}
        <div className="text-center pb-2 border-b border-dashed border-[#1C1917]/40">
          {settings.showLogoOnReceipt ?? true ? (
            <div className="flex justify-center mb-1">
              <RyaniBrandMark
                variant="thermal"
                className={is58 ? 'h-9 w-auto' : 'h-11 w-auto'}
                title="Logo RYaNi"
              />
            </div>
          ) : (
            <div className="font-serif text-xl font-bold tracking-[0.22em] text-[#1C1917]">
              RYaNi
            </div>
          )}
          <div className="text-[9px] tracking-[0.14em] uppercase text-[#57534E] mt-0.5">
            {isReturn ? 'Bukti Retur Penjualan' : 'Luxury Fashion Boutique'}
          </div>
        {settings.showBoutiqueSlogan && settings.boutiqueSlogan?.trim() && (
          <div className="font-serif italic text-[10px] text-[#44403C] mt-1 leading-snug">
            &ldquo;{settings.boutiqueSlogan.trim()}&rdquo;
          </div>
        )}
        {settings.boutiqueAddress && (
          <div className="text-[9px] text-[#57534E] mt-1 leading-tight">
            {settings.boutiqueAddress}
          </div>
        )}
        {settings.boutiquePhone && (
          <div className="text-[9px] text-[#57534E]">Telp: {settings.boutiquePhone}</div>
        )}
      </div>

      {/* Metadata Transaksi */}
      <div className="py-2 border-b border-dashed border-[#1C1917]/40 space-y-0.5">
        <div className="flex justify-between gap-2">
          <span className="text-[#57534E]">{isReturn ? 'No. Retur' : 'No. Struk'}</span>
          <span className="font-semibold text-right break-all">{transaction.noTransaksi}</span>
        </div>
        {isReturn && transaction.referensiTransaksiAsal && (
          <div className="flex justify-between gap-2">
            <span className="text-[#57534E]">Ref. Asal</span>
            <span className="text-right break-all">{transaction.referensiTransaksiAsal}</span>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <span className="text-[#57534E]">Tanggal</span>
          <span className="text-right tabular-nums">{formatDateTime(transaction.tanggal)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#57534E]">Lokasi</span>
          <span className="text-right">{transaction.lokasiNama}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#57534E]">Kasir</span>
          <span className="text-right">{transaction.namaKasir}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#57534E]">Metode</span>
          <span className="font-semibold text-right">{transaction.metodePembayaran}</span>
        </div>
        {transaction.referensiPembayaran && (
          <div className="flex justify-between gap-2">
            <span className="text-[#57534E]">Ref.</span>
            <span className="text-right break-all">{transaction.referensiPembayaran}</span>
          </div>
        )}
        {isReturn && transaction.alasanRetur && (
          <div className="flex justify-between gap-2">
            <span className="text-[#57534E]">Alasan</span>
            <span className="text-right">{transaction.alasanRetur}</span>
          </div>
        )}
      </div>

      {/* Rincian Item */}
      <div className="py-2 border-b border-dashed border-[#1C1917]/40 space-y-2">
        {transaction.items.map((item, idx) => (
          <div key={`${item.stockItemId}-${idx}`}>
            <div className="font-semibold leading-tight">{item.namaItem}</div>
            <div className="text-[9px] text-[#57534E]">
              {item.varian} · Size {item.size}
            </div>
            <div className="flex justify-between tabular-nums mt-0.5">
              <span>
                {item.qty} x {formatRupiah(item.hargaSatuan)}
              </span>
              <span className="font-semibold">{formatRupiah(item.subtotal)}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Ringkasan Pembayaran */}
      <div className="py-2 border-b border-dashed border-[#1C1917]/40 space-y-1 tabular-nums">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatRupiah(transaction.subtotal)}</span>
        </div>
        {transaction.diskon !== 0 && (
          <div className="flex justify-between">
            <span>Diskon</span>
            <span>
              {transaction.diskon < 0
                ? formatRupiah(Math.abs(transaction.diskon))
                : `-${formatRupiah(transaction.diskon)}`}
            </span>
          </div>
        )}
        <div className="flex justify-between font-bold text-[12px] pt-1 border-t border-dotted border-[#1C1917]/30">
          <span>{isReturn ? 'TOTAL RETUR' : 'TOTAL'}</span>
          <span>{formatRupiah(transaction.totalBayar)}</span>
        </div>
        {!isReturn && (
          <>
            <div className="flex justify-between pt-0.5">
              <span>{transaction.metodePembayaran === 'Tunai' ? 'Tunai' : 'Dibayar'}</span>
              <span>{formatRupiah(transaction.uangDiterima)}</span>
            </div>
            {transaction.metodePembayaran === 'Tunai' && (
              <div className="flex justify-between font-semibold">
                <span>Kembalian</span>
                <span>{formatRupiah(transaction.kembalian)}</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer Ucapan Terima Kasih */}
      <div className="pt-3 text-center space-y-1">
        <p className="font-semibold text-[10px]">Terima kasih atas kepercayaan Anda</p>
        <p className="text-[9px] text-[#57534E] leading-snug">
          Koleksi RYaNi dikurasi dengan ketelitian tinggi. Barang yang telah dibeli tidak dapat
          ditukar kecuali terdapat kesepakatan khusus butik.
        </p>
      </div>
      </div>
    </div>
  );
};
