document.documentElement.dataset.ssiroBridge = '1';
document.documentElement.dataset.ssiroBridgeVersion = '5.0';
(function () {
  function isExtensionAlive() {
    try {
      return Boolean(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id && chrome.storage && chrome.storage.local);
    } catch (e) {
      return false;
    }
  }

  const ask = (m) => new Promise((res) => { try { chrome.runtime.sendMessage(m, (r) => { void chrome.runtime.lastError; res(r || {}); }); } catch (e) { res({}); } });
  let myTab = null;
  const whoAmI = async () => { if (myTab === null) myTab = (await ask({ type: 'SSIRO_WHO' })).tab ?? null; return myTab; };

  async function relayReturnedThumbs() {
    if (!isExtensionAlive()) return;
    const me = await whoAmI();
    try {
      chrome.storage.local.get(['ssiro_returned_thumbs'], (res) => {
        if (!isExtensionAlive() || chrome.runtime.lastError) return;
        const every = Array.isArray(res?.ssiro_returned_thumbs) ? res.ssiro_returned_thumbs : [];
        // v5.0: a picture goes back only to the page that asked for it (YT OS, YT SEO and the desktop app can all be open)
        const mine = (t) => !t?.to || !me || t.to === me || Date.now() - Number(t.ts || 0) > 15 * 60 * 1000;
        const all = every.filter(mine), rest = every.filter(t => !mine(t));
        if (!all.length) return;
        // only images made in the last 15 minutes; older ones are dropped so they never fill later thumbnail slots
        const now = Date.now();
        const thumbs = all.filter(t => t && Number(t.ts) > 0 && now - Number(t.ts) <= 15 * 60 * 1000 && now - Number(t.ts) >= -60 * 1000).slice(-6);
        if (rest.length) chrome.storage.local.set({ ssiro_returned_thumbs: rest }); else chrome.storage.local.remove(['ssiro_returned_thumbs']);
        if (!thumbs.length) return;
        window.postMessage({ type: 'SSIRO_RETURN_THUMBNAILS', images: thumbs, ts: now }, '*');
      });
    } catch (e) {}
  }

  // The app asks "are you there?" before sending; only a live extension answers (an old tab after an extension reload stays silent)
  const ack = (ok, kind) => { try { window.postMessage({ type: 'SSIRO_BRIDGE_ACK', ok, kind, version: '5.0', ts: Date.now() }, '*'); } catch (e) {} };
  // One job = prompt + pictures + the tab it is meant for (null: the page opens the tab itself, as older pages do)
  const setLocal = (o) => new Promise((res) => chrome.storage.local.set(o, () => res(!chrome.runtime.lastError)));
  async function sendJob(d) {
    const tgt = d.type === 'SSIRO_GEMINI_SEND' ? 'gemini' : 'chatgpt';
    const pre = tgt === 'gemini' ? 'ssiro_gemini' : 'ssiro_pending';
    const imgs = Array.isArray(d.images) ? d.images.filter(Boolean).slice(0, 10) : [];
    const from = await whoAmI();
    await new Promise((res) => chrome.storage.local.remove([tgt === 'gemini' ? 'ssiro_gemini_queue' : 'ssiro_chatgpt_queue', `${pre}_prompt`, `${pre}_images`, `${pre}_ts`, `${pre}_return`, `${pre}_tab`, `${pre}_from`], () => res()));
    let tab = null;
    if (d.openTab || d.sameChat) {
      tab = (await ask({ type: 'SSIRO_OPEN', target: tgt, sameChat: Boolean(d.sameChat) })).tab ?? null;
      if (!tab) { ack(false, tgt); return; }
    }
    const job = { [`${pre}_prompt`]: d.prompt, [`${pre}_images`]: imgs, [`${pre}_return`]: d.returnImages ? { code: String(d.code || '').slice(0, 12) } : null, [`${pre}_ts`]: Date.now(), [`${pre}_tab`]: tab, [`${pre}_from`]: from };
    ack(await setLocal(job), tgt);
  }
  window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data || !isExtensionAlive()) return;
    if (event.data.type === 'SSIRO_BRIDGE_PING') { try { window.postMessage({ type: 'SSIRO_BRIDGE_PONG', version: '5.0', nonce: event.data.nonce || '' }, '*'); } catch (e) {} return; }
    try {
      if (event.data.type === 'SSIRO_DISPATCH_AI' && typeof event.data.prompt === 'string') {
        const tgt = event.data.target === 'gemini' ? 'gemini' : 'chatgpt';
        const imgs = Array.isArray(event.data.images) ? event.data.images.filter(Boolean).slice(0, 10) : [];
        if (tgt === 'gemini') {
          chrome.storage.local.remove(['ssiro_gemini_queue'], () => {
            chrome.storage.local.set({ ssiro_gemini_prompt: event.data.prompt, ssiro_gemini_images: imgs, ssiro_gemini_ts: Date.now() });
          });
        } else {
          chrome.storage.local.remove(['ssiro_chatgpt_queue'], () => {
            chrome.storage.local.set({ ssiro_pending_prompt: event.data.prompt, ssiro_pending_images: imgs, ssiro_pending_ts: Date.now() });
          });
        }
      }
      if ((event.data.type === 'SSIRO_CHATGPT_SEND' || event.data.type === 'SSIRO_GEMINI_SEND') && typeof event.data.prompt === 'string') sendJob(event.data);
      if (event.data.type === 'SSIRO_CHATGPT_BATCH' && Array.isArray(event.data.prompts)) {
        const imgs = Array.isArray(event.data.images) ? event.data.images.filter(Boolean).slice(0, 10) : [];
        chrome.storage.local.remove(['ssiro_pending_prompt', 'ssiro_pending_images', 'ssiro_pending_ts'], () => {
          chrome.storage.local.set({
            ssiro_chatgpt_queue: { prompts: event.data.prompts.slice(0, 3), images: imgs, index: 0, ts: Date.now() }
          }, () => {
            if (chrome.runtime.lastError) {
              chrome.storage.local.set({
                ssiro_chatgpt_queue: { prompts: event.data.prompts.slice(0, 3), images: imgs.slice(0, 2), index: 0, ts: Date.now() }
              });
            }
          });
        });
      }
      if (event.data.type === 'SSIRO_GEMINI_BATCH' && Array.isArray(event.data.prompts)) {
        const imgs = Array.isArray(event.data.images) ? event.data.images.filter(Boolean).slice(0, 10) : [];
        chrome.storage.local.remove(['ssiro_gemini_prompt', 'ssiro_gemini_images', 'ssiro_gemini_ts'], () => {
          chrome.storage.local.set({
            ssiro_gemini_queue: { prompts: event.data.prompts.slice(0, 3), images: imgs, index: 0, ts: Date.now() }
          }, () => {
            if (chrome.runtime.lastError) {
              chrome.storage.local.set({
                ssiro_gemini_queue: { prompts: event.data.prompts.slice(0, 3), images: imgs.slice(0, 2), index: 0, ts: Date.now() }
              });
            }
          });
        });
      }
    } catch (e) {}
  });

  if (isExtensionAlive()) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.ssiro_returned_thumbs && changes.ssiro_returned_thumbs.newValue) {
        relayReturnedThumbs();
      }
      // v4.0: what happened in the ChatGPT / Gemini tab (photos attached, prompt length, sent) goes back to the app
      const r = area === 'local' && changes.ssiro_send_result && changes.ssiro_send_result.newValue;
      if (r && Date.now() - Number(r.ts || 0) < 120000 && (!r.to || !myTab || r.to === myTab)) { try { window.postMessage({ type: 'SSIRO_SEND_RESULT', ...r }, '*'); } catch (e) {} }
    });
    whoAmI();
    window.addEventListener('focus', relayReturnedThumbs);
    setTimeout(relayReturnedThumbs, 600);
  }
})();

