import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Minus, Plus, Save, Search, Trash2 } from 'lucide-react';
import { EditSaleTransactionPayload } from '../../context/StoreContext';
import { AppDatabaseState, PaymentMethod, SaleTransaction } from '../../types';
import { formatRupiah, toDateTimeLocalInput } from '../../utils/format';
import { Modal } from '../ui/Modal';

interface EditTransactionModalProps {
  transaction: SaleTransaction | null;
  state: AppDatabaseState;
  onClose: () => void;
  onSave: (payload: EditSaleTransactionPayload) => boolean;
}

interface EditableLineItem {
  stockItemId: string;
  inventoryId: string;
  kodeItem: string;
  namaItem: string;
  varian: string;
  size: string;
  hargaSatuan: number;
  origQty: number;
  qtyDiretur: number;
  qty: number;
}

interface ChannelCatalogItem {
  stockItemId: string;
  inventoryId: string;
  kodeItem: string;
  namaItem: string;
  varian: string;
  size: string;
  hargaJual: number;
  baseStockQty: number;
}

const FALLBACK_PAYMENT_METHODS: PaymentMethod[] = [
  'Tunai',
  'Transfer Bank',
  'QRIS',
  'Kartu Debit/Kredit',
];

export const EditTransactionModal: React.FC<EditTransactionModalProps> = ({
  transaction,
  state,
  onClose,
  onSave,
}) => {
  const [dateTimeInput, setDateTimeInput] = useState('');
  const [kasirId, setKasirId] = useState('');
  const [metodePembayaran, setMetodePembayaran] = useState<PaymentMethod>('Tunai');
  const [referensiPembayaran, setReferensiPembayaran] = useState('');
  const [diskonInput, setDiskonInput] = useState('0');
  const [uangDiterimaInput, setUangDiterimaInput] = useState('0');
  const [lineItems, setLineItems] = useState<EditableLineItem[]>([]);
  const [catalogSearch, setCatalogSearch] = useState('');

  useEffect(() => {
    if (!transaction) return;
    setDateTimeInput(toDateTimeLocalInput(transaction.tanggal));
    setKasirId(transaction.kasirId || state.cashiers[0]?.id || '');
    setMetodePembayaran(transaction.metodePembayaran);
    setReferensiPembayaran(transaction.referensiPembayaran || '');
    setDiskonInput(String(transaction.diskon || 0));
    setUangDiterimaInput(String(transaction.uangDiterima || transaction.totalBayar || 0));
    setLineItems(
      transaction.items.map((it) => ({
        stockItemId: it.stockItemId,
        inventoryId: it.inventoryId,
        kodeItem: it.kodeItem,
        namaItem: it.namaItem,
        varian: it.varian,
        size: it.size,
        hargaSatuan: it.hargaSatuan,
        origQty: it.qty,
        qtyDiretur: it.qtyDiretur || 0,
        qty: it.qty,
      }))
    );
    setCatalogSearch('');
  }, [transaction, state.cashiers]);

  const channelMeta = useMemo(() => {
    if (!transaction) {
      return {
        isPartnerTx: false,
        isEventTx: false,
        isEventClosed: false,
        catalog: [] as ChannelCatalogItem[],
      };
    }

    const matchedPartner = state.partners.find(
      (p) =>
        p.id === transaction.lokasiId ||
        p.namaMitra === transaction.lokasiId ||
        p.namaMitra === transaction.lokasiTipe
    );
    const isPartnerTx = transaction.lokasiTipe === 'Mitra' || Boolean(matchedPartner);
    const isEventTx = transaction.lokasiTipe === 'Event';
    const targetEvent = isEventTx
      ? state.events.find((e) => e.id === transaction.lokasiId)
      : undefined;
    const isEventClosed = Boolean(isEventTx && targetEvent?.status === 'Selesai');

    let catalog: ChannelCatalogItem[] = [];
    if (isPartnerTx) {
      catalog = state.partnerStocks
        .filter((ps) =>
          matchedPartner
            ? ps.partnerId === matchedPartner.id || ps.mitra === matchedPartner.namaMitra
            : transaction.lokasiNama === `Mitra ${ps.mitra}`
        )
        .map((ps) => ({
          stockItemId: ps.id,
          inventoryId: ps.inventoryId,
          kodeItem: ps.kodeItem,
          namaItem: ps.namaItem,
          varian: ps.varian,
          size: ps.size,
          hargaJual: ps.hargaJual,
          baseStockQty: Math.max(0, Math.trunc(ps.qty)),
        }));
    } else if (isEventTx) {
      catalog = state.eventStocks
        .filter((es) => es.eventId === transaction.lokasiId)
        .map((es) => ({
          stockItemId: es.id,
          inventoryId: es.inventoryId,
          kodeItem: es.kodeItem,
          namaItem: es.namaItem,
          varian: es.varian,
          size: es.size,
          hargaJual: es.hargaJual,
          baseStockQty: Math.max(0, Math.trunc(es.qty)),
        }));
    } else {
      catalog = state.inventory.map((inv) => ({
        stockItemId: inv.id,
        inventoryId: inv.id,
        kodeItem: inv.kodeItem,
        namaItem: inv.namaItem,
        varian: inv.varian,
        size: inv.size,
        hargaJual: inv.hargaJual,
        baseStockQty: Math.max(0, Math.trunc(inv.qty)),
      }));
    }

    return { isPartnerTx, isEventTx, isEventClosed, catalog };
  }, [transaction, state.partners, state.partnerStocks, state.events, state.eventStocks, state.inventory]);

  const origQtyById = useMemo(() => {
    const map = new Map<string, number>();
    if (!transaction) return map;
    transaction.items.forEach((it) => {
      map.set(it.stockItemId, (map.get(it.stockItemId) || 0) + it.qty);
    });
    return map;
  }, [transaction]);

  const currentQtyById = useMemo(() => {
    const map = new Map<string, number>();
    lineItems.forEach((li) => {
      map.set(li.stockItemId, li.qty);
    });
    return map;
  }, [lineItems]);

  const baseStockById = useMemo(() => {
    const map = new Map<string, number>();
    channelMeta.catalog.forEach((c) => {
      map.set(c.stockItemId, c.baseStockQty);
    });
    return map;
  }, [channelMeta.catalog]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return channelMeta.catalog.filter(
      (c) =>
        !q ||
        c.kodeItem.toLowerCase().includes(q) ||
        c.namaItem.toLowerCase().includes(q) ||
        c.varian.toLowerCase().includes(q) ||
        c.size.toLowerCase().includes(q)
    );
  }, [channelMeta.catalog, catalogSearch]);

  const subtotal = useMemo(
    () => lineItems.reduce((sum, it) => sum + it.hargaSatuan * it.qty, 0),
    [lineItems]
  );

  const safeDiskon = useMemo(() => {
    const parsed = parseInt(diskonInput, 10);
    if (Number.isNaN(parsed) || parsed < 0) return 0;
    return Math.min(parsed, subtotal);
  }, [diskonInput, subtotal]);

  const totalBayar = Math.max(0, subtotal - safeDiskon);

  const stockAdjustments = useMemo(() => {
    if (!transaction) return [];
    const list: {
      stockItemId: string;
      namaItem: string;
      size: string;
      delta: number;
    }[] = [];
    const allIds = new Set<string>([...origQtyById.keys(), ...currentQtyById.keys()]);
    allIds.forEach((sid) => {
      const oldQ = origQtyById.get(sid) || 0;
      const newQ = currentQtyById.get(sid) || 0;
      const delta = newQ - oldQ;
      if (delta !== 0) {
        const ref =
          lineItems.find((li) => li.stockItemId === sid) ||
          transaction.items.find((it) => it.stockItemId === sid);
        if (ref) {
          list.push({
            stockItemId: sid,
            namaItem: ref.namaItem,
            size: ref.size,
            delta,
          });
        }
      }
    });
    return list;
  }, [transaction, origQtyById, currentQtyById, lineItems]);

  const paymentMethodOptions = useMemo(() => {
    const configs = state.settings.paymentMethodConfigs || [];
    if (configs.length === 0) {
      return FALLBACK_PAYMENT_METHODS.map((m) => ({ id: m, label: m, aktif: true }));
    }
    const list = configs.filter(
      (c) => c.aktif || c.method === transaction?.metodePembayaran
    );
    return list.map((c) => ({
      id: c.method,
      label: c.aktif ? c.method : `${c.method} (Nonaktif)`,
      aktif: c.aktif,
    }));
  }, [state.settings.paymentMethodConfigs, transaction?.metodePembayaran]);

  if (!transaction) return null;

  const getMaxQtyForLine = (item: EditableLineItem): number => {
    if (channelMeta.isEventClosed) return item.origQty;
    const baseStock = baseStockById.get(item.stockItemId) || 0;
    return item.origQty + baseStock;
  };

  const handleQtyChange = (stockItemId: string, nextQty: number) => {
    setLineItems((prev) =>
      prev.map((li) => {
        if (li.stockItemId !== stockItemId) return li;
        const maxAllowed = getMaxQtyForLine(li);
        const minAllowed = Math.max(1, li.qtyDiretur);
        const clamped = Math.max(minAllowed, Math.min(maxAllowed, Math.trunc(nextQty) || minAllowed));
        return { ...li, qty: clamped };
      })
    );
  };

  const handleRemoveLine = (stockItemId: string) => {
    if (channelMeta.isEventClosed) return;
    setLineItems((prev) => prev.filter((li) => li.stockItemId !== stockItemId));
  };

  const handleAddCatalogItem = (cat: ChannelCatalogItem) => {
    if (channelMeta.isEventClosed) return;
    const existing = lineItems.find((li) => li.stockItemId === cat.stockItemId);
    const origQ = origQtyById.get(cat.stockItemId) || 0;
    const currentQ = existing?.qty || 0;
    const maxTotalAllowed = origQ + cat.baseStockQty;
    const remainingToTake = maxTotalAllowed - currentQ;
    if (remainingToTake <= 0) return;

    if (existing) {
      handleQtyChange(cat.stockItemId, existing.qty + 1);
    } else {
      setLineItems((prev) => [
        ...prev,
        {
          stockItemId: cat.stockItemId,
          inventoryId: cat.inventoryId,
          kodeItem: cat.kodeItem,
          namaItem: cat.namaItem,
          varian: cat.varian,
          size: cat.size,
          hargaSatuan: cat.hargaJual,
          origQty: origQ,
          qtyDiretur: 0,
          qty: 1,
        },
      ]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateTimeInput || lineItems.length === 0) return;
    const parsedUang = parseInt(uangDiterimaInput, 10);
    const ok = onSave({
      transactionId: transaction.id,
      tanggal: new Date(dateTimeInput).toISOString(),
      kasirId,
      metodePembayaran,
      referensiPembayaran,
      diskon: safeDiskon,
      uangDiterima:
        metodePembayaran === 'Tunai'
          ? Math.max(totalBayar, Number.isNaN(parsedUang) ? totalBayar : parsedUang)
          : totalBayar,
      items: lineItems.map((li) => ({ stockItemId: li.stockItemId, qty: li.qty })),
    });
    if (ok) {
      onClose();
    }
  };

  return (
    <Modal
      isOpen={Boolean(transaction)}
      onClose={onClose}
      title="Edit Transaksi Penjualan"
      subtitle={`${transaction.noTransaksi} · ${transaction.lokasiNama}`}
      maxWidthClass="max-w-3xl"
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
            form="edit-sale-transaction-form"
            disabled={lineItems.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] disabled:opacity-40 rounded-md"
          >
            <Save className="w-4 h-4 text-[#B08D57]" />
            <span>Simpan Perubahan Transaksi</span>
          </button>
        </>
      }
    >
      <form id="edit-sale-transaction-form" onSubmit={handleSubmit} className="space-y-5">
        {channelMeta.isEventClosed && (
          <div className="bg-[#FEF3C7] border border-[#FDE68A] rounded-md p-3 text-xs text-[#92400E] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Event asal transaksi ini sudah berstatus <strong>Selesai</strong>. Anda masih dapat
              mengubah tanggal, kasir, metode pembayaran, atau diskon, namun daftar item dan jumlah
              stok dikunci.
            </span>
          </div>
        )}

        {/* Metadata Transaksi */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">
              Tanggal &amp; Jam
            </label>
            <input
              type="datetime-local"
              required
              value={dateTimeInput}
              onChange={(e) => setDateTimeInput(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">Nama Kasir</label>
            <select
              value={kasirId}
              onChange={(e) => setKasirId(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            >
              {state.cashiers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.namaKasir} ({c.kodeKasir})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">
              Metode Pembayaran
            </label>
            <select
              value={metodePembayaran}
              onChange={(e) => setMetodePembayaran(e.target.value as PaymentMethod)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            >
              {paymentMethodOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">Diskon (Rp)</label>
            <input
              type="number"
              min={0}
              max={subtotal}
              step={1000}
              value={diskonInput}
              onChange={(e) => setDiskonInput(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1">
              Catatan / Referensi Pembayaran (Opsional)
            </label>
            <input
              type="text"
              value={referensiPembayaran}
              onChange={(e) => setReferensiPembayaran(e.target.value)}
              placeholder="Misal: Ref QRIS / BCA / Catatan revisi"
              className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>

          {metodePembayaran === 'Tunai' && (
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Uang Tunai Diterima (Rp)
              </label>
              <input
                type="number"
                min={totalBayar}
                step={1000}
                value={uangDiterimaInput}
                onChange={(e) => setUangDiterimaInput(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
          )}
        </div>

        {/* Daftar Item dalam Transaksi */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#6B6560]">
              Item dalam Transaksi ({lineItems.length} item)
            </label>
            <span className="text-[11px] text-[#6B6560]">
              Stok asal: <strong className="text-[#1C1917]">{transaction.lokasiNama}</strong>
            </span>
          </div>

          {lineItems.length === 0 ? (
            <div className="p-4 text-xs text-center text-[#83434B] bg-[#FDF4F4] border border-[#EBCFD1] rounded-md">
              Semua item dihapus. Silakan tambahkan minimal 1 item dari daftar produk di bawah.
            </div>
          ) : (
            <div className="border border-[#E6E0D6] rounded-md divide-y divide-[#E6E0D6]">
              {lineItems.map((item) => {
                const maxAllowed = getMaxQtyForLine(item);
                const minAllowed = Math.max(1, item.qtyDiretur);
                const canDelete = !channelMeta.isEventClosed && item.qtyDiretur === 0;
                const delta = item.qty - item.origQty;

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
                        Qty awal: {item.origQty} pcs
                        {item.qtyDiretur > 0 && ` · Sudah diretur: ${item.qtyDiretur} pcs`}
                        {!channelMeta.isEventClosed && ` · Maks. bisa diisi: ${maxAllowed} pcs`}
                        {delta !== 0 && (
                          <span
                            className={`ml-1.5 font-semibold ${
                              delta > 0 ? 'text-[#B45309]' : 'text-[#15803D]'
                            }`}
                          >
                            ({delta > 0 ? `ambil +${delta} stok` : `kembali +${Math.abs(delta)} stok`})
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                      <div className="inline-flex items-center border border-[#E6E0D6] rounded-md bg-[#FAF8F5]">
                        <button
                          type="button"
                          disabled={channelMeta.isEventClosed || item.qty <= minAllowed}
                          onClick={() => handleQtyChange(item.stockItemId, item.qty - 1)}
                          className="p-1.5 text-[#1C1917] hover:bg-[#F5EFE6] disabled:opacity-35"
                          title="Kurangi Qty"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min={minAllowed}
                          max={maxAllowed}
                          disabled={channelMeta.isEventClosed}
                          value={item.qty}
                          onChange={(e) =>
                            handleQtyChange(
                              item.stockItemId,
                              parseInt(e.target.value, 10) || minAllowed
                            )
                          }
                          className="w-14 py-1 text-center text-sm font-semibold tabular-nums bg-transparent focus:outline-none disabled:opacity-60"
                        />
                        <button
                          type="button"
                          disabled={channelMeta.isEventClosed || item.qty >= maxAllowed}
                          onClick={() => handleQtyChange(item.stockItemId, item.qty + 1)}
                          className="p-1.5 text-[#1C1917] hover:bg-[#F5EFE6] disabled:opacity-35"
                          title="Tambah Qty"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="w-24 text-right text-xs sm:text-sm font-semibold tabular-nums text-[#1C1917]">
                        {formatRupiah(item.hargaSatuan * item.qty)}
                      </div>

                      <button
                        type="button"
                        disabled={!canDelete}
                        onClick={() => handleRemoveLine(item.stockItemId)}
                        title={
                          item.qtyDiretur > 0
                            ? 'Item yang sudah diretur tidak dapat dihapus'
                            : 'Hapus item dari transaksi'
                        }
                        className="p-1.5 text-[#6B6560] hover:text-[#9F5A62] hover:bg-[#FDF4F4] rounded disabled:opacity-30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Tambah Item dari Stok Lokasi Asal */}
        {!channelMeta.isEventClosed && (
          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#6B6560]">
                Tambah Produk dari {transaction.lokasiNama}
              </label>
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-[#6B6560] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Cari kode, nama produk, varian, size..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                />
              </div>
            </div>

            <div className="border border-[#E6E0D6] rounded-md divide-y divide-[#E6E0D6] max-h-44 overflow-y-auto bg-white">
              {filteredCatalog.length === 0 ? (
                <p className="p-4 text-xs text-center text-[#6B6560]">
                  Tidak ada produk di {transaction.lokasiNama} yang cocok dengan pencarian.
                </p>
              ) : (
                filteredCatalog.map((cat) => {
                  const origQ = origQtyById.get(cat.stockItemId) || 0;
                  const currentQ = currentQtyById.get(cat.stockItemId) || 0;
                  const effectiveRemaining = origQ + cat.baseStockQty - currentQ;
                  const isOut = effectiveRemaining <= 0;

                  return (
                    <div
                      key={cat.stockItemId}
                      className={`px-3 py-2 flex items-center justify-between gap-3 ${
                        isOut ? 'bg-[#FAF8F5]/60 opacity-65' : 'hover:bg-[#FAF8F5]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#1C1917] truncate">
                          {cat.namaItem}
                        </p>
                        <p className="text-[11px] text-[#6B6560] truncate">
                          <span className="font-mono">{cat.kodeItem}</span> · {cat.varian} · Size{' '}
                          {cat.size} · {formatRupiah(cat.hargaJual)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`text-[11px] font-semibold tabular-nums ${
                            isOut ? 'text-[#9F5A62]' : 'text-[#15803D]'
                          }`}
                        >
                          {isOut ? 'Habis (0)' : `Sisa: ${effectiveRemaining} pcs`}
                        </span>
                        <button
                          type="button"
                          disabled={isOut}
                          onClick={() => handleAddCatalogItem(cat)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] disabled:opacity-35 rounded whitespace-nowrap"
                        >
                          <Plus className="w-3 h-3 text-[#B08D57]" />
                          <span>Tambah</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Ringkasan Tagihan & Penyesuaian Stok */}
        <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-4 space-y-2 text-xs tabular-nums">
          <div className="flex justify-between text-[#44403C]">
            <span>Subtotal Item</span>
            <span>{formatRupiah(subtotal)}</span>
          </div>
          <div className="flex justify-between text-[#44403C]">
            <span>Diskon</span>
            <span>-{formatRupiah(safeDiskon)}</span>
          </div>
          <div className="flex justify-between text-sm font-bold text-[#1C1917] pt-1.5 border-t border-[#E6E0D6]">
            <span>Total Bayar Baru</span>
            <span>{formatRupiah(totalBayar)}</span>
          </div>

          {stockAdjustments.length > 0 && (
            <div className="pt-2 border-t border-[#E6E0D6] space-y-1">
              <p className="font-semibold text-[#1C1917]">
                Penyesuaian Stok Otomatis di {transaction.lokasiNama}:
              </p>
              {stockAdjustments.map((adj) => (
                <p key={adj.stockItemId} className="text-[11px] text-[#44403C]">
                  • {adj.namaItem} ({adj.size}):{' '}
                  <strong className={adj.delta > 0 ? 'text-[#B45309]' : 'text-[#15803D]'}>
                    {adj.delta > 0
                      ? `-${adj.delta} pcs (diambil dari stok)`
                      : `+${Math.abs(adj.delta)} pcs (dikembalikan ke stok)`}
                  </strong>
                </p>
              ))}
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
};
