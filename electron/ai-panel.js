// ChatGPT and Gemini inside the desktop app (v4.9).
// Each site is a normal web page in its own locked-down view with its own saved sign-in ("persist:ssiro-ai"), docked on the
// right side of the app window. The same script that the Chrome extension uses fills in the prompt and the pictures and
// brings the finished picture back. The program never sees or stores a password: he signs in on the sites' own pages.
const { WebContentsView, ipcMain, shell, session } = require('electron');
const fs = require('fs');
const path = require('path');

const WORLD = 1717;
const PARTITION = 'persist:ssiro-ai';
const SITES = {
  chatgpt: { url: 'https://chatgpt.com/', hosts: ['chatgpt.com', 'chat.openai.com'], script: 'content_chatgpt.js' },
  gemini: { url: 'https://gemini.google.com/app', hosts: ['gemini.google.com'], script: 'content_gemini.js' }
};
// pages that belong to signing in; everything else opens in the normal browser
const LOGIN_HOSTS = ['openai.com', 'accounts.google.com', 'accounts.youtube.com', 'myaccount.google.com', 'consent.google.com', 'appleid.apple.com', 'login.microsoftonline.com', 'login.live.com'];
const IMG_HOSTS = ['googleusercontent.com', 'oaiusercontent.com', 'openai.com', 'chatgpt.com', 'gstatic.com'];
const JOB_KEEP_MS = 20 * 60000;

const parse = (u) => { try { return new URL(u); } catch (e) { return null; } };
const inHosts = (h, list) => list.some(d => h === d || h.endsWith('.' + d));
const cleanTarget = (t) => (t === 'gemini' ? 'gemini' : 'chatgpt');

module.exports = function setupAiPanel({ getWin, getScriptsDirs, isAppUrl }) {
  const views = {}; // target -> { view, job }
  let shown = '', rect = null;

  const win = () => { const w = getWin(); return w && !w.isDestroyed() ? w : null; };
  const tell = (ev) => { const w = win(); if (w) w.webContents.send('ai:event', ev); };
  const fromApp = (e) => { const w = win(); return Boolean(w && e.sender === w.webContents && e.senderFrame && e.senderFrame.parent === null && isAppUrl(e.senderFrame.url)); };
  const targetOf = (wc) => Object.keys(views).find(t => views[t].view.webContents === wc) || '';

  const readScript = (name) => {
    for (const dir of getScriptsDirs()) { try { return fs.readFileSync(path.join(dir, 'chrome-bridge-extension', name), 'utf8'); } catch (e) {} }
    return '';
  };

  const ses = () => {
    const s = session.fromPartition(PARTITION);
    if (!s.__ssiroReady) {
      s.__ssiroReady = true;
      // no camera, microphone, location or notifications for these pages
      s.setPermissionRequestHandler((_wc, perm, cb) => cb(perm === 'clipboard-sanitized-write'));
      s.setPermissionCheckHandler((_wc, perm) => perm === 'clipboard-sanitized-write');
    }
    return s;
  };

  // Google may refuse to sign in inside a program. That is Google's decision: the app is told and uses Chrome instead.
  const watchLogin = (wc, target) => {
    const look = (_e, url) => { const u = parse(url); if (u && u.hostname === 'accounts.google.com' && /\/(rejected|deniedsigninrejected)\b|disallowed_useragent/i.test(u.pathname + u.search)) tell({ kind: 'login_blocked', target }); };
    wc.on('did-navigate', look); wc.on('did-navigate-in-page', look);
  };

  function make(target) {
    if (views[target]) return views[target];
    const site = SITES[target];
    ses();
    const view = new WebContentsView({ webPreferences: { partition: PARTITION, preload: path.join(__dirname, 'preload-ai.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
    const wc = view.webContents, rec = views[target] = { view, job: null };
    view.setBackgroundColor('#FFFFFF'); view.setVisible(false);
    const okUrl = (u) => { const p = parse(u); return Boolean(p && p.protocol === 'https:' && (site.hosts.includes(p.hostname) || inHosts(p.hostname, LOGIN_HOSTS))); };
    wc.setWindowOpenHandler(({ url }) => {
      const p = parse(url);
      if (url === 'about:blank' || (p && p.protocol === 'https:' && inHosts(p.hostname, LOGIN_HOSTS))) {
        return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 700, autoHideMenuBar: true, parent: win() || undefined, webPreferences: { preload: undefined, sandbox: true, contextIsolation: true, nodeIntegration: false } } };
      }
      if (p && p.protocol === 'https:') shell.openExternal(url).catch(() => {});
      return { action: 'deny' };
    });
    wc.on('did-create-window', (w) => watchLogin(w.webContents, target));
    wc.on('will-navigate', (e, url) => { if (okUrl(url)) return; e.preventDefault(); const p = parse(url); if (p && p.protocol === 'https:') shell.openExternal(url).catch(() => {}); });
    watchLogin(wc, target);
    wc.on('dom-ready', () => {
      const p = parse(wc.getURL());
      if (!p || p.protocol !== 'https:' || !site.hosts.includes(p.hostname)) return;
      const shim = readScript('exe_shim.js'), body = readScript(site.script);
      if (!shim || !body) { tell({ kind: 'load_fail', target, why: 'script' }); return; }
      wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code: shim }, { code: body }, { code: 'ssiroExeStart()' }]).catch(() => tell({ kind: 'load_fail', target, why: 'script' }));
    });
    wc.on('did-fail-load', (_e, code, _d, url, main) => { if (main && code !== -3) tell({ kind: 'load_fail', target, why: 'net' }); });
    wc.on('render-process-gone', () => { tell({ kind: 'load_fail', target, why: 'crash' }); });
    const w = win(); if (w) w.contentView.addChildView(view);
    return rec;
  }

  const place = () => {
    const w = win(); if (!w) return;
    const z = w.webContents.getZoomFactor() || 1;
    Object.keys(views).forEach(t => {
      const on = t === shown && rect;
      if (on) views[t].view.setBounds({ x: Math.round(rect.x * z), y: Math.round(rect.y * z), width: Math.max(1, Math.round(rect.width * z)), height: Math.max(1, Math.round(rect.height * z)) });
      views[t].view.setVisible(Boolean(on));
    });
  };
  const cleanRect = (b) => (b && ['x', 'y', 'width', 'height'].every(k => Number.isFinite(b[k])) && b.width > 20 && b.height > 20 ? { x: b.x, y: b.y, width: b.width, height: b.height } : null);

  ipcMain.handle('ai:show', (e, target, b) => {
    if (!fromApp(e)) return false;
    shown = cleanTarget(target); rect = cleanRect(b) || rect;
    const r = make(shown);
    if (!r.view.webContents.getURL()) r.view.webContents.loadURL(SITES[shown].url).catch(() => {});
    place();
    return true;
  });
  ipcMain.on('ai:bounds', (e, b) => { if (fromApp(e)) { rect = cleanRect(b) || rect; place(); } });
  ipcMain.on('ai:hide', (e) => { if (fromApp(e)) { shown = ''; place(); } });
  ipcMain.on('ai:reload', (e, target) => { if (fromApp(e)) make(cleanTarget(target)).view.webContents.loadURL(SITES[cleanTarget(target)].url).catch(() => {}); });
  ipcMain.on('ai:force', (e, target) => { if (fromApp(e)) views[cleanTarget(target)]?.view.webContents.send('ai-host:force'); });
  ipcMain.handle('ai:send', (e, j) => {
    if (!fromApp(e) || !j || typeof j.prompt !== 'string' || !j.prompt.trim() || j.prompt.length > 200000) return { ok: false };
    const target = cleanTarget(j.target), r = make(target), wc = r.view.webContents;
    r.job = { prompt: j.prompt, images: (Array.isArray(j.images) ? j.images : []).filter(d => typeof d === 'string' && d.startsWith('data:image/')).slice(0, 10), code: String(j.code || '').replace(/[^\w-]/g, '').slice(0, 12), returnImages: Boolean(j.returnImages), at: Date.now() };
    const here = parse(wc.getURL()), onSite = Boolean(here && SITES[target].hosts.includes(here.hostname));
    if (j.sameChat && onSite) wc.send('ai-host:job', r.job); // a correction goes into the chat that made the picture
    else if (!here || onSite || !inHosts(here.hostname, LOGIN_HOSTS)) wc.loadURL(SITES[target].url).catch(() => {}); // each thumbnail gets a new chat
    return { ok: true }; // on a sign-in page: the job waits until he is through
  });

  ipcMain.on('ai-host:ready', (e) => {
    const t = targetOf(e.sender), r = views[t]; if (!r) return;
    if (r.job && Date.now() - r.job.at < JOB_KEEP_MS) e.sender.send('ai-host:job', r.job);
  });
  ipcMain.on('ai-host:event', (e, ev) => {
    const t = targetOf(e.sender); if (!t || !ev || typeof ev !== 'object') return;
    if (ev.kind === 'taken') views[t].job = null;
    if (ev.kind === 'thumbs') { const images = (Array.isArray(ev.images) ? ev.images : []).filter(x => x && typeof x.dataUrl === 'string' && x.dataUrl.startsWith('data:image/') && x.dataUrl.length < 20e6).slice(-6); if (images.length) tell({ kind: 'thumbs', target: t, images }); return; }
    if (['taken', 'need_login', 'result'].includes(ev.kind)) tell({ kind: ev.kind, target: t, r: ev.r && typeof ev.r === 'object' ? ev.r : null });
  });
  // the finished picture, when the page itself cannot read it: only from the AI sites' own picture hosts
  ipcMain.handle('ai-host:img', async (e, url) => {
    const p = parse(url);
    if (!targetOf(e.sender) || !p || p.protocol !== 'https:' || !inHosts(p.hostname, IMG_HOSTS)) return { ok: false };
    try {
      const r = await ses().fetch(url, { credentials: 'include' });
      const type = String(r.headers.get('content-type') || '').split(';')[0];
      if (!r.ok || !type.startsWith('image/')) return { ok: false };
      return { ok: true, dataUrl: `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}` };
    } catch (err) { return { ok: false }; }
  });

  // an app reload (update) starts with the panel closed
  return { reset() { shown = ''; place(); } };
};
