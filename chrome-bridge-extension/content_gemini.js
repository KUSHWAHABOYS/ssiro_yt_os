(function () {
  let lastHandledTs = 0;
  let jobFrom = null; // the SSIRO page this job came from: results go back there only
  let myTab = null;
  const whoAmI = () => new Promise((res) => { if (myTab !== null) return res(myTab); try { chrome.runtime.sendMessage({ type: 'SSIRO_WHO' }, (r) => { void chrome.runtime.lastError; myTab = r?.tab ?? null; res(myTab); }); } catch (e) { res(null); } });
  let queueRunning = false;

  function isAlive() {
    try { return Boolean(chrome && chrome.runtime && chrome.runtime.id); } catch (e) { return false; }
  }

  function showBridgeBadge(msg, isDone) {
    try {
      let el = document.getElementById('ssiro-bridge-toast');
      if (!el) {
        el = document.createElement('div');
        el.id = 'ssiro-bridge-toast';
        el.style.cssText = 'position:fixed;top:14px;right:14px;z-index:999999;padding:8px 14px;border-radius:10px;background:#0f172a;color:#fbbf24;border:1px solid #f59e0b;font:700 12px/1.3 sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.45);transition:opacity .3s;';
        document.body.appendChild(el);
      }
      el.textContent = msg;
      el.style.opacity = '1';
      if (isDone) setTimeout(() => { if (el) el.style.opacity = '0'; }, 4000);
    } catch (e) {}
  }

  function dataUrlToFile(dataUrl, idx) {
    try {
      const [meta, b64] = dataUrl.split(',');
      const mime = (meta.match(/data:(.*?);/) || [])[1] || 'image/jpeg';
      const named = (meta.match(/;name=([^;]+)/) || [])[1] || '';
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      if (!mime.startsWith('image/')) return null; // v4.0: only pictures (a font file made the whole upload fail)
      const ext = mime.includes('png') ? 'png' : 'jpg';
      return new File([arr], `ssiro_ref_${idx + 1}.${ext}`, { type: mime });
    } catch (e) { return null; }
  }

  function findGeminiEditor() {
    return (
      document.querySelector('rich-textarea .ql-editor[contenteditable="true"]') ||
      document.querySelector('rich-textarea div[contenteditable="true"]') ||
      document.querySelector('div.ql-editor[contenteditable="true"]') ||
      document.querySelector('div[contenteditable="true"][role="textbox"]') ||
      document.querySelector('div[contenteditable="true"]')
    );
  }

  function insertTextClean(editor, text) {
    if (!editor) return false;
    editor.focus();
    try {
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(editor);
      sel.removeAllRanges();
      sel.addRange(range);
      if (document.execCommand('insertText', false, text) && (editor.innerText || '').trim().length >= Math.min(15, text.length)) {
        editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
        return true;
      }
    } catch (e) {}
    try {
      const dt = new DataTransfer();
      dt.setData('text/plain', text);
      editor.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
      if ((editor.innerText || '').trim().length >= Math.min(15, text.length)) {
        editor.dispatchEvent(new InputEvent('input', { bubbles: true, data: text }));
        return true;
      }
    } catch (e) {}
    try {
      editor.innerHTML = '';
      text.split('\n').forEach((line) => {
        const p = document.createElement('p');
        if (line) p.textContent = line;
        else p.appendChild(document.createElement('br'));
        editor.appendChild(p);
      });
      editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
      editor.dispatchEvent(new Event('change', { bubbles: true }));
      editor.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: ' ' }));
      return (editor.innerText || '').trim().length > 0;
    } catch (e) { return false; }
  }

  
  // ---- SSIRO v3.4 robust attach helpers ----
  function ssiroPickFileInput() {
    const all = Array.from(document.querySelectorAll('input[type="file"]')).filter(i => !i.disabled && !i.webkitdirectory && !i.hasAttribute('webkitdirectory'));
    return all.find(i => /image/i.test(i.accept || '')) || all.find(i => !i.accept) || all[0] || null;
  }
  function ssiroAttachCount() {
    let n = document.querySelectorAll('img[src^="blob:"], [alt*="ssiro_ref_"], [aria-label*="ssiro_ref_"], [title*="ssiro_ref_"]').length;
    n += (document.body.innerText.match(/ssiro_ref_|brand_font_/g) || []).length;
    return n;
  }
  function ssiroSetInput(input, files) {
    const dt = new DataTransfer();
    files.forEach(f => dt.items.add(f));
    input.files = dt.files;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function ssiroDrop(target, files) {
    const dt = new DataTransfer();
    files.forEach(f => dt.items.add(f));
    ['dragenter', 'dragover', 'drop'].forEach(type => {
      target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
    });
  }
  function ssiroPaste(target, files) {
    files.forEach((f, idx) => setTimeout(() => {
      const dt = new DataTransfer();
      dt.items.add(f);
      target.focus();
      target.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
    }, idx * 400));
  }
  function ssiroAttachRobust(findEditor, editor, files) {
    if (!files || !files.length) return 0;
    const base = ssiroAttachCount();
    const input = ssiroPickFileInput();
    if (input) { try { ssiroSetInput(input, files); } catch (e) {} }
    setTimeout(() => {
      if (ssiroAttachCount() > base) return;
      const ed = findEditor() || editor;
      if (!ed) return;
      const zone = ed.closest('form') || ed.parentElement || ed;
      try { ssiroDrop(zone, files); } catch (e) {}
      setTimeout(() => {
        if (ssiroAttachCount() > base) return;
        try { ssiroPaste(ed, files); } catch (e) {}
      }, 1500);
    }, 1800);
    return files.length;
  }

  function attachFilesToGemini(editor, files) {
    return ssiroAttachRobust(findGeminiEditor, editor, files);
  }

  function findGeminiSendBtn() {
    return (
      document.querySelector('button[aria-label*="Send"]') ||
      document.querySelector('button[aria-label*="Submit"]') ||
      document.querySelector('button[aria-label*="भेजें"]') ||
      document.querySelector('button[data-test-id="send-button"]') ||
      document.querySelector('button.send-button') ||
      Array.from(document.querySelectorAll('button')).find(b => b.querySelector('mat-icon[fonticon="send"], mat-icon[data-mat-icon-name="send"]'))
    );
  }


  // v4.0: how much of the prompt really sits in the chat box, and a report back to SSIRO
  const ssiroBare = (t) => String(t || '').replace(/\s+/g, '');
  function ssiroBoxLen() { const ed = findGeminiEditor(); return ed ? ssiroBare(ed.value || ed.innerText || '').length : 0; }
  function ssiroFormImgs() { const ed = findGeminiEditor(); const zone = ed && (ed.closest('form') || ed.closest('fieldset') || ed.parentElement?.parentElement?.parentElement); return zone ? zone.querySelectorAll('img').length : 0; }
  function ssiroReport(r) { try { if (isAlive()) chrome.storage.local.set({ ssiro_send_result: { target: 'gemini', ...r, to: jobFrom, ts: Date.now() } }); } catch (e) {} }
  function ssiroEnsureFullPrompt(prompt) {
    const want = ssiroBare(prompt).length;
    if (ssiroBoxLen() >= want * 0.9) return;
    const ed = findGeminiEditor();
    if (!ed) return;
    try { if (ed.tagName !== 'TEXTAREA') ed.innerHTML = ''; } catch (e) {}
    insertTextClean(ed, prompt);
  }
  function waitAndClickSend(prompt, attemptsLeft, onSent) {
    ssiroEnsureFullPrompt(prompt);
    const sendBtn = findGeminiSendBtn();
    if (sendBtn && !sendBtn.disabled && sendBtn.getAttribute('aria-disabled') !== 'true') {
      const inBox = ssiroBoxLen();
      sendBtn.click();
      if (window.__ssiroJob) { ssiroReport({ ...window.__ssiroJob, inBox, sent: true }); window.__ssiroJob = null; }
      showBridgeBadge('✅ SSIRO: Prompt & Photos Sent!', true);
      if (onSent) onSent();
      return;
    }
    if (attemptsLeft > 0) {
      setTimeout(() => waitAndClickSend(prompt, attemptsLeft - 1, onSent), 500);
    } else {
      if (window.__ssiroJob) { ssiroReport({ ...window.__ssiroJob, inBox: ssiroBoxLen(), sent: false }); window.__ssiroJob = null; }
      showBridgeBadge('⚠️ SSIRO: Ready — click Send manually!', true);
    }
  }

  function getGeneratedImages() {
    return Array.from(document.querySelectorAll('model-response img, response-container img, generated-image img')).filter(im =>
      im.complete && (im.naturalWidth || 0) >= 256 && !im.closest('rich-textarea') && !im.closest('user-query') && !im.closest('[data-message-author-role="user"]') && !im.closest('[data-turn="user"], user-query-content, .user-query-container, uploader-file-preview')
    );
  }

  async function captureImgToDataUrl(imgEl) {
    const reencode = (d) => new Promise((res) => {
      if (!/^data:image\//.test(d || '')) return res('');
      const im = new Image();
      im.onload = () => {
        try {
          const sc = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight));
          const c = document.createElement('canvas');
          c.width = Math.round(im.naturalWidth * sc); c.height = Math.round(im.naturalHeight * sc);
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.9));
        } catch (e) { res(d); }
      };
      im.onerror = () => res(d);
      im.src = d;
    });
    const url = imgEl.currentSrc || imgEl.src;
    try {
      const c = document.createElement('canvas');
      c.width = imgEl.naturalWidth || 1280; c.height = imgEl.naturalHeight || 720;
      c.getContext('2d').drawImage(imgEl, 0, 0);
      const d = c.toDataURL('image/jpeg', 0.9);
      if (d.length > 2000) return await reencode(d);
    } catch (e) {}
    try {
      const blob = await (await fetch(url, { credentials: 'include' })).blob();
      const d = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result || '')); r.readAsDataURL(blob); });
      const out = await reencode(d); if (out) return out;
    } catch (e) {}
    try {
      const resp = await new Promise((res) => chrome.runtime.sendMessage({ type: 'SSIRO_FETCH_IMG', url }, res));
      if (resp?.ok) { const out = await reencode(resp.dataUrl); if (out) return out; }
    } catch (e) {}
    return '';
  }

  function pushThumbToStudio(label, dataUrl) {
    if (!isAlive() || !dataUrl) return;
    chrome.storage.local.get(['ssiro_returned_thumbs'], (res) => {
      const arr = Array.isArray(res?.ssiro_returned_thumbs) ? res.ssiro_returned_thumbs : [];
      arr.push({ label, dataUrl, source: 'gemini', to: jobFrom, ts: Date.now() });
      chrome.storage.local.set({ ssiro_returned_thumbs: arr.slice(-6) });
    });
  }

  // Watch the reply for newly generated images; each finished one goes back to SSIRO (up to `want`).
  function watchAndReturn(before, labelBase, want, onDone) {
    let polls = 0, sent = 0, busy = false, idle = 0;
    const seen = new Map();
    const iv = setInterval(async () => {
      if (busy) return;
      polls += 1;
      const fresh = getGeneratedImages().filter(im => !before.has(im) && !im.dataset.ssiroReturned);
      idle = fresh.length ? 0 : idle + 1;
      busy = true;
      for (const im of fresh) {
        if (sent >= want) break;
        const src = im.currentSrc || im.src;
        const st = seen.get(im);
        if (!st || st.src !== src || st.w !== im.naturalWidth) { seen.set(im, { src, w: im.naturalWidth, n: 0 }); continue; }
        if (++st.n < 2) continue; // unchanged for two checks = finished rendering
        im.dataset.ssiroReturned = '1';
        const dUrl = await captureImgToDataUrl(im);
        if (dUrl) {
          sent += 1;
          pushThumbToStudio(`${labelBase}${sent > 1 ? '_' + sent : ''}.jpg`, dUrl);
          showBridgeBadge(`📥 SSIRO: thumbnail ${sent} sent back`, true);
        }
      }
      busy = false;
      if (sent >= want || polls >= 130 || (sent > 0 && idle >= 8)) {
        clearInterval(iv);
        if (!sent) showBridgeBadge('⚠️ SSIRO: no image found — use 📥 on the picture', true);
        if (onDone) onDone(sent);
      }
    }, 2500);
  }

  function injectReturnButtons() {
    if (globalThis.chrome?.runtime?.id === 'ssiro-exe') return; // the desktop panel has its own button on the board
    getGeneratedImages().forEach((im) => {
      if (im.dataset.ssiroBtnBound) return;
      im.dataset.ssiroBtnBound = '1';
      const parent = im.parentElement;
      if (!parent) return;
      if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '📥 Send to YT-SEO CTR';
      btn.style.cssText = 'position:absolute;bottom:10px;right:10px;z-index:9999;padding:6px 10px;border-radius:8px;background:#10b981;color:#0f172a;font:700 11px/1.2 sans-serif;border:none;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.45);';
      btn.onclick = async (ev) => {
        ev.preventDefault(); ev.stopPropagation();
        btn.textContent = '⏳ Sending...';
        const dUrl = await captureImgToDataUrl(im);
        if (dUrl) {
          pushThumbToStudio('Gemini_Thumbnail.jpg', dUrl);
          btn.textContent = '✅ Sent to YT-SEO!';
        } else {
          btn.textContent = '⚠️ Save & Upload Manually';
        }
      };
      parent.appendChild(btn);
    });
  }

  function runBatchQueue(q) {
    if (queueRunning || !q || !Array.isArray(q.prompts) || q.index >= q.prompts.length) return;
    if (Date.now() - (q.ts || 0) > 600000) {
      chrome.storage.local.remove(['ssiro_gemini_queue']);
      return;
    }
    const editor = findGeminiEditor();
    if (!editor) { setTimeout(() => runBatchQueue(q), 800); return; }
    queueRunning = true;
    const item = q.prompts[q.index];
    const before = new Set(getGeneratedImages());
    const files = (q.index === 0 && Array.isArray(q.images))
      ? q.images.map((d, i) => dataUrlToFile(d, i)).filter(Boolean)
      : [];

    showBridgeBadge(`⚡ SSIRO Batch ${q.index + 1}/${q.prompts.length} (${files.length} photos)...`, false);
    insertTextClean(editor, item.text);
    attachFilesToGemini(editor, files);
    const sendDelay = files.length ? (files.length * 800 + 4500) : 600;
    setTimeout(() => {
      waitAndClickSend(item.text, 40, () => {
        watchAndReturn(before, `Gemini_${item.code || ('V' + (q.index + 1))}`, 1, () => {
          const nextIdx = q.index + 1;
          queueRunning = false;
          if (nextIdx < q.prompts.length) {
            const updated = { ...q, index: nextIdx, ts: Date.now() };
            chrome.storage.local.set({ ssiro_gemini_queue: updated }, () => setTimeout(() => runBatchQueue(updated), 2400));
          } else {
            chrome.storage.local.remove(['ssiro_gemini_queue']);
          }
        });
      });
    }, sendDelay);
  }

  function tryInsertAndSend(prompt, images, ts, ret, from, mineOnly, tries = 0) {
    if (!prompt || !ts || ts <= lastHandledTs) return;
    // a job made for this very tab may wait for a sign-in; one without a tab is only good for two minutes
    if (Date.now() - ts > (mineOnly ? 600000 : 120000)) return;
    const editor = findGeminiEditor();
    if (!editor) {
      if (tries === 60) { jobFrom = from; ssiroReport({ files: (images || []).length, attached: 0, promptLen: 0, inBox: 0, sent: false, why: 'no_box' }); }
      setTimeout(() => tryInsertAndSend(prompt, images, ts, ret, from, mineOnly, tries + 1), 600); return;
    }
    lastHandledTs = ts; jobFrom = from || null;
    chrome.storage.local.remove(['ssiro_gemini_prompt', 'ssiro_gemini_images', 'ssiro_gemini_ts', 'ssiro_gemini_return', 'ssiro_gemini_tab', 'ssiro_gemini_from']);
    const validFiles = Array.isArray(images) ? images.map((d, i) => dataUrlToFile(d, i)).filter(Boolean) : [];
    const before = new Set(getGeneratedImages());
    showBridgeBadge(`⚡ SSIRO: Inserting prompt & ${validFiles.length} photos...`, false);
    insertTextClean(editor, prompt);
    attachFilesToGemini(editor, validFiles);
    const imgBase = ssiroFormImgs();
    window.__ssiroJob = { files: validFiles.length, promptLen: ssiroBare(prompt).length, attached: validFiles.length };
    const sendDelay = validFiles.length ? (validFiles.length * 800 + 4500) : 550;
    if (validFiles.length) setTimeout(() => { if (window.__ssiroJob) window.__ssiroJob.attached = Math.min(validFiles.length, Math.max(0, ssiroFormImgs() - imgBase)) || (ssiroAttachCount() > 0 ? validFiles.length : 0); }, sendDelay - 200);
    setTimeout(() => waitAndClickSend(prompt, 40, ret ? () => watchAndReturn(before, `Gemini_${ret.code || 'Thumbnail'}`, 3, null) : null), sendDelay);
  }

  // Which tab takes the job: the one it was made for. Without a named tab (YT SEO, older pages) the freshly opened tab goes first;
  // a tab that was open long before waits, and only steps in when nobody else took it.
  async function takeJob(res, ts) {
    const want = res.ssiro_gemini_tab ?? null, from = res.ssiro_gemini_from ?? null;
    const run = () => tryInsertAndSend(res.ssiro_gemini_prompt, res.ssiro_gemini_images || [], ts, res.ssiro_gemini_return || null, from, want !== null);
    if (want !== null) { if ((await whoAmI()) === want) run(); return; }
    if (performance.timeOrigin > ts - 3000 || (document.visibilityState === 'visible' && performance.timeOrigin > ts - 20000)) { run(); return; }
    if (ts <= lastHandledTs) return;
    setTimeout(() => { try { chrome.storage.local.get(['ssiro_gemini_ts'], (r) => { if (!chrome.runtime.lastError && Number(r?.ssiro_gemini_ts || 0) === ts) run(); }); } catch (e) {} }, 12000);
  }

  function checkStorage() {
    if (!isAlive()) return;
    chrome.storage.local.get(['ssiro_gemini_prompt', 'ssiro_gemini_images', 'ssiro_gemini_ts', 'ssiro_gemini_return', 'ssiro_gemini_tab', 'ssiro_gemini_from', 'ssiro_gemini_queue'], (res) => {
      const pTs = Number(res?.ssiro_gemini_ts || 0);
      const qTs = Number(res?.ssiro_gemini_queue?.ts || 0);
      if (res?.ssiro_gemini_prompt && pTs >= qTs) {
        takeJob(res, pTs);
      } else if (res?.ssiro_gemini_queue && !queueRunning) {
        runBatchQueue(res.ssiro_gemini_queue);
      }
    });
  }

  if (isAlive()) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.ssiro_gemini_queue && changes.ssiro_gemini_queue.newValue) { queueRunning = false; }
      if (area === 'local' && ((changes.ssiro_gemini_prompt && changes.ssiro_gemini_prompt.newValue) || (changes.ssiro_gemini_queue && changes.ssiro_gemini_queue.newValue))) {
        checkStorage();
      }
    });
  }

  // v261: the desktop panel (exe_shim.js) runs its own careful send with these tools; Chrome does not use them
  globalThis.ssiroSite = {
    editor: findGeminiEditor, insert: insertTextClean, attach: attachFilesToGemini, file: dataUrlToFile, bare: ssiroBare, boxLen: ssiroBoxLen,
    images: getGeneratedImages, grab: captureImgToDataUrl, badge: showBridgeBadge, attachCount: ssiroAttachCount, sendBtn: findGeminiSendBtn,
    stopBtn: () => document.querySelector('button[aria-label*="Stop"], button.stop'),
    bots: () => document.querySelectorAll('model-response, response-container'), users: () => document.querySelectorAll('user-query')
  };
  setInterval(injectReturnButtons, 2500);
  window.addEventListener('focus', checkStorage);
  setTimeout(checkStorage, 1000);
})();
