import React from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  CalendarDays,
  LayoutDashboard,
  Package,
  Receipt,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  UserCheck,
  X,
} from 'lucide-react';
import { NavigationTab } from '../../types';
import { RyaniBrandMark } from '../brand/RyaniBrandMark';

interface SidebarProps {
  activeTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  lowStockCount: number;
  activeEventsCount: number;
}

interface NavGroup {
  label: string;
  items: {
    id: NavigationTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    meta?: string;
  }[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
  lowStockCount,
  activeEventsCount,
}) => {
  const groups: NavGroup[] = [
    {
      label: 'Operasional Harian',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'pos', label: 'Kasir (POS)', icon: ShoppingBag },
        { id: 'transactions', label: 'Riwayat & Retur Transaksi', icon: Receipt },
      ],
    },
    {
      label: 'Stok & Distribusi',
      items: [
        {
          id: 'inventory',
          label: 'Inventori Gudang Ryani',
          icon: Package,
          meta: lowStockCount > 0 ? `${lowStockCount} menipis` : undefined,
        },
        { id: 'partners', label: 'Stok Mitra', icon: Store },
        {
          id: 'events',
          label: 'Manajemen Event / Bazar',
          icon: CalendarDays,
          meta: activeEventsCount > 0 ? `${activeEventsCount} aktif` : undefined,
        },
      ],
    },
    {
      label: 'Laporan',
      items: [
        { id: 'reports', label: 'Laporan Penjualan', icon: BarChart3 },
        { id: 'mutations', label: 'Laporan Stok & Mutasi', icon: ArrowLeftRight },
      ],
    },
    {
      label: 'Kelola & Pengaturan',
      items: [
        { id: 'cashiers', label: 'Master Mitra, Kasir & Bayar', icon: UserCheck },
        { id: 'settings', label: 'Pengaturan', icon: SlidersHorizontal },
      ],
    },
  ];

  const handleNavClick = (tab: NavigationTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-[#FFFCF7]/95 backdrop-blur-sm border-r border-[#E6E0D6]">
      {/* Brand Header */}
      <div className="px-5 py-5 border-b border-[#E6E0D6] flex items-center justify-between">
        <div>
          <RyaniBrandMark
            variant="editorial"
            className="h-12 w-auto"
            title="RYaNi Luxury Fashion Boutique"
          />
          <span className="text-[11px] text-[#6B6560] tracking-[0.08em] mt-1.5 block">
            Atelier &amp; Manajemen Butik
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="lg:hidden p-2 text-[#6B6560] hover:text-[#1C1917] hover:bg-[#F5EFE6]/60 rounded-md transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3.5 py-5 space-y-5" aria-label="Menu Utama">
        {groups.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-2 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#937343]">
              {group.label}
            </div>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-[13px] transition-colors text-left ${
                        isActive
                          ? 'bg-[#F5EFE6] text-[#1C1917] font-semibold border border-[#E6E0D6]'
                          : 'text-[#44403C] hover:bg-[#FAF8F5] hover:text-[#1C1917] font-medium border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[#B08D57]' : 'text-[#6B6560]'
                          }`}
                        />
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      </span>
                      {item.meta && (
                        <span
                          className={`text-[10.5px] tabular-nums whitespace-nowrap shrink-0 font-medium ${
                            item.id === 'inventory' ? 'text-[#B45309]' : 'text-[#937343]'
                          }`}
                        >
                          {item.meta}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[272px] shrink-0 h-screen sticky top-0 no-print z-20">
        {navContent}
      </aside>

      {/* Mobile / Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-[#1C1917]/40 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[84vw] h-full z-10 shadow-xl">{navContent}</aside>
        </div>
      )}
    </>
  );
};
