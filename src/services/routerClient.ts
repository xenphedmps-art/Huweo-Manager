import type {
  RouterDevice,
  RouterSessionConfig,
  RouterStatus,
  SpeedTestResult,
} from '../types/router';

export interface RouterSnapshot {
  status: RouterStatus;
  devices: RouterDevice[];
}

function normalizeUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

async function fetchJsonWithTimeout<T>(
  url: string,
  options: RequestInit = {},
  timeoutMs = 7000
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(text || `Router request failed (${res.status})`);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Connection timed out. Make sure you are on the same WiFi as 192.168.100.1.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export function isValidMac(mac: string): boolean {
  return /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/.test(mac.trim());
}

export function normalizeMac(mac: string): string {
  return mac.trim().replace(/-/g, ':').toUpperCase();
}

export async function loginToRouter(config: RouterSessionConfig): Promise<void> {
  if (config.mode === 'demo') return;

  const targetBase =
    config.mode === 'bridge' ? normalizeUrl(config.bridgeUrl) : normalizeUrl(config.gatewayUrl);

  if (config.mode === 'bridge') {
    await fetchJsonWithTimeout<{ ok: boolean }>(`${targetBase}/api/router/login`, {
      method: 'POST',
      body: JSON.stringify({
        gatewayUrl: normalizeUrl(config.gatewayUrl),
        username: config.username.trim(),
        password: config.password,
      }),
    });
    return;
  }

  // Direct LAN HTTP login flow for compiled Android APK (CapacitorHttp / cleartext allowed)
  const tokenRes = await fetch(`${targetBase}/asp/GetRandCount.asp`, {
    method: 'GET',
    credentials: 'include',
  });
  if (!tokenRes.ok) {
    throw new Error('Could not reach http://192.168.100.1/asp/GetRandCount.asp.');
  }
  const rawToken = (await tokenRes.text()).replace(/^\uFEFF/, '').trim();
  const body = new URLSearchParams({
    UserName: config.username.trim(),
    PassWord: btoa(config.password),
    Language: 'english',
    'x.X_HW_Token': rawToken,
  });

  const loginRes = await fetch(`${targetBase}/login.cgi`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  if (!loginRes.ok) {
    throw new Error(`Router login rejected (${loginRes.status}). Check username and password.`);
  }
}

export async function fetchRouterSnapshot(
  config: RouterSessionConfig,
  nicknames: Record<string, string>
): Promise<RouterSnapshot> {
  if (config.mode === 'bridge') {
    const base = normalizeUrl(config.bridgeUrl);
    const data = await fetchJsonWithTimeout<RouterSnapshot>(`${base}/api/router/status`);
    return {
      status: {
        ...data.status,
        mode: 'bridge',
        lastSyncedAt: Date.now(),
      },
      devices: data.devices.map((d) => ({
        ...d,
        nickname: nicknames[d.mac.toUpperCase()] ?? d.nickname,
      })),
    };
  }

  if (config.mode === 'direct') {
    const base = normalizeUrl(config.gatewayUrl);
    const res = await fetch(`${base}/html/bbsp/common/GetLanUserDevInfo.asp`, {
      credentials: 'include',
    });
    if (!res.ok) {
      throw new Error('Failed to fetch device table from router. Session may have expired.');
    }
    const scriptText = await res.text();
    const devices = parseHuaweiLanUsers(scriptText, nicknames);
    return {
      status: {
        model: 'Huawei EchoLife HG8245W5',
        gateway: base,
        firmware: 'Live LAN Session',
        uptime: 'Active',
        wanIp: 'Router WAN',
        opticalRxDbm: '—',
        downloadMbps: devices.reduce((a, b) => a + b.downloadMbps, 0),
        uploadMbps: devices.reduce((a, b) => a + b.uploadMbps, 0),
        peakDownloadMbps: devices.reduce((a, b) => a + b.downloadMbps, 0),
        peakUploadMbps: devices.reduce((a, b) => a + b.uploadMbps, 0),
        totalDownMb: 0,
        totalUpMb: 0,
        macFilterEnabled: true,
        macFilterMode: 'blacklist',
        ssid24: '2.4 GHz WiFi',
        ssid5: '5 GHz WiFi',
        mode: 'direct',
        lastSyncedAt: Date.now(),
      },
      devices,
    };
  }

  throw new Error('Demo mode is handled locally.');
}

export async function setDeviceBlockedOnRouter(
  config: RouterSessionConfig,
  mac: string,
  blocked: boolean,
  instancePath?: string
): Promise<{ instancePath?: string }> {
  const cleanMac = normalizeMac(mac);

  if (config.mode === 'bridge') {
    const base = normalizeUrl(config.bridgeUrl);
    return fetchJsonWithTimeout<{ instancePath?: string }>(
      `${base}/api/router/mac-filter`,
      {
        method: 'POST',
        body: JSON.stringify({
          mac: cleanMac,
          blocked,
          instancePath,
        }),
      }
    );
  }

  if (config.mode === 'direct') {
    const base = normalizeUrl(config.gatewayUrl);
    const pageRes = await fetch(`${base}/html/bbsp/wlanmacfilter/wlanmacfilter.asp`, {
      credentials: 'include',
    });
    const html = await pageRes.text();
    const tokenMatch = html.match(/id="onttoken"\s+value="([^"]+)"/i) || html.match(/name="onttoken"\s+value="([^"]+)"/i);
    const token = tokenMatch ? tokenMatch[1] : '';
    if (!token) {
      throw new Error('Unable to read router security token (onttoken).');
    }

    if (blocked) {
      const form = new URLSearchParams({
        'x.SourceMACAddress': cleanMac,
        'x.SSIDName': 'ALL',
        'x.X_HW_Token': token,
      });
      await fetch(
        `${base}/html/bbsp/wlanmacfilter/add.cgi?x=InternetGatewayDevice.X_HW_Security.WLANMacFilter&RequestFile=html/bbsp/wlanmacfilter/wlanmacfilter.asp`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
        }
      );
      return {};
    }

    if (instancePath) {
      const form = new URLSearchParams({
        [instancePath]: '',
        'x.X_HW_Token': token,
      });
      await fetch(
        `${base}/html/bbsp/wlanmacfilter/del.cgi?RequestFile=html/bbsp/wlanmacfilter/wlanmacfilter.asp`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
        }
      );
    }
    return {};
  }

  return {};
}

export async function runQuickSpeedProbe(
  config: RouterSessionConfig,
  currentDown: number,
  currentUp: number
): Promise<SpeedTestResult> {
  if (config.mode === 'bridge') {
    const start = performance.now();
    const res = await fetch(`${normalizeUrl(config.bridgeUrl)}/api/router/speedtest`, {
      method: 'GET',
      cache: 'no-store',
    });
    const latencyMs = Math.round(performance.now() - start);
    if (res.ok) {
      const data = (await res.json()) as Partial<SpeedTestResult>;
      return {
        downloadMbps: data.downloadMbps ?? currentDown,
        uploadMbps: data.uploadMbps ?? currentUp,
        latencyMs: data.latencyMs ?? latencyMs,
        testedAt: Date.now(),
        source: 'bridge',
      };
    }
  }

  // Real browser latency probe against same-origin icon asset (no fake static number)
  const start = performance.now();
  await fetch(`/pwa-512x512.png?probe=${Date.now()}`, { cache: 'no-store' });
  const elapsedMs = Math.max(4, Math.round(performance.now() - start));

  return {
    downloadMbps: Math.round(currentDown * 10) / 10,
    uploadMbps: Math.round(currentUp * 10) / 10,
    latencyMs: elapsedMs,
    testedAt: Date.now(),
    source: 'browser-estimate',
  };
}

function parseHuaweiLanUsers(
  rawText: string,
  nicknames: Record<string, string>
): RouterDevice[] {
  const devices: RouterDevice[] = [];
  const regex = /new USERDevice\(([^)]+)\)/g;
  let match: RegExpExecArray | null;
  let idx = 1;

  while ((match = regex.exec(rawText)) !== null) {
    const parts = match[1]
      .split(',')
      .map((s) => s.trim().replace(/^"|"$/g, '').replace(/^'|'$/g, ''));
    const ip = parts[1] || `192.168.100.${10 + idx}`;
    const mac = normalizeMac(parts[2] || '00:00:00:00:00:00');
    const port = parts[3] || 'SSID1';
    const online = (parts[4] || '').toLowerCase() === 'online';
    const hostname = parts[7] || `Device-${idx}`;
    const band = port.toUpperCase().includes('SSID5')
      ? '5 GHz'
      : port.toUpperCase().includes('LAN')
        ? 'LAN'
        : '2.4 GHz';

    devices.push({
      id: `hw-${mac}-${idx}`,
      mac,
      ip,
      hostname,
      nickname: nicknames[mac],
      category: guessCategory(hostname),
      band,
      connected: online,
      blocked: false,
      downloadMbps: 0,
      uploadMbps: 0,
      signalDbm: band === 'LAN' ? null : -55,
      leaseRemaining: 'Active',
      sessionDownMb: 0,
      sessionUpMb: 0,
      lastSeen: online ? 'Now' : 'Offline',
    });
    idx += 1;
  }
  return devices;
}

function guessCategory(name: string): RouterDevice['category'] {
  const n = name.toLowerCase();
  if (n.includes('tv') || n.includes('roku') || n.includes('bravia') || n.includes('qled')) return 'tv';
  if (n.includes('ps4') || n.includes('ps5') || n.includes('xbox') || n.includes('nintendo')) return 'console';
  if (n.includes('ipad') || n.includes('tab')) return 'tablet';
  if (n.includes('pc') || n.includes('desktop') || n.includes('laptop') || n.includes('macbook') || n.includes('dell') || n.includes('hp')) return 'laptop';
  if (n.includes('cam') || n.includes('esp') || n.includes('tapo') || n.includes('tuya') || n.includes('printer')) return 'iot';
  return 'phone';
}
