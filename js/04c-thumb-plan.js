// ============================================================================
// THUMBNAIL PLAN + FINAL PROMPT
// 1. Understand: AI reads the topic (mood, claim, who faces whom) and finds photos
// 2. The creator picks concept, headline, photos
// 3. Final Prompt: every pick goes into ONE short prompt
// Every thumbnail has the same skeleton (main point, second point, quiet background);
// layout, light, colour and idea change, and an idea once given is not offered again.
// ============================================================================

// ---------- Funny (debates and topics with an absurd claim) ----------
YT_INTENT_RULES.funny = { id: 'funny', label: '😂 Funny / मज़ेदार', mood: 'funny', fmt: 'funny', rule: 'The claim is absurd: show it literally, as if it really happened, and let the reaction carry the joke.' };
THUMB_EXPRESSION_BY_INTENT.funny = 'amused disbelief: raised eyebrows, half-smile, "what did he just say?"';
THUMB_INTENT_TO_TAG.funny = 'shock';
THUMB_PALETTES.funny = ['bright sky blue + sunny yellow + white', 'hot coral + turquoise + white', 'lime green + deep purple + white', 'tangerine + royal blue + cream'];
YT_THUMB_FORMATS_DB.funny = {
  id: 'funny', code: 'G', name: 'Funny', icon: '😂', shortDesc: 'Absurd claim, comic clash, big reaction',
  subStyles: [
    { id: 'claim_literal', name: 'Claim Shown Literally', blueprint: 'The absurd claim staged as if it truly happened, in a real-looking scene; the creator reacts to it.' },
    { id: 'comic_faceoff', name: 'Comic Face-off', blueprint: 'Two clear faces with opposite reactions: one dead serious about the claim, the other in disbelief.' },
    { id: 'living_objects', name: 'Objects as Characters', blueprint: 'The things in the claim (sun, sea, tree, stone) become expressive characters with realistic textures.' },
    { id: 'caught_moment', name: 'Caught in the Act', blueprint: 'A frozen awkward moment, as if a camera caught the claim red-handed.' }
  ]
};
THUMB_FORMAT_PLAYBOOK.funny = {
  full: 'Two clear faces with opposite reactions, plus the absurd claim shown literally between or behind them.',
  host: 'The absurd claim shown literally is the star; the creator reacts to it from one side.',
  none: 'The absurd claim shown literally, with expressive characters. No presenter.'
};
const THUMB_FUNNY_RE = /(फ़नी|फनी|मज़ेदार|मजेदार|कॉमेडी|हँसी|हंसी|लोटपोट|मज़ाक|मजाक|रोस्ट|बोलती बंद|funny|comedy|roast|hilarious|\bmeme)/i;
const THUMB_ABSURD_RE = /(सूरज|सूर्य|चाँद|चांद|समुद्र|समंदर|सागर|पहाड़|नदी|पेड़|पत्थर|बादल|\bsun\b|\bmoon\b|\bsea\b|\bocean\b).{0,40}(प्रेग्नेंट|प्रेगनेंट|गर्भवती|शादी|बच्चा पैदा|pregnant|married|gave birth)/i;

// ---------- More layouts. Both people are always clearly visible in the face-offs ----------
const _tc = (id, fam, people, name, hi, layout, camera, light, palette, mock, text, tags = '') => ({ id, fam, people, name, hi, layout, camera, light, palette, mock, text, tags });
Object.assign(THUMB_CONCEPT_LIBRARY, {
  funny: [
    _tc('fn_literal_stage', 'literal', 'any', 'Claim Happens Live', 'दावा सच में होता हुआ दिखे, बगल में हैरान होस्ट', 'The absurd claim is happening for real in the bigger two thirds of the frame; the creator stands at the near edge, turned to it in disbelief. Headline above the creator.', '28mm, eye level', 'bright daylight', 'sky blue + sunny yellow + white', 'imax_depth', 'top'),
    _tc('fn_two_characters', 'character', 'none', 'Two Living Characters', 'दावे की दोनों चीज़ें जीते-जागते किरदार, एक घमंडी, दूसरा चौंका', 'The two things in the claim face each other as giant living characters with expressive faces and real textures: one smug, the other shocked. Headline in the gap above them.', '35mm, both at the same scale', 'warm light on one, cool on the other', 'tangerine + turquoise + white', 'split_diagonal', 'top'),
    _tc('fn_straight_face', 'contrast', 'two', 'Dead Serious vs Disbelief', 'एक पूरे यक़ीन से समझा रहा, दूसरा सिर पकड़े', 'Opponent explains the claim with total confidence, holding one silly prop from it; the creator beside him is trying not to laugh. Two large sharp faces. Headline under the prop.', '50mm, chest-up', 'clean studio light', 'coral + teal + white', 'split_diagonal', 'top'),
    _tc('fn_caller_drop', 'call', 'two', 'Caller Drops the Claim', 'कॉलर फ़ोन से बाहर झुककर दावा करता, होस्ट पीछे हटता', 'The caller leans right out of a huge phone screen with a clear excited face, bringing the absurd object with him; the creator leans back, amazed. Headline over the phone edge.', '35mm, phone tilted', 'screen glow + warm key', 'lime + deep purple + white', 'split_diagonal', 'right', 'कॉल|caller|लाइव'),
    _tc('fn_family_photo', 'album', 'any', 'Awkward Family Photo', 'दावे वाले किरदारों की शर्मीली फ़ैमिली फ़ोटो', 'The characters of the claim pose stiffly for a studio family portrait in an ornate frame; the creator peeks from outside the frame, pointing. Headline on the wall.', '50mm, straight-on', 'soft portrait studio light', 'mustard + rose + cream', 'imax_depth', 'left', 'शादी|बच्च|प्रेग|पति|पत्नी|married'),
    _tc('fn_doctor_report', 'clinic', 'host', 'The Report Is In', 'होस्ट रिपोर्ट पढ़कर हैरान, सामने दावे का किरदार', 'The creator holds a blank report sheet, stunned; the character from the claim sits opposite on a clinic chair, looking innocent. Headline on the plain wall.', '35mm', 'bright clinic white', 'mint + white + red accent', 'spotlight_hero', 'top', 'प्रेग|गर्भ|pregnant|डॉक्टर'),
    _tc('fn_news_flash', 'news', 'any', 'Ridiculous Breaking News', 'दावा न्यूज़ की तरह, पीछे सच में घटता हुआ', 'News-studio scene: the absurd claim is shown happening on the giant screen; the creator at the desk stares at the viewer, speechless. Headline on the lower band.', '35mm', 'studio key + screen glow', 'royal blue + signal red + white', 'podcast_desk', 'bottom'),
    _tc('fn_tiny_giant', 'scale', 'host', 'Tiny Host, Giant Nonsense', 'विशाल अजीब चीज़, सामने छोटा-सा होस्ट ऊपर देखता', 'One ridiculous giant object from the claim towers over everything; the creator is small but sharp at its foot, looking up. Headline beside the object.', '24mm low angle', 'sunny with long shadow', 'cyan + orange + white', 'imax_depth', 'left'),
    _tc('fn_caught', 'caught', 'any', 'Caught Red-Handed', 'टॉर्च की रोशनी में पकड़े गए किरदार', 'A torch beam catches the characters of the claim in the middle of the act, frozen and guilty; the creator holds the torch. Headline in the dark half.', '35mm', 'single torch beam', 'midnight blue + torch yellow', 'spotlight_hero', 'right', 'कैसे|किया|पकड़'),
    _tc('fn_classroom', 'class', 'two', 'The Worst Lesson', 'विरोधी बोर्ड पर बेतुका चित्र बनाकर समझाता, होस्ट पीछे की बेंच पर', 'Opponent proudly teaches the claim with a silly drawing on a blackboard (no readable words); the creator at a front desk turns to the viewer, speechless. Both faces clear. Headline on the board top.', '35mm', 'warm classroom light', 'board green + chalk white + orange', 'explainer_diagram', 'top', 'कैसे|समझ|विज्ञान')
  ],
  science: [
    _tc('sc_cutaway', 'section', 'none', 'Cutaway Inside', 'चीज़ को काटकर अंदर का राज़ दिखाना', 'The subject is sliced open like a model, the working part inside glowing; surroundings dark and simple. Headline on the empty side.', '50mm', 'glow from inside', 'deep navy + cyan + white', 'explainer_diagram', 'left', 'कैसे|अंदर|शरीर|मशीन'),
    _tc('sc_scale_jump', 'scale', 'any', 'Scale Shock', 'बहुत बड़ी और बहुत छोटी चीज़ साथ में', 'The huge thing fills the frame edge to edge, the tiny familiar thing sits in front for scale. Headline in the dark gap.', '24mm', 'hard rim light', 'black + amber + white', 'imax_depth', 'top', 'ग्रह|तारा|ब्रह्मांड|space|planet'),
    _tc('sc_experiment', 'lab', 'host', 'Experiment Moment', 'होस्ट के हाथ में प्रयोग, नतीजा उसी पल', 'The creator holds the experiment close to the lens at the exact moment something happens; lab softly blurred. Headline on the blurred side.', '35mm close', 'cool lab light + reaction glow', 'teal + white + orange', 'spotlight_hero', 'right', 'प्रयोग|टेस्ट|experiment'),
    _tc('sc_what_if', 'whatif', 'none', 'What If Scene', 'अगर ऐसा हो जाए तो: असली शहर पर असर', 'A familiar real place under the effect of the idea, seen at the most dramatic second. Headline in the sky.', '28mm', 'dramatic sky light', 'steel blue + warning orange', 'imax_depth', 'top', 'अगर|what if|खत्म|टकरा'),
    _tc('sc_micro', 'macro', 'none', 'Microscope World', 'माइक्रोस्कोप जैसी दुनिया, एक चीज़ तीखी', 'One microscopic subject huge and razor sharp like a landscape, depth falling away behind. Headline in the soft area.', 'macro', 'side light with translucence', 'violet + lime + black', 'spotlight_hero', 'left', 'वायरस|कोशिका|dna|cell|जीन'),
    _tc('sc_myth_test', 'compare', 'any', 'Claim Meets Test', 'दावा एक तरफ़, उसी का टेस्ट दूसरी तरफ़', 'Left: the popular claim as an object. Right: the same object failing or passing a real test. Headline across the top.', '50mm, matched angles', 'cold vs warm', 'ice blue vs amber', 'split_diagonal', 'top', 'मिथक|दावा|सच|झूठ')
  ],
  general: [
    _tc('gn_face_object', 'face', 'host', 'Face + One Object', 'होस्ट का बड़ा चेहरा और एक ही चीज़', 'Creator close-up on one side, one telling object held near the lens on the other. Nothing else. Headline above the object.', '50mm close', 'soft key + rim', 'plum + gold + white', 'spotlight_hero', 'top'),
    _tc('gn_door', 'door', 'any', 'Open Door', 'आधा खुला दरवाज़ा, अंदर विषय', 'A half-open door; bright light and the subject beyond it, dark room on this side. Headline on the dark wall.', '35mm', 'light through the door', 'charcoal + warm white + teal', 'imax_depth', 'left'),
    _tc('gn_table_top', 'table', 'none', 'Evidence Table', 'ऊपर से मेज़, बीच में एक मुख्य चीज़', 'Top-down table: the main object big in the centre, one related object beside it. Headline on the clean table area.', 'top-down', 'window light', 'walnut + cream + red accent', 'explainer_diagram', 'left'),
    _tc('gn_mirror', 'mirror', 'any', 'Mirror Truth', 'आईने में चीज़ का दूसरा रूप', 'The subject stands before a mirror, the reflection shows its other side. Headline beside the mirror.', '50mm', 'single side light', 'emerald black + silver', 'split_diagonal', 'right'),
    _tc('gn_crossroad', 'road', 'any', 'Two Roads', 'दो रास्ते, दो नतीजे', 'A road splits in two, each side leading to a different outcome in its own light; the subject stands at the fork. Headline in the sky.', '24mm', 'dawn vs storm', 'sunrise orange vs storm blue', 'split_diagonal', 'top'),
    _tc('gn_window_world', 'window', 'host', 'Looking Out', 'खिड़की के पार विषय, भीतर होस्ट', 'Creator by a large window looking at the subject outside, seen big through the glass. Headline on the interior wall.', '35mm', 'window light on the face', 'slate + warm sun + white', 'imax_depth', 'right')
  ]
});
THUMB_CONCEPT_LIBRARY.debate.push(
  _tc('db_nose_to_nose', 'close', 'two', 'Nose to Nose', 'दोनों चेहरे आमने-सामने, बीच में बस थोड़ी जगह', 'Two large profile faces almost touching, both razor sharp, opposite expressions; the topic object glows small in the gap. Headline across the top.', '85mm tight', 'warm rim one side, cool the other', 'ember orange vs steel blue', 'split_diagonal', 'top', 'बनाम|vs|टक्कर'),
  _tc('db_pulled_book', 'tug', 'two', 'Tug of War', 'एक ही ग्रंथ/वस्तु को दोनों अपनी ओर खींचते', 'Both people grip the same book or object from opposite sides, leaning back; faces clear, the object in the exact centre. Headline above the object.', '35mm, symmetric', 'hard key on the object', 'brick red + ivory + black', 'split_diagonal', 'top', 'ग्रंथ|किताब|किसका|book'),
  _tc('db_interrupt', 'interrupt', 'two', 'Stopped Mid-Sentence', 'विरोधी बोलते-बोलते रुका, होस्ट ने सबूत सामने रखा', 'Opponent is frozen mid-sentence, mouth half open, eyes on the evidence the creator has just put in front of him. Both faces sharp. Headline on the creator side.', '50mm over the table', 'spot on the evidence', 'forest green + gold + white', 'split_diagonal', 'left', 'जवाब|सबूत|बोलती|चुप'),
  _tc('db_stacked_faces', 'stack', 'two', 'Two Strips', 'ऊपर-नीचे दो पट्टियाँ: एक की आँखें, दूसरे की आँखें', 'Frame cut into two wide horizontal strips: opponent eyes and expression in one, creator in the other; the topic object breaks through the line. Headline on the line.', '100mm', 'contrasting key lights', 'magenta black + electric yellow', 'split_diagonal', 'bottom', 'आमने|सामने|मुकाबला'),
  _tc('db_walkout', 'exit', 'two', 'One Walks Away', 'विरोधी उठकर जाता, पलटकर देखता; होस्ट शांत बैठा', 'Opponent is leaving, looking back over the shoulder with a clear annoyed face; the creator sits calm in front with the evidence. Headline over the empty chair.', '35mm', 'doorway backlight + warm key', 'navy + copper + white', 'imax_depth', 'top', 'भाग|छोड़|हार|लाइव')
);
// the older face-off layouts hid the opponent (blur, silhouette, empty chair): now he has a face
(() => {
  const fix = {
    db_caller_host: ['the caller appears inside a phone or video-call window on the other side (soft silhouette if no photo)', 'the caller appears large inside a phone or video-call window on the other side, face clear and expressive'],
    db_evidence_slam: ['the opposing side is a blurred figure or claim in the background', 'the opponent stands just behind, face clear, reacting to it'],
    db_courtroom: ['the opposing chair is empty or dim', 'the opponent in the other chair reacts, face clear'],
    db_reaction_inset: ["shows the opponent's clip (silhouette or attached photo)", "shows the opponent's clear, expressive face"],
    db_stream_grid: ['2-3 smaller caller tiles (anonymous silhouettes unless photos attached) stacked on the other side', 'one large caller tile on the other side, face clear and reacting']
  };
  THUMB_CONCEPT_LIBRARY.debate.forEach(c => { const f = fix[c.id]; if (f) { c.layout = c.layout.replace(f[0], f[1]); if (c.people === 'any' || c.people === 'host') c.people = 'two'; } });
})();
const THUMB_SCIENCE_RE = /(विज्ञान|साइंस|वैज्ञानिक|ग्रह|तारा|ब्रह्मांड|अंतरिक्ष|कोशिका|वायरस|परमाणु|प्रयोग|science|space|planet|physics|biology|chemistry|\bdna\b|\bcell\b|robot|\bai\b)/i;

// ---------- Memory: an idea once given is not offered again ----------
const ideaWords = (t) => new Set(String(t || '').toLowerCase().split(/[^a-z0-9ऀ-ॣ०-ॿ]+/).filter(w => w.length > 3 && !/^(with|from|that|this|behind|side|beside|large|small|creator|background|headline|holding|standing|looking|face|clear)$/.test(w)));
function ideaSame(a, b) {
  const x = ideaWords(a), y = ideaWords(b);
  if (x.size < 3 || y.size < 3) return false;
  let hit = 0; x.forEach(w => { if (y.has(w)) hit++; });
  return hit / Math.min(x.size, y.size) >= 0.6;
}
const pastThumbIdeas = (n = 40) => getThumbConceptLog().filter(e => e.idea).slice(-n).map(e => e.idea);

// ---------- Step 1 result: what the AI understood ----------
function cleanThumbSense(p, title) {
  if (!p || typeof p !== 'object') return null;
  const s = (v, n = 220) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const op = p.opponent && typeof p.opponent === 'object' ? p.opponent : {};
  const out = { title, mood: s(p.mood, 60), understood: s(p.summary, 500), claim: s(p.coreClaim), literal: s(p.literalScene, 300), opponentLook: s(op.look), opponentMood: s(op.expression, 90), funny: p.intent === 'funny' || p.format === 'funny' };
  return out.understood || out.claim ? out : null;
}
const thumbSense = (tl, title) => (tl.sense && (!title || tl.sense.title === title) ? tl.sense : null);
// Who stands opposite. Never a stock "wise old man": taken from the topic, else an ordinary person of today.
function thumbOpponentLook(tl, title) {
  const own = String(tl.opponentAiPrompt || '').trim();
  if (own) return own.slice(0, 220);
  const s = thumbSense(tl, title);
  if (s?.opponentLook) return `${s.opponentLook}${s.opponentMood ? `; expression: ${s.opponentMood}` : ''}`;
  return 'an ordinary Indian man in his thirties in everyday modern clothes, lively and expressive, sure of his claim';
}

// ---------- A missing photo: hyper-realistic prompt for just that one image ----------
const MISSING_LOOK = {
  person: 'a real human being photographed in that era: natural skin with pores, real hair and eyes, period-correct clothes, hair, beard and ornaments taken from the art and texts of that time',
  deity: 'a dignified classical Indian sculpture, true to the iconography, photographed like a museum piece',
  inscription: 'a real weathered stone surface with carved old script in natural light, no invented readable words',
  site: 'the real place as it truly looks, in natural light',
  artifact: 'the real object as a museum photograph, true material and wear',
  book: 'an old manuscript or book, real paper or palm leaf texture, no invented readable text',
  character: 'an expressive character with realistic natural textures, like high-budget film effects'
};
const missingKindLook = (m) => MISSING_LOOK[m?.kind] || 'true to known historical or scientific sources, like a real photograph';
function missingImagePrompt(m) {
  const person = m.kind === 'person';
  return `Create one hyper-realistic photograph of ${m.name}${m.label && m.label !== m.name ? ` (${m.label})` : ''}.
Look: ${m.look ? `${m.look}. ` : ''}${missingKindLook(m)}.
Framing: ${person ? 'chest-up portrait, three-quarter view, eyes sharp, calm and dignified expression' : 'the subject complete and centred, sharp from edge to edge'}; plain dark grey background so it can be cut out easily.
Camera: full-frame, 85mm, f/4, soft key light from one side with a thin rim light, true colours, fine natural detail.
Avoid: painting, cartoon, 3D-render or plastic look, modern objects, text, watermark, border, extra people.
Output: one image, 4:5, high resolution.`;
}

// ---------- Style: the format sets only the mood and finish; the layout is decided fresh for every topic ----------
// v227: no layout words here (no split, scale, narrator-on-third...), so videos of one style never all look alike
const THUMB_FORMAT_LOOK = {
  documentary: 'Premium high-contrast documentary feel: rich deep shadows, luminous crisp subject, real stone, cloth and metal textures, vibrant period-correct colours, sharp commercial studio finish. Never muddy, flat, cartoon or cheap poster look.',
  debate: 'High-impact debate energy: razor-sharp clarity, strong warm-vs-cool rim-light contrast between the two sides, vivid punchy colours so the clash reads in one second.',
  podcast: 'Vibrant studio conversation feel: warm luminous key light on faces, crisp cyan/purple/amber rim separation, deep clean backdrop with soft bokeh, talk-show polish.',
  explainer: 'Crisp high-clarity explainer feel: ultra-clean dark or rich backdrop, glowing focal visual, vibrant accent colour, generous negative space, instant 1-second mobile readability.',
  news: 'Photojournalistic high-clarity urgency: tack-sharp real-photo crispness, punchy local contrast, one bright highlight on the proof, rich dark surroundings. No fake channel logo, ticker or breaking-news banner.',
  mystery_rev: 'Dramatic high-contrast mystery: deep obsidian blacks, one vivid glowing light beam on the crisp clue, rich atmospheric depth so the focal object pops forward.',
  funny: 'Vibrant commercial comedy look: bright luminous skin and clean saturated colours, razor-sharp edges, big clear expressions, the absurd claim shown literally. The joke is the claim, never a person, faith or community.'
};
function thumbStyleOf(tl) {
  const fmt = YT_THUMB_FORMATS_DB[tl.formatId] || YT_THUMB_FORMATS_DB.documentary;
  const sub = (fmt.subStyles || []).find(s => s.id === tl.subStyleId) || fmt.subStyles?.[0] || null;
  return { fmt, sub };
}
// a sub-style the creator picked by hand is a direction for the feel; it never fixes the composition
function thumbSubStyleHint(tl) {
  const { sub } = thumbStyleOf(tl);
  return tl.subStyleLock && sub ? `Sub-style feel the creator picked: ${sub.name} (${sub.blueprint}). Keep its feel; adapt the composition to this topic.` : '';
}
// one block for the final prompt and the art director
function thumbStyleLines(tl, p = {}) {
  const { fmt } = thumbStyleOf(tl);
  const people = p.noSecondPerson
    ? 'People: only the attached faces. Any other person this style mentions (guest, opponent, researcher, crowd) becomes an object, inscription, map or inset of the topic.'
    : 'People: only the attached faces and the second person listed below; nobody else.';
  const hint = thumbSubStyleHint(tl);
  return `STYLE MOOD (${fmt.name}; sets the feel, light and finish only, not the layout)
${THUMB_FORMAT_LOOK[fmt.id] || ''}${hint ? `\n${hint}` : ''}
The composition comes from THIS topic: the layout boxes and the layers in this prompt.
${people}`;
}

// ---------- Photos the creator gives: every one goes into the thumbnail, none is dropped ----------
// ChatGPT / Gemini take 10 pictures in one message: face + lettering card + layout blueprint leave room for 7 photos, 6 when a second person's photo goes too
const THUMB_PHOTO_MAX = 7;
function thumbPhotoMax(tl) { return THUMB_PHOTO_MAX - (tl?.opponentPhoto ? 1 : 0); }
function thumbPhotoUrls(tl) { return (tl.selectedWikiUrls || []).slice(0, THUMB_PHOTO_MAX); }
// v258: how many photos one thumbnail needs is decided per design. His own photos (uploaded, or picked by hand)
// always go; of the photos the app found, only those that are really shown in this layout go, and the rest stay in the Lab.
const THUMB_AUTO_MAX = 4;
// pictures the app itself ticked in his file count as found ones, until he taps one in the grid
function thumbMustGo(tl, u) { const w = (tl.wikiImages || []).find(x => x.url === u); return w?.fromDoc ? Boolean(w.hand) : thumbIsUserPhoto(tl, u); }
function thumbAutoUrls(tl) { return thumbPhotoUrls(tl).filter(u => !thumbMustGo(tl, u) && thumbPhotoRole(tl, u) === 'topic'); }
const thumbAutoSig = (tl, vr) => `${vr?.layoutId || ''}|${thumbAutoUrls(tl).join('|')}`;
function thumbPhotosFor(tl, vr) {
  const all = thumbPhotoUrls(tl), auto = thumbAutoUrls(tl);
  if (!vr || !auto.length) return all;
  const f = tl.finals?.[vr.id];
  const keep = new Set(f?.photos && f.photoSig === thumbAutoSig(tl, vr) ? f.photos : thumbAutoGuess(tl, vr, auto));
  // v267: a photo found for one headline goes with that design, not with the other two
  { const p = thumbTitlesFor(tl, vr); auto.forEach(u => { const l = (tl.wikiImages || []).find(w => w.url === u)?.line; if (l) keep[p && p.thumb === l ? 'add' : 'delete'](u); }); }
  // v262: whatever the count chooser said, every main subject of the topic keeps one photo
  const of = (u, s) => samePhotoSubject(photoMetaFor(tl, u).subject, s.name);
  thumbMustSubjects(tl).forEach(s => { if (all.some(u => of(u, s) && (!auto.includes(u) || keep.has(u)))) return; const u = auto.find(x => of(x, s)); if (u) keep.add(u); });
  return all.filter(u => !auto.includes(u) || keep.has(u));
}
// The people, gods, books or places that the topic itself names (of this topic's photo search), three at most
function thumbMustSubjects(tl) {
  const own = tl.photoTopicKey && tl.photoTopicKey === thumbTopicKey(tl) ? (tl.photoSubjects || []).filter(s => s.main) : [];
  if (own.length) return own.slice(0, 3);
  const named = topicNames(tl.manualTitle, topicText(tl)); // photos found before v262: what the title and the script name
  return named.length > 1 ? named.slice(0, 3).map(n => ({ name: n.name, label: n.label, kind: 'person', main: true })) : [];
}
// Main subjects that would go without any photo. A photo of his own without a name may show one of them, so it counts for one.
function thumbMissingSubjects(tl, codes = [], all = false) {
  const vars = (tl.variants || []).filter(v => !codes.length || codes.includes(v.id));
  if (!all && tl.missOk === thumbTopicKey(tl)) return [];
  const urls = [...new Set((vars.length ? vars : [null]).flatMap(v => thumbPhotosFor(tl, v)))];
  const free = urls.filter(u => { const m = photoMetaFor(tl, u); return m.own && !thumbMustSubjects(tl).some(s => samePhotoSubject(m.subject, s.name)) && thumbPhotoRole(tl, u) !== 'me'; }).length;
  return thumbMustSubjects(tl).filter(s => !urls.some(u => samePhotoSubject(photoMetaFor(tl, u).subject, s.name))).slice(free);
}
// Searches only the missing ones; the photos that are there stay. Gives back what is still missing.
async function thumbFindMissing(tl, miss, codes = []) {
  const old = [...(tl.wikiImages || [])], q = tl.wikiQuery, scene = tl.personSceneContext;
  tl.photoSubjects = thumbMustSubjects(tl).map(x => ({ ...x })); tl.photoTopicKey = thumbTopicKey(tl);
  await smartAutoFetchBestWebPhotos('', '', tl, { more: true, queries: miss.map(m => m.name), subjects: miss.map(m => ({ name: m.name, label: m.label, kind: m.kind, main: true })) });
  const now = new Set((tl.wikiImages || []).map(w => w.url));
  tl.wikiImages = [...(tl.wikiImages || []), ...old.filter(w => !now.has(w.url))]; tl.wikiQuery = q; tl.personSceneContext = scene;
  return thumbMissingSubjects(tl, codes, true);
}
// Without the AI's word: one photo for each place of this design that a real photo should fill
function thumbAutoGuess(tl, vr, auto) {
  const c = (tl.concepts || []).find(x => x.layoutId && x.layoutId === vr.layoutId) || {};
  const own = thumbPhotoUrls(tl).filter(u => !auto.includes(u));
  const host = Boolean(getThumbHostPick(tl, null, vr).photo || own.some(u => thumbPhotoRole(tl, u) === 'me'));
  const other = Boolean(tl.opponentPhoto || own.some(u => thumbPhotoRole(tl, u) === 'target') || findThumbConcept(vr.layoutId)?.people === 'two');
  const ownTopic = own.filter(u => thumbPhotoRole(tl, u) === 'topic').length;
  const words = (t) => new Set((String(t || '').toLowerCase().match(/[a-z\u0900-\u097f]{4,}/g) || []).map(w => w.slice(0, 6)));
  const hits = (u, t) => { const w = words(t); return [...words(thumbPhotoKindText(tl, u))].filter(x => w.has(x)).length; };
  const isPlace = (u) => { const t = thumbPhotoKindText(tl, u); return !THUMB_FG_RX.test(t) && THUMB_BG_RX.test(t); };
  // two places in front (main, second); a face fills one, his own photos fill theirs; two faces leave one small place between them
  let front = Math.max(0, (host && other ? 1 : 2 - (host || other ? 1 : 0)) - ownTopic);
  const rank = auto.map((u, i) => ({ u, i, s: hits(u, `${c.main || ''} ${c.second || ''}`) * 3 - (isPlace(u) ? 2 : 0) })).sort((a, b) => b.s - a.s || a.i - b.i);
  const out = rank.filter(x => !isPlace(x.u) || x.s > 0).slice(0, front).map(x => x.u);
  if (host && other && out.length) return out; // two faces: one thing between them is enough
  const place = out.some(isPlace) ? '' : auto.filter(u => !out.includes(u) && isPlace(u)).sort((a, b) => hits(b, c.background) - hits(a, c.background))[0];
  if (place) out.push(place);
  if (!out.length && !ownTopic) out.push(rank[0].u);
  return out;
}
function thumbPhotoRoom(tl) { return Math.max(0, thumbPhotoMax(tl) - (tl.selectedWikiUrls || []).length); }
// own upload, a photo from his file, or a photo he picked by hand (auto-found photos are not his)
function thumbIsUserPhoto(tl, u) {
  if (String(u || '').startsWith('data:')) return true;
  const w = (tl.wikiImages || []).find(x => x.url === u);
  return Boolean(w?.fromDoc || w?.source === 'My photo' || tl.photoMeta?.[u]?.p);
}
// ---------- What each photo is: me (the creator), target (the creator / channel / person the video talks about) or topic (proof, place, object) ----------
const THUMB_ROLES = ['topic', 'me', 'target'];
function thumbPhotoRole(tl, u) { const r = tl.photoRoles?.[u]; return r === 'me' || r === 'target' ? r : 'topic'; }
function thumbTargetUrls(tl) { return thumbPhotoUrls(tl).filter(u => thumbPhotoRole(tl, u) === 'target'); }
function thumbTargetName(tl, u) { const o = tl.oppInfo?.[u] || {}; return String(o.channel || o.name || '').trim(); }
function thumbTargetLabel(tl, u) {
  const o = tl.oppInfo?.[u] || {};
  const nm = thumbTargetName(tl, u);
  const what = o.kind === 'logo' ? 'channel logo' : o.kind === 'face' ? 'person' : 'creator';
  const yt = o.channel ? ` (YouTube channel${o.subs ? `, ${o.subs} subscribers` : ''})` : '';
  return nm ? `${nm}${yt}: the ${what} this video talks about` : `the ${what} this video talks about`;
}
// One vision call: which of his own photos is himself, which is the one he talks about (a logo or another creator), which is proof.
// Only his own photos are looked at; a role he set by hand is never changed. Names come only from text written in the picture.
async function classifyThumbPhotoRoles(tl) {
  const todo = thumbPhotoUrls(tl).filter(u => thumbIsUserPhoto(tl, u) && !tl.photoRoles?.[u]);
  if (!todo.length || !getActiveProviders().some(p => VISION_CAPABLE_PROVIDERS.has(p.id))) return false;
  await ensureThumbPhotoData(tl);
  const hp = getThumbHostPick(tl);
  const imgs = [];
  if (String(hp.photo || '').startsWith('data:image/')) imgs.push({ dataUrl: hp.photo, label: 'CREATOR' });
  const list = todo.map(u => ({ u, d: tl.wikiDataUrlCache?.[u] || (String(u).startsWith('data:image/') ? u : '') })).filter(x => x.d);
  list.forEach((x, i) => imgs.push({ dataUrl: x.d, label: `PHOTO ${i + 1}` }));
  if (!list.length) return false;
  const res = await runMasterAI({
    taskType: 'vision', json: true, maxTokens: 400, temperature: 0.1, deadlineMs: 40000, quiet: true,
    systemPrompt: `A YouTube creator attached photos for one thumbnail. ${imgs[0]?.label === 'CREATOR' ? 'The image labelled CREATOR is his own face. ' : ''}Say what each PHOTO is. Return STRICT JSON ONLY: {"photos":[{"n":1,"role":"me|target|topic","kind":"logo|face|other","name":""}]}
role: "me" = the same person as CREATOR (only when CREATOR is given and it is clearly the same face). "target" = a YouTube channel logo or channel art, or a photo of another YouTuber or public speaker the video answers or exposes. "topic" = anything else: sculpture, inscription, coin, place, book, page, map, chart, screenshot of a claim.
kind: "logo" for a logo or channel art, "face" for a person, else "other".
name: only text that is written in the picture itself (the channel name in a logo, a caption). Never guess a name from a face; leave it empty then.`,
    userPrompt: `${list.length} photo(s).`,
    images: imgs,
    demoFallbackFn: () => '{}'
  }).catch(() => null);
  if (!aiOk(res)) return false;
  const j = extractJsonFromAI(res.text || '') || {};
  const arr = Array.isArray(j.photos) ? j.photos : [];
  tl.photoRoles = { ...(tl.photoRoles || {}) };
  tl.oppInfo = { ...(tl.oppInfo || {}) };
  tl.photoKinds = { ...(tl.photoKinds || {}) };
  list.forEach((x, i) => {
    const r = arr.find(a => Number(a.n) === i + 1) || {};
    const role = THUMB_ROLES.includes(r.role) ? r.role : 'topic';
    tl.photoRoles[x.u] = role === 'me' && imgs[0]?.label !== 'CREATOR' ? 'topic' : role;
    tl.photoKinds[x.u] = ['logo', 'face'].includes(r.kind) ? r.kind : 'other';
    if (tl.photoRoles[x.u] === 'target') tl.oppInfo[x.u] = { ...(tl.oppInfo[x.u] || {}), kind: ['logo', 'face'].includes(r.kind) ? r.kind : 'other', name: String(r.name || '').replace(/\s+/g, ' ').trim().slice(0, 60), auto: true };
  });
  return true;
}
// Is the target a YouTube creator? One channel search on the name (100 quota units), then its subscriber count (1 unit).
async function lookupThumbTarget(tl, u, force = false) {
  const o = tl.oppInfo?.[u];
  const name = String(o?.name || '').trim();
  if (!name || (o.checked === name && !force) || typeof ytApiGet !== 'function' || typeof hasYtAccess !== 'function' || !hasYtAccess()) return o || null;
  const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, '');
  const r = await ytApiGet('search', { part: 'snippet', type: 'channel', q: name, maxResults: 5 }).catch(() => null);
  const hit = (r?.items || []).find(it => { const a = norm(it.snippet?.channelTitle || it.snippet?.title), b = norm(name); return a && b && (a === b || a.includes(b) || b.includes(a)); });
  const next = { ...o, checked: name, channel: '', channelId: '', subs: '' };
  if (hit) {
    next.channel = String(hit.snippet.channelTitle || hit.snippet.title || '').slice(0, 80);
    next.channelId = hit.snippet.channelId || hit.id?.channelId || '';
    const st = next.channelId ? await ytApiGet('channels', { part: 'statistics', id: next.channelId }).catch(() => null) : null;
    const n = Number(st?.items?.[0]?.statistics?.subscriberCount || 0);
    next.subs = n ? (typeof fmtCount === 'function' ? fmtCount(n) : String(n)) : '';
  }
  tl.oppInfo = { ...(tl.oppInfo || {}), [u]: next };
  return next;
}
// photos not downloaded yet are fetched before anything is sent
async function ensureThumbPhotoData(tl) {
  const todo = thumbPhotoUrls(tl).filter(u => !tl.wikiDataUrlCache?.[u]);
  await Promise.all(todo.map(async u => { const d = await urlToCompressedDataUrl(u, 900).catch(() => ''); if (d) tl.wikiDataUrlCache = { ...(tl.wikiDataUrlCache || {}), [u]: d }; }));
}
// Check before sending: every photo is attached and the prompt asks for all of them
function thumbPhotoProblem(tl, vr, promptText, needData = true) {
  const noHead = thumbHeadlineMissing(tl, vr); if (noHead) return noHead; // v267: a design without a finished headline of its own is never sent
  const urls = tl.selectedWikiUrls || [];
  if (urls.length > thumbPhotoMax(tl)) return `${urls.length} फ़ोटो हैं, ${thumbPhotoMax(tl)} तक जाती हैं — कुछ हटाएँ`;
  if (!urls.length) return '';
  const need = thumbPhotosFor(tl, vr);
  const sent = thumbSendImages(tl, vr).filter(x => x.kind === 'photo');
  if (!need.length) return '';
  if (needData) {
    const miss = sent.filter(x => !String(x.d || '').startsWith('data:image/')).length;
    if (miss) return `${miss} फ़ोटो डाउनलोड नहीं हुई — फिर दबाएँ या उसे बदलें`;
  }
  if (sent.length !== need.length) return 'सारी फ़ोटो अटैच नहीं हुईं — फिर दबाएँ';
  if (!String(promptText || '').includes(`Use ALL ${need.length} attached photo`)) return 'प्रॉम्प्ट में सारी फ़ोटो का निर्देश नहीं है — ✨ Create फिर दबाएँ';
  return '';
}

// ---------- Images that really go to ChatGPT / Gemini: one list for the prompt and for every send button ----------
// all = also the found photos that this design leaves out (only for the AI that chooses among them)
function thumbSendImages(tl, vr, intentId = null, all = false) {
  const pics = all ? thumbPhotoUrls(tl) : thumbPhotosFor(tl, vr);
  const hp = getThumbHostPick(tl, intentId, vr);
  const list = [];
  // a photo he marked as himself is his face for this thumbnail: no second copy from the face bank
  const meGiven = pics.some(u => thumbPhotoRole(tl, u) === 'me');
  if (meGiven) { /* no bank face */ }
  else if (hp.photo) list.push({ kind: 'host', d: hp.photo, name: 'ssiro_1_my_face' });
  else if (hp.chart) list.push({ kind: 'chart', d: hp.chart, name: 'ssiro_2_expression_chart' });
  if (tl.opponentPhoto) list.push({ kind: 'opponent', d: tl.opponentPhoto, name: 'ssiro_4_opponent' });
  // the creator's own face always goes (v258), whatever the concept
  // every photo of this design is listed, downloaded or not, so the prompt counts all of them
  pics.forEach((u, i) => list.push({ kind: 'photo', role: thumbPhotoRole(tl, u), url: u, d: tl.wikiDataUrlCache?.[u] || (String(u).startsWith('data:image/') ? u : ''), name: `ssiro_${5 + i}_photo` }));
  if (thumbTextMode(tl) === 'ai') list.push({ kind: 'font', name: 'ssiro_20_typography', hook: `${vr?.hook1 || ''} | ${vr?.hook2 || ''}` });
  // always last, so the numbers of the other pictures never change
  if (vr && thumbLayoutPick(tl, vr.id) !== 'off') list.push({ kind: 'blueprint', name: 'ssiro_21_layout_blueprint' });
  return list;
}
function thumbSendDataUrls(tl, vr) {
  const font = getThumbFontName(tl).replace(' Bold', '');
  return thumbSendImages(tl, vr).map(x => ({ ...x, d: x.d || (x.kind === 'font' ? renderFontBlueprintDataUrl(x.hook, font, tl.lineMode || '2line') : x.kind === 'blueprint' ? renderLayoutBlueprintDataUrl(vr, tl) : '') })).filter(x => String(x.d || '').startsWith('data:image/'));
}
function thumbPhotoName(tl, u) {
  const m = photoMetaFor(tl, u);
  if (m.own) return m.subject ? `picture of ${m.subject}, given by the creator` : "the creator's own topic photo";
  const t = String(m.title || '').replace(/\.[a-z]{3,4}$/i, '').replace(/_+/g, ' ').trim();
  return `real photo: ${(m.subject && !t.toLowerCase().includes(m.subject.toLowerCase()) ? `${m.subject}, ${t}` : (t || m.subject)).slice(0, 70)}`;
}

// ---------- Step 3: the final plan (one AI call over everything that was picked) ----------
// The headline as the image AI must write it: exact words, letter by letter, font, size, colour, shadow and place
function thumbAksharas(t) {
  const s = String(t || '').trim();
  try { return [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(s)].map(x => x.segment).filter(x => x.trim()); }
  catch (e) { return s.match(/[\u0900-\u097F][\u093A-\u094F\u0951-\u0957\u0962\u0963\u0900-\u0903]*(?:\u094D[\u0915-\u0939\u0958-\u095F][\u093A-\u094F\u0900-\u0903]*)*|\S/g) || []; }
}
// frame = wide | square | tall; the places of all elements come from js/04d-thumb-blueprint.js
function thumbFrameKind(w, h) { const r = Number(w) / Number(h || 1); return r < 0.8 ? 'tall' : r <= 1.25 ? 'square' : 'wide'; }
// letter height (top line to the base of the letters, lower matras not counted) as % of the canvas height: [min, target, max]
const THUMB_TEXT_SIZE = { wide: { one: [15, 16.5, 18], two: [13, 14.5, 16] }, square: { one: [11, 12.5, 14], two: [9.5, 11, 12] }, tall: { one: [6.5, 7.5, 8.5], two: [5.5, 6.5, 7.5] } };

// The headline as the image AI must write it: exact words, letter by letter, font, exact zone, size range, proportions, colour, glow
function thumbHeadlineSpec({ h1 = '', h2 = '', bk = {}, typo = '', fontIdx = -1, plan, h = 1080 }) {
  const box = plan.layout.text, mid = Math.abs(box[0] + box[2] / 2 - 50) < 6;
  const align = mid ? 'centred' : plan.side === 'right' ? 'right-aligned' : 'left-aligned';
  const fm = typeof fontMeta === 'function' ? fontMeta(bk.enabled ? bk.hindiFont : String(typo).replace(/ Bold$/, '')) : null;
  const fontLine = bk.enabled ? typo : `"${fm?.id || typo}" (${fm?.spec || 'Bold 700'}; free font: ${typeof GF === 'function' ? GF(fm?.id || typo) : ''})`;
  const c1 = bk.enabled ? bk.line1Color : '#FFD700', c2 = bk.enabled ? bk.line2Color : '#FFFFFF', sh = bk.strokeColor || '#000000';
  const spell = (t) => thumbAksharas(t).join(' · ');
  const lines = h2 ? `Line 1: "${h1}"\nLine 2: "${h2}"` : `One line: "${h1}"`;
  // measured with the real font, so these letters really fit into the box
  const [mn, tg, mx] = [plan.fit.min, plan.fit.target, plan.fit.max].map(v => Math.round(v * 10) / 10);
  const px = (v) => Math.round(Number(h) * v / 100);
  return `HEADLINE: write exactly these Hindi words and no other text anywhere in the picture
${lines}
Letter by letter (check every matra and half letter): ${h2 ? `Line 1 = ${spell(h1)} | Line 2 = ${spell(h2)}` : spell(h1)}
Font: ${fontLine}${fontIdx >= 0 ? `; copy the letter shapes and their width-to-height proportions from the lettering sample (IMAGE ${fontIdx + 1})` : ''}. Heavy bold Devanagari.
Zone: the headline sits only inside the TEXT ZONE (${bpZone(box)}, in percent of the canvas), ${align}, with ${h2 ? 'Line 2 directly under Line 1' : 'the words on one line'}.
Size: ${h2 ? 'Line 1' : 'the'} letter height (from the top line down to the base of the letters, lower matras not counted) is ${tg}% of the picture height (about ${px(tg)} px), never below ${mn}% (${px(mn)} px) and never above ${mx}% (${px(mx)} px).${h2 ? ` Line 2 is 80% of Line 1's height (about ${px(tg * 0.8)} px), same font and weight. Gap from the base of Line 1 down to the top line of Line 2: about ${Math.round(plan.fit.gap * 100)}% of Line 1's height, so no matra of one line ever touches the other line.` : ''}
Width: the whole headline block is at most ${Math.round(box[2] * 0.96)}% of the picture width. Pick the size inside the range above so it fits. If the words are short, leave empty space around them.
Proportions: NEVER stretch, squash, widen, condense, slant, curve, warp or put the letters in perspective to fill the zone. Every letter keeps the font's natural width and height, exactly as in the sample. Even, normal letter spacing; the same scale across each line; straight horizontal baselines.
Colour: ${h2 ? `Line 1 ${c1}, Line 2 ${c2}` : c1}, flat solid fill; a soft ${sh} glow behind the letters (about 25% of the letter height wide, 55% opacity, slightly down) so they read on any background; no box, no hard outline, no gradient, no bevel, no 3D. If the area behind the headline is bright or busy, darken only that area with a soft gradient, never a solid panel.
Keep clear: the headline never touches a face, the eyes or the main proof, never goes into the bottom-right time-stamp corner, and no letter is cut by the edge or the 4% margin.
Devanagari: one unbroken top line (shirorekha) over each word, every matra on the right letter, no missing, extra or mirrored letters, no English letters.`;
}
// Which of the AI-made items (no real photo found) a concept actually shows, matched by name or kind in its layers
const THUMB_MAKE_STOP = new Set(['ancient', 'india', 'indian', 'inscription', 'statue', 'temple', 'stupa', 'pillar', 'edict', 'manuscript', 'book', 'site', 'coin', 'seal', 'king', 'emperor', 'dynasty', 'the', 'of', 'and', 'from', 'with', 'portrait', 'photo', 'image']);
function thumbMakeForLayers(make = [], text = '') {
  const t = String(text || '').toLowerCase();
  // "the line with Pushyamitra's name" shows a word, not the person
  const tPeople = t.replace(/\b(?:the|a)\s+(?:word|name|title)\s+["“']?[a-z\u0900-\u097f]+/g, ' ').replace(/[a-z\u0900-\u097f]+'s\s+(?:name|title)\b/g, ' ');
  const wordsOf = (x) => new Set(x.split(/[^a-z\u0900-\u097f]+/).filter(w => w.length >= 4).map(w => w.slice(0, 5)));
  const words = wordsOf(t), peopleWords = wordsOf(tPeople);
  const kindWord = { inscription: /inscription|edict|record|stone|letters|brahmi|script/, person: /portrait|king|general|ruler|emperor|figure|person|man|woman|sage|face/, book: /book|manuscript|page|text|palm.?leaf|story/, site: /site|stupa|temple|ruins?|monument|fort|aerial|place|railing/, artifact: /coin|seal|artifact|object|pot|sculpture/, deity: /deity|god|goddess|idol|sculpture/ };
  return make.filter(m => {
    const names = `${m.name || ''} ${m.label || ''}`.toLowerCase().split(/[^a-z\u0900-\u097f]+/).filter(w => w.length >= 4 && !THUMB_MAKE_STOP.has(w));
    if (names.some(w => (m.kind === 'person' ? peopleWords : words).has(w.slice(0, 5)))) return true;
    return !names.length && kindWord[m.kind]?.test(t); // a nameless item ("ancient stone inscription") goes by its kind
  }).slice(0, 3);
}
function thumbPickedParts(vr, title, facts, tl, all = false) {
  const fmtObj = YT_THUMB_FORMATS_DB[tl.formatId] || YT_THUMB_FORMATS_DB.documentary;
  const intent = getEffectiveThumbIntent(title, facts, tl);
  const concept = (tl.concepts || []).find(c => c.layoutId && c.layoutId === vr.layoutId) || tl.concepts?.[tl.selectedConceptIdx || 0] || null;
  const lay = findThumbConcept(vr.layoutId || concept?.layoutId);
  const imgs = thumbSendImages(tl, vr, intent.id, all);
  const host = imgs.some(x => x.kind === 'host' || x.kind === 'chart' || x.role === 'me');
  const targets = imgs.filter(x => x.role === 'target');
  const twoSided = fmtObj.id === 'debate' || intent.id === 'debate' || lay?.people === 'two' || tl.personSceneContext?.mode === 'reply_two_person';
  const aiOpp = twoSided && thumbOppWanted(tl) && !tl.opponentPhoto && !targets.length && tl.debatePhotoMode !== 'symbolic';
  const make = (tl.photoMissing || []).filter(m => m.ai !== false).slice(0, 5);
  const skip = (tl.photoMissing || []).filter(m => m.ai === false).map(m => m.name).slice(0, 3);
  // the one he talks about (another creator, a channel logo) is a key point beside him, in every style
  const twoKey = targets.length > 0 && host;
  return { fmtObj, intent, concept, lay, imgs, host, aiOpp, make, skip, targets, twoKey, twoFaces: twoKey || (lay?.people === 'two' && (aiOpp || Boolean(tl.opponentPhoto))), noSecondPerson: !aiOpp && !tl.opponentPhoto && !targets.length };
}
// Changes when a pick that shapes the picture changes (headline edits do not need a new plan)
function thumbFinalSig(vr, title, tl) {
  const k = (d) => d ? `${String(d).length}:${String(d).slice(-24)}` : '';
  const c = (tl.concepts || []).find(x => x.layoutId === vr.layoutId) || {};
  return JSON.stringify([String(title || '').trim(), vr.layoutId, c.main || c.title, tl.formatId, tl.subStyleId, tl.intent, tl.intentAuto, thumbEmotion(tl) ? tl.mood : 'auto', tl.sizeRatio, tl.debatePhotoMode, tl.opponentAiPrompt, k(tl.opponentPhoto), thumbFaceOwn(tl) ? [tl.pinBy?.[vr.id] || '', tl.repickBy?.[vr.id] || 0, tl.expressionOverride || 'auto'] : 0, (tl.hostBank || []).length || k(tl.hostPhoto), thumbPhotoUrls(tl).map(u => String(u).slice(-40) + thumbPhotoRole(tl, u) + thumbTargetName(tl, u)), (tl.photoMissing || []).map(m => [m.name, m.ai === true ? 'ai' : m.ai === false ? 'off' : 'real'])]);
}
const thumbFinalReady = (vr, title, tl) => Boolean(vr && tl.finals?.[vr.id] && tl.finals[vr.id].sig === thumbFinalSig(vr, title, tl));
async function buildThumbFinal(vr, title, facts, tl) {
  const sig = thumbFinalSig(vr, title, tl);
  const p = thumbPickedParts(vr, title, facts, tl, true);
  const autoU = thumbAutoUrls(tl), autoN = p.imgs.map((x, i) => x.kind === 'photo' && autoU.includes(x.url) ? i + 1 : 0).filter(Boolean);
  const sense = thumbSense(tl, title);
  const emo = thumbEmotion(tl);
  const extras = Math.max(0, p.imgs.filter(x => !['font', 'blueprint'].includes(x.kind)).length - 2);
  const [fw, fh] = thumbFrame(tl);
  const seen = [...bpRecent(tl).slice(-6), ...['A', 'B', 'C'].filter(id => id < vr.id).map(id => tl.bpLocks?.[id]?.layout).filter(Boolean)].map(o => `headline ${bpZone(o.text)}; hero ${bpZone(o.hero)}${o.second ? `; second ${bpZone(o.second)}` : ''}`);
  const imgTxt = p.imgs.filter(x => x.kind !== 'blueprint').map((x, i) => `IMAGE ${i + 1}: ${x.kind === 'host' || x.kind === 'chart' ? 'the creator' : x.kind === 'opponent' ? 'the second person' : x.kind === 'font' ? 'lettering sample (not part of the scene)' : x.role === 'me' ? "the creator (his own photo)" : x.role === 'target' ? `TARGET: ${thumbTargetLabel(tl, x.url)}` : thumbPhotoName(tl, x.url)}${autoN.includes(i + 1) ? ' (FOUND by the app: use it only if this design shows it)' : ''}`).join('\n');
  const tgtN = p.imgs.map((x, i) => x.role === 'target' ? `IMAGE ${i + 1}` : '').filter(Boolean);
  const story = thumbStory(tl), scenes = storyActive(p, tl) ? storyFamsFor(tl, story).filter(f => !['A', 'B', 'C'].filter(id => id < vr.id).some(id => tl.bpLocks?.[id]?.layout?.family === f)) : [];
  let art = null, by = '', photos = null;
  const res = await runMasterAI({
    taskType: 'reasoning', json: true, maxTokens: 1200, temperature: 0.6, deadlineMs: 45000,
    systemPrompt: `You are the art director who locks the final plan of ONE YouTube thumbnail. Everything is already chosen; fit it into three layers and keep it simple enough to read in one second on a phone.
Return STRICT JSON only, plain English, each value at most 35 words:
{${scenes.length ? `"scene":"<one id from SCENES that shows THIS idea best>",` : ''}${!story.two && scenes.length ? `"detail":"the one spot on the main object that proves it, really visible in the attached photo, max 12 words, or empty",` : ''}"main":"KEY POINT 1: the one thing the eye hits first, what it does, its expression","second":"KEY POINT 2: the one thing that answers or clashes with it","background":"one quiet setting that tells where we are, nothing competing","placement":"where main, second and headline sit in the frame","light":"light and colour that fit the mood","textZone":"left | right | top | bottom: the calm area for the headline","depth":"which element is sharp in front, which is a framed inset, which is blurred, darkened or blended into the background, and how strongly","boxes":{"headline":[x,y,w,h],"hero":[x,y,w,h],"second":[x,y,w,h]${extras ? ',"extras":[x,y,w,h]' : ''}}${autoN.length ? ',"photos":[image numbers]' : ''}}
"boxes" = numbers in percent of a ${fw}x${fh} canvas (x,y = top left corner; w,h = size). Draw the layout that fits THIS idea best: a clash gets two big equal sides, one great proof gets most of the frame, a person beside a proof gets both large. No box overlaps another; 4% margin; nothing but the hero in the bottom-right corner (x over 84 and y over 80); the headline box is wide enough for its words; hero at least 25% of the area${extras ? '; "extras" is one free area for the other photos as small cards' : ''}. It must look clearly different from the earlier layouts listed.${scenes.length ? ` With a "scene" the app draws the boxes itself, so leave "boxes" out.\nSCENES: ${scenes.map(f => `${f} = ${STORY_FAMS[f].menu}`).join('; ')}.` : ''}

Rules: the Style sets only the mood, light and finish; the layout is the chosen concept's own composition for this topic, so follow that concept.${p.noSecondPerson ? ' No second person, opponent or stranger: the only person is the creator (if attached); the second point is an object, text, inscription, map or symbol.' : ''} ${p.host ? (scenes.length ? 'The creator has a place of his own beside the scene, so "main" and "second" describe only the topic, never him. ' : 'The creator is always in the picture, as the main or the second point. ') : ''}Name each photo you use as IMAGE n. ${autoN.length ? `Decide yourself how many of the FOUND photos (${autoN.map(n => `IMAGE ${n}`).join(', ')}) this one design needs, and list exactly those in "photos": only photos that really show this topic and that the viewer will clearly see, usually 1 to 3 (main proof, second proof, the real place as background); a small extra card only when it adds a different proof. Leave out look-alikes and weak ones.${thumbMustSubjects(tl).length > 1 ? ` The topic is about ${thumbMustSubjects(tl).map(s => s.name).join(' AND ')}: a photo of EACH of them is used and clearly visible.` : ''} The other photos are the creator's own and MUST all be clearly visible.` : 'Every attached photo MUST be clearly visible in the picture.'} If there are more photos than two layers can hold, each extra photo gets its own clear inset panel or framed card; none that you use is hidden, blurred away or replaced. Items to create are used too. Nothing else is added: no extra people, props or symbols. Never plan readable writing other than the headline: no invented inscription, letters, script or numbers on stones, coins, pages or signs; an inscription appears only as an attached photo. The main point may be a manuscript, page, inscription or coin only when its real photo is attached. No decorative props (pots, herbs, candles, extra books); the background is one quiet, dark setting. Insets sit in one tidy column away from the headline and out of the bottom-right time-stamp corner.${tgtN.length ? ` ${tgtN.join(' and ')} ${tgtN.length > 1 ? 'are' : 'is'} the TARGET (who the video talks about): ${p.twoKey ? 'main and second are the creator and the target on opposite sides, both large and clear' : 'the target is the main point, large and clear'}; topic photos sit between, behind or as panels.` : ''} Only facts from the material; ${p.intent.id === 'funny' ? 'the absurd claim may be shown literally, as comedy about the claim itself, never about a person, faith, deity or community, and nothing sexual.' : 'no invented facts.'}`,
    userPrompt: `Title: ${title}\n${thumbStoryLines(story)}\n${thumbTopicCardLine(thumbTopicCard(tl))}\nUnderstood: ${sense?.understood || String(facts || '').slice(0, 500)}${sense?.claim ? `\nClaim: ${sense.claim}` : ''}${sense?.literal && p.intent.id === 'funny' ? `\nClaim shown literally: ${sense.literal}` : ''}\nMood: ${emo ? `${emo.label} (chosen by the creator): ${emo.face}; ${emo.scene}` : sense?.mood || p.intent.label}\nStyle: ${thumbStyleLines(tl, p).split('\n').slice(1).join(' ')}\nChosen concept: ${p.concept ? [p.concept.main || p.concept.whatIsShown, p.concept.second, p.concept.background].filter(Boolean).join(' | ') : '-'}\nLayout: ${p.concept?.layout ? p.concept.layout : p.lay ? `${p.lay.name}. ${p.lay.layout}` : getThumbPosePatternSpec(vr.shortCode || 'A', p.fmtObj.id, null, p.intent.id)}${seen.length ? `\nEarlier layouts, do not repeat: ${seen.join(' | ')}` : ''}\nHeadline: ${vr.hook1}${vr.hook2 ? ` / ${vr.hook2}` : ''}${thumbTitlesFor(tl, vr)?.shows ? `\nThe picture must make visible: ${thumbTitlesFor(tl, vr).shows}` : ''}${tl.deepBrief?.mustNotMisrepresent ? `\nDo not show wrongly: ${tl.deepBrief.mustNotMisrepresent}` : ''}${p.concept?.composition ? `\nComposition idea: ${p.concept.composition}` : ''}${p.concept?.palette ? `\nColours idea: ${p.concept.palette}` : ''}\nAttached:\n${imgTxt || 'none'}\nCreate (no photo found): ${p.make.map(m => m.name).join(', ') || 'none'}${p.aiOpp ? `\nOpponent to create: ${thumbOpponentLook(tl, title)}` : ''}`,
    demoFallbackFn: () => '{}'
  });
  if (aiOk(res)) {
    try {
      const j = extractJsonFromAI(res.text) || {};
      const s = (v) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 320);
      if (s(j.main) && s(j.background)) { const tz = String(j.textZone || '').toLowerCase().trim(); art = { main: s(j.main), second: s(j.second), background: s(j.background), placement: s(j.placement), light: s(j.light), textZone: ['left', 'right', 'top', 'bottom'].includes(tz) ? tz : '', depth: s(j.depth), scene: scenes.includes(j.scene) ? j.scene : '', detail: s(j.detail).slice(0, 110), boxes: j.boxes && typeof j.boxes === 'object' ? Object.fromEntries(['headline', 'hero', 'second', 'extras'].filter(k => Array.isArray(j.boxes[k])).map(k => [k, j.boxes[k].slice(0, 4).map(Number)])) : null }; by = res.providerUsed || 'AI'; }
      if (art && autoN.length && Array.isArray(j.photos)) {
        // a photo that the plan names is always among the chosen ones
        const named = [...`${art.main} ${art.second} ${art.background}`.matchAll(/IMAGE\s*#?(\d+)/gi)].map(m => Number(m[1]));
        const pick = [...new Set([...named, ...j.photos.map(x => Number(String(x).replace(/\D/g, '')))])].filter(n => autoN.includes(n)).slice(0, THUMB_AUTO_MAX);
        if (pick.length || p.imgs.some(x => x.kind === 'photo' && !autoU.includes(x.url))) photos = pick.map(n => p.imgs[n - 1].url);
      }
    } catch (e) {}
  }
  if (sig !== thumbFinalSig(vr, title, tl)) return { changed: true };
  tl.finals = { ...(tl.finals || {}), [vr.id]: { sig, art, by, at: Date.now(), ...(photos ? { photos, photoSig: thumbAutoSig(tl, vr) } : {}) } };
  // the plan was written with the numbers of all photos; the ones that stay behind change the count
  if (art && autoN.length) {
    const now = thumbSendImages(tl, vr, p.intent.id), same = (a, b) => a.kind === b.kind && (a.url || '') === (b.url || '');
    const renum = (t) => String(t || '').replace(/IMAGE\s*#?(\d+)/gi, (m, n) => { const o = p.imgs[Number(n) - 1], k = o ? now.findIndex(x => same(x, o)) : -1; return k >= 0 ? `IMAGE ${k + 1}` : 'the background'; });
    ['main', 'second', 'background', 'placement', 'light', 'depth'].forEach(k => { art[k] = renum(art[k]); });
  }
  return { ok: true, byAi: Boolean(art) };
}

// ---------- Topic card: who / when / where for THIS topic only (never carried to the next one) ----------
function thumbTopicCard(tl = state.thumbLab) {
  const c = tl && tl.topicCard;
  return c && c.key === thumbTopicKey(tl) && (c.subjectEn || c.subject) ? c : null;
}
function thumbTopicCardLine(c) {
  if (!c) return '';
  const where = [c.era, c.place].filter(Boolean).join(', ');
  return `Topic card: ${c.subjectEn || c.subject}${c.subject && c.subjectEn && c.subject !== c.subjectEn ? ` (${c.subject})` : ''}${where ? `, ${where}` : ''}.${c.visuals ? ` Looks: ${c.visuals}` : ''}${c.wiki ? `\nWikipedia (${c.wikiTitle}): ${c.wiki}` : ''}`;
}
// Research: the Wikipedia article of the main subject confirms who / when before any idea is written
function thumbPromptTopicLines(tl) {
  const c = thumbTopicCard(tl);
  if (!c) return '';
  const where = [c.era, c.place].filter(Boolean).join(', ');
  return `Subject: ${c.subjectEn || c.subject}${where ? ` (${where})` : ''}. The picture is about this video's question and nothing else.\n${c.visuals ? `True to that time and place: ${c.visuals}\n` : ''}`;
}
async function fetchThumbWikiFacts(card) {
  const name = String(card?.subjectEn || '').trim();
  if (!name) return null;
  const get = async (u) => { const r = await fetchWithTimeout(u, {}, 9000); return r.ok ? r.json() : null; };
  const summary = async (t) => {
    const j = await get(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/ /g, '_'))}`).catch(() => null);
    return j && j.type !== 'disambiguation' && j.extract ? j : null;
  };
  let j = await summary(name);
  if (!j) {
    const sr = await get(`https://en.wikipedia.org/w/api.php?origin=*&format=json&action=query&list=search&srlimit=1&srsearch=${encodeURIComponent(name)}`).catch(() => null);
    const t = sr?.query?.search?.[0]?.title;
    if (t) j = await summary(t);
  }
  if (!j) return null;
  card.wiki = String(j.extract).replace(/\s+/g, ' ').trim().slice(0, 600);
  card.wikiTitle = String(j.title || name).slice(0, 90);
  return card;
}

// ---------- v225: which attached topic photo goes where (background / main / second / inset) ----------
const THUMB_BG_RX = /\b(temple|fort|site|ruins?|cave|place|landscape|city|river|mountain|stupa|palace|monument|excavation|village|ghat|valley|hill|map|town|street|building|campus)\b|मंदिर|किला|क़िला|स्थल|गुफा|नगर|नदी|पर्वत|पहाड़|खंडहर|स्तूप|महल|नक्शा|गाँव|घाट/i;
const THUMB_FG_RX = /\b(inscription|edict|book|manuscript|page|coin|seal|statue|idol|sculpture|deity|god|goddess|person|portrait|king|artifact|artefact|pillar|plate|stone|scripture|text|document)\b|अभिलेख|शिलालेख|पुस्तक|किताब|ग्रंथ|पांडुलिपि|सिक्का|मूर्ति|देवी|देवता|भगवान|राजा|व्यक्ति|ताम्रपत्र/i;
function thumbPhotoKindText(tl, u) {
  const w = (tl.wikiImages || []).find(x => x.url === u) || {};
  return `${w.kind || ''} ${w.subject || ''} ${w.title || ''} ${thumbPhotoName(tl, u)}`;
}
function thumbPhotoLayerPlan(tl, imgs, secondIsPerson) {
  const topic = imgs.map((x, i) => ({ x, n: i + 1 })).filter(o => o.x.kind === 'photo' && o.x.role === 'topic');
  const plan = { main: 0, second: 0, back: 0, inset: [] };
  if (!topic.length) return plan;
  const kindOf = (o) => {
    const w = (tl.wikiImages || []).find(z => z.url === o.x.url) || {};
    if (w.layer === 'background' || w.layer === 'main' || w.layer === 'second' || w.layer === 'inset') return w.layer;
    const t = thumbPhotoKindText(tl, o.x.url);
    return THUMB_FG_RX.test(t) ? 'fg' : THUMB_BG_RX.test(t) ? 'background' : 'fg';
  };
  const left = [];
  topic.forEach(o => { const k = kindOf(o); if (k === 'background' && !plan.back && topic.length > 1) plan.back = o.n; else left.push({ ...o, k }); });
  const firstOf = (want) => { const i = left.findIndex(o => o.k === want); return i >= 0 ? left.splice(i, 1)[0].n : 0; };
  plan.main = firstOf('main') || (left.length ? left.shift().n : 0);
  if (!secondIsPerson) plan.second = firstOf('second') || (left.length ? left.shift().n : 0);
  plan.inset = left.map(o => o.n);
  return plan;
}

// ---------- The prompt. Short on purpose: image models drop rules from a long one ----------
// v228: the finish of a top channel's thumbnail (his reference: deep blacks, one lit hero, crisp texture, glow from the edges), for every topic
const THUMB_FINISH_ACCENT = {
  documentary: 'rich warm golden/amber ambient glow behind the hero; museum-grade spotlight on the hero with razor-sharp stone, metal, skin and fabric micro-texture',
  debate: 'electric warm-amber rim light on one side and vibrant cool-cyan/crimson rim light on the other, strong glowing edge separation against a deep clean backdrop',
  podcast: 'luminous studio key light on faces with a vivid cyan or purple-magenta rim glow, warm bokeh depth in the dark studio behind',
  explainer: 'brightly lit hero or 3D object on a clean dark/gradient stage with a vivid neon or golden under-glow and crisp studio highlights',
  news: 'crisp high-clarity key light, punchy local contrast, vivid highlight on the proof against a deep clean dark backdrop',
  mystery_rev: 'one intense spotlight beam on the razor-sharp clue with subtle glowing embers or atmospheric mist against pure deep black',
  funny: 'bright luminous key light, vivid punchy saturated colours, crisp cutout edges and high contrast; zero grey haze',
  shocking: 'dramatic spotlight on the razor-sharp hero with a fiery crimson-orange or electric glow behind it against pure jet-black',
  mystery: 'one intense spotlight beam on the razor-sharp clue with subtle glowing mist against pure deep black',
  tribute: 'rich warm golden-crimson studio lighting, luminous skin/surface clarity, soft warm bokeh lights and a regal golden rim glow'
};
function thumbFinishBlock(fmtId, funny = false, topicType = '') {
  const acc = THUMB_FINISH_ACCENT[topicType] || THUMB_FINISH_ACCENT[fmtId] || THUMB_FINISH_ACCENT.documentary;
  return `- Commercial YouTube Studio Colour Grading (Adobe Camera Raw / Lightroom Pop): rich, deep, clean blacks (#05070B) or deep saturated jewel-tone backdrops paired with VIVID, LUMINOUS, punchy focal colours that jump off the screen. ZERO muddy greys, ZERO dull/flat/washed-out midtones, ZERO dusty sepia haze.
- Hero Clarity & Brightness ("Pop"): the hero (face or main object) MUST be brightly, cleanly exposed with razor-sharp micro-contrast, crisp edges, luminous true-to-life skin tones (with sharp catchlights in eyes) or tactile 3D/macro surface detail so it literally pops forward in 3D from the background.
- Rim-Light & Edge Separation: a distinct, glowing rim light / coloured edge backlight carves the hero cleanly out of the background; smooth f/1.8 optical bokeh or clean dark gradient behind so nothing competes. For this topic: ${acc}.
- Every layer and every attached photo shares this same punchy, high-clarity commercial grade (except an attached logo, whose original colours stay exact).`;
}
// v227: the image AI also reads the brief and gives its own ideas, so one send brings 2-3 different concepts
function thumbAfterImageAsk(fmtObj, tl) {
  return `Below the image, in short simple Hindi (English only inside the prompts):
IDEAS: 2-3 short suggestions that would make THIS thumbnail more engaging on a phone (what to make bigger, change or remove).
MORE CONCEPTS: 2 different thumbnail concepts of your own for this same video, in the same ${fmtObj?.name || 'style'} mood but each with a clearly different layout from the one above and from each other. For each: one Hindi line on what it shows, then a complete ready-to-paste English image prompt in a code block that keeps the same attached photos, faces, headline, text rules and size, and says for each element its place, size and how it is shown, and for the creator the side, the way he is turned, where he looks and his expression. Do not make images for these; the creator will ask for the one he likes.`;
}
function buildProThumbPrompt(vr, concept, fmtObjIn, cls, title, facts, tl) {
  tl._lastPromptCtx = { title, facts, cls };
  const p = thumbPickedParts(vr, title, facts, tl);
  const { intent, lay, imgs, host, aiOpp, make, skip, fmtObj } = p;
  const c = p.concept || concept || {};
  const sense = thumbSense(tl, title);
  const funny = intent.id === 'funny' || fmtObj.id === 'funny';
  const art = thumbFinalReady(vr, title, tl) ? tl.finals[vr.id].art : null;
  let sz = YT_THUMB_SIZES_DB[tl.sizeRatio] || YT_THUMB_SIZES_DB['16:9'];
  if (tl.sizeRatio === 'custom') { const [cw, ch] = thumbFrame(tl); const gd = (a, b) => (b ? gd(b, a % b) : a), g = gd(cw, ch); sz = { ratio: `${cw / g}:${ch / g}`, res: `${cw}x${ch}`, safeZone: 'Keep text and faces inside 6% margins.' }; }
  const [w, h] = String(sz.res || '1920x1080').split('x');
  const overlay = thumbTextMode(tl) === 'overlay';
  const bk = getBrandKit();
  const typo = bk.enabled ? brandTypographyLine() : `${getThumbFontName(tl, cls).replace(' Bold', '')} Bold`;
  const line = (t) => String(t || '').replace(/\s*\|\s*/g, ' ').trim();
  const spellSrc = [title, facts, tl.docText, tl.topicCard?.subject].filter(Boolean).join('\n'), spell = (t) => vr.typed ? t : thumbHeadlineSpellFix(t, spellSrc); // what he typed himself is never touched
  const h1 = spell(line(vr.hook1)), h2 = (tl.lineMode || '2line') === '1line' ? '' : spell(line(vr.hook2));
  const hasOpp = Boolean(tl.opponentPhoto);

  // a target (the creator / channel he answers) is always one of the two key points, whatever the style
  const nOf = (f) => imgs.map((x, i) => f(x) ? `IMAGE ${i + 1}` : '').filter(Boolean).join(' + ');
  const hostN = nOf(x => x.kind === 'host' || x.kind === 'chart' || x.role === 'me');
  const tgtN = nOf(x => x.role === 'target');
  const tgtTxt = tgtN ? `${(p.targets || []).map(x => thumbTargetName(tl, x.url)).filter(Boolean).join(' / ') || 'the one this video talks about'} (${tgtN}), large, sharp and fully visible` : '';
  const main = (tgtN && p.twoKey) ? `the creator (${hostN}), face sharp and large, turned toward the target` : tgtN ? tgtTxt : (art?.main || c.main || c.whatIsShown || lay?.layout || vr.angle || 'the key subject of the topic');
  const personLike = /\b(opponent|rival|debater|caller|guest|second person|another (man|person|speaker)|man|woman|speaker|critic|challenger)\b/i;
  const second = (tgtN && p.twoKey) ? tgtTxt : tgtN ? (art?.second || c.second || '') : (p.noSecondPerson && personLike.test(String(art?.second || c.second || '')) ? '' : (art?.second || c.second)) || (hasOpp || aiOpp ? 'the second person, reacting' : host ? 'the creator, reacting to the main point' : '');
  const back = art?.background || c.background || 'one simple real setting of the topic, softly out of focus';
  const palette = c.palette || lay?.palette || (THUMB_PALETTES[intent.id] || THUMB_PALETTES.documentary)[0];
  const light = art?.light || lay?.light || 'one clear key light on the main point';
  const placement = (tgtN && p.twoKey ? 'The creator and the target face each other from opposite sides; the topic or proof sits between or behind them. ' : '') + (art?.placement || [c.layout, c.composition].filter(Boolean).map(x => String(x).trim().replace(/[.;,]$/, '')).join('. ') || lay?.layout || getThumbPosePatternSpec(vr.shortCode || 'A', fmtObj.id, cls, intent.id));

  // v225: topic photos get their own layer: a place goes behind, a proof (inscription, book, statue, deity, person) in front
  const secondIsPerson = Boolean(p.twoFaces || tgtN || hasOpp || aiOpp || host);
  const lp = p.twoFaces || tgtN ? { main: 0, second: 0, back: 0, inset: [] } : thumbPhotoLayerPlan(tl, imgs, secondIsPerson);
  // v265: the layouts of this kind of topic, with a place of its own for the presenter
  const story = thumbStory(tl), direct = storyActive(p, tl);
  const sSlots = direct ? storySlots(tl, imgs, story, thumbPhotoLayerPlan(tl, imgs, false), [...`${art?.main || ''} ${art?.second || ''}`.matchAll(/IMAGE\s*#?(\d+)/gi)].map(m => Number(m[1]))) : null;
  // v256: every picture gets its own box; the same plan is drawn as the blueprint picture
  const emo = thumbEmotion(tl);
  const twoBig = p.twoKey || p.twoFaces;
  const isFace = (n, t) => { const x = imgs[n - 1]; return x ? x.kind !== 'photo' || x.role === 'me' || (x.role === 'target' && tl.oppInfo?.[x.url]?.kind === 'face') : personLike.test(t) || /\b(creator|presenter|face|portrait)\b/i.test(t); };
  const [fw, fh] = thumbFrame(tl), frame = thumbFrameKind(fw, fh);
  const slots = bpSlotMap({ imgs, main, second, back, twoSided: twoBig, lp, nameOf: (x) => thumbPhotoName(tl, x.url) });
  // the creator stands in a box whose words speak of something else: say so, instead of calling him that thing
  const isMe = (n) => { const x = imgs[n - 1]; return x && (x.kind === 'host' || x.kind === 'chart' || x.role === 'me'); };
  const withMe = (n, t, doing) => isMe(n) && !/\b(creator|presenter|host)\b/i.test(t) ? `the creator, ${doing}${t ? `; with ${t}` : ''}` : t;
  const mainT = withMe(slots.hero, main, 'face large and sharp'), secondT = withMe(slots.second, second, 'reacting to the main point');
  const plan = thumbBlueprintPlan(tl, vr, {
    slots, second: secondT, heroPerson: isFace(slots.hero, mainT), secondPerson: isFace(slots.second, secondT), twoSided: twoBig, h1, h2, overlay, ai: art ? { ...(art.boxes || {}), scene: art.scene || '' } : null,
    story: direct ? { story, two: story.two && Boolean(sSlots.hero && sSlots.second), fams: story.two && !(sSlots.hero && sSlots.second) ? (sSlots.hero ? ['giant', 'reveal', 'zoom'] : ['reveal', 'giant']) : storyFamsFor(tl, story), slots: sSlots, hasHost: Boolean(sSlots.host), nInset: sSlots.inset.length, cells: Math.max(2, Math.min(3, story.points.length || 3)), hasPhoto: Boolean(sSlots.hero), claim: Boolean(sense?.claim) } : null,
    pref: {
      scene: art?.scene || (STORY_FAMS[c.scene] ? c.scene : ''),
      side: frame === 'wide' ? String(art?.textZone || c.textZone || lay?.text || '').toLowerCase() : '',
      families: twoBig ? ['compare', 'split'] : lay?.mock === 'explainer_diagram' ? ['card'] : lay?.mock === 'split_diagonal' || lay?.mock === 'podcast_desk' ? ['compare', 'split'] : host && nOf(x => x.kind === 'host' || x.role === 'me') && /\b(creator|presenter)\b/i.test(main) ? ['split'] : ['card', 'center']
    },
    labels: {}
  });
  const l = plan.layout, own = l.mode === 's', at = plan.slots, nPic = (n) => n && imgs[n - 1]?.kind === 'photo';
  // the topic's own words for the main thing, never a sentence about the presenter
  const notMe = [art?.main, c.main, art?.second, c.second].map(t => String(t || '').trim()).find(t => t && !STORY_STOP.test(t) && !/\b(side by side|two statues)\b/i.test(t)) || '';
  const heroPic = own && at.hero ? imgs[at.hero - 1] : null, heroName = heroPic?.url ? photoMetaFor(tl, heroPic.url).subject : '';
  const subject = heroName || story.sides[0]?.name || notMe.replace(/\(?\bIMAGE\s*#?\d+\)?,?\s*/gi, '').trim() || tl.topicCard?.subjectEn || 'the main subject of the topic';
  const el = own ? storyTexts({ l, story, slots: at, subject, claim: story.kind === 'debunk' ? (sense?.claim || '') : '', detail: art?.detail || '', makes: make.filter(m => m.ai === true).map(m => m.name) }) : null;
  const plates = thumbPlatesFor(tl, vr, l, at, imgs), plateN = plates.map(p => p.n), plateOf = (k) => plates.find(p => p.k === k);
  if (tl.plates?.topic !== thumbTopicKey(tl)) tl.plates = { topic: thumbTopicKey(tl) };
  tl.plates[vr.id] = plates.map(({ box, url }) => ({ box, url }));
  plan.plates = plates.map(p => p.k); plan.plateCan = thumbPlateCan(l, at, imgs);
  const pose = thumbHostPose(l, at, tl, story), hp = pose ? getThumbHostPick(tl, intent.id, vr) : null;
  const hostImg = own ? at.host : at.hostAt === 'hero' ? at.hero : at.hostAt === 'second' ? at.second : 0;
  const hostSay = pose ? thumbHostLines(pose, imgs[hostImg - 1]?.kind === 'host' ? hp.fact : null, hostImg, { chart: imgs[hostImg - 1]?.kind === 'chart' }) : [];
  const poseNote = pose ? [`turned ${pose.toward === 'both' || pose.toward === 'front' ? 'to the camera' : pose.toward.toUpperCase()}, eyes ${pose.gaze === 'viewer' ? 'to the viewer' : 'on the subject'}`, pose.faceSay, pose.gestureSay] : [];
  plan.els = own ? { hero: { what: el.hero, how: el.how.hero }, second: el.second ? { what: el.second, how: el.how.second } : null, from: el.from || '' }
    : { hero: { what: slots.hostAt === 'hero' ? 'the presenter' : bpShort(mainT, 24) }, second: secondT ? { what: slots.hostAt === 'second' ? 'the presenter' : bpShort(secondT, 24) } : null };
  plan.labels = own ? {
    pose, hostNote: poseNote, heroPerson: false, secondPerson: false,
    heroTag: `[MAIN${story.two ? ': ' + story.sides[0].name.toUpperCase() : ''}]`, secondTag: `[SECOND${story.two ? ': ' + story.sides[1].name.toUpperCase() : ''}]`,
    hero: l.cells ? [`upper row: ${l.cells} close-ups`] : [bpShort(el.hero, 14), l.seam ? 'cut down the nose' : bpShort(el.how.hero, 16)], second: l.cells ? ['lower row: the same close-ups'] : [bpShort(el.second, 14), l.seam ? 'cut down the nose' : bpShort(el.how.second || '', 16)],
    cells: l.cells ? story.points : null, kinds: story.two ? story.sides.map(x => x.kind || 'person') : [story.sides[0]?.kind || (tl.photoSubjects || []).find(x => x.main)?.kind || '', story.sides[0]?.kind || '']
  } : {
    pose, heroPerson: isFace(slots.hero, mainT), secondPerson: isFace(slots.second, secondT),
    hero: slots.hostAt === 'hero' ? poseNote : [bpShort(mainT, 14), !isFace(slots.hero, mainT) && slots.hero ? 'whole and sharp, unchanged' : ''],
    second: slots.hostAt === 'second' ? poseNote : [bpShort(secondT, 12)]
  };
  Object.assign(plan.labels, {
    back: bpShort(at.back ? 'real place, soft and darker' : back, 9),
    headline: `${getThumbFontName(tl).replace(' Bold', '')} Bold, ${bk.enabled ? bk.line1Color : '#FFD700'}${h2 ? ` + ${bk.enabled ? bk.line2Color : '#FFFFFF'}` : ''}`
  });
  const cropped = own && ['merge', 'match', 'zoom'].includes(l.family);
  const useImg = (n) => !n ? '' : plateN.includes(n) ? ` (a PHOTO PLATE: flat magenta, see section 5; do not paint IMAGE ${n})` : cropped && nPic(n) && n !== at.back ? ` (a real crop of the photo IMAGE ${n}, nothing redrawn)` : imgs[n - 1]?.kind === 'photo' && imgs[n - 1].role === 'topic' ? ` (use IMAGE ${n}, the real photo: the same object, not a similar one)` : ` (use IMAGE ${n})`;
  const imgLines = imgs.map((x, i) => {
    const n = `IMAGE ${i + 1}`;
    if (x.kind === 'blueprint') return `- ${n} = the layout blueprint (black boxes, blue notes). A plan only: follow it, never show it.`;
    if (x.kind === 'host') return `- ${n} = the creator, the presenter of the video. The only source for his face. His pose, eyes, hand and expression are set in section 4 (L4): follow them, not the expression in this photo. Cut out cleanly, light and colour-match.`;
    if (x.kind === 'chart') return `- ${n} = many photos of the creator. Use his exact face; his pose, eyes, hand and expression are set in section 4 (L4). Never show the grid.`;
    if (x.kind === 'opponent') return `- ${n} = the second person. Same facial identity as in the photo, expression fitting the clash.`;
    if (x.kind === 'font') return `- ${n} = lettering sample. Copy only the letter style; never show this card.`;
    if (x.role === 'me') return `- ${n} = the creator (his own photo), the presenter of the video. The only source for his face. His pose, eyes, hand and expression are set in section 4 (L4). Cut out cleanly, light and colour-match.`;
    if (x.role === 'target') { const o = tl.oppInfo?.[x.url] || {}; return `- ${n} = ${thumbTargetLabel(tl, x.url)}. A KEY POINT: large (at least 25% of the frame), sharp, fully visible, never faded, darkened, blurred, cropped or hidden. Keep it exactly as given: ${o.kind === 'logo' ? 'same logo shape, colours and letters; never redraw or restyle it' : 'same face and expression'}.`; }
    if (tl.photoKinds?.[x.url] === 'logo') return `- ${n} = ${thumbPhotoName(tl, x.url)}, a logo the creator chose on purpose. Keep it exactly as given: same shape, colours and letters, no colour grading, clear and readable, at least 12% of the frame, as a clean card or badge; never in the bottom-right time-stamp corner.`;
    if (plateN.includes(i + 1)) return `- ${n} = ${thumbPhotoName(tl, x.url)}. ${PLATE_SAY(thumbPhotoName(tl, x.url))}. ${n} is attached only so that you know its light and colours: do not paint, copy or redraw it.`;
    return `- ${n} = ${thumbPhotoName(tl, x.url)}${own && at.hero === i + 1 ? ' (HERO ZONE)' : own && at.second === i + 1 ? ' (SECOND POINT)' : ''}. Show the real thing unchanged${own && ['merge', 'match', 'zoom'].includes(l.family) ? ' (cropped only as section 4 says)' : ''}: same shape, script and damage. Merge it naturally into the scene and match its colour grade (same warmth, contrast and black level).`;
  });
  // the creator's rule: every photo he gives is used, all of them
  const photoNums = imgs.map((x, i) => x.kind === 'photo' ? i + 1 : 0).filter(Boolean);
  const nPhotos = photoNums.length;
  const where = at.inset.length ? ` IMAGE ${at.inset.join(', IMAGE ')} ${at.inset.length > 1 ? 'go' : 'goes'} into the SMALL CARD box${at.inset.length > 1 ? 'es' : ''} of section 1: the whole photo, uncropped, thin light border, soft shadow.` : '';
  const photoRule = nPhotos ? `Use ALL ${nPhotos} attached photo${nPhotos > 1 ? 's' : ''} (IMAGE ${photoNums.join(', IMAGE ')}). Every one must be clearly visible and recognisable in the final thumbnail. None may be dropped, merged away, hidden, blurred away or replaced by something invented${at.back ? ` (IMAGE ${at.back} is the background: darker and a little softer, but still clearly the same place)` : ''}.${where} Count them before you finish: ${nPhotos} photo${nPhotos > 1 ? 's' : ''} in, ${nPhotos} visible.${plateN.length ? ` EXCEPTION: IMAGE ${plateN.join(' and IMAGE ')} ${plateN.length > 1 ? 'are' : 'is'} shown by the magenta PHOTO PLATE${plateN.length > 1 ? 'S' : ''} alone. The presenter, the headline and the arrow may stand in front of a plate; no magenta or pink anywhere else in the picture.` : ''}\n` : 'Use every attached scene image. No topic photo is attached, so no statue, relief, coin, manuscript, inscription or portrait of a historical person appears in the picture.\n';
  // only what this concept's three layers show is created; the other missing photos belong to other concepts
  const layerText = own ? `${el.hero} ${el.second} ${back}` : `${main} ${second} ${back}`;
  const makeHere = thumbMakeForLayers(make, layerText);
  // v231: one rule with the Lab's "AI" switch per missing photo: off (default) = only a real source; on = an honest artistic reconstruction
  const makeLines = makeHere.map(m => m.ai === true
    ? `- ${m.name}: no real photo exists. Show it as an honest artistic reconstruction (like a museum painting or statue), clearly not a photograph, no readable writing, nothing that claims to be a real record.`
    : `- ${m.name}: no photo is attached yet. So it does not appear in the picture: no invented statue, relief, painting or ${m.kind || 'object'} in its place.`);
  if (aiOpp) makeLines.push(`- Debate Opponent (ONLY allowed AI-generated person): create a fictional debater/opponent (not any real individual), face large, clear, expressive and photorealistic: ${thumbOpponentLook(tl, title)}.`);

  // v228: one fixed designer-grade structure, the same for ChatGPT, Gemini or any image AI
  const db = tl.deepBrief && String(tl.deepBrief.title || '').trim() === String(title || '').trim() ? tl.deepBrief : null;
  const fontIdx = imgs.findIndex(x => x.kind === 'font');
  const headBlock = overlay
    ? `HEADLINE\nWrite no text at all: no letters, script or numbers anywhere, also not on stones, coins or pages. Keep the TEXT ZONE (${bpZone(plan.layout.text)}, in percent of the canvas) calm and dark; the real font is added later.`
    : thumbHeadlineSpec({ h1, h2, bk, typo, fontIdx, plan, h });
  const typeLine = db?.topicType ? `Topic type: ${db.topicType}${db.typeWhy ? ` (${db.typeWhy})` : ''}.\n` : '';
  const heroLine = db?.hero || db?.keyEvidence ? `Hero (the one thing the eye must hit first): ${db.hero || db.keyEvidence}.\n` : '';
  const qLine = db?.viewerQuestion ? `Question it must raise in the viewer's mind: ${db.viewerQuestion}\n` : '';
  // v267: what makes this design another one than the other two: the thought of its own headline, staged with its own things
  const pick = thumbTitlesFor(tl, vr), bare = (t) => String(t || '').replace(/\(?\bIMAGE\s*#?\d+\)?,?\s*/gi, '').trim(), idea = [bare(art?.main || c.main), bare(art?.second || c.second)].filter(t => t && !(own && STORY_STOP.test(t))).join('; ');
  const ideaLine = pick?.shows || idea ? `IDEA OF THIS DESIGN: the picture makes visible what the headline speaks of${pick?.shows ? `: ${pick.shows}` : ''}.${idea ? ` Staged with: ${idea}.` : ''} Use only the attached photos and the boxes of section 1 for it; what is not attached is left out.\n` : '';
  const depth = art?.depth ? `Depth plan: ${art.depth}\n` : '';

  return `Create ONE finished, ULTRA-HIGH-CTR clickable YouTube thumbnail now. ${sz.ratio}, ${w}x${h} px. No questions or options before the image; after it, write only the short notes asked at the end.
Work like a senior YouTube thumbnail designer & Photoshop compositor: deeply understand the topic below, choose the most clickable visual hierarchy for THIS exact subject, and build a clean composite of real photographic layers + crisp headline. The result must look like a professionally retouched viral YouTube thumbnail, not an AI illustration.

1. LAYOUT BLUEPRINT
${thumbBlueprintText(plan, imgs)}
- Safe margin: 4% on every side. Eye path in one second: hero, then headline, then the second point.

2. ${headBlock}

3. DESIGN BRIEF
Title: "${String(title || '').slice(0, 120)}"
${thumbPromptTopicLines(tl)}${thumbStoryLines(story)}
${ideaLine}${typeLine}${heroLine}${qLine}${sense?.claim ? `Claim discussed in the video: ${sense.claim}\n` : ''}${db?.mustNotMisrepresent ? `Do not show wrongly: ${db.mustNotMisrepresent}\n` : ''}${thumbFeedbackPromptLine()}Feeling in one second: ${emo ? `${emo.label} (the creator's choice; ${emo.scene})` : sense?.mood || intent.label}. ${intent.rule}
${thumbStyleLines(tl, p)}

4. LAYERS, from back to front (like Photoshop layers; nothing else in the picture${nPhotos > 2 ? ' except the photo panels listed under ATTACHED IMAGES' : ''})
L1 BACKGROUND, full canvas: ${at.back ? 'the real place in the attached photo' : back}${useImg(at.back)}. Smooth f/1.8 depth-of-field bokeh or clean deep studio gradient with rich colour depth (deep obsidian, midnight navy, or rich jewel-tone — NEVER muddy grey or washed out), kept darker and cleaner than the hero so the hero and headline pop dramatically. No competing clutter.
${own ? `${el.second ? `L2 SECOND POINT, fills its box in section 1, ${['zoom', 'crack'].includes(l.family) ? 'clearly smaller than the hero' : 'exactly as large, sharp and bright as the hero'}: ${el.second}${useImg(at.second)}. ${el.how.second}.
` : ''}L3 HERO, fills the HERO ZONE, razor-sharp and vivid: ${el.hero}${useImg(at.hero)}. ${el.how.hero}.
SCENE (how these belong together): ${el.scene}` : `L2 SECOND POINT, fills its box in section 1, ${twoBig ? 'as large and sharp as the hero' : 'sharp and well-lit'}: ${secondT || (slots.second ? 'the second real proof' : 'none; leave the space calm')}${useImg(slots.second)}.${!twoBig && !plan.labels.secondPerson && (slots.second || /photo|inscription|coin|seal|manuscript|page|map/i.test(String(second || ''))) ? ' Shown as a clean framed card: crisp light border, soft drop shadow, at most a 3 degree tilt.' : ''}
L3 HERO, fills the HERO ZONE, the sharpest, brightest and most vivid element: ${mainT}${useImg(slots.hero)}. Cut out cleanly with razor-sharp edges, bright clean studio key light, high micro-contrast, a vivid glowing rim light on the edge to separate it in 3D from the background, and a soft contact shadow.
Scene idea (places and sizes come from section 1): ${placement}`}
${hostSay.length ? `L4 PRESENTER${own ? '' : ` (he is the ${slots.hostAt === 'hero' ? 'HERO' : 'SECOND POINT'} of section 1; this overrides every other word about his pose)`}, in front of the background, cut out cleanly, tack-sharp eyes with catchlights, natural skin:
${hostSay.map(t => `- ${t}`).join('\n')}
` : ''}L5 HEADLINE on top, as section 2 says.
${depth}
5. ${imgLines.length ? `ATTACHED IMAGES, in order\n${imgLines.join('\n')}\n${photoRule}` : 'ATTACHED IMAGES\nNo image is attached.\n'}${makeLines.length ? `\nREAL-SOURCE GROUNDING & OPPONENT\n${makeLines.join('\n')}\n` : ''}${skip.length ? `\nLeave out: ${skip.join(', ')}.\n` : ''}${!host ? '\nDo not invent a presenter.\n' : ''}
STRICT IMAGE SOURCE RULE: Use ALL attached images cleanly merged and presented for maximum CTR. Every statue, relief, coin, manuscript, inscription, monument or historical person in the picture comes from an attached photo and looks exactly like it: same face, same damage, same material. Whatever has no attached photo is left out; an invented or "typical" one is a mistake that makes the thumbnail unusable for a history channel. The ONLY person you may generate on your own is a fictional debater/opponent in a Debate/Face-off topic.
6. FINISH AND COLOUR GRADING (the same high level for every topic)
${funny ? 'Comedy with a premium film look: real textures, big clear expressions, playful. Objects of the claim may have expressive faces. The joke is the absurd claim itself, never a person, faith, deity or community; nothing sexual.' : 'Photorealistic, like one real photograph: one light direction on every layer, matched colour and grain, clean edges.'}
Light for this picture: ${light}. Colours for this picture: ${palette}.
${thumbColorLine(tl, palette, bk)}
${thumbFinishBlock(fmtObj.id, funny, funny ? 'funny' : (db?.topicType || ''))}
Make the finish look fresh for this topic, not like a stock template.

7. WHAT TOP THUMBNAILS DO NOW (follow all)
- One clear focal point that reads in one second at 160 px wide on a phone.
- ${own && story.two ? `Only these things: ${story.sides[0].name} and ${story.sides[1].name} (equal), ${at.host ? 'the presenter, ' : ''}the headline.` : 'At most three main things besides the headline: the hero, one proof, the presenter.'} Extra attached photos go small, only where section 1 has a SMALL CARD.
- Faces are large, with sharp eyes and a genuine, sure expression.
- Strong depth: sharp subject, soft background, clean separation.
- Show the ${story.two ? 'likeness or difference itself' : 'proof'}, not the answer, so the viewer has to click.
- ${own && l.arrow ? 'One arrow in all, the one of section 1.' : own && l.link ? 'No arrow; only the thin line of section 1.' : 'At most one small arrow or circle in all, only on the key detail.'}
- Keep faces and the headline away from the edges, which phones may crop.

8. AVOID THE "AI LOOK"
No plastic or waxy skin, airbrushed faces, muddy/washed-out/flat grey tones, dull low-contrast lighting, fake bokeh blobs, random lens flares, extra or bent fingers, duplicated or melted objects, painted or illustrated textures, too-perfect symmetry. No stretched, squeezed or warped letters. Never redraw or "improve" an attached real photo.

9. RULES
No watermark, border, emoji, extra people, extra props or small text. Add no logo of your own; an attached logo stays exactly as given.
PROPS: nothing beyond the layers above; no extra pots, herbs, candles, books, scrolls or decor.
TEXT: ${overlay ? 'none at all' : 'the headline is the only text you write'}. No other letters, words, numbers or script anywhere: not on stones, inscriptions, coins, books, papers, signs, screens or clothes. An inscription or manuscript is shown only from an attached photo, unchanged; if none is attached, keep it small, rolled, closed, seen edge-on or out of focus so no writing can be seen; never fill a page or stone with pretend letters. Text already inside an attached image (a logo, a page) stays exactly as it is.
FACES AND LOGOS: every attached face stays the same person and every attached logo stays the same; never redraw, swap, fade, shrink or hide them. ${funny ? '' : intent.id === 'tribute' ? 'Dignified tone, no arrows or crosses. ' : ''}${THUMB_SENSITIVITY_RULES}

10. CHECK BEFORE YOU FINISH: answer each question for yourself; if one answer is no, correct the picture first
${[
    story.two && direct ? `Are ${story.sides[0].name} AND ${story.sides[1].name} both there, ${own ? 'equally large, ' : ''}recognisable at once and not mixed up?` : `Does the picture show ${subject} at once, even at 160 px?`,
    own ? `Does it say in one second: ${story.idea}?` : '',
    'Does every element sit in its box of section 1, with that size, and is nothing left out or added?',
    pose ? `Is the presenter on the ${pose.place}, body and head turned ${pose.dir}, ${pose.eyes}?` : '',
    pose ? 'Does he look sure and in control, like a host presenting his subject, and not scared, helpless or odd? Is it clearly the same man as in his photo?' : '',
    nPhotos ? `Are all ${nPhotos} attached photo${nPhotos > 1 ? 's' : ''} visible${plateN.length ? ' or kept free as a flat magenta plate' : ''} and true to the original?` : '',
    'Is there any statue, relief, coin, page or old object in the picture that is not in an attached photo? Then remove it.',
    overlay ? 'Is there no letter anywhere?' : 'Headline: exact words, every matra, inside the TEXT ZONE, letter height in the range, natural proportions, readable at phone size?',
    'Is the time-stamp corner free of faces, letters and cards?',
    imgs.some(x => x.kind === 'blueprint') ? 'Is no black guide line, blue note or bracket label left in the picture?' : '',
    'No pretend writing on any page or stone, no extra people or props, hands natural, nothing that looks AI-made?'
  ].filter(Boolean).map((t, i) => `${i + 1}. ${t}`).join('\n')}

=== AFTER THE IMAGE ===
${thumbAfterImageAsk(fmtObj, tl)}`;
}

// ---------- Face bank helpers (which photo goes into which design: js/04e-thumb-direct.js) ----------
function thumbShrinkDataUrl(d, max = 288) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(d), 4000); // a picture that never loads is sent as it is
    try {
      if (typeof Image === 'undefined' || typeof document === 'undefined') return resolve(d);
      const img = new Image();
      img.onload = () => {
        try {
          const sc = Math.min(1, max / Math.max(img.width || 1, img.height || 1));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * sc)); c.height = Math.max(1, Math.round(img.height * sc));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.8));
        } catch (e) { resolve(d); }
      };
      img.onerror = () => resolve(d);
      img.src = d;
    } catch (e) { resolve(d); }
  });
}
const THUMB_FACE_WEAK = new Set(['hand', 'hands', 'head', 'face', 'eyes', 'looking', 'look', 'standing', 'one', 'side', 'frame', 'camera', 'creator', 'light', 'dark', 'real', 'clean', 'big']);
function thumbFaceWords(t) { return (String(t || '').toLowerCase().match(/[a-z\u0900-\u097f]{3,}/g) || []).filter(w => !THUMB_MAKE_STOP.has(w) && !THUMB_FACE_WEAK.has(w)); }
function thumbConceptText(c) {
  const lay = typeof findThumbConcept === 'function' ? findThumbConcept(c.layoutId) : null;
  return [c.title, c.main, c.second, c.back, c.hook, lay?.name, lay?.layout].filter(Boolean).join(' ');
}
// ---------- v225: his chosen photos and the pictures from his file survive a reload ----------
// On a phone the app is often closed while he is in ChatGPT; photos lived only in memory, so the next send found
// "photo not downloaded" or went without them. They are now kept on this device (IndexedDB), never uploaded.
const THUMB_PHOTO_DB = 'ssiro_thumb_photos';
let __thumbPhotoSig = '', __thumbPhotoTimer = 0, __thumbPhotoReady = false;
setTimeout(() => { __thumbPhotoReady = true; }, 15000); // nothing is written over the kept photos before they are read back
function thumbPhotoDb() {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(THUMB_PHOTO_DB, 1);
      req.onupgradeneeded = () => { try { req.result.createObjectStore('p'); } catch (e) {} };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  });
}
function thumbPhotoRecord(tl) {
  const sel = (tl.selectedWikiUrls || []).slice(0, THUMB_PHOTO_MAX);
  const own = (tl.wikiImages || []).filter(w => w.fromDoc || w.source === 'My photo').slice(0, 30);
  const cache = {};
  [...sel, ...own.map(w => w.url)].forEach(u => { const d = tl.wikiDataUrlCache?.[u] || (String(u).startsWith('data:image/') ? '' : ''); if (d) cache[u] = d; });
  const meta = {};
  sel.forEach(u => { const w = (tl.wikiImages || []).find(x => x.url === u); if (w) meta[u] = { title: w.title || '', subject: w.subject || '', source: w.source || '', kind: w.kind || '', layer: w.layer || '', rel: w.rel ?? null, fromDoc: Boolean(w.fromDoc), thumb: String(w.thumb || '').startsWith('data:') ? '' : (w.thumb || '') }; });
  return { docSig: tl.docSig || '', topic: typeof thumbTopicKey === 'function' ? thumbTopicKey(tl) : '', sel, own: own.map(w => ({ ...w, thumb: '' })), cache, meta, at: Date.now() };
}
function thumbPhotoPersistSoon() {
  try {
    if (!__thumbPhotoReady) return;
    const tl = state.thumbLab || {};
    const sig = `${typeof thumbTopicKey === 'function' ? thumbTopicKey(tl) : ''}|${(tl.selectedWikiUrls || []).join(',')}|${(tl.wikiImages || []).filter(w => w.fromDoc || w.source === 'My photo').map(w => w.url).join(',')}|${(tl.selectedWikiUrls || []).filter(u => tl.wikiDataUrlCache?.[u]).length}`;
    if (sig === __thumbPhotoSig) return;
    clearTimeout(__thumbPhotoTimer);
    __thumbPhotoTimer = setTimeout(async () => {
      const db = await thumbPhotoDb(); if (!db) return;
      try { const tx = db.transaction('p', 'readwrite'); tx.objectStore('p').put(thumbPhotoRecord(state.thumbLab), 'cur'); tx.oncomplete = () => { __thumbPhotoSig = sig; try { db.close(); } catch (e) {} }; tx.onerror = () => { try { db.close(); } catch (e) {} }; } catch (e) { try { db.close(); } catch (e2) {} }
    }, 1200);
  } catch (e) {}
}
// v232: the ideas, designs, returned thumbnails and the brief survive a reload too (phone PWA is often closed while he is in ChatGPT).
// Kept on this device only, next to the photos, for the same topic; a new topic still starts clean.
const THUMB_KEEP_FIELDS = ['titleAI', 'plates', 'plateBy', 'slotTiny', 'story', 'faceFor', 'pinBy', 'repickBy', 'aiSummary', 'sense', 'finals', 'detected', 'researchInsights', 'hooksPreview', 'customLockedHook', 'hookLocked', 'lockedHookIdx', 'concepts', 'selectedConceptIdx', 'regenCount', 'variants', 'activeVar', 'slots', 'slotsRaw', 'slotsComposed', 'textSide', 'slotHistory', 'refine', 'sideTried', 'lastSide', 'slotCodes', 'winnerSlot', 'arenaReview', 'autoSetupDone', 'autoSetupKey', 'intentAuto', 'personSceneContext', 'facePick', 'bpPick', 'bpLocks', 'colorPair', 'topicCard', 'resultsFor', 'resultsAt', 'docText', 'docGarbled', 'handoffVideoId', 'handoffBanner'];
const THUMB_BIG_FIELDS = ['slots', 'slotsRaw', 'slotsComposed', 'slotHistory', 'slotFuture'];
THUMB_KEEP_FIELDS.push('slotFuture', 'slotFrom', 'aiRuns', 'photoSubjects', 'missOk'); // v261: versions and the three-design run (this device only, never synced)
// size of the pictures without writing them all out as text each time
const thumbBigSize = (x) => typeof x === 'string' ? x.length : x && typeof x === 'object' ? Object.values(x).reduce((n, y) => n + thumbBigSize(y), 0) : 0;
let __thumbWorkSig = '', __thumbWorkTimer = 0;
function thumbWorkSig(tl) {
  try {
    const small = THUMB_KEEP_FIELDS.filter(f => !THUMB_BIG_FIELDS.includes(f)).map(f => tl[f]);
    const big = THUMB_BIG_FIELDS.map(f => thumbBigSize(tl[f]));
    return `${thumbTopicKey(tl)}|${JSON.stringify(small).length}|${JSON.stringify(small).slice(-200)}|${big.join(',')}`;
  } catch (e) { return String(Date.now()); }
}
function thumbWorkPersistSoon() {
  try {
    if (!__thumbPhotoReady) return;
    const tl = state.thumbLab || {};
    const sig = thumbWorkSig(tl);
    if (sig === __thumbWorkSig) return;
    clearTimeout(__thumbWorkTimer);
    __thumbWorkTimer = setTimeout(async () => {
      const t = state.thumbLab || {};
      const rec = { topic: thumbTopicKey(t), at: Date.now(), f: {} };
      THUMB_KEEP_FIELDS.forEach(f => { if (t[f] !== undefined) rec.f[f] = t[f]; });
      // very many versions: the oldest ones stay out of the saved copy, never all of them
      try {
        rec.f.slotHistory = Object.fromEntries(Object.entries(rec.f.slotHistory || {}).map(([k, v]) => [k, (v || []).slice()]));
        for (let i = 0; i < 60 && thumbBigSize(rec.f) > 60e6; i++) { const k = Object.keys(rec.f.slotHistory).sort((p, q) => rec.f.slotHistory[q].length - rec.f.slotHistory[p].length)[0]; if (!rec.f.slotHistory[k]?.length) break; rec.f.slotHistory[k].shift(); }
      } catch (e) { return; }
      const db = await thumbPhotoDb(); if (!db) return;
      try { const tx = db.transaction('p', 'readwrite'); tx.objectStore('p').put(rec, 'work'); tx.oncomplete = () => { __thumbWorkSig = sig; try { db.close(); } catch (e) {} }; tx.onerror = () => { try { db.close(); } catch (e) {} }; } catch (e) { try { db.close(); } catch (e2) {} }
    }, 1500);
  } catch (e) {}
}
async function thumbWorkRestore(db) {
  try {
    const tl = state.thumbLab;
    const rec = await new Promise((res) => { try { const r = db.transaction('p', 'readonly').objectStore('p').get('work'); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); } catch (e) { res(null); } });
    if (!rec || !rec.f || rec.topic !== thumbTopicKey(tl) || tl.doneAt) return false;
    if (tl.concepts?.length || tl.variants?.length || (tl.slots || []).some(Boolean)) return false; // something newer is already here
    Object.assign(tl, rec.f);
    if (!tl.resultsFor) tl.resultsFor = rec.topic;
    __thumbWorkSig = thumbWorkSig(tl);
    return true;
  } catch (e) { return false; }
}
async function thumbPhotoRestore() {
  try { return await thumbPhotoRestoreCore(); } finally { __thumbPhotoReady = true; }
}
async function thumbPhotoRestoreCore() {
  try {
    const tl = state.thumbLab;
    const db = await thumbPhotoDb(); if (!db) return false;
    const work = await thumbWorkRestore(db);
    const rec = await new Promise((res) => { try { const r = db.transaction('p', 'readonly').objectStore('p').get('cur'); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); } catch (e) { res(null); } });
    try { db.close(); } catch (e) {}
    if (!rec || (rec.topic || '') !== (typeof thumbTopicKey === 'function' ? thumbTopicKey(tl) : '')) return work;
    let n = 0;
    tl.wikiDataUrlCache = tl.wikiDataUrlCache || {};
    Object.entries(rec.cache || {}).forEach(([u, d]) => { if (!tl.wikiDataUrlCache[u] && String(d).startsWith('data:image/')) { tl.wikiDataUrlCache[u] = d; n++; } });
    const have = new Set((tl.wikiImages || []).map(w => w.url));
    const back = (rec.own || []).filter(w => !have.has(w.url) && tl.wikiDataUrlCache[w.url]).map(w => ({ ...w, thumb: tl.wikiDataUrlCache[w.url] }));
    // a picked web photo keeps its name and place in the grid too
    const sel = (tl.selectedWikiUrls || []).filter(u => !have.has(u) && !back.some(w => w.url === u) && rec.meta?.[u]).map(u => ({ url: u, ...rec.meta[u], thumb: tl.wikiDataUrlCache[u] || rec.meta[u].thumb || u }));
    if (back.length || sel.length) tl.wikiImages = [...back, ...sel, ...(tl.wikiImages || [])];
    __thumbPhotoSig = '';
    return work || n > 0 || back.length > 0;
  } catch (e) { return false; }
}
