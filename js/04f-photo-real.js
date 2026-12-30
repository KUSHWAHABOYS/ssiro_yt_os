// ============================================================================
// REAL PHOTOS (v267)
// 1. More free sources beside Wikimedia: Openverse (CC / public domain) and the open collections of The Met, the Art
//    Institute of Chicago and the Cleveland Museum of Art. Source, author, licence and page of each photo are kept.
// 2. The subjects come from the script too, not only from the title.
// 3. Photo plates: in a design with framed photos ChatGPT / Gemini leaves those places flat magenta and the app itself puts the
//    real photo there, so it cannot be redrawn. What stands in front of a plate (the presenter, a shadow) stays in front.
// ============================================================================
const PHOTO_FREE_LIC = { cc0: 'CC0', pdm: 'Public domain', by: 'CC BY', 'by-sa': 'CC BY-SA' };
async function freePhotoSources(term) {
  const q = photoEnc(term), J = (u, ms = 9000) => photoJson(u, ms).catch(() => null), out = [];
  const add = (o) => { if (o.url && /^https:\/\//.test(o.url)) out.push(o); };
  const [ov, met, aic, cle] = await Promise.all([
    J(`https://api.openverse.org/v1/images/?q=${q}&license=cc0,pdm,by,by-sa&page_size=16&mature=false`),
    (async () => {
      const s = await J(`https://collectionapi.metmuseum.org/public/collection/v1/search?hasImages=true&q=${q}`), ids = (s?.objectIDs || []).slice(0, 8);
      return (await Promise.all(ids.map(id => J(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${Number(id)}`)))).filter(o => o?.isPublicDomain && o.primaryImageSmall);
    })(),
    J(`https://api.artic.edu/api/v1/artworks/search?q=${q}&query[term][is_public_domain]=true&limit=8&fields=id,title,image_id,artist_display,place_of_origin,date_display`),
    J(`https://openaccess-api.clevelandart.org/api/artworks/?q=${q}&cc0=1&has_image=1&limit=8&fields=id,title,culture,creation_date,images,url,share_license_status`)
  ]);
  (ov?.results || []).forEach(x => { if (!PHOTO_FREE_LIC[x.license] || (x.width && (x.width < 360 || x.height < 260))) return; add({ url: x.width > 2200 && x.thumbnail ? x.thumbnail : x.url, alt: x.thumbnail || '', title: x.title || term, text: `${x.title || ''} ${(x.tags || []).map(t => t.name).join(' ')}`, source: `Openverse${x.source ? ` · ${x.source}` : ''}`, by: x.creator || '', lic: `${PHOTO_FREE_LIC[x.license]}${x.license_version && !/^(cc0|pdm)$/.test(x.license) ? ` ${x.license_version}` : ''}`, page: x.foreign_landing_url || '' }); });
  (met || []).forEach(o => add({ url: o.primaryImageSmall, title: `${o.title}${o.objectDate ? `, ${o.objectDate}` : ''}`, text: [o.title, o.culture, o.period, o.country, o.objectName, ...(o.tags || []).map(t => t.term)].join(' '), source: 'The Met', by: 'The Metropolitan Museum of Art', lic: 'CC0', page: o.objectURL || '' }));
  (aic?.data || []).forEach(o => { if (o.image_id) add({ url: `${aic.config?.iiif_url || 'https://www.artic.edu/iiif/2'}/${o.image_id}/full/843,/0/default.jpg`, title: `${o.title}${o.date_display ? `, ${o.date_display}` : ''}`, text: [o.title, o.place_of_origin, o.artist_display].join(' '), source: 'Art Institute of Chicago', by: 'Art Institute of Chicago', lic: 'CC0', page: `https://www.artic.edu/artworks/${Number(o.id)}` }); });
  (cle?.data || []).forEach(o => { if (o.images?.web?.url && /cc0/i.test(o.share_license_status || '')) add({ url: o.images.web.url, title: `${o.title}${o.creation_date ? `, ${o.creation_date}` : ''}`, text: [o.title, ...(o.culture || [])].join(' '), source: 'Cleveland Museum of Art', by: 'Cleveland Museum of Art', lic: 'CC0', page: o.url || '' }); });
  return out;
}
// The people, gods and places a video is about: what the title names, then what the script keeps coming back to
function topicNames(title, material = '') {
  const out = namedPhotoSubjects(title), m = String(material || '');
  if (m.length < 80) return out;
  const more = NAMED_RX.map(([re, name]) => ({ name, n: (m.match(new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`)) || []).length, label: (re.exec(m) || [])[0] || name })).filter(x => x.n >= (m.length < 2500 ? 2 : 3) && !out.some(o => samePhotoSubject(o.name, x.name)));
  const by = new Map(); more.forEach(x => { const o = by.get(x.name); if (!o) by.set(x.name, x); else { o.n += x.n; if (/[\u0900-\u097f]/.test(x.label)) o.label = x.label; } });
  const extra = [...by.values()].sort((a, b) => b.n - a.n), top = extra[0]?.n || 0;
  // the title already names two: the script adds nobody; else the ones it speaks of about as much as of the first
  extra.filter(x => x.n >= top * 0.3).slice(0, Math.max(0, 2 - out.length)).forEach(x => out.push({ name: x.name, label: x.label, fromText: true }));
  out.forEach(o => { if (!/[\u0900-\u097f]/.test(o.label || '')) { const hi = HI_ENTITY_MAP.find(([, n]) => n === o.name)?.[0].exec(m); if (hi) o.label = hi[0]; } });
  return out;
}
// The one real thing that each of the three headlines speaks of (an empty throne at Sanchi beside the first statue...): one photo for each,
// so that the designs differ in what they show and nothing has to be invented. Photos that are there stay; nothing found = nothing changed.
async function thumbPhotosForLines(tl) {
  const T = thumbTitlesOf(tl); if (!T?.ok) return;
  const have = [...(tl.photoSubjects || []).map(s => s.name), ...(tl.wikiImages || []).map(w => w.title)].join(' ').toLowerCase();
  const want = T.picks.slice(0, 3).filter(p => p.photo && photoTokens(p.photo).some(w => !have.includes(w))); if (!want.length) return;
  const old = [...(tl.wikiImages || [])], q = tl.wikiQuery, scene = tl.personSceneContext, subj = tl.photoSubjects, miss = tl.photoMissing, stat = tl.photoSearchStatus;
  await smartAutoFetchBestWebPhotos('', '', tl, { more: true, extra: true, queries: want.map(p => p.photo), subjects: want.map(p => ({ name: p.photo, kind: 'object', main: false, terms: [p.photo], look: p.shows })) });
  const now = new Set((tl.wikiImages || []).map(w => w.url));
  (tl.wikiImages || []).forEach(w => { if (old.some(o => o.url === w.url)) return; const s = (tl.photoSubjects || []).find(x => x.name === w.subject), p = want.find(x => x.photo === s?.label || x.photo === w.subject); if (p) w.line = p.thumb; }); // it belongs to the design with that headline
  Object.assign(tl, { wikiImages: [...old, ...(tl.wikiImages || []).filter(w => !old.some(o => o.url === w.url))].filter(w => now.has(w.url) || old.includes(w)), wikiQuery: q, personSceneContext: scene, photoSubjects: subj, photoMissing: miss, photoSearchStatus: stat });
}
const topicText = (tl) => [tl.docText, tl.aiSummary].filter(Boolean).join('\n').slice(0, 20000);
// Credits of the photos that go with this topic, ready for the description (CC BY needs them)
function thumbPhotoCredits(tl) {
  return (tl.selectedWikiUrls || []).map(u => ({ u, w: (tl.wikiImages || []).find(x => x.url === u), m: tl.photoMeta?.[u] })).filter(x => (x.w || x.m) && !String(x.u).startsWith('data:') && x.w?.source !== 'My photo').map(({ w, m }) => { const o = { title: w?.title || m?.t, by: w?.by || m?.b, lic: w?.lic || m?.l, page: w?.page || m?.g, source: w?.source || '' }; return `• ${[o.title, o.by && `© / Photo: ${o.by}`.replace('© / ', ''), o.lic, o.page || o.source].filter(Boolean).join(', ')}`; }).join('\n');
}

// ---------- Photo plates ----------
const PLATE_FAMS = ['twin', 'trace', 'card'];
const PLATE_SAY = (name) => `PHOTO PLATE: one perfectly flat, evenly lit rectangle of pure magenta (#FF00FF) that fills exactly this box, straight sharp edges, no texture, gradient, frame or picture on it. The app puts the real photo of ${name} there afterwards`;
// Which places of this design are plates. Auto: one design of the three, so he can compare; he can switch it per design.
function thumbPlatesFor(tl, vr, layout, slots, imgs) {
  const want = tl.plateBy?.[vr.id]; // 'on' | 'off' | undefined
  if (!layout || want === 'off' || !thumbPlateCan(layout, slots, imgs) || thumbLayoutPick(tl, vr.id) === 'off') return [];
  if (want !== 'on' && ['A', 'B', 'C'].some(id => id < vr.id && tl.plates?.topic === thumbTopicKey(tl) && tl.plates[id]?.length && tl.plateBy?.[id] !== 'on')) return [];
  return [['hero', layout.hero, slots.hero], ['second', layout.family === 'card' ? null : layout.second, slots.second]].filter(([, b, n]) => b && imgs[n - 1]?.kind === 'photo').map(([k, box, n]) => ({ k, n, box, url: imgs[n - 1].url }));
}
function thumbPlateCan(layout, slots, imgs) {
  const pic = (n) => imgs[n - 1]?.kind === 'photo' && imgs[n - 1].role === 'topic';
  return Boolean(layout) && PLATE_FAMS.includes(layout.family) && !layout.tilt && pic(slots.hero) && (layout.family === 'card' || pic(slots.second));
}
const plateImg = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
// -> { src, filled }. A picture without magenta places comes back as it is.
async function thumbFillPlates(src, plates, urlOf) {
  try {
    const im = await plateImg(src); if (!im || !plates?.length) return { src, filled: 0 };
    const W = im.naturalWidth, H = im.naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
    const D = x.getImageData(0, 0, W, H), d = D.data, mag = (i) => Math.abs(d[i] - d[i + 2]) > 110 ? 0 : Math.min(d[i], d[i + 2]) - d[i + 1];
    // 1. the magenta areas, on a coarse grid
    const gw = 192, gh = Math.max(24, Math.round(gw * H / W)), g = new Uint8Array(gw * gh), lab = new Int16Array(gw * gh);
    for (let y = 0; y < gh; y++) for (let z = 0; z < gw; z++) { const i = (Math.floor((y + 0.5) * H / gh) * W + Math.floor((z + 0.5) * W / gw)) * 4; g[y * gw + z] = mag(i) > 120 ? 1 : 0; }
    const comps = [];
    for (let k = 0; k < g.length; k++) {
      if (!g[k] || lab[k]) continue;
      const id = comps.length + 1, st = [k], o = { n: 0, x0: gw, x1: 0, y0: gh, y1: 0, id }; lab[k] = id;
      while (st.length) { const p = st.pop(), px = p % gw, py = (p - px) / gw; o.n++; o.x0 = Math.min(o.x0, px); o.x1 = Math.max(o.x1, px); o.y0 = Math.min(o.y0, py); o.y1 = Math.max(o.y1, py); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const nx = px + a, ny = py + b, q = ny * gw + nx; if (nx >= 0 && ny >= 0 && nx < gw && ny < gh && g[q] && !lab[q]) { lab[q] = id; st.push(q); } }); }
      comps.push(o);
    }
    // pieces that belong to one plate (the presenter stands in front of its middle) count together
    const areas = plates.map(p => ({ p, cx: (p.box[0] + p.box[2] / 2) / 100 * gw, list: [] }));
    comps.filter(o => o.n > gw * gh * 0.0015).forEach(o => {
      const inside = areas.filter(a => a.cx >= o.x0 && a.cx <= o.x1);
      if (inside.length > 1) { inside.sort((a, b) => a.cx - b.cx).forEach((a, i, L) => { const l = i ? Math.round((L[i - 1].cx + a.cx) / 2) : o.x0, r = i < L.length - 1 ? Math.round((a.cx + L[i + 1].cx) / 2) - 1 : o.x1; a.list.push({ ...o, x0: l, x1: r, n: o.n / L.length }); }); return; } // two plates that touch
      const mid = (o.x0 + o.x1) / 2; areas.slice().sort((a, b) => Math.abs(a.cx - mid) - Math.abs(b.cx - mid))[0].list.push(o);
    });
    let filled = 0;
    for (const a of areas) {
      const n = a.list.reduce((s, o) => s + o.n, 0); if (n < gw * gh * 0.012) continue;
      const pic = await plateImg(await urlOf(a.p.url)); if (!pic) continue;
      const sx = W / gw, sy = H / gh, bx0 = Math.max(0, Math.floor((Math.min(...a.list.map(o => o.x0)) - 1) * sx)), by0 = Math.max(0, Math.floor((Math.min(...a.list.map(o => o.y0)) - 1) * sy)), ex0 = Math.min(W, Math.ceil((Math.max(...a.list.map(o => o.x1)) + 2) * sx)), ey0 = Math.min(H, Math.ceil((Math.max(...a.list.map(o => o.y1)) + 2) * sy));
      // the true edges of the plate, to the pixel, so that the thin frame stands even on all four sides
      const col = new Int32Array(ex0 - bx0), row = new Int32Array(ey0 - by0); for (let y = by0; y < ey0; y++) for (let z = bx0; z < ex0; z++) if (mag((y * W + z) * 4) > 120) { col[z - bx0]++; row[y - by0]++; }
      const edge = (l, all) => { let i = 0, j = l.length - 1; const min = all * 0.06; while (i < j && l[i] < min) i++; while (j > i && l[j] < min) j--; return [i, j]; }, [ca, cb] = edge(col, row.length), [ra, rb] = edge(row, col.length);
      const bx = bx0 + ca, by = by0 + ra, ex = bx0 + cb + 1, ey = by0 + rb + 1, bw = ex - bx, bh = ey - by;
      // the magenta that was really painted: the usual colour of the strongest pixels
      let R = 0, G = 0, B = 0, m = 0; for (let y = by; y < ey; y += 3) for (let z = bx; z < ex; z += 3) { const i = (y * W + z) * 4; if (mag(i) > 165) { R += d[i]; G += d[i + 1]; B += d[i + 2]; m++; } }
      if (!m) continue; R /= m; G /= m; B /= m; const full = Math.min(R, B) - G;
      const t = document.createElement('canvas'); t.width = bw; t.height = bh; const tx = t.getContext('2d', { willReadFrequently: true });
      // cover the plate; heads sit in the upper part of a photo, so a tall photo is cut more at the bottom
      const sc = Math.max(bw / pic.naturalWidth, bh / pic.naturalHeight), pw = pic.naturalWidth * sc, ph = pic.naturalHeight * sc;
      tx.imageSmoothingQuality = 'high'; tx.filter = 'contrast(1.05) saturate(1.04)'; tx.drawImage(pic, (bw - pw) / 2, (bh - ph) * 0.28, pw, ph); tx.filter = 'none';
      tx.strokeStyle = 'rgba(255,255,255,.85)'; tx.lineWidth = Math.max(2, W / 420); const lw = tx.lineWidth; tx.strokeRect(lw / 2, lw / 2, bw - lw, bh - lw);
      const P = tx.getImageData(0, 0, bw, bh).data;
      for (let y = Math.max(0, by - 4); y < Math.min(H, ey + 4); y++) for (let z = Math.max(0, bx - 4); z < Math.min(W, ex + 4); z++) {
        const i = (y * W + z) * 4, k = Math.min(1, Math.max(0, mag(i) / full)); if (k < 0.04) continue;
        const q = (Math.min(bh - 1, Math.max(0, y - by)) * bw + Math.min(bw - 1, Math.max(0, z - bx))) * 4; // what stands in front, edges and shadows included, stays: only the magenta part is exchanged
        d[i] = Math.max(0, Math.min(255, d[i] - k * R + k * P[q])); d[i + 1] = Math.max(0, Math.min(255, d[i + 1] - k * G + k * P[q + 1])); d[i + 2] = Math.max(0, Math.min(255, d[i + 2] - k * B + k * P[q + 2]));
      }
      filled++;
    }
    if (!filled) return { src, filled: 0 };
    x.putImageData(D, 0, 0);
    return { src: c.toDataURL('image/jpeg', 0.93), filled };
  } catch (e) { return { src, filled: 0 }; }
}
// a finished picture of design `code` (or of an unknown one: then any design that has plates)
async function thumbPlatesInto(tl, code, src) {
  const P = tl.plates?.topic === thumbTopicKey(tl) ? tl.plates : null; if (!P) return src;
  const list = P[code]?.length ? P[code] : code ? [] : ['A', 'B', 'C'].map(k => P[k]).find(x => x?.length) || [];
  return list.length ? (await thumbFillPlates(src, list, async (u) => tl.wikiDataUrlCache?.[u] || urlToCompressedDataUrl(u, 900))).src : src;
}

// ---------- One picture, one slot ----------
// a small grey copy of a picture; two pictures are the same when these hardly differ (another size or saving does not matter)
async function picTiny(src) { const im = await plateImg(sanitizeImageUrl(src) || ''); if (!im) return null; try { const c = document.createElement('canvas'); c.width = 48; c.height = 27; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, 48, 27); const d = x.getImageData(0, 0, 48, 27).data, o = []; for (let i = 0; i < d.length; i += 4) o.push((d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10); return o; } catch (e) { return null; } }
const picSame = (a, b) => Boolean(a && b) && a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length < 5;
// the other slot that already holds this very picture: its letter, or ''
async function thumbTwinSlot(tl, src, idx) {
  const t = await picTiny(src); if (!t) return '';
  for (let i = 0; i < 3; i++) { if (i === idx) continue; if (!tl.slots?.[i]) continue; if (picSame(t, tl.slotTiny?.[i])) return ['A', 'B', 'C'][i]; for (const s of [tl.slotsRaw?.[i], tl.slots[i]]) if (s && picSame(t, await picTiny(s))) return ['A', 'B', 'C'][i]; }
  return '';
}
