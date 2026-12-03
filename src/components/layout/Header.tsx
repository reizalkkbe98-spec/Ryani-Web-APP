import React from 'react';
import { Menu, ShoppingBag } from 'lucide-react';
import { NavigationTab } from '../../types';

interface HeaderProps {
  activeTab: NavigationTab;
  onOpenMobileMenu: () => void;
  onNavigatePos: () => void;
  useGoogleSheets: boolean;
  hasGasUrl: boolean;
}

const TAB_TITLES: Record<NavigationTab, { section: string; title: string }> = {
  dashboard: { section: 'Operasional Harian', title: 'Dashboard Butik' },
  pos: { section: 'Operasional Harian', title: 'Sistem Kasir (POS)' },
  transactions: { section: 'Operasional Harian', title: 'Riwayat & Retur Transaksi' },
  inventory: { section: 'Stok & Distribusi', title: 'Inventori Gudang Ryani' },
  partners: { section: 'Stok & Distribusi', title: 'Stok Mitra Perusahaan' },
  events: { section: 'Stok & Distribusi', title: 'Manajemen Event & Bazar' },
  reports: { section: 'Laporan', title: 'Laporan Penjualan' },
  mutations: { section: 'Laporan', title: 'Laporan Stok & Mutasi' },
  cashiers: { section: 'Kelola & Pengaturan', title: 'Master Mitra, Kasir & Pembayaran' },
  settings: { section: 'Kelola & Pengaturan', title: 'Pengaturan Sistem & Tampilan' },
};

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onOpenMobileMenu,
  onNavigatePos,
  useGoogleSheets,
  hasGasUrl,
}) => {
  const meta = TAB_TITLES[activeTab];

  return (
    <header className="sticky top-0 z-30 bg-[#FAF8F5]/90 backdrop-blur-md border-b border-[#E6E0D6] px-4 sm:px-8 py-4 flex items-center justify-between gap-4 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="lg:hidden p-2 -ml-1 text-[#1C1917] bg-[#FFFCF7] hover:bg-[#F5EFE6] rounded-md border border-[#E6E0D6] transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[#6B6560]">
            <span className="font-medium text-[#937343]">RYaNi</span>
            <span aria-hidden="true">/</span>
            <span>{meta.section}</span>
            <span aria-hidden="true" className="hidden sm:inline">
              ·
            </span>
            <span className="hidden sm:inline">
              {useGoogleSheets && hasGasUrl ? 'Terhubung Google Sheets' : 'Mode Penyimpanan Lokal'}
            </span>
          </div>
          <h1 className="font-serif text-xl sm:text-2xl font-semibold text-[#1C1917] truncate">
            {meta.title}
          </h1>
        </div>
      </div>

      {activeTab !== 'pos' && (
        <button
          type="button"
          onClick={onNavigatePos}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <ShoppingBag className="w-4 h-4 text-[#B08D57]" />
          <span>Buka Kasir</span>
        </button>
      )}
    </header>
  );
};
