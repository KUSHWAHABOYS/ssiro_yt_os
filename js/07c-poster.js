// ===== Poster Studio: code-generated daily posters + one-tap Share All (no AI, no API) =====
const PS = { date: new Date().toISOString().slice(0, 10), sel: 0, kind: 'video', vid: '', text: '', caption: '', done: {} };
const PS_PAL = {
  stone: [['#6b6e72', '#4a4d51', '#f1efe9', '#e0b95a'], ['#8a7f72', '#5e554b', '#f6efe2', '#c8553d'], ['#5f6b66', '#3d4743', '#eef3ef', '#d9a441']],
  palm: [['#e6cf9f', '#c9ad73', '#3b2a14', '#8c3b1f'], ['#dcc48e', '#b99a5c', '#2c2010', '#7a2d2d'], ['#efdcb0', '#d1b57b', '#40301a', '#355e3b']],
  arch: [['#2b0d0d', '#4a1313', '#f5e6c4', '#d9a441'], ['#0f1f2e', '#1b3550', '#f5ecd6', '#e0b95a'], ['#1d1530', '#34224f', '#f3e8ff', '#e6b450']],
  news: [['#f3ead8', '#e6d9bd', '#1c1a16', '#b3261e'], ['#efe8dc', '#ddd2bf', '#1b1b1b', '#1f4e79'], ['#f6efe0', '#e8dcc2', '#221a12', '#7a3b12']],
  museum: [['#fafaf7', '#ecebe5', '#161616', '#b3261e'], ['#f4f1ea', '#e3ded2', '#1a1a1a', '#1f6f5c'], ['#fcfbf8', '#eeeae0', '#111827', '#c2410c']],
  timeline: [['#0b1730', '#14264a', '#f4f6fb', '#ef4444'], ['#101820', '#1d2c3a', '#f1f5f9', '#f59e0b'], ['#12121c', '#232338', '#f5f5ff', '#22c55e']],
  cinema: [['#0a0a0a', '#1c1c1c', '#ffffff', '#d92d20'], ['#0d0d12', '#1a1a24', '#fff7ed', '#f97316'], ['#08100c', '#13211a', '#f0fdf4', '#eab308']],
  mandala: [['#f59e0b', '#b45309', '#2a1204', '#fff4d6'], ['#e11d48', '#7f1230', '#fff1f2', '#ffd9a0'], ['#0f766e', '#0b4a45', '#f0fdfa', '#fde68a']]
};
const PS_STYLES = Object.keys(PS_PAL);
const psHash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const psRng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const psHist = () => (state.posterHistory = Array.isArray(state.posterHistory) ? state.posterHistory : []);

function psPick(date, i) { // i-th option for a date; avoids styles used in the last 7 posters
  const r = psRng(psHash(date + '|ps')), order = PS_STYLES.slice().sort(() => r() - 0.5);
  const recent = psHist().slice(-7).map(h => h.style), pool = order.filter(s => !recent.includes(s));
  const list = pool.length >= 3 ? pool : order, style = list[i % list.length];
  const pal = Math.floor(psRng(psHash(date + style + i))() * 3);
  return { style, pal, seed: psHash(`${date}|${style}|${pal}|${i}`) };
}
function psFit(ctx, text, maxW, maxH, start, min, fam, weight = 700) {
  for (let size = start; size >= min; size -= 4) {
    ctx.font = `${weight} ${size}px ${fam}`;
    const words = String(text).split(/\s+/), lines = []; let cur = '';
    words.forEach(w => { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur);
    if (lines.length * size * 1.28 <= maxH) return { lines, size };
  }
  ctx.font = `${weight} ${min}px ${fam}`; return { lines: [String(text).slice(0, 80)], size: min };
}
const PS_F = 'Khand, "Noto Sans Devanagari", sans-serif', PS_B = 'Poppins, "Noto Sans Devanagari", sans-serif';
function psText(ctx, lines, size, cx, cy, color, align = 'center', lh = 1.28) {
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  const y0 = cy - ((lines.length - 1) * size * lh) / 2; lines.forEach((l, i) => ctx.fillText(l, cx, y0 + i * size * lh));
}
function psDraw(canvas, opt, T) {
  const W = 1080, H = 1080, ctx = canvas.getContext('2d'); canvas.width = W; canvas.height = H;
  const [bg, bg2, ink, acc] = PS_PAL[opt.style][opt.pal], R = psRng(opt.seed);
  const grad = (c1, c2) => { const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, c1); g.addColorStop(1, c2); return g; };
  const tag = (x, y, al, col, sz = 34) => { ctx.font = `600 ${sz}px ${PS_B}`; ctx.fillStyle = col; ctx.textAlign = al; ctx.textBaseline = 'middle'; ctx.fillText(T.tag, x, y); };
  const sub = (x, y, al, col) => { ctx.font = `500 30px ${PS_B}`; ctx.fillStyle = col; ctx.textAlign = al; ctx.textBaseline = 'middle'; ctx.fillText(T.sub, x, y); };
  ctx.fillStyle = grad(bg, bg2); ctx.fillRect(0, 0, W, H);
  const s = opt.style;
  if (s === 'stone') {
    for (let i = 0; i < 3500; i++) { ctx.fillStyle = `rgba(${R() > .5 ? '255,255,255' : '0,0,0'},${R() * .08})`; ctx.fillRect(R() * W, R() * H, 2 + R() * 6, 2 + R() * 4); }
    ctx.strokeStyle = acc; ctx.lineWidth = 6; ctx.strokeRect(48, 48, W - 96, H - 96); ctx.lineWidth = 2; ctx.strokeRect(70, 70, W - 140, H - 140);
    const f = psFit(ctx, T.title, 800, 560, 120, 50, PS_F); ctx.fillStyle = 'rgba(255,255,255,.35)'; psText(ctx, f.lines, f.size, W / 2 + 3, H / 2 + 3, 'rgba(255,255,255,.35)'); psText(ctx, f.lines, f.size, W / 2, H / 2, ink);
    tag(W / 2, 140, 'center', acc); sub(W / 2, H - 130, 'center', ink);
  } else if (s === 'palm') {
    for (let y = 60; y < H - 40; y += 38) { ctx.fillStyle = 'rgba(60,40,10,.10)'; ctx.fillRect(40, y, W - 80, 2); }
    [[80, H / 2], [W - 80, H / 2]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 22, 0, 7); ctx.fillStyle = 'rgba(40,25,5,.55)'; ctx.fill(); });
    ctx.strokeStyle = acc; ctx.lineWidth = 4; ctx.strokeRect(150, 70, W - 300, H - 140);
    const f = psFit(ctx, T.title, 640, 560, 112, 48, PS_F); psText(ctx, f.lines, f.size, W / 2, H / 2, ink); tag(W / 2, 140, 'center', acc); sub(W / 2, H - 130, 'center', ink);
  } else if (s === 'arch') {
    ctx.beginPath(); ctx.moveTo(180, H - 90); ctx.lineTo(180, 420); ctx.arc(W / 2, 420, W / 2 - 180, Math.PI, 0); ctx.lineTo(W - 180, H - 90); ctx.closePath();
    ctx.fillStyle = bg2; ctx.fill(); ctx.strokeStyle = acc; ctx.lineWidth = 8; ctx.stroke();
    ctx.save(); ctx.translate(0, 0); ctx.strokeStyle = acc; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(230 + i * 77, H - 60, 9, 0, 7); ctx.fillStyle = acc; ctx.fill(); }
    const f = psFit(ctx, T.title, 560, 380, 104, 46, PS_F); psText(ctx, f.lines, f.size, W / 2, 610, ink); tag(W / 2, 250, 'center', acc); sub(W / 2, 880, 'center', ink);
  } else if (s === 'news') {
    ctx.fillStyle = ink; ctx.fillRect(60, 70, W - 120, 5); ctx.fillRect(60, 160, W - 120, 3); tag(W / 2, 115, 'center', ink, 44);
    for (let x = 60; x <= W - 60; x += (W - 120) / 3) { ctx.fillStyle = 'rgba(0,0,0,.10)'; ctx.fillRect(x, 560, 1.5, 380); }
    for (let y = 600; y < 930; y += 34) for (let c = 0; c < 3; c++) { ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(75 + c * 320, y, 270 - R() * 60, 8); }
    const f = psFit(ctx, T.title, 900, 330, 120, 50, PS_F); psText(ctx, f.lines, f.size, W / 2, 360, ink); ctx.fillStyle = acc; ctx.fillRect(60, 520, 220, 8); sub(W - 60, 190, 'right', ink);
  } else if (s === 'museum') {
    ctx.fillStyle = acc; ctx.fillRect(90, 110, 14, H - 220);
    const f = psFit(ctx, T.title, 760, 520, 112, 48, PS_F); psText(ctx, f.lines, f.size, 150, H / 2 - 20, ink, 'left'); tag(150, 150, 'left', acc);
    ctx.fillStyle = ink; ctx.fillRect(150, H - 220, 760, 2); sub(150, H - 170, 'left', ink); ctx.font = `700 120px ${PS_F}`; ctx.fillStyle = 'rgba(0,0,0,.06)'; ctx.textAlign = 'right'; ctx.fillText(String(new Date(T.date).getDate()).padStart(2, '0'), W - 80, 150);
  } else if (s === 'timeline') {
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(70, 700, W - 140, 4); let x = 120; while (x < W - 100) { ctx.beginPath(); ctx.arc(x, 702, 7, 0, 7); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill(); x += 70 + R() * 90; }
    ctx.beginPath(); ctx.arc(W / 2, 702, 26, 0, 7); ctx.fillStyle = acc; ctx.fill(); ctx.strokeStyle = acc; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(W / 2, 702, 44, 0, 7); ctx.stroke();
    const f = psFit(ctx, T.title, 860, 420, 116, 48, PS_F); psText(ctx, f.lines, f.size, W / 2, 400, ink); tag(W / 2, 150, 'center', acc); sub(W / 2, 830, 'center', ink);
  } else if (s === 'cinema') {
    const vg = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 780); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.65)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.05); ctx.fillStyle = acc; ctx.fillRect(-W, -190, W * 2, 380); ctx.restore();
    const f = psFit(ctx, T.title, 900, 340, 124, 50, PS_F); psText(ctx, f.lines, f.size, W / 2, H / 2, ink); tag(80, 110, 'left', acc, 38); sub(W / 2, H - 120, 'center', ink);
  } else { // mandala
    const cx = W / 2, cy = H / 2; for (let r = 520, k = 0; r > 160; r -= 38, k++) { const n = 8 + (k % 3) * 4; ctx.beginPath(); for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2 + k * 0.2; ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } ctx.closePath(); ctx.strokeStyle = acc; ctx.globalAlpha = .35; ctx.lineWidth = 3; ctx.stroke(); ctx.globalAlpha = 1; }
    ctx.beginPath(); ctx.arc(cx, cy, 270, 0, 7); ctx.fillStyle = bg2; ctx.fill(); ctx.strokeStyle = acc; ctx.lineWidth = 6; ctx.stroke();
    const f = psFit(ctx, T.title, 420, 340, 92, 40, PS_F); psText(ctx, f.lines, f.size, cx, cy, acc); tag(cx, 70, 'center', ink, 36); sub(cx, H - 60, 'center', ink);
  }
}
function psData() {
  const vids = (state.videos || []).slice().sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0)).slice(0, 15);
  const v = vids.find(x => x.id === PS.vid) || vids[0];
  const ch = state.oauth?.channelTitle || 'Sanaatan Samiksha';
  if (PS.kind === 'video') return { title: v?.title || 'New video', tag: 'नया वीडियो', sub: ch, date: PS.date, url: v ? `https://www.youtube.com/watch?v=${v.id}` : '', vids, v };
  return { title: PS.text.trim() || 'आज का प्रमाण', tag: PS.kind === 'fact' ? 'क्या आप जानते हैं?' : 'उद्धरण', sub: ch, date: PS.date, url: '', vids, v };
}
function psCaption(d) {
  if (PS.caption) return PS.caption;
  const tags = ['#' + (d.sub || '').replace(/\s+/g, ''), '#इतिहास', '#भारत', '#प्रमाण'].join(' ');
  return d.url ? `🎬 नया वीडियो\n\n${d.title}\n\n▶ ${d.url}\n\n${tags}` : `${d.tag}\n\n${d.title}\n\n— ${d.sub}\n\n${tags}`;
}
function renderPosterStudioCard() { setTimeout(psPaint, 0); return `<div id="posterStudio" class="bento-card p-4 sm:p-5 space-y-3">${psInner()}</div>`; }
function psInner() {
  const d = psData(), cap = psCaption(d);
  const share = [['telegram', 'Telegram'], ['whatsapp', 'WhatsApp'], ['facebook', 'Facebook'], ['x', 'X'], ['linkedin', 'LinkedIn'], ['youtube', 'YT Community']];
  return `
    <div class="flex items-center justify-between gap-2"><h2 class="text-sm font-bold text-ink">🖼 Daily Poster</h2>
      <div class="flex items-center gap-1"><button data-ps="prev" class="w-8 h-8 rounded-full bg-white border border-warmborder text-xs font-bold">◀</button><input data-ps-f="date" type="date" value="${PS.date}" class="px-2 py-1.5 rounded-xl border border-warmborder text-[11px]" /><button data-ps="next" class="w-8 h-8 rounded-full bg-white border border-warmborder text-xs font-bold">▶</button></div></div>
    <div class="grid grid-cols-3 gap-2">${[0, 1, 2].map(i => `<button data-ps="opt" data-i="${i}" class="rounded-xl overflow-hidden border-2 ${PS.sel === i ? 'border-crimson' : 'border-warmborder'}"><canvas data-ps-cv="${i}" class="w-full aspect-square block bg-stone-100"></canvas></button>`).join('')}</div>
    <div class="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#F1F0EC]">${[['video', 'Video'], ['fact', 'Fact'], ['quote', 'Quote']].map(([k, l]) => `<button data-ps="kind" data-k="${k}" class="py-1.5 rounded-full text-[11px] font-bold text-ink ${PS.kind === k ? 'bg-white shadow-xs' : ''}">${l}</button>`).join('')}</div>
    ${PS.kind === 'video' ? `<select data-ps-f="vid" class="w-full text-xs bg-white border border-warmborder rounded-xl px-2 py-2">${d.vids.map(x => `<option value="${x.id}" ${x.id === (d.v?.id) ? 'selected' : ''}>${escapeHtml(x.title)}</option>`).join('')}</select>` : `<textarea data-ps-f="text" rows="2" placeholder="Text" class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs">${escapeHtml(PS.text)}</textarea>`}
    <textarea data-ps-f="caption" rows="4" class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs">${escapeHtml(cap)}</textarea>
    <div class="grid grid-cols-2 gap-2"><button data-ps="native" class="py-2 rounded-full text-xs font-bold bg-crimson text-white">Share…</button><button data-ps="dl" class="py-2 rounded-full text-xs font-bold bg-ink text-white">Download</button></div>
    <div class="grid grid-cols-3 gap-1.5">${share.map(([k, l]) => `<button data-ps="to" data-k="${k}" class="py-1.5 rounded-xl text-[11px] font-bold ${PS.done[k] ? 'bg-emerald-600 text-white' : 'bg-white border border-warmborder text-ink'}">${PS.done[k] ? '✓ ' : ''}${l}</button>`).join('')}</div>`;
}
async function psPaint() {
  try { await Promise.all(['700 40px Khand', '600 30px Poppins', '500 30px Poppins', '700 40px "Noto Sans Devanagari"'].map(f => document.fonts.load(f, 'अआ AB'))); } catch (e) {}
  const d = psData();
  document.querySelectorAll('[data-ps-cv]').forEach(cv => psDraw(cv, psPick(PS.date, Number(cv.getAttribute('data-ps-cv'))), d));
}
function psBlob() { return new Promise(res => { const c = document.createElement('canvas'); psDraw(c, psPick(PS.date, PS.sel), psData()); c.toBlob(res, 'image/png'); }); }
function psRemember() { const o = psPick(PS.date, PS.sel); psHist().push({ date: PS.date, style: o.style }); state.posterHistory = psHist().slice(-60); saveState(); }
function psRefresh() { const el = document.getElementById('posterStudio'); if (el) { el.innerHTML = psInner(); psPaint(); } }
if (!window.__psBound) {
  window.__psBound = true;
  const shift = (n) => { const x = new Date(PS.date + 'T00:00:00'); x.setDate(x.getDate() + n); PS.date = x.toISOString().slice(0, 10); PS.sel = 0; PS.done = {}; psRefresh(); };
  document.addEventListener('input', (e) => {
    const f = e.target.getAttribute?.('data-ps-f'); if (!f) return;
    if (f === 'date') { PS.date = e.target.value || PS.date; PS.sel = 0; psRefresh(); }
    else if (f === 'vid') { PS.vid = e.target.value; PS.caption = ''; psRefresh(); }
    else if (f === 'text') { PS.text = e.target.value; PS.caption = ''; psPaint(); }
    else if (f === 'caption') PS.caption = e.target.value;
  });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest?.('[data-ps]'); if (!b) return; const a = b.getAttribute('data-ps');
    if (a === 'prev') shift(-1); else if (a === 'next') shift(1);
    else if (a === 'opt') { PS.sel = Number(b.getAttribute('data-i')); psRefresh(); }
    else if (a === 'kind') { PS.kind = b.getAttribute('data-k'); PS.caption = ''; psRefresh(); }
    else if (a === 'dl') { const bl = await psBlob(), u = URL.createObjectURL(bl), l = document.createElement('a'); l.href = u; l.download = `poster-${PS.date}.png`; l.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); psRemember(); }
    else if (a === 'native') {
      const bl = await psBlob(), file = new File([bl], `poster-${PS.date}.png`, { type: 'image/png' }), text = psCaption(psData());
      if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text }); psRemember(); } catch (err) {} }
      else { try { await navigator.clipboard.writeText(text); } catch (err) {} showToast('Caption copied · use Download', 'info'); }
    } else if (a === 'to') {
      const k = b.getAttribute('data-k'), d = psData(), text = psCaption(d), u = encodeURIComponent(d.url || ''), t = encodeURIComponent(text);
      try { await navigator.clipboard.writeText(text); } catch (err) {}
      const urls = { telegram: `https://t.me/share/url?url=${u || encodeURIComponent('https://youtube.com')}&text=${t}`, whatsapp: `https://wa.me/?text=${t}`, facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}&quote=${t}`, x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text.slice(0, 260))}`, linkedin: `https://www.linkedin.com/feed/?shareActive=true&text=${t}`, youtube: 'https://studio.youtube.com/' };
      window.open(urls[k], '_blank', 'noopener'); PS.done[k] = true; psRemember(); psRefresh(); showToast('Caption copied');
    }
  });
}
