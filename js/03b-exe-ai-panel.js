// v259: ChatGPT and Gemini inside the desktop app (EXE 4.9 and newer), docked on the right.
// The sites themselves are drawn by the EXE over #aiDockSlot (electron/ai-panel.js); this file is the bar around them.
// In a browser, on the phone and in an older EXE window.ssiroDesk is missing and nothing here runs.
const EXE_AI = (IS_EXE && window.ssiroDesk?.ai) || null;
const AI_DOCK = { open: false, target: 'chatgpt', last: null, box: '', covered: false, timer: 0 };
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
      <span class="aid-gap"></span>
      <button type="button" class="aid-ic" data-aid="reload" title="New chat" aria-label="New chat"><i data-lucide="square-pen"></i></button>
      <button type="button" class="aid-ic" data-aid="close" title="Close" aria-label="Close"><i data-lucide="x"></i></button>
    </div>
    <div class="aid-note" hidden><span></span><button type="button" data-aid="act"></button></div>
    <div id="aiDockSlot"></div>`;
  el.addEventListener('click', (e) => {
    const k = e.target.closest('[data-aid]')?.getAttribute('data-aid');
    if (k === 'chatgpt' || k === 'gemini') aiDockOpen(k);
    else if (k === 'close') aiDockClose();
    else if (k === 'reload') { aiDockNote(''); EXE_AI.reload(AI_DOCK.target); }
    else if (k === 'act') { const f = aiDockNote.act; aiDockNote(''); f?.(); }
  });
  document.body.appendChild(el);
  if (window.lucide) lucide.createIcons();
  return el;
}
// one line above the page: what it waits for, with at most one button
function aiDockNote(text, label = '', act = null) {
  const n = aiDockEl().querySelector('.aid-note');
  aiDockNote.act = act;
  n.hidden = !text;
  n.firstElementChild.textContent = text;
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
  const free = [[.5, .5], [.1, .1], [.9, .1], [.1, .9], [.9, .9]].every(([x, y]) => { const hit = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y); return !hit || el.contains(hit); });
  const box = free ? [r.left, r.top, r.width, r.height].map(Math.round).join() : 'covered';
  if (box === AI_DOCK.box) return;
  const was = AI_DOCK.box; AI_DOCK.box = box;
  if (!free) { EXE_AI.hide(); return; }
  const b = { x: r.left, y: r.top, width: r.width, height: r.height };
  if (!was || was === 'covered') EXE_AI.show(AI_DOCK.target, b); else EXE_AI.bounds(b);
}
function aiDockOpen(target = AI_DOCK.target) {
  if (!EXE_AI) return;
  if (target !== AI_DOCK.target) aiDockNote('');
  AI_DOCK.target = target; AI_DOCK.open = true; AI_DOCK.box = '';
  const el = aiDockEl();
  el.querySelectorAll('.aid-tabs button').forEach(b => { const on = b.getAttribute('data-aid') === target; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  document.documentElement.classList.add('ai-dock-open');
  aiDockPlace();
  clearInterval(AI_DOCK.timer); AI_DOCK.timer = setInterval(aiDockPlace, 250);
}
function aiDockClose() {
  AI_DOCK.open = false; AI_DOCK.box = ''; clearInterval(AI_DOCK.timer);
  document.documentElement.classList.remove('ai-dock-open');
  EXE_AI?.hide();
}
function aiDockToggle() { if (AI_DOCK.open) aiDockClose(); else aiDockOpen(); }

// The whole package into the panel. opts.sameChat: a correction goes into the chat that made the picture.
async function exePanelSend(target, prompt, images = [], opts = {}) {
  const job = { target, prompt, images, code: opts.code || '', returnImages: Boolean(opts.returnImages), sameChat: Boolean(opts.sameChat) };
  aiDockNote('');
  aiDockOpen(target);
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
  if (ev?.kind === 'result' && ev.r) { if (here) aiDockNote(''); bridgeSendReport({ ...ev.r, target: ev.target }); }
  else if (ev?.kind === 'thumbs') receiveReturnedThumbs(ev.images || []);
  else if (!here) return;
  else if (ev.kind === 'taken') aiDockNote('');
  else if (ev.kind === 'need_login') aiDockNote(`${name} में साइन इन करें, फिर prompt और फ़ोटो खुद जाएँगे`, 'Send now', () => EXE_AI.force(ev.target));
  else if (ev.kind === 'login_blocked') aiDockNote('Google ने यहाँ साइन इन रोक दिया। Chrome से भेजें', 'Open in Chrome', aiDockToChrome);
  else if (ev.kind === 'load_fail') aiDockNote(ev.why === 'net' ? `${name} नहीं खुला: इंटरनेट देखें` : `${name} का पेज रुक गया`, 'Reload', () => { const j = AI_DOCK.last; if (j && j.target === ev.target) exePanelSend(j.target, j.prompt, j.images, { ...j.opts, sameChat: false }); else EXE_AI.reload(ev.target); });
}
if (EXE_AI) {
  EXE_AI.onEvent(aiDockEvent);
  window.addEventListener('resize', aiDockPlace);
  document.addEventListener('click', (e) => { if (e.target.closest?.('[data-ai-dock]')) aiDockToggle(); });
}
