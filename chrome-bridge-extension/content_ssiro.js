document.documentElement.dataset.ssiroBridge = '1';

window.addEventListener('message', (event) => {
  if (event.source !== window || !event.data) return;
  const d = event.data;
  if (d.type === 'SSIRO_DISPATCH_AI' || d.type === 'SSIRO_CHATGPT_SEND' || d.type === 'SSIRO_GEMINI_SEND') {
    const target = d.target || (d.type === 'SSIRO_GEMINI_SEND' ? 'gemini' : 'chatgpt');
    chrome.runtime.sendMessage({
      type: 'SSIRO_STORE_DISPATCH',
      target,
      prompt: d.prompt || '',
      images: d.images || []
    });
  }
});
