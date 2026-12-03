import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Info, Maximize2, Printer } from 'lucide-react';
import {
  AppSettings,
  EventInfo,
  InventoryItem,
  MutationLog,
  Partner,
  PartnerStockItem,
  PaymentMethod,
  SaleTransaction,
} from '../../types';
import { buildStandalonePrintHtml } from '../../utils/format';
import { Modal } from '../ui/Modal';
import {
  EventStockReportPrintContent,
  EventStockReportRow,
} from './EventStockReportPrintTemplate';
import { MutationsReportPrintContent } from './MutationsReportPrintTemplate';
import { PartnerStockReportPrintContent } from './PartnerStockReportPrintTemplate';
import { ReportPrintContent } from './ReportPrintTemplate';
import { WarehouseStockReportPrintContent } from './WarehouseStockReportPrintTemplate';

export type A4ReportPrintJob =
  | {
      type: 'report';
      transactions: SaleTransaction[];
      startDate: string;
      endDate: string;
      locationLabel: string;
      cashierLabel: string;
      paymentLabel: string;
      paymentBreakdown: Record<PaymentMethod, { count: number; total: number }>;
      grossSales: number;
      salesSubtotalBeforeDiscount: number;
      returnTotal: number;
      totalDiscount: number;
      netSubtotal: number;
      discountedTxCount: number;
      totalRevenue: number;
      totalItemsSold: number;
    }
  | {
      type: 'partner-report';
      partner: Partner;
      stocks: PartnerStockItem[];
      mutations: MutationLog[];
      lowStockThreshold: number;
      grossSales: number;
      returnTotal: number;
      netSales: number;
      statusFilterLabel?: string;
    }
  | {
      type: 'warehouse-report';
      stocks: InventoryItem[];
      mutations: MutationLog[];
      defaultLowStockThreshold: number;
      statusFilterLabel: string;
      sizeFilterLabel: string;
    }
  | {
      type: 'event-report';
      scopeTitle: string;
      eventMeta?: EventInfo | null;
      stocks: EventStockReportRow[];
      mutations: MutationLog[];
      lowStockThreshold: number;
      statusFilterLabel: string;
      showEventColumn: boolean;
    }
  | {
      type: 'mutations-report';
      mutations: MutationLog[];
      sourceLabel: string;
      typeLabel: string;
      startDate: string;
      endDate: string;
      searchQuery: string;
    };

interface ReportPrintPreviewModalProps {
  job: A4ReportPrintJob | null;
  isOpen: boolean;
  settings: AppSettings;
  inlinePrintNotice?: string | null;
  onClose: () => void;
  onTriggerNativePrint: () => void;
  onEnterFullScreenIos: () => void;
}

function getReportMeta(job: A4ReportPrintJob | null): { title: string; subtitle: string } {
  if (!job) return { title: 'Pratinjau Laporan PDF (A4)', subtitle: '' };
  switch (job.type) {
    case 'report':
      return {
        title: 'Pratinjau Laporan Penjualan (A4)',
        subtitle: `${job.transactions.length} catatan transaksi · ${job.locationLabel}`,
      };
    case 'warehouse-report':
      return {
        title: 'Pratinjau Laporan Stok Gudang (A4)',
        subtitle: `${job.stocks.length} SKU Gudang Ryani · ${job.statusFilterLabel}`,
      };
    case 'partner-report':
      return {
        title: 'Pratinjau Laporan Stok Mitra (A4)',
        subtitle: `Mitra ${job.partner.namaMitra} · ${job.stocks.length} SKU`,
      };
    case 'event-report':
      return {
        title: 'Pratinjau Laporan Sisa Stok Event (A4)',
        subtitle: `${job.scopeTitle} · ${job.stocks.length} item`,
      };
    case 'mutations-report':
      return {
        title: 'Pratinjau Laporan Riwayat Mutasi (A4)',
        subtitle: `${job.mutations.length} catatan · ${job.sourceLabel}`,
      };
  }
}

export const A4ReportDocumentRenderer: React.FC<{
  job: A4ReportPrintJob;
  settings: AppSettings;
}> = ({ job, settings }) => {
  if (job.type === 'report') {
    return (
      <ReportPrintContent
        transactions={job.transactions}
        settings={settings}
        startDate={job.startDate}
        endDate={job.endDate}
        locationLabel={job.locationLabel}
        cashierLabel={job.cashierLabel}
        paymentLabel={job.paymentLabel}
        paymentBreakdown={job.paymentBreakdown}
        grossSales={job.grossSales}
        salesSubtotalBeforeDiscount={job.salesSubtotalBeforeDiscount}
        returnTotal={job.returnTotal}
        totalDiscount={job.totalDiscount}
        netSubtotal={job.netSubtotal}
        discountedTxCount={job.discountedTxCount}
        totalRevenue={job.totalRevenue}
        totalItemsSold={job.totalItemsSold}
      />
    );
  }

  if (job.type === 'partner-report') {
    return (
      <PartnerStockReportPrintContent
        partner={job.partner}
        stocks={job.stocks}
        mutations={job.mutations}
        settings={settings}
        lowStockThreshold={job.lowStockThreshold}
        grossSales={job.grossSales}
        returnTotal={job.returnTotal}
        netSales={job.netSales}
        statusFilterLabel={job.statusFilterLabel}
      />
    );
  }

  if (job.type === 'warehouse-report') {
    return (
      <WarehouseStockReportPrintContent
        stocks={job.stocks}
        mutations={job.mutations}
        settings={settings}
        defaultLowStockThreshold={job.defaultLowStockThreshold}
        statusFilterLabel={job.statusFilterLabel}
        sizeFilterLabel={job.sizeFilterLabel}
      />
    );
  }

  if (job.type === 'event-report') {
    return (
      <EventStockReportPrintContent
        scopeTitle={job.scopeTitle}
        eventMeta={job.eventMeta}
        stocks={job.stocks}
        mutations={job.mutations}
        settings={settings}
        lowStockThreshold={job.lowStockThreshold}
        statusFilterLabel={job.statusFilterLabel}
        showEventColumn={job.showEventColumn}
      />
    );
  }

  return (
    <MutationsReportPrintContent
      mutations={job.mutations}
      settings={settings}
      sourceLabel={job.sourceLabel}
      typeLabel={job.typeLabel}
      startDate={job.startDate}
      endDate={job.endDate}
      searchQuery={job.searchQuery}
    />
  );
};

export const ReportPrintPreviewModal: React.FC<ReportPrintPreviewModalProps> = ({
  job,
  isOpen,
  settings,
  inlinePrintNotice,
  onClose,
  onTriggerNativePrint,
  onEnterFullScreenIos,
}) => {
  const docContainerRef = useRef<HTMLDivElement | null>(null);
  const [standaloneTabUrl, setStandaloneTabUrl] = useState<string | null>(null);
  const meta = getReportMeta(job);

  useEffect(() => {
    if (!isOpen || !job || !docContainerRef.current) {
      setStandaloneTabUrl(null);
      return;
    }

    const html = buildStandalonePrintHtml(docContainerRef.current.innerHTML, meta.title, 'a4');
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    setStandaloneTabUrl(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [isOpen, job, settings, meta.title]);

  if (!job || !isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={meta.title}
      subtitle={meta.subtitle}
      maxWidthClass="max-w-5xl"
      compactMobile
      footer={
        <div className="w-full flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2">
          <div className="grid grid-cols-3 sm:flex sm:items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5] transition-colors whitespace-nowrap shrink-0 text-center"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={onEnterFullScreenIos}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-[#1C1917] bg-[#F5EFE6] border border-[#E6E0D6] hover:bg-[#EDE4D6] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5 text-[#937343] shrink-0" />
              <span>Layar Penuh</span>
            </button>
            {standaloneTabUrl ? (
              <a
                href={standaloneTabUrl}
                target="_blank"
                rel="noopener"
                className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-[#1C1917] bg-[#F5EFE6] border border-[#E6E0D6] hover:bg-[#EDE4D6] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#937343] shrink-0" />
                <span>Tab Baru</span>
              </a>
            ) : (
              <span className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-[#6B6560] bg-[#FAF8F5] border border-[#E6E0D6] rounded-md whitespace-nowrap shrink-0">
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>Tab Baru</span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onTriggerNativePrint}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-2 text-xs sm:text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4 text-[#B08D57] shrink-0" />
            <span>Cetak / Simpan PDF (A4)</span>
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        {/* Maksimal 1 banner info ringkas di atas kertas laporan agar tidak bertumpuk dan tidak menutupi tabel */}
        <div
          className={`rounded-md px-3 py-2 text-[11px] sm:text-xs flex items-start gap-2 leading-relaxed border ${
            inlinePrintNotice
              ? 'bg-[#FDF4F4]/60 border-[#EBCFD1] text-[#1C1917]'
              : 'bg-[#FAF8F5] border-[#E6E0D6] text-[#44403C]'
          }`}
        >
          <Info className="w-4 h-4 text-[#B08D57] shrink-0 mt-0.5" />
          <div>
            {inlinePrintNotice ? (
              <span>{inlinePrintNotice}</span>
            ) : (
              <span>
                Ketuk <strong>Cetak / Simpan PDF (A4)</strong>. Jika dialog cetak iPhone tidak
                muncul di dalam preview frame, pilih <strong>Tab Baru</strong> atau{' '}
                <strong>Layar Penuh</strong> lalu tekan <strong>Bagikan (Share) → Cetak</strong>.
              </span>
            )}
          </div>
        </div>

        {/* Kontainer Pratinjau Lembar A4 — pas lebar layar HP, tabel di dalamnya scroll horizontal rapi */}
        <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-1.5 sm:p-4">
          <div
            ref={docContainerRef}
            className="bg-white border border-[#E6E0D6] shadow-sm mx-auto w-full max-w-[880px] p-3 sm:p-7 relative overflow-hidden"
          >
            <A4ReportDocumentRenderer job={job} settings={settings} />
          </div>
        </div>
      </div>
    </Modal>
  );
};
