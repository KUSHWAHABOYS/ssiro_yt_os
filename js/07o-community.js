// ============================================================================
// SSIRO YT OS — COMMUNITY PLAN (v275), the second view of Shorts & Social
// Keeps two weeks of YouTube community posts ready: 7 posts, one every other day, in turn
//   quiz (morning) → video promo (midday) → summary with the striking points (evening).
// He schedules them himself with YouTube's own "Schedule post". Nothing here posts.
//
// SAFETY, his condition: the channel must never be at risk.
//   - This file never touches a YouTube page: no script fills in, clicks or reads one. It only uses the official
//     API to read (videos, captions, comment times) and opens YouTube for him when he taps.
//   - Facts come only from the video (transcript, else his description). Each post carries the words it rests on,
//     and those words must really be found in the source. Numbers must be in the source too.
//   - A second AI reads every draft against the source: is it supported, does it attack a faith, a community or a
//     person, and (quiz) which answer is right, without being told ours. No second reading = no post.
//   - Pictures: a card drawn here with text only, or the video's own thumbnail. Nothing from elsewhere.
// Posts live in localStorage CMP_KEY and travel as sync part `cmp` (cmpMerge in js/01). Transcripts stay on the device.
// ============================================================================
(function () {
  'use strict';
  if (window.SSIRO_Community) return;
  const DAY = 86400000, MIN = 60000, N = 7, GAP = 2;
  const ORDER = ['quiz', 'promo', 'story'];
  const KIND = {
    quiz: { n: 'Quiz', ic: 'circle-help', c: '#7C3AED', def: '08:30', win: [6, 11] },
    promo: { n: 'Video promo', ic: 'circle-play', c: '#E63946', def: '13:00', win: [12, 16] },
    story: { n: 'Summary', ic: 'scroll-text', c: '#D97706', def: '19:00', win: [17, 22] }
  };
  const LIM = { opt: 80, ex: 500 }; // YouTube Help, "Create a post": quiz answers 80 characters, explanation 500
  const REST = 90 * DAY;            // the same video is not used again for three months
  const LS_VIEW = 'ssiro_sx_view', LS_DEV = 'ssiro_community_dev';
  const UI = { sel: '', edit: false, date: false, set: false, copied: {}, busy: {}, err: {}, tried: {}, pic: {}, img: {} };

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (n) => `<i data-lucide="${n}"></i>`;
  const toast = (m, t) => { try { showToast(m, t || 'info'); } catch (e) {} };
  const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };

  // ---------- India time ----------
  const ymd = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const hm = (t) => new Date(t).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const at = (d, t) => Date.parse(`${d}T${t}:00+05:30`);
  const plus = (d, n) => ymd(at(d, '12:00') + n * DAY);
  const gapDays = (a, b) => Math.round((at(b, '12:00') - at(a, '12:00')) / DAY);
  const fmt = (t, o) => new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', ...o });
  const dLong = (t) => fmt(t, { weekday: 'short', day: 'numeric', month: 'short' });
  const tShort = (t) => fmt(t, { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();

  // ---------- store ----------
  let D = null;
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  function all() { return D || (D = stored()); }
  function chan(id) { const d = all(), c = d[id] = obj(d[id]); c.it = obj(c.it); c.used = obj(c.used); c.hold = obj(c.hold); c.cfg = obj(c.cfg); c.cfg.t = obj(c.cfg.t); return c; }
  const stored = () => { try { return obj(JSON.parse(localStorage.getItem(CMP_KEY) || '{}')); } catch (e) { return {}; } };
  function save() {
    D = cmpMerge(all(), stored()); // another window of the app may have written meanwhile
    try { localStorage.setItem(CMP_KEY, JSON.stringify(D)); } catch (e) {}
    try { cloudSyncMarkDirty(); } catch (e) {}
  }
  const touch = (x) => { x.up = Date.now(); };
  function changed() { if (D) D = cmpMerge(D, stored()); paint(); } // the other device sent something; what he is typing here stays
  const dev = { get() { try { return obj(JSON.parse(localStorage.getItem(LS_DEV) || '{}')); } catch (e) { return {}; } }, put(p) { try { localStorage.setItem(LS_DEV, JSON.stringify({ ...dev.get(), ...p })); } catch (e) {} } };
  const list = (id) => Object.values(chan(id).it).filter(x => x && x.st !== 'x' && KIND[x.k]).sort((a, b) => a.at - b.at);
  const isOpen = (x) => x.st !== 'done';
  const ready = (x) => x.st === 'ready';
  // what he sees: everything still to come, plus yesterday's
  const shown = (id) => list(id).filter(x => isOpen(x) || x.at > Date.now() - DAY);

  const chans = () => { try { return state.savedChannels || []; } catch (e) { return []; } };
  const login = (id) => { try { return uapHasLogin(id); } catch (e) { return false; } };
  const real = (id) => /^UC[\w-]{22}$/.test(String(id || ''));
  const on = (id) => real(id) && !chan(id).cfg.off;
  const aiOn = () => { try { return getActiveProviders().length > 0; } catch (e) { return false; } };

  // ---------- times ----------
  const liveHour = (id) => { try { const [h, m] = String(uapCh(id).liveTime || '').split(':').map(Number); return Number.isFinite(h) ? h + (m || 0) / 60 : -9; } catch (e) { return -9; } };
  // The hour in which most different viewers wrote a comment, inside the part of the day that belongs to this kind of post.
  // His live stream keeps its evening: no post from one hour before it until three hours after.
  function bestHour(h, [a, b], live = -9, def = -1) {
    const v = (x) => (h[x] || 0) * 2 + (h[x - 1] || 0) + (h[x + 1] || 0), H = [];
    for (let x = a; x < b; x++) if (x + 1 <= live - 1 || x >= live + 3) H.push(x);
    if (H.reduce((n, x) => n + (h[x] || 0), 0) < 12) return -1;
    H.sort((x, y) => Math.abs(x - def) - Math.abs(y - def)); // the usual hour stays unless another one is clearly better
    let best = H[0], top = v(best) * (best === def ? 1.15 : 1);
    H.forEach(x => { if (v(x) > top) { top = v(x); best = x; } });
    return best;
  }
  function suggested(id, k) {
    const c = chan(id), D0 = KIND[k].def, d = Number(D0.slice(0, 2)), b = c.act && c.act.n >= 120 ? bestHour(c.act.h || [], KIND[k].win, liveHour(id), d) : -1;
    return b < 0 || b === d ? D0 : `${String(b).padStart(2, '0')}:00`;
  }
  const timeOf = (id, k) => /^\d\d:\d\d$/.test(chan(id).cfg.t[k] || '') ? chan(id).cfg.t[k] : suggested(id, k);
  // When do his viewers write? Comments from the last months, one per person and day. The first 6 hours after a video
  // came out are left out, else this would only show when he uploads. Only the hour is kept: no name, no text.
  async function readActivity(id) {
    const pub = new Map((chans().find(c => c.id === id)?.videos || []).map(v => [v.id, Date.parse(v.publishedAt || '') || 0]));
    const h = Array(24).fill(0), seen = new Set(); let n = 0, tok = '', first = Date.now();
    for (let p = 0; p < 12; p++) {
      const r = await uapApi(id, 'GET', 'commentThreads', { params: { part: 'snippet', allThreadsRelatedToChannelId: id, maxResults: '100', order: 'time', textFormat: 'plainText', fields: 'nextPageToken,items(snippet(videoId,topLevelComment(snippet(authorChannelId,publishedAt))))', ...(tok ? { pageToken: tok } : {}) }, cost: 1, auto: true });
      for (const x of r.items || []) {
        const s = x.snippet?.topLevelComment?.snippet, t = Date.parse(s?.publishedAt || ''), who = s?.authorChannelId?.value;
        if (!t || !who || who === id || t < Date.now() - 200 * DAY) continue;
        const up = pub.get(x.snippet.videoId); if (up && t - up < 6 * 3600000) continue;
        const key = who + ymd(t); if (seen.has(key)) continue; seen.add(key);
        h[Number(hm(t).slice(0, 2))]++; n++; first = Math.min(first, t);
      }
      tok = r.nextPageToken || ''; if (!tok || n >= 900) break;
    }
    const c = chan(id), was = ORDER.map(k => timeOf(id, k));
    c.act = { at: Date.now(), n, h, days: Math.max(1, Math.round((Date.now() - first) / DAY)) };
    retime(id, was); save(); return n;
  }
  // posts that still wait take the new time; a date or time he set himself stays
  function retime(id, was) {
    ORDER.forEach((k, i) => { const t = timeOf(id, k); if (t !== was[i]) list(id).forEach(x => { if (x.k === k && isOpen(x) && !x.man) { x.at = at(ymd(x.at), t); touch(x); } }); });
    tidy(id);
  }

  // ---------- the calendar ----------
  function tidy(id) { // a day that passed unused is not lost: the waiting posts move on, two days apart, after what is already scheduled
    const L = list(id), open = L.filter(isOpen), now = Date.now(); if (!open.length) return false;
    // Two devices that had not met yet may each have laid out a plan: empty places beside another post go, written posts move apart.
    const near = (x, y) => y !== x && y.st !== 'x' && Math.abs(gapDays(ymd(x.at), ymd(y.at))) < GAP; let cut = false;
    open.slice().reverse().forEach(x => { if (!x.vid && !x.man && L.some(y => near(x, y))) { x.st = 'x'; touch(x); cut = true; } });
    if (cut) { tidy(id); return true; }
    const soon = now + 20 * MIN, late = open.some(x => x.at < soon || (!x.man && L.some(y => y.at <= x.at && near(x, y)))); if (!late) return false;
    const busy = L.filter(x => !isOpen(x)).map(x => ymd(x.at)); let prev = busy.filter(d => d <= ymd(now)).pop() || '', moved = false;
    open.forEach(x => {
      const t = hm(x.at); let d = ymd(x.at);
      if (prev && d < plus(prev, GAP) && !(x.man && x.at > soon)) d = plus(prev, GAP);
      if (d < ymd(now)) d = ymd(now);
      if (at(d, t) < soon) d = plus(ymd(now), 1);
      while (busy.some(b => Math.abs(gapDays(b, d)) < GAP) && !(x.man && x.at > soon)) d = plus(d, 1);
      const n = at(d, t); if (n !== x.at) { x.at = n; touch(x); moved = true; }
      prev = d;
    });
    return moved;
  }
  function ensure(id) { // the next seven places: as soon as all are scheduled and the last one is four days away
    const L = list(id); if (L.some(isOpen)) return false;
    const last = L[L.length - 1], now = Date.now(); if (last && last.at > now + 4 * DAY) return false;
    const c = chan(id); let k = last ? (ORDER.indexOf(last.k) + 1) % 3 : 0, d = last ? plus(ymd(last.at), GAP) : plus(ymd(now), 1);
    if (d <= ymd(now)) d = plus(ymd(now), 1);
    for (let i = 0; i < N; i++) { const kind = ORDER[k], key = `${d}-${kind}`; if (!c.it[key]) c.it[key] = { id: key, k: kind, at: at(d, timeOf(id, kind)), st: 'new', up: now }; d = plus(d, GAP); k = (k + 1) % 3; }
    return true;
  }

  // ---------- which video ----------
  const secOf = (v) => { const p = String(v.duration || '').split(':').map(Number); return p.length > 1 && p.every(Number.isFinite) ? p.reduce((a, b) => a * 60 + b, 0) : 0; };
  const words = (s) => new Set((String(s || '').toLowerCase().match(/[\p{L}\p{M}]{3,}/gu) || []));
  const alike = (a, b) => { const x = words(a), y = words(b); if (!x.size || !y.size) return 0; let n = 0; x.forEach(w => { if (y.has(w)) n++; }); return n / Math.min(x.size, y.size); };
  function candidates(id, it) {
    const c = chan(id), now = Date.now();
    const src = id === state.selectedChannel && (state.videos || []).length ? state.videos : (chans().find(x => x.id === id)?.videos || []);
    const V = src.filter(v => /^[\w-]{11}$/.test(v.id) && v.type !== 'Short' && !/^(vid_|studio|custom)/.test(v.id) && secOf(v) >= 120 && Date.parse(v.publishedAt || '') < now - 12 * 3600000);
    const rest = Math.min(REST, V.length * GAP * DAY * 0.6); // a small channel comes round sooner
    const near = list(id).filter(x => x.id !== it.id && x.vt).sort((a, b) => Math.abs(a.at - it.at) - Math.abs(b.at - it.at)).slice(0, 4), taken = new Set(list(id).filter(x => x.id !== it.id && x.vid).map(x => x.vid));
    const ok = V.filter(v => !taken.has(v.id) && !(c.used[v.id] > now - rest) && !(c.hold[v.id] > now));
    const pace = (v) => (Number(v.views) || 0) / Math.sqrt(Math.max(2, (now - Date.parse(v.publishedAt)) / DAY)), rank = new Map(ok.slice().sort((a, b) => pace(a) - pace(b)).map((v, i) => [v.id, (i + 1) / ok.length]));
    const score = (v) => {
      const age = (now - Date.parse(v.publishedAt)) / DAY, sec = secOf(v); let s = rank.get(v.id) * (it.k === 'quiz' ? 0.45 : 0.7);
      if (it.k === 'promo') s += age < 14 ? 0.6 : age < 45 ? 0.2 : 0; // a new video first
      if (sec > 40 * 60) s -= it.k === 'quiz' ? 0.5 : 0.35;            // long streams cost a caption download and drift between topics
      if (v.type === 'Live') s -= 0.15;
      if (near.some(x => alike(x.vt, v.title) > 0.5)) s -= 0.6;        // not the same topic twice in a row
      return s + (hash(it.id + v.id) % 1000) / 1000 * 0.3;             // and not always the same few favourites
    };
    return ok.map(v => [score(v), v]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  // ---------- what the video says ----------
  let dbP = null;
  const db = () => dbP || (dbP = new Promise((res, rej) => { const q = indexedDB.open('ssiro_community', 1); q.onupgradeneeded = () => q.result.createObjectStore('tr'); q.onsuccess = () => res(q.result); q.onerror = () => { dbP = null; rej(q.error); }; }));
  async function trGet(vid) { try { const d = await db(); return await new Promise((res) => { const q = d.transaction('tr').objectStore('tr').get(vid); q.onsuccess = () => res(q.result?.t || ''); q.onerror = () => res(''); }); } catch (e) { return ''; } }
  async function trPut(vid, t) { try { const d = await db(), s = d.transaction('tr', 'readwrite').objectStore('tr'); s.put({ t, at: Date.now() }, vid); const k = s.getAllKeys(); k.onsuccess = () => { if (k.result.length > 60) s.delete(k.result.find(x => x !== vid)); }; } catch (e) {} }
  async function source(id, vid, sec, desc) {
    let t = await trGet(vid);
    if (!t) { t = await uapTranscript(id, { id: vid, durationSec: sec, privacy: 'public', title: '' }, { auto: true }); if (t) await trPut(vid, t); } // auto: only the official ways
    const own = String(desc || '').split('\n').filter(l => !/https?:|^#|©|copyright|disclaimer|subscribe|whatsapp|telegram|CC[ -]BY|license|\bcurid\b/i.test(l)).join('\n').trim();
    return t ? { t, d: own.slice(0, 900), full: true } : own.length >= 500 ? { t: '', d: own.slice(0, 4000), full: false } : null;
  }
  function pack(t, max = 12000) { // a long talk: whole passages spread over the video, never loose lines
    if (t.length <= max) return t;
    const L = t.split('\n'), size = 6, blocks = []; for (let i = 0; i < L.length; i += size) blocks.push(L.slice(i, i + size).join('\n'));
    const want = Math.max(1, Math.floor(max / (t.length / blocks.length))), out = [];
    for (let i = 0; i < want; i++) { const b = blocks[Math.floor(i * blocks.length / want)]; if (b !== out[out.length - 1]) out.push(b); }
    return out.join('\n…\n').slice(0, max);
  }

  // ---------- checks a machine can make ----------
  const DEV0 = /[०-९]/g, dig = (s) => String(s || '').replace(DEV0, c => String(c.charCodeAt(0) - 0x966));
  const plain = (s) => dig(s).normalize('NFC').toLowerCase().replace(/[\u093c\u200c\u200d]/g, '').replace(/ँ/g, 'ं');
  const toks = (s) => plain(s).match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  const nums = (s) => (dig(s).match(/\d[\d,]*(?:\.\d+)?/g) || []).map(x => x.replace(/,/g, '').replace(/\.0+$/, ''));
  function index(src) { // every word of the source with its moment in the video
    const W = []; let t = '';
    `${src.t}\n`.split('\n').forEach(l => { const m = l.match(/^\s*\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*/); if (m) t = m[1]; const body = m ? l.slice(m[0].length) : l; (body.match(/[^\s]+/g) || []).forEach(raw => { const k = toks(raw)[0]; if (k) W.push({ k, raw, t }); }); });
    (String(src.d).match(/[^\s]+/g) || []).forEach(raw => { const k = toks(raw)[0]; if (k) W.push({ k, raw, t: '' }); });
    return W;
  }
  // The words a draft rests on must really stand in the source, close together. What he sees is the source, not the AI's copy of it.
  function find(W, quote) {
    const q = toks(String(quote).replace(/\[?\d{1,2}:\d{2}(?::\d{2})?\]?/g, ' ')).slice(0, 40); if (q.length < 4) return null;
    const need = new Map(); q.forEach(w => need.set(w, (need.get(w) || 0) + 1));
    const len = Math.min(W.length, Math.round(q.length * 1.25) + 1), have = new Map(); let hit = 0, best = 0, pos = 0;
    const add = (w) => { const n = (have.get(w) || 0) + 1; have.set(w, n); if (n <= (need.get(w) || 0)) hit++; }, del = (w) => { const n = have.get(w); if (n <= (need.get(w) || 0)) hit--; have.set(w, n - 1); };
    for (let i = 0; i < W.length; i++) { add(W[i].k); if (i >= len) del(W[i - len].k); if (hit > best) { best = hit; pos = Math.max(0, i - len + 1); } }
    if (best / q.length < 0.8) return null;
    while (pos < W.length - 1 && !need.has(W[pos].k)) pos++;
    return { t: W[pos].t, s: W.slice(pos, pos + Math.min(len, 32)).map(w => w.raw).join(' ').slice(0, 220) };
  }
  // words that can hurt the channel: abuse of people and communities, calls to act against somebody
  const HURT = new RegExp(`(^|[^\\p{L}\\p{M}])(${['मुल्ले', 'मुल्लों', 'कटुए', 'कटुआ', 'कटमुल्ला', 'कटमुल्ले', 'जिहादी', 'जेहादी', 'विधर्मी', 'भीमटे', 'भीमटा', 'धर्मद्रोही', 'देशद्रोही', 'गद्दार', 'गद्दारों', 'हरामी', 'सूअर', 'कुत्ते', 'कुत्तों', 'औकात', 'मारो', 'मार डालो', 'काट डालो', 'सबक सिखाओ', 'सबक सिखाना', 'बहिष्कार करो', 'पाखंडी', 'धूर्त', 'मूर्ख', 'मूर्खों', 'जाहिल', 'जाहिलों', 'अंधभक्त', 'अंधभक्तों', 'दुश्मनों'].join('|')})(?=$|[^\\p{L}\\p{M}])`, 'u');
  const bodyOf = (k, x) => k === 'quiz' ? [x.q, ...(x.o || []), x.ex] : [x.tx, x.head, ...(x.pts || [])];
  const wc = (s) => (String(s || '').match(/[^\s]+/g) || []).length;
  function shape(k, x) { // length and language; also used after his own edits
    const out = [], txt = bodyOf(k, x).filter(Boolean).join('\n');
    if (k === 'quiz') {
      if (String(x.q || '').trim().length < 15) out.push('सवाल बहुत छोटा है');
      if ((x.o || []).length < 3 || (x.o || []).some(o => !String(o).trim())) out.push('कम से कम 3 भरे हुए विकल्प चाहिए');
      (x.o || []).forEach((o, i) => { if (String(o).length > LIM.opt) out.push(`विकल्प ${i + 1}: ${LIM.opt} अक्षर से लंबा`); });
      if (new Set((x.o || []).map(o => toks(o).join(' '))).size < (x.o || []).length) out.push('दो विकल्प एक जैसे हैं');
      if (String(x.ex || '').length > LIM.ex) out.push(`Explanation ${LIM.ex} अक्षर से लंबा`);
    } else if (wc(x.tx) < 20) out.push('पोस्ट बहुत छोटी है');
    const h = txt.match(HURT); if (h) out.push(`"${h[2]}" शब्द से चैनल को नुकसान हो सकता है`);
    return out;
  }
  function problems(k, x, src, W) { // what is wrong with an AI draft, in words it can use for the next try
    const out = shape(k, x), txt = bodyOf(k, x).filter(Boolean).join('\n');
    if (typeof NO_MYTH_RE !== 'undefined' && NO_MYTH_RE.test(txt)) out.push('calls the subject mythology or legend');
    const lines = (k === 'quiz' ? [x.q, x.ex] : String(x.tx).split('\n')).filter(Boolean);
    if (lines.some(sxLatinHeavy)) out.push('English lines');
    if (k !== 'quiz') {
      if (SX_AI_PHRASES.test(x.tx)) out.push('uses a forbidden phrase');
      if (lines.length < 3) out.push('not split into short lines');
      if (k === 'promo' && wc(x.tx) > 120) out.push('longer than 100 words');
      if (k === 'story' && wc(x.tx) > 190) out.push('longer than 170 words');
      if (k === 'story' && (!x.head || (x.pts || []).length < 2 || x.pts.some(p => String(p).length > 90))) out.push('head or the 3 short points are missing or too long');
    }
    const pf = (Array.isArray(x.proof) ? x.proof : [x.proof]).filter(Boolean).map(p => find(W, p)).filter(Boolean);
    if (!pf.length || (k === 'story' && pf.length < 2)) out.push('proof words are not in SOURCE: copy them exactly');
    const have = new Set(nums(`${src.t} ${src.d} ${src.title}`)), said = nums(k === 'quiz' ? [x.q, x.o?.[x.ok], x.ex].join(' ') : txt);
    const odd = [...new Set(said.filter(n => !have.has(n) && !(k !== 'quiz' && Number(n) <= 10)))]; if (odd.length) out.push(`numbers that are not in SOURCE: ${odd.slice(0, 5).join(', ')}`);
    x.pf = pf.slice(0, 4);
    return out;
  }

  // ---------- the writer and the reader ----------
  const RULES = `FACTS
- Use only what SOURCE says. Nothing from your own knowledge, even if it is true.
- The speaker often repeats another person's claim in order to answer it. Never present a claim he refutes as a fact.
- Numbers, dates and names exactly as in SOURCE. If SOURCE is unsure, be unsure too ("लगभग", "माना जाता है").
- "proof": 6 to 25 words copied from SOURCE word for word, one for each important fact.
SAFETY (the channel must never get a strike)
- Argue with a claim, never with people. No insult, mockery or blame of any religion, sect, caste, community, language or country.
- Never name a living person, a YouTuber, another channel or a political party. Say "एक दावा" instead.
- No call to act against anybody, no anger for its own sake, no "बदला", "दुश्मन".
- Striking is welcome, but only because the evidence itself is striking. No exaggeration, no "100%", no promise the video does not keep.`;
  const TASK = {
    quiz: `Write YouTube community QUIZ posts. Each one asks about a different fact of the video.
- "q": one clear question, 40 to 160 characters, understandable without the video, with exactly one right answer. Do not write "इस वीडियो में".
- "o": 4 answers, each at most 70 characters, same kind and similar length. The wrong ones are believable but clearly wrong according to SOURCE. Never "इनमें से सभी" or "कोई नहीं".
- "ok": number of the right answer, 1 to 4.
- "ex": why it is right, 1 or 2 simple Hindi sentences, at most 260 characters, with the evidence (inscription, text, site, date).
- Ask for knowledge, not for opinion. Nothing that makes a faith or community look bad.
JSON: {"drafts":[{"q":"","o":["","","",""],"ok":1,"ex":"","proof":["..."]}]}`,
    promo: `Write YouTube community posts that make people want to watch this video today.
- "tx": 40 to 90 words, 5 to 8 short lines. Name one concrete piece of evidence from it. Leave one question open that the video answers.
JSON: {"drafts":[{"tx":"","proof":["..."]}]}`,
    story: `Write YouTube community posts that tell the heart of this video in short, so that even somebody who never opens it learns something, and then wants the full proof.
- "tx": 80 to 150 words, short lines. First line: the most striking fact. Then the 3 strongest points of the video in the order that builds up, each on its own line. Last lines: what it means, and a natural nudge to watch and comment.
- "head": headline for the picture, 3 to 7 Hindi words, at most 42 characters, no full stop.
- "pts": the same 3 points for the picture, each at most 60 characters.
JSON: {"drafts":[{"tx":"","head":"","pts":["","",""],"proof":["one for each point"]}]}`
  };
  const srcText = (src) => `TITLE: ${src.title}\n${src.d ? `DESCRIPTION (his own text):\n${src.d}\n` : ''}${src.t ? `TRANSCRIPT:\n${src.p}` : ''}`;
  const idOfProvider = (r) => (getActiveProviders().find(p => String(r.providerUsed || '').startsWith(p.name)) || {}).id || '';
  const ask = (sys, user, o = {}) => runMasterAI({ taskType: 'seo', json: true, manual: !!o.manual, quiet: true, fresh: !!o.fresh, avoid: o.avoid || [], maxTokens: o.max || 4200, temperature: o.temp ?? 0.8, timeoutMs: 60000, hedgeAfterMs: 20000, deadlineMs: 110000, systemPrompt: sys, userPrompt: user, progressLabel: 'Community plan', demoFallbackFn: () => '' })
    .catch(() => ({ text: '', providerUsed: '', fails: {} }));
  const parse = (r) => { try { return obj(extractJsonFromAI(r.text)); } catch (e) { return {}; } };
  const cut = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

  function draftOf(k, x) { // tidy what came back
    x = obj(x);
    if (k === 'quiz') {
      const o = (Array.isArray(x.o) ? x.o : []).map(s => sxClean(s).replace(/^\s*(?:[1-4१-४A-Da-d][.)]\s*)/, '').replace(/\n+/g, ' ')).slice(0, 4), ok = Number(x.ok) - 1;
      return o[ok] === undefined ? null : { q: sxClean(x.q), o, ok, ex: sxClean(x.ex).replace(/\n+/g, ' '), proof: x.proof };
    }
    const tx = sxClean(x.tx); if (!tx) return null;
    return { tx, ...(k === 'story' ? { head: cut(sxClean(x.head), 60).replace(/[।.]+$/, ''), pts: (Array.isArray(x.pts) ? x.pts : []).map(p => cut(sxClean(p), 100).replace(/[।.]+$/, '')).filter(Boolean).slice(0, 3) } : {}), proof: x.proof };
  }
  const READER = `You are the strict last reader before a Hindi history channel publishes. You protect its name. Read SOURCE, then each DRAFT.
For every draft return:
- "answer" (quiz only): the number of the one option that SOURCE supports. 0 if SOURCE does not settle it, if two options could be right, or if the question is unclear.
- "false": every line that SOURCE does not support, or that turns a claim the speaker refutes into a fact, or that exaggerates. Empty if all is supported.
- "attack": every line that insults, mocks or blames a religion, sect, caste, community, language, country or living person, names a YouTuber or party, or calls for action against anybody. Empty if none.
- "hindi" 0-10: correct, natural spoken Hindi that a thoughtful person would type himself.
- "pull" 0-10: would his viewers stop and take part?
Be hard: when in doubt, put the line in "false".
JSON only: {"r":[{"n":1,"answer":0,"false":[],"attack":[],"hindi":0,"pull":0}]}`;
  const show = (k, d, i) => k === 'quiz' ? `DRAFT ${i + 1}\nQuestion: ${d.q}\n${d.o.map((o, j) => `${j + 1}) ${o}`).join('\n')}` : `DRAFT ${i + 1}\n${d.tx}${d.head ? `\n[Picture] ${d.head} / ${d.pts.join(' / ')}` : ''}`;

  // three drafts → machine checks → second reader → the best one (and up to two more that also passed)
  async function compose(chId, k, src, o = {}) {
    const W = index(src), name = chans().find(c => c.id === chId)?.title || sxChannelName(); let fix = '', why = [];
    src.p = pack(src.t);
    for (let round = 0; round < 2; round++) {
      const sys = k === 'quiz' ? `You write for "${name}", a Hindi YouTube channel run by an independent researcher of Indian history (archaeology, inscriptions, original texts). Plain spoken Hindi in Devanagari.` : sxVoice(name);
      const w = await ask(`${sys}\n${TASK[k]}\nWrite 3 different drafts.\n${RULES}\nReturn JSON only.`, `${srcText(src)}${o.not ? `\n\nAlready used, write something else:\n${o.not}` : ''}${fix ? `\n\nYour last drafts were rejected: ${fix}. Write 3 new ones without these faults.` : ''}`, { manual: o.manual, fresh: o.fresh || round > 0, avoid: ['ollama'] });
      if (!aiOk(w)) return { ai: false, why: aiFailList(w.fails) };
      const by = idOfProvider(w), local = by === 'ollama';
      if (local && k === 'quiz') return { ai: false, why: ['PC वाला AI क्विज़ के लिए पक्का नहीं है, ऑनलाइन AI का इंतज़ार है'] };
      const raw = parse(w), D3 = (Array.isArray(raw.drafts) ? raw.drafts : [raw]).map(x => draftOf(k, x)).filter(Boolean).slice(0, 3), bad = [];
      const good = D3.filter(x => { const p = problems(k, x, src, W); if (p.length) bad.push(...p); return !p.length; });
      if (!good.length) { why = bad.length ? bad : ['no usable draft']; fix = [...new Set(why)].slice(0, 6).join('; '); continue; }
      const r = await ask(READER, `SOURCE\n${srcText(src)}\n\n${good.map((d, i) => show(k, d, i)).join('\n\n')}`, { manual: o.manual, fresh: o.fresh || round > 0, avoid: [by, 'ollama'], max: 1800, temp: 0.1 });
      if (!aiOk(r)) return { ai: false, why: aiFailList(r.fails) };
      const marks = parse(r).r, R = Array.isArray(marks) ? marks : [];
      const pass = good.map((d, i) => {
        const m = R.find(x => Number(x?.n) === i + 1); if (!m) return null;
        const f = [m.false, m.attack].flatMap(x => Array.isArray(x) ? x : x ? [x] : []).map(x => cut(x, 120)).filter(Boolean);
        if (k === 'quiz' && Number(m.answer) !== d.ok + 1) f.push('the right answer is not clear from SOURCE');
        if (!(Number(m.hindi) >= 6)) f.push('the Hindi does not sound natural');
        if (f.length) { bad.push(...f); return null; }
        return { d, s: Number(m.hindi) + Number(m.pull || 0) * 1.3 };
      }).filter(Boolean).sort((a, b) => b.s - a.s).map(x => x.d);
      if (pass.length) return { drafts: pass.map(d => finish(k, d, src)), by: String(w.providerUsed || '').replace(/\s*\(.*$/, ''), local };
      why = bad; fix = [...new Set(bad)].slice(0, 6).join('; ');
    }
    return { why };
  }
  function finish(k, d, src) {
    const o = { pf: d.pf };
    if (k !== 'quiz') return Object.assign(o, { tx: d.tx }, d.head ? { head: d.head, pts: d.pts } : {});
    const order = d.o.map((x, i) => [hash(d.q + i + x), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]); // the right answer does not always stand first
    const key = new Set(toks(d.o[d.ok])), near = (p) => toks(p.s).filter(x => key.has(x)).length, t = d.pf.filter(p => p.t).sort((a, b) => near(b) - near(a))[0]?.t, ex = d.ex.trim(); // the moment in the video that shows the answer
    return Object.assign(o, { q: d.q, o: order.map(i => d.o[i]), ok: order.indexOf(d.ok), ex: t && ex.length < 440 ? `${ex} (वीडियो में ${t} पर)` : ex });
  }

  // ---------- one post ----------
  const BODY = ['q', 'o', 'ok', 'ex', 'tx', 'head', 'pts', 'pf'];
  const bodyIn = (x) => Object.fromEntries(BODY.filter(f => x[f] !== undefined).map(f => [f, x[f]]));
  async function write(id, key, o = {}) {
    const c0 = chan(id).it[key]; if (!c0 || !isOpen(c0)) return { skip: 1 };
    const hold = (vid, days) => { chan(id).hold[vid] = Date.now() + days * DAY; save(); };
    const keep = o.same && c0.vid, pool = keep ? [{ id: c0.vid, title: c0.vt, duration: '', sec: c0.sec }] : candidates(id, c0).filter(v => v.id !== o.notVid);
    if (!pool.length) return { none: 1, why: ['इस समय कोई नया वीडियो नहीं बचा, जो हाल में इस्तेमाल न हुआ हो'] };
    let why = [], tries = 0;
    for (const v of pool) {
      if (tries >= 3) break;
      const live = await uapLiveVideo(id, v.id, true);
      if (live.status?.privacyStatus !== 'public' || live.snippet?.liveBroadcastContent === 'upcoming') { hold(v.id, 14); if (keep) return { why: ['यह वीडियो अब public नहीं है'] }; continue; }
      const title = live.snippet.title || v.title, sec = v.sec || secOf(v); tries++;
      const s = await source(id, v.id, sec, live.snippet.description);
      if (!s) { hold(v.id, 30); why = ['वीडियो का ट्रांसक्रिप्ट नहीं मिला']; continue; }
      s.title = title;
      const r = await compose(id, c0.k, s, { manual: o.manual, fresh: o.same, not: o.same ? c0.q || c0.tx : '' });
      if (r.ai === false) return r;
      if (!r.drafts) { why = ['लिखी हुई पोस्ट जाँच में पास नहीं हुई']; try { addLog('Community plan', `${KIND[c0.k].n} rejected (${cut(title, 40)}): ${(r.why || []).join('; ').slice(0, 160)}`, 'amber'); } catch (e) {} if (!keep) hold(v.id, 30); continue; }
      const it = chan(id).it[key]; if (!it || !isOpen(it)) return { skip: 1 }; // scheduled meanwhile, or changed on the other device
      if (it.edited && !o.manual) return { skip: 1 };
      BODY.forEach(f => delete it[f]); Object.assign(it, r.drafts[0], { alts: r.drafts.slice(1, 3), vid: v.id, vt: cut(title, 120), sec, st: 'ready', by: r.by, local: r.local ? 1 : 0, wr: Date.now(), edited: 0 });
      touch(it); delete UI.img[key]; save(); return { ok: 1, it };
    }
    return { why };
  }
  const sayWhy = (w) => [...new Set(w || [])].filter(Boolean).slice(0, 3).join(' · ');

  // ---------- keeping the plan full ----------
  const todo = (id) => list(id).filter(x => isOpen(x) && !x.vid);
  const actOld = (id) => Date.now() - (chan(id).act?.at || 0) > 14 * DAY;
  function why() { // '' = there is work
    const ids = chans().map(c => c.id).filter(on); if (!ids.length) return 'बंद है';
    const inn = ids.filter(login); if (!inn.length) return '⚠ Google लॉगिन चाहिए';
    if (Object.values(UI.busy).some(Boolean)) return 'अभी लिख रहा है';
    const wait = dev.get().wait || 0;
    if (inn.some(id => actOld(id) && !(wait > Date.now()))) return '';
    if (!inn.some(id => { const L = list(id), last = L[L.length - 1]; return todo(id).length || (!L.some(isOpen) && !(last && last.at > Date.now() + 4 * DAY)); })) return inn.some(id => waiting(id)) ? 'पोस्ट तैयार हैं, शेड्यूल करना बाकी' : 'अगले दो हफ़्ते पूरे';
    return wait > Date.now() ? `दोबारा कोशिश ${tShort(wait)}` : '';
  }
  async function run() { // the 24x7 job: one post at a time, official reads only
    const y = why(); if (y) return y;
    for (const id of chans().map(c => c.id).filter(x => on(x) && login(x))) {
      const nm = chans().find(c => c.id === id)?.title || '';
      if (actOld(id)) { try { await readActivity(id); } catch (e) { if (e.code) throw e; const c = chan(id); c.act = { ...(c.act || { n: 0, h: [], days: 0 }), at: Date.now() - 11 * DAY }; save(); } } // comments off or refused: again in three days
      if (ensure(id) | tidy(id)) { save(); paint(); }
      const x = todo(id)[0]; if (!x) continue;
      UI.busy[id] = x.id; paint(); UAP_BG++;
      try {
        const r = await write(id, x.id); if (r.skip) return 'कुछ नया नहीं';
        if (r.ok) { dev.put({ wait: 0 }); UI.err[id] = ''; return `✓ ${nm}: ${KIND[x.k].n} तैयार, ${cut(r.it.vt, 46)}`; }
        dev.put({ wait: Date.now() + (r.ai === false ? 40 : r.none ? 720 : 90) * MIN }); UI.err[id] = sayWhy(r.why);
        return { ok: false, msg: `${KIND[x.k].n} नहीं बनी: ${UI.err[id] || 'जाँच में पास नहीं हुई'}` };
      } catch (e) { dev.put({ wait: Date.now() + (e.code === 'quota' ? 180 : 40) * MIN }); UI.err[id] = String(e.message || e).slice(0, 140); return { ok: false, msg: UI.err[id] }; }
      finally { UI.busy[id] = ''; UAP_BG = Math.max(0, UAP_BG - 1); paint(); }
    }
    return 'अगले दो हफ़्ते पूरे';
  }
  async function byHand(fn) { window.__ssiroUserWork = (window.__ssiroUserWork || 0) + 1; try { return await fn(); } finally { window.__ssiroUserWork = Math.max(0, (window.__ssiroUserWork || 1) - 1); } }
  async function prepare(id) { // all that is missing, now
    if (UI.busy[id]) return; UI.tried[id] = Date.now(); UI.err[id] = '';
    if (!login(id)) { UI.err[id] = 'login'; paint(); return; }
    if (!aiOn()) { UI.err[id] = 'ai'; paint(); return; }
    await byHand(async () => {
      UI.busy[id] = '*'; paint();
      const P = window.SSIRO_Progress ? SSIRO_Progress.begin({ hi: 'कम्युनिटी पोस्ट तैयार कर रहा है', en: 'Preparing community posts' }) : null; let made = 0;
      try {
        if (actOld(id)) { P?.step({ hi: 'आपके दर्शकों का समय देख रहा है', en: 'Looking at when your viewers are active' }, 2, 8); try { await readActivity(id); } catch (e) { if (e.code === 'nologin') throw e; } }
        if (ensure(id) | tidy(id)) save();
        const T = todo(id);
        for (let i = 0; i < T.length; i++) {
          UI.busy[id] = T[i].id; paint(); P?.step({ hi: `पोस्ट ${i + 1}/${T.length}: वीडियो पढ़ना, लिखना, जाँचना`, en: `Post ${i + 1}/${T.length}: reading, writing, checking` }, 8 + i * 90 / T.length, 8 + (i + 1) * 90 / T.length);
          const r = await write(id, T[i].id, { manual: true }); if (r.ok) { made++; if (!UI.sel) UI.sel = T[i].id; continue; }
          UI.err[id] = sayWhy(r.why) || UI.err[id]; if (r.ai === false || r.none) break; // the AIs are busy: the 24x7 job goes on later
        }
      } catch (e) { UI.err[id] = e.code === 'nologin' ? 'login' : String(e.message || e).slice(0, 160); }
      UI.busy[id] = ''; const left = todo(id).length;
      if (made && !left) P?.done({ hi: 'सब पोस्ट तैयार', en: 'All posts are ready' }); else if (made) P?.done({ hi: `${made} तैयार, ${left} बाद में अपने-आप`, en: `${made} ready, ${left} later by itself` }); else P?.fail({ hi: 'अभी नहीं बनी', en: 'Not ready yet' });
      paint();
    });
  }
  async function again(id, key, o) { // his tap: rewrite this one, or take another video
    if (UI.busy[id]) { toast('पहले वाला काम पूरा होने दें'); return; } const x = chan(id).it[key]; if (!x) return;
    if (x.edited && !confirm('इस पोस्ट में आपके बदलाव हैं। नई लिखवाने पर वे हट जाएँगे। लिखवाएँ?')) return;
    UI.busy[id] = key; UI.err[id] = ''; UI.edit = false; paint();
    await byHand(async () => {
      try { const r = await write(id, key, { manual: true, ...o }); if (!r.ok) { UI.err[id] = sayWhy(r.why); toast('नई नहीं बनी, पुरानी वैसी ही है', 'error'); } }
      catch (e) { UI.err[id] = String(e.message || e).slice(0, 160); }
      UI.busy[id] = ''; UI.copied = {}; paint();
    });
  }
  const waiting = (id) => list(id).filter(ready).length;

  // ---------- what is copied ----------
  const link = (x) => `https://www.youtube.com/watch?v=${x.vid}`;
  function fields(x) {
    if (x.k === 'quiz') return [
      { k: 'q', l: 'Question', t: `${x.q}\n\n${['जवाब इस वीडियो में है 👇', 'पूरा प्रमाण इस वीडियो में है 👇', 'जवाब के बाद पूरा वीडियो देखिए 👇'][hash(x.id) % 3]}\n${link(x)}` },
      ...x.o.map((o, i) => ({ k: 'o' + i, l: `Answer ${i + 1}`, t: o, ok: i === x.ok })),
      { k: 'ex', l: 'Explanation', t: x.ex }];
    return [{ k: 'tx', l: 'Post', t: `${x.tx}\n\n${['▶️ पूरा वीडियो यहाँ देखिए:', '👇 पूरा वीडियो यहाँ है:', '▶️ पूरी बात इस वीडियो में:'][hash(x.id) % 3]}\n${link(x)}` }];
  }

  // ---------- the picture of a summary: only text, drawn here in his channel's font ----------
  function wrap(g, text, w) { const out = []; let l = ''; String(text).split(/\s+/).forEach(x => { const t = l ? `${l} ${x}` : x; if (l && g.measureText(t).width > w) { out.push(l); l = x; } else l = t; }); if (l) out.push(l); return out; }
  function even(g, text, w) { const n = wrap(g, text, w).length; let L = wrap(g, text, w); for (let x = w; n > 1 && x > w * 0.5; x -= 20) { const t = wrap(g, text, x); if (t.length > n) break; L = t; } return L; } // no single word left alone on the last line
  function drawCard(x, name) {
    const S = 1080, P = 84, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, S, S); bg.addColorStop(0, '#2A1A12'); bg.addColorStop(1, '#120C09'); g.fillStyle = bg; g.fillRect(0, 0, S, S);
    const glow = g.createRadialGradient(S * 0.85, 40, 40, S * 0.85, 40, 760); glow.addColorStop(0, 'rgba(230,57,70,.34)'); glow.addColorStop(1, 'rgba(230,57,70,0)'); g.fillStyle = glow; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(244,201,126,.28)'; g.lineWidth = 2; g.strokeRect(36, 36, S - 72, S - 72);
    g.textBaseline = 'alphabetic'; const F = (n) => { g.font = `700 ${n}px Khand, "Noto Sans Devanagari", sans-serif`; };
    F(38); g.fillStyle = '#F4C97E'; g.fillText(name, P, 126);
    const plan = (h, p) => { F(h); const H = even(g, x.head, S - 2 * P); F(p); const Q = (x.pts || []).map(t => wrap(g, t, S - 2 * P - 104)); return { h, p, H, Q, tall: H.length * h * 1.28 + 60 + Q.reduce((a, q) => a + q.length * p * 1.42 + 34, 0) }; }; // 1.28 and 1.42: no matra touches the next line
    let L = null; for (const [h, p] of [[124, 56], [112, 54], [100, 50], [88, 46], [76, 42], [66, 38]]) { L = plan(h, p); if (L.tall <= 760 && L.H.length <= 3) break; }
    let y = 180 + Math.max(0, (760 - L.tall) / 2) + L.h * 0.8;
    F(L.h); g.fillStyle = '#FFF6E6'; L.H.forEach(l => { g.fillText(l, P, y); y += L.h * 1.28; });
    y += 2; g.fillStyle = '#E63946'; g.fillRect(P, y - L.h * 0.55, 132, 8); y += 44;
    L.Q.forEach((q, i) => {
      F(L.p * 1.25); g.fillStyle = '#F4C97E'; g.fillText('१२३'[i], P, y + L.p * 0.1);
      F(L.p); g.fillStyle = '#F3E7D3'; q.forEach(l => { g.fillText(l, P + 104, y); y += L.p * 1.42; }); y += 34;
    });
    F(34); g.fillStyle = 'rgba(244,201,126,.85)'; g.fillText('पूरे प्रमाण वीडियो में', P, S - 84);
    return c.toDataURL('image/jpeg', 0.93);
  }
  async function picture(id, x) {
    const mode = UI.pic[x.id] || (x.head ? 'card' : 'thumb'), key = `${x.id}|${mode}|${x.up}`; if (UI.img[x.id]?.key === key) return UI.img[x.id].src;
    let src = '';
    if (mode === 'card' && x.head) { try { await document.fonts?.load('700 60px Khand', 'अक'); } catch (e) {} src = drawCard(x, chans().find(c => c.id === id)?.title || sxChannelName()); }
    else { src = (typeof SSIRO_THUMB_MEM !== 'undefined' && SSIRO_THUMB_MEM[x.vid]) || ''; if (!src) { try { src = (await fetchYtThumbImages(x.vid))?.full || ''; } catch (e) {} } }
    UI.img[x.id] = { key, src }; return src;
  }
  const blobOf = async (src) => (await fetch(src)).blob();
  async function savePic(id, x) {
    const src = await picture(id, x); if (!src) { toast('यह तस्वीर यहाँ नहीं उतर पाई, Card चुनें', 'error'); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(await blobOf(src)); a.download = `community-${ymd(x.at)}.jpg`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    UI.copied[x.id + 'img'] = 1; toast('तस्वीर सेव हुई', 'success'); paint();
  }

  // ---------- screen ----------
  const view = () => { try { return localStorage.getItem(LS_VIEW) === 'plan' ? 'plan' : 'now'; } catch (e) { return 'now'; } };
  const setView = (v) => { try { localStorage.setItem(LS_VIEW, v); } catch (e) {} };
  function switchHtml() {
    const v = view(), n = waiting(state.selectedChannel);
    return `<div class="sx-seg cm-sw" role="tablist" aria-label="View"><button type="button" role="tab" aria-selected="${v === 'now'}" data-cm="view" data-v="now" class="${v === 'now' ? 'on' : ''}">Share now</button><button type="button" role="tab" aria-selected="${v === 'plan'}" data-cm="view" data-v="plan" class="${v === 'plan' ? 'on' : ''}">Community plan${n ? `<b class="cm-n">${n}</b>` : ''}</button></div>`;
  }
  const btn = (act, icon, label, cls = '', attr = '') => `<button type="button" class="sx-ibtn ${cls}" data-cm="${act}" title="${label}" aria-label="${label}" ${attr}>${ic(icon)}</button>`;
  const ERR = { login: ['इस चैनल का Google लॉगिन चाहिए', 'login', 'log-in', 'Sign in'], ai: ['पहले कोई AI key जोड़ें', 'keys', 'key-round', 'Add a key'] };

  function html() {
    const id = state.selectedChannel;
    if (!real(id)) return `<div id="cmRoot" class="bento-card cm-empty"><b>Connect your channel</b><span>पहले अपना YouTube चैनल जोड़ें, फिर यहाँ पोस्ट तैयार होंगी।</span></div>`;
    if (on(id) && (ensure(id) | tidy(id))) setTimeout(save, 0);
    const L = shown(id), open = L.filter(isOpen), done = L.filter(x => x.st === 'done'), busy = UI.busy[id], n = L.filter(x => ready(x)).length;
    let x = L.find(y => y.id === UI.sel); if (!x) { x = open.find(ready) || open[0] || L[L.length - 1]; UI.sel = x ? x.id : ''; }
    const e = UI.err[id], E = ERR[e], tab = (y) => { const K = KIND[y.k], s = y.st === 'done' ? 'done' : y.vid ? 'ready' : 'new'; return `<button type="button" class="cm-day is-${s} ${x && y.id === x.id ? 'on' : ''}" style="--c:${K.c}" data-cm="sel" data-id="${esc(y.id)}" title="${K.n}, ${dLong(y.at)}"><span class="cm-d1">${fmt(y.at, { weekday: 'short' })}</span><span class="cm-d2">${fmt(y.at, { day: 'numeric' })}</span>${ic(s === 'done' ? 'check' : busy === y.id ? 'loader-circle' : K.ic)}</button>`; };
    const row = (y) => { const K = KIND[y.k]; return `<button type="button" class="cm-row ${x && y.id === x.id ? 'on' : ''} ${y.st === 'done' ? 'is-done' : ''}" style="--c:${K.c}" data-cm="sel" data-id="${esc(y.id)}"><span class="cm-row-ic">${ic(y.st === 'done' ? 'check' : busy === y.id ? 'loader-circle' : K.ic)}</span><span class="cm-row-tx"><b>${dLong(y.at)} · ${tShort(y.at)}</b><span>${y.vid ? esc(String(y.q || y.tx).split('\n')[0]) : busy === y.id ? 'लिख रहा है…' : 'बाकी है'}</span></span></button>`; };
    return `<div id="cmRoot" class="sx-wrap cm">
     <div class="sx-main">
      <div class="bento-card cm-head">
        <div class="cm-top"><div class="cm-ttl"><b>${L.length ? `${fmt(L[0].at, { day: 'numeric', month: 'short' })} to ${fmt(L[L.length - 1].at, { day: 'numeric', month: 'short' })}` : 'Community plan'}</b><span>${done.length}/${L.length} scheduled${n ? ` · ${n} ready` : ''}</span></div>
          <div class="cm-acts">${todo(id).length || !L.length ? btn('prepare', 'wand-sparkles', 'Prepare posts now', `sx-ibtn-main ${busy ? 'cm-spin' : ''}`, busy ? 'disabled' : '') : ''}${btn('set', 'clock', 'Times', UI.set ? 'sx-on' : '')}</div></div>
        <div class="sx-prog"><i style="width:${L.length ? Math.round(done.length / L.length * 100) : 0}%"></i></div>
        <div class="cm-days">${L.map(tab).join('')}</div>
        ${UI.set ? setHtml(id) : ''}
        ${E ? `<div class="cm-note"><span>${E[0]}</span>${btn(E[1], E[2], E[3], 'sx-ibtn-s')}</div>` : e ? `<div class="cm-note"><span>${esc(e)}${todo(id).length ? '। बाकी पोस्ट थोड़ी देर बाद अपने-आप बनेंगी।' : ''}</span></div>` : ''}
        ${L.length && !open.length ? `<div class="cm-note is-ok"><span>सब लग गईं। अगली 7 पोस्ट ${dLong(Math.max(Date.now(), L[L.length - 1].at - 4 * DAY))} से अपने-आप बनने लगेंगी।</span></div>` : ''}
      </div>
      ${x ? postHtml(id, x, L) : ''}
      ${helpToggle('community_plan', `<ul class="fa-bullets"><li>ऐप हर दूसरे दिन की एक पोस्ट तैयार रखता है: क्विज़, वीडियो प्रमोशन, सारांश।</li><li>पोस्ट पढ़ें, फिर लाल <b>YouTube</b> बटन दबाएँ: पहला हिस्सा कॉपी होगा और YouTube खुलेगा।</li><li>बाकी हिस्से यहाँ एक-एक दबाकर कॉपी करें और वहाँ पेस्ट करें।</li><li>PC पर <b>Post</b> के पास वाला तीर, फिर <b>Schedule post</b>। फ़ोन पर ऊपर घड़ी का निशान। यहाँ लिखी तारीख़ और समय चुनें।</li><li>लग जाए तो <b>✓ Scheduled</b> दबाएँ, अगली पोस्ट सामने आ जाएगी।</li><li>YouTube पर पोस्ट सिर्फ़ आप डालते हैं, ऐप वहाँ कुछ नहीं दबाता।</li><li><b>Proof</b> में वीडियो के वही शब्द हैं जिन पर पोस्ट टिकी है। डालने से पहले एक बार देख लें।</li></ul>`, 'कैसे लगाएँ?')}
     </div>
     <aside class="sx-side bento-card cm-side" aria-label="Posts"><div class="sx-side-hd"><b>Posts</b><span class="sx-count">${done.length}/${L.length}</span></div>${L.map(row).join('')}</aside>
    </div>`;
  }
  function setHtml(id) {
    const c = chan(id), a = c.act && c.act.n >= 120 ? c.act : null, mine = ORDER.some(k => c.cfg.t[k]);
    return `<div class="cm-set">
      <div class="cm-times">${ORDER.map(k => `<label><span style="--c:${KIND[k].c}">${ic(KIND[k].ic)}${KIND[k].n}</span><input type="time" step="900" data-cm-time="${k}" value="${timeOf(id, k)}" aria-label="${KIND[k].n} time" /></label>`).join('')}</div>
      <div class="cm-basis"><span>${a ? `समय आपके दर्शकों के ${a.n} कमेंट से निकला है (पिछले ${a.days} दिन), यानी वे किस घंटे लिखते हैं। यह अनुमान है, YouTube पोस्ट के अपने आँकड़े ऐप को नहीं देता।` : 'अभी आम समय रखा है। आपके दर्शकों के कमेंट पढ़ने के बाद ऐप इसे खुद सुधारेगा।'}</span>${mine ? btn('auto-time', 'rotate-ccw', 'Use suggested times', 'sx-ibtn-s') : ''}</div>
      <label class="cm-auto"><span>Prepare by itself</span><input type="checkbox" data-cm-on ${c.cfg.off ? '' : 'checked'} /></label></div>`;
  }
  function postHtml(id, x, L) {
    const K = KIND[x.k], busy = UI.busy[id] === x.id, done = x.st === 'done', i = L.findIndex(y => y.id === x.id) + 1, edit = UI.edit && x.vid && !done;
    const head = `<div class="cm-ph"><span class="cm-badge" style="--c:${K.c}">${ic(K.ic)}${K.n}</span><span class="sx-count">${i}/${L.length}</span></div>
      <div class="cm-when"><div><b>${dLong(x.at)}</b><b>${tShort(x.at)}</b></div>${done ? '' : btn('date', 'calendar-clock', 'Change date and time', UI.date ? 'sx-on' : '')}</div>
      ${UI.date && !done ? `<div class="cm-date"><input type="date" data-cm-d value="${ymd(x.at)}" min="${ymd(Date.now())}" aria-label="Date" /><input type="time" step="900" data-cm-t value="${hm(x.at)}" aria-label="Time" /></div>` : ''}`;
    if (!x.vid || busy) return `<div class="bento-card sx-card cm-post" style="--c:${K.c}">${head}<div class="cm-wait">${busy || UI.busy[id] ? `<div class="sx-skel"><i></i><i></i><i></i><i class="sx-skel-s"></i></div><span>${busy ? 'वीडियो पढ़कर लिख रहा है, फिर दूसरा AI जाँचेगा' : 'इसकी बारी आने वाली है'}</span>` : '<span>यह पोस्ट अभी नहीं बनी। ऊपर जादुई छड़ी दबाएँ, या ऐप खुद बना लेगा।</span>'}</div></div>`;
    const F = fields(x), next = F.find(f => !UI.copied[x.id + f.k]), bad = x.edited ? shape(x.k, x) : [];
    const field = (f) => `<div class="cm-f ${f.ok ? 'is-right' : ''} ${UI.copied[x.id + f.k] ? 'is-copied' : ''} ${next && next.k === f.k ? 'is-next' : ''}"><div class="cm-f-b"><em>${f.l}${f.ok ? `<b>${ic('circle-check')}Correct</b>` : ''}</em><div class="sx-text">${sxRichHtml(f.t)}</div></div>${done ? '' : `<button type="button" class="sx-ibtn sx-ibtn-s" data-cm="copy" data-f="${f.k}" title="Copy ${f.l}" aria-label="Copy ${f.l}">${ic(UI.copied[x.id + f.k] ? 'check' : 'copy')}</button>`}</div>`;
    const ed = (f, l, v, rows, max) => `<label class="cm-e"><em>${l}</em><textarea data-cm-e="${f}" rows="${rows}" class="sx-edit" ${max ? `maxlength="${max}"` : ''}>${esc(v)}</textarea></label>`;
    const editor = x.k === 'quiz'
      ? ed('q', 'Question', x.q, 3) + x.o.map((o, j) => `<div class="cm-e cm-eo"><input type="radio" name="cmok" data-cm-ok="${j}" ${j === x.ok ? 'checked' : ''} aria-label="Correct answer" /><input class="sx-input" data-cm-e="o${j}" value="${esc(o)}" maxlength="${LIM.opt}" aria-label="Answer ${j + 1}" /></div>`).join('') + ed('ex', 'Explanation', x.ex, 3, LIM.ex)
      : ed('tx', 'Post', x.tx, 9) + (x.head !== undefined ? ed('head', 'Picture headline', x.head, 1, 60) + (x.pts || []).map((p, j) => ed('p' + j, `Picture point ${j + 1}`, p, 1, 90)).join('') : '');
    const mode = UI.pic[x.id] || (x.head ? 'card' : 'thumb'), im = UI.img[x.id];
    if (x.k === 'story' && !edit && im?.key !== `${x.id}|${mode}|${x.up}`) picture(id, x).then(paint).catch(() => {});
    const pic = x.k !== 'story' || edit ? '' : `<div class="cm-pic"><div class="cm-pic-h"><div class="sx-seg cm-seg2"><button type="button" data-cm="pic" data-v="card" class="${mode === 'card' ? 'on' : ''}">Card</button><button type="button" data-cm="pic" data-v="thumb" class="${mode === 'thumb' ? 'on' : ''}">Thumbnail</button></div>${done ? '' : btn('save', UI.copied[x.id + 'img'] ? 'check' : 'download', 'Save picture')}</div>${im?.key === `${x.id}|${mode}|${x.up}` ? (im.src || mode === 'thumb' ? `<img src="${esc(im.src || `https://i.ytimg.com/vi/${x.vid}/hqdefault.jpg`)}" alt="Picture of the post" class="${mode === 'thumb' ? 'is-wide' : ''}" />` : '') : '<div class="cm-pic-w"></div>'}</div>`;
    return `<div class="bento-card sx-card cm-post" style="--c:${K.c}">${head}
      ${edit ? `<div class="cm-ed">${editor}</div>` : `<div class="cm-fs">${F.map(field).join('')}</div>`}${pic}
      ${bad.length ? `<div class="cm-note"><span>${bad.map(esc).join('<br>')}</span></div>` : ''}
      ${x.local ? '<div class="cm-note"><span>इसे PC वाले AI ने लिखा है, डालने से पहले ध्यान से पढ़ें।</span></div>' : ''}
      <details class="cm-proof" ${keepOpen('cm_proof')}><summary>${ic('shield-check')}<span>Proof</span></summary><div class="cm-vid"><img src="https://i.ytimg.com/vi/${esc(x.vid)}/mqdefault.jpg" alt="" loading="lazy" /><span>${esc(x.vt)}</span></div><ul>${(x.pf || []).map(p => `<li>${p.t ? `<b>${esc(p.t)}</b>` : ''}<span>${esc(p.s)}</span></li>`).join('')}</ul></details>
      <div class="cm-foot"><div class="sx-actions-l">${done ? btn('undo', 'undo-2', 'Not scheduled yet') : `${btn('edit', edit ? 'check' : 'pencil', edit ? 'Done editing' : 'Edit', edit ? 'sx-on' : '')}${(x.alts || []).length && !edit ? btn('alt', 'layers', `Next draft (${x.alts.length} more)`) : ''}${btn('rewrite', 'refresh-cw', 'Write again')}${btn('other', 'shuffle', 'Another video')}${btn('thumbs', 'images', '3 thumbnails for this video')}`}</div>
      ${done ? `<span class="cm-done">${ic('circle-check')}Scheduled</span>` : `<div class="cm-go"><button type="button" class="cm-yt" data-cm="open" title="Copy and open YouTube" ${edit || bad.length ? 'disabled' : ''}>${BRAND_SVG.youtube}<span>YouTube</span></button><button type="button" class="cm-ok" data-cm="done" ${edit || bad.length ? 'disabled' : ''}>${ic('check')}<span>Scheduled</span></button></div>`}</div>
    </div>`;
  }
  function paint() {
    try { if (state.activeTab !== 'repurpose' || view() !== 'plan') { renderNavDot(); return; } } catch (e) { return; }
    const el = document.getElementById('cmRoot'); if (!el) return;
    const a = document.activeElement; if (a && el.contains(a) && /^(TEXTAREA|INPUT)$/.test(a.tagName) && a.type !== 'checkbox' && a.type !== 'radio') return; // never under his fingers
    const sc = el.querySelector('.cm-days')?.scrollLeft || 0, t = document.createElement('div'); t.innerHTML = typeof lightenInlineImages === 'function' ? lightenInlineImages(html()) : html();
    el.replaceWith(t.firstElementChild); const s = document.querySelector('#cmRoot .cm-days'); if (s) s.scrollLeft = sc;
    after();
  }
  const renderNavDot = () => { try { renderSidebarNav(); lucide.createIcons(); } catch (e) {} };
  function after() {
    try { if (window.lucide) lucide.createIcons(); } catch (e) {}
    document.querySelectorAll('#cmRoot .sx-edit').forEach(grow);
    const sw = document.querySelector('.cm-sw'); if (sw) { const t = document.createElement('div'); t.innerHTML = switchHtml(); sw.replaceWith(t.firstElementChild); }
  }
  const grow = (ta) => { ta.style.height = 'auto'; ta.style.height = `${Math.max(44, ta.scrollHeight + 2)}px`; };
  function opened() { // he looks at the plan: what is missing is written at once, unless another device is on it
    const id = state.selectedChannel; UI.img = {}; after(); // a new thumbnail may have been put on a video meanwhile
    if (!on(id) || UI.busy[id] || !login(id) || !aiOn() || !todo(id).length || Date.now() - (UI.tried[id] || 0) < 15 * MIN || (dev.get().wait || 0) > Date.now()) return;
    try { if (!SSIRO_24x7.gateState().ok || SSIRO_24x7.running() === 'community') return; } catch (e) {}
    prepare(id);
  }

  async function act(b) {
    const a = b.getAttribute('data-cm'), id = state.selectedChannel, x = chan(id).it[UI.sel];
    if (a === 'view') { setView(b.getAttribute('data-v')); renderAll(); return; }
    if (a === 'sel') { UI.sel = b.getAttribute('data-id'); UI.edit = UI.date = false; paint(); return; }
    if (a === 'set') { UI.set = !UI.set; paint(); return; }
    if (a === 'prepare') { prepare(id); return; }
    if (a === 'login') { try { openChannelConnectModal(); } catch (e) {} return; }
    if (a === 'keys') { state.activeTab = 'autopilot'; renderAll(); return; }
    if (a === 'auto-time') { const was = ORDER.map(k => timeOf(id, k)); chan(id).cfg = { ...chan(id).cfg, t: {}, up: Date.now() }; retime(id, was); save(); paint(); return; }
    if (!x) return;
    if (a === 'date') { UI.date = !UI.date; paint(); }
    else if (a === 'edit') { UI.edit = !UI.edit; paint(); }
    else if (a === 'copy') { const f = fields(x).find(y => y.k === b.getAttribute('data-f')); if (f && await sxCopyNow(f.t)) { UI.copied[x.id + f.k] = 1; toast(`${f.l} copied`, 'success'); } paint(); }
    else if (a === 'open') {
      const f = fields(x)[0]; await sxCopyNow(f.t); UI.copied[x.id + f.k] = 1;
      window.open(`https://www.youtube.com/channel/${id}/community?show_create_dialog=1`, '_blank', 'noopener,noreferrer'); // only opens the page; everything there is his
      toast(x.k === 'quiz' ? 'Question copied. YouTube पर Quiz चुनें और पेस्ट करें' : 'Post copied. YouTube पर पेस्ट करें'); paint();
    }
    else if (a === 'done') {
      x.st = 'done'; x.doneAt = Date.now(); delete x.un; x.alts = []; touch(x); chan(id).used[x.vid] = x.at; save();
      const n = shown(id).find(y => ready(y) && y.at > x.at) || shown(id).find(ready); UI.sel = n ? n.id : x.id; UI.edit = UI.date = false; UI.copied = {};
      toast(n ? `✓ अगली: ${dLong(n.at)}, ${tShort(n.at)}` : '✓ सब पोस्ट लग गईं', 'success'); paint(); document.getElementById('mainContent')?.scrollTo?.({ top: 0, behavior: 'smooth' });
    }
    else if (a === 'undo') { x.st = 'ready'; x.un = Date.now(); delete x.doneAt; touch(x); tidy(id); save(); paint(); }
    else if (a === 'alt') { const now = bodyIn(x), n = x.alts[0]; BODY.forEach(f => delete x[f]); Object.assign(x, n); x.alts = [...x.alts.slice(1), now]; touch(x); UI.copied = {}; save(); paint(); }
    else if (a === 'rewrite') again(id, x.id, { same: true });
    else if (a === 'other') again(id, x.id, { notVid: x.vid });
    else if (a === 'pic') { UI.pic[x.id] = b.getAttribute('data-v'); delete UI.copied[x.id + 'img']; paint(); }
    else if (a === 'save') savePic(id, x);
    else if (a === 'thumbs') {
      const v = (state.videos || []).find(y => y.id === x.vid); if (!v) { toast('यह वीडियो लिस्ट में नहीं मिला, पहले Sync करें', 'error'); return; }
      if (v.health?.code === 'growing') toast('यह वीडियो अभी अच्छा चल रहा है, थंबनेल बदलना ज़रूरी नहीं');
      handoffVideoToThumbnailLab(v);
    }
  }
  document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-cm]'); if (b && !b.disabled) { e.preventDefault(); act(b).catch(er => toast(String(er.message || er).slice(0, 140), 'error')); } });
  document.addEventListener('input', (e) => {
    const f = e.target.getAttribute?.('data-cm-e'); if (!f) return; const x = chan(state.selectedChannel).it[UI.sel]; if (!x) return; const v = e.target.value;
    if (/^o\d$/.test(f)) { x.o = x.o.slice(); x.o[+f[1]] = v; } else if (/^p\d$/.test(f)) { x.pts = x.pts.slice(); x.pts[+f[1]] = v; } else x[f] = v;
    x.edited = 1; touch(x); if (e.target.tagName === 'TEXTAREA') grow(e.target); clearTimeout(UI.t); UI.t = setTimeout(save, 700);
  });
  document.addEventListener('change', (e) => {
    const el = e.target, id = state.selectedChannel; if (!el.getAttribute) return;
    const k = el.getAttribute('data-cm-time');
    if (k && /^\d\d:\d\d$/.test(el.value)) { const was = ORDER.map(q => timeOf(id, q)); const c = chan(id); c.cfg = { ...c.cfg, t: { ...c.cfg.t, [k]: el.value }, up: Date.now() }; retime(id, was); save(); el.blur(); paint(); return; }
    if (el.hasAttribute('data-cm-on')) { const c = chan(id); c.cfg = { ...c.cfg, off: el.checked ? 0 : 1, up: Date.now() }; save(); paint(); return; }
    const x = chan(id).it[UI.sel]; if (!x) return;
    if (el.hasAttribute('data-cm-ok')) { x.ok = Number(el.getAttribute('data-cm-ok')); x.edited = 1; touch(x); save(); return; }
    if (el.hasAttribute('data-cm-d') || el.hasAttribute('data-cm-t')) {
      const d = document.querySelector('#cmRoot [data-cm-d]').value, t = document.querySelector('#cmRoot [data-cm-t]').value; if (!d || !t) return;
      const n = at(d, t); if (!(n > Date.now() + 20 * MIN)) { toast('आगे का समय चुनें', 'error'); return; }
      x.at = n; x.man = 1; touch(x); save(); el.blur(); paint();
    }
  });

  const label = { hi: 'Community plan (दो हफ़्ते की पोस्ट)', en: 'Community plan (two weeks of posts)' };
  if (window.SSIRO_24x7) SSIRO_24x7.register('community', { label, everyMin: 15, firstDelayMin: 6, ai: true, when: () => why() || true, run: () => run() });
  // for the spoken briefing: only when a full set waits for him
  function brief(id) { const n = waiting(id); return n && !todo(id).length ? n : 0; }
  window.SSIRO_Community = { html, switchHtml, view, setView, opened, changed, waiting, brief, run, why, prepare,
    _test: { chan, list, ensure, tidy, candidates, find, index, problems, shape, compose, write, draftOf, fields, bestHour, timeOf, readActivity, pack, drawCard, UI, reset: () => { D = null; }, at, ymd, hm, plus } };
})();
