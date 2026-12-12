/* ===== SSIRO layout order: put any Agent Squad tab or Command Home box wherever you want =====
   No buttons, no mode: just pick it up and move it.
   - Mouse / digital-board pen: press on a box and drag it.
   - Phone / tablet: press and hold ~⅓ second (it lifts), then slide. A quick swipe still scrolls normally.
   - The order is kept in state.uiLayout (saved on this device and carried by the phone ⇄ PC cloud sync).
   - New tabs/sections that a later update adds appear in their default place; removed ones are dropped.
   - Reset to default lives in Settings (AI Pool & 24/7 Kit → "लेआउट").
   API: SSIRO_Layout.order(kind, defaultIds) · .set(kind, ids) · .reset(kind) · .isCustom(kind)
        .arrangeHtml(kind, html)  — splits html on <!--ssl:ID--> markers, orders the chunks, wraps each one
        .bind(root)               — makes every [data-ssl-group] inside root draggable */
(function () {
  if (window.SSIRO_Layout) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const HOLD_MS = 340;      // touch: hold this long to lift
  const SLOP_TOUCH = 10;    // touch: moving more than this before the hold = normal scroll
  const SLOP_MOUSE = 6;     // mouse: drag starts after this much movement (a plain click still clicks)
  const LIFT_MAX_H = 220;   // a tall box is shown shortened while it is being moved

  function root() {
    if (!state.uiLayout || typeof state.uiLayout !== 'object') state.uiLayout = {};
    return state.uiLayout;
  }
  // Saved order first (only ids that still exist), then any new id in its default slot.
  function order(kind, defaultIds) {
    const saved = Array.isArray(root()[kind]) ? root()[kind] : [];
    const known = new Set(defaultIds);
    const out = saved.filter((id, i) => known.has(id) && saved.indexOf(id) === i);
    defaultIds.forEach((id, i) => {
      if (out.includes(id)) return;
      let at = 0;
      for (let j = i - 1; j >= 0; j--) { const k = out.indexOf(defaultIds[j]); if (k >= 0) { at = k + 1; break; } }
      out.splice(at, 0, id);
    });
    return out;
  }
  function set(kind, ids) {
    const r = root();
    r[kind] = ids.slice();
    r.at = Date.now();
    try { saveState(); } catch (e) {}
  }
  function reset(kind) {
    const r = root();
    if (kind) delete r[kind]; else Object.keys(r).forEach(k => delete r[k]);
    r.at = Date.now();
    try { saveState(); } catch (e) {}
  }
  const isCustom = (kind) => kind ? (Array.isArray(root()[kind]) && root()[kind].length > 0) : Object.keys(root()).some(k => k !== 'at' && Array.isArray(root()[k]) && root()[k].length);

  // ---------- Command Home: html with <!--ssl:id--> markers → ordered, wrapped boxes ----------
  function arrangeHtml(kind, html) {
    const parts = String(html).split(/<!--ssl:([a-z0-9_-]+)-->/i);
    const head = parts[0];
    const chunks = {}, ids = [];
    for (let i = 1; i < parts.length; i += 2) { ids.push(parts[i]); chunks[parts[i]] = parts[i + 1] || ''; }
    const ordered = order(kind, ids);
    const body = ordered.map(id => {
      const inner = chunks[id] || '';
      if (!inner.replace(/<!--[\s\S]*?-->/g, '').trim()) return '';
      return `<div class="ssl-item" data-ssl-id="${esc(id)}">${inner}</div>`;
    }).join('');
    return `${head}<div class="ssl-group" data-ssl-group="${esc(kind)}" data-ssl-all="${esc(ordered.join(','))}">${body}</div>`;
  }

  // ---------- drag engine ----------
  const itemsOf = (group) => [...group.children].filter(x => x.hasAttribute('data-ssl-id'));
  function commit(group) {
    const kind = group.getAttribute('data-ssl-group');
    const shown = itemsOf(group).map(x => x.getAttribute('data-ssl-id'));
    // boxes that are hidden right now (empty) keep their place among the others
    const all = (group.getAttribute('data-ssl-all') || '').split(',').filter(Boolean);
    let ids = shown;
    if (all.length) {
      const seen = new Set(shown); let k = 0;
      ids = all.map(id => (seen.has(id) ? shown[k++] : id));
      while (k < shown.length) ids.push(shown[k++]);
      group.setAttribute('data-ssl-all', ids.join(','));
    }
    if (JSON.stringify(root()[kind] || []) === JSON.stringify(ids)) return false;
    set(kind, ids);
    const cb = window.SSIRO_Layout._after[kind];
    if (cb) try { cb(); } catch (e) {}
    return true;
  }
  function scrollParent(el) {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (/(auto|scroll)/.test(s.overflowY) && p.scrollHeight > p.clientHeight + 4) return p;
    }
    return null;
  }
  const NO_DRAG = 'input, textarea, select, option, [contenteditable=""], [contenteditable="true"], .no-ssl-drag, .ssl-ph';

  let drag = null;       // the box being moved
  let suppressClick = 0; // swallow the click that follows a drag

  function lift(group, item, x, y) {
    const r = item.getBoundingClientRect();
    const h = Math.min(r.height, LIFT_MAX_H);
    const ph = document.createElement('div');
    ph.className = 'ssl-ph';
    ph.style.height = h + 'px';
    item.parentNode.insertBefore(ph, item);
    const offY = Math.min(Math.max(8, y - r.top), h - 8), offX = x - r.left;
    Object.assign(item.style, { position: 'fixed', left: r.left + 'px', top: (y - offY) + 'px', width: r.width + 'px', maxHeight: h + 'px', zIndex: 9999, pointerEvents: 'none', margin: 0 });
    item.classList.add('ssl-dragging');
    if (r.height > LIFT_MAX_H) item.classList.add('ssl-dragging-tall');
    document.body.classList.add('ssl-noselect');
    try { window.getSelection()?.removeAllRanges(); } catch (e) {}
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {}
    drag = { group, item, ph, offX, offY, x, y, sp: scrollParent(group), raf: 0 };
    const tick = () => {
      if (!drag) return;
      autoScroll(); place();
      drag.raf = requestAnimationFrame(tick);
    };
    drag.raf = requestAnimationFrame(tick);
  }
  function autoScroll() {
    const d = drag, edge = 64;
    let top = 0, bottom = window.innerHeight;
    if (d.sp) { const b = d.sp.getBoundingClientRect(); top = b.top; bottom = b.bottom; }
    let dy = 0;
    if (d.y < top + edge) dy = -Math.ceil((top + edge - d.y) / 4);
    else if (d.y > bottom - edge) dy = Math.ceil((d.y - (bottom - edge)) / 4);
    if (!dy) return;
    if (d.sp) d.sp.scrollTop += dy; else window.scrollBy(0, dy);
  }
  function place() {
    const { group, item, ph, y } = drag;
    const sibs = itemsOf(group).filter(x => x !== item);
    let before = null;
    for (const s of sibs) { const b = s.getBoundingClientRect(); if (y < b.top + b.height / 2) { before = s; break; } }
    if (before) { if (ph.nextSibling !== before) group.insertBefore(ph, before); }
    else if (group.lastElementChild !== ph) group.appendChild(ph);
  }
  function moveTo(x, y) {
    if (!drag) return;
    drag.x = x; drag.y = y;
    drag.item.style.top = (y - drag.offY) + 'px';
    drag.item.style.left = (x - drag.offX) + 'px';
  }
  function drop() {
    if (!drag) return;
    const { group, item, ph, raf } = drag;
    cancelAnimationFrame(raf);
    drag = null;
    group.insertBefore(item, ph); ph.remove();
    item.removeAttribute('style'); item.classList.remove('ssl-dragging', 'ssl-dragging-tall');
    document.body.classList.remove('ssl-noselect');
    item.classList.add('ssl-dropped'); setTimeout(() => item.classList.remove('ssl-dropped'), 380);
    suppressClick = Date.now();
    commit(group);
  }

  function bindGroup(group) {
    if (group.__sslBound) return;
    group.__sslBound = true;
    const pick = (target) => {
      if (!target || !target.closest || target.closest(NO_DRAG)) return null;
      const item = target.closest('[data-ssl-id]');
      return item && item.parentElement === group ? item : null;
    };

    // ----- mouse / pen: press + move -----
    group.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || drag) return;
      const item = pick(e.target);
      if (!item) return;
      const sx = e.clientX, sy = e.clientY;
      const mm = (ev) => {
        if (drag) { ev.preventDefault(); moveTo(ev.clientX, ev.clientY); return; }
        if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > SLOP_MOUSE) { lift(group, item, sx, sy); moveTo(ev.clientX, ev.clientY); }
      };
      const mu = () => { window.removeEventListener('mousemove', mm); window.removeEventListener('mouseup', mu); drop(); };
      window.addEventListener('mousemove', mm);
      window.addEventListener('mouseup', mu);
    });
    // native drag of images/links would fight ours
    group.addEventListener('dragstart', (e) => { if (pick(e.target)) e.preventDefault(); });

    // ----- touch: hold, then slide -----
    let hold = null;
    group.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1 || drag) { if (hold) clearTimeout(hold.t); hold = null; return; }
      const item = pick(e.target);
      if (!item) return;
      const t0 = e.touches[0];
      item.classList.add('ssl-pressing');
      hold = { item, x: t0.clientX, y: t0.clientY, t: setTimeout(() => { if (!hold) return; item.classList.remove('ssl-pressing'); lift(group, item, hold.x, hold.y); }, HOLD_MS) };
    }, { passive: true });
    group.addEventListener('touchmove', (e) => {
      const t0 = e.touches[0];
      if (drag) { e.preventDefault(); moveTo(t0.clientX, t0.clientY); return; }
      if (hold && (Math.abs(t0.clientX - hold.x) > SLOP_TOUCH || Math.abs(t0.clientY - hold.y) > SLOP_TOUCH)) {
        clearTimeout(hold.t); hold.item.classList.remove('ssl-pressing'); hold = null; // it's a scroll
      }
    }, { passive: false });
    const endTouch = () => {
      if (hold) { clearTimeout(hold.t); hold.item.classList.remove('ssl-pressing'); hold = null; }
      if (drag) drop();
    };
    group.addEventListener('touchend', endTouch);
    group.addEventListener('touchcancel', endTouch);
    // no "copy / open link" menu on a long press
    group.addEventListener('contextmenu', (e) => { if (drag || (hold && pick(e.target))) e.preventDefault(); });
    // the click right after a drop must not open the tab or press a button inside the box
    group.addEventListener('click', (e) => {
      if (Date.now() - suppressClick < 400) { e.preventDefault(); e.stopPropagation(); }
    }, true);
  }
  function bind(scope = document) {
    scope.querySelectorAll('[data-ssl-group]').forEach(bindGroup);
  }

  // Settings → Layout: one tap puts everything back in the default order
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-ssl-reset-all]');
    if (!b) return;
    e.preventDefault();
    reset();
    try { showToast((window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en') ? 'Order reset to default' : 'क्रम पहले जैसा हो गया', 'info'); } catch (er) {}
    try { renderAll(); } catch (er) {}
  });

  window.SSIRO_Layout = { order, set, reset, isCustom, arrangeHtml, bind, _after: {} };
})();
