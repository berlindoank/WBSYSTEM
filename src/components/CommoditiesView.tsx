import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { CommodityCategory, CommodityConfig } from '../types';
import { formatCurrencyRp, formatNumber } from '../utils/calculations';
import { authFetch } from '../utils/authClient';

interface CommoditiesViewProps {
  commodities: CommodityConfig[];
  onRefresh: () => Promise<void> | void;
}

const CATEGORIES: CommodityCategory[] = [
  'Sawit',
  'CPO & Turunan',
  'Karet',
  'Tambang',
  'Kayu',
  'Kertas',
  'Batu & Pasir',
  'Lainnya',
];

export const CommoditiesView: React.FC<CommoditiesViewProps> = ({ commodities, onRefresh }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CommodityCategory>('Lainnya');
  const [defaultPriceRp, setDefaultPriceRp] = useState('1500');
  const [defaultDeductionPercent, setDefaultDeductionPercent] = useState('0');
  const [supportsFruitGrading, setSupportsFruitGrading] = useState(false);
  const [supportsCpoContract, setSupportsCpoContract] = useState(false);
  const [gradesText, setGradesText] = useState('Standar, Kualitas A');
  const [saving, setSaving] = useState(false);

  const handleAddCommodity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await authFetch('/api/commodities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          category,
          defaultPriceRp: Number(defaultPriceRp) || 0,
          defaultDeductionPercent: Number(defaultDeductionPercent) || 0,
          supportsFruitGrading,
          supportsCpoContract,
          defaultGradeOptions: gradesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Gagal menambah komoditas.');
      }
      await onRefresh();
      setShowAdd(false);
      setName('');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item: CommodityConfig) => {
    const res = await authFetch(`/api/commodities/${encodeURIComponent(item.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !item.active }),
    });
    if (res.ok) {
      await onRefresh();
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-900 text-white rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-slate-800">
        <div>
          <h2 className="text-base font-bold tracking-tight text-white">Master Komoditas & Aturan Potongan</h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Kelola daftar komoditas (Sawit, CPO, Karet, Tambang, Kayu, Kertas, Batu, Pasir, dan custom) beserta harga default dan aturan sortasi.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambah Komoditas Baru
        </button>
      </div>

      <div className="bg-white border border-slate-300/80 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-900 text-slate-100">
              <tr>
                <th className="text-left font-bold px-4 py-2.5">Komoditas</th>
                <th className="text-left font-bold px-4 py-2.5">Kategori</th>
                <th className="text-left font-bold px-4 py-2.5">Modul Khusus</th>
                <th className="text-right font-bold px-4 py-2.5">Potongan Default</th>
                <th className="text-right font-bold px-4 py-2.5">Harga Default</th>
                <th className="text-right font-bold px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {commodities.map((c) => (
                <tr key={c.id} className="hover:bg-emerald-50/40">
                  <td className="px-4 py-2.5">
                    <div className="font-bold text-slate-900">{c.name}</div>
                    <div className="text-[11px] text-slate-500">{c.defaultGradeOptions.join(', ')}</div>
                  </td>
                  <td className="px-4 py-2.5 font-medium text-slate-700">{c.category}</td>
                  <td className="px-4 py-2.5 text-slate-700">
                    {[
                      c.supportsFruitGrading && 'Sortasi / Potongan Buah',
                      c.supportsCpoContract && 'Kontrak & DO CPO',
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Timbang Standar'}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-amber-700">
                    {formatNumber(c.defaultDeductionPercent, 2)}%
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">
                    {formatCurrencyRp(c.defaultPriceRp)} / kg
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => toggleActive(c)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-md cursor-pointer ${
                        c.active
                          ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                          : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                      }`}
                    >
                      {c.active ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900">Tambah Komoditas Baru</h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddCommodity} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Nama Komoditas *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Jagung Pipil / Kopra / Nikel"
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Kategori</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CommodityCategory)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg bg-white"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Harga Default (Rp/kg)</label>
                  <input
                    type="number"
                    min={0}
                    value={defaultPriceRp}
                    onChange={(e) => setDefaultPriceRp(e.target.value)}
                    className="w-full h-9 px-3 font-mono text-right border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Potongan Default (%)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.25"
                    value={defaultDeductionPercent}
                    onChange={(e) => setDefaultDeductionPercent(e.target.value)}
                    className="w-full h-9 px-3 font-mono text-right border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Pilihan Mutu (pisahkan koma)</label>
                <input
                  value={gradesText}
                  onChange={(e) => setGradesText(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={supportsFruitGrading}
                    onChange={(e) => setSupportsFruitGrading(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-700"
                  />
                  <span className="text-slate-700">Aktifkan panel Potongan Buah / Sortasi secara otomatis</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={supportsCpoContract}
                    onChange={(e) => setSupportsCpoContract(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-700"
                  />
                  <span className="text-slate-700">Aktifkan integrasi Kontrak & DO Transportir CPO</span>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Komoditas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
