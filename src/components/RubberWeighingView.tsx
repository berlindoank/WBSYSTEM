import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Droplets,
  FlaskConical,
  History,
  Printer,
  RotateCcw,
  Save,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  CommodityConfig,
  CompanyProfile,
  RubberCalcMode,
  RubberFormType,
  RubberGrading,
  RubberQcStatus,
  TransactionType,
  WeighTicket,
} from '../types';
import {
  calculateRubberWeights,
  createEmptyRubberGrading,
  formatCurrencyRp,
  formatKg,
  formatLocalDateTimeStamp,
  formatNumber,
} from '../utils/calculations';
import { useLiveClock } from '../hooks/useLiveClock';
import { authFetch } from '../utils/authClient';
import { useScaleSerial } from '../context/ScaleSerialContext';
import { ScaleIndicator, type ScaleCaptureEvent } from './ScaleIndicator';

interface RubberWeighingViewProps {
  companies: CompanyProfile[];
  commodities: CommodityConfig[];
  tickets: WeighTicket[];
  preferredCommodityId?: string;
  weighPreset?: {
    mode: 'timbang1' | 'langsung';
    transactionType: TransactionType;
    nonce: number;
  } | null;
  appSettings?: AppSettings;
  editingTicket: WeighTicket | null;
  onSelectQueuedTicket: (ticket: WeighTicket) => void;
  onCancelEdit: () => void;
  onSavedTicket: (ticket: WeighTicket, openReceipt?: boolean) => Promise<void> | void;
}

const RUBBER_FORMS: RubberFormType[] = [
  'Slab Kebun',
  'Lump Mangkok',
  'Cup Lump',
  'Sheet / Angin (USS/RSS)',
  'Lateks Cair',
  'Crumb Rubber (SIR 10/20)',
];

const VEHICLE_TYPES = [
  'Truk Cold Diesel',
  'Truk Engkel',
  'Truk Fuso',
  'Dump Truck 10 Roda',
  'Tronton Bak',
  'Pick Up / L300',
  'Tangki Lateks',
  'Truk Wingbox',
];

const SOP_STAGES = [
  '1. Timbang Bruto',
  '2. Sortasi Bak',
  '3. Lab KKK (%)',
  '4. Timbang Tara',
  '5. Slip & BA KKK',
];

const RUBBER_PRESETS = [
  {
    label: 'Slab (52%)',
    rubberForm: 'Slab Kebun' as RubberFormType,
    sampleWetGram: 1000,
    sampleDryGram: 520,
    drcPercent: 52,
    targetDrcPercent: 55,
    waterDeductionPercent: 3.5,
    contaminantWoodPercent: 1.5,
    contaminantSoilPercent: 1.0,
  },
  {
    label: 'Lump (58%)',
    rubberForm: 'Lump Mangkok' as RubberFormType,
    sampleWetGram: 1000,
    sampleDryGram: 580,
    drcPercent: 58,
    targetDrcPercent: 60,
    waterDeductionPercent: 2.0,
    contaminantWoodPercent: 1.0,
    contaminantSoilPercent: 0,
  },
  {
    label: 'Bokar (65%)',
    rubberForm: 'Sheet / Angin (USS/RSS)' as RubberFormType,
    sampleWetGram: 1000,
    sampleDryGram: 650,
    drcPercent: 65,
    targetDrcPercent: 65,
    waterDeductionPercent: 0.5,
    contaminantWoodPercent: 0,
    contaminantSoilPercent: 0,
  },
  {
    label: 'Lateks (32%)',
    rubberForm: 'Lateks Cair' as RubberFormType,
    sampleWetGram: 500,
    sampleDryGram: 160,
    drcPercent: 32,
    targetDrcPercent: 30,
    waterDeductionPercent: 0,
    contaminantWoodPercent: 0,
    contaminantSoilPercent: 0,
  },
];

export const RubberWeighingView: React.FC<RubberWeighingViewProps> = ({
  companies,
  commodities,
  tickets,
  preferredCommodityId,
  weighPreset,
  appSettings,
  editingTicket,
  onSelectQueuedTicket,
  onCancelEdit,
  onSavedTicket,
}) => {
  const defaultCompany = useMemo(
    () => companies.find((c) => c.isDefault) || companies[0] || null,
    [companies]
  );

  const rubberCommodities = useMemo(() => {
    const filtered = commodities.filter((c) => c.active && c.category === 'Karet');
    return filtered.length > 0 ? filtered : commodities.filter((c) => c.active);
  }, [commodities]);

  const rubberQueue = useMemo(
    () =>
      tickets.filter(
        (t) =>
          t.status === 'Timbang 1' &&
          (t.commodityCategory === 'Karet' || Boolean(t.rubberGrading))
      ),
    [tickets]
  );

  const [companyId, setCompanyId] = useState<string>(defaultCompany?.id || '');
  const [mode, setMode] = useState<'timbang1' | 'langsung'>(
    appSettings?.defaultWeighMode || 'timbang1'
  );
  const [transactionType, setTransactionType] = useState<TransactionType>('Penerimaan');
  const [commodityId, setCommodityId] = useState<string>(
    rubberCommodities[0]?.id || 'com-karet'
  );
  const [gradeOrVariety, setGradeOrVariety] = useState<string>(
    rubberCommodities[0]?.defaultGradeOptions[0] || 'Bokar Bersih (KKK 65%)'
  );

  const [plateNumber, setPlateNumber] = useState('');
  const [vehicleType, setVehicleType] = useState('Truk Cold Diesel');
  const [origin, setOrigin] = useState('');
  const [destinationOrPartner, setDestinationOrPartner] = useState('Pabrik Crumb Rubber');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [driverLicense, setDriverLicense] = useState('');
  const [transporterCompany, setTransporterCompany] = useState('');
  const [suratJalanNumber, setSuratJalanNumber] = useState('');
  const [operatorName, setOperatorName] = useState(
    appSettings?.defaultOperatorName || 'Rudi Hartono'
  );
  const [notes, setNotes] = useState('');

  const [firstWeightKg, setFirstWeightKg] = useState<string>('');
  const [secondWeightKg, setSecondWeightKg] = useState<string>('');
  const [unitPriceRp, setUnitPriceRp] = useState<string>(
    String(rubberCommodities[0]?.defaultPriceRp || 11200)
  );
  const [capture1Meta, setCapture1Meta] = useState<ScaleCaptureEvent | null>(null);
  const [capture2Meta, setCapture2Meta] = useState<ScaleCaptureEvent | null>(null);
  const { scaleMode } = useScaleSerial();

  const [rubber, setRubber] = useState<RubberGrading>(createEmptyRubberGrading(60));
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  useEffect(() => {
    if (editingTicket || !preferredCommodityId) return;
    const found = rubberCommodities.find((c) => c.id === preferredCommodityId);
    if (!found) return;
    setCommodityId(found.id);
    setGradeOrVariety(found.defaultGradeOptions[0] || '');
    setUnitPriceRp(String(found.defaultPriceRp));
  }, [preferredCommodityId, rubberCommodities, editingTicket]);

  useEffect(() => {
    if (editingTicket || !appSettings) return;
    setOperatorName(appSettings.defaultOperatorName || 'Rudi Hartono');
    if (!weighPreset) {
      setMode(appSettings.defaultWeighMode || 'timbang1');
    }
  }, [appSettings, editingTicket, weighPreset]);

  useEffect(() => {
    if (editingTicket || !weighPreset) return;
    setMode(weighPreset.mode);
    setTransactionType(weighPreset.transactionType);
  }, [weighPreset, editingTicket]);

  useEffect(() => {
    if (editingTicket || !defaultCompany) return;
    if (!companyId || !companies.some((c) => c.id === companyId)) {
      setCompanyId(defaultCompany.id);
    }
  }, [companies, companyId, defaultCompany, editingTicket]);

  useEffect(() => {
    if (!editingTicket) return;
    setCompanyId(editingTicket.companyId || defaultCompany?.id || '');
    setMode('langsung');
    setTransactionType(editingTicket.transactionType);
    setCommodityId(editingTicket.commodityId);
    setGradeOrVariety(editingTicket.gradeOrVariety);
    setPlateNumber(editingTicket.plateNumber);
    setVehicleType(editingTicket.vehicleType || 'Truk Cold Diesel');
    setOrigin(editingTicket.origin);
    setDestinationOrPartner(editingTicket.destinationOrPartner || 'Pabrik Crumb Rubber');
    setDriverName(editingTicket.driverName);
    setDriverPhone(editingTicket.driverPhone);
    setDriverLicense(editingTicket.driverLicense);
    setTransporterCompany(editingTicket.transporterCompany);
    setSuratJalanNumber(editingTicket.suratJalanNumber);
    setFirstWeightKg(String(editingTicket.firstWeightKg));
    setSecondWeightKg(
      editingTicket.secondWeightKg !== null ? String(editingTicket.secondWeightKg) : ''
    );
    setUnitPriceRp(String(editingTicket.unitPriceRp));
    setRubber(editingTicket.rubberGrading || createEmptyRubberGrading(60));
    setOperatorName(editingTicket.operatorName || 'Rudi Hartono');
    setNotes(editingTicket.notes || '');
    setErrorMsg(null);
  }, [editingTicket, defaultCompany]);

  const knownPlates = useMemo(() => {
    const map = new Map<string, WeighTicket>();
    for (const t of tickets) {
      if (!map.has(t.plateNumber)) {
        map.set(t.plateNumber, t);
      }
    }
    return Array.from(map.values());
  }, [tickets]);

  const handleApplyHistoryPlate = (plate: string) => {
    const match = knownPlates.find(
      (t) => t.plateNumber.toUpperCase() === plate.trim().toUpperCase()
    );
    if (!match) return;
    setVehicleType(match.vehicleType);
    setOrigin(match.origin);
    setDriverName(match.driverName);
    setDriverPhone(match.driverPhone);
    setDriverLicense(match.driverLicense);
    setTransporterCompany(match.transporterCompany);
  };

  const handleCapture1 = (ev: ScaleCaptureEvent) => {
    setFirstWeightKg(String(ev.kg));
    setCapture1Meta(ev);
  };

  const handleCapture2 = (ev: ScaleCaptureEvent) => {
    setSecondWeightKg(String(ev.kg));
    setCapture2Meta(ev);
    setMode('langsung');
  };

  const updateSampleAndDrc = (wetGram: number, dryGram: number) => {
    const safeWet = Math.max(0, wetGram);
    const safeDry = Math.max(0, dryGram);
    const computedDrc =
      safeWet > 0 ? Math.min(100, Number(((safeDry / safeWet) * 100).toFixed(2))) : rubber.drcPercent;
    setRubber((prev) => ({
      ...prev,
      sampleWetGram: safeWet,
      sampleDryGram: safeDry,
      drcPercent: computedDrc,
    }));
  };

  const applyPreset = (preset: (typeof RUBBER_PRESETS)[number]) => {
    setRubber((prev) => ({
      ...prev,
      rubberForm: preset.rubberForm,
      sampleWetGram: preset.sampleWetGram,
      sampleDryGram: preset.sampleDryGram,
      drcPercent: preset.drcPercent,
      targetDrcPercent: preset.targetDrcPercent,
      waterDeductionPercent: preset.waterDeductionPercent,
      contaminantWoodPercent: preset.contaminantWoodPercent,
      contaminantSoilPercent: preset.contaminantSoilPercent,
    }));
  };

  const parsedW1 = Number(firstWeightKg) || 0;
  const parsedW2 =
    mode === 'langsung' && secondWeightKg.trim() !== '' ? Number(secondWeightKg) || 0 : null;
  const parsedPrice = Number(unitPriceRp) || 0;

  const preview = useMemo(
    () =>
      calculateRubberWeights({
        firstWeightKg: parsedW1,
        secondWeightKg: parsedW2,
        rubber,
        unitPriceRp: parsedPrice,
      }),
    [parsedW1, parsedW2, rubber, parsedPrice]
  );

  const activeStageIndex = useMemo(() => {
    if (parsedW2 !== null && parsedW2 > 0) return 4;
    if (editingTicket) return 2;
    if (parsedW1 > 0 && rubber.gradingBay.trim()) return 1;
    return 0;
  }, [parsedW1, parsedW2, editingTicket, rubber.gradingBay]);

  const resetForm = () => {
    onCancelEdit();
    setMode(appSettings?.defaultWeighMode || 'timbang1');
    setTransactionType('Penerimaan');
    setPlateNumber('');
    setOrigin('');
    setDestinationOrPartner('Pabrik Crumb Rubber');
    setDriverName('');
    setDriverPhone('');
    setDriverLicense('');
    setTransporterCompany('');
    setSuratJalanNumber('');
    setFirstWeightKg('');
    setSecondWeightKg('');
    setCapture1Meta(null);
    setCapture2Meta(null);
    setRubber(createEmptyRubberGrading(60));
    setNotes('');
    setErrorMsg(null);
  };

  const handleSubmit = async (openReceipt: boolean) => {
    setErrorMsg(null);
    setSuccessBanner(null);

    if (!plateNumber.trim() || !driverName.trim() || !origin.trim()) {
      setErrorMsg('Nomor kendaraan, asal kebun/lapak, dan nama supir wajib diisi.');
      return;
    }
    if (parsedW1 <= 0) {
      setErrorMsg('Berat Timbang 1 harus lebih besar dari 0 kg.');
      return;
    }
    if (scaleMode === 'default') {
      if (!editingTicket && capture1Meta?.source !== 'RS-232 Serial') {
        setErrorMsg(
          'Mode Default mewajibkan berat Timbang 1 diambil langsung dari indikator RS-232 (atur koneksi di menu Tools oleh Super User).'
        );
        return;
      }
      if (mode === 'langsung' && capture2Meta?.source !== 'RS-232 Serial') {
        setErrorMsg(
          'Mode Default mewajibkan berat Timbang 2 diambil langsung dari indikator RS-232.'
        );
        return;
      }
    }
    if (mode === 'langsung' && (parsedW2 === null || parsedW2 <= 0)) {
      setErrorMsg('Berat Timbang 2 (Tara) harus diisi untuk mode One Way.');
      return;
    }
    if (rubber.drcPercent <= 0 || rubber.drcPercent > 100) {
      setErrorMsg('Nilai KKK / DRC (%) harus antara 0,1% hingga 100%.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        companyId: companyId || null,
        transactionType,
        commodityId,
        gradeOrVariety,
        plateNumber: plateNumber.trim().toUpperCase(),
        vehicleType,
        origin: origin.trim(),
        destinationOrPartner: destinationOrPartner.trim(),
        driverName: driverName.trim(),
        driverPhone: driverPhone.trim(),
        driverLicense: driverLicense.trim(),
        transporterCompany: transporterCompany.trim(),
        suratJalanNumber: suratJalanNumber.trim(),
        firstWeightKg: parsedW1,
        secondWeightKg: mode === 'langsung' ? parsedW2 : null,
        unitPriceRp: parsedPrice,
        operatorName: operatorName.trim() || 'Operator Timbang',
        notes: notes.trim(),
        weighInAt: editingTicket
          ? editingTicket.weighInAt
          : capture1Meta?.capturedIso || new Date().toISOString(),
        weighOutAt:
          mode === 'langsung' ? capture2Meta?.capturedIso || new Date().toISOString() : null,
        rubberGrading: {
          ...rubber,
          wetNetKg: preview.wetNetKg,
          dryWeightKg: preview.dryWeightKg,
        },
      };

      const url = editingTicket
        ? `/api/tickets/${encodeURIComponent(editingTicket.id)}`
        : '/api/tickets';
      const method = editingTicket ? 'PATCH' : 'POST';

      const res = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const saved = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(saved.error || 'Gagal menyimpan data timbangan karet.');
      }

      await onSavedTicket(saved, openReceipt && saved.status === 'Selesai');
      setSuccessBanner(
        saved.status === 'Selesai'
          ? `Slip Karet ${saved.ticketNumber} selesai — Basah ${formatKg(saved.nettoBersihKg)}, KKK ${formatNumber(saved.rubberGrading?.drcPercent ?? 0, 1)}%, Kering ${formatKg(saved.rubberGrading?.dryWeightKg ?? 0)}.`
          : `Kendaraan ${saved.plateNumber} (${saved.ticketNumber}) masuk antrean lab KKK & Timbang 2.`
      );
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.');
    } finally {
      setSubmitting(false);
    }
  };

  const liveClock = useLiveClock(1000);
  const nowStamp = formatLocalDateTimeStamp(liveClock);
  const weightInDisplayStamp = capture1Meta
    ? `${capture1Meta.source} · ${capture1Meta.capturedAt}`
    : editingTicket
      ? formatLocalDateTimeStamp(editingTicket.weighInAt)
      : nowStamp;

  return (
    <div className="max-w-[1160px] mx-auto bg-[#F3F5F8] border border-slate-400 rounded-md shadow-xl overflow-hidden">
      {/* Window Title Bar + Compact 5-Stage Rubber Factory SOP */}
      <div className="bg-gradient-to-r from-[#06291E] via-[#0B4735] to-[#083B4A] text-white px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-emerald-800">
        <div className="flex items-center gap-2 text-xs font-bold">
          <Droplets className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
          <span>
            Weighing Karet &amp; Lab KKK ({mode === 'langsung' ? 'One Way' : 'Two Way'})
          </span>
          {editingTicket && (
            <span className="font-mono text-[10px] bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded font-extrabold">
              TIMBANG 2: {editingTicket.ticketNumber}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 text-[10px]">
          {SOP_STAGES.map((label, idx) => (
            <span
              key={label}
              className={`px-2 py-0.5 rounded font-semibold ${
                idx <= activeStageIndex
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'bg-[#041E15] text-emerald-200/80 border border-emerald-800/70'
              }`}
            >
              {label}
            </span>
          ))}
          <button
            type="button"
            onClick={resetForm}
            title="Reset Formulir"
            className="ml-1 w-6 h-6 rounded bg-red-600/90 hover:bg-red-500 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Queue Strip if any rubber vehicles await Timbang 2 */}
      {rubberQueue.length > 0 && !editingTicket && (
        <div className="bg-amber-50 border-b border-amber-200 px-3 py-1 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="font-bold text-amber-950">Antrean Bongkar / Uji Lab KKK ({rubberQueue.length}):</span>
          {rubberQueue.slice(0, 5).map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => onSelectQueuedTicket(q)}
              className="px-2 py-0.5 bg-amber-300 hover:bg-amber-400 text-slate-950 font-mono font-bold rounded cursor-pointer"
            >
              {q.plateNumber} ({formatNumber(q.firstWeightKg)} kg)
            </button>
          ))}
        </div>
      )}

      {successBanner && (
        <div className="bg-emerald-700 text-white px-3 py-1 text-xs flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Check className="w-3.5 h-3.5 shrink-0" />
            {successBanner}
          </span>
          <button type="button" onClick={() => setSuccessBanner(null)} className="text-[11px] underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="bg-red-700 text-white px-3 py-1 text-xs flex items-center gap-1.5 font-medium">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Upper 2-Column Compact Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 items-stretch">
        {/* Left: Vehicle, Supplier & Rubber Spec (6 cols) */}
        <div className="lg:col-span-6 space-y-1.5 text-xs">
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 font-semibold text-slate-700">No Kendaraan *</label>
            <div className="col-span-8 flex gap-1.5">
              <input
                list="rubber-known-plates"
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                onBlur={(e) => handleApplyHistoryPlate(e.target.value)}
                placeholder="BG 8710 KL"
                className="flex-1 h-7 px-2 font-mono uppercase font-bold bg-white border border-slate-300 rounded"
              />
              <datalist id="rubber-known-plates">
                {knownPlates.map((k) => (
                  <option key={k.plateNumber} value={k.plateNumber}>
                    {k.driverName} · {k.origin}
                  </option>
                ))}
              </datalist>
              <button
                type="button"
                onClick={() => handleApplyHistoryPlate(plateNumber)}
                className="h-7 px-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded cursor-pointer"
                title="Isi riwayat plat"
              >
                <History className="w-3.5 h-3.5" />
              </button>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                className="w-28 h-7 px-1.5 bg-white border border-slate-300 rounded"
              >
                {VEHICLE_TYPES.map((vt) => (
                  <option key={vt} value={vt}>
                    {vt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 font-semibold text-slate-700">Supir &amp; SPK/SJ *</label>
            <div className="col-span-8 flex gap-1.5">
              <input
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder="Nama supir *"
                className="flex-1 h-7 px-2 bg-white border border-slate-300 rounded"
              />
              <input
                value={suratJalanNumber}
                onChange={(e) => setSuratJalanNumber(e.target.value)}
                placeholder="No. SPK / SJ"
                className="w-32 h-7 px-2 font-mono bg-white border border-slate-300 rounded"
              />
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 font-semibold text-slate-700">Asal Lapak / Kebun *</label>
            <input
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="Contoh: Lapak Bokar Lubuk Linggau"
              className="col-span-8 h-7 px-2 bg-white border border-slate-300 rounded"
            />
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 font-semibold text-slate-700">Bentuk &amp; Basis Bayar</label>
            <div className="col-span-8 flex gap-1.5">
              <select
                value={rubber.rubberForm}
                onChange={(e) => setRubber((p) => ({ ...p, rubberForm: e.target.value }))}
                className="flex-1 h-7 px-2 bg-white border border-slate-300 rounded font-semibold"
              >
                {RUBBER_FORMS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
              <select
                value={rubber.calcMode}
                onChange={(e) =>
                  setRubber((p) => ({ ...p, calcMode: e.target.value as RubberCalcMode }))
                }
                className="w-36 h-7 px-1.5 bg-emerald-50 border border-emerald-400 rounded font-bold text-emerald-950"
              >
                <option value="DRY_BASIS">Basis Kering (KKK)</option>
                <option value="WET_BASIS">Basis Basah</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 font-semibold text-slate-700">Harga (Rp/Kg) &amp; Kop</label>
            <div className="col-span-8 flex gap-1.5">
              <input
                type="number"
                min={0}
                value={unitPriceRp}
                onChange={(e) => setUnitPriceRp(e.target.value)}
                className="w-28 h-7 px-2 font-mono font-bold text-right bg-white border border-slate-300 rounded"
              />
              <select
                value={companyId}
                onChange={(e) => setCompanyId(e.target.value)}
                className="flex-1 h-7 px-1.5 bg-white border border-slate-300 rounded text-[11px]"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 font-semibold text-slate-700">Status QC &amp; Analis</label>
            <div className="col-span-8 flex gap-1.5">
              <select
                value={rubber.qcStatus}
                onChange={(e) =>
                  setRubber((p) => ({ ...p, qcStatus: e.target.value as RubberQcStatus }))
                }
                className="w-28 h-7 px-1.5 bg-white border border-slate-300 rounded font-bold"
              >
                <option value="Lulus">Lulus</option>
                <option value="Bersyarat">Bersyarat</option>
                <option value="Ditolak">Ditolak</option>
              </select>
              <input
                value={rubber.qcInspector}
                onChange={(e) => setRubber((p) => ({ ...p, qcInspector: e.target.value }))}
                placeholder="Analis QC"
                className="flex-1 h-7 px-2 bg-white border border-slate-300 rounded"
              />
              <input
                value={operatorName}
                onChange={(e) => setOperatorName(e.target.value)}
                placeholder="Operator"
                className="w-28 h-7 px-2 bg-white border border-slate-300 rounded"
              />
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 font-semibold text-slate-700">Catatan / Remark</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan bongkar bak sortasi / hasil uji lab..."
              className="col-span-8 h-7 px-2 bg-white border border-slate-300 rounded"
            />
          </div>
        </div>

        {/* Right: Digital Scale Indicator + Weight IN/OUT + Netto Basah / KKK / Berat Kering (6 cols) */}
        <div className="lg:col-span-6 bg-white border-2 border-[#0D5B47] rounded-lg p-2.5 flex flex-col justify-between gap-2 shadow-xs">
          <ScaleIndicator
            variant="compact"
            preferCaptureTarget={mode === 'langsung' && parsedW1 > 0 ? 'second' : 'first'}
            onCaptureFirstWeight={handleCapture1}
            onCaptureSecondWeight={handleCapture2}
            canCaptureSecond={true}
            manualDisplayKg={
              mode === 'langsung' && parsedW2 !== null && parsedW2 > 0 ? parsedW2 : parsedW1
            }
          />

          <div className="space-y-1.5 border-t border-slate-200 pt-2">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1">
              <div>
                <div className="text-xs font-extrabold italic text-slate-900">Weight IN (Bruto)</div>
                <div className="font-mono text-[10px] text-slate-600 tabular-nums">
                  {scaleMode === 'numeric' ? `Manual Numeric · ${nowStamp}` : weightInDisplayStamp}
                </div>
              </div>
              <div className="flex items-baseline gap-1.5">
                <input
                  type="number"
                  min={0}
                  readOnly={scaleMode !== 'numeric' || Boolean(editingTicket)}
                  value={firstWeightKg}
                  onChange={(e) => {
                    if (scaleMode !== 'numeric') return;
                    setFirstWeightKg(e.target.value);
                    setCapture1Meta(null);
                  }}
                  placeholder={scaleMode === 'numeric' ? 'Ketik Kg' : 'Ambil Indikator'}
                  className={`w-32 h-7 px-2 font-mono text-lg font-extrabold text-right border rounded tabular-nums ${
                    scaleMode === 'numeric' && !editingTicket
                      ? 'bg-white border-sky-400 text-slate-950'
                      : 'bg-slate-100 border-slate-300 text-slate-800 cursor-not-allowed'
                  }`}
                />
                <span className="font-mono text-xs font-bold text-slate-700">Kg</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1">
              <div>
                <div
                  className={`text-xs font-extrabold italic ${
                    mode === 'timbang1' ? 'text-slate-400' : 'text-slate-900'
                  }`}
                >
                  Weight OUT (Tara)
                </div>
                <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                  {capture2Meta
                    ? `${capture2Meta.source} · ${capture2Meta.capturedAt}`
                    : mode === 'timbang1'
                      ? 'Menunggu Lab & Timbang 2'
                      : scaleMode === 'numeric'
                        ? `Manual Numeric · ${nowStamp}`
                        : nowStamp}
                </div>
              </div>
              <div className="flex items-baseline gap-1.5">
                <input
                  type="number"
                  min={0}
                  disabled={mode === 'timbang1'}
                  readOnly={scaleMode !== 'numeric'}
                  value={secondWeightKg}
                  onChange={(e) => {
                    if (scaleMode !== 'numeric') return;
                    setSecondWeightKg(e.target.value);
                    setCapture2Meta(null);
                  }}
                  placeholder={
                    mode === 'timbang1'
                      ? 'Antrean'
                      : scaleMode === 'numeric'
                        ? 'Ketik Kg'
                        : 'Ambil Indikator'
                  }
                  className={`w-32 h-7 px-2 font-mono text-lg font-extrabold text-right border rounded tabular-nums disabled:bg-slate-100 disabled:text-slate-400 ${
                    scaleMode === 'numeric'
                      ? 'bg-white border-sky-400 text-slate-950'
                      : 'bg-slate-100 border-slate-300 text-slate-800 cursor-not-allowed'
                  }`}
                />
                <span className="font-mono text-xs font-bold text-slate-700">Kg</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center bg-gradient-to-r from-[#05291E] via-[#094232] to-[#06241B] text-white rounded-md py-2 px-2">
            <div>
              <div className="text-[10px] font-bold text-emerald-200">Netto Basah</div>
              <div className="font-mono text-lg font-extrabold text-white tabular-nums">
                {formatNumber(preview.wetNetKg)} kg
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold text-amber-200">
                KKK ({formatNumber(rubber.drcPercent, 1)}%)
              </div>
              <div className="font-mono text-lg font-extrabold text-amber-300 tabular-nums">
                -{formatNumber(preview.totalDeductionKg)} kg
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold text-emerald-300">Berat Kering</div>
              <div className="font-mono text-lg font-extrabold text-emerald-400 tabular-nums">
                {formatNumber(preview.dryWeightKg)} kg
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-600">
            <span>
              Bruto/Tara: <strong className="font-mono">{formatNumber(preview.brutoKg)}/{formatNumber(preview.taraKg)}</strong>
            </span>
            <span className="font-mono font-bold text-emerald-800">
              Estimasi Nilai: {formatCurrencyRp(preview.totalValueRp)}
            </span>
          </div>
        </div>
      </div>

      {/* Compact Horizontal Lab KKK & Potongan Strip */}
      <div className="mx-3 mb-2.5 bg-white border border-slate-300 rounded-md p-2 text-[11px]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-slate-200">
          <span className="font-bold text-emerald-950 inline-flex items-center gap-1.5">
            <FlaskConical className="w-3.5 h-3.5 text-emerald-700" />
            Uji Laboratorium KKK (DRC %) &amp; Potongan Kontaminan Bokar
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {RUBBER_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p)}
                className="px-2 py-0.5 bg-emerald-50 hover:bg-emerald-200 text-emerald-950 border border-emerald-300 rounded font-semibold cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          <div>
            <label className="block text-slate-600 font-medium mb-0.5">Sampel Basah (g)</label>
            <input
              type="number"
              value={rubber.sampleWetGram}
              onChange={(e) => updateSampleAndDrc(Number(e.target.value) || 0, rubber.sampleDryGram)}
              className="w-full h-6 px-1.5 font-mono text-right border border-slate-300 rounded"
            />
          </div>
          <div>
            <label className="block text-slate-600 font-medium mb-0.5">Sampel Kering (g)</label>
            <input
              type="number"
              value={rubber.sampleDryGram}
              onChange={(e) => updateSampleAndDrc(rubber.sampleWetGram, Number(e.target.value) || 0)}
              className="w-full h-6 px-1.5 font-mono text-right border border-slate-300 rounded"
            />
          </div>
          <div>
            <label className="block text-emerald-900 font-bold mb-0.5">KKK / DRC (%)</label>
            <input
              type="number"
              step="0.1"
              value={rubber.drcPercent}
              onChange={(e) =>
                setRubber((p) => ({
                  ...p,
                  drcPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                }))
              }
              className="w-full h-6 px-1.5 font-mono font-bold text-right border border-emerald-500 bg-emerald-50 rounded"
            />
          </div>
          <div>
            <label className="block text-slate-600 font-medium mb-0.5">Pot. Air (%)</label>
            <input
              type="number"
              step="0.25"
              value={rubber.waterDeductionPercent}
              onChange={(e) =>
                setRubber((p) => ({
                  ...p,
                  waterDeductionPercent: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-full h-6 px-1.5 font-mono text-right border border-slate-300 rounded"
            />
          </div>
          <div>
            <label className="block text-slate-600 font-medium mb-0.5">Tatal Kayu (%)</label>
            <input
              type="number"
              step="0.25"
              value={rubber.contaminantWoodPercent}
              onChange={(e) =>
                setRubber((p) => ({
                  ...p,
                  contaminantWoodPercent: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-full h-6 px-1.5 font-mono text-right border border-slate-300 rounded"
            />
          </div>
          <div>
            <label className="block text-slate-600 font-medium mb-0.5">Tanah/Pasir (%)</label>
            <input
              type="number"
              step="0.25"
              value={rubber.contaminantSoilPercent}
              onChange={(e) =>
                setRubber((p) => ({
                  ...p,
                  contaminantSoilPercent: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-full h-6 px-1.5 font-mono text-right border border-slate-300 rounded"
            />
          </div>
          <div>
            <label className="block text-slate-600 font-medium mb-0.5">Penalty (Kg)</label>
            <input
              type="number"
              value={rubber.penaltyKg}
              onChange={(e) =>
                setRubber((p) => ({
                  ...p,
                  penaltyKg: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-full h-6 px-1.5 font-mono text-right border border-slate-300 rounded"
            />
          </div>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="bg-[#E6EBF1] border-t border-slate-300 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-700">Weighing Type :</span>
          <div className="inline-flex rounded border border-slate-300 bg-white overflow-hidden">
            <button
              type="button"
              disabled={Boolean(editingTicket)}
              onClick={() => setMode('timbang1')}
              className={`px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                mode === 'timbang1'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              Two Way (Bruto → Lab KKK → Tara)
            </button>
            <button
              type="button"
              onClick={() => setMode('langsung')}
              className={`px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                mode === 'langsung'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              One Way (Sekaligus)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {mode === 'timbang1' ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(false)}
              className="px-4 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {submitting ? 'Menyimpan...' : 'Save (Antrean Lab KKK)'}
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit(true)}
                className="px-4 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                {submitting ? 'Menyimpan...' : 'Save & Print Slip Karet'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit(false)}
                className="px-3.5 py-1.5 text-xs font-bold bg-[#0A223D] hover:bg-[#13355B] disabled:opacity-50 text-white rounded cursor-pointer"
              >
                Save Saja
              </button>
            </>
          )}
          <button
            type="button"
            onClick={resetForm}
            className="px-3 py-1.5 text-xs font-semibold bg-white hover:bg-slate-100 text-slate-800 border border-slate-400 rounded inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Close / Reset
          </button>
        </div>
      </div>
    </div>
  );
};
