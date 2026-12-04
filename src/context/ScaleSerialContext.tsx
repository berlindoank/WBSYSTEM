import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AppSettings, ScaleOperationMode } from '../types';

interface SerialPortLike {
  open: (options: {
    baudRate: number;
    dataBits?: number;
    stopBits?: number;
    parity?: 'none' | 'even' | 'odd';
  }) => Promise<void>;
  close: () => Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
}

export interface Rs232ConnectionConfig {
  portLabel: string;
  baudRate: number;
  dataBits: 7 | 8;
  stopBits: 1 | 2;
  parity: 'none' | 'even' | 'odd';
}

interface ScaleSerialContextValue {
  scaleMode: ScaleOperationMode;
  serialSupported: boolean;
  serialConnected: boolean;
  liveKg: number;
  targetKg: number;
  isSettling: boolean;
  rawFrame: string;
  serialError: string | null;
  config: Rs232ConnectionConfig;
  setConfig: (next: Partial<Rs232ConnectionConfig>) => void;
  connectSerialPort: (override?: Partial<Rs232ConnectionConfig>) => Promise<boolean>;
  disconnectSerialPort: () => Promise<void>;
  applySimulatedWeight: (kg: number) => void;
  simulateRandomTruck: () => void;
  testSampleFrame: (frame: string) => void;
  syncFromSettings: (settings?: AppSettings | null) => void;
}

/**
 * Parse common weighbridge RS-232 ASCII frames such as:
 * "ST,GS,+0015840kg", "US,NT,  4120 kg", "WN015840", "15840"
 */
export function parseWeighbridgeFrame(frame: string): {
  kg: number | null;
  stable: boolean | null;
} {
  const cleaned = frame.trim();
  if (!cleaned) return { kg: null, stable: null };

  const upper = cleaned.toUpperCase();
  let stable: boolean | null = null;
  if (upper.includes('ST') || upper.includes('OK')) stable = true;
  if (upper.includes('US') || upper.includes('OL') || upper.includes('MOTION')) stable = false;

  const match = cleaned.match(/[+-]?\s*(\d+(?:[.,]\d+)?)/);
  if (!match) return { kg: null, stable };

  const numericStr = match[1].replace(',', '.');
  const parsed = Number(numericStr);
  if (Number.isNaN(parsed) || parsed < 0) return { kg: null, stable };

  return { kg: Math.round(parsed), stable };
}

const ScaleSerialContext = createContext<ScaleSerialContextValue | null>(null);

export const ScaleSerialProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [scaleMode, setScaleMode] = useState<ScaleOperationMode>('default');
  const [config, setConfigState] = useState<Rs232ConnectionConfig>({
    portLabel: 'COM1',
    baudRate: 9600,
    dataBits: 8,
    stopBits: 1,
    parity: 'none',
  });

  const [serialSupported] = useState<boolean>(
    typeof navigator !== 'undefined' && 'serial' in navigator
  );
  const [serialConnected, setSerialConnected] = useState<boolean>(false);
  const [liveKg, setLiveKg] = useState<number>(0);
  const [targetKg, setTargetKg] = useState<number>(0);
  const [isSettling, setIsSettling] = useState<boolean>(false);
  const [rawFrame, setRawFrame] = useState<string>('ST,GS,+0000000kg');
  const [serialError, setSerialError] = useState<string | null>(null);

  const portRef = useRef<SerialPortLike | null>(null);
  const readerRef = useRef<ReadableStreamDefaultReader<string> | null>(null);
  const keepReadingRef = useRef<boolean>(false);

  // Smooth step transition in simulation mode
  useEffect(() => {
    if (serialConnected || scaleMode !== 'simulation') return;
    if (liveKg === targetKg) {
      setIsSettling(false);
      setRawFrame(`ST,GS,+${String(liveKg).padStart(7, '0')}kg`);
      return;
    }
    setIsSettling(true);
    const timer = window.setTimeout(() => {
      const diff = targetKg - liveKg;
      const step = Math.abs(diff) < 25 ? diff : Math.round(diff * 0.45);
      const next = liveKg + step;
      setLiveKg(next);
      setRawFrame(`US,GS,+${String(next).padStart(7, '0')}kg`);
    }, 55);
    return () => window.clearTimeout(timer);
  }, [liveKg, targetKg, serialConnected, scaleMode]);

  // Reset zero in default mode if not connected
  useEffect(() => {
    if (scaleMode === 'default' && !serialConnected) {
      setLiveKg(0);
      setTargetKg(0);
      setIsSettling(false);
      setRawFrame('NO SIGNAL RS-232');
    } else if (scaleMode === 'simulation' && !serialConnected && liveKg === 0 && targetKg === 0) {
      setLiveKg(15840);
      setTargetKg(15840);
      setRawFrame('ST,GS,+0015840kg');
    }
  }, [scaleMode, serialConnected]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      keepReadingRef.current = false;
      readerRef.current?.cancel().catch(() => {});
      portRef.current?.close().catch(() => {});
    };
  }, []);

  const setConfig = useCallback((next: Partial<Rs232ConnectionConfig>) => {
    setConfigState((prev) => ({ ...prev, ...next }));
  }, []);

  const syncFromSettings = useCallback((settings?: AppSettings | null) => {
    if (!settings) return;
    setScaleMode(settings.scaleMode || 'default');
    setConfigState({
      portLabel: settings.rs232PortLabel || 'COM1',
      baudRate: settings.rs232BaudRate || 9600,
      dataBits: settings.rs232DataBits === 7 ? 7 : 8,
      stopBits: settings.rs232StopBits === 2 ? 2 : 1,
      parity: settings.rs232Parity || 'none',
    });
  }, []);

  const disconnectSerialPort = useCallback(async () => {
    keepReadingRef.current = false;
    try {
      await readerRef.current?.cancel();
      await portRef.current?.close();
    } catch {
      // ignore port close errors
    } finally {
      readerRef.current = null;
      portRef.current = null;
      setSerialConnected(false);
    }
  }, []);

  const connectSerialPort = useCallback(
    async (override?: Partial<Rs232ConnectionConfig>): Promise<boolean> => {
      setSerialError(null);
      const activeCfg = { ...config, ...(override || {}) };
      const navSerial = (
        navigator as unknown as {
          serial?: { requestPort: () => Promise<SerialPortLike> };
        }
      ).serial;

      if (!navSerial) {
        setSerialError(
          'Browser tidak mendukung Web Serial API. Gunakan Google Chrome atau Microsoft Edge desktop.'
        );
        return false;
      }

      try {
        if (portRef.current) {
          await disconnectSerialPort();
        }
        const port = await navSerial.requestPort();
        await port.open({
          baudRate: activeCfg.baudRate,
          dataBits: activeCfg.dataBits,
          stopBits: activeCfg.stopBits,
          parity: activeCfg.parity,
        });
        portRef.current = port;
        setSerialConnected(true);
        keepReadingRef.current = true;

        if (port.readable) {
          const textDecoder = new TextDecoderStream();
          port.readable
            .pipeTo(textDecoder.writable as unknown as WritableStream<Uint8Array>)
            .catch(() => {});
          const reader = textDecoder.readable.getReader();
          readerRef.current = reader;

          void (async () => {
            let buffer = '';
            try {
              while (keepReadingRef.current) {
                const { value, done } = await reader.read();
                if (done) break;
                if (!value) continue;
                buffer += value;
                const lines = buffer.split(/\r?\n/);
                buffer = lines.pop() || '';
                for (const line of lines) {
                  const trimmed = line.trim();
                  if (!trimmed) continue;
                  setRawFrame(trimmed);
                  const parsed = parseWeighbridgeFrame(trimmed);
                  if (parsed.kg !== null) {
                    setLiveKg(parsed.kg);
                    setTargetKg(parsed.kg);
                    setIsSettling(parsed.stable !== null ? !parsed.stable : false);
                  }
                }
              }
            } catch {
              setSerialConnected(false);
              setSerialError('Koneksi RS-232 terputus dari port indikator.');
            }
          })();
        }
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menghubungkan port serial RS-232.';
        if (!msg.toLowerCase().includes('no port selected')) {
          setSerialError(msg);
        }
        setSerialConnected(false);
        return false;
      }
    },
    [config, disconnectSerialPort]
  );

  const applySimulatedWeight = useCallback((kg: number) => {
    const clean = Math.max(0, Math.round(kg));
    setTargetKg(clean);
    setLiveKg(clean);
    setIsSettling(false);
    setRawFrame(`ST,GS,+${String(clean).padStart(7, '0')}kg`);
  }, []);

  const simulateRandomTruck = useCallback(() => {
    const randomWeight = Math.round((8500 + Math.random() * 28000) / 10) * 10;
    applySimulatedWeight(randomWeight);
  }, [applySimulatedWeight]);

  const testSampleFrame = useCallback((frame: string) => {
    setRawFrame(frame);
    const parsed = parseWeighbridgeFrame(frame);
    if (parsed.kg !== null) {
      setLiveKg(parsed.kg);
      setTargetKg(parsed.kg);
      setIsSettling(parsed.stable !== null ? !parsed.stable : false);
    }
  }, []);

  return (
    <ScaleSerialContext.Provider
      value={{
        scaleMode,
        serialSupported,
        serialConnected,
        liveKg,
        targetKg,
        isSettling,
        rawFrame,
        serialError,
        config,
        setConfig,
        connectSerialPort,
        disconnectSerialPort,
        applySimulatedWeight,
        simulateRandomTruck,
        testSampleFrame,
        syncFromSettings,
      }}
    >
      {children}
    </ScaleSerialContext.Provider>
  );
};

export function useScaleSerial() {
  const ctx = useContext(ScaleSerialContext);
  if (!ctx) {
    throw new Error('useScaleSerial must be used inside ScaleSerialProvider');
  }
  return ctx;
}
