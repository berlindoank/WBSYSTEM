import React, { useMemo, useState } from 'react';
import { Check, Save, X } from 'lucide-react';
import type {
  CommodityConfig,
  FruitGrading,
  RubberCalcMode,
  RubberGrading,
  RubberQcStatus,
  TicketStatus,
  TransactionType,
  WeighTicket,
} from '../types';
import {
  calculateRubberWeights,
  calculateTicketWeights,
  createEmptyFruitGrading,
  createEmptyRubberGrading,
  formatCurrencyRp,
  formatKg,
  formatNumber,
} from '../utils/calculations';
import { authFetch } from '../utils/authClient';

interface EditTicketModalProps {
  ticket: WeighTicket;
  commodities: CommodityConfig[];
  onClose: () => void;
  onSaved: (updated: WeighTicket) => Promise<void> | void;
}

export const EditTicketModal: React.FC<EditTicketModalProps> = ({
  ticket,
  commodities,
  onClose,
  onSaved,
}) => {
  const [commodityId, setCommodityId] = useState(ticket.commodityId);
  const [transactionType, setTransactionType] = useState<TransactionType>(ticket.transactionType);
  const [status, setStatus] = useState<TicketStatus>(ticket.status);
  const [gradeOrVariety, setGradeOrVariety] = useState(ticket.gradeOrVariety);
  const [plateNumber, setPlateNumber] = useState(ticket.plateNumber);
  const [vehicleType, setVehicleType] = useState(ticket.vehicleType);
  const [origin, setOrigin] = useState(ticket.origin);
  const [destinationOrPartner, setDestinationOrPartner] = useState(ticket.destinationOrPartner);
  const [driverName, setDriverName] = useState(ticket.driverName);
  const [transporterCompany, setTransporterCompany] = useState(ticket.transporterCompany);
  const [suratJalanNumber, setSuratJalanNumber] = useState(ticket.suratJalanNumber);

  const [firstWeightKg, setFirstWeightKg] = useState(String(ticket.firstWeightKg));
  const [secondWeightKg, setSecondWeightKg] = useState(
    ticket.secondWeightKg !== null ? String(ticket.secondWeightKg) : ''
  );
  const [unitPriceRp, setUnitPriceRp] = useState(String(ticket.unitPriceRp));

  const [grading, setGrading] = useState<FruitGrading>(
    ticket.fruitGrading || createEmptyFruitGrading(0)
  );

  const [rubber, setRubber] = useState<RubberGrading>(
    ticket.rubberGrading || createEmptyRubberGrading(60)
  );

  // CPO fields
  const [sealTopNumber, setSealTopNumber] = useState(ticket.sealTopNumber || '');
  const [sealBottomNumber, setSealBottomNumber] = useState(ticket.sealBottomNumber || '');
  const [ffaPercent, setFfaPercent] = useState(
    ticket.ffaPercent !== null ? String(ticket.ffaPercent) : ''
  );
  const [moisturePercent, setMoisturePercent] = useState(
    ticket.moisturePercent !== null ? String(ticket.moisturePercent) : ''
  );
  const [destinationWeightKg, setDestinationWeightKg] = useState(
    ticket.destinationWeightKg !== null ? String(ticket.destinationWeightKg) : ''
  );

  const [editReason, setEditReason] = useState(ticket.editReason || '');
  const [notes, setNotes] = useState(ticket.notes || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedCommodity = useMemo(
    () => commodities.find((c) => c.id === commodityId),
    [commodities, commodityId]
  );

  const isRubber =
    selectedCommodity?.category === 'Karet' || Boolean(ticket.rubberGrading);
  const isSawit = selectedCommodity?.category === 'Sawit';
  const isCpo = Boolean(selectedCommodity?.supportsCpoContract || selectedCommodity?.category === 'CPO & Turunan');

  const parsedW1 = Math.max(0, Number(firstWeightKg) || 0);
  const parsedW2 = secondWeightKg.trim() !== '' ? Math.max(0, Number(secondWeightKg) || 0) : null;
  const parsedPrice = Math.max(0, Number(unitPriceRp) || 0);

  const liveCalc = useMemo(() => {
    if (isRubber) {
      const res = calculateRubberWeights({
        firstWeightKg: parsedW1,
        secondWeightKg: parsedW2,
        rubber,
        unitPriceRp: parsedPrice,
      });
      return {
        ...res,
        bjrKg: 0,
      };
    }
    const res = calculateTicketWeights({
      firstWeightKg: parsedW1,
      secondWeightKg: parsedW2,
      grading,
      unitPriceRp: parsedPrice,
    });
    return {
      ...res,
      dryWeightKg: 0,
      wetNetKg: res.nettoBersihKg,
    };
  }, [isRubber, parsedW1, parsedW2, parsedPrice, rubber, grading]);

  const updateGrading = (key: keyof FruitGrading, val: string) => {
    setGrading((prev) => ({ ...prev, [key]: Math.max(0, Number(val) || 0) }));
  };

  const updateRubber = (key: keyof RubberGrading, val: string | number) => {
    setRubber((prev) => {
      const next = { ...prev, [key]: val };
      if (key === 'sampleWetGram' || key === 'sampleDryGram') {
        const wet = Number(key === 'sampleWetGram' ? val : next.sampleWetGram) || 0;
        const dry = Number(key === 'sampleDryGram' ? val : next.sampleDryGram) || 0;
        if (wet > 0) {
          next.drcPercent = Number(Math.min(100, Math.max(0, (dry / wet) * 100)).toFixed(2));
        }
      }
      return next;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!plateNumber.trim() || !driverName.trim() || !origin.trim()) {
      setErrorMsg('Plat kendaraan, asal, dan nama supir wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        commodityId,
        transactionType,
        status,
        gradeOrVariety: gradeOrVariety.trim(),
        plateNumber: plateNumber.trim().toUpperCase(),
        vehicleType: vehicleType.trim(),
        origin: origin.trim(),
        destinationOrPartner: destinationOrPartner.trim(),
        driverName: driverName.trim(),
        transporterCompany: transporterCompany.trim(),
        suratJalanNumber: suratJalanNumber.trim(),
        firstWeightKg: parsedW1,
        secondWeightKg: parsedW2,
        unitPriceRp: parsedPrice,
        fruitGrading: {
          ...grading,
          bjrKg: liveCalc.bjrKg,
        },
        sealTopNumber: sealTopNumber.trim(),
        sealBottomNumber: sealBottomNumber.trim(),
        ffaPercent: ffaPercent.trim() !== '' ? Number(ffaPercent) : null,
        moisturePercent: moisturePercent.trim() !== '' ? Number(moisturePercent) : null,
        destinationWeightKg:
          destinationWeightKg.trim() !== '' ? Number(destinationWeightKg) : null,
        editReason: editReason.trim() || 'Koreksi data timbangan oleh Supervisor/Super User',
        notes: notes.trim(),
      };

      if (isRubber) {
        payload.rubberGrading = {
          ...rubber,
          wetNetKg: liveCalc.wetNetKg,
          dryWeightKg: liveCalc.dryWeightKg,
        };
      }

      const res = await authFetch(`/api/tickets/${encodeURIComponent(ticket.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Gagal menyimpan perubahan tiket ke database SQL.');
      }

      await onSaved(json as WeighTicket);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui database tiket.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-3">
      <div className="bg-white border border-slate-400 rounded-lg shadow-2xl w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Title Bar */}
        <div className="bg-gradient-to-r from-[#071830] via-[#0B2648] to-[#083A2A] text-white px-4 py-2.5 flex items-center justify-between border-b border-slate-700 shrink-0">
          <div className="flex items-center gap-2 text-xs font-bold">
            <span>Koreksi Database Tiket Sudah Ditimbang:</span>
            <span className="font-mono bg-emerald-500 text-slate-950 px-2 py-0.5 rounded">
              {ticket.ticketNumber}
            </span>
            <span className="text-slate-300 font-normal">({ticket.status})</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-300 hover:text-white rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
          {errorMsg && (
            <div className="bg-red-50 border border-red-300 text-red-900 rounded px-3 py-2 font-semibold">
              {errorMsg}
            </div>
          )}

          {/* Row 1: Commodity, Transaction, Weights */}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 bg-slate-50 border border-slate-200 rounded-md p-2.5">
            <div className="col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Komoditas</label>
              <select
                value={commodityId}
                onChange={(e) => setCommodityId(e.target.value)}
                className="w-full h-8 px-2 bg-white border border-slate-300 rounded"
              >
                {commodities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tipe</label>
              <select
                value={transactionType}
                onChange={(e) => setTransactionType(e.target.value as TransactionType)}
                className="w-full h-8 px-2 bg-white border border-slate-300 rounded"
              >
                <option value="Penerimaan">Penerimaan</option>
                <option value="Pengiriman">Pengiriman</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Status Tiket</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TicketStatus)}
                className="w-full h-8 px-2 bg-white border border-slate-300 rounded font-semibold"
              >
                <option value="Selesai">Selesai</option>
                <option value="Timbang 1">Timbang 1</option>
                <option value="Dibatalkan">Dibatalkan</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mutu / Varietas</label>
              <input
                value={gradeOrVariety}
                onChange={(e) => setGradeOrVariety(e.target.value)}
                className="w-full h-8 px-2 bg-white border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Harga (Rp/Kg)</label>
              <input
                type="number"
                min={0}
                value={unitPriceRp}
                onChange={(e) => setUnitPriceRp(e.target.value)}
                className="w-full h-8 px-2 font-mono text-right bg-white border border-slate-300 rounded"
              />
            </div>
          </div>

          {/* Row 2: Vehicle & Partner */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Plat Kendaraan *</label>
              <input
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                className="w-full h-8 px-2 font-mono font-bold uppercase border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Supir *</label>
              <input
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                className="w-full h-8 px-2 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Asal Kebun / Lokasi *</label>
              <input
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full h-8 px-2 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tujuan / Mitra</label>
              <input
                value={destinationOrPartner}
                onChange={(e) => setDestinationOrPartner(e.target.value)}
                className="w-full h-8 px-2 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Transportir</label>
              <input
                value={transporterCompany}
                onChange={(e) => setTransporterCompany(e.target.value)}
                className="w-full h-8 px-2 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">No. Surat Jalan / SPBS</label>
              <input
                value={suratJalanNumber}
                onChange={(e) => setSuratJalanNumber(e.target.value)}
                className="w-full h-8 px-2 font-mono border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Timbang 1 (Kg) *</label>
              <input
                type="number"
                min={0}
                value={firstWeightKg}
                onChange={(e) => setFirstWeightKg(e.target.value)}
                className="w-full h-8 px-2 font-mono font-bold text-right border-2 border-emerald-600 rounded bg-emerald-50/40"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Timbang 2 (Kg)</label>
              <input
                type="number"
                min={0}
                value={secondWeightKg}
                onChange={(e) => setSecondWeightKg(e.target.value)}
                placeholder="Kosong jika T1"
                className="w-full h-8 px-2 font-mono font-bold text-right border-2 border-emerald-600 rounded bg-emerald-50/40"
              />
            </div>
          </div>

          {/* Row 3: Deductions / Lab */}
          {isRubber ? (
            <div className="bg-emerald-50/60 border border-emerald-200 rounded-md p-2.5 space-y-2">
              <div className="font-bold text-emerald-950">Koreksi Lab KKK &amp; Potongan Karet</div>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-0.5">Mode Hitung</label>
                  <select
                    value={rubber.calcMode}
                    onChange={(e) => updateRubber('calcMode', e.target.value as RubberCalcMode)}
                    className="w-full h-8 px-2 bg-white border border-slate-300 rounded"
                  >
                    <option value="DRY_BASIS">Kering (KKK)</option>
                    <option value="WET_BASIS">Basah</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-0.5">KKK / DRC (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={rubber.drcPercent}
                    onChange={(e) => updateRubber('drcPercent', Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                    className="w-full h-8 px-2 font-mono text-right bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-0.5">Pot. Air (%)</label>
                  <input
                    type="number"
                    step="0.25"
                    value={rubber.waterDeductionPercent}
                    onChange={(e) => updateRubber('waterDeductionPercent', Math.max(0, Number(e.target.value) || 0))}
                    className="w-full h-8 px-2 font-mono text-right bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-0.5">Kayu / Tatal (%)</label>
                  <input
                    type="number"
                    step="0.25"
                    value={rubber.contaminantWoodPercent}
                    onChange={(e) => updateRubber('contaminantWoodPercent', Math.max(0, Number(e.target.value) || 0))}
                    className="w-full h-8 px-2 font-mono text-right bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-0.5">Penalty (Kg)</label>
                  <input
                    type="number"
                    value={rubber.penaltyKg}
                    onChange={(e) => updateRubber('penaltyKg', Math.max(0, Number(e.target.value) || 0))}
                    className="w-full h-8 px-2 font-mono text-right bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-0.5">Status QC</label>
                  <select
                    value={rubber.qcStatus}
                    onChange={(e) => updateRubber('qcStatus', e.target.value as RubberQcStatus)}
                    className="w-full h-8 px-2 bg-white border border-slate-300 rounded"
                  >
                    <option value="Lulus">Lulus</option>
                    <option value="Bersyarat">Bersyarat</option>
                    <option value="Ditolak">Ditolak</option>
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-amber-50/50 border border-amber-200 rounded-md p-2.5 space-y-2">
              <div className="font-bold text-amber-950">Koreksi Sortasi &amp; Potongan Mutu</div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-700 mb-0.5">Air (%)</label>
                  <input
                    type="number"
                    step="0.25"
                    value={grading.airHujanPercent}
                    onChange={(e) => updateGrading('airHujanPercent', e.target.value)}
                    className="w-full h-7 px-2 font-mono text-right bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-700 mb-0.5">Sampah (%)</label>
                  <input
                    type="number"
                    step="0.25"
                    value={grading.sampahTangkaiPercent}
                    onChange={(e) => updateGrading('sampahTangkaiPercent', e.target.value)}
                    className="w-full h-7 px-2 font-mono text-right bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-700 mb-0.5">Pasir (%)</label>
                  <input
                    type="number"
                    step="0.25"
                    value={grading.pasirLumpurPercent}
                    onChange={(e) => updateGrading('pasirLumpurPercent', e.target.value)}
                    className="w-full h-7 px-2 font-mono text-right bg-white border border-slate-300 rounded"
                  />
                </div>
                {isSawit && (
                  <>
                    <div>
                      <label className="block text-[11px] text-slate-700 mb-0.5">Total Janjang</label>
                      <input
                        type="number"
                        value={grading.totalJanjang}
                        onChange={(e) => updateGrading('totalJanjang', e.target.value)}
                        className="w-full h-7 px-2 font-mono text-right bg-white border border-slate-300 rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-700 mb-0.5">Mentah (%)</label>
                      <input
                        type="number"
                        step="0.25"
                        value={grading.buahMentahPercent}
                        onChange={(e) => updateGrading('buahMentahPercent', e.target.value)}
                        className="w-full h-7 px-2 font-mono text-right bg-white border border-slate-300 rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-700 mb-0.5">Busuk (%)</label>
                      <input
                        type="number"
                        step="0.25"
                        value={grading.buahBusukPercent}
                        onChange={(e) => updateGrading('buahBusukPercent', e.target.value)}
                        className="w-full h-7 px-2 font-mono text-right bg-white border border-slate-300 rounded"
                      />
                    </div>
                  </>
                )}
                <div>
                  <label className="block text-[11px] text-slate-700 mb-0.5">Pot. Lain (%)</label>
                  <input
                    type="number"
                    step="0.25"
                    value={grading.potonganLainPercent}
                    onChange={(e) => updateGrading('potonganLainPercent', e.target.value)}
                    className="w-full h-7 px-2 font-mono text-right bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-700 mb-0.5">Pot. Tetap (Kg)</label>
                  <input
                    type="number"
                    value={grading.potonganTetapKg}
                    onChange={(e) => updateGrading('potonganTetapKg', e.target.value)}
                    className="w-full h-7 px-2 font-mono text-right bg-white border border-slate-300 rounded"
                  />
                </div>
              </div>
            </div>
          )}

          {isCpo && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-slate-50 border border-slate-200 rounded-md p-2.5">
              <div>
                <label className="block text-[11px] text-slate-700 mb-0.5">Segel Atas</label>
                <input
                  value={sealTopNumber}
                  onChange={(e) => setSealTopNumber(e.target.value)}
                  className="w-full h-7 px-2 font-mono bg-white border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-700 mb-0.5">Segel Bawah</label>
                <input
                  value={sealBottomNumber}
                  onChange={(e) => setSealBottomNumber(e.target.value)}
                  className="w-full h-7 px-2 font-mono bg-white border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-700 mb-0.5">FFA (%)</label>
                <input
                  type="number"
                  step="0.01"
                  value={ffaPercent}
                  onChange={(e) => setFfaPercent(e.target.value)}
                  className="w-full h-7 px-2 font-mono text-right bg-white border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-700 mb-0.5">Moisture (%)</label>
                <input
                  type="number"
                  step="0.01"
                  value={moisturePercent}
                  onChange={(e) => setMoisturePercent(e.target.value)}
                  className="w-full h-7 px-2 font-mono text-right bg-white border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-700 mb-0.5">Berat Tujuan (Kg)</label>
                <input
                  type="number"
                  value={destinationWeightKg}
                  onChange={(e) => setDestinationWeightKg(e.target.value)}
                  className="w-full h-7 px-2 font-mono text-right bg-white border border-slate-300 rounded"
                />
              </div>
            </div>
          )}

          {/* Live Recalculated Summary Strip */}
          <div className="bg-slate-900 text-white rounded-md px-3 py-2.5 grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
            <div>
              <div className="text-[10px] text-slate-400">Bruto / Tara</div>
              <div className="font-mono font-bold text-xs">
                {formatNumber(liveCalc.brutoKg)} / {formatNumber(liveCalc.taraKg)} kg
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">Netto Awal</div>
              <div className="font-mono font-bold text-xs">{formatKg(liveCalc.nettoAwalKg)}</div>
            </div>
            <div>
              <div className="text-[10px] text-amber-300">Potongan</div>
              <div className="font-mono font-bold text-xs text-amber-300">
                -{formatKg(liveCalc.totalDeductionKg)} ({formatNumber(liveCalc.totalDeductionPercent, 1)}%)
              </div>
            </div>
            <div>
              <div className="text-[10px] text-emerald-300">
                {isRubber ? 'Netto Basah / Kering' : 'Netto Bersih'}
              </div>
              <div className="font-mono font-extrabold text-sm text-emerald-400">
                {formatKg(liveCalc.nettoBersihKg)}
                {isRubber && ` / ${formatKg(liveCalc.dryWeightKg)}`}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">Total Nilai</div>
              <div className="font-mono font-bold text-xs text-white">
                {formatCurrencyRp(liveCalc.totalValueRp)}
              </div>
            </div>
          </div>

          {/* Audit Reason & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Alasan Koreksi Database (Audit Trail)
              </label>
              <input
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="Contoh: Revisi angka tara / koreksi sortasi oleh Supervisor"
                className="w-full h-8 px-2.5 border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Catatan Tiket</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full h-8 px-2.5 border border-slate-300 rounded"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded inline-flex items-center gap-1.5 cursor-pointer"
            >
              {saving ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              {saving ? 'Menyimpan...' : 'Simpan Perubahan ke Database SQL'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
