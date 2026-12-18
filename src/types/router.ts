export type ConnectionMode = 'demo' | 'bridge' | 'direct';
export type DeviceCategory = 'phone' | 'laptop' | 'tv' | 'console' | 'tablet' | 'iot';
export type DeviceBand = '2.4 GHz' | '5 GHz' | 'LAN';
export type SpeedUnit = 'Mbps' | 'KB/s';
export type AppLanguage = 'en' | 'ur';
export type ThemeMode = 'light' | 'dark' | 'system';
export type TabRoute = 'dashboard' | 'devices' | 'apk' | 'settings';

export interface RouterDevice {
  id: string;
  mac: string;
  ip: string;
  hostname: string;
  nickname?: string;
  category: DeviceCategory;
  band: DeviceBand;
  connected: boolean;
  blocked: boolean;
  downloadMbps: number;
  uploadMbps: number;
  signalDbm: number | null;
  leaseRemaining: string;
  sessionDownMb: number;
  sessionUpMb: number;
  lastSeen: string;
  instancePath?: string; // Real HG8245W5 MAC filter instance path when returned by bridge
}

export interface SpeedSample {
  timestamp: number;
  label: string;
  downloadMbps: number;
  uploadMbps: number;
}

export interface RouterStatus {
  model: string;
  gateway: string;
  firmware: string;
  uptime: string;
  wanIp: string;
  opticalRxDbm: string;
  downloadMbps: number;
  uploadMbps: number;
  peakDownloadMbps: number;
  peakUploadMbps: number;
  totalDownMb: number;
  totalUpMb: number;
  macFilterEnabled: boolean;
  macFilterMode: 'blacklist' | 'whitelist';
  ssid24: string;
  ssid5: string;
  mode: ConnectionMode;
  lastSyncedAt: number;
}

export interface RouterSessionConfig {
  gatewayUrl: string;
  bridgeUrl: string;
  username: string;
  password: string;
  mode: ConnectionMode;
}

export interface AppPreferences {
  language: AppLanguage;
  speedUnit: SpeedUnit;
  pollIntervalMs: number;
  theme: ThemeMode;
  confirmBeforeBlock: boolean;
}

export interface SpeedTestResult {
  downloadMbps: number;
  uploadMbps: number;
  latencyMs: number;
  testedAt: number;
  source: 'bridge' | 'browser-estimate';
}
