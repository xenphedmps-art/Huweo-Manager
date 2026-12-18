import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Smartphone,
  Wifi,
} from 'lucide-react';
import type {
  AppPreferences,
  RouterDevice,
  RouterSessionConfig,
  RouterStatus,
  SpeedSample,
  SpeedTestResult,
  TabRoute,
} from './types/router';
import { getCopy } from './i18n/translations';
import {
  createInitialDemoDevices,
  createInitialDemoStatus,
  createInitialSpeedHistory,
  formatClock,
  stepDemoTelemetry,
} from './services/demoData';
import {
  fetchRouterSnapshot,
  loginToRouter,
  runQuickSpeedProbe,
  setDeviceBlockedOnRouter,
} from './services/routerClient';
import { LoginView } from './components/LoginView';
import { SpeedMonitorCard } from './components/SpeedMonitorCard';
import { DeviceRow } from './components/DeviceRow';
import { DeviceDetailSheet } from './components/DeviceDetailSheet';
import { ManualMacSheet } from './components/ManualMacSheet';
import { ApkKitView } from './components/ApkKitView';
import { SettingsView } from './components/SettingsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineBanner } from './components/OfflineBanner';

const STORAGE_PREFS_KEY = 'netguard_hg_prefs_v1';
const STORAGE_NICKNAMES_KEY = 'netguard_hg_nicknames_v1';
const STORAGE_CONFIG_KEY = 'netguard_hg_config_v1';
const STORAGE_DEMO_BLOCKED_KEY = 'netguard_hg_demo_blocked_v1';

const DEFAULT_PREFS: AppPreferences = {
  language: 'en',
  speedUnit: 'Mbps',
  pollIntervalMs: 2000,
  theme: 'light',
  confirmBeforeBlock: false,
};

const DEFAULT_CONFIG: RouterSessionConfig = {
  gatewayUrl: 'http://192.168.100.1',
  bridgeUrl: 'http://127.0.0.1:3001',
  username: 'root',
  password: '',
  mode: 'demo',
};

type DeviceFilter = 'all' | 'connected' | 'blocked' | '2.4 GHz' | '5 GHz' | 'LAN';

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [preferences, setPreferences] = useState<AppPreferences>(() =>
    readStoredJson(STORAGE_PREFS_KEY, DEFAULT_PREFS)
  );
  const [nicknames, setNicknames] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_NICKNAMES_KEY);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });
  const [sessionConfig, setSessionConfig] = useState<RouterSessionConfig>(() => {
    const stored = readStoredJson(STORAGE_CONFIG_KEY, DEFAULT_CONFIG);
    return { ...stored, password: '' };
  });

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabRoute>('dashboard');
  const [devices, setDevices] = useState<RouterDevice[]>(() => createInitialDemoDevices());
  const [status, setStatus] = useState<RouterStatus>(() =>
    createInitialDemoStatus(DEFAULT_CONFIG.gatewayUrl)
  );
  const [speedHistory, setSpeedHistory] = useState<SpeedSample[]>(() =>
    createInitialSpeedHistory()
  );

  const [isPaused, setIsPaused] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isTestingSpeed, setIsTestingSpeed] = useState(false);
  const [lastSpeedTest, setLastSpeedTest] = useState<SpeedTestResult | null>(null);
  const [busyDeviceMac, setBusyDeviceMac] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [deviceFilter, setDeviceFilter] = useState<DeviceFilter>('all');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [manualMacOpen, setManualMacOpen] = useState(false);
  const [pendingBlockDevice, setPendingBlockDevice] = useState<RouterDevice | null>(null);
  const [toast, setToast] = useState<{ message: string; undoDeviceMac?: string; undoToBlocked?: boolean } | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const t = getCopy(preferences.language);

  // Persist preferences, nicknames, and non-secret config
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore storage quota errors
    }
  }, [preferences]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_NICKNAMES_KEY, JSON.stringify(nicknames));
    } catch {
      // Ignore storage quota errors
    }
  }, [nicknames]);

  useEffect(() => {
    try {
      const { password: _omit, ...safe } = sessionConfig;
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(safe));
    } catch {
      // Ignore storage quota errors
    }
  }, [sessionConfig]);

  // Apply light/dark/system theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const shouldDark =
        preferences.theme === 'dark' ||
        (preferences.theme === 'system' &&
          window.matchMedia('(prefers-color-scheme: dark)').matches);
      root.classList.toggle('dark', shouldDark);
    };
    apply();
    if (preferences.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [preferences.theme]);

  const showToast = useCallback(
    (message: string, undoDeviceMac?: string, undoToBlocked?: boolean) => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ message, undoDeviceMac, undoToBlocked });
      toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
    },
    []
  );

  const persistDemoBlocked = (nextDevices: RouterDevice[]) => {
    try {
      const blockedMacs = nextDevices.filter((d) => d.blocked).map((d) => d.mac);
      localStorage.setItem(STORAGE_DEMO_BLOCKED_KEY, JSON.stringify(blockedMacs));
    } catch {
      // Ignore storage errors
    }
  };

  const handleConnect = async (config: RouterSessionConfig) => {
    setIsConnecting(true);
    setLoginError(null);
    setSyncError(null);

    try {
      if (config.mode === 'demo') {
        let demoBlocked: string[] = [];
        try {
          const raw = localStorage.getItem(STORAGE_DEMO_BLOCKED_KEY);
          if (raw) demoBlocked = JSON.parse(raw) as string[];
        } catch {
          demoBlocked = [];
        }
        const initialDevices = createInitialDemoDevices().map((d) => {
          const isBlk = demoBlocked.length > 0 ? demoBlocked.includes(d.mac) : d.blocked;
          return {
            ...d,
            nickname: nicknames[d.mac.toUpperCase()] ?? d.nickname,
            blocked: isBlk,
            connected: isBlk ? false : true,
            downloadMbps: isBlk ? 0 : d.downloadMbps,
            uploadMbps: isBlk ? 0 : d.uploadMbps,
          };
        });
        setDevices(initialDevices);
        setStatus(createInitialDemoStatus(config.gatewayUrl));
        setSpeedHistory(createInitialSpeedHistory());
        setSessionConfig(config);
        setIsAuthenticated(true);
        setActiveTab('dashboard');
        return;
      }

      await loginToRouter(config);
      const snapshot = await fetchRouterSnapshot(config, nicknames);
      setSessionConfig(config);
      setDevices(snapshot.devices);
      setStatus(snapshot.status);
      setSpeedHistory([
        {
          timestamp: Date.now(),
          label: formatClock(Date.now()),
          downloadMbps: snapshot.status.downloadMbps,
          uploadMbps: snapshot.status.uploadMbps,
        },
      ]);
      setIsAuthenticated(true);
      setActiveTab('dashboard');
    } catch (err) {
      setLoginError(
        err instanceof Error
          ? err.message
          : 'Could not connect to router. Try Demo Preview or verify your Local Bridge.'
      );
    } finally {
      setIsConnecting(false);
    }
  };

  const pollOnce = useCallback(async () => {
    if (!isAuthenticated || isPaused) return;

    if (sessionConfig.mode === 'demo') {
      setDevices((prevDevices) => {
        const result = stepDemoTelemetry(
          prevDevices,
          status,
          nicknames,
          preferences.pollIntervalMs / 1000
        );
        setStatus(result.status);
        setSpeedHistory((prevHist) => [...prevHist.slice(-23), result.sample]);
        return result.devices;
      });
      return;
    }

    try {
      const snap = await fetchRouterSnapshot(sessionConfig, nicknames);
      setSyncError(null);
      setDevices(snap.devices);
      setStatus((prev) => ({
        ...snap.status,
        peakDownloadMbps: Math.max(prev.peakDownloadMbps, snap.status.downloadMbps),
        peakUploadMbps: Math.max(prev.peakUploadMbps, snap.status.uploadMbps),
      }));
      setSpeedHistory((prevHist) => [
        ...prevHist.slice(-23),
        {
          timestamp: Date.now(),
          label: formatClock(Date.now()),
          downloadMbps: snap.status.downloadMbps,
          uploadMbps: snap.status.uploadMbps,
        },
      ]);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Unable to refresh router data.');
    }
  }, [isAuthenticated, isPaused, nicknames, preferences.pollIntervalMs, sessionConfig, status]);

  // Keep polling timer stable without re-subscribing excessively
  const pollRef = useRef(pollOnce);
  pollRef.current = pollOnce;

  useEffect(() => {
    if (!isAuthenticated || isPaused) return;
    const id = window.setInterval(() => {
      void pollRef.current();
    }, preferences.pollIntervalMs);
    return () => window.clearInterval(id);
  }, [isAuthenticated, isPaused, preferences.pollIntervalMs]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      if (sessionConfig.mode === 'demo') {
        const result = stepDemoTelemetry(
          devices,
          status,
          nicknames,
          preferences.pollIntervalMs / 1000
        );
        setDevices(result.devices);
        setStatus(result.status);
        setSpeedHistory((prev) => [...prev.slice(-23), result.sample]);
      } else {
        const snap = await fetchRouterSnapshot(sessionConfig, nicknames);
        setDevices(snap.devices);
        setStatus((prev) => ({
          ...snap.status,
          peakDownloadMbps: Math.max(prev.peakDownloadMbps, snap.status.downloadMbps),
          peakUploadMbps: Math.max(prev.peakUploadMbps, snap.status.uploadMbps),
        }));
        setSyncError(null);
      }
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Refresh failed.');
    } finally {
      window.setTimeout(() => setIsRefreshing(false), 260);
    }
  };

  const applyBlockChange = async (device: RouterDevice, nextBlocked: boolean, skipUndo = false) => {
    setBusyDeviceMac(device.mac);
    try {
      if (sessionConfig.mode !== 'demo') {
        await setDeviceBlockedOnRouter(
          sessionConfig,
          device.mac,
          nextBlocked,
          device.instancePath
        );
      }
      setDevices((prev) => {
        const updated = prev.map((d) =>
          d.mac === device.mac
            ? {
                ...d,
                blocked: nextBlocked,
                connected: nextBlocked ? false : true,
                downloadMbps: nextBlocked ? 0 : d.downloadMbps,
                uploadMbps: nextBlocked ? 0 : d.uploadMbps,
                lastSeen: nextBlocked ? 'Blocked' : 'Now',
              }
            : d
        );
        if (sessionConfig.mode === 'demo') persistDemoBlocked(updated);
        return updated;
      });

      const name = device.nickname || device.hostname;
      if (!skipUndo) {
        showToast(
          nextBlocked ? `${name} blocked on WiFi` : `${name} unblocked`,
          device.mac,
          !nextBlocked
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update MAC filter rule.');
    } finally {
      setBusyDeviceMac(null);
    }
  };

  const handleToggleBlockClick = (device: RouterDevice) => {
    if (!device.blocked && preferences.confirmBeforeBlock) {
      setPendingBlockDevice(device);
      return;
    }
    void applyBlockChange(device, !device.blocked);
  };

  const handleAddManualBlockedMac = async (mac: string, nickname: string) => {
    const cleanMac = mac.toUpperCase();
    if (nickname) {
      setNicknames((prev) => ({ ...prev, [cleanMac]: nickname }));
    }
    try {
      if (sessionConfig.mode !== 'demo') {
        await setDeviceBlockedOnRouter(sessionConfig, cleanMac, true);
      }
      setDevices((prev) => {
        const existing = prev.find((d) => d.mac === cleanMac);
        let updated: RouterDevice[];
        if (existing) {
          updated = prev.map((d) =>
            d.mac === cleanMac
              ? {
                  ...d,
                  nickname: nickname || d.nickname,
                  blocked: true,
                  connected: false,
                  downloadMbps: 0,
                  uploadMbps: 0,
                  lastSeen: 'Blocked',
                }
              : d
          );
        } else {
          updated = [
            {
              id: `manual-${cleanMac}`,
              mac: cleanMac,
              ip: '—',
              hostname: nickname || 'Blocked Device',
              nickname: nickname || undefined,
              category: 'phone',
              band: '2.4 GHz',
              connected: false,
              blocked: true,
              downloadMbps: 0,
              uploadMbps: 0,
              signalDbm: null,
              leaseRemaining: 'Blocked',
              sessionDownMb: 0,
              sessionUpMb: 0,
              lastSeen: 'Blocked',
            },
            ...prev,
          ];
        }
        if (sessionConfig.mode === 'demo') persistDemoBlocked(updated);
        return updated;
      });
      showToast(`${cleanMac} added to WiFi blacklist`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to block MAC address.');
    }
  };

  const handleSaveNickname = (mac: string, newName: string) => {
    const key = mac.toUpperCase();
    setNicknames((prev) => ({ ...prev, [key]: newName }));
    setDevices((prev) =>
      prev.map((d) => (d.mac.toUpperCase() === key ? { ...d, nickname: newName || undefined } : d))
    );
    showToast('Device name saved');
  };

  const handleRunSpeedTest = async () => {
    setIsTestingSpeed(true);
    try {
      const result = await runQuickSpeedProbe(
        sessionConfig,
        status.downloadMbps,
        status.uploadMbps
      );
      setLastSpeedTest(result);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Speed check failed.');
    } finally {
      setIsTestingSpeed(false);
    }
  };

  const connectedCount = useMemo(
    () => devices.filter((d) => d.connected && !d.blocked).length,
    [devices]
  );
  const blockedCount = useMemo(() => devices.filter((d) => d.blocked).length, [devices]);
  const band24Count = useMemo(
    () => devices.filter((d) => d.band === '2.4 GHz' && !d.blocked && d.connected).length,
    [devices]
  );
  const band5Count = useMemo(
    () => devices.filter((d) => d.band === '5 GHz' && !d.blocked && d.connected).length,
    [devices]
  );

  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return devices
      .filter((d) => {
        if (deviceFilter === 'connected') return d.connected && !d.blocked;
        if (deviceFilter === 'blocked') return d.blocked;
        if (deviceFilter === '2.4 GHz' || deviceFilter === '5 GHz' || deviceFilter === 'LAN') {
          return d.band === deviceFilter;
        }
        return true;
      })
      .filter((d) => {
        if (!q) return true;
        return (
          d.hostname.toLowerCase().includes(q) ||
          (d.nickname?.toLowerCase().includes(q) ?? false) ||
          d.ip.toLowerCase().includes(q) ||
          d.mac.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.blocked !== b.blocked) return a.blocked ? 1 : -1;
        return b.downloadMbps + b.uploadMbps - (a.downloadMbps + a.uploadMbps);
      });
  }, [devices, deviceFilter, searchQuery]);

  const topActiveDevices = useMemo(
    () =>
      [...devices]
        .sort((a, b) => {
          if (a.blocked !== b.blocked) return a.blocked ? 1 : -1;
          return b.downloadMbps - a.downloadMbps;
        })
        .slice(0, 5),
    [devices]
  );

  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) ?? null,
    [devices, selectedDeviceId]
  );

  if (!isAuthenticated) {
    return (
      <>
        <LoginView
          initialConfig={sessionConfig}
          language={preferences.language}
          onChangeLanguage={(lang) => setPreferences((p) => ({ ...p, language: lang }))}
          onConnect={handleConnect}
          error={loginError}
          isConnecting={isConnecting}
        />
        <OfflineBanner message={t.offlineBanner} />
      </>
    );
  }

  const modeSummary =
    sessionConfig.mode === 'demo'
      ? t.demoBadgeText
      : sessionConfig.mode === 'bridge'
        ? t.liveBridgeText
        : t.directLanText;

  const navItems: Array<{ id: TabRoute; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: t.navDashboard, icon: LayoutDashboard },
    { id: 'devices', label: t.navDevices, icon: Wifi },
    { id: 'apk', label: t.navApk, icon: Smartphone },
    { id: 'settings', label: t.navSettings, icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0B1017] text-slate-900 dark:text-slate-100 pb-20 lg:pb-10">
      {/* Top App Bar (compact 52px on mobile, clean 3-zone contract on desktop) */}
      <header className="sticky top-0 z-30 h-[52px] lg:h-16 bg-white/90 dark:bg-[#0F1520]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="h-full max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            {t.appName}
          </button>

          <nav className="hidden lg:flex items-center gap-7">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 pb-1 transition-colors border-b-2 ${
                  activeTab === item.id
                    ? 'text-[#0F62FE] dark:text-blue-400 border-[#0F62FE] dark:border-blue-400'
                    : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleManualRefresh()}
              aria-label="Refresh router data"
              className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
            <div className="hidden sm:block">
              <PWAInstallButton compact label={t.installPwaBtn} />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
        {syncError && (
          <div
            role="alert"
            className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-4 py-3 text-xs text-amber-800 dark:text-amber-300"
          >
            {syncError}
          </div>
        )}

        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Context kicker */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                  {status.model}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                  {status.gateway} · {modeSummary} · {status.ssid5}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualMacOpen(true)}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{t.addManualMac}</span>
              </button>
            </div>

            {/* 4-column summary KPI strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="rounded-2xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
                <div className="text-xs text-slate-500 dark:text-slate-400">{t.connectedDevices}</div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-50">
                  {connectedCount}
                </div>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
                <div className="text-xs text-slate-500 dark:text-slate-400">{t.blockedDevices}</div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-red-600 dark:text-red-400">
                  {blockedCount}
                </div>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
                <div className="text-xs text-slate-500 dark:text-slate-400">{t.wifiBands}</div>
                <div className="mt-1 font-mono tabular-nums text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50">
                  {band5Count} / {band24Count}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">5 GHz / 2.4 GHz</div>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
                <div className="text-xs text-slate-500 dark:text-slate-400">{t.uptimeLabel}</div>
                <div className="mt-1 font-mono tabular-nums text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50">
                  {status.uptime}
                </div>
              </div>
            </div>

            {/* Main 2-column responsive layout */}
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7">
                <SpeedMonitorCard
                  status={status}
                  history={speedHistory}
                  unit={preferences.speedUnit}
                  isPaused={isPaused}
                  onTogglePause={() => setIsPaused((p) => !p)}
                  onRunSpeedTest={() => void handleRunSpeedTest()}
                  isTestingSpeed={isTestingSpeed}
                  lastTest={lastSpeedTest}
                  labels={{
                    downloadSpeed: t.downloadSpeed,
                    uploadSpeed: t.uploadSpeed,
                    peak: t.peak,
                    sessionTotal: t.sessionTotal,
                    pauseChart: t.pauseChart,
                    resumeChart: t.resumeChart,
                    runSpeedTest: t.runSpeedTest,
                    testingSpeed: t.testingSpeed,
                  }}
                />
              </div>

              <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {t.topActiveDevices}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('devices')}
                    className="min-h-[36px] px-2 text-xs font-semibold text-[#0F62FE] dark:text-blue-400 hover:underline whitespace-nowrap"
                  >
                    {t.viewAllDevices} ({devices.length})
                  </button>
                </div>

                <div>
                  {topActiveDevices.map((device) => (
                    <DeviceRow
                      key={device.id}
                      device={device}
                      unit={preferences.speedUnit}
                      onSelect={(d) => setSelectedDeviceId(d.id)}
                      onToggleBlock={handleToggleBlockClick}
                      blockLabel={t.blockAction}
                      unblockLabel={t.unblockAction}
                      blockedText={t.blockedLabel}
                      onlineText={t.connectedLabel}
                      offlineText={t.offlineLabel}
                      isBusy={busyDeviceMac === device.mac}
                    />
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {activeTab === 'devices' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
                  {t.navDevices}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                  {connectedCount} {t.connectedLabel} · {blockedCount} {t.blockedLabel} · {modeSummary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualMacOpen(true)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{t.addManualMac}</span>
              </button>
            </div>

            {/* Search & segmented filter bar */}
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F62FE]/40"
                />
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 overflow-x-auto">
                {(
                  [
                    { id: 'all', label: t.filterAll },
                    { id: 'connected', label: t.filterConnected },
                    { id: 'blocked', label: t.filterBlocked },
                    { id: '5 GHz', label: t.filter5 },
                    { id: '2.4 GHz', label: t.filter24 },
                    { id: 'LAN', label: t.filterLan },
                  ] as Array<{ id: DeviceFilter; label: string }>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDeviceFilter(f.id)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      deviceFilter === f.id
                        ? 'bg-white dark:bg-[#131A24] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <section className="rounded-2xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 px-4 sm:px-5 py-1 shadow-xs">
              {filteredDevices.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <p className="text-sm text-slate-500 dark:text-slate-400">{t.noDevicesMatch}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setDeviceFilter('all');
                    }}
                    className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    {t.resetFilters}
                  </button>
                </div>
              ) : (
                filteredDevices.map((device) => (
                  <DeviceRow
                    key={device.id}
                    device={device}
                    unit={preferences.speedUnit}
                    onSelect={(d) => setSelectedDeviceId(d.id)}
                    onToggleBlock={handleToggleBlockClick}
                    blockLabel={t.blockAction}
                    unblockLabel={t.unblockAction}
                    blockedText={t.blockedLabel}
                    onlineText={t.connectedLabel}
                    offlineText={t.offlineLabel}
                    isBusy={busyDeviceMac === device.mac}
                  />
                ))
              )}
            </section>
          </div>
        )}

        {activeTab === 'apk' && (
          <ApkKitView
            language={preferences.language}
            labels={{
              apkTitle: t.apkTitle,
              apkSubtitle: t.apkSubtitle,
              downloadZipBtn: t.downloadZipBtn,
              generatingZip: t.generatingZip,
              downloadBridgeBtn: t.downloadBridgeBtn,
              installPwaBtn: t.installPwaBtn,
            }}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            config={sessionConfig}
            preferences={preferences}
            devices={devices}
            onUpdatePreferences={(patch) => setPreferences((p) => ({ ...p, ...patch }))}
            onLogout={() => {
              setIsAuthenticated(false);
              setSyncError(null);
            }}
            labels={{
              settingsTitle: t.settingsTitle,
              gatewaySection: t.gatewaySection,
              displaySection: t.displaySection,
              languageLabel: t.languageLabel,
              speedUnitLabel: t.speedUnitLabel,
              pollIntervalLabel: t.pollIntervalLabel,
              themeLabel: t.themeLabel,
              confirmBlockToggle: t.confirmBlockToggle,
              exportSection: t.exportSection,
              exportBlacklistBtn: t.exportBlacklistBtn,
              disconnectBtn: t.disconnectBtn,
              installPwaBtn: t.installPwaBtn,
            }}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (60px height, thumb-friendly 44px+ targets) */}
      <nav
        aria-label="Primary navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#0F1520]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-[60px]">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
                  active
                    ? 'text-[#0F62FE] dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-medium mt-1 leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Device Detail Bottom Sheet */}
      <DeviceDetailSheet
        device={selectedDevice}
        unit={preferences.speedUnit}
        onClose={() => setSelectedDeviceId(null)}
        onSaveNickname={handleSaveNickname}
        onToggleBlock={handleToggleBlockClick}
        labels={{
          deviceDetails: t.deviceDetails,
          nicknameLabel: t.nicknameLabel,
          ipAddressLabel: t.ipAddressLabel,
          macAddressLabel: t.macAddressLabel,
          bandLabel: t.bandLabel,
          signalLabel: t.signalLabel,
          leaseLabel: t.leaseLabel,
          dataUsedLabel: t.dataUsedLabel,
          copyMac: t.copyMac,
          copied: t.copied,
          save: t.save,
          blockAction: t.blockAction,
          unblockAction: t.unblockAction,
          blockedLabel: t.blockedLabel,
          connectedLabel: t.connectedLabel,
          offlineLabel: t.offlineLabel,
        }}
      />

      {/* Manual MAC Block Modal */}
      <ManualMacSheet
        open={manualMacOpen}
        onClose={() => setManualMacOpen(false)}
        onAddBlockedMac={(mac, nickname) => void handleAddManualBlockedMac(mac, nickname)}
        labels={{
          manualMacTitle: t.manualMacTitle,
          manualMacHint: t.manualMacHint,
          macAddressLabel: t.macAddressLabel,
          deviceNameOptional: t.deviceNameOptional,
          cancel: t.cancel,
          confirmBlockBtn: t.confirmBlockBtn,
        }}
      />

      {/* Confirm Block Dialog */}
      {pendingBlockDevice && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setPendingBlockDevice(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4"
          >
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {t.confirmBlockTitle}
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong>{pendingBlockDevice.nickname || pendingBlockDevice.hostname}</strong>{' '}
                <span className="font-mono text-xs text-slate-500">({pendingBlockDevice.mac})</span>{' '}
                — {t.confirmBlockBody}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPendingBlockDevice(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingBlockDevice;
                  setPendingBlockDevice(null);
                  void applyBlockChange(target, true);
                }}
                className="min-h-[44px] rounded-xl bg-red-600 hover:bg-red-700 text-sm font-semibold text-white"
              >
                {t.confirmBlockBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Action / Undo Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2.5 text-xs font-medium shadow-lg whitespace-nowrap"
        >
          <span>{toast.message}</span>
          {toast.undoDeviceMac !== undefined && toast.undoToBlocked !== undefined && (
            <button
              type="button"
              onClick={() => {
                const target = devices.find((d) => d.mac === toast.undoDeviceMac);
                const undoBlocked = toast.undoToBlocked!;
                setToast(null);
                if (target) void applyBlockChange(target, undoBlocked, true);
              }}
              className="text-blue-300 dark:text-[#0F62FE] font-semibold underline"
            >
              Undo
            </button>
          )}
        </div>
      )}

      <OfflineBanner message={t.offlineBanner} />
    </div>
  );
}
