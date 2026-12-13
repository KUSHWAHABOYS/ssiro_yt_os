// ============================================================================
// 2D VISUAL CONCEPT MOCKUP CANVAS + WIKIMEDIA FREE PHOTO FINDER
// ============================================================================
function inferLayoutSpecFromPrompt(promptText = '', fmtId = 'documentary', intentId = 'auto', sc = 'A', customSpec = null) {
  if (customSpec && customSpec.mode) return customSpec;
  const p = String(promptText || '').toLowerCase();
  const isTribute = intentId === 'tribute';
  const isExposing = intentId === 'exposing' || /\b(exposing|exposed|fake|scam|lie|myth|पर्दाफाश|झूठ)\b/i.test(p);
  const isPodcast = fmtId === 'podcast' || /\b(podcast|mic|microphone|interview|host.*guest|studio)\b/i.test(p);
  const isExplainer = fmtId === 'explainer' || /\b(explainer|diagram|timeline|map|infographic|breakdown|chart|step)\b/i.test(p);
  const isDebate = fmtId === 'debate' || intentId === 'debate' || /\b(split|diagonal|vs\b|face-off|opposing|clash)\b/i.test(p);

  let mode = sc === 'B' ? 'split_diagonal' : (sc === 'C' ? 'imax_depth' : 'spotlight_hero');
  if (isPodcast) mode = 'podcast_desk';
  else if (isExplainer) mode = 'explainer_diagram';
  else if (isExposing) mode = 'exposing_red_alert';
  else if (isDebate) mode = 'split_diagonal';

  const textSide = /\b(text on right|right-aligned text|headline right)\b/i.test(p) ? 'right'
    : /\b(bottom scrim|text at bottom|lower third)\b/i.test(p) ? 'bottom'
    : /\b(top headline|upper text)\b/i.test(p) ? 'top' : 'left';
  const subjectSide = textSide === 'right' ? 'left' : (mode === 'split_diagonal' || mode === 'podcast_desk' ? 'dual' : 'right');

  const bgPalette = isTribute ? ['#1c1405', '#3b2808']
    : isExposing ? ['#1a0509', '#2b0912']
    : isPodcast ? ['#0b0f19', '#1f162e']
    : isExplainer ? ['#061622', '#0e2d3f']
    : ['#071020', '#12223d'];

  const accent = isTribute ? '#FFD700' : isExposing ? '#EF4444' : isPodcast ? '#F59E0B' : isExplainer ? '#00D4FF' : '#FFD700';
  const badge = isExposing ? 'EXPOSED' : isPodcast ? 'PODCAST' : isDebate ? 'VS' : isExplainer ? 'EXPLAINER' : (sc === 'C' ? 'IMAX 3D' : '');

  return { mode, textSide, subjectSide, bgPalette, accent, depth3d: true, badge };
}

function draw3DPerspectiveCard(ctx, img, x, y, w, h, tilt = 0, accent = '#FFD700') {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  if (tilt) ctx.transform(1, tilt, 0, 1, 0, 0);
  // 3D depth shadow
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = 8;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#0b1220';
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 14); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
  if (img) {
    ctx.save();
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 14); ctx.clip();
    const scF = Math.max(w / img.width, h / img.height);
    ctx.drawImage(img, (-img.width * scF) / 2, (-img.height * scF) / 2, img.width * scF, img.height * scF);
    ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 14); ctx.fill();
  }
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 14); ctx.stroke();
  ctx.restore();
}

function drawVariant2DCanvas(vr, tl) {
  const canvas = document.getElementById(`var2dCanvas_${vr.id}`);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const fontFam = getThumbFontName(state.thumbLab).replace(' Bold', '').split('/')[0].trim();
  const intent = getEffectiveThumbIntent(tl.manualTitle || '', tl.docText || '', tl);
  const sc = (vr.shortCode || vr.id || 'A').toUpperCase();
  const spec = inferLayoutSpecFromPrompt(vr.prompt || vr.angle, tl.formatId, intent.id, sc, vr.layoutSpec);

  const drawScene = async (img1, img2) => {
    try { if (document.fonts?.ready) await document.fonts.ready; } catch (e) {}
    ctx.clearRect(0, 0, W, H);
    const isVert = H > W;

    // 3D Atmospheric Background + Volumetric Depth Grid
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, spec.bgPalette[0]);
    g.addColorStop(1, spec.bgPalette[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Subtle 3D perspective floor grid / volumetric glow
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const y = H * 0.55 + i * (H * 0.08);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    const rad = ctx.createRadialGradient(W * 0.65, H * 0.42, 18, W * 0.65, H * 0.42, W * 0.6);
    rad.addColorStop(0, `${spec.accent}33`);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    if (spec.mode === 'split_diagonal' || spec.mode === 'exposing_red_alert') {
      ctx.fillStyle = spec.mode === 'exposing_red_alert' ? 'rgba(239,68,68,0.16)' : 'rgba(16,185,129,0.14)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * 0.54, 0); ctx.lineTo(W * 0.44, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
      if (img1) draw3DPerspectiveCard(ctx, img1, 16, 20, Math.round(W * 0.42), isVert ? Math.round(H * 0.34) : Math.round(H * 0.66), -0.02, spec.accent);
      if (img2 || img1) draw3DPerspectiveCard(ctx, img2 || img1, Math.round(W * 0.53), 20, Math.round(W * 0.42), isVert ? Math.round(H * 0.34) : Math.round(H * 0.66), 0.02, '#FFFFFF');
      ctx.strokeStyle = spec.accent; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(W * 0.54, 0); ctx.lineTo(W * 0.44, H); ctx.stroke();
      if (spec.badge) {
        ctx.fillStyle = '#E63946'; ctx.beginPath(); ctx.roundRect(W * 0.49 - 38, H * 0.36, 76, 28, 14); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 12px Inter, sans-serif';
        ctx.fillText(spec.badge, W * 0.49 - (spec.badge.length * 3.5), H * 0.36 + 18);
      }
      const scrimY = isVert ? Math.round(H * 0.56) : H - 94;
      ctx.fillStyle = 'rgba(7,12,24,0.88)'; ctx.fillRect(0, scrimY, W, 94);
      ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 10;
      ctx.fillStyle = '#FFD700'; ctx.font = `bold ${isVert ? 26 : 32}px "${fontFam}", "Noto Sans Devanagari", sans-serif`;
      ctx.fillText(String(vr.hook1 || '').slice(0, 22), 20, scrimY + 38);
      if (vr.hook2) {
        ctx.fillStyle = '#FFFFFF'; ctx.font = `bold ${isVert ? 24 : 28}px "${fontFam}", "Noto Sans Devanagari", sans-serif`;
        ctx.fillText(String(vr.hook2 || '').slice(0, 22), 20, scrimY + 74);
      }
      ctx.shadowBlur = 0;
    } else if (spec.mode === 'podcast_desk') {
      // 3D Podcast Studio Framing (Host + Guest + Mic silhouettes + Top/Bottom Hook)
      draw3DPerspectiveCard(ctx, img1, 18, isVert ? Math.round(H * 0.24) : 44, Math.round(W * 0.44), isVert ? Math.round(H * 0.32) : Math.round(H * 0.62), -0.015, '#F59E0B');
      draw3DPerspectiveCard(ctx, img2 || img1, Math.round(W * 0.53), isVert ? Math.round(H * 0.24) : 44, Math.round(W * 0.44), isVert ? Math.round(H * 0.32) : Math.round(H * 0.62), 0.015, '#00D4FF');
      // Studio Mic indicators
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.roundRect(W * 0.24 - 8, H - 56, 16, 26, 8); ctx.fill();
      ctx.beginPath(); ctx.roundRect(W * 0.75 - 8, H - 56, 16, 26, 8); ctx.fill();
      ctx.fillStyle = 'rgba(7,10,18,0.86)'; ctx.fillRect(0, H - 82, W, 82);
      ctx.fillStyle = '#FFD700'; ctx.font = `bold ${isVert ? 26 : 32}px "${fontFam}", "Noto Sans Devanagari", sans-serif`;
      ctx.fillText(String(vr.hook1 || '').slice(0, 22), 20, H - 46);
      if (vr.hook2) {
        ctx.fillStyle = '#FFFFFF'; ctx.font = `bold ${isVert ? 22 : 27}px "${fontFam}", "Noto Sans Devanagari", sans-serif`;
        ctx.fillText(String(vr.hook2 || '').slice(0, 22), 20, H - 16);
      }
    } else if (spec.mode === 'explainer_diagram') {
      // 3D Explainer Floating Board + Evidence Arrow
      const cardX = spec.textSide === 'right' ? 20 : Math.round(W * 0.48);
      draw3DPerspectiveCard(ctx, img1, cardX, isVert ? Math.round(H * 0.18) : 34, isVert ? W - 40 : Math.round(W * 0.48), isVert ? Math.round(H * 0.34) : Math.round(H * 0.74), -0.025, '#00D4FF');
      if (img2) draw3DPerspectiveCard(ctx, img2, cardX + 18, isVert ? Math.round(H * 0.40) : Math.round(H * 0.56), Math.round(W * 0.20), Math.round(H * 0.28), 0.03, '#FFD700');
      const tx = spec.textSide === 'right' ? Math.round(W * 0.54) : 24;
      ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 12;
      ctx.fillStyle = '#00D4FF'; ctx.font = 'bold 11px Inter, sans-serif';
      ctx.fillText('3D EXPLAINER BLUEPRINT', tx, isVert ? Math.round(H * 0.58) : Math.round(H * 0.28));
      ctx.fillStyle = '#FFD700'; ctx.font = `bold ${isVert ? 28 : 38}px "${fontFam}", "Noto Sans Devanagari", sans-serif`;
      ctx.fillText(String(vr.hook1 || '').slice(0, 17), tx, isVert ? Math.round(H * 0.67) : Math.round(H * 0.46));
      if (vr.hook2) {
        ctx.fillStyle = '#FFFFFF'; ctx.font = `bold ${isVert ? 26 : 34}px "${fontFam}", "Noto Sans Devanagari", sans-serif`;
        ctx.fillText(String(vr.hook2 || '').slice(0, 17), tx, isVert ? Math.round(H * 0.76) : Math.round(H * 0.62));
      }
      ctx.shadowBlur = 0;
    } else {
      // Spotlight Hero / IMAX 3D Depth
      const ix = spec.textSide === 'right' ? 22 : Math.round(W * 0.48);
      const iw = isVert ? W - 44 : Math.round(W * 0.48);
      const ih = isVert ? Math.round(H * 0.34) : Math.round(H * 0.80);
      draw3DPerspectiveCard(ctx, img1, ix, isVert ? Math.round(H * 0.19) : 24, iw, ih, spec.mode === 'imax_depth' ? 0.02 : -0.02, spec.accent);
      if (img2) draw3DPerspectiveCard(ctx, img2, ix - 14, Math.round(H * 0.56), Math.round(W * 0.20), Math.round(H * 0.28), -0.03, '#FFFFFF');
      const tx = spec.textSide === 'right' ? Math.round(W * 0.54) : 24;
      const textY1 = isVert ? Math.round(H * 0.62) : Math.round(H * 0.42);
      const textY2 = isVert ? Math.round(H * 0.71) : Math.round(H * 0.58);
      ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 12;
      ctx.fillStyle = '#FFD700';
      ctx.font = `bold ${isVert ? 30 : 40}px "${fontFam}", "Noto Sans Devanagari", sans-serif`;
      ctx.fillText(String(vr.hook1 || '').slice(0, 18), tx, textY1);
      if (vr.hook2) {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `bold ${isVert ? 28 : 36}px "${fontFam}", "Noto Sans Devanagari", sans-serif`;
        ctx.fillText(String(vr.hook2 || '').slice(0, 18), tx, textY2);
      }
      ctx.shadowBlur = 0;
    }

    ctx.fillStyle = 'rgba(7,16,32,0.88)'; ctx.fillRect(14, 12, 210, 22);
    ctx.fillStyle = spec.accent; ctx.font = 'bold 10px Inter, sans-serif';
    ctx.fillText(`VAR ${sc} • ${spec.mode.replace(/_/g, ' ').toUpperCase()}`, 20, 27);
    ctx.fillStyle = 'rgba(0,0,0,0.88)'; ctx.fillRect(W - 82, H - 32, 68, 20);
    ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 11px monospace'; ctx.fillText('18:42', W - 64, H - 18);
  };

  const rawSrc1 = (spec.subjectSide === 'dual') ? (tl.hostPhoto || tl.selectedWikiUrls[0]) : (tl.selectedWikiUrls[0] || tl.hostPhoto);
  const rawSrc2 = (spec.subjectSide === 'dual') ? (tl.opponentPhoto || tl.selectedWikiUrls[1] || tl.selectedWikiUrls[0]) : (tl.selectedWikiUrls[1] || null);
  const loadSafeImg = async (src) => {
    if (!src) return null;
    const cached = String(src).startsWith('data:image/') ? src : (tl.wikiDataUrlCache?.[src] || await urlToCompressedDataUrl(src, 800));
    const loadSrc = cached || src;
    return new Promise((res) => {
      const i = new Image();
      if (!String(loadSrc).startsWith('data:')) i.crossOrigin = 'anonymous';
      i.onload = () => res(i);
      i.onerror = () => res(null);
      i.src = loadSrc;
    });
  };
  Promise.all([loadSafeImg(rawSrc1), loadSafeImg(rawSrc2)]).then(([i1, i2]) => drawScene(i1, i2));
}

const PHOTO_CATEGORY_HINTS = {
  all: '',
  sculpture: 'sculpture statue stone carving',
  portrait: 'portrait historical face statue',
  monument: 'monument temple ruins architecture',
  manuscript: 'ancient manuscript inscription artifact',
  scene: 'cinematic landscape scenery background'
};

function isValidPhotoMimeOrExt(url = '', mime = '') {
  const u = String(url || '').toLowerCase();
  const m = String(mime || '').toLowerCase();
  if (/(\.svg|\.tif|\.tiff|\.pdf|\.djvu|\.ogg|\.ogv|\.webm|\.mp4)(\?|$)/i.test(u)) return false;
  if (m && (m.includes('svg') || m.includes('tiff') || m.includes('pdf') || m.includes('djvu'))) return false;
  return !m || m.startsWith('image/');
}

// ---- photo relevance helpers (0 tokens) ----
const PHOTO_JUNK_RE = /\b(logo|map|maps|locator|flag|icon|coat of arms|emblem|signature|diagram|chart|graph|infographic|banner|screenshot|clipart|seal of|wordmark|svg|pictogram|qr)\b/i;
const PHOTO_STOP = new Set('the of and in on at to a an for with from by is was are old ancient image photo picture statue sculpture temple museum india indian hindi video full real true story history'.split(' '));
function photoTokens(text = '') {
  return [...new Set(String(text || '').toLowerCase().split(/[^a-z0-9\u0900-\u097f]+/).filter(w => w.length > 2 && !PHOTO_STOP.has(w)))];
}
function photoRelScore(title = '', coreTok = [], extraTok = []) {
  const t = String(title || '').toLowerCase();
  const core = coreTok.reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0);
  const extra = extraTok.reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0);
  return { core, score: core * 2 + extra };
}
// Main image of the exact Wikipedia article for each subject (person, book, site, inscription) — most reliable source
async function fetchWikiArticleLeadImages(names = [], lang = 'en') {
  const list = [...new Set(names.map(n => String(n || '').trim()).filter(Boolean))].slice(0, 5);
  if (!list.length) return [];
  try {
    const r = await fetch(`https://${lang}.wikipedia.org/w/api.php?origin=*&action=query&redirects=1&titles=${encodeURIComponent(list.join('|'))}&prop=pageimages|pageprops&piprop=thumbnail&pithumbsize=960&format=json`);
    if (!r.ok) return [];
    const d = await r.json();
    return Object.values(d?.query?.pages || {})
      .filter(p => p?.thumbnail?.source && !(p.pageprops && 'disambiguation' in p.pageprops) && (p.thumbnail.width || 0) >= 240)
      .map(p => ({ url: p.thumbnail.source, title: p.title, source: lang === 'hi' ? 'Hindi Wiki article' : 'Wikipedia article' }));
  } catch (e) { return []; }
}

// ---- Entity-aware photo search (0 AI tokens) ----
// 1) work out WHICH real thing the user asked for (Buddha -> "Gautama Buddha" article, अशोक -> "Ashoka")
// 2) take photos only from that thing's own Wikipedia article, its Commons category and Commons files named after it
// (the old full-text search matched any file that merely mentioned the word -> random pictures)
const PHOTO_FILE_JUNK_RE = /(^|[\s_\-(.,])(map|maps|locator|location map|flag|logo|icon|coat of arms|emblem|seal|signature|diagram|chart|graph|infographic|banner|screenshot|clipart|wordmark|pictogram|symbol|timeline|family tree|qr|stamp|postage|banknote|disambig|edit-clear|question book|wiktionary|wikisource|wikiquote|commons-logo)([\s_\-).,]|$)/i;
const HI_ENTITY_MAP = [
  [/बुद्ध|तथागत/, 'Gautama Buddha'], [/अशोक/, 'Ashoka'], [/चाणक्य|कौटिल्य/, 'Chanakya'], [/चन्द्रगुप्त\s*मौर्य|चंद्रगुप्त\s*मौर्य/, 'Chandragupta Maurya'],
  [/समुद्रगुप्त/, 'Samudragupta'], [/पुष्यमित्र/, 'Pushyamitra Shunga'], [/कनिष्क/, 'Kanishka'], [/हर्षवर्धन|हर्षवर्द्धन/, 'Harsha'],
  [/महावीर/, 'Mahavira'], [/कबीर/, 'Kabir'], [/अम्बेडकर|अंबेडकर|आंबेडकर/, 'B. R. Ambedkar'], [/शंकराचार्य/, 'Adi Shankara'],
  [/शिवाजी/, 'Shivaji'], [/महाराणा\s*प्रताप/, 'Maharana Pratap'], [/अकबर/, 'Akbar'], [/पाणिनि/, 'Pāṇini'], [/पतंजलि/, 'Patanjali'],
  [/वाल्मीकि/, 'Valmiki'], [/वेदव्यास|व्यास/, 'Vyasa'], [/नालंदा/, 'Nalanda'], [/सांची|साँची/, 'Sanchi'], [/सारनाथ/, 'Sarnath'],
  [/बोधगया|बोध\s*गया/, 'Bodh Gaya'], [/अजंता/, 'Ajanta Caves'], [/एलोरा/, 'Ellora Caves'], [/हड़प्पा|हड़प्पा/, 'Harappa'], [/मोहनजोदड़ो|मोहनजोदड़ो/, 'Mohenjo-daro']
];
const photoEnc = encodeURIComponent;
async function photoJson(url, ms = 8000) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), ms);
  try { const r = await fetch(url, { signal: ctrl.signal }); return r.ok ? await r.json() : null; } catch (e) { return null; } finally { clearTimeout(tid); }
}
const wikiApiQ = (lang, q) => photoJson(`https://${lang}.wikipedia.org/w/api.php?origin=*&format=json&formatversion=2&${q}`);
const commonsApiQ = (q) => photoJson(`https://commons.wikimedia.org/w/api.php?origin=*&format=json&formatversion=2&${q}`);
const cleanPhotoFileName = (t = '') => String(t || '').replace(/^File:/i, '').replace(/\.[a-z0-9]{3,4}$/i, '').replace(/_/g, ' ').trim();

// One part of the request -> one real subject {name, lang, label}
async function resolveOnePhotoSubject(part, kind = '') {
  const label = String(part || '').trim();
  if (!label) return null;
  const isHi = /[ऀ-ॿ]/.test(label);
  const pick = (pages = []) => pages.filter(p => p && !p.missing && !(p.pageprops && 'disambiguation' in p.pageprops)).sort((a, b) => (a.index || 0) - (b.index || 0))[0] || null;
  if (isHi) {
    const mapped = HI_ENTITY_MAP.find(([re]) => re.test(label));
    if (mapped) return { name: mapped[1], lang: 'en', label, kind };
    const d = await wikiApiQ('hi', `action=query&generator=search&gsrsearch=${photoEnc(label)}&gsrlimit=3&prop=langlinks|pageprops&lllang=en&ppprop=disambiguation`);
    const pages = d?.query?.pages || [];
    const withEn = pick(pages.filter(p => p.langlinks?.[0]?.title));
    if (withEn) return { name: withEn.langlinks[0].title, lang: 'en', label, kind };
    const hiOnly = pick(pages);
    return hiOnly ? { name: hiOnly.title, lang: 'hi', label, kind } : null;
  }
  const exact = await wikiApiQ('en', `action=query&redirects=1&titles=${photoEnc(label)}&prop=pageprops&ppprop=disambiguation`);
  const ex = pick(exact?.query?.pages || []);
  if (ex) return { name: ex.title, lang: 'en', label, kind };
  const s = await wikiApiQ('en', `action=query&generator=search&gsrsearch=${photoEnc(label)}&gsrlimit=4&prop=pageprops&ppprop=disambiguation`);
  const hit = pick(s?.query?.pages || []);
  return hit ? { name: hit.title, lang: 'en', label, kind } : null;
}
// "Buddha, Ashoka" / "बुद्ध और अशोक" / [{name,kind}] -> unique real subjects (max 4)
async function resolvePhotoSubjects(input) {
  const parts = Array.isArray(input)
    ? input.map(x => (typeof x === 'string' ? { name: x, kind: '' } : { name: String(x?.name || ''), kind: String(x?.kind || '') }))
    : String(input || '').split(/\s*(?:,|\||;|\+|\/|\bvs\.?\s|\bversus\b|\sऔर\s|\sबनाम\s|\sएवं\s)\s*/i).map(name => ({ name, kind: '' }));
  const list = parts.map(p => ({ ...p, name: p.name.trim() })).filter(p => p.name.length > 1).slice(0, 4);
  const res = await Promise.all(list.map(p => resolveOnePhotoSubject(p.name, p.kind).catch(() => null)));
  const out = [];
  res.forEach((r, i) => {
    const s = r || { name: list[i].name, lang: /[ऀ-ॿ]/.test(list[i].name) ? 'hi' : 'en', label: list[i].name, kind: list[i].kind, unresolved: true };
    if (!out.some(o => o.name.toLowerCase() === s.name.toLowerCase())) out.push(s);
  });
  return out;
}
// All usable photos of ONE subject, best first
async function collectSubjectPhotos(subj, hintTok = []) {
  const lang = subj.lang || 'en';
  const nameTok = photoTokens(`${subj.name} ${subj.label && !/[ऀ-ॿ]/.test(subj.label) ? subj.label : ''}`);
  const found = new Map();
  const add = (p, tier, source) => {
    const ii = p?.imageinfo?.[0];
    const fname = cleanPhotoFileName(p?.title);
    if (!ii || !fname) return;
    const url = ii.thumburl || ii.url;
    if (!url || !isValidPhotoMimeOrExt(url, ii.mime) || /gif$/i.test(ii.mime || '')) return;
    if ((ii.width || 0) < 360 || (ii.height || 0) < 260) return;
    if (PHOTO_FILE_JUNK_RE.test(fname) || PHOTO_JUNK_RE.test(fname)) return;
    const low = fname.toLowerCase();
    const core = nameTok.reduce((n, w) => n + (low.includes(w) ? 1 : 0), 0);
    const hint = hintTok.reduce((n, w) => n + (low.includes(w) ? 1 : 0), 0);
    const score = tier + core * 8 + hint * 4;
    const key = String(p.title).toLowerCase();
    if (!found.has(key) || found.get(key).rel < score) found.set(key, { url, thumb: url, title: fname.slice(0, 80), source, subject: subj.name, rel: score, exact: tier >= 100 });
  };
  const II = 'prop=imageinfo&iiprop=url|mime|size&iiurlwidth=960';
  let realTitle = subj.name, qid = '';
  if (!subj.unresolved) {
    const pg = await wikiApiQ(lang, `action=query&redirects=1&titles=${photoEnc(subj.name)}&prop=pageimages|pageprops&piprop=thumbnail|name&pithumbsize=960&ppprop=wikibase_item`);
    const page = (pg?.query?.pages || [])[0];
    if (page && !page.missing) {
      realTitle = page.title; qid = page.pageprops?.wikibase_item || '';
      const lead = page.pageimage || '';
      if (page.thumbnail?.source && (page.thumbnail.width || 0) >= 240 && !PHOTO_FILE_JUNK_RE.test(cleanPhotoFileName(lead)) && !/\.svg/i.test(lead)) {
        found.set(`file:${lead}`.toLowerCase(), { url: page.thumbnail.source, thumb: page.thumbnail.source, title: cleanPhotoFileName(lead || realTitle).slice(0, 80), source: lang === 'hi' ? 'Hindi Wiki article' : 'Wikipedia article', subject: subj.name, rel: 200, exact: true });
      }
    }
  }
  const short = realTitle.replace(/\s*\(.*?\)\s*/g, ' ').replace(/["]/g, '').trim();
  const lastTok = photoTokens(short).filter(w => /^[a-z]/.test(w)).pop() || '';
  const [inArticle, inCat, byName] = await Promise.all([
    subj.unresolved ? null : wikiApiQ(lang, `action=query&redirects=1&generator=images&titles=${photoEnc(realTitle)}&gimlimit=60&${II}`),
    (async () => {
      let cat = '';
      if (qid) { const wd = await photoJson(`https://www.wikidata.org/w/api.php?origin=*&format=json&action=wbgetclaims&entity=${photoEnc(qid)}&property=P373`); cat = wd?.claims?.P373?.[0]?.mainsnak?.datavalue?.value || ''; }
      if (!cat && lang === 'en' && !subj.unresolved) cat = realTitle;
      return cat ? commonsApiQ(`action=query&generator=categorymembers&gcmtitle=${photoEnc('Category:' + cat)}&gcmtype=file&gcmlimit=50&${II}`) : null;
    })(),
    /[a-z]/i.test(short) ? commonsApiQ(`action=query&generator=search&gsrnamespace=6&gsrlimit=20&gsrsearch=${photoEnc(`intitle:"${short}" filetype:bitmap`)}&${II}`) : null
  ]);
  (inArticle?.query?.pages || []).forEach(p => add(p, 70, 'Wikipedia article'));
  (inCat?.query?.pages || []).forEach(p => add(p, 60, 'Commons category'));
  (byName?.query?.pages || []).forEach(p => add(p, 45, 'Commons'));
  if (found.size < 6 && lastTok && lastTok.length > 3 && short.includes(' ')) {
    const more = await commonsApiQ(`action=query&generator=search&gsrnamespace=6&gsrlimit=15&gsrsearch=${photoEnc(`intitle:${lastTok} filetype:bitmap`)}&${II}`);
    (more?.query?.pages || []).forEach(p => add(p, 25, 'Commons'));
  }
  return [...found.values()].sort((a, b) => b.rel - a.rel).slice(0, 10);
}
// Remember title + subject of a picked photo, so the prompt can name it even after a new search
function rememberPhotoMeta(tl, url) {
  if (!url || String(url).startsWith('data:')) return;
  const w = (tl.wikiImages || []).find(x => x.url === url);
  if (!w) return;
  tl.photoMeta = { ...(tl.photoMeta || {}), [url]: { t: String(w.title || '').slice(0, 80), s: String(w.subject || '').slice(0, 60) } };
}
function photoMetaFor(tl, url) {
  const w = (tl.wikiImages || []).find(x => x.url === url);
  if (w) return { title: w.title || '', subject: w.subject || '', own: w.source === 'My photo' };
  const m = (tl.photoMeta || {})[url];
  if (m) return { title: m.t || '', subject: m.s || '', own: false };
  return { title: String(url).startsWith('data:') ? 'My photo' : '', subject: '', own: String(url).startsWith('data:') };
}

async function resolveVisualSearchQueries(rawQuery, category = 'all', allowAi = true) {
  const raw = String(rawQuery || '').trim();
  const hasNonAscii = /[^\x00-\x7F]/.test(raw);
  const catHint = PHOTO_CATEGORY_HINTS[category] || '';
  const queries = [];

  if (!hasNonAscii && raw) {
    queries.push(catHint ? `${raw} ${catHint}`.trim() : raw);
  }

  // Deterministic Hindi-to-English historical/king/monument map so searches like "अशोक" work instantly even without AI
  const HI_PHOTO_MAP = [
    [/अशोक|ashok/i, 'Ashoka Maurya emperor statue pillar'],
    [/बुद्ध|गौतम|buddha/i, 'Gautama Buddha ancient stone sculpture'],
    [/चाणक्य|कौटिल्य|chanakya/i, 'Chanakya ancient Indian scholar portrait'],
    [/चन्द्रगुप्त|चंद्रगुप्त|chandragupta/i, 'Chandragupta Maurya emperor statue'],
    [/प्रताप|maharana/i, 'Maharana Pratap painting portrait'],
    [/शिवाजी|shivaji/i, 'Chhatrapati Shivaji Maharaj portrait statue'],
    [/अकबर|akbar/i, 'Emperor Akbar Mughal miniature painting'],
    [/राजा|सम्राट|king|emperor/i, 'ancient Indian king royal sculpture painting'],
    [/मंदिर|temple/i, 'ancient Indian stone temple architecture'],
    [/शिलालेख|अभिलेख|inscription|edict/i, 'Ashoka stone inscription Brahmi script'],
    [/नालंदा|nalanda/i, 'Nalanda ancient university ruins India']
  ];
  for (const [re, en] of HI_PHOTO_MAP) {
    if (re.test(raw)) {
      const q = catHint ? `${en} ${catHint.split(' ')[0]}`.trim() : en;
      if (!queries.includes(q)) queries.push(q);
    }
  }

  // Deterministic smart mapping for Hindi / Indian history / personalities / scenes
  const mapped = extractWikiSearchKeywords(raw, category);
  if (mapped && !queries.includes(mapped)) queries.push(mapped);

  // Optional fast AI visual query translator when Hindi / complex topic + API key is active
  if (allowAi && (hasNonAscii || raw.split(/\s+/).length > 5) && getActiveProviders().length > 0) {
    try {
      const res = await runMasterAI({
        taskType: 'seo', json: true, maxTokens: 200, deadlineMs: 6000, retry: false, quiet: true,
        systemPrompt: 'Convert the user topic into 2 short, accurate English image-search queries (3-6 words each) suitable for Wikimedia Commons, Wikipedia, Openverse & Pixabay to find real photographs, sculptures, historical portraits, or scenes. Return STRICT JSON array of strings only, e.g. ["Gautama Buddha ancient stone sculpture", "Sarnath Buddha statue museum"].',
        userPrompt: `Topic: "${raw}" | Category preference: ${category}`,
        demoFallbackFn: () => '[]'
      });
      if (aiOk(res)) {
        const m = res.text.match(/\[[\s\S]*\]/);
        if (m) {
          const arr = JSON.parse(m[0]);
          arr.filter(x => typeof x === 'string' && x.trim().length > 2).slice(0, 2).forEach(q => {
            const cleanQ = catHint && !q.toLowerCase().includes(category) ? `${q.trim()} ${catHint.split(' ')[0]}` : q.trim();
            if (!queries.includes(cleanQ)) queries.unshift(cleanQ);
          });
        }
      }
    } catch (e) {}
  }

  if (!queries.length) queries.push('ancient Indian sculpture monument');
  return { primary: queries[0], fallbacks: queries.slice(1), raw };
}

async function fetchFreeInternetPhotos(query, options = {}) {
  const category = options.category || state.thumbLab?.photoCategory || 'all';
  const allowAi = options.allowAi !== false;
  const resolved = await resolveVisualSearchQueries(query, category, allowAi);
  const enQ = resolved.primary;
  const rawQ = resolved.raw || enQ;

  const fetchJsonTimeout = async (url, opts = {}, ms = 6500) => {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), ms);
    try {
      const r = await fetch(url, { ...opts, signal: ctrl.signal });
      if (!r.ok) return null;
      return await r.json();
    } catch (e) {
      return null;
    } finally {
      clearTimeout(tid);
    }
  };

  // 1. Wikipedia PageImages (English + Hindi fallback — best for Buddha, historical figures, monuments)
  const fetchWikipediaPics = async (qStr, lang = 'en') => {
    const data = await fetchJsonTimeout(
      `https://${lang}.wikipedia.org/w/api.php?origin=*&action=query&generator=search&gsrsearch=${encodeURIComponent(qStr)}&gsrlimit=8&prop=pageimages|description&piprop=thumbnail&pithumbsize=960&format=json`
    );
    const pages = Object.values(data?.query?.pages || {});
    return pages
      .map(p => {
        const src = p.thumbnail?.source || '';
        return {
          title: p.title || 'Wikipedia Photo',
          thumb: src,
          url: src,
          source: lang === 'hi' ? 'Wiki-HI' : 'Wikipedia',
          license: 'Public / CC'
        };
      })
      .filter(x => x.thumb && isValidPhotoMimeOrExt(x.url));
  };

  // 2. Wikimedia Commons (960px raster photos only — skip SVGs/TIFFs/PDFs)
  const fetchCommonsPics = async (qStr) => {
    const data = await fetchJsonTimeout(
      `https://commons.wikimedia.org/w/api.php?origin=*&action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(qStr)}&gsrlimit=12&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=960&format=json`
    );
    const pages = Object.values(data?.query?.pages || {});
    return pages
      .map(p => {
        const info = p.imageinfo?.[0] || {};
        const thumb = info.thumburl || info.url || '';
        return {
          title: (p.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, ''),
          thumb,
          url: info.thumburl || info.url || '',
          mime: info.mime || '',
          w: info.width || 0,
          source: 'Commons',
          license: 'Free Domain'
        };
      })
      .filter(x => x.thumb && isValidPhotoMimeOrExt(x.url, x.mime) && (!x.w || x.w >= 260));
  };

  // 3. Openverse Public CC Pool (aggregates Pixabay/Flickr/Wikimedia/Rawpixel/Museums)
  const fetchOpenversePics = async (qStr) => {
    const data = await fetchJsonTimeout(
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(qStr)}&page_size=12&mature=false`
    );
    return (data?.results || [])
      .map(r => ({
        title: r.title || 'Openverse CC Photo',
        thumb: r.thumbnail || r.url,
        url: r.thumbnail || r.url,
        source: r.source ? `Openverse (${r.source})` : 'Openverse',
        license: r.license ? r.license.toUpperCase() : 'CC'
      }))
      .filter(x => x.thumb && isValidPhotoMimeOrExt(x.url));
  };

  // 4. Art Institute of Chicago Open Access (CC0 museum sculptures, paintings, artifacts)
  const fetchArticPics = async (qStr) => {
    const data = await fetchJsonTimeout(
      `https://api.artic.edu/api/v1/artworks/search?q=${encodeURIComponent(qStr)}&fields=id,title,image_id&limit=8`
    );
    return (data?.data || [])
      .filter(a => a.image_id)
      .map(a => {
        const u = `https://www.artic.edu/iiif/2/${a.image_id}/full/843,/0/default.jpg`;
        return { title: a.title || 'Museum Artifact', thumb: u, url: u, source: 'Art Institute CC0', license: 'CC0' };
      });
  };

  // 5. Metropolitan Museum Open Access (CC0 sculptures, historical art, relics)
  const fetchMetPics = async (qStr) => {
    const sData = await fetchJsonTimeout(
      `https://collectionapi.metmuseum.org/public/collection/v1/search?hasImages=true&q=${encodeURIComponent(qStr)}`
    );
    const ids = (sData?.objectIDs || []).slice(0, 4);
    if (!ids.length) return [];
    const objs = await Promise.all(ids.map(id => fetchJsonTimeout(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`, {}, 4500)));
    return objs
      .filter(o => o && (o.primaryImageSmall || o.primaryImage))
      .map(o => ({
        title: o.title || 'Met Museum CC0',
        thumb: o.primaryImageSmall || o.primaryImage,
        url: o.primaryImageSmall || o.primaryImage,
        source: 'Met Museum CC0',
        license: 'CC0'
      }));
  };

  // 6. Optional Pixabay & Pexels Direct APIs (if user saved free keys)
  const fetchPixabayPics = async (qStr) => {
    const key = (state.thumbLab?.pixabayKey || '').trim();
    if (!key) return [];
    const data = await fetchJsonTimeout(
      `https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(qStr)}&image_type=photo&per_page=10&safesearch=true`
    );
    return (data?.hits || []).map(h => ({
      title: h.tags || 'Pixabay Photo',
      thumb: h.webformatURL || h.previewURL,
      url: h.largeImageURL || h.webformatURL,
      source: 'Pixabay',
      license: 'Pixabay Free'
    })).filter(x => x.thumb);
  };

  const fetchPexelsPics = async (qStr) => {
    const key = (state.thumbLab?.pexelsKey || '').trim();
    if (!key) return [];
    const data = await fetchJsonTimeout(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(qStr)}&per_page=10`,
      { headers: { 'Authorization': key } }
    );
    return (data?.photos || []).map(p => ({
      title: p.alt || 'Pexels Photo',
      thumb: p.src?.medium || p.src?.large,
      url: p.src?.large2x || p.src?.large || p.src?.medium,
      source: 'Pexels',
      license: 'Pexels Free'
    })).filter(x => x.thumb);
  };

  const tasks = [
    fetchWikipediaPics(enQ, 'en'),
    fetchCommonsPics(enQ),
    fetchOpenversePics(enQ),
    fetchArticPics(enQ),
    fetchMetPics(enQ),
    fetchPixabayPics(enQ),
    fetchPexelsPics(enQ)
  ];
  if (rawQ !== enQ && /[^\x00-\x7F]/.test(rawQ)) {
    tasks.push(fetchWikipediaPics(rawQ, 'hi'));
  }

  const settled = await Promise.allSettled(tasks);
  const buckets = settled.map(s => (s.status === 'fulfilled' && Array.isArray(s.value)) ? s.value : []);

  // If primary query returned very few results, retry with first fallback query on Commons + Wikipedia
  let mergedCount = buckets.reduce((acc, b) => acc + b.length, 0);
  if (mergedCount < 4 && resolved.fallbacks.length) {
    const fbQ = resolved.fallbacks[0];
    const [fbWiki, fbCommons, fbOpen] = await Promise.allSettled([
      fetchWikipediaPics(fbQ, 'en'),
      fetchCommonsPics(fbQ),
      fetchOpenversePics(fbQ)
    ]);
    if (fbWiki.status === 'fulfilled') buckets.push(fbWiki.value);
    if (fbCommons.status === 'fulfilled') buckets.push(fbCommons.value);
    if (fbOpen.status === 'fulfilled') buckets.push(fbOpen.value);
  }

  // Round-robin interleave buckets so results show diversity across Wikipedia, Commons, Openverse, Museums, Pixabay
  const seenUrls = new Set();
  const combined = [];
  let round = 0;
  let added = true;
  while (added && combined.length < 24) {
    added = false;
    for (const b of buckets) {
      if (round < b.length) {
        added = true;
        const item = b[round];
        const normU = String(item.url || '').split('?')[0];
        if (normU && !seenUrls.has(normU)) {
          seenUrls.add(normU);
          combined.push(item);
          if (combined.length >= 24) break;
        }
      }
    }
    round++;
  }

  // relevance: drop junk (maps, logos, flags…) and put photos whose title matches the topic first
  {
    const coreT = photoTokens(enQ), extraT = photoTokens(rawQ).filter(w => !coreT.includes(w));
    for (let i = combined.length - 1; i >= 0; i--) if (PHOTO_JUNK_RE.test(combined[i].title || '')) combined.splice(i, 1);
    combined.forEach((c, i) => { c._rel = photoRelScore(c.title, coreT, extraT).score; c._i = i; });
    if (combined.filter(c => c._rel > 0).length >= 4) for (let i = combined.length - 1; i >= 0; i--) if (!combined[i]._rel) combined.splice(i, 1);
    combined.sort((a, b) => (b._rel - a._rel) || (a._i - b._i));
  }
  state.thumbLab.photoSearchStatus = `${enQ} • ${combined.length} photos (${Array.from(new Set(combined.map(x => x.source))).slice(0, 4).join(', ') || 'No match'})`;
  return combined;
}

async function fetchWikimediaFreeImages(query) {
  return fetchFreeInternetPhotos(query, { allowAi: true });
}

async function downloadCombinedReferenceSheet(tl) {
  const sources = [];
  if (tl.hostPhoto) sources.push({ label: 'HOST (YOU)', src: tl.hostPhoto });
  if (tl.opponentPhoto) sources.push({ label: 'OPPONENT', src: tl.opponentPhoto });
  tl.selectedWikiUrls.slice(0, 4).forEach((u, i) => sources.push({ label: `REF ${i + 1}`, src: u }));
  if (!sources.length) { showToast('Select or upload at least 1 photo first!', 'info'); return; }

  showToast('Preparing Reference Sheet...', 'info');
  const resolvedUrls = await Promise.all(sources.map(s => String(s.src).startsWith('data:image/') ? Promise.resolve(s.src) : urlToCompressedDataUrl(s.src, 900)));

  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 460;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#18181B';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const slotW = Math.floor(1220 / sources.length);
  let succeeded = 0;

  await Promise.all(sources.map((item, idx) => new Promise((resolve) => {
    const dUrl = resolvedUrls[idx];
    if (!dUrl) { resolve(); return; }
    const img = new Image();
    img.onload = () => {
      const x = 20 + idx * (slotW + 10);
      const boxW = slotW - 10, boxH = 380;
      const sc = Math.min(boxW / img.width, boxH / img.height);
      const dw = img.width * sc, dh = img.height * sc;
      ctx.drawImage(img, x + (boxW - dw) / 2, 54 + (boxH - dh) / 2, dw, dh);
      ctx.fillStyle = '#E63946';
      ctx.fillRect(x, 14, Math.min(160, boxW), 26);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px Inter, sans-serif';
      ctx.fillText(item.label, x + 8, 32);
      succeeded++;
      resolve();
    };
    img.onerror = () => resolve();
    img.src = dUrl;
  })));

  if (succeeded === 0) {
    showToast('Image blocked — save it and upload', 'error');
    return;
  }
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = 'ssiro_reference_sheet.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast(`Reference sheet saved (${succeeded}/${sources.length})`);
}

// ============================================================================
// PRO 6-SYSTEM THUMBNAIL ENGINE (PORTED & AUDITED FROM YT-SEO ARCHITECTURE)
// ============================================================================
const YT_THUMB_FORMATS_DB = {
  documentary: {
    id: 'documentary', code: 'A', name: 'Documentary', icon: '🎬', shortDesc: 'Cinematic & archival proof',
    subStyles: [
      { id: 'cinematic_doc', name: 'Cinematic Documentary', blueprint: 'Wide anamorphic frame; expressive narrator on one third, atmospheric depth location and primary story artifact on the other two thirds.' },
      { id: 'historical_recon', name: 'Historical Reconstruction', blueprint: 'Photorealistic period reconstruction bringing an ancient era or monument to life with authentic architecture and dramatic sunlight.' },
      { id: 'arch_discovery', name: 'Archaeological Discovery', blueprint: 'Excavation trench / ancient stone inscription or unearthed artifact in razor-sharp macro foreground with warm torchlight.' },
      { id: 'mystery_doc', name: 'Mystery Documentary', blueprint: 'Moody chiaroscuro documentary frame with a central enigma, half-lit subject, and a single glowing clue emerging from shadow.' },
      { id: 'investigative_doc', name: 'Investigative Documentary', blueprint: 'Forensic documentary wall with archival maps, manuscripts, and a spotlight isolating the decisive proof.' },
      { id: 'ancient_civ', name: 'Ancient Civilization', blueprint: 'Sweeping monumental view of an ancient city paired with a foreground sacred seal or artifact for immediate scale.' },
      { id: 'dark_mystery', name: 'Dark Mystery', blueprint: 'Obsidian low-key lighting, volumetric fog, stark rim-lit subject, and high-tension suspense atmosphere.' },
      { id: 'historical_rev', name: 'Historical Revelation', blueprint: 'Dramatic unveiling composition where a weathered curtain/scroll/stone layer parts to reveal the hidden historical truth.' },
      { id: 'epic_hist_scene', name: 'Epic Historical Scene', blueprint: 'Large-scale IMAX historical tableau with dynamic depth, central figure in foreground, and dramatic sky/architecture.' },
      { id: 'before_after_hist', name: 'Before & After History', blueprint: 'Seamless diagonal transition showing the ancient monument on one side vs its modern ruins/excavation on the other.' }
    ]
  },
  debate: {
    id: 'debate', code: 'B', name: 'Debate / Face-Off', icon: '⚔️', shortDesc: 'Clash & split-screen',
    subStyles: [
      { id: 'split_screen_debate', name: 'Split-Screen Debate', blueprint: 'Razor-sharp diagonal split-screen with warm crimson lighting on Left Side (Claim A) and cool emerald/cyan lighting on Right Side (Claim B).' },
      { id: 'two_person_face', name: 'Two-Person Face-to-Face', blueprint: 'High-tension profile face-off between two opposing figures looking toward a glowing central divide.' },
      { id: 'extreme_closeup_debate', name: 'Extreme Close-up Debate', blueprint: 'Tight macro facial close-ups (eyes and expressions filling 70% of frame) capturing raw intellectual intensity.' },
      { id: 'hist_vs_modern', name: 'Historical vs Modern Expert', blueprint: 'Left side features a period-accurate historical figure/statue; Right side features a modern creator examining the claim.' },
      { id: 'two_hist_comp', name: 'Two Historical Figures', blueprint: 'Side-by-side dramatic portraits of two historical personalities with contrasting color grading and symbolic backdrop.' },
      { id: 'question_vs_answer', name: 'Question vs Answer', blueprint: 'Left half poses the visual dilemma/question in moody shadow; Right half illuminates the decisive evidence-backed answer.' },
      { id: 'controversial_debate', name: 'Controversial Topic Debate', blueprint: 'Central contested monument/text flanked by two opposing viewpoints in high-contrast studio lighting.' },
      { id: 'evidence_vs_claim', name: 'Evidence vs Claim', blueprint: 'Popular myth/claim shown on one side contrasted directly against hard archaeological/textual proof on the other.' },
      { id: 'intellectual_faceoff', name: 'Intellectual Face-off', blueprint: 'Two composed scholars in a dramatic dark forum with primary texts highlighted between them.' },
      { id: 'three_person_debate', name: 'Three-Person Debate', blueprint: 'Balanced triangular composition: central moderator/topic anchor flanked by two opposing speakers.' }
    ]
  },
  podcast: {
    id: 'podcast', code: 'C', name: 'Podcast', icon: '🎙️', shortDesc: 'Studio mic & host-guest',
    subStyles: [
      { id: 'two_person_podcast', name: 'Two-Person Podcast', blueprint: 'Dark podcast studio; Host and Guest in crisp framing with broadcast boom-arm microphones and warm tungsten rim lights.' },
      { id: 'host_guest_closeup', name: 'Host & Guest Close-up', blueprint: 'Tight dual facial close-ups of Host (listening) and Guest (speaking) with condenser mics in lower foreground.' },
      { id: 'single_interview', name: 'Single-Person Interview', blueprint: 'Powerful solo close-up leaning toward a studio microphone with moody acoustic studio backdrop.' },
      { id: 'cinematic_podcast', name: 'Cinematic Podcast', blueprint: 'Filmic podcast set with shallow depth-of-field, warm practical lights, and subtle topic visual composite in corner.' },
      { id: 'dark_studio_podcast', name: 'Dark Studio Podcast', blueprint: 'Obsidian acoustic studio with golden and teal edge rim-lighting sculpting faces and metallic studio mic.' },
      { id: 'multi_person_disc', name: 'Multi-Person Discussion', blueprint: 'Roundtable podcast studio framing 3 speakers in crisp depth layers with dynamic energy.' },
      { id: 'serious_conversation', name: 'Serious Conversation', blueprint: 'Low-key intimate studio lighting on a deeply serious expression next to a broadcast microphone.' },
      { id: 'expert_interview', name: 'Expert Interview', blueprint: 'Authoritative domain expert at a podcast mic with a glowing archival inset of the topic beside them.' },
      { id: 'dramatic_podcast_faceoff', name: 'Dramatic Podcast Face-off', blueprint: 'Heated podcast debate across a studio table with mics in foreground and warm vs cool rim lights.' }
    ]
  },
  explainer: {
    id: 'explainer', code: 'D', name: 'Explainer', icon: '💡', shortDesc: 'Visual breakdown & maps',
    subStyles: [
      { id: 'big_question', name: 'Big Question Concept', blueprint: 'Expressive creator close-up pointing or reacting to a giant crystal-clear visual paradox or focal object.' },
      { id: 'one_main_closeup', name: 'One Subject Close-up', blueprint: '80% frame dominance on one extraordinary hero subject/artifact in macro detail with clean dark negative space.' },
      { id: 'visual_explanation', name: 'Visual Explanation', blueprint: 'Clean cross-section or step-by-step cause-and-effect composition that explains the mechanism at a glance.' },
      { id: 'mystery_reveal', name: 'Mystery Reveal', blueprint: 'Magnifying lens or spotlight beam cutting through darkness to isolate one critical hidden detail.' },
      { id: 'comparison_concept', name: 'Comparison Concept', blueprint: 'Clean side-by-side scale, timeline, or capability comparison with high-contrast visual contrast.' },
      { id: 'before_vs_after', name: 'Before vs After', blueprint: 'Sharp split transformation showing initial state vs final outcome with immediate contrast.' },
      { id: 'hidden_truth', name: 'Hidden Truth Concept', blueprint: 'Surface appearance peeling back to expose the real underlying structure and primary evidence.' },
      { id: 'map_based', name: 'Map-Based Explanation', blueprint: '3D illuminated terrain/historical map in perspective with glowing route lines, pins, and foreground subject.' }
    ]
  },
  news: {
    id: 'news', code: 'E', name: 'News & Analysis', icon: '📰', shortDesc: 'Breaking news & analysis',
    subStyles: [
      { id: 'breaking_analysis', name: 'Breaking Analysis', blueprint: 'High-urgency photojournalistic focal scene paired with an authoritative analyst close-up and crimson/gold accents.' },
      { id: 'political_faceoff', name: 'Political Face-off', blueprint: 'Stark confrontation between two key public figures with official backdrop and high-tension lighting.' },
      { id: 'news_investigation', name: 'News Investigation', blueprint: 'Investigative dossier, highlighted official document excerpt, and subject portrait under spotlight.' },
      { id: 'major_event', name: 'Major Event Explanation', blueprint: 'Iconic keyframe of major event in background with crisp foreground presenter and clear hierarchy.' },
      { id: 'personality_closeup', name: 'Personality Close-up', blueprint: 'Tight editorial portrait of the central personality with dramatic rim lighting and symbolic context.' },
      { id: 'evidence_news', name: 'Evidence-Based News', blueprint: 'Foreground primary proof (verified report, satellite frame, or official record) with red callout frame.' }
    ]
  },
  mystery_rev: {
    id: 'mystery_rev', code: 'F', name: 'Mystery & Reveal', icon: '🔮', shortDesc: 'Hidden history & discovery',
    subStyles: [
      { id: 'hidden_history', name: 'Hidden History', blueprint: 'Ancient subterranean chamber or sealed temple door illuminated by a single torch beam revealing carvings.' },
      { id: 'secret_discovery', name: 'Secret Discovery', blueprint: 'Newly unearthed sacred/historical object glowing with warm rim light as dust particles float in dark air.' },
      { id: 'lost_civilization', name: 'Lost Civilization', blueprint: 'Submerged or overgrown monumental ruins of an ancient civilization with a lone researcher for scale.' },
      { id: 'ancient_mystery', name: 'Ancient Mystery', blueprint: 'Enigmatic ancient symbol, undeciphered script, or megalithic structure under a dramatic twilight sky.' },
      { id: 'shocking_revelation', name: 'Shocking Revelation', blueprint: 'High-emotion expressive face close-up paired with spotlighted evidence that flips conventional belief.' },
      { id: 'unexplained_evidence', name: 'Unexplained Evidence', blueprint: 'Macro forensic view of an anomalous historical/scientific artifact that defies standard explanation.' },
      { id: 'lost_knowledge', name: 'Lost Knowledge', blueprint: 'Ancient palm-leaf manuscript or stone inscription radiating subtle golden light in a dark archival sanctum.' }
    ]
  }
};

const YT_THUMB_SIZES_DB = {
  '16:9': { ratio: '16:9', res: '1920x1080', platform: 'YouTube Video', orientation: 'Horizontal Widescreen', layoutRule: 'Rule-of-thirds horizontal split: Hero Subject on one third, Primary Proof in center bridge, Bold Headline in opposite dark negative space.', safeZone: 'Keep headline and faces clear of bottom-right corner (YouTube duration badge) and outer 5% margins.' },
  '9:16': { ratio: '9:16', res: '1080x1920', platform: 'YouTube Shorts / Reels', orientation: 'Vertical Portrait', layoutRule: 'Shorts Feed-Safe vertical frame: expressive Hero Face + Primary Proof in upper-center (18%-52% height) and bold headline in lower-center safe band (54%-72% height) inside a dark gradient scrim.', safeZone: 'STRICT SHORTS FEED-SAFE LOCK: Keep ALL text strictly inside 54%-72% from top and 15% clear of right edge so Feed & Player never crop text.' },
  '4:5': { ratio: '4:5', res: '1080x1350', platform: 'IG / FB Feed', orientation: 'Tall Feed Portrait', layoutRule: 'Tall 4:5 grid-safe framing: hero portrait + artifact in upper-center (16%-54%) and bold headline in 56%-78% safe zone so 1:1 grid never clips letters.', safeZone: 'Keep all text and faces inside central 14%-86% vertical zone and 8% side margins.' },
  '1:1': { ratio: '1:1', res: '1080x1080', platform: 'Community / Square', orientation: 'Balanced Square', layoutRule: 'Compact 1:1 square poster: tightly cropped hero close-up and primary proof balanced side-by-side with punchy headline on top or bottom dark band.', safeZone: 'Maintain 8% outer padding on all 4 sides.' }
};

const YT_INTENT_RULES = {
  exposing: { id: 'exposing', label: '🔍 Exposing / खंडन', mood: 'debate', fmt: 'debate', rule: 'Refuting a false claim or myth using hard primary evidence/proofs.' },
  shock: { id: 'shock', label: '😱 Shock / रहस्य', mood: 'shock', fmt: 'mystery_rev', rule: 'Revealing a stunned, unexpected historical or scientific discovery.' },
  tribute: { id: 'tribute', label: '🙏 Tribute / प्रशंसा', mood: 'authority', fmt: 'documentary', rule: 'Respectful celebration of heritage, scripture, or historical achievement (ZERO red debunk arrows or clash frames).' },
  debate: { id: 'debate', label: '⚔️ Debate / Reply', mood: 'debate', fmt: 'debate', rule: 'Direct point-by-point reply or ideological clash between two viewpoints.' },
  documentary: { id: 'documentary', label: '📚 Knowledge / Doc', mood: 'curiosity', fmt: 'documentary', rule: 'In-depth educational storytelling and forensic analytical breakdown.' }
};

const YT_MOOD_DIRECTIVES = {
  curiosity: '99% identical facial bone structure from IMAGE #1, animated with INVESTIGATIVE CURIOSITY: one eyebrow raised, sharp analytical eyes locked on lens, slight 8-degree head tilt gesturing toward proof.',
  shock: '99% identical facial bone structure from IMAGE #1 (zero distortion), animated with UNMISTAKABLE SHOCK & REVELATION: eyebrows raised high, eyes wide with bright catchlights, parted lips in genuine disbelief, leaning forward.',
  debate: '99% identical facial bone structure from IMAGE #1 (and 2nd person if attached), animated with SHARP DEBATE INTENSITY: knitted furrowed eyebrows, challenging stare into lens, firm assertive expression, pointing hand gesture.',
  authority: '99% identical facial bone structure from IMAGE #1, animated with COMMANDING DOCUMENTARY GRAVITAS: intense focused eyes, calm determined brow, poised 3/4 chest-up stance.'
};

// Filler hooks that never earn a click (also blocked in the AI prompt)
const THUMB_BANNED_HOOK_RE = /(असली सच|पूरा सच|पूरी पड़ताल|सबूत क्या|प्रमाण देखिए|स्रोत बोलते|सबसे बड़ा रहस्य|99% लोग|पूरा विश्लेषण|अंतिम निष्कर्ष)/i;
function detectThumbIntent(title = '', desc = '', formatId = 'auto') {
  const blob = `${title} ${desc}`.toLowerCase();
  if (/(गलत|झूठ|धोखा|फर्जी|पर्दाफाश|बेनकाब|खंडन|expose|debunk|fake|myth|lie|false)/i.test(blob)) return YT_INTENT_RULES.exposing;
  if (/(बनाम|\bvs\.?\b|डिबेट|debate|बहस|जवाब|reply|rebuttal)/i.test(blob) || formatId === 'debate') return YT_INTENT_RULES.debate;
  if (/(महाराणा|शिवाजी|शंकराचार्य|बुद्ध|विवेकानंद|चाणक्य|गौरव|विरासत|सम्मान|तारीफ|tribute|greatness|glory)/i.test(blob)) return YT_INTENT_RULES.tribute;
  if (/(चौंका|शॉक|रहस्य|गायब|खतरनाक|shock|mystery|secret|hidden)/i.test(blob) || formatId === 'mystery_rev') return YT_INTENT_RULES.shock;
  return YT_INTENT_RULES.documentary;
}

function getEffectiveThumbIntent(title = '', desc = '', tl = {}) {
  if (tl.intent && tl.intent !== 'auto' && YT_INTENT_RULES[tl.intent]) return YT_INTENT_RULES[tl.intent];
  if (tl.intentAuto && YT_INTENT_RULES[tl.intentAuto]) return YT_INTENT_RULES[tl.intentAuto];
  return detectThumbIntent(title, desc, tl.formatId || 'auto');
}

function splitHookIntoTwoLines(hookRaw = '') {
  const cleaned = String(hookRaw || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return { line1: 'असली प्रमाण?', line2: '' };
  if (cleaned.includes('|')) {
    const parts = cleaned.split('|').map(x => x.trim()).filter(Boolean);
    return { line1: parts[0] || '', line2: parts.slice(1).join(' ') };
  }
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length <= 3 && [...cleaned].length <= 22) return { line1: cleaned, line2: '' };
  const mid = Math.ceil(words.length / 2);
  return { line1: words.slice(0, mid).join(' '), line2: words.slice(mid).join(' ') };
}

function enforceThumbPunchlineCap(rawHook = '', maxWords = 4) {
  const cleaned = String(rawHook || '').replace(/\*{2,}/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const totalWords = cleaned.replace(/\|/g, ' ').split(/\s+/).filter(Boolean).length;
  if (totalWords <= maxWords + 1) return cleaned.split('|').map(x => x.trim()).filter(Boolean).slice(0, 2).join(' | ');
  const trailing = new Set(['का', 'की', 'के', 'में', 'को', 'से', 'पर', 'और', 'या', 'है', 'हैं', 'था', 'थे', 'थी', 'कि', 'जो', 'तो', 'of', 'in', 'on', 'the', 'and', 'or', 'is', 'are', 'to', 'for']);
  const trimTrailing = (arr) => {
    const out = [...arr];
    while (out.length > 1 && trailing.has(out[out.length - 1].toLowerCase())) out.pop();
    return out;
  };
  const genericFillerRe = /^(असली सच|सबसे बड़ा रहस्य|पूरा सच|बड़ा सबूत|पूरी कहानी|99% लोग|पूरा विश्लेषण|अंतिम निष्कर्ष|real truth|the truth)[!?.]*$/i;
  const parts = cleaned.split('|').map(s => s.trim()).filter(Boolean);
  if (parts.length >= 2) {
    let w1 = parts[0].split(/\s+/).filter(Boolean);
    const p2Text = parts.slice(1).join(' ').trim();
    if (w1.length >= 2 && genericFillerRe.test(p2Text)) return trimTrailing(w1.slice(0, maxWords)).join(' ');
    let w2 = p2Text.split(/\s+/).filter(Boolean);
    if (w1.length + w2.length > maxWords) {
      const half = Math.max(1, Math.floor(maxWords / 2));
      w1 = trimTrailing(w1.slice(0, half));
      w2 = trimTrailing(w2.slice(0, Math.max(1, maxWords - w1.length)));
    }
    return `${w1.join(' ')} | ${w2.join(' ')}`;
  }
  const fillers = new Set(['ये', 'यह', 'है', 'हैं', 'था', 'थी', 'का', 'की', 'के', 'और', 'एक', 'this', 'is', 'the', 'a']);
  const allW = trimTrailing(cleaned.replace(/\|/g, ' ').split(/\s+/).filter(w => w && !fillers.has(w.toLowerCase())).slice(0, maxWords));
  if (allW.length <= 3) return allW.join(' ');
  const mid = Math.ceil(allW.length / 2);
  return `${allW.slice(0, mid).join(' ')} | ${allW.slice(mid).join(' ')}`;
}

function computeThumbCtrScore(hookRaw = '', shortCode = 'A') {
  // Heuristic mobile-readability check (not a real CTR prediction)
  const { line1, line2 } = splitHookIntoTwoLines(hookRaw);
  const words = `${line1} ${line2}`.trim().split(/\s+/).filter(Boolean).length;
  const maxChars = Math.max([...line1.trim()].length, [...line2.trim()].length);
  let score = 90; const tips = [];
  if (words > 5) { score -= 18; tips.push('5 से ज़्यादा शब्द — मोबाइल पर 1 सेकंड में नहीं पढ़ा जाएगा'); }
  else if (words < 2) { score -= 8; tips.push('1 शब्द से कहानी साफ़ नहीं होती'); }
  if (maxChars > 16) { score -= 12; tips.push('एक लाइन 16 अक्षरों से लंबी है — फ़ॉन्ट छोटा हो जाएगा'); }
  if (/(असली सच|सबसे बड़ा रहस्य|99%|पूरा सच)/.test(hookRaw)) { score -= 10; tips.push('घिसा-पिटा शब्द हटाएँ'); }
  if (/[0-9०-९]/.test(hookRaw) || /[?？]/.test(hookRaw)) score += 4;
  return { score: Math.max(30, Math.min(96, score)), tip: tips[0] || 'पढ़ने में आसान — मोबाइल फ़ीड के लिए ठीक (अनुमानित जाँच)।' };
}

function getThumbCategoryColorSpec(nicheName = '') {
  const n = nicheName.toLowerCase();
  let catTone = 'Deep Royal Cobalt-Obsidian backdrop (#071020 to #0C1A33) contrasted with True-Gold Amber Rim Light (#FFD700) and museum-lit artifact detail.';
  if (/religion|philosophy|संस्कृत|धर्म/.test(n)) catTone = 'Deep Midnight Indigo-Obsidian (#090E1C) with Sacred Gold Rim Glow (#FFD700) & true-color ivory highlights.';
  else if (/tech|ai/.test(n)) catTone = 'Matte Obsidian-Slate (#0A0F18) with True Electric Cyan (#00D4FF) rim + Warm Amber accent.';
  else if (/finance|business/.test(n)) catTone = 'Obsidian Charcoal (#090E16) with Emerald-Mint (#10B981) + Pure Gold (#FFD700) rim separation.';
  else if (/science|space/.test(n)) catTone = 'Deep Space Obsidian (#070C18) with Cobalt-Cyan (#38BDF8) + Warm Tungsten (#FF9F33) dual rim.';
  return `GLOSSY PURE-HD COMMERCIAL STUDIO GRADE (ADOBE CAMERA RAW S-CURVE): (1) Crisp specular catchlights in pupils, rich blacks #05070B, ZERO flat muddy haze; (2) 5400K neutral-natural skin tones with real micro-pores (NEVER plastic CGI); (3) -2.5 EV dark contrasting backdrop with 2px Electric Gold/Cyan rim separation. PALETTE: ${catTone}`;
}

function getThumbForensicCueSpec(intentId, hasExtraImgs) {
  if (intentId === 'tribute') {
    return 'FORENSIC CUE (DIGNIFIED TRIBUTE MODE): ZERO red debunk arrows or crosses! Use a Golden Museum Spotlight & optionally a subtle 2x Illuminated Manuscript Loupe with soft drop shadow.';
  }
  const parts = [];
  if (hasExtraImgs) parts.push('ASSET ZOOM POP-OUT: Keep attached book/inscription/artifact AS-IS and add a crisp 2.5x Circular Magnifier Loupe over key evidence with #FFD700 rim.');
  if (intentId === 'exposing' || intentId === 'debate') {
    parts.push('EXPOSING CALLOUT (MAX 1-2 CLEAN CUES): Add 1 sleek minimalist Red/Gold Arrow (#FF3B30/#FFD700) + 1 Forensic Circle isolating the disproven detail (never spam arrows).');
  } else {
    parts.push('MYSTERY SPOTLIGHT CUE: Use a crisp radial light beam or gold loupe ring isolating the hidden detail so eyes lock in 0.3s.');
  }
  return parts.join(' ') + ' NEVER place arrows or strokes across headline typography.';
}

function getThumbPosePatternSpec(sc, fmtId, nicheObj, intentId, patternOv = 'auto') {
  const isDebate = fmtId === 'debate' || intentId === 'debate' || intentId === 'exposing';
  if (patternOv === 'yellow_split' || (patternOv === 'auto' && sc === 'B')) {
    return 'DESIGN PATTERN (3-PANEL YELLOW DIAGONAL SPLIT + 3D OVERLAP): Split frame with razor-sharp diagonal #FFD700 Golden-Yellow divider line (~6px), with Hero Subject overlapping slightly IN FRONT for 3D depth. Host in sharp 30deg 3/4 chest-up posture reacting with intensity.';
  }
  if (patternOv === 'faceoff' || (patternOv === 'auto' && sc === 'C')) {
    return 'DESIGN PATTERN (LOW-ANGLE 24mm MONUMENTAL SCALE): Dramatic wide perspective pitting foreground Proof/Monument on Left-Center against Hero Subject on Right Third, volumetric god-rays behind.';
  }
  return (nicheObj?.heritageLock && !isDebate)
    ? 'DESIGN PATTERN (IMPERIAL 3-LAYER HERITAGE + STUDIO GLOSS): Foreground artifact, midground monumental architecture, Foreground Hero Portrait on Right with golden rim-light & clean dark scrim on Left for headline.'
    : 'DESIGN PATTERN (ULTRA-CLOSE STUDIO TENSION): Massive 85mm close-up portrait filling 60% height on one third, opposed by illuminated primary proof/subject in dark cobalt contrast backdrop.';
}

function renderFontBlueprintDataUrl(hookRaw, fontFam = 'Khand', lineMode = '2line') {
  try {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const bk = getBrandKit();
    const { line1, line2: rawL2 } = splitHookIntoTwoLines(hookRaw || 'असली प्रमाण?');
    const l1 = String(line1 || 'असली प्रमाण?').trim();
    const l2 = (lineMode === '1line' || !rawL2) ? '' : String(rawL2).trim();
    const fFor = (t) => (bk.enabled ? brandFontFor(t) : fontFam);
    const c = document.createElement('canvas');
    c.width = 960; c.height = 420;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#071020'; ctx.fillRect(0, 0, 960, 420);
    ctx.fillStyle = '#11192e'; ctx.fillRect(0, 0, 960, 52);
    ctx.fillStyle = '#10B981'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center';
    ctx.fillText(`FONT SPECIMEN: ${bk.enabled ? `${bk.hindiFont.toUpperCase()} (HINDI) + ${bk.englishFont.toUpperCase()} (ENGLISH)` : fontFam.toUpperCase()} · ${l2 ? '2-LINE' : '1-LINE'}`, 480, 34);
    const draw = (txt, size, y, color) => {
      const fam = fFor(txt);
      ctx.font = `${(typeof fontMeta === 'function' ? fontMeta(fam).weight : 700) || 700} ${size}px "${fam}", "Noto Sans Devanagari", sans-serif`;
      // no outline: clean letters + a soft faded glow only
      ctx.fillStyle = color;
      ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = Math.round(size * 0.3); ctx.shadowOffsetY = Math.round(size * 0.04);
      ctx.fillText(txt, 480, y, 880);
      ctx.shadowColor = 'transparent'; ctx.fillText(txt, 480, y, 880);
    };
    const c1 = bk.enabled ? bk.line1Color : '#FFD700', c2 = bk.enabled ? bk.line2Color : '#FFFFFF';
    if (!l2) draw(l1, 96, 225, c1);
    else { draw(l1, 80, 170, c1); draw(l2, 72, 265, c2); }
    ctx.fillStyle = '#11192e'; ctx.fillRect(0, 336, 960, 84);
    ctx.fillStyle = '#ffb95f';
    ctx.font = `700 26px "${bk.enabled ? bk.hindiFont : fontFam}", "Noto Sans Devanagari", sans-serif`;
    ctx.fillText('अ आ इ क ख ग घ च ज ट त द न प ब म य र ल व श स ह', 300, 386, 560);
    ctx.font = `700 28px "${bk.enabled ? bk.englishFont : fontFam}", sans-serif`;
    ctx.fillText('ABCDEFG 0123456789', 780, 386, 300);
    return c.toDataURL('image/png');
  } catch (e) { return null; }
}

// Per-format rules for 3 situations: both people photos / creator photo only / no people photos.
// Never invent the face of a real person: without a photo, use the claim, evidence or an anonymous silhouette.
const THUMB_FORMAT_PLAYBOOK = {
  documentary: {
    full: 'Real evidence (artifact / inscription / monument) is the hero in the centre-third; creator on one side third reacting with curiosity; second person small or omitted.',
    host: 'Real evidence is the hero; creator on one side third, looking at or gesturing toward it.',
    none: 'The real evidence or historical site alone is the hero, dramatic museum-style light, strong depth. No presenter.'
  },
  debate: {
    full: 'Both sides appear: creator and second person, both faces large and sharp. Creator calm and confident; second person neutral and dignified (never mocked or made ugly).',
    host: 'Creator vs CLAIM: the opposing side is shown as the disputed claim (a book, a torn page, a phone/post shape WITHOUT readable text) or as an anonymous silhouette. Do NOT invent the opponent\'s face.',
    none: 'Claim vs Evidence: the claim as a symbol/object in cold light, the real evidence in warm light; people only as anonymous dark silhouettes. Never invent real people.'
  },
  podcast: {
    full: 'Host and guest seated at studio microphones, both faces large, warm studio bokeh behind, eye-level 50mm look.',
    host: 'Creator at a studio microphone, close-up; the guest side shows an empty chair, a soft silhouette or the topic object. Do not invent a guest face.',
    none: 'Premium studio microphone close-up with the topic object or symbol softly lit behind. No invented faces.'
  },
  explainer: {
    full: 'One big clear subject that explains the idea; creator pointing toward it; second person only if essential.',
    host: 'One big clear subject or simple visual comparison; creator on one side third pointing at it.',
    none: 'One big clear subject or a simple two-part visual comparison (before/after, this vs that). Clean background.'
  },
  news: {
    full: 'Personality close-up of the attached person(s) beside the event visual; neutral, factual tone.',
    host: 'Creator as analyst on one side third, the event / place / document visual on the other.',
    none: 'The event, place or document visual as hero, factual and calm. No invented personalities.'
  },
  mystery_rev: {
    full: 'Dark atmospheric scene; the mystery object partly lit in the centre; creator with a curious (not terrified) look on a side third.',
    host: 'Mystery object partly lit as hero; creator curious on one side third.',
    none: 'Mystery object or place partly revealed by a single light beam in darkness. No supernatural fakery.'
  }
};
const THUMB_NICHE_PALETTES = [
  [/tech|ai|software|app/i, 'graphite black + electric cyan + white'],
  [/finance|business|money|stock/i, 'charcoal + emerald green + gold'],
  [/science|space|physics/i, 'deep space navy + cyan + warm amber']
];
// Topic-driven expression for the creator's face (identity stays fixed; only expression/pose changes)
const THUMB_EXPRESSION_BY_INTENT = {
  shock: 'SHOCKED: eyebrows raised high, eyes wide open, mouth slightly open, head pulled back a little, one hand near the face or pointing at the proof.',
  exposing: 'CONFIDENT CHALLENGE: one eyebrow slightly raised, firm closed-mouth half-smile, direct eye contact with the viewer, index finger pointing at the proof.',
  debate: 'CONFIDENT CHALLENGE: chin slightly up, steady direct gaze, firm mouth, open-palm or pointing gesture toward the other side.',
  tribute: 'PROUD & RESPECTFUL: warm gentle smile, soft eyes, calm upright posture, hand presenting the heritage subject.',
  documentary: 'INTRIGUED DISCOVERY: eyes wide with curiosity, slight lean toward the proof, mouth slightly open as if saying "look at this".'
};

const THUMB_BANK_TAGS = { shock: '😲 चौंका हुआ', confident: '👉 आत्मविश्वासी', curious: '🤔 जिज्ञासु', smile: '🙂 मुस्कुराता', serious: '😐 गंभीर', chart: '🗂️ फ़ोटो चार्ट', auto: '❔ पहचानना बाकी' };
const THUMB_INTENT_TO_TAG = { shock: 'shock', exposing: 'confident', debate: 'confident', tribute: 'smile', documentary: 'curious' };
// Picks the creator photo whose expression fits the topic; also returns the full photo chart (identity reference) if uploaded
const thumbBankKey = (b) => String((b.dataUrl || '').length) + ':' + String(b.dataUrl || '').slice(-48);
// Which face expression fits a layout concept (reaction → shock, face-off → confident, evidence/discovery → curious…)
function conceptFaceTag(concept, intentId = '') {
  if (!concept) return '';
  const tagOf = (t) => {
    if (/react|shock|reveal|mystery|secret|hidden|gasp/.test(t)) return 'shock';
    if (/point|slam|exhibit|court|checkmate|reply|duel|face-off|corner|alone|one vs|podium|arena|split|caller|then.?now|vs\b/.test(t)) return 'confident';
    if (/lean-in|silhouette|grave|serious|army/.test(t)) return 'serious';
    if (/discover|lean toward|curious|question|map|timeline|evidence|artifact|inscription|manuscript|book|scale|monument|ruler|portrait|coin|era/.test(t)) return 'curious';
    return '';
  };
  // the concept's own name decides first; its long layout text only when the name says nothing
  let tag = tagOf(`${concept.id} ${concept.fam} ${concept.name}`.toLowerCase()) || tagOf(String(concept.layout || '').toLowerCase());
  if (intentId === 'tribute' && (tag === 'shock' || tag === 'confident')) tag = 'smile';
  if (intentId === 'shock' && tag === 'curious') tag = 'shock';
  return tag;
}
function getThumbHostPick(tl, intentId = null, vr = null) {
  const bank = Array.isArray(tl.hostBank) ? tl.hostBank : [];
  if (!intentId) {
    const ctx = tl._lastPromptCtx || {};
    intentId = getEffectiveThumbIntent(ctx.title || tl.manualTitle || '', ctx.facts || tl.docText || '', tl).id;
  }
  // user's pick > this variant's layout concept > auto-setup's guess > topic intent
  const userKey = (tl.expressionOverride && tl.expressionOverride !== 'auto') ? tl.expressionOverride : '';
  const conceptKey = vr && typeof findThumbConcept === 'function' ? conceptFaceTag(findThumbConcept(vr.layoutId), intentId) : '';
  const wantKey = userKey || conceptKey || (tl.expressionAuto && THUMB_BANK_TAGS[tl.expressionAuto] ? tl.expressionAuto : '') || intentId;
  const want = THUMB_INTENT_TO_TAG[wantKey] || wantKey;
  const singles = bank.filter(b => b.tag !== 'chart');
  const order = [want, 'confident', 'curious', 'serious', 'smile', 'shock', 'auto'];
  let best = null;
  const rank = [...singles].sort((a, b) => { const ia = order.indexOf(a.tag), ib = order.indexOf(b.tag); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
  const pinned = tl.pinnedKey ? singles.find(b => thumbBankKey(b) === tl.pinnedKey) : null;
  if (pinned) best = pinned;
  else if ((tl.repick || 0) > 0 && rank.length) best = rank[tl.repick % rank.length];
  else for (const t of order) { best = singles.find(b => b.tag === t); if (best) break; }
  const chart = bank.find(b => b.tag === 'chart')?.dataUrl || null;
  const photo = best?.dataUrl || tl.hostPhoto || null;
  return { photo, chart, matched: Boolean(best && best.tag === want), tag: best?.tag || null, want, pinned: Boolean(pinned), total: singles.length };
}

const THUMB_SENSITIVITY_RULES = 'Respect every community, religion, caste, region and person: no mocking or caricature of real people, no insulting depiction of deities or sacred symbols, no gore or violence, no party flags or political logos unless they are in the attached evidence, no fake quotes.';

const THUMB_PALETTES = {
  exposing: ['charcoal black + signal red + clean white', 'deep navy + warning yellow + white'],
  debate: ['split warm amber vs cool teal + white', 'charcoal + signal yellow + white'],
  shock: ['teal-black + glowing amber', 'midnight blue + electric cyan accent'],
  tribute: ['warm sandstone + saffron gold + ivory', 'deep maroon + antique gold + cream'],
  documentary: ['earthy ochre + deep slate + gold', 'forest green-black + warm amber', 'stone grey + terracotta + cream']
};

function buildProThumbPrompt(vr, concept, fmtObj, cls, title, facts, tl) {
  tl._lastPromptCtx = { title, facts, cls };
  const sz = YT_THUMB_SIZES_DB[tl.sizeRatio] || YT_THUMB_SIZES_DB['16:9'];
  const [pxW, pxH] = String(sz.res || '1920x1080').split('x');
  const fontName = getThumbFontName(tl, cls).replace(' Bold', '');
  const lineMode = tl.lineMode || '2line';
  const h1 = String(vr.hook1 || concept?.hookHindi || 'असली प्रमाण?').replace(/\s*\|\s*/g, ' ').trim();
  const h2 = lineMode === '1line' ? '' : String(vr.hook2 || '').replace(/\s*\|\s*/g, ' ').trim();
  const intent = getEffectiveThumbIntent(title, facts, tl);
  const moodKey = (tl.mood && tl.mood !== 'auto') ? tl.mood : intent.mood;
  const moodDir = YT_MOOD_DIRECTIVES[moodKey] || YT_MOOD_DIRECTIVES.curiosity;
  const sc = (vr.shortCode || vr.id || 'A').toUpperCase();
  const nichePal = THUMB_NICHE_PALETTES.find(([re]) => re.test(`${cls?.niche || ''} ${cls?.subNiche || ''}`));
  const basePalettes = nichePal ? [nichePal[1], ...(THUMB_PALETTES[intent.id] || THUMB_PALETTES.documentary).slice(0, 1)] : (THUMB_PALETTES[intent.id] || THUMB_PALETTES.documentary);
  const conceptObj = typeof findThumbConcept === 'function' ? findThumbConcept(vr.layoutId || concept?.layoutId) : null;
  const conceptPal = conceptObj?.palette || '';
  const palettes = conceptPal && !(tl.patternOverride && tl.patternOverride !== 'auto') ? [conceptPal, ...basePalettes.filter(x => x !== conceptPal)].slice(0, 3) : basePalettes;
  const overlayText = (tl.textMode || 'ai') === 'overlay';
  const isVertical = Number(pxH) > Number(pxW);
  const hostPick = getThumbHostPick(tl, intent.id, vr);
  const hasHost = Boolean(hostPick.photo || hostPick.chart);
  const hasOpp = Boolean(tl.opponentPhoto);
  const wantAiOpp = !hasOpp && tl.debatePhotoMode !== 'symbolic' && (fmtObj.id === 'debate' || intent.id === 'debate' || tl.personSceneContext?.mode === 'reply_two_person');
  const play = THUMB_FORMAT_PLAYBOOK[fmtObj.id] || THUMB_FORMAT_PLAYBOOK.documentary;
  const layoutConcept = (tl.patternOverride && tl.patternOverride !== 'auto') ? null : conceptObj;
  const assetCase = hasHost && (hasOpp || wantAiOpp) ? 'full' : hasHost ? 'host' : 'none';
  const formatRule = (assetCase === 'full' ? play.full : assetCase === 'host' ? play.host : play.none) + (!hasHost && hasOpp ? ' The attached person photo is the second subject; do not invent the creator.' : '');

  const imgLines = [];
  const bkP = getBrandKit();
  const typo = bkP.enabled ? brandTypographyLine() : `${fontName} Bold`;
  // Numbered list of the images in the EXACT order the app attaches them (same order as collectThumbSendPack / bridge send),
  // so the image AI knows which picture is which and can never confuse the font sheet or a person with the evidence.
  const sentEvidence = (tl.selectedWikiUrls || []).slice(0, 3).filter(u => tl.wikiDataUrlCache?.[u]);
  const manifest = [];
  if (hostPick.photo) manifest.push('the CREATOR (channel host) — real photo of the presenter');
  if (hostPick.chart) manifest.push('a PHOTO CHART of the same creator (many angles) — identity reference only, never shown as a grid');
  if (!overlayText) manifest.push('the FONT SHEET (dark card titled "FONT SPECIMEN") — lettering style only, never shown in the thumbnail');
  if (hasOpp) manifest.push('the SECOND PERSON — real portrait');
  const evRoles = ['HERO EVIDENCE: large and pin-sharp in the main subject area, lit by the key light', 'SUPPORTING: smaller, beside or behind the hero as a clean inset or soft background layer', 'SUPPORTING: small inset or faded background layer, never competing with the hero'];
  const evLabel = (u) => {
    const m = photoMetaFor(tl, u);
    const t = String(m.title || '').replace(/\.[a-z]{3,4}$/i, '').replace(/[_]+/g, ' ').trim();
    if (m.own && !m.subject) return 'the creator\'s OWN topic photo (uploaded by him; treat it as real evidence)';
    const name = m.subject && !t.toLowerCase().includes(m.subject.toLowerCase()) ? `${m.subject} — ${t}` : (t || m.subject);
    return `REAL PHOTO of "${name.slice(0, 70)}"`;
  };
  const evStart = manifest.length;
  sentEvidence.forEach((u, i) => manifest.push(`${evLabel(u)} → ${evRoles[i]}`));
  if (manifest.length) imgLines.push(`- Attached images, in order (${manifest.length}):\n${manifest.map((m, i) => `  IMAGE ${i + 1} = ${m}`).join('\n')}`);
  if (hostPick.chart) imgLines.push(`- Creator identity: keep his identity exact${hostPick.photo ? '' : `; take from the chart the head angle and expression that best fit this layout (${THUMB_EXPRESSION_BY_INTENT[{ confident: 'debate', curious: 'documentary', smile: 'tribute', shock: 'shock' }[hostPick.want] || ''] || hostPick.want || 'confident'})`}.`);
  if (hostPick.photo) imgLines.push('- CREATOR: STRICT FACE & POSE LOCK (NON-NEGOTIABLE). Place this exact photo AS-IS: identical eyes, lips, mouth, nose, jawline, skin tone, hair, expression, head angle and hand/body pose. Do NOT thicken lips, alter eyes, change pose, beautify or redraw him. ONLY colour grading, rim light and clean background blending.');
  if (!overlayText && bkP.enabled && bkP.sendFontFile) imgLines.push(`- If the font files (${[...new Set([bkP.hindiFont, bkP.englishFont])].map(f => fontMeta(f).file.split('/').pop()).join(', ')}) are also attached, render the headline with those exact fonts.`);
  if (wantAiOpp) imgLines.push(`- No second-person photo is attached: GENERATE an original, photorealistic, AI-created face for the OPPOSING debater — a fictional person, NOT a real or identifiable individual and not resembling any public figure. Look: ${String(tl.opponentAiPrompt || tl.personSceneContext?.poseGuidance || 'mature Indian scholar-type, serious sceptical expression').slice(0, 160)}. Place him on the opposite side facing the creator, matched light, scale and colour grade, sharp natural skin, clean edges.`);
  if (hasOpp) imgLines.push('- SECOND PERSON: keep 100% identical face, eyes, lips and pose AS-IS; place on the opposite side.');
  if (sentEvidence.length) imgLines.push(`- EVIDENCE LOCK (IMAGE ${evStart + 1}${sentEvidence.length > 1 ? `–${evStart + sentEvidence.length}` : ''}): these are the REAL photos for this video. Put EVERY one of them in the thumbnail, exactly as photographed: same shape, carving, script, colours, damage and proportions. Do NOT redraw, "improve", add details, swap them for AI-invented objects or skip any. Only cut out, colour-grade, light-match and composite. Keep them clear of the headline and of faces; one hero only, so the eye lands on it first.`);
  // Found vs not found: the image AI must know what it HAS (attached) and what it must MAKE (no real photo found)
  const aiMake = (tl.photoMissing || []).filter(m => m.ai !== false).slice(0, 3);
  const aiSkip = (tl.photoMissing || []).filter(m => m.ai === false).slice(0, 3);
  const gotSubjects = [...new Set(sentEvidence.map(u => photoMetaFor(tl, u).subject).filter(Boolean))];
  if (gotSubjects.length || aiMake.length) {
    imgLines.push(`- PHOTO CHECKLIST: ${gotSubjects.length ? `real photo attached for — ${gotSubjects.join(', ')}.` : (sentEvidence.length ? `${sentEvidence.length} real photo(s) attached.` : 'no real photo of the topic is attached.')}${aiMake.length ? ` NO photo found for — ${aiMake.map(m => m.name).join(', ')}: you must CREATE these (rules below).` : ''}`);
    const KIND_LOOK = {
      person: 'as a REAL human being photographed in that era: natural skin with pores, real hair and eyes, true Indian features, period-correct clothes, ornaments, hair and beard taken from authentic art and texts of their own time; looks like a real photo, not a statue, painting or drawing',
      deity: 'as in classical Indian temple sculpture, dignified and true to the iconography, photographed like a real museum piece',
      inscription: 'a real weathered ancient stone surface with carved old script, photographed in natural light; do not write readable invented words or fake translations',
      site: 'the real place as it really looks, realistic photograph',
      artifact: 'a realistic museum photograph of the real object',
      book: 'an old manuscript or book shown realistically; no readable invented text'
    };
    aiMake.forEach((m, i) => {
      const role = !sentEvidence.length && !hasHost && i === 0 ? 'the HERO of the layout (large, sharp, key light on it)' : (!sentEvidence.length && i === 0 ? 'the main subject beside the creator (large, sharp)' : 'a supporting element (beside or behind the hero, smaller)');
      imgLines.push(`- CREATE "${m.name}": no photo of it is attached, so generate it yourself, fully PHOTOREALISTIC and historically faithful — ${KIND_LOOK[m.kind] || 'period-correct and true to known historical and archaeological sources, looking like a real photograph'}. Same light, colour grade and quality as the real photos so it blends in. Respectful and premium: never cartoon, anime, 3D-render, fantasy or plastic-AI look, never a modern-looking person, never the face of a real living person. Place it as ${role}. No text label on it.`);
    });
  }
  if (aiSkip.length) imgLines.push(`- Leave out completely: ${aiSkip.map(m => m.name).join(', ')} (no photo, and the creator chose not to have it made).`);
  if (!hasHost) imgLines.push('- No creator photo is attached: do NOT invent a presenter. Make the evidence or the historical subject the hero.');
  if (tl.personSceneContext?.secondPersonName) imgLines.push(`- Context: second subject = ${tl.personSceneContext.secondPersonName} (${tl.personSceneContext.mode}).`);

  const respect = intent.id === 'tribute'
    ? 'Respectful, dignified tone: no red arrows, no crosses, no clash graphics. Warm museum-style light on the heritage subject.'
    : (intent.id === 'exposing' || intent.id === 'debate')
      ? 'At most ONE clean pointer (arrow or circle) highlighting the key proof detail. Never put arrows across faces or text.'
      : 'Use light, not graphics, to guide the eye: one soft spotlight or glow on the key detail.';
  const heritage = cls?.heritageLock ? '\n- Sacred / historical subjects (deities, temples, sculptures, scriptures) must look respectful and authentic, like museum or National Geographic photography.' : '';

  // Deep brief + weak-title help (only when they belong to this title)
  const sameTitle = (t) => String(t || '').trim() === String(title || '').trim();
  const brief = tl.deepBrief && sameTitle(tl.deepBrief.title) ? tl.deepBrief : null;
  const tCheck = tl.titleCheck && sameTitle(tl.titleCheck.title) ? tl.titleCheck : null;
  const weakTitle = Boolean(tCheck && tCheck.score && tCheck.score < 7);
  const briefLines = brief ? [
    brief.mostEngaging && `- Most gripping moment (the thumbnail must show this): ${brief.mostEngaging}`,
    brief.keyEvidence && `- Key evidence to show: ${brief.keyEvidence}`,
    brief.conflict && `- Conflict: ${brief.conflict}`
  ].filter(Boolean).map(l => '\n' + l).join('') : '';
  const afterImage = weakTitle ? `

=== AFTER THE IMAGE ===
8. TITLE HELP (text, after the image)
- The current title scored ${tCheck.score}/10${tCheck.problem ? ` (${tCheck.problem})` : ''}. After the image, write 3 better Hindi YouTube titles for this exact thumbnail: under 70 characters, main search phrase early, same real facts, no false claims. Plain numbered list, nothing else.${tCheck.betterTitles?.length ? `\n- Ideas so far (improve on them): ${tCheck.betterTitles.join(' | ')}` : ''}` : '';

  return `SSIRO THUMBNAIL SPEC v3 — follow every rule exactly.
OUTPUT: generate exactly ONE finished thumbnail image now. Do not ask questions, do not offer options${weakTitle ? '; the only text you write is section 8, after the image' : ', do not reply with text'}.

1. CANVAS
- ${sz.ratio} ${isVertical ? 'vertical' : 'horizontal'} image, ${pxW}x${pxH} px, for ${sz.platform}.
- Most viewers see it on a phone at ~360 px wide: every element must be clear at that size.

2. STORY (understood in 1 second)
- Video title: "${String(title || '').slice(0, 120)}"
- Channel: ${String(state.oauth?.channelTitle || 'Sanaatan Samiksha').slice(0, 60)} — serious, evidence-first history channel; the look must feel premium and trustworthy, not clickbait. Brand = the headline font and colours in section 6; do not add any channel name, logo or handle as text.
- Context: "${String(facts || title || '').replace(/\s+/g, ' ').slice(0, 300)}"
- Emotion: ${intent.label} — ${intent.rule}
- Format: ${fmtObj.name} — ${formatRule}
- Scene for this video: ${concept?.whatIsShown || vr.angle || 'creator reacting to the key proof'}${briefLines}
- ${layoutConcept ? `${conceptPromptLines(layoutConcept)} Follow this layout for where each element stands (people, evidence, headline); colours follow section 4.` : `Suggested layout (adapt freely, colours follow section 4): ${getThumbPosePatternSpec(sc, fmtObj.id, cls, intent.id, tl.patternOverride)}`}
- Originality: this channel uploads often and YouTube flags look-alike thumbnails. Do not fall back on the usual "face on one side, gold text on the other, blue background" template unless the layout above asks for it.
- Mood: ${moodDir}

3. ATTACHED IMAGES
${imgLines.join('\n')}
- Use EVERY attached person and evidence/reference photo — do NOT ignore any attached photo and do NOT invent replacement objects/scenes from scratch (only the items marked CREATE above are made by you). Composite them so the result looks like ONE real photograph: same light direction, same colour temperature, clean edges, no cut-out halos.

4. ART DIRECTION — you decide the final layout using these rules in order
- ONE focal point: the creator's expressive face OR the key evidence fills 35–50% of the frame height.
- Clear hierarchy: ONE hero, the headline, and the other required images (attached or CREATE) as clearly smaller supporting layers. Add nothing else (no collage clutter, no extra icons, no random props).
- Rule of thirds. ${overlayText ? 'Leave the headline area (about 45% of the width on the side away from the main face) clean and darker, with low detail.' : 'Put the headline in the cleanest, darkest area.'} Keep 5% margin on all edges${isVertical ? ' and keep the top 12% and bottom 20% free of important content (Shorts UI)' : ' and keep the bottom-right corner (18% wide × 12% high) empty for the YouTube timestamp'}.
- Depth: sharp subject in front, background darker by ~1.5 stops with soft natural blur (f/2.8 look), subtle rim light separating subject from background.
- Colour: choose the ONE palette below that best matches the evidence photo and the emotion (do not default to blue-and-gold every time): ${palettes.join(' | ')}. Two dominant colours + one accent; the accent is used for headline line 1 and one highlight only.
- Face: ${hasHost ? 'STRICT POSE & FEATURE LOCK: preserve the attached creator photo\'s EXACT facial features (eyes, lips, nose, expression) and EXACT body/hand pose as-is — change ONLY lighting, colour grade, and background.' : (hasOpp ? 'Keep the attached person\'s exact face and pose as-is.' : 'no people; the emotion comes from light, contrast and the reveal of the evidence.')}${hasOpp ? ' The second person keeps their exact attached face and pose.' : ''}
- ${respect}${heritage}
- ${THUMB_SENSITIVITY_RULES}

5. PREMIUM QUALITY (non-negotiable)
- Photorealistic high-end editorial photo, like the best documentary channels on YouTube. NOT cartoon, NOT painting, NOT 3D render, NOT plastic AI skin.
- Pin-sharp focus on eyes and on the evidence detail; natural skin texture and true skin tones.
- Professional colour grade: deep clean blacks (no milky haze), strong but natural contrast, vivid accent colour, gentle vignette.
- Full-HD clarity: no noise, no blur, no compression artifacts, no border.
- ZERO AI WATERMARKS OR LOGOS (CRITICAL): Do NOT place any Gemini sparkle/star logo, ChatGPT logo, AI badge, corner watermark, signature, or brand mark anywhere on the thumbnail (especially bottom-right corner must remain 100% clean).

${overlayText ? `6. NO TEXT IN THE IMAGE
- Do NOT write any text, letters, numbers, captions or logos anywhere. The exact Hindi headline "${h1}${h2 ? ' / ' + h2 : ''}" will be added afterwards in the real font, so keep its area clean (see section 4).` : `6. HEADLINE TEXT — render character-perfect
${h2 ? `- Line 1: "${h1}" — ${bkP.enabled ? `brand colour ${bkP.line1Color}` : 'accent colour of the chosen palette (default golden yellow #FFD700)'}\n- Line 2: "${h2}" — ${bkP.enabled ? `brand colour ${bkP.line2Color}` : 'pure white #FFFFFF'}` : `- Single line only: "${h1}" — ${bkP.enabled ? `brand colour ${bkP.line1Color}` : 'accent colour (default golden yellow #FFD700)'}. Do not add a second line.`}
- Copy the text EXACTLY: same Devanagari letters, every matra, half-letter and nukta, same punctuation. No translation, no extra words.
- Style: CHANNEL BRAND FONT — ${typo}, exactly like the font sheet${bkP.enabled ? ` (this is fixed for every thumbnail; do not swap it for another font even if the design reference uses a different one)` : ''}; NO outline or stroke around the letters (no black line behind the text); on a dark background the clean letters need no backing at all; only where the area behind is light or busy, add a soft feathered dark glow / faded shadow behind the words (blurred, low opacity, no hard edge, no box); line 1 height ≈ ${isVertical ? '12–14' : '26–32'}% of the image height and line 2 ≈ 22–26% (EXTRA BOLD, fills the headline area edge to edge; must read instantly at phone size); aligned to the empty side; never covering faces or the key evidence.
- No other text anywhere in the image.`}

7. AVOID
- Extra people, fake symbols, invented scripts or numbers, wrong script (headline must stay in the exact Devanagari given), any extra words or English captions, watermarks or logos, unreadable small text, busy backgrounds, thick black outline or stroke around letters, hard text boxes, neon outline boxes, emoji, stock-photo look, distorted hands or faces.

FINAL CHECK before output: ${overlayText ? 'no text anywhere • headline area clean' : 'text spelled exactly as given'} • faces identical to attached photos • every attached real photo is used as it is${aiMake.length ? ' • every CREATE item is present and looks like a real photo' : ''} • corner/safe zones clear • readable at phone size. Then output the single image${weakTitle ? ', then section 8' : ''}.${afterImage}`;
}

// Puts the exact headline on a generated image using the REAL font (no AI letter-guessing).
// Highest JPEG quality that still fits YouTube's 2 MB limit (binary search, never below 0.6)
function bestJpegDataUrl(canvas, maxBytes = 1990000) {
  const bytes = (d) => Math.floor((d.length - d.indexOf(',') - 1) * 0.75);
  let out = canvas.toDataURL('image/jpeg', 0.95);
  if (bytes(out) <= maxBytes) return out;
  let lo = 0.6, hi = 0.95, best = canvas.toDataURL('image/jpeg', lo);
  for (let i = 0; i < 5; i++) {
    const mid = (lo + hi) / 2, d = canvas.toDataURL('image/jpeg', mid);
    if (bytes(d) <= maxBytes) { best = d; lo = mid; } else hi = mid;
  }
  return best;
}
// Slot image: keep the original file untouched when it is already fine (no re-encode = no quality loss)
function thumbSlotDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error('File read failed'));
    r.onload = (ev) => {
      const src = ev.target.result;
      const im = new Image();
      im.onerror = () => reject(new Error('Invalid image file'));
      im.onload = () => {
        const w = im.naturalWidth, h = im.naturalHeight;
        if (/^image\/(jpeg|png|webp)$/.test(file.type || '') && (file.size || 0) <= 1900000 && Math.max(w, h) <= 1920) { resolve(src); return; }
        const sc = Math.min(1, 1920 / Math.max(w, h));
        const c = document.createElement('canvas'); c.width = Math.round(w * sc); c.height = Math.round(h * sc);
        const cx = c.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(im, 0, 0, c.width, c.height);
        resolve(bestJpegDataUrl(c));
      };
      im.src = src;
    };
    r.readAsDataURL(file);
  });
}

async function composeRealFontThumbnail(srcUrl, line1, line2 = '', opts = {}) {
  const fontFam = String(opts.font || 'Khand').replace(' Bold', '');
  try { await Promise.all([document.fonts.load(`700 120px "${fontFam}"`, line1 + line2), document.fonts.load('700 120px "Noto Sans Devanagari"', line1 + line2)]); } catch (e) {}
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = srcUrl; });
  // Exact output frame for the chosen size (AI images often come 3:2 or square): cover-crop, so text is never cut later
  const FRAMES = { '16:9': [1280, 720], '9:16': [1080, 1920], '4:5': [1080, 1350], '1:1': [1080, 1080] };
  const ratio = opts.ratio || state.thumbLab?.sizeRatio || '16:9';
  const [W, H] = FRAMES[ratio] || FRAMES['16:9'];
  const vertical = H > W;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  { const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, sc = Math.max(W / iw, H / ih);
    const sw = W / sc, sh = H / sc; ctx.drawImage(img, (iw - sw) / 2, Math.max(0, (ih - sh) * 0.4), sw, sh, 0, 0, W, H); }
  // choose the calmer side (less detail) for the text
  let side = opts.side || 'auto';
  if (side === 'auto' && !vertical) {
    const detail = (x0) => {
      const d = ctx.getImageData(x0, Math.round(H * 0.1), Math.round(W * 0.42), Math.round(H * 0.8)).data;
      let sum = 0, n = 0;
      for (let i = 4; i < d.length; i += 16) { sum += Math.abs(d[i] - d[i - 4]) + Math.abs(d[i + 1] - d[i - 3]); n++; }
      return sum / Math.max(1, n);
    };
    side = detail(0) <= detail(Math.round(W * 0.58)) ? 'left' : 'right';
  }
  const lines = [String(line1 || '').trim(), String(line2 || '').trim()].filter(Boolean);
  const boxW = vertical ? W * 0.92 : W * 0.54;
  const startY = vertical ? H * 0.56 : H * 0.14;
  // readability: measure how dark/calm the text area is; dark areas get no backing
  const area = (() => {
    try {
      const x0 = vertical ? Math.round(W * 0.04) : (side === 'left' ? 0 : Math.round(W * 0.46));
      const y0 = Math.round(startY), w = Math.round(boxW), h = Math.round(Math.min(H - startY, H * (vertical ? 0.4 : 0.6)));
      const d = ctx.getImageData(x0, y0, w, h).data;
      let lum = 0, edge = 0, n = 0;
      for (let i = 4; i < d.length; i += 24) { lum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; edge += Math.abs(d[i] - d[i - 4]); n++; }
      return { lum: lum / Math.max(1, n), edge: edge / Math.max(1, n) };
    } catch (e) { return { lum: 128, edge: 20 }; }
  })();
  const needsLift = area.lum > 70 || area.edge > 18;
  const scrimA = !needsLift ? 0 : Math.min(0.5, 0.18 + Math.max(0, area.lum - 70) / 400 + Math.max(0, area.edge - 18) / 120);
  const g = vertical ? ctx.createLinearGradient(0, H * 0.45, 0, H) : (side === 'left' ? ctx.createLinearGradient(0, 0, W * 0.6, 0) : ctx.createLinearGradient(W, 0, W * 0.4, 0));
  if (scrimA > 0) { g.addColorStop(0, `rgba(0,0,0,${scrimA.toFixed(2)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  let y = startY;
  const bkC = getBrandKit();
  const colors = [opts.accent || (bkC.enabled ? bkC.line1Color : '#FFD700'), opts.second || (bkC.enabled ? bkC.line2Color : '#FFFFFF')];
  try { if (bkC.enabled) await Promise.all([document.fonts.load(`700 120px "${bkC.hindiFont}"`, lines.join('')), document.fonts.load(`700 120px "${bkC.englishFont}"`, 'AB12')]); } catch (e) {}
  lines.forEach((txt, i) => {
    const lineFont = bkC.enabled ? brandFontFor(txt) : fontFam;
    let size = Math.round(H * (vertical ? 0.13 : (i === 0 ? 0.28 : 0.24)));
    const lw = (typeof fontMeta === 'function' && bkC.enabled ? fontMeta(lineFont).weight : 700) || 700;
    ctx.font = `${lw} ${size}px "${lineFont}", "Noto Sans Devanagari", sans-serif`;
    while (ctx.measureText(txt).width > boxW && size > 24) { size -= 4; ctx.font = `${lw} ${size}px "${lineFont}", "Noto Sans Devanagari", sans-serif`; }
    const tw = ctx.measureText(txt).width;
    const x = vertical ? (W - tw) / 2 : (side === 'left' ? W * 0.05 : W * 0.95 - tw);
    y += size;
    // no outline: soft faded glow only when the area needs it
    ctx.fillStyle = colors[i] || '#FFFFFF';
    if (needsLift) { ctx.shadowColor = `rgba(0,0,0,${Math.min(0.75, 0.4 + scrimA).toFixed(2)})`; ctx.shadowBlur = size * 0.32; ctx.shadowOffsetY = size * 0.03; ctx.fillText(txt, x, y); }
    ctx.shadowColor = 'transparent';
    ctx.fillText(txt, x, y);
    y += size * 0.12;
  });
  return bestJpegDataUrl(c);
}

function stripPromptGatesForDirectApi(fullPrompt = '') {
  return String(fullPrompt || '')
    .replace(/=== STEP 0 — CTR TITLE RANKING GATE ===[\s\S]*?(?==== STEP 1)/i, '')
    .replace(/\n*=== AFTER THE IMAGE ===[\s\S]*$/, '')
    .replace(/; the only text you write is section 8, after the image/, ', do not reply with text')
    .replace(/, then section 8\./, '.')
    .replace(/• Check if Creator Portrait[^\n]+/i, '• GENERATE THE FINAL 8K THUMBNAIL IMAGE DIRECTLY NOW using all attached images and rules below.');
}

function buildFallbackSixConcepts(topicTitle, factsText, cls, fmtObj, intentObj, layoutMenu = null) {
  const cleanT = (topicTitle || 'विषय').trim();
  const shortEnt = cleanT.split(/[:|\-–—?]/)[0].trim().split(/\s+/).slice(0, 3).join(' ') || 'प्राचीन प्रमाण';
  const subs = fmtObj.subStyles || [];
  const sampleHooks = [
    { hi: `${shortEnt} | सबूत क्या?`, hg: `${shortEnt} | PROOF?`, en: `${shortEnt} | PROOF?` },
    { hi: `${shortEnt}? | पूरी पड़ताल`, hg: `${shortEnt}? | FULL CHECK`, en: `${shortEnt}? | INVESTIGATED` },
    { hi: `${shortEnt} | प्रमाण देखिए`, hg: `${shortEnt} | SEE PROOF`, en: `${shortEnt} | SEE PROOF` },
    { hi: `${shortEnt} | सच या दावा?`, hg: `${shortEnt} | SACH YA DAAVA?`, en: `${shortEnt} | FACT OR CLAIM?` },
    { hi: `${shortEnt} | स्रोत बोलते हैं`, hg: `${shortEnt} | SOURCES SAY`, en: `${shortEnt} | SOURCES SAY` },
    { hi: `${shortEnt} | नज़र से देखें`, hg: `${shortEnt} | CLOSE LOOK`, en: `${shortEnt} | CLOSE LOOK` }
  ];
  const lays = Array.isArray(layoutMenu) && layoutMenu.length ? layoutMenu : (typeof pickThumbConcepts === 'function' ? pickThumbConcepts(state.thumbLab, cleanT, 6) : []);
  return Array.from({ length: 6 }, (_, i) => {
    const lay = lays[i];
    const sub = lay ? { id: lay.id, name: lay.name, blueprint: lay.layout } : (subs[i % subs.length] || { id: 'doc', name: fmtObj.name, blueprint: 'Balanced rule-of-thirds composition.' });
    const hk = sampleHooks[i];
    return {
      num: i + 1,
      layoutId: lay?.id || '',
      title: `${sub.name}: ${shortEnt}`,
      subStyleName: sub.name,
      subStyleBlueprint: sub.blueprint,
      whatIsShown: `${sub.blueprint} Features crisp focal proof for "${cleanT}".`,
      whatIsShownHindi: `${sub.name} शैली में मुख्य व्यक्ति व "${shortEnt}" का प्रमुख प्रमाण आमने-सामने दिखेगा।`,
      whyItWorks: `Combines ${sub.name} contrast with immediate ${intentObj.label} curiosity.`,
      whyItWorksHindi: `मोबाइल फ़ीड में तुरंत ध्यान खींचने वाला हाई-कंट्रास्ट फ़ॉर्मैट और 2-4 शब्द का पैराडॉक्स हुक।`,
      hookHindi: enforceThumbPunchlineCap(hk.hi, 4),
      hookHinglish: enforceThumbPunchlineCap(hk.hg, 4),
      hookEnglish: enforceThumbPunchlineCap(hk.en, 4)
    };
  });
}

async function urlToCompressedDataUrl(url, maxDim = 960) {
  if (!url) return '';
  if (String(url).startsWith('data:image/')) return url;
  if (state.thumbLab?.wikiDataUrlCache?.[url]) return state.thumbLab.wikiDataUrlCache[url];

  const blobToResizedDataUrl = (blob) => new Promise((resolve) => {
    try {
      const objUrl = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        try {
          const sc = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round((img.width || 512) * sc));
          c.height = Math.max(1, Math.round((img.height || 512) * sc));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          const out = c.toDataURL('image/jpeg', 0.88);
          URL.revokeObjectURL(objUrl);
          resolve(out);
        } catch (e) { URL.revokeObjectURL(objUrl); resolve(''); }
      };
      img.onerror = () => { URL.revokeObjectURL(objUrl); resolve(''); };
      img.src = objUrl;
    } catch (e) { resolve(''); }
  });

  // 1. Try fetch() CORS mode first (avoids browser <img> non-CORS cache poisoning)
  try {
    const r = await fetch(url, { mode: 'cors' });
    if (r.ok) {
      const blob = await r.blob();
      if (blob && blob.type.startsWith('image/')) {
        const dUrl = await blobToResizedDataUrl(blob);
        if (dUrl) {
          state.thumbLab.wikiDataUrlCache = state.thumbLab.wikiDataUrlCache || {};
          state.thumbLab.wikiDataUrlCache[url] = dUrl;
          return dUrl;
        }
      }
    }
  } catch (e) {}

  // 2. If local PC Engine (:5050) is connected, proxy cleanly without CORS restrictions
  if (state.pcEngine?.connected && state.pcEngine?.pin) {
    try {
      const base = (state.pcEngine.url || 'http://127.0.0.1:5050').replace(/\/+$/, '');
      const pr = await fetch(`${base}/api/image_proxy?url=${encodeURIComponent(url)}`, {
        headers: { 'X-SSIRO-PIN': state.pcEngine.pin }
      });
      if (pr.ok) {
        const blob = await pr.blob();
        const dUrl = await blobToResizedDataUrl(blob);
        if (dUrl) {
          state.thumbLab.wikiDataUrlCache = state.thumbLab.wikiDataUrlCache || {};
          state.thumbLab.wikiDataUrlCache[url] = dUrl;
          return dUrl;
        }
      }
    } catch (e) {}
  }

  // 3. Fallback: Image with crossOrigin='anonymous'
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const sc = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round((img.width || 512) * sc));
          c.height = Math.max(1, Math.round((img.height || 512) * sc));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          const out = c.toDataURL('image/jpeg', 0.88);
          state.thumbLab.wikiDataUrlCache = state.thumbLab.wikiDataUrlCache || {};
          state.thumbLab.wikiDataUrlCache[url] = out;
          resolve(out);
        } catch (e) { resolve(''); }
      };
      img.onerror = () => resolve('');
      img.src = url;
    } catch (e) { resolve(''); }
  });
}

async function resolveThumbForVision(rawUrl, label = 'Thumbnail') {
  const safeUrl = sanitizeImageUrl(rawUrl || '');
  if (!safeUrl) return { label, url: '', dataUrl: '', pixelReadable: false };
  if (safeUrl.startsWith('data:image/')) return { label, url: safeUrl, dataUrl: safeUrl, pixelReadable: true };
  let dUrl = await urlToCompressedDataUrl(safeUrl, 800);
  if (!dUrl && safeUrl.includes('i.ytimg.com/vi/')) {
    const hqUrl = safeUrl.replace(/maxresdefault\.jpg|sddefault\.jpg/, 'hqdefault.jpg');
    dUrl = await urlToCompressedDataUrl(hqUrl, 640);
  }
  return { label, url: safeUrl, dataUrl: dUrl, pixelReadable: Boolean(dUrl) };
}

// New thumbnail uploaded: drop the old score and run a real scan on the uploaded image
function rescanThumbAfterUpload(v, dataUrl) {
  v.thumbAudit = null;
  saveState();
  if (!dataUrl) return;
  const tmp = { ...v, thumbUrl: dataUrl };
  inspectVideoThumbnailWithVision(tmp).then((a) => {
    if (!a) return;
    v.thumbAudit = { ...a, newUpload: true };
    saveState();
    try { renderAll(); } catch (e) {}
  }).catch(() => {});
}

async function inspectVideoThumbnailWithVision(video, onStepUpdate = () => {}) {
  if (!video) return null;
  onStepUpdate(1, 'Loading thumbnail…');
  const imgObj = await resolveThumbForVision(video.thumbUrl, 'Current Video Thumbnail');
  if (!imgObj.pixelReadable) {
    showToast('Thumbnail image not loaded — retry', 'error');
    addLog('Thumbnail Scan', `Image not readable for "${String(video.title || '').slice(0, 40)}" — no score given`, 'amber');
    return null;
  }
  onStepUpdate(2, 'Checking thumbnail…');

  const visionPrompt = `You are a VidIQ/MrBeast-level YouTube Thumbnail CTR Vision Auditor.
Analyze ONLY what is actually visible in the attached thumbnail image, together with its Video Title "${video.title || ''}", Views: ${video.views || 0}, Retention: ${video.avgRetention || 0}%, CTR: ${video.ctrEstimated ? 'Unverified' : `${video.ctr}%`}.
Judge the pixels you see; never invent text, faces or objects that are not in the image.
Evaluate strictly: (1) Mobile readability (2-4 words crisp contrast?), (2) Face emotion & focal clarity, (3) Color separation vs YouTube feed, (4) Title-Thumbnail Curiosity Gap.
Return STRICT JSON ONLY:
{
  "score": 0-100,
  "verdict": "strong" | "weak",
  "badgeHindi": "short status badge",
  "summaryHindi": "1-2 crisp sentences explaining exact visual reality",
  "strengths": ["..."],
  "weaknesses": ["specific visual flaw to counter in redesign"],
  "counterSuggestion": "1 crisp counter direction (Format + 2-4 word hook idea)"
}`;

  const res = await runMasterAI({
    taskType: 'vision',
    systemPrompt: 'Return STRICT JSON ONLY. Be honest and strict: mediocre/cluttered thumbnails must score < 75 ("weak") so creator gets concrete redesign help; crisp high-CTR ones score >= 78 ("strong").',
    userPrompt: visionPrompt,
    images: [imgObj],
    temperature: 0.2,
    json: true,
    demoFallbackFn: () => {
      const looksWeak = (video.ctr && video.ctr < 5.5) || (video.healthScore || 0) < 75;
      return JSON.stringify({
        score: looksWeak ? 58 : 84,
        verdict: looksWeak ? 'weak' : 'strong',
        badgeHindi: looksWeak ? '⚠️ CTR के लिए कमजोर — सुधार की ज़रूरत' : '✅ थंबनेल मजबूत है',
        summaryHindi: looksWeak ? 'मोबाइल फ़ीड में टेक्स्ट और फ़ोकस ऑब्जेक्ट के बीच क्यूरियोसिटी कंट्रास्ट कम है।' : 'फ़ोकस, विषय-तालमेल और प्रस्तुति संतुलित दिख रही है।',
        strengths: ['विषय स्पष्ट दिखाई दे रहा है'],
        weaknesses: looksWeak ? ['टेक्स्ट ज़्यादा लंबा या हल्का कंट्रास्ट', 'चेहरे/सबूत पर स्पॉटलाइट ज़ूम की कमी'] : [],
        counterSuggestion: '2–4 शब्दों के पीले-सफ़ेद हुक व -2.5 EV कोबाल्ट-गोल्ड रिम के साथ 6 नए काउंटर डिज़ाइन बनाएं।'
      });
    }
  });
  onStepUpdate(3, 'Preparing report…');
  if (!res || /^(Demo|API Error)/.test(res.providerUsed || '')) {
    showToast('AI Vision unavailable', 'error');
    return null;
  }
  let parsed = null;
  try { parsed = extractJsonFromAI(res.text); } catch (e) { parsed = null; }
  const rawScore = Number(parsed?.score);
  if (!parsed || !Number.isFinite(rawScore) || rawScore <= 0) {
    showToast('AI reply unreadable — retry', 'error');
    addLog('Thumbnail Scan', `Unreadable vision reply from ${res.providerUsed} — no score given`, 'amber');
    return null;
  }
  {
    const score = Math.max(1, Math.min(100, Math.round(rawScore)));
    const verdict = score >= 78 ? 'strong' : 'weak';
    video.thumbAudit = {
      score,
      verdict,
      badgeHindi: parsed.badgeHindi || (verdict === 'strong' ? '✅ Thumbnail Strong (परफेक्ट)' : '⚠️ Weak Thumbnail for CTR'),
      summaryHindi: String(parsed.summaryHindi || '').replace(/\*{2,}/g, ''),
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 3) : [],
      weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses.slice(0, 3) : [],
      counterSuggestion: String(parsed.counterSuggestion || ''),
      pixelScanned: imgObj.pixelReadable,
      providerUsed: res.providerUsed,
      checkedAt: new Date().toISOString()
    };
  }
  saveState();
  return video.thumbAudit;
}

async function smartAutoFetchBestWebPhotos(rawTitle, rawDetails, tl, explicitQuery = '') {
  const titleStr = String(rawTitle || '').trim();
  const fullMat = String(rawDetails || '').trim().slice(0, 1400);
  if (!titleStr && !fullMat && !explicitQuery) return [];

  let queries = [];
  let bookQuery = '';
  let subjects = []; // [{name, kind}] exact English Wikipedia titles of what the topic is about
  tl.personSceneContext = null;
  const cleanSubjects = (arr) => (Array.isArray(arr) ? arr : []).map(x => (typeof x === 'string' ? { name: x, kind: '' } : { name: String(x?.name || '').trim(), kind: String(x?.kind || '').trim() })).filter(x => x.name && x.name.length < 80).slice(0, 4);
  const sameT = (t) => String(t || '').trim() === titleStr;
  const brief = tl.deepBrief && sameT(tl.deepBrief.title) ? tl.deepBrief : null;

  const pre = (explicitQuery && typeof explicitQuery === 'object') ? explicitQuery : null;
  if (pre) explicitQuery = '';
  const typedQ = (!pre && typeof explicitQuery === 'string' && explicitQuery.trim() && explicitQuery.trim() !== titleStr) ? explicitQuery.trim() : '';
  if (pre && Array.isArray(pre.queries) && pre.queries.filter(Boolean).length) {
    queries = pre.queries.map(q => String(q || '').trim()).filter(Boolean).slice(0, 3);
    bookQuery = String(pre.bookQuery || '').trim();
    subjects = cleanSubjects(pre.subjects);
    tl.personSceneContext = { mode: pre.sceneMode || 'single_host_evidence', secondPersonName: String(pre.secondPerson || '').trim(), secondPersonRole: '', poseGuidance: '' };
  } else if (explicitQuery && explicitQuery.trim() && explicitQuery.trim() !== titleStr) {
    queries = [explicitQuery.trim()];
  } else if (getActiveProviders().length > 0) {
    try {
      const res = await runMasterAI({
        taskType: 'reasoning',
        systemPrompt: 'Analyze the Hindi/English YouTube video topic and return STRICT JSON ONLY: {"scene_mode":"reply_two_person | support_two_person | mahapurush_tribute | single_host_evidence","second_person_name":"","second_person_role":"modern_critic | supporting_creator | mahapurush_sage | historical_king | deity_sculpture | none","pose_guidance":"1 crisp sentence describing pose & framing","subjects":[{"name":"exact English Wikipedia article title","kind":"person|book|inscription|site|artifact|deity"}],"queries":["exact English Wikipedia/Commons photo query 1","query 2","query 3"],"book_query":"specific ancient book or manuscript if mentioned"}. subjects = the 1-3 real things the video is actually about (the book, the historical person/mahapurush, the inscription, the site), using exact article titles (e.g. "Ashoka", "Sanchi", "Rummindei pillar inscription", "Tripitaka"). Queries use those exact proper nouns plus what to show (statue, inscription, manuscript, stupa), never generic words alone. If second_person_name exists, Query 1 MUST be their exact English name (e.g. "Emperor Ashoka", "Devdutt Pattanaik", "Adi Shankaracharya statue").',
        userPrompt: `Video Title: "${titleStr}"\nMaterial: "${fullMat}"${brief ? `\nCore subject: ${brief.subject || ''}\nKey evidence: ${brief.keyEvidence || ''}` : ''}`,
        demoFallbackFn: () => '{}'
      });
      const kwRes = extractJsonFromAI(res.text);
      if (kwRes && typeof kwRes === 'object') {
        if (Array.isArray(kwRes.queries)) queries = kwRes.queries.map(q => String(q || '').trim()).filter(Boolean).slice(0, 3);
        if (kwRes.book_query) bookQuery = String(kwRes.book_query).trim();
        subjects = cleanSubjects(kwRes.subjects);
        const spName = String(kwRes.second_person_name || '').trim();
        tl.personSceneContext = {
          mode: kwRes.scene_mode || 'single_host_evidence',
          secondPersonName: spName,
          secondPersonRole: String(kwRes.second_person_role || 'none').trim(),
          poseGuidance: String(kwRes.pose_guidance || '').trim()
        };
        if (spName && !queries.some(q => q.toLowerCase().includes(spName.toLowerCase()))) {
          queries = [spName, ...queries].slice(0, 3);
        }
      }
    } catch (e) {}
  }

  if (!queries.length) {
    queries = [extractWikiSearchKeywords(`${brief?.keyEvidence || ''} ${titleStr} ${fullMat.slice(0, 220)}`, tl.photoCategory || 'all')];
  }
  if (tl.personSceneContext?.secondPersonName && !subjects.some(x => x.name.toLowerCase() === tl.personSceneContext.secondPersonName.toLowerCase())) subjects.push({ name: tl.personSceneContext.secondPersonName, kind: 'person' });
  tl.wikiQuery = typedQ || queries[0];

  // 1. WHAT is needed: what the user typed wins; else the AI's subjects; else the best query
  const hintTok = photoTokens(`${queries.join(' ')} ${PHOTO_CATEGORY_HINTS[tl.photoCategory || 'all'] || ''}`);
  if (!typedQ && bookQuery && !subjects.some(x => x.kind === 'book')) subjects.push({ name: bookQuery, kind: 'book' });
  let resolved = [];
  try { resolved = await resolvePhotoSubjects(typedQ || (subjects.length ? subjects : queries[0])); } catch (e) { resolved = []; }
  subjects = resolved.slice(0, 4);
  tl.photoSubjects = subjects.map(s => ({ name: s.name, kind: s.kind || '', label: s.label || s.name }));

  // 2. photos of each subject from its own article / Commons category / Commons file names (no random full-text hits)
  const perSubject = await Promise.all(subjects.map(s => collectSubjectPhotos(s, hintTok).catch(() => [])));
  const candidates = [];
  const seenUrls = new Set();
  const pushCand = (c) => { if (c && c.url && !seenUrls.has(c.url)) { seenUrls.add(c.url); candidates.push(c); } };
  for (let r = 0; r < 10 && candidates.length < 12; r++) perSubject.forEach(list => { if (list[r] && candidates.length < 12) pushCand(list[r]); });
  if (bookQuery && !typedQ) {
    try {
      const d4 = await photoJson(`https://openlibrary.org/search.json?q=${photoEnc(bookQuery)}&limit=2`);
      (d4?.docs || []).forEach(doc => { if (doc.cover_i) pushCand({ url: `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`, thumb: `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`, title: doc.title || 'Book cover', source: 'Book Cover', subject: (subjects.find(x => x.kind === 'book') || {}).name || bookQuery, rel: 50 }); });
    } catch (e) {}
  }

  const neededNames = subjects.map(s => s.name);
  const setMissing = (haveSubjects) => {
    const prev = new Map((tl.photoMissing || []).map(m => [String(m.name).toLowerCase(), m.ai]));
    const nowLow = new Set(subjects.map(s => s.name.toLowerCase()));
    // earlier "not found" items of this topic stay (a new search for something else must not drop them)
    const keep = (tl.photoMissing || []).filter(m => !nowLow.has(String(m.name).toLowerCase()));
    tl.photoMissing = keep.concat(subjects.filter(s => !haveSubjects.has(s.name.toLowerCase())).map(s => ({ name: s.name, label: s.label || s.name, kind: s.kind || '', ai: prev.has(s.name.toLowerCase()) ? prev.get(s.name.toLowerCase()) !== false : true }))).slice(-6);
  };

  if (!candidates.length) {
    tl.wikiImages = [];
    setMissing(new Set());
    tl.photoSearchStatus = `${neededNames.join(' | ') || queries[0] || ''} • no real photo found`;
    return [];
  }

  // 3. download (white/blank scan) so the AI can look at them
  const loaded = [];
  if (!tl.wikiDataUrlCache) tl.wikiDataUrlCache = {};
  const dlResults = await Promise.all(candidates.map(c => Promise.race([
    (async () => {
      try {
        const dataUrl = await urlToCompressedDataUrl(c.url, 900);
        if (!dataUrl) return c;
        const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = dataUrl; });
        if (img.width < 200 || img.height < 160) return null;
        const tc = document.createElement('canvas'); tc.width = 160; tc.height = 120;
        const tctx = tc.getContext('2d'); tctx.drawImage(img, 0, 0, 160, 120);
        const px = tctx.getImageData(0, 0, 160, 120).data;
        let whiteCount = 0;
        for (let i = 0; i < px.length; i += 4) if (px[i] > 235 && px[i + 1] > 235 && px[i + 2] > 235) whiteCount++;
        if (whiteCount / (160 * 120) > 0.85) return null;
        tl.wikiDataUrlCache[c.url] = dataUrl;
        return { ...c, img, dataUrl };
      } catch (e) { return c; }
    })(),
    new Promise(res => setTimeout(() => res(c), 12000))
  ])));
  dlResults.filter(Boolean).forEach(r => loaded.push(r));
  let finalList = loaded.length ? loaded : candidates.slice(0, 12);

  // 4. AI eye (any vision provider): does each photo REALLY show the asked subject? Wrong ones are removed.
  let pickedIndices = [];
  const withImg = finalList.filter(x => x.img);
  if (withImg.length && getActiveProviders().some(p => VISION_CAPABLE_PROVIDERS.has(p.id))) {
    try {
      const cols = Math.min(4, withImg.length);
      const rows = Math.ceil(withImg.length / cols);
      const sheet = document.createElement('canvas');
      sheet.width = cols * 320; sheet.height = rows * 240;
      const sctx = sheet.getContext('2d');
      sctx.fillStyle = '#090b10'; sctx.fillRect(0, 0, sheet.width, sheet.height);
      withImg.forEach((item, idx) => {
        const x = (idx % cols) * 320, y = Math.floor(idx / cols) * 240;
        const sc = Math.min(312 / item.img.width, 232 / item.img.height);
        const dw = item.img.width * sc, dh = item.img.height * sc;
        sctx.drawImage(item.img, x + 4 + (312 - dw) / 2, y + 4 + (232 - dh) / 2, dw, dh);
        sctx.fillStyle = '#FFD700'; sctx.fillRect(x + 8, y + 8, 30, 24);
        sctx.fillStyle = '#000'; sctx.font = 'bold 16px sans-serif'; sctx.fillText(String(idx + 1), x + 14, y + 26);
      });
      const subjList = subjects.map(s => `"${s.name}"${s.kind ? ` (${s.kind})` : ''}`).join(', ');
      const vres = await runMasterAI({
        taskType: 'vision', json: true, maxTokens: 500, timeoutMs: 30000,
        systemPrompt: 'You check reference photos for a YouTube history thumbnail. Return STRICT JSON ONLY: {"photos":{"1":"<exact subject name from the list, or none>"},"pick":[numbers, best first]}',
        userPrompt: `Video topic: "${titleStr || typedQ}". Subjects asked for: ${subjList}. The contact sheet shows numbered photos 1-${withImg.length}. For EVERY number say which listed subject the photo clearly and really shows (a statue, relief, painting or real photo of that person; the real pillar, inscription, site, object or book), or "none" if it shows anything else (another person, an unrelated modern scene, a map, a logo, a plain text page, a different building). Then "pick" up to 3 of the matching photos that work best in a thumbnail (sharp, no watermark, not text-heavy), covering different subjects first.`,
        images: [{ dataUrl: sheet.toDataURL('image/jpeg', 0.82), label: 'Numbered contact sheet' }],
        demoFallbackFn: () => '{}'
      });
      const pj = extractJsonFromAI(vres.text || '');
      const verdict = pj && typeof pj.photos === 'object' && pj.photos ? pj.photos : null;
      if (verdict && Object.keys(verdict).length >= Math.ceil(withImg.length / 2)) {
        const byLow = new Map(subjects.map(s => [s.name.toLowerCase(), s.name]));
        const bad = new Set();
        withImg.forEach((item, idx) => {
          const v = String(verdict[String(idx + 1)] ?? '').trim();
          if (!v) return;
          if (/^none$/i.test(v)) { bad.add(item); return; }
          const hit = byLow.get(v.toLowerCase()) || subjects.find(s => v.toLowerCase().includes(s.name.toLowerCase()) || s.name.toLowerCase().includes(v.toLowerCase()))?.name;
          if (hit) { item.subject = hit; item.checked = true; }
        });
        const pickNums = Array.isArray(pj.pick) ? pj.pick.map(n => Number(n) - 1).filter(n => n >= 0 && n < withImg.length && !bad.has(withImg[n])) : [];
        const pickedItems = pickNums.map(n => withImg[n]);
        finalList = finalList.filter(x => !bad.has(x));
        pickedIndices = pickedItems.slice(0, 3).map(x => finalList.indexOf(x)).filter(i => i >= 0);
      }
    } catch (e) {}
  }
  if (!pickedIndices.length) {
    // no AI eye: one best photo per subject (article photos first)
    const seenSubj = new Set();
    finalList.forEach((x, i) => { if (pickedIndices.length < 3 && !seenSubj.has(x.subject)) { seenSubj.add(x.subject); pickedIndices.push(i); } });
  }

  tl.wikiImages = finalList.map(x => ({ url: x.url, thumb: x.dataUrl || x.thumb, title: x.title, source: x.source, subject: x.subject || '' }));
  setMissing(new Set(finalList.map(x => String(x.subject || '').toLowerCase()).filter(Boolean)));
  if (!Array.isArray(tl.selectedWikiUrls)) tl.selectedWikiUrls = [];
  pickedIndices.forEach(i => {
    const u = tl.wikiImages[i]?.url;
    if (u && !tl.selectedWikiUrls.includes(u) && tl.selectedWikiUrls.length < 3) { tl.selectedWikiUrls.push(u); rememberPhotoMeta(tl, u); }
  });
  tl.photoSearchStatus = `${neededNames.join(' | ')} • ${tl.wikiImages.length} photos${tl.photoMissing.length ? ` • not found: ${tl.photoMissing.map(m => m.label || m.name).join(', ')}` : ''}`;
  return tl.wikiImages;
}

async function generateWithLocalGpu(prompt, sizeRatio = '16:9') {
  const dims = sizeRatio === '9:16' ? [768, 1344] : sizeRatio === '1:1' ? [1024, 1024] : sizeRatio === '4:5' ? [896, 1120] : [1344, 768];
  try {
    const res = await fetchWithTimeout('http://127.0.0.1:7860/sdapi/v1/txt2img', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: String(prompt || '').slice(0, 1400),
        negative_prompt: 'blurry, low quality, watermark, deformed, extra fingers, bad anatomy',
        width: dims[0],
        height: dims[1],
        steps: 20,
        cfg_scale: 6.5
      })
    }, 90000);
    if (!res.ok) return '';
    const data = await res.json().catch(() => ({}));
    const b64 = data?.images?.[0];
    return b64 ? `data:image/png;base64,${b64}` : '';
  } catch (e) {
    return '';
  }
}

async function generateThumbConceptsAndVariantsCore({ topicTitle, sourceFacts, cls, tl, counterHint = '' }) {
  const fmtObj = YT_THUMB_FORMATS_DB[tl.formatId] || YT_THUMB_FORMATS_DB.documentary;
  const activeSub = fmtObj.subStyles.find(s => s.id === tl.subStyleId) || fmtObj.subStyles[0];
  const intentObj = getEffectiveThumbIntent(topicTitle, sourceFacts, tl);
  const hostPick = typeof getThumbHostPick === 'function' ? getThumbHostPick(tl) : { photo: tl.hostPhoto, tag: 'auto' };
  const hasHost = Boolean(hostPick?.photo || tl.hostPhoto);
  const selectedFontName = typeof getThumbFontName === 'function' ? getThumbFontName(tl) : (tl.selectedFont || 'auto');
  const wikiTitles = (tl.selectedWikiUrls || []).map(u => { const m = photoMetaFor(tl, u); return m.subject ? `${m.subject}: ${m.title}` : (m.title || u.split('/').pop()); }).filter(Boolean);
  const aiMakeNames = (tl.photoMissing || []).filter(m => m.ai !== false).map(m => m.name);
  const rawPhotoInput = `${topicTitle} ${sourceFacts.slice(0, 400)}`.trim();
  const fallbackQuery = extractWikiSearchKeywords(rawPhotoInput, tl.photoCategory || 'all');
  // Fresh, topic-matched layout menu (recently used layouts are pushed back)
  const layoutMenu = pickThumbConcepts(tl, `${topicTitle} ${String(sourceFacts || '').slice(0, 800)}`, 10);

  // Run 6-Concept/Hook AI + Smart Non-Copyright Photo Fetcher (only if user hasn't already selected web photos)
  const [aiRes] = await Promise.all([
    runMasterAI({
      taskType: 'reasoning',
      json: true,
      maxTokens: 4000,
      fresh: Boolean(tl.__freshRun),
      systemPrompt: `You are India's #1 YouTube Thumbnail Art Director & Copywriter. Return STRICT JSON ONLY:
{
  "topicBrief": "3 crisp Hindi/Hinglish sentences explaining what this video covers, key facts/figures, and visual mood",
  "deepBrief": {"subject":"1 Hindi sentence: what the video is really about","mostEngaging":"1-2 Hindi sentences: the single most gripping claim, clash, evidence or reveal in the material (the thumbnail must show THIS)","keyEvidence":"English: the one concrete object, document, place or person that proves it","conflict":"English: who vs who or claim vs proof, empty if none","viewerQuestion":"1 Hindi question that is in the viewer's mind"},
  "titleCheck": {"score":7,"problemHindi":"1 short Hindi line on what is weak in the title, empty if strong","betterTitles":["3 Hindi titles under 70 characters, same facts, stronger curiosity"]},
  "recommendedFormat": "documentary | debate | podcast | explainer | news | mystery_rev",
  "recommendedIntent": "exposing | shock | tribute | debate | documentary",
  "curiosityQuestion": "sharp viewer hook question",
  "bestVisualAnchor": "strongest foreground visual proof + person",
  "hooks": [
    {"hindi":"3-6 words Line 1 | Line 2","hinglish":"2-4w","english":"2-4w","score":9.3},
    {"hindi":"3-6 words question","hinglish":"...","english":"...","score":9.0},
    {"hindi":"3-6 words twist","hinglish":"...","english":"...","score":8.8}
  ],
  "concepts": [
    {"num":1,"layoutId":"one id from LAYOUT MENU","title":"plain-words description of what is visible, 5-9 words","whatIsShown":"2 crisp English sentences: THIS topic's real subject, evidence and people placed in that layout","whatIsShownHindi":"2 सरल हिंदी वाक्य","whyItWorksHindi":"1 वाक्य क्यों क्लिक होगा","hookHindi":"3-6 words","hookHinglish":"3-6 words","hookEnglish":"3-6 words"}
  ]
}
STRICT RULES:
0. FACT LOCK: hooks and concepts may ONLY use names, numbers, places, dates and claims present in the Title / Description & Video Context. NEVER invent years, counts, inscriptions or discoveries. If no number exists in the material, use no number.
1. USER SELECTION LOCK: Strictly respect the user's chosen Format, Sub-Style, Brand Font, Mood, Pattern, Host Face, and Attached Internet Photos. Build every concept around the exact assets the user selected! Items listed under "to be AI-made" have no real photo: plan them as AI-created visuals, never as attached photos.
2. "concepts" MUST have EXACTLY 6 items and each MUST use a DIFFERENT layoutId from the LAYOUT MENU (the menu is ordered fresh-first for this channel; prefer the top ones that truly fit this topic). Never describe a generic "face on one side, text on the other" scene: place THIS video's real subject, evidence and people exactly as that layout says. YouTube penalises channels whose thumbnails all look alike, so the 6 must look clearly different from each other.
3. HOOKS (this decides the click): write like a real Hindi YouTuber speaking, NOT like an AI. Each hook = 2 short lines "Line 1 | Line 2", 3-6 words TOTAL, every line a COMPLETE phrase (never cut a sentence in the middle, never end on का/की/के/में/क्या-alone). Line 1 = the bold claim or the surprising concrete thing; Line 2 = the twist / the question / the contrast. It MUST contain at least one CONCRETE anchor taken from the Title/Context (a name, place, object, inscription, number that really appears there). All 6 concept hooks MUST use 6 DIFFERENT angles and DIFFERENT opening words: (1) bold claim, (2) sharp question, (3) number or date contrast, (4) clash / "they say vs proof", (5) challenge to the viewer or opponent, (6) reversal / hidden-fact. BANNED filler (never use): सच, असली सच, पूरा सच, पूरी पड़ताल, सबूत क्या, प्रमाण देखिए, स्रोत बोलते, नज़र, रहस्य, खुलासा, 99% लोग, पूरा विश्लेषण, अंतिम निष्कर्ष. Good style examples (pattern only, use the real facts): "इस पत्थर पर लिखा है | जो छुपाया गया", "दावा 2000 साल का | पर लेख 300 साल का", "इतिहासकार चुप क्यों? | यह शिलालेख देखो".
4. Concept "title" = what the viewer SEES, in plain words (5-9 words, e.g. "शिलालेख के सामने गंभीर मुद्रा में मैं"), NEVER a style name and NEVER a copy of the hook.
5. DEEP BRIEF FIRST: read the whole material, decide deepBrief.mostEngaging, then build EVERY concept and hook around that moment and its keyEvidence (not around generic channel visuals).
6. TITLE CHECK: score the given title 1-10 for search clarity + curiosity. betterTitles must keep the real names/facts from the material, put the main search phrase early, never lie or overpromise.`,
      userPrompt: `Title: ${topicTitle}
Size Ratio: ${tl.sizeRatio || '16:9'} | Line Mode: ${tl.lineMode || '2line'}
Format: ${fmtObj.name}
Intent: ${intentObj.label} (${intentObj.rule}) | Mood: ${tl.mood || 'auto'} | Pattern: ${tl.patternOverride || 'auto'}
Brand Font: ${selectedFontName}
Niche: ${cls.niche}
Available Photos: creator_face=${hasHost ? `YES (expression: ${hostPick?.tag || tl.expressionOverride || 'auto'})` : 'NO'}, second_person=${tl.opponentPhoto ? 'YES (uploaded)' : (tl.debatePhotoMode === 'my_plus_ai' && tl.opponentAiPrompt ? `AI (${tl.opponentAiPrompt})` : 'NO')}, attached_internet_photos=${(tl.selectedWikiUrls || []).length}${wikiTitles.length ? ` [${wikiTitles.slice(0, 5).join(', ')}]` : ''}${aiMakeNames.length ? `, to be AI-made (no real photo found)=[${aiMakeNames.join(', ')}]` : ''}.
LAYOUT MENU (id — name — layout):
${layoutMenu.map(c => `${c.id} — ${c.name} — ${c.layout}`).join('\n')}
${tl.customLockedHook ? `User Locked Headline: ${tl.customLockedHook}\n` : ''}${counterHint ? `CRITICAL COUNTER-DESIGN TARGET (Fix these old thumbnail flaws!): ${counterHint}\n` : ''}Description & Video Context:\n${sampleThumbSource(sourceFacts, 6000)}`,
      demoFallbackFn: () => JSON.stringify({
        curiosityQuestion: `${topicTitle} का असली प्रमाण क्या है?`,
        bestVisualAnchor: activeSub.blueprint,
        hooks: buildFallbackSixConcepts(topicTitle, sourceFacts, cls, fmtObj, intentObj).slice(0, 3).map((c, idx) => ({ hindi: c.hookHindi, hinglish: c.hookHinglish, english: c.hookEnglish, score: Number((9.3 - idx * 0.3).toFixed(1)) })),
        concepts: buildFallbackSixConcepts(topicTitle, sourceFacts, cls, fmtObj, intentObj, layoutMenu)
      })
    }),
    ((tl.selectedWikiUrls && tl.selectedWikiUrls.length) || (tl.photoTopicKey && tl.photoTopicKey === topicTitle)) ? Promise.resolve(tl.selectedWikiUrls || []) : smartAutoFetchBestWebPhotos(topicTitle, sourceFacts, tl).then(r => { tl.photoTopicKey = topicTitle; return r; }).catch(() => [])
  ]);

  const bannedCliche = THUMB_BANNED_HOOK_RE;
  try {
    const parsed = extractJsonFromAI(aiRes.text);
    if (parsed.topicBrief && tl.inputMode === 'title' && String(tl.docText || '').trim().length < 40) {
      tl.docText = String(parsed.topicBrief).trim(); tl.docAutoKey = topicTitle;
    }
    if (parsed.recommendedIntent && !tl.intentLock && (!tl.intent || tl.intent === 'auto')) {
      tl.intentAuto = String(parsed.recommendedIntent).toLowerCase();
    }
    if (parsed.recommendedFormat && YT_THUMB_FORMATS_DB[parsed.recommendedFormat] && !tl.formatLock && tl.overrideFormat === 'auto') {
      tl.formatId = parsed.recommendedFormat;
      tl.subStyleId = YT_THUMB_FORMATS_DB[tl.formatId].subStyles[0]?.id || tl.subStyleId;
    }
    let rawConcepts = Array.isArray(parsed.concepts) ? parsed.concepts.filter(c => c && typeof c === 'object' && (c.title || c.whatIsShown || c.hookHindi)) : [];
    // A reply cut short by the token limit still gives its complete concepts; the rest are filled so there are always 6
    if (rawConcepts.length < 6) rawConcepts = [...rawConcepts, ...buildFallbackSixConcepts(topicTitle, sourceFacts, cls, fmtObj, intentObj, layoutMenu).slice(rawConcepts.length)];
    const usedLayouts = new Set();
    const layoutFor = (wanted) => {
      let hit = layoutMenu.find(m => m.id === wanted && !usedLayouts.has(m.id)) || layoutMenu.find(m => !usedLayouts.has(m.id)) || layoutMenu[0];
      if (hit) usedLayouts.add(hit.id);
      return hit;
    };
    tl.concepts = rawConcepts.slice(0, 6).map((c, i) => {
      const lay = layoutFor(String(c.layoutId || '').trim());
      return {
      num: i + 1,
      layoutId: lay?.id || '',
      title: c.title || `Concept ${i + 1}`,
      subStyleName: lay?.name || fmtObj.name,
      subStyleBlueprint: lay?.layout || activeSub.blueprint,
      whatIsShown: c.whatIsShown || lay?.layout || activeSub.blueprint,
      whatIsShownHindi: c.whatIsShownHindi || c.whatIsShown || '',
      whyItWorks: c.whyItWorks || '',
      whyItWorksHindi: c.whyItWorksHindi || c.whyItWorks || '',
      hookHindi: (() => { const h = enforceThumbPunchlineCap(c.hookHindi, 6); return h && !bannedCliche.test(h) ? h : ''; })(),
      hookHinglish: enforceThumbPunchlineCap(c.hookHinglish, 6) || 'REAL PROOF?',
      hookEnglish: enforceThumbPunchlineCap(c.hookEnglish, 6) || 'REAL PROOF?'
      };
    });
    logThumbConcepts(tl.concepts.map(c => c.layoutId), 'offer');
    const rawHooks = Array.isArray(parsed.hooks) && parsed.hooks.length ? parsed.hooks : tl.concepts.slice(0, 3).map(c => ({ hindi: c.hookHindi, hinglish: c.hookHinglish, english: c.hookEnglish, score: 9.0 }));
    tl.hooksPreview = rawHooks.slice(0, 3).map(h => {
      const hi = enforceThumbPunchlineCap(h.hindi, 6);
      return {
        hindi: (hi && !bannedCliche.test(hi)) ? hi : tl.concepts[0].hookHindi,
        hinglish: enforceThumbPunchlineCap(h.hinglish, 6) || 'REAL PROOF?',
        english: enforceThumbPunchlineCap(h.english, 6) || 'REAL PROOF?',
        score: h.score || 9.0
      };
    });
    const db = parsed.deepBrief && typeof parsed.deepBrief === 'object' ? parsed.deepBrief : null;
    tl.deepBrief = db ? {
      title: topicTitle, subject: String(db.subject || '').slice(0, 300), mostEngaging: String(db.mostEngaging || '').slice(0, 400),
      keyEvidence: String(db.keyEvidence || '').slice(0, 200), conflict: String(db.conflict || '').slice(0, 200),
      viewerQuestion: String(db.viewerQuestion || '').slice(0, 200)
    } : null;
    const tc = parsed.titleCheck && typeof parsed.titleCheck === 'object' ? parsed.titleCheck : null;
    tl.titleCheck = tc ? {
      title: topicTitle, score: Math.max(1, Math.min(10, Number(tc.score) || 0)) || null,
      problem: String(tc.problemHindi || '').slice(0, 200),
      betterTitles: (Array.isArray(tc.betterTitles) ? tc.betterTitles : []).map(t => String(t || '').trim()).filter(Boolean).slice(0, 3)
    } : null;
    tl.researchInsights = { curiosityQuestion: parsed.curiosityQuestion || '', bestVisualAnchor: parsed.bestVisualAnchor || activeSub.blueprint };
    tl.detected = { ...cls, aiGenerated: !String(aiRes.providerUsed || '').includes('Demo'), summary: aiRes.providerUsed };
    tl.hookWarn = String(aiRes.providerUsed || '').includes('Demo') ? 'AI key सक्रिय नहीं — ये टेम्पलेट हुक हैं। AI Manager में Gemini/OpenAI key जोड़ें।'
      : /^API Error/.test(aiRes.providerUsed || '') ? 'AI अभी व्यस्त था — टेम्पलेट हुक दिख रहे हैं। "↻ Fresh ideas" दबाएँ।' : '';
  } catch (e) {
    tl.concepts = buildFallbackSixConcepts(topicTitle, sourceFacts, cls, fmtObj, intentObj, layoutMenu);
    tl.hooksPreview = tl.concepts.slice(0, 3).map((c, idx) => ({ hindi: c.hookHindi, hinglish: c.hookHinglish, english: c.hookEnglish, score: 9.2 - idx * 0.2 }));
    tl.detected = { ...cls, aiGenerated: false };
    tl.hookWarn = 'AI जवाब पढ़ नहीं पाया — टेम्पलेट हुक दिख रहे हैं। दोबारा चलाएँ।';
  }

  tl.selectedConceptIdx = 0;
  tl.generatedImages = {};
  tl.variants = buildDynamicThreeVariants(topicTitle, sourceFacts, cls, tl);
  return aiRes.providerUsed;
}

// Which YouTube video a Thumbnail Lab "Push" would change. Only the video the creator picked
// (Video mode) or his own video pasted as a link — never a fallback, so a new topic's
// thumbnail can't land on the latest upload by mistake.
function thumbPushTarget() {
  const tl = state.thumbLab || {};
  const vids = state.videos || [];
  if (tl.inputMode === 'video') return getSelectedVideo() || null;
  const lid = tl.linkSource?.id || (typeof thumbLinkVideoId === 'function' ? thumbLinkVideoId(tl.manualTitle || '') : '');
  return lid ? (vids.find(x => x.id === lid) || null) : null;
}

async function handoffVideoToThumbnailLab(video) {
  if (!video) return;
  closeModal();
  const tl = state.thumbLab;
  state.selectedVideoId = video.id;
  tl.inputMode = 'video';
  tl.manualTitle = video.title || '';
  tl.docText = [video.description, video.transcript].filter(Boolean).join('\n\n').slice(0, 4000);
  tl.sizeRatio = video.type === 'Short' ? '9:16' : '16:9';

  const safeOldThumb = sanitizeImageUrl(video.thumbUrl);
  if (tl.handoffVideoId !== video.id || !tl.slots[0]) {
    tl.slots = [safeOldThumb || null, null, null];
    tl.winnerSlot = 0;
    tl.arenaReview = null;
    tl.handoffVideoId = video.id;
  }

  const intentObj = detectThumbIntent(video.title || '', tl.docText, 'auto');
  tl.formatId = intentObj.fmt || 'documentary';
  tl.subStyleId = YT_THUMB_FORMATS_DB[tl.formatId]?.subStyles[0]?.id || '';
  tl.intent = 'auto';
  tl.handoffProgress = {
    active: true, step: 1, videoTitle: video.title,
    msg: '1/3: Analyzing current thumbnail…'
  };
  tl.handoffBanner = '';
  state.activeTab = 'thumbnail';
  renderAll();

  const pj = window.SSIRO_Progress ? SSIRO_Progress.begin({ hi: 'पुराने थंबनेल का नया डिज़ाइन', en: 'Redesigning the old thumbnail' }, { step: { hi: 'पुराना थंबनेल देख रहा है', en: 'Looking at the old thumbnail' }, to: 15 }) : null;
  const updateProgressUi = (step, msg) => {
    if (pj) pj.step(step >= 3 ? { hi: 'प्रॉम्प्ट तैयार कर रहा है', en: 'Preparing the prompt' } : { hi: 'कमियाँ देखकर 6 कॉन्सेप्ट बना रहा है', en: 'Spotting weak points, making 6 concepts' }, step >= 3 ? 95 : 15, step >= 3 ? 99 : 95);
    tl.handoffProgress = { active: true, step, videoTitle: video.title, msg };
    const box = document.getElementById('thumbHandoffProgressBox');
    if (box) {
      const txtEl = box.querySelector('[data-hp-msg]');
      const barEl = box.querySelector('[data-hp-bar]');
      if (txtEl) txtEl.textContent = msg;
      if (barEl) barEl.style.width = `${Math.round((step / 3) * 100)}%`;
    }
  };

  try {
    updateProgressUi(2, '2/3: Building concepts & hooks…');
    const cls = autoClassifyTopicClient(`${video.title} ${tl.docText.slice(0, 500)}`, tl.formatId === 'debate' ? 'debate' : 'auto', tl.selectedFont);
    const weaknesses = (video.thumbAudit?.weaknesses || []).join('; ');
    const counterHint = weaknesses
      ? `Old thumbnail flaws to COUNTER: ${weaknesses}. Suggestion: ${video.thumbAudit?.counterSuggestion || ''}`
      : `Design fresh high-CTR counter-angles superior to the existing thumbnail of "${video.title}".`;
    const provUsed = await generateThumbConceptsAndVariantsCore({
      topicTitle: video.title,
      sourceFacts: tl.docText || video.title,
      cls, tl, counterHint
    });
    updateProgressUi(3, '3/3: Prompts ready');
    tl.handoffProgress = null;
    tl.handoffBanner = weaknesses
      ? `पुराने थंबनेल की कमियों (${weaknesses.slice(0, 120)}) को काउंटर करने के लिए 6 नए कॉन्सेप्ट व प्रॉम्प्ट तैयार हैं (${provUsed})।`
      : `वीडियो डेटा व पुराना थंबनेल (Slot A) लोड हो गया — नीचे किसी वैरिएंट से ChatGPT/Gemini में नया बनाकर Slot B/C में लगाएँ!`;
    addLog('Thumbnail Lab', `Loaded "${video.title.slice(0, 32)}" (Old Thumb → Slot A) & built 6 counter concepts`, 'emerald');
    showToast('✅ Strategy & prompts ready');
    if (pj) pj.done({ hi: '6 नए कॉन्सेप्ट तैयार', en: '6 new concepts ready' });
  } catch (err) {
    tl.handoffProgress = null;
    if (pj) pj.fail('⚠️ ' + String(err.message || '').slice(0, 80));
    showToast(`Handoff note: ${err.message}`, 'info');
  }
  renderAll();
}

async function compareArenaThumbnailsWithVision(onProgress = () => {}) {
  const tl = state.thumbLab;
  const v = getSelectedVideo();
  const title = (tl.inputMode === 'video' && v?.title) ? v.title : (tl.manualTitle || 'YouTube Video');
  const loaded = ['A', 'B', 'C'].map((ltr, idx) => ({
    idx, ltr,
    role: idx === 0 && tl.handoffVideoId ? 'Slot A (Old / Current)' : `Slot ${ltr} (New Design)`,
    src: sanitizeImageUrl(tl.slots[idx])
  })).filter(s => s.src);

  if (loaded.length < 2) {
    showToast('Add at least 2 thumbnails', 'info');
    return null;
  }
  onProgress('Preparing images…');
  const imgs = await Promise.all(loaded.map(s => resolveThumbForVision(s.src, s.role)));
  onProgress(`Comparing ${loaded.length} thumbnails…`);

  const res = await runMasterAI({
    taskType: 'vision',
    systemPrompt: `You are a YouTube A/B Thumbnail CTR Judge. Compare ALL attached thumbnails side-by-side for Video Title: "${title}".
Return STRICT JSON ONLY:
{
  "winnerSlotLabel": "A" | "B" | "C",
  "headlineHindi": "1 crisp sentence naming the winner and why it beats the old/other designs",
  "slots": [
    {"label":"A","score":0-100,"verdict":"Old / Current | Runner-Up | Best CTR Winner","reviewHindi":"2 short sentences: what works + any flaw/fix"}
  ]
}`,
    userPrompt: `Compare these ${loaded.length} thumbnails for "${title}": ${loaded.map(s => s.role).join(' vs ')}.`,
    images: imgs.filter(im => im.dataUrl || im.url),
    demoFallbackFn: () => {
      const winLtr = loaded[loaded.length - 1].ltr;
      return JSON.stringify({
        winnerSlotLabel: winLtr,
        headlineHindi: `🏆 Slot ${winLtr} नया डिज़ाइन पुराने थंबनेल की तुलना में मोबाइल फ़ीड पर ज़्यादा साफ़ और क्लिक-योग्य दिखता है।`,
        slots: loaded.map((s, i) => ({
          label: s.ltr,
          score: i === loaded.length - 1 ? 91 : (s.idx === 0 ? 58 : 83),
          verdict: i === loaded.length - 1 ? '🏆 Best CTR Winner' : (s.idx === 0 ? 'Old / Current' : 'Strong Option'),
          reviewHindi: i === loaded.length - 1 ? 'बड़ा फ़ॉन्ट, बेहतर कंट्रास्ट और साफ़ क्यूरियोसिटी हुक।' : 'तुलना में हल्का कंट्रास्ट या छोटा टेक्स्ट।'
        }))
      });
    }
  });

  if (/^(Demo|API Error)/.test(res.providerUsed || '')) {
    showToast('AI Vision unavailable — add a Gemini key', 'error');
    return null;
  }
  try {
    const parsed = extractJsonFromAI(res.text);
    const winIdx = Math.max(0, ['A', 'B', 'C'].indexOf(String(parsed.winnerSlotLabel || 'B').trim().toUpperCase()[0]));
    tl.arenaReview = {
      winnerSlot: winIdx,
      headlineHindi: String(parsed.headlineHindi || '').replace(/\*{2,}/g, ''),
      slots: Array.isArray(parsed.slots) ? parsed.slots : [],
      providerUsed: res.providerUsed
    };
    tl.winnerSlot = winIdx;
  } catch (e) {
    tl.arenaReview = {
      winnerSlot: loaded[loaded.length - 1].idx,
      headlineHindi: String(res.text || '').replace(/\*{2,}/g, '').slice(0, 220),
      slots: [],
      providerUsed: res.providerUsed
    };
  }
  saveState();
  return tl.arenaReview;
}

async function fetchRealChannelAnalytics(token, days = 28) {
  if (!token) return null;
  try {
    const authHdr = { 'Authorization': `Bearer ${token}` };
    const endD = new Date().toISOString().slice(0, 10);
    const start28 = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
    const start14 = new Date(Date.now() - 28 * 86400000).toISOString().slice(0, 10); // 28 daily rows → weekly report (last 7 vs previous 7)
    const sumUrl = `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${start28}&endDate=${endD}&metrics=views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,subscribersLost,likes,comments,shares`;
    const dailyUrl = `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${start14}&endDate=${endD}&dimensions=day&sort=day&metrics=views,estimatedMinutesWatched,subscribersGained`;
    const [sumRes, dayRes] = await Promise.all([
      fetch(sumUrl, { headers: authHdr }),
      fetch(dailyUrl, { headers: authHdr })
    ]);
    if (!sumRes.ok) return null;
    const sumData = await sumRes.json();
    const row = (sumData.rows && sumData.rows[0]) || [];
    let dailyRows = [];
    if (dayRes.ok) {
      const dayData = await dayRes.json();
      dailyRows = (dayData.rows || []).slice(-28).map(r => ({
        day: r[0],
        views: Number(r[1] || 0),
        watchMin: Number(r[2] || 0),
        subs: Number(r[3] || 0)
      }));
    }
    const views = Number(row[0] || 0);
    const watchMinutes = Number(row[1] || 0);
    const avgViewDurSec = Math.round(Number(row[2] || 0));
    const avgRetentionPct = Number(Number(row[3] || 0).toFixed(1));
    const subsGained = Number(row[4] || 0);
    const subsLost = Number(row[5] || 0);
    return {
      fetchedAt: new Date().toISOString(),
      periodDays: days,
      summary: {
        views,
        watchHours: Number((watchMinutes / 60).toFixed(1)),
        avgViewDurSec,
        avgRetentionPct,
        subsGained,
        subsLost,
        netSubs: subsGained - subsLost,
        likes: Number(row[6] || 0),
        comments: Number(row[7] || 0),
        shares: Number(row[8] || 0)
      },
      dailyRows
    };
  } catch (e) {
    return null;
  }
}

function analyzeChannelDnaAndSkill(ch, videos = []) {
  const list = videos || [];
  const prevBrain = ch?.channelBrain || {};
  const shorts = list.filter(x => x.type === 'Short');
  const longs = list.filter(x => x.type === 'Video' || x.type === 'Long Video');
  const lives = list.filter(x => x.type === 'Live' || x.type === 'Live Stream');

  const dominantFormat = shorts.length > longs.length * 1.3
    ? 'Shorts-First Channel'
    : lives.length > longs.length * 0.4
      ? 'Live Stream + Clips Hybrid'
      : shorts.length > 0 && longs.length > 0
        ? 'Long Video + Shorts Mix'
        : 'Long-Form Explainer / Documentary';

  const sampleText = list.slice(0, 15).map(x => `${x.title || ''} ${x.description || ''}`).join(' ');
  const hindiChars = (sampleText.match(/[\u0900-\u097F]/g) || []).length;
  const languageTone = hindiChars >= 25 ? 'Hindi / Hinglish Creator' : 'English / Global Creator';

  const stop = new Set(['that', 'this', 'with', 'from', 'what', 'when', 'where', 'part', 'full', 'video', 'hindi', 'shorts', 'short', 'live', '2024', '2025', '2026']);
  const topWinners = [...list].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, Math.max(3, Math.ceil(list.length * 0.25)));
  const kwCounts = {};
  topWinners.forEach(w => {
    `${w.title || ''} ${(w.tags || []).slice(0, 5).join(' ')}`
      .toLowerCase()
      .replace(/[^\w\u0900-\u097F\s]/g, ' ')
      .split(/\s+/)
      .filter(tk => tk.length >= 3 && !stop.has(tk))
      .forEach(tk => { kwCounts[tk] = (kwCounts[tk] || 0) + 1; });
  });
  const topTopics = Object.entries(kwCounts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]);

  const avgViewsLong = longs.length ? Math.round(longs.reduce((s, x) => s + (x.views || 0), 0) / longs.length) : 0;
  const avgViewsShort = shorts.length ? Math.round(shorts.reduce((s, x) => s + (x.views || 0), 0) / shorts.length) : 0;
  const bestFormatInsight = (longs.length && shorts.length)
    ? (avgViewsLong >= avgViewsShort
      ? `Long Videos औसतन ${avgViewsLong.toLocaleString()} व्यूज़ ला रहे हैं (Shorts से बेहतर)`
      : `Shorts औसतन ${avgViewsShort.toLocaleString()} व्यूज़ से ज़्यादा रीच ला रहे हैं`)
    : `${dominantFormat} पर पूरा फ़ोकस है`;

  const avgHealth = list.length ? Math.round(list.reduce((s, x) => s + (x.healthScore || 0), 0) / list.length) : 0;
  const avgSeo = list.length ? Math.round(list.reduce((s, x) => s + auditSeoMetadata(x.optimizedTitle || x.title, x.optimizedDescription || x.description, x.optimizedTags || x.tags).overall, 0) / list.length) : 0;
  const weakAreas = [];
  if (avgSeo < 70) weakAreas.push(`Avg SEO ${avgSeo}/100`);
  const lowRetCount = longs.filter(x => (x.avgRetention || 0) < 40).length;
  if (lowRetCount > 0) weakAreas.push(`${lowRetCount} videos: intro retention <40%`);
  if (shorts.length === 0 && longs.length >= 5) weakAreas.push('No Shorts funnel');

  return {
    learnedAt: new Date().toISOString(),
    channelTitle: ch?.title || state.oauth.channelTitle || 'Channel',
    dominantFormat,
    languageTone,
    topTopics,
    bestFormatInsight,
    weakAreas,
    avgHealth,
    avgSeo,
    counts: { videos: longs.length, shorts: shorts.length, live: lives.length },
    customNotes: prevBrain.customNotes || ''
  };
}

function getActiveChannelBrainHint() {
  const ch = state.savedChannels.find(x => x.id === state.selectedChannel);
  if (!ch) return '';
  const br = ch.channelBrain || analyzeChannelDnaAndSkill(ch, state.videos);
  return `Channel: ${ch.title} | Format: ${br.dominantFormat} | Lang: ${br.languageTone} | Core Topics: ${(br.topTopics || []).join(', ')}${br.customNotes ? ` | Creator Goal: ${br.customNotes}` : ''}`;
}

function stripHtmlPlain(html = '') {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyCommentIntent(txt = '', likeCount = 0) {
  const s = String(txt || '').trim();
  if (!s) return 'low_signal';
  if (/(https?:\/\/|earn \$|telegram|whatsapp me|promo|check my profile|crypto giveaway|sub4sub)/i.test(s)) return 'spam';
  if (/(\?|कैसे|क्यों|क्या|कब|कहाँ|बताइए|बताओ|लिंक|part\s*2|video banao|make video|how|why|what|when|which|could you|can you)/i.test(s)) return 'question';
  if (/(गलत|सही नहीं|झूठ|बकवास|सुधारो|बोरिंग|slow|wrong|mistake|false|disagree|proof kahan|source|fake|नहीं मानता|तर्क)/i.test(s)) return 'criticism';
  const strippedEmoji = s.replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}\s!.,।🙏❤️🔥👍👏😍💯✨🙌]+/gu, '');
  const genericPraiseRx = /^(nice|good|great|super|awesome|best|ok|wow|first|op|osm|jai hind|har har mahadev|very nice|good video|nice video|अच्छा|बढ़िया|बहुत अच्छा|शानदार|मस्त|सही है|शुक्रिया|thank you|thanks|love it|loved it|keep it up|jai|namaste)$/i;
  if (strippedEmoji.length < 4 || (s.length < 28 && genericPraiseRx.test(strippedEmoji))) return 'low_signal';
  if (/(शानदार|बढ़िया|गजब|मस्त|बहुत अच्छा|सही कहा|जबरदस्त|love|great|amazing|best|nice|awesome|jai|super)/i.test(s) && s.length < 34 && Number(likeCount || 0) < 3) return 'praise';
  return 'feedback';
}

function triageCommentPriority(cm = {}) {
  const txt = stripHtmlPlain(cm.text || '');
  const cat = classifyCommentIntent(txt, cm.likeCount || 0);
  if (cm.threadStatus === 'answered' || cm.replied) {
    return { cat, needsReply: false, triage: 'answered', reason: 'Already replied — no repeat needed' };
  }
  if (cat === 'spam') {
    return { cat, needsReply: false, triage: 'skip_spam', reason: 'Spam / promo — ignore' };
  }
  if (cm.threadStatus === 'followup') {
    return { cat, needsReply: true, triage: 'must_reply', reason: 'Viewer continued conversation — thoughtful follow-up needed' };
  }
  if (cat === 'question' || cat === 'criticism') {
    return { cat, needsReply: true, triage: 'must_reply', reason: cat === 'question' ? 'Genuine question — builds authority' : 'Respectful objection/criticism — clarify with proof' };
  }
  if (cat === 'low_signal') {
    return { cat, needsReply: false, triage: 'heart_only', reason: 'Short/generic applause — ❤️ Heart is enough, reply optional' };
  }
  const wordCnt = txt.split(/\s+/).filter(Boolean).length;
  const highEngage = txt.length >= 28 || wordCnt >= 6 || Number(cm.likeCount || 0) >= 2;
  return {
    cat,
    needsReply: highEngage,
    triage: highEngage ? 'must_reply' : 'heart_only',
    reason: highEngage ? 'Meaningful comment worth human engagement' : 'Simple compliment — ❤️ Heart is enough'
  };
}

function evaluateCommentThreadState(threadItem, channelId = '', repliedMap = {}) {
  const top = threadItem?.snippet?.topLevelComment;
  const topSn = top?.snippet || {};
  const topId = top?.id || threadItem?.id || '';
  const totalReplies = Number(threadItem?.snippet?.totalReplyCount || 0);
  const repliesArr = threadItem?.replies?.comments || [];
  const prevMem = repliedMap?.[topId] || repliedMap?.[threadItem?.id];

  let creatorRepliedEarlier = Boolean(prevMem);
  let lastCreatorReply = prevMem?.lastReplyText || '';
  let viewerFollowedUp = false;
  let lastViewerFollowup = '';
  let creatorIsLast = false;

  if (repliesArr.length) {
    const chLower = String(channelId || '').toLowerCase();
    let seenCreator = false;
    repliesArr.forEach(r => {
      const rSn = r.snippet || {};
      const rCh = String(rSn.authorChannelId?.value || '').toLowerCase();
      const rTxt = stripHtmlPlain(rSn.textOriginal || rSn.textDisplay || '');
      if (chLower && rCh === chLower) {
        seenCreator = true;
        creatorRepliedEarlier = true;
        lastCreatorReply = rTxt;
        viewerFollowedUp = false;
      } else if (seenCreator || creatorRepliedEarlier) {
        viewerFollowedUp = true;
        lastViewerFollowup = rTxt;
      }
    });
    const lastR = repliesArr[repliesArr.length - 1]?.snippet;
    const lastCh = String(lastR?.authorChannelId?.value || '').toLowerCase();
    creatorIsLast = Boolean(chLower && lastCh === chLower);
  } else if (prevMem) {
    // No inline replies loaded, rely on totalReplyCount vs knownReplyCount
    if (totalReplies <= Number(prevMem.knownReplyCount || 1)) creatorIsLast = true;
    else viewerFollowedUp = true;
  }

  if (creatorIsLast || (creatorRepliedEarlier && !viewerFollowedUp)) {
    return {
      threadStatus: 'answered',
      replied: true,
      lastCreatorReply,
      followupText: '',
      totalReplyCount: totalReplies
    };
  }
  if (creatorRepliedEarlier && viewerFollowedUp) {
    return {
      threadStatus: 'followup',
      replied: false,
      lastCreatorReply,
      followupText: lastViewerFollowup || 'Viewer replied back in thread',
      totalReplyCount: totalReplies
    };
  }
  return {
    threadStatus: 'fresh',
    replied: false,
    lastCreatorReply: '',
    followupText: '',
    totalReplyCount: totalReplies
  };
}

function smartLocalCommentFallback(cm, videoTitle = '') {
  const author = (cm.author || '').split(' ')[0] || 'दोस्त';
  const txt = stripHtmlPlain(cm.text || '');
  const shortTopic = (videoTitle || 'इस विषय').split(/[|:\-–]/)[0].trim().slice(0, 36);
  const keywords = txt.replace(/[^\w\u0900-\u097F\s]/g, ' ').split(/\s+/).filter(w => w.length >= 4).slice(0, 3);
  const kwPhrase = keywords.length ? `"${keywords.join(' ')}"` : shortTopic;
  const cat = cm.category || classifyCommentIntent(txt, cm.likeCount || 0);
  if (cat === 'spam') return '';
  let hash = 0;
  for (let i = 0; i < txt.length; i++) hash = (hash * 31 + txt.charCodeAt(i)) % 997;

  if (cm.threadStatus === 'followup') {
    const fTxt = stripHtmlPlain(cm.followupText || txt).slice(0, 90);
    return `बिल्कुल ${author}, "${shortTopic}" पर आपने "${fTxt.slice(0, 32)}..." के साथ जो अगला पॉइंट उठाया है वो सटीक है — आगे हम इसी संदर्भ को विस्तार से रखेंगे।`;
  }
  if (cat === 'question') {
    const qStyles = [
      `${author}, "${shortTopic}" में ${kwPhrase} पर आपका सवाल बिल्कुल सही जगह लगता है — इसका ऐतिहासिक संदर्भ एक अलग गहरे एपिसोड में विस्तार से रखेंगे।`,
      `बहुत अच्छा सवाल पूछा ${author}! "${shortTopic}" के भीतर ${kwPhrase} वाला हिस्सा ज़्यादातर लोग छोड़ देते हैं, इसे अगले पिन या वीडियो में ज़रूर लेंगे।`,
      `${author}, "${shortTopic}" और ${kwPhrase} के बारे में जो आपने पूछा है उसका सीधा स्रोत शिलालेखों व समकालीन ग्रंथों में मिलता है — जल्द इसकी पूरी टाइमलाइन लाएँगे।`
    ];
    return qStyles[hash % qStyles.length];
  }
  if (cat === 'criticism') {
    const cStyles = [
      `${author}, आपकी असहमति का पूरा सम्मान है। "${shortTopic}" के ${kwPhrase} वाले बिंदु पर हम एक बार फिर मूल दस्तावेज़ और तारीखें क्रॉस-चेक करके साफ़ तस्वीर रखेंगे।`,
      `अच्छा किया आपने ${kwPhrase} की तरफ़ ध्यान दिलाया ${author} — "${shortTopic}" पर बहस तभी सार्थक होती है जब दोनों तरफ़ के प्राथमिक प्रमाण सामने रखे जाएँ।`,
      `यह पॉइंट महत्वपूर्ण है ${author}। "${shortTopic}" के इस हिस्से के पीछे कौन-से मुख्य ऐतिहासिक आधार लिए गए थे, उसका संदर्भ हम शेयर करेंगे।`
    ];
    return cStyles[hash % cStyles.length];
  }
  const fStyles = [
    `${author}, "${shortTopic}" में जिस तरह आपने ${kwPhrase} को पकड़ा उससे साफ़ दिखता है कि आपने वीडियो ध्यान से सुना — ऐसी ऑडियंस से ही हौसला मिलता है!`,
    `दिल छू लेने वाली बात लिखी आपने ${author}! "${shortTopic}" पर आपका यह शब्द चर्चा को और गहरा बनाता है।`,
    `${author}, "${shortTopic}" पर आपकी बात पढ़कर बहुत अच्छा लगा — बताइए इस विषय के किस पहलू पर अगला वीडियो देखना चाहेंगे?`
  ];
  return fStyles[hash % fStyles.length];
}

