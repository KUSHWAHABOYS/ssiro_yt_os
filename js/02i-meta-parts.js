// ===== v244: change ONE part of a video's metadata and post only that =====
// "Tags only": AI writes just the tags (or adds them when the video has none); title and description stay as they are.
// "Related only": finds the channel's own related videos and puts just that links section into the description.
// Everything else on YouTube stays exactly as it is (read fresh from YouTube right before the write).
// One shared helper for every screen: SEO Surgeon, Review Fix, Channel Doctor, Impact & Fixed, Upload Autopilot.

const MP_REL_HEAD = '🎬 Related Videos:';
// Headers of a related-videos section written by this app (Upload Autopilot, AI writer) or by hand
const MP_REL_HEAD_RE = /^\s*(?:[🎬🎥▶️➡️👉📹🎞️]+\s*)?(?:related videos?|watch more videos?|more videos|watch next|यह भी देखें|ये भी देखें|और वीडियो|संबंधित वीडियो|अन्य वीडियो)\s*:?\s*$/iu;
const MP_YT_ID_RE = /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|live\/))([\w-]{11})/g;
const MP_TAIL_RE = /^\s*(📚|📌|📣|📺|🌐|🤝|⚖️|🔗|📘|📸|𝕏|✈️|Disclaimer|Copyright Disclaimer|अस्वीकरण|#[^\s#]+(\s+#[^\s#]+)*\s*$)/i;

const mpIdsIn = (txt) => [...String(txt || '').matchAll(MP_YT_ID_RE)].map(m => m[1]);
const mpTok = (x) => {
  const stop = new Set(['the', 'and', 'for', 'with', 'this', 'that', 'from', 'ka', 'ki', 'ke', 'hai', 'aur', 'mein', 'kya', 'kyon', 'kaise', 'video', 'full', 'part', 'live', 'shorts', 'short', 'debate', 'का', 'की', 'के', 'है', 'और', 'में', 'क्या', 'क्यों', 'कैसे', 'से', 'को', 'पर', 'भी', 'नहीं', 'था', 'थी', 'थे', 'एक', 'ये', 'यह', 'वो', 'वह']);
  return String(x || '').toLowerCase().replace(/[^\wऀ-ॿ\s]/g, ' ').split(/\s+/).filter(w => w.length >= 3 && !stop.has(w));
};

// Shared picker (Upload Autopilot uses it too): 3-5 videos of the SAME channel on the same topic.
function seoRelatedPick(target = {}, pool = [], { max = 5, exclude = [] } = {}) {
  const skip = new Set([target.id, ...exclude]);
  const list = (pool || []).filter(x => x && x.id && !skip.has(x.id) && x.title && !/^(vid_|studio_|custom)/.test(String(x.id))
    && x.health?.code !== 'new' && (!x.privacy || x.privacy === 'public') && (!x.privacyStatus || x.privacyStatus === 'public'));
  const want = new Set([...mpTok(target.title), ...mpTok((target.tags || []).join(' ')), ...mpTok(target.topic || '')]);
  const isShort = (x) => x.type === 'Short';
  const scored = list.map(x => {
    let hits = 0; new Set(mpTok(`${x.title} ${(x.tags || []).slice(0, 12).join(' ')}`)).forEach(w => { if (want.has(w)) hits++; });
    return { x, hits, score: hits * 100 + Math.log10((Number(x.views) || 0) + 1) * 8 - (isShort(x) && target.kind !== 'short' ? 40 : 0) };
  }).sort((a, b) => b.score - a.score);
  let pick = scored.filter(s => s.hits >= 2).slice(0, max);
  if (pick.length < 3) pick = [...pick, ...scored.filter(s => s.hits === 1 && !pick.includes(s))].slice(0, max);
  if (pick.length < 3) pick = [...pick, ...scored.filter(s => !pick.includes(s) && !isShort(s.x))].slice(0, 3); // at least 3: the channel's strongest videos
  return pick.map(s => ({ id: s.x.id, title: String(s.x.title).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 90) }));
}
window.seoRelatedPick = seoRelatedPick;

// Finds the related-videos section: header line + the link lines right under it.
function mpFindRelated(lines) {
  const h = lines.findIndex(l => MP_REL_HEAD_RE.test(l));
  if (h < 0) return null;
  let e = h + 1;
  while (e < lines.length && lines[e].trim() && mpIdsIn(lines[e]).length) e++;
  return { start: h, end: e }; // [start, end)
}
// Puts the block in place of the old section, or (first time) after the main text and chapters,
// before sources / channel links / disclaimer / hashtags. Every other line stays byte-for-byte the same.
function mpPutRelated(desc, blockLines) {
  const src = String(desc || '');
  const lines = src.split('\n');
  const old = mpFindRelated(lines);
  if (old) return [...lines.slice(0, old.start), ...blockLines, ...lines.slice(old.end)].join('\n');
  if (!src.trim()) return blockLines.join('\n');
  let i = lines.findIndex((l, k) => k > 0 && MP_TAIL_RE.test(l));
  if (i < 0) { // no tail: add at the end
    const sep = /\n\s*\n\s*$/.test(src) ? '' : (/\n\s*$/.test(src) ? '\n' : '\n\n');
    return `${src}${sep}${blockLines.join('\n')}`;
  }
  while (i > 1 && !lines[i - 1].trim() && !lines[i - 2].trim()) i--; // keep one blank line, not more
  const before = lines.slice(0, i), after = lines.slice(i);
  const pre = before.length && before[before.length - 1].trim() ? [''] : [];
  const post = after.length && after[0].trim() ? [''] : [];
  return [...before, ...pre, ...blockLines, ...post, ...after].join('\n');
}

// ---- where the video lives in the app ----
function mpLocalVideo(videoId, chId) {
  const lists = [state.videos, (state.savedChannels || []).find(c => c.id === chId)?.videos];
  for (const l of lists) { const v = Array.isArray(l) && l.find(x => x.id === videoId); if (v) return v; }
  return null;
}
function mpPool(chId) {
  if (typeof uapAllVideos === 'function') return uapAllVideos(chId);
  return chId === state.selectedChannel ? (state.videos || []) : ((state.savedChannels || []).find(c => c.id === chId)?.videos || []);
}
async function mpLive(chId, videoId) {
  const r = await uapApi(chId, 'GET', 'videos', { params: { part: 'snippet,status', id: videoId }, cost: 1 });
  const v = r.items?.[0];
  if (!v) throw new Error('वीडियो YouTube पर नहीं मिला');
  return v;
}
// Only the issues the NEW part brings (an old title/description problem must not block a tags-only change)
function mpNewIssues(base, next) {
  if (typeof metaPolicyCheck !== 'function') return [];
  const a = new Set(metaPolicyCheck(base).issues);
  return metaPolicyCheck(next).issues.filter(x => !a.has(x));
}

// ---- 1. tags only ----
async function mpWriteTags(chId, live, local) {
  const sn = live.snippet || {};
  const kind = (local?.type === 'Short') ? 'short' : 'long';
  const v = { ...(local || {}), id: live.id, title: sn.title || '', description: sn.description || '', tags: sn.tags || [], type: local?.type || (kind === 'short' ? 'Short' : 'Video') };
  let tr = '';
  if (typeof ensureSeoTranscript === 'function') { try { tr = await ensureSeoTranscript(local || v, { onStatus: (t) => showToast(t, 'info') }); } catch (e) {} }
  if (tr) v.transcript = tr;
  let tags = [];
  let via = '';
  if (typeof buildProSeoPrompts === 'function' && typeof runMasterAI === 'function') {
    const p = buildProSeoPrompts(v, v.title, v.description, v.tags, 'tags');
    let res = await runMasterAI({ taskType: 'seo', systemPrompt: p.systemPrompt, userPrompt: p.userPrompt, maxTokens: 1200, demoFallbackFn: () => '' });
    if (!aiOk(res) || res.cut) {
      const small = buildProSeoPrompts(v, v.title, v.description, v.tags, 'tags', null, 800);
      const again = await runMasterAI({ taskType: 'seo', systemPrompt: small.systemPrompt, userPrompt: small.userPrompt, maxTokens: 1800, fresh: true, demoFallbackFn: () => '' });
      if (aiOk(again) && !again.cut) res = again;
    }
    if (aiOk(res) && !res.cut) {
      try { tags = normalizeSeoAiReply(extractJsonFromAI(res.text), { needTitle: false, needDesc: false, needTags: true }).tags || []; via = res.providerUsed || 'AI'; } catch (e) { tags = []; }
    }
  }
  if (!tags.length && typeof seoLocalTags === 'function') { // every AI failed: rule-based tags from title, description and transcript
    tags = seoLocalTags(v.title, v.description, v.tags, tr && typeof seoTranscriptKeywords === 'function' ? seoTranscriptKeywords(tr, 10) : []);
    via = 'rules';
  }
  tags = tags.map(t => String(t).replace(/^#+/, '').replace(/[<>,]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (typeof deStuffTags === 'function') tags = deStuffTags(tags);
  tags = trimTagsForYouTube(tags, SEO_RULES.tagChars, kind === 'short' ? SEO_RULES.shortTags.max : SEO_RULES.tags.max);
  const need = kind === 'short' ? SEO_RULES.shortTags.checkMin : SEO_RULES.tags.checkMin;
  if (tags.length < need) throw new Error(`टैग पूरे नहीं बने (${tags.length}/${need}) — फिर से दबाएँ`);
  return { tags, via, noTr: !tr };
}

// ---- 2. related videos only ----
async function mpWriteRelated(chId, live, local) {
  const sn = live.snippet || {};
  const desc = String(sn.description || '');
  const lines = desc.split('\n');
  const old = mpFindRelated(lines);
  const outside = new Set(mpIdsIn(old ? [...lines.slice(0, old.start), ...lines.slice(old.end)].join('\n') : desc)); // already linked elsewhere: not twice
  const kind = local?.type === 'Short' ? 'short' : 'long';
  const cand = seoRelatedPick({ id: live.id, title: sn.title, tags: sn.tags || [], topic: desc.slice(0, 300), kind }, mpPool(chId), { max: 10, exclude: [...outside] });
  if (cand.length < 3) throw new Error('चैनल के वीडियो कम मिले — पहले चैनल Sync करें');
  // only public videos go into a description (the app's list has no privacy for every video)
  let pub = cand;
  try {
    const r = await uapApi(chId, 'GET', 'videos', { params: { part: 'status', id: cand.map(c => c.id).join(',') }, cost: 1 });
    const ok = new Set((r.items || []).filter(x => x.status?.privacyStatus === 'public').map(x => x.id));
    pub = cand.filter(c => ok.has(c.id));
  } catch (e) {}
  if (pub.length < 3) throw new Error('3 पब्लिक related वीडियो नहीं मिले');
  const head = old ? lines[old.start] : MP_REL_HEAD;
  const bulletOf = (l) => (String(l || '').trim().match(/^([•▶►➤👉🔹\-*]|▶️)/u) || [])[1];
  const bullet = (old && bulletOf(lines[old.start + 1])) || '▶';
  for (let n = Math.min(5, pub.length); n >= 3; n--) {
    const pick = pub.slice(0, n);
    const block = [head, ...pick.map(x => `${bullet} ${x.title}: https://youtu.be/${x.id}`)];
    const out = mpPutRelated(desc, block);
    if (out.length <= 5000) return { description: out, picked: pick, replaced: Boolean(old) };
  }
  throw new Error('डिस्क्रिप्शन में जगह नहीं (5000 अक्षर की सीमा)');
}

// ---- the one write: re-reads YouTube, changes only that part, logs it for Undo ----
async function metaPartUpdate(videoId, part, { chId = state.selectedChannel, ask = true } = {}) {
  if (!videoId || /^(vid_|studio_|custom)/.test(String(videoId))) throw new Error('यह YouTube का वीडियो नहीं है');
  if (!chId) throw new Error('पहले चैनल चुनें');
  if (typeof metaLockTake === 'function' && !metaLockTake(videoId, 'Part ' + part)) throw new Error('यह वीडियो अभी दूसरा टूल बदल रहा है — थोड़ी देर बाद');
  try {
    const live = await mpLive(chId, videoId);
    const sn = live.snippet || {};
    const local = mpLocalVideo(videoId, chId);
    const before = { title: sn.title, description: sn.description || '', tags: sn.tags || [], categoryId: sn.categoryId, defaultLanguage: sn.defaultLanguage || '', defaultAudioLanguage: sn.defaultAudioLanguage || '' };
    const next = { title: before.title, description: before.description, tags: [...before.tags] };
    let note = '';
    if (part === 'tags') {
      const r = await mpWriteTags(chId, live, local);
      next.tags = r.tags;
      if (JSON.stringify(r.tags) === JSON.stringify(before.tags)) { showToast('✅ YouTube पर यही टैग पहले से हैं', 'info'); return false; }
      if (ask && !confirm(`सिर्फ़ टैग बदलेंगे (${r.tags.length}${before.tags.length ? `, अभी ${before.tags.length}` : ', अभी कोई नहीं'}):\n\n${r.tags.join(', ')}\n\nटाइटल और डिस्क्रिप्शन वैसे ही रहेंगे। YouTube पर लगाएँ?`)) return false;
      note = `${r.tags.length} tags${r.via === 'rules' ? ' (rules)' : ''}${r.noTr ? ' · no transcript' : ''}`;
    } else if (part === 'related') {
      const r = await mpWriteRelated(chId, live, local);
      next.description = r.description;
      if (r.description === before.description) { showToast('✅ Related videos पहले से यही हैं', 'info'); return false; }
      if (ask && !confirm(`डिस्क्रिप्शन में सिर्फ़ Related Videos ${r.replaced ? 'अपडेट' : 'जुड़ेंगे'}:\n\n${r.picked.map(x => `▶ ${x.title}`).join('\n')}\n\nबाकी डिस्क्रिप्शन, टाइटल और टैग वैसे ही रहेंगे। YouTube पर लगाएँ?`)) return false;
      note = `${r.picked.length} related videos`;
    } else throw new Error('unknown part');
    const iss = mpNewIssues({ title: before.title, description: before.description, tags: before.tags, chId }, { title: next.title, description: next.description, tags: next.tags, chId });
    if (iss.length) throw new Error(`YouTube पॉलिसी जाँच में रुका: ${iss[0]}`);
    const snip = { title: before.title, description: next.description, tags: next.tags, categoryId: before.categoryId || '27' };
    if (before.defaultLanguage) snip.defaultLanguage = before.defaultLanguage;
    if (before.defaultAudioLanguage) snip.defaultAudioLanguage = before.defaultAudioLanguage;
    const res = await uapApi(chId, 'PUT', 'videos', { params: { part: 'snippet' }, body: { id: videoId, snippet: snip }, cost: 50 });
    const got = res?.snippet || snip;
    // keep the app in step (a draft that was the old text follows the new one; a different draft stays)
    [state.videos, (state.savedChannels || []).find(c => c.id === chId)?.videos].filter(Array.isArray).forEach(list => {
      const v = list.find(x => x.id === videoId); if (!v) return;
      if (part === 'tags') { if (!v.optimizedTags?.length || JSON.stringify(v.optimizedTags) === JSON.stringify(v.tags || [])) v.optimizedTags = [...(got.tags || [])]; v.tags = [...(got.tags || [])]; }
      else { if (!v.optimizedDescription || v.optimizedDescription === v.description) v.optimizedDescription = got.description; v.description = got.description; }
    });
    if (typeof uapCh === 'function') {
      const c = uapCh(chId);
      const it = c.items?.[videoId] || c.fixItems?.[videoId];
      if (it) { if (part === 'tags') it.tags = [...(got.tags || [])]; else it.description = got.description; }
      if (typeof uapLog === 'function') uapLog(c, { kind: 'part', part, videoId, title: before.title, before });
    }
    addLog(part === 'tags' ? 'Tags only' : 'Related only', `${String(before.title).slice(0, 50)}: ${note}`, 'emerald');
    saveState();
    showToast(part === 'tags' ? '✅ सिर्फ़ टैग YouTube पर लग गए' : '✅ Related videos डिस्क्रिप्शन में लग गए, बाकी वैसा ही');
    return true;
  } finally { if (typeof metaLockFree === 'function') metaLockFree(videoId); }
}
window.metaPartUpdate = metaPartUpdate;

// ---- one small row of buttons, the same on every screen ----
function metaPartsRowHtml(videoId, { ch = '', compact = false, help = true } = {}) {
  if (!videoId || /^(vid_|studio_|custom)/.test(String(videoId))) return '';
  const e = (x) => escapeHtml(String(x || ''));
  const btn = (act, icon, label, tip) => `<button type="button" data-mp-act="${act}" data-mp-vid="${e(videoId)}"${ch ? ` data-mp-ch="${e(ch)}"` : ''} title="${tip}" aria-label="${tip}" class="mp-btn${compact ? ' is-icon' : ''}"><i data-lucide="${icon}"></i>${compact ? '' : `<span>${label}</span>`}</button>`;
  return `<div class="mp-row${compact ? ' is-compact' : ''}">
    ${compact ? '' : '<span class="mp-lbl">Only</span>'}
    ${btn('tags', 'tag', 'Tags', 'Change only tags')}
    ${btn('related', 'list-video', 'Related', 'Add only related videos')}
  </div>${help && !compact && typeof helpToggle === 'function' ? helpToggle('meta_parts', '<ul class="fa-bullets"><li>Tags: सिर्फ़ टैग नए बनते हैं, टाइटल और डिस्क्रिप्शन वैसे ही</li><li>टैग नहीं हैं तो नए जुड़ जाते हैं</li><li>Related: चैनल के 3-5 मिलते-जुलते वीडियो के लिंक</li><li>बाकी डिस्क्रिप्शन का एक अक्षर नहीं बदलता</li><li>दोबारा दबाएँ तो वही हिस्सा अपडेट होता है, दोहराता नहीं</li><li>लगाने से पहले दिखाता है; Upload Autopilot की Change History से Undo</li></ul>', 'Only one part?') : ''}`;
}
window.metaPartsRowHtml = metaPartsRowHtml;

if (!window.__mpBound) {
  window.__mpBound = true;
  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest && ev.target.closest('[data-mp-act]');
    if (!b || b.disabled) return;
    ev.preventDefault(); ev.stopPropagation();
    const part = b.getAttribute('data-mp-act'), vid = b.getAttribute('data-mp-vid'), ch = b.getAttribute('data-mp-ch') || state.selectedChannel;
    b.disabled = true; b.classList.add('is-busy');
    window.__ssiroUserWork = (window.__ssiroUserWork || 0) + 1; // his own tap: not background work
    try {
      const ok = await metaPartUpdate(vid, part, { chId: ch });
      if (ok) { if (state.activeTab === 'uploads' && typeof uapRerender === 'function') uapRerender(); else renderAll(); }
    } catch (e) { showToast(`❌ ${e.message}`, 'error'); }
    finally {
      window.__ssiroUserWork = Math.max(0, (window.__ssiroUserWork || 1) - 1);
      if (document.body.contains(b)) { b.disabled = false; b.classList.remove('is-busy'); }
    }
  }, true);
}
