import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  History,
  Printer,
  RotateCcw,
  Save,
  Scale,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  CommodityConfig,
  CompanyProfile,
  CpoContract,
  CpoDeliveryOrder,
  FruitGrading,
  TransactionType,
  WeighTicket,
} from '../types';
import {
  calculateTicketWeights,
  createEmptyFruitGrading,
  formatCurrencyRp,
  formatKg,
  formatLocalDateTimeStamp,
  formatNumber,
} from '../utils/calculations';
import { useLiveClock } from '../hooks/useLiveClock';
import { authFetch } from '../utils/authClient';
import { useScaleSerial } from '../context/ScaleSerialContext';
import { ScaleIndicator, type ScaleCaptureEvent } from './ScaleIndicator';

interface WeighingWorkspaceProps {
  companies: CompanyProfile[];
  commodities: CommodityConfig[];
  contracts: CpoContract[];
  deliveryOrders: CpoDeliveryOrder[];
  tickets: WeighTicket[];
  preferredCommodityId?: string;
  weighPreset?: {
    mode: 'timbang1' | 'langsung';
    transactionType: TransactionType;
    nonce: number;
  } | null;
  appSettings?: AppSettings;
  onSwitchToRubber?: (commodityId: string) => void;
  editingTicket: WeighTicket | null;
  onCancelEdit: () => void;
  onSavedTicket: (ticket: WeighTicket, openReceipt?: boolean) => Promise<void> | void;
}

const VEHICLE_TYPES = [
  'Truk Cold Diesel',
  'Truk Engkel',
  'Truk Fuso',
  'Dump Truck 10 Roda',
  'Tronton Bak',
  'Tangki CPO 25T',
  'Tangki Tronton 30T',
  'Logging Trailer',
  'Truk Wingbox',
  'Pick Up / L300',
];

export const WeighingWorkspace: React.FC<WeighingWorkspaceProps> = ({
  companies,
  commodities,
  contracts,
  deliveryOrders,
  tickets,
  preferredCommodityId,
  weighPreset,
  appSettings,
  onSwitchToRubber,
  editingTicket,
  onCancelEdit,
  onSavedTicket,
}) => {
  const defaultCompany = useMemo(
    () => companies.find((c) => c.isDefault) || companies[0] || null,
    [companies]
  );
  const activeCommodities = useMemo(() => commodities.filter((c) => c.active), [commodities]);

  const [companyId, setCompanyId] = useState<string>(defaultCompany?.id || '');
  const [mode, setMode] = useState<'timbang1' | 'langsung'>(
    appSettings?.defaultWeighMode || 'timbang1'
  );
  const [transactionType, setTransactionType] = useState<TransactionType>('Penerimaan');
  const [commodityId, setCommodityId] = useState<string>(
    preferredCommodityId || activeCommodities[0]?.id || 'com-sawit-tbs'
  );
  const [gradeOrVariety, setGradeOrVariety] = useState<string>('');

  // Vehicle & Driver
  const [plateNumber, setPlateNumber] = useState('');
  const [vehicleType, setVehicleType] = useState('Truk Cold Diesel');
  const [origin, setOrigin] = useState('');
  const [destinationOrPartner, setDestinationOrPartner] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [driverLicense, setDriverLicense] = useState('');
  const [transporterCompany, setTransporterCompany] = useState('');
  const [suratJalanNumber, setSuratJalanNumber] = useState('');
  const [operatorName, setOperatorName] = useState(
    appSettings?.defaultOperatorName || 'Rudi Hartono'
  );
  const [notes, setNotes] = useState('');

  // Weights & Price
  const [firstWeightKg, setFirstWeightKg] = useState<string>('');
  const [secondWeightKg, setSecondWeightKg] = useState<string>('');
  const [unitPriceRp, setUnitPriceRp] = useState<string>('2950');
  const [capture1Meta, setCapture1Meta] = useState<ScaleCaptureEvent | null>(null);
  const [capture2Meta, setCapture2Meta] = useState<ScaleCaptureEvent | null>(null);
  const { scaleMode, serialConnected } = useScaleSerial();

  // Grading & Deductions
  const [grading, setGrading] = useState<FruitGrading>(createEmptyFruitGrading(2.5));

  // CPO Contract & DO
  const [contractId, setContractId] = useState<string>('');
  const [doId, setDoId] = useState<string>('');
  const [sealTopNumber, setSealTopNumber] = useState('');
  const [sealBottomNumber, setSealBottomNumber] = useState('');
  const [loadingTempC, setLoadingTempC] = useState('');
  const [ffaPercent, setFfaPercent] = useState('');
  const [moisturePercent, setMoisturePercent] = useState('');
  const [impuritiesPercent, setImpuritiesPercent] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const selectedCommodity = useMemo(
    () => commodities.find((c) => c.id === commodityId) || activeCommodities[0],
    [commodities, activeCommodities, commodityId]
  );

  useEffect(() => {
    if (editingTicket || !preferredCommodityId) return;
    const found = activeCommodities.find((c) => c.id === preferredCommodityId);
    if (!found || found.category === 'Karet') return;
    setCommodityId(found.id);
    setGradeOrVariety(found.defaultGradeOptions[0] || '');
    setUnitPriceRp(String(found.defaultPriceRp));
    setGrading(createEmptyFruitGrading(found.defaultDeductionPercent));
    if (found.supportsCpoContract) {
      setTransactionType('Pengiriman');
    } else {
      setTransactionType('Penerimaan');
      setContractId('');
      setDoId('');
    }
  }, [preferredCommodityId, activeCommodities, editingTicket]);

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
    if (editingTicket || activeCommodities.length === 0) return;
    const existsActive = activeCommodities.some((c) => c.id === commodityId);
    if (!existsActive) {
      const nonRubber = activeCommodities.find((c) => c.category !== 'Karet') || activeCommodities[0];
      setCommodityId(nonRubber.id);
      setGradeOrVariety(nonRubber.defaultGradeOptions[0] || '');
      setUnitPriceRp(String(nonRubber.defaultPriceRp));
      setGrading(createEmptyFruitGrading(nonRubber.defaultDeductionPercent));
    }
  }, [activeCommodities, commodityId, editingTicket]);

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
    setVehicleType(editingTicket.vehicleType);
    setOrigin(editingTicket.origin);
    setDestinationOrPartner(editingTicket.destinationOrPartner);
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
    setGrading(editingTicket.fruitGrading || createEmptyFruitGrading(0));
    setContractId(editingTicket.contractId || '');
    setDoId(editingTicket.doId || '');
    setSealTopNumber(editingTicket.sealTopNumber || '');
    setSealBottomNumber(editingTicket.sealBottomNumber || '');
    setLoadingTempC(editingTicket.loadingTempC !== null ? String(editingTicket.loadingTempC) : '');
    setFfaPercent(editingTicket.ffaPercent !== null ? String(editingTicket.ffaPercent) : '');
    setMoisturePercent(
      editingTicket.moisturePercent !== null ? String(editingTicket.moisturePercent) : ''
    );
    setImpuritiesPercent(
      editingTicket.impuritiesPercent !== null ? String(editingTicket.impuritiesPercent) : ''
    );
    setOperatorName(editingTicket.operatorName || 'Rudi Hartono');
    setNotes(editingTicket.notes || '');
    setErrorMsg(null);
  }, [editingTicket, defaultCompany]);

  const handleCommodityChange = (nextId: string) => {
    const next = commodities.find((c) => c.id === nextId);
    if (!next) return;
    if (next.category === 'Karet' && onSwitchToRubber) {
      onSwitchToRubber(next.id);
      return;
    }
    setCommodityId(nextId);
    setGradeOrVariety(next.defaultGradeOptions[0] || '');
    setUnitPriceRp(String(next.defaultPriceRp));
    setGrading((prev) => ({
      ...createEmptyFruitGrading(next.defaultDeductionPercent),
      totalJanjang: next.category === 'Sawit' ? prev.totalJanjang : 0,
    }));
    if (next.supportsCpoContract) {
      setTransactionType('Pengiriman');
    } else {
      setTransactionType('Penerimaan');
      setContractId('');
      setDoId('');
    }
  };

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
    if (match.destinationOrPartner) setDestinationOrPartner(match.destinationOrPartner);
  };

  const activeDos = useMemo(
    () =>
      deliveryOrders.filter(
        (d) => d.status === 'Berjalan' && (!contractId || d.contractId === contractId)
      ),
    [deliveryOrders, contractId]
  );

  const selectedDo = useMemo(
    () => deliveryOrders.find((d) => d.id === doId) || null,
    [deliveryOrders, doId]
  );

  const doUsedKg = useMemo(() => {
    if (!selectedDo) return 0;
    return tickets
      .filter(
        (t) => t.doId === selectedDo.id && t.status === 'Selesai' && t.id !== editingTicket?.id
      )
      .reduce((sum, t) => sum + t.nettoBersihKg, 0);
  }, [tickets, selectedDo, editingTicket]);

  const doRemainingKg = selectedDo ? Math.max(0, selectedDo.allocatedKg - doUsedKg) : null;

  const handleSelectDo = (nextDoId: string) => {
    setDoId(nextDoId);
    const foundDo = deliveryOrders.find((d) => d.id === nextDoId);
    if (foundDo) {
      setContractId(foundDo.contractId);
      setTransporterCompany(foundDo.transporterName);
      setDestinationOrPartner(foundDo.destinationName);
      const foundContract = contracts.find((c) => c.id === foundDo.contractId);
      if (foundContract) {
        setUnitPriceRp(String(foundContract.pricePerKg));
      }
    }
  };

  const parsedFirst = Number(firstWeightKg) || 0;
  const parsedSecond = secondWeightKg.trim() !== '' ? Number(secondWeightKg) : null;

  const liveCalc = useMemo(
    () =>
      calculateTicketWeights({
        firstWeightKg: parsedFirst,
        secondWeightKg: parsedSecond,
        grading,
        unitPriceRp: Number(unitPriceRp) || 0,
      }),
    [parsedFirst, parsedSecond, grading, unitPriceRp]
  );

  const doQuotaExceeded =
    doRemainingKg !== null && liveCalc.nettoBersihKg > 0 && liveCalc.nettoBersihKg > doRemainingKg;

  const resetForm = () => {
    const defCom = activeCommodities.find((c) => c.category !== 'Karet') || activeCommodities[0];
    setCompanyId(defaultCompany?.id || '');
    setMode(appSettings?.defaultWeighMode || 'timbang1');
    setTransactionType('Penerimaan');
    if (defCom) {
      setCommodityId(defCom.id);
      setGradeOrVariety(defCom.defaultGradeOptions[0] || '');
      setUnitPriceRp(String(defCom.defaultPriceRp));
      setGrading(createEmptyFruitGrading(defCom.defaultDeductionPercent));
    }
    setPlateNumber('');
    setOrigin('');
    setDestinationOrPartner('');
    setDriverName('');
    setDriverPhone('');
    setDriverLicense('');
    setTransporterCompany('');
    setSuratJalanNumber('');
    setFirstWeightKg('');
    setSecondWeightKg('');
    setCapture1Meta(null);
    setCapture2Meta(null);
    setContractId('');
    setDoId('');
    setSealTopNumber('');
    setSealBottomNumber('');
    setLoadingTempC('');
    setFfaPercent('');
    setMoisturePercent('');
    setImpuritiesPercent('');
    setNotes('');
    setErrorMsg(null);
    if (editingTicket) onCancelEdit();
  };

  const handleSubmit = async (openReceiptAfter: boolean) => {
    setErrorMsg(null);
    setSuccessBanner(null);

    if (!plateNumber.trim()) {
      setErrorMsg('Nomor kendaraan (plat nomor) wajib diisi.');
      return;
    }
    if (!origin.trim()) {
      setErrorMsg('Asal / Divisi / Kebun wajib diisi.');
      return;
    }
    if (!driverName.trim()) {
      setErrorMsg('Nama supir wajib diisi.');
      return;
    }
    if (parsedFirst <= 0) {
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
    if (mode === 'langsung' && (parsedSecond === null || parsedSecond <= 0)) {
      setErrorMsg('Berat Timbang 2 harus diisi (> 0 kg) untuk mode One Way.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        companyId: companyId || defaultCompany?.id || null,
        transactionType,
        commodityId,
        gradeOrVariety: gradeOrVariety || selectedCommodity?.defaultGradeOptions[0] || '',
        plateNumber: plateNumber.trim().toUpperCase(),
        vehicleType,
        origin: origin.trim(),
        destinationOrPartner: destinationOrPartner.trim(),
        driverName: driverName.trim(),
        driverPhone: driverPhone.trim(),
        driverLicense: driverLicense.trim(),
        transporterCompany: transporterCompany.trim(),
        suratJalanNumber: suratJalanNumber.trim(),
        firstWeightKg: parsedFirst,
        secondWeightKg: mode === 'langsung' ? parsedSecond : null,
        unitPriceRp: Number(unitPriceRp) || 0,
        fruitGrading: {
          ...grading,
          bjrKg: liveCalc.bjrKg,
        },
        contractId: contractId || null,
        doId: doId || null,
        sealTopNumber: sealTopNumber.trim(),
        sealBottomNumber: sealBottomNumber.trim(),
        loadingTempC: loadingTempC.trim() !== '' ? Number(loadingTempC) : null,
        ffaPercent: ffaPercent.trim() !== '' ? Number(ffaPercent) : null,
        moisturePercent: moisturePercent.trim() !== '' ? Number(moisturePercent) : null,
        impuritiesPercent: impuritiesPercent.trim() !== '' ? Number(impuritiesPercent) : null,
        operatorName: operatorName.trim() || 'Operator Timbang',
        notes: notes.trim(),
        weighInAt: editingTicket
          ? editingTicket.weighInAt
          : capture1Meta?.capturedIso || new Date().toISOString(),
        weighOutAt:
          mode === 'langsung' ? capture2Meta?.capturedIso || new Date().toISOString() : null,
      };

      const endpoint = editingTicket
        ? `/api/tickets/${encodeURIComponent(editingTicket.id)}`
        : '/api/tickets';
      const method = editingTicket ? 'PATCH' : 'POST';

      const res = await authFetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const resJson = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(resJson.error || 'Gagal menyimpan data timbangan ke SQL.');
      }
      const data: WeighTicket = resJson;

      setSuccessBanner(
        editingTicket
          ? `Tiket ${data.ticketNumber} (${data.plateNumber}) berhasil diselesaikan.`
          : data.status === 'Timbang 1'
            ? `Kendaraan ${data.plateNumber} masuk antrean Timbang 2 (${data.ticketNumber}).`
            : `Tiket ${data.ticketNumber} (${data.plateNumber}) tersimpan selesai.`
      );
      await onSavedTicket(data, openReceiptAfter);
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateGradingNum = (field: keyof FruitGrading, val: string) => {
    const num = Math.max(0, Number(val) || 0);
    setGrading((prev) => ({ ...prev, [field]: num }));
  };

  const calcPctKg = (pct: number) => Math.round((liveCalc.nettoAwalKg * (Number(pct) || 0)) / 100);

  const handleCapture1 = (ev: ScaleCaptureEvent) => {
    setFirstWeightKg(String(ev.kg));
    setCapture1Meta(ev);
    setErrorMsg(null);
  };

  const handleCapture2 = (ev: ScaleCaptureEvent) => {
    setMode('langsung');
    setSecondWeightKg(String(ev.kg));
    setCapture2Meta(ev);
    setErrorMsg(null);
  };

  const isSawit = selectedCommodity?.category === 'Sawit';
  const isCpo = Boolean(
    selectedCommodity?.supportsCpoContract || selectedCommodity?.category === 'CPO & Turunan'
  );
  const isWoodOrPaper =
    selectedCommodity?.category === 'Kayu' || selectedCommodity?.category === 'Kertas';
  const isMining =
    selectedCommodity?.category === 'Tambang' || selectedCommodity?.category === 'Batu & Pasir';

  const liveClock = useLiveClock(1000);
  const nowStamp = formatLocalDateTimeStamp(liveClock);
  const weightInDisplayStamp = capture1Meta
    ? `${capture1Meta.source} · ${capture1Meta.capturedAt}`
    : editingTicket
      ? formatLocalDateTimeStamp(editingTicket.weighInAt)
      : nowStamp;

  return (
    <div className="max-w-[1160px] mx-auto bg-[#F3F5F8] border border-slate-400 rounded-md shadow-xl overflow-hidden">
      {/* Classic Desktop MDI Window Title Bar */}
      <div className="bg-gradient-to-r from-[#08203E] via-[#0B3156] to-[#085A3F] text-white px-3 py-1.5 flex items-center justify-between gap-2 border-b border-slate-700">
        <div className="flex items-center gap-2 min-w-0 text-xs font-bold">
          <Scale className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="truncate">
            Weighing {selectedCommodity?.name || 'Komoditas'} ({mode === 'langsung' ? 'One Way' : 'Two Way'} ·{' '}
            {transactionType})
          </span>
          {editingTicket && (
            <span className="font-mono text-[10px] bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded font-extrabold">
              TIMBANG 2: {editingTicket.ticketNumber}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeCommodities.length > 1 && (
            <select
              aria-label="Pilih Komoditas"
              value={commodityId}
              onChange={(e) => handleCommodityChange(e.target.value)}
              className="h-6 px-2 text-[11px] font-semibold bg-[#041529] text-emerald-300 border border-emerald-700/80 rounded cursor-pointer"
            >
              {activeCommodities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={resetForm}
            title="Reset Formulir"
            className="w-6 h-6 rounded bg-red-600/90 hover:bg-red-500 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Compact Alerts */}
      {successBanner && (
        <div className="bg-emerald-700 text-white px-3 py-1 text-xs flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Check className="w-3.5 h-3.5 shrink-0" />
            {successBanner}
          </span>
          <button
            type="button"
            onClick={() => setSuccessBanner(null)}
            className="text-[11px] underline cursor-pointer"
          >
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

      {/* Upper 2-Column Compact Window Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 items-stretch">
        {/* Left Column: Dense Desktop Form Rows (6 cols) */}
        <div className="lg:col-span-6 space-y-1.5 text-xs">
          {/* No Kendaraan + Jenis */}
          <div className="grid grid-cols-12 items-center gap-2">
            <label htmlFor="plate-input" className="col-span-4 font-semibold text-slate-700">
              No Kendaraan *
            </label>
            <div className="col-span-8 flex gap-1.5">
              <input
                id="plate-input"
                list="known-plates"
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                onBlur={(e) => handleApplyHistoryPlate(e.target.value)}
                placeholder="BM 8421 QU"
                className="flex-1 h-7 px-2 font-mono uppercase font-bold bg-white border border-slate-300 rounded focus:outline-none focus:border-emerald-700"
              />
              <datalist id="known-plates">
                {knownPlates.map((k) => (
                  <option key={k.plateNumber} value={k.plateNumber}>
                    {k.driverName} · {k.origin}
                  </option>
                ))}
              </datalist>
              {knownPlates.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleApplyHistoryPlate(plateNumber)}
                  disabled={
                    !knownPlates.some(
                      (k) => k.plateNumber.toUpperCase() === plateNumber.trim().toUpperCase()
                    )
                  }
                  title="Isi Otomatis Riwayat Plat"
                  className="h-7 px-2 bg-slate-200 hover:bg-slate-300 disabled:opacity-40 text-slate-800 rounded inline-flex items-center cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                </button>
              )}
              <select
                aria-label="Jenis Kendaraan"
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

          {/* Supir */}
          <div className="grid grid-cols-12 items-center gap-2">
            <label htmlFor="driver-name" className="col-span-4 font-semibold text-slate-700">
              Supir *
            </label>
            <div className="col-span-8 flex gap-1.5">
              <input
                id="driver-name"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder="Nama supir"
                className="flex-1 h-7 px-2 bg-white border border-slate-300 rounded focus:outline-none focus:border-emerald-700"
              />
              <input
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
                placeholder="No. HP (Opsional)"
                className="w-28 h-7 px-2 font-mono bg-white border border-slate-300 rounded"
              />
            </div>
          </div>

          {/* SPBS / Surat Jalan */}
          <div className="grid grid-cols-12 items-center gap-2">
            <label htmlFor="sj-input" className="col-span-4 font-semibold text-slate-700">
              {isSawit ? 'SPBS / Surat Jalan' : 'No. Surat Jalan'}
            </label>
            <div className="col-span-8 flex gap-1.5">
              <input
                id="sj-input"
                value={suratJalanNumber}
                onChange={(e) => setSuratJalanNumber(e.target.value)}
                placeholder="SPBS / SPB-..."
                className="flex-1 h-7 px-2 font-mono bg-white border border-slate-300 rounded"
              />
              <input
                value={gradeOrVariety}
                list="grade-options"
                onChange={(e) => setGradeOrVariety(e.target.value)}
                placeholder="Mutu / Varietas"
                className="w-36 h-7 px-2 bg-white border border-slate-300 rounded"
              />
              <datalist id="grade-options">
                {selectedCommodity?.defaultGradeOptions.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Customer / Tujuan */}
          <div className="grid grid-cols-12 items-center gap-2">
            <label htmlFor="dest-input" className="col-span-4 font-semibold text-slate-700">
              Customer / Relasi
            </label>
            <input
              id="dest-input"
              value={destinationOrPartner}
              onChange={(e) => setDestinationOrPartner(e.target.value)}
              placeholder="Pembeli / Supplier / Gudang Tujuan"
              className="col-span-8 h-7 px-2 bg-white border border-slate-300 rounded focus:outline-none focus:border-emerald-700"
            />
          </div>

          {/* Asal / Divisi / Afdeling */}
          <div className="grid grid-cols-12 items-center gap-2">
            <label htmlFor="origin-input" className="col-span-4 font-semibold text-slate-700">
              {isCpo ? 'Tangki / PKS Asal *' : isMining ? 'Pit / Quarry Asal *' : 'Divisi / Asal Kebun *'}
            </label>
            <input
              id="origin-input"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder={
                isCpo
                  ? 'Storage Tank #02 · PKS'
                  : isMining
                    ? 'Quarry Blok B'
                    : 'Kebun / Afdeling / Ramp'
              }
              className="col-span-8 h-7 px-2 bg-white border border-slate-300 rounded focus:outline-none focus:border-emerald-700"
            />
          </div>

          {/* Transportir & Kop Perusahaan */}
          <div className="grid grid-cols-12 items-center gap-2">
            <label htmlFor="transporter-input" className="col-span-4 font-semibold text-slate-700">
              Transport / Kop
            </label>
            <div className="col-span-8 flex gap-1.5">
              <input
                id="transporter-input"
                value={transporterCompany}
                onChange={(e) => setTransporterCompany(e.target.value)}
                placeholder="Nama transportir / ekspedisi"
                className="flex-1 h-7 px-2 bg-white border border-slate-300 rounded"
              />
              <select
                aria-label="Kop Perusahaan"
                value={companyId}
                onChange={(e) => setCompanyId(e.target.value)}
                className="w-36 h-7 px-1.5 bg-white border border-slate-300 rounded text-[11px]"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Janjang / CPO DO / Harga */}
          {isCpo ? (
            <>
              <div className="grid grid-cols-12 items-center gap-2">
                <label className="col-span-4 font-semibold text-slate-700">Kontrak &amp; DO CPO</label>
                <div className="col-span-8 flex gap-1.5">
                  <select
                    value={contractId}
                    onChange={(e) => {
                      setContractId(e.target.value);
                      setDoId('');
                      const c = contracts.find((x) => x.id === e.target.value);
                      if (c) {
                        setTransporterCompany(c.transporterName);
                        setDestinationOrPartner(c.buyerName);
                        setUnitPriceRp(String(c.pricePerKg));
                      }
                    }}
                    className="flex-1 h-7 px-1.5 bg-white border border-slate-300 rounded"
                  >
                    <option value="">-- Kontrak CPO --</option>
                    {contracts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.contractNumber}
                      </option>
                    ))}
                  </select>
                  <select
                    value={doId}
                    onChange={(e) => handleSelectDo(e.target.value)}
                    className="flex-1 h-7 px-1.5 bg-white border border-slate-300 rounded"
                  >
                    <option value="">-- Nomor DO --</option>
                    {activeDos.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.doNumber} ({formatKg(d.allocatedKg)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-12 items-center gap-2">
                <label className="col-span-4 font-semibold text-slate-700">Segel &amp; Lab CPO</label>
                <div className="col-span-8 grid grid-cols-5 gap-1">
                  <input
                    value={sealTopNumber}
                    onChange={(e) => setSealTopNumber(e.target.value)}
                    placeholder="Segel 1"
                    className="h-7 px-1.5 font-mono text-[11px] bg-white border border-slate-300 rounded"
                  />
                  <input
                    value={sealBottomNumber}
                    onChange={(e) => setSealBottomNumber(e.target.value)}
                    placeholder="Segel 2"
                    className="h-7 px-1.5 font-mono text-[11px] bg-white border border-slate-300 rounded"
                  />
                  <input
                    type="number"
                    step="0.1"
                    value={loadingTempC}
                    onChange={(e) => setLoadingTempC(e.target.value)}
                    placeholder="°C"
                    className="h-7 px-1.5 font-mono text-[11px] text-right bg-white border border-slate-300 rounded"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={ffaPercent}
                    onChange={(e) => setFfaPercent(e.target.value)}
                    placeholder="FFA%"
                    className="h-7 px-1.5 font-mono text-[11px] text-right bg-white border border-slate-300 rounded"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={moisturePercent}
                    onChange={(e) => setMoisturePercent(e.target.value)}
                    placeholder="Air%"
                    className="h-7 px-1.5 font-mono text-[11px] text-right bg-white border border-slate-300 rounded"
                  />
                </div>
              </div>
              {doQuotaExceeded && (
                <div className="text-[11px] font-bold text-red-700 bg-red-50 border border-red-200 rounded px-2 py-0.5">
                  Sisa kuota DO: {formatKg(doRemainingKg)} (Netto melebihi sisa kuota!)
                </div>
              )}
            </>
          ) : (
            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-semibold text-slate-700">
                {isSawit ? 'Janjang (Buah) & Harga' : 'Harga (Rp/Kg) & Op.'}
              </label>
              <div className="col-span-8 flex items-center gap-1.5">
                {isSawit && (
                  <input
                    type="number"
                    min={0}
                    value={grading.totalJanjang}
                    onChange={(e) => updateGradingNum('totalJanjang', e.target.value)}
                    placeholder="Janjang"
                    className="w-24 h-7 px-2 font-mono font-semibold text-right bg-white border border-slate-300 rounded"
                  />
                )}
                <input
                  type="number"
                  min={0}
                  value={unitPriceRp}
                  onChange={(e) => setUnitPriceRp(e.target.value)}
                  placeholder="Rp/Kg"
                  className="w-28 h-7 px-2 font-mono font-semibold text-right bg-white border border-slate-300 rounded"
                />
                <input
                  value={operatorName}
                  onChange={(e) => setOperatorName(e.target.value)}
                  placeholder="Operator"
                  className="flex-1 h-7 px-2 bg-white border border-slate-300 rounded"
                />
              </div>
            </div>
          )}

          {/* Remark */}
          <div className="grid grid-cols-12 items-center gap-2">
            <label htmlFor="notes-input" className="col-span-4 font-semibold text-slate-700">
              Remark / Catatan
            </label>
            <input
              id="notes-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan kondisi muatan / BA ramp..."
              className="col-span-8 h-7 px-2 bg-white border border-slate-300 rounded"
            />
          </div>
        </div>

        {/* Right Column: Framed Digital Scale Indicator + Weight IN/OUT + Gross/Sortase/Netto (6 cols) */}
        <div className="lg:col-span-6 bg-white border-2 border-[#0D5B47] rounded-lg p-2.5 flex flex-col justify-between gap-2 shadow-xs">
          <ScaleIndicator
            variant="compact"
            preferCaptureTarget={
              mode === 'langsung' && parsedFirst > 0 ? 'second' : 'first'
            }
            onCaptureFirstWeight={handleCapture1}
            onCaptureSecondWeight={handleCapture2}
            canCaptureSecond={true}
            manualDisplayKg={
              mode === 'langsung' && parsedSecond !== null && parsedSecond > 0
                ? parsedSecond
                : parsedFirst
            }
          />

          {/* Weight IN & Weight OUT Rows (Exact Desktop Weighbridge Readout Pattern) */}
          <div className="space-y-1.5 border-t border-slate-200 pt-2">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1">
              <div>
                <div className="text-xs font-extrabold italic text-slate-900">Weight IN</div>
                <div className="font-mono text-[10px] text-slate-600 tabular-nums">
                  {scaleMode === 'numeric' ? `Manual Numeric · ${nowStamp}` : weightInDisplayStamp}
                </div>
              </div>
              <div className="flex items-baseline gap-1.5">
                <input
                  id="w1-input"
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
                  title={
                    scaleMode === 'default'
                      ? serialConnected
                        ? 'Klik GET WEIGHT / Ambil T1 untuk mengisi dari RS-232'
                        : 'Hubungkan RS-232 di menu Tools terlebih dahulu'
                      : scaleMode === 'simulation'
                        ? 'Klik GET WEIGHT / Ambil T1 dari panel Simulasi'
                        : 'Ketik berat manual dalam Kg'
                  }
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
                  Weight OUT
                </div>
                <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                  {capture2Meta
                    ? `${capture2Meta.source} · ${capture2Meta.capturedAt}`
                    : mode === 'timbang1'
                      ? 'Menunggu Timbang 2'
                      : scaleMode === 'numeric'
                        ? `Manual Numeric · ${nowStamp}`
                        : nowStamp}
                </div>
              </div>
              <div className="flex items-baseline gap-1.5">
                <input
                  id="w2-input"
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

          {/* 3-Column Gross | Sortase | Netto Display */}
          <div className="grid grid-cols-3 gap-2 pt-0.5 text-center bg-gradient-to-r from-[#062B22] via-[#093D2F] to-[#05231B] text-white rounded-md py-2 px-2">
            <div>
              <div className="text-[11px] font-bold italic text-emerald-200">Gross</div>
              <div className="font-mono text-xl font-extrabold text-white tabular-nums">
                {formatNumber(liveCalc.brutoKg)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold italic text-amber-200">
                Sortase ({formatNumber(liveCalc.totalDeductionPercent, 1)}%)
              </div>
              <div className="font-mono text-xl font-extrabold text-amber-300 tabular-nums">
                {formatNumber(liveCalc.totalDeductionKg)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold italic text-emerald-300">Netto</div>
              <div className="font-mono text-xl font-extrabold text-emerald-400 tabular-nums">
                {formatNumber(liveCalc.nettoBersihKg)}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-600 px-0.5">
            <span>
              Netto Awal: <strong className="font-mono text-slate-900">{formatKg(liveCalc.nettoAwalKg)}</strong>
              {liveCalc.bjrKg > 0 && (
                <>
                  {' '}
                  · BJR: <strong className="font-mono text-slate-900">{formatNumber(liveCalc.bjrKg, 2)} kg/jjg</strong>
                </>
              )}
            </span>
            <span className="font-mono font-bold text-emerald-800">
              Nilai: {formatCurrencyRp(liveCalc.totalValueRp)}
            </span>
          </div>
        </div>
      </div>

      {/* Compact Horizontal Sortase / Mutu Strip (Matches Classic Weighbridge Bottom Grid) */}
      <div className="mx-3 mb-2.5 bg-white border border-slate-300 rounded-md p-2 text-[11px]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-slate-200">
          <span className="font-bold text-slate-800">
            {isSawit
              ? 'Sortase Buah Sawit (TBS)'
              : isWoodOrPaper
                ? 'Potongan Kadar Air & Outthrow'
                : isMining
                  ? 'Refraksi Kadar Air & Lumpur Material'
                  : 'Potongan Mutu & Refraksi'}
          </span>
          <span className="font-mono text-amber-800 font-bold">
            Total Potongan: {formatNumber(liveCalc.totalDeductionPercent, 2)}% ={' '}
            {formatKg(liveCalc.totalDeductionKg)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-1.5">
          {/* Air */}
          <div className="flex items-center justify-between gap-1">
            <span className="text-slate-700 font-medium truncate">
              {isWoodOrPaper ? 'Kadar Air (%)' : 'Air / Hujan (%)'}
            </span>
            <div className="flex items-center gap-1 font-mono shrink-0">
              <input
                type="number"
                min={0}
                step="0.25"
                value={grading.airHujanPercent}
                onChange={(e) => updateGradingNum('airHujanPercent', e.target.value)}
                className="w-12 h-6 px-1 text-right border border-slate-300 rounded bg-white"
              />
              <span className="text-slate-500">%=</span>
              <span className="w-12 text-right font-semibold text-slate-800 bg-slate-100 border border-slate-200 rounded px-1 h-6 leading-6">
                {calcPctKg(grading.airHujanPercent)}
              </span>
            </div>
          </div>

          {/* Sampah / Kulit */}
          <div className="flex items-center justify-between gap-1">
            <span className="text-slate-700 font-medium truncate">
              {isWoodOrPaper ? 'Kulit / Outthrow (%)' : isMining ? 'Debu / Pengotor (%)' : 'Sampah (%)'}
            </span>
            <div className="flex items-center gap-1 font-mono shrink-0">
              <input
                type="number"
                min={0}
                step="0.25"
                value={grading.sampahTangkaiPercent}
                onChange={(e) => updateGradingNum('sampahTangkaiPercent', e.target.value)}
                className="w-12 h-6 px-1 text-right border border-slate-300 rounded bg-white"
              />
              <span className="text-slate-500">%=</span>
              <span className="w-12 text-right font-semibold text-slate-800 bg-slate-100 border border-slate-200 rounded px-1 h-6 leading-6">
                {calcPctKg(grading.sampahTangkaiPercent)}
              </span>
            </div>
          </div>

          {/* Pasir / Lumpur */}
          <div className="flex items-center justify-between gap-1">
            <span className="text-slate-700 font-medium truncate">Pasir / Lumpur (%)</span>
            <div className="flex items-center gap-1 font-mono shrink-0">
              <input
                type="number"
                min={0}
                step="0.25"
                value={grading.pasirLumpurPercent}
                onChange={(e) => updateGradingNum('pasirLumpurPercent', e.target.value)}
                className="w-12 h-6 px-1 text-right border border-slate-300 rounded bg-white"
              />
              <span className="text-slate-500">%=</span>
              <span className="w-12 text-right font-semibold text-slate-800 bg-slate-100 border border-slate-200 rounded px-1 h-6 leading-6">
                {calcPctKg(grading.pasirLumpurPercent)}
              </span>
            </div>
          </div>

          {/* Potongan Tetap Kg */}
          <div className="flex items-center justify-between gap-1">
            <span className="text-slate-700 font-medium truncate">Pot. Tetap / Lain</span>
            <div className="flex items-center gap-1 font-mono shrink-0">
              <input
                type="number"
                min={0}
                step="0.25"
                title="Potongan Lain (%)"
                value={grading.potonganLainPercent}
                onChange={(e) => updateGradingNum('potonganLainPercent', e.target.value)}
                className="w-11 h-6 px-1 text-right border border-slate-300 rounded bg-white"
              />
              <span className="text-slate-500">%</span>
              <input
                type="number"
                min={0}
                step="5"
                title="Potongan Tetap (Kg)"
                value={grading.potonganTetapKg}
                onChange={(e) => updateGradingNum('potonganTetapKg', e.target.value)}
                className="w-13 h-6 px-1 text-right border border-slate-300 rounded bg-white"
              />
              <span className="text-slate-500">kg</span>
            </div>
          </div>

          {/* Sawit-Specific Sortasi Row */}
          {isSawit && (
            <>
              <div className="flex items-center justify-between gap-1">
                <span className="text-slate-700 font-medium truncate">TBS Mentah (%)</span>
                <div className="flex items-center gap-1 font-mono shrink-0">
                  <input
                    type="number"
                    min={0}
                    step="0.25"
                    value={grading.buahMentahPercent}
                    onChange={(e) => updateGradingNum('buahMentahPercent', e.target.value)}
                    className="w-12 h-6 px-1 text-right border border-slate-300 rounded bg-white"
                  />
                  <span className="text-slate-500">%=</span>
                  <span className="w-12 text-right font-semibold text-slate-800 bg-slate-100 border border-slate-200 rounded px-1 h-6 leading-6">
                    {calcPctKg(grading.buahMentahPercent)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-1">
                <span className="text-slate-700 font-medium truncate">TBS Mengkal (%)</span>
                <div className="flex items-center gap-1 font-mono shrink-0">
                  <input
                    type="number"
                    min={0}
                    step="0.25"
                    value={grading.buahMengkalPercent}
                    onChange={(e) => updateGradingNum('buahMengkalPercent', e.target.value)}
                    className="w-12 h-6 px-1 text-right border border-slate-300 rounded bg-white"
                  />
                  <span className="text-slate-500">%=</span>
                  <span className="w-12 text-right font-semibold text-slate-800 bg-slate-100 border border-slate-200 rounded px-1 h-6 leading-6">
                    {calcPctKg(grading.buahMengkalPercent)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-1">
                <span className="text-slate-700 font-medium truncate">TBS Busuk (%)</span>
                <div className="flex items-center gap-1 font-mono shrink-0">
                  <input
                    type="number"
                    min={0}
                    step="0.25"
                    value={grading.buahBusukPercent}
                    onChange={(e) => updateGradingNum('buahBusukPercent', e.target.value)}
                    className="w-12 h-6 px-1 text-right border border-slate-300 rounded bg-white"
                  />
                  <span className="text-slate-500">%=</span>
                  <span className="w-12 text-right font-semibold text-slate-800 bg-slate-100 border border-slate-200 rounded px-1 h-6 leading-6">
                    {calcPctKg(grading.buahBusukPercent)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-1">
                <span className="text-slate-700 font-medium truncate">Tangkai Pjg (%)</span>
                <div className="flex items-center gap-1 font-mono shrink-0">
                  <input
                    type="number"
                    min={0}
                    step="0.25"
                    value={grading.tangkaiPanjangPercent}
                    onChange={(e) => updateGradingNum('tangkaiPanjangPercent', e.target.value)}
                    className="w-12 h-6 px-1 text-right border border-slate-300 rounded bg-white"
                  />
                  <span className="text-slate-500">%=</span>
                  <span className="w-12 text-right font-semibold text-slate-800 bg-slate-100 border border-slate-200 rounded px-1 h-6 leading-6">
                    {calcPctKg(grading.tangkaiPanjangPercent)}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Classic Bottom Window Action Bar */}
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
              Two Way (Masuk → Keluar)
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

          <div className="inline-flex rounded border border-slate-300 bg-white overflow-hidden">
            {(['Penerimaan', 'Pengiriman'] as TransactionType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTransactionType(t)}
                className={`px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  transactionType === t
                    ? 'bg-[#0A223D] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {t}
              </button>
            ))}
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
              {submitting ? 'Menyimpan...' : 'Save (Antrean Timbang 1)'}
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
                {submitting ? 'Menyimpan...' : 'Save & Print'}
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
