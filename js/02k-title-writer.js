// ============================================================================
// TITLE WRITER (v267): one writer for the words on a thumbnail AND for the video title.
// 1. Understand: what the script really says (claim, surprise, names, evidence, the viewer's question).
// 2. Write many lines, each from another angle. 3. A separate, strict reader throws the weak ones out and keeps the best.
// When no AI answers, nothing is made up: status "fail", the Lab says so and nothing is sent.
// ============================================================================
const TITLE_VOICE = `HOW A GOOD LINE SOUNDS (for every title and every thumbnail line):
- Say it aloud. It must be a sentence or question that a well-read Hindi speaker would really say to a friend about THIS video. Simple spoken Hindi, whole and grammatical (gender, number, case endings, verb).
- It holds ONE concrete thing from the video (a person, place, text, inscription, coin, object, year, number) and ONE thing about it that makes people stop: a contradiction, an unanswered "who / when / why / from where", what was missing, the evidence itself, the consequence.
- Ask the exact question, never a stock one. "मंदिर किस राजा ने बनवाया?" is a question; "प्रमाण क्या?" is not.
- Names the way Hindi readers know them, spelled exactly as in the material, with every matra. No row of search keywords, no lowercase English words inside a Hindi line, no textbook nouns (उत्कृष्टता, परिप्रेक्ष्य, विश्लेषण), no translated English.
- True: only what the material says. What is disputed is asked, not declared. No invented number, name or discovery. If the video answers the question, do not give the answer away.
- No hype (खुलासा, सनसनी, चौंकाने वाला, रहस्य, हैरान, बड़ा सच), no insult to a faith, caste or community.
GOOD (thumbnail line | line  ->  video title):
 "1600 साल, | ज़ंग नहीं लगी"  ->  "दिल्ली का लौह स्तंभ खुले में खड़ा है, फिर भी ज़ंग क्यों नहीं लगती?"  (one object, one fact that should not be possible)
 "नदी थी, गई कहाँ?"  ->  "सरस्वती नदी कैसे सूखी? घग्गर की रेत में मिला पुराना रास्ता"  (what is missing, then the evidence)
 "सिक्के पर बुद्ध, | लिपि यूनानी"  ->  "कनिष्क के सिक्के पर बुद्ध का नाम यूनानी अक्षरों में क्यों लिखा है?"  (two things that do not seem to belong together)
 "यह लिपि भूले कैसे?"  ->  "अशोक के शिलालेख 1000 साल तक कोई पढ़ क्यों नहीं पाया?"  (a plain human question)
BAD, and why:
 "iron pillar delhi | किसी और कब?"  (search keywords, broken Hindi)
 "नालंदा | प्रमाण क्या?", "लौह स्तंभ | दावा या प्रमाण?", "अशोक | कब और कहाँ?"  (a name plus a stock tail: fits any video, says nothing)
 "लौह स्तंभ का रहस्य", "इतिहास का बड़ा सच"  (announces instead of saying it)
 "प्राचीन भारतीय धातुकर्म की उत्कृष्टता"  (a school book)
 "सरस्वती नदी सूखी मिली खोज"  (not a sentence)`;
const TITLE_ANGLES = {
  question: 'the plain question a viewer has', contradiction: 'two facts that do not seem to fit together', evidence: 'one object, line or place that shows it', missing: 'what was not there, or not for how long',
  who: 'the person who did or decided it', where: 'the place or the road it came by', when: 'the year, the age, the order in time', why: 'the reason behind it',
  detail: 'one small thing everybody can see but nobody notices', claim: 'what the other side says, put to the test', consequence: 'what follows if it is true'
};
const TITLE_STOCK_RE = /(?:^|\|\s*|[:,]\s*)(?:असली |पूरा |क्या है |इसका )?(?:(?:प्रमाण|सबूत|सच|सच्चाई|सत्य|रहस्य|इतिहास|कहानी|फ़र्क|अंतर|समानता)(?: क्या(?: है)?| देखिए| जानिए)?|(?:दावा|दावे|देवता|दावत) या (?:प्रमाण|सबूत)|कब और (?:कहाँ|कहां|क्यों|कैसे)|किस(?:ने|ी) और कब|स्रोत क्या कहते(?: हैं)?|पुरातत्व क्या कहता(?: है)?|क्या समान|क्या अंतर|एक या अलग|पहचानिए|जवाब प्रमाण से|कौन सही)\s*[?!।]*\s*$/;
const TITLE_HYPE_RE = /खुलासा|सनसनी|चौंका|हैरान|होश उड़|बवाल|धमाका|तहलका|शॉकिंग|shocking|बेनकाब|सबसे बड़ा (?:सच|झूठ|रहस्य)|कोई नहीं जानता|किसी को नहीं पता|99 ?%|असली सच|पूरा सच|पूरी पड़ताल|पूरा विश्लेषण|बोलती बंद|मुँह ?तोड़|मुंह ?तोड़|धज्जि|!!|\?\?/i;
const TITLE_END_RE = /(?:^|\s)(?:का|की|के|में|को|ने|और|या|कि|जो|बनाम|तो|एवं|व)\s*[?!।]*$/;
const titleClean = (v, n = 120) => String(v ?? '').normalize('NFC').replace(/\*+/g, '').replace(/^[\s"'“”‘’]+|[\s"'“”‘’]+$/g, '').replace(/[—–]/g, ',').replace(/\s+/g, ' ').replace(/\s+([?!,।])/g, '$1').trim().slice(0, n);
const titleNorm = (t) => String(t || '').normalize('NFC').replace(/[|?!।.,"'\s:]+/g, '').toLowerCase();
const titleWords = (t) => String(t || '').toLowerCase().replace(/[|?!।.,"'“”:()]/g, ' ').split(/\s+/).filter(w => w.length > 1);
// How much two lines share: 0 = nothing, 1 = the same words
function titleAlike(a, b) { const x = new Set(titleWords(a)), y = new Set(titleWords(b)); if (!x.size || !y.size) return 0; return [...x].filter(w => y.has(w)).length / Math.min(x.size, y.size); }
// A script says "पाँच सौ साल", the line says 500: the same number
const TITLE_NUM = { एक: 1, दो: 2, तीन: 3, चार: 4, पाँच: 5, पांच: 5, छह: 6, छः: 6, सात: 7, आठ: 8, नौ: 9, दस: 10, ग्यारह: 11, बारह: 12, तेरह: 13, चौदह: 14, पंद्रह: 15, सोलह: 16, सत्रह: 17, अठारह: 18, उन्नीस: 19, बीस: 20, पच्चीस: 25, तीस: 30, चालीस: 40, पचास: 50, साठ: 60, सत्तर: 70, अस्सी: 80, नब्बे: 90, डेढ़: 1.5, ढाई: 2.5 };
function titleSpokenNumbers(text) {
  const out = new Set(), w = String(text || '').normalize('NFC').split(/[^\u0900-\u097F\d]+/), val = (x) => TITLE_NUM[x] ?? (/^\d+$/.test(x || '') ? Number(x) : null), unit = { सौ: 100, हज़ार: 1000, हजार: 1000, लाख: 100000 };
  w.forEach((x, i) => { const v = val(x), u = unit[w[i + 1]]; if (v !== null) { out.add(v); if (u) out.add(v * u); } if (unit[x] && val(w[i - 1]) === null) out.add(unit[x]); if (/^साढ़े$/.test(x) && val(w[i + 1]) !== null && unit[w[i + 2]]) out.add((val(w[i + 1]) + 0.5) * unit[w[i + 2]]); });
  return out;
}
// A question gets its question mark
const titleAsk = (t) => { const last = String(t).split(/[?|:।]/).pop(); return !/[?!।]$/.test(t) && /(?:^|\s)(?:कौन|क्यों|कैसे|कब|कहाँ|कहां|किस\S*|कितन\S*|क्या|kaun|kyu\w*|kaise|kab|kaha\w*|kis|kisne|kitn\w*|kya)(?:\s|$)/i.test(last) ? `${t}?` : t; };
// Only what a machine can judge for sure. Taste, truth and grammar are judged by the second AI. '' = fine
function titleLineProblem(text, { material = '', thumb = true, style = '' } = {}) {
  const t = titleClean(text, 200), lines = t.split(/\s*\|\s*/).filter(Boolean);
  if (!t) return 'empty';
  const words = thumbHeadlineWords(t);
  if (thumb) {
    if (!/[\u0900-\u097f]/.test(t)) return 'not in Hindi letters';
    const all = thumbVisLen(lines.join(' ')); // letters as the eye counts them decide, not only the number of words
    if (lines.length > 2 || lines.some(l => thumbVisLen(l) > 18) || words.length > 7 || all > (words.length > 5 ? 27 : 31)) return 'too long for a phone';
    if (words.length < 2) return 'one word says nothing';
    if (TITLE_STOCK_RE.test(t)) return 'stock line';
  } else if (!seoTitleComplete(t) || t.length > 92) return 'length or unfinished';
  if (TITLE_HYPE_RE.test(t)) return 'hype';
  if ((!/\?$/.test(t) && TITLE_END_RE.test(t)) || (thumb && lines.length === 1 && /[,:]$/.test(t))) return 'unfinished';
  // English words inside Hindi: a proper name or an abbreviation is fine, a search keyword is not
  if (/[\u0900-\u097f]/.test(t) && (t.match(/(?<![A-Za-z])[a-z][a-z]{2,}/g) || []).some(w => !/^(?:the|and|for|with|from|not|was|are|vs)$/.test(w))) return 'lowercase English keywords';
  if (style === 'hindi' && !/[\u0900-\u097f]/.test(t)) return 'not in Hindi letters';
  const mat = thumbDigits(material);
  if (mat.trim().length > 40) { const spoken = titleSpokenNumbers(mat); if ((thumbDigits(t).match(/\d+/g) || []).some(n => !new RegExp(`(?<!\\d)${n}(?!\\d)`).test(mat) && !spoken.has(Number(n)))) return 'number not in the material'; }
  return '';
}
// One place where a misspelt NAME is put right: same consonants (doubled ones count once) and the same vowel sounds as a word of the material.
// "बोध" -> "बौद्ध" yes; "दावा" -> "देवता" or "किसने" -> "किसी" never.
function thumbHeadlineSpellFix(text, material = '') {
  const t = String(text || '');
  const mat = [...new Set(String(material || '').normalize('NFC').split(/[^\u0900-\u097F]+/).filter(w => w.length > 2))];
  if (!t || !mat.length) return t;
  const has = new Set(mat), skel = (w) => w.normalize('NFD').replace(/\u093C/g, '').replace(/([\u0915-\u0939])\u094D(?=[\u0915-\u0939])/g, (m, c) => ({ द: '', त: '', च: '', क: '', ट: '', ज: '', ब: '', प: '' }[c] ?? m)).replace(/[\u0900-\u0903\u093E-\u094D]/g, '');
  const vow = (w) => [...w].map(ch => ({ 'ो': 'o', 'ौ': 'o', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'e', 'ा': 'a' })[ch] || '').join('');
  return t.replace(/[\u0900-\u097F]+/g, (w) => {
    if (has.has(w.normalize('NFC')) || w.length < 3 || THUMB_SPELL_SKIP.has(w) || TITLE_COMMON.has(w)) return w;
    const hit = mat.filter(m => m[0] === w[0] && skel(m) === skel(w) && vow(m) === vow(w) && skel(w).length > 1);
    return hit.length === 1 ? hit[0] : w;
  });
}
const TITLE_COMMON = new Set('दिन दीन बल बाल कल काल कला काला फल फूल मूल मिल मेल सब साब सुना सोना जल जाल जला मत मति पता पिता बना बनी बने किसी किसने कौन कोन लोग मान मन मौन शक शेष देश दिश और ओर बात बता बताता गया गई नया नाय राज राजा रोज़'.split(' '));

// ---------- the material ----------
function titleMaterial(parts, max = 9000) { return sampleThumbSource(parts.filter(Boolean).map(x => String(x).trim()).filter((x, i, a) => x && a.indexOf(x) === i).join('\n\n'), max); }

const TITLE_WRITER_SYS = `You write titles for a Hindi YouTube channel on Indian history, archaeology and Sanatan culture. You are a working Hindi copywriter with a historian's care for facts, not an SEO tool.
Work in this order:
1. READ the whole material. Note for yourself what it really says: the claim, the thing that surprises, the names, the evidence, and the one question a viewer has in mind when he sees the topic.
2. WRITE 14 candidates. Each one comes from a different thought, not from different wording of one thought; use at least 7 different angles. For each: the words on the thumbnail and the video title that belongs to them. They are one pitch in two parts: the thumbnail line stops the thumb, the title says what the video is about. The title does not repeat the thumbnail's words (the main name may appear in both).
THUMBNAIL LINE: 2 to 5 words (6 only if all are short), one line or two joined by " | ", at most about 15 letters a line, Devanagari.
VIDEO TITLE: one natural Hindi sentence or question, 40 to 70 characters, the main name early, no hashtag, no emoji. A second part after "|" or ":" only when it adds a new fact.
${TITLE_VOICE}
ANGLES: ${Object.entries(TITLE_ANGLES).map(([k, v]) => `${k} = ${v}`).join('; ')}.
Return STRICT JSON only: {"understood":{"about":"1 Hindi sentence","claim":"Hindi","surprise":"Hindi: the one thing people do not expect","question":"Hindi: the question in the viewer's mind","evidence":"Hindi: what the video shows","names":["main names, spelled exactly as in the material"]},"candidates":[{"angle":"id","thumb":"...","title":"...","shows":"English, max 20 words: what the picture must show so that this line makes sense"}]}`;
const TITLE_CRITIC_SYS = `You are the strictest reader of a Hindi history channel: a 40-year-old from Uttar Pradesh who scrolls on a phone, reads a lot, and hates clickbait, keyword titles and stiff Hindi. You did not write these lines and owe them nothing.
Read every candidate aloud. THROW OUT a line when: nobody would say it like that; the grammar or a word is wrong; it could stand on a hundred other videos; you cannot tell what the video is about from line and title together; it only announces (रहस्य, सच, इतिहास) instead of saying something; the material does not support it, or it states a disputed thing as settled; it is an answer that makes the video needless; the title repeats the thumbnail line.
Then KEEP 6, best first. The first THREE must come from three clearly different thoughts (three angles, three different words at the centre, not the same question asked again) and each must be good enough to be the only one. If fewer than 6 survive, write better ones yourself by the same rules (n = 0). You may repair a word, a matra or an ending.
For each kept line give the video title in 3 styles, same meaning, each natural in its own way, 40 to 70 characters: "hindi" (Devanagari only), "hinglish" (the way people type Hindi in Roman letters, names capitalised), "mix" (a Hindi sentence in Devanagari with the 1 or 2 names people search written in English with capital letters). Say which style will bring this video the most viewers as "best" (0, 1 or 2).
Also give the thumbnail line in Roman Hindi ("hinglish") and in short natural English ("english").
${TITLE_VOICE}
Return STRICT JSON only: {"out":[{"n":3,"why":"max 6 words"}],"keep":[{"n":5,"angle":"id","score":8,"thumb":"...","hinglish":"...","english":"...","shows":"English, max 20 words: what the picture shows","photo":"2-5 English words to search a museum or Wikimedia archive for the ONE real thing this line speaks of (e.g. \"Delhi iron pillar\"), empty if it is only the main person","titles":["hindi","hinglish","mix"],"best":0,"why":"1 short Hindi line: why a viewer stops here"}]}`;

// -> { ok:true, by, understood, picks:[{angle, thumb, titles:[{style,title}], best, ...}] } or { ok:false, why }
async function writeTopicTitles({ title = '', material = '', extra = '', voice = '', used = [], locked = '', fresh = false, need = 3, deadlineMs = 75000 } = {}) {
  const mat = titleMaterial([title, material]), check = (t, o) => titleLineProblem(t, { material: `${mat}\n${extra}`, ...o });
  const input = `WORKING TITLE (may be only keywords; do not copy its style): ${title || '-'}\n${extra ? `${extra}\n` : ''}${voice ? `Titles of this channel that did well (for voice only, not for content):\n${voice}\n` : ''}${used.length ? `Already used for this topic, do not offer again: ${used.join(' ; ')}\n` : ''}${locked ? `The thumbnail already says "${locked}": write titles that go with it.\n` : ''}MATERIAL:\n${mat}`;
  let last = 'AI से जवाब नहीं आया';
  for (let round = 0, notes = ''; round < 2; round++) {
    const w = await runMasterAI({ taskType: 'reasoning', json: true, maxTokens: 3600, temperature: 0.9, deadlineMs, fresh: fresh || round > 0, systemPrompt: TITLE_WRITER_SYS, userPrompt: input + notes, demoFallbackFn: () => '' }).catch(() => null);
    if (!aiOk(w)) return { ok: false, why: titleAiWhy(w) };
    const pw = extractJsonFromAI(w.text) || {}, seen = new Set(), bad = [];
    const cand = (Array.isArray(pw.candidates) ? pw.candidates : []).map(c => ({ angle: String(c?.angle || '').trim(), thumb: titleClean(c?.thumb, 60), title: titleAsk(titleClean(c?.title)), shows: titleClean(c?.shows, 160) })).filter(c => {
      const p = check(c.thumb, {}) || (seen.has(titleNorm(c.thumb)) ? 'twice' : ''); seen.add(titleNorm(c.thumb));
      if (p) bad.push(`"${c.thumb}" (${p})`); return !p;
    });
    if (cand.length < 3) { last = 'AI की लाइनें काम की नहीं निकलीं'; notes = `\n\nYour last lines were refused: ${bad.slice(0, 8).join(', ')}. Write new ones.`; continue; }
    const und = pw.understood && typeof pw.understood === 'object' ? pw.understood : {};
    const c = await runMasterAI({ taskType: 'reasoning', json: true, maxTokens: 3000, temperature: 0.3, deadlineMs, fresh: fresh || round > 0, systemPrompt: TITLE_CRITIC_SYS, userPrompt: `WHAT THE VIDEO SAYS: ${[und.about, und.claim, und.surprise, und.question, und.evidence].filter(Boolean).join(' | ')}\n\nCANDIDATES (n. [angle] thumbnail line -> video title):\n${cand.map((x, i) => `${i + 1}. [${x.angle}] ${x.thumb} -> ${x.title}`).join('\n')}\n\nMATERIAL (to check the facts and the spelling of names):\n${titleMaterial([title, material], 5000)}`, demoFallbackFn: () => '' }).catch(() => null);
    // without the second reader the lines are not checked for sense: that is no finished work
    if (!aiOk(c)) return { ok: false, why: titleAiWhy(c) };
    const pc = extractJsonFromAI(c.text) || {}, picks = [];
    for (const k of Array.isArray(pc.keep) ? pc.keep : []) {
      const src = cand[Number(k?.n) - 1] || {}, thumb = titleClean(k?.thumb || src.thumb, 60), angle = TITLE_ANGLES[k?.angle] ? k.angle : src.angle || '';
      if (check(thumb, {})) { bad.push(`"${thumb}" (${check(thumb, {})})`); continue; }
      const raw = Array.isArray(k?.titles) ? k.titles.map(x => (typeof x === 'object' && x ? x.title : x)) : [], titles = [];
      [raw[0] || src.title, raw[1], raw[2]].forEach((t, i) => { const s = titleAsk(i === 2 ? titleCaps(titleClean(t)) : titleClean(t)); if (s && !check(s, { thumb: false, style: i === 0 ? 'hindi' : '' })) titles.push({ style: seoTitleStyleOf(s), title: s }); });
      if (!titles.length && src.title && !check(src.title, { thumb: false })) titles.push({ style: seoTitleStyleOf(src.title), title: src.title });
      if (!titles.length) { bad.push(`title of "${thumb}"`); continue; }
      if (picks.some(p => titleNorm(p.thumb) === titleNorm(thumb))) continue;
      const bestT = raw[Number(k?.best)] || '', best = Math.max(0, titles.findIndex(x => titleNorm(x.title) === titleNorm(bestT)));
      picks.push({ angle, thumb, hinglish: titleClean(k?.hinglish, 60), english: titleClean(k?.english, 60), shows: titleClean(k?.shows || src.shows, 160), photo: /^[\w ,.'()\u00C0-\u024F-]{4,70}$/.test(String(k?.photo || '').trim()) ? String(k.photo).trim() : '', titles, best, why: titleClean(k?.why, 140), score: Math.max(1, Math.min(10, Number(k?.score) || 0)) || null });
    }
    const out = titleSpread(picks, need);
    if (out.length >= need) return { ok: true, by: w.providerUsed || 'AI', understood: { about: titleClean(und.about, 240), claim: titleClean(und.claim, 240), surprise: titleClean(und.surprise, 240), question: titleClean(und.question, 200), evidence: titleClean(und.evidence, 240) }, picks: out.slice(0, 6), dropped: bad.length + (Array.isArray(pc.out) ? pc.out.length : 0), at: Date.now() };
    last = 'तीन अलग और अच्छी लाइनें नहीं बनीं'; notes = `\n\nThe reader kept too few of your last lines${bad.length ? ` (refused: ${bad.slice(0, 8).join(', ')})` : ''}. Write new candidates from other thoughts.`;
  }
  return { ok: false, why: last };
}
// The first three differ in angle and in words; what is too close to them goes to the back
function titleSpread(picks, need = 3) {
  const lead = [], rest = [];
  picks.forEach(p => { const near = lead.some(q => q.angle === p.angle || titleAlike(q.thumb, p.thumb) > 0.6); (lead.length < need && !near ? lead : rest).push(p); });
  while (lead.length < need) { const i = rest.findIndex(p => !lead.some(q => titleAlike(q.thumb, p.thumb) > 0.6)); if (i < 0) break; lead.push(rest.splice(i, 1)[0]); }
  return lead.length < need ? lead : [...lead, ...rest];
}
const titleCaps = (t) => /[\u0900-\u097f]/.test(t) ? t.replace(/(?<![A-Za-z'])[a-z][a-z]{2,}/g, w => /^(?:the|and|for|with|from|vs)$/.test(w) ? w : w[0].toUpperCase() + w.slice(1)) : t;
function titleAiWhy(r) { const by = String(r?.providerUsed || ''); return /^Demo/.test(by) ? 'AI key नहीं है या बंद है (24/7 Kit → AI Pool)' : /429|quota|rate/i.test(String(r?.text || '')) ? 'AI की फ़्री लिमिट अभी पूरी है' : 'AI से जवाब नहीं आया'; }

// ---------- Thumbnail Lab ----------
// The lines of the topic on screen, or null
const thumbTitlesOf = (tl = state.thumbLab) => tl.titleAI && tl.titleAI.key === thumbTopicKey(tl) ? tl.titleAI : null;
async function thumbWriteTitles(tl, title, facts, { fresh = false } = {}) {
  const key = thumbTopicKey(tl), old = thumbTitlesOf(tl), s = tl.sense?.title === String(title || '').trim() ? tl.sense : null, card = tl.topicCard?.key === key ? tl.topicCard : null;
  const extra = [s?.understood ? `Summary: ${s.understood}` : '', card ? `Subject: ${[card.subject, card.subjectEn, card.era, card.place].filter(Boolean).join(', ')}` : ''].filter(Boolean).join('\n');
  const used = fresh && old?.picks ? old.picks.map(p => p.thumb) : [];
  const r = await writeTopicTitles({ title, material: facts, extra, voice: typeof topChannelTitles === 'function' ? topChannelTitles('', 8) : '', used, fresh });
  if (thumbTopicKey(tl) !== key) return null; // another topic meanwhile
  tl.titleAI = { key, ...r, at: Date.now() };
  return tl.titleAI;
}
// Puts the approved lines on the concepts: concept 1 = line 1 ... Without approved lines the places stay empty.
function thumbTitlesApply(tl) {
  const T = thumbTitlesOf(tl), P = T?.ok ? T.picks : [];
  (tl.concepts || []).forEach((c, i) => { const p = P[i]; Object.assign(c, { hookHindi: p?.thumb || '', hookHinglish: p?.hinglish || '', hookEnglish: p?.english || '', angle: p?.angle || '' }); });
  tl.hooksPreview = P.slice(0, 3).map(p => ({ hindi: p.thumb, hinglish: p.hinglish, english: p.english, score: p.score }));
  delete tl.hookWarn;
}
// The title set that belongs to a design: the line on it was written together with these titles
function thumbTitlesFor(tl, vr) {
  const T = thumbTitlesOf(tl); if (!T?.ok || !vr) return null;
  const h = titleNorm(`${vr.hook1 || ''}${vr.hook2 || ''}`);
  return T.picks.find(p => titleNorm(p.thumb) === h) || T.picks.find(p => titleNorm(p.thumb) === titleNorm(vr.hookFrom)) || null;
}
// Nothing leaves the app without a finished headline. '' = fine
function thumbHeadlineMissing(tl, vr) {
  if (!vr) return '';
  if (!String(vr.hook1 || '').trim()) { const T = thumbTitlesOf(tl); return `हेडलाइन नहीं बनी${T && !T.ok ? `: ${T.why}` : ''}। "Write headlines" दबाएँ या खुद लिखें`; }
  if (!thumbTitlesOf(tl)?.ok && !vr.typed && !tl.customLockedHook) return 'यह हेडलाइन पुराने तरीके की है। "Write headlines" दबाएँ या खुद लिखें';
  const mine = titleNorm(`${vr.hook1}${vr.hook2 || ''}`), twin = (tl.variants || []).find(v => v.id < vr.id && titleNorm(`${v.hook1}${v.hook2 || ''}`) === mine);
  return twin && !tl.hookLocked && !tl.customLockedHook && !vr.typed && !twin.typed ? `${vr.id} और ${twin.id} की हेडलाइन एक ही है। "Write headlines" दबाएँ` : '';
}
if (typeof window !== 'undefined') Object.assign(window, { writeTopicTitles, titleLineProblem, thumbHeadlineSpellFix, thumbWriteTitles, TITLE_VOICE });
