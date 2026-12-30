// Only the AI sites' own image hosts may be fetched (with cookies) on a content script's behalf
const SSIRO_IMG_HOSTS = ['googleusercontent.com', 'oaiusercontent.com', 'openai.com', 'chatgpt.com', 'gstatic.com'];
function ssiroImgUrlAllowed(raw) {
  try {
    const u = new URL(String(raw || ''));
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    return SSIRO_IMG_HOSTS.some(d => h === d || h.endsWith('.' + d));
  } catch (e) {
    return false;
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== 'SSIRO_FETCH_IMG' || !msg.url) return;
  if (!ssiroImgUrlAllowed(msg.url)) { sendResponse({ ok: false, error: 'URL not allowed' }); return; }
  fetch(msg.url, { credentials: 'include' })
    .then(r => r.blob())
    .then(blob => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result || '')); fr.readAsDataURL(blob); }))
    .then(d => sendResponse({ ok: true, dataUrl: d }))
    .catch(e => sendResponse({ ok: false, error: String(e) }));
  return true;
});

// v5.0: the extension opens the ChatGPT / Gemini tab itself and remembers which tab a job belongs to.
// Before, every open ChatGPT tab answered, so an older background tab took the prompt and the new tab stayed empty.
const SSIRO_SITES = { chatgpt: 'https://chatgpt.com/', gemini: 'https://gemini.google.com/app' };
const SSIRO_HOSTS = { chatgpt: ['chatgpt.com', 'chat.openai.com'], gemini: ['gemini.google.com'] };
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'SSIRO_WHO') { sendResponse({ tab: sender.tab?.id ?? null }); return; }
  if (msg?.type !== 'SSIRO_OPEN' || !SSIRO_SITES[msg.target] || !sender.tab) return;
  (async () => {
    const key = `ssiro_last_tab_${msg.target}`;
    if (msg.sameChat) { // a correction goes into the chat that made the picture
      const last = (await chrome.storage.local.get([key]))[key];
      const t = last ? await chrome.tabs.get(last).catch(() => null) : null;
      let host = ''; try { host = new URL(t?.url || '').hostname; } catch (e) {}
      if (t && SSIRO_HOSTS[msg.target].includes(host)) { sendResponse({ tab: t.id }); return; }
    }
    const t = await chrome.tabs.create({ url: SSIRO_SITES[msg.target], active: !msg.sameChat, windowId: sender.tab.windowId, openerTabId: sender.tab.id });
    await chrome.storage.local.set({ [key]: t.id });
    sendResponse({ tab: t.id });
  })().catch(() => sendResponse({ tab: null }));
  return true;
});
