/* ===== SSIRO Device: what is this device (phone / tablet / PC), how strong is it, is the PC Engine there? =====
   - detect({ probe }) → full report (phone/PC, OS, browser, installed app, RAM, CPU cores, GPU, storage, network,
     Chrome bridge, desktop app, PC Engine + its /api/sysinfo). probe:true also tries to reach the PC Engine once.
   - tier() → 'phone' | 'low' | 'mid' | 'high'.
   - apply() → light defaults for this device only: body classes (ssiro-phone / ssiro-tablet / ssiro-low / ssiro-lite /
     ssiro-reduce-motion), no local-Ollama probing on a phone, a small Ollama model on a weak PC. The user's own choice
     ("हल्की सेटिंग": अपने-आप / चालू / बंद) always wins; what Auto did is kept in state.deviceAuto.
   - Per device: stored in localStorage (never synced to the cloud, a phone and a PC differ). state.deviceInfo holds a
     small copy (no paths, no secrets).
   - needsPc(feature), pcOnlyNotice(featureHi), blockIfNoPc(featureHi): PC-only parts (clip cut/export, yt-dlp,
     local Ollama, folders) explain themselves on a phone instead of failing silently.
   - Setup guide: openGuide() (auto once per device on first run), cardHtml() for the AI Pool & 24/7 Kit view. */
(function () {
  const LS = 'ssiro_device_v1', LS_SEEN = 'ssiro_setup_seen_v1';
  const L = () => (window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en') ? 'en' : 'hi';
  const T = (hi, en) => (L() === 'en' && en ? en : hi);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hasState = () => typeof state !== 'undefined' && state;

  let mem = {};
  try { mem = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { mem = {}; }
  mem.user = mem.user || {}; mem.auto = mem.auto || {};
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(mem)); } catch (e) {} };
  let last = mem.info || null, engine = null, busy = null, gpuCache;

  // ---------- quick, synchronous facts ----------
  function ua() {
    const n = navigator, u = n.userAgent || '', d = n.userAgentData || null;
    const iPadOs = /Macintosh/.test(u) && (n.maxTouchPoints || 0) > 1;
    const isPhone = d && typeof d.mobile === 'boolean' ? (d.mobile && !/iPad|Tablet/i.test(u)) : /Android.+Mobile|iPhone|iPod|Windows Phone|Mobi/i.test(u);
    const isTablet = !isPhone && (/iPad|Tablet|PlayBook|Silk/i.test(u) || iPadOs || (/Android/i.test(u) && !/Mobile/i.test(u)));
    const os = /Android/i.test(u) ? 'Android' : (/iPhone|iPad|iPod/i.test(u) || iPadOs) ? 'iOS' : /Windows/i.test(u) ? 'Windows'
      : /CrOS/i.test(u) ? 'ChromeOS' : /Mac OS X|Macintosh/i.test(u) ? 'macOS' : /Linux/i.test(u) ? 'Linux' : ((d && d.platform) || 'Unknown');
    const browser = /Electron\//.test(u) ? 'Desktop app' : /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /SamsungBrowser/i.test(u) ? 'Samsung Internet'
      : /Firefox|FxiOS/i.test(u) ? 'Firefox' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /Safari/i.test(u) ? 'Safari' : 'Browser';
    return { isPhone: !!isPhone, isTablet: !!isTablet, isDesktop: !isPhone && !isTablet, os, browser, isElectron: /Electron\//.test(u) };
  }
  const kind = () => { const x = ua(); return x.isPhone ? 'phone' : x.isTablet ? 'tablet' : 'desktop'; };
  function standalone() {
    try { if (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: window-controls-overlay)').matches || matchMedia('(display-mode: minimal-ui)').matches)) return true; } catch (e) {}
    return navigator.standalone === true;
  }
  function gpu() {
    if (gpuCache !== undefined) return gpuCache;
    gpuCache = null; // null = could not check (not the same as "no GPU")
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
      if (!gl) { gpuCache = ''; return gpuCache; }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpuCache = String((ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '').slice(0, 120);
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    } catch (e) { gpuCache = null; }
    return gpuCache;
  }
  const reducedMotion = () => { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
  const engineOk = () => !!(hasState() && state.pcEngine && state.pcEngine.connected);
  const engineBase = () => String((hasState() && state.pcEngine && state.pcEngine.url) || 'http://127.0.0.1:5050').replace(/\/+$/, '');
  const engineIsLocal = () => /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/i.test(engineBase());
  function timeout(p, ms, fb) { return Promise.race([p, new Promise(r => setTimeout(() => r(fb), ms))]).catch(() => fb); }
  async function getJson(url, opts, ms) {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms || 3000);
    try { const r = await fetch(url, Object.assign({ cache: 'no-store', signal: ac.signal }, opts || {})); if (!r.ok) return { __code: r.status }; return await r.json(); }
    catch (e) { return null; } finally { clearTimeout(t); }
  }

  // ---------- full check ----------
  async function detect(opts) {
    if (busy) return busy;
    busy = (async () => {
      const probe = !!(opts && opts.probe);
      const u = ua(), n = navigator, c = n.connection || {};
      const info = Object.assign({}, u, {
        standalone: standalone(), touch: (n.maxTouchPoints || 0) > 0 || 'ontouchstart' in window,
        ram: Number(n.deviceMemory) || 0, cores: Number(n.hardwareConcurrency) || 0, gpu: gpu(),
        screen: { w: screen.width || 0, h: screen.height || 0, dpr: window.devicePixelRatio || 1 },
        online: n.onLine !== false, saveData: !!c.saveData, net: c.effectiveType || '',
        storage: null, bridge: false, desktop: null, engine: null, reducedMotion: reducedMotion(), at: Date.now()
      });
      try { if (n.storage && n.storage.estimate) { const s = await timeout(n.storage.estimate(), 1500, null); if (s) info.storage = { usedMb: Math.round((s.usage || 0) / 1048576), quotaMb: Math.round((s.quota || 0) / 1048576) }; } } catch (e) {}
      // Chrome bridge extension: only meaningful in desktop Chrome / Edge
      if (u.isDesktop && !u.isElectron) {
        try { const b = typeof bridgeAlive === 'function' ? await bridgeAlive(500) : (document.documentElement.dataset.ssiroBridge === '1' ? null : false); info.bridge = b === true ? true : b === null ? 'old' : false; } catch (e) { info.bridge = false; }
      }
      // Desktop app (EXE): the page is served from localhost and answers /__ssiro_desktop/info
      if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
        const d = await getJson('/__ssiro_desktop/info', {}, 1500);
        if (d && d.isElectron) { info.isElectron = true; info.desktop = { version: String(d.exeVersion || ''), sys: d.sys || null }; }
      }
      // PC Engine
      if (probe && !engineOk() && typeof pcQuickConnect === 'function' && (u.isDesktop || (hasState() && state.pcEngine && state.pcEngine.pin))) {
        try { await timeout(pcQuickConnect(), 4000, false); } catch (e) {}
      }
      if (engineOk()) {
        const pin = String(state.pcEngine.pin || '').trim();
        const s = await getJson(engineBase() + '/api/sysinfo', { headers: { 'X-SSIRO-PIN': pin } }, 6000);
        const st = state.pcEngine.status || {};
        if (s && !s.__code && !s.error) engine = s;
        else engine = { ffmpeg: !!st.ffmpeg, ffprobe: !!st.ffprobe, yt_dlp: !!st.yt_dlp, engine_version: st.version || '', old: true };
        info.engine = { ok: true, local: engineIsLocal(), ffmpeg: !!engine.ffmpeg, ytdlp: !!engine.yt_dlp, ollama: !!(engine.ollama && engine.ollama.running),
          ollamaModels: (engine.ollama && engine.ollama.models || []).slice(0, 12), ramGb: Number(engine.ram_gb) || 0, cpu: Number(engine.cpu_count) || 0,
          gpu: String(engine.gpu || '').slice(0, 80), os: String(engine.os || '').slice(0, 40), diskFreeGb: engine.disk_free ? Math.round(engine.disk_free / 1073741824) : 0,
          version: String(engine.engine_version || ''), old: !!engine.old };
      } else {
        engine = null; info.engine = { ok: false };
      }
      last = info; mem.info = info; save();
      apply();
      return info;
    })();
    try { return await busy; } finally { busy = null; }
  }

  // Best known numbers for THIS machine (desktop app or a PC Engine on the same PC know the real RAM; browsers cap at 8 GB)
  function hw(i) {
    i = i || last || {};
    let ram = i.ram || 0, cores = i.cores || 0, gpuName = i.gpu, capped = ram >= 8;
    const sys = i.desktop && i.desktop.sys;
    if (sys && sys.totalmem) { ram = Math.round(sys.totalmem / 1073741824); cores = sys.cpus || cores; capped = false; }
    else if (i.isDesktop && i.engine && i.engine.ok && i.engine.local && i.engine.ramGb) { ram = Math.round(i.engine.ramGb); cores = i.engine.cpu || cores; capped = false; }
    if (i.isDesktop && i.engine && i.engine.local && i.engine.gpu && /nvidia|geforce|rtx|gtx|quadro/i.test(i.engine.gpu)) gpuName = i.engine.gpu;
    return { ram, cores, gpu: gpuName, capped };
  }
  function tier(i) {
    i = i || last;
    if (!i) return kind() === 'phone' ? 'phone' : 'mid';
    if (i.isPhone) return 'phone';
    const h = hw(i), g = String(h.gpu || '').toLowerCase();
    const noGpu = h.gpu === '' || /swiftshader|llvmpipe|softpipe|software|basic render/.test(g);
    const dedicated = /nvidia|geforce|rtx|gtx|quadro|radeon rx|radeon pro|arc\(tm\) a|intel arc/.test(g);
    if ((h.ram && h.ram <= 4) || (h.cores && h.cores <= 4) || noGpu) return 'low';
    if (i.isTablet) return 'mid';
    if (h.ram >= (h.capped ? 8 : 16) && h.cores >= 8 && dedicated) return 'high';
    return 'mid';
  }
  function autoLite(i) { i = i || last || {}; const t = tier(i); return t === 'phone' || t === 'low' || !!i.saveData || /(^|-)2g$/.test(i.net || ''); }
  function liteOn() { const u = mem.user.lite || 'auto'; return u === 'on' ? true : u === 'off' ? false : autoLite(); }

  // ---------- adjust the app (only this device, only defaults) ----------
  function apply() {
    const b = document.body; if (!b) return;
    const k = last ? (last.isPhone ? 'phone' : last.isTablet ? 'tablet' : 'desktop') : kind(), t = tier(), lite = liteOn();
    b.classList.toggle('ssiro-phone', k === 'phone');
    b.classList.toggle('ssiro-tablet', k === 'tablet');
    b.classList.toggle('ssiro-low', t === 'low' || t === 'phone');
    b.classList.toggle('ssiro-lite', lite);
    b.classList.toggle('ssiro-reduce-motion', reducedMotion());
    mem.auto = { lite: autoLite(), tier: t, at: Date.now() }; save();
    if (hasState()) {
      state.deviceAuto = Object.assign({}, state.deviceAuto || {}, { lite: autoLite(), liteChoice: mem.user.lite || 'auto', skipLocalAiProbe: skipLocalProbe() });
      const i = last || {}, h = hw(i);
      state.deviceInfo = { kind: k, os: i.os || ua().os, browser: i.browser || ua().browser, tier: t, lite, ram: h.ram || 0, cores: h.cores || 0,
        gpu: String(h.gpu || '').slice(0, 60), installed: !!(i.standalone || i.isElectron), electron: !!i.isElectron,
        engine: i.engine && i.engine.ok ? { ok: true, ffmpeg: i.engine.ffmpeg, ytdlp: i.engine.ytdlp, ollama: i.engine.ollama } : { ok: false }, at: i.at || 0 };
    }
  }
  // Phone / tablet without a reachable PC Engine: localhost Ollama can't exist there, so the app doesn't probe it
  function skipLocalProbe() { return kind() !== 'desktop' && !engineOk(); }
  // Weak PC: a 7B/8B model is very slow there, so prefer a small one that is already downloaded
  function pickOllamaModel(models, current) {
    try {
      if (tier() !== 'low' || !Array.isArray(models) || !/(7|8|9|1[0-9]|[2-7][0-9])b\b/i.test(String(current || ''))) return current;
      const small = ['qwen2.5:3b', 'llama3.2:3b', 'gemma3:4b', 'phi3:mini', 'qwen2.5:1.5b', 'llama3.2:1b', 'gemma3:1b'].find(x => models.includes(x));
      if (small && hasState()) state.deviceAuto = Object.assign({}, state.deviceAuto || {}, { ollamaModel: small });
      return small || current;
    } catch (e) { return current; }
  }

  // ---------- PC-only parts ----------
  const PC_FEATURES = { engine: 1, clip: 1, ollama: 1, ytdlp: 1, folder: 1, subtitles: 1 };
  function needsPc(feature) { return !!PC_FEATURES[feature || 'engine'] && kind() !== 'desktop' && !engineOk(); }
  function pcOnlyNotice(featureHi, featureEn) {
    const f = esc(featureHi || 'यह काम'), fe = esc(featureEn || featureHi || 'This part');
    return `<div class="sdv-notice" role="note">
      <div class="sdv-notice-t">💻 ${T(`${f} — PC पर होगा`, `${fe} — runs on the PC`)}</div>
      <div>${T('इसके लिए आपका PC चालू हो और उस पर SSIRO ऐप (या <b>pc-engine/Start_PC_Engine.bat</b>) चल रहा हो। फ़ोन वीडियो काट या डाउनलोड नहीं कर सकता।', 'Your PC must be on with the SSIRO app (or <b>pc-engine/Start_PC_Engine.bat</b>) running. A phone cannot cut or download video files.')}</div>
      <div class="sdv-notice-ok">📱 ${T('फ़ोन पर अभी कर सकते हैं: AI से क्लिप ढूँढना, टाइटल-डिस्क्रिप्शन, कमेंट, प्लानर, अपलोड ऑटोपायलट। सब Sync से PC पर पहुँच जाता है।', 'On the phone you can still: find clips with AI, titles and descriptions, comments, planner, Upload Autopilot. Sync carries it to the PC.')}</div>
      <details class="sdv-more"><summary>${T('PC Engine क्या है? PC बंद हो तो?', 'What is the PC Engine? What if the PC is off?')}</summary>
        <div>${T('PC Engine आपके PC पर चलने वाला छोटा हेल्पर है। भारी काम (वीडियो काटना, YouTube से डाउनलोड, लोकल AI) वही करता है। PC बंद हो तब भी यह ऐप फ़ोन पर पूरा चलता है — सिर्फ़ वीडियो फ़ाइल वाले काम PC चालू होने पर होते हैं।', 'The PC Engine is a small helper on your PC that does the heavy work (cutting video, downloading from YouTube, local AI). With the PC off the app still works fully on the phone — only video-file work waits for the PC.')}</div>
      </details>
    </div>`;
  }
  function showPcOnly(featureHi, featureEn) {
    if (typeof openModal !== 'function') { try { showToast(T('यह काम PC पर होगा — PC चालू करके वहाँ ऐप खोलें', 'This runs on the PC — open the app there'), 'info'); } catch (e) {} return; }
    openModal(T('यह काम PC पर होगा', 'This runs on the PC'), `${pcOnlyNotice(featureHi, featureEn)}<div class="mt-3 flex justify-end"><button type="button" onclick="closeModal()" class="sdv-btn">${T('ठीक है', 'OK')}</button></div>`);
  }
  function blockIfNoPc(featureHi, feature, featureEn) { if (!needsPc(feature || 'engine')) return false; showPcOnly(featureHi, featureEn); return true; }

  // ---------- setup guide ----------
  function kindLabel(i) {
    i = i || last || ua();
    const os = i.os && i.os !== 'Unknown' ? i.os + ' ' : '';
    if (i.isPhone) return os + T('फ़ोन', 'phone');
    if (i.isTablet) return os + T('टैबलेट', 'tablet');
    return (i.isElectron ? T('डेस्कटॉप ऐप', 'Desktop app') + ' · ' : '') + (os || '') + 'PC';
  }
  function summary() {
    const i = last || ua(), h = hw(i), parts = [kindLabel(i)];
    if (h.ram) parts.push(`${h.ram}${h.capped ? '+' : ''}GB RAM`);
    if (!i.isPhone && h.cores) parts.push(`${h.cores} CPU`);
    parts.push(liteOn() ? T('हल्की सेटिंग चालू', 'light mode on') : T('पूरी सेटिंग', 'full mode'));
    return T('आपका डिवाइस: ', 'Your device: ') + parts.join(' · ');
  }
  function aiKeys() {
    const ps = (hasState() && state.providers) || [];
    const withKey = ps.filter(p => p.id !== 'ollama' && p.apiKey && p.enabled !== false);
    return { working: withKey.filter(p => p.status === 'ok').length, withKey: withKey.length };
  }
  function steps() {
    const i = last || ua(), onPc = !i.isPhone && !i.isTablet, t = tier(i), s = hasState() ? state : {};
    const eng = i.engine || { ok: engineOk() };
    const out = [];
    const installed = !!(i.standalone || i.isElectron);
    out.push({ id: 'pwa', title: T('ऐप इंस्टॉल', 'App installed'), st: installed ? 'ok' : 'warn',
      ok: i.isElectron ? T('डेस्कटॉप ऐप चल रहा है', 'Desktop app is running') : T('होम स्क्रीन से खुल रहा है', 'Opens from the home screen'),
      fix: i.os === 'iOS' ? T('Safari में Share (⬆) → "Add to Home Screen" दबाएँ।', 'In Safari: Share (⬆) → "Add to Home Screen".')
        : i.isPhone || i.isTablet ? T('Chrome में ⋮ मेन्यू → "ऐप इंस्टॉल करें" दबाएँ। फिर ऐप होम स्क्रीन से खोलें।', 'In Chrome: ⋮ menu → "Install app", then open it from the home screen.')
        : T('Chrome/Edge के एड्रेस बार में इंस्टॉल आइकन दबाएँ।', 'Press the install icon in the Chrome/Edge address bar.'),
      act: installed ? null : ['install', T('इंस्टॉल करें', 'Install')] });
    const g = !!(s.oauth && s.oauth.connected);
    out.push({ id: 'google', title: T('Google से लॉगिन', 'Google sign-in'), st: g ? 'ok' : 'bad',
      ok: esc((s.oauth && (s.oauth.userEmail || s.oauth.channelTitle)) || T('जुड़ा हुआ', 'Connected')),
      fix: T('"AI Pool & 24/7 Kit" में "Sign in with Google" दबाएँ।', 'In "AI Pool & 24/7 Kit" press "Sign in with Google".'), act: g ? null : ['google', T('खोलें', 'Open')] });
    const k = aiKeys();
    out.push({ id: 'ai', title: T('कम से कम 1 AI key चालू', 'At least 1 AI key working'), st: k.working ? 'ok' : k.withKey ? 'warn' : 'bad',
      ok: T(`${k.working} key चालू`, `${k.working} key(s) working`),
      fix: k.withKey ? T('Key डाली है पर अभी चल नहीं रही — "सारी keys जाँचें" दबाएँ, कारण वहीं दिखेगा।', 'A key is saved but not working — press "Test all keys" to see why.')
        : T('Gemini या Groq की फ़्री key जोड़ें (AI Pool & 24/7 Kit → AI keys)।', 'Add a free Gemini or Groq key (AI Pool & 24/7 Kit → AI keys).'),
      act: k.working ? null : ['keys', T('keys खोलें', 'Open keys')] });
    const ch = (s.savedChannels || []).length;
    out.push({ id: 'yt', title: T('YouTube चैनल जुड़ा', 'YouTube channel connected'), st: ch ? 'ok' : 'bad',
      ok: T(`${ch} चैनल जुड़े`, `${ch} channel(s)`), fix: T('Google से लॉगिन करते ही चैनल अपने-आप जुड़ जाता है।', 'The channel connects by itself after Google sign-in.'),
      act: ch ? null : ['google', T('खोलें', 'Open')] });
    if (onPc) {
      if (!i.isElectron) out.push({ id: 'bridge', title: T('Chrome Bridge एक्सटेंशन (वैकल्पिक)', 'Chrome Bridge extension (optional)'),
        st: i.bridge === true ? 'ok' : i.bridge === 'old' ? 'warn' : 'info', ok: T('जुड़ा हुआ', 'Connected'),
        fix: i.bridge === 'old' ? T('एक्सटेंशन पुराना है — Chrome → Extensions में "Reload" दबाएँ।', 'The extension is old — press "Reload" in Chrome → Extensions.')
          : T('ChatGPT/Gemini में अपने-आप भेजने के लिए: Chrome → Extensions → Developer mode → "Load unpacked" → chrome-bridge-extension फ़ोल्डर।', 'To send to ChatGPT/Gemini automatically: Chrome → Extensions → Developer mode → "Load unpacked" → chrome-bridge-extension folder.') });
      out.push({ id: 'engine', title: T('PC Engine चालू', 'PC Engine running'), st: eng.ok ? 'ok' : 'bad',
        ok: T('जुड़ा हुआ', 'Connected') + (i.engine && i.engine.version ? ` · v${esc(i.engine.version)}` : ''),
        fix: T('pc-engine फ़ोल्डर में <b>Start_PC_Engine.bat</b> दबाएँ। पहली बार एक बार <b>Install_One_Click.bat</b> चलाएँ — फिर यह Windows के साथ खुद चालू होगा।', 'In the pc-engine folder double-click <b>Start_PC_Engine.bat</b>. First time, run <b>Install_One_Click.bat</b> once — then it starts with Windows.'),
        act: eng.ok ? null : ['engine', T('▶ चालू करें', '▶ Start')] });
      const e = i.engine || {};
      const tools = e.ok ? (e.ffmpeg && e.ytdlp ? 'ok' : 'bad') : 'wait';
      const miss = [!e.ffmpeg && 'ffmpeg', !e.ytdlp && 'yt-dlp'].filter(Boolean).join(', ');
      out.push({ id: 'tools', title: T('ffmpeg और yt-dlp', 'ffmpeg and yt-dlp'), st: tools,
        ok: T('दोनों मिले', 'Both found') + (e.diskFreeGb ? T(` · ${e.diskFreeGb}GB जगह खाली`, ` · ${e.diskFreeGb}GB free`) : ''),
        fix: tools === 'wait' ? T('PC Engine चालू होने पर यह अपने-आप जाँचा जाएगा।', 'Checked once the PC Engine is running.')
          : T(`नहीं मिला: ${miss}. PC पर PowerShell खोलकर लिखें: <code>winget install Gyan.FFmpeg</code> और <code>winget install yt-dlp.yt-dlp</code>, फिर PC Engine दोबारा चालू करें।`, `Missing: ${miss}. Open PowerShell on the PC and run <code>winget install Gyan.FFmpeg</code> and <code>winget install yt-dlp.yt-dlp</code>, then restart the PC Engine.`) });
      if (t === 'mid' || t === 'high') {
        const live = !!window.__SSIRO_OLLAMA_LIVE || !!e.ollama;
        out.push({ id: 'ollama', title: T('लोकल AI — Ollama (वैकल्पिक)', 'Local AI — Ollama (optional)'), st: live ? 'ok' : 'info',
          ok: T('चल रहा है', 'Running'), fix: T('आपका PC इसके लायक है। इंटरनेट AI व्यस्त हों तो यह काम आता है: AI keys → "Local PC AI" → 1-क्लिक इंस्टॉल।', 'Your PC can run it. Useful when internet AIs are busy: AI keys → "Local PC AI" → 1-click install.'),
          act: live ? null : ['keys', T('खोलें', 'Open')] });
      }
    }
    out.push({ id: 'consent', title: T('Google consent screen: "In production"', 'Google consent screen: "In production"'), st: 'info',
      fix: T('याद रखें: Google Cloud Console → OAuth consent screen → "Publish app" करें। "Testing" में रहने पर हर 7 दिन में दोबारा लॉगिन करना पड़ता है। (यह ऐप खुद नहीं देख सकता)', 'Reminder: Google Cloud Console → OAuth consent screen → "Publish app". In "Testing" you must sign in again every 7 days. (The app cannot check this.)') });
    return out;
  }
  const ICON = { ok: '✅', warn: '⚠️', bad: '❌', info: 'ℹ️', wait: '⏳' };
  function progress() { const s = steps().filter(x => x.st !== 'info'); return { done: s.filter(x => x.st === 'ok').length, total: s.length }; }
  function liteSelect() {
    const u = mem.user.lite || 'auto';
    const o = (v, l) => `<option value="${v}" ${u === v ? 'selected' : ''}>${l}</option>`;
    return `<label class="sdv-lite"><span>${T('हल्की सेटिंग', 'Light mode')}</span>
      <select data-dev="lite" class="sdv-sel">${o('auto', T('अपने-आप', 'Auto') + (u === 'auto' ? ` (${autoLite() ? T('चालू', 'on') : T('बंद', 'off')})` : ''))}${o('on', T('हमेशा चालू', 'Always on'))}${o('off', T('बंद', 'Off'))}</select></label>`;
  }
  function guideHtml() {
    const i = last || ua(), onPc = !i.isPhone && !i.isTablet, p = progress();
    const rows = steps().map(x => `<div class="sdv-row" data-step="${x.id}">
      <span class="sdv-ic sdv-${x.st}" aria-hidden="true">${ICON[x.st]}</span>
      <div class="sdv-body">
        <div class="sdv-t">${x.title}</div>
        <div class="sdv-d">${x.st === 'ok' ? (x.ok || '') : x.fix}</div>
        ${x.act ? `<button type="button" data-dev-act="${x.act[0]}" class="sdv-btn sdv-btn-sm">${x.act[1]}</button>` : ''}
      </div></div>`).join('');
    return `<div class="sdv-wrap">
      <div class="sdv-sum">${esc(summary())}</div>
      <div class="sdv-prog"><div class="sdv-bar"><span style="width:${p.total ? Math.round(p.done / p.total * 100) : 0}%"></span></div><b>${T(`${p.done}/${p.total} कदम पूरे`, `${p.done}/${p.total} steps done`)}</b></div>
      ${rows}
      ${onPc ? '' : `<div class="sdv-foot">💻 ${T('PC वाले कदम (PC Engine, ffmpeg/yt-dlp, Chrome एक्सटेंशन) बाद में PC पर ऐप खोलकर कर लें — फ़ोन पर इनकी ज़रूरत नहीं।', 'PC steps (PC Engine, ffmpeg/yt-dlp, Chrome extension) can be done later on the PC — the phone does not need them.')}</div>`}
      <div class="sdv-actions">${liteSelect()}<div class="sdv-actions-r">
        <button type="button" data-dev-act="recheck" class="sdv-btn">${T('दोबारा जाँचें', 'Check again')}</button>
        <button type="button" data-dev-act="close" class="sdv-btn sdv-btn-dark">${T('बंद करें', 'Close')}</button></div></div>
    </div>`;
  }
  function cardHtml() {
    const p = progress();
    return `<div id="ssiroDevCard" class="bento-card p-4 space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="min-w-0"><h2 class="text-sm font-bold text-ink">${T('डिवाइस और सेटअप', 'Device & setup')}</h2>
          <p class="text-[11px] text-muted leading-snug">${esc(summary())}</p></div>
        <button type="button" data-dev-act="open" class="sdv-btn sdv-btn-dark shrink-0">${T('सेटअप गाइड', 'Setup guide')} · ${p.done}/${p.total}</button>
      </div>
      <div class="sdv-prog"><div class="sdv-bar"><span style="width:${p.total ? Math.round(p.done / p.total * 100) : 0}%"></span></div></div>
      <div class="flex flex-wrap items-center justify-between gap-2">${liteSelect()}</div>
      <details class="sdv-more"><summary>${T('हल्की सेटिंग क्या करती है?', 'What does light mode do?')}</summary>
        <div>${T('कमज़ोर फ़ोन/PC पर चमकती-हिलती सजावट और धुंधले (blur) बैकग्राउंड बंद करती है, ताकि ऐप तेज़ चले। "अपने-आप" पर ऐप आपके डिवाइस (RAM, CPU, GPU, इंटरनेट) देखकर खुद तय करता है। आपका चुना विकल्प ही चलता है।', 'On weaker phones/PCs it turns off decorative motion and blurred backgrounds so the app stays fast. On "Auto" the app decides from your device (RAM, CPU, GPU, network). Your own choice always wins.')}</div></details>
      ${kind() === 'desktop' ? '' : `<details class="sdv-more"><summary>${T('PC Engine क्या है? PC बंद हो तो?', 'What is the PC Engine? What if the PC is off?')}</summary>
        <div>${T('PC Engine आपके PC पर चलने वाला छोटा हेल्पर है जो वीडियो काटना, डाउनलोड और लोकल AI करता है। PC बंद हो तब भी यह ऐप फ़ोन पर चलता है — AI, YouTube, कमेंट, प्लानर, अपलोड ऑटोपायलट सब। सिर्फ़ वीडियो फ़ाइल वाले काम PC चालू होने पर होते हैं।', 'The PC Engine is a small helper on your PC for cutting video, downloads and local AI. With the PC off the app still runs on the phone — AI, YouTube, comments, planner, Upload Autopilot. Only video-file work waits for the PC.')}</div></details>`}
    </div>`;
  }
  function paint() {
    const g = document.getElementById('ssiroDevGuide'); if (g) g.innerHTML = guideHtml();
    const c = document.getElementById('ssiroDevCard'); if (c) { const w = document.createElement('div'); w.innerHTML = cardHtml(); c.replaceWith(w.firstElementChild); }
  }
  function openGuide() {
    try { localStorage.setItem(LS_SEEN, String(Date.now())); } catch (e) {}
    if (typeof openModal !== 'function') return;
    openModal(T('सेटअप गाइड', 'Setup guide'), `<div id="ssiroDevGuide">${guideHtml()}</div>`);
    detect({ probe: true }).then(paint).catch(() => {});
  }
  function goKit(targetId) {
    try { closeModal(); } catch (e) {}
    if (!hasState() || typeof renderAll !== 'function') return;
    state.activeTab = 'autopilot'; renderAll();
    setTimeout(() => { const el = targetId && document.getElementById(targetId); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 120);
  }

  // ---------- events (delegated, installed once) ----------
  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('[data-dev-act]'); if (!b) return;
    const a = b.getAttribute('data-dev-act');
    if (a === 'open') openGuide();
    else if (a === 'close') { try { closeModal(); } catch (x) {} }
    else if (a === 'recheck') {
      const old = b.textContent; b.disabled = true; b.textContent = T('जाँच रहा है…', 'Checking…');
      try { if (typeof testAllProviders === 'function' && aiKeys().withKey && !aiKeys().working) await timeout(testAllProviders({ silent: true }), 20000, null); } catch (x) {}
      try { await detect({ probe: true }); } catch (x) {}
      paint(); try { showToast(T('जाँच पूरी', 'Check done'), 'info'); } catch (x) {}
      if (document.body.contains(b)) { b.disabled = false; b.textContent = old; }
    }
    else if (a === 'install') { try { closeModal(); } catch (x) {} document.getElementById('installPwaBtn')?.click(); }
    else if (a === 'google') goKit('googleSignInBtn');
    else if (a === 'keys') goKit('testAllProvBtn');
    else if (a === 'engine') {
      if (blockIfNoPc('PC Engine')) return;
      b.disabled = true; b.textContent = T('चालू कर रहा है…', 'Starting…');
      try { if (typeof pcStartEngine === 'function') await pcStartEngine(null); } catch (x) {}
      try { await detect({ probe: true }); } catch (x) {}
      paint();
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target; if (!t || t.getAttribute('data-dev') !== 'lite') return;
    mem.user.lite = ['on', 'off'].includes(t.value) ? t.value : 'auto'; save(); apply(); paint();
    try { showToast(liteOn() ? T('हल्की सेटिंग चालू', 'Light mode on') : T('पूरी सेटिंग चालू', 'Full mode on'), 'info'); } catch (x) {}
  });

  // ---------- styles (own classes; dark mode via the app's CSS variables) ----------
  function injectCss() {
    if (document.getElementById('ssiroDeviceCss')) return;
    const s = document.createElement('style'); s.id = 'ssiroDeviceCss';
    s.textContent = `
.sdv-wrap{display:flex;flex-direction:column;gap:.5rem;font-size:12px;color:var(--text-ink,#18181B)}
.sdv-sum{font-size:12px;font-weight:600;color:var(--text-ink,#18181B);padding:.55rem .7rem;border-radius:.75rem;background:var(--bg-subtle,#F7F6F2);border:1px solid var(--border-warm,#E7E5DF);line-height:1.45}
.sdv-prog{display:flex;align-items:center;gap:.5rem;font-size:11px;color:var(--text-muted,#64625D)}
.sdv-bar{flex:1;height:6px;border-radius:999px;background:var(--border-warm,#E7E5DF);overflow:hidden}
.sdv-bar span{display:block;height:100%;background:#10B981;border-radius:999px}
.sdv-row{display:flex;gap:.6rem;align-items:flex-start;padding:.6rem .65rem;border-radius:.8rem;border:1px solid var(--border-warm,#E7E5DF);background:var(--bg-surface,#fff)}
.sdv-ic{flex:0 0 1.75rem;height:1.75rem;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:.85rem;line-height:1}
.sdv-ok{background:#ECFDF5}.sdv-warn{background:#FFFBEB}.sdv-bad{background:#FEF2F2}.sdv-info{background:#F0F9FF}.sdv-wait{background:#F5F5F4}
.sdv-body{min-width:0;flex:1}
.sdv-t{font-size:12.5px;font-weight:700;color:var(--text-ink,#18181B);line-height:1.35}
.sdv-d{font-size:11.5px;color:var(--text-muted,#64625D);line-height:1.5;margin-top:.15rem;overflow-wrap:anywhere}
.sdv-d code,.sdv-notice code{font-size:10.5px;padding:.05rem .3rem;border-radius:.3rem;background:var(--bg-subtle,#F7F6F2);border:1px solid var(--border-warm,#E7E5DF);color:var(--text-ink,#18181B)}
.sdv-btn{display:inline-flex;align-items:center;justify-content:center;min-height:34px;padding:.35rem .8rem;border-radius:.7rem;font-size:11.5px;font-weight:700;border:1px solid var(--border-warm,#E7E5DF);background:var(--bg-surface,#fff);color:var(--text-ink,#18181B);cursor:pointer}
.sdv-btn:hover{background:var(--bg-hover,#EFECE5)}.sdv-btn:disabled{opacity:.6;cursor:default}
.sdv-btn-sm{min-height:30px;margin-top:.4rem;padding:.25rem .7rem;font-size:11px}
.sdv-btn-dark{background:#18181B;color:#fff;border-color:#18181B}.sdv-btn-dark:hover{background:#27272A}
.sdv-foot{font-size:11.5px;line-height:1.5;padding:.55rem .7rem;border-radius:.75rem;background:#F0F9FF;color:#075985;border:1px solid #BAE6FD}
.sdv-actions{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.5rem;padding-top:.25rem}
.sdv-actions-r{display:flex;gap:.4rem;margin-left:auto}
.sdv-lite{display:inline-flex;align-items:center;gap:.4rem;font-size:11.5px;font-weight:600;color:var(--text-ink,#18181B)}
.sdv-sel{min-height:32px;padding:.2rem .5rem;border-radius:.6rem;border:1px solid var(--border-warm,#E7E5DF);background:var(--bg-surface,#fff);color:var(--text-ink,#18181B);font-size:11.5px}
.sdv-more{font-size:11.5px;color:var(--text-muted,#64625D);line-height:1.5}
.sdv-more summary{cursor:pointer;font-weight:600;color:var(--text-ink,#18181B);padding:.2rem 0}
.sdv-more>div{margin-top:.3rem}
.sdv-notice{display:flex;flex-direction:column;gap:.35rem;padding:.7rem .8rem;border-radius:.8rem;background:#FFFBEB;border:1px solid #FDE68A;color:#78350F;font-size:11.5px;line-height:1.5}
.sdv-notice-t{font-size:12.5px;font-weight:700}
.sdv-notice-ok{color:#065F46}
.sdv-notice .sdv-more,.sdv-notice .sdv-more summary{color:inherit}
body.dark-mode .sdv-ok{background:rgba(16,185,129,.18)}body.dark-mode .sdv-warn{background:rgba(245,158,11,.18)}body.dark-mode .sdv-bad{background:rgba(239,68,68,.18)}body.dark-mode .sdv-info{background:rgba(56,189,248,.16)}body.dark-mode .sdv-wait{background:rgba(148,163,184,.16)}
body.dark-mode .sdv-bar span{background:#34D399}
body.dark-mode .sdv-btn-dark{background:#F4F4F5;color:#18181B;border-color:#F4F4F5}body.dark-mode .sdv-btn-dark:hover{background:#E4E4E7}
body.dark-mode .sdv-foot{background:rgba(56,189,248,.12);color:#BAE6FD;border-color:rgba(56,189,248,.35)}
body.dark-mode .sdv-notice{background:rgba(245,158,11,.14);border-color:rgba(245,158,11,.4);color:#FDE68A}
body.dark-mode .sdv-notice-ok{color:#6EE7B7}
@media (max-width:420px){.sdv-actions{flex-direction:column;align-items:stretch}.sdv-actions-r{margin-left:0}.sdv-actions-r .sdv-btn{flex:1}}
body.ssiro-lite .pulse-dot,body.ssiro-lite .animate-pulse{animation:none!important}
body.ssiro-lite [class*="backdrop-blur"]{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
body.ssiro-reduce-motion *:not(.animate-spin):not(.spin){animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}`;
    (document.head || document.documentElement).appendChild(s);
  }

  // ---------- first run: show the guide once per device ----------
  function autoShow() {
    let seen = ''; try { seen = localStorage.getItem(LS_SEEN) || ''; } catch (e) { seen = '1'; }
    if (seen || /[?&]preview=1/.test(location.search)) return;
    let tries = 0;
    const tick = () => {
      if (++tries > 120) return; // give up after ~8 min (e.g. never signed in)
      const locked = document.documentElement.classList.contains('ssiro-auth-locked');
      const mb = document.getElementById('modalBackdrop'), modalOpen = mb && !mb.classList.contains('hidden');
      if (!window.__tabReady || locked || modalOpen || typeof openModal !== 'function') { setTimeout(tick, 4000); return; }
      openGuide();
    };
    setTimeout(tick, 5000);
  }

  function start() {
    injectCss(); apply();
    setTimeout(() => detect().catch(() => {}), 2500);
    setTimeout(() => detect().then(paint).catch(() => {}), 25000); // after the start-up PC Engine auto-connect
    window.addEventListener('online', () => { if (last) { last.online = true; apply(); } });
    window.addEventListener('offline', () => { if (last) { last.online = false; apply(); } });
    try { matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', apply); } catch (e) {}
    autoShow();
  }

  window.SSIRO_Device = { detect, tier: () => tier(), info: () => last, kind, apply, liteOn, needsPc, pcOnlyNotice, showPcOnly, blockIfNoPc,
    skipLocalProbe, pickOllamaModel, openGuide, guideHtml, cardHtml, paint, steps, summary };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
