import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CalendarClock,
  CreditCard,
  Landmark,
  Minus,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { DEFAULT_PAYMENT_METHOD_CONFIGS } from '../constants/seedData';
import { useStore } from '../context/StoreContext';
import { PaymentMethod, SaleLocationType, SaleTransaction } from '../types';
import { formatNumber, formatRupiah, toDateTimeLocalInput } from '../utils/format';

interface PosPageProps {
  onTransactionSuccess: (tx: SaleTransaction) => void;
}

interface CatalogStockOption {
  stockItemId: string;
  inventoryId: string;
  kodeItem: string;
  namaItem: string;
  varian: string;
  size: string;
  availableQty: number;
  hargaJual: number;
}

interface CartEntry {
  stockItemId: string;
  qty: number;
}

const PAYMENT_OPTIONS: {
  id: PaymentMethod;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'Tunai', label: 'Tunai', icon: Banknote },
  { id: 'Transfer Bank', label: 'Transfer Bank', icon: Landmark },
  { id: 'QRIS', label: 'QRIS', icon: QrCode },
  { id: 'Kartu Debit/Kredit', label: 'Kartu Debit/Kredit', icon: CreditCard },
];

export const PosPage: React.FC<PosPageProps> = ({ onTransactionSuccess }) => {
  const { state, processSale, addToast } = useStore();

  const activePartners = useMemo(
    () => state.partners.filter((p) => p.aktif),
    [state.partners]
  );
  const activeEvents = useMemo(
    () => state.events.filter((e) => e.status === 'Aktif'),
    [state.events]
  );
  const activeCashiers = useMemo(
    () => state.cashiers.filter((c) => c.aktif),
    [state.cashiers]
  );

  const paymentConfigs = useMemo(() => {
    const raw =
      state.settings.paymentMethodConfigs && state.settings.paymentMethodConfigs.length > 0
        ? state.settings.paymentMethodConfigs
        : DEFAULT_PAYMENT_METHOD_CONFIGS;
    const aktifList = raw.filter((c) => c.aktif);
    return aktifList.length > 0 ? aktifList : DEFAULT_PAYMENT_METHOD_CONFIGS;
  }, [state.settings.paymentMethodConfigs]);

  const availablePaymentOptions = useMemo(() => {
    const cfgMap = new Map(paymentConfigs.map((c) => [c.method, c]));
    return PAYMENT_OPTIONS.filter((opt) => cfgMap.has(opt.id)).map((opt) => ({
      ...opt,
      keterangan: cfgMap.get(opt.id)?.keterangan || '',
    }));
  }, [paymentConfigs]);

  // Location Key format: "ryani", "partner:<partnerId>", or "event:<eventId>"
  const [selectedLocationKey, setSelectedLocationKey] = useState<string>('ryani');
  const [selectedCashierId, setSelectedCashierId] = useState<string>(
    () => activeCashiers[0]?.id || ''
  );
  const [transactionDateInput, setTransactionDateInput] = useState<string>(() =>
    toDateTimeLocalInput(new Date().toISOString())
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [discountInput, setDiscountInput] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    () => availablePaymentOptions[0]?.id || 'Tunai'
  );
  const [cashReceivedInput, setCashReceivedInput] = useState('');
  const [paymentReference, setPaymentReference] = useState('');

  useEffect(() => {
    if (!availablePaymentOptions.some((o) => o.id === paymentMethod) && availablePaymentOptions[0]) {
      setPaymentMethod(availablePaymentOptions[0].id);
    }
  }, [availablePaymentOptions, paymentMethod]);

  // Resolve current location metadata
  const currentLocationMeta = useMemo<{
    lokasiTipe: SaleLocationType;
    lokasiId: string;
    lokasiNama: string;
    partnerNama?: string;
  }>(() => {
    if (selectedLocationKey === 'ryani') {
      return {
        lokasiTipe: 'Gudang Ryani',
        lokasiId: 'ryani',
        lokasiNama: 'Gudang Ryani',
      };
    }
    if (selectedLocationKey.startsWith('partner:')) {
      const partnerId = selectedLocationKey.replace('partner:', '');
      const partner = state.partners.find((p) => p.id === partnerId);
      return {
        lokasiTipe: 'Mitra',
        lokasiId: partnerId,
        lokasiNama: partner ? `Mitra ${partner.namaMitra}` : 'Mitra',
        partnerNama: partner?.namaMitra,
      };
    }
    const eventId = selectedLocationKey.replace('event:', '');
    const ev = activeEvents.find((e) => e.id === eventId);
    return {
      lokasiTipe: 'Event',
      lokasiId: eventId,
      lokasiNama: ev ? ev.namaEvent : 'Event Bazar',
    };
  }, [selectedLocationKey, state.partners, activeEvents]);

  // Catalog items available at the selected location
  const catalogItems = useMemo<CatalogStockOption[]>(() => {
    if (currentLocationMeta.lokasiTipe === 'Gudang Ryani') {
      return state.inventory
        .filter((i) => Math.trunc(i.qty) > 0)
        .map((i) => ({
          stockItemId: i.id,
          inventoryId: i.id,
          kodeItem: i.kodeItem,
          namaItem: i.namaItem,
          varian: i.varian,
          size: i.size,
          availableQty: Math.trunc(i.qty),
          hargaJual: i.hargaJual,
        }));
    }

    if (currentLocationMeta.lokasiTipe === 'Mitra') {
      return state.partnerStocks
        .filter(
          (ps) =>
            Math.trunc(ps.qty) > 0 &&
            (ps.partnerId === currentLocationMeta.lokasiId ||
              ps.mitra === currentLocationMeta.partnerNama)
        )
        .map((ps) => ({
          stockItemId: ps.id,
          inventoryId: ps.inventoryId,
          kodeItem: ps.kodeItem,
          namaItem: ps.namaItem,
          varian: ps.varian,
          size: ps.size,
          availableQty: Math.trunc(ps.qty),
          hargaJual: ps.hargaJual,
        }));
    }

    return state.eventStocks
      .filter((es) => es.eventId === currentLocationMeta.lokasiId && Math.trunc(es.qty) > 0)
      .map((es) => ({
        stockItemId: es.id,
        inventoryId: es.inventoryId,
        kodeItem: es.kodeItem,
        namaItem: es.namaItem,
        varian: es.varian,
        size: es.size,
        availableQty: Math.trunc(es.qty),
        hargaJual: es.hargaJual,
      }));
  }, [currentLocationMeta, state.inventory, state.partnerStocks, state.eventStocks]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return catalogItems;
    return catalogItems.filter(
      (item) =>
        item.kodeItem.toLowerCase().includes(q) ||
        item.namaItem.toLowerCase().includes(q) ||
        item.varian.toLowerCase().includes(q) ||
        item.size.toLowerCase().includes(q)
    );
  }, [catalogItems, searchQuery]);

  const handleLocationChange = (nextKey: string) => {
    setSelectedLocationKey(nextKey);
    setCart([]);
    setDiscountInput('0');
    setCashReceivedInput('');
    setPaymentReference('');
  };

  const addToCart = (item: CatalogStockOption) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.stockItemId === item.stockItemId);
      if (existing) {
        if (existing.qty >= item.availableQty) {
          addToast({
            type: 'warning',
            title: 'Batas Stok Tercapai',
            description: `Stok ${item.namaItem} di lokasi ini hanya tersedia ${item.availableQty} pcs.`,
          });
          return prev;
        }
        return prev.map((c) =>
          c.stockItemId === item.stockItemId ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [...prev, { stockItemId: item.stockItemId, qty: 1 }];
    });
  };

  const updateCartQty = (stockItemId: string, nextQty: number) => {
    const stockObj = catalogItems.find((c) => c.stockItemId === stockItemId);
    if (!stockObj) return;

    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.stockItemId !== stockItemId));
      return;
    }

    if (nextQty > stockObj.availableQty) {
      addToast({
        type: 'warning',
        title: 'Melebihi Stok Tersedia',
        description: `Maksimal pembelian untuk item ini adalah ${stockObj.availableQty} pcs.`,
      });
      return;
    }

    setCart((prev) =>
      prev.map((c) => (c.stockItemId === stockItemId ? { ...c, qty: nextQty } : c))
    );
  };

  const cartDetails = useMemo(() => {
    return cart
      .map((entry) => {
        const product = catalogItems.find((p) => p.stockItemId === entry.stockItemId);
        if (!product || product.availableQty <= 0) return null;
        const safeQty = Math.min(entry.qty, product.availableQty);
        if (safeQty <= 0) return null;
        return {
          ...product,
          cartQty: safeQty,
          lineTotal: product.hargaJual * safeQty,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, catalogItems]);

  const subtotal = useMemo(
    () => cartDetails.reduce((s, item) => s + item.lineTotal, 0),
    [cartDetails]
  );

  const parsedDiscount = Math.max(0, Math.min(parseInt(discountInput, 10) || 0, subtotal));
  const totalBayar = subtotal - parsedDiscount;

  const cashReceived =
    paymentMethod === 'Tunai' ? parseInt(cashReceivedInput, 10) || 0 : totalBayar;
  const changeAmount = paymentMethod === 'Tunai' ? Math.max(0, cashReceived - totalBayar) : 0;
  const isCashShort = paymentMethod === 'Tunai' && cashReceived < totalBayar;

  const handleCheckout = () => {
    if (!selectedCashierId) {
      addToast({
        type: 'error',
        title: 'Kasir Belum Dipilih',
        description: 'Harap pilih nama kasir yang bertugas terlebih dahulu.',
      });
      return;
    }
    if (cartDetails.length === 0) {
      addToast({
        type: 'error',
        title: 'Keranjang Kosong',
        description: 'Pilih minimal satu produk untuk memproses transaksi.',
      });
      return;
    }
    if (paymentMethod === 'Tunai' && cashReceived < totalBayar) {
      addToast({
        type: 'error',
        title: 'Pembayaran Kurang',
        description: 'Nominal uang tunai yang diterima masih kurang dari Total Bayar.',
      });
      return;
    }

    const parsedTxDate = transactionDateInput ? new Date(transactionDateInput) : new Date();
    if (Number.isNaN(parsedTxDate.getTime())) {
      addToast({
        type: 'error',
        title: 'Tanggal Transaksi Tidak Valid',
        description: 'Silakan pilih tanggal dan jam transaksi yang valid.',
      });
      return;
    }

    const res = processSale({
      tanggal: parsedTxDate.toISOString(),
      lokasiTipe: currentLocationMeta.lokasiTipe,
      lokasiId: currentLocationMeta.lokasiId,
      lokasiNama: currentLocationMeta.lokasiNama,
      kasirId: selectedCashierId,
      items: cartDetails.map((c) => ({ stockItemId: c.stockItemId, qty: c.cartQty })),
      diskon: parsedDiscount,
      metodePembayaran: paymentMethod,
      uangDiterima: cashReceived,
      referensiPembayaran: paymentReference,
    });

    if (res.success && res.data) {
      addToast({
        type: 'success',
        title: 'Transaksi Selesai',
        description: `${res.data.noTransaksi} berhasil disimpan & stok diperbarui.`,
      });
      setCart([]);
      setDiscountInput('0');
      setCashReceivedInput('');
      setPaymentReference('');
      setTransactionDateInput(toDateTimeLocalInput(new Date().toISOString()));
      onTransactionSuccess(res.data);
    } else {
      addToast({
        type: 'error',
        title: 'Transaksi Gagal',
        description: res.message,
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Bar Pemilihan Lokasi Sumber Stok, Kasir & Tanggal Transaksi */}
      <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-[#6B6560] mb-1.5">
            Sumber Stok / Lokasi Penjualan
          </label>
          <select
            value={selectedLocationKey}
            onChange={(e) => handleLocationChange(e.target.value)}
            className="w-full px-3 py-2.5 text-sm font-medium bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
          >
            <option value="ryani">Gudang Utama Ryani</option>
            {activePartners.map((p) => (
              <option key={p.id} value={`partner:${p.id}`}>
                Mitra {p.namaMitra}
              </option>
            ))}
            {activeEvents.map((ev) => (
              <option key={ev.id} value={`event:${ev.id}`}>
                Event Aktif: {ev.namaEvent}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#6B6560] mb-1.5">
            Nama Kasir Bertugas
          </label>
          <select
            value={selectedCashierId}
            onChange={(e) => setSelectedCashierId(e.target.value)}
            className="w-full px-3 py-2.5 text-sm font-medium bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
          >
            {activeCashiers.length === 0 ? (
              <option value="">Belum ada kasir aktif</option>
            ) : (
              activeCashiers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.kodeKasir} — {c.namaKasir}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="pos-tx-date"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B6560]"
            >
              <CalendarClock className="w-3.5 h-3.5 text-[#B08D57]" />
              <span>Tanggal Transaksi</span>
            </label>
            <button
              type="button"
              onClick={() => setTransactionDateInput(toDateTimeLocalInput(new Date().toISOString()))}
              className="text-[11px] font-medium text-[#937343] hover:underline"
            >
              Waktu Sekarang
            </button>
          </div>
          <input
            id="pos-tx-date"
            type="datetime-local"
            required
            value={transactionDateInput}
            onChange={(e) => setTransactionDateInput(e.target.value)}
            className="w-full px-3 py-2 text-sm font-medium tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
          />
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Katalog Produk Tersedia */}
        <div className="xl:col-span-7 ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                Koleksi Tersedia — {currentLocationMeta.lokasiNama}
              </h2>
              <p className="text-xs text-[#6B6560] tabular-nums">
                {filteredCatalog.length} SKU siap dijual
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode atau nama produk..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
          </div>

          {filteredCatalog.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-[#E6E0D6] rounded-md">
              <p className="text-sm font-medium text-[#1C1917]">
                Tidak ada stok tersedia di {currentLocationMeta.lokasiNama}.
              </p>
              <p className="text-xs text-[#6B6560] mt-1">
                Alokasikan stok terlebih dahulu atau pilih lokasi penjualan lainnya.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[600px] overflow-y-auto pr-1">
              {filteredCatalog.map((item) => {
                const inCart = cart.find((c) => c.stockItemId === item.stockItemId);
                const cartQty = inCart?.qty || 0;
                const remaining = Math.max(0, item.availableQty - cartQty);
                return (
                  <button
                    key={item.stockItemId}
                    type="button"
                    onClick={() => addToCart(item)}
                    disabled={remaining <= 0}
                    className={`text-left p-4 rounded-md border transition-colors flex flex-col justify-between gap-3 ${
                      cartQty > 0
                        ? 'border-[#B08D57] bg-[#F5EFE6]/45'
                        : 'border-[#E6E0D6] bg-white hover:bg-[#FAF8F5]'
                    } disabled:opacity-55`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B6560]">
                        <span className="font-mono">{item.kodeItem}</span>
                        <span
                          className={`tabular-nums font-medium ${
                            remaining <= 0 ? 'text-[#9F5A62]' : ''
                          }`}
                        >
                          Sisa: {formatNumber(remaining)} pcs
                        </span>
                      </div>
                      <h3 className="font-medium text-sm text-[#1C1917] mt-1 leading-snug">
                        {item.namaItem}
                      </h3>
                      <p className="text-xs text-[#6B6560] mt-0.5">
                        {item.varian} · Size {item.size}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#E6E0D6]/70">
                      <span className="font-semibold text-sm text-[#1C1917] tabular-nums">
                        {formatRupiah(item.hargaJual)}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          remaining <= 0 ? 'text-[#9F5A62]' : 'text-[#937343]'
                        }`}
                      >
                        {remaining <= 0
                          ? `Habis (${cartQty} di keranjang)`
                          : cartQty > 0
                          ? `${cartQty} di keranjang`
                          : '+ Tambah'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Keranjang & Pembayaran (Kanan) */}
        <div className="xl:col-span-5 ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#E6E0D6]">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#B08D57]" />
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                Keranjang Transaksi
              </h2>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs text-[#9F5A62] hover:underline"
              >
                Kosongkan
              </button>
            )}
          </div>

          {cartDetails.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#6B6560]">
              Klik produk di sebelah kiri untuk menambahkan ke keranjang belanja.
            </div>
          ) : (
            <div className="divide-y divide-[#E6E0D6] max-h-64 overflow-y-auto pr-1">
              {cartDetails.map((item) => (
                <div key={item.stockItemId} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#1C1917] truncate">{item.namaItem}</p>
                    <p className="text-xs text-[#6B6560]">
                      {item.varian} · Size {item.size} ·{' '}
                      <span className="tabular-nums">{formatRupiah(item.hargaJual)}</span>
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <div className="inline-flex items-center border border-[#E6E0D6] rounded-md bg-[#FAF8F5]">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.stockItemId, item.cartQty - 1)}
                        aria-label="Kurangi jumlah"
                        className="p-1.5 text-[#44403C] hover:text-[#1C1917]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-semibold tabular-nums">
                        {item.cartQty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.stockItemId, item.cartQty + 1)}
                        aria-label="Tambah jumlah"
                        className="p-1.5 text-[#44403C] hover:text-[#1C1917]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold tabular-nums text-[#1C1917]">
                        {formatRupiah(item.lineTotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.stockItemId, 0)}
                        aria-label="Hapus item"
                        className="text-[#6B6560] hover:text-[#9F5A62]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Ringkasan Hitungan */}
          <div className="pt-3 border-t border-[#E6E0D6] space-y-2.5 text-sm">
            <div className="flex justify-between text-[#44403C]">
              <span>Subtotal</span>
              <span className="font-medium tabular-nums">{formatRupiah(subtotal)}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="pos-discount" className="text-[#44403C]">
                Diskon (Rp)
              </label>
              <input
                id="pos-discount"
                type="number"
                min={0}
                max={subtotal}
                step={5000}
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className="w-36 px-3 py-1.5 text-right text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
            <div className="flex justify-between items-baseline pt-2 border-t border-[#E6E0D6]">
              <span className="font-semibold text-[#1C1917]">Total Bayar</span>
              <span className="font-serif text-2xl font-bold text-[#1C1917] tabular-nums">
                {formatRupiah(totalBayar)}
              </span>
            </div>
          </div>

          {/* Pilihan Metode Pembayaran */}
          <div className="space-y-3 pt-2 border-t border-[#E6E0D6]">
            <span className="block text-xs font-medium text-[#6B6560]">Metode Pembayaran</span>
            <div className="grid grid-cols-2 gap-2">
              {availablePaymentOptions.map((opt) => {
                const Icon = opt.icon;
                const active = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentMethod(opt.id)}
                    className={`flex items-center gap-2 px-3 py-2.5 text-xs font-medium rounded-md border transition-colors ${
                      active
                        ? 'bg-[#1C1917] text-white border-[#1C1917]'
                        : 'bg-[#FAF8F5] text-[#1C1917] border-[#E6E0D6] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? 'text-[#B08D57]' : 'text-[#6B6560]'}`}
                    />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {(() => {
              const selectedInfo = availablePaymentOptions.find((o) => o.id === paymentMethod);
              return selectedInfo?.keterangan ? (
                <p className="text-[11px] text-[#6B6560] bg-[#F5EFE6]/50 border border-[#E6E0D6] rounded px-3 py-1.5">
                  {selectedInfo.keterangan}
                </p>
              ) : null;
            })()}

            {paymentMethod === 'Tunai' ? (
              <div className="space-y-2.5 bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1">
                    Uang Diterima (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={cashReceivedInput}
                    onChange={(e) => setCashReceivedInput(e.target.value)}
                    placeholder={String(totalBayar)}
                    className="w-full px-3 py-2 text-sm font-semibold tabular-nums bg-white border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCashReceivedInput(String(totalBayar))}
                    className="px-2.5 py-1 text-[11px] font-medium bg-white border border-[#E6E0D6] rounded hover:bg-[#F5EFE6]"
                  >
                    Uang Pas
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCashReceivedInput(String(Math.ceil(totalBayar / 50000) * 50000))
                    }
                    className="px-2.5 py-1 text-[11px] font-medium bg-white border border-[#E6E0D6] rounded hover:bg-[#F5EFE6]"
                  >
                    Kelipatan 50rb
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCashReceivedInput(String(Math.ceil(totalBayar / 100000) * 100000))
                    }
                    className="px-2.5 py-1 text-[11px] font-medium bg-white border border-[#E6E0D6] rounded hover:bg-[#F5EFE6]"
                  >
                    Kelipatan 100rb
                  </button>
                </div>

                <div className="flex justify-between items-center pt-1.5 border-t border-[#E6E0D6] text-xs">
                  <span className="text-[#44403C]">Kembalian</span>
                  {isCashShort && cashReceivedInput !== '' ? (
                    <span className="font-semibold text-[#9F5A62] tabular-nums">
                      Kurang {formatRupiah(totalBayar - cashReceived)}
                    </span>
                  ) : (
                    <span className="font-bold text-sm text-[#15803D] tabular-nums">
                      {formatRupiah(changeAmount)}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-3.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[#6B6560]">Nominal Pembayaran ({paymentMethod})</span>
                  <span className="font-semibold text-[#1C1917] tabular-nums">
                    {formatRupiah(totalBayar)}
                  </span>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1">
                    Catatan / No. Referensi Bukti (Opsional)
                  </label>
                  <input
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="Misal: BCA · REF-882910"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                  />
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleCheckout}
            disabled={cartDetails.length === 0}
            className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#1C1917] hover:bg-[#332E2A] disabled:opacity-40 rounded-md transition-colors"
          >
            Selesaikan Transaksi &amp; Cetak Struk
          </button>
        </div>
      </div>
    </div>
  );
};
