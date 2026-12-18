import { useState } from 'react';
import { X } from 'lucide-react';
import { isValidMac, normalizeMac } from '../services/routerClient';

interface ManualMacSheetProps {
  open: boolean;
  onClose: () => void;
  onAddBlockedMac: (mac: string, nickname: string) => void;
  labels: {
    manualMacTitle: string;
    manualMacHint: string;
    macAddressLabel: string;
    deviceNameOptional: string;
    cancel: string;
    confirmBlockBtn: string;
  };
}

export function ManualMacSheet({
  open,
  onClose,
  onAddBlockedMac,
  labels,
}: ManualMacSheetProps) {
  const [mac, setMac] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidMac(mac)) {
      setErr('Enter a valid MAC address like AA:BB:CC:DD:EE:FF.');
      return;
    }
    onAddBlockedMac(normalizeMac(mac), name.trim());
    setMac('');
    setName('');
    setErr(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#131A24] border-t sm:border border-slate-200 dark:border-slate-800 p-5 pb-safe shadow-2xl space-y-4"
      >
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />

        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            {labels.manualMacTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {labels.manualMacHint}
        </p>

        <label className="block">
          <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            {labels.macAddressLabel}
          </span>
          <input
            type="text"
            value={mac}
            onChange={(e) => {
              setMac(e.target.value);
              setErr(null);
            }}
            placeholder="AA:BB:CC:DD:EE:FF"
            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131C] font-mono text-sm uppercase text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F62FE]/40"
          />
        </label>

        <label className="block">
          <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            {labels.deviceNameOptional}
          </span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Neighbor Phone"
            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131C] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F62FE]/40"
          />
        </label>

        {err && <p className="text-xs text-red-600 dark:text-red-400">{err}</p>}

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            {labels.cancel}
          </button>
          <button
            type="submit"
            className="min-h-[46px] rounded-xl bg-red-600 hover:bg-red-700 text-sm font-semibold text-white"
          >
            {labels.confirmBlockBtn}
          </button>
        </div>
      </form>
    </div>
  );
}
