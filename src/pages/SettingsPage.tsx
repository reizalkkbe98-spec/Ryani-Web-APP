import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  Code2,
  Copy,
  Database,
  Eye,
  EyeOff,
  Flower2,
  KeyRound,
  PlugZap,
  Printer,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { RyaniBrandMark } from '../components/brand/RyaniBrandMark';
import {
  PasswordActionModal,
  ProtectedSettingsAction,
} from '../components/settings/PasswordActionModal';
import { Modal } from '../components/ui/Modal';
import { GOOGLE_APPS_SCRIPT_CODE } from '../constants/googleAppsScript';
import { DEFAULT_ACTION_PASSWORDS, DEFAULT_GAS_WEB_APP_URL } from '../constants/seedData';
import { useStore } from '../context/StoreContext';
import { ActionPasswords, BackgroundStyle } from '../types';
import { formatDateTime } from '../utils/format';
import {
  playConfirmSyncSound,
  playErrorAlertSound,
  playInventoryAddSound,
  playPosCashRegisterSound,
  playTransferBellSound,
} from '../utils/sound';

export const SettingsPage: React.FC = () => {
  const {
    state,
    isSyncing,
    hasUnsyncedChanges,
    updateSettings,
    testSheetsConnection,
    pullFromSheets,
    pushToSheets,
    resetDemoData,
    addToast,
  } = useStore();

  const [gasUrlInput, setGasUrlInput] = useState(state.settings.gasWebAppUrl);
  const [boutiqueAddress, setBoutiqueAddress] = useState(state.settings.boutiqueAddress);
  const [boutiquePhone, setBoutiquePhone] = useState(state.settings.boutiquePhone);
  const [boutiqueSlogan, setBoutiqueSlogan] = useState(state.settings.boutiqueSlogan ?? '');
  const [showBoutiqueSlogan, setShowBoutiqueSlogan] = useState(
    state.settings.showBoutiqueSlogan ?? true
  );
  const [lowStockThreshold, setLowStockThreshold] = useState(
    String(state.settings.lowStockThreshold)
  );
  const [partnerLowStockThreshold, setPartnerLowStockThreshold] = useState(
    String(state.settings.partnerLowStockThreshold ?? 3)
  );

  const [passwordsForm, setPasswordsForm] = useState<ActionPasswords>(
    state.settings.actionPasswords ?? DEFAULT_ACTION_PASSWORDS
  );
  const [visiblePasswords, setVisiblePasswords] = useState<Record<keyof ActionPasswords, boolean>>({
    push: false,
    pull: false,
    test: false,
    resetDemo: false,
  });
  const [passwordFormError, setPasswordFormError] = useState<string | null>(null);

  const [isScriptModalOpen, setIsScriptModalOpen] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  const [pendingAction, setPendingAction] = useState<ProtectedSettingsAction | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    status: 'success' | 'error' | 'info';
    title: string;
    text: string;
  } | null>(null);

  useEffect(() => {
    setGasUrlInput(state.settings.gasWebAppUrl);
    setBoutiqueAddress(state.settings.boutiqueAddress);
    setBoutiquePhone(state.settings.boutiquePhone);
    setBoutiqueSlogan(state.settings.boutiqueSlogan ?? '');
    setShowBoutiqueSlogan(state.settings.showBoutiqueSlogan ?? true);
    setLowStockThreshold(String(state.settings.lowStockThreshold));
    setPartnerLowStockThreshold(String(state.settings.partnerLowStockThreshold ?? 3));
    setPasswordsForm(state.settings.actionPasswords ?? DEFAULT_ACTION_PASSWORDS);
  }, [state.settings]);

  const handleSaveBoutiqueSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const threshold = Math.max(0, parseInt(lowStockThreshold, 10) || 5);
    const partnerThreshold = Math.max(0, parseInt(partnerLowStockThreshold, 10) || 3);
    const cleanedSlogan = boutiqueSlogan.trim().slice(0, 100);
    setBoutiqueSlogan(cleanedSlogan);
    updateSettings({
      boutiqueAddress: boutiqueAddress.trim(),
      boutiquePhone: boutiquePhone.trim(),
      boutiqueSlogan: cleanedSlogan,
      showBoutiqueSlogan,
      lowStockThreshold: threshold,
      partnerLowStockThreshold: partnerThreshold,
    });
    addToast({
      type: 'success',
      title: 'Pengaturan Butik Disimpan',
      description: 'Informasi butik, slogan struk/PDF, dan batas stok menipis telah diperbarui.',
    });
  };

  const handleSaveGasUrl = () => {
    updateSettings({ gasWebAppUrl: gasUrlInput.trim() });
    addToast({
      type: 'success',
      title: 'URL Disimpan',
      description: 'URL Web App Google Apps Script telah disimpan.',
    });
  };

  const openProtectedActionModal = (action: ProtectedSettingsAction) => {
    setModalError(null);
    setPendingAction(action);
  };

  const handleConfirmProtectedAction = async (
    action: ProtectedSettingsAction,
    enteredPassword: string
  ) => {
    setModalError(null);
    const trimmedPassword = enteredPassword.trim();
    const trimmedUrl = gasUrlInput.trim();
    const isPasswordLikelyValid =
      Boolean(trimmedPassword) && trimmedPassword === state.settings.actionPasswords[action];

    if (action === 'test') {
      if (isPasswordLikelyValid) {
        setActionFeedback({
          status: 'info',
          title: 'Sedang Menguji Koneksi...',
          text: 'Menghubungi Web App Google Apps Script dan memeriksa struktur sheet...',
        });
        addToast({
          type: 'info',
          title: 'Menguji Koneksi',
          description: 'Sedang memeriksa koneksi ke Google Sheets...',
        });
      }
      const res = await testSheetsConnection(trimmedUrl, trimmedPassword);
      if (!res.success) {
        setModalError(res.message);
        setActionFeedback({
          status: 'error',
          title: isPasswordLikelyValid ? 'Uji Koneksi Gagal' : 'Kata Sandi Salah / Ditolak',
          text: res.message,
        });
        addToast({
          type: 'error',
          title: isPasswordLikelyValid ? 'Koneksi Gagal' : 'Kata Sandi Salah',
          description: res.message,
        });
        return;
      }
      setPendingAction(null);
      setActionFeedback({
        status: 'success',
        title: 'Uji Koneksi Berhasil',
        text: res.message,
      });
      addToast({
        type: 'success',
        title: 'Koneksi Berhasil',
        description: res.message,
      });
      return;
    }

    if (action === 'push') {
      if (isPasswordLikelyValid) {
        setActionFeedback({
          status: 'info',
          title: 'Sedang Mengirim Data...',
          text: 'Mengunggah inventori, mitra, stok, event, transaksi, dan mutasi ke Google Sheets...',
        });
        addToast({
          type: 'info',
          title: 'Mengirim Data ke Sheets',
          description: 'Mohon tunggu, sinkronisasi keluar sedang berjalan...',
        });
      }
      const res = await pushToSheets(trimmedUrl, trimmedPassword);
      if (!res.success) {
        setModalError(res.message);
        setActionFeedback({
          status: 'error',
          title: isPasswordLikelyValid ? 'Gagal Mengirim Data' : 'Kata Sandi Salah / Ditolak',
          text: res.message,
        });
        addToast({
          type: 'error',
          title: isPasswordLikelyValid ? 'Gagal Mengirim Data' : 'Kata Sandi Salah',
          description: res.message,
        });
        return;
      }
      setPendingAction(null);
      setActionFeedback({
        status: 'success',
        title: 'Kirim Data ke Sheets Berhasil',
        text: res.message,
      });
      addToast({
        type: 'success',
        title: 'Data Tersimpan ke Google Sheets',
        description: res.message,
      });
      return;
    }

    if (action === 'pull') {
      if (isPasswordLikelyValid) {
        setActionFeedback({
          status: 'info',
          title: 'Sedang Menarik Data...',
          text: 'Mengunduh data terbaru dari Google Sheets...',
        });
        addToast({
          type: 'info',
          title: 'Menarik Data dari Sheets',
          description: 'Mohon tunggu, sedang mengambil data terbaru dari Google Sheets...',
        });
      }
      const res = await pullFromSheets(trimmedUrl, trimmedPassword);
      if (!res.success) {
        setModalError(res.message);
        setActionFeedback({
          status: 'error',
          title: isPasswordLikelyValid ? 'Gagal Menarik Data' : 'Kata Sandi Salah / Ditolak',
          text: res.message,
        });
        addToast({
          type: 'error',
          title: isPasswordLikelyValid ? 'Gagal Mengambil Data' : 'Kata Sandi Salah',
          description: res.message,
        });
        return;
      }
      setPendingAction(null);
      setActionFeedback({
        status: 'success',
        title: 'Tarik Data dari Sheets Berhasil',
        text: res.message,
      });
      addToast({
        type: 'success',
        title: 'Sinkronisasi Masuk Berhasil',
        description: res.message,
      });
      return;
    }

    if (action === 'resetDemo') {
      const res = resetDemoData(trimmedPassword);
      if (!res.success) {
        setModalError(res.message);
        setActionFeedback({
          status: 'error',
          title: 'Kata Sandi Salah / Ditolak',
          text: res.message,
        });
        addToast({
          type: 'error',
          title: 'Pemulihan Demo Ditolak',
          description: res.message,
        });
        return;
      }
      setPendingAction(null);
      setActionFeedback({
        status: 'success',
        title: 'Data Demo Awal Dipulihkan',
        text: res.message,
      });
      addToast({
        type: 'success',
        title: 'Data Demo Dipulihkan',
        description: res.message,
      });
    }
  };

  const handleSavePasswords = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFormError(null);

    const cleaned: ActionPasswords = {
      push: passwordsForm.push.trim(),
      pull: passwordsForm.pull.trim(),
      test: passwordsForm.test.trim(),
      resetDemo: passwordsForm.resetDemo.trim(),
    };

    if (!cleaned.push || !cleaned.pull || !cleaned.test || !cleaned.resetDemo) {
      const msg = 'Keempat kata sandi wajib diisi dan tidak boleh kosong.';
      setPasswordFormError(msg);
      addToast({ type: 'error', title: 'Validasi Kata Sandi Gagal', description: msg });
      return;
    }

    const uniqueCount = new Set([cleaned.push, cleaned.pull, cleaned.test, cleaned.resetDemo]).size;
    if (uniqueCount < 4) {
      const msg =
        'Keempat kata sandi harus berbeda satu sama lain agar setiap aksi sensitif memiliki otorisasi terpisah.';
      setPasswordFormError(msg);
      addToast({ type: 'error', title: 'Kata Sandi Harus Berbeda', description: msg });
      return;
    }

    updateSettings({ actionPasswords: cleaned });
    setPasswordsForm(cleaned);
    addToast({
      type: 'success',
      title: 'Kata Sandi Aksi Diperbarui',
      description: 'Keempat kata sandi proteksi database & demo telah disimpan.',
    });
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
      setCopiedScript(true);
      addToast({
        type: 'success',
        title: 'Kode Disalin',
        description: 'Kode Google Apps Script (Code.gs) siap ditempel ke editor Apps Script.',
      });
      setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      addToast({
        type: 'error',
        title: 'Gagal Menyalin',
        description: 'Silakan blok dan salin kode secara manual dari jendela panduan.',
      });
    }
  };

  const togglePasswordVisibility = (field: keyof ActionPasswords) => {
    setVisiblePasswords((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const passwordFieldsMeta: {
    key: keyof ActionPasswords;
    label: string;
    hint: string;
  }[] = [
    {
      key: 'push',
      label: 'Kata Sandi Kirim Data ke Sheets',
      hint: 'Melindungi aksi unggah seluruh data lokal ke Google Sheets.',
    },
    {
      key: 'pull',
      label: 'Kata Sandi Tarik Data dari Sheets',
      hint: 'Melindungi aksi ambil data dari Sheets yang menimpa data lokal.',
    },
    {
      key: 'test',
      label: 'Kata Sandi Uji Koneksi',
      hint: 'Melindungi aksi uji endpoint Web App & verifikasi struktur sheet.',
    },
    {
      key: 'resetDemo',
      label: 'Kata Sandi Pulihkan Data Demo',
      hint: 'Melindungi aksi reset data lokal kembali ke data contoh awal.',
    },
  ];

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Koneksi Database Google Sheets */}
      <section className="ryani-surface border border-[#E6E0D6] rounded-lg p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#E6E0D6]">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-[#B08D57] mt-0.5 shrink-0" />
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                Integrasi Database Google Sheets
              </h2>
              <p className="text-xs text-[#6B6560] mt-0.5 leading-relaxed">
                Hubungkan aplikasi dengan Google Sheets melalui Google Apps Script Web App API.
                Setiap aksi sinkronisasi dan uji koneksi dilindungi kata sandi otorisasi terpisah.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsScriptModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-[#1C1917] bg-[#F5EFE6] border border-[#E6E0D6] hover:bg-[#EDE4D6] rounded-md transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            <Code2 className="w-4 h-4 text-[#937343]" />
            <span>Panduan &amp; Kode Code.gs</span>
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-[#44403C]">
                URL Web App Google Apps Script
              </label>
              {gasUrlInput.trim() !== DEFAULT_GAS_WEB_APP_URL && (
                <button
                  type="button"
                  onClick={() => setGasUrlInput(DEFAULT_GAS_WEB_APP_URL)}
                  className="text-[11px] font-medium text-[#937343] hover:underline"
                >
                  Gunakan URL Default RYANI
                </button>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="url"
                value={gasUrlInput}
                onChange={(e) => setGasUrlInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className="flex-1 px-3 py-2 text-sm font-mono bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
              <button
                type="button"
                onClick={handleSaveGasUrl}
                className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] hover:bg-[#FAF8F5] rounded-md whitespace-nowrap shrink-0"
              >
                Simpan URL
              </button>
              <button
                type="button"
                onClick={() => openProtectedActionModal('test')}
                disabled={isSyncing}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] disabled:opacity-50 rounded-md whitespace-nowrap shrink-0"
              >
                <PlugZap className="w-4 h-4 text-[#B08D57]" />
                <span>{isSyncing ? 'Menguji...' : 'Uji Koneksi'}</span>
              </button>
            </div>
          </div>

          {actionFeedback && (
            <div
              role="status"
              className={`rounded-md border px-4 py-3 text-xs flex items-start gap-2.5 ${
                actionFeedback.status === 'success'
                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                  : actionFeedback.status === 'error'
                  ? 'bg-[#FDF4F4] border-[#EBCFD1] text-[#83434B]'
                  : 'bg-[#FAF8F5] border-[#E6E0D6] text-[#1C1917]'
              }`}
            >
              {actionFeedback.status === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#15803D]" />
              ) : actionFeedback.status === 'error' ? (
                <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#9F5A62]" />
              ) : (
                <Database className="w-4 h-4 shrink-0 mt-0.5 text-[#B08D57]" />
              )}
              <div className="space-y-0.5">
                <p className="font-semibold">{actionFeedback.title}</p>
                <p className="leading-relaxed">{actionFeedback.text}</p>
              </div>
            </div>
          )}

          {hasUnsyncedChanges && (
            <div className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 text-xs text-[#92400E] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Terdapat perubahan data lokal yang belum dikirim ke Google Sheets. Gunakan{' '}
                <strong>Kirim Data ke Sheets</strong> sebelum menarik data agar perubahan lokal
                tidak tertimpa.
              </span>
            </div>
          )}

          <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.settings.useGoogleSheets}
                  onChange={(e) => updateSettings({ useGoogleSheets: e.target.checked })}
                  className="rounded border-[#D6CFC5] accent-[#1C1917]"
                />
                <span className="text-sm font-medium text-[#1C1917]">
                  Aktifkan Sinkronisasi Otomatis ke Google Sheets
                </span>
              </label>
              <p className="text-xs text-[#6B6560] pl-6">
                Status saat ini:{' '}
                <strong className="text-[#1C1917]">
                  {state.settings.useGoogleSheets && state.settings.gasWebAppUrl
                    ? 'Terhubung & Sinkronisasi Otomatis Aktif'
                    : 'Mode Demo / Penyimpanan Lokal Browser'}
                </strong>
                {state.settings.lastSyncedAt && (
                  <span className="tabular-nums">
                    {' '}
                    · Terakhir sinkron: {formatDateTime(state.settings.lastSyncedAt)}
                  </span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => openProtectedActionModal('push')}
                disabled={isSyncing || !gasUrlInput.trim()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1C1917] bg-white border border-[#E6E0D6] hover:bg-[#F5EFE6] disabled:opacity-40 rounded-md whitespace-nowrap shrink-0"
              >
                <CloudUpload className="w-3.5 h-3.5 text-[#B08D57]" />
                <span>Kirim Data ke Sheets</span>
              </button>
              <button
                type="button"
                onClick={() => openProtectedActionModal('pull')}
                disabled={isSyncing || !gasUrlInput.trim()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1C1917] bg-white border border-[#E6E0D6] hover:bg-[#F5EFE6] disabled:opacity-40 rounded-md whitespace-nowrap shrink-0"
              >
                <CloudDownload className="w-3.5 h-3.5 text-[#B08D57]" />
                <span>Tarik Data dari Sheets</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Identitas Butik, Slogan & Mode Demo */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSaveBoutiqueSettings}
          className="lg:col-span-7 ryani-surface border border-[#E6E0D6] rounded-lg p-6 space-y-4"
        >
          <div className="pb-3 border-b border-[#E6E0D6]">
            <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
              Profil Butik, Slogan &amp; Ambang Batas Stok
            </h2>
            <p className="text-xs text-[#6B6560] mt-0.5">
              Ditampilkan pada header/footer Struk Thermal, Kop Laporan PDF A4, dan indikator stok
              menipis.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Alamat Butik RYANI
            </label>
            <input
              type="text"
              value={boutiqueAddress}
              onChange={(e) => setBoutiqueAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>

          {/* Slogan Kustom Butik */}
          <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-3.5 space-y-3">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showBoutiqueSlogan}
                onChange={(e) => setShowBoutiqueSlogan(e.target.checked)}
                className="rounded border-[#D6CFC5] accent-[#1C1917]"
              />
              <span className="text-xs font-medium text-[#1C1917]">
                Tampilkan Slogan Butik pada Struk Thermal (58mm/80mm) &amp; Laporan PDF A4
              </span>
            </label>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-[#44403C]">
                  Slogan Kustom Butik
                </label>
                <span className="text-[11px] tabular-nums text-[#6B6560]">
                  {boutiqueSlogan.length}/100 karakter
                </span>
              </div>
              <input
                type="text"
                maxLength={100}
                value={boutiqueSlogan}
                onChange={(e) => setBoutiqueSlogan(e.target.value)}
                placeholder="Misal: Keanggunan Abadi dalam Setiap Helai Karya"
                className="w-full px-3 py-2 text-sm bg-white border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Telepon / WhatsApp
              </label>
              <input
                type="text"
                value={boutiquePhone}
                onChange={(e) => setBoutiquePhone(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Min. Stok Gudang (pcs)
              </label>
              <input
                type="number"
                min={0}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                Min. Stok Mitra (pcs)
              </label>
              <input
                type="number"
                min={0}
                value={partnerLowStockThreshold}
                onChange={(e) => setPartnerLowStockThreshold(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md"
            >
              Simpan Pengaturan Butik
            </button>
          </div>
        </form>

        <div className="lg:col-span-5 ryani-surface border border-[#E6E0D6] rounded-lg p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-2.5">
            <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
              Mode Demo &amp; Reset Data
            </h2>
            <p className="text-xs text-[#6B6560] leading-relaxed">
              Aplikasi dilengkapi data contoh butik fashion (koleksi RYANI, mitra, stok mitra, event
              bazar, dan transaksi kasir) yang tersimpan aman di penyimpanan lokal browser Anda.
            </p>
            <div className="bg-[#FDF4F4] border border-[#EBCFD1] rounded-md p-3 text-[11px] text-[#9F5A62] leading-relaxed">
              Pemulihan data demo mengganti seluruh data aktif lokal saat ini dengan data awal dan
              memerlukan kata sandi otorisasi khusus.
            </div>
          </div>

          <div className="pt-3 border-t border-[#E6E0D6]">
            <button
              type="button"
              onClick={() => openProtectedActionModal('resetDemo')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#9F5A62] bg-[#FDF4F4] border border-[#EBCFD1] hover:bg-[#F9E8E8] rounded-md transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Pulihkan Data Demo Awal</span>
            </button>
          </div>
        </div>
      </div>

      {/* Pengaturan Tampilan Latar Mewah & Suara Notifikasi */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tampilan & Background Botani */}
        <section className="ryani-surface border border-[#E6E0D6] rounded-lg p-6 space-y-4">
          <div className="flex items-start gap-3 pb-3 border-b border-[#E6E0D6]">
            <Flower2 className="w-5 h-5 text-[#B08D57] mt-0.5 shrink-0" />
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                Tampilan &amp; Background Mewah
              </h2>
              <p className="text-xs text-[#6B6560] mt-0.5 leading-relaxed">
                Sesuaikan nuansa latar belakang editorial butik RYANI. Otomatis tersembunyi saat
                mencetak struk atau PDF A4.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-medium text-[#44403C]">Gaya Latar Belakang</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { id: 'none', label: 'Polos Warm Ivory' },
                  { id: 'botanical', label: 'Motif Bunga Lembut' },
                  { id: 'gold-lines', label: 'Ornamen Garis Emas' },
                ] as { id: BackgroundStyle; label: string }[]
              ).map((opt) => {
                const active = (state.settings.backgroundStyle ?? 'botanical') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateSettings({ backgroundStyle: opt.id })}
                    className={`px-3 py-2.5 text-xs font-medium rounded-md border text-center transition-colors ${
                      active
                        ? 'bg-[#1C1917] text-white border-[#1C1917]'
                        : 'bg-[#FAF8F5] text-[#1C1917] border-[#E6E0D6] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {state.settings.backgroundStyle !== 'none' && (
            <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#44403C]">Kepekatan Motif Latar</span>
                <span className="font-semibold tabular-nums text-[#1C1917]">
                  {Math.round((state.settings.backgroundOpacity ?? 0.18) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={40}
                step={1}
                value={Math.round((state.settings.backgroundOpacity ?? 0.18) * 100)}
                onChange={(e) =>
                  updateSettings({ backgroundOpacity: Number(e.target.value) / 100 })
                }
                className="w-full accent-[#B08D57]"
              />
            </div>
          )}
        </section>

        {/* Suara Notifikasi Interaktif */}
        <section className="ryani-surface border border-[#E6E0D6] rounded-lg p-6 space-y-4">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E6E0D6]">
            <div className="flex items-start gap-3">
              <Volume2 className="w-5 h-5 text-[#B08D57] mt-0.5 shrink-0" />
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  Suara Notifikasi Sistem
                </h2>
                <p className="text-xs text-[#6B6560] mt-0.5 leading-relaxed">
                  Efek suara elegan khusus untuk tiap aksi (kasir ka-ching, tambah stok, transfer,
                  sinkronisasi, &amp; peringatan).
                </p>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={state.settings.soundEnabled ?? true}
                onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
                className="rounded border-[#D6CFC5] accent-[#1C1917]"
              />
              <span className="text-xs font-semibold text-[#1C1917]">
                {state.settings.soundEnabled ?? true ? 'Aktif' : 'Senyap'}
              </span>
            </label>
          </div>

          <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#44403C]">Volume Suara</span>
              <span className="font-semibold tabular-nums text-[#1C1917]">
                {Math.round((state.settings.soundVolume ?? 0.6) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              disabled={!(state.settings.soundEnabled ?? true)}
              value={Math.round((state.settings.soundVolume ?? 0.6) * 100)}
              onChange={(e) => updateSettings({ soundVolume: Number(e.target.value) / 100 })}
              className="w-full accent-[#B08D57] disabled:opacity-40"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-[11px] font-medium text-[#6B6560]">
              Uji Coba Suara per Aksi:
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={playPosCashRegisterSound}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E6E0D6] hover:bg-[#F5EFE6] rounded-md"
              >
                Kasir (Ka-Ching)
              </button>
              <button
                type="button"
                onClick={playInventoryAddSound}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E6E0D6] hover:bg-[#F5EFE6] rounded-md"
              >
                Stok Masuk
              </button>
              <button
                type="button"
                onClick={playTransferBellSound}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E6E0D6] hover:bg-[#F5EFE6] rounded-md"
              >
                Kirim Mitra / Event
              </button>
              <button
                type="button"
                onClick={playConfirmSyncSound}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E6E0D6] hover:bg-[#F5EFE6] rounded-md"
              >
                Retur / Sinkron
              </button>
              <button
                type="button"
                onClick={playErrorAlertSound}
                className="px-3 py-1.5 text-xs font-medium bg-[#FDF4F4] text-[#9F5A62] border border-[#EBCFD1] hover:bg-[#F9E8E8] rounded-md"
              >
                Peringatan / Sandi
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Pengaturan Logo RYaNi & Watermark Cetakan (Struk Thermal & PDF A4) */}
      <section className="ryani-surface border border-[#E6E0D6] rounded-lg p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6E0D6]">
          <div className="flex items-start gap-3">
            <Printer className="w-5 h-5 text-[#B08D57] mt-0.5 shrink-0" />
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                Identitas Logo RYaNi &amp; Watermark Cetakan
              </h2>
              <p className="text-xs text-[#6B6560] mt-0.5 leading-relaxed">
                Atur tampilan logo hemat tinta dan watermark halus &ldquo;RYaNi&rdquo; pada struk
                thermal (58mm/80mm) maupun laporan PDF A4. Motif latar belakang layar tetap otomatis
                disembunyikan saat mencetak.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Saklar per Jenis Cetakan & Opasitas */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-4 space-y-3">
              <span className="block text-xs font-semibold text-[#1C1917]">
                Tampilkan Logo RYaNi Saat Cetak
              </span>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.settings.showLogoOnReceipt ?? true}
                  onChange={(e) => updateSettings({ showLogoOnReceipt: e.target.checked })}
                  className="rounded border-[#D6CFC5] accent-[#1C1917]"
                />
                <span className="text-xs text-[#44403C]">
                  Tampilkan Logo RYaNi pada <strong>Struk Thermal (58mm &amp; 80mm)</strong>
                </span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.settings.showLogoOnReport ?? true}
                  onChange={(e) => updateSettings({ showLogoOnReport: e.target.checked })}
                  className="rounded border-[#D6CFC5] accent-[#1C1917]"
                />
                <span className="text-xs text-[#44403C]">
                  Tampilkan Logo RYaNi pada{' '}
                  <strong>Laporan PDF A4 (Stok, Mutasi &amp; Penjualan)</strong>
                </span>
              </label>
            </div>

            <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-4 space-y-3">
              <span className="block text-xs font-semibold text-[#1C1917]">
                Tampilkan Watermark Halus &ldquo;RYaNi&rdquo; Saat Cetak
              </span>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.settings.showWatermarkOnReceipt ?? true}
                  onChange={(e) => updateSettings({ showWatermarkOnReceipt: e.target.checked })}
                  className="rounded border-[#D6CFC5] accent-[#1C1917]"
                />
                <span className="text-xs text-[#44403C]">
                  Tampilkan Watermark pada <strong>Struk Thermal (58mm &amp; 80mm)</strong>
                </span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.settings.showWatermarkOnReport ?? true}
                  onChange={(e) => updateSettings({ showWatermarkOnReport: e.target.checked })}
                  className="rounded border-[#D6CFC5] accent-[#1C1917]"
                />
                <span className="text-xs text-[#44403C]">
                  Tampilkan Watermark pada{' '}
                  <strong>Laporan PDF A4 (Stok, Mutasi &amp; Penjualan)</strong>
                </span>
              </label>

              <div className="pt-2 border-t border-[#E6E0D6] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#44403C]">
                    Tingkat Transparansi / Opasitas Watermark
                  </span>
                  <span className="font-semibold tabular-nums text-[#1C1917]">
                    {Math.round((state.settings.printWatermarkOpacity ?? 0.08) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={25}
                  step={1}
                  disabled={
                    !(state.settings.showWatermarkOnReceipt ?? true) &&
                    !(state.settings.showWatermarkOnReport ?? true)
                  }
                  value={Math.round((state.settings.printWatermarkOpacity ?? 0.08) * 100)}
                  onChange={(e) =>
                    updateSettings({ printWatermarkOpacity: Number(e.target.value) / 100 })
                  }
                  className="w-full accent-[#B08D57] disabled:opacity-40"
                />
                <p className="text-[11px] text-[#6B6560]">
                  Rekomendasi 6%–10% agar watermark tampak elegan di latar kertas terang tanpa
                  mengganggu keterbacaan angka, tabel, atau nominal transaksi.
                </p>
              </div>
            </div>
          </div>

          {/* Pratinjau Logo & Watermark di Kertas Terang */}
          <div className="lg:col-span-5 space-y-3">
            <span className="block text-xs font-medium text-[#44403C]">
              Pratinjau Emblem Bawaan di Atas Kertas Terang
            </span>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white border border-[#E6E0D6] rounded-md p-4 text-center space-y-2">
                <span className="text-[10.5px] font-medium text-[#6B6560] block">
                  Mode PDF A4 (Editorial)
                </span>
                <div className="flex items-center justify-center py-2">
                  <RyaniBrandMark variant="editorial" className="h-14 w-auto" />
                </div>
              </div>
              <div className="bg-white border border-[#E6E0D6] rounded-md p-4 text-center space-y-2">
                <span className="text-[10.5px] font-medium text-[#6B6560] block">
                  Mode Thermal (Hemat Tinta)
                </span>
                <div className="flex items-center justify-center py-2">
                  <RyaniBrandMark variant="thermal" className="h-14 w-auto" />
                </div>
              </div>
            </div>

            {/* Simulasi Mini Keterbacaan Teks di Atas Watermark */}
            <div className="relative overflow-hidden bg-white border border-[#E6E0D6] rounded-md p-4">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
                style={{ opacity: state.settings.printWatermarkOpacity ?? 0.08 }}
              >
                <div className="-rotate-12">
                  <RyaniBrandMark variant="watermark" className="h-24 w-auto" title="" />
                </div>
              </div>
              <div className="relative z-10 space-y-1 text-xs">
                <div className="font-semibold text-[#1C1917]">
                  Simulasi Keterbacaan Cetakan &amp; Watermark
                </div>
                <div className="flex justify-between text-[#44403C] tabular-nums">
                  <span>Kaftan Sutra Amara (1 pcs)</span>
                  <span className="font-semibold text-[#1C1917]">Rp 1.850.000</span>
                </div>
                <div className="flex justify-between text-[#937343] tabular-nums">
                  <span>Diskon (Nominal)</span>
                  <span>-Rp 150.000</span>
                </div>
                <div className="flex justify-between font-bold text-[#1C1917] pt-1 border-t border-dashed border-[#E6E0D6] tabular-nums">
                  <span>TOTAL BAYAR</span>
                  <span>Rp 1.700.000</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pengaturan 4 Kata Sandi Otorisasi */}
      <section className="ryani-surface border border-[#E6E0D6] rounded-lg p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6E0D6]">
          <div className="flex items-start gap-3">
            <KeyRound className="w-5 h-5 text-[#B08D57] mt-0.5 shrink-0" />
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                Pengaturan Kata Sandi Aksi Database &amp; Demo
              </h2>
              <p className="text-xs text-[#6B6560] mt-0.5 leading-relaxed">
                Atur 4 kata sandi berbeda untuk masing-masing tombol kritis agar tidak terpicu
                secara tidak sengaja.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setPasswordsForm(DEFAULT_ACTION_PASSWORDS);
              setPasswordFormError(null);
            }}
            className="text-xs font-medium text-[#937343] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Isi Kata Sandi Default
          </button>
        </div>

        <form onSubmit={handleSavePasswords} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {passwordFieldsMeta.map((item) => (
              <div key={item.key} className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-3.5">
                <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                  {item.label}
                </label>
                <p className="text-[11px] text-[#6B6560] mb-2">{item.hint}</p>
                <div className="relative">
                  <input
                    type={visiblePasswords[item.key] ? 'text' : 'password'}
                    value={passwordsForm[item.key]}
                    onChange={(e) =>
                      setPasswordsForm((prev) => ({ ...prev, [item.key]: e.target.value }))
                    }
                    className="w-full pl-3 pr-10 py-2 text-sm font-mono bg-white border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                  />
                  <button
                    type="button"
                    onClick={() => togglePasswordVisibility(item.key)}
                    aria-label={
                      visiblePasswords[item.key] ? 'Sembunyikan sandi' : 'Tampilkan sandi'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B6560] hover:text-[#1C1917]"
                  >
                    {visiblePasswords[item.key] ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {passwordFormError && (
            <div
              role="alert"
              className="rounded-md border border-[#EBCFD1] bg-[#FDF4F4] px-3.5 py-2.5 text-xs font-medium text-[#83434B] flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{passwordFormError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-[#6B6560]">
              Catatan: Keempat kata sandi wajib diisi dan harus berbeda satu sama lain.
            </p>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md whitespace-nowrap shrink-0"
            >
              Simpan Kata Sandi Aksi
            </button>
          </div>
        </form>
      </section>

      {/* Modal Panduan & Kode Lengkap Code.gs */}
      <Modal
        isOpen={isScriptModalOpen}
        onClose={() => setIsScriptModalOpen(false)}
        title="Panduan & Kode Backend Google Apps Script (Code.gs)"
        subtitle="Otomatis membuat & menambah kolom baru pada 9 sheet (Inventory_Ryani, Master_Mitra, Stok_Mitra, Event_List, Stok_Event, Transaksi_Penjualan, Riwayat_Mutasi, Master_Kasir, Pengaturan_Butik) tanpa menghapus data lama."
        maxWidthClass="max-w-3xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsScriptModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5]"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md"
            >
              {copiedScript ? (
                <>
                  <Check className="w-4 h-4 text-[#B08D57]" />
                  <span>Kode Disalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-[#B08D57]" />
                  <span>Salin Kode Code.gs</span>
                </>
              )}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="bg-[#FAF8F5] border border-[#E6E0D6] rounded-md p-4 text-xs text-[#44403C] space-y-1.5 leading-relaxed">
            <p className="font-semibold text-[#1C1917]">
              Langkah Pemasangan / Pembaruan di Google Sheets:
            </p>
            <ol className="list-decimal list-inside space-y-1">
              <li>
                Buka Google Spreadsheet Anda &gt; menu <strong>Ekstensi (Extensions)</strong> &gt;{' '}
                <strong>Apps Script</strong>.
              </li>
              <li>
                Ganti isi file <code>Code.gs</code> dengan seluruh kode terbaru di bawah ini dan
                simpan.
              </li>
              <li>
                Klik <strong>Terapkan (Deploy)</strong> &gt; <strong>Kelola deployment</strong>{' '}
                (atau Deployment baru) &gt; pilih versi baru &gt; <strong>Terapkan</strong>.
              </li>
              <li>
                Pastikan akses disetel ke <strong>Siapa saja (Anyone)</strong>.
              </li>
              <li>
                Klik <strong>Uji Koneksi</strong> pada halaman Pengaturan: script akan otomatis
                menambahkan sheet <code>Master_Mitra</code>, <code>Pengaturan_Butik</code>, serta
                kolom retur/tanggal baru tanpa menghapus data lama.
              </li>
            </ol>
          </div>

          <div className="relative">
            <pre className="bg-[#1C1917] text-[#FAF8F5] text-[11px] font-mono p-4 rounded-md overflow-x-auto max-h-[380px] leading-relaxed">
              <code>{GOOGLE_APPS_SCRIPT_CODE}</code>
            </pre>
          </div>
        </div>
      </Modal>

      {/* Modal Verifikasi Kata Sandi untuk 4 Aksi Kritis */}
      <PasswordActionModal
        action={pendingAction}
        targetUrl={gasUrlInput.trim()}
        hasUnsyncedChanges={hasUnsyncedChanges}
        isSubmitting={isSyncing}
        errorMessage={modalError}
        onClose={() => {
          if (!isSyncing) {
            setPendingAction(null);
            setModalError(null);
          }
        }}
        onConfirm={handleConfirmProtectedAction}
      />
    </div>
  );
};
