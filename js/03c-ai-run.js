// v261: one click = three designs. Each design (A, B, C) goes with its own prompt, photos and blueprint into its own chat,
// one after the other; the finished picture lands in its own slot. Runs only inside the desktop app's panel.
// v262: one design never holds up the others. A design whose picture takes long (or is not recognised) is left in its chat
// ('away' / 'maybe'), the next one goes, and its picture is collected from its own chat afterwards.
// Rules: a run starts only from his click, the next design waits while the panel is closed, and after the moment of the
// "Send" press a design is never sent again by itself.
const RUN_CODES = ['A', 'B', 'C'];
const RUN_LIVE = ['prep', 'load', 'up', 'click', 'making', 'made', 'take'];
const RUN_LABEL = { wait: 'Waiting', prep: 'Preparing', load: 'Opening chat', up: 'Adding photos', click: 'Sending', making: 'Sent, being made', away: 'Being made in its chat', maybe: 'Picture ready?', made: 'Picture ready', take: 'Bringing picture', done: 'Brought', err: 'Needs you' };
const AI_SHIM_V = 263; // the helper in the page (exe_shim.js) must be of the same version
const RUN_LOG = []; // the last steps, for Copy report: times and states only
const RUN_WHY = {
  limit: ['Limit reached', (n) => `${n} की लिमिट पूरी हुई। लिमिट खुलने पर Resume दबाएँ`],
  photos: ['Photos not added', () => 'फ़ोटो नहीं लगीं, इसलिए भेजा नहीं'],
  box: ['Page changed', (n) => `${n} के पेज में prompt नहीं भरा। Reload करके दोबारा भेजें`],
  send: ['Not sent', () => 'Send नहीं दबा, इसलिए भेजा नहीं माना'],
  noimg: ['No picture yet', () => 'जवाब आया पर तस्वीर नहीं। Ask again दबाएँ'],
  skip: ['Skipped', () => 'आपने छोड़ा, यह भेजा नहीं गया'],
  grab: ['Not brought', () => 'तस्वीर बन गई पर यहाँ नहीं आई। Bring picture दबाएँ'],
  nopic: ['No picture here', () => 'इस चैट में तस्वीर नहीं मिली'],
  chat: ['Chat not found', () => 'इस डिज़ाइन की चैट नहीं खुली। दोबारा नई चैट में भेजें'],
  login: ['Signed out', (n) => `${n} में साइन इन करें`],
  unsure: ['Check the chat', () => 'भेजते समय रुकावट आई। चैट में देख लें, न गया हो तो दोबारा भेजें'],
  page: ['Page did not open', (n) => `${n} का पेज नहीं खुला`],
  plan: ['Not ready', () => 'यह डिज़ाइन अभी भेजने लायक नहीं']
};
const runOf = (t) => { const r = state.thumbLab.aiRuns?.[t]; return r && r.topic === thumbTopicKey(state.thumbLab) ? r : null; };
const runItems = (r) => r ? RUN_CODES.map(c => r.items[c]).filter(Boolean) : [];
const runLiveItem = (r) => runItems(r).find(x => RUN_LIVE.includes(x.st) && (x.st !== 'made' || runAutoTake())) || null;
const runAutoTake = () => { try { return localStorage.getItem('ssiro_run_take') !== 'click'; } catch (e) { return true; } };
const RUN_AGAIN = ['limit', 'photos', 'box', 'send', 'page', 'plan']; // surely not sent: Resume may send these
const RUN_PACK = {}; // packages being prepared ahead: code -> promise

function runSet(t, code, patch) {
  const it = runOf(t)?.items[code]; if (!it) return null;
  if (patch.st && patch.st !== it.st) { it.since = Date.now(); runLog(t, code, patch.st, patch.why); }
  if (patch.st && patch.st !== 'err') { it.why = ''; it.text = ''; }
  Object.assign(it, patch);
  try { saveState(); } catch (e) {}
  aiBoardDraw();
  return it;
}
const runLog = (t, code, st, why = '') => { RUN_LOG.push([Date.now(), t, code, st, why]); if (RUN_LOG.length > 60) RUN_LOG.shift(); };
// ---------- his click ----------
function aiRunStart(target, codes = RUN_CODES, sure = false) {
  const tl = state.thumbLab, have = (tl.variants || []).map(v => v.id);
  codes = codes.filter(c => have.includes(c));
  if (!codes.length) { showToast('पहले Create दबाकर डिज़ाइन बनाएँ', 'error'); return; }
  // v267: a design without a finished headline never goes (before, a stock line was sent as if it were ready)
  if (aiRunNoHead(codes)) return;
  // a main subject of the topic without a photo: he is told before anything goes
  const miss = sure || typeof thumbMissingSubjects !== 'function' ? [] : thumbMissingSubjects(tl, codes);
  if (miss.length) { aiRunAskMissing(target, codes, miss); return; }
  let r = runOf(target);
  if (!r) r = { topic: thumbTopicKey(tl), items: {} };
  const busy = codes.filter(c => r.items[c] && ([...RUN_LIVE, 'wait', 'away'].includes(r.items[c].st)));
  if (busy.length === codes.length) { aiDockWant(true); aiDockFull(true); aiDockOpen(target); aiRunNow(target, codes.find(c => r.items[c].st === 'wait') || codes[0]); return; }
  codes.filter(c => !busy.includes(c)).forEach(c => { r.items[c] = { code: c, st: 'wait', id: runId(), since: Date.now(), startedAt: 0, n: 0, chat: '', kind: 'new' }; });
  r.paused = '';
  tl.aiRuns = { ...(tl.aiRuns || {}), [target]: r };
  tl.lastSendTarget = target;
  AI_BOARD.sel = codes[0]; AI_BOARD.hold = 0;
  Object.assign(AI_DOCK.calls, { show: 0, hide: 0, move: 0, note: 0, loads: {}, last: [] }); Object.assign(AI_CALM, { n: 0, what: '', bar: 0, place: null });
  saveState();
  aiDockWant(true); aiDockFull(true); aiDockOpen(target); aiBoardDraw();
  if (codes.length === 1) aiRunNow(target, codes[0]); else aiRunPump(target);
}
// He pressed one design: it is the next to go, and it does not wait for a picture that is already being made
function aiRunNow(t, code) {
  const r = runOf(t), it = r?.items[code]; if (!it) return;
  AI_BOARD.sel = code; AI_BOARD.hold = Date.now();
  if (it.st === 'wait') { runItems(r).forEach(x => { x.now = 0; }); it.now = Date.now(); if (r.paused !== 'limit') r.paused = ''; saveState(); }
  aiBoardDraw(); aiRunPump(t);
}
function aiRunNoHead(codes) {
  const tl = state.thumbLab, why = codes.map(c => thumbHeadlineMissing(tl, (tl.variants || []).find(v => v.id === c))).find(Boolean);
  if (!why) return false;
  if (THUMB_RUN.busy) { showToast('नया थंबनेल अभी बन रहा है, पूरा होने दें', 'info'); return true; }
  openModal('No headline', `<div class="tlx" id="runHead"><p>${escapeHtml(why)}</p><div class="tlx-row tlx-wrap"><button type="button" class="tlx-btn pri" data-h>${tlxIco('sparkles')}<span>Write headlines</span></button></div></div>`);
  if (window.lucide) lucide.createIcons();
  document.querySelector('#runHead [data-h]')?.addEventListener('click', () => { closeModal(); window.thumbWriteHeads?.(); });
  return true;
}
// A main subject has no photo: find it, or go without it. Nothing was sent yet.
function aiRunAskMissing(target, codes, miss, go = (sure) => aiRunStart(target, codes, sure)) {
  const names = miss.map(m => m.label && m.label !== m.name ? `${m.label} (${m.name})` : m.name).join(', ');
  openModal('Photo missing', `<div class="tlx" id="runMiss"><p>इनकी फ़ोटो अभी नहीं है: <b>${escapeHtml(names)}</b></p>
    <div class="tlx-row tlx-wrap"><button type="button" class="tlx-btn pri" data-m="find">${tlxIco('search')}<span>Find photo</span></button>
    <button type="button" class="tlx-btn" data-m="own">${tlxIco('image-plus')}<span>Add my photo</span></button>
    <button type="button" class="tlx-btn" data-m="go">${tlxIco('send')}<span>Send without it</span></button></div></div>`);
  if (window.lucide) lucide.createIcons();
  const box = document.getElementById('runMiss');
  box?.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-m]'); if (!b || b.disabled) return;
    if (b.dataset.m === 'go') { state.thumbLab.missOk = thumbTopicKey(state.thumbLab); closeModal(); go(true); return; }
    if (b.dataset.m === 'own') { closeModal(); aiDockFull(false); state.thumbLab.photosAccOpen = true; renderAll(); setTimeout(() => document.getElementById('thumbPhotosSection')?.scrollIntoView({ block: 'start' }), 150); return; }
    box.querySelectorAll('button').forEach(x => { x.disabled = true; }); b.querySelector('span').textContent = 'Finding...';
    const key = thumbTopicKey(state.thumbLab), left = await thumbFindMissing(state.thumbLab, miss, codes).catch(() => miss);
    if (thumbTopicKey(state.thumbLab) !== key) { closeModal(); return; }
    try { window.thumbRebuild?.(); } catch (x) {} saveState(); if (state.activeTab === 'thumbnail') renderAll();
    if (!left.length) { closeModal(); showToast('फ़ोटो मिल गई, अब भेज रहा है'); go(true); return; }
    if (!document.getElementById('runMiss')) return;
    box.querySelector('p').innerHTML = `मुफ़्त वाली पक्की फ़ोटो नहीं मिली: <b>${escapeHtml(left.map(m => m.label || m.name).join(', '))}</b>`;
    b.remove(); box.querySelectorAll('button').forEach(x => { x.disabled = false; });
  });
}
const runId = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), x => x.toString(16).padStart(2, '0')).join('');
const runWire = (m, text = '') => `[[ssiro:${JSON.stringify(m)}]]\n${text}`;

// ---------- the line of work: one design at a time per site ----------
// A design may be left in its chat once the site has taken it: at once when he pressed another one, else after 2.5 minutes
const RUN_PATIENCE = 150000;
const runMayLeave = (it, next) => it.st === 'making' && (next.now ? Date.now() - it.since > (it.chat ? 5000 : 20000) : Date.now() - it.since > RUN_PATIENCE);
const runNext = (r) => runItems(r).filter(x => x.st === 'wait').sort((a, b) => (b.now || 0) - (a.now || 0))[0] || null;
function runLeave(t, it) { runSet(t, it.code, it.chat ? { st: 'away', visit: it.visit || 0 } : { st: 'maybe', far: 1 }); }
async function aiRunPump(t) {
  const r = runOf(t);
  if (!r || r.paused || !AI_DOCK.open || !navigator.onLine) { aiBoardDraw(); return; }
  if (!aiPageFresh(t)) return;
  const it = runNext(r), live = runLiveItem(r);
  if (live && !(it && runMayLeave(live, it))) { aiBoardDraw(); return; }
  if (live) runLeave(t, live);
  if (!it) { // nothing left to send: collect what is being made in the other chats, one chat at a time
    const a = runItems(r).filter(x => x.st === 'away').sort((x, y) => (y.want1 || 0) - (x.want1 || 0) || (x.visit || 0) - (y.visit || 0))[0];
    if (a?.want1) { a.want1 = 0; aiRunTake(t, a.code, true); return; }
    if (a) { runSet(t, a.code, { st: 'making', back: 1, visit: (a.visit || 0) + 1, boot: '' }); runTell(t, { cmd: 'watch', id: a.id, code: a.code, chat: a.chat }); }
    aiBoardDraw(); return;
  }
  if (!AI_BOARD.hold || Date.now() - AI_BOARD.hold > 60000) AI_BOARD.sel = it.code;
  runSet(t, it.code, { st: 'prep', startedAt: Date.now() });
  const id = it.id;
  let pack;
  try { pack = it.kind === 'fix' ? { text: it.fixText, images: await runFixImages(it) } : await (RUN_PACK[it.code] || runPack(it.code)); } catch (e) { pack = { why: String(e?.message || e).slice(0, 120) }; }
  delete RUN_PACK[it.code];
  if (runOf(t)?.items[it.code]?.id !== id) return; // cancelled or replaced meanwhile
  if (pack.why) { runSet(t, it.code, { st: 'err', why: 'plan', text: pack.why }); aiRunPump(t); return; }
  rememberSentRefs(pack.images).catch(() => {});
  runSet(t, it.code, { st: 'load', want: pack.images.length, have: 0 });
  const ok = await runTell(t, { cmd: 'send', id, code: it.code, chat: it.kind === 'fix' ? it.chat : '' }, pack.text, pack.images, it.kind === 'fix');
  if (!ok) { runSet(t, it.code, { st: 'err', why: 'page' }); return; }
  const next = runNext(r)?.kind === 'new' ? runNext(r) : null;
  if (next && !RUN_PACK[next.code]) RUN_PACK[next.code] = runPack(next.code).catch(e => ({ why: String(e?.message || e) }));
}
const runPack = (code) => typeof window.thumbRunPack === 'function' ? window.thumbRunPack(code) : Promise.resolve({ why: 'Thumbnail Lab खोलें' });
async function runTell(t, meta, text = '', images = [], sameChat = true) {
  try { return Boolean((await EXE_AI.send({ target: t, prompt: runWire(meta, text || '.'), images: images.slice(0, 10), code: meta.code || '', returnImages: false, sameChat }))?.ok); } catch (e) { return false; }
}
// ---------- what the page reports ----------
function aiRunEvent(t, r0) {
  const r = runOf(t); if (!r) return;
  const it = runItems(r).find(x => x.id === r0.run); if (!it) return;
  const name = aiDockName(t), more = { boot: r0.boot || it.boot };
  if (r0.info) AI_BOARD.info = { ...(AI_BOARD.info || {}), [t]: r0.info };
  if (r0.st === 'stopped' || r0.st === 'late') { // the answer to Skip / Cancel
    if (!it.drop) { // asked after the app was loaded again: the page had already sent it, so it only has to be collected
      if (r0.st === 'late' && it.st === 'wait') runSet(t, it.code, { st: 'away', chat: r0.chat || it.chat });
      return;
    }
    if (r0.st === 'late') { it.st = 'making'; if (r0.chat) it.chat = r0.chat; }
    aiRunDrop(t, it); return;
  }
  if (it.drop && ['up', 'click', 'making'].includes(r0.st)) return;
  if (['away', 'done', 'wait'].includes(it.st) && !['made', 'got'].includes(r0.st)) return; // word from a page that was left meanwhile
  if (r0.chat && (r0.st === 'making' || r0.st === 'made')) more.chat = r0.chat;
  if (['up', 'click', 'making'].includes(r0.st)) { runSet(t, it.code, { ...more, st: r0.st, want: r0.want ?? it.want, have: r0.have ?? it.have }); return; }
  if (r0.st === 'made') {
    runSet(t, it.code, { ...more, st: 'made', at0: r0.at || 0, fresh: r0.n || 1 });
    if (runAutoTake() || it.want1) aiRunTake(t, it.code); else aiRunPump(t);
    return;
  }
  if (r0.st === 'maybe') { runSet(t, it.code, { ...more, st: 'maybe', far: 0 }); aiRunPump(t); return; }
  if (r0.st === 'got') {
    if (it.same) { it.want1 = 0; aiRunPump(t); return; } // it was the picture of another design: this one still waits for its own
    runSet(t, it.code, { ...more, st: 'done', doneAt: Date.now(), want1: 0 });
    aiRunPump(t); return;
  }
  if (r0.st === 'err') {
    if (r0.why === 'login' && it.st === 'making') { aiDockNote(`${name} में साइन इन करें, काम वहीं से चलेगा`, 'Sign in', () => EXE_AI.force(t)); return; }
    if (r0.why === 'nopic' || (r0.why === 'grab' && it.st === 'take')) { // Bring did not find it: the design keeps its place, he sees what helps
      runSet(t, it.code, { ...more, st: 'maybe', far: 0, tried: (it.tried || 0) + 1 }); aiRunPump(t); return;
    }
    runSet(t, it.code, { ...more, st: 'err', why: r0.why || 'page', text: r0.text || '', want: r0.want ?? it.want, have: r0.have ?? it.have });
    const [, say] = RUN_WHY[r0.why] || RUN_WHY.page;
    if (AI_DOCK.full && AI_DOCK.open) { AI_BOARD.sel = it.code; aiBoardDraw(); } else showToast(`${it.code}: ${say(name)}`, 'error'); // the board says it itself
    if (r0.why === 'limit') { r.paused = 'limit'; saveState(); aiBoardDraw(); return; } // the rest would fail the same way
    if (['box', 'page'].includes(r0.why)) { r.paused = 'page'; saveState(); aiBoardDraw(); return; }
    aiRunPump(t);
  }
}
// last = his own press: also takes a picture that the page does not mark as finished
function aiRunTake(t, code, last = false) {
  const r = runOf(t), it = r?.items[code]; if (!it) return;
  const live = runLiveItem(r);
  if (live && live.code !== code && live.st === 'making' && live.chat && it.chat) runLeave(t, live); // his press goes first; the other one is made in its chat meanwhile
  else if (live && live.code !== code) { // the page is busy with another design: this one is fetched right after it
    if (it.chat) { runSet(t, code, { st: 'away', want1: Date.now(), visit: 0 }); aiRunPump(t); }
    showToast(`${live.code} जाते ही ${code} की तस्वीर लाएगा`, 'info'); return;
  }
  it.same = '';
  // his press for a design whose own chat is not known, while the page shows the chat of another design
  const other = !it.chat && runItems(r).find(x => x.code !== code && x.chat && x.chat === AI_DOCK.page[t]?.chat);
  if (other) { runSet(t, code, { st: 'maybe', far: 1 }); showToast(`यह ${other.code} की चैट है। ${code} की चैट खोलें, फिर Bring picture दबाएँ`, 'info'); return; }
  runSet(t, code, { st: 'take' });
  runTell(t, { cmd: 'take', id: it.id, code, chat: it.chat || '', ...(last ? { last: true } : {}) });
}
// Skip: go on without waiting for this one. Cancel: take it out of the line. The picture itself may still come in its chat.
function aiRunDrop(t, it) {
  const r = runOf(t), how = it.drop; it.drop = '';
  if (how === 'cancel') { runLog(t, it.code, 'cancel'); delete r.items[it.code]; }
  else if (['making', 'made', 'take'].includes(it.st)) runLeave(t, it);
  else runSet(t, it.code, { st: 'err', why: 'skip' });
  saveState(); aiBoardDraw(); aiRunPump(t);
}
function aiRunStop(t, code, how) {
  const it = runOf(t)?.items[code]; if (!it) return;
  if (!RUN_LIVE.includes(it.st) || it.st === 'prep') { it.drop = how; if (how === 'cancel') { aiRunDrop(t, it); return; } it.drop = ''; return runSet(t, code, { st: 'err', why: 'skip' }) && aiRunPump(t); }
  if (['making', 'made', 'take'].includes(it.st)) { it.drop = how; if (how === 'cancel') runTell(t, { cmd: 'stop', id: it.id, drop: 1 }); aiRunDrop(t, it); return; }
  it.drop = how; it.dropAt = Date.now(); // photos are being added: the page says whether it had already pressed Send
  runTell(t, { cmd: 'stop', id: it.id, ...(how === 'cancel' ? { drop: 1 } : {}) }); aiBoardDraw();
}
// After "Update Software" the app is new, but the ChatGPT page in the panel still runs the old helper: it is loaded once more
function aiPageFresh(t) {
  const pg = AI_DOCK.page[t];
  if (!pg) return performance.now() > 7000; // no word from the page yet
  if (pg.v === AI_SHIM_V || pg.st === 'login' || AI_BOARD.renew?.[t] === 2) return true;
  if (AI_BOARD.renew?.[t]) { if (Date.now() - AI_BOARD.renewAt > 20000) AI_BOARD.renew[t] = 2; return false; }
  AI_BOARD.renew = { ...(AI_BOARD.renew || {}), [t]: 1 }; AI_BOARD.renewAt = Date.now();
  EXE_AI.reload(t); return false;
}
// The heartbeat of the page: a page that restarted in the middle of a job is noticed here
function aiRunBeat(t, pg) {
  AI_BOARD.run = { ...(AI_BOARD.run || {}), [t]: pg.run };
  if (pg.info) AI_BOARD.info = { ...(AI_BOARD.info || {}), [t]: pg.info };
  const r = runOf(t), it = runLiveItem(r); if (!it) return;
  if (pg.run === it.id) { it.lost = 0; if (pg.boot) it.boot = pg.boot; if (pg.chat && it.st === 'making' && it.chat !== pg.chat && !it.chat) runSet(t, it.code, { chat: pg.chat }); return; }
  if (pg.page === 'login' || !['up', 'click', 'making'].includes(it.st) || !it.boot || pg.boot === it.boot) return;
  it.lost = it.lost || Date.now();
  if (Date.now() - it.lost < 5000) return;
  it.lost = 0; aiRunRecover(t, it);
}
// Sent for certain -> look for the picture in its chat. Not sent for certain -> once more. In between -> he decides.
function aiRunRecover(t, it) {
  if (it.st === 'making' && it.chat) { runTell(t, { cmd: 'watch', id: it.id, code: it.code, chat: it.chat }); runSet(t, it.code, { boot: '' }); return; }
  if (['prep', 'load', 'up'].includes(it.st) && !it.again) { runSet(t, it.code, { st: 'wait', again: 1, id: runId(), boot: '' }); aiRunPump(t); return; }
  if (it.st === 'made' || it.st === 'take') { runSet(t, it.code, { st: 'err', why: 'grab' }); return; }
  runSet(t, it.code, { st: 'err', why: it.st === 'click' || it.st === 'making' ? 'unsure' : 'page' });
}
// ---------- finished pictures ----------
// label RUN~A~id~0: straight into the slot of its own design, whatever order they come in
async function aiRunLand(t, images) {
  const tl = state.thumbLab, mine = images.filter(x => /^RUN~/.test(x.label || '')), landed = [];
  const own = await ownRefFps();
  for (const im of mine) {
    const [, code, id] = im.label.split('~'), it = runOf(t)?.items[code];
    if (!it || (it.id !== id && id !== 'hand')) { showToast('पिछले टॉपिक की तस्वीर नहीं रखी, वह चैट में है', 'info'); continue; }
    const got = sanitizeImageUrl(im.dataUrl); if (!got) continue;
    const fp = await imgFingerprint(got); if (fp && own.some(o => fpNear(o, fp))) continue;
    const idx = RUN_CODES.indexOf(code);
    // v267: one picture never fills two designs (a chat that still showed A gave its picture to B)
    const twin = await thumbTwinSlot(tl, got, idx);
    if (twin) { it.same = twin; runSet(t, code, { st: 'maybe', far: 0 }); showToast(`${code}: यह तस्वीर ${twin} वाली ही है, इसलिए नहीं रखी`, 'info'); continue; }
    const src = await thumbPlatesInto(tl, code, got); it.same = '';
    tl.slotTiny = { ...(tl.slotTiny || {}), [idx]: await picTiny(got) };
    if (idx === 0 && tl.handoffVideoId) tl.handoffVideoId = null; // the video's current thumbnail stays as the version before (Undo)
    thumbPutSlot(idx, src);
    tl.slotFrom = { ...(tl.slotFrom || {}), [idx]: t };
    tl.slotCodes = { ...(tl.slotCodes || {}), [idx]: code };
    tl.arenaReview = null; if (tl.winnerSlot === idx) tl.winnerSlot = null;
    if (tl.refine?.byVar) delete tl.refine.byVar[code];
    landed.push(idx);
  }
  if (!landed.length) return;
  saveState();
  if (!(AI_DOCK.full && AI_DOCK.open)) showToast(`${[...new Set(landed)].map(i => RUN_CODES[i]).join(', ')}: नई तस्वीर आ गई`);
  if (state.activeTab === 'thumbnail') { const y = document.getElementById('mainContent')?.scrollTop || 0; renderAll(); const m = document.getElementById('mainContent'); if (m) m.scrollTop = y; }
  aiBoardDraw();
  thumbAfterLanding([...new Set(landed)]);
}
// ---------- one-click corrections: into the chat that made the picture on screen ----------
const RUN_FIX = [['face', 'scan-face', 'Face'], ['hands', 'hand', 'Hands'], ['text', 'type', 'Text'], ['colour', 'palette', 'Colours'], ['layout', 'layout-dashboard', 'Layout'], ['ai', 'sparkles', 'AI check']];
function runFixText(code, kind, own = '') {
  const tl = state.thumbLab, vr = (tl.variants || []).find(v => v.id === code) || {}, plan = BP_CACHE[code];
  const head = [plan?.h1 || vr.hook1, plan ? plan.h2 : vr.hook2].filter(Boolean).map(x => `"${x}"`).join(' / ');
  const fx = tl.refine?.topic === thumbTopicKey(tl) ? tl.refine.byVar?.[code] || [] : [];
  const pair = thumbColorPair(tl, (tl.concepts || []).find(c => c.layoutId === vr.layoutId)?.palette);
  const line = {
    face: 'FACE: compare every face with the attached photo and correct it until it is clearly the same person: face shape, eyes, nose, lips, hairline, beard, glasses, age and skin tone. Keep the pose.',
    hands: 'HANDS AND BODY: natural hands with five fingers each, correct joints and arm length; hide a hand behind the object if it cannot be made right.',
    text: thumbTextMode(tl) === 'overlay' ? 'TEXT: remove every letter from the picture.' : `HEADLINE: write exactly ${head}, every matra and half letter correct, letter shapes as in the attached lettering sample, no line touching another, no other text anywhere.`,
    colour: `COLOUR: ${pair ? `move the background and clothes toward ${pair.words}` : 'make the background or clothes colour the opposite of the main colour'}, so the main subject stands out at once. Do not recolour real photos or logos.`,
    layout: 'LAYOUT: follow the attached layout blueprint exactly: place and size of every element. Do not print its boxes, blue text or labels.',
    ai: fx.map(f => `• ${f}`).join('\n'),
    own: `CHANGE: ${own}`
  }[kind];
  return line ? `Edit the thumbnail ${runFixFromShown(code) ? 'in the attached picture (first attachment)' : 'you just made'}. Keep everything else exactly as it is: layout, people, background idea and picture size. Change only this:\n${line}\nGive one finished image only.` : '';
}
// he stepped back to an older version: the correction starts from the picture he sees, not from the last one in the chat
const runFixFromShown = (code) => { const tl = state.thumbLab, i = RUN_CODES.indexOf(code); return Boolean(tl.slotFuture?.[i]?.length); };
async function runFixImages(it) {
  const tl = state.thumbLab, i = RUN_CODES.indexOf(it.code), vr = (tl.variants || []).find(v => v.id === it.code), out = [];
  if (it.fromShown) out.push(sanitizeImageUrl(tl.slotsRaw?.[i]) || sanitizeImageUrl(tl.slots[i]));
  const want = { face: (x) => x.kind === 'host' || x.role === 'me' || x.role === 'target' || x.kind === 'opponent', text: (x) => x.kind === 'font', layout: (x) => x.kind === 'blueprint' }[it.fix];
  if (want && vr) { await ensureThumbPhotoData(tl).catch(() => null); out.push(...thumbSendDataUrls(tl, vr).filter(want).map(x => x.d).slice(0, 3)); }
  return out.filter(d => typeof d === 'string' && d.startsWith('data:image/'));
}
function aiRunFix(code, kind, own = '') {
  const tl = state.thumbLab, i = RUN_CODES.indexOf(code), from = tl.slotFrom?.[i];
  const t = ['chatgpt', 'gemini'].includes(from) ? from : AI_DOCK.target, r = runOf(t), old = r?.items[code];
  if (!old?.chat) { showToast('यह तस्वीर यहाँ की चैट से नहीं बनी, पहले Send दबाएँ', 'info'); return; }
  if ([...RUN_LIVE, 'wait', 'away'].includes(old.st)) { showToast(`${code} पर काम चल रहा है`, 'info'); return; }
  const text = runFixText(code, kind, own); if (!text) return;
  r.items[code] = { code, st: 'wait', id: runId(), since: Date.now(), n: old.n || 0, chat: old.chat, kind: 'fix', fix: kind, fixText: text, fromShown: runFixFromShown(code) };
  r.paused = ''; tl.lastSendTarget = t; saveState();
  AI_BOARD.sel = code; aiDockOpen(t); aiBoardDraw(); aiRunPump(t);
}
// ---------- his other buttons ----------
function aiRunAct(act, code, sure = false) {
  const t = AI_DOCK.target, r = runOf(t), it = r?.items[code];
  if (act === 'all') return aiRunStart(t);
  if (act === 'one') return aiRunStart(t, [code]);
  if (act === 'resume' && r) {
    const left = runItems(r).filter(x => x.kind === 'new' && (x.st === 'wait' || (x.st === 'err' && RUN_AGAIN.includes(x.why)))).map(x => x.code), miss = sure || !left.length ? [] : thumbMissingSubjects(state.thumbLab, left);
    if (miss.length) { aiRunAskMissing(t, left, miss, () => aiRunAct('resume', '', true)); return; }
    r.paused = '';
    runItems(r).forEach(x => { if (x.st === 'err' && RUN_AGAIN.includes(x.why)) runSet(t, x.code, { st: 'wait', id: runId(), again: 0 }); });
    saveState(); aiBoardDraw(); aiRunPump(t); return;
  }
  if (act === 'pause' && r) { r.paused = 'you'; saveState(); aiBoardDraw(); return; }
  if (act === 'now') return aiRunNow(t, code);
  if ((act === 'cancel' || act === 'skip') && it) return aiRunStop(t, code, act);
  if (act === 'report') return copyText(aiRunReport(t), 'Report कॉपी हो गई, यहाँ चैट में पेस्ट कर दें');
  if (act === 'again' && it) { // the answer came without a picture: ask in the same chat
    r.items[code] = { ...it, st: 'wait', id: runId(), since: Date.now(), kind: 'fix', fix: 'ask', fixText: 'Make the thumbnail now as one finished image, exactly as described above. No questions, no text answer.' };
    r.paused = ''; saveState(); aiBoardDraw(); aiRunPump(t); return;
  }
  if (act === 'bring') { // whatever finished picture is in its chat -> this design
    if (!r?.items[code]) {
      if (!r) state.thumbLab.aiRuns = { ...(state.thumbLab.aiRuns || {}), [t]: { topic: thumbTopicKey(state.thumbLab), items: {} } };
      runOf(t).items[code] = { code, n: 0, chat: '', kind: 'new', id: runId(), st: 'maybe', since: Date.now() };
    }
    aiRunTake(t, code, true); return;
  }
  if (act === 'chat' && it?.chat) { runTell(t, { cmd: 'watch', id: 'look', code, chat: it.chat, skip: 999 }); return; }
  if (act === 'undo' || act === 'redo') {
    const i = RUN_CODES.indexOf(code);
    if (!(act === 'undo' ? undoSlot(i) : redoSlot(i))) return;
    saveState(); if (state.activeTab === 'thumbnail') renderAll(); aiBoardDraw(); return;
  }
  if (act === 'win') {
    const i = RUN_CODES.indexOf(code); state.thumbLab.winnerSlot = i; saveState(); aiDockFull(false); renderAll(); aiBoardDraw();
    setTimeout(() => document.getElementById('thumbArenaSection')?.scrollIntoView({ block: 'start' }), 150);
  }
}
// ---------- the board: A, B, C with picture, state and buttons ----------
const AI_BOARD = { sel: 'A', hold: 0, sig: '' };
const runAge = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function runSay(it, t) {
  if (!it) return ['Not sent', ''];
  if (it.st === 'err') { const [l, f] = RUN_WHY[it.why] || RUN_WHY.page; return [l, it.why === 'plan' && it.text ? it.text : f(aiDockName(t)) + (it.why === 'photos' || it.why === 'send' ? (it.want ? ` (${it.have || 0}/${it.want} फ़ोटो)` : '') : '')]; }
  if (it.st === 'up' || (it.st === 'load' && it.want)) return [it.st === 'up' ? `Adding photos ${it.have || 0}/${it.want || 0}` : RUN_LABEL.load, ''];
  if (it.drop) return ['Stopping', ''];
  if (it.st === 'wait') {
    const r = runOf(t), live = runLiveItem(r), next = runNext(r);
    const why = r?.paused ? '' : !navigator.onLine ? '' : live && next === it ? (live.st === 'making' ? (it.now ? `${live.code} की चैट बनते ही यह जाएगा` : `${live.code} के बाद यही जाएगा। अभी भेजना हो तो Send now दबाएँ`) : live.st === 'take' || live.st === 'made' ? `${live.code} की तस्वीर आते ही यह जाएगा` : `${live.code} की फ़ोटो लग रही हैं, उसके जाते ही यह जाएगा`) : next && next !== it ? `पहले ${next.code}, फिर यह` : '';
    return [it.kind === 'fix' ? 'Fix waiting' : it.now ? 'Next' : 'Waiting', why];
  }
  if (it.st === 'maybe' && it.same) return [`Same picture as ${it.same}`, `यहाँ ${it.same} की तस्वीर दिखी, इसलिए नहीं रखी। ${it.code} की चैट खोलकर Bring picture दबाएँ, या इसे दोबारा भेजें`];
  if (it.st === 'maybe') return [RUN_LABEL.maybe, it.tried ? 'यहाँ तस्वीर नहीं पहचानी गई। चैट में तस्वीर पर क्लिक करके बड़ी करें, फिर Bring picture दबाएँ' : it.far ? 'इसकी चैट का पता नहीं मिला। चैट खोलकर Bring picture दबाएँ' : 'चैट में बन गई हो तो Bring picture दबाएँ। बाकी डिज़ाइन नहीं रुकेंगे'];
  if (it.st === 'away') return [RUN_LABEL.away, 'बाकी डिज़ाइन भेजने के बाद इसकी तस्वीर खुद लाएगा'];
  if (it.st === 'making' && it.back) return ['Checking its chat', ''];
  return [it.st === 'making' && it.kind === 'fix' ? 'Fixing' : RUN_LABEL[it.st] || '', ''];
}
const RUN_PCT = { wait: 0, prep: 8, load: 15, up: 25, click: 45, making: 55, away: 70, maybe: 90, made: 92, take: 96, done: 100 };
function runPct(it) { if (!it || it.st === 'err') return 0; const b = RUN_PCT[it.st] ?? 0; return it.st === 'up' && it.want ? b + 18 * (it.have || 0) / it.want : it.st === 'making' ? b + Math.min(35, (Date.now() - it.since) / 4000) : b; }
// v265: only what really changed is touched. Before, every step (each photo added, each design taken) built the whole board and
// every icon of the app anew, with its pictures: that was one of the reasons why the screen flickered during a send.
function aiMorph(a, b) {
  const A = [...a.childNodes], B = [...b.childNodes];
  B.forEach((n, i) => {
    const o = A[i];
    if (!o) { a.appendChild(n); return; }
    if (o.nodeType === 3 && n.nodeType === 3) { if (o.data !== n.data) o.data = n.data; return; }
    if (o.nodeType !== 1 || n.nodeType !== 1) { a.replaceChild(n, o); return; }
    const ic = n.getAttribute('data-lucide'); // an icon that is already drawn stays
    if (ic && o.getAttribute('data-lucide') === ic) return;
    if (o.tagName !== n.tagName || (ic || o.getAttribute('data-lucide'))) { a.replaceChild(n, o); return; }
    [...o.attributes].forEach(x => { if (!n.hasAttribute(x.name)) o.removeAttribute(x.name); });
    [...n.attributes].forEach(x => { if (o.getAttribute(x.name) !== x.value) o.setAttribute(x.name, x.value); });
    if (o.tagName === 'INPUT') { if (o.type === 'checkbox') o.checked = n.hasAttribute('checked'); return; }
    if (o.tagName !== 'svg') aiMorph(o, n);
  });
  A.slice(B.length).forEach(x => x.remove());
}
function aiPaint(el, html) {
  const box = document.createElement(el.tagName); box.innerHTML = html;
  aiMorph(el, box);
  const fresh = el.querySelectorAll('i[data-lucide]'); if (!fresh.length || !window.lucide) return;
  fresh.forEach(i => { i.setAttribute('data-li', i.getAttribute('data-lucide')); }); // only the new icons, not all icons of the app
  lucide.createIcons({ nameAttr: 'data-li' });
  el.querySelectorAll('svg[data-li]').forEach(i => { i.setAttribute('data-lucide', i.getAttribute('data-li')); i.removeAttribute('data-li'); });
}
// While a new chat is being opened for a design the site's page is empty and jumps. A calm card with that design's blueprint
// lies in its place, and the page is shown again once the photos go in (or he has to do something there).
const AI_COVER_MAX = 15000;
function aiRunCover(t) {
  const pg = AI_DOCK.page[t], it = runLiveItem(runOf(t));
  if (!it || pg?.st === 'login' || it.kind === 'fix' || Date.now() - it.since > AI_COVER_MAX) return null;
  return it.st === 'load' || (it.st === 'making' && it.back && !it.boot) ? it : null;
}
function aiCoverDraw(it) {
  const slot = document.getElementById('aiDockSlot'); if (!slot) return;
  const code = it?.code || slot.dataset.code || '';
  slot.dataset.code = code; if (!code) return;
  const tl = state.thumbLab, vr = (tl.variants || []).find(v => v.id === code), i = RUN_CODES.indexOf(code);
  let pic = ''; try { pic = vr && thumbLayoutPick(tl, code) !== 'off' ? renderLayoutBlueprintDataUrl(vr, tl) || '' : ''; } catch (e) {}
  aiPaint(slot, `<div class="aid-cover">${pic ? `<img src="${pic}" alt="">` : ''}<b>${code}</b><span>${it?.back ? 'इसकी चैट खुल रही है' : `${aiDockName(AI_DOCK.target)} में नई चैट खुल रही है`}</span></div>`);
}
function aiBoardDraw() {
  const el = document.getElementById('aiBoard'); if (!el || !EXE_AI) return;
  const tl = state.thumbLab, t = AI_DOCK.target, r = runOf(t), vars = (tl.variants || []).map(v => v.id), live = runLiveItem(r), left = runItems(r).filter(x => x.st === 'wait').length;
  const chips = document.querySelector('.aid-run');
  if (chips) {
    chips.hidden = !runItems(r).length;
    aiPaint(chips, RUN_CODES.filter(c => vars.includes(c)).map(c => { const it = r?.items[c], [l] = runSay(it, t); return `<button type="button" class="aid-chip ${it ? `s-${it.st}` : ''}" data-run="show" data-code="${c}" title="${escapeHtml(`${c}: ${l}`)}"><b>${c}</b><span>${it?.st === 'making' ? `<time data-since="${it.since}">${runAge(Date.now() - it.since)}</time>` : escapeHtml(l)}</span></button>`; }).join(''));
  }
  if (!AI_DOCK.full) return;
  if (el.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') { aiBoardTick(); return; }
  const names = aiDockName(t), away = runItems(r).filter(x => x.st === 'away').length, sent = runItems(r).some(x => ['done', 'maybe', 'made'].includes(x.st)), errs = runItems(r).filter(x => x.st === 'err' && RUN_AGAIN.includes(x.why)).length;
  const top = !vars.length ? `<div class="aib-empty">${tlxIco('layers')}<span>पहले Create से डिज़ाइन बनाएँ</span></div>`
    : `<div class="aib-top">
        <button type="button" class="tlx-btn ${sent ? '' : 'pri'}" data-run="${r?.paused || (errs && !live) ? 'resume' : 'all'}" ${(live || left || away) && !r?.paused ? 'disabled' : ''}>${t === 'gemini' ? TLX_GEMINI_SVG('board') : TLX_GPT_SVG}<span>${r?.paused || (errs && !live) ? 'Resume' : live || left || away ? `Working · ${runItems(r).filter(x => x.st === 'done').length}/${runItems(r).length}` : sent ? `Make ${vars.length} new` : `Send all ${vars.length}`}</span></button>
        ${live && left && !r?.paused ? `<button type="button" class="aid-ic" data-run="pause" title="Pause after this one" aria-label="Pause after this one">${tlxIco('pause')}</button>` : ''}
      </div>
      ${!navigator.onLine ? '<div class="aib-msg">इंटरनेट नहीं है। आते ही काम आगे चलेगा</div>' : r?.paused === 'restart' ? '<div class="aib-msg">ऐप बंद हुआ था। Resume दबाएँ, जो चला गया वह दोबारा नहीं जाएगा</div>' : ''}`;
  const cards = vars.map(c => {
    const i = RUN_CODES.indexOf(c), it = r?.items[c], src = sanitizeImageUrl(tl.slots?.[i]), vr = tl.variants.find(v => v.id === c), on = AI_BOARD.sel === c;
    const [label, help] = runSay(it, t), busy = Boolean(it && RUN_LIVE.includes(it.st)), h = tl.slotHistory?.[i]?.length || 0, f = tl.slotFuture?.[i]?.length || 0, from = tl.slotFrom?.[i];
    let bp = ''; if (!src) { try { bp = thumbLayoutPick(tl, c) === 'off' ? '' : renderLayoutBlueprintDataUrl(vr, tl); } catch (e) {} }
    const pic = src || bp, title = [vr.hook1, vr.hook2].filter(Boolean).join(' ');
    const pill = `<span class="aib-st s-${it?.st || 'none'}">${busy ? '<i class="aib-on"></i>' : ''}<span>${escapeHtml(src && !it ? 'In slot' : label)}</span>${busy ? `<time data-since="${it.since}">${runAge(Date.now() - it.since)}</time>` : ''}</span>`;
    if (!on) return `<button type="button" class="aib-card" data-run="open" data-code="${c}">${pic ? `<img src="${escapeHtml(pic)}" alt="" class="${src ? '' : 'bp'}">` : '<i class="aib-noimg"></i>'}<b>${c}</b><span class="aib-mid"><span class="aib-t">${escapeHtml(title)}</span>${pill}</span></button>`;
    const idle = !busy && !['wait', 'away'].includes(it?.st), fixes = src && it?.chat && idle && it.st !== 'maybe', fx = tl.refine?.topic === thumbTopicKey(tl) ? tl.refine.byVar?.[c] || [] : [];
    const again = it?.st === 'err' ? { noimg: ['again', 'Ask again'], grab: ['bring', 'Bring picture'], skip: ['one', 'Send'], unsure: ['chat', 'Open chat'] }[it.why] : it?.st === 'made' ? ['use', 'Use picture'] : it?.st === 'wait' ? (it.now ? null : ['now', 'Send now']) : it?.st === 'maybe' && it.same ? ['one', 'Send again'] : ['making', 'maybe', 'away'].includes(it?.st) ? ['bring', 'Bring picture'] : null;
    return `<div class="aib-card on">
      <div class="aib-head"><b>${c}</b>${pill}</div>
      <div class="aib-pic">${pic ? `<img src="${escapeHtml(pic)}" alt="Design ${c}" class="${src ? '' : 'bp'}">` : ''}${busy ? `<div class="aib-bar"><i data-pct="${c}" style="transform:scaleX(${runBar(it)})"></i></div>` : ''}${h + f ? `<span class="aib-ver">${h + 1}/${h + f + 1}</span>` : ''}</div>
      ${help ? `<div class="aib-msg">${escapeHtml(help)}</div>` : ''}
      <div class="aib-acts">
        <button type="button" class="aid-ic" data-run="undo" data-code="${c}" ${h ? '' : 'disabled'} title="Undo: previous version" aria-label="Undo">${tlxIco('undo-2')}</button>
        <button type="button" class="aid-ic" data-run="redo" data-code="${c}" ${f ? '' : 'disabled'} title="Redo: next version" aria-label="Redo">${tlxIco('redo-2')}</button>
        <span class="grow"></span>
        ${again ? `<button type="button" class="tlx-chip on" data-run="${again[0]}" data-code="${c}">${again[1]}</button>` : ''}
        ${it?.st === 'maybe' && it.chat ? `<button type="button" class="aid-ic" data-run="chat" data-code="${c}" title="Open its chat" aria-label="Open its chat">${tlxIco('message-square')}</button>` : ''}
        ${busy && it.st !== 'click' && !it.back ? `<button type="button" class="aid-ic" data-run="skip" data-code="${c}" title="Skip: go on with the next one" aria-label="Skip">${tlxIco('skip-forward')}</button>` : ''}
        ${(busy && it.st !== 'click') || ['wait', 'away'].includes(it?.st) ? `<button type="button" class="aid-ic" data-run="cancel" data-code="${c}" title="Cancel this one" aria-label="Cancel this one">${tlxIco('x')}</button>` : ''}
        ${!idle ? '' : `<button type="button" class="aid-ic" data-run="one" data-code="${c}" title="${it?.chat ? 'Make again in a new chat' : `Send only ${c}`}" aria-label="Send only ${c}">${tlxIco(it?.chat ? 'refresh-cw' : 'send')}</button>`}
        ${it?.chat && idle && (it.st !== 'maybe' || it.same) ? `<button type="button" class="aid-ic" data-run="bring" data-code="${c}" title="Bring the latest picture from its chat" aria-label="Bring the latest picture from its chat">${tlxIco('image-down')}</button>` : ''}
        ${src && !busy ? `<button type="button" class="aid-ic ${tl.winnerSlot === i ? 'ok' : ''}" data-run="win" data-code="${c}" title="Pick this one" aria-label="Pick this one">${tlxIco('trophy')}</button>` : ''}
      </div>
      ${fixes ? `<div class="aib-fix">${RUN_FIX.filter(([k]) => k !== 'ai' || fx.length).map(([k, ic, l]) => `<button type="button" class="aid-ic" data-run="fix" data-kind="${k}" data-code="${c}" title="Fix ${l}" aria-label="Fix ${l}">${tlxIco(ic)}</button>`).join('')}
        <form data-code="${c}" class="aib-own"><input type="text" maxlength="300" placeholder="क्या बदलना है?" aria-label="What to change"><button type="submit" class="aid-ic" title="Send change" aria-label="Send change">${tlxIco('send')}</button></form></div>` : ''}
    </div>`;
  }).join('');
  const sig = top + cards.replace(/<time[^>]*>[^<]*<\/time>/g, '').replace(/style="transform:[^"]*"/g, '');
  if (sig === AI_BOARD.sig && el.childElementCount) { aiBoardTick(); return; }
  AI_BOARD.sig = sig;
  aiPaint(el, `${top}<div class="aib-list">${cards}</div>${vars.length ? `<label class="aib-auto"><input type="checkbox" data-run-auto ${runAutoTake() ? 'checked' : ''}><span>Bring pictures automatically</span></label>` : ''}${r ? `<button type="button" class="tlx-chip aib-rep" data-run="report" title="Copies numbers and states only: no chat text, no account">${tlxIco('clipboard-list')}Copy report</button>` : ''}`);
}
const runBar = (it) => (runPct(it) / 100).toFixed(3);
function aiBoardTick() {
  document.querySelectorAll('#aiBoard time[data-since]').forEach(x => { const s = runAge(Date.now() - Number(x.dataset.since)); if (x.textContent !== s) x.textContent = s; });
  document.querySelectorAll('#aiBoard [data-pct]').forEach(x => { const s = `scaleX(${runBar(runOf(AI_DOCK.target)?.items[x.dataset.pct])})`; if (x.style.transform !== s) x.style.transform = s; });
  aiBoardStill();
}
// v266: while the states stay the same nothing on the board may change its place. If it does, Copy report says what.
const AI_CALM = { n: 0, what: '', at: '', place: null, bar: 0 };
function aiBoardStill() {
  const el = document.getElementById('aiBoard'); if (!el || !AI_DOCK.full) return;
  const now = { board: el.clientWidth, list: el.querySelector('.aib-list')?.offsetHeight, picture: el.querySelector('.aib-card.on .aib-pic')?.offsetHeight, line: Math.round((el.querySelector('.aib-card.on .aib-st')?.getBoundingClientRect().left || 0) * 10), top: Math.round(el.getBoundingClientRect().top) };
  const bar = el.scrollHeight > el.clientHeight, at = AI_BOARD.sig.length + '/' + runItems(runOf(AI_DOCK.target)).map(x => x.st + (x.have || 0)).join() + AI_BOARD.sel + innerWidth + 'x' + innerHeight;
  if (AI_CALM.place && AI_CALM.at === at) { const w = Object.keys(now).filter(k => now[k] !== AI_CALM.place[k]); if (w.length) { AI_CALM.n++; AI_CALM.what = w.join('+'); } if (bar !== AI_CALM.has) AI_CALM.bar++; }
  Object.assign(AI_CALM, { place: now, at, has: bar });
}
function aiBoardClick(e) {
  const b = e.target.closest('[data-run]'); if (!b || b.disabled) return;
  const act = b.dataset.run, code = b.dataset.code;
  if (act === 'open' || act === 'show') { AI_BOARD.sel = code; AI_BOARD.hold = Date.now(); if (act === 'show' && !AI_DOCK.full) aiDockFull(true); aiBoardDraw(); return; }
  if (act === 'fix') return aiRunFix(code, b.dataset.kind);
  if (act === 'use') return aiRunTake(AI_DOCK.target, code);
  aiRunAct(act, code);
}
// once a second: clocks, a page that never came, the next design after the internet is back or the panel is open again
function aiRunTick() {
  ['chatgpt', 'gemini'].forEach(t => {
    const r = runOf(t); if (!r) return;
    const it = runLiveItem(r), age = it ? Date.now() - it.since : 0;
    if (it?.drop && Date.now() - it.dropAt > 5000) { // the page did not answer: only a design that was still loading is surely not sent
      if (it.st === 'load') aiRunDrop(t, it); else { it.drop = ''; runSet(t, it.code, { st: 'err', why: 'unsure' }); }
    } else if (it && !navigator.onLine) { if (it.st !== 'making') it.since = Date.now(); }
    else if (it?.st === 'load' && age > 75000 && AI_DOCK.page[t]?.st !== 'login') { runSet(t, it.code, { st: 'err', why: 'page' }); r.paused = 'page'; }
    else if (it?.st === 'prep' && age > 120000) runSet(t, it.code, { st: 'err', why: 'plan', text: 'तैयार होने में देर हुई, दोबारा भेजें' });
    else if (it?.st === 'up' && age > 300000) runSet(t, it.code, { st: 'err', why: 'photos' });
    else if (it?.st === 'click' && age > 60000) runSet(t, it.code, { st: 'err', why: 'unsure' });
    else if (it?.st === 'making' && age > 240000) runSet(t, it.code, { st: 'maybe', far: 0 }); // no word from the page: he can bring it himself
    else if (it && ['take', 'made'].includes(it.st) && age > 45000) runSet(t, it.code, { st: 'maybe', far: 0, tried: 1 });
    if (!r.paused && !runLiveItem(r) && !runNext(r)) { // everything is sent: look once more into a chat whose picture was not there yet
      const m = runItems(r).find(x => x.st === 'maybe' && x.chat && !x.tried && (x.visit || 0) < 3 && Date.now() - x.since > 90000 && AI_BOARD.run?.[t] !== x.id); // not while the page is looking out for it anyway
      if (m) runSet(t, m.code, { st: 'away' });
    }
    if (!r.paused && runItems(r).some(x => x.st === 'wait' || x.st === 'away')) aiRunPump(t);
  });
  if (AI_DOCK.open) { const live = runLiveItem(runOf(AI_DOCK.target)); if (live) aiBoardDraw(); }
}
// For support: what the page looked like in numbers and what happened when. Goes to the clipboard, nowhere else.
function aiRunReport(t) {
  const r = runOf(t), now = Date.now(), ago = (x) => x ? `${Math.round((now - x) / 1000)}s` : '-', tl = state.thumbLab;
  const pg = AI_BOARD.info?.[t], out = [`SSIRO report ${APP_VERSION} · ${t} · ${new Date().toISOString().slice(0, 16)}`, `board: paused=${r?.paused || 'no'} auto=${runAutoTake()} open=${AI_DOCK.open} online=${navigator.onLine} page=${AI_DOCK.page[t]?.st || '-'}`];
  runItems(r).forEach(x => out.push(`${x.code}: ${x.st}${x.why ? `/${x.why}` : ''} for ${ago(x.since)}, ${x.kind}, photos ${x.have ?? '-'}/${x.want ?? '-'}, chat ${x.chat ? 'yes' : 'no'}, visits ${x.visit || 0}`));
  if (typeof thumbMustSubjects === 'function') out.push(`subjects ${thumbMustSubjects(tl).length}, without photo ${thumbMissingSubjects(tl, RUN_CODES, true).length}, photos picked ${(tl.selectedWikiUrls || []).length}`);
  out.push(`steps: ${RUN_LOG.filter(x => x[1] === t).slice(-30).map(x => `${x[2]}:${x[3]}${x[4] ? `/${x[4]}` : ''}@-${ago(x[0])}`).join(' ')}`);
  const c = AI_DOCK.calls, b = document.getElementById('aiBoard');
  out.push(`screen: ${innerWidth}x${innerHeight} scale ${devicePixelRatio.toFixed(2)} full=${AI_DOCK.full}, page shown ${c.show} hidden ${c.hide} moved ${c.move} (${c.last.map(x => `${x[1]}@-${ago(x[0])}`).join(' ')}), page loads ${c.loads[t] || 0}, note lines ${c.note}`);
  out.push(`board: ${b?.clientWidth || 0} of ${b?.offsetWidth || 0} wide, ${b?.scrollHeight || 0} in ${b?.clientHeight || 0} high, scrollbar ${b && b.scrollHeight > b.clientHeight ? 'yes' : 'no'} came or went ${AI_CALM.bar}, moved by itself ${AI_CALM.n}${AI_CALM.what ? ` (${AI_CALM.what})` : ''}`);
  if (pg) { const { pics = [], ...rest } = pg; out.push(`page: ${Object.entries(rest).map(([k, v]) => `${k}=${v}`).join(' ')}`); pics.forEach(x => out.push(`  ${x.t} ${x.n} shown ${x.s}${x.ok ? '' : ' unsure'}${x.user ? ' his' : ''}${x.mine ? ' sent' : ''}${x.fresh ? ' NEW' : ''} ${x.from} < ${x.in}`)); } else out.push('page: no word yet');
  return out.join('\n');
}
// after a restart nothing goes on by itself: Resume is his click. What may have been sent is only looked at, never sent again.
function aiRunWake() {
  ['chatgpt', 'gemini'].forEach(t => {
    const r = runOf(t); if (!r) return;
    runItems(r).forEach(x => {
      // the ChatGPT page lives on while the app is loaded again (an update): it is told to stop, and says if Send was already pressed
      if (['prep', 'load', 'up'].includes(x.st)) { x.st = 'wait'; r.paused = 'restart'; if (EXE_AI) runTell(t, { cmd: 'stop', id: x.id, code: x.code }); }
      else if (x.st === 'wait') r.paused = r.paused || 'restart';
      else if (x.st === 'making' && x.chat) { x.st = 'away'; r.paused = 'restart'; }
      else if (x.st === 'away') r.paused = r.paused || 'restart';
      else if (x.st === 'err' && ['slow', 'grab', 'nopic'].includes(x.why) && x.chat) { x.st = 'away'; x.why = ''; r.paused = r.paused || 'restart'; } // left by v261, the picture is in its chat
      else if (x.st === 'click' || x.st === 'making') { x.st = 'err'; x.why = 'unsure'; }
      else if (x.st === 'made' || x.st === 'take') { x.st = 'maybe'; x.since = Date.now(); }
      x.drop = '';
    });
  });
}
if (EXE_AI) {
  setInterval(aiRunTick, 1000);
  window.addEventListener('online', () => ['chatgpt', 'gemini'].forEach(aiRunPump));
  window.addEventListener('offline', aiBoardDraw);
  document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-run-all]'); if (b) aiRunStart(b.dataset.runAll); });
}
