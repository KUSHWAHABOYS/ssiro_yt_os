const REPO = 'KUSHWAHABOYS/ssiro_yt_os';
const EXT_DIR = 'chrome-bridge-extension';
const RAW = `https://raw.githubusercontent.com/${REPO}/main/${EXT_DIR}/`;

function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('ssiro_bridge', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function kvGet(k) { const db = await idb(); return new Promise(res => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }); }
async function kvSet(k, v) { const db = await idb(); return new Promise(res => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(); }); }

async function getExtDir(allowPick) {
  let h = await kvGet('extDir');
  if (h) {
    let perm = await h.queryPermission({ mode: 'readwrite' });
    if (perm !== 'granted') perm = await h.requestPermission({ mode: 'readwrite' });
    if (perm === 'granted') return h;
  }
  if (!allowPick) return null;
  h = await window.showDirectoryPicker({ mode: 'readwrite', id: 'ssiroext' });
  // sanity: must be this extension's own folder
  const mh = await h.getFileHandle('manifest.json');
  const m = JSON.parse(await (await mh.getFile()).text());
  if (m.name !== chrome.runtime.getManifest().name) throw new Error('यह extension वाला फ़ोल्डर नहीं है — chrome-bridge-extension फ़ोल्डर चुनें');
  await kvSet('extDir', h);
  return h;
}

async function applyUpdate(msgEl) {
  const dir = await getExtDir(true);
  msgEl.textContent = '⏳ GitHub से फ़ाइलें ला रहा हूँ...';
  const list = await (await fetch(`https://api.github.com/repos/${REPO}/contents/${EXT_DIR}?t=${Date.now()}`)).json();
  if (!Array.isArray(list)) throw new Error('GitHub file list नहीं मिली');
  let n = 0;
  for (const f of list) {
    if (f.type !== 'file' || /\.(bak|zip)$/i.test(f.name)) continue;
    const r = await fetch(`${RAW}${encodeURIComponent(f.name)}?t=${Date.now()}`);
    if (!r.ok) throw new Error(f.name + ' HTTP ' + r.status);
    const buf = await r.arrayBuffer();
    const fh = await dir.getFileHandle(f.name, { create: true });
    const w = await fh.createWritable();
    await w.write(buf);
    await w.close();
    n++;
  }
  msgEl.style.color = '#4edea3';
  msgEl.textContent = `✅ ${n} फ़ाइलें अपडेट हुईं — extension reload हो रहा है...`;
  setTimeout(() => chrome.runtime.reload(), 900);
}

document.addEventListener('DOMContentLoaded', () => {
  const localVer = chrome.runtime.getManifest().version || '3.0';
  document.getElementById('localVer').textContent = localVer;
  const fullMode = new URLSearchParams(location.search).get('full') === '1';

  document.getElementById('openStudioBtn').addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://kushwahaboys.github.io/ssiro_yt_os/' });
  });
  document.getElementById('openYtSeoBtn')?.addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://kushwahaboys.github.io/yt-seo/' });
  });

  document.getElementById('checkUpdateBtn').addEventListener('click', async () => {
    const msgEl = document.getElementById('updateMsg');
    msgEl.style.color = '#ffb95f';
    msgEl.textContent = '⏳ GitHub पर नया version देख रहा हूँ...';
    try {
      const res = await fetch(RAW + 'manifest.json?t=' + Date.now());
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const remote = await res.json();
      const newer = remote.version && remote.version !== localVer;
      if (!newer) {
        msgEl.style.color = '#4edea3';
        msgEl.textContent = `✅ आप latest v${localVer} पर हैं`;
        return;
      }
      if (!fullMode) {
        // folder picker closes a popup, so finish the update in a full tab
        msgEl.style.color = '#4edea3';
        msgEl.textContent = `✨ नया v${remote.version} मिला — अपडेट टैब खुल रहा है...`;
        chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?full=1') });
        return;
      }
      msgEl.textContent = `✨ v${remote.version} मिला — पहली बार extension का फ़ोल्डर चुनें (chrome-bridge-extension)`;
      await applyUpdate(msgEl);
    } catch (e) {
      msgEl.style.color = '#ffb4ab';
      msgEl.textContent = '⚠️ ' + (e && e.message ? e.message : 'Update failed');
    }
  });
});
