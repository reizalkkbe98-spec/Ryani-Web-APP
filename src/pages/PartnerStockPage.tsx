import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Edit3,
  FileText,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  Send,
  Store,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { EditTransactionDateModal } from '../components/transactions/EditTransactionDateModal';
import { EditTransactionModal } from '../components/transactions/EditTransactionModal';
import { SaleReturnModal } from '../components/transactions/SaleReturnModal';
import { Modal } from '../components/ui/Modal';
import { StockStatusFilterBar } from '../components/ui/StockStatusFilterBar';
import { useStore } from '../context/StoreContext';
import { Partner, PartnerStockItem, SaleTransaction } from '../types';
import { formatDateTime, formatNumber, formatRupiah } from '../utils/format';
import {
  ALL_STOCK_STATUSES,
  formatStockStatusFilterLabel,
  getStockStatusMeta,
  StockStatusKey,
} from '../utils/stockStatus';

interface PartnerStockPageProps {
  onOpenReceipt: (tx: SaleTransaction) => void;
  onPrintPartnerReport: (payload: {
    partner: Partner;
    stocks: PartnerStockItem[];
    mutations: ReturnType<typeof useStore>['state']['mutations'];
    lowStockThreshold: number;
    grossSales: number;
    returnTotal: number;
    netSales: number;
    statusFilterLabel?: string;
  }) => void;
}

type PartnerSubTab = 'stock' | 'transactions' | 'report';

export const PartnerStockPage: React.FC<PartnerStockPageProps> = ({
  onOpenReceipt,
  onPrintPartnerReport,
}) => {
  const {
    state,
    addPartner,
    updatePartner,
    sendBulkStockToPartner,
    returnStockFromPartner,
    updatePartnerStockPrice,
    processSaleReturn,
    editSaleTransaction,
    updateTransactionDate,
    updateSettings,
    addToast,
  } = useStore();

  const [selectedPartnerId, setSelectedPartnerId] = useState<string>(
    () => state.partners[0]?.id || ''
  );
  const [subTab, setSubTab] = useState<PartnerSubTab>('stock');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatuses, setSelectedStatuses] = useState<StockStatusKey[]>([
    ...ALL_STOCK_STATUSES,
  ]);

  // Partner CRUD Modal
  const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<Partner | null>(null);
  const [kodeMitra, setKodeMitra] = useState('');
  const [namaMitra, setNamaMitra] = useState('');
  const [kontakMitra, setKontakMitra] = useState('');
  const [catatanMitra, setCatatanMitra] = useState('');
  const [aktifMitra, setAktifMitra] = useState(true);

  // Bulk Send Stock Modal
  const [isSendOpen, setIsSendOpen] = useState(false);
  const [sendSearchQuery, setSendSearchQuery] = useState('');
  const [selectedSendItems, setSelectedSendItems] = useState<
    { inventoryId: string; qty: string; customPrice: string }[]
  >([]);
  const [sendNote, setSendNote] = useState('');

  // Return Stock to Warehouse Modal
  const [returnTarget, setReturnTarget] = useState<PartnerStockItem | null>(null);
  const [returnQty, setReturnQty] = useState('1');
  const [returnNote, setReturnNote] = useState('');

  // Custom Partner Price Modal
  const [priceTarget, setPriceTarget] = useState<PartnerStockItem | null>(null);
  const [newPartnerPrice, setNewPartnerPrice] = useState('');

  // Transaction Edit, Date Edit & Sales Return Modals
  const [editTx, setEditTx] = useState<SaleTransaction | null>(null);
  const [dateEditTx, setDateEditTx] = useState<SaleTransaction | null>(null);
  const [saleReturnTx, setSaleReturnTx] = useState<SaleTransaction | null>(null);
  const [isPickReturnTxOpen, setIsPickReturnTxOpen] = useState(false);

  const activePartner = useMemo(() => {
    return state.partners.find((p) => p.id === selectedPartnerId) || state.partners[0] || null;
  }, [state.partners, selectedPartnerId]);

  const lowThreshold = state.settings.partnerLowStockThreshold ?? 3;

  const availableWarehouseItems = useMemo(
    () => state.inventory.filter((i) => i.qty > 0),
    [state.inventory]
  );

  const inventoryById = useMemo(
    () => new Map(state.inventory.map((i) => [i.id, i])),
    [state.inventory]
  );

  const filteredWarehouseForSend = useMemo(() => {
    const q = sendSearchQuery.trim().toLowerCase();
    return [...state.inventory]
      .filter(
        (i) =>
          !q ||
          i.kodeItem.toLowerCase().includes(q) ||
          i.namaItem.toLowerCase().includes(q) ||
          i.varian.toLowerCase().includes(q) ||
          i.size.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (a.qty > 0 && b.qty === 0) return -1;
        if (a.qty === 0 && b.qty > 0) return 1;
        return a.namaItem.localeCompare(b.namaItem);
      });
  }, [state.inventory, sendSearchQuery]);

  const allPartnerStocksForActive = useMemo(() => {
    if (!activePartner) return [];
    return state.partnerStocks.filter(
      (ps) => ps.partnerId === activePartner.id || ps.mitra === activePartner.namaMitra
    );
  }, [state.partnerStocks, activePartner]);

  const searchFilteredPartnerStocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPartnerStocksForActive.filter((ps) => {
      return (
        !q ||
        ps.kodeItem.toLowerCase().includes(q) ||
        ps.namaItem.toLowerCase().includes(q) ||
        ps.varian.toLowerCase().includes(q) ||
        ps.size.toLowerCase().includes(q)
      );
    });
  }, [allPartnerStocksForActive, searchQuery]);

  const partnerStatusCounts = useMemo(() => {
    let available = 0;
    let low = 0;
    let empty = 0;
    searchFilteredPartnerStocks.forEach((ps) => {
      const st = getStockStatusMeta(ps.qty, lowThreshold).key;
      if (st === 'available') available += 1;
      else if (st === 'low') low += 1;
      else empty += 1;
    });
    return { available, low, empty };
  }, [searchFilteredPartnerStocks, lowThreshold]);

  const reportStatusCounts = useMemo(() => {
    let available = 0;
    let low = 0;
    let empty = 0;
    allPartnerStocksForActive.forEach((ps) => {
      const st = getStockStatusMeta(ps.qty, lowThreshold).key;
      if (st === 'available') available += 1;
      else if (st === 'low') low += 1;
      else empty += 1;
    });
    return { available, low, empty };
  }, [allPartnerStocksForActive, lowThreshold]);

  const filteredPartnerStocks = useMemo(() => {
    return searchFilteredPartnerStocks.filter((ps) =>
      selectedStatuses.includes(getStockStatusMeta(ps.qty, lowThreshold).key)
    );
  }, [searchFilteredPartnerStocks, selectedStatuses, lowThreshold]);

  const reportFilteredStocks = useMemo(() => {
    return allPartnerStocksForActive.filter((ps) =>
      selectedStatuses.includes(getStockStatusMeta(ps.qty, lowThreshold).key)
    );
  }, [allPartnerStocksForActive, selectedStatuses, lowThreshold]);

  const partnerSummary = useMemo(() => {
    const totalQty = allPartnerStocksForActive.reduce((s, p) => s + p.qty, 0);
    const totalValue = allPartnerStocksForActive.reduce((s, p) => s + p.qty * p.hargaJual, 0);
    const activeSku = allPartnerStocksForActive.filter((p) => p.qty > 0).length;
    const lowItems = allPartnerStocksForActive.filter((p) => p.qty > 0 && p.qty <= lowThreshold);
    const emptyItems = allPartnerStocksForActive.filter((p) => p.qty === 0);
    return { totalQty, totalValue, activeSku, lowItems, emptyItems };
  }, [allPartnerStocksForActive, lowThreshold]);

  const reportFilteredSummary = useMemo(() => {
    const totalQty = reportFilteredStocks.reduce((s, p) => s + p.qty, 0);
    const totalValue = reportFilteredStocks.reduce((s, p) => s + p.qty * p.hargaJual, 0);
    let available = 0;
    let low = 0;
    let empty = 0;
    reportFilteredStocks.forEach((ps) => {
      const st = getStockStatusMeta(ps.qty, lowThreshold).key;
      if (st === 'available') available += 1;
      else if (st === 'low') low += 1;
      else empty += 1;
    });
    return { totalQty, totalValue, available, low, empty };
  }, [reportFilteredStocks, lowThreshold]);

  const partnerTransactions = useMemo(() => {
    if (!activePartner) return [];
    return state.transactions.filter(
      (tx) =>
        tx.lokasiId === activePartner.id ||
        tx.lokasiId === activePartner.namaMitra ||
        tx.lokasiTipe === activePartner.namaMitra ||
        tx.lokasiNama === `Mitra ${activePartner.namaMitra}`
    );
  }, [state.transactions, activePartner]);

  const partnerTxFinancials = useMemo(() => {
    let grossSales = 0;
    let returnTotal = 0;
    for (const tx of partnerTransactions) {
      if (tx.jenisTransaksi === 'Retur Penjualan' || tx.totalBayar < 0) {
        returnTotal += Math.abs(tx.totalBayar);
      } else {
        grossSales += tx.totalBayar;
      }
    }
    return {
      grossSales,
      returnTotal,
      netSales: grossSales - returnTotal,
    };
  }, [partnerTransactions]);

  const eligibleReturnableTxs = useMemo(() => {
    return partnerTransactions.filter((tx) => {
      if (tx.jenisTransaksi === 'Retur Penjualan') return false;
      return tx.items.some((it) => it.qty - (it.qtyDiretur || 0) > 0);
    });
  }, [partnerTransactions]);

  const partnerMutations = useMemo(() => {
    if (!activePartner) return [];
    const needle = activePartner.namaMitra.toLowerCase();
    return state.mutations.filter(
      (m) =>
        m.dariLokasi.toLowerCase().includes(needle) ||
        m.keLokasi.toLowerCase().includes(needle)
    );
  }, [state.mutations, activePartner]);

  // Partner CRUD Handlers
  const openAddPartnerModal = () => {
    setEditingPartner(null);
    const nextIdx = state.partners.length + 1;
    setKodeMitra(`M${String(nextIdx).padStart(2, '0')}`);
    setNamaMitra('');
    setKontakMitra('');
    setCatatanMitra('');
    setAktifMitra(true);
    setIsPartnerModalOpen(true);
  };

  const openEditPartnerModal = (partner: Partner) => {
    setEditingPartner(partner);
    setKodeMitra(partner.kodeMitra);
    setNamaMitra(partner.namaMitra);
    setKontakMitra(partner.kontak || '');
    setCatatanMitra(partner.catatan || '');
    setAktifMitra(partner.aktif);
    setIsPartnerModalOpen(true);
  };

  const handlePartnerFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingPartner) {
      const res = updatePartner(editingPartner.id, {
        kodeMitra,
        namaMitra,
        kontak: kontakMitra,
        catatan: catatanMitra,
        aktif: aktifMitra,
      });
      if (res.success) {
        addToast({ type: 'success', title: 'Mitra Diperbarui', description: res.message });
        setIsPartnerModalOpen(false);
      } else {
        addToast({ type: 'error', title: 'Gagal Memperbarui', description: res.message });
      }
    } else {
      const res = addPartner({
        kodeMitra,
        namaMitra,
        kontak: kontakMitra,
        catatan: catatanMitra,
        aktif: aktifMitra,
      });
      if (res.success && res.data) {
        addToast({ type: 'success', title: 'Mitra Ditambahkan', description: res.message });
        setSelectedPartnerId(res.data.id);
        setIsPartnerModalOpen(false);
      } else {
        addToast({ type: 'error', title: 'Gagal Menambahkan', description: res.message });
      }
    }
  };

  // Bulk Send & Return Stock Handlers
  const openSendModal = () => {
    setSendSearchQuery('');
    setSelectedSendItems([]);
    setSendNote('');
    setIsSendOpen(true);
  };

  const toggleSendItem = (invId: string) => {
    const found = inventoryById.get(invId);
    if (!found || found.qty <= 0) return;
    setSelectedSendItems((prev) => {
      const exists = prev.some((it) => it.inventoryId === invId);
      if (exists) {
        return prev.filter((it) => it.inventoryId !== invId);
      }
      return [...prev, { inventoryId: invId, qty: '1', customPrice: String(found.hargaJual) }];
    });
  };

  const selectAllVisibleForSend = () => {
    setSelectedSendItems((prev) => {
      const existingIds = new Set(prev.map((it) => it.inventoryId));
      const additions = filteredWarehouseForSend
        .filter((i) => i.qty > 0 && !existingIds.has(i.id))
        .map((i) => ({
          inventoryId: i.id,
          qty: '1',
          customPrice: String(i.hargaJual),
        }));
      return [...prev, ...additions];
    });
  };

  const clearSendSelection = () => {
    setSelectedSendItems([]);
  };

  const updateSendItemField = (
    invId: string,
    field: 'qty' | 'customPrice',
    value: string
  ) => {
    setSelectedSendItems((prev) =>
      prev.map((it) => (it.inventoryId === invId ? { ...it, [field]: value } : it))
    );
  };

  const sendDraftDetails = useMemo(() => {
    return selectedSendItems
      .map((draft) => {
        const warehouseItem = inventoryById.get(draft.inventoryId);
        if (!warehouseItem) return null;
        const parsedQty = Number(draft.qty);
        const isQtyValid =
          draft.qty.trim() !== '' &&
          Number.isInteger(parsedQty) &&
          parsedQty >= 1 &&
          parsedQty <= warehouseItem.qty;
        const parsedPrice =
          draft.customPrice.trim() === ''
            ? warehouseItem.hargaJual
            : Number(draft.customPrice);
        const isPriceValid =
          Number.isFinite(parsedPrice) && parsedPrice >= 0;
        const safeQty = isQtyValid ? parsedQty : 0;
        const safePrice = isPriceValid ? Math.round(parsedPrice) : warehouseItem.hargaJual;
        return {
          ...draft,
          warehouseItem,
          parsedQty,
          parsedPrice,
          isQtyValid,
          isPriceValid,
          lineValue: safeQty * safePrice,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [selectedSendItems, inventoryById]);

  const sendSummary = useMemo(() => {
    const totalKinds = sendDraftDetails.length;
    const totalQty = sendDraftDetails.reduce(
      (s, d) => s + (d.isQtyValid ? d.parsedQty : 0),
      0
    );
    const totalValue = sendDraftDetails.reduce((s, d) => s + d.lineValue, 0);
    const hasInvalid =
      totalKinds === 0 ||
      sendDraftDetails.some((d) => !d.isQtyValid || !d.isPriceValid);
    return { totalKinds, totalQty, totalValue, hasInvalid };
  }, [sendDraftDetails]);

  const handleSendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePartner) return;
    if (sendDraftDetails.length === 0) {
      addToast({
        type: 'error',
        title: 'Belum Ada Barang Dipilih',
        description: 'Centang minimal 1 produk gudang untuk dikirim ke mitra.',
      });
      return;
    }
    if (sendSummary.hasInvalid) {
      addToast({
        type: 'error',
        title: 'Periksa Jumlah / Harga Kirim',
        description: 'Pastikan setiap jumlah kirim minimal 1 pcs dan tidak melebihi stok gudang.',
      });
      return;
    }

    const res = sendBulkStockToPartner({
      partnerId: activePartner.id,
      mitra: activePartner.namaMitra,
      items: sendDraftDetails.map((d) => ({
        inventoryId: d.inventoryId,
        qty: d.parsedQty,
        customPrice: Math.round(d.parsedPrice),
      })),
      keterangan: sendNote,
    });

    if (res.success) {
      addToast({ type: 'success', title: 'Stok Terkirim', description: res.message });
      setIsSendOpen(false);
    } else {
      addToast({ type: 'error', title: 'Pengiriman Gagal', description: res.message });
    }
  };

  const handleReturnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    const qtyNum = parseInt(returnQty, 10);
    const res = returnStockFromPartner({
      partnerStockId: returnTarget.id,
      qty: Number.isNaN(qtyNum) ? 0 : qtyNum,
      keterangan: returnNote,
    });
    if (res.success) {
      addToast({ type: 'success', title: 'Retur Berhasil', description: res.message });
      setReturnTarget(null);
    } else {
      addToast({ type: 'error', title: 'Retur Gagal', description: res.message });
    }
  };

  const handlePriceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!priceTarget) return;
    const parsed = parseInt(newPartnerPrice, 10);
    if (Number.isNaN(parsed) || parsed < 0) {
      addToast({ type: 'error', title: 'Harga tidak valid', description: 'Masukkan nominal >= 0.' });
      return;
    }
    const res = updatePartnerStockPrice(priceTarget.id, parsed);
    if (res.success) {
      addToast({ type: 'success', title: 'Harga Mitra Diperbarui', description: res.message });
      setPriceTarget(null);
    } else {
      addToast({ type: 'error', title: 'Gagal Mengubah Harga', description: res.message });
    }
  };

  const selectedSendIdSet = useMemo(
    () => new Set(selectedSendItems.map((it) => it.inventoryId)),
    [selectedSendItems]
  );

  return (
    <div className="space-y-6">
      {/* Selector Mitra Dinamis & Tombol Tambah Mitra */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap p-1 ryani-surface border border-[#E6E0D6] rounded-lg gap-1">
            {state.partners.map((partner) => (
              <button
                key={partner.id}
                type="button"
                onClick={() => setSelectedPartnerId(partner.id)}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activePartner?.id === partner.id
                    ? 'bg-[#1C1917] text-white'
                    : 'text-[#6B6560] hover:text-[#1C1917]'
                }`}
              >
                {partner.namaMitra}
                {!partner.aktif && ' (Nonaktif)'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={openAddPartnerModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] hover:bg-[#FAF8F5] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4 text-[#B08D57]" />
            <span>Tambah Mitra</span>
          </button>

          {activePartner && (
            <button
              type="button"
              onClick={() => openEditPartnerModal(activePartner)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#6B6560] hover:text-[#1C1917] bg-white border border-[#E6E0D6] hover:bg-[#FAF8F5] rounded-lg transition-colors whitespace-nowrap shrink-0"
              title="Edit info mitra"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Mitra</span>
            </button>
          )}
        </div>

        {activePartner && (
          <button
            type="button"
            onClick={openSendModal}
            disabled={availableWarehouseItems.length === 0 || !activePartner.aktif}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            <Send className="w-4 h-4 text-[#B08D57]" />
            <span>Kirim Stok ke {activePartner.namaMitra}</span>
          </button>
        )}
      </div>

      {!activePartner ? (
        <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-12 text-center">
          <p className="text-sm font-medium text-[#1C1917]">Belum ada mitra yang terdaftar.</p>
          <p className="text-xs text-[#6B6560] mt-1">
            Klik &ldquo;Tambah Mitra&rdquo; untuk menambahkan mitra distribusi butik RYANI.
          </p>
        </div>
      ) : (
        <>
          {/* Ringkasan Eksekutif Mitra Terpilih */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <div className="flex items-center justify-between text-xs text-[#6B6560]">
                <span>Mitra Terpilih</span>
                <Store className="w-4 h-4 text-[#B08D57]" />
              </div>
              <div className="mt-1 font-serif text-xl font-semibold text-[#1C1917]">
                {activePartner.namaMitra}
              </div>
              <div className="text-xs text-[#6B6560] mt-0.5">
                {activePartner.kodeMitra} · {activePartner.aktif ? 'Aktif' : 'Nonaktif'}
                {activePartner.kontak ? ` · ${activePartner.kontak}` : ''}
              </div>
            </div>

            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Stok Tersedia &amp; Nilai</span>
              <div className="mt-1 text-xl font-semibold text-[#1C1917] tabular-nums">
                {formatNumber(partnerSummary.totalQty)} pcs{' '}
                <span className="text-xs font-normal text-[#6B6560]">
                  ({partnerSummary.activeSku} SKU)
                </span>
              </div>
              <div className="text-xs text-[#6B6560] tabular-nums mt-0.5">
                Nilai: {formatRupiah(partnerSummary.totalValue)}
              </div>
            </div>

            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">
                Peringatan Stok (&le; {lowThreshold} pcs)
              </span>
              <div className="mt-1 text-xl font-semibold tabular-nums">
                <span className="text-[#B45309]">{partnerSummary.lowItems.length} menipis</span>
                <span className="text-[#6B6560] font-normal mx-1.5">·</span>
                <span className="text-[#9F5A62]">{partnerSummary.emptyItems.length} habis</span>
              </div>
              <div className="text-xs text-[#6B6560] mt-0.5">
                Dari {allPartnerStocksForActive.length} item terdaftar
              </div>
            </div>

            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Penjualan Bersih Mitra</span>
              <div className="mt-1 text-xl font-semibold text-[#1C1917] tabular-nums">
                {formatRupiah(partnerTxFinancials.netSales)}
              </div>
              <div className="text-xs text-[#6B6560] tabular-nums mt-0.5">
                Kotor {formatRupiah(partnerTxFinancials.grossSales)} · Retur{' '}
                <span className="text-[#9F5A62]">
                  {formatRupiah(partnerTxFinancials.returnTotal)}
                </span>
              </div>
            </div>
          </div>

          {/* Sub-Navigasi Fitur Mitra */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E6E0D6] pb-3">
            <div className="inline-flex p-1 ryani-surface border border-[#E6E0D6] rounded-lg self-start">
              <button
                type="button"
                onClick={() => setSubTab('stock')}
                className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  subTab === 'stock'
                    ? 'bg-[#F5EFE6] text-[#1C1917] font-semibold'
                    : 'text-[#6B6560] hover:text-[#1C1917]'
                }`}
              >
                Kelola Stok Mitra
              </button>
              <button
                type="button"
                onClick={() => setSubTab('transactions')}
                className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  subTab === 'transactions'
                    ? 'bg-[#F5EFE6] text-[#1C1917] font-semibold'
                    : 'text-[#6B6560] hover:text-[#1C1917]'
                }`}
              >
                Transaksi &amp; Retur ({partnerTransactions.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab('report')}
                className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  subTab === 'report'
                    ? 'bg-[#F5EFE6] text-[#1C1917] font-semibold'
                    : 'text-[#6B6560] hover:text-[#1C1917]'
                }`}
              >
                Laporan Stok &amp; Menipis
              </button>
            </div>

            {subTab === 'report' && (
              <button
                type="button"
                onClick={() => {
                  if (!activePartner) {
                    addToast({
                      type: 'error',
                      title: 'Mitra Belum Dipilih',
                      description: 'Pilih mitra terlebih dahulu sebelum mencetak laporan stok.',
                    });
                    return;
                  }
                  if (reportFilteredStocks.length === 0 && partnerMutations.length === 0) {
                    addToast({
                      type: 'warning',
                      title: 'Data Laporan Stok Kosong',
                      description: `Tidak ada data stok atau riwayat mutasi untuk Mitra ${activePartner.namaMitra} pada filter saat ini.`,
                    });
                    return;
                  }
                  onPrintPartnerReport({
                    partner: activePartner,
                    stocks: reportFilteredStocks,
                    mutations: partnerMutations,
                    lowStockThreshold: lowThreshold,
                    grossSales: partnerTxFinancials.grossSales,
                    returnTotal: partnerTxFinancials.returnTotal,
                    netSales: partnerTxFinancials.netSales,
                    statusFilterLabel: formatStockStatusFilterLabel(selectedStatuses),
                  });
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <Printer className="w-4 h-4 text-[#B08D57]" />
                <span>Cetak Laporan Stok Mitra (A4)</span>
              </button>
            )}
          </div>

          {/* SUB-TAB 1: KELOLA STOK MITRA */}
          {subTab === 'stock' && (
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari produk di mitra..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                  />
                </div>

                <div className="flex items-center gap-2 text-xs text-[#6B6560]">
                  <label htmlFor="partner-threshold-input" className="whitespace-nowrap">
                    Batas Stok Menipis (pcs):
                  </label>
                  <input
                    id="partner-threshold-input"
                    type="number"
                    min={0}
                    value={lowThreshold}
                    onChange={(e) =>
                      updateSettings({
                        partnerLowStockThreshold: Math.max(0, parseInt(e.target.value, 10) || 0),
                      })
                    }
                    className="w-16 px-2 py-1 text-right font-semibold tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded focus:outline-none focus:border-[#B08D57] text-[#1C1917]"
                  />
                </div>
              </div>

              <StockStatusFilterBar
                selectedStatuses={selectedStatuses}
                onChange={setSelectedStatuses}
                counts={partnerStatusCounts}
              />

              <div className="overflow-x-auto border-t border-[#E6E0D6] pt-2">
                {filteredPartnerStocks.length === 0 ? (
                  <div className="py-12 text-center">
                    <p className="text-sm font-medium text-[#1C1917]">
                      Tidak ada stok produk yang sesuai di Mitra {activePartner.namaMitra}.
                    </p>
                    <p className="text-xs text-[#6B6560] mt-1">
                      Kirim stok dari Gudang Ryani atau ubah filter keterangan status di atas.
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-sm border-collapse min-w-[840px]">
                    <thead>
                      <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                        <th className="py-3 pr-3 text-left font-medium">Kode Item</th>
                        <th className="py-3 px-3 text-left font-medium">Nama Produk</th>
                        <th className="py-3 px-3 text-left font-medium">Varian &amp; Size</th>
                        <th className="py-3 px-3 text-right font-medium">Stok Mitra</th>
                        <th className="py-3 px-3 text-left font-medium">Keterangan</th>
                        <th className="py-3 px-3 text-right font-medium">Harga Jual</th>
                        <th className="py-3 px-3 text-right font-medium">Nilai Stok</th>
                        <th className="py-3 px-3 text-left font-medium">Diperbarui</th>
                        <th className="py-3 pl-3 text-right font-medium">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6E0D6]">
                      {filteredPartnerStocks.map((item) => {
                        const status = getStockStatusMeta(item.qty, lowThreshold);
                        return (
                          <tr key={item.id} className="hover:bg-[#FAF8F5]/80">
                            <td className="py-3 pr-3 font-mono text-xs font-medium text-[#1C1917]">
                              {item.kodeItem}
                            </td>
                            <td className="py-3 px-3 font-medium text-[#1C1917]">
                              {item.namaItem}
                            </td>
                            <td className="py-3 px-3 text-[#44403C]">
                              {item.varian} · Size {item.size}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {status.key !== 'available' && (
                                  <AlertTriangle className={`w-3.5 h-3.5 ${status.textClass}`} />
                                )}
                                <span className={`font-semibold ${status.textClass}`}>
                                  {formatNumber(item.qty)} pcs
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span
                                className={`inline-block px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap ${status.badgeClass}`}
                              >
                                {status.label}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right font-semibold tabular-nums text-[#1C1917]">
                              {formatRupiah(item.hargaJual)}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-[#44403C]">
                              {formatRupiah(item.qty * item.hargaJual)}
                            </td>
                            <td className="py-3 px-3 text-xs text-[#6B6560] tabular-nums">
                              {formatDateTime(item.updatedAt)}
                            </td>
                            <td className="py-3 pl-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPriceTarget(item);
                                    setNewPartnerPrice(String(item.hargaJual));
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1C1917] bg-[#FAF8F5] border border-[#E6E0D6] hover:bg-[#F5EFE6] rounded transition-colors whitespace-nowrap shrink-0"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-[#B08D57]" />
                                  <span>Harga</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReturnTarget(item);
                                    setReturnQty(item.qty > 0 ? '1' : '0');
                                    setReturnNote('');
                                  }}
                                  disabled={item.qty <= 0}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1C1917] bg-white border border-[#E6E0D6] hover:bg-[#FAF8F5] disabled:opacity-40 rounded transition-colors whitespace-nowrap shrink-0"
                                >
                                  <ArrowDownLeft className="w-3.5 h-3.5 text-[#937343]" />
                                  <span>Retur ke Ryani</span>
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
          )}

          {/* SUB-TAB 2: TRANSAKSI & RETUR PENJUALAN MITRA */}
          {subTab === 'transactions' && (
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6E0D6]">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                    Riwayat Transaksi &amp; Retur — Mitra {activePartner.namaMitra}
                  </h2>
                  <p className="text-xs text-[#6B6560] mt-0.5">
                    Seluruh penjualan POS dan retur penjualan di mitra ini tercatat di sini dan
                    otomatis menyesuaikan stok mitra.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsPickReturnTxOpen(true)}
                  disabled={eligibleReturnableTxs.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] disabled:opacity-40 rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
                >
                  <RotateCcw className="w-4 h-4 text-[#B08D57]" />
                  <span>Catat Retur Penjualan</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                {partnerTransactions.length === 0 ? (
                  <div className="py-12 text-center text-sm text-[#6B6560]">
                    Belum ada transaksi penjualan atau retur di Mitra {activePartner.namaMitra}.
                  </div>
                ) : (
                  <table className="w-full text-sm border-collapse min-w-[900px]">
                    <thead>
                      <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                        <th className="py-3 pr-3 text-left font-medium">No. Transaksi</th>
                        <th className="py-3 px-3 text-left font-medium">Jenis &amp; Status</th>
                        <th className="py-3 px-3 text-left font-medium">Tanggal</th>
                        <th className="py-3 px-3 text-left font-medium">Kasir</th>
                        <th className="py-3 px-3 text-left font-medium">Rincian Item</th>
                        <th className="py-3 px-3 text-right font-medium">Diskon</th>
                        <th className="py-3 px-3 text-right font-medium">Total</th>
                        <th className="py-3 pl-3 text-right font-medium">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6E0D6]">
                      {partnerTransactions.map((tx) => {
                        const isReturn = tx.jenisTransaksi === 'Retur Penjualan';
                        const hasReturnable =
                          !isReturn &&
                          tx.items.some((it) => it.qty - (it.qtyDiretur || 0) > 0);
                        return (
                          <tr key={tx.id} className="hover:bg-[#FAF8F5]/80">
                            <td className="py-3 pr-3 font-mono text-xs font-medium text-[#1C1917]">
                              {tx.noTransaksi}
                              {tx.referensiTransaksiAsal && (
                                <span className="block text-[11px] text-[#6B6560] font-sans">
                                  Asal: {tx.referensiTransaksiAsal}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-xs">
                              <span
                                className={`font-semibold ${
                                  isReturn ? 'text-[#9F5A62]' : 'text-[#15803D]'
                                }`}
                              >
                                {isReturn ? 'Retur Penjualan' : 'Penjualan'}
                              </span>
                              {!isReturn && tx.statusRetur && tx.statusRetur !== 'Normal' && (
                                <span className="block text-[11px] text-[#B45309]">
                                  {tx.statusRetur}
                                </span>
                              )}
                              {isReturn && tx.alasanRetur && (
                                <span className="block text-[11px] text-[#6B6560] max-w-[180px] truncate">
                                  {tx.alasanRetur}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-xs text-[#44403C] tabular-nums whitespace-nowrap">
                              {formatDateTime(tx.tanggal)}
                            </td>
                            <td className="py-3 px-3 text-xs text-[#44403C]">{tx.namaKasir}</td>
                            <td className="py-3 px-3 text-xs text-[#44403C]">
                              {tx.items.map((i) => `${i.namaItem} (${i.qty})`).join(', ')}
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
                              <div className="inline-flex items-center gap-1.5">
                                {!isReturn && (
                                  <button
                                    type="button"
                                    onClick={() => setEditTx(tx)}
                                    title="Edit Lengkap Transaksi & Item"
                                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#1C1917] bg-[#F5EFE6] border border-[#E6E0D6] hover:bg-[#EDE4D6] rounded whitespace-nowrap"
                                  >
                                    <Edit3 className="w-3.5 h-3.5 text-[#937343]" />
                                    <span>Edit</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setDateEditTx(tx)}
                                  title="Edit Tanggal Transaksi"
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#1C1917] bg-[#FAF8F5] border border-[#E6E0D6] hover:bg-[#F5EFE6] rounded whitespace-nowrap"
                                >
                                  <CalendarClock className="w-3.5 h-3.5 text-[#B08D57]" />
                                  <span>Tanggal</span>
                                </button>
                                {hasReturnable && (
                                  <button
                                    type="button"
                                    onClick={() => setSaleReturnTx(tx)}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#9F5A62] bg-[#FDF4F4] border border-[#EBCFD1] hover:bg-[#F9E8E8] rounded whitespace-nowrap"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>Retur</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onOpenReceipt(tx)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#1C1917] bg-white border border-[#E6E0D6] hover:bg-[#FAF8F5] rounded whitespace-nowrap"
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
          )}

          {/* SUB-TAB 3: LAPORAN STOK, STOK MENIPIS/HABIS & MUTASI MITRA */}
          {subTab === 'report' && (
            <div className="space-y-6">
              {/* Filter Status & Ambang Batas Laporan Mitra */}
              <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#1C1917]">
                      Filter Laporan Stok — {activePartner.namaMitra}
                    </h3>
                    <p className="text-xs text-[#6B6560]">
                      Pilih satu atau beberapa status stok; ringkasan, tabel, dan PDF A4 otomatis
                      menyesuaikan.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#6B6560]">
                    <label htmlFor="partner-report-threshold-input" className="whitespace-nowrap">
                      Batas Stok Menipis (pcs):
                    </label>
                    <input
                      id="partner-report-threshold-input"
                      type="number"
                      min={0}
                      value={lowThreshold}
                      onChange={(e) =>
                        updateSettings({
                          partnerLowStockThreshold: Math.max(0, parseInt(e.target.value, 10) || 0),
                        })
                      }
                      className="w-16 px-2 py-1 text-right font-semibold tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded focus:outline-none focus:border-[#B08D57] text-[#1C1917]"
                    />
                  </div>
                </div>

                <StockStatusFilterBar
                  selectedStatuses={selectedStatuses}
                  onChange={setSelectedStatuses}
                  counts={reportStatusCounts}
                  label="Filter Keterangan Stok:"
                />
              </div>

              {/* Ringkasan Stok Terfilter Mitra */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
                  <span className="text-xs text-[#6B6560]">Item Sesuai Filter</span>
                  <div className="mt-1 text-xl font-semibold text-[#1C1917] tabular-nums">
                    {formatNumber(reportFilteredStocks.length)} SKU
                  </div>
                  <span className="text-[11px] text-[#6B6560] block mt-0.5 truncate">
                    {formatStockStatusFilterLabel(selectedStatuses)}
                  </span>
                </div>
                <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
                  <span className="text-xs text-[#6B6560]">Total Qty (Terfilter)</span>
                  <div className="mt-1 text-xl font-semibold text-[#1C1917] tabular-nums">
                    {formatNumber(reportFilteredSummary.totalQty)} pcs
                  </div>
                </div>
                <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
                  <span className="text-xs text-[#6B6560]">Komposisi Status Terfilter</span>
                  <div className="mt-1 text-sm font-semibold tabular-nums space-x-1.5">
                    <span className="text-[#15803D]">
                      {reportFilteredSummary.available} Masih Ada
                    </span>
                    <span>·</span>
                    <span className="text-[#B45309]">{reportFilteredSummary.low} Menipis</span>
                    <span>·</span>
                    <span className="text-[#9F5A62]">{reportFilteredSummary.empty} Habis</span>
                  </div>
                </div>
                <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
                  <span className="text-xs text-[#6B6560]">Nilai Stok (Terfilter)</span>
                  <div className="mt-1 text-xl font-semibold text-[#1C1917] tabular-nums">
                    {formatRupiah(reportFilteredSummary.totalValue)}
                  </div>
                </div>
              </div>

              {/* Tabel Rincian Stok Aktif Mitra */}
              <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E6E0D6]">
                  <div className="flex items-center gap-2">
                    <Store className="w-4 h-4 text-[#B08D57]" />
                    <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                      Laporan Stok Aktif — {activePartner.namaMitra}
                    </h2>
                  </div>
                  <div className="text-xs text-[#6B6560] tabular-nums">
                    Menampilkan {reportFilteredStocks.length} dari {allPartnerStocksForActive.length}{' '}
                    SKU · Total:{' '}
                    <strong className="text-[#1C1917]">
                      {formatNumber(reportFilteredSummary.totalQty)} pcs
                    </strong>{' '}
                    ({formatRupiah(reportFilteredSummary.totalValue)})
                  </div>
                </div>

                {reportFilteredStocks.length === 0 ? (
                  <p className="text-sm text-[#6B6560] py-6 text-center">
                    Tidak ada data stok Mitra {activePartner.namaMitra} yang sesuai dengan filter
                    keterangan stok yang dipilih.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse min-w-[740px]">
                      <thead>
                        <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                          <th className="py-2.5 pr-3 text-left font-medium">Kode Item</th>
                          <th className="py-2.5 px-3 text-left font-medium">Nama Produk</th>
                          <th className="py-2.5 px-3 text-left font-medium">Varian &amp; Size</th>
                          <th className="py-2.5 px-3 text-right font-medium">Qty Tersedia</th>
                          <th className="py-2.5 px-3 text-left font-medium">Keterangan</th>
                          <th className="py-2.5 px-3 text-right font-medium">Harga Jual</th>
                          <th className="py-2.5 pl-3 text-right font-medium">Nilai Stok</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6E0D6]">
                        {reportFilteredStocks.map((item) => {
                          const status = getStockStatusMeta(item.qty, lowThreshold);
                          return (
                            <tr key={item.id} className="hover:bg-[#FAF8F5]/70">
                              <td className="py-2.5 pr-3 font-mono text-xs">{item.kodeItem}</td>
                              <td className="py-2.5 px-3 font-medium text-[#1C1917]">
                                {item.namaItem}
                              </td>
                              <td className="py-2.5 px-3 text-xs text-[#44403C]">
                                {item.varian} · Size {item.size}
                              </td>
                              <td
                                className={`py-2.5 px-3 text-right font-semibold tabular-nums ${status.textClass}`}
                              >
                                {formatNumber(item.qty)} pcs
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`inline-block px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap ${status.badgeClass}`}
                                >
                                  {status.label}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums">
                                {formatRupiah(item.hargaJual)}
                              </td>
                              <td className="py-2.5 pl-3 text-right font-semibold tabular-nums text-[#1C1917]">
                                {formatRupiah(item.qty * item.hargaJual)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Laporan Stok Menipis atau Habis di Mitra */}
              <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E6E0D6]">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#B45309]" />
                    <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                      Laporan Stok Menipis &amp; Habis — {activePartner.namaMitra}
                    </h2>
                  </div>
                  <span className="text-xs text-[#6B6560] tabular-nums">
                    Batas ambang: &le; {lowThreshold} pcs
                  </span>
                </div>

                {partnerSummary.emptyItems.length === 0 &&
                partnerSummary.lowItems.length === 0 ? (
                  <p className="text-sm text-[#15803D] py-3">
                    Seluruh stok produk di Mitra {activePartner.namaMitra} dalam kondisi aman (di
                    atas {lowThreshold} pcs).
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse min-w-[640px]">
                      <thead>
                        <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                          <th className="py-2.5 pr-3 text-left font-medium">Kode Item</th>
                          <th className="py-2.5 px-3 text-left font-medium">Nama Produk</th>
                          <th className="py-2.5 px-3 text-left font-medium">Varian &amp; Size</th>
                          <th className="py-2.5 px-3 text-right font-medium">Sisa Stok</th>
                          <th className="py-2.5 pl-3 text-left font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6E0D6]">
                        {[...partnerSummary.emptyItems, ...partnerSummary.lowItems].map((item) => (
                          <tr key={item.id} className="hover:bg-[#FAF8F5]/70">
                            <td className="py-2.5 pr-3 font-mono text-xs">{item.kodeItem}</td>
                            <td className="py-2.5 px-3 font-medium text-[#1C1917]">
                              {item.namaItem}
                            </td>
                            <td className="py-2.5 px-3 text-xs text-[#44403C]">
                              {item.varian} · Size {item.size}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                              <span
                                className={
                                  item.qty === 0 ? 'text-[#9F5A62]' : 'text-[#B45309]'
                                }
                              >
                                {item.qty} pcs
                              </span>
                            </td>
                            <td className="py-2.5 pl-3 text-xs font-semibold">
                              <span
                                className={
                                  item.qty === 0 ? 'text-[#9F5A62]' : 'text-[#B45309]'
                                }
                              >
                                {item.qty === 0
                                  ? 'Stok Habis (Perlu Kirim Ulang)'
                                  : 'Stok Menipis (Segera Restok)'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Riwayat Mutasi & Alokasi Mitra */}
              <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-[#E6E0D6]">
                  <FileText className="w-4 h-4 text-[#B08D57]" />
                  <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                    Riwayat Alokasi, Retur &amp; Mutasi — {activePartner.namaMitra}
                  </h2>
                </div>

                {partnerMutations.length === 0 ? (
                  <p className="text-sm text-[#6B6560] py-6 text-center">
                    Belum ada catatan mutasi untuk mitra ini.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse min-w-[720px]">
                      <thead>
                        <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                          <th className="py-2.5 pr-3 text-left font-medium">Waktu</th>
                          <th className="py-2.5 px-3 text-left font-medium">Jenis</th>
                          <th className="py-2.5 px-3 text-left font-medium">Alur Lokasi</th>
                          <th className="py-2.5 px-3 text-left font-medium">Produk</th>
                          <th className="py-2.5 px-3 text-right font-medium">Qty</th>
                          <th className="py-2.5 pl-3 text-left font-medium">Keterangan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6E0D6]">
                        {partnerMutations.map((m) => (
                          <tr key={m.id} className="hover:bg-[#FAF8F5]/70">
                            <td className="py-2.5 pr-3 text-xs text-[#6B6560] tabular-nums whitespace-nowrap">
                              {formatDateTime(m.tanggal)}
                            </td>
                            <td className="py-2.5 px-3 text-xs font-semibold text-[#1C1917]">
                              {m.jenis}
                            </td>
                            <td className="py-2.5 px-3 text-xs text-[#44403C]">
                              {m.dariLokasi} → {m.keLokasi}
                            </td>
                            <td className="py-2.5 px-3 text-xs">
                              {m.namaItem} ({m.varian} · {m.size})
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-xs">
                              {formatNumber(m.qty)} pcs
                            </td>
                            <td className="py-2.5 pl-3 text-xs text-[#6B6560]">{m.keterangan}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal Tambah / Edit Mitra */}
      <Modal
        isOpen={isPartnerModalOpen}
        onClose={() => setIsPartnerModalOpen(false)}
        title={editingPartner ? 'Edit Data Mitra' : 'Tambah Mitra Baru'}
        subtitle="Mitra baru langsung tersedia di Stok Mitra, Kasir POS, dan Laporan."
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsPartnerModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5]"
            >
              Batal
            </button>
            <button
              type="submit"
              form="partner-master-form"
              className="px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md"
            >
              {editingPartner ? 'Simpan Perubahan' : 'Tambahkan Mitra'}
            </button>
          </>
        }
      >
        <form id="partner-master-form" onSubmit={handlePartnerFormSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">Kode Mitra</label>
              <input
                type="text"
                required
                value={kodeMitra}
                onChange={(e) => setKodeMitra(e.target.value)}
                placeholder="M03"
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">Nama Mitra</label>
              <input
                type="text"
                required
                value={namaMitra}
                onChange={(e) => setNamaMitra(e.target.value)}
                placeholder="Misal: Galeri Kemang"
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Nomor Kontak / PIC (Opsional)
            </label>
            <input
              type="text"
              value={kontakMitra}
              onChange={(e) => setKontakMitra(e.target.value)}
              placeholder="Misal: 0812-3456-7890"
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Catatan (Opsional)
            </label>
            <input
              type="text"
              value={catatanMitra}
              onChange={(e) => setCatatanMitra(e.target.value)}
              placeholder="Misal: Konsinyasi butik wilayah selatan"
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>

          <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={aktifMitra}
              onChange={(e) => setAktifMitra(e.target.checked)}
              className="rounded border-[#D6CFC5] accent-[#1C1917]"
            />
            <span className="text-sm text-[#1C1917]">Status Aktif (tampil di Kasir POS)</span>
          </label>
        </form>
      </Modal>

      {/* Modal Kirim Stok ke Mitra (Multi-Select / Massal) */}
      <Modal
        isOpen={isSendOpen}
        onClose={() => setIsSendOpen(false)}
        title={`Kirim Stok ke ${activePartner?.namaMitra || ''}`}
        subtitle="Centang satu atau beberapa produk sekaligus. Stok di Gudang Utama Ryani otomatis berkurang sesuai total pengiriman."
        maxWidthClass="max-w-3xl"
        footer={
          <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#6B6560] tabular-nums">
              {sendSummary.totalKinds > 0 ? (
                <>
                  Ringkasan:{' '}
                  <strong className="text-[#1C1917]">
                    {sendSummary.totalKinds} jenis · {formatNumber(sendSummary.totalQty)} pcs
                  </strong>{' '}
                  · Nilai {formatRupiah(sendSummary.totalValue)}
                </>
              ) : (
                'Belum ada produk yang dipilih.'
              )}
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsSendOpen(false)}
                className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5] whitespace-nowrap shrink-0"
              >
                Batal
              </button>
              <button
                type="submit"
                form="send-partner-form"
                disabled={sendSummary.hasInvalid}
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] disabled:opacity-40 rounded-md whitespace-nowrap shrink-0"
              >
                <ArrowUpRight className="w-4 h-4 text-[#B08D57]" />
                <span>
                  {sendSummary.totalKinds > 0
                    ? `Konfirmasi Pengiriman (${sendSummary.totalKinds} Jenis · ${sendSummary.totalQty} pcs)`
                    : 'Konfirmasi Pengiriman'}
                </span>
              </button>
            </div>
          </div>
        }
      >
        <form id="send-partner-form" onSubmit={handleSendSubmit} className="space-y-5">
          {/* Pemilihan Produk Multi-Select */}
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="block text-xs font-medium text-[#44403C]">
                1. Cari &amp; Centang Produk Gudang Ryani ({filteredWarehouseForSend.filter((i) => i.qty > 0).length} tersedia)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={selectAllVisibleForSend}
                  disabled={filteredWarehouseForSend.every(
                    (i) => i.qty <= 0 || selectedSendIdSet.has(i.id)
                  )}
                  className="px-2.5 py-1 text-[11px] font-medium text-[#1C1917] bg-[#FAF8F5] border border-[#E6E0D6] hover:bg-[#F5EFE6] disabled:opacity-40 rounded whitespace-nowrap"
                >
                  Pilih Semua Tersedia
                </button>
                <button
                  type="button"
                  onClick={clearSendSelection}
                  disabled={selectedSendItems.length === 0}
                  className="px-2.5 py-1 text-[11px] font-medium text-[#9F5A62] bg-[#FDF4F4] border border-[#EBCFD1] hover:bg-[#F8E7E9] disabled:opacity-40 rounded whitespace-nowrap"
                >
                  Bersihkan Pilihan
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={sendSearchQuery}
                onChange={(e) => setSendSearchQuery(e.target.value)}
                placeholder="Cari kode item, nama barang, varian, atau size..."
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>

            <div className="border border-[#E6E0D6] rounded-md divide-y divide-[#E6E0D6] max-h-52 overflow-y-auto bg-white">
              {filteredWarehouseForSend.length === 0 ? (
                <p className="p-4 text-xs text-center text-[#6B6560]">
                  Tidak ada barang gudang yang cocok dengan pencarian &ldquo;{sendSearchQuery}&rdquo;.
                </p>
              ) : (
                filteredWarehouseForSend.map((item) => {
                  const isOut = item.qty <= 0;
                  const isSelected = selectedSendIdSet.has(item.id);
                  return (
                    <label
                      key={item.id}
                      className={`w-full px-3 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                        isSelected
                          ? 'bg-[#F5EFE6]/85 ring-1 ring-inset ring-[#B08D57] cursor-pointer'
                          : isOut
                          ? 'bg-[#FAF8F5]/60 opacity-55 cursor-not-allowed'
                          : 'hover:bg-[#FAF8F5] cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          disabled={isOut}
                          checked={isSelected}
                          onChange={() => toggleSendItem(item.id)}
                          className="w-4 h-4 rounded border-[#D6CFC5] accent-[#1C1917] shrink-0 cursor-pointer disabled:cursor-not-allowed"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#1C1917] truncate">
                            {item.namaItem}
                          </p>
                          <p className="text-[11px] text-[#6B6560] truncate">
                            <span className="font-mono">{item.kodeItem}</span> · {item.varian} · Size{' '}
                            {item.size} · {formatRupiah(item.hargaJual)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold tabular-nums shrink-0 px-2 py-0.5 rounded border ${
                          isOut
                            ? 'text-[#9F5A62] bg-[#FDF4F4] border-[#EBCFD1]'
                            : 'text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0]'
                        }`}
                      >
                        {isOut ? 'Habis (0)' : `Sisa: ${item.qty} pcs`}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          {/* Daftar / Keranjang Barang yang Akan Dikirim */}
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
              <label className="block text-xs font-medium text-[#44403C]">
                2. Daftar Barang yang Akan Dikirim ({sendSummary.totalKinds} jenis ·{' '}
                {formatNumber(sendSummary.totalQty)} pcs)
              </label>
              {sendSummary.totalKinds > 0 && (
                <span className="text-[11px] font-medium text-[#937343] tabular-nums">
                  Estimasi Total Nilai: {formatRupiah(sendSummary.totalValue)}
                </span>
              )}
            </div>

            {sendDraftDetails.length === 0 ? (
              <div className="rounded-md border border-dashed border-[#D6CFC5] bg-[#FAF8F5] px-4 py-5 text-center text-xs text-[#6B6560]">
                Centang satu atau beberapa produk gudang di atas untuk mengatur jumlah kirim dan
                harga jual di Mitra {activePartner?.namaMitra}.
              </div>
            ) : (
              <div className="border border-[#E6E0D6] rounded-md divide-y divide-[#E6E0D6] bg-white max-h-60 overflow-y-auto">
                {sendDraftDetails.map((row) => (
                  <div
                    key={row.inventoryId}
                    className="p-3 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#1C1917] truncate">
                        {row.warehouseItem.namaItem}
                      </p>
                      <p className="text-[11px] text-[#6B6560] truncate">
                        <span className="font-mono">{row.warehouseItem.kodeItem}</span> ·{' '}
                        {row.warehouseItem.varian} · Size {row.warehouseItem.size} · Stok Gudang:{' '}
                        <strong className="text-[#1C1917] tabular-nums">
                          {row.warehouseItem.qty} pcs
                        </strong>
                      </p>
                      {!row.isQtyValid && (
                        <p className="text-[11px] text-[#9F5A62] mt-0.5 font-medium">
                          Jumlah harus 1 – {row.warehouseItem.qty} pcs.
                        </p>
                      )}
                      {!row.isPriceValid && (
                        <p className="text-[11px] text-[#9F5A62] mt-0.5 font-medium">
                          Harga jual tidak boleh negatif.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-end gap-2.5 shrink-0">
                      <div className="w-24">
                        <label className="block text-[10px] font-medium text-[#6B6560] mb-1">
                          Qty Kirim
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={row.warehouseItem.qty}
                          required
                          value={row.qty}
                          onChange={(e) =>
                            updateSendItemField(row.inventoryId, 'qty', e.target.value)
                          }
                          className={`w-full px-2.5 py-1.5 text-xs font-semibold tabular-nums bg-[#FAF8F5] border rounded focus:outline-none ${
                            row.isQtyValid
                              ? 'border-[#E6E0D6] focus:border-[#B08D57]'
                              : 'border-[#9F5A62] bg-[#FDF4F4]'
                          }`}
                        />
                      </div>

                      <div className="w-36">
                        <label className="block text-[10px] font-medium text-[#6B6560] mb-1">
                          Harga Mitra (Rp)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={1000}
                          required
                          value={row.customPrice}
                          onChange={(e) =>
                            updateSendItemField(row.inventoryId, 'customPrice', e.target.value)
                          }
                          className={`w-full px-2.5 py-1.5 text-xs tabular-nums bg-[#FAF8F5] border rounded focus:outline-none ${
                            row.isPriceValid
                              ? 'border-[#E6E0D6] focus:border-[#B08D57]'
                              : 'border-[#9F5A62] bg-[#FDF4F4]'
                          }`}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleSendItem(row.inventoryId)}
                        title="Hapus dari daftar kirim"
                        className="p-1.5 text-[#6B6560] hover:text-[#9F5A62] hover:bg-[#FDF4F4] rounded border border-transparent hover:border-[#EBCFD1]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Catatan Pengiriman (Opsional, berlaku untuk batch ini)
            </label>
            <input
              type="text"
              value={sendNote}
              onChange={(e) => setSendNote(e.target.value)}
              placeholder="Misal: Tambahan stok akhir pekan / batch kiriman awal bulan"
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>
        </form>
      </Modal>

      {/* Modal Retur Barang Mitra ke Gudang Ryani */}
      <Modal
        isOpen={Boolean(returnTarget)}
        onClose={() => setReturnTarget(null)}
        title="Retur Barang ke Gudang Ryani"
        subtitle={
          returnTarget
            ? `${returnTarget.namaItem} (${returnTarget.varian} · Size ${returnTarget.size})`
            : ''
        }
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setReturnTarget(null)}
              className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5]"
            >
              Batal
            </button>
            <button
              type="submit"
              form="return-partner-form"
              className="px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md"
            >
              Proses Retur Barang
            </button>
          </>
        }
      >
        {returnTarget && (
          <form id="return-partner-form" onSubmit={handleReturnSubmit} className="space-y-4">
            <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-3 text-xs text-[#44403C]">
              Stok tersedia di <strong>{returnTarget.mitra}</strong>:{' '}
              <span className="font-semibold tabular-nums">{returnTarget.qty} pcs</span>. Barang yang
              diretur akan otomatis ditambahkan kembali ke Gudang Utama Ryani.
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Jumlah Barang Diretur (Maks. {returnTarget.qty} pcs)
              </label>
              <input
                type="number"
                min={1}
                max={returnTarget.qty}
                required
                value={returnQty}
                onChange={(e) => setReturnQty(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Alasan / Catatan Retur (Opsional)
              </label>
              <input
                type="text"
                value={returnNote}
                onChange={(e) => setReturnNote(e.target.value)}
                placeholder="Misal: Penarikan koleksi pergantian musim"
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
          </form>
        )}
      </Modal>

      {/* Modal Ubah Harga Khusus Mitra */}
      <Modal
        isOpen={Boolean(priceTarget)}
        onClose={() => setPriceTarget(null)}
        title="Ubah Harga Khusus Mitra"
        subtitle={priceTarget ? `${priceTarget.namaItem} — Mitra ${priceTarget.mitra}` : ''}
        maxWidthClass="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPriceTarget(null)}
              className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5]"
            >
              Batal
            </button>
            <button
              type="submit"
              form="partner-price-form"
              className="px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md"
            >
              Simpan Harga
            </button>
          </>
        }
      >
        <form id="partner-price-form" onSubmit={handlePriceSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Harga Jual Khusus di {priceTarget?.mitra} (Rp)
            </label>
            <input
              type="number"
              min={0}
              step={1000}
              required
              value={newPartnerPrice}
              onChange={(e) => setNewPartnerPrice(e.target.value)}
              className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>
        </form>
      </Modal>

      {/* Modal Pilih Transaksi untuk Retur Penjualan Mitra */}
      <Modal
        isOpen={isPickReturnTxOpen}
        onClose={() => setIsPickReturnTxOpen(false)}
        title={`Pilih Transaksi untuk Diretur (${activePartner?.namaMitra || ''})`}
        subtitle="Pilih nota penjualan mitra yang itemnya akan dikembalikan pelanggan."
        maxWidthClass="max-w-xl"
      >
        <div className="divide-y divide-[#E6E0D6] max-h-80 overflow-y-auto">
          {eligibleReturnableTxs.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#6B6560]">
              Tidak ada transaksi penjualan mitra yang masih memiliki sisa item untuk diretur.
            </p>
          ) : (
            eligibleReturnableTxs.map((tx) => (
              <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-[#1C1917]">{tx.noTransaksi}</p>
                  <p className="text-xs text-[#6B6560] tabular-nums">
                    {formatDateTime(tx.tanggal)} · {formatRupiah(tx.totalBayar)}
                  </p>
                  <p className="text-[11px] text-[#44403C] truncate">
                    {tx.items.map((i) => `${i.namaItem} (${i.qty - (i.qtyDiretur || 0)} sisa)`).join(', ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsPickReturnTxOpen(false);
                    setSaleReturnTx(tx);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded shrink-0"
                >
                  Pilih &amp; Retur
                </button>
              </div>
            ))
          )}
        </div>
      </Modal>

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
