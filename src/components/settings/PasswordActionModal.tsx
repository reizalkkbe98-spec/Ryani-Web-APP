import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CloudDownload,
  CloudUpload,
  Eye,
  EyeOff,
  Lock,
  PlugZap,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { Modal } from '../ui/Modal';

export type ProtectedSettingsAction = 'push' | 'pull' | 'test' | 'resetDemo';

interface PasswordActionModalProps {
  action: ProtectedSettingsAction | null;
  targetUrl?: string;
  hasUnsyncedChanges?: boolean;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onConfirm: (action: ProtectedSettingsAction, password: string) => Promise<void> | void;
}

const ACTION_CONFIG: Record<
  ProtectedSettingsAction,
  {
    title: string;
    subtitle: string;
    confirmLabel: string;
    danger?: boolean;
  }
> = {
  push: {
    title: 'Konfirmasi Kirim Data ke Google Sheets',
    subtitle: 'Mengunggah seluruh data aplikasi saat ini ke workbook Google Sheets.',
    confirmLabel: 'Verifikasi & Kirim Data',
  },
  pull: {
    title: 'Konfirmasi Tarik Data dari Google Sheets',
    subtitle: 'Mengambil data terbaru dari Google Sheets ke aplikasi.',
    confirmLabel: 'Verifikasi & Tarik Data',
    danger: true,
  },
  test: {
    title: 'Konfirmasi Uji Koneksi Google Sheets',
    subtitle: 'Memeriksa kesiapan dan struktur sheet pada URL Web App target.',
    confirmLabel: 'Verifikasi & Uji Koneksi',
  },
  resetDemo: {
    title: 'Konfirmasi Pulihkan Data Demo Awal',
    subtitle: 'Mengembalikan seluruh data lokal aplikasi ke kondisi contoh awal.',
    confirmLabel: 'Verifikasi & Pulihkan Demo',
    danger: true,
  },
};

export const PasswordActionModal: React.FC<PasswordActionModalProps> = ({
  action,
  targetUrl,
  hasUnsyncedChanges = false,
  isSubmitting = false,
  errorMessage,
  onClose,
  onConfirm,
}) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (action) {
      setPassword('');
      setShowPassword(false);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
    }
  }, [action]);

  if (!action) return null;

  const cfg = ACTION_CONFIG[action];

  const renderIcon = () => {
    switch (action) {
      case 'push':
        return <CloudUpload className="w-5 h-5 text-[#B08D57]" />;
      case 'pull':
        return <CloudDownload className="w-5 h-5 text-[#B45309]" />;
      case 'test':
        return <PlugZap className="w-5 h-5 text-[#B08D57]" />;
      case 'resetDemo':
        return <RotateCcw className="w-5 h-5 text-[#9F5A62]" />;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onConfirm(action, password);
  };

  return (
    <Modal
      isOpen={Boolean(action)}
      onClose={onClose}
      title={cfg.title}
      subtitle={cfg.subtitle}
      maxWidthClass="max-w-lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5] disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="submit"
            form="protected-action-password-form"
            disabled={isSubmitting}
            className={`inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white rounded-md disabled:opacity-50 transition-colors ${
              action === 'resetDemo'
                ? 'bg-[#9F5A62] hover:bg-[#874850]'
                : 'bg-[#1C1917] hover:bg-[#332E2A]'
            }`}
          >
            {renderIcon()}
            <span>{isSubmitting ? 'Memproses...' : cfg.confirmLabel}</span>
          </button>
        </>
      }
    >
      <form id="protected-action-password-form" onSubmit={handleSubmit} className="space-y-4">
        {action === 'pull' && (
          <div
            className={`rounded-md border p-3.5 text-xs leading-relaxed flex items-start gap-2.5 ${
              hasUnsyncedChanges
                ? 'bg-[#FDF4F4] border-[#EBCFD1] text-[#83434B]'
                : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
            }`}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">
                {hasUnsyncedChanges
                  ? 'Peringatan: Ada perubahan data lokal yang belum dikirim ke Google Sheets!'
                  : 'Peringatan Penimpaan Data Lokal'}
              </p>
              <p>
                {hasUnsyncedChanges
                  ? 'Menarik data dari Google Sheets akan menimpa seluruh perubahan lokal Anda yang belum tersinkron. Jika ingin menyimpannya terlebih dahulu, batalkan dan gunakan tombol "Kirim Data ke Sheets".'
                  : 'Seluruh data inventori, mitra, stok, event, transaksi, dan mutasi di browser akan digantikan dengan data terbaru dari Google Sheets.'}
              </p>
            </div>
          </div>
        )}

        {action === 'resetDemo' && (
          <div className="rounded-md border border-[#EBCFD1] bg-[#FDF4F4] p-3.5 text-xs leading-relaxed text-[#83434B] flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">
                Peringatan: Data Aktif Lokal Akan Diganti dengan Data Demo
              </p>
              <p>
                Seluruh transaksi, stok gudang, mitra tambahan, dan riwayat mutasi yang tersimpan
                di browser saat ini akan diganti ke kondisi awal. Sinkronisasi otomatis ke Google
                Sheets akan dijeda sementara agar database Sheet Anda tidak ikut tertimpa.
              </p>
            </div>
          </div>
        )}

        {action === 'push' && (
          <div className="rounded-md border border-[#E6E0D6] bg-[#FAF8F5] p-3.5 text-xs leading-relaxed text-[#44403C] flex items-start gap-2.5">
            <CloudUpload className="w-4 h-4 text-[#B08D57] shrink-0 mt-0.5" />
            <p>
              Seluruh data inventori, master mitra, stok mitra, event, transaksi, mutasi, kasir,
              dan profil butik saat ini akan dikirim dan disinkronkan ke Google Sheets.
            </p>
          </div>
        )}

        {action === 'test' && targetUrl && (
          <div className="rounded-md border border-[#E6E0D6] bg-[#FAF8F5] p-3.5 text-xs leading-relaxed text-[#44403C] space-y-1">
            <p className="font-medium text-[#1C1917]">Target URL Web App:</p>
            <p className="font-mono text-[11px] break-all text-[#6B6560]">{targetUrl}</p>
          </div>
        )}

        <div>
          <label
            htmlFor="action-password-input"
            className="flex items-center gap-1.5 text-xs font-medium text-[#44403C] mb-1.5"
          >
            <Lock className="w-3.5 h-3.5 text-[#937343]" />
            <span>Masukkan Kata Sandi Otorisasi</span>
          </label>
          <div className="relative">
            <input
              ref={inputRef}
              id="action-password-input"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi khusus aksi ini..."
              autoComplete="off"
              className="w-full pl-3 pr-10 py-2.5 text-sm font-mono bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B6560] hover:text-[#1C1917]"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-[#6B6560]">
            Jika kata sandi salah atau kosong, aksi akan dibatalkan tanpa mengubah data lokal maupun
            Google Sheets.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-md border border-[#EBCFD1] bg-[#FDF4F4] px-3.5 py-2.5 text-xs font-medium text-[#83434B] flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}
      </form>
    </Modal>
  );
};
