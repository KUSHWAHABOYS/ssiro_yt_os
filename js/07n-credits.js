// ============================================================================
// SSIRO YT OS — AUTO CREDITS (v270), a part of Video Locker
// Looks through every public video of every connected channel, finds photos / book pages / maps made by others,
// looks up the original on Wikimedia Commons and adds the credit its licence asks for.
//   1. Gemini watches the video from its link and lists what was made by somebody else, with the time.
//   2. Commons is searched for each of them; author and licence come from Commons only, never from the AI.
//   3. Gemini compares that second of the video with the found photos, twice, in a different order.
//      Only the very same photo both times counts. A likely one waits for his tap. Anything else is left alone.
//   4. Missing credits are added below his own text. Nothing of his is removed. Every change can be undone.
//   5. A credit line whose licence or author differs from the Commons page is corrected in place.
// It never guesses a source. Music cannot be recognised by sound, so he tells it once per channel.
// A credit does not make a film, TV or another creator's clip allowed: those are only counted, never "credited".
// Findings live in the Locker record (r.sc, r.rv, r.cl), so phone and PC never do the same video twice.
// ============================================================================
(function () {
  'use strict';
  if (window.SSIRO_Credits || !window.SSIRO_Locker) return;
  const A = SSIRO_Locker.api, { esc, flat, str, ic } = A;
  const VER = 1, LS = 'ssiro_credits_v1', HOUR = 3600000, DAY = 24 * HOUR;
  const CALLS = 70, MINUTES = 170, LONG = 40 * 60, MAX_ITEMS = 12, GAP = 12 * 60000;
  const UI = { busy: '', max: 12 };
  const toast = (m, t) => { try { showToast(m, t); } catch (e) {} };
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const day = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const secOf = (t) => { const p = String(t ?? '').split(':').map(Number); return p.length > 1 && p.length < 4 && p.every(Number.isFinite) ? p.reduce((a, b) => a * 60 + b, 0) : -1; };

  // ---------- this device's counters ----------
  function load() { let s = null; try { s = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) {} s = s && typeof s === 'object' ? s : {}; if (s.day !== day()) Object.assign(s, { day: day(), calls: 0, min: 0, writes: 0 }); s.hold = s.hold || {}; s.start = s.start || Date.now(); s.last = s.last || 0; return s; }
  let S = load();
  const keep = () => { Object.keys(S.hold).forEach(k => { if (S.hold[k].t < Date.now() - 30 * DAY) delete S.hold[k]; }); try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} };
  const fresh = () => { if (S.day !== day()) { S = load(); } return S; };
  const held = (id) => (S.hold[id]?.t || 0) > Date.now();
  const hold = (id, ms, why) => { S.hold[id] = { t: Date.now() + ms, why: str(why, 90) }; keep(); };

  // ---------- settings per channel (travel with sync) ----------
  const chans = () => { try { return state.savedChannels || []; } catch (e) { return []; } };
  function cfg(id) { const c = uapCh(id); if (!c.credits || typeof c.credits !== 'object') c.credits = { off: 0, music: '' }; return c.credits; }
  const on = (id) => { try { return A.hasLogin(id) && !cfg(id).off && !uapCh(id).paused; } catch (e) { return false; } };
  const gemKey = () => { try { return Boolean(state.providers.find(p => p.id === 'gemini')?.apiKey); } catch (e) { return false; } };
  const VT = () => window.SSIRO_VideoTime;
  const mins = () => VT() ? Math.min(MINUTES - fresh().min, VT().left()) : 0;
  const perDay = () => Date.now() - S.start < 3 * DAY ? 5 : 15;
  const braked = () => { try { return SSIRO_Worker.braked(); } catch (e) { return null; } };
  const can = (n) => !window.SSIRO_Quota || SSIRO_Quota.canSpend(n, 'background');

  async function gem(parts, opt) {
    S = fresh(); S.calls++; keep();
    return window.SSIRO_gemini(parts, opt);
  }
  const clip = (id, a, b) => ({ fileData: { fileUri: `https://www.youtube.com/watch?v=${id}` }, ...(b ? { videoMetadata: { startOffset: `${Math.max(0, Math.floor(a))}s`, endOffset: `${Math.ceil(b)}s` } } : {}) });

  // ---------- 1. what in this video was made by somebody else ----------
  const LOOK = `Watch this video as a licence checker. List every picture or clip shown in it that was made by SOMEBODY ELSE than this channel: photographs of real places, temples, statues, coins, inscriptions, manuscripts; museum photos; old photographs; paintings; maps taken from a source; scanned pages of printed books; film, TV, news or other creators' clips.
DO NOT list: the presenter or guests, live camera, screen names, text slides, logos, graphics, AI-made pictures, 3D or animation, screenshots of web pages or chats.
For each one give the moment it is seen best (largest, without text over it).
Return STRICT JSON: {"items":[{"t":"mm:ss","kind":"photo|painting|map|book|clip","what":"exactly what it shows: the object, its name, the place or museum, the side it is seen from","credit":"credit or watermark text visible on it, word for word, else empty","search":["2-3 short English search phrases a photo archive would use, most exact first"],"sure":0-100}],"music":true|false,"music_credit":"music credit shown or spoken, word for word, else empty"}.
sure = how certain you are that it is a real picture made by others. At most 15 items, the clearest first, each picture once. Nothing found: empty list. Never invent a name: if you do not know the object, describe it.`;
  function windows(dur) { // long live streams: four parts of 8 minutes, spread over the whole video
    if (dur <= LONG) return [[0, 0, dur]];
    return [0, 0.28, 0.55, 0.8].map(f => { const a = Math.floor(dur * f); return [a, Math.min(dur, a + 480), 480]; });
  }
  const need = (dur) => windows(dur).reduce((a, w) => a + w[2], 0) / 60;

  // ---------- 2. the original on Wikimedia Commons ----------
  const html = (t) => { const d = new DOMParser().parseFromString(String(t || ''), 'text/html'); d.querySelectorAll('style,script,[style*="display:none"],[style*="display: none"]').forEach(x => x.remove()); return (d.body.textContent || '').replace(/\s+/g, ' ').trim(); };
  const COM = 'https://commons.wikimedia.org/w/api.php?origin=*&format=json&formatversion=2&action=query';
  const META = 'prop=imageinfo|categories&cllimit=500&clshow=hidden&iiprop=url|mime|size|extmetadata&iiextmetadatafilter=LicenseShortName|LicenseUrl|Artist|Credit|Attribution|AttributionRequired|NonFree&iiurlwidth=330';
  async function com(q) {
    const r = await fetch(`${COM}&${q}`);
    if (r.status === 429 || r.status >= 500) throw Object.assign(new Error('Wikimedia अभी व्यस्त है'), { later: 1 });
    if (!r.ok) throw new Error('Wikimedia ' + r.status);
    return r.json();
  }
  function fileOf(p) { // one Commons page → what is needed for a credit
    const ii = p.imageinfo?.[0]; if (!ii || p.missing) return null;
    const m = ii.extmetadata || {}, g = (k) => html(m[k]?.value);
    if (g('NonFree')) return null;
    let by = g('Attribution') || g('Artist');
    const half = by.slice(0, by.length / 2).trim(); if (half && by === `${half} ${half}`) by = half; // Commons repeats "Unknown author Unknown author"
    by = by.replace(/^(photo(graph)?(er)?|author|by)\s*[:：]\s*/i, '').slice(0, 120); if (/^(unknown|anonymous)( author)?$/i.test(by)) by = '';
    let l = g('LicenseShortName').replace(/^public domain$/i, 'Public Domain').replace(/^CC0.*/i, 'CC0').slice(0, 60);
    const n = String(p.title).replace(/^File:/, '').replace(/\.[a-z]{3,4}$/i, '').replace(/_/g, ' ').trim();
    const free = /public domain|^CC0|^PD\b|no restrictions/i.test(l);
    return { id: p.pageid, n, by, l, lu: (m.LicenseUrl?.value || '').replace(/^\/\//, 'https://').replace(/^http:/, 'https:'), u: ii.descriptionurl || '', th: ii.thumburl || ii.url, mime: ii.mime || '', need: Boolean(l) && !free && !/^false$/i.test(g('AttributionRequired')), cats: (p.categories || []).map(c => c.title.replace('Category:', '')), all: [g('Artist'), g('Credit'), g('Attribution')].join(' ') };
  }
  const line = (x) => `${x.n.length > 90 ? x.n.slice(0, 88).trim() + '…' : x.n}: ${[x.by || 'Unknown author', x.l].join(', ')} (https://commons.wikimedia.org/?curid=${x.id})`;
  async function search(item) {
    const qs = [...new Set((Array.isArray(item.search) ? item.search : []).map(s => str(s, 80).replace(/["|:]/g, ' ').trim()).filter(s => s.length > 3))].slice(0, 3), got = [];
    for (const q of qs) {
      const j = await com(`generator=search&gsrnamespace=6&gsrlimit=8&gsrsearch=${encodeURIComponent('filetype:bitmap ' + q)}&${META}`);
      got.push((j.query?.pages || []).sort((a, b) => a.index - b.index).map(fileOf).filter(x => x && x.l && /^image\//.test(x.mime)));
      await wait(300);
    }
    const out = [], seen = new Set(); // the best of every phrase first
    for (let i = 0; i < 8 && out.length < 7; i++) got.forEach(g => { const x = g[i]; if (x && !seen.has(x.id) && out.length < 7) { seen.add(x.id); out.push(x); } });
    return out;
  }
  const PIC = new Map();
  async function pic(x) {
    if (PIC.has(x.id)) return PIC.get(x.id);
    const r = await fetch(x.th); if (!r.ok) throw new Error('photo ' + r.status);
    const b = await r.blob(), d = await new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result)); f.onerror = rej; f.readAsDataURL(b); });
    const part = { inlineData: { mimeType: b.type || 'image/jpeg', data: d.split(',')[1] } };
    if (PIC.size > 60) PIC.clear(); PIC.set(x.id, part); return part;
  }

  // ---------- 3. is it the very same photo? ----------
  const SAME = `For every SCENE you get a few seconds of a video and numbered photos. Decide if one of the photos is THE VERY SAME PHOTOGRAPH as the picture shown in that scene: taken from the same spot at the same moment (same shadows, same damage, same background, same people or objects around). In the video it may be cropped, zoomed, darker, recoloured or have text on it.
Another photo of the same object, from another day or angle, is NOT a match. If you are not certain, answer 0. Most scenes have no match.
Return STRICT JSON: {"scenes":[{"n":1,"match":0,"same":0-100,"why":["the exact details that are identical, at least 3"]}]}. match = the photo's number, 0 = none of them.`;
  async function compare(vid, jobs) { // jobs: [{t, list}] → [{x, same}|null]
    const parts = [{ text: SAME }];
    for (let i = 0; i < jobs.length; i++) {
      const j = jobs[i], ok = [];
      for (const x of j.list) { try { ok.push([x, await pic(x)]); } catch (e) {} }
      j.ok = ok.map(o => o[0]);
      parts.push({ text: `SCENE ${i + 1}:` }, clip(vid, j.t - 2, j.t + 4));
      ok.forEach((o, k) => parts.push({ text: `SCENE ${i + 1}, PHOTO ${k + 1}:` }, o[1]));
    }
    if (!jobs.some(j => j.ok.length)) throw Object.assign(new Error('Wikimedia की फ़ोटो नहीं खुलीं'), { later: 1 });
    const r = await gem(parts, { video: true, hi: true });
    S.min += jobs.length * 0.1; keep(); VT()?.use?.(jobs.length * 0.1);
    return jobs.map((j, i) => { const a = (Array.isArray(r?.scenes) ? r.scenes : []).find(s => Number(s?.n) === i + 1), x = a && j.ok[Number(a.match) - 1]; return x && (a.why || []).length >= 2 ? { x, same: Number(a.same) || 0 } : null; });
  }
  async function compareAll(vid, jobs) { // three scenes in one request; one by one if the model does not take several clips
    const out = []; let size = S.single ? 1 : 3;
    for (let i = 0; i < jobs.length;) {
      const part = jobs.slice(i, i + size);
      try { out.push(...await compare(vid, part)); i += part.length; }
      catch (e) { if (size > 1 && !e.later && e.status !== 401 && e.status !== 429) { size = 1; S.single = 1; keep(); continue; } throw e; }
    }
    return out;
  }
  const mix = (a) => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);

  async function scan(r, p, v) {
    const items = []; let music = false, part = false;
    for (const w of windows(v.sec)) {
      const j = await gem([clip(p.vid, w[0], w[1]), { text: LOOK }], { video: true });
      S.min += w[2] / 60; keep(); VT()?.use?.(w[2] / 60);
      music = music || (j?.music === true && !str(j.music_credit, 100)); part = v.sec > LONG;
      (Array.isArray(j?.items) ? j.items : []).forEach(x => { let t = secOf(x?.t); if (t < 0) return; if (w[1] && t < w[0] && t <= w[2]) t += w[0]; if (t <= v.sec + 2) items.push({ ...x, t, what: str(x.what, 140), sure: Number(x.sure) || 0 }); });
    }
    const clips = items.filter(x => x.kind === 'clip').length, seen = new Set();
    const pics = items.filter(x => x.kind !== 'clip' && x.sure >= 60 && x.what && !seen.has(flat(x.what)) && seen.add(flat(x.what))).slice(0, MAX_ITEMS);
    const jobs = [];
    for (const it of pics) { const list = await search(it); if (list.length) jobs.push({ it, t: it.t, list }); }
    const first = jobs.length ? await compareAll(p.vid, jobs) : [];
    const good = jobs.map((j, i) => ({ j, a: first[i] })).filter(o => o.a && o.a.same >= 60);
    // second look: the same photo among others, in a new order, without the first answer
    const again = good.length ? await compareAll(p.vid, good.map(o => ({ t: o.j.t + 1, list: mix([o.a.x, ...mix(o.j.list.filter(x => x.id !== o.a.x.id)).slice(0, 3)]) }))) : [];
    let found = 0; const ask = [];
    good.forEach((o, i) => {
      const b = again[i], x = o.a.x;
      if (b && b.x.id === x.id && o.a.same >= 85 && b.same >= 85) { take(r, x, o.j.it); found++; }
      else if (x.need && (o.a.same >= 70 || (b && b.x.id === x.id))) ask.push({ k: 'c' + x.id, t: o.j.t, w: o.j.it.what, v: p.vid, x: { id: x.id, n: x.n, by: x.by, l: x.l, lu: x.lu, u: x.u, th: x.th } });
    });
    const no = new Set(r.rn || []);
    r.rv = [...(r.rv || []), ...ask.filter(q => !no.has(q.k) && !(r.rv || []).some(z => z.k === q.k) && !(r.use || []).some(u => A.data().a[u.a]?.u === q.x.u))].slice(0, 12);
    r.sc = { at: Date.now(), v: VER, n: pics.length, f: found, m: music ? 1 : 0, c: clips, ...(part ? { part: 1 } : {}) };
    return { found, ask: ask.length, n: pics.length };
  }
  function take(r, x, it) {
    const k = A.addAsset({ name: x.n, author: x.by, licence: x.l, licence_url: x.lu, url: x.u, type: it?.kind === 'book' ? 'book' : 'photo', attribution: x.need !== false, credit: line(x) });
    r.use = r.use || [];
    if (k && !r.use.some(u => u.a === k)) r.use.push({ a: k, f: str(it ? `${it.what || it.w} · ${mmss(it.t)}` : '', 160), fd: 1 });
  }

  // ---------- 5. credit lines that are wrong ----------
  const LIC = /\bCC[\s-]?BY(?:[\s-]?(?:SA|NC|ND))*(?:[\s-]*\d\.\d)?|\bCC[\s-]?0\b(?:\s*1\.0)?|\bpublic domain\b/i;
  const norm = (l) => { const s = String(l || '').toLowerCase(); if (/cc[\s-]?0|zero/.test(s)) return 'cc0'; if (/public domain|^pd\b/.test(s)) return 'pd'; const m = s.match(/cc[\s-]?by((?:[\s-]?(?:sa|nc|nd))*)[\s-]*(\d\.\d)?/); return m ? 'by' + m[1].replace(/[^a-z]/g, '') + (m[2] || '') : ''; };
  const inCats = (c, cats) => cats.some(x => { const s = x.toLowerCase(); if (c === 'pd') return /^(pd|public domain|cc-pd)/.test(s); if (c === 'cc0') return /^cc-zero/.test(s); const m = c.match(/^by([a-z]*)([\d.]*)$/); return m && s.startsWith('cc-by' + (m[1] ? '-' + m[1] : '') + '-') && (!m[2] || s.includes(m[2])); });
  const over = (a, b) => { const w = (t) => new Set(String(t).toLowerCase().match(/[\p{L}\p{M}\p{N}]{3,}/gu) || []), x = w(a), y = w(b); if (x.size < 2 || y.size < 2) return 0; let n = 0; x.forEach(k => { if (y.has(k)) n++; }); return n / Math.min(x.size, y.size); };
  const dec = (s) => { try { return decodeURIComponent(String(s || '')); } catch (e) { return String(s || ''); } };
  async function wrongLines(r, desc) {
    const L = [];
    desc.split('\n').forEach(l => {
      const m = l.match(LIC); if (!m || l.length > 320) return;
      const url = dec((l.match(/commons\.wikimedia\.org\/wiki\/(File:\S+?)\)?(?:\s|$)/i) || [])[1]), cur = (l.match(/curid=(\d+)/) || [])[1];
      const h = l.replace(/^[^\p{L}\p{N}]+/u, '').match(/^(.{3,200}?)\s*[:：]\s+(.*)$/u), name = h ? h[1].trim() : '';
      const cand = A.assets(r).filter(u => /commons\.wikimedia\.org\/wiki\/File:/.test(u.x.u) && name && over(u.x.n, name) >= 0.7);
      L.push({ l, lic: m[0], name, rest: h ? h[2] : '', file: url ? url.replace(/_/g, ' ') : '', cur, near: cand.length === 1 ? dec(cand[0].x.u.split('/wiki/')[1]).replace(/_/g, ' ') : '' });
    });
    if (!L.length) return [];
    const T = new Set(); L.slice(0, 40).forEach(o => { if (o.file) T.add(o.file); else if (!o.cur) { if (o.near) T.add(o.near); else if (o.name) ['jpg', 'JPG', 'png'].forEach(e => T.add(`File:${o.name.replace(/[#<>[\]|{}]/g, '')}.${e}`)); } });
    const P = [], titles = [...T], ids = [...new Set(L.map(o => o.cur).filter(Boolean))];
    for (let i = 0; i < titles.length; i += 30) P.push(...((await com(`titles=${encodeURIComponent(titles.slice(i, i + 30).join('|'))}&${META}`)).query?.pages || []));
    if (ids.length) P.push(...((await com(`pageids=${ids.slice(0, 50).join('|')}&${META}`)).query?.pages || []));
    const at = new Map(); P.forEach(p => { const f = fileOf(p); if (f) { at.set(flat(p.title), f); at.set('#' + p.pageid, f); } });
    const out = [];
    L.forEach(o => {
      const exact = o.cur ? at.get('#' + o.cur) : o.file ? at.get(flat(o.file)) : null, known = o.near && at.get(flat(o.near));
      const byName = !exact && !known && o.name ? [...new Set(['jpg', 'JPG', 'png'].map(e => at.get(flat(`File:${o.name}.${e}`))).filter(Boolean))] : [];
      const f = exact || known || (byName.length === 1 ? byName[0] : null); if (!f || !f.l || !norm(f.l)) return;
      const c = norm(o.lic), who = o.rest.slice(0, Math.max(0, o.rest.search(LIC))).replace(/[\s,;–—-]+$/, '').trim();
      const authorOk = !who || !f.by || flat(f.all).includes(flat(who)) || flat(who).includes(flat(f.by)) || over(who, f.all) >= 0.5;
      const licOk = c === norm(f.l) || inCats(c, f.cats) || (/^by[a-z]*$/.test(c) && norm(f.l).startsWith(c));
      if (authorOk && licOk) return;
      if (byName.length && !authorOk) return; // only the name is the same: it may be another file
      let n = o.l;
      if (!licOk) n = n.replace(o.lic, f.l);
      if (!authorOk && who) n = n.replace(who, f.by);
      if (!licOk && /creativecommons\.org\/licenses\/[^\s)]+/i.test(n) && f.lu) n = n.replace(/https?:\/\/creativecommons\.org\/(?:licenses|publicdomain)\/[^\s)]+/i, f.lu);
      if (n !== o.l) out.push([o.l, n]);
    });
    return out;
  }

  // ---------- 4. into the description ----------
  const HEAD = '📜 License & Credits:', NOTE = 'Images may be cropped or colour-adjusted for the video.';
  const bytes = (t) => new TextEncoder().encode(t).length;
  function insert(desc, lines) { // his credit block grows; without one, a new block goes above links, disclaimer and hashtags
    const all = desc.replace(/\r\n?/g, '\n').split('\n'), P = SSIRO_DescKeep.parse(desc);
    const lic = P.lic.filter(l => l.trim() && l.trim() !== NOTE);
    if (lic.length) { const i = all.map(l => l.replace(/\s+$/, '')).lastIndexOf(lic[lic.length - 1]); if (i >= 0) { all.splice(i + 1, 0, ...lines); return { text: all.join('\n'), add: lines.join('\n') }; } }
    const block = [HEAD, ...lines, NOTE], top = [P.link, P.late, P.disc].map(a => a.find(l => l.trim())).filter(Boolean).map(l => all.findIndex(x => x.replace(/\s+$/, '') === l));
    all.forEach((l, i) => { if (/^(#[^\s#]+\s*)+$/.test(l.trim())) top.push(i); });
    const i = Math.min(...top.filter(x => x > 0), all.length);
    const a = all.slice(0, i).join('\n').replace(/\s+$/, ''), b = all.slice(i).join('\n');
    return { text: [a, block.join('\n'), b].filter(x => x.trim()).join('\n\n'), add: block.join('\n') };
  }
  function compose(r, p, desc, fixes) {
    let text = desc; fixes.forEach(([a, b]) => { text = text.split('\n').map(l => l === a ? b : l).join('\n'); });
    const miss = A.missing(r, text), X = miss.map(k => A.data().a[k]).filter(Boolean);
    let add = '';
    if (X.length && !p.ad) {
      const short = (s) => s.replace(/\s*\(https?:[^)]+\)$/, '');
      for (const f of [(x) => '• ' + A.creditLine(x), (x) => '• ' + short(A.creditLine(x))]) { const o = insert(text, X.map(f)); if (bytes(o.text) <= 4990) { text = o.text; add = o.add; break; } }
      if (!add) return { text, add, full: true };
    }
    return { text, add, miss };
  }
  async function put(r, p, sn, text) {
    const s = { title: sn.title, description: text, categoryId: sn.categoryId || '27' };
    ['tags', 'defaultLanguage', 'defaultAudioLanguage'].forEach(k => { if (sn[k]) s[k] = sn[k]; });
    const res = await uapApi(p.ch, 'PUT', 'videos', { params: { part: 'snippet' }, body: { id: p.vid, snippet: s }, cost: 50, auto: true });
    const got = res?.snippet?.description ?? text;
    A.SEEN[p.vid] = { ...(A.SEEN[p.vid] || {}), t: sn.title, d: got, pub: sn.publishedAt, at: Date.now() };
    chans().forEach(c => (c.videos || []).forEach(v => { if (v.id === p.vid) v.description = got; }));
    return got;
  }
  async function write(r, p) {
    if (!metaLockTake(p.vid, 'Auto Credits')) throw Object.assign(new Error('दूसरा टूल इस वीडियो पर काम कर रहा है'), { later: 1 });
    try {
      const live = await uapLiveVideo(p.ch, p.vid, true), sn = live.snippet || {}, old = sn.description || '';
      if (live.status?.privacyStatus === 'private') { hold(p.vid, 7 * DAY, 'private'); return null; }
      const fixes = p.na ? [] : await wrongLines(r, old), o = compose(r, p, old, fixes);
      p.lc = Date.now(); p.miss = A.missing(r, o.text); p.chk = Date.now();
      if (o.full) { p.fu = 1; A.touch(r); return null; }
      if (o.text === old) { A.touch(r); return null; }
      // the guard: everything he had is still there, except the lines that were corrected
      const gone = SSIRO_DescKeep.lost(old, o.text).filter(l => !fixes.some(f => f[0].trim() === l)); if (gone.length) throw new Error('पुराना टेक्स्ट पूरा नहीं रहा, इसलिए नहीं भेजा');
      const got = await put(r, p, sn, o.text);
      p.miss = A.missing(r, got); if (o.add) p.ad = Date.now(); delete p.fu;
      r.cl = [{ at: Date.now(), v: p.vid, add: o.add, n: o.add ? o.add.split('\n').filter(l => l.startsWith('•')).length : 0, fix: fixes }, ...(r.cl || [])].slice(0, 6);
      A.touch(r); S.writes++; S.last = Date.now(); keep();
      try { SSIRO_Worker.note('credit', { ch: p.ch, id: p.vid, t: sn.title }); } catch (e) {}
      return r.cl[0];
    } finally { metaLockFree(p.vid); }
  }
  async function undo(id, at) {
    const r = A.data().r[id], e = r?.cl?.find(x => x.at === at), p = r && A.places(r).find(x => x.vid === e?.v); if (!e || !p) return;
    const sn = (await uapLiveVideo(p.ch, p.vid, false)).snippet || {}; let t = sn.description || '';
    if (e.add) { if (!t.includes(e.add)) throw new Error('यह हिस्सा बाद में बदला गया है, Studio में हटाएँ'); t = t.replace('\n\n' + e.add + '\n\n', '\n\n').replace('\n\n' + e.add, '').replace('\n' + e.add, '').replace(e.add, ''); }
    (e.fix || []).forEach(([a, b]) => { t = t.split('\n').map(l => l === b ? a : l).join('\n'); });
    await put(r, p, sn, t); e.un = Date.now(); p.na = 1; p.ad = Date.now(); p.miss = A.missing(r, t); p.chk = Date.now(); A.touch(r); await A.save(true);
  }

  // ---------- which video is next ----------
  const creditish = (r) => /\bCC[\s-]?(?:BY|0)\b|public domain|commons\.wikimedia/i.test(r.cr || r.ds || '');
  function writes() {
    const o = [];
    A.live().forEach(r => A.places(r).forEach(p => { if (p.vid && !p.na && on(p.ch) && !held('w' + p.vid) && (((p.miss || []).length && !p.ad && !p.fu) || (!p.lc && creditish(r)))) o.push({ r, p }); }));
    return o.sort((a, b) => ((b.p.miss || []).length ? 1 : 0) - ((a.p.miss || []).length ? 1 : 0));
  }
  function scans() {
    const own = new Map(); A.live().forEach(r => A.places(r).forEach(p => { if (p.vid && !own.has(p.vid)) own.set(p.vid, { r, p }); }));
    const late = Date.now() - 14 * DAY, o = [];
    A.videos().forEach(v => {
      const k = own.get(v.id); if (!k || !(v.sec >= 15) || !on(v.ch) || held(v.id)) return;
      if (k.r.k === 'pack' || (k.r.sc && k.r.sc.v >= VER)) return; // an edit that came with its own list needs no search
      const t = new Date(v.pub || 0).getTime(); if (Date.now() - t < 2 * HOUR) return;
      o.push({ ...k, v, a: t > late ? 0 : v.sec <= LONG ? 1 : 2 });
    });
    return o.sort((x, y) => x.a - y.a || (y.v.vw || 0) - (x.v.vw || 0));
  }
  function why() {
    S = fresh();
    if (!chans().some(c => on(c.id))) return 'बंद है';
    if (braked()) return '⚠ YouTube ने मना किया, काम रोका';
    const w = writes();
    if (w.length && S.writes < perDay() && Date.now() - S.last >= GAP && can(52)) return '';
    const s = scans(), rest = w.length ? `${w.length} वीडियो में क्रेडिट जोड़ना बाकी` : '';
    if (!s.length) return rest || 'सब वीडियो जाँचे जा चुके';
    if (!gemKey()) return '⚠ Gemini key चाहिए';
    if (S.stop > Date.now()) return 'Gemini थोड़ी देर बाद';
    if (S.calls >= CALLS || !s.some(x => need(x.v.sec) <= mins())) return 'आज की जाँच पूरी';
    return '';
  }
  async function one(x) { // look through one video
    const live = await uapLiveVideo(x.p.ch, x.p.vid, true);
    if (live.status?.privacyStatus !== 'public') { hold(x.p.vid, 3 * DAY, 'not public'); return null; }
    const o = await scan(x.r, x.p, x.v);
    x.p.miss = A.missing(x.r, live.snippet?.description || ''); x.p.chk = Date.now(); if (o.found) delete x.p.ad; A.touch(x.r); await A.save(true);
    return o;
  }
  async function run() {
    await SSIRO_Locker.loaded; if (UI.busy) return 'चल रहा है';
    const y = why(); if (y) return y;
    UI.busy = '1'; A.paint(); UAP_BG++;
    try {
      const w = writes();
      if (w.length && S.writes < perDay() && Date.now() - S.last >= GAP && can(52)) {
        for (const x of w.slice(0, 6)) {
          try { const e = await write(x.r, x.p); await A.save(true); if (e) return `✓ ${[e.n && `${e.n} क्रेडिट जोड़े`, e.fix.length && `${e.fix.length} लाइन सुधारी`].filter(Boolean).join(', ')}: ${str(x.r.yt || x.r.t, 50)}`; }
          catch (e) {
            if (e.code === 'quota') return String(e.message); if (e.code === 'nologin' || e.status === 401) return { ok: false, msg: 'Google लॉगिन चाहिए' };
            if (e.status) { try { if (SSIRO_Worker.refused(x.p.ch, e)) return { ok: false, msg: 'YouTube ने मना किया, काम रोका' }; } catch (z) {} }
            hold('w' + x.p.vid, e.later ? HOUR : 2 * DAY, e.message);
          }
        }
      }
      const s = scans().filter(x => need(x.v.sec) <= mins());
      if (!s.length || S.calls >= CALLS || !gemKey() || S.stop > Date.now()) return 'अभी इतना ही';
      const x = s[0];
      try {
        const o = await one(x); if (!o) return 'यह वीडियो public नहीं है';
        return `${str(x.v.t, 46)}: ${o.n ? `${o.n} तस्वीरें, ${o.found} का स्रोत पक्का` : 'बाहर की कोई तस्वीर नहीं'}`;
      } catch (e) {
        if (e.code === 'quota' || e.code === 'nologin') return String(e.message);
        if (e.videoBlocked) hold(x.p.vid, 30 * DAY, 'Gemini cannot open it');
        else { hold(x.p.vid, e.later ? HOUR : DAY, e.message); S.stop = Date.now() + (e.status === 429 ? 3 : 0.5) * HOUR; keep(); }
        return { ok: false, msg: String(e.message || e).slice(0, 120) };
      }
    } finally { UAP_BG = Math.max(0, UAP_BG - 1); UI.busy = ''; A.paint(); }
  }

  // ---------- screen (third tab of Video Locker) ----------
  function html5() {
    const L = A.live(), V = A.videos().filter(v => on(v.ch)), sc = new Map(); L.forEach(r => A.places(r).forEach(p => { if (r.sc || r.k === 'pack') sc.set(p.vid, r); }));
    const done = V.filter(v => sc.has(v.id)).length, log = L.flatMap(r => (r.cl || []).map(e => ({ r, e }))).sort((a, b) => b.e.at - a.e.at), ok = log.filter(x => !x.e.un);
    const ask = L.flatMap(r => (r.rv || []).map(q => ({ r, q }))), full = L.filter(r => A.places(r).some(p => p.fu)), y = why();
    const st = (i, k, v, c = '') => `<div class="ak-stat ${c}"><span class="ak-stat-ico">${ic(i)}</span><span><span class="ak-stat-k">${k}</span><span class="ak-stat-v">${v}</span></span></div>`;
    const b = (a, i, l, d, c = '') => `<button type="button" class="ak-btn ak-btn-sm lk-b ${c}" data-cr="${a}" ${d} title="${l}" aria-label="${l}">${ic(i)}</button>`;
    const M = [['', 'Music: not told yet'], ['free', 'Music: no credit needed'], ['ask', 'Music: some need credit']];
    const song = L.filter(r => r.sc?.m && A.places(r).some(p => on(p.ch) && cfg(p.ch).music === 'ask') && !A.assets(r).some(u => u.x.ty === 'music')).slice(0, 10);
    return `<div class="ak-stats">${st('scan-search', 'Videos checked', `${done}/${V.length}`)}${st('badge-check', 'Credits added', ok.reduce((n, x) => n + (x.e.n || 0), 0), 'is-ok')}${st('pencil', 'Lines corrected', ok.reduce((n, x) => n + (x.e.fix || []).length, 0))}${st('hand', 'Needs you', ask.length + full.length + song.length, ask.length + full.length + song.length ? 'is-warn' : '')}</div>
      <div class="ak-list">${chans().map(c => `<div class="ak-line"><span class="min-w-0 lk-url">${esc(c.title)}</span><span class="ak-li-acts">${A.hasLogin(c.id) ? `<select class="ak-sel" data-cr-music="${esc(c.id)}" aria-label="Music">${M.map(([k, l]) => `<option value="${k}" ${(cfg(c.id).music || '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select><button type="button" class="ak-btn ak-btn-sm ${cfg(c.id).off ? '' : 'ak-btn-green'}" data-cr="sw" data-id="${esc(c.id)}">${cfg(c.id).off ? 'Off' : 'On'}</button>` : '<em class="ak-pill is-warn"><span></span>Sign in</em>'}</span></div>`).join('')}
      <div class="ak-line"><span class="min-w-0 ak-sub">${UI.busy ? 'जाँच चल रही है…' : esc(y || 'अगला वीडियो तैयार')}</span><span class="ak-li-acts">${b('run', 'play', 'Check next now', UI.busy ? 'disabled' : '')}</span></div></div>
      ${ask.length ? `<b class="lk-h">Is it the same photo?</b><div class="lk-list">${ask.slice(0, UI.max).map(({ r, q }) => `<div class="bento-card lk-row"><div class="lk-main"><img class="lk-th lk-sq" loading="lazy" alt="" onerror="this.style.visibility='hidden'" src="${esc(q.x.th)}"><span class="lk-tx"><b>${esc(q.w)}</b><span>${esc(r.yt || r.t)}</span><span>${esc([q.x.by, q.x.l].filter(Boolean).join(', '))}</span></span></div><div class="lk-acts"><a class="ak-btn ak-btn-sm" href="https://www.youtube.com/watch?v=${esc(q.v)}&t=${Math.max(0, Math.floor(q.t))}s" target="_blank" rel="noopener noreferrer">${mmss(q.t)}</a>${b('no', 'x', 'Not the same', `data-id="${esc(r.id)}" data-k="${esc(q.k)}"`)}${b('yes', 'check', 'Same photo, add credit', `data-id="${esc(r.id)}" data-k="${esc(q.k)}"`, 'ak-btn-green')}</div></div>`).join('')}</div>` : ''}
      ${full.length || song.length ? `<b class="lk-h">Needs you</b><div class="ak-list">${full.map(r => `<div class="ak-line"><span class="min-w-0 lk-url"><em>Description is full, no room for credits</em>${esc(r.yt || r.t)}</span><button type="button" class="ak-btn ak-btn-sm" data-lk="open" data-id="${esc(r.id)}">Open</button></div>`).join('')}${song.map(r => `<div class="ak-line"><span class="min-w-0 lk-url"><em>Which music is this?</em>${esc(r.yt || r.t)}</span><button type="button" class="ak-btn ak-btn-sm" data-lk="open" data-id="${esc(r.id)}">Add source</button></div>`).join('')}</div>` : ''}
      ${log.length ? `<b class="lk-h">Done on YouTube</b><div class="ak-list">${log.slice(0, UI.max).map(({ r, e }) => `<details class="ak-fold"><summary>${esc(r.yt || r.t)} <span>${[e.un ? 'Undone' : '', e.n ? `+${e.n}` : '', (e.fix || []).length ? `${e.fix.length} corrected` : ''].filter(Boolean).join(' · ')}</span></summary>${e.add ? `<div class="lk-pre">${esc(e.add)}</div>` : ''}${(e.fix || []).map(f => `<div class="lk-pre"><s>${esc(f[0])}</s>\n${esc(f[1])}</div>`).join('')}${e.un ? '' : `<button type="button" class="ak-btn ak-btn-sm" data-cr="undo" data-id="${esc(r.id)}" data-at="${e.at}">${ic('undo-2')}Undo</button>`}</details>`).join('')}</div>` : ''}
      ${log.length > UI.max || ask.length > UI.max ? '<button type="button" class="ak-btn" data-cr="more">Show more</button>' : ''}
      ${typeof helpToggle === 'function' ? helpToggle('credits', '<ul class="fa-bullets"><li>PC चालू रहे तो रोज़ थोड़े-थोड़े वीडियो खुद जाँचता है, पहले नए, फिर सबसे ज़्यादा देखे गए</li><li>वही फ़ोटो दो बार पक्की मिले तभी क्रेडिट जुड़ता है, शक हो तो आपसे पूछता है</li><li>आपका लिखा कुछ नहीं हटता, हर बदलाव Undo होता है</li><li>संगीत आवाज़ से पहचाना नहीं जा सकता, इसलिए चैनल के आगे एक बार बता दें</li><li>फ़िल्म, टीवी या दूसरे यूट्यूबर की क्लिप सिर्फ़ क्रेडिट देने से सुरक्षित नहीं होती</li></ul>') : ''}`;
  }
  const brief = (r) => !r.sc ? '' : [`Checked ${new Date(r.sc.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}${r.sc.part ? ' (4 parts)' : ''}`, r.sc.n ? `${r.sc.f} of ${r.sc.n} pictures traced` : 'no outside pictures', r.sc.m ? 'music heard' : '', r.sc.c ? `${r.sc.c} film / TV clip${r.sc.c > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');

  document.addEventListener('click', async (e) => {
    const b = e.target.closest?.('[data-cr]'); if (!b) return;
    const a = b.getAttribute('data-cr'), id = b.getAttribute('data-id'), r = A.data().r[id];
    try {
      if (a === 'sw') { const c = cfg(id); c.off = c.off ? 0 : 1; saveState(); A.paint(); }
      else if (a === 'more') { UI.max += 30; A.paint(); }
      else if (a === 'run') { b.disabled = true; const m = await run(); toast(typeof m === 'string' ? m : m.msg, m.ok === false ? 'error' : 'info'); }
      else if (a === 'undo') { b.disabled = true; await undo(id, Number(b.getAttribute('data-at'))); toast('वापस हो गया'); A.paint(); }
      else if (r && (a === 'yes' || a === 'no')) {
        const k = b.getAttribute('data-k'), q = (r.rv || []).find(x => x.k === k); if (!q) return;
        r.rv = r.rv.filter(x => x.k !== k); r.rn = [...new Set([...(r.rn || []), k])].slice(-60);
        if (a === 'yes') { take(r, { ...q.x, need: true }, q); const s = A.SEEN[q.v], p = A.places(r).find(x => x.vid === q.v); if (p) { p.miss = s && !s.none ? A.missing(r, s.d) : [...new Set([...(p.miss || []), r.use[r.use.length - 1].a])]; delete p.ad; } toast('क्रेडिट अगली बारी में YouTube पर जुड़ेगा'); }
        A.touch(r); await A.save(true); A.paint();
      }
    } catch (er) { toast(String(er.message || er).slice(0, 160), 'error'); b.disabled = false; }
  });
  document.addEventListener('change', (e) => { const id = e.target?.getAttribute?.('data-cr-music'); if (id) { cfg(id).music = e.target.value; saveState(); A.paint(); } });

  if (window.SSIRO_24x7) SSIRO_24x7.register('credits', {
    label: { hi: 'Auto Credits (सभी वीडियो के लाइसेंस और क्रेडिट)', en: 'Auto Credits (licences and credits of all videos)' },
    everyMin: 6, firstDelayMin: 4, when: () => why() || true, run: () => run()
  });
  window.SSIRO_Credits = { html: html5, brief, run, why, undo, _test: { S: () => S, scan, write, wrongLines, insert, compose, fileOf, norm, inCats, windows, scans, writes, line, search } };
})();
