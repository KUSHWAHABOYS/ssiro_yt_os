// ============ COMMENT BRAIN — shared memory across channels + reply drafting + auto-reply settings + WhatsApp ============
// The live feed, video previews, tabs and the auto-reply queue live in js/07g-comment-monitor.js.
const CB_DEFAULT = { audience: '', style: '', faq: [], mySamples: [], people: {}, learnedAt: 0, auto: 'off', everyMin: 30, dailyCap: 25, hourCap: 6, dayKey: '', dayCount: 0, lastRunAt: 0, postTimes: [], sent: [], wa: { phone: '', key: '', on: false, all: true }, activity: [] };
function cb() {
  if (!state.commentBrain || typeof state.commentBrain !== 'object') state.commentBrain = JSON.parse(JSON.stringify(CB_DEFAULT));
  const b = state.commentBrain;
  for (const k of Object.keys(CB_DEFAULT)) if (b[k] === undefined) b[k] = JSON.parse(JSON.stringify(CB_DEFAULT[k]));
  return b;
}
function cbPerson(id, name) {
  const b = cb(); const key = id || `n:${String(name || '').toLowerCase()}`;
  if (!b.people[key]) b.people[key] = { name: name || 'Viewer', stance: '', strikes: 0, closed: false, notes: '', seen: 0, chats: 0 };
  const p = b.people[key]; if (name) p.name = name; p.seen = Date.now();
  const keys = Object.keys(b.people);
  if (keys.length > 500) keys.sort((a, c) => (b.people[a].seen || 0) - (b.people[c].seen || 0)).slice(0, keys.length - 500).forEach(k => delete b.people[k]);
  return p;
}
// Your own real replies (typed by you on YouTube or here) are the voice the AI copies
function cbAddSample(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length < 25) return;
  const b = cb(); if (b.mySamples.includes(t.slice(0, 300))) return;
  b.mySamples = [t.slice(0, 300), ...b.mySamples].slice(0, 40);
}
function cbActivity(kind, who, text, extra = '', more = {}) {
  const b = cb();
  b.activity = [{ at: Date.now(), kind, who, text: String(text || '').slice(0, 220), extra, ...more }, ...b.activity].slice(0, 80);
}
function cbToday() {
  const b = cb(); const n = new Date(); const d = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; // local day, not UTC
  if (b.dayKey !== d) { b.dayKey = d; b.dayCount = 0; }
  return b;
}
async function waNotify(text, { force = false } = {}) {
  const w = cb().wa;
  if (!force && (!w.on || !w.phone || !w.key)) return false;
  if (!w.phone || !w.key) return false;
  const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(w.phone.replace(/\s+/g, ''))}&text=${encodeURIComponent(String(text).slice(0, 1200))}&apikey=${encodeURIComponent(w.key)}`;
  try { await fetch(url, { mode: 'no-cors' }); } catch (e) { return false; }
  try { if (document.hidden && 'Notification' in window && Notification.permission === 'granted') new Notification('SSIRO YT OS', { body: String(text).slice(0, 180) }); } catch (e) {}
  return true;
}
function waNotifyChange(text) { const w = cb().wa; if (w.on && w.all) waNotify(text); }

function cbPromptContext() {
  const b = cb();
  return `Channel audience: ${b.audience || 'Hindi-speaking viewers interested in ancient Indian history, archaeology and inscriptions; many debate religious/historical claims.'}
Creator's reply style: ${b.style || 'calm, respectful, evidence-first, short, uses viewer\'s language.'}
Frequent viewer questions: ${(b.faq || []).slice(0, 8).join(' | ') || '-'}
Real replies the creator wrote (copy this voice: rhythm, words he likes, how he cites a source; never copy whole sentences):
${(b.mySamples || []).slice(0, 12).map(s => `- ${s}`).join('\n') || '-'}`;
}

// Draft replies for a batch (shared by manual + auto). Each comment carries the matching entries of the
// Evidence Vault (built from your own video transcripts) so facts come from your sources, never invented.
async function generateSmartRepliesForComments(commentsBatch = [], { includeLowSignal = false, quiet = false } = {}) {
  const targetList = (commentsBatch || []).filter(c => {
    if (c.threadStatus === 'answered' || c.replied) return false;
    if (c.category === 'spam' || c.triage === 'closed') return false;
    return includeLowSignal ? true : c.needsReply !== false;
  });
  if (!targetList.length) return commentsBatch;
  const recentSent = (cb().sent || []).slice(0, 10).map(s => String(s).slice(0, 60));
  for (let i = 0; i < targetList.length; i += 8) {
    const chunk = targetList.slice(i, i + 8);
    // a poll can add a newer viewer message to the same thread while the AI is writing: such a draft would answer the old message
    const snap = new Map(chunk.map(c => [c, `${c.lastAt || ''}|${(c.thread || []).length}`]));
    const payload = chunk.map(c => {
      const p = cbPerson(c.replyTo?.id || c.authorId, c.replyTo?.name || c.author);
      const ev = typeof rsMatch === 'function' ? rsMatch(`${c.videoTitle || ''} ${c.replyTo?.text || c.text}`, 3) : [];
      return {
        id: c.id, video: c.videoTitle,
        thread: (c.thread || [{ who: 'viewer', author: c.author, text: c.text }]).slice(-8).map(t => `${t.who === 'me' ? 'ME' : t.author}: ${String(t.text).slice(0, 400)}`),
        replyTo: c.replyTo?.name || c.author,
        person: { stance: p.stance || 'unknown', notes: p.notes || '', abuseStrikesBefore: p.strikes || 0, pastChats: p.chats || 0 },
        myEvidence: ev.map(e => `${e.title} — ${e.source}${e.ref ? ', ' + e.ref : ''}`)
      };
    });
    const res = await runMasterAI({
      taskType: 'general', json: true, maxTokens: 2400, quiet, progressLabel: quiet ? '' : 'कमेंट के जवाब लिख रहा है',
      systemPrompt: `You write YouTube comment replies AS the creator of "${state.oauth.channelTitle || 'this channel'}" (Hindi channel on ancient Indian history, archaeology, inscriptions), in his own voice.
${cbPromptContext()}

RULES
- Read the whole thread. Reply ONLY to the latest message of "replyTo". Do not repeat what ME already said.
- Same language and script as that viewer (Hindi, Hinglish or English). Natural spoken Hindi like the creator's real replies, not formal or textbook.
- Short: 1-3 sentences (debate: up to 4). Vary how you start; don't open with the viewer's name every time; no generic openers like "धन्यवाद आपके कमेंट के लिए" or "बहुत अच्छा सवाल".
- No hashtags, no markdown, no links or URLs, at most one emoji, no promises of money or meetings, never ask for personal details.
- kind = question | debate | praise | feedback | abuse | spam | none
- question: answer directly if you are sure. "simple": true only if the answer is short and plain (a fact from myEvidence, the video itself, or common knowledge on the topic). Otherwise say he will cover it / point to the video, and simple false.
- debate (factual disagreement): respectful and firm. Cite ONLY sources listed in myEvidence or very well-established ones (named inscription, text, excavation, scholar) you are sure of; ask for their primary source; invite them to continue on evidence.
- abuse (insults/gaali): never insult back, no threats of violence or legal action.
   abuseStrikesBefore 0 → calm but firm warning + invite back to facts.
   1 → firmer: abusive comments get removed and the account may be blocked; still invite evidence-based discussion.
   2 or more → one short closing line: the conversation ends here, come back with evidence and respect.
- If the viewer asks whether the replies are written by AI, a bot or automatically: set asksBot true and leave reply empty (the creator answers that himself).
- spam / none (nothing to answer) → shouldReply false.
- NEVER invent dates, numbers, quotes, page numbers, book names or links. If unsure of any fact, confidence "low".
Already used recently (don't reuse these openings): ${JSON.stringify(recentSent)}
Return STRICT JSON array: [{"id":"","kind":"","confidence":"high|low","simple":false,"asksBot":false,"shouldReply":true,"reply":"","stance":"supporter|curious|debater|critic|abusive","note":"max 12 words about this viewer"}]`,
      userPrompt: JSON.stringify(payload),
      demoFallbackFn: () => ''
    });
    if (!aiOk(res)) { if (!i && !quiet) showToast('AI अभी उपलब्ध नहीं: थोड़ी देर बाद', 'info'); break; }
    let arr; try { arr = extractJsonFromAI(res.text); } catch (e) { arr = null; }
    if (!Array.isArray(arr)) continue;
    const byId = {}; arr.forEach(r => { if (r && r.id) byId[String(r.id)] = r; });
    chunk.forEach(c => {
      const m = byId[c.id]; if (!m) return;
      if (snap.get(c) !== `${c.lastAt || ''}|${(c.thread || []).length}` || c.replied) return;
      const p = cbPerson(c.replyTo?.id || c.authorId, c.replyTo?.name || c.author);
      if (m.stance) p.stance = String(m.stance).slice(0, 20);
      if (m.note) p.notes = String(m.note).slice(0, 90);
      c.kind = String(m.kind || '').toLowerCase();
      c.confidence = m.confidence === 'high' ? 'high' : 'low';
      c.simple = m.simple === true;
      c.asksBot = m.asksBot === true;
      if (c.asksBot) { c.needsReply = true; c.draftReply = ''; c.hold = 'पूछ रहे हैं कि जवाब AI/ऑटो है: यह जवाब आप खुद दें'; return; }
      if (m.shouldReply === false || !m.reply) { c.needsReply = false; c.triage = 'heart_only'; c.draftReply = ''; return; }
      c.draftReply = String(m.reply).replace(/\*{2,}/g, '').replace(/https?:\/\/\S+/g, '').trim().slice(0, 1200);
      if (c.kind === 'abuse') c.category = 'abuse';
      else if (['question', 'praise', 'feedback'].includes(c.kind)) c.category = c.kind;
      else if (c.kind === 'debate') c.category = 'criticism';
    });
  }
  return commentsBatch;
}

// Posts on the comment's own channel (never mixes two channels). Returns the new reply id (or true) on success.
async function cbPostReply(cm, text, { auto = false } = {}) {
  const t = String(text || '').trim();
  if (!t || !cm.topLevelId) return false;
  let replyId = '';
  // v231: an automatic reply first asks YouTube (1 unit) whether this channel already answered after the viewer's
  // last message (from another device or from YouTube Studio), so a comment never gets two replies
  if (auto && cm.chId && typeof cmxApi === 'function') {
    try {
      const lastViewer = (cm.thread || []).filter(m => m && m.who !== 'me').map(m => String(m.at || '')).sort().pop() || String(cm.at || cm.publishedAt || '');
      const j = await cmxApi(cm.chId, 'GET', 'comments', { part: 'snippet', parentId: cm.topLevelId, maxResults: 100, textFormat: 'plainText' }, null, 1, { manual: false });
      const mine = (j.items || []).find(r => String(r.snippet?.authorChannelId?.value || '') === cm.chId && String(r.snippet?.publishedAt || '') > lastViewer);
      if (mine) {
        Object.assign(cm, { draftReply: '', replied: true, status: 'answered', threadStatus: 'answered', lastCreatorReply: String(mine.snippet?.textOriginal || ''), needsReply: false, hold: '' });
        return false;
      }
    } catch (e) { /* could not check: post as before */ }
  }
  try {
    if (cm.chId && typeof cmxApi === 'function') {
      const j = await cmxApi(cm.chId, 'POST', 'comments', { part: 'snippet' }, { snippet: { parentId: cm.topLevelId, textOriginal: t } }, 50, { manual: !auto });
      replyId = j?.id || '';
    } else {
      const r = await fetch('https://www.googleapis.com/youtube/v3/comments?part=snippet', {
        method: 'POST', headers: { Authorization: `Bearer ${state.oauth.accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ snippet: { parentId: cm.topLevelId, textOriginal: t } })
      });
      if (!r.ok) return false;
      replyId = (await r.json().catch(() => ({})))?.id || '';
    }
  } catch (e) { return false; }
  const key = cm.topLevelId || cm.id;
  state.repliedComments = state.repliedComments || {};
  state.repliedComments[key] = { threadId: cm.id, topLevelId: cm.topLevelId, videoId: cm.videoId || '', author: cm.author, lastReplyText: t, repliedAt: new Date().toISOString(), knownReplyCount: Number(cm.totalReplyCount || 0) + 1 };
  const at = new Date().toISOString();
  (cm.thread = cm.thread || []).push({ id: replyId, who: 'me', author: 'me', authorId: cm.chId || '', text: t, at });
  cm.totalReplyCount = Number(cm.totalReplyCount || 0) + 1;
  cm.lastAt = at;
  Object.assign(cm, { draftReply: '', replied: true, status: 'answered', threadStatus: 'answered', lastCreatorReply: t, needsReply: false, hold: '' });
  const p = cbPerson(cm.replyTo?.id || cm.authorId, cm.replyTo?.name || cm.author);
  p.chats = (p.chats || 0) + 1;
  if (cm.kind === 'abuse' || cm.category === 'abuse') { p.strikes = (p.strikes || 0) + 1; if (p.strikes >= 3) p.closed = true; }
  const b = cbToday();
  if (!auto) cbAddSample(t);
  b.sent = [t.slice(0, 240), ...(b.sent || [])].slice(0, 40);
  b.dayCount++;
  cbActivity(auto ? 'auto' : 'manual', cm.replyTo?.name || cm.author, t, cm.kind || cm.category || '', { chId: cm.chId || '', threadId: cm.id, replyId });
  addLog('Comment Miner', `${auto ? 'Auto-replied' : 'Replied'} to ${cm.replyTo?.name || cm.author}`, 'emerald');
  saveState();
  return replyId || true;
}

// Learn audience + style from recent comments and real replies (cheap: max once / 3 days unless forced)
async function cbLearn({ force = false } = {}) {
  const b = cb();
  if (!force && Date.now() - (b.learnedAt || 0) < 3 * 86400000) return false;
  const viewerTexts = (state.comments || []).flatMap(c => (c.thread || []).filter(t => t.who === 'viewer').map(t => t.text)).slice(0, 80);
  if (viewerTexts.length < 8 && !b.mySamples.length) { if (force) showToast('पहले कुछ कमेंट आने दें', 'info'); return false; }
  const res = await runMasterAI({
    taskType: 'reasoning', json: true, maxTokens: 900, quiet: !force,
    systemPrompt: `You study a YouTube channel's comment section to help the creator reply in his own voice. Return STRICT JSON: {"audience":"2-3 sentences: who comments, their language mix, typical attitudes","style":"3-4 sentences describing how the creator replies (tone, length, language and script, favourite words, how he answers with facts and names sources, how he handles critics), based only on his real replies","faq":["up to 8 recurring viewer questions/claims, short"]}. Merge with the previous profile; keep what is still true.`,
    userPrompt: `Previous profile: ${JSON.stringify({ audience: b.audience, style: b.style, faq: b.faq })}\n\nCreator's real replies:\n${b.mySamples.slice(0, 30).join('\n')}\n\nRecent viewer comments:\n${viewerTexts.map(t => t.slice(0, 200)).join('\n')}`,
    demoFallbackFn: () => ''
  });
  if (!aiOk(res)) { if (force) showToast('AI उपलब्ध नहीं', 'error'); return false; }
  try {
    const j = extractJsonFromAI(res.text);
    if (j.audience) b.audience = String(j.audience).slice(0, 600);
    if (j.style) b.style = String(j.style).slice(0, 700);
    if (Array.isArray(j.faq)) b.faq = j.faq.map(x => String(x).slice(0, 120)).slice(0, 8);
    b.learnedAt = Date.now(); saveState();
    if (force) showToast('🧠 आपका अंदाज़ अपडेट हुआ');
    return true;
  } catch (e) { return false; }
}

// Kept for older callers: one auto cycle now lives in the Comment Monitor
function cbAutoRun(opts = {}) { return typeof cmxAutoCycle === 'function' ? cmxAutoCycle(opts) : null; }

const CB_MODE_HELP = {
  off: 'Off: कमेंट लगातार आते और दिखते रहेंगे, पर अपने-आप कोई जवाब नहीं जाएगा। AI ड्राफ़्ट आप माँगें तो बनेगा, पोस्ट आप करेंगे।',
  safe: 'Safe: AI हर नए कमेंट का ड्राफ़्ट बनाएगा, पर ख़ुद सिर्फ़ आसान वाले पोस्ट करेगा: तारीफ़/धन्यवाद, और सीधे सवाल जिनका जवाब पक्का है। बहस, गाली, पैसा, लिंक, निजी या संवेदनशील बात, लंबी बातचीत और जिसमें AI को भरोसा न हो, वो "⏸ AI ने रोका" में आपके लिए रुकेंगे।',
  full: 'Full: Safe के साथ बहस/आपत्ति वाले कमेंट का जवाब भी ख़ुद देगा, पर सिर्फ़ तब जब AI को तथ्य पर पक्का भरोसा हो। गाली, कानूनी, लिंक, पैसा, निजी बात और "क्या ये AI है" जैसे सवाल फिर भी आपके लिए रुकेंगे।'
};
function renderCommentBrainCard() {
  const b = cbToday();
  const people = Object.values(b.people);
  const closed = people.filter(p => p.closed).length;
  const ago = (t) => { if (!t) return 'कभी नहीं'; const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `${m} मिनट पहले` : m < 2880 ? `${Math.round(m / 60)} घंटे पहले` : `${Math.round(m / 1440)} दिन पहले`; };
  const pill = (val, label, cls) => `<button type="button" data-cb-auto="${val}" class="cb-auto-btn px-3 py-1.5 rounded-lg ${b.auto === val ? cls : 'text-muted'}">${label}</button>`;
  const autos = (b.activity || []).filter(a => a.kind === 'auto');
  return `
    <div class="bento-card p-3.5 sm:p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="text-sm font-bold text-ink whitespace-nowrap">🤖 ऑटो जवाब</div>
          <div class="text-[11px] text-muted">${b.mySamples.length} आपके असली जवाब सीखे · अंदाज़ ${ago(b.learnedAt)} अपडेट · ${people.length} दर्शक याद${closed ? ` · ${closed} बंद` : ''}</div>
        </div>
        <button type="button" id="cbLearnBtn" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-stone-100 hover:bg-stone-200 text-ink" title="आपके पुराने जवाबों से आपका लिखने का अंदाज़ फिर से सीखे">🧠 Learn my style</button>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <div class="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F7F6F2] border border-warmborder text-[11px] font-bold">
          ${pill('off', 'Off', 'bg-ink text-white')}${pill('safe', '🛡 Safe', 'bg-emeraldpro text-white')}${pill('full', '⚡ Full', 'bg-crimson text-white')}
        </div>
        <button type="button" id="cbRunNowBtn" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-ink text-white" title="अभी नए कमेंट लाकर ड्राफ़्ट बनाए; Safe/Full में पोस्ट करने लायक़ जवाब कतार में डाले">▶ Run Now</button>
        <span class="text-[11px] text-muted">आज ${b.dayCount}/${b.dailyCap} जवाब</span>
        <span id="cmxQueueTxt" class="text-[11px] font-semibold text-ink">${typeof cmxQueueLabel === 'function' ? escapeHtml(cmxQueueLabel()) : ''}</span>
      </div>
      <div class="cmx-help">${escapeHtml(CB_MODE_HELP[b.auto] || CB_MODE_HELP.off)}</div>
      <details class="text-[11px]">
        <summary class="cursor-pointer font-semibold text-ink">⚙️ सेटिंग और ये कैसे काम करता है</summary>
        <div class="mt-2 space-y-2">
          <div class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 max-w-sm">
            <label class="text-muted">AI कितनी देर में जवाब देखे</label>
            <select id="cbEverySel" class="px-2 py-1.5 rounded-lg border border-warmborder text-[11px] bg-white">${[15, 30, 60, 120].map(m => `<option value="${m}" ${b.everyMin === m ? 'selected' : ''}>हर ${m < 60 ? m + ' मिनट' : m / 60 + ' घंटे'}</option>`).join('')}</select>
            <label class="text-muted">घंटे में अधिकतम</label>
            <select id="cbHourSel" class="px-2 py-1.5 rounded-lg border border-warmborder text-[11px] bg-white">${[3, 6, 10].map(n => `<option value="${n}" ${(b.hourCap || 6) === n ? 'selected' : ''}>${n} जवाब</option>`).join('')}</select>
            <label class="text-muted">दिन में अधिकतम</label>
            <select id="cbCapSel" class="px-2 py-1.5 rounded-lg border border-warmborder text-[11px] bg-white">${[10, 25, 40].map(n => `<option value="${n}" ${b.dailyCap === n ? 'selected' : ''}>${n} जवाब</option>`).join('')}</select>
          </div>
          <ul class="list-disc pl-4 space-y-1 text-muted">
            <li><b class="text-ink">कमेंट आना:</b> यह सेक्शन खुला हो तो हर 60 सेकंड में नए कमेंट आते हैं, बाक़ी समय हर 10 मिनट में (दोनों चैनल)। ऐप खुला रहना चाहिए। सारे कमेंट इसी डिवाइस में सेव रहते हैं।</li>
            <li><b class="text-ink">${escapeHtml(CB_MODE_HELP.off)}</b></li>
            <li>${escapeHtml(CB_MODE_HELP.safe)}</li>
            <li>${escapeHtml(CB_MODE_HELP.full)}</li>
            <li><b class="text-ink">Run Now:</b> इंतज़ार किए बिना अभी एक राउंड चलाता है: नए कमेंट लाना, ड्राफ़्ट बनाना, और Safe/Full में पोस्ट करने लायक़ जवाब कतार में डालना। Off में सिर्फ़ ड्राफ़्ट बनते हैं।</li>
            <li><b class="text-ink">रफ़्तार:</b> कतार से जवाब एक-एक करके 45 से 150 सेकंड के फ़ासले पर जाते हैं, घंटे और दिन की सीमा के भीतर। एक जैसे जवाब दोहराए नहीं जाते, लिंक कभी नहीं जाता। ये YouTube के स्पैम नियमों में रहने के लिए है।</li>
            <li><b class="text-ink">अंदाज़:</b> AI आपके चैनल पर आपके लिखे असली जवाब और Evidence Vault (आपके वीडियो से निकले सबूत) देखकर लिखता है। स्रोत ख़ुद नहीं गढ़ता; भरोसा न हो तो रोक देता है।</li>
            <li><b class="text-ink">वापस लेना:</b> "⚡ ऑटो जवाब" टैब में हर ऑटो जवाब पर "वापस लें" है: जवाब YouTube से हट जाता है।</li>
          </ul>
        </div>
      </details>
      <details class="text-[11px]">
        <summary class="cursor-pointer font-semibold text-ink">🟢 WhatsApp सूचना</summary>
        <div class="flex flex-wrap items-center gap-2 mt-2">
          <input id="cbWaPhone" value="${escapeHtml(b.wa.phone)}" placeholder="+91 98xxxxxx" class="w-36 px-2.5 py-1.5 rounded-lg border border-warmborder text-[11px] bg-white" />
          <input id="cbWaKey" type="password" value="${escapeHtml(b.wa.key)}" placeholder="CallMeBot key" class="w-32 px-2.5 py-1.5 rounded-lg border border-warmborder text-[11px] bg-white" />
          <label class="flex items-center gap-1 text-[11px] font-bold text-ink"><input id="cbWaOn" type="checkbox" ${b.wa.on ? 'checked' : ''} class="rounded"> On</label>
          <label class="flex items-center gap-1 text-[11px] text-muted" title="SEO / थंबनेल बदलाव की सूचना भी"><input id="cbWaAll" type="checkbox" ${b.wa.all ? 'checked' : ''} class="rounded"> सारे बदलाव</label>
          <button type="button" id="cbWaTestBtn" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-stone-100 hover:bg-stone-200 text-ink">Test</button>
          <a href="https://www.callmebot.com/blog/free-api-whatsapp-messages/" target="_blank" rel="noopener" class="text-[11px] font-bold text-crimson">Key लें ↗</a>
        </div>
      </details>
      ${b.audience ? `<details class="text-[11px] text-muted"><summary class="cursor-pointer font-semibold text-ink">🧠 AI ने आपके बारे में क्या सीखा</summary><div class="mt-1.5 space-y-1"><div><b class="text-ink">दर्शक:</b> ${escapeHtml(b.audience)}</div><div><b class="text-ink">आपका अंदाज़:</b> ${escapeHtml(b.style)}</div>${b.faq.length ? `<div><b class="text-ink">अक्सर पूछा जाता है:</b> ${escapeHtml(b.faq.join(' · '))}</div>` : ''}</div></details>` : ''}
      ${autos.length ? `<div class="text-[11px] text-muted">${autos.filter(a => Date.now() - a.at < 86400000).length} ऑटो जवाब पिछले 24 घंटे में · पूरी सूची "⚡ ऑटो जवाब" टैब में</div>` : ''}
    </div>`;
}
function bindCommentBrainEvents() {
  const b = cb();
  document.querySelectorAll('.cb-auto-btn').forEach(x => x.addEventListener('click', () => {
    b.auto = x.getAttribute('data-cb-auto');
    if (b.auto === 'off') { if (typeof CMX === 'object') CMX.queue = []; }
    else { b.lastRunAt = Date.now() - b.everyMin * 60000 + 5000; try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {} }
    saveState(); renderAll();
    showToast(b.auto === 'off' ? 'ऑटो जवाब बंद' : `ऑटो जवाब: ${b.auto === 'safe' ? 'Safe' : 'Full'}`);
  }));
  document.getElementById('cbEverySel')?.addEventListener('change', e => { b.everyMin = Number(e.target.value) || 30; saveState(); });
  document.getElementById('cbHourSel')?.addEventListener('change', e => { b.hourCap = Number(e.target.value) || 6; saveState(); });
  document.getElementById('cbCapSel')?.addEventListener('change', e => { b.dailyCap = Number(e.target.value) || 25; saveState(); });
  document.getElementById('cbRunNowBtn')?.addEventListener('click', e => withButtonLoading(e.currentTarget, 'चल रहा है…', () => cbAutoRun({ manual: true })));
  document.getElementById('cbLearnBtn')?.addEventListener('click', e => withButtonLoading(e.currentTarget, 'सीख रहा है…', async () => { await cbLearn({ force: true }); renderAll(); }));
  document.getElementById('cbWaPhone')?.addEventListener('change', e => { b.wa.phone = e.target.value.trim(); saveState(); });
  document.getElementById('cbWaKey')?.addEventListener('change', e => { b.wa.key = e.target.value.trim(); saveState(); });
  document.getElementById('cbWaOn')?.addEventListener('change', e => { b.wa.on = e.target.checked; saveState(); });
  document.getElementById('cbWaAll')?.addEventListener('change', e => { b.wa.all = e.target.checked; saveState(); });
  document.getElementById('cbWaTestBtn')?.addEventListener('click', async () => {
    b.wa.phone = (document.getElementById('cbWaPhone')?.value || '').trim(); b.wa.key = (document.getElementById('cbWaKey')?.value || '').trim(); saveState();
    if (!b.wa.phone || !b.wa.key) { showToast('फ़ोन और key डालें', 'error'); return; }
    await waNotify('✅ SSIRO YT OS connected — notifications will arrive here.', { force: true });
    showToast('टेस्ट भेजा: WhatsApp देखें');
  });
}

function escapeHtml(str = '') {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatAiInlineRich(escapedLine) {
  let out = String(escapedLine || '');
  out = out.replace(/\*\*([^*\n]{1,200}?)\*\*/g, '<strong class="font-bold text-ink">$1</strong>');
  out = out.replace(/__([^_\n]{1,200}?)__/g, '<strong class="font-bold text-ink">$1</strong>');
  out = out.replace(/(^|[\s(>])\*([^*\n]{1,120}?)\*(?=[\s.,;:!?)]|$)/g, '$1<span class="font-semibold text-ink">$2</span>');
  out = out.replace(/`([^`\n]{1,120}?)`/g, '<code class="px-1 py-0.5 rounded bg-white border border-warmborder text-[11px] font-mono text-ink">$1</code>');
  // Scrub any stray orphan markdown asterisks so raw * or ** never show up
  out = out.replace(/\*{2,}/g, '').replace(/(^|\s)\*(?=\s|$)/g, '$1');
  return out.trim();
}

function formatAiRichHtml(rawText) {
  const src = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!src) return '';
  const escaped = escapeHtml(src);
  const lines = escaped.split('\n');
  const html = [];
  let firstBadgeDone = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      if (html.length && !html[html.length - 1].includes('h-1.5')) {
        html.push('<div class="h-1.5"></div>');
      }
      continue;
    }
    if (!firstBadgeDone && /^\[(?:Multi-Agent|Generated|AI\s|Analyzed)[^\]]{2,90}\]$/i.test(line)) {
      firstBadgeDone = true;
      const label = line.slice(1, -1).trim();
      html.push(`<div class="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-warmborder text-crimson mb-2">${label}</div>`); // already escaped above
      continue;
    }
    firstBadgeDone = true;
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      html.push('<hr class="border-warmborder my-2.5" />');
      continue;
    }
    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      html.push(`<div class="text-xs sm:text-[13px] font-extrabold text-ink border-l-2 border-crimson pl-2.5 mt-3 mb-1.5">${formatAiInlineRich(headingMatch[1])}</div>`);
      continue;
    }
    // Strip nested bullet combos like "* * **Bold:** text" cleanly
    const bulletMatch = line.match(/^(?:[*\-•▸]+\s+)+(.+)$/);
    if (bulletMatch) {
      html.push(`<div class="flex items-start gap-2 pl-1.5 my-1"><span class="text-crimson font-bold leading-snug shrink-0">•</span><span class="flex-1 text-ink/90 leading-relaxed">${formatAiInlineRich(bulletMatch[1])}</span></div>`);
      continue;
    }
    const numMatch = line.match(/^(\d{1,2})[.)]\s+(.+)$/);
    if (numMatch) {
      const content = formatAiInlineRich(numMatch[2]);
      const isSectionLike = numMatch[2].length <= 68 && !bulletMatch && /\([^)]+\)$/.test(numMatch[2]);
      if (isSectionLike) {
        html.push(`<div class="text-xs sm:text-[13px] font-extrabold text-ink border-l-2 border-crimson pl-2.5 mt-3 mb-1.5">${numMatch[1]}. ${content}</div>`);
      } else {
        html.push(`<div class="flex items-start gap-2 pl-1 my-1"><span class="w-4 h-4 rounded-full bg-ink text-white text-[9px] font-bold inline-flex items-center justify-center shrink-0 mt-0.5">${numMatch[1]}</span><span class="flex-1 text-ink/90 leading-relaxed">${content}</span></div>`);
      }
      continue;
    }
    html.push(`<p class="my-1 text-ink/90 leading-relaxed">${formatAiInlineRich(line)}</p>`);
  }
  return html.join('');
}

function channelHealthDigest(videos = state.videos) {
  const by = { growing: [], stable: [], slowing: [], dead: [], new: [] };
  (videos || []).forEach(v => { const c = v.health?.code; if (by[c]) by[c].push(v); });
  const withA = (videos || []).filter(v => v.a28);
  const impr = withA.filter(v => v.a28.ctr28 != null && v.a28.imp28 > 0).reduce((s, v) => s + v.a28.imp28, 0);
  const ctr = channelAvgCtr(videos);
  const queue = getAutoFixQueueVideos(videos);
  const tagCount = {};
  queue.forEach(v => (v.health?.tags || []).forEach(t => { tagCount[t] = (tagCount[t] || 0) + 1; }));
  return {
    by, real: withA.length > 0, ctr, impr,
    tot28: withA.reduce((s, v) => s + v.a28.v28, 0),
    prev28: withA.reduce((s, v) => s + v.a28.p28, 0),
    queue, tagCount,
    contentOnly: (videos || []).filter(v => v.health?.contentOnly),
    tracking: getCooldownWaitingSummary(videos).count
  };
}
// Honest, data-derived audit used when no AI key is available (labelled as rule-based).
function buildRuleBasedAudit(ch, brain, sum, dg) {
  const n = (arr) => arr.length;
  const top = [...dg.by.growing, ...dg.by.stable].sort((a, b) => (b.a28?.v28 || 0) - (a.a28?.v28 || 0)).slice(0, 2);
  const trend = dg.real && dg.prev28 ? Math.round((dg.tot28 - dg.prev28) / Math.max(1, dg.prev28) * 100) : null;
  const strengths = [];
  if (top.length) strengths.push(`Top: "${top[0].title.slice(0, 60)}"${top[0].a28 ? ` — ${fmtCount(top[0].a28.v28)} views/28d` : ''}`);
  if (n(dg.by.growing)) strengths.push(`${n(dg.by.growing)} videos growing — leave them`);
  if (dg.ctr != null && dg.ctr >= 5) strengths.push(`Channel CTR ${dg.ctr}% — good packaging`);
  if (sum?.avgRetentionPct >= 40) strengths.push(`Avg viewed ${sum.avgRetentionPct}% — strong content`);
  const weaknesses = [];
  if (n(dg.by.dead)) weaknesses.push(`${n(dg.by.dead)} videos nearly dead (28d)`);
  if (n(dg.by.slowing)) weaknesses.push(`${n(dg.by.slowing)} videos slowing`);
  Object.entries(dg.tagCount).sort((a, b) => b[1] - a[1]).slice(0, 2).forEach(([t, c]) => weaknesses.push(`${c} weak videos: ${t}`));
  if (n(dg.contentOnly)) weaknesses.push(`${n(dg.contentOnly)} videos: early drop-off (hook)`);
  const fixes = [];
  if (dg.tagCount['Low CTR'] || dg.tagCount['Weak Thumbnail']) fixes.push({ title: 'Packaging fix', impact: 'CTR', action: `${(dg.tagCount['Low CTR'] || 0) + (dg.tagCount['Weak Thumbnail'] || 0)} videos: Thumbnail Lab में नया thumbnail + curiosity वाला title` });
  if (dg.tagCount['Low Impressions'] || dg.tagCount['Weak SEO']) fixes.push({ title: 'Discovery fix', impact: 'Impressions', action: `${(dg.tagCount['Low Impressions'] || 0) + (dg.tagCount['Weak SEO'] || 0)} videos: SEO Surgeon से searchable title, description की पहली 2 lines, tags` });
  if (n(dg.contentOnly)) fixes.push({ title: 'Hook सुधार (अगली videos में)', impact: 'Retention', action: 'पहले 30 सेकंड में मुख्य दावा/प्रमाण दिखाएँ; लंबी भूमिका हटाएँ' });
  if (!fixes.length) fixes.push({ title: 'कोई urgent fix नहीं', impact: '—', action: 'Metadata ठीक है — नई videos की consistency पर ध्यान दें' });
  const contentPlan = top.map(v => ({ format: v.type === 'Short' ? 'Short' : 'Long Video', topic: `"${v.title.slice(0, 50)}" जैसा अगला topic / follow-up`, hook: 'इसी video के सबसे मज़बूत तथ्य से शुरुआत' }));
  return {
    currentStatus: {
      summary: dg.real
        ? `पिछले 28 दिन: ${fmtCount(dg.tot28)} views${trend != null ? ` (पिछले 28 दिन से ${trend >= 0 ? '+' : ''}${trend}%)` : ''}${dg.ctr != null ? `, CTR ${dg.ctr}%` : ''}${sum?.avgRetentionPct > 0 ? `, avg viewed ${sum.avgRetentionPct}%` : ''}। ${n(dg.queue) ? `${n(dg.queue)} videos को fix की ज़रूरत है।` : 'कोई video fix की ज़रूरत में नहीं — सब ठीक।'}`
        : `${state.videos.length} videos का metadata जांचा (approx — असली views/CTR के लिए Google login करें)। ${n(dg.queue) ? `${n(dg.queue)} videos कमजोर दिखे।` : 'कोई बड़ी कमी नहीं।'}`,
      strengths: strengths.length ? strengths : ['पर्याप्त data नहीं — Analytics connect करें'],
      weaknesses: weaknesses.length ? weaknesses : ['कोई बड़ी कमजोरी नहीं मिली']
    },
    immediateFixes: fixes,
    contentPlan
  };
}
// One audit run, used by the "Run Audit" button and the weekly 24x7 job.
async function runChannelFullAudit(curAuditCh, opts = {}) {
  if (!curAuditCh || !state.videos?.length) return null;
  if (state.oauth.connected && state.oauth.accessToken) {
    const fresh = await fetchRealChannelAnalytics(state.oauth.accessToken, 28);
    if (fresh) curAuditCh.realAnalytics = fresh; // keep the last good copy if this fetch fails
  }
  const brain = analyzeChannelDnaAndSkill(curAuditCh, state.videos);
  brain.customNotes = curAuditCh.channelBrain?.customNotes || brain.customNotes || '';
  curAuditCh.channelBrain = brain;
  const sum = curAuditCh.realAnalytics?.summary;
  await refreshVideoHealthAnalytics();
  const dg = channelHealthDigest(state.videos);
  const line = (x) => `"${x.title.slice(0, 60)}" [${x.type}] ${x.health?.label || ''}${x.a28 ? ` views28d=${x.a28.v28} prev28d=${x.a28.p28}${x.a28.imp28 != null ? ` impr=${x.a28.imp28}` : ''}${x.a28.ctr28 != null ? ` ctr=${x.a28.ctr28}%` : ''}${x.a28.avp28 != null ? ` avgViewed=${x.a28.avp28}%` : ''}` : ` views=${x.views}`} seo=${x.health?.seo ?? '-'}`;
  const topVids = [...dg.by.growing, ...dg.by.stable].sort((a, b) => (b.a28?.v28 || b.views || 0) - (a.a28?.v28 || a.views || 0)).slice(0, 5).map(line).join('\n');
  const weakVids = dg.queue.slice(0, 6).map(x => `${line(x)} reasons=${(x.health?.tags || []).join('/')}`).join('\n');
  const wk = (typeof weeklyCompare === 'function') ? weeklyCompare(curAuditCh.realAnalytics) : null;
  const statsPrompt = `Channel: ${curAuditCh.title} | Format: ${brain.dominantFormat} | Lang: ${brain.languageTone} | Goal: ${brain.customNotes || 'Channel Growth'}\n` +
    (sum ? `Real 28d channel analytics: ${sum.views} views, ${sum.watchHours} watch hours, avg viewed ${sum.avgRetentionPct}%, +${sum.subsGained}/-${sum.subsLost} subs.\n` : 'No channel analytics (approx only).\n') +
    (wk ? `Last 7 days: ${Math.round(wk.views.cur)} views (${wk.views.pct ?? 'n/a'}% vs previous 7), ${Math.round(wk.watch.cur)} watch hours (${wk.watch.pct ?? 'n/a'}%), ${Math.round(wk.subs.cur)} new subs.\n` : '') +
    `Video status counts: growing ${dg.by.growing.length}, stable ${dg.by.stable.length}, slowing ${dg.by.slowing.length}, dead ${dg.by.dead.length}, new ${dg.by.new.length}. Channel CTR ${dg.ctr ?? 'n/a'}%. Fixed videos under 14-day tracking: ${dg.tracking}.\n` +
    `Top videos:\n${topVids || '-'}\nWeak videos needing fix:\n${weakVids || 'NONE — channel is healthy'}\nRetention-only problems: ${dg.contentOnly.length}` +
    ((() => { const t = typeof uapCreatorWeakText === 'function' ? uapCreatorWeakText(curAuditCh.id, 5) : ''; return t ? `\nCreator's recurring weak points (found by Upload Autopilot in real videos):\n${t}` : ''; })());
  const res = await runMasterAI({
    taskType: 'reasoning',
    json: true,
    quiet: Boolean(opts.quiet),
    systemPrompt: 'You are a Chief YouTube Strategist for a Hindi history/research channel. Use ONLY the real numbers given; never invent metrics. If there are no weak videos, say plainly the channel is healthy and do not invent problems. Keep every item short (one line). Return STRICT JSON ONLY: {"currentStatus":{"summary":"1-2 crisp simple Hindi sentences","strengths":["..."],"weaknesses":["..."]},"immediateFixes":[{"title":"short English label","impact":"CTR/Impressions/Retention","action":"short simple Hindi action naming the video"}],"contentPlan":[{"format":"Long Video/Short","topic":"...","hook":"..."}]}',
    userPrompt: statsPrompt,
    demoFallbackFn: () => JSON.stringify(buildRuleBasedAudit(curAuditCh, brain, sum, dg))
  });
  if (/^(Demo|API Error)/.test(res.providerUsed || '')) { res.providerUsed = 'Rule-based (real data)'; res.text = JSON.stringify(buildRuleBasedAudit(curAuditCh, brain, sum, dg)); }
  state.fullAuditReport = `[Multi-Agent Audit via ${res.providerUsed}]\n\n${res.text}`;
  curAuditCh.auditReport = state.fullAuditReport; // the plan belongs to this channel only
  const todayD = new Date().toISOString().slice(0, 10);
  curAuditCh.auditHistory = (curAuditCh.auditHistory || []).filter(x => x.date !== todayD);
  curAuditCh.auditHistory.push({ date: todayD, avgHealth: brain.avgHealth, avgSeo: brain.avgSeo, views28d: sum?.views || 0, focus: brain.weakAreas[0] ? brain.weakAreas[0].slice(0, 28) : 'Growth Steady' });
  if (curAuditCh.auditHistory.length > 60) curAuditCh.auditHistory = curAuditCh.auditHistory.slice(-60);
  curAuditCh.lastAuditAt = Date.now();
  curAuditCh.lastAuditBy = opts.by || 'manual';
  saveState();
  addLog('Full Audit', `${opts.by === 'auto' ? 'Weekly auto audit' : 'Audit'} saved for ${curAuditCh.title}`, 'emerald');
  return res;
}
// Weekly audit in the 24x7 runner: skipped when an audit already ran in the last 6 days.
function registerWeeklyAuditJob() {
  if (!window.SSIRO_24x7 || window.__ssiroAuditJob) return;
  window.__ssiroAuditJob = true;
  SSIRO_24x7.register('weekly_audit', {
    label: { hi: 'Weekly Channel Audit', en: 'Weekly Channel Audit' },
    everyMin: 720, firstDelayMin: 20, ai: true,
    when: () => {
      const ch = (state.savedChannels || []).find(x => x.id === state.selectedChannel);
      if (!ch || !state.videos?.length) return 'No channel';
      const last = ch.lastAuditAt || 0;
      return Date.now() - last >= 6.5 * 86400000 ? true : 'Done this week';
    },
    run: async () => {
      const ch = (state.savedChannels || []).find(x => x.id === state.selectedChannel);
      await runChannelFullAudit(ch, { by: 'auto', quiet: true });
      try { if (state.activeTab === 'full_audit') renderAll(); } catch (e) {}
      return 'Weekly audit saved';
    }
  });
}

// Whole-channel health summary only. The per-video list lives in Channel Doctor (tap a status to open it there).
function renderAuditHealthSection(dg) {
  const SEG = [['growing', 'Growing', 'Growing', 'bg-emerald-500'], ['stable', 'Stable', 'Stable', 'bg-blue-400'], ['slowing', 'Slowing', 'Slowing', 'bg-amber-400'], ['dead', 'Dead', 'Dead', 'bg-red-500'], ['new', 'New', 'New', 'bg-stone-400']];
  const total = SEG.reduce((a, [k]) => a + dg.by[k].length, 0);
  const q = dg.queue.length;
  return `
    <div class="bento-card p-4 sm:p-5 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-bold text-ink">Video Health</h2>
        <span class="fa-pill ${dg.real ? 'fa-pill-ok' : 'fa-pill-warn'}">${dg.real ? '28d vs previous 28d' : 'Approx'}</span>
      </div>
      ${total ? `<div class="flex h-2 w-full rounded-full overflow-hidden bg-stone-100">${SEG.map(([k, , , bg]) => dg.by[k].length ? `<span class="${bg} h-full" style="width:${(dg.by[k].length / total * 100).toFixed(2)}%"></span>` : '').join('')}</div>` : ''}
      <div class="grid grid-cols-5 gap-1.5">
        ${SEG.map(([k, label, f, bg]) => `<button type="button" data-audit-doc="${f}" class="fa-tile fa-tile-btn"><div class="fa-tile-v">${dg.by[k].length}</div><div class="fa-tile-l"><span class="inline-block w-1.5 h-1.5 rounded-full ${bg} mr-1 align-middle"></span>${label}</div></button>`).join('')}
      </div>
      ${q ? `<button type="button" data-audit-doc="FixQueue" class="fa-cta"><span><b>${q}</b> video${q > 1 ? 's' : ''} need a fix${dg.tracking ? ` · ${dg.tracking} tracking` : ''}</span><span>Open Channel Doctor →</span></button>`
        : `<div class="fa-ok">✅ No video needs a fix${dg.tracking ? ` · ${dg.tracking} tracking` : ''}</div>`}
      ${helpToggle('fa_health', `<ul class="fa-bullets">
        <li><b>Growing</b>: पिछले 28 दिन में व्यू 25%+ बढ़े</li>
        <li><b>Stable</b>: व्यू ठीक चल रहे, कुछ न बदलें</li>
        <li><b>Slowing</b>: व्यू पहले से या चैनल के औसत से काफ़ी कम</li>
        <li><b>Dead</b>: 28 दिन में लगभग कोई व्यू नहीं</li>
        <li><b>New</b>: 7 दिन से नया, YouTube अभी टेस्ट कर रहा</li>
        <li>किसी पर टैप करें → Channel Doctor में वही वीडियो खुलेंगे</li>
      </ul>`, 'What do these mean?')}
    </div>`;
}

function renderFullAuditReportHtml(rawReport) {
  const txt = String(rawReport || '').trim();
  if (!txt) {
    return `<p class="text-xs text-muted">▶ Run Full Audit</p>`;
  }
  let providerLabel = '';
  let bodyTxt = txt;
  const provMatch = txt.match(/^\[(Multi-Agent Audit via [^\]]+)\]\s*/i);
  if (provMatch) {
    providerLabel = provMatch[1];
    bodyTxt = txt.slice(provMatch[0].length).trim();
  }
  let parsed = null;
  try {
    const candidate = extractJsonFromAI(bodyTxt);
    if (candidate && typeof candidate === 'object' && (candidate.currentStatus || candidate.immediateFixes || candidate.contentPlan)) {
      parsed = candidate;
    }
  } catch (e) { parsed = null; }

  if (!parsed) {
    return formatAiRichHtml(txt);
  }

  const cs = parsed.currentStatus || {};
  const strengths = Array.isArray(cs.strengths) ? cs.strengths.filter(Boolean) : [];
  const weaknesses = Array.isArray(cs.weaknesses) ? cs.weaknesses.filter(Boolean) : [];
  const fixes = Array.isArray(parsed.immediateFixes) ? parsed.immediateFixes.filter(Boolean) : [];
  const plans = Array.isArray(parsed.contentPlan) ? parsed.contentPlan.filter(Boolean) : [];

  return `
    <div class="space-y-3.5">
      ${providerLabel ? `<div class="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-warmborder text-crimson">${escapeHtml(providerLabel)}</div>` : ''}
      ${cs.summary ? `<div class="p-3 rounded-xl bg-white border border-warmborder text-xs text-ink leading-relaxed font-medium">${formatAiInlineRich(escapeHtml(String(cs.summary)))}</div>` : ''}

      ${(strengths.length || weaknesses.length) ? `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <div class="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
            <div class="text-[11px] font-extrabold text-emerald-900">🟢 Strengths</div>
            ${strengths.map(s => `<div class="flex items-start gap-1.5 text-[11px] text-emerald-950 leading-snug"><span class="font-bold shrink-0">✓</span><span>${formatAiInlineRich(escapeHtml(String(s)))}</span></div>`).join('')}
          </div>
          <div class="p-3 rounded-xl bg-red-50/70 border border-red-200 space-y-1.5">
            <div class="text-[11px] font-extrabold text-crimson">🔴 Weaknesses</div>
            ${weaknesses.map(w => `<div class="flex items-start gap-1.5 text-[11px] text-ink leading-snug"><span class="text-crimson font-bold shrink-0">•</span><span>${formatAiInlineRich(escapeHtml(String(w)))}</span></div>`).join('')}
          </div>
        </div>
      ` : ''}

      ${fixes.length ? `
        <div class="space-y-2">
          <div class="text-[11px] font-extrabold text-ink uppercase tracking-wider">⚡ Next 48h fixes</div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
            ${fixes.slice(0, 4).map((f, idx) => {
              const title = typeof f === 'string' ? f : (f.title || `Fix ${idx + 1}`);
              const action = typeof f === 'string' ? '' : (f.action || f.reason || '');
              const impact = typeof f === 'string' ? '' : (f.impact || '');
              return `
                <div class="p-3 rounded-xl bg-white border border-warmborder space-y-1">
                  <div class="flex items-center justify-between gap-1.5">
                    <span class="px-1.5 py-0.5 rounded bg-ink text-white text-[9px] font-bold">STEP ${idx + 1}</span>
                    ${impact ? `<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">${escapeHtml(String(impact))}</span>` : ''}
                  </div>
                  <div class="text-[11px] font-bold text-ink leading-snug">${formatAiInlineRich(escapeHtml(String(title)))}</div>
                  ${action ? `<div class="text-[10px] text-muted leading-snug">${formatAiInlineRich(escapeHtml(String(action)))}</div>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}

      ${plans.length ? `
        <div class="space-y-2">
          <div class="text-[11px] font-extrabold text-ink uppercase tracking-wider">🎬 14-day content plan</div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
            ${plans.slice(0, 6).map((p) => {
              const fmt = typeof p === 'string' ? 'Video' : (p.format || 'Video');
              const topic = typeof p === 'string' ? p : (p.topic || p.title || '');
              const hook = typeof p === 'string' ? '' : (p.hook || '');
              const reason = typeof p === 'string' ? '' : (p.reason || '');
              return `
                <div class="p-3 rounded-xl bg-white border border-warmborder space-y-1">
                  <span class="inline-block text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-[#F7F6F2] border border-warmborder text-crimson">${escapeHtml(String(fmt))}</span>
                  <div class="text-[11px] font-bold text-ink leading-snug">${formatAiInlineRich(escapeHtml(String(topic)))}</div>
                  ${hook ? `<div class="text-[10px] text-ink/80 leading-snug"><strong>Hook:</strong> ${formatAiInlineRich(escapeHtml(String(hook)))}</div>` : ''}
                  ${reason ? `<div class="text-[10px] text-muted leading-snug">${formatAiInlineRich(escapeHtml(String(reason)))}</div>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

// ============================================================================
// DAILY SHORTS & MULTI-PLATFORM SOCIAL REPURPOSER HELPERS
// ============================================================================
const BRAND_SVG = {
  youtube: '<svg class="w-4 h-4 text-crimson" viewBox="0 0 24 24" fill="currentColor"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg>',
  telegram: '<svg class="w-4 h-4 text-sky-600" viewBox="0 0 24 24" fill="currentColor"><path d="M9.8 15.2l-.4 5.2c.6 0 .8-.3 1.1-.6l2.6-2.5 5.4 4c1 .5 1.7.3 2-.9l3.5-16.4c.3-1.4-.5-2-1.5-1.6L1.9 10.3c-1.4.5-1.4 1.3-.2 1.7l5.3 1.6 12.2-7.7c.6-.4 1.1-.2.7.2z"/></svg>',
  whatsapp: '<svg class="w-4 h-4 text-emeraldpro" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.8 14.1c-.2.7-1.4 1.3-2 1.4-.5.1-1.2.1-1.9-.1-.5-.1-1-.3-1.7-.6-3-1.3-5-4.3-5.1-4.5-.2-.2-1.2-1.6-1.2-3.1s.8-2.2 1.1-2.5c.3-.3.6-.4.8-.4h.6c.2 0 .5-.1.7.5.2.6.8 2 .9 2.2.1.2.1.4 0 .6-.1.2-.2.3-.3.5l-.4.5c-.2.2-.3.4-.1.7.2.3.8 1.4 1.8 2.2 1.2 1.1 2.2 1.4 2.5 1.6.3.1.5.1.7-.1l.9-1.1c.2-.2.5-.2.7-.1l2.2 1c.3.2.5.2.6.4.1.2.1.9-.1 1.6z"/></svg>',
  x: '<svg class="w-3.5 h-3.5 text-ink" viewBox="0 0 24 24" fill="currentColor"><path d="M18.2 2.25h3.3l-7.2 8.2 8.5 11.3H16l-5.2-6.8-6 6.8H1.5l7.7-8.8L1 2.25h7l4.7 6.2 5.5-6.2zm-1.2 17.5h1.8L7 4.15H5l12 15.6z"/></svg>',
  threads: '<svg class="w-4 h-4 text-ink" viewBox="0 0 24 24" fill="currentColor"><path d="M15.8 11.3c-.2-.1-.3-.2-.5-.2-.3-2.5-1.7-3.9-4.2-3.9-1.6 0-2.9.7-3.6 1.8l1.6 1.1c.5-.8 1.2-1.1 2-1.1 1.3 0 2 .6 2.2 1.7-.7-.2-1.5-.3-2.4-.2-2.4.1-3.9 1.4-3.8 3.3.1 1.7 1.4 2.9 3.4 2.9 1.6 0 2.8-.6 3.5-1.7.5-.7.7-1.6.8-2.7.5.3.9.8 1 1.4.2 1-.3 2.5-1.7 3.3-1.1.7-2.6 1-4.3.8-2.9-.3-5.1-2.5-5.1-5.8 0-3.4 2.3-5.8 5.7-5.8 3.2 0 5 1.7 5.2 4.3h1.8C19 7.8 16.5 5.4 12.1 5.4 7.7 5.4 4.6 8.5 4.6 13c0 4.3 2.9 7.2 7 7.6 2.1.2 4-.2 5.4-1.1 2-1.2 2.8-3.4 2.5-5.1-.3-1.4-1.2-2.5-2.7-3.1zm-4.1 3.9c-.9 0-1.6-.4-1.7-1.1 0-.7.6-1.3 1.9-1.4.7 0 1.4.1 2 .3-.2 1.4-1 2.2-2.2 2.2z"/></svg>',
  facebook: '<svg class="w-4 h-4 text-blue-600" viewBox="0 0 24 24" fill="currentColor"><path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.4h-1.2c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12z"/></svg>',
  instagram: '<svg class="w-4 h-4 text-pink-600" viewBox="0 0 24 24" fill="currentColor"><path d="M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9a5.5 5.5 0 0 1-5.5 5.5h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2zm0 2A3.5 3.5 0 0 0 4 7.5v9A3.5 3.5 0 0 0 7.5 20h9a3.5 3.5 0 0 0 3.5-3.5v-9A3.5 3.5 0 0 0 16.5 4h-9zm9.8 1.5a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>',
  copy: '<svg class="w-3.5 h-3.5 text-ink" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  share: '<svg class="w-3.5 h-3.5 text-ink" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>',
  check: '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
  refresh: '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>'
};

function splitThreadToBoxes(rawThread) {
  if (Array.isArray(rawThread)) {
    const cleaned = rawThread.map(x => String(x || '').replace(/\*{2,}/g, '').trim()).filter(Boolean);
    if (cleaned.length) return cleaned.slice(0, 5);
  }
  const src = String(rawThread || '').replace(/\*{2,}/g, '').trim();
  if (!src) return [];
  const numbered = src.split(/(?=(?:^|\n)\s*(?:\d+\/|Tweet\s*\d+[:.)]))/i).map(s => s.trim()).filter(Boolean);
  if (numbered.length >= 2) return numbered.slice(0, 5);
  const paras = src.split(/\n{2,}/).map(s => s.trim()).filter(Boolean);
  return (paras.length ? paras : [src]).slice(0, 5);
}

function extractRealYtVideoId(v) {
  if (!v) return '';
  const cand = String(v.videoId || v.id || '').trim();
  if (!cand || /^(vid_|studio_|custom)/i.test(cand)) return '';
  if (/^[A-Za-z0-9_-]{11}$/.test(cand)) return cand;
  const m = cand.match(/(?:v=|\/shorts\/|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : cand;
}

function isRepurposeRealVideo(v) {
  return Boolean(extractRealYtVideoId(v));
}

function getRepurposeVideoUrl(v) {
  const realId = extractRealYtVideoId(v);
  if (!realId) {
    const chId = state?.selectedChannel && String(state.selectedChannel).startsWith('UC') ? state.selectedChannel : '';
    return chId ? `https://www.youtube.com/channel/${chId}` : 'https://www.youtube.com/';
  }
  return v?.type === 'Short'
    ? `https://www.youtube.com/shorts/${realId}`
    : `https://www.youtube.com/watch?v=${realId}`;
}

function getRepurposeShortUrl(v) {
  const realId = extractRealYtVideoId(v);
  if (!realId) return getRepurposeVideoUrl(v);
  return v?.type === 'Short'
    ? `https://www.youtube.com/shorts/${realId}`
    : `https://youtu.be/${realId}`;
}

function extractFirstPostUrl(text, fallbackUrl = '') {
  const m = String(text || '').match(/https?:\/\/[^\s<>"')\]।]+/i);
  return m ? m[0].replace(/[.,!?;:।)'"\]]+$/, '') : fallbackUrl;
}

function ensureClickablePostUrl(text, vidUrl, opts = {}) {
  const targetUrl = String(vidUrl || 'https://www.youtube.com/').trim();
  const ctaLine = opts.ctaLine || '👉 पूरा वीडियो देखें:';
  const maxLen = opts.maxLen || 0;
  let out = String(text || '').replace(/\*{2,}/g, '').trim();

  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gi, (_, lbl, u) => {
    const cleanU = u.replace(/[.,!?;:।)'"\]]+$/, '');
    const cleanLbl = String(lbl || '').trim();
    return cleanLbl && !/^https?:\/\//i.test(cleanLbl) ? `${cleanLbl}\n${cleanU}` : cleanU;
  });

  out = out.replace(/\[(?:VIDEO[_\s-]*URL|VIDEO[_\s-]*LINK|LINK|लिंक(?:\s*यहाँ)?)\]|{{\s*(?:url|video_url|vidUrl)\s*}}|<https?:\/\/[^>]+>/gi, (m) => {
    if (m.startsWith('<http')) return m.slice(1, -1).trim();
    return `\n${targetUrl}\n`;
  });

  out = out.replace(/(^|[\s(>:\-])((?:www\.)?(?:youtube\.com\/(?:watch\?v=[^\s<>"')\]।]+|shorts\/[^\s<>"')\]।]+|channel\/[^\s<>"')\]।]+)|youtu\.be\/[^\s<>"')\]।]+))/gi, (full, pre, bare) => {
    const cleanPre = pre && !/\s/.test(pre) ? `${pre} ` : (pre || '');
    return `${cleanPre}https://${bare}`;
  });
  out = out.replace(/https?:\/\/youtube\.com(?=\/(?:watch|shorts|channel))/gi, 'https://www.youtube.com');

  if (/watch\?v=|\/shorts\/|youtu\.be\/|\/channel\//i.test(targetUrl)) {
    out = out.replace(/https?:\/\/(?:www\.)?(?:youtube\.com\/?|youtu\.be\/?)(?=[\s.,!?;:।)|\]"']|$)/gi, targetUrl);
    out = out.replace(/https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=VIDEO_ID|youtu\.be\/VIDEO_ID)/gi, targetUrl);
  }

  out = out.replace(/([^\s(\n])(https?:\/\/)/gi, '$1\n$2');
  out = out.replace(/(https?:\/\/[^\s<>"')\]]+?)([.,!?;:।)'"\]]+)(?=\s|$)/gi, '$1 $2');
  out = out.replace(/(https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)[^\s<>"')\]।]+)\s*([।.,!?;:])(?=\s|$)/gi, '$1');
  out = out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

  const hasSpecificVideo = /watch\?v=|\/shorts\/|youtu\.be\/|\/channel\//i.test(targetUrl);
  const hasRealUrl = hasSpecificVideo
    ? /https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|channel\/)|youtu\.be\/)[^\s]+/i.test(out)
    : /https?:\/\/[^\s]+/i.test(out);

  if (opts.requireUrl !== false && !hasRealUrl) {
    out = out ? `${out}\n\n${ctaLine}\n${targetUrl}` : `${ctaLine}\n${targetUrl}`;
  }

  if (maxLen > 0 && out.length > maxLen) {
    const extracted = extractFirstPostUrl(out, targetUrl);
    const keepUrl = opts.requireUrl !== false ? `\n${extracted}` : '';
    const budget = Math.max(40, maxLen - keepUrl.length - 1);
    const bodyWithoutUrl = out.replace(extracted, '').replace(/\n{3,}/g, '\n\n').trim();
    out = `${bodyWithoutUrl.slice(0, budget).trim()}${keepUrl}`;
  }
  return out.trim();
}

function buildPlatformSafeShareText(text, vidUrl, maxEncodedLen = 1650) {
  const clean = ensureClickablePostUrl(text, vidUrl, { requireUrl: true });
  if (encodeURIComponent(clean).length <= maxEncodedLen) return clean;
  const target = extractFirstPostUrl(clean, vidUrl);
  const urlSuffix = `\n\n▶️\n${target}`;
  const body = clean.replace(target, '').replace(/\n{3,}/g, '\n\n').trim();
  let cut = body;
  while (cut.length > 40 && encodeURIComponent(`${cut}...${urlSuffix}`).length > maxEncodedLen) {
    cut = cut.slice(0, Math.floor(cut.length * 0.85)).trim();
  }
  return `${cut}...${urlSuffix}`;
}

// v238: Shorts & Social rebuilt. ONE short AI call writes the core post in his own voice
// (post + short version + poll + hashtags); every platform's version, with that platform's link rule,
// is put together here, so writing is fast and links are always right.
const SX_PLATFORMS = [
  { k: 'yt', name: 'YouTube', label: 'Community post', icon: 'youtube', color: '#FF0000' },
  { k: 'fb', name: 'Facebook', label: 'Post + first comment', icon: 'facebook', color: '#1877F2' },
  { k: 'ig', name: 'Instagram', label: 'Caption', icon: 'instagram', color: '#E1306C' },
  { k: 'wa', name: 'WhatsApp & Telegram', label: 'Broadcast', icon: 'whatsapp', color: '#22C55E' },
  { k: 'x', name: 'X', label: 'Post + reply', icon: 'x', color: '#18181B' },
  { k: 'th', name: 'Threads', label: 'Post', icon: 'threads', color: '#18181B' }
];
const SX_POST_KEYS = ['yt', 'fb', 'fbc', 'ig', 'wa', 'x', 'xr', 'th'];

function sxChannelName() {
  try {
    return (state.savedChannels || []).find(c => c.id === state.selectedChannel)?.title || state.oauth?.channelTitle || 'Sanaatan Samiksha';
  } catch (e) { return 'Sanaatan Samiksha'; }
}
function sxPick(arr, seed) { let h = 0; for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) | 0; return arr[Math.abs(h) % arr.length]; }
// Removes what makes a post look machine-written: markdown, long dashes, stray links and hashtags
function sxClean(t) {
  return String(t || '')
    .replace(/\r/g, '')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1')
    .replace(/\*{2,}|_{2,}|^#{1,6}\s+|^\s*[-=_]{3,}\s*$/gm, '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/(^|\s)#[^\s#.,!?।]+/g, '$1')
    .replace(/\s*[—–]+\s*/g, ', ')
    .replace(/,\s*([,।?!])/g, '$1')
    .replace(/^\s*,\s*/gm, '')
    .replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n').trim();
}
function sxCut(t, max) {
  t = String(t || '').trim();
  if (t.length <= max) return t;
  const s = t.slice(0, max);
  const i = Math.max(s.lastIndexOf('।'), s.lastIndexOf('?'), s.lastIndexOf('!'), s.lastIndexOf('\n'));
  return (i > max * 0.5 ? s.slice(0, i + 1) : `${s.slice(0, max - 1).trim()}…`).trim();
}
function sxPoll(core) {
  const q = sxCut(sxClean(core.poll_q || core.pollQ || (core.poll && core.poll.q) || ''), 140);
  const raw = core.poll_o || core.pollO || (core.poll && core.poll.o) || [];
  const o = (Array.isArray(raw) ? raw : String(raw).split(/\n|\|/))
    .map(x => sxClean(String(x).replace(/^\s*(?:\d+[.)]|[0-9]️⃣|[-•])\s*/, ''))).filter(Boolean)
    .map(x => sxCut(x, 65)).slice(0, 4);
  return q && o.length >= 2 ? { q, o } : null;
}
// Each platform gets its own version: link inline where it is clickable and safe,
// link in the first comment on Facebook, in the reply on X, and a bio line on Instagram
function sxBuildPosts(core, v) {
  const url = getRepurposeVideoUrl(v);
  const shortUrl = getRepurposeShortUrl(v);
  const seed = `${ssiroLocalYmd()}|${v?.id || ''}`;
  const post = sxClean(core.post);
  const short = sxClean(core.short) || sxCut(post, 240);
  const tags = (Array.isArray(core.tags) ? core.tags : String(core.tags || '').split(/[\s,]+/))
    .map(t => String(t).replace(/^#+/, '').replace(/[\s#.,]+/g, '')).filter(t => t.length > 1).slice(0, 5).map(t => `#${t}`);
  const watch = sxPick(['▶️ पूरा वीडियो यहाँ देखिए:', '👇 पूरा वीडियो यहाँ है:', '▶️ पूरी बात इस वीडियो में:'], seed);
  const fbLine = sxPick([
    '👇 वीडियो का लिंक पहले कमेंट में है, वहीं क्लिक करके पूरा देखिए।',
    '🔗 लिंक कमेंट बॉक्स में दिया है, उस पर क्लिक करके पूरा वीडियो देखिए।',
    '👇 पूरा वीडियो देखने के लिए कमेंट में दिए लिंक पर क्लिक करें।'
  ], seed);
  const ch = sxChannelName();
  return {
    yt: `${post}\n\n${watch}\n${url}`,
    fb: `${post}\n\n${fbLine}`,
    fbc: `▶️ पूरा वीडियो यहाँ देखें:\n${url}`,
    ig: `${post}\n\n🔗 पूरा वीडियो YouTube पर "${ch}" चैनल पर है, लिंक प्रोफ़ाइल में दिया है।${tags.length ? `\n\n${tags.join(' ')}` : ''}`,
    wa: `${post}\n\n${watch}\n${url}`,
    x: sxCut(short, 270),
    xr: `पूरा वीडियो यहाँ 👇\n${shortUrl}`,
    th: `${sxCut(short, 420)}\n\n${shortUrl}`
  };
}
function sxMakeResult(core, v, mode, tone, providerUsed) {
  const c = { post: sxClean(core.post), short: sxClean(core.short), tags: core.tags || [] };
  return {
    v: 2,
    dateKey: ssiroLocalYmd(),
    videoId: v?.id || 'default',
    mode, tone,
    core: c,
    poll: sxPoll(core),
    posts: sxBuildPosts(c, v),
    providerUsed: providerUsed || 'Daily Smart Template'
  };
}

function buildDailyRepurposeFallback(v, mode = 'video_promo', tone = 'heartfelt', focusNote = '') {
  const title = sxClean(v?.optimizedTitle || v?.title || 'आज का नया वीडियो');
  const topic = title.split(/[:|?।!]/)[0].trim().slice(0, 60) || title.slice(0, 60);
  const focus = sxClean(focusNote).slice(0, 140);
  const open = {
    heartfelt: `${topic}, इस पर बोलने से पहले मैंने खुद सारे सबूत एक-एक करके देखे।`,
    curious: `${topic}, इस पर सवाल बहुत हैं, पर सबूत कोई नहीं दिखाता।`,
    bold: `${topic} पर जो बातें फैलाई जा रही हैं, उनमें से आधी का कोई आधार ही नहीं है।`
  }[tone] || '';
  const lines = mode === 'daily_debate'
    ? [open, 'तो सीधा सवाल, आप किस पर भरोसा करेंगे? सुनी-सुनाई बात पर, या ज़मीन से निकले सबूत पर?', focus, 'इस वीडियो में मैंने दोनों पक्ष रखे हैं।', 'पूरा देखिए, फिर कमेंट में अपनी राय खुलकर लिखिए।']
    : mode === 'daily_fact'
    ? [open, focus || 'एक बात जो ज़्यादातर लोग नहीं जानते, वो इस वीडियो में साफ़ दिखेगी।', 'शिलालेख और पुरातत्व ख़ुद बोलते हैं, बस उन्हें पढ़ना आना चाहिए।', 'एक बार पूरा देखिए, और बताइए किस बात ने आपको चौंकाया।']
    : [open, focus, 'इस वीडियो में मैंने वही रखा है जो शिलालेख, खुदाई और मूल ग्रंथ बताते हैं।', 'आधा-अधूरा मत सुनिए, पूरा देखिए।', 'फिर कमेंट में बताइए, आप किस बात से सहमत नहीं हैं।'];
  const post = lines.filter(Boolean).join('\n');
  const core = {
    post,
    short: [open, focus || 'पूरे सबूतों के साथ बात रखी है, एक बार देखिए।'].filter(Boolean).join('\n'),
    poll_q: mode === 'daily_debate' ? `${topic}, आप किस पर ज़्यादा भरोसा करते हैं?` : `${topic}, आपकी क्या राय है?`,
    poll_o: mode === 'daily_debate'
      ? ['शिलालेख और पुरातत्व', 'प्राचीन ग्रंथ', 'दोनों को साथ पढ़ना होगा']
      : ['पहले से जानता था', 'पहली बार सुना', 'पूरा वीडियो देखकर बताऊँगा'],
    tags: ['सनातन', 'इतिहास', 'IndianHistory', 'Archaeology']
  };
  return sxMakeResult(core, v, mode, tone, 'Daily Smart Template');
}

// Today's result in the v2 shape; older saved results (v1 fields) are carried over, nothing is lost
function normalizeRepurposeResult(rep, v, mode = 'video_promo', tone = 'heartfelt', focusNote = '') {
  if (rep && typeof rep === 'object' && rep.v === 2 && rep.posts) {
    const fresh = rep.core && rep.core.post ? sxBuildPosts(rep.core, v) : null;
    const posts = { ...rep.posts };
    SX_POST_KEYS.forEach(k => { if (typeof posts[k] !== 'string') posts[k] = fresh ? fresh[k] : ''; });
    return { ...rep, posts, poll: rep.poll && rep.poll.q ? rep.poll : null };
  }
  if (rep && typeof rep === 'object' && (rep.communityPost || rep.igFbCaption || rep.broadcastPost)) {
    const tweets = splitThreadToBoxes(rep.xTweets || rep.xThread);
    const pollTxt = String(rep.communityPoll || '');
    const pollLines = pollTxt.split('\n').map(s => s.trim()).filter(Boolean).filter(s => !/https?:\/\//.test(s) && !/वीडियो देखें/.test(s));
    const optLines = pollLines.filter(s => /^(?:\d+[.)]|[0-9]️⃣)/.test(s));
    const qLine = pollLines.find(s => /\?/.test(s)) || pollLines[0] || '';
    return sxMakeResult({
      post: rep.communityPost || rep.igFbCaption || rep.broadcastPost,
      short: (tweets[0] || '').replace(/^\s*1\/\s*/, ''),
      poll_q: qLine, poll_o: optLines,
      tags: (String(rep.igFbCaption || '').match(/#[^\s#]+/g) || [])
    }, v, rep.mode || mode, rep.tone || tone, rep.providerUsed);
  }
  return buildDailyRepurposeFallback(v, mode, tone, focusNote);
}

// v239: a post is only accepted when it reads like him: Hindi, not the title copied, no AI phrases
const SX_AI_PHRASES = /आइए जानते|क्या आप जानते|इस वीडियो में हम|दोस्तों|रहस्य|अनकही|अनसुनी|धड़कन|यात्रा|सफ़र|गहराई से|रोचक|दिलचस्प|पिरोया|संवेदनशीलता|अद्भुत|अविश्वसनीय|विस्तार से|व्याख्या की|व्याख्या किया|प्रकाश डाला|महत्वपूर्ण विषय|in today'?s video|share your thoughts|what do you think/i;
function sxLatinHeavy(line) {
  const l = String(line || '').replace(/https?:\/\/\S+/g, '');
  const lat = (l.match(/[A-Za-z]/g) || []).length, dev = (l.match(/[\u0900-\u097F]/g) || []).length;
  return lat > 14 && lat > dev;
}
function sxPostIssues(core, title) {
  const post = String(core && core.post || '').trim();
  const out = [];
  if (post.length < 80) out.push('too short');
  const lines = post.split('\n').map(s => s.trim()).filter(Boolean);
  if (lines.some(sxLatinHeavy)) out.push('English lines');
  if (lines.length < 3) out.push('not split into short lines');
  const t = String(title || '').replace(/[^\u0900-\u097FA-Za-z0-9]/g, '').slice(0, 24);
  if (t.length > 10 && String(lines[0] || '').replace(/[^\u0900-\u097FA-Za-z0-9]/g, '').startsWith(t)) out.push('starts with the title');
  if (SX_AI_PHRASES.test(post)) out.push('AI phrases');
  return out;
}
// last resort when every AI wrote badly: keep his language, drop English lines
function sxRepairCore(core) {
  const keep = String(core.post || '').split('\n').filter(l => !sxLatinHeavy(l)).join('\n');
  return { ...core, post: keep.trim().length > 60 ? keep : core.post };
}

async function runDailyRepurposeGeneration(v, mode = 'video_promo', silentIfNoKey = false, opts = {}) {
  if (!v) return null;
  if (silentIfNoKey && getActiveProviders().length === 0) return null;
  const tone = opts.tone || state.repurposeTone || 'heartfelt';
  const focusNote = (opts.focusNote !== undefined ? opts.focusNote : state.repurposeFocus) || '';
  const ch = sxChannelName();
  const title = v.optimizedTitle || v.title || 'YouTube Video';
  const desc = String(v.optimizedDescription || v.description || '').replace(/https?:\/\/\S+/g, '').slice(0, 600);
  const tr = String(v.transcript || (window.__seoTr && window.__seoTr[v.id]) || '').replace(/\s+/g, ' ').slice(0, 2200);

  const modeRule = mode === 'daily_debate'
    ? 'Goal: start a debate. Put one sharp, fair question at the centre that makes people take a side in the comments.'
    : mode === 'daily_fact'
    ? 'Goal: one striking fact or proof from this video that people will repeat to others, then why it matters.'
    : 'Goal: make people click and watch the full video today. Show what they will find in it, without sounding like an ad.';
  const toneRule = tone === 'curious'
    ? 'Tone: curious. Open with a question or a puzzle that has an answer in the video.'
    : tone === 'bold'
    ? 'Tone: bold and direct. Call out a common wrong claim and say plainly what the evidence shows. Firm, never rude.'
    : 'Tone: warm and personal. Say why this topic matters to you and to the viewer, in simple words.';

  state.repurposeLoading = true;
  if (state.activeTab === 'repurpose') renderAll();

  const ask = async (extra = {}) => {
    try {
      return await runMasterAI({
    taskType: 'seo',
    json: true,
    manual: true,
    avoid: extra.avoid || [],
    fresh: !!opts.fresh || !!extra.fresh,
    maxTokens: 1000,
    temperature: 0.85,
    progressLabel: 'Writing posts',
    systemPrompt: `You ghost-write social posts for "${ch}", a Hindi YouTube channel run by an independent researcher of Indian history (archaeology, inscriptions, original texts). The posts must read as if he typed them himself on his phone.
His voice:
- First person (मैंने, मेरा, मुझे). Plain spoken Hindi in Devanagari, English words only where people really use them.
- Line 1 stops the scroll: a sharp claim, a surprising fact from THIS video, or a direct question. Never a greeting, never the video title copied.
- Short lines, one thought per line, mixing very short lines with normal ones.
- Name at least one concrete thing from the video: a site, inscription, text, king, date or number.
- Real feeling said simply (pride, surprise, a little anger at wrong claims). No poetry, no metaphors, no heavy words.
- End with a natural nudge to watch and to comment, like a person, not a marketer.
- At most 2 emojis in the whole post. No hashtags, no links, no long dashes, no markdown.
- Every line in Hindi. Never write an English sentence. Active voice (मैंने दिखाया), never passive report language (किया गया है).
Never use: आइए जानते हैं, क्या आप जानते हैं, इस वीडियो में हम, दोस्तों, विस्तार से, व्याख्या, प्रकाश डाला, महत्वपूर्ण विषय, रहस्य, अनकही, अनसुनी, धड़कन, यात्रा, सफ़र, गहराई से, रोचक, दिलचस्प, पिरोया, संवेदनशीलता, अद्भुत, अविश्वसनीय, "In today's video".
His style (example only, never copy its topic or words):
"""लोग कहते हैं रामायण बाद में लिखी गई और जातक पहले।
पर क्या किसी ने दोनों की तारीख़ एक साथ रखकर देखी?
मैंने देखी। और जो निकला, वो बहुत लोगों को चुभेगा।
भाषा, शिलालेख और कथा, तीनों को एक-एक करके रखा है।
आधा मत सुनिए, पूरा देखिए। फिर कमेंट में बताइए, ग़लत कहाँ हूँ।"""
${modeRule}
${toneRule}
Return JSON only:
{"post":"the main post, 60-110 words, 5-9 short lines","short":"2-3 lines, max 230 characters: the strongest hook plus why to watch","poll_q":"YouTube poll question, max 100 characters","poll_o":["2 to 4 short options, each max 60 characters"],"tags":["4-5 hashtag words without #, Hindi and English mixed"]}`,
    userPrompt: `Video title: ${title}${focusNote ? `\nAngle he wants: ${focusNote}` : ''}${desc ? `\nDescription: ${desc}` : ''}${tr ? `\nFrom the video (transcript): ${tr}` : ''}${extra.fix ? `\nYour last draft was rejected (${extra.fix}). Write it again in Hindi only, in his voice, short lines.` : ''}`,
    demoFallbackFn: () => ''
  });
    } catch (e) { console.warn('Shorts & Social AI failed', e); return { text: '', providerUsed: 'Daily Smart Template' }; }
  };
  const parseCore = (r) => {
    try {
      const parsed = extractJsonFromAI(r.text);
      if (parsed && typeof parsed === 'object' && String(parsed.post || '').trim().length > 30) return parsed;
    } catch (e) {}
    if (aiOk(r) && String(r.text || '').trim().length > 60 && !/^\s*[{[]/.test(r.text)) return { post: r.text, short: '' };
    return null;
  };
  // small local models (Ollama 7B) ignore the voice rules, so they write only when nothing else is set up
  const hasCloud = getActiveProviders().some(p => p.id !== 'ollama');
  let res = await ask({ avoid: hasCloud ? ['ollama'] : [] });
  let core = parseCore(res);
  const issues = core ? sxPostIssues(core, title) : ['no post'];
  if (issues.length && aiOk(res)) {
    const usedId = (getActiveProviders().find(p => String(res.providerUsed || '').startsWith(p.name)) || {}).id;
    const res2 = await ask({ fresh: true, fix: issues.join(', '), avoid: [...(hasCloud ? ['ollama'] : []), ...(usedId ? [usedId] : [])] });
    const core2 = parseCore(res2);
    if (core2 && (!core || sxPostIssues(core2, title).length < issues.length)) { core = core2; res = res2; }
  }
  if (core && sxPostIssues(core, title).includes('English lines')) core = sxRepairCore(core);

  state.repurposeLoading = false;
  state.repurposeResult = core
    ? sxMakeResult(core, v, mode, tone, aiOk(res) ? res.providerUsed : 'Daily Smart Template')
    : { ...buildDailyRepurposeFallback(v, mode, tone, focusNote), aiFailed: getActiveProviders().length > 0 };
  saveState();
  return state.repurposeResult;
}

// Text of a post with clickable links and line breaks kept
function sxRichHtml(text) {
  return escapeHtml(String(text || ''))
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/(^|\s)(#[^\s#<]+)/g, '$1<span class="sx-tag">$2</span>');
}

// ============================================================================
// RENDER NAVIGATION & SHELL
// ============================================================================
function renderXrayScanOverlayHtml(label = '🔬 AI VISION X-RAY SCANNING...') {
  return `
    <div class="ssiro-xray-grid absolute inset-0 z-20 pointer-events-none flex flex-col justify-between p-2.5">
      <div class="ssiro-xray-beam"></div>
      <div class="flex items-start justify-between">
        <span class="w-4 h-4 border-t-2 border-l-2 border-cyan-300 rounded-tl-sm"></span>
        <span class="text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-cyan-950/90 text-cyan-200 border border-cyan-400/50 tracking-wider uppercase animate-pulse">LIVE VISION</span>
        <span class="w-4 h-4 border-t-2 border-r-2 border-cyan-300 rounded-tr-sm"></span>
      </div>
      <div class="flex items-end justify-between gap-2">
        <span class="w-4 h-4 border-b-2 border-l-2 border-cyan-300 rounded-bl-sm"></span>
        <span class="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-black/85 text-cyan-300 border border-cyan-400/60 shadow-lg truncate">${escapeHtml(label)}</span>
        <span class="w-4 h-4 border-b-2 border-r-2 border-cyan-300 rounded-br-sm"></span>
      </div>
    </div>
  `;
}

function renderThumbnailArt(video, useNew = false, compact = false) {
  const label = useNew ? video.thumbTextNew : video.thumbTextOld;
  const badge = compact ? (video.duration || (useNew ? 'NEW' : 'VID')) : (useNew ? 'AI' : (video.duration || 'VID'));
  const safeThumb = sanitizeImageUrl(video.thumbUrl || (/^[\w-]{11}$/.test(String(video.id || '')) ? `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg` : ''));
  const typeColor = video.type === 'Short' ? 'bg-crimson text-white' : video.type === 'Live' ? 'bg-amberpro text-white' : 'bg-black/75 text-white';
  if (safeThumb) {
    return `
      <div class="group relative rounded-xl overflow-hidden bg-zinc-950 aspect-video w-full border border-warmborder flex items-center justify-center">
        <img src="${escapeHtml(safeThumb)}" alt="${escapeHtml(video.title || '')}" class="w-full h-full object-cover" loading="lazy" />
        <span class="absolute top-2 left-2 text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${typeColor} shadow-sm">${escapeHtml(video.type || 'Video')}</span>
        ${useNew ? `<span class="absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emeraldpro text-white shadow-sm">SEO Fixed ✓</span>` : ''}
        <span class="absolute bottom-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/85 text-white font-mono">${escapeHtml(video.duration || badge)}</span>
        <span class="opacity-0 group-hover:opacity-100 transition-opacity absolute inset-0 bg-black/35 flex items-center justify-center">
          <span class="text-[11px] font-bold px-3 py-1.5 rounded-full bg-white text-ink shadow-lg">🔍 Full status</span>
        </span>
      </div>
    `;
  }
  return `
    <div class="thumb-art-card group relative rounded-xl overflow-hidden bg-gradient-to-br ${video.thumbBg || 'from-zinc-900 via-stone-800 to-neutral-900'} aspect-video p-3 w-full flex flex-col justify-between text-white select-none border border-black/10">
      <div class="flex items-center justify-between gap-1">
        <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${typeColor} truncate">${escapeHtml(video.type || 'Video')}</span>
        <span class="text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${useNew ? 'bg-emeraldpro text-white' : 'bg-black/75 text-white'} font-mono">${escapeHtml(badge)}</span>
      </div>
      <div class="font-extrabold ${compact ? 'text-xs' : 'text-sm'} leading-tight drop-shadow-sm line-clamp-2 ${useNew ? 'text-amber-300' : 'text-white'}">${escapeHtml(label)}</div>
    </div>
  `;
}

function showOAuthSetupGuideModal() {
  openModal('Google Setup', `
    <ol class="list-decimal pl-4 space-y-1.5 text-xs">
      <li>console.cloud.google.com → New project</li>
      <li>Enable <b>YouTube Data API v3</b> + <b>YouTube Analytics API</b></li>
      <li>OAuth consent screen → External → <b>Publish</b></li>
      <li>Credentials → OAuth Client ID → Web application</li>
      <li>JavaScript origin: <code class="bg-stone-100 px-1.5 py-0.5 rounded">${escapeHtml(location.origin || 'https://kushwahaboys.github.io')}</code></li>
      <li>Paste Client ID here → Google Auth</li>
    </ol>
  `);
}

// A scheduled live / premiere that never actually happened (YouTube keeps it in uploads with 0 duration)
function isPhantomVideo(x) {
  if (!x) return true;
  const lbc = String(x.snippet?.liveBroadcastContent || '').toLowerCase();
  if (lbc === 'upcoming') return true;
  const ls = x.liveStreamingDetails;
  if (ls && !ls.actualStartTime && lbc !== 'live') return true;
  const iso = x.contentDetails?.duration ?? x.duration;
  const secs = parseIsoDuration(iso || '').seconds;
  const views = Number(x.statistics?.viewCount ?? x.views ?? 0);
  return Boolean(iso) && secs === 0 && views === 0 && lbc !== 'live';
}
function mapYtApiItemToVideo(item, chId, shortsSet, liveSet, retentionMap = {}, videosSet = new Set()) {
  const views = parseInt(item.statistics?.viewCount || '0', 10);
  const likes = parseInt(item.statistics?.likeCount || '0', 10);
  const commentCount = parseInt(item.statistics?.commentCount || '0', 10);
  const tags = item.snippet?.tags || [];
  const desc = item.snippet?.description || '';
  const dur = parseIsoDuration(item.contentDetails?.duration || '');
  const vidType = classifyYouTubeVideoType(item, shortsSet, liveSet, videosSet);
  let score = 50;
  try { score = auditSeoMetadata(item.snippet?.title || '', desc, tags, vidType === 'Short' ? 'short' : 'long').overall; } catch (e) {}
  return {
    id: item.id,
    channelId: chId,
    categoryId: item.snippet?.categoryId || '27',
    defaultLanguage: item.snippet?.defaultLanguage || '',
    defaultAudioLanguage: item.snippet?.defaultAudioLanguage || '',
    thumbUrl: item.snippet?.thumbnails?.maxres?.url || item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.high?.url || '',
    isLive: vidType === 'Live',
    liveConfirmed: vidType === 'Live',
    typeVerified: 4,
    title: item.snippet?.title || 'Untitled',
    optimizedTitle: item.snippet?.title || 'Untitled',
    description: desc,
    optimizedDescription: desc,
    tags,
    optimizedTags: [...tags],
    hashtags: [],
    optimizedHashtags: [],
    views,
    likes,
    commentCount,
    ctr: 0,
    ctrEstimated: true,
    predictedCtr: 8.2,
    avgRetention: retentionMap[item.id] ?? 0,
    retentionReal: retentionMap[item.id] !== undefined,
    publishedAt: item.snippet?.publishedAt || '',
    duration: dur.formatted,
    type: vidType,
    healthScore: score,
    status: score >= 70 ? 'healthy' : 'critical',
    issues: score >= 70 ? ['Healthy Metadata'] : ['Weak SEO'],
    retentionCurve: [],
    retentionLabels: [],
    retentionCurveReal: false,
    thumbBg: 'from-zinc-900 via-stone-800 to-neutral-900',
    thumbTextOld: (item.snippet?.title || '').slice(0, 28),
    thumbTextNew: 'Click AI Re-Optimize',
    applied: false,
    transcript: 'Paste video transcript here for AI timestamp clipping...',
    clips: []
  };
}

// v231: a re-sync from YouTube keeps his unpushed work on each video: SEO drafts (title, description, tags, hashtags),
// AI suggestions, clips and a real transcript. A draft that is now live on YouTube is not kept as a draft.
const VIDEO_PLACEHOLDER_TR = /^Paste (this )?video('s)? transcript/i;
function keepVideoWork(pv, v) {
  if (!pv || !v) return v;
  const same = (a, b) => JSON.stringify(a ?? '') === JSON.stringify(b ?? '');
  [['optimizedTitle', 'title'], ['optimizedDescription', 'description'], ['optimizedTags', 'tags'], ['optimizedHashtags', 'hashtags']].forEach(([d, live]) => {
    const draft = pv[d];
    const empty = draft == null || draft === '' || (Array.isArray(draft) && !draft.length);
    if (empty || same(draft, pv[live]) || same(draft, v[live])) return; // no draft, or the draft is what YouTube now shows
    v[d] = Array.isArray(draft) ? [...draft] : draft;
  });
  ['aiSuggestedTitle', 'aiSuggestedDescription', 'lastEditedAt', 'seoAudit', 'fixReason'].forEach(f => { if (pv[f] !== undefined && pv[f] !== '' && v[f] == null) v[f] = pv[f]; });
  if (Array.isArray(pv.clips) && pv.clips.length && !(v.clips || []).length) v.clips = pv.clips;
  const tr = String(pv.transcript || '');
  if (tr.length > 40 && !VIDEO_PLACEHOLDER_TR.test(tr) && (!v.transcript || VIDEO_PLACEHOLDER_TR.test(String(v.transcript)))) v.transcript = pv.transcript;
  return v;
}
async function fetchChannelPlaylistSets(chId, authHdr = {}, apiKey = '') {
  const chSuffix = chId && chId.startsWith('UC') ? chId.slice(2) : '';
  if (!chSuffix) return { shortsSet: new Set(), liveSet: new Set(), videosSet: new Set() };
  const [videosSet, shortsSet, liveSet] = await Promise.all([
    fetchPlaylistIdSet(`UULF${chSuffix}`, authHdr, apiKey),
    fetchPlaylistIdSet(`UUSH${chSuffix}`, authHdr, apiKey),
    fetchPlaylistIdSet(`UULV${chSuffix}`, authHdr, apiKey)
  ]);
  return { shortsSet, liveSet, videosSet };
}

async function syncChannelByHandle(handleRaw, apiKey, { keepCurrentTab = false } = {}) {
  if (!handleRaw || !apiKey) { showToast('Enter both @ChannelHandle and YouTube API Key!', 'error'); return false; }
  state.oauth.quickHandle = handleRaw;
  state.oauth.ytApiKey = apiKey;
  saveState();
  try {
    const cleanH = handleRaw.replace(/^https?:\/\/(www\.)?youtube\.com\//, '').split('/')[0];
    const param = cleanH.startsWith('UC') ? `id=${encodeURIComponent(cleanH)}` : `forHandle=${encodeURIComponent(cleanH.startsWith('@') ? cleanH : '@' + cleanH)}`;
    const chRes = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=snippet,contentDetails,statistics&${param}&key=${encodeURIComponent(apiKey)}`);
    if (!chRes.ok) throw new Error(`Channels API ${chRes.status}`);
    const chData = await chRes.json();
    const chItem = chData.items?.[0];
    if (!chItem) throw new Error('Channel not found — check @Handle');
    const uploadsId = chItem.contentDetails.relatedPlaylists.uploads;
    const setsP = fetchChannelPlaylistSets(chItem.id, {}, apiKey); setsP.catch(() => {}); // runs while the uploads list pages in
    let allIds = [], pageTok = '';
    for (let pg = 0; pg < 100; pg++) { // v251: the whole channel (up to 5,000 uploads), not only the newest 1,000
      const plRes = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${uploadsId}${pageTok ? `&pageToken=${pageTok}` : ''}&key=${encodeURIComponent(apiKey)}`);
      if (!plRes.ok) throw new Error(`Playlist API ${plRes.status}`);
      const plData = await plRes.json();
      allIds.push(...(plData.items || []).map(x => x.snippet?.resourceId?.videoId).filter(Boolean));
      if (!plData.nextPageToken) break;
      pageTok = plData.nextPageToken;
    }
    const chunksA = []; for (let i = 0; i < allIds.length; i += 50) chunksA.push(allIds.slice(i, i + 50));
    const partsA = await Promise.all(chunksA.map(async (ch) => { const vRes = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails,liveStreamingDetails&id=${ch.join(',')}&key=${encodeURIComponent(apiKey)}`); return vRes.ok ? ((await vRes.json()).items || []) : []; }));
    const allItems = partsA.flat();
    const { shortsSet, liveSet, videosSet } = await setsP;
    const vids = hydrateVideosWithFixHistory(allItems.filter(it => !isPhantomVideo(it)).map(item => mapYtApiItemToVideo(item, chItem.id, shortsSet, liveSet, {}, videosSet)));
    const ex = state.savedChannels.findIndex(x => x.id === chItem.id);
    if (ex < 0 && state.savedChannels.length >= MAX_CONNECTED_CHANNELS) {
      showToast(`Max ${MAX_CONNECTED_CHANNELS} channels — remove one first`, 'error');
      return false;
    }
    // an SEO draft he has not pushed yet stays with the video
    const prevVids = {}; [...(ex >= 0 ? (state.savedChannels[ex].videos || []) : []), ...(state.selectedChannel === chItem.id ? (state.videos || []) : [])].forEach(pv => { if (pv && pv.id) prevVids[pv.id] = pv; });
    vids.forEach(v => { const pv = prevVids[v.id]; if (pv) keepVideoWork(pv, v); });
    state.videos = vids;
    const prev = ex >= 0 ? state.savedChannels[ex] : null;
    const entry = {
      id: chItem.id,
      title: chItem.snippet.title,
      email: prev?.email || '',
      avatar: chItem.snippet?.thumbnails?.default?.url || '',
      subs: chItem.statistics?.subscriberCount ? Number(chItem.statistics.subscriberCount).toLocaleString() : '',
      typeVerified: 4,
      handle: chItem.snippet?.customUrl || prev?.handle || '',
      about: String(chItem.snippet?.description || prev?.about || '').slice(0, 3000),
      realAnalytics: prev?.realAnalytics || null,
      channelBrain: prev?.channelBrain || null,
      auditHistory: prev?.auditHistory || [],
      videos: vids,
      // keep this channel's own login; never borrow the active channel's token for another channel
      accessToken: prev?.accessToken || '',
      tokenExpiresAt: prev?.tokenExpiresAt || 0,
      refreshToken: prev?.refreshToken || ''
    };
    entry.channelBrain = analyzeChannelDnaAndSkill(entry, vids);
    if (ex >= 0) state.savedChannels[ex] = entry; else state.savedChannels.push(entry);
    state.selectedChannel = chItem.id;
    state.selectedVideoId = vids[0]?.id || null;
    state.oauth.channelTitle = chItem.snippet.title;
    saveState();
    addLog('Easy Sync', `Synced ${vids.length} videos from ${chItem.snippet.title}`, 'emerald');
    showToast(`${vids.length} videos synced`);
    closeModal();
    if (!keepCurrentTab) state.activeTab = 'dashboard';
    renderAll();
    return true;
  } catch (err) {
    showToast(`Easy Sync failed: ${err.message}`, 'error');
    return false;
  }
}

async function syncChannelWithToken(rawToken, { keepCurrentTab = false } = {}) {
  const token = (rawToken || state.oauth.accessToken || '').trim();
  if (!token) { showToast('Paste your Google OAuth Access Token first', 'error'); return false; }
  const selAtStart = state.selectedChannel;
  const loginRt = window.__ssiroLoginRt; // set only right after a Google login (undefined otherwise)
  state.oauth.accessToken = token;
  state.oauth.connected = true;
  try {
    let userEmail = '';
    try {
      const uRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { 'Authorization': `Bearer ${token}` } });
      if (uRes.ok) { const uData = await uRes.json(); userEmail = uData.email || ''; }
    } catch (e) { /* optional */ }
    const chRes = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet,contentDetails,statistics&mine=true', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (chRes.status === 401) { state.oauth.connected = false; state.oauth.accessToken = ''; saveState(); throw new Error('OAuth expired (401)'); }
    if (!chRes.ok) throw new Error(`Channels API ${chRes.status}`);
    const chData = await chRes.json();
    const chItem = chData.items?.[0];
    if (!chItem) throw new Error('No YouTube channel found on this account');
    const uploadsId = chItem.contentDetails.relatedPlaylists.uploads;
    const authHdr = { 'Authorization': `Bearer ${token}` };
    const setsP = fetchChannelPlaylistSets(chItem.id, authHdr); setsP.catch(() => {});
    let allIds = [], pageTok = '';
    for (let pg = 0; pg < 100; pg++) { // v251: the whole channel (up to 5,000 uploads), not only the newest 1,000
      const plRes = await ytFetchRetry(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${uploadsId}${pageTok ? `&pageToken=${pageTok}` : ''}`, {
        headers: authHdr
      });
      if (!plRes.ok) throw new Error(`Playlist API ${plRes.status}`);
      const plData = await plRes.json();
      allIds.push(...(plData.items || []).map(x => x.snippet?.resourceId?.videoId).filter(Boolean));
      if (!plData.nextPageToken) break;
      pageTok = plData.nextPageToken;
    }
    if (!allIds.length) throw new Error('No uploaded videos found');
    const chunksB = []; for (let i = 0; i < allIds.length; i += 50) chunksB.push(allIds.slice(i, i + 50));
    let missedChunks = 0;
    const itemsP = ytPool(chunksB, 4, async (chunk) => { try { const vRes = await ytFetchRetry(`https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails,liveStreamingDetails&id=${chunk.join(',')}`, { headers: authHdr }); if (vRes.ok) return ((await vRes.json()).items || []); } catch (e) {} missedChunks++; return []; });
    let retentionMap = {};
    const retP = (async () => {
    try {
      const endD = new Date().toISOString().slice(0, 10);
      const startD = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10);
      await ytPool(chunksB, 3, async (chunk) => {
        const aUrl = `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${startD}&endDate=${endD}&metrics=averageViewPercentage&dimensions=video&filters=video==${chunk.join(',')}`;
        const aRes = await ytFetchRetry(aUrl, { headers: authHdr }).catch(() => null);
        if (!aRes) return;
        if (aRes.ok) {
          const aData = await aRes.json();
          (aData.rows || []).forEach(r => {
            if (r[1] !== undefined && r[1] !== null) retentionMap[r[0]] = Number(Number(r[1]).toFixed(1));
          });
        }
      });
    } catch (e) { /* Analytics optional fallback */ }
    })();
    const allItems = (await itemsP).flat(); await retP;
    const { shortsSet, liveSet, videosSet } = await setsP;
    // Never shrink the list on a partial sync: a video whose batch failed keeps its last saved copy,
    // and a video missing from this round's retention report keeps its last known retention and curve.
    const prevCh = state.savedChannels.find(x => x.id === chItem.id);
    const prevById = {};
    [...(prevCh?.videos || []), ...(state.selectedChannel === chItem.id ? (state.videos || []) : [])].forEach(v => { if (v && v.id) prevById[v.id] = v; });
    const freshById = {};
    allItems.filter(it => !isPhantomVideo(it)).forEach(item => {
      const v = mapYtApiItemToVideo(item, chItem.id, shortsSet, liveSet, retentionMap, videosSet), pv = prevById[v.id];
      if (pv && !v.retentionReal && pv.retentionReal) { v.avgRetention = pv.avgRetention; v.retentionReal = true; }
      if (pv && pv.retentionCurveReal && !v.retentionCurveReal) { v.retentionCurve = pv.retentionCurve; v.retentionLabels = pv.retentionLabels; v.retentionCurveReal = true; v._retentionChecked = pv._retentionChecked; }
      // an SEO draft he has not pushed yet stays with the video
      if (pv) keepVideoWork(pv, v);
      freshById[v.id] = v;
    });
    const merged = allIds.map(id => freshById[id] || (missedChunks ? prevById[id] : null)).filter(Boolean);
    // refuse a new channel over the limit before its videos replace the current list
    if (state.savedChannels.findIndex(x => x.id === chItem.id) < 0 && state.savedChannels.length >= MAX_CONNECTED_CHANNELS) {
      showToast(`Max ${MAX_CONNECTED_CHANNELS} channels — remove one first`, 'error');
      return false;
    }
    state.videos = hydrateVideosWithFixHistory(merged);
    if (missedChunks) addLog('YouTube OAuth', `${missedChunks} batch(es) busy — kept last saved data for those videos; next auto sync fills them`, 'amber');
    // Fetch real per-second audienceWatchRatio curves for the latest 3 videos via YouTube Analytics API
    await Promise.all(state.videos.slice(0, 3).map(async (vid) => {
      const rc = await fetchRealVideoRetentionCurve(vid.id, token, vid.publishedAt);
      vid._retentionChecked = true;
      if (rc && rc.retentionCurveReal && rc.retentionCurve.length) {
        vid.retentionCurve = rc.retentionCurve;
        vid.retentionLabels = rc.retentionLabels;
        vid.retentionCurveReal = true;
      }
    }));
    const chId = chItem.id;
    const chTitle = chItem.snippet?.title || 'My Channel';
    const existingIdx = state.savedChannels.findIndex(x => x.id === chId);
    if (existingIdx < 0 && state.savedChannels.length >= MAX_CONNECTED_CHANNELS) {
      showToast(`Max ${MAX_CONNECTED_CHANNELS} channels — remove one first`, 'error');
      return false;
    }
    const chAvatar = chItem.snippet?.thumbnails?.default?.url || '';
    const chSubs = chItem.statistics?.subscriberCount ? Number(chItem.statistics.subscriberCount).toLocaleString() : '';
    const prevOauthCh = existingIdx >= 0 ? state.savedChannels[existingIdx] : null;
    const realAnalytics = await fetchRealChannelAnalytics(token, 28);
    const chEntry = {
      id: chId,
      title: chTitle,
      email: userEmail,
      avatar: chAvatar,
      subs: chSubs,
      typeVerified: 4,
      handle: chItem.snippet?.customUrl || prevOauthCh?.handle || '',
      about: String(chItem.snippet?.description || prevOauthCh?.about || '').slice(0, 3000), // channel's own About text: source of its real links
      realAnalytics: realAnalytics || prevOauthCh?.realAnalytics || null,
      channelBrain: prevOauthCh?.channelBrain || null,
      auditHistory: prevOauthCh?.auditHistory || [],
      videos: state.videos,
      accessToken: token,
      tokenExpiresAt: state.oauth.tokenExpiresAt || (Date.now() + 3500 * 1000),
      // Each channel keeps its own refresh token, so two channels on one Google ID never overwrite each other.
      refreshToken: (loginRt || '') || prevOauthCh?.refreshToken || (loginRt === undefined && selAtStart === chId ? state.oauth.refreshToken : '') || ''
    };
    window.__ssiroLoginRt = undefined;
    state.oauth.refreshToken = chEntry.refreshToken;
    chEntry.channelBrain = analyzeChannelDnaAndSkill(chEntry, state.videos);
    if (existingIdx >= 0) state.savedChannels[existingIdx] = chEntry;
    else state.savedChannels.push(chEntry);
    state.selectedChannel = chId;
    state.selectedVideoId = state.videos[0].id;
    state.oauth.channelTitle = chTitle;
    saveState();
    addLog('YouTube OAuth', `Synced ${state.videos.length} real videos from ${state.oauth.channelTitle}`, 'emerald');
    setTimeout(() => runBackgroundTracking({ force: true }), 1500);
    showToast(`${state.videos.length} videos synced`);
    closeModal();
    if (!keepCurrentTab) state.activeTab = 'dashboard';
    renderAll();
    return true;
  } catch (err) {
    // a real 401 is handled where it happens; a network blip, quota or 5xx must not log the user out
    showToast(`Sync failed: ${err.message}`, 'error');
    return false;
  }
}

// ============ STAY LOGGED IN & UNIFIED GOOGLE ECOSYSTEM SYNC ============
const GOOGLE_UNIFIED_SCOPES = [
  'https://www.googleapis.com/auth/youtube.force-ssl',
  'https://www.googleapis.com/auth/yt-analytics.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/webmasters.readonly',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile'
].join(' ');
// Interactive sign-ins also ask for the revenue report permission (Revenue & Growth tab).
// Silent refreshes (prompt: 'none') keep the base list, so an account that hasn't granted it yet never fails silently.
const GOOGLE_CONSENT_SCOPES = GOOGLE_UNIFIED_SCOPES + ' https://www.googleapis.com/auth/yt-analytics-monetary.readonly';
const YT_OAUTH_SCOPES = GOOGLE_CONSENT_SCOPES;

async function fetchGoogleUserProfile(token) {
  try {
    const r = await __origFetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!r.ok) return null;
    const u = await r.json();
    if (u.email) state.oauth.userEmail = u.email;
    if (u.name) state.oauth.userName = u.name;
    if (u.picture) state.oauth.userAvatar = u.picture;
    // The sync account is fixed: set it on first login, refresh it only for the same Google account (never switch it on a channel change).
    const prevSyncEm = (typeof syncAuth === 'function' && syncAuth().rt) ? String(syncEmail() || '').toLowerCase() : '';
    if (state.oauth.refreshToken && u.email && typeof SYNC_AUTH_KEY === 'string' && (!prevSyncEm || prevSyncEm === u.email.toLowerCase())) {
      try {
        localStorage.setItem(SYNC_AUTH_KEY, JSON.stringify({
          em: venc(u.email, 'sync_em'),
          rt: venc(state.oauth.refreshToken, 'sync_rt')
        }));
      } catch (e) {}
    }
    return u;
  } catch (e) { return null; }
}

// ---- Drive "boot" file (appDataFolder/ssiro_boot.json): after Google sign-in a fresh or logged-out device gets back
// its Client Secret (stay signed in) and Drive-sync login from the user's own Drive. Encrypted with Client ID + Google user id.
const SSIRO_BOOT_FILE = 'ssiro_boot.json';
async function ssiroDriveBoot(token, user) {
  try {
    const cid = String(state.oauth.clientId || DEFAULT_OAUTH_CLIENT_ID || (window.ssiroPubCid ? window.ssiroPubCid() : '')).trim();
    const sub = String(user?.sub || user?.email || '').trim();
    if (!token || !cid || !sub || typeof aesEncryptPayload !== 'function') return;
    const key = `ssiro-boot|${cid}|${sub}`;
    const H = { Authorization: 'Bearer ' + token };
    const q = encodeURIComponent(`name='${SSIRO_BOOT_FILE}'`);
    const lj = await (await __origFetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id)&pageSize=1`, { headers: H })).json().catch(() => ({}));
    const id = lj?.files?.[0]?.id || '';
    const sa = (typeof syncAuth === 'function') ? syncAuth() : {};
    const syncRt = sa.rt ? vdec(sa.rt, 'sync_rt') : '';
    if (id && (!state.oauth.clientSecret || !syncRt)) { // restore what this device is missing
      const j = await (await __origFetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, { headers: H })).json().catch(() => null);
      if (j?.enc) {
        const d = JSON.parse(await aesDecryptPayload(j.enc, key));
        if (d.sec && !state.oauth.clientSecret) state.oauth.clientSecret = d.sec;
        if (d.rt && !syncRt && typeof SYNC_AUTH_KEY === 'string') {
          localStorage.setItem(SYNC_AUTH_KEY, JSON.stringify({ ...(user?.email ? { em: venc(user.email, 'sync_em') } : {}), rt: venc(d.rt, 'sync_rt') }));
          try { SYNC_TOK.at = ''; } catch (e) {}
        }
        saveState();
        addLog('Google Drive', 'Login settings restored from your Drive.', 'emerald');
        return;
      }
    }
    if (!state.oauth.clientSecret) return; // nothing worth keeping yet
    const enc = await aesEncryptPayload(JSON.stringify({ sec: state.oauth.clientSecret, ...(syncRt ? { rt: syncRt } : {}) }), key);
    const b = 'ssiroB' + Date.now();
    const body = `--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(id ? {} : { name: SSIRO_BOOT_FILE, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify({ enc })}\r\n--${b}--`;
    await __origFetch(`https://www.googleapis.com/upload/drive/v3/files${id ? '/' + id : ''}?uploadType=multipart`, { method: id ? 'PATCH' : 'POST', headers: { ...H, 'Content-Type': `multipart/related; boundary=${b}` }, body });
  } catch (e) { /* best effort: sign-in still works without it */ }
}

async function syncGoogleDriveData(token) {
  if (!state.googleServices) state.googleServices = {};
  try {
    if (typeof SYNC_TOK === 'object' && !(typeof syncAuth === 'function' && syncAuth().rt)) {
      SYNC_TOK.at = token;
      SYNC_TOK.exp = state.oauth.tokenExpiresAt || (Date.now() + 3500 * 1000);
      SYNC_TOK.ch = state.selectedChannel || ''; // v239: used for sync only when this channel is the sync home
    }
    if (typeof cloudSyncPull === 'function') {
      await cloudSyncPull({ silent: true }).catch(() => {});
    }
    const r = await __origFetch('https://www.googleapis.com/drive/v3/files?pageSize=12&orderBy=modifiedTime%20desc&fields=files(id,name,mimeType,modifiedTime,webViewLink)', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (r.ok) {
      const j = await r.json();
      state.googleServices.driveFiles = (j.files || []).slice(0, 12);
      state.googleServices.driveStatus = 'active';
      addLog('Google Drive', `Drive active — ${state.googleServices.driveFiles.length} recent files indexed + AppData Sync live.`, 'emerald');
    } else {
      const txt = await r.text().catch(() => '');
      state.googleServices.driveStatus = /accessNotConfigured|disabled/i.test(txt) ? 'needs_api' : 'limited';
    }
  } catch (e) {
    state.googleServices.driveStatus = 'error';
  }
}

async function syncSearchConsoleData(token) {
  if (!state.googleServices) state.googleServices = {};
  try {
    const sRes = await __origFetch('https://www.googleapis.com/webmasters/v3/sites', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!sRes.ok) {
      const txt = await sRes.text().catch(() => '');
      state.googleServices.searchConsoleStatus = /accessNotConfigured|disabled/i.test(txt) ? 'needs_api' : 'limited';
      return;
    }
    const sJson = await sRes.json();
    const sites = (sJson.siteEntry || []).map(s => ({ siteUrl: s.siteUrl, permissionLevel: s.permissionLevel }));
    state.googleServices.searchConsoleSites = sites;
    if (!sites.length) {
      state.googleServices.searchConsoleStatus = 'no_sites';
      state.googleServices.searchQueries = [];
      return;
    }
    const primary = sites[0].siteUrl;
    const endDate = new Date().toISOString().slice(0, 10);
    const startDate = new Date(Date.now() - 28 * 86400000).toISOString().slice(0, 10);
    const qRes = await __origFetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(primary)}/searchAnalytics/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ startDate, endDate, dimensions: ['query'], rowLimit: 20 })
    });
    if (qRes.ok) {
      const qJson = await qRes.json();
      state.googleServices.searchQueries = (qJson.rows || []).map(row => ({
        query: row.keys?.[0] || '',
        clicks: row.clicks || 0,
        impressions: row.impressions || 0,
        ctr: Number(((row.ctr || 0) * 100).toFixed(1)),
        position: Number((row.position || 0).toFixed(1))
      }));
    }
    state.googleServices.searchConsoleStatus = 'active';
    addLog('Search Console', `Connected ${sites.length} site(s), pulled ${(state.googleServices.searchQueries || []).length} top search queries.`, 'emerald');
  } catch (e) {
    state.googleServices.searchConsoleStatus = 'error';
  }
}

let __unifiedSyncRunning = false;
async function runUnifiedPostLoginSync(token, { keepCurrentTab = false, silent = false, channelOnly = false } = {}) {
  const tok = (token || state.oauth.accessToken || '').trim();
  if (!tok || __unifiedSyncRunning) return false;
  __unifiedSyncRunning = true;
  if (!state.googleServices) state.googleServices = {};
  if (channelOnly) { // an extra channel (brand / managed): only its YouTube data, never Drive sync or the app's sign-in account
    try {
      if (!silent) showToast('🔄 Adding channel…');
      const ok = await syncChannelWithToken(tok, { keepCurrentTab });
      if (ok && !silent) showToast('✅ Channel added — switch channels from the top bar');
      try { closeModal(); renderAll(); } catch (e) {}
      return ok;
    } finally { __unifiedSyncRunning = false; }
  }
  try {
    if (!silent) showToast('🔄 Syncing YouTube, Analytics, Drive & Search Console…');
    const prevEm = state.oauth.userEmail; state.oauth.userEmail = ''; // a failed profile read must not pass the gate with the old email
    const gUser = await fetchGoogleUserProfile(tok);
    if (!gUser && !document.documentElement.classList.contains('ssiro-auth-locked')) state.oauth.userEmail = prevEm;
    if (window.SSIRO_AUTH?.googleAllowed && !window.SSIRO_AUTH.googleAllowed()) { try { saveState(); } catch (e) {} return false; } // allowlist BEFORE any data sync
    await ssiroDriveBoot(tok, gUser);
    const results = await Promise.allSettled([
      syncChannelWithToken(tok, { keepCurrentTab }),
      syncGoogleDriveData(tok),
      syncSearchConsoleData(tok)
    ]);
    const ytOk = results[0]?.status === 'fulfilled' && results[0]?.value !== false;
    state.googleServices.youtubeStatus = ytOk ? 'active' : 'limited';
    state.googleServices.analyticsStatus = ytOk ? 'active' : 'limited';
    state.googleServices.lastSyncAt = ytOk ? Date.now() : Date.now() - 2.5 * 3600000; // a failed YouTube sync is tried again in ~30 min
    try { localStorage.setItem('ssiro_full_sync_at', String(state.googleServices.lastSyncAt)); } catch (e) {} // v231: kept, so opening the app does not start a full channel sync every time
    saveState();
    try { window.SSIRO_AUTH?.onAuthenticated?.('google'); } catch (e) {}
    try { closeModal(); renderAll(); } catch (e) {}
    if (!silent) {
      showToast(ytOk
        ? '✅ All Google data synced (YouTube, Analytics, Drive & Console)!'
        : '✅ Google signed in & Drive/Console synced');
    }
    return true;
  } finally {
    __unifiedSyncRunning = false;
  }
}
function applyFreshAccessToken(accessToken, expiresIn) {
  const expMs = Date.now() + (Math.max(300, Number(expiresIn) || 3500) * 1000);
  state.oauth.accessToken = accessToken;
  state.oauth.tokenExpiresAt = expMs;
  state.oauth.loggedIn = true;
  state.oauth.connected = true;
  const ch = state.savedChannels.find(x => x.id === state.selectedChannel);
  if (ch) { ch.accessToken = accessToken; ch.tokenExpiresAt = expMs; }
  saveState();
}
let __rtPromise = null;
function refreshAccessTokenNow() {
  const o = state.oauth;
  if (!o.refreshToken || !o.clientId || !o.clientSecret) return Promise.resolve(false);
  // v231: the refresh belongs to the channel that asked for it; switching channels meanwhile never hands channel A's token to channel B
  const forCh = state.selectedChannel, forRt = o.refreshToken;
  if (__rtPromise && __rtPromise.forRt === forRt) return __rtPromise;
  const p = (async () => {
    try {
      const r = await __origFetch('https://oauth2.googleapis.com/token', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: o.clientId, client_secret: o.clientSecret, refresh_token: forRt, grant_type: 'refresh_token' })
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.access_token) {
        if (state.selectedChannel !== forCh || state.oauth.refreshToken !== forRt) {
          const rc0 = (state.savedChannels || []).find(x => x.id === forCh);
          if (rc0) { rc0.accessToken = j.access_token; rc0.tokenExpiresAt = Date.now() + Math.max(300, Number(j.expires_in) || 3500) * 1000; if (j.refresh_token) rc0.refreshToken = j.refresh_token; saveState(); }
          return false; // the open channel changed: the caller refreshes for the new one
        }
        const wasOff = !state.oauth.connected;
        applyFreshAccessToken(j.access_token, j.expires_in);
        if (j.refresh_token) {
          state.oauth.refreshToken = j.refresh_token;
          const rc = state.savedChannels.find(x => x.id === forCh); if (rc) rc.refreshToken = j.refresh_token;
          saveState();
        }
        if (wasOff) { try { renderHeaderAndPoolStatus(); } catch (e) {} }
        return true;
      }
      if (j.error === 'invalid_grant') { // revoked or expired by Google — ask once to log in again
        const bad = forRt;
        (state.savedChannels || []).forEach(c => { if (c.refreshToken === bad) c.refreshToken = ''; });
        if (state.oauth.refreshToken === bad) { state.oauth.refreshToken = ''; state.oauth.connected = false; }
        saveState();
        showToast('Sign in to Google again', 'info');
        try { renderAll(); } catch (e) {}
      }
      return false;
    } catch (e) { return false; } // offline: keep everything, retry later
    finally { setTimeout(() => { if (__rtPromise === p) __rtPromise = null; }, 0); }
  })();
  p.forRt = forRt;
  __rtPromise = p;
  return p;
}
let __silentBusy = null, __silentFailAt = 0;
// Silent Google re-auth (no popup, no account chooser) for logins without a refresh token
function silentGoogleReauth() {
  if (__silentBusy) return __silentBusy;
  const o = state.oauth;
  if (!window.google?.accounts?.oauth2 || !o.clientId) return Promise.resolve(false);
  __silentBusy = new Promise((resolve) => {
    let done = false;
    const fin = (ok) => {
      if (done) return; done = true;
      if (!ok) {
        __silentFailAt = Date.now();
        if (Date.now() > (state.oauth.tokenExpiresAt || 0)) { state.oauth.connected = false; showToast('Google session ended — tap Connect', 'info'); try { renderHeaderAndPoolStatus(); } catch (e) {} }
      }
      resolve(ok);
    };
    try {
      const curCh = (state.savedChannels || []).find(x => x.id === state.selectedChannel);
      const hint = curCh?.email || o.userEmail || '';
      const client = google.accounts.oauth2.initTokenClient({
        client_id: o.clientId, scope: GOOGLE_UNIFIED_SCOPES, prompt: 'none', ...(hint ? { hint } : {}),
        callback: (r) => {
          if (r && r.access_token) { applyFreshAccessToken(r.access_token, r.expires_in); try { renderHeaderAndPoolStatus(); } catch (e) {} fin(true); }
          else fin(false);
        },
        error_callback: () => fin(false)
      });
      client.requestAccessToken({ prompt: 'none' });
    } catch (e) { fin(false); }
    setTimeout(() => fin(false), 15000);
  }).finally(() => { setTimeout(() => { __silentBusy = null; }, 0); });
  return __silentBusy;
}
async function ensureFreshToken(force = false) {
  const o = state.oauth;
  if (!o.refreshToken) {
    if (!o.clientId || !(o.accessToken || o.tokenExpiresAt)) return Boolean(o.accessToken);
    if (!force && o.accessToken && Date.now() < (o.tokenExpiresAt || 0) - 2 * 60000) return true;
    if (!force && Date.now() - __silentFailAt < 600000) return Boolean(o.accessToken);
    return silentGoogleReauth();
  }
  if (!force && o.accessToken && Date.now() < (o.tokenExpiresAt || 0) - 5 * 60000) return true;
  return refreshAccessTokenNow();
}
// Every Google API call gets a valid token automatically; a 401 refreshes and retries once.
const __origFetch = window.fetch.bind(window);
window.fetch = async function (input, init) {
  const url = typeof input === 'string' ? input : (input && input.url) || '';
  if ((!state?.oauth?.refreshToken && !(state?.oauth?.clientId && state?.oauth?.loggedIn && (state?.oauth?.accessToken || state?.oauth?.tokenExpiresAt))) || !/googleapis\.com\//.test(url) || url.includes('oauth2.googleapis.com/token') || !init?.headers) return __origFetch(input, init);
  const getAuth = (h) => (h instanceof Headers ? h.get('Authorization') : (h.Authorization || h.authorization)) || '';
  const setAuth = (h, v) => { if (h instanceof Headers) { const n = new Headers(h); n.set('Authorization', v); return n; } const n = { ...h }; delete n.authorization; n.Authorization = v; return n; };
  if (!/^Bearer ya29\./.test(getAuth(init.headers))) return __origFetch(input, init);
  // A token that belongs to another connected channel must stay as-is, or calls for that channel would hit the active one.
  const tokNow = getAuth(init.headers).slice(7);
  if ((state.savedChannels || []).some(c => c && c.id !== state.selectedChannel && c.accessToken && c.accessToken === tokNow)) return __origFetch(input, init);
  // Moderator bot token must stay as-is (never swapped for the channel token).
  if (state?.ssiroSmart?.botToken && getAuth(init.headers) === `Bearer ${state.ssiroSmart.botToken}`) return __origFetch(input, init);
  await ensureFreshToken();
  let res = await __origFetch(input, { ...init, headers: setAuth(init.headers, `Bearer ${state.oauth.accessToken}`) });
  if (res.status === 401 && await ensureFreshToken(true)) res = await __origFetch(input, { ...init, headers: setAuth(init.headers, `Bearer ${state.oauth.accessToken}`) });
  return res;
};
function stashActiveChannelToken() {
  const cur = (state.savedChannels || []).find(x => x.id === state.selectedChannel);
  if (!cur) return;
  if (state.oauth.accessToken) { cur.accessToken = state.oauth.accessToken; cur.tokenExpiresAt = state.oauth.tokenExpiresAt || cur.tokenExpiresAt || 0; }
  if (state.oauth.refreshToken) cur.refreshToken = state.oauth.refreshToken;
}
function startCodeFlowLogin({ autoSync = true, keepCurrentTab = false, retried = false, addChannel = false } = {}) {
  const o = state.oauth;
  const curCh = state.savedChannels.find(x => x.id === state.selectedChannel);
  const client = google.accounts.oauth2.initCodeClient({
    client_id: o.clientId, scope: YT_OAUTH_SCOPES, ux_mode: 'popup', select_account: true,
    ...(curCh?.email && !addChannel ? { login_hint: curCh.email } : {}),
    error_callback: (err) => {
      if (err?.type === 'popup_failed_to_open') showToast('Popup blocked — tap Connect again', 'error');
    },
    callback: async (resp) => {
      if (!resp?.code) { showToast('Google sign-in cancelled', 'error'); return; }
      try {
        const r = await __origFetch('https://oauth2.googleapis.com/token', {
          method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ code: resp.code, client_id: o.clientId, client_secret: o.clientSecret, redirect_uri: 'postmessage', grant_type: 'authorization_code' })
        });
        const j = await r.json();
        if (!r.ok || !j.access_token) throw new Error(j.error_description || j.error || r.status);
        // v231: Google sends a refresh token only on a fresh consent. Dropping the old grant (revoke) signs out every other
        // device of this Client ID too (the PC and its 24x7 work), so it is never done on its own any more.
        const haveRt = Boolean(state.oauth.refreshToken || (addChannel ? '' : curCh?.refreshToken));
        if (!j.refresh_token && !retried && !haveRt) window.__ssiroAskOffline = true;
        stashActiveChannelToken(); // the channel open now keeps its own login
        window.__ssiroLoginRt = j.refresh_token || '';
        state.oauth.refreshToken = j.refresh_token || '';
        state.oauth.authMethod = 'google';
        state.oauth.accessToken = j.access_token;
        state.oauth.tokenExpiresAt = Date.now() + (Math.max(300, Number(j.expires_in) || 3500) * 1000);
        state.oauth.loggedIn = true; state.oauth.connected = true;
        if (!j.refresh_token && haveRt) state.oauth.refreshToken = state.oauth.refreshToken || curCh?.refreshToken || '';
        if (!j.refresh_token) showToast(haveRt ? '✅ Signed in' : 'Signed in (session active)');
        else showToast('✅ Signed in permanently');
        await runUnifiedPostLoginSync(j.access_token, { keepCurrentTab, channelOnly: addChannel && state.savedChannels.length > 0 });
        // still no long login after Drive sync (which brings the PC's): ask before the one step that signs other devices out
        if (window.__ssiroAskOffline && !state.oauth.refreshToken) {
          window.__ssiroAskOffline = false;
          setTimeout(() => {
            if (confirm('इस डिवाइस पर हमेशा लॉगिन रहने के लिए Google से एक बार फिर अनुमति लेनी होगी।\n\nइससे दूसरे डिवाइस (जैसे PC) पर एक बार दोबारा लॉगिन करना पड़ेगा। अभी करें?\n\nनहीं चुनें तो यह डिवाइस 1 घंटे वाले लॉगिन पर चलेगा और ज़रूरत पर अपने-आप नया लेगा।')) {
              try { google.accounts.oauth2.revoke(j.access_token, () => startCodeFlowLogin({ autoSync, keepCurrentTab, retried: true, addChannel })); } catch (e) {}
            }
          }, 800);
        } else window.__ssiroAskOffline = false;
      } catch (e) {
        showToast(`❌ Login: ${e.message || e} — check Client Secret`, 'error');
      }
    }
  });
  client.requestCode();
}
function triggerGoogleOAuthConnect({ fastReconnect = false, autoSync = true, clientIdOverride = '', keepCurrentTab = false, addChannel = false } = {}) {
  const cid = (clientIdOverride || state.oauth.clientId || DEFAULT_OAUTH_CLIENT_ID || (window.ssiroPubCid ? window.ssiroPubCid() : '') || '').trim();
  if (!cid) {
    showToast('पहले Google Client ID डालें (एडवांस में, बस एक बार)', 'info');
    openChannelConnectModal();
    return false;
  }
  state.oauth.clientId = cid;
  saveState();
  if (!window.google?.accounts?.oauth2) {
    showToast('Google Sign-In loading — try again', 'info');
    return false;
  }
  if (state.oauth.clientSecret) { startCodeFlowLogin({ autoSync, keepCurrentTab, addChannel }); return true; }
  if (addChannel) { // no Client Secret: 1-hour session for the new channel, the open channel keeps its login
    const cl = google.accounts.oauth2.initTokenClient({
      client_id: cid, scope: GOOGLE_CONSENT_SCOPES, prompt: 'select_account consent',
      callback: async (resp) => {
        if (!resp?.access_token) { showToast('Google sign-in cancelled', 'error'); return; }
        stashActiveChannelToken();
        window.__ssiroLoginRt = '';
        Object.assign(state.oauth, { refreshToken: '', accessToken: resp.access_token, tokenExpiresAt: Date.now() + (Math.max(300, Number(resp.expires_in) || 3500) * 1000), loggedIn: true, connected: true, authMethod: 'google' });
        await runUnifiedPostLoginSync(resp.access_token, { keepCurrentTab, channelOnly: state.savedChannels.length > 0 });
      }
    });
    cl.requestAccessToken();
    return true;
  }
  const curCh = state.savedChannels.find(x => x.id === state.selectedChannel);
  const needsAccurateResync = !curCh?.typeVerified || curCh.typeVerified < 3;
  const clientConfig = {
    client_id: cid,
    scope: GOOGLE_CONSENT_SCOPES,
    prompt: fastReconnect ? '' : 'select_account consent',
    callback: async (resp) => {
      if (resp && resp.access_token) {
        const expMs = Date.now() + (Math.max(300, Number(resp.expires_in) || 3500) * 1000);
        state.oauth.accessToken = resp.access_token;
        state.oauth.tokenExpiresAt = expMs;
        state.oauth.loggedIn = true;
        state.oauth.connected = true;
        state.oauth.authMethod = 'google';
        const activeCh = state.savedChannels.find(x => x.id === state.selectedChannel);
        if (activeCh) { activeCh.accessToken = resp.access_token; activeCh.tokenExpiresAt = expMs; }
        const tokIn = document.getElementById('oauthTokenInput');
        if (tokIn) tokIn.value = resp.access_token;
        const mTokIn = document.getElementById('modalOauthTokenIn');
        if (mTokIn) mTokIn.value = resp.access_token;
        saveState();
        if (autoSync || state.videos.length === 0 || needsAccurateResync || !state.googleServices?.lastSyncAt) {
          await runUnifiedPostLoginSync(resp.access_token, { keepCurrentTab });
        } else {
          const prevEm = state.oauth.userEmail; state.oauth.userEmail = '';
          if (!(await fetchGoogleUserProfile(resp.access_token)) && !document.documentElement.classList.contains('ssiro-auth-locked')) state.oauth.userEmail = prevEm;
          try { window.SSIRO_AUTH?.onAuthenticated?.('google'); } catch (e) {}
          closeModal();
          renderAll();
          addLog('Google OAuth', `1-Click Reconnected (${activeCh?.title || state.oauth.channelTitle || state.oauth.userEmail || 'Account'})`, 'emerald');
          showToast('✅ Signed in');
        }
      } else {
        showToast('Google sign-in cancelled', 'error');
      }
    }
  };
  if (fastReconnect && curCh?.email) clientConfig.hint = curCh.email;
  const client = google.accounts.oauth2.initTokenClient(clientConfig);
  client.requestAccessToken();
  return true;
}

// v231: logout forgets every login on THIS device only. It no longer revokes the Google grant, because a revoke also
// signs out the other devices (PC) of the same Client ID and stops their 24x7 work.
function logoutYouTubeAccount() {
  state.oauth.refreshToken = '';
  state.oauth.accessToken = '';
  state.oauth.tokenExpiresAt = 0;
  state.oauth.connected = false;
  state.oauth.loggedIn = false;
  state.oauth.authMethod = '';
  (state.savedChannels || []).forEach(ch => {
    ch.accessToken = ''; ch.tokenExpiresAt = 0; ch.refreshToken = '';
  });
  try { if (typeof SYNC_AUTH_KEY === 'string') localStorage.removeItem(SYNC_AUTH_KEY); } catch (e) {}
  try { if (typeof SYNC_TOK === 'object') { SYNC_TOK.at = ''; SYNC_TOK.exp = 0; } } catch (e) {}
  saveState();
  addLog('Security', 'Logged out on this device (other devices stay signed in, app locked).', 'amber');
  try { window.SSIRO_FB?.signOut?.(); localStorage.removeItem('ssiro_fb_ask'); } catch (e) {}
  try { window.SSIRO_AUTH?.logout?.(); } catch (e) {}
  showToast('👋 Signed out — Software hidden');
  renderAll();
}

// v243: the app was signed in (Google tokens still saved, Log out never pressed) but the browser lost the sign-in mark:
// open straight away and renew the token quietly, instead of showing the sign-in screen.
function ssiroResumeSession() {
  const o = state.oauth || {};
  if (!window.SSIRO_AUTH || window.SSIRO_AUTH.isAuthenticated()) return false;
  if (!o.loggedIn || !String(o.clientId || '').trim() || !(o.refreshToken || o.accessToken || o.tokenExpiresAt)) return false;
  try { if (window.ssiroRememberCid) window.ssiroRememberCid(o.clientId); } catch (e) {}
  window.SSIRO_AUTH.onAuthenticated('google', o.userEmail || o.channelTitle || '');
  if (!window.SSIRO_AUTH.isAuthenticated()) return false;
  setTimeout(() => { try { attemptSilentOAuthRefresh(); } catch (e) {} }, 800);
  addLog('Security', 'Sign-in kept: the browser had lost the sign-in mark, Google login was still saved.', 'emerald');
  return true;
}
window.ssiroResumeSession = ssiroResumeSession;

function confirmLogout() {
  const en = (typeof SSIRO_Progress !== 'undefined' && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en');
  return confirm(en ? 'Log out on this device? Other devices stay signed in. Next time just tap Continue with Google.' : 'इस डिवाइस से लॉगआउट करें? दूसरे डिवाइस लॉगिन रहेंगे। अगली बार बस Continue with Google दबाना होगा।');
}
function attemptSilentOAuthRefresh() {
  if (state.oauth.refreshToken) { ensureFreshToken().then(ok => { if (ok) { try { renderAll(); } catch (e) {} setTimeout(() => runBackgroundTracking(), 1500); } }); return; }
  if (!state.oauth.loggedIn || (state.oauth.connected && state.oauth.accessToken)) return;
  const cid = (state.oauth.clientId || '').trim();
  if (!cid || !window.google?.accounts?.oauth2) return;
  try {
    const curCh = state.savedChannels.find(x => x.id === state.selectedChannel);
    const client = google.accounts.oauth2.initTokenClient({
      client_id: cid,
      scope: GOOGLE_UNIFIED_SCOPES,
      prompt: 'none',
      hint: curCh?.email || state.oauth.userEmail || undefined,
      callback: (resp) => {
        if (resp?.access_token) {
          const expMs = Date.now() + (Math.max(300, Number(resp.expires_in) || 3500) * 1000);
          state.oauth.accessToken = resp.access_token;
          state.oauth.tokenExpiresAt = expMs;
          state.oauth.connected = true;
          if (curCh) { curCh.accessToken = resp.access_token; curCh.tokenExpiresAt = expMs; }
          saveState();
          renderAll();
          setTimeout(() => runBackgroundTracking(), 1500);
        }
      }
    });
    client.requestAccessToken({ prompt: 'none' });
  } catch (e) {}
}

function switchToSavedChannel(cid, { closeDialog = false, showSwitchToast = false } = {}) {
  const ch = state.savedChannels.find(x => x.id === cid);
  if (!ch) return false;
  if (state.selectedChannel !== ch.id) stashActiveChannelToken();
  state.selectedChannel = ch.id;
  state.videos = normalizeCachedVideos(ch.videos || [], ch.typeVerified || 0);
  state.selectedVideoId = state.videos[0]?.id || null;
  const tokOk = Boolean(ch.accessToken && Date.now() < (ch.tokenExpiresAt || 0) - 60000);
  state.oauth.accessToken = tokOk ? ch.accessToken : '';
  state.oauth.tokenExpiresAt = tokOk ? ch.tokenExpiresAt : 0;
  if (ch.refreshToken || state.savedChannels.some(c => c.refreshToken)) state.oauth.refreshToken = ch.refreshToken || '';
  state.oauth.connected = tokOk || Boolean(ch.refreshToken);
  if (!tokOk && ch.refreshToken) ensureFreshToken(true).then(ok => { if (ok) { try { renderHeaderAndPoolStatus(); } catch (e) {} } });
  state.oauth.channelTitle = ch.title;
  state.comments = [];
  state.abTitles = [];
  state.chapterPinResult = null;
  state.playlistClusters = [];
  saveState();
  if (closeDialog) closeModal();
  if (showSwitchToast) showToast(`Switched to channel: ${ch.title}`);
  return true;
}

function removeSavedChannel(cid) {
  const idx = state.savedChannels.findIndex(x => x.id === cid);
  if (idx < 0) return false;
  const removed = state.savedChannels.splice(idx, 1)[0];
  if (state.savedChannels.length > 0) {
    if (state.selectedChannel === cid) switchToSavedChannel(state.savedChannels[0].id);
  } else {
    state.selectedChannel = 'live';
    state.videos = [];
    state.selectedVideoId = null;
    state.oauth.accessToken = '';
    state.oauth.connected = false;
    state.oauth.channelTitle = '';
    state.comments = [];
    state.playlistClusters = [];
  }
  saveState();
  showToast(`Removed channel: ${removed?.title || cid}`, 'info');
  return true;
}

function openChannelConnectModal() {
  const en = (typeof SSIRO_Progress !== 'undefined' && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en');
  const T = (hi, eng) => (en ? eng : hi);
  const o = state.oauth;
  const cidKnown = Boolean((o.clientId || DEFAULT_OAUTH_CLIENT_ID || (window.ssiroPubCid ? window.ssiroPubCid() : '')).trim());
  const isLive = Boolean(o.connected && o.accessToken) || Boolean(o.refreshToken);
  const chans = state.savedChannels || [];
  const canAdd = cidKnown && chans.length < MAX_CONNECTED_CHANNELS;
  const av = (src, name, cls = 'w-9 h-9') => src
    ? `<img src="${escapeHtml(src)}" alt="" class="${cls} rounded-full object-cover shrink-0" />`
    : `<div class="${cls} rounded-full bg-crimson text-white text-sm font-bold flex items-center justify-center shrink-0">${escapeHtml(String(name || 'Y')[0])}</div>`;
  const gSvg = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.6 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.2 5.6l6.2 5.2C40.9 35.4 44 30.1 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>';
  openModal(T('चैनल', 'Channels'), `
    <div class="space-y-3">
      <div class="ak-line">
        <div class="flex items-center gap-2.5 min-w-0">
          ${av(o.userAvatar, o.userName || o.userEmail || 'G')}
          <div class="min-w-0">
            <div class="ak-key-name truncate">${escapeHtml(o.userName || o.userEmail || T('Google खाता', 'Google account'))}</div>
            ${o.userEmail && o.userName ? `<div class="ak-key-sub truncate">${escapeHtml(o.userEmail)}</div>` : ''}
          </div>
        </div>
        <span class="ak-pill is-${isLive ? 'ok' : (chans.length ? 'warn' : 'bad')} shrink-0"><span></span>${isLive ? T('जुड़ा है', 'Signed in') : (chans.length ? T('दोबारा जोड़ें', 'Sign in again') : T('नहीं जुड़ा', 'Not connected'))}</span>
      </div>

      ${chans.length ? `<div class="space-y-1.5">
        ${chans.map(ch => {
          const on = ch.id === state.selectedChannel;
          return `<div class="ak-line ak-chrow ${on ? 'is-on' : ''}">
            <button type="button" data-modal-switch-ch="${escapeHtml(ch.id)}" class="modal-switch-ch-btn flex items-center gap-2.5 min-w-0 flex-1 text-left">
              ${av(ch.avatar, ch.title)}
              <span class="min-w-0"><span class="ak-key-name truncate block">${escapeHtml(ch.title)}</span>
              <span class="ak-key-sub block truncate">${ch.subs ? `${escapeHtml(String(ch.subs))} subs · ` : ''}${(ch.accessToken || ch.refreshToken) ? T('लॉगिन है', 'signed in') : T('टैप करके खोलें', 'tap to open')}</span></span>
            </button>
            ${on ? `<span class="ak-pill is-ok shrink-0"><span></span>${T('चालू', 'Active')}</span>` : ''}
            <button type="button" data-modal-remove-ch="${escapeHtml(ch.id)}" title="${T('हटाएँ', 'Remove')}" aria-label="${T('हटाएँ', 'Remove')}" class="modal-remove-ch-btn ak-x shrink-0">✕</button>
          </div>`;
        }).join('')}
      </div>` : ''}

      ${!chans.length || !isLive ? `<button id="modalGoogleSignInBtn" type="button" class="ak-google-btn">${gSvg}<span>${chans.length ? T('Google से दोबारा जोड़ें', 'Sign in with Google again') : 'Continue with Google'}</span></button>` : ''}
      ${canAdd && chans.length ? `<button id="modalAddChannelBtn" type="button" class="ak-add">＋ ${T('दूसरा चैनल जोड़ें', 'Add another channel')}</button>` : ''}
      ${isLive ? `<div class="ak-btn-row">
        <button id="modalSyncAllBtn" type="button" class="ak-btn">↻ ${T('सिंक', 'Sync')}</button>
        <button id="modalLogoutBtn" type="button" class="ak-btn ak-btn-danger">${T('लॉगआउट', 'Log out')}</button>
      </div>` : ''}

      ${helpToggle('ch_switch', T(
        '<b>चैनल बदलना:</b> ऊपर किसी चैनल पर टैप करें।<br><b>नया चैनल:</b> “दूसरा चैनल जोड़ें” दबाएँ। Google आपकी ID के सारे चैनल (Brand चैनल भी) दिखाएगा, या दूसरी Google ID चुन लें।<br><b>हर चैनल</b> का लॉगिन अलग याद रहता है। ज़्यादा से ज़्यादा ' + MAX_CONNECTED_CHANNELS + ' चैनल।',
        '<b>Switch:</b> tap a channel above.<br><b>New channel:</b> tap “Add another channel”. Google lists every channel on your account (Brand channels too), or pick another Google account.<br><b>Each channel</b> keeps its own login. Up to ' + MAX_CONNECTED_CHANNELS + ' channels.'
      ), T('कैसे काम करता है?', 'How it works'))}

      <details class="ak-fold"><summary>⚙️ ${T('एडवांस', 'Advanced')}</summary>
        <div class="mt-2.5 space-y-2">
          <input id="modalOauthClientIdIn" type="password" value="${escapeHtml(o.clientId || '')}" placeholder="Google OAuth Client ID" class="ak-input" />
          <input id="modalOauthSecretIn" type="password" value="${escapeHtml(o.clientSecret || '')}" placeholder="Client Secret (${T('वैकल्पिक', 'optional')})" class="ak-input" />
          <div class="ak-btn-row is-3">
            <button id="modalSaveOauthBtn" type="button" class="ak-btn ak-btn-dark">${T('सेव', 'Save')}</button>
            <button type="button" data-copy-cid class="ak-btn">${T('ID कॉपी', 'Copy ID')}</button>
            <button id="modalOauthGuideBtn" type="button" class="ak-btn">${T('गाइड', 'Guide')}</button>
          </div>
          <div class="ak-row">
            <input id="modalQuickHandleIn" type="text" value="${escapeHtml(o.quickHandle || '')}" placeholder="@YourChannel" class="ak-input" />
            <input id="modalQuickApiKeyIn" type="password" value="${escapeHtml(o.ytApiKey || '')}" placeholder="YouTube API Key" class="ak-input" />
          </div>
          <button id="modalQuickSyncHandleBtn" type="button" class="ak-btn ak-btn-green w-full">${T('@हैंडल से वीडियो लाएँ (सिर्फ़ पढ़ना)', 'Fetch videos by @handle (read-only)')}</button>
          <div class="flex gap-2">
            <input id="modalOauthTokenIn" type="password" value="" placeholder="${T('मैनुअल Access Token', 'Manual access token')}" class="ak-input flex-1 min-w-0" />
            <button id="modalSyncLiveYtBtn" type="button" class="ak-btn shrink-0">${T('सिंक', 'Sync')}</button>
          </div>
          <button id="modalGoAutopilotBtn" type="button" class="ak-link-red">AI Pool &amp; 24/7 Kit →</button>
        </div>
      </details>
    </div>
  `);

  const startLogin = (opts) => {
    const cid = (window.ssiroCleanCid ? window.ssiroCleanCid : (x) => String(x || '').trim())(document.getElementById('modalOauthClientIdIn')?.value || '');
    triggerGoogleOAuthConnect({ autoSync: true, ...opts, clientIdOverride: cid });
  };
  document.getElementById('modalOauthGuideBtn')?.addEventListener('click', showOAuthSetupGuideModal);
  document.getElementById('modalLogoutBtn')?.addEventListener('click', () => {
    if (!confirmLogout()) return;
    closeModal(); logoutYouTubeAccount();
  });
  document.getElementById('modalSyncAllBtn')?.addEventListener('click', () => {
    closeModal();
    const go = (tok) => runUnifiedPostLoginSync(tok, { keepCurrentTab: true });
    if (state.oauth.accessToken && Date.now() < (state.oauth.tokenExpiresAt || 0) - 60000) go(state.oauth.accessToken);
    else if (typeof ensureFreshToken === 'function') ensureFreshToken(true).then(ok => { if (ok && state.oauth.accessToken) go(state.oauth.accessToken); else triggerGoogleOAuthConnect({ fastReconnect: true, autoSync: true, keepCurrentTab: true }); });
    else triggerGoogleOAuthConnect({ fastReconnect: true, autoSync: true, keepCurrentTab: true });
  });
  document.getElementById('modalAddChannelBtn')?.addEventListener('click', () => triggerGoogleOAuthConnect({ addChannel: true, keepCurrentTab: true }));
  document.getElementById('modalGoogleSignInBtn')?.addEventListener('click', () => {
    state.oauth.clientSecret = (document.getElementById('modalOauthSecretIn')?.value || '').trim();
    startLogin({ fastReconnect: Boolean(chans.length), keepCurrentTab: Boolean(chans.length) });
  });
  document.getElementById('modalSaveOauthBtn')?.addEventListener('click', () => {
    const cid = (window.ssiroCleanCid ? window.ssiroCleanCid : (x) => String(x || '').trim())(document.getElementById('modalOauthClientIdIn')?.value || '');
    if (cid) state.oauth.clientId = cid;
    state.oauth.clientSecret = (document.getElementById('modalOauthSecretIn')?.value || '').trim();
    saveState();
    showToast(T('✅ सेव हो गया', '✅ Saved'));
    renderAll();
    openChannelConnectModal();
  });
  const mQBtn = document.getElementById('modalQuickSyncHandleBtn');
  if (mQBtn) mQBtn.addEventListener('click', () => withButtonLoading(mQBtn, 'Syncing...', async () => {
    await syncChannelByHandle(
      (document.getElementById('modalQuickHandleIn')?.value || '').trim(),
      (document.getElementById('modalQuickApiKeyIn')?.value || '').trim()
    );
  }));
  const mSyncBtn = document.getElementById('modalSyncLiveYtBtn');
  if (mSyncBtn) mSyncBtn.addEventListener('click', () => withButtonLoading(mSyncBtn, 'Syncing...', async () => {
    await syncChannelWithToken((document.getElementById('modalOauthTokenIn')?.value || '').trim());
  }));
  document.querySelectorAll('.modal-switch-ch-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-modal-switch-ch');
      if (id === state.selectedChannel) { closeModal(); return; }
      if (switchToSavedChannel(id, { closeDialog: true, showSwitchToast: true })) renderAll();
    });
  });
  document.querySelectorAll('.modal-remove-ch-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-modal-remove-ch');
      const ch = chans.find(c => c.id === id);
      if (!confirm(T(`"${ch?.title || ''}" इस ऐप से हटाएँ? YouTube पर कुछ नहीं बदलेगा।`, `Remove "${ch?.title || ''}" from this app? Nothing changes on YouTube.`))) return;
      if (removeSavedChannel(id)) {
        renderAll();
        openChannelConnectModal();
      }
    });
  });
  document.getElementById('modalGoAutopilotBtn')?.addEventListener('click', () => {
    closeModal();
    state.activeTab = 'autopilot';
    renderAll();
  });
}

// v245: phone setup without typing. The PC shows a QR of the one-time setup link; the phone camera opens it in Chrome,
// which saves the Client ID for the installed app too (same site, same storage). The QR is drawn on this device only.
function ssiroLoadQrLib() {
  if (window.qrcode) return Promise.resolve(true);
  return new Promise((res) => { const s = document.createElement('script'); s.src = './vendor/qrcode.js?v=245'; s.onload = () => res(Boolean(window.qrcode)); s.onerror = () => res(false); document.head.appendChild(s); });
}
async function ssiroShowCidQr() {
  const cid = String(state?.oauth?.clientId || DEFAULT_OAUTH_CLIENT_ID || (window.ssiroPubCid ? window.ssiroPubCid() : '')).trim();
  if (!cid) { showToast('Client ID अभी सेव नहीं है', 'info'); return; }
  if (!(await ssiroLoadQrLib())) { showToast('QR नहीं बन सका, फिर दबाएँ', 'error'); return; }
  const link = `${location.origin}${location.pathname}#cid=${encodeURIComponent(cid)}`;
  const q = qrcode(0, 'M'); q.addData(link); q.make();
  openModal('Phone setup QR', `<div class="space-y-3">
    <div class="ssiro-qr mx-auto" style="max-width:280px;background:#fff;padding:10px;border-radius:14px">${q.createSvgTag({ cellSize: 6, margin: 2, scalable: true })}</div>
    <details class="ak-fold" open><summary>कैसे करें</summary><ul class="ak-sub list-disc pl-5 space-y-1 mt-2">
      <li>Phone का camera खोलें और यह QR scan करें</li>
      <li>Link Chrome में खुलेगा, Client ID अपने-आप सेव हो जाएगी</li>
      <li>फिर SSIRO YT OS खोलें और Continue with Google दबाएँ</li>
      <li>यह QR किसी और को न दिखाएँ</li>
    </ul></details></div>`);
}

// One copy button for the public Client ID, wherever it shows (channel sheet, AI Pool).
if (!window.__ssiroCopyCidBound) {
  window.__ssiroCopyCidBound = true;
  document.addEventListener('click', (e) => {
    if (e.target.closest && e.target.closest('[data-open-ch-sheet]')) { openChannelConnectModal(); return; }
    if (e.target.closest && e.target.closest('[data-cid-qr]')) { ssiroShowCidQr(); return; }
    const b = e.target.closest && (e.target.closest('[data-copy-cid]') || e.target.closest('[data-copy-cid-link]'));
    if (!b) return;
    const cid = String(state?.oauth?.clientId || DEFAULT_OAUTH_CLIENT_ID || (window.ssiroPubCid ? window.ssiroPubCid() : '')).trim();
    if (!cid) { showToast('Client ID अभी सेव नहीं है', 'info'); return; }
    // Setup link: open it once on a new phone/browser and the Client ID is saved there; keep it private (not on GitHub).
    const isLink = b.hasAttribute('data-copy-cid-link');
    const txt = isLink ? `${location.origin}${location.pathname}#cid=${encodeURIComponent(cid)}` : cid;
    const done = () => showToast(isLink ? '✅ सेटअप लिंक कॉपी हो गया' : '✅ Client ID कॉपी हो गई');
    if (isLink && navigator.share) { navigator.share({ title: 'SSIRO YT OS setup', url: txt }).catch(() => {}); return; } // phone: send it to yourself in one tap
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).then(done).catch(() => { prompt(isLink ? 'Setup link' : 'Client ID', txt); });
    else prompt(isLink ? 'Setup link' : 'Client ID', txt);
  });
}

// Thumbnail checklist (vidIQ breakout study + TubeBuddy analyzer factors)
function thumbChecksHtml(c) {
  if (!c) return '';
  const row = (ok, label) => `<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${ok ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-crimson border-red-200'}">${ok ? '✓' : '✗'} ${label}</span>`;
  return `<div class="flex flex-wrap gap-1">${row(c.face, 'Face')}${row(c.textWords <= 5, `Text ${c.textWords || 0} words`)}${row(c.contrast, 'Contrast')}${row(c.oneFocus, 'One focus')}${row(c.addsToTitle, 'Adds to title')}</div>
  ${helpToggle('thumb_checks', `<ul class="fa-bullets"><li><b>Face</b>: vidIQ के 500 ब्रेकआउट थंबनेल में 69% में चेहरा, टॉप 50 में 80%</li><li><b>Text</b>: ज़्यादा से ज़्यादा 5 शब्द (आम तौर पर 5)</li><li><b>Contrast</b>: चेहरा या तेज़ कंट्रास्ट — 89% में दोनों में से एक</li><li><b>One focus</b>: एक साफ़ चीज़ पर नज़र, भीड़ नहीं</li><li><b>Adds to title</b>: थंबनेल वही न दोहराए जो टाइटल में है</li><li>ये मेल दिखाते हैं, गारंटी नहीं — असली फ़ैसला YouTube A/B टेस्ट करता है</li></ul>`, 'What is checked?')}`;
}
// Compact ✓/✗ chips of the same SEO checklist, for editors that update as you type
function seoChecksInline(aud) {
  const checks = aud?.checks || [];
  if (!checks.length) return '';
  return `${aud.keyword ? `<span class="text-[10px] text-muted max-w-full truncate">Keyword: <b class="text-ink">${escapeHtml(aud.keyword)}</b></span>` : ''}${checks.map(c => `<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${c.ok ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-crimson border-red-200'}" title="${escapeHtml(c.hi)}">${c.ok ? '✓' : '✗'} ${escapeHtml(c.label)}</span>`).join('')}`;
}
// One SEO checklist and one row of video numbers, used by every view (vidIQ / TubeBuddy method)
function renderSeoChecklist(seo, video = null) {
  if (!seo) return '';
  const checks = seo.checks || [];
  const n = checks.filter(c => c.ok).length;
  return `
    <div class="p-3 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-bold text-ink">SEO Score</span>
        <span class="text-xs font-extrabold ${seo.total >= 75 ? 'text-emerald-700' : seo.total >= 56 ? 'text-amber-700' : 'text-crimson'}">${seo.total}/100 · ${n}/${checks.length}</span>
      </div>
      ${seo.keyword ? `<div class="text-[11px] text-muted truncate">Keyword: <b class="text-ink">${escapeHtml(seo.keyword)}</b></div>` : ''}
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-1">
        ${checks.map(c => `<div class="flex items-center gap-1.5 text-[11px] min-w-0"><span class="${c.ok ? 'text-emerald-700' : 'text-crimson'} font-bold shrink-0">${c.ok ? '✓' : '✗'}</span><span class="truncate ${c.ok ? 'text-ink' : 'text-ink font-semibold'}">${escapeHtml(c.label)}</span></div>`).join('')}
      </div>
      ${video && (video.issues || []).length ? `<div class="flex flex-wrap gap-1.5 pt-1">${(video.issues || []).map(iss => `<span class="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white border border-warmborder text-ink">${escapeHtml(iss)}</span>`).join('')}</div>` : ''}
      ${helpToggle('seo_checks', `<ul class="fa-bullets">${checks.map(c => `<li><b>${escapeHtml(c.label)}</b>: ${escapeHtml(c.hi)}</li>`).join('')}<li>कीवर्ड ऐप टैग और टाइटल से खुद चुनता है</li><li>Score = टाइटल + डिस्क्रिप्शन + कीवर्ड जगह + टैग (टैग का असर सबसे कम)</li></ul>`, 'What is checked?')}
    </div>`;
}
function renderVideoPerfChips(video) {
  const p = typeof videoPerfStats === 'function' ? videoPerfStats(video) : null;
  if (!p) return '';
  const tone = (t) => t === 'emerald' ? 'text-emerald-700' : t === 'blue' ? 'text-blue-700' : t === 'amber' ? 'text-amber-700' : 'text-ink';
  const tile = (val, lbl, cls = 'text-ink') => `<div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder text-center min-w-0"><div class="text-xs font-extrabold ${cls} truncate">${val}</div><div class="text-[10px] text-muted truncate">${lbl}</div></div>`;
  return `
    <div class="space-y-1">
      <div class="grid grid-cols-3 gap-1.5">
        ${tile(p.outlier != null ? `${p.outlier}x` : '—', p.band ? `Outlier · ${p.band.label}` : 'Outlier', p.band ? tone(p.band.tone) : 'text-ink')}
        ${tile(p.vph != null ? fmtCount(p.vph) : '—', 'Views / hour')}
        ${tile(p.eng != null ? `${p.eng}%` : '—', 'Engagement')}
      </div>
      ${helpToggle('perf_chips', `<ul class="fa-bullets"><li><b>Outlier</b>: इस वीडियो के व्यू ÷ चैनल के उसी तरह (Long/Short/Live) और उतने ही पुराने वीडियो के आम व्यू</li><li>2x+ अच्छा, 5x+ बहुत अच्छा, 10x+ ब्रेकआउट — ऐसे टॉपिक दोबारा बनाएँ</li><li><b>Views / hour</b>: नया वीडियो अपलोड से, पुराना पिछले 28 दिन से</li><li><b>Engagement</b>: (लाइक + कमेंट) ÷ व्यू</li></ul>`, 'What do these mean?')}
    </div>`;
}

function openVideoStatusModal(video) {
  if (!video) return;
  const avgV = Math.round(state.videos.reduce((acc, x) => acc + (x.views || 0), 0) / Math.max(1, state.videos.length));
  const win = evaluateVideoActionWindow(video, avgV);
  const safeThumb = sanitizeImageUrl(video.thumbUrl);
  const pubStr = video.publishedAt ? new Date(video.publishedAt).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const ytLink = !String(video.id).startsWith('vid_') && !String(video.id).startsWith('studio_') && !String(video.id).startsWith('custom')
    ? (video.type === 'Short' ? `https://www.youtube.com/shorts/${video.id}` : `https://www.youtube.com/watch?v=${video.id}`)
    : '';
  const renderModalThumbAuditInner = (audit) => {
    if (!audit) {
      return `
        <div class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-ink">👁️ AI Vision Thumbnail Inspection</span>
            <span data-mva-step class="text-[10px] font-bold text-crimson">Loading 1/3…</span>
          </div>
          <div class="w-full h-1.5 rounded-full bg-stone-200 overflow-hidden">
            <div data-mva-bar class="h-full bg-crimson transition-all duration-300" style="width:28%"></div>
          </div>
        </div>`;
    }
    const isStrong = audit.verdict === 'strong';
    return `
      <div class="space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-extrabold ${isStrong ? 'text-emerald-800' : 'text-crimson'}">${escapeHtml(audit.badgeHindi || (isStrong ? '✅ Thumbnail Strong' : '⚠️ Weak for CTR'))} • <strong>${audit.score}/100</strong></span>
          <div class="flex items-center gap-1.5">
            <span class="text-[9px] font-mono text-muted">${audit.pixelScanned ? '👁️ Pixel Vision' : '📋 Metadata Audit'}</span>
            <button type="button" id="modalRescanThumbBtn" class="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-warmborder hover:border-ink text-ink">↻ Re-Scan</button>
          </div>
        </div>
        <p class="text-[11px] text-ink leading-snug">${escapeHtml(audit.summaryHindi || '')}</p>
        ${thumbChecksHtml(audit.checks)}
        ${(audit.weaknesses && audit.weaknesses.length) ? `
          <div class="space-y-0.5 pt-0.5">
            ${audit.weaknesses.map(w => `<div class="text-[10px] text-crimson font-semibold">• ${escapeHtml(w)}</div>`).join('')}
          </div>
        ` : (audit.strengths && audit.strengths.length) ? `
          <div class="space-y-0.5 pt-0.5">
            ${audit.strengths.map(s => `<div class="text-[10px] text-emerald-700 font-semibold">✓ ${escapeHtml(s)}</div>`).join('')}
          </div>
        ` : ''}
        <div class="pt-1 flex flex-wrap items-center justify-between gap-2">
          <span class="text-[10px] text-muted">${escapeHtml(audit.counterSuggestion || (isStrong ? 'Strong — A/B test optional' : 'Redesign in Thumbnail Lab'))}</span>
          <button type="button" id="modalCounterRedesignBtn" class="px-3 py-1.5 rounded-xl text-[11px] font-bold ${isStrong ? 'bg-ink text-white' : 'bg-crimson text-white shadow-xs'} hover:opacity-90 shrink-0">
            ${isStrong ? '✨ Optional A/B in Lab →' : '⚡ Counter & Redesign in Thumbnail Lab →'}
          </button>
        </div>
      </div>`;
  };

  openModal(`Video Status`, `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div class="lg:col-span-5 space-y-3">
        <div id="modalThumbPreviewWrap" title="Click thumbnail to run Live AI Vision X-Ray Scan" class="rounded-2xl overflow-hidden bg-zinc-950 border border-warmborder aspect-video w-full flex items-center justify-center relative cursor-pointer group select-none">
          ${safeThumb
            ? `<img src="${escapeHtml(safeThumb)}" alt="${escapeHtml(video.title || '')}" class="w-full h-full object-contain transition duration-300 group-hover:scale-[1.01]" />`
            : `<div class="p-6 text-center text-white font-bold text-sm">${escapeHtml(video.title || '')}</div>`}
          <div id="modalThumbXrayOverlay" class="${video.thumbAudit ? 'hidden' : ''}">${renderXrayScanOverlayHtml('🔬 X-RAY SCANNING TEXT, FACE & CTR...')}</div>
          <span class="absolute top-2.5 left-2.5 z-10 text-[11px] font-bold px-2.5 py-1 rounded-lg ${video.type === 'Short' ? 'bg-crimson text-white' : video.type === 'Live' ? 'bg-amberpro text-white' : 'bg-black/80 text-white'}">${escapeHtml(video.type || 'Video')}</span>
          <span id="modalThumbScanHintPill" class="absolute bottom-2.5 left-2.5 z-10 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-black/80 text-cyan-300 border border-cyan-400/40 backdrop-blur-xs">${video.thumbAudit ? `${video.thumbAudit.verdict === 'strong' ? '✅' : '⚠️'} ${video.thumbAudit.score}/100 • Tap for X-Ray Scan` : '🔬 Tap to X-Ray Scan'}</span>
          <span class="absolute bottom-2.5 right-2.5 z-10 text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-black/85 text-white">${escapeHtml(video.duration || '0:00')}</span>
        </div>

        <div>
          <div class="text-sm font-extrabold text-ink leading-snug">${escapeHtml(video.title || 'Untitled')}</div>
          <div class="text-[11px] text-muted mt-1">Published: ${escapeHtml(pubStr)} • Health Score: <strong class="${video.healthScore >= 75 ? 'text-emerald-700' : 'text-crimson'}">${video.healthScore}/100</strong></div>
        </div>

        <div class="grid grid-cols-2 gap-2 text-center">
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder">
            <div class="text-[10px] text-muted">Views</div>
            <div class="text-sm font-extrabold text-ink">${(video.views || 0).toLocaleString()}</div>
          </div>
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder">
            <div class="text-[10px] text-muted">Likes / Comments</div>
            <div class="text-sm font-extrabold text-ink">${(video.likes || 0).toLocaleString()} / ${(video.commentCount || 0).toLocaleString()}</div>
          </div>
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder">
            <div class="text-[10px] text-muted">Avg Retention</div>
            <div class="text-sm font-extrabold text-ink">${video.avgRetention || 0}%</div>
          </div>
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder">
            <div class="text-[10px] text-muted">CTR</div>
            <div class="text-sm font-extrabold text-ink">${video.ctrEstimated ? 'Import CSV' : `${video.ctr}%`}</div>
          </div>
        </div>
      </div>

      <div class="lg:col-span-7 space-y-3">
        <!-- AI VISION THUMBNAIL INSPECTOR CARD -->
        <div id="modalThumbAuditBox" class="p-3 rounded-xl border ${video.thumbAudit ? (video.thumbAudit.verdict === 'strong' ? 'bg-emerald-50/70 border-emerald-200' : 'bg-red-50/70 border-red-200') : 'bg-[#F7F6F2] border-warmborder'}">
          ${renderModalThumbAuditInner(video.thumbAudit)}
        </div>

        <div class="p-3 rounded-xl border ${win.tone === 'emerald' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : win.tone === 'amber' ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-red-50 border-red-200 text-crimson'} text-xs space-y-1">
          <div class="font-bold">${escapeHtml(win.badge)}</div>
          <div>${escapeHtml(win.reason)}</div>
        </div>

        <div class="flex flex-wrap gap-2 pt-1">
          <button id="modalGoXrayBtn" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-ink text-white hover:bg-zinc-800">📊 Deep Retention X-Ray</button>
          <button id="modalGoSeoBtn" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-crimson text-white hover:bg-red-600">🪄 Fix in SEO Surgeon</button>
          <button id="modalGoThumbBtn" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-ink">🖼️ Send to Thumbnail Lab</button>
          <button id="modalGoClipBtn" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-ink">✂️ Live Clipper</button>
          ${ytLink && typeof metaPartsRowHtml === 'function' ? metaPartsRowHtml(video.id, { help: false }) : ''}
          ${ytLink ? `<a href="${escapeHtml(ytOpenUrl(video.id, video.type))}" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100">↗ Open in ${ytOpenLabel(video.id)}</a>` : ''}
        </div>
      </div>
    </div>
  `);

  const bindModalAuditButtons = () => {
    document.getElementById('modalRescanThumbBtn')?.addEventListener('click', () => runModalVisionScan());
    document.getElementById('modalCounterRedesignBtn')?.addEventListener('click', () => handoffVideoToThumbnailLab(video));
  };
  const runModalVisionScan = async () => {
    const box = document.getElementById('modalThumbAuditBox');
    const xrayEl = document.getElementById('modalThumbXrayOverlay');
    const hintEl = document.getElementById('modalThumbScanHintPill');
    if (xrayEl) xrayEl.classList.remove('hidden');
    if (hintEl) hintEl.textContent = '🔬 X-Ray Scanning Thumbnail...';
    if (!box) return;
    box.className = 'p-3 rounded-xl border bg-[#F7F6F2] border-warmborder';
    box.innerHTML = renderModalThumbAuditInner(null);
    const audit = await inspectVideoThumbnailWithVision(video, (st, msg) => {
      const sEl = box.querySelector('[data-mva-step]');
      const bEl = box.querySelector('[data-mva-bar]');
      if (sEl) sEl.textContent = msg;
      if (bEl) bEl.style.width = `${Math.round((st / 3) * 100)}%`;
    });
    if (xrayEl) xrayEl.classList.add('hidden');
    if (!audit) {
      const prev = video.thumbAudit;
      if (hintEl) hintEl.textContent = prev ? `${prev.verdict === 'strong' ? '✅' : '⚠️'} ${prev.score}/100 • Tap for X-Ray Scan` : '🔬 Tap to X-Ray Scan';
      const fb = document.getElementById('modalThumbAuditBox');
      if (fb) {
        if (prev) { fb.className = `p-3 rounded-xl border ${prev.verdict === 'strong' ? 'bg-emerald-50/70 border-emerald-200' : 'bg-red-50/70 border-red-200'}`; fb.innerHTML = renderModalThumbAuditInner(prev); bindModalAuditButtons(); }
        else fb.innerHTML = `<div class="flex items-center justify-between gap-2"><span class="text-xs font-bold text-crimson">⚠️ Scan failed — no score</span><button type="button" id="modalRescanThumbBtn" class="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-warmborder text-ink">↻ Retry</button></div>`;
        if (!prev) document.getElementById('modalRescanThumbBtn')?.addEventListener('click', () => runModalVisionScan());
      }
      return;
    }
    if (hintEl && audit) hintEl.textContent = `${audit.verdict === 'strong' ? '✅' : '⚠️'} ${audit.score}/100 • Tap for X-Ray Scan`;
    const curBox = document.getElementById('modalThumbAuditBox');
    if (curBox && audit) {
      curBox.className = `p-3 rounded-xl border ${audit.verdict === 'strong' ? 'bg-emerald-50/70 border-emerald-200' : 'bg-red-50/70 border-red-200'}`;
      curBox.innerHTML = renderModalThumbAuditInner(audit);
      bindModalAuditButtons();
    }
  };
  document.getElementById('modalThumbPreviewWrap')?.addEventListener('click', () => runModalVisionScan());

  if (video.thumbAudit) bindModalAuditButtons();
  else runModalVisionScan();

  document.getElementById('modalGoXrayBtn')?.addEventListener('click', () => {
    if (state.activeTab !== 'doctor') { state.activeTab = 'doctor'; renderAll(); }
    openDoctorVideoModal(video);
  });
  document.getElementById('modalGoSeoBtn')?.addEventListener('click', () => { closeModal(); state.activeTab = 'seo'; renderAll(); });
  document.getElementById('modalGoThumbBtn')?.addEventListener('click', () => handoffVideoToThumbnailLab(video));
  document.getElementById('modalGoClipBtn')?.addEventListener('click', () => { closeModal(); state.activeTab = 'clipper'; renderAll(); });
}

function isMobileDevice() {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth < 768;
}

function orderedAgentModules() {
  const ids = window.SSIRO_Layout ? SSIRO_Layout.order('nav', AGENT_MODULES.map(m => m.id)) : AGENT_MODULES.map(m => m.id);
  return ids.map(id => AGENT_MODULES.find(m => m.id === id)).filter(Boolean);
}
function renderSidebarNav() {
  // Dots show real state only: red = videos waiting for a fix, green = live bot running.
  let fixN = 0; try { fixN = getAutoFixQueueVideos(state.videos).length; } catch (e) {}
  // Your own order: press and drag (mouse) or hold and slide (touch); new tabs from updates appear in their default place.
  const L8 = window.SSIRO_Layout;
  const navMods = orderedAgentModules();
  const html = navMods.map(m => {
    const isActive = state.activeTab === m.id;
    const dotColor = (m.id === 'seo' || m.id === 'dashboard') && fixN ? 'bg-crimson' : m.id === 'ssiro_smart' && state.ssiroSmart?.running ? 'bg-emeraldpro' : 'bg-transparent';
    return `
      <button data-nav-id="${m.id}" data-ssl-id="${m.id}" title="${m.label}" class="nav-item ssl-nav-item ${isActive ? 'active' : 'text-muted hover:bg-stone-100 hover:text-ink'} w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left">
        <div class="flex items-center gap-2.5 min-w-0">
          <i data-lucide="${m.icon}" class="w-4 h-4 shrink-0 ${isActive ? 'text-crimson' : 'text-muted'}"></i>
          <div class="truncate">
            <div class="text-xs leading-tight truncate">${m.label}</div>
            <div class="text-[10px] text-muted truncate">${m.sub}</div>
          </div>
        </div>
        <span class="w-1.5 h-1.5 rounded-full ${dotColor} shrink-0"></span>
      </button>
    `;
  }).join('');
  ['desktopNavList', 'mobileNavList'].forEach(idN => {
    const el = document.getElementById(idN);
    if (!el) return;
    el.innerHTML = `<div class="ssl-group ssl-compact" data-ssl-group="nav">${html}</div>`;
    if (L8) L8.bind(el);
  });
  if (L8) L8._after.nav = () => { renderSidebarNav(); try { if (window.lucide) lucide.createIcons(); } catch (e) {} };
  const sqB = document.getElementById('squadCountBadge'); if (sqB) sqB.textContent = `${AGENT_MODULES.length} Active`;

  document.querySelectorAll('[data-nav-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.getAttribute('data-nav-id');
      closeMobileDrawer();
      renderAll();
    });
  });

  document.querySelectorAll('.mobile-tab-btn').forEach(btn => {
    const t = btn.getAttribute('data-mobile-tab');
    btn.classList.toggle('text-crimson', state.activeTab === t);
    btn.classList.toggle('text-muted', state.activeTab !== t);
  });
}

function renderHeaderAndPoolStatus() {
  const chSel = document.getElementById('channelSelector');
  if (chSel) {
    if (state.savedChannels.length > 0) {
      chSel.innerHTML = state.savedChannels.map(ch =>
        `<option value="${escapeHtml(ch.id)}" ${state.selectedChannel === ch.id ? 'selected' : ''}>${escapeHtml(ch.title)} (${ch.videos.length})</option>`
      ).join('') + `<option value="oauth">＋ ${(typeof SSIRO_Progress !== 'undefined' && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en') ? 'Add / switch channel' : 'चैनल जोड़ें / बदलें'}</option>`;
    } else {
      chSel.innerHTML = `<option value="live" selected>${(typeof SSIRO_Progress !== 'undefined' && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en') ? 'My channel' : 'मेरा चैनल'}</option><option value="oauth">＋ ${(typeof SSIRO_Progress !== 'undefined' && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en') ? 'Connect YouTube' : 'YouTube जोड़ें'}</option>`;
    }
  }
  const logoBox = document.getElementById('brandLogoBox');
  if (logoBox) {
    const safeLogo = sanitizeImageUrl(state.customLogo);
    if (safeLogo) {
      logoBox.innerHTML = `<img src="${escapeHtml(safeLogo)}" alt="SSIRO Logo" class="w-full h-full object-contain" />`;
    } else {
      logoBox.innerHTML = `<img src="./icons/icon-192.png?v=190" alt="SSIRO YT" class="w-full h-full object-contain" />`;
    }
  }
  const active = getActiveProviders();
  try { if (window.SSIRO_24x7) state.autopilot = !SSIRO_24x7.paused(); } catch (e) {}
  const track = document.getElementById('autopilotToggle');
  const thumb = document.getElementById('autopilotThumb');
  const label = document.getElementById('autopilotLabel');
  track.setAttribute('aria-checked', state.autopilot ? 'true' : 'false');
  track.classList.toggle('bg-emeraldpro', state.autopilot);
  track.classList.toggle('bg-stone-300', !state.autopilot);
  thumb.classList.toggle('translate-x-5', state.autopilot);
  thumb.classList.toggle('translate-x-0', !state.autopilot);
  label.textContent = state.autopilot ? 'ON' : 'PAUSED';
  label.className = state.autopilot
    ? 'text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200'
    : 'text-[11px] font-semibold px-2 py-0.5 rounded-full bg-stone-100 text-muted border border-warmborder';

  document.getElementById('poolCountBadge').textContent = `${active.length} Key${active.length === 1 ? '' : 's'}`;
  const mobBadge = document.getElementById('poolCountBadgeMobile');
  if (mobBadge) mobBadge.textContent = `${active.length} Key${active.length === 1 ? '' : 's'}`;

  const isAuthLive = Boolean(state.oauth.connected && state.oauth.accessToken);
  document.querySelector('header')?.classList.toggle('hdr-live', isAuthLive);
  const authDeskBtn = document.getElementById('authHeaderBtn');
  const authMobBtn = document.getElementById('authHeaderBtnMobile');
  const hdrCh = (state.savedChannels || []).find(c => c.id === state.selectedChannel);
  const rawAuthLabel = hdrCh?.title || state.oauth.channelTitle || state.oauth.userEmail || 'Google';
  const hdrAv = sanitizeImageUrl(hdrCh?.avatar || state.oauth.userAvatar || '');
  const displayLabel = isAuthLive
    ? escapeHtml(rawAuthLabel.slice(0, 40))
    : 'Connect Google';
  const mobLabel = isAuthLive
    ? escapeHtml(rawAuthLabel.split('@')[0].slice(0, 40))
    : 'Google';
  const authCls = `inline-flex items-center gap-1.5 text-xs font-bold px-2.5 sm:px-3 py-1.5 rounded-xl border transition whitespace-nowrap shrink-0 ${isAuthLive ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' : 'bg-crimson text-white border-crimson hover:bg-red-600'}`;
  [[authDeskBtn, 'hidden lg:'], [authMobBtn, 'lg:hidden ']].forEach(([btn, vis]) => {
    if (!btn) return;
    const isMob = vis.includes('lg:hidden');
    btn.innerHTML = isAuthLive
      ? `${hdrAv ? `<img src="${escapeHtml(hdrAv)}" alt="" class="w-4 h-4 rounded-full object-cover shrink-0" />` : '<span class="w-2 h-2 rounded-full bg-emeraldpro shrink-0"></span>'}<span class="${isMob ? `hdr-ch-name ${rawAuthLabel.split('@')[0].length > 18 ? 'long' : ''}` : 'truncate max-w-[200px]'}">${isMob ? mobLabel : displayLabel}</span>`
      : `<span>🔑 ${isMob ? 'Google' : 'Connect Google'}</span>`;
    btn.title = isAuthLive ? `${rawAuthLabel} · ${state.oauth.userEmail || ''} (चैनल बदलें / जोड़ें)` : 'Continue with Google';
    btn.setAttribute('aria-label', btn.title);
    btn.className = `${vis === 'hidden lg:' ? 'hidden lg:inline-flex' : 'lg:hidden inline-flex'} ${authCls.replace('inline-flex ', '')}`;
  });
  document.body.classList.toggle('dark-mode', state.theme === 'dark');
  const mtc = document.getElementById('metaThemeColor');
  if (mtc) mtc.setAttribute('content', state.theme === 'dark' ? '#0B0D14' : '#F7F6F2');
  document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
    btn.innerHTML = `<i data-lucide="${state.theme === 'dark' ? 'sun' : 'moon'}" class="w-4 h-4"></i>`;
  });
  document.getElementById('poolStatusText').textContent = active.length > 0 ? 'AI Pool' : 'AI Pool: No keys';
  { const d = document.getElementById('poolStatusDot'); if (d) d.className = `w-2 h-2 rounded-full ${active.length > 0 ? 'bg-emeraldpro pulse-dot' : 'bg-stone-300'}`; }

  const summary = document.getElementById('sidebarOrchestratorSummary');
  const pills = document.getElementById('sidebarActivePills');
  if (active.length === 0) {
    summary.textContent = '0 Live Keys (Demo)';
    pills.innerHTML = `<span class="text-[10px] px-2 py-0.5 rounded-full bg-stone-100 text-muted font-medium">Demo</span>`;
  } else if (active.length === 1) {
    summary.textContent = `1 Active AI`;
    pills.innerHTML = `<span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">${active[0].name.split(' ')[0]}</span>`;
  } else {
    summary.textContent = `${active.length} Active AIs (Auto-Route)`;
    pills.innerHTML = active.map(p => `<span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">${p.name.split(' ')[0]}</span>`).join('');
  }
  upgradeNativeSelectsToPremium(document.querySelector('header'));
}

function renderLiveLog() {
  const feed = document.getElementById('liveLogFeed');
  if (!feed) return;
  if (!state.logs.length) {
    feed.innerHTML = `<div class="text-xs text-muted py-6 text-center">No activity yet. Actions you run will appear here in real time.</div>`;
    return;
  }
  const dotColors = { emerald: 'bg-emeraldpro', crimson: 'bg-crimson', amber: 'bg-amberpro', ink: 'bg-ink' };
  feed.innerHTML = state.logs.map(l => `
    <div class="flex gap-2.5 items-start">
      <div class="mt-1.5 w-2 h-2 rounded-full shrink-0 ${dotColors[l.tone] || 'bg-ink'}"></div>
      <div class="min-w-0">
        <div class="flex items-center gap-1.5">
          <span class="text-[11px] font-bold text-ink">${escapeHtml(l.agent)}</span>
          <span class="text-[10px] text-muted">${escapeHtml(l.time)}</span>
        </div>
        <p class="text-[11px] text-muted leading-snug mt-0.5">${escapeHtml(l.msg)}</p>
      </div>
    </div>
  `).join('');
}

// Collapsible "कैसे इस्तेमाल करें" help: hidden by default, remembers open/closed per section on this device.
function ssiroKeepOpenState(key) {
  try { return (JSON.parse(localStorage.getItem('ssiro_open_v1') || '{}'))[key] === 1; } catch (e) { return false; }
}
function keepOpen(key) {
  return `data-keep-open="${escapeHtml(key)}"${ssiroKeepOpenState(key) ? ' open' : ''}`;
}
function helpToggle(key, html, label = 'कैसे इस्तेमाल करें') {
  return `<details class="ssiro-help" ${keepOpen('help_' + key)}><summary><span class="ssiro-help-ico">?</span><span>${label}</span><span class="ssiro-help-chev" aria-hidden="true">▾</span></summary><div class="ssiro-help-body">${html}</div></details>`;
}
if (!window.__ssiroKeepOpenBound) {
  window.__ssiroKeepOpenBound = true;
  document.addEventListener('toggle', (e) => {
    const d = e.target; const key = d && d.getAttribute && d.getAttribute('data-keep-open');
    if (!key) return;
    try { const m = JSON.parse(localStorage.getItem('ssiro_open_v1') || '{}'); if (d.open) m[key] = 1; else delete m[key]; localStorage.setItem('ssiro_open_v1', JSON.stringify(m)); } catch (err) {}
  }, true);
}

function moduleHeader(modId, extraRightHtml = '') {
  const m = AGENT_MODULES.find(x => x.id === modId);
  return `
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="ssiro-mod-icon w-9 h-9 rounded-2xl flex items-center justify-center shrink-0">
          <i data-lucide="${m.icon}" class="w-4 h-4"></i>
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <h1 class="text-base sm:text-lg font-bold tracking-tight text-ink truncate">${m.label}</h1>
            
          </div>
          <p class="text-xs text-muted truncate">${m.sub}</p>
        </div>
      </div>
      ${extraRightHtml ? `<div class="flex flex-wrap items-center gap-2 w-full sm:w-auto">${extraRightHtml}</div>` : ''}
    </div>
  `;
}



// =====================================================================
// LIVE CHANNEL SYNC: channel changes (thumbnail, title, new upload, views) appear within about a minute
// + proactive silent token renewal so the user is not asked to sign in again and again
// =====================================================================
let __livePollBusy = false, __liveLastPoll = 0, __liveThumbTs = 0, __thumbBust = Date.now();
// upload ids the sync leaves out on purpose (upcoming / never-started / 0-second): not "new" again on every poll
const __liveSkipIds = new Set();
function bustYtThumbs(ids) {
  const idset = ids ? new Set(ids) : null;
  document.querySelectorAll('img[src*="i.ytimg.com/vi/"]').forEach((im) => {
    const m = im.src.match(/i\.ytimg\.com\/vi\/([\w-]{11})\//);
    if (!m || (idset && !idset.has(m[1]))) return;
    im.src = im.src.split('?')[0] + '?cb=' + __thumbBust;
  });
}
function liveUserIsTyping() {
  const a = document.activeElement;
  return Boolean(a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable));
}
async function liveChannelPoll(force = false) {
  const o = state.oauth;
  if (__livePollBusy || !navigator.onLine) return;
  if (!force && (document.hidden || Date.now() - __liveLastPoll < 20000)) return;
  if (!(o.accessToken || o.ytApiKey) || typeof ytApiGet !== 'function') return;
  const vids = (state.videos || []).filter(v => /^[\w-]{11}$/.test(String(v.id || '')));
  if (!vids.length) return;
  __livePollBusy = true; __liveLastPoll = Date.now();
  try {
    let tokOk = true;
    if (o.accessToken) tokOk = await ensureFreshToken();
    const first = vids.slice(0, 50);
    let changed = false;
    // new uploads on the channel
    let newIds = [], missingIds = [];
    const chId = vids[0]?.channelId || '';
    if (/^UC[\w-]{22}$/.test(chId)) {
      try {
        const pl = await ytApiGet('playlistItems', { part: 'contentDetails', playlistId: 'UU' + chId.slice(2), maxResults: 10 });
        const known = new Set(vids.map(v => v.id));
        missingIds = (pl.items || []).map(x => x.contentDetails?.videoId).filter(id => id && !known.has(id));
        newIds = missingIds.filter(id => !__liveSkipIds.has(id));
      } catch (e) {}
    }
    const d = await ytApiGet('videos', { part: 'snippet,statistics', id: first.map(v => v.id).join(',') });
    const byId = {};
    (d.items || []).forEach(it => { byId[it.id] = it; });
    first.forEach((v) => {
      const it = byId[v.id]; if (!it) return;
      const t = it.snippet?.title || '';
      if (t && t !== v.title) { if (!v.optimizedTitle || v.optimizedTitle === v.title) v.optimizedTitle = t; v.title = t; changed = true; }
      const ds = it.snippet?.description;
      if (typeof ds === 'string' && ds !== v.description) { if (!v.optimizedDescription || v.optimizedDescription === v.description) v.optimizedDescription = ds; v.description = ds; changed = true; }
      const vw = parseInt(it.statistics?.viewCount || '0', 10);
      if (vw && vw !== v.views) { v.views = vw; changed = true; }
      const lk = parseInt(it.statistics?.likeCount || '0', 10);
      if (lk && lk !== v.likes) { v.likes = lk; changed = true; }
      const cm = parseInt(it.statistics?.commentCount || '0', 10);
      if (cm && cm !== v.commentCount) { v.commentCount = cm; changed = true; }
    });
    // thumbnails keep the same URL when changed, so re-fetch them with a fresh cache key every ~2 minutes
    // v231: every 10 min, and only the <img> tags are refreshed in place (no full redraw, no save): open lists, popups and scroll stay as they are
    if (force || Date.now() - __liveThumbTs > 600000) {
      __liveThumbTs = Date.now(); __thumbBust = Date.now();
      first.forEach((v) => { if (/i\.ytimg\.com\/vi\//.test(v.thumbUrl || '')) v.thumbUrl = v.thumbUrl.split('?')[0] + '?cb=' + __thumbBust; });
      bustYtThumbs(first.map(v => v.id));
    }
    // Full background sync on open (at most every 3 hours): only with a valid token and while no popup or typing is in progress.
    const modalOpen = !document.getElementById('modalBackdrop')?.classList.contains('hidden');
    const fullDue = tokOk && !modalOpen && !liveUserIsTyping() && Date.now() - Number(state.googleServices?.lastSyncAt || 0) > 3 * 3600000;
    if ((newIds.length || fullDue) && o.accessToken && o.connected !== false && typeof runUnifiedPostLoginSync === 'function') {
      await runUnifiedPostLoginSync(o.accessToken, { keepCurrentTab: true, silent: true });
      if (fullDue) __liveSkipIds.clear();
      const haveIds = new Set((state.videos || []).map(v => v.id));
      const stillOut = missingIds.filter(id => !haveIds.has(id));
      stillOut.forEach(id => __liveSkipIds.add(id));
      const realNew = newIds.filter(id => haveIds.has(id)).length;
      if (realNew) { try { showToast(`🆕 चैनल पर ${realNew} नया वीडियो मिला`, 'info'); } catch (e) {} }
    } else if (changed) {
      saveState();
      if (!liveUserIsTyping()) { try { renderAll(); } catch (e) {} }
    }
  } catch (e) { /* offline / quota: try again next tick */ }
  finally { __livePollBusy = false; }
}
setInterval(() => liveChannelPoll(false), 65000); // v231: just over the 60 s read cache, so every poll asks YouTube for fresh data
document.addEventListener('visibilitychange', () => { if (!document.hidden) liveChannelPoll(false); });
window.addEventListener('focus', () => liveChannelPoll(false));
setTimeout(() => liveChannelPoll(true), 6000);
// renew the Google token silently before it expires (no popup)
function keepGoogleSessionAlive() {
  try {
    const o = state.oauth;
    if (!o.clientId || o.refreshToken || !o.loggedIn || !(o.accessToken || o.tokenExpiresAt) || !navigator.onLine) return;
    if ((o.tokenExpiresAt || 0) - Date.now() < 6 * 60000 && Date.now() - __silentFailAt > 600000) silentGoogleReauth();
  } catch (e) {}
}
setInterval(keepGoogleSessionAlive, 60000);
setTimeout(keepGoogleSessionAlive, 4000);
setTimeout(keepGoogleSessionAlive, 12000);
