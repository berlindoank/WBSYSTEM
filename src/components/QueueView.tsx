import React, { useState } from 'react';
import { ArrowRight, Search, Trash2, Truck } from 'lucide-react';
import type { WeighTicket } from '../types';
import { formatDateTimeId, formatKg } from '../utils/calculations';

interface QueueViewProps {
  tickets: WeighTicket[];
  onProcessSecondWeigh: (ticket: WeighTicket) => void;
  onDeleteTicket: (id: string) => void;
  onGoToWeighing: () => void;
}

export const QueueView: React.FC<QueueViewProps> = ({
  tickets,
  onProcessSecondWeigh,
  onDeleteTicket,
  onGoToWeighing,
}) => {
  const [search, setSearch] = useState('');

  const queued = tickets.filter((t) => {
    if (t.status !== 'Timbang 1') return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      t.plateNumber.toLowerCase().includes(q) ||
      t.ticketNumber.toLowerCase().includes(q) ||
      t.driverName.toLowerCase().includes(q) ||
      t.origin.toLowerCase().includes(q) ||
      t.commodityName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="bg-slate-900 text-white rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-slate-800">
        <div>
          <h2 className="text-base font-bold tracking-tight text-white">
            Antrean Kendaraan di Lokasi (Menunggu Timbang 2)
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Daftar kendaraan yang sudah menyelesaikan Timbang 1 dan sedang proses bongkar/muat atau sortasi buah.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari plat, supir, atau tiket..."
              className="h-9 pl-9 pr-3 text-sm bg-slate-800 text-white placeholder:text-slate-400 border border-slate-700 rounded-lg focus:outline-none focus:border-emerald-500 w-60"
            />
          </div>
          <button
            type="button"
            onClick={onGoToWeighing}
            className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            + Timbang Masuk Baru
          </button>
        </div>
      </div>

      {queued.length === 0 ? (
        <div className="bg-white border border-slate-300/80 rounded-xl p-10 text-center">
          <Truck className="w-8 h-8 text-slate-400 mx-auto mb-2.5" />
          <h3 className="text-sm font-bold text-slate-900">Tidak ada kendaraan dalam antrean</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            {search
              ? 'Tidak ditemukan kendaraan yang cocok dengan kata kunci pencarian Anda.'
              : 'Semua kendaraan yang masuk telah menyelesaikan Timbang 2.'}
          </p>
          <button
            type="button"
            onClick={onGoToWeighing}
            className="mt-4 px-4 py-2 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-lg cursor-pointer"
          >
            Input Timbang 1 Baru
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-300/80 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-900 text-slate-100">
                <tr>
                  <th className="text-left font-bold px-4 py-2.5 whitespace-nowrap">No. Tiket & Masuk</th>
                  <th className="text-left font-bold px-4 py-2.5 whitespace-nowrap">Kendaraan</th>
                  <th className="text-left font-bold px-4 py-2.5 whitespace-nowrap">Asal & Tujuan</th>
                  <th className="text-left font-bold px-4 py-2.5 whitespace-nowrap">Supir & Transportir</th>
                  <th className="text-left font-bold px-4 py-2.5 whitespace-nowrap">Komoditas</th>
                  <th className="text-right font-bold px-4 py-2.5 whitespace-nowrap">Timbang 1 (Kg)</th>
                  <th className="text-right font-bold px-4 py-2.5 whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {queued.map((t) => (
                  <tr key={t.id} className="hover:bg-emerald-50/40 transition-colors">
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900">{t.ticketNumber}</div>
                      <div className="text-[11px] text-slate-500">{formatDateTimeId(t.weighInAt)}</div>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900">{t.plateNumber}</div>
                      <div className="text-[11px] text-slate-500">{t.vehicleType}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{t.origin}</div>
                      <div className="text-[11px] text-slate-500">
                        {t.transactionType} · {t.destinationOrPartner || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{t.driverName}</div>
                      <div className="text-[11px] text-slate-500">
                        {[t.driverPhone, t.transporterCompany].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{t.commodityName}</div>
                      <div className="text-[11px] text-slate-500">
                        {t.doNumber ? `DO: ${t.doNumber}` : t.gradeOrVariety}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-800 whitespace-nowrap">
                      {formatKg(t.firstWeightKg)}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onProcessSecondWeigh(t)}
                          className="px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          Timbang 2
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTicket(t.id)}
                          title="Batalkan & Hapus Antrean"
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
