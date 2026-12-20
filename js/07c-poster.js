// ===== Poster Studio v3: premium code-drawn cards for Shorts, posts and X =====
// 25 designs × 3 sizes (9:16 · 1:1 · 16:9). Your own Hindi + English fonts (set separately, remembered).
// Fact and Quote text can be written by AI from your own videos (Evidence Vault + title/description);
// nothing is ever posted on its own — you share by hand.
// Devanagari-first typography from /fonts, loaded via FontFace before any canvas draw,
// grapheme-safe wrapping + auto-fit + line balancing so Hindi never overflows or clips.
const psYmd = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const PS_LS = 'ssiro_poster_v2';
const PS = (() => {
  let p = {}; try { p = JSON.parse(localStorage.getItem(PS_LS) || '{}') || {}; } catch (e) {}
  return { tpl: p.tpl || 'heritage', ratio: p.ratio || 'square', kind: 'video', variant: 0, head: '', text: '', line: '', srcVid: '',
    fontHi: p.fontHi || '', fontEn: p.fontEn || '', fontsOpen: false };
})();
const psSavePrefs = () => { try { localStorage.setItem(PS_LS, JSON.stringify({ tpl: PS.tpl, ratio: PS.ratio, fontHi: PS.fontHi, fontEn: PS.fontEn })); } catch (e) {} };
const psHash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const psRng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const psHist = () => (state.posterHistory = Array.isArray(state.posterHistory) ? state.posterHistory : []);
const psLang = () => { try { return (window.SSIRO_Progress && SSIRO_Progress.lang()) === 'en' ? 'en' : 'hi'; } catch (e) { return 'hi'; } };
const psL = (hi, en) => (window.ssiroPick ? window.ssiroPick(hi, en) : (psLang() === 'en' ? en : hi));
const psToday = () => psYmd(new Date());

// ---------- canvas sizes, safe zones, type scale ----------
const PS_SIZES = {
  story: { W: 1080, H: 1920, safe: { t: 230, r: 96, b: 330, l: 96 }, label: '9:16', name: { hi: 'Shorts / Story', en: 'Shorts / Story' } },
  square: { W: 1080, H: 1080, safe: { t: 100, r: 100, b: 96, l: 100 }, label: '1:1', name: { hi: 'Post', en: 'Post' } },
  wide: { W: 1600, H: 900, safe: { t: 86, r: 116, b: 82, l: 116 }, label: '16:9', name: { hi: 'X / Community', en: 'X / Community' } }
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
  ['PS Hind', 'Hind-Bold.ttf', '700'],
  ['PS Khand', 'Khand-Bold.ttf', '700'],
  ['PS Martel', 'Martel-Heavy.ttf', '900'],
  ['PS Yatra', 'YatraOne-Regular.ttf', '400'],
  ['PS Rajdhani', 'Rajdhani-Bold.ttf', '700']
];
const PF = {
  eczar: (w) => ({ fam: '"PS Eczar", Eczar, "Noto Sans Devanagari", serif', w }),
  rozha: { fam: '"PS Rozha", "Rozha One", "Noto Sans Devanagari", serif', w: 400 },
  kurale: { fam: '"PS Kurale", Kurale, "Noto Sans Devanagari", serif', w: 400 },
  mukta: { fam: '"PS Mukta", Mukta, "Noto Sans Devanagari", sans-serif', w: 800 },
  hind: { fam: '"PS Hind", Hind, "Noto Sans Devanagari", sans-serif', w: 700 },
  khand: { fam: '"PS Khand", Khand, "Noto Sans Devanagari", sans-serif', w: 700 },
  martel: { fam: '"PS Martel", Martel, "Noto Sans Devanagari", serif', w: 900 },
  yatra: { fam: '"PS Yatra", "Yatra One", "Noto Sans Devanagari", serif', w: 400 },
  rajdhani: { fam: '"PS Rajdhani", Rajdhani, "Noto Sans Devanagari", sans-serif', w: 700 }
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

// ---------- your own fonts: one for Hindi, one for English ----------
// Each chosen font is registered twice-safe under a private name with a unicode-range, so in one line
// Hindi letters come from the Hindi font and English letters / numbers from the English font.
const PS_UFONT = {
  hi: ['Khand', 'Mukta', 'Hind', 'Baloo 2', 'Rajdhani', 'Palanquin Dark', 'Yatra One', 'Rozha One', 'Martel', 'Eczar', 'Amita', 'Kurale', 'Teko', 'Poppins', 'Noto Sans Devanagari'],
  en: ['Anton', 'Bebas Neue', 'Montserrat', 'Oswald', 'Archivo Black', 'League Gothic', 'Barlow Condensed', 'Teko', 'Poppins', 'Rajdhani', 'Khand', 'Martel', 'Eczar', 'Rozha One', 'Bangers', 'Luckiest Guy']
};
const PS_RANGE = {
  hi: 'U+0900-097F, U+1CD0-1CFF, U+A8E0-A8FF, U+200C-200D, U+25CC, U+20B9',
  en: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+2074, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD'
};
const psUFam = (side, id) => `PSU ${side} ${id}`;
const psUMeta = (id) => (typeof THUMB_FONT_CATALOG !== 'undefined' ? THUMB_FONT_CATALOG.find(f => f.id === id) : null);
const psUFaces = {};
function psUFace(side, id) {
  const key = side + '|' + id;
  if (psUFaces[key]) return psUFaces[key];
  const m = psUMeta(id);
  psUFaces[key] = (async () => {
    if (!m || typeof FontFace === 'undefined' || !document.fonts) return;
    // static files claim every weight (no fake bold); variable files are pinned to their brand weight
    const weight = /Variable/i.test(m.file) ? String(m.weight || 700) : '100 900';
    try { const f = new FontFace(psUFam(side, id), `url(./${m.file})`, { weight, unicodeRange: PS_RANGE[side], display: 'block' }); await f.load(); document.fonts.add(f); } catch (e) {}
  })();
  return psUFaces[key];
}
const psUserFonts = () => Promise.all([PS.fontHi ? psUFace('hi', PS.fontHi) : null, PS.fontEn ? psUFace('en', PS.fontEn) : null]);
const psFontsReady = () => Promise.race([Promise.all([psFonts(), psUserFonts()]), new Promise(r => setTimeout(r, 3500))]);
const psFamStack = (fam) => {
  const a = [];
  if (PS.fontEn) a.push(`"${psUFam('en', PS.fontEn)}"`);
  if (PS.fontHi) a.push(`"${psUFam('hi', PS.fontHi)}"`);
  return a.length ? `${a.join(', ')}, ${fam}` : fam;
};

// ---------- text engine ----------
const psHasDeva = (s) => /[ऀ-ॿ]/.test(String(s || ''));
const psSeg = (typeof Intl !== 'undefined' && Intl.Segmenter) ? new Intl.Segmenter('hi', { granularity: 'grapheme' }) : null;
const psGraphemes = (s) => (psSeg ? Array.from(psSeg.segment(s), x => x.segment) : Array.from(s));
function psSetFont(ctx, f, size) { ctx.font = `${f.w} ${Math.round(size)}px ${psFamStack(f.fam)}`; }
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

// ---------- helpers shared by the v3 designs ----------
function psRR(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}
const psBox = (l, t, r, b) => ({ l, t, r, b, w: r - l, h: b - t });
function psGold(ctx, x0, y0, x1, y1) {
  const gr = ctx.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, '#f7e3a1'); gr.addColorStop(0.32, '#c9962e'); gr.addColorStop(0.55, '#fbe7a6'); gr.addColorStop(0.78, '#b07d22'); gr.addColorStop(1, '#e9c870');
  return gr;
}
function psBg(ctx, W, H, a, b, dir = 'v') {
  const gr = dir === 'r' ? ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H / 2, Math.max(W, H) * 0.75) : dir === 'd' ? ctx.createLinearGradient(0, 0, W, H) : ctx.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, a); gr.addColorStop(1, b); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
}
// kind mark: ▶ (video, drawn as a path so no font is needed) · ? (fact) · “ (quote)
function psMark(ctx, T, cx, cy, s, color) {
  ctx.save(); ctx.fillStyle = color;
  if (T.kind === 'video') { ctx.beginPath(); ctx.moveTo(cx - s * 0.3, cy - s * 0.38); ctx.lineTo(cx + s * 0.42, cy); ctx.lineTo(cx - s * 0.3, cy + s * 0.38); ctx.closePath(); ctx.fill(); }
  else {
    const ch = T.kind === 'fact' ? '?' : '“'; ctx.font = `400 ${Math.round(s)}px "PS Rozha", "Rozha One", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const m = ctx.measureText(ch), a = m.actualBoundingBoxAscent || s * 0.7, d = m.actualBoundingBoxDescent || 0;
    ctx.fillText(ch, cx, cy + (a - d) / 2);
  }
  ctx.restore();
}
const psKindWord = (T, hi, en) => T.kind === 'fact' ? psL(hi[0], en[0]) : T.kind === 'quote' ? psL(hi[1], en[1]) : psL(hi[2], en[2]);
// kicker styles: plain · bar · lines (centred with side rules) · pill (filled) · none. Returns the kicker's bottom y.
function psKicker(ctx, g, T, p, o, box) {
  const { u, ty } = g, al = o.align || 'left', kf = o.kickFont || PF.mukta, kc = o.kickColor || p.acc, ks = ty.kick * (o.ks || 1);
  const kcy = box.t + ks * 0.6, cx = box.l + box.w / 2, maxW = o.kickMaxW || box.w;
  if (o.kick === 'pill') {
    const fs = ks * 0.84; psSetFont(ctx, kf, fs); psTrack(ctx, T.kicker, 0.12, fs);
    const tw = ctx.measureText(T.kicker).width; psTrack(ctx, '', 0, 0);
    const pw = Math.min(maxW * 0.86, tw + ks * 1.7), ph = ks * 1.85, px = al === 'center' ? cx - pw / 2 : box.l, py = kcy - ph / 2 + ks * 0.25;
    psRR(ctx, px, py, pw, ph, ph / 2);
    if (o.pillLine) { ctx.save(); ctx.strokeStyle = o.pillLine; ctx.lineWidth = 2.5 * u; if (o.pillGlow) { ctx.shadowColor = o.pillGlow; ctx.shadowBlur = 18 * u; } ctx.stroke(); ctx.restore(); }
    else { ctx.fillStyle = o.pillBg || p.acc; ctx.fill(); }
    psLine(ctx, T.kicker, { font: kf, size: fs, x: px + pw / 2, cy: py + ph / 2, align: 'center', color: o.pillInk || p.bg, track: 0.12, maxW: pw - ks });
    return py + ph;
  }
  if (o.kick === 'lines' || (o.kick === 'bar' && al === 'center')) {
    const kw = psLine(ctx, T.kicker, { font: kf, size: ks, x: cx, cy: kcy, align: 'center', color: kc, track: 0.12, maxW: maxW * 0.66 });
    [-1, 1].forEach(s => { const x0 = cx + s * (kw / 2 + 22 * u), x1 = x0 + s * 70 * u; psRule(ctx, Math.min(x0, x1), kcy - u, Math.abs(x1 - x0), 2 * u, kc, 0.8); psDiamond(ctx, x1 + s * 9 * u, kcy, 6 * u, kc); });
    return kcy + ks * 0.6;
  }
  if (o.kick === 'bar') {
    psRule(ctx, box.l, kcy - 3 * u, 56 * u, 6 * u, o.barColor || kc);
    psLine(ctx, T.kicker, { font: kf, size: ks, x: box.l + 76 * u, cy: kcy, color: kc, track: 0.14, maxW: maxW - 90 * u });
    return kcy + ks * 0.6;
  }
  psLine(ctx, T.kicker, { font: kf, size: ks, x: al === 'center' ? cx : box.l, cy: kcy, align: al, color: kc, track: 0.14, maxW });
  return kcy + ks * 0.6;
}
// standard layout: kicker → headline + supporting line → footer, inside `o.box` (default: safe box)
function psStd(ctx, g, T, p, o = {}) {
  const { u, ty } = g, box = o.box || g.box, al = o.align || 'left';
  let top = box.t;
  if (o.kick !== 'none') top = psKicker(ctx, g, T, p, o, box) + ty.kick * (o.kickGap ?? 1.25);
  let fTop = box.b;
  if (!o.noFoot) fTop = psFooter(ctx, { ...g, box }, T, { font: o.footFont || PF.mukta, font2: o.footFont2, size: ty.brand, color: o.footColor || p.ink, mute: o.footMute || p.mute, rule: o.footRule, mark: o.footMark, center: al === 'center' });
  const padX = o.padX || 0, aw = (box.w - 2 * padX) * (o.wFrac || 1);
  const area = { x: al === 'center' ? box.l + (box.w - aw) / 2 : box.l + padX, y: top, w: aw };
  area.h = fTop - (o.botGap ?? 44) * u - area.y;
  const head = o.head || PF.hind, sup = o.sup || PF.eczar(500);
  const st = psStack(ctx, T, area, { head, headMax: ty.headMax * (o.hs || 1), headMin: ty.headMin, headLh: o.lh || 1.18, headLines: ty.headLines, sup, supMax: ty.supMax * (o.ss || 1), supMin: ty.supMin, supLines: ty.supLines, gap: (o.gap ?? 54) * u, valign: o.valign || 'center', vbias: o.vbias ?? 0.45 });
  const hx = al === 'center' ? area.x + area.w / 2 : area.x;
  if (o.beforeHead) o.beforeHead(st, area, hx);
  const hc = typeof o.headColor === 'function' ? o.headColor(st, area) : (o.headColor || p.ink);
  (o.emboss || []).forEach(e => psDrawBlock(ctx, st.head, hx + (e.dx || 0) * u, st.headY + (e.dy || 0) * u, al, e.c, head));
  if (o.glow) { ctx.save(); ctx.shadowColor = o.glow; ctx.shadowBlur = (o.glowBlur || 26) * u; psDrawBlock(ctx, st.head, hx, st.headY, al, hc, head); ctx.restore(); }
  psDrawBlock(ctx, st.head, hx, st.headY, al, hc, head);
  if (st.sup) {
    const sc = o.supRule || p.acc;
    if (o.supDecor) o.supDecor(st, area, hx);
    else if (o.supDecor !== false) { const rw = 64 * u; psRule(ctx, al === 'center' ? hx - rw / 2 : hx, st.supY - 26 * u, rw, 4 * u, sc); }
    psDrawBlock(ctx, st.sup, hx, st.supY, al, o.supColor || p.mute, sup);
  }
  return { st, area, box, fTop, hx };
}
const psLinesW = (ctx, fit, font) => { psSetFont(ctx, font, fit.size); return fit.lines.map(l => ctx.measureText(l).width); };

// ---------- v3 designs ----------
// Stone inscription — carved granite, chiselled frame, embossed serif.
function psStone(ctx, g, T, p) {
  const { W, H, u } = g; psBg(ctx, W, H, p.bg2, p.bg, 'r');
  const r = psRng(31); ctx.save();
  for (let i = 0; i < 1400; i++) { ctx.globalAlpha = 0.04 + r() * 0.12; ctx.fillStyle = r() < 0.55 ? '#000' : '#fff'; const s = (1 + r() * 3) * u; ctx.fillRect(r() * W, r() * H, s, s); }
  ctx.restore(); psPaintGrain(ctx, W, H, true);
  const f = 40 * u; ctx.save(); ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeRect(f, f, W - 2 * f, H - 2 * f);
  ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.strokeRect(f + 3 * u, f + 3 * u, W - 2 * f, H - 2 * f); ctx.restore();
  psStd(ctx, g, T, p, { align: 'center', kick: 'lines', kickFont: PF.kurale, head: PF.eczar(800), sup: PF.kurale, footFont: PF.rozha, footFont2: PF.kurale, footMark: p.acc,
    emboss: [{ dx: -1.5, dy: -2.5, c: 'rgba(0,0,0,.75)' }, { dx: 1.5, dy: 2.5, c: 'rgba(255,255,255,.22)' }], hs: 0.92, gap: 74, vbias: 0.46 });
}
// Palm leaf — tadpatra manuscript strip on dark wood, binding holes, brown ink.
function psPalm(ctx, g, T, p) {
  const { W, H, u, ratio } = g; psBg(ctx, W, H, p.bg2, p.bg, 'd'); psPaintGrain(ctx, W, H, true);
  const L = psBox(40 * u, ratio === 'story' ? 150 * u : 46 * u, W - 40 * u, H - (ratio === 'story' ? 220 * u : 46 * u));
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 40 * u; ctx.shadowOffsetY = 14 * u;
  psRR(ctx, L.l, L.t, L.w, L.h, Math.min(L.w, L.h) * 0.07); const lg = ctx.createLinearGradient(0, L.t, 0, L.b); lg.addColorStop(0, p.leaf); lg.addColorStop(0.5, p.leaf2); lg.addColorStop(1, p.leaf);
  ctx.fillStyle = lg; ctx.fill(); ctx.restore();
  ctx.save(); psRR(ctx, L.l, L.t, L.w, L.h, Math.min(L.w, L.h) * 0.07); ctx.clip();
  const r = psRng(5); for (let y = L.t + 6 * u; y < L.b; y += 9 * u) psRule(ctx, L.l, y, L.w, Math.max(1, u * (0.6 + r())), p.fibre, 0.08 + r() * 0.1);
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(L.w, L.h) * 0.3, W / 2, H / 2, Math.max(L.w, L.h) * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(90,50,10,.28)'); ctx.fillStyle = vg; ctx.fillRect(L.l, L.t, L.w, L.h);
  ctx.restore();
  [[L.l + 64 * u, L.t + 64 * u], [L.r - 64 * u, L.t + 64 * u]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 15 * u, 0, Math.PI * 2); ctx.fillStyle = p.bg; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 2 * u; ctx.stroke(); });
  const B = psBox(Math.max(g.box.l, L.l + 70 * u), Math.max(g.box.t, L.t + 110 * u), Math.min(g.box.r, L.r - 70 * u), Math.min(g.box.b, L.b - 60 * u));
  psStd(ctx, g, T, p, { box: B, align: 'center', kick: 'lines', kickFont: PF.kurale, head: PF.rozha, sup: PF.kurale, footFont: PF.rozha, footFont2: PF.kurale, footMark: p.acc, hs: 0.88, gap: 70, vbias: 0.44 });
}
// Brass plaque — museum wall, spotlight, engraved brass plate with screws.
function psPlaque(ctx, g, T, p) {
  const { W, H, u, ty } = g; psBg(ctx, W, H, p.wall2, p.wall);
  const sp = ctx.createRadialGradient(W / 2, -H * 0.1, 0, W / 2, H * 0.2, Math.max(W, H) * 0.8); sp.addColorStop(0, 'rgba(255,236,196,.22)'); sp.addColorStop(1, 'rgba(255,236,196,0)'); ctx.fillStyle = sp; ctx.fillRect(0, 0, W, H);
  psPaintGrain(ctx, W, H, true);
  const fTop = psFooter(ctx, g, T, { font: PF.mukta, size: ty.brand, color: p.wallInk, mute: p.wallMute, center: true });
  const P = psBox(g.box.l - 34 * u, g.box.t - 18 * u, g.box.r + 34 * u, fTop - 40 * u);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 36 * u; ctx.shadowOffsetY = 16 * u; psRR(ctx, P.l, P.t, P.w, P.h, 14 * u);
  const gr = ctx.createLinearGradient(P.l, P.t, P.r, P.b); gr.addColorStop(0, p.bg); gr.addColorStop(0.45, p.bg2); gr.addColorStop(1, p.bg); ctx.fillStyle = gr; ctx.fill(); ctx.restore();
  ctx.save(); psRR(ctx, P.l, P.t, P.w, P.h, 14 * u); ctx.clip(); const r = psRng(9);
  for (let y = P.t; y < P.b; y += 3 * u) psRule(ctx, P.l, y, P.w, Math.max(1, u), r() < 0.5 ? '#fff' : '#000', 0.03 + r() * 0.03);
  ctx.restore();
  ctx.save(); ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(70,45,10,.55)'; psRR(ctx, P.l + 18 * u, P.t + 18 * u, P.w - 36 * u, P.h - 36 * u, 8 * u); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,248,220,.45)'; ctx.lineWidth = 1.5 * u; psRR(ctx, P.l + 22 * u, P.t + 22 * u, P.w - 44 * u, P.h - 44 * u, 7 * u); ctx.stroke(); ctx.restore();
  [[P.l + 44 * u, P.t + 44 * u], [P.r - 44 * u, P.t + 44 * u], [P.l + 44 * u, P.b - 44 * u], [P.r - 44 * u, P.b - 44 * u]].forEach(([x, y]) => {
    const sg = ctx.createRadialGradient(x - 3 * u, y - 3 * u, 0, x, y, 11 * u); sg.addColorStop(0, '#fff6d8'); sg.addColorStop(1, '#7a5a1e');
    ctx.beginPath(); ctx.arc(x, y, 10 * u, 0, Math.PI * 2); ctx.fillStyle = sg; ctx.fill();
    ctx.save(); ctx.translate(x, y); ctx.rotate(0.7); psRule(ctx, -7 * u, -1.2 * u, 14 * u, 2.4 * u, 'rgba(60,40,10,.8)'); ctx.restore();
  });
  const B = psBox(P.l + 80 * u, P.t + 74 * u, P.r - 80 * u, P.b - 54 * u);
  psStd(ctx, g, T, p, { box: B, noFoot: true, botGap: 0, align: 'center', kick: 'lines', kickFont: PF.mukta, kickColor: p.ink, head: PF.martel, sup: PF.kurale, lh: 1.24,
    emboss: [{ dy: 2, c: 'rgba(255,250,225,.5)' }], hs: 0.84, gap: 66, vbias: 0.48, supRule: p.ink });
}
// Newspaper — masthead with your channel name, date bar, big serif headline, column filler.
function psNews(ctx, g, T, p) {
  const { W, H, u, box, ty } = g; ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H); psPaintGrain(ctx, W, H, false);
  const ms = ty.kick * (g.ratio === 'story' ? 2.3 : 1.9), mcy = box.t + ms * 0.55;
  psLine(ctx, T.brand, { font: PF.martel, size: ms, x: W / 2, cy: mcy, align: 'center', color: p.ink, maxW: box.w, track: 0.02 });
  let y = mcy + ms * 0.75; psRule(ctx, box.l, y, box.w, 4 * u, p.ink); psRule(ctx, box.l, y + 9 * u, box.w, 1.5 * u, p.ink);
  const ks = ty.kick * 0.78, dy = y + 9 * u + ks * 1.2, [yy, mm, dd] = String(T.date).split('-');
  const dw = psLine(ctx, `${dd}.${mm}.${yy}`, { font: PF.mukta, size: ks, x: box.l, cy: dy, color: p.mute, maxW: box.w * 0.3 });
  const hw = psLine(ctx, T.handle || 'YouTube', { font: PF.mukta, size: ks, x: box.r, cy: dy, align: 'right', color: p.mute, maxW: box.w * 0.3 });
  psLine(ctx, T.kicker, { font: PF.mukta, size: ks, x: W / 2, cy: dy, align: 'center', color: p.acc, track: 0.14, maxW: box.w - dw - hw - 60 * u });
  y = dy + ks * 1.2; psRule(ctx, box.l, y, box.w, 1.5 * u, p.ink);
  const B = psBox(box.l, y + 46 * u, box.r, box.b);
  const R = psStd(ctx, g, T, p, { box: B, noFoot: true, botGap: 0, kick: 'none', head: PF.martel, sup: PF.kurale, lh: 1.16, valign: 'top', gap: 50, hs: 0.95, supRule: p.ink });
  const st = R.st; let fy = (st.sup ? st.supY + st.sup.h : st.headY + st.head.h) + 50 * u;
  if (box.b - fy > 90 * u) {
    const cols = g.ratio === 'wide' ? 4 : 3, gap = 30 * u, cw = (box.w - gap * (cols - 1)) / cols, rr = psRng(psHash(T.title));
    psRule(ctx, box.l, fy - 22 * u, box.w, 1.5 * u, p.ink, 0.6);
    for (let c = 0; c < cols; c++) {
      const x = box.l + c * (cw + gap); if (c) psRule(ctx, x - gap / 2, fy, Math.max(1, u), box.b - fy, p.ink, 0.25);
      for (let yy2 = fy; yy2 + 12 * u < box.b; yy2 += 24 * u) psRule(ctx, x, yy2, cw * (yy2 + 48 * u > box.b ? 0.4 + rr() * 0.4 : 0.86 + rr() * 0.14), 9 * u, p.ink, 0.13);
    }
  }
}
// Archive file — kraft folder, tab label, clipped sheet, rubber stamp.
function psArchive(ctx, g, T, p) {
  const { W, H, u, ty, box } = g; psBg(ctx, W, H, p.desk2, p.desk, 'r'); psPaintGrain(ctx, W, H, true);
  const tabH = ty.kick * 2.1, F = psBox(box.l - 50 * u, box.t - 20 * u, box.r + 50 * u, box.b + 26 * u);
  psSetFont(ctx, PF.mukta, ty.kick * 0.9); psTrack(ctx, T.kicker, 0.12, ty.kick * 0.9); const tabW = Math.min(F.w * 0.7, ctx.measureText(T.kicker).width + 90 * u); psTrack(ctx, '', 0, 0);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 30 * u; ctx.shadowOffsetY = 10 * u; ctx.fillStyle = p.folder;
  psRR(ctx, F.l, F.t, tabW, tabH + 30 * u, 16 * u); ctx.fill(); psRR(ctx, F.l, F.t + tabH, F.w, F.h - tabH, 18 * u); ctx.fill(); ctx.restore();
  psLine(ctx, T.kicker, { font: PF.mukta, size: ty.kick * 0.9, x: F.l + tabW / 2, cy: F.t + tabH * 0.52, align: 'center', color: p.tabInk, track: 0.12, maxW: tabW - 40 * u });
  const S = psBox(F.l + 26 * u, F.t + tabH + 26 * u, F.r - 26 * u, F.b - 26 * u);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 12 * u; ctx.fillStyle = p.paper; ctx.fillRect(S.l, S.t, S.w, S.h); ctx.restore();
  ctx.save(); ctx.strokeStyle = '#9aa0a6'; ctx.lineWidth = 6 * u; ctx.lineCap = 'round'; const cx = S.r - 120 * u, cy = S.t - 18 * u;
  psRR(ctx, cx, cy, 44 * u, 120 * u, 22 * u); ctx.stroke(); psRR(ctx, cx + 11 * u, cy + 22 * u, 22 * u, 80 * u, 11 * u); ctx.stroke(); ctx.restore();
  const word = psKindWord(T, ['प्रमाण', 'विचार', 'नई फ़ाइल'], ['EVIDENCE', 'THOUGHT', 'NEW FILE']), ss = ty.kick * 1.05;
  ctx.save(); ctx.translate(S.r - 150 * u, S.b - 150 * u); ctx.rotate(-0.2); ctx.globalAlpha = 0.72;
  psSetFont(ctx, PF.mukta, ss); psTrack(ctx, word, 0.14, ss); const sw = ctx.measureText(word).width + 50 * u; psTrack(ctx, '', 0, 0);
  ctx.strokeStyle = p.stamp; ctx.lineWidth = 5 * u; psRR(ctx, -sw / 2, -ss * 0.95, sw, ss * 1.9, 10 * u); ctx.stroke();
  psLine(ctx, word, { font: PF.mukta, size: ss, x: 0, cy: 0, align: 'center', color: p.stamp, track: 0.14 }); ctx.restore();
  const B = psBox(Math.max(box.l, S.l + 50 * u), S.t + 64 * u, Math.min(box.r, S.r - 50 * u), Math.min(box.b, S.b - 36 * u));
  psStd(ctx, g, T, p, { box: B, kick: 'none', head: PF.hind, sup: PF.eczar(500), footRule: 'rgba(0,0,0,.14)', vbias: 0.38, wFrac: g.ratio === 'wide' ? 0.86 : 1 });
}
// Split — colour band with a big kind mark, clean text block beside / below it.
function psSplit(ctx, g, T, p) {
  const { W, H, u, ty, box } = g, story = g.ratio === 'story';
  ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
  const Bd = story ? psBox(0, 0, W, H * 0.34) : psBox(0, 0, W * (g.ratio === 'wide' ? 0.33 : 0.36), H);
  ctx.fillStyle = p.acc; ctx.fillRect(Bd.l, Bd.t, Bd.w, Bd.h);
  ctx.save(); ctx.beginPath(); ctx.rect(Bd.l, Bd.t, Bd.w, Bd.h); ctx.clip(); ctx.strokeStyle = p.bg; ctx.globalAlpha = 0.08; ctx.lineWidth = 10 * u;
  for (let x = -Bd.h; x < Bd.w + Bd.h; x += 44 * u) { ctx.beginPath(); ctx.moveTo(Bd.l + x, Bd.t); ctx.lineTo(Bd.l + x + Bd.h, Bd.b); ctx.stroke(); } ctx.restore();
  const ms = Math.min(Bd.w, Bd.h) * 0.46, mcx = Bd.l + Bd.w / 2, mcy = story ? Bd.t + box.t + (Bd.h - box.t) * 0.42 : Bd.t + Bd.h * 0.44;
  psMark(ctx, T, mcx, mcy, ms, p.bg);
  psLine(ctx, T.kicker, { font: PF.mukta, size: ty.kick * 0.9, x: mcx, cy: mcy + ms * 0.62 + ty.kick, align: 'center', color: p.bg, track: 0.14, maxW: Bd.w - 60 * u });
  const B = story ? psBox(box.l, Bd.b + 80 * u, box.r, box.b) : psBox(Bd.r + 70 * u, box.t, box.r, box.b);
  psStd(ctx, g, T, p, { box: B, kick: 'none', head: PF.khand, sup: PF.eczar(500), lh: 1.08, hs: 1.08, footRule: p.rule, footMark: p.acc, vbias: 0.42 });
}
// Spotlight — stage light on a dark field, giant ghost mark, pill kicker.
function psSpotlight(ctx, g, T, p) {
  const { W, H, u } = g; psBg(ctx, W, H, p.bg2, p.bg, 'r');
  ctx.save(); ctx.globalAlpha = 0.09; const gr = ctx.createLinearGradient(W / 2, 0, W / 2, H); gr.addColorStop(0, p.acc); gr.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gr;
  ctx.beginPath(); ctx.moveTo(W * 0.44, 0); ctx.lineTo(W * 0.56, 0); ctx.lineTo(W * 0.95, H); ctx.lineTo(W * 0.05, H); ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.save(); ctx.globalAlpha = 0.08; psMark(ctx, T, W * 0.5, H * 0.46, Math.min(W, H) * 0.95, p.acc); ctx.restore();
  psPaintGrain(ctx, W, H, true);
  psStd(ctx, g, T, p, { align: 'center', kick: 'pill', kickFont: PF.mukta, pillBg: p.acc, pillInk: p.bg, head: PF.mukta, sup: PF.eczar(500), footMark: p.acc, gap: 60, vbias: 0.5, lh: 1.16 });
}
// Royal — maroon damask, gold double frame with corner flourishes, gold headline.
function psRoyal(ctx, g, T, p) {
  const { W, H, u } = g; psBg(ctx, W, H, p.bg2, p.bg, 'r');
  ctx.save(); ctx.globalAlpha = 0.07; for (let y = 0; y < H + 60 * u; y += 60 * u) for (let x = ((y / (60 * u)) % 2) * 30 * u; x < W + 60 * u; x += 60 * u) psDiamond(ctx, x, y, 9 * u, '#f3d98b'); ctx.restore();
  psPaintGrain(ctx, W, H, true);
  const o1 = 34 * u, o2 = o1 + 14 * u, gold = psGold(ctx, 0, 0, W, H);
  ctx.save(); ctx.strokeStyle = gold; ctx.lineWidth = 6 * u; ctx.strokeRect(o1, o1, W - 2 * o1, H - 2 * o1); ctx.lineWidth = 2 * u; ctx.strokeRect(o2, o2, W - 2 * o2, H - 2 * o2);
  [[o2, o2, 0], [W - o2, o2, 1], [W - o2, H - o2, 2], [o2, H - o2, 3]].forEach(([x, y, k]) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(k * Math.PI / 2); ctx.lineWidth = 3 * u;
    [46, 76].forEach(rr => { ctx.beginPath(); ctx.arc(0, 0, rr * u, 0, Math.PI / 2); ctx.stroke(); });
    psDiamond(ctx, 54 * u, 54 * u, 9 * u, gold); ctx.restore();
  }); ctx.restore();
  const pad = o2 + 60 * u, B = psBox(Math.max(g.box.l, pad), Math.max(g.box.t, pad), W - Math.max(W - g.box.r, pad), H - Math.max(H - g.box.b, pad));
  psStd(ctx, g, T, p, { box: B, align: 'center', kick: 'lines', kickFont: PF.kurale, kickColor: '#e9c870', head: PF.rozha, sup: PF.kurale, footFont: PF.rozha, footFont2: PF.kurale, footMark: '#e9c870',
    headColor: (st) => psGold(ctx, 0, st.headY, 0, st.headY + st.head.h), emboss: [{ dy: 3, c: 'rgba(0,0,0,.45)' }], hs: 0.9, gap: 78, vbias: 0.46, supRule: '#e9c870' });
}
// Mandala — fine petal rings behind centred serif text.
function psMandala(ctx, g, T, p) {
  const { W, H, u } = g; psBg(ctx, W, H, p.bg2, p.bg, 'r');
  const cx = W / 2, cy = H / 2, R = Math.max(W, H) * 0.56;
  ctx.save(); ctx.strokeStyle = p.acc; ctx.lineWidth = 2 * u;
  [0.22, 0.36, 0.52, 0.7, 0.9].forEach((k, i) => {
    const n = 12 + i * 8, rr = R * k; ctx.globalAlpha = 0.2 - i * 0.025;
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
    for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2 + i * 0.13; ctx.save(); ctx.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, 0, R * 0.075 * (1 + i * 0.12), R * 0.026 * (1 + i * 0.1), 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
  }); ctx.restore();
  const vg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.62); vg.addColorStop(0, p.veil); vg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  psPaintGrain(ctx, W, H, true);
  psStd(ctx, g, T, p, { align: 'center', kick: 'lines', kickFont: PF.kurale, head: PF.rozha, sup: PF.kurale, footFont: PF.rozha, footFont2: PF.kurale, footMark: p.acc, hs: 0.9, gap: 76, vbias: 0.47 });
}
// Temple arch — cream window shaped like a shrine arch, finial on top.
function psArch(ctx, g, T, p) {
  const { W, H, u, ty } = g; psBg(ctx, W, H, p.bg2, p.bg, 'v');
  ctx.save(); ctx.globalAlpha = 0.07; for (let x = 0; x < W; x += 34 * u) psRule(ctx, x, 0, 12 * u, H, '#fff'); ctx.restore();
  const fy = g.box.b - ty.brand * 3.4, fb = ctx.createLinearGradient(0, fy, 0, fy + ty.brand * 1.6); fb.addColorStop(0, 'rgba(0,0,0,0)'); fb.addColorStop(1, 'rgba(0,0,0,.62)');
  ctx.fillStyle = fb; ctx.fillRect(0, fy, W, H - fy);
  const fTop = psFooter(ctx, g, T, { font: PF.rozha, font2: PF.kurale, size: ty.brand * 1.05, color: p.outInk, mute: p.outMute, center: true, mark: p.gold });
  const A = psBox(g.box.l - 26 * u, g.box.t + 30 * u, g.box.r + 26 * u, fTop - 40 * u), cx = (A.l + A.r) / 2, rr = Math.min(A.w / 2, A.h * 0.3);
  const arch = (ins) => { const l = A.l + ins, r = A.r - ins, t = A.t + ins, b = A.b - ins, k = rr - ins * 0.4;
    ctx.beginPath(); ctx.moveTo(l, b); ctx.lineTo(l, t + k); ctx.bezierCurveTo(l, t + k * 0.32, cx - k * 0.42, t + k * 0.1, cx, t); ctx.bezierCurveTo(cx + k * 0.42, t + k * 0.1, r, t + k * 0.32, r, t + k); ctx.lineTo(r, b); ctx.closePath(); };
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 30 * u; arch(0); ctx.fillStyle = p.paper; ctx.fill(); ctx.restore();
  ctx.save(); arch(16 * u); ctx.strokeStyle = p.gold; ctx.lineWidth = 3 * u; ctx.stroke(); arch(26 * u); ctx.strokeStyle = p.ink; ctx.globalAlpha = 0.25; ctx.lineWidth = 1.5 * u; ctx.stroke(); ctx.restore();
  ctx.beginPath(); ctx.arc(cx, A.t - 16 * u, 13 * u, 0, Math.PI * 2); ctx.fillStyle = p.gold; ctx.fill(); psDiamond(ctx, cx, A.t - 44 * u, 10 * u, p.gold);
  const B = psBox(A.l + 64 * u, A.t + rr * 0.78, A.r - 64 * u, A.b - 50 * u);
  psStd(ctx, g, T, p, { box: B, noFoot: true, botGap: 0, align: 'center', kick: 'lines', kickFont: PF.kurale, head: PF.rozha, sup: PF.kurale, hs: 0.86, gap: 66, vbias: 0.42 });
}
// Swiss — white page, edge bar, giant date numeral, tight heavy headline.
function psSwiss(ctx, g, T, p) {
  const { W, H, u, ty, box } = g; ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
  psRule(ctx, 0, 0, 22 * u, H, p.acc);
  const dd = String(T.date).split('-')[2] || '', ds = ty.headMax * 1.05; psSetFont(ctx, PF.mukta, ds); const dw = ctx.measureText(dd).width;
  ctx.save(); ctx.globalAlpha = 0.9; psSetFont(ctx, PF.mukta, ds); ctx.fillStyle = p.acc; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; const m = psMetrics(ctx, ds); ctx.fillText(dd, box.r, box.t + m.asc * 0.82); ctx.restore();
  psStd(ctx, g, T, p, { kick: 'plain', kickColor: p.ink, kickMaxW: box.w - dw - 40 * u, kickGap: 2.2, head: PF.mukta, sup: PF.hind, lh: 1.08, hs: 1.06, valign: 'top', footRule: p.ink, supRule: p.acc });
}
// Neon — night grid, glowing headline and outlined pill.
function psNeon(ctx, g, T, p) {
  const { W, H, u } = g; psBg(ctx, W, H, p.bg, p.bg2);
  const hz = H * 0.7; ctx.save(); ctx.strokeStyle = p.acc2; ctx.lineWidth = 2 * u;
  for (let i = -12; i <= 12; i++) { ctx.globalAlpha = 0.18; ctx.beginPath(); ctx.moveTo(W / 2 + i * W * 0.02, hz); ctx.lineTo(W / 2 + i * W * 0.16, H); ctx.stroke(); }
  for (let k = 0; k < 9; k++) { const y = hz + (H - hz) * Math.pow(k / 8, 1.8); ctx.globalAlpha = 0.1 + k * 0.02; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
  const sh = ctx.createLinearGradient(0, hz - 120 * u, 0, H); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.35)'); ctx.fillStyle = sh; ctx.fillRect(0, 0, W, H);
  psStd(ctx, g, T, p, { align: 'center', kick: 'pill', kickFont: PF.rajdhani, pillLine: p.acc, pillGlow: p.acc, pillInk: p.acc, head: PF.rajdhani, sup: PF.hind, lh: 1.12, hs: 1.04,
    glow: p.acc, glowBlur: 30, supColor: p.acc2, supRule: p.acc2, footMark: p.acc, gap: 60, vbias: 0.42 });
}
// Glass — soft colour blobs behind a frosted card.
function psGlass(ctx, g, T, p) {
  const { W, H, u, box } = g; ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
  [[0.15, 0.12, p.c1], [0.92, 0.35, p.c2], [0.3, 0.95, p.c3]].forEach(([x, y, c]) => { const rg = ctx.createRadialGradient(W * x, H * y, 0, W * x, H * y, Math.max(W, H) * 0.55); rg.addColorStop(0, c); rg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H); });
  psPaintGrain(ctx, W, H, p.dark);
  const C = psBox(box.l - 34 * u, box.t - 10 * u, box.r + 34 * u, box.b + 10 * u);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = 40 * u; ctx.shadowOffsetY = 12 * u; psRR(ctx, C.l, C.t, C.w, C.h, 40 * u); ctx.fillStyle = p.glass; ctx.fill(); ctx.restore();
  psRR(ctx, C.l, C.t, C.w, C.h, 40 * u); ctx.strokeStyle = p.glassLine; ctx.lineWidth = 2 * u; ctx.stroke();
  const B = psBox(C.l + 56 * u, C.t + 56 * u, C.r - 56 * u, C.b - 44 * u);
  psStd(ctx, g, T, p, { box: B, kick: 'pill', kickFont: PF.mukta, pillBg: p.acc, pillInk: p.pillInk, head: PF.mukta, sup: PF.hind, lh: 1.14, footRule: p.rule, vbias: 0.44 });
}
// Brush — paper with ink splatter, saffron brush swash behind every headline line.
function psBrush(ctx, g, T, p) {
  const { W, H, u, box } = g; ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H); psPaintGrain(ctx, W, H, false);
  const r = psRng(psHash(T.title) || 3); ctx.save(); ctx.fillStyle = p.ink;
  for (let i = 0; i < 26; i++) { ctx.globalAlpha = 0.05 + r() * 0.12; ctx.beginPath(); ctx.arc(W * (0.72 + r() * 0.26), H * (0.02 + r() * 0.2), (2 + r() * 14) * u, 0, Math.PI * 2); ctx.fill(); } ctx.restore();
  psStd(ctx, g, T, p, { kick: 'plain', kickFont: PF.yatra, kickColor: p.acc2, ks: 1.25, head: PF.khand, sup: PF.kurale, lh: 1.16, hs: 1.02, footRule: 'rgba(0,0,0,.14)', footMark: p.acc, supRule: p.acc2, vbias: 0.42,
    beforeHead: (st, area, hx) => {
      const ws = psLinesW(ctx, st.head, PF.khand), rb = psRng(77);
      st.head.lines.forEach((_, i) => {
        const y0 = st.headY + i * st.head.lineH + st.head.lineH * 0.2, y1 = st.headY + (i + 1) * st.head.lineH - st.head.lineH * 0.06, x0 = hx - 22 * u, x1 = hx + ws[i] + 26 * u, n = 14;
        ctx.beginPath(); ctx.moveTo(x0 + 14 * u, y0 + rb() * 6 * u);
        for (let k = 1; k <= n; k++) ctx.lineTo(x0 + (x1 - x0) * k / n, y0 + (rb() - 0.5) * 10 * u);
        ctx.quadraticCurveTo(x1 + 18 * u, (y0 + y1) / 2, x1, y1);
        for (let k = n - 1; k >= 0; k--) ctx.lineTo(x0 + (x1 - x0) * k / n, y1 + (rb() - 0.5) * 10 * u);
        ctx.quadraticCurveTo(x0 - 10 * u, (y0 + y1) / 2, x0 + 14 * u, y0); ctx.closePath();
        ctx.save(); ctx.globalAlpha = 0.9; ctx.fillStyle = p.acc; ctx.fill(); ctx.restore();
      });
    } });
}
// Timeline — dark teal field, era line with a lit marker above the footer.
function psTimeline(ctx, g, T, p) {
  const { W, H, u, ty, box } = g; psBg(ctx, W, H, p.bg2, p.bg, 'd'); psPaintGrain(ctx, W, H, true);
  const fTop = psFooter(ctx, g, T, { font: PF.mukta, size: ty.brand, color: p.ink, mute: p.mute, mark: p.acc });
  const ty0 = fTop - 64 * u; psRule(ctx, box.l, ty0 - 1.5 * u, box.w, 3 * u, p.ink, 0.35);
  const n = g.ratio === 'wide' ? 9 : 7, hi = Math.round(n * 0.62);
  for (let i = 0; i < n; i++) {
    const x = box.l + (box.w * i) / (n - 1);
    psRule(ctx, x - u, ty0 - 12 * u, 2 * u, 24 * u, p.ink, 0.35);
    if (i === hi) { ctx.save(); ctx.shadowColor = p.acc; ctx.shadowBlur = 24 * u; ctx.beginPath(); ctx.arc(x, ty0, 14 * u, 0, Math.PI * 2); ctx.fillStyle = p.acc; ctx.fill(); ctx.restore(); ctx.beginPath(); ctx.arc(x, ty0, 24 * u, 0, Math.PI * 2); ctx.strokeStyle = p.acc; ctx.lineWidth = 2 * u; ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(x, ty0, 6 * u, 0, Math.PI * 2); ctx.fillStyle = p.ink; ctx.globalAlpha = 0.6; ctx.fill(); ctx.globalAlpha = 1; }
  }
  psStd(ctx, g, T, p, { box: psBox(box.l, box.t, box.r, ty0 - 60 * u), noFoot: true, botGap: 0, kick: 'bar', head: PF.hind, sup: PF.eczar(500), vbias: 0.42, wFrac: g.ratio === 'wide' ? 0.86 : 1 });
}
// Notebook — ruled page, red margin, binder holes, ink-blue writing.
function psNotebook(ctx, g, T, p) {
  const { W, H, u, box } = g; ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H); psPaintGrain(ctx, W, H, false);
  for (let y = 120 * u; y < H; y += 54 * u) psRule(ctx, 0, y, W, Math.max(1, 1.6 * u), p.line, 0.55);
  const mx = box.l - 34 * u; psRule(ctx, mx, 0, 3 * u, H, p.margin, 0.75);
  for (let y = H * 0.12; y < H; y += Math.min(220 * u, H / 4.2)) { ctx.beginPath(); ctx.arc(mx / 2, y, 13 * u, 0, Math.PI * 2); ctx.fillStyle = p.hole; ctx.fill(); }
  psStd(ctx, g, T, p, { kick: 'plain', kickFont: PF.kurale, kickColor: p.margin, ks: 1.1, head: PF.kurale, sup: PF.hind, lh: 1.22, hs: 0.95, footFont: PF.kurale, footRule: p.line, supRule: p.margin, vbias: 0.4 });
}
// Blueprint — survey grid, dimension line kicker, compass ring.
function psBlueprint(ctx, g, T, p) {
  const { W, H, u, ty, box } = g; psBg(ctx, W, H, p.bg2, p.bg, 'r');
  for (let x = 0; x < W; x += 27 * u) psRule(ctx, x, 0, Math.max(1, u), H, '#fff', x % (135 * u) < 1 ? 0.16 : 0.06);
  for (let y = 0; y < H; y += 27 * u) psRule(ctx, 0, y, W, Math.max(1, u), '#fff', y % (135 * u) < 1 ? 0.16 : 0.06);
  const cr = Math.min(W, H) * 0.22, ccx = W - cr * 0.55, ccy = H - cr * 1.25; ctx.save(); ctx.strokeStyle = '#fff'; ctx.globalAlpha = 0.22; ctx.lineWidth = 2 * u;
  [1, 0.7].forEach(k => { ctx.beginPath(); ctx.arc(ccx, ccy, cr * k, 0, Math.PI * 2); ctx.stroke(); });
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, l = i % 6 ? 10 : 24; ctx.beginPath(); ctx.moveTo(ccx + Math.cos(a) * cr, ccy + Math.sin(a) * cr); ctx.lineTo(ccx + Math.cos(a) * (cr - l * u), ccy + Math.sin(a) * (cr - l * u)); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(ccx - cr * 1.15, ccy); ctx.lineTo(ccx + cr * 1.15, ccy); ctx.moveTo(ccx, ccy - cr * 1.15); ctx.lineTo(ccx, ccy + cr * 1.15); ctx.stroke(); ctx.restore();
  const ky = box.t + ty.kick * 0.6, ks = ty.kick * 0.9; psSetFont(ctx, PF.rajdhani, ks); psTrack(ctx, T.kicker, 0.14, ks); const kw = Math.min(box.w * 0.7, ctx.measureText(T.kicker).width) + 40 * u; psTrack(ctx, '', 0, 0);
  ctx.save(); ctx.strokeStyle = p.ink; ctx.fillStyle = p.ink; ctx.lineWidth = 2 * u; ctx.globalAlpha = 0.8;
  [[box.l, box.l + box.w / 2 - kw / 2], [box.l + box.w / 2 + kw / 2, box.r]].forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(a, ky); ctx.lineTo(b, ky); ctx.stroke(); });
  [[box.l, 1], [box.r, -1]].forEach(([x, s]) => { ctx.beginPath(); ctx.moveTo(x, ky); ctx.lineTo(x + s * 16 * u, ky - 8 * u); ctx.lineTo(x + s * 16 * u, ky + 8 * u); ctx.closePath(); ctx.fill(); psRule(ctx, x - u, ky - 18 * u, 2 * u, 36 * u, p.ink); });
  ctx.restore();
  psLine(ctx, T.kicker, { font: PF.rajdhani, size: ks, x: box.l + box.w / 2, cy: ky, align: 'center', color: p.ink, track: 0.14, maxW: kw - 40 * u });
  psStd(ctx, g, T, p, { box: psBox(box.l, ky + ks * 1.6, box.r, box.b), kick: 'none', head: PF.rajdhani, sup: PF.hind, lh: 1.1, hs: 1.04, footRule: 'rgba(255,255,255,.3)', footFont: PF.rajdhani, supColor: p.mute, supRule: p.acc, vbias: 0.42, wFrac: g.ratio === 'wide' ? 0.8 : 1 });
}
// Claim & proof — two stacked panels: the statement, then its source / where to watch.
function psClaim(ctx, g, T, p) {
  const { W, H, u, ty, box } = g; ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H); psPaintGrain(ctx, W, H, false);
  const fTop = psFooter(ctx, g, T, { font: PF.mukta, size: ty.brand, color: p.ink, mute: p.mute, mark: p.acc });
  const A = psBox(box.l - 20 * u, box.t, box.r + 20 * u, fTop - 36 * u), pad = 44 * u, ls = ty.kick * 0.8;
  const bText = T.line || (T.kind === 'video' ? psL('पूरा वीडियो YouTube पर', 'Full video on YouTube') : T.brand);
  const sf = psFit(ctx, bText, { font: PF.hind, maxW: A.w - 2 * pad, maxH: A.h * 0.24, max: ty.supMax, min: ty.supMin, lh: 1.36, maxLines: 3 });
  const bH = pad * 2 + ls * 1.9 + 16 * u + sf.h, split = A.b - bH;
  const label = (txt, x, y, bg, ink) => { psSetFont(ctx, PF.mukta, ls); psTrack(ctx, txt, 0.12, ls); const w = ctx.measureText(txt).width + ls * 1.6; psTrack(ctx, '', 0, 0); psRR(ctx, x, y, w, ls * 1.9, ls * 0.95); ctx.fillStyle = bg; ctx.fill(); psLine(ctx, txt, { font: PF.mukta, size: ls, x: x + w / 2, cy: y + ls * 0.95, align: 'center', color: ink, track: 0.12 }); };
  psRR(ctx, A.l, A.t, A.w, split - A.t - 18 * u, 30 * u); ctx.fillStyle = p.panel; ctx.fill();
  psRR(ctx, A.l, split, A.w, A.b - split, 30 * u); ctx.fillStyle = p.panel2; ctx.fill();
  label(T.kicker, A.l + pad, A.t + pad, p.acc, p.panel);
  const top = A.t + pad + ls * 1.9 + 30 * u, hf = psFit(ctx, T.title, { font: PF.mukta, maxW: A.w - 2 * pad, maxH: split - 18 * u - pad - top, max: ty.headMax * 0.95, min: ty.headMin, lh: 1.16, maxLines: ty.headLines });
  psDrawBlock(ctx, hf, A.l + pad, top + Math.max(0, (split - 18 * u - pad - top - hf.h) * 0.45), 'left', p.panelInk, PF.mukta);
  label(psKindWord(T, ['स्रोत', 'वक्ता', 'देखें'], ['SOURCE', 'BY', 'WATCH']), A.l + pad, split + pad, p.ink, p.panel2);
  psDrawBlock(ctx, sf, A.l + pad, split + pad + ls * 1.9 + 16 * u, 'left', p.ink, PF.hind);
}
// Breaking — TV lower third: red label, white text bars, live dot.
function psBreaking(ctx, g, T, p) {
  const { W, H, u, ty, box } = g; psBg(ctx, W, H, p.bg2, p.bg, 'd');
  ctx.save(); ctx.globalAlpha = 0.05; ctx.strokeStyle = '#fff'; ctx.lineWidth = 18 * u; for (let x = -H; x < W; x += 70 * u) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.stroke(); } ctx.restore();
  psPaintGrain(ctx, W, H, true);
  const dcy = box.t + ty.kick * 0.6; ctx.beginPath(); ctx.arc(box.l + 10 * u, dcy, 10 * u, 0, Math.PI * 2); ctx.fillStyle = p.acc; ctx.fill();
  const [yy, mm, dd] = String(T.date).split('-'); psLine(ctx, `${dd}.${mm}.${yy}`, { font: PF.mukta, size: ty.kick * 0.85, x: box.l + 34 * u, cy: dcy, color: 'rgba(255,255,255,.8)', track: 0.1 });
  const ks = ty.kick * 0.95;
  psStd(ctx, g, T, p, { kick: 'none', head: PF.mukta, sup: PF.hind, headColor: p.ink, supColor: '#fff', supRule: p.acc, lh: 1.24, hs: 0.86, valign: 'bottom', gap: 56, footColor: '#fff', footMute: 'rgba(255,255,255,.7)', footRule: 'rgba(255,255,255,.25)', footMark: p.acc, wFrac: g.ratio === 'wide' ? 0.86 : 0.94,
    beforeHead: (st, area, hx) => {
      const ws = psLinesW(ctx, st.head, PF.mukta);
      st.head.lines.forEach((_, i) => { const y = st.headY + i * st.head.lineH; psRule(ctx, hx - 20 * u, y + st.head.lineH * 0.04, ws[i] + 40 * u, st.head.lineH * 0.94, p.bar); });
      psSetFont(ctx, PF.mukta, ks); psTrack(ctx, T.kicker, 0.12, ks); const kw = Math.min(area.w, ctx.measureText(T.kicker).width + ks * 1.4); psTrack(ctx, '', 0, 0);
      const ky = st.headY - ks * 2.1; psRule(ctx, hx - 20 * u, ky, kw + 40 * u, ks * 2, p.acc);
      psLine(ctx, T.kicker, { font: PF.mukta, size: ks, x: hx + kw / 2, cy: ky + ks, align: 'center', color: '#fff', track: 0.12, maxW: kw });
    } });
}
// Torn paper — paper scrap with ragged edges and tape on a dark field.
function psTorn(ctx, g, T, p) {
  const { W, H, u, box } = g; psBg(ctx, W, H, p.bg2, p.bg, 'd'); psPaintGrain(ctx, W, H, true);
  const P = psBox(box.l - 44 * u, box.t - 14 * u, box.r + 44 * u, box.b + 14 * u), r = psRng(21);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 34 * u; ctx.shadowOffsetY = 14 * u; ctx.beginPath(); ctx.moveTo(P.l, P.t);
  for (let x = P.l; x <= P.r; x += 20 * u) ctx.lineTo(x, P.t + (r() - 0.5) * 16 * u);
  ctx.lineTo(P.r, P.b); for (let x = P.r; x >= P.l; x -= 20 * u) ctx.lineTo(x, P.b + (r() - 0.5) * 16 * u);
  ctx.closePath(); ctx.fillStyle = p.paper; ctx.fill(); ctx.restore();
  [[P.l + 60 * u, P.t, -0.5], [P.r - 60 * u, P.t, 0.5]].forEach(([x, y, a]) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = 0.72; ctx.fillStyle = p.tape; ctx.fillRect(-70 * u, -22 * u, 140 * u, 44 * u); ctx.restore(); });
  const B = psBox(P.l + 60 * u, P.t + 70 * u, P.r - 60 * u, P.b - 44 * u);
  psStd(ctx, g, T, p, { box: B, kick: 'bar', head: PF.khand, sup: PF.eczar(500), lh: 1.1, hs: 1.05, footRule: 'rgba(0,0,0,.14)', footMark: p.acc, vbias: 0.42 });
}
// Saffron rays — sunrise burst, brush headline in white.
function psRays(ctx, g, T, p) {
  const { W, H, u } = g, cx = W / 2, cy = H * 1.04, R = Math.hypot(W, H) * 1.1;
  ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = p.bg2;
  for (let i = 0; i < 40; i += 2) { const a0 = Math.PI + (i / 40) * Math.PI, a1 = Math.PI + ((i + 1) / 40) * Math.PI; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a0, a1); ctx.closePath(); ctx.fill(); }
  const sr = Math.min(W, H) * 0.24; ctx.save(); ctx.shadowColor = p.sun; ctx.shadowBlur = 80 * u; ctx.beginPath(); ctx.arc(cx, cy, sr, 0, Math.PI * 2); ctx.fillStyle = p.sun; ctx.fill(); ctx.restore();
  const vg = ctx.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(40,8,0,.42)'); vg.addColorStop(0.6, 'rgba(40,8,0,.12)'); vg.addColorStop(1, 'rgba(40,8,0,0)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  psPaintGrain(ctx, W, H, true);
  psStd(ctx, g, T, p, { align: 'center', kick: 'lines', kickFont: PF.kurale, kickColor: p.ink, head: PF.yatra, sup: PF.kurale, lh: 1.24, hs: 0.92, emboss: [{ dy: 4, c: 'rgba(60,10,0,.45)' }], footFont: PF.rozha, footFont2: PF.kurale, footMark: g.ratio === 'story' ? p.ink : p.sunInk, footColor: g.ratio === 'story' ? p.ink : p.sunInk, footMute: g.ratio === 'story' ? p.mute : p.sunInk, supRule: p.ink, gap: 70, vbias: 0.36 });
}
// Royal seal — wax seal with your channel's first letter, centred text under it.
function psSeal(ctx, g, T, p) {
  const { W, H, u, box } = g, wide = g.ratio === 'wide'; psBg(ctx, W, H, p.bg, p.bg2, 'r'); psPaintGrain(ctx, W, H, false);
  const R = Math.min(W, H) * (wide ? 0.17 : 0.12), sx = wide ? box.l + R + 10 * u : W / 2, sy = wide ? H / 2 - 20 * u : box.t + R + 6 * u, r = psRng(8);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 24 * u; ctx.shadowOffsetY = 8 * u; ctx.beginPath();
  for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI * 2, rr = R * (1 + (i % 2 ? 0.05 : -0.02) + (r() - 0.5) * 0.04); ctx[i ? 'lineTo' : 'moveTo'](sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); }
  const wg = ctx.createRadialGradient(sx - R * 0.3, sy - R * 0.3, 0, sx, sy, R * 1.1); wg.addColorStop(0, p.wax2); wg.addColorStop(1, p.wax); ctx.fillStyle = wg; ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.arc(sx, sy, R * 0.74, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3 * u; ctx.stroke();
  ctx.beginPath(); ctx.arc(sx, sy, R * 0.66, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 2 * u; ctx.stroke();
  const ch = psGraphemes(String(T.brand || 'S').trim())[0] || 'S'; psLine(ctx, ch, { font: PF.rozha, size: R * 0.86, x: sx, cy: sy, align: 'center', color: 'rgba(255,240,225,.92)' });
  const B = wide ? psBox(sx + R + 80 * u, box.t, box.r, box.b) : psBox(box.l, sy + R + 50 * u, box.r, box.b);
  psStd(ctx, g, T, p, { box: B, align: wide ? 'left' : 'center', kick: wide ? 'bar' : 'lines', kickFont: PF.kurale, head: PF.rozha, sup: PF.kurale, footFont: PF.rozha, footFont2: PF.kurale, footMark: p.acc, hs: wide ? 0.9 : 0.86, gap: 66, vbias: 0.44 });
}

const PS_TPL = {
  heritage: { name: 'Heritage', draw: psHeritage, pals: [
    { bg: '#f3e8cf', bg2: '#ddc89c', ink: '#2a1b0e', mute: 'rgba(42,27,14,.78)', acc: '#9c2a1b' },
    { bg: '#f0e9d8', bg2: '#d8caa9', ink: '#1d2822', mute: 'rgba(29,40,34,.78)', acc: '#7b4a12' },
    { bg: '#f4e4c4', bg2: '#dfc088', ink: '#36180c', mute: 'rgba(54,24,12,.78)', acc: '#2d5c4f' }] },
  quote: { name: 'Bold Quote', draw: psQuote, pals: [
    { bg: '#b0361c', bg2: '#74200f', ink: '#fff7ec', mute: 'rgba(255,247,236,.74)', acc: '#ffd28e' },
    { bg: '#22305c', bg2: '#121a36', ink: '#f6f2e9', mute: 'rgba(246,242,233,.74)', acc: '#f3b94b' },
    { bg: '#1b4339', bg2: '#0d2722', ink: '#f4f0e5', mute: 'rgba(244,240,229,.74)', acc: '#ebc66c' }] },
  evidence: { name: 'Evidence', draw: psEvidence, pals: [
    { bg: '#f7f5f0', ink: '#141414', mute: 'rgba(20,20,20,.66)', acc: '#b3261e' },
    { bg: '#eff1ed', ink: '#14201b', mute: 'rgba(20,32,27,.66)', acc: '#1f6f5c' },
    { bg: '#f5f1e9', ink: '#1a1814', mute: 'rgba(26,24,20,.66)', acc: '#9a5b13' }] },
  stone: { name: 'Inscription', draw: psStone, pals: [
    { bg: '#1b1a19', bg2: '#3a3733', ink: '#e9e1d2', mute: 'rgba(233,225,210,.74)', acc: '#c9a25a' },
    { bg: '#21150f', bg2: '#4a3024', ink: '#f1dfc9', mute: 'rgba(241,223,201,.74)', acc: '#d98c4a' },
    { bg: '#141a1c', bg2: '#2f3b3f', ink: '#e1ebec', mute: 'rgba(225,235,236,.74)', acc: '#9fc3b8' }] },
  palm: { name: 'Palm Leaf', draw: psPalm, pals: [
    { bg: '#2a170b', bg2: '#4b2c16', leaf: '#e2c58a', leaf2: '#efd9a6', fibre: '#7a5524', ink: '#3a1f0a', mute: 'rgba(58,31,10,.8)', acc: '#8e2a12' },
    { bg: '#1c1f16', bg2: '#373b25', leaf: '#d9c88f', leaf2: '#ebdfae', fibre: '#6a5a24', ink: '#2b2410', mute: 'rgba(43,36,16,.8)', acc: '#5d3a0f' }] },
  plaque: { name: 'Plaque', draw: psPlaque, pals: [
    { wall: '#17191c', wall2: '#2a2e33', wallInk: '#f2efe8', wallMute: 'rgba(242,239,232,.66)', bg: '#d8b25e', bg2: '#f3dc9a', ink: '#3b2708', mute: 'rgba(59,39,8,.82)', acc: '#3b2708' },
    { wall: '#2b1712', wall2: '#4a2a20', wallInk: '#f7ece2', wallMute: 'rgba(247,236,226,.66)', bg: '#c9a04f', bg2: '#ecd394', ink: '#2e1d05', mute: 'rgba(46,29,5,.82)', acc: '#2e1d05' },
    { wall: '#102226', wall2: '#1f3b41', wallInk: '#e7f1f2', wallMute: 'rgba(231,241,242,.66)', bg: '#c7cdd1', bg2: '#eef1f3', ink: '#1d2a30', mute: 'rgba(29,42,48,.82)', acc: '#1d2a30' }] },
  news: { name: 'Newspaper', draw: psNews, pals: [
    { bg: '#f4f0e6', ink: '#141210', mute: 'rgba(20,18,16,.7)', acc: '#a3221a' },
    { bg: '#efe6d2', ink: '#20170e', mute: 'rgba(32,23,14,.7)', acc: '#1f4e79' }] },
  archive: { name: 'Archive File', draw: psArchive, pals: [
    { desk: '#2a2621', desk2: '#45403a', folder: '#c99c5a', tabInk: '#2b1a07', paper: '#fbf8f0', ink: '#1a1712', mute: 'rgba(26,23,18,.72)', acc: '#b3261e', stamp: '#b3261e' },
    { desk: '#1d242b', desk2: '#34404b', folder: '#d8b87a', tabInk: '#2b1a07', paper: '#f7f5ee', ink: '#111827', mute: 'rgba(17,24,39,.72)', acc: '#1f6f5c', stamp: '#1f4e79' }] },
  split: { name: 'Split', draw: psSplit, pals: [
    { bg: '#fbf7ef', ink: '#1a1410', mute: 'rgba(26,20,16,.72)', acc: '#d9480f', rule: 'rgba(0,0,0,.14)' },
    { bg: '#f3f5f7', ink: '#0f1a2a', mute: 'rgba(15,26,42,.72)', acc: '#1d4ed8', rule: 'rgba(0,0,0,.14)' },
    { bg: '#101010', ink: '#f5f2ea', mute: 'rgba(245,242,234,.72)', acc: '#f2b33d', rule: 'rgba(255,255,255,.2)' }] },
  spotlight: { name: 'Spotlight', draw: psSpotlight, pals: [
    { bg: '#07080c', bg2: '#1b1f2b', ink: '#f7f3ea', mute: 'rgba(247,243,234,.72)', acc: '#ffb547' },
    { bg: '#0b0606', bg2: '#2b1212', ink: '#fbefe6', mute: 'rgba(251,239,230,.72)', acc: '#ff5a3c' },
    { bg: '#05110f', bg2: '#123029', ink: '#eefaf6', mute: 'rgba(238,250,246,.72)', acc: '#4fd1a5' }] },
  royal: { name: 'Royal Gold', draw: psRoyal, pals: [
    { bg: '#3a0a0f', bg2: '#6b1420', ink: '#f8e7b0', mute: 'rgba(248,231,176,.82)', acc: '#e9c870' },
    { bg: '#0b1a33', bg2: '#183463', ink: '#f8e7b0', mute: 'rgba(248,231,176,.82)', acc: '#e9c870' },
    { bg: '#0d2418', bg2: '#1c4a31', ink: '#f8e7b0', mute: 'rgba(248,231,176,.82)', acc: '#e9c870' }] },
  mandala: { name: 'Mandala', draw: psMandala, pals: [
    { bg: '#1d0b26', bg2: '#3d1650', ink: '#fbeede', mute: 'rgba(251,238,222,.78)', acc: '#f0a94b', veil: 'rgba(29,11,38,.86)' },
    { bg: '#3b1205', bg2: '#7a2a0c', ink: '#fff2e0', mute: 'rgba(255,242,224,.8)', acc: '#ffd27a', veil: 'rgba(59,18,5,.86)' },
    { bg: '#062126', bg2: '#0e4650', ink: '#e9fbfb', mute: 'rgba(233,251,251,.78)', acc: '#7fe0d0', veil: 'rgba(6,33,38,.86)' }] },
  arch: { name: 'Temple Arch', draw: psArch, pals: [
    { bg: '#5c1410', bg2: '#8e2318', paper: '#fbf1dc', ink: '#2e170b', mute: 'rgba(46,23,11,.8)', acc: '#9c2a1b', gold: '#e3b04b', outInk: '#fdf1df', outMute: 'rgba(253,241,223,.72)' },
    { bg: '#0f3a38', bg2: '#17605a', paper: '#f7f1e2', ink: '#13221f', mute: 'rgba(19,34,31,.8)', acc: '#17605a', gold: '#e3b04b', outInk: '#f1faf6', outMute: 'rgba(241,250,246,.72)' }] },
  swiss: { name: 'Swiss', draw: psSwiss, pals: [
    { bg: '#ffffff', ink: '#0c0c0c', mute: 'rgba(12,12,12,.68)', acc: '#e3261b' },
    { bg: '#f2efe8', ink: '#111111', mute: 'rgba(17,17,17,.68)', acc: '#1f45c4' },
    { bg: '#111111', ink: '#f6f4ee', mute: 'rgba(246,244,238,.7)', acc: '#ffcf3d' }] },
  neon: { name: 'Neon', draw: psNeon, pals: [
    { bg: '#06061a', bg2: '#1b0a38', ink: '#ffffff', mute: 'rgba(255,255,255,.75)', acc: '#ff3ea5', acc2: '#3ee6ff' },
    { bg: '#030d12', bg2: '#082a33', ink: '#ffffff', mute: 'rgba(255,255,255,.75)', acc: '#3effa8', acc2: '#ffd23e' }] },
  glass: { name: 'Glass', draw: psGlass, pals: [
    { bg: '#0d1020', c1: 'rgba(255,90,60,.9)', c2: 'rgba(120,80,255,.85)', c3: 'rgba(0,190,170,.8)', glass: 'rgba(255,255,255,.12)', glassLine: 'rgba(255,255,255,.35)', ink: '#ffffff', mute: 'rgba(255,255,255,.78)', acc: '#ffffff', pillInk: '#111', rule: 'rgba(255,255,255,.25)', dark: true },
    { bg: '#f4efe7', c1: 'rgba(255,170,90,.85)', c2: 'rgba(255,120,150,.7)', c3: 'rgba(110,180,255,.75)', glass: 'rgba(255,255,255,.55)', glassLine: 'rgba(255,255,255,.9)', ink: '#141414', mute: 'rgba(20,20,20,.72)', acc: '#141414', pillInk: '#fff', rule: 'rgba(0,0,0,.14)', dark: false }] },
  brush: { name: 'Brush', draw: psBrush, pals: [
    { bg: '#fbf6ec', ink: '#1a120b', mute: 'rgba(26,18,11,.74)', acc: '#f7a12b', acc2: '#b3261e' },
    { bg: '#f3f1ea', ink: '#0f1720', mute: 'rgba(15,23,32,.74)', acc: '#ffd34d', acc2: '#1d4ed8' }] },
  timeline: { name: 'Timeline', draw: psTimeline, pals: [
    { bg: '#06242a', bg2: '#0f4049', ink: '#eefaf8', mute: 'rgba(238,250,248,.72)', acc: '#f6b23e' },
    { bg: '#170d26', bg2: '#2e1a4a', ink: '#f6effe', mute: 'rgba(246,239,254,.72)', acc: '#ff7a59' }] },
  notebook: { name: 'Notebook', draw: psNotebook, pals: [
    { bg: '#fdfcf7', ink: '#1b3a8a', mute: 'rgba(27,58,138,.8)', acc: '#1b3a8a', line: '#b9d3ee', margin: '#e0464b', hole: '#e9e5da' },
    { bg: '#fbf7ea', ink: '#2a2a2a', mute: 'rgba(42,42,42,.78)', acc: '#2a2a2a', line: '#d9d2bd', margin: '#c2410c', hole: '#e4dcc6' }] },
  blueprint: { name: 'Blueprint', draw: psBlueprint, pals: [
    { bg: '#0b3f7a', bg2: '#1660b0', ink: '#ffffff', mute: 'rgba(255,255,255,.8)', acc: '#ffd24a' },
    { bg: '#0f2f2c', bg2: '#1b5a52', ink: '#ffffff', mute: 'rgba(255,255,255,.8)', acc: '#7ef0c8' }] },
  claim: { name: 'Claim & Proof', draw: psClaim, pals: [
    { bg: '#efebe3', panel: '#151515', panelInk: '#f7f3ea', panel2: '#ffffff', ink: '#151515', mute: 'rgba(21,21,21,.7)', acc: '#e0a526' },
    { bg: '#e7ecf1', panel: '#0f2747', panelInk: '#f2f6fb', panel2: '#ffffff', ink: '#0f2747', mute: 'rgba(15,39,71,.7)', acc: '#ff6b3d' }] },
  breaking: { name: 'Breaking', draw: psBreaking, pals: [
    { bg: '#0a0a0c', bg2: '#2a0d10', ink: '#111111', mute: 'rgba(255,255,255,.7)', acc: '#e11d2a', bar: '#ffffff' },
    { bg: '#050d1a', bg2: '#0f2547', ink: '#0b1a33', mute: 'rgba(255,255,255,.7)', acc: '#f59e0b', bar: '#ffffff' }] },
  torn: { name: 'Torn Paper', draw: psTorn, pals: [
    { bg: '#121212', bg2: '#2d2a26', paper: '#f7f2e7', tape: '#e8d9a8', ink: '#151310', mute: 'rgba(21,19,16,.72)', acc: '#c2410c' },
    { bg: '#0b1d2e', bg2: '#1d3d5c', paper: '#fbfaf6', tape: '#cfe3f3', ink: '#0d1b2a', mute: 'rgba(13,27,42,.72)', acc: '#b91c1c' }] },
  rays: { name: 'Saffron Rays', draw: psRays, pals: [
    { bg: '#e06514', bg2: '#ec7a22', sun: '#ffd27a', sunInk: '#5a1d02', ink: '#fffaf0', mute: 'rgba(255,250,240,.88)', acc: '#fffaf0' },
    { bg: '#9c1f12', bg2: '#b32a18', sun: '#ffb24a', sunInk: '#4a0f06', ink: '#fff5e8', mute: 'rgba(255,245,232,.88)', acc: '#fff5e8' }] },
  seal: { name: 'Royal Seal', draw: psSeal, pals: [
    { bg: '#f7efdc', bg2: '#e4d3ac', wax: '#7d0f12', wax2: '#c22a24', ink: '#2a160b', mute: 'rgba(42,22,11,.78)', acc: '#8e1b14' },
    { bg: '#eef0ea', bg2: '#d3d9cd', wax: '#13304f', wax2: '#2d5d8a', ink: '#14202c', mute: 'rgba(20,32,44,.78)', acc: '#13304f' }] }
};
const PS_TPL_IDS = Object.keys(PS_TPL);
if (!PS_TPL[PS.tpl]) PS.tpl = 'heritage';
function psDraw(canvas, opt, T, scale = 1) {
  const S = PS_SIZES[opt.ratio] || PS_SIZES.square, W = S.W, H = S.H, ratio = PS_SIZES[opt.ratio] ? opt.ratio : 'square';
  canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d'); ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const tpl = PS_TPL[opt.tpl] || PS_TPL.heritage, n = tpl.pals.length, pal = tpl.pals[((opt.variant % n) + n) % n];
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
    if (PS.kind === 'quote' && !line) line = ch.name; // blank speaker = your channel, as the field says
    if (PS.kind === 'quote' && line && !/^[—–-]/.test(line)) line = '— ' + line;
  }
  if (PS.kind === 'quote' && PS.tpl !== 'quote' && !/^[“"]/.test(title)) title = `“${title}”`;
  return { kind: PS.kind, kicker: K[PS.kind], title, line, brand: ch.name, handle: ch.handle, date, url: PS.kind === 'video' && v?.id ? getRepurposeVideoUrl(v) : '', v, tag: K[PS.kind], sub: ch.name };
}
// Captions & posting live in Shorts & Social (single place); the poster only reuses that caption.
function psShareText(d) {
  const rep = state.repurposeResult?.broadcastPost;
  if (PS.kind === 'video' && rep && d.url) return ensureClickablePostUrl(rep, d.url, { requireUrl: true });
  if (d.url) return `${d.title}\n${d.url}`;
  // a fact / quote that came from one of your videos carries that video's link, so the post promotes it
  const sv = PS.srcVid ? psFindVideo(PS.srcVid) : null, link = sv ? getRepurposeVideoUrl(sv) : '';
  return `${d.tag}\n\n${d.title}${d.line && d.line !== '— ' + d.sub ? '\n' + d.line : ''}\n— ${d.sub}${link ? `\n\n▶ ${psL('पूरा वीडियो', 'Full video')}: ${link}` : ''}`;
}
const psOpt = (tpl) => ({ tpl: tpl || PS.tpl, ratio: PS.ratio, variant: (psHash(psToday()) % 3) + PS.variant });


// ---------- AI: facts and quotes written from your own videos ----------
// Source = the selected video (title, description, transcript if saved) + its Evidence Vault entries
// + a few other Vault entries and recent titles. Results stay in the app; nothing is posted.
const psFindVideo = (id) => { const lists = typeof allVideoLists === 'function' ? allVideoLists() : [state.videos || []]; for (const l of lists) { const v = (l || []).find(x => x && x.id === id); if (v) return v; } return null; };
const psIdeasAll = () => (state.posterIdeas && typeof state.posterIdeas === 'object' && !Array.isArray(state.posterIdeas)) ? state.posterIdeas : (state.posterIdeas = {});
const psIdeaKey = (v) => (v && v.id) || '_';
const psIdeas = (kind, v = getSelectedVideo()) => psIdeasAll()[psIdeaKey(v)]?.[kind]?.items || [];
const psVault = () => (typeof rsList === 'function' ? rsList() : (Array.isArray(state.evidence) ? state.evidence : []));
let psAiBusy = '';
const psAiTried = new Set();
const psSecs = (d) => String(d || '').split(':').reduce((a, n) => a * 60 + (parseInt(n, 10) || 0), 0);
const psNewestLong = () => (state.videos || []).filter(v => v && /^[\w-]{11}$/.test(v.id || '') && v.type !== 'Short' && psSecs(v.duration) >= 300).sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0))[0] || null;
function psMaterial(v) {
  const vault = psVault(), mine = v ? vault.filter(e => e.videoId === v.id).slice(0, 14) : [];
  const seen = new Set(mine), extra = [];
  if (v && typeof rsMatch === 'function') rsMatch(`${v.title || ''} ${(v.tags || []).join(' ')}`, 8, 1).forEach(e => { if (!seen.has(e)) { seen.add(e); extra.push(e); } });
  vault.slice(-40).reverse().forEach(e => { if (extra.length < 10 && !seen.has(e)) { seen.add(e); extra.push(e); } });
  const ev = [...mine, ...extra].map((e, i) => `E${i + 1}. [video:${e.videoId || '-'}] ${e.title} — ${e.source}${e.ref ? ', ' + e.ref : ''}`).join('\n');
  const others = (state.videos || []).filter(x => x && (!v || x.id !== v.id)).slice(0, 12).map(x => `- [${x.id}] ${x.title}`).join('\n');
  const tr = v ? String(v.transcript || '').replace(/\s+/g, ' ').slice(0, 3500) : '';
  return [
    v ? `SELECTED VIDEO [${v.id}]: ${v.title || ''}` : 'SELECTED VIDEO: none',
    v?.description ? `DESCRIPTION: ${String(v.description).slice(0, 900)}` : '',
    tr ? `TRANSCRIPT (part): ${tr}` : '',
    ev ? `EVIDENCE FROM THE CHANNEL'S OWN VIDEOS:\n${ev}` : '',
    others ? `OTHER RECENT VIDEOS:\n${others}` : ''
  ].filter(Boolean).join('\n\n');
}
function psCleanIdeas(arr, v, kind) {
  const ids = new Set((state.videos || []).map(x => x.id)), out = [], seen = new Set();
  (Array.isArray(arr) ? arr : []).forEach(it => {
    const text = psClean(String(it?.text || '')).replace(/^[“"']+|[”"']+$/g, '').trim().slice(0, 240);
    if (!text || text.length < 8 || seen.has(text)) return; seen.add(text);
    const from = it?.from === 'new' ? 'new' : 'video';
    let vid = String(it?.videoId || '').trim(); if (!ids.has(vid)) vid = from === 'video' && v ? v.id : '';
    out.push({ text, source: kind === 'fact' ? psClean(String(it?.source || '')).slice(0, 120) : '', from, videoId: vid });
  });
  return out.slice(0, 10);
}
async function psGenIdeas(kind, { v = getSelectedVideo(), quiet = false } = {}) {
  if (psAiBusy) return false;
  if (typeof runMasterAI !== 'function') return false;
  psAiBusy = kind; if (!quiet) psRefresh();
  const ch = psChannel().name, mat = psMaterial(v);
  const sys = kind === 'fact'
    ? `You write short fact cards in Hindi (Devanagari) for "${ch}", a Hindi YouTube channel on ancient Indian history, archaeology and inscriptions. Facts marked "video" must come ONLY from the material given (video, description, transcript or evidence list) — never invent a source, inscription, date, number or quote. Write each one so a viewer wants to watch the full video: a clear hook, plain words, no hashtags, no emoji, no clickbait lies. Facts marked "new" must be well-established and checkable, with a real primary source (inscription, text with chapter, excavation report); if unsure, give fewer. Return JSON only: {"items":[{"text":"","source":"","from":"video|new","videoId":""}]}`
    : `You write short, quotable lines in Hindi (Devanagari) in the voice of the host of "${ch}", a Hindi YouTube channel on ancient Indian history, archaeology and evidence. Never put words in the mouth of a real person: the speaker is always the channel. Lines marked "video" sum up one argument from the material given, so a reader wants to watch that video. Lines marked "new" are general thoughts on history, evidence and research. No hashtags, no emoji. Return JSON only: {"items":[{"text":"","from":"video|new","videoId":""}]}`;
  const task = kind === 'fact'
    ? 'Write 6 facts from the material (from "video", each 10-24 words, source = the named source from the material, videoId = the video it came from), then up to 3 new related facts (from "new", with source).'
    : 'Write 6 quote lines from the material (from "video", each 6-16 words, videoId = the video it came from), then 3 general lines (from "new").';
  let items = [];
  try {
    const res = await runMasterAI({ taskType: 'reasoning', json: true, maxTokens: 1800, quiet: true, fresh: true, temperature: 0.8, systemPrompt: sys, userPrompt: `${mat}\n\nTASK: ${task}`, demoFallbackFn: () => '' });
    if (aiOk(res)) { try { items = psCleanIdeas(extractJsonFromAI(res.text)?.items, v, kind); } catch (e) {} }
  } catch (e) {}
  // no AI answer: facts still come straight from your Evidence Vault
  if (!items.length && kind === 'fact' && v) items = psVault().filter(e => e.videoId === v.id).slice(0, 8).map(e => ({ text: psClean(e.title).slice(0, 240), source: psClean(`${e.source}${e.ref ? ', ' + e.ref : ''}`).slice(0, 120), from: 'video', videoId: v.id }));
  psAiBusy = '';
  if (items.length) {
    const all = psIdeasAll(), key = psIdeaKey(v);
    all[key] = { ...(all[key] || {}), [kind]: { at: Date.now(), items } };
    const keys = Object.keys(all).sort((a, b) => Math.max(all[b].fact?.at || 0, all[b].quote?.at || 0) - Math.max(all[a].fact?.at || 0, all[a].quote?.at || 0));
    keys.slice(12).forEach(k => delete all[k]);
    try { saveState(); } catch (e) {}
  } else if (!quiet) showToast(psL('AI जवाब नहीं दे पाया — AI Pool में key देखें', 'AI did not answer — check keys in AI Pool'), 'error');
  if (!quiet) psRefresh();
  return items.length > 0;
}
// 24x7: every 12 h, ideas for your newest long video are ready before you open the studio
if (window.SSIRO_24x7 && !window.__psIdeasJob) {
  window.__psIdeasJob = true;
  SSIRO_24x7.register('poster_ideas', {
    label: { hi: 'Poster ideas (तथ्य + उद्धरण)', en: 'Poster ideas (facts + quotes)' },
    everyMin: 720, firstDelayMin: 30, ai: true,
    when: () => { const v = psNewestLong(); if (!v) return psL('कोई वीडियो नहीं', 'No video'); const e = psIdeasAll()[v.id]; return e?.fact?.items?.length && e?.quote?.items?.length ? psL('तैयार', 'Ready') : true; },
    run: async () => { const v = psNewestLong(); if (!v) return ''; const e = psIdeasAll()[v.id] || {}; if (!e.fact?.items?.length) await psGenIdeas('fact', { v, quiet: true }); if (!e.quote?.items?.length) await psGenIdeas('quote', { v, quiet: true }); return psL('तथ्य और उद्धरण तैयार', 'Facts and quotes ready'); }
  });
}

// ---------- UI ----------
const PS_ICON = {
  ai: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2zm7 11l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9L19 13zM5 15l.7 1.8 1.8.7-1.8.7L5 20l-.7-1.8L2.5 17.5l1.8-.7L5 15z"/></svg>',
  palette: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-2a2 2 0 0 0-1.4 3.4A1.6 1.6 0 0 1 12 22z"/><circle cx="7.5" cy="10.5" r="1.2" fill="currentColor"/><circle cx="12" cy="7.5" r="1.2" fill="currentColor"/><circle cx="16.5" cy="10.5" r="1.2" fill="currentColor"/></svg>',
  share: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
  dl: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
  font: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l5-14h2l5 14M6.5 14h7M17 20v-6a2.5 2.5 0 0 1 5 0v6"/></svg>',
  chev: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'
};
function psInjectCss() {
  if (document.getElementById('psStyle')) return;
  const st = document.createElement('style'); st.id = 'psStyle';
  st.textContent = `
    .ps-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
    @media(min-width:900px){.ps-grid{grid-template-columns:minmax(0,5fr) minmax(0,6fr)}}
    .ps-stage{display:flex;align-items:center;justify-content:center;border-radius:18px;padding:18px;min-height:240px;background:radial-gradient(circle at 30% 20%,#f4f2ec,#e4e1d8)}
    @media(min-width:900px){.ps-stage{position:sticky;top:12px}}
    .ps-stage canvas{display:block;width:auto;height:auto;max-width:100%;max-height:520px;border-radius:10px;box-shadow:0 18px 40px -18px rgba(20,16,10,.55),0 2px 6px rgba(20,16,10,.12)}
    .ps-seg{display:grid;gap:4px;padding:4px;border-radius:999px;background:#F1F0EC}
    .ps-seg button{padding:6px 10px;border-radius:999px;font-size:11px;font-weight:700;color:#57534e;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
    .ps-seg button.on{background:#fff;color:#1c1917;box-shadow:0 1px 2px rgba(0,0,0,.08)}
    .ps-seg small{display:block;font-size:9.5px;font-weight:600;opacity:.7;overflow:hidden;text-overflow:ellipsis}
    .ps-tpls{display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:8px;max-height:288px;overflow-y:auto;padding:2px 4px 2px 2px;overscroll-behavior:contain;scrollbar-width:thin}
    .ps-tpl{border:2px solid #E7E5DF;border-radius:12px;padding:4px;background:#fff;text-align:center;transition:border-color .15s,transform .15s;min-width:0}
    .ps-tpl:active{transform:scale(.97)}
    .ps-tpl.on{border-color:#DC2626}
    .ps-tpl canvas{display:block;width:100%;height:auto;border-radius:7px;background:#eee}
    .ps-tpl span{display:block;font-size:10px;font-weight:700;color:#1c1917;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .ps-in{width:100%;padding:9px 12px;border-radius:12px;border:1px solid #E7E5DF;font-size:13px;line-height:1.55;background:#fff}
    .ps-in:focus{outline:none;border-color:#1c1917}
    .ps-lbl{display:block;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#78716c;margin-bottom:4px}
    .ps-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px}
    .ps-row .ps-lbl{margin-bottom:0}
    .ps-fonts{border:1px solid #E7E5DF;border-radius:14px;background:#fff}
    .ps-fonts>summary{list-style:none;display:flex;align-items:center;gap:8px;padding:9px 12px;cursor:pointer;font-size:12px;font-weight:700;color:#1c1917;min-width:0}
    .ps-fonts>summary::-webkit-details-marker{display:none}
    .ps-fonts>summary .ps-cur{margin-left:auto;font-size:11px;font-weight:600;color:#78716c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
    .ps-fonts>summary .ps-chev{transition:transform .15s;color:#78716c;flex:none}
    .ps-fonts[open]>summary .ps-chev{transform:rotate(180deg)}
    .ps-fbody{padding:0 12px 12px}
    .ps-chips{display:flex;gap:6px;overflow-x:auto;padding:2px 0 6px;scrollbar-width:thin;overscroll-behavior-x:contain}
    .ps-chip{flex:none;width:74px;border:1.5px solid #E7E5DF;border-radius:12px;padding:6px 4px 5px;background:#fff;text-align:center;color:#1c1917}
    .ps-chip.on{border-color:#DC2626;background:#FEF2F2}
    .ps-chip b{display:block;font-size:18px;line-height:1.35;font-weight:700;white-space:nowrap;overflow:hidden}
    .ps-chip small{display:block;font-size:9.5px;font-weight:600;color:#78716c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:inherit}
    .ps-ai{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:28px;min-width:28px;padding:0 10px;border-radius:999px;background:#1c1917;color:#fff;font-size:11px;font-weight:700;flex:none}
    .ps-ai.busy svg{animation:psSpin 1s linear infinite}
    @keyframes psSpin{to{transform:rotate(360deg)}}
    .ps-ideas{display:flex;flex-direction:column;gap:6px;max-height:228px;overflow-y:auto;margin-top:6px;overscroll-behavior:contain;scrollbar-width:thin}
    .ps-idea{display:block;width:100%;text-align:left;border:1px solid #E7E5DF;border-radius:12px;padding:8px 10px;background:#FCFBF8;color:#1c1917}
    .ps-idea.on{border-color:#DC2626;background:#FEF2F2}
    .ps-idea .t{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:12.5px;line-height:1.5;font-weight:600}
    .ps-idea .m{display:block;margin-top:2px;font-size:10px;font-weight:600;color:#78716c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .ps-idea .m i{font-style:normal;color:#DC2626}
    .ps-skel{height:46px;border-radius:12px;background:linear-gradient(90deg,#F1F0EC,#FAF9F6,#F1F0EC);background-size:200% 100%;animation:psSk 1.2s linear infinite}
    @keyframes psSk{to{background-position:-200% 0}}
    .ps-acts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
    .ps-acts button{height:38px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700}
    /* Shorts & Social text outputs: larger, calmer reading size for Hindi posts */
    .rep-autogrow{font-size:13.5px !important;line-height:1.75 !important;background:#fff !important;color:#1c1917}
    .copy-field-btn:not([class*="w-7"]):not([class*="w-8"]){padding:3px 10px !important;font-size:11px;font-weight:700;border-radius:8px}
  `;
  document.head.appendChild(st);
}
function renderPosterStudioCard() { psInjectCss(); setTimeout(() => { psPaint(); psAutoIdeas(); }, 0); return `<div id="posterStudio" class="bento-card p-4 sm:p-5 space-y-3">${psInner()}</div>`; }
function psFontChips(side) {
  const cur = side === 'hi' ? PS.fontHi : PS.fontEn, sample = side === 'hi' ? 'इतिहास' : 'History';
  const chip = (id, label, fam) => `<button type="button" data-ps="font" data-side="${side}" data-v="${escapeHtml(id)}" class="ps-chip ${cur === id ? 'on' : ''}" title="${escapeHtml(label)}"><b style="${fam ? `font-family:'${fam}',sans-serif` : ''}">${sample}</b><small>${escapeHtml(label)}</small></button>`;
  return `<div class="ps-chips">${chip('', 'Default', '')}${PS_UFONT[side].filter(id => psUMeta(id)).map(id => chip(id, id, psUFam(side, id))).join('')}</div>`;
}
function psIdeasHtml() {
  if (PS.kind === 'video') return '';
  if (psAiBusy === PS.kind) return `<div class="ps-ideas"><div class="ps-skel"></div><div class="ps-skel"></div><div class="ps-skel"></div></div>`;
  const items = psIdeas(PS.kind); if (!items.length) return '';
  return `<div class="ps-ideas">${items.map((it, i) => `<button type="button" data-ps="idea" data-v="${i}" class="ps-idea ${PS.text === it.text ? 'on' : ''}"><span class="t">${escapeHtml(it.text)}</span><span class="m"><i>${it.from === 'video' ? '▶ Video' : '✦ New'}</i>${it.source ? ' · ' + escapeHtml(it.source) : ''}</span></button>`).join('')}</div>`;
}
function psInner() {
  const lang = psLang(), n = PS_TPL_IDS.length;
  const kinds = [['video', 'Video'], ['fact', 'Fact'], ['quote', 'Quote']];
  const supLbl = PS.kind === 'video' ? 'Supporting line' : PS.kind === 'fact' ? 'Source' : 'Speaker';
  const supPh = PS.kind === 'video' ? psL('खाली छोड़ें = अपने-आप', 'Leave blank = auto') : PS.kind === 'fact' ? psL('स्रोत / संदर्भ (वैकल्पिक)', 'Source / reference (optional)') : psL('खाली = आपका चैनल', 'Blank = your channel');
  const busy = psAiBusy === PS.kind;
  const mainField = PS.kind === 'video'
    ? `<div><span class="ps-lbl">Headline</span><input data-ps-f="head" type="text" value="${escapeHtml(PS.head)}" placeholder="${escapeHtml(psL('खाली छोड़ें = वीडियो का टाइटल', 'Leave blank = video title'))}" class="ps-in" /></div>`
    : `<div><div class="ps-row"><span class="ps-lbl">${PS.kind === 'fact' ? 'Fact' : 'Quote'}</span><button type="button" data-ps="ai" class="ps-ai ${busy ? 'busy' : ''}" title="${psL('AI आपकी वीडियो से लिखे', 'AI writes from your videos')}" ${busy ? 'disabled' : ''}>${PS_ICON.ai}<span>AI</span></button></div>
        <textarea data-ps-f="text" rows="3" placeholder="${escapeHtml(PS.kind === 'fact' ? psL('जैसे: अशोक के शिलालेख ब्राह्मी लिपि में हैं…', 'e.g. Ashoka’s edicts are in Brahmi script…') : psL('उद्धरण लिखें…', 'Write the quote…'))}" class="ps-in">${escapeHtml(PS.text)}</textarea>${psIdeasHtml()}</div>`;
  const curF = `${PS.fontHi || 'Default'} · ${PS.fontEn || 'Default'}`;
  return `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="min-w-0"><h2 class="text-sm font-bold text-ink">🖼 Poster Studio</h2>
        <p class="text-[11px] text-muted">${n} designs · 3 sizes</p></div>
      <div class="ps-seg" style="grid-template-columns:repeat(3,minmax(0,1fr))">${Object.entries(PS_SIZES).map(([k, s]) => `<button type="button" data-ps="ratio" data-v="${k}" class="${PS.ratio === k ? 'on' : ''}">${s.label}<small>${s.name[lang]}</small></button>`).join('')}</div>
    </div>
    <div class="ps-grid">
      <div class="ps-stage"><canvas data-ps-main></canvas></div>
      <div class="space-y-3 min-w-0">
        <div class="ps-seg" style="grid-template-columns:repeat(3,minmax(0,1fr))">${kinds.map(([k, l]) => `<button type="button" data-ps="kind" data-v="${k}" class="${PS.kind === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        ${mainField}
        <div><span class="ps-lbl">${supLbl}</span><input data-ps-f="line" type="text" value="${escapeHtml(PS.line)}" placeholder="${escapeHtml(supPh)}" class="ps-in" /></div>
        <div><span class="ps-lbl">Design</span>
          <div class="ps-tpls">${PS_TPL_IDS.map(id => `<button type="button" data-ps="tpl" data-v="${id}" class="ps-tpl ${PS.tpl === id ? 'on' : ''}" title="${PS_TPL[id].name}"><canvas data-ps-cv="${id}"></canvas><span>${PS_TPL[id].name}</span></button>`).join('')}</div></div>
        <details class="ps-fonts" data-ps-fonts ${PS.fontsOpen ? 'open' : ''}>
          <summary>${PS_ICON.font}<span>Fonts</span><span class="ps-cur">${escapeHtml(curF)}</span><span class="ps-chev">${PS_ICON.chev}</span></summary>
          <div class="ps-fbody"><span class="ps-lbl">Hindi</span>${psFontChips('hi')}<span class="ps-lbl" style="margin-top:6px">English</span>${psFontChips('en')}</div>
        </details>
        <div class="ps-acts">
          <button type="button" data-ps="variant" class="bg-white border border-warmborder text-ink" title="${psL('रंग बदलें', 'Colours')}" aria-label="Colours">${PS_ICON.palette}</button>
          <button type="button" data-ps="native" class="bg-crimson text-white" title="${psL('शेयर', 'Share')}" aria-label="Share">${PS_ICON.share}</button>
          <button type="button" data-ps="dl" class="bg-ink text-white" title="PNG" aria-label="Download PNG">${PS_ICON.dl}</button>
        </div>
      </div>
    </div>`;
}
let psPaintTok = 0, psDeb = 0, psMiniDeb = 0;
async function psPaintMain() {
  const d = psData(), main = document.querySelector('[data-ps-main]');
  if (main) psDraw(main, psOpt(), d, PS.ratio === 'wide' ? 0.42 : 0.5);
}
function psPaintMinis() {
  const d = psData();
  document.querySelectorAll('[data-ps-cv]').forEach(cv => psDraw(cv, psOpt(cv.getAttribute('data-ps-cv')), d, PS.ratio === 'story' ? 0.14 : 0.18));
}
async function psPaint() {
  const tok = ++psPaintTok;
  await psFontsReady();
  if (tok !== psPaintTok) return;
  psPaintMain(); psPaintMinis();
}
// when you open Fact / Quote and there are no ideas yet for this video, AI writes them once
function psAutoIdeas() {
  if (PS.kind === 'video' || psAiBusy) return;
  const key = PS.kind + '|' + psIdeaKey(getSelectedVideo());
  if (psIdeas(PS.kind).length || psAiTried.has(key)) return;
  psAiTried.add(key); psGenIdeas(PS.kind);
}
function psLoadFontPreviews() { ['hi', 'en'].forEach(side => PS_UFONT[side].forEach(id => psUFace(side, id))); }
async function psBlob() {
  await psFontsReady();
  return new Promise(res => { const c = document.createElement('canvas'); psDraw(c, psOpt(), psData(), 1); c.toBlob(res, 'image/png'); });
}
const psFileName = () => `poster-${PS.tpl}-${(PS_SIZES[PS.ratio]?.label || '1:1').replace(':', 'x')}-${psToday()}.png`;
function psRemember() { psHist().push({ date: psToday(), style: PS.tpl, ratio: PS.ratio }); state.posterHistory = psHist().slice(-60); saveState(); }
function psRefresh() {
  const el = document.getElementById('posterStudio'); if (!el) return;
  const sc = el.querySelector('.ps-tpls')?.scrollTop || 0;
  el.innerHTML = psInner(); const t = el.querySelector('.ps-tpls'); if (t) t.scrollTop = sc;
  psPaint();
}
if (!window.__psBound) {
  window.__psBound = true;
  // v232: the 9 poster fonts (~2.9 MB) load only when a poster is first drawn, not at every app start
  document.addEventListener('input', (e) => {
    const f = e.target.getAttribute?.('data-ps-f'); if (!f) return;
    PS[f] = e.target.value; if (f === 'text') PS.srcVid = '';
    clearTimeout(psDeb); psDeb = setTimeout(psPaintMain, 120);
    clearTimeout(psMiniDeb); psMiniDeb = setTimeout(psPaintMinis, 700);
  });
  document.addEventListener('toggle', (e) => {
    const d = e.target; if (!d?.matches?.('[data-ps-fonts]')) return;
    PS.fontsOpen = d.open; if (d.open) psLoadFontPreviews();
  }, true);
  document.addEventListener('click', async (e) => {
    const b = e.target.closest?.('[data-ps]'); if (!b) return;
    const a = b.getAttribute('data-ps'), val = b.getAttribute('data-v');
    if (a === 'ratio' && PS_SIZES[val]) { PS.ratio = val; psSavePrefs(); psRefresh(); }
    else if (a === 'tpl' && PS_TPL[val]) { PS.tpl = val; psSavePrefs(); document.querySelectorAll('.ps-tpl').forEach(x => x.classList.toggle('on', x.getAttribute('data-v') === val)); psPaint(); }
    else if (a === 'kind' && val) { if (val !== PS.kind) { PS.line = ''; PS.text = ''; PS.srcVid = ''; } PS.kind = val; psRefresh(); psAutoIdeas(); }
    else if (a === 'font') {
      const side = b.getAttribute('data-side'); if (side !== 'hi' && side !== 'en') return;
      if (side === 'hi') PS.fontHi = val || ''; else PS.fontEn = val || '';
      psSavePrefs(); psRefresh();
    }
    else if (a === 'ai') { psAiTried.add(PS.kind + '|' + psIdeaKey(getSelectedVideo())); psGenIdeas(PS.kind); }
    else if (a === 'idea') {
      const it = psIdeas(PS.kind)[Number(val)]; if (!it) return;
      PS.text = it.text; PS.line = PS.kind === 'fact' ? (it.source || '') : ''; PS.srcVid = it.videoId || ''; psRefresh();
    }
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
