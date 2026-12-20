/* ===== AI Command Chat: one chat engine for the Chat screen and the floating chat =====
   - Sends without re-drawing the whole app (typed text, scroll and focus stay put)
   - "AI सोच रहा है…" bubble with elapsed time while waiting; Send button locked so nothing goes twice
   - Kind error card (no key / all AIs busy / no internet) with Retry and a button to the AI keys screen
   - Copy / delete per message, time + which AI answered, empty state with ready questions
   - Multi-line box: Enter sends, Shift+Enter new line; grows up to 5 lines; works on phones */
const CHAT = { busy: false, startedAt: 0, agent: null, timer: null };
const chatEn = () => (window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en');
const chatT = (hi, en) => (window.ssiroPick ? window.ssiroPick(hi, en) : (chatEn() ? en : hi));
const CHAT_AGENTS = [
  { re: /(thumb|थंबनेल|ctr|photo|फोटो)/i, id: 'thumb', hi: 'थंबनेल एजेंट', en: 'Thumbnail agent', task: 'general', role: 'Thumbnail Lab Agent' },
  { re: /(seo|title|desc|tag|टाइटल|टैग|डिस्क्रिप्शन)/i, id: 'seo', hi: 'SEO एजेंट', en: 'SEO agent', task: 'seo', role: 'SEO Surgeon Agent' },
  { re: /(clip|short|debate|कट|शॉर्ट्स|डिबेट|क्लिप)/i, id: 'clip', hi: 'क्लिप एजेंट', en: 'Clip agent', task: 'general', role: 'Live Clipper Agent' },
  { re: /(script|hook|स्क्रिप्ट|हुक)/i, id: 'script', hi: 'स्क्रिप्ट एजेंट', en: 'Script agent', task: 'general', role: 'Script Architect Agent' },
  { re: /(audit|retention|doctor|रिटेंशन|व्यू|views)/i, id: 'doctor', hi: 'चैनल डॉक्टर', en: 'Channel doctor', task: 'reasoning', role: 'Channel Doctor Agent' }
];
const CHAT_MAIN_AGENT = { id: 'main', hi: 'SSIRO मैनेजर', en: 'SSIRO manager', task: 'general', role: 'Master Manager Agent' };
const chatMgrName = () => { try { return (window.SSIRO_MANAGER && SSIRO_MANAGER.name()) || ''; } catch (e) { return ''; } };
const chatAgentFor = (q) => CHAT_AGENTS.find(a => a.re.test(q)) || (chatMgrName() ? { ...CHAT_MAIN_AGENT, hi: chatMgrName(), en: chatMgrName() } : CHAT_MAIN_AGENT);
const CHAT_SUGGEST = [
  { hi: 'मेरे सबसे कमज़ोर 5 वीडियो कौन से हैं?', en: 'Which are my 5 weakest videos?' },
  { hi: 'सबसे कमज़ोर वीडियो का टाइटल और 30-सेकंड हुक सुधारो', en: 'Fix the title and 30-sec hook of my weakest video' },
  { hi: 'इस हफ़्ते के लिए 3 लाइव टॉपिक सुझाओ', en: 'Suggest 3 live topics for this week' },
  { hi: 'मेरे चैनल की सबसे बड़ी कमी क्या है?', en: "What is my channel's biggest weakness?" }
];
const chatTime = (t) => t ? new Date(t).toLocaleTimeString(chatEn() ? 'en-IN' : 'hi-IN', { hour: 'numeric', minute: '2-digit' }) : '';

function chatMsgHtml(m, idx, compact) {
  const pad = compact ? 'px-3 py-2' : 'px-4 py-2.5';
  if (m.role === 'user') {
    return `<div class="flex justify-end group"><div class="max-w-[88%] sm:max-w-[80%]">
      <div class="rounded-2xl rounded-br-md ${pad} bg-ink text-white text-xs leading-relaxed whitespace-pre-wrap break-words">${escapeHtml(m.text)}</div>
      <div class="mt-0.5 flex justify-end gap-2 text-[10px] text-muted opacity-70 group-hover:opacity-100">${m.at ? `<span>${chatTime(m.at)}</span>` : ''}<button data-chat-act="del" data-i="${idx}" class="hover:text-crimson">${chatT('हटाएँ', 'Delete')}</button></div>
    </div></div>`;
  }
  if (m.error) {
    return `<div class="flex justify-start"><div class="max-w-[92%] sm:max-w-[85%] rounded-2xl rounded-bl-md ${pad} bg-amber-50 border border-amber-200 text-xs text-ink space-y-1.5">
      <div class="font-bold text-amber-800">${escapeHtml(m.text)}</div>
      ${m.detail ? `<details class="text-[10.5px] text-muted"><summary class="cursor-pointer">${chatT('कारण देखें', 'See why')}</summary><div class="mt-1 whitespace-pre-wrap break-words">${escapeHtml(m.detail)}</div></details>` : ''}
      <div class="flex flex-wrap gap-1.5 pt-0.5">
        ${m.retry ? `<button data-chat-act="retry" data-i="${idx}" class="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-ink text-white">${chatT('फिर से भेजें', 'Try again')}</button>` : ''}
        ${m.keys ? `<button data-chat-act="keys" class="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-white border border-warmborder text-ink">${chatT('AI keys खोलें', 'Open AI keys')}</button>` : ''}
        <button data-chat-act="del" data-i="${idx}" class="px-2 py-1 rounded-lg text-[10.5px] text-muted hover:text-crimson">${chatT('हटाएँ', 'Delete')}</button>
      </div>
    </div></div>`;
  }
  const who = [m.agent ? (chatEn() ? m.agent.en : m.agent.hi) : (m.provider || ''), m.ai ? m.ai : ''].filter(Boolean).join(' · ');
  return `<div class="flex justify-start group"><div class="max-w-[92%] sm:max-w-[85%]">
    <div class="rounded-2xl rounded-bl-md ${pad} bg-[#F7F6F2] border border-warmborder text-ink text-xs leading-relaxed break-words">
      ${who ? `<div class="text-[10px] font-bold text-crimson mb-1">${escapeHtml(who)}</div>` : ''}
      <div class="chat-rich">${formatAiRichHtml(m.text)}</div>
    </div>
    <div class="mt-0.5 flex gap-2.5 text-[10px] text-muted opacity-70 group-hover:opacity-100">${m.at ? `<span>${chatTime(m.at)}</span>` : ''}<button data-chat-act="copy" data-i="${idx}" class="hover:text-ink font-semibold">${chatT('कॉपी', 'Copy')}</button><button data-chat-act="del" data-i="${idx}" class="hover:text-crimson">${chatT('हटाएँ', 'Delete')}</button></div>
  </div></div>`;
}
function chatTypingHtml(compact) {
  const s = Math.max(0, Math.round((Date.now() - CHAT.startedAt) / 1000));
  const a = CHAT.agent || CHAT_MAIN_AGENT;
  return `<div class="flex justify-start" data-chat-typing><div class="rounded-2xl rounded-bl-md ${compact ? 'px-3 py-2' : 'px-4 py-2.5'} bg-[#F7F6F2] border border-warmborder text-xs text-muted flex items-center gap-2">
    <span class="inline-flex gap-1"><span class="w-1.5 h-1.5 rounded-full bg-crimson animate-bounce"></span><span class="w-1.5 h-1.5 rounded-full bg-crimson animate-bounce" style="animation-delay:.15s"></span><span class="w-1.5 h-1.5 rounded-full bg-crimson animate-bounce" style="animation-delay:.3s"></span></span>
    <span>${escapeHtml(chatEn() ? a.en : a.hi)} ${chatT('सोच रहा है', 'is thinking')}… <b class="text-ink">${s}s</b></span>
  </div></div>`;
}
function chatBoxInner(compact = false) {
  const list = state.chatMessages || [];
  if (!list.length && !CHAT.busy) {
    return `<div class="h-full flex flex-col items-center justify-center text-center gap-3 py-6 px-2">
      <div class="w-10 h-10 rounded-2xl bg-ink text-white flex items-center justify-center text-lg">✦</div>
      <div><div class="text-sm font-bold text-ink">${chatT('अपने चैनल के बारे में कुछ भी पूछें', 'Ask anything about your channel')}</div>
      <div class="text-[11px] text-muted mt-0.5">${chatT('AI आपके वीडियो, व्यूज़ और खुली स्क्रीन को देखकर जवाब देगा।', 'The AI sees your videos, views and the open screen.')}</div></div>
      <div class="flex flex-wrap justify-center gap-1.5 max-w-md">${CHAT_SUGGEST.slice(0, compact ? 2 : 4).map(q => `<button data-chat-act="ask" data-q="${escapeHtml(chatEn() ? q.en : q.hi)}" class="text-[11px] px-2.5 py-1.5 rounded-full bg-white border border-warmborder hover:border-ink text-ink text-left">${escapeHtml(chatEn() ? q.en : q.hi)}</button>`).join('')}</div>
    </div>`;
  }
  return list.map((m, i) => chatMsgHtml(m, i, compact)).join('') + (CHAT.busy ? chatTypingHtml(compact) : '');
}
function chatRepaint(forceBottom = false) {
  [['chatMessagesBox', false], ['floatChatMessages', true]].forEach(([id, compact]) => {
    const box = document.getElementById(id);
    if (!box) return;
    const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
    box.innerHTML = chatBoxInner(compact);
    if (forceBottom || nearBottom) box.scrollTop = box.scrollHeight;
  });
  ['sendChatBtn', 'floatSendBtn'].forEach(id => {
    const b = document.getElementById(id); if (!b) return;
    b.disabled = CHAT.busy; b.classList.toggle('opacity-60', CHAT.busy);
    if (id === 'sendChatBtn') b.textContent = CHAT.busy ? '…' : chatT('भेजें', 'Send'); // the floating send button is an icon
  });
}
function chatTypingTick() {
  document.querySelectorAll('[data-chat-typing]').forEach(el => { const box = el.parentElement; const w = document.createElement('div'); w.innerHTML = chatTypingHtml(box && box.id === 'floatChatMessages'); el.replaceWith(w.firstElementChild); });
}
function chatAutoGrow(el) { if (!el || el.tagName !== 'TEXTAREA') return; el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 120) + 'px'; }

async function ssiroChatSend(text, { pref = 'auto', speak = false, retryOf = -1, voice = false } = {}) {
  const txt = String(text || '').trim();
  if (!txt || CHAT.busy) return;
  if (!Array.isArray(state.chatMessages)) state.chatMessages = [];
  if (retryOf >= 0) state.chatMessages.splice(retryOf, 1); // the failed answer goes; the question stays
  else state.chatMessages.push({ role: 'user', text: txt, at: Date.now() });
  // history = what came before the question (on a retry of an older error the question is not the last message)
  let qIdx = state.chatMessages.length - 1;
  if (retryOf >= 0) { for (let k = Math.min(retryOf, state.chatMessages.length) - 1; k >= 0; k--) if (state.chatMessages[k].role === 'user') { qIdx = k; break; } }
  const history = state.chatMessages.slice(0, qIdx).filter(m => !m.error).slice(-8);
  const vids = state.videos || [];
  const weak = vids.map(x => ({ x, sc: computeVideoPerformanceScore(x) })).sort((a, b) => a.sc - b.sc);
  const push = (m) => { const msg = { at: Date.now(), role: 'assistant', ...m }; if (retryOf >= 0 && retryOf < state.chatMessages.length) state.chatMessages.splice(retryOf, 0, msg); else state.chatMessages.push(msg); if (state.chatMessages.length > 60) state.chatMessages = state.chatMessages.slice(-60); saveState(); };
  // Local answers — instant, no AI tokens
  if (vids.length && /(कमज़ोर|कमजोर|weak|खराब|low)\s*(\d+\s*)?(वीडियो|videos?)/i.test(txt)) {
    push({ agent: { hi: 'SSIRO (ऐप से)', en: 'SSIRO (from app)' }, text: chatT('सबसे कमज़ोर 5 वीडियो:\n', 'Weakest 5 videos:\n') + weak.slice(0, 5).map((w, i) => `${i + 1}. ${w.x.title} — ${Number(w.x.views || 0).toLocaleString('en-IN')} ${chatT('व्यू', 'views')}, score ${Math.round(w.sc)}`).join('\n') + chatT('\n\nकिसी को ठीक करने के लिए लिखें: "open seo <नाम के 2-3 शब्द>"', '\n\nTo fix one, type "open seo <2-3 title words>".') });
    chatRepaint(true); return;
  }
  const openM = txt.match(/^(seo|thumbnail|थंबनेल|clip|क्लिप)\s*(?:खोलो|open)\s+(.+)$/i) || txt.match(/^open\s+(seo|thumbnail|clip)\s+(.+)$/i);
  if (vids.length && openM) {
    const hit = (typeof findBestChannelVideoForTopic === 'function' && findBestChannelVideoForTopic(openM[2])) || vids.find(x => String(x.title).toLowerCase().includes(openM[2].toLowerCase()));
    if (!hit) { push({ agent: { hi: 'SSIRO (ऐप से)', en: 'SSIRO (from app)' }, text: chatT('वीडियो नहीं मिला — टाइटल के 2-3 शब्द लिखें।', 'Video not found — type 2–3 title words.') }); chatRepaint(true); return; }
    state.selectedVideoId = hit.id;
    state.activeTab = /seo/i.test(openM[1]) ? 'seo' : /clip|क्लिप/i.test(openM[1]) ? 'clipper' : 'thumbnail';
    saveState(); renderAll(); return;
  }
  const agent = chatAgentFor(txt);
  CHAT.busy = true; CHAT.startedAt = Date.now(); CHAT.agent = agent;
  saveState(); chatRepaint(true);
  clearInterval(CHAT.timer); CHAT.timer = setInterval(chatTypingTick, 1000);
  const v = (typeof getSelectedVideo === 'function' && getSelectedVideo()) || {};
  const avg = (k) => vids.length ? Math.round(vids.reduce((a, x) => a + (Number(x[k]) || 0), 0) / vids.length) : 0;
  const channelSummary = vids.length
    ? `Channel: ${state.oauth.channelTitle || 'Connected'} — ${vids.length} videos, avg views ${avg('views')}. Best: ${[...vids].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 3).map(x => `"${x.title}" (${x.views})`).join('; ')}. Weakest: ${weak.slice(0, 3).map(w => `"${w.x.title}" (${w.x.views} views)`).join('; ')}.${v.title ? ` Open video: "${v.title}" (views ${v.views || 0}, CTR ${v.ctr || 0}%, retention ${v.avgRetention || 0}%).` : ''}`
    : 'No channel synced yet.';
  let res;
  try {
    if (!navigator.onLine) throw Object.assign(new Error('offline'), { offline: true });
    res = await runMasterAI({
      taskType: agent.task, preferredProvider: pref, history, manual: true, ...(voice ? { maxTokens: 420, temperature: 0.8 } : {}),
      systemPrompt: (window.SSIRO_MANAGER && SSIRO_MANAGER.systemPrompt && (() => { try { return SSIRO_MANAGER.systemPrompt({ agent, voice, channelSummary }); } catch (e) { return ''; } })()) || `You are ${agent.role} inside SSIRO YT OS (a Hindi history YouTuber's studio: channels on Indian history, archaeology, inscriptions, debates). Live screen: [${typeof getLiveScreenStateSummary === 'function' ? getLiveScreenStateSummary() : ''}]. Context: ${channelSummary}. Reply in clear, natural Hindi (Devanagari; English terms where natural) unless the user writes in English. Be specific and practical, short paragraphs or short numbered points, no ### or *** clutter. If something is a guess, say so.`,
      userPrompt: txt,
      progressLabel: { hi: 'चैट: जवाब बना रहा है', en: 'Chat: writing the answer' }
    });
  } catch (e) { res = { text: '', providerUsed: e.offline ? 'offline' : 'API Error', err: String(e.message || e) }; }
  clearInterval(CHAT.timer); CHAT.busy = false; CHAT.agent = null;
  if (res && aiOk(res)) {
    push({ agent: { hi: agent.hi, en: agent.en }, ai: aiShortName(res.providerUsed), text: res.text });
    if (speak && window.SSIRO_MANAGER) { try { SSIRO_MANAGER.speak(res.text); } catch (e) {} }
  } else {
    const noKey = /^Demo/.test(res?.providerUsed || '') || (typeof getActiveProviders === 'function' && getActiveProviders().length === 0);
    const offline = res?.providerUsed === 'offline' || !navigator.onLine;
    push({
      error: true, retry: !noKey, keys: noKey || !offline,
      text: offline ? chatT('इंटरनेट नहीं है — कनेक्शन आते ही "फिर से भेजें" दबाएँ।', 'No internet — press "Try again" when you are back online.')
        : noKey ? chatT('अभी कोई AI key चालू नहीं है। AI Pool & 24/7 Kit में एक फ़्री Gemini या Groq key जोड़ें, फिर पूछें।', 'No AI key is working yet. Add a free Gemini or Groq key in AI Pool & 24/7 Kit, then ask again.')
        : chatT('अभी जवाब नहीं मिल पाया — सारी AI व्यस्त हैं या फ़्री सीमा पूरी है। 1 मिनट बाद "फिर से भेजें" दबाएँ।', 'Could not get an answer — all AIs are busy or out of free limit. Try again in a minute.'),
      detail: String(res?.err || res?.text || '').replace(/(sk-|AIza|gsk_|nvapi-|ghp_)[\w-]+/g, '•••').slice(0, 600)
    });
  }
  chatRepaint(true);
  try { renderHeaderAndPoolStatus?.(); } catch (e) {}
}

// One delegated listener for both chat boxes (they are re-drawn often)
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-chat-act]');
  if (!b) return;
  const act = b.getAttribute('data-chat-act'), i = Number(b.getAttribute('data-i'));
  const m = (state.chatMessages || [])[i];
  if (act === 'copy' && m) { if (typeof copyText === 'function') copyText(m.text, chatT('जवाब कॉपी हुआ', 'Answer copied')); else navigator.clipboard?.writeText(m.text); }
  else if (act === 'del' && m) { state.chatMessages.splice(i, 1); saveState(); chatRepaint(); }
  else if (act === 'retry' && m) { const q = [...state.chatMessages.slice(0, i)].reverse().find(x => x.role === 'user'); if (q) ssiroChatSend(q.text, { pref: document.getElementById('chatProviderSelect')?.value || 'auto', retryOf: i }); }
  else if (act === 'keys') { state.activeTab = 'autopilot'; saveState(); renderAll(); }
  else if (act === 'ask') { ssiroChatSend(b.getAttribute('data-q'), { pref: document.getElementById('chatProviderSelect')?.value || 'auto' }); }
});
