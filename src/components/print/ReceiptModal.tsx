import React, { useState } from 'react';
import { Maximize2, Printer } from 'lucide-react';
import { AppSettings, PrintWidth, SaleTransaction } from '../../types';
import { Modal } from '../ui/Modal';
import { ReceiptPrintContent } from './ReceiptPrintTemplate';

interface ReceiptModalProps {
  transaction: SaleTransaction | null;
  settings: AppSettings;
  onClose: () => void;
  onPrint: (width: PrintWidth) => void;
  onEnterFullScreenIos?: (width: PrintWidth) => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  transaction,
  settings,
  onClose,
  onPrint,
  onEnterFullScreenIos,
}) => {
  const [printWidth, setPrintWidth] = useState<PrintWidth>('thermal-80');

  if (!transaction) return null;

  return (
    <Modal
      isOpen={Boolean(transaction)}
      onClose={onClose}
      title="Pratinjau Struk Penjualan"
      subtitle={`Nomor Transaksi: ${transaction.noTransaksi}`}
      maxWidthClass="max-w-lg"
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5] transition-colors whitespace-nowrap shrink-0"
          >
            Tutup
          </button>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {onEnterFullScreenIos && (
              <button
                type="button"
                onClick={() => onEnterFullScreenIos(printWidth)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-[#1C1917] bg-[#F5EFE6] border border-[#E6E0D6] hover:bg-[#EDE4D6] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[#937343]" />
                <span>Layar Penuh (iOS)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onPrint(printWidth)}
              className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 text-xs sm:text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4 text-[#B08D57]" />
              <span>Cetak Struk ({printWidth === 'thermal-58' ? '58mm' : '80mm'})</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Pilihan Ukuran Kertas Thermal */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6E0D6]">
          <span className="text-xs font-medium text-[#6B6560]">Ukuran Kertas Printer Thermal</span>
          <div className="inline-flex p-1 bg-[#FAF8F5] border border-[#E6E0D6] rounded-md">
            <button
              type="button"
              onClick={() => setPrintWidth('thermal-58')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                printWidth === 'thermal-58'
                  ? 'bg-white text-[#1C1917] shadow-sm'
                  : 'text-[#6B6560] hover:text-[#1C1917]'
              }`}
            >
              Thermal 58mm
            </button>
            <button
              type="button"
              onClick={() => setPrintWidth('thermal-80')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                printWidth === 'thermal-80'
                  ? 'bg-white text-[#1C1917] shadow-sm'
                  : 'text-[#6B6560] hover:text-[#1C1917]'
              }`}
            >
              Thermal 80mm
            </button>
          </div>
        </div>

        {/* Preview Area */}
        <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-4 overflow-x-auto">
          <ReceiptPrintContent
            transaction={transaction}
            settings={settings}
            printWidth={printWidth}
            isPreview
          />
        </div>
      </div>
    </Modal>
  );
};
