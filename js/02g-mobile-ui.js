// ============================================================================
// SSIRO YT OS — PHONE LAYOUT ENGINE (SSIRO_MobileUI)
// PC layout is untouched. On a phone (< 640px) every group of buttons is measured on the real
// screen and laid out by one standard:
//   • fits on one line          → one row (2-4 actions share the width equally)
//   • chips / steps / filters   → one swipeable line (no wrapping at all)
//   • bigger action groups      → even grid; a short last row is stretched, never one lone button
//   • label still too long      → short label, then icon only (full text stays as tooltip)
// No word is ever broken in the middle.
// ============================================================================
(function () {
  'use strict';
  const MQ = window.matchMedia ? window.matchMedia('(max-width: 639px)') : { matches: false, addEventListener() {} };
  const GAP = 8;
  const ROOTS = ['#mainContent', '#modalBody', '#floatingChatDrawer'];
  const SKIP_INSIDE = 'header, #mobileBottomNav, #ssiroAuthGate, [data-m-skip], .ak-keep, .thumb-step-nav, .ssp-wrap, .ssiro-mgr, .mgr-fab, .doc-acts, .doc-card, .tlx-concepts, .tlx-hooks';
  const ACT_SEL = 'button, a, label, [role="button"]';

  // Phone-only short labels (the full label stays in the DOM and as tooltip; PC shows the full one)
  const SHORT = {
    'connect / manage yt': 'Channels', '+ connect / manage yt': 'Channels', 'run full audit': 'Audit', 'full audit': 'Audit', '📊 full audit': 'Audit',
    'sync all': 'Sync', '↻ sync all': 'Sync', 'full status': 'Status', 'पूरा स्टेटस': 'Status', '1. title': 'Title', '2. pdf / word': 'PDF', '3. channel video': 'Video',
    'documentary': 'Doc', 'news & analysis': 'News', 'mystery & reveal': 'Mystery', 'open in youtube': 'YouTube', 'open youtube': 'YouTube',
    'refresh': 'Refresh', 'copy to clipboard': 'Copy', 'download': 'Download', 'delete': 'Delete', 'regenerate': 'Redo', 'generate': 'Generate',
    'save settings': 'Save', 'save changes': 'Save', 'apply to youtube': 'Apply', 'push to youtube': 'Push', 'publish to youtube': 'Publish',
    'connect google': 'Google', 'continue with google': 'Google', 'view all': 'All', 'see all': 'All', 'show more': 'More', 'load more': 'More'
  };
  const EMOJI_RX = /^\s*(\p{Extended_Pictographic}|[←-⇿⌀-➿⬀-⯿✓✔✅➕↻⟳])[️‍\p{Extended_Pictographic}]*\s*/u;

  const isPhone = () => MQ.matches;
  const groups = new Set();
  const pending = new Set();
  const lastW = new WeakMap();
  const selfResizing = new WeakSet();
  let mutating = false;
  let raf = 0;
  let ro = null;
  let mo = null;

  // A button that is really a card (thumbnail, several lines) is not part of the button system
  function cardLike(el) {
    if (el.matches('.wrap-ok, .text-left, [data-m-card]')) return true;
    if (el.querySelector('img, canvas, video, p, h2, h3, h4, input:not([type=hidden]):not([type=file]):not(.hidden), select, textarea, table')) return true;
    const blocks = el.querySelectorAll(':scope > div, :scope > .block');
    if (blocks.length >= 1 && el.textContent.trim().length > 18) return true;
    return el.textContent.trim().length > 60;
  }
  function hasIcon(el) {
    return Boolean(el.querySelector(':scope > svg, :scope > i[data-lucide], :scope > .m-ico, :scope > span > svg:only-child')) || EMOJI_RX.test(el.textContent || '');
  }
  // Wrap loose text of a button in one span so it can ellipsize, shorten or hide
  function ensureLabel(btn) {
    let lbl = btn.querySelector(':scope > .m-lbl');
    const loose = Array.from(btn.childNodes).filter(n => n.nodeType === 3 && n.textContent.trim());
    if (!lbl && loose.length) {
      // leading emoji becomes the icon, the rest is the label
      const first = loose[0];
      const m = first.textContent.match(EMOJI_RX);
      if (m && !btn.querySelector(':scope > svg, :scope > i[data-lucide]')) {
        const ico = document.createElement('span');
        ico.className = 'm-ico';
        ico.textContent = m[0].trim();
        first.textContent = first.textContent.slice(m[0].length);
        btn.insertBefore(ico, first);
      }
      lbl = document.createElement('span');
      lbl.className = 'm-lbl';
      btn.insertBefore(lbl, loose[0]);
      loose.forEach(n => lbl.appendChild(n));
    }
    if (!lbl) {
      // label may already live in a single plain span
      const spans = Array.from(btn.children).filter(c => c.tagName === 'SPAN' && !c.querySelector('svg, img') && c.textContent.trim().length > 1 && !c.classList.contains('m-ico'));
      if (spans.length === 1) { lbl = spans[0]; lbl.classList.add('m-lbl'); }
    }
    if (lbl) {
      const full = lbl.textContent.replace(/\s+/g, ' ').trim();
      const short = btn.getAttribute('data-short') || SHORT[full.toLowerCase()] || SHORT[full.replace(EMOJI_RX, '').toLowerCase()];
      if (short && short !== full) lbl.setAttribute('data-short', short); else lbl.removeAttribute('data-short');
      if (full && !btn.title) { btn.title = full; btn.dataset.mTitle = '1'; }
      if (full && !btn.getAttribute('aria-label')) btn.setAttribute('aria-label', full);
    }
    return lbl;
  }

  function classify(c) {
    if (!c || c.nodeType !== 1 || !c.isConnected) return null;
    if (c.closest(SKIP_INSIDE)) return null;
    const cs = getComputedStyle(c);
    const disp = cs.display;
    const isFlex = disp === 'flex' || disp === 'inline-flex';
    const isGrid = disp === 'grid' || disp === 'inline-grid';
    if (!isFlex && !isGrid && !c.classList.contains('m-grp')) return null;
    if (isFlex && cs.flexDirection.startsWith('column') && !c.classList.contains('m-grp')) return null;
    const kids = Array.from(c.children).filter(k => k.tagName !== 'INPUT' && k.tagName !== 'TEMPLATE' && !k.hidden && getComputedStyle(k).display !== 'none');
    const items = [], extras = [];
    for (const k of kids) {
      if (k.matches(ACT_SEL)) {
        if (cardLike(k)) return null;
        items.push(k);
      } else if (k.tagName === 'SPAN' && !k.querySelector(ACT_SEL) && k.textContent.trim().length <= 12) {
        extras.push(k); // a small "Intent:" label or a › separator
      } else return null;
    }
    if (items.length < 2) return null;
    // a bare icon / ✕ / ⋯ button keeps its own small size; a toolbar made only of those is left as designed
    const iconOnly = (b) => b.textContent.replace(EMOJI_RX, '').trim().length <= 2;
    const sq = items.filter(iconOnly);
    if (sq.length === items.length) return null;
    if (items.length - sq.length < 2 && c.parentElement && getComputedStyle(c.parentElement).display.includes('flex')) return null;
    const pill = items.filter(b => {
      const r = parseFloat(getComputedStyle(b).borderTopLeftRadius) || 0;
      return r >= 14 || b.classList.contains('rounded-full');
    }).length >= Math.ceil(items.length / 2);
    const chip = extras.length > 0 || pill || /(^|[\s_-])(tabs?|tablist|chips?|pills?|filters?|steps?|seg)([\s_-]|$)/i.test(c.className + ' ' + (c.getAttribute('role') || ''));
    return { c, items: items.filter(b => !sq.includes(b)), sq, extras, chip, grid: isGrid };
  }

  function clearGroup(c) {
    c.classList.remove('m-grp', 'm-row', 'm-even', 'm-scroll', 'm-grid', 'm-tight', 'm-measure', 'm-cells');
    c.style.removeProperty('--m-cols');
    delete c.dataset.mShownActive;
    c.querySelectorAll(':scope > .m-btn, :scope > .m-chip, :scope > .m-sq').forEach(b => {
      b.classList.remove('m-btn', 'm-chip', 'm-icon-only', 'm-sq');
      b.style.removeProperty('grid-column');
    });
  }
  function resetAll() {
    mutating = true;
    try {
      groups.forEach(clearGroup);
      groups.clear();
      document.querySelectorAll('[data-m-title]').forEach(b => { b.removeAttribute('title'); b.removeAttribute('data-m-title'); });
    } finally {
      mutating = false;
      mo?.takeRecords();
    }
  }

  function forget(c) { groups.delete(c); pending.delete(c); try { ro?.unobserve(c); } catch (e) {} delete c.dataset.mObs; } // element left the page: drop every reference
  function layout(c) {
    if (!c.isConnected) { forget(c); return; }
    if (!isPhone()) { clearGroup(c); return; }
    const g = classify(c);
    if (!g) { if (groups.has(c)) { mutating = true; try { clearGroup(c); groups.delete(c); } finally { mutating = false; mo?.takeRecords(); } } return; }
    mutating = true;
    selfResizing.add(c);
    try {
      c.classList.remove('m-row', 'm-even', 'm-scroll', 'm-grid', 'm-tight', 'm-cells', 'm-measure');
      const cs = getComputedStyle(c);
      const box = (el) => { const x = getComputedStyle(el); return el.clientWidth - (parseFloat(x.paddingLeft) || 0) - (parseFloat(x.paddingRight) || 0); };
      const W = (cs.display.startsWith('inline') && c.parentElement) ? Math.min(box(c.parentElement), window.innerWidth - 24) : box(c);
      if (W < 40) return;
      groups.add(c);
      const n = g.items.length;
      g.items.forEach(b => { ensureLabel(b); b.style.removeProperty('grid-column'); b.classList.remove('m-icon-only'); b.classList.toggle('m-chip', g.chip); b.classList.toggle('m-btn', !g.chip); });
      c.classList.add('m-grp', 'm-measure');
      const nat = g.items.map(b => Math.ceil(b.getBoundingClientRect().width));
      g.sq.forEach(b => b.classList.add('m-sq'));
      const extraW = g.extras.concat(g.sq).reduce((s, e) => s + Math.ceil(e.getBoundingClientRect().width) + GAP, 0);
      c.classList.remove('m-measure');
      const sum = nat.reduce((a, b) => a + b, 0) + GAP * (n - 1) + extraW;
      const max = Math.max(...nat);

      if (g.grid) {
        c.classList.add('m-cells');
      } else if (sum <= W) {
        c.classList.add('m-row');
        if (!g.chip || n <= 4) {
          if (max * n + GAP * (n - 1) + extraW <= W) c.classList.add('m-even');
        }
      } else if (g.chip || g.sq.length) {
        c.classList.add('m-scroll');
      } else {
        let cols = Math.max(1, Math.min(n, Math.floor((W + GAP) / (max + GAP))));
        if (cols < n && cols < 4 && (max - 14) * (cols + 1) + GAP * cols <= W) { cols += 1; c.classList.add('m-tight'); }
        if (cols < 2 && n >= 2 && W >= 220) cols = 2;
        const rows = Math.ceil(n / cols);
        cols = Math.ceil(n / rows);
        const r = n - (rows - 1) * cols;
        const T = r < cols ? lcm(cols, r) : cols;
        c.style.setProperty('--m-cols', String(T));
        c.classList.add('m-grid');
        if (T !== cols) {
          g.items.forEach((b, i) => { b.style.gridColumn = `span ${i >= n - r ? T / r : T / cols}`; });
        }
      }
      if (c.classList.contains('m-row') || c.classList.contains('m-grid') || c.classList.contains('m-cells')) {
        g.items.forEach(b => {
          const lbl = b.querySelector(':scope > .m-lbl');
          if (lbl && lbl.scrollWidth > lbl.clientWidth + 1 && hasIcon(b)) b.classList.add('m-icon-only');
        });
      }
      if (c.classList.contains('m-scroll') && !c.dataset.mShownActive) {
        c.dataset.mShownActive = '1';
        requestAnimationFrame(() => showActive(c));
      }
      const pw = c.parentElement ? c.parentElement.clientWidth : window.innerWidth;
      lastW.set(c, { w: Math.round(c.getBoundingClientRect().width), pw, at: Date.now() });
    } finally {
      mutating = false;
      mo?.takeRecords();
      requestAnimationFrame(() => {
        if (c.isConnected) {
          const pw = c.parentElement ? c.parentElement.clientWidth : window.innerWidth;
          lastW.set(c, { w: Math.round(c.getBoundingClientRect().width), pw, at: lastW.get(c)?.at || Date.now() });
        }
        selfResizing.delete(c);
      });
    }
  }
  function lcm(a, b) { const gcd = (x, y) => (y ? gcd(y, x % y) : x); return (a * b) / gcd(a, b); }

  // A swipeable line opens with its active item in view
  const ACTIVE_SEL = '[aria-current], [aria-selected="true"], .is-on, .is-active, .bg-crimson, .bg-ink';
  function showActive(strip) {
    const a = strip.querySelector(`:scope > :is(${ACTIVE_SEL})`);
    if (!a) return;
    const l = a.offsetLeft - strip.offsetLeft, w = a.offsetWidth;
    if (l < strip.scrollLeft || l + w > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = Math.max(0, l - 24);
  }
  function collect(root) {
    if (!root || root.nodeType !== 1) return;
    groups.forEach(g => { if (!g.isConnected) forget(g); });
    requestAnimationFrame(() => root.querySelectorAll?.('.thumb-step-strip').forEach(showActive));
    const list = root.matches?.('.flex, .inline-flex, .grid, .m-grp') ? [root] : [];
    root.querySelectorAll?.('.flex, .inline-flex, .grid, .m-grp, .ak-btn-row').forEach(el => list.push(el));
    list.forEach(el => {
      if (el.childElementCount < 2 || el.childElementCount > 24) return;
      if (!el.querySelector(':scope > button, :scope > a, :scope > label, :scope > [role="button"]')) return;
      if (!el.dataset.mObs) { el.dataset.mObs = '1'; ro?.observe(el); }
      pending.add(el);
    });
    schedule();
  }
  function schedule() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const todo = Array.from(pending); pending.clear();
      todo.forEach(el => { try { layout(el); } catch (e) {} });
    });
  }

  // FAB stays out of the way: fades and shrinks while the page scrolls on a phone
  function bindFab() {
    let t = 0;
    window.addEventListener('scroll', () => {
      if (!isPhone()) return;
      const fab = document.getElementById('floatingChatFab');
      if (!fab) return;
      fab.classList.add('m-fab-away');
      clearTimeout(t);
      t = setTimeout(() => fab.classList.remove('m-fab-away'), 900);
    }, { passive: true });
  }

  function start() {
    document.documentElement.classList.toggle('m-phone', isPhone());
    if (window.ResizeObserver) {
      ro = new ResizeObserver(entries => {
        if (!isPhone()) return;
        let queued = false;
        entries.forEach(en => {
          const t = en.target;
          if (selfResizing.has(t)) return;
          const w = Math.round(en.contentRect.width);
          const pw = t.parentElement ? t.parentElement.clientWidth : window.innerWidth;
          const prev = lastW.get(t);
          if (prev && prev.w === w && prev.pw === pw) return;
          if (prev && prev.pw === pw && (Date.now() - (prev.at || 0)) < 250) {
            lastW.set(t, { w, pw, at: prev.at });
            return;
          }
          lastW.set(t, { w, pw, at: prev ? prev.at : 0 });
          pending.add(t);
          queued = true;
        });
        if (queued) schedule();
      });
    }
    mo = new MutationObserver(muts => {
      if (mutating || !isPhone()) return;
      for (const m of muts) {
        if (m.type === 'childList') {
          m.addedNodes.forEach(nd => {
            if (nd.nodeType === 1 && !nd.classList?.contains('m-lbl') && !nd.classList?.contains('m-ico')) collect(nd);
          });
          const p = m.target.nodeType === 1 ? m.target : null;
          if (p && p.matches('.flex, .inline-flex, .grid, .m-grp')) { pending.add(p); schedule(); }
          // icons (lucide) are swapped in after render: the button's own group needs a new look
          if (p && p.matches(ACT_SEL) && p.parentElement) { pending.add(p.parentElement); schedule(); }
        }
      }
    });
    const attach = () => ROOTS.forEach(sel => {
      const r = document.querySelector(sel);
      if (r && !r.dataset.mRoot) { r.dataset.mRoot = '1'; mo.observe(r, { childList: true, subtree: true }); if (isPhone()) collect(r); }
    });
    attach();
    setTimeout(attach, 1500);
    const onMq = () => {
      document.documentElement.classList.toggle('m-phone', isPhone());
      if (isPhone()) ROOTS.forEach(sel => collect(document.querySelector(sel))); else resetAll();
    };
    MQ.addEventListener ? MQ.addEventListener('change', onMq) : MQ.addListener?.(onMq);
    bindFab();
  }

  window.SSIRO_MobileUI = { refresh: (root) => collect(root || document.querySelector('#mainContent')), isPhone, _layout: layout, _classify: classify };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
