import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  FileText,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Tag,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Modal } from '../components/ui/Modal';
import { StockStatusFilterBar } from '../components/ui/StockStatusFilterBar';
import { useStore } from '../context/StoreContext';
import { InventoryItem, MutationLog } from '../types';
import {
  formatDateTime,
  formatNumber,
  formatRupiah,
  generateSkuCode,
  generateStructuredSkuCode,
} from '../utils/format';
import {
  ALL_STOCK_STATUSES,
  formatStockStatusFilterLabel,
  getStockStatusMeta,
  StockStatusKey,
} from '../utils/stockStatus';

interface InventoryPageProps {
  onPrintWarehouseReport: (payload: {
    stocks: InventoryItem[];
    mutations: MutationLog[];
    defaultLowStockThreshold: number;
    statusFilterLabel: string;
    sizeFilterLabel: string;
  }) => void;
}

type InventorySubTab = 'manage' | 'report';

const STANDARD_SIZES = ['S', 'M', 'L', 'XL', 'All Size', 'Custom'];

export const InventoryPage: React.FC<InventoryPageProps> = ({ onPrintWarehouseReport }) => {
  const {
    state,
    addInventoryItem,
    updateInventoryItem,
    deleteInventoryItem,
    bulkUpdatePrices,
    updateSettings,
    addToast,
  } = useStore();

  const [subTab, setSubTab] = useState<InventorySubTab>('manage');
  const [searchQuery, setSearchQuery] = useState('');
  const [sizeFilter, setSizeFilter] = useState('Semua');
  const [selectedStatuses, setSelectedStatuses] = useState<StockStatusKey[]>([
    ...ALL_STOCK_STATUSES,
  ]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Form Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [entryMode, setEntryMode] = useState<'new' | 'existing'>('new');
  const [kodeItem, setKodeItem] = useState('');
  const [isCodeManuallyEdited, setIsCodeManuallyEdited] = useState(false);
  const [namaItem, setNamaItem] = useState('');
  const [varian, setVarian] = useState('');
  const [sizeMode, setSizeMode] = useState('M');
  const [customSize, setCustomSize] = useState('');
  const [qty, setQty] = useState('0');
  const [hargaJual, setHargaJual] = useState('0');
  const [minStok, setMinStok] = useState('5');
  const [syncPriceOnEdit, setSyncPriceOnEdit] = useState(true);
  const [duplicateAction, setDuplicateAction] = useState<'restock' | 'newRow'>('restock');

  // Bulk Price Modal State
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState<'percent' | 'fixed' | 'set'>('percent');
  const [bulkValue, setBulkValue] = useState('10');
  const [bulkSyncChannels, setBulkSyncChannels] = useState(true);

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);

  const uniqueSizes = useMemo(() => {
    const set = new Set<string>(['S', 'M', 'L', 'XL', 'All Size']);
    state.inventory.forEach((i) => {
      if (i.size) set.add(i.size);
    });
    return ['Semua', ...Array.from(set)];
  }, [state.inventory]);

  const searchAndSizeItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.inventory.filter((item) => {
      const matchesSearch =
        !q ||
        item.kodeItem.toLowerCase().includes(q) ||
        item.namaItem.toLowerCase().includes(q) ||
        item.varian.toLowerCase().includes(q) ||
        item.size.toLowerCase().includes(q);
      const matchesSize = sizeFilter === 'Semua' || item.size === sizeFilter;
      return matchesSearch && matchesSize;
    });
  }, [state.inventory, searchQuery, sizeFilter]);

  const statusCounts = useMemo(() => {
    let available = 0;
    let low = 0;
    let empty = 0;
    searchAndSizeItems.forEach((item) => {
      const threshold = item.minStok ?? state.settings.lowStockThreshold;
      const status = getStockStatusMeta(item.qty, threshold);
      if (status.key === 'available') available += 1;
      else if (status.key === 'low') low += 1;
      else empty += 1;
    });
    return { available, low, empty };
  }, [searchAndSizeItems, state.settings.lowStockThreshold]);

  const filteredItems = useMemo(() => {
    return searchAndSizeItems.filter((item) => {
      const threshold = item.minStok ?? state.settings.lowStockThreshold;
      const status = getStockStatusMeta(item.qty, threshold);
      return selectedStatuses.includes(status.key);
    });
  }, [searchAndSizeItems, selectedStatuses, state.settings.lowStockThreshold]);

  const totals = useMemo(() => {
    const totalQty = state.inventory.reduce((s, i) => s + i.qty, 0);
    const totalAsset = state.inventory.reduce((s, i) => s + i.qty * i.hargaJual, 0);
    const lowCount = state.inventory.filter(
      (i) => i.qty <= (i.minStok ?? state.settings.lowStockThreshold)
    ).length;
    return { totalQty, totalAsset, lowCount };
  }, [state.inventory, state.settings.lowStockThreshold]);

  const filteredSummary = useMemo(() => {
    let totalQty = 0;
    let totalAsset = 0;
    let available = 0;
    let low = 0;
    let empty = 0;
    filteredItems.forEach((item) => {
      totalQty += item.qty;
      totalAsset += item.qty * item.hargaJual;
      const threshold = item.minStok ?? state.settings.lowStockThreshold;
      const st = getStockStatusMeta(item.qty, threshold).key;
      if (st === 'available') available += 1;
      else if (st === 'low') low += 1;
      else empty += 1;
    });
    return { totalQty, totalAsset, available, low, empty };
  }, [filteredItems, state.settings.lowStockThreshold]);

  const warehouseMutations = useMemo(() => {
    return state.mutations.filter(
      (m) =>
        m.dariLokasi.toLowerCase().includes('gudang ryani') ||
        m.keLokasi.toLowerCase().includes('gudang ryani')
    );
  }, [state.mutations]);

  // Grouping existing products by namaItem for real-time detection & "Barang Sudah Ada" mode
  const existingProductGroups = useMemo(() => {
    const map = new Map<
      string,
      { namaItem: string; variants: InventoryItem[]; defaultHarga: number; defaultMin: number }
    >();
    state.inventory.forEach((item) => {
      const key = item.namaItem.trim().toLowerCase();
      if (!key) return;
      const existing = map.get(key);
      if (existing) {
        existing.variants.push(item);
      } else {
        map.set(key, {
          namaItem: item.namaItem.trim(),
          variants: [item],
          defaultHarga: item.hargaJual,
          defaultMin: item.minStok ?? state.settings.lowStockThreshold,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.namaItem.localeCompare(b.namaItem));
  }, [state.inventory, state.settings.lowStockThreshold]);

  const matchingProductSuggestions = useMemo(() => {
    const q = namaItem.trim().toLowerCase();
    if (!q) {
      return entryMode === 'existing' ? existingProductGroups : [];
    }
    return existingProductGroups.filter((g) => g.namaItem.toLowerCase().includes(q));
  }, [existingProductGroups, namaItem, entryMode]);

  const exactNameMatchGroup = useMemo(() => {
    const q = namaItem.trim().toLowerCase();
    if (!q) return null;
    return existingProductGroups.find((g) => g.namaItem.toLowerCase() === q) || null;
  }, [existingProductGroups, namaItem]);

  const resolvedFormSize = useMemo(
    () => (sizeMode === 'Custom' ? customSize.trim() : sizeMode),
    [sizeMode, customSize]
  );

  const exactComboExistingItem = useMemo(() => {
    if (editingItem) return null;
    const nKey = namaItem.trim().toLowerCase();
    const vKey = (varian.trim() || '-').toLowerCase();
    const sKey = resolvedFormSize.trim().toLowerCase();
    if (!nKey || !sKey) return null;
    return (
      state.inventory.find(
        (i) =>
          i.namaItem.trim().toLowerCase() === nKey &&
          (i.varian.trim() || '-').toLowerCase() === vKey &&
          i.size.trim().toLowerCase() === sKey
      ) || null
    );
  }, [editingItem, namaItem, varian, resolvedFormSize, state.inventory]);

  useEffect(() => {
    if (!isFormOpen || editingItem || isCodeManuallyEdited) return;
    const existingCodes = state.inventory.map((i) => i.kodeItem);
    if (!namaItem.trim()) {
      setKodeItem(generateSkuCode(existingCodes));
      return;
    }
    setKodeItem(
      generateStructuredSkuCode({
        namaItem,
        varian,
        size: resolvedFormSize || 'All Size',
        existingCodes,
      })
    );
  }, [
    isFormOpen,
    editingItem,
    isCodeManuallyEdited,
    namaItem,
    varian,
    resolvedFormSize,
    state.inventory,
  ]);

  const handleSelectExistingProduct = (group: {
    namaItem: string;
    defaultHarga: number;
    defaultMin: number;
  }) => {
    setEntryMode('existing');
    setNamaItem(group.namaItem);
    setHargaJual(String(group.defaultHarga));
    setMinStok(String(group.defaultMin));
    setDuplicateAction('restock');
  };

  const handleRegenerateSku = () => {
    setIsCodeManuallyEdited(false);
    const existingCodes = state.inventory.map((i) => i.kodeItem);
    if (!namaItem.trim()) {
      setKodeItem(generateSkuCode(existingCodes));
      return;
    }
    setKodeItem(
      generateStructuredSkuCode({
        namaItem,
        varian,
        size: resolvedFormSize || 'All Size',
        existingCodes,
        ignoreCode: editingItem?.kodeItem,
      })
    );
  };

  const openAddModal = () => {
    setEditingItem(null);
    setEntryMode('new');
    setIsCodeManuallyEdited(false);
    setKodeItem(generateSkuCode(state.inventory.map((i) => i.kodeItem)));
    setNamaItem('');
    setVarian('');
    setSizeMode('All Size');
    setCustomSize('');
    setQty('10');
    setHargaJual('1500000');
    setMinStok(String(state.settings.lowStockThreshold));
    setSyncPriceOnEdit(true);
    setDuplicateAction('restock');
    setIsFormOpen(true);
  };

  const openEditModal = (item: InventoryItem) => {
    setEditingItem(item);
    setEntryMode('existing');
    setIsCodeManuallyEdited(true);
    setKodeItem(item.kodeItem);
    setNamaItem(item.namaItem);
    setVarian(item.varian);
    if (STANDARD_SIZES.includes(item.size) && item.size !== 'Custom') {
      setSizeMode(item.size);
      setCustomSize('');
    } else {
      setSizeMode('Custom');
      setCustomSize(item.size);
    }
    setQty(String(item.qty));
    setHargaJual(String(item.hargaJual));
    setMinStok(String(item.minStok ?? state.settings.lowStockThreshold));
    setSyncPriceOnEdit(true);
    setIsFormOpen(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalSize = sizeMode === 'Custom' ? customSize.trim() : sizeMode;
    if (!finalSize) {
      addToast({ type: 'error', title: 'Ukuran tidak valid', description: 'Harap isi ukuran custom.' });
      return;
    }

    const parsedQty = parseInt(qty, 10);
    const parsedPrice = parseInt(hargaJual, 10);
    const parsedMin = parseInt(minStok, 10);

    if (Number.isNaN(parsedQty) || parsedQty < 0) {
      addToast({ type: 'error', title: 'Stok tidak valid', description: 'Masukkan angka stok >= 0.' });
      return;
    }
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      addToast({ type: 'error', title: 'Harga tidak valid', description: 'Masukkan harga jual >= 0.' });
      return;
    }

    if (editingItem) {
      const res = updateInventoryItem(
        editingItem.id,
        {
          kodeItem,
          namaItem,
          varian: varian.trim() || '-',
          size: finalSize,
          qty: parsedQty,
          hargaJual: parsedPrice,
          minStok: Number.isNaN(parsedMin) ? 5 : Math.max(0, parsedMin),
        },
        syncPriceOnEdit
      );
      if (res.success) {
        addToast({ type: 'success', title: 'Produk Diperbarui', description: res.message });
        setIsFormOpen(false);
      } else {
        addToast({ type: 'error', title: 'Gagal Memperbarui', description: res.message });
      }
    } else if (exactComboExistingItem && duplicateAction === 'restock') {
      const nextQty = exactComboExistingItem.qty + parsedQty;
      const res = updateInventoryItem(
        exactComboExistingItem.id,
        {
          qty: nextQty,
          hargaJual: parsedPrice,
          minStok: Number.isNaN(parsedMin) ? exactComboExistingItem.minStok : Math.max(0, parsedMin),
        },
        false
      );
      if (res.success) {
        addToast({
          type: 'success',
          title: 'Stok Barang Ditambahkan',
          description: `Stok ${exactComboExistingItem.namaItem} (${exactComboExistingItem.varian} · ${exactComboExistingItem.size}) bertambah +${parsedQty} pcs menjadi ${nextQty} pcs.`,
        });
        setIsFormOpen(false);
      } else {
        addToast({ type: 'error', title: 'Gagal Menambah Stok', description: res.message });
      }
    } else {
      const res = addInventoryItem({
        kodeItem,
        namaItem,
        varian,
        size: finalSize,
        qty: parsedQty,
        hargaJual: parsedPrice,
        minStok: Number.isNaN(parsedMin) ? 5 : Math.max(0, parsedMin),
      });
      if (res.success) {
        addToast({ type: 'success', title: 'Produk Ditambahkan', description: res.message });
        setIsFormOpen(false);
      } else {
        addToast({ type: 'error', title: 'Gagal Menambahkan', description: res.message });
      }
    }
  };

  const toggleSelectAll = () => {
    const visibleIds = filteredItems.map((i) => i.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericVal = parseFloat(bulkValue);
    if (Number.isNaN(numericVal)) {
      addToast({ type: 'error', title: 'Nilai tidak valid', description: 'Masukkan angka perubahan harga.' });
      return;
    }

    const targetIds = selectedIds.length > 0 ? selectedIds : filteredItems.map((i) => i.id);
    const res = bulkUpdatePrices({
      itemIds: targetIds,
      mode: bulkMode,
      value: numericVal,
      syncToChannels: bulkSyncChannels,
    });

    if (res.success) {
      addToast({ type: 'success', title: 'Harga Massal Diperbarui', description: res.message });
      setIsBulkOpen(false);
      setSelectedIds([]);
    } else {
      addToast({ type: 'error', title: 'Gagal Mengubah Harga', description: res.message });
    }
  };

  const targetBulkItems = useMemo(() => {
    const ids = new Set(selectedIds.length > 0 ? selectedIds : filteredItems.map((i) => i.id));
    return state.inventory.filter((i) => ids.has(i.id));
  }, [selectedIds, filteredItems, state.inventory]);

  const handleTriggerWarehousePrint = () => {
    if (filteredItems.length === 0 && warehouseMutations.length === 0) {
      addToast({
        type: 'warning',
        title: 'Data Stok Gudang Kosong',
        description:
          'Tidak ada item stok gudang atau riwayat mutasi yang cocok dengan filter saat ini. Sesuaikan filter untuk mencetak laporan.',
      });
      return;
    }

    onPrintWarehouseReport({
      stocks: filteredItems,
      mutations: warehouseMutations,
      defaultLowStockThreshold: state.settings.lowStockThreshold,
      statusFilterLabel: formatStockStatusFilterLabel(selectedStatuses),
      sizeFilterLabel: sizeFilter === 'Semua' ? 'Semua Ukuran' : `Size ${sizeFilter}`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Sub-Navigasi Gudang Ryani */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E6E0D6] pb-3">
        <div className="inline-flex p-1 ryani-surface border border-[#E6E0D6] rounded-lg self-start">
          <button
            type="button"
            onClick={() => setSubTab('manage')}
            className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'manage'
                ? 'bg-[#1C1917] text-white'
                : 'text-[#6B6560] hover:text-[#1C1917]'
            }`}
          >
            Kelola Inventori Gudang
          </button>
          <button
            type="button"
            onClick={() => setSubTab('report')}
            className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'report'
                ? 'bg-[#1C1917] text-white'
                : 'text-[#6B6560] hover:text-[#1C1917]'
            }`}
          >
            Laporan Stok Gudang Ryani
          </button>
        </div>

        {subTab === 'report' && (
          <button
            type="button"
            onClick={handleTriggerWarehousePrint}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Printer className="w-4 h-4 text-[#B08D57]" />
            <span>Cetak Laporan Stok Gudang (A4)</span>
          </button>
        )}
      </div>

      {subTab === 'manage' ? (
        <>
          {/* Ringkasan Gudang Ryani */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Total Koleksi &amp; SKU</span>
              <div className="mt-1 text-xl font-semibold text-[#1C1917] tabular-nums">
                {formatNumber(state.inventory.length)} SKU{' '}
                <span className="text-sm font-normal text-[#6B6560]">
                  ({formatNumber(totals.totalQty)} pcs)
                </span>
              </div>
            </div>
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Total Nilai Aset Gudang</span>
              <div className="mt-1 text-xl font-semibold text-[#1C1917] tabular-nums">
                {formatRupiah(totals.totalAsset)}
              </div>
            </div>
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Perlu Restok (Menipis &amp; Habis)</span>
              <div
                className={`mt-1 text-xl font-semibold tabular-nums ${
                  totals.lowCount > 0 ? 'text-[#B45309]' : 'text-[#15803D]'
                }`}
              >
                {formatNumber(totals.lowCount)} Item
              </div>
            </div>
          </div>

          {/* Toolbar Pencarian, Filter Status Multi-Select & Aksi */}
          <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari kode item, nama produk, varian, atau ukuran..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                  />
                </div>

                <select
                  value={sizeFilter}
                  onChange={(e) => setSizeFilter(e.target.value)}
                  aria-label="Filter ukuran"
                  className="px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                >
                  {uniqueSizes.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz === 'Semua' ? 'Semua Ukuran' : `Size ${sz}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsBulkOpen(true)}
                  disabled={filteredItems.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] hover:bg-[#FAF8F5] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Tag className="w-4 h-4 text-[#B08D57]" />
                  <span>
                    Ubah Harga Massal
                    {selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={openAddModal}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4 text-[#B08D57]" />
                  <span>Tambah Produk</span>
                </button>
              </div>
            </div>

            <StockStatusFilterBar
              selectedStatuses={selectedStatuses}
              onChange={setSelectedStatuses}
              counts={statusCounts}
            />

            {/* Tabel Inventori */}
            <div className="overflow-x-auto border-t border-[#E6E0D6] pt-2">
              {filteredItems.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm font-medium text-[#1C1917]">
                    Tidak ada produk yang sesuai dengan filter saat ini.
                  </p>
                  <p className="text-xs text-[#6B6560] mt-1">
                    Ubah filter keterangan status, kata kunci pencarian, atau tambahkan produk baru.
                  </p>
                </div>
              ) : (
                <table className="w-full text-sm border-collapse min-w-[840px]">
                  <thead>
                    <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                      <th className="py-3 pr-3 text-left w-9">
                        <input
                          type="checkbox"
                          checked={
                            filteredItems.length > 0 &&
                            filteredItems.every((i) => selectedIds.includes(i.id))
                          }
                          onChange={toggleSelectAll}
                          aria-label="Pilih semua item"
                          className="rounded border-[#D6CFC5] accent-[#1C1917]"
                        />
                      </th>
                      <th className="py-3 px-3 text-left font-medium">Kode Item</th>
                      <th className="py-3 px-3 text-left font-medium">Nama Produk</th>
                      <th className="py-3 px-3 text-left font-medium">Varian</th>
                      <th className="py-3 px-3 text-left font-medium">Size</th>
                      <th className="py-3 px-3 text-right font-medium">Stok Gudang</th>
                      <th className="py-3 px-3 text-left font-medium">Status</th>
                      <th className="py-3 px-3 text-right font-medium">Harga Jual</th>
                      <th className="py-3 pl-3 text-right font-medium">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E0D6]">
                    {filteredItems.map((item) => {
                      const threshold = item.minStok ?? state.settings.lowStockThreshold;
                      const status = getStockStatusMeta(item.qty, threshold);
                      return (
                        <tr key={item.id} className="hover:bg-[#FAF8F5]/80 transition-colors">
                          <td className="py-3 pr-3">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(item.id)}
                              onChange={() => toggleSelectRow(item.id)}
                              aria-label={`Pilih ${item.namaItem}`}
                              className="rounded border-[#D6CFC5] accent-[#1C1917]"
                            />
                          </td>
                          <td className="py-3 px-3 font-mono text-xs font-medium text-[#1C1917]">
                            {item.kodeItem}
                          </td>
                          <td className="py-3 px-3 font-medium text-[#1C1917]">{item.namaItem}</td>
                          <td className="py-3 px-3 text-[#44403C]">{item.varian}</td>
                          <td className="py-3 px-3 text-[#44403C]">{item.size}</td>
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
                          <td className="py-3 pl-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(item)}
                                title="Edit Produk"
                                className="p-2 text-[#6B6560] hover:text-[#1C1917] hover:bg-[#FAF8F5] rounded-md transition-colors"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(item)}
                                title="Hapus Produk"
                                className="p-2 text-[#6B6560] hover:text-[#9F5A62] hover:bg-[#FDF4F4] rounded-md transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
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
        </>
      ) : (
        /* SUB-TAB: LAPORAN STOK GUDANG RYANI */
        <div className="space-y-6">
          {/* Panel Filter Keterangan & Ambang Batas */}
          <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari kode item, nama produk, atau varian..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                  />
                </div>
                <select
                  value={sizeFilter}
                  onChange={(e) => setSizeFilter(e.target.value)}
                  className="px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                >
                  {uniqueSizes.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz === 'Semua' ? 'Semua Ukuran' : `Size ${sz}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#6B6560]">
                <label htmlFor="warehouse-threshold-input" className="whitespace-nowrap">
                  Batas Menipis Default (pcs):
                </label>
                <input
                  id="warehouse-threshold-input"
                  type="number"
                  min={0}
                  value={state.settings.lowStockThreshold}
                  onChange={(e) =>
                    updateSettings({
                      lowStockThreshold: Math.max(0, parseInt(e.target.value, 10) || 0),
                    })
                  }
                  className="w-16 px-2 py-1 text-right font-semibold tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded focus:outline-none focus:border-[#B08D57] text-[#1C1917]"
                />
              </div>
            </div>

            <StockStatusFilterBar
              selectedStatuses={selectedStatuses}
              onChange={setSelectedStatuses}
              counts={statusCounts}
              label="Filter Keterangan Stok:"
            />
          </div>

          {/* Ringkasan Laporan Sesuai Filter */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Item Sesuai Filter</span>
              <div className="mt-1 text-xl font-semibold text-[#1C1917] tabular-nums">
                {formatNumber(filteredItems.length)} SKU
              </div>
              <span className="text-[11px] text-[#6B6560] block mt-0.5 truncate">
                {formatStockStatusFilterLabel(selectedStatuses)}
              </span>
            </div>
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Total Qty Tersedia (Terfilter)</span>
              <div className="mt-1 text-xl font-semibold text-[#1C1917] tabular-nums">
                {formatNumber(filteredSummary.totalQty)} pcs
              </div>
            </div>
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Komposisi Status Terfilter</span>
              <div className="mt-1 text-sm font-semibold tabular-nums space-x-2">
                <span className="text-[#15803D]">{filteredSummary.available} Masih Ada</span>
                <span>·</span>
                <span className="text-[#B45309]">{filteredSummary.low} Menipis</span>
                <span>·</span>
                <span className="text-[#9F5A62]">{filteredSummary.empty} Habis</span>
              </div>
            </div>
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Nilai Stok Gudang (Terfilter)</span>
              <div className="mt-1 text-xl font-semibold text-[#1C1917] tabular-nums">
                {formatRupiah(filteredSummary.totalAsset)}
              </div>
            </div>
          </div>

          {/* Tabel Laporan Stok Gudang Ryani */}
          <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E6E0D6]">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-[#B08D57]" />
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  Laporan Stok Aktif — Gudang Utama Ryani
                </h2>
              </div>
              <span className="text-xs text-[#6B6560] tabular-nums">
                Menampilkan {filteredItems.length} dari {state.inventory.length} SKU
              </span>
            </div>

            {filteredItems.length === 0 ? (
              <p className="text-sm text-[#6B6560] py-8 text-center">
                Tidak ada item Gudang Ryani yang sesuai dengan filter keterangan stok yang dipilih.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse min-w-[820px]">
                  <thead>
                    <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                      <th className="py-2.5 pr-3 text-left font-medium">Kode Item</th>
                      <th className="py-2.5 px-3 text-left font-medium">Nama Produk</th>
                      <th className="py-2.5 px-3 text-left font-medium">Varian &amp; Size</th>
                      <th className="py-2.5 px-3 text-right font-medium">Qty Tersedia</th>
                      <th className="py-2.5 px-3 text-right font-medium">Min. Stok</th>
                      <th className="py-2.5 px-3 text-left font-medium">Keterangan</th>
                      <th className="py-2.5 px-3 text-right font-medium">Harga Jual</th>
                      <th className="py-2.5 pl-3 text-right font-medium">Nilai Stok</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E0D6]">
                    {filteredItems.map((item) => {
                      const threshold = item.minStok ?? state.settings.lowStockThreshold;
                      const status = getStockStatusMeta(item.qty, threshold);
                      return (
                        <tr key={item.id} className="hover:bg-[#FAF8F5]/70">
                          <td className="py-2.5 pr-3 font-mono text-xs">{item.kodeItem}</td>
                          <td className="py-2.5 px-3 font-medium text-[#1C1917]">{item.namaItem}</td>
                          <td className="py-2.5 px-3 text-xs text-[#44403C]">
                            {item.varian} · Size {item.size}
                          </td>
                          <td className={`py-2.5 px-3 text-right font-semibold tabular-nums ${status.textClass}`}>
                            {formatNumber(item.qty)} pcs
                          </td>
                          <td className="py-2.5 px-3 text-right text-xs tabular-nums text-[#6B6560]">
                            {formatNumber(threshold)} pcs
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

          {/* Riwayat Mutasi Gudang Ryani */}
          <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E6E0D6]">
              <FileText className="w-4 h-4 text-[#B08D57]" />
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                Riwayat Mutasi Gudang Ryani
              </h2>
            </div>

            {warehouseMutations.length === 0 ? (
              <p className="text-sm text-[#6B6560] py-6 text-center">
                Belum ada catatan mutasi Gudang Ryani.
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
                    {warehouseMutations.slice(0, 30).map((m) => (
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

      {/* Modal Tambah / Edit Produk */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingItem ? 'Edit Produk Gudang' : 'Tambah / Restok Produk Gudang'}
        subtitle="Kelola koleksi baru, tambah varian/ukuran dari barang yang sudah ada, dan buat kode SKU terstruktur otomatis."
        maxWidthClass="max-w-xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5]"
            >
              Batal
            </button>
            <button
              type="submit"
              form="inventory-item-form"
              className="px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md"
            >
              {editingItem
                ? 'Simpan Perubahan'
                : exactComboExistingItem && duplicateAction === 'restock'
                ? 'Tambah ke Stok yang Ada'
                : 'Tambahkan Produk'}
            </button>
          </>
        }
      >
        <form id="inventory-item-form" onSubmit={handleFormSubmit} className="space-y-4">
          {/* Mode Pilihan Barang Baru vs Barang Sudah Ada */}
          {!editingItem && (
            <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-2 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#44403C] pl-1">Mode Input:</span>
              <div className="inline-flex p-0.5 bg-white border border-[#E6E0D6] rounded-md">
                <button
                  type="button"
                  onClick={() => setEntryMode('new')}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                    entryMode === 'new'
                      ? 'bg-[#1C1917] text-white'
                      : 'text-[#6B6560] hover:text-[#1C1917]'
                  }`}
                >
                  Barang Baru
                </button>
                <button
                  type="button"
                  onClick={() => setEntryMode('existing')}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                    entryMode === 'existing'
                      ? 'bg-[#1C1917] text-white'
                      : 'text-[#6B6560] hover:text-[#1C1917]'
                  }`}
                >
                  Barang Sudah Ada ({existingProductGroups.length})
                </button>
              </div>
            </div>
          )}

          {/* Nama Produk + Deteksi Real-Time & Saran */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#44403C]">
              Nama Produk
            </label>
            <input
              type="text"
              required
              value={namaItem}
              onChange={(e) => setNamaItem(e.target.value)}
              placeholder={
                entryMode === 'existing'
                  ? 'Ketik untuk mencari nama barang yang sudah ada...'
                  : 'Misal: JASPER VEST PINK atau Kaftan Sutra Amara'
              }
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />

            {/* Status Deteksi Real-Time */}
            {!editingItem && namaItem.trim().length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                {exactNameMatchGroup ? (
                  <span className="inline-flex items-center gap-1.5 text-[#15803D] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      Produk sudah terdaftar ({exactNameMatchGroup.variants.length} varian/ukuran di
                      gudang)
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#937343] font-medium">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Nama barang belum ada di gudang</span>
                  </span>
                )}
                {entryMode === 'existing' && !exactNameMatchGroup && (
                  <button
                    type="button"
                    onClick={() => setEntryMode('new')}
                    className="text-[11px] underline text-[#1C1917] hover:text-[#B08D57]"
                  >
                    Catat sebagai Barang Baru
                  </button>
                )}
              </div>
            )}

            {/* Daftar Saran Nama Barang yang Cocok */}
            {!editingItem &&
              matchingProductSuggestions.length > 0 &&
              (!exactNameMatchGroup || entryMode === 'existing') && (
                <div className="border border-[#E6E0D6] rounded-md bg-white max-h-36 overflow-y-auto divide-y divide-[#E6E0D6]">
                  <div className="px-3 py-1.5 bg-[#FAF8F5] text-[11px] font-medium text-[#6B6560]">
                    Pilih dari koleksi yang sudah ada (otomatis mengisi nama &amp; harga acuan):
                  </div>
                  {matchingProductSuggestions.slice(0, 8).map((group) => {
                    const isActive =
                      group.namaItem.toLowerCase() === namaItem.trim().toLowerCase();
                    return (
                      <button
                        key={group.namaItem}
                        type="button"
                        onClick={() => handleSelectExistingProduct(group)}
                        className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors ${
                          isActive ? 'bg-[#F5EFE6]' : 'hover:bg-[#FAF8F5]'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-[#1C1917] block truncate">
                            {group.namaItem}
                          </span>
                          <span className="text-[11px] text-[#6B6560] truncate block">
                            Varian/Size ada:{' '}
                            {group.variants
                              .map((v) => `${v.varian} (${v.size}: ${v.qty})`)
                              .slice(0, 3)
                              .join(', ')}
                            {group.variants.length > 3 ? ` +${group.variants.length - 3}` : ''}
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold text-[#937343] shrink-0 tabular-nums">
                          {formatRupiah(group.defaultHarga)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
          </div>

          {/* Varian & Ukuran */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Varian (Warna / Motif)
              </label>
              <input
                type="text"
                value={varian}
                onChange={(e) => setVarian(e.target.value)}
                placeholder="Misal: Champagne Ivory (atau kosongkan / -)"
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">Ukuran (Size)</label>
              <select
                value={sizeMode}
                onChange={(e) => setSizeMode(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              >
                {STANDARD_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              {sizeMode === 'Custom' && (
                <input
                  type="text"
                  required
                  value={customSize}
                  onChange={(e) => setCustomSize(e.target.value)}
                  placeholder="Masukkan ukuran custom (misal: XXL / Petite)"
                  className="mt-2 w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                />
              )}
            </div>
          </div>

          {/* Pilihan jika Kombinasi Nama + Varian + Size Sudah Ada */}
          {!editingItem && exactComboExistingItem && (
            <div className="bg-[#FEF3C7]/60 border border-[#FDE68A] rounded-md p-3.5 space-y-2.5 text-xs">
              <div className="flex items-start gap-2 text-[#92400E]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    Kombinasi produk, varian, dan ukuran ini sudah terdaftar!
                  </p>
                  <p className="text-[11px] mt-0.5">
                    Kode SKU: <strong className="font-mono">{exactComboExistingItem.kodeItem}</strong> ·
                    Stok saat ini: <strong>{exactComboExistingItem.qty} pcs</strong>
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 pl-6">
                <label className="flex items-center gap-2 cursor-pointer text-[#1C1917]">
                  <input
                    type="radio"
                    name="duplicate-action"
                    checked={duplicateAction === 'restock'}
                    onChange={() => setDuplicateAction('restock')}
                    className="accent-[#1C1917]"
                  />
                  <span>
                    Tambah ke stok barang yang sudah ada (total menjadi{' '}
                    <strong className="tabular-nums">
                      {exactComboExistingItem.qty + Math.max(0, parseInt(qty, 10) || 0)} pcs
                    </strong>
                    )
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-[#1C1917]">
                  <input
                    type="radio"
                    name="duplicate-action"
                    checked={duplicateAction === 'newRow'}
                    onChange={() => setDuplicateAction('newRow')}
                    className="accent-[#1C1917]"
                  />
                  <span>Buat baris &amp; kode SKU baru terpisah</span>
                </label>
              </div>
            </div>
          )}

          {/* Kode Item (SKU Terstruktur Otomatis + Generate Ulang) */}
          {(!exactComboExistingItem || duplicateAction === 'newRow' || Boolean(editingItem)) && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-[#44403C]">
                  Kode Item / SKU (Otomatis dari Nama, Varian &amp; Size)
                </label>
                {!editingItem && isCodeManuallyEdited && (
                  <span className="text-[11px] text-[#937343]">Diedit manual</span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={kodeItem}
                  onChange={(e) => {
                    setKodeItem(e.target.value);
                    setIsCodeManuallyEdited(true);
                  }}
                  placeholder="VST-JSP-PNK-M"
                  className="w-full px-3 py-2 text-sm font-mono uppercase bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                />
                <button
                  type="button"
                  onClick={handleRegenerateSku}
                  title="Generate ulang kode SKU otomatis dari nama, varian, dan ukuran"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1917] bg-[#FAF8F5] border border-[#E6E0D6] rounded-md hover:bg-[#F5EFE6] whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#B08D57]" />
                  <span>Generate Ulang</span>
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Jumlah Stok (Qty)
              </label>
              <input
                type="number"
                min={0}
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Harga Jual (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={1000}
                required
                value={hargaJual}
                onChange={(e) => setHargaJual(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Peringatan Min. Stok
              </label>
              <input
                type="number"
                min={0}
                required
                value={minStok}
                onChange={(e) => setMinStok(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
          </div>

          {editingItem && (
            <label className="flex items-start gap-2.5 pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={syncPriceOnEdit}
                onChange={(e) => setSyncPriceOnEdit(e.target.checked)}
                className="mt-0.5 rounded border-[#D6CFC5] accent-[#1C1917]"
              />
              <span className="text-xs text-[#44403C] leading-relaxed">
                Ikut perbarui harga jual produk ini di stok <strong>seluruh Mitra terdaftar</strong>{' '}
                dan <strong>Event Aktif</strong>.
              </span>
            </label>
          )}
        </form>
      </Modal>

      {/* Modal Ubah Harga Massal */}
      <Modal
        isOpen={isBulkOpen}
        onClose={() => setIsBulkOpen(false)}
        title="Ubah Harga Massal"
        subtitle={`Berlaku untuk ${targetBulkItems.length} produk ${
          selectedIds.length > 0 ? 'yang dipilih' : 'yang sedang ditampilkan'
        }.`}
        maxWidthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsBulkOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5]"
            >
              Batal
            </button>
            <button
              type="submit"
              form="bulk-price-form"
              className="px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md"
            >
              Terapkan Perubahan Harga
            </button>
          </>
        }
      >
        <form id="bulk-price-form" onSubmit={handleBulkSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Metode Penyesuaian Harga
            </label>
            <select
              value={bulkMode}
              onChange={(e) => setBulkMode(e.target.value as 'percent' | 'fixed' | 'set')}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            >
              <option value="percent">Persentase (% Naik atau Turun, misal: 10 atau -15)</option>
              <option value="fixed">
                Nominal Tetap (Tambah / Kurang Rp, misal: 50000 atau -50000)
              </option>
              <option value="set">Tetapkan Harga Sama Rata (Rp)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              {bulkMode === 'percent'
                ? 'Persentase (%)'
                : bulkMode === 'fixed'
                ? 'Selisih Nominal (Rp)'
                : 'Harga Jual Baru (Rp)'}
            </label>
            <input
              type="number"
              required
              value={bulkValue}
              onChange={(e) => setBulkValue(e.target.value)}
              className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>

          <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={bulkSyncChannels}
              onChange={(e) => setBulkSyncChannels(e.target.checked)}
              className="mt-0.5 rounded border-[#D6CFC5] accent-[#1C1917]"
            />
            <span className="text-xs text-[#44403C] leading-relaxed">
              Terapkan juga perubahan harga ke stok <strong>Mitra</strong> &amp;{' '}
              <strong>Event Aktif</strong> (hapus centang jika hanya untuk Gudang Utama Ryani).
            </span>
          </label>

          {/* Pratinjau singkat */}
          <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-3 max-h-40 overflow-y-auto">
            <p className="text-[11px] font-medium text-[#6B6560] mb-2">
              Pratinjau 3 produk pertama:
            </p>
            <div className="space-y-1.5 text-xs">
              {targetBulkItems.slice(0, 3).map((it) => {
                const v = parseFloat(bulkValue) || 0;
                const nextP =
                  bulkMode === 'percent'
                    ? Math.max(0, Math.round(it.hargaJual * (1 + v / 100)))
                    : bulkMode === 'fixed'
                    ? Math.max(0, it.hargaJual + v)
                    : Math.max(0, v);
                return (
                  <div key={it.id} className="flex justify-between gap-2 tabular-nums">
                    <span className="truncate text-[#1C1917]">{it.namaItem}</span>
                    <span className="shrink-0">
                      <span className="text-[#6B6560] line-through mr-1.5">
                        {formatRupiah(it.hargaJual)}
                      </span>
                      <span className="font-semibold text-[#1C1917]">{formatRupiah(nextP)}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </form>
      </Modal>

      {/* Dialog Konfirmasi Hapus */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const res = deleteInventoryItem(deleteTarget.id);
          if (res.success) {
            addToast({ type: 'success', title: 'Produk Dihapus', description: res.message });
          } else {
            addToast({ type: 'error', title: 'Gagal Menghapus', description: res.message });
          }
        }}
        title="Hapus Produk Gudang"
        message={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus "${deleteTarget.namaItem}" (${deleteTarget.kodeItem}) dengan sisa stok ${deleteTarget.qty} pcs dari Gudang Ryani?`
            : ''
        }
        confirmLabel="Ya, Hapus Produk"
        tone="danger"
      />
    </div>
  );
};
