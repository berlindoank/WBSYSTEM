import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Cable,
  Check,
  FlaskConical,
  Keyboard,
  Lock,
  Radio,
  Save,
  ShieldAlert,
  Unplug,
} from 'lucide-react';
import type { AppSettings, ScaleOperationMode } from '../types';
import { formatNumber } from '../utils/calculations';
import { authFetch } from '../utils/authClient';
import { parseWeighbridgeFrame, useScaleSerial } from '../context/ScaleSerialContext';

interface Rs232SettingsViewProps {
  settings: AppSettings;
  isSuperUser: boolean;
  onSaved: () => Promise<void> | void;
}

const BAUD_RATES = [1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200];

const SCALE_MODES: Array<{
  id: ScaleOperationMode;
  title: string;
  badge: string;
  desc: string;
  rules: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'default',
    title: 'Mode Default (Wajib Indikator RS-232)',
    badge: 'PRODUKSI / HARDWARE',
    desc: 'Komunikasi data harus terkoneksi langsung ke indikator timbangan melalui port serial RS-232.',
    rules: 'Input berat manual pada form dikunci. Berat hanya diambil dari sinyal RS-232 indikator.',
    icon: <Cable className="w-4 h-4 text-emerald-400" />,
  },
  {
    id: 'simulation',
    title: 'Mode Simulasi (Uji Coba)',
    badge: 'TRAINING / TESTING',
    desc: 'Menjalankan panel indikator simulasi tanpa koneksi fisik timbangan untuk uji coba sistem.',
    rules: 'Operator dapat menggunakan tombol Simulasi / Zero di indikator uji coba.',
    icon: <FlaskConical className="w-4 h-4 text-amber-400" />,
  },
  {
    id: 'numeric',
    title: 'Mode Numeric (Input Manual)',
    badge: 'MANUAL / DARURAT',
    desc: 'Hasil timbangan dapat diketik langsung secara numeric pada Weight IN & Weight OUT tanpa komunikasi RS-232.',
    rules: 'Tidak memerlukan koneksi port serial; operator mengetik nilai Kg secara langsung.',
    icon: <Keyboard className="w-4 h-4 text-sky-400" />,
  },
];

export const Rs232SettingsView: React.FC<Rs232SettingsViewProps> = ({
  settings,
  isSuperUser,
  onSaved,
}) => {
  const {
    serialSupported,
    serialConnected,
    liveKg,
    isSettling,
    rawFrame,
    serialError,
    connectSerialPort,
    disconnectSerialPort,
    testSampleFrame,
  } = useScaleSerial();

  const [scaleMode, setScaleMode] = useState<ScaleOperationMode>(settings.scaleMode || 'default');
  const [portLabel, setPortLabel] = useState(settings.rs232PortLabel || 'COM1');
  const [baudRate, setBaudRate] = useState<number>(settings.rs232BaudRate || 9600);
  const [dataBits, setDataBits] = useState<7 | 8>(settings.rs232DataBits === 7 ? 7 : 8);
  const [stopBits, setStopBits] = useState<1 | 2>(settings.rs232StopBits === 2 ? 2 : 1);
  const [parity, setParity] = useState<'none' | 'even' | 'odd'>(settings.rs232Parity || 'none');
  const [sampleInput, setSampleInput] = useState('ST,GS,+0018450kg');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setScaleMode(settings.scaleMode || 'default');
    setPortLabel(settings.rs232PortLabel || 'COM1');
    setBaudRate(settings.rs232BaudRate || 9600);
    setDataBits(settings.rs232DataBits === 7 ? 7 : 8);
    setStopBits(settings.rs232StopBits === 2 ? 2 : 1);
    setParity(settings.rs232Parity || 'none');
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperUser) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setSaving(true);
    try {
      const res = await authFetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scaleMode,
          rs232PortLabel: portLabel.trim() || 'COM1',
          rs232BaudRate: baudRate,
          rs232DataBits: dataBits,
          rs232StopBits: stopBits,
          rs232Parity: parity,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Gagal menyimpan pengaturan RS-232 & Mode Timbang.');
      }
      await onSaved();
      setSuccessMsg(
        `Pengaturan tersimpan: Mode aktif kini "${
          scaleMode === 'default'
            ? 'Default (Wajib RS-232)'
            : scaleMode === 'simulation'
              ? 'Simulasi (Uji Coba)'
              : 'Numeric (Input Manual)'
        }" · Port ${portLabel.trim() || 'COM1'} (${baudRate} bps, ${dataBits}${parity[0].toUpperCase()}${stopBits}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  const parsedTest = parseWeighbridgeFrame(sampleInput);

  if (!isSuperUser) {
    return (
      <div className="max-w-3xl mx-auto bg-white border border-slate-300 rounded-xl overflow-hidden shadow-md">
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-red-600/90 flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="text-sm font-bold">Pengaturan RS-232 &amp; Mode Login Terkunci</h2>
            <p className="text-xs text-slate-300">
              Hanya Administrator Utama (Super User) yang berhak mengubah mode operasional &amp; komunikasi RS-232.
            </p>
          </div>
        </div>
        <div className="p-6 text-xs text-slate-700 space-y-2">
          <div className="flex items-center gap-2 font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Mode saat ini:{' '}
              <strong>
                {settings.scaleMode === 'default'
                  ? 'Default (Wajib Koneksi Indikator RS-232)'
                  : settings.scaleMode === 'simulation'
                    ? 'Simulasi (Uji Coba)'
                    : 'Numeric (Input Manual)'}
              </strong>{' '}
              · Port {settings.rs232PortLabel} ({settings.rs232BaudRate} bps).
            </span>
          </div>
          <p className="text-slate-600">
            Silakan login menggunakan akun <strong>Super User</strong> melalui menu{' '}
            <strong>Master → Access Login</strong> untuk mengubah mode atau menghubungkan port RS-232.
          </p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="max-w-[1160px] mx-auto space-y-3">
      {/* Header Bar */}
      <div className="bg-gradient-to-r from-[#050F1E] via-[#091E3A] to-[#0A3B2E] text-white rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-slate-700">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0">
            <Cable className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-tight">
              Tools · Pengaturan Komunikasi Data RS-232 &amp; Mode Login Indikator
            </h2>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Khusus Administrator Utama (Super User). Pengaturan RS-232 dipusatkan di sini agar tampilan menu timbangan tetap ringkas.
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Menyimpan...' : 'Simpan Pengaturan Mode & RS-232'}
        </button>
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-300 text-red-900 text-xs font-medium rounded-lg px-4 py-2.5 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-medium rounded-lg px-4 py-2.5 flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 1. Pemilihan 3 Mode Login / Operasional Timbangan */}
      <section className="bg-white border border-slate-300 rounded-xl overflow-hidden">
        <div className="bg-slate-900 text-white px-4 py-2 flex items-center justify-between text-xs font-bold">
          <span>1. Pilih Mode Operasional / Login Timbangan (Khusus Administrator Utama)</span>
          <span className="font-mono text-emerald-300 uppercase">Aktif: {scaleMode}</span>
        </div>

        <div className="p-3.5 grid grid-cols-1 md:grid-cols-3 gap-3">
          {SCALE_MODES.map((m) => {
            const active = scaleMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setScaleMode(m.id)}
                className={`text-left rounded-xl border-2 p-3.5 transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  active
                    ? 'bg-[#07271E] text-white border-emerald-500 shadow-sm'
                    : 'bg-slate-50 hover:bg-white text-slate-900 border-slate-200'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                      {m.icon}
                      {m.title}
                    </span>
                    {active && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </div>
                  <div
                    className={`inline-block font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {m.badge}
                  </div>
                  <p className={`text-[11px] leading-relaxed ${active ? 'text-slate-200' : 'text-slate-600'}`}>
                    {m.desc}
                  </p>
                </div>
                <div
                  className={`pt-2 border-t text-[10px] font-medium ${
                    active ? 'border-emerald-800 text-emerald-200' : 'border-slate-200 text-slate-500'
                  }`}
                >
                  {m.rules}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Parameter Port Serial RS-232 & Status Koneksi Live */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <section className="lg:col-span-7 bg-white border border-slate-300 rounded-xl overflow-hidden">
          <div className="bg-slate-800 text-white px-4 py-2 text-xs font-bold">
            2. Parameter Komunikasi Serial RS-232 Indikator
          </div>

          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nama Port / COM</label>
              <input
                value={portLabel}
                onChange={(e) => setPortLabel(e.target.value)}
                placeholder="COM1 / ttyUSB0"
                className="w-full h-8 px-2.5 font-mono font-bold bg-white border border-slate-300 rounded"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Baud Rate (bps)</label>
              <select
                value={baudRate}
                onChange={(e) => setBaudRate(Number(e.target.value))}
                className="w-full h-8 px-2 font-mono font-semibold bg-white border border-slate-300 rounded"
              >
                {BAUD_RATES.map((b) => (
                  <option key={b} value={b}>
                    {b} bps
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Data Bits</label>
              <select
                value={dataBits}
                onChange={(e) => setDataBits(Number(e.target.value) === 7 ? 7 : 8)}
                className="w-full h-8 px-2 font-mono font-semibold bg-white border border-slate-300 rounded"
              >
                <option value={8}>8 bit (Standar)</option>
                <option value={7}>7 bit</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Stop Bits</label>
              <select
                value={stopBits}
                onChange={(e) => setStopBits(Number(e.target.value) === 2 ? 2 : 1)}
                className="w-full h-8 px-2 font-mono font-semibold bg-white border border-slate-300 rounded"
              >
                <option value={1}>1 bit</option>
                <option value={2}>2 bit</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Parity</label>
              <select
                value={parity}
                onChange={(e) =>
                  setParity(
                    e.target.value === 'even'
                      ? 'even'
                      : e.target.value === 'odd'
                        ? 'odd'
                        : 'none'
                  )
                }
                className="w-full h-8 px-2 font-mono font-semibold bg-white border border-slate-300 rounded"
              >
                <option value="none">None (N)</option>
                <option value="even">Even (E)</option>
                <option value="odd">Odd (O)</option>
              </select>
            </div>

            <div className="flex items-end">
              {!serialConnected ? (
                <button
                  type="button"
                  disabled={!serialSupported}
                  onClick={() =>
                    void connectSerialPort({
                      portLabel: portLabel.trim() || 'COM1',
                      baudRate,
                      dataBits,
                      stopBits,
                      parity,
                    })
                  }
                  className="w-full h-8 px-3 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white font-bold rounded inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Cable className="w-3.5 h-3.5" />
                  Hubungkan RS-232
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void disconnectSerialPort()}
                  className="w-full h-8 px-3 bg-red-700 hover:bg-red-800 text-white font-bold rounded inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Unplug className="w-3.5 h-3.5" />
                  Putus RS-232
                </button>
              )}
            </div>
          </div>

          {!serialSupported && (
            <div className="mx-4 mb-3 px-3 py-2 rounded bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
              Web Serial API memerlukan Google Chrome / Microsoft Edge versi desktop (HTTPS atau localhost).
            </div>
          )}

          {serialError && (
            <div className="mx-4 mb-3 px-3 py-2 rounded bg-red-50 border border-red-200 text-[11px] text-red-800">
              {serialError}
            </div>
          )}
        </section>

        {/* 3. Monitor Live Stream RS-232 */}
        <section className="lg:col-span-5 bg-white border border-slate-300 rounded-xl overflow-hidden flex flex-col justify-between">
          <div className="bg-slate-800 text-white px-4 py-2 text-xs font-bold flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5">
              <Radio className={`w-3.5 h-3.5 ${serialConnected ? 'text-emerald-400' : 'text-slate-400'}`} />
              3. Monitor Pembacaan Indikator
            </span>
            <span className={`font-mono text-[10px] ${serialConnected ? 'text-emerald-300' : 'text-amber-300'}`}>
              {serialConnected ? `ONLINE · ${portLabel}` : 'OFFLINE'}
            </span>
          </div>

          <div className="p-4 space-y-3 text-xs">
            <div className="bg-slate-950 text-emerald-300 rounded-lg p-3 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono text-slate-400">RAW ASCII FRAME</div>
                <div className="font-mono text-xs text-emerald-200 mt-0.5">{rawFrame}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-mono text-slate-400">
                  {isSettling ? 'MOTION' : 'STABIL'}
                </div>
                <div className="font-mono text-2xl font-extrabold tabular-nums">
                  {formatNumber(liveKg)} Kg
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block font-semibold text-slate-700">
                Uji Parser Frame ASCII Indikator (Contoh: ST,GS,+0018450kg)
              </label>
              <div className="flex gap-1.5">
                <input
                  value={sampleInput}
                  onChange={(e) => setSampleInput(e.target.value)}
                  className="flex-1 h-8 px-2.5 font-mono bg-white border border-slate-300 rounded"
                />
                <button
                  type="button"
                  onClick={() => testSampleFrame(sampleInput)}
                  className="px-3 h-8 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded cursor-pointer"
                >
                  Uji Frame
                </button>
              </div>
              <div className="text-[11px] font-mono text-slate-600">
                Hasil Parse: {parsedTest.kg !== null ? `${formatNumber(parsedTest.kg)} kg` : 'Tidak valid'} ·{' '}
                Status: {parsedTest.stable === null ? 'Netral' : parsedTest.stable ? 'Stabil (ST)' : 'Gerak (US)'}
              </div>
            </div>
          </div>
        </section>
      </div>
    </form>
  );
};
