import type { SpeedUnit } from '../types/router';

export function formatSpeed(mbps: number, unit: SpeedUnit): { value: string; unitLabel: string } {
  if (unit === 'KB/s') {
    const kbps = mbps * 125;
    if (kbps >= 1024) {
      return { value: (kbps / 1024).toFixed(2), unitLabel: 'MB/s' };
    }
    return { value: Math.round(kbps).toString(), unitLabel: 'KB/s' };
  }
  return { value: mbps.toFixed(1), unitLabel: 'Mbps' };
}

export function formatDataVolume(mb: number): string {
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`;
  }
  return `${mb.toFixed(1)} MB`;
}

export function formatSignalLabel(dbm: number | null): string {
  if (dbm === null) return 'Wired LAN';
  if (dbm >= -52) return `${dbm} dBm · Strong`;
  if (dbm >= -67) return `${dbm} dBm · Good`;
  return `${dbm} dBm · Fair`;
}
