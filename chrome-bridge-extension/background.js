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
