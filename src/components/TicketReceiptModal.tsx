import React from 'react';
import { Printer, X } from 'lucide-react';
import type { CompanyProfile, WeighTicket } from '../types';
import {
  formatCurrencyRp,
  formatDateTimeId,
  formatKg,
  formatNumber,
  formatRealtimeClockId,
} from '../utils/calculations';
import { useLiveClock } from '../hooks/useLiveClock';

interface TicketReceiptModalProps {
  ticket: WeighTicket | null;
  activeCompany?: CompanyProfile | null;
  onClose: () => void;
}

export const TicketReceiptModal: React.FC<TicketReceiptModalProps> = ({
  ticket,
  activeCompany,
  onClose,
}) => {
  const liveClock = useLiveClock(1000);
  if (!ticket) return null;
  const printClock = formatRealtimeClockId(liveClock);

  const displayCompanyName = ticket.companyName || activeCompany?.name || 'TIMBANGNUSA AGRO & LOGISTIK';
  const displayCompanyAddress =
    ticket.companyAddress || activeCompany?.address || 'Jembatan Timbang Terpadu · Agro, Tambang, Kayu & CPO';
  const displayCompanyPhone = ticket.companyPhone || activeCompany?.phone || '';
  const displayUnitName =
    (!ticket.companyId || ticket.companyId === activeCompany?.id) && activeCompany?.unitName
      ? activeCompany.unitName
      : '';

  const rg = ticket.rubberGrading || null;
  const hasRubberInfo = Boolean(rg);
  const hasDeduction =
    ticket.totalDeductionPercent > 0 ||
    ticket.totalDeductionKg > 0 ||
    ticket.fruitGrading.totalJanjang > 0 ||
    Boolean(rg && rg.penaltyKg > 0);
  const hasCpoInfo = Boolean(ticket.contractNumber || ticket.doNumber || ticket.sealTopNumber);
  const susutKg =
    ticket.destinationWeightKg !== null && ticket.destinationWeightKg !== undefined && ticket.nettoBersihKg > 0
      ? ticket.nettoBersihKg - ticket.destinationWeightKg
      : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl shadow-xl overflow-hidden my-8">
        {/* Modal Toolbar (hidden on print) */}
        <div className="no-print flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Slip Timbangan Digital</h3>
            <p className="text-xs text-slate-500 font-mono">
              {ticket.ticketNumber} · Jam Komputer: {printClock.fullText}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Tiket
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg cursor-pointer"
              aria-label="Tutup modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Ticket Content */}
        <div className="p-6 sm:p-8 space-y-6 text-slate-900 text-sm">
          {/* Header Slip */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-4 border-b border-slate-200">
            <div className="space-y-0.5 max-w-md">
              <h2 className="text-lg font-bold tracking-tight text-slate-900 uppercase">
                {displayCompanyName}
              </h2>
              {displayUnitName && (
                <p className="text-xs font-medium text-slate-700">{displayUnitName}</p>
              )}
              <p className="text-xs text-slate-600 leading-relaxed">
                {displayCompanyAddress}
                {displayCompanyPhone ? ` · Telp: ${displayCompanyPhone}` : ''}
              </p>
            </div>
            <div className="sm:text-right shrink-0">
              <div className="font-mono text-base font-bold text-slate-900">{ticket.ticketNumber}</div>
              <div className="text-xs text-slate-500 mt-0.5">
                {ticket.transactionType} · Status: <span className="font-semibold text-slate-800">{ticket.status}</span>
              </div>
              <div className="text-[11px] font-mono text-slate-700 mt-1 tabular-nums">
                Waktu Cetak : <strong>{printClock.fullText}</strong>
              </div>
            </div>
          </div>

          {/* Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Nomor Kendaraan</span>
              <span className="font-mono font-bold text-slate-900">{ticket.plateNumber}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Komoditas</span>
              <span className="font-semibold text-slate-900">{ticket.commodityName}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Jenis Kendaraan</span>
              <span className="text-slate-900">{ticket.vehicleType}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Mutu / Varietas</span>
              <span className="text-slate-900">{ticket.gradeOrVariety || '—'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Asal Kendaraan</span>
              <span className="font-medium text-slate-900 text-right">{ticket.origin}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Tujuan / Relasi</span>
              <span className="text-slate-900 text-right">{ticket.destinationOrPartner || '—'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Nama Supir</span>
              <span className="font-medium text-slate-900">{ticket.driverName}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">No. HP / SIM Supir</span>
              <span className="font-mono text-slate-900">
                {[ticket.driverPhone, ticket.driverLicense].filter(Boolean).join(' · ') || '—'}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Transportir</span>
              <span className="text-slate-900">{ticket.transporterCompany || '—'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">No. Surat Jalan / SPB</span>
              <span className="font-mono text-slate-900">{ticket.suratJalanNumber || '—'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Waktu Timbang 1</span>
              <span className="font-mono text-slate-900">{formatDateTimeId(ticket.weighInAt)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Waktu Timbang 2</span>
              <span className="font-mono text-slate-900">{formatDateTimeId(ticket.weighOutAt)}</span>
            </div>
          </div>

          {/* CPO Contract / DO Details if applicable */}
          {hasCpoInfo && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2 text-xs">
              <div className="font-semibold text-slate-900">Referensi Kontrak & DO Pengiriman CPO</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <div className="text-slate-500">No. Kontrak</div>
                  <div className="font-mono font-semibold text-slate-900">{ticket.contractNumber || '—'}</div>
                </div>
                <div>
                  <div className="text-slate-500">No. DO</div>
                  <div className="font-mono font-semibold text-slate-900">{ticket.doNumber || '—'}</div>
                </div>
                <div>
                  <div className="text-slate-500">Segel Atas / Bawah</div>
                  <div className="font-mono text-slate-900">
                    {[ticket.sealTopNumber, ticket.sealBottomNumber].filter(Boolean).join(' / ') || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Suhu Muat</div>
                  <div className="font-mono text-slate-900">
                    {ticket.loadingTempC !== null ? `${ticket.loadingTempC} °C` : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">FFA / Moisture / Imp.</div>
                  <div className="font-mono text-slate-900">
                    {ticket.ffaPercent ?? '—'}% / {ticket.moisturePercent ?? '—'}% / {ticket.impuritiesPercent ?? '—'}%
                  </div>
                </div>
                {ticket.destinationWeightKg !== null && (
                  <div>
                    <div className="text-slate-500">Bongkar Tujuan / Susut</div>
                    <div className="font-mono font-semibold text-slate-900">
                      {formatKg(ticket.destinationWeightKg)} ({susutKg !== null ? `${susutKg} kg` : '—'})
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Rubber Lab KKK / DRC Details if applicable */}
          {hasRubberInfo && rg && (
            <div className="bg-emerald-50/60 border border-emerald-200 rounded-lg p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-emerald-950">
                  Rincian Uji Lab KKK (DRC) & Sortasi Karet Standar Pabrik
                </div>
                <span className="font-mono font-bold text-emerald-900">
                  QC: {rg.qcStatus} · {rg.calcMode === 'DRY_BASIS' ? 'Basis Kering 100% DRC' : 'Basis Basah'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <div className="text-slate-500">Bentuk Bokar</div>
                  <div className="font-semibold text-slate-900">{rg.rubberForm}</div>
                </div>
                <div>
                  <div className="text-slate-500">Bak Sortasi / Bongkar</div>
                  <div className="font-medium text-slate-900">{rg.gradingBay || '—'}</div>
                </div>
                <div>
                  <div className="text-slate-500">Sampel Uji Lab</div>
                  <div className="font-mono text-slate-900">
                    {formatNumber(rg.sampleWetGram)} g -&gt; {formatNumber(rg.sampleDryGram)} g
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">KKK / DRC Terukur</div>
                  <div className="font-mono font-bold text-emerald-900">
                    {formatNumber(rg.drcPercent, 2)}% (Target {formatNumber(rg.targetDrcPercent, 1)}%)
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Kontaminan (Air / Tatal / Tanah)</div>
                  <div className="font-mono text-slate-900">
                    {rg.waterDeductionPercent}% / {rg.contaminantWoodPercent}% / {rg.contaminantSoilPercent}%
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Berat Kering (100% DRC)</div>
                  <div className="font-mono font-bold text-emerald-900">{formatKg(rg.dryWeightKg)}</div>
                </div>
              </div>
            </div>
          )}

          {/* Weight Table */}
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left font-semibold px-4 py-2.5">Keterangan Penimbangan</th>
                  <th className="text-right font-semibold px-4 py-2.5">Persentase</th>
                  <th className="text-right font-semibold px-4 py-2.5">Berat (Kg)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-2.5 text-slate-700">Berat Bruto (Timbang Isi)</td>
                  <td className="px-4 py-2.5 text-right font-mono text-slate-500">—</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900">
                    {formatNumber(ticket.brutoKg)}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 text-slate-700">Berat Tara (Timbang Kosong)</td>
                  <td className="px-4 py-2.5 text-right font-mono text-slate-500">—</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900">
                    {formatNumber(ticket.taraKg)}
                  </td>
                </tr>
                <tr className="bg-slate-50/70">
                  <td className="px-4 py-2.5 font-medium text-slate-900">Netto Awal (Bruto - Tara)</td>
                  <td className="px-4 py-2.5 text-right font-mono text-slate-500">100,00%</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900">
                    {formatNumber(ticket.nettoAwalKg)}
                  </td>
                </tr>

                {hasDeduction && (
                  <>
                    <tr>
                      <td className="px-4 py-2 text-slate-600">
                        {hasRubberInfo
                          ? 'Potongan Kontaminan Bokar (Air, Tatal, Tanah)'
                          : 'Potongan Mutu / Sortasi Buah'}
                        {!hasRubberInfo && ticket.fruitGrading.totalJanjang > 0 && (
                          <span className="text-slate-500 ml-1">
                            ({ticket.fruitGrading.totalJanjang} janjang · BJR {formatNumber(ticket.fruitGrading.bjrKg, 2)} kg)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-amber-700">
                        -{formatNumber(ticket.totalDeductionPercent, 2)}%
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-amber-700">
                        -{formatNumber(ticket.totalDeductionKg)}
                      </td>
                    </tr>
                    {hasRubberInfo && rg && (
                      <tr>
                        <td colSpan={3} className="px-4 py-2 text-[11px] text-slate-500 bg-slate-50/40">
                          Rincian Sortasi Karet:{' '}
                          {[
                            rg.waterDeductionPercent > 0 && `Air Bebas ${rg.waterDeductionPercent}%`,
                            rg.contaminantWoodPercent > 0 && `Tatal/Kulit ${rg.contaminantWoodPercent}%`,
                            rg.contaminantSoilPercent > 0 && `Tanah/Pasir ${rg.contaminantSoilPercent}%`,
                            rg.penaltyKg > 0 && `Penalti Tetap ${rg.penaltyKg} kg`,
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'Tidak ada potongan kontaminan'}
                        </td>
                      </tr>
                    )}
                    {!hasRubberInfo &&
                      (ticket.fruitGrading.airHujanPercent > 0 ||
                        ticket.fruitGrading.sampahTangkaiPercent > 0 ||
                        ticket.fruitGrading.buahMentahPercent > 0 ||
                        ticket.fruitGrading.buahMengkalPercent > 0 ||
                        ticket.fruitGrading.buahBusukPercent > 0 ||
                        ticket.fruitGrading.potonganTetapKg > 0) && (
                        <tr>
                          <td colSpan={3} className="px-4 py-2 text-[11px] text-slate-500 bg-slate-50/40">
                            Rincian:{' '}
                            {[
                              ticket.fruitGrading.airHujanPercent > 0 && `Air ${ticket.fruitGrading.airHujanPercent}%`,
                              ticket.fruitGrading.sampahTangkaiPercent > 0 && `Sampah ${ticket.fruitGrading.sampahTangkaiPercent}%`,
                              ticket.fruitGrading.pasirLumpurPercent > 0 && `Pasir/Lumpur ${ticket.fruitGrading.pasirLumpurPercent}%`,
                              ticket.fruitGrading.buahMentahPercent > 0 && `Mentah ${ticket.fruitGrading.buahMentahJanjang} jjg (${ticket.fruitGrading.buahMentahPercent}%)`,
                              ticket.fruitGrading.buahMengkalPercent > 0 && `Mengkal ${ticket.fruitGrading.buahMengkalJanjang} jjg (${ticket.fruitGrading.buahMengkalPercent}%)`,
                              ticket.fruitGrading.buahBusukPercent > 0 && `Busuk ${ticket.fruitGrading.buahBusukJanjang} jjg (${ticket.fruitGrading.buahBusukPercent}%)`,
                              ticket.fruitGrading.tangkaiPanjangPercent > 0 && `Tangkai Pjg ${ticket.fruitGrading.tangkaiPanjangJanjang} jjg (${ticket.fruitGrading.tangkaiPanjangPercent}%)`,
                              ticket.fruitGrading.potonganLainPercent > 0 && `Lain ${ticket.fruitGrading.potonganLainPercent}%`,
                              ticket.fruitGrading.potonganTetapKg > 0 && `Tetap ${ticket.fruitGrading.potonganTetapKg} kg`,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </td>
                        </tr>
                      )}
                  </>
                )}

                <tr className={hasRubberInfo ? 'bg-slate-50' : 'bg-emerald-50/70'}>
                  <td className="px-4 py-3 font-bold text-slate-900">
                    {hasRubberInfo ? 'NETTO BASAH BERSIH' : 'NETTO BERSIH (DIBAYAR / DIKIRIM)'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-600">
                    {formatNumber(100 - ticket.totalDeductionPercent, 2)}%
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono text-base font-bold ${
                      hasRubberInfo ? 'text-slate-900' : 'text-emerald-800'
                    }`}
                  >
                    {formatKg(ticket.nettoBersihKg)}
                  </td>
                </tr>

                {hasRubberInfo && rg && (
                  <tr className="bg-emerald-50/80 border-t border-emerald-200">
                    <td className="px-4 py-3 font-bold text-emerald-950">
                      BERAT KERING KARET (100% KKK / DRC)
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-emerald-800">
                      {formatNumber(rg.drcPercent, 2)}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-base font-extrabold text-emerald-900">
                      {formatKg(rg.dryWeightKg)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {ticket.unitPriceRp > 0 && (
            <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg text-xs">
              <span className="text-slate-600">
                Harga Satuan:{' '}
                <span className="font-mono font-medium text-slate-900">
                  {formatCurrencyRp(ticket.unitPriceRp)} / kg
                  {rg?.calcMode === 'DRY_BASIS' ? ' kering' : ''}
                </span>
              </span>
              <span className="font-semibold text-slate-900">
                Total Nilai: <span className="font-mono text-sm">{formatCurrencyRp(ticket.totalValueRp)}</span>
              </span>
            </div>
          )}

          {(ticket.notes || ticket.fruitGrading.keteranganSortasi || rg?.drcNotes) && (
            <div className="text-xs text-slate-600 space-y-1">
              {rg?.drcNotes && (
                <div>
                  <span className="font-semibold text-slate-800">Catatan Lab KKK / QC Karet: </span>
                  {rg.drcNotes}
                </div>
              )}
              {ticket.fruitGrading.keteranganSortasi && (
                <div>
                  <span className="font-semibold text-slate-800">Keterangan Sortasi: </span>
                  {ticket.fruitGrading.keteranganSortasi}
                </div>
              )}
              {ticket.notes && (
                <div>
                  <span className="font-semibold text-slate-800">Catatan: </span>
                  {ticket.notes}
                </div>
              )}
            </div>
          )}

          {/* Signatures */}
          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-200 text-center text-xs">
            <div>
              <div className="text-slate-500 mb-12">Supir / Pembawa</div>
              <div className="font-medium text-slate-900 border-t border-slate-300 pt-1">
                {ticket.driverName}
              </div>
            </div>
            <div>
              <div className="text-slate-500 mb-12">
                {hasRubberInfo ? 'Analis Lab KKK / QC' : 'Mandor Sortasi / QC'}
              </div>
              <div className="font-medium text-slate-900 border-t border-slate-300 pt-1">
                {rg?.qcInspector || '( ................................ )'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 mb-12">Operator Timbang</div>
              <div className="font-medium text-slate-900 border-t border-slate-300 pt-1">
                {ticket.operatorName}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-dashed border-slate-300 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-600 tabular-nums">
            <span>Dicetak Real-Time : {printClock.fullText}</span>
            <span>
              {ticket.lastEditedBy ? `Koreksi: ${ticket.lastEditedBy}` : `No. Tiket: ${ticket.ticketNumber}`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
