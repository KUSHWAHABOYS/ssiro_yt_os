// ============================================================================
// SSIRO YT OS — DESCRIPTION KEEPER (v252)
// One rule for every tool that touches a description that already has text:
//   his own words, sources, licence, credits, links and disclaimer stay word for word;
//   only what is missing is added (opening with the keyword, detail, timestamps, related videos,
//   channel links, disclaimer, 3 hashtags), and every part goes to its place in the channel's format.
// lost() compares old and new line by line: if anything of his is missing, nothing is sent to YouTube.
// Pure text functions, no network. Used by Channel Worker, Daily Fix, Upload Autopilot and SEO Surgeon.
// ============================================================================
(function () {
  'use strict';
  const E = '(?=[\\s:：\\-–—.)]|$)';
  const bare = (l) => String(l || '').trim().replace(/^[^\p{L}\p{N}#©]+/u, '').trim();
  const URLS = /https?:\/\/[^\s)>\]]+/gi;
  const urls = (t) => (String(t || '').match(URLS) || []).map(u => u.replace(/[.,;!?]+$/, ''));
  const key = (u) => { try { return canonicalizeUrlKey(u); } catch (e) { return u; } };
  const SRC = new RegExp(`^(sources?|references?|reference books?|referenced links?|bibliography|citations?|further reading|research papers?|स्रोत|स्त्रोत|सोर्स|संदर्भ(?: ग्रंथ| सूची| पुस्तकें)?|सन्दर्भ(?: ग्रंथ| सूची)?|पुस्तक सूची|books? (?:used|referred))${E}`, 'i');
  const LIC = new RegExp(`^(licen[cs]es?|licen[cs]ed under|(?:image|images|photo|photos|video|footage|music|clip|art|artwork|map|font) credits?|credits?|attributions?|image courtesy|courtesy|music(?: by)?|background music|bgm|song|track|copyright|permission|लाइसेंस|लाइसेन्स|क्रेडिट|साभार|सौजन्य|आभार|श्रेय|संगीत|चित्र साभार|फोटो साभार)${E}`, 'i');
  const LIC_MARK = /creative commons|creativecommons\.org|\bCC[\s-]?(?:BY|0)\b|licen[cs]ed under|royalty[- ]free|no copyright (?:music|sound)|public domain/i;
  const DISC = new RegExp(`^((?:general |copyright |legal )?disclaimer|fair use(?: notice| disclaimer)?|अस्वीकरण|डिस्क्लेमर)${E}`, 'i');
  const DISC_MORE = /section 107|fair use|copyright act|कॉपीराइट अधिनियम/i;
  const REL = new RegExp(`^(other videos?|also watch|watch also|previous videos?|must watch|playlists?|पिछले वीडियो|यह वीडियो भी देखें|ये वीडियो भी देखें)${E}`, 'i');
  const CHAP_H = /^(chapters?|time ?stamps?|timeline|टाइमस्टैम्प|समय सूची)\s*:?\s*$/i;
  const LINK_H = new RegExp(`^(subscribe(?: to our official channels?)?|follow(?: us| me)?|connect(?: with us| with me)?|social media(?: links?)?|official website(?: & social media)?|join(?: us)?|support(?: our independent research| us)?|donate|contact(?: us)?|हमसे जुड़ें|जुड़ें|सब्सक्राइब(?: करें)?|फ़ॉलो करें|फॉलो करें|सहयोग(?: करें)?)${E}`, 'i');
  const HASH = /^(#[^\s#]+\s*)+$/;
  const LISTY = /^\s*(\d+[.)]|[•\-*▪►▶→◆👉])\s*\S/u;
  const pure = (l) => { const b = bare(l); return b.length <= 60 && /[:：\-–—]\s*$/.test(b) || b.split(/\s+/).length <= 4 && !urls(b).length && !/[।.?!]$/.test(b); };
  const isChap = (l) => /^\s*[\[(]?(\d{1,2}:)?\d{1,2}:\d{2}[\])]?\s*[-–—|:]?\s*\S/.test(l);
  const social = (l) => { const u = urls(l); return u.length > 0 && u.every(x => SOCIAL_HOST_RE.test(x) || SUPPORT_LINK_RE.test(x)); };
  const relHead = (l) => MP_REL_HEAD_RE.test(l) || (REL.test(bare(l)) && pure(l));

  // what kind of line opens a section?
  function opens(l) {
    const b = bare(l); if (!b) return '';
    if (HASH.test(l.trim())) return 'hash';
    if (CHAP_H.test(b) || isChap(l)) return 'chap';
    if (DISC.test(b)) return 'disc';
    if (relHead(l)) return 'rel';
    if (SRC.test(b) && (pure(l) || /^[^:：\-–—]{1,40}(?:[:：]|\s[\-–—]\s)/.test(b))) return 'src';
    if ((LIC.test(b) && (pure(l) || /^[^:：\-–—]{1,40}[:：\-–—]/.test(b))) || /^©/.test(b)) return 'lic';
    if (LIC_MARK.test(l) && l.trim().length < 200 && (urls(l).length || /licen[cs]ed under|\bCC[\s-]?(?:BY|0)\b|royalty|no copyright/i.test(l))) return 'lic';
    if ((LINK_H.test(b) && (pure(l) || urls(l).length)) || social(l)) return 'link';
    return '';
  }
  // old text → parts, every line kept exactly as written
  function parse(desc) {
    const P = { main: [], chap: [], rel: [], src: [], lic: [], link: [], late: [], disc: [], hash: [] };
    const lines = String(desc || '').replace(/\r\n?/g, '\n').split('\n').map(l => l.replace(/\s+$/, ''));
    let sec = '', gap = false, tail = false;
    const put = (k, l) => { if (gap && P[k].length) P[k].push(''); P[k].push(l); gap = false; };
    lines.forEach((l) => {
      if (!l.trim()) { gap = true; return; }
      let o = opens(l);
      if (sec && !gap && ['src', 'lic'].includes(sec) && (o === 'link' || (o === 'lic' && sec === 'src' && !LIC.test(bare(l))))) o = ''; // an artist's link or a licence note inside his source / credit block stays there
      if (o === 'hash') { P.hash.push(...l.trim().split(/\s+/)); gap = false; sec = ''; return; }
      if (o) { if (o !== sec) gap = gap || P[o].length > 0; sec = o; if (['link', 'disc'].includes(o)) tail = true; put(o, l); return; }
      const lastHead = sec && P[sec].length && pure(P[sec][P[sec].length - 1]);
      const goesOn = sec && (!gap || lastHead
        || (['src', 'lic'].includes(sec) && (LISTY.test(l) || (urls(l).length && !bare(l.replace(URLS, '')))))
        || (sec === 'disc' && DISC_MORE.test(l)) || (sec === 'rel' && mpIdsIn(l).length));
      if (goesOn && !(sec === 'chap' && !isChap(l)) && !(sec === 'rel' && !mpIdsIn(l).length && !/^\s*[▶►👉•\-*\d]/u.test(l))) { put(sec, l); return; }
      sec = ''; put(tail ? 'late' : 'main', l);
    });
    return P;
  }
  const txt = (a) => a.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  // the same line twice inside one part: one copy is enough
  const once = (a) => { const s = new Set(); return a.filter(l => { const k = l.trim(); if (!k) return true; if (k.length < 12 || !s.has(k)) { s.add(k); return true; } return false; }); };
  // a plain heading gets the channel's standard look; his more specific headings only get the icon
  function headed(a, icon, std, plain) {
    const t = txt(once(a)); if (!t) return '';
    const L = t.split('\n'); while (L.length > 1 && pure(L[0]) && !L[1].trim()) L.splice(1, 1);
    const b = bare(L[0]).replace(/[\s:：\-–—]+$/, '');
    if (plain.test(b)) return [`${icon} ${std}:`, ...L.slice(1)].join('\n');
    if (pure(L[0]) && /[:：\-–—]\s*$/.test(L[0])) return [/^[\p{L}\p{N}]/u.test(L[0].trim()) ? `${icon} ${L[0].trim()}` : L[0], ...L.slice(1)].join('\n');
    return L.filter(x => x.trim()).length > 1 ? `${icon} ${std}:\n${t}` : t;
  }
  const SRC_P = /^(sources?|references?|स्रोत|स्त्रोत|सोर्स|संदर्भ|सन्दर्भ)$/i, LIC_P = /^(licen[cs]es?|credits?|लाइसेंस|लाइसेन्स|क्रेडिट)$/i;

  // ---------- what is missing ----------
  function gaps({ title = '', description = '', tags = [], kind = 'long', dur = 0 } = {}) {
    const P = parse(description), main = txt(P.main), short = kind === 'short', o = [];
    const kw = seoKwWords(seoTargetKeyword(title, tags)), head = seoKwWords(main.slice(0, SEO_RULES.descHook + 40)).join(' ');
    if (!main || (kw.length && kw.filter(w => head.includes(w)).length < Math.ceil(kw.length / 2))) o.push('hook');
    if (main.length < (short ? 40 : 250)) o.push('detail');
    if (!short) {
      if (dur >= 180 && P.chap.filter(isChap).length < 3) o.push('chapters');
      if (!P.rel.length && mpIdsIn(txt([...P.main, ...P.late])).length < 3) o.push('related');
    }
    if (new Set((String(description).match(/(^|\s)#[^\s#]+/g) || []).map(h => h.trim().toLowerCase())).size < 3) o.push('hashtags');
    if (!short && !P.disc.length) o.push('disclaimer');
    return o;
  }
  const words = (s) => new Set(String(s || '').toLowerCase().match(/[\p{L}\p{M}\p{N}]{3,}/gu) || []);
  const says = (a, b) => { const x = words(a), y = words(b); if (x.size < 4) return false; let n = 0; x.forEach(w => { if (y.has(w)) n++; }); return n / x.size > 0.75; }; // b already says a
  // text from the AI: no links, no headings of other parts, no marks
  const clean = (t) => String(t || '').replace(/\*{2,}|[<>]/g, '').split('\n').filter(l => !urls(l).length && !HASH.test(l.trim() || 'x')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  // a full AI description → the pieces that can be added to his text
  function fromAi(body) {
    const P = parse(body), paras = txt(P.main).split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
    return { hook: (paras[0] || '').split('\n').slice(0, 2).join('\n'), detail: [(paras[0] || '').split('\n').slice(2).join('\n'), ...paras.slice(1)].filter(Boolean).join('\n\n'), chapters: txt(P.chap) };
  }

  // ---------- his text + what is missing, in the channel's format ----------
  function build({ old = '', add = {}, hashtags = [], related = [], kind = 'long', chId = '', promo, max = 4900, bytes = false, dur = 0 } = {}) {
    const src = stripOtherChannelLinks(String(old || ''), chId).replace(/\r\n?/g, '\n').trim();
    const P = parse(src), short = kind === 'short', own = txt(P.main);
    const size = (t) => bytes ? new TextEncoder().encode(t).length : t.length;
    const hook = clean(add.hook), detail = clean(add.detail);
    const X = {
      hook: hook && !says(hook, own) ? hook : '', detail: detail && !says(detail, own) ? detail : '',
      chapters: '', rel: [], kit: [], disc: ''
    };
    if (P.chap.filter(isChap).length < 3 && add.chapters) {
      const c = cleanSeoChapters(clean(add.chapters), { dur });
      if (c.split('\n').filter(isChap).length >= 3) X.chapters = `⏱️ Chapters:\n${c.split('\n').filter(isChap).map(l => l.trim()).join('\n')}`;
    }
    const linked = new Set(mpIdsIn(src));
    if (!P.rel.length && related.length) X.rel = related.filter(r => !linked.has(r.id));
    if (X.rel.length < 3) X.rel = [];
    const have = new Set(urls(src).map(key)), kb = getChannelLinkBlocks(chId, { promo });
    // a link block is added whole when none of its links is there yet; his own version of it stays as it is
    if (!short || P.link.length === 0) kb.text.split(/\n\n(?=(?:📣|📺|🌐|🤝))/).filter(Boolean).forEach(b => { if (!urls(b).some(u => have.has(key(u)))) X.kit.push(b); });
    if (!P.disc.length) X.disc = kb.disclaimer || '';
    const tags = []; const seen = new Set();
    [...P.hash, ...(P.hash.length >= 3 ? [] : hashtags)].forEach(h => { const k = h.toLowerCase(); if (/^#[^\s#]+$/.test(h) && !seen.has(k)) { seen.add(k); tags.push(h); } });
    const line = (P.hash.length >= 3 ? tags.slice(0, 15) : tags.slice(0, 3)).join(' ');
    const make = () => [
      X.hook, own, X.detail,
      P.chap.length ? txt(P.chap) : '', X.chapters,
      txt(once(P.rel)), X.rel.length ? `${MP_REL_HEAD}\n${X.rel.map(x => `▶ ${String(x.title).replace(/[<>]/g, '')}: https://youtu.be/${x.id}`).join('\n')}` : '',
      headed(P.src, '📚', 'Sources', SRC_P), headed(P.lic, '📜', 'License & Credits', LIC_P),
      txt(once(P.link)), ...X.kit, txt(P.late),
      P.disc.length ? txt(P.disc) : X.disc, line
    ].filter(x => String(x || '').trim()).join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
    // too long for YouTube: only added parts are shortened or left out, never his
    let out = make();
    const cut = [() => { X.rel = X.rel.slice(0, 3); }, () => { X.kit = X.kit.filter(b => !/^🤝/.test(b)); }, () => { X.detail = X.detail.split(/\n\s*\n/)[0]; }, () => { X.kit = X.kit.filter(b => !/^🌐|^📣/.test(b)); }, () => { X.detail = ''; }, () => { X.rel = []; }, () => { X.kit = []; }, () => { X.chapters = ''; }, () => { X.disc = ''; }, () => { X.hook = ''; }];
    for (const f of cut) { if (size(out) <= max) break; f(); out = make(); }
    return size(out) <= max ? out : src;
  }

  // ---------- the guard: which of his lines are not in the new text? ----------
  const flat = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
  function lost(oldText, newText, chId = '') {
    const o = chId ? stripOtherChannelLinks(String(oldText || ''), chId) : String(oldText || '');
    const n = String(newText || ''), nf = flat(n), nu = new Set(urls(n));
    const miss = [];
    o.replace(/\r\n?/g, '\n').split('\n').forEach(l => {
      const f = flat(l); if (f.length < 3 || HASH.test(l.trim())) return;
      const b = bare(l).replace(/[\s:：\-–—]+$/, '');
      if (CHAP_H.test(b) || SRC_P.test(b) || LIC_P.test(b) || relHead(l)) return; // a plain heading may get the standard look
      if (!nf.includes(f) || urls(l).some(u => !nu.has(u))) miss.push(l.trim());
    });
    return miss;
  }
  // sources / licence / credits of the old text that a rewritten text does not carry (SEO Surgeon and other full rewrites)
  function protectedLost(oldText, newText) {
    const P = parse(oldText), nf = flat(newText);
    const gone = (a) => a.some(l => { const f = flat(l); return f.length >= 3 && !pure(l) && !nf.includes(f); });
    return [gone(P.src) ? headed(P.src, '📚', 'Sources', SRC_P) : '', gone(P.lic) ? headed(P.lic, '📜', 'License & Credits', LIC_P) : ''].filter(Boolean).join('\n\n');
  }
  const ownDisclaimer = (t) => txt(parse(t).disc);

  // puts a finished AI draft into "keep" mode: his text stays, only the needed pieces of the AI text are used
  function apply(it, add, { only = null } = {}) {
    const need = only || gaps({ title: it.title, description: it.description, tags: it.draft.tags?.length ? it.draft.tags : it.tags, kind: it.kind, dur: it.durationSec });
    const a = {}; ['hook', 'detail', 'chapters'].forEach(k => { if (need.includes(k) && add[k]) a[k] = add[k]; });
    it.draft.keep = { add: a };
    const P = parse(it.description);
    it.draft.body = [a.hook && !says(clean(a.hook), txt(P.main)) ? clean(a.hook) : '', String(it.description || '').trim(), a.detail && !says(clean(a.detail), txt(P.main)) ? clean(a.detail) : '', a.chapters || ''].filter(Boolean).join('\n\n');
    return need;
  }

  const HUMAN = `HOW IT MUST READ: like this creator typed it himself for his own viewers. Say the concrete thing from the video (the name, place, date, inscription, the exact claim) instead of general praise. Mix short and long sentences. Every video's text opens differently, with a detail only this video has.
Never use stock lines such as "इस वीडियो में हम जानेंगे", "आइए जानते हैं", "चलिए समझते हैं", "गहराई से", "रोचक तथ्य", "अंत तक देखें", "In this video", "delve", "explore", "uncover", "journey". No lists of three adjectives, no slogans, no dashes used as decoration, at most one emoji in the whole text besides the section icons.`;
  window.SSIRO_DescKeep = { parse, gaps, fromAi, build, lost, protectedLost, ownDisclaimer, apply, HUMAN };
})();
