import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  FlaskConical,
  Keyboard,
  Radio,
  RotateCcw,
  Scale,
} from 'lucide-react';
import { formatKg, formatLocalDateTimeStamp, formatNumber } from '../utils/calculations';
import { useScaleSerial } from '../context/ScaleSerialContext';

export interface ScaleCaptureEvent {
  kg: number;
  source: 'RS-232 Serial' | 'Simulasi Indikator' | 'Manual Numeric';
  rawFrame?: string;
  capturedAt: string;
  capturedIso: string;
}

interface ScaleIndicatorProps {
  onCaptureFirstWeight: (event: ScaleCaptureEvent) => void;
  onCaptureSecondWeight: (event: ScaleCaptureEvent) => void;
  canCaptureSecond: boolean;
  onLiveWeightChange?: (
    kg: number,
    source: 'RS-232 Serial' | 'Simulasi Indikator' | 'Manual Numeric'
  ) => void;
  variant?: 'default' | 'compact';
  preferCaptureTarget?: 'first' | 'second';
  manualDisplayKg?: number;
}

const PRESET_LOADS = [
  { label: 'Kosong (0 kg)', kg: 0 },
  { label: 'Tara Engkel', kg: 4120 },
  { label: 'Tara Tangki CPO', kg: 10240 },
  { label: 'Muat Sawit TBS', kg: 15840 },
  { label: 'Muat Tambang / Kayu', kg: 34280 },
  { label: 'Muat Tangki CPO', kg: 35620 },
];

export const ScaleIndicator: React.FC<ScaleIndicatorProps> = ({
  onCaptureFirstWeight,
  onCaptureSecondWeight,
  canCaptureSecond,
  onLiveWeightChange,
  variant = 'default',
  preferCaptureTarget = 'first',
  manualDisplayKg,
}) => {
  const {
    scaleMode,
    serialConnected,
    liveKg,
    targetKg,
    isSettling,
    rawFrame,
    config,
    applySimulatedWeight,
    simulateRandomTruck,
  } = useScaleSerial();

  const [simInput, setSimInput] = useState<string>(String(liveKg || 15840));
  const [lastCaptureNotice, setLastCaptureNotice] = useState<string | null>(null);

  useEffect(() => {
    if (scaleMode === 'simulation') {
      setSimInput(String(liveKg));
    }
  }, [liveKg, scaleMode]);

  const effectiveSource: 'RS-232 Serial' | 'Simulasi Indikator' | 'Manual Numeric' =
    scaleMode === 'default'
      ? 'RS-232 Serial'
      : scaleMode === 'simulation'
        ? 'Simulasi Indikator'
        : 'Manual Numeric';

  const displayedKg =
    scaleMode === 'numeric'
      ? Math.max(0, Math.round(manualDisplayKg ?? liveKg))
      : liveKg;

  useEffect(() => {
    onLiveWeightChange?.(displayedKg, effectiveSource);
  }, [displayedKg, effectiveSource, onLiveWeightChange]);

  const canCaptureNow =
    scaleMode === 'default' ? serialConnected : scaleMode === 'simulation';

  const handleSimInputChange = (val: string) => {
    setSimInput(val);
    const parsed = Number(val);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      applySimulatedWeight(parsed);
    }
  };

  const handleCapture1 = () => {
    if (!canCaptureNow) return;
    const effectiveKg = serialConnected ? liveKg : targetKg;
    const nowDate = new Date();
    const nowTime = formatLocalDateTimeStamp(nowDate);
    onCaptureFirstWeight({
      kg: effectiveKg,
      source: effectiveSource,
      rawFrame,
      capturedAt: nowTime,
      capturedIso: nowDate.toISOString(),
    });
    setLastCaptureNotice(`Timbang 1 diambil: ${formatKg(effectiveKg)} (${nowTime})`);
  };

  const handleCapture2 = () => {
    if (!canCaptureNow || !canCaptureSecond) return;
    const effectiveKg = serialConnected ? liveKg : targetKg;
    const nowDate = new Date();
    const nowTime = formatLocalDateTimeStamp(nowDate);
    onCaptureSecondWeight({
      kg: effectiveKg,
      source: effectiveSource,
      rawFrame,
      capturedAt: nowTime,
      capturedIso: nowDate.toISOString(),
    });
    setLastCaptureNotice(`Timbang 2 diambil: ${formatKg(effectiveKg)} (${nowTime})`);
  };

  const handleSmartGetWeight = () => {
    if (!canCaptureNow) return;
    if (preferCaptureTarget === 'second' && canCaptureSecond) {
      handleCapture2();
    } else {
      handleCapture1();
    }
  };

  if (variant === 'compact') {
    return (
      <div className="space-y-1.5">
        {/* Glossy Dark Weighbridge Indicator Head (No RS-232 Setup Here — Configured in Tools) */}
        <div className="bg-gradient-to-b from-slate-900 via-black to-slate-950 text-white rounded-xl border-2 border-slate-500 shadow-inner p-2.5 flex items-center justify-between gap-3">
          {scaleMode === 'numeric' ? (
            <div className="px-3 py-2 bg-sky-950/90 text-sky-200 font-bold text-[10px] leading-tight rounded-lg border border-sky-600/70 shrink-0 text-center">
              <Keyboard className="w-4 h-4 mx-auto mb-0.5 text-sky-300" />
              <div>MODE</div>
              <div>NUMERIC</div>
            </div>
          ) : (
            <button
              type="button"
              disabled={!canCaptureNow}
              onClick={handleSmartGetWeight}
              className="px-3 py-2.5 bg-slate-100 hover:bg-emerald-300 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-[11px] leading-tight rounded-lg border border-slate-400 shadow-sm shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
              title={
                !canCaptureNow
                  ? 'Indikator RS-232 belum terhubung (hubungkan di menu Tools oleh Super User)'
                  : preferCaptureTarget === 'second' && canCaptureSecond
                    ? 'Ambil Berat Timbang 2 (Keluar)'
                    : 'Ambil Berat Timbang 1 (Masuk)'
              }
            >
              <div>GET</div>
              <div>WEIGHT</div>
            </button>
          )}

          <div className="flex-1 text-right min-w-0">
            <div className="flex items-center justify-end gap-2 text-[10px] font-mono">
              {scaleMode === 'default' && (
                <>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      serialConnected ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    <Radio className="w-3 h-3" />
                    {serialConnected
                      ? `RS-232 ${config.portLabel} (${config.baudRate})`
                      : 'RS-232 BELUM TERKONEKSI'}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className={isSettling ? 'text-amber-300' : 'text-emerald-400 font-bold'}>
                    {serialConnected ? (isSettling ? 'MOTION' : 'STABIL') : 'OFFLINE'}
                  </span>
                </>
              )}
              {scaleMode === 'simulation' && (
                <>
                  <span className="text-amber-300 inline-flex items-center gap-1">
                    <FlaskConical className="w-3 h-3" />
                    MODE SIMULASI
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className={isSettling ? 'text-amber-300' : 'text-emerald-400 font-bold'}>
                    {isSettling ? 'MOTION' : 'STABIL'}
                  </span>
                </>
              )}
              {scaleMode === 'numeric' && (
                <span className="text-sky-300 font-bold">
                  MODE NUMERIC (INPUT MANUAL TANPA RS-232)
                </span>
              )}
            </div>

            <div className="flex items-baseline justify-end gap-1.5 mt-0.5">
              <span
                className={`font-mono text-3xl font-extrabold tracking-tight tabular-nums leading-none ${
                  scaleMode === 'default' && !serialConnected
                    ? 'text-slate-500'
                    : scaleMode === 'numeric'
                      ? 'text-sky-300'
                      : 'text-emerald-300'
                }`}
              >
                {formatNumber(displayedKg)}
              </span>
              <span className="font-mono text-sm font-bold text-slate-200">Kg</span>
            </div>
          </div>
        </div>

        {/* Mode-Specific Compact Action Strip (No RS-232 Port Setup Shown Here) */}
        {scaleMode === 'default' && (
          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
            {serialConnected ? (
              <span className="text-[11px] font-semibold text-emerald-800 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Indikator RS-232 aktif ({config.portLabel} · {config.baudRate} bps)
              </span>
            ) : (
              <span className="text-[11px] font-semibold text-amber-800 inline-flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                Mode Default: Hubungkan RS-232 di menu Tools (Super User).
              </span>
            )}

            <div className="flex items-center gap-1 ml-auto">
              <button
                type="button"
                disabled={!serialConnected}
                onClick={handleCapture1}
                className="h-6 px-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold rounded cursor-pointer disabled:cursor-not-allowed"
              >
                Ambil T1
              </button>
              <button
                type="button"
                disabled={!serialConnected || !canCaptureSecond}
                onClick={handleCapture2}
                className="h-6 px-2 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-bold rounded cursor-pointer disabled:cursor-not-allowed"
              >
                Ambil T2
              </button>
            </div>
          </div>
        )}

        {scaleMode === 'simulation' && (
          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
            <div className="flex flex-wrap items-center gap-1">
              <input
                aria-label="Input Kg Simulasi"
                type="number"
                min={0}
                step={10}
                value={simInput}
                onChange={(e) => handleSimInputChange(e.target.value)}
                className="w-20 h-6 px-1.5 font-mono text-xs font-bold text-right bg-white border border-slate-300 rounded"
              />
              <button
                type="button"
                onClick={simulateRandomTruck}
                className="h-6 px-2 bg-emerald-700 hover:bg-emerald-600 text-white font-semibold rounded cursor-pointer"
              >
                Simulasi
              </button>
              <button
                type="button"
                onClick={() => applySimulatedWeight(0)}
                className="h-6 px-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold rounded cursor-pointer"
              >
                Zero
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleCapture1}
                className="h-6 px-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded cursor-pointer"
              >
                Ambil T1
              </button>
              <button
                type="button"
                onClick={handleCapture2}
                disabled={!canCaptureSecond}
                className="h-6 px-2 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-bold rounded cursor-pointer"
              >
                Ambil T2
              </button>
            </div>
          </div>
        )}

        {scaleMode === 'numeric' && (
          <div className="px-2 py-1 rounded bg-sky-50 border border-sky-200 text-[11px] font-medium text-sky-900">
            Mode Numeric aktif: ketik langsung angka berat pada kolom <strong>Weight IN</strong> &amp;{' '}
            <strong>Weight OUT</strong> di bawah.
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-r from-[#042419] via-[#063827] to-[#052B20] text-emerald-50 rounded-xl border border-emerald-700/80 shadow-sm px-4 py-3.5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-emerald-900/90 border border-emerald-500/60 flex items-center justify-center shrink-0">
            <Scale className="w-5 h-5 text-emerald-300" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-200/80">
              <span>Indikator Digital · 60.000 kg</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-emerald-100">
                {scaleMode === 'default'
                  ? serialConnected
                    ? `RS-232 (${config.portLabel} · ${config.baudRate} bps)`
                    : 'RS-232 OFFLINE'
                  : scaleMode === 'simulation'
                    ? 'Mode Simulasi'
                    : 'Mode Numeric Manual'}
              </span>
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="font-mono text-3xl sm:text-4xl font-extrabold tracking-tight text-emerald-300 tabular-nums">
                {formatNumber(displayedKg)}
              </span>
              <span className="font-mono text-xs font-bold text-emerald-100">KG</span>
              <span className="font-mono text-[11px] text-emerald-300/70 hidden sm:inline">
                {rawFrame}
              </span>
            </div>
          </div>
        </div>

        {scaleMode === 'simulation' && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={0}
              step={10}
              value={simInput}
              onChange={(e) => handleSimInputChange(e.target.value)}
              className="w-24 h-8 px-2 bg-[#031B13] border border-emerald-700/70 rounded-lg text-right font-mono text-sm font-bold text-white"
            />
            <button
              type="button"
              onClick={simulateRandomTruck}
              className="px-3 py-2 text-xs font-semibold bg-[#083022] hover:bg-[#0B412E] text-emerald-50 border border-emerald-700/70 rounded-lg cursor-pointer"
            >
              Simulasi Muatan
            </button>
            <button
              type="button"
              onClick={() => applySimulatedWeight(0)}
              className="px-3 py-2 text-xs font-semibold bg-[#083022] hover:bg-[#0B412E] text-emerald-100 border border-emerald-700/70 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Zero
            </button>
          </div>
        )}

        {scaleMode !== 'numeric' && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!canCaptureNow}
              onClick={handleCapture1}
              className="px-4 py-2 text-xs font-extrabold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              Ambil Timbang 1
            </button>
            <button
              type="button"
              disabled={!canCaptureNow || !canCaptureSecond}
              onClick={handleCapture2}
              className="px-4 py-2 text-xs font-extrabold bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              Ambil Timbang 2
            </button>
          </div>
        )}
      </div>

      {scaleMode === 'simulation' && (
        <div className="mt-3 pt-2.5 border-t border-emerald-800/70 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-emerald-200/80 mr-1">Preset cepat:</span>
            {PRESET_LOADS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applySimulatedWeight(p.kg)}
                className={`px-2.5 py-1 text-[11px] rounded-md cursor-pointer ${
                  targetKg === p.kg
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'bg-[#083022] text-emerald-100 hover:bg-[#0C4430] border border-emerald-800/80'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {lastCaptureNotice && (
            <div className="text-xs font-mono font-semibold text-emerald-300">
              {lastCaptureNotice}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
