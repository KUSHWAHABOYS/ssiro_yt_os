// ============================================================================
// LAYOUT BLUEPRINT (v256)
// One 16:9 (or any chosen size) picture that goes to ChatGPT / Gemini with the prompt:
//   black boxes = exact place and size of every element, blue text = what to put there.
// The same boxes are written into the prompt in percent, so picture and words never disagree.
// The layout is chosen per topic (AI boxes first, else the best fitting template) and is compared with the
// layouts of the last thumbnails and with the other two variants, so thumbnails do not look alike.
// ============================================================================
const BP_BLUE = '#0055FF', BP_BLACK = '#000000';
const BP_FAMILIES = [['auto', 'Auto'], ['split', 'Split'], ['center', 'Center'], ['compare', 'Compare'], ['card', 'Card'], ['off', 'Off']];
// v265: the layouts of this kind of topic (js/04e-thumb-direct.js) stand first in the list of picks
function bpFamiliesFor(tl) { const f = storyFamsFor(tl).slice(0, 4).map(k => [k, STORY_FAMS[k].label]); return [BP_FAMILIES[0], ...f, ...BP_FAMILIES.slice(1)]; }
const BP_RECENT = 12;          // how many earlier thumbnails a new layout is compared with
const BP_TOO_CLOSE = 0.62;     // average overlap of headline + hero + second boxes from which two layouts look alike
const THUMB_SEND_MAX = 10;     // ChatGPT / Gemini / the Bridge take 10 pictures in one message

function thumbLayoutPick(tl, vrId) { const v = tl?.bpPick?.[vrId]; return BP_FAMILIES.some(([k]) => k === v) || STORY_FAMS[v] ? v : 'auto'; }

// ---------- Emotion: five clear feelings; they change the face, the scene, the blueprint and the prompt ----------
const THUMB_EMOTIONS = {
  curiosity: { label: 'Curiosity', face: 'one eyebrow slightly raised, lively eyes, a closed-mouth half-smile, like a host about to tell you something', scene: 'something is half revealed, so the viewer wants to see the rest' },
  shock: { label: 'Shock', face: 'positively amazed but in full control: raised eyebrows, bright alert eyes, mouth slightly open as if saying "look at this!", chin up', scene: 'one unexpected sight, strong light on it; the surprise is in the proof, not in a frightened face' },
  mystery: { label: 'Mystery', face: 'half-lit face, slightly narrowed knowing eyes, closed mouth, calm and intense, in control', scene: 'deep shadow with one clear light on the clue' },
  informative: { label: 'Informative', face: 'calm, confident, open expression, mouth slightly open as if explaining', scene: 'clean, bright and orderly; the proof is easy to study' },
  raw: { label: 'Raw', face: 'natural unposed expression, real skin, no studio glamour', scene: 'honest, everyday light, like a real moment caught on camera' }
};
function thumbEmotion(tl) { return THUMB_EMOTIONS[tl?.mood] || null; }

// ---------- Complementary colours + contrast ----------
const THUMB_COLOR_PAIRS = {
  blue: { label: 'Blue + Orange', bg: '#0B1F4B', accent: '#FF7A1A', words: 'deep blue background with vivid orange accents', rx: /blue|navy|cobalt|teal|cyan|indigo|azure|turquoise|नीला/i },
  red: { label: 'Red + Green', bg: '#4A0B12', accent: '#22C55E', words: 'deep red background with fresh green accents', rx: /\bred\b|crimson|maroon|scarlet|coral|rose|लाल/i },
  purple: { label: 'Purple + Yellow', bg: '#2A0F4A', accent: '#FFD21A', words: 'deep purple background with bright yellow accents', rx: /purple|violet|plum|magenta|lavender|बैंगनी/i }
};
function hexLum(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim()); if (!m) return 0;
  const n = parseInt(m[1], 16);
  const f = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(n >> 16 & 255) + 0.7152 * f(n >> 8 & 255) + 0.0722 * f(n & 255);
}
function hexContrast(a, b) { const x = hexLum(a), y = hexLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
// auto: only suggested when the concept's own colours already lean to one of the pairs; a hand pick always wins
function thumbColorPair(tl, palette = '') {
  if (THUMB_COLOR_PAIRS[tl?.colorPair]) return { key: tl.colorPair, picked: true, ...THUMB_COLOR_PAIRS[tl.colorPair] };
  const p = String(palette || '');
  let best = null, at = 1e9;
  Object.entries(THUMB_COLOR_PAIRS).forEach(([key, v]) => { const i = p.search(v.rx); if (i >= 0 && i < at) { at = i; best = { key, picked: false, ...v }; } });
  return best;
}
function thumbColorLine(tl, palette, bk = {}) {
  const pair = thumbColorPair(tl, palette);
  const c1 = bk.enabled ? bk.line1Color : '#FFD700', c2 = bk.enabled ? bk.line2Color : '#FFFFFF';
  const low = pair && [c1, c2].some(c => hexContrast(c, pair.bg) < 4.5);
  const say = !pair ? '' : pair.picked ? `Complementary pair: ${pair.words} (${pair.bg} against ${pair.accent}); this pair wins over any other colour named in this prompt, except the headline, attached photos and logos. ` : `Let the background and the accent sit opposite each other on the colour wheel, for example ${pair.words}. `;
  return `${say}Hero and background are clearly opposite in brightness; the area behind the headline is dark enough for a contrast of at least 7:1 with the letters.${low ? ' The headline colour is close to this background, so make the area behind the letters clearly darker or lighter.' : ''}`;
}

// ---------- Headline: how big can the real letters be inside a box ----------
let __bpMeasure = null;
// one line measured in the real font, in units of its letter height (top line to base): width, room above and below the base
function bpLine(text, fam, weight) {
  try {
    __bpMeasure = __bpMeasure || document.createElement('canvas').getContext('2d');
    __bpMeasure.textBaseline = 'alphabetic';
    __bpMeasure.font = `${weight || 700} 100px "${fam}", "Noto Sans Devanagari", sans-serif`;
    const m = __bpMeasure.measureText(String(text)), h = __bpMeasure.measureText(hasDeva(text) ? 'क' : 'H').actualBoundingBoxAscent;
    if (m.width > 0 && h > 0) return { w: m.width / h, up: Math.max(1, m.actualBoundingBoxAscent / h), down: Math.max(0, m.actualBoundingBoxDescent / h) };
  } catch (e) {}
  return { w: thumbAksharas(text).length * 0.95, up: 1.4, down: 0.35 };
}
// base of line 2 below the base of line 1, in line-1 letter heights: no matra ever touches the other line
const bpLineStep = (a, b) => a.down + 0.1 + b.up * 0.8;
function bpFitHeadline(box, h1, h2, frame, W, H, fonts) {
  const [mn, tg, mx] = (THUMB_TEXT_SIZE[frame] || THUMB_TEXT_SIZE.wide)[h2 ? 'two' : 'one'];
  const wPx = box[2] / 100 * W * 0.94, hPx = box[3] / 100 * H;
  const a = bpLine(h1 || 'क', fonts.f1, fonts.w1), b = h2 ? bpLine(h2, fonts.f2, fonts.w2) : null;
  const step = b ? bpLineStep(a, b) : 0, tallAll = a.up + (b ? step + b.down * 0.8 : a.down);
  let px = Math.min(mx / 100 * H, wPx / a.w, hPx * 0.94 / tallAll);
  if (b) px = Math.min(px, wPx / (b.w * 0.8));
  const pct = px / H * 100;
  return { pct, min: Math.min(mn, pct * 0.92), target: Math.min(tg, pct * 0.97), max: Math.min(mx, pct), goal: tg, up: a.up, step, tallAll, gap: b ? step - 0.8 : 0 };
}

// ---------- Boxes: [x, y, w, h] in percent of the canvas ----------
const bpArea = (b) => b ? b[2] * b[3] / 100 : 0;
const bpInter = (a, b) => { const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]); return w > 0 && h > 0 ? w * h / 100 : 0; };
const bpIoU = (a, b) => { if (!a && !b) return 1; if (!a || !b) return 0; const i = bpInter(a, b); return i / (bpArea(a) + bpArea(b) - i || 1); };
const bpFlip = (b) => b && [100 - b[0] - b[2], b[1], b[2], b[3]];
const bpRound = (b) => b && b.map(v => Math.round(v));
const bpZone = (b) => `x ${Math.round(b[0])}-${Math.round(b[0] + b[2])}%, y ${Math.round(b[1])}-${Math.round(b[1] + b[3])}%`;
const bpCorner = (frame) => frame === 'tall' ? [[0, 0, 100, 12], [0, 80, 100, 20]] : [[84, 81, 16, 19]];
// How alike two layouts look: same headline place, same hero place, same second place
// (a mirrored copy of the same layout still counts as nearly the same)
function bpSimilar(a, b) {
  const s = (p, q) => (bpIoU(p.text, q.text) + bpIoU(p.hero, q.hero) + bpIoU(p.second, q.second) + (p.host && q.host ? bpIoU(p.host, q.host) : 0)) / (p.host && q.host ? 4 : 3);
  return Math.max(s(a, b), 0.8 * s(a, { text: bpFlip(b.text), hero: bpFlip(b.hero), second: bpFlip(b.second), host: bpFlip(b.host) }));
}

// everything except the hero stays out of the time-stamp corner
function bpTrim(b, frame) {
  if (!b || frame === 'tall') return b;
  const [x, y, w, h] = b;
  if (x + w <= 84 || y + h <= 80) return b;
  if (80 - y >= h * 0.6 && 80 - y >= 14) return [x, y, w, 80 - y];
  return [x, y, 84 - x, h];
}
function bpCells(area, n, ratio) {
  if (!area || !n) return [];
  const gap = 1.6; let best = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols), cw = (area[2] - gap * (cols - 1)) / cols, ch = (area[3] - gap * ratio * (rows - 1)) / rows;
    if (cw <= 0 || ch <= 0) continue;
    const s = Math.min(cw * ratio, ch * 1.25);
    if (!best || s > best.s) best = { s, cols, cw, ch };
  }
  if (!best) return [];
  return Array.from({ length: n }, (_, i) => [area[0] + (i % best.cols) * (best.cw + gap), area[1] + Math.floor(i / best.cols) * (best.ch + gap * ratio), best.cw, best.ch]);
}
// second point and small photo cards share one area
function bpCarve(area, n, hasSecond, ratio) {
  if (!hasSecond) return { second: null, inset: bpCells(area, n, ratio) };
  if (!n) return { second: area, inset: [] };
  const s = n <= 2 ? 0.6 : 0.48, g = 2, [x, y, w, h] = area;
  const opts = [
    { second: [x, y, w * s - g, h], inset: bpCells([x + w * s, y, w * (1 - s), h], n, ratio) },
    { second: [x, y, w, h * s - g], inset: bpCells([x, y + h * s, w, h * (1 - s)], n, ratio) }
  ];
  const val = (o) => Math.min(bpArea(o.second) / 2, ...o.inset.map(bpArea));
  return val(opts[0]) >= val(opts[1]) ? opts[0] : opts[1];
}

// Every layout that is possible for this frame and these elements
function bpCandidates({ frame, W, H, lines, hasSecond, nInset, big }) {
  const ratio = W / H, out = [];
  const [x0, x1, y0, y1] = frame === 'wide' ? [4, 96, 5, 95] : frame === 'square' ? [5, 95, 5, 95] : [6, 94, 13, 79];
  const wAll = x1 - x0, two = lines > 1;
  const th = frame === 'wide' ? (two ? 35 : 23) : frame === 'square' ? (two ? 29 : 19) : (two ? 18 : 12);
  const add = (family, id, b) => {
    const mk = (flip) => {
      const f = flip ? bpFlip : (v) => v;
      const area = b.area ? bpTrim(f(b.area), frame) : null;
      const c = b.split ? { second: big ? f(b.second) : bpTrim(f(b.second), frame), // two equal people: both full size
        inset: bpCells(area, nInset, ratio) } : bpCarve(area, nInset, hasSecond, ratio);
      if (!hasSecond && family !== 'compare') c.second = null;
      out.push({ family, id: id + (flip ? '_f' : ''), text: bpTrim(f(b.text), frame), hero: f(b.hero), second: c.second, inset: c.inset, divider: b.divider ? (flip ? 100 - b.divider : b.divider) : 0, arrow: Boolean(b.arrow), tilt: b.tilt ? (flip ? -b.tilt : b.tilt) : 0, big: Boolean(big) });
    };
    mk(false); mk(true);
  };
  const need = hasSecond || nInset;
  if (frame === 'wide') {
    // headline and second point on one side, hero full height on the other
    [[46, 43], [51, 38]].forEach(([tw, hw], i) => {
      const thh = two ? 38 : 25;
      add('split', `side${i}`, { text: need ? [x0, 6, tw, thh] : [x0, 24, tw, thh + 8], hero: [x1 - hw, y0, hw, 90], area: need ? [x0, 6 + thh + 4, tw, 45 + (two ? 0 : 12)] : null });
    });
  }
  // a headline band at the top or the bottom, the picture in the rest
  ['top', 'bottom'].forEach(pos => {
    const text = pos === 'top' ? [x0, y0, wAll, th] : [x0, y1 - th, frame === 'tall' ? wAll : wAll * 0.86, th];
    const by = pos === 'top' ? y0 + th + 3 : y0, bh = (y1 - y0) - th - 3;
    const mid = [x0 + wAll * 0.12, text[1], wAll * 0.76, th];
    add('split', `band_${pos}`, { text, hero: [x0, by, wAll * (frame === 'wide' ? 0.47 : 0.56), bh], area: need ? [x0 + wAll * (frame === 'wide' ? 0.5 : 0.59), by, wAll * (frame === 'wide' ? 0.5 : 0.41), bh] : null });
    if (frame === 'wide') {
      add('center', `mid_${pos}`, { split: true, text: pos === 'top' ? mid : text, hero: [28, by, 44, bh], second: [x0, by + 4, 21, bh - 8], area: [75, by + 4, 21, bh - 8] });
      if (!need) add('center', `solo_${pos}`, { text: pos === 'top' ? mid : text, hero: [20, by, 60, bh], area: null });
    } else {
      add('center', `mid_${pos}`, { text, hero: need ? [x0 + wAll * 0.12, by, wAll * 0.76, bh * 0.62] : [x0 + wAll * 0.06, by, wAll * 0.88, bh], area: need ? [x0, by + bh * 0.65, wAll, bh * 0.35] : null });
    }
    // two equal halves
    if (hasSecond) {
      const g = nInset ? (frame === 'wide' ? 15 : 0) : 2, half = (wAll - g) / 2;
      const low = nInset && frame !== 'wide' ? bh * 0.7 : bh;
      add('compare', `half_${pos}`, { split: true, divider: 50, text: pos === 'top' ? mid : text, hero: [x0, by, half - (g ? 1 : 0), low], second: [x1 - half + 1, by, half - 1, low], area: nInset ? (frame === 'wide' ? [50 - 6.5, by + 2, 13, bh - 4] : [x0, by + bh * 0.73, wAll, bh * 0.27]) : null });
    }
  });
  // plain background, one big tilted proof card, an arrow to it
  if (frame === 'wide') {
    add('card', 'card_top', { tilt: 3, arrow: need, text: [x0, y0, wAll * 0.8, th], hero: [50, y0 + th + 5, 45, 80 - (y0 + th + 5)], area: need ? [x0, y0 + th + 5, 40, 92 - (y0 + th + 5)] : null });
    add('card', 'card_side', { tilt: 3, arrow: need, text: [x0, 8, 42, two ? 38 : 25], hero: [51, 9, 44, 68], area: need ? [x0, 8 + (two ? 42 : 29), 39, 92 - (8 + (two ? 42 : 29))] : null });
  } else {
    const by = y0 + th + 4, bh = y1 - by;
    add('card', 'card_top', { tilt: 3, arrow: need, text: [x0, y0, wAll, th], hero: [x0 + wAll * 0.04, by, wAll * 0.92, need ? bh * 0.56 : bh * 0.9], area: need ? [x0, by + bh * 0.61, wAll, bh * 0.39] : null });
  }
  return out;
}

// Boxes the AI drew for this topic: used only when they are really usable
function bpCleanAi(raw, { frame, hasSecond, nInset, ratio, big }) {
  if (!raw || typeof raw !== 'object') return null;
  const lim = frame === 'tall' ? [3, 97, 12, 80] : [3, 97, 4, 96];
  const box = (v) => {
    if (!Array.isArray(v) || v.length < 4) return null;
    const [a, b, c, d] = v.map(Number); if (![a, b, c, d].every(Number.isFinite)) return null;
    const x = Math.max(lim[0], a), y = Math.max(lim[2], b), r = Math.min(lim[1], a + c), t = Math.min(lim[3], b + d);
    return r - x > 6 && t - y > 6 ? [x, y, r - x, t - y] : null;
  };
  const text = bpTrim(box(raw.headline), frame), hero = box(raw.hero), second = hasSecond ? (big ? box(raw.second) : bpTrim(box(raw.second), frame)) : null, extra = nInset ? bpTrim(box(raw.extras), frame) : null;
  if (!text || !hero || (hasSecond && !second) || (nInset && !extra)) return null;
  const out = { family: 'ai', id: 'ai', text, hero, second, inset: bpCells(extra, nInset, ratio), divider: 0, arrow: false, tilt: 0, big: Boolean(big) };
  return bpProblems(out, { frame }).length ? null : out;
}
// Rules every layout must pass; also used by the tests
function bpProblems(l, { frame }) {
  const bad = [], all = [['text', l.text], ['hero', l.hero], ['second', l.second], ['host', l.host], ...l.inset.map((b, i) => [`inset${i + 1}`, b])].filter(x => x[1]);
  all.forEach(([k, b]) => { if (b[0] < 2.9 || b[1] < 3.9 || b[0] + b[2] > 97.1 || b[1] + b[3] > 96.1) bad.push(`${k} outside the margin`); if (b[2] < 5 || b[3] < 5) bad.push(`${k} too small`); });
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const o = bpInter(all[i][1], all[j][1]); if (o > Math.min(bpArea(all[i][1]), bpArea(all[j][1])) * 0.03) bad.push(`${all[i][0]} over ${all[j][0]}`); }
  all.filter(([k]) => k !== 'hero' && k !== 'host' && !(k === 'second' && l.big)).forEach(([k, b]) => { if (bpCorner(frame).some(c => bpInter(b, c) > 0.2)) bad.push(`${k} in the time-stamp corner`); });
  if (bpArea(l.hero) + (l.mode === 's' && l.second ? bpArea(l.second) : 0) < (frame === 'tall' ? 10 : 12)) bad.push('hero too small');
  if (l.host && (l.host[2] < 20 || l.host[3] < (frame === 'tall' ? 18 : 40))) bad.push('presenter too small');
  if (bpArea(l.text) < 5) bad.push('headline too small');
  return bad;
}

// ---------- Which attached picture goes into which box ----------
function bpSlotMap({ imgs, main, second, back, twoSided, lp, nameOf }) {
  const nums = imgs.map((x, i) => ({ n: i + 1, x })).filter(o => !['font', 'blueprint'].includes(o.x.kind));
  const left = new Set(nums.map(o => o.n)), out = { hero: 0, second: 0, back: 0, inset: [] };
  const take = (k, n) => { if (n && left.has(n) && !out[k]) { out[k] = n; left.delete(n); } };
  const isHost = (o) => o.x.kind === 'host' || o.x.kind === 'chart' || o.x.role === 'me';
  const host = nums.find(isHost)?.n || 0, other = nums.find(o => o.x.kind === 'opponent' || o.x.role === 'target')?.n || 0;
  const named = (t) => [...String(t || '').matchAll(/IMAGE\s*#?(\d+)/gi)].map(m => Number(m[1])).filter(n => left.has(n));
  const aboutHost = (t) => /\b(creator|presenter|the host|his face|you)\b/i.test(String(t || ''));
  if (twoSided) { take('hero', host || other); take('second', out.hero === host ? other : 0); }
  take('hero', named(main)[0]); take('second', named(second)[0]); take('back', named(back)[0]);
  if (!out.hero && aboutHost(main)) take('hero', host);
  if (!out.second && aboutHost(second)) take('second', host);
  // a box whose words name a photo ("the real manuscript page") gets that photo
  const words = (t) => new Set((String(t || '').toLowerCase().match(/[a-z\u0900-\u097f]{4,}/g) || []).filter(w => !['real', 'photo', 'picture', 'given', 'creator', 'topic', 'with', 'from', 'that', 'this', 'huge', 'sharp', 'small', 'large'].includes(w)).map(w => w.slice(0, 6)));
  const byName = (t) => { const w = words(t); let best = 0, top = 0; nums.filter(o => left.has(o.n) && o.x.kind === 'photo' && o.x.role === 'topic').forEach(o => { const c = [...words(nameOf(o.x))].filter(x => w.has(x)).length; if (c > top) { top = c; best = o.n; } }); return best; };
  if (!twoSided) {
    if (!out.hero) take('hero', byName(main));
    if (!out.second) take('second', byName(second));
    take('back', lp.back); if (!out.hero) take('hero', lp.main); take('second', lp.second);
  }
  if (!out.second) take('second', other);
  if (!out.second) take('second', host);
  if (!out.hero) take('hero', host);
  // the creator is never a small card: he stands at the second point, and the photo that was there becomes a card
  if (host && left.has(host)) { if (out.second) left.add(out.second); out.second = 0; take('second', host); }
  out.inset = [...left].sort((a, b) => a - b);
  out.hostAt = host && out.hero === host ? 'hero' : host && out.second === host ? 'second' : ''; // which of the two boxes is his
  return out;
}

// ---------- Choose the layout ----------
const bpHash = (t) => { let h = 7; for (const c of String(t)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
function bpRecent(tl) {
  const me = bpHash(thumbTopicKey(tl)).toString(36);
  return getThumbConceptLog().filter(e => e.kind === 'used' && e.box && e.t !== me).slice(-BP_RECENT).map(e => ({ text: e.box[0], hero: e.box[1], second: e.box[2] || null, host: e.box[3] || null, family: e.f || '' }));
}
function bpChoose(tl, vr, need, ai, pref) {
  const pick = thumbLayoutPick(tl, vr.id), wantFam = ['auto', 'off'].includes(pick) ? '' : pick;
  const n = { ...need, hasSecond: need.hasSecond || wantFam === 'compare' };
  const st = n.story, stFams = st ? (STORY_FAMS[wantFam] ? [wantFam] : st.fams) : [];
  let pool = st && (!wantFam || STORY_FAMS[wantFam]) ? storyCandidates({ ...n, ...st, fams: stFams }).filter(l => !bpProblems(l, n).length) : [];
  // two subjects and the presenter: only the layouts with a place for all three. One subject: the general layouts compete too.
  if (!pool.length || (!wantFam && !(st.two && st.hasHost))) pool = pool.concat(bpCandidates(n).filter(l => !bpProblems(l, n).length && (!wantFam || STORY_FAMS[wantFam] || l.family === wantFam)));
  const aiBox = wantFam || (st?.two && st.hasHost) || (st && STORY_FAMS[ai?.scene]) ? null : bpCleanAi(ai, { ...n, ratio: n.W / n.H });
  if (aiBox) pool.push(aiBox);
  // a layout whose headline would come out tiny is never used while another one gives it room
  const roomy = pool.filter(l => { const f = bpFitHeadline(l.text, n.h1, n.h2, n.frame, n.W, n.H, n.fonts); return f.pct >= f.goal * 0.6; });
  if (roomy.length) pool = roomy;
  const recent = bpRecent(tl);
  const sibs = ['A', 'B', 'C'].filter(id => id < vr.id).map(id => tl.bpLocks?.[id]?.layout).filter(Boolean);
  const faces = st?.hasHost ? (tl.hostBank || []).filter(b => b.tag !== 'chart' && b.dataUrl && !['A', 'B', 'C'].filter(id => id < vr.id).some(id => getThumbHostPick(tl, null, { id }).b === b)) : [];
  const faceFit = {}; // how well his best free photo fits the side on which this layout puts him
  const seed = `${thumbTopicKey(tl)}|${vr.id}|${vr.layoutId}`;
  const score = (l) => {
    const fit = bpFitHeadline(l.text, n.h1, n.h2, n.frame, n.W, n.H, n.fonts);
    let s = 3 * Math.min(1, fit.pct / fit.goal);
    if (fit.pct < fit.goal * 0.6) s -= 5;
    if (l.mode === 's') {
      const at = st.fams.indexOf(l.family);
      s += 1.5 * Math.min(1, (bpArea(l.hero) + (l.second ? bpArea(l.second) : 0)) / (n.frame === 'wide' ? 30 : 26)) + (at >= 0 ? 2.1 - at * 0.35 : 0.6);
      if (l.host) s += 1.2 * Math.min(1, bpArea(l.host) / (n.frame === 'wide' ? 22 : 14));
      if (l.inset.length) s += 0.8 * Math.min(1, Math.min(...l.inset.map(bpArea)) / 5);
      if (l.spare > 16) s -= 0.9; // a small pair in a wide empty strip
      if (pref.scene === l.family) s += 2.4; // the AI chose this one for this idea
      if (pref.side && bpSideOf(l) === pref.side) s += 0.4;
      if (sibs.some(o => o.family === l.family)) s -= !st.two && !st.hasPhoto ? 1 : 5; // A, B and C are three different ideas; without any photo only the presenter and the headline change places
      if (recent.slice(-3).some(o => o.family === l.family)) s -= 0.7;
      if (faces.length && l.host) { const pose = thumbHostPose(l, { host: 1 }, tl, st.story), k = pose.toward + pose.gaze; faceFit[k] = faceFit[k] ?? Math.max(...faces.map(b => thumbFaceScore(b, pose, tl, st.story))); s += Math.max(-1.5, Math.min(1.5, faceFit[k] * 0.22)); }
      s += (bpHash(`${seed}|${l.id}`) % 100) / 100 * 0.7;
      const nearS = (o, w) => { const v = bpSimilar(l, o); return v > 0.4 ? w * (v - 0.4) / 0.6 + (v >= BP_TOO_CLOSE ? w : 0) : 0; };
      recent.forEach((o, i) => { const back = recent.length - i; s -= nearS(o, back <= 5 ? 3 - back * 0.3 : 0.8); }); sibs.forEach(o => { s -= nearS(o, 3.5); });
      return s;
    }
    s += 1.5 * Math.min(1, bpArea(l.hero) / (n.frame === 'wide' ? 30 : 34));
    if (l.second) s += (n.big ? 1.6 : 0.9) * Math.min(1, bpArea(l.second) / (n.big ? 26 : 13));
    if (n.nInset) s += 1.4 * Math.min(1, Math.min(...l.inset.map(bpArea)) / 5);
    if (n.secondPerson && l.second && l.second[3] < 32) s -= 1; // a person needs height
    if (n.heroPerson && l.hero[3] < 42) s -= 0.6;
    if (st?.hasHost && l.mode !== 's') { const hb = need.hostAt === 'hero' ? l.hero : need.hostAt === 'second' ? l.second : null; if (hb && bpArea(hb) < 14) s -= 2.5; } // a presenter the size of a stamp is no presenter
    if (n.heroPerson && l.family === 'card') s -= 1.5; // the big card is for a proof, not for a person
    if (l.id === 'ai') s += 2.2; // drawn for this very topic
    if (n.big && l.family === 'compare') s += 0.8;
    if (pref.families.includes(l.family)) s += 0.6;
    if (pref.side && bpSideOf(l) === pref.side) s += 0.5;
    s += (bpHash(`${seed}|${l.id}`) % 100) / 100 * 0.7;
    const near = (o, w) => { const v = bpSimilar(l, o); return v > 0.4 ? w * (v - 0.4) / 0.6 + (v >= BP_TOO_CLOSE ? w : 0) : 0; };
    recent.forEach((o, i) => { const back = recent.length - i; s -= near(o, back <= 5 ? 4.2 - back * 0.3 : 1.2); }); // the latest ones count most
    sibs.forEach(o => { s -= near(o, 4); });
    return s;
  };
  const best = pool.map(l => ({ l, s: score(l) })).sort((a, b) => b.s - a.s)[0]?.l || bpCandidates(n)[0];
  return { ...best, text: bpRound(best.text), hero: bpRound(best.hero), second: bpRound(best.second), host: bpRound(best.host) || null, inset: best.inset.map(bpRound) };
}
function bpSideOf(l) {
  const t = l.text, cx = t[0] + t[2] / 2, cy = t[1] + t[3] / 2;
  if (t[2] > 58) return cy < 50 ? 'top' : 'bottom';
  return cx < 50 ? 'left' : 'right';
}

// One plan per variant. It stays the same while only words change, and is made anew when the pictures, the final plan or the size change.
const BP_CACHE = {};
function thumbBlueprintPlan(tl, vr, d) {
  const [W, H] = thumbFrame(tl), frame = thumbFrameKind(W, H);
  const off = thumbLayoutPick(tl, vr.id) === 'off';
  const slots = d.slots;
  const hasSecond = Boolean(d.second || slots.second);
  const bk = getBrandKit(), font = (t) => bk.enabled ? brandFontFor(t) : getThumbFontName(tl).replace(' Bold', '');
  const fonts = { f1: font(d.h1), w1: fontMeta(font(d.h1)).weight, f2: font(d.h2), w2: fontMeta(font(d.h2)).weight };
  const need = { frame, W, H, lines: d.h2 ? 2 : 1, hasSecond, nInset: slots.inset.length, big: Boolean(d.twoSided), heroPerson: Boolean(d.heroPerson), secondPerson: Boolean(d.secondPerson), h1: d.h1, h2: d.h2, fonts };
  need.story = d.story || null; need.hostAt = slots.hostAt;
  const key = JSON.stringify([thumbTopicKey(tl), vr.layoutId, thumbLayoutPick(tl, vr.id), W, H, need.lines, hasSecond, slots, need.big, d.ai || 0, d.story ? [d.story.fams, d.story.slots, d.story.cells, d.story.hasHost] : 0, d.pref.scene || '']);
  if (!tl.bpLocks || tl.bpLocks.topic !== thumbTopicKey(tl)) tl.bpLocks = { topic: thumbTopicKey(tl) };
  let lock = tl.bpLocks[vr.id];
  if (!lock || lock.key !== key) { lock = { key, layout: bpChoose(tl, vr, need, d.ai, d.pref) }; tl.bpLocks[vr.id] = lock; }
  const l = lock.layout, own = l.mode === 's' ? { ...d.story.slots, second: l.family === 'zoom' ? d.story.slots.hero : d.story.slots.second } : slots;
  lock.hostAt = own.hostAt || ''; lock.host = own.host || 0;
  const plan = { W, H, frame, off, slots: own, layout: l, side: bpSideOf(l), fit: bpFitHeadline(l.text, d.h1, d.h2, frame, W, H, fonts), fonts, h1: d.h1, h2: d.h2, overlay: d.overlay, labels: d.labels };
  BP_CACHE[vr.id] = plan;
  return plan;
}
// what is remembered about a sent thumbnail, so the next ones look different
function thumbBlueprintMemo(tl, vr) {
  const l = tl?.bpLocks?.[vr?.id]?.layout;
  return l && tl.bpLocks.topic === thumbTopicKey(tl) ? { box: [l.text, l.hero, l.second || null, ...(l.host ? [l.host] : [])], f: l.family, t: bpHash(thumbTopicKey(tl)).toString(36) } : null;
}

// ---------- The words for the prompt (they carry the whole layout even without the picture) ----------
function thumbBlueprintText(plan, imgs) {
  const { layout: l, slots, frame } = plan, img = (n) => n ? ` = IMAGE ${n}` : '';
  const bpN = imgs.findIndex(x => x.kind === 'blueprint') + 1;
  const rule = bpN ? `STRICT BLUEPRINT RULE: IMAGE ${bpN} is the layout blueprint. Use it strictly for exact composition, element placement and scale. Treat all BLACK boxes and lines as layout boundaries. Read all BLUE text as design instructions to execute, and DO NOT render or print the blue instruction text, the black boxes, the bracket labels or the white background in the final thumbnail. Only the headline words${plan.overlay ? ' are left out: they are added later' : ', in quotes in the HEADLINE box, are written, in the colours of section 2'}.\n` : '';
  const E = plan.els || {}, area = (b) => `, ${Math.round(bpArea(b))}% of the picture`, tell = (e) => e ? `${e.what ? ` Shows: ${e.what}.` : ''}${e.how ? ` How: ${e.how}.` : ''}` : '';
  const lines = [
    `- BACKGROUND: full canvas${img(slots.back)}, behind everything.`,
    `- HERO ZONE${img(slots.hero)}: ${bpZone(l.hero)}${area(l.hero)}.${l.tilt ? ` A photo or object here is one big framed card, tilted about ${Math.abs(l.tilt)} degrees; a person here is not tilted.` : ''}${plan.plates?.includes('hero') ? ' PHOTO PLATE: flat pure magenta #FF00FF, nothing painted on it.' : tell(E.hero)}`,
    l.second ? `- SECOND POINT${img(slots.second)}: ${bpZone(l.second)}${area(l.second)}.${plan.plates?.includes('second') ? ' PHOTO PLATE: flat pure magenta #FF00FF, nothing painted on it.' : tell(E.second)}` : '',
    l.host ? `- PRESENTER${img(slots.host)}: ${bpZone(l.host)}${area(l.host)}. Pose, eyes, hand and expression: section 4.` : '',
    ...l.inset.map((b, i) => `- SMALL CARD ${i + 1}${img(slots.inset[i])}: ${bpZone(b)}${area(b)}. How: the whole photo as a framed card.`),
    `- TEXT ZONE (headline): ${bpZone(l.text)}${area(l.text)}.`,
    l.seam ? `- JOIN: the two halves touch at x ${Math.round(Math.max(l.hero[0], l.second[0]))}%, one thin line of light, no gap.` : '',
    l.cells ? `- GRID: both rows have ${l.cells} equal columns; a picture and the one below it belong together.` : '',
    l.link ? '- LINE: one thin line of light from the detail in the small picture to the enlargement.' : '',
    l.divider ? `- DIVIDER: one thin clean vertical line at x ${l.divider}%, between the two sides, no letters on it.` : '',
    l.arrow && l.mode === 's' ? `- ARROW: one clean glowing arrow between the HERO ZONE and the SECOND POINT${E.from ? `, pointing at the ${E.from === 'hero' ? 'SECOND POINT' : 'HERO ZONE'}` : ', with a head at both ends'}${plan.labels?.arrowOver ? ', running just above the presenter' : ''}.` : '',
    l.arrow && l.mode !== 's' && !plan.labels?.heroPerson ? '- ARROW: at most one small clean arrow, from the second point toward the key detail of the hero.' : '',
    `- KEEP EMPTY: ${frame === 'tall' ? 'top 12% and bottom 20% of the canvas' : 'the bottom-right corner (x 84-100%, y 81-100%), where YouTube shows the time stamp; no face, hand, text, card or logo there, only plain background, a shoulder or cloth'}.`
  ].filter(Boolean);
  const map = `The same plan as a map (T headline, 1 hero, ${l.second ? '2 second point, ' : ''}${l.host ? 'P presenter, ' : ''}${l.inset.length ? 'c small card, ' : ''}. background):\n${bpAsciiMap(l)}`;
  return `${rule}Percent of the canvas; x from the left, y from the top. These places and sizes win over any other placement words in this prompt.\n${lines.join('\n')}\n${map}`;
}

// ---------- The picture ----------
function bpWrap(ctx, text, maxW) {
  const out = []; let cur = '';
  String(text || '').split(/\s+/).filter(Boolean).forEach(w => { const t = cur ? `${cur} ${w}` : w; if (ctx.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; });
  if (cur) out.push(cur);
  return out;
}
const bpShort = (t, n = 16) => { const w = String(t || '').replace(/\s+/g, ' ').replace(/\s*\((?:use )?IMAGE[^)]*\)/gi, '').trim().split(' '); return w.length > n ? `${w.slice(0, n).join(' ').replace(/[,;:.]$/, '')}…` : w.join(' '); };
// The board and the Lab ask for the same picture again and again (once a second during a send): it is drawn only when something in it changed
const BP_PNG = {};
function renderLayoutBlueprintDataUrl(vr, tl) {
  const plan = BP_CACHE[vr?.id];
  if (!plan) return null;
  let key = ''; try { key = JSON.stringify(plan) + ['f1', 'f2'].map(k => document.fonts.check(`700 40px "${plan.fonts[k]}"`, 'अ')).join() + document.fonts.check('600 24px Poppins'); } catch (e) {}
  const old = BP_PNG[vr.id];
  if (key && old?.key === key) return old.png;
  const png = drawLayoutBlueprint(vr, tl, plan);
  if (png && key) BP_PNG[vr.id] = { key, png };
  return png;
}
function drawLayoutBlueprint(vr, tl, plan) {
  try {
    const { W, H, layout: l, slots, frame, labels: L } = plan;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'), u = Math.min(W, H * 1.4) / 1280;
    const px = (b) => [b[0] * W / 100, b[1] * H / 100, b[2] * W / 100, b[3] * H / 100];
    const F = (s, w = 600) => `${w} ${s}px Poppins, "Noto Sans Devanagari", sans-serif`;
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    ctx.lineJoin = 'round'; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    const stroke = (b, w) => { ctx.strokeStyle = BP_BLACK; ctx.lineWidth = w; ctx.beginPath(); ctx.roundRect(b[0], b[1], b[2], b[3], 12 * u); ctx.stroke(); };
    // black tag + blue instructions, sized down until everything fits inside the box
    const note = (b, tag, blue, { from = 0, max = 24, ink = BP_BLUE } = {}) => {
      const pad = 14 * u, low = frame !== 'tall' && b[0] < W * 0.7 && b[0] + b[2] > W * 0.85 && b[1] + b[3] > H * 0.82;
      const w = (low ? W * 0.85 - b[0] : b[2]) - pad * (low ? 1.4 : 2), top = b[1] + pad + b[3] * from, room = b[1] + b[3] - pad - top;
      let s = max * u, lines = [], tags = [];
      for (; s > 9 * u; s -= u) {
        ctx.font = F(s * 1.05, 700); tags = bpWrap(ctx, tag, w);
        ctx.font = F(s); lines = blue.filter(Boolean).flatMap(t => bpWrap(ctx, t, w));
        const wide = Math.max(...[...lines].map(t => ctx.measureText(t).width), 0);
        if ((tags.length + lines.length) * s * 1.32 <= room && wide <= w) break;
      }
      const maxLines = Math.max(1, Math.floor(room / (s * 1.32)) - tags.length);
      let y = top;
      ctx.fillStyle = BP_BLACK; ctx.font = F(s * 1.05, 700); tags.forEach(t => { ctx.fillText(t, b[0] + pad, y, w); y += s * 1.32; });
      ctx.fillStyle = ink; ctx.font = F(s); lines.slice(0, maxLines).forEach(t => { ctx.fillText(t, b[0] + pad, y, w); y += s * 1.32; });
      return y;
    };
    const person = (b, toward = '') => {
      const s = Math.min(b[2] * 0.42, b[3] * 0.3), cx = b[0] + b[2] / 2, cy = b[1] + b[3] * 0.06 + s * 0.6;
      ctx.strokeStyle = BP_BLACK; ctx.lineWidth = 4 * u;
      ctx.beginPath(); ctx.ellipse(cx, cy, s * 0.46, s * 0.58, 0, 0, Math.PI * 2); ctx.stroke();
      const d = toward === 'left' ? -1 : toward === 'right' ? 1 : 0;
      ctx.beginPath(); [-0.17, 0.17].forEach(k => { const ex = cx + s * (k * (d ? 0.8 : 1) + d * 0.13); ctx.moveTo(ex + s * 0.055, cy - s * 0.08); ctx.arc(ex, cy - s * 0.08, s * 0.055, 0, Math.PI * 2); }); // eyes and nose show the way he is turned
      ctx.moveTo(cx + d * s * 0.17, cy); ctx.lineTo(cx + d * s * 0.3 + (d ? 0 : s * 0.05), cy + s * 0.14); ctx.lineTo(cx + d * s * 0.17, cy + s * 0.15);
      ctx.moveTo(cx + d * s * 0.13 - s * 0.12, cy + s * 0.3); ctx.quadraticCurveTo(cx + d * s * 0.13, cy + s * 0.38, cx + d * s * 0.13 + s * 0.12, cy + s * 0.29); ctx.stroke();
      if (d) { const x0 = cx + d * s * 0.52, x1 = Math.max(b[0] + 12 * u, Math.min(b[0] + b[2] - 12 * u, cx + d * s * 0.95)), y0 = cy - s * 0.08; ctx.strokeStyle = BP_BLUE; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.moveTo(x1 - d * 14 * u, y0 - 10 * u); ctx.lineTo(x1, y0); ctx.lineTo(x1 - d * 14 * u, y0 + 10 * u); ctx.stroke(); ctx.strokeStyle = BP_BLACK; }
      const rw = Math.min(b[2] * 0.44, s * 1.15), sy = cy + s * 0.72 + rw * 0.42;
      ctx.beginPath(); ctx.ellipse(cx, sy, rw, rw * 0.42, 0, Math.PI, 0); ctx.stroke();
      return Math.min(0.62, (sy - b[1]) / b[3]);
    };
    // a light sketch of what stands in a box, so the plan can be read at a glance
    const sketch = (b, kind, from = 0.42) => {
      const x = b[0] + b[2] / 2, y0 = b[1] + b[3] * from, h0 = b[3] * (0.96 - from), s = Math.min(b[2] * 0.8, h0); if (s < 60 * u) return;
      ctx.save(); ctx.strokeStyle = BP_BLUE; ctx.globalAlpha = 0.55; ctx.lineWidth = 3 * u; ctx.beginPath(); const yb = y0 + h0;
      if (kind === 'site') { const w = s * 0.95, t = yb - s * 0.62; ctx.moveTo(x - w / 2, yb); ctx.lineTo(x - w / 2, t); ctx.lineTo(x, yb - s); ctx.lineTo(x + w / 2, t); ctx.lineTo(x + w / 2, yb); ctx.moveTo(x - w / 2, t); ctx.lineTo(x + w / 2, t); [-0.28, 0, 0.28].forEach(k => { ctx.moveTo(x + w * k, t); ctx.lineTo(x + w * k, yb); }); }
      else if (['inscription', 'book', 'artifact'].includes(kind)) { const w = s * 0.8; ctx.roundRect(x - w / 2, yb - s, w, s, s * 0.12); if (kind !== 'artifact') [0.25, 0.42, 0.59, 0.76].forEach(k => { ctx.moveTo(x - w * 0.34, yb - s + s * k); ctx.lineTo(x + w * 0.34, yb - s + s * k); }); else { ctx.moveTo(x + w * 0.28, yb - s * 0.5); ctx.ellipse(x, yb - s * 0.5, w * 0.28, s * 0.3, 0, 0, Math.PI * 2); } }
      else { const r = s * 0.25; ctx.ellipse(x, yb - s * 0.6, r * 0.82, r, 0, 0, Math.PI * 2); ctx.moveTo(x + r * 0.34, yb - s * 0.6 - r * 1.2); ctx.arc(x, yb - s * 0.6 - r * 1.2, r * 0.34, 0, Math.PI * 2); ctx.moveTo(x - s * 0.44, yb); ctx.quadraticCurveTo(x - s * 0.42, yb - s * 0.3, x - r * 0.45, yb - s * 0.33); ctx.moveTo(x + s * 0.44, yb); ctx.quadraticCurveTo(x + s * 0.42, yb - s * 0.3, x + r * 0.45, yb - s * 0.33); }
      ctx.stroke(); ctx.restore();
    };
    const put = (n) => n ? `Insert IMAGE ${n} here` : '';
    // background
    ctx.strokeStyle = BP_BLACK; ctx.lineWidth = 6 * u; ctx.strokeRect(3 * u, 3 * u, W - 6 * u, H - 6 * u);
    // hero
    const h = px(l.hero), tilted = l.tilt && !L.heroPerson;
    ctx.save();
    if (tilted) { ctx.translate(h[0] + h[2] / 2, h[1] + h[3] / 2); ctx.rotate(l.tilt * Math.PI / 180); ctx.scale(0.955, 0.955); ctx.translate(-h[0] - h[2] / 2, -h[1] - h[3] / 2); }
    const plate = (k, b) => { if (!plan.plates?.includes(k)) return null; ctx.fillStyle = '#FF00FF'; ctx.fillRect(b[0], b[1], b[2], b[3]); return ['PHOTO PLATE: keep this box flat magenta', `the app puts IMAGE ${slots[k]} here`]; };
    const hp = plate('hero', h); stroke(h, 8 * u);
    note(h, L.heroTag || (L.heroPerson ? '[MAIN: PERSON]' : '[MAIN]'), hp || [put(slots.hero), ...L.hero], { from: L.heroPerson ? person(h, slots.hostAt === 'hero' ? L.pose?.toward : '') : 0, ...(hp ? { ink: BP_BLACK } : {}) });
    ctx.restore();
    if (l.second) { const b = px(l.second), sp = plate('second', b); stroke(b, 6 * u); note(b, L.secondTag || (L.secondPerson ? '[SECOND: PERSON]' : '[SECOND POINT]'), sp || [put(slots.second), ...L.second], { from: L.secondPerson && b[3] > H * 0.3 ? person(b, slots.hostAt === 'second' ? L.pose?.toward : '') : 0, max: 22, ...(sp ? { ink: BP_BLACK } : {}) }); }
    l.inset.forEach((r, i) => { const b = px(r); stroke(b, 4 * u); note(b, `[CARD ${i + 1}]`, [put(slots.inset[i]), 'whole photo, unchanged'], { max: 20 }); });
    if (l.cells) [l.hero, l.second].forEach(r => { const b = px(r), cw = b[2] / l.cells; ctx.lineWidth = 4 * u; (L.cells || []).slice(0, l.cells).forEach((t, i) => note([b[0] + cw * i, b[1] + b[3] * 0.44, cw, b[3] * 0.56], '', [`${i + 1}: ${t}`], { max: 19 })); ctx.strokeStyle = BP_BLACK; for (let i = 1; i < l.cells; i++) { ctx.beginPath(); ctx.moveTo(b[0] + b[2] * i / l.cells, b[1] + b[3] * 0.44); ctx.lineTo(b[0] + b[2] * i / l.cells, b[1] + b[3]); ctx.stroke(); } });
    if (l.seam) { // one head over both halves
      const a = px(l.hero), c2 = px(l.second), x = Math.max(a[0], c2[0]), r = Math.min(a[2] * 0.72, a[3] * 0.26), cy = a[1] + a[3] * 0.66;
      ctx.lineWidth = 4 * u; ctx.beginPath(); ctx.ellipse(x, cy, r, r * 1.22, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); [-0.42, 0.42].forEach(k => { ctx.moveTo(x + r * k + r * 0.16, cy - r * 0.2); ctx.ellipse(x + r * k, cy - r * 0.2, r * 0.16, r * 0.08, 0, 0, Math.PI * 2); }); ctx.stroke();
    }
    if (l.mode === 's' && !l.cells && !l.seam && !plan.plates?.length && slots.hero) { sketch(px(l.hero), L.kinds?.[0]); if (l.second && ['twin', 'trace'].includes(l.family)) sketch(px(l.second), L.kinds?.[1]); }
    if (l.link) { const a = px(l.second), c2 = px(l.hero), ltr = a[0] < c2[0], ex = ltr ? a[0] + a[2] * 0.7 : a[0] + a[2] * 0.3, ey = a[1] + a[3] * 0.72, rr = Math.min(a[2], a[3]) * 0.12; ctx.lineWidth = 4 * u; ctx.beginPath(); ctx.arc(ex, ey, rr, 0, Math.PI * 2); ctx.moveTo(ex + (ltr ? rr : -rr), ey); ctx.lineTo(ltr ? c2[0] : c2[0] + c2[2], ey - a[3] * 0.1); ctx.stroke(); }
    if (l.torn) { const b = px(l.second); ctx.lineWidth = 4 * u; ctx.beginPath(); const y = b[1] + b[3] * 0.82; ctx.moveTo(b[0], y); for (let i = 1; i <= 8; i++) ctx.lineTo(b[0] + b[2] * i / 8, y + (i % 2 ? -1 : 1) * b[3] * 0.035); ctx.stroke(); }
    if (l.arrow && l.mode === 's' && l.second) {
      const a = px(l.hero), c2 = px(l.second), L0 = a[0] < c2[0] ? a : c2, R0 = a[0] < c2[0] ? c2 : a, over = l.host && l.host[0] > Math.min(l.hero[0], l.second[0]) && l.host[0] < Math.max(l.hero[0], l.second[0]);
      const y = over ? a[1] + 16 * u : a[1] + a[3] * 0.5, x1 = L0[0] + L0[2] + 6 * u, x2 = R0[0] - 6 * u, fromL = plan.els?.from ? (plan.els.from === 'hero') === (L0 === a) : null, hd = (x, d) => { ctx.moveTo(x - d * 24 * u, y - 16 * u); ctx.lineTo(x, y); ctx.lineTo(x - d * 24 * u, y + 16 * u); };
      if (!over) { ctx.lineWidth = 8 * u; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); if (fromL !== false) hd(x2, 1); if (fromL !== true) hd(x1, -1); ctx.stroke(); }
    }
    // the presenter: figure, the way he faces, where he looks
    if (l.host) { const b = px(l.host); stroke(b, 7 * u); const P = L.pose; note(b, '[PRESENTER]', [put(slots.host), ...(L.hostNote || [])], { from: person(b, P?.toward), max: 21 }); }
    // headline, in the real font and at the real size
    const t = px(l.text); stroke(t, 6 * u);
    if (plan.overlay) note(t, '[HEADLINE AREA]', ['Keep this area calm and dark, no text; the headline is added later']);
    else {
      const f = plan.fonts, letter = plan.fit.target / 100 * H, fontPx = (txt, fam, w, hgt) => { ctx.font = `${w} 100px "${fam}", "Noto Sans Devanagari", sans-serif`; const a = ctx.measureText(hasDeva(txt) ? 'क' : 'H').actualBoundingBoxAscent; return hgt / (a || 62) * 100; };
      ctx.textBaseline = 'alphabetic'; ctx.fillStyle = BP_BLUE;
      const pad = 0.03 * t[2], line = (txt, fam, w, hgt, y) => { let s = fontPx(txt, fam, w, hgt); ctx.font = `${w} ${s}px "${fam}", "Noto Sans Devanagari", sans-serif`; const q = `“${txt}”`; const mw = ctx.measureText(q).width; if (mw > t[2] - pad * 2) { s *= (t[2] - pad * 2) / mw; ctx.font = `${w} ${s}px "${fam}", "Noto Sans Devanagari", sans-serif`; } ctx.fillText(q, t[0] + pad, y); };
      const y1 = t[1] + (t[3] - letter * plan.fit.tallAll) / 2 + letter * plan.fit.up; // the whole block, matras included, sits in the middle
      line(plan.h1, f.f1, f.w1, letter, y1);
      if (plan.h2) line(plan.h2, f.f2, f.w2, letter * 0.8, y1 + letter * plan.fit.step);
      ctx.textBaseline = 'top'; const s = 19 * u, ty = t[1] - s * 0.6;
      // the tag sits on the box line, so it never touches the letters
      ctx.font = F(s, 700); const tw = ctx.measureText('[HEADLINE] ').width; ctx.font = F(s); const lw = Math.min(ctx.measureText(L.headline).width, t[2] - tw - 60 * u);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(t[0] + 22 * u, ty - 2 * u, tw + lw + 12 * u, s * 1.35);
      ctx.fillStyle = BP_BLACK; ctx.font = F(s, 700); ctx.fillText('[HEADLINE]', t[0] + 28 * u, ty);
      ctx.fillStyle = BP_BLUE; ctx.font = F(s); ctx.fillText(L.headline, t[0] + 28 * u + tw, ty, lw);
    }
    if (l.divider) { const x = l.divider * W / 100, y0 = Math.min(l.hero[1], l.second?.[1] ?? 100) * H / 100, y1 = (l.hero[1] + l.hero[3]) * H / 100; if (!l.inset.some(b => b[0] < l.divider && b[0] + b[2] > l.divider)) { ctx.strokeStyle = BP_BLACK; ctx.lineWidth = 5 * u; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke(); } }
    if (l.arrow && l.mode !== 's' && l.second && !L.heroPerson) {
      const a = px(l.second), ltr = a[0] < h[0], sameRow = frame === 'wide', col = l.inset.length ? null : 1;
      if (sameRow && col) {
        const x1 = ltr ? a[0] + a[2] + 4 * u : a[0] - 4 * u, x2 = ltr ? h[0] + h[2] * 0.03 : h[0] + h[2] * 0.97, y = Math.max(a[1], h[1]) + Math.min(a[3], h[3]) * 0.5, d = ltr ? -1 : 1;
        ctx.strokeStyle = BP_BLACK; ctx.lineWidth = 6 * u; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.moveTo(x2 + d * 16 * u, y - 12 * u); ctx.lineTo(x2, y); ctx.lineTo(x2 + d * 16 * u, y + 12 * u); ctx.stroke();
      }
    }
    // empty corner(s)
    const keep = (r, txt) => { const b = px(r); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(b[0] + 4 * u, b[1] + 4 * u, b[2] - 8 * u, b[3] - 8 * u); ctx.strokeStyle = BP_BLACK; ctx.lineWidth = 3 * u; ctx.setLineDash([10 * u, 8 * u]); ctx.strokeRect(b[0] + 4 * u, b[1] + 4 * u, b[2] - 8 * u, b[3] - 8 * u); ctx.setLineDash([]); note(b, '', [txt], { max: 19 }); };
    if (frame === 'tall') { keep([0, 0, 100, 12], 'KEEP EMPTY: background only'); keep([0, 80, 100, 20], `KEEP EMPTY: background only. ${L.back}`); }
    else {
      keep([85.5, 82.5, 13, 16], 'KEEP EMPTY: time stamp');
      // the background note goes into the widest free strip at the bottom or top edge
      const free = [[1.2, 95.2, 82, 3.9], [1.2, 0.9, 96, 3.8]].find(r => ![l.text, l.hero, l.second, l.host, ...l.inset].filter(Boolean).some(b => bpInter(b, r) > 0.05));
      const b = px(free || [1.2, 95.2, 82, 3.9]);
      let s = b[3] * 0.78; const tag = '[BACKGROUND] ', full = [put(slots.back), L.back].filter(Boolean).join(': ');
      for (; s > 9 * u; s -= 0.5 * u) { ctx.font = F(s, 700); if (ctx.measureText(tag + full).width <= b[2] - 12 * u) break; }
      ctx.textBaseline = 'middle'; ctx.font = F(s, 700); ctx.fillStyle = BP_BLACK; ctx.fillText(tag, b[0] + 6 * u, b[1] + b[3] / 2); const tw = ctx.measureText(tag).width;
      ctx.fillStyle = BP_BLUE; ctx.font = F(s); ctx.fillText(full, b[0] + 6 * u + tw, b[1] + b[3] / 2, b[2] - tw - 12 * u);
    }
    return c.toDataURL('image/png');
  } catch (e) { console.warn('blueprint', e); return null; }
}
async function dataUrlToPngBlob(d) { const r = await fetch(d); return r.blob(); }

// ---------- Follow-up prompt: pasted into the SAME chat after the first picture ----------
function thumbRefinePrompt(vr, tl) {
  const plan = BP_CACHE[vr.id], imgs = thumbSendImages(tl, vr);
  const faces = imgs.map((x, i) => x.kind === 'host' || x.kind === 'chart' || x.kind === 'opponent' || x.role === 'me' || x.role === 'target' ? `IMAGE ${i + 1}` : '').filter(Boolean);
  const photos = imgs.map((x, i) => x.kind === 'photo' && x.role === 'topic' ? `IMAGE ${i + 1}` : '').filter(Boolean);
  const pair = thumbColorPair(tl, (tl.concepts || []).find(c => c.layoutId === vr.layoutId)?.palette);
  const fx = tl.refine && tl.refine.topic === thumbTopicKey(tl) ? (tl.refine.byVar?.[vr.id] || []) : [];
  const head = [plan?.h1 || vr.hook1, plan ? plan.h2 : vr.hook2].filter(Boolean).map(t => `"${t}"`).join(' / ');
  return `Edit the thumbnail you just made. Keep the same layout, the same place and size of every element, the same background idea and the same picture size. Change only these points:
${[
    faces.length ? `FACE: compare every face with the attached photo (${faces.join(', ')}) and correct it until it is clearly the same person: face shape, eyes, nose, lips, hairline, beard, glasses, age and skin tone. Keep the pose.` : '',
    plan?.labels?.pose ? `PRESENTER: body and head turned ${plan.labels.pose.dir}; ${plan.labels.pose.eyes}; expression: ${plan.labels.pose.face}. ${HOST_NEVER}.` : '',
    'HANDS AND BODY: natural hands with five fingers each, correct joints and arm length; hide a hand behind the object if it cannot be made right.',
    `COLOUR: ${pair ? `move the background and clothes toward ${pair.words}` : 'make the background or clothes colour the opposite of the main colour'}, so the main subject stands out at once. Do not recolour attached photos or logos.`,
    photos.length ? `PHOTOS: ${photos.join(', ')} must look exactly like the attached originals, all visible.` : '',
    thumbTextMode(tl) === 'overlay' ? 'TEXT: no letters anywhere.' : `HEADLINE: exactly ${head}, every matra correct, no other text anywhere.`,
    'CLEAN: no black guide boxes, no blue instruction text and no bracket labels in the picture.',
    ...fx
  ].filter(Boolean).map((t, i) => `${i + 1}. ${t}`).join('\n')}
Give one finished image only.`;
}
