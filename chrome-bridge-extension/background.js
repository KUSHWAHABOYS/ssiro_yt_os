chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'SSIRO_STORE_DISPATCH') {
    chrome.storage.local.set({
      ssiroPendingDispatch: {
        target: msg.target || 'chatgpt',
        prompt: String(msg.prompt || ''),
        images: Array.isArray(msg.images) ? msg.images.slice(0, 10) : [],
        ts: Date.now()
      }
    }, () => sendResponse({ ok: true }));
    return true;
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== 'SSIRO_FETCH_IMG' || !msg.url) return;
  fetch(msg.url, { credentials: 'include' })
    .then(r => r.blob())
    .then(blob => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result || '')); fr.readAsDataURL(blob); }))
    .then(d => sendResponse({ ok: true, dataUrl: d }))
    .catch(e => sendResponse({ ok: false, error: String(e) }));
  return true;
});
