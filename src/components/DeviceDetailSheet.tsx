import { useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { RouterDevice, SpeedUnit } from '../types/router';
import { formatDataVolume, formatSignalLabel, formatSpeed } from '../utils/formatters';
import { DeviceCategoryIcon } from './DeviceRow';

interface DeviceDetailSheetProps {
  device: RouterDevice | null;
  unit: SpeedUnit;
  onClose: () => void;
  onSaveNickname: (mac: string, nickname: string) => void;
  onToggleBlock: (device: RouterDevice) => void;
  labels: {
    deviceDetails: string;
    nicknameLabel: string;
    ipAddressLabel: string;
    macAddressLabel: string;
    bandLabel: string;
    signalLabel: string;
    leaseLabel: string;
    dataUsedLabel: string;
    copyMac: string;
    copied: string;
    save: string;
    blockAction: string;
    unblockAction: string;
    blockedLabel: string;
    connectedLabel: string;
    offlineLabel: string;
  };
}

export function DeviceDetailSheet({
  device,
  unit,
  onClose,
  onSaveNickname,
  onToggleBlock,
  labels,
}: DeviceDetailSheetProps) {
  const [nickname, setNickname] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setNickname(device?.nickname ?? device?.hostname ?? '');
    setCopied(false);
  }, [device]);

  if (!device) return null;

  const down = formatSpeed(device.downloadMbps, unit);
  const up = formatSpeed(device.uploadMbps, unit);

  const handleCopyMac = async () => {
    try {
      await navigator.clipboard.writeText(device.mac);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveNickname(device.mac, nickname.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#131A24] border-t sm:border border-slate-200 dark:border-slate-800 p-5 pb-safe max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
                device.blocked ? 'bg-red-50 dark:bg-red-950/50' : 'bg-slate-100 dark:bg-slate-800'
              }`}
            >
              <DeviceCategoryIcon category={device.category} blocked={device.blocked} />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                {device.nickname || device.hostname}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {device.hostname} ·{' '}
                <span
                  className={
                    device.blocked
                      ? 'text-red-600 dark:text-red-400 font-medium'
                      : device.connected
                        ? 'text-[#0D9488] dark:text-teal-400 font-medium'
                        : 'text-slate-400'
                  }
                >
                  {device.blocked
                    ? labels.blockedLabel
                    : device.connected
                      ? labels.connectedLabel
                      : labels.offlineLabel}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Speed readout */}
        <div className="grid grid-cols-2 gap-3 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Download</div>
            <div className="font-mono tabular-nums text-xl font-semibold text-[#0F62FE] dark:text-blue-400 mt-0.5">
              {down.value} <span className="text-xs font-normal text-slate-400">{down.unitLabel}</span>
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Upload</div>
            <div className="font-mono tabular-nums text-xl font-semibold text-[#0D9488] dark:text-teal-400 mt-0.5">
              {up.value} <span className="text-xs font-normal text-slate-400">{up.unitLabel}</span>
            </div>
          </div>
        </div>

        {/* Info rows */}
        <dl className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm my-2">
          <div className="flex items-center justify-between py-2.5 gap-3">
            <dt className="text-slate-500 dark:text-slate-400">{labels.ipAddressLabel}</dt>
            <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">{device.ip}</dd>
          </div>
          <div className="flex items-center justify-between py-2.5 gap-3">
            <dt className="text-slate-500 dark:text-slate-400">{labels.macAddressLabel}</dt>
            <dd className="flex items-center gap-2">
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                {device.mac}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyMac()}
                className="inline-flex items-center gap-1 min-h-[32px] px-2 rounded-lg text-xs font-medium text-[#0F62FE] hover:bg-blue-50 dark:hover:bg-blue-950/40"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? labels.copied : labels.copyMac}</span>
              </button>
            </dd>
          </div>
          <div className="flex items-center justify-between py-2.5 gap-3">
            <dt className="text-slate-500 dark:text-slate-400">{labels.bandLabel}</dt>
            <dd className="text-slate-900 dark:text-slate-100">{device.band}</dd>
          </div>
          <div className="flex items-center justify-between py-2.5 gap-3">
            <dt className="text-slate-500 dark:text-slate-400">{labels.signalLabel}</dt>
            <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100 text-xs">
              {formatSignalLabel(device.signalDbm)}
            </dd>
          </div>
          <div className="flex items-center justify-between py-2.5 gap-3">
            <dt className="text-slate-500 dark:text-slate-400">{labels.leaseLabel}</dt>
            <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">{device.leaseRemaining}</dd>
          </div>
          <div className="flex items-center justify-between py-2.5 gap-3">
            <dt className="text-slate-500 dark:text-slate-400">{labels.dataUsedLabel}</dt>
            <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100 text-xs">
              ↓ {formatDataVolume(device.sessionDownMb)} · ↑ {formatDataVolume(device.sessionUpMb)}
            </dd>
          </div>
        </dl>

        {/* Edit nickname form */}
        <form onSubmit={handleSave} className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <label className="block">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {labels.nicknameLabel}
            </span>
            <div className="flex gap-2">
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131C] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F62FE]/40"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium shrink-0"
              >
                {labels.save}
              </button>
            </div>
          </label>

          <button
            type="button"
            onClick={() => {
              onToggleBlock(device);
              onClose();
            }}
            className={`w-full min-h-[48px] rounded-xl text-sm font-semibold transition-colors ${
              device.blocked
                ? 'bg-[#0D9488] hover:bg-teal-700 text-white'
                : 'bg-red-600 hover:bg-red-700 text-white'
            }`}
          >
            {device.blocked ? labels.unblockAction : labels.blockAction}
          </button>
        </form>
      </div>
    </div>
  );
}
