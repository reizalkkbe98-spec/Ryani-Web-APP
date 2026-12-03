import React, { useEffect, useState } from 'react';
import {
  CreditCard,
  Edit3,
  Plus,
  Save,
  Store,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Modal } from '../components/ui/Modal';
import { DEFAULT_PAYMENT_METHOD_CONFIGS } from '../constants/seedData';
import { useStore } from '../context/StoreContext';
import { Cashier, Partner, PaymentMethodConfig } from '../types';
import { playConfirmSyncSound } from '../utils/sound';

type MasterTab = 'partners' | 'cashiers' | 'payments';

export const CashiersPage: React.FC = () => {
  const {
    state,
    addPartner,
    updatePartner,
    addCashier,
    updateCashier,
    deleteCashier,
    updateSettings,
    addToast,
  } = useStore();

  const [activeTab, setActiveTab] = useState<MasterTab>('partners');

  // Partner Modal State
  const [isPartnerOpen, setIsPartnerOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<Partner | null>(null);
  const [kodeMitra, setKodeMitra] = useState('');
  const [namaMitra, setNamaMitra] = useState('');
  const [kontakMitra, setKontakMitra] = useState('');
  const [catatanMitra, setCatatanMitra] = useState('');
  const [aktifMitra, setAktifMitra] = useState(true);

  // Cashier Modal State
  const [isCashierOpen, setIsCashierOpen] = useState(false);
  const [editingCashier, setEditingCashier] = useState<Cashier | null>(null);
  const [kodeKasir, setKodeKasir] = useState('');
  const [namaKasir, setNamaKasir] = useState('');
  const [aktifKasir, setAktifKasir] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Cashier | null>(null);

  // Payment Method Configs State
  const [paymentDraft, setPaymentDraft] = useState<PaymentMethodConfig[]>(
    () => state.settings.paymentMethodConfigs || DEFAULT_PAYMENT_METHOD_CONFIGS
  );

  useEffect(() => {
    setPaymentDraft(state.settings.paymentMethodConfigs || DEFAULT_PAYMENT_METHOD_CONFIGS);
  }, [state.settings.paymentMethodConfigs]);

  // Partner Handlers
  const openAddPartner = () => {
    setEditingPartner(null);
    setKodeMitra(`M${String(state.partners.length + 1).padStart(2, '0')}`);
    setNamaMitra('');
    setKontakMitra('');
    setCatatanMitra('');
    setAktifMitra(true);
    setIsPartnerOpen(true);
  };

  const openEditPartner = (partner: Partner) => {
    setEditingPartner(partner);
    setKodeMitra(partner.kodeMitra);
    setNamaMitra(partner.namaMitra);
    setKontakMitra(partner.kontak || '');
    setCatatanMitra(partner.catatan || '');
    setAktifMitra(partner.aktif);
    setIsPartnerOpen(true);
  };

  const handlePartnerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingPartner) {
      const res = updatePartner(editingPartner.id, {
        kodeMitra,
        namaMitra,
        kontak: kontakMitra,
        catatan: catatanMitra,
        aktif: aktifMitra,
      });
      if (res.success) {
        playConfirmSyncSound();
        addToast({ type: 'success', title: 'Mitra Diperbarui', description: res.message });
        setIsPartnerOpen(false);
      } else {
        addToast({ type: 'error', title: 'Gagal Memperbarui Mitra', description: res.message });
      }
    } else {
      const res = addPartner({
        kodeMitra,
        namaMitra,
        kontak: kontakMitra,
        catatan: catatanMitra,
        aktif: aktifMitra,
      });
      if (res.success) {
        playConfirmSyncSound();
        addToast({ type: 'success', title: 'Mitra Ditambahkan', description: res.message });
        setIsPartnerOpen(false);
      } else {
        addToast({ type: 'error', title: 'Gagal Menambahkan Mitra', description: res.message });
      }
    }
  };

  // Cashier Handlers
  const openAddCashier = () => {
    setEditingCashier(null);
    setKodeKasir(`K${String(state.cashiers.length + 1).padStart(2, '0')}`);
    setNamaKasir('');
    setAktifKasir(true);
    setIsCashierOpen(true);
  };

  const openEditCashier = (cashier: Cashier) => {
    setEditingCashier(cashier);
    setKodeKasir(cashier.kodeKasir);
    setNamaKasir(cashier.namaKasir);
    setAktifKasir(cashier.aktif);
    setIsCashierOpen(true);
  };

  const handleCashierSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingCashier) {
      const res = updateCashier(editingCashier.id, {
        kodeKasir,
        namaKasir,
        aktif: aktifKasir,
      });
      if (res.success) {
        playConfirmSyncSound();
        addToast({ type: 'success', title: 'Kasir Diperbarui', description: res.message });
        setIsCashierOpen(false);
      } else {
        addToast({ type: 'error', title: 'Gagal Memperbarui', description: res.message });
      }
    } else {
      const res = addCashier({ kodeKasir, namaKasir, aktif: aktifKasir });
      if (res.success) {
        playConfirmSyncSound();
        addToast({ type: 'success', title: 'Kasir Ditambahkan', description: res.message });
        setIsCashierOpen(false);
      } else {
        addToast({ type: 'error', title: 'Gagal Menambahkan', description: res.message });
      }
    }
  };

  // Payment Config Handlers
  const togglePaymentMethodActive = (idx: number) => {
    const current = paymentDraft[idx];
    if (!current) return;
    const activeCount = paymentDraft.filter((p) => p.aktif).length;
    if (current.aktif && activeCount <= 1) {
      addToast({
        type: 'error',
        title: 'Minimal 1 Metode Aktif',
        description: 'Setidaknya satu metode pembayaran wajib aktif untuk mengoperasikan Kasir (POS).',
      });
      return;
    }
    setPaymentDraft((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, aktif: !item.aktif } : item))
    );
  };

  const handleSavePaymentConfigs = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentDraft.some((p) => p.aktif)) {
      addToast({
        type: 'error',
        title: 'Validasi Pembayaran',
        description: 'Minimal satu metode pembayaran harus berstatus aktif.',
      });
      return;
    }
    updateSettings({ paymentMethodConfigs: paymentDraft });
    playConfirmSyncSound();
    addToast({
      type: 'success',
      title: 'Metode Pembayaran Disimpan',
      description: 'Pengaturan metode pembayaran aktif dan catatan rekening/EDC siap digunakan di Kasir.',
    });
  };

  const activePartnerCount = state.partners.filter((p) => p.aktif).length;
  const activeCashierCount = state.cashiers.filter((c) => c.aktif).length;
  const activePaymentCount = paymentDraft.filter((p) => p.aktif).length;

  return (
    <div className="space-y-6">
      {/* Sub-Tabs Master */}
      <div className="inline-flex flex-wrap p-1 bg-[#FFFCF7] border border-[#E6E0D6] rounded-lg gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('partners')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'partners'
              ? 'bg-[#1C1917] text-white'
              : 'text-[#6B6560] hover:text-[#1C1917]'
          }`}
        >
          <Store className="w-4 h-4 text-[#B08D57]" />
          <span>Master Mitra ({activePartnerCount}/{state.partners.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('cashiers')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'cashiers'
              ? 'bg-[#1C1917] text-white'
              : 'text-[#6B6560] hover:text-[#1C1917]'
          }`}
        >
          <UserCheck className="w-4 h-4 text-[#B08D57]" />
          <span>Master Kasir ({activeCashierCount}/{state.cashiers.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('payments')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'payments'
              ? 'bg-[#1C1917] text-white'
              : 'text-[#6B6560] hover:text-[#1C1917]'
          }`}
        >
          <CreditCard className="w-4 h-4 text-[#B08D57]" />
          <span>Metode Pembayaran ({activePaymentCount}/4)</span>
        </button>
      </div>

      {/* TAB 1: MASTER MITRA */}
      {activeTab === 'partners' && (
        <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E6E0D6]">
            <div className="flex items-center gap-2.5">
              <Store className="w-4 h-4 text-[#B08D57]" />
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  Daftar Master Mitra Konsinyasi
                </h2>
                <p className="text-xs text-[#6B6560] tabular-nums">
                  {activePartnerCount} mitra aktif · {state.partners.length} total mitra terdaftar
                  (otomatis terhubung ke Stok Mitra, POS &amp; Laporan).
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openAddPartner}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <UserPlus className="w-4 h-4 text-[#B08D57]" />
              <span>Tambah Mitra Baru</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            {state.partners.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#6B6560]">
                Belum ada mitra terdaftar.
              </div>
            ) : (
              <table className="w-full text-sm border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                    <th className="py-3 pr-3 text-left font-medium">Kode</th>
                    <th className="py-3 px-3 text-left font-medium">Nama Mitra</th>
                    <th className="py-3 px-3 text-left font-medium">Kontak</th>
                    <th className="py-3 px-3 text-left font-medium">Catatan</th>
                    <th className="py-3 px-3 text-left font-medium">Status</th>
                    <th className="py-3 pl-3 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E0D6]">
                  {state.partners.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAF8F5]/80">
                      <td className="py-3 pr-3 font-mono text-xs font-semibold text-[#1C1917]">
                        {p.kodeMitra}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#1C1917]">{p.namaMitra}</td>
                      <td className="py-3 px-3 text-xs text-[#44403C]">{p.kontak || '-'}</td>
                      <td className="py-3 px-3 text-xs text-[#6B6560] max-w-[240px] truncate">
                        {p.catatan || '-'}
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => updatePartner(p.id, { aktif: !p.aktif })}
                          className={`text-xs font-semibold hover:underline ${
                            p.aktif ? 'text-[#15803D]' : 'text-[#9F5A62]'
                          }`}
                        >
                          {p.aktif ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEditPartner(p)}
                          title="Edit Mitra"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1C1917] bg-[#FAF8F5] border border-[#E6E0D6] hover:bg-[#F5EFE6] rounded-md"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#B08D57]" />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MASTER KASIR */}
      {activeTab === 'cashiers' && (
        <div className="ryani-surface border border-[#E6E0D6] rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E6E0D6]">
            <div className="flex items-center gap-2.5">
              <UserCheck className="w-4 h-4 text-[#B08D57]" />
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  Daftar Master Kasir
                </h2>
                <p className="text-xs text-[#6B6560] tabular-nums">
                  {activeCashierCount} kasir aktif · {state.cashiers.length} total terdaftar
                  (terhubung ke POS &amp; Laporan).
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openAddCashier}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4 text-[#B08D57]" />
              <span>Tambah Kasir</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            {state.cashiers.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#6B6560]">
                Belum ada data kasir terdaftar. Tambahkan kasir pertama untuk mengoperasikan POS.
              </div>
            ) : (
              <table className="w-full text-sm border-collapse min-w-[540px]">
                <thead>
                  <tr className="border-b border-[#E6E0D6] text-xs text-[#6B6560]">
                    <th className="py-3 pr-3 text-left font-medium">ID Kasir</th>
                    <th className="py-3 px-3 text-left font-medium">Nama Kasir</th>
                    <th className="py-3 px-3 text-left font-medium">Status</th>
                    <th className="py-3 pl-3 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E0D6]">
                  {state.cashiers.map((c) => (
                    <tr key={c.id} className="hover:bg-[#FAF8F5]/80">
                      <td className="py-3 pr-3 font-mono text-xs font-semibold text-[#1C1917]">
                        {c.kodeKasir}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#1C1917]">{c.namaKasir}</td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => updateCashier(c.id, { aktif: !c.aktif })}
                          className={`text-xs font-semibold hover:underline ${
                            c.aktif ? 'text-[#15803D]' : 'text-[#9F5A62]'
                          }`}
                        >
                          {c.aktif
                            ? 'Aktif (klik untuk nonaktifkan)'
                            : 'Nonaktif (klik untuk aktifkan)'}
                        </button>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditCashier(c)}
                            title="Edit Kasir"
                            className="p-2 text-[#6B6560] hover:text-[#1C1917] hover:bg-[#FAF8F5] rounded-md"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(c)}
                            title="Hapus Kasir"
                            className="p-2 text-[#6B6560] hover:text-[#9F5A62] hover:bg-[#FDF4F4] rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: METODE PEMBAYARAN */}
      {activeTab === 'payments' && (
        <form
          onSubmit={handleSavePaymentConfigs}
          className="ryani-surface border border-[#E6E0D6] rounded-lg p-6 space-y-5 max-w-4xl"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E6E0D6]">
            <div className="flex items-start gap-2.5">
              <CreditCard className="w-5 h-5 text-[#B08D57] mt-0.5 shrink-0" />
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  Pengaturan Metode Pembayaran Kasir (POS)
                </h2>
                <p className="text-xs text-[#6B6560] mt-0.5 leading-relaxed">
                  Aktifkan atau nonaktifkan kanal pembayaran serta tambahkan informasi rekening atau
                  instruksi kasir yang tampil langsung saat transaksi di POS.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {paymentDraft.map((item, idx) => (
              <div
                key={item.method}
                className={`rounded-lg border p-4 space-y-3 transition-colors ${
                  item.aktif
                    ? 'bg-white border-[#E6E0D6]'
                    : 'bg-[#FAF8F5]/70 border-[#E6E0D6] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-sm text-[#1C1917]">{item.method}</span>
                  <button
                    type="button"
                    onClick={() => togglePaymentMethodActive(idx)}
                    className={`px-3 py-1 text-xs font-semibold rounded-md border transition-colors ${
                      item.aktif
                        ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                        : 'bg-[#FDF4F4] border-[#EBCFD1] text-[#9F5A62]'
                    }`}
                  >
                    {item.aktif ? 'Aktif di POS' : 'Nonaktif'}
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#6B6560] mb-1">
                    Keterangan / Info Rekening / Panduan Kasir
                  </label>
                  <input
                    type="text"
                    value={item.keterangan}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPaymentDraft((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, keterangan: val } : p))
                      );
                    }}
                    placeholder="Misal: BCA 8810-221-900 a.n. RYANI Boutique"
                    className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md transition-colors"
            >
              <Save className="w-4 h-4 text-[#B08D57]" />
              <span>Simpan Metode Pembayaran</span>
            </button>
          </div>
        </form>
      )}

      {/* Modal Tambah / Edit Mitra */}
      <Modal
        isOpen={isPartnerOpen}
        onClose={() => setIsPartnerOpen(false)}
        title={editingPartner ? 'Edit Informasi Mitra' : 'Tambah Mitra Baru'}
        subtitle="Mitra aktif otomatis tersedia di halaman Stok Mitra, Kasir (POS), dan Laporan."
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsPartnerOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5]"
            >
              Batal
            </button>
            <button
              type="submit"
              form="master-partner-form"
              className="px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md"
            >
              {editingPartner ? 'Simpan Perubahan' : 'Tambahkan Mitra'}
            </button>
          </>
        }
      >
        <form id="master-partner-form" onSubmit={handlePartnerSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">Kode Mitra</label>
              <input
                type="text"
                required
                value={kodeMitra}
                onChange={(e) => setKodeMitra(e.target.value)}
                placeholder="M03"
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-[#44403C] mb-1.5">Nama Mitra</label>
              <input
                type="text"
                required
                value={namaMitra}
                onChange={(e) => setNamaMitra(e.target.value)}
                placeholder="Misal: Galeri Kemang"
                className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Kontak / WhatsApp (Opsional)
            </label>
            <input
              type="text"
              value={kontakMitra}
              onChange={(e) => setKontakMitra(e.target.value)}
              placeholder="Misal: 0812-3456-7890"
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Catatan (Opsional)
            </label>
            <input
              type="text"
              value={catatanMitra}
              onChange={(e) => setCatatanMitra(e.target.value)}
              placeholder="Misal: Konsinyasi Koleksi Lebaran"
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>

          <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={aktifMitra}
              onChange={(e) => setAktifMitra(e.target.checked)}
              className="rounded border-[#D6CFC5] accent-[#1C1917]"
            />
            <span className="text-sm text-[#1C1917]">Status Aktif (tersedia di POS &amp; kirim stok)</span>
          </label>
        </form>
      </Modal>

      {/* Modal Tambah / Edit Kasir */}
      <Modal
        isOpen={isCashierOpen}
        onClose={() => setIsCashierOpen(false)}
        title={editingCashier ? 'Edit Data Kasir' : 'Tambah Kasir Baru'}
        subtitle="Kasir berstatus Aktif akan otomatis muncul di halaman Kasir (POS)."
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsCashierOpen(false)}
              className="px-4 py-2 text-sm font-medium text-[#1C1917] bg-white border border-[#E6E0D6] rounded-md hover:bg-[#FAF8F5]"
            >
              Batal
            </button>
            <button
              type="submit"
              form="cashier-form"
              className="px-5 py-2 text-sm font-medium text-white bg-[#1C1917] hover:bg-[#332E2A] rounded-md"
            >
              {editingCashier ? 'Simpan Perubahan' : 'Tambahkan Kasir'}
            </button>
          </>
        }
      >
        <form id="cashier-form" onSubmit={handleCashierSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">ID Kasir</label>
            <input
              type="text"
              required
              value={kodeKasir}
              onChange={(e) => setKodeKasir(e.target.value)}
              placeholder="Misal: K05"
              className="w-full px-3 py-2 text-sm font-mono bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#44403C] mb-1.5">
              Nama Lengkap Kasir
            </label>
            <input
              type="text"
              required
              value={namaKasir}
              onChange={(e) => setNamaKasir(e.target.value)}
              placeholder="Misal: Shafira Putri"
              className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E6E0D6] rounded-md focus:outline-none focus:border-[#B08D57]"
            />
          </div>

          <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={aktifKasir}
              onChange={(e) => setAktifKasir(e.target.checked)}
              className="rounded border-[#D6CFC5] accent-[#1C1917]"
            />
            <span className="text-sm text-[#1C1917]">Status Aktif (dapat bertugas di kasir)</span>
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const res = deleteCashier(deleteTarget.id);
          if (res.success) {
            playConfirmSyncSound();
            addToast({ type: 'success', title: 'Kasir Dihapus', description: res.message });
          }
        }}
        title="Hapus Data Kasir"
        message={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus "${deleteTarget.namaKasir}" (${deleteTarget.kodeKasir}) dari Master Kasir? Riwayat transaksi lama tetap tersimpan.`
            : ''
        }
        confirmLabel="Ya, Hapus Kasir"
        tone="danger"
      />
    </div>
  );
};
