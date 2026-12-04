import React, { useMemo, useState } from 'react';
import { Plus, Scale, X } from 'lucide-react';
import type { CpoContract, CpoDeliveryOrder, WeighTicket } from '../types';
import {
  formatCurrencyRp,
  formatDateId,
  formatKg,
  formatNumber,
} from '../utils/calculations';
import { authFetch } from '../utils/authClient';

interface CpoContractsViewProps {
  contracts: CpoContract[];
  deliveryOrders: CpoDeliveryOrder[];
  tickets: WeighTicket[];
  onRefresh: () => Promise<void> | void;
}

export const CpoContractsView: React.FC<CpoContractsViewProps> = ({
  contracts,
  deliveryOrders,
  tickets,
  onRefresh,
}) => {
  const [showContractModal, setShowContractModal] = useState(false);
  const [showDoModal, setShowDoModal] = useState(false);
  const [destModalTicket, setDestModalTicket] = useState<WeighTicket | null>(null);
  const [destWeightInput, setDestWeightInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Contract Form State
  const [contractNumber, setContractNumber] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [transporterName, setTransporterName] = useState('');
  const [quotaKg, setQuotaKg] = useState('300000');
  const [pricePerKg, setPricePerKg] = useState('13500');
  const [transportRatePerKg, setTransportRatePerKg] = useState('290');
  const [tolerancePercent, setTolerancePercent] = useState('0.2');
  const [validFrom, setValidFrom] = useState(new Date().toISOString().slice(0, 10));
  const [validUntil, setValidUntil] = useState(
    new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10)
  );
  const [contractNotes, setContractNotes] = useState('');

  // DO Form State
  const [doNumber, setDoNumber] = useState('');
  const [doContractId, setDoContractId] = useState(contracts[0]?.id || '');
  const [doTransporter, setDoTransporter] = useState('');
  const [doDest, setDoDest] = useState('');
  const [doAllocatedKg, setDoAllocatedKg] = useState('100000');
  const [doFfaMax, setDoFfaMax] = useState('3.5');
  const [doMoistureMax, setDoMoistureMax] = useState('0.25');
  const [doNotes, setDoNotes] = useState('');

  const cpoTickets = useMemo(
    () => tickets.filter((t) => t.commodityCategory === 'CPO & Turunan' || Boolean(t.doId) || Boolean(t.contractId)),
    [tickets]
  );

  const getContractDeliveredKg = (cId: string) =>
    tickets
      .filter((t) => t.contractId === cId && t.status === 'Selesai')
      .reduce((sum, t) => sum + t.nettoBersihKg, 0);

  const getDoDeliveredKg = (dId: string) =>
    tickets
      .filter((t) => t.doId === dId && t.status === 'Selesai')
      .reduce((sum, t) => sum + t.nettoBersihKg, 0);

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await authFetch('/api/contracts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contractNumber,
          buyerName,
          transporterName,
          commodityName: 'CPO (Crude Palm Oil)',
          quotaKg: Number(quotaKg),
          pricePerKg: Number(pricePerKg),
          transportRatePerKg: Number(transportRatePerKg),
          tolerancePercent: Number(tolerancePercent),
          validFrom,
          validUntil,
          notes: contractNotes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal membuat kontrak.');
      await onRefresh();
      setShowContractModal(false);
      setContractNumber('');
      setBuyerName('');
      setTransporterName('');
      setContractNotes('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat kontrak.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateDo = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await authFetch('/api/delivery-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doNumber,
          contractId: doContractId || contracts[0]?.id,
          transporterName: doTransporter,
          destinationName: doDest,
          allocatedKg: Number(doAllocatedKg),
          ffaTargetMax: Number(doFfaMax),
          moistureTargetMax: Number(doMoistureMax),
          notes: doNotes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menerbitkan DO.');
      await onRefresh();
      setShowDoModal(false);
      setDoNumber('');
      setDoNotes('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menerbitkan DO.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDestinationWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destModalTicket) return;
    setSaving(true);
    try {
      const res = await authFetch(`/api/tickets/${encodeURIComponent(destModalTicket.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destinationWeightKg: Number(destWeightInput) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui berat bongkar tujuan.');
      await onRefresh();
      setDestModalTicket(null);
      setDestWeightInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui berat bongkar tujuan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="bg-slate-900 text-white rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-slate-800">
        <div>
          <h2 className="text-base font-bold tracking-tight text-white">
            Kontrak & Delivery Order (DO) Transportir CPO
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Pantau kuota kontrak, realisasi pengiriman per nomor DO, ongkos angkut transportir, serta susut timbang tujuan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setShowContractModal(true);
            }}
            className="px-4 py-2 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Buat Kontrak CPO
          </button>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              const firstContract = contracts[0];
              if (firstContract) {
                setDoContractId(firstContract.id);
                setDoTransporter(firstContract.transporterName);
                setDoDest(firstContract.buyerName);
              }
              setShowDoModal(true);
            }}
            className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Terbitkan DO Baru
          </button>
        </div>
      </div>

      {/* Contracts Grid */}
      <section className="space-y-2.5">
        <h3 className="text-sm font-bold text-slate-900">Daftar Kontrak Penjualan & Angkutan CPO</h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {contracts.map((c) => {
            const delivered = getContractDeliveredKg(c.id);
            const remaining = Math.max(0, c.quotaKg - delivered);
            const pct = Math.min(100, Math.round((delivered / Math.max(1, c.quotaKg)) * 100));

            return (
              <div key={c.id} className="bg-white border border-slate-300/80 rounded-xl overflow-hidden">
                <div className="bg-emerald-950 text-white px-4 py-3 flex items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-sm font-bold text-white">{c.contractNumber}</div>
                    <div className="text-xs text-emerald-200 mt-0.5">
                      {c.buyerName} · Transportir: <span className="font-semibold text-white">{c.transporterName}</span>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold bg-emerald-600 text-white px-2 py-0.5 rounded">
                    {c.status}
                  </span>
                </div>

                <div className="p-4 space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-slate-600">
                        Realisasi: <strong className="font-mono text-slate-900">{formatKg(delivered)}</strong> /{' '}
                        <span className="font-mono">{formatKg(c.quotaKg)}</span>
                      </span>
                      <span className="font-mono font-bold text-emerald-700">{pct}%</span>
                    </div>
                    <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2.5 border-t border-slate-200 text-xs">
                    <div>
                      <div className="text-slate-500">Sisa Kuota</div>
                      <div className="font-mono font-bold text-slate-900">{formatKg(remaining)}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Ongkos Angkut</div>
                      <div className="font-mono font-bold text-slate-900">{formatCurrencyRp(c.transportRatePerKg)}/kg</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Toleransi Susut</div>
                      <div className="font-mono font-bold text-slate-900">{formatNumber(c.tolerancePercent, 2)}%</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Masa Berlaku</div>
                      <div className="font-mono font-semibold text-slate-900">{formatDateId(c.validUntil)}</div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Delivery Orders Table */}
      <section className="bg-white border border-slate-300/80 rounded-xl overflow-hidden">
        <div className="bg-slate-900 text-white px-4 py-3">
          <h3 className="text-sm font-bold tracking-tight">Delivery Order (DO) Aktif</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-100 border-b border-slate-300 text-slate-800">
              <tr>
                <th className="text-left font-bold px-4 py-2.5">Nomor DO & Kontrak</th>
                <th className="text-left font-bold px-4 py-2.5">Transportir & Tujuan</th>
                <th className="text-left font-bold px-4 py-2.5">Syarat Mutu CPO</th>
                <th className="text-right font-bold px-4 py-2.5">Alokasi DO</th>
                <th className="text-right font-bold px-4 py-2.5">Terangkut</th>
                <th className="text-right font-bold px-4 py-2.5">Sisa Kuota</th>
                <th className="text-right font-bold px-4 py-2.5">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {deliveryOrders.map((d) => {
                const used = getDoDeliveredKg(d.id);
                const rem = Math.max(0, d.allocatedKg - used);
                const pct = Math.min(100, Math.round((used / Math.max(1, d.allocatedKg)) * 100));
                return (
                  <tr key={d.id} className="hover:bg-emerald-50/40">
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900">{d.doNumber}</div>
                      <div className="font-mono text-[11px] text-slate-500">{d.contractNumber}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{d.transporterName}</div>
                      <div className="text-[11px] text-slate-500">{d.destinationName}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                      FFA ≤ {d.ffaTargetMax}% · Moist ≤ {d.moistureTargetMax}%
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {formatKg(d.allocatedKg)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                      {formatKg(used)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-medium text-slate-700 whitespace-nowrap">
                      {formatKg(rem)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                      {pct}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Monitoring Susut Pengiriman Transportir CPO */}
      <section className="bg-white border border-slate-300/80 rounded-xl overflow-hidden">
        <div className="bg-slate-800 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold tracking-tight">
              Rekap Pengiriman & Monitoring Susut Transportir CPO
            </h3>
            <p className="text-xs text-slate-300">
              Bandingkan Netto Muat Pabrik vs Berat Bongkar Tujuan untuk menghitung susut dan klaim transportir.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-100 border-b border-slate-300 text-slate-800">
              <tr>
                <th className="text-left font-bold px-4 py-2.5">Tiket & DO</th>
                <th className="text-left font-bold px-4 py-2.5">Kendaraan & Supir</th>
                <th className="text-left font-bold px-4 py-2.5">Transportir</th>
                <th className="text-right font-bold px-4 py-2.5">Netto Muat</th>
                <th className="text-right font-bold px-4 py-2.5">Bongkar Tujuan</th>
                <th className="text-right font-bold px-4 py-2.5">Susut</th>
                <th className="text-right font-bold px-4 py-2.5">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {cpoTickets.map((t) => {
                const contract = contracts.find((c) => c.id === t.contractId);
                const tolPct = contract?.tolerancePercent ?? 0.2;
                const susutKg =
                  t.destinationWeightKg !== null && t.nettoBersihKg > 0
                    ? t.nettoBersihKg - t.destinationWeightKg
                    : null;
                const susutPct =
                  susutKg !== null && t.nettoBersihKg > 0
                    ? (susutKg / t.nettoBersihKg) * 100
                    : null;
                const overTol = susutPct !== null && susutPct > tolPct;

                return (
                  <tr key={t.id} className="hover:bg-emerald-50/40">
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900">{t.ticketNumber}</div>
                      <div className="font-mono text-[11px] text-slate-500">{t.doNumber || t.status}</div>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900">{t.plateNumber}</div>
                      <div className="text-[11px] text-slate-500">{t.driverName}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{t.transporterCompany || '—'}</div>
                      <div className="text-[11px] text-slate-500">
                        Segel: {[t.sealTopNumber, t.sealBottomNumber].filter(Boolean).join('/') || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                      {t.status === 'Selesai' ? formatKg(t.nettoBersihKg) : 'Proses Muat'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-900 whitespace-nowrap">
                      {t.destinationWeightKg !== null ? formatKg(t.destinationWeightKg) : 'Belum diinput'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono whitespace-nowrap">
                      {susutKg !== null && susutPct !== null ? (
                        <span className={overTol ? 'font-bold text-red-700' : 'font-bold text-emerald-700'}>
                          {formatKg(susutKg)} ({formatNumber(susutPct, 2)}%)
                          {overTol ? ' · Melebihi Tol.' : ' · Aman'}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {t.status === 'Selesai' && (
                        <button
                          type="button"
                          onClick={() => {
                            setDestModalTicket(t);
                            setDestWeightInput(
                              t.destinationWeightKg !== null ? String(t.destinationWeightKg) : String(t.nettoBersihKg)
                            );
                          }}
                          className="px-2.5 py-1.5 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Scale className="w-3 h-3" />
                          Input Bongkar
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Buat Kontrak */}
      {showContractModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900">Buat Kontrak Pengiriman CPO</h3>
              <button
                type="button"
                onClick={() => setShowContractModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {errorMsg && <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">{errorMsg}</div>}
            <form onSubmit={handleCreateContract} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">No. Kontrak *</label>
                  <input
                    required
                    value={contractNumber}
                    onChange={(e) => setContractNumber(e.target.value)}
                    placeholder="KTR-CPO/2026/XII/001"
                    className="w-full h-9 px-3 font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Kuota Kontrak (Kg) *</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={quotaKg}
                    onChange={(e) => setQuotaKg(e.target.value)}
                    className="w-full h-9 px-3 font-mono text-right border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Pembeli / Refinery *</label>
                <input
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="PT Wilmar Nabati Indonesia"
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Perusahaan Transportir *</label>
                <input
                  required
                  value={transporterName}
                  onChange={(e) => setTransporterName(e.target.value)}
                  placeholder="PT Trans Sawit Mandiri"
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Harga CPO (Rp/kg)</label>
                  <input
                    type="number"
                    value={pricePerKg}
                    onChange={(e) => setPricePerKg(e.target.value)}
                    className="w-full h-9 px-3 font-mono text-right border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Ongkos Angkut (Rp/kg)</label>
                  <input
                    type="number"
                    value={transportRatePerKg}
                    onChange={(e) => setTransportRatePerKg(e.target.value)}
                    className="w-full h-9 px-3 font-mono text-right border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Toleransi Susut (%)</label>
                  <input
                    type="number"
                    step="0.05"
                    value={tolerancePercent}
                    onChange={(e) => setTolerancePercent(e.target.value)}
                    className="w-full h-9 px-3 font-mono text-right border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Berlaku Dari</label>
                  <input
                    type="date"
                    value={validFrom}
                    onChange={(e) => setValidFrom(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Sampai Tanggal</label>
                  <input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Catatan Kontrak</label>
                <input
                  value={contractNotes}
                  onChange={(e) => setContractNotes(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowContractModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Kontrak'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Terbitkan DO */}
      {showDoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900">Terbitkan Delivery Order (DO) CPO</h3>
              <button
                type="button"
                onClick={() => setShowDoModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {errorMsg && <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">{errorMsg}</div>}
            <form onSubmit={handleCreateDo} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Kontrak Induk *</label>
                <select
                  value={doContractId}
                  onChange={(e) => {
                    setDoContractId(e.target.value);
                    const c = contracts.find((x) => x.id === e.target.value);
                    if (c) {
                      setDoTransporter(c.transporterName);
                      setDoDest(c.buyerName);
                    }
                  }}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg bg-white"
                >
                  {contracts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.contractNumber} · {c.buyerName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Nomor DO *</label>
                  <input
                    required
                    value={doNumber}
                    onChange={(e) => setDoNumber(e.target.value)}
                    placeholder="DO-CPO/2612/001"
                    className="w-full h-9 px-3 font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Alokasi Tonase DO (Kg) *</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={doAllocatedKg}
                    onChange={(e) => setDoAllocatedKg(e.target.value)}
                    className="w-full h-9 px-3 font-mono text-right border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Transportir Pelaksana</label>
                <input
                  value={doTransporter}
                  onChange={(e) => setDoTransporter(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Lokasi Bongkar / Bulking Tujuan</label>
                <input
                  value={doDest}
                  onChange={(e) => setDoDest(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Maks. FFA (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={doFfaMax}
                    onChange={(e) => setDoFfaMax(e.target.value)}
                    className="w-full h-9 px-3 font-mono text-right border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Maks. Moisture (%)</label>
                  <input
                    type="number"
                    step="0.05"
                    value={doMoistureMax}
                    onChange={(e) => setDoMoistureMax(e.target.value)}
                    className="w-full h-9 px-3 font-mono text-right border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowDoModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Terbitkan DO'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Input Berat Bongkar Tujuan */}
      {destModalTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Input Berat Bongkar Tujuan</h3>
                <p className="text-xs text-slate-500 font-mono">
                  {destModalTicket.ticketNumber} · {destModalTicket.plateNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDestModalTicket(null)}
                className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveDestinationWeight} className="space-y-4 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex justify-between">
                <span className="text-slate-600">Netto Muat Pabrik:</span>
                <span className="font-mono font-bold text-slate-900">{formatKg(destModalTicket.nettoBersihKg)}</span>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Berat Terima / Bongkar di Refinery Tujuan (Kg) *
                </label>
                <input
                  required
                  type="number"
                  min={0}
                  value={destWeightInput}
                  onChange={(e) => setDestWeightInput(e.target.value)}
                  className="w-full h-10 px-3 font-mono text-sm font-semibold text-right border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDestModalTicket(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Berat Bongkar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
