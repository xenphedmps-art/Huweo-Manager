import { useState } from 'react';
import { Eye, EyeOff, Router, ShieldCheck, Smartphone, Wifi } from 'lucide-react';
import type { AppLanguage, ConnectionMode, RouterSessionConfig } from '../types/router';
import { getCopy } from '../i18n/translations';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginViewProps {
  initialConfig: RouterSessionConfig;
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
  onConnect: (config: RouterSessionConfig) => Promise<void>;
  error: string | null;
  isConnecting: boolean;
}

export function LoginView({
  initialConfig,
  language,
  onChangeLanguage,
  onConnect,
  error,
  isConnecting,
}: LoginViewProps) {
  const t = getCopy(language);
  const [gatewayUrl, setGatewayUrl] = useState(initialConfig.gatewayUrl);
  const [bridgeUrl, setBridgeUrl] = useState(initialConfig.bridgeUrl);
  const [username, setUsername] = useState(initialConfig.username);
  const [password, setPassword] = useState(initialConfig.password);
  const [mode, setMode] = useState<ConnectionMode>(initialConfig.mode);
  const [showPass, setShowPass] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void onConnect({
      gatewayUrl: gatewayUrl.trim() || 'http://192.168.100.1',
      bridgeUrl: bridgeUrl.trim() || 'http://127.0.0.1:3001',
      username: username.trim() || 'root',
      password,
      mode,
    });
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0B1017] text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0">
          NetGuard
        </span>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800/80 p-0.5">
            <button
              type="button"
              onClick={() => onChangeLanguage('en')}
              className={`min-h-[34px] px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                language === 'en'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage('ur')}
              className={`min-h-[34px] px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                language === 'ur'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Roman Urdu
            </button>
          </div>
          <PWAInstallButton compact label="Install" />
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left column: Value overview */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#0F62FE] dark:text-[#60A5FA]">
            <Router className="w-4 h-4" />
            <span>Huawei EchoLife HG8245W5 · 192.168.100.1</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-tight text-balance">
            {t.loginTitle}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
            {t.loginSubtitle}
          </p>

          <div className="grid sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="space-y-1">
              <ShieldCheck className="w-5 h-5 text-[#0F62FE]" />
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                MAC Block & Unblock
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Instant blacklist toggles for 2.4 GHz and 5 GHz WiFi users.
              </p>
            </div>
            <div className="space-y-1">
              <Wifi className="w-5 h-5 text-[#0D9488]" />
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Live Speed Chart
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Real-time download and upload throughput in Mbps or KB/s.
              </p>
            </div>
            <div className="space-y-1">
              <Smartphone className="w-5 h-5 text-slate-700 dark:text-slate-300" />
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                APK Export Kit
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Download the ready Capacitor Android project to build your APK.
              </p>
            </div>
          </div>
        </div>

        {/* Right column: Login form */}
        <div className="lg:col-span-6 w-full max-w-md lg:max-w-none mx-auto">
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-xs space-y-4"
          >
            <div>
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
                {t.modeLabel}
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/70">
                {(
                  [
                    { id: 'demo', label: t.modeDemo },
                    { id: 'bridge', label: t.modeBridge },
                    { id: 'direct', label: t.modeDirect },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={`min-h-[40px] px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap truncate ${
                      mode === item.id
                        ? 'bg-white dark:bg-[#1B2432] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {t.routerUrlLabel}
                </span>
                <input
                  type="url"
                  value={gatewayUrl}
                  onChange={(e) => setGatewayUrl(e.target.value)}
                  placeholder="http://192.168.100.1"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131C] text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F62FE]/40"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {t.usernameLabel}
                </span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="root"
                  autoComplete="username"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131C] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F62FE]/40"
                />
              </label>
            </div>

            {mode === 'bridge' && (
              <label className="block">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {t.bridgeUrlLabel}
                </span>
                <input
                  type="url"
                  value={bridgeUrl}
                  onChange={(e) => setBridgeUrl(e.target.value)}
                  placeholder="http://127.0.0.1:3001"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131C] text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F62FE]/40"
                />
              </label>
            )}

            <label className="block">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t.passwordLabel}
                </span>
                <span className="text-[11px] text-slate-400">
                  Default: admin / adminHW
                </span>
              </div>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'demo' ? 'Optional in Demo Preview' : 'Enter router password'}
                  autoComplete="current-password"
                  className="w-full min-h-[44px] pl-3 pr-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131C] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F62FE]/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-0 h-[44px] w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 leading-relaxed"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isConnecting}
              className="w-full min-h-[48px] rounded-xl bg-[#0F62FE] hover:bg-[#0043CE] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {isConnecting ? t.connectingButton : t.loginButton}
            </button>

            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
              {t.browserCorsNotice}
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}
