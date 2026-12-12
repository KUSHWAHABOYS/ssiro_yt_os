/* ===== SSIRO layout order: you decide the order of the Agent Squad tabs and the Command Home sections =====
   - Drag with mouse or finger (pointer events, works on PC, phone and the digital board), or use the ↑ ↓ buttons.
   - The order is kept in state.uiLayout (saved on this device and carried by the phone ⇄ PC cloud sync).
   - New tabs/sections that a later update adds appear in their default place; removed ones are dropped.
   API: SSIRO_Layout.order(kind, defaultIds) · .set(kind, ids) · .reset(kind) · .arranging(kind) · .toggle(kind)
        .arrangeHtml(kind, html, titles)  — splits html on <!--ssl:ID--> markers, orders the chunks, wraps each one
        .bind(root)                       — wires drag + buttons for every [data-ssl-group] inside root */
(function () {
  if (window.SSIRO_Layout) return;
  const L = () => (window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en') ? 'en' : 'hi';
  const T = (hi, en) => (L() === 'en' ? en : hi);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const arranging = {};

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
      // place a new id right after its default predecessor
      let at = out.length;
      for (let j = i - 1; j >= 0; j--) { const k = out.indexOf(defaultIds[j]); if (k >= 0) { at = k + 1; break; } }
      if (i === 0) at = 0;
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
    delete r[kind];
    r.at = Date.now();
    try { saveState(); } catch (e) {}
  }
  const isCustom = (kind) => Array.isArray(root()[kind]) && root()[kind].length > 0;

  // ---------- Command Home: html with <!--ssl:id--> markers → ordered, wrapped chunks ----------
  function arrangeHtml(kind, html, titles = {}) {
    const parts = String(html).split(/<!--ssl:([a-z0-9_-]+)-->/i);
    const head = parts[0];
    const chunks = {}, ids = [];
    for (let i = 1; i < parts.length; i += 2) { ids.push(parts[i]); chunks[parts[i]] = parts[i + 1] || ''; }
    const on = Boolean(arranging[kind]);
    const ordered = order(kind, ids);
    const body = ordered.map((id, idx) => {
      const inner = chunks[id] || '';
      const empty = !inner.replace(/<!--[\s\S]*?-->/g, '').trim();
      if (empty && !on) return '';
      const title = titles[id] ? (typeof titles[id] === 'object' ? titles[id][L()] || titles[id].hi : titles[id]) : id;
      return `<div class="ssl-item${on ? ' ssl-on' : ''}" data-ssl-id="${esc(id)}">
        ${on ? barHtml(title, idx, ordered.length, empty) : ''}
        <div class="ssl-body${on ? ' ssl-body-mini' : ''}">${inner}</div>
      </div>`;
    }).join('');
    const tools = `<div class="ssl-toolbar${on ? ' ssl-toolbar-on' : ''}">
      ${on ? `<span class="ssl-hint">${T('सेक्शन को ⠿ से पकड़कर ऊपर-नीचे खींचें, या ↑ ↓ दबाएँ', 'Drag a section by ⠿, or use ↑ ↓')}</span>` : ''}
      <button type="button" class="ssl-btn" data-ssl-toggle="${esc(kind)}">${on ? '✓ ' + T('हो गया', 'Done') : '⇅ ' + T('सेक्शन का क्रम', 'Arrange sections')}</button>
      ${on && isCustom(kind) ? `<button type="button" class="ssl-btn ssl-btn-soft" data-ssl-reset="${esc(kind)}">↺ ${T('पहले जैसा', 'Reset')}</button>` : ''}
    </div>`;
    return `${head}${tools}<div class="ssl-group" data-ssl-group="${esc(kind)}">${body}</div>`;
  }
  function barHtml(title, idx, n, empty) {
    return `<div class="ssl-bar">
      <span class="ssl-grip" data-ssl-grip title="${T('पकड़कर खींचें', 'Drag')}">⠿</span>
      <span class="ssl-title">${esc(title)}${empty ? ` <em class="ssl-empty">(${T('अभी खाली', 'empty now')})</em>` : ''}</span>
      <button type="button" class="ssl-mv" data-ssl-move="-1" ${idx === 0 ? 'disabled' : ''} aria-label="${T('ऊपर', 'Up')}">↑</button>
      <button type="button" class="ssl-mv" data-ssl-move="1" ${idx === n - 1 ? 'disabled' : ''} aria-label="${T('नीचे', 'Down')}">↓</button>
    </div>`;
  }

  // ---------- drag engine (pointer events: mouse, touch, pen) ----------
  function idsOf(group) { return [...group.querySelectorAll(':scope > [data-ssl-id]')].map(x => x.getAttribute('data-ssl-id')); }
  function commit(group) {
    const kind = group.getAttribute('data-ssl-group');
    set(kind, idsOf(group));
    group.querySelectorAll(':scope > [data-ssl-id]').forEach((el, i, all) => {
      el.querySelectorAll('[data-ssl-move]').forEach(b => { b.disabled = b.getAttribute('data-ssl-move') === '-1' ? i === 0 : i === all.length - 1; });
    });
    const cb = window.SSIRO_Layout._after[kind];
    if (cb) try { cb(); } catch (e) {}
  }
  function startDrag(e, group, item) {
    if (e.button != null && e.button !== 0) return;
    e.preventDefault();
    const r = item.getBoundingClientRect();
    const ph = document.createElement('div');
    ph.className = 'ssl-ph';
    ph.style.height = r.height + 'px';
    item.parentNode.insertBefore(ph, item);
    const offY = e.clientY - r.top, offX = e.clientX - r.left;
    Object.assign(item.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', zIndex: 9999, pointerEvents: 'none' });
    item.classList.add('ssl-dragging');
    document.body.classList.add('ssl-noselect');
    let lastY = e.clientY, raf = 0;
    const scroller = () => {
      const edge = 70, vh = window.innerHeight;
      if (lastY < edge) window.scrollBy(0, -Math.ceil((edge - lastY) / 5));
      else if (lastY > vh - edge) window.scrollBy(0, Math.ceil((lastY - (vh - edge)) / 5));
      place();
      raf = requestAnimationFrame(scroller);
    };
    const place = () => {
      const sibs = [...group.querySelectorAll(':scope > [data-ssl-id]')].filter(x => x !== item);
      let before = null;
      for (const s of sibs) { const b = s.getBoundingClientRect(); if (lastY < b.top + b.height / 2) { before = s; break; } }
      if (before) { if (ph.nextSibling !== before) group.insertBefore(ph, before); }
      else if (group.lastElementChild !== ph) group.appendChild(ph);
    };
    const move = (ev) => {
      lastY = ev.clientY;
      item.style.top = (ev.clientY - offY) + 'px';
      item.style.left = (ev.clientX - offX) + 'px';
    };
    const end = () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      group.insertBefore(item, ph); ph.remove();
      item.removeAttribute('style'); item.classList.remove('ssl-dragging');
      document.body.classList.remove('ssl-noselect');
      commit(group);
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    raf = requestAnimationFrame(scroller);
  }
  function bind(scope = document) {
    scope.querySelectorAll('[data-ssl-group]').forEach(group => {
      if (group.__sslBound) return;
      group.__sslBound = true;
      group.addEventListener('pointerdown', (e) => {
        const kind = group.getAttribute('data-ssl-group');
        if (!arranging[kind]) return;
        const item = e.target.closest('[data-ssl-id]');
        if (!item || item.parentElement !== group || e.target.closest('[data-ssl-move]')) return;
        // drag from the grip, or from anywhere on a compact (nav) item
        if (!e.target.closest('[data-ssl-grip]') && !group.classList.contains('ssl-compact')) return;
        startDrag(e, group, item);
      });
      group.addEventListener('click', (e) => {
        const kind = group.getAttribute('data-ssl-group');
        const mv = e.target.closest('[data-ssl-move]');
        if (arranging[kind] && group.classList.contains('ssl-compact') && !mv) { e.preventDefault(); e.stopPropagation(); return; }
        if (!mv) return;
        e.preventDefault(); e.stopPropagation();
        const item = mv.closest('[data-ssl-id]');
        const d = Number(mv.getAttribute('data-ssl-move'));
        if (d < 0 && item.previousElementSibling) group.insertBefore(item, item.previousElementSibling);
        else if (d > 0 && item.nextElementSibling) group.insertBefore(item.nextElementSibling, item);
        item.classList.add('ssl-flash'); setTimeout(() => item.classList.remove('ssl-flash'), 450);
        commit(group);
      }, true);
    });
    scope.querySelectorAll('[data-ssl-toggle]').forEach(b => {
      if (b.__sslBound) return; b.__sslBound = true;
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); toggle(b.getAttribute('data-ssl-toggle')); });
    });
    scope.querySelectorAll('[data-ssl-reset]').forEach(b => {
      if (b.__sslBound) return; b.__sslBound = true;
      b.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        reset(b.getAttribute('data-ssl-reset'));
        try { showToast(T('क्रम पहले जैसा कर दिया', 'Order reset to default'), 'info'); } catch (er) {}
        try { renderAll(); } catch (er) {}
      });
    });
  }
  function toggle(kind) {
    arranging[kind] = !arranging[kind];
    if (!arranging[kind]) { try { showToast(T('नया क्रम सेव हो गया', 'New order saved')); } catch (e) {} }
    try { renderAll(); } catch (e) {}
  }

  window.SSIRO_Layout = {
    order, set, reset, isCustom, arrangeHtml, bind, toggle,
    arranging: (kind) => Boolean(arranging[kind]),
    barHtml,
    _after: {}
  };
})();
