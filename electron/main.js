const { app, BrowserWindow, shell, Tray, Menu, nativeImage, powerMonitor } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const setupAiPanel = require('./ai-panel');

const ROOT_DIR = path.resolve(__dirname, '..');
const WWW_DIR = path.join(ROOT_DIR, 'www');
const DEFAULT_SERVE_DIR = fs.existsSync(path.join(WWW_DIR, 'index.html')) ? WWW_DIR : ROOT_DIR;
const PREFERRED_PORT = 5050;
// v252: the app's page always comes from this app itself, on its own port. The PC Engine keeps 5050 for its work.
// Before, whoever started first took 5050: the engine then showed its older copy of the app, or could not start at all.
// The page address stays http://localhost:5050 (saved data and logins belong to it); only the connection goes to UI_PORT.
const UI_PORT = Number((process.argv.find(a => a.startsWith('--ui-port=')) || '').split('=')[1]) || 47505;
app.commandLine.appendSwitch('host-resolver-rules', `MAP localhost:${PREFERRED_PORT} 127.0.0.1:${UI_PORT}`);
const UPDATE_ITEMS = ['index.html', 'manifest.json', 'sw.js', 'icon-192.png', 'icon-512.png', 'icons', 'styles', 'js', 'vendor', 'fonts', 'chrome-bridge-extension'];

function getLiveDir() {
  return path.join(app.getPath('userData'), 'app_live');
}

// Read the sw.js cache version (e.g. ssiro-yt-os-v249 -> 249) from a serve dir; 0 if absent.
function serveDirVersion(dir) {
  try {
    const m = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8').match(/CACHE_NAME\s*=\s*'[^']*?v(\d+)'/);
    return m ? parseInt(m[1], 10) : 0;
  } catch (e) { return 0; }
}

function getActiveServeDir() {
  const live = getLiveDir();
  // Serve the live overlay only when it exists AND is at least as new as the bundled code.
  // (A fresh install ships a newer bundle; a stale overlay from an older install must not shadow it.)
  if (fs.existsSync(path.join(live, 'index.html')) && serveDirVersion(live) >= serveDirVersion(DEFAULT_SERVE_DIR)) {
    return live;
  }
  return DEFAULT_SERVE_DIR;
}

function copyDirRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyDirRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function applyLocalCodeUpdate(sourceDirOverride = '') {
  const cfgPath = path.join(app.getPath('userData'), 'update_config.json');
  let savedDir = '';
  try { savedDir = JSON.parse(fs.readFileSync(cfgPath, 'utf8')).sourceDir || ''; } catch (e) {}
  const candidates = [
    sourceDirOverride,
    savedDir,
    ROOT_DIR
  ].filter(Boolean);
  const srcRoot = candidates.find(d => fs.existsSync(path.join(d, 'index.html')) && fs.existsSync(path.join(d, 'js')));
  if (!srcRoot) throw new Error('Local source folder not found');
  try { fs.writeFileSync(cfgPath, JSON.stringify({ sourceDir: srcRoot }, null, 2)); } catch (e) {}

  // Pull latest if it's a git repo and git is installed (non-fatal if offline)
  try {
    if (fs.existsSync(path.join(srcRoot, '.git'))) {
      execSync('git pull --ff-only', { cwd: srcRoot, timeout: 12000, stdio: 'ignore' });
    }
  } catch (e) {}

  const liveDir = getLiveDir();
  // Preserve sealed DEFAULT_OAUTH_CLIENT_ID if already configured
  let sealedCid = '';
  try {
    const curSync = fs.readFileSync(path.join(getActiveServeDir(), 'js', '01-state-sync.js'), 'utf8');
    const m = curSync.match(/const DEFAULT_OAUTH_CLIENT_ID = '([^']*)';/);
    if (m && m[1]) sealedCid = m[1];
  } catch (e) {}
  if (!sealedCid && fs.existsSync(path.join(srcRoot, '.env.local'))) {
    const m = fs.readFileSync(path.join(srcRoot, '.env.local'), 'utf8').match(/^SSIRO_OAUTH_CLIENT_ID=(.+)$/m);
    if (m && m[1].trim()) sealedCid = m[1].trim();
  }

  fs.mkdirSync(liveDir, { recursive: true });
  for (const item of UPDATE_ITEMS) {
    const s = path.join(srcRoot, item);
    if (fs.existsSync(s)) copyDirRecursive(s, path.join(liveDir, item));
  }
  if (sealedCid) {
    const targetSync = path.join(liveDir, 'js', '01-state-sync.js');
    if (fs.existsSync(targetSync)) {
      const txt = fs.readFileSync(targetSync, 'utf8').replace(/const DEFAULT_OAUTH_CLIENT_ID = '[^']*';/, `const DEFAULT_OAUTH_CLIENT_ID = '${sealedCid.replace(/'/g, '')}';`);
      fs.writeFileSync(targetSync, txt, 'utf8');
    }
  }
  let newVer = app.getVersion();
  try {
    const appJs = fs.readFileSync(path.join(liveDir, 'js', '08-app-init.js'), 'utf8');
    const vm = appJs.match(/const APP_VERSION = '([^']+)';/);
    if (vm) newVer = vm[1];
  } catch (e) {}
  return { ok: true, sourceDir: srcRoot, version: newVer };
}

// Download the latest code straight from the public GitHub repo (no local folder needed).
// Uses Windows' built-in curl + tar; returns the extracted source folder, or '' on any failure.
const GITHUB_ZIP_URL = 'https://codeload.github.com/KUSHWAHABOYS/ssiro_yt_os/zip/refs/heads/main';
function fetchGithubSource() {
  try {
    const tmp = path.join(app.getPath('temp'), 'ssiro_update_' + Date.now());
    fs.mkdirSync(tmp, { recursive: true });
    const zip = path.join(tmp, 'src.zip');
    execSync(`curl -L --fail -o "${zip}" "${GITHUB_ZIP_URL}"`, { timeout: 45000, stdio: 'ignore' });
    execSync(`tar -xf "${zip}" -C "${tmp}"`, { timeout: 45000, stdio: 'ignore' });
    const dirs = fs.readdirSync(tmp).map(n => path.join(tmp, n));
    return dirs.find(d => { try { return fs.statSync(d).isDirectory() && fs.existsSync(path.join(d, 'index.html')) && fs.existsSync(path.join(d, 'js')); } catch (e) { return false; } }) || '';
  } catch (e) { return ''; }
}

// Pull latest from GitHub and refresh the live code folder. Falls back to the saved local folder.
function applyUpdate() {
  let ghSrc = '';
  try { ghSrc = fetchGithubSource(); } catch (e) {}
  return applyLocalCodeUpdate(ghSrc); // ghSrc (if any) is used first; else saved local folder / bundled
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

let serverInstance = null;
let mainWindow = null;
let aiPanel = null; // ChatGPT / Gemini inside the app

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (!/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host || '')) { res.writeHead(403); return res.end(); }
      if (urlPath.startsWith('/api/')) return toEngine(req, res);
      if (urlPath === '/__ssiro_desktop/autostart' && req.method === 'POST') {
        const org = req.headers.origin || '';
        if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(org)) { res.writeHead(403); return res.end(); }
        let b = ''; req.on('data', c => { if (b.length < 200) b += c; });
        req.on('end', () => {
          let on = null; try { on = JSON.parse(b).on; } catch (e) {}
          if (typeof on === 'boolean') setAutostart(on);
          res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ autostart: startsWithWindows() }));
        });
        return;
      }
      if (urlPath === '/__ssiro_desktop/info') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        let sys = {};
        try { const os = require('os'); sys = { platform: process.platform, arch: process.arch, totalmem: os.totalmem(), cpus: (os.cpus() || []).length }; } catch (e) {}
        return res.end(JSON.stringify({ isElectron: true, exeVersion: app.getVersion(), autostart: startsWithWindows(), liveOverlay: fs.existsSync(path.join(getLiveDir(), 'index.html')), sys }));
      }
      if (urlPath === '/__ssiro_desktop/update' && req.method === 'POST') {
        // Only the app itself may trigger a code update (blocks other web pages / local network)
        const org = req.headers.origin || '';
        if (org && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(org)) { res.writeHead(403); return res.end(); }
        let body = '';
        req.on('data', c => { body += c; });
        req.on('end', () => {
          try {
            const parsed = body ? JSON.parse(body) : {};
            const result = applyUpdate(); // latest from public GitHub, else saved local folder
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result));
            setTimeout(() => { try { mainWindow?.webContents.reloadIgnoringCache(); } catch (e) {} }, 400);
          } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: err.message }));
          }
        });
        return;
      }

      const activeDir = getActiveServeDir();
      let relPath;
      try {
        relPath = decodeURIComponent(urlPath === '/' ? '/index.html' : urlPath);
      } catch (e) {
        res.writeHead(400);
        return res.end('Bad Request');
      }
      const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(activeDir, safePath);

      if (filePath !== activeDir && !filePath.startsWith(activeDir + path.sep)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }

      fs.stat(filePath, (err, stats) => {
        if (err || !stats.isFile()) {
          filePath = path.join(activeDir, 'index.html');
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': 'no-cache'
        });
        fs.createReadStream(filePath).pipe(res);
      });
    });

    server.on('error', () => {
      if (UI_PORT >= 47515) return reject(new Error('No free port for the app'));
      app.relaunch({ args: process.argv.slice(1).filter(a => !a.startsWith('--ui-port=')).concat(`--ui-port=${UI_PORT + 1}`) });
      app.exit(0);
    });
    server.listen(UI_PORT, '127.0.0.1', () => {
      serverInstance = server;
      resolve(`http://localhost:${PREFERRED_PORT}`);
    });
  });
}

// Calls the page makes to its own address for the PC Engine go to the real engine
function toEngine(req, res) {
  const p = http.request({ host: '127.0.0.1', port: PREFERRED_PORT, method: req.method, path: req.url, headers: { ...req.headers, host: `127.0.0.1:${PREFERRED_PORT}` } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  p.on('error', () => { if (!res.headersSent) res.writeHead(503, { 'Content-Type': 'application/json' }); res.end('{"error":"PC Engine is not running"}'); });
  req.pipe(p);
}

async function createMainWindow() {
  const appUrl = await startStaticServer();

  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: 'SSIRO YT OS',
    show: !process.argv.includes('--hidden'),
    icon: path.join(ROOT_DIR, 'icon-512.png'),
    autoHideMenuBar: true,
    backgroundColor: '#F7F6F2',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js'), // only the ChatGPT / Gemini panel (v4.9)
      // 24x7 runner: keep timers running while the window is hidden in the tray
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required' // the spoken briefing works before the first click
    }
  });

  // Close button hides to the tray, so 24x7 work keeps running. "पूरी तरह बंद करें" in the tray quits.
  win.on('close', (e) => {
    if (isQuitting) return;
    e.preventDefault();
    win.hide();
    showTrayHintOnce();
  });

  // Allow Google OAuth / YouTube auth popups inside Electron, open external links in default browser
  // Exact host match: "https://accounts.google.com.evil.site" must not open as a trusted in-app window
  const parseUrl = (u) => { try { return new URL(u); } catch (e) { return null; } };
  const isAuthOrLocal = (u) => {
    const p = parseUrl(u); if (!p) return false;
    if (p.protocol === 'https:' && ['accounts.google.com', 'oauth2.googleapis.com', 'ssiro-yt-os.firebaseapp.com'].includes(p.hostname)) return true;
    return p.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(p.hostname);
  };
  const isWebLink = (u) => { const p = parseUrl(u); return !!p && (p.protocol === 'https:' || p.protocol === 'http:'); };
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAuthOrLocal(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
          parent: win,
          webPreferences: {
            preload: undefined,
            nodeIntegration: false,
            contextIsolation: true
          }
        }
      };
    }
    // Only web links go to the default browser (blocks file:, ms-msdt: and other protocol tricks)
    if (isWebLink(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });
  // The main window never navigates away from the app itself
  win.webContents.on('will-navigate', (e, url) => {
    const app0 = parseUrl(appUrl), dest = parseUrl(url);
    if (dest && app0 && dest.origin === app0.origin) return;
    if (isAuthOrLocal(url)) return;
    e.preventDefault();
    if (isWebLink(url)) shell.openExternal(url).catch(() => {});
  });

  mainWindow = win;
  if (!aiPanel) aiPanel = setupAiPanel({
    getWin: () => mainWindow,
    getScriptsDirs: () => [getActiveServeDir(), DEFAULT_SERVE_DIR, ROOT_DIR],
    isAppUrl: (u) => { const a = parseUrl(appUrl), p = parseUrl(u); return Boolean(a && p && a.origin === p.origin); }
  });
  win.webContents.on('did-start-navigation', (d) => { if (d.isMainFrame && !d.isSameDocument) aiPanel.reset(); });
  win.loadURL(appUrl);

  // Auto-update on launch: a few seconds after the window opens, pull the latest code from
  // GitHub in the background and reload ONLY if it's actually newer (no jarring reload otherwise).
  setTimeout(() => {
    try {
      const readCacheName = (dir) => { try { const m = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8').match(/CACHE_NAME\s*=\s*'([^']+)'/); return m ? m[1] : ''; } catch (e) { return ''; } };
      const before = readCacheName(getActiveServeDir());
      applyUpdate();
      const after = readCacheName(getLiveDir());
      if (after && after !== before) {
        try { mainWindow && mainWindow.webContents.reloadIgnoringCache(); } catch (e) {}
      }
    } catch (e) {}
  }, 4000);
}

// ---------------- Tray: SSIRO keeps working 24x7 in the background ----------------
let tray = null;
let isQuitting = false;
let trayHintShown = false;

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) { createMainWindow(); return; }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

// Windows matches a start entry by its path AND arguments: both calls must use the same ones, or it always reads "off".
// The portable .exe unpacks to a temporary folder, so its real file is used.
const LOGIN_ITEM = { path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath, args: ['--hidden'] };
function startsWithWindows() {
  try { const s = app.getLoginItemSettings(LOGIN_ITEM); return process.platform === 'win32' ? Boolean(s.openAtLogin && s.executableWillLaunchAtLogin !== false) : Boolean(s.openAtLogin); } catch (e) { return false; }
}
function setAutostart(on) {
  try { app.setLoginItemSettings({ ...LOGIN_ITEM, openAtLogin: Boolean(on), enabled: Boolean(on) }); } catch (e) {}
  if (tray) tray.setContextMenu(buildTrayMenu());
}

// v251: 24x7 work starts with the PC. Switched on once, on the first run; the tray switch turns it off for good.
function enableStartOnce() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  const flag = path.join(app.getPath('userData'), 'start_with_windows_2.set');
  if (fs.existsSync(flag)) return;
  try {
    setAutostart(true);
    fs.writeFileSync(flag, new Date().toISOString());
  } catch (e) {}
}

// v251: tells the app he is back at the PC (unlock, wake-up, first touch after 20 min), also while it sits in the tray,
// so the spoken briefing comes at the right moment.
function watchUserBack() {
  const tell = (ev) => { try { mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents.executeJavaScript(`window.dispatchEvent(new Event('${ev}'))`, true).catch(() => {}); } catch (e) {} };
  const back = () => tell('ssiro-user-back');
  setInterval(() => { try { if (powerMonitor.getSystemIdleTime() < 120) tell('ssiro-user-here'); } catch (e) {} }, 5 * 60000);
  let away = false;
  powerMonitor.on('unlock-screen', () => { away = false; setTimeout(back, 2500); });
  powerMonitor.on('resume', () => { away = true; });
  setInterval(() => {
    let idle = 0; try { idle = powerMonitor.getSystemIdleTime(); } catch (e) { return; }
    if (idle >= 1200) away = true;
    else if (away && idle < 15) { away = false; back(); }
  }, 10000);
}

function buildTrayMenu() {
  return Menu.buildFromTemplate([
    { label: 'SSIRO खोलें', click: showMainWindow },
    { type: 'separator' },
    {
      label: 'Windows के साथ चालू करें (24x7)',
      type: 'checkbox',
      checked: startsWithWindows(),
      click: (item) => {
        setAutostart(item.checked);
      }
    },
    { type: 'separator' },
    { label: 'पूरी तरह बंद करें', click: () => { isQuitting = true; app.quit(); } }
  ]);
}

function createTray() {
  if (tray) return;
  let img = nativeImage.createFromPath(path.join(ROOT_DIR, 'icon-192.png'));
  if (!img.isEmpty()) img = img.resize({ width: 16, height: 16 });
  tray = new Tray(img);
  tray.setToolTip('SSIRO YT OS — 24x7 काम चालू है');
  tray.setContextMenu(buildTrayMenu());
  tray.on('click', showMainWindow);
  tray.on('double-click', showMainWindow);
}

function showTrayHintOnce() {
  if (trayHintShown || !tray) return;
  trayHintShown = true;
  try {
    if (process.platform === 'win32' && tray.displayBalloon) {
      tray.displayBalloon({ title: 'SSIRO चालू है', content: 'ऐप नीचे tray में चल रहा है, 24x7 काम जारी रहेगा। पूरी तरह बंद करने के लिए tray आइकन पर right-click करें।' });
    }
  } catch (e) {}
}

// Only one copy runs (two copies would do the same 24x7 work twice)
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => showMainWindow());

  app.whenReady().then(async () => {
    enableStartOnce();
    createTray();
    const startHidden = process.argv.includes('--hidden') || (app.getLoginItemSettings && app.getLoginItemSettings().wasOpenedAsHidden);
    await createMainWindow();
    if (startHidden && mainWindow) mainWindow.hide();
    watchUserBack();
    app.on('activate', showMainWindow);
  });
}

app.on('before-quit', () => { isQuitting = true; });

// Window hidden to tray keeps the app alive; the server closes only on a real quit
app.on('window-all-closed', () => {
  if (!isQuitting && tray) return;
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => {
  if (serverInstance) {
    try { serverInstance.close(); } catch (e) {}
  }
  if (tray) { try { tray.destroy(); } catch (e) {} tray = null; }
});
