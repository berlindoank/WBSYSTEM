import React, { useState } from 'react';
import { Building2, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { CompanyProfile } from '../types';
import { authFetch } from '../utils/authClient';

interface CompanySettingsViewProps {
  companies: CompanyProfile[];
  onRefresh: () => Promise<void> | void;
}

export const CompanySettingsView: React.FC<CompanySettingsViewProps> = ({
  companies,
  onRefresh,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<CompanyProfile | null>(null);
  const [name, setName] = useState('');
  const [unitName, setUnitName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [isDefault, setIsDefault] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeDefault = companies.find((c) => c.isDefault) || companies[0] || null;

  const openCreateModal = () => {
    setEditingCompany(null);
    setName('');
    setUnitName('');
    setAddress('');
    setPhone('');
    setIsDefault(true);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (company: CompanyProfile) => {
    setEditingCompany(company);
    setName(company.name);
    setUnitName(company.unitName);
    setAddress(company.address);
    setPhone(company.phone);
    setIsDefault(company.isDefault);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !address.trim()) {
      setErrorMsg('Nama perusahaan dan alamat wajib diisi.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const endpoint = editingCompany
        ? `/api/companies/${encodeURIComponent(editingCompany.id)}`
        : '/api/companies';
      const method = editingCompany ? 'PATCH' : 'POST';

      const res = await authFetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          unitName: unitName.trim(),
          address: address.trim(),
          phone: phone.trim(),
          isDefault,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan data perusahaan.');
      }

      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data perusahaan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (company: CompanyProfile) => {
    setErrorMsg(null);
    const res = await authFetch(`/api/companies/${encodeURIComponent(company.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isDefault: true }),
    });
    if (res.ok) {
      await onRefresh();
    }
  };

  const handleDelete = async (company: CompanyProfile) => {
    setErrorMsg(null);
    const res = await authFetch(`/api/companies/${encodeURIComponent(company.id)}`, {
      method: 'DELETE',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(data.error || 'Gagal menghapus perusahaan.');
      return;
    }
    await onRefresh();
  };

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="bg-slate-900 text-white rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-slate-800">
        <div>
          <h2 className="text-base font-bold tracking-tight text-white">
            Profil Perusahaan & Kop Tiket Timbangan
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Tambahkan atau ubah nama perusahaan dan alamat agar tampil otomatis pada hasil cetak slip / tiket timbangan.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambah Perusahaan Baru
        </button>
      </div>

      {errorMsg && !modalOpen && (
        <div className="bg-red-700 text-white rounded-xl px-5 py-2.5 text-xs font-medium">
          {errorMsg}
        </div>
      )}

      {/* Live Preview Kop Slip Timbang */}
      {activeDefault && (
        <section className="bg-white border border-slate-300/80 rounded-xl overflow-hidden">
          <div className="bg-emerald-950 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-tight">
              Pratinjau Kop Hasil Tiket Timbang (Perusahaan Utama Aktif)
            </span>
            <button
              type="button"
              onClick={() => openEditModal(activeDefault)}
              className="px-3 py-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
              Ubah Perusahaan Utama
            </button>
          </div>
          <div className="p-4">
            <div className="bg-slate-50 border border-slate-300 rounded-lg p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="space-y-1">
                <div className="text-base font-extrabold tracking-tight text-slate-900 uppercase">
                  {activeDefault.name}
                </div>
                {activeDefault.unitName && (
                  <div className="text-xs font-semibold text-emerald-800">
                    {activeDefault.unitName}
                  </div>
                )}
                <div className="text-xs text-slate-700 max-w-xl">
                  {activeDefault.address}
                  {activeDefault.phone ? ` · Telp: ${activeDefault.phone}` : ''}
                </div>
              </div>
              <div className="sm:text-right shrink-0">
                <div className="font-mono text-sm font-bold text-slate-900">WB-YYYYMMDD-001</div>
                <div className="text-[11px] text-slate-500">Contoh Nomor Tiket Slip</div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Company List */}
      <section className="bg-white border border-slate-300/80 rounded-xl overflow-hidden">
        <div className="bg-slate-900 text-white px-4 py-2.5">
          <h3 className="text-sm font-bold tracking-tight">
            Daftar Perusahaan / Unit Jembatan Timbang ({companies.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-200">
          {companies.map((c) => (
            <div
              key={c.id}
              className="p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 hover:bg-emerald-50/40 transition-colors"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Building2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="font-bold text-sm text-slate-900">{c.name}</span>
                  {c.isDefault && (
                    <span className="text-[11px] font-bold text-white bg-emerald-700 px-2 py-0.5 rounded inline-flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      Utama di Tiket
                    </span>
                  )}
                </div>
                {c.unitName && (
                  <div className="text-xs font-semibold text-slate-700 pl-6">
                    {c.unitName}
                  </div>
                )}
                <div className="text-xs text-slate-600 pl-6 break-words">
                  {c.address}
                  {c.phone ? ` · Telp: ${c.phone}` : ''}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 pl-6 lg:pl-0">
                {!c.isDefault && (
                  <button
                    type="button"
                    onClick={() => void handleSetDefault(c)}
                    className="px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg cursor-pointer"
                  >
                    Jadikan Utama
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEditModal(c)}
                  className="px-3 py-1.5 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-lg inline-flex items-center gap-1 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  Edit
                </button>
                {companies.length > 1 && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(c)}
                    className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                    title="Hapus perusahaan"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Modal Tambah / Edit Perusahaan */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900">
                {editingCompany ? 'Ubah Data Perusahaan' : 'Tambah Perusahaan Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Nama Perusahaan *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: PT Sawit Makmur Sejahtera"
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Nama Unit / Pabrik / Cabang (Opsional)
                </label>
                <input
                  value={unitName}
                  onChange={(e) => setUnitName(e.target.value)}
                  placeholder="Contoh: PKS Sei Rokan · Jembatan Timbang 01"
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Alamat Perusahaan *
                </label>
                <textarea
                  required
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Contoh: Jl. Lintas Timur Km. 35, Desa Lubuk Batu, Kab. Indragiri Hulu, Riau"
                  className="w-full p-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  No. Telepon / Kontak Perusahaan
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Contoh: (0762) 411-889 / 0812-xxxx-xxxx"
                  className="w-full h-10 px-3 font-mono text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-700"
                />
                <span className="text-slate-700">
                  Jadikan perusahaan utama default untuk tiket timbang baru
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : editingCompany ? 'Simpan Perubahan' : 'Simpan Perusahaan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
