import JSZip from 'jszip';

export function buildLocalBridgeScript(): string {
  return `/**
 * NetGuard HG — Local Router Bridge for Huawei HG8245W5 (http://192.168.100.1/)
 *
 * Run on any laptop/PC on your WiFi OR inside Termux on Android:
 *   node local-bridge.mjs
 *
 * Zero external npm packages required (uses built-in Node 18+ fetch & http).
 */
import http from 'node:http';

const PORT = Number(process.env.PORT || 3001);
let routerUrl = process.env.ROUTER_URL || 'http://192.168.100.1';
let sessionCookie = '';
let prevTraffic = null;

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res, status, data) {
  setCors(res);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function extractToken(html) {
  const m =
    html.match(/id="onttoken"[^>]*value="([^"]+)"/i) ||
    html.match(/name="onttoken"[^>]*value="([^"]+)"/i) ||
    html.match(/name="hwonttoken"[^>]*value="([^"]+)"/i);
  return m ? m[1] : '';
}

function normalizeMac(mac) {
  return String(mac || '').trim().replace(/-/g, ':').toUpperCase();
}

function guessCategory(name = '') {
  const n = name.toLowerCase();
  if (/tv|roku|qled|bravia|firestick/.test(n)) return 'tv';
  if (/ps4|ps5|xbox|switch/.test(n)) return 'console';
  if (/ipad|tab/.test(n)) return 'tablet';
  if (/macbook|laptop|desktop|dell|hp|lenovo|pc/.test(n)) return 'laptop';
  if (/cam|tapo|tuya|esp|printer/.test(n)) return 'iot';
  return 'phone';
}

function mergeCookies(existing, setCookieHeaders) {
  const jar = new Map();
  for (const part of existing.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) jar.set(trimmed.slice(0, eq), trimmed.slice(eq + 1));
  }
  for (const hdr of setCookieHeaders) {
    const pair = hdr.split(';')[0];
    const eq = pair.indexOf('=');
    if (eq > 0) jar.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
  }
  return Array.from(jar.entries()).map(([k, v]) => \`\${k}=\${v}\`).join('; ');
}

async function routerFetch(path, options = {}) {
  const headers = {
    ...(options.headers || {}),
    ...(sessionCookie ? { Cookie: sessionCookie } : {}),
  };
  const res = await fetch(\`\${routerUrl}\${path}\`, { ...options, headers, redirect: 'manual' });
  const sc = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  if (sc.length) sessionCookie = mergeCookies(sessionCookie, sc);
  return res;
}

async function handleLogin(body) {
  if (body.gatewayUrl) routerUrl = String(body.gatewayUrl).replace(/\\/+$/, '');
  sessionCookie = 'Cookie=body:Language:english:id=-1';

  const randRes = await routerFetch('/asp/GetRandCount.asp');
  const rawToken = (await randRes.text()).replace(/^\\uFEFF/, '').trim();
  if (!rawToken) throw new Error('Router did not return login token from /asp/GetRandCount.asp');

  const form = new URLSearchParams({
    UserName: body.username || 'root',
    PassWord: Buffer.from(body.password || '', 'utf8').toString('base64'),
    Language: 'english',
    'x.X_HW_Token': rawToken,
  });

  const loginRes = await routerFetch('/login.cgi', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Referer: \`\${routerUrl}/\`,
    },
    body: form.toString(),
  });

  if (loginRes.status >= 400) {
    throw new Error(\`Login rejected by router (\${loginRes.status})\`);
  }
  return { ok: true, routerUrl };
}

function parseBlockedMacs(html) {
  const map = new Map();
  const re = /new\\s+stMacFilter\\(([^)]+)\\)/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const parts = m[1].split(',').map((s) => s.trim().replace(/^["']|["']$/g, ''));
    const instancePath = parts[0] || '';
    const mac = normalizeMac(parts[2] || parts[1] || '');
    if (mac && mac.includes(':')) map.set(mac, instancePath);
  }
  return map;
}

function parseDevices(raw, blockedMap) {
  const list = [];
  const re = /new\\s+USERDevice\\(([^)]+)\\)/g;
  let m;
  let i = 1;
  while ((m = re.exec(raw)) !== null) {
    const parts = m[1].split(',').map((s) => s.trim().replace(/^["']|["']$/g, ''));
    const ip = parts[1] || '';
    const mac = normalizeMac(parts[2] || '');
    const port = parts[3] || 'SSID1';
    const online = (parts[4] || '').toLowerCase() === 'online';
    const hostname = parts[7] || \`Device-\${i}\`;
    const band = port.toUpperCase().includes('SSID5')
      ? '5 GHz'
      : port.toUpperCase().includes('LAN')
        ? 'LAN'
        : '2.4 GHz';
    list.push({
      id: \`dev-\${mac || i}\`,
      mac,
      ip,
      hostname,
      category: guessCategory(hostname),
      band,
      connected: online,
      blocked: blockedMap.has(mac),
      instancePath: blockedMap.get(mac),
      downloadMbps: 0,
      uploadMbps: 0,
      signalDbm: band === 'LAN' ? null : -56,
      leaseRemaining: online ? 'Active' : 'Expired',
      sessionDownMb: 0,
      sessionUpMb: 0,
      lastSeen: online ? 'Now' : 'Offline',
    });
    i++;
  }
  // Include manually blocked MACs not currently in LAN table
  for (const [mac, instancePath] of blockedMap.entries()) {
    if (!list.some((d) => d.mac === mac)) {
      list.push({
        id: \`blk-\${mac}\`,
        mac,
        ip: '—',
        hostname: 'Blocked Device',
        category: 'phone',
        band: '2.4 GHz',
        connected: false,
        blocked: true,
        instancePath,
        downloadMbps: 0,
        uploadMbps: 0,
        signalDbm: null,
        leaseRemaining: 'Blocked',
        sessionDownMb: 0,
        sessionUpMb: 0,
        lastSeen: 'Blocked',
      });
    }
  }
  return list;
}

function estimateWanSpeed(html) {
  const rxMatch = html.match(/BytesReceived["']?\\s*[:=,]\\s*["']?(\\d+)/i);
  const txMatch = html.match(/BytesSent["']?\\s*[:=,]\\s*["']?(\\d+)/i);
  const now = Date.now();
  if (!rxMatch || !txMatch) return { downloadMbps: 0, uploadMbps: 0 };
  const rx = Number(rxMatch[1]);
  const tx = Number(txMatch[1]);
  let downloadMbps = 0;
  let uploadMbps = 0;
  if (prevTraffic && now > prevTraffic.time) {
    const dt = (now - prevTraffic.time) / 1000;
    downloadMbps = Math.max(0, Math.round((((rx - prevTraffic.rx) * 8) / dt / 1e6) * 10) / 10);
    uploadMbps = Math.max(0, Math.round((((tx - prevTraffic.tx) * 8) / dt / 1e6) * 10) / 10);
  }
  prevTraffic = { rx, tx, time: now };
  return { downloadMbps, uploadMbps };
}

async function handleStatus() {
  const [devRes, macRes, wanRes] = await Promise.all([
    routerFetch('/html/bbsp/common/GetLanUserDevInfo.asp'),
    routerFetch('/html/bbsp/wlanmacfilter/wlanmacfilter.asp'),
    routerFetch('/html/bbsp/waninfo/waninfo.asp').catch(() => null),
  ]);
  const devText = await devRes.text();
  const macText = await macRes.text();
  const wanText = wanRes ? await wanRes.text() : '';
  const blockedMap = parseBlockedMacs(macText);
  const devices = parseDevices(devText, blockedMap);
  const speeds = estimateWanSpeed(wanText);

  return {
    status: {
      model: 'Huawei EchoLife HG8245W5',
      gateway: routerUrl,
      firmware: 'Live Router Session',
      uptime: 'Online',
      wanIp: 'Router WAN',
      opticalRxDbm: '—',
      downloadMbps: speeds.downloadMbps,
      uploadMbps: speeds.uploadMbps,
      peakDownloadMbps: speeds.downloadMbps,
      peakUploadMbps: speeds.uploadMbps,
      totalDownMb: 0,
      totalUpMb: 0,
      macFilterEnabled: true,
      macFilterMode: 'blacklist',
      ssid24: '2.4 GHz WiFi',
      ssid5: '5 GHz WiFi',
      mode: 'bridge',
      lastSyncedAt: Date.now(),
    },
    devices,
  };
}

async function handleMacFilter(body) {
  const mac = normalizeMac(body.mac);
  const macPage = await routerFetch('/html/bbsp/wlanmacfilter/wlanmacfilter.asp');
  const html = await macPage.text();
  const token = extractToken(html);
  if (!token) throw new Error('Could not find onttoken on wlanmacfilter.asp');

  if (body.blocked) {
    const form = new URLSearchParams({
      'x.SourceMACAddress': mac,
      'x.SSIDName': 'ALL',
      'x.X_HW_Token': token,
    });
    await routerFetch(
      '/html/bbsp/wlanmacfilter/add.cgi?x=InternetGatewayDevice.X_HW_Security.WLANMacFilter&RequestFile=html/bbsp/wlanmacfilter/wlanmacfilter.asp',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      }
    );
    return { ok: true, mac, blocked: true };
  }

  const blockedMap = parseBlockedMacs(html);
  const inst = body.instancePath || blockedMap.get(mac);
  if (!inst) throw new Error(\`MAC \${mac} was not found in router blacklist\`);
  const form = new URLSearchParams({
    [inst]: '',
    'x.X_HW_Token': token,
  });
  await routerFetch(
    '/html/bbsp/wlanmacfilter/del.cgi?RequestFile=html/bbsp/wlanmacfilter/wlanmacfilter.asp',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    }
  );
  return { ok: true, mac, blocked: false };
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => (data += chunk));
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (e) {
        reject(e);
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    setCors(res);
    res.writeHead(204);
    res.end();
    return;
  }
  try {
    if (req.url === '/api/router/login' && req.method === 'POST') {
      const body = await readJson(req);
      return sendJson(res, 200, await handleLogin(body));
    }
    if (req.url === '/api/router/status' && req.method === 'GET') {
      return sendJson(res, 200, await handleStatus());
    }
    if (req.url === '/api/router/mac-filter' && req.method === 'POST') {
      const body = await readJson(req);
      return sendJson(res, 200, await handleMacFilter(body));
    }
    if (req.url === '/api/router/speedtest' && req.method === 'GET') {
      const t0 = Date.now();
      const s = await handleStatus();
      return sendJson(res, 200, {
        downloadMbps: s.status.downloadMbps,
        uploadMbps: s.status.uploadMbps,
        latencyMs: Date.now() - t0,
      });
    }
    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(\`NetGuard HG bridge listening on http://127.0.0.1:\${PORT} -> \${routerUrl}\`);
});
`;
}

export async function generateAndroidApkProjectZip(): Promise<Blob> {
  const zip = new JSZip();

  zip.file(
    'package.json',
    JSON.stringify(
      {
        name: 'netguard-hg8245w5-android',
        version: '1.0.0',
        private: true,
        scripts: {
          build: 'echo "www/ is already ready for Capacitor"',
          'cap:init': 'npx cap add android',
          'cap:sync': 'npx cap sync android',
          'bridge': 'node local-bridge.mjs',
        },
        dependencies: {
          '@capacitor/core': '^7.0.0',
          '@capacitor/android': '^7.0.0',
        },
        devDependencies: {
          '@capacitor/cli': '^7.0.0',
        },
      },
      null,
      2
    )
  );

  zip.file(
    'capacitor.config.json',
    JSON.stringify(
      {
        appId: 'com.netguard.hg8245w5',
        appName: 'NetGuard HG',
        webDir: 'www',
        server: {
          androidScheme: 'http',
          cleartext: true,
        },
        plugins: {
          CapacitorHttp: {
            enabled: true,
          },
        },
      },
      null,
      2
    )
  );

  zip.file(
    'android-patch/network_security_config.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <!-- Allow cleartext HTTP to local Huawei HG8245W5 router gateway -->
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="true">192.168.100.1</domain>
    <domain includeSubdomains="true">127.0.0.1</domain>
    <domain includeSubdomains="true">localhost</domain>
  </domain-config>
</network-security-config>
`
  );

  zip.file(
    '.github/workflows/build-apk.yml',
    `name: Build Android APK

on:
  workflow_dispatch:
  push:
    branches: [ main, master ]

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up Node 20
        uses: actions/setup-node@v4
        with:
          node-version: 20

      - name: Set up Java 21
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 21

      - name: Install dependencies & generate Android project
        run: |
          npm install
          npx cap add android
          mkdir -p android/app/src/main/res/xml
          cp android-patch/network_security_config.xml android/app/src/main/res/xml/network_security_config.xml
          sed -i 's|<application|<application android:usesCleartextTraffic="true" android:networkSecurityConfig="@xml/network_security_config"|' android/app/src/main/AndroidManifest.xml
          npx cap sync android

      - name: Compile debug APK
        working-directory: android
        run: |
          chmod +x gradlew
          ./gradlew assembleDebug

      - name: Upload APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: NetGuard-HG8245W5-APK
          path: android/app/build/outputs/apk/debug/app-debug.apk
`
  );

  zip.file('local-bridge.mjs', buildLocalBridgeScript());

  zip.file(
    'www/index.html',
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>NetGuard HG — Huawei HG8245W5</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; background: #f4f6f9; color: #0f172a; padding: 16px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; margin-bottom: 12px; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .muted { font-size: 13px; color: #64748b; margin: 0 0 12px; }
    label { display: block; font-size: 12px; font-weight: 600; color: #475569; margin: 10px 0 4px; }
    input { width: 100%; padding: 12px; border: 1px solid #cbd5e1; border-radius: 10px; font-size: 15px; }
    button { width: 100%; min-height: 46px; border: 0; border-radius: 12px; background: #0f62fe; color: #fff; font-weight: 600; font-size: 15px; margin-top: 14px; }
    button.danger { background: #dc2626; width: auto; padding: 0 14px; min-height: 40px; margin-top: 0; font-size: 13px; }
    button.ok { background: #0d9488; width: auto; padding: 0 14px; min-height: 40px; margin-top: 0; font-size: 13px; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 12px 0; border-bottom: 1px solid #f1f5f9; }
    .speeds { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .speed-val { font-size: 26px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .mono { font-family: ui-monospace, monospace; font-size: 12px; color: #475569; }
    #error { color: #dc2626; font-size: 13px; margin-top: 8px; }
  </style>
</head>
<body>
  <div id="loginView" class="card">
    <h1>NetGuard HG</h1>
    <p class="muted">Huawei HG8245W5 direct WiFi controller (192.168.100.1)</p>
    <label>Router URL</label>
    <input id="routerUrl" value="http://192.168.100.1" />
    <label>Username</label>
    <input id="username" value="root" />
    <label>Password</label>
    <input id="password" type="password" placeholder="Router admin password" />
    <button onclick="loginRouter()">Login to Router</button>
    <div id="error"></div>
  </div>

  <div id="dashView" style="display:none;">
    <div class="speeds">
      <div class="card">
        <div class="muted" style="margin-bottom:4px;">Download</div>
        <div id="downSpeed" class="speed-val" style="color:#0f62fe;">0.0</div>
        <div class="mono">Mbps</div>
      </div>
      <div class="card">
        <div class="muted" style="margin-bottom:4px;">Upload</div>
        <div id="upSpeed" class="speed-val" style="color:#0d9488;">0.0</div>
        <div class="mono">Mbps</div>
      </div>
    </div>
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <h1 style="font-size:17px;">Connected Devices</h1>
        <button onclick="refreshAll()" style="width:auto;min-height:36px;padding:0 12px;margin:0;font-size:13px;">Refresh</button>
      </div>
      <div id="deviceList" style="margin-top:8px;"></div>
    </div>
  </div>

  <script>
    let base = 'http://192.168.100.1';
    let prevBytes = null;

    async function http(url, opts = {}) {
      const cap = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp;
      if (cap) {
        const res = await cap.request({ url, method: opts.method || 'GET', headers: opts.headers || {}, data: opts.body });
        return typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
      }
      const r = await fetch(url, { ...opts, credentials: 'include' });
      return await r.text();
    }

    async function loginRouter() {
      const errEl = document.getElementById('error');
      errEl.textContent = '';
      try {
        base = document.getElementById('routerUrl').value.trim().replace(/\\/+$/, '');
        const user = document.getElementById('username').value.trim();
        const pass = document.getElementById('password').value;
        const token = (await http(base + '/asp/GetRandCount.asp')).replace(/^\\uFEFF/, '').trim();
        const form = new URLSearchParams({ UserName: user, PassWord: btoa(pass), Language: 'english', 'x.X_HW_Token': token });
        await http(base + '/login.cgi', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
        });
        document.getElementById('loginView').style.display = 'none';
        document.getElementById('dashView').style.display = 'block';
        refreshAll();
        setInterval(refreshAll, 3000);
      } catch (e) {
        errEl.textContent = e.message || String(e);
      }
    }

    function parseBlocked(html) {
      const map = new Map();
      const re = /new\\s+stMacFilter\\(([^)]+)\\)/g;
      let m;
      while ((m = re.exec(html)) !== null) {
        const p = m[1].split(',').map((s) => s.trim().replace(/^["']|["']$/g, ''));
        const mac = (p[2] || p[1] || '').replace(/-/g, ':').toUpperCase();
        if (mac.includes(':')) map.set(mac, p[0]);
      }
      return map;
    }

    async function toggleBlock(mac, shouldBlock, inst) {
      const html = await http(base + '/html/bbsp/wlanmacfilter/wlanmacfilter.asp');
      const tm = html.match(/id="onttoken"[^>]*value="([^"]+)"/i) || html.match(/name="onttoken"[^>]*value="([^"]+)"/i);
      const token = tm ? tm[1] : '';
      if (shouldBlock) {
        const form = new URLSearchParams({ 'x.SourceMACAddress': mac, 'x.SSIDName': 'ALL', 'x.X_HW_Token': token });
        await http(base + '/html/bbsp/wlanmacfilter/add.cgi?x=InternetGatewayDevice.X_HW_Security.WLANMacFilter&RequestFile=html/bbsp/wlanmacfilter/wlanmacfilter.asp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
        });
      } else if (inst) {
        const form = new URLSearchParams({ [inst]: '', 'x.X_HW_Token': token });
        await http(base + '/html/bbsp/wlanmacfilter/del.cgi?RequestFile=html/bbsp/wlanmacfilter/wlanmacfilter.asp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
        });
      }
      refreshAll();
    }

    async function refreshAll() {
      const [devRaw, macRaw, wanRaw] = await Promise.all([
        http(base + '/html/bbsp/common/GetLanUserDevInfo.asp'),
        http(base + '/html/bbsp/wlanmacfilter/wlanmacfilter.asp'),
        http(base + '/html/bbsp/waninfo/waninfo.asp').catch(() => ''),
      ]);
      const rxM = wanRaw.match(/BytesReceived["']?\\s*[:=,]\\s*["']?(\\d+)/i);
      const txM = wanRaw.match(/BytesSent["']?\\s*[:=,]\\s*["']?(\\d+)/i);
      if (rxM && txM) {
        const now = Date.now(), rx = Number(rxM[1]), tx = Number(txM[1]);
        if (prevBytes && now > prevBytes.t) {
          const dt = (now - prevBytes.t) / 1000;
          document.getElementById('downSpeed').textContent = Math.max(0, ((rx - prevBytes.rx) * 8) / dt / 1e6).toFixed(1);
          document.getElementById('upSpeed').textContent = Math.max(0, ((tx - prevBytes.tx) * 8) / dt / 1e6).toFixed(1);
        }
        prevBytes = { rx, tx, t: now };
      }
      const blocked = parseBlocked(macRaw);
      const listEl = document.getElementById('deviceList');
      const re = /new\\s+USERDevice\\(([^)]+)\\)/g;
      let m, html = '';
      while ((m = re.exec(devRaw)) !== null) {
        const p = m[1].split(',').map((s) => s.trim().replace(/^["']|["']$/g, ''));
        const ip = p[1] || '', mac = (p[2] || '').replace(/-/g, ':').toUpperCase(), name = p[7] || 'WiFi Device';
        const isBlk = blocked.has(mac), inst = blocked.get(mac) || '';
        html += '<div class="row"><div><div style="font-weight:600;font-size:14px;">' + name + '</div><div class="mono">' + ip + ' · ' + mac + '</div></div>' +
          '<button class="' + (isBlk ? 'ok' : 'danger') + '" onclick="toggleBlock(\\'' + mac + '\\',' + (!isBlk) + ',\\'' + inst + '\\')">' + (isBlk ? 'Unblock' : 'Block') + '</button></div>';
      }
      listEl.innerHTML = html || '<p class="muted">No devices found. Check router login.</p>';
    }
  </script>
</body>
</html>
`
  );

  zip.file(
    'README.md',
    `# NetGuard HG — Huawei HG8245W5 Android APK Project

This package compiles into a real Android **.apk** file that connects directly over your home WiFi to **http://192.168.100.1/** with cleartext HTTP enabled.

## Option 1: Build APK Online (Free, No Android Studio Needed)
1. Create a new repository on GitHub (github.com).
2. Upload all files from this ZIP (including \`.github/workflows/build-apk.yml\`).
3. Open the **Actions** tab on GitHub and click **Build Android APK** → **Run workflow**.
4. Wait ~3 minutes, then download **NetGuard-HG8245W5-APK** (\`app-debug.apk\`) and install it on your Android phone!

## Option 2: Build Locally with Android Studio
\`\`\`bash
npm install
npx cap add android
mkdir -p android/app/src/main/res/xml
cp android-patch/network_security_config.xml android/app/src/main/res/xml/network_security_config.xml
npx cap sync android
npx cap open android
\`\`\`
Then in Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

## Roman Urdu Guide
1. Is ZIP ko extract kar kay apni GitHub repository par upload karen.
2. GitHub par **Actions** tab may jayen aur **Build Android APK** run karen.
3. 3 minute baad **app-debug.apk** download kar kay apny mobile may install karen.
4. Mobile ko Huawei HG8245W5 WiFi say connect kar kay \`http://192.168.100.1\` aur apny username/password say login karen.
`
  );

  return zip.generateAsync({ type: 'blob' });
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
