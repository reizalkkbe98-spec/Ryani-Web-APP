import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Cashier, PaymentMethod, SaleTransaction } from '../../types';
import { formatDateTime, formatRupiah } from '../../utils/format';

interface SaleReturnModalProps {
  transaction: SaleTransaction | null;
  cashiers: Cashier[];
  onClose: () => void;
  onConfirmReturn: (payload: {
    originalTransactionId: string;
    itemsToReturn: { stockItemId: string; qty: number }[];
    alasanRetur: string;
    kasirId: string;
    metodePembayaran: PaymentMethod;
  }) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'Tunai',
  'Transfer Bank',
  'QRIS',
  'Kartu Debit/Kredit',
];

export const SaleReturnModal: React.FC<SaleReturnModalProps> = ({
  transaction,
  cashiers,
  onClose,
  onConfirmReturn,
}) => {
  const [qtyMap, setQtyMap] = useState<Record<string, number>>({});
  const [itemSearch, setItemSearch] = useState('');
  const [alasanRetur, setAlasanRetur] = useState('');
  const [kasirId, setKasirId] = useState('');
  const [metodePembayaran, setMetodePembayaran] = useState<PaymentMethod>('Tunai');

  const activeCashiers = useMemo(() => cashiers.filter((c) => c.aktif), [cashiers]);

  useEffect(() => {
    if (!transaction) return;
    const initial: Record<string, number> = {};
    transaction.items.forEach((it) => {
      const remaining = Math.max(0, it.qty - (it.qtyDiretur || 0));
      initial[it.stockItemId] = remaining;
    });
    setQtyMap(initial);
    setItemSearch('');
    setAlasanRetur('');
    setKasirId(transaction.kasirId || activeCashiers[0]?.id || '');
    setMetodePembayaran(transaction.metodePembayaran);
  }, [transaction, activeCashiers]);

  const filteredItems = useMemo(() => {
    if (!transaction) return [];
    const q = itemSearch.trim().toLowerCase();
    if (!q) return transaction.items;
    return transaction.items.filter(
      (it) =>
        it.kodeItem.toLowerCase().includes(q) ||
        it.namaItem.toLowerCase().includes(q) ||
        it.varian.toLowerCase().includes(q) ||
        it.size.toLowerCase().includes(q)
    );
  }, [transaction, itemSearch]);

  const calculation = useMemo(() => {
    if (!transaction) return { totalQty: 0, returnSubtotal: 0, propDiskon: 0, netRefund: 0 };
    let totalQty = 0;
    let returnSubtotal = 0;
    for (const item of transaction.items) {
      const q = qtyMap[item.stockItemId] || 0;
      if (q > 0) {
        totalQty += q;
        returnSubtotal += item.hargaSatuan * q;
      }
    }
    const propDiskon =
      transaction.subtotal > 0 && transaction.diskon > 0
        ? Math.round((returnSubtotal / transaction.subtotal) * transaction.diskon)
        : 0;
    const netRefund = Math.max(0, returnSubtotal - propDiskon);
    return { totalQty, returnSubtotal, propDiskon, netRefund };
  }, [transaction, qtyMap]);

  if (!transaction) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const itemsToReturn = Object.entries(qtyMap)
      .filter(([, q]) => q > 0)
      .map(([stockItemId, qty]) => ({ stockItemId, qty }));

    onConfirmReturn({
      originalTransactionId: transaction.id,
      itemsToReturn,
      alasanRetur,
      kasirId,
      metodePembayaran,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={Boolean(transaction)}
      onClose={onClose}
      title="Catat Retur Penjualan"
      subtitle={`Transaksi Asal: ${transaction.noTransaksi} · ${transaction.lokasiNama}`}
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5]"
          >
            Batal
          </button>
          <button
            type="submit"
            form="sale-return-form"
            disabled={calculation.totalQty === 0}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] disabled:opacity-40 rounded-md"
          >
            <RotateCcw className="w-4 h-4 text-[#B08D57]" />
            <span>Proses Retur &amp; Kembalikan Stok</span>
          </button>
        </>
      }
    >
      <form id="sale-return-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-3.5 text-xs text-[#44403C] flex flex-wrap justify-between gap-2">
          <div>
            <span className="text-[#6B6560]">Tanggal Penjualan: </span>
            <span className="font-medium text-[#1C1917] tabular-nums">
              {formatDateTime(transaction.tanggal)}
            </span>
          </div>
          <div>
            <span className="text-[#6B6560]">Kanal / Lokasi: </span>
            <span className="font-semibold text-[#1C1917]">{transaction.lokasiNama}</span>
          </div>
        </div>

        {/* Item Retur */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
            <label className="block text-xs font-medium text-[#44403C]">
              Pilih Item &amp; Jumlah yang Diretur
            </label>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#6B6560] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder="Cari kode, nama, varian, size..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
          </div>
          <div className="border border-[#E6E0D6] rounded-md divide-y divide-[#E6E0D6] max-h-60 overflow-y-auto">
            {filteredItems.length === 0 ? (
              <p className="p-4 text-xs text-center text-[#6B6560]">
                Tidak ada item dalam transaksi yang cocok dengan pencarian &ldquo;{itemSearch}&rdquo;.
              </p>
            ) : (
              filteredItems.map((item) => {
                const alreadyReturned = item.qtyDiretur || 0;
                const maxRet = Math.max(0, item.qty - alreadyReturned);
                const val = qtyMap[item.stockItemId] ?? 0;

                return (
                  <div
                    key={item.stockItemId}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1C1917]">{item.namaItem}</p>
                      <p className="text-xs text-[#6B6560]">
                        <span className="font-mono">{item.kodeItem}</span> · {item.varian} · Size{' '}
                        {item.size} · {formatRupiah(item.hargaSatuan)}
                      </p>
                      <p className="text-[11px] text-[#6B6560] tabular-nums mt-0.5">
                        Dibeli: {item.qty} pcs · Sudah diretur: {alreadyReturned} pcs · Bisa diretur:{' '}
                        <strong>{maxRet} pcs</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <label className="text-xs text-[#6B6560]">Qty Retur:</label>
                      <input
                        type="number"
                        min={0}
                        max={maxRet}
                        disabled={maxRet === 0}
                        value={val}
                        onChange={(e) => {
                          const parsed = Math.max(
                            0,
                            Math.min(maxRet, parseInt(e.target.value, 10) || 0)
                          );
                          setQtyMap((prev) => ({ ...prev, [item.stockItemId]: parsed }));
                        }}
                        className="w-20 px-2.5 py-1.5 text-sm text-right font-semibold tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57] disabled:opacity-40"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Kasir Penanggung Jawab
            </label>
            <select
              value={kasirId}
              onChange={(e) => setKasirId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            >
              {cashiers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.kodeKasir} — {c.namaKasir}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Metode Pengembalian Dana
            </label>
            <select
              value={metodePembayaran}
              onChange={(e) => setMetodePembayaran(e.target.value as PaymentMethod)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#44403C] mb-1.5">
            Alasan Retur Penjualan
          </label>
          <input
            type="text"
            required
            value={alasanRetur}
            onChange={(e) => setAlasanRetur(e.target.value)}
            placeholder="Misal: Tukar ukuran, pembatalan pelanggan, atau penyesuaian mitra"
            className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
          />
        </div>

        {/* Ringkasan Pengembalian */}
        <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-4 space-y-1.5 text-xs tabular-nums">
          <div className="flex justify-between text-[#44403C]">
            <span>Total Item Diretur</span>
            <span className="font-semibold">{calculation.totalQty} pcs</span>
          </div>
          <div className="flex justify-between text-[#44403C]">
            <span>Subtotal Nilai Retur</span>
            <span>{formatRupiah(calculation.returnSubtotal)}</span>
          </div>
          {calculation.propDiskon > 0 && (
            <div className="flex justify-between text-[#44403C]">
              <span>Penyesuaian Diskon Proporsional</span>
              <span>-{formatRupiah(calculation.propDiskon)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm font-bold text-[#9F5A62] pt-1.5 border-t border-[#E6E0D6]">
            <span>Nilai Pengembalian Dana (Retur)</span>
            <span>{formatRupiah(calculation.netRefund)}</span>
          </div>
          <p className="text-[11px] text-[#6B6560] pt-1">
            Stok akan otomatis bertambah kembali di <strong>{transaction.lokasiNama}</strong> dan
            transaksi retur tercatat di bagian transaksi kanal terkait.
          </p>
        </div>
      </form>
    </Modal>
  );
};
