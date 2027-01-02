// ============================================================================
// CHANNEL OS — STATE, DEMO DATASET & PERSISTENCE
// ============================================================================
// Public Google OAuth Client ID (not a secret). Set here once and no device ever asks for it; otherwise the one typed on a device is remembered for good.
const DEFAULT_OAUTH_CLIENT_ID = '863279005714-45ep9dq62ap1isqhls6e99c52t9qh1kr.apps.googleusercontent.com'; // owner's client ID, baked in so login never asks for it (a Client ID is public, not a secret; the Client Secret is never here).

const STORAGE_KEY = 'ssiro_yt_os_v1_state';
const CORE_STORAGE_KEY = 'ssiro_yt_os_v1_core';
const MEDIA_STORAGE_KEY = 'ssiro_yt_os_v1_media';
const IDB_NAME = 'ssiro_yt_os_db';
const IDB_STORE = 'vault';
const MAX_CONNECTED_CHANNELS = 5;
const MEDIA_BANK_MAX = 30;

const REVENUE_RPM_PRESETS = {
  indology_edu: {
    label: 'Education / History / Indology',
    shortInr: [2, 4], midInr: [16, 28], longInr: [26, 48],
    shortUsd: [0.03, 0.06], midUsd: [0.55, 1.10], longUsd: [0.95, 1.85]
  },
  tech: {
    label: 'Tech / AI / Reviews',
    shortInr: [3, 6], midInr: [28, 48], longInr: [45, 85],
    shortUsd: [0.04, 0.09], midUsd: [1.10, 2.10], longUsd: [1.80, 3.60]
  },
  finance: {
    label: 'Finance / Business',
    shortInr: [4, 8], midInr: [55, 95], longInr: [85, 160],
    shortUsd: [0.06, 0.12], midUsd: [2.10, 3.80], longUsd: [3.40, 6.50]
  },
  news_debate: {
    label: 'News / Debate / Podcast',
    shortInr: [1.5, 3], midInr: [14, 24], longInr: [22, 40],
    shortUsd: [0.02, 0.05], midUsd: [0.45, 0.90], longUsd: [0.80, 1.55]
  },
  vlog_ent: {
    label: 'Vlogs / Entertainment / Shorts',
    shortInr: [1.2, 2.5], midInr: [10, 18], longInr: [16, 30],
    shortUsd: [0.02, 0.04], midUsd: [0.30, 0.65], longUsd: [0.55, 1.15]
  }
};

// The menu in five groups: [key, heading]. Each tool below names its group in `g`; inside a group the order below is the default.
const NAV_GROUPS = [['home', ''], ['channel', 'Channel'], ['create', 'Create'], ['publish', 'Publish'], ['setup', 'AI & Settings']];
// RETIRED TOOLS (v272): SSIRO Smart, Comment Monitor, Script Architect, Trend Radar and Research were removed at the owner's wish.
// Last commit that has them: 951bd82 (v271). Their saved work is not used any more but is kept and synced untouched, in case they are
// built again: evidence, evidenceScanned, scriptTopic, scriptResult, scriptBp, radarQuery, radarResults, competitors, compVideos,
// compScannedAt, videoXray, repliedComments, commentScope, commentBrain (its `wa` part is live: WhatsApp alerts), ssiroSmart;
// on each device also the IndexedDB of Comment Monitor. Never clear them in a clean-up.
const AGENT_MODULES = [
  { id: 'dashboard', g: 'home', label: 'Command Home', sub: 'Overview', icon: 'layout-grid', status: 'Live', hindi: 'यहाँ आपके पूरे चैनल की हेल्थ, कमज़ोर वीडियो के फ़िक्स, लाइव स्ट्रीम कट्स और 24/7 एजेंट की रिपोर्ट एक साथ दिखती है।' },
  { id: 'full_audit', g: 'channel', label: 'Channel Full Audit', sub: 'Weekly growth plan', icon: 'clipboard-check', status: 'Live', hindi: 'पूरे चैनल की हालत: हफ़्ते की रिपोर्ट, 28 दिन के नंबर, वीडियो हेल्थ और AI का Growth Plan।' },
  { id: 'doctor', g: 'channel', label: 'Channel Doctor', sub: 'Retention X-Ray', icon: 'stethoscope', status: 'Active', hindi: 'हर वीडियो का Health Score, Retention Drop-off और Views Velocity देखकर बताता है कि वीडियो क्यों नहीं चल रहा।' },
  { id: 'impact', g: 'channel', label: 'Impact & Fixed', sub: 'CTR, ROI & Wait Log', icon: 'trending-up', status: 'ROI', hindi: 'यहाँ उन सभी वीडियो का स्थायी रिकॉर्ड दिखता है जिन पर सॉफ्टवेयर ने काम किया है — 14-दिन का वेट पीरियड, पहले vs बाद का CTR, व्यूज़ और परफॉर्मेंस स्कोर।' },
  { id: 'revenue', g: 'channel', label: 'Revenue & Growth', sub: 'Earnings & RPM', icon: 'indian-rupee', status: 'New', hindi: 'चैनल की असली कमाई (YouTube से): RPM, CPM, हर वीडियो की कमाई और स्थिति, Live/Long/Shorts का हिसाब, आगे की कमाई का अनुमान, कौन से टॉपिक ज़्यादा पैसा देते हैं और कमाई बढ़ाने के ठोस कदम।' },
  { id: 'planner', g: 'create', label: 'Planner', sub: 'Video & live calendar', icon: 'calendar-days', status: 'New', hindi: 'आने वाले वीडियो, Shorts और लाइव की लिस्ट — क्या बनाना है, किस दिन, और काम कहाँ तक पहुँचा।' },
  { id: 'clipper', g: 'create', label: 'Live Clipper', sub: 'Cut & FFmpeg', icon: 'scissors', status: 'Live', hindi: 'लंबी लाइव स्ट्रीम से बेकार/बोरिंग हिस्से हटाने और बेस्ट वायरल शॉर्ट्स काटने के सटीक टाइमस्टैम्प + PC FFmpeg स्क्रिप्ट देता है।' },
  { id: 'thumbnail', g: 'create', label: 'Thumbnail Lab', sub: 'Vision A/B Test', icon: 'image', status: 'Vision', hindi: 'थंबनेल की कमियाँ (टेक्स्ट, रंग, चेहरा) पकड़ता है और हाई-CTR नए थंबनेल कॉन्सेप्ट व AI प्रॉम्प्ट बनाता है।' },
  { id: 'repurpose', g: 'create', label: 'Shorts & Social', sub: 'Posts & community plan', icon: 'share-2', status: 'AI', hindi: 'एक वीडियो से YouTube, Facebook, Instagram, WhatsApp, X और Threads के लिए आपके अंदाज़ की अलग-अलग पोस्ट। Community plan: दो हफ़्ते की 7 कम्युनिटी पोस्ट (क्विज़, वीडियो प्रमोशन, सारांश) पहले से तैयार, आप YouTube के Schedule Post से लगाते हैं।' },
  { id: 'uploads', g: 'publish', label: 'Upload Autopilot', sub: 'All videos · new + old', icon: 'rocket', status: 'New', hindi: 'नए वीडियो तैयार करके शेड्यूल करता है, और पुराने सभी वीडियो पर नज़र रखकर कमज़ोर वाले रोज़ थोड़े-थोड़े सुधारता है।' },
  { id: 'seo', g: 'publish', label: 'SEO Surgeon', sub: 'Manual edit · one video', icon: 'wand-2', status: '3 Ready', hindi: 'एक वीडियो खुद चुनकर टाइटल, डिस्क्रिप्शन, टैग बदलें। अपने-आप सुधार Upload Autopilot करता है।' },
  { id: 'playlists', g: 'publish', label: 'Playlist Manager', sub: 'Smart topic playlists', icon: 'list-video', status: 'New', hindi: 'ज़्यादा से ज़्यादा 10-12 छोटी English नाम वाली प्लेलिस्ट: विषय वाली + 1 Shorts + 1 Live। हर वीडियो सही एक प्लेलिस्ट में; फ़ालतू प्लेलिस्ट आपकी मंज़ूरी से हटती हैं; नए वीडियो अपने-आप जुड़ते हैं; फ़ोन-PC एक साथ।' },
  { id: 'locker', g: 'publish', label: 'Video Locker', sub: 'Links, licences & credits', icon: 'archive', status: 'New', hindi: 'हर वीडियो का YouTube लिंक, इस्तेमाल हुई हर फ़ोटो/किताब/संगीत का लाइसेंस और क्रेडिट हमेशा के लिए सुरक्षित। क्रेडिट हटे तो चेतावनी, ग़लत कॉपीराइट क्लेम पर तैयार जवाब।' },
  { id: 'chat', g: 'setup', label: 'AI Command Chat', sub: 'Multi-AI + Bridge', icon: 'bot', status: 'Master', hindi: 'अपने चैनल के डेटा के साथ सीधे Gemini, Groq, NVIDIA या पेड ChatGPT/Gemini ब्रिज से कोई भी काम लें।' },
  { id: 'autopilot', g: 'setup', label: 'AI Pool & 24/7 Kit', sub: 'Keys, OAuth', icon: 'cpu', status: 'Setup', hindi: '1 से 10 फ़्री API Keys जोड़ें, Google OAuth सेट करें और PC FFmpeg क्लिपर स्क्रिप्ट डाउनलोड करें। 24x7 काम इसी ऐप में चलता है।' }
];

const DEFAULT_VIDEOS = [
  {
    id: 'vid_01',
    channelId: 'ch1',
    title: 'Pali vs Sanskrit History Part 1 Full Video',
    optimizedTitle: 'Pali vs Sanskrit: 2,500 साल पुराना सच जो किताबों ने छिपाया! (Proof with Inscriptions)',
    description: 'In this video we talk about Pali and Sanskrit language history. Like share subscribe.',
    optimizedDescription: 'क्या पाली भाषा संस्कृत से पुरानी है या संस्कृत पाली से? अशोक के शिलालेखों (Ashokan Edicts) और पुरातात्विक प्रमाणों के साथ पूरा वैज्ञानिक विश्लेषण।\n\n⏱️ Chapters:\n00:00 Shocking Archaeological Hook\n03:45 Ashokan Pillar Inscription Evidence\n11:20 Grammatical Comparison (Pali vs Vedic Sanskrit)\n18:30 Final Verdict\n\n#PaliVsSanskrit #IndianHistory #Archaeology #DecodingIndology',
    tags: ['pali', 'sanskrit', 'history'],
    optimizedTags: ['pali vs sanskrit', 'which language is older pali or sanskrit', 'ashokan edicts language', 'ancient indian history documentary', 'decoding indology', 'brahmi script proof'],
    hashtags: ['#history'],
    optimizedHashtags: ['#PaliVsSanskrit', '#IndianHistory', '#Archaeology', '#Indology'],
    views: 4280,
    ctr: 3.1,
    predictedCtr: 8.4,
    avgRetention: 38,
    duration: '24:18',
    type: 'Long Video',
    healthScore: 46,
    status: 'critical',
    issues: ['CTR 3.1% Low', 'Weak Title Hook', 'Missing Chapters & Hashtags', 'Intro Drop-off 00:00-02:15'],
    retentionCurve: [100, 74, 58, 55, 62, 60, 52, 46, 39, 34, 48, 44, 32, 26, 21],
    retentionLabels: ['0:00','1:45','3:30','5:15','7:00','8:45','10:30','12:15','14:00','15:45','17:30','19:15','21:00','22:45','24:18'],
    thumbBg: 'from-amber-900 via-stone-800 to-zinc-900',
    thumbTextOld: 'PALI VS SANSKRIT',
    thumbTextNew: '2,500 साल पुराना सच!',
    applied: false,
    transcript: `[00:00] नमस्ते दोस्तों, आज हम बात करने वाले हैं पाली और संस्कृत के बारे में, वीडियो को लाइक कर दीजिए और चैनल सब्सक्राइब कर लीजिए...\n[02:20] देखिए सबसे बड़ा पुरातात्विक प्रमाण सम्राट अशोक के 260 BCE के शिलालेखों में मिलता है जो प्राकृत और पाली के बेहद करीब हैं।\n[07:10] जब हम पाणिनि की अष्टाध्यायी और ब्राह्मी लिपि के शुरुआती अभिलेखों को आमने-सामने रखते हैं तो एक चौंकाने वाला पैटर्न दिखता है।\n[13:40] यहाँ थोड़ा सा बैकग्राउंड म्यूज़िक और जनरल चर्चा है जो लंबी खिंच गई है...\n[17:30] अब सबसे महत्वपूर्ण निष्कर्ष: भाषाएँ एक-दूसरे की दुश्मन नहीं बल्कि एक ही भारतीय भाषा-परिवार की धाराएँ थीं।`,
    clips: [
      { id: 'c1', kind: 'short', label: 'Viral Short #1: Ashokan Edict Proof', start: '02:20', end: '03:18', score: 94, reason: 'High curiosity hook + hard archaeological evidence' },
      { id: 'c2', kind: 'short', label: 'Viral Short #2: Panini vs Brahmi Twist', start: '07:10', end: '08:05', score: 89, reason: 'Strong debate trigger, ideal for 9:16 Shorts' },
      { id: 'c3', kind: 'cut', label: 'Cut Boring Intro (Drop-off Zone)', start: '00:00', end: '02:15', score: 22, reason: '42% viewers left during slow greeting & subscribe plea' },
      { id: 'c4', kind: 'cut', label: 'Trim Slow Ramble', start: '13:40', end: '16:50', score: 31, reason: 'Audience retention dropped 18% here' }
    ]
  },
  {
    id: 'vid_02',
    channelId: 'ch1',
    title: 'Live Stream Q&A on Ancient Indian Science & Mechanics',
    optimizedTitle: 'प्राचीन भारत के रोबोट्स और मशीनें? समरांगण सूत्रधार का असली सच (Live Q&A Highlights)',
    description: 'Sunday live stream Q&A.',
    optimizedDescription: 'राजा भोज के 11वीं सदी के ग्रंथ समरांगण सूत्रधार में वर्णित यंत्र-विधान (Ancient Indian Automata) पर लाइव चर्चा और दर्शकों के तीखे सवालों के प्रमाणित उत्तर।\n\n⏱️ Best Moments:\n04:15 Mechanical Birds & Water Clocks\n18:40 Greek Automata vs Indian Yantra\n34:10 Top Viewer Question Answered\n\n#AncientIndia #SamaranganaSutradhara #HistoryLive',
    tags: ['live', 'indian history'],
    optimizedTags: ['ancient indian mechanics', 'samarangana sutradhara yantra', 'king bhoja machines', 'ancient science india', 'history live qa'],
    hashtags: [],
    optimizedHashtags: ['#AncientIndia', '#IndianScience', '#HistoryLive'],
    views: 1920,
    ctr: 2.7,
    predictedCtr: 7.9,
    avgRetention: 29,
    duration: '1:18:40',
    type: 'Live Stream',
    healthScore: 39,
    status: 'critical',
    issues: ['Too Long (1h 18m)', 'Dead Air 00:00-04:10', 'Generic Live Title', 'No Chapters'],
    retentionCurve: [100, 48, 42, 68, 72, 64, 41, 33, 28, 59, 54, 30, 22, 18, 14],
    retentionLabels: ['0:00','5:00','10:00','15:00','20:00','25:00','30:00','35:00','40:00','45:00','50:00','55:00','60:00','68:00','78:00'],
    thumbBg: 'from-slate-900 via-indigo-950 to-stone-900',
    thumbTextOld: 'SUNDAY LIVE Q&A',
    thumbTextNew: '11वीं सदी के भारतीय रोबोट्स?',
    applied: false,
    transcript: `[00:00] हेलो आवाज़ आ रही है? सबको जुड़ने देते हैं 4 मिनट रुकते हैं...\n[04:15] चलिए शुरू करते हैं! राजा भोज के समरांगण सूत्रधार में 31वें अध्याय में 'यंत्रविधान' का ज़िक्र है—जहाँ पारे और पानी के दबाव से चलने वाले यंत्र बताए गए हैं।\n[18:40] जब हम इसे ग्रीस के Hero of Alexandria के ऑटोमेटा से मिलाते हैं तो फर्क साफ दिखता है।\n[28:00] (नेटवर्क बफ़रिंग और सुपरचैट पढ़ने में 9 मिनट का स्लो हिस्सा)\n[44:30] एक दर्शक का बेहतरीन सवाल: क्या ये यंत्र सच में बने थे या सिर्फ़ काव्य कल्पना थी? आइए ऐतिहासिक प्रमाण देखते हैं।`,
    clips: [
      { id: 'c5', kind: 'cut', label: 'Cut Pre-Debate Mic-Check & Waiting', start: '00:00', end: '04:14', score: 15, reason: '52% viewers bounced before the actual debate started' },
      { id: 'c_master', kind: 'master_debate', label: 'Master Debate (Full 1h 10m Continuous Cut)', start: '04:15', end: '1:14:15', score: 94, reason: 'Stage 1: Complete start-to-finish debate extracted before splitting' },
      { id: 'c7', kind: 'debate_part', label: 'Debate Part 1 (23m): Opening Claim & Yantra Proof', start: '04:15', end: '27:30', score: 92, reason: 'Stage 2: Ends cleanly after first rebuttal round', summary: 'निष्कर्ष: पहले राउंड में कॉलर के दावों पर मूल संस्कृत ग्रंथ के श्लोक रखकर ठोस उत्तर दिया गया है—पूरी बहस का सबसे मज़बूत आधार।', metrics: { hook: 89, info: 92, heat: 91, reupload: 93 } },
      { id: 'c9b', kind: 'debate_part', label: 'Debate Part 2 (24m): Caller Counter & Manuscript Check', start: '27:30', end: '51:40', score: 90, reason: 'Stage 2: Picks up exact next turn with zero missing gap' },
      { id: 'c9c', kind: 'debate_part', label: 'Debate Part 3 (22m): Final Verdict & Closing', start: '51:40', end: '1:14:15', score: 89, reason: 'Stage 2: Complete conclusion of the 1h 10m debate' },
      { id: 'c6', kind: 'short', label: 'Viral Short (1m 12s): King Bhoja Automata Proof', start: '04:15', end: '05:27', score: 96, reason: 'Self-contained 72s Hook -> Proof -> Punchline (flexible <=3m)', summary: 'निष्कर्ष: 11वीं सदी के समरांगण सूत्रधार में जल-और-पारा संचालित यंत्रों का ठोस वर्णन मिलता है। दर्शक इस तथ्य पर रुकते हैं।', metrics: { hook: 95, info: 94, heat: 88, reupload: 96 } }
    ]
  },
  {
    id: 'vid_03',
    channelId: 'ch2',
    title: 'Debate Clip: Historical Evidence vs Myth Explained',
    optimizedTitle: 'लाइव डिबेट में ऐतिहासिक प्रमाण सुनकर कॉलर हुए निरुत्तर! (Primary Source Fact-Check)',
    description: 'Sanatan Samiksha debate highlight with primary book citations.',
    optimizedDescription: 'लाइव डिबेट के दौरान उठे ऐतिहासिक दावों की मूल ग्रंथों और पुरातात्विक संदर्भों के साथ सीधी पड़ताल।\n\n#SanatanSamiksha #DebateHighlights #FactCheck',
    tags: ['sanatan samiksha', 'debate', 'fact check'],
    optimizedTags: ['sanatan samiksha debate', 'historical fact check hindi', 'live debate highlights', 'indian history sources'],
    hashtags: ['#SanatanSamiksha'],
    optimizedHashtags: ['#SanatanSamiksha', '#FactCheck', '#Debate'],
    views: 18450,
    ctr: 7.8,
    predictedCtr: 9.1,
    avgRetention: 61,
    duration: '08:42',
    type: 'Long Video',
    healthScore: 86,
    status: 'healthy',
    issues: ['Strong CTR (7.8%)', 'Can extract 2 extra Shorts'],
    retentionCurve: [100, 88, 82, 79, 75, 71, 68, 66, 64, 61, 58, 55, 52, 48, 44],
    retentionLabels: ['0:00','0:40','1:20','2:00','2:40','3:20','4:00','4:40','5:20','6:00','6:40','7:20','8:00','8:20','8:42'],
    thumbBg: 'from-red-950 via-zinc-900 to-amber-950',
    thumbTextOld: 'DEBATE HIGHLIGHT',
    thumbTextNew: 'प्रमाण सुनते ही बोलती बंद!',
    applied: false,
    transcript: `[00:00] कॉलर का दावा था कि यह घटना 5000 साल पुरानी है, लेकिन जब हमने मूल शिलालेख की तारीख़ दिखाई...\n[03:10] यहाँ पेज नंबर 142 पर साफ़ लिखा है कि यह संदर्भ बाद की शताब्दी का है।`,
    clips: [
      { id: 'c9', kind: 'short', label: 'Viral Short: Page 142 Primary Proof', start: '03:05', end: '03:58', score: 93, reason: 'Punchy debate climax' }
    ]
  }
];

const AI_PROVIDERS_CATALOG = [
  { id: 'gemini', name: 'Google Gemini (AI Studio)', skill: 'Vision + Long Context (1M)', endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', model: 'gemini-4-hydrogen', freeNote: 'Free Tier (No Card)', badge: 'Vision + Transcript' },
  { id: 'groq', name: 'Groq Cloud', skill: 'Ultra-Fast SEO & Replies', endpoint: 'https://api.groq.com/openai/v1/chat/completions', model: 'openai/gpt-oss-120b', freeNote: 'Free Tier', badge: 'Fastest Speed' },
  { id: 'nvidia', name: 'NVIDIA NIM', skill: 'Deep Reasoning & X-Ray', endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions', model: 'nvidia/nemotron-3-ultra-550b-a55b', freeNote: 'Free Developer Credits', badge: 'Deep Analysis' },
  { id: 'github', name: 'GitHub Models', skill: 'GPT-4o Free Access', endpoint: 'https://models.inference.ai.azure.com/chat/completions', model: 'gpt-4o-mini', freeNote: 'Closed by GitHub on 30 July 2026', badge: 'Closed', retired: true },
  { id: 'openrouter', name: 'OpenRouter (:free)', skill: 'Backup Multi-Model Pool', endpoint: 'https://openrouter.ai/api/v1/chat/completions', model: 'google/gemma-4-31b-it:free', freeNote: 'Multiple :free Models', badge: 'Auto Backup' },
  { id: 'openai', name: 'OpenAI ChatGPT API', skill: 'Creative & Scripting', endpoint: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini', freeNote: 'Requires OpenAI Credits', badge: 'Optional Paid' },
  { id: 'ollama', name: 'Local PC AI (Ollama)', skill: 'Offline Fallback • Zero API Key', endpoint: 'http://127.0.0.1:11434/v1/chat/completions', model: 'qwen2.5:3b', freeNote: '100% Free Local PC', badge: 'Local Offline', local: true }
];

// v273: models their makers have switched off. A saved one (this device, a backup, the other device's sync) is replaced by the
// current default, so an old name can never make a good key look dead again.
const AI_RETIRED_MODEL_RE = /^(llama-3\.|llama3|gemma2|qwen\/qwen3-32b|qwen\/qwen3\.6-27b|meta-llama\/llama-[34]|meta\/llama-3|deepseek\/deepseek-r1|google\/gemini-2|qwen\/qwen-2|gemini-(?:1|2)\.)/i;
const aiModelAlive = (m) => Boolean(m) && !AI_RETIRED_MODEL_RE.test(String(m));

let state = {
  theme: 'light',
  activeTab: 'dashboard',
  selectedChannel: 'live',
  savedChannels: [], // [{ id, title, videos, accessToken }]
  selectedVideoId: null,
  autopilot: true,
  dailySafeCap: 4,
  scheduleHours: 6,
  videos: [],
  logs: [],
  providers: AI_PROVIDERS_CATALOG.map(p => ({ ...p, apiKey: '', enabled: true, status: 'idle' })),
  customLogo: null,
  oauth: { clientId: DEFAULT_OAUTH_CLIENT_ID || (typeof window !== 'undefined' && window.ssiroPubCid ? window.ssiroPubCid() : ''), clientSecret: '', refreshToken: '', accessToken: '', tokenExpiresAt: 0, loggedIn: false, connected: false, channelTitle: '', userEmail: '', userName: '', userAvatar: '', authMethod: '', ytApiKey: '', quickHandle: '' },
  googleServices: { lastSyncAt: 0, youtubeStatus: 'idle', analyticsStatus: 'idle', driveStatus: 'idle', searchConsoleStatus: 'idle', driveFiles: [], searchConsoleSites: [], searchQueries: [] },
  chatMessages: [
    { role: 'assistant', provider: 'SSIRO', text: 'Hi! Ask anything about your channel, or type "weak videos" / "open seo <name>".' }
  ],
  customThumbPreview: null,
  thumbLab: {
    inputMode: 'title', // 'video' | 'title' | 'doc'
    manualTitle: '',
    docName: '',
    docText: '',
    sizeRatio: '16:9',
    selectedFont: 'auto',
    overrideFormat: 'auto', // legacy compat
    formatId: 'documentary', // 'documentary' | 'debate' | 'podcast' | 'explainer' | 'news' | 'mystery_rev'
    subStyleId: '',
    intent: 'auto', // 'auto' | 'exposing' | 'shock' | 'tribute' | 'debate' | 'documentary'
    mood: 'auto', // 'auto' | a key of THUMB_EMOTIONS
    colorPair: 'auto', // 'auto' | a key of THUMB_COLOR_PAIRS
    bpPick: {}, // layout family picked by hand per variant; none = auto
    debatePhotoMode: 'my_plus_ai',
    hostPhoto: null,
    opponentPhoto: null,
    opponentAiPrompt: '',
    detected: null,
    researchInsights: null,
    hooksPreview: [],
    lockedHookIdx: 'all',
    hookLocked: false,
    activeVar: 'A',
    customLockedHook: '',
    concepts: [],
    selectedConceptIdx: 0,
    regenCount: 0,
    variants: [],
    generatedImages: {},
    slots: [null, null, null],
    winnerSlot: null,
    simView: 'mobile',
    handoffVideoId: null,
    handoffBanner: '',
    arenaReview: null,
    wikiQuery: '',
    photoCategory: 'all',
    photoSearchStatus: '',
    pixabayKey: '',
    pexelsKey: '',
    wikiImages: [],
    selectedWikiUrls: [],
    wikiDataUrlCache: {},
    strictPhotoLock: true,
    lineMode: '2line' // '1line' | '2line'
  },
  clipperLab: {
    platform: 'yt_shorts',
    autoRecommendStyle: true,
    selectedSkills: [],
    smartBleep: true,
    customEditNote: '',
    outputDir: 'D:\\SSIRO_Clips',
    localVideoUrl: null,
    localVideoName: '',
    previewRange: null,
    customTranscript: '',
    sourceUrl: '',
    storyboards: {},
    clipFormat: 'mp4',
    compressTargetMb: 42,
    voicePolish: true,
    watermarkText: '',
    burnCaptions: false,
    fadeEdges: true,
    studioTimestamps: ''
  },
  revenueNiche: 'indology_edu',
  revenueCurrency: 'INR',
  abTitles: [],
  chapterPinResult: null,
  playlistClusters: [],
  commentScope: 'channel',
  repliedComments: {},
  fixHistory: {},
  videoStats: {},
  lastImpactTrackAt: 0,
  impactTrackLog: null,
  brandKit: null,
  refNiches: [],
  refDismissed: [],
  refAutoCollect: true,
  refAutoAt: 0,
  refNicheQuery: '',
  impactFilter: 'all',
  dashShowcaseIdx: 0,
  dashFixTickerIdx: 0,
  fullAuditReport: null,
  seoToggles: { beforeDesc: false, beforeTags: false, afterDesc: false, afterTags: false },
  channelDescKit: { socialLinks: '', otherChannels: '', disclaimer: '' },
  uiLayout: {}, // your own order of Agent Squad tabs (nav) and Command Home sections (dash)
  channelKits: {}, // per channel: { socialLinks, otherChannels, disclaimer, confirmed } — each channel only its own links
  seoPushSuccess: null,
  radarQuery: '',
  radarResults: [],
  scriptTopic: '',
  scriptResult: '',
  repurposeMode: 'video_promo',
  repurposeTone: 'heartfelt',
  repurposeFocus: '',
  repurposeToggles: { yt: false, broadcast: false, social: false, x: false },
  repurposePosted: {},
  repurposeResult: null,
  pcEngine: {
    url: 'http://127.0.0.1:5050',
    pin: '',
    connected: false,
    status: null,
    files: { inbox: [], ready: [], proofs: [] },
    lastJobId: '',
    jobStatus: '',
    jobLogs: []
  },
  ssiroSmart: {
    botName: 'SSIRO Smart',
    botToken: '',
    botTokenExp: 0,
    botRefreshToken: '',
    liveVideoInput: '',
    liveChatId: '',
    nextPageToken: '',
    seenMsgIds: [],
    lastReplyAt: 0,
    running: false,
    voiceListen: false,
    autoBanOnRepeat: false,
    mode: 'suggest',
    pending: [],
    quotaDay: '',
    cooldownSec: 12,
    quotaUsed: 0,
    channelKnowledge: '',
    quickText: '',
    promoText: '',
    liveMins: 120,
    autoEndMins: 0,
    quotaBudget: 5000,
    strikes: {},
    modLogs: []
  }
};

const VAULT_SALT = 'SSIRO_YT_OS_2026_SHIELD'; // legacy ENCv1 (read-only migration)
let VAULT_KEY = null;      // 32 random bytes, unique per device/browser, kept in IndexedDB (never in localStorage/exports)
let VAULT_READY = false;
const _K256 = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
function _sha256(msg) {
  const l = msg.length, nb = ((l + 9 + 63) >> 6) << 6, p = new Uint8Array(nb);
  p.set(msg); p[l] = 0x80; const dv = new DataView(p.buffer);
  dv.setUint32(nb - 4, (l * 8) >>> 0); dv.setUint32(nb - 8, Math.floor(l / 0x20000000));
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]), W = new Uint32Array(64);
  const r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < nb; o += 64) {
    for (let t = 0; t < 16; t++) W[t] = dv.getUint32(o + t * 4);
    for (let t = 16; t < 64; t++) {
      const s0 = r(W[t-15],7) ^ r(W[t-15],18) ^ (W[t-15] >>> 3), s1 = r(W[t-2],17) ^ r(W[t-2],19) ^ (W[t-2] >>> 10);
      W[t] = (W[t-16] + s0 + W[t-7] + s1) | 0;
    }
    let [a,b,c,d,e,f,g,h] = H;
    for (let t = 0; t < 64; t++) {
      const t1 = (h + (r(e,6) ^ r(e,11) ^ r(e,25)) + ((e & f) ^ (~e & g)) + _K256[t] + W[t]) | 0;
      const t2 = ((r(a,2) ^ r(a,13) ^ r(a,22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0]+=a; H[1]+=b; H[2]+=c; H[3]+=d; H[4]+=e; H[5]+=f; H[6]+=g; H[7]+=h;
  }
  const out = new Uint8Array(32), ov = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) ov.setUint32(i * 4, H[i]);
  return out;
}
function _hmac(key, msg) {
  const k = new Uint8Array(64); k.set(key.length > 64 ? _sha256(key) : key);
  const ip = new Uint8Array(64 + msg.length), op = new Uint8Array(96);
  for (let i = 0; i < 64; i++) { ip[i] = k[i] ^ 0x36; op[i] = k[i] ^ 0x5c; }
  ip.set(msg, 64); op.set(_sha256(ip), 64);
  return _sha256(op);
}
function _vaultXor(nonce, data) {
  const out = new Uint8Array(data.length), blk = new Uint8Array(17); blk.set(nonce); blk[0] ^= 0x01;
  for (let o = 0, ctr = 0; o < data.length; o += 32, ctr++) {
    blk[13] = (ctr >>> 24) & 255; blk[14] = (ctr >>> 16) & 255; blk[15] = (ctr >>> 8) & 255; blk[16] = ctr & 255;
    const ks = _hmac(VAULT_KEY, blk);
    for (let i = 0; i < 32 && o + i < data.length; i++) out[o + i] = data[o + i] ^ ks[i];
  }
  return out;
}
const _b64e = (u8) => { let b = ''; for (let i = 0; i < u8.length; i++) b += String.fromCharCode(u8[i]); return btoa(b); };
const _b64d = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
function vaultEncryptStr(plain) {
  if (!plain || !VAULT_KEY) return '';
  try {
    const nonce = crypto.getRandomValues(new Uint8Array(13));
    const ct = _vaultXor(nonce, new TextEncoder().encode(plain));
    const mac = _hmac(VAULT_KEY, new Uint8Array([...nonce, ...ct])).slice(0, 16);
    return 'ENCv2:' + _b64e(new Uint8Array([...nonce, ...mac, ...ct]));
  } catch (e) { return ''; }
}
function vaultDecryptStr(cipher) {
  const c = String(cipher || '');
  if (c.startsWith('ENCv2:')) {
    if (!VAULT_KEY) return '';
    try {
      const raw = _b64d(c.slice(6)), nonce = raw.slice(0, 13), mac = raw.slice(13, 29), ct = raw.slice(29);
      const exp = _hmac(VAULT_KEY, new Uint8Array([...nonce, ...ct]));
      let diff = 0; for (let i = 0; i < 16; i++) diff |= exp[i] ^ mac[i];
      if (diff) return '';
      return new TextDecoder().decode(_vaultXor(nonce, ct));
    } catch (e) { return ''; }
  }
  if (!c.startsWith('ENCv1:')) return c;
  try { // legacy read-only: re-saved as ENCv2 automatically
    const bin = atob(c.slice(6)), keyBytes = new TextEncoder().encode(VAULT_SALT), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) ^ keyBytes[i % keyBytes.length] ^ ((i * 31) & 0xff);
    return new TextDecoder().decode(out);
  } catch (e) { return ''; }
}
// A cipher this device cannot read right now (e.g. vault key briefly unavailable) is kept as-is, never overwritten with ''.
const _lockedCipher = {};
function vdec(cipher, slot) {
  const c = String(cipher || '');
  const d = vaultDecryptStr(c);
  if (!d && c.startsWith('ENCv2:')) _lockedCipher[slot] = c; else delete _lockedCipher[slot];
  return d;
}
function venc(plain, slot) {
  if (plain) { delete _lockedCipher[slot]; return vaultEncryptStr(plain); }
  return _lockedCipher[slot] || '';
}
function initVaultKey() {
  const finish = (k) => { VAULT_KEY = k; VAULT_READY = true; };
  const fallback = () => { // IndexedDB unavailable (rare private modes): per-browser key in localStorage
    try {
      let s = localStorage.getItem('ssiro_vault_dk');
      if (!s) { s = _b64e(crypto.getRandomValues(new Uint8Array(32))); localStorage.setItem('ssiro_vault_dk', s); }
      finish(_b64d(s));
    } catch (e) { finish(crypto.getRandomValues(new Uint8Array(32))); }
  };
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') { fallback(); resolve(); return; }
      const req = indexedDB.open('ssiro_vault_keys', 1);
      req.onupgradeneeded = () => { try { req.result.createObjectStore('k'); } catch (e) {} };
      req.onerror = () => {
        const tries = (initVaultKey._tries = (initVaultKey._tries || 0) + 1);
        if (tries < 4) { setTimeout(() => initVaultKey().then(resolve), 400 * tries); return; }
        fallback(); resolve();
      };
      req.onsuccess = () => {
        try {
          const db = req.result, tx = db.transaction('k', 'readwrite'), st = tx.objectStore('k'), g = st.get('device');
          g.onsuccess = () => {
            let k = g.result instanceof Uint8Array && g.result.length === 32 ? g.result : null;
            if (!k) { k = crypto.getRandomValues(new Uint8Array(32)); st.put(k, 'device'); }
            finish(k);
          };
          tx.oncomplete = () => resolve();
          tx.onerror = () => { if (!VAULT_READY) fallback(); resolve(); };
        } catch (e) { fallback(); resolve(); }
      };
    } catch (e) { fallback(); resolve(); }
  });
}

const __aesKeyCache = { enc: null, dec: new Map(), decPass: new Map() };
async function aesEncryptPayload(plainText, passphrase) {
  if (!window.crypto?.subtle) throw new Error('Web Crypto API not available (requires HTTPS or localhost)');
  const enc = new TextEncoder();
  // v231: the slow key step (100k rounds) runs once per session for the same passphrase; every upload still gets a new random IV
  let ck = __aesKeyCache.enc;
  if (!ck || ck.pass !== passphrase) {
    const salt0 = crypto.getRandomValues(new Uint8Array(16));
    const keyMat0 = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    const key0 = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt0, iterations: 100000, hash: 'SHA-256' }, keyMat0, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    ck = __aesKeyCache.enc = { pass: passphrase, salt: salt0, key: key0 };
  }
  const salt = ck.salt, key = ck.key;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plainText)));
  const combined = new Uint8Array(salt.length + iv.length + cipher.length);
  combined.set(salt, 0);
  combined.set(iv, salt.length);
  combined.set(cipher, salt.length + iv.length);
  const parts = [];
  for (let i = 0; i < combined.length; i += 0x8000) {
    parts.push(String.fromCharCode.apply(null, combined.subarray(i, i + 0x8000)));
  }
  return 'AESv2:' + btoa(parts.join(''));
}

async function aesDecryptPayload(packed, passphrase) {
  if (!window.crypto?.subtle) throw new Error('Web Crypto API not available');
  if (!String(packed).startsWith('AESv2:')) throw new Error('Invalid AESv2 encrypted payload');
  const bin = atob(String(packed).slice(6));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (bytes.length < 30) throw new Error('Corrupted encrypted payload');
  const salt = bytes.slice(0, 16);
  const iv = bytes.slice(16, 28);
  const cipher = bytes.slice(28);
  const enc = new TextEncoder();
  const ckey = passphrase.length + ':' + Array.from(salt).join(',');
  let key = __aesKeyCache.dec.get(ckey);
  if (!key || __aesKeyCache.decPass.get(ckey) !== passphrase) {
    const keyMat = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, keyMat, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    if (__aesKeyCache.dec.size > 8) { __aesKeyCache.dec.clear(); __aesKeyCache.decPass.clear(); }
    __aesKeyCache.dec.set(ckey, key); __aesKeyCache.decPass.set(ckey, passphrase);
  }
  const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return new TextDecoder().decode(plainBuf);
}

function sanitizeImageUrl(url) {
  if (url && typeof url === 'object') return sanitizeImageUrl(url.dataUrl || url.url || url.src || '');
  const u = String(url || '').trim();
  if (!u) return '';
  if (/^data:image\/(png|jpe?g|webp|gif|avif|bmp);base64,/i.test(u)) return u;
  if (/^https?:\/\/[^\s"'<>]+$/i.test(u) || /^blob:[^\s"'<>]+$/i.test(u)) return u;
  return '';
}

function compressImageFile(file, maxSide = 512, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('File read failed'));
    reader.onload = ev => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// Reads JSON out of an AI reply and repairs the usual damage: ```fences, text around it, trailing commas,
// and replies cut off by the token limit (keeps every complete item and closes the brackets).
function repairJsonText(rawText) {
  let s = String(rawText || '').replace(/```(?:json)?/gi, '').trim();
  const start = s.search(/[[{]/);
  if (start < 0) return null;
  s = s.slice(start);
  const tryP = (t) => { try { return JSON.parse(t); } catch (e) { return undefined; } };
  const noTrail = (t) => t.replace(/,(\s*[}\]])/g, '$1');
  repairJsonText.lastCut = false; // true when the text was cut off and had to be closed by hand (its last value may be half-written)
  let v = tryP(s);
  if (v !== undefined) return v;
  const lastClose = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'));
  if (lastClose > 0) {
    v = tryP(s.slice(0, lastClose + 1)); if (v !== undefined) return v;
    v = tryP(noTrail(s.slice(0, lastClose + 1))); if (v !== undefined) return v;
  }
  const stack = [], cuts = [];
  let inStr = false, esc = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') { inStr = true; continue; }
    if (ch === '{' || ch === '[') stack.push(ch === '{' ? '}' : ']');
    else if (ch === '}' || ch === ']') {
      stack.pop();
      if (!stack.length) { v = tryP(noTrail(s.slice(0, i + 1))); if (v !== undefined) return v; }
      else cuts.push([i + 1, stack.slice()]);
    } else if (ch === ',' && stack.length) cuts.push([i, stack.slice()]);
  }
  if (stack.length) repairJsonText.lastCut = true;
  if (stack.length) { // cut off mid-value: close the open string and brackets as they are
    v = tryP(noTrail(s.replace(/,\s*$/, '') + (inStr ? '"' : '')) + stack.slice().reverse().join(''));
    if (v !== undefined) return v;
  }
  for (let k = cuts.length - 1, n = 0; k >= 0 && n < 60; k--, n++) {
    const [pos, st] = cuts[k];
    v = tryP(noTrail(s.slice(0, pos).replace(/,\s*$/, '')) + st.slice().reverse().join(''));
    if (v !== undefined) return v;
  }
  return null;
}

function extractJsonFromAI(rawText) {
  const v = repairJsonText(rawText);
  if (v !== null && typeof v === 'object') return v;
  throw new Error('AI response did not contain valid JSON');
}

async function withButtonLoading(btn, loadingLabel, fn) {
  if (!btn || btn.disabled) return;
  const prevHtml = btn.innerHTML;
  const prevDis = btn.disabled;
  btn.disabled = true;
  btn.textContent = loadingLabel;
  window.__ssiroUserWork = (window.__ssiroUserWork || 0) + 1; // v231: AI and YouTube calls made for this tap are his own work, not background
  try {
    return await fn();
  } finally {
    window.__ssiroUserWork = Math.max(0, (window.__ssiroUserWork || 1) - 1);
    if (document.body.contains(btn)) {
      btn.disabled = prevDis;
      btn.innerHTML = prevHtml;
    }
  }
}

function parseIsoDuration(iso = '') {
  const s = String(iso || '').trim().toUpperCase();
  const colonMatch = s.match(/^(?:(\d+):)?(\d+):(\d{2})$/);
  if (colonMatch) {
    const h = parseInt(colonMatch[1] || '0', 10);
    const min = parseInt(colonMatch[2] || '0', 10);
    const sec = parseInt(colonMatch[3] || '0', 10);
    return { seconds: h * 3600 + min * 60 + sec, formatted: String(iso || '').trim() };
  }
  const normalized = s.startsWith('PT') ? s : (s.startsWith('P') ? s : `PT${s}`);
  const m = normalized.match(/^P(?:\d+D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!m) return { seconds: 0, formatted: s && s !== 'LIVE' ? String(iso || '').trim() : '0:00' };
  const h = parseInt(m[1] || '0', 10);
  const min = parseInt(m[2] || '0', 10);
  const sec = parseInt(m[3] || '0', 10);
  const total = h * 3600 + min * 60 + sec;
  const formatted = h > 0
    ? `${h}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
    : `${min}:${String(sec).padStart(2, '0')}`;
  return { seconds: total, formatted };
}

// YouTube calls during a sync: retry a short-lived failure (network, 429, 5xx, rate limit) instead of silently dropping that page.
// A real "quota used up" or auth error is returned as is, so it never burns more quota.
async function ytFetchRetry(url, init = {}, tries = 3) {
  let last = null;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, init);
      if (r.ok || r.status === 401 || r.status === 404 || r.status === 400) return r;
      if (r.status === 403) {
        const why = await r.clone().text().catch(() => '');
        if (!/rateLimitExceeded|userRateLimitExceeded|backendError/.test(why)) return r; // quotaExceeded / forbidden: don't retry
      } else if (r.status !== 429 && r.status < 500) return r;
      last = r;
    } catch (e) { last = e; }
    if (i < tries - 1) await new Promise(res => setTimeout(res, 700 * Math.pow(2, i) + Math.random() * 300));
  }
  if (last instanceof Response) return last;
  throw last || new Error('Network error');
}
// Run async jobs a few at a time, so a big channel doesn't fire 40 requests at once and get rate limited.
async function ytPool(items, limit, fn) {
  const out = new Array(items.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); }
  }));
  return out;
}

async function fetchPlaylistIdSet(playlistId, headers = {}, apiKey = '') {
  const ids = new Set();
  if (!playlistId) return ids;
  try {
    let pageTok = '';
    for (let pg = 0; pg < 20; pg++) { // same 1000-video reach as the uploads list
      const keyParam = apiKey ? `&key=${encodeURIComponent(apiKey)}` : '';
      const url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${encodeURIComponent(playlistId)}${pageTok ? `&pageToken=${encodeURIComponent(pageTok)}` : ''}${keyParam}`;
      const res = await ytFetchRetry(url, { headers });
      if (!res.ok) break;
      const data = await res.json();
      (data.items || []).forEach(it => {
        const vid = it.snippet?.resourceId?.videoId;
        if (vid) ids.add(vid);
      });
      if (!data.nextPageToken) break;
      pageTok = data.nextPageToken;
    }
  } catch (e) { /* optional playlist */ }
  return ids;
}

function classifyYouTubeVideoType(item, shortsSet = new Set(), liveSet = new Set(), videosSet = new Set()) {
  const dur = parseIsoDuration(item.contentDetails?.duration || '');
  const titleDesc = `${item.snippet?.title || ''} ${item.snippet?.description || ''} ${(item.snippet?.tags || []).join(' ')}`;
  const lbc = String(item.snippet?.liveBroadcastContent || 'none').toLowerCase();
  const isOfficialLongVideo = videosSet.has(item.id);
  const isOfficialShort = shortsSet.has(item.id);
  // Real Live Stream ONLY when actively broadcasting right now (duration === 0, since Premieres have duration > 0)
  // OR listed exclusively in official UULV playlist (never in UULF Videos or UUSH Shorts, and not an upcoming premiere).
  const hasRealLiveSignal = (lbc === 'live' && dur.seconds === 0 && !isOfficialLongVideo && !isOfficialShort)
    || (liveSet.has(item.id) && !isOfficialLongVideo && !isOfficialShort && lbc === 'none');
  if (hasRealLiveSignal) return 'Live';
  // Short: Official UUSH playlist, <=60s, or <=180s when UULF loaded & does NOT include this video (3-min Shorts) or #shorts tag
  if (isOfficialShort) return 'Short';
  if (isOfficialLongVideo) return 'Video';
  if (dur.seconds > 0 && dur.seconds <= 60) return 'Short';
  if (videosSet.size > 0 && !liveSet.has(item.id) && dur.seconds > 0 && dur.seconds <= 180) return 'Short';
  if (dur.seconds > 0 && dur.seconds <= 180 && /#shorts?\b/i.test(titleDesc)) return 'Short';
  return 'Video';
}

function normalizeCachedVideos(videos = [], channelTypeVersion = 0) {
  const mapped = (videos || []).filter(vid => !isPhantomVideo(vid)).map(vid => {
    const dur = parseIsoDuration(vid.duration || '');
    const ver = Number(vid.typeVerified || channelTypeVersion || 0);
    let fixedType = vid.type || 'Video';
    if (ver < 4) {
      // Remove legacy/unverified 'Live' falsified on Premieres or upcoming uploads before v4 UULV verification
      if (fixedType === 'Live' || fixedType === 'Live Stream') {
        fixedType = (dur.seconds > 0 && dur.seconds <= 60) ? 'Short' : 'Video';
      }
      const titleDesc = `${vid.title || ''} ${vid.description || ''} ${(vid.tags || []).join(' ')}`;
      if (dur.seconds > 0 && dur.seconds <= 60) fixedType = 'Short';
      else if (dur.seconds > 0 && dur.seconds <= 180 && /#shorts?\b/i.test(titleDesc)) fixedType = 'Short';
    }
    const isDemoVid = String(vid.id || '').startsWith('vid_');
    const cleanRetentionCurve = isDemoVid ? vid.retentionCurve : (vid.retentionCurveReal && Array.isArray(vid.retentionCurve) ? vid.retentionCurve : []);
    const cleanRetentionLabels = isDemoVid ? vid.retentionLabels : (vid.retentionCurveReal && Array.isArray(vid.retentionLabels) ? vid.retentionLabels : []);
    const cleanCtr = (!isDemoVid && vid.ctrEstimated && Number(vid.ctr) === 4.5) ? 0 : (vid.ctr || 0);
    const cleanAvgRet = (!isDemoVid && !vid.retentionReal && Number(vid.avgRetention) === 45) ? 0 : (vid.avgRetention || 0);
    const verifiedLive = ver >= 4 && (fixedType === 'Live' || fixedType === 'Live Stream') && vid.liveConfirmed === true;
    const cleanType = verifiedLive ? 'Live' : ((fixedType === 'Live' || fixedType === 'Live Stream') ? 'Video' : fixedType);
    return {
      ...vid,
      clips: Array.isArray(vid.clips) ? vid.clips : [],
      duration: dur.formatted,
      type: cleanType,
      isLive: verifiedLive,
      liveConfirmed: verifiedLive,
      ctr: cleanCtr,
      avgRetention: cleanAvgRet,
      retentionCurve: cleanRetentionCurve,
      retentionLabels: cleanRetentionLabels
    };
  });
  return typeof hydrateVideosWithFixHistory === 'function' ? hydrateVideosWithFixHistory(mapped) : mapped;
}

function openVaultIdb() {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') { resolve(null); return; }
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        try {
          if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE);
        } catch (e) {}
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  });
}

async function idbWriteSnapshot(payloadObj) {
  const db = await openVaultIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put({ ts: Date.now(), data: payloadObj }, STORAGE_KEY);
      tx.oncomplete = () => { try { db.close(); } catch (e) {} resolve(true); };
      tx.onerror = tx.onabort = () => { try { db.close(); } catch (e) {} resolve(false); };
    } catch (e) { try { db.close(); } catch (e2) {} resolve(false); }
  });
}

async function idbReadSnapshot() {
  const db = await openVaultIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(STORAGE_KEY);
      req.onsuccess = () => resolve(req.result?.data || null);
      req.onerror = () => resolve(null);
      tx.oncomplete = tx.onerror = tx.onabort = () => { try { db.close(); } catch (e) {} };
    } catch (e) { try { db.close(); } catch (e2) {} resolve(null); }
  });
}

// small key/value helpers in the same IndexedDB store (v231: the last synced copy, for item-by-item merging)
async function idbPutKey(key, value) {
  const db = await openVaultIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => { try { db.close(); } catch (e) {} resolve(true); };
      tx.onerror = tx.onabort = () => { try { db.close(); } catch (e) {} resolve(false); };
    } catch (e) { try { db.close(); } catch (e2) {} resolve(false); }
  });
}
async function idbGetKey(key) {
  const db = await openVaultIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
      tx.oncomplete = tx.onerror = tx.onabort = () => { try { db.close(); } catch (e) {} };
    } catch (e) { try { db.close(); } catch (e2) {} resolve(null); }
  });
}
async function idbClearSnapshot() {
  const db = await openVaultIdb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(STORAGE_KEY);
    tx.oncomplete = tx.onerror = tx.onabort = () => { try { db.close(); } catch (e) {} };
  } catch (e) { try { db.close(); } catch (e2) {} }
}

function applySavedStateObj(saved) {
  if (!saved || typeof saved !== 'object') return;
  if (saved.providers && Array.isArray(saved.providers)) {
    state.providers = AI_PROVIDERS_CATALOG.map(cat => {
      const match = saved.providers.find(x => x.id === cat.id);
      const safeModel = aiModelAlive(match?.model) ? match.model : cat.model; // a working discovered model is kept across reloads
      const decKey = vdec(match?.apiKey || '', `prov_${cat.id}`);
      return match ? { ...cat, apiKey: decKey, model: safeModel, enabled: match.enabled !== false, status: decKey ? (['ok', 'warn', 'limit', 'offline'].includes(match.status) ? match.status : 'ready') : 'idle', testedAt: Number(match.testedAt) || 0, ms: Number(match.ms) || 0, err: match.err && typeof match.err === 'object' ? { status: Number(match.err.status) || 0, msg: String(match.err.msg || '').slice(0, 160), code: String(match.err.code || '') || undefined } : null } : { ...cat, apiKey: '', enabled: true, status: 'idle' };
    });
  }
  if (typeof saved.autopilot === 'boolean') state.autopilot = saved.autopilot;
  if (saved.dailySafeCap) state.dailySafeCap = saved.dailySafeCap;
  if (saved.scheduleHours) state.scheduleHours = saved.scheduleHours;
  if (saved.oauth) {
    const decTok = vaultDecryptStr(saved.oauth.accessToken || '');
    const expAt = Number(saved.oauth.tokenExpiresAt || 0);
    const tokValid = Boolean(decTok && (!expAt || Date.now() < expAt - 20000));
    state.oauth = {
      ...state.oauth,
      ...saved.oauth,
      clientId: vdec(saved.oauth.clientId || '', 'oa_cid') || DEFAULT_OAUTH_CLIENT_ID || (window.ssiroPubCid ? window.ssiroPubCid() : ''),
      ytApiKey: vdec(saved.oauth.ytApiKey || '', 'oa_ytk'),
      clientSecret: vdec(saved.oauth.clientSecret || '', 'oa_sec'),
      refreshToken: vdec(saved.oauth.refreshToken || '', 'oa_rt'),
      accessToken: tokValid ? decTok : '',
      tokenExpiresAt: tokValid ? expAt : 0,
      loggedIn: Boolean(saved.oauth.loggedIn || tokValid || saved.oauth.refreshToken),
      connected: tokValid
    };
  }
  if (saved.theme) state.theme = saved.theme;
  if (saved.customLogo) state.customLogo = sanitizeImageUrl(saved.customLogo) || state.customLogo || null;
  if (saved.hostPhoto) state.thumbLab.hostPhoto = sanitizeImageUrl(saved.hostPhoto) || state.thumbLab.hostPhoto || null;
  if (Array.isArray(saved.hostBank) && saved.hostBank.length) state.thumbLab.hostBank = saved.hostBank.filter(b => b && sanitizeImageUrl(b.dataUrl)).slice(0, MEDIA_BANK_MAX);
  if (Array.isArray(saved.chatMessages) && saved.chatMessages.length) state.chatMessages = saved.chatMessages.slice(-30);
  if (typeof saved.scriptTopic === 'string') state.scriptTopic = saved.scriptTopic;
  if (typeof saved.scriptResult === 'string') state.scriptResult = saved.scriptResult;
  if (typeof saved.radarQuery === 'string') state.radarQuery = saved.radarQuery;
  if (Array.isArray(saved.radarResults)) state.radarResults = saved.radarResults;
  if (Array.isArray(saved.competitors)) state.competitors = saved.competitors.slice(0, 8);
  if (Array.isArray(saved.posterHistory)) state.posterHistory = saved.posterHistory.slice(-60);
  if (saved.posterIdeas && typeof saved.posterIdeas === 'object' && !Array.isArray(saved.posterIdeas)) state.posterIdeas = Object.fromEntries(Object.entries(saved.posterIdeas).slice(-12));
  if (Array.isArray(saved.thumbConceptLog)) state.thumbConceptLog = saved.thumbConceptLog.slice(-150);
  if (Array.isArray(saved.thumbFeedback)) state.thumbFeedback = saved.thumbFeedback.slice(-80);
  if (Array.isArray(saved.evidence)) state.evidence = saved.evidence.slice(0, 3000);
  if (Array.isArray(saved.evidenceScanned)) state.evidenceScanned = saved.evidenceScanned.slice(-3000);
  if (Array.isArray(saved.planner)) state.planner = saved.planner.slice(0, 300);
  if (saved.uploadPilot && typeof saved.uploadPilot === 'object') state.uploadPilot = saved.uploadPilot;
  if (saved.channelKits && typeof saved.channelKits === 'object') state.channelKits = saved.channelKits;
  if (saved.uiLayout && typeof saved.uiLayout === 'object') state.uiLayout = saved.uiLayout;
  if (saved.manager && typeof saved.manager === 'object') state.manager = { ...saved.manager, notes: Array.isArray(saved.manager.notes) ? saved.manager.notes.slice(-40) : [] };
  if (Array.isArray(saved.ideaBank)) state.ideaBank = saved.ideaBank.slice(0, 300);
  if (Array.isArray(saved.compVideos)) state.compVideos = saved.compVideos.slice(0, 60);
  if (saved.compScannedAt) state.compScannedAt = saved.compScannedAt;
  if (saved.videoXray && typeof saved.videoXray === 'object') state.videoXray = saved.videoXray;
  if (saved.scriptBp && typeof saved.scriptBp === 'object') state.scriptBp = saved.scriptBp;
  if (saved.repurposeMode) state.repurposeMode = saved.repurposeMode;
  if (saved.repurposeTone) state.repurposeTone = saved.repurposeTone;
  if (typeof saved.repurposeFocus === 'string') state.repurposeFocus = saved.repurposeFocus;
  if (saved.repurposePosted && typeof saved.repurposePosted === 'object') state.repurposePosted = saved.repurposePosted;
  if (saved.repurposeResult) state.repurposeResult = saved.repurposeResult;
  if (saved.fixHistory && typeof saved.fixHistory === 'object') {
    const cleanHist = {};
    Object.entries(saved.fixHistory).forEach(([vidId, rec]) => {
      if (!rec || rec.liveVerified !== true) return;
      const isNoOp = String(rec.afterTitle || '').trim() === String(rec.videoTitle || '').trim()
        && !String(rec.fixType || '').includes('Thumbnail')
        && Number(rec.beforeHealth || 0) === Number(rec.afterHealth || 0);
      if (isNoOp && !Array.isArray(rec.changes)) return;
      cleanHist[vidId] = rec;
    });
    state.fixHistory = cleanHist;
  }
  if (saved.videoStats && typeof saved.videoStats === 'object') state.videoStats = saved.videoStats;
  if (saved.lastImpactTrackAt) state.lastImpactTrackAt = Number(saved.lastImpactTrackAt) || 0;
  if (saved.ctrIsPct) state.ctrIsPct = true; // YouTube CTR seen in percent once: never treat it as a fraction again
  if (saved.impactTrackLog && typeof saved.impactTrackLog === 'object') state.impactTrackLog = saved.impactTrackLog;
  if (saved.brandKit && typeof saved.brandKit === 'object') state.brandKit = saved.brandKit;
  if (Array.isArray(saved.refNiches)) state.refNiches = saved.refNiches;
  if (Array.isArray(saved.refDismissed)) state.refDismissed = saved.refDismissed;
  if (typeof saved.refAutoCollect === 'boolean') state.refAutoCollect = saved.refAutoCollect;
  if (saved.refAutoAt) state.refAutoAt = Number(saved.refAutoAt) || 0;
  if (typeof saved.refNicheQuery === 'string') state.refNicheQuery = saved.refNicheQuery;
  if (saved.commentBrain && typeof saved.commentBrain === 'object') { state.commentBrain = { ...saved.commentBrain, wa: { ...(saved.commentBrain.wa || {}), key: vdec(saved.commentBrain.wa?.key || '', 'cb_wa') } }; }
  if (saved.repliedComments && typeof saved.repliedComments === 'object') state.repliedComments = { ...state.repliedComments, ...saved.repliedComments };
  if (saved.commentScope) state.commentScope = saved.commentScope;
  if (saved.revenueNiche) state.revenueNiche = saved.revenueNiche;
  if (saved.revenueCurrency) state.revenueCurrency = saved.revenueCurrency;
  if (saved.clipperLab && typeof saved.clipperLab === 'object') {
    state.clipperLab = { ...state.clipperLab, ...saved.clipperLab, localVideoUrl: null, localVideoName: '', previewRange: null };
  }
  if (typeof saved.autoClean === 'boolean') state.autoClean = saved.autoClean;
  if (saved.lastAutoCleanAt) state.lastAutoCleanAt = saved.lastAutoCleanAt;
  if (saved.thumbLabMeta && typeof saved.thumbLabMeta === 'object') {
    state.thumbLab = {
      ...state.thumbLab,
      ...saved.thumbLabMeta,
      pixabayKey: vdec(saved.thumbLabMeta.pixabayKey || '', 'tl_pixabay'),
      pexelsKey: vdec(saved.thumbLabMeta.pexelsKey || '', 'tl_pexels'),
      debatePhotoMode: saved.thumbLabMeta.debatePhotoMode || state.thumbLab.debatePhotoMode, // '' = keep the app default
      wikiDataUrlCache: state.thumbLab.wikiDataUrlCache || {}
    };
    if (!saved.thumbLabMeta.textModeSet || !saved.thumbLabMeta.textModeV224) { state.thumbLab.textMode = 'ai'; state.thumbLab.textModeV224 = true; } // v224 (once for everyone): the image AI writes the headline with full typography (the phone share path never brings the image back for a real-font overlay)
  }
  if (saved.ssiroSmartMeta && typeof saved.ssiroSmartMeta === 'object') {
    state.ssiroSmart = { ...state.ssiroSmart, ...saved.ssiroSmartMeta, running: false, botToken: Date.now() < (Number(saved.ssiroSmartMeta.botTokenExp) || 0) ? vdec(saved.ssiroSmartMeta.botToken || '', 'bot_at') : '', botTokenExp: Number(saved.ssiroSmartMeta.botTokenExp) || 0, botRefreshToken: vdec(saved.ssiroSmartMeta.botRefreshToken || '', 'bot_rt') };
    try { if (state.ssiroSmart.quotaDay !== new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' })) { state.ssiroSmart.quotaDay = ''; state.ssiroSmart.quotaUsed = 0; } } catch (e) {} // a past day's live quota never carries over
  }
  if (saved.pcEngineUrl) state.pcEngine.url = saved.pcEngineUrl;
  if (Array.isArray(saved.savedChannels) && saved.savedChannels.length) {
    state.savedChannels = saved.savedChannels.map(ch => {
      const decChTok = vaultDecryptStr(ch.accessToken || '');
      const chExp = Number(ch.tokenExpiresAt || 0);
      const chTokValid = Boolean(decChTok && (!chExp || Date.now() < chExp - 20000));
      return { ...ch, accessToken: chTokValid ? decChTok : '', tokenExpiresAt: chTokValid ? chExp : 0, refreshToken: vdec(ch.refreshToken || '', `ch_rt_${ch.id}`) };
    });
    state.selectedChannel = saved.selectedChannel || saved.savedChannels[0].id;
    const activeCh = state.savedChannels.find(x => x.id === state.selectedChannel) || state.savedChannels[0];
    if (activeCh) {
      // Each channel keeps its own Google login. Older saves had one login for the active channel only.
      if (activeCh.refreshToken) state.oauth.refreshToken = activeCh.refreshToken;
      else if (state.oauth.refreshToken && !state.savedChannels.some(c => c.refreshToken === state.oauth.refreshToken)) activeCh.refreshToken = state.oauth.refreshToken;
      state.videos = hydrateVideosWithFixHistory(normalizeCachedVideos(activeCh.videos || [], activeCh.typeVerified || 0));
      state.selectedVideoId = state.videos[0]?.id || null;
      state.oauth.channelTitle = activeCh.title || '';
      if (activeCh.accessToken && !state.oauth.accessToken) {
        state.oauth.accessToken = activeCh.accessToken;
        state.oauth.tokenExpiresAt = activeCh.tokenExpiresAt || 0;
        state.oauth.connected = true;
        state.oauth.loggedIn = true;
      }
    }
  }
}

function loadState() {
  try {
    // 1. Read full localStorage state (channels & videos)
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) applySavedStateObj(JSON.parse(raw));
    // 2. Read isolated Media cache (hostPhoto / customLogo) so large PNGs never block keys/channels
    const rawMedia = localStorage.getItem(MEDIA_STORAGE_KEY);
    if (rawMedia) applySavedStateObj(JSON.parse(rawMedia));
    // 3. Core Vault LAST (keys, OAuth, fixHistory, repliedComments): it is saved first, so it is never older than
    //    the main copy, whose write can fail on a full quota and leave stale keys behind.
    const rawCore = localStorage.getItem(CORE_STORAGE_KEY);
    if (rawCore) {
      const core = JSON.parse(rawCore);
      applySavedStateObj(core);
      // core has no channel list: keep the open channel's login consistent with it
      const ac = (state.savedChannels || []).find(x => x.id === state.selectedChannel);
      if (ac) {
        if (core.selectedChannel === ac.id) { if (state.oauth.refreshToken) ac.refreshToken = state.oauth.refreshToken; }
        else {
          state.oauth.refreshToken = ac.refreshToken || '';
          state.oauth.channelTitle = ac.title || '';
          state.oauth.accessToken = ac.accessToken || '';
          state.oauth.tokenExpiresAt = ac.accessToken ? (ac.tokenExpiresAt || 0) : 0;
          state.oauth.connected = Boolean(ac.accessToken);
        }
        if (ac.accessToken && !state.oauth.accessToken) {
          state.oauth.accessToken = ac.accessToken;
          state.oauth.tokenExpiresAt = ac.tokenExpiresAt || 0;
          state.oauth.connected = true;
          state.oauth.loggedIn = true;
        }
      }
    }
    try {
      const sesPin = sessionStorage.getItem('ssiro_pc_pin') || vdec(localStorage.getItem('ssiro_pc_pin_e') || '', 'pcpin');
      if (sesPin) state.pcEngine.pin = sesPin;
    } catch (e) {}
  } catch (e) { /* sandbox-safe fallback */ }
}

async function restoreFromIndexedDbIfNeeded() {
  try {
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
    const idbData = await idbReadSnapshot();
    if (!idbData) return;
    const curKeys = state.providers.filter(p => (p.apiKey || '').trim().length > 6).length;
    const idbKeys = (idbData.providers || []).filter(p => vaultDecryptStr(p.apiKey || '').trim().length > 6).length;
    const needChannels = (!state.savedChannels || state.savedChannels.length === 0) && (idbData.savedChannels || []).length > 0;
    const needKeys = curKeys === 0 && idbKeys > 0;
    const needOauth = Boolean(idbData.oauth?.clientId) && (!state.oauth.clientId || (!state.oauth.refreshToken && Boolean(idbData.oauth?.refreshToken)));
    const needMedia = (!state.thumbLab.hostPhoto && Boolean(idbData.hostPhoto)) || (!state.customLogo && Boolean(idbData.customLogo));
    const needHist = Object.keys(state.fixHistory || {}).length === 0 && Object.keys(idbData.fixHistory || {}).length > 0;
    const idbHasFullerDesc = (idbData.savedChannels || []).some(ic => {
      const sc = (state.savedChannels || []).find(x => x.id === ic.id);
      return sc && (ic.videos || []).some(iv => {
        const sv = (sc.videos || []).find(v => v.id === iv.id);
        return sv && String(iv.description || '').length > String(sv.description || '').length + 40;
      });
    });
    if (needChannels || needKeys || needOauth || needMedia || needHist || idbHasFullerDesc) {
      applySavedStateObj(idbData);
      if (needChannels || needKeys || needOauth || needMedia || needHist) saveState();
      renderAll();
      if (needChannels || needKeys) showToast('📱 Phone Vault restored safely from IndexedDB backup!');
    }
  } catch (e) {}
}

function buildCompactVideoForStorage(vid, descLimit = 5000) {
  const defTx = 'Paste video transcript here for AI timestamp clipping...';
  const sameOptDesc = !vid.optimizedDescription || vid.optimizedDescription === vid.description;
  const out = {
    id: vid.id,
    channelId: vid.channelId,
    categoryId: vid.categoryId,
    defaultLanguage: vid.defaultLanguage,
    defaultAudioLanguage: vid.defaultAudioLanguage,
    thumbUrl: lightThumbUrl(vid),
    isLive: vid.isLive,
    liveConfirmed: vid.liveConfirmed,
    typeVerified: vid.typeVerified,
    title: vid.title,
    optimizedTitle: vid.optimizedTitle,
    aiSuggestedTitle: vid.aiSuggestedTitle || '',
    description: String(vid.description || '').slice(0, descLimit),
    tags: (vid.tags || []).slice(0, 15),
    optimizedTags: (vid.optimizedTags || []).slice(0, 15),
    views: vid.views,
    likes: vid.likes,
    commentCount: vid.commentCount,
    ctr: vid.ctr,
    ctrEstimated: vid.ctrEstimated,
    avgRetention: vid.avgRetention,
    retentionReal: Boolean(vid.retentionReal),
    retentionCurveReal: Boolean(vid.retentionCurveReal),
    publishedAt: vid.publishedAt,
    duration: vid.duration,
    type: vid.type,
    healthScore: vid.healthScore,
    status: vid.status,
    issues: (vid.issues || []).slice(0, 4),
    applied: vid.applied,
    lastEditedAt: vid.lastEditedAt
  };
  if (Array.isArray(vid.clips) && vid.clips.length) out.clips = vid.clips.slice(0, 40).map(c => ({ ...c, bleeps: (c.bleeps || []).slice(0, 20) }));
  if (!sameOptDesc) out.optimizedDescription = String(vid.optimizedDescription).slice(0, descLimit);
  if (vid.retentionCurveReal && Array.isArray(vid.retentionCurve) && vid.retentionCurve.length) {
    out.retentionCurve = vid.retentionCurve;
    out.retentionLabels = vid.retentionLabels || [];
  }
  if (vid.transcript && vid.transcript !== defTx) out.transcript = String(vid.transcript).slice(0, 1200);
  return out;
}

// ===== CLOUD SYNC (Google Drive appDataFolder): same Google account → same data on phone & PC. Keys/tokens never synced. =====
const SYNC_KEYS = ['evidence', 'evidenceScanned', 'planner', 'ideaBank', 'competitors', 'compVideos', 'compScannedAt', 'videoXray', 'radarQuery', 'radarResults', 'refNiches', 'refDismissed', 'refNicheQuery', 'brandKit', 'fixHistory', 'scriptTopic', 'scriptResult', 'scriptBp', 'repurposeResult', 'repurposePosted', 'revenueNiche', 'revenueCurrency', 'repliedComments', 'channelDescKit', 'channelKits', 'posterHistory', 'posterIdeas', 'thumbConceptLog', 'thumbFeedback', 'uiLayout', 'manager'];
const SYNC_FILE = 'ssiro_sync.json', SYNC_META_KEY = 'ssiro_sync_meta';
// One short, human message per problem; the same message is logged at most once per 30 min (no red spam on the dashboard)
function syncLog(prefix, e) {
  const raw = String(e?.message || e || ''); let m = raw.slice(0, 80);
  if (/invalid_grant|sync token|no-sync-account|authBad/.test(raw)) { m = 'Sync login expired — tap Reconnect (Google test-mode logins last 7 days)'; SYNC.authBad = true; SYNC.badAt = Date.now(); }
  else if (/drive 40[13]/.test(raw)) m = 'Drive access denied — reconnect Sync, and enable Google Drive API';
  else if (/Failed to fetch|NetworkError|Load failed/i.test(raw)) m = 'Offline — will retry';
  else if (/operation|decrypt|OperationError/i.test(raw)) m = 'Open the app once on your PC to upgrade sync';
  const key = prefix + m, now = Date.now();
  if (!(SYNC.lastLogKey === key && now - (SYNC.lastLogAt || 0) < 30 * 60000)) { SYNC.lastLogKey = key; SYNC.lastLogAt = now; addLog?.('Cloud Sync', prefix + m, /Offline/.test(m) ? 'ink' : 'amber'); }
  return m;
}
const SYNC = { blocked: false, busy: false, ready: false, timer: null, warned: false, applying: false };
// v226: SYNC_KEYS above were only a part of the app. These parts carry every other section's data and
// settings (and the screen you were on), so phone and PC show the same thing. Keys, tokens and
// device-only things (folders on the PC, quota counters, photo files) stay on each device.
// v231: the light/dark theme stays on each device (a dark PC no longer turns the phone dark)
const SYNC_STATE_EXTRA = ['autopilot', 'dailySafeCap', 'scheduleHours', 'repurposeMode', 'repurposeTone', 'repurposeFocus', 'commentScope', 'autoClean', 'uploadPilot', 'refAutoCollect', 'chatMessages'];
// Section settings that live in their own localStorage keys
// v231: which help boxes are open and which sub-tab is shown stay on each device (they made every tap upload the whole sync file)
const SYNC_LS_KEYS = ['ssiro_clipstudio', 'ssiro_rev_v1', 'ssiro_mgr_kb', 'ssiro_ui_lang', 'ssiro_plm_cfg'];
const SYNC_TL_SKIP = /^(pixabayKey|pexelsKey|lastWorkAt|selectedWikiUrls|photoMeta|photoRoles)$/;
const syncIsData = (u) => /^data:|^blob:/.test(String(u || ''));
const syncObj = (v) => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
const SYNC_DEV_KEY = 'ssiro_dev_id', SYNC_PLACE_KEY = 'ssiro_place';
const syncDevId = () => { try { let d = localStorage.getItem(SYNC_DEV_KEY); if (!d) { d = Math.random().toString(36).slice(2, 10); localStorage.setItem(SYNC_DEV_KEY, d); } return d; } catch (e) { return 'dev'; } };
const syncPlace = () => { try { return JSON.parse(localStorage.getItem(SYNC_PLACE_KEY)) || {}; } catch (e) { return {}; } };
// Called when you open a section: the other device can open the same one.
function syncNotePlace(tab) {
  if (!tab || SYNC.applying) return;
  const p = syncPlace(); if (p.tab === tab) return;
  try { localStorage.setItem(SYNC_PLACE_KEY, JSON.stringify({ tab, at: Date.now(), dev: syncDevId() })); } catch (e) {}
  try { cloudSyncMarkDirty(); } catch (e) {}
}
const SYNC_HOLD = { edits: {} }; // video edits for channels/videos this device hasn't loaded yet (kept, never dropped)
// v231: the held edits are kept on the device too, so a reload never loses them (and the next push never wipes them in the cloud)
try { SYNC_HOLD.edits = JSON.parse(localStorage.getItem('ssiro_sync_hold') || '{}') || {}; } catch (e) { SYNC_HOLD.edits = {}; }
function syncHoldSave() { try { localStorage.setItem('ssiro_sync_hold', JSON.stringify(SYNC_HOLD.edits)); } catch (e) {} }
// held edits whose video has now arrived on this device are put on it (his draft on this device wins over an older held one)
function syncHoldApply() {
  let n = 0;
  (state.savedChannels || []).forEach(ch => {
    const held = SYNC_HOLD.edits[ch.id]; if (!held) return;
    (ch.videos || []).forEach(v => {
      const e = held[v.id]; if (!e) return;
      if (!(v.lastEditedAt && syncStamp({ at: v.lastEditedAt }) > syncStamp({ at: e.lastEditedAt }))) Object.assign(v, e);
      delete held[v.id]; n++;
    });
    if (!Object.keys(held).length) delete SYNC_HOLD.edits[ch.id];
  });
  if (n) syncHoldSave();
  return n;
}
const SYNC_VID_FIELDS = ['optimizedTitle', 'optimizedDescription', 'optimizedTags', 'aiSuggestedTitle', 'status', 'issues', 'applied', 'lastEditedAt', 'clips', 'transcript'];
const SYNC_PARTS = {
  // Thumbnail Lab choices (title, style, font, format…). Web photo picks travel; photo files from your PDF stay on the device that has them.
  tl: {
    get() {
      const t = state.thumbLab || {}, o = {};
      let core = {}; try { core = JSON.parse(localStorage.getItem(CORE_STORAGE_KEY) || '{}').thumbLabMeta || {}; } catch (e) {}
      Object.keys(core).forEach(k => { if (!SYNC_TL_SKIP.test(k) && t[k] !== undefined) o[k] = t[k]; });
      ['manualTitle', 'selectedFont', 'formatId', 'subStyleId', 'intent', 'mood', 'lineMode', 'sizeRatio', 'refId', 'inputMode', 'textMode'].forEach(k => { if (t[k] !== undefined) o[k] = t[k]; });
      if (typeof o.manualTitle === 'string') o.manualTitle = o.manualTitle.slice(0, 220);
      const urls = (t.selectedWikiUrls || []).filter(u => !syncIsData(u)).slice(0, 7);
      o.selectedWikiUrls = urls;
      o.photoMeta = Object.fromEntries(Object.entries(syncObj(t.photoMeta)).filter(([u]) => urls.includes(u)));
      o.photoRoles = Object.fromEntries(Object.entries(syncObj(t.photoRoles)).filter(([u]) => !syncIsData(u)));
      return o;
    },
    set(v) {
      v = syncObj(v); const t = state.thumbLab;
      Object.entries(v).forEach(([k, x]) => { if (!SYNC_TL_SKIP.test(k)) t[k] = x; });
      const mine = (t.selectedWikiUrls || []).filter(syncIsData);
      t.selectedWikiUrls = [...(v.selectedWikiUrls || []), ...mine].slice(0, 7);
      t.photoMeta = { ...Object.fromEntries(Object.entries(syncObj(t.photoMeta)).filter(([u]) => syncIsData(u))), ...syncObj(v.photoMeta) };
      t.photoRoles = { ...Object.fromEntries(Object.entries(syncObj(t.photoRoles)).filter(([u]) => syncIsData(u))), ...syncObj(v.photoRoles) };
    }
  },
  // SSIRO Smart (removed in v272): its saved settings still travel, so neither device loses them
  ss: {
    get() { const s = state.ssiroSmart || {}; const o = {}; ['botName', 'channelKnowledge', 'quickText', 'promoText', 'liveMins', 'autoEndMins', 'quotaBudget', 'autoBanOnRepeat', 'cooldownSec', 'voiceListen'].forEach(k => { if (s[k] !== undefined) o[k] = s[k]; }); return o; },
    set(v) { Object.assign(state.ssiroSmart, syncObj(v)); }
  },
  // Clip Lab settings — the output folder is a path on one PC, so it stays there
  cl: {
    get() { const c = state.clipperLab || {}, o = {}; ['platform', 'sourceUrl', 'clipFormat', 'compressTargetMb', 'voicePolish', 'watermarkText', 'burnCaptions', 'fadeEdges', 'studioTimestamps', 'smartBleep', 'autoRecommendStyle', 'selectedSkills'].forEach(k => { if (c[k] !== undefined) o[k] = c[k]; }); return o; },
    set(v) { Object.assign(state.clipperLab, syncObj(v)); }
  },
  // WhatsApp alert settings (wa) + the saved work of Comment Monitor (removed in v272) — the WhatsApp key stays on the device
  cb: {
    get() { const b = state.commentBrain; if (!b || typeof b !== 'object') return null; return { ...b, people: Object.fromEntries(Object.entries(syncObj(b.people)).slice(-300)), wa: { ...syncObj(b.wa), key: '' } }; },
    set(v) { if (!v || typeof v !== 'object') return; const key = state.commentBrain?.wa?.key || ''; state.commentBrain = { ...v, wa: { ...syncObj(v.wa), key } }; }
  },
  // Your edits on your own videos (new title, description, tags, fix status, clips)
  ve: {
    get() {
      const o = {};
      try { syncHoldApply(); } catch (e) {}
      (state.savedChannels || []).forEach(ch => {
        const m = {};
        (ch.videos || []).forEach(v => {
          if (!v?.id) return;
          // v231: only real work counts (a draft, a pushed fix, clips) — a health label alone made every video "edited"
          const edited = v.applied || v.lastEditedAt || (v.optimizedTitle && v.optimizedTitle !== v.title) || (v.optimizedDescription && v.optimizedDescription !== v.description)
            || (v.optimizedTags?.length && JSON.stringify(v.optimizedTags) !== JSON.stringify(v.tags || [])) || v.aiSuggestedTitle || (v.clips && v.clips.length);
          if (!edited) return;
          const e = {}; SYNC_VID_FIELDS.forEach(k => { if (v[k] !== undefined) e[k] = v[k]; });
          if (e.optimizedDescription === v.description) delete e.optimizedDescription;
          if (typeof e.optimizedDescription === 'string') e.optimizedDescription = e.optimizedDescription.slice(0, 5000);
          if (typeof e.transcript === 'string') e.transcript = e.transcript.slice(0, 1200);
          if (Array.isArray(e.clips)) e.clips = e.clips.slice(0, 40);
          m[v.id] = e;
        });
        const held = SYNC_HOLD.edits[ch.id] || {};
        Object.keys(held).forEach(id => { if (!m[id] && !(ch.videos || []).some(v => v.id === id)) m[id] = held[id]; });
        // newest work first, so the latest drafts are always the ones that travel
        if (Object.keys(m).length) o[ch.id] = Object.fromEntries(Object.entries(m).sort((x, y) => syncStamp({ at: y[1].lastEditedAt }) - syncStamp({ at: x[1].lastEditedAt })).slice(0, 200));
      });
      Object.keys(SYNC_HOLD.edits).forEach(cid => { if (!o[cid] && !(state.savedChannels || []).some(c => c.id === cid)) o[cid] = SYNC_HOLD.edits[cid]; });
      return o;
    },
    set(v) {
      v = syncObj(v);
      let holdChanged = false;
      Object.entries(v).forEach(([cid, vids]) => {
        const ch = (state.savedChannels || []).find(c => c.id === cid);
        Object.entries(syncObj(vids)).forEach(([id, e]) => {
          const vid = ch && (ch.videos || []).find(x => x.id === id);
          if (vid) Object.assign(vid, e);
          else { (SYNC_HOLD.edits[cid] = SYNC_HOLD.edits[cid] || {})[id] = e; holdChanged = true; }
        });
      });
      if (holdChanged) syncHoldSave();
      // keep the selected channel's working copy in step
      try { const cur = (state.savedChannels || []).find(c => c.id === state.selectedChannel); if (cur && Array.isArray(state.videos) && state.videos !== cur.videos) state.videos.forEach(x => { const e = syncObj(v[cur.id])[x.id]; if (e) Object.assign(x, e); }); } catch (e) {}
    }
  },
  // Section settings kept in their own storage keys
  ls: {
    get() { const o = {}; SYNC_LS_KEYS.forEach(k => { try { const x = localStorage.getItem(k); if (x != null && x.length < 200000) o[k] = x; } catch (e) {} }); return o; },
    set(v) {
      v = syncObj(v);
      Object.entries(v).forEach(([k, x]) => {
        if (!SYNC_LS_KEYS.includes(k) || typeof x !== 'string') return;
        let cur = null; try { cur = localStorage.getItem(k); } catch (e) {}
        if (cur === x) return;
        if (k === 'ssiro_clipstudio') { // the save folder is a path on one PC
          try { const mine = JSON.parse(cur || '{}'), o = JSON.parse(x); o.outDir = mine.outDir || ''; o.outFolder = mine.outFolder || ''; x = JSON.stringify(o); } catch (e) {}
        }
        try { localStorage.setItem(k, x); } catch (e) {}
        syncRefreshLs(k, x);
      });
    }
  },
  // v239: Playlist Manager brain (topics, which playlist each video belongs to, new-upload log) — the same on phone and PC
  plb: {
    get() { try { const o = JSON.parse(localStorage.getItem(PLB_KEY) || 'null'); return o && typeof o === 'object' && Object.keys(o).length ? o : null; } catch (e) { return null; } },
    set(v) {
      if (!v || typeof v !== 'object') return;
      let cur = null; try { cur = JSON.parse(localStorage.getItem(PLB_KEY) || 'null'); } catch (e) {}
      const out = plbMerge(cur, v);
      try { localStorage.setItem(PLB_KEY, JSON.stringify(out)); } catch (e) {}
      try { window.SSIRO_PLM && SSIRO_PLM.brainChanged && SSIRO_PLM.brainChanged(); } catch (e) {}
    }
  },
  // v275: Community plan (the 7 prepared posts, what is scheduled, times): joined post by post, never replaced
  cmp: {
    get() { try { const o = JSON.parse(localStorage.getItem(CMP_KEY) || 'null'); return o && typeof o === 'object' && Object.keys(o).length ? o : null; } catch (e) { return null; } },
    set(v) {
      if (!v || typeof v !== 'object') return;
      let cur = null; try { cur = JSON.parse(localStorage.getItem(CMP_KEY) || 'null'); } catch (e) {}
      try { localStorage.setItem(CMP_KEY, JSON.stringify(cmpMerge(cur, v))); } catch (e) {}
      try { window.SSIRO_Community && SSIRO_Community.changed(); } catch (e) {}
    }
  },
  // The section you were on, so the other device opens the same one
  place: {
    get() { const p = syncPlace(); return p.tab ? p : null; },
    set(v) {
      if (!v || !v.tab || v.dev === syncDevId()) return;
      const p = syncPlace(); if ((p.at || 0) >= (v.at || 0)) return;
      try { localStorage.setItem(SYNC_PLACE_KEY, JSON.stringify(v)); } catch (e) {}
      // v231: only when the app has just been opened or brought back on screen (never in the middle of work)
      const busy = Date.now() - (window.__ssiroLastInputAt || 0) < 60000 || Date.now() - (window.__ssiroShownAt || 0) > 45000;
      const ok = typeof AGENT_MODULES === 'undefined' || AGENT_MODULES.some(m => m.id === v.tab);
      if (!busy && ok && state.activeTab !== v.tab) { state.activeTab = v.tab; SYNC.placeMoved = v.tab; }
    }
  }
};
// ===== v239: Playlist brain merge (pure; phone + PC never lose each other's work) =====
// per channel: { tv, topics:[{k,title,desc,pid,pa}], shorts:{pid,title,pa}, live:{pid,title,pa}, cls:{vid:k}, seen:{vid:1}, log:[], goal:{at,dels,done,run} }
const PLB_KEY = 'ssiro_plm_brain';
function plbMerge(local, remote) {
  const L = (local && typeof local === 'object') ? local : {}, R = (remote && typeof remote === 'object') ? remote : {};
  const out = {};
  const slot = (a, b) => { // a playlist slot: the one that was set last wins
    a = a || null; b = b || null; if (!a) return b; if (!b) return a;
    return (Number(b.pa) || 0) > (Number(a.pa) || 0) ? b : a;
  };
  [...new Set([...Object.keys(L), ...Object.keys(R)])].forEach(ch => {
    const a = L[ch], b = R[ch];
    if (!a || typeof a !== 'object') { out[ch] = b; return; }
    if (!b || typeof b !== 'object') { out[ch] = a; return; }
    const ta = Number(a.tv) || 0, tb = Number(b.tv) || 0;
    const o = {};
    if (ta !== tb) { // a newer topic design replaces the older one with its video map
      const n = tb > ta ? b : a;
      o.tv = n.tv; o.topics = n.topics || []; o.cls = { ...(n.cls || {}) };
    } else {
      o.tv = ta;
      const tm = {};
      (a.topics || []).forEach(t => { if (t && t.k) tm[t.k] = t; });
      (b.topics || []).forEach(t => { if (t && t.k) tm[t.k] = tm[t.k] ? slot(tm[t.k], t) : t; });
      const order = [...(a.topics || []), ...(b.topics || [])].map(t => t && t.k).filter((k, i, arr) => k && arr.indexOf(k) === i);
      o.topics = order.map(k => tm[k]);
      o.cls = { ...(a.cls || {}), ...(b.cls || {}) };
    }
    o.shorts = slot(a.shorts, b.shorts); o.live = slot(a.live, b.live);
    o.seen = { ...(a.seen || {}), ...(b.seen || {}) };
    const lg = {}; [...(a.log || []), ...(b.log || [])].forEach(e => { if (e && e.at) lg[e.at + '|' + (e.vid || '')] = e; });
    o.log = Object.values(lg).sort((x, y) => y.at - x.at).slice(0, 40);
    const ga = a.goal || null, gb = b.goal || null;
    let g = !ga ? gb : !gb ? ga : (Number(gb.at) || 0) > (Number(ga.at) || 0) ? gb : (Number(ga.at) || 0) > (Number(gb.at) || 0) ? ga : { ...ga, done: Math.max(Number(ga.done) || 0, Number(gb.done) || 0), run: ((gb.run && gb.run.at) || 0) > ((ga.run && ga.run.at) || 0) ? gb.run : ga.run };
    if (g) o.goal = g;
    o.at = Math.max(Number(a.at) || 0, Number(b.at) || 0);
    out[ch] = o;
  });
  return out;
}
// ===== v275: Community plan merge (pure) =====
// per channel: { cfg:{off,t:{quiz,promo,story},up}, act:{at,n,days,h:[24]}, it:{ id: post }, used:{vid:ts}, hold:{vid:until} }
const CMP_KEY = 'ssiro_community_v1';
function cmpMerge(local, remote) {
  const L = syncObj(local), R = syncObj(remote), out = {}, now = Date.now(), DAY = 86400000;
  const newer = (a, b, f) => { if (!a) return b; if (!b) return a; const x = Number(a[f]) || 0, y = Number(b[f]) || 0; return y > x ? b : x > y ? a : JSON.stringify(b) > JSON.stringify(a) ? b : a; };
  const post = (a, b) => { // "scheduled on YouTube" is a fact: a later rewrite or date change on the other device never takes it away, only his own Undo does
    if (!a || !b) return a || b;
    if ((a.st === 'done') !== (b.st === 'done')) { const d = a.st === 'done' ? a : b, o = d === a ? b : a; return (Number(o.un) || 0) > (Number(d.doneAt) || 0) ? o : d; }
    return newer(a, b, 'up');
  };
  const most = (a, b) => { const o = { ...syncObj(a) }; Object.entries(syncObj(b)).forEach(([k, t]) => { if ((Number(t) || 0) > (Number(o[k]) || 0)) o[k] = t; }); return o; };
  [...new Set([...Object.keys(L), ...Object.keys(R)])].forEach(ch => {
    const a = syncObj(L[ch]), b = syncObj(R[ch]), o = {};
    const cfg = newer(a.cfg, b.cfg, 'up'), act = newer(a.act, b.act, 'at'); if (cfg) o.cfg = cfg; if (act) o.act = act;
    o.it = {};
    const ia = syncObj(a.it), ib = syncObj(b.it);
    [...new Set([...Object.keys(ia), ...Object.keys(ib)])].sort().forEach(id => { const x = post(ia[id], ib[id]); if (x && !(x.at < now - 45 * DAY)) o.it[id] = x; });
    o.used = Object.fromEntries(Object.entries(most(a.used, b.used)).filter(([, t]) => t > now - 400 * DAY).sort());
    o.hold = Object.fromEntries(Object.entries(most(a.hold, b.hold)).filter(([, t]) => t > now).sort());
    out[ch] = o;
  });
  return out;
}
// Modules that read their storage once at start get the new values right away
function syncRefreshLs(k, x) {
  try {
    if (k === 'ssiro_clipstudio' && window.CS) { const p = JSON.parse(x || '{}'); ['url', 'length', 'model', 'analysis', 'sel', 'filter', 'partMin', 'results'].forEach(f => { if (p[f] !== undefined) window.CS[f] = p[f]; }); if (window.CS.analysis && window.CS.status === 'idle') window.CS.status = 'ready'; }
    else if (k === 'ssiro_ui_lang' && window.SSIRO_Progress?.setLang && SSIRO_Progress.lang() !== x) SSIRO_Progress.setLang(x);
  } catch (e) {}
}
const SYNC_ALL = [...SYNC_KEYS, ...SYNC_STATE_EXTRA, ...Object.keys(SYNC_PARTS)];
const syncGet = (k) => SYNC_PARTS[k] ? SYNC_PARTS[k].get() : state[k];
const syncSet = (k, v) => { if (SYNC_PARTS[k]) SYNC_PARTS[k].set(v); else state[k] = v; };
// A section setting saved straight to storage (not through saveState) still goes to the cloud
(() => {
  try {
    if (typeof Storage === 'undefined' || Storage.prototype.__ssiroSync) return;
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      orig.call(this, k, v);
      try { if (SYNC_LS_KEYS.includes(k) && !SYNC.applying && this === window.localStorage) { clearTimeout(SYNC.lsT); SYNC.lsT = setTimeout(() => { try { cloudSyncMarkDirty(); } catch (e) {} }, 900); } } catch (e) {}
    };
    Storage.prototype.__ssiroSync = true;
  } catch (e) {}
})();
const syncMeta = () => { try { return JSON.parse(localStorage.getItem(SYNC_META_KEY)) || {}; } catch (e) { return {}; } };
const setSyncMeta = (m) => { try { localStorage.setItem(SYNC_META_KEY, JSON.stringify({ ...syncMeta(), ...m })); } catch (e) {} };
function syncPayload() {
  const o = {}; SYNC_ALL.forEach(k => { const v = syncGet(k); if (v !== undefined && v !== null) o[k] = v; });
  if (Array.isArray(o.chatMessages)) o.chatMessages = o.chatMessages.slice(-30);
  // Same limits as the device copy, so the Drive file never grows without end.
  if (o.repliedComments) o.repliedComments = Object.fromEntries(Object.entries(o.repliedComments).slice(-250));
  if (o.videoXray) o.videoXray = Object.fromEntries(Object.entries(o.videoXray).slice(-15));
  if (Array.isArray(o.thumbConceptLog)) o.thumbConceptLog = o.thumbConceptLog.slice(-150);
  if (Array.isArray(o.thumbFeedback)) o.thumbFeedback = o.thumbFeedback.slice(-80);
  if (Array.isArray(o.posterHistory)) o.posterHistory = o.posterHistory.slice(-60);
  if (o.posterIdeas && typeof o.posterIdeas === 'object') o.posterIdeas = Object.fromEntries(Object.entries(o.posterIdeas).slice(-12));
  if (Array.isArray(o.compVideos)) o.compVideos = o.compVideos.slice(0, 60);
  if (Array.isArray(o.radarResults)) o.radarResults = o.radarResults.slice(0, 15);
  // Secrets travel only inside the password-encrypted blob (never plain in Drive).
  o._sec = {
    providers: (state.providers || []).filter(p => p.apiKey).map(p => ({ id: p.id, apiKey: p.apiKey, model: p.model, enabled: p.enabled })),
    oauth: { clientId: state.oauth.clientId || '', clientSecret: state.oauth.clientSecret || '', ytApiKey: state.oauth.ytApiKey || '', refreshToken: state.oauth.refreshToken || '', quickHandle: state.oauth.quickHandle || '' },
    pixabayKey: state.thumbLab?.pixabayKey || '', pexelsKey: state.thumbLab?.pexelsKey || ''
  };
  return o;
}
function applySyncSecrets(sec, overwrite) {
  if (!sec) return;
  (sec.providers || []).forEach(rp => { const lp = (state.providers || []).find(x => x.id === rp.id); if (lp && rp.apiKey && (overwrite || !lp.apiKey)) { lp.apiKey = rp.apiKey; if (aiModelAlive(rp.model)) lp.model = rp.model; if (rp.enabled != null) lp.enabled = rp.enabled; } });
  // a refresh token belongs to one channel/login: only fill it when this device has none, never replace it
  Object.entries(sec.oauth || {}).forEach(([k, v]) => { if (v && ((overwrite && k !== 'refreshToken') || !state.oauth[k])) state.oauth[k] = v; });
  if (sec.pixabayKey && (overwrite || !state.thumbLab.pixabayKey)) state.thumbLab.pixabayKey = sec.pixabayKey;
  if (sec.pexelsKey && (overwrite || !state.thumbLab.pexelsKey)) state.thumbLab.pexelsKey = sec.pexelsKey;
}
// Per-section fingerprints of what the cloud last held, so edits made on two devices merge section by section.
const syncKeyHashes = (d) => { const o = {}; SYNC_ALL.forEach(k => { if (d && k in d) o[k] = syncHash(JSON.stringify(d[k] ?? null)); }); return o; };
function syncHash(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return `${str.length}_${h >>> 0}`; }
function cloudSyncMarkDirty() {
  if (SYNC.applying) return;
  const h = syncHash(JSON.stringify(syncPayload())), m = syncMeta();
  if (h === m.hash) return;
  setSyncMeta({ hash: h, at: Date.now() });
  // v231: edits are gathered for a few seconds (max 20 s) and sent as one upload instead of one per tap
  if (SYNC.ready) { clearTimeout(SYNC.timer); if (!SYNC.firstDirtyAt) SYNC.firstDirtyAt = Date.now(); const live = fbSync(), wait = Math.max(500, Math.min(live ? 1800 : 6000, (live ? 8000 : 20000) - (Date.now() - SYNC.firstDirtyAt))); SYNC.timer = setTimeout(() => { SYNC.firstDirtyAt = 0; cloudSyncPush(); }, wait); }
}
// One fixed "Sync account" (its own Gmail), independent of which channel is selected. Refresh token is vault-encrypted on device.
const SYNC_AUTH_KEY = 'ssiro_sync_auth';
const SYNC_TOK = { at: '', exp: 0, ch: '' };
const syncAuth = () => { try { return JSON.parse(localStorage.getItem(SYNC_AUTH_KEY)) || {}; } catch (e) { return {}; } };
const hasSyncAccount = () => {
  try { if (window.SSIRO_FB && SSIRO_FB.enabled && SSIRO_FB.enabled()) return SSIRO_FB.active(); } catch (e) {} // v271: a Firebase device never falls back to Drive by itself
  const a = syncAuth();
  if (a.email && VAULT_READY) syncEmail();
  if (a.rt) return true;
  // Unified Google Login: if main OAuth is connected, Drive sync is automatically active
  try { if (state?.oauth?.connected && state?.oauth?.accessToken) return true; } catch (e) {}
  return false;
};
// The Gmail of the Sync account is stored encrypted (vault) and never shown on screen
function syncEmail() {
  const a = syncAuth();
  if (a.email && VAULT_READY) { try { localStorage.setItem(SYNC_AUTH_KEY, JSON.stringify({ rt: a.rt, em: venc(a.email, 'sync_em') })); } catch (e) {} return a.email; }
  return a.em ? vdec(a.em, 'sync_em') : (a.email || '');
}
const SYNC_PW_KEY = 'ssiro_sync_pw';
// No user password: the cloud copy is AES-encrypted with a key derived from your Google OAuth Client ID + Secret (already needed on every device).
const legacyPass = () => { try { return vdec(localStorage.getItem(SYNC_PW_KEY) || '', 'sync_pw'); } catch (e) { return ''; } };
// The key comes from the Google account that owns the Drive sync folder, so every device that reads that folder derives the same key.
// v239: with no separate Sync account, Drive Sync used whichever channel was open, so a phone on one channel and a PC on
// the other wrote to two different Drives and never saw each other. Now one fixed "home" channel carries the sync on every device.
const SYNC_HOME_KEY = 'ssiro_sync_home';
function syncHomeCh() {
  const list = (state.savedChannels || []).filter(c => c && c.id && (c.refreshToken || c.accessToken || c.id === state.selectedChannel));
  let h = ''; try { h = localStorage.getItem(SYNC_HOME_KEY) || ''; } catch (e) {}
  if (h && list.some(c => c.id === h)) return h;
  return list.map(c => c.id).sort()[0] || '';
}
function setSyncHome(chId) {
  try { localStorage.setItem(SYNC_HOME_KEY, chId); } catch (e) {}
  SYNC_TOK.at = ''; SYNC_TOK.exp = 0; SYNC_TOK.ch = '';
  setSyncMeta({ synced: false, pushedAt: 0, remoteMod: '' });
  try { if (window.SSIRO_Presence && SSIRO_Presence.reset) SSIRO_Presence.reset(); } catch (e) {}
  cloudSyncPull({ silent: false });
}
// Short code that is the same on every device that shares one Drive Sync (compare phone and PC).
function syncCode() {
  const id = fbSync() ? (SSIRO_FB.user ? 'fb|' + SSIRO_FB.user.uid : '') : syncAuth().rt ? 'acc|' + String(syncEmail() || '').trim().toLowerCase() : 'ch|' + syncHomeCh();
  if (id.length < 5) return '';
  let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h.toString(36).toUpperCase().slice(-4).padStart(4, '0');
}
const syncOwnerEmail = () => {
  try { if (window.SSIRO_FB && SSIRO_FB.active && SSIRO_FB.active() && SSIRO_FB.user) return 'fb:' + SSIRO_FB.user.uid; } catch (e) {}
  const a = syncAuth();
  if (a.rt) return String(syncEmail() || '').trim().toLowerCase();
  const home = syncHomeCh();
  if (home) return 'ch:' + home; // same on every device (a channel id, not a login email that differs per device)
  return String(state.oauth?.userEmail || '').trim().toLowerCase();
};
const syncPass = () => {
  // Firebase backend: key derived from the stable per-account uid, so every device rebuilds the same key with no OAuth Client ID needed.
  try { if (window.SSIRO_FB && SSIRO_FB.active && SSIRO_FB.active() && SSIRO_FB.user) return `ssiro-sync|fb|${SSIRO_FB.user.uid}`; } catch (e) {}
  const o = state.oauth || {};
  const cid = String(o.clientId || DEFAULT_OAUTH_CLIENT_ID || '').trim();
  const csec = String(o.clientSecret || '').trim();
  const em = syncOwnerEmail();
  if (em && cid) return `ssiro-sync|${cid}|${em}`;
  if (syncAuth().rt && !syncAuth().em && !syncAuth().email && cid && csec) return `ssiro-sync|${cid}|${csec}`;
  return ''; // email not loaded yet: wait, never encrypt with a key the other device can't rebuild
};
const hasSyncPass = () => syncPass().length > 0;
async function syncDecrypt(enc) {
  const o = state.oauth || {};
  const cid = String(o.clientId || DEFAULT_OAUTH_CLIENT_ID || '').trim();
  const csec = String(o.clientSecret || '').trim();
  const em = String(o.userEmail || '').trim().toLowerCase();
  const sem = String(syncEmail() || '').trim().toLowerCase();
  const hm = syncHomeCh();
  const homeEm = String(((state.savedChannels || []).find(c => c.id === hm) || {}).email || '').trim().toLowerCase();
  const candidates = [
    syncPass(),
    homeEm && cid ? `ssiro-sync|${cid}|${homeEm}` : '',
    em && cid ? `ssiro-sync|${cid}|${em}` : '',
    sem && cid ? `ssiro-sync|${cid}|${sem}` : '',
    csec && cid ? `ssiro-sync|${cid}|${csec}` : ''
  ].filter((v, i, a) => v && a.indexOf(v) === i);
  for (let i = 0; i < candidates.length; i++) {
    try {
      const text = await aesDecryptPayload(enc, candidates[i]);
      return { text, legacy: candidates[i] !== syncPass() };
    } catch (e) {}
  }
  const lp = legacyPass();
  if (lp) return { text: await aesDecryptPayload(enc, lp), legacy: true };
  throw new Error('sync-decrypt-failed');
}
function syncDecryptFailed() { SYNC.blocked = true; if (!SYNC.decWarned) { SYNC.decWarned = true; showToast('Sync: open the app once on the device that set it up (PC) to upgrade', 'error'); } }
async function syncAccessToken(retry = true) {
  const a = syncAuth(), rt = vdec(a.rt || '', 'sync_rt');
  const home = rt ? '' : syncHomeCh();
  if (SYNC_TOK.at && Date.now() < SYNC_TOK.exp - 120000 && (rt || !home || SYNC_TOK.ch === home)) return SYNC_TOK.at;
  if (!rt && home && home !== state.selectedChannel && typeof uapToken === 'function') { // the home channel's own login, whichever channel is open
    const t = await uapToken(home).catch(() => '');
    const ch = (state.savedChannels || []).find(c => c.id === home);
    if (t) { SYNC_TOK.at = t; SYNC_TOK.exp = (ch && ch.accessToken === t && ch.tokenExpiresAt) || (Date.now() + 3000 * 1000); SYNC_TOK.ch = home; return t; }
  }
  const mainEmail = String(state?.oauth?.userEmail || '').trim().toLowerCase();
  const sameAsMain = !syncOwnerEmail() || syncOwnerEmail() === mainEmail;
  const mainTok = async () => {
    try { if (typeof ensureFreshToken === 'function') await ensureFreshToken(); } catch (e) {}
    return state?.oauth?.accessToken || '';
  };
  if (!rt) { // no fixed sync account: the home channel's Google login is the sync account
    if (home && home !== state.selectedChannel) throw new Error('no-sync-account');
    const t = await mainTok(); if (t) { SYNC_TOK.at = t; SYNC_TOK.exp = state.oauth.tokenExpiresAt || (Date.now() + 3000 * 1000); SYNC_TOK.ch = home || state.selectedChannel; return t; }
    throw new Error('no-sync-account');
  }
  const cid = String(state.oauth?.clientId || '').trim();
  const csec = String(state.oauth?.clientSecret || '').trim();
  if (!cid || !csec) {
    if (sameAsMain) { const t = await mainTok(); if (t) return t; }
    throw new Error('Add OAuth Client ID + Secret first');
  }
  const r = await __origFetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: cid, client_secret: csec, refresh_token: rt, grant_type: 'refresh_token' }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) {
    // Same Google account re-signed in (new refresh token): adopt it and retry once.
    const mrt = state?.oauth?.refreshToken || '';
    if (retry && j.error === 'invalid_grant' && sameAsMain && mrt && mrt !== rt) {
      try { localStorage.setItem(SYNC_AUTH_KEY, JSON.stringify({ em: a.em || venc(mainEmail, 'sync_em'), rt: venc(mrt, 'sync_rt') })); } catch (e) {}
      return syncAccessToken(false);
    }
    throw new Error('sync token: ' + (j.error || r.status));
  }
  SYNC.authBad = false;
  SYNC_TOK.at = j.access_token; SYNC_TOK.exp = Date.now() + (j.expires_in || 3600) * 1000;
  return SYNC_TOK.at;
}
function connectSyncAccount() {
  const o = state.oauth;
  const cid = String(o.clientId || '').trim();
  const csec = String(o.clientSecret || '').trim();
  if (!cid || !csec) { showToast('Add Client ID + Secret first', 'error'); return; }
  if (!window.google?.accounts?.oauth2) { showToast('Google sign-in not loaded', 'error'); return; }
  google.accounts.oauth2.initCodeClient({
    client_id: cid, scope: 'https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.email', ux_mode: 'popup', select_account: true,
    callback: async (resp) => {
      if (!resp?.code) { showToast('Sync sign-in cancelled', 'error'); return; }
      try {
        const r = await __origFetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ code: resp.code, client_id: cid, client_secret: csec, redirect_uri: 'postmessage', grant_type: 'authorization_code' }) });
        const j = await r.json();
        if (!r.ok || !j.access_token) throw new Error(j.error_description || j.error || r.status);
        if (!j.refresh_token) throw new Error('No refresh token — remove app access in Google account and retry');
        const u = await (await __origFetch('https://www.googleapis.com/oauth2/v2/userinfo', { headers: { Authorization: `Bearer ${j.access_token}` } })).json().catch(() => ({}));
        localStorage.setItem(SYNC_AUTH_KEY, JSON.stringify({ em: venc(u.email || '', 'sync_em'), rt: venc(j.refresh_token, 'sync_rt') }));
        SYNC_TOK.at = j.access_token; SYNC_TOK.exp = Date.now() + (j.expires_in || 3600) * 1000; SYNC_TOK.ch = '';
        SYNC.warned = false; SYNC.authBad = false; setSyncMeta({ synced: false, pushedAt: 0 });
        showToast('☁ Sync account connected');
        try { renderAll(); } catch (e) {}
        cloudSyncPull({ silent: false });
      } catch (e) { showToast('Sync: ' + e.message, 'error'); }
    }
  }).requestCode();
}
function disconnectSyncAccount() { localStorage.removeItem(SYNC_AUTH_KEY); SYNC_TOK.at = ''; SYNC_TOK.ch = ''; setSyncMeta({ synced: false, pushedAt: 0 }); showToast('Sync account removed'); try { renderAll(); } catch (e) {} }
async function driveSyncFetch(url, opts = {}) {
  if (SYNC.authBad && Date.now() - (SYNC.badAt || 0) < 10 * 60000) throw new Error('authBad');
  let tok; try { tok = await syncAccessToken(); } catch (e) { if (/invalid_grant|sync token/.test(String(e.message))) SYNC.badAt = Date.now(); throw e; }
  const r = await __origFetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${tok}` } });
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    if (!SYNC.warned && !fbSync() && (r.status === 403 || r.status === 401)) {
      SYNC.warned = true;
      showToast(/accessNotConfigured|has not been used|disabled/i.test(t) ? 'Sync off: enable Google Drive API in your Cloud project' : 'Sync off: reconnect Sync account', 'error');
    }
    throw new Error(`drive ${r.status}`);
  }
  return r;
}
// A cloud copy this device can't decrypt is renamed and kept (never overwritten), then a fresh copy is written.
async function driveSetAside(id, name) {
  try {
    await driveSyncFetch(`https://www.googleapis.com/drive/v3/files/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name.replace('.json', `_unreadable_${Date.now()}.json`) }) });
    addLog?.('Cloud Sync', 'Old cloud copy could not be read — kept as backup, fresh copy written', 'amber');
    try { // keep only the 2 newest unreadable copies of this file
      const base = name.replace('.json', '_unreadable_');
      const q = encodeURIComponent(`name contains '${base}'`);
      const list = (await (await driveSyncFetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&orderBy=createdTime%20desc&fields=files(id)&pageSize=20`)).json()).files || [];
      for (const f of list.slice(2)) await driveSyncFetch(`https://www.googleapis.com/drive/v3/files/${f.id}`, { method: 'DELETE' }).catch(() => {});
    } catch (e) {}
    return true;
  } catch (e) { return false; }
}
async function driveSyncFileId() {
  const q = encodeURIComponent(`name='${SYNC_FILE}'`);
  const j = await (await driveSyncFetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)&pageSize=1`)).json();
  SYNC.lastMod = j.files?.[0]?.modifiedTime || '';
  return j.files?.[0]?.id || '';
}
// ===== Sync backend switch: user's Firebase (Firestore) when On, else Google Drive =====
// Firebase is additive and off by default; if it's off or not ready these fall straight through to Drive.
const fbSync = () => { try { return Boolean(window.SSIRO_FB && SSIRO_FB.enabled && SSIRO_FB.enabled()); } catch (e) { return false; } };
async function syncFileId() { return fbSync() ? SSIRO_FB.state.fileId() : driveSyncFileId(); }
async function syncRead(id) { return fbSync() ? SSIRO_FB.state.read() : (await driveSyncFetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`)).json(); }
async function syncUpload(id, body) { return driveUploadJson(id, SYNC_FILE, body); }
async function syncSetAside(id) { return driveSetAside(id, SYNC_FILE); }
async function mSyncFileId() { return fbSync() ? SSIRO_FB.media.fileId() : mediaFileId(); }
async function mSyncRead(id) { return fbSync() ? SSIRO_FB.media.read() : (await driveSyncFetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`)).json(); }
async function mSyncUpload(id, body) { return fbSync() ? SSIRO_FB.media.write(body) : driveUploadJson(id, SYNC_MEDIA_FILE, body); }
async function mSyncSetAside(id) { return fbSync() ? SSIRO_FB.media.setAside() : driveSetAside(id, SYNC_MEDIA_FILE); }
// ===== v231: item-by-item merge when phone and PC both changed the same section =====
// base = the copy both devices last agreed on (kept in IndexedDB), local = this device, remote = Drive.
// Objects merge key by key, lists of items merge by their id, so a planner item added on the phone and a
// Vault entry added on the PC both survive. Where both changed the very same item, the newer one wins.
const SYNC_BASE_KEY = 'ssiro_sync_base';
const syncSame = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const syncIsObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const syncItemId = (x) => (x && typeof x === 'object') ? (x.id ?? x.key ?? x.videoId ?? x.url ?? null) : null;
function syncStamp(x) {
  if (!x || typeof x !== 'object') return 0;
  for (const f of ['updatedAt', 'editedAt', 'lastEditedAt', 'at', 'fixedAt', 'addedAt', 'createdAt', 'ts', 'date']) {
    const v = x[f]; if (v == null || v === '') continue;
    const n = typeof v === 'number' ? v : Date.parse(v);
    if (n) return n;
  }
  return 0;
}
function syncPick(local, remote, pref) { const a = syncStamp(local), b = syncStamp(remote); return a > b ? local : b > a ? remote : pref === 'L' ? local : remote; }
function syncMerge3(base, local, remote, pref) {
  if (syncSame(local, remote)) return remote;
  { const a = syncStamp(local), b = syncStamp(remote); if (a > b) pref = 'L'; else if (b > a) pref = 'R'; } // the newer item decides a field both changed
  if (base !== undefined) {
    if (syncSame(local, base)) return remote;  // only the cloud changed it
    if (syncSame(remote, base)) return local;  // only this device changed it
  }
  if (syncIsObj(local) && syncIsObj(remote)) {
    const b = syncIsObj(base) ? base : {}, out = {};
    const keys = [...new Set([...Object.keys(remote), ...Object.keys(local)])];
    for (const k of keys) {
      const inL = k in local, inR = k in remote, inB = k in b;
      if (inL && inR) out[k] = syncMerge3(inB ? b[k] : undefined, local[k], remote[k], pref);
      else if (inR) { if (!(inB && syncSame(b[k], remote[k]))) out[k] = remote[k]; } // deleted here and unchanged there: stays deleted
      else if (inL) { if (!(inB && syncSame(b[k], local[k]))) out[k] = local[k]; }
    }
    return out;
  }
  const isItems = (a) => Array.isArray(a) && a.length && a.every(x => syncItemId(x) != null);
  if (Array.isArray(local) && Array.isArray(remote) && (isItems(local) || isItems(remote)) && (!local.length || isItems(local)) && (!remote.length || isItems(remote))) {
    const bMap = new Map((Array.isArray(base) ? base : []).filter(x => syncItemId(x) != null).map(x => [String(syncItemId(x)), x]));
    const lMap = new Map(local.map(x => [String(syncItemId(x)), x])), rMap = new Map(remote.map(x => [String(syncItemId(x)), x]));
    const out = [];
    const order = [...remote.map(x => String(syncItemId(x))), ...local.map(x => String(syncItemId(x))).filter(id => !rMap.has(id))];
    for (const id of order) {
      const l = lMap.get(id), r = rMap.get(id), bb = bMap.get(id);
      if (l && r) out.push(syncIsObj(l) && syncIsObj(r) ? syncMerge3(bb, l, r, pref) : syncPick(l, r, pref));
      else if (r) { if (!(bb && syncSame(bb, r))) out.push(r); }
      else if (l) { if (!(bb && syncSame(bb, l))) out.push(l); }
    }
    return out;
  }
  if (Array.isArray(local) && Array.isArray(remote) && local.every(x => typeof x !== 'object') && remote.every(x => typeof x !== 'object')) {
    // plain lists (ids, words): both sides' additions kept, removals on one side respected
    const bSet = new Set(Array.isArray(base) ? base.map(String) : []);
    const lSet = new Set(local.map(String)), rSet = new Set(remote.map(String));
    return [...remote.filter(x => lSet.has(String(x)) || !bSet.has(String(x))), ...local.filter(x => !rSet.has(String(x)) && !bSet.has(String(x)))];
  }
  return syncPick(local, remote, pref);
}
const syncStripSec = (d) => { if (!d || typeof d !== 'object') return d; const o = { ...d }; delete o._sec; return o; };
function syncSaveBase(d) { try { idbPutKey(SYNC_BASE_KEY, syncStripSec(d)).catch(() => {}); } catch (e) {} }
// two copies become one: entries of both stay, the newer one decides where both have the same entry (pref decides when there is no date)
function syncJoin(data, pref) {
  const local = syncPayload(), none = (v) => v == null || v === '' || (Array.isArray(v) ? !v.length : typeof v === 'object' && !Object.keys(v).length);
  SYNC_ALL.forEach(k => {
    if (!data || !(k in data) || none(data[k])) return;
    if (k === 'plb' || k === 'cmp' || k === 'lk' || none(local[k])) { syncSet(k, data[k]); return; }
    if (k === 'place') { if (pref === 'R') syncSet(k, data[k]); return; }
    syncSet(k, syncMerge3(undefined, local[k], data[k], pref));
  });
}
async function cloudSyncPull(opts = {}) { await cloudSyncPullData(opts); try { await cloudMediaPull(); } catch (e) {} try { paintSyncBtn(); } catch (e) {} }
async function cloudSyncPullData({ silent = true } = {}) {
  if (SYNC.busy || !hasSyncAccount() || !hasSyncPass()) { SYNC.ready = true; return; }
  SYNC.busy = true; SYNC.blocked = false; SYNC.err = '';
  try {
    const id = await syncFileId();
    const m = syncMeta();
    // Cloud file unchanged since the last read and nothing new here: skip the download.
    if (id && m.synced && SYNC.lastMod && m.remoteMod === SYNC.lastMod && !((m.at || 0) > (m.pushedAt || 0)) && !SYNC.reencrypt) {
      SYNC.okAt = Date.now(); SYNC.busy = false; SYNC.ready = true; return;
    }
    if (id) {
      const remote = (await syncRead(id)) || {};
      if (remote.enc) {
        try { const d = await syncDecrypt(remote.enc); remote.data = JSON.parse(d.text); if (d.legacy) SYNC.reencrypt = true; setSyncMeta({ remoteMod: SYNC.lastMod }); }
        catch (e) {
          const hasLocalData = Boolean(m.synced || state.savedChannels?.length || (state.providers || []).some(p => p.apiKey) || (state.competitors || []).length || state.brandKit?.confirmed);
          if (hasLocalData && await syncSetAside(id)) {
            SYNC.blocked = false; SYNC.err = '';
            setSyncMeta({ synced: true, at: Date.now(), pushedAt: 0 });
            SYNC.busy = false; SYNC.ready = true;
            return cloudSyncPush();
          }
          syncDecryptFailed(); throw e;
        }
      }
      setSyncMeta({ remoteMod: SYNC.lastMod }); // this device has now read this Drive version
      if (!m.synced && remote.data && fbSync()) { // v271: this device joins Firebase for the first time. Both sides are kept, entry by entry
        SYNC.applying = true;
        syncJoin(remote.data, 'R'); applySyncSecrets(remote.data._sec, false); saveStateNow(); SYNC.applying = false;
        setSyncMeta({ synced: true, hash: syncHash(JSON.stringify(syncPayload())), at: Date.now(), pushedAt: 0, seen: remote.updatedAt || 0, base: syncKeyHashes(remote.data) });
        syncSaveBase(remote.data); try { renderAll(); } catch (e) {}
        SYNC.busy = false; SYNC.ready = true; return cloudSyncPush();
      }
      if (!m.synced && remote.data) {
        // First sync on this device: merge instead of overwrite, so nothing from either device is lost.
        const empty = v => v == null || v === '' || (Array.isArray(v) ? !v.length : (typeof v === 'object' && !Object.keys(v).length));
        SYNC.applying = true;
        const firstLocal = syncPayload();
        SYNC_ALL.forEach(k => {
          if (!(k in remote.data)) return;
          if (k === 'competitors') { const all = [...(remote.data.competitors || []), ...(state.competitors || [])]; state.competitors = all.filter((c, i) => all.findIndex(x => x.id === c.id) === i).slice(0, 8); }
          else if (k === 'place' || k === 've' || k === 'ls') syncSet(k, remote.data[k]); // newer screen wins; edits and settings fill in
          else if (!SYNC_KEYS.includes(k) && remote.data[k] != null) syncSet(k, remote.data[k]); // settings: a new device takes the ones you already use
          else if (empty(firstLocal[k])) syncSet(k, remote.data[k]);
        });
        applySyncSecrets(remote.data._sec, false);
        saveStateNow(); SYNC.applying = false;
        setSyncMeta({ synced: true, hash: syncHash(JSON.stringify(syncPayload())), at: Date.now(), pushedAt: 0, seen: remote.updatedAt || 0, base: syncKeyHashes(remote.data) });
        syncSaveBase(remote.data);
        try { renderAll(); } catch (e) {}
        SYNC.busy = false; SYNC.ready = true;
        if (!silent) showToast('☁ Synced from cloud');
        return cloudSyncPush();
      }
      // Cloud copy differs from the version this device last pulled/pushed (`seen`), whatever the local edit time.
      // Older meta without `seen` keeps the old time rule once; the next push/pull records it.
      const remoteNew = m.seen != null ? (remote.updatedAt || 0) !== m.seen : (remote.updatedAt || 0) > (m.at || 0);
      if (remoteNew && remote.data) {
        // This device also has unsent edits: keep the sections only this device changed, take the rest from the cloud.
        const localDirty = (m.at || 0) > (m.pushedAt || 0) && m.base && typeof m.base === 'object';
        let keptLocal = false;
        const baseCopy = localDirty ? await idbGetKey(SYNC_BASE_KEY).catch(() => null) : null;
        SYNC.applying = true;
        const local = syncPayload(); // hash the same trimmed copy that was pushed, so an unchanged section never looks "changed here"
        SYNC_ALL.forEach(k => {
          if (!(k in remote.data)) return;
          const lh = syncHash(JSON.stringify(local[k] ?? null)), rh = syncHash(JSON.stringify(remote.data[k] ?? null));
          if (lh === rh) return;
          if (k === 'plb' || k === 'cmp' || k === 'lk') { syncSet(k, remote.data[k]); if (!syncSame(syncGet(k), remote.data[k])) keptLocal = true; return; } // joined, never replaced
          if (localDirty && m.base[k] && lh !== m.base[k] && rh === m.base[k]) { keptLocal = true; return; }
          // both devices changed this section: join them item by item instead of dropping this device's edits
          if (localDirty && m.base[k] && lh !== m.base[k] && rh !== m.base[k] && k !== 'place') {
            const b = baseCopy && syncHash(JSON.stringify(baseCopy[k] ?? null)) === m.base[k] ? baseCopy[k] : undefined;
            const merged = syncMerge3(b, local[k], remote.data[k]);
            syncSet(k, merged);
            if (!syncSame(merged, remote.data[k])) keptLocal = true;
            return;
          }
          syncSet(k, remote.data[k]);
        });
        applySyncSecrets(remote.data._sec, !localDirty);
        saveStateNow();
        SYNC.applying = false;
        setSyncMeta({ synced: true, hash: syncHash(JSON.stringify(syncPayload())), at: keptLocal ? Date.now() : remote.updatedAt, pushedAt: remote.updatedAt, seen: remote.updatedAt || 0, base: syncKeyHashes(remote.data) });
        syncSaveBase(remote.data);
        try { renderAll(); } catch (e) {}
        if (!silent) showToast('☁ Synced from cloud');
        if (keptLocal) { SYNC.busy = false; SYNC.ready = true; return cloudSyncPush(); }
      } else if ((m.at || 0) > (m.pushedAt || 0)) { SYNC.busy = false; SYNC.ready = true; return cloudSyncPush(); }
      if (SYNC.reencrypt) { SYNC.reencrypt = false; setSyncMeta({ at: Date.now(), pushedAt: 0 }); SYNC.busy = false; SYNC.ready = true; return cloudSyncPush(); }
    } else { // no cloud copy (first time, or deleted from Drive): this device's copy is uploaded again
      if (m.synced) addLog?.('Cloud Sync', 'Drive copy was missing — uploaded again from this device', 'amber');
      setSyncMeta({ synced: true, at: Date.now(), pushedAt: 0 }); SYNC.busy = false; SYNC.ready = true; return cloudSyncPush();
    }
  } catch (e) { SYNC.applying = false; SYNC.err = syncLog('', e); }
  if (!SYNC.err) SYNC.okAt = Date.now();
  SYNC.busy = false; SYNC.ready = true;
}
// Writes a JSON file into Drive's hidden app folder; large bodies (photos) use a resumable upload (simple/multipart is limited to ~5 MB)
// Returns the new file's { id, modifiedTime } (empty object if Drive didn't send it) so the next push can tell if another device wrote since.
async function driveUploadJson(id, name, body) {
  const meta = async (r) => { try { return (await r.json()) || {}; } catch (e) { return {}; } }, F = 'fields=id,modifiedTime';
  if (body.length < 3000000) {
    if (id) return meta(await driveSyncFetch(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media&${F}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body }));
    const fd = new FormData();
    fd.append('metadata', new Blob([JSON.stringify({ name, parents: ['appDataFolder'] })], { type: 'application/json' }));
    fd.append('file', new Blob([body], { type: 'application/json' }));
    return meta(await driveSyncFetch(`https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&${F}`, { method: 'POST', body: fd }));
  }
  const init = await driveSyncFetch(id ? `https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=resumable&${F}` : `https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&${F}`,
    { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/json' }, body: JSON.stringify(id ? {} : { name, parents: ['appDataFolder'] }) });
  const loc = init.headers.get('Location'); if (!loc) throw new Error('drive upload session');
  const r = await __origFetch(loc, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body });
  if (!r.ok) throw new Error('drive ' + r.status);
  return meta(r);
}
async function cloudSyncPush() {
  if (SYNC.busy || SYNC.blocked || !hasSyncAccount() || !hasSyncPass()) return;
  const m = syncMeta();
  if (!m.at || (m.pushedAt || 0) >= m.at) return;
  SYNC.busy = true;
  try {
    const id = await syncFileId();
    // Another device wrote the cloud copy since this device last read/wrote it: pull + merge first (the pull pushes after).
    if (id && SYNC.lastMod !== (m.remoteMod || '')) { SYNC.busy = false; return await cloudSyncPullData({ silent: true }); }
    const payload = syncPayload();
    let body = '', f;
    if (fbSync()) {
      try { f = await SSIRO_FB.state.writeParts(payload, m.at, id ? (m.remoteMod || '') : ''); }
      catch (e) { if (!e.conflict) throw e; SYNC.busy = false; return await cloudSyncPullData({ silent: true }); } // another device was faster: join first
    } else { body = JSON.stringify({ updatedAt: m.at, enc: await aesEncryptPayload(JSON.stringify(payload), syncPass()) }); f = await syncUpload(id, body); }
    setSyncMeta({ pushedAt: m.at, seen: m.at, base: syncKeyHashes(payload), remoteMod: (f && f.modifiedTime) || '', bytes: body.length }); SYNC.okAt = Date.now(); SYNC.err = '';
    syncSaveBase(payload);
  } catch (e) { SYNC.err = syncLog('', e); }
  SYNC.busy = false; try { paintSyncBtn(); } catch (e) {}
}
function paintSyncBtn() {
  const b = document.getElementById('syncNowBtn'); if (!b) return;
  const err = SYNC.err || MEDIA_SYNC.err, ok = SYNC.okAt;
  const t = ok ? new Date(ok).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
  b.className = 'px-3 py-1 rounded-full text-[10px] font-bold text-white ' + (err ? 'bg-crimson' : ok ? 'bg-emerald-600' : 'bg-slate-500');
  b.textContent = err ? '⚠ Failed · retry' : ok ? '✓ Synced ' + t : 'Sync now';
}

// ===== Media sync: expression bank, host photo, logo → separate password-encrypted Drive file =====
const SYNC_MEDIA_FILE = 'ssiro_media.json', SYNC_MEDIA_META = 'ssiro_sync_media_meta';
const MEDIA_SYNC = { busy: false, timer: null, applying: false };
const mMeta = () => { try { return JSON.parse(localStorage.getItem(SYNC_MEDIA_META)) || {}; } catch (e) { return {}; } };
const setMMeta = (m) => { try { localStorage.setItem(SYNC_MEDIA_META, JSON.stringify({ ...mMeta(), ...m })); } catch (e) {} };
function mediaSig() { const tl = state.thumbLab || {}; return syncHash(JSON.stringify([(tl.hostBank || []).map(b => [b.id, b.tag, (b.dataUrl || '').length]), (tl.hostPhoto || '').length, (state.customLogo || '').length])); }
function mediaPayload() { const tl = state.thumbLab || {}; return { hostBank: tl.hostBank || [], hostPhoto: tl.hostPhoto || null, customLogo: state.customLogo || null, gone: mMeta().gone || {} }; }
// Per-photo sync: a photo deleted on one device is remembered (90 days) so a sync never brings it back.
const MEDIA_GONE_DAYS = 90;
function mediaSnap() {
  const tl = state.thumbLab || {};
  return { ids: (tl.hostBank || []).map(b => b.id), hostSig: syncHash(String(tl.hostPhoto || '')), logoSig: syncHash(String(state.customLogo || '')), hadHost: Boolean(tl.hostPhoto), hadLogo: Boolean(state.customLogo) };
}
function mediaNoteGone(m) {
  const tl = state.thumbLab || {}, now = Date.now(), gone = { ...(m.gone || {}) };
  const ids = new Set((tl.hostBank || []).map(b => b.id));
  (m.ids || []).forEach(id => { if (!ids.has(id)) gone['id:' + id] = now; });
  if (m.hadHost && !tl.hostPhoto) gone.__host = now; else if (tl.hostPhoto && syncHash(String(tl.hostPhoto)) !== m.hostSig) delete gone.__host;
  if (m.hadLogo && !state.customLogo) gone.__logo = now; else if (state.customLogo && syncHash(String(state.customLogo)) !== m.logoSig) delete gone.__logo;
  Object.keys(gone).forEach(k => { if (now - (gone[k] || 0) > MEDIA_GONE_DAYS * 86400000) delete gone[k]; });
  return gone;
}
// joins this device's photos with the cloud's, one photo at a time; deletions from either side win
function mediaMergeApply(data, m, { preferCloud = false } = {}) {
  const tl = state.thumbLab, gone = { ...(m.gone || {}) };
  Object.entries(data.gone || {}).forEach(([k, t]) => { if ((t || 0) > (gone[k] || 0)) gone[k] = t; });
  const all = preferCloud ? [...(data.hostBank || [])] : [...(data.hostBank || []), ...(tl.hostBank || [])];
  tl.hostBank = all.filter((b, i) => b && all.findIndex(x => x.id === b.id) === i && !gone['id:' + b.id]).slice(-MEDIA_BANK_MAX);
  const hostSame = syncHash(String(tl.hostPhoto || '')) === m.hostSig, logoSame = syncHash(String(state.customLogo || '')) === m.logoSig;
  // one picture (host photo, logo): the cloud wins when it is the newer side; a delete on this device stays; a delete in the cloud wins over an untouched copy here
  const one = (mine, cloud, same, key) => preferCloud ? (cloud || null)
    : mine ? ((same && (data.gone || {})[key] && !cloud) ? null : mine)
    : ((m.gone || {})[key] ? null : (cloud || null));
  tl.hostPhoto = one(tl.hostPhoto, data.hostPhoto, hostSame, '__host');
  state.customLogo = one(state.customLogo, data.customLogo, logoSame, '__logo');
  return gone;
}
function cloudMediaMarkDirty() {
  if (MEDIA_SYNC.applying) return;
  const h = mediaSig(), m = mMeta(); if (h === m.hash) return;
  setMMeta({ hash: h, at: Date.now(), gone: mediaNoteGone(m), ...mediaSnap() });
  if (SYNC.ready) { clearTimeout(MEDIA_SYNC.timer); MEDIA_SYNC.timer = setTimeout(cloudMediaPush, 8000); }
}
async function mediaFileId() {
  const q = encodeURIComponent(`name='${SYNC_MEDIA_FILE}'`);
  const f = (await (await driveSyncFetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)&pageSize=1`)).json()).files?.[0];
  MEDIA_SYNC.lastMod = f?.modifiedTime || '';
  return f?.id || '';
}
async function cloudMediaPush() {
  if (MEDIA_SYNC.busy || SYNC.blocked || !hasSyncAccount() || !hasSyncPass()) return;
  const m = mMeta(); if (!m.at || (m.pushedAt || 0) >= m.at) return;
  MEDIA_SYNC.busy = true;
  try {
    const id = await mSyncFileId();
    // Another device wrote the photos file since this device last read/wrote it: pull + merge first (the pull pushes after).
    if (id && MEDIA_SYNC.lastMod !== (m.remoteMod || '')) { MEDIA_SYNC.busy = false; return await cloudMediaPull(); }
    const body = JSON.stringify({ updatedAt: m.at, enc: await aesEncryptPayload(JSON.stringify(mediaPayload()), syncPass()) });
    let f; try { f = await mSyncUpload(id, body); } catch (e) { if (!e.conflict) throw e; MEDIA_SYNC.busy = false; return await cloudMediaPull(); }
    setMMeta({ pushedAt: m.at, seen: m.at, remoteMod: (f && f.modifiedTime) || '', bytes: body.length, ...mediaSnap() });
  } catch (e) { MEDIA_SYNC.err = syncLog('media: ', e); }
  MEDIA_SYNC.busy = false; try { paintSyncBtn(); } catch (e) {}
}
async function cloudMediaPull() {
  if (MEDIA_SYNC.busy || SYNC.blocked || !hasSyncAccount() || !hasSyncPass()) return;
  MEDIA_SYNC.busy = true; MEDIA_SYNC.err = '';
  let push = false, legacyM = false;
  try {
    const id = await mSyncFileId(), m = mMeta(), tl = state.thumbLab, has = () => (tl.hostBank || []).length || tl.hostPhoto || state.customLogo;
    if (!id) { MEDIA_SYNC.cloud = 0; setMMeta({ synced: true }); if (has()) { setMMeta({ at: Date.now(), pushedAt: 0 }); push = true; } }
    else if (m.synced && MEDIA_SYNC.lastMod && m.remoteMod === MEDIA_SYNC.lastMod) { // photos unchanged in the cloud: no re-download
      if ((m.at || 0) > (m.pushedAt || 0)) push = true;
    } else {
      const remote = (await mSyncRead(id)) || {};
      let data;
      try { const d = await syncDecrypt(remote.enc); data = JSON.parse(d.text); legacyM = d.legacy; setMMeta({ remoteMod: MEDIA_SYNC.lastMod }); }
      catch (e) {
        if ((m.synced || has()) && await mSyncSetAside(id)) {
          setMMeta({ synced: true, at: Date.now(), pushedAt: 0 });
          MEDIA_SYNC.err = '';
          MEDIA_SYNC.busy = false;
          await cloudMediaPush();
          return;
        }
        syncDecryptFailed(); throw e;
      }
      MEDIA_SYNC.cloud = (data.hostBank || []).length;
      const apply = (fn) => { MEDIA_SYNC.applying = true; fn(); saveStateNow(); MEDIA_SYNC.applying = false; try { renderAll(); } catch (e) {} };
      if (!m.synced) { // first sync on this device: merge, keep photos from both (minus ones deleted elsewhere)
        let gone = {};
        apply(() => { gone = mediaMergeApply(data, m); });
        setMMeta({ synced: true, hash: mediaSig(), at: Date.now(), pushedAt: 0, seen: remote.updatedAt || 0, gone, ...mediaSnap() }); push = true;
      } else if (m.seen != null ? (remote.updatedAt || 0) !== m.seen : (remote.updatedAt || 0) > (m.at || 0)) { // cloud differs from what this device last pulled/pushed
        if ((m.at || 0) > (m.pushedAt || 0)) { // both devices changed photos: join them photo by photo (deletes on either side stay deleted), then upload
          let gone = {};
          apply(() => { gone = mediaMergeApply(data, m); });
          setMMeta({ synced: true, hash: mediaSig(), at: Date.now(), pushedAt: remote.updatedAt || 0, seen: remote.updatedAt || 0, gone, ...mediaSnap() }); push = true;
        } else {
          let gone = {};
          apply(() => { gone = mediaMergeApply(data, m, { preferCloud: true }); });
          setMMeta({ synced: true, hash: mediaSig(), at: remote.updatedAt, pushedAt: remote.updatedAt, seen: remote.updatedAt || 0, gone, ...mediaSnap() });
        }
      } else if ((m.at || 0) > (m.pushedAt || 0)) push = true;
      if (legacyM) { setMMeta({ at: Date.now(), pushedAt: 0 }); push = true; }
    }
  } catch (e) { MEDIA_SYNC.applying = false; MEDIA_SYNC.err = syncLog('media: ', e); }
  MEDIA_SYNC.busy = false;
  if (push) await cloudMediaPush();
}
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => { window.__ssiroLastInputAt = Date.now(); }, { capture: true, passive: true }));
window.__ssiroShownAt = Date.now();
document.addEventListener('visibilitychange', () => { if (!document.hidden) window.__ssiroShownAt = Date.now(); });
// v232: saveState is called from ~270 places, often on every key or tap. Calls within a moment are joined into one
// write (at most 1.5 s apart while he keeps typing); anything pending is written when the page is hidden or closed.
let __saveT = 0, __saveFirst = 0, __saveOff = false;
function saveState() {
  if (__saveOff) return;
  if (!__saveFirst) __saveFirst = Date.now();
  clearTimeout(__saveT);
  if (Date.now() - __saveFirst > 1500) { saveStateFlush(); return; }
  __saveT = setTimeout(saveStateFlush, 350);
}
function saveStateFlush() { clearTimeout(__saveT); __saveT = 0; __saveFirst = 0; if (!__saveOff) saveStateNow(); }
window.__ssiroSaveCancel = (stop = false) => { clearTimeout(__saveT); __saveT = 0; __saveFirst = 0; if (stop) __saveOff = true; }; // a wipe: nothing old is written back (stop = the page reloads next)
window.__ssiroSaveFlush = () => { if (__saveT) saveStateFlush(); };
try {
  addEventListener('pagehide', () => window.__ssiroSaveFlush());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') window.__ssiroSaveFlush(); });
} catch (e) {}
function saveStateNow() {
  try { if (window.ssiroRememberCid) window.ssiroRememberCid(state.oauth && state.oauth.clientId); } catch (e) {} // public Client ID: kept in plain storage so a logout or lost vault never asks for it again
  if (!VAULT_READY) return;
  try { if (typeof thumbPhotoPersistSoon === 'function') thumbPhotoPersistSoon(); } catch (e) {}
  try { if (typeof thumbWorkPersistSoon === 'function') thumbWorkPersistSoon(); } catch (e) {} // v232: ideas, designs and returned thumbnails too // v225: his photos are kept on this device
  // only real work counts (a tap or key in the last 2 minutes), not background saves while the tab is left open
  if (state.activeTab === 'thumbnail' && (state.thumbLab.manualTitle || state.thumbLab.concepts?.length) && Date.now() - (window.__ssiroLastInputAt || 0) < 120000) state.thumbLab.lastWorkAt = Date.now();
  const corePayload = {
    autopilot: state.autopilot,
    dailySafeCap: state.dailySafeCap,
    scheduleHours: state.scheduleHours,
    providers: state.providers.map(p => ({ id: p.id, apiKey: venc(p.apiKey, `prov_${p.id}`), model: p.model, enabled: p.enabled, status: p.status, testedAt: p.testedAt || 0, ms: p.ms || 0, err: p.err ? { status: p.err.status || 0, msg: String(p.err.msg || '').replace(/(sk-|AIza|gsk_|nvapi-|ghp_|github_pat_)[\w-]+/g, '•••').slice(0, 160), code: p.err.code || '' } : null })),
    theme: state.theme,
    selectedChannel: state.selectedChannel,
    repurposeMode: state.repurposeMode,
    repurposeTone: state.repurposeTone,
    repurposeFocus: (state.repurposeFocus || '').slice(0, 140),
    repurposePosted: Object.fromEntries(Object.entries(state.repurposePosted || {}).slice(-7)),
    fixHistory: state.fixHistory || {},
    videoStats: state.videoStats || {},
    lastImpactTrackAt: state.lastImpactTrackAt || 0,
    ctrIsPct: Boolean(state.ctrIsPct),
    impactTrackLog: state.impactTrackLog || null,
    brandKit: state.brandKit || null,
    refNiches: state.refNiches || [],
    refDismissed: (state.refDismissed || []).slice(-600),
    refAutoCollect: state.refAutoCollect !== false,
    refAutoAt: state.refAutoAt || 0,
    refNicheQuery: state.refNicheQuery || '',
    repliedComments: Object.fromEntries(Object.entries(state.repliedComments || {}).slice(-250)),
    commentScope: state.commentScope || 'channel',
    commentBrain: (() => { const b = state.commentBrain; return b && typeof b === 'object' ? { ...b, people: Object.fromEntries(Object.entries(b.people || {}).slice(-500)), wa: { ...(b.wa || {}), key: venc(b.wa?.key || '', 'cb_wa') } } : undefined; })(),
    pcEngineUrl: state.pcEngine.url,
    revenueNiche: state.revenueNiche,
    revenueCurrency: state.revenueCurrency,
    autoClean: state.autoClean !== false,
    lastAutoCleanAt: state.lastAutoCleanAt || 0,
    thumbLabMeta: {
      expressionOverride: state.thumbLab.expressionOverride || 'auto', expressionAuto: state.thumbLab.expressionAuto || '',
      inputMode: state.thumbLab.inputMode,
      manualTitle: (state.thumbLab.manualTitle || '').slice(0, 220),
      sizeRatio: state.thumbLab.sizeRatio,
      exportFmt: state.thumbLab.exportFmt || 'jpg',
      customW: state.thumbLab.customW || 0, customH: state.thumbLab.customH || 0, lastSendTarget: state.thumbLab.lastSendTarget || '',
      selectedFont: state.thumbLab.selectedFont,
      refId: state.thumbLab.refId || '',
      formatId: state.thumbLab.formatId,
      subStyleId: state.thumbLab.subStyleId,
      subStyleLock: Boolean(state.thumbLab.subStyleLock),
      intent: state.thumbLab.intent,
      mood: state.thumbLab.mood,
      lineMode: state.thumbLab.lineMode,
      wikiQuery: (state.thumbLab.wikiQuery || '').slice(0, 140),
      photoCategory: state.thumbLab.photoCategory || 'all',
      selectedWikiUrls: (state.thumbLab.selectedWikiUrls || []).slice(0, 7),
      photoMeta: Object.fromEntries(Object.entries(state.thumbLab.photoMeta || {}).filter(([u]) => !u.startsWith('data:') && (state.thumbLab.selectedWikiUrls || []).includes(u))),
      photoMissing: (state.thumbLab.photoMissing || []).slice(0, 6),
      photoTopicKey: (state.thumbLab.photoTopicKey || '').slice(0, 220),
      docSig: String(state.thumbLab.docSig || '').slice(0, 200), docName: String(state.thumbLab.docName || '').slice(0, 200), // v232: a document keeps its topic after reload
      strictPhotoLock: state.thumbLab.strictPhotoLock,
      lastWorkAt: state.thumbLab.lastWorkAt || 0,
      doneAt: state.thumbLab.doneAt || 0,
      deepBrief: state.thumbLab.deepBrief || null,
      titleAI: state.thumbLab.titleAI || null,
      formatLock: Boolean(state.thumbLab.formatLock),
      intentLock: Boolean(state.thumbLab.intentLock),
      textMode: thumbTextMode(state.thumbLab),
      textModeSet: Boolean(state.thumbLab.textModeSet),
      textModeV224: Boolean(state.thumbLab.textModeV224),
      debatePhotoMode: state.thumbLab.debatePhotoMode || '',
      sentFor: String(state.thumbLab.sentFor || ''),
      sentAt: Number(state.thumbLab.sentAt) || 0,
      photoRoles: (state.thumbLab.photoRoles && typeof state.thumbLab.photoRoles === 'object') ? state.thumbLab.photoRoles : {},
      oppInfo: (state.thumbLab.oppInfo && typeof state.thumbLab.oppInfo === 'object') ? state.thumbLab.oppInfo : {},
      pixabayKey: venc(state.thumbLab.pixabayKey, 'tl_pixabay'),
      pexelsKey: venc(state.thumbLab.pexelsKey, 'tl_pexels')
    },
    ssiroSmartMeta: {
      botName: state.ssiroSmart.botName,
      botRefreshToken: venc(state.ssiroSmart.botRefreshToken, 'bot_rt'),
      botToken: Date.now() < (state.ssiroSmart.botTokenExp || 0) ? venc(state.ssiroSmart.botToken, 'bot_at') : '', botTokenExp: Number(state.ssiroSmart.botTokenExp) || 0, botSetUpAt: Number(state.ssiroSmart.botSetUpAt) || 0, // v232: survives a reload within its hour
      channelKnowledge: (state.ssiroSmart.channelKnowledge || '').slice(0, 1500),
      quickText: (state.ssiroSmart.quickText || '').slice(0, 2000),
      promoText: (state.ssiroSmart.promoText || '').slice(0, 1500),
      liveMins: state.ssiroSmart.liveMins,
      autoEndMins: state.ssiroSmart.autoEndMins || 0,
      quotaBudget: state.ssiroSmart.quotaBudget,
      autoBanOnRepeat: state.ssiroSmart.autoBanOnRepeat,
      cooldownSec: state.ssiroSmart.cooldownSec,
      quotaUsed: Number(state.ssiroSmart.quotaUsed) || 0,
      quotaDay: state.ssiroSmart.quotaDay || '',
      voiceListen: Boolean(state.ssiroSmart.voiceListen),
      mode: state.ssiroSmart.mode === 'auto' ? 'auto' : 'suggest' // v232: his Auto / Ask choice is kept
    },
    oauth: {
      clientId: venc(state.oauth.clientId, 'oa_cid'),
      ytApiKey: venc(state.oauth.ytApiKey, 'oa_ytk'),
      clientSecret: venc(state.oauth.clientSecret, 'oa_sec'),
      refreshToken: venc(state.oauth.refreshToken, 'oa_rt'),
      accessToken: vaultEncryptStr(state.oauth.accessToken || ''),
      tokenExpiresAt: Number(state.oauth.tokenExpiresAt || 0),
      loggedIn: Boolean(state.oauth.loggedIn || state.oauth.connected),
      quickHandle: state.oauth.quickHandle,
      connected: Boolean(state.oauth.connected && state.oauth.accessToken),
      channelTitle: state.oauth.channelTitle
    }
  };
  const fullChannelsForIdb = state.savedChannels.map(ch => ({
    id: ch.id,
    title: ch.title,
    email: ch.email || '',
    avatar: ch.avatar || '',
    subs: ch.subs || '',
    typeVerified: ch.typeVerified || 0,
    handle: ch.handle || '',
    about: String(ch.about || '').slice(0, 3000),
    accessToken: vaultEncryptStr(ch.accessToken || ''),
    tokenExpiresAt: Number(ch.tokenExpiresAt || 0),
    refreshToken: venc(ch.refreshToken || '', `ch_rt_${ch.id}`),
    realAnalytics: ch.realAnalytics || null,
    channelBrain: ch.channelBrain || null,
    auditHistory: (ch.auditHistory || []).slice(-14),
    auditReport: String(ch.auditReport || '').slice(0, 14000), // v231: each channel keeps its own Growth Plan (kept after reload)
    lastAuditAt: Number(ch.lastAuditAt || 0), lastAuditBy: ch.lastAuditBy || '',
    videos: (ch.videos || []).slice(0, 200).map(vid => buildCompactVideoForStorage(vid, 5000))
  }));
  const fullIdbPayload = {
    ...corePayload,
    customLogo: state.customLogo,
    hostPhoto: state.thumbLab.hostPhoto,
    hostBank: state.thumbLab.hostBank || [],
    chatMessages: (state.chatMessages || []).slice(-30),
    scriptTopic: state.scriptTopic,
    scriptResult: (state.scriptResult || '').slice(0, 8000),
    radarQuery: state.radarQuery,
    radarResults: (state.radarResults || []).slice(0, 15),
    competitors: state.competitors || [],
    planner: state.planner || [],
    evidence: state.evidence || [],
    evidenceScanned: state.evidenceScanned || [],
    posterHistory: state.posterHistory || [],
    posterIdeas: state.posterIdeas || {},
    uploadPilot: state.uploadPilot || null,
    channelKits: state.channelKits || {},
    uiLayout: state.uiLayout || {},
    manager: state.manager || null,
    thumbConceptLog: (state.thumbConceptLog || []).slice(-150),
    thumbFeedback: (state.thumbFeedback || []).slice(-80),
    ideaBank: state.ideaBank || [],
    compVideos: (state.compVideos || []).slice(0, 60),
    compScannedAt: state.compScannedAt || 0,
    videoXray: Object.fromEntries(Object.entries(state.videoXray || {}).slice(-15)),
    scriptBp: state.scriptBp || null,
    repurposeResult: state.repurposeResult,
    clipperLab: {
      platform: state.clipperLab.platform,
      outputDir: state.clipperLab.outputDir,
      sourceUrl: state.clipperLab.sourceUrl,
      clipFormat: state.clipperLab.clipFormat,
      compressTargetMb: state.clipperLab.compressTargetMb,
      voicePolish: state.clipperLab.voicePolish,
      watermarkText: state.clipperLab.watermarkText || '',
      burnCaptions: Boolean(state.clipperLab.burnCaptions),
      fadeEdges: state.clipperLab.fadeEdges !== false,
      studioTimestamps: state.clipperLab.studioTimestamps,
      smartBleep: state.clipperLab.smartBleep,
      autoRecommendStyle: state.clipperLab.autoRecommendStyle,
      selectedSkills: state.clipperLab.selectedSkills
    },
    savedChannels: fullChannelsForIdb
  };

  // Mirror complete state in IndexedDB (high capacity & survives mobile localStorage pressure)
  idbWriteSnapshot(fullIdbPayload).catch(() => {});

  // Guarantee Core Vault (API Keys, OAuth Client ID, Fix History) saves FIRST in localStorage
  try { localStorage.setItem(CORE_STORAGE_KEY, JSON.stringify(corePayload)); } catch (e) {}

  // Save base64 images separately so quota overflow on a large photo never kills API keys or channels
  try {
    localStorage.setItem(MEDIA_STORAGE_KEY, JSON.stringify({
      customLogo: state.customLogo || null,
      hostPhoto: state.thumbLab.hostPhoto || null,
      hostBank: state.thumbLab.hostBank || []
    }));
  } catch (e) { /* keep in IndexedDB if too large for localStorage */ }

  // Save slimmed main state to localStorage with automatic progressive video cap if quota is tight
  const lsPayload = {
    ...fullIdbPayload,
    customLogo: null,
    hostPhoto: null,
    hostBank: null,
    savedChannels: state.savedChannels.map(ch => ({
      ...fullChannelsForIdb.find(x => x.id === ch.id),
      videos: (ch.videos || []).slice(0, 80).map(vid => buildCompactVideoForStorage(vid, 2500))
    }))
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lsPayload));
  } catch (e1) {
    try {
      lsPayload.savedChannels = lsPayload.savedChannels.map(ch => ({
        ...ch,
        videos: (ch.videos || []).slice(0, 30).map(vid => buildCompactVideoForStorage(vid, 120))
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lsPayload));
    } catch (e2) {
      // Core Vault + IndexedDB still preserved safely!
    }
  }
  try { cloudSyncMarkDirty(); } catch (e) {}
  try { cloudMediaMarkDirty(); } catch (e) {}
}

