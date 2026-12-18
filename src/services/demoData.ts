import type { RouterDevice, RouterStatus, SpeedSample } from '../types/router';

export function createInitialDemoDevices(): RouterDevice[] {
  return [
    {
      id: 'dev-1',
      mac: 'A4:77:33:9E:12:4C',
      ip: '192.168.100.11',
      hostname: 'Galaxy-S24-Ultra',
      nickname: 'My Phone',
      category: 'phone',
      band: '5 GHz',
      connected: true,
      blocked: false,
      downloadMbps: 14.8,
      uploadMbps: 2.3,
      signalDbm: -46,
      leaseRemaining: '23h 14m',
      sessionDownMb: 482.4,
      sessionUpMb: 64.2,
      lastSeen: 'Now',
    },
    {
      id: 'dev-2',
      mac: 'C8:58:C0:41:8A:09',
      ip: '192.168.100.14',
      hostname: 'Samsung-QLED-55',
      nickname: 'Lounge Smart TV',
      category: 'tv',
      band: '5 GHz',
      connected: true,
      blocked: false,
      downloadMbps: 18.6,
      uploadMbps: 0.9,
      signalDbm: -52,
      leaseRemaining: '19h 42m',
      sessionDownMb: 1840.2,
      sessionUpMb: 41.8,
      lastSeen: 'Now',
    },
    {
      id: 'dev-3',
      mac: '3C:22:FB:18:6D:31',
      ip: '192.168.100.18',
      hostname: 'Dell-Latitude-7430',
      nickname: 'Work Laptop',
      category: 'laptop',
      band: '5 GHz',
      connected: true,
      blocked: false,
      downloadMbps: 6.4,
      uploadMbps: 4.1,
      signalDbm: -49,
      leaseRemaining: '21h 05m',
      sessionDownMb: 615.0,
      sessionUpMb: 218.5,
      lastSeen: 'Now',
    },
    {
      id: 'dev-4',
      mac: '74:DA:38:6B:F0:22',
      ip: '192.168.100.23',
      hostname: 'Redmi-Note-13',
      nickname: 'Bedroom Phone',
      category: 'phone',
      band: '2.4 GHz',
      connected: true,
      blocked: false,
      downloadMbps: 4.2,
      uploadMbps: 0.7,
      signalDbm: -61,
      leaseRemaining: '16h 28m',
      sessionDownMb: 294.1,
      sessionUpMb: 38.4,
      lastSeen: 'Now',
    },
    {
      id: 'dev-5',
      mac: 'E0:D5:5E:8C:11:77',
      ip: '192.168.100.27',
      hostname: 'PS5-LivingRoom',
      nickname: 'PlayStation 5',
      category: 'console',
      band: 'LAN',
      connected: true,
      blocked: false,
      downloadMbps: 2.1,
      uploadMbps: 1.2,
      signalDbm: null,
      leaseRemaining: '22h 50m',
      sessionDownMb: 920.6,
      sessionUpMb: 112.9,
      lastSeen: 'Now',
    },
    {
      id: 'dev-6',
      mac: 'B8:27:EB:44:90:A1',
      ip: '192.168.100.31',
      hostname: 'iPad-Air-M2',
      nickname: 'Kids Tablet',
      category: 'tablet',
      band: '2.4 GHz',
      connected: true,
      blocked: false,
      downloadMbps: 5.5,
      uploadMbps: 0.5,
      signalDbm: -58,
      leaseRemaining: '11h 12m',
      sessionDownMb: 342.7,
      sessionUpMb: 19.3,
      lastSeen: 'Now',
    },
    {
      id: 'dev-7',
      mac: '50:8A:06:33:C7:54',
      ip: '192.168.100.35',
      hostname: 'Tapo-Cam-Gate',
      nickname: 'Front Gate Camera',
      category: 'iot',
      band: '2.4 GHz',
      connected: true,
      blocked: false,
      downloadMbps: 0.3,
      uploadMbps: 2.6,
      signalDbm: -67,
      leaseRemaining: '23h 58m',
      sessionDownMb: 28.4,
      sessionUpMb: 512.0,
      lastSeen: 'Now',
    },
    {
      id: 'dev-8',
      mac: '92:4F:1A:7D:2B:68',
      ip: '192.168.100.42',
      hostname: 'Unknown-Android',
      category: 'phone',
      band: '2.4 GHz',
      connected: false,
      blocked: true,
      downloadMbps: 0,
      uploadMbps: 0,
      signalDbm: null,
      leaseRemaining: 'Expired',
      sessionDownMb: 145.2,
      sessionUpMb: 14.0,
      lastSeen: '2h ago',
    },
  ];
}

export function createInitialSpeedHistory(): SpeedSample[] {
  const now = Date.now();
  const samples: SpeedSample[] = [];
  for (let i = 23; i >= 0; i--) {
    const ts = now - i * 2000;
    const wave = Math.sin(i * 0.45) * 6 + Math.cos(i * 0.25) * 4;
    const down = Math.max(12, Math.round((46 + wave) * 10) / 10);
    const up = Math.max(3, Math.round((11.5 + Math.sin(i * 0.35) * 2.8) * 10) / 10);
    samples.push({
      timestamp: ts,
      label: formatClock(ts),
      downloadMbps: down,
      uploadMbps: up,
    });
  }
  return samples;
}

export function createInitialDemoStatus(gateway: string): RouterStatus {
  return {
    model: 'Huawei EchoLife HG8245W5',
    gateway: gateway.replace(/\/+$/, ''),
    firmware: 'V5R019C20S105',
    uptime: '6d 14h 22m',
    wanIp: '100.84.212.19',
    opticalRxDbm: '-18.4 dBm',
    downloadMbps: 51.9,
    uploadMbps: 12.3,
    peakDownloadMbps: 68.4,
    peakUploadMbps: 19.2,
    totalDownMb: 4668.6,
    totalUpMb: 1031.1,
    macFilterEnabled: true,
    macFilterMode: 'blacklist',
    ssid24: 'Home_Fiber_2.4G',
    ssid5: 'Home_Fiber_5G',
    mode: 'demo',
    lastSyncedAt: Date.now(),
  };
}

export function formatClock(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function stepDemoTelemetry(
  devices: RouterDevice[],
  prevStatus: RouterStatus,
  nicknames: Record<string, string>,
  intervalSec: number
): { devices: RouterDevice[]; status: RouterStatus; sample: SpeedSample } {
  const updatedDevices = devices.map((d) => {
    const nickname = nicknames[d.mac.toUpperCase()] ?? d.nickname;
    if (d.blocked || !d.connected) {
      return {
        ...d,
        nickname,
        downloadMbps: 0,
        uploadMbps: 0,
      };
    }

    const downBase =
      d.category === 'tv'
        ? 18
        : d.category === 'phone'
          ? 8
          : d.category === 'laptop'
            ? 6.5
            : d.category === 'console'
              ? 4
              : d.category === 'tablet'
                ? 5
                : 0.4;
    const upBase =
      d.category === 'iot'
        ? 2.6
        : d.category === 'laptop'
          ? 3.8
          : d.category === 'phone'
            ? 1.5
            : d.category === 'console'
              ? 1.3
              : 0.6;

    const jitterDown = (Math.random() - 0.46) * downBase * 0.7;
    const jitterUp = (Math.random() - 0.46) * upBase * 0.7;
    const nextDown = Math.max(0.1, Math.round((downBase + jitterDown) * 10) / 10);
    const nextUp = Math.max(0.1, Math.round((upBase + jitterUp) * 10) / 10);

    const addedDownMb = (nextDown * intervalSec) / 8;
    const addedUpMb = (nextUp * intervalSec) / 8;

    return {
      ...d,
      nickname,
      downloadMbps: nextDown,
      uploadMbps: nextUp,
      sessionDownMb: Math.round((d.sessionDownMb + addedDownMb) * 10) / 10,
      sessionUpMb: Math.round((d.sessionUpMb + addedUpMb) * 10) / 10,
      lastSeen: 'Now',
    };
  });

  const totalDownMbps = Math.round(updatedDevices.reduce((sum, d) => sum + d.downloadMbps, 0) * 10) / 10;
  const totalUpMbps = Math.round(updatedDevices.reduce((sum, d) => sum + d.uploadMbps, 0) * 10) / 10;
  const now = Date.now();

  const status: RouterStatus = {
    ...prevStatus,
    downloadMbps: totalDownMbps,
    uploadMbps: totalUpMbps,
    peakDownloadMbps: Math.max(prevStatus.peakDownloadMbps, totalDownMbps),
    peakUploadMbps: Math.max(prevStatus.peakUploadMbps, totalUpMbps),
    totalDownMb: Math.round((prevStatus.totalDownMb + (totalDownMbps * intervalSec) / 8) * 10) / 10,
    totalUpMb: Math.round((prevStatus.totalUpMb + (totalUpMbps * intervalSec) / 8) * 10) / 10,
    lastSyncedAt: now,
  };

  return {
    devices: updatedDevices,
    status,
    sample: {
      timestamp: now,
      label: formatClock(now),
      downloadMbps: totalDownMbps,
      uploadMbps: totalUpMbps,
    },
  };
}
