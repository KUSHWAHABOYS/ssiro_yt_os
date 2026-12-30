// ============================================================================
// THUMBNAIL DIRECTOR (v265)
// 1. Story: what kind of topic is this, who are the main subjects, how are they related, what proves it.
//    Headline, photo search, layout and prompt all start from this one understanding.
// 2. Layout families that fit the kind of topic (half & half, matches, source and copy, zoom, reveal...),
//    each with a place of its own for the presenter.
// 3. The presenter: which of his photos, which way he faces, where he looks, what his hand does, which expression.
// ============================================================================
const STORY_KINDS = {
  similarity: { hi: 'समानता', say: 'knowing half-smile, one eyebrow up', two: true, fams: ['merge', 'match', 'twin'], idea: 'these two look surprisingly alike', face: 'a knowing half-smile, one eyebrow slightly raised, bright steady eyes: "see how alike they are?"' },
  copy_claim: { hi: 'किसने किससे लिया', say: 'questioning but sure, one eyebrow up', two: true, fams: ['trace', 'merge', 'match'], idea: 'did one of them come from the other', face: 'a questioning but sure look: one eyebrow raised, lips closed, steady eyes' },
  comparison: { hi: 'तुलना', say: 'calm, sure, explaining', two: true, fams: ['twin', 'match', 'trace'], idea: 'the difference between these two', face: 'calm and sure, lively eyes, mouth slightly open as if explaining the difference' },
  debunk: { hi: 'दावे की जाँच', say: 'firm and sure, slight half-smile', fams: ['crack', 'zoom', 'reveal'], idea: 'the claim does not hold against the proof', face: 'firm and sure, level chin, a slight half-smile: "here is the proof"' },
  evidence: { hi: 'प्रमाण', say: 'bright eyes, light smile', fams: ['zoom', 'reveal', 'giant'], idea: 'one real piece of evidence says it', face: 'bright interested eyes and a light smile, like someone showing an important find' },
  discovery: { hi: 'खोज', say: 'bright eyes, light smile', fams: ['reveal', 'zoom', 'giant'], idea: 'something real has been found', face: 'bright interested eyes, eyebrows a little raised, a light smile of discovery' },
  mystery: { hi: 'रहस्य', say: 'calm, knowing eyes, closed mouth', fams: ['reveal', 'zoom', 'giant'], idea: 'an open question around one real thing', face: 'calm and intense, slightly narrowed knowing eyes, closed mouth' },
  timeline: { hi: 'कब', say: 'calm and curious', fams: ['giant', 'zoom', 'reveal'], idea: 'when it really happened', face: 'calm, sure and curious, one eyebrow slightly raised' },
  biography: { hi: 'जीवन / परिचय', say: 'warm, respectful smile', fams: ['giant', 'reveal', 'zoom'], idea: 'who this really was', face: 'warm, respectful and sure, a gentle closed-mouth smile' },
  tribute: { hi: 'सम्मान', say: 'proud, gentle smile', fams: ['giant', 'reveal', 'zoom'], idea: 'honour to this person or heritage', face: 'proud and respectful, soft eyes, a gentle smile' },
  explainer: { hi: 'समझाना', say: 'friendly, explaining', fams: ['zoom', 'giant', 'reveal'], idea: 'one clear thing explained', face: 'friendly and sure, lively eyes, mouth slightly open as if explaining' }
};
// what a known figure looks like in real art, and what to search for. "with" = beside a figure of that kind the matching art style is wanted.
const STORY_LOOKS = {
  'Gautama Buddha': { show: 'the Buddha: calm face, half-closed eyes, topknot, long earlobes', greek: { show: 'a Gandhara stone Buddha: wavy hair with a topknot, straight nose, half-closed eyes, robe with deep folds', search: ['Gandhara Buddha head', 'Standing Buddha Gandhara'] }, search: ['Buddha statue Sarnath', 'Buddha head Gandhara'], points: ['the wavy hair gathered in a knot', 'the straight nose and calm face', 'the folds of the cloth'] },
  Apollo: { greek: 1, show: 'a marble Apollo: young beardless face, wavy hair tied in a knot above the forehead', search: ['Apollo Belvedere', 'Apollo marble head'], points: ['the wavy hair gathered in a knot', 'the straight nose and calm face', 'the folds of the cloth'] },
  Zeus: { greek: 1, show: 'a marble Zeus: full curly beard, thick hair, strong brow', search: ['Zeus bust Otricoli', 'Zeus statue marble'] },
  Heracles: { greek: 1, show: 'a marble Heracles: muscular, short curly beard, lion skin and club', search: ['Farnese Hercules', 'Heracles statue marble'] },
  'Alexander the Great': { greek: 1, show: 'a marble or coin portrait of Alexander: beardless, lion-like hair swept up from the forehead', search: ['Alexander the Great bust marble', 'Alexander the Great coin'] },
  'Menander I': { greek: 1, show: 'the portrait of Menander on his own silver coin', search: ['Menander I coin'] },
  Vajrapani: { show: 'the Gandhara figure of Vajrapani with the thunderbolt, muscular and bearded', search: ['Vajrapani Gandhara', 'Vajrapani Heracles Gandhara'] },
  Krishna: { show: 'Krishna in classical Indian art: peacock feather, flute', search: ['Krishna sculpture', 'Krishna painting'] },
  Rama: { show: 'Rama in classical Indian art: bow in hand, crown', search: ['Rama sculpture', 'Rama painting'] },
  Shiva: { show: 'Shiva in classical Indian sculpture: matted hair, crescent moon', search: ['Shiva sculpture', 'Shiva bronze Nataraja'] },
  Vishnu: { show: 'Vishnu in classical Indian sculpture: tall crown, four arms', search: ['Vishnu sculpture'] },
  Ashoka: { show: 'Ashoka as shown in ancient reliefs', search: ['Ashoka relief Kanaganahalli', 'Ashoka relief Sanchi'] },
  Mahavira: { show: 'a seated Mahavira image: calm face, short curls, lion emblem', search: ['Mahavira statue'] },
  Jesus: { show: 'Jesus in early Christian art', search: ['Christ Pantocrator icon', 'Jesus mosaic'] }
};
const STORY_STOP = /\b(creator|presenter|host|narrator|youtuber|he|him|his)\b/i;
const storyClean = (v, n = 160) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);

// ---------- 1. The story ----------
const STORY_RX = [
  ['copy_claim', /नक़?ल|कॉपी|चुरा|चोरी|से लिया|से लिए|से ली\b|से आया|से निकल|उधार|\bcop(?:y|ied)\b|\bstole|borrowed|derived from|inspired by/i],
  ['similarity', /समानता|समान|एक\s*जैस|मिलत[ेाी]|मिलता-जुलता|रिश्ता|संबंध|सम्बन्ध|similar|parallel|alike|same as|resembl/i],
  ['comparison', /अंतर|फ़र्क|फर्क|तुलना|बनाम|\bvs\.?\b|versus|differen|compar/i],
  ['debunk', /झूठ|मिथक|मिथ्या|पोल खोल|खंडन|दावे|दावा|सच क्या|का सच|फ़ेक|फेक|फर्जी|गलत|\bfake\b|\bmyth\b|debunk|expos|\bclaim/i],
  ['mystery', /रहस्य|राज़|अनसुलझ|गायब|mystery|secret|unsolved/i],
  ['discovery', /खोज|मिला\b|मिली\b|मिले\b|खुदाई|उत्खनन|discover|excavat|unearth|found/i],
  ['evidence', /शिलालेख|अभिलेख|प्रमाण|सबूत|साक्ष्य|सिक्क|ताम्रपत्र|मुहर|स्तंभ|inscription|proof|evidence|\bcoin|edict|\bseal\b/i],
  ['tribute', /जयंती|नमन|पुण्यतिथि|श्रद्धांजलि|गौरव|tribute|homage/i],
  ['biography', /जीवन|जन्म|कौन थ|इतिहास$|असली इतिहास|biography|who was|life of/i],
  ['timeline', /कब\b|साल पुरान|सबसे पुरान|सबसे प्राचीन|पहले कौन|कालक्रम|when did|oldest|timeline|chronolog/i]
];
const HI_NUM = { एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5, सात: 7, दस: 10 };
function storyCount(title) {
  const t = String(title || '').replace(/[०-९]/g, d => '०१२३४५६७८९'.indexOf(d));
  const m = /(?:^|\D)(\d{1,2})\s*(?:बड़ी|बड़े|असली|सबसे|बातें|)?\s*(?:समान|अंतर|फ़र्क|फर्क|बातें|कारण|प्रमाण|सबूत|मुहर|similar|differen|reason|proof|thing)/i.exec(t);
  if (m) return Math.min(10, Number(m[1]));
  const w = new RegExp(`(${Object.keys(HI_NUM).join('|')})\\s*(?:समान|अंतर|फ़र्क|फर्क|बातें|कारण|प्रमाण|सबूत)`).exec(t);
  return w ? HI_NUM[w[1]] : 0;
}
// which side is said to be the source: "बुद्ध अपोलो की नकल" -> Apollo
function storySource(title, names) {
  const t = String(title || '');
  const hit = names.find(n => n.label && new RegExp(`${n.label}\\S*\\s*(?:की|का|के|से)\\s*(?:\\S+\\s+)?(?:नक़?ल|कॉपी|चोरी|चुरा|ली|लिया|लिए|आया|निकल|बन)`).test(t)) || names.find(n => new RegExp(`(?:copy of|copied from|derived from|taken from|borrowed from)\\s+(?:the\\s+)?${String(n.name).split(' ').pop()}`, 'i').test(t));
  return hit ? hit.name : '';
}
function storyFromPlan(plan, title) {
  const s = plan && typeof plan.story === 'object' && plan.story ? plan.story : null;
  if (!s || !STORY_KINDS[s.kind]) return null;
  const list = (v, n, max) => (Array.isArray(v) ? v : []).map(x => storyClean(typeof x === 'object' && x ? x.name || x.what : x, max)).filter(Boolean).slice(0, n);
  const sides = (Array.isArray(s.sides) ? s.sides : []).filter(x => x && x.name).slice(0, 3).map(x => ({ name: storyClean(x.name, 80), label: storyClean(x.label, 30), show: storyClean(x.show, 180), search: list(x.search, 3, 70), kind: storyClean(x.kind, 16) }));
  return { title: String(title || '').trim(), kind: s.kind, relation: storyClean(s.relation, 200), sides, source: storyClean(s.source, 80), points: list(s.points, 4, 60), proof: storyClean(s.proof, 160), count: Math.min(10, Number(s.count) || 0), by: 'ai' };
}
// The story of the topic on screen: what the AI understood, completed or replaced by what the title itself says
function thumbStory(tl = state.thumbLab) {
  const title = String(tl.sense?.title || tl.manualTitle || '').trim(), key = thumbTopicKey(tl);
  const ai = tl.story && tl.story.key === key ? tl.story : null;
  const main = typeof thumbMustSubjects === 'function' ? thumbMustSubjects(tl) : [];
  const text = `${title} ${tl.manualTitle || ''}`;
  let kind = ai?.kind || '';
  if (!kind) kind = (STORY_RX.find(([k, rx]) => rx.test(text) && (!STORY_KINDS[k].two || main.length > 1)) || [])[0] || (main.length > 1 ? 'comparison' : { tribute: 'tribute', exposing: 'debunk', shock: 'evidence' }[getEffectiveThumbIntent(title, tl.docText || '', tl).id] || 'explainer');
  // the sides: the AI's, matched with the subjects that were really searched (they carry the photo names)
  let sides = (ai?.sides || []).map(x => { const m = main.find(s => samePhotoSubject(s.name, x.name)); return { ...x, name: m?.name || x.name, label: x.label || m?.label || '' }; });
  main.forEach(s => { if (!sides.some(x => samePhotoSubject(x.name, s.name))) sides.push({ name: s.name, label: s.label || '', show: '', search: [], kind: s.kind || '' }); });
  if (STORY_KINDS[kind].two && sides.length < 2) kind = kind === 'copy_claim' ? 'debunk' : 'explainer';
  const greek = sides.some(x => STORY_LOOKS[x.name]?.greek === 1);
  sides = sides.slice(0, 3).map(x => {
    const k = STORY_LOOKS[x.name], g = k && greek && typeof k.greek === 'object' ? { ...k, ...k.greek } : k;
    return { ...x, show: x.show || g?.show || '', search: x.search?.length ? x.search : (g?.search || []), points: g?.points || [] };
  });
  const two = Boolean(STORY_KINDS[kind].two);
  if (two) sides = sides.slice(0, 2);
  const count = ai?.count || storyCount(text);
  const people = sides.slice(0, 2).every(x => ['person', 'deity', ''].includes(x.kind || ''));
  const known = sides[0]?.points?.length && sides[1]?.points?.length ? sides[1].points : [];
  let points = ai?.points?.length ? ai.points : two ? (known.length ? known : people ? ['the hair or crown', 'the face', 'the clothes'] : []) : [];
  points = points.slice(0, Math.max(2, Math.min(3, count || 3)));
  const source = two ? (ai?.source && sides.find(x => samePhotoSubject(x.name, ai.source))?.name) || storySource(text, sides) : '';
  const nm = sides.map(x => x.name);
  const relation = ai?.relation || (two ? { similarity: `${nm[0]} and ${nm[1]} share ${count ? `${count} ` : ''}visible features`, copy_claim: source ? `the video asks whether ${nm.find(n => n !== source)} was modelled on ${source}` : `the video asks whether one of ${nm[0]} and ${nm[1]} was modelled on the other`, comparison: `${nm[0]} and ${nm[1]} side by side, to see what differs` }[kind] : '');
  return { kind, two, sides, source, points, count, relation, proof: ai?.proof || '', idea: STORY_KINDS[kind].idea, hi: STORY_KINDS[kind].hi, by: ai ? 'ai' : 'title' };
}
// the subjects the photo search needs: both sides of the story, with the words that find the right picture of each
function storyPhotoSubjects(plan, title, tl) {
  const list = (Array.isArray(plan?.photoSubjects) ? plan.photoSubjects : []).map(s => (s && typeof s === 'object' ? { ...s, main: s.main === true || s.main === 'true' } : { name: String(s || ''), kind: '' })).filter(s => s.name);
  const named = namedPhotoSubjects(title), st = storyFromPlan(plan, title);
  (st?.sides || []).forEach(x => { const o = list.find(s => samePhotoSubject(s.name, x.name)); if (o) { o.main = true; o.terms = x.search; } else if (STORY_KINDS[st.kind].two) list.unshift({ name: x.name, kind: x.kind || 'person', main: true, terms: x.search }); });
  const names = [...list.map(s => s.name), ...named.map(n => n.name)], greek = names.some(n => Object.entries(STORY_LOOKS).some(([k, v]) => v.greek === 1 && samePhotoSubject(k, n)));
  list.forEach(s => { if (!s.terms?.length) s.terms = storyTerms(s.name, greek); });
  return list;
}
function storyTerms(name, greek = false) { const k = Object.entries(STORY_LOOKS).find(([n]) => samePhotoSubject(n, name))?.[1]; return k ? ((greek && typeof k.greek === 'object' ? k.greek.search : k.search) || []) : []; }
// Headlines straight from the story: both names, and the real question between them
function storyHeadlines(tl) {
  const s = thumbStory(tl), [a, b] = s.sides.map(x => x.label || '');
  if (!s.two || !a || !b || !/[\u0900-\u097f]/.test(a + b)) return [];
  const n = s.count > 1 ? `${s.count} ` : '';
  return { similarity: [`${a} और ${b} | ${n ? `${n}समानता` : 'क्या समान?'}`, `${a} या ${b}? | पहचानिए`, `${a}-${b} | इतने समान?`],
    copy_claim: [`${a} या ${b}? | किसकी नकल?`, `${a} और ${b} | पहले कौन?`, `${b} से ${a}? | प्रमाण क्या?`],
    comparison: [`${a} और ${b} | क्या अंतर?`, `${a} या ${b}? | ${n ? `${n}अंतर` : 'फ़र्क देखिए'}`, `${b} और ${a} | एक या अलग?`] }[s.kind] || [];
}
function thumbStoryLines(s) {
  if (!s) return '';
  const sd = s.sides.map(x => x.name).join(' AND ');
  return `What this video is: ${s.kind.replace('_', ' ')} (${s.idea}).${sd ? `\nMain subject${s.sides.length > 1 ? 's' : ''}: ${sd}${s.two ? '. BOTH are in the picture, equally clear' : ''}.` : ''}${s.relation ? `\nRelation: ${s.relation}.` : ''}${s.source ? `\nSaid to be the older source: ${s.source}. This is the question of the video, not a verdict: do not show it as decided.` : ''}${s.points.length && s.two ? `\nWhat the viewer should notice on both: ${s.points.join('; ')}.` : ''}${s.proof ? `\nProof: ${s.proof}.` : ''}`;
}

// ---------- 2. Layout families ----------
const STORY_FAMS = {
  merge: { label: 'Half & half', two: true, menu: 'one head made of the left half of subject 1 and the right half of subject 2, joined down the nose' },
  match: { label: 'Matches', two: true, menu: 'a grid: close-ups of the same features, subject 1 in the upper row, subject 2 right below' },
  twin: { label: 'Side by side', two: true, menu: 'both subjects equally large, same scale and angle, presenter beside or between them' },
  trace: { label: 'Source', two: true, menu: 'subject 1 and subject 2 with one clean arrow between them: did it come from there?' },
  zoom: { label: 'Zoom', menu: 'the whole object small, one key detail of it enlarged very big, joined by a thin line' },
  reveal: { label: 'Reveal', menu: 'the subject huge, coming out of the dark in one beam of light' },
  giant: { label: 'Giant', menu: 'the subject monument-size, seen from slightly below, presenter in front for scale' },
  crack: { label: 'Claim / proof', menu: 'the claim as a torn, tilted picture; the real proof bigger and brighter beside it' }
};
function storyFamsFor(tl, story = thumbStory(tl)) { const f = STORY_KINDS[story.kind].fams; return story.two ? [...f, ...Object.keys(STORY_FAMS).filter(k => STORY_FAMS[k].two && !f.includes(k))] : [...f, ...['zoom', 'reveal', 'giant'].filter(k => !f.includes(k))]; }

// the free places of the frame: headline, pictures, presenter
function storyFrames({ frame, two, host }) {
  if (frame === 'wide') {
    const th = two ? 34 : 22, sh = two ? 38 : 25;
    return host ? [
      { id: 'top', text: [4, 5, 63, th], pics: [4, th + 9, 63, 86 - th], host: [69, 5, 27, 90] },
      { id: 'low', text: [4, 95 - th, 63, th], pics: [4, 5, 63, 86 - th], host: [69, 5, 27, 90] },
      { id: 'stack', text: [50, 5, 46, sh], pics: [4, 5, 43, 90], host: [54, sh + 8, 34, 87 - sh] },
      { id: 'mid', mid: true, text: [10, 5, 80, th], pics: [4, th + 9, 92, 86 - th], host: [35, th + 9, 30, 86 - th] }
    ] : [
      { id: 'top', text: [12, 5, 76, th], pics: [4, th + 9, 92, 86 - th] },
      { id: 'low', text: [4, 95 - th, 79, th], pics: [4, 5, 92, 86 - th] },
      { id: 'side', text: [4, 24, 42, two ? 44 : 30], pics: [49, 5, 47, 90] }
    ];
  }
  if (frame === 'square') {
    const th = two ? 27 : 18;
    return host ? [
      { id: 'top', text: [5, 5, 90, th], pics: [5, th + 8, 54, 87 - th], host: [62, th + 8, 33, 87 - th] },
      { id: 'low', text: [5, 95 - th, 78, th], pics: [5, 5, 54, 87 - th], host: [62, 5, 33, 87 - th] }
    ] : [{ id: 'top', text: [5, 5, 90, th], pics: [5, th + 8, 90, 87 - th] }, { id: 'low', text: [5, 95 - th, 78, th], pics: [5, 5, 90, 87 - th] }];
  }
  const th = two ? 17 : 11, rest = 66 - th - 4;
  return host ? [
    { id: 'top', text: [6, 13, 88, th], pics: [6, 15 + th, 88, rest * 0.5], host: [18, 17 + th + rest * 0.5, 64, rest * 0.5] },
    { id: 'low', text: [6, 15 + rest * 0.5, 88, th], pics: [6, 13, 88, rest * 0.5], host: [18, 17 + th + rest * 0.5, 64, rest * 0.5] }
  ] : [{ id: 'top', text: [6, 13, 88, th], pics: [6, 15 + th, 88, 64 - th] }, { id: 'low', text: [6, 79 - th, 88, th], pics: [6, 13, 88, 64 - th] }];
}
// how one family fills the picture area. outer = the side away from the presenter
function storyFill(fam, P, { ratio, cells, outerLeft }) {
  const [x, y, w, h] = P, side = (a, gap, big) => { const wa = w * a, wb = w - wa - gap; return outerLeft ? { small: [x, y, wa, h], big: [x + wa + gap, y, wb, h] } : { small: [x + wb + gap, y, wa, h], big: [x, y, wb, h] }; };
  if (fam === 'merge') { const pw = Math.min(w, h / ratio * 1.25), px = x + (w - pw) / 2; return { hero: [px, y, pw / 2, h], second: [px + pw / 2, y, pw / 2, h], seam: true, spare: w - pw }; }
  if (fam === 'match') return { hero: [x, y, w, h / 2 - 0.8], second: [x, y + h / 2 + 0.8, w, h / 2 - 0.8], cells };
  if (fam === 'twin') return { hero: [x, y, w / 2 - 0.8, h], second: [x + w / 2 + 0.8, y, w / 2 - 0.8, h] };
  if (fam === 'trace') return { hero: [x, y, w * 0.42, h], second: [x + w * 0.58, y, w * 0.42, h], arrow: true };
  if (fam === 'zoom') { const s = side(0.34, 2); return { hero: s.big, second: s.small, link: true }; }
  if (fam === 'crack') { const s = side(0.38, 2.5); return { hero: s.big, second: s.small, torn: true }; }
  return { hero: P, second: null };
}
function storyCandidates({ frame, W, H, lines, hasHost, nInset, fams, cells, hasPhoto, claim }) {
  const ratio = W / H, out = [];
  storyFrames({ frame, two: lines > 1, host: hasHost }).forEach(f => fams.forEach(fam => {
    if (f.mid && fam !== 'twin') return;
    if (fam === 'zoom' && !hasPhoto) return;
    if (fam === 'crack' && !claim) return; // a claim nobody has put into words cannot be shown
    [false, true].forEach(flip => {
      if (flip && f.mid) return;
      const fl = flip ? bpFlip : (v) => v;
      let P = fl(f.pics), inset = [];
      if (['match', 'zoom', 'crack'].includes(fam)) P = bpTrim(P, frame); // small things stay out of the time-stamp corner
      if (nInset && !f.mid) { // further photos: a narrow strip of cards at the outer edge
        const strip = frame === 'tall' ? 0 : Math.min(19, P[2] * 0.3), left = !flip;
        if (strip) { inset = bpCells(bpTrim([left ? P[0] : P[0] + P[2] - strip, P[1], strip, P[3]], frame), nInset, ratio); P = [left ? P[0] + strip + 2 : P[0], P[1], P[2] - strip - 2, P[3]]; }
        else { const s = P[3] * 0.32; inset = bpCells([P[0], P[1] + P[3] - s, P[2], s], nInset, ratio); P = [P[0], P[1], P[2], P[3] - s - 2]; }
      } else if (nInset) return;
      const r = f.mid ? { hero: [P[0], P[1], 29, P[3]], second: [P[0] + P[2] - 29, P[1], 29, P[3]] } : storyFill(fam, P, { ratio, cells, outerLeft: !flip });
      out.push({ mode: 's', family: fam, id: `${fam}_${f.id}${flip ? '_f' : ''}`, text: bpTrim(fl(f.text), frame), hero: r.hero, second: r.second, host: f.host ? fl(f.host) : null, inset, divider: 0, arrow: Boolean(r.arrow), link: Boolean(r.link), seam: Boolean(r.seam), torn: Boolean(r.torn), cells: r.cells || 0, spare: r.spare || 0, tilt: 0, big: true });
    });
  }));
  return out;
}
// which photo belongs to which place of a story layout
function storySlots(tl, imgs, story, lp, named = []) {
  const n = (f) => imgs.findIndex(f) + 1, host = n(x => x.kind === 'host' || x.kind === 'chart' || x.role === 'me');
  const topic = imgs.map((x, i) => ({ x, n: i + 1 })).filter(o => o.x.kind === 'photo' && o.x.role === 'topic');
  const out = { host, hero: 0, second: 0, back: 0, inset: [] }, left = new Set(topic.map(o => o.n)), take = (k, v) => { if (v && left.has(v) && !out[k]) { out[k] = v; left.delete(v); } };
  if (story.two) {
    const of = (s) => topic.find(o => left.has(o.n) && samePhotoSubject(photoMetaFor(tl, o.x.url).subject, s.name))?.n || 0;
    take('hero', of(story.sides[0])); take('second', of(story.sides[1]));
    const free = topic.filter(o => left.has(o.n) && !photoMetaFor(tl, o.x.url).subject); // his own photos without a name fill the empty side
    if (!out.hero) take('hero', free.shift()?.n); if (!out.second) take('second', free.shift()?.n);
    take('back', lp.back);
  } else { // the photo that the plan names first
    named.filter(k => k !== lp.back).slice(0, 1).forEach(k => take('hero', k)); take('back', lp.back); take('hero', lp.main); if (!out.hero) take('hero', [...left][0]); } // every other photo gets a card of its own
  out.inset = [...left].sort((a, b) => a - b);
  return out;
}
// what stands in each place, in words: the same words go into the blueprint and into the prompt
function storyTexts({ l, story, slots, subject: name, claim, detail }) {
  const subject = slots.hero || story.two ? name : `${name} (no photo attached: only as real photos, ruins or old art of it show it)`;
  const S = story.sides, im = (n) => n ? `IMAGE ${n}` : '', shown = (x, n) => `${x.name}${n ? '' : ' (no photo attached: only as real ancient art shows it)'}${x.show && !n ? `: ${x.show}` : ''}`;
  const pts = story.points, onLeft = l.second && l.hero[0] <= l.second[0], older = story.source;
  const A = S[0], B = S[1], a = A ? shown(A, slots.hero) : subject, b = B ? shown(B, slots.second) : '';
  const p = pts.length ? pts.join(' | ') : '';
  switch (l.family) {
    case 'merge': return {
      hero: `${onLeft ? 'LEFT' : 'RIGHT'} half of the head: ${a}`, second: `${onLeft ? 'RIGHT' : 'LEFT'} half of the head: ${b}`,
      how: { hero: 'only this half of the face is seen, cut on the line down the nose', second: 'only this half of the face is seen, cut on the same line' },
      scene: `One single head built from two real photos: the ${onLeft ? 'left' : 'right'} half is ${A.name} (${im(slots.hero) || 'real art'}), the ${onLeft ? 'right' : 'left'} half is ${B.name} (${im(slots.second) || 'real art'}). They meet exactly on the line between the eyes, down the nose. Scale both so that eyes, tip of the nose and mouth sit at the same height. If one head is turned, use the part that fits best. Each half stays exactly as in its photo: no blending, morphing or redrawing. A thin line of light marks the join. Hair and shoulders run to the edge of the boxes.` };
    case 'match': return {
      hero: `UPPER ROW, ${l.cells} close-ups of ${a}`, second: `LOWER ROW, the same ${l.cells} close-ups of ${b}`,
      how: { hero: `one crop per column: ${p}`, second: 'each crop right under its partner, same feature, same scale and angle' },
      scene: `A clean grid of real crops: ${l.cells} columns, two rows. Upper row from the photo of ${A.name}, lower row from the photo of ${B.name}. Column by column the same feature on both: ${pts.map((x, i) => `${i + 1} ${x}`).join('; ')}. In each column one soft glowing outline marks the matching shape. Thin light borders, no numbers, no labels.` };
    case 'twin': return {
      hero: a, second: b, how: { hero: 'head and shoulders, turned slightly toward the other one, same scale', second: 'head and shoulders, turned slightly toward the other one, same scale' },
      scene: `${A.name} and ${B.name} stand like two equal portraits: same head size, eyes at the same height, one with a warm rim light, the other with a cool one.${pts.length ? ` The light falls on what is to be compared: ${pts.join(', ')}.` : ''} Neither is smaller, darker or behind the other.` };
    case 'trace': { const src = older || '', first = src === B?.name ? B : A, last = first === A ? B : A; return {
      hero: a, second: b, how: { hero: `head and shoulders${src ? (first === A ? ', the older one' : ', the later one') : ''}`, second: `head and shoulders${src ? (first === B ? ', the older one' : ', the later one') : ''}` }, from: src ? (first === A ? 'hero' : 'second') : '',
      scene: `${src ? `One clean glowing arrow runs from ${first.name} to ${last.name}: the question is whether the form travelled this way` : `One clean glowing double arrow links ${A.name} and ${B.name}: which one came first?`}. Both heads have the same scale and angle, so the likeness can be checked at once. No question mark or other sign is drawn.` }; }
    case 'zoom': return {
      hero: `the key detail of ${subject}, enlarged very big${detail ? `: ${detail}` : ''}`, second: `the whole ${subject}, small`,
      how: { hero: 'a sharp real crop, not redrawn', second: 'the complete object, so the viewer sees where the detail is' },
      scene: `The small picture shows the whole thing; a thin line of light leads from the spot on it to the big enlarged detail, like a magnifying glass. The enlargement is a real crop of the same photo: nothing is added, sharpened into new shapes or made readable that is not in it.` };
    case 'crack': return {
      hero: `the real proof: ${subject}${detail ? `, ${detail}` : ''}`, second: `the claim${claim ? `: ${claim}` : ''}`,
      how: { hero: 'bright, sharp, whole', second: 'a tilted, torn and dimmed picture of the claim, no text on it' },
      scene: 'The claim is a torn, slightly tilted picture in cold light; the proof beside it is bigger, straight and in warm bright light. The light itself says which one can be checked. No cross, stamp or word.' };
    case 'giant': return { hero: `${subject}, monument-size`, second: '', how: { hero: 'fills its box from bottom to top, seen from slightly below' }, scene: `${subject} rises like a monument; the light comes from behind and one side, so the outline glows. The presenter in front gives the scale.` };
    default: return { hero: `${subject}, huge, coming out of the dark`, second: '', how: { hero: 'one side in clear light, the other side sinking into shadow, the key detail in the light' }, scene: `One beam of light brings ${subject} out of the dark; the part that matters${detail ? ` (${detail})` : ''} is the brightest point of the picture.` };
  }
}

// ---------- 3. The presenter ----------
const HOST_NEVER = 'NEVER: scared, shocked-frozen, helpless, shy or shrinking; no gaping mouth, no bulging eyes, no hands on the head or in front of the mouth; eyes, face and body never toward the outer edge of the picture; never the back of the head or a full profile';
const HOST_GESTURE = { merge: 'the hand nearer to the joined head is open, palm up, presenting it', match: 'the index finger of the nearer hand points at the grid', twin: 'the nearer hand is open, palm up, presenting the two', twin_mid: 'both hands open at chest height, one palm toward each side', trace: 'the index finger of the nearer hand follows the arrow', trace_mid: 'one hand open toward each side, weighing the question', zoom: 'the index finger of the nearer hand points at the enlarged detail', reveal: 'leaning in slightly, the nearer hand open toward the subject', giant: 'standing upright, the nearer hand presenting the subject', crack: 'the nearer hand open toward the proof, sure and calm' };
const HOST_GESTURE_SAY = { merge: 'open palm to the head', match: 'finger points at the grid', twin: 'open palm to the two', twin_mid: 'one palm to each side', trace: 'finger follows the arrow', zoom: 'finger on the enlarged detail', reveal: 'leans in, open hand', giant: 'upright, presents it', crack: 'open palm to the proof' };
const HOST_EMO_SAY = { curiosity: 'one eyebrow up, half-smile', shock: 'amazed but in control, "look at this!"', mystery: 'calm, knowing eyes', informative: 'calm, explaining', raw: 'natural, unposed' };
const HOST_TAG_SAY = { shock: 'amazed but in control', confident: 'confident half-smile', curious: 'curious, one eyebrow up', smile: 'warm smile', serious: 'serious and calm' };
// Where he stands, how large, which way he faces, where he looks, what his hand does. Settled from the boxes, so it can never contradict them.
function thumbHostPose(l, slots, tl, story) {
  const own = l.mode === 's', box = own ? l.host : slots.hostAt === 'hero' ? l.hero : slots.hostAt === 'second' ? l.second : null;
  if (!box) return null;
  const mid = (b) => b[0] + b[2] / 2, things = own ? [l.hero, l.second].filter(Boolean) : [slots.hostAt === 'hero' ? l.second : l.hero, ...l.inset].filter(Boolean);
  const hx = mid(box), t0 = things[0], both = own && l.second && (mid(l.hero) - hx) * (mid(l.second) - hx) < 0;
  const tx = things.length ? (own && l.second && !both ? (mid(l.hero) + mid(l.second)) / 2 : mid(t0)) : 50;
  const toward = both ? 'both' : Math.abs(tx - hx) < 5 ? (hx > 52 ? 'left' : hx < 48 ? 'right' : 'front') : tx < hx ? 'left' : 'right';
  const place = hx > 58 ? 'right' : hx < 42 ? 'left' : 'centre';
  const gaze = both || toward === 'front' || (own && ['twin', 'trace', 'match', 'merge', 'crack'].includes(l.family)) ? 'viewer' : 'subject';
  const px = thumbFrame(tl), tall = (box[3] * px[1]) / (box[2] * px[0]);
  const crop = tall > 1.45 ? 'from the waist up' : 'from the chest up', head = Math.round(box[3] * (tall > 1.45 ? 0.3 : 0.42));
  const what = own ? (story.two ? `${story.sides[0].name} and ${story.sides[1].name}` : 'the subject') : 'the main point';
  const emo = thumbEmotion(tl), funny = getEffectiveThumbIntent(tl.manualTitle || '', '', tl).id === 'funny';
  const tagNow = thumbFaceOwn(tl) && tl.expressionOverride !== 'auto' ? tl.expressionOverride : '';
  const face = HOST_TAG_FACE[tagNow] || (funny ? 'amused disbelief: raised eyebrows and a half-smile, "did you hear that?"' : emo ? emo.face : STORY_KINDS[story.kind].face);
  const dir = toward === 'both' || toward === 'front' ? 'straight to the camera' : `three-quarters toward the ${toward.toUpperCase()} of the picture, toward ${what}`;
  const eyes = gaze === 'viewer' ? 'eyes straight at the viewer, like a host talking to the audience' : `eyes on ${what} (${toward} of him)`;
  const faceSay = HOST_TAG_SAY[tagNow] || (funny ? 'amused disbelief, half-smile' : emo ? HOST_EMO_SAY[tl.mood] : STORY_KINDS[story.kind].say), gKey = both ? `${l.family}_mid` : l.family;
  return { box, place, toward, gaze, crop, head, face, dir, eyes, faceSay, gestureSay: own ? HOST_GESTURE_SAY[gKey] || HOST_GESTURE_SAY[l.family] || '' : 'open hand to the main point', gesture: own ? (HOST_GESTURE[both ? `${l.family}_mid` : l.family] || HOST_GESTURE.twin) + (toward === 'front' && l.host[1] > l.hero[1] + l.hero[3] - 2 ? ' above him' : '') : toward === 'front' ? 'one hand open, explaining' : `the nearer hand open toward the ${toward} side, presenting ${what}` };
}
const HOST_TAG_FACE = { shock: 'positively amazed, still in control: raised eyebrows, bright alert eyes, mouth slightly open as if saying "look at this!"', confident: 'confident: steady eyes, level chin, closed-mouth half-smile', curious: 'curious: one eyebrow raised, lively eyes, lips closed', smile: 'a warm natural smile, friendly eyes', serious: 'serious and calm: steady eyes, closed mouth, level chin' };
// his hand pick (a pinned photo, an expression, Re-pick) counts for the topic it was made for, never for the next one
const thumbFaceOwn = (tl) => Boolean(tl.faceFor) && tl.faceFor === thumbTopicKey(tl);

// What each of his photos shows. From one look of the AI eye per photo (kept with the photo), else from its label and words.
const FACE_FACT_V = 1;
function thumbFaceFact(b) {
  if (b.v?.v === FACE_FACT_V) return b.v;
  const d = String(b.desc || '').toLowerCase();
  const m = /(?:facing|looking|looks|turned|gaz\w+|glanc\w+)\s+(?:to(?:ward|wards)?\s+)?(?:the\s+)?(left|right)/.exec(d), h = /(?:point\w*|palm|hand)\s+(?:to(?:ward|wards)?\s+)?(?:the\s+)?(left|right)|(left|right)\s*(?:side)?\s*point/.exec(d);
  return { face: m?.[1] || 'front', eyes: m?.[1] || (/camera|viewer|lens/.test(d) ? 'camera' : ''), hand: h ? `point_${h[1] || h[2]}` : /open palm|open hand|gestur/.test(d) ? 'open' : /arms? (?:folded|crossed)|folded arms/.test(d) ? 'folded' : /chin|think/.test(d) ? 'think' : /hold/.test(d) ? 'hold' : '', mood: /scared|afraid|fright|worried/.test(d) ? 'scared' : { shock: 'surprised', confident: 'confident', curious: 'curious', smile: 'smile', serious: 'serious' }[b.tag] || '', crop: '', guess: true };
}
async function thumbLearnFaces(tl = state.thumbLab) {
  const todo = (tl.hostBank || []).filter(b => b.tag !== 'chart' && b.v?.v !== FACE_FACT_V && !(b.vTry > 2) && String(b.dataUrl || '').startsWith('data:image/'));
  if (!todo.length || thumbLearnFaces.busy || !getActiveProviders().some(p => VISION_CAPABLE_PROVIDERS.has(p.id))) return false;
  thumbLearnFaces.busy = true; let got = 0;
  try {
    for (let k = 0; k < todo.length; k += 8) {
      const part = todo.slice(k, k + 8), imgs = [];
      for (let i = 0; i < part.length; i++) { part[i].vTry = (part[i].vTry || 0) + 1; imgs.push({ dataUrl: await thumbShrinkDataUrl(part[i].dataUrl, 320), label: `PHOTO ${i + 1}` }); }
      const res = await runMasterAI({
        taskType: 'vision', json: true, maxTokens: 1100, temperature: 0.1, deadlineMs: 45000, quiet: true,
        systemPrompt: `These are photos of one YouTube presenter. Describe each photo so that a designer can place it. Never judge who the person is. "left" and "right" always mean the left and right SIDE OF THE PICTURE as you look at it, not the person's own left hand. Return STRICT JSON ONLY: {"photos":[{"n":1,"face":"left|right|front: the side of the picture to which nose and body are turned","eyes":"camera|left|right|up|down|closed","hand":"point_left|point_right|open|hold|think|folded|none","mood":"confident|explaining|curious|serious|smile|surprised|scared","crop":"head|chest|waist|full","look":"English, max 14 words: pose, clothes, setting, props"}]}. "surprised" = positively amazed; "scared" = afraid, helpless, shrinking or awkward.`,
        userPrompt: `${part.length} photo(s).`, images: imgs, demoFallbackFn: () => '{}'
      }).catch(() => null);
      if (!aiOk(res)) continue;
      const arr = (extractJsonFromAI(res.text || '') || {}).photos;
      (Array.isArray(arr) ? arr : []).forEach(p => {
        const b = part[Number(p?.n) - 1]; if (!b) return;
        const one = (v, list) => { const s = String(v || '').toLowerCase().trim(); return list.includes(s) ? s : ''; };
        const face = one(p.face, ['left', 'right', 'front']); if (!face) return;
        b.v = { v: FACE_FACT_V, face, eyes: one(p.eyes, ['camera', 'left', 'right', 'up', 'down', 'closed']), hand: one(p.hand, ['point_left', 'point_right', 'open', 'hold', 'think', 'folded', 'none']), mood: one(p.mood, ['confident', 'explaining', 'curious', 'serious', 'smile', 'surprised', 'scared']), crop: one(p.crop, ['head', 'chest', 'waist', 'full']) };
        if (p.look) b.desc = storyClean(p.look, 120);
        got++;
      });
    }
  } catch (e) {} finally { thumbLearnFaces.busy = false; }
  if (got) { try { saveState(); } catch (e) {} }
  return got > 0;
}
const HOST_MOODS = { similarity: ['curious', 'confident', 'smile'], copy_claim: ['curious', 'serious', 'confident'], comparison: ['explaining', 'confident', 'curious'], debunk: ['confident', 'serious', 'explaining'], evidence: ['explaining', 'confident', 'curious'], discovery: ['curious', 'smile', 'explaining'], mystery: ['curious', 'serious', 'confident'], timeline: ['curious', 'explaining', 'serious'], biography: ['smile', 'confident', 'serious'], tribute: ['smile', 'serious', 'confident'], explainer: ['explaining', 'confident', 'smile'] };
const HOST_EMO_MOODS = { curiosity: ['curious', 'confident'], shock: ['surprised', 'confident', 'explaining'], mystery: ['serious', 'curious'], informative: ['explaining', 'confident', 'smile'], raw: ['serious', 'smile', 'confident'] };
const faceLog = () => { try { return JSON.parse(localStorage.getItem('ssiro_face_log') || '[]'); } catch (e) { return []; } };
function thumbFaceUsed(tl, vr) { // after a send: the next topics start with other photos
  const b = getThumbHostPick(tl, null, vr).b, t = bpHash(thumbTopicKey(tl)).toString(36); if (!b) return;
  const k = bpHash(thumbBankKey(b)).toString(36);
  try { localStorage.setItem('ssiro_face_log', JSON.stringify([...faceLog().filter(x => !(x.t === t && x.v === vr.id)), { t, v: vr.id, k }].slice(-12))); } catch (e) {}
}
// How well one photo fits the pose of a design
function thumbFaceScore(b, pose, tl, story, { used = new Set(), words = null } = {}) {
  const f = thumbFaceFact(b), w = f.guess ? 0.6 : 1, d = pose?.toward;
  let s = 0;
  if (d === 'left' || d === 'right') {
    const out = d === 'left' ? 'right' : 'left';
    s += w * (f.face === d ? 3 : f.face === out ? -4 : 1.6);
    if (f.eyes === out) s -= 2 * w; if (f.eyes === d) s += (pose.gaze === 'subject' ? 1.2 : 0.3) * w;
    if (f.hand === `point_${d}`) s += 2 * w; if (f.hand === `point_${out}`) s -= 3 * w;
  } else if (d) { s += w * (f.face === 'front' ? 2.4 : -0.6); if (/^point_/.test(f.hand)) s -= w; }
  if (pose?.gaze === 'viewer' && f.eyes === 'camera') s += 1.4 * w;
  if (f.hand === 'open') s += 0.8; if (['closed', 'down'].includes(f.eyes)) s -= 1.5;
  const own = thumbFaceOwn(tl) && tl.expressionOverride && tl.expressionOverride !== 'auto' ? { shock: ['surprised'], confident: ['confident', 'explaining'], curious: ['curious'], smile: ['smile'], serious: ['serious'] }[tl.expressionOverride] || [] : null;
  const list = own || HOST_EMO_MOODS[tl.mood] || HOST_MOODS[story.kind] || [], i = list.indexOf(f.mood);
  if (i >= 0) s += (own ? 6 : 2.2) - i * 0.5;
  if (f.mood === 'scared') s -= own ? 2 : 7; else if (f.mood === 'surprised' && i < 0) s -= 2.5;
  if (words && b.desc) s += Math.min(1.5, thumbFaceWords(b.desc).filter(x => words.has(x)).length * 0.5);
  const k = bpHash(thumbBankKey(b)).toString(36), me = bpHash(thumbTopicKey(tl)).toString(36);
  if (used.has(thumbBankKey(b))) s -= 4.5; // A, B and C each get a photo of their own
  s -= Math.min(1.6, faceLog().filter(x => x.t !== me).slice(-6).filter(x => x.k === k).length * 0.8);
  return s + (bpHash(`${thumbTopicKey(tl)}|${k}`) % 100) / 100 * 0.5; // equals take turns from topic to topic
}
// The best photo for each design: A first, then B and C with what is left
function getThumbHostPick(tl, intentId = null, vr = null) {
  const bank = Array.isArray(tl.hostBank) ? tl.hostBank : [], singles = bank.filter(b => b.tag !== 'chart' && b.dataUrl), chart = bank.find(b => b.tag === 'chart')?.dataUrl || null;
  const story = thumbStory(tl), own = thumbFaceOwn(tl), ids = ['A', 'B', 'C'], me = vr?.id || 'A';
  let hit = null;
  if (singles.length) {
    const used = new Set();
    for (const id of ids) {
      const v = (tl.variants || []).find(x => x.id === id) || { id };
      const lk = tl.bpLocks?.topic === thumbTopicKey(tl) ? tl.bpLocks[id] : null, pose = lk?.layout ? thumbHostPose(lk.layout, lk, tl, story) : null;
      const pin = own && tl.pinBy?.[id] ? singles.find(b => thumbBankKey(b) === tl.pinBy[id]) : null;
      const c = (tl.concepts || []).find(x => x.layoutId && x.layoutId === (vr?.id === id ? vr : v).layoutId), words = c ? new Set(thumbFaceWords(thumbConceptText(c))) : null;
      const rank = pin ? [pin] : singles.map(b => ({ b, s: thumbFaceScore(b, pose, tl, story, { used, words }) })).sort((x, y) => y.s - x.s).map(x => x.b);
      const n = own && !pin ? tl.repickBy?.[id] || 0 : 0, b = rank[n % rank.length];
      if (id === me) { hit = { b, pinned: Boolean(pin), pose }; break; }
      used.add(thumbBankKey(b));
    }
  }
  const f = hit ? thumbFaceFact(hit.b) : null;
  const why = hit?.pose && f ? `${f.face === 'front' ? 'facing the camera' : `facing ${f.face}`}, stands ${hit.pose.place}` : '';
  return { photo: hit?.b.dataUrl || tl.hostPhoto || null, b: hit?.b || null, fact: f, chart, tag: hit?.b.tag || null, pinned: Boolean(hit?.pinned), byTopic: Boolean(hit && !hit.pinned), why, total: singles.length };
}
// The words for the image AI about him. fact = what the attached photo shows
function thumbHostLines(pose, fact, n, { chart = false } = {}) {
  if (!pose) return [];
  const f = fact || { face: '' }, turned = f.face && f.face !== 'front' && ['left', 'right'].includes(pose.toward) && f.face !== pose.toward;
  const fit = chart ? 'This is a sheet with many photos of him: take the face from it, never show the grid.' : turned ? `In the attached photo he is turned to the ${f.face}; here he must be turned to the ${pose.toward}. Re-pose head and shoulders, do NOT mirror the photo: parting, clothes and any writing stay the right way round.` : f.face && !f.guess ? `The attached photo already shows him ${f.face === 'front' ? 'facing the camera' : `turned to the ${f.face}`}: stay close to that angle.` : 'Turn head and shoulders to the angle described here; do NOT mirror the photo.';
  return [
    `PLACE: stands on the ${pose.place === 'centre' ? 'centre line' : `${pose.place.toUpperCase()} side`}, inside his box (${bpZone(pose.box)}), ${pose.crop}, head about ${pose.head}% of the picture height, whole head visible with a little air above it.`,
    `BODY AND HEAD: turned ${pose.dir}. Shoulders open, back straight, chin level.`,
    `EYES: ${pose.eyes}.`,
    `HAND: ${pose.gesture}; five natural fingers, the hand stays inside his box.`,
    `EXPRESSION: ${pose.face}. He is the host who knows the subject and presents it.`,
    `${HOST_NEVER}.`,
    `IDENTITY${n ? ` (IMAGE ${n})` : ''}: exactly the same man: face shape, eyes, nose, lips, hairline, beard, glasses, age and skin tone. ${fit}`
  ];
}

// ---------- One small map in letters: the same boxes once more, for an AI that reads words better than pictures ----------
function bpAsciiMap(l) {
  const C = 40, R = 12, g = Array.from({ length: R }, () => Array(C).fill('.'));
  const put = (b, ch) => { if (!b) return; for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { const cx = (x + 0.5) / C * 100, cy = (y + 0.5) / R * 100; if (cx >= b[0] && cx < b[0] + b[2] && cy >= b[1] && cy < b[1] + b[3]) g[y][x] = ch; } };
  put(l.hero, '1'); put(l.second, '2'); l.inset.forEach(b => put(b, 'c')); put(l.host, 'P'); put(l.text, 'T');
  return g.map(r => r.join('')).join('\n');
}
// Two people face to face, a channel he answers, comedy and podcast keep their own layouts; every other topic is directed from its story
function storyActive(p, tl) { return !(p.twoKey || p.twoFaces || p.aiOpp || tl.opponentPhoto || p.targets?.length || p.intent.id === 'funny' || p.fmtObj.id === 'funny' || p.fmtObj.id === 'podcast' || p.lay?.people === 'two'); }
