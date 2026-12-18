import {
  Camera,
  Gamepad2,
  Laptop,
  Smartphone,
  Tablet,
  Tv,
  Ban,
  CheckCircle2,
} from 'lucide-react';
import type { DeviceCategory, RouterDevice, SpeedUnit } from '../types/router';
import { formatSpeed } from '../utils/formatters';

interface DeviceRowProps {
  device: RouterDevice;
  unit: SpeedUnit;
  onSelect: (device: RouterDevice) => void;
  onToggleBlock: (device: RouterDevice) => void;
  blockLabel: string;
  unblockLabel: string;
  blockedText: string;
  onlineText: string;
  offlineText: string;
  isBusy?: boolean;
}

export function DeviceCategoryIcon({
  category,
  blocked,
}: {
  category: DeviceCategory;
  blocked: boolean;
}) {
  const cls = blocked ? 'w-5 h-5 text-red-600 dark:text-red-400' : 'w-5 h-5 text-slate-700 dark:text-slate-200';
  switch (category) {
    case 'laptop':
      return <Laptop className={cls} />;
    case 'tv':
      return <Tv className={cls} />;
    case 'console':
      return <Gamepad2 className={cls} />;
    case 'tablet':
      return <Tablet className={cls} />;
    case 'iot':
      return <Camera className={cls} />;
    default:
      return <Smartphone className={cls} />;
  }
}

export function DeviceRow({
  device,
  unit,
  onSelect,
  onToggleBlock,
  blockLabel,
  unblockLabel,
  blockedText,
  onlineText,
  offlineText,
  isBusy = false,
}: DeviceRowProps) {
  const displayName = device.nickname?.trim() || device.hostname;
  const down = formatSpeed(device.downloadMbps, unit);
  const up = formatSpeed(device.uploadMbps, unit);

  return (
    <div className="flex items-center justify-between gap-3 py-3 px-1 min-h-[68px] border-b border-slate-100 dark:border-slate-800/80 last:border-b-0">
      <button
        type="button"
        onClick={() => onSelect(device)}
        className="flex items-center gap-3 min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F62FE]/40 rounded-xl py-1"
      >
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
            device.blocked
              ? 'bg-red-50 dark:bg-red-950/50'
              : 'bg-slate-100 dark:bg-slate-800'
          }`}
        >
          <DeviceCategoryIcon category={device.category} blocked={device.blocked} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {displayName}
            </span>
            <span
              className={`text-xs font-medium shrink-0 ${
                device.blocked
                  ? 'text-red-600 dark:text-red-400'
                  : device.connected
                    ? 'text-[#0D9488] dark:text-teal-400'
                    : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {device.blocked ? blockedText : device.connected ? onlineText : offlineText}
            </span>
          </div>

          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
            {device.ip} · {device.band}
            <span className="hidden sm:inline"> · {device.mac}</span>
          </div>

          {!device.blocked && device.connected && (
            <div className="mt-0.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              <span className="text-[#0F62FE] dark:text-blue-400">
                ↓ {down.value}
              </span>
              <span className="mx-1.5 text-slate-300 dark:text-slate-600">/</span>
              <span className="text-[#0D9488] dark:text-teal-400">
                ↑ {up.value}
              </span>
              <span className="ml-1 text-slate-400">{down.unitLabel}</span>
            </div>
          )}
        </div>
      </button>

      <button
        type="button"
        disabled={isBusy}
        onClick={() => onToggleBlock(device)}
        className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors disabled:opacity-60 ${
          device.blocked
            ? 'bg-teal-50 dark:bg-teal-950/50 text-[#0D9488] dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60 border border-teal-200 dark:border-teal-800'
            : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 border border-red-200 dark:border-red-900/60'
        }`}
      >
        {device.blocked ? (
          <>
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{unblockLabel}</span>
          </>
        ) : (
          <>
            <Ban className="w-3.5 h-3.5 shrink-0" />
            <span>{blockLabel}</span>
          </>
        )}
      </button>
    </div>
  );
}
