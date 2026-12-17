// ============================================================================
// THUMBNAIL LAYOUT CONCEPT LIBRARY + ROTATION
// Each concept = a different composition (who stands where, camera, light).
// The AI picks from a fresh, topic-matched menu; recently used concepts are
// pushed back so the channel never shows the same template again and again.
// fam = visual family: two picks of one generation never share a family.
// people: 'two' (needs 2 sides) | 'host' (creator) | 'any' | 'none'
// ============================================================================
const THUMB_CONCEPT_LIBRARY = {
  debate: [
    { id: 'db_diag_split', fam: 'split', people: 'two', name: 'Diagonal Face-Off', hi: 'तिरछी रेखा से बँटा फ्रेम, दोनों चेहरे आमने-सामने', layout: 'Frame split by one clean diagonal line. Creator large on one half, the other side (second person, or the claim object) on the other half; both look toward the divide. Headline across the top band.', camera: '50mm eye level, both faces chest-up', light: 'warm key on creator side, cool key on the other side', palette: 'warm amber vs cool teal + white', mock: 'split_diagonal', text: 'left', tags: 'बनाम|vs|जवाब|reply' },
    { id: 'db_panel_stage', fam: 'panel', people: 'any', name: 'Big Panel Stage', hi: 'बड़ा डिबेट मंच, कई वक्ता, आगे होस्ट', layout: 'Wide debate stage: 3-5 speakers at desks in a row (background ones soft and anonymous), creator sharp in the front-right third, topic object glowing on a screen behind. Headline on the left dark area.', camera: '28mm wide, slight low angle', light: 'stage spotlights from above, haze, audience dark', palette: 'charcoal + stage gold + white', mock: 'imax_depth', text: 'left', tags: 'पैनल|panel|महा|बड़ी बहस|शास्त्रार्थ' },
    { id: 'db_caller_host', fam: 'call', people: 'two', name: 'Live Caller vs Host', hi: 'स्टूडियो में होस्ट, दूसरी तरफ़ फ़ोन/वीडियो-कॉल पर कॉलर', layout: 'Creator in a live studio on one side with headphones or mic; the caller appears inside a phone or video-call window on the other side (soft silhouette if no photo). A thin live-call bar between them. Headline above the call window.', camera: '35mm, creator chest-up, call window tilted 8 degrees', light: 'studio key on creator, screen glow on the call window', palette: 'deep navy + live red + white', mock: 'split_diagonal', text: 'right', tags: 'कॉल|caller|call|लाइव|live' },
    { id: 'db_evidence_slam', fam: 'evidence', people: 'host', name: 'Evidence Slam', hi: 'होस्ट सबूत (किताब/शिलालेख) कैमरे की ओर दिखाता, विरोधी धुंधला पीछे', layout: 'Creator pushes the key evidence (book, inscription photo, artifact) toward the lens so it is big and sharp in the foreground; the opposing side is a blurred figure or claim in the background. Headline on the clean side.', camera: '35mm close, strong foreground depth', light: 'hard key on the evidence, background 2 stops darker', palette: 'charcoal + signal yellow + white', mock: 'spotlight_hero', text: 'left', tags: 'प्रमाण|सबूत|proof|evidence|ग्रंथ|किताब' },
    { id: 'db_scales', fam: 'scale', people: 'any', name: 'Scales of Proof', hi: 'तराज़ू: एक पलड़े पर दावा, दूसरे पर भारी प्रमाण', layout: 'A large brass balance scale in the centre: the claim side rises (light, empty), the evidence side sinks (heavy, real evidence object). Creator beside the scale on one third, judging it. Headline above the light side.', camera: '50mm, scale centred, slight low angle', light: 'museum spotlight on the scale, dark backdrop', palette: 'deep slate + antique brass + ivory', mock: 'explainer_diagram', text: 'left', tags: 'दावा|claim|तर्क|सत्य' },
    { id: 'db_courtroom', fam: 'court', people: 'host', name: 'Courtroom Exhibit', hi: 'अदालत जैसा दृश्य, होस्ट सबूत-बोर्ड की ओर इशारा करता', layout: 'Courtroom-style scene: creator as the advocate on one side pointing at an exhibit stand that holds the evidence; the opposing chair is empty or dim. Headline in the upper dark wood area.', camera: '35mm, slightly low', light: 'warm window light on the exhibit, rest in shadow', palette: 'dark walnut + warm gold + cream', mock: 'imax_depth', text: 'right', tags: 'आरोप|अदालत|फ़ैसला|verdict|court' },
    { id: 'db_chess', fam: 'game', people: 'any', name: 'Chessboard Checkmate', hi: 'शतरंज: प्रमाण वाला मोहरा चेकमेट करता', layout: 'Close view of a chessboard: one piece is replaced by a tiny model of the key evidence and is giving checkmate; hands or the two sides softly visible at the edges. Headline in the dark top area.', camera: '85mm macro, shallow depth', light: 'single overhead spot on the winning piece', palette: 'black + ivory + one red accent', mock: 'spotlight_hero', text: 'left', tags: 'चाल|जीत|हार|checkmate|strategy' },
    { id: 'db_ring_corners', fam: 'arena', people: 'two', name: 'Two Corners Arena', hi: 'मंच के दो कोनों में दोनों पक्ष, बीच में विषय रोशनी में', layout: 'Symmetric arena: each side stands in its own corner light (no fighting, no violence), and the topic object floats in a central spotlight between them. Headline at the top centre.', camera: '24mm wide, symmetric', light: 'two corner spotlights, centre glow', palette: 'black + crimson + gold', mock: 'split_diagonal', text: 'top', tags: 'मुकाबला|चुनौती|challenge|टक्कर' },
    { id: 'db_over_shoulder', fam: 'pov', people: 'two', name: 'Over-the-Shoulder Reply', hi: 'विरोधी के कंधे के पीछे से, सामने होस्ट जवाब देता', layout: 'Shot from behind the opponent\'s shoulder (out of focus, anonymous back of head); the creator faces the camera, sharp, answering. Headline on the side away from the creator.', camera: '85mm over-shoulder, f/2 blur', light: 'soft key on creator, opponent in silhouette', palette: 'deep teal + warm skin + white', mock: 'spotlight_hero', text: 'left', tags: 'जवाब|reply|उत्तर|प्रश्न' },
    { id: 'db_podium_duel', fam: 'stage', people: 'two', name: 'Podium Duel', hi: 'दो पोडियम, मंच की रोशनी, सामने दर्शकों की परछाइयाँ', layout: 'Two podiums facing each other on a stage, audience silhouettes in the foreground bottom, a large screen behind with the topic visual. Headline over the screen area.', camera: '28mm from the audience, slight low', light: 'cool stage wash + warm podium spots', palette: 'midnight blue + gold + white', mock: 'imax_depth', text: 'top', tags: 'मंच|stage|शास्त्रार्थ|डिबेट' },
    { id: 'db_question_wall', fam: 'paper', people: 'host', name: 'Torn Question vs Answer', hi: 'एक तरफ़ फटा कागज़ (सवाल), दूसरी तरफ़ होस्ट और उत्तर-ग्रंथ', layout: 'One side shows a torn paper or post shape (no readable text) that stands for the opponent\'s question; the other side shows the creator holding the answer book or evidence. Headline above the paper.', camera: '50mm, flat-lay paper + portrait', light: 'cold light on the paper, warm light on the answer', palette: 'cold grey vs warm amber + white', mock: 'split_diagonal', text: 'left', tags: 'सवाल|प्रश्न|question|पूछा' },
    { id: 'db_reaction_inset', fam: 'inset', people: 'host', name: 'Reaction + Clip Inset', hi: 'होस्ट का बड़ा रिएक्शन, कोने में विरोधी क्लिप का छोटा फ्रेम', layout: 'Creator\'s big expressive face fills one half; a small tilted TV or phone frame in the opposite upper corner shows the opponent\'s clip (silhouette or attached photo). Headline under the inset.', camera: '50mm close-up, inset tilted 6 degrees', light: 'bright key on face, screen glow on inset', palette: 'black + electric yellow + white', mock: 'spotlight_hero', text: 'right', tags: 'वीडियो|क्लिप|clip|दावा|reaction' },
    { id: 'db_timeline_clash', fam: 'timeline', people: 'any', name: 'Timeline Clash', hi: 'दोनों पक्षों के बीच समय-रेखा: दावे की तारीख बनाम प्रमाण की तारीख', layout: 'A glowing horizontal timeline runs between the two sides: one marker for the claim\'s date, one for the evidence\'s date, the gap highlighted. Creator on one end. Headline above the timeline.', camera: '35mm, timeline in perspective', light: 'cool ambient + warm glow on the evidence marker', palette: 'navy + amber + white', mock: 'explainer_diagram', text: 'top', tags: 'साल|वर्ष|सदी|प्राचीन|पुराना|year|century|\\d{3,4}' },
    { id: 'db_stream_grid', fam: 'grid', people: 'any', name: 'Live Stream Grid', hi: 'लाइव स्ट्रीम: बड़ा होस्ट टाइल, साथ में कई कॉलर टाइल', layout: 'Live-stream layout: one big tile for the creator, 2-3 smaller caller tiles (anonymous silhouettes unless photos attached) stacked on the other side, a subtle live dot. Headline across the bottom band.', camera: '35mm webcam look, crisp', light: 'screen-lit faces, dark UI frame', palette: 'graphite + live red + white', mock: 'podcast_desk', text: 'bottom', tags: 'लाइव|live|स्ट्रीम|कॉलर|चर्चा' },
    { id: 'db_one_vs_many', fam: 'crowd', people: 'host', name: 'One vs Many', hi: 'एक तरफ़ अकेला होस्ट, दूसरी तरफ़ सवालों/परछाइयों की भीड़', layout: 'Creator stands alone, sharp and calm, on one side; the other side is a crowd of dark anonymous silhouettes or floating question marks. Headline over the crowd side.', camera: '35mm, creator full-chest, crowd soft', light: 'warm rim on creator, crowd in cold shadow', palette: 'cold grey-blue + warm gold', mock: 'imax_depth', text: 'right', tags: 'सब|सभी|हज़ारों|चुनौती|open debate|खुली' }
  ],
  podcast: [
    { id: 'pc_two_mics', fam: 'table', people: 'two', name: 'Two Mics Table', hi: 'टेबल पर दो माइक, होस्ट और मेहमान आमने-सामने', layout: 'Host and guest seated across a studio table, boom-arm mics in the foreground corners, both faces large. Headline in the top dark area.', camera: '35mm eye level', light: 'warm tungsten practicals + rim light', palette: 'warm brown + amber + cream', mock: 'podcast_desk', text: 'top', tags: '' },
    { id: 'pc_guest_spot', fam: 'spot', people: 'any', name: 'Guest Spotlight', hi: 'मेहमान पर स्पॉटलाइट, होस्ट धुंधला किनारे', layout: 'Guest (or creator when solo) big and sharp in a spotlight at the mic; the other person soft at the frame edge. Headline on the dark side.', camera: '85mm close-up', light: 'single hard spotlight, black background', palette: 'black + warm gold', mock: 'spotlight_hero', text: 'left', tags: 'मेहमान|guest|विशेषज्ञ|expert' },
    { id: 'pc_topic_center', fam: 'object', people: 'any', name: 'Topic on the Table', hi: 'टेबल के बीच विषय की वस्तु, दोनों ओर लोग', layout: 'The topic object (book, artifact, map) sits glowing in the centre of the studio table; people on both sides lean toward it. Headline above the object.', camera: '28mm from table height', light: 'glow from the object, soft studio fill', palette: 'deep teal + amber', mock: 'imax_depth', text: 'top', tags: 'ग्रंथ|किताब|book|map' },
    { id: 'pc_wide_set', fam: 'set', people: 'any', name: 'Wide Studio Set', hi: 'पूरा स्टूडियो सेट, गहराई के साथ', layout: 'Wide cinematic studio set with shelves, neon accent and depth; speakers small-medium in the middle, topic visual on a background screen. Headline on the left wall.', camera: '24mm wide', light: 'practical lamps + one accent colour', palette: 'graphite + teal accent + warm', mock: 'imax_depth', text: 'left', tags: '' },
    { id: 'pc_lean_in', fam: 'close', people: 'host', name: 'Lean-In Close-Up', hi: 'माइक की ओर झुका गंभीर चेहरा, बहुत क़रीब से', layout: 'Extreme close-up of the creator leaning into a condenser mic, intense eyes, mic grille sharp in the foreground. Headline on the empty side.', camera: '100mm tight', light: 'low-key side light', palette: 'black + deep red + white', mock: 'spotlight_hero', text: 'right', tags: 'गंभीर|सच|confession|खुलासा' },
    { id: 'pc_silhouette', fam: 'silhouette', people: 'any', name: 'Studio Silhouettes', hi: 'माइक के पीछे दो परछाइयाँ, बीच में विषय की रोशनी', layout: 'Two silhouettes at mics against a bright topic visual behind them (backlit), only the creator\'s face partly lit. Headline in the bright centre top.', camera: '35mm, backlit', light: 'strong backlight, rim only', palette: 'black + topic colour glow', mock: 'imax_depth', text: 'top', tags: 'रहस्य|mystery' },
    { id: 'pc_split_backdrop', fam: 'split', people: 'two', name: 'Split with Topic Backdrop', hi: 'दो चेहरे, पीछे बड़ा विषय-चित्र', layout: 'Host and guest as two large chest-up portraits on left and right, a big topic image (monument, map, inscription) blended behind them. Headline across the middle-top.', camera: '50mm, both portraits same scale', light: 'matched rim light both sides', palette: 'earth ochre + slate + white', mock: 'podcast_desk', text: 'top', tags: '' },
    { id: 'pc_headphones', fam: 'gear', people: 'host', name: 'Headphones & Waveform', hi: 'हेडफ़ोन लगाए होस्ट, पीछे आवाज़ की लहर', layout: 'Creator with headphones, three-quarter view, a subtle audio waveform glow passing behind toward the topic object. Headline over the waveform side.', camera: '50mm three-quarter', light: 'cool key + warm rim', palette: 'navy + cyan + warm', mock: 'spotlight_hero', text: 'left', tags: '' }
  ],
  history: [
    { id: 'hs_monument_scale', fam: 'scale', people: 'any', name: 'Monument Scale', hi: 'विशाल स्मारक, सामने छोटा होस्ट पैमाने के लिए', layout: 'A huge monument or fort fills the background; the creator stands small-medium in the foreground third for scale. Headline in the sky area.', camera: '24mm low angle', light: 'golden hour sun + god-rays', palette: 'sandstone + saffron gold + sky blue', mock: 'imax_depth', text: 'top', tags: 'किला|मंदिर|स्तूप|महल|fort|temple|monument' },
    { id: 'hs_ruler_portrait', fam: 'portrait', people: 'any', name: 'Ruler & Era', hi: 'राजा/व्यक्तित्व की मूर्ति या चित्र, पीछे उसका युग', layout: 'The historical figure\'s statue, coin portrait or painting (from attached evidence) large on one side; the era\'s architecture fades behind; creator small on the other third. Headline on the dark side.', camera: '85mm on the portrait, shallow depth', light: 'museum spotlight + warm haze', palette: 'deep maroon + antique gold + cream', mock: 'spotlight_hero', text: 'left', tags: 'राजा|सम्राट|अशोक|चंद्रगुप्त|king|emperor|रानी|वंश' },
    { id: 'hs_map_route', fam: 'map', people: 'any', name: 'Map & Route', hi: 'पुराना नक्शा, चमकती यात्रा-रेखा, ऊपर विषय', layout: 'An old parchment map in perspective with one glowing route line and 2-3 pins; the key place/object rises from the map. Creator optional at the edge. Headline on the map\'s empty sea area.', camera: '35mm top-down tilt', light: 'warm desk lamp + glowing route', palette: 'parchment + ink brown + gold glow', mock: 'explainer_diagram', text: 'left', tags: 'यात्रा|मार्ग|राज्य|साम्राज्य|route|empire|map|देश' },
    { id: 'hs_then_now', fam: 'split', people: 'none', name: 'Then vs Now', hi: 'एक तरफ़ प्राचीन रूप, दूसरी तरफ़ आज के खंडहर', layout: 'Diagonal transition: one side shows the site as it looked in its era (reconstructed), the other side shows it today. Headline across the seam top.', camera: '35mm, same viewpoint both sides', light: 'warm past vs neutral present', palette: 'warm gold vs cool grey', mock: 'split_diagonal', text: 'top', tags: 'पहले|आज|अब|then|now|खंडहर|ruins' },
    { id: 'hs_manuscript_desk', fam: 'desk', people: 'host', name: 'Scholar\'s Desk', hi: 'पुरानी पांडुलिपि/ग्रंथ पर झुका होस्ट, दीपक की रोशनी', layout: 'Creator at a wooden desk studying an old manuscript or book under lamp light; the open page (no readable fake text) is the bright centre. Headline in the dark upper area.', camera: '50mm, slightly above', light: 'single oil-lamp warm light', palette: 'dark wood + lamp amber + ivory', mock: 'spotlight_hero', text: 'top', tags: 'ग्रंथ|पांडुलिपि|शास्त्र|वेद|पुराण|manuscript|text|book' },
    { id: 'hs_coin_macro', fam: 'macro', people: 'none', name: 'Coin / Seal Macro', hi: 'सिक्का या मुहर बहुत क़रीब से, चमकती किनारी', layout: 'Macro of an ancient coin or seal from the evidence filling half the frame, metal texture razor sharp; a blurred era scene behind. Headline on the other half.', camera: '100mm macro', light: 'raking side light to show relief', palette: 'bronze + black + gold', mock: 'spotlight_hero', text: 'right', tags: 'सिक्का|मुद्रा|मुहर|coin|seal' },
    { id: 'hs_army_horizon', fam: 'epic', people: 'none', name: 'Era on the Horizon', hi: 'क्षितिज पर पुरानी सेना/नगर की परछाई (बिना हिंसा)', layout: 'Epic horizon: silhouettes of an ancient city skyline or marching banners (no blood, no fighting) against a dramatic sky; the key evidence small and sharp in the foreground. Headline in the sky.', camera: '24mm wide horizon', light: 'sunset backlight, dust haze', palette: 'dusk orange + deep purple + gold', mock: 'imax_depth', text: 'top', tags: 'युद्ध|सेना|विजय|war|battle|army' },
    { id: 'hs_timeline_strip', fam: 'timeline', people: 'any', name: 'Era Timeline', hi: 'युगों की समय-रेखा, एक युग चमकता', layout: 'A horizontal strip of 3-4 era images (dark), one of them lit brightly as the answer; creator points at it from one end. Headline above the strip.', camera: '35mm straight-on', light: 'one era spotlit, others dim', palette: 'stone grey + terracotta + cream', mock: 'explainer_diagram', text: 'top', tags: 'काल|युग|सदी|century|era|पहले' },
    { id: 'hs_host_in_era', fam: 'walk', people: 'host', name: 'Host in the Ruins', hi: 'खंडहर/स्थल पर खड़ा होस्ट, हाथ से स्थल दिखाता', layout: 'Creator standing inside the historic site, gesturing toward a carved wall or pillar that is sharp and detailed. Headline on the open sky or wall area.', camera: '35mm, environmental portrait', light: 'natural sun + reflector fill', palette: 'earthy ochre + deep slate + gold', mock: 'imax_depth', text: 'left', tags: 'स्थल|गुफा|site|cave|स्तंभ|pillar' }
  ],
  archaeology: [
    { id: 'ar_trench', fam: 'dig', people: 'any', name: 'Excavation Trench', hi: 'खुदाई का गड्ढा, मिट्टी की परतें, बीच में मिली वस्तु', layout: 'Looking into an excavation trench: soil layers on the walls, grid strings, the found object half-uncovered and sharp in the centre. Creator optional at the trench edge. Headline above the trench.', camera: '24mm from above at 45 degrees', light: 'warm sun + torch on the object', palette: 'earth brown + ochre + white', mock: 'imax_depth', text: 'top', tags: 'खुदाई|उत्खनन|excavation|मिला|found|गड्ढा' },
    { id: 'ar_inscription_loupe', fam: 'loupe', people: 'any', name: 'Inscription Under Loupe', hi: 'शिलालेख पर बड़ा मैग्निफ़ायर, अक्षर साफ़', layout: 'The real inscription from the evidence fills the frame; a large magnifying loupe enlarges one key word/line; creator\'s hand or face at the edge. Headline on the plain stone area.', camera: '85mm, loupe sharp', light: 'raking light to make letters pop', palette: 'stone grey + gold loupe + black', mock: 'spotlight_hero', text: 'left', tags: 'शिलालेख|अभिलेख|लिपि|ब्राह्मी|inscription|edict|script' },
    { id: 'ar_gloved_hand', fam: 'hand', people: 'none', name: 'Artifact in Gloved Hand', hi: 'दस्ताने वाले हाथ में प्राचीन वस्तु, पीछे धुंधली लैब', layout: 'A gloved hand holds the artifact toward the camera, artifact pin-sharp, lab or site softly blurred behind. Headline on the blurred side.', camera: '100mm macro', light: 'clean white key + warm rim', palette: 'white + charcoal + warm gold', mock: 'spotlight_hero', text: 'right', tags: 'मूर्ति|वस्तु|artifact|अवशेष|कंकाल|skull' },
    { id: 'ar_aerial_pins', fam: 'aerial', people: 'none', name: 'Site Aerial + Pins', hi: 'ऊपर से साइट का दृश्य, खोज की जगहों पर निशान', layout: 'Aerial view of the site or landscape with 2-3 glowing pins marking find spots; one inset circle zooms into the main find. Headline in the empty land area.', camera: 'drone top-down', light: 'low sun long shadows', palette: 'olive earth + amber pins + white', mock: 'explainer_diagram', text: 'left', tags: 'स्थल|site|गाँव|नदी|घाटी|valley|हड़प्पा|सिंधु' },
    { id: 'ar_museum_case', fam: 'museum', people: 'any', name: 'Museum Showcase', hi: 'संग्रहालय की काँच-पेटी में वस्तु, स्पॉटलाइट', layout: 'The object sits in a glass museum case under a top spotlight, reflections on glass, dark gallery; creator looking at it from one side. Headline above the case.', camera: '50mm', light: 'top spotlight, dark room', palette: 'black + warm spot + glass blue', mock: 'spotlight_hero', text: 'top', tags: 'संग्रहालय|museum|प्रतिमा|statue' },
    { id: 'ar_script_compare', fam: 'compare', people: 'none', name: 'Script Side-by-Side', hi: 'दो लिपियाँ/अक्षर अगल-बगल, मिलान की रेखाएँ', layout: 'Two scripts or letter forms from the evidence placed side by side with thin connecting lines matching shapes; one match highlighted. Headline above.', camera: 'flat-lay straight down', light: 'even soft light, one highlight', palette: 'parchment + ink + red accent', mock: 'explainer_diagram', text: 'top', tags: 'लिपि|अक्षर|script|ब्राह्मी|खरोष्ठी|भाषा|पाली|संस्कृत' },
    { id: 'ar_layers', fam: 'section', people: 'none', name: 'Layers Cross-Section', hi: 'ज़मीन की परतों का कटाव, हर परत एक युग', layout: 'A cross-section of soil layers like a cake, each layer a period; the key find glows in its layer with a depth marker. Headline at the top sky band.', camera: 'straight-on section', light: 'side light on layers, glow on the find', palette: 'layered browns + amber glow', mock: 'explainer_diagram', text: 'top', tags: 'परत|layer|carbon|कार्बन|डेटिंग|dating|प्राचीनता' },
    { id: 'ar_rubbing', fam: 'paper', people: 'host', name: 'Estampage Reveal', hi: 'शिलालेख की कागज़ी छाप उठाते हाथ, अक्षर उभरते', layout: 'Hands peeling a paper rubbing (estampage) off the stone, the letters appearing on the paper; creator\'s face behind, curious. Headline on the stone area.', camera: '50mm close', light: 'warm side light', palette: 'stone grey + paper white + ink black', mock: 'spotlight_hero', text: 'right', tags: 'शिलालेख|छाप|inscription|अभिलेख' },
    { id: 'ar_field_notes', fam: 'desk', people: 'any', name: 'Field Notebook', hi: 'फ़ील्ड-नोटबुक, स्केच और असली वस्तु साथ में', layout: 'Open field notebook with a sketch of the find next to the real object, a brush and a scale bar; creator optional. Headline on the dark table.', camera: 'top-down 35mm', light: 'warm lantern light', palette: 'dark wood + paper + gold', mock: 'explainer_diagram', text: 'left', tags: 'खोज|discovery|research|शोध' }
  ]
};

// Extra concepts used by every format (keeps any pool from running dry)
const THUMB_CONCEPT_COMMON = [
  { id: 'cm_split_question', fam: 'question', people: 'any', name: 'Question vs Answer', hi: 'एक आधा अँधेरे में सवाल, दूसरा आधा रोशनी में उत्तर', layout: 'Left half in moody shadow holds the question visual; right half is lit with the decisive evidence. Creator crossing the light line. Headline above the dark half.', camera: '50mm', light: 'hard light edge across the frame', palette: 'black + warm gold', mock: 'split_diagonal', text: 'left', tags: 'क्यों|कैसे|क्या|why|how' },
  { id: 'cm_object_hero', fam: 'object', people: 'none', name: 'One Object Hero', hi: 'सिर्फ़ एक वस्तु पूरे फ्रेम में, कोई व्यक्ति नहीं', layout: 'One extraordinary object fills 60% of the frame on clean dark negative space; nothing else. Headline in the negative space.', camera: '85mm macro', light: 'single museum spotlight', palette: 'deep black + object colour + white', mock: 'spotlight_hero', text: 'left', tags: '' },
  { id: 'cm_host_point', fam: 'point', people: 'host', name: 'Host Points at Detail', hi: 'होस्ट उंगली से एक बारीक चीज़ की ओर इशारा करता', layout: 'Creator on one third points directly at one small but crucial detail on the evidence, which is circled once. Headline on the opposite third.', camera: '35mm', light: 'key on face + spot on detail', palette: 'navy + yellow + white', mock: 'spotlight_hero', text: 'right', tags: '' },
  { id: 'cm_reveal_curtain', fam: 'reveal', people: 'any', name: 'Curtain Reveal', hi: 'परदा/पत्थर की परत हटती, पीछे छिपा सच दिखता', layout: 'A curtain, cloth or stone layer is being pulled aside to reveal the hidden evidence glowing behind. Headline over the curtain side.', camera: '35mm', light: 'glow from behind the curtain', palette: 'crimson velvet + gold glow', mock: 'imax_depth', text: 'left', tags: 'छिपा|hidden|रहस्य|सच्चाई' },
  // universal families (spec: before/after, data, minimal type, sequence, cinematic place, extreme close-up, problem/solution, large event)
  { id: 'cm_before_after', fam: 'before_after', people: 'any', name: 'Before / After', hi: 'बायाँ: पहले, दायाँ: बाद में, बीच में साफ़ रेखा', layout: 'Frame split in two by one clean vertical line: left shows the earlier state, right the later state of the same subject, same angle and scale so the change is obvious. Headline over the calmer half.', camera: '35mm, both halves same viewpoint', light: 'left cooler and duller, right warmer and brighter', palette: 'cool grey + warm gold + white', mock: 'split_diagonal', text: 'top', tags: 'पहले|बाद|बदला|before|after|then|now|तब|अब' },
  { id: 'cm_number_hero', fam: 'data', people: 'any', name: 'One Number Hero', hi: 'सामग्री का एक असली नंबर/साल बड़ा, साथ में उसका प्रमाण', layout: 'One real number or year from the material (never a made-up one) is the headline itself, very large; beside it the object or place it belongs to. If the material has no number, use the subject name instead. Nothing else.', camera: '50mm', light: 'clean spotlight on the object', palette: 'charcoal + one bold accent + white', mock: 'spotlight_hero', text: 'left', tags: '\\d|साल|वर्ष|year|प्रतिशत|%|लाख|करोड़' },
  { id: 'cm_minimal_type', fam: 'minimal', people: 'none', name: 'Minimal Typography', hi: 'खाली साफ़ पृष्ठभूमि, बीच में सिर्फ़ हेडलाइन और एक छोटा प्रतीक', layout: 'Plain dark or paper-textured background with lots of empty space; the short headline is the hero; one small real symbol or object of the topic sits beside it. No people, no clutter.', camera: 'flat front view', light: 'soft even light with a gentle vignette', palette: 'off-black + cream + one accent', mock: 'spotlight_hero', text: 'left', tags: '' },
  { id: 'cm_sequence', fam: 'sequence', people: 'any', name: 'Story in 3 Panels', hi: 'तीन खाने: शुरू → बीच → अंत, कहानी एक नज़र में', layout: 'Three equal panels left to right show the story in order (start, turn, result) with the same subject in each; thin clean gaps between panels. Headline across the top strip.', camera: 'same lens and scale in every panel', light: 'consistent light across panels, last panel brightest', palette: 'muted earth tones + gold accent', mock: 'explainer_diagram', text: 'top', tags: 'कहानी|यात्रा|कैसे बना|story|journey|timeline|क्रम' },
  { id: 'cm_cinematic_place', fam: 'place', people: 'any', name: 'Cinematic Place', hi: 'विषय की असली जगह फ़िल्म जैसे दृश्य में, गहराई के साथ', layout: 'The real place of the topic as a wide cinematic shot with strong depth (foreground detail, middle subject, far background); creator optional and small. Headline in the open sky or wall area.', camera: '24mm wide, low angle', light: 'golden or blue hour, atmospheric haze', palette: 'teal shadows + warm highlights', mock: 'imax_depth', text: 'top', tags: 'जगह|स्थान|नगर|शहर|place|site|city|गाँव' },
  { id: 'cm_extreme_close', fam: 'macro', people: 'any', name: 'Extreme Close-Up', hi: 'किसी एक बारीक हिस्से का बहुत क़रीब का दृश्य', layout: 'Extreme close-up of one telling detail of the evidence (a carved mark, a seal edge, an eye) filling most of the frame, razor sharp, background dark. Headline on the dark side.', camera: '100mm macro', light: 'raking side light that shows texture', palette: 'black + material colour + white', mock: 'spotlight_hero', text: 'right', tags: 'निशान|बारीक|detail|mark|सबूत' },
  { id: 'cm_problem_solution', fam: 'problem', people: 'any', name: 'Problem → Answer', hi: 'एक तरफ़ समस्या/दावा, दूसरी तरफ़ उसका उत्तर', layout: 'Left side shows the problem or the claim plainly (small red cross); right side shows the answer or the proof (small green tick); the creator, if present, stands at the line between. Headline above the answer side.', camera: '35mm', light: 'left flat and cool, right clear and warm', palette: 'muted red + green + white', mock: 'split_diagonal', text: 'top', tags: 'गलत|सही|दावा|claim|myth|मिथक|सच|उत्तर' },
  { id: 'cm_big_event', fam: 'event', people: 'any', name: 'Large Event', hi: 'बड़ी घटना/भीड़/युद्ध का दृश्य, एक मुख्य बिंदु पर फोकस', layout: 'A large event (gathering, battle, procession) spreads across the background softly; one clear focal subject in the foreground is sharp. Headline in the sky or smoke area.', camera: '28mm, foreground subject sharp', light: 'dramatic backlight through dust or smoke', palette: 'smoky grey + fire orange + white', mock: 'imax_depth', text: 'top', tags: 'युद्ध|सभा|आंदोलन|war|battle|crowd|event|उत्सव' }
];

const THUMB_CONCEPT_LOG_MAX = 150;
const _conceptTopicRe = {
  archaeology: /(पुरातत्व|उत्खनन|खुदाई|शिलालेख|अभिलेख|ब्राह्मी|खरोष्ठी|लिपि|सिक्का|मुद्रा|मुहर|अवशेष|कंकाल|गुफा|स्तूप|हड़प्पा|सिंधु|carbon|excavat|archaeolog|inscription|edict|script|artifact|skull|coin|seal|harappa|indus)/i,
  history: /(इतिहास|राजा|सम्राट|साम्राज्य|वंश|युद्ध|किला|महल|रानी|शासक|मौर्य|गुप्त|अशोक|चंद्रगुप्त|मुग़ल|मुगल|history|king|emperor|empire|dynasty|fort|war|ancient|प्राचीन)/i,
  debate: /(बनाम|\bvs\.?\b|डिबेट|debate|बहस|शास्त्रार्थ|जवाब|reply|rebuttal|कॉलर|caller|खंडन|चुनौती)/i,
  podcast: /(पॉडकास्ट|podcast|interview|इंटरव्यू|बातचीत|मेहमान|guest)/i
};

function getThumbConceptLog() {
  if (!Array.isArray(state.thumbConceptLog)) state.thumbConceptLog = [];
  return state.thumbConceptLog;
}
function logThumbConcepts(ids = [], kind = 'offer', ideas = []) {
  const log = getThumbConceptLog();
  const at = Date.now();
  ids.forEach((id, i) => { if (id || ideas[i]) log.push({ id: id || '', kind, at, ...(ideas[i] ? { idea: String(ideas[i]).slice(0, 150) } : {}) }); });
  if (log.length > THUMB_CONCEPT_LOG_MAX) state.thumbConceptLog = log.slice(-THUMB_CONCEPT_LOG_MAX);
}
// Creator feedback on finished thumbnails (spec 21). Kept as his taste, apart from brand rules; used to steer the next ideas.
const THUMB_FB_TAGS = [['excellent', 'Excellent'], ['good', 'Good'], ['wrong_concept', 'Wrong concept'], ['wrong_images', 'Wrong images'], ['wrong_font', 'Wrong font'], ['wrong_place', 'Wrong placement'], ['wrong_colors', 'Wrong colors'], ['poor_comp', 'Poor composition'], ['too_much_text', 'Too much text'], ['too_artificial', 'Too artificial']];
const THUMB_FB_AVOID = { wrong_concept: 'ideas that miss the point of the video', wrong_images: 'pictures that do not belong to the topic', wrong_font: 'the lettering he disliked', wrong_place: 'headline or subject in an awkward place', wrong_colors: 'colours he disliked', poor_comp: 'crowded or unclear composition', too_much_text: 'too much text', too_artificial: 'an over-processed, fake AI look' };
const thumbSlotSig = (src) => `${String(src || '').length}:${String(src || '').slice(-32)}`;
function thumbSlotFeedback(src) { const sig = thumbSlotSig(src); return (state.thumbFeedback || []).find(f => f.sig === sig) || null; }
function toggleThumbFeedback(idx, tag) {
  const tl = state.thumbLab, src = sanitizeImageUrl((tl.slots || [])[idx]);
  if (!src || !THUMB_FB_TAGS.some(t => t[0] === tag)) return;
  state.thumbFeedback = Array.isArray(state.thumbFeedback) ? state.thumbFeedback : [];
  let f = thumbSlotFeedback(src);
  if (!f) {
    const vr = (tl.variants || []).find(x => x.id === (tl.slotCodes?.[idx] || ['A', 'B', 'C'][idx])) || {};
    f = { sig: thumbSlotSig(src), at: Date.now(), tags: [], layoutId: vr.layoutId || '', hook: String(vr.hook1 || '').slice(0, 60), topic: String(tl.manualTitle || '').slice(0, 70) };
    state.thumbFeedback.push(f);
  }
  const has = f.tags.includes(tag);
  f.tags = f.tags.filter(t => t !== tag && !((tag === 'excellent' && t === 'good') || (tag === 'good' && t === 'excellent')));
  if (!has) f.tags.push(tag);
  f.at = Date.now();
  state.thumbFeedback = state.thumbFeedback.filter(x => x.tags.length).slice(-80);
}
// One line for the AI prompts: what he liked and what to avoid, from his last 30 marks
function thumbFeedbackPromptLine() {
  const fb = (state.thumbFeedback || []).slice(-30);
  if (!fb.length) return '';
  const cnt = {};
  fb.forEach(f => (f.tags || []).forEach(t => { cnt[t] = (cnt[t] || 0) + 1; }));
  const avoid = Object.keys(THUMB_FB_AVOID).filter(k => cnt[k]).sort((a, b) => cnt[b] - cnt[a]).map(k => `${THUMB_FB_AVOID[k]} (${cnt[k]}x)`);
  const liked = [...new Set(fb.filter(f => (f.tags || []).some(t => t === 'excellent' || t === 'good')).map(f => (typeof findThumbConcept === 'function' && f.layoutId ? findThumbConcept(f.layoutId)?.name : '') || '').filter(Boolean))].slice(0, 4);
  if (!avoid.length && !liked.length) return '';
  return `CREATOR FEEDBACK on the creator's past thumbnails (taste only; facts and brand rules still come first):${avoid.length ? ` avoid ${avoid.join(', ')}.` : ''}${liked.length ? ` Liked: ${liked.join(', ')}.` : ''}\n`;
}
window.thumbFeedbackPromptLine = thumbFeedbackPromptLine;

function markThumbConceptUsed(tl = state.thumbLab, vr = null) {
  const c = (vr?.layoutId && tl?.concepts?.find(x => x.layoutId === vr.layoutId)) || tl?.concepts?.[tl.selectedConceptIdx || 0];
  if (!c?.layoutId || tl._lastUsedLayoutId === c.layoutId) return;
  tl._lastUsedLayoutId = c.layoutId;
  logThumbConcepts([c.layoutId], 'used', [[c.main, c.second].filter(Boolean).join('; ')]);
  try { saveState(); } catch (e) {}
}
function findThumbConcept(id) {
  if (!id) return null;
  for (const arr of Object.values(THUMB_CONCEPT_LIBRARY)) { const hit = arr.find(c => c.id === id); if (hit) return hit; }
  return THUMB_CONCEPT_COMMON.find(c => c.id === id) || null;
}
// A second (AI-made or uploaded) person only when the creator himself chose Debate (format or intent) or added a 2nd photo.
// The AI's own guess of "debate" for a topic is not enough: most topics need only the creator and the real evidence.
function thumbOppWanted(tl = {}) {
  return Boolean(tl.opponentPhoto) || (tl.formatLock && tl.formatId === 'debate') || (tl.intentLock && tl.intent === 'debate');
}
// Which concept families fit this video (format + topic words)
function resolveThumbConceptCategories(fmtId = 'documentary', intentId = 'documentary', topicText = '') {
  const t = String(topicText || '');
  const cats = [];
  if (fmtId === 'funny' || intentId === 'funny') return ['funny'];
  if (fmtId === 'debate' || intentId === 'debate' || intentId === 'exposing' || _conceptTopicRe.debate.test(t)) cats.push('debate');
  if (fmtId === 'podcast' || _conceptTopicRe.podcast.test(t)) cats.push('podcast');
  if (_conceptTopicRe.archaeology.test(t)) cats.push('archaeology');
  if (THUMB_SCIENCE_RE.test(t)) cats.push('science');
  if (_conceptTopicRe.history.test(t)) cats.push('history');
  if (!cats.length) cats.push('general'); // an unknown topic is not history
  // Format choice leads; topic categories add variety
  const lead = fmtId === 'debate' ? 'debate' : fmtId === 'podcast' ? 'podcast' : null;
  return [...new Set(lead ? [lead, ...cats] : cats)];
}
// Format sub-styles become concepts too, so explainer/news/mystery keep their own looks
function subStylesAsConcepts(fmtObj) {
  return (fmtObj?.subStyles || []).map(s => ({ id: `ss_${s.id}`, fam: `ss_${s.id}`, people: 'any', name: s.name, hi: s.name, layout: s.blueprint, camera: 'choose the lens that best fits the layout', light: 'choose light that fits the emotion', palette: '', mock: '', text: 'left', tags: '' }));
}
function buildThumbConceptPool(tl, topicText = '') {
  const fmtObj = YT_THUMB_FORMATS_DB[tl.formatId] || YT_THUMB_FORMATS_DB.documentary;
  const intent = getEffectiveThumbIntent(topicText, '', tl);
  const cats = resolveThumbConceptCategories(fmtObj.id, intent.id, topicText);
  const pool = [];
  cats.forEach((c, i) => (THUMB_CONCEPT_LIBRARY[c] || []).forEach(x => pool.push({ ...x, cat: c, lead: i === 0 })));
  if (!['documentary', 'debate', 'podcast', 'funny'].includes(fmtObj.id)) subStylesAsConcepts(fmtObj).forEach(x => pool.push({ ...x, cat: fmtObj.id, lead: true }));
  if (fmtObj.id !== 'funny') THUMB_CONCEPT_COMMON.forEach(x => pool.push({ ...x, cat: 'common', lead: false }));
  if (pool.length < 16 && !cats.includes('general') && fmtObj.id !== 'funny') THUMB_CONCEPT_LIBRARY.general.forEach(x => pool.push({ ...x, cat: 'general', lead: false }));
  const seen = new Set(), two = thumbOppWanted(tl);
  return pool.filter(x => (two || x.people !== 'two') && !seen.has(x.id) && seen.add(x.id));
}
// Scores each concept: topic fit + photo fit + freshness (recent use pushes it back) + a little randomness
function rankThumbConcepts(tl, topicText = '') {
  const pool = buildThumbConceptPool(tl, topicText);
  const log = getThumbConceptLog();
  const fmtId = tl.formatId;
  const hasHost = Boolean(tl.hostPhoto || (tl.hostBank || []).length);
  const twoSides = Boolean(tl.opponentPhoto) || (thumbOppWanted(tl) && tl.debatePhotoMode !== 'symbolic');
  return pool.map(c => {
    let s = 5 + Math.random() * 3 + (c.lead ? 2 : 0);
    if (c.tags) { try { if (new RegExp(c.tags, 'i').test(topicText)) s += 4; } catch (e) {} }
    if (c.people === 'host' && !hasHost) s -= 4;
    if (fmtId === 'debate' && c.people === 'two' && twoSides) s += 5; // a debate shows two people
    if (c.people === 'two' && !twoSides && !hasHost) s -= 3;
    // freshness: look back through history, newest first
    let pos = 0;
    for (let i = log.length - 1; i >= 0; i--) {
      pos++;
      if (log[i].id !== c.id) continue;
      const w = log[i].kind === 'used' ? 1 : 0.4;
      s -= (pos <= 6 ? 22 : pos <= 18 ? 10 : pos <= 40 ? 4 : 1) * w;
    }
    return { ...c, score: +s.toFixed(2) };
  }).sort((a, b) => b.score - a.score);
}
// Picks n concepts, never two from the same visual family
function pickThumbConcepts(tl, topicText = '', n = 6, preferIds = []) {
  const ranked = rankThumbConcepts(tl, topicText);
  const out = [], fams = new Set();
  const take = (c) => { if (!c || out.some(o => o.id === c.id) || fams.has(c.fam)) return; out.push(c); fams.add(c.fam); };
  preferIds.forEach(id => take(ranked.find(r => r.id === id)));
  // layouts offered or used lately wait until the fresh ones are finished
  const log = getThumbConceptLog();
  const lately = new Set([...log.filter(e => e.kind === 'used').slice(-12), ...log.filter(e => e.kind !== 'used').slice(-10)].map(e => e.id));
  ranked.forEach(c => { if (out.length < n && !lately.has(c.id)) take(c); });
  ranked.forEach(c => { if (out.length < n && !lately.has(c.id) && !out.some(o => o.id === c.id)) out.push(c); });
  ranked.forEach(c => { if (out.length < n) take(c); });
  ranked.forEach(c => { if (out.length < n && !out.some(o => o.id === c.id)) out.push(c); });
  return out.slice(0, n);
}
// 2D mockup spec for a concept
function conceptMockSpec(concept, tl, sc = 'A') {
  if (!concept) return null;
  const intent = getEffectiveThumbIntent(tl.manualTitle || '', tl.docText || '', tl);
  const base = inferLayoutSpecFromPrompt(concept.layout, tl.formatId, intent.id, sc, null);
  const mode = concept.mock || base.mode;
  const textSide = concept.text === 'right' || concept.text === 'bottom' || concept.text === 'top' ? concept.text : 'left';
  return { ...base, mode, textSide, subjectSide: mode === 'split_diagonal' || mode === 'podcast_desk' ? 'dual' : (textSide === 'right' ? 'left' : 'right') };
}
// Prompt lines for a concept (used by buildProThumbPrompt)
function conceptPromptLines(concept) {
  if (!concept) return '';
  return `Layout concept "${concept.name}": ${concept.layout} Camera: ${concept.camera}. Light: ${concept.light}.`;
}

// ---------- Topic understanding: YouTube link -> real material ----------
// Only real links count (a bare 11-letter word in a title is NOT a video id).
function thumbLinkVideoId(text) {
  const m = String(text || '').match(/(?:youtube\.com\/(?:watch\?(?:[^\s#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/i);
  return m ? m[1] : '';
}

// Long transcripts: keep the opening plus evenly spaced windows from the rest,
// so the most gripping part is not lost just because it comes late in the video.
function sampleThumbSource(text, max = 6000) {
  const s = String(text || '');
  if (s.length <= max) return s;
  const head = Math.floor(max * 0.3);
  const rest = s.slice(head);
  const windows = 6;
  const win = Math.floor((max - head) / windows) - 8;
  const step = Math.floor((rest.length - win) / (windows - 1));
  const parts = [s.slice(0, head)];
  for (let i = 0; i < windows; i++) parts.push(rest.slice(i * step, i * step + win));
  return parts.join('\n…\n');
}

async function fetchLinkTranscriptViaPc(url) {
  if (typeof pcQuickConnect !== 'function' || !(await pcQuickConnect())) return '';
  const base = String(state.pcEngine?.url || 'http://127.0.0.1:5050').replace(/\/+$/, '');
  const groqKey = (state.providers.find(p => p.id === 'groq')?.apiKey || '').trim();
  const r = await fetchWithTimeout(`${base}/api/yt_transcript`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-SSIRO-PIN': (state.pcEngine.pin || '').trim() },
    body: JSON.stringify({ url, groq_key: groqKey, start_sec: 0, end_sec: 0 })
  }, 300000);
  if (!r.ok) return '';
  const d = await r.json().catch(() => ({}));
  return (d.items || []).map(x => `[${x.tc}] ${x.text}`).join('\n');
}

// Resolves a YouTube link typed in the title box into title + description + transcript.
// Order: own synced video -> YouTube API -> own captions -> PC Engine transcript -> Gemini watches the video.
async function prepareThumbLinkSource(tl, { onStatus = () => {} } = {}) {
  if (!tl || tl.inputMode === 'video') return null;
  const id = thumbLinkVideoId(tl.manualTitle);
  if (!id) { tl.linkSource = null; return null; }
  if (tl.linkSource?.id === id && tl.linkSource.facts) return tl.linkSource;
  const url = `https://www.youtube.com/watch?v=${id}`;
  const own = allVideoLists().flat().find(v => v.id === id);
  let title = own?.title || '', desc = own?.description || '', transcript = own?.transcript || '';
  onStatus('Reading video details…');
  if ((!title || !desc) && typeof hasYtAccess === 'function' && hasYtAccess()) {
    try {
      const d = await ytApiGet('videos', { part: 'snippet', id });
      const sn = d.items?.[0]?.snippet;
      if (sn) { title = title || sn.title || ''; desc = desc || sn.description || ''; }
    } catch (e) {}
  }
  if (!transcript && own && typeof fetchOwnTimedTranscript === 'function') {
    try { transcript = await fetchOwnTimedTranscript(own); } catch (e) {}
  }
  if (!transcript) {
    onStatus('Getting transcript…');
    try { transcript = await fetchLinkTranscriptViaPc(url); } catch (e) {}
  }
  let watched = null;
  if (!transcript && typeof window.SSIRO_geminiVideoJson === 'function') {
    onStatus('Gemini is watching the video…');
    try {
      watched = await window.SSIRO_geminiVideoJson(url, 'Watch this video and return STRICT JSON: {"title":"video title","summaryHindi":"5-7 Hindi sentences: what the video is about, who speaks, what is claimed and shown","mostEngagingHindi":"2-3 Hindi sentences: the single most gripping moment (claim, clash, evidence or reveal) with its timestamp","keyVisuals":"English: the concrete objects, documents, places and people seen on screen"}. Only what is really in the video.');
    } catch (e) {}
  }
  if (watched) {
    title = title || watched.title || '';
    transcript = [watched.summaryHindi, watched.mostEngagingHindi && `Most gripping moment: ${watched.mostEngagingHindi}`, watched.keyVisuals && `On screen: ${watched.keyVisuals}`].filter(Boolean).join('\n');
  }
  const facts = [desc && `Description:\n${desc.slice(0, 1500)}`, transcript && `Transcript:\n${transcript}`].filter(Boolean).join('\n\n');
  if (!title && !facts) { tl.linkSource = null; return null; }
  tl.linkSource = { id, url, title: title || tl.manualTitle, facts: facts || title, hasTranscript: Boolean(transcript) };
  return tl.linkSource;
}
