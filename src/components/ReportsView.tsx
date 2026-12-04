import React, { useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Pencil,
  Printer,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type { CommodityConfig, CompanyProfile, CpoDeliveryOrder, WeighTicket } from '../types';
import {
  formatCurrencyRp,
  formatDateTimeId,
  formatKg,
  formatNumber,
} from '../utils/calculations';
import { downloadTicketsCsv, downloadTicketsExcelXml } from '../utils/exportReports';
import { EditTicketModal } from './EditTicketModal';

interface ReportsViewProps {
  tickets: WeighTicket[];
  commodities: CommodityConfig[];
  deliveryOrders: CpoDeliveryOrder[];
  activeCompany?: CompanyProfile | null;
  canEditTickets?: boolean;
  canExportReports?: boolean;
  onInspectTicket: (ticket: WeighTicket) => void;
  onTicketUpdated?: () => Promise<void> | void;
  onDeleteTicket?: (id: string) => Promise<void>;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  tickets,
  commodities,
  deliveryOrders,
  activeCompany,
  canEditTickets = false,
  canExportReports = true,
  onInspectTicket,
  onTicketUpdated,
  onDeleteTicket,
}) => {
  const [editingDbTicket, setEditingDbTicket] = useState<WeighTicket | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [commodityFilter, setCommodityFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'Penerimaan' | 'Pengiriman'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Selesai' | 'Timbang 1'>('ALL');
  const [doFilter, setDoFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const applyDatePreset = (preset: 'today' | '7d' | 'month' | 'all') => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    if (preset === 'all') {
      setDateFrom('');
      setDateTo('');
      return;
    }
    if (preset === 'today') {
      setDateFrom(todayStr);
      setDateTo(todayStr);
      return;
    }
    if (preset === '7d') {
      const prev = new Date(now.getTime() - 7 * 86400 * 1000).toISOString().slice(0, 10);
      setDateFrom(prev);
      setDateTo(todayStr);
      return;
    }
    const firstOfMonth = `${todayStr.slice(0, 8)}01`;
    setDateFrom(firstOfMonth);
    setDateTo(todayStr);
  };

  const resetFilters = () => {
    setSearch('');
    setCommodityFilter('ALL');
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setDoFilter('ALL');
    setDateFrom('');
    setDateTo('');
  };

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (commodityFilter !== 'ALL' && t.commodityId !== commodityFilter) return false;
      if (typeFilter !== 'ALL' && t.transactionType !== typeFilter) return false;
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (doFilter !== 'ALL' && t.doId !== doFilter) return false;

      const ticketDate = t.weighInAt.slice(0, 10);
      if (dateFrom && ticketDate < dateFrom) return false;
      if (dateTo && ticketDate > dateTo) return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = [
          t.ticketNumber,
          t.plateNumber,
          t.driverName,
          t.origin,
          t.destinationOrPartner,
          t.transporterCompany,
          t.suratJalanNumber,
          t.doNumber,
          t.contractNumber,
          t.commodityName,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [tickets, commodityFilter, typeFilter, statusFilter, doFilter, dateFrom, dateTo, search]);

  const summary = useMemo(() => {
    const completed = filteredTickets.filter((t) => t.status === 'Selesai');
    const totalBruto = completed.reduce((s, t) => s + t.brutoKg, 0);
    const totalTara = completed.reduce((s, t) => s + t.taraKg, 0);
    const totalNettoAwal = completed.reduce((s, t) => s + t.nettoAwalKg, 0);
    const totalPotonganKg = completed.reduce((s, t) => s + t.totalDeductionKg, 0);
    const totalNettoBersih = completed.reduce((s, t) => s + t.nettoBersihKg, 0);
    const totalNilaiRp = completed.reduce((s, t) => s + t.totalValueRp, 0);
    const avgPotPct = totalNettoAwal > 0 ? (totalPotonganKg / totalNettoAwal) * 100 : 0;

    return {
      countAll: filteredTickets.length,
      countDone: completed.length,
      totalBruto,
      totalTara,
      totalNettoAwal,
      totalPotonganKg,
      totalNettoBersih,
      totalNilaiRp,
      avgPotPct,
    };
  }, [filteredTickets]);

  const commodityBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        category: string;
        ritase: number;
        nettoAwalKg: number;
        potonganKg: number;
        nettoBersihKg: number;
        nilaiRp: number;
      }
    >();

    for (const t of filteredTickets) {
      if (t.status !== 'Selesai') continue;
      const prev = map.get(t.commodityId) || {
        name: t.commodityName,
        category: t.commodityCategory,
        ritase: 0,
        nettoAwalKg: 0,
        potonganKg: 0,
        nettoBersihKg: 0,
        nilaiRp: 0,
      };
      prev.ritase += 1;
      prev.nettoAwalKg += t.nettoAwalKg;
      prev.potonganKg += t.totalDeductionKg;
      prev.nettoBersihKg += t.nettoBersihKg;
      prev.nilaiRp += t.totalValueRp;
      map.set(t.commodityId, prev);
    }

    return Array.from(map.values()).sort((a, b) => b.nettoBersihKg - a.nettoBersihKg);
  }, [filteredTickets]);

  return (
    <div className="space-y-4">
      {/* Header & Tarik Data Controls */}
      <div className="bg-slate-900 text-white rounded-xl px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border border-slate-800">
        <div>
          {activeCompany && (
            <div className="text-xs font-bold text-emerald-400 uppercase mb-0.5">
              {activeCompany.name} — {activeCompany.address}
            </div>
          )}
          <h2 className="text-base font-bold tracking-tight text-white">
            Laporan Timbangan & Penarikan Data (Ekspor)
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Filter berdasarkan tanggal, komoditas, nomor kendaraan, supir, atau DO CPO lalu tarik data ke CSV / Excel.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
          {canExportReports && (
            <>
              <button
                type="button"
                disabled={filteredTickets.length === 0}
                onClick={() => downloadTicketsCsv(filteredTickets, 'Laporan_Timbangan_Agro')}
                className="px-3.5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Tarik Data CSV ({filteredTickets.length})
              </button>
              <button
                type="button"
                disabled={filteredTickets.length === 0}
                onClick={() => downloadTicketsExcelXml(filteredTickets, 'Laporan_Timbangan_Agro')}
                className="px-3.5 py-2 text-xs font-bold bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Tarik Data Excel (.xls)
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Laporan
          </button>
        </div>
      </div>

      {actionError && (
        <div className="no-print bg-red-50 border border-red-300 text-red-900 rounded-lg px-4 py-2 text-xs font-semibold">
          {actionError}
        </div>
      )}

      {/* Multi-Dimensional Filter Panel */}
      <div className="no-print bg-white border border-slate-300/80 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => applyDatePreset('all')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                !dateFrom && !dateTo ? 'bg-slate-900 text-white' : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Semua Tanggal
            </button>
            <button
              type="button"
              onClick={() => applyDatePreset('today')}
              className="px-3 py-1 text-xs font-semibold text-slate-700 hover:text-slate-900 rounded-md cursor-pointer"
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => applyDatePreset('7d')}
              className="px-3 py-1 text-xs font-semibold text-slate-700 hover:text-slate-900 rounded-md cursor-pointer"
            >
              7 Hari Terakhir
            </button>
            <button
              type="button"
              onClick={() => applyDatePreset('month')}
              className="px-3 py-1 text-xs font-semibold text-slate-700 hover:text-slate-900 rounded-md cursor-pointer"
            >
              Bulan Ini
            </button>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-semibold text-slate-700 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Filter
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari plat, supir, asal, transportir, no. DO..."
              className="w-full h-9 pl-9 pr-3 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
            />
          </div>

          <select
            value={commodityFilter}
            onChange={(e) => setCommodityFilter(e.target.value)}
            className="h-9 px-2.5 bg-white border border-slate-300 rounded-lg"
          >
            <option value="ALL">Semua Komoditas</option>
            {commodities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'Penerimaan' | 'Pengiriman')}
            className="h-9 px-2.5 bg-white border border-slate-300 rounded-lg"
          >
            <option value="ALL">Semua Tipe</option>
            <option value="Penerimaan">Penerimaan (Masuk)</option>
            <option value="Pengiriman">Pengiriman (Keluar)</option>
          </select>

          <select
            value={doFilter}
            onChange={(e) => setDoFilter(e.target.value)}
            className="h-9 px-2.5 bg-white border border-slate-300 rounded-lg"
          >
            <option value="ALL">Semua Kontrak / DO CPO</option>
            {deliveryOrders.map((d) => (
              <option key={d.id} value={d.id}>
                {d.doNumber} · {d.transporterName}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'Selesai' | 'Timbang 1')}
            className="h-9 px-2.5 bg-white border border-slate-300 rounded-lg"
          >
            <option value="ALL">Semua Status</option>
            <option value="Selesai">Selesai</option>
            <option value="Timbang 1">Antrean Timbang 1</option>
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div>
            <label className="block text-slate-600 font-medium mb-1">Dari Tanggal</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-slate-600 font-medium mb-1">Sampai Tanggal</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* 4-Column Bold KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-slate-900 text-white border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-300 font-medium">Total Transaksi / Selesai</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-white tabular-nums">
            {summary.countAll} <span className="text-sm font-normal text-slate-400">({summary.countDone} selesai)</span>
          </div>
        </div>
        <div className="bg-white border border-slate-300/80 rounded-xl p-4">
          <div className="text-xs text-slate-600 font-medium">Total Bruto / Netto Awal</div>
          <div className="mt-1 font-mono text-xl font-extrabold text-slate-900 tabular-nums">
            {formatKg(summary.totalNettoAwal)}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            Bruto: {formatKg(summary.totalBruto)}
          </div>
        </div>
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4">
          <div className="text-xs text-amber-900 font-semibold">Total Potongan Buah / Mutu</div>
          <div className="mt-1 font-mono text-xl font-extrabold text-amber-800 tabular-nums">
            -{formatKg(summary.totalPotonganKg)}
          </div>
          <div className="text-[11px] font-mono text-amber-800/80 mt-0.5">
            Rata-rata refraksi: {formatNumber(summary.avgPotPct, 2)}%
          </div>
        </div>
        <div className="bg-emerald-950 text-white border border-emerald-900 rounded-xl p-4">
          <div className="text-xs text-emerald-200 font-semibold">Total Netto Bersih</div>
          <div className="mt-1 font-mono text-xl font-extrabold text-emerald-400 tabular-nums">
            {formatKg(summary.totalNettoBersih)}
          </div>
          <div className="text-[11px] font-mono text-emerald-200/90 mt-0.5">
            Nilai: {formatCurrencyRp(summary.totalNilaiRp)}
          </div>
        </div>
      </div>

      {/* Rekapitulasi Per Komoditas */}
      {commodityBreakdown.length > 0 && (
        <section className="bg-white border border-slate-300/80 rounded-xl overflow-hidden">
          <div className="bg-slate-800 text-white px-4 py-2.5">
            <h3 className="text-sm font-bold tracking-tight">Rekapitulasi Volume Per Komoditas</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-100 border-b border-slate-300 text-slate-800">
                <tr>
                  <th className="text-left font-bold px-4 py-2">Komoditas</th>
                  <th className="text-left font-bold px-4 py-2">Kategori</th>
                  <th className="text-right font-bold px-4 py-2">Ritase</th>
                  <th className="text-right font-bold px-4 py-2">Netto Awal (Kg)</th>
                  <th className="text-right font-bold px-4 py-2">Potongan (Kg)</th>
                  <th className="text-right font-bold px-4 py-2">Netto Bersih (Kg)</th>
                  <th className="text-right font-bold px-4 py-2">Total Nilai (Rp)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {commodityBreakdown.map((item) => (
                  <tr key={item.name} className="hover:bg-emerald-50/40">
                    <td className="px-4 py-2 font-semibold text-slate-900">{item.name}</td>
                    <td className="px-4 py-2 text-slate-600">{item.category}</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold text-slate-900">{item.ritase}</td>
                    <td className="px-4 py-2 text-right font-mono text-slate-700">{formatNumber(item.nettoAwalKg)}</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold text-amber-700">
                      {item.potonganKg > 0 ? `-${formatNumber(item.potonganKg)}` : '0'}
                    </td>
                    <td className="px-4 py-2 text-right font-mono font-bold text-emerald-800">
                      {formatNumber(item.nettoBersihKg)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono font-semibold text-slate-900">
                      {formatCurrencyRp(item.nilaiRp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Detailed Ledger Table */}
      <section className="bg-white border border-slate-300/80 rounded-xl overflow-hidden">
        <div className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between">
          <h3 className="text-sm font-bold tracking-tight">
            Rincian Transaksi Timbangan ({filteredTickets.length} baris)
          </h3>
          <span className="text-xs text-slate-300">Klik baris untuk lihat & cetak slip timbang</span>
        </div>

        {filteredTickets.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Tidak ada data timbangan yang sesuai dengan filter yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-100 border-b border-slate-300 text-slate-800">
                <tr>
                  <th className="text-left font-bold px-4 py-2.5 whitespace-nowrap">Tiket & Waktu</th>
                  <th className="text-left font-bold px-4 py-2.5 whitespace-nowrap">Kendaraan & Asal</th>
                  <th className="text-left font-bold px-4 py-2.5 whitespace-nowrap">Supir & Transportir</th>
                  <th className="text-left font-bold px-4 py-2.5 whitespace-nowrap">Komoditas / DO</th>
                  <th className="text-right font-bold px-4 py-2.5 whitespace-nowrap">Bruto (Kg)</th>
                  <th className="text-right font-bold px-4 py-2.5 whitespace-nowrap">Tara (Kg)</th>
                  <th className="text-right font-bold px-4 py-2.5 whitespace-nowrap">Potongan</th>
                  <th className="text-right font-bold px-4 py-2.5 whitespace-nowrap">Netto Bersih</th>
                  <th className="text-right font-bold px-4 py-2.5 whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredTickets.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => onInspectTicket(t)}
                    className="hover:bg-emerald-50/40 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900">{t.ticketNumber}</div>
                      <div className="text-[11px] text-slate-500">
                        {formatDateTimeId(t.weighInAt)} · {t.status}
                      </div>
                      {t.lastEditedBy && (
                        <div className="text-[10px] font-semibold text-blue-700">
                          Diedit: {t.lastEditedBy}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-mono font-bold text-slate-900">{t.plateNumber}</div>
                      <div className="text-[11px] text-slate-500 max-w-[200px] truncate" title={t.origin}>
                        {t.origin}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{t.driverName}</div>
                      <div className="text-[11px] text-slate-500 max-w-[180px] truncate">
                        {[t.driverPhone, t.transporterCompany].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{t.commodityName}</div>
                      <div className="text-[11px] text-slate-500">
                        {t.doNumber ? (
                          <span className="font-mono text-emerald-700 font-semibold">{t.doNumber}</span>
                        ) : (
                          <span>
                            {t.transactionType} · {t.gradeOrVariety}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-700 whitespace-nowrap">
                      {formatNumber(t.brutoKg)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-700 whitespace-nowrap">
                      {t.status === 'Selesai' ? formatNumber(t.taraKg) : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono whitespace-nowrap">
                      {t.totalDeductionKg > 0 ? (
                        <span className="text-amber-700 font-semibold">
                          -{formatNumber(t.totalDeductionKg)} ({formatNumber(t.totalDeductionPercent, 1)}%)
                        </span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-800 whitespace-nowrap">
                      {t.status === 'Selesai' ? (
                        <div>
                          <div>{formatKg(t.nettoBersihKg)}</div>
                          {t.rubberGrading && (
                            <div className="text-[11px] font-semibold text-slate-600">
                              KKK {formatNumber(t.rubberGrading.drcPercent, 1)}% · Kering{' '}
                              {formatKg(t.rubberGrading.dryWeightKg)}
                            </div>
                          )}
                        </div>
                      ) : (
                        'Antrean'
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInspectTicket(t);
                        }}
                        className="px-2.5 py-1 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"
                      >
                        Slip
                      </button>
                      {canEditTickets && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActionError(null);
                            setEditingDbTicket(t);
                          }}
                          className="px-2.5 py-1 text-xs font-bold text-white bg-blue-700 hover:bg-blue-600 rounded-md inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Ubah Data
                        </button>
                      )}
                      {canEditTickets && onDeleteTicket && (
                        confirmDeleteId === t.id ? (
                          <button
                            type="button"
                            onClick={async (e) => {
                              e.stopPropagation();
                              try {
                                await onDeleteTicket(t.id);
                                setConfirmDeleteId(null);
                              } catch (err) {
                                setActionError(
                                  err instanceof Error ? err.message : 'Gagal menghapus tiket.'
                                );
                              }
                            }}
                            className="px-2 py-1 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                          >
                            Hapus?
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(t.id);
                            }}
                            title="Hapus Tiket dari Database"
                            className="px-2 py-1 text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md inline-flex items-center cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editingDbTicket && (
        <EditTicketModal
          ticket={editingDbTicket}
          commodities={commodities}
          onClose={() => setEditingDbTicket(null)}
          onSaved={async () => {
            if (onTicketUpdated) await onTicketUpdated();
          }}
        />
      )}
    </div>
  );
};
