import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CalendarDays,
  Package,
  Printer,
  Search,
  Store,
} from 'lucide-react';
import { EventStockReportRow } from '../components/print/EventStockReportPrintTemplate';
import { StockStatusFilterBar } from '../components/ui/StockStatusFilterBar';
import { useStore } from '../context/StoreContext';
import {
  EventInfo,
  InventoryItem,
  MutationLog,
  MutationType,
  Partner,
  PartnerStockItem,
} from '../types';
import { formatDateTime, formatNumber, formatRupiah, toYmdDate } from '../utils/format';
import {
  ALL_STOCK_STATUSES,
  formatStockStatusFilterLabel,
  getStockStatusMeta,
  StockStatusKey,
} from '../utils/stockStatus';

interface MutationsPageProps {
  onPrintWarehouseReport: (payload: {
    stocks: InventoryItem[];
    mutations: MutationLog[];
    defaultLowStockThreshold: number;
    statusFilterLabel: string;
    sizeFilterLabel: string;
  }) => void;
  onPrintPartnerReport: (payload: {
    partner: Partner;
    stocks: PartnerStockItem[];
    mutations: MutationLog[];
    lowStockThreshold: number;
    grossSales: number;
    returnTotal: number;
    netSales: number;
    statusFilterLabel?: string;
  }) => void;
  onPrintEventReport: (payload: {
    scopeTitle: string;
    eventMeta?: EventInfo | null;
    stocks: EventStockReportRow[];
    mutations: MutationLog[];
    lowStockThreshold: number;
    statusFilterLabel: string;
    showEventColumn: boolean;
  }) => void;
  onPrintMutationsReport: (payload: {
    mutations: MutationLog[];
    sourceLabel: string;
    typeLabel: string;
    startDate: string;
    endDate: string;
    searchQuery: string;
  }) => void;
}

type ReportMode = 'stock' | 'mutations';
type StockLocationScope = 'warehouse' | 'partner' | 'event';

const MUTATION_TYPES: ('Semua' | MutationType)[] = [
  'Semua',
  'Stok Masuk Gudang',
  'Penyesuaian Gudang',
  'Kirim ke Mitra',
  'Retur dari Mitra',
  'Alokasi ke Event',
  'Pengembalian Sisa Event',
  'Penjualan POS',
  'Edit Transaksi POS',
  'Retur Penjualan',
];

export const MutationsPage: React.FC<MutationsPageProps> = ({
  onPrintWarehouseReport,
  onPrintPartnerReport,
  onPrintEventReport,
  onPrintMutationsReport,
}) => {
  const { state, updateSettings, addToast } = useStore();

  // Mode pemisah ketat: Laporan Stok Saja vs Laporan Mutasi
  const [reportMode, setReportMode] = useState<ReportMode>('stock');

  // --- STATE UNTUK LAPORAN STOK SAJA ---
  const [stockScope, setStockScope] = useState<StockLocationScope>('warehouse');
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>(
    () => state.partners[0]?.id || ''
  );
  const [selectedEventId, setSelectedEventId] = useState<string>('ALL');
  const [stockSearch, setStockSearch] = useState('');
  const [selectedStatuses, setSelectedStatuses] = useState<StockStatusKey[]>([
    ...ALL_STOCK_STATUSES,
  ]);
  const [eventThreshold, setEventThreshold] = useState<number>(
    () => state.settings.partnerLowStockThreshold ?? 3
  );

  // --- STATE UNTUK LAPORAN MUTASI ---
  const [mutSourceFilter, setMutSourceFilter] = useState<string>('ALL');
  const [mutTypeFilter, setMutTypeFilter] = useState<'Semua' | MutationType>('Semua');
  const [mutStartDate, setMutStartDate] = useState('');
  const [mutEndDate, setMutEndDate] = useState('');
  const [mutSearchQuery, setMutSearchQuery] = useState('');

  const activePartner = useMemo(
    () => state.partners.find((p) => p.id === selectedPartnerId) || state.partners[0] || null,
    [state.partners, selectedPartnerId]
  );

  const activeEvent = useMemo(
    () =>
      selectedEventId === 'ALL'
        ? null
        : state.events.find((e) => e.id === selectedEventId) || null,
    [state.events, selectedEventId]
  );

  // ======================== LAPORAN STOK SAJA DATA ========================
  const warehouseBase = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    return state.inventory.filter(
      (i) =>
        !q ||
        i.kodeItem.toLowerCase().includes(q) ||
        i.namaItem.toLowerCase().includes(q) ||
        i.varian.toLowerCase().includes(q) ||
        i.size.toLowerCase().includes(q)
    );
  }, [state.inventory, stockSearch]);

  const partnerBase = useMemo(() => {
    if (!activePartner) return [];
    const q = stockSearch.trim().toLowerCase();
    return state.partnerStocks.filter((ps) => {
      const matchPartner =
        ps.partnerId === activePartner.id || ps.mitra === activePartner.namaMitra;
      if (!matchPartner) return false;
      if (!q) return true;
      return (
        ps.kodeItem.toLowerCase().includes(q) ||
        ps.namaItem.toLowerCase().includes(q) ||
        ps.varian.toLowerCase().includes(q) ||
        ps.size.toLowerCase().includes(q)
      );
    });
  }, [state.partnerStocks, activePartner, stockSearch]);

  const eventBase = useMemo<EventStockReportRow[]>(() => {
    const eventMap = new Map(state.events.map((ev) => [ev.id, ev]));
    const q = stockSearch.trim().toLowerCase();
    return state.eventStocks
      .filter((es) => {
        if (selectedEventId !== 'ALL' && es.eventId !== selectedEventId) return false;
        const ev = eventMap.get(es.eventId);
        if (!q) return true;
        return (
          es.kodeItem.toLowerCase().includes(q) ||
          es.namaItem.toLowerCase().includes(q) ||
          es.varian.toLowerCase().includes(q) ||
          es.size.toLowerCase().includes(q) ||
          (ev?.namaEvent || '').toLowerCase().includes(q)
        );
      })
      .map((es) => {
        const ev = eventMap.get(es.eventId);
        return {
          ...es,
          eventName: ev?.namaEvent || 'Event Tidak Diketahui',
          eventStatus: ev?.status || '-',
        };
      });
  }, [state.eventStocks, state.events, selectedEventId, stockSearch]);

  const stockCounts = useMemo(() => {
    let available = 0;
    let low = 0;
    let empty = 0;
    if (stockScope === 'warehouse') {
      warehouseBase.forEach((i) => {
        const key = getStockStatusMeta(i.qty, i.minStok ?? state.settings.lowStockThreshold).key;
        if (key === 'available') available += 1;
        else if (key === 'low') low += 1;
        else empty += 1;
      });
    } else if (stockScope === 'partner') {
      const th = state.settings.partnerLowStockThreshold ?? 3;
      partnerBase.forEach((ps) => {
        const key = getStockStatusMeta(ps.qty, th).key;
        if (key === 'available') available += 1;
        else if (key === 'low') low += 1;
        else empty += 1;
      });
    } else {
      eventBase.forEach((es) => {
        const key = getStockStatusMeta(es.qty, eventThreshold).key;
        if (key === 'available') available += 1;
        else if (key === 'low') low += 1;
        else empty += 1;
      });
    }
    return { available, low, empty };
  }, [
    stockScope,
    warehouseBase,
    partnerBase,
    eventBase,
    state.settings.lowStockThreshold,
    state.settings.partnerLowStockThreshold,
    eventThreshold,
  ]);

  const filteredWarehouse = useMemo(
    () =>
      warehouseBase.filter((i) =>
        selectedStatuses.includes(
          getStockStatusMeta(i.qty, i.minStok ?? state.settings.lowStockThreshold).key
        )
      ),
    [warehouseBase, selectedStatuses, state.settings.lowStockThreshold]
  );

  const filteredPartner = useMemo(() => {
    const th = state.settings.partnerLowStockThreshold ?? 3;
    return partnerBase.filter((ps) =>
      selectedStatuses.includes(getStockStatusMeta(ps.qty, th).key)
    );
  }, [partnerBase, selectedStatuses, state.settings.partnerLowStockThreshold]);

  const filteredEvent = useMemo(
    () =>
      eventBase.filter((es) =>
        selectedStatuses.includes(getStockStatusMeta(es.qty, eventThreshold).key)
      ),
    [eventBase, selectedStatuses, eventThreshold]
  );

  const stockSummary = useMemo(() => {
    if (stockScope === 'warehouse') {
      return {
        skuCount: filteredWarehouse.length,
        totalQty: filteredWarehouse.reduce((s, i) => s + i.qty, 0),
        totalValue: filteredWarehouse.reduce((s, i) => s + i.qty * i.hargaJual, 0),
      };
    }
    if (stockScope === 'partner') {
      return {
        skuCount: filteredPartner.length,
        totalQty: filteredPartner.reduce((s, i) => s + i.qty, 0),
        totalValue: filteredPartner.reduce((s, i) => s + i.qty * i.hargaJual, 0),
      };
    }
    return {
      skuCount: filteredEvent.length,
      totalQty: filteredEvent.reduce((s, i) => s + i.qty, 0),
      totalValue: filteredEvent.reduce((s, i) => s + i.qty * i.hargaJual, 0),
    };
  }, [stockScope, filteredWarehouse, filteredPartner, filteredEvent]);

  const handlePrintStockOnly = () => {
    const statusLabel = formatStockStatusFilterLabel(selectedStatuses);
    if (stockScope === 'warehouse') {
      if (filteredWarehouse.length === 0) {
        addToast({
          type: 'warning',
          title: 'Data Stok Gudang Kosong',
          description:
            'Tidak ada item stok gudang yang sesuai filter. Ubah filter status atau pencarian terlebih dahulu.',
        });
        return;
      }
      onPrintWarehouseReport({
        stocks: filteredWarehouse,
        mutations: [],
        defaultLowStockThreshold: state.settings.lowStockThreshold,
        statusFilterLabel: statusLabel,
        sizeFilterLabel: 'Semua Ukuran',
      });
      return;
    }

    if (stockScope === 'partner') {
      if (!activePartner) {
        addToast({
          type: 'error',
          title: 'Mitra Belum Dipilih',
          description: 'Pilih atau tambahkan data mitra terlebih dahulu sebelum mencetak laporan stok.',
        });
        return;
      }
      if (filteredPartner.length === 0) {
        addToast({
          type: 'warning',
          title: 'Data Stok Mitra Kosong',
          description: `Tidak ada stok untuk Mitra ${activePartner.namaMitra} sesuai filter status/pencarian saat ini.`,
        });
        return;
      }
      const partnerTxs = state.transactions.filter(
        (tx) =>
          tx.lokasiId === activePartner.id ||
          tx.lokasiId === activePartner.namaMitra ||
          tx.lokasiTipe === activePartner.namaMitra ||
          tx.lokasiNama === `Mitra ${activePartner.namaMitra}`
      );
      let grossSales = 0;
      let returnTotal = 0;
      partnerTxs.forEach((tx) => {
        if (tx.jenisTransaksi === 'Retur Penjualan' || tx.totalBayar < 0) {
          returnTotal += Math.abs(tx.totalBayar);
        } else {
          grossSales += tx.totalBayar;
        }
      });

      onPrintPartnerReport({
        partner: activePartner,
        stocks: filteredPartner,
        mutations: [],
        lowStockThreshold: state.settings.partnerLowStockThreshold ?? 3,
        grossSales,
        returnTotal,
        netSales: grossSales - returnTotal,
        statusFilterLabel: statusLabel,
      });
      return;
    }

    if (stockScope === 'event') {
      if (filteredEvent.length === 0) {
        addToast({
          type: 'warning',
          title: 'Data Stok Event Kosong',
          description:
            'Tidak ada item stok event/bazar yang sesuai filter saat ini untuk dicetak.',
        });
        return;
      }
      onPrintEventReport({
        scopeTitle: activeEvent
          ? activeEvent.namaEvent
          : 'Semua Event & Bazar (Rekap Gabungan)',
        eventMeta: activeEvent,
        stocks: filteredEvent,
        mutations: [],
        lowStockThreshold: eventThreshold,
        statusFilterLabel: statusLabel,
        showEventColumn: !activeEvent,
      });
    }
  };

  // ======================== LAPORAN MUTASI DATA ========================
  const mutationSourceOptions = useMemo(() => {
    const opts: { value: string; label: string }[] = [
      { value: 'ALL', label: 'Semua Bagian (Gudang, Mitra & Event)' },
      { value: 'WAREHOUSE', label: 'Gudang Utama Ryani' },
      { value: 'PARTNER_ALL', label: 'Semua Mitra Konsinyasi' },
      ...state.partners.map((p) => ({
        value: `PARTNER:${p.id}`,
        label: `Mitra: ${p.namaMitra}`,
      })),
      { value: 'EVENT_ALL', label: 'Semua Event / Bazar' },
      ...state.events.map((ev) => ({
        value: `EVENT:${ev.id}`,
        label: `Event: ${ev.namaEvent} (${ev.status})`,
      })),
    ];
    return opts;
  }, [state.partners, state.events]);

  const filteredMutations = useMemo(() => {
    const q = mutSearchQuery.trim().toLowerCase();
    return state.mutations.filter((m) => {
      const ymd = toYmdDate(m.tanggal);
      if (mutStartDate && ymd < mutStartDate) return false;
      if (mutEndDate && ymd > mutEndDate) return false;

      if (mutTypeFilter !== 'Semua' && m.jenis !== mutTypeFilter) return false;

      const fromL = m.dariLokasi.toLowerCase();
      const toL = m.keLokasi.toLowerCase();

      if (mutSourceFilter === 'WAREHOUSE') {
        if (!fromL.includes('gudang ryani') && !toL.includes('gudang ryani')) return false;
      } else if (mutSourceFilter === 'PARTNER_ALL') {
        const isPartnerMut =
          fromL.includes('mitra') ||
          toL.includes('mitra') ||
          m.jenis === 'Kirim ke Mitra' ||
          m.jenis === 'Retur dari Mitra' ||
          state.partners.some(
            (p) =>
              fromL.includes(p.namaMitra.toLowerCase()) || toL.includes(p.namaMitra.toLowerCase())
          );
        if (!isPartnerMut) return false;
      } else if (mutSourceFilter.startsWith('PARTNER:')) {
        const pid = mutSourceFilter.replace('PARTNER:', '');
        const partner = state.partners.find((p) => p.id === pid);
        const needle = partner?.namaMitra.toLowerCase() || '';
        if (!needle || (!fromL.includes(needle) && !toL.includes(needle))) return false;
      } else if (mutSourceFilter === 'EVENT_ALL') {
        const isEventMut =
          m.jenis === 'Alokasi ke Event' ||
          m.jenis === 'Pengembalian Sisa Event' ||
          state.events.some(
            (ev) =>
              fromL.includes(ev.namaEvent.toLowerCase()) || toL.includes(ev.namaEvent.toLowerCase())
          );
        if (!isEventMut) return false;
      } else if (mutSourceFilter.startsWith('EVENT:')) {
        const eid = mutSourceFilter.replace('EVENT:', '');
        const ev = state.events.find((e) => e.id === eid);
        const needle = ev?.namaEvent.toLowerCase() || '';
        if (!needle || (!fromL.includes(needle) && !toL.includes(needle))) return false;
      }

      if (!q) return true;
      return (
        m.kodeItem.toLowerCase().includes(q) ||
        m.namaItem.toLowerCase().includes(q) ||
        m.dariLokasi.toLowerCase().includes(q) ||
        m.keLokasi.toLowerCase().includes(q) ||
        m.keterangan.toLowerCase().includes(q)
      );
    });
  }, [
    state.mutations,
    state.partners,
    state.events,
    mutSourceFilter,
    mutTypeFilter,
    mutStartDate,
    mutEndDate,
    mutSearchQuery,
  ]);

  const mutationTotalQty = useMemo(
    () => filteredMutations.reduce((s, m) => s + m.qty, 0),
    [filteredMutations]
  );

  const handlePrintMutationsPdf = () => {
    if (filteredMutations.length === 0) {
      addToast({
        type: 'warning',
        title: 'Data Mutasi Kosong',
        description:
          'Tidak ada riwayat mutasi stok yang cocok dengan filter tanggal, lokasi, atau jenis mutasi saat ini.',
      });
      return;
    }

    const sourceLabel =
      mutationSourceOptions.find((o) => o.value === mutSourceFilter)?.label || 'Semua Bagian';
    onPrintMutationsReport({
      mutations: filteredMutations,
      sourceLabel,
      typeLabel: mutTypeFilter === 'Semua' ? 'Semua Jenis Mutasi' : mutTypeFilter,
      startDate: mutStartDate,
      endDate: mutEndDate,
      searchQuery: mutSearchQuery,
    });
  };

  return (
    <div className="space-y-6">
      {/* Pemisah Ketat: Laporan Stok Saja vs Laporan Mutasi */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E6E0D6] pb-3">
        <div className="inline-flex p-1 bg-[#FFFCF7] border border-[#E6E0D6] rounded-lg self-start">
          <button
            type="button"
            onClick={() => setReportMode('stock')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              reportMode === 'stock'
                ? 'bg-[#1C1917] text-white'
                : 'text-[#6B6560] hover:text-[#1C1917]'
            }`}
          >
            <Package className="w-4 h-4 text-[#B08D57]" />
            <span>Laporan Stok Saja</span>
          </button>
          <button
            type="button"
            onClick={() => setReportMode('mutations')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              reportMode === 'mutations'
                ? 'bg-[#1C1917] text-white'
                : 'text-[#6B6560] hover:text-[#1C1917]'
            }`}
          >
            <ArrowLeftRight className="w-4 h-4 text-[#B08D57]" />
            <span>Laporan Mutasi</span>
          </button>
        </div>

        {reportMode === 'stock' ? (
          <button
            type="button"
            onClick={handlePrintStockOnly}
            disabled={stockScope === 'partner' && !activePartner}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] disabled:opacity-40 rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Printer className="w-4 h-4 text-[#B08D57]" />
            <span>Cetak Laporan Stok (A4)</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handlePrintMutationsPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Printer className="w-4 h-4 text-[#B08D57]" />
            <span>Cetak Laporan Mutasi (A4)</span>
          </button>
        )}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: LAPORAN STOK SAJA (TERPISAH DARI TABEL MUTASI)               */}
      {/* =================================================================== */}
      {reportMode === 'stock' ? (
        <div className="space-y-6">
          <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Pemilih Lokasi Stok */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStockScope('warehouse')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    stockScope === 'warehouse'
                      ? 'bg-[#F5EFE6] border-[#B08D57] text-[#1C1917] font-semibold'
                      : 'bg-white border-[#E6E0D6] text-[#6B6560] hover:text-[#1C1917]'
                  }`}
                >
                  <Package className="w-3.5 h-3.5 text-[#B08D57]" />
                  <span>Gudang Utama Ryani</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStockScope('partner')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    stockScope === 'partner'
                      ? 'bg-[#F5EFE6] border-[#B08D57] text-[#1C1917] font-semibold'
                      : 'bg-white border-[#E6E0D6] text-[#6B6560] hover:text-[#1C1917]'
                  }`}
                >
                  <Store className="w-3.5 h-3.5 text-[#B08D57]" />
                  <span>Stok Mitra</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStockScope('event')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    stockScope === 'event'
                      ? 'bg-[#F5EFE6] border-[#B08D57] text-[#1C1917] font-semibold'
                      : 'bg-white border-[#E6E0D6] text-[#6B6560] hover:text-[#1C1917]'
                  }`}
                >
                  <CalendarDays className="w-3.5 h-3.5 text-[#B08D57]" />
                  <span>Sisa Stok Event / Bazar</span>
                </button>
              </div>

              {/* Search & Sub-Scope Selector */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                {stockScope === 'partner' && (
                  <select
                    value={activePartner?.id || ''}
                    onChange={(e) => setSelectedPartnerId(e.target.value)}
                    aria-label="Pilih Mitra"
                    className="px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                  >
                    {state.partners.map((p) => (
                      <option key={p.id} value={p.id}>
                        Mitra {p.namaMitra}
                      </option>
                    ))}
                  </select>
                )}

                {stockScope === 'event' && (
                  <select
                    value={selectedEventId}
                    onChange={(e) => setSelectedEventId(e.target.value)}
                    aria-label="Pilih Event"
                    className="px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                  >
                    <option value="ALL">Semua Event (Gabungan)</option>
                    {state.events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.namaEvent} ({ev.status})
                      </option>
                    ))}
                  </select>
                )}

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={stockSearch}
                    onChange={(e) => setStockSearch(e.target.value)}
                    placeholder="Cari kode atau nama produk..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
              <StockStatusFilterBar
                selectedStatuses={selectedStatuses}
                onChange={setSelectedStatuses}
                counts={stockCounts}
                label="Filter Keterangan Status Stok:"
              />

              <div className="flex items-center gap-2 text-xs text-[#6B6560] shrink-0">
                <span className="whitespace-nowrap">Batas Menipis (pcs):</span>
                {stockScope === 'warehouse' && (
                  <input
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
                )}
                {stockScope === 'partner' && (
                  <input
                    type="number"
                    min={0}
                    value={state.settings.partnerLowStockThreshold ?? 3}
                    onChange={(e) =>
                      updateSettings({
                        partnerLowStockThreshold: Math.max(0, parseInt(e.target.value, 10) || 0),
                      })
                    }
                    className="w-16 px-2 py-1 text-right font-semibold tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded focus:outline-none focus:border-[#B08D57] text-[#1C1917]"
                  />
                )}
                {stockScope === 'event' && (
                  <input
                    type="number"
                    min={0}
                    value={eventThreshold}
                    onChange={(e) =>
                      setEventThreshold(Math.max(0, parseInt(e.target.value, 10) || 0))
                    }
                    className="w-16 px-2 py-1 text-right font-semibold tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded focus:outline-none focus:border-[#B08D57] text-[#1C1917]"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Ringkasan Laporan Stok Saja */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Jumlah SKU Terfilter</span>
              <div className="mt-1 font-serif text-2xl font-semibold text-[#1C1917] tabular-nums">
                {formatNumber(stockSummary.skuCount)} SKU
              </div>
            </div>
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Total Qty Tersedia</span>
              <div className="mt-1 font-serif text-2xl font-semibold text-[#1C1917] tabular-nums">
                {formatNumber(stockSummary.totalQty)} pcs
              </div>
            </div>
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Komposisi Status</span>
              <div className="mt-2 text-xs font-semibold tabular-nums space-x-1.5">
                <span className="text-[#15803D]">{stockCounts.available} Masih Ada</span>
                <span>·</span>
                <span className="text-[#B45309]">{stockCounts.low} Menipis</span>
                <span>·</span>
                <span className="text-[#9F5A62]">{stockCounts.empty} Habis</span>
              </div>
            </div>
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Total Nilai Stok</span>
              <div className="mt-1 font-serif text-2xl font-semibold text-[#1C1917] tabular-nums">
                {formatRupiah(stockSummary.totalValue)}
              </div>
            </div>
          </div>

          {/* Tabel Laporan Stok Saja (Tanpa Tabel Mutasi) */}
          <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E6E0D6]">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  {stockScope === 'warehouse'
                    ? 'Laporan Stok Aktif — Gudang Utama Ryani'
                    : stockScope === 'partner'
                    ? `Laporan Stok Aktif — Mitra ${activePartner?.namaMitra || ''}`
                    : `Laporan Sisa Stok Event — ${
                        activeEvent ? activeEvent.namaEvent : 'Semua Event'
                      }`}
                </h2>
                <p className="text-xs text-[#6B6560] mt-0.5">
                  Tampilan khusus posisi stok terkini · Filter:{' '}
                  {formatStockStatusFilterLabel(selectedStatuses)}
                </p>
              </div>
            </div>

            {stockScope === 'warehouse' && (
              <div className="overflow-x-auto">
                {filteredWarehouse.length === 0 ? (
                  <p className="py-10 text-center text-sm text-[#6B6560]">
                    Tidak ada stok Gudang Ryani sesuai filter saat ini.
                  </p>
                ) : (
                  <table className="w-full text-sm border-collapse min-w-[780px]">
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
                      {filteredWarehouse.map((item) => {
                        const status = getStockStatusMeta(
                          item.qty,
                          item.minStok ?? state.settings.lowStockThreshold
                        );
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
                            <td className="py-2.5 pl-3 text-right font-semibold tabular-nums">
                              {formatRupiah(item.qty * item.hargaJual)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {stockScope === 'partner' && (
              <div className="overflow-x-auto">
                {filteredPartner.length === 0 ? (
                  <p className="py-10 text-center text-sm text-[#6B6560]">
                    Tidak ada stok mitra sesuai filter saat ini.
                  </p>
                ) : (
                  <table className="w-full text-sm border-collapse min-w-[780px]">
                    <thead>
                      <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                        <th className="py-2.5 pr-3 text-left font-medium">Kode Item</th>
                        <th className="py-2.5 px-3 text-left font-medium">Nama Produk</th>
                        <th className="py-2.5 px-3 text-left font-medium">Varian &amp; Size</th>
                        <th className="py-2.5 px-3 text-right font-medium">Qty Mitra</th>
                        <th className="py-2.5 px-3 text-left font-medium">Keterangan</th>
                        <th className="py-2.5 px-3 text-right font-medium">Harga Mitra</th>
                        <th className="py-2.5 pl-3 text-right font-medium">Nilai Stok</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6E0D6]">
                      {filteredPartner.map((ps) => {
                        const status = getStockStatusMeta(
                          ps.qty,
                          state.settings.partnerLowStockThreshold ?? 3
                        );
                        return (
                          <tr key={ps.id} className="hover:bg-[#FAF8F5]/70">
                            <td className="py-2.5 pr-3 font-mono text-xs">{ps.kodeItem}</td>
                            <td className="py-2.5 px-3 font-medium text-[#1C1917]">
                              {ps.namaItem}
                            </td>
                            <td className="py-2.5 px-3 text-xs text-[#44403C]">
                              {ps.varian} · Size {ps.size}
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-semibold tabular-nums ${status.textClass}`}
                            >
                              {formatNumber(ps.qty)} pcs
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-block px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap ${status.badgeClass}`}
                              >
                                {status.label}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums">
                              {formatRupiah(ps.hargaJual)}
                            </td>
                            <td className="py-2.5 pl-3 text-right font-semibold tabular-nums">
                              {formatRupiah(ps.qty * ps.hargaJual)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {stockScope === 'event' && (
              <div className="overflow-x-auto">
                {filteredEvent.length === 0 ? (
                  <p className="py-10 text-center text-sm text-[#6B6560]">
                    Tidak ada sisa stok event sesuai filter saat ini.
                  </p>
                ) : (
                  <table className="w-full text-sm border-collapse min-w-[860px]">
                    <thead>
                      <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                        {!activeEvent && (
                          <th className="py-2.5 pr-3 text-left font-medium">Event</th>
                        )}
                        <th className="py-2.5 px-3 text-left font-medium">Kode &amp; Produk</th>
                        <th className="py-2.5 px-3 text-left font-medium">Varian &amp; Size</th>
                        <th className="py-2.5 px-3 text-right font-medium">Awal</th>
                        <th className="py-2.5 px-3 text-right font-medium">Terjual</th>
                        <th className="py-2.5 px-3 text-right font-medium">Kembali</th>
                        <th className="py-2.5 px-3 text-right font-medium">Sisa Qty</th>
                        <th className="py-2.5 px-3 text-left font-medium">Keterangan</th>
                        <th className="py-2.5 pl-3 text-right font-medium">Nilai Sisa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6E0D6]">
                      {filteredEvent.map((row) => {
                        const status = getStockStatusMeta(row.qty, eventThreshold);
                        return (
                          <tr key={row.id} className="hover:bg-[#FAF8F5]/70">
                            {!activeEvent && (
                              <td className="py-2.5 pr-3 text-xs">
                                <div className="font-medium text-[#1C1917]">{row.eventName}</div>
                                <div className="text-[11px] text-[#6B6560]">{row.eventStatus}</div>
                              </td>
                            )}
                            <td className="py-2.5 px-3">
                              <div className="font-medium text-[#1C1917]">{row.namaItem}</div>
                              <div className="text-xs font-mono text-[#6B6560]">{row.kodeItem}</div>
                            </td>
                            <td className="py-2.5 px-3 text-xs text-[#44403C]">
                              {row.varian} · Size {row.size}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums">
                              {formatNumber(row.stokAwal)} pcs
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums text-[#15803D]">
                              {formatNumber(row.terjual)} pcs
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums text-[#6B6560]">
                              {formatNumber(row.dikembalikan)} pcs
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-semibold tabular-nums ${status.textClass}`}
                            >
                              {formatNumber(row.qty)} pcs
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-block px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap ${status.badgeClass}`}
                              >
                                {status.label}
                              </span>
                            </td>
                            <td className="py-2.5 pl-3 text-right font-semibold tabular-nums">
                              {formatRupiah(row.qty * row.hargaJual)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* =================================================================== */
        /* TAB 2: LAPORAN MUTASI (FILTER SUMBER MUTASI + CETAK A4 PDF)         */
        /* =================================================================== */
        <div className="space-y-6">
          <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#E6E0D6]">
              <ArrowLeftRight className="w-4 h-4 text-[#B08D57]" />
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  Laporan Mutasi &amp; Pergerakan Barang
                </h2>
                <p className="text-xs text-[#6B6560]">
                  Saring jejak mutasi berdasarkan sumber lokasi (Gudang Ryani, Mitra, atau Event),
                  jenis aktivitas, dan rentang tanggal.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#6B6560] mb-1">
                  Sumber Mutasi / Bagian
                </label>
                <select
                  value={mutSourceFilter}
                  onChange={(e) => setMutSourceFilter(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                >
                  {mutationSourceOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6B6560] mb-1">
                  Jenis Mutasi
                </label>
                <select
                  value={mutTypeFilter}
                  onChange={(e) => setMutTypeFilter(e.target.value as 'Semua' | MutationType)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                >
                  {MUTATION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t === 'Semua' ? 'Semua Jenis Mutasi' : t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6B6560] mb-1">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  value={mutStartDate}
                  onChange={(e) => setMutStartDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6B6560] mb-1">
                  Tanggal Akhir
                </label>
                <input
                  type="date"
                  value={mutEndDate}
                  onChange={(e) => setMutEndDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6B6560] mb-1">
                  Cari Produk / Keterangan
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={mutSearchQuery}
                    onChange={(e) => setMutSearchQuery(e.target.value)}
                    placeholder="Kode, produk, lokasi..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Ringkasan Mutasi */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Catatan Mutasi Terfilter</span>
              <div className="mt-1 font-serif text-2xl font-semibold text-[#1C1917] tabular-nums">
                {formatNumber(filteredMutations.length)} Aktivitas
              </div>
            </div>
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Total Qty Bergerak</span>
              <div className="mt-1 font-serif text-2xl font-semibold text-[#1C1917] tabular-nums">
                {formatNumber(mutationTotalQty)} pcs
              </div>
            </div>
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Sumber Filter Aktif</span>
              <div className="mt-1 text-sm font-semibold text-[#937343] truncate">
                {mutationSourceOptions.find((o) => o.value === mutSourceFilter)?.label}
              </div>
            </div>
          </div>

          {/* Tabel Mutasi */}
          <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5">
            <div className="overflow-x-auto">
              {filteredMutations.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#6B6560]">
                  Tidak ada catatan mutasi yang sesuai dengan filter saat ini.
                </div>
              ) : (
                <table className="w-full text-sm border-collapse min-w-[840px]">
                  <thead>
                    <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                      <th className="py-3 pr-3 text-left font-medium">Waktu</th>
                      <th className="py-3 px-3 text-left font-medium">Jenis Mutasi</th>
                      <th className="py-3 px-3 text-left font-medium">Dari → Ke</th>
                      <th className="py-3 px-3 text-left font-medium">Produk</th>
                      <th className="py-3 px-3 text-right font-medium">Qty</th>
                      <th className="py-3 pl-3 text-left font-medium">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E0D6]">
                    {filteredMutations.map((mut) => {
                      const isReturnType =
                        mut.jenis === 'Retur Penjualan' || mut.jenis === 'Retur dari Mitra';
                      return (
                        <tr key={mut.id} className="hover:bg-[#FAF8F5]/80">
                          <td className="py-3 pr-3 text-xs text-[#6B6560] whitespace-nowrap tabular-nums">
                            {formatDateTime(mut.tanggal)}
                          </td>
                          <td className="py-3 px-3 text-xs whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                isReturnType ? 'text-[#9F5A62]' : 'text-[#1C1917]'
                              }`}
                            >
                              {mut.jenis}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-xs text-[#44403C]">
                            <span>{mut.dariLokasi}</span>
                            <span className="mx-1.5 text-[#B08D57]">→</span>
                            <span className="font-medium text-[#1C1917]">{mut.keLokasi}</span>
                          </td>
                          <td className="py-3 px-3 text-xs">
                            <div className="font-medium text-[#1C1917]">{mut.namaItem}</div>
                            <div className="text-[11px] text-[#6B6560]">
                              <span className="font-mono">{mut.kodeItem}</span> · {mut.varian} ·
                              Size {mut.size}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-semibold tabular-nums text-[#1C1917] whitespace-nowrap">
                            {formatNumber(mut.qty)} pcs
                          </td>
                          <td className="py-3 pl-3 text-xs text-[#6B6560] max-w-xs">
                            {mut.keterangan}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
