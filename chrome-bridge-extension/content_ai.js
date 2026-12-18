(async function () {
  const host = location.hostname;
  const isGemini = host.includes('gemini.google.com');
  const isChatGPT = host.includes('chatgpt.com') || host.includes('chat.openai.com');
  if (!isGemini && !isChatGPT) return;

  const { ssiroPendingDispatch: payload } = await chrome.storage.local.get('ssiroPendingDispatch');
  if (!payload || !payload.prompt || Date.now() - (payload.ts || 0) > 120000) return;
  if ((isGemini && payload.target !== 'gemini') || (isChatGPT && payload.target !== 'chatgpt')) return;

  await chrome.storage.local.remove('ssiroPendingDispatch');

  const waitForEl = (selectors, timeoutMs = 12000) => new Promise((resolve) => {
    const start = Date.now();
    const check = () => {
      for (const s of selectors) {
        const el = document.querySelector(s);
        if (el) { resolve(el); return; }
      }
      if (Date.now() - start >= timeoutMs) { resolve(null); return; }
      setTimeout(check, 350);
    };
    check();
  });

  // 1. Inject Prompt into Editor
  const editor = await waitForEl([
    '#prompt-textarea',
    'div.ProseMirror[contenteditable="true"]',
    'rich-textarea div[contenteditable="true"]',
    'div[contenteditable="true"][role="textbox"]',
    'textarea'
  ]);
  if (editor) {
    editor.focus();
    if (editor.tagName === 'TEXTAREA') {
      editor.value = payload.prompt;
      editor.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      editor.textContent = payload.prompt;
      editor.dispatchEvent(new InputEvent('input', { bubbles: true, data: payload.prompt }));
    }
  }

  // 2. Attach Reference Images as real File objects via DataTransfer -> file input or paste event
  const files = (payload.images || []).map((dUrl, i) => {
    try {
      const [meta, b64] = String(dUrl).split(',');
      const mime = (meta?.match(/data:(.*?);/) || [])[1] || 'image/jpeg';
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k);
      return new File([arr], `ssiro_ref_${i + 1}.${mime.includes('png') ? 'png' : 'jpg'}`, { type: mime });
    } catch (e) { return null; }
  }).filter(Boolean);

  if (files.length) {
    const dt = new DataTransfer();
    files.forEach(f => dt.items.add(f));
    const fileInput = document.querySelector('input[type="file"]') || await waitForEl(['input[type="file"]'], 4000);
    if (fileInput) {
      fileInput.files = dt.files;
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (editor && !fileInput) {
      for (const f of files) {
        const singleDt = new DataTransfer();
        singleDt.items.add(f);
        editor.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: singleDt }));
      }
    }
  }
})();
