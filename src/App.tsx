/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowLeft, ExternalLink, Printer } from 'lucide-react';
import { BotanicalBackdrop } from './components/layout/BotanicalBackdrop';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { EventStockReportRow } from './components/print/EventStockReportPrintTemplate';
import { ReceiptModal } from './components/print/ReceiptModal';
import { ReceiptPrintContent } from './components/print/ReceiptPrintTemplate';
import {
  A4ReportDocumentRenderer,
  A4ReportPrintJob,
  ReportPrintPreviewModal,
} from './components/print/ReportPrintPreviewModal';
import { ToastContainer } from './components/ui/Toast';
import { StoreProvider, useStore } from './context/StoreContext';
import { CashiersPage } from './pages/CashiersPage';
import { DashboardPage } from './pages/DashboardPage';
import { EventsPage } from './pages/EventsPage';
import { InventoryPage } from './pages/InventoryPage';
import { MutationsPage } from './pages/MutationsPage';
import { PartnerStockPage } from './pages/PartnerStockPage';
import { PosPage } from './pages/PosPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import {
  EventInfo,
  InventoryItem,
  MutationLog,
  NavigationTab,
  Partner,
  PartnerStockItem,
  PaymentMethod,
  PrintWidth,
  SaleTransaction,
} from './types';
import {
  buildStandalonePrintHtml,
  isIosBrowser,
  preparePrintMode,
  triggerPrintWithMode,
} from './utils/format';

type ActivePrintJob =
  | {
      type: 'receipt';
      transaction: SaleTransaction;
      printWidth: PrintWidth;
    }
  | A4ReportPrintJob
  | null;

const RyaniWorkspace: React.FC = () => {
  const { state, addToast } = useStore();
  const [activeTab, setActiveTab] = useState<NavigationTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [receiptModalTx, setReceiptModalTx] = useState<SaleTransaction | null>(null);
  const [activePrintJob, setActivePrintJob] = useState<ActivePrintJob>(null);
  const [isA4PreviewOpen, setIsA4PreviewOpen] = useState(false);
  const [isFullScreenPrintMode, setIsFullScreenPrintMode] = useState(false);
  const [inlinePrintNotice, setInlinePrintNotice] = useState<string | null>(null);
  const fullScreenDocRef = useRef<HTMLDivElement | null>(null);
  const [fullScreenTabUrl, setFullScreenTabUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isFullScreenPrintMode || !activePrintJob || !fullScreenDocRef.current) {
      setFullScreenTabUrl(null);
      return;
    }
    const mode = activePrintJob.type === 'receipt' ? activePrintJob.printWidth : 'a4';
    const docTitle =
      activePrintJob.type === 'receipt'
        ? `Struk ${activePrintJob.transaction.noTransaksi}`
        : 'Laporan RYaNi Boutique';
    const html = buildStandalonePrintHtml(fullScreenDocRef.current.innerHTML, docTitle, mode);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    setFullScreenTabUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [isFullScreenPrintMode, activePrintJob, state.settings]);

  const lowStockCount = useMemo(
    () =>
      state.inventory.filter(
        (i) => i.qty <= (i.minStok ?? state.settings.lowStockThreshold)
      ).length,
    [state.inventory, state.settings.lowStockThreshold]
  );

  const activeEventsCount = useMemo(
    () => state.events.filter((e) => e.status === 'Aktif').length,
    [state.events]
  );

  const runSyncPrintWithFeedback = (
    job: ActivePrintJob,
    mode: 'thermal-58' | 'thermal-80' | 'a4',
    openA4Modal: boolean
  ) => {
    flushSync(() => {
      setActivePrintJob(job);
      if (openA4Modal) {
        setIsA4PreviewOpen(true);
        setInlinePrintNotice(null);
      }
      preparePrintMode(mode);
    });

    const result = triggerPrintWithMode(mode);

    // Jika tampilan A4 preview modal atau layar penuh sedang terbuka, tampilkan maksimal 1 pesan inline
    // di bilah atas tanpa memunculkan toast mengambang yang menutupi tabel.
    if (mode === 'a4' || openA4Modal || isA4PreviewOpen || isFullScreenPrintMode) {
      if (!result.invoked) {
        setInlinePrintNotice(
          result.error ||
            'Dialog cetak otomatis dibatasi browser/frame. Ketuk tombol Tab Baru atau Layar Penuh lalu pilih Bagikan (Share) → Cetak → Simpan PDF.'
        );
      } else if (isIosBrowser() && result.instantReturn) {
        setInlinePrintNotice(
          'Jika dialog cetak iPhone belum terbuka otomatis (umum di dalam preview frame), ketuk Tab Baru atau Layar Penuh lalu pilih Bagikan (Share) → Cetak → Simpan ke File (PDF).'
        );
      } else {
        setInlinePrintNotice(null);
      }
      return;
    }

    if (!result.invoked) {
      addToast({
        type: 'warning',
        title: 'Dialog Cetak Otomatis Tidak Tersedia',
        description:
          result.error ||
          'Gunakan tombol Layar Penuh (iOS), lalu pilih menu Bagikan (Share) → Cetak / Simpan ke File.',
      });
    } else if (isIosBrowser() && result.instantReturn) {
      addToast({
        type: 'info',
        title: 'Pratinjau Cetak iOS Siap',
        description:
          'Jika dialog cetak iPhone belum muncul otomatis, ketuk tombol Layar Penuh (iOS) lalu pilih Bagikan (Share) → Cetak.',
      });
    }
  };

  const handlePrintReceipt = (tx: SaleTransaction, width: PrintWidth) => {
    runSyncPrintWithFeedback({ type: 'receipt', transaction: tx, printWidth: width }, width, false);
  };

  const handleEnterFullScreenReceiptIos = (tx: SaleTransaction, width: PrintWidth) => {
    flushSync(() => {
      setActivePrintJob({ type: 'receipt', transaction: tx, printWidth: width });
      setReceiptModalTx(null);
      setIsA4PreviewOpen(false);
      setInlinePrintNotice(null);
      setIsFullScreenPrintMode(true);
      preparePrintMode(width);
    });
  };

  const handleOpenAndPrintA4Job = (job: A4ReportPrintJob) => {
    setIsFullScreenPrintMode(false);
    setInlinePrintNotice(null);
    runSyncPrintWithFeedback(job, 'a4', true);
  };

  const handlePrintA4Report = (reportPayload: {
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
  }) => {
    handleOpenAndPrintA4Job({ type: 'report', ...reportPayload });
  };

  const handlePrintPartnerReport = (payload: {
    partner: Partner;
    stocks: PartnerStockItem[];
    mutations: MutationLog[];
    lowStockThreshold: number;
    grossSales: number;
    returnTotal: number;
    netSales: number;
    statusFilterLabel?: string;
  }) => {
    handleOpenAndPrintA4Job({ type: 'partner-report', ...payload });
  };

  const handlePrintWarehouseReport = (payload: {
    stocks: InventoryItem[];
    mutations: MutationLog[];
    defaultLowStockThreshold: number;
    statusFilterLabel: string;
    sizeFilterLabel: string;
  }) => {
    handleOpenAndPrintA4Job({ type: 'warehouse-report', ...payload });
  };

  const handlePrintEventReport = (payload: {
    scopeTitle: string;
    eventMeta?: EventInfo | null;
    stocks: EventStockReportRow[];
    mutations: MutationLog[];
    lowStockThreshold: number;
    statusFilterLabel: string;
    showEventColumn: boolean;
  }) => {
    handleOpenAndPrintA4Job({ type: 'event-report', ...payload });
  };

  const handlePrintMutationsReport = (payload: {
    mutations: MutationLog[];
    sourceLabel: string;
    typeLabel: string;
    startDate: string;
    endDate: string;
    searchQuery: string;
  }) => {
    handleOpenAndPrintA4Job({ type: 'mutations-report', ...payload });
  };

  return (
    <>
      {isFullScreenPrintMode && activePrintJob ? (
        <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] no-print">
          {/* Bilah Navigasi Cetak Layar Penuh untuk iOS Share -> Print */}
          <div className="sticky top-0 z-40 bg-white border-b border-[#E6E0D6] px-3 sm:px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm">
            <div className="flex items-start sm:items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsFullScreenPrintMode(false);
                  setInlinePrintNotice(null);
                  if (activePrintJob.type !== 'receipt') {
                    setIsA4PreviewOpen(true);
                  } else {
                    setReceiptModalTx(activePrintJob.transaction);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium text-[#1C1917] bg-[#FAF8F5] border border-[#E6E0D6] hover:bg-[#F5EFE6] rounded-md whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali</span>
              </button>
              <p className="text-[11px] sm:text-xs text-[#6B6560] leading-snug">
                {inlinePrintNotice || (
                  <>
                    Di iPhone: ketuk <strong>Tab Baru</strong> atau ikon{' '}
                    <strong>Bagikan (Share)</strong> di browser → <strong>Cetak (Print)</strong> →{' '}
                    <strong>Simpan ke File (PDF)</strong>.
                  </>
                )}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              {fullScreenTabUrl && (
                <a
                  href={fullScreenTabUrl}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-[#1C1917] bg-[#F5EFE6] border border-[#E6E0D6] hover:bg-[#EDE4D6] rounded-md whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#937343]" />
                  <span>Tab Baru</span>
                </a>
              )}
              <button
                type="button"
                onClick={() =>
                  runSyncPrintWithFeedback(
                    activePrintJob,
                    activePrintJob.type === 'receipt' ? activePrintJob.printWidth : 'a4',
                    false
                  )
                }
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md whitespace-nowrap shrink-0"
              >
                <Printer className="w-4 h-4 text-[#B08D57]" />
                <span>
                  {activePrintJob.type === 'receipt' ? 'Cetak Struk' : 'Cetak / Simpan PDF'}
                </span>
              </button>
            </div>
          </div>

          <div className="p-2 sm:p-6">
            {activePrintJob.type === 'receipt' ? (
              <div
                ref={fullScreenDocRef}
                className="mx-auto max-w-sm bg-white border border-[#E6E0D6] shadow-sm p-4 relative overflow-hidden"
              >
                <ReceiptPrintContent
                  transaction={activePrintJob.transaction}
                  settings={state.settings}
                  printWidth={activePrintJob.printWidth}
                  isPreview
                />
              </div>
            ) : (
              <div
                ref={fullScreenDocRef}
                className="bg-white border border-[#E6E0D6] shadow-sm mx-auto w-full max-w-[880px] p-3 sm:p-8 relative overflow-hidden"
              >
                <A4ReportDocumentRenderer job={activePrintJob} settings={state.settings} />
              </div>
            )}
          </div>
        </div>
      ) : (
      <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] relative no-print">
        <BotanicalBackdrop
          styleType={state.settings.backgroundStyle ?? 'botanical'}
          opacity={state.settings.backgroundOpacity ?? 0.18}
        />

        <div className="relative z-10 min-h-screen flex">
          <Sidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
            lowStockCount={lowStockCount}
            activeEventsCount={activeEventsCount}
          />

          <div className="flex-1 flex flex-col min-w-0">
            <Header
              activeTab={activeTab}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              onNavigatePos={() => setActiveTab('pos')}
              useGoogleSheets={state.settings.useGoogleSheets}
              hasGasUrl={Boolean(state.settings.gasWebAppUrl.trim())}
            />

            <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
              {activeTab === 'dashboard' && <DashboardPage onNavigate={setActiveTab} />}
              {activeTab === 'inventory' && (
                <InventoryPage onPrintWarehouseReport={handlePrintWarehouseReport} />
              )}
              {activeTab === 'partners' && (
                <PartnerStockPage
                  onOpenReceipt={(tx) => setReceiptModalTx(tx)}
                  onPrintPartnerReport={handlePrintPartnerReport}
                />
              )}
              {activeTab === 'events' && (
                <EventsPage onPrintEventReport={handlePrintEventReport} />
              )}
              {activeTab === 'mutations' && (
                <MutationsPage
                  onPrintWarehouseReport={handlePrintWarehouseReport}
                  onPrintPartnerReport={handlePrintPartnerReport}
                  onPrintEventReport={handlePrintEventReport}
                  onPrintMutationsReport={handlePrintMutationsReport}
                />
              )}
              {activeTab === 'pos' && (
                <PosPage onTransactionSuccess={(tx) => setReceiptModalTx(tx)} />
              )}
              {activeTab === 'transactions' && (
                <TransactionsPage
                  onOpenReceipt={(tx) => setReceiptModalTx(tx)}
                  onNavigatePos={() => setActiveTab('pos')}
                />
              )}
              {activeTab === 'reports' && (
                <ReportsPage
                  onOpenReceipt={(tx) => setReceiptModalTx(tx)}
                  onPrintA4Report={handlePrintA4Report}
                />
              )}
              {activeTab === 'cashiers' && <CashiersPage />}
              {activeTab === 'settings' && <SettingsPage />}
            </main>
          </div>
        </div>
      </div>
      )}

      {/* Modal Pratinjau & Pilih Ukuran Struk Thermal */}
      <ReceiptModal
        transaction={receiptModalTx}
        settings={state.settings}
        onClose={() => setReceiptModalTx(null)}
        onPrint={(width) => {
          if (receiptModalTx) {
            handlePrintReceipt(receiptModalTx, width);
          }
        }}
        onEnterFullScreenIos={(width) => {
          if (receiptModalTx) {
            handleEnterFullScreenReceiptIos(receiptModalTx, width);
          }
        }}
      />

      {/* Modal Pratinjau & Cetak Laporan PDF A4 (iOS Safari/Chrome Ready) */}
      <ReportPrintPreviewModal
        job={activePrintJob && activePrintJob.type !== 'receipt' ? activePrintJob : null}
        isOpen={isA4PreviewOpen && Boolean(activePrintJob && activePrintJob.type !== 'receipt')}
        settings={state.settings}
        inlinePrintNotice={inlinePrintNotice}
        onClose={() => {
          setIsA4PreviewOpen(false);
          setInlinePrintNotice(null);
        }}
        onTriggerNativePrint={() => {
          if (activePrintJob && activePrintJob.type !== 'receipt') {
            runSyncPrintWithFeedback(activePrintJob, 'a4', false);
          }
        }}
        onEnterFullScreenIos={() => {
          if (activePrintJob && activePrintJob.type !== 'receipt') {
            flushSync(() => {
              setIsA4PreviewOpen(false);
              setIsFullScreenPrintMode(true);
              preparePrintMode('a4');
            });
          }
        }}
      />

      {/* Toast Notifications */}
      <ToastContainer />

      {/* Area Khusus Cetak (@media print) */}
      <div className="print-only-container">
        {activePrintJob?.type === 'receipt' && (
          <ReceiptPrintContent
            transaction={activePrintJob.transaction}
            settings={state.settings}
            printWidth={activePrintJob.printWidth}
          />
        )}
        {activePrintJob && activePrintJob.type !== 'receipt' && (
          <A4ReportDocumentRenderer job={activePrintJob} settings={state.settings} />
        )}
      </div>
    </>
  );
};

export default function App() {
  return (
    <StoreProvider>
      <RyaniWorkspace />
    </StoreProvider>
  );
}
