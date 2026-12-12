// ===== Poster Studio v2: premium code-drawn posters (no AI, no API) =====
// 4 templates (Editorial · Heritage · Bold Quote · Evidence card) × 3 sizes (9:16 · 1:1 · 16:9).
// Devanagari-first typography from /fonts, loaded via FontFace before any canvas draw,
// grapheme-safe wrapping + auto-fit + line balancing so Hindi never overflows or clips.
const psYmd = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const PS_LS = 'ssiro_poster_v2';
const PS = (() => {
  let p = {}; try { p = JSON.parse(localStorage.getItem(PS_LS) || '{}') || {}; } catch (e) {}
  return { tpl: p.tpl || 'editorial', ratio: p.ratio || 'square', kind: 'video', variant: 0, head: '', text: '', line: '' };
})();
const psSavePrefs = () => { try { localStorage.setItem(PS_LS, JSON.stringify({ tpl: PS.tpl, ratio: PS.ratio })); } catch (e) {} };
const psHash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const psRng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const psHist = () => (state.posterHistory = Array.isArray(state.posterHistory) ? state.posterHistory : []);
const psLang = () => { try { return (window.SSIRO_Progress && SSIRO_Progress.lang()) === 'en' ? 'en' : 'hi'; } catch (e) { return 'hi'; } };
const psL = (hi, en) => (psLang() === 'en' ? en : hi);
const psToday = () => psYmd(new Date());

// ---------- canvas sizes, safe zones, type scale ----------
const PS_SIZES = {
  story: { W: 1080, H: 1920, safe: { t: 230, r: 96, b: 330, l: 96 }, label: '9:16', name: { hi: 'शॉर्ट्स / स्टोरी', en: 'Shorts / Story' } },
  square: { W: 1080, H: 1080, safe: { t: 100, r: 100, b: 96, l: 100 }, label: '1:1', name: { hi: 'स्क्वेयर पोस्ट', en: 'Square post' } },
  wide: { W: 1600, H: 900, safe: { t: 86, r: 116, b: 82, l: 116 }, label: '16:9', name: { hi: 'X / कम्युनिटी', en: 'X / Community' } }
};
const PS_TYPE = {
  story: { headMax: 148, headMin: 54, headLines: 7, supMax: 50, supMin: 30, supLines: 4, kick: 34, brand: 32 },
  square: { headMax: 118, headMin: 46, headLines: 5, supMax: 40, supMin: 26, supLines: 3, kick: 30, brand: 28 },
  wide: { headMax: 104, headMin: 42, headLines: 4, supMax: 36, supMin: 24, supLines: 2, kick: 28, brand: 26 }
};

// ---------- fonts: registered under private names so canvas never depends on CSS timing ----------
const PS_FONT_SRC = [
  ['PS Eczar', 'Eczar-Variable.ttf', '400 800'],
  ['PS Rozha', 'RozhaOne-Regular.ttf', '400'],
  ['PS Kurale', 'Kurale-Regular.ttf', '400'],
  ['PS Mukta', 'Mukta-ExtraBold.ttf', '800'],
  ['PS Hind', 'Hind-Bold.ttf', '700']
];
const PF = {
  eczar: (w) => ({ fam: '"PS Eczar", Eczar, "Noto Sans Devanagari", serif', w }),
  rozha: { fam: '"PS Rozha", "Rozha One", "Noto Sans Devanagari", serif', w: 400 },
  kurale: { fam: '"PS Kurale", Kurale, "Noto Sans Devanagari", serif', w: 400 },
  mukta: { fam: '"PS Mukta", Mukta, "Noto Sans Devanagari", sans-serif', w: 800 },
  hind: { fam: '"PS Hind", Hind, "Noto Sans Devanagari", sans-serif', w: 700 }
};
let psFontsP = null;
function psFonts() {
  if (psFontsP) return psFontsP;
  psFontsP = (async () => {
    if (typeof FontFace === 'undefined' || !document.fonts) return;
    await Promise.all(PS_FONT_SRC.map(async ([fam, file, weight]) => {
      try { const f = new FontFace(fam, `url(./fonts/${file})`, { weight, display: 'block' }); await f.load(); document.fonts.add(f); } catch (e) {}
    }));
  })();
  return psFontsP;
}
const psFontsReady = () => Promise.race([psFonts(), new Promise(r => setTimeout(r, 3500))]);

// ---------- text engine ----------
const psHasDeva = (s) => /[ऀ-ॿ]/.test(String(s || ''));
const psSeg = (typeof Intl !== 'undefined' && Intl.Segmenter) ? new Intl.Segmenter('hi', { granularity: 'grapheme' }) : null;
const psGraphemes = (s) => (psSeg ? Array.from(psSeg.segment(s), x => x.segment) : Array.from(s));
function psSetFont(ctx, f, size) { ctx.font = `${f.w} ${Math.round(size)}px ${f.fam}`; }
// letter-spacing only for Latin text — tracking Devanagari breaks the shirorekha
function psTrack(ctx, text, em, size) { if ('letterSpacing' in ctx) ctx.letterSpacing = (em && !psHasDeva(text)) ? `${(em * size).toFixed(1)}px` : '0px'; }
function psWrap(ctx, text, maxW) {
  const out = []; let cur = '';
  String(text).split(/\s+/).filter(Boolean).forEach(word => {
    const t = cur ? cur + ' ' + word : word;
    if (ctx.measureText(t).width <= maxW) { cur = t; return; }
    if (cur) { out.push(cur); cur = ''; }
    if (ctx.measureText(word).width <= maxW) { cur = word; return; }
    let part = ''; // over-long word: break between grapheme clusters (never inside a conjunct/matra)
    psGraphemes(word).forEach(g => { if (part && ctx.measureText(part + g).width > maxW) { out.push(part); part = g; } else part += g; });
    cur = part;
  });
  if (cur) out.push(cur);
  return out;
}
const psWrapAll = (ctx, text, maxW) => String(text).split(/\n+/).flatMap(p => psWrap(ctx, p, maxW));
function psEllipsis(ctx, text, maxW) {
  const g = psGraphemes(String(text).trim());
  while (g.length > 1 && ctx.measureText(g.join('') + '…').width > maxW) g.pop();
  return g.join('').trim() + '…';
}
function psMetrics(ctx, size) {
  const m = ctx.measureText('कीर्ति गुरु Ág');
  return { asc: m.actualBoundingBoxAscent || size * 0.82, desc: m.actualBoundingBoxDescent || size * 0.3 };
}
// auto-fit a paragraph into maxW × maxH (shrinks, then balances line lengths; ellipsis only as last resort)
function psFit(ctx, text, o) {
  const max = o.maxLines || 99;
  const at = (sz) => { psSetFont(ctx, o.font, sz); psTrack(ctx, text, o.track, sz); const m = psMetrics(ctx, sz); return { m, lineH: Math.max(o.lh * sz, (m.asc + m.desc) * 1.06) }; };
  let size = o.max, lines = null, r = null;
  while (size >= o.min) {
    r = at(size); const ls = psWrapAll(ctx, text, o.maxW);
    if (ls.length <= max && ls.length * r.lineH <= o.maxH) { lines = ls; break; }
    size -= Math.max(2, Math.round(size * 0.05));
  }
  if (!lines) {
    size = o.min; r = at(size); const ls = psWrapAll(ctx, text, o.maxW);
    const cap = Math.max(1, Math.min(max, Math.floor(o.maxH / r.lineH)));
    lines = ls.slice(0, cap);
    if (ls.length > cap) lines[cap - 1] = psEllipsis(ctx, ls.slice(cap - 1).join(' '), o.maxW);
  } else if (lines.length > 1 && o.balance !== false) { // even out the rag: no lonely last word
    let w = o.maxW;
    for (let k = 0; k < 16; k++) { const nw = w * 0.96, ls = psWrapAll(ctx, text, nw); if (ls.length !== lines.length) break; lines = ls; w = nw; }
  }
  return { lines, size, lineH: r.lineH, asc: r.m.asc, desc: r.m.desc, h: lines.length * r.lineH };
}
function psDrawBlock(ctx, fit, x, y, align, color, font, track) {
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  fit.lines.forEach((l, i) => {
    psSetFont(ctx, font, fit.size); psTrack(ctx, l, track, fit.size);
    ctx.fillText(l, x, y + i * fit.lineH + (fit.lineH - (fit.asc + fit.desc)) / 2 + fit.asc);
  });
  psTrack(ctx, '', 0, 0);
}
// single line, vertically centred on cy; shrinks then ellipsis to fit maxW. Returns drawn width.
function psLine(ctx, text, o) {
  text = String(text || ''); let size = o.size; const min = o.min || o.size * 0.7;
  const set = () => { psSetFont(ctx, o.font, size); psTrack(ctx, text, o.track, size); };
  set();
  while (o.maxW && ctx.measureText(text).width > o.maxW && size > min) { size -= 1; set(); }
  if (o.maxW && ctx.measureText(text).width > o.maxW) text = psEllipsis(ctx, text, o.maxW);
  const m = psMetrics(ctx, size);
  ctx.fillStyle = o.color; ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, o.x, o.cy + (m.asc - m.desc) / 2);
  const w = ctx.measureText(text).width; psTrack(ctx, '', 0, 0); return w;
}
// headline + supporting line laid out inside `area`
function psStack(ctx, T, area, o) {
  const sup = T.line ? psFit(ctx, T.line, { font: o.sup, maxW: area.w - (o.supIndent || 0), maxH: o.supMax * 1.5 * o.supLines, max: o.supMax, min: o.supMin, lh: 1.42, maxLines: o.supLines }) : null;
  const gap = sup ? o.gap : 0;
  const head = psFit(ctx, T.title, { font: o.head, maxW: area.w, maxH: Math.max(o.headMin * 1.3, area.h - (sup ? sup.h + gap : 0)), max: o.headMax, min: o.headMin, lh: o.headLh, maxLines: o.headLines });
  const total = head.h + (sup ? gap + sup.h : 0), free = Math.max(0, area.h - total);
  const y0 = area.y + (o.valign === 'bottom' ? free : o.valign === 'top' ? 0 : free * (o.vbias ?? 0.5));
  return { head, sup, headY: y0, supY: y0 + head.h + gap };
}

// ---------- shared ornaments ----------
const psGrainCache = {};
function psGrain(dark) {
  const k = dark ? 'd' : 'l'; if (psGrainCache[k]) return psGrainCache[k];
  const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d'), id = x.createImageData(200, 200), r = psRng(dark ? 7 : 11);
  for (let i = 0; i < id.data.length; i += 4) { const v = dark ? 255 : 50; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = r() < 0.5 ? Math.floor(r() * (dark ? 16 : 26)) : 0; }
  x.putImageData(id, 0, 0); return (psGrainCache[k] = c);
}
function psPaintGrain(ctx, W, H, dark) { const p = ctx.createPattern(psGrain(dark), 'repeat'); if (!p) return; ctx.fillStyle = p; ctx.fillRect(0, 0, W, H); }
function psDiamond(ctx, x, y, r, color) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); }
function psRule(ctx, x, y, w, h, color, alpha = 1) { ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fillRect(x, y, w, h); ctx.restore(); }
// footer: brand (+handle). Returns the y where the footer begins (content must stay above it).
function psFooter(ctx, g, T, o) {
  const { box, u, W } = g, cy = box.b - o.size * 0.6, top = cy - o.size * 1.35;
  if (o.rule) psRule(ctx, box.l, top, box.w, Math.max(1, 1.6 * u), o.rule);
  if (o.center) {
    const by = T.handle ? cy - o.size * 0.55 : cy;
    const bw = psLine(ctx, T.brand, { font: o.font, size: o.size, x: W / 2, cy: by, align: 'center', color: o.color, maxW: box.w * 0.8, track: 0.04 });
    if (T.handle) psLine(ctx, T.handle, { font: o.font2 || o.font, size: o.size * 0.72, x: W / 2, cy: cy + o.size * 0.62, align: 'center', color: o.mute, maxW: box.w * 0.8 });
    if (o.mark) { psDiamond(ctx, W / 2 - bw / 2 - 26 * u, by, 7 * u, o.mark); psDiamond(ctx, W / 2 + bw / 2 + 26 * u, by, 7 * u, o.mark); }
    return top - (T.handle ? o.size * 0.6 : 0);
  }
  const rw = psLine(ctx, T.handle || 'YouTube', { font: o.font2 || o.font, size: o.size * 0.82, x: box.r, cy, align: 'right', color: o.mute, maxW: box.w * 0.42, track: 0.04 });
  let x = box.l; if (o.mark) { psDiamond(ctx, x + 8 * u, cy, 8 * u, o.mark); x += 30 * u; }
  psLine(ctx, T.brand, { font: o.font, size: o.size, x, cy, color: o.color, maxW: box.w - rw - (x - box.l) - 36 * u, track: 0.05 });
  return top;
}

// ---------- templates ----------
// 1) Editorial — dark magazine cover, chakra line-motif, brass frame, headline anchored low-left.
function psEditorial(ctx, g, T, p) {
  const { W, H, u, box, ty } = g;
  const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, p.bg2); bg.addColorStop(1, p.bg); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const R0 = Math.min(W, H) * (g.ratio === 'wide' ? 0.66 : 0.52), cx = W - R0 * 0.36, cy = g.ratio === 'story' ? H * 0.21 : R0 * 0.34;
  ctx.save(); ctx.strokeStyle = p.acc; ctx.lineWidth = 2 * u; ctx.globalAlpha = 0.14;
  [1, 0.84, 0.66, 0.3].forEach(k => { ctx.beginPath(); ctx.arc(cx, cy, R0 * k, 0, Math.PI * 2); ctx.stroke(); });
  ctx.globalAlpha = 0.08;
  for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R0 * 0.3, cy + Math.sin(a) * R0 * 0.3); ctx.lineTo(cx + Math.cos(a) * R0 * 0.84, cy + Math.sin(a) * R0 * 0.84); ctx.stroke(); }
  ctx.restore();
  const sh = ctx.createLinearGradient(0, H * 0.3, 0, H); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.38)'); ctx.fillStyle = sh; ctx.fillRect(0, 0, W, H);
  psPaintGrain(ctx, W, H, true);
  const fi = 34 * u; ctx.save(); ctx.strokeStyle = p.acc; ctx.globalAlpha = 0.5; ctx.lineWidth = 2 * u; ctx.strokeRect(fi, fi, W - 2 * fi, H - 2 * fi); ctx.restore();
  const kcy = box.t + ty.kick * 0.6;
  psRule(ctx, box.l, kcy - 3 * u, 56 * u, 6 * u, p.acc);
  psLine(ctx, T.kicker, { font: PF.mukta, size: ty.kick, x: box.l + 76 * u, cy: kcy, color: p.acc, track: 0.16, maxW: box.w - 90 * u });
  const fTop = psFooter(ctx, g, T, { font: PF.mukta, size: ty.brand, color: p.ink, mute: p.mute, rule: p.rule, mark: p.acc });
  const area = { x: box.l, y: kcy + ty.kick * 1.8, w: box.w * (g.ratio === 'wide' ? 0.8 : 1) }; area.h = fTop - 46 * u - area.y;
  const head = PF.eczar(800), sup = PF.eczar(500);
  const st = psStack(ctx, T, area, { head, headMax: ty.headMax, headMin: ty.headMin, headLh: 1.16, headLines: ty.headLines, sup, supMax: ty.supMax, supMin: ty.supMin, supLines: ty.supLines, gap: 46 * u, valign: 'bottom' });
  psDrawBlock(ctx, st.head, area.x, st.headY, 'left', p.ink, head);
  if (st.sup) { psRule(ctx, area.x, st.supY - 24 * u, 64 * u, 4 * u, p.acc); psDrawBlock(ctx, st.sup, area.x, st.supY, 'left', p.mute, sup); }
}
// 2) Heritage — parchment manuscript, double sindoor border, centred serif, ornamental dividers.
function psHeritage(ctx, g, T, p) {
  const { W, H, u, ty } = g;
  const rg = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.12, W / 2, H / 2, Math.max(W, H) * 0.72); rg.addColorStop(0, p.bg); rg.addColorStop(1, p.bg2);
  ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H); psPaintGrain(ctx, W, H, false);
  const o1 = 38 * u, o2 = o1 + 16 * u;
  ctx.save(); ctx.strokeStyle = p.acc; ctx.lineWidth = 4 * u; ctx.strokeRect(o1, o1, W - 2 * o1, H - 2 * o1);
  ctx.strokeStyle = p.ink; ctx.globalAlpha = 0.42; ctx.lineWidth = 1.5 * u; ctx.strokeRect(o2, o2, W - 2 * o2, H - 2 * o2); ctx.restore();
  [[o2, o2], [W - o2, o2], [o2, H - o2], [W - o2, H - o2]].forEach(([x, y]) => psDiamond(ctx, x, y, 13 * u, p.acc));
  const pad = o2 + 58 * u, box = { l: Math.max(g.box.l, pad), t: Math.max(g.box.t, pad), r: W - Math.max(W - g.box.r, pad), b: H - Math.max(H - g.box.b, pad) }; box.w = box.r - box.l;
  const gg = { ...g, box };
  const kcy = box.t + ty.kick * 0.6;
  const kw = psLine(ctx, T.kicker, { font: PF.kurale, size: ty.kick * 1.05, x: W / 2, cy: kcy, align: 'center', color: p.acc, maxW: box.w * 0.66 });
  [-1, 1].forEach(s => { const x0 = W / 2 + s * (kw / 2 + 22 * u), x1 = x0 + s * 74 * u; psRule(ctx, Math.min(x0, x1), kcy - u, Math.abs(x1 - x0), 2 * u, p.acc, 0.8); psDiamond(ctx, x1 + s * 9 * u, kcy, 6 * u, p.acc); });
  const fTop = psFooter(ctx, gg, T, { font: PF.rozha, font2: PF.kurale, size: ty.brand * 1.05, color: p.ink, mute: p.mute, center: true, mark: p.acc });
  const area = { x: box.l, y: kcy + ty.kick * 1.9, w: box.w }; area.h = fTop - 44 * u - area.y;
  const st = psStack(ctx, T, area, { head: PF.rozha, headMax: ty.headMax * 0.94, headMin: ty.headMin, headLh: 1.2, headLines: ty.headLines, sup: PF.kurale, supMax: ty.supMax, supMin: ty.supMin, supLines: ty.supLines, gap: 86 * u, valign: 'center', vbias: 0.46 });
  psDrawBlock(ctx, st.head, W / 2, st.headY, 'center', p.ink, PF.rozha);
  if (st.sup) {
    const dy = st.supY - 43 * u;
    psRule(ctx, W / 2 - 104 * u, dy - u, 84 * u, 2 * u, p.acc); psRule(ctx, W / 2 + 20 * u, dy - u, 84 * u, 2 * u, p.acc); psDiamond(ctx, W / 2, dy, 9 * u, p.acc);
    psDrawBlock(ctx, st.sup, W / 2, st.supY, 'center', p.mute, PF.kurale);
  }
}
// 3) Bold quote — saturated field, oversized serif quote mark, heavy sans statement, attribution bar.
function psQuote(ctx, g, T, p) {
  const { W, H, u, box, ty } = g;
  const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, p.bg); bg.addColorStop(1, p.bg2); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const gl = ctx.createRadialGradient(W * 0.85, H * 0.1, 0, W * 0.85, H * 0.1, Math.max(W, H) * 0.7); gl.addColorStop(0, 'rgba(255,255,255,.12)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
  psPaintGrain(ctx, W, H, true);
  const isQ = T.kind === 'quote', ks = ty.kick * 0.82; let top;
  psSetFont(ctx, PF.mukta, ks); psTrack(ctx, T.kicker, 0.14, ks);
  const pw = Math.min(box.w * 0.6, ctx.measureText(T.kicker).width + ty.kick * 1.6), ph = ty.kick * 1.9; psTrack(ctx, '', 0, 0);
  ctx.save(); ctx.strokeStyle = p.ink; ctx.globalAlpha = 0.55; ctx.lineWidth = 2 * u; ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(box.r - pw, box.t, pw, ph, ph / 2); else ctx.rect(box.r - pw, box.t, pw, ph);
  ctx.stroke(); ctx.restore();
  psLine(ctx, T.kicker, { font: PF.mukta, size: ks, x: box.r - pw / 2, cy: box.t + ph / 2, align: 'center', color: p.ink, track: 0.14, maxW: pw - ty.kick });
  if (isQ) {
    const qs = Math.min(W, H) * 0.4; psSetFont(ctx, PF.rozha, qs); const m = ctx.measureText('“');
    const a = m.actualBoundingBoxAscent || qs * 0.72, d = m.actualBoundingBoxDescent || -qs * 0.36;
    ctx.fillStyle = p.acc; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText('“', box.l - qs * 0.03, box.t + a);
    top = box.t + Math.max(ph, a + d) + 18 * u;
  } else { psRule(ctx, box.l, box.t + ph / 2 - 6 * u, 120 * u, 12 * u, p.acc); top = box.t + ph + 30 * u; }
  const fTop = psFooter(ctx, g, T, { font: PF.mukta, size: ty.brand, color: p.ink, mute: p.mute, rule: 'rgba(255,255,255,.22)', mark: p.acc });
  const area = { x: box.l, y: top, w: box.w }; area.h = fTop - 50 * u - area.y;
  const TT = { ...T, title: isQ ? T.title.replace(/^[“"']+|[”"']+$/g, '') : T.title };
  const st = psStack(ctx, TT, area, { head: PF.mukta, headMax: ty.headMax, headMin: ty.headMin, headLh: 1.2, headLines: ty.headLines, sup: PF.eczar(600), supMax: ty.supMax * 0.95, supMin: ty.supMin, supLines: ty.supLines, gap: 50 * u, supIndent: 88 * u, valign: 'center', vbias: 0.42 });
  psDrawBlock(ctx, st.head, area.x, st.headY, 'left', p.ink, PF.mukta);
  if (st.sup) { psRule(ctx, area.x, st.supY + st.sup.lineH / 2 - 3 * u, 64 * u, 5 * u, p.acc); psDrawBlock(ctx, st.sup, area.x + 88 * u, st.supY, 'left', p.acc, PF.eczar(600)); }
}
// 4) Evidence card — museum placard: hairline grid, date stamp, clean sans headline, source line.
function psEvidence(ctx, g, T, p) {
  const { W, H, u, box, ty } = g;
  ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
  for (let i = 1; i < 6; i++) psRule(ctx, Math.round(box.l + (box.w * i) / 6), 0, Math.max(1, u), H, p.ink, 0.05);
  psRule(ctx, 0, H - 16 * u, W, 16 * u, p.acc);
  const kcy = box.t + ty.kick * 0.6;
  ctx.beginPath(); ctx.arc(box.l + 9 * u, kcy, 9 * u, 0, Math.PI * 2); ctx.fillStyle = p.acc; ctx.fill();
  const [yy, mm, dd] = String(T.date).split('-');
  const sw = psLine(ctx, `${psL('दिनांक', 'No.')} ${dd}.${mm}.${yy}`, { font: PF.mukta, size: ty.kick * 0.82, x: box.r, cy: kcy, align: 'right', color: p.mute, track: 0.08, maxW: box.w * 0.4 });
  psLine(ctx, T.kicker, { font: PF.mukta, size: ty.kick, x: box.l + 32 * u, cy: kcy, color: p.ink, track: 0.14, maxW: box.w - sw - 70 * u });
  const hy = kcy + ty.kick * 1.05; psRule(ctx, box.l, hy, box.w, 2.5 * u, p.ink, 0.9);
  const fTop = psFooter(ctx, g, T, { font: PF.mukta, size: ty.brand, color: p.ink, mute: p.mute, rule: 'rgba(0,0,0,.16)' });
  const area = { x: box.l, y: hy + 56 * u, w: box.w * (g.ratio === 'wide' ? 0.84 : 1) }; area.h = fTop - 50 * u - area.y;
  const st = psStack(ctx, T, area, { head: PF.hind, headMax: ty.headMax * 0.96, headMin: ty.headMin, headLh: 1.2, headLines: ty.headLines, sup: PF.eczar(500), supMax: ty.supMax * 0.92, supMin: ty.supMin, supLines: ty.supLines, gap: 58 * u, valign: 'center', vbias: 0.4 });
  psRule(ctx, box.l - 34 * u, st.headY + st.head.lineH * 0.18, 7 * u, st.head.h - st.head.lineH * 0.36, p.acc);
  psDrawBlock(ctx, st.head, area.x, st.headY, 'left', p.ink, PF.hind);
  if (st.sup) { psRule(ctx, area.x, st.supY - 28 * u, 84 * u, 4 * u, p.acc); psDrawBlock(ctx, st.sup, area.x, st.supY, 'left', p.mute, PF.eczar(500)); }
}
const PS_TPL = {
  editorial: { name: { hi: 'संपादकीय', en: 'Editorial' }, draw: psEditorial, pals: [
    { bg: '#100e0c', bg2: '#201b16', ink: '#f5ecdb', mute: 'rgba(245,236,219,.72)', acc: '#e2a63c', rule: 'rgba(245,236,219,.22)' },
    { bg: '#0b1320', bg2: '#16253a', ink: '#eef2f7', mute: 'rgba(238,242,247,.72)', acc: '#ef7f45', rule: 'rgba(238,242,247,.22)' },
    { bg: '#160c0b', bg2: '#2c1513', ink: '#f7eadb', mute: 'rgba(247,234,219,.72)', acc: '#d8b46c', rule: 'rgba(247,234,219,.22)' }] },
  heritage: { name: { hi: 'विरासत', en: 'Heritage' }, draw: psHeritage, pals: [
    { bg: '#f3e8cf', bg2: '#ddc89c', ink: '#2a1b0e', mute: 'rgba(42,27,14,.78)', acc: '#9c2a1b' },
    { bg: '#f0e9d8', bg2: '#d8caa9', ink: '#1d2822', mute: 'rgba(29,40,34,.78)', acc: '#7b4a12' },
    { bg: '#f4e4c4', bg2: '#dfc088', ink: '#36180c', mute: 'rgba(54,24,12,.78)', acc: '#2d5c4f' }] },
  quote: { name: { hi: 'बोल्ड उद्धरण', en: 'Bold quote' }, draw: psQuote, pals: [
    { bg: '#b0361c', bg2: '#74200f', ink: '#fff7ec', mute: 'rgba(255,247,236,.74)', acc: '#ffd28e' },
    { bg: '#22305c', bg2: '#121a36', ink: '#f6f2e9', mute: 'rgba(246,242,233,.74)', acc: '#f3b94b' },
    { bg: '#1b4339', bg2: '#0d2722', ink: '#f4f0e5', mute: 'rgba(244,240,229,.74)', acc: '#ebc66c' }] },
  evidence: { name: { hi: 'प्रमाण कार्ड', en: 'Evidence card' }, draw: psEvidence, pals: [
    { bg: '#f7f5f0', ink: '#141414', mute: 'rgba(20,20,20,.66)', acc: '#b3261e' },
    { bg: '#eff1ed', ink: '#14201b', mute: 'rgba(20,32,27,.66)', acc: '#1f6f5c' },
    { bg: '#f5f1e9', ink: '#1a1814', mute: 'rgba(26,24,20,.66)', acc: '#9a5b13' }] }
};
const PS_TPL_IDS = Object.keys(PS_TPL);

function psDraw(canvas, opt, T, scale = 1) {
  const S = PS_SIZES[opt.ratio] || PS_SIZES.square, W = S.W, H = S.H, ratio = PS_SIZES[opt.ratio] ? opt.ratio : 'square';
  canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d'); ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const tpl = PS_TPL[opt.tpl] || PS_TPL.editorial, n = tpl.pals.length, pal = tpl.pals[((opt.variant % n) + n) % n];
  const box = { l: S.safe.l, t: S.safe.t, r: W - S.safe.r, b: H - S.safe.b }; box.w = box.r - box.l; box.h = box.b - box.t;
  ctx.save();
  try { tpl.draw(ctx, { W, H, u: Math.min(W, H) / 1080, box, ty: PS_TYPE[ratio], ratio }, T, pal); } catch (e) { console.warn('[poster]', e); }
  ctx.restore(); psTrack(ctx, '', 0, 0);
}

// ---------- data ----------
function psChannel() {
  const ch = (state.savedChannels || []).find(c => c.id === state.selectedChannel);
  const name = ch?.title || state.channel?.title || state.oauth?.channelTitle || 'Sanaatan Samiksha';
  let handle = String(ch?.handle || '').trim(); if (handle && !handle.startsWith('@')) handle = '@' + handle;
  return { name, handle };
}
const psClean = (s) => String(s || '').replace(/#[^\s#]+/g, '').replace(/\p{Extended_Pictographic}|️/gu, '').replace(/[ \t]{2,}/g, ' ').trim();
function psData() {
  const v = getSelectedVideo(), ch = psChannel(), date = psToday();
  const K = { video: psL('नया वीडियो', 'NEW VIDEO'), fact: psL('क्या आप जानते हैं?', 'DID YOU KNOW?'), quote: psL('उद्धरण', 'QUOTE') };
  let title, line = PS.line.trim();
  if (PS.kind === 'video') {
    const own = PS.head.trim(), raw = psClean(own || v?.optimizedTitle || v?.title || psL('नया वीडियो', 'New video')).replace(/\s*[|\-–—:]+\s*$/, '');
    const norm = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    const parts = own ? [raw] : raw.split(/\s+\|\s+/).map(s => s.trim()).filter((s, i) => s && (i === 0 || norm(s) !== norm(ch.name))); // drop "| Channel" suffix (footer already brands it)
    title = parts[0] || raw;
    if (!line) line = parts.slice(1).join(' · ') || psL('पूरा वीडियो अब YouTube पर', 'Full video now on YouTube');
  } else {
    title = psClean(PS.text) || (PS.kind === 'fact' ? psL('यहाँ अपना तथ्य लिखें…', 'Write your fact here…') : psL('यहाँ अपना उद्धरण लिखें…', 'Write your quote here…'));
    if (PS.kind === 'quote' && line && !/^[—–-]/.test(line)) line = '— ' + line;
  }
  if (PS.kind === 'quote' && PS.tpl !== 'quote' && !/^[“"]/.test(title)) title = `“${title}”`;
  return { kind: PS.kind, kicker: K[PS.kind], title, line, brand: ch.name, handle: ch.handle, date, url: PS.kind === 'video' && v?.id ? getRepurposeVideoUrl(v) : '', v, tag: K[PS.kind], sub: ch.name };
}
// Captions & posting live in Shorts & Social (single place); the poster only reuses that caption.
function psShareText(d) {
  const rep = state.repurposeResult?.broadcastPost;
  if (PS.kind === 'video' && rep && d.url) return ensureClickablePostUrl(rep, d.url, { requireUrl: true });
  return d.url ? `${d.title}\n${d.url}` : `${d.tag}\n\n${d.title}${d.line ? '\n' + d.line : ''}\n— ${d.sub}`;
}
const psOpt = (tpl) => ({ tpl: tpl || PS.tpl, ratio: PS.ratio, variant: (psHash(psToday()) % 3) + PS.variant });

// ---------- UI ----------
function psInjectCss() {
  if (document.getElementById('psStyle')) return;
  const st = document.createElement('style'); st.id = 'psStyle';
  st.textContent = `
    .ps-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
    @media(min-width:900px){.ps-grid{grid-template-columns:minmax(0,5fr) minmax(0,6fr)}}
    .ps-stage{display:flex;align-items:center;justify-content:center;border-radius:18px;padding:18px;min-height:240px;background:radial-gradient(circle at 30% 20%,#f4f2ec,#e4e1d8)}
    .ps-stage canvas{display:block;width:auto;height:auto;max-width:100%;max-height:520px;border-radius:10px;box-shadow:0 18px 40px -18px rgba(20,16,10,.55),0 2px 6px rgba(20,16,10,.12)}
    .ps-seg{display:grid;gap:4px;padding:4px;border-radius:999px;background:#F1F0EC}
    .ps-seg button{padding:6px 10px;border-radius:999px;font-size:11px;font-weight:700;color:#57534e;line-height:1.2}
    .ps-seg button.on{background:#fff;color:#1c1917;box-shadow:0 1px 2px rgba(0,0,0,.08)}
    .ps-seg small{display:block;font-size:9.5px;font-weight:600;opacity:.7}
    .ps-tpls{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
    .ps-tpl{border:2px solid #E7E5DF;border-radius:12px;padding:5px;background:#fff;text-align:center;transition:border-color .15s}
    .ps-tpl.on{border-color:#DC2626}
    .ps-tpl canvas{display:block;width:100%;height:auto;border-radius:7px;background:#eee}
    .ps-tpl span{display:block;font-size:10.5px;font-weight:700;color:#1c1917;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .ps-in{width:100%;padding:9px 12px;border-radius:12px;border:1px solid #E7E5DF;font-size:13px;line-height:1.55;background:#fff}
    .ps-in:focus{outline:none;border-color:#1c1917}
    .ps-lbl{display:block;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#78716c;margin-bottom:4px}
    /* Shorts & Social text outputs: larger, calmer reading size for Hindi posts */
    .rep-autogrow{font-size:13.5px !important;line-height:1.75 !important;background:#fff !important;color:#1c1917}
    .copy-field-btn:not([class*="w-7"]):not([class*="w-8"]){padding:3px 10px !important;font-size:11px;font-weight:700;border-radius:8px}
  `;
  document.head.appendChild(st);
}
function renderPosterStudioCard() { psInjectCss(); setTimeout(psPaint, 0); return `<div id="posterStudio" class="bento-card p-4 sm:p-5 space-y-3">${psInner()}</div>`; }
function psInner() {
  const S = PS_SIZES[PS.ratio] || PS_SIZES.square, lang = psLang();
  const kinds = [['video', psL('वीडियो', 'Video')], ['fact', psL('तथ्य', 'Fact')], ['quote', psL('उद्धरण', 'Quote')]];
  const supLbl = PS.kind === 'video' ? psL('सहायक पंक्ति', 'Supporting line') : PS.kind === 'fact' ? psL('स्रोत', 'Source') : psL('वक्ता', 'Speaker');
  const supPh = PS.kind === 'video' ? psL('खाली छोड़ें = अपने-आप', 'Leave blank = auto') : PS.kind === 'fact' ? psL('स्रोत / संदर्भ (वैकल्पिक)', 'Source / reference (optional)') : psL('किसका कथन? (वैकल्पिक)', 'Who said it? (optional)');
  const mainField = PS.kind === 'video'
    ? `<div><span class="ps-lbl">${psL('शीर्षक', 'Headline')}</span><input data-ps-f="head" type="text" value="${escapeHtml(PS.head)}" placeholder="${escapeHtml(psL('खाली छोड़ें = वीडियो का टाइटल', 'Leave blank = video title'))}" class="ps-in" /></div>`
    : `<div><span class="ps-lbl">${PS.kind === 'fact' ? psL('तथ्य', 'Fact') : psL('उद्धरण', 'Quote')}</span><textarea data-ps-f="text" rows="3" placeholder="${escapeHtml(PS.kind === 'fact' ? psL('जैसे: अशोक के शिलालेख ब्राह्मी लिपि में हैं…', 'e.g. Ashoka’s edicts are in Brahmi script…') : psL('उद्धरण लिखें…', 'Write the quote…'))}" class="ps-in">${escapeHtml(PS.text)}</textarea></div>`;
  return `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="min-w-0"><h2 class="text-sm font-bold text-ink">🖼 ${psL('पोस्टर स्टूडियो', 'Poster Studio')}</h2>
        <p class="text-[11px] text-muted">${psL('शॉर्ट्स, पोस्ट और X के लिए साफ़-सुथरे पोस्टर — बिना AI, बिना API', 'Clean posters for Shorts, posts and X — no AI, no API')}</p></div>
      <div class="ps-seg" style="grid-template-columns:repeat(3,minmax(0,1fr))">${Object.entries(PS_SIZES).map(([k, s]) => `<button type="button" data-ps="ratio" data-v="${k}" class="${PS.ratio === k ? 'on' : ''}">${s.label}<small>${s.name[lang]}</small></button>`).join('')}</div>
    </div>
    <div class="ps-grid">
      <div class="ps-stage"><canvas data-ps-main></canvas></div>
      <div class="space-y-3 min-w-0">
        <div class="ps-seg" style="grid-template-columns:repeat(3,minmax(0,1fr))">${kinds.map(([k, l]) => `<button type="button" data-ps="kind" data-v="${k}" class="${PS.kind === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <div><span class="ps-lbl">${psL('डिज़ाइन', 'Design')}</span>
          <div class="ps-tpls">${PS_TPL_IDS.map(id => `<button type="button" data-ps="tpl" data-v="${id}" class="ps-tpl ${PS.tpl === id ? 'on' : ''}"><canvas data-ps-cv="${id}"></canvas><span>${PS_TPL[id].name[lang]}</span></button>`).join('')}</div></div>
        ${mainField}
        <div><span class="ps-lbl">${supLbl}</span><input data-ps-f="line" type="text" value="${escapeHtml(PS.line)}" placeholder="${escapeHtml(supPh)}" class="ps-in" /></div>
        <div class="grid grid-cols-3 gap-2">
          <button type="button" data-ps="variant" class="py-2 rounded-full text-xs font-bold bg-white border border-warmborder text-ink">🎨 ${psL('रंग बदलें', 'Colours')}</button>
          <button type="button" data-ps="native" class="py-2 rounded-full text-xs font-bold bg-crimson text-white">${psL('शेयर…', 'Share…')}</button>
          <button type="button" data-ps="dl" class="py-2 rounded-full text-xs font-bold bg-ink text-white">⬇ PNG</button>
        </div>
        <p class="text-[10.5px] text-muted">${S.W}×${S.H}px · ${psL('टेक्स्ट अपने-आप फ़िट होता है; ऊपर-नीचे प्लेटफ़ॉर्म UI के लिए जगह छोड़ी गई है', 'Text auto-fits; top/bottom kept clear for platform UI')}</p>
      </div>
    </div>`;
}
let psPaintTok = 0, psDeb = 0;
async function psPaint() {
  const tok = ++psPaintTok;
  await psFontsReady();
  if (tok !== psPaintTok) return;
  const d = psData(), main = document.querySelector('[data-ps-main]');
  if (main) psDraw(main, psOpt(), d, PS.ratio === 'wide' ? 0.42 : 0.5);
  document.querySelectorAll('[data-ps-cv]').forEach(cv => psDraw(cv, psOpt(cv.getAttribute('data-ps-cv')), d, PS.ratio === 'story' ? 0.16 : 0.2));
}
async function psBlob() {
  await psFontsReady();
  return new Promise(res => { const c = document.createElement('canvas'); psDraw(c, psOpt(), psData(), 1); c.toBlob(res, 'image/png'); });
}
const psFileName = () => `poster-${PS.tpl}-${(PS_SIZES[PS.ratio]?.label || '1:1').replace(':', 'x')}-${psToday()}.png`;
function psRemember() { psHist().push({ date: psToday(), style: PS.tpl, ratio: PS.ratio }); state.posterHistory = psHist().slice(-60); saveState(); }
function psRefresh() { const el = document.getElementById('posterStudio'); if (el) { el.innerHTML = psInner(); psPaint(); } }
if (!window.__psBound) {
  window.__psBound = true;
  psFonts();
  document.addEventListener('input', (e) => {
    const f = e.target.getAttribute?.('data-ps-f'); if (!f) return;
    PS[f] = e.target.value; clearTimeout(psDeb); psDeb = setTimeout(psPaint, 120);
  });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest?.('[data-ps]'); if (!b) return;
    const a = b.getAttribute('data-ps'), val = b.getAttribute('data-v');
    if (a === 'ratio' && PS_SIZES[val]) { PS.ratio = val; psSavePrefs(); psRefresh(); }
    else if (a === 'tpl' && PS_TPL[val]) { PS.tpl = val; psSavePrefs(); psRefresh(); }
    else if (a === 'kind' && val) { if (val !== PS.kind) PS.line = ''; PS.kind = val; psRefresh(); }
    else if (a === 'variant') { PS.variant++; psPaint(); }
    else if (a === 'dl') {
      const bl = await psBlob(); if (!bl) { showToast(psL('पोस्टर नहीं बन सका', 'Poster export failed'), 'error'); return; }
      const u = URL.createObjectURL(bl), l = document.createElement('a'); l.href = u; l.download = psFileName(); document.body.appendChild(l); l.click(); l.remove();
      setTimeout(() => URL.revokeObjectURL(u), 4000); psRemember();
    } else if (a === 'native') {
      const bl = await psBlob(); if (!bl) return;
      const file = new File([bl], psFileName(), { type: 'image/png' }), text = psShareText(psData());
      if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text }); psRemember(); } catch (err) {} }
      else { try { await navigator.clipboard.writeText(text); } catch (err) {} showToast(psL('कैप्शन कॉपी हो गया · PNG डाउनलोड करें', 'Caption copied · use PNG download'), 'info'); }
    }
  });
}
