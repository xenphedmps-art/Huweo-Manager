import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Gauge, Pause, Play } from 'lucide-react';
import type { RouterStatus, SpeedSample, SpeedTestResult, SpeedUnit } from '../types/router';
import { formatDataVolume, formatSpeed } from '../utils/formatters';

interface SpeedMonitorCardProps {
  status: RouterStatus;
  history: SpeedSample[];
  unit: SpeedUnit;
  isPaused: boolean;
  onTogglePause: () => void;
  onRunSpeedTest: () => void;
  isTestingSpeed: boolean;
  lastTest: SpeedTestResult | null;
  labels: {
    downloadSpeed: string;
    uploadSpeed: string;
    peak: string;
    sessionTotal: string;
    pauseChart: string;
    resumeChart: string;
    runSpeedTest: string;
    testingSpeed: string;
  };
}

const CHART_W = 640;
const CHART_H = 190;
const PAD_L = 38;
const PAD_R = 10;
const PAD_T = 14;
const PAD_B = 26;

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export function SpeedMonitorCard({
  status,
  history,
  unit,
  isPaused,
  onTogglePause,
  onRunSpeedTest,
  isTestingSpeed,
  lastTest,
  labels,
}: SpeedMonitorCardProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const downNow = formatSpeed(status.downloadMbps, unit);
  const upNow = formatSpeed(status.uploadMbps, unit);
  const downPeak = formatSpeed(status.peakDownloadMbps, unit);
  const upPeak = formatSpeed(status.peakUploadMbps, unit);

  const { maxVal, downLine, downArea, upLine, upArea, downPts, upPts, yTicks } = useMemo(() => {
    const rawMax = Math.max(
      10,
      ...history.map((s) => Math.max(s.downloadMbps, s.uploadMbps))
    );
    const niceMax = Math.ceil(rawMax / 10) * 10;
    const innerW = CHART_W - PAD_L - PAD_R;
    const innerH = CHART_H - PAD_T - PAD_B;
    const stepX = history.length > 1 ? innerW / (history.length - 1) : innerW;

    const dPts = history.map((s, i) => ({
      x: PAD_L + i * stepX,
      y: PAD_T + innerH - (s.downloadMbps / niceMax) * innerH,
    }));
    const uPts = history.map((s, i) => ({
      x: PAD_L + i * stepX,
      y: PAD_T + innerH - (s.uploadMbps / niceMax) * innerH,
    }));

    const dLine = buildSmoothPath(dPts);
    const uLine = buildSmoothPath(uPts);
    const baseLineY = (PAD_T + innerH).toFixed(1);
    const dArea =
      dPts.length > 1
        ? `${dLine} L ${dPts[dPts.length - 1].x.toFixed(1)} ${baseLineY} L ${dPts[0].x.toFixed(1)} ${baseLineY} Z`
        : '';
    const uArea =
      uPts.length > 1
        ? `${uLine} L ${uPts[uPts.length - 1].x.toFixed(1)} ${baseLineY} L ${uPts[0].x.toFixed(1)} ${baseLineY} Z`
        : '';

    return {
      maxVal: niceMax,
      downLine: dLine,
      downArea: dArea,
      upLine: uLine,
      upArea: uArea,
      downPts: dPts,
      upPts: uPts,
      yTicks: [niceMax, Math.round(niceMax / 2), 0],
    };
  }, [history]);

  const activeSample = hoverIdx !== null && history[hoverIdx] ? history[hoverIdx] : null;
  const activeDownFmt = activeSample ? formatSpeed(activeSample.downloadMbps, unit) : null;
  const activeUpFmt = activeSample ? formatSpeed(activeSample.uploadMbps, unit) : null;

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (history.length < 2) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * CHART_W;
    const innerW = CHART_W - PAD_L - PAD_R;
    const ratio = Math.max(0, Math.min(1, (relX - PAD_L) / innerW));
    setHoverIdx(Math.round(ratio * (history.length - 1)));
  };

  return (
    <section className="rounded-2xl bg-white dark:bg-[#131A24] border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Live Throughput
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
            {status.gateway} · {status.opticalRxDbm !== '—' ? `Optical ${status.opticalRxDbm}` : status.firmware}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{isPaused ? labels.resumeChart : labels.pauseChart}</span>
          </button>
          <button
            type="button"
            onClick={onRunSpeedTest}
            disabled={isTestingSpeed}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#0F62FE] hover:bg-[#0043CE] disabled:opacity-60 text-xs font-medium text-white whitespace-nowrap transition-colors"
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>{isTestingSpeed ? labels.testingSpeed : labels.runSpeedTest}</span>
          </button>
        </div>
      </div>

      {/* Primary Download / Upload Readouts */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 pb-5 border-b border-slate-100 dark:border-slate-800/80">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <ArrowDown className="w-4 h-4 text-[#0F62FE]" />
            <span>{labels.downloadSpeed}</span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="font-mono tabular-nums text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              {downNow.value}
            </span>
            <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
              {downNow.unitLabel}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {labels.peak} {downPeak.value} {downPeak.unitLabel}
            <span className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
            {labels.sessionTotal} {formatDataVolume(status.totalDownMb)}
          </div>
        </div>

        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <ArrowUp className="w-4 h-4 text-[#0D9488]" />
            <span>{labels.uploadSpeed}</span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="font-mono tabular-nums text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              {upNow.value}
            </span>
            <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
              {upNow.unitLabel}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {labels.peak} {upPeak.value} {upPeak.unitLabel}
            <span className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
            {labels.sessionTotal} {formatDataVolume(status.totalUpMb)}
          </div>
        </div>
      </div>

      {/* Dual-Series Live SVG Area Chart */}
      <div className="mt-4 relative">
        {activeSample && activeDownFmt && activeUpFmt && (
          <div className="absolute top-0 right-2 z-10 pointer-events-none text-right text-xs font-mono tabular-nums bg-white/95 dark:bg-[#131A24]/95 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 shadow-sm">
            <div className="text-slate-500 dark:text-slate-400">{activeSample.label}</div>
            <div className="text-[#0F62FE] font-medium">
              ↓ {activeDownFmt.value} {activeDownFmt.unitLabel}
            </div>
            <div className="text-[#0D9488] font-medium">
              ↑ {activeUpFmt.value} {activeUpFmt.unitLabel}
            </div>
          </div>
        )}

        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          className="w-full h-44 sm:h-52 touch-none select-none overflow-visible"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverIdx(null)}
          role="img"
          aria-label="Live download and upload speed chart"
        >
          <defs>
            <linearGradient id="downGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0F62FE" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#0F62FE" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="upGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0D9488" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#0D9488" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {yTicks.map((tick) => {
            const y = PAD_T + (CHART_H - PAD_T - PAD_B) * (1 - tick / maxVal);
            const fmtTick = formatSpeed(tick, unit);
            return (
              <g key={tick}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={CHART_W - PAD_R}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth="1"
                  strokeDasharray={tick === 0 ? undefined : '4 4'}
                />
                <text
                  x={PAD_L - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono tabular-nums"
                >
                  {unit === 'Mbps' ? tick : fmtTick.value}
                </text>
              </g>
            );
          })}

          {downArea && <path d={downArea} fill="url(#downGrad)" />}
          {upArea && <path d={upArea} fill="url(#upGrad)" />}
          {downLine && (
            <path d={downLine} fill="none" stroke="#0F62FE" strokeWidth="2.4" strokeLinecap="round" />
          )}
          {upLine && (
            <path d={upLine} fill="none" stroke="#0D9488" strokeWidth="2.2" strokeLinecap="round" />
          )}

          {hoverIdx !== null && downPts[hoverIdx] && upPts[hoverIdx] && (
            <g>
              <line
                x1={downPts[hoverIdx].x}
                y1={PAD_T}
                x2={downPts[hoverIdx].x}
                y2={CHART_H - PAD_B}
                className="stroke-slate-300 dark:stroke-slate-600"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle cx={downPts[hoverIdx].x} cy={downPts[hoverIdx].y} r="4.5" fill="#0F62FE" stroke="#fff" strokeWidth="2" />
              <circle cx={upPts[hoverIdx].x} cy={upPts[hoverIdx].y} r="4.5" fill="#0D9488" stroke="#fff" strokeWidth="2" />
            </g>
          )}

          {history.length > 1 && (
            <>
              <text
                x={PAD_L}
                y={CHART_H - 6}
                className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {history[0].label}
              </text>
              <text
                x={CHART_W - PAD_R}
                y={CHART_H - 6}
                textAnchor="end"
                className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {history[history.length - 1].label}
              </text>
            </>
          )}
        </svg>

        {lastTest && (
          <div className="mt-2 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>
              Last probe: {formatSpeed(lastTest.downloadMbps, unit).value} {formatSpeed(lastTest.downloadMbps, unit).unitLabel} down
              <span className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
              {formatSpeed(lastTest.uploadMbps, unit).value} {formatSpeed(lastTest.uploadMbps, unit).unitLabel} up
            </span>
            <span>Latency {lastTest.latencyMs} ms</span>
          </div>
        )}
      </div>
    </section>
  );
}
