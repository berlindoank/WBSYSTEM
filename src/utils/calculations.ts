import { FruitGrading, RubberGrading } from '../types';

export function createEmptyFruitGrading(defaultPercent = 0): FruitGrading {
  return {
    airHujanPercent: defaultPercent,
    sampahTangkaiPercent: 0,
    pasirLumpurPercent: 0,
    buahMentahJanjang: 0,
    buahMentahPercent: 0,
    buahMengkalJanjang: 0,
    buahMengkalPercent: 0,
    buahBusukJanjang: 0,
    buahBusukPercent: 0,
    tangkaiPanjangJanjang: 0,
    tangkaiPanjangPercent: 0,
    potonganLainPercent: 0,
    potonganTetapKg: 0,
    totalJanjang: 0,
    bjrKg: 0,
    keteranganSortasi: '',
  };
}

export function createEmptyRubberGrading(defaultDrc = 60): RubberGrading {
  return {
    rubberForm: 'Slab Kebun',
    calcMode: 'DRY_BASIS',
    sampleWetGram: 1000,
    sampleDryGram: Math.round((1000 * defaultDrc) / 100),
    drcPercent: defaultDrc,
    targetDrcPercent: 60,
    waterDeductionPercent: 2.0,
    contaminantWoodPercent: 1.0,
    contaminantSoilPercent: 0,
    penaltyKg: 0,
    wetNetKg: 0,
    dryWeightKg: 0,
    qcStatus: 'Lulus',
    qcInspector: 'Analis Lab QC',
    gradingBay: 'Bak Sortasi 01 - Slab',
    drcNotes: '',
  };
}

export function calculateRubberWeights(params: {
  firstWeightKg: number;
  secondWeightKg: number | null;
  rubber: RubberGrading;
  unitPriceRp: number;
}) {
  const w1 = Math.max(0, Number(params.firstWeightKg) || 0);
  const w2 =
    params.secondWeightKg !== null && params.secondWeightKg !== undefined
      ? Math.max(0, Number(params.secondWeightKg) || 0)
      : null;

  const brutoKg = w2 !== null ? Math.max(w1, w2) : w1;
  const taraKg = w2 !== null ? Math.min(w1, w2) : 0;
  const nettoAwalKg = w2 !== null ? Math.max(0, brutoKg - taraKg) : 0;

  const r = params.rubber;
  const totalDeductionPercent = Number(
    (
      Math.max(0, Number(r.waterDeductionPercent) || 0) +
      Math.max(0, Number(r.contaminantWoodPercent) || 0) +
      Math.max(0, Number(r.contaminantSoilPercent) || 0)
    ).toFixed(2)
  );

  const percentDeductionKg = Math.round((nettoAwalKg * totalDeductionPercent) / 100);
  const penaltyKg = Math.max(0, Math.round(Number(r.penaltyKg) || 0));
  const totalDeductionKg = w2 !== null ? Math.min(nettoAwalKg, percentDeductionKg + penaltyKg) : 0;
  const wetNetKg = w2 !== null ? Math.max(0, nettoAwalKg - totalDeductionKg) : 0;

  const drcPercent = Math.min(100, Math.max(0, Number(r.drcPercent) || 0));
  const dryWeightKg = w2 !== null ? Math.round((wetNetKg * drcPercent) / 100) : 0;

  const unitPriceRp = Math.max(0, Number(params.unitPriceRp) || 0);
  const payableWeightKg = r.calcMode === 'DRY_BASIS' ? dryWeightKg : wetNetKg;
  const totalValueRp = Math.round(payableWeightKg * unitPriceRp);

  return {
    brutoKg,
    taraKg,
    nettoAwalKg,
    totalDeductionPercent,
    totalDeductionKg,
    wetNetKg,
    nettoBersihKg: wetNetKg,
    dryWeightKg,
    drcPercent,
    totalValueRp,
  };
}

export function calculateTicketWeights(params: {
  firstWeightKg: number;
  secondWeightKg: number | null;
  grading: FruitGrading;
  unitPriceRp: number;
}) {
  const w1 = Math.max(0, Number(params.firstWeightKg) || 0);
  const w2 = params.secondWeightKg !== null && params.secondWeightKg !== undefined
    ? Math.max(0, Number(params.secondWeightKg) || 0)
    : null;

  const brutoKg = w2 !== null ? Math.max(w1, w2) : w1;
  const taraKg = w2 !== null ? Math.min(w1, w2) : 0;
  const nettoAwalKg = w2 !== null ? Math.max(0, brutoKg - taraKg) : 0;

  const g = params.grading;
  const totalDeductionPercent = Number(
    (
      (Number(g.airHujanPercent) || 0) +
      (Number(g.sampahTangkaiPercent) || 0) +
      (Number(g.pasirLumpurPercent) || 0) +
      (Number(g.buahMentahPercent) || 0) +
      (Number(g.buahMengkalPercent) || 0) +
      (Number(g.buahBusukPercent) || 0) +
      (Number(g.tangkaiPanjangPercent) || 0) +
      (Number(g.potonganLainPercent) || 0)
    ).toFixed(2)
  );

  const percentDeductionKg = Math.round((nettoAwalKg * totalDeductionPercent) / 100);
  const fixedKg = Math.max(0, Math.round(Number(g.potonganTetapKg) || 0));
  const totalDeductionKg = w2 !== null ? Math.min(nettoAwalKg, percentDeductionKg + fixedKg) : 0;
  const nettoBersihKg = w2 !== null ? Math.max(0, nettoAwalKg - totalDeductionKg) : 0;

  const totalJanjang = Math.max(0, Number(g.totalJanjang) || 0);
  const bjrKg = w2 !== null && totalJanjang > 0
    ? Number((nettoAwalKg / totalJanjang).toFixed(2))
    : 0;

  const unitPriceRp = Math.max(0, Number(params.unitPriceRp) || 0);
  const totalValueRp = Math.round(nettoBersihKg * unitPriceRp);

  return {
    brutoKg,
    taraKg,
    nettoAwalKg,
    totalDeductionPercent,
    totalDeductionKg,
    nettoBersihKg,
    bjrKg,
    totalValueRp,
  };
}

export function formatKg(kg: number | null | undefined): string {
  if (kg === null || kg === undefined || Number.isNaN(kg)) return '—';
  return `${new Intl.NumberFormat('id-ID').format(Math.round(kg))} kg`;
}

export function formatNumber(n: number | null | undefined, decimals = 0): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

export function formatCurrencyRp(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateTimeId(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(d);
}

export function formatLocalDateTimeStamp(dateInput: Date | string | null | undefined = new Date()): string {
  if (!dateInput) return '—';
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function formatRealtimeClockId(date: Date): {
  dateText: string;
  timeText: string;
  fullText: string;
} {
  const dateText = new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
  const timeText = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
  return {
    dateText,
    timeText,
    fullText: `${dateText} · ${timeText}`,
  };
}

export function formatDateId(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}
