// ============================================================================
// SSIRO YT OS — VIDEO LOCKER (v268)
// One permanent file per video: YouTube link, every photo / book / music / font with its licence and source,
// credits text, titles, tags, file fingerprints and notes.
//  - A "pack" (*.ssiro-pack.json) made with the edit fills it. PC: PC Engine finds it in Downloads by itself. Phone: Import.
//  - When the video is on the channel it is matched and its link is saved (length + title + credits, never title alone).
//  - Every upload without a pack is saved too, with the sources and licences written in its description.
//  - Credits check: a licence that needs a name (CC BY …) whose name is gone from the live description is shown in red.
//  - Claim kit: reply, sources and proof sheet for a wrong copyright claim.
// Data: IndexedDB `ssiro_locker` on the device + sync part `lk` (joined record by record, never replaced).
// "Clean Up" must never touch it. Nothing is written to YouTube without his click on "Add to YouTube".
// ============================================================================
(function () {
  'use strict';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m, t) => { try { showToast(m, t); } catch (e) {} };
  const str = (v, n) => String(v ?? '').replace(/\u0000/g, '').trim().slice(0, n);
  const web = (u) => /^https?:\/\/[^\s"'<>]+$/i.test(String(u || '').trim()) ? String(u).trim().slice(0, 600) : '';
  const flat = (t) => String(t || '').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
  const hash = (s) => { let h = 5381, g = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h = ((h * 33) ^ c) >>> 0; g = ((g * 31) + c) >>> 0; } return h.toString(36) + g.toString(36); };
  const isVid = (id) => /^[\w-]{11}$/.test(String(id || ''));
  const secs = (d) => String(d || '').split(':').reduce((a, n) => a * 60 + (parseInt(n, 10) || 0), 0);
  const day = (t) => t ? new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const kb = (n) => n >= 1048576 ? (n / 1048576).toFixed(n >= 104857600 ? 0 : 1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const ic = (n) => `<i data-lucide="${n}" class="lk-ic"></i>`;
  const ONE = 86400000, KEEP_GONE = 180 * ONE;

  // ---------- data ----------
  // r: { [id]: {id,k:'pack'|'auto',t,ch,cn,vid,pub,ty,made,dur,alt,ti[],tg,ds,cr,use:[{a,f}],files:[{n,s,h}],no,miss:[],chk,at,del} }
  // a: { [key]: {n,by,l,lu,u,ty,need,c,at} }
  let D = { r: {}, a: {} }, ready = false, waiting = [];
  const UI = { q: '', f: 'all', tab: 'videos', max: 30, busy: '', open: '' };
  let dbP = null;
  function db() {
    if (!dbP) dbP = new Promise((res, rej) => { const q = indexedDB.open('ssiro_locker', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => res(q.result); q.onerror = () => { dbP = null; rej(q.error); }; });
    return dbP;
  }
  async function dbGet(k) { const d = await db(); return new Promise((res, rej) => { const q = d.transaction('kv', 'readonly').objectStore('kv').get(k); q.onsuccess = () => res(q.result ?? null); q.onerror = () => rej(q.error); }); }
  async function dbPut(k, v) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(true); t.onerror = t.onabort = () => rej(t.error); }); }
  const obj = (v) => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  // pure: the newer copy of each record wins; a deleted record stays deleted unless it was saved again later
  function merge(x, y) {
    const out = { r: {}, a: {} };
    ['r', 'a'].forEach(p => {
      const A = obj(obj(x)[p]), B = obj(obj(y)[p]);
      new Set([...Object.keys(A), ...Object.keys(B)]).forEach(id => { const a = A[id], b = B[id]; out[p][id] = !a ? b : !b ? a : (Number(b.at) || 0) > (Number(a.at) || 0) ? b : a; });
    });
    Object.keys(out.r).forEach(id => { const r = out.r[id]; if (!r || typeof r !== 'object' || (r.del && r.k !== 'auto' && Date.now() - r.del > KEEP_GONE)) delete out.r[id]; });
    return out;
  }
  let saveT = null, saveP = Promise.resolve();
  function save(now) {
    clearTimeout(saveT);
    const go = () => { saveP = saveP.then(() => dbPut('data', D)).catch(e => { toast('Video Locker इस डिवाइस पर सेव नहीं हुआ: ' + (e?.message || e), 'error'); }); try { if (typeof cloudSyncMarkDirty === 'function') cloudSyncMarkDirty(); } catch (e) {} return saveP; };
    if (now) return go();
    saveT = setTimeout(go, 400);
  }
  const loaded = (async () => {
    let old = null, bad = false;
    for (let i = 0; i < 3; i++) { try { old = await dbGet('data'); bad = false; break; } catch (e) { bad = true; await new Promise(r => setTimeout(r, 400)); } }
    D = merge(old, D); ready = !bad;
    waiting.splice(0).forEach(v => { D = merge(D, v); });
    if (ready && old) paint();
    return ready;
  })();
  // part of the phone <-> PC sync (encrypted like everything else)
  try {
    SYNC_PARTS.lk = {
      get() { // edited videos, noted sources and his notes travel; a plain "link only" record is made on each device by itself, so the sync stays small
        if (!ready) return null;
        const r = {}, a = {};
        Object.keys(D.r).forEach(k => { const x = D.r[k]; if (x.k === 'pack' || x.use?.length || x.no) r[k] = x; else if (x.del) r[k] = { id: x.id, k: x.k, t: '', vid: x.vid, del: x.del, at: x.at }; });
        Object.values(r).forEach(x => (x.use || []).forEach(u => { if (D.a[u.a]) a[u.a] = D.a[u.a]; }));
        return Object.keys(r).length ? { r: sorted(r), a: sorted(a) } : null;
      },
      set(v) { if (!v || typeof v !== 'object') return; if (!ready) { waiting.push(v); return; } D = merge(D, v); saveP = saveP.then(() => dbPut('data', D)).catch(() => {}); paint(); }
    };
    if (!SYNC_ALL.includes('lk')) SYNC_ALL.push('lk');
  } catch (e) { console.warn('locker sync', e); }
  function sorted(o) { const n = {}; Object.keys(o).sort().forEach(k => { n[k] = o[k]; }); return n; } // same order on both devices = same fingerprint

  const live = () => Object.values(D.r).filter(r => !r.del);
  const byVid = (id) => live().find(r => r.vid === id);
  const chans = () => { try { return state.savedChannels || []; } catch (e) { return []; } };
  const chName = (r) => chans().find(c => c.id === r.ch)?.title || r.cn || '';
  const assets = (r) => (r.use || []).map(u => ({ ...u, x: D.a[u.a] })).filter(u => u.x);
  const needed = (r) => assets(r).filter(u => u.x.need);
  const link = (r) => r.vid ? 'https://youtu.be/' + r.vid : '';
  function touch(r) { r.at = Math.max(Date.now(), (r.at || 0) + 1); return r; }

  // ---------- licences ----------
  const KINDS = { photo: 'Photo', video: 'Video', book: 'Book page', music: 'Music', font: 'Font', voice: 'Voice', ai: 'AI made', graphic: 'Graphic', other: 'Other' };
  const needsName = (l) => /\bCC[\s-]*BY\b|attribution|creative commons(?!.*(?:zero|0))/i.test(l) && !/\bCC0\b|public domain/i.test(l);
  const isOwn = (x) => /^(own|original|अपना|अपने|मौलिक)/i.test(x.l) || ['ai', 'voice'].includes(x.ty);
  const isPd = (x) => /public domain|CC0|पब्लिक डोमेन|\bPD\b/i.test(x.l);
  function licUrl(l) {
    const m = String(l).match(/CC[\s-]*BY([\s-]*(?:SA|ND|NC)(?:[\s-]*(?:SA|ND))?)?\s*(\d\.\d)/i);
    if (m) return `https://creativecommons.org/licenses/by${(m[1] || '').toLowerCase().replace(/[\s-]+/g, '-').replace(/^-?/, m[1] ? '-' : '')}/${m[2]}/`;
    return /\bCC0\b/i.test(l) ? 'https://creativecommons.org/publicdomain/zero/1.0/' : '';
  }
  const creditLine = (x) => x.c || [x.n, [x.by, x.l].filter(Boolean).join(', ')].filter(Boolean).join(': ');
  function addAsset(s) {
    const x = { n: str(s.name, 200), by: str(s.author, 160), l: str(s.licence, 120), lu: web(s.licence_url), u: web(s.url), ty: KINDS[s.type] ? s.type : 'other', c: str(s.credit, 300) };
    if (!x.n) return '';
    if (!x.lu) x.lu = licUrl(x.l);
    x.need = s.attribution === true || (s.attribution !== false && needsName(x.l));
    const k = 'a' + hash(flat(x.u || (x.n + '|' + x.by + '|' + x.l)));
    const o = D.a[k];
    if (!o || JSON.stringify({ ...o, at: 0 }) !== JSON.stringify({ ...x, at: 0 })) D.a[k] = { ...(o || {}), ...x, at: Date.now() };
    return k;
  }

  // ---------- pack in ----------
  function readPack(p, quiet) {
    p = obj(p);
    if (Number(p.ssiro_pack) !== 1 || !str(p.title, 200)) throw new Error('यह SSIRO pack फ़ाइल नहीं है');
    const list = (v, n) => (Array.isArray(v) ? v : []).slice(0, n);
    const id = 'p' + hash(str(p.id, 120) || str(p.title, 200));
    const old = D.r[id], keep = old && !old.del ? old : null, rev = Number(p.rev) || 0;
    if (old && quiet && rev <= (old.rev || 0)) return { r: old, same: true }; // an old file found on another PC never replaces newer work or brings back a deleted one
    const use = [];
    list(p.sources, 300).forEach(s => { const k = addAsset(obj(s)); if (k && !use.some(u => u.a === k)) use.push({ a: k, f: str(obj(s).used_for, 160) }); });
    (keep?.use || []).forEach(u => { if (u.own && !use.some(x => x.a === u.a)) use.push(u); }); // sources he added himself stay
    const ch = chans().find(c => flat(c.title) === flat(p.channel)) || chans().find(c => p.channel && flat(c.title).includes(flat(p.channel)));
    const r = D.r[id] = touch({
      ...(keep || {}), id, pid: str(p.id, 120), k: 'pack', rev, t: str(p.title, 200), cn: str(p.channel, 100), ch: keep?.ch || ch?.id || '', vid: keep?.vid || (isVid(p.youtube_id) ? p.youtube_id : ''),
      made: str(p.made, 20), dur: Math.round(Number(p.duration_sec) || 0), alt: p.altered_content ? 1 : 0,
      ti: list(p.titles, 6).map(x => str(x, 200)).filter(Boolean), tg: str(Array.isArray(p.tags) ? p.tags.join(', ') : p.tags, 800), ds: str(p.description, 6000), cr: str(p.credits, 5000),
      use, files: list(p.files, 40).map(f => ({ n: str(obj(f).name, 200), s: Number(obj(f).bytes) || 0, h: str(obj(f).sha256, 64) })).filter(f => f.n),
      no: keep?.no || str(p.notes, 3000), at: keep?.at || 0
    });
    delete r.del;
    return { r, isNew: !keep };
  }
  async function importText(txt, quiet) {
    await loaded;
    let p; try { p = JSON.parse(String(txt).replace(/^\uFEFF/, '')); } catch (e) { throw new Error('फ़ाइल पढ़ी नहीं जा सकी'); }
    if (p && p.ssiro_locker_backup === 1) { D = merge(D, obj(p.data)); await save(true); paint(); if (!quiet) toast('Backup वापस आ गया'); return null; }
    const o = readPack(p, quiet); if (o.same) return null; matchAll(); await save(true); paint(); fileOnPc(o.r);
    if (!quiet) toast(o.isNew ? 'Locker में सुरक्षित' : 'Locker में अपडेट हुआ');
    return o;
  }

  // ---------- match a pack with the uploaded video ----------
  const words = (t) => new Set((String(t || '').toLowerCase().match(/[\p{L}\p{M}\p{N}]{2,}/gu) || []));
  const like = (a, b) => { const x = words(a), y = words(b); if (x.size < 2 || y.size < 2) return 0; let n = 0; x.forEach(w => { if (y.has(w)) n++; }); return n / Math.min(x.size, y.size) * Math.min(1, Math.min(x.size, y.size) / 3); };
  function score(r, v) { // v: {id,t,d,sec,ch}
    if (r.ch && v.ch && r.ch !== v.ch) return 0;
    let s = 0;
    if (r.dur > 20 && v.sec > 0) { const gap = Math.abs(r.dur - v.sec); if (gap <= 2) s += 3; else if (gap > Math.max(45, r.dur * .15)) return 0; }
    s += 3 * Math.max(0, ...[r.t, ...(r.ti || [])].map(t => like(t, v.t)));
    const nm = needed(r).map(u => flat(u.x.by || u.x.n)).filter(x => x.length > 3), fd = flat(v.d);
    if (nm.length >= 2) s += 4 * nm.filter(x => fd.includes(x)).length / nm.length;
    return s;
  }
  const SEEN = {}; // id -> full text read from YouTube in this session
  function videos() {
    const o = [], s = new Set();
    chans().forEach(c => (c.videos || []).forEach(v => { if (isVid(v?.id) && !s.has(v.id)) { s.add(v.id); const f = SEEN[v.id]; o.push({ id: v.id, t: f?.t || v.title || '', d: f ? f.d : v.description || '', full: !!f, sec: f?.sec || secs(v.duration), ch: c.id, pub: f?.pub || v.publishedAt || '', ty: v.type || 'Video' }); } }));
    return o;
  }
  function attach(r, v) {
    const auto = live().find(x => x.k === 'auto' && x.vid === v.id && x.id !== r.id);
    if (auto) { auto.del = Date.now(); touch(auto); }
    r.vid = v.id; r.pub = v.pub || ''; r.ty = v.ty || ''; if (v.ch) r.ch = v.ch; if (v.t) r.yt = str(v.t, 200);
    touch(r);
  }
  function matchAll() {
    const free = live().filter(r => r.k === 'pack' && !r.vid); if (!free.length) return 0;
    const taken = new Set(live().filter(r => r.k === 'pack' && r.vid).map(r => r.vid)), vs = videos().filter(v => !taken.has(v.id));
    let n = 0;
    free.forEach(r => {
      const from = r.made ? new Date(r.made).getTime() - 2 * ONE : 0;
      const c = vs.filter(v => !(from && v.pub && new Date(v.pub).getTime() < from)).map(v => ({ v, s: score(r, v) })).sort((a, b) => b.s - a.s);
      if (c[0] && c[0].s >= 4.2 && !(c[1] && c[0].s - c[1].s < 1)) { attach(r, c[0].v); n++; }
    });
    return n;
  }

  // ---------- credits check ----------
  function missing(r, text) {
    const f = flat(text);
    return needed(r).filter(u => { const by = flat(u.x.by), n = flat(u.x.n); return !(by.length > 2 ? f.includes(by) : n && f.includes(n)); }).map(u => u.a);
  }

  // ---------- a video without a pack: what its own description says ----------
  const LINE = /^[^\p{L}\p{N}]*(.{2,160}?)\s*[:：–—-]\s+(.{2,140}?)\s*,\s*(CC[\s-]?(?:BY|0)[^,;|()]{0,30}|Public Domain|CC0)\b/iu;
  function autoRec(v) {
    const id = 'v' + v.id, was = D.r[id]; if (was && was.del) return null;
    let cr = '', lic = [];
    try { const P = SSIRO_DescKeep.parse(v.d); cr = [...P.src, ...(P.src.length && P.lic.length ? [''] : []), ...P.lic].join('\n').trim(); lic = P.lic; } catch (e) {}
    const use = was?.use ? was.use.filter(u => u.own) : [];
    [...lic, ...cr.split('\n')].forEach(l => { const m = String(l).match(LINE); if (!m) return; const k = addAsset({ name: m[1], author: m[2], licence: m[3], type: 'other' }); if (k && !use.some(u => u.a === k)) use.push({ a: k, f: '' }); });
    const n = { id, k: 'auto', t: str(v.t, 200), ch: v.ch, vid: v.id, pub: v.pub, ty: v.ty, dur: v.sec, cr: str(cr, 5000), use, no: was?.no || '', files: [] };
    if (was && ['t', 'cr', 'pub', 'ty'].every(k => (was[k] || '') === (n[k] || '')) && JSON.stringify(was.use) === JSON.stringify(n.use)) return was;
    return D.r[id] = touch({ ...n, at: was?.at || 0 });
  }

  // ---------- 24x7 job ----------
  async function readLive(chId, ids) { // full text from YouTube: 1 unit for 50 videos
    const r = await uapApi(chId, 'GET', 'videos', { params: { part: 'snippet,contentDetails', id: ids.join(','), maxResults: 50 }, cost: 1, auto: true });
    (r.items || []).forEach(x => { SEEN[x.id] = { t: x.snippet?.title || '', d: x.snippet?.description || '', pub: x.snippet?.publishedAt || '', sec: typeof parseIsoDurSec === 'function' ? parseIsoDurSec(x.contentDetails?.duration) : 0, at: Date.now() }; });
    return new Set((r.items || []).map(x => x.id));
  }
  const hasLogin = (chId) => (typeof uapHasLogin === 'function' ? uapHasLogin(chId) : false);
  // a new upload whose sources were not written yet is read again for two weeks
  const again = (v) => { const r = D.r['v' + v.id]; return !!r && !r.del && !r.cr && Date.now() - new Date(v.pub || 0).getTime() < 14 * ONE && Date.now() - (SEEN[v.id]?.at || 0) > 12 * 3600000; };
  const due = () => {
    const have = new Set(live().map(r => r.vid).filter(Boolean)), gone = new Set(Object.values(D.r).filter(r => r.del && r.k === 'auto').map(r => r.vid));
    return {
      fresh: videos().filter(v => !gone.has(v.id) && (!have.has(v.id) || again(v))),
      check: live().filter(r => r.vid && needed(r).length && Date.now() - (r.chk || 0) > 6 * 3600000)
    };
  };
  async function tick({ manual = false } = {}) {
    await loaded; if (!ready) return 'स्टोरेज नहीं खुला';
    let added = 0, linked = 0, bad = 0, packs = 0, stop = '';
    packs = await pullPc(manual);
    for (const c of chans()) {
      const w = due(), fresh = w.fresh.filter(v => v.ch === c.id).sort((a, b) => String(b.pub).localeCompare(String(a.pub))).slice(0, manual ? 400 : 200), chk = w.check.filter(r => r.ch === c.id);
      const ids = [...new Set([...chk.map(r => r.vid), ...fresh.map(v => v.id)])];
      if (!ids.length) continue;
      const on = hasLogin(c.id);
      try { if (on) for (let i = 0; i < ids.length; i += 50) { const part = ids.slice(i, i + 50); const got = await readLive(c.id, part); part.forEach(id => { if (!got.has(id)) SEEN[id] = SEEN[id] || { t: '', d: '', none: 1, at: Date.now() }; }); } } catch (e) { stop = String(e.message || e).slice(0, 90); continue; }
      linked += matchAll();
      chk.forEach(r => { const s = SEEN[r.vid]; if (!s || s.none) return; const m = missing(r, s.d), same = JSON.stringify(m) === JSON.stringify(r.miss || []); r.chk = Date.now(); if (!same) { r.miss = m; touch(r); } });
      const have = new Set(live().filter(r => r.k === 'pack' || r.cr).map(r => r.vid));
      const now = new Map(videos().map(v => [v.id, v]));
      fresh.forEach(f => { const v = now.get(f.id); if (!v || have.has(v.id) || SEEN[v.id]?.none || (on && !v.full)) return; const was = D.r['v' + v.id]; const r = autoRec(v); if (r && r !== was) added++; });
    }
    linked += matchAll();
    for (const r of live().filter(x => x.k === 'pack' && x.vid && !x.chk && SEEN[x.vid] && !SEEN[x.vid].none)) { r.miss = missing(r, SEEN[r.vid].d); r.chk = Date.now(); touch(r); fileOnPc(r); }
    bad = live().filter(r => (r.miss || []).length).length;
    await save(true); paint();
    return [packs && `${packs} pack`, linked && `${linked} linked`, added && `${added} saved`, bad && `${bad} credits missing`, stop].filter(Boolean).join(' · ') || 'सब ठीक';
  }

  // ---------- PC: packs in Downloads come in by themselves; a real folder per video is kept ----------
  const pcOk = () => { try { return !!state.pcEngine?.connected && typeof window.csPc === 'function' && pcIsLocal(state.pcEngine.url); } catch (e) { return false; } };
  async function pullPc(loud) {
    if (!pcOk()) return 0;
    let n = 0;
    try {
      const j = await window.csPc('/api/locker/inbox', null, 15000);
      const done = (await dbGet('packs').catch(() => null)) || {};
      for (const f of (j.packs || [])) { if (done[f.sig]) continue; try { if (await importText(f.text, true)) n++; } catch (e) { if (loud) toast(`${f.name}: ${e.message}`, 'error'); } done[f.sig] = Date.now(); }
      await dbPut('packs', Object.fromEntries(Object.entries(done).slice(-400)));
      if (n) toast(`Video Locker: ${n} नया pack अपने-आप सेव`);
    } catch (e) { if (loud && e.status !== 404) toast('PC folder: ' + e.message, 'error'); }
    return n;
  }
  async function fileOnPc(r) {
    if (!pcOk() || r.k !== 'pack') return;
    try { await window.csPc('/api/locker/save', { folder: `${r.made || ''} ${r.t}`.trim(), files: { 'proof-sheet.html': proofHtml(r), 'license-log.csv': csv(r), 'credits.txt': creditsText(r), 'pack.json': JSON.stringify(packOut(r), null, 1) } }, 15000); } catch (e) {}
  }

  // ---------- texts ----------
  function creditsText(r) {
    if (r.cr) return r.cr;
    const l = needed(r).map(u => '• ' + creditLine(u.x)); return l.length ? 'Credits:\n' + l.join('\n') : '';
  }
  const missText = (r) => { const s = new Set(r.miss || []); return 'Image credits:\n' + assets(r).filter(u => s.has(u.a)).map(u => '• ' + creditLine(u.x) + (u.x.lu ? ` (${u.x.lu})` : '')).join('\n'); };
  const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const csv = (r) => '\uFEFF' + [['item', 'used_for', 'type', 'author', 'licence', 'licence_url', 'source', 'credit_needed'], ...assets(r).map(u => [u.x.n, u.f, KINDS[u.x.ty] || '', u.x.by, u.x.l, u.x.lu, u.x.u, u.x.need ? 'yes' : 'no'])].map(l => l.map(cell).join(',')).join('\r\n');
  const packOut = (r) => ({ ssiro_pack: 1, id: r.pid || r.id, rev: r.rev || 0, title: r.t, channel: chName(r), youtube_id: r.vid || '', made: r.made || '', duration_sec: r.dur || 0, altered_content: !!r.alt, titles: r.ti || [], tags: r.tg || '', description: r.ds || '', credits: r.cr || '', notes: r.no || '', files: (r.files || []).map(f => ({ name: f.n, bytes: f.s, sha256: f.h })), sources: assets(r).map(u => ({ name: u.x.n, used_for: u.f, type: u.x.ty, author: u.x.by, licence: u.x.l, licence_url: u.x.lu, url: u.x.u, attribution: !!u.x.need, credit: u.x.c })) });
  function proofHtml(r) {
    const a = (u) => u ? `<a href="${esc(u)}">${esc(u)}</a>` : '';
    return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Licence record</title><style>body{font:14px/1.5 system-ui,"Nirmala UI",sans-serif;max-width:1000px;margin:24px auto;padding:0 16px;color:#18181b}h1{font-size:20px;margin:0 0 4px}p{margin:2px 0;color:#52525b}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:12px}td,th{border:1px solid #d4d4d8;padding:6px 8px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#f4f4f5}</style><h1>${esc(r.yt || r.t)}</h1><p>Channel: ${esc(chName(r))}</p>${r.vid ? `<p>Video: ${a(link(r))}</p>` : ''}${r.pub ? `<p>Published: ${esc(day(r.pub))}</p>` : ''}${r.made ? `<p>Made: ${esc(r.made)}</p>` : ''}<table><tr><th>#</th><th>Material</th><th>Used for</th><th>Author</th><th>Licence</th><th>Source</th></tr>${assets(r).map((u, i) => `<tr><td>${i + 1}</td><td>${esc(u.x.n)}</td><td>${esc(u.f)}</td><td>${esc(u.x.by)}</td><td>${esc(u.x.l)}${u.x.lu ? '<br>' + a(u.x.lu) : ''}</td><td>${a(u.x.u)}</td></tr>`).join('')}</table>${(r.files || []).length ? `<table><tr><th>File</th><th>Size</th><th>SHA-256</th></tr>${r.files.map(f => `<tr><td>${esc(f.n)}</td><td>${f.s ? kb(f.s) : ''}</td><td>${esc(f.h)}</td></tr>`).join('')}</table>` : ''}</html>`;
  }
  const safe = (t) => String(t).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70) || 'video';
  // claim reply for the ticked items only; each sentence says just what the record says
  function claimText(r, keys) {
    const L = assets(r).filter(u => keys.includes(u.a)).map(u => {
      const x = u.x, src = x.u ? ` Source: ${x.u}` : '';
      if (isOwn(x)) return `- "${x.n}": this is my own original material made for this video.${src}`;
      if (isPd(x)) return `- "${x.n}"${x.by ? ` by ${x.by}` : ''}: ${/CC0/i.test(x.l) ? 'released under CC0' : 'in the public domain'}.${src}`;
      return `- "${x.n}"${x.by ? ` by ${x.by}` : ''}: used under the ${x.l || 'stated'} licence${x.lu ? ` (${x.lu})` : ''}.${x.need && !(r.miss || []).includes(u.a) && r.vid && r.chk ? ' Credit is given in the video description.' : ''}${src}`;
    });
    return `Video: ${r.yt || r.t}${r.vid ? `\n${link(r)}` : ''}\n\nThe claimed content is:\n${L.join('\n')}\n\nI keep a full record of the sources and licences of this video and can provide it on request.`;
  }
  function claimWay(r, keys) {
    const s = assets(r).filter(u => keys.includes(u.a)).map(u => isOwn(u.x) ? 'Original content' : isPd(u.x) ? 'Public domain' : 'License');
    return [...new Set(s)].join(' / ');
  }

  // ---------- put missing credits on YouTube (only on his click) ----------
  async function addToYouTube(r) {
    const lockOk = typeof metaLockTake !== 'function' || metaLockTake(r.vid, 'Video Locker');
    if (!lockOk) throw new Error('यह वीडियो अभी दूसरा टूल बदल रहा है, थोड़ी देर बाद');
    try {
      const v = await uapLiveVideo(r.ch, r.vid, false), s = v.snippet, old = s.description || '';
      const miss = missing(r, old), seen = JSON.stringify(r.miss || []); r.miss = miss;
      if (miss.length && JSON.stringify(miss) !== seen) { r.chk = Date.now(); touch(r); await save(true); paint(); return false; } // only what he has seen on screen is ever written
      if (miss.length) {
        const text = old.replace(/\s+$/, '') + '\n\n' + missText(r);
        if (new TextEncoder().encode(text).length > 5000) throw new Error('डिस्क्रिप्शन में जगह नहीं बची। Copy करके Studio में खुद डालें।');
        const snip = { title: s.title, description: text, categoryId: s.categoryId };
        if (s.tags) snip.tags = s.tags; if (s.defaultLanguage) snip.defaultLanguage = s.defaultLanguage; if (s.defaultAudioLanguage) snip.defaultAudioLanguage = s.defaultAudioLanguage;
        const res = await uapApi(r.ch, 'PUT', 'videos', { params: { part: 'snippet' }, body: { id: r.vid, snippet: snip }, cost: 50 });
        const got = res?.snippet?.description || text; SEEN[r.vid] = { ...(SEEN[r.vid] || {}), t: s.title, d: got, pub: s.publishedAt, at: Date.now() };
        r.miss = missing(r, got);
        chans().forEach(c => (c.videos || []).forEach(x => { if (x.id === r.vid) x.description = got; }));
      }
      r.chk = Date.now(); touch(r); await save(true); paint(); return true;
    } finally { if (typeof metaLockFree === 'function') metaLockFree(r.vid); }
  }

  // ---------- screen ----------
  function status(r) {
    if ((r.miss || []).length) return ['is-bad', `${r.miss.length} credit${r.miss.length > 1 ? 's' : ''} missing`];
    if (r.k === 'pack' && !r.vid) return ['is-warn', 'Not on YouTube yet'];
    if (needed(r).length && !r.chk && hasLogin(r.ch)) return ['', 'Checking credits'];
    if (r.k === 'pack') return ['is-ok', 'Protected'];
    return r.use?.length || r.cr ? ['is-ok', 'Sources saved'] : ['', 'Link saved'];
  }
  const FILT = [['all', 'All'], ['act', 'Needs action'], ['pack', 'Edited'], ['src', 'With sources']];
  const act = (r) => (r.miss || []).length || (r.k === 'pack' && !r.vid);
  function rows() {
    const q = UI.q.toLowerCase().split(/\s+/).filter(Boolean);
    return live().filter(r => UI.f === 'all' || (UI.f === 'act' ? act(r) : UI.f === 'pack' ? r.k === 'pack' : r.use?.length || r.cr))
      .filter(r => { if (!q.length) return true; const h = `${r.t} ${r.yt || ''} ${r.vid || ''} ${chName(r)} ${r.cr || ''} ${r.no || ''} ${assets(r).map(u => `${u.x.n} ${u.x.by} ${u.x.l} ${u.f}`).join(' ')}`.toLowerCase(); return q.every(w => h.includes(w)); })
      .sort((a, b) => (act(b) ? 1 : 0) - (act(a) ? 1 : 0) || String(b.pub || b.made || '').localeCompare(String(a.pub || a.made || '')));
  }
  const btn = (a, icon, label, id, cls = '') => `<button type="button" class="ak-btn ak-btn-sm lk-b ${cls}" data-lk="${a}" data-id="${esc(id)}" title="${label}" aria-label="${label}">${ic(icon)}</button>`;
  function rowHtml(r) {
    const [c, l] = status(r), n = assets(r).length;
    return `<div class="bento-card lk-row">
      <button type="button" class="lk-main wrap-ok" data-lk="open" data-id="${esc(r.id)}">
        ${r.vid ? `<img class="lk-th" loading="lazy" alt="" onerror="this.style.visibility='hidden'" src="https://i.ytimg.com/vi/${esc(r.vid)}/mqdefault.jpg">` : `<span class="lk-th lk-th0">${ic('film')}</span>`}
        <span class="lk-tx"><b>${esc(r.yt || r.t)}</b><span>${[esc(chName(r)), esc(day(r.pub || r.made)), n ? `${n} source${n > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')}</span><em class="ak-pill ${c}"><span></span>${esc(l)}</em></span>
      </button>
      <div class="lk-acts">${(r.miss || []).length ? btn('fix', 'circle-alert', 'Fix credits', r.id, 'ak-btn-danger') : ''}${n || r.cr ? btn('credits', 'copy', 'Copy credits', r.id) : ''}${n ? btn('claim', 'shield-check', 'Claim kit', r.id) : ''}${r.vid ? btn('yt', 'external-link', 'Open in Studio', r.id) : ''}</div>
    </div>`;
  }
  function assetRows() {
    const q = UI.q.toLowerCase().split(/\s+/).filter(Boolean), use = {};
    live().forEach(r => (r.use || []).forEach(u => { (use[u.a] = use[u.a] || []).push(r); }));
    return Object.entries(D.a).filter(([k]) => use[k]).map(([k, x]) => ({ k, x, v: use[k] })).filter(o => { const h = `${o.x.n} ${o.x.by} ${o.x.l} ${KINDS[o.x.ty] || ''} ${o.v.map(r => r.t).join(' ')}`.toLowerCase(); return q.every(w => h.includes(w)); }).sort((a, b) => b.v.length - a.v.length || a.x.n.localeCompare(b.x.n));
  }
  const assetHtml = (o) => `<div class="bento-card lk-as"><div class="lk-tx"><b>${esc(o.x.n)}</b><span>${[esc(KINDS[o.x.ty] || ''), esc(o.x.by)].filter(Boolean).join(' · ')}</span><span class="lk-tags"><em class="ak-pill ${o.x.need ? 'is-warn' : 'is-ok'}"><span></span>${esc(o.x.l || 'Licence not noted')}</em><em class="ak-pill">${o.v.length} video${o.v.length > 1 ? 's' : ''}</em></span></div>
    <div class="lk-acts">${btn('acopy', 'copy', 'Copy credit', o.k)}${o.x.u ? `<a class="ak-btn ak-btn-sm lk-b" href="${esc(o.x.u)}" target="_blank" rel="noopener noreferrer" title="Open source" aria-label="Open source">${ic('external-link')}</a>` : ''}</div></div>`;
  function listHtml() {
    const all = UI.tab === 'assets' ? assetRows() : rows(), cut = all.slice(0, UI.max);
    if (!ready) return '<div class="bento-card lk-empty">Opening…</div>';
    if (!all.length) return `<div class="bento-card lk-empty">${ic(UI.tab === 'assets' ? 'images' : 'archive')}<b>${UI.q || UI.f !== 'all' ? 'Nothing found' : 'Nothing saved yet'}</b><span>${UI.q || UI.f !== 'all' ? '' : 'एडिट के साथ मिली pack फ़ाइल Import करें'}</span></div>`;
    return cut.map(UI.tab === 'assets' ? assetHtml : rowHtml).join('') + (all.length > cut.length ? `<button type="button" class="ak-btn lk-more" data-lk="more">Show more (${all.length - cut.length})</button>` : '');
  }
  window.renderLockerView = function () {
    const L = live(), bad = L.filter(r => (r.miss || []).length).length, pk = L.filter(r => r.k === 'pack').length, as = assetRowsCount();
    const st = (i, k, v, c = '') => `<div class="ak-stat ${c}"><span class="ak-stat-ico">${ic(i)}</span><span><span class="ak-stat-k">${k}</span><span class="ak-stat-v">${v}</span></span></div>`;
    return `${typeof moduleHeader === 'function' ? moduleHeader('locker', `<button type="button" class="ak-btn ak-btn-dark" data-lk="import">${ic('file-down')}Import</button><button type="button" class="ak-btn lk-b" data-lk="check" title="Check now" aria-label="Check now">${ic('refresh-cw')}</button>`) : ''}
    <div id="lockerRoot" class="lk">
      <input type="file" id="lkFile" accept=".json,application/json" multiple hidden>
      <div class="ak-stats">${st('archive', 'Videos saved', L.length)}${st('clapperboard', 'Edited packs', pk)}${st('images', 'Sources', as)}${st(bad ? 'circle-alert' : 'shield-check', 'Credits missing', bad, bad ? 'is-bad' : 'is-ok')}</div>
      <div class="ak-tabs lk-tabs">${[['videos', 'Videos'], ['assets', 'Source library']].map(([k, l]) => `<button type="button" class="ak-tab ${UI.tab === k ? 'is-on' : ''}" data-lk="tab" data-k="${k}">${l}</button>`).join('')}</div>
      <input id="lkQ" class="ak-input" type="search" value="${esc(UI.q)}" placeholder="Search video, photo, book, author" aria-label="Search">
      ${UI.tab === 'videos' ? `<div class="lk-f">${FILT.map(([k, l]) => `<button type="button" class="ak-pill ${UI.f === k ? 'is-on' : ''}" data-lk="filter" data-k="${k}">${l}</button>`).join('')}</div>` : ''}
      <div id="lkList" class="lk-list">${listHtml()}</div>
      <details class="ak-fold"><summary>Backup</summary><div class="ak-btn-row"><button type="button" class="ak-btn" data-lk="backup">${ic('download')}Save backup</button><button type="button" class="ak-btn" data-lk="import">${ic('upload')}Restore</button></div></details>
      ${typeof helpToggle === 'function' ? helpToggle('locker', '<ul class="fa-bullets"><li>PC पर pack फ़ाइल Downloads में आते ही अपने-आप यहाँ सेव होती है, फ़ोन पर Import दबाएँ</li><li>वीडियो चैनल पर आते ही उसका लिंक अपने-आप जुड़ता है</li><li>ज़रूरी क्रेडिट डिस्क्रिप्शन से हटे तो लाल निशान दिखता है</li><li>Claim kit सिर्फ़ तब इस्तेमाल करें जब क्लेम सच में ग़लत हो</li></ul>') : ''}
    </div>`;
  };
  function assetRowsCount() { const s = new Set(); live().forEach(r => (r.use || []).forEach(u => { if (D.a[u.a]) s.add(u.a); })); return s.size; }
  let paintT = null;
  function paint() { clearTimeout(paintT); paintT = setTimeout(() => { try { if (state.activeTab !== 'locker') return; const a = document.activeElement; if (a && a.id === 'lkQ') return list(); renderAll(); } catch (e) {} }, 120); }
  function list() { const el = document.getElementById('lkList'); if (!el) return; el.innerHTML = listHtml(); try { lucide.createIcons(); } catch (e) {} }

  function detail(id) {
    const r = D.r[id]; if (!r || r.del) return;
    UI.open = id;
    const [c, l] = status(r), A = assets(r), ms = new Set(r.miss || []);
    const free = r.k === 'pack' && !r.vid ? videos().map(v => ({ v, s: score(r, v) })).sort((a, b) => b.s - a.s || String(b.v.pub).localeCompare(String(a.v.pub))).slice(0, 40) : [];
    const fold = (t, n, h, open) => h ? `<details class="ak-fold" ${open ? 'open' : ''}><summary>${t}${n ? ` <span>${n}</span>` : ''}</summary>${h}</details>` : '';
    openModal(r.yt || r.t, `<div class="lk lk-d">
      <div class="lk-tags"><em class="ak-pill ${c}"><span></span>${esc(l)}</em>${chName(r) ? `<em class="ak-pill">${esc(chName(r))}</em>` : ''}${r.alt ? '<em class="ak-pill is-warn">Altered content: Yes</em>' : ''}</div>
      ${r.vid ? `<div class="ak-line"><span class="min-w-0 lk-url">${esc(link(r))}</span><span class="ak-li-acts">${btn('link', 'copy', 'Copy link', id)}${btn('yt', 'external-link', 'Open in Studio', id)}</span></div>`
        : free.length ? `<label class="lk-lb">YouTube video<select class="ak-input" data-lk-link="${esc(id)}"><option value="">Links by itself after upload, or choose</option>${free.map(o => `<option value="${esc(o.v.id)}">${esc(o.v.t.slice(0, 90))}</option>`).join('')}</select></label>` : ''}
      ${ms.size ? `<div class="ak-line lk-bad"><span class="min-w-0"><b>${ms.size} credit missing on YouTube</b></span><span class="ak-li-acts"><button type="button" class="ak-btn ak-btn-sm" data-lk="fix" data-id="${esc(id)}">Fix</button></span></div>` : ''}
      <div class="lk-grid">
        ${A.length || r.cr ? `<button type="button" class="ak-btn" data-lk="credits" data-id="${esc(id)}">${ic('copy')}Credits</button>` : ''}
        ${A.length ? `<button type="button" class="ak-btn" data-lk="claim" data-id="${esc(id)}">${ic('shield-check')}Claim kit</button><button type="button" class="ak-btn" data-lk="proof" data-id="${esc(id)}">${ic('file-text')}Proof sheet</button><button type="button" class="ak-btn" data-lk="csv" data-id="${esc(id)}">${ic('table')}CSV</button>` : ''}
      </div>
      ${fold('Sources & licences', A.length, A.map(u => `<div class="lk-s ${ms.has(u.a) ? 'lk-bad' : ''}"><b>${esc(u.x.n)}</b><span>${[esc(u.f), esc(u.x.by)].filter(Boolean).join(' · ')}</span><span class="lk-tags"><em class="ak-pill ${u.x.need ? 'is-warn' : 'is-ok'}"><span></span>${esc(u.x.l || 'Licence not noted')}</em>${u.x.u ? `<a href="${esc(u.x.u)}" target="_blank" rel="noopener noreferrer">Source</a>` : ''}${u.x.lu ? `<a href="${esc(u.x.lu)}" target="_blank" rel="noopener noreferrer">Licence</a>` : ''}${u.own ? `<button type="button" data-lk="srcdel" data-id="${esc(id)}" data-a="${esc(u.a)}">Remove</button>` : ''}</span></div>`).join(''), true)}
      ${!A.length && r.cr ? fold('From the description', '', `<div class="lk-pre">${esc(r.cr)}</div>`, true) : ''}
      ${fold('Titles', r.ti?.length, (r.ti || []).map((t, i) => `<div class="ak-row lk-t"><span>${esc(t)}</span><button type="button" class="ak-btn ak-btn-sm lk-b" data-lk="title" data-id="${esc(id)}" data-i="${i}" title="Copy" aria-label="Copy">${ic('copy')}</button></div>`).join(''))}
      ${fold('Description', '', r.ds ? `<div class="lk-pre">${esc(r.ds)}</div><button type="button" class="ak-btn ak-btn-sm" data-lk="desc" data-id="${esc(id)}">${ic('copy')}Copy</button>` : '')}
      ${fold('Tags', '', r.tg ? `<div class="lk-pre">${esc(r.tg)}</div><button type="button" class="ak-btn ak-btn-sm" data-lk="tags" data-id="${esc(id)}">${ic('copy')}Copy</button>` : '')}
      ${fold('Files', r.files?.length, (r.files || []).map(f => `<div class="lk-s"><b>${esc(f.n)}</b><span>${f.s ? kb(f.s) : ''}</span></div>`).join(''))}
      ${fold('Add a source', '', `<div class="lk-form"><input class="ak-input" id="lkN" placeholder="Name"><input class="ak-input" id="lkBy" placeholder="Author"><input class="ak-input" id="lkL" placeholder="Licence, e.g. CC BY 4.0"><input class="ak-input" id="lkU" placeholder="Source link" inputmode="url"><select class="ak-input" id="lkTy">${Object.entries(KINDS).map(([k, x]) => `<option value="${k}">${x}</option>`).join('')}</select><button type="button" class="ak-btn ak-btn-dark" data-lk="srcadd" data-id="${esc(id)}">Add</button></div>`)}
      <label class="lk-lb">Notes<textarea class="ak-input" rows="2" data-lk-note="${esc(id)}">${esc(r.no || '')}</textarea></label>
      <div class="ak-row"><span class="ak-sub">${esc([r.made && 'Made ' + day(r.made), r.pub && 'Published ' + day(r.pub), r.chk && 'Checked ' + day(r.chk)].filter(Boolean).join(' · '))}</span><button type="button" class="ak-btn ak-btn-sm ak-btn-danger lk-b" data-lk="del" data-id="${esc(id)}" title="Delete" aria-label="Delete">${ic('trash-2')}</button></div>
    </div>`);
  }
  function claimKit(id) {
    const r = D.r[id]; if (!r) return;
    openModal('Claim kit', `<div class="lk lk-d" data-lk-claim="${esc(id)}">
      <div class="ak-sub">क्लेम किस चीज़ पर आया है, उसी को चुनें। जवाब तभी भेजें जब क्लेम सच में ग़लत हो, ग़लत विवाद से चैनल पर स्ट्राइक आ सकती है।</div>
      <div class="lk-pick">${assets(r).map(u => `<label><input type="checkbox" value="${esc(u.a)}"><span><b>${esc(u.x.n)}</b><em>${esc([u.f, u.x.l].filter(Boolean).join(' · '))}</em></span></label>`).join('')}</div>
      <div id="lkClaimOut"></div></div>`);
  }
  function claimPaint() {
    const box = document.querySelector('[data-lk-claim]'), out = document.getElementById('lkClaimOut'); if (!box || !out) return;
    const r = D.r[box.getAttribute('data-lk-claim')], keys = [...box.querySelectorAll('input:checked')].map(x => x.value);
    if (!keys.length) { out.innerHTML = ''; return; }
    const mis = (r.miss || []).some(k => keys.includes(k));
    out.innerHTML = `${mis ? '<div class="ak-line lk-bad"><span class="min-w-0"><b>इसका क्रेडिट डिस्क्रिप्शन में नहीं है। पहले क्रेडिट जोड़ें।</b></span></div>' : ''}
      <div class="ak-line"><span class="min-w-0">YouTube में चुनें: <b>${esc(claimWay(r, keys))}</b></span></div><textarea class="ak-input" id="lkClaimTx" rows="9">${esc(claimText(r, keys))}</textarea>
      <div class="ak-btn-row"><button type="button" class="ak-btn ak-btn-dark" data-lk="claimcopy">${ic('copy')}Copy reply</button><button type="button" class="ak-btn" data-lk="proof" data-id="${esc(r.id)}">${ic('file-text')}Proof sheet</button></div>`;
    try { lucide.createIcons(); } catch (e) {}
  }
  function fixCredits(id) {
    const r = D.r[id]; if (!r) return;
    openModal('Missing credits', `<div class="lk lk-d"><div class="ak-sub">ये क्रेडिट लाइसेंस की शर्त हैं। आपके डिस्क्रिप्शन का कुछ नहीं हटेगा, ये लाइनें सबसे नीचे जुड़ेंगी।</div><div class="lk-pre">${esc(missText(r))}</div>
      <div class="ak-btn-row"><button type="button" class="ak-btn ak-btn-dark" data-lk="ytadd" data-id="${esc(id)}" ${hasLogin(r.ch) ? '' : 'disabled'}>${ic('upload')}Add to YouTube</button><button type="button" class="ak-btn" data-lk="misscopy" data-id="${esc(id)}">${ic('copy')}Copy</button></div></div>`);
  }

  document.addEventListener('click', async (e) => {
    const b = e.target.closest?.('[data-lk]'); if (!b) return;
    const a = b.getAttribute('data-lk'), id = b.getAttribute('data-id'), r = D.r[id];
    if (a === 'tab') { UI.tab = b.getAttribute('data-k'); UI.max = 30; renderAll(); }
    else if (a === 'filter') { UI.f = b.getAttribute('data-k'); UI.max = 30; renderAll(); }
    else if (a === 'more') { UI.max += 60; list(); }
    else if (a === 'import') document.getElementById('lkFile')?.click();
    else if (a === 'check') { if (UI.busy) return; UI.busy = '1'; b.disabled = true; b.classList.add('lk-spin'); try { toast(await tick({ manual: true }), 'info'); } catch (er) { toast(String(er.message || er), 'error'); } UI.busy = ''; paint(); }
    else if (a === 'backup') downloadFile(`SSIRO-Video-Locker-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ ssiro_locker_backup: 1, at: Date.now(), data: D }), 'application/json');
    else if (a === 'acopy') { const x = D.a[id]; if (x) copyText(creditLine(x) + (x.lu ? ` (${x.lu})` : ''), 'Credit copied'); }
    else if (a === 'claimcopy') { copyText(document.getElementById('lkClaimTx')?.value || '', 'Reply copied'); }
    else if (!r) return;
    else if (a === 'open') detail(id);
    else if (a === 'credits') copyText(creditsText(r), 'Credits copied');
    else if (a === 'link') copyText(link(r), 'Link copied');
    else if (a === 'yt') window.open(typeof studioVideoUrl === 'function' ? studioVideoUrl(r.vid) : link(r), '_blank', 'noopener');
    else if (a === 'claim') claimKit(id);
    else if (a === 'fix') fixCredits(id);
    else if (a === 'misscopy') copyText(missText(r), 'Credits copied');
    else if (a === 'ytadd') { b.disabled = true; try { if (!(await addToYouTube(r))) { fixCredits(id); toast('लिस्ट अपडेट हुई, देखकर फिर दबाएँ', 'info'); return; } closeModal(); toast(r.miss?.length ? 'कुछ क्रेडिट अब भी नहीं दिखे, Studio में देखें' : 'क्रेडिट YouTube पर जुड़ गए', r.miss?.length ? 'error' : 'success'); } catch (er) { toast(String(er.message || er).slice(0, 160), 'error'); b.disabled = false; } }
    else if (a === 'proof') downloadFile(`${safe(r.t)} - proof sheet.html`, proofHtml(r), 'text/html');
    else if (a === 'csv') downloadFile(`${safe(r.t)} - license-log.csv`, csv(r), 'text/csv');
    else if (a === 'title') copyText(r.ti?.[Number(b.getAttribute('data-i'))] || '', 'Title copied');
    else if (a === 'desc') copyText(r.ds || '', 'Description copied');
    else if (a === 'tags') copyText(r.tg || '', 'Tags copied');
    else if (a === 'srcadd') {
      const g = (i) => document.getElementById(i)?.value || '', k = addAsset({ name: g('lkN'), author: g('lkBy'), licence: g('lkL'), url: g('lkU'), type: g('lkTy') });
      if (!k) { toast('नाम लिखें', 'error'); return; }
      r.use = r.use || []; if (!r.use.some(u => u.a === k)) r.use.push({ a: k, f: '', own: 1 });
      r.chk = 0; touch(r); await save(true); detail(id); paint();
    } else if (a === 'srcdel') { r.use = (r.use || []).filter(u => u.a !== b.getAttribute('data-a')); r.miss = (r.miss || []).filter(k => k !== b.getAttribute('data-a')); touch(r); await save(true); detail(id); paint(); }
    else if (a === 'del') { if (!confirm('इस वीडियो का रिकॉर्ड हटाएँ? लाइसेंस का सबूत भी यहाँ से चला जाएगा।')) return; r.del = Date.now(); touch(r); await save(true); closeModal(); paint(); }
  });
  document.addEventListener('input', (e) => { if (e.target?.id === 'lkQ') { UI.q = e.target.value; UI.max = 30; clearTimeout(list.t); list.t = setTimeout(list, 150); } });
  document.addEventListener('change', async (e) => {
    const t = e.target; if (!t?.getAttribute) return;
    if (t.id === 'lkFile') { const fs = [...(t.files || [])]; t.value = ''; for (const f of fs.slice(0, 20)) { try { if (f.size > 20 * 1048576) throw new Error('फ़ाइल बहुत बड़ी है'); await importText(await f.text()); } catch (er) { toast(`${f.name}: ${er.message}`, 'error'); } } return; }
    if (t.closest('[data-lk-claim]') && t.type === 'checkbox') return claimPaint();
    const n = t.getAttribute('data-lk-note'); if (n && D.r[n]) { D.r[n].no = str(t.value, 3000); touch(D.r[n]); save(); toast('Saved'); return; }
    const k = t.getAttribute('data-lk-link'); if (k && D.r[k] && t.value) { const v = videos().find(x => x.id === t.value); if (v) { attach(D.r[k], v); await save(true); detail(k); paint(); tick().catch(() => {}); } }
  });

  if (window.SSIRO_24x7) SSIRO_24x7.register('locker', {
    label: { hi: 'Video Locker (लिंक, लाइसेंस और क्रेडिट)', en: 'Video Locker (links, licences, credits)' },
    everyMin: 30, firstDelayMin: 2, when: () => { if (!ready) return 'खुल रहा है'; const w = due(); return w.fresh.length || w.check.length || pcOk() ? true : 'सब सेव है'; }, run: () => tick()
  });
  // a pack downloaded while the app is open is picked up within a minute
  setInterval(() => { if (ready && pcOk() && document.visibilityState === 'visible') pullPc(false).catch(() => {}); }, 60000);

  window.SSIRO_Locker = { importText, tick, loaded, data: () => D, _test: { merge, score, missing, claimText, claimWay, autoRec, readPack, matchAll, licUrl, needsName, creditsText, csv, proofHtml, packOut, live, SEEN } };
})();
