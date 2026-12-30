// v259: ChatGPT and Gemini inside the desktop app (EXE 4.9 and newer), docked on the right.
// The sites themselves are drawn by the EXE over #aiDockSlot (electron/ai-panel.js); this file is the bar around them.
// In a browser, on the phone and in an older EXE window.ssiroDesk is missing and nothing here runs.
const EXE_AI = (IS_EXE && window.ssiroDesk?.ai) || null;
const AI_DOCK = { open: false, target: 'chatgpt', last: null, box: '', timer: 0, page: {}, asked: {}, shown: {}, tab: '', full: false, drag: false,
  calls: { show: 0, hide: 0, move: 0, note: 0, loads: {}, boot: {}, last: [] } }; // for Copy report: how often the page was shown, hidden, moved, loaded
const aiDockCount = (k) => { const c = AI_DOCK.calls; c[k]++; if (k !== 'note') { c.last.push([Date.now(), k]); if (c.last.length > 12) c.last.shift(); } };
if (IS_EXE) document.documentElement.classList.add('is-exe');
const aiDockName = (t) => t === 'gemini' ? 'Gemini' : 'ChatGPT';

function aiDockEl() {
  let el = document.getElementById('aiDock');
  if (el) return el;
  el = document.createElement('section');
  el.id = 'aiDock';
  el.setAttribute('aria-label', 'ChatGPT and Gemini');
  el.innerHTML = `
    <div class="aid-bar">
      <div class="tlx-seg aid-tabs" role="tablist">
        ${['chatgpt', 'gemini'].map(t => `<button type="button" role="tab" data-aid="${t}" title="${aiDockName(t)}" aria-label="${aiDockName(t)}">${t === 'chatgpt' ? TLX_GPT_SVG : String(AI_ICONS.gemini).replace(/aiGemG/g, 'aidGemG')}</button>`).join('')}
      </div>
      <span class="aid-run" hidden></span>
      <span class="aid-gap"></span>
      <button type="button" class="aid-ic" data-aid="full" title="Full view" aria-label="Full view"><i data-lucide="maximize-2"></i></button>
      <button type="button" class="aid-ic" data-aid="reload" title="New chat" aria-label="New chat"><i data-lucide="square-pen"></i></button>
      <button type="button" class="aid-ic" data-aid="close" title="Close" aria-label="Close"><i data-lucide="x"></i></button>
    </div>
    <div class="aid-note" hidden><i class="aid-spin" hidden></i><span></span><button type="button" data-aid="act"></button></div>
    <div class="aid-main"><div id="aiBoard"></div><div id="aiDockSlot"></div></div>
    <div class="aid-grip" role="separator" aria-orientation="vertical" title="Drag to resize" tabindex="0"></div>`;
  el.addEventListener('click', (e) => {
    const k = e.target.closest('[data-aid]')?.getAttribute('data-aid');
    if (k === 'chatgpt' || k === 'gemini') aiDockOpen(k);
    else if (k === 'close') { aiDockWant(false); aiDockClose(); }
    else if (k === 'full') { aiDockFull(!AI_DOCK.full); }
    else if (k === 'reload') aiDockReload();
    else if (k === 'act') { const f = aiDockNote.act; aiDockNote(''); f?.(); }
  });
  el.addEventListener('click', aiBoardClick);
  el.addEventListener('submit', (e) => { const f = e.target.closest('.aib-own'); if (!f) return; e.preventDefault(); const v = f.querySelector('input').value.trim(); if (!v) return; f.querySelector('input').value = ''; document.activeElement?.blur?.(); aiRunFix(f.dataset.code, 'own', v); });
  el.addEventListener('change', (e) => { if (e.target.matches('[data-run-auto]')) { try { localStorage.setItem('ssiro_run_take', e.target.checked ? 'auto' : 'click'); } catch (x) {} } });
  aiDockGrip(el.querySelector('.aid-grip'));
  document.body.appendChild(el);
  if (window.lucide) lucide.createIcons();
  return el;
}
// Split view: he drags the edge, the place is remembered. While he drags, the page is put aside (it would swallow the mouse).
function aiDockGrip(g) {
  const set = (x) => { const w = Math.min(innerWidth - 480, Math.max(400, innerWidth - x)); document.documentElement.style.setProperty('--aid-w', `${Math.round(w)}px`); return w; };
  const keep = (w) => { try { localStorage.setItem('ssiro_ai_dock_w', String((w / innerWidth).toFixed(3))); } catch (e) {} window.dispatchEvent(new Event('resize')); };
  let w = 0;
  g.addEventListener('pointerdown', (e) => { if (AI_DOCK.full) return; AI_DOCK.drag = true; aiDockPlace(); g.setPointerCapture(e.pointerId); e.preventDefault(); });
  g.addEventListener('pointermove', (e) => { if (AI_DOCK.drag) w = set(e.clientX); });
  const end = () => { if (!AI_DOCK.drag) return; AI_DOCK.drag = false; if (w) keep(w); aiDockPlace(); };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
  g.addEventListener('dblclick', () => { try { localStorage.removeItem('ssiro_ai_dock_w'); } catch (e) {} aiDockWidth(); window.dispatchEvent(new Event('resize')); });
  g.addEventListener('keydown', (e) => { const d = e.key === 'ArrowLeft' ? -40 : e.key === 'ArrowRight' ? 40 : 0; if (d) { e.preventDefault(); keep(set(g.getBoundingClientRect().left + d)); } });
}
function aiDockWidth() {
  let f = 0; try { f = Number(localStorage.getItem('ssiro_ai_dock_w')) || 0; } catch (e) {}
  const s = document.documentElement.style;
  if (AI_DOCK.full || !f) s.removeProperty('--aid-w'); else s.setProperty('--aid-w', `${Math.round(Math.min(innerWidth - 480, Math.max(400, f * innerWidth)))}px`);
}
// Full view: only the icon menu, the board with the three designs, and the page. Send opens it; the button switches it.
function aiDockFull(on) {
  AI_DOCK.full = Boolean(on); AI_BOARD.sig = '';
  document.documentElement.classList.toggle('ai-dock-full', AI_DOCK.full);
  const b = aiDockEl().querySelector('[data-aid="full"]'), l = on ? 'Split view' : 'Full view';
  b.title = l; b.setAttribute('aria-label', l); b.innerHTML = `<i data-lucide="${on ? 'minimize-2' : 'maximize-2'}"></i>`;
  if (window.lucide) lucide.createIcons();
  aiDockWidth(); window.dispatchEvent(new Event('resize')); aiBoardDraw(); aiDockPlace();
}
// one line above the page: what it waits for, with at most one button
function aiDockNote(text, label = '', act = null, busy = false) {
  const n = aiDockEl().querySelector('.aid-note');
  aiDockNote.act = act; aiDockNote.auto = false;
  if (n.hidden !== !text) aiDockCount('note');
  n.hidden = !text;
  n.querySelector('.aid-spin').hidden = !busy;
  n.querySelector('span').textContent = text;
  n.lastElementChild.textContent = label; n.lastElementChild.hidden = !label;
  aiDockPlace();
}
// The EXE draws the page on top of everything in this window, so it is taken away while something of ours lies over the slot
function aiDockPlace() {
  if (!AI_DOCK.open || !EXE_AI) return;
  const bar = document.querySelector('.ssiro-top-bar'), foot = document.getElementById('ssiroDesktopStatusBar');
  const fr = foot?.getBoundingClientRect(), el = aiDockEl();
  el.style.top = `${Math.max(0, Math.round(bar?.getBoundingClientRect().bottom || 0))}px`;
  el.style.bottom = `${fr && fr.height && fr.top < innerHeight ? Math.round(innerHeight - fr.top) : 0}px`;
  const slot = document.getElementById('aiDockSlot'), r = slot.getBoundingClientRect();
  const b = { x: r.left, y: r.top, width: r.width, height: r.height };
  // v260: only a real window of ours (dialog, menu, lock screen) takes the page away. The floating AI button, messages and
  // progress cards never do: before, that button lying over one test point left the panel white for good.
  const cover = aiRunCover(AI_DOCK.target); if (cover) aiCoverDraw(cover);
  const free = !AI_DOCK.drag && !cover && [[.5, .5], [.1, .1], [.9, .1], [.1, .9], [.9, .9]].every(([x, y]) => {
    const hit = document.elementsFromPoint(r.left + r.width * x, r.top + r.height * y).find(h => !h.closest('.mgr-fab, .ssiro-toast-wrap, #ssiroAiProgress'));
    return !hit || el.contains(hit);
  });
  const box = free ? [r.left, r.top, r.width, r.height].map(Math.round).join() : 'covered';
  if (box === AI_DOCK.box) return;
  const was = AI_DOCK.box; AI_DOCK.box = box;
  if (!free) {
    if (!AI_DOCK.shown[AI_DOCK.target] && r.width > 20) { AI_DOCK.shown[AI_DOCK.target] = 1; EXE_AI.show(AI_DOCK.target, b); } // it still loads behind the dialog
    aiDockCount('hide'); EXE_AI.hide(); return;
  }
  AI_DOCK.shown[AI_DOCK.target] = 1;
  aiDockCount(!was || was === 'covered' ? 'show' : 'move');
  if (!was || was === 'covered') EXE_AI.show(AI_DOCK.target, b); else EXE_AI.bounds(b);
}
// The panel is never silently empty: loading, sign-in, or "did not come" with a Reload button. The page itself reports every
// few seconds (exe_shim.js); on the sign-in pages of OpenAI / Google it cannot, there the last line stays.
function aiDockWatch() {
  const t = AI_DOCK.target, name = aiDockName(t), pg = AI_DOCK.page[t];
  if (!AI_DOCK.asked[t]) AI_DOCK.asked[t] = Date.now();
  const n = document.querySelector('.aid-note');
  if (!n.hidden && !aiDockNote.auto) return; // a line about a send stays
  const wait = Date.now() - Math.max(AI_DOCK.asked[t], pg?.st === 'wait' ? pg.since : 0);
  let st = pg && pg.st !== 'wait' ? pg.st : wait > 20000 ? 'late' : 'load';
  if (st === 'load' && runLiveItem(runOf(t))) st = 'ok'; // v265: a send opens a new chat; the board says so, this line would push the page down and up
  if (aiDockNote.auto === t + st && !n.hidden === (st !== 'ok')) return;
  if (st === 'ok') aiDockNote('');
  else if (st === 'login') aiDockNote(`पहली बार ${name} में साइन इन करें, फिर याद रहेगा`, 'Sign in', () => { EXE_AI.force(t); });
  else if (st === 'load') aiDockNote(`${name} खुल रहा है…`, '', null, true);
  else aiDockNote(`${name} अब तक नहीं आया। साइन इन कर रहे हों तो पूरा करें, वरना Reload दबाएँ`, 'Reload', aiDockReload);
  aiDockNote.auto = t + st;
}
function aiDockReload() {
  const t = AI_DOCK.target;
  aiDockNote(''); AI_DOCK.page[t] = null; AI_DOCK.asked[t] = Date.now();
  EXE_AI.reload(t); aiDockWatch();
}
// Thumbnail Lab opens the panel by itself. His X keeps it closed until he opens it again (button, Send) or restarts the app.
const aiDockWant = (v) => { try { if (v === undefined) return sessionStorage.getItem('ssiro_ai_dock') !== 'closed'; sessionStorage.setItem('ssiro_ai_dock', v ? 'open' : 'closed'); } catch (e) {} return true; };
function aiDockFollowTab() {
  if (!EXE_AI || AI_DOCK.tab === state.activeTab) return;
  if (document.documentElement.classList.contains('ssiro-auth-locked')) return;
  AI_DOCK.tab = state.activeTab;
  if (state.activeTab === 'thumbnail') { if (aiDockWant() && !AI_DOCK.open && innerWidth >= 1024) { aiDockOpen(state.thumbLab?.lastSendTarget === 'gemini' ? 'gemini' : AI_DOCK.target); } }
  else if (AI_DOCK.open) aiDockClose(); // other sections keep the full width; their own Send opens it again
}
function aiDockOpen(target = AI_DOCK.target) {
  if (!EXE_AI) return;
  if (target !== AI_DOCK.target) aiDockNote('');
  AI_DOCK.target = target; AI_DOCK.open = true; AI_DOCK.box = '';
  const el = aiDockEl();
  el.querySelectorAll('.aid-tabs button').forEach(b => { const on = b.getAttribute('data-aid') === target; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  aiDockWidth();
  document.documentElement.classList.add('ai-dock-open');
  window.dispatchEvent(new Event('resize')); // the floating button and its window step aside
  aiBoardDraw(); aiDockWatch(); aiDockPlace();
  ['chatgpt', 'gemini'].forEach(aiRunPump); // a run waits while the panel is closed
  clearInterval(AI_DOCK.timer); AI_DOCK.timer = setInterval(() => { aiDockWatch(); aiDockPlace(); }, 250);
}
function aiDockClose() {
  AI_DOCK.open = false; AI_DOCK.box = ''; clearInterval(AI_DOCK.timer);
  document.documentElement.classList.remove('ai-dock-open', 'ai-dock-full'); AI_DOCK.full = false;
  EXE_AI?.hide();
  window.dispatchEvent(new Event('resize'));
}
function aiDockToggle() { const on = !AI_DOCK.open; aiDockWant(on); if (on) aiDockOpen(); else aiDockClose(); }

// The whole package into the panel. opts.sameChat: a correction goes into the chat that made the picture.
async function exePanelSend(target, prompt, images = [], opts = {}) {
  const job = { target, prompt, images, code: opts.code || '', returnImages: Boolean(opts.returnImages), sameChat: Boolean(opts.sameChat) };
  aiDockNote('');
  aiDockWant(true); aiDockOpen(target);
  try { const r = await EXE_AI.send(job); if (r?.ok) { AI_DOCK.last = { target, prompt, images, opts }; return { ok: true, via: 'panel' }; } } catch (e) {}
  return { ok: false, via: 'none' };
}
// Google does not always allow a sign-in inside a program. Then the same package goes to his normal Chrome.
async function aiDockToChrome() {
  const j = AI_DOCK.last;
  if (!j) { window.open(bridgeTabUrl(AI_DOCK.target), '_blank', 'noopener,noreferrer'); return; }
  aiDockClose();
  const r = await exeBridgeSend(j.target, j.prompt, j.images, { ...j.opts, viaChrome: true });
  if (r.ok) bridgeSendToast(j.target, r, j.images.length); else showToast('Chrome तक नहीं पहुँचा: Chrome और PC Engine चालू करके दोबारा भेजें', 'error');
}
function aiDockEvent(ev) {
  const name = aiDockName(ev?.target), here = ev?.target === AI_DOCK.target;
  if (ev?.kind === 'result' && ev.r?.page) {
    const old = AI_DOCK.page[ev.target], c = AI_DOCK.calls;
    if (ev.r.boot && c.boot[ev.target] !== ev.r.boot) { c.boot[ev.target] = ev.r.boot; c.loads[ev.target] = (c.loads[ev.target] || 0) + 1; }
    AI_DOCK.page[ev.target] = { st: ev.r.page, v: ev.r.v || 0, chat: ev.r.chat || '', since: old?.st === ev.r.page ? old.since : Date.now() };
    aiRunBeat(ev.target, ev.r);
    if (here && AI_DOCK.open) aiDockWatch();
    return;
  }
  if (ev?.kind === 'result' && ev.r?.st) { aiRunEvent(ev.target, ev.r); return; }
  if (ev?.kind === 'thumbs' && (ev.images || []).some(x => /^RUN~/.test(x.label || ''))) { aiRunLand(ev.target, ev.images); return; }
  if (ev?.kind === 'result' && ev.r) { if (here) aiDockNote(''); bridgeSendReport({ ...ev.r, target: ev.target }); }
  else if (ev?.kind === 'thumbs') receiveReturnedThumbs(ev.images || []);
  else if (!here) return;
  else if (ev.kind === 'taken') aiDockNote('');
  else if (ev.kind === 'need_login') aiDockNote(`${name} में साइन इन करें, फिर prompt और फ़ोटो खुद जाएँगे`, 'Sign in', () => EXE_AI.force(ev.target));
  else if (ev.kind === 'login_blocked') aiDockNote('Google ने यहाँ साइन इन रोक दिया। Chrome से भेजें', 'Open in Chrome', aiDockToChrome);
  else if (ev.kind === 'load_fail') aiDockNote(ev.why === 'net' ? `${name} नहीं खुला: इंटरनेट देखें` : `${name} का पेज रुक गया`, 'Reload', () => { const j = AI_DOCK.last; if (j && j.target === ev.target) exePanelSend(j.target, j.prompt, j.images, { ...j.opts, sameChat: false }); else EXE_AI.reload(ev.target); });
}
if (EXE_AI) {
  EXE_AI.onEvent(aiDockEvent);
  window.addEventListener('resize', aiDockPlace);
  document.addEventListener('click', (e) => { if (e.target.closest?.('[data-ai-dock]')) aiDockToggle(); });
}
