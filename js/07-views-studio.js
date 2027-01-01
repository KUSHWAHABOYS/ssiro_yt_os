// ============================================================================
// VIEW 5: AGENTIC 3-SLOT THUMBNAIL STUDIO (3-STEP FLOW, FONT LOCK, EDITABLE A/B/C, FREE PHOTOS)
// ============================================================================
function extractWikiSearchKeywords(text, category = 'all') {
  const raw = String(text || '');
  const low = raw.toLowerCase();
  // Priority ordered specific-to-generic entity/topic dictionary (India + World History + Science + Tech + Scenes)
  const rules = [
    [/गौतम बुद्ध|बुद्ध|buddha|bodhisattva|gautam buddha/i, 'Gautama Buddha ancient stone sculpture statue'],
    [/स्तूप|सांची|sanchi|stupa/i, 'Sanchi Stupa Buddhist monument India'],
    [/नालंदा|nalanda/i, 'Nalanda Mahavihara ancient ruins'],
    [/तक्षशिला|takshashila|taxila/i, 'Taxila ancient ruins Gandhara'],
    [/अजंता|एलोरा|ajanta|ellora/i, 'Ajanta Ellora caves rock cut sculpture'],
    [/अशोक|ashok/i, 'Ashoka Pillar Lion Capital Sarnath inscription'],
    [/चाणक्य|कौटिल्य|chanakya|kautilya/i, 'Chanakya statue ancient India Maurya'],
    [/चंद्रगुप्त|chandragupta/i, 'Chandragupta Maurya ancient India coin sculpture'],
    [/समुद्रगुप्त|samudragupta/i, 'Samudragupta Gupta empire gold coin sculpture'],
    [/हर्षवर्धन|हर्ष|harshavardhana/i, 'Harshavardhana Kannauj ancient India sculpture'],
    [/कनिष्क|kanishka/i, 'Kanishka Kushan statue Mathura museum'],
    [/विक्रमादित्य|vikramaditya/i, 'Vikramaditya ancient India Ujjain coin sculpture'],
    [/कृष्णदेवराय|krishnadevaraya/i, 'Krishnadevaraya Vijayanagara Hampi statue'],
    [/पृथ्वीराज|prithviraj/i, 'Prithviraj Chauhan portrait painting statue'],
    [/अकबर|akbar/i, 'Emperor Akbar Mughal miniature painting portrait'],
    [/बाबर|babur/i, 'Emperor Babur Mughal miniature portrait'],
    [/औरंगज़ेब|औरंगजेब|aurangzeb/i, 'Emperor Aurangzeb Mughal portrait painting'],
    [/शाहजहाँ|शाहजहां|shah jahan/i, 'Emperor Shah Jahan Mughal portrait painting'],
    [/पोरस|porus/i, 'King Porus Alexander battle Hydaspes painting'],
    [/सिकंदर|alexander/i, 'Alexander the Great bust statue mosaic'],
    [/टीपू|tipu sultan/i, 'Tipu Sultan Mysore historical portrait'],
    [/लक्ष्मीबाई|झांसी|lakshmibai|jhansi/i, 'Rani Lakshmibai of Jhansi historical portrait'],
    [/चोल|राजराज|राजेंद्र|chola|rajaraja/i, 'Chola bronze sculpture Brihadisvara temple'],
    [/बिंबिसार|अजातशत्रु|bimbisara|ajatashatru/i, 'Magadha Rajgir ancient India sculpture'],
    [/महाराणा प्रताप|maharana pratap/i, 'Maharana Pratap portrait painting Mewar'],
    [/शिवाजी|shivaji/i, 'Chhatrapati Shivaji Maharaj portrait statue'],
    [/शंकराचार्य|shankaracharya/i, 'Adi Shankaracharya statue sculpture'],
    [/विवेकानंद|vivekananda/i, 'Swami Vivekananda historical portrait'],
    [/गांधी|gandhi/i, 'Mahatma Gandhi historical portrait'],
    [/अंबेडकर|ambedkar/i, 'B R Ambedkar historical portrait'],
    [/भगत सिंह|bhagat singh/i, 'Bhagat Singh historical portrait'],
    [/सुभाष|नेताजी|subhas|bose/i, 'Subhas Chandra Bose historical portrait'],
    [/रामायण|राम|ramayana/i, 'Ramayana ancient manuscript painting'],
    [/महाभारत|गीता|mahabharata|gita|krishna/i, 'Mahabharata ancient manuscript painting'],
    [/ऋग्वेद|वेद|vedas|vedic/i, 'Rigveda ancient Sanskrit manuscript'],
    [/सिंधु|हड़प्पा|मोहनजोदड़ो|indus|harappa|mohenjo/i, 'Mohenjo-daro Indus Valley civilization ruins'],
    [/कोणार्क|konark/i, 'Konark Sun Temple stone sculpture'],
    [/हम्पी|hampi/i, 'Hampi stone chariot temple ruins'],
    [/खजुराहो|khajuraho/i, 'Khajuraho stone temple sculpture'],
    [/काशी|वाराणसी|varanasi|banaras/i, 'Varanasi Ganga ghats ancient temple'],
    [/ताजमहल|taj mahal/i, 'Taj Mahal Agra heritage monument'],
    [/शिलालेख|अभिलेख|inscription/i, 'ancient stone inscription India'],
    [/ब्राह्मी|brahmi/i, 'Brahmi script ancient inscription'],
    [/पाली|pali/i, 'Pali Buddhist palm leaf manuscript'],
    [/संस्कृत|sanskrit/i, 'Sanskrit palm leaf manuscript'],
    [/मंदिर|temple/i, 'ancient Indian stone temple architecture'],
    [/मूर्ति|स्कल्पचर|sculpture|statue/i, 'ancient Indian stone sculpture museum'],
    [/युद्ध|संग्राम|battle|war/i, 'historical battle painting India'],
    [/रोबोट|automaton|robot/i, 'mechanical automaton gears robot'],
    [/अंतरिक्ष|ब्लैक होल|space|galaxy|nasa/i, 'deep space galaxy nebula NASA'],
    [/चाँद|चंद्रयान|moon|chandrayaan/i, 'moon surface crater NASA'],
    [/डिबेट|बहस|podcast|debate|माइक/i, 'studio microphone podcast broadcast'],
    [/विज्ञान|science|physics/i, 'science physics laboratory'],
    [/इतिहास|history|प्राचीन|ancient/i, 'ancient Indian historical monument heritage']
  ];
  let base = '';
  for (const [re, eng] of rules) {
    if (re.test(raw)) { base = eng; break; }
  }
  if (!base) {
    const ascii = raw.replace(/[^a-zA-Z0-9\s]/g, ' ').trim().split(/\s+/).filter(w => w.length > 2).slice(0, 5).join(' ');
    if (ascii) base = ascii;
    else {
      // Preserve Hindi subject keywords (e.g. राजा/सम्राट नाम) so hi.wikipedia.org finds exact entity
      const hiWords = raw.replace(/[^\u0900-\u097F\s]/g, ' ').trim().split(/\s+/).filter(w => w.length >= 2 && !/^(और|का|की|के|में|से|को|पर|है|था|थे|क्यों|कैसे|क्या|जब|तब|एक|यह|वह|सच|झूठ|कहानी|इतिहास|वीडियो)$/.test(w)).slice(0, 4).join(' ');
      base = hiWords || 'ancient Indian monument sculpture';
    }
  }
  const catHint = PHOTO_CATEGORY_HINTS[category] || '';
  if (catHint && !base.toLowerCase().includes(category)) {
    return `${base} ${catHint.split(' ')[0]}`.trim();
  }
  return base;
}

function autoClassifyTopicClient(text, forceFormat = 'auto', fontOverride = 'auto') {
  const t = (text || '').toLowerCase();
  const isDebate = forceFormat === 'debate' || /(debate|vs|versus|डिबेट|बहस|टकराव|कॉलर|मुकाबला|panel)/i.test(t);
  let niche = 'General / Documentary', subNiche = 'Deep Explainer', font = 'Khand', heritageLock = false, mood = 'High-Curiosity & Clear';
  let patterns = [
    'Direct Value Proof: Clean focal subject + bold 2-line benefit headline',
    'Before vs After Split: Sharp visual contrast showing transformation',
    'Minimalist Emotion: Expressive face + 3-word punchy hook'
  ];

  if (/(pali|sanskrit|history|ashok|indus|harappa|temple|archaeolog|ancient|इतिहास|शिलालेख|प्राचीन|मंदिर|वेद|बुद्ध|सिंधु|ब्राह्मी)/i.test(t)) {
    niche = 'History & Archaeology';
    subNiche = 'Primary Evidence & Inscriptions';
    font = isDebate ? 'Teko' : 'Khand';
    heritageLock = true;
    mood = 'Investigative & Museum-Safe';
    patterns = [
      'Original Artifact / Inscription + Red Zoom Circle + 2-Line Proof Hook',
      isDebate ? 'Host vs Opponent Split Face-Off + Primary Text Citation' : 'Myth vs Archaeological Fact Split Comparison',
      'Expressive Host + Glowing Ancient Manuscript + 3-Word Shock Hook'
    ];
  } else if (/(religion|sanatan|dharma|gita|ramayan|mahabharat|myth|सनातन|धर्म|शास्त्र|ग्रंथ)/i.test(t)) {
    niche = 'Religion & Philosophy';
    subNiche = 'Scriptural Fact-Check';
    font = 'Rozha One';
    heritageLock = true;
    mood = 'Respectful & Authoritative';
    patterns = [
      'Sacred Text Page Highlight + Clean Editorial Headline',
      isDebate ? 'Live Debate Dual-Card Face-Off + Verse Proof' : 'Popular Claim vs Original Shloka Comparison',
      'Calm Authoritative Portrait + High-Contrast Gold/Ivory Hook'
    ];
  } else if (/(tech|ai|phone|laptop|iphone|android|coding|app|software|gadget|टेक|मोबाइल|एआई)/i.test(t)) {
    niche = 'Tech & AI';
    subNiche = 'Review / Comparison / AI Workflow';
    font = 'Poppins';
    mood = 'Crisp Studio & Spec-Driven';
    patterns = [
      'Clean Product Macro Shot + 1 Shocking Number/Price Tag',
      'Side-by-Side Device/Tool Comparison (Winner Green vs Loser Red)',
      'Real-World Test Result + Minimalist 2-Word Verdict'
    ];
  } else if (/(science|space|nasa|isro|physics|quantum|black hole|biology|विज्ञान|अंतरिक्ष|ब्लैक होल)/i.test(t)) {
    niche = 'Science & Space';
    subNiche = 'Visual Scale & Discovery';
    font = 'Bebas Neue';
    mood = 'Awe-Inspiring & Data-Backed';
    patterns = [
      'Extreme Scale Contrast (Earth vs Phenomenon) + Glowing Callout',
      'Before/After Simulation Visual + Clean Scientific Question',
      'Lab / Telescope Real Photo + Bold 3-Word Curiosity Hook'
    ];
  } else if (/(finance|stock|money|tax|business|crypto|nifty|पैसा|शेयर|बिज़नेस)/i.test(t)) {
    niche = 'Finance & Business';
    subNiche = 'Wealth & Case Study';
    font = 'Anton';
    mood = 'Urgent & Outcome-Focused';
    patterns = [
      'Portfolio / Chart Spike (Green/Red) + Exact Rupee/Percent Figure',
      'Smart vs Mistake Split Layout + Clear Financial Warning',
      'Clean Portrait + 1 Bold Outcome Number'
    ];
  }

  if (fontOverride && fontOverride !== 'auto') font = fontOverride;
  return { niche, subNiche, format: isDebate ? 'debate' : 'standard', mood, font, heritageLock, patterns };
}

function buildVariantPromptFromData(vr, topicTitle, factsText, cls, tl) {
  const fmtObj = YT_THUMB_FORMATS_DB[tl.formatId] || YT_THUMB_FORMATS_DB.documentary;
  const concept = (vr.layoutId && (tl.concepts || []).find(c => c.layoutId === vr.layoutId)) || (tl.concepts && tl.concepts[tl.selectedConceptIdx || 0]) || {
    num: 1,
    title: topicTitle,
    subStyleName: (fmtObj.subStyles.find(s => s.id === tl.subStyleId) || fmtObj.subStyles[0])?.name || fmtObj.name,
    whatIsShown: vr.angle || fmtObj.shortDesc
  };
  return buildProThumbPrompt(vr, concept, fmtObj, cls, topicTitle, factsText, tl);
}

function buildDynamicThreeVariants(topicTitle, factsText, cls, tl) {
  const cleanTitle = (topicTitle || '').trim() || 'Your Topic';
  const fmtObj = YT_THUMB_FORMATS_DB[tl.formatId] || YT_THUMB_FORMATS_DB.documentary;
  const intentObj = getEffectiveThumbIntent(cleanTitle, factsText, tl);
  const concept = (tl.concepts && tl.concepts[tl.selectedConceptIdx || 0]) || buildFallbackSixConcepts(cleanTitle, factsText, cls, fmtObj, intentObj)[0];
  const customLocked = String(tl.customLockedHook || '').trim();
  // One hook for all three only when the creator locked it; otherwise A/B/C test three different hooks
  const lockedObj = (!customLocked && tl.hookLocked && typeof tl.lockedHookIdx === 'number' && tl.hooksPreview?.[tl.lockedHookIdx]?.hindi) ? tl.hooksPreview[tl.lockedHookIdx] : null;
  const norm = (t) => String(t || '').replace(/[|?!।.,\s]+/g, '').toLowerCase();
  const usedHooks = new Set();
  const cList = Array.isArray(tl.concepts) && tl.concepts.length ? tl.concepts : [concept];
  const baseIdx = tl.selectedConceptIdx || 0;
  // v267: only approved lines (js/02k). Each design keeps the line its concept was made for; the same line never stands on two designs,
  // and when there is no line the place stays empty instead of getting an invented one.
  const pickHook = (k) => {
    if (customLocked) return { hindi: customLocked, hinglish: customLocked, english: customLocked };
    if (lockedObj) return { hindi: lockedObj.hindi, hinglish: lockedObj.hinglish || lockedObj.hindi, english: lockedObj.english || lockedObj.hindi };
    const at = (baseIdx + k) % cList.length, pool = [cList[at], ...cList.slice(at + 1), ...cList].filter(c => c && c.hookHindi);
    const hit = pool.find(c => !usedHooks.has(norm(c.hookHindi)));
    if (!hit) return { hindi: '', hinglish: '', english: '' };
    usedHooks.add(norm(hit.hookHindi));
    return { hindi: hit.hookHindi, hinglish: hit.hookHinglish || hit.hookHindi, english: hit.hookEnglish || hit.hookHinglish || hit.hookHindi };
  };

  // Each variant gets its own layout concept: A = chosen concept, B/C = the next two (all different families)
  const hookSet = [pickHook(0), pickHook(1), pickHook(2)];
  const specs = ['A', 'B', 'C'].map((code, k) => {
    const cc = cList[(baseIdx + k) % cList.length] || concept;
    const lay = typeof findThumbConcept === 'function' ? findThumbConcept(cc.layoutId) : null;
    return {
      id: code, shortCode: code,
      layoutId: lay?.id || cc.layoutId || '',
      label: `Variant ${code} — ${cc.layoutId && /^ai_/.test(cc.layoutId) ? (cc.subStyleName || fmtObj.name) : (lay?.name || cc.subStyleName || fmtObj.name)}`,
      angle: cc.layout ? `${cc.subStyleName || lay?.name || fmtObj.name}: ${cc.layout}` : lay ? `${lay.name}: ${lay.layout}` : `${cc.subStyleName || fmtObj.name}: ${cc.whatIsShown || ''}`,
      lighting: lay?.light || 'Light chosen to fit the emotion',
      hooks: hookSet[k], activeLang: (tl.variants || []).find(x => x.id === code)?.activeLang || 'hindi',
      hindiGuide: { layout: lay?.hi || cc.whatIsShownHindi || '', cameraExp: lay?.camera || '', lightingStyle: lay?.light || '' }
    };
  });

  return specs.map(vr => {
    const chosenStr = vr.hooks[vr.activeLang] || vr.hooks.hindi;
    const { line1, line2 } = splitHookIntoTwoLines(chosenStr);
    const out = {
      ...vr,
      hook1: line1,
      hook2: tl.lineMode === '1line' ? '' : line2
    };
    // a headline he typed himself stays while its design and its suggested hook are the same
    const old = (tl.variants || []).find(x => x.id === vr.id);
    if (old?.typed && old.typed.from === chosenStr && old.layoutId === vr.layoutId) { out.typed = old.typed; out.hook1 = old.hook1; out.hook2 = tl.lineMode === '1line' ? '' : old.hook2; }
    else out.hookFrom = chosenStr;
    out.prompt = buildVariantPromptFromData(out, cleanTitle, factsText, cls, tl);
    return out;
  });
}

// ============================================================================
// BRAND KIT (channel typography) + bundled font files
// ============================================================================
// spec = typography to tell the image AI; url = free official source (Google Fonts, OFL/Apache)
const GF = (n) => `https://fonts.google.com/specimen/${n.replace(/ /g, '+')}`;
const THUMB_FONT_CATALOG = [
  // Hindi (Devanagari) — styles used by big Hindi news/documentary/podcast channels
  { id: 'Khand', file: 'fonts/Khand-Bold.ttf', weight: 700, deva: true, note: 'Hindi headline', spec: 'Bold 700, condensed, tight letter spacing, line height 0.9' },
  { id: 'Mukta', file: 'fonts/Mukta-ExtraBold.ttf', weight: 800, deva: true, note: 'News channel bold', spec: 'ExtraBold 800, wide clean strokes, line height 1.0' },
  { id: 'Hind', file: 'fonts/Hind-Bold.ttf', weight: 700, deva: true, note: 'Clean explainer', spec: 'Bold 700, neutral sans, line height 1.0' },
  { id: 'Baloo 2', file: 'fonts/Baloo2-Variable.ttf', weight: 800, deva: true, note: 'Round podcast', spec: 'ExtraBold 800, rounded friendly strokes, line height 0.95' },
  { id: 'Rajdhani', file: 'fonts/Rajdhani-Bold.ttf', weight: 700, deva: true, note: 'Tech / modern', spec: 'Bold 700, squared geometric, slightly wide tracking' },
  { id: 'Palanquin Dark', file: 'fonts/PalanquinDark-Bold.ttf', weight: 700, deva: true, note: 'Heavy debate', spec: 'Bold 700, very heavy, compact, line height 0.95' },
  { id: 'Yatra One', file: 'fonts/YatraOne-Regular.ttf', weight: 400, deva: true, note: 'Brush / mythology', spec: 'Regular 400 brush style (already heavy), no fake bold' },
  { id: 'Rozha One', file: 'fonts/RozhaOne-Regular.ttf', weight: 400, deva: true, note: 'Royal / history', spec: 'Regular 400 high-contrast serif (already heavy), no fake bold' },
  { id: 'Martel', file: 'fonts/Martel-Heavy.ttf', weight: 900, deva: true, note: 'Classic serif', spec: 'Heavy 900 serif, editorial, line height 1.0' },
  { id: 'Eczar', file: 'fonts/Eczar-Variable.ttf', weight: 800, deva: true, note: 'Ancient / epic', spec: 'ExtraBold 800 sharp serif, epic documentary look' },
  { id: 'Amita', file: 'fonts/Amita-Bold.ttf', weight: 700, deva: true, note: 'Calligraphy', spec: 'Bold 700 calligraphic, for short words only' },
  { id: 'Kurale', file: 'fonts/Kurale-Regular.ttf', weight: 400, deva: true, note: 'Storybook serif', spec: 'Regular 400 soft serif, story / spiritual mood' },
  { id: 'Teko', file: 'fonts/Teko-Bold.ttf', weight: 700, deva: true, note: 'English / numbers', spec: 'Bold 700, tall condensed, ALL CAPS for English, line height 0.85' },
  { id: 'Poppins', file: 'fonts/Poppins-ExtraBold.ttf', weight: 800, deva: true, note: 'Clean modern', spec: 'ExtraBold 800 geometric, line height 1.0' },
  { id: 'Noto Sans Devanagari', file: 'fonts/NotoSansDevanagari-Black.ttf', weight: 900, deva: true, note: 'Safe Hindi', spec: 'Black 900, plain and very readable' },
  // English — styles used by big English documentary/commentary channels
  { id: 'Anton', file: 'fonts/Anton-Regular.ttf', weight: 400, deva: false, note: 'English impact', spec: 'Regular 400 (very heavy), condensed, ALL CAPS, line height 0.9' },
  { id: 'Bebas Neue', file: 'fonts/BebasNeue-Regular.ttf', weight: 400, deva: false, note: 'English documentary', spec: 'Regular 400, tall condensed, ALL CAPS, slight wide tracking' },
  { id: 'Montserrat', file: 'fonts/Montserrat-Black.ttf', weight: 900, deva: false, note: 'English bold', spec: 'Black 900 geometric, ALL CAPS, tight tracking' },
  { id: 'Oswald', file: 'fonts/Oswald-Bold.ttf', weight: 700, deva: false, note: 'English condensed', spec: 'Bold 700 condensed, ALL CAPS, line height 0.95' },
  { id: 'Archivo Black', file: 'fonts/ArchivoBlack-Regular.ttf', weight: 400, deva: false, note: 'Commentary heavy', spec: 'Regular 400 (black weight), wide grotesk, ALL CAPS' },
  { id: 'League Gothic', file: 'fonts/LeagueGothic-Variable.ttf', weight: 400, deva: false, note: 'Tall news', spec: 'Regular 400, very tall narrow, ALL CAPS, line height 0.85' },
  { id: 'Barlow Condensed', file: 'fonts/BarlowCondensed-ExtraBold.ttf', weight: 800, deva: false, note: 'Modern condensed', spec: 'ExtraBold 800 condensed, ALL CAPS, tight tracking' },
  { id: 'Bangers', file: 'fonts/Bangers-Regular.ttf', weight: 400, deva: false, note: 'Comic energy', spec: 'Regular 400 comic, slight italic, ALL CAPS' },
  { id: 'Luckiest Guy', file: 'fonts/LuckiestGuy-Regular.ttf', weight: 400, deva: false, note: 'Playful bold', spec: 'Regular 400 chunky rounded, ALL CAPS' }
];
const BRAND_KIT_DEFAULT = { enabled: true, confirmed: false, hindiFont: 'Khand', englishFont: 'Teko', line1Color: '#FFD700', line2Color: '#FFFFFF', strokeColor: '#000000', outline: 'soft', sendFontFile: true };
function getBrandKit() { return { ...BRAND_KIT_DEFAULT, ...(state.brandKit || {}) }; }
function fontMeta(id) { return THUMB_FONT_CATALOG.find(f => f.id === id) || THUMB_FONT_CATALOG[0]; }
const hasDeva = (t) => /[ऀ-ॿ]/.test(String(t || ''));
function brandFontFor(text) { const bk = getBrandKit(); return hasDeva(text) ? bk.hindiFont : bk.englishFont; }
// Single font name for places that need one family (prompt text, legacy callers)
function getThumbFontName(tl = state.thumbLab, cls = null) {
  const bk = getBrandKit();
  if (bk.enabled) return bk.hindiFont;
  return String(cls?.font || tl?.detected?.font || (tl?.selectedFont && tl.selectedFont !== 'auto' ? tl.selectedFont : 'Khand')).replace(' Bold', '').split('/')[0].trim();
}
function brandTypographyLine() {
  const bk = getBrandKit();
  if (!bk.enabled) return '';
  const h = fontMeta(bk.hindiFont), e = fontMeta(bk.englishFont);
  const one = (f) => `"${f.id}" (${f.spec || `weight ${f.weight}`}; free font: ${GF(f.id)})`;
  return h.id === e.id ? `${one(h)} for all text` : `${one(h)} for Hindi/Devanagari words, ${one(e)} for English words and numbers`;
}
const __fontFileCache = {};
async function getFontFileDataUrl(id) {
  const fm = fontMeta(id);
  if (__fontFileCache[fm.id]) return __fontFileCache[fm.id];
  const r = await fetch(fm.file);
  if (!r.ok) throw new Error(`font ${r.status}`);
  const buf = await r.arrayBuffer();
  let bin = ''; const u8 = new Uint8Array(buf);
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  __fontFileCache[fm.id] = `data:font/ttf;base64,${btoa(bin)}`;
  return __fontFileCache[fm.id];
}
// Brand font files (unique) as [{dataUrl, name}] — ready before a send button is pressed
async function getBrandFontFiles() {
  const bk = getBrandKit();
  const ids = [...new Set([bk.hindiFont, bk.englishFont])];
  const out = [];
  for (const id of ids) { try { out.push({ dataUrl: await getFontFileDataUrl(id), name: fontMeta(id).file.split('/').pop() }); } catch (e) {} }
  return out;
}
function warmBrandFonts() {
  const bk = getBrandKit();
  [bk.hindiFont, bk.englishFont].forEach(id => { getFontFileDataUrl(id).catch(() => {}); try { document.fonts.load(`${fontMeta(id).weight} 60px "${id}"`, 'अआ Aa'); } catch (e) {} });
}

// ============================================================================
// REFERENCE LIBRARY — user's favourite / viral thumbnails as design references
// IndexedDB 'ssiro_refs': store 'refs' (meta + small preview), store 'refImg' (full image)
// Nothing here is ever deleted automatically.
// ============================================================================
const REF_NICHES_DEFAULT = ['History', 'Debate', 'Fact-check', 'Documentary', 'Culture'];
const REF_NM = { 'इतिहास / पुरातत्व': 'History', 'बहस / Debate': 'Debate', 'धर्म / संस्कृति': 'Culture' };
const REF_STATE = { loaded: false, loading: null, list: [], full: {}, busy: '', analyzing: false };
function refDb() {
  return new Promise((res, rej) => {
    const rq = indexedDB.open('ssiro_refs', 1);
    rq.onupgradeneeded = () => { const db = rq.result; if (!db.objectStoreNames.contains('refs')) db.createObjectStore('refs', { keyPath: 'id' }); if (!db.objectStoreNames.contains('refImg')) db.createObjectStore('refImg'); };
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
}
async function refTx(stores, mode, fn) {
  const db = await refDb();
  return new Promise((res, rej) => {
    const tx = db.transaction(stores, mode); let out;
    Promise.resolve(fn(tx)).then(v => { out = v; });
    tx.oncomplete = () => { db.close(); res(out); }; tx.onerror = () => { db.close(); rej(tx.error); }; tx.onabort = () => { db.close(); rej(tx.error); };
  });
}
const idbReq = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function loadRefLibrary(force = false) {
  if (REF_STATE.loaded && !force) return REF_STATE.list;
  if (REF_STATE.loading) return REF_STATE.loading;
  REF_STATE.loading = refTx(['refs'], 'readonly', tx => idbReq(tx.objectStore('refs').getAll()))
    .then(list => { const NM = REF_NM; (list || []).forEach(r => { if (NM[r.niche]) r.niche = NM[r.niche]; if (r.dna && NM[r.dna.niche]) r.dna.niche = NM[r.dna.niche]; }); REF_STATE.list = (list || []).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0)); REF_STATE.loaded = true; return REF_STATE.list; })
    .catch(() => { REF_STATE.loaded = true; return REF_STATE.list; })
    .finally(() => { REF_STATE.loading = null; });
  return REF_STATE.loading;
}
async function getRefFull(id) {
  if (REF_STATE.full[id]) return REF_STATE.full[id];
  const d = await refTx(['refImg'], 'readonly', tx => idbReq(tx.objectStore('refImg').get(id))).catch(() => null);
  if (d) { REF_STATE.full = { [id]: d, ...Object.fromEntries(Object.entries(REF_STATE.full).slice(0, 4)) }; }
  return d || null;
}
async function saveRef(meta, fullDataUrl) {
  await refTx(['refs', 'refImg'], 'readwrite', tx => { tx.objectStore('refs').put(meta); if (fullDataUrl) tx.objectStore('refImg').put(fullDataUrl, meta.id); });
  const i = REF_STATE.list.findIndex(x => x.id === meta.id);
  if (i >= 0) REF_STATE.list[i] = meta; else REF_STATE.list.unshift(meta);
}
async function deleteRefs(ids) {
  await refTx(['refs', 'refImg'], 'readwrite', tx => { ids.forEach(id => { tx.objectStore('refs').delete(id); tx.objectStore('refImg').delete(id); }); });
  REF_STATE.list = REF_STATE.list.filter(x => !ids.includes(x.id));
  ids.forEach(id => { delete REF_STATE.full[id]; });
  // Remember deleted YouTube refs so Auto-Collect never brings them back
  const vids = ids.map(id => (id.startsWith('yt_') ? id.slice(3) : '')).filter(Boolean);
  if (vids.length) state.refDismissed = [...new Set([...(state.refDismissed || []), ...vids])].slice(-600);
  if (ids.includes(state.thumbLab.refId)) state.thumbLab.refId = '';
  saveState();
}
function imageToJpegDataUrl(src, maxW) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const sc = Math.min(1, maxW / (img.width || maxW));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve({ dataUrl: c.toDataURL('image/jpeg', maxW > 600 ? 0.9 : 0.78), w: img.width, h: img.height });
      } catch (e) { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
async function fetchImageAsObjectUrl(url) {
  try {
    const r = await fetch(url, { mode: 'cors' });
    if (r.ok) { const b = await r.blob(); if (b.type.startsWith('image/') && b.size > 2000) return URL.createObjectURL(b); }
  } catch (e) {}
  if (state.pcEngine?.connected && state.pcEngine?.pin) {
    try {
      const base = (state.pcEngine.url || 'http://127.0.0.1:5050').replace(/\/+$/, '');
      const pr = await fetch(`${base}/api/image_proxy?url=${encodeURIComponent(url)}`, { headers: { 'X-SSIRO-PIN': state.pcEngine.pin } });
      if (pr.ok) { const b = await pr.blob(); if (b.size > 2000) return URL.createObjectURL(b); }
    } catch (e) {}
  }
  return url; // last try: <img crossOrigin>
}
// Best available YouTube thumbnail: maxres (1280x720) → sd → hq
async function fetchYtThumbImages(videoId) {
  for (const q of ['maxresdefault', 'sddefault', 'hqdefault']) {
    const src = await fetchImageAsObjectUrl(`https://i.ytimg.com/vi/${videoId}/${q}.jpg`);
    const full = await imageToJpegDataUrl(src, 1280);
    if (src.startsWith('blob:')) URL.revokeObjectURL(src);
    if (full && full.w >= 320) {
      const prev = await imageToJpegDataUrl(full.dataUrl, 360);
      return { full: full.dataUrl, preview: prev?.dataUrl || full.dataUrl, w: full.w, h: full.h };
    }
  }
  return null;
}
function parseYtVideoIds(text) {
  const ids = new Set();
  String(text || '').split(/[\s,]+/).forEach(tok => {
    const m = tok.match(/(?:v=|youtu\.be\/|shorts\/|live\/|embed\/)([\w-]{11})/) || tok.match(/^([\w-]{11})$/);
    if (m) ids.add(m[1]);
  });
  return [...ids];
}
async function addYoutubeRefs(videoIds, { source = 'manual', niche = '', meta = {} } = {}) {
  await loadRefLibrary();
  const have = new Set(REF_STATE.list.map(r => r.id));
  const ids = videoIds.filter(id => !have.has(`yt_${id}`));
  let info = {};
  if (ids.length && hasYtAccess()) {
    try { (await ytVideosByIds(ids)).forEach(v => { info[v.id] = v; }); } catch (e) {}
  }
  let added = 0, failed = 0;
  for (const id of ids) {
    const img = await fetchYtThumbImages(id);
    if (!img) { failed++; continue; }
    const v = info[id] || {};
    await saveRef({
      id: `yt_${id}`, kind: 'youtube', source, videoId: id,
      title: v.title || meta[id]?.title || '', channel: v.channel || meta[id]?.channel || '',
      views: v.views || meta[id]?.views || 0, outlier: meta[id]?.outlier || null,
      niche: niche || '', preview: img.preview, w: img.w, h: img.h, addedAt: Date.now(), dna: null
    }, img.full);
    added++;
  }
  return { added, failed, skipped: videoIds.length - ids.length };
}
async function addUploadedRefs(files, niche = '') {
  await loadRefLibrary();
  let added = 0;
  for (const f of files) {
    if (!f.type.startsWith('image/')) continue;
    const url = URL.createObjectURL(f);
    const full = await imageToJpegDataUrl(url, 1280);
    URL.revokeObjectURL(url);
    if (!full) continue;
    const prev = await imageToJpegDataUrl(full.dataUrl, 360);
    await saveRef({ id: `up_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, kind: 'upload', source: 'manual', title: f.name.replace(/\.[^.]+$/, ''), niche, preview: prev?.dataUrl || full.dataUrl, w: full.w, h: full.h, addedAt: Date.now(), dna: null }, full.dataUrl);
    added++;
  }
  return added;
}
// Top-performing videos of a channel (views vs that channel's median)
async function channelOutlierVideos(channelInput, limit = 6) {
  const ch = typeof channelInput === 'string' ? await resolveCompetitorChannel(channelInput) : channelInput;
  const pl = await ytApiGet('playlistItems', { part: 'contentDetails', playlistId: ch.uploads, maxResults: 50 });
  const vids = await ytVideosByIds((pl.items || []).map(x => x.contentDetails?.videoId).filter(Boolean));
  const longs = vids.filter(v => v.durSec > 75);
  const sorted = longs.map(v => v.views).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] || 1;
  return longs.map(v => ({ ...v, outlier: +(v.views / median).toFixed(1), channel: v.channel || ch.title }))
    .filter(v => v.outlier >= 1.5).sort((a, b) => b.outlier - a.outlier).slice(0, limit);
}
// Topic-driven viral reference finder: fetches at most 3 viral thumbnails for the active topic (never random clutter)
async function findTopicViralRefs(topicTitle, { max = 2, silent = false } = {}) {
  const q = String(topicTitle || '').trim();
  if (!q || q === 'Your Video Title') return { added: 0 };
  if (!hasYtAccess()) { if (!silent) showToast('Connect YouTube or add API key', 'info'); return { added: 0 }; }
  await loadRefLibrary();
  const dismissed = new Set(state.refDismissed || []);
  const have = new Set(REF_STATE.list.map(r => r.videoId).filter(Boolean));
  const pool = new Map();
  try {
    const sr = await ytApiGet('search', { part: 'snippet', type: 'video', order: 'viewCount', videoDuration: 'medium', maxResults: 8, q, regionCode: 'IN', relevanceLanguage: 'hi' });
    const vids = await ytVideosByIds((sr.items || []).map(x => x.id?.videoId).filter(Boolean));
    vids.forEach(v => { if (!pool.has(v.id)) pool.set(v.id, v); });
  } catch (e) {}
  // keep only real performers that match the topic (no random clutter): shares a topic word and is in the top views of the results
  const tw = new Set(String(q).toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 2));
  const all = [...pool.values()];
  const viewsSorted = all.map(v => v.views || 0).sort((a, b) => a - b);
  const medianViews = viewsSorted[Math.floor(viewsSorted.length / 2)] || 0;
  const picks = all
    .filter(v => !have.has(v.id) && !dismissed.has(v.id))
    .filter(v => (v.views || 0) >= Math.max(20000, medianViews * 1.5))
    .filter(v => String(v.title || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').split(/\s+/).some(w => tw.has(w)))
    .sort((a, b) => (b.views || 0) - (a.views || 0))
    .slice(0, Math.min(max, 2));
  const meta = Object.fromEntries(picks.map(v => [v.id, v]));
  const res = picks.length ? await addYoutubeRefs(picks.map(v => v.id), { source: 'auto', niche: q.slice(0, 40), meta }) : { added: 0, failed: 0 };
  if (res.added) {
    state.thumbLab.refId = 'auto';
    saveState();
    await analyzePendingRefs({ silent: true });
  }
  if (!silent) showToast(res.added ? `✅ Found ${res.added} viral ref(s) for topic` : 'Using matching saved refs', res.added ? 'success' : 'info');
  return res;
}
async function autoCollectRefs({ silent = false } = {}) {
  const tl = state.thumbLab || {};
  const topic = tl.inputMode === 'video' ? (getSelectedVideo()?.title || '') : (tl.manualTitle || tl.docName || '');
  return findTopicViralRefs(topic || state.refNicheQuery || MY_NICHE_DEFAULT, { max: 3, silent });
}
// Vision "Design DNA": read each reference once and store a reusable composition recipe
async function analyzePendingRefs({ silent = false, ids = null } = {}) {
  if (REF_STATE.analyzing) return 0;
  await loadRefLibrary();
  const pending = REF_STATE.list.filter(r => (ids ? ids.includes(r.id) : !r.dna)).slice(0, 12);
  if (!pending.length) return 0;
  if (!getActiveProviders().some(p => VISION_CAPABLE_PROVIDERS.has(p.id))) { if (!silent) showToast('Add a Gemini key for Design DNA', 'info'); return 0; }
  REF_STATE.analyzing = true;
  let done = 0;
  const niches = [...new Set((state.refNiches?.length ? state.refNiches : REF_NICHES_DEFAULT).map(n => REF_NM[n] || n))];
  try {
    for (let i = 0; i < pending.length; i += 3) {
      const batch = pending.slice(i, i + 3);
      const imgs = [];
      for (const r of batch) imgs.push({ dataUrl: (await getRefFull(r.id)) || r.preview, label: `Thumbnail ${imgs.length + 1}` });
      const res = await runMasterAI({
        taskType: 'vision', json: true, maxTokens: 1400, timeoutMs: 60000,
        systemPrompt: `You are a senior YouTube thumbnail art director. For each attached thumbnail, extract its reusable DESIGN DNA (composition, not content). Return STRICT JSON: {"items":[{"n":1,"niche":"one of: ${niches.join(' | ')}","angle":"short pattern name e.g. claim-vs-proof, shock-reveal, face-off, mystery-object, evidence-closeup, map-explainer","topics":["3-6 topic keywords in Hindi or English"],"layout":"where the face/subject/evidence/text sit (thirds)","subject":"what the hero element is","text":"headline position, word count, colours","palette":"2-3 dominant colours","emotion":"one word","graphics":"arrows/circles/split/none","why":"one line why it gets clicks","recipe":"2 sentences: a reusable composition recipe with NO names, NO brand, NO exact text"}]}`,
        userPrompt: `Analyze ${batch.length} thumbnail(s) in order.${batch.map((r, k) => r.title ? `\n${k + 1}. video title: ${r.title.slice(0, 90)}` : '').join('')}`,
        images: imgs,
        demoFallbackFn: () => '{}'
      });
      if (/^(Demo|API Error)/.test(res.providerUsed || '')) break;
      let items = [];
      try { items = extractJsonFromAI(res.text).items || []; } catch (e) {}
      for (let k = 0; k < batch.length; k++) {
        const it = items.find(x => Number(x.n) === k + 1) || items[k];
        if (!it) continue;
        const r = batch[k];
        r.dna = { niche: it.niche || '', angle: it.angle || '', topics: (it.topics || []).slice(0, 8), layout: it.layout || '', subject: it.subject || '', text: it.text || '', palette: it.palette || '', emotion: it.emotion || '', graphics: it.graphics || '', why: it.why || '', recipe: it.recipe || '', by: res.providerUsed };
        if (!r.niche && it.niche) r.niche = it.niche;
        await saveRef(r);
        done++;
      }
    }
  } finally { REF_STATE.analyzing = false; }
  if (!silent) showToast(done ? `🧠 Design DNA ready for ${done}` : 'No DNA returned — try later', done ? 'success' : 'info');
  return done;
}
// Rank references for the current topic (local, instant — no quota)
function rankRefsForTopic(title, facts = '', tl = state.thumbLab) {
  const words = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 2);
  const tw = new Set(words(`${title} ${String(facts).slice(0, 400)}`));
  const intent = getEffectiveThumbIntent(title, facts, tl);
  const fmtWords = { debate: ['face', 'debate', 'vs', 'claim'], documentary: ['proof', 'evidence', 'artifact', 'documentary'], mystery_rev: ['mystery', 'reveal', 'dark'], explainer: ['map', 'explainer', 'comparison'], news: ['news', 'event'], podcast: ['podcast', 'studio'] }[tl.formatId] || [];
  return REF_STATE.list.map(r => {
    const d = r.dna || {};
    const bag = words(`${(d.topics || []).join(' ')} ${r.title} ${d.subject} ${d.angle} ${r.niche || d.niche}`);
    let s = bag.filter(w => tw.has(w)).length * 3;
    const ang = String(d.angle || '').toLowerCase();
    if (fmtWords.some(w => ang.includes(w) || String(d.subject || '').toLowerCase().includes(w))) s += 3;
    if (String(d.emotion || '').toLowerCase().includes(String(intent.mood || intent.id || '').toLowerCase().slice(0, 4))) s += 1;
    if (state.thumbLab.refNicheFilter && (r.niche || d.niche) === state.thumbLab.refNicheFilter) s += 2;
    if (r.outlier) s += Math.min(2, r.outlier / 3);
    if (r.pinned) s += 1;
    if (!r.dna) s -= 1;
    return { r, s: +s.toFixed(1) };
  }).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
}
// Design Reference is switched off in Thumbnail Lab (the image AI did not follow it). Saved references stay untouched in IndexedDB.
const THUMB_REF_ENABLED = false;
function getActiveRef(tl = state.thumbLab) {
  if (!THUMB_REF_ENABLED || !tl.refId) return null;
  if (tl.refId === 'auto') {
    const ctx = tl._lastPromptCtx || {};
    return rankRefsForTopic(ctx.title || tl.manualTitle || '', ctx.facts || tl.docText || '', tl)[0]?.r || null;
  }
  return REF_STATE.list.find(r => r.id === tl.refId) || null;
}
// Learned ideas from saved references (never the raw image, never a copy).
// Uses the chosen ref (or the best matches) and only refs that already have Design DNA.
function refInsights(tl = state.thumbLab, title = '', facts = '', max = 3) {
  if (!THUMB_REF_ENABLED || !tl || tl.refId === 'none' || !tl.refId) return [];
  const chosen = tl.refId !== 'auto' ? REF_STATE.list.find(r => r.id === tl.refId) : null;
  const ranked = rankRefsForTopic(title || tl.manualTitle || '', facts || tl.docText || '', tl).map(x => x.r);
  const out = [];
  [chosen, ...ranked].forEach(r => { if (r && r.dna && (r.dna.why || r.dna.recipe) && !out.includes(r) && out.length < max) out.push(r); });
  return out.map(r => ({ angle: r.dna.angle || '', why: r.dna.why || '', recipe: r.dna.recipe || '', emotion: r.dna.emotion || '', palette: r.dna.palette || '', perf: r.outlier ? `${r.outlier}x channel median` : (r.views ? `${fmtCount(r.views)} views` : '') }));
}
function refInsightLine(tl, title, facts) {
  const ins = refInsights(tl, title, facts);
  if (!ins.length) return '';
  return `What works in top thumbnails on this topic (ideas only, never copy): ${ins.map(x => `${x.angle || 'pattern'}${x.perf ? ` [${x.perf}]` : ''}: ${x.why}`).join(' | ')}`;
}
// Prompt section 3b: the lesson from references, applied to OUR concept (no reference image is attached)
function refPromptBlock(ref, tl = state.thumbLab, title = '', facts = '') {
  if (!tl || tl.refId === 'none') return '';
  const ins = refInsights(tl, title, facts);
  if (!ins.length) return '';
  return `
3b. LESSONS FROM TOP-PERFORMING THUMBNAILS (inspiration only — no reference image is attached)
${ins.map((x, i) => `- Insight ${i + 1}${x.perf ? ` (${x.perf})` : ''}: why it gets clicks — ${x.why || x.angle}${x.recipe ? `; idea — ${x.recipe}` : ''}`).join('\n')}
- Apply only the underlying idea (contrast, curiosity gap, scale of the hero, emotion) to OUR concept and layout above. Do NOT recreate any of those thumbnails: no copied people, words, logos, colours scheme or exact composition.`;
}

// ---------------- UI (Thumbnail Lab v2: clean cards, PC two-column workspace, phone single column) ----------------
const tlxIco = (n, cls = '') => `<i data-lucide="${n}" class="tlx-i ${cls}"></i>`;
const TLX_GEMINI_SVG = (id) => `<svg class="tlx-i" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2C12 7.523 16.477 12 22 12C16.477 12 12 16.477 12 22C12 16.477 7.523 12 2 12C7.523 12 12 7.523 12 2Z" fill="url(#tlxGem_${id})"/><defs><linearGradient id="tlxGem_${id}" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop stop-color="#4285F4"/><stop offset=".5" stop-color="#9B72CB"/><stop offset="1" stop-color="#D96570"/></linearGradient></defs></svg>`;
const TLX_GPT_SVG = '<svg class="tlx-i" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.911 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.182a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.677l5.815 3.354-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855-5.833-3.387L15.119 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667zm2.01-3.023-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365 2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z"/></svg>';
function tlxPill(txt, ok = false) { return `<span class="tlx-pill ${ok ? 'ok' : ''}">${txt}</span>`; }
// One collapsible asset row (Face, Photos, Reference, Font). Keeps .thumb-acc + data-acc-key so open/closed is remembered.
function tlxAcc({ id, key, icon, title, status = '', ok = false, open = false, body = '' }) {
  return `
    <details id="${id}" data-acc-key="${key}" class="tlx-acc thumb-acc" ${open ? 'open' : ''}>
      <summary>
        <span class="tlx-acc-ico ${ok ? 'ok' : ''}">${tlxIco(icon)}</span>
        <span class="tlx-acc-t">${title}</span>
        ${status ? tlxPill(status, ok) : ''}
        ${tlxIco('chevron-down', 'tlx-chev')}
      </summary>
      <div class="tlx-acc-body">${body}</div>
    </details>`;
}
function renderThumbStepNav(activeTitle) {
  const tl = state.thumbLab;
  const steps = [
    ['thumbStep1', 'Topic', 'file-text', Boolean(tl.manualTitle || tl.docText || tl.inputMode === 'video')],
    ['thumbFormatSection', 'Style', 'palette', Boolean(tl.formatLock || tl.concepts?.length)],
    ['thumbAssetsSection', 'Assets', 'images', Boolean(getThumbHostPick(tl).photo || tl.selectedWikiUrls?.length)],
    ['thumbRunAiSection', 'Plan', 'sparkles', Boolean(tl.concepts?.length)],
    ['thumbStudioSection', 'Final', 'wand-sparkles', Object.keys(tl.finals || {}).length > 0],
    ['thumbArenaSection', 'Test', 'scale', Boolean((tl.slots || []).some(Boolean))]
  ];
  const next = steps.findIndex(x => !x[3]);
  const cur = next === -1 ? steps.length - 1 : next;
  return `
    <nav class="thumb-step-nav tlx-steps" data-m-skip aria-label="Steps">
      <div class="thumb-step-strip tlx-steps-row">
        ${steps.map(([id, label, ic, done], i) => `<a href="#${id}" title="${label}" aria-label="${label}" ${i === cur ? 'aria-current="step"' : ''} class="thumb-step-chip tlx-step ${i === cur ? 'on' : done ? 'done' : ''}"><span class="tlx-step-ic">${tlxIco(ic)}${done && i !== cur ? '<em class="tlx-step-ok">✓</em>' : ''}</span><span class="tlx-step-l">${label}</span></a>`).join('')}
      </div>
    </nav>`;
}
// kept for older callers
function thumbStepBadge(n, done) {
  return `<span class="tlx-step-n ${done ? 'ok' : ''}">${done ? '✓' : n}</span>`;
}
function renderBrandKitCard() {
  const tl = state.thumbLab;
  const bk = getBrandKit();
  const opts = (sel, devaOnly) => THUMB_FONT_CATALOG.filter(f => !devaOnly || f.deva).map(f => `<option value="${escapeHtml(f.id)}" ${sel === f.id ? 'selected' : ''}>${escapeHtml(f.id)} — ${escapeHtml(f.note)}</option>`).join('');
  const body = `
    <div class="tlx-2col">
      <label class="tlx-lbl">Hindi font<select id="bkHindiFont" class="tlx-in">${opts(bk.hindiFont, true)}</select></label>
      <label class="tlx-lbl">English / numbers<select id="bkEnglishFont" class="tlx-in">${opts(bk.englishFont, false)}</select></label>
    </div>
    <div class="tlx-font-prev">
      <div style="font-family:'${escapeHtml(bk.hindiFont)}';font-weight:${fontMeta(bk.hindiFont).weight};color:${escapeHtml(bk.line1Color)}">असली प्रमाण</div>
      <div style="font-family:'${escapeHtml(bk.englishFont)}';font-weight:${fontMeta(bk.englishFont).weight};color:${escapeHtml(bk.line2Color)}">2300 YEARS OLD</div>
    </div>
    <div class="tlx-row tlx-wrap">
      <label class="tlx-color">Line 1 <input id="bkLine1Color" type="color" value="${escapeHtml(bk.line1Color)}"></label>
      <label class="tlx-color">Line 2 <input id="bkLine2Color" type="color" value="${escapeHtml(bk.line2Color)}"></label>
      <label class="tlx-check"><input id="bkSendFontFile" type="checkbox" ${bk.sendFontFile ? 'checked' : ''}> Send .ttf</label>
      <label class="tlx-check"><input id="bkEnabled" type="checkbox" ${bk.enabled ? 'checked' : ''}> Use brand font</label>
    </div>
    <div class="tlx-acts" style="--n:2">
      <button type="button" id="brandSaveBtn" class="tlx-btn pri">${tlxIco('check')}<span>Save font</span></button>
      <button type="button" id="brandDlFontBtn" class="tlx-btn">${tlxIco('download')}<span>Font files</span></button>
    </div>
    ${infoToggle('<ul><li>PC पर Bridge फ़ॉन्ट फ़ाइल खुद भेजता है</li><li>फ़ोन पर "Font files" से सेव करके ChatGPT में जोड़ें</li><li>Gemini को आपके फ़ॉन्ट की इमेज जाती है</li></ul>', 'फ़ॉन्ट कैसे जाता है')}`;
  return tlxAcc({ id: 'thumbBrandAcc', key: 'brandOpen', icon: 'type', title: 'Brand Font', status: bk.confirmed ? escapeHtml(bk.hindiFont) : 'Set once', ok: bk.confirmed, open: Boolean(tl.brandOpen || !bk.confirmed), body });
}
function renderRefLibraryCard(activeTitle, facts) {
  const tl = state.thumbLab;
  if (!REF_STATE.loaded) { loadRefLibrary().then(() => { if (state.activeTab === 'thumbnail') { const y = window.scrollY; renderAll(); window.scrollTo(0, y); } }); }
  const niches = [...new Set((state.refNiches?.length ? state.refNiches : REF_NICHES_DEFAULT).map(n => REF_NM[n] || n))];
  const filt = tl.refNicheFilter || '';
  const list = REF_STATE.list.filter(r => !filt || (r.niche || r.dna?.niche) === filt);
  const ranked = activeTitle && activeTitle !== 'Your Video Title' ? rankRefsForTopic(activeTitle, facts, tl).slice(0, 3) : [];
  const active = getActiveRef(tl);
  const pendingDna = REF_STATE.list.filter(r => !r.dna).length;
  const showLib = tl.refLibOpen || !REF_STATE.list.length;
  const card = (r, big = false) => `
    <div class="tlx-ref ${active?.id === r.id ? 'on' : ''}">
      <button type="button" data-ref-pick="${escapeHtml(r.id)}" class="ref-pick-btn" title="${escapeHtml(r.title || '')}">
        <img src="${dataUrlToBlobUrl(r.preview)}" alt="" loading="lazy" />
      </button>
      ${big ? '' : `<button type="button" data-ref-del="${escapeHtml(r.id)}" title="Delete" aria-label="Delete" class="ref-del-btn tlx-x">✕</button>`}
      <span class="tlx-ref-cap"><span>${escapeHtml(r.dna?.angle || r.niche || (r.source === 'auto' ? 'Auto' : 'Mine'))}</span><b>${r.outlier ? `${r.outlier}×` : r.views ? fmtCount(r.views) : ''}</b></span>
    </div>`;
  const body = `
    <div class="tlx-chips">
      <button type="button" id="refAutoPickBtn" class="tlx-chip ${tl.refId === 'auto' ? 'on' : ''}">${tlxIco('sparkles')}Auto-match</button>
      <button type="button" id="refNoneBtn" class="tlx-chip ${tl.refId === 'none' ? 'on' : ''}">Skip</button>
      <button type="button" id="refToggleLibBtn" class="tlx-chip ${showLib ? 'on' : ''}">${tlxIco('images')}Library</button>
    </div>
    ${active ? `
      <div class="tlx-ref-sel">
        <div class="tlx-ref-sel-img">${card(active, true)}</div>
        <div class="tlx-ref-sel-txt">
          <div class="tlx-strong">${tl.refId === 'auto' ? 'Auto-matched' : 'Selected'}</div>
          ${active.dna ? `<div>${escapeHtml(active.dna.recipe || active.dna.layout || '')}</div>` : `<button type="button" id="refAnalyzeOneBtn" data-ref-id="${escapeHtml(active.id)}" class="tlx-link">Analyze design</button>`}
          <button type="button" id="refClearBtn" class="tlx-link danger">Remove</button>
        </div>
      </div>` : ''}
    ${ranked.length ? `<div class="tlx-sub">Matching this topic</div><div class="tlx-grid3">${ranked.map(x => card(x.r, true)).join('')}</div>` : ''}
    ${showLib ? `
      <div class="tlx-sep"></div>
      <div class="tlx-row">
        <input id="refLinkIn" type="text" placeholder="YouTube video / channel link" class="tlx-in grow" />
        <button type="button" id="refAddLinkBtn" class="tlx-btn dark sq" title="Add" aria-label="Add">${tlxIco('plus')}</button>
        <label class="tlx-btn sq" title="Upload images" aria-label="Upload images">${tlxIco('image-plus')}<input id="refUploadIn" type="file" accept="image/*" multiple class="hidden" /></label>
      </div>
      <div class="tlx-chips">
        <button type="button" id="refAutoCollectBtn" class="tlx-chip on">${tlxIco('sparkles')}Collect viral</button>
        ${pendingDna ? `<button type="button" id="refAnalyzeBtn" class="tlx-chip">Analyze (${pendingDna})</button>` : ''}
        <label class="tlx-chip"><input id="refAutoWeeklyCb" type="checkbox" ${state.refAutoCollect !== false ? 'checked' : ''}> Weekly</label>
        ${REF_STATE.busy ? `<span class="tlx-busy">${escapeHtml(REF_STATE.busy)}</span>` : ''}
      </div>
      <div class="tlx-chips">
        ${['', ...niches].map(n => `<button type="button" data-ref-niche="${escapeHtml(n)}" class="ref-niche-pill tlx-chip ${filt === n ? 'on' : ''}">${n ? escapeHtml(n) : 'All'} · ${n ? REF_STATE.list.filter(r => (r.niche || r.dna?.niche) === n).length : REF_STATE.list.length}</button>`).join('')}
        <button type="button" id="refAddNicheBtn" class="tlx-chip">${tlxIco('plus')}Niche</button>
      </div>
      ${list.length ? `<div class="tlx-refgrid">${list.map(r => card(r)).join('')}</div>` : `<div class="tlx-empty">${REF_STATE.loaded ? 'No references yet' : 'Loading…'}</div>`}
      ${infoToggle('<ul><li>Competitors और आपकी niche के सबसे ज़्यादा चले thumbnails आते हैं</li><li>AI हर एक का डिज़ाइन पढ़कर सिर्फ़ आइडिया लेता है, कॉपी नहीं करता</li><li>कुछ भी अपने-आप delete नहीं होता</li></ul>', 'यह कैसे काम करता है')}` : ''}`;
  return tlxAcc({ id: 'thumbRefSection', key: 'refAccOpen', icon: 'layers', title: 'Design Reference', status: active ? 'Matched' : tl.refId === 'none' ? 'Off' : `${REF_STATE.list.length} saved`, ok: Boolean(active), open: Boolean(tl.refAccOpen || tl.refLibOpen), body });
}
async function refUiRun(label, fn) {
  REF_STATE.busy = label;
  const rerender = () => { if (state.activeTab === 'thumbnail') { const y = window.scrollY; renderAll(); window.scrollTo(0, y); } };
  rerender();
  try { return await fn(); } catch (e) { showToast(`❌ ${e.message || e}`, 'error'); } finally { REF_STATE.busy = ''; rerender(); }
}
function bindRefAndBrandEvents() {
  const tl = state.thumbLab;
  const rerender = () => { const y = window.scrollY; renderAll(); window.scrollTo(0, y); };
  const setBk = (patch) => { state.brandKit = { ...getBrandKit(), ...patch }; saveState(); };
  document.getElementById('brandEditBtn')?.addEventListener('click', () => { tl.brandOpen = true; rerender(); });
  [['bkHindiFont', 'hindiFont'], ['bkEnglishFont', 'englishFont'], ['bkLine1Color', 'line1Color'], ['bkLine2Color', 'line2Color']].forEach(([id, key]) => {
    document.getElementById(id)?.addEventListener('change', (e) => { setBk({ [key]: e.target.value }); warmBrandFonts(); rerender(); });
  });
  document.getElementById('bkSendFontFile')?.addEventListener('change', (e) => setBk({ sendFontFile: e.target.checked }));
  document.getElementById('bkEnabled')?.addEventListener('change', (e) => { setBk({ enabled: e.target.checked }); rerender(); });
  document.getElementById('brandSaveBtn')?.addEventListener('click', () => { setBk({ confirmed: true }); tl.brandOpen = false; warmBrandFonts(); showToast('✅ Brand font saved'); rerender(); });
  document.getElementById('brandDlFontBtn')?.addEventListener('click', async () => {
    const files = await getBrandFontFiles();
    if (!files.length) { showToast('Font file not found (offline?)', 'error'); return; }
    files.forEach((f, i) => setTimeout(() => { const a = document.createElement('a'); a.href = f.dataUrl; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); }, i * 400));
  });

  document.querySelectorAll('.ref-pick-btn').forEach(b => b.addEventListener('click', () => {
    const id = b.getAttribute('data-ref-pick');
    tl.refId = tl.refId === id ? '' : id;
    saveState(); getRefFull(id); rerender();
  }));
  document.querySelectorAll('.ref-del-btn').forEach(b => b.addEventListener('click', async (e) => {
    e.stopPropagation();
    await deleteRefs([b.getAttribute('data-ref-del')]);
    showToast('Reference removed'); rerender();
  }));
  document.getElementById('refNoneBtn')?.addEventListener('click', () => { tl.refId = tl.refId === 'none' ? '' : 'none'; saveState(); rerender(); });
  document.getElementById('refClearBtn')?.addEventListener('click', () => { tl.refId = ''; saveState(); rerender(); });
  document.getElementById('refAutoPickBtn')?.addEventListener('click', () => { tl.refId = 'auto'; saveState(); const r = getActiveRef(tl); if (r) getRefFull(r.id); rerender(); });
  document.getElementById('refToggleLibBtn')?.addEventListener('click', () => { tl.refLibOpen = !(tl.refLibOpen || !REF_STATE.list.length); rerender(); });
  document.querySelectorAll('.ref-niche-pill').forEach(b => b.addEventListener('click', () => { tl.refNicheFilter = b.getAttribute('data-ref-niche') || ''; rerender(); }));
  document.getElementById('refAddNicheBtn')?.addEventListener('click', () => {
    const n = (prompt('नई niche का नाम') || '').trim().slice(0, 30);
    if (!n) return;
    state.refNiches = [...new Set([...(state.refNiches?.length ? state.refNiches : REF_NICHES_DEFAULT), n])];
    saveState(); rerender();
  });
  document.getElementById('refAutoWeeklyCb')?.addEventListener('change', (e) => { state.refAutoCollect = e.target.checked; saveState(); });
  document.getElementById('refUploadIn')?.addEventListener('change', (e) => {
    const files = [...(e.target.files || [])];
    refUiRun('Saving…', async () => {
      const n = await addUploadedRefs(files, tl.refNicheFilter || '');
      showToast(`✅ ${n} reference save`);
      if (n) analyzePendingRefs({ silent: true }).then(() => { if (state.activeTab === 'thumbnail') rerender(); });
    });
  });
  document.getElementById('refAddLinkBtn')?.addEventListener('click', () => {
    const txt = document.getElementById('refLinkIn')?.value || '';
    const vids = parseYtVideoIds(txt);
    const chLinks = txt.split(/\s+/).filter(t => /youtube\.com\/(@|channel\/|c\/)|^@\w/.test(t) && !/watch\?v=|shorts\//.test(t));
    if (!vids.length && !chLinks.length) { showToast('Enter a YouTube link', 'info'); return; }
    refUiRun('Fetching thumbnails…', async () => {
      let added = 0, failed = 0;
      if (vids.length) { const r = await addYoutubeRefs(vids, { niche: tl.refNicheFilter || '' }); added += r.added; failed += r.failed; }
      for (const ch of chLinks.slice(0, 3)) {
        if (!hasYtAccess()) { showToast('Connect YouTube or add API key', 'info'); break; }
        const top = await channelOutlierVideos(ch, 6);
        const r = await addYoutubeRefs(top.map(v => v.id), { niche: tl.refNicheFilter || '', meta: Object.fromEntries(top.map(v => [v.id, v])) });
        added += r.added; failed += r.failed;
      }
      showToast(added ? `✅ ${added} thumbnails save${failed ? ` · ${failed} failed` : ''}` : failed ? 'Image failed — start PC Engine or upload' : 'Already in library', added ? 'success' : 'info');
      const inp = document.getElementById('refLinkIn'); if (inp) inp.value = '';
      if (added) analyzePendingRefs({ silent: true }).then(() => { if (state.activeTab === 'thumbnail') rerender(); });
    });
  });
  document.getElementById('refAutoCollectBtn')?.addEventListener('click', () => refUiRun('Collecting viral thumbnails…', () => autoCollectRefs()));
  document.getElementById('refAnalyzeBtn')?.addEventListener('click', () => refUiRun('Analyzing…', () => analyzePendingRefs()));
  document.getElementById('refAnalyzeOneBtn')?.addEventListener('click', (e) => refUiRun('Analyzing…', () => analyzePendingRefs({ ids: [e.target.getAttribute('data-ref-id')] })));
  const act = getActiveRef(tl); if (act) getRefFull(act.id);
  warmBrandFonts();
}

function renderThumbnailView() {
  if (typeof thumbFreshCheck === 'function' && thumbFreshCheck(state.thumbLab)) { try { saveState(); } catch (e) {} }
  const v = getSelectedVideo() || { id: 'custom_thumb', title: state.thumbLab.manualTitle || state.thumbLab.docName || '', ctr: 0, views: 0, duration: '00:00', thumbBg: 'from-zinc-900 to-stone-800', thumbTextOld: 'NONE', thumbTextNew: 'NEW', transcript: '', description: '' };
  const tl = state.thumbLab;
  const activeTitle = tl.inputMode === 'video' ? v.title : ((tl.linkSource && thumbLinkVideoId(tl.manualTitle) === tl.linkSource.id && tl.linkSource.title) || tl.manualTitle || tl.docName || 'Your Video Title');
  const fmtObj = YT_THUMB_FORMATS_DB[tl.formatId] || YT_THUMB_FORMATS_DB.documentary;
  const activeSub = fmtObj.subStyles.find(s => s.id === tl.subStyleId) || fmtObj.subStyles[0];
  const activeConcept = (tl.concepts && tl.concepts[tl.selectedConceptIdx || 0]) || null;
  const effectiveIntent = getEffectiveThumbIntent(activeTitle, tl.docText || v.transcript || '', tl);
  const hpVar = (tl.variants || []).find(x => x.id === tl.activeVar) || (tl.variants || [])[0] || null, hp = getThumbHostPick(tl, null, hpVar);
  const hpUse = {}; (tl.variants || []).forEach(x => { const d = getThumbHostPick(tl, null, x).photo; if (d) (hpUse[d] = hpUse[d] || []).push(x.id); }); // which design uses which of his photos
  const faceMine = thumbFaceOwn(tl);
  const bank = tl.hostBank || [];
  const wikiSel = tl.selectedWikiUrls || [];
  const hasConcepts = Boolean(tl.concepts?.length);
  const L = ['A', 'B', 'C'];
  const seg = (on) => on ? 'on' : '';

  // ---------- Not found: each one gets its own image prompt, its own upload, or goes to the AI in the final prompt ----------
  const missHtml = (tl.photoMissing || []).length ? `
    <div class="tlx-miss">
      <div class="tlx-sub">Photo not found</div>
      ${tl.photoMissing.map((m, i) => `
        <div class="tlx-miss-row">
          <span class="tlx-miss-name">${escapeHtml(m.label && m.label !== m.name ? `${m.label} · ${m.name}` : m.name)}</span>
          ${m.living ? '' : `<button type="button" data-miss-copy="${i}" class="miss-copy-btn tlx-btn sq sm" title="Copy image prompt" aria-label="Copy image prompt">${tlxIco('copy')}</button>`}
          <label class="tlx-btn sq sm" title="Add its photo" aria-label="Add its photo">${tlxIco('image-plus')}<input type="file" accept="image/*" data-miss-add="${i}" class="miss-add-in hidden" /></label>
          ${m.living ? '' : `<button type="button" data-ai-make="${i}" class="ai-make-btn tlx-chip ${m.ai === true ? 'on' : ''}" title="AI reconstruction (off: real source only)" aria-label="AI reconstruction">${tlxIco('sparkles')}AI</button>`}
          <button type="button" data-miss-del="${i}" class="miss-del-btn tlx-btn sq sm" title="Remove" aria-label="Remove">${tlxIco('x')}</button>
        </div>`).join('')}
      ${infoToggle('<ul><li>Copy: सिर्फ़ इसी की हाइपर-रियलिस्टिक इमेज बनाने का प्रॉम्प्ट</li><li>बनी इमेज यहीं जोड़ें</li><li>AI बंद (शुरू में): सिर्फ़ असली स्रोत (प्रतिमा, शिलालेख, स्थल) से दिखेगा, नहीं तो छोड़ा जाएगा</li><li>AI चालू: ChatGPT इसका कलात्मक पुनर्निर्माण बनाएगा (असली फ़ोटो जैसा दावा नहीं)</li><li>आज के जीवित व्यक्ति का चेहरा AI से नहीं बनता, असली फ़ोटो जोड़ें</li></ul>', 'Help')}
    </div>` : '';
  const sense = thumbSense(tl, activeTitle);
  const topicCard = thumbTopicCard(tl);
  const showOpp = hasConcepts && !tl.opponentPhoto && tl.debatePhotoMode !== 'symbolic' && thumbOppWanted(tl);
  const planHtml = hasConcepts ? `
    <div id="thumbPlanBox" class="tlx-brief">
      ${sense ? `<div class="tlx-layer"><b>Mood</b><span>${escapeHtml(sense.mood || effectiveIntent.label)}</span></div>
      <div class="tlx-layer"><b>Topic</b><span>${escapeHtml(sense.understood)}</span></div>` : `<div class="tlx-layer"><b>Mood</b><span>${escapeHtml(effectiveIntent.label)}</span></div>`}
      ${showOpp ? `<label class="tlx-lbl">2nd person<input id="tlOpponentLookIn" type="text" value="${escapeHtml(tl.opponentAiPrompt || '')}" placeholder="${escapeHtml(thumbOpponentLook({ ...tl, opponentAiPrompt: '' }, sense?.title))}" class="tlx-in" /></label>` : ''}
    </div>
    ${missHtml}` : '';

  // ---------- Assets: Face ----------
  const faceBody = `
    <div class="tlx-row tlx-wrap">
      ${bank.length ? '' : `<label class="tlx-btn">${tlxIco('upload-cloud')}<span>${tl.hostPhoto ? 'Change photo' : 'My photo'}</span><input id="tlHostPhotoInput" type="file" accept="image/*" class="hidden" /></label>`}
      <label class="tlx-btn pri">${tlxIco('image-plus')}<span>Add expressions${bank.length ? ` (${bank.length})` : ''}</span><input id="tlHostBankInput" type="file" accept="image/*" multiple class="hidden" /></label>
      <button type="button" id="dlFontSpecBtn" class="tlx-btn sq" title="Font blueprint" aria-label="Font blueprint">${tlxIco('download')}</button>
    </div>
    ${bank.filter(b => b.tag !== 'chart').length ? `
      <div class="tlx-note">
        <span class="${hp.pinned ? 'tlx-accent' : 'tlx-okc'}"${hp.why ? ` title="${escapeHtml(hp.why)}"` : ''}>${hpVar ? `${hpVar.id} · ` : ''}${hp.pinned ? 'Pinned by you' : `Auto${hp.why ? `: ${escapeHtml(hp.why)}` : ''}`}</span>
        <span class="grow"></span>
        ${hp.total > 1 ? `<button type="button" id="faceRepickBtn" class="tlx-chip">${tlxIco('refresh-cw')}Re-pick</button>` : ''}
        ${hp.pinned || (faceMine && (tl.repickBy?.[hpVar?.id] || (tl.expressionOverride || 'auto') !== 'auto')) ? `<button type="button" id="faceAutoBtn" class="tlx-chip">${tlxIco('sparkles')}Auto</button>` : ''}
      </div>
      <div class="tlx-chips">
        ${[['auto', 'Auto']].concat(Object.entries(THUMB_BANK_TAGS).filter(([k]) => !['chart', 'auto'].includes(k))).map(([k, lbl]) => `<button type="button" data-expr="${k}" class="expr-pill tlx-chip ${(faceMine ? tl.expressionOverride || 'auto' : 'auto') === k ? 'on' : ''}">${escapeHtml(lbl)}</button>`).join('')}
      </div>` : ''}
    ${bank.length ? `
      <div class="tlx-bank">
        ${bank.map((b, i) => { const use = hp.photo === b.dataUrl, by = hpUse[b.dataUrl] || []; return `
          <div class="tlx-bank-it">
            <div data-bank-pin="${i}" class="bank-pin tlx-bank-img ${use ? 'on' : ''}">
              <img src="${escapeHtml(sanitizeImageUrl(b.dataUrl) || '')}" alt="" loading="lazy" />
              ${by.length ? `<span class="tlx-bank-use">${by.join(' ')}</span>` : ''}
              <button type="button" data-bank-del="${i}" class="bank-del-btn tlx-x" aria-label="Delete">✕</button>
            </div>
            <select data-bank-tag="${i}" class="bank-tag-sel tlx-in xs">${Object.entries(THUMB_BANK_TAGS).map(([k, lbl]) => `<option value="${k}" ${b.tag === k ? 'selected' : ''}>${escapeHtml(lbl)}</option>`).join('')}</select>
          </div>`; }).join('')}
      </div>` : (hp.photo ? `
      <div class="tlx-row">
        <div class="tlx-face1"><img src="${escapeHtml(sanitizeImageUrl(hp.photo) || '')}" alt="" /><button type="button" id="tlClearHostPhotoBtn" class="tlx-x" aria-label="Remove">✕</button></div>
        <span class="tlx-okc tlx-strong">Face ready</span>
      </div>` : '')}
    ${thumbOppWanted(tl) ? `
      <div class="tlx-sep"></div>
      <div class="tlx-sub">2-person split</div>
      <div class="tlx-seg">
        ${[['both', 'Both photos'], ['my_plus_ai', 'Me + AI'], ['symbolic', 'Symbolic VS']].map(([k, l]) => `<button type="button" data-debate-mode="${k}" class="debate-mode-btn ${seg(tl.debatePhotoMode === k)}">${l}</button>`).join('')}
      </div>
      ${tl.debatePhotoMode === 'both' ? `<label class="tlx-btn">${tlxIco('image-plus')}<span>${tl.opponentPhoto ? '2nd person added' : '2nd person photo'}</span><input id="tlOpponentPhotoInput" type="file" accept="image/*" class="hidden" /></label>`
        : tl.debatePhotoMode === 'my_plus_ai' ? `<input id="tlOpponentAiPromptInput" type="text" value="${escapeHtml(tl.opponentAiPrompt || '')}" placeholder="2nd person (AI) description" class="tlx-in" />` : ''}` : ''}`;

  // ---------- Assets: Photos ----------
  // which photos go into the design on screen (his own: always; found ones: as many as this layout shows)
  const goVar = (tl.variants || []).find(x => x.id === tl.activeVar) || (tl.variants || [])[0] || null;
  const goSet = goVar && wikiSel.length ? new Set(thumbPhotosFor(tl, goVar)) : null;
  const photoBody = `
    <div class="tlx-row">
      <input id="wikiSearchInput" type="text" value="${escapeHtml(tl.wikiQuery || '')}" placeholder="e.g. Buddha, Ashoka" class="tlx-in grow" />
      <button type="button" id="wikiSearchBtn" class="tlx-btn pri sq" title="Search" aria-label="Search">${tlxIco('search')}</button>
      <label class="tlx-btn sq" title="Add my photo" aria-label="Add my photo">${tlxIco('image-plus')}<input id="tlOwnPhotoInput" type="file" accept="image/*" multiple class="hidden" /></label>
    </div>
    <div class="tlx-chips">
      ${[['all', 'All'], ['sculpture', 'Sculpture'], ['portrait', 'Person'], ['monument', 'Monument'], ['manuscript', 'Text / Proof'], ['scene', 'Scene']].map(([ck, cl]) => `<button type="button" data-photo-cat="${ck}" class="photo-cat-pill tlx-chip ${(tl.photoCategory || 'all') === ck ? 'on' : ''}">${cl}</button>`).join('')}
    </div>
    ${tl.photoSearchStatus ? `<div class="tlx-meta">Query: ${escapeHtml(tl.photoSearchStatus)}</div>` : ''}
    ${!hasConcepts ? missHtml : ''}
    ${tl.personSceneContext?.secondPersonName ? `<div class="tlx-meta">Scene: ${escapeHtml(String(tl.personSceneContext.mode || '').replace(/_/g, ' '))} · ${escapeHtml(tl.personSceneContext.secondPersonName)}</div>` : ''}
    ${wikiSel.length ? `
      <div class="tlx-sub tlx-row"><span class="grow">${goSet ? `Using ${goSet.size} of ${wikiSel.length} in ${goVar.id}` : `Attached · ${wikiSel.length}`}</span><button type="button" id="tlClearWikiBtn" class="tlx-link danger">Clear</button></div>
      <div class="tlx-thumbs">
        ${wikiSel.map((u, idx) => { const r = thumbPhotoRole(tl, u); const rl = { topic: 'Topic / proof', me: 'Me', target: 'Target' }[r]; return `<div class="tlx-thumb on ${r === 'topic' ? '' : 'role-' + r} ${goSet && !goSet.has(u) ? 'rest' : ''}"${goSet && !goSet.has(u) ? ' title="Not needed in this layout"' : ''}><img src="${escapeHtml(tl.wikiDataUrlCache?.[u] || (tl.wikiImages || []).find(w => w.url === u)?.thumb || u)}" alt="" loading="lazy" /><button type="button" data-wiki-remove-url="${idx}" class="wiki-remove-url-btn tlx-x" aria-label="Remove">✕</button><button type="button" data-photo-role="${idx}" class="photo-role-btn tlx-role" title="${rl} (tap to change)" aria-label="${rl}">${tlxIco(r === 'me' ? 'user-round' : r === 'target' ? 'crosshair' : 'image')}</button></div>`; }).join('')}
      </div>
      ${wikiSel.map((u, idx) => { if (thumbPhotoRole(tl, u) !== 'target') return ''; const o = tl.oppInfo?.[u] || {}; return `
      <div class="tlx-row"><span class="tlx-meta">${tlxIco('crosshair')}</span><input data-target-name="${idx}" type="text" value="${escapeHtml(o.name || '')}" placeholder="Target name (creator / channel)" class="target-name-in tlx-in grow" /><button type="button" data-target-find="${idx}" class="target-find-btn tlx-btn sq" title="Find on YouTube" aria-label="Find on YouTube">${tlxIco('search')}</button></div>
      ${o.channel ? `<div class="tlx-meta">YouTube: ${escapeHtml(o.channel)}${o.subs ? ` · ${escapeHtml(o.subs)} subs` : ''}</div>` : o.checked ? '<div class="tlx-meta">YouTube पर यह चैनल नहीं मिला</div>' : ''}`; }).join('')}
      ${infoToggle('<ul><li>AI हर लेआउट के लिए खुद तय करता है कि ढूँढी हुई फ़ोटो में से कितनी और कौन सी दिखेंगी; धुंधली फ़ोटो इस थंबनेल में नहीं जातीं।</li><li>आपकी अपनी फ़ोटो (अपलोड की हुई, या नीचे ग्रिड से हाथ से चुनी) हमेशा जाती हैं।</li><li>Creative Commons / फ़्री फ़ोटो पहले चुनी जाती हैं; © वाली तभी, जब फ़्री न मिले।</li></ul>', 'Photo count')}
      ${infoToggle('<ul><li>हर फ़ोटो के कोने वाला बटन दबाकर बताएँ: टॉपिक/सबूत, मैं, या टारगेट।</li><li>टारगेट = जिस क्रिएटर, चैनल या लोगो पर वीडियो है। वह थंबनेल में बड़ा और साफ़, आपके सामने आता है।</li><li>✨ Create आपकी फ़ोटो खुद पहचानता है; आपका चुना हुआ हमेशा चलता है।</li><li>टारगेट का नाम लिखें और 🔍 दबाएँ: YouTube पर चैनल ढूँढता है।</li></ul>', 'Photo roles')}` : ''}
    ${(tl.wikiImages || []).length ? `
      ${(tl.wikiImages || []).some(w => w.fromDoc) ? `<div class="tlx-meta">${tlxIco('file-text')}${(tl.wikiImages || []).filter(w => w.fromDoc).length} from your file · tap to pick</div>` : ''}
      <div class="tlx-photogrid">
        ${tl.wikiImages.map((img, i) => { const s = wikiSel.includes(img.url); return `
          <button type="button" data-wiki-toggle="${i}" class="wiki-pick-btn tlx-photo ${s ? 'on' : ''}" title="${escapeHtml(img.title)} (${escapeHtml([img.source || 'Free', img.lic].filter(Boolean).join(' · '))})">
            <img src="${escapeHtml(img.thumb)}" alt="" loading="lazy" />
            <span class="tlx-photo-tick">${s ? '✓' : '+'}</span>${img.free === false ? '<span class="tlx-photo-c" title="Not a free licence">©</span>' : ''}
            ${img.subject && (img.fromDoc || (tl.photoSubjects || []).length > 1) ? `<span class="tlx-photo-cap">${escapeHtml(img.subject)}</span>` : ''}
          </button>`; }).join('')}
      </div>
      ${thumbPhotoCredits(tl) ? `<button type="button" id="tlPhotoCreditsBtn" class="tlx-link" title="For the video description">${tlxIco('copyright')}Copy photo credits</button>` : ''}
      <button type="button" id="dlRefSheetBtn" class="tlx-link">${tlxIco('download')}Reference sheet (PNG)</button>` : ''}
    <details class="tlx-mini">
      <summary>Photo API keys</summary>
      <div class="tlx-row tlx-wrap">
        <input id="tlPixabayKeyIn" type="password" value="${escapeHtml(tl.pixabayKey || '')}" placeholder="Pixabay key" class="tlx-in grow" autocomplete="off" />
        <input id="tlPexelsKeyIn" type="password" value="${escapeHtml(tl.pexelsKey || '')}" placeholder="Pexels key" class="tlx-in grow" autocomplete="off" />
        <button type="button" id="savePhotoKeysBtn" class="tlx-btn dark">Save</button>
      </div>
    </details>`;

  // ---------- Prompt & Send (active variant A/B/C) ----------
  const studio = (() => {
    if (!tl.variants?.length) return '';
    const vr = tl.variants.find(x => x.id === tl.activeVar) || tl.variants[0];
    const genImg = sanitizeImageUrl(tl.generatedImages?.[vr.id] || '');
    const fontFam = getThumbFontName(tl).replace(' Bold', '').split('/')[0].trim();
    if (!genImg && !BP_CACHE[vr.id]) { try { vr.prompt = buildVariantPromptFromData(vr, activeTitle, tl.docText || v.transcript || '', tl.detected || {}, tl); } catch (e) {} }
    const bpFam = thumbLayoutPick(tl, vr.id);
    const prevPng = genImg ? '' : bpFam === 'off' ? renderFontBlueprintDataUrl(`${vr.hook1} | ${vr.hook2}`, fontFam, tl.lineMode || '2line') : renderLayoutBlueprintDataUrl(vr, tl);
    const words = `${vr.hook1 || ''} ${vr.hook2 || ''}`.trim().split(/\s+/).filter(Boolean).length;
    const ready = thumbFinalReady(vr, activeTitle, tl);
    const extActive = typeof document !== 'undefined' && document.documentElement?.dataset?.ssiroBridge === '1';
    return `
      <section id="thumbStudioSection" class="tlx-card">
        <div class="tlx-head">
          <h3>${tlxIco('wand-sparkles')}Final Prompt</h3>
          ${EXE_AI ? `<button type="button" class="tlx-pill ok" data-ai-dock title="Show / hide ChatGPT and Gemini" aria-label="Show / hide ChatGPT and Gemini">${tlxIco('panel-right')}In app</button>` : `<span class="tlx-pill ${extActive || IS_EXE ? 'ok' : ''}"${IS_EXE ? ' title="ChatGPT / Gemini open in your Chrome"' : ''}>${IS_EXE ? 'Via Chrome' : extActive ? 'Bridge on' : 'Bridge off'}</span>`}
        </div>
        <div class="tlx-seg tlx-vtabs">
          ${tl.variants.map(x => `<button type="button" data-var="${x.id}" class="tl-var-tab ${seg(x.id === vr.id)}">${x.id}${tl.generatedImages?.[x.id] ? ' ✓' : ''}</button>`).join('')}
        </div>
        ${genImg ? `
          <div class="tlx-prev gen">
            <img src="${escapeHtml(genImg)}" alt="Variant ${vr.id}" />
            <div class="tlx-prev-bar">
              <button type="button" data-use-gen="${vr.id}" class="use-gen-slot-btn tlx-chip on">${tlxIco('check')}Use in slot ${vr.id}</button>
              <a href="${escapeHtml(genImg)}" download="ssiro_thumb_${vr.id}.png" class="tlx-chip">${tlxIco('download')}Save</a>
            </div>
          </div>` : `
          <div class="tlx-prev bp">
            <img id="tlBlueprintImg" src="${escapeHtml(prevPng || '')}" alt="Layout blueprint ${vr.id}" />
            ${bpFam === 'off' ? '' : `<div class="tlx-prev-bar">
              <button type="button" data-bp-copy="${vr.id}" class="bp-copy-btn tlx-chip" title="Copy blueprint image" aria-label="Copy blueprint image">${tlxIco('copy')}</button>
              <button type="button" data-bp-save="${vr.id}" class="bp-save-btn tlx-chip" title="Download blueprint PNG" aria-label="Download blueprint PNG">${tlxIco('download')}</button>
            </div>`}
          </div>
          <div class="tlx-bp-pick" role="group" aria-label="Layout">
            ${bpFamiliesFor(tl).map(([k, l]) => `<button type="button" data-bp-pick="${vr.id}:${k}" class="bp-pick-btn tlx-chip ${bpFam === k ? 'on' : ''} ${bpFam === 'auto' && k === tl.bpLocks?.[vr.id]?.layout?.family ? 'is-auto' : ''}">${l}</button>`).join('')}
          </div>
          ${BP_CACHE[vr.id]?.plateCan ? `<div class="tlx-row"><button type="button" data-plate="${vr.id}" class="tl-plate-btn tlx-chip ${BP_CACHE[vr.id].plates?.length ? 'on' : ''}" aria-pressed="${Boolean(BP_CACHE[vr.id].plates?.length)}" title="The app itself puts the real photo in">${tlxIco('image')}Real photo by app</button></div>` : ''}
          ${infoToggle('<ul><li>Real photo by app: ChatGPT / Gemini उस जगह को गुलाबी छोड़ते हैं और ऐप वहाँ असली फ़ोटो खुद लगाता है, इसलिए मूर्ति बदल नहीं सकती। Auto में तीन में से एक डिज़ाइन ऐसे बनता है; हर डिज़ाइन में चालू या बंद कर सकते हैं</li><li>Auto: टॉपिक समानता, तुलना, नकल, प्रमाण या रहस्य का है, यह समझकर लेआउट चुनता है; A, B, C तीनों अलग</li><li>आपकी जगह, नज़र और हाथ भी लेआउट के साथ तय होते हैं</li><li>काले डिब्बे जगह बताते हैं, नीली लिखावट निर्देश; थंबनेल में ये नहीं छपते</li><li>ब्लूप्रिंट ChatGPT / Gemini को अपने-आप साथ जाता है; Off पर नहीं जाता</li><li>Refine (ब्रश): पहली इमेज में चेहरा, हाथ या रंग बिगड़े तो दबाएँ और कॉपी हुआ प्रॉम्प्ट उसी चैट में पेस्ट करें</li></ul>', 'Layout और Refine')}
`}
        <div class="tlx-2col">
          <label class="tlx-lbl">Line 1<input data-edit-hook="${vr.id}:hook1" type="text" value="${escapeHtml(vr.hook1 || '')}" class="edit-hook-in tlx-in tlx-strong" /></label>
          <label class="tlx-lbl">Line 2<input data-edit-hook="${vr.id}:hook2" type="text" value="${escapeHtml(vr.hook2 || '')}" class="edit-hook-in tlx-in tlx-strong tlx-accent" /></label>
        </div>
        <div id="tlWordWarn" class="tlx-warn ${words > 6 ? '' : 'hidden'}">6 से ज़्यादा शब्द: फ़ोन पर छोटे दिखेंगे</div>
        ${thumbHeadlineMissing(tl, vr) ? `<div class="tlx-warn" id="tlNoHead">${escapeHtml(thumbHeadlineMissing(tl, vr))}</div>
        <button type="button" class="tl-write-heads tlx-btn pri tlx-full">${tlxIco('sparkles')}<span>Write headlines</span></button>` : ''}
        ${(() => { const p = thumbTitlesFor(tl, vr); if (!p) return ''; return `<div class="tlx-sub tlx-row"><span class="grow">Video title for ${vr.id}</span><button type="button" class="tl-write-heads tlx-btn sq sm" title="New headlines and titles" aria-label="New headlines and titles">${tlxIco('refresh-cw')}</button></div>
        <div class="seo-tv" role="group" aria-label="Video title">${p.titles.map((x, i) => `<button type="button" class="seo-tv-opt tl-copy-title${i === p.best ? ' is-best' : ''}" data-tl-title="${escapeHtml(x.title)}" title="Copy"><span class="seo-tv-head"><span class="seo-tv-tag">${escapeHtml(SEO_TITLE_STYLES.find(s => s.id === x.style)?.en || '')}</span>${i === p.best ? '<span class="seo-tv-best" title="AI की पसंद">★ AI</span>' : ''}<span class="seo-tv-len">${x.title.length}</span>${tlxIco('copy')}</span><span class="seo-tv-txt">${escapeHtml(x.title)}</span></button>`).join('')}${p.why ? `<div class="seo-tv-why">★ ${escapeHtml(p.why)}</div>` : ''}</div>`; })()}
        <div class="tlx-seg">
          ${[['hindi', 'Hindi'], ['hinglish', 'Hinglish'], ['english', 'English']].map(([lk, ll]) => `<button type="button" data-var-lang="${vr.id}:${lk}" class="var-lang-btn ${seg((vr.activeLang || 'hindi') === lk)}">${ll}</button>`).join('')}
        </div>
        <div class="tlx-stat">
          <span title="Concept">${tlxIco('layers')}<b>${escapeHtml((tl.concepts || []).find(x => x.layoutId === vr.layoutId)?.title || '–')}</b></span>
          <span title="Images going" class="ok">${tlxIco('images')}<b>${thumbSendImages(tl, vr).length}</b></span>
          ${(tl.photoMissing || []).some(m => m.ai === true) ? `<span title="AI reconstruction">${tlxIco('sparkles')}<b>${Math.min(2, (tl.photoMissing || []).filter(m => m.ai === true).length)}</b></span>` : ''}
        </div>
        ${EXE_AI ? `<div class="tlx-run3" role="group" aria-label="Send all designs">
          ${['chatgpt', 'gemini'].map(t => `<button type="button" data-run-all="${t}" class="tlx-btn tlx-brand ${t === 'chatgpt' ? 'tlx-gpt' : ''}" title="Send all ${tl.variants.length} designs to ${aiDockName(t)}" aria-label="Send all ${tl.variants.length} designs to ${aiDockName(t)}">${t === 'chatgpt' ? TLX_GPT_SVG : TLX_GEMINI_SVG('all')}<b>${tl.variants.map(x => x.id).join(' ')}</b></button>`).join('')}
        </div>
        ${infoToggle('<ul><li>एक क्लिक में तीनों डिज़ाइन जाते हैं: हर एक अपनी अलग चैट में, अपने prompt, फ़ोटो और ब्लूप्रिंट के साथ</li><li>एक तस्वीर बनने के बाद ही अगली भेजी जाती है, इसलिए वे मिलती नहीं</li><li>पैनल बंद करने पर अगली रुक जाती है, खोलने पर चलती है</li></ul>', 'Send all कैसे चलता है')}` : ''}
        <button type="button" data-final-var="${vr.id}" class="final-prompt-btn tlx-btn ${ready ? '' : 'pri tlx-cta'} tlx-full">${tlxIco(ready ? 'check' : 'wand-sparkles')}<span>${ready ? 'Final ready · Rebuild' : tl.finals?.[vr.id] ? 'Update Final Prompt' : 'Final Prompt'}</span></button>
        ${ready ? `<div class="tlx-acts tlx-ico-acts" style="--n:4">
          <button type="button" data-copy-var="${vr.id}" class="copy-var-btn tlx-btn" title="Copy prompt" aria-label="Copy prompt">${tlxIco('copy')}</button>
          <button type="button" data-bridge-var="gemini:${vr.id}" class="bridge-var-btn tlx-btn tlx-brand" title="Send to Gemini" aria-label="Send to Gemini">${TLX_GEMINI_SVG(vr.id)}</button>
          <button type="button" data-bridge-var="chatgpt:${vr.id}" class="bridge-var-btn tlx-btn tlx-brand tlx-gpt" title="Send to ChatGPT" aria-label="Send to ChatGPT">${TLX_GPT_SVG}</button>
          <button type="button" data-refine-var="${vr.id}" class="refine-var-btn tlx-btn" title="Copy Refine prompt (face, hands, colours)" aria-label="Copy Refine prompt">${tlxIco('brush')}</button>
        </div>
        <details class="tlx-mini">
          <summary>Full prompt · ${escapeHtml(fontFam)} · ${escapeHtml(tl.sizeRatio)}</summary>
          <pre id="varPromptText_${vr.id}" class="tlx-pre">${escapeHtml(vr.prompt || '')}</pre>
        </details>` : ''}
      </section>`;
  })();

  // ---------- Test slots ----------
  const winner = Number.isInteger(tl.winnerSlot) ? tl.winnerSlot : -1;
  const slotsHtml = L.map((ltr, idx) => {
    const src = sanitizeImageUrl((tl.slots || [])[idx]);
    const isWin = winner === idx && !!src;
    const role = tl.slotFrom?.[idx] ? aiDockName(tl.slotFrom[idx]) : idx === 0 && (tl.handoffVideoId || src) ? 'Current' : 'New';
    const ahead = ((tl.slotFuture || {})[idx] || []).length;
    const hist = ((tl.slotHistory || {})[idx] || []).length;
    return `
      <div class="tlx-slot ${isWin ? 'win' : ''}">
        <div class="tlx-slot-top"><b>${ltr}</b><span>${role}</span>${isWin ? tlxPill('Winner', true) : ''}</div>
        <label class="tlx-slot-img">
          ${src ? `<img src="${escapeHtml(src)}" alt="Slot ${ltr}" /><div class="arena-xray-overlay hidden">${renderXrayScanOverlayHtml(`X-RAY SLOT ${ltr}...`)}</div>`
                : `<span class="tlx-slot-empty">${tlxIco('image-plus')}<span>Add ${ltr}</span></span>`}
          <input data-slot-upload="${idx}" type="file" accept="image/*" class="slot-upload-input hidden" />
        </label>
        <div class="tlx-acts tlx-ico-acts" style="--n:${2 + (hist ? 1 : 0) + (ahead ? 1 : 0)}">
          <button type="button" data-pick-winner="${idx}" class="pick-winner-btn tlx-btn ${isWin ? 'ok' : ''}" title="Pick as winner" aria-label="Pick slot ${ltr} as winner">${tlxIco('trophy')}</button>
          ${hist ? `<button type="button" data-undo-slot="${idx}" class="undo-slot-btn tlx-btn" title="Undo: previous version (${hist})" aria-label="Previous version of slot ${ltr}">${tlxIco('undo-2')}</button>` : ''}
          ${ahead ? `<button type="button" data-redo-slot="${idx}" class="undo-slot-btn tlx-btn" title="Redo: next version (${ahead})" aria-label="Next version of slot ${ltr}">${tlxIco('redo-2')}</button>` : ''}
          <button type="button" data-paste-slot="${idx}" class="paste-slot-btn tlx-btn" title="Paste image" aria-label="Paste image">${tlxIco('clipboard-paste')}</button>
        </div>
        ${src ? (() => { const fbt = thumbSlotFeedback(src)?.tags || []; return `<details class="tlx-mini"${fbt.length ? ' open' : ''}><summary>Feedback${fbt.length ? ` · ${fbt.length}` : ''}</summary><div class="tlx-fb">${THUMB_FB_TAGS.map(([k, l]) => `<button type="button" data-fb-slot="${idx}" data-fb-tag="${k}" class="thumb-fb-btn ${fbt.includes(k) ? 'on' : ''}">${l}</button>`).join('')}</div></details>`; })() : ''}
      </div>`;
  }).join('');
  const winSrc = winner >= 0 ? sanitizeImageUrl((tl.slots || [])[winner]) : '';
  const sim = tl.simView || 'mobile';
  const pushTv = typeof thumbPushTarget === 'function' ? thumbPushTarget() : null;

  return `
    ${moduleHeader('thumbnail', `
      <div class="tlx-hdr-sel" data-m-skip>
        <select id="thumbSizeSel" class="tlx-in" aria-label="Size">
          <option value="16:9" ${tl.sizeRatio === '16:9' ? 'selected' : ''}>16:9 YouTube</option>
          <option value="9:16" ${tl.sizeRatio === '9:16' ? 'selected' : ''}>9:16 Shorts</option>
          <option value="4:5" ${tl.sizeRatio === '4:5' ? 'selected' : ''}>4:5 Feed</option>
          <option value="1:1" ${tl.sizeRatio === '1:1' ? 'selected' : ''}>1:1 Square</option>
          <option value="3:2" ${tl.sizeRatio === '3:2' ? 'selected' : ''}>3:2 Landscape</option>
          <option value="4:3" ${tl.sizeRatio === '4:3' ? 'selected' : ''}>4:3 Classic</option>
          <option value="custom" ${tl.sizeRatio === 'custom' ? 'selected' : ''}>Custom</option>
        </select>
        <select id="thumbLineModeSel" class="tlx-in" aria-label="Lines">
          <option value="2line" ${tl.lineMode === '2line' ? 'selected' : ''}>2 lines</option>
          <option value="1line" ${tl.lineMode === '1line' ? 'selected' : ''}>1 line</option>
        </select>
      </div>
    `)}

    <div class="tlx" data-m-skip>
    ${tl.sizeRatio === 'custom' ? (() => { const [cw, ch] = thumbFrame(tl); return `
      <div class="tlx-card tlx-row tlx-custom-size">
        <span class="tlx-meta grow">Custom size (px)</span>
        <input id="thumbCustomW" type="number" inputmode="numeric" min="320" max="3840" value="${cw}" class="tlx-in" aria-label="Width" />
        <span class="tlx-meta">×</span>
        <input id="thumbCustomH" type="number" inputmode="numeric" min="320" max="3840" value="${ch}" class="tlx-in" aria-label="Height" />
      </div>`; })() : ''}
    ${tl.handoffProgress?.active ? `
      <div id="thumbHandoffProgressBox" class="tlx-card tlx-alert">
        <div class="tlx-row"><span class="tlx-strong tlx-accent grow">Redesign running</span><span class="tlx-meta tlx-trunc">${escapeHtml(tl.handoffProgress.videoTitle || '')}</span></div>
        <div data-hp-msg class="tlx-meta">${escapeHtml(tl.handoffProgress.msg || '')}</div>
        <div class="tlx-bar"><div data-hp-bar style="width:${Math.round(((tl.handoffProgress.step || 1) / 3) * 100)}%"></div></div>
      </div>` : tl.handoffBanner ? `
      <div class="tlx-card tlx-okbox tlx-row">
        <span class="grow">${escapeHtml(tl.handoffBanner)}</span>
        <a href="#thumbArenaSection" class="tlx-chip">${tlxIco('scale')}Test</a>
      </div>` : ''}

    ${renderThumbStepNav(activeTitle)}

    <div class="tlx-grid">
      <div class="tlx-col">
        <!-- 1. TOPIC -->
        <section id="thumbStep1" class="tlx-card">
          <div class="tlx-head"><h3>${tlxIco('file-text')}Topic</h3>${(tl.manualTitle || tl.docName || tl.docText || thumbHasResults(tl)) ? `<button type="button" id="tlNewTopicBtn" class="tlx-btn sq sm" title="New topic" aria-label="New topic">${tlxIco('rotate-ccw')}</button>` : ''}</div>
          <div class="tlx-seg">
            ${[['title', 'Title'], ['doc', 'Document'], ['video', 'My Video']].map(([m, l]) => `<button type="button" data-tl-mode="${m}" class="tl-mode-btn ${seg(tl.inputMode === m)}">${l}</button>`).join('')}
          </div>
          ${tl.inputMode === 'video' ? `
            <select id="thumbVideoPicker" class="tlx-in">
              ${state.videos.length ? state.videos.map(x => `<option value="${x.id}" ${x.id === v.id ? 'selected' : ''}>${escapeHtml(x.title)} · CTR ${x.ctr}%</option>`).join('') : '<option value="">No synced videos</option>'}
            </select>` : tl.inputMode === 'title' ? `
            <input id="tlManualTitleInput" type="text" value="${escapeHtml(tl.manualTitle || '')}" placeholder="Video title" class="tlx-in tlx-big" />
            <textarea id="tlTopicBriefIn" rows="2" placeholder="Brief / key facts (optional)" class="tlx-in tlx-ta">${escapeHtml(tl.docText || '')}</textarea>` : `
            <label class="tlx-drop">
              ${tlxIco('upload-cloud')}
              <span class="tlx-strong">${tl.docName ? escapeHtml(tl.docName) : 'PDF / Word / PPT / TXT'}</span>
              <span class="tlx-meta">${tl.docName ? `${(tl.docText || '').length} chars` : 'Tap to choose'}</span>
              <input id="tlDocUploadInput" type="file" accept=".pdf,.ppt,.pptx,.pps,.ppsx,.doc,.docx,.odt,.odp,.rtf,.txt,.md,application/pdf,application/msword,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain" class="hidden" />
            </label>
            <textarea id="tlDocTextPreview" rows="3" placeholder="Script / summary" class="tlx-in tlx-ta">${escapeHtml((tl.docText || '').slice(0, 1200))}</textarea>`}
          ${(tl.aiSummary || tl.linkSource || tl.deepBrief?.mostEngaging || topicCard) ? `
          <div id="thumbAutoSetupCard" class="tlx-brief">
            ${topicCard ? `
              <div class="tlx-row"><b class="grow">Topic</b>${topicCard.wiki ? tlxPill('Wikipedia', true) : ''}</div>
              <input id="tlTopicSubjectIn" type="text" value="${escapeHtml(topicCard.subjectEn || topicCard.subject)}" placeholder="Main subject (English)" class="tlx-in" />
              ${[topicCard.era, topicCard.place].filter(Boolean).length ? `<div class="tlx-meta">${escapeHtml([topicCard.era, topicCard.place].filter(Boolean).join(' · '))}</div>` : ''}
              ${infoToggle('<ul><li>फ़ाइल / टाइटल पढ़कर AI ने मुख्य विषय, काल और जगह पहचानी</li><li>विकिपीडिया से नाम और काल पक्का किया</li><li>प्रॉम्प्ट में यही विषय जाता है; गलत हो तो यहाँ नाम बदलें</li><li>भेजने से पहले ऐप जाँचता है कि प्रॉम्प्ट इसी टॉपिक का है</li></ul>')}` : ''}
            ${tl.deepBrief?.mostEngaging ? `<div><b>Angle</b> ${escapeHtml(tl.deepBrief.mostEngaging)}</div>` : tl.aiSummary ? `<div>${escapeHtml(tl.aiSummary)}</div>` : ''}
            ${tl.deepBrief?.viewerQuestion ? `<div class="tlx-meta">${escapeHtml(tl.deepBrief.viewerQuestion)}</div>` : ''}
            ${tl.linkSource ? `<div class="tlx-meta">Read: ${escapeHtml(tl.linkSource.title || '')} · ${tl.linkSource.hasTranscript ? 'transcript' : 'details'}</div>` : ''}
          </div>` : '<div id="thumbAutoSetupCard" class="hidden"></div>'}
        </section>

        <!-- 2. STYLE -->
        <section id="thumbFormatSection" class="tlx-card">
          <div class="tlx-head"><h3>${tlxIco('palette')}Style</h3>${tlxPill(escapeHtml(effectiveIntent.label))}</div>
          <div class="tlx-chips">
            <button type="button" data-thumb-fmt="auto" class="thumb-fmt-pill tlx-chip ${tl.formatLock ? '' : 'on'}">${tlxIco('sparkles')}Auto</button>
            ${Object.values(YT_THUMB_FORMATS_DB).map(f => `<button type="button" data-thumb-fmt="${f.id}" class="thumb-fmt-pill tlx-chip ${tl.formatLock && f.id === fmtObj.id ? 'on' : ''}">${f.icon} ${escapeHtml(f.name.split('/')[0].trim())}</button>`).join('')}
          </div>
          <select id="thumbSubStyleSel" class="tlx-in" aria-label="Sub-style">
            <option value="" ${tl.subStyleLock ? '' : 'selected'}>${escapeHtml(fmtObj.name.split('/')[0].trim())} · AI picks layout per topic</option>
            ${fmtObj.subStyles.map(s => `<option value="${s.id}" ${tl.subStyleLock && s.id === activeSub?.id ? 'selected' : ''}>${escapeHtml(fmtObj.name.split('/')[0].trim())} · ${escapeHtml(s.name)}</option>`).join('')}
          </select>
          <div class="tlx-sub">Intent</div>
          <div class="tlx-chips">
            ${[['auto', 'Auto'], ['exposing', 'Exposing'], ['shock', 'Shock'], ['tribute', 'Tribute'], ['debate', 'Debate'], ['funny', 'Funny'], ['documentary', 'Documentary']].map(([k, l]) => `<button type="button" data-tl-intent="${k}" class="tl-intent-btn tlx-chip ${(tl.intent || 'auto') === k ? 'on' : ''}">${l}</button>`).join('')}
          </div>
          <details class="tlx-mini">
            <summary>Advanced · Mood ${escapeHtml(thumbEmotion(tl)?.label || 'Auto')} · Colours ${escapeHtml(THUMB_COLOR_PAIRS[tl.colorPair]?.label || 'Auto')}</summary>
            <div class="tlx-sub">Mood</div>
            <div class="tlx-chips">
              ${[['auto', 'Auto'], ...Object.entries(THUMB_EMOTIONS).map(([k, e]) => [k, e.label])].map(([m, l]) => `<button type="button" data-tl-mood="${m}" class="tl-mood-btn tlx-chip ${(thumbEmotion(tl) ? tl.mood : 'auto') === m ? 'on' : ''}">${l}</button>`).join('')}
            </div>
            <div class="tlx-sub">Colours</div>
            <div class="tlx-chips">
              <button type="button" data-tl-pair="auto" class="tl-pair-btn tlx-chip ${THUMB_COLOR_PAIRS[tl.colorPair] ? '' : 'on'}">Auto</button>
              ${Object.entries(THUMB_COLOR_PAIRS).map(([k, c]) => `<button type="button" data-tl-pair="${k}" class="tl-pair-btn tlx-chip tlx-pair ${tl.colorPair === k ? 'on' : ''}" title="${c.label}" aria-label="${c.label}"><i style="background:${c.bg}"></i><i style="background:${c.accent}"></i></button>`).join('')}
            </div>
            ${infoToggle('<ul><li>Auto पर AI टॉपिक देखकर खुद चुनता है</li><li>आप जो चुनेंगे, AI उसे नहीं बदलेगा</li></ul>', 'Auto vs Manual')}
          </details>
        </section>

        <!-- 3. ASSETS -->
        <section id="thumbAssetsSection" class="tlx-card tlx-assets">
          <div class="tlx-head"><h3>${tlxIco('images')}Assets</h3></div>
          ${tlxAcc({ id: 'thumbMyFaceSection', key: 'myFaceAccOpen', icon: 'scan-face', title: 'My Face', status: hp.photo ? (bank.length ? `${bank.length} saved` : 'Ready') : 'None', ok: Boolean(hp.photo), open: Boolean(tl.myFaceAccOpen), body: faceBody })}
          ${tlxAcc({ id: 'thumbPhotosSection', key: 'photosAccOpen', icon: 'search', title: 'Topic Photos', status: `${wikiSel.length ? (goSet && goSet.size < wikiSel.length ? `${goSet.size} of ${wikiSel.length} used` : `${wikiSel.length} attached`) : 'None'}${(tl.photoMissing || []).some(m => m.ai === true) ? ` · ${(tl.photoMissing || []).filter(m => m.ai === true).length} AI` : ''}`, ok: Boolean(wikiSel.length), open: Boolean(tl.photosAccOpen), body: photoBody })}
          <div id="thumbBrandSection">${renderBrandKitCard()}</div>
        </section>
      </div>

      <div class="tlx-col tlx-side">
        <!-- 4. CREATE -->
        <section id="thumbRunAiSection" class="tlx-card tlx-create">
          <div class="tlx-head"><h3>${tlxIco('sparkles')}Plan</h3>${hasConcepts ? tlxPill(`${tl.concepts.length} concepts`, true) : ''}</div>
          <div class="tlx-topic">${escapeHtml(activeTitle)}</div>
          <div class="tlx-stat">
            <span title="Style">${tlxIco('palette')}<b>${tl.formatLock ? escapeHtml(fmtObj.name.split('/')[0].trim()) : 'Auto'}</b></span>
            <span title="Font">${tlxIco('type')}<b>${escapeHtml(getThumbFontName(tl).split('/')[0].trim())}</b></span>
            <span title="Face" class="${hp.photo ? 'ok' : ''}">${tlxIco('scan-face')}<b>${hp.photo ? '✓' : '–'}</b></span>
            <span title="Photos" class="${wikiSel.length ? 'ok' : ''}">${tlxIco('images')}<b>${wikiSel.length}</b></span>
            ${(tl.photoMissing || []).some(m => m.ai === true) ? `<span title="AI reconstruction">${tlxIco('sparkles')}<b>${(tl.photoMissing || []).filter(m => m.ai === true).length}</b></span>` : ''}
          </div>
          <div class="tlx-row">
            <button type="button" id="runAgentThumbPipelineBtn" class="tlx-btn ${tl.autoSetupDone && hasConcepts ? '' : 'pri'} grow tlx-cta">${tlxIco('sparkles')}<span>${tl.autoSetupDone && hasConcepts ? 'New ideas' : 'Understand'}</span></button>
          </div>
          ${planHtml}
                  </section>

        <!-- CONCEPTS + HOOK -->
        ${hasConcepts ? `
        <section id="thumbHooksSection" class="tlx-card">
          <div class="tlx-head">
            <h3>${tlxIco('layers')}Concepts</h3>
          </div>
          ${helpToggle('thumb_headline', `<ul class="fa-bullets"><li>एक AI पूरी स्क्रिप्ट समझकर 14 लाइनें लिखता है, दूसरा AI सख़्त दर्शक बनकर कमज़ोर लाइनें हटाता है</li><li>A, B, C की लाइन तीन अलग सोच से बनती है, और हर डिज़ाइन अपनी लाइन के हिसाब से बनता है</li><li>हर लाइन के साथ उसी का वीडियो टाइटल आता है: Hindi, Hinglish, Hindi + EN</li><li>AI न मिले तो जगह खाली रहती है और डिज़ाइन नहीं भेजा जाता, रटी हुई लाइन नहीं लगती</li></ul>`, 'Headline rule')}
          <div class="tlx-concepts">
            ${tl.concepts.slice(0, 6).map((c, i) => `
              <button type="button" data-pick-concept="${i}" class="pick-concept-pill tlx-concept ${i === (tl.selectedConceptIdx || 0) ? 'on' : ''}">
                <span class="tlx-concept-n">${i + 1}</span>
                <span class="tlx-concept-h">${escapeHtml(c.hookHindi || c.title || '')}</span>
                <span class="tlx-concept-t">${escapeHtml(c.subStyleName || c.title || '')}</span>
              </button>`).join('')}
          </div>
          ${activeConcept ? `
            <div class="tlx-brief">
              <div class="tlx-strong">${escapeHtml(activeConcept.title || '')}</div>
              ${activeConcept.mainHindi || activeConcept.main ? [['Main', activeConcept.mainHindi || activeConcept.main], ['Second', activeConcept.secondHindi || activeConcept.second], ['Background', activeConcept.backgroundHindi || activeConcept.background]].filter(x => x[1]).map(([k, t]) => `<div class="tlx-layer"><b>${k}</b><span>${escapeHtml(t)}</span></div>`).join('') : `<div>${escapeHtml(activeConcept.whatIsShownHindi || activeConcept.whatIsShown || '')}</div>`}
              ${(activeConcept.whyItWorksHindi || activeConcept.whyItWorks) ? `<div class="tlx-okc">${escapeHtml(activeConcept.whyItWorksHindi || activeConcept.whyItWorks)}</div>` : ''}
            </div>` : ''}
          ${(tl.hooksPreview || []).length ? `
            <div class="tlx-sub">Hook for A / B / C</div>
            <div class="tlx-hooks">
              <button type="button" id="useAll3HooksBtn" class="tlx-hook ${!tl.hookLocked && !tl.customLockedHook ? 'on' : ''}"><span class="tlx-hook-k">Auto</span><span class="tlx-hook-v">A ≠ B ≠ C</span></button>
              ${tl.hooksPreview.slice(0, 3).map((hk, i) => { const { line1, line2 } = splitHookIntoTwoLines(hk.hindi); const on = tl.hookLocked && tl.lockedHookIdx === i && !tl.customLockedHook; return `
                <button type="button" data-pick-hook="${i}" class="pick-hook-pill tlx-hook ${on ? 'on' : ''}">
                  <span class="tlx-hook-k">Hook ${i + 1}${hk.score ? ` · ${hk.score}/10` : ''}</span>
                  <span class="tlx-hook-v">${escapeHtml(line1)}${line2 ? ` <i class="tlx-accent">|</i> ${escapeHtml(line2)}` : ''}</span>
                </button>`; }).join('')}
            </div>
            <div class="tlx-row">
              <input id="customLockedHookIn" type="text" value="${escapeHtml(tl.customLockedHook || '')}" placeholder="Own hook: Line 1 | Line 2" class="tlx-in grow" />
              <button type="button" id="lockCustomHookBtn" class="tlx-btn dark sq" title="Lock" aria-label="Lock">${tlxIco('lock')}</button>
            </div>` : ''}
        </section>` : `
        <section id="thumbHooksSection" class="tlx-card tlx-empty">${tlxIco('layers')}<span>Concepts appear after Plan</span></section>`}

        ${studio}
      </div>
    </div>

    <!-- 5. TEST & UPLOAD -->
    <section id="thumbArenaSection" class="tlx-card">
      <div class="tlx-head"><h3>${tlxIco('scale')}Test &amp; Upload</h3></div>
      ${helpToggle('thumb_test', '<ul class="fa-bullets"><li>फ़ोन पर: ChatGPT/Gemini ऐप में बनी तस्वीर → Share → SSIRO YT OS, वह सीधे यहाँ आ जाती है (Android, ऐप Install होना चाहिए)</li><li>AI से बनी इमेज आते ही हेडलाइन असली फ़ॉन्ट में अपने-आप लगती है, चेहरे से दूर वाली तरफ़</li><li>2 इमेज आते ही 100 अंक की जाँच अपने-आप चलती है (Gemini key चाहिए)</li><li>हेडलाइन चेहरे पर हो या पढ़ी न जाए तो वह अपने-आप दूसरी तरफ़ चली जाती है</li><li>इमेज में गलती हो तो सुधार उसी डिज़ाइन के प्रॉम्प्ट में जुड़ जाता है; PC पर Bridge से अपने-आप दोबारा भेजा जाता है (एक टॉपिक में 2 बार तक)</li><li>फ़ोन पर: ऊपर वाले कार्ड से सुधरा प्रॉम्प्ट एक टैप में भेजें</li><li>हर पुरानी इमेज बची रहती है: घड़ी वाला बटन पिछला version लाता है</li><li>Feedback दबाएँ: अगली बार के idea आपकी पसंद-नापसंद से बनेंगे</li></ul>', 'How testing works')}
      ${(() => {
        const st = tl.autoStatus, rf = tl.refine && tl.refine.topic === thumbTopicKey(tl) ? tl.refine : null;
        const pend = rf ? Object.entries(rf.byVar || {}).filter(([, f]) => (f || []).length) : [];
        if (!(st && st.msg) && !pend.length) return '';
        return `<div class="tlx-card tlx-auto">
          ${st && st.msg ? `<div class="tlx-row"><span class="grow tlx-strong">${tlxIco('wand-sparkles')} ${escapeHtml(st.msg)}</span></div>` : ''}
          ${pend.map(([id, f]) => `<div class="tlx-auto-fix">
            <div class="tlx-row"><b class="grow">Fix · ${escapeHtml(id)}</b>
              <button type="button" data-bridge-var="gemini:${escapeHtml(id)}" class="bridge-var-btn tlx-btn tlx-brand sq" title="Send fixed prompt to Gemini" aria-label="Send fixed prompt to Gemini">${TLX_GEMINI_SVG('fix' + id)}</button>
              <button type="button" data-bridge-var="chatgpt:${escapeHtml(id)}" class="bridge-var-btn tlx-btn tlx-brand tlx-gpt sq" title="Send fixed prompt to ChatGPT" aria-label="Send fixed prompt to ChatGPT">${TLX_GPT_SVG}</button></div>
            <details class="tlx-mini"><summary>What the fix adds</summary><ul class="fa-bullets tlx-meta">${f.map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ul></details></div>`).join('')}
        </div>`;
      })()}
      <div class="tlx-slots">${slotsHtml}</div>
      <div class="tlx-arena-bot">
        <div class="tlx-ab-ctl">
      <div class="tlx-row">
        <select id="thumbTextModeSel" class="tlx-in grow" aria-label="Headline">
          <option value="ai" ${thumbTextMode(tl) === 'ai' ? 'selected' : ''}>Headline by AI</option>
          <option value="overlay" ${thumbTextMode(tl) === 'overlay' ? 'selected' : ''}>Headline in real font</option>
        </select>
        <button type="button" id="compareArenaVisionBtn" class="tlx-btn dark sq" title="AI compare A/B/C" aria-label="AI compare A/B/C">${tlxIco('scale')}</button>
      </div>
      ${tl.arenaReview ? `
        <div id="thumbArenaReviewBox" class="tlx-brief">
          <div class="tlx-row"><b class="grow">${tlxIco('trophy')} Slot ${L[tl.arenaReview.winnerSlot || 0]}</b><span class="tlx-meta">${escapeHtml(tl.arenaReview.providerUsed || 'Vision')}</span></div>
          ${tl.arenaReview.headlineHindi ? `<div>${escapeHtml(tl.arenaReview.headlineHindi)}</div>` : ''}
          ${(tl.arenaReview.slots || []).length ? `<div class="tlx-scores">${tl.arenaReview.slots.map(s => { const ltr = String(s.label || '').toUpperCase()[0]; const loc = (tl.arenaReview.local || {})[ltr] || []; const fails = (s.fails || []).filter(f => typeof THUMB_QC_FAILS !== 'undefined' && THUMB_QC_FAILS[f]); return `
            <div class="tlx-score"><div class="tlx-row"><b class="grow">${escapeHtml(s.label)}</b><b class="${Number(s.score) >= 78 && !fails.length ? 'tlx-okc' : 'tlx-accent'}">${s.score}/100</b></div>
              ${fails.length ? `<div class="tlx-accent tlx-strong">${fails.map(f => '✕ ' + escapeHtml(THUMB_QC_FAILS[f])).join(' · ')}</div>` : ''}
              ${s.verdict ? `<div class="tlx-strong">${escapeHtml(s.verdict)}</div>` : ''}<div class="tlx-meta">${escapeHtml(s.reviewHindi || '')}</div>
              ${s.parts ? `<details class="tlx-mini"><summary>Score parts</summary><div class="tlx-qc">${THUMB_QC_PARTS.map(([k, max, lab]) => `<span class="${s.parts[k] < max * 0.6 ? 'tlx-accent' : ''}">${lab} ${s.parts[k]}/${max}</span>`).join('')}</div></details>` : ''}
              ${loc.length ? `<div class="tlx-meta tlx-accent">${loc.map(escapeHtml).join('<br>')}</div>` : ''}</div>`; }).join('')}</div>` : ''}
        </div>` : `<div id="thumbArenaReviewStatus" class="hidden tlx-meta tlx-accent"></div>`}
        </div>
      <div class="tlx-feedwrap tlx-ab-feed">
        <div class="tlx-seg">
          ${[['mobile', 'smartphone', 'Mobile'], ['dark', 'moon', 'Dark'], ['sidebar', 'panel-right', 'Sidebar'], ['tiny', 'grid-2x2', 'All slots small']].map(([k, ic, l]) => `<button type="button" data-sim-view="${k}" class="sim-view-btn ${seg(sim === k)}" title="${l}" aria-label="${l}">${tlxIco(ic)}</button>`).join('')}
        </div>
        ${sim === 'tiny' ? (() => {
          const filled = L.map((l, k) => [l, sanitizeImageUrl((tl.slots || [])[k])]).filter(x => x[1]);
          if (!filled.length) return `<div class="tlx-meta">Add a picture to a slot first</div>`;
          const row = (dark, w) => `<div class="tlx-tiny ${dark ? 'dark' : ''}">${filled.map(([l, u]) => `<figure style="width:${w}px"><img src="${escapeHtml(u)}" alt="" /><figcaption>${l}</figcaption></figure>`).join('')}</div>`;
          return `${row(false, 168)}${row(true, 168)}${row(false, 120)}${row(true, 120)}`;
        })() : `
        <div class="tlx-feed ${sim === 'dark' ? 'dark' : ''} ${sim === 'sidebar' ? 'side' : ''}">
          <div class="tlx-feed-img">
            ${winSrc ? `<img src="${escapeHtml(winSrc)}" alt="" />` : `<span class="tlx-meta">Slot ${L[winner]} empty</span>`}
            <span class="tlx-dur">${escapeHtml(v.duration || '12:40')}</span>
          </div>
          <div class="tlx-feed-meta">
            ${sim !== 'sidebar' ? `<span class="tlx-ava">${escapeHtml((state.oauth.channelTitle || 'S')[0] || 'S')}</span>` : ''}
            <div class="tlx-feed-txt"><div class="tlx-feed-t">${escapeHtml(activeTitle)}</div><div class="tlx-feed-s">${escapeHtml(state.oauth.channelTitle || 'Channel')} · ${(v.views || 0).toLocaleString()} views</div></div>
          </div>
        </div>`}
      </div>
        <div class="tlx-ab-push">
      ${winSrc ? `<div class="tlx-row" style="margin-bottom:8px">
        <select id="thumbExportFmt" class="tlx-in grow" aria-label="Export format">${[['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']].map(([k, l]) => `<option value="${k}" ${(tl.exportFmt || 'jpg') === k ? 'selected' : ''}>${l} · ${escapeHtml(tl.sizeRatio || '16:9')}</option>`).join('')}</select>
        <button type="button" id="thumbExportBtn" class="tlx-btn dark sq" title="Download ${L[winner]}" aria-label="Download ${L[winner]}">${tlxIco('download')}</button>
      </div>` : ''}
      <button type="button" id="pushWinnerThumbBtn" class="tlx-btn pri tlx-cta tlx-full">${tlxIco('upload-cloud')}<span>${pushTv ? `Upload ${L[winner]} → ${escapeHtml(String(pushTv.title || '').slice(0, 34))}` : `Upload ${L[winner]} (पहले वीडियो चुनें)`}</span></button>
        </div>
      </div>
    </section>
    </div>
    ${renderCleanCard('thumbnail')}
  `;
}

// ============================================================================
// VIEW 6: TREND & COMPETITOR RADAR
// ============================================================================
// ============================================================================
// TREND READER + COMPETITOR WATCH + VIDEO X-RAY  (data layer)
// ============================================================================
const MY_NICHE_DEFAULT = 'प्राचीन भारतीय इतिहास, पुरातत्व, शिलालेख';
function tsToSec(t) { const p = String(t || '').trim().split(':').map(Number); if (p.some(isNaN) || !p.length) return NaN; return p.reduce((a, x) => a * 60 + x, 0); }
function secToTs(n) { n = Math.max(0, Math.round(n)); const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s2 = n % 60; return `${h ? h + ':' + String(m).padStart(2, '0') : m}:${String(s2).padStart(2, '0')}`; }
// Own-video captions with timestamps (captions.list 50u + download 200u), cached per session
async function fetchOwnTimedTranscript(v) {
  window.__capCache = window.__capCache || {};
  if (window.__capCache[v.id]) return window.__capCache[v.id];
  if (!state.oauth.accessToken) throw new Error('YouTube sign-in required');
  const list = await ytApiGet('captions', { part: 'snippet', videoId: v.id });
  const tracks = list.items || [];
  if (!tracks.length) throw new Error('No captions on this video');
  const pick = tracks.find(t => t.snippet?.language?.startsWith('hi') && t.snippet?.trackKind !== 'asr') || tracks.find(t => t.snippet?.language?.startsWith('hi')) || tracks[0];
  const r = await fetchWithTimeout(`https://www.googleapis.com/youtube/v3/captions/${pick.id}?tfmt=srt`, { headers: { Authorization: `Bearer ${state.oauth.accessToken}` } }, 30000);
  if (!r.ok) throw new Error(r.status === 403 ? 'Caption download not allowed (own videos only)' : `Caption ${r.status}`);
  const srt = await r.text();
  const lines = []; let bucket = null;
  for (const blk of srt.split(/\r?\n\r?\n/)) {
    const m = blk.match(/(\d{2}):(\d{2}):(\d{2})[,.]\d+\s*-->/);
    if (!m) continue;
    const sec = (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]);
    const txt = blk.split(/\r?\n/).slice(2).join(' ').replace(/<[^>]+>/g, '').trim();
    if (!txt) continue;
    if (!bucket || sec - bucket.sec >= 20) { bucket = { sec, txt }; lines.push(bucket); } else bucket.txt += ' ' + txt;
  }
  const out = lines.map(l => `[${secToTs(l.sec)}] ${l.txt}`).join('\n');
  if (out.length < 100) throw new Error('Captions empty');
  window.__capCache[v.id] = out;
  return out;
}
function hasYtAccess() { return Boolean(state.oauth.accessToken || state.oauth.ytApiKey); }
async function ytApiGet(path, params = {}) {
  const qs = new URLSearchParams(params);
  const headers = {};
  if (state.oauth.accessToken) headers.Authorization = `Bearer ${state.oauth.accessToken}`;
  else if (state.oauth.ytApiKey) qs.set('key', state.oauth.ytApiKey);
  else throw new Error('Connect YouTube or add API key');
  const r = await fetchWithTimeout(`https://www.googleapis.com/youtube/v3/${path}?${qs}`, { headers }, 20000);
  if (!r.ok) throw new Error(`YouTube API ${r.status}: ${(await r.text().catch(() => '')).slice(0, 120)}`);
  return r.json();
}
function parseIsoDurSec(d) { const m = String(d || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; }
function fmtCount(n) { n = Number(n || 0); return n >= 1e7 ? (n / 1e7).toFixed(1) + ' Cr' : n >= 1e5 ? (n / 1e5).toFixed(1) + ' L' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n); }
function mapYtVideo(it) {
  const views = Number(it.statistics?.viewCount || 0);
  const ageH = Math.max(1, (Date.now() - new Date(it.snippet.publishedAt).getTime()) / 3600000);
  return {
    id: it.id, title: it.snippet.title, channelId: it.snippet.channelId, channel: it.snippet.channelTitle,
    publishedAt: it.snippet.publishedAt, views, comments: Number(it.statistics?.commentCount || 0),
    vph: Math.round(views / ageH), ageDays: Math.round(ageH / 24), durSec: parseIsoDurSec(it.contentDetails?.duration),
    thumb: it.snippet.thumbnails?.medium?.url || '', desc: String(it.snippet.description || '').slice(0, 600),
    tags: (it.snippet.tags || []).slice(0, 12)
  };
}
async function ytVideosByIds(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 50) {
    const d = await ytApiGet('videos', { part: 'snippet,statistics,contentDetails', id: ids.slice(i, i + 50).join(',') });
    out.push(...(d.items || []).map(mapYtVideo));
  }
  return out;
}
function mapYtChannel(c) {
  return { id: c.id, title: c.snippet.title, handle: c.snippet.customUrl || '', thumb: c.snippet.thumbnails?.default?.url || '', subs: Number(c.statistics?.subscriberCount || 0), uploads: c.contentDetails?.relatedPlaylists?.uploads || ('UU' + c.id.slice(2)) };
}
async function resolveCompetitorChannel(input) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('Enter channel link or @handle');
  let m, params = null;
  if ((m = raw.match(/channel\/(UC[\w-]{20,})/)) || (m = raw.match(/^(UC[\w-]{20,})$/))) params = { id: m[1] };
  else if ((m = raw.match(/@([^\s/?#]+)/))) params = { forHandle: '@' + decodeURIComponent(m[1]) };
  if (params) {
    const d = await ytApiGet('channels', { part: 'snippet,statistics,contentDetails', ...params });
    if (d.items?.[0]) return mapYtChannel(d.items[0]);
  }
  const sr = await ytApiGet('search', { part: 'snippet', type: 'channel', maxResults: 1, q: raw.replace(/^https?:\/\/[^/]+\//, '') });
  const cid = sr.items?.[0]?.id?.channelId || sr.items?.[0]?.snippet?.channelId;
  if (!cid) throw new Error('Channel not found');
  const d = await ytApiGet('channels', { part: 'snippet,statistics,contentDetails', id: cid });
  if (!d.items?.[0]) throw new Error('Channel not found');
  return mapYtChannel(d.items[0]);
}
async function scanCompetitors() {
  const all = [];
  for (const c of state.competitors || []) {
    try {
      const pl = await ytApiGet('playlistItems', { part: 'contentDetails', playlistId: c.uploads, maxResults: 25 });
      const ids = (pl.items || []).map(x => x.contentDetails?.videoId).filter(Boolean);
      const vids = await ytVideosByIds(ids);
      const sorted = vids.map(v => v.views).sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)] || 1;
      const byNewest = [...vids].sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
      byNewest.forEach((v, i) => {
        v.outlier = +(v.views / Math.max(1, median)).toFixed(1);
        v.isRecent = i < 3;
        v.isViral = v.outlier >= 2;
      });
      all.push(...byNewest.filter(v => v.isRecent || v.isViral));
    } catch (e) { addLog('Competitor Watch', `${c.title}: ${e.message}`, 'amber'); }
  }
  state.compVideos = all.sort((a, b) => (Number(b.isViral) - Number(a.isViral)) || (b.outlier - a.outlier)).slice(0, 60);
  state.compScannedAt = Date.now();
}
const RADAR_REF_CACHE = new Map(); // search terms → { at, refs } — repeated scans in 6 h spend no YouTube quota
const rdT = (hi, en) => (window.ssiroPick ? window.ssiroPick(hi, en) : hi);
// What already works on my own channel (synced state.videos — no API call)
function radarOwnSignals() {
  const vids = (state.videos || []).filter(v => v && v.title && v.publishedAt && /^[\w-]{11}$/.test(v.id || ''));
  const rows = vids.map(v => { const days = Math.max(1, (Date.now() - new Date(v.publishedAt).getTime()) / 86400000); return { v, days, perDay: Number(v.views || 0) / days }; });
  const sorted = rows.map(r => r.perDay).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] || 0;
  const top = rows.filter(r => r.days >= 3).sort((a, b) => b.perDay - a.perDay).slice(0, 8)
    .map(r => ({ id: r.v.id, title: r.v.title, views: Number(r.v.views || 0), perDay: Math.round(r.perDay), x: median ? +(r.perDay / median).toFixed(1) : 0, type: r.v.type || '' }));
  const recentTitles = [...vids].sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt)).slice(0, 40).map(v => v.title);
  return { top, median: Math.round(median), count: vids.length, recentTitles };
}
async function scanNicheTrends(nicheInput) {
  const terms = String(nicheInput || MY_NICHE_DEFAULT).split(/[,|]/).map(x => x.trim()).filter(Boolean).slice(0, 3);
  const pj = window.SSIRO_Progress ? SSIRO_Progress.begin({ hi: 'ट्रेंड पढ़ रहा है', en: 'Reading trends' }, { step: { hi: 'अपने चैनल के आँकड़े देख रहा है', en: 'Checking your channel stats' }, to: 10 }) : null;
  const meta = { at: Date.now(), searched: 0, cached: 0, quotaSkipped: 0, own: 0, refs: 0, comp: 0, provider: '' };
  try {
    const own = radarOwnSignals(); meta.own = own.top.length;
    const found = new Map();
    if (hasYtAccess()) {
      pj?.step({ hi: 'YouTube पर पिछले 30 दिन के ट्रेंड खोज रहा है', en: 'Searching YouTube trends (last 30 days)' }, 10, 40);
      const pubAfter = new Date(Date.now() - 30 * 86400000).toISOString();
      const pid = state.oauth.accessToken ? 'oauth' : 'key:' + String(state.oauth.ytApiKey || '').trim().slice(-4);
      for (const q of terms) {
        const ck = q.toLowerCase(), hit = RADAR_REF_CACHE.get(ck);
        if (hit && Date.now() - hit.at < 6 * 3600000) { hit.refs.forEach(v => found.set(v.id, v)); meta.cached++; continue; }
        // search = 100 units + videos = 1; leave the quota for live/uploads if the day's budget is tight
        if (window.SSIRO_Quota && !SSIRO_Quota.canSpend(101, 'manual', pid)) { meta.quotaSkipped++; continue; }
        try {
          const sr = await ytApiGet('search', { part: 'snippet', type: 'video', order: 'viewCount', publishedAfter: pubAfter, maxResults: 20, q, regionCode: 'IN', relevanceLanguage: 'hi' });
          const ids = (sr.items || []).map(x => x.id?.videoId).filter(Boolean);
          const vids = ids.length ? (await ytVideosByIds(ids)).map(v => ({ ...v, source: 'search' })) : [];
          RADAR_REF_CACHE.set(ck, { at: Date.now(), refs: vids });
          vids.forEach(v => found.set(v.id, v)); meta.searched++;
        } catch (e) { addLog('Trend Reader', e.message, 'amber'); }
      }
    }
    const ownIds = new Set((state.videos || []).map(v => v.id));
    (state.compVideos || []).filter(v => (v.isViral || v.outlier >= 1.5) && v.ageDays <= 60).forEach(v => { found.set(v.id, { ...v, source: 'competitor' }); });
    const refs = [...found.values()].filter(v => !ownIds.has(v.id)).sort((a, b) => b.vph - a.vph).slice(0, 15);
    meta.refs = refs.length; meta.comp = refs.filter(v => v.source === 'competitor').length;
    if (!refs.length && !own.top.length) {
      throw new Error(hasYtAccess() ? rdT('अभी कोई डेटा नहीं मिला — Competitors जोड़कर Scan करें या अपने वीडियो sync करें', 'No data yet — add competitors and Scan, or sync your videos')
        : rdT('YouTube कनेक्ट करें या API key जोड़ें — ट्रेंड और चैनल के आँकड़े उसी से आते हैं', 'Connect YouTube or add an API key — trends and channel stats come from it'));
    }
    pj?.step({ hi: 'AI आपके niche के लिए विषय चुन रहा है', en: 'AI is picking topics for your niche' }, 40, 92);
    const channelName = state.oauth.channelTitle || 'Sanaatan Samiksha';
    const res = await runMasterAI({
      taskType: 'reasoning', json: true, maxTokens: 4000,
      systemPrompt: `You are the content strategist of the Hindi YouTube channel "${channelName}" (niche: ${terms.join(', ')}; ancient Indian history, archaeology, inscriptions; evidence-first, respectful). Use ONLY the data given. Return STRICT JSON ONLY:
{"ideas":[{"ref":0,"own":-1,"kind":"reply|inspired|sequel|new","titleHindi":"my video title (max 70 chars, natural Hindi, honest curiosity, no clickbait lies)","angle":"1-2 lines: my unique evidence-based angle","why":"why THIS topic now, quoting the data (e.g. 'R2 को 4 दिन में 1.2 लाख views' or 'आपका O1 वीडियो चैनल औसत से 3× चला')","evidence":"which primary evidence the video should be built on (inscription / text / excavation / scholar) — say 'जाँचें' if unsure","format":"documentary|explainer|reply|short|live","score":8}]}
Rules: 10 to 14 ideas, best first; score 1-10 = expected performance for THIS channel. ref = index of the trending reference (R#) the idea answers or builds on, else -1. own = index of my own video (O#) the idea follows up, else -1. kind: "reply" if the reference makes claims worth answering with evidence; "inspired" if it shows demand for the topic; "sequel" for a follow-up / deeper part of my own strong video; "new" only when no data row fits. Do not repeat my recent titles. Write titleHindi, angle, why and evidence in Hindi (Devanagari). Never invent facts; no communal or insulting framing.`,
      userPrompt: [`Niche: ${terms.join(', ')}`,
        `Trending reference videos (last 30-60 days):\n${refs.map((v, i) => `R${i}. "${v.title}" — ${v.channel}, ${fmtCount(v.views)} views, ${v.vph} views/hour, ${v.ageDays} days old${v.outlier ? `, ${v.outlier}× that channel's median` : ''} [${v.source}]`).join('\n') || '(none)'}`,
        `My best videos (views per day; my channel median ${fmtCount(own.median)}/day):\n${own.top.map((o, i) => `O${i}. "${o.title}" — ${fmtCount(o.perDay)}/day, ${o.x}× my median, ${fmtCount(o.views)} total`).join('\n') || '(no synced videos)'}`,
        own.recentTitles.length ? `My recent titles (do not repeat):\n${own.recentTitles.slice(0, 25).map(t => '- ' + t).join('\n')}` : ''].filter(Boolean).join('\n\n'),
      demoFallbackFn: () => ''
    });
    meta.provider = res.providerUsed || '';
    let ideas = [];
    if (aiOk(res)) { try { ideas = (extractJsonFromAI(res.text)?.ideas || []).slice(0, 15); } catch (e) {} }
    if (!ideas.length) {
      meta.provider = rdT('AI उपलब्ध नहीं — सिर्फ़ डेटा से', 'AI unavailable — data only');
      ideas = [
        ...refs.slice(0, 8).map((v, i) => ({ ref: i, own: -1, kind: 'inspired', titleHindi: v.title, angle: rdT('इस ट्रेंड पर अपने प्रमाणों के साथ बेहतर, गहरा वीडियो बनाएँ।', 'Make a deeper, evidence-led video on this trend.'), why: `${fmtCount(v.views)} views · ${v.vph}/hr · ${v.ageDays}d`, score: Math.min(9, 5 + Math.round(Math.log10(Math.max(1, v.vph)))) })),
        ...own.top.slice(0, 4).map((o, i) => ({ ref: -1, own: i, kind: 'sequel', titleHindi: `${o.title} — भाग 2`, angle: rdT('दर्शकों ने यह विषय पसंद किया — अगला हिस्सा नए प्रमाणों के साथ।', 'Viewers liked this — a follow-up with new evidence.'), why: rdT(`आपके चैनल औसत से ${o.x}× ज़्यादा views/दिन`, `${o.x}× your channel median views/day`), score: o.x >= 2 ? 8 : 6 }))
      ];
    }
    const seen = new Set();
    state.radarResults = ideas.map(it => {
      const r = refs[Number(it.ref)] || null, o = own.top[Number(it.own)] || null;
      const kind = ['reply', 'inspired', 'sequel', 'new'].includes(it.kind) ? it.kind : (o ? 'sequel' : 'inspired');
      return {
        topic: String(it.titleHindi || r?.title || '').trim().slice(0, 120), kind,
        angle: String(it.angle || ''), why: String(it.why || ''), evidence: String(it.evidence || ''),
        format: SCRIPT_FORMATS[it.format] ? it.format : (kind === 'reply' ? 'reply' : 'documentary'),
        score: Math.max(1, Math.min(10, Math.round(Number(it.score) || 5))),
        ref: r ? { id: r.id, title: r.title, channel: r.channel, views: r.views, vph: r.vph, ageDays: r.ageDays, source: r.source, desc: r.desc, thumb: r.thumb } : null,
        own: o ? { id: o.id, title: o.title, perDay: o.perDay, x: o.x } : null
      };
    }).filter(x => x.topic && !seen.has(x.topic) && seen.add(x.topic)).sort((a, b) => b.score - a.score);
    state.radarQuery = terms.join(', ');
    state.radarMeta = meta;
    pj?.done({ hi: `${state.radarResults.length} विषय तैयार`, en: `${state.radarResults.length} topics ready` });
    return { count: state.radarResults.length, refs: refs.length, provider: meta.provider, meta };
  } catch (e) { pj?.fail('⚠️ ' + String(e.message || e).slice(0, 90)); throw e; }
}
// Gemini can watch & listen to a public YouTube video directly from its URL
async function xrayVideo(v) {
  const channelName = state.oauth.channelTitle || 'Sanaatan Samiksha';
  const sys = `You are the senior research editor of the Hindi YouTube channel "${channelName}" (ancient Indian history, archaeology, inscriptions; evidence first). Analyse another creator's video fairly and precisely. Return STRICT JSON ONLY:
{"summaryHindi":"3-4 lines","mainClaims":[{"time":"mm:ss","claim":"..."}],"issues":[{"time":"mm:ss","type":"factual error|missing evidence|misquote|weak logic|outdated","detailHindi":"what is wrong and why","checkWith":"primary source to verify"}],"replyAngles":[{"titleHindi":"...","hookHindi":"first 2 spoken lines","whyItCanWork":"..."}],"whatWorkedForThem":"why this video performed (topic, hook, packaging)","caution":"what is uncertain and must be verified before replying"}
Rules: list only issues you can justify (max 6); uncertain points go to caution. Criticise claims, never the person. No insults, no communal framing. Exactly 3 reply angles.`;
  const url = `https://www.youtube.com/watch?v=${v.id}`;
  const userText = `Video: "${v.title}" by ${v.channel} (${fmtCount(v.views)} views). URL: ${url}\nDescription: ${v.desc || ''}`;
  const gem = state.providers.find(p => p.id === 'gemini' && p.enabled && p.apiKey && p.apiKey.trim().length > 6);
  if (gem) {
    try {
      const model = (/gemini-(2\.5|3|4)/.test(gem.model || '') && !/2\.5-pro/.test(gem.model || '')) ? gem.model : 'gemini-4-hydrogen';
      const gcfg = { temperature: 0.3, maxOutputTokens: 4096, responseMimeType: 'application/json', mediaResolution: 'MEDIA_RESOLUTION_LOW' };
      if (/2\.5-flash/.test(model)) gcfg.thinkingConfig = { thinkingBudget: 0 };
      const r = await fetchWithTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(gem.apiKey.trim())}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ fileData: { fileUri: url, mimeType: 'video/*' } }, { text: userText }] }], generationConfig: gcfg })
      }, 180000);
      if (r.ok) {
        const d = await r.json();
        const j = extractJsonFromAI((d?.candidates?.[0]?.content?.parts || []).map(x => x.text || '').join(''));
        if (j && j.summaryHindi) return { ...j, mode: 'watched', provider: `Gemini (${model}) — वीडियो देखा और सुना`, at: Date.now() };
      } else addLog('Video X-Ray', `Gemini could not read the video (HTTP ${r.status}) — using title/description`, 'amber');
    } catch (e) { addLog('Video X-Ray', e.message, 'amber'); }
  }
  const res = await runMasterAI({ taskType: 'reasoning', json: true, maxTokens: 2500, systemPrompt: sys + '\nIMPORTANT: you only have the title and description, not the video itself. Keep issues tentative and say so in caution.', userPrompt: userText, demoFallbackFn: () => '{}' });
  if (/^(Demo|API Error)/.test(res.providerUsed || '')) return null;
  const j = extractJsonFromAI(res.text) || {};
  return j.summaryHindi ? { ...j, mode: 'metadata', provider: `${res.providerUsed} — सिर्फ़ टाइटल/विवरण से (वीडियो नहीं देखा)`, at: Date.now() } : null;
}
function renderXrayHtml(v, x) {
  const li = (arr, fn) => (Array.isArray(arr) && arr.length) ? arr.map(fn).join('') : '<li class="text-muted">—</li>';
  return `
    <div class="space-y-3 text-xs">
      <div class="p-2 rounded-lg ${x.mode === 'watched' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'} font-semibold">${escapeHtml(x.provider || '')}</div>
      <div><b>Summary:</b> ${escapeHtml(x.summaryHindi || '')}</div>
      <div><b>What worked:</b> ${escapeHtml(x.whatWorkedForThem || '')}</div>
      <div><b>❗ Issues</b><ul class="list-disc pl-5 space-y-1 mt-1">${li(x.issues, it => `<li><b>${escapeHtml(it.time || '')}</b> [${escapeHtml(it.type || '')}] ${escapeHtml(it.detailHindi || '')}${it.checkWith ? ` <span class="text-muted">· ${escapeHtml(it.checkWith)}</span>` : ''}</li>`)}</ul></div>
      <div><b>🎬 Reply angles</b><ul class="list-disc pl-5 space-y-1 mt-1">${li(x.replyAngles, a => `<li><b>${escapeHtml(a.titleHindi || '')}</b><br><span class="text-muted">Hook: ${escapeHtml(a.hookHindi || '')}</span></li>`)}</ul></div>
      ${x.caution ? `<div class="p-2 rounded-lg bg-[#F7F6F2] border border-warmborder"><b>⚠️ Verify:</b> ${escapeHtml(x.caution)}</div>` : ''}
      ${infoToggle('AI से ग़लती हो सकती है — reply से पहले हर बिंदु मूल स्रोत से जाँचें।', 'Note')}
      <button type="button" data-xray-script="${escapeHtml(v.id)}" class="xray-to-script-btn w-full py-2 rounded-xl text-xs font-bold bg-crimson text-white">📝 Reply Blueprint</button>
    </div>`;
}

const COMP_UI = { list: false, manage: false };
function renderRadarView() {
  const ideas = state.radarResults || [];
  const comps = state.competitors || [];
  const cvids = state.compVideos || [];
  const kindBadge = { reply: ['bg-red-50 text-red-700', rdT('↩ जवाब', '↩ Reply')], inspired: ['bg-emerald-50 text-emerald-700', rdT('✨ ट्रेंड से प्रेरित', '✨ Inspired')], sequel: ['bg-violet-50 text-violet-700', rdT('🔁 आपके हिट का अगला भाग', '🔁 Sequel to your hit')], new: ['bg-sky-50 text-sky-700', rdT('🆕 नया', '🆕 New')] };
  const rm = state.radarMeta || null;
  return `
    ${moduleHeader('radar')}
    ${!hasYtAccess() ? `<div class="bento-card p-3 text-xs text-amber-800 bg-amber-50 border border-amber-200">⚠️ Connect YouTube or add an API key for live data.</div>` : ''}
    <div id="compRadarCard" class="bento-card p-4 sm:p-5 space-y-3">
      <!-- Compact Horizontal Bar (Shown on Downward Scroll) -->
      <button type="button" id="compCompactBar" class="w-full flex items-center justify-between gap-2 text-left" title="Tap to expand Competitors">
        <span class="text-xs sm:text-sm font-bold text-ink flex items-center gap-1.5 shrink-0">👥 Competitors · <span class="px-1.5 py-0.5 rounded-lg bg-crimson text-white text-[11px]">${comps.length}/8</span></span>
        <span class="flex items-center min-w-0 overflow-hidden">
          ${comps.slice(0, 8).map((c, i) => c.thumb
            ? `<img src="${escapeHtml(c.thumb)}" alt="" class="w-6 h-6 rounded-full object-cover border-2 border-white shadow-xs ${i > 0 ? '-ml-1.5' : ''} shrink-0" />`
            : `<span class="w-6 h-6 rounded-full bg-[#F7F6F2] border-2 border-white flex items-center justify-center text-[10px] font-bold text-ink ${i > 0 ? '-ml-1.5' : ''} shrink-0">${escapeHtml((c.title || '?').slice(0, 1))}</span>`
          ).join('')}
        </span>
        <i data-lucide="chevron-down" class="w-4 h-4 text-muted shrink-0"></i>
      </button>

      <!-- Expanded Header -->
      <div id="compExpandedHeader" class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-bold text-ink flex items-center gap-1.5">👥 Competitors · <span class="px-2 py-0.5 rounded-full bg-crimson text-white text-[11px] font-bold">${comps.length}/8</span></h2>
        ${comps.length ? `<button id="scanCompBtn" class="px-3.5 py-1.5 rounded-full text-[11px] font-bold bg-ink text-white shrink-0">↻ Scan</button>` : ''}
      </div>

      <!-- Expanded Body -->
      <div id="compExpandedBody" class="space-y-3">
        ${comps.length && !COMP_UI.list ? `<div id="compStrip" class="flex items-center gap-2 overflow-x-auto py-0.5" style="scrollbar-width:none">${comps.map((c, i) => `
          <div class="relative shrink-0">
            ${c.thumb ? `<img src="${escapeHtml(c.thumb)}" title="${escapeHtml(c.title)}" class="w-10 h-10 rounded-full object-cover border-2 ${i === 0 ? 'border-crimson' : 'border-warmborder'} shadow-xs" />` : `<div title="${escapeHtml(c.title)}" class="w-10 h-10 rounded-full bg-[#F7F6F2] border-2 border-warmborder flex items-center justify-center text-xs font-bold text-ink">${escapeHtml((c.title || '?').slice(0, 1))}</div>`}
            ${COMP_UI.manage ? `<button data-comp-del="${escapeHtml(c.id)}" class="comp-del-btn absolute -top-1 -right-1 w-4 h-4 rounded-full bg-crimson text-white text-[9px] leading-none shadow-xs">✕</button>` : ''}
          </div>`).join('')}</div>
        <div class="flex justify-center"><div class="relative w-10 h-1 rounded-full bg-[#E7E5DF] overflow-hidden"><div id="compStripBar" class="absolute inset-y-0 left-0 w-1/2 rounded-full bg-crimson transition-transform"></div></div></div>` : ''}
        ${comps.length && COMP_UI.list ? `<div class="divide-y divide-warmborder rounded-2xl border border-warmborder max-h-64 overflow-y-auto scrollbar-thin">${comps.map(c => `
          <div class="flex items-center gap-2.5 px-3 py-2">
            ${c.thumb ? `<img src="${escapeHtml(c.thumb)}" class="w-8 h-8 rounded-full object-cover shrink-0 border border-warmborder" />` : `<div class="w-8 h-8 rounded-full bg-[#F7F6F2] border border-warmborder flex items-center justify-center text-[11px] font-bold text-ink shrink-0">${escapeHtml((c.title || '?').slice(0, 1))}</div>`}
            <span class="flex-1 min-w-0 text-xs font-semibold text-ink truncate">${escapeHtml(c.title)}</span>
            <span class="text-[11px] font-semibold text-muted shrink-0">${fmtCount(c.subs)}</span>
            ${COMP_UI.manage ? `<button data-comp-del="${escapeHtml(c.id)}" class="comp-del-btn text-muted hover:text-crimson text-xs shrink-0">✕</button>` : ''}
          </div>`).join('')}</div>` : ''}
        <div class="flex gap-2">
          <input id="compAddInput" type="text" placeholder="Channel link or @handle" class="flex-1 min-w-0 px-3.5 py-2 rounded-xl border border-warmborder text-xs" />
        </div>
        <button id="compAddBtn" class="w-full py-2.5 rounded-full text-xs font-bold bg-crimson hover:bg-red-600 text-white shadow-xs transition">+ Add Competitor</button>
        ${comps.length ? `<div class="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#F1F0EC]">
          <button id="compListBtn" class="py-1.5 rounded-full text-[11px] font-bold text-ink transition ${COMP_UI.list ? 'bg-white shadow-xs' : ''}">☰ List View</button>
          <button id="compManageBtn" class="py-1.5 rounded-full text-[11px] font-bold text-ink transition ${COMP_UI.manage ? 'bg-white shadow-xs' : ''}">${COMP_UI.manage ? '✓ Done' : '⚙ Manage'}</button>
        </div>` : ''}
      </div>
    </div>

    ${cvids.length ? `
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        ${cvids.map(v => `
          <button type="button" data-comp-vid-modal="${escapeHtml(v.id)}" title="${escapeHtml(v.title)}" aria-label="${escapeHtml(v.title)}" data-m-skip class="comp-vid-thumb-btn group relative aspect-video w-full rounded-2xl overflow-hidden bg-black border border-warmborder hover:border-crimson shadow-xs transition block p-0">
            ${ytThumbImg(v.id, v.thumb, { alt: v.title, cls: 'w-full h-full object-cover group-hover:scale-[1.03] transition duration-200' }) || `<div class="w-full h-full flex items-center justify-center text-xs text-white/70 p-2">${escapeHtml(v.title)}</div>`}
            ${v.outlier >= 1.5 ? `<span class="comp-x-badge ${v.outlier >= 2 ? 'is-hot' : ''}">${v.outlier}×</span>` : ''}
          </button>`).join('')}
      </div>` : `<div class="px-1 text-[11px] text-muted">${comps.length ? 'Tap Scan.' : 'Add channels'}</div>`}

    <div class="bento-card p-5 space-y-4">
      <div class="space-y-1">
        <h2 class="text-sm font-bold text-ink">📈 ${rdT('Trend Reader — अगले वीडियो के विषय', 'Trend Reader — next video topics')}</h2>
        <div class="text-[10px] text-muted leading-relaxed">${rdT('आपके अपने वीडियो के आँकड़े, Competitors के वायरल वीडियो और YouTube पर पिछले 30 दिन के ट्रेंड देखकर AI आपके niche के विषय सुझाता है — हर विषय के साथ "क्यों अभी" का कारण।', 'AI suggests topics for your niche from your own video stats, competitors\' viral videos and last-30-day YouTube trends — each with a "why now" reason.')}</div>
      </div>
      <div class="flex flex-col sm:flex-row gap-2">
        <input id="radarNicheInput" type="text" placeholder="${escapeHtml(MY_NICHE_DEFAULT)} (${rdT('कॉमा से अलग, अधिकतम 3', 'comma separated, max 3')})" value="${escapeHtml(state.radarQuery || '')}" class="flex-1 px-3.5 py-2.5 rounded-xl border border-warmborder text-xs" />
        <button id="runRadarBtn" class="px-4 py-2.5 rounded-full text-xs font-bold bg-crimson text-white hover:bg-red-600 shrink-0">${rdT('ट्रेंड स्कैन करें', 'Scan trends')}</button>
      </div>
      ${rm ? `<div class="flex flex-wrap gap-1.5 text-[10px]">
        <span class="px-2 py-0.5 rounded-md bg-[#F7F6F2] border border-warmborder text-muted">🕒 ${escapeHtml(new Date(rm.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))}</span>
        <span class="px-2 py-0.5 rounded-md bg-[#F7F6F2] border border-warmborder text-muted">📊 ${rdT('ट्रेंड वीडियो', 'Trend videos')}: ${rm.refs}${rm.comp ? ` (${rdT('competitor', 'competitor')} ${rm.comp})` : ''}</span>
        <span class="px-2 py-0.5 rounded-md bg-[#F7F6F2] border border-warmborder text-muted">🏆 ${rdT('मेरे टॉप वीडियो', 'My top videos')}: ${rm.own}</span>
        ${rm.cached ? `<span class="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700">♻ ${rdT('कैश से, 0 quota', 'from cache, 0 quota')}</span>` : ''}
        ${rm.quotaSkipped ? `<span class="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800">⚠ ${rdT('YouTube quota बचाने के लिए खोज छोड़ी', 'search skipped to save YouTube quota')}</span>` : ''}
        ${rm.provider ? `<span class="px-2 py-0.5 rounded-md bg-[#F7F6F2] border border-warmborder text-muted">🤖 ${escapeHtml(rm.provider)}</span>` : ''}
      </div>` : ''}
      ${ideas.length ? '' : `<div class="p-4 rounded-xl bg-[#F7F6F2] border border-warmborder text-center text-[11px] text-muted leading-relaxed">${rdT('अभी कोई विषय नहीं। "ट्रेंड स्कैन करें" दबाएँ। बेहतर नतीजों के लिए ऊपर 3-5 Competitors जोड़कर एक बार "Scan" कर लें।', 'No topics yet. Press "Scan trends". For better results add 3-5 competitors above and press Scan once.')}</div>`}
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        ${ideas.map((it, i) => {
          const kb = kindBadge[it.kind] || kindBadge.inspired;
          const sc = Number(it.score) || 0;
          return `
          <div class="p-4 rounded-xl bg-[#F7F6F2] border border-warmborder flex flex-col justify-between gap-3">
            <div class="space-y-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-[10px] font-bold px-2 py-0.5 rounded-md ${kb[0]}">${kb[1]}</span>
                ${sc ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-md ${sc >= 8 ? 'bg-crimson text-white' : sc >= 6 ? 'bg-amber-100 text-amber-800' : 'bg-white border border-warmborder text-muted'}">⭐ ${sc}/10</span>` : ''}
                ${it.format && SCRIPT_FORMATS[it.format] ? `<span class="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white border border-warmborder text-muted">${escapeHtml(SCRIPT_FORMATS[it.format].label.split(' (')[0])}</span>` : ''}
              </div>
              <div class="text-xs font-bold text-ink leading-snug">${escapeHtml(it.topic || '')}</div>
              ${it.angle ? `<p class="text-[11px] text-ink/80">${escapeHtml(it.angle)}</p>` : ''}
              ${it.why ? `<p class="text-[10px] text-emerald-700"><b>${rdT('क्यों यह विषय', 'Why this topic')}:</b> ${escapeHtml(it.why)}</p>` : ''}
              ${it.evidence ? `<p class="text-[10px] text-sky-700"><b>${rdT('प्रमाण', 'Evidence')}:</b> ${escapeHtml(it.evidence)}</p>` : ''}
              ${it.ref ? `<a href="${escapeHtml(ytOpenUrl(it.ref.id))}" target="_blank" rel="noopener noreferrer" class="block text-[10px] text-muted hover:underline">↗ "${escapeHtml(String(it.ref.title || '').slice(0, 70))}" — ${escapeHtml(it.ref.channel || '')} • ${fmtCount(it.ref.views)} views · ${it.ref.vph}/hr</a>` : ''}
              ${it.own ? `<a href="${escapeHtml(studioVideoUrl(it.own.id))}" target="_blank" rel="noopener noreferrer" class="block text-[10px] text-muted hover:underline">🏆 ${rdT('आपका वीडियो', 'Your video')}: "${escapeHtml(String(it.own.title || '').slice(0, 60))}" • ${fmtCount(it.own.perDay)}/${rdT('दिन', 'day')}${it.own.x ? ` · ${it.own.x}×` : ''}</a>` : ''}
            </div>
            <div class="flex gap-1.5">
              <button data-idea-script="${i}" class="idea-script-btn flex-1 py-1.5 rounded-lg text-[11px] font-bold bg-crimson text-white">📝 ${rdT('स्क्रिप्ट', 'Script')}</button>
              <button data-pl-act="ib-save" data-i="${i}" title="${rdT('Idea Bank में सेव करें (वहाँ से Planner में भेजें)', 'Save to Idea Bank (send to Planner from there)')}" class="px-2 py-1.5 rounded-lg text-[11px] font-bold bg-white border border-warmborder text-ink">💡 ${rdT('सेव', 'Save')}</button>
              ${it.ref ? `<button data-xray-vid="${escapeHtml(it.ref.id)}" class="xray-btn px-2 py-1.5 rounded-lg text-[11px] font-bold bg-white border border-warmborder text-ink">🔍 X-Ray</button>` : ''}
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>
    ${renderIdeaBankCard()}
  `;
}

// ============================================================================
// VIEW 7: SCRIPT ARCHITECT (in-app timestamped structure via the AI router + optional master prompt)
// ============================================================================
const SCRIPT_FORMATS = {
  documentary: { label: 'Documentary (8–12 मिनट)', min: 10 },
  explainer: { label: 'Explainer (6-8 मिनट)', min: 7 },
  reply: { label: 'Reply / खंडन वीडियो', min: 10 },
  short: { label: 'YouTube Short (60 सेकंड)', min: 1 },
  podcast: { label: 'Podcast / बातचीत', min: 15 },
  live: { label: 'Live / क्लास (रूपरेखा)', min: 45 }
};
const BP_UI = { tab: 'outline' };
const bpT = (hi, en) => (window.ssiroPick ? window.ssiroPick(hi, en) : hi);
const bpTok = (t) => (String(t || '').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).filter(w => w.length >= 3);
// Vault evidence (Research → Evidence Vault) that fits this topic; used by the AI and shown to the user
function bpVaultEvidence(bp, limit = 8) {
  if (typeof rsMatch !== 'function') return [];
  const q = `${bp.topic || ''} ${bp.angle || ''} ${bp.refTitle || ''}`;
  try { return rsMatch(q, limit, 1); } catch (e) { return []; }
}
// Own videos on the same topic (for end-screen / "पिछला वीडियो" cues), from synced data — no API call
function bpRelatedOwnVideos(topic, limit = 3) {
  const q = new Set(bpTok(topic)); if (!q.size) return [];
  return (state.videos || []).filter(v => v && v.title).map(v => ({ v, s: bpTok(v.title).filter(w => q.has(w)).length }))
    .filter(x => x.s >= 2).sort((a, b) => b.s - a.s || (b.v.views || 0) - (a.v.views || 0)).slice(0, limit).map(x => x.v);
}
// Fix timestamps so they always add up to the target length: hook first, CTA last, sections share the middle
// (keeping the AI's relative section lengths when they make sense).
function bpNormalizeGuide(g, minutes) {
  const total = Math.max(30, Math.round((Number(minutes) || 10) * 60));
  const isShort = total <= 90;
  const hookEnd = isShort ? 5 : 30;
  const ctaLen = isShort ? 5 : Math.min(45, Math.max(20, Math.round(total * 0.05)));
  let secs = Array.isArray(g.sections) && g.sections.length ? g.sections
    : (Array.isArray(g.beats) ? g.beats.map(b => ({ title: b.title, points: [b.whatToSay].filter(Boolean), evidence: b.evidenceToShow ? [{ cite: '', show: b.evidenceToShow }] : [] })) : []);
  secs = secs.filter(s => s && (s.title || (s.points || []).length)).slice(0, 12);
  const avail = Math.max(secs.length * 5, total - hookEnd - ctaLen);
  const w = secs.map(s => { const a = tsToSec(s.start), b = tsToSec(s.end); return (isFinite(a) && isFinite(b) && b > a) ? b - a : 0; });
  const okW = secs.length && w.every(x => x > 0);
  const sum = okW ? w.reduce((a, b) => a + b, 0) : (secs.length || 1);
  let t = hookEnd;
  secs.forEach((s, i) => {
    const st = Math.round(t); t += avail * (okW ? w[i] : 1) / sum;
    s.start = secToTs(st); s.end = secToTs(Math.round(t));
    s.points = (Array.isArray(s.points) ? s.points : [s.points]).map(x => String(x || '').trim()).filter(Boolean);
    s.evidence = (Array.isArray(s.evidence) ? s.evidence : []).filter(e => e && (e.cite || e.show));
  });
  g.sections = secs;
  g.hookWindow = `0:00–${secToTs(hookEnd)}`;
  g.ctaWindow = `${secToTs(hookEnd + avail)}–${secToTs(hookEnd + avail + ctaLen)}`;
  g.totalLen = secToTs(hookEnd + avail + ctaLen);
  return g;
}
// The structure as plain text — this is what the user edits, copies, saves and fact-checks
function bpGuideToText(bp) {
  const g = bp.guide || {}, L = [];
  const isShort = (Number(bp.minutes) || 10) <= 1.5;
  L.push(`📜 ${bp.topic || ''}`);
  L.push(`फ़ॉर्मेट: ${(SCRIPT_FORMATS[bp.format] || SCRIPT_FORMATS.documentary).label} · कुल लगभग ${g.totalLen || (bp.minutes || 10) + ':00'}`);
  if ((g.titleOptions || []).length) L.push('', 'टाइटल विकल्प:', ...g.titleOptions.map((x, i) => `${i + 1}. ${x}`));
  if (g.coreQuestion) L.push('', `मुख्य सवाल: ${g.coreQuestion}`);
  if (g.audiencePromise) L.push(`दर्शक को क्या मिलेगा: ${g.audiencePromise}`);
  L.push('', `[${g.hookWindow || '0:00–0:30'}] हुक (पहले ${isShort ? '5' : '30'} सेकंड)`);
  if (g.hook30) L.push(g.hook30);
  if (g.hookVisual) L.push(`🎬 स्क्रीन पर: ${g.hookVisual}`);
  (g.sections || []).forEach((s, i) => {
    L.push('', `[${s.start}–${s.end}] ${i + 1}. ${s.title || ''}`);
    (s.points || []).forEach(p => L.push(`• ${p}`));
    (s.evidence || []).forEach(e => L.push(`📌 प्रमाण: ${e.cite || '—'}${e.show ? ` → दिखाएँ: ${e.show}` : ''}${e.vault ? ' (मेरे Vault से)' : e.cite ? ' [जाँचें]' : ''}`));
    if (s.broll) L.push(`🎞 B-roll: ${s.broll}`);
    if (s.onScreenText) L.push(`🔤 स्क्रीन टेक्स्ट: ${s.onScreenText}`);
    if (s.patternInterrupt) L.push(`⚡ पैटर्न इंटरप्ट: ${s.patternInterrupt}`);
  });
  L.push('', `[${g.ctaWindow || ''}] अंत / CTA`);
  if (g.cta) L.push(g.cta);
  if ((g.endScreen || []).length) L.push(`▶ एंड-स्क्रीन: ${g.endScreen.join(' | ')}`);
  if ((g.mustCite || []).length) L.push('', 'ज़रूर उद्धृत करें:', ...g.mustCite.map(x => `- ${x}`));
  if ((g.avoid || []).length) L.push('', 'इनसे बचें:', ...g.avoid.map(x => `- ${x}`));
  if ((g.proofChecklist || []).length) L.push('', 'रिकॉर्डिंग से पहले जुटाएँ (प्रूफ़ चेकलिस्ट):', ...g.proofChecklist.map(x => `☐ ${x}`));
  return L.join('\n');
}
function buildScriptMasterPrompt(bp) {
  const fmt = SCRIPT_FORMATS[bp.format] || SCRIPT_FORMATS.documentary;
  const mins = Number(bp.minutes) || fmt.min;
  const words = Math.round(mins * 140);
  const g = bp.guide || null;
  const x = bp.refVideoId ? state.videoXray?.[bp.refVideoId] : null;
  const channelName = state.oauth.channelTitle || 'Sanaatan Samiksha';
  const lang = bp.lang || 'Hindi (Devanagari)';
  const vault = bpVaultEvidence(bp, 8);
  const parts = [];
  parts.push(`You are my scriptwriter AND video edit planner for my ${lang} YouTube channel "${channelName}" (ancient Indian history, archaeology, inscriptions — evidence first, calm and respectful tone).
Write everything now in one reply. Do not ask me questions first.`);
  parts.push(`=== VIDEO ===
Topic / working title: ${bp.topic}
Format: ${fmt.label} — target about ${mins} minute(s) ≈ ${words} spoken words (140 words per minute).
${bp.angle ? `My angle / stance: ${bp.angle}` : ''}
${bp.notes ? `My research notes & evidence (use these, they are my sources):\n${bp.notes}` : ''}
${vault.length ? `My Evidence Vault entries on this topic (verified by me — cite these first):\n${vault.map(e => '- ' + rsCite(e)).join('\n')}` : ''}`.replace(/\n{2,}/g, '\n').trim());
  if (bp.refTitle) {
    parts.push(`=== REPLY CONTEXT ===
This video answers / is inspired by: "${bp.refTitle}" (${bp.refChannel || 'another channel'}).
${x?.issues?.length ? `Points to answer (verify each before using):\n${x.issues.map(it => `- ${it.time || ''} ${it.detailHindi || ''} (check: ${it.checkWith || 'primary source'})`).join('\n')}` : ''}
Answer the claims with evidence. Never insult or mock the other creator; name the claim, not the person's character.`);
  }
  if (g && (g.sections || []).length) {
    parts.push(`=== STRUCTURE TO FOLLOW (keep these timestamps) ===\n${bp.outlineText && bp.outlineTopic === bp.topic ? bp.outlineText : bpGuideToText(bp)}`);
  } else if (g && (g.beats || []).length) {
    parts.push(`=== BLUEPRINT TO FOLLOW ===
Core question: ${g.coreQuestion || ''}
Story beats:${g.beats.map((b, i) => `\n${i + 1}. ${b.title || ''} — say: ${b.whatToSay || ''} | show: ${b.evidenceToShow || ''}`).join('')}
Ending / CTA idea: ${g.ctaIdea || ''}`);
  }
  parts.push(`=== WRITING RULES (human, not AI) ===
- Write the way I actually speak to my viewers: short spoken sentences, simple everyday ${lang.startsWith('Hindi') ? 'Hindi (Sanskrit/Urdu words only where natural)' : lang}, direct "आप", real curiosity.
- First 30 seconds: a sharp question or surprising fact + why it matters + what the viewer will see; no greetings, no "आज हम जानेंगे", no "दोस्तों स्वागत है".
- Every 60-90 seconds add a small re-hook (a question, a contrast, "लेकिन असली बात यहाँ है…").
- Banned clichés: "आज हम जानेंगे", "गहन विश्लेषण", "99% लोग नहीं जानते", "चौंकाने वाला सच", "अंत तक देखें".
- Tone: confident, fair, respectful to every community and faith; present opposing views honestly before answering them.`);
  parts.push(`=== FACT RULES ===
- Use only facts from my notes, my Vault entries or well-established scholarship. Never invent quotes, dates, numbers, inscriptions or book names.
- After each factual sentence add the source in brackets: [स्रोत: book/author/page, inscription, report]. If the source is not from my notes/Vault, write it as [स्रोत: ... — जाँचें] so I verify it before recording.
- If you are not sure, write [VERIFY: what to check] instead of guessing.`);
  parts.push(`=== DELIVER IN 4 PARTS ===
PART A — RECORDING SCRIPT (धारा-प्रवाह): the continuous narration exactly as I will speak it, in paragraphs, no scene labels. Mark natural pauses with "…". About ${words} words.

PART B — SCENE-BY-SCENE EDIT PLAN as a table with columns:
# | समय (mm:ss–mm:ss) | Narration (exact words from Part A) | Visual on screen | प्रमाण / Screenshot (exact source, page, inscription line — or "—") | On-screen text (max 5 words) | B-roll: stock search term or AI image prompt | Music & SFX | Transition | Editor note
Rules: a new visual every 3-6 seconds; faster cuts in the first 30 seconds; every factual claim gets a proof scene (screenshot of the book page / inscription / report / map); timings follow 140 words per minute; together the scenes must cover ALL of Part A with no gaps.

PART C — EDITOR JSON: the same scenes as a JSON array in one code block:
[{"n":1,"start":"00:00","end":"00:04","narration":"","visual":"","proof":"","onScreenText":"","broll":"","aiImagePrompt":"","music":"","sfx":"","transition":"","note":""}]

PART D — PROOF CHECKLIST: every screenshot / document / map I must collect before editing, with where to find it.`);
  return parts.join('\n\n');
}
// Builds the script structure in the app via the shared AI router
async function bpGenerateGuide(bp) {
  const fmt = SCRIPT_FORMATS[bp.format] || SCRIPT_FORMATS.documentary;
  const mins = Number(bp.minutes) || fmt.min;
  const isShort = mins <= 1.5;
  const nSec = isShort ? '3 to 4' : mins <= 8 ? '4 to 6' : mins <= 20 ? '6 to 9' : '8 to 12';
  const x = bp.refVideoId ? state.videoXray?.[bp.refVideoId] : null;
  const vault = bpVaultEvidence(bp, 10);
  const own = bpRelatedOwnVideos(`${bp.topic} ${bp.angle || ''}`);
  const channelName = state.oauth.channelTitle || 'Sanaatan Samiksha';
  const lang = bp.lang || 'Hindi (Devanagari)';
  const res = await runMasterAI({
    taskType: 'reasoning', json: true, maxTokens: 4500,
    progressLabel: { hi: 'स्क्रिप्ट का ढाँचा बना रहा है', en: 'Building the script structure' },
    systemPrompt: `You are the senior story editor of the ${lang} YouTube channel "${channelName}" (ancient Indian history, archaeology, inscriptions; evidence first; calm, respectful). Plan a video the creator will record. All spoken text in ${lang === 'English' ? 'simple English' : lang === 'Hinglish' ? 'natural Hinglish (Roman Hindi)' : 'simple spoken Hindi in Devanagari'}.
Return STRICT JSON only:
{"titleOptions":["3 honest, curiosity-driven titles, max 70 chars"],"coreQuestion":"the one question the video answers","audiencePromise":"what the viewer gains by the end","hook30":"the exact spoken hook for the first ${isShort ? '5' : '30'} seconds (${isShort ? '15-20' : '60-80'} words): a sharp question or surprising fact, why it matters, what they will see. No greetings, no 'आज हम जानेंगे'. Follow HOOK SHAPES below","hookVisual":"what is on screen during the hook","sections":[{"title":"short section title","start":"mm:ss","end":"mm:ss","points":["2-4 talking points: what to say, in plain spoken language"],"evidence":[{"cite":"V3 for a Vault entry, else a well-known primary source (inscription / text with chapter / excavation report / scholar)","show":"what to show on screen: page screenshot, inscription photo, map, site photo"}],"broll":"B-roll: stock search term or AI image prompt","onScreenText":"max 5 words","patternInterrupt":"re-hook at the end of this section: a question, contrast or visual switch that keeps viewers watching"}],"cta":"natural spoken ending + one clear call to action","endScreen":["which of my own videos to link at the end, by exact title, if any fit"],"mustCite":["key sources for this video"],"avoid":["clichés, unverified claims or sensitive framings to avoid"],"proofChecklist":["each screenshot / document / map to collect before recording"]}
Rules: ${nSec} sections whose timestamps fit ${mins} minute(s) after the hook; every factual point gets an evidence item; cite the creator's Vault entries by id (V1, V2…) wherever they fit and never invent page numbers, quotes, dates or inscriptions; banned clichés: "आज हम जानेंगे", "गहन विश्लेषण", "99% लोग नहीं जानते", "चौंकाने वाला सच", "अंत तक देखें"; respectful to every community and faith; in a reply, answer claims, never the person.
${HOOK_GUIDE}`,
    userPrompt: [`Topic: ${bp.topic}`, `Format: ${fmt.label}, about ${mins} minute(s)`, `Angle: ${bp.angle || '-'}`,
      bp.notes ? `My notes / sources:\n${bp.notes.slice(0, 4000)}` : '',
      `My Evidence Vault (verified by me):\n${vault.length ? vault.map((e, i) => `V${i + 1}. ${e.title} — ${e.source}${e.ref ? ', ' + e.ref : ''}`).join('\n') : '(nothing on this topic yet)'}`,
      own.length ? `My own related videos:\n${own.map(v => `- ${v.title}`).join('\n')}` : '',
      bp.refTitle ? `This video replies to / is inspired by: "${bp.refTitle}" (${bp.refChannel || ''})` : '',
      x?.issues?.length ? `Its weak points (verify before using): ${x.issues.map(i => `${i.time || ''} ${i.detailHindi || ''}`).join(' | ')}` : ''].filter(Boolean).join('\n\n'),
    demoFallbackFn: () => ''
  });
  if (!aiOk(res)) return { ok: false, err: bpT('AI अभी उपलब्ध नहीं — 24/7 Kit में AI key देखें। नीचे Master Prompt तैयार है।', 'AI unavailable — check the AI key in 24/7 Kit. The Master Prompt below is ready.') };
  let j = null; try { j = extractJsonFromAI(res.text); } catch (e) {}
  if (!j || !((Array.isArray(j.sections) && j.sections.length) || (Array.isArray(j.beats) && j.beats.length))) {
    return { ok: false, raw: String(res.text || '').trim(), provider: res.providerUsed, err: bpT('AI का जवाब ढाँचे में नहीं आया — उसका टेक्स्ट एडिटर में रख दिया है, या फिर से बनाएँ।', 'The AI reply was not structured — its text is in the editor; or build again.') };
  }
  // "V3" → the real Vault citation, so the saved text stands on its own
  (j.sections || []).forEach(s => (Array.isArray(s.evidence) ? s.evidence : []).forEach(e => {
    const m = String(e.cite || '').match(/^\s*V\s*(\d+)\b/i), hit = m ? vault[Number(m[1]) - 1] : null;
    if (hit) { e.cite = rsCite(hit); e.vault = true; } else if (m) e.cite = '';
  }));
  ['titleOptions', 'mustCite', 'avoid', 'proofChecklist', 'endScreen'].forEach(k => { j[k] = (Array.isArray(j[k]) ? j[k] : []).map(v => String(v || '').trim()).filter(Boolean).slice(0, 12); });
  return { ok: true, guide: bpNormalizeGuide(j, mins), provider: res.providerUsed, vaultUsed: vault.length };
}

function bpVaultBoxHtml(topic, vault) {
  return `
        <div class="text-[11px] font-bold text-ink">🗄 ${bpT('Vault से मिलते प्रमाण', 'Matching Vault evidence')} · ${vault.length}</div>
        ${vault.length ? vault.map(e => `<div class="text-[10px] text-ink/80 leading-snug">📌 ${escapeHtml(e.title)} — <b>${escapeHtml(e.source)}</b>${e.ref ? ', ' + escapeHtml(e.ref) : ''}</div>`).join('') + `<div class="text-[10px] text-muted">${bpT('ये ढाँचा बनाते समय AI को अपने-आप भेजे जाते हैं।', 'These are sent to the AI automatically.')}</div>`
          : `<div class="text-[10px] text-muted leading-relaxed">${topic ? bpT('इस विषय पर Vault में कोई प्रमाण नहीं मिला। Research → प्रमाण Vault में प्रमाण जोड़ें — तब ढाँचे में आपके अपने स्रोत लगेंगे।', 'No Vault evidence for this topic. Add some in Research → Vault so your own sources get cited.') : bpT('विषय लिखते ही आपके Evidence Vault से मिलते प्रमाण यहाँ दिखेंगे।', 'Matching evidence from your Vault appears here once you type a topic.')}</div>`}`;
}
function renderScriptView() {
  const bp = state.scriptBp || {};
  const topic = bp.topic || state.scriptTopic || '';
  const g = bp.guide || null;
  const prompt = topic ? buildScriptMasterPrompt({ ...bp, topic }) : '';
  const vault = topic ? bpVaultEvidence({ ...bp, topic }, 8) : [];
  const saved = Array.isArray(bp.saved) ? bp.saved : [];
  const outline = String(bp.outlineText || '');
  const fmtOpts = Object.entries(SCRIPT_FORMATS).map(([k, f]) => `<option value="${k}" ${(bp.format || 'documentary') === k ? 'selected' : ''}>${f.label}</option>`).join('');
  const langOpts = ['Hindi (Devanagari)', 'Hinglish', 'English'].map(l => `<option ${(bp.lang || 'Hindi (Devanagari)') === l ? 'selected' : ''}>${l}</option>`).join('');
  const lbl = (t) => `<label class="text-[11px] font-bold text-muted uppercase tracking-wide block mb-1">${t}</label>`;
  const chip = 'px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder text-ink';
  const hasSections = g && (g.sections || []).length;
  const structured = hasSections ? `
    <div class="space-y-2.5 text-xs">
      ${(g.titleOptions || []).length ? `<div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder"><div class="text-[10px] font-bold text-muted mb-1">${bpT('टाइटल विकल्प', 'TITLE OPTIONS')}</div>${g.titleOptions.map((t, i) => `<div class="text-[11px] font-semibold text-ink">${i + 1}. ${escapeHtml(t)}</div>`).join('')}</div>` : ''}
      ${g.coreQuestion ? `<div><b>${bpT('मुख्य सवाल', 'Core question')}:</b> ${escapeHtml(g.coreQuestion)}</div>` : ''}
      <div class="p-3 rounded-xl border-2 border-crimson/40 bg-red-50/40 space-y-1">
        <div class="flex items-center gap-2"><span class="px-1.5 py-0.5 rounded-md bg-crimson text-white text-[10px] font-bold">${escapeHtml(g.hookWindow || '0:00–0:30')}</span><b>🎣 ${bpT('हुक', 'Hook')}</b></div>
        <div class="text-[12px] text-ink leading-relaxed">${escapeHtml(g.hook30 || '')}</div>
        ${g.hookVisual ? `<div class="text-[10px] text-muted">🎬 ${escapeHtml(g.hookVisual)}</div>` : ''}
      </div>
      ${g.sections.map((s, i) => `<div class="p-3 rounded-xl border border-warmborder bg-white space-y-1">
        <div class="flex items-center gap-2"><span class="px-1.5 py-0.5 rounded-md bg-ink text-white text-[10px] font-bold shrink-0">${escapeHtml(s.start)}–${escapeHtml(s.end)}</span><b class="text-ink">${i + 1}. ${escapeHtml(s.title || '')}</b></div>
        ${(s.points || []).length ? `<ul class="list-disc pl-5 text-[11px] text-ink/90 space-y-0.5">${s.points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>` : ''}
        ${(s.evidence || []).map(e => `<div class="text-[10px] ${e.vault ? 'text-emerald-700' : 'text-sky-700'}">📌 ${escapeHtml(e.cite || '—')}${e.show ? ` <span class="text-muted">→ ${escapeHtml(e.show)}</span>` : ''}${e.vault ? ` <b>· Vault</b>` : e.cite ? ` <b>· ${bpT('जाँचें', 'verify')}</b>` : ''}</div>`).join('')}
        ${s.broll ? `<div class="text-[10px] text-muted">🎞 ${escapeHtml(s.broll)}</div>` : ''}
        ${s.onScreenText ? `<div class="text-[10px] text-muted">🔤 ${escapeHtml(s.onScreenText)}</div>` : ''}
        ${s.patternInterrupt ? `<div class="text-[10px] font-semibold text-amber-700">⚡ ${escapeHtml(s.patternInterrupt)}</div>` : ''}
      </div>`).join('')}
      <div class="p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-1">
        <div class="flex items-center gap-2"><span class="px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold">${escapeHtml(g.ctaWindow || '')}</span><b>📣 ${bpT('अंत / CTA', 'Ending / CTA')}</b></div>
        <div class="text-[11px] text-ink">${escapeHtml(g.cta || '')}</div>
        ${(g.endScreen || []).length ? `<div class="text-[10px] text-muted">▶ ${escapeHtml(g.endScreen.join(' | '))}</div>` : ''}
      </div>
      ${(g.proofChecklist || []).length ? `<div><b>☐ ${bpT('प्रूफ़ चेकलिस्ट', 'Proof checklist')}</b><ul class="list-disc pl-5 text-[11px]">${g.proofChecklist.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul></div>` : ''}
      ${(g.avoid || []).length ? `<div class="text-[11px]"><b>${bpT('इनसे बचें', 'Avoid')}:</b> ${escapeHtml(g.avoid.join('; '))}</div>` : ''}
    </div>` : (g && (g.beats || []).length ? `<div class="text-xs space-y-1"><b>Beats</b><ol class="list-decimal pl-5 space-y-1">${g.beats.map(b => `<li><b>${escapeHtml(b.title || '')}</b> — ${escapeHtml(b.whatToSay || '')}</li>`).join('')}</ol><div class="text-[10px] text-muted">${bpT('यह पुराना ब्लूप्रिंट है — नया टाइमस्टैम्प वाला ढाँचा बनाने के लिए फिर से बनाएँ दबाएँ।', 'Old blueprint — build again for the timestamped structure.')}</div></div>` : '');
  return `
    ${moduleHeader('script')}
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div class="lg:col-span-5 space-y-4">
      <div class="bento-card p-5 space-y-3">
        <div>${lbl(bpT('विषय', 'Topic'))}<input id="bpTopicIn" type="text" value="${escapeHtml(topic)}" placeholder="${bpT('जैसे: अशोक के शिलालेखों में "देवानंपिय" कौन?', 'e.g. Who is "Devanampiya" in Ashoka\'s edicts?')}" class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs" /></div>
        ${bp.refTitle ? `<div class="flex items-center gap-2 p-2 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-800"><span class="truncate flex-1">↩ ${escapeHtml(bp.refTitle)}${state.videoXray?.[bp.refVideoId] ? ' · X-Ray' : ''}</span><button id="bpClearRefBtn" class="font-bold shrink-0">✕</button></div>` : ''}
        <div class="grid grid-cols-3 gap-2">
          <div class="col-span-2">${lbl(bpT('फ़ॉर्मेट', 'Format'))}<select id="bpFormatSel" class="w-full px-2 py-2 rounded-xl border border-warmborder text-xs bg-white">${fmtOpts}</select></div>
          <div>${lbl(bpT('मिनट', 'Minutes'))}<input id="bpMinutesIn" type="number" min="1" max="120" value="${escapeHtml(String(bp.minutes || (SCRIPT_FORMATS[bp.format || 'documentary'] || {}).min || 10))}" class="w-full px-2 py-2 rounded-xl border border-warmborder text-xs" /></div>
        </div>
        <div>${lbl(bpT('भाषा', 'Language'))}<select id="bpLangSel" class="w-full px-2 py-2 rounded-xl border border-warmborder text-xs bg-white">${langOpts}</select></div>
        <div>${lbl(bpT('मेरा दृष्टिकोण', 'Angle'))}<textarea id="bpAngleIn" rows="2" placeholder="${bpT('वैकल्पिक — आप क्या साबित/स्पष्ट करना चाहते हैं', 'Optional — what you want to prove/clarify')}" class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs">${escapeHtml(bp.angle || '')}</textarea></div>
        <div>${lbl(bpT('स्रोत और नोट्स', 'Sources & Notes'))}<textarea id="bpNotesIn" rows="4" placeholder="${bpT('वैकल्पिक — ग्रंथ, पृष्ठ, शिलालेख, रिपोर्ट', 'Optional — book, page, inscription, report')}" class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs">${escapeHtml(bp.notes || '')}</textarea></div>
        <button id="bpGuideBtn" class="w-full py-2.5 rounded-xl text-xs font-bold bg-crimson hover:bg-red-600 text-white">🧭 ${g ? bpT('ढाँचा फिर से बनाएँ', 'Rebuild structure') : bpT('स्क्रिप्ट ढाँचा बनाएँ', 'Build script structure')}</button>
        ${bp.guideErr ? `<div class="text-[11px] p-2 rounded-xl bg-red-50 text-crimson">⚠️ ${escapeHtml(bp.guideErr)}</div>` : ''}
        ${infoToggle(bpT('ऐप 30 सेकंड का हुक, टाइमस्टैम्प वाले सेक्शन, हर बिंदु पर प्रमाण (आपके Evidence Vault से), B-roll, पैटर्न इंटरप्ट और CTA बनाता है। टेक्स्ट को एडिट, कॉपी और सेव कर सकते हैं। शब्दशः पूरी स्क्रिप्ट चाहिए तो नीचे का Master Prompt Claude / ChatGPT / Gemini में भेजें।', 'The app builds a 30-sec hook, timestamped sections, evidence for each point (from your Evidence Vault), B-roll, pattern interrupts and a CTA. Edit, copy and save the text. For a word-by-word script, send the Master Prompt below to Claude / ChatGPT / Gemini.'), bpT('कैसे काम करता है', 'How it works'))}
      </div>
      <div id="bpVaultBox" class="bento-card p-4 space-y-1.5">${bpVaultBoxHtml(topic, vault)}</div>
      ${saved.length ? `<div class="bento-card p-4 space-y-1.5">
        <div class="text-[11px] font-bold text-ink">💾 ${bpT('सेव किए ढाँचे', 'Saved structures')} · ${saved.length}</div>
        ${saved.map(s => `<div class="flex items-center gap-2 p-2 rounded-xl bg-[#F7F6F2] border border-warmborder">
          <div class="flex-1 min-w-0"><div class="text-[11px] font-semibold text-ink truncate">${escapeHtml(s.topic || '—')}</div><div class="text-[9px] text-muted">${escapeHtml(new Date(s.at || 0).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))}</div></div>
          <button data-bp-load="${escapeHtml(s.id)}" class="bp-load-btn ${chip} shrink-0">${bpT('खोलें', 'Open')}</button>
          <button data-bp-del="${escapeHtml(s.id)}" class="bp-del-btn text-muted hover:text-crimson text-xs shrink-0">✕</button></div>`).join('')}
      </div>` : ''}
      </div>
      <div class="lg:col-span-7 space-y-4">
        ${outline || g ? `<div class="bento-card p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="min-w-0"><h2 class="text-sm font-bold text-ink">📜 ${bpT('स्क्रिप्ट ढाँचा', 'Script structure')}</h2><div class="text-[10px] text-muted truncate">${escapeHtml(bp.outlineTopic || topic)}${bp.guideProvider ? ' · ' + escapeHtml(bp.guideProvider) : ''}</div></div>
            <div class="flex flex-wrap gap-1.5">
              <button id="bpCopyBtn" class="${chip}">📋 ${bpT('कॉपी', 'Copy')}</button>
              <button id="bpSaveBtn" class="${chip}">💾 ${bpT('सेव', 'Save')}</button>
              <button id="bpDownloadBtn" class="${chip}">⬇ .txt</button>
              <button id="bpFactBtn" class="${chip}">✔ ${bpT('फ़ैक्ट-चेक', 'Fact-check')}</button>
            </div>
          </div>
          ${hasSections || (g && (g.beats || []).length) ? `<div class="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#F1F0EC]">
            <button data-bp-tab="outline" class="bp-tab-btn py-1.5 rounded-full text-[11px] font-bold text-ink ${BP_UI.tab !== 'edit' ? 'bg-white shadow-xs' : ''}">🧱 ${bpT('ढाँचा', 'Structure')}</button>
            <button data-bp-tab="edit" class="bp-tab-btn py-1.5 rounded-full text-[11px] font-bold text-ink ${BP_UI.tab === 'edit' ? 'bg-white shadow-xs' : ''}">✏️ ${bpT('टेक्स्ट एडिट करें', 'Edit text')}</button>
          </div>` : ''}
          ${(hasSections || (g && (g.beats || []).length)) && BP_UI.tab !== 'edit' ? `${bp.outlineEdited ? `<div class="text-[10px] p-2 rounded-lg bg-amber-50 text-amber-800">${bpT('आपने टेक्स्ट बदला है — कॉपी/सेव/फ़ैक्ट-चेक आपके बदले हुए टेक्स्ट पर होगा। उसे देखने के लिए "टेक्स्ट एडिट करें" खोलें।', 'You edited the text — copy/save/fact-check use your edited text. Open "Edit text" to see it.')}</div>` : ''}${structured}`
            : `<textarea id="bpOutlineTa" rows="22" class="w-full p-3 rounded-xl border border-warmborder text-[12px] leading-relaxed font-mono bg-[#FCFBF8]">${escapeHtml(outline)}</textarea>
               ${bp.outlineEdited && g ? `<button id="bpResetOutlineBtn" class="${chip}">↺ ${bpT('AI वाला टेक्स्ट वापस लाएँ', 'Restore AI text')}</button>` : ''}`}
        </div>` : `<div class="bento-card p-6 text-center space-y-1.5"><div class="text-2xl">📜</div><div class="text-xs font-bold text-ink">${bpT('अभी कोई ढाँचा नहीं', 'No structure yet')}</div><div class="text-[11px] text-muted leading-relaxed">${bpT('बाईं ओर विषय लिखें और "स्क्रिप्ट ढाँचा बनाएँ" दबाएँ। Trend Reader के आइडिया पर "📝 Script" दबाकर भी विषय यहाँ आ जाता है।', 'Type a topic on the left and press "Build script structure". You can also press "📝 Script" on a Trend Reader idea.')}</div></div>`}
        <details class="bento-card p-5 space-y-3">
          <summary class="text-sm font-bold text-ink cursor-pointer">🚀 Master Prompt <span class="text-[10px] font-semibold text-muted">· ${bpT('शब्दशः पूरी स्क्रिप्ट के लिए (वैकल्पिक)', 'for a word-by-word script (optional)')}</span></summary>
          <div class="space-y-3 pt-3">
          ${aiSendButtons('send-prompt-btn', 'data-send-prompt', !prompt)}
          <pre id="bpPromptPre" class="p-4 rounded-xl bg-[#F7F6F2] border border-warmborder text-[11px] leading-relaxed max-h-96 overflow-y-auto scrollbar-thin whitespace-pre-wrap">${escapeHtml(prompt || bpT('Prompt बनाने के लिए विषय लिखें।', 'Enter a topic to generate the prompt.'))}</pre>
          ${infoToggle(bpT('लंबा prompt हो तो Claude / ChatGPT खुलने पर चैट बॉक्स में Paste करें (prompt पहले से कॉपी रहता है)। Gemini में Chrome extension अपने-आप भर देता है।', 'For a long prompt, paste it into Claude / ChatGPT (it is already copied). In Gemini the Chrome extension fills it in.'))}
          </div>
        </details>
      </div>
    </div>
  `;
}
// Script Architect events (called from bindEvents in 08-app-init.js)
function bindScriptViewEvents() {
  const bpRead = () => {
    const bp = state.scriptBp = state.scriptBp || {};
    const val = (id) => document.getElementById(id)?.value;
    const prevTopic = bp.topic || '';
    if (val('bpTopicIn') !== undefined) bp.topic = val('bpTopicIn').trim();
    // A new topic (no word in common with the old one) drops the old reply video, so the Master Prompt has no stale REPLY CONTEXT
    if (bp.refTitle && bp.topic !== prevTopic) { const w = (t) => String(t).toLowerCase().split(/\s+/).filter(x => x.length > 1), old = new Set(w(prevTopic)); if (!w(bp.topic).some(x => old.has(x))) { bp.refVideoId = null; bp.refTitle = ''; bp.refChannel = ''; } }
    if (val('bpFormatSel')) bp.format = val('bpFormatSel');
    if (val('bpMinutesIn')) bp.minutes = Math.max(1, Math.min(120, Number(val('bpMinutesIn')) || 10));
    if (val('bpLangSel')) bp.lang = val('bpLangSel');
    if (val('bpAngleIn') !== undefined) bp.angle = val('bpAngleIn').trim();
    if (val('bpNotesIn') !== undefined) bp.notes = val('bpNotesIn').trim();
    state.scriptTopic = bp.topic || '';
    return bp;
  };
  let refreshT = null;
  const bpRefreshPrompt = () => { clearTimeout(refreshT); refreshT = setTimeout(() => { const bp = bpRead(); const pre = document.getElementById('bpPromptPre'); if (pre && bp.topic) pre.textContent = buildScriptMasterPrompt(bp); const vb = document.getElementById('bpVaultBox'); if (vb) vb.innerHTML = bpVaultBoxHtml(bp.topic, bp.topic ? bpVaultEvidence(bp, 8) : []); saveState(); }, 350); };
  ['bpTopicIn', 'bpMinutesIn', 'bpAngleIn', 'bpNotesIn'].forEach(id => document.getElementById(id)?.addEventListener('input', bpRefreshPrompt));
  ['bpFormatSel', 'bpLangSel'].forEach(id => document.getElementById(id)?.addEventListener('change', () => {
    const bp = bpRead();
    if (id === 'bpFormatSel') { bp.minutes = (SCRIPT_FORMATS[bp.format] || {}).min || 10; if (bp.format !== 'reply') { bp.refVideoId = null; bp.refTitle = ''; bp.refChannel = ''; } }
    saveState(); renderAll();
  }));
  document.getElementById('bpClearRefBtn')?.addEventListener('click', () => { const bp = bpRead(); bp.refVideoId = null; bp.refTitle = ''; bp.refChannel = ''; saveState(); renderAll(); });
  const curText = () => { const ta = document.getElementById('bpOutlineTa'); const bp = state.scriptBp || {}; return ta ? ta.value : String(bp.outlineText || (bp.guide ? bpGuideToText(bp) : '')); };
  const bpGuide = document.getElementById('bpGuideBtn');
  if (bpGuide) bpGuide.addEventListener('click', () => withButtonLoading(bpGuide, bpT('ढाँचा बन रहा है…', 'Building…'), async () => {
    const bp = bpRead();
    if (!bp.topic) { showToast(bpT('पहले विषय लिखें', 'Enter a topic'), 'error'); return; }
    if (bp.outlineEdited && bp.outlineText && !confirm(bpT('आपका एडिट किया टेक्स्ट नए ढाँचे से बदल जाएगा। पहले "सेव" कर लें। आगे बढ़ें?', 'Your edited text will be replaced. Save it first. Continue?'))) return;
    bp.guideErr = '';
    let out;
    try { out = await bpGenerateGuide(bp); } catch (e) { out = { ok: false, err: String(e.message || e).slice(0, 160) }; }
    if (!out.ok) {
      bp.guideErr = out.err || '';
      if (out.raw) { bp.outlineText = out.raw; bp.outlineTopic = bp.topic; bp.outlineEdited = true; bp.guide = null; bp.guideProvider = out.provider || ''; BP_UI.tab = 'edit'; }
      saveState(); renderAll(); showToast(out.err || 'Error', 'error'); return;
    }
    bp.guide = out.guide; bp.guideProvider = out.provider; bp.outlineTopic = bp.topic; bp.outlineEdited = false;
    bp.outlineText = bpGuideToText(bp); BP_UI.tab = 'outline';
    saveState(); renderAll();
    showToast(bpT(`ढाँचा तैयार${out.vaultUsed ? ` · Vault के ${out.vaultUsed} प्रमाण` : ''}`, `Structure ready${out.vaultUsed ? ` · ${out.vaultUsed} Vault entries` : ''}`));
  }));
  const ta = document.getElementById('bpOutlineTa');
  if (ta) { let t = null; ta.addEventListener('input', () => { const bp = state.scriptBp = state.scriptBp || {}; bp.outlineText = ta.value; bp.outlineEdited = true; if (!bp.outlineTopic) bp.outlineTopic = bp.topic || ''; clearTimeout(t); t = setTimeout(saveState, 600); }); }
  document.querySelectorAll('.bp-tab-btn').forEach(b => b.addEventListener('click', () => { BP_UI.tab = b.getAttribute('data-bp-tab'); renderAll(); }));
  document.getElementById('bpResetOutlineBtn')?.addEventListener('click', () => { const bp = state.scriptBp || {}; if (!bp.guide) return; bp.outlineText = bpGuideToText(bp); bp.outlineEdited = false; saveState(); renderAll(); });
  document.getElementById('bpCopyBtn')?.addEventListener('click', () => { const t = curText(); if (t.trim()) copyText(t, bpT('ढाँचा कॉपी हो गया', 'Structure copied')); });
  document.getElementById('bpSaveBtn')?.addEventListener('click', () => {
    const bp = state.scriptBp = state.scriptBp || {}, text = curText().trim(); if (!text) return;
    const topic = bp.outlineTopic || bp.topic || '';
    bp.saved = (Array.isArray(bp.saved) ? bp.saved : []).filter(s => !(s.topic === topic && s.text === text));
    bp.saved.unshift({ id: Date.now().toString(36), topic, text: text.slice(0, 15000), at: Date.now(), guide: bp.guide && bp.outlineTopic === topic ? bp.guide : null, format: bp.format, minutes: bp.minutes });
    bp.saved = bp.saved.slice(0, 10);
    saveState(); renderAll(); showToast(bpT('सेव हो गया (आख़िरी 10 रखे जाते हैं)', 'Saved (last 10 are kept)'));
  });
  document.getElementById('bpDownloadBtn')?.addEventListener('click', () => {
    const bp = state.scriptBp || {}, text = curText(); if (!text.trim()) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    a.download = `${String(bp.outlineTopic || bp.topic || 'script').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || 'script'}.txt`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  document.getElementById('bpFactBtn')?.addEventListener('click', () => {
    const text = curText(); if (!text.trim()) return;
    if (typeof RS === 'undefined') { showToast('Research module missing', 'error'); return; }
    RS.script = text; RS.tab = 'fact'; RS.facts = null; RS.err = '';
    state.activeTab = 'research'; saveState(); renderAll(); window.scrollTo(0, 0);
    showToast(bpT('Research में "जाँचें" दबाएँ', 'Press "Check" in Research'), 'info');
  });
  document.querySelectorAll('.bp-load-btn').forEach(b => b.addEventListener('click', () => {
    const bp = state.scriptBp = state.scriptBp || {}, s = (bp.saved || []).find(x => x.id === b.getAttribute('data-bp-load')); if (!s) return;
    if (bp.outlineEdited && bp.outlineText && bp.outlineText !== s.text && !confirm(bpT('अभी का एडिट किया टेक्स्ट बदल जाएगा। आगे बढ़ें?', 'Your current edited text will be replaced. Continue?'))) return;
    Object.assign(bp, { topic: s.topic, outlineTopic: s.topic, outlineText: s.text, guide: s.guide || null, outlineEdited: !s.guide, format: s.format || bp.format, minutes: s.minutes || bp.minutes, guideErr: '', refVideoId: null, refTitle: '', refChannel: '' });
    if (s.guide) bp.outlineEdited = s.text !== bpGuideToText(bp);
    state.scriptTopic = s.topic; BP_UI.tab = s.guide ? 'outline' : 'edit';
    saveState(); renderAll();
  }));
  document.querySelectorAll('.bp-del-btn').forEach(b => b.addEventListener('click', () => {
    const bp = state.scriptBp || {}; bp.saved = (bp.saved || []).filter(x => x.id !== b.getAttribute('data-bp-del')); saveState(); renderAll();
  }));
  document.querySelectorAll('.send-prompt-btn').forEach(btn => btn.addEventListener('click', async () => {
    const bp = bpRead();
    if (!bp.topic) return;
    const prompt = buildScriptMasterPrompt(bp);
    const target = btn.getAttribute('data-send-prompt');
    await copyText(prompt, bpT('Master Prompt कॉपी हो गया!', 'Master Prompt copied!'));
    if (target === 'copy') return;
    const short = prompt.length < 6000;
    let url = '';
    if (target === 'claude') url = short ? `https://claude.ai/new?q=${encodeURIComponent(prompt)}` : 'https://claude.ai/new';
    else if (target === 'chatgpt') url = short ? `https://chatgpt.com/?q=${encodeURIComponent(prompt)}` : 'https://chatgpt.com/';
    else url = 'https://gemini.google.com/app';
    if (target === 'gemini' || (target === 'chatgpt' && !short)) {
      const r = await aiBridgeSend(target, prompt);
      bridgeSendToast(target, r, 0);
      if (r.opened) return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
    if (!short || target === 'gemini') showToast(bpT('Ctrl+V से पेस्ट करके भेजें', 'Paste with Ctrl+V and send'), 'info');
  }));
}

// VIEW 8: COMMENT MONITOR → js/07g-comment-monitor.js (renderCommentsView)

// ============================================================================
// VIEW 8B: SSIRO SMART — LIVE STREAM AI MODERATOR, FACT-CHECKER & VOICE LINKER
// ============================================================================
// ============ SSIRO SMART — LIVE CHAT ASSISTANT (safe by default) ============
const LIVE_STOP = new Set(['है','हैं','का','की','के','को','में','से','पर','और','यह','वह','भी','तो','ही','था','थे','क्या','कौन','कब','कहाँ','क्यों','कैसे','आप','हम','मैं','इस','उस','एक','लिए','नहीं','बात','वीडियो','video','link','लिंक','the','and','for','you','what','why','how','sir','bhai','please','plz','दो','दीजिए','दे','बताओ','बताइए','चाहिए']);
// v231: "bc"/"mc" count as abuse only as a lone lower-case word, never after a year ("268 BC", "2600 bc") or in "MC Escher"
const LIVE_ABUSE = {
  re: /(चूतिया|चुतिया|मादरचोद|बहनचोद|भोसड|गांडू|गाँडू|हरामी|रंडी|कमीने|madarchod|behenchod|bhenchod|chutiya|bhosd|gandu|harami|randi|fuck|bitch)/i,
  short: /(?<![\d०-९][\s.,]{0,3})(?<![\p{L}\p{N}])(?:bc|mc|b\.c\.?|m\.c\.?)(?![\p{L}\p{N}])(?!\s*(?:escher|bce|ce\b|ad\b|era|ईसा|ई\.?\s?पू))/u,
  test(t) { const s = String(t || ''); return this.re.test(s) || this.short.test(s); }
};
// any link outside YouTube is held for you to see — except well-known reference sites (Wikipedia, Archive, ASI, government, universities…)
const LIVE_LINK_OK = /^https?:\/\/(?:[\w-]+\.)*(?:youtube\.com|youtu\.be|wikipedia\.org|wikimedia\.org|wikisource\.org|archive\.org|asi\.nic\.in|[\w-]+\.gov\.in|[\w-]+\.nic\.in|[\w-]+\.ac\.in|[\w-]+\.edu|jstor\.org|britannica\.com|books\.google\.[a-z.]+|sanskritdocuments\.org|gretil\.sub\.uni-goettingen\.de|indianculture\.gov\.in)(?:[\/?#:]|$)/i;
const LIVE_PROMO = {
  re: /(bit\.ly|tinyurl|t\.me\/|wa\.me|whatsapp\s*(me|करो|number)|telegram\s*(join|link)|earn\s*\$|free\s*money|paisa\s*kamao|crypto\s*(invest|trading|earn|profit|signal)|investment\s*plan|सब्सक्राइब\s*करो\s*मेरा|sub\s*4\s*sub)/i,
  test(t) { const s = String(t || ''); return this.re.test(s) || (s.match(/https?:\/\/\S+/gi) || []).some(u => !LIVE_LINK_OK.test(u)); }
};
// question words count only as whole words ("kab" not in "Kabir", "how" not in "show")
const LIVE_QUESTION = /(\?|？|(?<![\p{L}\p{M}])(?:क्या|कौन|कब|कहाँ|कहां|क्यों|क्यूँ|कैसे|किस|किसने|कितने|कितना|बताइए|बताओ|बताएं|प्रमाण|स्रोत|लिंक|वीडियो दो)(?![\p{L}\p{M}])|\b(?:proof|source|link|video do|kya|kaun|kab|kyon|kyu|kyun|kaise|why|what|when|where|which|how)\b)/iu;
function findBestChannelVideoForTopic(queryText, loose = false) {
  const qWords = [...new Set(String(queryText || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 2 && !LIVE_STOP.has(w)))];
  if (!state.videos.length || !qWords.length) return null;
  let best = null, bestScore = 0;
  for (const vid of state.videos) {
    const title = String(vid.title || '').toLowerCase();
    const rest = `${vid.description || ''} ${(vid.tags || []).join(' ')}`.toLowerCase();
    let sc = 0;
    for (const w of qWords) sc += title.includes(w) ? 2 : rest.includes(w) ? 1 : 0;
    if (sc > bestScore) { bestScore = sc; best = vid; }
  }
  // needs a real match: at least two title words, or most of the query
  return bestScore >= (loose ? 3 : Math.max(3, Math.ceil(qWords.length * 0.8))) ? best : null;
}
// ---- Live voice: "I made a video on this" → post that video; source/book talk → Archive.org references ----
const SM_VID_CUE = /(वीडियो\s*(बना|बनाई|बनाया|डाल|डाली|है)|video\s*(bana|banai|banayi|banaya|hai)|पहले\s*(बता|बताया|समझाया)|विस्तार\s*से|detail\s*(me|में))/i;
const SM_SRC_CUE = /(किताब|पुस्तक|ग्रंथ|book|स्रोत|source|reference|संदर्भ|archive|के\s*अनुसार|लिखा\s*है|लिखते\s*हैं|अनुवाद|translation)/i;
// ---- Quota-aware live schedule: welcome at start, quiet middle (rotating promos), active ending ----
function smPhase() {
  const sm = state.ssiroSmart;
  if (sm.endAt) return 'end';
  // Planned live length set → ending phase starts 10 min before the end automatically
  if (sm.running && sm.autoEndMins && (Date.now() - (sm.startedAt || Date.now())) / 60000 >= sm.autoEndMins - 10) { sm.endAt = Date.now(); return 'end'; }
  return (Date.now() - (sm.startedAt || Date.now())) / 60000 < 8 ? 'start' : 'mid';
}
// Host says he is closing the live (voice) or taps 🏁 → active ending phase
const SM_END_CUE = /((लाइव|live)\s*(को\s*)?(अब\s*)?(समाप्त|खत्म|ख़त्म|end|khatam|samapt)|(समाप्त|खत्म|ख़त्म)\s*(करने|करते|करता|करूँगा|करूंगा)|क्लोजिंग|closing\s*(remark|word)|अंतिम\s*सवाल|आख़िरी\s*सवाल|last\s*question)/i;
function smEndNow() {
  const sm = state.ssiroSmart; if (!sm.running || sm.endAt) return;
  sm.endAt = Date.now(); if (sm.sched) { sm.sched.e1 = 0; sm.sched.e3 = 0; }
  showToast('Ending mode on'); smScheduled(); smRerender();
}
function smScheduled() {
  const sm = state.ssiroSmart, sc = sm.sched = sm.sched || { w: 0, wAt: 0, pAt: 0, pi: 0, e1: 0, e3: 0 };
  const el = (Date.now() - (sm.startedAt || Date.now())) / 60000, ph = smPhase();
  const names = [...new Set((sm.greeters || []).slice(-6))].slice(-3).map(n => '@' + n).join(' ');
  const send = (t) => smEmit('promo', '⏰ Schedule', '', t);
  if (ph === 'start' && sc.w < 3 && Date.now() - sc.wAt > (sc.w ? 170000 : 15000)) {
    sc.wAt = Date.now();
    send([`🙏 सभी साथियों का स्वागत है! ${names} आप सबका धन्यवाद जो लाइव से जुड़े। बने रहिए, सवाल कमेंट में पूछिए।`,
      `❤️ ${names} जैसे साथियों का साथ ही हमारी ताक़त है। लाइक करें और अपने मित्रों को भी बुलाइए 🙏`,
      `🙏 जो भी नए साथी जुड़ रहे हैं, आपका स्वागत है! ${names} आपकी उपस्थिति के लिए आभार।`][sc.w].replace(/\s+/g, ' ').trim());
    sc.w++;
  }
  const promos = String(sm.promoText || '').split('\n').map(s => s.trim()).filter(Boolean);
  if (ph === 'mid' && promos.length && el > 12 && Date.now() - sc.pAt > 25 * 60000) { sc.pAt = Date.now(); send(promos[sc.pi++ % promos.length].slice(0, 190)); }
  if (ph === 'end') {
    if (!sc.e1) { sc.e1 = 1; send('⏳ लाइव अब समापन की ओर है — जिन्हें कोई सवाल पूछना है, अभी कमेंट में लिख दें 🙏'); }
    if (!sc.e3 && Date.now() - sm.endAt > 4 * 60000) { sc.e3 = 1; send(`❤️ ${names} और सभी साथियों का बहुत-बहुत धन्यवाद! चैनल सब्सक्राइब करें, शेयर करें। जय हिंद 🙏`.replace(/\s+/g, ' ')); }
  }
}
function smEmit(kind, viewer, comment, reply) {
  const sm = state.ssiroSmart;
  if (sm.mode === 'auto' && (kind === 'promo' || Date.now() - (sm.lastReplyAt || 0) > 15000)) { smPostChat(reply).then(ok => { if (ok) { sm.modLogs = [{ viewer, comment, reply, kind }, ...(sm.modLogs || [])].slice(0, 60); smRerender(); } }).catch(() => {}); }
  else sm.pending = [{ id: `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 4)}`, at: Date.now(), viewer, comment, kind, reply }, ...(sm.pending || [])].slice(0, 40);
  smRerender();
}
async function smArchiveRefs(terms) {
  const q = encodeURIComponent(`(${terms}) AND mediatype:texts`);
  const r = await fetch(`https://archive.org/advancedsearch.php?q=${q}&fl[]=identifier&fl[]=title&sort[]=downloads+desc&rows=3&output=json`);
  if (!r.ok) throw new Error('archive ' + r.status);
  return ((await r.json()).response?.docs || []).map(d => ({ id: d.identifier, title: String(Array.isArray(d.title) ? d.title[0] : d.title || d.identifier) }));
}
async function smHandleSpeech(spoken) {
  const sm = state.ssiroSmart; sm.voiceLinks = sm.voiceLinks || {};
  const ctx = `${sm.lastSpoken || ''} ${spoken}`.trim(); sm.lastSpoken = ctx.slice(-350);
  if (SM_END_CUE.test(spoken)) smEndNow();
  const now = Date.now();
  // 1) own video
  const cue = SM_VID_CUE.test(spoken);
  const vid = cue ? findBestChannelVideoForTopic(ctx, true) : null; // only when the host says he made a video
  if (vid && now - (sm.voiceLinks[vid.id] || 0) > 15 * 60000) {
    sm.voiceLinks[vid.id] = now;
    smEmit('link', '🎙 Your voice', spoken, `📌 इसी विषय पर हमारा वीडियो: "${String(vid.title).slice(0, 80)}" 👉 https://youtu.be/${vid.id}`);
    return;
  }
  // 2) books / sources on Archive.org (max once per 90 s)
  if (!SM_SRC_CUE.test(spoken) || now - (sm.lastSrcAt || 0) < 90000) return;
  sm.lastSrcAt = now;
  try {
    const res = await runMasterAI({ taskType: 'general', maxTokens: 40, systemPrompt: 'From what the speaker says, output 2-4 English keywords (book/text name, author or topic; use common English or transliterated Sanskrit spellings) to find the cited book on archive.org. Output keywords only, space separated. If no specific book or text topic is being discussed, output NONE.', userPrompt: ctx.slice(-300), demoFallbackFn: () => 'NONE' });
    if (!aiOk(res)) return;
    const terms = String(res.text).replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).slice(0, 4).join(' AND ');
    if (!terms || /^NONE$/i.test(terms)) return;
    let n = 0;
    for (const b of await smArchiveRefs(terms)) {
      if (n >= 2 || now - (sm.voiceLinks['a:' + b.id] || 0) < 30 * 60000) continue;
      sm.voiceLinks['a:' + b.id] = now; n++;
      smEmit('link', '🎙 Your voice', spoken, `📚 संदर्भ (Archive.org): ${b.title.slice(0, 55)} 👉 https://archive.org/details/${b.id}`);
    }
  } catch (e) { console.warn('smArchive', e); }
}
// v232: once a moderator bot is set up, posts and bans go only through it; when its login has run out nothing is
// posted from the main channel by mistake (replies wait in the queue). Without a bot they go from the main channel, as before.
function smBotSetUp() { const sm = state.ssiroSmart; return Boolean(sm.botRefreshToken || sm.botSetUpAt); }
function smToken() {
  const sm = state.ssiroSmart;
  if (sm.botToken && Date.now() < (sm.botTokenExp || 0) - 30000) return sm.botToken;
  if (smBotSetUp()) { if (Date.now() - (window.__smBotWarnAt || 0) > 600000) { window.__smBotWarnAt = Date.now(); showToast('Bot login ख़त्म — जवाब queue में रुके हैं, Bot Login फिर दबाएँ', 'error'); } return ''; }
  return state.oauth.accessToken;
}
// Moderator bot stays signed in: its refresh token gets a new 1-hour token before the old one ends.
let __smRtBusy = null;
function smEnsureBotToken(force = false) {
  const sm = state.ssiroSmart, o = state.oauth;
  if (!sm.botRefreshToken || !o.clientId || !o.clientSecret) return Promise.resolve(Boolean(sm.botToken));
  if (!force && sm.botToken && Date.now() < (sm.botTokenExp || 0) - 5 * 60000) return Promise.resolve(true);
  if (__smRtBusy) return __smRtBusy;
  __smRtBusy = (async () => {
    try {
      const r = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: o.clientId, client_secret: o.clientSecret, refresh_token: sm.botRefreshToken, grant_type: 'refresh_token' })
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.access_token) {
        sm.botToken = j.access_token;
        sm.botTokenExp = Date.now() + Math.max(300, Number(j.expires_in) || 3500) * 1000;
        if (j.refresh_token) { sm.botRefreshToken = j.refresh_token; saveState(); }
        return true;
      }
      if (j.error === 'invalid_grant') { sm.botRefreshToken = ''; sm.botToken = ''; saveState(); showToast('Moderator login expired — reconnect bot', 'error'); }
      return Boolean(sm.botToken);
    } catch (e) { return Boolean(sm.botToken); }
    finally { setTimeout(() => { __smRtBusy = null; }, 0); }
  })();
  return __smRtBusy;
}
function smQuotaAdd(u) {
  const sm = state.ssiroSmart; const day = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }); // YouTube quota resets at Pacific midnight
  if (sm.quotaDay !== day) { sm.quotaDay = day; sm.quotaUsed = 0; }
  sm.quotaUsed += u;
}
async function smPostChat(text) {
  await smEnsureBotToken();
  const sm = state.ssiroSmart; const tok = smToken();
  if (!tok || !sm.liveChatId) { showToast('Detect live first', 'info'); return false; }
  if ((sm.quotaUsed || 0) + 50 > (sm.quotaBudget || 5000)) return false; // never overspend the live budget
  if (smPhase() !== 'end' && (sm.quotaUsed || 0) + 50 > (sm.quotaBudget || 5000) - 600) return false; // keep quota for the ending
  const r = await fetch('https://www.googleapis.com/youtube/v3/liveChat/messages?part=snippet', {
    method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ snippet: { liveChatId: sm.liveChatId, type: 'textMessageEvent', textMessageDetails: { messageText: String(text).slice(0, 195) } } })
  }).catch(() => null);
  smQuotaAdd(50);
  sm.lastReplyAt = Date.now();
  if (r && r.status === 401 && sm.botToken && !sm.botRefreshToken) showToast('Moderator login expired — reconnect bot', 'error');
  if (r && r.status === 401 && sm.botRefreshToken) smEnsureBotToken(true);
  return Boolean(r && r.ok);
}
async function smTimeout(channelId, seconds = 300) {
  await smEnsureBotToken();
  const sm = state.ssiroSmart; const tok = smToken();
  if (!tok || !sm.liveChatId || !channelId) return false;
  const r = await fetch('https://www.googleapis.com/youtube/v3/liveChat/bans?part=snippet', {
    method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ snippet: { liveChatId: sm.liveChatId, type: 'temporary', banDurationSeconds: seconds, bannedUserDetails: { channelId } } })
  }).catch(() => null);
  smQuotaAdd(200);
  return Boolean(r && r.ok);
}
// v232: a reply he is editing is kept: typed text is saved into the queue item, and the tab is not redrawn while he types
function smRerender() {
  if (state.activeTab !== 'ssiro_smart') return;
  document.querySelectorAll('[data-sm-edit]').forEach(t => { const pd = (state.ssiroSmart.pending || []).find(x => x.id === t.getAttribute('data-sm-edit')); if (pd) pd.reply = t.value; });
  const f = document.activeElement;
  if (f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName) && f.closest?.('main, #mainContent, body')) {
    if (!window.__smRerenderWait) { window.__smRerenderWait = true; f.addEventListener('blur', () => { window.__smRerenderWait = false; setTimeout(smRerender, 150); }, { once: true }); }
    return;
  }
  const y = window.scrollY; renderAll(); window.scrollTo(0, y);
}
// Decide what to do with one viewer message. Nothing is posted here unless Auto mode is on.
async function smProcessMessage(author, text, channelId = null, { test = false } = {}) {
  const sm = state.ssiroSmart;
  const msg = String(text || '').trim();
  if (msg.length < 4) return;
  const queue = (item) => {
    sm.pending = [{ id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, at: Date.now(), viewer: author, channelId, comment: msg, ...(test ? { test: true } : {}), ...item }, ...(sm.pending || [])].slice(0, 40);
  };
  const log = (kind, reply) => { sm.modLogs = [{ viewer: author, comment: msg, reply, kind }, ...(sm.modLogs || [])].slice(0, 60); };
  const auto = sm.mode === 'auto' && !test;

  // v254: "are you a bot / is this AI?" is always answered by the host himself, never by the assistant
  if (typeof CMX_AI_Q !== 'undefined' && CMX_AI_Q.test(msg) && (LIVE_QUESTION.test(msg) || /\b(bot|ai)\b|बॉट|एआई|ए आई/i.test(msg))) { queue({ kind: 'reply', reply: `@${author} ` }); return; }

  // 0) Fixed answers (UPI, links…) — sent exactly as saved, never written by AI; skipped for abuse or messages carrying links
  const low = msg.toLowerCase();
  if (!LIVE_ABUSE.test(msg) && !/https?:\/\//i.test(msg)) for (const ln of String(sm.quickText || '').split('\n')) {
    const i = ln.indexOf('=>'); if (i < 1) continue;
    const keys = ln.slice(0, i).split(',').map(s => s.trim().toLowerCase()).filter(Boolean), ans = ln.slice(i + 2).trim();
    if (ans && keys.some(k => low.includes(k))) {
      const reply = `@${author} ${ans}`.slice(0, 190);
      if (auto && Date.now() - (sm.lastReplyAt || 0) > 30000) { if (await smPostChat(reply)) log('quick', reply); else queue({ kind: 'link', reply }); } else queue({ kind: 'link', reply });
      return;
    }
  }
  // 1) Abuse / promo spam → warn; repeat → timeout (only with your approval unless Auto-Timeout is ticked)
  if (LIVE_ABUSE.test(msg) || LIVE_PROMO.test(msg)) {
    const strike = (sm.strikes[author] || 0) + 1;
    if (!test) sm.strikes[author] = strike; // test messages never add real strikes
    if (strike >= 2 && channelId) {
      if (auto && sm.autoBanOnRepeat) { const ok = await smTimeout(channelId); log('ban', ok ? '⏱ 5 min timeout' : 'timeout failed'); }
      else queue({ kind: 'ban', reply: `⏱ 5 मिनट timeout (${strike} बार)` });
    } else {
      const warn = `@${author} कृपया चैट में अभद्र भाषा या प्रचार लिंक न डालें 🙏`;
      if (auto && Date.now() - (sm.lastWarnAt || 0) < 45000) return;
      sm.lastWarnAt = Date.now();
      if (auto) { if (await smPostChat(warn)) log('warn', warn); else queue({ kind: 'warn', reply: warn }); } else queue({ kind: 'warn', reply: warn });
    }
    return;
  }
  // 2) Read like a human: questions always considered; other longer messages sometimes (AI decides, else SKIP)
  sm.recent = [...(sm.recent || []), `${author}: ${msg}`.slice(0, 140)].slice(-8);
  const isQ = LIVE_QUESTION.test(msg);
  if (!isQ) { if (smPhase() === 'mid' || msg.length < 14 || Date.now() - (sm.lastTriageAt || 0) < 10000) return; sm.lastTriageAt = Date.now(); }
  const vid = findBestChannelVideoForTopic(msg) || findBestChannelVideoForTopic(`${msg} ${sm.lastSpoken || ''}`, true);
  const wantsLink = /(लिंक|link|वीडियो|video|देखें|dekh)/i.test(msg);
  if (isQ && vid && wantsLink) { // answered locally — no AI call
    const reply = `@${author} इस विषय पर हमारा वीडियो: "${String(vid.title).slice(0, 70)}" 👉 https://youtu.be/${vid.id}`;
    if (auto && Date.now() - (sm.lastReplyAt || 0) > 30000) { if (await smPostChat(reply)) log('link', reply); else queue({ kind: 'link', reply }); } else queue({ kind: 'link', reply });
    return;
  }
  const res = await runMasterAI({
    taskType: 'general', maxTokens: 160,
    systemPrompt: `You help the host of the Hindi YouTube live stream "${state.oauth.channelTitle || 'channel'}" (ancient Indian history, archaeology, inscriptions; evidence first, respectful to all).
${typeof cbPromptContext === 'function' ? cbPromptContext() : ''}
Sound exactly like the host himself: natural and warm. If the viewer asks whether this is a bot, AI or automatic, output exactly SKIP (the host answers that himself); never claim to be a human.
Write ONE short reply (max 170 characters) in the viewer's language, starting with @${author}.
Live phase: ${smPhase()}. Quota is limited, so in the 'mid' phase reply ONLY when a viewer clearly needs an answer or a link; otherwise SKIP.
Think like a real host reading chat: reply only if a person would genuinely want an answer or a short human response. For greetings, slogans, praise, repeated or idle chatter that a host would let pass, output exactly SKIP (an occasional brief thanks to real appreciation is fine).
What the host is saying on the live right now: ${(sm.lastSpoken || '-').slice(-250)}
Recent chat:\n${(sm.recent || []).slice(-6).join('\n')}
Rules: answer only if you are sure from the facts below or well-established scholarship; otherwise say the host will answer this point in the live. Never invent dates, quotes or sources. No hashtags, no emojis except one at most.
Host facts (Research Vault): ${rsFactsForBot(msg) || '-'}
${vid && wantsLink ? `Relevant channel video: "${vid.title}" https://youtu.be/${vid.id}` : ''}`,
    userPrompt: msg,
    demoFallbackFn: () => ''
  });
  if (!aiOk(res)) return; // no AI available → stay silent instead of posting a canned line
  const reply = String(res.text).replace(/\s+/g, ' ').trim().slice(0, 190);
  if (!reply || /^@?\S*\s*SKIP\b/i.test(reply) || /^SKIP/i.test(reply)) return;
  if (auto && Date.now() - (sm.lastReplyAt || 0) > 30000 && smToken()) { if (await smPostChat(reply)) log('reply', reply); else queue({ kind: 'reply', reply }); } else queue({ kind: 'reply', reply });
}
async function smPollOnce() {
  // Reading chat uses the channel login (auto-refreshed); only posting uses the moderator token.
  const sm = state.ssiroSmart; const tok = state.oauth.accessToken || smToken();
  if (!tok || !sm.liveChatId) { showToast('Detect live first', 'info'); return 0; }
  if ((sm.quotaUsed || 0) >= (sm.quotaBudget || 5000)) { smStop(); showToast('Live quota budget reached — assistant stopped', 'error'); return 0; }
  const url = `https://www.googleapis.com/youtube/v3/liveChat/messages?liveChatId=${encodeURIComponent(sm.liveChatId)}&part=snippet,authorDetails&maxResults=200${sm.nextPageToken ? `&pageToken=${encodeURIComponent(sm.nextPageToken)}` : ''}`;
  const r = await fetch(url, { headers: { Authorization: `Bearer ${tok}` } });
  smQuotaAdd(5);
  if (r.status === 401) { smStop(); throw new Error('Login expired — reconnect'); }
  if (r.status === 403) { smStop(); throw new Error('Live chat closed or quota used'); }
  if (!r.ok) throw new Error(`LiveChat ${r.status}`);
  const data = await r.json();
  sm.nextPageToken = data.nextPageToken || sm.nextPageToken;
  const items = data.items || [];
  // quiet chat → poll less often (each poll costs 5 units): +40% per empty poll, up to 30 s; any message brings it back
  sm.idlePolls = items.some(i => !sm.seenMsgIds.includes(i.id)) ? 0 : Math.min(5, (sm.idlePolls || 0) + 1);
  const basePoll = Math.max(smPhase() === 'mid' ? 25000 : 10000, Number(data.pollingIntervalMillis) || 10000);
  sm.pollMs = Math.min(Math.max(basePoll, 30000), Math.round(basePoll * (1 + 0.4 * sm.idlePolls)));
  if (sm.skipBacklog) { // first poll after start: ignore old messages
    sm.skipBacklog = false;
    sm.seenMsgIds = items.map(i => i.id).slice(-300);
    return 0;
  }
  let handled = 0;
  for (const item of items) {
    if (sm.seenMsgIds.includes(item.id)) continue;
    sm.seenMsgIds.push(item.id); if (sm.seenMsgIds.length > 300) sm.seenMsgIds.shift();
    const a = item.authorDetails || {};
    if (a.isChatOwner || a.isChatModerator) continue;
    if (a.displayName && smPhase() !== 'mid') { sm.greeters = [...(sm.greeters || []), a.displayName].slice(-12); }
    await smProcessMessage(a.displayName || 'Viewer', item.snippet?.displayMessage || '', a.channelId || null);
    handled++;
  }
  smScheduled();
  if (handled) smRerender();
  return handled;
}
let __smRunId = 0, __smStarting = false, __smFails = 0;
function smLoop(runId = __smRunId) {
  const sm = state.ssiroSmart;
  if (!sm.running || runId !== __smRunId) return;
  smPollOnce().then(() => { __smFails = 0; }).catch(e => {
    if (runId !== __smRunId) return;
    if (++__smFails >= 5) { __smFails = 0; smStop(); showToast(`Live bot stopped after 5 failed reads: ${e.message}`, 'error'); }
    else showToast(`Live: ${e.message}`, 'error');
  }).finally(() => {
    if (sm.running && runId === __smRunId) window.__ssiroSmartPollTimer = setTimeout(() => smLoop(runId), sm.pollMs || 12000);
  });
}
function smStop() {
  state.ssiroSmart.running = false;
  stopSsiroSmartLoops();
  smRerender();
}
async function smStart() {
  const sm = state.ssiroSmart;
  if (__smStarting || sm.running) return;
  __smStarting = true;
  try { await smEnsureBotToken(); } finally { __smStarting = false; }
  if (sm.running) return;
  if (!sm.liveChatId || !smToken()) { showToast('Detect live first', 'info'); return; }
  stopSsiroSmartLoops();
  __smRunId++; __smFails = 0;
  sm.running = true; sm.skipBacklog = true; sm.nextPageToken = ''; sm.voiceLinks = {}; sm.startedAt = Date.now(); sm.endAt = 0; sm.sched = null; sm.greeters = [];
  smLoop();
  if (sm.voiceListen) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      const rec = new SR();
      rec.lang = 'hi-IN'; rec.continuous = true; rec.interimResults = false;
      rec.onresult = (ev) => {
        if (!sm.running || window.__ssiroSmartRec !== rec) return;
        const spoken = ev.results?.[ev.results.length - 1]?.[0]?.transcript || '';
        smHandleSpeech(spoken);
      };
      rec.onend = () => { if (sm.running && sm.voiceListen && window.__ssiroSmartRec === rec) { try { rec.start(); } catch (e) {} } };
      if (window.__ssiroSmartRec) { try { window.__ssiroSmartRec.stop(); } catch (e) {} }
      window.__ssiroSmartRec = rec;
      try { rec.start(); } catch (e) {}
    }
  }
  showToast(sm.mode === 'auto' ? 'Live assistant on (Auto)' : 'Live assistant on — replies need approval');
  smRerender();
}

function renderSsiroSmartView() {
  const sm = state.ssiroSmart;
  const botOk = !!(sm.botToken || sm.botRefreshToken);
  const liveOk = !!sm.liveChatId;
  const aiOk = (typeof getActiveProviders === 'function' ? getActiveProviders().length : 0) > 0;
  const facts = (state.evidence || []).length;
  const pend = (sm.pending || []).length;
  const step = (n, done, title, sub) => `
    <div class="flex items-start gap-2.5">
      <span class="sm-step-dot ${done ? 'is-done' : ''}">${done ? '✓' : n}</span>
      <div class="min-w-0"><div class="text-[13px] font-bold text-ink">${title}</div><div class="text-[11px] text-muted leading-snug">${sub}</div></div>
    </div>`;
  const chip = (ok, okTxt, noTxt) => `<span class="sm-chip ${ok ? 'is-ok' : 'is-wait'}">${ok ? '●' : '○'} ${ok ? okTxt : noTxt}</span>`;
  const help = `
    <ol class="list-decimal pl-4 space-y-1">
      <li><b>Bot Login</b> दबाकर अपनी <b>दूसरी (मॉडरेटर) Google ID</b> से लॉगिन करें। मुख्य चैनल की ID से न करें, ताकि बैन/वार्निंग बॉट के नाम से जाएँ।</li>
      <li>बॉट न जोड़ा हो तो जवाब और बैन मुख्य चैनल से जाते हैं। बॉट जोड़ने के बाद उसका login ख़त्म हो जाए तो कुछ भी मुख्य चैनल से नहीं जाता, जवाब queue में रुकते हैं।</li>
      <li>YouTube पर उस ID को अपने चैनल का <b>मॉडरेटर</b> बनाएँ (Studio → Settings → Community → Moderators)।</li>
      <li>लाइव शुरू होने के बाद <b>Find live</b> दबाएँ, या लाइव का लिंक पेस्ट करें।</li>
      <li><b>✋ Ask first</b> मोड में हर जवाब पहले आपके पास आता है, आप ✓ Send दबाएँ। <b>⚡ Auto</b> मोड में बॉट ख़ुद जवाब भेजता है।</li>
      <li><b>▶ Start live bot</b> दबाएँ। लाइव ख़त्म होने पर ⏹ Stop live bot दबाएँ।</li>
    </ol>
    <div class="mt-2 space-y-1">
      <div>• <b>Fact sources:</b> Research Vault में जितने प्रमाण होंगे, बॉट उतने सही स्रोत बताएगा (अभी ${facts})।</div>
      <div>• <b>Check first:</b> नीचे "दर्शक का मैसेज आज़माएँ" में कोई सवाल लिखकर देखें कि बॉट क्या जवाब देगा। यह लाइव चैट में नहीं जाता।</div>
      <div>• <b>On phone:</b> ऐप खुला रखें और स्क्रीन बंद न होने दें। फ़ोन ब्राउज़र पीछे गए टैब को रोक देता है, तब बॉट रुक जाता है। लंबे लाइव के लिए PC पर चलाना बेहतर है।</div>
      <div>• <b>Voice listen:</b> चालू हो तो आप लाइव में किसी वीडियो का नाम बोलें, बॉट उसका लिंक चैट में डाल देगा (Chrome में माइक की अनुमति चाहिए)।</div>
      <div>• <b>YouTube quota:</b> रोज़ 10,000 यूनिट मिलती हैं। "Live quota budget" बताता है कि लाइव के लिए कितनी रखनी हैं।</div>
    </div>`;
  return `
    ${moduleHeader('ssiro_smart', `
      <div class="flex items-center gap-2">
        <span class="text-[11px] font-bold px-2.5 py-1 rounded-full ${sm.running ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-stone-100 text-muted'}">${sm.running ? '● Live on' : 'Off'}</span>
        <span class="text-[11px] font-bold ${(sm.quotaUsed || 0) > (sm.quotaBudget || 5000) * 0.8 ? 'text-crimson' : 'text-muted'}" title="आज का YouTube कोटा">${sm.quotaUsed || 0}/${sm.quotaBudget || 5000}</span>
      </div>
    `)}

    <div class="bento-card p-3 sm:p-4 space-y-2.5">
      <div class="flex flex-wrap gap-1.5">
        ${chip(botOk, 'बॉट जुड़ा', 'बॉट नहीं जुड़ा')}
        ${chip(liveOk, 'लाइव मिला', 'लाइव नहीं मिला')}
        ${chip(aiOk, 'AI तैयार', 'AI key नहीं')}
        <span class="sm-chip ${facts ? 'is-ok' : 'is-wait'}">📚 ${facts} facts</span>
        ${pend ? `<span class="sm-chip is-warn">✋ ${pend} to approve</span>` : ''}
      </div>
      ${helpToggle('ssiro_smart', help)}
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div class="lg:col-span-5 space-y-4">
        <div class="bento-card p-4 sm:p-5 space-y-4">
          ${step(1, botOk, 'मॉडरेटर बॉट जोड़ें', 'दूसरी Google ID से, ताकि मुख्य चैनल सुरक्षित रहे')}
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input id="smBotNameIn" type="text" value="${escapeHtml(sm.botName)}" aria-label="बॉट का नाम" placeholder="बॉट का नाम" class="w-full px-3 py-2.5 rounded-xl border border-warmborder text-xs font-bold" />
            <button id="smConnectBotBtn" class="py-2.5 px-3 rounded-xl text-xs font-bold ${botOk ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-crimson text-white hover:bg-red-600'}">${botOk ? '✓ Bot connected' : '🔑 Bot Login'}</button>
          </div>

          ${step(2, liveOk, 'लाइव जोड़ें', 'लाइव शुरू होने के बाद ढूँढें, या लिंक पेस्ट करें')}
          <div class="flex flex-col sm:flex-row gap-2">
            <input id="smLiveVideoIn" type="text" value="${escapeHtml(sm.liveVideoInput)}" placeholder="लाइव का लिंक या ID" class="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-warmborder text-xs" />
            <button id="smDetectLiveBtn" class="shrink-0 py-2.5 px-3 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 text-ink">🔍 Find live</button>
          </div>

          ${step(3, sm.running, 'जवाब का तरीका चुनें और चालू करें', sm.mode === 'auto' ? 'बॉट ख़ुद जवाब भेजेगा' : 'हर जवाब पहले आपकी मंज़ूरी के लिए आएगा')}
          <div class="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 border border-warmborder text-[12px] font-bold" role="group" aria-label="जवाब का तरीका">
            <button type="button" data-sm-mode="suggest" class="sm-mode-btn py-2 rounded-lg ${sm.mode !== 'auto' ? 'bg-crimson text-white' : 'text-muted'}" aria-pressed="${sm.mode !== 'auto'}">✋ Ask first</button>
            <button type="button" data-sm-mode="auto" class="sm-mode-btn py-2 rounded-lg ${sm.mode === 'auto' ? 'bg-crimson text-white' : 'text-muted'}" aria-pressed="${sm.mode === 'auto'}">⚡ Auto</button>
          </div>
          <button id="smToggleRunBtn" class="w-full py-3 px-4 rounded-xl text-sm font-bold ${sm.running ? 'bg-zinc-800 text-white' : 'bg-crimson hover:bg-red-600 text-white'} transition">
            ${sm.running ? '⏹ Stop live bot' : '▶ Start live bot'}
          </button>
          ${sm.running ? `<button id="smEndNowBtn" class="w-full py-2.5 rounded-xl text-xs font-bold ${sm.endAt ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-white border border-warmborder text-ink'}">${sm.endAt ? '🏁 Ending mode on' : '🏁 Live ending now'}</button>` : ''}
          ${(!botOk || !liveOk) && !sm.running ? `<div class="text-[11px] text-muted">चालू करने से पहले ऊपर के ${!botOk && !liveOk ? 'दोनों कदम' : 'बाकी कदम'} पूरे करें।</div>` : ''}
        </div>

        <details class="bento-card sm-settings" ${keepOpen('sm_settings')}>
          <summary class="px-4 sm:px-5 py-3 cursor-pointer select-none flex items-center justify-between gap-2">
            <span class="text-[13px] font-bold text-ink">⚙️ Bot settings</span>
            <span class="text-[11px] text-muted">Quota, timing, promo, fixed answers</span>
          </summary>
          <div class="px-4 sm:px-5 pb-4 space-y-3">
            <div>
              <label for="smBudgetSel" class="text-[11px] font-bold text-muted block mb-1">YouTube quota for the live</label>
              <select id="smBudgetSel" class="w-full px-2 py-2 rounded-xl border border-warmborder text-xs bg-white">${[3000, 5000, 7000].map(m => `<option value="${m}" ${Number(sm.quotaBudget) === m ? 'selected' : ''}>Live quota budget ${m}</option>`).join('')}</select>
              ${window.SSIRO_Quota ? SSIRO_Quota.meterHtml() : ''}
            </div>
            <div>
              <label for="smAutoEndSel" class="text-[11px] font-bold text-muted block mb-1">Live length</label>
              <select id="smAutoEndSel" class="w-full px-2 py-2 rounded-xl border border-warmborder text-xs bg-white">${[[0, 'अपने-आप बंद: नहीं'], [90, '1.5 घंटे'], [120, '2 घंटे'], [150, '2.5 घंटे'], [180, '3 घंटे']].map(([m, l]) => `<option value="${m}" ${Number(sm.autoEndMins || 0) === m ? 'selected' : ''}>${l}</option>`).join('')}</select>
            </div>
            <div>
              <label for="smPromoIn" class="text-[11px] font-bold text-muted block mb-1">Promo lines (one every ~25 min)</label>
              <textarea id="smPromoIn" rows="2" placeholder="WhatsApp channel: https://...&#10;Our 2nd channel: https://..." class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs">${escapeHtml(sm.promoText || '')}</textarea>
            </div>
            <div>
              <label for="smQuickIn" class="text-[11px] font-bold text-muted block mb-1">तय जवाब (शब्द => जवाब)</label>
              <textarea id="smQuickIn" rows="3" placeholder="upi, payment, donate => UPI: name@bank&#10;telegram => t.me/yourchannel" class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs">${escapeHtml(sm.quickText || '')}</textarea>
            </div>
            <label class="flex items-start gap-2 text-[12px] font-bold text-ink cursor-pointer">
              <input id="smAutoBanCb" type="checkbox" ${sm.autoBanOnRepeat ? 'checked' : ''} class="rounded mt-0.5" /> <span>Auto 5-min timeout on repeat spam <span class="font-normal text-muted">(only in ⚡ Auto)</span></span>
            </label>
            <label class="flex items-start gap-2 text-[12px] font-bold text-ink cursor-pointer">
              <input id="smVoiceListenCb" type="checkbox" ${sm.voiceListen ? 'checked' : ''} class="rounded mt-0.5" /> <span>Listen to my live voice <span class="font-normal text-muted">(बोले गए वीडियो का लिंक चैट में)</span></span>
            </label>
          </div>
        </details>
      </div>

      <div class="lg:col-span-7 bento-card p-4 sm:p-5 flex flex-col gap-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-sm font-bold text-ink">💬 Live chat</h2>
          <button id="smPollNowBtn" ${sm.running ? 'disabled' : ''} class="shrink-0 disabled:opacity-40 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-stone-100 hover:bg-stone-200 text-ink" title="एक बार चैट पढ़ें">↻ Read now</button>
        </div>
        <div class="flex flex-col sm:flex-row gap-2">
          <input id="smTestCommentIn" type="text" placeholder="दर्शक का मैसेज आज़माएँ (चैट में नहीं जाएगा)" class="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-warmborder text-xs" />
          <button id="smTestReplyBtn" class="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-emeraldpro text-white hover:bg-emerald-600 shrink-0">Test bot</button>
        </div>
        ${pend ? `
        <div class="space-y-2">
          <div class="flex items-center justify-between"><span class="text-[12px] font-bold text-ink">✋ To approve (${pend})</span><button type="button" id="smClearPendingBtn" class="text-[11px] font-bold text-muted">Clear all</button></div>
          ${sm.pending.slice(0, 15).map(pd => `
            <div class="p-2.5 rounded-xl border ${pd.kind === 'ban' || pd.kind === 'warn' ? 'border-red-200 bg-red-50/50' : 'border-warmborder bg-white'} text-xs space-y-1.5">
              <div class="text-muted">${pd.test ? '<span class="px-1.5 py-0.5 mr-1 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">Test</span>' : ''}<b class="text-ink">${escapeHtml(pd.viewer)}</b>: ${escapeHtml(pd.comment)}</div>
              ${pd.kind === 'ban' ? '' : `<textarea data-sm-edit="${pd.id}" rows="2" class="w-full p-2 rounded-lg border border-warmborder text-xs">${escapeHtml(pd.reply)}</textarea>`}
              <div class="flex gap-1.5 justify-end">
                <button type="button" data-sm-skip="${pd.id}" class="sm-skip-btn px-3 py-1.5 rounded-lg bg-stone-100 text-[11px] font-bold text-ink" aria-label="छोड़ें">✕ Skip</button>
                <button type="button" data-sm-ok="${pd.id}" class="sm-ok-btn px-3 py-1.5 rounded-lg ${pd.kind === 'ban' ? 'bg-crimson' : 'bg-emeraldpro'} text-white text-[11px] font-bold">${pd.kind === 'ban' ? escapeHtml(pd.reply) : '✓ Send'}</button>
              </div>
            </div>`).join('')}
        </div>` : ''}
        <div id="smLogFeed" class="space-y-2 max-h-[28rem] overflow-y-auto scrollbar-thin pr-1">
          ${sm.modLogs.length ? sm.modLogs.map(lg => `
            <div class="p-3 rounded-xl border ${lg.kind === 'ban' ? 'bg-red-50/60 border-red-200' : lg.kind === 'link' ? 'bg-emerald-50/60 border-emerald-200' : 'bg-stone-50 border-warmborder'} text-xs space-y-1">
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-ink truncate">${escapeHtml(lg.viewer)}</span>
                <span class="shrink-0 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-white border border-warmborder text-muted">${escapeHtml(lg.kind)}</span>
              </div>
              <div class="text-muted">${escapeHtml(lg.comment)}</div>
              <div class="font-semibold text-ink pt-1 border-t border-warmborder">🤖 ${escapeHtml(sm.botName)}: ${escapeHtml(lg.reply)}</div>
            </div>
          `).join('') : `<div class="text-xs text-muted text-center py-10">${sm.running ? 'चैट का इंतज़ार है…' : 'अभी कुछ नहीं। बॉट चालू करें या ऊपर एक मैसेज आज़माएँ।'}</div>`}
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// VIEW 9: SHORTS & SOCIAL (v238 redesign: one platform at a time, shown the way it will look when posted)
// ============================================================================
// Local calendar day (IST on the owner's phone), not the UTC day from toISOString
function ssiroLocalYmd(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
const SX_ICON = {
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  wand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4V2"/><path d="M15 16v-2"/><path d="M8 9h2"/><path d="M20 9h2"/><path d="M17.8 11.8 19 13"/><path d="M15 9h.01"/><path d="M17.8 6.2 19 5"/><path d="m3 21 9-9"/><path d="M12.2 6.2 11 5"/></svg>'
};
function renderRepurposeView() {
  const v = getSelectedVideo();
  if (!v) {
    return `
      ${moduleHeader('repurpose')}
      <div class="bento-card p-6 text-center space-y-2">
        <div class="text-sm font-bold text-ink">No Video Loaded</div>
        <p class="text-xs text-muted">Sync your YouTube video first.</p>
      </div>
    `;
  }
  const todayKey = ssiroLocalYmd();
  const mode = state.repurposeMode || 'video_promo';
  const tone = state.repurposeTone || 'heartfelt';
  const focusNote = state.repurposeFocus || '';
  const rawRep = state.repurposeResult;
  const isStale = !rawRep || rawRep.dateKey !== todayKey || rawRep.videoId !== v.id;
  const hasAI = getActiveProviders().length > 0;
  const loading = !!state.repurposeLoading || (isStale && hasAI); // AI is about to write today's set
  const rep = normalizeRepurposeResult(isStale ? null : rawRep, v, mode, tone, focusNote);
  const posts = rep.posts;
  const tab = SX_PLATFORMS.some(p => p.k === state.sxTab) ? state.sxTab : 'yt';
  const P = SX_PLATFORMS.find(p => p.k === tab);
  const editing = state.sxEdit === tab && !loading;
  const done = (state.repurposePosted && state.repurposePosted[todayKey]) || {};
  const doneN = SX_PLATFORMS.filter(p => done[p.k]).length;
  const vidUrl = getRepurposeVideoUrl(v);
  const realId = extractRealYtVideoId(v);
  const ch = sxChannelName();
  const ava = escapeHtml((ch.trim()[0] || 'S').toUpperCase());
  const icon = (k) => BRAND_SVG[k] || '';
  const isTpl = /Template/i.test(String(rep.providerUsed || ''));

  const skel = `<div class="sx-skel"><i></i><i></i><i></i><i></i><i class="sx-skel-s"></i></div>`;
  const body = (field, rows = 6) => loading
    ? skel
    : editing
    ? `<textarea data-sx-field="${field}" rows="${rows}" class="sx-edit rep-autogrow">${escapeHtml(posts[field] || '')}</textarea>`
    : `<div class="sx-text">${sxRichHtml(posts[field] || '')}</div>`;
  const miniCopy = (what, title) => `<button type="button" class="sx-ibtn sx-ibtn-s" data-sx-copy="${what}" title="${title}" aria-label="${title}">${BRAND_SVG.copy}</button>`;
  const xLen = (posts.x || '').length;

  let extra = '';
  if (tab === 'yt' && !loading) {
    const pl = rep.poll;
    extra = pl ? `
      <div class="sx-poll">
        <div class="sx-sub"><span>Poll</span>${miniCopy('poll', 'Copy poll')}</div>
        ${editing
          ? `<input data-sx-poll="q" class="sx-input" value="${escapeHtml(pl.q)}" maxlength="140" />
             ${pl.o.map((o, i) => `<input data-sx-poll="${i}" class="sx-input" value="${escapeHtml(o)}" maxlength="65" />`).join('')}`
          : `<div class="sx-poll-q">${escapeHtml(pl.q)}</div>
             ${pl.o.map((o, i) => `<button type="button" class="sx-opt" data-sx-opt="${i}" title="Copy option"><span>${escapeHtml(o)}</span>${BRAND_SVG.copy}</button>`).join('')}`}
      </div>` : '';
  } else if (tab === 'fb' && !loading) {
    extra = `
      <div class="sx-reply">
        <div class="sx-ava sx-ava-s">${ava}</div>
        <div class="sx-bubble">
          <div class="sx-sub"><span>First comment</span>${miniCopy('fbc', 'Copy comment with link')}</div>
          ${body('fbc', 3)}
        </div>
      </div>`;
  } else if (tab === 'x' && !loading) {
    extra = `
      <div class="sx-reply sx-thread">
        <div class="sx-ava sx-ava-s">${ava}</div>
        <div class="sx-bubble">
          <div class="sx-sub"><span>Reply with link</span>${miniCopy('xr', 'Copy reply')}</div>
          ${body('xr', 3)}
        </div>
      </div>`;
  }

  const goBtns = tab === 'wa'
    ? `<button type="button" class="sx-go" data-sx-go="wa" style="--c:#22C55E" title="Copy & open WhatsApp" aria-label="WhatsApp">${icon('whatsapp')}</button>
       <button type="button" class="sx-go" data-sx-go="tg" style="--c:#229ED9" title="Copy & open Telegram" aria-label="Telegram">${icon('telegram')}</button>
       <button type="button" class="sx-go sx-go-ghost" data-sx-go="share" title="Share via phone" aria-label="Share">${BRAND_SVG.share}</button>`
    : `<button type="button" class="sx-go" data-sx-go="${tab}" style="--c:${P.color}" title="Copy & open ${P.name}" aria-label="${P.name}">${icon(P.icon)}</button>`;

  return `
    ${moduleHeader('repurpose')}

    <div class="sx-wrap">
     <div class="sx-main">
      <div class="bento-card sx-video">
        ${realId ? `<img class="sx-thumb" src="https://i.ytimg.com/vi/${escapeHtml(realId)}/mqdefault.jpg" alt="" loading="lazy" />` : `<div class="sx-thumb sx-thumb-empty">${icon('youtube')}</div>`}
        <div class="sx-vmeta">
          <select id="repVideoPicker" class="sx-select" aria-label="Video">
            ${state.videos.map(x => `<option value="${x.id}" ${x.id === v.id ? 'selected' : ''}>${escapeHtml(x.title)}</option>`).join('')}
          </select>
          <div class="sx-url"><span>${escapeHtml(vidUrl.replace(/^https?:\/\/(www\.)?/, ''))}</span>${!realId ? '<b class="sx-warn">Demo URL</b>' : ''}</div>
        </div>
        <div class="sx-vbtns">
          <button type="button" id="copyRepVidUrlBtn" class="sx-ibtn" title="Copy video link" aria-label="Copy video link">${SX_ICON.link}</button>
          <button type="button" id="regenRepurposeBtn" class="sx-ibtn sx-ibtn-main ${loading ? 'sx-spin' : ''}" title="Write all posts again" aria-label="Write again">${BRAND_SVG.refresh}</button>
        </div>
      </div>

      <div class="sx-controls">
        <div class="sx-seg" role="group" aria-label="Post type">
          ${[['video_promo', 'Promo'], ['daily_debate', 'Debate'], ['daily_fact', 'Fact']].map(([mk, ml]) => `<button type="button" data-rep-mode="${mk}" class="rep-mode-btn ${mode === mk ? 'on' : ''}">${ml}</button>`).join('')}
        </div>
        <div class="sx-seg" role="group" aria-label="Tone">
          ${[['heartfelt', 'Heartfelt'], ['curious', 'Curious'], ['bold', 'Bold']].map(([tk, tl]) => `<button type="button" data-rep-tone="${tk}" class="rep-tone-btn ${tone === tk ? 'on' : ''}">${tl}</button>`).join('')}
        </div>
        <div class="sx-focus">
          <span class="sx-focus-ic">${SX_ICON.wand}</span>
          <input id="repFocusIn" type="text" value="${escapeHtml(focusNote)}" placeholder="Focus angle (optional)" />
          <button type="button" class="sx-ibtn sx-ibtn-s" data-sx-help title="Help" aria-label="Help">${SX_ICON.help}</button>
        </div>
      </div>
      <div class="sx-help ${state.sxHelp ? '' : 'hidden'}">
        <ul>
          <li>हर प्लेटफ़ॉर्म की पोस्ट अलग है, उसके नियम के हिसाब से।</li>
          <li>Facebook: पोस्ट में लिंक नहीं, लिंक पहले कमेंट में डालें।</li>
          <li>X: लिंक वाली लाइन रिप्लाई में, ताकि पहुँच कम न हो।</li>
          <li>Instagram: कैप्शन में लिंक नहीं चलता, इसलिए प्रोफ़ाइल वाला लिंक।</li>
          <li>रंगीन बटन: पोस्ट कॉपी होकर ऐप खुलता है, बस पेस्ट करें।</li>
          <li>✏️ से बदलें, ✓ से "पोस्ट हो गई" मार्क करें। हर दिन नई पोस्ट अपने-आप बनती है।</li>
        </ul>
      </div>

      <div class="sx-tabs" role="tablist">
        ${SX_PLATFORMS.map(p => `
          <button type="button" role="tab" aria-selected="${p.k === tab}" data-sx-tab="${p.k}" class="sx-tab ${p.k === tab ? 'on' : ''}" style="--c:${p.color}" title="${p.name}" aria-label="${p.name}">
            ${icon(p.icon)}${done[p.k] ? '<i class="sx-dot"></i>' : ''}
          </button>`).join('')}
      </div>

      <div class="bento-card sx-card" style="--c:${P.color}">
        <div class="sx-head">
          <div class="sx-ava">${ava}</div>
          <div class="sx-who"><b>${escapeHtml(ch)}</b><span>${P.name} · ${P.label}</span></div>
          <span class="sx-count">${doneN}/${SX_PLATFORMS.length}</span>
        </div>
        ${body(tab, tab === 'x' || tab === 'th' ? 4 : 9)}
        ${tab === 'x' && !loading ? `<div class="sx-len ${xLen > 270 ? 'bad' : ''}">${xLen}/280</div>` : ''}
        ${extra}
        ${!loading && rep.aiFailed ? '<div class="sx-note">AI अभी व्यस्त था, यह साधा नमूना है। ⟳ दबाकर दोबारा लिखवाएँ।</div>' : (!loading && isTpl && !hasAI ? '<div class="sx-note">AI key जोड़ने पर पोस्ट आपके अंदाज़ में लिखी जाएगी।</div>' : '')}
        <div class="sx-actions">
          <div class="sx-actions-l">
            <button type="button" class="sx-ibtn ${editing ? 'sx-on' : ''}" data-sx-edit="${tab}" title="${editing ? 'Done editing' : 'Edit'}" aria-label="Edit" ${loading ? 'disabled' : ''}>${editing ? BRAND_SVG.check : SX_ICON.edit}</button>
            <button type="button" class="sx-ibtn" data-sx-copy="${tab}" title="Copy post" aria-label="Copy" ${loading ? 'disabled' : ''}>${BRAND_SVG.copy}</button>
            <button type="button" class="sx-ibtn ${done[tab] ? 'sx-done' : ''}" data-sx-done="${tab}" title="${done[tab] ? 'Posted today' : 'Mark as posted'}" aria-label="Posted">${BRAND_SVG.check}</button>
          </div>
          <div class="sx-actions-r">${loading ? '' : goBtns}</div>
        </div>
      </div>
     </div>
      <aside class="sx-side bento-card" aria-label="Today">
        <div class="sx-side-hd"><b>Today</b><span class="sx-count">${doneN}/${SX_PLATFORMS.length} posted</span></div>
        <div class="sx-prog"><i style="width:${Math.round(doneN / SX_PLATFORMS.length * 100)}%"></i></div>
        ${SX_PLATFORMS.map(p => {
          const first = String(posts[p.k] || '').split('\n').find(l => l.trim()) || '';
          return `
          <div class="sx-row ${p.k === tab ? 'on' : ''} ${done[p.k] ? 'is-done' : ''}" style="--c:${p.color}">
            <button type="button" class="sx-row-main" data-sx-tab="${p.k}" title="Show ${p.name}">
              <span class="sx-row-ic">${icon(p.icon)}</span>
              <span class="sx-row-txt"><b>${p.name}</b><span>${loading ? '…' : escapeHtml(first)}</span></span>
            </button>
            <button type="button" class="sx-ibtn sx-ibtn-s ${done[p.k] ? 'sx-done' : ''}" data-sx-done="${p.k}" title="${done[p.k] ? 'Posted today' : 'Mark as posted'}" aria-label="Posted">${BRAND_SVG.check}</button>
            ${loading ? '' : `<button type="button" class="sx-go sx-go-s" data-sx-go="${p.k}" style="--c:${p.color}" title="Copy & open ${p.name}" aria-label="${p.name}">${icon(p.icon)}</button>`}
          </div>`;
        }).join('')}
        ${rep.poll && !loading ? `<div class="sx-side-poll"><div class="sx-sub"><span>Poll</span>${miniCopy('poll', 'Copy poll')}</div><div class="sx-poll-q">${escapeHtml(rep.poll.q)}</div><div class="sx-side-opts">${rep.poll.o.map(o => `<span>${escapeHtml(o)}</span>`).join('')}</div></div>` : ''}
        <div class="sx-side-ft">${escapeHtml(String(rep.providerUsed || '').replace(/\s*\(.*\)$/, ''))}</div>
      </aside>
    </div>
  `;
}

// ============================================================================
// VIEW 10: INBUILT AI COMMAND CHAT + PAID APP BRIDGE
// ============================================================================
function renderChatView() {
  const active = getActiveProviders();
  const en = (window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en');
  return `
    ${moduleHeader('chat', `
      <div class="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
        <select id="chatProviderSelect" title="${en ? 'Which AI answers' : 'कौन सा AI जवाब दे'}" class="text-xs font-medium bg-white border border-warmborder rounded-xl px-2.5 py-1.5 flex-1 sm:flex-none min-w-0">
          <option value="auto">${en ? 'Auto (best free AI)' : 'अपने-आप (सबसे अच्छा फ़्री AI)'}</option>
          ${active.map(p => `<option value="${p.id}" ${state.chatPref === p.id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}
        </select>
        <button id="clearAllChatBtn" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white text-crimson border border-warmborder hover:border-crimson transition shrink-0">${'New chat'}</button>
      </div>
    `)}

    <div class="bento-card p-3 sm:p-5 flex flex-col h-[calc(100dvh-230px)] lg:h-[calc(100dvh-260px)] min-h-[360px] max-h-[720px]">
      <div id="chatMessagesBox" class="flex-1 overflow-y-auto overscroll-contain scrollbar-thin space-y-3 pr-1">${chatBoxInner(false)}</div>

      <div class="pt-3 mt-2 border-t border-warmborder space-y-2">
        <div class="flex gap-1.5 overflow-x-auto scrollbar-thin pb-0.5">
          ${CHAT_SUGGEST.slice(0, 2).map(q => `<button data-chat-act="ask" data-q="${escapeHtml(en ? q.en : q.hi)}" class="shrink-0 text-[11px] px-2.5 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-ink">${escapeHtml(en ? q.en : q.hi)}</button>`).join('')}
          <button id="chatBridgeGeminiBtn" title="My Gemini" aria-label="My Gemini" class="shrink-0 w-9 h-8 flex items-center justify-center rounded-full bg-emerald-50 hover:bg-emerald-100">${AI_ICONS.gemini}</button>
          <button id="chatBridgeChatGPTBtn" title="My ChatGPT" aria-label="My ChatGPT" class="shrink-0 w-9 h-8 flex items-center justify-center rounded-full bg-amber-50 text-amber-800 hover:bg-amber-100">${AI_ICONS.chatgpt}</button>
        </div>
        <div class="flex items-end gap-2 p-1.5 rounded-2xl border border-warmborder bg-white focus-within:border-ink transition">
          <button id="mainMicBtn" class="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-ink shrink-0" title="${en ? 'Speak (Hindi)' : 'बोलकर पूछें'}">
            <i data-lucide="mic" class="w-4 h-4"></i>
          </button>
          <textarea id="chatInput" rows="1" enterkeyhint="send" placeholder="${en ? 'Ask anything… (Shift+Enter = new line)' : 'कुछ भी पूछें… (नई लाइन: Shift+Enter)'}" class="flex-1 min-w-0 resize-none bg-transparent px-1.5 py-2 text-[13px] leading-snug focus:outline-none max-h-[120px]"></textarea>
          <button id="sendChatBtn" class="px-4 py-2 rounded-xl text-xs font-bold bg-crimson hover:bg-red-600 text-white transition shrink-0 ${CHAT.busy ? 'opacity-60' : ''}" ${CHAT.busy ? 'disabled' : ''}>${CHAT.busy ? '…' : ('Send')}</button>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// VIEW 11: AI POOL (1 TO 10 KEYS), GOOGLE OAUTH & PC CLIPPER
// ============================================================================
// ---------- shared helpers for the AI Pool & 24/7 Kit screen (clean, low-text layout) ----------
const akEn = () => (window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en');
const akT = (hi, en) => (window.ssiroPick ? window.ssiroPick(hi, en) : (akEn() ? en : hi));
const AK_TABS = [['ai', 'sparkles', 'AI', 'AI'], ['google', 'shield-check', 'Google', 'Google'], ['247', 'timer', '24x7', '24x7'], ['more', 'sliders-horizontal', 'और', 'More']];
function akTab() { let t = ''; try { t = localStorage.getItem('ssiro_ak_tab') || ''; } catch (e) {} return AK_TABS.some(x => x[0] === t) ? t : 'ai'; }
function akSetTab(t) {
  try { localStorage.setItem('ssiro_ak_tab', t); } catch (e) {}
  document.querySelectorAll('[data-ak-tab]').forEach(b => { const on = b.getAttribute('data-ak-tab') === t; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
  document.querySelectorAll('[data-ak-panel]').forEach(p => { p.hidden = p.getAttribute('data-ak-panel') !== t; });
}
if (!window.__akBound) {
  window.__akBound = true;
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-ak-tab],[data-ak-go]');
    if (!b) return;
    akSetTab(b.getAttribute('data-ak-tab') || b.getAttribute('data-ak-go'));
    if (b.hasAttribute('data-ak-go')) document.getElementById('akTabs')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
}
function akHelp(key, html, hi = 'जानकारी', en = 'Details') {
  return (typeof helpToggle === 'function') ? helpToggle('ak_' + key, html, akT(hi, en))
    : `<details class="ssiro-help"><summary><span class="ssiro-help-ico">?</span><span>${akT(hi, en)}</span></summary><div class="ssiro-help-body">${html}</div></details>`;
}

// ---------- AI keys: add / test / remove each free AI ----------
const AIK_INFO = {
  gemini: { hi: 'फ़ोटो, लंबा ट्रांसक्रिप्ट', en: 'Images, long transcripts' },
  groq: { hi: 'सबसे तेज़', en: 'Fastest' },
  openrouter: { hi: 'बैकअप', en: 'Backup' },
  nvidia: { hi: 'बड़े मॉडल (PC Engine)', en: 'Big models (PC Engine)' },
  github: { hi: 'GPT-4o mini', en: 'GPT-4o mini' },
  openai: { hi: 'पेड', en: 'Paid' }
};
function aikAgo(t) {
  if (!t) return '';
  const m = Math.round((Date.now() - t) / 60000), en = akEn();
  if (m < 1) return en ? 'just now' : 'अभी';
  if (m < 60) return en ? `${m} min ago` : `${m} मिनट पहले`;
  const h = Math.round(m / 60); if (h < 48) return en ? `${h} h ago` : `${h} घंटे पहले`;
  return en ? `${Math.round(h / 24)} days ago` : `${Math.round(h / 24)} दिन पहले`;
}
function renderAiKeyRow(p) {
  const en = akEn();
  const code = providerStateCode(p);
  const cooling = p.apiKey && typeof providerIsCooling === 'function' && providerIsCooling(p);
  const st = code === 'nokey' ? { hi: 'key नहीं', en: 'No key', tone: 'none' } : code === 'untested' ? { hi: 'जाँची नहीं', en: 'Not tested', tone: 'none' } : (PROV_STATE_TEXT[code] || PROV_STATE_TEXT.other);
  const tone = p.enabled === false ? 'none' : cooling && code === 'ok' ? 'warn' : st.tone;
  const label = p.enabled === false ? (en ? 'Off' : 'बंद') : cooling && code === 'ok' ? (en ? 'Resting' : 'आराम पर') : (en ? st.en : st.hi);
  const using = window.__aiLast && window.__aiLast.id === p.id && Date.now() - window.__aiLast.at < 30 * 60000;
  const info = AIK_INFO[p.id] || {};
  const link = (typeof PROV_LINKS !== 'undefined' && PROV_LINKS[p.id]) || '';
  const meta = p.apiKey ? `${escapeHtml(p.model || '')}${p.testedAt ? ` · ${aikAgo(p.testedAt)}` : ''}${p.status === 'ok' && p.ms ? ` · ${(p.ms / 1000).toFixed(1)}s` : ''}` : '';
  return `<div class="ak-key ${using ? 'is-using' : ''}">
    <div class="ak-key-top">
      <div class="min-w-0">
        <div class="ak-key-name">${escapeHtml(p.name)}${using ? `<span class="ak-live-dot" title="${en ? 'Answering now' : 'अभी यही जवाब दे रहा'}"></span>` : ''}</div>
        <div class="ak-key-sub">${escapeHtml(en ? info.en || p.skill : info.hi || p.skill)}</div>
      </div>
      <button data-aik-status="${p.id}" class="ak-pill is-${tone} shrink-0" ${code !== 'ok' && code !== 'nokey' && code !== 'untested' ? '' : 'disabled'}><span></span>${escapeHtml(label)}</button>
    </div>
    <div class="ak-key-in">
      <div class="relative flex-1 min-w-0">
        <input data-key-prov="${p.id}" type="password" autocomplete="off" spellcheck="false" value="${escapeHtml(p.apiKey)}" placeholder="${en ? 'Paste API key' : 'API key पेस्ट करें'}" class="prov-key-input ak-input pr-8" />
        <button data-aik-eye="${p.id}" type="button" title="${en ? 'Show / hide' : 'दिखाएँ / छुपाएँ'}" class="ak-eye shrink-0">👁</button>
      </div>
      <button data-test-prov="${p.id}" class="test-prov-btn ak-btn ak-btn-dark shrink-0">${p.apiKey ? ('Test') : ('Save')}</button>
    </div>
    ${p.apiKey ? `<div class="ak-key-foot">
      <span class="truncate">${meta}</span>
      <span class="ak-key-acts">
        <label><input data-aik-on="${p.id}" type="checkbox" ${p.enabled !== false ? 'checked' : ''} class="accent-emerald-600" />${en ? 'Use' : 'चालू'}</label>
        <button data-aik-del="${p.id}" class="ak-link-red shrink-0">${'Remove'}</button>
      </span>
    </div>` : (link ? `<div class="ak-key-foot"><a href="${link}" target="_blank" rel="noopener" class="ak-link-red">${en ? 'Get free key →' : 'फ़्री key लें →'}</a></div>` : '')}
  </div>`;
}
function renderAiKeysCard() {
  const en = akEn();
  const main = ['gemini', 'groq', 'openrouter', 'nvidia'];
  const extra = state.providers.filter(p => !main.includes(p.id) && p.id !== 'ollama');
  const working = state.providers.filter(p => p.apiKey && p.enabled !== false && p.status === 'ok').length;
  const chain = (typeof pickProviderChain === 'function' ? pickProviderChain('general') : []).map(p => aiShortName ? aiShortName(p.name) : p.name);
  const last = window.__aiLast;
  const oll = state.providers.find(p => p.id === 'ollama');
  const olLive = Boolean(window.__SSIRO_OLLAMA_LIVE);
  return `<div class="bento-card p-4 sm:p-5 space-y-3">
    <div class="ak-head">
      <div class="ak-title">${en ? 'AI keys' : 'AI keys'} <span class="ak-count ${working ? 'is-ok' : 'is-bad'}">${working} ${en ? 'on' : 'चालू'}</span></div>
      <button id="testAllProvBtn" class="ak-btn ak-btn-dark shrink-0">${'Test all'}</button>
    </div>
    <div class="ak-chain"><i data-lucide="route" class="w-3.5 h-3.5 shrink-0"></i><span class="truncate">${chain.length ? escapeHtml(chain.join(' → ')) : (en ? 'No working key yet' : 'अभी कोई key चालू नहीं')}</span></div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
      ${state.providers.filter(p => main.includes(p.id)).map(renderAiKeyRow).join('')}
    </div>
    ${oll ? `<div class="ak-line desk-only">
      <div class="min-w-0"><div class="ak-key-name">⚡ ${escapeHtml(oll.name)}</div><div class="ak-key-sub">${en ? 'On your PC, no key' : 'PC पर, बिना key'}${olLive ? ` · ${escapeHtml(oll.model)}` : ''}</div></div>
      <span class="ak-pill is-${olLive ? 'ok' : 'warn'} shrink-0"><span></span>${olLive ? (en ? 'Running' : 'चालू') : (en ? 'Not found' : 'नहीं मिला')}</span>
      <button id="installOllamaBtn" class="ak-btn shrink-0">${olLive ? ('Refresh') : ('Install')}</button>
      <span id="ollamaInstallStatus" class="w-full text-[11px] text-muted"></span>
    </div>` : ''}
    ${extra.length ? `<details class="ak-fold" ${extra.some(p => p.apiKey) ? 'open' : ''}><summary>${en ? 'More AIs' : 'और AI'} <span>${extra.map(p => escapeHtml(aiShortName ? aiShortName(p.name) : p.name)).join(' · ')}</span></summary>
      <div class="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-2.5">${extra.map(renderAiKeyRow).join('')}</div></details>` : ''}
    ${akHelp('keys', `<ul class="list-disc pl-4 space-y-1">
      <li>${akT('Keys सिर्फ़ इसी डिवाइस पर, encrypt होकर रहती हैं।', 'Keys stay encrypted on this device only.')}</li>
      <li>${akT('एक AI व्यस्त हो या फ़्री सीमा पूरी हो, तो ऐप अपने-आप अगले पर चला जाता है। ऊपर वाला क्रम यही दिखाता है।', 'If one AI is busy or out of free limit, the app moves to the next by itself. The order above shows this.')}</li>
      <li>${akT('आख़िरी जवाब', 'Last answer')}: <b>${last ? `${escapeHtml(aiShortName ? aiShortName(last.name) : last.name)} · ${aikAgo(last.at)} · ${((last.ms || 0) / 1000).toFixed(1)}s` : akT('अभी कोई नहीं', 'none yet')}</b></li>
      <li class="desk-only">${akT('Ollama PC पर चलने वाला मुफ़्त AI है — इंटरनेट वाले AI व्यस्त हों तो आख़िरी सहारा।', 'Ollama is a free AI on your PC — the last backup when online AIs are busy.')}</li>
    </ul>`, 'कैसे काम करता है?', 'How it works')}
  </div>`;
}

// ---------- Google / YouTube account card ----------
function renderAkGoogleCard() {
  const en = akEn(), o = state.oauth;
  const syncOn = (typeof syncAuth === 'function' && syncAuth().rt);
  const lockOn = Boolean(window.SSIRO_LOCK?.enabled());
  return `<div class="bento-card p-4 sm:p-5 space-y-3">
    <div class="ak-head">
      <div class="ak-title"><i data-lucide="shield-check" class="w-4 h-4 text-emeraldpro"></i>Google</div>
      <span class="ak-pill is-${o.connected ? 'ok' : 'bad'} shrink-0"><span></span>${o.connected ? akT('जुड़ा है', 'Connected') : akT('नहीं जुड़ा', 'Not connected')}</span>
    </div>
    ${o.connected && (o.userEmail || o.channelTitle) ? `<div class="ak-sub truncate">${escapeHtml(o.userEmail || o.channelTitle)}</div>` : ''}
    ${state.savedChannels.length ? `<div class="space-y-1.5">
      ${state.savedChannels.map(ch => `<div class="ak-line">
        <div class="flex items-center gap-2.5 min-w-0">
          ${ch.avatar ? `<img src="${escapeHtml(ch.avatar)}" class="w-8 h-8 rounded-full object-cover shrink-0" />` : `<div class="w-8 h-8 rounded-full bg-crimson text-white text-xs font-bold flex items-center justify-center shrink-0">${escapeHtml(String(ch.title || '?')[0])}</div>`}
          <div class="min-w-0"><div class="ak-key-name truncate">${escapeHtml(ch.title)}</div>${ch.subs ? `<div class="ak-key-sub">${escapeHtml(String(ch.subs))} subs</div>` : ''}</div>
        </div>
        <button data-switch-ch="${escapeHtml(ch.id)}" class="switch-ch-pill ak-btn shrink-0 ${ch.id === state.selectedChannel ? 'ak-btn-dark' : ''}">${ch.id === state.selectedChannel ? akT('चालू', 'Active') : akT('खोलें', 'Open')}</button>
      </div>`).join('')}
    </div>` : ''}
    <button id="googleSignInBtn" class="ak-google-btn">
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.6 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.2 5.6l6.2 5.2C40.9 35.4 44 30.1 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>
      <span>${o.connected ? akT('Google दोबारा जोड़ें', 'Reconnect Google') : 'Continue with Google'}</span>
    </button>
    <div class="ak-btn-row">
      <button id="exportVaultBtn" type="button" class="ak-btn ak-btn-sm">🔒 ${akT('बैकअप फ़ाइल', 'Backup file')}</button>
      <label class="ak-btn ak-btn-sm cursor-pointer">⬆ ${akT('बैकअप से वापस', 'Restore backup')}<input id="importVaultIn" type="file" accept=".json,application/json" class="hidden" /></label>
    </div>
    ${(() => {
      const t = Number(localStorage.getItem('ssiro_last_backup_at') || 0);
      const kb = Math.round(((syncMeta().bytes || 0) + (mMeta().bytes || 0)) / 1024);
      const drive = kb ? ` · ${akT('Drive पर', 'On Drive')} ${kb >= 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB'} 🔒` : '';
      return `<div class="ak-sub">${t ? akT('आख़िरी बैकअप: ', 'Last backup: ') + new Date(t).toLocaleDateString('hi-IN') : akT('अभी कोई बैकअप फ़ाइल नहीं', 'No backup file yet')}${drive}</div>`;
    })()}
    ${state.savedChannels.length ? `<button type="button" data-open-ch-sheet class="ak-add">＋ ${akT('चैनल जोड़ें / बदलें', 'Add / switch channel')}</button>` : ''}
    ${window.SSIRO_Quota ? SSIRO_Quota.meterHtml() : ''}
    <div class="ak-list">
      <div class="ak-li"><span class="min-w-0">☁ ${akT('फ़ोन ⇄ PC सिंक', 'Phone ⇄ PC sync')}<em class="ak-li-s" id="fbWho"></em></span><span class="ak-li-acts">
        <button id="fbConnect" type="button" data-fb="connect" class="ak-btn ak-btn-sm ak-btn-dark shrink-0">${akT('साइन इन', 'Sign in')}</button>
        <button id="syncNowBtn" class="px-3 py-1 rounded-full text-[10px] font-bold text-white bg-slate-500 shrink-0">Sync now</button>
      </span></div>
      <div class="ak-li"><span class="min-w-0">🗂 ${akT('Drive बैकअप', 'Drive backup')}<em class="ak-li-s">${window.SSIRO_Backup && SSIRO_Backup.last() ? new Date(SSIRO_Backup.last()).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : akT('रोज़ अपने-आप', 'Daily, by itself')}</em></span><span class="ak-li-acts">
        <button type="button" data-fb="backup" class="ak-btn ak-btn-sm shrink-0">${akT('अभी लें', 'Back up')}</button>
        <button type="button" data-fb="restore" class="ak-btn ak-btn-sm shrink-0">${akT('वापस लाएँ', 'Restore')}</button>
      </span></div>
      <div class="ak-li"><span>🔄 ${akT('ऐप अपडेट करें', 'Update app')}</span><button id="appUpdateBtn" class="ak-btn ak-btn-sm shrink-0">${akT('नया लाएँ', 'Get latest')}</button></div>
      <div class="ak-li"><span>🔒 ${akT('स्क्रीन लॉक', 'Screen lock')}</span><button id="appLockBtn" class="ak-btn ak-btn-sm shrink-0">${lockOn ? akT('चालू', 'On') : akT('बंद', 'Off')}</button></div>
    </div>
    <details class="ak-fold" ${!(state.oauth.clientId || (window.ssiroPubCid && window.ssiroPubCid())) ? 'open' : ''}><summary>⚙️ ${akT('OAuth सेटिंग', 'OAuth settings')}</summary>
      <div class="mt-2.5 space-y-2">
        <input id="oauthClientIdInput" type="password" value="${escapeHtml(o.clientId)}" placeholder="Google OAuth Client ID" class="ak-input" />
        <input id="oauthSecretInput" type="password" value="${escapeHtml(o.clientSecret || '')}" placeholder="Client Secret" class="ak-input" />
        <div class="ak-btn-row is-5">
          <button id="saveOauthBtn" class="ak-btn ak-btn-dark">${akT('सेव', 'Save')}</button>
          <button type="button" data-copy-cid class="ak-btn" title="${akT('Client ID कॉपी', 'Copy Client ID')}" aria-label="Copy Client ID">📋</button>
          <button type="button" data-copy-cid-link class="ak-btn" title="${akT('नए फ़ोन/ब्राउज़र के लिए एक बार वाला लिंक', 'One-time link for a new phone or browser')}" aria-label="Setup link">🔗</button>
          <button type="button" data-cid-qr class="ak-btn" title="${akT('Phone के camera से scan करें', 'Scan with the phone camera')}" aria-label="Phone setup QR"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/></svg></button>
          <button id="oauthGuideBtn" class="ak-btn">${akT('गाइड', 'Guide')}</button>
        </div>
        <div class="ak-sub">${akT('Client Secret डालने पर बार-बार लॉगिन नहीं करना पड़ता।', 'With the Client Secret you stay signed in.')}</div>
      </div>
    </details>
    <details class="ak-fold"><summary>🗂 ${akT('हैंडल, लोगो और बैकअप', 'Handle, logo & backup')}</summary>
      <div class="mt-2.5 space-y-2.5">
        <div class="space-y-1.5">
          <div class="ak-key-sub">${akT('@Handle + YouTube API key से सिंक', 'Sync by @Handle + YouTube API key')}</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <input id="quickYtHandleIn" type="text" value="${escapeHtml(o.quickHandle || '')}" placeholder="@SanatanSamiksha" class="ak-input" />
            <input id="quickYtApiKeyIn" type="password" value="${escapeHtml(o.ytApiKey || '')}" placeholder="YouTube API Key" class="ak-input" />
          </div>
          <button id="quickSyncHandleBtn" class="ak-btn w-full">${akT('वीडियो सिंक करें', 'Sync videos')}</button>
        </div>
        <div class="flex gap-1.5">
          <input id="oauthTokenInput" type="password" value="${escapeHtml(o.accessToken)}" placeholder="${akT('Access token (manual)', 'Access token (manual)')}" class="ak-input flex-1 min-w-0" />
          <button id="syncLiveYtBtn" class="ak-btn shrink-0">Sync</button>
        </div>
        <div class="ak-li"><span>${akT('ऐप लोगो', 'App logo')}</span><span class="ak-li-acts">
          <label class="ak-btn ak-btn-sm cursor-pointer shrink-0">${akT('बदलें', 'Upload')}<input id="customLogoUploadIn" type="file" accept="image/*" class="hidden" /></label>
          ${state.customLogo ? `<button id="resetLogoBtn" class="ak-btn ak-btn-sm shrink-0">Reset</button>` : ''}
        </span></div>
        <div class="ak-grid-3">
          <button id="copyMobileSyncBtn" class="ak-btn ak-btn-sm">${akT('सिंक कॉपी', 'Copy sync')}</button>
          <button id="pasteMobileSyncBtn" class="ak-btn ak-btn-sm">${akT('सिंक पेस्ट', 'Paste sync')}</button>
          <button id="wipeAllDataBtn" class="ak-btn ak-btn-sm ak-btn-danger">${akT('सब मिटाएँ', 'Wipe all')}</button>
        </div>
      </div>
    </details>
    ${akHelp('google', akT('लॉगिन होते ही YouTube, Analytics, Drive और Search Console अपने-आप सिंक होते हैं। ऊपर हेडर से Sync या Logout करें।', 'On sign-in, YouTube, Analytics, Drive and Search Console sync on their own. Use the top header to Sync or Logout.'))}
  </div>`;
}

function renderAutopilotView() {
  const en = akEn(), tab = akTab();
  const working = state.providers.filter(p => p.apiKey && p.enabled !== false && p.status === 'ok').length;
  const g = Boolean(state.oauth.connected);
  const r = window.SSIRO_24x7, rPaused = r ? r.paused() : true;
  const pr = window.SSIRO_Device && SSIRO_Device.progress ? SSIRO_Device.progress() : null;
  const stat = (go, icon, tone, k, v) => `<button type="button" data-ak-go="${go}" class="ak-stat is-${tone}"><span class="ak-stat-ico"><i data-lucide="${icon}" class="w-4 h-4"></i></span><span class="min-w-0"><span class="ak-stat-k">${k}</span><span class="ak-stat-v">${v}</span></span></button>`;
  const panel = (id, html) => `<div class="ak-panel" data-ak-panel="${id}" ${tab === id ? '' : 'hidden'}>${html}</div>`;
  return `
    ${moduleHeader('autopilot')}
    <div class="ak-stats">
      ${stat('ai', 'sparkles', working ? 'ok' : 'bad', 'AI keys', working ? `${working} ${akT('चालू', 'on')}` : akT('कोई नहीं', 'None'))}
      ${stat('google', 'shield-check', g ? 'ok' : 'bad', 'Google', g ? akT('जुड़ा है', 'Connected') : akT('नहीं जुड़ा', 'Not connected'))}
      ${stat('247', 'timer', !r ? 'warn' : rPaused ? 'warn' : 'ok', '24x7', !r ? '—' : rPaused ? akT('रुका', 'Paused') : akT('चालू', 'On'))}
      ${stat('more', 'monitor-smartphone', pr && pr.done >= pr.total ? 'ok' : 'warn', akT('सेटअप', 'Setup'), pr ? `${pr.done}/${pr.total}` : '—')}
    </div>
    <div id="akTabs" class="ak-tabs" role="tablist">
      ${AK_TABS.map(([id, ic, hi, enL]) => `<button type="button" role="tab" data-ak-tab="${id}" aria-selected="${tab === id}" class="ak-tab ${tab === id ? 'is-on' : ''}"><i data-lucide="${ic}" class="w-4 h-4"></i><span>${en ? enL : hi}</span></button>`).join('')}
    </div>
    ${panel('ai', renderAiKeysCard())}
    ${panel('google', renderAkGoogleCard())}
    ${panel('247', window.SSIRO_24x7 ? SSIRO_24x7.cardHtml() : `<div class="bento-card p-4 ak-sub">${akT('24x7 कुछ सेकंड में शुरू होगा।', '24x7 starts in a few seconds.')}</div>`)}
    ${panel('more', `
      ${window.SSIRO_Device ? SSIRO_Device.cardHtml() : ''}
      <div class="bento-card p-4 sm:p-5 desk-only">
        <div class="ak-row">
          <div class="min-w-0"><div class="ak-title"><i data-lucide="scissors" class="w-4 h-4"></i>PC Clipper</div><div class="ak-sub">${akT('PC पर क्लिप काटने की फ़ाइल', 'Clip-cutting file for the PC')}</div></div>
          <button id="dlClipperKitBtn" class="ak-btn shrink-0"><i data-lucide="download" class="w-3.5 h-3.5"></i>.py</button>
        </div>
      </div>
      ${renderAppHealthCard()}
      <div class="bento-card p-4 sm:p-5">
        <div class="ak-row">
          <div class="min-w-0"><div class="ak-title"><i data-lucide="layout-grid" class="w-4 h-4"></i>${akT('लेआउट', 'Layout')}</div><div class="ak-sub">${window.SSIRO_Layout && SSIRO_Layout.isCustom() ? akT('क्रम आपने बदला है', 'You changed the order') : akT('टैब या बॉक्स दबाकर खींचें', 'Press and drag a tab or box')}</div></div>
          ${window.SSIRO_Layout && SSIRO_Layout.isCustom() ? `<button type="button" data-ssl-reset-all="1" class="ak-btn shrink-0">↺ ${akT('पहले जैसा', 'Reset')}</button>` : ''}
        </div>
      </div>
    `)}
  `;
}

