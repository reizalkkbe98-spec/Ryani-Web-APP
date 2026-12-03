export type PartnerName = string;

export type EventStatus = 'Aktif' | 'Selesai';

export type PaymentMethod = 'Tunai' | 'Transfer Bank' | 'QRIS' | 'Kartu Debit/Kredit';

export type SaleLocationType = string;

export type TransactionKind = 'Penjualan' | 'Retur Penjualan';

export type TransactionReturnStatus = 'Normal' | 'Retur Sebagian' | 'Diretur Penuh';

export type PrintWidth = 'thermal-58' | 'thermal-80';

export type NavigationTab =
  | 'dashboard'
  | 'pos'
  | 'transactions'
  | 'inventory'
  | 'partners'
  | 'events'
  | 'reports'
  | 'mutations'
  | 'cashiers'
  | 'settings';

export type BackgroundStyle = 'none' | 'botanical' | 'gold-lines';

export interface PaymentMethodConfig {
  method: PaymentMethod;
  aktif: boolean;
  keterangan: string;
}

export interface Partner {
  id: string;
  kodeMitra: string;
  namaMitra: string;
  kontak?: string;
  catatan?: string;
  aktif: boolean;
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  kodeItem: string;
  namaItem: string;
  varian: string;
  size: string;
  qty: number;
  hargaJual: number;
  minStok: number;
  updatedAt: string;
}

export interface PartnerStockItem {
  id: string;
  partnerId?: string;
  mitra: PartnerName;
  inventoryId: string;
  kodeItem: string;
  namaItem: string;
  varian: string;
  size: string;
  qty: number;
  hargaJual: number;
  updatedAt: string;
}

export interface EventInfo {
  id: string;
  namaEvent: string;
  lokasi: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  status: EventStatus;
  createdAt: string;
  closedAt?: string;
}

export interface EventStockItem {
  id: string;
  eventId: string;
  inventoryId: string;
  kodeItem: string;
  namaItem: string;
  varian: string;
  size: string;
  stokAwal: number;
  qty: number;
  terjual: number;
  dikembalikan: number;
  hargaJual: number;
  updatedAt: string;
}

export interface SaleItem {
  stockItemId: string;
  inventoryId: string;
  kodeItem: string;
  namaItem: string;
  varian: string;
  size: string;
  qty: number;
  qtyDiretur?: number;
  hargaSatuan: number;
  subtotal: number;
}

export interface SaleTransaction {
  id: string;
  noTransaksi: string;
  tanggal: string;
  jenisTransaksi?: TransactionKind;
  referensiTransaksiAsal?: string;
  alasanRetur?: string;
  statusRetur?: TransactionReturnStatus;
  lokasiTipe: SaleLocationType;
  lokasiId: string;
  lokasiNama: string;
  kasirId: string;
  namaKasir: string;
  items: SaleItem[];
  subtotal: number;
  diskon: number;
  totalBayar: number;
  metodePembayaran: PaymentMethod;
  uangDiterima: number;
  kembalian: number;
  referensiPembayaran: string;
}

export type MutationType =
  | 'Stok Masuk Gudang'
  | 'Penyesuaian Gudang'
  | 'Kirim ke Mitra'
  | 'Retur dari Mitra'
  | 'Alokasi ke Event'
  | 'Pengembalian Sisa Event'
  | 'Penjualan POS'
  | 'Edit Transaksi POS'
  | 'Retur Penjualan';

export interface MutationLog {
  id: string;
  tanggal: string;
  jenis: MutationType;
  dariLokasi: string;
  keLokasi: string;
  kodeItem: string;
  namaItem: string;
  varian: string;
  size: string;
  qty: number;
  keterangan: string;
}

export interface Cashier {
  id: string;
  kodeKasir: string;
  namaKasir: string;
  aktif: boolean;
}

export interface ActionPasswords {
  push: string;
  pull: string;
  test: string;
  resetDemo: string;
}

export interface AppSettings {
  gasWebAppUrl: string;
  useGoogleSheets: boolean;
  lastSyncedAt?: string;
  lowStockThreshold: number;
  partnerLowStockThreshold: number;
  boutiqueAddress: string;
  boutiquePhone: string;
  boutiqueSlogan: string;
  showBoutiqueSlogan: boolean;
  showLogoOnReceipt: boolean;
  showLogoOnReport: boolean;
  showWatermarkOnReceipt: boolean;
  showWatermarkOnReport: boolean;
  printWatermarkOpacity: number;
  soundEnabled: boolean;
  soundVolume: number;
  backgroundStyle: BackgroundStyle;
  backgroundOpacity: number;
  paymentMethodConfigs: PaymentMethodConfig[];
  actionPasswords: ActionPasswords;
}

export interface AppDatabaseState {
  inventory: InventoryItem[];
  partners: Partner[];
  partnerStocks: PartnerStockItem[];
  events: EventInfo[];
  eventStocks: EventStockItem[];
  transactions: SaleTransaction[];
  mutations: MutationLog[];
  cashiers: Cashier[];
  settings: AppSettings;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}
