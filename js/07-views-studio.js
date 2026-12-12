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
  const hooksList = tl.hooksPreview || [];
  const customLocked = String(tl.customLockedHook || '').trim();
  const lockedIdx = tl.lockedHookIdx ?? 0;
  const lockedObj = (!customLocked && lockedIdx !== 'all' && hooksList[lockedIdx]) ? hooksList[lockedIdx] : null;

  const pickHook = (i, fallbackHi, fallbackHg, fallbackEn) => {
    if (customLocked) return { hindi: customLocked, hinglish: customLocked, english: customLocked };
    if (lockedObj) return { hindi: lockedObj.hindi || fallbackHi, hinglish: lockedObj.hinglish || fallbackHg, english: lockedObj.english || fallbackEn };
    const slot = hooksList[i];
    return {
      hindi: (slot?.hindi) || concept.hookHindi || fallbackHi,
      hinglish: (slot?.hinglish) || concept.hookHinglish || fallbackHg,
      english: (slot?.english) || concept.hookEnglish || fallbackEn
    };
  };

  const hA = pickHook(0, concept.hookHindi || 'बड़ा प्रमाण?', concept.hookHinglish || 'REAL PROOF?', concept.hookEnglish || 'REAL PROOF?');
  const hB = pickHook(1, intentObj.id === 'debate' || fmtObj.id === 'debate' ? '1 सवाल | जवाब गायब!' : 'दावा बनाम | असली प्रमाण', 'CLAIM VS | REAL PROOF', 'MYTH VS | REAL FACT');
  const hC = pickHook(2, concept.hookHindi || 'अनकहा सच?', concept.hookHinglish || 'UNTOLD FACT?', concept.hookEnglish || 'THE UNTOLD TRUTH');

  // Each variant gets its own layout concept: A = chosen concept, B/C = the next two (all different families)
  const cList = Array.isArray(tl.concepts) && tl.concepts.length ? tl.concepts : [concept];
  const baseIdx = tl.selectedConceptIdx || 0;
  const hookSet = [hA, hB, hC];
  const specs = ['A', 'B', 'C'].map((code, k) => {
    const cc = cList[(baseIdx + k) % cList.length] || concept;
    const lay = typeof findThumbConcept === 'function' ? findThumbConcept(cc.layoutId) : null;
    return {
      id: code, shortCode: code,
      layoutId: lay?.id || '',
      layoutSpec: lay ? conceptMockSpec(lay, tl, code) : null,
      label: `Variant ${code} — ${lay?.name || cc.subStyleName || fmtObj.name}`,
      angle: lay ? `${lay.name}: ${lay.layout}` : `${cc.subStyleName || fmtObj.name}: ${cc.whatIsShown || ''}`,
      lighting: lay?.light || 'Light chosen to fit the emotion',
      hooks: hookSet[k], activeLang: 'hindi',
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
function getActiveRef(tl = state.thumbLab) {
  if (!tl.refId) return null;
  if (tl.refId === 'auto') {
    const ctx = tl._lastPromptCtx || {};
    return rankRefsForTopic(ctx.title || tl.manualTitle || '', ctx.facts || tl.docText || '', tl)[0]?.r || null;
  }
  return REF_STATE.list.find(r => r.id === tl.refId) || null;
}
// Learned ideas from saved references (never the raw image, never a copy).
// Uses the chosen ref (or the best matches) and only refs that already have Design DNA.
function refInsights(tl = state.thumbLab, title = '', facts = '', max = 3) {
  if (!tl || tl.refId === 'none' || !tl.refId) return [];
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

// ---------------- UI ----------------
function renderThumbStepNav(activeTitle) {
  const tl = state.thumbLab;
  const steps = [
    ['thumbStep1', 'Topic', Boolean(tl.manualTitle || tl.docText || tl.inputMode === 'video')],
    ['thumbFormatSection', 'Format', Boolean(tl.formatId)],
    ['thumbRefSection', 'Reference', Boolean(tl.refId)],
    ['thumbBrandSection', 'Font', getBrandKit().confirmed],
    ['thumbMyFaceSection', 'My Face', Boolean(getThumbHostPick(tl).photo)],
    ['thumbPhotosSection', 'Search', Boolean(tl.selectedWikiUrls?.length)],
    ['thumbRunAiSection', 'Create', Boolean(tl.concepts?.length)],
    ['thumbHooksSection', 'Hook', Boolean(tl.variants?.length)],
    ['thumbArenaSection', 'Test', Boolean((tl.slots || []).some(Boolean))]
  ];
  const next = steps.findIndex(x => !x[2]);
  return `
    <nav class="thumb-step-nav sticky top-0 z-20 -mx-1 px-1 py-1.5 bg-[#FBFAF7]/95 backdrop-blur border-b border-warmborder">
      <div class="thumb-step-strip flex flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar">
        ${steps.map(([id, label, done], i) => {
          const isCur = i === (next === -1 ? 0 : next);
          const chipCls = isCur
            ? 'bg-crimson text-white border-crimson shadow-xs'
            : done
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-white border-warmborder text-ink';
          const numCls = isCur ? 'bg-white text-crimson' : done ? 'bg-emeraldpro text-white' : 'bg-stone-100 text-ink';
          return `
            <a href="#${id}" ${isCur ? 'aria-current="step"' : ''} class="thumb-step-chip shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${chipCls}">
              <span class="w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-extrabold ${numCls}">${done && !isCur ? '✓' : i + 1}</span>
              <span>${label}</span>
            </a>${i < steps.length - 1 ? '<span class="text-stone-300 text-xs shrink-0">›</span>' : ''}`;
        }).join('')}
      </div>
    </nav>`;
}
function renderBrandKitCard() {
  const tl = state.thumbLab;
  const bk = getBrandKit();
  const opts = (sel, devaOnly) => THUMB_FONT_CATALOG.filter(f => !devaOnly || f.deva).map(f => `<option value="${escapeHtml(f.id)}" ${sel === f.id ? 'selected' : ''}>${escapeHtml(f.id)} — ${escapeHtml(f.note)}</option>`).join('');
  const isOpen = Boolean(tl.brandOpen || !bk.confirmed);
  return `
    <details id="thumbBrandAcc" data-acc-key="brandOpen" class="bento-card thumb-acc overflow-hidden ${bk.confirmed ? '' : 'ring-2 ring-amber-300'}" ${isOpen ? 'open' : ''}>
      <summary class="px-4 py-3 flex items-center justify-between gap-2 hover:bg-stone-50/60 transition">
        <span class="flex items-center gap-2 min-w-0">
          <span class="thumb-step-icon-box"><i data-lucide="type" class="w-3.5 h-3.5"></i></span>
          ${thumbStepBadge(3, bk.confirmed)}
          <span class="min-w-0 truncate">
            <span class="text-xs sm:text-sm font-bold text-ink">Brand Font</span>
            <span class="text-[11px] text-muted ml-2 hidden sm:inline">Headline: ${escapeHtml(bk.hindiFont)} | English: ${escapeHtml(bk.englishFont)}</span>
          </span>
        </span>
        <span class="flex items-center gap-2 shrink-0">
          <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-warmborder text-ink">${escapeHtml(bk.hindiFont)} (${tl.lineMode === '1line' ? '1-Line' : '2-Line'})</span>
          <i data-lucide="chevron-down" class="thumb-acc-chev w-4 h-4"></i>
        </span>
      </summary>
      <div class="p-4 pt-2 border-t border-warmborder space-y-3">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label class="text-[11px] font-bold text-muted">Hindi font
            <select id="bkHindiFont" class="mt-1 w-full text-xs bg-[#F7F6F2] border border-warmborder rounded-xl px-2.5 py-2 text-ink">${opts(bk.hindiFont, true)}</select>
          </label>
          <label class="text-[11px] font-bold text-muted">English / numbers font
            <select id="bkEnglishFont" class="mt-1 w-full text-xs bg-[#F7F6F2] border border-warmborder rounded-xl px-2.5 py-2 text-ink">${opts(bk.englishFont, false)}</select>
          </label>
        </div>
        <div class="flex flex-wrap items-center gap-3 text-[11px] font-bold text-muted">
          <label class="flex items-center gap-1.5">Line 1 <input id="bkLine1Color" type="color" value="${escapeHtml(bk.line1Color)}" class="w-8 h-7 rounded border border-warmborder"></label>
          <label class="flex items-center gap-1.5">Line 2 <input id="bkLine2Color" type="color" value="${escapeHtml(bk.line2Color)}" class="w-8 h-7 rounded border border-warmborder"></label>
          <label class="flex items-center gap-1.5"><input id="bkSendFontFile" type="checkbox" ${bk.sendFontFile ? 'checked' : ''} class="rounded"> Also send font file (.ttf)</label>
        </div>
        <div class="rounded-xl bg-[#0b1220] p-3 text-center leading-tight">
          <div style="font-family:'${escapeHtml(bk.hindiFont)}';font-weight:${fontMeta(bk.hindiFont).weight};font-size:34px;color:${escapeHtml(bk.line1Color)};text-shadow:0 2px 14px rgba(0,0,0,.55)">असली प्रमाण</div>
          <div style="font-family:'${escapeHtml(bk.englishFont)}';font-weight:${fontMeta(bk.englishFont).weight};font-size:30px;color:${escapeHtml(bk.line2Color)};text-shadow:0 2px 14px rgba(0,0,0,.55)">2300 YEARS OLD PROOF</div>
        </div>
        ${infoToggle('Font की असली .ttf files app के साथ आती हैं। <b>Desktop (Chrome Bridge):</b>  <b>Phone:</b> share में सिर्फ़ फ़ोटो जा सकती हैं, इसलिए "⬇ Font" से file save करके ChatGPT में attach करें। Gemini और Claude font file नहीं लेते — उन्हें आपके font में बनी Typography image जाती है।', 'Font file कैसे जाती है')}
        <div class="flex flex-wrap gap-2">
          <button type="button" id="brandSaveBtn" class="px-4 py-2 rounded-xl bg-crimson text-white text-xs font-bold">✓ Set as brand font</button>
          <button type="button" id="brandDlFontBtn" class="px-3 py-2 rounded-xl bg-[#F7F6F2] border border-warmborder text-xs font-bold text-ink">⬇ Font files</button>
          <label class="flex items-center gap-1.5 text-[11px] text-muted"><input id="bkEnabled" type="checkbox" ${bk.enabled ? 'checked' : ''} class="rounded"> Brand font set</label>
        </div>
      </div>
    </details>`;
}
function thumbStepBadge(n, done) {
  return `<span class="w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-[11px] font-extrabold ${done ? 'bg-emeraldpro text-white' : 'bg-crimson text-white'}">${done ? '✓' : n}</span>`;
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
    <div class="relative group rounded-xl overflow-hidden border ${active?.id === r.id ? 'border-crimson ring-2 ring-red-200' : 'border-warmborder'} bg-black">
      <button type="button" data-ref-pick="${escapeHtml(r.id)}" class="ref-pick-btn block w-full" title="${escapeHtml(r.title || '')}">
        <img src="${dataUrlToBlobUrl(r.preview)}" alt="" loading="lazy" class="w-full aspect-video object-cover ${active?.id === r.id ? '' : 'opacity-95'}" />
      </button>
      ${big ? '' : `<button type="button" data-ref-del="${escapeHtml(r.id)}" title="Delete" class="ref-del-btn absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white text-[11px] font-bold">✕</button>`}
      <div class="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/85 to-transparent px-1.5 pt-3 pb-1 text-[9px] text-white flex items-center justify-between gap-1 pointer-events-none">
        <span class="truncate">${escapeHtml(r.dna?.angle || r.niche || (r.source === 'auto' ? 'Auto' : 'Mine'))}</span>
        <span class="shrink-0">${r.outlier ? `${r.outlier}×` : r.views ? fmtCount(r.views) : ''}${r.dna ? '' : ' ·DNA?'}</span>
      </div>
    </div>`;
  const refOpen = Boolean(tl.refAccOpen || tl.refLibOpen);
  return `
    <details id="thumbRefSection" data-acc-key="refAccOpen" class="bento-card thumb-acc overflow-hidden" ${refOpen ? 'open' : ''}>
      <summary class="px-4 py-3 flex items-center justify-between gap-2 hover:bg-stone-50/60 transition">
        <span class="flex items-center gap-2 min-w-0">
          <span class="thumb-step-icon-box"><i data-lucide="image" class="w-3.5 h-3.5"></i></span>
          ${thumbStepBadge(2, Boolean(active) || tl.refId === 'none')}
          <span class="min-w-0 truncate">
            <span class="text-xs sm:text-sm font-bold text-ink">Design Reference</span>
            <span class="text-[11px] text-muted ml-2 hidden sm:inline truncate">${active ? escapeHtml(active.title || 'Reference selected') : 'Add reference links or images'}</span>
          </span>
        </span>
        <span class="flex items-center gap-2 shrink-0">
          <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-warmborder text-ink">${REF_STATE.list.length} Saved</span>
          <i data-lucide="chevron-down" class="thumb-acc-chev w-4 h-4"></i>
        </span>
      </summary>
      <div class="p-4 pt-2 border-t border-warmborder space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-[11px] text-muted">${REF_STATE.list.length} saved</span>
          <div class="flex items-center gap-1.5">
            <button type="button" id="refNoneBtn" class="px-2.5 py-1 rounded-lg text-[10px] font-bold ${tl.refId === 'none' ? 'bg-ink text-white' : 'bg-[#F7F6F2] border border-warmborder text-muted'}">Skip</button>
            <button type="button" id="refToggleLibBtn" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#F7F6F2] border border-warmborder text-ink">${showLib ? 'Close Library' : 'Library'}</button>
          </div>
        </div>

      ${active ? `
        <div class="flex gap-3 p-2.5 rounded-xl bg-red-50/40 border border-red-200">
          <div class="w-36 sm:w-44 shrink-0">${card(active, true)}</div>
          <div class="min-w-0 text-[11px] space-y-1">
            <div class="font-bold text-ink">${tl.refId === 'auto' ? 'Auto-matched reference' : 'Selected reference'}${active.title ? ` · <span class="font-normal text-muted">${escapeHtml(active.title.slice(0, 60))}</span>` : ''}</div>
            ${active.dna ? `<div class="text-ink">${escapeHtml(active.dna.recipe || active.dna.layout)}</div><div class="text-muted">${escapeHtml([active.dna.palette, active.dna.emotion, active.dna.why].filter(Boolean).join(' · '))}</div>` : `<div class="text-amber-800">No Design DNA yet <button type="button" id="refAnalyzeOneBtn" data-ref-id="${escapeHtml(active.id)}" class="font-bold underline">Analyze</button></div>`}
            <button type="button" id="refClearBtn" class="text-[10px] font-bold text-crimson">Remove</button>
          </div>
        </div>` : ''}

      ${ranked.length ? `
        <div class="space-y-1.5">
          <div class="flex items-center justify-between gap-2"><span class="text-[11px] font-bold text-muted">Matching this topic</span>
            <button type="button" id="refAutoPickBtn" class="px-2 py-0.5 rounded-lg text-[10px] font-bold ${tl.refId === 'auto' ? 'bg-crimson text-white' : 'bg-[#F7F6F2] border border-warmborder text-ink'}">Auto-match</button></div>
          <div class="grid grid-cols-3 gap-2">${ranked.map(x => card(x.r, true)).join('')}</div>
        </div>` : REF_STATE.list.length && activeTitle && activeTitle !== 'Your Video Title' ? `<div class="text-[11px] text-muted">No matching reference</div>` : ''}

      ${showLib ? `
        <div class="space-y-2.5 pt-2 border-t border-warmborder">
          <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input id="refLinkIn" type="text" placeholder="YouTube video or channel links" class="sm:col-span-7 px-3 py-2 rounded-xl border border-warmborder bg-[#F7F6F2] text-xs" />
            <button type="button" id="refAddLinkBtn" class="sm:col-span-2 px-3 py-2 rounded-xl bg-ink text-white text-xs font-bold">+ Add</button>
            <label class="sm:col-span-3 cursor-pointer px-3 py-2 rounded-xl bg-[#F7F6F2] border border-warmborder text-xs font-bold text-ink text-center">⬆ Upload images<input id="refUploadIn" type="file" accept="image/*" multiple class="hidden" /></label>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" id="refAutoCollectBtn" class="px-3 py-1.5 rounded-xl bg-crimson text-white text-[11px] font-bold">✨ Auto-Collect viral</button>
            ${pendingDna ? `<button type="button" id="refAnalyzeBtn" class="px-3 py-1.5 rounded-xl bg-[#F7F6F2] border border-warmborder text-[11px] font-bold text-ink">🧠 Design DNA (${pendingDna})</button>` : ''}
            <label class="flex items-center gap-1 text-[10px] text-muted"><input id="refAutoWeeklyCb" type="checkbox" ${state.refAutoCollect !== false ? 'checked' : ''} class="rounded"> Weekly auto</label>
            ${REF_STATE.busy ? `<span class="text-[10px] font-bold text-crimson animate-pulse">${escapeHtml(REF_STATE.busy)}</span>` : ''}
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${['', ...niches].map(n => `<button type="button" data-ref-niche="${escapeHtml(n)}" class="ref-niche-pill px-2.5 py-1 rounded-lg text-[10px] font-bold ${filt === n ? 'bg-ink text-white' : 'bg-white border border-warmborder text-muted'}">${n ? escapeHtml(n) : 'All'} (${n ? REF_STATE.list.filter(r => (r.niche || r.dna?.niche) === n).length : REF_STATE.list.length})</button>`).join('')}
            <button type="button" id="refAddNicheBtn" class="px-2 py-1 rounded-lg text-[10px] font-bold text-crimson">+ Niche</button>
          </div>
          ${list.length ? `<div class="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2 max-h-[420px] overflow-y-auto pr-1">${list.map(r => card(r)).join('')}</div>`
            : `<div class="p-4 rounded-xl bg-[#F7F6F2] border border-dashed border-warmborder text-center text-[11px] text-muted">${REF_STATE.loaded ? 'Empty' : 'Loading…'}</div>`}
          ${infoToggle('Auto-Collect आपके Competitor Watch channels के सबसे ज़्यादा चले videos (उनके औसत से 1.5× ऊपर) और आपकी niche के top videos से thumbnails लाता है — YouTube की सबसे बड़ी quality 1280×720 में। हर reference को AI Vision एक बार पढ़कर उसका "Design DNA" (layout, रंग, text कहाँ, क्यों चलता है) save करता है। Topic डालते ही मेल खाते references ऊपर दिखते हैं। कुछ भी अपने-आप delete नहीं होता — ✕ से आप ही हटाते हैं, और हटाया हुआ दोबारा auto-collect नहीं होता।', 'यह कैसे काम करता है')}
        </div>` : ''}
      </div>
    </details>`;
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
  const v = getSelectedVideo() || { id: 'custom_thumb', title: state.thumbLab.manualTitle || state.thumbLab.docName || '', ctr: 0, views: 0, duration: '00:00', thumbBg: 'from-zinc-900 to-stone-800', thumbTextOld: 'NONE', thumbTextNew: 'NEW', transcript: '', description: '' };
  const tl = state.thumbLab;
  const det = tl.detected;
  const activeTitle = tl.inputMode === 'video' ? v.title : (tl.manualTitle || tl.docName || 'Your Video Title');
  const fmtObj = YT_THUMB_FORMATS_DB[tl.formatId] || YT_THUMB_FORMATS_DB.documentary;
  const activeSub = fmtObj.subStyles.find(s => s.id === tl.subStyleId) || fmtObj.subStyles[0];
  const activeConcept = (tl.concepts && tl.concepts[tl.selectedConceptIdx || 0]) || null;
  const effectiveIntent = getEffectiveThumbIntent(activeTitle, tl.docText || v.transcript || '', tl);
  const fonts = [
    { id: 'auto', label: 'Font: Auto (Niche)' },
    { id: 'Khand', label: 'Khand Bold (Viral Hindi)' },
    { id: 'Teko', label: 'Teko Bold (Debate/News)' },
    { id: 'Rozha One', label: 'Rozha One (Royal/History)' },
    { id: 'Poppins', label: 'Poppins ExtraBold' },
    { id: 'Anton', label: 'Anton Impact' },
    { id: 'Bebas Neue', label: 'Bebas Neue (Doc)' },
    { id: 'Montserrat', label: 'Montserrat Black' }
  ];

  return `
    ${moduleHeader('thumbnail', `
      <div class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto">
        <select id="thumbSizeSel" class="w-full sm:w-auto text-xs font-medium bg-white border border-warmborder rounded-xl px-2 py-1.5 min-w-0">
          <option value="16:9" ${tl.sizeRatio === '16:9' ? 'selected' : ''}>16:9 YT</option>
          <option value="9:16" ${tl.sizeRatio === '9:16' ? 'selected' : ''}>9:16 Shorts</option>
          <option value="4:5" ${tl.sizeRatio === '4:5' ? 'selected' : ''}>4:5 Feed</option>
          <option value="1:1" ${tl.sizeRatio === '1:1' ? 'selected' : ''}>1:1 Square</option>
        </select>
        <select id="thumbLineModeSel" class="w-full sm:w-auto text-xs font-medium bg-white border border-warmborder rounded-xl px-2 py-1.5 min-w-0">
          <option value="2line" ${tl.lineMode === '2line' ? 'selected' : ''}>2-Line Hook</option>
          <option value="1line" ${tl.lineMode === '1line' ? 'selected' : ''}>1-Line Only</option>
        </select>
      </div>
    `)}

    <!-- LIVE PROGRESS / COUNTER-HANDOFF BANNER -->
    ${tl.handoffProgress?.active ? `
      <div id="thumbHandoffProgressBox" class="bento-card p-4 border-2 border-crimson bg-red-50/40 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-extrabold text-crimson">⏳ AI Counter-Redesign Pipeline Running...</span>
          <span class="text-[10px] font-bold text-ink truncate max-w-xs">${escapeHtml(tl.handoffProgress.videoTitle || '')}</span>
        </div>
        <div data-hp-msg class="text-xs font-semibold text-ink">${escapeHtml(tl.handoffProgress.msg || '')}</div>
        <div class="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
          <div data-hp-bar class="h-full bg-crimson transition-all duration-300" style="width:${Math.round(((tl.handoffProgress.step || 1) / 3) * 100)}%"></div>
        </div>
      </div>
    ` : tl.handoffBanner ? `
      <div class="p-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="text-emerald-950 font-medium">✅ ${escapeHtml(tl.handoffBanner)}</div>
        <a href="#thumbArenaSection" class="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-700 shrink-0">↓ Old vs New Test Arena</a>
      </div>
    ` : ''}

    ${renderThumbStepNav(activeTitle)}

    <!-- STEP 1: TOPIC & SOURCE (ALWAYS OPEN AT TOP) -->
    <div id="thumbStep1" class="bento-card p-4 sm:p-5 space-y-3.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          ${thumbStepBadge(1, Boolean(tl.manualTitle || tl.docText || tl.inputMode === 'video'))}
          <h2 class="text-sm font-bold text-ink">1. Topic &amp; Source</h2>
        </div>
        <span class="text-[10px] font-semibold text-muted">Settings below are optional ↓</span>
      </div>

      <div class="flex flex-wrap gap-1.5">
        <button data-tl-mode="title" class="tl-mode-btn px-3 py-1.5 rounded-full text-xs font-bold border transition ${tl.inputMode === 'title' ? 'bg-crimson text-white border-crimson shadow-xs' : 'bg-white border-warmborder text-ink hover:border-crimson/60'}">1. Title</button>
        <button data-tl-mode="doc" class="tl-mode-btn px-3 py-1.5 rounded-full text-xs font-bold border transition ${tl.inputMode === 'doc' ? 'bg-crimson text-white border-crimson shadow-xs' : 'bg-white border-warmborder text-ink hover:border-crimson/60'}">2. PDF / Word</button>
        <button data-tl-mode="video" class="tl-mode-btn px-3 py-1.5 rounded-full text-xs font-bold border transition ${tl.inputMode === 'video' ? 'bg-crimson text-white border-crimson shadow-xs' : 'bg-white border-warmborder text-ink hover:border-crimson/60'}">3. Channel Video</button>
      </div>

      ${tl.inputMode === 'video' ? `
        <select id="thumbVideoPicker" class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs bg-[#F7F6F2] font-medium">
          ${state.videos.length ? state.videos.map(x => `<option value="${x.id}" ${x.id === v.id ? 'selected' : ''}>${escapeHtml(x.title)} (CTR ${x.ctr}%)</option>`).join('') : '<option value="">No channel video synced yet — use Title or PDF mode</option>'}
        </select>
      ` : tl.inputMode === 'title' ? `
        <div class="space-y-2">
          <input id="tlManualTitleInput" type="text" value="${escapeHtml(tl.manualTitle)}" placeholder="Video title…" class="w-full px-3.5 py-2.5 rounded-xl border border-warmborder text-xs focus:outline-none focus:border-ink" />
          <textarea id="tlTopicBriefIn" rows="2" placeholder="Video brief (optional)…" class="w-full px-3.5 py-2 rounded-xl border border-warmborder text-[11px] bg-[#F7F6F2] focus:outline-none focus:border-ink">${escapeHtml(tl.docText || '')}</textarea>
        </div>
      ` : `
        <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <label class="md:col-span-5 cursor-pointer border-2 border-dashed border-warmborder hover:border-ink rounded-xl p-3.5 text-center bg-[#F7F6F2] transition">
            <div class="text-xs font-bold text-ink">📄 Drop or Select PDF / .docx / .txt</div>
            <div class="text-[10px] text-muted mt-0.5">${tl.docName ? `Loaded: ${escapeHtml(tl.docName)} (${tl.docText.length} chars)` : '100% Free Browser Parsing'}</div>
            <input id="tlDocUploadInput" type="file" accept=".pdf,.pptx,.ppsx,.docx,.txt,.md" class="hidden" />
          </label>
          <textarea id="tlDocTextPreview" rows="3" placeholder="Document summary or script…" class="md:col-span-7 w-full p-2.5 rounded-xl border border-warmborder text-xs focus:outline-none focus:border-ink">${escapeHtml(tl.docText.slice(0, 1200))}</textarea>
        </div>
      `}
    </div>

    <!-- TOPIC BRIEF (filled by Create) -->
    ${(tl.aiSummary || tl.linkSource || tl.deepBrief?.mostEngaging || tl.titleCheck?.score) ? `<div id="thumbAutoSetupCard" class="bento-card p-3.5 space-y-2">`: '<div id="thumbAutoSetupCard" class="hidden">'}
      ${tl.aiSummary ? `<div class="text-[11px] text-ink bg-[#F7F6F2] border border-warmborder rounded-xl p-2.5 leading-relaxed">📝 ${escapeHtml(tl.aiSummary)}</div>` : ''}
      ${tl.linkSource ? `<div class="text-[10px] text-muted">Link read: ${escapeHtml(tl.linkSource.title || '')} · ${tl.linkSource.hasTranscript ? 'transcript' : 'details only'}</div>` : ''}
      ${tl.deepBrief?.mostEngaging ? `<div class="text-[11px] text-ink bg-white border border-warmborder rounded-xl p-2.5 leading-relaxed space-y-0.5">
        <div class="text-[10px] font-semibold text-muted">Topic brief</div>
        ${tl.deepBrief.subject ? `<div>${escapeHtml(tl.deepBrief.subject)}</div>` : ''}
        <div>🎯 ${escapeHtml(tl.deepBrief.mostEngaging)}</div>
        ${tl.deepBrief.viewerQuestion ? `<div class="text-muted">❓ ${escapeHtml(tl.deepBrief.viewerQuestion)}</div>` : ''}
      </div>` : ''}
      ${tl.titleCheck?.score ? `<div class="text-[11px] text-ink bg-white border ${tl.titleCheck.score < 7 ? 'border-amber-300' : 'border-warmborder'} rounded-xl p-2.5 space-y-1">
        <div class="text-[10px] font-semibold text-muted">Title score ${tl.titleCheck.score}/10${tl.titleCheck.score < 7 ? ' · prompt asks for better titles' : ''}</div>
        ${tl.titleCheck.problem ? `<div class="text-muted">${escapeHtml(tl.titleCheck.problem)}</div>` : ''}
        ${(tl.titleCheck.betterTitles || []).map((t, i) => `<div class="flex items-center gap-2"><span class="flex-1">${escapeHtml(t)}</span><button type="button" class="tl-copy-title px-2 py-0.5 rounded-lg border border-warmborder text-[10px]" data-tl-title-idx="${i}">Copy</button></div>`).join('')}
      </div>` : ''}
    </div>

    <!-- STEP 2: FORMAT, SUB-STYLE & INTENT (ALWAYS OPEN BELOW TOPIC) -->
    <div id="thumbFormatSection" class="bento-card p-4 sm:p-5 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          ${thumbStepBadge(2, Boolean(tl.formatId))}
          <h2 class="text-sm font-bold text-ink">Format &amp; Style</h2>
        </div>
        <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-red-50 text-crimson border border-red-200/70">${escapeHtml(effectiveIntent.label)}</span>
      </div>
      <div class="flex flex-wrap gap-1.5">
        ${Object.values(YT_THUMB_FORMATS_DB).map(f => {
          const act = f.id === fmtObj.id;
          return `<button type="button" data-thumb-fmt="${f.id}" class="thumb-fmt-pill flex-auto px-3 py-2 rounded-xl text-[11px] font-bold border transition text-center ${act ? 'bg-crimson text-white border-crimson shadow-xs' : 'bg-white text-ink border-warmborder hover:border-crimson/60'}">${f.icon} ${escapeHtml(f.name.split('/')[0].trim())}</button>`;
        }).join('')}
      </div>
      <select id="thumbSubStyleSel" class="w-full text-xs font-semibold bg-[#F7F6F2] border border-warmborder rounded-xl px-2.5 py-2">
        ${fmtObj.subStyles.map(s => `<option value="${s.id}" ${s.id === activeSub?.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
      </select>
      <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div class="flex flex-wrap items-center gap-1">
          <span class="text-[10px] font-bold text-muted mr-1">Intent:</span>
          ${[['auto', '🤖 Auto'], ['exposing', '🔍 Exposing'], ['shock', '😱 Shock'], ['tribute', '🙏 Tribute'], ['debate', '⚔️ Debate'], ['documentary', '📚 Doc']].map(([k, lbl]) => `
            <button type="button" data-tl-intent="${k}" class="tl-intent-btn px-2 py-1 rounded-lg text-[10px] font-bold transition ${(tl.intent || 'auto') === k ? 'bg-ink text-white' : 'bg-[#F7F6F2] text-muted hover:text-ink border border-warmborder'}">${lbl}</button>
          `).join('')}
        </div>
        <details class="text-[11px]">
          <summary class="cursor-pointer font-bold text-crimson select-none">⚙️ Mood · ${escapeHtml(tl.mood || 'auto')}</summary>
          <div class="mt-2 p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder flex flex-wrap gap-3">
            <div class="flex flex-wrap items-center gap-1">
              <span class="text-[10px] font-bold text-muted">Mood:</span>
              ${[['auto', 'Auto'], ['curiosity', 'Curiosity'], ['shock', 'Shock'], ['debate', 'Debate'], ['authority', 'Authority']].map(([m, l]) => `
                <button type="button" data-tl-mood="${m}" class="tl-mood-btn px-2 py-0.5 rounded text-[10px] font-bold ${(tl.mood || 'auto') === m ? 'bg-crimson text-white' : 'bg-white border border-warmborder text-ink'}">${l}</button>
              `).join('')}
            </div>
            <div class="flex flex-wrap items-center gap-1">
              <span class="text-[10px] font-bold text-muted">Pattern:</span>
              ${[['auto', 'Auto'], ['heritage', 'Heritage 3-Layer'], ['yellow_split', 'Yellow Split'], ['faceoff', '24mm Faceoff']].map(([p, l]) => `
                <button type="button" data-tl-pattern="${p}" class="tl-pattern-btn px-2 py-0.5 rounded text-[10px] font-bold ${(tl.patternOverride || 'auto') === p ? 'bg-ink text-white' : 'bg-white border border-warmborder text-ink'}">${l}</button>
              `).join('')}
            </div>
          </div>
        </details>
      </div>
    </div>

    <!-- STEP 2: DESIGN REFERENCE -->
    ${renderRefLibraryCard(activeTitle, tl.docText || v.transcript || '')}

    <!-- STEP 3: BRAND FONT -->
    <div id="thumbBrandSection">${renderBrandKitCard()}</div>

    <!-- STEP 4A: MY FACE STACK (SEPARATE SECTION FOR YOUR PHOTOS & EXPRESSIONS) -->
    <details id="thumbMyFaceSection" data-acc-key="myFaceAccOpen" class="bento-card thumb-acc overflow-hidden" ${tl.myFaceAccOpen ? 'open' : ''}>
      <summary class="px-4 py-3 flex items-center justify-between gap-2 hover:bg-stone-50/60 transition">
        <span class="flex items-center gap-2 min-w-0">
          <span class="thumb-step-icon-box"><i data-lucide="scan-face" class="w-3.5 h-3.5"></i></span>
          ${thumbStepBadge(4, Boolean(getThumbHostPick(tl).photo))}
          <span class="min-w-0 truncate">
            <span class="text-xs sm:text-sm font-bold text-ink">My Face Stack</span>
            <span class="text-[11px] text-muted ml-2 hidden sm:inline">Upload your face expressions &amp; 2nd person</span>
          </span>
        </span>
        <span class="flex items-center gap-2 shrink-0">
          <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full ${getThumbHostPick(tl).photo ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-white border border-warmborder text-ink'}">${(tl.hostBank || []).length || (tl.hostPhoto ? 1 : 0)} Saved</span>
          <i data-lucide="chevron-down" class="thumb-acc-chev w-4 h-4"></i>
        </span>
      </summary>
      <div class="p-4 pt-2 border-t border-warmborder space-y-3">
        <div class="flex flex-wrap items-center gap-2">
          ${(tl.hostBank || []).length ? '' : `<label class="cursor-pointer px-3.5 py-2 rounded-full text-xs font-bold bg-white border border-warmborder hover:border-crimson text-ink shrink-0">
            ${tl.hostPhoto ? '✓ Change Face Photo' : '+ Upload My Face'}
            <input id="tlHostPhotoInput" type="file" accept="image/*" class="hidden" />
          </label>`}
          <label class="cursor-pointer px-3.5 py-2 rounded-full text-xs font-bold bg-crimson text-white hover:bg-red-600 shrink-0" title="Add multiple expressions — best match picked per topic">
            📸 Add Face Stack (${(tl.hostBank || []).length})
            <input id="tlHostBankInput" type="file" accept="image/*" multiple class="hidden" />
          </label>
          <button type="button" id="dlFontSpecBtn" class="text-[11px] font-bold text-ink bg-[#F7F6F2] hover:bg-stone-200 border border-warmborder px-3 py-1.5 rounded-full">⬇ Font Blueprint</button>
        </div>

        ${(tl.hostBank || []).filter(b => b.tag !== 'chart').length ? (() => { const hp = getThumbHostPick(tl); return `
          <div class="flex flex-wrap items-center gap-2 p-2 rounded-xl bg-[#F7F6F2] border border-warmborder">
            <span class="text-[11px] font-bold ${hp.pinned ? 'text-crimson' : 'text-emerald-700'}">${hp.pinned ? '📌 You picked this photo' : '✨ AI auto-picked: ' + (THUMB_BANK_TAGS[hp.tag] || 'photo')}</span>
            <span class="flex-1"></span>
            ${hp.total > 1 ? '<button type="button" id="faceRepickBtn" class="px-3 py-1 rounded-full text-[11px] font-bold bg-ink text-white">🔄 Re-pick pose</button>' : ''}
            ${(hp.pinned || tl.repick) ? '<button type="button" id="faceAutoBtn" class="px-3 py-1 rounded-full text-[11px] font-bold bg-white border border-warmborder">✨ Back to Auto</button>' : ''}
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[10px] font-bold uppercase text-muted mr-1">Expression</span>
            ${[['auto', '✨ Auto']].concat(Object.entries(THUMB_BANK_TAGS).filter(([k]) => !['chart', 'auto'].includes(k))).map(([k, lbl]) => `<button type="button" data-expr="${k}" class="expr-pill px-2.5 py-1 rounded-full text-[10px] font-bold border ${(tl.expressionOverride || 'auto') === k ? 'bg-crimson text-white border-crimson' : 'bg-white text-ink border-warmborder'}">${lbl}</button>`).join('')}
          </div>
          <div class="text-[10px] text-muted">Tap any photo below to use it, or pick an expression and the best matching photo is used.</div>`; })() : ''}
        ${(tl.hostBank || []).length ? `
          <div class="grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-56 overflow-y-auto scrollbar-thin p-2 rounded-xl bg-amber-50/50 border border-amber-200">
            ${(tl.hostBank || []).map((b, i) => `
              <div class="min-w-0 space-y-1">
                <div data-bank-pin="${i}" class="bank-pin relative aspect-square w-full rounded-lg overflow-hidden border cursor-pointer ${getThumbHostPick(tl).photo === b.dataUrl ? 'border-emeraldpro border-2' : 'border-warmborder'} bg-white">
                  <img src="${escapeHtml(sanitizeImageUrl(b.dataUrl) || '')}" class="w-full h-full object-cover" />
                  ${getThumbHostPick(tl).photo === b.dataUrl ? '<span class="absolute bottom-0 left-0 right-0 text-center text-[8px] font-bold bg-emerald-600 text-white">IN USE</span>' : ''}
                  <button type="button" data-bank-del="${i}" class="bank-del-btn absolute top-0.5 right-0.5 w-4 h-4 rounded bg-black/65 text-white text-[9px] font-bold flex items-center justify-center">✕</button>
                </div>
                <select data-bank-tag="${i}" class="bank-tag-sel w-full px-1 py-0.5 rounded border border-warmborder bg-white text-[9px] truncate">
                  ${Object.entries(THUMB_BANK_TAGS).map(([k, lbl]) => `<option value="${k}" ${b.tag === k ? 'selected' : ''}>${lbl}</option>`).join('')}
                </select>
              </div>`).join('')}
          </div>` : (getThumbHostPick(tl).photo ? `
          <div class="flex items-center gap-2.5">
            <div class="relative w-16 h-16 rounded-xl overflow-hidden border-2 border-emeraldpro bg-black shrink-0">
              <img src="${escapeHtml(sanitizeImageUrl(getThumbHostPick(tl).photo) || '')}" class="w-full h-full object-cover" />
              <button type="button" id="tlClearHostPhotoBtn" title="Remove Face" class="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/80 text-white text-[9px] font-bold flex items-center justify-center">×</button>
            </div>
            <span class="text-[11px] font-semibold text-emerald-700">✓ Active Face Photo attached</span>
          </div>` : '')}

        ${(fmtObj.id === 'debate' || effectiveIntent.id === 'debate' || effectiveIntent.id === 'exposing') ? `
          <div class="pt-2.5 border-t border-warmborder flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-[11px] font-bold text-crimson">2-Person Split:</span>
              <button data-debate-mode="both" class="debate-mode-btn px-2.5 py-1 rounded-full text-[10px] font-bold ${tl.debatePhotoMode === 'both' ? 'bg-crimson text-white' : 'bg-white border border-warmborder text-ink'}">Both Photos</button>
              <button data-debate-mode="my_plus_ai" class="debate-mode-btn px-2.5 py-1 rounded-full text-[10px] font-bold ${tl.debatePhotoMode === 'my_plus_ai' ? 'bg-crimson text-white' : 'bg-white border border-warmborder text-ink'}">My Photo + AI</button>
              <button data-debate-mode="symbolic" class="debate-mode-btn px-2.5 py-1 rounded-full text-[10px] font-bold ${tl.debatePhotoMode === 'symbolic' ? 'bg-crimson text-white' : 'bg-white border border-warmborder text-ink'}">Symbolic VS</button>
            </div>
            ${tl.debatePhotoMode === 'both' ? `
              <label class="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F7F6F2] border border-warmborder text-[11px] font-semibold">
                ${tl.opponentPhoto ? '✓ 2nd Person Attached' : '+ Upload 2nd Person'}
                <input id="tlOpponentPhotoInput" type="file" accept="image/*" class="hidden" />
              </label>
            ` : tl.debatePhotoMode === 'my_plus_ai' ? `
              <input id="tlOpponentAiPromptInput" type="text" value="${escapeHtml(tl.opponentAiPrompt)}" placeholder="AI 2nd person description..." class="flex-1 min-w-[180px] px-2.5 py-1 rounded-lg border border-warmborder text-[11px]" />
            ` : ''}
          </div>
        ` : ''}
      </div>
    </details>

    <!-- STEP 4B: SEARCH INTERNET PHOTOS (SEPARATE SECTION FOR FREE TOPIC PHOTOS) -->
    <details id="thumbPhotosSection" data-acc-key="photosAccOpen" class="bento-card thumb-acc overflow-hidden" ${tl.photosAccOpen ? 'open' : ''}>
      <summary class="px-4 py-3 flex items-center justify-between gap-2 hover:bg-stone-50/60 transition">
        <span class="flex items-center gap-2 min-w-0">
          <span class="thumb-step-icon-box"><i data-lucide="search" class="w-3.5 h-3.5"></i></span>
          ${thumbStepBadge(5, Boolean(tl.selectedWikiUrls?.length))}
          <span class="min-w-0">
            <span class="text-xs sm:text-sm font-bold text-ink">Internet Photos</span>
            <span class="text-[11px] text-muted ml-2 hidden sm:inline">Find free evidence &amp; background photos</span>
          </span>
        </span>
        <span class="flex items-center gap-2 shrink-0">
          <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full ${tl.selectedWikiUrls?.length ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-white border border-warmborder text-ink'}">${tl.selectedWikiUrls?.length || 0} Selected</span>
          <i data-lucide="chevron-down" class="thumb-acc-chev w-4 h-4"></i>
        </span>
      </summary>
      <div class="p-4 pt-2 border-t border-warmborder space-y-3">
      <div class="flex flex-col sm:flex-row gap-2">
        <input id="wikiSearchInput" type="text" value="${escapeHtml(tl.wikiQuery)}" placeholder="Search free internet photos (e.g. Gautam Buddha sculpture, Ashoka Pillar, Nalanda)..." class="flex-1 px-3 py-2 rounded-xl border border-warmborder text-xs focus:outline-none focus:border-ink" />
        <button id="wikiSearchBtn" class="px-4 py-2 rounded-full text-xs font-bold bg-crimson text-white hover:bg-red-600 shrink-0">Find Free Photos</button>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <label class="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-white border-2 border-dashed border-crimson text-crimson hover:bg-red-50">
          ＋ Add Photo
          <input id="tlOwnPhotoInput" type="file" accept="image/*" multiple class="hidden" />
        </label>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1">
          ${[['all', '🌐 All'], ['sculpture', '🗿 Sculpture'], ['portrait', '👤 Historical Person'], ['monument', '🏛️ Monument'], ['manuscript', '📜 Proof / Text'], ['scene', '🌄 Scene']].map(([ck, clbl]) => `
            <button type="button" data-photo-cat="${ck}" class="photo-cat-pill px-2.5 py-1 rounded-full text-[10px] font-bold transition ${(tl.photoCategory || 'all') === ck ? 'bg-crimson text-white' : 'bg-white text-ink border border-warmborder hover:border-crimson/60'}">${clbl}</button>
          `).join('')}
        </div>
        <details class="text-[10px]">
          <summary class="cursor-pointer font-bold text-muted hover:text-ink select-none">+ Photo API keys</summary>
          <div class="mt-1.5 p-2 rounded-xl bg-[#F7F6F2] border border-warmborder flex flex-wrap gap-1.5">
            <input id="tlPixabayKeyIn" type="password" value="${escapeHtml(tl.pixabayKey || '')}" placeholder="Free Pixabay API Key" class="px-2 py-1 rounded-lg border border-warmborder text-[11px] bg-white w-40" />
            <input id="tlPexelsKeyIn" type="password" value="${escapeHtml(tl.pexelsKey || '')}" placeholder="Free Pexels API Key" class="px-2 py-1 rounded-lg border border-warmborder text-[11px] bg-white w-40" />
            <button type="button" id="savePhotoKeysBtn" class="px-2.5 py-1 rounded-full bg-crimson text-white font-bold text-[10px]">Save</button>
          </div>
        </details>
      </div>

      ${tl.photoSearchStatus ? `<div class="text-[10px] text-emerald-700 font-semibold">🔎 Query: ${escapeHtml(tl.photoSearchStatus)}</div>` : ''}
      ${tl.personSceneContext?.secondPersonName ? `<div class="text-[10px] font-bold text-ink bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg inline-block">🎯 Scene: ${escapeHtml(tl.personSceneContext.mode.replace(/_/g, ' '))} — ${escapeHtml(tl.personSceneContext.secondPersonName)}</div>` : ''}

      ${tl.selectedWikiUrls.length ? `
        <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-1.5">
          <div class="flex items-center justify-between text-[10px] font-bold text-ink">
            <span>✅ Attached Internet Photos (${tl.selectedWikiUrls.length})</span>
            <button type="button" id="tlClearWikiBtn" class="text-crimson hover:underline">Clear Internet Photos</button>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            ${tl.selectedWikiUrls.map((u, idx) => `
              <div class="relative w-16 h-16 rounded-xl overflow-hidden border-2 border-ink bg-black shrink-0">
                <img src="${escapeHtml(u)}" class="w-full h-full object-cover" />
                <span class="absolute bottom-0 inset-x-0 bg-black/80 text-white text-[8px] font-bold text-center py-0.5">Ref #${idx + 1}</span>
                <button type="button" data-wiki-remove-url="${idx}" class="wiki-remove-url-btn absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-crimson text-white text-[9px] font-bold flex items-center justify-center">×</button>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      ${tl.wikiImages.length ? `
        <div class="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
          ${tl.wikiImages.map((img, i) => {
            const isSel = tl.selectedWikiUrls.includes(img.url);
            return `
              <button type="button" data-wiki-toggle="${i}" class="wiki-pick-btn relative rounded-xl overflow-hidden border-2 ${isSel ? 'border-emeraldpro ring-2 ring-emerald-200' : 'border-warmborder'} h-20 bg-stone-100 group" title="${escapeHtml(img.title)} (${escapeHtml(img.source || 'Free')})">
                <img src="${escapeHtml(img.thumb)}" alt="${escapeHtml(img.title)}" loading="lazy" class="w-full h-full object-cover pointer-events-none" />
                <span class="absolute bottom-0 inset-x-0 px-1 py-0.5 bg-black/65 pointer-events-none text-[8px] font-bold text-white truncate text-left">${escapeHtml(img.source || 'Free')} • ${escapeHtml(img.title.slice(0, 18))}</span>
                ${isSel ? '<span class="absolute inset-0 bg-emerald-600/35 pointer-events-none"></span>' : ''}<span class="absolute top-1 right-1 px-1.5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center pointer-events-none ${isSel ? 'bg-emeraldpro text-white' : 'bg-black/60 text-white'}">${isSel ? '✓ Selected' : '+ Select'}</span>
              </button>
            `;
          }).join('')}
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
          <span>${tl.selectedWikiUrls.length} internet photo(s) attached as Evidence</span>
          <button id="dlRefSheetBtn" class="font-bold text-crimson hover:underline">Download Combined Reference Sheet PNG</button>
        </div>
      ` : ''}
      </div>
    </details>

    ${tl.concepts?.length ? `
    <div id="thumbConceptStrip" class="bento-card p-3.5 space-y-2">
      <div class="text-[11px] font-extrabold text-ink uppercase tracking-wider">Hook &amp; Concept</div>
      ${tl.hookWarn ? `<div class="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">⚠️ ${escapeHtml(tl.hookWarn)}</div>` : ''}
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
        ${tl.concepts.slice(0, 6).map((c, i) => `<button type="button" data-pick-concept="${i}" class="pick-concept-pill text-left px-2.5 py-2 rounded-xl border transition ${i === (tl.selectedConceptIdx || 0) ? 'bg-crimson text-white border-crimson' : 'bg-white border-warmborder text-ink hover:border-crimson'}"><div class="text-[10px] font-bold opacity-80">Concept ${i + 1}</div><div class="text-[11px] font-bold">${escapeHtml(c.hookHindi || '')}</div><div class="text-[10px] opacity-80 line-clamp-2">${escapeHtml(c.title || '')}</div></button>`).join('')}
      </div>
    </div>` : ''}

    <!-- STEP 6: RUN AI (FINAL STEP AFTER ALL SELECTIONS ARE LOCKED) -->
    <div id="thumbRunAiSection" class="bento-card p-4 sm:p-5 border-2 border-crimson/30 bg-gradient-to-br from-white to-red-50/30 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          ${thumbStepBadge(6, Boolean(tl.concepts?.length))}
          <div>
            <h2 class="text-sm font-bold text-ink">${tl.autoSetupDone && tl.concepts?.length ? 'Update Prompt' : 'Create Thumbnail'}</h2>
          </div>
        </div>
        <div class="flex flex-wrap gap-2 w-full sm:w-auto">
          <button id="runAgentThumbPipelineBtn" class="flex-auto sm:flex-initial justify-center px-5 py-2.5 rounded-full text-xs font-bold bg-crimson hover:bg-red-600 text-white transition flex items-center gap-1.5 shrink-0 whitespace-nowrap shadow-sm">
            <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> ${tl.autoSetupDone && tl.concepts?.length ? 'Update Prompt' : 'Create'}
          </button>
          ${tl.autoSetupDone && tl.concepts?.length ? `<button type="button" id="thumbFreshIdeasBtn" class="px-3 py-2.5 rounded-full text-xs font-bold bg-white border border-warmborder text-ink hover:bg-stone-50 shrink-0 whitespace-nowrap">↻ Fresh ideas</button>` : ''}
        </div>
      </div>
      <div class="flex flex-wrap gap-1.5 text-[10px]">
        <span class="px-2 py-0.5 rounded-lg bg-white border border-warmborder font-semibold text-ink">📝 ${escapeHtml(activeTitle.slice(0, 32))}</span>
        <span class="px-2 py-0.5 rounded-lg bg-white border border-warmborder font-semibold text-ink">🎨 ${escapeHtml(fmtObj.name.split('/')[0].trim())} • ${escapeHtml(activeSub?.name || '')}</span>
        <span class="px-2 py-0.5 rounded-lg bg-white border border-warmborder font-semibold text-ink">🔤 ${escapeHtml(getThumbFontName(tl).split('/')[0].trim())} • ${escapeHtml(tl.sizeRatio)}</span>
        <span class="px-2 py-0.5 rounded-lg bg-white border border-warmborder font-semibold text-ink">👤 Face: ${getThumbHostPick(tl).photo ? 'Ready' : 'None'}</span>
        <span class="px-2 py-0.5 rounded-lg bg-white border border-warmborder font-semibold text-ink">🖼️ Web Photos: ${tl.selectedWikiUrls?.length || 0}</span>
      </div>
    </div>

    <!-- STEP 7: 2-4 WORD PUNCHLINE HOOKS + 6 CONCEPTS SWITCHER (COLLAPSIBLE ACCORDION) -->
    ${(tl.concepts && tl.concepts.length) ? `
      <details id="thumbHooksSection" data-acc-key="hooksAccOpen" class="bento-card thumb-acc overflow-hidden" ${tl.hooksAccOpen ? 'open' : ''}>
        <summary class="px-4 py-3 flex items-center justify-between gap-2 hover:bg-stone-50/60 transition">
          <span class="flex items-center gap-2 min-w-0">
            <span class="thumb-step-icon-box"><i data-lucide="sparkles" class="w-3.5 h-3.5"></i></span>
            ${thumbStepBadge(8, Boolean(tl.variants?.length))}
            <span class="min-w-0 truncate">
              <span class="text-xs sm:text-sm font-bold text-ink">Hook &amp; Concept</span>
              <span class="text-[11px] text-muted ml-2 hidden sm:inline">Set hook, angle and concept</span>
            </span>
          </span>
          <span class="flex items-center gap-2 shrink-0">
            <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-warmborder text-ink">${tl.concepts.length} Concepts</span>
            <i data-lucide="chevron-down" class="thumb-acc-chev w-4 h-4"></i>
          </span>
        </summary>
        <div class="p-4 sm:p-5 pt-2 border-t border-warmborder space-y-3">
        <!-- 3 AI Topic-Unique Hooks -->
        ${(tl.hooksPreview && tl.hooksPreview.length) ? `
          <div class="space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-[11px] font-extrabold text-ink uppercase tracking-wider">⚡ Lock 2–4 Word Viral Hook (Cliché-Free)</span>
              <button type="button" id="useAll3HooksBtn" class="px-2.5 py-1 rounded-lg text-[10px] font-bold border transition ${tl.lockedHookIdx === 'all' ? 'bg-crimson text-white border-crimson' : 'bg-[#F7F6F2] border-warmborder text-ink'}">Use All 3 Across A/B/C</button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              ${tl.hooksPreview.slice(0, 3).map((hk, hIdx) => {
                const isAct = tl.lockedHookIdx === hIdx && !tl.customLockedHook;
                const { line1, line2 } = splitHookIntoTwoLines(hk.hindi);
                return `
                  <button type="button" data-pick-hook="${hIdx}" class="pick-hook-pill text-left p-2.5 rounded-xl border transition ${isAct ? 'border-crimson bg-red-50/50 ring-1 ring-red-200' : 'border-warmborder bg-[#F7F6F2] hover:border-ink'}">
                    <div class="flex items-center justify-between text-[9px] font-bold text-muted mb-0.5">
                      <span>HOOK ${hIdx + 1}</span>
                      <span class="text-emerald-700">${hk.score ? `CTR ${hk.score}/10` : '2–4w'}</span>
                    </div>
                    <div class="text-xs font-extrabold text-ink truncate">${escapeHtml(line1)}${line2 ? ` <span class="text-crimson">|</span> ${escapeHtml(line2)}` : ''}</div>
                  </button>
                `;
              }).join('')}
            </div>
            <div class="flex gap-2">
              <input id="customLockedHookIn" type="text" value="${escapeHtml(tl.customLockedHook || '')}" placeholder="Custom headline (Line 1 | Line 2)…" class="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-warmborder text-xs focus:outline-none focus:border-ink" />
              <button type="button" id="lockCustomHookBtn" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-ink text-white shrink-0">Lock Custom</button>
            </div>
          </div>
        ` : ''}

        <!-- 6 Concepts Compact Switcher Pills -->
        <div class="pt-2 border-t border-warmborder space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-[11px] font-extrabold text-ink uppercase tracking-wider">6 Thumbnail Concepts (Select 1 to View Variants A, B, C)</span>
            <button type="button" id="regenConceptsVariantsBtn" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-stone-100 hover:bg-stone-200 text-ink">↻ New Angles</button>
          </div>
          <div class="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            ${tl.concepts.slice(0, 6).map((c, cIdx) => {
              const isAct = cIdx === (tl.selectedConceptIdx || 0);
              return `<button type="button" data-pick-concept="${cIdx}" class="pick-concept-pill px-2 py-1.5 rounded-xl text-[11px] font-bold border transition truncate ${isAct ? 'bg-crimson text-white border-crimson' : 'bg-[#F7F6F2] text-ink border-warmborder hover:border-ink'}">Concept ${cIdx + 1}</button>`;
            }).join('')}
          </div>
          ${activeConcept ? `
            <div class="p-3 rounded-xl bg-[#F7F6F2] border border-warmborder flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div class="space-y-1 min-w-0">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-[10px] font-extrabold px-2 py-0.5 rounded bg-ink text-white">CONCEPT ${(tl.selectedConceptIdx || 0) + 1}</span>
                  <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-warmborder text-crimson">${escapeHtml(activeConcept.subStyleName || fmtObj.name)}</span>
                </div>
                <div class="text-xs font-bold text-ink">${escapeHtml(activeConcept.title)}</div>
                <div class="text-[11px] text-ink/90 leading-snug">🇮🇳 ${escapeHtml(activeConcept.whatIsShownHindi || activeConcept.whatIsShown)}</div>
                <div class="text-[10px] text-emerald-700 font-semibold">Why: ${escapeHtml(activeConcept.whyItWorksHindi || activeConcept.whyItWorks)}</div>
              </div>
              ${tl.researchInsights ? `
                <details class="text-[10px] shrink-0 sm:max-w-xs bg-white p-2 rounded-xl border border-warmborder">
                  <summary class="cursor-pointer font-bold text-ink select-none">📊 3-Layer AI Insights</summary>
                  <div class="mt-1.5 space-y-1 text-muted">
                    <div><strong class="text-ink">Curiosity:</strong> ${escapeHtml(tl.researchInsights.curiosityQuestion || '')}</div>
                    <div><strong class="text-ink">Visual Anchor:</strong> ${escapeHtml(tl.researchInsights.bestVisualAnchor || '')}</div>
                  </div>
                </details>
              ` : ''}
            </div>
          ` : ''}
        </div>
        </div>
      </details>
    ` : ''}

    <!-- STEP 6: PROMPT & SEND (COLLAPSIBLE ACCORDION) -->
    ${tl.variants.length ? (() => {
      const vr = tl.variants[0];
      const genImg = sanitizeImageUrl(tl.generatedImages?.[vr.id] || '');
      const fontFam = getThumbFontName(state.thumbLab).replace(' Bold', '').split('/')[0].trim();
      const fontPng = renderFontBlueprintDataUrl(`${vr.hook1} | ${vr.hook2}`, fontFam, tl.lineMode || '2line');
      const szRule = YT_THUMB_SIZES_DB[tl.sizeRatio]?.safeZone || 'Keep bottom-right corner clear for duration timestamp.';
      const extActive = typeof document !== 'undefined' && document.documentElement?.dataset?.ssiroBridge === '1';
      return `
      <details id="thumbStudioSection" data-acc-key="studioAccOpen" class="bento-card thumb-acc overflow-hidden" ${tl.studioAccOpen ? 'open' : ''}>
        <summary class="px-4 py-3 flex items-center justify-between gap-2 hover:bg-stone-50/60 transition">
          <span class="flex items-center gap-2 min-w-0">
            <span class="thumb-step-icon-box"><i data-lucide="more-horizontal" class="w-3.5 h-3.5"></i></span>
            ${thumbStepBadge(6, Boolean(genImg))}
            <span class="min-w-0 truncate">
              <span class="text-xs sm:text-sm font-bold text-ink">Prompt &amp; Send</span>
            </span>
          </span>
          <span class="flex items-center gap-2 shrink-0">
            <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-warmborder text-ink">${genImg ? 'Generated' : 'Expanded Tools'}</span>
            <i data-lucide="chevron-down" class="thumb-acc-chev w-4 h-4"></i>
          </span>
        </summary>
        <div class="p-4 sm:p-5 pt-2 border-t border-warmborder space-y-3.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">${escapeHtml(fontFam)} • ${escapeHtml(tl.sizeRatio)}</span>
          <span class="text-[10px] font-semibold ${extActive ? 'text-emerald-700' : 'text-amber-700'}">${extActive ? '🟢 Bridge On' : '🟡 Bridge Off'}</span>
        </div>

        ${genImg ? `
          <div class="rounded-xl overflow-hidden border-2 border-emeraldpro bg-zinc-950 space-y-1.5 p-2">
            <img src="${escapeHtml(genImg)}" alt="AI Generated Thumbnail" class="w-full max-h-[360px] object-contain rounded-lg mx-auto" />
            <div class="flex items-center justify-between gap-1 px-1">
              <span class="text-[10px] font-bold text-emerald-400">✓ Generated</span>
              <div class="flex gap-1.5">
                <button type="button" data-use-gen="${vr.id}" class="use-gen-slot-btn px-2.5 py-1 rounded-lg bg-emeraldpro text-white text-[10px] font-bold">→ Arena Slot A</button>
                <a href="${escapeHtml(genImg)}" download="ssiro_thumb.png" class="px-2.5 py-1 rounded-lg bg-white text-ink text-[10px] font-bold">Save</a>
              </div>
            </div>
          </div>
        ` : `
          <div class="rounded-xl overflow-hidden border border-warmborder bg-[#071020] p-3 text-center space-y-2">
            <img id="tlFontPreviewImg" src="${escapeHtml(fontPng)}" alt="Font Blueprint" class="max-h-40 mx-auto rounded-lg object-contain" />
            <div class="text-[10px] text-amber-200/90 font-medium">📐 Safe Zone (${escapeHtml(tl.sizeRatio)}): ${escapeHtml(szRule)}</div>
          </div>
        `}

        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex gap-1">
            ${[['hindi', 'Hindi'], ['hinglish', 'Hinglish'], ['english', 'Eng']].map(([lk, ll]) => `
              <button type="button" data-var-lang="${vr.id}:${lk}" class="var-lang-btn px-2.5 py-1 rounded-lg text-[10px] font-bold ${(vr.activeLang || 'hindi') === lk ? 'bg-ink text-white' : 'bg-stone-100 text-muted hover:text-ink'}">${ll}</button>
            `).join('')}
          </div>
          <div class="grid grid-cols-4 gap-2 w-full sm:w-56">
            <button type="button" data-copy-var="${vr.id}" title="Copy Prompt" aria-label="Copy Prompt" class="copy-var-btn flex items-center justify-center h-9 rounded-xl bg-ink text-white hover:bg-zinc-800 transition">
              <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
            </button>
            <button type="button" data-gen-img="${vr.id}" title="Generate 8K Image" aria-label="Generate 8K Image" class="gen-img-var-btn flex items-center justify-center h-9 rounded-xl bg-crimson text-white hover:bg-red-600 transition">
              <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
            </button>
            <button type="button" data-bridge-var="gemini:${vr.id}" title="Send to Gemini" aria-label="Send to Gemini" class="bridge-var-btn flex items-center justify-center h-9 rounded-xl bg-blue-50 border border-blue-200 hover:bg-blue-100 transition">
              <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none"><path d="M12 2C12 7.52285 16.4772 12 22 12C16.4772 12 12 16.4772 12 22C12 16.4772 7.52285 12 2 12C7.52285 12 12 7.52285 12 2Z" fill="url(#gemGrad_${vr.id})"/><defs><linearGradient id="gemGrad_${vr.id}" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop stop-color="#4285F4"/><stop offset="0.5" stop-color="#9B72CB"/><stop offset="1" stop-color="#D96570"/></linearGradient></defs></svg>
            </button>
            <button type="button" data-bridge-var="chatgpt:${vr.id}" title="Send to ChatGPT" aria-label="Send to ChatGPT" class="bridge-var-btn flex items-center justify-center h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-[#10A37F] hover:bg-emerald-100 transition">
              <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"/></svg>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label class="text-[10px] font-bold text-muted block mb-0.5">Line 1</label>
            <input data-edit-hook="${vr.id}:hook1" type="text" value="${escapeHtml(vr.hook1)}" class="edit-hook-in w-full px-2.5 py-1.5 rounded-lg bg-[#F7F6F2] border border-warmborder text-xs font-bold text-ink focus:outline-none focus:border-ink" />
          </div>
          <div>
            <label class="text-[10px] font-bold text-muted block mb-0.5">Line 2</label>
            <input data-edit-hook="${vr.id}:hook2" type="text" value="${escapeHtml(vr.hook2)}" class="edit-hook-in w-full px-2.5 py-1.5 rounded-lg bg-[#F7F6F2] border border-warmborder text-xs font-bold text-crimson focus:outline-none focus:border-ink" />
          </div>
        </div>

        <details class="rounded-xl bg-[#F7F6F2] border border-warmborder p-2.5 text-[11px]">
          <summary class="cursor-pointer font-bold text-ink select-none">Full Prompt (${escapeHtml(tl.sizeRatio)})</summary>
          <pre id="varPromptText_${vr.id}" class="mt-2 text-[10px] text-muted font-mono whitespace-pre-wrap leading-relaxed bg-white p-2 rounded-lg border border-warmborder max-h-40 overflow-y-auto scrollbar-thin">${escapeHtml(vr.prompt)}</pre>
        </details>
        </div>
      </details>
      `;
    })() : `
      <div ${tl.concepts?.length ? '' : 'id="thumbHooksSection"'} class="bento-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3">
        <span class="flex items-center gap-2 shrink-0">
          <span class="thumb-step-icon-box"><i data-lucide="sparkles" class="w-3.5 h-3.5"></i></span>
          ${thumbStepBadge(5, false)}
          <span class="text-xs sm:text-sm font-bold text-ink whitespace-nowrap">Hook &amp; Concept</span>
        </span>
        <span class="text-[11px] text-muted sm:text-right pl-9 sm:pl-0">Press <strong>Create</strong> below</span>
      </div>
    `}

    <!-- STEP 4: 3-SLOT YOUTUBE TEST ARENA -->
    <div id="thumbArenaSection" class="bento-card p-4 sm:p-5 space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-warmborder">
        <div class="flex items-center gap-2">${thumbStepBadge(7, Boolean((tl.slots || []).some(Boolean)))}<h2 class="text-sm font-bold text-ink">Test &amp; Upload <span class="font-normal text-muted text-xs">(A vs B vs C)</span></h2></div>
        <div class="grid grid-cols-3 sm:inline-flex gap-1 bg-stone-100 p-1 rounded-xl w-full sm:w-auto shrink-0">
          <button data-sim-view="mobile" class="sim-view-btn px-3 py-1.5 rounded-lg text-[11px] font-bold transition ${tl.simView === 'mobile' ? 'bg-crimson text-white shadow-xs' : 'text-muted hover:text-ink'}">📱 Mobile</button>
          <button data-sim-view="dark" class="sim-view-btn px-3 py-1.5 rounded-lg text-[11px] font-bold transition ${tl.simView === 'dark' ? 'bg-crimson text-white shadow-xs' : 'text-muted hover:text-ink'}">🌙 Dark</button>
          <button data-sim-view="sidebar" class="sim-view-btn px-3 py-1.5 rounded-lg text-[11px] font-bold transition ${tl.simView === 'sidebar' ? 'bg-crimson text-white shadow-xs' : 'text-muted hover:text-ink'}">▥ Sidebar</button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- LEFT 7 COLS: SPACIOUS A (OLD), B (NEW 1), C (NEW 2) + AI VISION COMPARE -->
        <div class="lg:col-span-7 space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            ${['A', 'B', 'C'].map((ltr, idx) => {
              const slotSrc = sanitizeImageUrl(tl.slots[idx]);
              const isWin = tl.winnerSlot === idx;
              const roleLbl = idx === 0 && (tl.handoffVideoId || slotSrc) ? `Slot ${ltr} • Old` : `Slot ${ltr} • New`;
              return `
                <div class="p-3 rounded-2xl border-2 transition ${isWin ? 'border-emeraldpro bg-emerald-50/40 shadow-xs' : 'border-warmborder bg-[#F7F6F2]'} flex flex-col gap-2">
                  <div class="flex items-center justify-between gap-1.5 min-w-0">
                    <span class="text-[11px] font-extrabold text-ink truncate">${roleLbl}</span>
                    <button data-pick-winner="${idx}" class="pick-winner-btn whitespace-nowrap shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-lg transition ${isWin ? 'bg-emeraldpro text-white shadow-xs' : 'bg-white text-ink border border-warmborder hover:border-ink'}">${isWin ? '✓ Winner' : 'Select'}</button>
                  </div>
                  <label class="cursor-pointer block group">
                    ${slotSrc
                      ? `<div class="w-full aspect-video rounded-xl overflow-hidden bg-zinc-950 border border-warmborder flex items-center justify-center relative"><img src="${escapeHtml(slotSrc)}" alt="Slot ${ltr}" class="w-full h-full object-contain" /><div class="arena-xray-overlay hidden">${renderXrayScanOverlayHtml(`🔬 X-RAY SLOT ${ltr}...`)}</div></div>`
                      : `<div class="w-full aspect-video rounded-xl border-2 border-dashed border-stone-300 group-hover:border-ink bg-white flex flex-col items-center justify-center gap-1 text-center p-2 transition">
                           <i data-lucide="image-plus" class="w-4 h-4 text-muted group-hover:text-ink"></i>
                           <span class="text-[11px] font-bold text-ink">+ Attach ${ltr}</span>
                           <span class="text-[9px] text-muted">PNG / JPG</span>
                         </div>`}
                    <input data-slot-upload="${idx}" type="file" accept="image/*" class="slot-upload-input hidden" />
                  </label>
                  <div class="flex items-center justify-between gap-1 text-[10px]">
                    <span class="${slotSrc ? 'text-emerald-700 font-semibold' : 'text-muted'} truncate">${slotSrc ? '● Loaded' : 'Empty'}</span>
                    ${slotSrc ? `<button type="button" data-realfont-slot="${idx}" class="realfont-slot-btn px-2 py-0.5 rounded bg-amber-100 border border-amber-300 hover:border-ink text-[10px] font-bold text-ink shrink-0" title="Apply headline in real font">🔤 Real Font</button>` : ''}
                    <button type="button" data-paste-slot="${idx}" class="paste-slot-btn px-2 py-0.5 rounded bg-white border border-warmborder hover:border-ink text-[10px] font-bold text-ink shrink-0">📋 Paste</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2">
            <label class="text-[11px] font-bold text-ink flex items-center gap-1.5">Headline:
              <select id="thumbTextModeSel" class="px-2 py-1 rounded-lg border border-warmborder bg-white text-[11px]">
                <option value="overlay" ${(tl.textMode || 'ai') === 'overlay' ? 'selected' : ''}>🔤 Real font (app)</option>
                <option value="ai" ${(tl.textMode || 'ai') === 'ai' ? 'selected' : ''}>✅ AI text + image</option>
              </select>
            </label>
            <button type="button" id="compareArenaVisionBtn" class="px-4 py-2 rounded-xl text-xs font-bold bg-ink hover:bg-zinc-800 text-white shadow-xs">
              ⚖️ AI Vision Compare All
            </button>
          </div>

          ${tl.arenaReview ? `
            <div id="thumbArenaReviewBox" class="p-3.5 rounded-2xl bg-white border border-warmborder space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-xs font-extrabold text-emerald-700">🏆 AI Vision Verdict (${escapeHtml(tl.arenaReview.providerUsed || 'Vision')})</span>
                <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">Recommended: Slot ${['A', 'B', 'C'][tl.arenaReview.winnerSlot || 0]}</span>
              </div>
              <p class="text-xs font-semibold text-ink leading-snug">${escapeHtml(tl.arenaReview.headlineHindi || '')}</p>
              ${(tl.arenaReview.slots && tl.arenaReview.slots.length) ? `
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  ${tl.arenaReview.slots.map(s => `
                    <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-1">
                      <div class="flex items-center justify-between text-[11px] font-extrabold text-ink">
                        <span>Slot ${escapeHtml(s.label)}</span>
                        <span class="${Number(s.score) >= 78 ? 'text-emerald-700' : 'text-crimson'}">${s.score}/100</span>
                      </div>
                      <div class="text-[10px] font-bold text-crimson">${escapeHtml(s.verdict || '')}</div>
                      <div class="text-[10px] text-ink/90 leading-snug">${escapeHtml(s.reviewHindi || '')}</div>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          ` : `<div id="thumbArenaReviewStatus" class="hidden text-xs font-semibold text-crimson px-1"></div>`}
        </div>

        <!-- RIGHT 5 COLS: LIVE YOUTUBE FEED MONITOR + PUSH CTA -->
        <div class="lg:col-span-5 space-y-3">
          <div class="rounded-2xl p-3.5 sm:p-4 border border-warmborder ${tl.simView === 'dark' ? 'bg-zinc-950 text-white' : 'bg-[#F7F6F2] text-ink'} space-y-3">
            <div class="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider ${tl.simView === 'dark' ? 'text-zinc-400' : 'text-muted'}">
              <span>Live YouTube ${tl.simView === 'mobile' ? 'Mobile Feed' : tl.simView === 'dark' ? 'Dark Mode' : 'Suggested Sidebar'}</span>
              <span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 font-bold">Slot ${['A','B','C'][tl.winnerSlot]}</span>
            </div>

            <div class="rounded-xl p-2.5 border ${tl.simView === 'dark' ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-warmborder'} ${tl.simView === 'sidebar' ? 'flex flex-col sm:flex-row gap-3 items-start' : 'space-y-2.5'}">
              <div class="${tl.simView === 'sidebar' ? 'w-full sm:w-44 shrink-0' : 'w-full'} relative aspect-video rounded-xl overflow-hidden bg-zinc-950">
                ${sanitizeImageUrl(tl.slots[tl.winnerSlot])
                  ? `<img src="${escapeHtml(sanitizeImageUrl(tl.slots[tl.winnerSlot]))}" class="w-full h-full object-contain" />`
                  : `<div class="w-full h-full flex flex-col items-center justify-center text-center px-3 text-xs ${tl.simView === 'dark' ? 'text-zinc-400 bg-zinc-900' : 'text-muted bg-stone-100'}">
                       <span>Upload Slot ${['A','B','C'][tl.winnerSlot]} image to preview</span>
                     </div>`}
                <span class="absolute bottom-1.5 right-1.5 bg-black/85 text-white text-[10px] font-bold px-1.5 py-0.5 rounded font-mono">${escapeHtml(v.duration || '12:40')}</span>
              </div>
              <div class="min-w-0 flex items-start gap-2.5 w-full">
                ${tl.simView !== 'sidebar' ? `<div class="w-8 h-8 rounded-full bg-crimson text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">${escapeHtml((state.oauth.channelTitle || 'S')[0] || 'S')}</div>` : ''}
                <div class="min-w-0 flex-1">
                  <div class="text-xs font-bold leading-snug line-clamp-2">${escapeHtml(activeTitle)}</div>
                  <div class="text-[10px] mt-1 ${tl.simView === 'dark' ? 'text-zinc-400' : 'text-muted'} truncate">${escapeHtml(state.oauth.channelTitle || 'SSIRO Creator')} • ${(v.views || 0).toLocaleString()} views</div>
                </div>
              </div>
            </div>
          </div>

          <button id="pushWinnerThumbBtn" class="w-full py-3 px-4 rounded-xl text-xs font-bold bg-crimson hover:bg-red-600 text-white shadow-sm transition flex items-center justify-center gap-2">
            <i data-lucide="upload-cloud" class="w-4 h-4"></i> ${(() => { const tv = typeof thumbPushTarget === 'function' ? thumbPushTarget() : null; return tv ? `Push ${['A','B','C'][tl.winnerSlot]} → ${escapeHtml(String(tv.title || '').slice(0, 30))}` : `Push ${['A','B','C'][tl.winnerSlot]} (पहले वीडियो चुनें)`; })()}
          </button>
        </div>
      </div>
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
const rdT = (hi, en) => (window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en') ? en : hi;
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
          <button type="button" data-comp-vid-modal="${escapeHtml(v.id)}" title="${escapeHtml(v.title)}" class="comp-vid-thumb-btn group relative aspect-video w-full rounded-2xl overflow-hidden bg-black border border-warmborder hover:border-crimson shadow-xs transition block p-0">
            ${v.thumb ? `<img src="${escapeHtml(v.thumb)}" alt="${escapeHtml(v.title)}" class="w-full h-full object-cover group-hover:scale-[1.03] transition duration-200" loading="lazy" />` : `<div class="w-full h-full flex items-center justify-center text-xs text-white/70 p-2">${escapeHtml(v.title)}</div>`}
            ${v.outlier >= 1.5 ? `<span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold ${v.outlier >= 2 ? 'bg-crimson' : 'bg-amber-500'} text-white">${v.outlier}×</span>` : ''}
            <span class="absolute inset-x-0 bottom-0 px-2 pt-4 pb-1.5 bg-gradient-to-t from-black/85 to-transparent text-left">
              <span class="block text-[10px] font-semibold text-white leading-tight truncate">${escapeHtml(v.title || '')}</span>
              <span class="block text-[10px] text-white/75">${fmtCount(v.views)} views${isFinite(v.ageDays) ? ' · ' + (v.ageDays < 1 ? 'today' : Math.round(v.ageDays) + 'd') : ''}${v.channel ? ' · ' + escapeHtml(String(v.channel).slice(0, 18)) : ''}</span>
            </span>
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
              ${it.ref ? `<a href="https://www.youtube.com/watch?v=${escapeHtml(it.ref.id)}" target="_blank" rel="noopener noreferrer" class="block text-[10px] text-muted hover:underline">↗ "${escapeHtml(String(it.ref.title || '').slice(0, 70))}" — ${escapeHtml(it.ref.channel || '')} • ${fmtCount(it.ref.views)} views · ${it.ref.vph}/hr</a>` : ''}
              ${it.own ? `<a href="https://www.youtube.com/watch?v=${escapeHtml(it.own.id)}" target="_blank" rel="noopener noreferrer" class="block text-[10px] text-muted hover:underline">🏆 ${rdT('आपका वीडियो', 'Your video')}: "${escapeHtml(String(it.own.title || '').slice(0, 60))}" • ${fmtCount(it.own.perDay)}/${rdT('दिन', 'day')}${it.own.x ? ` · ${it.own.x}×` : ''}</a>` : ''}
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
const bpT = (hi, en) => (window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en') ? en : hi;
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
{"titleOptions":["3 honest, curiosity-driven titles, max 70 chars"],"coreQuestion":"the one question the video answers","audiencePromise":"what the viewer gains by the end","hook30":"the exact spoken hook for the first ${isShort ? '5' : '30'} seconds (${isShort ? '15-20' : '60-80'} words): a sharp question or surprising fact, why it matters, what they will see. No greetings, no 'आज हम जानेंगे'","hookVisual":"what is on screen during the hook","sections":[{"title":"short section title","start":"mm:ss","end":"mm:ss","points":["2-4 talking points: what to say, in plain spoken language"],"evidence":[{"cite":"V3 for a Vault entry, else a well-known primary source (inscription / text with chapter / excavation report / scholar)","show":"what to show on screen: page screenshot, inscription photo, map, site photo"}],"broll":"B-roll: stock search term or AI image prompt","onScreenText":"max 5 words","patternInterrupt":"re-hook at the end of this section: a question, contrast or visual switch that keeps viewers watching"}],"cta":"natural spoken ending + one clear call to action","endScreen":["which of my own videos to link at the end, by exact title, if any fit"],"mustCite":["key sources for this video"],"avoid":["clichés, unverified claims or sensitive framings to avoid"],"proofChecklist":["each screenshot / document / map to collect before recording"]}
Rules: ${nSec} sections whose timestamps fit ${mins} minute(s) after the hook; every factual point gets an evidence item; cite the creator's Vault entries by id (V1, V2…) wherever they fit and never invent page numbers, quotes, dates or inscriptions; banned clichés: "आज हम जानेंगे", "गहन विश्लेषण", "99% लोग नहीं जानते", "चौंकाने वाला सच", "अंत तक देखें"; respectful to every community and faith; in a reply, answer claims, never the person.`,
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
    if (val('bpTopicIn') !== undefined) bp.topic = val('bpTopicIn').trim();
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
    if (id === 'bpFormatSel') { bp.minutes = (SCRIPT_FORMATS[bp.format] || {}).min || 10; }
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
    Object.assign(bp, { topic: s.topic, outlineTopic: s.topic, outlineText: s.text, guide: s.guide || null, outlineEdited: !s.guide, format: s.format || bp.format, minutes: s.minutes || bp.minutes, guideErr: '' });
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
    else { url = 'https://gemini.google.com/app'; sendToChromeBridgeExtension('gemini', prompt, []); }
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
const LIVE_ABUSE = /(चूतिया|चुतिया|मादरचोद|बहनचोद|भोसड|गांडू|गाँडू|हरामी|रंडी|कमीने|madarchod|behenchod|bhenchod|chutiya|bhosd|gandu|harami|randi|\bmc\b|\bbc\b|fuck|bitch)/i;
const LIVE_PROMO = /(https?:\/\/(?!(www\.)?(youtube\.com|youtu\.be))|bit\.ly|t\.me\/|wa\.me|whatsapp\s*(me|करो|number)|telegram\s*(join|link)|earn\s*\$|free\s*money|paisa\s*kamao|crypto|investment\s*plan|सब्सक्राइब\s*करो\s*मेरा|sub\s*4\s*sub)/i;
const LIVE_QUESTION = /(\?|क्या|कौन|कब|कहाँ|कहां|क्यों|कैसे|किस|कितने|कितना|बताइए|बताओ|बताएं|प्रमाण|proof|source|स्रोत|लिंक|link|वीडियो दो|video do|kya|kaun|kab|kyon|kyu|kaise|why|what|when|where|which|how)/i;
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
  if (sm.mode === 'auto' && (kind === 'promo' || Date.now() - (sm.lastReplyAt || 0) > 15000)) { smPostChat(reply); sm.modLogs = [{ viewer, comment, reply, kind }, ...(sm.modLogs || [])].slice(0, 60); }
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
function smToken() { return state.ssiroSmart.botToken || state.oauth.accessToken; }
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
  const sm = state.ssiroSmart; const day = new Date().toISOString().slice(0, 10);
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
function smRerender() { if (state.activeTab === 'ssiro_smart') { const y = window.scrollY; renderAll(); window.scrollTo(0, y); } }
// Decide what to do with one viewer message. Nothing is posted here unless Auto mode is on.
async function smProcessMessage(author, text, channelId = null, { test = false } = {}) {
  const sm = state.ssiroSmart;
  const msg = String(text || '').trim();
  if (msg.length < 4) return;
  const queue = (item) => {
    sm.pending = [{ id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, at: Date.now(), viewer: author, channelId, comment: msg, ...item }, ...(sm.pending || [])].slice(0, 40);
  };
  const log = (kind, reply) => { sm.modLogs = [{ viewer: author, comment: msg, reply, kind }, ...(sm.modLogs || [])].slice(0, 60); };
  const auto = sm.mode === 'auto' && !test;

  // 0) Fixed answers (UPI, links…) — sent exactly as saved, never written by AI; skipped for abuse or messages carrying links
  const low = msg.toLowerCase();
  if (!LIVE_ABUSE.test(msg) && !/https?:\/\//i.test(msg)) for (const ln of String(sm.quickText || '').split('\n')) {
    const i = ln.indexOf('=>'); if (i < 1) continue;
    const keys = ln.slice(0, i).split(',').map(s => s.trim().toLowerCase()).filter(Boolean), ans = ln.slice(i + 2).trim();
    if (ans && keys.some(k => low.includes(k))) {
      const reply = `@${author} ${ans}`.slice(0, 190);
      if (auto && Date.now() - (sm.lastReplyAt || 0) > 30000) { await smPostChat(reply); log('quick', reply); } else queue({ kind: 'link', reply });
      return;
    }
  }
  // 1) Abuse / promo spam → warn; repeat → timeout (only with your approval unless Auto-Timeout is ticked)
  if (LIVE_ABUSE.test(msg) || LIVE_PROMO.test(msg)) {
    sm.strikes[author] = (sm.strikes[author] || 0) + 1;
    const strike = sm.strikes[author];
    if (strike >= 2 && channelId) {
      if (auto && sm.autoBanOnRepeat) { const ok = await smTimeout(channelId); log('ban', ok ? '⏱ 5 min timeout' : 'timeout failed'); }
      else queue({ kind: 'ban', reply: `⏱ 5 मिनट timeout (${strike} बार)` });
    } else {
      const warn = `@${author} कृपया चैट में अभद्र भाषा या प्रचार लिंक न डालें 🙏`;
      if (auto && Date.now() - (sm.lastWarnAt || 0) < 45000) return;
      sm.lastWarnAt = Date.now();
      if (auto) { await smPostChat(warn); log('warn', warn); } else queue({ kind: 'warn', reply: warn });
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
    if (auto && Date.now() - (sm.lastReplyAt || 0) > 30000) { await smPostChat(reply); log('link', reply); } else queue({ kind: 'link', reply });
    return;
  }
  const res = await runMasterAI({
    taskType: 'general', maxTokens: 160,
    systemPrompt: `You help the host of the Hindi YouTube live stream "${state.oauth.channelTitle || 'channel'}" (ancient Indian history, archaeology, inscriptions; evidence first, respectful to all).
${typeof cbPromptContext === 'function' ? cbPromptContext() : ''}
Sound exactly like the host himself: natural, warm, human — never robotic, never say you are a bot.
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
  if (auto && Date.now() - (sm.lastReplyAt || 0) > 30000) { await smPostChat(reply); log('reply', reply); } else queue({ kind: 'reply', reply });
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
function smLoop() {
  const sm = state.ssiroSmart;
  if (!sm.running) return;
  smPollOnce().catch(e => showToast(`Live: ${e.message}`, 'error')).finally(() => {
    if (sm.running) window.__ssiroSmartPollTimer = setTimeout(smLoop, sm.pollMs || 12000);
  });
}
function smStop() {
  state.ssiroSmart.running = false;
  stopSsiroSmartLoops();
  smRerender();
}
async function smStart() {
  const sm = state.ssiroSmart;
  await smEnsureBotToken();
  if (!sm.liveChatId || !smToken()) { showToast('Detect live first', 'info'); return; }
  stopSsiroSmartLoops();
  sm.running = true; sm.skipBacklog = true; sm.nextPageToken = ''; sm.voiceLinks = {}; sm.startedAt = Date.now(); sm.endAt = 0; sm.sched = null; sm.greeters = [];
  smLoop();
  if (sm.voiceListen) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      const rec = new SR();
      rec.lang = 'hi-IN'; rec.continuous = true; rec.interimResults = false;
      rec.onresult = (ev) => {
        if (!sm.running) return;
        const spoken = ev.results?.[ev.results.length - 1]?.[0]?.transcript || '';
        smHandleSpeech(spoken);
      };
      rec.onend = () => { if (sm.running && sm.voiceListen) { try { rec.start(); } catch (e) {} } };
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
      <li>YouTube पर उस ID को अपने चैनल का <b>मॉडरेटर</b> बनाएँ (Studio → Settings → Community → Moderators)।</li>
      <li>लाइव शुरू होने के बाद <b>लाइव ढूँढें</b> दबाएँ, या लाइव का लिंक पेस्ट करें।</li>
      <li><b>✋ पूछकर</b> मोड में हर जवाब पहले आपके पास आता है, आप ✓ भेजें दबाएँ। <b>⚡ अपने-आप</b> मोड में बॉट ख़ुद जवाब भेजता है।</li>
      <li><b>▶ लाइव बॉट चालू करें</b> दबाएँ। लाइव ख़त्म होने पर ⏹ बंद करें।</li>
    </ol>
    <div class="mt-2 space-y-1">
      <div>• <b>तथ्य कहाँ से:</b> Research Vault में जितने प्रमाण होंगे, बॉट उतने सही स्रोत बताएगा (अभी ${facts})।</div>
      <div>• <b>पहले जाँचें:</b> नीचे "दर्शक का मैसेज आज़माएँ" में कोई सवाल लिखकर देखें कि बॉट क्या जवाब देगा। यह लाइव चैट में नहीं जाता।</div>
      <div>• <b>फ़ोन पर:</b> ऐप खुला रखें और स्क्रीन बंद न होने दें। फ़ोन ब्राउज़र पीछे गए टैब को रोक देता है, तब बॉट रुक जाता है। लंबे लाइव के लिए PC पर चलाना बेहतर है।</div>
      <div>• <b>आवाज़ सुनना:</b> चालू हो तो आप लाइव में किसी वीडियो का नाम बोलें, बॉट उसका लिंक चैट में डाल देगा (Chrome में माइक की अनुमति चाहिए)।</div>
      <div>• <b>YouTube कोटा:</b> रोज़ 10,000 यूनिट मिलती हैं। "Live quota budget" बताता है कि लाइव के लिए कितनी रखनी हैं।</div>
    </div>`;
  return `
    ${moduleHeader('ssiro_smart', `
      <div class="flex items-center gap-2">
        <span class="text-[11px] font-bold px-2.5 py-1 rounded-full ${sm.running ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-stone-100 text-muted'}">${sm.running ? '● लाइव चालू' : 'बंद'}</span>
        <span class="text-[11px] font-bold ${(sm.quotaUsed || 0) > 7000 ? 'text-crimson' : 'text-muted'}" title="आज का YouTube कोटा">${sm.quotaUsed || 0}/10000</span>
      </div>
    `)}

    <div class="bento-card p-3 sm:p-4 space-y-2.5">
      <div class="flex flex-wrap gap-1.5">
        ${chip(botOk, 'बॉट जुड़ा', 'बॉट नहीं जुड़ा')}
        ${chip(liveOk, 'लाइव मिला', 'लाइव नहीं मिला')}
        ${chip(aiOk, 'AI तैयार', 'AI key नहीं')}
        <span class="sm-chip ${facts ? 'is-ok' : 'is-wait'}">📚 ${facts} तथ्य</span>
        ${pend ? `<span class="sm-chip is-warn">✋ ${pend} मंज़ूरी बाकी</span>` : ''}
      </div>
      ${helpToggle('ssiro_smart', help)}
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div class="lg:col-span-5 space-y-4">
        <div class="bento-card p-4 sm:p-5 space-y-4">
          ${step(1, botOk, 'मॉडरेटर बॉट जोड़ें', 'दूसरी Google ID से, ताकि मुख्य चैनल सुरक्षित रहे')}
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input id="smBotNameIn" type="text" value="${escapeHtml(sm.botName)}" aria-label="बॉट का नाम" placeholder="बॉट का नाम" class="w-full px-3 py-2.5 rounded-xl border border-warmborder text-xs font-bold" />
            <button id="smConnectBotBtn" class="py-2.5 px-3 rounded-xl text-xs font-bold ${botOk ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-crimson text-white hover:bg-red-600'}">${botOk ? '✓ बॉट जुड़ा है (बदलें)' : '🔑 Bot Login'}</button>
          </div>

          ${step(2, liveOk, 'लाइव जोड़ें', 'लाइव शुरू होने के बाद ढूँढें, या लिंक पेस्ट करें')}
          <div class="flex flex-col sm:flex-row gap-2">
            <input id="smLiveVideoIn" type="text" value="${escapeHtml(sm.liveVideoInput)}" placeholder="लाइव का लिंक या ID" class="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-warmborder text-xs" />
            <button id="smDetectLiveBtn" class="shrink-0 py-2.5 px-3 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 text-ink">🔍 लाइव ढूँढें</button>
          </div>

          ${step(3, sm.running, 'जवाब का तरीका चुनें और चालू करें', sm.mode === 'auto' ? 'बॉट ख़ुद जवाब भेजेगा' : 'हर जवाब पहले आपकी मंज़ूरी के लिए आएगा')}
          <div class="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 border border-warmborder text-[12px] font-bold" role="group" aria-label="जवाब का तरीका">
            <button type="button" data-sm-mode="suggest" class="sm-mode-btn py-2 rounded-lg ${sm.mode !== 'auto' ? 'bg-crimson text-white' : 'text-muted'}" aria-pressed="${sm.mode !== 'auto'}">✋ पूछकर</button>
            <button type="button" data-sm-mode="auto" class="sm-mode-btn py-2 rounded-lg ${sm.mode === 'auto' ? 'bg-crimson text-white' : 'text-muted'}" aria-pressed="${sm.mode === 'auto'}">⚡ अपने-आप</button>
          </div>
          <button id="smToggleRunBtn" class="w-full py-3 px-4 rounded-xl text-sm font-bold ${sm.running ? 'bg-zinc-800 text-white' : 'bg-crimson hover:bg-red-600 text-white'} transition">
            ${sm.running ? '⏹ लाइव बॉट बंद करें' : '▶ लाइव बॉट चालू करें'}
          </button>
          ${sm.running ? `<button id="smEndNowBtn" class="w-full py-2.5 rounded-xl text-xs font-bold ${sm.endAt ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-white border border-warmborder text-ink'}">${sm.endAt ? '🏁 लाइव ख़त्म होने वाला मोड चालू' : '🏁 लाइव अब ख़त्म हो रहा है'}</button>` : ''}
          ${(!botOk || !liveOk) && !sm.running ? `<div class="text-[11px] text-muted">चालू करने से पहले ऊपर के ${!botOk && !liveOk ? 'दोनों कदम' : 'बाकी कदम'} पूरे करें।</div>` : ''}
        </div>

        <details class="bento-card sm-settings" ${keepOpen('sm_settings')}>
          <summary class="px-4 sm:px-5 py-3 cursor-pointer select-none flex items-center justify-between gap-2">
            <span class="text-[13px] font-bold text-ink">⚙️ बॉट की सेटिंग</span>
            <span class="text-[11px] text-muted">कोटा, समय, प्रचार, तय जवाब</span>
          </summary>
          <div class="px-4 sm:px-5 pb-4 space-y-3">
            <div>
              <label for="smBudgetSel" class="text-[11px] font-bold text-muted block mb-1">लाइव के लिए YouTube कोटा</label>
              <select id="smBudgetSel" class="w-full px-2 py-2 rounded-xl border border-warmborder text-xs bg-white">${[3000, 5000, 7000].map(m => `<option value="${m}" ${Number(sm.quotaBudget) === m ? 'selected' : ''}>Live quota budget ${m}</option>`).join('')}</select>
              ${window.SSIRO_Quota ? SSIRO_Quota.meterHtml() : ''}
            </div>
            <div>
              <label for="smAutoEndSel" class="text-[11px] font-bold text-muted block mb-1">लाइव कितनी देर का है</label>
              <select id="smAutoEndSel" class="w-full px-2 py-2 rounded-xl border border-warmborder text-xs bg-white">${[[0, 'अपने-आप बंद: नहीं'], [90, '1.5 घंटे'], [120, '2 घंटे'], [150, '2.5 घंटे'], [180, '3 घंटे']].map(([m, l]) => `<option value="${m}" ${Number(sm.autoEndMins || 0) === m ? 'selected' : ''}>${l}</option>`).join('')}</select>
            </div>
            <div>
              <label for="smPromoIn" class="text-[11px] font-bold text-muted block mb-1">प्रचार की लाइनें (हर ~25 मिनट में एक)</label>
              <textarea id="smPromoIn" rows="2" placeholder="WhatsApp channel: https://...&#10;Our 2nd channel: https://..." class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs">${escapeHtml(sm.promoText || '')}</textarea>
            </div>
            <div>
              <label for="smQuickIn" class="text-[11px] font-bold text-muted block mb-1">तय जवाब (शब्द => जवाब)</label>
              <textarea id="smQuickIn" rows="3" placeholder="upi, payment, donate => UPI: name@bank&#10;telegram => t.me/yourchannel" class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs">${escapeHtml(sm.quickText || '')}</textarea>
            </div>
            <label class="flex items-start gap-2 text-[12px] font-bold text-ink cursor-pointer">
              <input id="smAutoBanCb" type="checkbox" ${sm.autoBanOnRepeat ? 'checked' : ''} class="rounded mt-0.5" /> <span>बार-बार स्पैम पर 5 मिनट का टाइमआउट <span class="font-normal text-muted">(सिर्फ़ ⚡ अपने-आप मोड में)</span></span>
            </label>
            <label class="flex items-start gap-2 text-[12px] font-bold text-ink cursor-pointer">
              <input id="smVoiceListenCb" type="checkbox" ${sm.voiceListen ? 'checked' : ''} class="rounded mt-0.5" /> <span>मेरी लाइव आवाज़ सुनें <span class="font-normal text-muted">(बोले गए वीडियो का लिंक चैट में)</span></span>
            </label>
          </div>
        </details>
      </div>

      <div class="lg:col-span-7 bento-card p-4 sm:p-5 flex flex-col gap-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-sm font-bold text-ink">💬 लाइव चैट</h2>
          <button id="smPollNowBtn" ${sm.running ? 'disabled' : ''} class="shrink-0 disabled:opacity-40 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-stone-100 hover:bg-stone-200 text-ink" title="एक बार चैट पढ़ें">↻ अभी पढ़ें</button>
        </div>
        <div class="flex flex-col sm:flex-row gap-2">
          <input id="smTestCommentIn" type="text" placeholder="दर्शक का मैसेज आज़माएँ (चैट में नहीं जाएगा)" class="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-warmborder text-xs" />
          <button id="smTestReplyBtn" class="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-emeraldpro text-white hover:bg-emerald-600 shrink-0">बॉट को आज़माएँ</button>
        </div>
        ${pend ? `
        <div class="space-y-2">
          <div class="flex items-center justify-between"><span class="text-[12px] font-bold text-ink">✋ मंज़ूरी बाकी (${pend})</span><button type="button" id="smClearPendingBtn" class="text-[11px] font-bold text-muted">सब हटाएँ</button></div>
          ${sm.pending.slice(0, 15).map(pd => `
            <div class="p-2.5 rounded-xl border ${pd.kind === 'ban' || pd.kind === 'warn' ? 'border-red-200 bg-red-50/50' : 'border-warmborder bg-white'} text-xs space-y-1.5">
              <div class="text-muted"><b class="text-ink">${escapeHtml(pd.viewer)}</b>: ${escapeHtml(pd.comment)}</div>
              ${pd.kind === 'ban' ? '' : `<textarea data-sm-edit="${pd.id}" rows="2" class="w-full p-2 rounded-lg border border-warmborder text-xs">${escapeHtml(pd.reply)}</textarea>`}
              <div class="flex gap-1.5 justify-end">
                <button type="button" data-sm-skip="${pd.id}" class="sm-skip-btn px-3 py-1.5 rounded-lg bg-stone-100 text-[11px] font-bold text-ink" aria-label="छोड़ें">✕ छोड़ें</button>
                <button type="button" data-sm-ok="${pd.id}" class="sm-ok-btn px-3 py-1.5 rounded-lg ${pd.kind === 'ban' ? 'bg-crimson' : 'bg-emeraldpro'} text-white text-[11px] font-bold">${pd.kind === 'ban' ? escapeHtml(pd.reply) : '✓ भेजें'}</button>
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
// VIEW 9: SHORTS & CROSS-PLATFORM REPURPOSER
// ============================================================================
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
  const todayKey = new Date().toISOString().slice(0, 10);
  const mode = state.repurposeMode || 'video_promo';
  const tone = state.repurposeTone || 'heartfelt';
  const focusNote = state.repurposeFocus || '';
  const rawRep = state.repurposeResult;
  const isStale = !rawRep || rawRep.dateKey !== todayKey || rawRep.videoId !== v.id;
  const rep = normalizeRepurposeResult(isStale ? buildDailyRepurposeFallback(v, mode, tone, focusNote) : rawRep, v, mode, tone, focusNote);
  const rt = state.repurposeToggles || { yt: false, broadcast: false, social: false, x: false };
  const doneMap = (state.repurposePosted && state.repurposePosted[todayKey]) || {};
  const doneCount = ['yt', 'broadcast', 'social', 'x'].filter(k => doneMap[k]).length;
  const iconBtn = 'w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white border border-warmborder hover:border-ink flex items-center justify-center transition shrink-0 shadow-2xs';
  const cardCtrl = (k, titleLabel) => {
    const isDone = !!doneMap[k];
    const isSpin = state.repurposeCardLoading === k;
    return `
      <button type="button" data-rep-posted="${k}" title="${isDone ? 'Posted Today' : `Mark ${titleLabel} Done`}" class="rep-posted-btn w-7 h-7 sm:w-8 sm:h-8 rounded-xl border flex items-center justify-center transition shrink-0 ${isDone ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-muted border-warmborder hover:border-ink hover:text-ink'}">${BRAND_SVG.check}</button>
      <button type="button" data-rep-refresh="${k}" title="Rewrite ${titleLabel}" class="rep-card-refresh-btn ${iconBtn} text-muted hover:text-ink ${isSpin ? 'animate-spin text-crimson' : ''}">${BRAND_SVG.refresh}</button>
    `;
  };
  const donePill = (k) => doneMap[k]
    ? '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">Done</span>'
    : '';
  const vidUrl = getRepurposeVideoUrl(v);
  const shortUrl = getRepurposeShortUrl(v);
  const isRealVid = isRepurposeRealVideo(v);
  const linkPreviewPill = (slotKey, postText, fallback = vidUrl) => {
    const href = extractFirstPostUrl(postText, fallback);
    return `<div class="mt-1.5 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-between gap-2">
      <a data-rep-preview-link="${slotKey}" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-mono text-blue-600 underline truncate min-w-0">🔗 ${escapeHtml(href)}</a>
      <span class="text-[9px] font-bold text-emerald-700 shrink-0">Clickable ✓</span>
    </div>`;
  };

  return `
    ${moduleHeader('repurpose', `
      <div class="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
        <select id="repVideoPicker" class="text-xs font-medium bg-white border border-warmborder rounded-xl px-2.5 py-1.5 flex-1 sm:max-w-[220px] truncate">
          ${state.videos.map(x => `<option value="${x.id}" ${x.id === v.id ? 'selected' : ''}>${escapeHtml(x.title)}</option>`).join('')}
        </select>
        <button id="regenRepurposeBtn" title="Refresh All Platforms" class="w-8 h-8 rounded-xl bg-crimson text-white hover:bg-red-600 flex items-center justify-center text-xs font-bold transition shrink-0">${BRAND_SVG.refresh}</button>
        <button id="repNativeShareBtn" title="Share via Phone" class="w-8 h-8 rounded-xl bg-white border border-warmborder hover:border-ink flex items-center justify-center transition shrink-0 shadow-2xs">${BRAND_SVG.share}</button>
      </div>
    `)}

    ${renderPosterStudioCard()}

    <!-- SLIM DAILY MODE, TONE & CHECKLIST BAR -->
    <div class="bento-card px-3.5 py-2.5 space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-1">
          ${[['video_promo', 'Promo'], ['daily_debate', 'Poll'], ['daily_fact', 'Fact']].map(([mk, ml]) => `
            <button type="button" data-rep-mode="${mk}" class="rep-mode-btn px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${mode === mk ? 'bg-ink text-white' : 'text-muted hover:text-ink hover:bg-stone-100'}">${ml}</button>
          `).join('')}
        </div>
        <div class="flex items-center gap-1.5">
          <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full ${doneCount === 4 ? 'bg-emerald-600 text-white' : 'bg-[#F7F6F2] text-ink border border-warmborder'}">
            ${doneCount}/4 Done
          </span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${isStale ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}">
            ${todayKey}
          </span>
        </div>
      </div>
      <div class="pt-2 border-t border-warmborder/60 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-1">
          <span class="text-[10px] font-semibold text-muted mr-1">Tone:</span>
          ${[['heartfelt', 'Heartfelt'], ['curious', 'Curious'], ['bold', 'Bold']].map(([tk, tl]) => `
            <button type="button" data-rep-tone="${tk}" class="rep-tone-btn px-2.5 py-0.5 rounded-lg text-[10px] font-bold transition ${tone === tk ? 'bg-crimson text-white' : 'bg-[#F7F6F2] text-muted hover:text-ink'}">${tl}</button>
          `).join('')}
        </div>
        <input id="repFocusIn" type="text" value="${escapeHtml(focusNote)}" placeholder="Focus angle (optional)..." class="text-[11px] bg-[#F7F6F2] border border-warmborder rounded-lg px-2.5 py-1 w-full sm:w-56 focus:outline-none focus:border-ink" />
      </div>
      <div class="pt-2 border-t border-warmborder/60 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-1.5 min-w-0 flex-1">
          <span class="text-[10px] font-bold text-muted shrink-0">Share Link:</span>
          <a id="repActiveVideoAnchor" href="${escapeHtml(vidUrl)}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-mono text-blue-600 underline truncate min-w-0">${escapeHtml(vidUrl)}</a>
          ${!isRealVid ? '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 shrink-0">Demo URL</span>' : ''}
        </div>
        <button type="button" id="copyRepVidUrlBtn" class="px-2 py-1 rounded-lg text-[10px] font-bold bg-[#F7F6F2] border border-warmborder hover:border-ink text-ink shrink-0">Copy Link</button>
      </div>
    </div>

    ${state.repurposeLoading ? `
      <div class="px-4 py-2.5 rounded-xl border border-crimson bg-red-50/40 text-xs font-semibold text-crimson animate-pulse">
        ⏳ Crafting soulful posts...
      </div>
    ` : ''}

    <!-- SYSTEMATIC ACCORDION CARDS (ZERO INNER SCROLL — FULL-HEIGHT TOGGLES + CLEAN SVG BRAND ICONS) -->
    <div class="space-y-3">
      <!-- 1. YOUTUBE COMMUNITY -->
      <div class="bento-card p-3.5 sm:p-4">
        <div data-rep-toggle="yt" class="rep-toggle-hdr flex items-center justify-between gap-2 cursor-pointer select-none">
          <div class="min-w-0">
            <div class="text-xs sm:text-sm font-bold text-ink flex items-center gap-1.5">
              <span>${rt.yt ? '▾' : '▸'}</span>
              <span class="truncate">YouTube Community</span>
              ${donePill('yt')}
            </div>
            <div class="text-[10px] text-muted pl-4">Poll &amp; Story Post</div>
          </div>
          <div class="flex items-center gap-1 sm:gap-1.5 shrink-0">
            ${cardCtrl('yt', 'YouTube Community')}
            <button type="button" data-copy-field="communityPoll" title="Copy Poll" class="copy-field-btn ${iconBtn}">${BRAND_SVG.copy}</button>
            <button type="button" data-social-launch="yt_poll" title="Post on YouTube" class="social-launch-btn ${iconBtn}">${BRAND_SVG.youtube}</button>
          </div>
        </div>
        <div class="${rt.yt ? 'mt-3 pt-3 border-t border-warmborder grid grid-cols-1 lg:grid-cols-2 gap-3' : 'hidden'}">
          <div class="space-y-1.5">
            <div class="flex items-center justify-between text-[10px] font-bold text-muted">
              <span>Poll</span>
              <div class="flex items-center gap-1">
                <button type="button" data-copy-field="communityPoll" class="copy-field-btn px-2 py-0.5 rounded bg-[#F7F6F2] border border-warmborder text-ink">Copy</button>
                <button type="button" data-social-launch="yt_poll" title="Open YT Community" class="social-launch-btn w-6 h-6 rounded bg-white border border-warmborder flex items-center justify-center">${BRAND_SVG.youtube}</button>
              </div>
            </div>
            <textarea id="repPollIn" rows="4" class="rep-autogrow w-full p-3 rounded-xl bg-[#F7F6F2] border border-warmborder text-xs leading-relaxed resize-none overflow-hidden focus:outline-none focus:border-ink">${escapeHtml(rep.communityPoll)}</textarea>
            ${linkPreviewPill('poll', rep.communityPoll)}
          </div>
          <div class="space-y-1.5">
            <div class="flex items-center justify-between text-[10px] font-bold text-muted">
              <span>Post</span>
              <div class="flex items-center gap-1">
                <button type="button" data-copy-field="communityPost" class="copy-field-btn px-2 py-0.5 rounded bg-[#F7F6F2] border border-warmborder text-ink">Copy</button>
                <button type="button" data-social-launch="yt_post" title="Open YT Community" class="social-launch-btn w-6 h-6 rounded bg-white border border-warmborder flex items-center justify-center">${BRAND_SVG.youtube}</button>
              </div>
            </div>
            <textarea id="repPostIn" rows="4" class="rep-autogrow w-full p-3 rounded-xl bg-[#F7F6F2] border border-warmborder text-xs leading-relaxed resize-none overflow-hidden focus:outline-none focus:border-ink">${escapeHtml(rep.communityPost)}</textarea>
            ${linkPreviewPill('post', rep.communityPost)}
          </div>
        </div>
      </div>

      <!-- 2. BROADCAST (TELEGRAM & WHATSAPP) -->
      <div class="bento-card p-3.5 sm:p-4">
        <div data-rep-toggle="broadcast" class="rep-toggle-hdr flex items-center justify-between gap-2 cursor-pointer select-none">
          <div class="min-w-0">
            <div class="text-xs sm:text-sm font-bold text-ink flex items-center gap-1.5">
              <span>${rt.broadcast ? '▾' : '▸'}</span>
              <span class="truncate">Broadcast</span>
              ${donePill('broadcast')}
            </div>
            <div class="text-[10px] text-muted pl-4">Telegram &amp; WhatsApp</div>
          </div>
          <div class="flex items-center gap-1 sm:gap-1.5 shrink-0">
            ${cardCtrl('broadcast', 'Broadcast')}
            <button type="button" data-copy-field="broadcastPost" title="Copy Broadcast" class="copy-field-btn ${iconBtn}">${BRAND_SVG.copy}</button>
            <button type="button" data-social-launch="telegram" title="Send on Telegram" class="social-launch-btn ${iconBtn}">${BRAND_SVG.telegram}</button>
            <button type="button" data-social-launch="whatsapp" title="Send on WhatsApp" class="social-launch-btn ${iconBtn}">${BRAND_SVG.whatsapp}</button>
          </div>
        </div>
        <div class="${rt.broadcast ? 'mt-3 pt-3 border-t border-warmborder' : 'hidden'}">
          <textarea id="repBroadcastIn" rows="4" class="rep-autogrow w-full p-3 rounded-xl bg-[#F7F6F2] border border-warmborder text-xs leading-relaxed resize-none overflow-hidden focus:outline-none focus:border-ink">${escapeHtml(rep.broadcastPost)}</textarea>
          ${linkPreviewPill('broadcast', rep.broadcastPost)}
        </div>
      </div>

      <!-- 3. SOCIAL FEED (IG, FACEBOOK & THREADS) -->
      <div class="bento-card p-3.5 sm:p-4">
        <div data-rep-toggle="social" class="rep-toggle-hdr flex items-center justify-between gap-2 cursor-pointer select-none">
          <div class="min-w-0">
            <div class="text-xs sm:text-sm font-bold text-ink flex items-center gap-1.5">
              <span>${rt.social ? '▾' : '▸'}</span>
              <span class="truncate">Social Feed</span>
              ${donePill('social')}
            </div>
            <div class="text-[10px] text-muted pl-4">IG, Facebook &amp; Threads</div>
          </div>
          <div class="flex items-center gap-1 sm:gap-1.5 shrink-0">
            ${cardCtrl('social', 'Social Feed')}
            <button type="button" data-copy-field="igFbCaption" title="Copy Caption" class="copy-field-btn ${iconBtn}">${BRAND_SVG.copy}</button>
            <button type="button" data-social-launch="threads" title="Post on Threads" class="social-launch-btn ${iconBtn}">${BRAND_SVG.threads}</button>
            <button type="button" data-social-launch="facebook" title="Share on Facebook" class="social-launch-btn ${iconBtn}">${BRAND_SVG.facebook}</button>
            <button type="button" data-social-launch="instagram" title="Open Instagram" class="social-launch-btn ${iconBtn}">${BRAND_SVG.instagram}</button>
          </div>
        </div>
        <div class="${rt.social ? 'mt-3 pt-3 border-t border-warmborder' : 'hidden'}">
          <textarea id="repIgFbIn" rows="4" class="rep-autogrow w-full p-3 rounded-xl bg-[#F7F6F2] border border-warmborder text-xs leading-relaxed resize-none overflow-hidden focus:outline-none focus:border-ink">${escapeHtml(rep.igFbCaption)}</textarea>
          ${linkPreviewPill('social', rep.igFbCaption)}
        </div>
      </div>

      <!-- 4. X THREAD (SEPARATE TWEET CARDS) -->
      <div class="bento-card p-3.5 sm:p-4">
        <div data-rep-toggle="x" class="rep-toggle-hdr flex items-center justify-between gap-2 cursor-pointer select-none">
          <div class="min-w-0">
            <div class="text-xs sm:text-sm font-bold text-ink flex items-center gap-1.5">
              <span>${rt.x ? '▾' : '▸'}</span>
              <span class="truncate">X Thread</span>
              ${donePill('x')}
            </div>
            <div class="text-[10px] text-muted pl-4">${rep.xTweets.length} Separate Posts</div>
          </div>
          <div class="flex items-center gap-1 sm:gap-1.5 shrink-0">
            ${cardCtrl('x', 'X Thread')}
            <button type="button" id="copyFullXThreadBtn" title="Copy All Tweets" class="${iconBtn}">${BRAND_SVG.copy}</button>
            <button type="button" data-post-tw="0" title="Post Tweet 1 on X" class="post-tw-btn ${iconBtn}">${BRAND_SVG.x}</button>
          </div>
        </div>
        <div class="${rt.x ? 'mt-3 pt-3 border-t border-warmborder grid grid-cols-1 md:grid-cols-3 gap-3' : 'hidden'}">
          ${rep.xTweets.map((tw, idx, arr) => {
            const len = tw.length;
            const hasTwUrl = /https?:\/\/\S+/i.test(tw) || idx === arr.length - 1;
            return `
              <div class="p-3 rounded-2xl bg-[#F7F6F2] border border-warmborder space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 text-[10px] font-bold">
                    <span class="px-2 py-0.5 rounded bg-ink text-white">#${idx + 1}</span>
                    <span data-tw-count="${idx}" class="${len > 280 ? 'text-crimson' : 'text-emerald-700'} font-mono">${len}/280</span>
                  </div>
                  <div class="flex items-center gap-1">
                    <button type="button" data-copy-tw="${idx}" title="Copy Tweet ${idx + 1}" class="copy-tw-btn w-7 h-7 rounded-lg bg-white border border-warmborder hover:border-ink flex items-center justify-center">${BRAND_SVG.copy}</button>
                    <button type="button" data-post-tw="${idx}" title="Post Tweet ${idx + 1} on X" class="post-tw-btn w-7 h-7 rounded-lg bg-white border border-warmborder hover:border-ink flex items-center justify-center">${BRAND_SVG.x}</button>
                  </div>
                </div>
                <textarea data-tw-input="${idx}" rows="3" class="rep-autogrow rep-tweet-in w-full p-2.5 rounded-xl bg-white border border-warmborder text-xs leading-relaxed resize-none overflow-hidden focus:outline-none focus:border-ink">${escapeHtml(tw)}</textarea>
                ${hasTwUrl ? linkPreviewPill(`tw_${idx}`, tw, shortUrl) : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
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
        <button id="clearAllChatBtn" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white text-crimson border border-warmborder hover:border-crimson transition shrink-0">${en ? 'New chat' : 'नई चैट'}</button>
      </div>
    `)}

    <div class="bento-card p-3 sm:p-5 flex flex-col h-[calc(100dvh-230px)] lg:h-[calc(100dvh-260px)] min-h-[360px] max-h-[720px]">
      <div id="chatMessagesBox" class="flex-1 overflow-y-auto overscroll-contain scrollbar-thin space-y-3 pr-1">${chatBoxInner(false)}</div>

      <div class="pt-3 mt-2 border-t border-warmborder space-y-2">
        <div class="flex gap-1.5 overflow-x-auto scrollbar-thin pb-0.5">
          ${CHAT_SUGGEST.slice(0, 2).map(q => `<button data-chat-act="ask" data-q="${escapeHtml(en ? q.en : q.hi)}" class="shrink-0 text-[11px] px-2.5 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-ink">${escapeHtml(en ? q.en : q.hi)}</button>`).join('')}
          <button id="chatBridgeGeminiBtn" class="shrink-0 text-[11px] px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold hover:bg-emerald-100">↗ ${en ? 'My Gemini' : 'मेरे Gemini में'}</button>
          <button id="chatBridgeChatGPTBtn" class="shrink-0 text-[11px] px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 font-semibold hover:bg-amber-100">↗ ${en ? 'My ChatGPT' : 'मेरे ChatGPT में'}</button>
        </div>
        <div class="flex items-end gap-2 p-1.5 rounded-2xl border border-warmborder bg-white focus-within:border-ink transition">
          <button id="mainMicBtn" class="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-ink shrink-0" title="${en ? 'Speak (Hindi)' : 'बोलकर पूछें'}">
            <i data-lucide="mic" class="w-4 h-4"></i>
          </button>
          <textarea id="chatInput" rows="1" enterkeyhint="send" placeholder="${en ? 'Ask anything… (Shift+Enter = new line)' : 'कुछ भी पूछें… (नई लाइन: Shift+Enter)'}" class="flex-1 min-w-0 resize-none bg-transparent px-1.5 py-2 text-[13px] leading-snug focus:outline-none max-h-[120px]"></textarea>
          <button id="sendChatBtn" class="px-4 py-2 rounded-xl text-xs font-bold bg-crimson hover:bg-red-600 text-white transition shrink-0 ${CHAT.busy ? 'opacity-60' : ''}" ${CHAT.busy ? 'disabled' : ''}>${CHAT.busy ? '…' : (en ? 'Send' : 'भेजें')}</button>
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
const akT = (hi, en) => (akEn() ? en : hi);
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
      <button data-test-prov="${p.id}" class="test-prov-btn ak-btn ak-btn-dark shrink-0">${p.apiKey ? (en ? 'Test' : 'जाँचें') : (en ? 'Save' : 'सेव')}</button>
    </div>
    ${p.apiKey ? `<div class="ak-key-foot">
      <span class="truncate">${meta}</span>
      <span class="ak-key-acts">
        <label><input data-aik-on="${p.id}" type="checkbox" ${p.enabled !== false ? 'checked' : ''} class="accent-emerald-600" />${en ? 'Use' : 'चालू'}</label>
        <button data-aik-del="${p.id}" class="ak-link-red shrink-0">${en ? 'Remove' : 'हटाएँ'}</button>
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
      <button id="testAllProvBtn" class="ak-btn ak-btn-dark shrink-0">${en ? 'Test all' : 'सब जाँचें'}</button>
    </div>
    <div class="ak-chain"><i data-lucide="route" class="w-3.5 h-3.5 shrink-0"></i><span class="truncate">${chain.length ? escapeHtml(chain.join(' → ')) : (en ? 'No working key yet' : 'अभी कोई key चालू नहीं')}</span></div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
      ${state.providers.filter(p => main.includes(p.id)).map(renderAiKeyRow).join('')}
    </div>
    ${oll ? `<div class="ak-line">
      <div class="min-w-0"><div class="ak-key-name">⚡ ${escapeHtml(oll.name)}</div><div class="ak-key-sub">${en ? 'On your PC, no key' : 'PC पर, बिना key'}${olLive ? ` · ${escapeHtml(oll.model)}` : ''}</div></div>
      <span class="ak-pill is-${olLive ? 'ok' : 'warn'} shrink-0"><span></span>${olLive ? (en ? 'Running' : 'चालू') : (en ? 'Not found' : 'नहीं मिला')}</span>
      <button id="installOllamaBtn" class="ak-btn shrink-0">${olLive ? (en ? 'Refresh' : 'फिर देखें') : (en ? 'Install' : 'इंस्टॉल')}</button>
      <span id="ollamaInstallStatus" class="w-full text-[11px] text-muted"></span>
    </div>` : ''}
    ${extra.length ? `<details class="ak-fold" ${extra.some(p => p.apiKey) ? 'open' : ''}><summary>${en ? 'More AIs' : 'और AI'} <span>${extra.map(p => escapeHtml(aiShortName ? aiShortName(p.name) : p.name)).join(' · ')}</span></summary>
      <div class="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-2.5">${extra.map(renderAiKeyRow).join('')}</div></details>` : ''}
    ${akHelp('keys', `<ul class="list-disc pl-4 space-y-1">
      <li>${akT('Keys सिर्फ़ इसी डिवाइस पर, encrypt होकर रहती हैं।', 'Keys stay encrypted on this device only.')}</li>
      <li>${akT('एक AI व्यस्त हो या फ़्री सीमा पूरी हो, तो ऐप अपने-आप अगले पर चला जाता है। ऊपर वाला क्रम यही दिखाता है।', 'If one AI is busy or out of free limit, the app moves to the next by itself. The order above shows this.')}</li>
      <li>${akT('आख़िरी जवाब', 'Last answer')}: <b>${last ? `${escapeHtml(aiShortName ? aiShortName(last.name) : last.name)} · ${aikAgo(last.at)} · ${(last.ms / 1000).toFixed(1)}s` : akT('अभी कोई नहीं', 'none yet')}</b></li>
      <li>${akT('Ollama PC पर चलने वाला मुफ़्त AI है — इंटरनेट वाले AI व्यस्त हों तो आख़िरी सहारा।', 'Ollama is a free AI on your PC — the last backup when online AIs are busy.')}</li>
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
          ${ch.avatar ? `<img src="${escapeHtml(ch.avatar)}" class="w-8 h-8 rounded-full object-cover shrink-0" />` : `<div class="w-8 h-8 rounded-full bg-crimson text-white text-xs font-bold flex items-center justify-center shrink-0">${escapeHtml(ch.title[0] || 'Y')}</div>`}
          <div class="min-w-0"><div class="ak-key-name truncate">${escapeHtml(ch.title)}</div>${ch.subs ? `<div class="ak-key-sub">${ch.subs} subs</div>` : ''}</div>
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
      <div class="ak-li"><span>☁ ${akT('फ़ोन ⇄ PC सिंक', 'Phone ⇄ PC sync')}</span><span class="ak-li-acts">
        <button id="syncNowBtn" class="px-3 py-1 rounded-full text-[10px] font-bold text-white bg-slate-500 shrink-0">Sync now</button>
        ${syncOn ? `<button id="syncOffBtn" class="ak-btn ak-btn-sm shrink-0">${akT('हटाएँ', 'Remove')}</button>` : `<button id="syncConnectBtn" class="ak-btn ak-btn-sm shrink-0">${akT('जोड़ें', 'Connect')}</button>`}
      </span></div>
      <div class="ak-li"><span>🔒 ${akT('स्क्रीन लॉक', 'Screen lock')}</span><button id="appLockBtn" class="ak-btn ak-btn-sm shrink-0">${lockOn ? akT('चालू', 'On') : akT('बंद', 'Off')}</button></div>
    </div>
    <details class="ak-fold" ${!(state.oauth.clientId || (window.ssiroPubCid && window.ssiroPubCid())) ? 'open' : ''}><summary>⚙️ ${akT('OAuth सेटिंग', 'OAuth settings')}</summary>
      <div class="mt-2.5 space-y-2">
        <input id="oauthClientIdInput" type="password" value="${escapeHtml(o.clientId)}" placeholder="Google OAuth Client ID" class="ak-input" />
        <input id="oauthSecretInput" type="password" value="${escapeHtml(o.clientSecret || '')}" placeholder="Client Secret" class="ak-input" />
        <div class="ak-btn-row is-3">
          <button id="saveOauthBtn" class="ak-btn ak-btn-dark">${akT('सेव', 'Save')}</button>
          <button type="button" data-copy-cid class="ak-btn">${akT('ID कॉपी', 'Copy ID')}</button>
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
      <div class="bento-card p-4 sm:p-5">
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

