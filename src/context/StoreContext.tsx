import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_GAS_WEB_APP_URL,
  DEFAULT_PAYMENT_METHOD_CONFIGS,
  INITIAL_SEED_DATA,
} from '../constants/seedData';
import {
  pullAllFromGoogleSheets,
  pushAllToGoogleSheets,
  testGoogleSheetsConnection,
  updateTransactionDateInGoogleSheets,
} from '../services/googleSheetsService';
import {
  AppDatabaseState,
  AppSettings,
  Cashier,
  EventInfo,
  InventoryItem,
  MutationLog,
  Partner,
  PartnerName,
  PaymentMethod,
  SaleItem,
  SaleLocationType,
  SaleTransaction,
  ToastMessage,
} from '../types';
import { generateId, generateInvoiceNumber } from '../utils/format';
import {
  playConfirmSyncSound,
  playErrorAlertSound,
  playInventoryAddSound,
  playPosCashRegisterSound,
  playTransferBellSound,
  setSoundPreferences,
} from '../utils/sound';

const STORAGE_KEY = 'ryani_boutique_db_v1';

function toSafeInt(val: unknown, fallback = 0): number {
  const n = Math.trunc(Number(val));
  return Number.isFinite(n) ? Math.max(0, n) : fallback;
}

function normalizeTransactions(list: SaleTransaction[]): SaleTransaction[] {
  return list.map((tx) => ({
    ...tx,
    subtotal: Number(tx.subtotal) || 0,
    diskon: Number(tx.diskon) || 0,
    totalBayar: Number(tx.totalBayar) || 0,
    uangDiterima: Number(tx.uangDiterima) || 0,
    kembalian: Number(tx.kembalian) || 0,
    items: Array.isArray(tx.items)
      ? tx.items.map((it) => ({
          ...it,
          qty: toSafeInt(it.qty),
          qtyDiretur: toSafeInt(it.qtyDiretur),
          hargaSatuan: Number(it.hargaSatuan) || 0,
          subtotal: Number(it.subtotal) || 0,
        }))
      : [],
  }));
}

interface ProcessSalePayload {
  tanggal?: string;
  lokasiTipe: SaleLocationType;
  lokasiId: string;
  lokasiNama: string;
  kasirId: string;
  items: { stockItemId: string; qty: number }[];
  diskon: number;
  metodePembayaran: PaymentMethod;
  uangDiterima: number;
  referensiPembayaran: string;
}

interface ProcessSaleReturnPayload {
  originalTransactionId: string;
  itemsToReturn: { stockItemId: string; qty: number }[];
  alasanRetur: string;
  kasirId?: string;
  metodePembayaran?: PaymentMethod;
}

export interface EditSaleTransactionPayload {
  transactionId: string;
  tanggal: string;
  kasirId: string;
  metodePembayaran: PaymentMethod;
  referensiPembayaran: string;
  diskon: number;
  uangDiterima?: number;
  items: { stockItemId: string; qty: number }[];
}

export interface BulkPartnerTransferItem {
  inventoryId: string;
  qty: number;
  customPrice?: number;
}

export interface BulkEventAllocationItem {
  inventoryId: string;
  qty: number;
  promoPrice?: number;
}

interface ActionResult<T = undefined> {
  success: boolean;
  message: string;
  data?: T;
}

interface StoreContextValue {
  state: AppDatabaseState;
  toasts: ToastMessage[];
  isSyncing: boolean;
  hasUnsyncedChanges: boolean;
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Inventory Ryani
  addInventoryItem: (
    item: Omit<InventoryItem, 'id' | 'updatedAt'>
  ) => ActionResult<InventoryItem>;
  updateInventoryItem: (
    id: string,
    updates: Partial<Omit<InventoryItem, 'id'>>,
    syncPriceToChannels?: boolean
  ) => ActionResult;
  deleteInventoryItem: (id: string) => ActionResult;
  bulkUpdatePrices: (params: {
    itemIds: string[];
    mode: 'percent' | 'fixed' | 'set';
    value: number;
    syncToChannels: boolean;
  }) => ActionResult;

  // Partners Master & Partner Stock
  addPartner: (params: {
    kodeMitra: string;
    namaMitra: string;
    kontak?: string;
    catatan?: string;
    aktif: boolean;
  }) => ActionResult<Partner>;
  updatePartner: (
    id: string,
    updates: Partial<Omit<Partner, 'id' | 'createdAt'>>
  ) => ActionResult;
  sendStockToPartner: (params: {
    partnerId?: string;
    mitra: PartnerName;
    inventoryId: string;
    qty: number;
    customPrice?: number;
    keterangan?: string;
  }) => ActionResult;
  sendBulkStockToPartner: (params: {
    partnerId?: string;
    mitra: PartnerName;
    items: BulkPartnerTransferItem[];
    keterangan?: string;
  }) => ActionResult<{ count: number; totalQty: number }>;
  returnStockFromPartner: (params: {
    partnerStockId: string;
    qty: number;
    keterangan?: string;
  }) => ActionResult;
  updatePartnerStockPrice: (partnerStockId: string, newPrice: number) => ActionResult;

  // Events
  createEvent: (params: {
    namaEvent: string;
    lokasi: string;
    tanggalMulai: string;
    tanggalSelesai: string;
  }) => ActionResult<EventInfo>;
  allocateStockToEvent: (params: {
    eventId: string;
    inventoryId: string;
    qty: number;
    promoPrice?: number;
    keterangan?: string;
  }) => ActionResult;
  allocateBulkStockToEvent: (params: {
    eventId: string;
    items: BulkEventAllocationItem[];
    keterangan?: string;
  }) => ActionResult<{ count: number; totalQty: number }>;
  updateEventStockPrice: (eventStockId: string, newPrice: number) => ActionResult;
  closeEventAndReturnStock: (eventId: string) => ActionResult<{ returnedQty: number }>;

  // POS & Transactions
  processSale: (payload: ProcessSalePayload) => ActionResult<SaleTransaction>;
  processSaleReturn: (payload: ProcessSaleReturnPayload) => ActionResult<SaleTransaction>;
  editSaleTransaction: (payload: EditSaleTransactionPayload) => ActionResult<SaleTransaction>;
  updateTransactionDate: (transactionId: string, newIsoDate: string) => Promise<ActionResult>;

  // Cashiers
  addCashier: (params: { kodeKasir: string; namaKasir: string; aktif: boolean }) => ActionResult;
  updateCashier: (id: string, updates: Partial<Omit<Cashier, 'id'>>) => ActionResult;
  deleteCashier: (id: string) => ActionResult;

  // Settings & Google Sheets
  updateSettings: (updates: Partial<AppSettings>) => void;
  testSheetsConnection: (urlOverride?: string, actionPassword?: string) => Promise<ActionResult>;
  pullFromSheets: (urlOverride?: string, actionPassword?: string) => Promise<ActionResult>;
  pushToSheets: (urlOverride?: string, actionPassword?: string) => Promise<ActionResult>;
  resetDemoData: (actionPassword?: string) => ActionResult;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

function loadInitialState(): AppDatabaseState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_SEED_DATA;
    const parsed = JSON.parse(raw) as Partial<AppDatabaseState>;

    const basePartners =
      Array.isArray(parsed.partners) && parsed.partners.length > 0
        ? parsed.partners
        : INITIAL_SEED_DATA.partners;

    const savedUrl = parsed.settings?.gasWebAppUrl?.trim();

    const inventory = Array.isArray(parsed.inventory)
      ? parsed.inventory.map((i) => ({
          ...i,
          qty: toSafeInt(i.qty),
          hargaJual: toSafeInt(i.hargaJual),
          minStok: toSafeInt(i.minStok, 5),
        }))
      : INITIAL_SEED_DATA.inventory;

    const partnerStocks = Array.isArray(parsed.partnerStocks)
      ? parsed.partnerStocks.map((ps) => ({
          ...ps,
          qty: toSafeInt(ps.qty),
          hargaJual: toSafeInt(ps.hargaJual),
        }))
      : INITIAL_SEED_DATA.partnerStocks;

    const eventStocks = Array.isArray(parsed.eventStocks)
      ? parsed.eventStocks.map((es) => ({
          ...es,
          stokAwal: toSafeInt(es.stokAwal),
          qty: toSafeInt(es.qty),
          terjual: toSafeInt(es.terjual),
          dikembalikan: toSafeInt(es.dikembalikan),
          hargaJual: toSafeInt(es.hargaJual),
        }))
      : INITIAL_SEED_DATA.eventStocks;

    return {
      inventory,
      partners: basePartners,
      partnerStocks,
      events: Array.isArray(parsed.events) ? parsed.events : INITIAL_SEED_DATA.events,
      eventStocks,
      transactions: Array.isArray(parsed.transactions)
        ? normalizeTransactions(parsed.transactions)
        : INITIAL_SEED_DATA.transactions,
      mutations: Array.isArray(parsed.mutations) ? parsed.mutations : INITIAL_SEED_DATA.mutations,
      cashiers: Array.isArray(parsed.cashiers) ? parsed.cashiers : INITIAL_SEED_DATA.cashiers,
      settings: {
        ...INITIAL_SEED_DATA.settings,
        ...(parsed.settings || {}),
        gasWebAppUrl: savedUrl || DEFAULT_GAS_WEB_APP_URL,
        partnerLowStockThreshold:
          parsed.settings?.partnerLowStockThreshold ??
          INITIAL_SEED_DATA.settings.partnerLowStockThreshold,
        boutiqueSlogan:
          parsed.settings?.boutiqueSlogan ?? INITIAL_SEED_DATA.settings.boutiqueSlogan,
        showBoutiqueSlogan:
          parsed.settings?.showBoutiqueSlogan ?? INITIAL_SEED_DATA.settings.showBoutiqueSlogan,
        showLogoOnReceipt:
          parsed.settings?.showLogoOnReceipt ?? INITIAL_SEED_DATA.settings.showLogoOnReceipt,
        showLogoOnReport:
          parsed.settings?.showLogoOnReport ?? INITIAL_SEED_DATA.settings.showLogoOnReport,
        showWatermarkOnReceipt:
          parsed.settings?.showWatermarkOnReceipt ??
          INITIAL_SEED_DATA.settings.showWatermarkOnReceipt,
        showWatermarkOnReport:
          parsed.settings?.showWatermarkOnReport ??
          INITIAL_SEED_DATA.settings.showWatermarkOnReport,
        printWatermarkOpacity:
          parsed.settings?.printWatermarkOpacity ??
          INITIAL_SEED_DATA.settings.printWatermarkOpacity,
        soundEnabled: parsed.settings?.soundEnabled ?? INITIAL_SEED_DATA.settings.soundEnabled,
        soundVolume: parsed.settings?.soundVolume ?? INITIAL_SEED_DATA.settings.soundVolume,
        backgroundStyle:
          parsed.settings?.backgroundStyle ?? INITIAL_SEED_DATA.settings.backgroundStyle,
        backgroundOpacity:
          parsed.settings?.backgroundOpacity ?? INITIAL_SEED_DATA.settings.backgroundOpacity,
        paymentMethodConfigs:
          Array.isArray(parsed.settings?.paymentMethodConfigs) &&
          parsed.settings.paymentMethodConfigs.length > 0
            ? parsed.settings.paymentMethodConfigs
            : DEFAULT_PAYMENT_METHOD_CONFIGS,
        actionPasswords: {
          ...INITIAL_SEED_DATA.settings.actionPasswords,
          ...(parsed.settings?.actionPasswords || {}),
        },
      },
    };
  } catch {
    return INITIAL_SEED_DATA;
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppDatabaseState>(loadInitialState);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [hasUnsyncedChanges, setHasUnsyncedChanges] = useState(false);
  const autoSyncTimerRef = useRef<number | null>(null);
  const isFirstRenderRef = useRef(true);
  const skipDirtyMarkRef = useRef(false);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      if (toast.type === 'error') {
        playErrorAlertSound();
      }
      const id = generateId('TST');
      setToasts((prev) => {
        const deduped = prev.filter(
          (t) => !(t.type === toast.type && t.title === toast.title)
        );
        return [...deduped.slice(-2), { ...toast, id }];
      });
      window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  useEffect(() => {
    setSoundPreferences(
      state.settings.soundEnabled ?? true,
      state.settings.soundVolume ?? 0.6
    );
  }, [state.settings.soundEnabled, state.settings.soundVolume]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Gagal menyimpan state ke localStorage:', err);
    }
  }, [state]);

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }

    if (skipDirtyMarkRef.current) {
      skipDirtyMarkRef.current = false;
    } else {
      setHasUnsyncedChanges(true);
    }

    if (!state.settings.useGoogleSheets || !state.settings.gasWebAppUrl.trim()) {
      return;
    }

    if (autoSyncTimerRef.current) {
      window.clearTimeout(autoSyncTimerRef.current);
    }

    autoSyncTimerRef.current = window.setTimeout(async () => {
      const res = await pushAllToGoogleSheets(
        state.settings.gasWebAppUrl,
        state,
        state.settings.actionPasswords.push
      );
      if (res.success) {
        setHasUnsyncedChanges(false);
      }
    }, 1500);

    return () => {
      if (autoSyncTimerRef.current) {
        window.clearTimeout(autoSyncTimerRef.current);
      }
    };
  }, [
    state.inventory,
    state.partners,
    state.partnerStocks,
    state.events,
    state.eventStocks,
    state.transactions,
    state.mutations,
    state.cashiers,
    state.settings.boutiqueAddress,
    state.settings.boutiquePhone,
    state.settings.boutiqueSlogan,
    state.settings.showBoutiqueSlogan,
    state.settings.showLogoOnReceipt,
    state.settings.showLogoOnReport,
    state.settings.showWatermarkOnReceipt,
    state.settings.showWatermarkOnReport,
    state.settings.printWatermarkOpacity,
    state.settings.paymentMethodConfigs,
    state.settings.useGoogleSheets,
    state.settings.gasWebAppUrl,
  ]);

  const addInventoryItem = useCallback(
    (item: Omit<InventoryItem, 'id' | 'updatedAt'>): ActionResult<InventoryItem> => {
      const kodeTrimmed = item.kodeItem.trim().toUpperCase();
      if (!kodeTrimmed || !item.namaItem.trim()) {
        return { success: false, message: 'Kode item dan nama produk wajib diisi.' };
      }
      if (item.qty < 0 || item.hargaJual < 0) {
        return { success: false, message: 'Jumlah stok dan harga tidak boleh bernilai negatif.' };
      }

      const duplicate = state.inventory.some(
        (existing) => existing.kodeItem.toUpperCase() === kodeTrimmed
      );
      if (duplicate) {
        return {
          success: false,
          message: `Kode item ${kodeTrimmed} sudah terdaftar di Gudang Ryani.`,
        };
      }

      const nowIso = new Date().toISOString();
      const newItem: InventoryItem = {
        ...item,
        id: generateId('INV'),
        kodeItem: kodeTrimmed,
        namaItem: item.namaItem.trim(),
        varian: item.varian.trim() || '-',
        size: item.size.trim() || 'All Size',
        updatedAt: nowIso,
      };

      const newMutation: MutationLog | null =
        newItem.qty > 0
          ? {
              id: generateId('MUT'),
              tanggal: nowIso,
              jenis: 'Stok Masuk Gudang',
              dariLokasi: 'Supplier / Produksi',
              keLokasi: 'Gudang Ryani',
              kodeItem: newItem.kodeItem,
              namaItem: newItem.namaItem,
              varian: newItem.varian,
              size: newItem.size,
              qty: newItem.qty,
              keterangan: 'Penambahan item produk baru di Gudang Ryani.',
            }
          : null;

      setState((prev) => ({
        ...prev,
        inventory: [newItem, ...prev.inventory],
        mutations: newMutation ? [newMutation, ...prev.mutations] : prev.mutations,
      }));

      playInventoryAddSound();

      return {
        success: true,
        message: `${newItem.namaItem} berhasil ditambahkan ke Gudang Ryani.`,
        data: newItem,
      };
    },
    [state.inventory]
  );

  const updateInventoryItem = useCallback(
    (
      id: string,
      updates: Partial<Omit<InventoryItem, 'id'>>,
      syncPriceToChannels = false
    ): ActionResult => {
      const target = state.inventory.find((i) => i.id === id);
      if (!target) {
        return { success: false, message: 'Produk tidak ditemukan di Gudang Ryani.' };
      }

      const nextKode = updates.kodeItem ? updates.kodeItem.trim().toUpperCase() : target.kodeItem;
      const duplicate = state.inventory.some(
        (i) => i.id !== id && i.kodeItem.toUpperCase() === nextKode
      );
      if (duplicate) {
        return { success: false, message: `Kode item ${nextKode} sudah digunakan produk lain.` };
      }

      if (updates.qty !== undefined && updates.qty < 0) {
        return { success: false, message: 'Jumlah stok tidak boleh kurang dari 0.' };
      }
      if (updates.hargaJual !== undefined && updates.hargaJual < 0) {
        return { success: false, message: 'Harga jual tidak boleh negatif.' };
      }

      const nowIso = new Date().toISOString();
      const updatedItem: InventoryItem = {
        ...target,
        ...updates,
        kodeItem: nextKode,
        updatedAt: nowIso,
      };

      const qtyDiff = updatedItem.qty - target.qty;
      const activeEventIds = new Set(
        state.events.filter((e) => e.status === 'Aktif').map((e) => e.id)
      );

      setState((prev) => ({
        ...prev,
        inventory: prev.inventory.map((i) => (i.id === id ? updatedItem : i)),
        partnerStocks: prev.partnerStocks.map((ps) =>
          ps.inventoryId === id
            ? {
                ...ps,
                kodeItem: updatedItem.kodeItem,
                namaItem: updatedItem.namaItem,
                varian: updatedItem.varian,
                size: updatedItem.size,
                hargaJual: syncPriceToChannels ? updatedItem.hargaJual : ps.hargaJual,
                updatedAt: nowIso,
              }
            : ps
        ),
        eventStocks: prev.eventStocks.map((es) =>
          es.inventoryId === id && activeEventIds.has(es.eventId)
            ? {
                ...es,
                kodeItem: updatedItem.kodeItem,
                namaItem: updatedItem.namaItem,
                varian: updatedItem.varian,
                size: updatedItem.size,
                hargaJual: syncPriceToChannels ? updatedItem.hargaJual : es.hargaJual,
                updatedAt: nowIso,
              }
            : es
        ),
        mutations:
          qtyDiff !== 0
            ? [
                {
                  id: generateId('MUT'),
                  tanggal: nowIso,
                  jenis: 'Penyesuaian Gudang',
                  dariLokasi: qtyDiff > 0 ? 'Penyesuaian Masuk' : 'Gudang Ryani',
                  keLokasi: qtyDiff > 0 ? 'Gudang Ryani' : 'Penyesuaian Keluar',
                  kodeItem: updatedItem.kodeItem,
                  namaItem: updatedItem.namaItem,
                  varian: updatedItem.varian,
                  size: updatedItem.size,
                  qty: Math.abs(qtyDiff),
                  keterangan: `Koreksi stok gudang (${target.qty} menjadi ${updatedItem.qty}).`,
                },
                ...prev.mutations,
              ]
            : prev.mutations,
      }));

      if (qtyDiff > 0) {
        playInventoryAddSound();
      } else {
        playConfirmSyncSound();
      }

      return {
        success: true,
        message: `Data produk ${updatedItem.namaItem} berhasil diperbarui.`,
      };
    },
    [state.inventory, state.events]
  );

  const deleteInventoryItem = useCallback(
    (id: string): ActionResult => {
      const target = state.inventory.find((i) => i.id === id);
      if (!target) {
        return { success: false, message: 'Produk tidak ditemukan.' };
      }

      setState((prev) => ({
        ...prev,
        inventory: prev.inventory.filter((i) => i.id !== id),
      }));

      return {
        success: true,
        message: `${target.namaItem} (${target.kodeItem}) telah dihapus dari Gudang Ryani.`,
      };
    },
    [state.inventory]
  );

  const bulkUpdatePrices = useCallback(
    (params: {
      itemIds: string[];
      mode: 'percent' | 'fixed' | 'set';
      value: number;
      syncToChannels: boolean;
    }): ActionResult => {
      if (params.itemIds.length === 0) {
        return { success: false, message: 'Pilih minimal satu produk untuk ubah harga massal.' };
      }

      const targetSet = new Set(params.itemIds);
      const nowIso = new Date().toISOString();
      const newPriceMap = new Map<string, number>();

      const updatedInventory = state.inventory.map((item) => {
        if (!targetSet.has(item.id)) return item;
        let nextPrice = item.hargaJual;
        if (params.mode === 'percent') {
          nextPrice = Math.round(item.hargaJual * (1 + params.value / 100));
        } else if (params.mode === 'fixed') {
          nextPrice = item.hargaJual + params.value;
        } else {
          nextPrice = params.value;
        }
        nextPrice = Math.max(0, Math.round(nextPrice));
        newPriceMap.set(item.id, nextPrice);
        return { ...item, hargaJual: nextPrice, updatedAt: nowIso };
      });

      const activeEventIds = new Set(
        state.events.filter((e) => e.status === 'Aktif').map((e) => e.id)
      );

      setState((prev) => ({
        ...prev,
        inventory: updatedInventory,
        partnerStocks: params.syncToChannels
          ? prev.partnerStocks.map((ps) =>
              newPriceMap.has(ps.inventoryId)
                ? { ...ps, hargaJual: newPriceMap.get(ps.inventoryId)!, updatedAt: nowIso }
                : ps
            )
          : prev.partnerStocks,
        eventStocks: params.syncToChannels
          ? prev.eventStocks.map((es) =>
              newPriceMap.has(es.inventoryId) && activeEventIds.has(es.eventId)
                ? { ...es, hargaJual: newPriceMap.get(es.inventoryId)!, updatedAt: nowIso }
                : es
            )
          : prev.eventStocks,
      }));

      return {
        success: true,
        message: `Harga ${params.itemIds.length} produk berhasil diperbarui${
          params.syncToChannels ? ' (termasuk stok Mitra & Event Aktif)' : ' (Gudang Utama saja)'
        }.`,
      };
    },
    [state.inventory, state.events]
  );

  // Master Mitra CRUD
  const addPartner = useCallback(
    (params: {
      kodeMitra: string;
      namaMitra: string;
      kontak?: string;
      catatan?: string;
      aktif: boolean;
    }): ActionResult<Partner> => {
      const kode = params.kodeMitra.trim().toUpperCase();
      const nama = params.namaMitra.trim();
      if (!kode || !nama) {
        return { success: false, message: 'Kode mitra dan nama mitra wajib diisi.' };
      }
      if (state.partners.some((p) => p.kodeMitra.toUpperCase() === kode)) {
        return { success: false, message: `Kode mitra ${kode} sudah digunakan.` };
      }
      if (state.partners.some((p) => p.namaMitra.toLowerCase() === nama.toLowerCase())) {
        return { success: false, message: `Mitra "${nama}" sudah terdaftar.` };
      }

      const newPartner: Partner = {
        id: generateId('MTR'),
        kodeMitra: kode,
        namaMitra: nama,
        kontak: params.kontak?.trim() || '',
        catatan: params.catatan?.trim() || '',
        aktif: params.aktif,
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        partners: [...prev.partners, newPartner],
      }));

      return {
        success: true,
        message: `Mitra "${newPartner.namaMitra}" berhasil ditambahkan.`,
        data: newPartner,
      };
    },
    [state.partners]
  );

  const updatePartner = useCallback(
    (
      id: string,
      updates: Partial<Omit<Partner, 'id' | 'createdAt'>>
    ): ActionResult => {
      const target = state.partners.find((p) => p.id === id);
      if (!target) {
        return { success: false, message: 'Data mitra tidak ditemukan.' };
      }

      const nextKode = updates.kodeMitra ? updates.kodeMitra.trim().toUpperCase() : target.kodeMitra;
      const nextNama = updates.namaMitra ? updates.namaMitra.trim() : target.namaMitra;

      if (!nextKode || !nextNama) {
        return { success: false, message: 'Kode dan nama mitra tidak boleh kosong.' };
      }
      if (state.partners.some((p) => p.id !== id && p.kodeMitra.toUpperCase() === nextKode)) {
        return { success: false, message: `Kode mitra ${nextKode} sudah digunakan mitra lain.` };
      }
      if (
        state.partners.some(
          (p) => p.id !== id && p.namaMitra.toLowerCase() === nextNama.toLowerCase()
        )
      ) {
        return { success: false, message: `Nama mitra "${nextNama}" sudah terdaftar.` };
      }

      setState((prev) => ({
        ...prev,
        partners: prev.partners.map((p) =>
          p.id === id
            ? {
                ...p,
                ...updates,
                kodeMitra: nextKode,
                namaMitra: nextNama,
              }
            : p
        ),
        partnerStocks: prev.partnerStocks.map((ps) =>
          ps.partnerId === id || ps.mitra === target.namaMitra
            ? { ...ps, partnerId: id, mitra: nextNama }
            : ps
        ),
        transactions: prev.transactions.map((tx) =>
          tx.lokasiId === id || tx.lokasiId === target.namaMitra || tx.lokasiTipe === target.namaMitra
            ? {
                ...tx,
                lokasiNama: `Mitra ${nextNama}`,
              }
            : tx
        ),
      }));

      return {
        success: true,
        message: `Data mitra "${nextNama}" berhasil diperbarui.`,
      };
    },
    [state.partners]
  );

  const sendStockToPartner = useCallback(
    (params: {
      partnerId?: string;
      mitra: PartnerName;
      inventoryId: string;
      qty: number;
      customPrice?: number;
      keterangan?: string;
    }): ActionResult => {
      if (params.qty <= 0 || !Number.isInteger(params.qty)) {
        return { success: false, message: 'Jumlah kirim harus berupa bilangan bulat lebih dari 0.' };
      }

      const warehouseItem = state.inventory.find((i) => i.id === params.inventoryId);
      if (!warehouseItem) {
        return { success: false, message: 'Produk tidak ditemukan di Gudang Ryani.' };
      }

      if (params.qty > warehouseItem.qty) {
        return {
          success: false,
          message: `Stok Gudang Ryani tidak mencukupi. Tersedia ${warehouseItem.qty} pcs.`,
        };
      }

      const partnerObj = state.partners.find(
        (p) => p.id === params.partnerId || p.namaMitra === params.mitra
      );
      const resolvedMitraName = partnerObj ? partnerObj.namaMitra : params.mitra;
      const resolvedPartnerId = partnerObj?.id || params.partnerId;

      const nowIso = new Date().toISOString();
      const targetPrice =
        params.customPrice !== undefined && params.customPrice >= 0
          ? params.customPrice
          : warehouseItem.hargaJual;

      setState((prev) => {
        const nextInventory = prev.inventory.map((i) =>
          i.id === warehouseItem.id
            ? { ...i, qty: Math.max(0, toSafeInt(i.qty) - params.qty), updatedAt: nowIso }
            : i
        );

        const existingPartnerIdx = prev.partnerStocks.findIndex(
          (ps) =>
            (resolvedPartnerId
              ? ps.partnerId === resolvedPartnerId || ps.mitra === resolvedMitraName
              : ps.mitra === resolvedMitraName) && ps.inventoryId === warehouseItem.id
        );

        let nextPartnerStocks = [...prev.partnerStocks];
        if (existingPartnerIdx >= 0) {
          const existing = nextPartnerStocks[existingPartnerIdx];
          nextPartnerStocks[existingPartnerIdx] = {
            ...existing,
            partnerId: resolvedPartnerId,
            mitra: resolvedMitraName,
            qty: existing.qty + params.qty,
            hargaJual: params.customPrice !== undefined ? targetPrice : existing.hargaJual,
            updatedAt: nowIso,
          };
        } else {
          nextPartnerStocks = [
            {
              id: generateId('PTR'),
              partnerId: resolvedPartnerId,
              mitra: resolvedMitraName,
              inventoryId: warehouseItem.id,
              kodeItem: warehouseItem.kodeItem,
              namaItem: warehouseItem.namaItem,
              varian: warehouseItem.varian,
              size: warehouseItem.size,
              qty: params.qty,
              hargaJual: targetPrice,
              updatedAt: nowIso,
            },
            ...nextPartnerStocks,
          ];
        }

        const mutation: MutationLog = {
          id: generateId('MUT'),
          tanggal: nowIso,
          jenis: 'Kirim ke Mitra',
          dariLokasi: 'Gudang Ryani',
          keLokasi: `Mitra ${resolvedMitraName}`,
          kodeItem: warehouseItem.kodeItem,
          namaItem: warehouseItem.namaItem,
          varian: warehouseItem.varian,
          size: warehouseItem.size,
          qty: params.qty,
          keterangan:
            params.keterangan?.trim() || `Distribusi stok ke Mitra ${resolvedMitraName}.`,
        };

        return {
          ...prev,
          inventory: nextInventory,
          partnerStocks: nextPartnerStocks,
          mutations: [mutation, ...prev.mutations],
        };
      });

      playTransferBellSound();

      return {
        success: true,
        message: `${params.qty} pcs ${warehouseItem.namaItem} berhasil dikirim ke Mitra ${resolvedMitraName}.`,
      };
    },
    [state.inventory, state.partners]
  );

  const sendBulkStockToPartner = useCallback(
    (params: {
      partnerId?: string;
      mitra: PartnerName;
      items: BulkPartnerTransferItem[];
      keterangan?: string;
    }): ActionResult<{ count: number; totalQty: number }> => {
      if (!params.items || params.items.length === 0) {
        return {
          success: false,
          message: 'Pilih minimal 1 produk dari Gudang Ryani untuk dikirim.',
        };
      }

      const partnerObj = state.partners.find(
        (p) => p.id === params.partnerId || p.namaMitra === params.mitra
      );
      const resolvedMitraName = partnerObj ? partnerObj.namaMitra : params.mitra;
      const resolvedPartnerId = partnerObj?.id || params.partnerId;

      const mergedByInventory = new Map<
        string,
        { qty: number; customPrice?: number }
      >();

      for (const req of params.items) {
        if (!Number.isInteger(req.qty) || req.qty <= 0) {
          return {
            success: false,
            message: 'Jumlah kirim untuk setiap item yang dipilih harus berupa bilangan bulat > 0.',
          };
        }
        if (req.customPrice !== undefined && (!Number.isFinite(req.customPrice) || req.customPrice < 0)) {
          return {
            success: false,
            message: 'Harga jual khusus mitra tidak boleh bernilai negatif.',
          };
        }
        const existing = mergedByInventory.get(req.inventoryId);
        if (existing) {
          mergedByInventory.set(req.inventoryId, {
            qty: existing.qty + req.qty,
            customPrice: req.customPrice !== undefined ? req.customPrice : existing.customPrice,
          });
        } else {
          mergedByInventory.set(req.inventoryId, {
            qty: req.qty,
            customPrice: req.customPrice,
          });
        }
      }

      const resolvedLines: {
        warehouseItem: InventoryItem;
        qty: number;
        customPrice?: number;
        targetPrice: number;
      }[] = [];

      let totalQty = 0;

      for (const [inventoryId, entry] of mergedByInventory.entries()) {
        const warehouseItem = state.inventory.find((i) => i.id === inventoryId);
        if (!warehouseItem) {
          return {
            success: false,
            message: 'Salah satu produk yang dipilih tidak ditemukan di Gudang Ryani.',
          };
        }
        const available = toSafeInt(warehouseItem.qty);
        if (available <= 0 || entry.qty > available) {
          return {
            success: false,
            message:
              available <= 0
                ? `Stok ${warehouseItem.namaItem} (${warehouseItem.size}) di Gudang Ryani sudah habis (0 pcs).`
                : `Stok ${warehouseItem.namaItem} (${warehouseItem.size}) di Gudang Ryani hanya tersisa ${available} pcs (diminta ${entry.qty} pcs).`,
          };
        }
        const targetPrice =
          entry.customPrice !== undefined && entry.customPrice >= 0
            ? Math.round(entry.customPrice)
            : warehouseItem.hargaJual;

        totalQty += entry.qty;
        resolvedLines.push({
          warehouseItem,
          qty: entry.qty,
          customPrice: entry.customPrice,
          targetPrice,
        });
      }

      const nowIso = new Date().toISOString();

      setState((prev) => {
        const deductMap = new Map(resolvedLines.map((l) => [l.warehouseItem.id, l.qty]));

        const nextInventory = prev.inventory.map((i) => {
          const deducted = deductMap.get(i.id);
          return deducted
            ? { ...i, qty: Math.max(0, toSafeInt(i.qty) - deducted), updatedAt: nowIso }
            : i;
        });

        let nextPartnerStocks = [...prev.partnerStocks];
        const newMutations: MutationLog[] = [];

        for (const line of resolvedLines) {
          const { warehouseItem, qty, customPrice, targetPrice } = line;
          const existingPartnerIdx = nextPartnerStocks.findIndex(
            (ps) =>
              (resolvedPartnerId
                ? ps.partnerId === resolvedPartnerId || ps.mitra === resolvedMitraName
                : ps.mitra === resolvedMitraName) && ps.inventoryId === warehouseItem.id
          );

          if (existingPartnerIdx >= 0) {
            const existing = nextPartnerStocks[existingPartnerIdx];
            nextPartnerStocks[existingPartnerIdx] = {
              ...existing,
              partnerId: resolvedPartnerId,
              mitra: resolvedMitraName,
              qty: toSafeInt(existing.qty) + qty,
              hargaJual: customPrice !== undefined ? targetPrice : existing.hargaJual,
              updatedAt: nowIso,
            };
          } else {
            nextPartnerStocks.unshift({
              id: generateId('PTR'),
              partnerId: resolvedPartnerId,
              mitra: resolvedMitraName,
              inventoryId: warehouseItem.id,
              kodeItem: warehouseItem.kodeItem,
              namaItem: warehouseItem.namaItem,
              varian: warehouseItem.varian,
              size: warehouseItem.size,
              qty,
              hargaJual: targetPrice,
              updatedAt: nowIso,
            });
          }

          newMutations.push({
            id: generateId('MUT'),
            tanggal: nowIso,
            jenis: 'Kirim ke Mitra',
            dariLokasi: 'Gudang Ryani',
            keLokasi: `Mitra ${resolvedMitraName}`,
            kodeItem: warehouseItem.kodeItem,
            namaItem: warehouseItem.namaItem,
            varian: warehouseItem.varian,
            size: warehouseItem.size,
            qty,
            keterangan:
              params.keterangan?.trim() ||
              `Distribusi massal stok ke Mitra ${resolvedMitraName} (${resolvedLines.length} jenis barang).`,
          });
        }

        return {
          ...prev,
          inventory: nextInventory,
          partnerStocks: nextPartnerStocks,
          mutations: [...newMutations, ...prev.mutations],
        };
      });

      playTransferBellSound();

      return {
        success: true,
        message: `${resolvedLines.length} jenis produk (${totalQty} pcs) berhasil dikirim ke Mitra ${resolvedMitraName}.`,
        data: { count: resolvedLines.length, totalQty },
      };
    },
    [state.inventory, state.partners]
  );

  const returnStockFromPartner = useCallback(
    (params: {
      partnerStockId: string;
      qty: number;
      keterangan?: string;
    }): ActionResult => {
      if (params.qty <= 0 || !Number.isInteger(params.qty)) {
        return { success: false, message: 'Jumlah retur harus lebih dari 0.' };
      }

      const partnerItem = state.partnerStocks.find((ps) => ps.id === params.partnerStockId);
      if (!partnerItem) {
        return { success: false, message: 'Data stok mitra tidak ditemukan.' };
      }

      if (params.qty > partnerItem.qty) {
        return {
          success: false,
          message: `Stok di Mitra ${partnerItem.mitra} hanya tersisa ${partnerItem.qty} pcs.`,
        };
      }

      const nowIso = new Date().toISOString();

      setState((prev) => {
        const nextPartnerStocks = prev.partnerStocks.map((ps) =>
          ps.id === partnerItem.id
            ? { ...ps, qty: Math.max(0, toSafeInt(ps.qty) - params.qty), updatedAt: nowIso }
            : ps
        );

        const warehouseExists = prev.inventory.some((i) => i.id === partnerItem.inventoryId);
        let nextInventory = prev.inventory;
        if (warehouseExists) {
          nextInventory = prev.inventory.map((i) =>
            i.id === partnerItem.inventoryId
              ? { ...i, qty: i.qty + params.qty, updatedAt: nowIso }
              : i
          );
        } else {
          nextInventory = [
            {
              id: partnerItem.inventoryId || generateId('INV'),
              kodeItem: partnerItem.kodeItem,
              namaItem: partnerItem.namaItem,
              varian: partnerItem.varian,
              size: partnerItem.size,
              qty: params.qty,
              hargaJual: partnerItem.hargaJual,
              minStok: prev.settings.lowStockThreshold,
              updatedAt: nowIso,
            },
            ...prev.inventory,
          ];
        }

        const mutation: MutationLog = {
          id: generateId('MUT'),
          tanggal: nowIso,
          jenis: 'Retur dari Mitra',
          dariLokasi: `Mitra ${partnerItem.mitra}`,
          keLokasi: 'Gudang Ryani',
          kodeItem: partnerItem.kodeItem,
          namaItem: partnerItem.namaItem,
          varian: partnerItem.varian,
          size: partnerItem.size,
          qty: params.qty,
          keterangan:
            params.keterangan?.trim() ||
            `Retur stok dari Mitra ${partnerItem.mitra} kembali ke Gudang Ryani.`,
        };

        return {
          ...prev,
          inventory: nextInventory,
          partnerStocks: nextPartnerStocks,
          mutations: [mutation, ...prev.mutations],
        };
      });

      return {
        success: true,
        message: `${params.qty} pcs ${partnerItem.namaItem} berhasil diretur ke Gudang Ryani.`,
      };
    },
    [state.partnerStocks]
  );

  const updatePartnerStockPrice = useCallback(
    (partnerStockId: string, newPrice: number): ActionResult => {
      if (newPrice < 0) {
        return { success: false, message: 'Harga tidak boleh bernilai negatif.' };
      }
      const target = state.partnerStocks.find((ps) => ps.id === partnerStockId);
      if (!target) {
        return { success: false, message: 'Item stok mitra tidak ditemukan.' };
      }

      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        partnerStocks: prev.partnerStocks.map((ps) =>
          ps.id === partnerStockId ? { ...ps, hargaJual: newPrice, updatedAt: nowIso } : ps
        ),
      }));

      return {
        success: true,
        message: `Harga khusus mitra untuk ${target.namaItem} berhasil diperbarui.`,
      };
    },
    [state.partnerStocks]
  );

  const createEvent = useCallback(
    (params: {
      namaEvent: string;
      lokasi: string;
      tanggalMulai: string;
      tanggalSelesai: string;
    }): ActionResult<EventInfo> => {
      if (!params.namaEvent.trim() || !params.lokasi.trim()) {
        return { success: false, message: 'Nama event dan lokasi wajib diisi.' };
      }
      if (!params.tanggalMulai || !params.tanggalSelesai) {
        return { success: false, message: 'Tanggal mulai dan selesai event wajib dipilih.' };
      }
      if (params.tanggalSelesai < params.tanggalMulai) {
        return {
          success: false,
          message: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.',
        };
      }

      const newEvent: EventInfo = {
        id: generateId('EVT'),
        namaEvent: params.namaEvent.trim(),
        lokasi: params.lokasi.trim(),
        tanggalMulai: params.tanggalMulai,
        tanggalSelesai: params.tanggalSelesai,
        status: 'Aktif',
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        events: [newEvent, ...prev.events],
      }));

      return {
        success: true,
        message: `Event "${newEvent.namaEvent}" berhasil dibuat dengan status Aktif.`,
        data: newEvent,
      };
    },
    []
  );

  const allocateStockToEvent = useCallback(
    (params: {
      eventId: string;
      inventoryId: string;
      qty: number;
      promoPrice?: number;
      keterangan?: string;
    }): ActionResult => {
      const event = state.events.find((e) => e.id === params.eventId);
      if (!event) {
        return { success: false, message: 'Event tidak ditemukan.' };
      }
      if (event.status !== 'Aktif') {
        return { success: false, message: 'Event sudah berstatus Selesai dan terkunci.' };
      }
      if (params.qty <= 0 || !Number.isInteger(params.qty)) {
        return { success: false, message: 'Jumlah alokasi harus lebih dari 0.' };
      }

      const warehouseItem = state.inventory.find((i) => i.id === params.inventoryId);
      if (!warehouseItem) {
        return { success: false, message: 'Produk tidak ditemukan di Gudang Ryani.' };
      }
      if (params.qty > warehouseItem.qty) {
        return {
          success: false,
          message: `Stok Gudang Ryani tidak mencukupi. Tersedia ${warehouseItem.qty} pcs.`,
        };
      }

      const nowIso = new Date().toISOString();
      const targetPrice =
        params.promoPrice !== undefined && params.promoPrice >= 0
          ? params.promoPrice
          : warehouseItem.hargaJual;

      setState((prev) => {
        const nextInventory = prev.inventory.map((i) =>
          i.id === warehouseItem.id
            ? { ...i, qty: Math.max(0, toSafeInt(i.qty) - params.qty), updatedAt: nowIso }
            : i
        );

        const existingIdx = prev.eventStocks.findIndex(
          (es) => es.eventId === event.id && es.inventoryId === warehouseItem.id
        );

        let nextEventStocks = [...prev.eventStocks];
        if (existingIdx >= 0) {
          const existing = nextEventStocks[existingIdx];
          nextEventStocks[existingIdx] = {
            ...existing,
            stokAwal: existing.stokAwal + params.qty,
            qty: existing.qty + params.qty,
            hargaJual: params.promoPrice !== undefined ? targetPrice : existing.hargaJual,
            updatedAt: nowIso,
          };
        } else {
          nextEventStocks = [
            {
              id: generateId('EVS'),
              eventId: event.id,
              inventoryId: warehouseItem.id,
              kodeItem: warehouseItem.kodeItem,
              namaItem: warehouseItem.namaItem,
              varian: warehouseItem.varian,
              size: warehouseItem.size,
              stokAwal: params.qty,
              qty: params.qty,
              terjual: 0,
              dikembalikan: 0,
              hargaJual: targetPrice,
              updatedAt: nowIso,
            },
            ...nextEventStocks,
          ];
        }

        const mutation: MutationLog = {
          id: generateId('MUT'),
          tanggal: nowIso,
          jenis: 'Alokasi ke Event',
          dariLokasi: 'Gudang Ryani',
          keLokasi: event.namaEvent,
          kodeItem: warehouseItem.kodeItem,
          namaItem: warehouseItem.namaItem,
          varian: warehouseItem.varian,
          size: warehouseItem.size,
          qty: params.qty,
          keterangan: params.keterangan?.trim() || `Alokasi stok bazar ke ${event.namaEvent}.`,
        };

        return {
          ...prev,
          inventory: nextInventory,
          eventStocks: nextEventStocks,
          mutations: [mutation, ...prev.mutations],
        };
      });

      playTransferBellSound();

      return {
        success: true,
        message: `${params.qty} pcs ${warehouseItem.namaItem} berhasil dialokasikan ke event ${event.namaEvent}.`,
      };
    },
    [state.events, state.inventory]
  );

  const allocateBulkStockToEvent = useCallback(
    (params: {
      eventId: string;
      items: BulkEventAllocationItem[];
      keterangan?: string;
    }): ActionResult<{ count: number; totalQty: number }> => {
      const event = state.events.find((e) => e.id === params.eventId);
      if (!event) {
        return { success: false, message: 'Event tidak ditemukan.' };
      }
      if (event.status !== 'Aktif') {
        return { success: false, message: 'Event sudah berstatus Selesai dan terkunci.' };
      }
      if (!params.items || params.items.length === 0) {
        return {
          success: false,
          message: 'Pilih minimal 1 produk dari Gudang Ryani untuk dialokasikan ke event.',
        };
      }

      const mergedByInventory = new Map<
        string,
        { qty: number; promoPrice?: number }
      >();

      for (const req of params.items) {
        if (!Number.isInteger(req.qty) || req.qty <= 0) {
          return {
            success: false,
            message: 'Jumlah alokasi untuk setiap item harus berupa bilangan bulat > 0.',
          };
        }
        if (req.promoPrice !== undefined && (!Number.isFinite(req.promoPrice) || req.promoPrice < 0)) {
          return {
            success: false,
            message: 'Harga promo event tidak boleh bernilai negatif.',
          };
        }
        const existing = mergedByInventory.get(req.inventoryId);
        if (existing) {
          mergedByInventory.set(req.inventoryId, {
            qty: existing.qty + req.qty,
            promoPrice: req.promoPrice !== undefined ? req.promoPrice : existing.promoPrice,
          });
        } else {
          mergedByInventory.set(req.inventoryId, {
            qty: req.qty,
            promoPrice: req.promoPrice,
          });
        }
      }

      const resolvedLines: {
        warehouseItem: InventoryItem;
        qty: number;
        promoPrice?: number;
        targetPrice: number;
      }[] = [];

      let totalQty = 0;

      for (const [inventoryId, entry] of mergedByInventory.entries()) {
        const warehouseItem = state.inventory.find((i) => i.id === inventoryId);
        if (!warehouseItem) {
          return {
            success: false,
            message: 'Salah satu produk yang dipilih tidak ditemukan di Gudang Ryani.',
          };
        }
        const available = toSafeInt(warehouseItem.qty);
        if (available <= 0 || entry.qty > available) {
          return {
            success: false,
            message:
              available <= 0
                ? `Stok ${warehouseItem.namaItem} (${warehouseItem.size}) di Gudang Ryani sudah habis (0 pcs).`
                : `Stok ${warehouseItem.namaItem} (${warehouseItem.size}) di Gudang Ryani hanya tersisa ${available} pcs (diminta ${entry.qty} pcs).`,
          };
        }
        const targetPrice =
          entry.promoPrice !== undefined && entry.promoPrice >= 0
            ? Math.round(entry.promoPrice)
            : warehouseItem.hargaJual;

        totalQty += entry.qty;
        resolvedLines.push({
          warehouseItem,
          qty: entry.qty,
          promoPrice: entry.promoPrice,
          targetPrice,
        });
      }

      const nowIso = new Date().toISOString();

      setState((prev) => {
        const deductMap = new Map(resolvedLines.map((l) => [l.warehouseItem.id, l.qty]));

        const nextInventory = prev.inventory.map((i) => {
          const deducted = deductMap.get(i.id);
          return deducted
            ? { ...i, qty: Math.max(0, toSafeInt(i.qty) - deducted), updatedAt: nowIso }
            : i;
        });

        let nextEventStocks = [...prev.eventStocks];
        const newMutations: MutationLog[] = [];

        for (const line of resolvedLines) {
          const { warehouseItem, qty, promoPrice, targetPrice } = line;
          const existingIdx = nextEventStocks.findIndex(
            (es) => es.eventId === event.id && es.inventoryId === warehouseItem.id
          );

          if (existingIdx >= 0) {
            const existing = nextEventStocks[existingIdx];
            nextEventStocks[existingIdx] = {
              ...existing,
              stokAwal: toSafeInt(existing.stokAwal) + qty,
              qty: toSafeInt(existing.qty) + qty,
              hargaJual: promoPrice !== undefined ? targetPrice : existing.hargaJual,
              updatedAt: nowIso,
            };
          } else {
            nextEventStocks.unshift({
              id: generateId('EVS'),
              eventId: event.id,
              inventoryId: warehouseItem.id,
              kodeItem: warehouseItem.kodeItem,
              namaItem: warehouseItem.namaItem,
              varian: warehouseItem.varian,
              size: warehouseItem.size,
              stokAwal: qty,
              qty,
              terjual: 0,
              dikembalikan: 0,
              hargaJual: targetPrice,
              updatedAt: nowIso,
            });
          }

          newMutations.push({
            id: generateId('MUT'),
            tanggal: nowIso,
            jenis: 'Alokasi ke Event',
            dariLokasi: 'Gudang Ryani',
            keLokasi: event.namaEvent,
            kodeItem: warehouseItem.kodeItem,
            namaItem: warehouseItem.namaItem,
            varian: warehouseItem.varian,
            size: warehouseItem.size,
            qty,
            keterangan:
              params.keterangan?.trim() ||
              `Alokasi massal stok bazar ke ${event.namaEvent} (${resolvedLines.length} jenis barang).`,
          });
        }

        return {
          ...prev,
          inventory: nextInventory,
          eventStocks: nextEventStocks,
          mutations: [...newMutations, ...prev.mutations],
        };
      });

      playTransferBellSound();

      return {
        success: true,
        message: `${resolvedLines.length} jenis produk (${totalQty} pcs) berhasil dialokasikan ke event ${event.namaEvent}.`,
        data: { count: resolvedLines.length, totalQty },
      };
    },
    [state.events, state.inventory]
  );

  const updateEventStockPrice = useCallback(
    (eventStockId: string, newPrice: number): ActionResult => {
      if (newPrice < 0) {
        return { success: false, message: 'Harga promo event tidak boleh negatif.' };
      }
      const target = state.eventStocks.find((es) => es.id === eventStockId);
      if (!target) {
        return { success: false, message: 'Stok event tidak ditemukan.' };
      }
      const event = state.events.find((e) => e.id === target.eventId);
      if (event?.status === 'Selesai') {
        return { success: false, message: 'Event sudah selesai dan harga terkunci.' };
      }

      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        eventStocks: prev.eventStocks.map((es) =>
          es.id === eventStockId ? { ...es, hargaJual: newPrice, updatedAt: nowIso } : es
        ),
      }));

      return {
        success: true,
        message: `Harga promo event untuk ${target.namaItem} berhasil diperbarui.`,
      };
    },
    [state.eventStocks, state.events]
  );

  const closeEventAndReturnStock = useCallback(
    (eventId: string): ActionResult<{ returnedQty: number }> => {
      const event = state.events.find((e) => e.id === eventId);
      if (!event) {
        return { success: false, message: 'Event tidak ditemukan.' };
      }
      if (event.status === 'Selesai') {
        return { success: false, message: 'Event ini sudah berstatus Selesai.' };
      }

      const nowIso = new Date().toISOString();
      let totalReturned = 0;

      setState((prev) => {
        let nextInventory = [...prev.inventory];
        const returnMutations: MutationLog[] = [];

        const nextEventStocks = prev.eventStocks.map((es) => {
          if (es.eventId !== eventId) return es;

          if (es.qty > 0) {
            totalReturned += es.qty;
            const invIdx = nextInventory.findIndex((i) => i.id === es.inventoryId);
            if (invIdx >= 0) {
              nextInventory[invIdx] = {
                ...nextInventory[invIdx],
                qty: nextInventory[invIdx].qty + es.qty,
                updatedAt: nowIso,
              };
            } else {
              nextInventory.unshift({
                id: es.inventoryId || generateId('INV'),
                kodeItem: es.kodeItem,
                namaItem: es.namaItem,
                varian: es.varian,
                size: es.size,
                qty: es.qty,
                hargaJual: es.hargaJual,
                minStok: prev.settings.lowStockThreshold,
                updatedAt: nowIso,
              });
            }

            returnMutations.push({
              id: generateId('MUT'),
              tanggal: nowIso,
              jenis: 'Pengembalian Sisa Event',
              dariLokasi: event.namaEvent,
              keLokasi: 'Gudang Ryani',
              kodeItem: es.kodeItem,
              namaItem: es.namaItem,
              varian: es.varian,
              size: es.size,
              qty: es.qty,
              keterangan: `Penutupan event "${event.namaEvent}" dan pengembalian sisa stok otomatis.`,
            });

            return {
              ...es,
              dikembalikan: es.dikembalikan + es.qty,
              qty: 0,
              updatedAt: nowIso,
            };
          }

          return es;
        });

        const nextEvents = prev.events.map((ev) =>
          ev.id === eventId
            ? { ...ev, status: 'Selesai' as const, closedAt: nowIso }
            : ev
        );

        return {
          ...prev,
          inventory: nextInventory,
          eventStocks: nextEventStocks,
          events: nextEvents,
          mutations: [...returnMutations, ...prev.mutations],
        };
      });

      return {
        success: true,
        message: `Event "${event.namaEvent}" selesai. Sebanyak ${totalReturned} pcs sisa stok telah dikembalikan ke Gudang Ryani.`,
        data: { returnedQty: totalReturned },
      };
    },
    [state.events]
  );

  const processSale = useCallback(
    (payload: ProcessSalePayload): ActionResult<SaleTransaction> => {
      const cashier = state.cashiers.find((c) => c.id === payload.kasirId);
      if (!cashier) {
        return { success: false, message: 'Silakan pilih nama kasir yang bertugas.' };
      }
      if (payload.items.length === 0) {
        return { success: false, message: 'Keranjang belanja masih kosong.' };
      }

      const txDateObj = payload.tanggal ? new Date(payload.tanggal) : new Date();
      if (Number.isNaN(txDateObj.getTime())) {
        return { success: false, message: 'Tanggal transaksi tidak valid.' };
      }
      const txDateIso = txDateObj.toISOString();

      if (payload.lokasiTipe === 'Event') {
        const activeEv = state.events.find((e) => e.id === payload.lokasiId);
        if (!activeEv || activeEv.status !== 'Aktif') {
          return { success: false, message: 'Event yang dipilih tidak aktif atau sudah selesai.' };
        }
      }

      const matchedPartner =
        payload.lokasiTipe === 'Mitra'
          ? state.partners.find((p) => p.id === payload.lokasiId || p.namaMitra === payload.lokasiId)
          : state.partners.find((p) => p.namaMitra === payload.lokasiTipe);

      const isPartnerSale = Boolean(matchedPartner);

      // Agregasi jumlah per stockItemId lebih dulu agar validasi akumulatif akurat (mencegah bug sisa stok)
      const aggregatedReqMap = new Map<string, number>();
      for (const reqItem of payload.items) {
        const cleanQty = Math.trunc(reqItem.qty);
        if (cleanQty <= 0 || !Number.isInteger(reqItem.qty)) {
          return { success: false, message: 'Jumlah item belanja harus berupa bilangan bulat > 0.' };
        }
        aggregatedReqMap.set(
          reqItem.stockItemId,
          (aggregatedReqMap.get(reqItem.stockItemId) || 0) + cleanQty
        );
      }

      const saleItems: SaleItem[] = [];
      let subtotal = 0;

      for (const [stockItemId, reqQty] of aggregatedReqMap.entries()) {
        if (payload.lokasiTipe === 'Gudang Ryani') {
          const stock = state.inventory.find((i) => i.id === stockItemId);
          if (!stock) {
            return { success: false, message: 'Item tidak ditemukan di Gudang Ryani.' };
          }
          const available = toSafeInt(stock.qty);
          if (available <= 0 || reqQty > available) {
            return {
              success: false,
              message:
                available <= 0
                  ? `Stok ${stock.namaItem} (${stock.size}) di Gudang Ryani sudah habis (0 pcs).`
                  : `Stok ${stock.namaItem} (${stock.size}) di Gudang Ryani hanya tersisa ${available} pcs.`,
            };
          }
          const lineSubtotal = stock.hargaJual * reqQty;
          subtotal += lineSubtotal;
          saleItems.push({
            stockItemId: stock.id,
            inventoryId: stock.id,
            kodeItem: stock.kodeItem,
            namaItem: stock.namaItem,
            varian: stock.varian,
            size: stock.size,
            qty: reqQty,
            qtyDiretur: 0,
            hargaSatuan: stock.hargaJual,
            subtotal: lineSubtotal,
          });
        } else if (isPartnerSale && matchedPartner) {
          const stock = state.partnerStocks.find(
            (ps) =>
              ps.id === stockItemId &&
              (ps.partnerId === matchedPartner.id || ps.mitra === matchedPartner.namaMitra)
          );
          if (!stock) {
            return {
              success: false,
              message: `Item tidak ditemukan di stok Mitra ${matchedPartner.namaMitra}.`,
            };
          }
          const available = toSafeInt(stock.qty);
          if (available <= 0 || reqQty > available) {
            return {
              success: false,
              message:
                available <= 0
                  ? `Stok ${stock.namaItem} (${stock.size}) di Mitra ${matchedPartner.namaMitra} sudah habis (0 pcs).`
                  : `Stok ${stock.namaItem} (${stock.size}) di Mitra ${matchedPartner.namaMitra} hanya tersisa ${available} pcs.`,
            };
          }
          const lineSubtotal = stock.hargaJual * reqQty;
          subtotal += lineSubtotal;
          saleItems.push({
            stockItemId: stock.id,
            inventoryId: stock.inventoryId,
            kodeItem: stock.kodeItem,
            namaItem: stock.namaItem,
            varian: stock.varian,
            size: stock.size,
            qty: reqQty,
            qtyDiretur: 0,
            hargaSatuan: stock.hargaJual,
            subtotal: lineSubtotal,
          });
        } else {
          const stock = state.eventStocks.find(
            (es) => es.id === stockItemId && es.eventId === payload.lokasiId
          );
          if (!stock) {
            return { success: false, message: 'Item tidak ditemukan di stok Event.' };
          }
          const available = toSafeInt(stock.qty);
          if (available <= 0 || reqQty > available) {
            return {
              success: false,
              message:
                available <= 0
                  ? `Stok ${stock.namaItem} (${stock.size}) di Event ini sudah habis (0 pcs).`
                  : `Stok ${stock.namaItem} (${stock.size}) di Event ini hanya tersisa ${available} pcs.`,
            };
          }
          const lineSubtotal = stock.hargaJual * reqQty;
          subtotal += lineSubtotal;
          saleItems.push({
            stockItemId: stock.id,
            inventoryId: stock.inventoryId,
            kodeItem: stock.kodeItem,
            namaItem: stock.namaItem,
            varian: stock.varian,
            size: stock.size,
            qty: reqQty,
            qtyDiretur: 0,
            hargaSatuan: stock.hargaJual,
            subtotal: lineSubtotal,
          });
        }
      }

      const safeDiskon = Math.max(0, Math.min(Math.round(payload.diskon || 0), subtotal));
      const totalBayar = subtotal - safeDiskon;

      if (payload.metodePembayaran === 'Tunai' && payload.uangDiterima < totalBayar) {
        return {
          success: false,
          message: 'Uang tunai yang diterima masih kurang dari Total Bayar.',
        };
      }

      const uangDiterima =
        payload.metodePembayaran === 'Tunai' ? payload.uangDiterima : totalBayar;
      const kembalian =
        payload.metodePembayaran === 'Tunai' ? uangDiterima - totalBayar : 0;

      const nowIso = new Date().toISOString();
      const noTransaksi = generateInvoiceNumber(state.transactions.length, 'INV-RYN', txDateObj);

      const newTransaction: SaleTransaction = {
        id: generateId('TRX'),
        noTransaksi,
        tanggal: txDateIso,
        jenisTransaksi: 'Penjualan',
        statusRetur: 'Normal',
        lokasiTipe: isPartnerSale ? 'Mitra' : payload.lokasiTipe,
        lokasiId: matchedPartner ? matchedPartner.id : payload.lokasiId,
        lokasiNama: matchedPartner ? `Mitra ${matchedPartner.namaMitra}` : payload.lokasiNama,
        kasirId: cashier.id,
        namaKasir: cashier.namaKasir,
        items: saleItems,
        subtotal,
        diskon: safeDiskon,
        totalBayar,
        metodePembayaran: payload.metodePembayaran,
        uangDiterima,
        kembalian,
        referensiPembayaran: payload.referensiPembayaran.trim(),
      };

      const saleMutations: MutationLog[] = saleItems.map((item) => ({
        id: generateId('MUT'),
        tanggal: txDateIso,
        jenis: 'Penjualan POS',
        dariLokasi: newTransaction.lokasiNama,
        keLokasi: `Pelanggan (${noTransaksi})`,
        kodeItem: item.kodeItem,
        namaItem: item.namaItem,
        varian: item.varian,
        size: item.size,
        qty: item.qty,
        keterangan: `Pembayaran ${payload.metodePembayaran} · Kasir: ${cashier.namaKasir}`,
      }));

      setState((prev) => ({
        ...prev,
        inventory:
          payload.lokasiTipe === 'Gudang Ryani'
            ? prev.inventory.map((i) =>
                aggregatedReqMap.has(i.id)
                  ? {
                      ...i,
                      qty: Math.max(0, toSafeInt(i.qty) - aggregatedReqMap.get(i.id)!),
                      updatedAt: nowIso,
                    }
                  : i
              )
            : prev.inventory,
        partnerStocks: isPartnerSale
          ? prev.partnerStocks.map((ps) =>
              aggregatedReqMap.has(ps.id)
                ? {
                    ...ps,
                    qty: Math.max(0, toSafeInt(ps.qty) - aggregatedReqMap.get(ps.id)!),
                    updatedAt: nowIso,
                  }
                : ps
            )
          : prev.partnerStocks,
        eventStocks:
          payload.lokasiTipe === 'Event'
            ? prev.eventStocks.map((es) => {
                const sold = aggregatedReqMap.get(es.id);
                return sold
                  ? {
                      ...es,
                      qty: Math.max(0, toSafeInt(es.qty) - sold),
                      terjual: toSafeInt(es.terjual) + sold,
                      updatedAt: nowIso,
                    }
                  : es;
              })
            : prev.eventStocks,
        transactions: [newTransaction, ...prev.transactions].sort(
          (a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime()
        ),
        mutations: [...saleMutations, ...prev.mutations].sort(
          (a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime()
        ),
      }));

      playPosCashRegisterSound();

      return {
        success: true,
        message: `Transaksi ${noTransaksi} berhasil disimpan.`,
        data: newTransaction,
      };
    },
    [
      state.cashiers,
      state.events,
      state.inventory,
      state.partners,
      state.partnerStocks,
      state.eventStocks,
      state.transactions.length,
    ]
  );

  // Retur Penjualan / Retur Transaksi (masuk ke bagian transaksi mitra / kanal transaksi asal)
  const processSaleReturn = useCallback(
    (payload: ProcessSaleReturnPayload): ActionResult<SaleTransaction> => {
      const origTx = state.transactions.find((t) => t.id === payload.originalTransactionId);
      if (!origTx) {
        return { success: false, message: 'Transaksi asal tidak ditemukan.' };
      }
      if (origTx.jenisTransaksi === 'Retur Penjualan') {
        return { success: false, message: 'Transaksi retur tidak dapat diretur kembali.' };
      }

      const validReturns = payload.itemsToReturn.filter((i) => i.qty > 0);
      if (validReturns.length === 0) {
        return { success: false, message: 'Pilih minimal 1 item dan jumlah yang ingin diretur.' };
      }

      const returnMap = new Map<string, number>();
      const returnedSaleItems: SaleItem[] = [];
      let returnSubtotal = 0;

      for (const req of validReturns) {
        if (!Number.isInteger(req.qty) || req.qty <= 0) {
          return { success: false, message: 'Jumlah retur item harus berupa bilangan bulat > 0.' };
        }
        const origItem = origTx.items.find((i) => i.stockItemId === req.stockItemId);
        if (!origItem) {
          return { success: false, message: 'Item yang dipilih tidak ada pada transaksi asal.' };
        }
        const alreadyReturned = origItem.qtyDiretur || 0;
        const maxReturnable = origItem.qty - alreadyReturned;
        if (req.qty > maxReturnable) {
          return {
            success: false,
            message: `Jumlah retur ${origItem.namaItem} melebihi sisa yang dapat diretur (maks. ${maxReturnable} pcs).`,
          };
        }

        const lineSubtotal = origItem.hargaSatuan * req.qty;
        returnSubtotal += lineSubtotal;
        returnMap.set(origItem.stockItemId, (returnMap.get(origItem.stockItemId) || 0) + req.qty);
        returnedSaleItems.push({
          stockItemId: origItem.stockItemId,
          inventoryId: origItem.inventoryId,
          kodeItem: origItem.kodeItem,
          namaItem: origItem.namaItem,
          varian: origItem.varian,
          size: origItem.size,
          qty: req.qty,
          hargaSatuan: origItem.hargaSatuan,
          subtotal: -lineSubtotal,
        });
      }

      const propDiskon =
        origTx.subtotal > 0 && origTx.diskon > 0
          ? Math.round((returnSubtotal / origTx.subtotal) * origTx.diskon)
          : 0;
      const netRefund = Math.max(0, returnSubtotal - propDiskon);

      const cashier = payload.kasirId
        ? state.cashiers.find((c) => c.id === payload.kasirId)
        : state.cashiers.find((c) => c.id === origTx.kasirId);

      const nowIso = new Date().toISOString();
      const noRetur = generateInvoiceNumber(state.transactions.length, 'RTR-RYN');
      const metode = payload.metodePembayaran || origTx.metodePembayaran;

      // Determine location kind
      const matchedPartner = state.partners.find(
        (p) =>
          p.id === origTx.lokasiId ||
          p.namaMitra === origTx.lokasiId ||
          p.namaMitra === origTx.lokasiTipe
      );
      const isPartnerTx = origTx.lokasiTipe === 'Mitra' || Boolean(matchedPartner);
      const isEventTx = origTx.lokasiTipe === 'Event';
      const targetEvent = isEventTx
        ? state.events.find((e) => e.id === origTx.lokasiId)
        : undefined;
      const canReturnToEvent = isEventTx && targetEvent?.status === 'Aktif';

      const returnTransaction: SaleTransaction = {
        id: generateId('RTR'),
        noTransaksi: noRetur,
        tanggal: nowIso,
        jenisTransaksi: 'Retur Penjualan',
        referensiTransaksiAsal: origTx.noTransaksi,
        alasanRetur: payload.alasanRetur.trim() || 'Retur penjualan pelanggan',
        statusRetur: 'Normal',
        lokasiTipe: isPartnerTx ? 'Mitra' : origTx.lokasiTipe,
        lokasiId: matchedPartner ? matchedPartner.id : origTx.lokasiId,
        lokasiNama: matchedPartner ? `Mitra ${matchedPartner.namaMitra}` : origTx.lokasiNama,
        kasirId: cashier?.id || origTx.kasirId,
        namaKasir: cashier?.namaKasir || origTx.namaKasir,
        items: returnedSaleItems,
        subtotal: -returnSubtotal,
        diskon: -propDiskon,
        totalBayar: -netRefund,
        metodePembayaran: metode,
        uangDiterima: -netRefund,
        kembalian: 0,
        referensiPembayaran: `Retur dari ${origTx.noTransaksi}`,
      };

      const returnMutations: MutationLog[] = returnedSaleItems.map((item) => {
        const destLabel =
          isEventTx && !canReturnToEvent
            ? 'Gudang Ryani (Event Selesai)'
            : returnTransaction.lokasiNama;
        return {
          id: generateId('MUT'),
          tanggal: nowIso,
          jenis: 'Retur Penjualan',
          dariLokasi: `Pelanggan (${origTx.noTransaksi})`,
          keLokasi: destLabel,
          kodeItem: item.kodeItem,
          namaItem: item.namaItem,
          varian: item.varian,
          size: item.size,
          qty: item.qty,
          keterangan: `${noRetur} · ${returnTransaction.alasanRetur}`,
        };
      });

      setState((prev) => {
        // Update original tx return tracking
        const nextTransactions = prev.transactions.map((tx) => {
          if (tx.id !== origTx.id) return tx;
          const updatedItems = tx.items.map((it) => {
            const retQty = returnMap.get(it.stockItemId) || 0;
            return retQty > 0 ? { ...it, qtyDiretur: (it.qtyDiretur || 0) + retQty } : it;
          });
          const allReturned = updatedItems.every((it) => (it.qtyDiretur || 0) >= it.qty);
          return {
            ...tx,
            items: updatedItems,
            statusRetur: allReturned ? ('Diretur Penuh' as const) : ('Retur Sebagian' as const),
          };
        });

        let nextInventory = [...prev.inventory];
        let nextPartnerStocks = [...prev.partnerStocks];
        let nextEventStocks = [...prev.eventStocks];

        if (isPartnerTx) {
          for (const retItem of returnedSaleItems) {
            const idx = nextPartnerStocks.findIndex(
              (ps) =>
                ps.id === retItem.stockItemId ||
                ((ps.partnerId === matchedPartner?.id ||
                  ps.mitra === matchedPartner?.namaMitra) &&
                  ps.inventoryId === retItem.inventoryId)
            );
            if (idx >= 0) {
              nextPartnerStocks[idx] = {
                ...nextPartnerStocks[idx],
                qty: nextPartnerStocks[idx].qty + retItem.qty,
                updatedAt: nowIso,
              };
            } else {
              nextPartnerStocks.unshift({
                id: retItem.stockItemId || generateId('PTR'),
                partnerId: matchedPartner?.id,
                mitra: matchedPartner?.namaMitra || origTx.lokasiNama.replace(/^Mitra\s+/i, ''),
                inventoryId: retItem.inventoryId,
                kodeItem: retItem.kodeItem,
                namaItem: retItem.namaItem,
                varian: retItem.varian,
                size: retItem.size,
                qty: retItem.qty,
                hargaJual: retItem.hargaSatuan,
                updatedAt: nowIso,
              });
            }
          }
        } else if (canReturnToEvent) {
          for (const retItem of returnedSaleItems) {
            nextEventStocks = nextEventStocks.map((es) =>
              es.id === retItem.stockItemId
                ? {
                    ...es,
                    qty: es.qty + retItem.qty,
                    terjual: Math.max(0, es.terjual - retItem.qty),
                    updatedAt: nowIso,
                  }
                : es
            );
          }
        } else {
          // Gudang Ryani or closed Event fallback to Gudang Ryani
          for (const retItem of returnedSaleItems) {
            const idx = nextInventory.findIndex(
              (i) => i.id === retItem.inventoryId || i.id === retItem.stockItemId
            );
            if (idx >= 0) {
              nextInventory[idx] = {
                ...nextInventory[idx],
                qty: nextInventory[idx].qty + retItem.qty,
                updatedAt: nowIso,
              };
            } else {
              nextInventory.unshift({
                id: retItem.inventoryId || generateId('INV'),
                kodeItem: retItem.kodeItem,
                namaItem: retItem.namaItem,
                varian: retItem.varian,
                size: retItem.size,
                qty: retItem.qty,
                hargaJual: retItem.hargaSatuan,
                minStok: prev.settings.lowStockThreshold,
                updatedAt: nowIso,
              });
            }
          }
        }

        return {
          ...prev,
          inventory: nextInventory,
          partnerStocks: nextPartnerStocks,
          eventStocks: nextEventStocks,
          transactions: [returnTransaction, ...nextTransactions],
          mutations: [...returnMutations, ...prev.mutations],
        };
      });

      playConfirmSyncSound();

      return {
        success: true,
        message: `Retur penjualan ${noRetur} berhasil dicatat ke ${returnTransaction.lokasiNama} & stok dikembalikan.`,
        data: returnTransaction,
      };
    },
    [state.transactions, state.cashiers, state.partners, state.events]
  );

  // Edit Transaksi Penjualan Secara Lengkap + Penyesuaian Stok Otomatis
  const editSaleTransaction = useCallback(
    (payload: EditSaleTransactionPayload): ActionResult<SaleTransaction> => {
      const origTx = state.transactions.find((t) => t.id === payload.transactionId);
      if (!origTx) {
        return { success: false, message: 'Transaksi yang akan diedit tidak ditemukan.' };
      }
      if (origTx.jenisTransaksi === 'Retur Penjualan') {
        return {
          success: false,
          message: 'Transaksi retur tidak mendukung edit item. Gunakan edit tanggal jika perlu.',
        };
      }

      const parsedDate = new Date(payload.tanggal);
      if (Number.isNaN(parsedDate.getTime())) {
        return { success: false, message: 'Format tanggal dan jam transaksi tidak valid.' };
      }
      const nextDateIso = parsedDate.toISOString();

      const cashier = state.cashiers.find((c) => c.id === payload.kasirId);
      if (!cashier) {
        return { success: false, message: 'Silakan pilih kasir yang valid.' };
      }

      if (!payload.items || payload.items.length === 0) {
        return { success: false, message: 'Transaksi wajib memiliki minimal 1 item produk.' };
      }

      const newQtyMap = new Map<string, number>();
      for (const req of payload.items) {
        const cleanQty = Math.trunc(req.qty);
        if (!Number.isInteger(req.qty) || cleanQty <= 0) {
          return {
            success: false,
            message: 'Jumlah (Qty) setiap item transaksi harus berupa bilangan bulat > 0.',
          };
        }
        newQtyMap.set(req.stockItemId, (newQtyMap.get(req.stockItemId) || 0) + cleanQty);
      }

      const origItemMap = new Map<string, SaleItem>();
      const origQtyMap = new Map<string, number>();
      for (const it of origTx.items) {
        origItemMap.set(it.stockItemId, it);
        origQtyMap.set(it.stockItemId, (origQtyMap.get(it.stockItemId) || 0) + toSafeInt(it.qty));
      }

      for (const [stockItemId, origItem] of origItemMap.entries()) {
        const returned = toSafeInt(origItem.qtyDiretur);
        const nextQty = newQtyMap.get(stockItemId) || 0;
        if (returned > 0 && nextQty < returned) {
          return {
            success: false,
            message: `Item "${origItem.namaItem}" sudah diretur ${returned} pcs, sehingga jumlahnya tidak boleh kurang dari ${returned} pcs.`,
          };
        }
      }

      const matchedPartner = state.partners.find(
        (p) =>
          p.id === origTx.lokasiId ||
          p.namaMitra === origTx.lokasiId ||
          p.namaMitra === origTx.lokasiTipe
      );
      const isPartnerTx = origTx.lokasiTipe === 'Mitra' || Boolean(matchedPartner);
      const isEventTx = origTx.lokasiTipe === 'Event';
      const targetEvent = isEventTx
        ? state.events.find((e) => e.id === origTx.lokasiId)
        : undefined;

      const allStockIds = new Set<string>([...origQtyMap.keys(), ...newQtyMap.keys()]);
      const deltaMap = new Map<string, number>();

      for (const sid of allStockIds) {
        const oldQ = origQtyMap.get(sid) || 0;
        const newQ = newQtyMap.get(sid) || 0;
        const delta = newQ - oldQ;
        deltaMap.set(sid, delta);

        if (isEventTx && targetEvent?.status === 'Selesai' && delta !== 0) {
          return {
            success: false,
            message: `Event "${targetEvent.namaEvent}" sudah berstatus Selesai. Perubahan item atau jumlah stok tidak diperbolehkan.`,
          };
        }

        if (delta > 0) {
          if (isPartnerTx) {
            const pStock = state.partnerStocks.find(
              (ps) =>
                ps.id === sid ||
                ((matchedPartner
                  ? ps.partnerId === matchedPartner.id || ps.mitra === matchedPartner.namaMitra
                  : false) &&
                  ps.inventoryId === sid)
            );
            const avail = pStock ? toSafeInt(pStock.qty) : 0;
            if (!pStock || avail < delta) {
              return {
                success: false,
                message: !pStock
                  ? 'Item tambahan tidak ditemukan di stok Mitra terkait.'
                  : `Stok "${pStock.namaItem}" (${pStock.size}) di ${origTx.lokasiNama} hanya tersisa ${avail} pcs (butuh tambahan ${delta} pcs).`,
              };
            }
          } else if (isEventTx) {
            const eStock = state.eventStocks.find(
              (es) => es.id === sid && es.eventId === origTx.lokasiId
            );
            const avail = eStock ? toSafeInt(eStock.qty) : 0;
            if (!eStock || avail < delta) {
              return {
                success: false,
                message: !eStock
                  ? 'Item tambahan tidak ditemukan di stok Event terkait.'
                  : `Stok "${eStock.namaItem}" (${eStock.size}) di ${origTx.lokasiNama} hanya tersisa ${avail} pcs (butuh tambahan ${delta} pcs).`,
              };
            }
          } else {
            const wStock = state.inventory.find((i) => i.id === sid);
            const avail = wStock ? toSafeInt(wStock.qty) : 0;
            if (!wStock || avail < delta) {
              return {
                success: false,
                message: !wStock
                  ? 'Item tambahan tidak ditemukan di Gudang Ryani.'
                  : `Stok "${wStock.namaItem}" (${wStock.size}) di Gudang Ryani hanya tersisa ${avail} pcs (butuh tambahan ${delta} pcs).`,
              };
            }
          }
        }
      }

      const updatedSaleItems: SaleItem[] = [];
      let subtotal = 0;

      for (const [sid, newQ] of newQtyMap.entries()) {
        const origItem = origItemMap.get(sid);
        if (origItem) {
          const lineSub = origItem.hargaSatuan * newQ;
          subtotal += lineSub;
          updatedSaleItems.push({
            ...origItem,
            qty: newQ,
            subtotal: lineSub,
          });
        } else if (isPartnerTx) {
          const pStock = state.partnerStocks.find((ps) => ps.id === sid);
          if (!pStock) {
            return { success: false, message: 'Produk tambahan di stok Mitra tidak ditemukan.' };
          }
          const lineSub = pStock.hargaJual * newQ;
          subtotal += lineSub;
          updatedSaleItems.push({
            stockItemId: pStock.id,
            inventoryId: pStock.inventoryId,
            kodeItem: pStock.kodeItem,
            namaItem: pStock.namaItem,
            varian: pStock.varian,
            size: pStock.size,
            qty: newQ,
            qtyDiretur: 0,
            hargaSatuan: pStock.hargaJual,
            subtotal: lineSub,
          });
        } else if (isEventTx) {
          const eStock = state.eventStocks.find(
            (es) => es.id === sid && es.eventId === origTx.lokasiId
          );
          if (!eStock) {
            return { success: false, message: 'Produk tambahan di stok Event tidak ditemukan.' };
          }
          const lineSub = eStock.hargaJual * newQ;
          subtotal += lineSub;
          updatedSaleItems.push({
            stockItemId: eStock.id,
            inventoryId: eStock.inventoryId,
            kodeItem: eStock.kodeItem,
            namaItem: eStock.namaItem,
            varian: eStock.varian,
            size: eStock.size,
            qty: newQ,
            qtyDiretur: 0,
            hargaSatuan: eStock.hargaJual,
            subtotal: lineSub,
          });
        } else {
          const wStock = state.inventory.find((i) => i.id === sid);
          if (!wStock) {
            return { success: false, message: 'Produk tambahan di Gudang Ryani tidak ditemukan.' };
          }
          const lineSub = wStock.hargaJual * newQ;
          subtotal += lineSub;
          updatedSaleItems.push({
            stockItemId: wStock.id,
            inventoryId: wStock.id,
            kodeItem: wStock.kodeItem,
            namaItem: wStock.namaItem,
            varian: wStock.varian,
            size: wStock.size,
            qty: newQ,
            qtyDiretur: 0,
            hargaSatuan: wStock.hargaJual,
            subtotal: lineSub,
          });
        }
      }

      const safeDiskon = Math.max(0, Math.min(Math.round(payload.diskon || 0), subtotal));
      const totalBayar = subtotal - safeDiskon;
      const uangDiterima =
        payload.metodePembayaran === 'Tunai'
          ? Math.max(totalBayar, Math.round(payload.uangDiterima ?? totalBayar))
          : totalBayar;
      const kembalian =
        payload.metodePembayaran === 'Tunai' ? Math.max(0, uangDiterima - totalBayar) : 0;

      const hasAnyReturned = updatedSaleItems.some((it) => toSafeInt(it.qtyDiretur) > 0);
      const allReturned =
        hasAnyReturned &&
        updatedSaleItems.every((it) => toSafeInt(it.qtyDiretur) >= it.qty);

      const updatedTx: SaleTransaction = {
        ...origTx,
        tanggal: nextDateIso,
        kasirId: cashier.id,
        namaKasir: cashier.namaKasir,
        metodePembayaran: payload.metodePembayaran,
        referensiPembayaran: payload.referensiPembayaran.trim(),
        items: updatedSaleItems,
        subtotal,
        diskon: safeDiskon,
        totalBayar,
        uangDiterima,
        kembalian,
        statusRetur: allReturned
          ? 'Diretur Penuh'
          : hasAnyReturned
          ? 'Retur Sebagian'
          : 'Normal',
      };

      const nowIso = new Date().toISOString();
      const editMutations: MutationLog[] = [];

      for (const [sid, delta] of deltaMap.entries()) {
        if (delta === 0) continue;
        const oldQ = origQtyMap.get(sid) || 0;
        const newQ = newQtyMap.get(sid) || 0;
        const refItem =
          updatedSaleItems.find((i) => i.stockItemId === sid) || origItemMap.get(sid);
        if (!refItem) continue;

        if (delta > 0) {
          editMutations.push({
            id: generateId('MUT'),
            tanggal: nowIso,
            jenis: 'Edit Transaksi POS',
            dariLokasi: origTx.lokasiNama,
            keLokasi: `Pelanggan (${origTx.noTransaksi})`,
            kodeItem: refItem.kodeItem,
            namaItem: refItem.namaItem,
            varian: refItem.varian,
            size: refItem.size,
            qty: delta,
            keterangan: `Edit transaksi ${origTx.noTransaksi}: penambahan jual ${delta} pcs (${oldQ} → ${newQ} pcs).`,
          });
        } else {
          editMutations.push({
            id: generateId('MUT'),
            tanggal: nowIso,
            jenis: 'Edit Transaksi POS',
            dariLokasi: `Pelanggan (${origTx.noTransaksi})`,
            keLokasi: origTx.lokasiNama,
            kodeItem: refItem.kodeItem,
            namaItem: refItem.namaItem,
            varian: refItem.varian,
            size: refItem.size,
            qty: Math.abs(delta),
            keterangan: `Edit transaksi ${origTx.noTransaksi}: pengembalian stok ${Math.abs(delta)} pcs (${oldQ} → ${newQ} pcs).`,
          });
        }
      }

      setState((prev) => {
        let nextInventory = [...prev.inventory];
        let nextPartnerStocks = [...prev.partnerStocks];
        let nextEventStocks = [...prev.eventStocks];

        for (const [sid, delta] of deltaMap.entries()) {
          if (delta === 0) continue;
          const origItem = origItemMap.get(sid);

          if (isPartnerTx) {
            const idx = nextPartnerStocks.findIndex(
              (ps) =>
                ps.id === sid ||
                ((matchedPartner
                  ? ps.partnerId === matchedPartner.id || ps.mitra === matchedPartner.namaMitra
                  : false) &&
                  origItem &&
                  ps.inventoryId === origItem.inventoryId)
            );
            if (idx >= 0) {
              nextPartnerStocks[idx] = {
                ...nextPartnerStocks[idx],
                qty: Math.max(0, toSafeInt(nextPartnerStocks[idx].qty) - delta),
                updatedAt: nowIso,
              };
            } else if (delta < 0 && origItem) {
              nextPartnerStocks.unshift({
                id: origItem.stockItemId || generateId('PTR'),
                partnerId: matchedPartner?.id,
                mitra: matchedPartner?.namaMitra || origTx.lokasiNama.replace(/^Mitra\s+/i, ''),
                inventoryId: origItem.inventoryId,
                kodeItem: origItem.kodeItem,
                namaItem: origItem.namaItem,
                varian: origItem.varian,
                size: origItem.size,
                qty: Math.abs(delta),
                hargaJual: origItem.hargaSatuan,
                updatedAt: nowIso,
              });
            }
          } else if (isEventTx) {
            nextEventStocks = nextEventStocks.map((es) =>
              es.id === sid && es.eventId === origTx.lokasiId
                ? {
                    ...es,
                    qty: Math.max(0, toSafeInt(es.qty) - delta),
                    terjual: Math.max(0, toSafeInt(es.terjual) + delta),
                    updatedAt: nowIso,
                  }
                : es
            );
          } else {
            const idx = nextInventory.findIndex(
              (i) => i.id === sid || (origItem && i.id === origItem.inventoryId)
            );
            if (idx >= 0) {
              nextInventory[idx] = {
                ...nextInventory[idx],
                qty: Math.max(0, toSafeInt(nextInventory[idx].qty) - delta),
                updatedAt: nowIso,
              };
            } else if (delta < 0 && origItem) {
              nextInventory.unshift({
                id: origItem.inventoryId || generateId('INV'),
                kodeItem: origItem.kodeItem,
                namaItem: origItem.namaItem,
                varian: origItem.varian,
                size: origItem.size,
                qty: Math.abs(delta),
                hargaJual: origItem.hargaSatuan,
                minStok: prev.settings.lowStockThreshold,
                updatedAt: nowIso,
              });
            }
          }
        }

        return {
          ...prev,
          inventory: nextInventory,
          partnerStocks: nextPartnerStocks,
          eventStocks: nextEventStocks,
          transactions: prev.transactions
            .map((t) => (t.id === updatedTx.id ? updatedTx : t))
            .sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime()),
          mutations: [...editMutations, ...prev.mutations].sort(
            (a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime()
          ),
        };
      });

      playConfirmSyncSound();

      return {
        success: true,
        message: `Transaksi ${updatedTx.noTransaksi} berhasil diperbarui dan stok ${origTx.lokasiNama} telah disesuaikan otomatis.`,
        data: updatedTx,
      };
    },
    [
      state.transactions,
      state.cashiers,
      state.partners,
      state.events,
      state.inventory,
      state.partnerStocks,
      state.eventStocks,
    ]
  );

  // Edit Tanggal Transaksi Penjualan
  const updateTransactionDate = useCallback(
    async (transactionId: string, newIsoDate: string): Promise<ActionResult> => {
      const target = state.transactions.find((t) => t.id === transactionId);
      if (!target) {
        return { success: false, message: 'Transaksi tidak ditemukan.' };
      }

      const parsed = new Date(newIsoDate);
      if (Number.isNaN(parsed.getTime())) {
        return { success: false, message: 'Format tanggal dan waktu tidak valid.' };
      }

      const normalizedIso = parsed.toISOString();

      setState((prev) => ({
        ...prev,
        transactions: prev.transactions
          .map((t) => (t.id === transactionId ? { ...t, tanggal: normalizedIso } : t))
          .sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime()),
      }));

      if (state.settings.useGoogleSheets && state.settings.gasWebAppUrl.trim()) {
        const res = await updateTransactionDateInGoogleSheets(
          state.settings.gasWebAppUrl,
          transactionId,
          normalizedIso
        );
        if (!res.success) {
          return {
            success: true,
            message: `Tanggal diperbarui secara lokal. Sinkronisasi langsung Google Sheets tertunda (${res.message}).`,
          };
        }
      }

      playConfirmSyncSound();

      return {
        success: true,
        message: `Tanggal transaksi ${target.noTransaksi} berhasil diperbarui.`,
      };
    },
    [state.transactions, state.settings.useGoogleSheets, state.settings.gasWebAppUrl]
  );

  const addCashier = useCallback(
    (params: { kodeKasir: string; namaKasir: string; aktif: boolean }): ActionResult => {
      const kode = params.kodeKasir.trim().toUpperCase();
      const nama = params.namaKasir.trim();
      if (!kode || !nama) {
        return { success: false, message: 'ID Kasir dan Nama Kasir wajib diisi.' };
      }
      if (state.cashiers.some((c) => c.kodeKasir.toUpperCase() === kode)) {
        return { success: false, message: `ID Kasir ${kode} sudah digunakan.` };
      }

      const newCashier: Cashier = {
        id: generateId('KSR'),
        kodeKasir: kode,
        namaKasir: nama,
        aktif: params.aktif,
      };

      setState((prev) => ({
        ...prev,
        cashiers: [newCashier, ...prev.cashiers],
      }));

      return { success: true, message: `Kasir "${nama}" berhasil ditambahkan.` };
    },
    [state.cashiers]
  );

  const updateCashier = useCallback(
    (id: string, updates: Partial<Omit<Cashier, 'id'>>): ActionResult => {
      const target = state.cashiers.find((c) => c.id === id);
      if (!target) {
        return { success: false, message: 'Data kasir tidak ditemukan.' };
      }

      const nextKode = updates.kodeKasir ? updates.kodeKasir.trim().toUpperCase() : target.kodeKasir;
      if (state.cashiers.some((c) => c.id !== id && c.kodeKasir.toUpperCase() === nextKode)) {
        return { success: false, message: `ID Kasir ${nextKode} sudah digunakan.` };
      }

      setState((prev) => ({
        ...prev,
        cashiers: prev.cashiers.map((c) =>
          c.id === id
            ? {
                ...c,
                ...updates,
                kodeKasir: nextKode,
                namaKasir: updates.namaKasir ? updates.namaKasir.trim() : c.namaKasir,
              }
            : c
        ),
      }));

      return { success: true, message: `Data kasir berhasil diperbarui.` };
    },
    [state.cashiers]
  );

  const deleteCashier = useCallback(
    (id: string): ActionResult => {
      const target = state.cashiers.find((c) => c.id === id);
      if (!target) {
        return { success: false, message: 'Data kasir tidak ditemukan.' };
      }

      setState((prev) => ({
        ...prev,
        cashiers: prev.cashiers.filter((c) => c.id !== id),
      }));

      return { success: true, message: `Kasir "${target.namaKasir}" telah dihapus.` };
    },
    [state.cashiers]
  );

  const updateSettings = useCallback((updates: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...updates,
      },
    }));
  }, []);

  const testSheetsConnection = useCallback(
    async (urlOverride?: string, actionPassword?: string): Promise<ActionResult> => {
      const provided = (actionPassword ?? '').trim();
      if (!provided || provided !== state.settings.actionPasswords.test) {
        playErrorAlertSound();
        return {
          success: false,
          message: 'Kata sandi Uji Koneksi salah atau kosong. Pengujian dibatalkan tanpa mengubah data.',
        };
      }

      const targetUrl = (urlOverride ?? state.settings.gasWebAppUrl).trim();
      setIsSyncing(true);
      const res = await testGoogleSheetsConnection(targetUrl, provided);
      setIsSyncing(false);

      if (res.success) {
        if (urlOverride && urlOverride.trim() !== state.settings.gasWebAppUrl) {
          setState((prev) => ({
            ...prev,
            settings: { ...prev.settings, gasWebAppUrl: targetUrl },
          }));
        }
        playConfirmSyncSound();
        return { success: true, message: res.message };
      }
      playErrorAlertSound();
      return { success: false, message: res.message };
    },
    [state.settings.gasWebAppUrl, state.settings.actionPasswords.test]
  );

  const pullFromSheets = useCallback(
    async (urlOverride?: string, actionPassword?: string): Promise<ActionResult> => {
      const provided = (actionPassword ?? '').trim();
      if (!provided || provided !== state.settings.actionPasswords.pull) {
        playErrorAlertSound();
        return {
          success: false,
          message:
            'Kata sandi Tarik Data dari Sheet salah atau kosong. Data lokal maupun Google Sheets tetap utuh.',
        };
      }

      const targetUrl = (urlOverride ?? state.settings.gasWebAppUrl).trim();
      setIsSyncing(true);
      const res = await pullAllFromGoogleSheets(targetUrl, provided);
      setIsSyncing(false);

      if (!res.success || !res.data) {
        playErrorAlertSound();
        return { success: false, message: res.message };
      }

      const remote = res.data;
      skipDirtyMarkRef.current = true;
      setHasUnsyncedChanges(false);
      setState((prev) => ({
        ...prev,
        inventory: Array.isArray(remote.inventory)
          ? remote.inventory.map((i) => ({
              ...i,
              qty: toSafeInt(i.qty),
              hargaJual: toSafeInt(i.hargaJual),
              minStok: toSafeInt(i.minStok, 5),
            }))
          : prev.inventory,
        partners:
          Array.isArray(remote.partners) && remote.partners.length > 0
            ? remote.partners
            : prev.partners,
        partnerStocks: Array.isArray(remote.partnerStocks)
          ? remote.partnerStocks.map((ps) => ({
              ...ps,
              qty: toSafeInt(ps.qty),
              hargaJual: toSafeInt(ps.hargaJual),
            }))
          : prev.partnerStocks,
        events: Array.isArray(remote.events) ? remote.events : prev.events,
        eventStocks: Array.isArray(remote.eventStocks)
          ? remote.eventStocks.map((es) => ({
              ...es,
              stokAwal: toSafeInt(es.stokAwal),
              qty: toSafeInt(es.qty),
              terjual: toSafeInt(es.terjual),
              dikembalikan: toSafeInt(es.dikembalikan),
              hargaJual: toSafeInt(es.hargaJual),
            }))
          : prev.eventStocks,
        transactions: Array.isArray(remote.transactions)
          ? normalizeTransactions(remote.transactions)
          : prev.transactions,
        mutations: Array.isArray(remote.mutations) ? remote.mutations : prev.mutations,
        cashiers:
          Array.isArray(remote.cashiers) && remote.cashiers.length > 0
            ? remote.cashiers
            : prev.cashiers,
        settings: {
          ...prev.settings,
          ...(remote.settings || {}),
          gasWebAppUrl: targetUrl,
          actionPasswords: prev.settings.actionPasswords,
          lastSyncedAt: new Date().toISOString(),
        },
      }));

      playConfirmSyncSound();

      return {
        success: true,
        message: 'Seluruh data berhasil ditarik dan disinkronkan dari Google Sheets.',
      };
    },
    [state.settings.gasWebAppUrl, state.settings.actionPasswords.pull]
  );

  const pushToSheets = useCallback(
    async (urlOverride?: string, actionPassword?: string): Promise<ActionResult> => {
      const provided = (actionPassword ?? '').trim();
      if (!provided || provided !== state.settings.actionPasswords.push) {
        playErrorAlertSound();
        return {
          success: false,
          message:
            'Kata sandi Kirim Data ke Sheet salah atau kosong. Pengiriman dibatalkan dan data tidak berubah.',
        };
      }

      const targetUrl = (urlOverride ?? state.settings.gasWebAppUrl).trim();
      setIsSyncing(true);
      const res = await pushAllToGoogleSheets(targetUrl, state, provided);
      setIsSyncing(false);

      if (res.success) {
        skipDirtyMarkRef.current = true;
        setHasUnsyncedChanges(false);
        setState((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            gasWebAppUrl: targetUrl,
            lastSyncedAt: new Date().toISOString(),
          },
        }));
        playConfirmSyncSound();
      } else {
        playErrorAlertSound();
      }

      return {
        success: res.success,
        message: res.message,
      };
    },
    [state]
  );

  const resetDemoData = useCallback(
    (actionPassword?: string): ActionResult => {
      const provided = (actionPassword ?? '').trim();
      if (!provided || provided !== state.settings.actionPasswords.resetDemo) {
        playErrorAlertSound();
        return {
          success: false,
          message:
            'Kata sandi Pulihkan Data Demo salah atau kosong. Data aktif tetap utuh dan tidak diubah.',
        };
      }

      skipDirtyMarkRef.current = true;
      setHasUnsyncedChanges(false);
      setState((prev) => ({
        ...INITIAL_SEED_DATA,
        settings: {
          ...INITIAL_SEED_DATA.settings,
          gasWebAppUrl: prev.settings.gasWebAppUrl || DEFAULT_GAS_WEB_APP_URL,
          useGoogleSheets: false,
          soundEnabled: prev.settings.soundEnabled ?? true,
          soundVolume: prev.settings.soundVolume ?? 0.6,
          backgroundStyle: prev.settings.backgroundStyle ?? 'botanical',
          backgroundOpacity: prev.settings.backgroundOpacity ?? 0.18,
          showLogoOnReceipt: prev.settings.showLogoOnReceipt ?? true,
          showLogoOnReport: prev.settings.showLogoOnReport ?? true,
          showWatermarkOnReceipt: prev.settings.showWatermarkOnReceipt ?? true,
          showWatermarkOnReport: prev.settings.showWatermarkOnReport ?? true,
          printWatermarkOpacity: prev.settings.printWatermarkOpacity ?? 0.08,
          actionPasswords: prev.settings.actionPasswords,
        },
      }));

      playConfirmSyncSound();

      return {
        success: true,
        message:
          'Seluruh data lokal berhasil dipulihkan ke data demo awal. Sinkronisasi otomatis dijeda agar Google Sheets tidak tertimpa.',
      };
    },
    [state.settings.actionPasswords.resetDemo]
  );

  return (
    <StoreContext.Provider
      value={{
        state,
        toasts,
        isSyncing,
        hasUnsyncedChanges,
        addToast,
        dismissToast,
        addInventoryItem,
        updateInventoryItem,
        deleteInventoryItem,
        bulkUpdatePrices,
        addPartner,
        updatePartner,
        sendStockToPartner,
        sendBulkStockToPartner,
        returnStockFromPartner,
        updatePartnerStockPrice,
        createEvent,
        allocateStockToEvent,
        allocateBulkStockToEvent,
        updateEventStockPrice,
        closeEventAndReturnStock,
        processSale,
        processSaleReturn,
        editSaleTransaction,
        updateTransactionDate,
        addCashier,
        updateCashier,
        deleteCashier,
        updateSettings,
        testSheetsConnection,
        pullFromSheets,
        pushToSheets,
        resetDemoData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore harus digunakan di dalam StoreProvider');
  }
  return ctx;
}
