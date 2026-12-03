import React, { useEffect, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { SaleTransaction } from '../../types';
import { formatDateTime, toDateTimeLocalInput } from '../../utils/format';

interface EditTransactionDateModalProps {
  transaction: SaleTransaction | null;
  onClose: () => void;
  onSave: (transactionId: string, newIsoDate: string) => Promise<void>;
}

export const EditTransactionDateModal: React.FC<EditTransactionDateModalProps> = ({
  transaction,
  onClose,
  onSave,
}) => {
  const [dateTimeValue, setDateTimeValue] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (transaction) {
      setDateTimeValue(toDateTimeLocalInput(transaction.tanggal));
    }
  }, [transaction]);

  if (!transaction) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateTimeValue) return;
    setIsSaving(true);
    await onSave(transaction.id, new Date(dateTimeValue).toISOString());
    setIsSaving(false);
    onClose();
  };

  return (
    <Modal
      isOpen={Boolean(transaction)}
      onClose={onClose}
      title="Ubah Tanggal Transaksi"
      subtitle={`Nomor Transaksi: ${transaction.noTransaksi} · ${transaction.lokasiNama}`}
      maxWidthClass="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5]"
          >
            Batal
          </button>
          <button
            type="submit"
            form="edit-tx-date-form"
            disabled={isSaving || !dateTimeValue}
            className="px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] disabled:opacity-50 rounded-md"
          >
            {isSaving ? 'Menyimpan...' : 'Simpan Tanggal'}
          </button>
        </>
      }
    >
      <form id="edit-tx-date-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-3.5 text-xs text-[#44403C] space-y-1">
          <div className="flex items-center gap-1.5 font-medium text-[#1C1917]">
            <CalendarClock className="w-4 h-4 text-[#B08D57]" />
            <span>Tanggal Tercatat Sebelumnya</span>
          </div>
          <p className="tabular-nums">{formatDateTime(transaction.tanggal)}</p>
        </div>

        <div>
          <label
            htmlFor="tx-datetime-input"
            className="block text-xs font-medium text-[#44403C] mb-1.5"
          >
            Tanggal &amp; Jam Baru
          </label>
          <input
            id="tx-datetime-input"
            type="datetime-local"
            required
            value={dateTimeValue}
            onChange={(e) => setDateTimeValue(e.target.value)}
            className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
          />
          <p className="text-[11px] text-[#6B6560] mt-1.5 leading-relaxed">
            Perubahan tanggal akan langsung memperbarui posisi transaksi di rentang tanggal Laporan
            Penjualan dan tersinkronisasi ke Google Sheets.
          </p>
        </div>
      </form>
    </Modal>
  );
};
