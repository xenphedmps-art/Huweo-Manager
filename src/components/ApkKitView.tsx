import { useState } from 'react';
import { Check, Copy, Download, FileArchive, Smartphone, Terminal } from 'lucide-react';
import type { AppLanguage } from '../types/router';
import {
  buildLocalBridgeScript,
  generateAndroidApkProjectZip,
  triggerDownload,
} from '../services/apkProjectGenerator';
import { PWAInstallButton } from './PWAInstallButton';

interface ApkKitViewProps {
  language: AppLanguage;
  labels: {
    apkTitle: string;
    apkSubtitle: string;
    downloadZipBtn: string;
    generatingZip: string;
    downloadBridgeBtn: string;
    installPwaBtn: string;
  };
}

export function ApkKitView({ language, labels }: ApkKitViewProps) {
  const [isZipping, setIsZipping] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [downloadedNote, setDownloadedNote] = useState<string | null>(null);

  const handleDownloadZip = async () => {
    setIsZipping(true);
    setDownloadedNote(null);
    try {
      const blob = await generateAndroidApkProjectZip();
      triggerDownload(blob, 'NetGuard-HG8245W5-Android-APK-Project.zip');
      setDownloadedNote(
        language === 'ur'
          ? 'ZIP download ho gayi. Isay GitHub par upload kar kay app-debug.apk compile karen.'
          : 'Downloaded! Extract or upload to GitHub Actions to compile app-debug.apk.'
      );
    } finally {
      setIsZipping(false);
    }
  };

  const handleDownloadBridge = () => {
    const script = buildLocalBridgeScript();
    triggerDownload(new Blob([script], { type: 'text/javascript' }), 'local-bridge.mjs');
    setDownloadedNote(
      language === 'ur'
        ? 'local-bridge.mjs download ho gayi. Terminal ya Termux may "node local-bridge.mjs" chalayen.'
        : 'Downloaded local-bridge.mjs. Run "node local-bridge.mjs" on your PC or Android Termux.'
    );
  };

  const handleCopyCmd = async () => {
    try {
      await navigator.clipboard.writeText('node local-bridge.mjs');
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      setCopiedCmd(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
            {labels.apkTitle}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {labels.apkSubtitle}
          </p>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={isZipping}
            onClick={() => void handleDownloadZip()}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-[#0F62FE] hover:bg-[#0043CE] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <FileArchive className="w-4 h-4 shrink-0" />
            <span>{isZipping ? labels.generatingZip : labels.downloadZipBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadBridge}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{labels.downloadBridgeBtn}</span>
          </button>

          <PWAInstallButton label={labels.installPwaBtn} />
        </div>

        {downloadedNote && (
          <p className="mt-3 text-xs font-medium text-[#0D9488] dark:text-teal-400">
            {downloadedNote}
          </p>
        )}
      </section>

      <div className="grid lg:grid-cols-2 gap-5">
        <section className="rounded-2xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-5 h-5 text-[#0F62FE]" />
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              {language === 'ur'
                ? '1. Bina PC kay APK Banayen (GitHub Actions)'
                : '1. Build APK Without Android Studio'}
            </h3>
          </div>

          <ol className="space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed list-decimal list-inside">
            {language === 'ur' ? (
              <>
                <li>Upar say <strong>APK Project (.zip)</strong> download kar kay extract karen.</li>
                <li>GitHub par ek nayi repository banayen aur saari files (including <code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">.github/workflows/build-apk.yml</code>) upload karen.</li>
                <li>GitHub kay <strong>Actions</strong> tab may jayen aur <strong>Build Android APK</strong> chalayen.</li>
                <li>~3 minute baad <strong>NetGuard-HG8245W5-APK</strong> artifact say <code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">app-debug.apk</code> download kar kay apny mobile may install karen.</li>
              </>
            ) : (
              <>
                <li>Click <strong>Download APK Project (.zip)</strong> above and extract the files.</li>
                <li>Create a new GitHub repository and upload all files including <code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">.github/workflows/build-apk.yml</code>.</li>
                <li>Open the <strong>Actions</strong> tab on GitHub and run <strong>Build Android APK</strong>.</li>
                <li>After ~3 minutes, download <strong>NetGuard-HG8245W5-APK</strong> and install <code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">app-debug.apk</code> on your phone.</li>
              </>
            )}
          </ol>

          <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
            {language === 'ur'
              ? 'Note: Is project may Android cleartext HTTP (192.168.100.1) aur CapacitorHttp pehle say enabled hain.'
              : 'Cleartext HTTP permission for 192.168.100.1 and CapacitorHttp are pre-configured in the exported project.'}
          </p>
        </section>

        <section className="rounded-2xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <Terminal className="w-5 h-5 text-[#0D9488]" />
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              {language === 'ur'
                ? '2. Is Web App Say Real Router Chalayen'
                : '2. Connect This Web App via Local Bridge'}
            </h3>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {language === 'ur'
              ? 'Agar aap abhi laptop ya Android Termux par hain to local-bridge.mjs download kar kay yeh command chalayen, phir Login screen par "Local Bridge" mode select karen:'
              : 'Run the zero-dependency Node 18+ bridge on any laptop or Android Termux connected to your HG8245W5 WiFi, then choose Local Bridge mode on the login screen:'}
          </p>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-900 text-slate-100 px-3.5 py-3 font-mono text-xs sm:text-sm">
            <code className="truncate">node local-bridge.mjs</code>
            <button
              type="button"
              onClick={() => void handleCopyCmd()}
              className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-sans shrink-0"
            >
              {copiedCmd ? <Check className="w-3.5 h-3.5 text-teal-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-2 border-t border-slate-100 dark:border-slate-800">
            {language === 'ur'
              ? 'Exact Huawei firmware pages ISP (PTCL, StormFiber, Nayatel) kay mutabiq thory alag ho sakty hain. local-bridge.mjs may endpoints aasani say edit kiye ja sakty hain.'
              : 'Firmware endpoints on HG8245W5 vary slightly by ISP. The bridge script uses standard Huawei ASP/CGI paths (GetRandCount.asp, login.cgi, GetLanUserDevInfo.asp, wlanmacfilter.asp) and can be adjusted in one file.'}
          </p>
        </section>
      </div>
    </div>
  );
}
