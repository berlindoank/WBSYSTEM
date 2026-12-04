import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  RotateCcw,
  Save,
  Settings,
  Sliders,
} from 'lucide-react';
import type {
  AppSettings,
  BusinessPresetId,
  CommodityCategory,
  CommodityConfig,
} from '../types';
import { formatCurrencyRp } from '../utils/calculations';
import { authFetch } from '../utils/authClient';

interface AppSettingsViewProps {
  commodities: CommodityConfig[];
  settings: AppSettings;
  onSaved: () => Promise<void> | void;
  onGoToCommodities: () => void;
}

interface PresetOption {
  id: BusinessPresetId;
  title: string;
  desc: string;
  categories: CommodityCategory[] | 'ALL';
  enableCpo: boolean;
  enableRubber: boolean;
  preferredDefaultId: string;
}

const BUSINESS_PRESETS: PresetOption[] = [
  {
    id: 'multi',
    title: 'Multi-Komoditas Lengkap',
    desc: 'Semua komoditas agro, karet, tambang, kayu, kertas, batu & pasir aktif.',
    categories: 'ALL',
    enableCpo: true,
    enableRubber: true,
    preferredDefaultId: 'com-sawit-tbs',
  },
  {
    id: 'sawit_cpo',
    title: 'Khusus Pabrik Sawit (PKS & CPO)',
    desc: 'Fokus Sawit TBS, CPO & Kernel beserta modul Kontrak & DO Transportir.',
    categories: ['Sawit', 'CPO & Turunan'],
    enableCpo: true,
    enableRubber: false,
    preferredDefaultId: 'com-sawit-tbs',
  },
  {
    id: 'karet',
    title: 'Khusus Pabrik Karet (Crumb / Bokar)',
    desc: 'Fokus Karet Bokar/Lateks dengan Skema 5 Tahap & Uji Lab KKK (DRC).',
    categories: ['Karet'],
    enableCpo: false,
    enableRubber: true,
    preferredDefaultId: 'com-karet',
  },
  {
    id: 'tambang_material',
    title: 'Khusus Tambang, Batu & Pasir',
    desc: 'Fokus Batubara, Mineral, Batu Split & Pasir (Bruto–Tara & refraksi air).',
    categories: ['Tambang', 'Batu & Pasir'],
    enableCpo: false,
    enableRubber: false,
    preferredDefaultId: 'com-tambang',
  },
  {
    id: 'kayu_kertas',
    title: 'Khusus Industri Kayu & Kertas',
    desc: 'Fokus Kayu Log/Woodchip & Kertas/Pulp dengan potongan kadar air & outthrow.',
    categories: ['Kayu', 'Kertas'],
    enableCpo: false,
    enableRubber: false,
    preferredDefaultId: 'com-kayu',
  },
];

export function describeCommodityTreatment(c: CommodityConfig): string {
  if (c.category === 'Karet') {
    return 'Skema 5 Tahap + Uji Lab KKK (DRC) & Berat Kering 100%';
  }
  if (c.supportsCpoContract || c.category === 'CPO & Turunan') {
    return 'Kontrak & DO CPO + Segel Tangki + Uji FFA / Moisture / Impurities';
  }
  if (c.category === 'Sawit') {
    return 'Sortasi Buah Sawit (TBS), Janjang, BJR & Potongan Mutu';
  }
  if (c.category === 'Tambang' || c.category === 'Batu & Pasir') {
    return 'Timbang Material Curah (Bruto–Tara) + Refraksi Kadar Air / Lumpur';
  }
  if (c.category === 'Kayu' || c.category === 'Kertas') {
    return 'Timbang Industri + Potongan Kadar Air, Kulit / Outthrow';
  }
  return c.supportsFruitGrading
    ? 'Timbang Standar + Refraksi Potongan Mutu'
    : 'Timbang Cepat Standar (Bruto–Tara)';
}

export const AppSettingsView: React.FC<AppSettingsViewProps> = ({
  commodities,
  settings,
  onSaved,
  onGoToCommodities,
}) => {
  const [businessPreset, setBusinessPreset] = useState<BusinessPresetId>(settings.businessPreset);
  const [enabledIds, setEnabledIds] = useState<string[]>(() =>
    commodities.filter((c) => c.active).map((c) => c.id)
  );
  const [defaultCommodityId, setDefaultCommodityId] = useState<string>(settings.defaultCommodityId);
  const [defaultWeighMode, setDefaultWeighMode] = useState<'timbang1' | 'langsung'>(
    settings.defaultWeighMode
  );
  const [autoOpenReceipt, setAutoOpenReceipt] = useState<boolean>(settings.autoOpenReceipt);
  const [enableCpoModule, setEnableCpoModule] = useState<boolean>(settings.enableCpoModule);
  const [enableRubberModule, setEnableRubberModule] = useState<boolean>(settings.enableRubberModule);
  const [defaultOperatorName, setDefaultOperatorName] = useState<string>(
    settings.defaultOperatorName || 'Rudi Hartono'
  );

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setBusinessPreset(settings.businessPreset);
    setEnabledIds(commodities.filter((c) => c.active).map((c) => c.id));
    setDefaultCommodityId(settings.defaultCommodityId);
    setDefaultWeighMode(settings.defaultWeighMode);
    setAutoOpenReceipt(settings.autoOpenReceipt);
    setEnableCpoModule(settings.enableCpoModule);
    setEnableRubberModule(settings.enableRubberModule);
    setDefaultOperatorName(settings.defaultOperatorName || 'Rudi Hartono');
  }, [settings, commodities]);

  const enabledCommodities = useMemo(
    () => commodities.filter((c) => enabledIds.includes(c.id)),
    [commodities, enabledIds]
  );

  const applyPreset = (preset: PresetOption) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusinessPreset(preset.id);

    const matchedIds =
      preset.categories === 'ALL'
        ? commodities.map((c) => c.id)
        : commodities
            .filter((c) => preset.categories.includes(c.category))
            .map((c) => c.id);

    const nextIds = matchedIds.length > 0 ? matchedIds : commodities.slice(0, 1).map((c) => c.id);
    setEnabledIds(nextIds);
    setEnableCpoModule(preset.enableCpo);
    setEnableRubberModule(preset.enableRubber);
    setDefaultCommodityId(
      nextIds.includes(preset.preferredDefaultId) ? preset.preferredDefaultId : nextIds[0] || ''
    );
  };

  const toggleCommodity = (com: CommodityConfig) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusinessPreset('custom');

    setEnabledIds((prev) => {
      const exists = prev.includes(com.id);
      if (exists && prev.length <= 1) {
        setErrorMsg('Minimal 1 komoditas harus tetap aktif agar menu timbangan dapat digunakan.');
        return prev;
      }
      const next = exists ? prev.filter((id) => id !== com.id) : [...prev, com.id];

      // Smart sync for default commodity & specialized menu visibility
      if (!next.includes(defaultCommodityId) && next[0]) {
        setDefaultCommodityId(next[0]);
      }
      const nextActiveList = commodities.filter((c) => next.includes(c.id));
      setEnableRubberModule(nextActiveList.some((c) => c.category === 'Karet'));
      setEnableCpoModule(
        nextActiveList.some((c) => c.supportsCpoContract || c.category === 'CPO & Turunan')
      );

      return next;
    });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (enabledIds.length === 0) {
      setErrorMsg('Pilih minimal 1 komoditas untuk diaktifkan.');
      return;
    }

    setSaving(true);
    try {
      const res = await authFetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessPreset,
          enabledCommodityIds: enabledIds,
          defaultCommodityId: enabledIds.includes(defaultCommodityId)
            ? defaultCommodityId
            : enabledIds[0],
          defaultWeighMode,
          autoOpenReceipt,
          enableCpoModule,
          enableRubberModule,
          defaultOperatorName: defaultOperatorName.trim() || 'Rudi Hartono',
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Gagal menyimpan pengaturan aplikasi.');
      }
      await onSaved();
      setSuccessMsg(
        `Pengaturan tersimpan: ${enabledIds.length} komoditas aktif kini tampil di menu header Timbangan & formulir operasional.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  const resetToAll = () => {
    const multi = BUSINESS_PRESETS[0];
    applyPreset(multi);
  };

  return (
    <form onSubmit={handleSaveSettings} className="space-y-4">
      {/* Dark Command Header */}
      <div className="bg-slate-900 text-white rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-slate-800">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
            <Settings className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-tight text-white">
              Pengaturan Aplikasi & Fitur Komoditas Aktif
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Tentukan komoditas apa saja yang dipakai di lokasi timbangan Anda. Menu pilihan komoditas di header dan perlakuan cara menimbang akan menyesuaikan otomatis.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={resetToAll}
            className="px-3 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Aktifkan Semua
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-300 text-red-900 text-xs font-medium rounded-xl px-4 py-3 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-medium rounded-xl px-4 py-3 flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Section 1: Preset Profil Penggunaan */}
      <section className="bg-white border border-slate-300/80 rounded-xl overflow-hidden">
        <div className="bg-slate-800 text-white px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold tracking-tight">
              1. Preset Cepat Sesuai Jenis Usaha / Pabrik
            </h3>
          </div>
          <span className="font-mono text-[11px] text-slate-300">
            Mode Aktif: {businessPreset === 'custom' ? 'Kustom Pilihan User' : businessPreset.toUpperCase()}
          </span>
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {BUSINESS_PRESETS.map((preset) => {
            const isSelected = businessPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-emerald-950 text-white border-emerald-700 shadow-xs'
                    : 'bg-slate-50 hover:bg-white text-slate-900 border-slate-300/80'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold leading-snug">{preset.title}</span>
                    {isSelected && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </div>
                  <p
                    className={`text-[11px] leading-relaxed ${
                      isSelected ? 'text-emerald-100/90' : 'text-slate-600'
                    }`}
                  >
                    {preset.desc}
                  </p>
                </div>
                <div
                  className={`mt-2.5 pt-2 border-t text-[11px] font-mono font-semibold ${
                    isSelected
                      ? 'border-emerald-800 text-emerald-300'
                      : 'border-slate-200 text-slate-500'
                  }`}
                >
                  {preset.categories === 'ALL'
                    ? 'Semua Kategori'
                    : preset.categories.join(' + ')}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 2: Checklist Komoditas yang Dipakai */}
      <section className="bg-white border border-slate-300/80 rounded-xl overflow-hidden">
        <div className="bg-slate-900 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold tracking-tight">
              2. Pilih Komoditas yang Aktif & Tampil di Menu Timbangan ({enabledIds.length} / {commodities.length} Aktif)
            </h3>
          </div>
          <button
            type="button"
            onClick={onGoToCommodities}
            className="px-2.5 py-1 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 rounded-md cursor-pointer"
          >
            + Kelola / Tambah Komoditas Baru
          </button>
        </div>

        <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {commodities.map((c) => {
            const checked = enabledIds.includes(c.id);
            return (
              <label
                key={c.id}
                className={`rounded-xl border p-3.5 flex items-start gap-3 cursor-pointer transition-colors ${
                  checked
                    ? 'bg-emerald-50/60 border-emerald-500'
                    : 'bg-slate-50/70 border-slate-200 opacity-75 hover:opacity-100'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleCommodity(c)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 cursor-pointer shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 truncate">{c.name}</span>
                    <span
                      className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                        checked
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {checked ? 'AKTIF' : 'NONAKTIF'}
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-slate-600">
                    Kategori: <span className="text-slate-900 font-semibold">{c.category}</span> ·{' '}
                    <span className="font-mono">{formatCurrencyRp(c.defaultPriceRp)}/kg</span>
                  </div>
                  <div className="text-[11px] text-emerald-900 bg-white/80 border border-slate-200 rounded-md px-2 py-1 leading-snug">
                    <span className="font-semibold">Perlakuan Timbang:</span>{' '}
                    {describeCommodityTreatment(c)}
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      </section>

      {/* Section 3: Pengaturan Default Terminal & Modul Header */}
      <section className="bg-white border border-slate-300/80 rounded-xl overflow-hidden">
        <div className="bg-slate-800 text-white px-4 py-2.5">
          <h3 className="text-sm font-bold tracking-tight">
            3. Preferensi Terminal Timbang & Modul Header
          </h3>
        </div>

        <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1.5">
              Komoditas Bawaan Saat Buka Aplikasi
            </label>
            <select
              value={defaultCommodityId}
              onChange={(e) => setDefaultCommodityId(e.target.value)}
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg font-medium focus:outline-none focus:border-emerald-700"
            >
              {enabledCommodities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.category})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1.5">
              Mode Penimbangan Bawaan
            </label>
            <select
              value={defaultWeighMode}
              onChange={(e) =>
                setDefaultWeighMode(e.target.value === 'langsung' ? 'langsung' : 'timbang1')
              }
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg font-medium focus:outline-none focus:border-emerald-700"
            >
              <option value="timbang1">Timbang 1 (Antrean Masuk–Keluar)</option>
              <option value="langsung">Timbang 1 &amp; 2 Sekaligus</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1.5">
              Nama Operator Default
            </label>
            <input
              value={defaultOperatorName}
              onChange={(e) => setDefaultOperatorName(e.target.value)}
              placeholder="Rudi Hartono"
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
            />
          </div>

          <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={enableRubberModule}
                onChange={(e) => setEnableRubberModule(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 cursor-pointer"
              />
              <div>
                <div className="font-bold text-slate-900">Tampilkan Menu Timbang Karet</div>
                <div className="text-[11px] text-slate-600 mt-0.5">
                  Akses cepat ke skema 5 tahap karet &amp; Lab KKK (DRC) di bar menu header.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={enableCpoModule}
                onChange={(e) => setEnableCpoModule(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 cursor-pointer"
              />
              <div>
                <div className="font-bold text-slate-900">Tampilkan Menu Kontrak &amp; DO CPO</div>
                <div className="text-[11px] text-slate-600 mt-0.5">
                  Aktifkan manajemen kontrak penjualan &amp; kuota DO transportir CPO.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={autoOpenReceipt}
                onChange={(e) => setAutoOpenReceipt(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 cursor-pointer"
              />
              <div>
                <div className="font-bold text-slate-900">Otomatis Buka Slip Saat Selesai</div>
                <div className="text-[11px] text-slate-600 mt-0.5">
                  Tampilkan pratinjau cetak slip timbang langsung ketika transaksi selesai.
                </div>
              </div>
            </label>
          </div>
        </div>
      </section>
    </form>
  );
};
