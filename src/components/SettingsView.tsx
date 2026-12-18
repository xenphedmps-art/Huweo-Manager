import { Download, LogOut, Monitor, Moon, Sun } from 'lucide-react';
import type {
  AppPreferences,
  RouterDevice,
  RouterSessionConfig,
  SpeedUnit,
  ThemeMode,
} from '../types/router';
import { triggerDownload } from '../services/apkProjectGenerator';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  config: RouterSessionConfig;
  preferences: AppPreferences;
  devices: RouterDevice[];
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
  onLogout: () => void;
  labels: {
    settingsTitle: string;
    gatewaySection: string;
    displaySection: string;
    languageLabel: string;
    speedUnitLabel: string;
    pollIntervalLabel: string;
    themeLabel: string;
    confirmBlockToggle: string;
    exportSection: string;
    exportBlacklistBtn: string;
    disconnectBtn: string;
    installPwaBtn: string;
  };
}

export function SettingsView({
  config,
  preferences,
  devices,
  onUpdatePreferences,
  onLogout,
  labels,
}: SettingsViewProps) {
  const handleExportBlacklist = () => {
    const blocked = devices.filter((d) => d.blocked);
    const lines = [
      '# NetGuard HG — Huawei HG8245W5 Blocked MAC List',
      `# Exported: ${new Date().toISOString()}`,
      `# Gateway: ${config.gatewayUrl}`,
      '',
      ...blocked.map((d) => `${d.mac}  # ${d.nickname || d.hostname}`),
    ];
    triggerDownload(
      new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }),
      'hg8245w5-blocked-macs.txt'
    );
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
        {labels.settingsTitle}
      </h2>

      {/* Connection info */}
      <section className="rounded-2xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          {labels.gatewaySection}
        </h3>
        <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
          <div className="flex items-center justify-between py-2.5 gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Gateway</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 truncate">{config.gatewayUrl}</dd>
          </div>
          <div className="flex items-center justify-between py-2.5 gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Username</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100">{config.username}</dd>
          </div>
          <div className="flex items-center justify-between py-2.5 gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Active Mode</dt>
            <dd className="font-medium text-slate-900 dark:text-slate-100 capitalize">
              {config.mode === 'demo'
                ? 'Demo Preview'
                : config.mode === 'bridge'
                  ? `Local Bridge (${config.bridgeUrl})`
                  : 'Direct LAN (APK)'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Display preferences */}
      <section className="rounded-2xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-5">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          {labels.displaySection}
        </h3>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-slate-700 dark:text-slate-300">{labels.languageLabel}</span>
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1">
            {(
              [
                { id: 'en', label: 'English' },
                { id: 'ur', label: 'Roman Urdu' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdatePreferences({ language: opt.id })}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  preferences.language === opt.id
                    ? 'bg-white dark:bg-[#1B2432] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-slate-700 dark:text-slate-300">{labels.speedUnitLabel}</span>
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1">
            {(['Mbps', 'KB/s'] as SpeedUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onUpdatePreferences({ speedUnit: u })}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-mono font-medium transition-colors whitespace-nowrap ${
                  preferences.speedUnit === u
                    ? 'bg-white dark:bg-[#1B2432] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-slate-700 dark:text-slate-300">{labels.pollIntervalLabel}</span>
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1">
            {[2000, 3000, 5000].map((ms) => (
              <button
                key={ms}
                type="button"
                onClick={() => onUpdatePreferences({ pollIntervalMs: ms })}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-mono font-medium transition-colors whitespace-nowrap ${
                  preferences.pollIntervalMs === ms
                    ? 'bg-white dark:bg-[#1B2432] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {ms / 1000}s
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-slate-700 dark:text-slate-300">{labels.themeLabel}</span>
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1">
            {(
              [
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'Auto', icon: Monitor },
              ] as Array<{ id: ThemeMode; label: string; icon: typeof Sun }>
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdatePreferences({ theme: opt.id })}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    preferences.theme === opt.id
                      ? 'bg-white dark:bg-[#1B2432] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 cursor-pointer min-h-[44px]">
          <span className="text-sm text-slate-700 dark:text-slate-300">
            {labels.confirmBlockToggle}
          </span>
          <input
            type="checkbox"
            checked={preferences.confirmBeforeBlock}
            onChange={(e) => onUpdatePreferences({ confirmBeforeBlock: e.target.checked })}
            className="w-5 h-5 accent-[#0F62FE] rounded"
          />
        </label>
      </section>

      {/* Export & Session */}
      <section className="rounded-2xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          {labels.exportSection}
        </h3>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportBlacklist}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{labels.exportBlacklistBtn}</span>
          </button>

          <PWAInstallButton label={labels.installPwaBtn} />

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60 text-sm font-semibold whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{labels.disconnectBtn}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
