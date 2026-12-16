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
