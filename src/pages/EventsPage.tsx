import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Edit3,
  FileText,
  Lock,
  MapPin,
  PackagePlus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { EventStockReportRow } from '../components/print/EventStockReportPrintTemplate';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Modal } from '../components/ui/Modal';
import { StockStatusFilterBar } from '../components/ui/StockStatusFilterBar';
import { useStore } from '../context/StoreContext';
import { EventInfo, EventStatus, EventStockItem, MutationLog } from '../types';
import {
  formatDateTime,
  formatNumber,
  formatRupiah,
  formatShortDate,
  toYmdDate,
} from '../utils/format';
import {
  ALL_STOCK_STATUSES,
  formatStockStatusFilterLabel,
  getStockStatusMeta,
  StockStatusKey,
} from '../utils/stockStatus';

interface EventsPageProps {
  onPrintEventReport: (payload: {
    scopeTitle: string;
    eventMeta?: EventInfo | null;
    stocks: EventStockReportRow[];
    mutations: MutationLog[];
    lowStockThreshold: number;
    statusFilterLabel: string;
    showEventColumn: boolean;
  }) => void;
}

type EventsSubTab = 'manage' | 'report';

export const EventsPage: React.FC<EventsPageProps> = ({ onPrintEventReport }) => {
  const {
    state,
    createEvent,
    allocateBulkStockToEvent,
    updateEventStockPrice,
    closeEventAndReturnStock,
    addToast,
  } = useStore();

  const [subTab, setSubTab] = useState<EventsSubTab>('manage');
  const [statusFilter, setStatusFilter] = useState<'Semua' | EventStatus>('Semua');
  const [selectedEventId, setSelectedEventId] = useState<string>(
    () => state.events[0]?.id || ''
  );

  // Report Controls
  const [reportScope, setReportScope] = useState<'selected' | 'all'>('selected');
  const [reportSearchQuery, setReportSearchQuery] = useState('');
  const [eventLowThreshold, setEventLowThreshold] = useState<number>(
    () => state.settings.partnerLowStockThreshold ?? 3
  );
  const [selectedStatuses, setSelectedStatuses] = useState<StockStatusKey[]>([
    ...ALL_STOCK_STATUSES,
  ]);

  // Create Event Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [namaEvent, setNamaEvent] = useState('');
  const [lokasiEvent, setLokasiEvent] = useState('');
  const [tanggalMulai, setTanggalMulai] = useState(() => toYmdDate(new Date()));
  const [tanggalSelesai, setTanggalSelesai] = useState(() => toYmdDate(new Date()));

  // Bulk Allocate Stock Modal
  const [isAllocateOpen, setIsAllocateOpen] = useState(false);
  const [allocSearchQuery, setAllocSearchQuery] = useState('');
  const [selectedAllocItems, setSelectedAllocItems] = useState<
    { inventoryId: string; qty: string; promoPrice: string }[]
  >([]);
  const [allocNote, setAllocNote] = useState('');

  // Promo Price Modal
  const [promoTarget, setPromoTarget] = useState<EventStockItem | null>(null);
  const [promoPriceInput, setPromoPriceInput] = useState('');

  // Close Event Confirmation
  const [isCloseConfirmOpen, setIsCloseConfirmOpen] = useState(false);

  const filteredEvents = useMemo(() => {
    return state.events.filter((e) => statusFilter === 'Semua' || e.status === statusFilter);
  }, [state.events, statusFilter]);

  const activeSelectedEvent = useMemo(() => {
    const found = state.events.find((e) => e.id === selectedEventId);
    if (found) return found;
    return filteredEvents[0] || state.events[0] || null;
  }, [state.events, selectedEventId, filteredEvents]);

  const selectedEventStocks = useMemo(() => {
    if (!activeSelectedEvent) return [];
    return state.eventStocks.filter((es) => es.eventId === activeSelectedEvent.id);
  }, [state.eventStocks, activeSelectedEvent]);

  const eventRecap = useMemo(() => {
    if (!activeSelectedEvent) {
      return { stokAwal: 0, terjual: 0, sisaAktif: 0, dikembalikan: 0, omzet: 0 };
    }
    const stokAwal = selectedEventStocks.reduce((s, i) => s + i.stokAwal, 0);
    const terjual = selectedEventStocks.reduce((s, i) => s + i.terjual, 0);
    const sisaAktif = selectedEventStocks.reduce((s, i) => s + i.qty, 0);
    const dikembalikan = selectedEventStocks.reduce((s, i) => s + i.dikembalikan, 0);

    const eventTransactions = state.transactions.filter(
      (tx) => tx.lokasiTipe === 'Event' && tx.lokasiId === activeSelectedEvent.id
    );
    const omzetTransaksi = eventTransactions.reduce((s, tx) => s + tx.totalBayar, 0);
    const omzetItemFallback = selectedEventStocks.reduce(
      (s, i) => s + i.terjual * i.hargaJual,
      0
    );

    return {
      stokAwal,
      terjual,
      sisaAktif,
      dikembalikan,
      omzet: eventTransactions.length > 0 ? omzetTransaksi : omzetItemFallback,
    };
  }, [activeSelectedEvent, selectedEventStocks, state.transactions]);

  // Report Dataset (Selected Event or All Events)
  const reportBaseRows = useMemo<EventStockReportRow[]>(() => {
    const eventMap = new Map(state.events.map((ev) => [ev.id, ev]));
    const q = reportSearchQuery.trim().toLowerCase();

    return state.eventStocks
      .filter((es) => {
        if (reportScope === 'selected' && activeSelectedEvent) {
          if (es.eventId !== activeSelectedEvent.id) return false;
        }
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
  }, [state.eventStocks, state.events, reportScope, activeSelectedEvent, reportSearchQuery]);

  const reportStatusCounts = useMemo(() => {
    let available = 0;
    let low = 0;
    let empty = 0;
    reportBaseRows.forEach((row) => {
      const st = getStockStatusMeta(row.qty, eventLowThreshold).key;
      if (st === 'available') available += 1;
      else if (st === 'low') low += 1;
      else empty += 1;
    });
    return { available, low, empty };
  }, [reportBaseRows, eventLowThreshold]);

  const reportFilteredRows = useMemo(() => {
    return reportBaseRows.filter((row) =>
      selectedStatuses.includes(getStockStatusMeta(row.qty, eventLowThreshold).key)
    );
  }, [reportBaseRows, selectedStatuses, eventLowThreshold]);

  const reportFilteredSummary = useMemo(() => {
    return reportFilteredRows.reduce(
      (acc, r) => ({
        stokAwal: acc.stokAwal + r.stokAwal,
        terjual: acc.terjual + r.terjual,
        dikembalikan: acc.dikembalikan + r.dikembalikan,
        sisaQty: acc.sisaQty + r.qty,
        nilaiSisa: acc.nilaiSisa + r.qty * r.hargaJual,
      }),
      { stokAwal: 0, terjual: 0, dikembalikan: 0, sisaQty: 0, nilaiSisa: 0 }
    );
  }, [reportFilteredRows]);

  const reportMutations = useMemo(() => {
    if (reportScope === 'selected' && activeSelectedEvent) {
      const needle = activeSelectedEvent.namaEvent.toLowerCase();
      return state.mutations.filter(
        (m) =>
          m.dariLokasi.toLowerCase().includes(needle) || m.keLokasi.toLowerCase().includes(needle)
      );
    }
    return state.mutations.filter(
      (m) => m.jenis === 'Alokasi ke Event' || m.jenis === 'Pengembalian Sisa Event'
    );
  }, [state.mutations, reportScope, activeSelectedEvent]);

  const availableWarehouseItems = useMemo(
    () => state.inventory.filter((i) => i.qty > 0),
    [state.inventory]
  );

  const inventoryById = useMemo(
    () => new Map(state.inventory.map((i) => [i.id, i])),
    [state.inventory]
  );

  const filteredWarehouseForAlloc = useMemo(() => {
    const q = allocSearchQuery.trim().toLowerCase();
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
  }, [state.inventory, allocSearchQuery]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createEvent({
      namaEvent,
      lokasi: lokasiEvent,
      tanggalMulai,
      tanggalSelesai,
    });
    if (res.success && res.data) {
      addToast({ type: 'success', title: 'Event Dibuat', description: res.message });
      setSelectedEventId(res.data.id);
      setIsCreateOpen(false);
      setNamaEvent('');
      setLokasiEvent('');
    } else {
      addToast({ type: 'error', title: 'Gagal Membuat Event', description: res.message });
    }
  };

  const openAllocateModal = () => {
    setAllocSearchQuery('');
    setSelectedAllocItems([]);
    setAllocNote('');
    setIsAllocateOpen(true);
  };

  const toggleAllocItem = (invId: string) => {
    const found = inventoryById.get(invId);
    if (!found || found.qty <= 0) return;
    setSelectedAllocItems((prev) => {
      const exists = prev.some((it) => it.inventoryId === invId);
      if (exists) {
        return prev.filter((it) => it.inventoryId !== invId);
      }
      return [...prev, { inventoryId: invId, qty: '1', promoPrice: String(found.hargaJual) }];
    });
  };

  const selectAllVisibleForAlloc = () => {
    setSelectedAllocItems((prev) => {
      const existingIds = new Set(prev.map((it) => it.inventoryId));
      const additions = filteredWarehouseForAlloc
        .filter((i) => i.qty > 0 && !existingIds.has(i.id))
        .map((i) => ({
          inventoryId: i.id,
          qty: '1',
          promoPrice: String(i.hargaJual),
        }));
      return [...prev, ...additions];
    });
  };

  const clearAllocSelection = () => {
    setSelectedAllocItems([]);
  };

  const updateAllocItemField = (
    invId: string,
    field: 'qty' | 'promoPrice',
    value: string
  ) => {
    setSelectedAllocItems((prev) =>
      prev.map((it) => (it.inventoryId === invId ? { ...it, [field]: value } : it))
    );
  };

  const allocDraftDetails = useMemo(() => {
    return selectedAllocItems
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
          draft.promoPrice.trim() === ''
            ? warehouseItem.hargaJual
            : Number(draft.promoPrice);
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
  }, [selectedAllocItems, inventoryById]);

  const allocSummary = useMemo(() => {
    const totalKinds = allocDraftDetails.length;
    const totalQty = allocDraftDetails.reduce(
      (s, d) => s + (d.isQtyValid ? d.parsedQty : 0),
      0
    );
    const totalValue = allocDraftDetails.reduce((s, d) => s + d.lineValue, 0);
    const hasInvalid =
      totalKinds === 0 ||
      allocDraftDetails.some((d) => !d.isQtyValid || !d.isPriceValid);
    return { totalKinds, totalQty, totalValue, hasInvalid };
  }, [allocDraftDetails]);

  const handleAllocateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSelectedEvent) return;
    if (allocDraftDetails.length === 0) {
      addToast({
        type: 'error',
        title: 'Belum Ada Barang Dipilih',
        description: 'Centang minimal 1 produk gudang untuk dialokasikan ke event.',
      });
      return;
    }
    if (allocSummary.hasInvalid) {
      addToast({
        type: 'error',
        title: 'Periksa Jumlah / Harga Promo',
        description: 'Pastikan setiap jumlah alokasi minimal 1 pcs dan tidak melebihi stok gudang.',
      });
      return;
    }

    const res = allocateBulkStockToEvent({
      eventId: activeSelectedEvent.id,
      items: allocDraftDetails.map((d) => ({
        inventoryId: d.inventoryId,
        qty: d.parsedQty,
        promoPrice: Math.round(d.parsedPrice),
      })),
      keterangan: allocNote,
    });
    if (res.success) {
      addToast({ type: 'success', title: 'Stok Dialokasikan', description: res.message });
      setIsAllocateOpen(false);
    } else {
      addToast({ type: 'error', title: 'Alokasi Gagal', description: res.message });
    }
  };

  const handlePromoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoTarget) return;
    const parsed = parseInt(promoPriceInput, 10);
    if (Number.isNaN(parsed) || parsed < 0) {
      addToast({ type: 'error', title: 'Harga tidak valid', description: 'Masukkan harga >= 0.' });
      return;
    }
    const res = updateEventStockPrice(promoTarget.id, parsed);
    if (res.success) {
      addToast({ type: 'success', title: 'Harga Event Diperbarui', description: res.message });
      setPromoTarget(null);
    } else {
      addToast({ type: 'error', title: 'Gagal Memperbarui', description: res.message });
    }
  };

  const handleCloseEvent = () => {
    if (!activeSelectedEvent) return;
    const res = closeEventAndReturnStock(activeSelectedEvent.id);
    if (res.success) {
      addToast({ type: 'success', title: 'Event Diselesaikan', description: res.message });
    } else {
      addToast({ type: 'error', title: 'Gagal Menutup Event', description: res.message });
    }
  };

  const handlePrintEventPdf = () => {
    if (reportFilteredRows.length === 0 && reportMutations.length === 0) {
      addToast({
        type: 'warning',
        title: 'Data Laporan Event Kosong',
        description:
          'Tidak ada data stok event atau riwayat mutasi event yang cocok dengan filter saat ini.',
      });
      return;
    }

    const isCombined = reportScope === 'all' || !activeSelectedEvent;
    onPrintEventReport({
      scopeTitle: isCombined
        ? 'Semua Event & Bazar (Rekap Gabungan)'
        : activeSelectedEvent!.namaEvent,
      eventMeta: isCombined ? null : activeSelectedEvent,
      stocks: reportFilteredRows,
      mutations: reportMutations,
      lowStockThreshold: eventLowThreshold,
      statusFilterLabel: formatStockStatusFilterLabel(selectedStatuses),
      showEventColumn: isCombined,
    });
  };

  const selectedAllocIdSet = useMemo(
    () => new Set(selectedAllocItems.map((it) => it.inventoryId)),
    [selectedAllocItems]
  );

  return (
    <div className="space-y-6">
      {/* Sub-Navigasi Event & Bazar */}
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
            Kelola Event &amp; Bazar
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
            Laporan Sisa Stok Event
          </button>
        </div>

        {subTab === 'manage' ? (
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4 text-[#B08D57]" />
            <span>Buat Event Baru</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handlePrintEventPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Printer className="w-4 h-4 text-[#B08D57]" />
            <span>Cetak Laporan Sisa Stok Event (A4)</span>
          </button>
        )}
      </div>

      {subTab === 'manage' ? (
        <>
          {/* Filter Status Event */}
          <div className="inline-flex p-1 ryani-surface border border-[#E6E0D6] rounded-lg">
            {(['Semua', 'Aktif', 'Selesai'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === status
                    ? 'bg-[#F5EFE6] text-[#1C1917] font-semibold'
                    : 'text-[#6B6560] hover:text-[#1C1917]'
                }`}
              >
                {status === 'Semua' ? 'Semua Event' : `Event ${status}`}
              </button>
            ))}
          </div>

          {/* Master-Detail Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Daftar Event (Left Column) */}
            <div className="lg:col-span-4 ryani-surface border border-[#E6E0D6] rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E6E0D6]">
                <h2 className="font-serif text-lg font-semibold text-[#1C1917]">
                  Daftar Event &amp; Bazar
                </h2>
                <p className="text-xs text-[#6B6560] mt-0.5 tabular-nums">
                  {filteredEvents.length} agenda tercatat
                </p>
              </div>

              {filteredEvents.length === 0 ? (
                <div className="p-6 text-center text-sm text-[#6B6560]">
                  Tidak ada event pada filter ini.
                </div>
              ) : (
                <div className="divide-y divide-[#E6E0D6]">
                  {filteredEvents.map((ev) => {
                    const isSelected = activeSelectedEvent?.id === ev.id;
                    const isDone = ev.status === 'Selesai';
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setSelectedEventId(ev.id)}
                        className={`w-full text-left px-5 py-4 transition-colors ${
                          isSelected ? 'bg-[#F5EFE6]/70' : 'hover:bg-[#FAF8F5]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-sm text-[#1C1917] leading-snug">
                            {ev.namaEvent}
                          </span>
                          <span
                            className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                              isDone ? 'text-[#6B6560]' : 'text-[#15803D]'
                            }`}
                          >
                            {ev.status}
                          </span>
                        </div>
                        <div className="mt-1.5 text-xs text-[#6B6560] flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{ev.lokasi}</span>
                        </div>
                        <div className="mt-1 text-xs text-[#6B6560] flex items-center gap-1.5 tabular-nums">
                          <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {formatShortDate(ev.tanggalMulai)} –{' '}
                            {formatShortDate(ev.tanggalSelesai)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Detail & Rekap Event (Right Column) */}
            <div className="lg:col-span-8 space-y-6">
              {!activeSelectedEvent ? (
                <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-12 text-center">
                  <p className="text-sm font-medium text-[#1C1917]">
                    Belum ada event yang dipilih.
                  </p>
                  <p className="text-xs text-[#6B6560] mt-1">
                    Buat event baru untuk mulai mengalokasikan stok bazar dari Gudang Ryani.
                  </p>
                </div>
              ) : (
                <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-6 space-y-6">
                  {/* Header Event Terpilih */}
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-5 border-b border-[#E6E0D6]">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#6B6560]">
                        <span
                          className={`font-semibold inline-flex items-center gap-1 ${
                            activeSelectedEvent.status === 'Aktif'
                              ? 'text-[#15803D]'
                              : 'text-[#6B6560]'
                          }`}
                        >
                          {activeSelectedEvent.status === 'Aktif' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Lock className="w-3.5 h-3.5" />
                          )}
                          Status: {activeSelectedEvent.status}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatShortDate(activeSelectedEvent.tanggalMulai)} –{' '}
                          {formatShortDate(activeSelectedEvent.tanggalSelesai)}
                        </span>
                      </div>
                      <h2 className="font-serif text-2xl font-semibold text-[#1C1917] mt-1">
                        {activeSelectedEvent.namaEvent}
                      </h2>
                      <p className="text-sm text-[#6B6560] mt-0.5">{activeSelectedEvent.lokasi}</p>
                    </div>

                    {activeSelectedEvent.status === 'Aktif' && (
                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={openAllocateModal}
                          disabled={availableWarehouseItems.length === 0}
                          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] hover:bg-[#FAF8F5] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                        >
                          <PackagePlus className="w-4 h-4 text-[#B08D57]" />
                          <span>Alokasi Stok</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsCloseConfirmOpen(true)}
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md transition-colors whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-4 h-4 text-[#B08D57]" />
                          <span>Selesaikan Event &amp; Kembalikan Sisa Stok</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Laporan Rekap Event */}
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B6560] mb-3">
                      Laporan Rekap Event
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-3.5">
                        <span className="text-[11px] text-[#6B6560] block">Stok Awal Event</span>
                        <span className="text-lg font-semibold text-[#1C1917] tabular-nums mt-0.5 block">
                          {formatNumber(eventRecap.stokAwal)} pcs
                        </span>
                      </div>
                      <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-3.5">
                        <span className="text-[11px] text-[#6B6560] block">Jumlah Terjual</span>
                        <span className="text-lg font-semibold text-[#15803D] tabular-nums mt-0.5 block">
                          {formatNumber(eventRecap.terjual)} pcs
                        </span>
                      </div>
                      <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-3.5">
                        <span className="text-[11px] text-[#6B6560] block">Total Omzet Event</span>
                        <span className="text-lg font-semibold text-[#1C1917] tabular-nums mt-0.5 block">
                          {formatRupiah(eventRecap.omzet)}
                        </span>
                      </div>
                      <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-3.5">
                        <span className="text-[11px] text-[#6B6560] block">
                          {activeSelectedEvent.status === 'Selesai'
                            ? 'Sisa Dikembalikan ke Gudang'
                            : 'Sisa Belum Terjual'}
                        </span>
                        <span className="text-lg font-semibold text-[#937343] tabular-nums mt-0.5 block">
                          {activeSelectedEvent.status === 'Selesai'
                            ? `${formatNumber(eventRecap.dikembalikan)} pcs (Stok Event: 0)`
                            : `${formatNumber(eventRecap.sisaAktif)} pcs`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tabel Rincian Stok Event */}
                  <div className="overflow-x-auto">
                    {selectedEventStocks.length === 0 ? (
                      <div className="py-10 text-center border border-dashed border-[#E6E0D6] rounded-md">
                        <p className="text-sm font-medium text-[#1C1917]">
                          Belum ada barang yang dialokasikan ke event ini.
                        </p>
                        {activeSelectedEvent.status === 'Aktif' && (
                          <p className="text-xs text-[#6B6560] mt-1">
                            Klik tombol &ldquo;Alokasi Stok&rdquo; untuk mengirim stok dari Gudang
                            Ryani.
                          </p>
                        )}
                      </div>
                    ) : (
                      <table className="w-full text-sm border-collapse min-w-[740px]">
                        <thead>
                          <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                            <th className="py-2.5 pr-3 text-left font-medium">Produk</th>
                            <th className="py-2.5 px-3 text-right font-medium">Stok Awal</th>
                            <th className="py-2.5 px-3 text-right font-medium">Terjual</th>
                            <th className="py-2.5 px-3 text-right font-medium">
                              {activeSelectedEvent.status === 'Selesai'
                                ? 'Dikembalikan'
                                : 'Sisa Stok'}
                            </th>
                            <th className="py-2.5 px-3 text-left font-medium">Status</th>
                            <th className="py-2.5 px-3 text-right font-medium">Harga Event</th>
                            <th className="py-2.5 px-3 text-right font-medium">Omzet Item</th>
                            {activeSelectedEvent.status === 'Aktif' && (
                              <th className="py-2.5 pl-3 text-right font-medium">Aksi</th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E6E0D6]">
                          {selectedEventStocks.map((es) => {
                            const stockStatus = getStockStatusMeta(es.qty, eventLowThreshold);
                            return (
                              <tr key={es.id} className="hover:bg-[#FAF8F5]/70">
                                <td className="py-3 pr-3">
                                  <div className="font-medium text-[#1C1917]">{es.namaItem}</div>
                                  <div className="text-xs text-[#6B6560]">
                                    <span className="font-mono">{es.kodeItem}</span> · {es.varian} ·
                                    Size {es.size}
                                  </div>
                                </td>
                                <td className="py-3 px-3 text-right tabular-nums">
                                  {formatNumber(es.stokAwal)} pcs
                                </td>
                                <td className="py-3 px-3 text-right tabular-nums text-[#15803D] font-medium">
                                  {formatNumber(es.terjual)} pcs
                                </td>
                                <td className="py-3 px-3 text-right tabular-nums font-semibold">
                                  {activeSelectedEvent.status === 'Selesai' ? (
                                    <span className="text-[#6B6560]">
                                      {formatNumber(es.dikembalikan)} pcs (Sisa: 0)
                                    </span>
                                  ) : (
                                    <span className={stockStatus.textClass}>
                                      {formatNumber(es.qty)} pcs
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-3">
                                  <span
                                    className={`inline-block px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap ${stockStatus.badgeClass}`}
                                  >
                                    {stockStatus.label}
                                  </span>
                                </td>
                                <td className="py-3 px-3 text-right tabular-nums font-medium">
                                  {formatRupiah(es.hargaJual)}
                                </td>
                                <td className="py-3 px-3 text-right tabular-nums font-semibold">
                                  {formatRupiah(es.terjual * es.hargaJual)}
                                </td>
                                {activeSelectedEvent.status === 'Aktif' && (
                                  <td className="py-3 pl-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPromoTarget(es);
                                        setPromoPriceInput(String(es.hargaJual));
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1C1917] bg-[#FAF8F5] border border-[#E6E0D6] hover:bg-[#F5EFE6] rounded transition-colors whitespace-nowrap"
                                    >
                                      <Edit3 className="w-3 h-3 text-[#B08D57]" />
                                      <span>Harga Promo</span>
                                    </button>
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        /* SUB-TAB 2: LAPORAN SISA STOK EVENT / BAZAR */
        <div className="space-y-6">
          {/* Panel Filter Cakupan Event & Keterangan Status */}
          <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-[#6B6560] mb-1">
                  Cakupan Laporan Event
                </label>
                <select
                  value={reportScope}
                  onChange={(e) => setReportScope(e.target.value as 'selected' | 'all')}
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                >
                  <option value="selected">Event Terpilih</option>
                  <option value="all">Semua Event (Rekap Gabungan)</option>
                </select>
              </div>

              {reportScope === 'selected' && (
                <div>
                  <label className="block text-xs font-medium text-[#6B6560] mb-1">
                    Pilih Event
                  </label>
                  <select
                    value={activeSelectedEvent?.id || ''}
                    onChange={(e) => setSelectedEventId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                  >
                    {state.events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.namaEvent} ({ev.status})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className={reportScope === 'all' ? 'md:col-span-2' : ''}>
                <label className="block text-xs font-medium text-[#6B6560] mb-1">
                  Cari Produk Event
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#6B6560] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={reportSearchQuery}
                    onChange={(e) => setReportSearchQuery(e.target.value)}
                    placeholder="Kode, nama item, varian, atau ukuran..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="event-threshold-input"
                  className="block text-xs font-medium text-[#6B6560] mb-1"
                >
                  Batas Sisa Stok Menipis (pcs)
                </label>
                <input
                  id="event-threshold-input"
                  type="number"
                  min={0}
                  value={eventLowThreshold}
                  onChange={(e) =>
                    setEventLowThreshold(Math.max(0, parseInt(e.target.value, 10) || 0))
                  }
                  className="w-full px-3 py-2 text-sm font-semibold tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                />
              </div>
            </div>

            <StockStatusFilterBar
              selectedStatuses={selectedStatuses}
              onChange={setSelectedStatuses}
              counts={reportStatusCounts}
              label="Filter Keterangan Status Stok:"
            />
          </div>

          {/* Ringkasan Sisa Stok Sesuai Filter */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Stok Awal (Terfilter)</span>
              <div className="mt-1 text-xl font-semibold text-[#1C1917] tabular-nums">
                {formatNumber(reportFilteredSummary.stokAwal)} pcs
              </div>
              <span className="text-[11px] text-[#6B6560] tabular-nums block mt-0.5">
                {reportFilteredRows.length} baris item
              </span>
            </div>
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Terjual (Terfilter)</span>
              <div className="mt-1 text-xl font-semibold text-[#15803D] tabular-nums">
                {formatNumber(reportFilteredSummary.terjual)} pcs
              </div>
            </div>
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Sisa Stok Event</span>
              <div className="mt-1 text-xl font-semibold text-[#937343] tabular-nums">
                {formatNumber(reportFilteredSummary.sisaQty)} pcs
              </div>
              <span className="text-[11px] text-[#6B6560] tabular-nums block mt-0.5">
                Dikembalikan ke Ryani: {formatNumber(reportFilteredSummary.dikembalikan)} pcs
              </span>
            </div>
            <div className="ryani-surface border border-[#E6E0D6] rounded-lg px-5 py-4">
              <span className="text-xs text-[#6B6560]">Nilai Sisa Stok (Terfilter)</span>
              <div className="mt-1 text-xl font-semibold text-[#1C1917] tabular-nums">
                {formatRupiah(reportFilteredSummary.nilaiSisa)}
              </div>
            </div>
          </div>

          {/* Tabel Laporan Sisa Stok Event */}
          <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E6E0D6]">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  Laporan Sisa Stok Event —{' '}
                  {reportScope === 'all' || !activeSelectedEvent
                    ? 'Semua Event'
                    : activeSelectedEvent.namaEvent}
                </h2>
                <p className="text-xs text-[#6B6560] mt-0.5">
                  Filter aktif: {formatStockStatusFilterLabel(selectedStatuses)}
                </p>
              </div>
              <span className="text-xs text-[#6B6560] tabular-nums">
                Menampilkan {reportFilteredRows.length} dari {reportBaseRows.length} item
              </span>
            </div>

            {reportFilteredRows.length === 0 ? (
              <p className="text-sm text-[#6B6560] py-8 text-center">
                Tidak ada item stok event yang sesuai dengan filter status stok yang dipilih.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse min-w-[880px]">
                  <thead>
                    <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                      {reportScope === 'all' && (
                        <th className="py-2.5 pr-3 text-left font-medium">Event</th>
                      )}
                      <th className="py-2.5 px-3 text-left font-medium">Kode &amp; Produk</th>
                      <th className="py-2.5 px-3 text-left font-medium">Varian &amp; Size</th>
                      <th className="py-2.5 px-3 text-right font-medium">Stok Awal</th>
                      <th className="py-2.5 px-3 text-right font-medium">Terjual</th>
                      <th className="py-2.5 px-3 text-right font-medium">Kembali</th>
                      <th className="py-2.5 px-3 text-right font-medium">Sisa Qty</th>
                      <th className="py-2.5 px-3 text-left font-medium">Keterangan</th>
                      <th className="py-2.5 px-3 text-right font-medium">Harga Event</th>
                      <th className="py-2.5 pl-3 text-right font-medium">Nilai Sisa Stok</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E0D6]">
                    {reportFilteredRows.map((row) => {
                      const status = getStockStatusMeta(row.qty, eventLowThreshold);
                      return (
                        <tr key={row.id} className="hover:bg-[#FAF8F5]/70">
                          {reportScope === 'all' && (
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
                          <td className={`py-2.5 px-3 text-right font-semibold tabular-nums ${status.textClass}`}>
                            {formatNumber(row.qty)} pcs
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`inline-block px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap ${status.badgeClass}`}
                            >
                              {status.label}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            {formatRupiah(row.hargaJual)}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-semibold tabular-nums text-[#1C1917]">
                            {formatRupiah(row.qty * row.hargaJual)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Riwayat Mutasi Event */}
          <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E6E0D6]">
              <FileText className="w-4 h-4 text-[#B08D57]" />
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                Riwayat Alokasi &amp; Pengembalian Sisa Event
              </h2>
            </div>

            {reportMutations.length === 0 ? (
              <p className="text-sm text-[#6B6560] py-6 text-center">
                Belum ada riwayat mutasi untuk cakupan event ini.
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
                    {reportMutations.slice(0, 30).map((m) => (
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

      {/* Modal Buat Event Baru */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Buat Event / Bazar Baru"
        subtitle="Tambahkan agenda pameran atau pop-up bazar butik RYANI."
        maxWidthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsCreateOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5]"
            >
              Batal
            </button>
            <button
              type="submit"
              form="create-event-form"
              className="px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md"
            >
              Simpan Event
            </button>
          </>
        }
      >
        <form id="create-event-form" onSubmit={handleCreateSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">Nama Event</label>
            <input
              type="text"
              required
              value={namaEvent}
              onChange={(e) => setNamaEvent(e.target.value)}
              placeholder="Misal: Raya Couture Showcase 2026"
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Lokasi / Tempat Penyelenggaraan
            </label>
            <input
              type="text"
              required
              value={lokasiEvent}
              onChange={(e) => setLokasiEvent(e.target.value)}
              placeholder="Misal: Pacific Place Mall, Jakarta"
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Tanggal Mulai
              </label>
              <input
                type="date"
                required
                value={tanggalMulai}
                onChange={(e) => setTanggalMulai(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Tanggal Selesai
              </label>
              <input
                type="date"
                required
                value={tanggalSelesai}
                onChange={(e) => setTanggalSelesai(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Modal Alokasi Stok ke Event (Multi-Select / Massal) */}
      <Modal
        isOpen={isAllocateOpen}
        onClose={() => setIsAllocateOpen(false)}
        title="Alokasi Stok ke Event"
        subtitle={
          activeSelectedEvent
            ? `Centang satu atau beberapa produk dari Gudang Ryani untuk dialokasikan ke "${activeSelectedEvent.namaEvent}".`
            : ''
        }
        maxWidthClass="max-w-3xl"
        footer={
          <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#6B6560] tabular-nums">
              {allocSummary.totalKinds > 0 ? (
                <>
                  Ringkasan:{' '}
                  <strong className="text-[#1C1917]">
                    {allocSummary.totalKinds} jenis · {formatNumber(allocSummary.totalQty)} pcs
                  </strong>{' '}
                  · Nilai {formatRupiah(allocSummary.totalValue)}
                </>
              ) : (
                'Belum ada produk yang dipilih.'
              )}
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsAllocateOpen(false)}
                className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5] whitespace-nowrap shrink-0"
              >
                Batal
              </button>
              <button
                type="submit"
                form="allocate-event-form"
                disabled={allocSummary.hasInvalid}
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] disabled:opacity-40 rounded-md whitespace-nowrap shrink-0"
              >
                <PackagePlus className="w-4 h-4 text-[#B08D57]" />
                <span>
                  {allocSummary.totalKinds > 0
                    ? `Alokasikan Stok (${allocSummary.totalKinds} Jenis · ${allocSummary.totalQty} pcs)`
                    : 'Alokasikan Stok'}
                </span>
              </button>
            </div>
          </div>
        }
      >
        <form id="allocate-event-form" onSubmit={handleAllocateSubmit} className="space-y-5">
          {/* Pemilihan Produk Multi-Select */}
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="block text-xs font-medium text-[#44403C]">
                1. Cari &amp; Centang Produk Gudang Ryani ({filteredWarehouseForAlloc.filter((i) => i.qty > 0).length} tersedia)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={selectAllVisibleForAlloc}
                  disabled={filteredWarehouseForAlloc.every(
                    (i) => i.qty <= 0 || selectedAllocIdSet.has(i.id)
                  )}
                  className="px-2.5 py-1 text-[11px] font-medium text-[#1C1917] bg-[#FAF8F5] border border-[#E6E0D6] hover:bg-[#F5EFE6] disabled:opacity-40 rounded whitespace-nowrap"
                >
                  Pilih Semua Tersedia
                </button>
                <button
                  type="button"
                  onClick={clearAllocSelection}
                  disabled={selectedAllocItems.length === 0}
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
                value={allocSearchQuery}
                onChange={(e) => setAllocSearchQuery(e.target.value)}
                placeholder="Cari kode item, nama barang, varian, atau size..."
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>

            <div className="border border-[#E6E0D6] rounded-md divide-y divide-[#E6E0D6] max-h-52 overflow-y-auto bg-white">
              {filteredWarehouseForAlloc.length === 0 ? (
                <p className="p-4 text-xs text-center text-[#6B6560]">
                  Tidak ada produk gudang yang cocok dengan pencarian &ldquo;{allocSearchQuery}&rdquo;.
                </p>
              ) : (
                filteredWarehouseForAlloc.map((item) => {
                  const isOut = item.qty <= 0;
                  const isSelected = selectedAllocIdSet.has(item.id);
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
                          onChange={() => toggleAllocItem(item.id)}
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

          {/* Daftar / Keranjang Alokasi Event */}
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
              <label className="block text-xs font-medium text-[#44403C]">
                2. Daftar Barang Dialokasikan ke Event ({allocSummary.totalKinds} jenis ·{' '}
                {formatNumber(allocSummary.totalQty)} pcs)
              </label>
              {allocSummary.totalKinds > 0 && (
                <span className="text-[11px] font-medium text-[#937343] tabular-nums">
                  Estimasi Nilai Alokasi: {formatRupiah(allocSummary.totalValue)}
                </span>
              )}
            </div>

            {allocDraftDetails.length === 0 ? (
              <div className="rounded-md border border-dashed border-[#D6CFC5] bg-[#FAF8F5] px-4 py-5 text-center text-xs text-[#6B6560]">
                Centang satu atau beberapa produk gudang di atas untuk mengatur jumlah alokasi dan
                harga event.
              </div>
            ) : (
              <div className="border border-[#E6E0D6] rounded-md divide-y divide-[#E6E0D6] bg-white max-h-60 overflow-y-auto">
                {allocDraftDetails.map((row) => (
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
                          Jumlah alokasi harus 1 – {row.warehouseItem.qty} pcs.
                        </p>
                      )}
                      {!row.isPriceValid && (
                        <p className="text-[11px] text-[#9F5A62] mt-0.5 font-medium">
                          Harga promo event tidak boleh negatif.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-end gap-2.5 shrink-0">
                      <div className="w-24">
                        <label className="block text-[10px] font-medium text-[#6B6560] mb-1">
                          Qty Alokasi
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={row.warehouseItem.qty}
                          required
                          value={row.qty}
                          onChange={(e) =>
                            updateAllocItemField(row.inventoryId, 'qty', e.target.value)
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
                          Harga Event (Rp)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={1000}
                          required
                          value={row.promoPrice}
                          onChange={(e) =>
                            updateAllocItemField(row.inventoryId, 'promoPrice', e.target.value)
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
                        onClick={() => toggleAllocItem(row.inventoryId)}
                        title="Hapus dari daftar alokasi"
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
              Catatan Alokasi (Opsional, berlaku untuk batch ini)
            </label>
            <input
              type="text"
              value={allocNote}
              onChange={(e) => setAllocNote(e.target.value)}
              placeholder="Misal: Stok booth VIP hari pertama"
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>
        </form>
      </Modal>

      {/* Modal Ubah Harga Promo Event */}
      <Modal
        isOpen={Boolean(promoTarget)}
        onClose={() => setPromoTarget(null)}
        title="Ubah Harga Promo Event"
        subtitle={promoTarget ? `${promoTarget.namaItem} (${promoTarget.size})` : ''}
        maxWidthClass="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPromoTarget(null)}
              className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5]"
            >
              Batal
            </button>
            <button
              type="submit"
              form="promo-price-form"
              className="px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md"
            >
              Simpan Harga
            </button>
          </>
        }
      >
        <form id="promo-price-form" onSubmit={handlePromoSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Harga Event Baru (Rp)
            </label>
            <input
              type="number"
              min={0}
              step={1000}
              required
              value={promoPriceInput}
              onChange={(e) => setPromoPriceInput(e.target.value)}
              className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>
        </form>
      </Modal>

      {/* Konfirmasi Selesaikan Event & Kembalikan Sisa Stok */}
      <ConfirmDialog
        isOpen={isCloseConfirmOpen}
        onClose={() => setIsCloseConfirmOpen(false)}
        onConfirm={handleCloseEvent}
        title="Selesaikan Event & Kembalikan Sisa Stok"
        message={
          activeSelectedEvent
            ? `Event "${activeSelectedEvent.namaEvent}" akan dikunci menjadi berstatus Selesai. Sebanyak ${eventRecap.sisaAktif} pcs sisa barang yang belum terjual akan otomatis dikembalikan ke Gudang Utama Ryani dan stok event menjadi 0. Lanjutkan?`
            : ''
        }
        confirmLabel="Ya, Selesaikan & Kembalikan Stok"
      />
    </div>
  );
};
