import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Building2,
  Cable,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Droplets,
  FileText,
  HelpCircle,
  Layers,
  LogOut,
  Menu,
  RefreshCw,
  Scale,
  Settings,
  ShieldCheck,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AppDatabase,
  AppUser,
  AuthStatus,
  CommodityConfig,
  TransactionType,
  WeighTicket,
} from './types';
import {
  formatKg,
  formatLocalDateTimeStamp,
  formatRealtimeClockId,
} from './utils/calculations';
import { useLiveClock } from './hooks/useLiveClock';
import { downloadTicketsCsv } from './utils/exportReports';
import { authFetch, setAuthToken, setUnauthorizedHandler } from './utils/authClient';
import { ScaleSerialProvider, useScaleSerial } from './context/ScaleSerialContext';
import { LoginScreen } from './components/LoginScreen';
import { AccessLoginView } from './components/AccessLoginView';
import { WeighingWorkspace } from './components/WeighingWorkspace';
import { RubberWeighingView } from './components/RubberWeighingView';
import { QueueView } from './components/QueueView';
import { CpoContractsView } from './components/CpoContractsView';
import { ReportsView } from './components/ReportsView';
import { CommoditiesView } from './components/CommoditiesView';
import { CompanySettingsView } from './components/CompanySettingsView';
import { AppSettingsView } from './components/AppSettingsView';
import { Rs232SettingsView } from './components/Rs232SettingsView';
import { TicketReceiptModal } from './components/TicketReceiptModal';

type NavTab =
  | 'timbangan'
  | 'karet'
  | 'antrean'
  | 'cpo'
  | 'laporan'
  | 'komoditas'
  | 'perusahaan'
  | 'pengaturan'
  | 'rs232'
  | 'accesslogin';

type HeaderMenuKey = 'master' | 'weighbridge' | 'report' | 'tools' | 'help';

interface WeighPreset {
  mode: 'timbang1' | 'langsung';
  transactionType: TransactionType;
  nonce: number;
}

const TAB_BREADCRUMBS: Record<NavTab, { group: string; label: string }> = {
  timbangan: { group: 'Weigh Bridge', label: 'Penimbangan Komoditas' },
  karet: { group: 'Weigh Bridge', label: 'Timbang Karet & Lab KKK' },
  antrean: { group: 'Weigh Bridge', label: 'Update Timbangan Keluar (Antrean)' },
  cpo: { group: 'Master', label: 'Kontrak & DO Transportir CPO' },
  laporan: { group: 'Report', label: 'Laporan Rekap, Koreksi & Cetak Tiket' },
  komoditas: { group: 'Master', label: 'Master Data Komoditas' },
  perusahaan: { group: 'Master', label: 'Profil & Kop Perusahaan' },
  pengaturan: { group: 'Tools', label: 'Pengaturan Fitur & Komoditas' },
  rs232: { group: 'Tools', label: 'Komunikasi RS-232 & Mode Indikator' },
  accesslogin: { group: 'Master', label: 'Access Login & Manajemen User' },
};

export default function App() {
  return (
    <ScaleSerialProvider>
      <AppContent />
    </ScaleSerialProvider>
  );
}

function AppContent() {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [activeTab, setActiveTab] = useState<NavTab>('timbangan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<HeaderMenuKey | null>(null);
  const [hoveredFlyout, setHoveredFlyout] = useState<string | null>(null);
  const [selectedCommodityId, setSelectedCommodityId] = useState<string>('');
  const [weighPreset, setWeighPreset] = useState<WeighPreset | null>(null);
  const [activeActionLabel, setActiveActionLabel] = useState<string | null>(null);
  const [initializedDefaults, setInitializedDefaults] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const liveClock = useLiveClock(1000);
  const liveClockDisplay = formatRealtimeClockId(liveClock);
  const liveClockStamp = formatLocalDateTimeStamp(liveClock);
  const { scaleMode, serialConnected, syncFromSettings } = useScaleSerial();

  const headerRef = useRef<HTMLElement | null>(null);

  const [db, setDb] = useState<AppDatabase | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingTicket, setEditingTicket] = useState<WeighTicket | null>(null);
  const [receiptTicket, setReceiptTicket] = useState<WeighTicket | null>(null);

  const fetchAuthStatus = useCallback(async () => {
    setAuthChecking(true);
    try {
      const res = await fetch('/api/auth/status');
      if (res.ok) {
        const status: AuthStatus = await res.json();
        setAuthStatus(status);
      } else {
        setAuthStatus({ hasSuperUser: true, envPasscodeConfigured: false });
      }
    } catch {
      setAuthStatus({ hasSuperUser: true, envPasscodeConfigured: false });
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    void fetchAuthStatus();
  }, [fetchAuthStatus]);

  const handleLogout = useCallback(async () => {
    try {
      await authFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error on logout
    }
    setAuthToken(null);
    setCurrentUser(null);
    setDb(null);
    setInitializedDefaults(false);
    setEditingTicket(null);
    setReceiptTicket(null);
    setOpenMenu(null);
    void fetchAuthStatus();
  }, [fetchAuthStatus]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthToken(null);
      setCurrentUser(null);
      setDb(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const loadDatabase = useCallback(
    async (showSpinner = false) => {
      if (!currentUser) return;
      if (showSpinner) setLoading(true);
      try {
        const res = await authFetch('/api/bootstrap');
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson.error || 'Gagal memuat data dari database SQL.');
        }
        const data: AppDatabase = await res.json();
        setDb(data);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal terhubung ke server database SQL.');
      } finally {
        setLoading(false);
      }
    },
    [currentUser]
  );

  useEffect(() => {
    if (currentUser) {
      void loadDatabase(true);
    }
  }, [currentUser, loadDatabase]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setHoveredFlyout(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setHoveredFlyout(null);
        setHelpOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Derived Role & Menu Permissions
  const isSuperUser = currentUser?.role === 'superuser';
  const isSupervisor = currentUser?.role === 'supervisor';
  const perms = currentUser?.permissions;

  const canWeighGeneral = Boolean(isSuperUser || perms?.canWeighGeneral);
  const canWeighRubber = Boolean(isSuperUser || perms?.canWeighRubber);
  const canProcessQueue = Boolean(isSuperUser || perms?.canProcessQueue);
  const canViewReports = Boolean(isSuperUser || isSupervisor || perms?.canViewReports);
  const canExportReports = Boolean(isSuperUser || perms?.canExportReports);
  const canEditCompletedTickets = Boolean(
    isSuperUser || isSupervisor || perms?.canEditCompletedTickets
  );
  const canAccessMaster = Boolean(isSuperUser || perms?.canAccessMaster);
  const canAccessTools = Boolean(isSuperUser || perms?.canAccessTools);

  const isTabAllowed = useCallback(
    (tab: NavTab): boolean => {
      if (!currentUser) return false;
      if (isSuperUser) return true;
      switch (tab) {
        case 'timbangan':
          return canWeighGeneral;
        case 'karet':
          return canWeighRubber;
        case 'antrean':
          return canProcessQueue;
        case 'laporan':
          return canViewReports;
        case 'perusahaan':
        case 'komoditas':
        case 'cpo':
          return canAccessMaster;
        case 'pengaturan':
          return canAccessTools;
        case 'rs232':
          return isSuperUser;
        case 'accesslogin':
          return true;
        default:
          return false;
      }
    },
    [
      currentUser,
      isSuperUser,
      canWeighGeneral,
      canWeighRubber,
      canProcessQueue,
      canViewReports,
      canAccessMaster,
      canAccessTools,
    ]
  );

  // Pick initial tab that the authenticated user is permitted to see
  useEffect(() => {
    if (!currentUser) return;
    if (!isTabAllowed(activeTab)) {
      const candidates: NavTab[] = [
        'timbangan',
        'karet',
        'antrean',
        'laporan',
        'perusahaan',
        'komoditas',
        'pengaturan',
        'accesslogin',
      ];
      const firstOk = candidates.find((t) => isTabAllowed(t)) || 'accesslogin';
      setActiveTab(firstOk);
    }
  }, [currentUser, activeTab, isTabAllowed]);

  const activeCommodities = useMemo(
    () => (db ? db.commodities.filter((c) => c.active) : []),
    [db]
  );

  const showRubberModule = (db?.settings?.enableRubberModule ?? true) && canWeighRubber;
  const showCpoModule = db?.settings?.enableCpoModule ?? true;

  const generalCommodities = useMemo(
    () => activeCommodities.filter((c) => c.category !== 'Karet'),
    [activeCommodities]
  );

  const rubberCommodities = useMemo(
    () => activeCommodities.filter((c) => c.category === 'Karet'),
    [activeCommodities]
  );

  useEffect(() => {
    if (db?.settings) {
      syncFromSettings(db.settings);
    }
  }, [db?.settings, syncFromSettings]);

  useEffect(() => {
    if (!db || initializedDefaults || !currentUser) return;
    const active = db.commodities.filter((c) => c.active);
    const defaultCom =
      active.find((c) => c.id === db.settings?.defaultCommodityId) || active[0];
    if (defaultCom) {
      setSelectedCommodityId(defaultCom.id);
      if (defaultCom.category === 'Karet' && showRubberModule && isTabAllowed('karet')) {
        setActiveTab('karet');
      }
    }
    setInitializedDefaults(true);
  }, [db, initializedDefaults, currentUser, showRubberModule, isTabAllowed]);

  const navigateToTab = (tab: NavTab, customLabel?: string) => {
    if (!isTabAllowed(tab)) return;
    setActiveTab(tab);
    setActiveActionLabel(customLabel || null);
    setOpenMenu(null);
    setHoveredFlyout(null);
    setMobileMenuOpen(false);
  };

  const launchWeighModule = (
    commodity: CommodityConfig,
    mode: 'timbang1' | 'langsung',
    transactionType: TransactionType,
    label: string
  ) => {
    const targetTab: NavTab = commodity.category === 'Karet' ? 'karet' : 'timbangan';
    if (!isTabAllowed(targetTab)) return;
    setSelectedCommodityId(commodity.id);
    setEditingTicket(null);
    setWeighPreset({ mode, transactionType, nonce: Date.now() });
    setActiveActionLabel(label);
    setOpenMenu(null);
    setHoveredFlyout(null);
    setMobileMenuOpen(false);
    setActiveTab(targetTab);
  };

  const launchQuickWeighMode = (
    mode: 'timbang1' | 'langsung',
    transactionType: TransactionType,
    label: string,
    preferCpo = false
  ) => {
    if (!isTabAllowed('timbangan')) return;
    const target =
      (preferCpo && generalCommodities.find((c) => c.supportsCpoContract)) ||
      generalCommodities.find((c) => c.id === selectedCommodityId) ||
      generalCommodities[0];
    if (target) {
      setSelectedCommodityId(target.id);
    }
    setEditingTicket(null);
    setWeighPreset({ mode, transactionType, nonce: Date.now() });
    setActiveActionLabel(label);
    setOpenMenu(null);
    setHoveredFlyout(null);
    setMobileMenuOpen(false);
    setActiveTab('timbangan');
  };

  const queueCount = useMemo(
    () => (db ? db.tickets.filter((t) => t.status === 'Timbang 1').length : 0),
    [db]
  );

  const todayStats = useMemo(() => {
    if (!db) return { ritase: 0, nettoKg: 0 };
    const todayLocal = formatLocalDateTimeStamp(liveClock).slice(0, 10);
    const doneToday = db.tickets.filter(
      (t) =>
        t.status === 'Selesai' &&
        formatLocalDateTimeStamp(t.weighInAt).slice(0, 10) === todayLocal
    );
    return {
      ritase: doneToday.length,
      nettoKg: doneToday.reduce((sum, t) => sum + t.nettoBersihKg, 0),
    };
  }, [db, liveClockStamp.slice(0, 10)]);

  const handleSavedTicket = async (saved: WeighTicket, openReceipt?: boolean) => {
    await loadDatabase(false);
    if (openReceipt && saved.status === 'Selesai') {
      setReceiptTicket(saved);
    }
  };

  const handleProcessSecondWeigh = (ticket: WeighTicket) => {
    setEditingTicket(ticket);
    setActiveActionLabel(`Timbang 2: ${ticket.plateNumber}`);
    if (
      (ticket.commodityCategory === 'Karet' || Boolean(ticket.rubberGrading)) &&
      isTabAllowed('karet')
    ) {
      setActiveTab('karet');
    } else if (isTabAllowed('timbangan')) {
      setActiveTab('timbangan');
    }
  };

  const handleDeleteTicket = async (id: string) => {
    const res = await authFetch(`/api/tickets/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || 'Gagal menghapus tiket timbang.');
    }
    await loadDatabase(false);
  };

  const activeCompany = useMemo(
    () => (db?.companies ? db.companies.find((c) => c.isDefault) || db.companies[0] || null : null),
    [db]
  );

  const breadcrumb = TAB_BREADCRUMBS[activeTab];

  const isMasterActive =
    activeTab === 'komoditas' ||
    activeTab === 'perusahaan' ||
    activeTab === 'cpo' ||
    activeTab === 'accesslogin';
  const isWeighBridgeActive =
    activeTab === 'timbangan' || activeTab === 'karet' || activeTab === 'antrean';
  const isReportActive = activeTab === 'laporan';
  const isToolsActive = activeTab === 'pengaturan' || activeTab === 'rs232';

  const getFlyoutOptionsForCommodity = (com: CommodityConfig) => {
    const shortName = com.name.split(' (')[0];
    if (com.category === 'Sawit') {
      return [
        {
          label: `${shortName} One Way (Timbang 1 & 2 Sekaligus)`,
          mode: 'langsung' as const,
          tx: 'Penerimaan' as TransactionType,
        },
        {
          label: `${shortName} Two Way (Timbang 1 → Antrean → Timbang 2)`,
          mode: 'timbang1' as const,
          tx: 'Penerimaan' as TransactionType,
        },
      ];
    }
    if (com.supportsCpoContract || com.category === 'CPO & Turunan') {
      return [
        {
          label: `Pengiriman ${shortName} Two Way (Kontrak DO)`,
          mode: 'timbang1' as const,
          tx: 'Pengiriman' as TransactionType,
        },
        {
          label: `Pengiriman ${shortName} One Way (Sekaligus)`,
          mode: 'langsung' as const,
          tx: 'Pengiriman' as TransactionType,
        },
        {
          label: `Retur / Penerimaan ${shortName}`,
          mode: 'timbang1' as const,
          tx: 'Penerimaan' as TransactionType,
        },
      ];
    }
    return [
      {
        label: `${shortName} Two Way (Masuk → Keluar)`,
        mode: 'timbang1' as const,
        tx: 'Penerimaan' as TransactionType,
      },
      {
        label: `${shortName} One Way (Sekaligus)`,
        mode: 'langsung' as const,
        tx: 'Penerimaan' as TransactionType,
      },
      {
        label: `Kirim / Transfer ${shortName}`,
        mode: 'timbang1' as const,
        tx: 'Pengiriman' as TransactionType,
      },
    ];
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#DFE3E8] flex items-center justify-center p-6 text-xs text-slate-700 font-semibold">
        Memeriksa status akses sistem jembatan timbang...
      </div>
    );
  }

  if (!currentUser && authStatus) {
    return (
      <LoginScreen
        authStatus={authStatus}
        onAuthenticated={(user) => {
          setCurrentUser(user);
          setInitializedDefaults(false);
        }}
      />
    );
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#DFE3E8] text-slate-900">
      {/* Compact Blackish-Blue Desktop Menu Header + Dynamic Emerald Weigh Bridge Menu */}
      <header
        ref={headerRef}
        className="no-print shrink-0 z-30 bg-gradient-to-r from-[#050F1E] via-[#091A34] to-[#07152B] text-white border-b border-[#162C4D] shadow-md"
      >
        <div className="max-w-[1600px] mx-auto px-3 sm:px-5 h-11 flex items-center justify-between gap-3">
          {/* Left: Brand + 5 Cascading Menus */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden p-1 text-slate-200 hover:text-white hover:bg-[#102544] rounded cursor-pointer"
                aria-label="Buka menu navigasi"
              >
                <Menu className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isTabAllowed('timbangan')) navigateToTab('timbangan');
                }}
                className="font-display text-sm font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
              >
                <span className="w-6 h-6 rounded bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center text-slate-950 shrink-0">
                  <Scale className="w-3.5 h-3.5" />
                </span>
                <span>
                  Timbang<span className="text-emerald-400">Nusa</span>
                </span>
              </button>
            </div>

            <nav className="hidden md:flex items-center gap-0.5" aria-label="Menu Sistem Timbangan">
              {/* 1. MASTER */}
              <div
                className="relative"
                onMouseEnter={() => {
                  setOpenMenu('master');
                  setHoveredFlyout(null);
                }}
                onMouseLeave={() => setOpenMenu((m) => (m === 'master' ? null : m))}
              >
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={openMenu === 'master'}
                  onClick={() => {
                    setHoveredFlyout(null);
                    setOpenMenu((m) => (m === 'master' ? null : 'master'));
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                    openMenu === 'master'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : isMasterActive
                        ? 'bg-[#16345C] text-white border border-[#2B548C]'
                        : 'text-slate-100 hover:bg-[#102544] hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span>Master</span>
                  <ChevronDown className="w-3 h-3 opacity-75 shrink-0" />
                </button>

                {openMenu === 'master' && (
                  <div className="absolute left-0 top-full pt-0.5 z-50 w-72">
                    <div className="bg-white text-slate-900 border border-slate-300 shadow-2xl rounded-md py-1 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          navigateToTab(
                            'accesslogin',
                            isSuperUser
                              ? 'Master · Access Login & Buat ID User'
                              : 'Master · Access Login & Akun'
                          )
                        }
                        className={`w-full text-left px-3.5 py-2 flex items-center gap-2.5 cursor-pointer transition-colors ${
                          activeTab === 'accesslogin'
                            ? 'bg-emerald-600 text-white font-semibold'
                            : 'hover:bg-emerald-50 hover:text-emerald-950 font-semibold'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                        <span>
                          {isSuperUser
                            ? 'Access Login (Buat ID User & Hak Akses)'
                            : 'Access Login & Ganti Password'}
                        </span>
                      </button>

                      {canAccessMaster && (
                        <>
                          <div className="my-1 border-t border-slate-200" />
                          <button
                            type="button"
                            onClick={() => navigateToTab('perusahaan', 'Master · Profil Perusahaan')}
                            className={`w-full text-left px-3.5 py-2 flex items-center gap-2.5 cursor-pointer transition-colors ${
                              activeTab === 'perusahaan'
                                ? 'bg-emerald-600 text-white font-semibold'
                                : 'hover:bg-emerald-50 hover:text-emerald-950'
                            }`}
                          >
                            <Building2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Profil &amp; Kop Perusahaan</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => navigateToTab('komoditas', 'Master · Data Komoditas')}
                            className={`w-full text-left px-3.5 py-2 flex items-center gap-2.5 cursor-pointer transition-colors ${
                              activeTab === 'komoditas'
                                ? 'bg-emerald-600 text-white font-semibold'
                                : 'hover:bg-emerald-50 hover:text-emerald-950'
                            }`}
                          >
                            <Layers className="w-3.5 h-3.5 shrink-0" />
                            <span>Master Data Komoditas</span>
                          </button>
                          {showCpoModule && (
                            <button
                              type="button"
                              onClick={() => navigateToTab('cpo', 'Master · Kontrak & DO CPO')}
                              className={`w-full text-left px-3.5 py-2 flex items-center gap-2.5 cursor-pointer transition-colors ${
                                activeTab === 'cpo'
                                  ? 'bg-emerald-600 text-white font-semibold'
                                  : 'hover:bg-emerald-50 hover:text-emerald-950'
                              }`}
                            >
                              <FileText className="w-3.5 h-3.5 shrink-0" />
                              <span>Kontrak &amp; DO Transportir CPO</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 2. WEIGH BRIDGE */}
              {(canWeighGeneral || canWeighRubber || canProcessQueue) && (
                <div
                  className="relative"
                  onMouseEnter={() => setOpenMenu('weighbridge')}
                  onMouseLeave={() => {
                    setOpenMenu((m) => (m === 'weighbridge' ? null : m));
                    setHoveredFlyout(null);
                  }}
                >
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={openMenu === 'weighbridge'}
                    onClick={() => setOpenMenu((m) => (m === 'weighbridge' ? null : 'weighbridge'))}
                    className={`px-3 py-1 text-xs font-bold rounded transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                      openMenu === 'weighbridge'
                        ? 'bg-emerald-500 text-slate-950 shadow-sm'
                        : isWeighBridgeActive
                          ? 'bg-gradient-to-r from-emerald-600 to-green-600 text-white shadow-sm ring-1 ring-emerald-400/50'
                          : 'bg-emerald-900/85 hover:bg-emerald-700 text-emerald-50 border border-emerald-500/50'
                    }`}
                  >
                    <Scale className="w-3.5 h-3.5 shrink-0" />
                    <span>Weigh Bridge</span>
                    {queueCount > 0 && canProcessQueue && (
                      <span className="font-mono text-[10px] font-extrabold px-1.5 py-0 rounded bg-amber-400 text-slate-950">
                        {queueCount}
                      </span>
                    )}
                    <ChevronDown className="w-3 h-3 shrink-0" />
                  </button>

                  {openMenu === 'weighbridge' && (
                    <div className="absolute left-0 top-full pt-0.5 z-50 w-72">
                      <div className="bg-white text-slate-900 border border-slate-300 shadow-2xl rounded-md py-1 text-xs">
                        {canWeighGeneral &&
                          generalCommodities.map((com) => {
                            const flyKey = `com:${com.id}`;
                            const isFlyoutOpen = hoveredFlyout === flyKey;
                            const options = getFlyoutOptionsForCommodity(com);
                            const shortLabel = com.name.split(' (')[0];
                            return (
                              <div
                                key={com.id}
                                className="relative"
                                onMouseEnter={() => setHoveredFlyout(flyKey)}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setHoveredFlyout((cur) => (cur === flyKey ? null : flyKey))
                                  }
                                  className={`w-full text-left px-3.5 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                    isFlyoutOpen
                                      ? 'bg-emerald-600 text-white font-semibold'
                                      : 'hover:bg-emerald-50 hover:text-emerald-950'
                                  }`}
                                >
                                  <span className="truncate">{shortLabel}</span>
                                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                                </button>

                                {isFlyoutOpen && (
                                  <div className="absolute left-full top-0 -ml-0.5 z-50 w-72">
                                    <div className="bg-white text-slate-900 border border-slate-300 shadow-2xl rounded-md py-1 text-xs">
                                      {options.map((opt) => (
                                        <button
                                          key={opt.label}
                                          type="button"
                                          onClick={() =>
                                            launchWeighModule(com, opt.mode, opt.tx, opt.label)
                                          }
                                          className="w-full text-left px-3.5 py-2 hover:bg-emerald-600 hover:text-white cursor-pointer transition-colors font-medium"
                                        >
                                          {opt.label}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}

                        {showRubberModule && (
                          <div
                            className="relative"
                            onMouseEnter={() => setHoveredFlyout('rubber-module')}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setHoveredFlyout((cur) =>
                                  cur === 'rubber-module' ? null : 'rubber-module'
                                )
                              }
                              className={`w-full text-left px-3.5 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                hoveredFlyout === 'rubber-module'
                                  ? 'bg-emerald-600 text-white font-semibold'
                                  : 'hover:bg-emerald-50 hover:text-emerald-950'
                              }`}
                            >
                              <span className="inline-flex items-center gap-1.5 truncate">
                                <Droplets className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>Karet &amp; Lab KKK (DRC)</span>
                              </span>
                              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                            </button>

                            {hoveredFlyout === 'rubber-module' && (
                              <div className="absolute left-full top-0 -ml-0.5 z-50 w-76">
                                <div className="bg-white text-slate-900 border border-slate-300 shadow-2xl rounded-md py-1 text-xs">
                                  {(rubberCommodities.length > 0
                                    ? rubberCommodities
                                    : ([
                                        {
                                          id: 'com-karet',
                                          name: 'Karet Alam (Bokar)',
                                          category: 'Karet',
                                          unitLabel: 'Kg',
                                          defaultPriceRp: 11200,
                                          supportsFruitGrading: false,
                                          supportsCpoContract: false,
                                          defaultGradeOptions: ['Slab Kebun'],
                                          defaultDeductionPercent: 0,
                                          active: true,
                                        },
                                      ] as CommodityConfig[])
                                  ).map((rCom) => (
                                    <React.Fragment key={rCom.id}>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          launchWeighModule(
                                            rCom,
                                            'timbang1',
                                            'Penerimaan',
                                            `${rCom.name.split(' (')[0]} Two Way (Lab KKK)`
                                          )
                                        }
                                        className="w-full text-left px-3.5 py-2 hover:bg-emerald-600 hover:text-white cursor-pointer transition-colors font-medium"
                                      >
                                        {rCom.name.split(' (')[0]} Two Way (Timbang 1 → Lab KKK → 2)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          launchWeighModule(
                                            rCom,
                                            'langsung',
                                            'Penerimaan',
                                            `${rCom.name.split(' (')[0]} One Way (Sekaligus)`
                                          )
                                        }
                                        className="w-full text-left px-3.5 py-2 hover:bg-emerald-600 hover:text-white cursor-pointer transition-colors font-medium"
                                      >
                                        {rCom.name.split(' (')[0]} One Way (Sekaligus + Lab KKK)
                                      </button>
                                    </React.Fragment>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {canWeighGeneral && (
                          <>
                            <div className="my-1 border-t border-slate-200" />
                            <button
                              type="button"
                              onMouseEnter={() => setHoveredFlyout(null)}
                              onClick={() =>
                                launchQuickWeighMode(
                                  'timbang1',
                                  'Pengiriman',
                                  'Kirim / Transfer Barang',
                                  true
                                )
                              }
                              className="w-full text-left px-3.5 py-2 hover:bg-emerald-600 hover:text-white cursor-pointer transition-colors"
                            >
                              Kirim / Transfer Barang
                            </button>
                            <button
                              type="button"
                              onMouseEnter={() => setHoveredFlyout(null)}
                              onClick={() =>
                                launchQuickWeighMode(
                                  'langsung',
                                  'Penerimaan',
                                  'WB Lain-Lain (Timbang Umum)'
                                )
                              }
                              className="w-full text-left px-3.5 py-2 hover:bg-emerald-600 hover:text-white cursor-pointer transition-colors"
                            >
                              WB Lain-Lain (Timbang Umum)
                            </button>
                          </>
                        )}

                        {canProcessQueue && (
                          <button
                            type="button"
                            onMouseEnter={() => setHoveredFlyout(null)}
                            onClick={() =>
                              navigateToTab('antrean', 'Update Timbangan Keluar (Antrean)')
                            }
                            className="w-full text-left px-3.5 py-2 hover:bg-emerald-600 hover:text-white cursor-pointer transition-colors flex items-center justify-between gap-2 font-medium"
                          >
                            <span>Update Timbangan Keluar (Antrean)</span>
                            {queueCount > 0 && (
                              <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-amber-400 text-slate-950">
                                {queueCount}
                              </span>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 3. REPORT */}
              {(canViewReports || canProcessQueue || canExportReports) && (
                <div
                  className="relative"
                  onMouseEnter={() => {
                    setOpenMenu('report');
                    setHoveredFlyout(null);
                  }}
                  onMouseLeave={() => setOpenMenu((m) => (m === 'report' ? null : m))}
                >
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={openMenu === 'report'}
                    onClick={() => {
                      setHoveredFlyout(null);
                      setOpenMenu((m) => (m === 'report' ? null : 'report'));
                    }}
                    className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                      openMenu === 'report'
                        ? 'bg-white text-slate-950 shadow-sm'
                        : isReportActive
                          ? 'bg-[#16345C] text-white border border-[#2B548C]'
                          : 'text-slate-100 hover:bg-[#102544] hover:text-white'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                    <span>Report</span>
                    <ChevronDown className="w-3 h-3 opacity-75 shrink-0" />
                  </button>

                  {openMenu === 'report' && (
                    <div className="absolute left-0 top-full pt-0.5 z-50 w-68">
                      <div className="bg-white text-slate-900 border border-slate-300 shadow-2xl rounded-md py-1 text-xs">
                        {canViewReports && (
                          <button
                            type="button"
                            onClick={() =>
                              navigateToTab('laporan', 'Report · Rekap, Koreksi & Cetak Slip')
                            }
                            className={`w-full text-left px-3.5 py-2 flex items-center gap-2.5 cursor-pointer transition-colors ${
                              activeTab === 'laporan'
                                ? 'bg-emerald-600 text-white font-semibold'
                                : 'hover:bg-emerald-50 hover:text-emerald-950'
                            }`}
                          >
                            <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {canEditCompletedTickets
                                ? 'Laporan Rekap & Koreksi Database'
                                : 'Laporan Rekap & Cetak Slip'}
                            </span>
                          </button>
                        )}
                        {canProcessQueue && (
                          <button
                            type="button"
                            onClick={() => navigateToTab('antrean', 'Report · Antrean Kendaraan')}
                            className="w-full text-left px-3.5 py-2 flex items-center justify-between gap-2 hover:bg-emerald-50 hover:text-emerald-950 cursor-pointer transition-colors"
                          >
                            <span className="inline-flex items-center gap-2.5">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>Laporan Antrean Masuk (T1)</span>
                            </span>
                            {queueCount > 0 && (
                              <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400 text-slate-950">
                                {queueCount}
                              </span>
                            )}
                          </button>
                        )}
                        {db && canExportReports && (
                          <button
                            type="button"
                            onClick={() => {
                              downloadTicketsCsv(db.tickets, 'Laporan_Timbangan_Agro');
                              setOpenMenu(null);
                            }}
                            className="w-full text-left px-3.5 py-2 flex items-center gap-2.5 hover:bg-emerald-50 hover:text-emerald-950 cursor-pointer transition-colors border-t border-slate-100 mt-0.5 pt-2"
                          >
                            <Download className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                            <span>Export Data CSV (Excel)</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 4. TOOLS */}
              <div
                className="relative"
                onMouseEnter={() => {
                  setOpenMenu('tools');
                  setHoveredFlyout(null);
                }}
                onMouseLeave={() => setOpenMenu((m) => (m === 'tools' ? null : m))}
              >
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={openMenu === 'tools'}
                  onClick={() => {
                    setHoveredFlyout(null);
                    setOpenMenu((m) => (m === 'tools' ? null : 'tools'));
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                    openMenu === 'tools'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : isToolsActive
                        ? 'bg-[#16345C] text-white border border-[#2B548C]'
                        : 'text-slate-100 hover:bg-[#102544] hover:text-white'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5 shrink-0" />
                  <span>Tools</span>
                  <ChevronDown className="w-3 h-3 opacity-75 shrink-0" />
                </button>

                {openMenu === 'tools' && (
                  <div className="absolute left-0 top-full pt-0.5 z-50 w-76">
                    <div className="bg-white text-slate-900 border border-slate-300 shadow-2xl rounded-md py-1 text-xs">
                      {isSuperUser && (
                        <button
                          type="button"
                          onClick={() =>
                            navigateToTab('rs232', 'Tools · Komunikasi RS-232 & Mode Indikator')
                          }
                          className={`w-full text-left px-3.5 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            activeTab === 'rs232'
                              ? 'bg-emerald-600 text-white font-semibold'
                              : 'hover:bg-emerald-50 hover:text-emerald-950 font-semibold'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2.5">
                            <Cable className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                            <span>Komunikasi RS-232 &amp; Mode Login</span>
                          </span>
                          <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-slate-900 text-emerald-300">
                            ADMIN
                          </span>
                        </button>
                      )}
                      {canAccessTools && (
                        <button
                          type="button"
                          onClick={() =>
                            navigateToTab('pengaturan', 'Tools · Pengaturan Fitur & Komoditas')
                          }
                          className={`w-full text-left px-3.5 py-2 flex items-center gap-2.5 cursor-pointer transition-colors ${
                            activeTab === 'pengaturan'
                              ? 'bg-emerald-600 text-white font-semibold'
                              : 'hover:bg-emerald-50 hover:text-emerald-950'
                          }`}
                        >
                          <Settings className="w-3.5 h-3.5 shrink-0" />
                          <span>Pengaturan Fitur &amp; Komoditas</span>
                        </button>
                      )}
                      {canAccessMaster && (
                        <button
                          type="button"
                          onClick={() =>
                            navigateToTab('perusahaan', 'Tools · Pengaturan Kop Perusahaan')
                          }
                          className="w-full text-left px-3.5 py-2 flex items-center gap-2.5 hover:bg-emerald-50 hover:text-emerald-950 cursor-pointer transition-colors"
                        >
                          <Building2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Pengaturan Kop Tiket Perusahaan</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenu(null);
                          void loadDatabase(true);
                        }}
                        className="w-full text-left px-3.5 py-2 flex items-center gap-2.5 hover:bg-emerald-50 hover:text-emerald-950 cursor-pointer transition-colors border-t border-slate-100 mt-0.5 pt-2"
                      >
                        <RefreshCw className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                        <span>Muat Ulang Database SQL</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 5. HELP */}
              <div
                className="relative"
                onMouseEnter={() => {
                  setOpenMenu('help');
                  setHoveredFlyout(null);
                }}
                onMouseLeave={() => setOpenMenu((m) => (m === 'help' ? null : m))}
              >
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={openMenu === 'help'}
                  onClick={() => {
                    setHoveredFlyout(null);
                    setOpenMenu((m) => (m === 'help' ? null : 'help'));
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                    openMenu === 'help'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-100 hover:bg-[#102544] hover:text-white'
                  }`}
                >
                  <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Help</span>
                </button>

                {openMenu === 'help' && (
                  <div className="absolute left-0 top-full pt-0.5 z-50 w-64">
                    <div className="bg-white text-slate-900 border border-slate-300 shadow-2xl rounded-md py-1 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenu(null);
                          setHelpOpen(true);
                        }}
                        className="w-full text-left px-3.5 py-2 flex items-center gap-2.5 hover:bg-emerald-50 hover:text-emerald-950 cursor-pointer transition-colors"
                      >
                        <HelpCircle className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                        <span>Panduan Menu &amp; Alur Timbang</span>
                      </button>
                      {showRubberModule && (
                        <button
                          type="button"
                          onClick={() => navigateToTab('karet', 'Weigh Bridge · SOP Pabrik Karet')}
                          className="w-full text-left px-3.5 py-2 flex items-center gap-2.5 hover:bg-emerald-50 hover:text-emerald-950 cursor-pointer transition-colors"
                        >
                          <Droplets className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                          <span>Lihat Skema SOP Timbang Karet</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </nav>
          </div>

          {/* Right: Real-Time Computer Date/Time + Active User Name Badge + Logout */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div
              title="Tanggal & Waktu Komputer (Real-Time)"
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#0B1D36] border border-[#224270] rounded text-[11px] font-mono text-slate-100 tabular-nums"
            >
              <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{liveClockDisplay.dateText}</span>
              <span className="text-slate-400">|</span>
              <strong className="text-emerald-300">{liveClockDisplay.timeText}</strong>
            </div>
            {currentUser && (
              <button
                type="button"
                onClick={() => navigateToTab('accesslogin', 'Master · Access Login & Akun')}
                title="Klik untuk Access Login / Manajemen User"
                className="px-2.5 py-1 bg-[#142D52] hover:bg-[#1C3D6E] border border-[#2C538A] rounded text-[11px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  User Name : <strong className="font-mono text-emerald-300">{currentUser.username}</strong>{' '}
                  <span className="text-slate-300 hidden sm:inline">({currentUser.role})</span>
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Keluar / Ganti User"
              className="px-2.5 py-1 text-[11px] font-bold bg-red-700/90 hover:bg-red-600 text-white rounded inline-flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-[#050F1E]/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-76 bg-[#061326] text-white h-full border-r border-[#162C4D] flex flex-col">
            <div className="h-12 px-4 flex items-center justify-between border-b border-[#162C4D]">
              <span className="font-display text-base font-extrabold tracking-tight text-white">
                Timbang<span className="text-emerald-400">Nusa</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-4 overflow-y-auto text-xs">
              {(canWeighGeneral || canWeighRubber || canProcessQueue) && (
                <div>
                  <div className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    Weigh Bridge
                  </div>
                  <div className="space-y-1.5">
                    {canWeighGeneral &&
                      generalCommodities.map((com) => (
                        <div
                          key={com.id}
                          className="bg-emerald-950/60 border border-emerald-800/60 rounded-lg p-2 space-y-1"
                        >
                          <div className="font-bold text-emerald-200 px-1">{com.name}</div>
                          <div className="grid grid-cols-2 gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                launchWeighModule(
                                  com,
                                  'langsung',
                                  com.supportsCpoContract ? 'Pengiriman' : 'Penerimaan',
                                  `${com.name.split(' (')[0]} One Way`
                                )
                              }
                              className="px-2 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded font-semibold cursor-pointer"
                            >
                              One Way
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                launchWeighModule(
                                  com,
                                  'timbang1',
                                  com.supportsCpoContract ? 'Pengiriman' : 'Penerimaan',
                                  `${com.name.split(' (')[0]} Two Way`
                                )
                              }
                              className="px-2 py-1.5 bg-[#0A3022] hover:bg-emerald-700 text-emerald-100 rounded font-semibold cursor-pointer"
                            >
                              Two Way
                            </button>
                          </div>
                        </div>
                      ))}
                    {showRubberModule && (
                      <button
                        type="button"
                        onClick={() => navigateToTab('karet', 'Karet & Lab KKK')}
                        className="w-full text-left px-3 py-2 bg-emerald-800/80 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-2 cursor-pointer"
                      >
                        <Droplets className="w-4 h-4 shrink-0" />
                        Karet &amp; Lab KKK (DRC)
                      </button>
                    )}
                    {canProcessQueue && (
                      <button
                        type="button"
                        onClick={() =>
                          navigateToTab('antrean', 'Update Timbangan Keluar (Antrean)')
                        }
                        className="w-full text-left px-3 py-2 bg-[#102544] hover:bg-[#16345C] text-white rounded-lg font-semibold flex items-center justify-between cursor-pointer"
                      >
                        <span>Update Timbangan Keluar</span>
                        {queueCount > 0 && (
                          <span className="font-mono bg-amber-400 text-slate-950 font-bold px-1.5 py-0.5 rounded">
                            {queueCount}
                          </span>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div>
                <div className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Master
                </div>
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => navigateToTab('accesslogin')}
                    className="w-full text-left px-3 py-2 rounded-lg text-emerald-300 font-semibold hover:bg-[#102544] cursor-pointer"
                  >
                    Access Login &amp; Manajemen User
                  </button>
                  {canAccessMaster && (
                    <>
                      <button
                        type="button"
                        onClick={() => navigateToTab('perusahaan')}
                        className="w-full text-left px-3 py-2 rounded-lg text-slate-200 hover:bg-[#102544] cursor-pointer"
                      >
                        Profil &amp; Kop Perusahaan
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateToTab('komoditas')}
                        className="w-full text-left px-3 py-2 rounded-lg text-slate-200 hover:bg-[#102544] cursor-pointer"
                      >
                        Master Data Komoditas
                      </button>
                      {showCpoModule && (
                        <button
                          type="button"
                          onClick={() => navigateToTab('cpo')}
                          className="w-full text-left px-3 py-2 rounded-lg text-slate-200 hover:bg-[#102544] cursor-pointer"
                        >
                          Kontrak &amp; DO CPO
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div>
                <div className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Report &amp; Tools
                </div>
                <div className="space-y-1">
                  {canViewReports && (
                    <button
                      type="button"
                      onClick={() => navigateToTab('laporan')}
                      className="w-full text-left px-3 py-2 rounded-lg text-slate-200 hover:bg-[#102544] cursor-pointer"
                    >
                      Report — Laporan &amp; Koreksi Data
                    </button>
                  )}
                  {isSuperUser && (
                    <button
                      type="button"
                      onClick={() => navigateToTab('rs232')}
                      className="w-full text-left px-3 py-2 rounded-lg text-emerald-300 font-semibold hover:bg-[#102544] cursor-pointer"
                    >
                      Tools — Komunikasi RS-232 &amp; Mode Login
                    </button>
                  )}
                  {canAccessTools && (
                    <button
                      type="button"
                      onClick={() => navigateToTab('pengaturan')}
                      className="w-full text-left px-3 py-2 rounded-lg text-slate-200 hover:bg-[#102544] cursor-pointer"
                    >
                      Tools — Pengaturan Fitur &amp; Komoditas
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void handleLogout();
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-red-300 hover:bg-red-900/40 cursor-pointer"
                  >
                    Logout / Ganti Akun
                  </button>
                </div>
              </div>
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area (Compact Viewport Container — Fits Comfortably Without Downward Sprawl) */}
      <main className="flex-1 overflow-y-auto px-3 sm:px-5 py-2.5">
        <div className="max-w-[1600px] mx-auto">
          {loading && (
            <div className="bg-white border border-slate-300 rounded-xl p-10 text-center text-xs text-slate-600">
              Menyiapkan database SQL jembatan timbang...
            </div>
          )}

          {error && !loading && (
            <div className="bg-red-50 border border-red-300 rounded-xl p-4 text-xs text-red-900 flex items-center justify-between gap-4">
              <span className="break-words font-medium">{error}</span>
              <button
                type="button"
                onClick={() => void loadDatabase(true)}
                className="px-3 py-1.5 text-xs font-semibold bg-red-700 hover:bg-red-800 text-white rounded shrink-0 cursor-pointer"
              >
                Muat Ulang
              </button>
            </div>
          )}

          {db && !loading && (
            <>
              {activeTab === 'timbangan' && canWeighGeneral && (
                <WeighingWorkspace
                  companies={db.companies || []}
                  commodities={db.commodities}
                  contracts={db.contracts}
                  deliveryOrders={db.deliveryOrders}
                  tickets={db.tickets}
                  preferredCommodityId={selectedCommodityId}
                  weighPreset={weighPreset}
                  appSettings={db.settings}
                  onSwitchToRubber={(comId) => {
                    if (isTabAllowed('karet')) {
                      setSelectedCommodityId(comId);
                      setActiveTab('karet');
                    }
                  }}
                  editingTicket={
                    editingTicket &&
                    editingTicket.commodityCategory !== 'Karet' &&
                    !editingTicket.rubberGrading
                      ? editingTicket
                      : null
                  }
                  onCancelEdit={() => setEditingTicket(null)}
                  onSavedTicket={handleSavedTicket}
                />
              )}

              {activeTab === 'karet' && canWeighRubber && (
                <RubberWeighingView
                  companies={db.companies || []}
                  commodities={db.commodities}
                  tickets={db.tickets}
                  preferredCommodityId={selectedCommodityId}
                  weighPreset={weighPreset}
                  appSettings={db.settings}
                  editingTicket={
                    editingTicket &&
                    (editingTicket.commodityCategory === 'Karet' ||
                      Boolean(editingTicket.rubberGrading))
                      ? editingTicket
                      : null
                  }
                  onSelectQueuedTicket={(ticket) => setEditingTicket(ticket)}
                  onCancelEdit={() => setEditingTicket(null)}
                  onSavedTicket={handleSavedTicket}
                />
              )}

              {activeTab === 'antrean' && canProcessQueue && (
                <QueueView
                  tickets={db.tickets}
                  onProcessSecondWeigh={handleProcessSecondWeigh}
                  onDeleteTicket={handleDeleteTicket}
                  onGoToWeighing={() => {
                    setEditingTicket(null);
                    if (isTabAllowed('timbangan')) setActiveTab('timbangan');
                  }}
                />
              )}

              {activeTab === 'cpo' && canAccessMaster && (
                <CpoContractsView
                  contracts={db.contracts}
                  deliveryOrders={db.deliveryOrders}
                  tickets={db.tickets}
                  onRefresh={() => loadDatabase(false)}
                />
              )}

              {activeTab === 'laporan' && canViewReports && (
                <ReportsView
                  tickets={db.tickets}
                  commodities={db.commodities}
                  deliveryOrders={db.deliveryOrders}
                  activeCompany={activeCompany}
                  canEditTickets={canEditCompletedTickets}
                  canExportReports={canExportReports}
                  onInspectTicket={(t) => setReceiptTicket(t)}
                  onTicketUpdated={() => loadDatabase(false)}
                  onDeleteTicket={canEditCompletedTickets ? handleDeleteTicket : undefined}
                />
              )}

              {activeTab === 'komoditas' && canAccessMaster && (
                <CommoditiesView
                  commodities={db.commodities}
                  onRefresh={() => loadDatabase(false)}
                />
              )}

              {activeTab === 'perusahaan' && canAccessMaster && (
                <CompanySettingsView
                  companies={db.companies || []}
                  onRefresh={() => loadDatabase(false)}
                />
              )}

              {activeTab === 'pengaturan' && canAccessTools && (
                <AppSettingsView
                  commodities={db.commodities}
                  settings={db.settings}
                  onSaved={async () => {
                    await loadDatabase(false);
                  }}
                  onGoToCommodities={() => {
                    if (canAccessMaster) setActiveTab('komoditas');
                  }}
                />
              )}

              {activeTab === 'rs232' && isSuperUser && (
                <Rs232SettingsView
                  settings={db.settings}
                  isSuperUser={isSuperUser}
                  onSaved={async () => {
                    await loadDatabase(false);
                  }}
                />
              )}

              {activeTab === 'accesslogin' && currentUser && (
                <AccessLoginView
                  currentUser={currentUser}
                  onUserUpdated={(updated) => setCurrentUser(updated)}
                  onLogout={() => void handleLogout()}
                />
              )}
            </>
          )}
        </div>
      </main>

      {/* Classic Desktop Bottom Status Bar (Exact Match to Screenshot Bottom Strip) */}
      <footer className="no-print shrink-0 bg-[#E8ECF1] border-t border-slate-300 px-3 sm:px-5 h-7 flex items-center justify-between text-[11px] text-slate-700">
        <div className="flex items-center gap-2 truncate">
          <span>
            Tiket Hari ini :{' '}
            <strong className="font-mono text-slate-950">{todayStats.ritase} Tiket</strong>
          </span>
          <span className="text-slate-400">|</span>
          <span>
            Total Netto :{' '}
            <strong className="font-mono text-emerald-800">{formatKg(todayStats.nettoKg)}</strong>
          </span>
          <span className="text-slate-400 hidden sm:inline">|</span>
          <span className="hidden sm:inline font-semibold text-slate-800 truncate">
            {activeCompany?.name || 'TimbangNusa'}
          </span>
          <span className="text-slate-400 hidden lg:inline">|</span>
          <span className="hidden lg:inline text-slate-600 truncate">
            {breadcrumb.group} › {activeActionLabel || breadcrumb.label}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
          <span
            className={`font-sans font-semibold hidden md:inline ${
              scaleMode === 'default'
                ? serialConnected
                  ? 'text-emerald-800'
                  : 'text-amber-700'
                : 'text-slate-700'
            }`}
          >
            {scaleMode === 'default'
              ? serialConnected
                ? 'RS-232 Terkoneksi'
                : 'Mode Default (RS-232 Offline)'
              : scaleMode === 'simulation'
                ? 'Mode Simulasi'
                : 'Mode Numeric Manual'}
          </span>
          <span className="text-slate-400 hidden md:inline">|</span>
          <span className="text-slate-700 hidden sm:inline">{liveClockStamp}</span>
          <span className="text-slate-400 hidden sm:inline">|</span>
          <span className="font-sans font-semibold text-emerald-800">SQL Connected</span>
        </div>
      </footer>

      {/* Help Guide Modal */}
      {helpOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 rounded-xl shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="bg-gradient-to-r from-[#050F1E] to-[#0A223D] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-bold">Panduan Sistem &amp; Hak Akses TimbangNusa</h3>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="p-1 text-slate-300 hover:text-white rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-700 leading-relaxed">
              <div>
                <div className="font-bold text-slate-900">1. Master → Access Login &amp; Hak Akses</div>
                <p>
                  <strong>Super User</strong> memiliki akses penuh termasuk membuat akun{' '}
                  <strong>Supervisor</strong> dan <strong>Operator</strong> serta menyesuaikan menu
                  mana saja yang boleh diakses masing-masing Operator.
                </p>
              </div>
              <div>
                <div className="font-bold text-slate-900">2. Supervisor &amp; Koreksi Database</div>
                <p>
                  <strong>Supervisor</strong> (dan Super User) dapat membuka menu{' '}
                  <strong>Report</strong> lalu menekan tombol <strong>Ubah Data</strong> pada baris
                  tiket yang sudah ditimbang (<em>Selesai</em>) untuk mengoreksi berat timbang,
                  potongan, atau data kendaraan di SQL.
                </p>
              </div>
              <div>
                <div className="font-bold text-slate-900">3. Tools → Komunikasi RS-232 &amp; 3 Mode Operasional</div>
                <p>
                  Pengaturan port <strong>RS-232</strong> serta pemilihan{' '}
                  <strong>Mode Default (RS-232)</strong>, <strong>Mode Simulasi</strong>, atau{' '}
                  <strong>Mode Numeric Manual</strong> hanya dapat diakses dan diubah oleh{' '}
                  <strong>Administrator Utama (Super User)</strong> melalui menu <strong>Tools</strong>.
                </p>
              </div>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="px-4 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Slip Timbang Modal */}
      <TicketReceiptModal
        ticket={receiptTicket}
        activeCompany={activeCompany}
        onClose={() => setReceiptTicket(null)}
      />
    </div>
  );
}
