// ============================================================================
// MAIN RENDER & EVENT BINDING
// ============================================================================
const __blobUrlCache = new Map();
function dataUrlToBlobUrl(dUrl) {
  let u = __blobUrlCache.get(dUrl);
  if (u) return u;
  try {
    const comma = dUrl.indexOf(',');
    const mime = (dUrl.slice(5, comma).split(';')[0]) || 'image/jpeg';
    const bin = atob(dUrl.slice(comma + 1));
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    u = URL.createObjectURL(new Blob([arr], { type: mime }));
  } catch (e) { return dUrl; }
  if (__blobUrlCache.size > 80) { const [k, v] = __blobUrlCache.entries().next().value; URL.revokeObjectURL(v); __blobUrlCache.delete(k); }
  __blobUrlCache.set(dUrl, u);
  return u;
}
function lightenInlineImages(html) {
  return html.replace(/src="(data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]{20000,})"/g, (m, d) => `src="${dataUrlToBlobUrl(d)}"`);
}

// Start PC Engine from the app (ssiro-engine:// launcher, installed once by Install_One_Click.bat)
async function pcStartEngine(btn) {
  // Phone/tablet: the engine can't be started from here; connect if it's reachable, else explain (no endless retries)
  if (window.SSIRO_Device && SSIRO_Device.kind() !== 'desktop') {
    if (await pcQuickConnect()) { try { renderAll(); } catch (e) {} return true; }
    SSIRO_Device.showPcOnly('PC Engine'); return false;
  }
  if (!/^\d{6}$/.test(state.pcEngine.pin || '')) {
    state.pcEngine.pin = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    try { sessionStorage.setItem('ssiro_pc_pin', state.pcEngine.pin); localStorage.setItem('ssiro_pc_pin_e', venc(state.pcEngine.pin, 'pcpin')); } catch (e) {}
  }
  if (btn) { btn.textContent = 'Starting…'; btn.disabled = true; }
  showToast('Starting PC Engine…');
  const a = document.createElement('a'); a.href = 'ssiro-engine://start?pin=' + state.pcEngine.pin; document.body.appendChild(a); a.click(); a.remove();
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 2000));
    if (await pcQuickConnect()) { showToast('✓ PC Engine started & connected'); try { renderAll(); } catch (e) {} return true; }
    // Engine is up but rejects our PIN: stop retrying (5 wrong tries lock it for 5 min)
    if ([403, 429].includes(pcQuickConnect.lastCode)) { if (btn) { btn.textContent = '▶ Start PC Engine'; btn.disabled = false; } pcEngineFixPopup(new Error('PIN ' + pcQuickConnect.lastCode)); return false; }
  }
  if (btn) { btn.textContent = '▶ Start PC Engine'; btn.disabled = false; }
  openModal('One-time setup needed', `<div class="space-y-2 text-xs text-ink"><ol class="list-decimal pl-4 space-y-1"><li>In your PC folder open <b>pc-engine</b></li><li>Double-click <b>Install_One_Click.bat</b> (only once)</li><li>Press Connect PC again: it starts by itself. After this the engine also starts with Windows.</li></ol><div class="text-[10px] text-muted">If Chrome asks "Open?", tick Always allow.</div><button onclick="closeModal()" class="px-3 py-1.5 rounded-lg bg-white border border-warmborder text-[11px] font-bold">Close</button></div>`);
  return false;
}
// PC Engine: silent auto-connect + plain-language fix popup
// Engine on this same PC: no PIN needed (engine v204+). A PIN is only for phones/Wi-Fi.
function pcIsLocal(u) { return /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?(\/|$)/i.test(String(u || 'http://127.0.0.1:5050')); }
async function pcQuickConnect() {
  const base = String(state.pcEngine?.url || 'http://127.0.0.1:5050').replace(/\/+$/, ''), pin = (state.pcEngine?.pin || '').trim();
  if (!pin && !pcIsLocal(base)) return false;
  pcQuickConnect.lastCode = 0;
  try {
    let r = await fetch(base + '/api/status', { headers: pin ? { 'X-SSIRO-PIN': pin } : {} });
    pcQuickConnect.lastCode = r.status;
    if (r.status === 401 && /^\d{6}$/.test(pin)) { // fresh engine: pair our PIN once, then retry
      const pr = await fetch(base + '/api/pair', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin }) });
      if (!pr.ok) { pcQuickConnect.lastCode = pr.status; return false; }
      r = await fetch(base + '/api/status', { headers: { 'X-SSIRO-PIN': pin } });
    }
    if (!r.ok) return false;
    if (!pin) { // local engine needs no PIN; keep a stand-in so features that check for one still use the PC
      state.pcEngine.pin = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
      try { sessionStorage.setItem('ssiro_pc_pin', state.pcEngine.pin); localStorage.setItem('ssiro_pc_pin_e', venc(state.pcEngine.pin, 'pcpin')); } catch (e) {}
    }
    state.pcEngine.status = await r.json(); state.pcEngine.connected = true; return true;
  } catch (e) { return false; }
}
function pcEngineFixPopup(err) {
  const m = String(err?.message || ''), pinBad = /PIN|401|403|locked|429/i.test(m), noPin = /Enter 6-digit/i.test(m);
  const oldLocal = pinBad && pcIsLocal(state.pcEngine?.url);
  const steps = oldLocal ? ['PC पर पुराना इंजन चल रहा है (उसमें PIN वाला चेक है)', 'Task Manager खोलें → Python वाला काम End task करें', 'फिर यहाँ ▶ Start PC Engine दबाएँ: नया इंजन खुद आ जाएगा, PIN नहीं लगेगा']
    : noPin ? ['Open pc-engine/studio_config.json (or the black engine window)', 'Copy the 6-digit PIN into the PIN box', 'Press Connect PC']
    : pinBad ? ['PIN is wrong (or locked for 5 min after 5 wrong tries)', 'Copy the PIN shown in the black engine window', 'Paste it in the PIN box and press Connect PC']
    : ['Engine is not running: double-click Start_PC_Engine.bat in the pc-engine folder', 'Keep the black window open', 'Press Connect PC again', 'Still failing? Chrome → Site settings → allow "Local network access" for this app'];
  openModal('PC Engine not connected', `<div class="space-y-2 text-xs text-ink"><ol class="list-decimal pl-4 space-y-1">${steps.map(x => '<li>' + escapeHtml(x) + '</li>').join('')}</ol><div class="text-[10px] text-muted break-words">${escapeHtml(m.slice(0, 120))}</div><button onclick="closeModal()" class="px-3 py-1.5 rounded-lg bg-white border border-warmborder text-[11px] font-bold">Close</button></div>`);
}
const APP_VERSION = 'v234';
function ssiroRestoreTab() { try { const t = localStorage.getItem('ssiro_tab'); if (t && AGENT_MODULES.some(m => m.id === t)) state.activeTab = t; } catch (e) {} window.__tabReady = true; }
function renderAll() {
  if (window.__tabReady) {
    try { localStorage.setItem('ssiro_tab', state.activeTab); } catch (e) {}
    // v226: a section you open here is shown on your other device too (not the one restored at start)
    try { if (window.__lastTab && window.__lastTab !== state.activeTab) syncNotePlace(state.activeTab); window.__lastTab = state.activeTab; } catch (e) {}
  }
  destroyCharts();
  renderSidebarNav();
  renderHeaderAndPoolStatus();
  renderLiveLog();
  try { renderDesktopStatusBar(); } catch (e) {}
  try { window.SSIRO_Device?.syncPc(); } catch (e) {}

  const main = document.getElementById('mainContent');
  const views = {
    dashboard: renderDashboardView,
    impact: renderImpactView,
    revenue: typeof renderRevenueView === 'function' ? renderRevenueView : renderDashboardView,
    full_audit: renderFullAuditView,
    doctor: renderDoctorView,
    seo: renderSeoView,
    clipper: renderClipperView,
    thumbnail: renderThumbnailView,
    planner: renderPlannerView,
    research: renderResearchView,
    radar: renderRadarView,
    script: renderScriptView,
    comments: renderCommentsView,
    ssiro_smart: renderSsiroSmartView,
    repurpose: renderRepurposeView,
    chat: renderChatView,
    autopilot: renderAutopilotView,
    uploads: renderUploadAutopilotView,
    playlists: typeof renderPlaylistView === 'function' ? renderPlaylistView : renderDashboardView
  };
  main.innerHTML = lightenInlineImages((views[state.activeTab] || renderDashboardView)());
  document.querySelectorAll('input, textarea').forEach(el => el.setAttribute('autocomplete', 'off'));
  if (window.lucide) lucide.createIcons();
  bindViewEvents();
  try { if (window.SSIRO_Layout) SSIRO_Layout.bind(main); } catch (e) {}
  try { if (state.activeTab === 'revenue' && typeof bindRevenueView === 'function') bindRevenueView(main); } catch (e) { console.warn('revenue view', e); }
  try { if (state.activeTab === 'playlists' && typeof bindPlaylistView === 'function') bindPlaylistView(main); } catch (e) { console.warn('playlist view', e); }
  upgradeNativeSelectsToPremium(main);
  closeSsiroSelectPortal();
  main.querySelectorAll('.clean-open-btn').forEach(b => b.addEventListener('click', () => openCleanConfirm(b.getAttribute('data-clean-scope'))));
  document.getElementById('autoCleanCb')?.addEventListener('change', e => { state.autoClean = e.target.checked; saveState(); showToast(e.target.checked ? 'Auto-clean on' : 'Auto-clean off', 'info'); });
  document.getElementById('runAutoCleanNowBtn')?.addEventListener('click', () => { const wasOff = state.autoClean === false; state.autoClean = true; const r = autoSenseClean(); if (wasOff) state.autoClean = false; renderAll(); if (!r?.done?.length) showToast(`🧹 Cleaned — ${fmtBytes(r?.freed || 0)} freed`); });
}

function stopSsiroSmartLoops() {
  if (window.__ssiroSmartPollTimer) {
    clearInterval(window.__ssiroSmartPollTimer); clearTimeout(window.__ssiroSmartPollTimer);
    window.__ssiroSmartPollTimer = null;
  }
  if (window.__ssiroSmartRec) {
    try { window.__ssiroSmartRec.stop(); } catch (e) {}
    window.__ssiroSmartRec = null;
  }
}

function bindViewEvents() {
  const v = getSelectedVideo() || { id: 'custom', title: state.thumbLab.manualTitle || state.thumbLab.docName || 'Custom Topic', ctr: 0, avgRetention: 0, views: 0, duration: '00:00', issues: [], transcript: state.clipperLab.customTranscript || '', description: '', clips: [] };
  document.querySelectorAll('.switch-ch-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      const cid = btn.getAttribute('data-switch-ch');
      if (switchToSavedChannel(cid, { showSwitchToast: true })) renderAll();
    });
  });
  document.querySelectorAll('.ch-connect-oauth-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      triggerGoogleOAuthConnect({ fastReconnect: false, autoSync: true });
    });
  });
  document.querySelectorAll('.quick-go-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.activeTab = btn.getAttribute('data-quick-go'); renderAll(); });
  });

  // Hindi Info Popups
  document.querySelectorAll('.hindi-info-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      openModal(`${btn.getAttribute('data-info-title')}`, `
        <p class="text-sm leading-relaxed text-ink">${escapeHtml(btn.getAttribute('data-info-hindi'))}</p>
      `);
    });
  });

  // Dashboard events
  const dashPicker = document.getElementById('dashVideoPicker');
  if (dashPicker) dashPicker.addEventListener('change', e => { state.selectedVideoId = e.target.value; renderAll(); });
  if (document.getElementById('dashRetentionCanvas')) {
    renderRetentionChart('dashRetentionCanvas', v);
    ensureVideoRealRetentionCurve(v, 'dashRetentionCanvas');
  }

  const dashApply = document.getElementById('dashApplyFixBtn');
  if (dashApply) dashApply.addEventListener('click', () => openFixReviewModal(v.id));

  const dashPaste = document.getElementById('dashPasteBtn');
  if (dashPaste) dashPaste.addEventListener('click', () => openPasteApplyModal(v));

  const dashRegen = document.getElementById('dashRegenSeoBtn');
  if (dashRegen) dashRegen.addEventListener('click', () => withButtonLoading(dashRegen, 'Running...', async () => {
    const trX = typeof ensureSeoTranscript === 'function' ? await ensureSeoTranscript(v, { onStatus: (t) => showToast(t, 'info') }) : '';
    if (!trX) { showToast('📄 Transcript needed — no captions found. Open Review Fix and tap 📋 to paste it', 'error'); return; }
    const res = await runMasterAI({
      taskType: 'seo', maxTokens: 120,
      systemPrompt: `Return ONE YouTube title only (no quotes, no explanation) in Hindi (Devanagari, English/Hinglish search words where natural) for a history/archaeology channel: ${SEO_RULES.title.min}-${SEO_RULES.title.max} characters, main search keyword within the first ${SEO_RULES.kwWithin} characters, honest to the video, no clickbait words, no ALL CAPS, emoji at most one and usually none. Use only facts from the input. Match the voice of the channel's best titles.`,
      userPrompt: `Channel's best titles:\n${topChannelTitles(v.id, 5) || '-'}\n\nCurrent title: ${v.title}\nDescription: ${String(v.description || '').slice(0, 500)}\n\nVideo transcript (the title must say what the video really says):\n${typeof uapFitTranscript === 'function' ? uapFitTranscript(trX, 6000) : trX.slice(0, 6000)}`,
      demoFallbackFn: () => ''
    });
    if (!aiOk(res)) { showToast('AI unavailable', 'error'); return; }
    const t = seoTrimTitle(String(res.text.split('\n').map(x => x.trim()).filter(Boolean)[0] || '').replace(/^["'“”]+|["'“”]+$/g, '').replace(/\*+/g, ''), 98);
    if (res.cut || !seoTitleComplete(t)) { showToast('Incomplete AI reply — retry', 'error'); return; } // same completeness check as every other writer
    v.optimizedTitle = t;
    saveState();
    showToast(`New title ready (${res.providerUsed})`);
    renderAll();
  }));

  const dashGoClip = document.getElementById('dashGoClipperBtn');
  if (dashGoClip) dashGoClip.addEventListener('click', () => { state.activeTab = 'clipper'; renderAll(); });

  const dashConnectBtn = document.getElementById('dashOpenConnectModalBtn');
  if (dashConnectBtn) dashConnectBtn.addEventListener('click', openChannelConnectModal);

  const dashCardConnect = document.getElementById('dashCardConnectBtn');
  if (dashCardConnect) dashCardConnect.addEventListener('click', openChannelConnectModal);

  const dashQuickReconnect = document.getElementById('dashQuickReconnectBtn');
  if (dashQuickReconnect) dashQuickReconnect.addEventListener('click', () => {
    triggerGoogleOAuthConnect({ fastReconnect: true, autoSync: false });
  });

  const dashQuickSync = document.getElementById('dashQuickSyncBtn');
  if (dashQuickSync) dashQuickSync.addEventListener('click', () => withButtonLoading(dashQuickSync, 'Syncing...', async () => {
    if (state.oauth.connected && state.oauth.accessToken) {
      await runUnifiedPostLoginSync(state.oauth.accessToken);
    } else if (state.oauth.quickHandle && state.oauth.ytApiKey) {
      await syncChannelByHandle(state.oauth.quickHandle, state.oauth.ytApiKey);
    } else if (state.oauth.clientId) {
      triggerGoogleOAuthConnect({ fastReconnect: true, autoSync: true });
    } else {
      openChannelConnectModal();
    }
  }));

  const dashThumbInspect = document.getElementById('dashThumbInspectBtn');
  if (dashThumbInspect) dashThumbInspect.addEventListener('click', () => openVideoStatusModal(v));

  document.getElementById('dashAutoFixKpiCard')?.addEventListener('click', openAutoFixQueueModal);
  document.querySelectorAll('.dash-pick-vid-card').forEach(card => {
    card.addEventListener('click', () => {
      state.selectedVideoId = card.getAttribute('data-pick-dash-vid');
      renderAll();
    });
  });
  document.querySelectorAll('[data-select-vid-tab]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const [vidId, tabId] = String(el.getAttribute('data-select-vid-tab') || '').split('|');
      if (vidId) state.selectedVideoId = vidId;
      if (tabId) state.activeTab = tabId;
      if (tabId === 'doctor' && vidId) window.__ssiroOpenDoctorFor = vidId;
      renderAll();
    });
  });
  document.querySelectorAll('.dash-fix-now-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-dash-fix-now');
      if (id) openFixReviewModal(id);
    });
  });
  document.getElementById('dashShowcasePrev')?.addEventListener('click', () => {
    const len = Math.max(1, state.videos.length);
    state.dashShowcaseIdx = ((state.dashShowcaseIdx || 0) - 1 + len) % len;
    renderAll();
  });
  document.getElementById('dashShowcaseNext')?.addEventListener('click', () => {
    state.dashShowcaseIdx = ((state.dashShowcaseIdx || 0) + 1) % Math.max(1, state.videos.length);
    renderAll();
  });
  document.getElementById('dashViralToggle')?.addEventListener('click', () => {
    state.dashViralOpen = !state.dashViralOpen;
    renderAll();
  });
  document.getElementById('dashFixToggle')?.addEventListener('click', () => {
    state.dashFixOpen = state.dashFixOpen === false;
    renderAll();
  });
  document.querySelectorAll('.fix-filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      state.dashFixFilter = btn.getAttribute('data-fix-filter') || 'all';
      renderAll();
    });
  });

  if (window.__dashTickerInterval) { clearInterval(window.__dashTickerInterval); window.__dashTickerInterval = null; }
  // No auto-slide: the dashboard only changes when the user taps ‹ ›, so pickers and lists stay open while reading.

  // Impact & Fixed Tab events (Filter, Export CSV, Archive, Delete Individual & Clear All)
  document.querySelectorAll('.impact-filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      state.impactFilter = btn.getAttribute('data-impact-filter') || 'all';
      renderAll();
    });
  });
  document.getElementById('exportImpactCsvBtn')?.addEventListener('click', () => {
    const rows = Object.values(state.fixHistory || {}).filter(r => r && r.liveVerified === true);
    if (!rows.length) { showToast('No verified records to export', 'info'); return; }
    const escCsv = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const header = ['Video ID', 'Old Title', 'Current Title', 'Change', 'Fixed Date', 'Status', 'Views/day Before', 'Views/day After', 'Impr/day Before', 'Impr/day After', 'CTR Before %', 'CTR After %', 'Avg Viewed Before %', 'Avg Viewed After %', 'Source', 'Archived'];
    const lines = [header.join(',')];
    rows.forEach(r => {
      const lv = state.videos.find(x => x.id === r.videoId);
      const st = getVideoFixStatus(lv, r);
      const b = r.impact?.before || {}, a = r.impact?.after || {};
      lines.push([
        escCsv(r.videoId), escCsv(r.videoTitle), escCsv(lv?.title || r.afterTitle), escCsv(r.fixType),
        escCsv(String(r.fixedAt || '').slice(0, 10)), escCsv(st.verdictLabel),
        b.viewsPerDay ?? '', a.viewsPerDay ?? '', b.imprPerDay ?? '', a.imprPerDay ?? '', b.ctr ?? '', a.ctr ?? '', b.avp ?? '', a.avp ?? '',
        escCsv(r.impact?.source || 'snapshot'), Boolean(r.archived)
      ].join(','));
    });
    downloadFile(`ssiro_impact_roi_${new Date().toISOString().slice(0, 10)}.csv`, lines.join('\n'), 'text/csv');
  });
  document.getElementById('clearAllImpactBtn')?.addEventListener('click', () => {
    const keys = Object.keys(state.fixHistory || {});
    if (!keys.length) return;
    openModal('Clear History', `
      <div class="space-y-3 text-xs">
        <p class="text-ink">Delete all <strong>${keys.length}</strong> records? These videos will be audited again.</p>
        <div class="flex justify-end gap-2">
          <button type="button" id="cancelClrImpBtn" class="px-3.5 py-2 rounded-xl bg-stone-100 font-semibold">Cancel</button>
          <button type="button" id="confirmClrImpBtn" class="px-4 py-2 rounded-xl bg-crimson text-white font-bold">🗑 Delete All Records</button>
        </div>
      </div>
    `);
    document.getElementById('cancelClrImpBtn')?.addEventListener('click', closeModal);
    document.getElementById('confirmClrImpBtn')?.addEventListener('click', () => {
      state.fixHistory = {};
      state.videos.forEach(vid => { vid.applied = false; });
      const ch = state.savedChannels.find(c => c.id === state.selectedChannel);
      if (ch && Array.isArray(ch.videos)) ch.videos.forEach(vid => { vid.applied = false; });
      saveState();
      closeModal();
      showToast('History cleared');
      renderAll();
    });
  });
  document.querySelectorAll('.impact-archive-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-impact-archive');
      if (id && state.fixHistory?.[id]) {
        state.fixHistory[id].archived = !state.fixHistory[id].archived;
        saveState();
        showToast(state.fixHistory[id].archived ? 'Archive में रखा' : 'वापस लिस्ट में');
        renderAll();
      }
    });
  });
  document.querySelectorAll('.impact-delete-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-impact-delete');
      if (!id || !state.fixHistory?.[id]) return;
      if (!window.confirm('यह रिकॉर्ड हटाएँ? वीडियो फिर से Fix queue में जाँचा जाएगा।')) return;
      delete state.fixHistory[id];
      const vidObj = state.videos.find(x => x.id === id);
      if (vidObj) vidObj.applied = false;
      const ch = state.savedChannels.find(c => c.id === state.selectedChannel);
      const chVid = ch?.videos?.find(x => x.id === id);
      if (chVid) chVid.applied = false;
      saveState();
      showToast('रिकॉर्ड हटाया');
      renderAll();
    });
  });
  document.getElementById('impactConnectBtn')?.addEventListener('click', () => { if (state.oauth.clientId) triggerGoogleOAuthConnect({ fastReconnect: true, autoSync: true, keepCurrentTab: true }); else openChannelConnectModal(); });
  const impBtn = document.getElementById('impactSyncAndAnalyzeBtn');
  if (impBtn) impBtn.addEventListener('click', () => withButtonLoading(impBtn, 'Updating...', runImpactLedgerAnalysis));
  document.querySelectorAll('.impact-recheck-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-impact-recheck');
      if (id && state.videos.some(x => x.id === id)) openFixReviewModal(id);
    });
  });

  // Full Audit events
  document.getElementById('auditEmptyConnectBtn')?.addEventListener('click', openChannelConnectModal);
  document.getElementById('auditReconnectQuickBtn')?.addEventListener('click', () => triggerGoogleOAuthConnect({ fastReconnect: true, autoSync: true, keepCurrentTab: true }));
  const curAuditCh = state.savedChannels.find(x => x.id === state.selectedChannel);
  if (document.getElementById('auditAnalyticsChartCanvas') && curAuditCh?.realAnalytics?.dailyRows?.length) {
    renderAuditAnalyticsChart('auditAnalyticsChartCanvas', curAuditCh.realAnalytics.dailyRows);
  }
  const refAnaBtn = document.getElementById('auditRefreshAnalyticsBtn');
  if (refAnaBtn) refAnaBtn.addEventListener('click', () => withButtonLoading(refAnaBtn, 'Loading...', async () => {
    if (!state.oauth.connected || !state.oauth.accessToken) {
      triggerGoogleOAuthConnect({ fastReconnect: true, autoSync: true, keepCurrentTab: true });
      return;
    }
    const ra = await fetchRealChannelAnalytics(state.oauth.accessToken, 28);
    if (!ra) { showToast('Analytics unavailable — reconnect', 'error'); return; }
    if (curAuditCh) {
      curAuditCh.realAnalytics = ra;
      curAuditCh.channelBrain = analyzeChannelDnaAndSkill(curAuditCh, state.videos);
      saveState();
    }
    showToast('✅ Analytics (28d) updated');
    renderAll();
  }));
  document.getElementById('saveBrainNoteBtn')?.addEventListener('click', () => {
    if (!curAuditCh) return;
    curAuditCh.channelBrain = curAuditCh.channelBrain || analyzeChannelDnaAndSkill(curAuditCh, state.videos);
    curAuditCh.channelBrain.customNotes = (document.getElementById('auditBrainNotesIn')?.value || '').trim();
    saveState();
    showToast('🧠 Channel Brain updated');
  });
  const deepAuditBtn = document.getElementById('runDeepFullAuditBtn');
  if (deepAuditBtn) deepAuditBtn.addEventListener('click', () => withButtonLoading(deepAuditBtn, 'Auditing...', async () => {
    if (!curAuditCh) return;
    await runChannelFullAudit(curAuditCh, { by: 'manual' });
    showToast('✅ Audit saved');
    renderAll();
  }));
  // Tap a health status / "need fix" → open Channel Doctor with that filter (one place for the per-video list)
  document.querySelectorAll('[data-audit-doc]').forEach(btn => btn.addEventListener('click', () => {
    state.doctorFilter = btn.getAttribute('data-audit-doc') || 'All';
    state.doctorType = 'All'; state.doctorQ = '';
    state.activeTab = 'doctor'; saveState(); renderAll();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
  }));

  // Doctor events
  const docVerifySync = document.getElementById('docVerifySyncBtn');
  if (docVerifySync) docVerifySync.addEventListener('click', () => withButtonLoading(docVerifySync, 'Syncing...', async () => {
    if (state.oauth.connected && state.oauth.accessToken) {
      await syncChannelWithToken(state.oauth.accessToken, { keepCurrentTab: true });
    } else if (state.oauth.quickHandle && state.oauth.ytApiKey) {
      await syncChannelByHandle(state.oauth.quickHandle, state.oauth.ytApiKey, { keepCurrentTab: true });
    } else if (state.oauth.clientId) {
      triggerGoogleOAuthConnect({ fastReconnect: true, autoSync: true, keepCurrentTab: true });
    } else {
      openChannelConnectModal();
    }
  }));
  document.querySelectorAll('.doc-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.doctorFilter = btn.getAttribute('data-doc-filter'); state.doctorShow = 24; renderAll(); });
  });
  document.querySelectorAll('.doc-type-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.doctorType = btn.getAttribute('data-doc-type'); state.doctorShow = 24; renderAll(); });
  });
  ['docClearFilters', 'docClearFilters2'].forEach(id => document.getElementById(id)?.addEventListener('click', () => { state.doctorFilter = 'All'; state.doctorType = 'All'; state.doctorQ = ''; state.doctorShow = 24; renderAll(); }));
  document.getElementById('docConnectBtn')?.addEventListener('click', () => { if (typeof openChannelConnectModal === 'function') openChannelConnectModal(); });
  document.getElementById('docSortSel')?.addEventListener('change', e => { state.doctorSort = e.target.value; renderAll(); });
  document.getElementById('docShowMoreBtn')?.addEventListener('click', () => { const y = window.scrollY; state.doctorShow = (Number(state.doctorShow) || 24) + 24; renderAll(); window.scrollTo(0, y); });
  const docSearch = document.getElementById('docSearchIn');
  if (docSearch) {
    docSearch.addEventListener('input', () => {
      clearTimeout(window.__docSearchT);
      window.__docSearchT = setTimeout(() => {
        state.doctorQ = docSearch.value; state.doctorShow = 24; renderAll();
        const el = document.getElementById('docSearchIn'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
      }, 350);
    });
  }
  document.querySelectorAll('.video-select-card').forEach(card => {
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); } });
    card.addEventListener('click', () => {
      const picked = state.videos.find(x => x.id === card.getAttribute('data-select-vid'));
      if (picked) openDoctorVideoModal(picked);
    });
  });
  // Coming from another screen with a chosen video (e.g. Command Home → Doctor): open its X-Ray sheet once.
  if (state.activeTab === 'doctor' && window.__ssiroOpenDoctorFor) {
    const want = state.videos.find(x => x.id === window.__ssiroOpenDoctorFor);
    window.__ssiroOpenDoctorFor = '';
    if (want) setTimeout(() => openDoctorVideoModal(want), 60);
  }

  const parseCsvRow = (line) => {
    const cols = [];
    let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = !inQ;
      } else if (ch === ',' && !inQ) {
        cols.push(cur.trim()); cur = '';
      } else {
        cur += ch;
      }
    }
    cols.push(cur.trim());
    return cols;
  };

  const csvIn = document.getElementById('csvImportInput');
  if (csvIn) csvIn.addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const lines = String(ev.target.result || '').split(/\r?\n/).filter(Boolean);
      if (lines.length < 2) { showToast('CSV appears empty', 'error'); return; }
      const headers = parseCsvRow(lines[0]).map(h => h.toLowerCase());
      const titleIdx = headers.findIndex(h => h.includes('video title') || h === 'title');
      const ctrIdx = headers.findIndex(h => h.includes('click-through') || h.includes('ctr'));
      const viewsIdx = headers.findIndex(h => h === 'views');
      let updatedCount = 0;
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvRow(lines[i]);
        const t = titleIdx >= 0 ? cols[titleIdx] : '';
        if (!t) continue;
        const tNorm = t.toLowerCase().trim();
        const match = state.videos.find(x => x.title.toLowerCase().trim() === tNorm)
          || state.videos.find(x => tNorm.length >= 12 && x.title.toLowerCase().includes(tNorm.slice(0, 24)));
        if (match) {
          if (ctrIdx >= 0 && !isNaN(parseFloat(cols[ctrIdx]))) {
            match.ctr = parseFloat(cols[ctrIdx]);
            match.ctrEstimated = false;
          }
          if (viewsIdx >= 0) {
            const vNum = parseInt(String(cols[viewsIdx] || '').replace(/,/g, ''), 10);
            if (!isNaN(vNum)) match.views = vNum;
          }
          updatedCount++;
        }
      }
      saveState();
      showToast(`Parsed ${file.name} (${lines.length - 1} rows, ${updatedCount} matched)`);
      addLog('Channel Doctor', `Parsed YouTube Studio CSV (${file.name})`, 'emerald');
      renderAll();
    };
    reader.readAsText(file);
  });

  // SEO Surgeon events
  const seoPick = document.getElementById('seoVideoPicker');
  if (seoPick) seoPick.addEventListener('change', e => { state.selectedVideoId = e.target.value; state.seoPushSuccess = null; renderAll(); });
  document.getElementById('reopenSeoEditorBtn')?.addEventListener('click', () => { state.seoPushSuccess = null; renderAll(); });
  document.querySelectorAll('.seo-toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const k = btn.getAttribute('data-seo-toggle');
      if (!state.seoToggles) state.seoToggles = { beforeDesc: false, beforeTags: false, afterDesc: false, afterTags: false };
      state.seoToggles[k] = !state.seoToggles[k];
      renderAll();
    });
  });
  const autoGrowSeoBoxes = () => {
    document.querySelectorAll('.seo-autogrow').forEach(ta => {
      if (ta.offsetParent === null) return;
      ta.style.height = 'auto';
      ta.style.height = `${Math.max(44, ta.scrollHeight)}px`;
    });
  };
  if (state.activeTab === 'seo') setTimeout(autoGrowSeoBoxes, 10);

  // Auto-restore full YouTube snippet if truncated (<450 chars) & auto-suggest AI Title + Description once per video
  if (state.activeTab === 'seo' && v && !String(v.id || '').startsWith('vid_')) {
    if (!v._fullSnippetFetched && (v.description || '').length <= 450 && (state.oauth.accessToken || state.oauth.ytApiKey)) {
      v._fullSnippetFetched = true;
      (async () => {
        try {
          const url = state.oauth.accessToken
            ? `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(v.id)}`
            : `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(v.id)}&key=${encodeURIComponent(state.oauth.ytApiKey)}`;
          const hdrs = state.oauth.accessToken ? { Authorization: `Bearer ${state.oauth.accessToken}` } : {};
          const r = await fetch(url, { headers: hdrs });
          if (r.ok) {
            const d = await r.json();
            const sn = d?.items?.[0]?.snippet;
            if (sn && sn.description && sn.description.length > (v.description || '').length) {
              v.title = sn.title || v.title;
              v.description = sn.description;
              if (Array.isArray(sn.tags)) v.tags = sn.tags;
              saveState();
              if (state.activeTab === 'seo' && state.selectedVideoId === v.id) renderAll();
            }
          }
        } catch (e) {}
      })();
    }
    if (!v._seoAutoSuggested && getActiveProviders().length > 0 && (!v.aiSuggestedTitle || !v.optimizedDescription || v.optimizedDescription === v.description)) {
      v._seoAutoSuggested = true;
      // v231: only for a video he stays on (4 s), not for every video passed while scrolling the picker
      setTimeout(async () => {
        if (state.activeTab !== 'seo' || state.selectedVideoId !== v.id) { v._seoAutoSuggested = false; return; }
        try {
          // suggestions only after reading the video (captions; no PC/Gemini work in the background)
          if (typeof ensureSeoTranscript === 'function' && !(await ensureSeoTranscript(v, { noPc: true, noGemini: true }))) return;
          const { needTitle, needDesc, allGood, systemPrompt, userPrompt, chaptersOk, durSec } = buildProSeoPrompts(v, v.title, v.description, v.tags || [], false);
          if (allGood) return;
          const res = await runMasterAI({ taskType: 'seo', systemPrompt, userPrompt, maxTokens: needDesc ? 4000 : 1200, demoFallbackFn: () => '{}' });
          if (res.cut) return; // cut-off reply: no half suggestion
          const r = normalizeSeoAiReply(extractJsonFromAI(res.text), { needTitle, needDesc, needTags: false, origDesc: v.description || '', chaptersOk, durSec });
          let changed = false;
          if (r.title) {
            v.aiSuggestedTitle = r.title;
            changed = true;
          }
          if (r.description) {
            const fullD = r.description;
            v.aiSuggestedDescription = fullD;
            if (!v.optimizedDescription || v.optimizedDescription === v.description) v.optimizedDescription = fullD;
            changed = true;
          }
          if (changed) {
            saveState();
            if (state.activeTab === 'seo' && state.selectedVideoId === v.id && !liveUserIsTyping()) renderAll();
          }
        } catch (e) {}
      }, 4000);
    }
  }
  document.getElementById('applyAiSuggestedTitleBtn')?.addEventListener('click', () => {
    if (!v.aiSuggestedTitle) return;
    v.optimizedTitle = v.aiSuggestedTitle;
    saveState();
    renderAll();
    showToast('✅ Title applied');
  });
  if (document.getElementById('seoRevenueChartCanvas') && state.videos.length) {
    renderSeoRevenueChart('seoRevenueChartCanvas', state.videos, v.id, state.revenueNiche, state.revenueCurrency);
  }

  const bindDropTagButtons = () => {
    document.querySelectorAll('.drop-seo-tag-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const dropVal = btn.getAttribute('data-drop-seo-tag');
        const tagsEl = document.getElementById('seoTagsInput');
        if (!tagsEl) return;
        const nextTags = tagsEl.value.split(',').map(s => s.trim()).filter(x => x && x !== dropVal);
        tagsEl.value = nextTags.join(', ');
        v.optimizedTags = nextTags;
        saveState();
        refreshLiveSeoScore();
      });
    });
  };

  const refreshLiveSeoScore = () => {
    const tVal = document.getElementById('seoTitleInput')?.value || '';
    const dVal = document.getElementById('seoDescInput')?.value || '';
    const rawTagsArr = (document.getElementById('seoTagsInput')?.value || '').split(',').map(s => s.trim()).filter(Boolean);
    const tagsArr = rawTagsArr.length ? rawTagsArr : (v.tags || []);
    const aud = auditSeoMetadata(tVal, dVal, tagsArr, v.type === 'Short' ? 'short' : 'long');

    const chk = document.getElementById('seoChecksRow');
    if (chk) chk.innerHTML = seoChecksInline(aud);
    const badge = document.getElementById('seoScoreBadge');
    if (badge) badge.textContent = `After: ${aud.overall}/100`;
    const rt = document.getElementById('seoRatioTitle');
    if (rt) rt.innerHTML = `<span class="${aud.titleScore >= 80 ? 'text-emerald-700' : aud.titleScore >= 56 ? 'text-amber-700' : 'text-crimson'}">${aud.titleScore}/100</span>`;
    const rd = document.getElementById('seoRatioDesc');
    if (rd) rd.innerHTML = `<span class="${aud.descPassed ? 'text-emerald-700' : 'text-crimson'}">${aud.descScore}/100</span>`;
    const rtg = document.getElementById('seoRatioTags');
    if (rtg) rtg.textContent = `${aud.tagsScore}/100`;
    const rch = document.getElementById('seoRatioChars');
    if (rch) rch.textContent = `${aud.tagChars}/500`;

    const tb = document.getElementById('seoTitleRankBadge');
    if (tb) tb.textContent = `${aud.titleVerdict} ${aud.titleScore}/100`;
    const db = document.getElementById('seoDescAuditBadge');
    if (db) db.textContent = aud.descPassed ? `Passed ✓ (${aud.descScore})` : `${aud.descScore}/100 • Add: ${aud.descMissing.join(', ')}`;
    const sb = document.getElementById('seoTagStatsBadge');
    if (sb) sb.textContent = rawTagsArr.length ? `${rawTagsArr.length} New • ${rawTagsArr.join(', ').length}/500` : `${aud.tagCount} Tags • ${aud.tagChars}/500`;

    const grid = document.getElementById('seoRankedTagsGrid');
    if (grid) {
      grid.innerHTML = aud.rankedTags.length ? aud.rankedTags.map(rtItem => renderRankedTagPill(rtItem, true)).join('') : '<span class="text-[11px] text-muted">No tags</span>';
      bindDropTagButtons();
    }
  };
  bindDropTagButtons();
  ['seoTitleInput', 'seoDescInput', 'seoTagsInput'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', () => {
      if (id === 'seoTitleInput') v.optimizedTitle = el.value;
      if (id === 'seoDescInput') v.optimizedDescription = el.value;
      if (id === 'seoTagsInput') v.optimizedTags = el.value.split(',').map(s => s.trim()).filter(Boolean);
      autoGrowSeoBoxes();
      refreshLiveSeoScore();
    });
  });
  const seoPush = document.getElementById('seoPushBtn');
  if (seoPush) seoPush.addEventListener('click', () => {
    v.optimizedTitle = document.getElementById('seoTitleInput').value.trim() || v.optimizedTitle;
    v.optimizedDescription = document.getElementById('seoDescInput').value.trim() || v.optimizedDescription;
    const typedTags = document.getElementById('seoTagsInput').value.split(',').map(s => s.trim()).filter(Boolean);
    if (typedTags.length) v.optimizedTags = typedTags;
    else if (!Array.isArray(v.optimizedTags) || !v.optimizedTags.length) v.optimizedTags = [...(v.tags || [])];
    applyFixToYouTube(v.id);
  });


  const runSmartSeoUpdate = async (btnEl, surgicalOnly = false) => {
    const curTitle = document.getElementById('seoTitleInput')?.value || v.title || '';
    const curDesc = document.getElementById('seoDescInput')?.value || v.description || '';
    const typedCurTags = (document.getElementById('seoTagsInput')?.value || '').split(',').map(s => s.trim()).filter(Boolean);
    const curTags = typedCurTags.length ? typedCurTags : (v.tags || []);
    // no transcript, no SEO: the AI must read the video first
    if (typeof ensureSeoTranscript === 'function' && !(await ensureSeoTranscript(v, { onStatus: (t) => showToast(t, 'info') }))) {
      showToast('📄 Transcript needed — no captions found. Open Review Fix and tap 📋 to paste it', 'error');
      return;
    }
    const { curAud, needTitle, needDesc, needTags, allGood, systemPrompt, userPrompt, chaptersOk, durSec } = buildProSeoPrompts(v, curTitle, curDesc, curTags, surgicalOnly);

    if (allGood) {
      showToast('✅ All Good! Title, Description & Tags are already strong');
      return;
    }

    let res = await runMasterAI({
      taskType: 'seo',
      systemPrompt,
      userPrompt,
      maxTokens: needDesc ? 4000 : 1200,
      demoFallbackFn: () => ''
    });
    // v231: same fallback as Review Fix — a failed or cut reply is asked once more with a shorter transcript and more room
    if (!aiOk(res) || res.cut) {
      const small = buildProSeoPrompts(v, curTitle, curDesc, curTags, surgicalOnly, null, needDesc ? 2000 : 800);
      const again = await runMasterAI({ taskType: 'seo', systemPrompt: small.systemPrompt, userPrompt: small.userPrompt, maxTokens: needDesc ? 6000 : 1800, fresh: true, demoFallbackFn: () => '' });
      if (aiOk(again) && !again.cut) res = again;
    }
    if (!aiOk(res)) { showToast('AI unavailable — add a key or retry', 'error'); return; }
    if (res.cut) { showToast('AI का जवाब बीच में कटा — अधूरा नहीं भरा, फिर से दबाएँ', 'error'); return; }
    try {
      const r = normalizeSeoAiReply(extractJsonFromAI(res.text), { needTitle, needDesc, needTags, origDesc: v.description || curDesc, chaptersOk, durSec });
      const updated = [];
      if (r.title) {
        const t = r.title;
        document.getElementById('seoTitleInput').value = t;
        v.optimizedTitle = t;
        updated.push('Title');
      }
      if (!state.seoToggles) state.seoToggles = { beforeDesc: false, beforeTags: false, afterDesc: false, afterTags: false };
      if (r.description) {
        const d = r.description;
        document.getElementById('seoDescInput').value = d;
        v.optimizedDescription = d;
        state.seoToggles.afterDesc = true;
        updated.push('Description');
      }
      if (r.hashtags?.length) v.optimizedHashtags = r.hashtags;
      if (r.comment && !state.chapterPinResult?.pinnedComment) { state.chapterPinResult = { ...(state.chapterPinResult || {}), pinnedComment: r.comment }; state.seoExtrasFor = v.id; }
      if (r.tags?.length) {
        v.optimizedTags = r.tags;
        document.getElementById('seoTagsInput').value = v.optimizedTags.join(', ');
        state.seoToggles.afterTags = true;
        updated.push('Tags');
      }
      saveState();
      renderAll();
      showToast(updated.length ? `✨ Updated (${updated.join(', ')}) via ${res.providerUsed}` : `✅ All Good (${curAud.overall}/100)`);
    } catch (e) {
      showToast('Incomplete AI reply — retry', 'error');
    }
  };

  const seoSurgical = document.getElementById('seoSurgicalBtn');
  if (seoSurgical) seoSurgical.addEventListener('click', () => withButtonLoading(seoSurgical, 'Refining...', () => runSmartSeoUpdate(seoSurgical, true)));
  const seoGen = document.getElementById('seoGenerateBtn');
  if (seoGen) seoGen.addEventListener('click', () => withButtonLoading(seoGen, 'Generating...', () => runSmartSeoUpdate(seoGen, 'full')));
  const seoBG = document.getElementById('seoBridgeGemini');
  if (seoBG) seoBG.addEventListener('click', () => launchPaidBridge('gemini', v, 'SEO Title, Description & Tags Fix'));
  const seoBC = document.getElementById('seoBridgeChatGPT');
  if (seoBC) seoBC.addEventListener('click', () => launchPaidBridge('chatgpt', v, 'SEO Title, Description & Tags Fix'));

  const revCur = document.getElementById('revenueCurrencySel');
  if (revCur) revCur.addEventListener('change', e => { state.revenueCurrency = e.target.value; saveState(); renderAll(); });
  const revNiche = document.getElementById('revenueNicheSel');
  if (revNiche) revNiche.addEventListener('change', e => { state.revenueNiche = e.target.value; saveState(); renderAll(); });

  const genAbBtn = document.getElementById('genAbTitlesBtn');
  if (genAbBtn) genAbBtn.addEventListener('click', () => withButtonLoading(genAbBtn, 'Generating...', async () => {
    const trX = typeof ensureSeoTranscript === 'function' ? await ensureSeoTranscript(v, { onStatus: (t) => showToast(t, 'info') }) : '';
    if (!trX) { showToast('📄 Transcript needed — no captions found. Open Review Fix and tap 📋 to paste it', 'error'); return; }
    const res = await runMasterAI({
      taskType: 'seo',
      json: true, maxTokens: 900,
      systemPrompt: `Write 3 YouTube title options in Hindi (Devanagari, with English/Hinglish search words where natural) for a history/archaeology channel. Each ${SEO_RULES.title.min}-${SEO_RULES.title.max} characters, main search keyword within the first ${SEO_RULES.kwWithin} characters, honest to the video, no clickbait words, no ALL CAPS, emoji at most one and usually none. Use only facts from the input. Match the voice of the channel's best titles.
Return STRICT JSON array: [{"angle":"Curiosity","title":"..."},{"angle":"Evidence","title":"..."},{"angle":"Question","title":"..."}]`,
      userPrompt: `Channel's best titles:\n${topChannelTitles(v.id, 5) || '-'}\n\nOriginal title: ${v.title}\nDescription: ${(v.description || '').slice(0, 600)}\n\nVideo transcript (every title must say what the video really says):\n${typeof uapFitTranscript === 'function' ? uapFitTranscript(trX, 6000) : trX.slice(0, 6000)}`,
      demoFallbackFn: () => ''
    });
    if (!aiOk(res)) { showToast('AI unavailable', 'error'); return; }
    try {
      const m = res.text.match(/\[[\s\S]*\]/);
      const arr = JSON.parse(m ? m[0] : res.text);
      if (res.cut) throw new Error('cut');
      if (Array.isArray(arr) && arr.length) { if (state.seoExtrasFor !== v.id) state.chapterPinResult = null; state.abTitles = arr.slice(0, 3).map(x => ({ ...x, title: seoTrimTitle(x?.title || '', 98) })).filter(x => seoTitleComplete(x.title)); state.seoExtrasFor = v.id; }
    } catch (e) { showToast('Incomplete AI reply — retry', 'error'); return; }
    showToast(`3 A/B Title hooks ready via ${res.providerUsed}`);
    renderAll();
  }));
  document.querySelectorAll('.pick-ab-title-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const newT = btn.getAttribute('data-pick-ab-title');
      if (!newT) return;
      v.optimizedTitle = newT.slice(0, 98);
      const tIn = document.getElementById('seoTitleInput');
      if (tIn) tIn.value = v.optimizedTitle;
      refreshLiveSeoScore();
      autoGrowSeoBoxes();
      saveState();
      showToast('Selected A/B Title applied to SEO Editor!');
    });
  });

  const genCpBtn = document.getElementById('genChapterPinBtn');
  if (genCpBtn) genCpBtn.addEventListener('click', () => withButtonLoading(genCpBtn, 'Generating...', async () => {
    let timed = '';
    const tr = realTranscript(v);
    if (/\[?\d{1,2}:\d{2}\]?/.test(tr.slice(0, 400))) timed = tr;
    else { try { timed = await fetchOwnTimedTranscript(v); } catch (e) { showToast(`Chapters need a timed transcript — ${e.message}`, 'info'); } }
    const durSec = parseIsoDurSec(v.duration) || tsToSec(v.duration) || 0;
    const res = await runMasterAI({
      taskType: 'seo', json: true, maxTokens: 900,
      systemPrompt: `Return STRICT JSON only: {"chapters": string, "pinnedComment": string}.
chapters: ${timed ? `5-10 lines "MM:SS शीर्षक", first line 00:00, times taken ONLY from the transcript timestamps, ascending, at least 10 seconds apart${durSec ? `, all before ${secToTs(durSec)}` : ''}. Titles 2-6 words in Hindi, specific to what is said there.` : 'empty string (no timestamps available).'}
pinnedComment: one warm Hindi question (max 220 chars) that invites viewers to share evidence or opinion on this exact topic. No clichés, no markdown.`,
      userPrompt: `Title: ${v.title}\n${timed ? `Transcript:\n${timed.slice(0, 14000)}` : `Description: ${String(v.description || '').slice(0, 800)}`}`,
      demoFallbackFn: () => ''
    });
    if (!aiOk(res)) { showToast('AI unavailable', 'error'); return; }
    let parsed;
    try { parsed = extractJsonFromAI(res.text); } catch (e) { showToast('Incomplete AI reply — retry', 'error'); return; }
    // validate chapters: ascending, ≥10 s apart, starts 00:00, within duration
    let last = -10; const ok = [];
    for (const line of String(parsed.chapters || '').split('\n')) {
      const m = line.trim().match(/^(\d{1,2}:\d{2}(?::\d{2})?)\s+(.+)$/);
      if (!m) continue;
      const sec = ok.length ? tsToSec(m[1]) : 0;
      if (isNaN(sec) || sec - last < 10 || (durSec && sec >= durSec)) continue;
      ok.push(`${secToTs(sec)} ${m[2].replace(/\*+/g, '').trim()}`); last = sec;
    }
    if (state.seoExtrasFor !== v.id) state.abTitles = [];
    state.chapterPinResult = { chapters: ok.length >= 3 ? ok.join('\n') : '', pinnedComment: String(parsed.pinnedComment || '').trim() };
    state.seoExtrasFor = v.id;
    showToast(ok.length >= 3 ? `Chapters (${ok.length}) + pin comment ready` : 'Pin comment ready (no timestamps for chapters)');
    renderAll();
  }));
  document.getElementById('insertChaptersBtn')?.addEventListener('click', () => {
    if (!state.chapterPinResult?.chapters || state.seoExtrasFor !== v.id) return;
    const dIn = document.getElementById('seoDescInput');
    const curDesc = (dIn?.value || v.optimizedDescription || '').trim();
    const updated = descWithChapters(curDesc, state.chapterPinResult.chapters);
    if (dIn) dIn.value = updated;
    v.optimizedDescription = updated;
    refreshLiveSeoScore();
    autoGrowSeoBoxes();
    saveState();
    showToast('Chapters inserted into Description!');
  });
  document.getElementById('copyPinBtn')?.addEventListener('click', () => {
    const txt = document.getElementById('pinCommentDraftIn')?.value || state.chapterPinResult?.pinnedComment || '';
    copyText(txt, 'Pinned Comment copied!');
  });
  const postPinBtn = document.getElementById('postPinYtBtn');
  if (postPinBtn) postPinBtn.addEventListener('click', () => withButtonLoading(postPinBtn, 'Posting...', async () => {
    const txt = (document.getElementById('pinCommentDraftIn')?.value || '').trim();
    if (!txt) { showToast('Write comment text first', 'error'); return; }
    if (!state.oauth.connected || !state.oauth.accessToken) {
      showToast('Reconnect YouTube to post', 'info');
      openChannelConnectModal();
      return;
    }
    if (String(v.id).startsWith('vid_')) { showToast('Select a synced real video first', 'info'); return; }
    try {
      const res = await fetch('https://www.googleapis.com/youtube/v3/commentThreads?part=snippet', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${state.oauth.accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ snippet: { videoId: v.id, topLevelComment: { snippet: { textOriginal: txt } } } })
      });
      if (res.status === 401) { state.oauth.connected = false; state.oauth.accessToken = ''; saveState(); throw new Error('OAuth expired (401)'); }
      if (!res.ok) throw new Error(`YouTube Comment API HTTP ${res.status}`);
      addLog('Pinned Comment', `Posted comment on "${v.title.slice(0, 40)}" (pin in Studio)`, 'emerald');
      showToast('✅ Comment posted — pin it in Studio');
    } catch (err) {
      showToast(`Post failed: ${err.message}`, 'error');
    }
  }));

  // Clipper events
  const clipPick = document.getElementById('clipperVideoPicker');
  if (clipPick) clipPick.addEventListener('change', e => {
    if (!e.target.value) return;
    state.clipperLab.useUrlVideo = false;
    state.selectedVideoId = e.target.value;
    const pv = (state.videos || []).find(x => x.id === e.target.value);
    if (pv && /^[\w-]{11}$/.test(pv.id) && typeof window.csSetUrl === 'function') window.csSetUrl('https://www.youtube.com/watch?v=' + pv.id, String(pv.duration || '').split(':').reduce((a, n) => a * 60 + (parseInt(n, 10) || 0), 0));
    renderAll();
  });
  const dlClip = document.getElementById('downloadAutoClipperBtn');
  if (dlClip) dlClip.addEventListener('click', () => downloadFile('ssiro_auto_clipper.py', generateAutoClipperPython(v), 'text/x-python'));
  const copyFf = document.getElementById('copyFfmpegCmdBtn');
  if (copyFf) copyFf.addEventListener('click', () => {
    const pre = document.getElementById('ffmpegCmdPre');
    if (pre) copyText(pre.textContent, 'FFmpeg commands copied!');
  });

  // PC Engine (:5050) Live Bridge Events
  const pcUrlIn = document.getElementById('pcEngineUrlIn');
  if (pcUrlIn) pcUrlIn.addEventListener('input', e => { state.pcEngine.url = e.target.value.trim(); });
  const pcPinIn = document.getElementById('pcEnginePinIn');
  if (pcPinIn) pcPinIn.addEventListener('input', e => {
    state.pcEngine.pin = e.target.value.trim();
    try { sessionStorage.setItem('ssiro_pc_pin', state.pcEngine.pin); localStorage.setItem('ssiro_pc_pin_e', venc(state.pcEngine.pin, 'pcpin')); } catch (err) {}
  });
  const pcPinCopy = document.getElementById('pcWifiPinCopy');
  if (pcPinCopy) pcPinCopy.addEventListener('click', () => { try { navigator.clipboard.writeText(String(state.pcEngine.status?.wifi_pin || '')); showToast('✓ PIN copied'); } catch (e) {} });
  const pcFetch = async (path, opts = {}) => {
    const base = (state.pcEngine.url || 'http://127.0.0.1:5050').replace(/\/+$/, '');
    const pin = (state.pcEngine.pin || '').trim();
    if (!pin && !pcIsLocal(base)) throw new Error('Enter 6-digit PIN from pc-engine/studio_config.json');
    const res = await fetch(`${base}${path}`, {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...(pin ? { 'X-SSIRO-PIN': pin } : {}), ...(opts.headers || {}) }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `PC Engine HTTP ${res.status}`);
    return data;
  };
  const pollPcJob = async (jid, onDone) => {
    state.pcEngine.lastJobId = jid;
    state.pcEngine.jobStatus = 'running';
    for (let i = 0; i < 60; i++) {
      await new Promise(r => setTimeout(r, 2000));
      try {
        const j = await pcFetch(`/api/job/${encodeURIComponent(jid)}`);
        state.pcEngine.jobStatus = j.status || 'running';
        state.pcEngine.jobLogs = Array.isArray(j.logs) ? j.logs : [];
        if (j.status === 'done' || j.status === 'error') {
          if (onDone) await onDone(j);
          renderAll();
          return;
        }
        if (state.activeTab === 'clipper') renderAll();
      } catch (err) { break; }
    }
    // 2-minute limit hit or PC unreachable: don't leave the job showing "running" forever
    state.pcEngine.jobStatus = 'timeout';
    showToast('PC job still running — refresh files later', 'info');
    renderAll();
  };
  const pcConnBtn = document.getElementById('pcEngineConnectBtn');
  if (pcConnBtn) pcConnBtn.addEventListener('click', () => withButtonLoading(pcConnBtn, 'Checking...', async () => {
    try {
      saveState();
      if (/^\d{6}$/.test(state.pcEngine.pin || '') || pcIsLocal(state.pcEngine.url)) await pcQuickConnect();
      const st = await pcFetch('/api/status');
      const files = await pcFetch('/api/files');
      state.pcEngine.connected = true;
      state.pcEngine.status = st;
      state.pcEngine.files = files;
      addLog('PC Engine', `Connected to ${state.pcEngine.url} (v${st.version})`, 'emerald');
      showToast(`PC Engine Connected! yt-dlp=${st.yt_dlp ? 'OK' : 'Missing'}, ffmpeg=${st.ffmpeg ? 'OK' : 'Missing'}`);
      renderAll();
    } catch (err) {
      state.pcEngine.connected = false;
      if (/Failed to fetch|NetworkError|Load failed/i.test(String(err.message))) { pcStartEngine(null); }
      else { showToast(`PC Engine: not connected`, 'error'); try { pcEngineFixPopup(err); } catch (e) {} }
    }
  }));
  const pcStartBtn = document.getElementById('pcEngineStartBtn');
  if (pcStartBtn) pcStartBtn.addEventListener('click', () => pcStartEngine(pcStartBtn));
  const pcRefreshBtn = document.getElementById('pcEngineRefreshFilesBtn');
  if (pcRefreshBtn) pcRefreshBtn.addEventListener('click', () => withButtonLoading(pcRefreshBtn, '...', async () => {
    try {
      state.pcEngine.files = await pcFetch('/api/files');
      renderAll();
    } catch (err) { showToast(err.message, 'error'); }
  }));
  const pcAnalyzeBtn = document.getElementById('pcEngineAnalyzeBtn');
  if (pcAnalyzeBtn) pcAnalyzeBtn.addEventListener('click', () => withButtonLoading(pcAnalyzeBtn, 'Fetching...', async () => {
    if (window.SSIRO_Device?.blockIfNoPc('असली सबटाइटल लाना', 'subtitles', 'Fetching subtitles')) return;
    const srcUrl = (document.getElementById('clipYoutubeUrlIn')?.value || state.clipperLab.sourceUrl || '').trim();
    if (!srcUrl) { showToast('Paste YouTube URL first!', 'error'); return; }
    try {
      const { job_id } = await pcFetch('/api/scout/analyze', { method: 'POST', body: JSON.stringify({ url: srcUrl, title: v.title || 'YouTube Video' }) });
      showToast('Fetching real subtitles & AI plan on PC Engine...');
      await pollPcJob(job_id, async (j) => {
        if (j.status === 'error') { showToast(j.error || 'Analyze failed', 'error'); return; }
        if (j.transcript) {
          // the transcript belongs to the video at this link only: never written into another (selected) channel video
          const cv = clipperActiveVideo(), urlId = (srcUrl.match(/(?:v=|youtu\.be\/|live\/|shorts\/)([A-Za-z0-9_-]{11})/) || [])[1] || '';
          if (urlId && cv.id === urlId) cv.transcript = j.transcript;
          state.clipperLab.customTranscript = j.transcript;
        }
        if (j.plan) {
          const allClips = [
            ...(j.plan.long_debates || []).map((d, idx) => ({ id: `pc_d_${idx}`, kind: 'debate_part', label: d.title || `Debate ${idx+1}`, start: d.start, end: d.end, score: 92, reason: d.summary || '', bleeps: d.bleeps || [] })),
            ...(j.plan.viral_shorts || []).map((s, idx) => ({ id: `pc_s_${idx}`, kind: 'short', label: s.title || `Short ${idx+1}`, start: s.start, end: s.end, score: 95, reason: s.summary || '', bleeps: s.bleeps || [] }))
          ];
          if (allClips.length) {
            clipperActiveVideo().clips = allClips;
            state.clipperLab.studioTimestamps = allClips.map(c => `${c.start}-${c.end} | ${c.label}${c.bleeps?.length ? ` | BLEEP:${c.bleeps.join(',')}` : ''}`).join('\n');
          }
        }
        showToast(j.warning || 'Real subtitles & clips loaded from PC Engine!');
      });
    } catch (err) { showToast(err.message, 'error'); }
  }));
  const pcExtractBtn = document.getElementById('pcEngineExtractBtn');
  if (pcExtractBtn) pcExtractBtn.addEventListener('click', () => withButtonLoading(pcExtractBtn, 'Cutting...', async () => {
    if (window.SSIRO_Device?.blockIfNoPc('वीडियो काटना', 'clip', 'Cutting video')) return;
    const srcUrl = (document.getElementById('clipYoutubeUrlIn')?.value || state.clipperLab.sourceUrl || '').trim();
    const tsRaw = (document.getElementById('clipStudioTsIn')?.value || state.clipperLab.studioTimestamps || '').trim()
      || (clipperActiveVideo().clips || []).filter(c => c.kind !== 'cut').map(c => `${c.start}-${c.end} | ${c.label}`).join('\n');
    if (!srcUrl || !tsRaw) { showToast('Enter YouTube URL & Timestamps first!', 'error'); return; }
    try {
      const { job_id } = await pcFetch('/api/extract', {
        method: 'POST',
        body: JSON.stringify({
          url: srcUrl,
          timestamps: tsRaw,
          fmt: state.clipperLab.clipFormat,
          enhance_voice: state.clipperLab.voicePolish,
          bleep_bad: state.clipperLab.smartBleep,
          max_mb: state.clipperLab.compressTargetMb,
          watermark: (document.getElementById('clipWatermarkIn')?.value || state.clipperLab.watermarkText || '').trim(),
          burn_captions: Boolean(state.clipperLab.burnCaptions),
          fade_edges: state.clipperLab.fadeEdges !== false
        })
      });
      showToast('PC FFmpeg clip extraction started!');
      await pollPcJob(job_id, async (j) => {
        if (j.status === 'error') { showToast(j.error || 'Extract failed', 'error'); return; }
        state.pcEngine.files = await pcFetch('/api/files');
        showToast(`PC Engine exported ${(j.files || []).length} clip(s)!`);
      });
    } catch (err) { showToast(err.message, 'error'); }
  }));
  document.querySelectorAll('.pc-dl-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const rel = btn.getAttribute('data-pc-dl');
      try {
        const base = (state.pcEngine.url || 'http://127.0.0.1:5050').replace(/\/+$/, '');
        const res = await fetch(`${base}/download/${rel}`, { headers: { 'X-SSIRO-PIN': state.pcEngine.pin } });
        if (!res.ok) throw new Error(`Download HTTP ${res.status}`);
        const blob = await res.blob();
        const u = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = u; a.download = rel.split('/').pop();
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(u), 1500);
      } catch (err) { showToast(err.message, 'error'); }
    });
  });
  document.querySelectorAll('.clip-plat-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      state.clipperLab.platform = btn.getAttribute('data-clip-plat');
      renderAll();
    });
  });
  document.querySelectorAll('.clip-fmt-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      state.clipperLab.clipFormat = btn.getAttribute('data-clip-fmt');
      renderAll();
    });
  });
  document.querySelectorAll('.clip-mb-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      state.clipperLab.compressTargetMb = Number(btn.getAttribute('data-clip-mb')) || 42;
      renderAll();
    });
  });
  const autoRecCb = document.getElementById('clipAutoRecCb');
  if (autoRecCb) autoRecCb.addEventListener('change', e => { state.clipperLab.autoRecommendStyle = e.target.checked; });
  const bleepCb = document.getElementById('clipSmartBleepCb');
  if (bleepCb) bleepCb.addEventListener('change', e => { state.clipperLab.smartBleep = e.target.checked; });

  document.querySelectorAll('.toggle-skill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const sid = btn.getAttribute('data-toggle-skill');
      const arr = state.clipperLab.selectedSkills;
      const idx = arr.indexOf(sid);
      if (idx >= 0) arr.splice(idx, 1);
      else arr.push(sid);
      renderAll();
    });
  });

  document.querySelectorAll('.sb-clip-btn').forEach(btn => {
    btn.addEventListener('click', () => withButtonLoading(btn, 'Building...', async () => {
      const cid = btn.getAttribute('data-sb-clip');
      const clip = (v.clips || []).find(x => x.id === cid);
      if (!clip) return;
      const cs = tsToSec(clip.start), ce = tsToSec(clip.end);
      const part = String(v.transcript || '').split('\n').filter(l => { const m = l.match(/(\d{1,2}:\d{2}(?::\d{2})?)/); if (!m) return false; const t = tsToSec(m[1]); return t >= cs - 5 && t <= ce + 5; }).join('\n');
      const res = await runMasterAI({
        taskType: 'reasoning',
        systemPrompt: 'Create a clean second-by-second video editing storyboard in Hindi/Hinglish specifying timestamps, font (Khand/Poppins), graphics/B-roll, SFX, and bleep spots if needed. Keep lines short and clean, ZERO markdown asterisks (*** or ###).',
        userPrompt: `Clip: ${clip.label} (${clip.start}-${clip.end})\nTranscript of this clip:\n${(part || String(v.transcript || '')).slice(0, 6000)}`,
        demoFallbackFn: () => ''
      });
      if (!aiOk(res)) { showToast('AI unavailable', 'error'); return; }
      state.clipperLab.storyboards[cid] = `[AI Storyboard via ${res.providerUsed}]\n${res.text}`;
      showToast('Second-by-second storyboard ready!');
      renderAll();
    }));
  });
  const clipNote = document.getElementById('clipCustomNoteIn');
  if (clipNote) clipNote.addEventListener('input', e => { state.clipperLab.customEditNote = e.target.value; });
  document.getElementById('clipMoreTools')?.addEventListener('toggle', e => { state.clipperLab.moreOpen = e.target.open; });
  const tsIn = document.getElementById('clipStudioTsIn');
  if (tsIn) tsIn.addEventListener('input', e => { state.clipperLab.studioTimestamps = e.target.value; });
  const vpCb = document.getElementById('clipVoicePolishCb');
  if (vpCb) vpCb.addEventListener('change', e => { state.clipperLab.voicePolish = e.target.checked; saveState(); });
  document.getElementById('clipWatermarkIn')?.addEventListener('input', e => { state.clipperLab.watermarkText = e.target.value; });
  document.getElementById('clipWatermarkIn')?.addEventListener('change', () => saveState());
  document.getElementById('clipBurnCaptionsCb')?.addEventListener('change', e => { state.clipperLab.burnCaptions = e.target.checked; saveState(); });
  document.getElementById('clipFadeEdgesCb')?.addEventListener('change', e => { state.clipperLab.fadeEdges = e.target.checked; saveState(); });
  const parseTsBtn = document.getElementById('parseStudioTsBtn');
  if (parseTsBtn) parseTsBtn.addEventListener('click', () => {
    const raw = (document.getElementById('clipStudioTsIn')?.value || '').trim();
    if (!raw) { showToast('Paste START-END | Title lines first', 'error'); return; }
    const parsed = raw.split(/\r?\n/).map((line, i) => {
      const parts = line.split('|').map(x => x.trim());
      const rng = (parts[0] || '').split(/\s*[-–—]+\s*/).map(x => x.trim());
      if (rng.length < 2 || !rng[0] || !rng[1]) return null;
      const bleepPart = parts.find(p => p.toLowerCase().startsWith('bleep:')) || '';
      return {
        id: `st_${i}_${Date.now()}`,
        kind: (rng[1].includes(':') && (parts[1] || '').toLowerCase().includes('short')) ? 'short' : 'debate_part',
        label: parts[1] || `Studio Clip ${i + 1}`,
        start: rng[0],
        end: rng[1],
        score: 94,
        reason: bleepPart ? `SSIRO Studio Bleep: ${bleepPart}` : 'Parsed from SSIRO Studio Timestamps'
      };
    }).filter(Boolean);
    if (!parsed.length) { showToast('Format: 04:15-27:30 | Title | bleep:12:10-12:14', 'error'); return; }
    const cv = clipperActiveVideo();
    if (cv.id === 'custom_clip') { state.clipperLab.urlVideo = { ...cv, id: 'studio_batch', title: state.clipperLab.localVideoName || 'SSIRO Studio Batch', clips: parsed }; state.clipperLab.useUrlVideo = true; }
    else cv.clips = parsed;
    saveState();
    showToast(`${parsed.length} clips loaded`);
    renderAll();
  });

  const syncLinkBtn = document.getElementById('copyMobileSyncBtn');
  if (syncLinkBtn) syncLinkBtn.addEventListener('click', () => {
    openModal('🔒 Device Sync', `
      <p class="text-xs text-muted">Set a sync password.</p>
      <input id="syncEncryptPassIn" type="password" placeholder="Enter strong Sync Password (min 4 chars)..." class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs" />
      <div class="flex justify-end gap-2 pt-2">
        <button id="genEncryptedSyncBtn" class="px-4 py-2 rounded-xl text-xs font-bold bg-crimson text-white">Encrypt &amp; Copy Sync Code</button>
      </div>
    `);
    document.getElementById('genEncryptedSyncBtn').addEventListener('click', async () => {
      const pass = (document.getElementById('syncEncryptPassIn')?.value || '').trim();
      if (pass.length < 4) { showToast('Password must be at least 4 characters', 'error'); return; }
      try {
        const payload = {
          providers: state.providers.filter(p => p.apiKey).map(p => ({ id: p.id, apiKey: p.apiKey, model: p.model })),
          oauth: { clientId: state.oauth.clientId, ytApiKey: state.oauth.ytApiKey },
          theme: state.theme
        };
        const cipher = await aesEncryptPayload(JSON.stringify(payload), pass);
        copyText(cipher, 'AES-256 Encrypted Sync Code copied! Paste on Mobile/PC.');
        closeModal();
      } catch (err) {
        showToast(`Encryption error: ${err.message}`, 'error');
      }
    });
  });

  const pasteSyncBtn = document.getElementById('pasteMobileSyncBtn');
  if (pasteSyncBtn) pasteSyncBtn.addEventListener('click', () => {
    openModal('Import Keys', `
      <p class="text-xs text-muted">Paste the sync code and password.</p>
      <textarea id="syncCodePasteIn" rows="3" placeholder="Paste AESv2:... Sync Code here..." class="w-full p-2.5 rounded-xl border border-warmborder text-xs font-mono"></textarea>
      <input id="syncDecryptPassIn" type="password" placeholder="Sync Password (if AESv2 encrypted)..." class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs" />
      <div class="flex justify-end gap-2 pt-2">
        <button id="applySyncCodeBtn" class="px-4 py-2 rounded-xl text-xs font-bold bg-crimson text-white">Decrypt &amp; Save Now</button>
      </div>
    `);
    document.getElementById('applySyncCodeBtn').addEventListener('click', async () => {
      const raw = (document.getElementById('syncCodePasteIn')?.value || '').trim();
      const pass = (document.getElementById('syncDecryptPassIn')?.value || '').trim();
      const token = raw.includes('#ssiro_sync=') ? raw.split('#ssiro_sync=')[1] : raw;
      try {
        let data;
        if (token.startsWith('AESv2:')) {
          if (!pass) { showToast('Enter Sync Password!', 'error'); return; }
          data = JSON.parse(await aesDecryptPayload(token, pass));
        } else {
          data = JSON.parse(decodeURIComponent(escape(atob(token))));
        }
        (data.providers || []).forEach(dp => {
          const m = state.providers.find(x => x.id === dp.id);
          if (m && dp.apiKey) { m.apiKey = vaultDecryptStr(dp.apiKey); if (dp.model) m.model = dp.model; m.status = 'ok'; }
        });
        if (data.oauth?.clientId) state.oauth.clientId = vaultDecryptStr(data.oauth.clientId);
        if (data.oauth?.ytApiKey) state.oauth.ytApiKey = vaultDecryptStr(data.oauth.ytApiKey);
        if (data.theme) state.theme = data.theme;
        saveState();
        closeModal();
        showToast('All API Keys & Settings securely decrypted and saved!');
        renderAll();
      } catch (err) {
        showToast('Invalid Sync Code or wrong Password', 'error');
      }
    });
  });

  const expVault = document.getElementById('exportVaultBtn');
  if (expVault) expVault.addEventListener('click', () => {
    openModal('🔒 बैकअप फ़ाइल', `
      <p class="text-xs text-muted">सारा डेटा, keys और फ़ोटो एक फ़ाइल में, आपके पासवर्ड से लॉक। Drive से कुछ मिट जाए तो इसी से वापस आएगा।</p>
      <input id="vaultExportPassIn" type="password" autocomplete="new-password" placeholder="बैकअप पासवर्ड (कम से कम 6 अक्षर)" class="ak-input" />
      <input id="vaultExportPass2In" type="password" autocomplete="new-password" placeholder="पासवर्ड दोबारा" class="ak-input mt-2" />
      <div class="ak-sub mt-2">यह पासवर्ड याद रखें। इसके बिना फ़ाइल नहीं खुलेगी।</div>
      <button id="confirmExportVaultBtn" class="ak-btn ak-btn-dark w-full mt-3">⬇ Download backup</button>
    `);
    document.getElementById('confirmExportVaultBtn').addEventListener('click', async () => {
      const pass = (document.getElementById('vaultExportPassIn')?.value || '').trim();
      const pass2 = (document.getElementById('vaultExportPass2In')?.value || '').trim();
      if (pass.length < 6) { showToast('पासवर्ड कम से कम 6 अक्षर का हो', 'error'); return; }
      if (pass !== pass2) { showToast('दोनों पासवर्ड एक जैसे नहीं हैं', 'error'); return; }
      try {
        const backup = {
          kind: 'ssiro-full', v: 3, at: Date.now(),
          data: (typeof syncPayload === 'function') ? syncPayload() : {},
          media: (typeof mediaPayload === 'function') ? mediaPayload() : {},
          clientId: state.oauth.clientId || '',
          channels: (state.savedChannels || []).map(c => ({ id: c.id, title: c.title, avatar: c.avatar || '', subs: c.subs || '', email: c.email || '' }))
        };
        const encrypted = await aesEncryptPayload(JSON.stringify(backup), pass);
        const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        downloadFile(`ssiro_backup_${day}.json`, JSON.stringify({ version: 3, alg: 'AES-GCM-PBKDF2', encrypted }), 'application/json');
        try { localStorage.setItem('ssiro_last_backup_at', String(Date.now())); } catch (e) {}
        closeModal();
        showToast('✅ बैकअप फ़ाइल डाउनलोड हो गई');
      } catch (err) { showToast(`बैकअप नहीं बना: ${err.message}`, 'error'); }
    });
  });
  const wipeBtn = document.getElementById('wipeAllDataBtn');
  if (wipeBtn) wipeBtn.addEventListener('click', () => {
    if (!confirm('इस डिवाइस का सारा डेटा और keys मिटाएँ? यह वापस नहीं होगा।\n\nदूसरे डिवाइस और Drive का डेटा नहीं मिटेगा: दोबारा लॉगिन करने पर वहीं से वापस आ जाएगा।')) return;
    // v231: a wipe is for this device only. Sync stops first, so the empty state is never uploaded over the other device's data.
    SYNC.blocked = true; clearTimeout(SYNC.timer); try { clearTimeout(MEDIA_SYNC.timer); } catch (e) {}
    try { window.__ssiroSaveCancel?.(); } catch (e) {}
    try { ['ssiro_sync_meta', 'ssiro_sync_media_meta', 'ssiro_sync_auth', 'ssiro_sync_hold', 'ssiro_full_sync_at'].forEach(k => localStorage.removeItem(k)); idbPutKey('ssiro_sync_base', null); } catch (e) {}
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(CORE_STORAGE_KEY);
      localStorage.removeItem(MEDIA_STORAGE_KEY);
      sessionStorage.removeItem('ssiro_pc_pin'); localStorage.removeItem('ssiro_pc_pin_e');
    } catch (e) {}
    idbClearSnapshot();
    state.providers.forEach(p => { p.apiKey = ''; p.status = 'idle'; });
    state.oauth = { clientId: (window.ssiroPubCid ? window.ssiroPubCid() : ''), accessToken: '', connected: false, channelTitle: '', ytApiKey: '', quickHandle: '' };
    state.customLogo = null;
    state.thumbLab.hostPhoto = null;
    state.savedChannels = [];
    state.videos = [];
    state.fixHistory = {};
    state.repliedComments = {};
    state.chatMessages = [];
    showToast('All local app data wiped cleanly!');
    renderAll();
  });
  const impVault = document.getElementById('importVaultIn');
  if (impVault) impVault.addEventListener('change', async e => {
    const f = e.target.files?.[0];
    if (!f) return;
    e.target.value = '';
    const applyBackupObj = (data) => {
      if (data && data.kind === 'ssiro-full') { // full backup (v3): every synced section, keys and photos
        SYNC.applying = true;
        try {
          SYNC_ALL.forEach(k => { if (k !== 'place' && data.data && k in data.data) syncSet(k, data.data[k]); });
          applySyncSecrets(data.data?._sec, true);
          if (data.clientId && !state.oauth.clientId) state.oauth.clientId = data.clientId;
          const md = data.media || {};
          if (Array.isArray(md.hostBank) && md.hostBank.length) state.thumbLab.hostBank = md.hostBank;
          if (md.hostPhoto) state.thumbLab.hostPhoto = sanitizeImageUrl(md.hostPhoto) || state.thumbLab.hostPhoto;
          if (md.customLogo) state.customLogo = sanitizeImageUrl(md.customLogo) || state.customLogo;
          (data.channels || []).forEach(c => {
            if (c?.id && !(state.savedChannels || []).some(x => x.id === c.id) && state.savedChannels.length < MAX_CONNECTED_CHANNELS) state.savedChannels.push({ ...c, videos: [] });
          });
        } finally { SYNC.applying = false; }
        saveState();
        try { cloudSyncMarkDirty(); cloudMediaMarkDirty(); } catch (e) {}
        showToast('✅ बैकअप से सब वापस आ गया');
        renderAll();
        return;
      }
      if (Array.isArray(data.providers)) {
        data.providers.forEach(dp => {
          const m = state.providers.find(x => x.id === dp.id);
          if (m && dp.apiKey) { m.apiKey = vaultDecryptStr(dp.apiKey); if (dp.model) m.model = dp.model; m.status = 'ready'; }
        });
      }
      if (data.oauth?.clientId) state.oauth.clientId = vaultDecryptStr(data.oauth.clientId);
      if (data.oauth?.ytApiKey) state.oauth.ytApiKey = vaultDecryptStr(data.oauth.ytApiKey);
      if (data.customLogo) state.customLogo = sanitizeImageUrl(data.customLogo) || null;
      if (data.hostPhoto) state.thumbLab.hostPhoto = sanitizeImageUrl(data.hostPhoto) || null;
      saveState();
      showToast('Vault Backup Restored (Keys + Creator Photo + Logo)!');
      renderAll();
    };
    try {
      const parsed = JSON.parse(await f.text());
      if (parsed.encrypted && String(parsed.encrypted).startsWith('AESv2:')) {
        openModal('🔓 बैकअप खोलें', `
          <input id="vaultImportPassIn" type="password" autocomplete="current-password" placeholder="बैकअप पासवर्ड" class="ak-input" />
          <button id="confirmImportVaultBtn" class="ak-btn ak-btn-dark w-full mt-3">Restore from file</button>
        `);
        document.getElementById('confirmImportVaultBtn').addEventListener('click', async () => {
          const pass = (document.getElementById('vaultImportPassIn')?.value || '').trim();
          try {
            const plain = await aesDecryptPayload(parsed.encrypted, pass);
            applyBackupObj(JSON.parse(plain));
            closeModal();
          } catch (decErr) { showToast('पासवर्ड गलत है या फ़ाइल खराब है', 'error'); }
        });
      } else {
        applyBackupObj(parsed);
      }
    } catch (err) {
      showToast('यह SSIRO बैकअप फ़ाइल नहीं है', 'error');
    }
  });

  const clipUrlIn = document.getElementById('clipYoutubeUrlIn');
  if (clipUrlIn) clipUrlIn.addEventListener('input', e => { state.clipperLab.sourceUrl = e.target.value; });
  const loadUrlBtn = document.getElementById('loadClipUrlBtn');
  if (loadUrlBtn) loadUrlBtn.addEventListener('click', async () => {
    const rawUrl = (document.getElementById('clipYoutubeUrlIn')?.value || '').trim();
    if (!rawUrl) { showToast('Paste a valid YouTube link first!', 'error'); return; }
    state.clipperLab.sourceUrl = rawUrl;
    loadUrlBtn.textContent = 'Loading...';
    let vidTitle = 'YouTube Video';
    try {
      const oRes = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`);
      if (oRes.ok) {
        const oData = await oRes.json();
        vidTitle = oData.title || vidTitle;
      }
    } catch (e) { /* fallback cleanly */ }
    const m = rawUrl.match(/(?:v=|youtu\.be\/|live\/|shorts\/)([A-Za-z0-9_-]{11})/);
    const vidId = m ? m[1] : `url_${Date.now()}`;
    const newVid = {
      id: vidId,
      channelId: state.selectedChannel,
      title: vidTitle,
      optimizedTitle: vidTitle,
      description: `Loaded from ${rawUrl}`,
      optimizedDescription: '',
      tags: [],
      optimizedTags: [],
      hashtags: [],
      optimizedHashtags: [],
      views: 0,
      ctr: 0,
      predictedCtr: 0,
      avgRetention: 0,
      duration: 'URL',
      type: 'YouTube Link',
      healthScore: 70,
      status: 'healthy',
      issues: ['Loaded via YouTube URL'],
      retentionCurve: [],
      retentionLabels: [],
      retentionCurveReal: false,
      thumbBg: 'from-zinc-900 to-stone-800',
      thumbTextOld: vidTitle.slice(0, 26),
      thumbTextNew: 'URL Clipping',
      applied: false,
      transcript: state.clipperLab.customTranscript || 'Paste this video\'s transcript here & click AI Re-Scan Transcript, OR run ssiro_auto_clipper.py --url on your PC!',
      clips: []
    };
    // your own video: just pick it (its real stats stay). Anyone else's: kept in the clipper only, never in your channel list
    const own = (state.videos || []).find(x => x.id === vidId);
    if (own) { state.selectedVideoId = vidId; state.clipperLab.useUrlVideo = false; }
    else { newVid.channelId = ''; state.clipperLab.urlVideo = newVid; state.clipperLab.useUrlVideo = true; }
    addLog('Live Clipper', `Loaded YouTube URL: ${vidTitle.slice(0, 40)}`, 'emerald');
    showToast('Video loaded — add transcript');
    renderAll();
  });

  const clipOutDir = document.getElementById('clipOutputDirIn');
  if (clipOutDir) clipOutDir.addEventListener('input', e => { state.clipperLab.outputDir = e.target.value; });

  const clipVidIn = document.getElementById('clipLocalVideoIn');
  if (clipVidIn) clipVidIn.addEventListener('change', e => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (state.clipperLab.localVideoUrl) URL.revokeObjectURL(state.clipperLab.localVideoUrl);
    state.clipperLab.localVideoUrl = URL.createObjectURL(f);
    state.clipperLab.localVideoName = f.name;
    showToast(`Loaded ${f.name} for instant in-app preview!`);
    renderAll();
  });

  const parseSec = (ts) => {
    const parts = String(ts || '0:0').split(':').map(Number);
    if (parts.length === 3) return parts[0]*3600 + parts[1]*60 + parts[2];
    if (parts.length === 2) return parts[0]*60 + parts[1];
    return Number(parts[0]) || 0;
  };

  document.querySelectorAll('.preview-clip-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const cid = btn.getAttribute('data-preview-clip');
      const clip = v.clips.find(x => x.id === cid);
      const player = document.getElementById('clipPreviewPlayer');
      if (!clip) return;
      if (!player) { showToast('First click "Load Video for Preview" above!', 'info'); return; }
      const sSec = parseSec(clip.start), eSec = parseSec(clip.end);
      state.clipperLab.previewRange = { start: clip.start, end: clip.end };
      const lbl = document.getElementById('clipPreviewRangeLabel');
      if (lbl) lbl.textContent = `${clip.start} → ${clip.end}`;
      player.currentTime = sSec;
      player.play();
      player.ontimeupdate = () => {
        if (eSec > sSec && player.currentTime >= eSec) {
          player.pause();
          player.ontimeupdate = null;
          showToast(`Finished previewing ${clip.start} → ${clip.end}`);
        }
      };
    });
  });

  const dlClean = document.getElementById('downloadCleanupBatBtn');
  if (dlClean) dlClean.addEventListener('click', () => downloadFile('ssiro_cleanup.bat', generateCleanupBat(state.clipperLab.outputDir), 'text/plain'));

  document.querySelectorAll('.browser-cut-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const cid = btn.getAttribute('data-browser-cut');
      const clip = v.clips.find(x => x.id === cid);
      const player = document.getElementById('clipPreviewPlayer');
      if (!clip) return;
      if (!player) { showToast('Load a video file first', 'info'); return; }
      const streamFn = player.captureStream || player.mozCaptureStream;
      if (!streamFn || typeof MediaRecorder === 'undefined') {
        showToast('Use PC Clipper to cut', 'error');
        return;
      }
      const sSec = parseSec(clip.start), eSec = parseSec(clip.end);
      if (eSec <= sSec) { showToast('Invalid clip timestamps', 'error'); return; }
      if (eSec - sSec > 180) {
        showToast('For 3+ min clips use PC Engine', 'info');
      }
      btn.textContent = 'Recording Clip...';
      btn.disabled = true;
      player.currentTime = sSec;
      const stream = streamFn.call(player);
      const chunks = [];
      let rec;
      try {
        rec = new MediaRecorder(stream);
      } catch (recErr) {
        btn.textContent = '✂ Cut & Download (No CMD)';
        btn.disabled = false;
        showToast(`Browser recorder error: ${recErr.message}`, 'error');
        return;
      }
      rec.ondataavailable = ev => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
      rec.onerror = () => {
        player.pause();
        player.ontimeupdate = null;
        btn.textContent = '✂ Cut & Download (No CMD)';
        btn.disabled = false;
        showToast('Browser recording failed — use PC Engine (:5050)', 'error');
      };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: rec.mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ssiro_${clip.kind}_${clip.start.replace(/:/g, '-')}.webm`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        btn.textContent = '✂ Cut & Download (No CMD)';
        btn.disabled = false;
        showToast(`Clip saved (${clip.start}–${clip.end})`);
      };
      rec.start();
      player.play();
      player.ontimeupdate = () => {
        if (!document.body.contains(player)) {
          if (rec.state === 'recording') rec.stop();
          return;
        }
        if (player.currentTime >= eSec) {
          player.pause();
          player.ontimeupdate = null;
          if (rec.state === 'recording') rec.stop();
        }
      };
    });
  });

  const clrMem = document.getElementById('clearPreviewMemBtn');
  if (clrMem) clrMem.addEventListener('click', () => {
    if (state.clipperLab.localVideoUrl) URL.revokeObjectURL(state.clipperLab.localVideoUrl);
    state.clipperLab.localVideoUrl = null;
    state.clipperLab.localVideoName = '';
    state.clipperLab.previewRange = null;
    showToast('App preview memory wiped & refreshed!');
    renderAll();
  });

  document.querySelectorAll('.handoff-clip-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const cid = btn.getAttribute('data-handoff-clip');
      const clip = v.clips.find(x => x.id === cid);
      if (clip) {
        const skillLabel = state.clipperLab.autoRecommendStyle ? 'Auto-Recommend' : (state.clipperLab.selectedSkills.join(', ') || 'Default');
        copyText(buildClipEditingPrompt(clip, v, state.clipperLab), 'Editing Task copied! Paste into Gemini Task Box with your cut clip.');
        addLog('Live Clipper', `Prepared Gemini editing task [${skillLabel}] for ${clip.start}-${clip.end}`, 'ink');
      }
    });
  });

  const scanTr = document.getElementById('analyzeTranscriptBtn');
  if (scanTr) scanTr.addEventListener('click', () => withButtonLoading(scanTr, 'Scanning...', async () => {
    v.transcript = document.getElementById('clipperTranscriptInput').value;
    state.clipperLab.customTranscript = v.transcript;
    const tr = String(v.transcript || '').trim();
    if (!/\d{1,2}:\d{2}/.test(tr.slice(0, 800))) { showToast('Needs a timed transcript ([12:30] …)', 'error'); return; }
    const durSec = parseIsoDurSec(v.duration) || tsToSec(v.duration) || 0;
    const big = getActiveProviders().some(p => /gemini/i.test(p.id || p.name || ''));
    const size = big ? 60000 : 12000;
    const chunks = [];
    for (let i = 0; i < tr.length; ) { // cut at line breaks
      let end = Math.min(tr.length, i + size);
      if (end < tr.length) { const nl = tr.lastIndexOf('\n', end); if (nl > i + size * 0.6) end = nl; }
      chunks.push(tr.slice(i, end)); i = end;
    }
    if (chunks.length > 8) { showToast('Long transcript — scanning first 8 parts', 'info'); chunks.length = 8; }
    const sys = `You find clips in a Hindi debate/documentary transcript. Times in the transcript are the only source of truth.
Return STRICT JSON array: [{"kind":"short"|"debate_part"|"cut","label":"short Hindi title","start":"MM:SS or H:MM:SS","end":"MM:SS or H:MM:SS","score":0-100,"reason":"one line"}]
- short: 30-180 s, one complete idea (hook → evidence → punchline), start and end at sentence boundaries. Up to 5 best per part.
- debate_part: a continuous discussion block 10-30 min (only if this part contains one).
- cut: dead air, technical issues, repeated greetings (only clear cases).
- Use ONLY times that appear in the transcript. Do not invent content. If nothing fits, return [].`;
    const found = [];
    for (let i = 0; i < chunks.length; i++) {
      if (chunks.length > 1) scanTr.textContent = `Scanning ${i + 1}/${chunks.length}`;
      const res = await runMasterAI({ taskType: 'transcript', json: true, maxTokens: 1500, systemPrompt: sys, userPrompt: chunks[i], demoFallbackFn: () => '' });
      if (!aiOk(res)) { if (!found.length) { showToast('AI unavailable', 'error'); return; } break; }
      try { const arr = extractJsonFromAI(res.text); if (Array.isArray(arr)) found.push(...arr); } catch (e) {}
    }
    // validate + dedupe
    const clips = [];
    for (const c of found) {
      const st = tsToSec(c.start), en = tsToSec(c.end);
      if (isNaN(st) || isNaN(en) || en <= st || (durSec && en > durSec + 5)) continue;
      const len = en - st; const kind = ['short', 'debate_part', 'cut'].includes(c.kind) ? c.kind : 'short';
      if (kind === 'short' && (len < 20 || len > 180)) continue;
      if (kind === 'debate_part' && len < 300) continue;
      if (clips.some(x => x.kind === kind && Math.min(en, x._en) - Math.max(st, x._st) > 0.5 * Math.min(len, x._en - x._st))) continue;
      clips.push({ _st: st, _en: en, kind, label: String(c.label || 'Clip').slice(0, 80), start: secToTs(st), end: secToTs(en), score: Math.max(0, Math.min(100, Number(c.score) || 60)), reason: String(c.reason || '').slice(0, 200) });
    }
    if (!clips.length) { showToast('No valid clips found', 'info'); return; }
    clips.sort((a, b) => a._st - b._st);
    v.clips = clips.map(({ _st, _en, ...c }, idx) => ({ id: `dyn_${idx}`, ...c, bleeps: [] }));
    saveState();
    showToast(`${v.clips.length} clips found`);
    addLog('Live Clipper', `Transcript scan: ${v.clips.length} clips`, 'crimson');
    renderAll();
  }));

  // Agentic 6-System / 6-Concept Thumbnail Lab events
  const getActiveThumbContext = () => {
    const tl = state.thumbLab;
    // A YouTube link typed in the title box is replaced by that video's real title + material
    const link = tl.inputMode !== 'video' && tl.linkSource && tl.linkSource.id === thumbLinkVideoId(tl.manualTitle) ? tl.linkSource : null;
    const topicTitle = tl.inputMode === 'video' ? (v?.title || '') : link ? link.title : (tl.manualTitle || tl.docName || 'Your Topic');
    let sourceFacts = tl.inputMode === 'video'
      ? [v?.description && `Description:\n${String(v.description).slice(0, 1500)}`, v?.transcript && `Transcript:\n${v.transcript}`].filter(Boolean).join('\n\n') || (v?.title || '')
      : link ? link.facts : (tl.docText || tl.aiSummary || tl.manualTitle || '');
    const tc = typeof thumbTopicCard === 'function' ? thumbTopicCard(tl) : null;
    if (tc) sourceFacts = `${thumbTopicCardLine(tc)}\n\n${sourceFacts}`;
    const fmtFlag = tl.formatId === 'debate' ? 'debate' : tl.overrideFormat;
    const cls = autoClassifyTopicClient(`${topicTitle} ${sourceFacts.slice(0, 500)}`, fmtFlag, tl.selectedFont);
    return { tl, topicTitle, sourceFacts, cls };
  };
  const getActiveThumbContextAsync = async () => {
    const tl = state.thumbLab;
    if (tl.inputMode !== 'video' && thumbLinkVideoId(tl.manualTitle)) {
      const src = await prepareThumbLinkSource(tl, { onStatus: (m) => showToast(m, 'info') });
      if (!src) showToast('Could not read this video link. Connect YouTube, PC Engine or add a Gemini key.', 'error');
    }
    return getActiveThumbContext();
  };
  const rebuildThumbVariantsIfReady = () => {
    const { tl, topicTitle, sourceFacts, cls } = getActiveThumbContext();
    if (!tl.detected && !tl.variants.length && !tl.concepts?.length) return;
    tl.detected = { ...(tl.detected || {}), ...cls };
    tl.variants = buildDynamicThreeVariants(topicTitle, sourceFacts, cls, tl);
  };

  document.querySelectorAll('.thumb-fmt-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      const fId = btn.getAttribute('data-thumb-fmt');
      const y = window.scrollY;
      if (fId === 'auto') { state.thumbLab.formatLock = false; state.thumbLab.subStyleLock = false; saveState(); renderAll(); window.scrollTo(0, y); return; }
      if (!YT_THUMB_FORMATS_DB[fId]) return;
      state.thumbLab.formatLock = true;
      state.thumbLab.subStyleLock = false;
      state.thumbLab.formatId = fId;
      state.thumbLab.subStyleId = YT_THUMB_FORMATS_DB[fId].subStyles[0]?.id || '';
      state.thumbLab.overrideFormat = fId === 'debate' ? 'debate' : 'auto';
      const { topicTitle, sourceFacts, cls } = getActiveThumbContext();
      const intentObj = getEffectiveThumbIntent(topicTitle, sourceFacts, state.thumbLab);
      if (state.thumbLab.concepts?.length && !state.thumbLab.detected?.aiGenerated) {
        state.thumbLab.concepts = buildFallbackSixConcepts(topicTitle, sourceFacts, cls, YT_THUMB_FORMATS_DB[fId], intentObj);
      }
      if (!state.thumbLab.variants?.length) state.thumbLab.detected = { ...(state.thumbLab.detected || {}), ...cls };
      rebuildThumbVariantsIfReady();
      saveState();
      renderAll();
      window.scrollTo(0, y);
    });
  });
  document.getElementById('thumbSubStyleSel')?.addEventListener('change', e => {
    if (!e.target.value) { // v227: AI designs the layout for each topic; the style keeps only its mood
      state.thumbLab.subStyleLock = false;
      try { saveState(); } catch (err) {}
      rebuildThumbVariantsIfReady();
      renderAll();
      return;
    }
    state.thumbLab.subStyleId = e.target.value;
    state.thumbLab.subStyleLock = true;
    try { saveState(); } catch (err) {}
    const fmtObj = YT_THUMB_FORMATS_DB[state.thumbLab.formatId] || YT_THUMB_FORMATS_DB.documentary;
    const sub = fmtObj.subStyles.find(s => s.id === e.target.value);
    if (sub && state.thumbLab.concepts?.[state.thumbLab.selectedConceptIdx || 0]) {
      const c = state.thumbLab.concepts[state.thumbLab.selectedConceptIdx || 0];
      c.subStyleName = sub.name;
      c.subStyleBlueprint = sub.blueprint;
    }
    rebuildThumbVariantsIfReady();
    renderAll();
  });
  document.querySelectorAll('.tl-intent-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const y = window.scrollY;
      state.thumbLab.intent = btn.getAttribute('data-tl-intent') || 'auto';
      state.thumbLab.intentLock = state.thumbLab.intent !== 'auto';
      if (!state.thumbLab.variants?.length) {
        const { cls } = getActiveThumbContext();
        state.thumbLab.detected = { ...(state.thumbLab.detected || {}), ...cls };
      }
      rebuildThumbVariantsIfReady();
      saveState();
      renderAll();
      window.scrollTo(0, y);
    });
  });
  document.querySelectorAll('.tl-mood-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const y = window.scrollY;
      state.thumbLab.mood = btn.getAttribute('data-tl-mood') || 'auto';
      rebuildThumbVariantsIfReady();
      saveState();
      renderAll();
      window.scrollTo(0, y);
    });
  });
  document.querySelectorAll('.tl-pattern-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const y = window.scrollY;
      state.thumbLab.patternOverride = btn.getAttribute('data-tl-pattern') || 'auto';
      rebuildThumbVariantsIfReady();
      saveState();
      renderAll();
      window.scrollTo(0, y);
    });
  });
  document.getElementById('dlFontSpecBtn')?.addEventListener('click', () => {
    const tl = state.thumbLab;
    const activeVr = tl.variants?.[0];
    const hk = activeVr ? `${activeVr.hook1} | ${activeVr.hook2}` : (tl.hooksPreview?.[0]?.hindi || 'असली प्रमाण?');
    const fontFam = getThumbFontName(state.thumbLab).replace(' Bold', '');
    const pngUrl = renderFontBlueprintDataUrl(hk, fontFam, tl.lineMode || '2line');
    if (!pngUrl) { showToast('Font Blueprint error', 'error'); return; }
    const a = document.createElement('a'); a.href = pngUrl; a.download = `ssiro_font_${fontFam.toLowerCase().replace(/\s+/g, '_')}.png`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    showToast(`Downloaded ${fontFam} Font Blueprint PNG (IMAGE #2)!`);
  });

  document.querySelectorAll('.thumb-acc[data-acc-key]').forEach(det => {
    det.addEventListener('toggle', () => {
      const k = det.getAttribute('data-acc-key');
      if (k) state.thumbLab[k] = det.open;
    });
  });
  document.querySelectorAll('.thumb-step-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const targetId = (chip.getAttribute('href') || '').replace(/^#/, '');
      const el = targetId ? document.getElementById(targetId) : null;
      if (el && el.tagName === 'DETAILS' && !el.open) el.open = true;
      const nested = el?.querySelector?.('details.thumb-acc');
      if (nested && !nested.open) nested.open = true;
    });
  });
  document.querySelectorAll('.tl-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.thumbLab.inputMode = btn.getAttribute('data-tl-mode'); renderAll(); });
  });
  const tlPick = document.getElementById('thumbVideoPicker');
  if (tlPick) tlPick.addEventListener('change', e => { state.selectedVideoId = e.target.value; renderAll(); });
  const tlLineSel = document.getElementById('thumbLineModeSel');
  if (tlLineSel) tlLineSel.addEventListener('change', e => {
    state.thumbLab.lineMode = e.target.value;
    rebuildThumbVariantsIfReady();
    renderAll();
  });
  if (document.getElementById('thumbRefSection') || document.getElementById('thumbBrandSection')) bindRefAndBrandEvents();
  const tlFont = document.getElementById('thumbFontSel');
  if (tlFont) tlFont.addEventListener('change', e => {
    state.thumbLab.selectedFont = e.target.value;
    rebuildThumbVariantsIfReady();
    renderAll();
  });
  const tlSize = document.getElementById('thumbSizeSel');
  if (tlSize) tlSize.addEventListener('change', e => { state.thumbLab.sizeRatio = e.target.value; rebuildThumbVariantsIfReady(); renderAll(); });
  ['thumbCustomW', 'thumbCustomH'].forEach(id => document.getElementById(id)?.addEventListener('change', e => {
    const v = Math.max(320, Math.min(3840, Math.round(Number(e.target.value) || 0)));
    if (!v) return;
    state.thumbLab[id === 'thumbCustomW' ? 'customW' : 'customH'] = v;
    saveState(); rebuildThumbVariantsIfReady(); renderAll();
  }));
  const tlTitleIn = document.getElementById('tlManualTitleInput');
  if (tlTitleIn) tlTitleIn.addEventListener('input', e => {
    const tl = state.thumbLab;
    tl.manualTitle = e.target.value; tl.autoSetupDone = false;
    // The brief the AI wrote for the OLD title must not be used as facts for the new one
    if (tl.docAutoKey && tl.docAutoKey !== tl.manualTitle) { tl.docText = ''; tl.docAutoKey = ''; }
    // A new title = a new topic: the old topic's angle, title score, ideas and photos go away
    if (tl.resultsFor && tl.resultsFor !== thumbTopicKey(tl)) {
      dropThumbResults(tl);
      document.getElementById('thumbAutoSetupCard')?.classList.add('hidden');
      tl.__needsRedraw = true;
    }
  });
  if (tlTitleIn) tlTitleIn.addEventListener('change', () => {
    if (!state.thumbLab.__needsRedraw) return;
    state.thumbLab.__needsRedraw = false;
    const y = window.scrollY; saveState(); renderAll(); window.scrollTo(0, y);
  });
  // New topic: everything of the old topic goes (your face and style settings stay)
  document.getElementById('tlNewTopicBtn')?.addEventListener('click', () => {
    clearThumbWork(); saveState(); renderAll(); window.scrollTo(0, 0);
    showToast('New topic — start fresh', 'info');
  });
  const tlBriefIn = document.getElementById('tlTopicBriefIn');
  if (tlBriefIn) tlBriefIn.addEventListener('input', e => { state.thumbLab.docText = e.target.value; state.thumbLab.docAutoKey = ''; });
  const tlDocPrev = document.getElementById('tlDocTextPreview');
  if (tlDocPrev) tlDocPrev.addEventListener('input', e => { state.thumbLab.docText = e.target.value; state.thumbLab.docAutoKey = ''; });

  // Client-side PDF (with real embedded XObject photo extraction) / PPTX / Word / Text extraction + Auto Title pick
  // Topic card: the creator can correct the main subject; prompts and the check use the new name
  document.getElementById('tlTopicSubjectIn')?.addEventListener('change', async e => {
    const tl = state.thumbLab, c = thumbTopicCard(tl), val = e.target.value.replace(/\s+/g, ' ').trim().slice(0, 90);
    if (!c || !val || val === (c.subjectEn || c.subject)) return;
    Object.assign(c, { subjectEn: val, subject: val, wiki: '', wikiTitle: '' });
    tl.finals = {};
    await fetchThumbWikiFacts(c).catch(() => null);
    rebuildThumbVariantsIfReady(); saveState();
    const y = window.scrollY; renderAll(); window.scrollTo(0, y);
    showToast(`✓ Topic: ${val}`, 'info');
  });
  const tlDocUp = document.getElementById('tlDocUploadInput');
  if (tlDocUp) tlDocUp.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    {
      // new file = new topic: switch to 'doc' mode and wipe all old topic/title/prompt state so old data never leaks to Gemini/ChatGPT
      const tl0 = state.thumbLab, sig = `${file.name}|${file.size}|${file.lastModified || 0}`;
      dropThumbResults(tl0);
      Object.assign(tl0, { inputMode: 'doc', docSig: sig, docName: file.name, docText: '', docAutoKey: '', manualTitle: '', photoTopicKey: '', docGarbled: false });
      renderAll();
    }
    showToast(`Reading ${file.name}...`, 'info');
    try {
      const ext = file.name.split('.').pop().toLowerCase();
      let extracted = '';
      const docPhotos = [];
      const docPrints = [];
      if (!state.thumbLab.wikiDataUrlCache) state.thumbLab.wikiDataUrlCache = {};
      if (!Array.isArray(state.thumbLab.selectedWikiUrls)) state.thumbLab.selectedWikiUrls = [];

      if (ext === 'pdf') await ssiroLoadLib('./vendor/pdf.min.js');
      if (ext === 'pdf' && window.pdfjsLib) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.js';
        const buf = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
        const maxPages = Math.min(pdf.numPages, 80);
        for (let i = 1; i <= maxPages; i++) {
          const page = await pdf.getPage(i);
          const tc = await page.getTextContent();
          // pdf.js already gives the spaces as their own items: joining with ' ' split every Hindi word apart
          extracted += tc.items.map(it => (it.str || '') + (it.hasEOL ? '\n' : '')).join('') + '\n';
          if (docPhotos.length < SSIRO_DOC_PHOTO_MAX) {
            try {
              const got = await ssiroPdfPagePhotos(page, docPrints);
              got.forEach((g, k) => {
                if (docPhotos.length >= SSIRO_DOC_PHOTO_MAX) return;
                const idKey = `pdf_obj_${i}_${k}_${Date.now()}`;
                state.thumbLab.wikiDataUrlCache[idKey] = g.dUrl;
                docPhotos.push({ url: idKey, thumb: g.dUrl, title: `PDF p.${i}${got.length > 1 ? ` #${k + 1}` : ''}`, source: 'PDF', fromDoc: true, scan: Boolean(g.scan) });
              });
            } catch (e) {}
          }
        }
        // a scanned PDF (one full-page picture on most pages): those page pictures are pages, not photos
        const scans = docPhotos.filter(d => d.scan);
        if (scans.length >= 4 && scans.length >= maxPages * 0.6) {
          scans.forEach(d => { const k = docPhotos.indexOf(d); if (k >= 0) docPhotos.splice(k, 1); });
          showToast('यह PDF स्कैन किए पन्नों का है — पन्ने फ़ोटो नहीं गिने; अंदर की फ़ोटो चाहिए तो Word या असली फ़ोटो डालें', 'info');
        }
        // Hindi that the PDF keeps only as hidden text comes out broken: read the pages as pictures instead
        if (ssiroDevaGarble(extracted) > 0.15) extracted = await ssiroPdfReadByVision(pdf, extracted, file.name);
      } else if (['pptx', 'ppsx', 'potx', 'docx', 'docm', 'dotx', 'odt', 'odp'].includes(ext)) {
        // Office files are zip folders of XML: read them in the browser, no extra library
        const zip = await ssiroUnzip(await file.arrayBuffer());
        const names = Object.keys(zip);
        const num = (n) => parseInt((n.match(/(\d+)\.xml$/) || [0, 0])[1], 10);
        let parts = [];
        if (/^p/.test(ext)) parts = names.filter(n => /^ppt\/slides\/slide\d+\.xml$/i.test(n)).sort((a, b) => num(a) - num(b)).slice(0, 40);
        else if (/^d/.test(ext)) parts = names.filter(n => /^word\/(document|footnotes|endnotes)\.xml$/i.test(n)).sort();
        else parts = names.filter(n => n === 'content.xml');
        for (const n of parts) extracted += ssiroXmlText(await zip[n].text()) + '\n';
        const fontXml = names.filter(n => /fontTable\.xml$|styles\.xml$|theme1\.xml$|^ppt\/slides\/slide1\.xml$|^word\/document\.xml$/i.test(n)).slice(0, 4);
        let oldFont = false;
        for (const n of fontXml) { if (ssiroLegacyHindiFont(await zip[n].text())) { oldFont = true; break; } }
        if (oldFont && !/[\u0900-\u097F]{20}/.test(extracted)) showToast('यह फ़ाइल पुराने Hindi font (Kruti Dev जैसा) में है, इसलिए text अंग्रेज़ी अक्षरों जैसा आएगा। इसे Unicode (Mangal/Nirmala) में बदलकर या PDF बनाकर डालें।', 'error');
        if (!extracted.trim() && /^d/.test(ext)) { // odd Word files: fall back to the Word reader
          await ssiroLoadLib('./vendor/mammoth.browser.min.js');
          if (window.mammoth) extracted = (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value || '';
        }
        const officePics = await ssiroOfficePhotos(zip, names, docPrints);
        officePics.forEach((g, m) => {
          const idKey = `doc_img_${m}_${Date.now()}`;
          state.thumbLab.wikiDataUrlCache[idKey] = g.dUrl;
          docPhotos.push({ url: idKey, thumb: g.dUrl, title: `${/^p/.test(ext) ? 'Slide' : 'Doc'} picture ${m + 1}`, source: ext.toUpperCase(), fromDoc: true });
        });
      } else if (['doc', 'ppt', 'pps', 'pot', 'dot'].includes(ext)) {
        // old 97-2003 Word/PowerPoint: pull the readable text out of the binary file
        extracted = ssiroLegacyOfficeText(new Uint8Array(await file.arrayBuffer()));
        if (extracted.replace(/\s/g, '').length < 40) throw new Error('यह पुरानी फ़ाइल ठीक से नहीं पढ़ी गई — इसे .docx/.pptx या PDF में Save As करके डालें');
      } else if (ext === 'rtf') {
        extracted = (await file.text()).replace(/\\u(-?\d+)\??/g, (_, n) => String.fromCharCode((+n + 65536) % 65536)).replace(/\\'([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
          .replace(/\\par[d]?/g, '\n').replace(/\{\\\*[^{}]*\}/g, '').replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '');
      } else if (ext === 'pdf') {
        throw new Error('PDF reader लोड नहीं हुआ — इंटरनेट चालू करके फिर से चुनें');
      } else {
        extracted = await file.text();
      }
      if (docPhotos.length) {
        // every picture of the file is shown; the best-fitting ones start ticked, he changes the ticks, only ticked ones are sent
        const tlD = state.thumbLab;
        tlD.wikiImages = [...docPhotos];
        tlD.selectedWikiUrls = [];
        tlD.photoSearchStatus = `${docPhotos.length} pictures from your file`;
        renderAll();
        showToast(`${docPhotos.length} फ़ोटो फ़ाइल से निकलीं — सही वाली चुन रहा हूँ…`, 'info');
        const ranked = await ssiroRankDocPhotos(tlD, docPhotos, `${file.name}\n${ssiroDevaClean(extracted).replace(/\s+/g, ' ').slice(0, 600)}`);
        const order = ranked ? [...docPhotos].sort((a, b) => (b.rel || 0) - (a.rel || 0)) : docPhotos;
        tlD.wikiImages = order;
        const pickN = Math.min(4, THUMB_PHOTO_MAX);
        tlD.selectedWikiUrls = order.filter(d => !ranked || (d.rel || 0) >= 6).slice(0, pickN).map(d => d.url);
        if (!tlD.selectedWikiUrls.length && order.length) tlD.selectedWikiUrls = order.slice(0, Math.min(2, pickN)).map(d => d.url);
        tlD.photoTopicKey = '';
        thumbPhotoPersistSoon();
      }
      // judged before cleaning: cleaning removes the broken codes but not the wrong letters around them
      state.thumbLab.docGarbled = ssiroDevaGarble(extracted) > 0.15;
      extracted = ssiroDevaClean(extracted);
      // broken Hindi would only mislead the AI: stop here and say how to get readable text
      if (state.thumbLab.docGarbled) {
        state.thumbLab.docText = ''; saveState(); renderAll();
        const canVision = getActiveProviders().some(p => VISION_CAPABLE_PROVIDERS.has(p.id));
        throw new Error(canVision ? 'AI भी इस PDF की Hindi ठीक नहीं पढ़ पाया — यही फ़ाइल Word (.docx) में डालें' : 'इस PDF की Hindi टूटी निकल रही है — AI Manager में Gemini key डालें (वह पन्ने पढ़ लेगा) या यही फ़ाइल Word (.docx) में डालें');
      }
      state.thumbLab.docText = extracted.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 24000); state.thumbLab.docAutoKey = '';
      // AI reads uploaded PDF/DOCX and auto-picks the best Video Title if available
      if (state.thumbLab.docText.length > 40 && !state.thumbLab.docGarbled && getActiveProviders().length) {
        try {
          const tRes = await runMasterAI({
            taskType: 'reasoning',
            systemPrompt: 'Read this document and return STRICT JSON ONLY: {"videoTitle":"55-70 char compelling Hindi/Hinglish YouTube title based strictly on this document"}',
            userPrompt: sampleThumbSource(state.thumbLab.docText, 5000),
            demoFallbackFn: () => '{}'
          });
          const tp = extractJsonFromAI(tRes.text);
          if (tp?.videoTitle) state.thumbLab.manualTitle = String(tp.videoTitle).trim();
        } catch (e) {}
      }
      // no AI title: the file's own name is the topic, never an old title
      if (!state.thumbLab.manualTitle) state.thumbLab.manualTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim();
      saveState();
      if (state.thumbLab.docText.replace(/\s/g, '').length < 40) throw new Error('फ़ाइल में पढ़ने लायक text नहीं मिला (शायद सिर्फ़ फ़ोटो हैं)');
      showToast(`Extracted ${state.thumbLab.docText.length} chars${docPhotos.length ? ` + ${docPhotos.length} real photos` : ''} from ${file.name}!`);
      renderAll();
      // topic found: go straight on to the thumbnail ideas, as with a typed title
      setTimeout(() => { const b = document.getElementById('runAgentThumbPipelineBtn'); if (b && !b.disabled && getActiveProviders().length) b.click(); }, 300);
    } catch (err) {
      showToast(`File read error: ${err.message}`, 'error');
    }
    e.target.value = ''; // same file can be picked again
  });

  // Debate photo modes & uploads
  document.querySelectorAll('.debate-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.thumbLab.debatePhotoMode = btn.getAttribute('data-debate-mode'); rebuildThumbVariantsIfReady(); renderAll(); });
  });
  const bankUp = document.getElementById('tlHostBankInput');
  if (bankUp) bankUp.addEventListener('change', async e => {
    const files = Array.from(e.target.files || []).slice(0, MEDIA_BANK_MAX);
    if (!files.length) return;
    const tl = state.thumbLab;
    tl.hostBank = Array.isArray(tl.hostBank) ? tl.hostBank : [];
    showToast(`Adding ${files.length} photos…`, 'info');
    const canVision = getActiveProviders().some(p => VISION_CAPABLE_PROVIDERS.has(p.id));
    for (const f of files) {
      try {
        const dataUrl = await compressImageFile(f, 1024, 0.86);
        let tag = 'auto', desc = '';
        if (canVision) {
          const r = await runMasterAI({
            taskType: 'vision', json: true, maxTokens: 160, timeoutMs: 30000,
            systemPrompt: 'Classify this photo of a YouTube creator. Never judge who the person is. Return STRICT JSON ONLY: {"type":"single|chart","expression":"shock|confident|curious|smile|serious","look":"English, max 15 words: pose, hands, expression, clothing, setting, props"}. "chart" = one image containing a grid/collage of many photos of the same person.',
            userPrompt: 'Classify the photo.',
            images: [{ dataUrl, label: 'Creator photo' }],
            demoFallbackFn: () => '{}'
          });
          const j = extractJsonFromAI(r.text || '') || {};
          tag = j.type === 'chart' ? 'chart' : (THUMB_BANK_TAGS[j.expression] ? j.expression : 'auto');
          desc = String(j.look || '').replace(/\s+/g, ' ').trim().slice(0, 120);
        }
        tl.hostBank.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), dataUrl, tag, ...(desc ? { desc } : {}) });
      } catch (err) {}
    }
    tl.hostBank = tl.hostBank.slice(-MEDIA_BANK_MAX);
    if (!tl.hostPhoto) tl.hostPhoto = (tl.hostBank.find(b => b.tag !== 'chart') || {}).dataUrl || null;
    saveState(); renderAll();
    showToast(canVision ? 'Expression bank ready' : 'Photos added — tag expressions manually');
  });
  document.querySelectorAll('.bank-tag-sel').forEach(sel => sel.addEventListener('change', () => {
    const b = (state.thumbLab.hostBank || [])[Number(sel.getAttribute('data-bank-tag'))];
    if (b) { b.tag = sel.value; saveState(); renderAll(); }
  }));
  document.querySelectorAll('.bank-pin').forEach(el => el.addEventListener('click', e => {
    if (e.target.closest('.bank-del-btn')) return;
    const b = (state.thumbLab.hostBank || [])[Number(el.getAttribute('data-bank-pin'))];
    if (!b || b.tag === 'chart') return;
    state.thumbLab.pinnedKey = thumbBankKey(b); state.thumbLab.repick = 0; saveState(); renderAll();
  }));
  document.querySelectorAll('.expr-pill').forEach(btn => btn.addEventListener('click', () => { const tl = state.thumbLab; tl.expressionOverride = btn.getAttribute('data-expr'); tl.pinnedKey = ''; tl.repick = 0; saveState(); renderAll(); }));
  document.getElementById('faceRepickBtn')?.addEventListener('click', () => { const tl = state.thumbLab; tl.pinnedKey = ''; tl.repick = (tl.repick || 0) + 1; saveState(); renderAll(); });
  document.getElementById('faceAutoBtn')?.addEventListener('click', () => { const tl = state.thumbLab; tl.pinnedKey = ''; tl.repick = 0; saveState(); renderAll(); });
  document.querySelectorAll('.bank-del-btn').forEach(btn => btn.addEventListener('click', () => {
    const tl = state.thumbLab, i = Number(btn.getAttribute('data-bank-del'));
    const removed = (tl.hostBank || []).splice(i, 1)[0];
    if (removed && tl.hostPhoto === removed.dataUrl) tl.hostPhoto = (tl.hostBank.find(b => b.tag !== 'chart') || {}).dataUrl || null;
    saveState(); renderAll();
  }));
  const hostUp = document.getElementById('tlHostPhotoInput');
  if (hostUp) hostUp.addEventListener('change', async e => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      state.thumbLab.hostPhoto = await compressImageFile(f, 512, 0.82);
      saveState();
      showToast('Face photo saved');
      rebuildThumbVariantsIfReady();
      renderAll();
    } catch (err) { showToast(`Photo error: ${err.message}`, 'error'); }
  });
  const oppUp = document.getElementById('tlOpponentPhotoInput');
  if (oppUp) oppUp.addEventListener('change', async e => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      state.thumbLab.opponentPhoto = await compressImageFile(f, 512, 0.82);
      showToast('2nd Person photo compressed & locked!');
      rebuildThumbVariantsIfReady();
      renderAll();
    } catch (err) { showToast(`Photo error: ${err.message}`, 'error'); }
  });
  const oppAiIn = document.getElementById('tlOpponentAiPromptInput');
  if (oppAiIn) oppAiIn.addEventListener('input', e => { state.thumbLab.opponentAiPrompt = e.target.value; });
  document.getElementById('tlOpponentLookIn')?.addEventListener('change', e => { const y = window.scrollY; state.thumbLab.opponentAiPrompt = e.target.value.trim(); rebuildThumbVariantsIfReady(); saveState(); renderAll(); window.scrollTo(0, y); });

  // Hook & Concept Switchers
  document.querySelectorAll('.pick-hook-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      state.thumbLab.lockedHookIdx = Number(btn.getAttribute('data-pick-hook')) || 0;
      state.thumbLab.hookLocked = true;
      state.thumbLab.customLockedHook = '';
      rebuildThumbVariantsIfReady();
      renderAll();
    });
  });
  document.getElementById('useAll3HooksBtn')?.addEventListener('click', () => {
    state.thumbLab.lockedHookIdx = 'all';
    state.thumbLab.hookLocked = false;
    state.thumbLab.customLockedHook = '';
    rebuildThumbVariantsIfReady();
    renderAll();
  });
  document.getElementById('lockCustomHookBtn')?.addEventListener('click', () => {
    const txt = (document.getElementById('customLockedHookIn')?.value || '').trim();
    state.thumbLab.customLockedHook = txt;
    rebuildThumbVariantsIfReady();
    showToast(txt ? '🔒 Custom Hook locked across A, B & C!' : 'Unlocked custom hook');
    renderAll();
  });
  document.querySelectorAll('.pick-concept-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      state.thumbLab.selectedConceptIdx = Number(btn.getAttribute('data-pick-concept')) || 0;
      state.thumbLab.generatedImages = {};
      rebuildThumbVariantsIfReady();
      renderAll();
    });
  });
  document.querySelectorAll('.tl-copy-title').forEach(btn => btn.addEventListener('click', () => {
    const t = state.thumbLab.titleCheck?.betterTitles?.[Number(btn.getAttribute('data-tl-title-idx'))];
    if (t) copyText(t, 'Title copied');
  }));
  document.getElementById('regenConceptsVariantsBtn')?.addEventListener('click', () => {
    state.thumbLab.regenCount = (state.thumbLab.regenCount || 0) + 1;
    state.thumbLab.selectedConceptIdx = (state.thumbLab.selectedConceptIdx + 1) % Math.max(1, (state.thumbLab.concepts || []).length);
    rebuildThumbVariantsIfReady();
    showToast('Switched to fresh Concept angle + A/B/C!');
    renderAll();
  });
  document.querySelectorAll('.tl-var-tab').forEach(btn => {
    btn.addEventListener('click', () => { const y = window.scrollY; state.thumbLab.activeVar = btn.getAttribute('data-var') || 'A'; renderAll(); window.scrollTo(0, y); });
  });
  document.querySelectorAll('.var-lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const [vid, lk] = btn.getAttribute('data-var-lang').split(':');
      const vr = state.thumbLab.variants.find(x => x.id === vid);
      if (!vr || !vr.hooks) return;
      vr.activeLang = lk;
      const { line1, line2 } = splitHookIntoTwoLines(vr.hooks[lk] || vr.hooks.hindi);
      vr.hook1 = line1;
      vr.hook2 = state.thumbLab.lineMode === '1line' ? '' : line2;
      const { topicTitle, sourceFacts, cls } = getActiveThumbContext();
      vr.prompt = buildVariantPromptFromData(vr, topicTitle, sourceFacts, state.thumbLab.detected || cls, state.thumbLab);
      renderAll();
    });
  });

  // ===== ONE button: first press for a topic = full setup (summary -> format -> refs -> face -> photos -> concepts -> best hook -> prompts);
  // later presses = rebuild prompts from the current choices; "Fresh ideas" = full setup again =====
  const runThumbFullSetup = async (o = {}) => {
    const pj = window.SSIRO_Progress ? SSIRO_Progress.begin({ hi: 'थंबनेल बना रहा है', en: 'Creating thumbnail' }) : null;
    THUMB_RUN.busy = true;
    try {
      const out = await runThumbFullSetupCore(o, pj);
      if (pj && out === false) pj.fail({ hi: 'पहले Title / PDF / Video चुनें', en: 'Pick a Title / PDF / Video first' });
      else if (pj && out === 'moved') pj.fail({ hi: 'Title बदल गया, रोका', en: 'Title changed, stopped' });
      else if (pj) { const _c = state.thumbLab.concepts?.length || 0, _p = state.thumbLab.selectedWikiUrls?.length || 0; pj.done({ hi: `${_c} कॉन्सेप्ट + ${_p} फ़ोटो तैयार`, en: `${_c} concepts + ${_p} photos ready` }); }
    } catch (e) { if (pj) pj.fail('⚠️ ' + String(e?.message || e).slice(0, 80)); throw e; }
    finally { THUMB_RUN.busy = false; }
  };
  window.__ssiroThumbFullSetup = (o) => runThumbFullSetup(o); // v232: the old-thumbnail redesign uses this same pipeline
  const runThumbFullSetupCore = async ({ fresh = false } = {}, pj = null) => {
    let ctx = await getActiveThumbContextAsync();
    const tl = ctx.tl;
    if (!ctx.topicTitle && !ctx.sourceFacts) { showToast('पहले Title / PDF / Video चुनें', 'error'); return false; }
    if (tl.resultsFor && tl.resultsFor !== thumbTopicKey(tl)) { dropThumbResults(tl); ctx = getActiveThumbContext(); }
    tl.resultsFor = thumbTopicKey(tl); tl.resultsAt = Date.now();
    // v232: if he types another title (or picks another file/video) while this runs, this run's results are thrown away
    const runKey = tl.resultsFor;
    const moved = () => thumbTopicKey(tl) !== runKey;
    const stop = () => { showToast('Title बदल गया, पुराने टॉपिक का नतीजा छोड़ दिया', 'info'); try { renderAll(); } catch (e) {} return 'moved'; };
    const staleAuto = (tl.docAutoKey && tl.docAutoKey !== tl.manualTitle) || (!tl.docAutoKey && tl.docText && tl.docText === tl.aiSummary && tl.autoSetupKey && tl.autoSetupKey !== tl.manualTitle);
    if (tl.inputMode === 'title' && !tl.linkSource && staleAuto) { tl.docText = ''; tl.docAutoKey = ''; ctx = getActiveThumbContext(); }
    // Step progress on the button that was pressed, so a long run never looks frozen
    const stepLbl = (txt, hi, from, to) => {
      ['runAgentThumbPipelineBtn', 'thumbFreshIdeasBtn'].forEach(id => { const b = document.getElementById(id); if (b && b.disabled) b.textContent = txt; });
      if (pj && hi) pj.step(hi, from, to);
    };
    const fmts = Object.values(YT_THUMB_FORMATS_DB);
    let plan = {};
    tl.__freshRun = fresh;
    stepLbl('1/3 विषय समझ रहा…', { hi: 'टॉपिक समझ रहा है (1/3)', en: 'Understanding the topic (1/3)' }, 2, 30);
    try {
      const res = await runMasterAI({
        taskType: 'seo', json: true, maxTokens: 1700, deadlineMs: 45000, fresh,
        systemPrompt: 'You are a senior YouTube strategist and thumbnail art director. BEFORE suggesting any visual or title, deeply read and understand the ENTIRE Title and Material from start to finish: identify the exact core subject, what is actually claimed or explained, who says it, what the single biggest viewer takeaway is, and whether the tone is serious, emotional, investigative, or comic. Never drift off-topic or invent tangential angles. Return STRICT JSON ONLY: {"topic":{"subject":"the ONE main person, dynasty, text, site or thing this material is about, in Hindi, exactly as the material names it","subjectEn":"the same in English, as its Wikipedia article title","era":"English: when, e.g. c. 185 BCE, Shunga dynasty; empty if modern or unknown","place":"English: where, e.g. Pataliputra, Magadha; empty if unknown","visuals":"English, max 35 words: what is visually true for that time and place (clothes, hair, weapons, buildings, art style); never a later or foreign style"},"summary":"2-3 crisp Hindi sentences accurately summarizing what this entire video covers (strictly facts present in the title/material, no off-topic guesses)","mood":"2-4 Hindi words: the feeling of the video","coreClaim":"English, 1 sentence: the single core claim, discovery, or question at the heart of the entire material","literalScene":"English, max 30 words: what that claim looks like if you show it literally","opponent":{"look":"English, max 25 words: who stands on the other side if this is a debate, reply or comic clash: believable age, clothes and type that fit THIS topic; empty if nobody","expression":"English, 2-5 words"},"format":"<one id from the list>","style":"<one style id of that format>","intent":"exposing|shock|tribute|debate|funny|documentary","expression":"shock|confident|curious|smile|serious","photoQueries":["2-3 DIFFERENT English Wikimedia-Commons-style search queries using the exact proper nouns of the subject (e.g. \"Ashoka Rock Edict Girnar\", \"Gautama Buddha statue Sarnath\", \"Brahmi inscription Sanchi\"); most specific first"],"photoSubjects":[{"name":"exact English Wikipedia article title of a real thing this video is about (the book, historical person / mahapurush, inscription, site, artifact)","kind":"person|book|inscription|site|artifact|deity","look":"for a person or object of the past: English, max 25 words: age, build, clothes, hair, era details known from history; else empty","living":false}],"bookQuery":"English book title/author if a book is central else empty","secondPerson":"English name of the opposing/other historical or public figure if the video is a reply/debate, else empty","sceneMode":"reply_two_person|support_two_person|mahapurush_tribute|single_host_evidence"}. Rules: the topic comes from the FULL MATERIAL first; if the title and the material disagree, the material wins. Choose "funny" for both format and intent when the claim is absurd or the title jokes (example: the sun made the sea pregnant), even if it is a debate. In a funny topic the absurd things are drawn as characters: put only real people, books or places that need a real photo in photoSubjects, else leave photoSubjects and photoQueries empty. "living" = true for a person alive today or known from modern photographs or video. The opponent is never a stock wise old man unless the material says so, and never a stereotype of a community, faith or caste. Pick the one style of that format that fits this topic best. Formats and their styles: ' + fmts.map(f => `${f.id} = ${f.name} (${f.shortDesc || ''}) styles: ${(f.subStyles || []).map(x => `${x.id} ${x.name}`).join(', ')}`).join('; '),
        userPrompt: `Title: ${ctx.topicTitle}\nMaterial: ${sampleThumbSource(ctx.sourceFacts, 6000)}`,
        demoFallbackFn: () => '{}'
      });
      const p = extractJsonFromAI(res.text);
      if (p && typeof p === 'object') plan = p;
    } catch (e) {}
    if (moved()) return stop();
    // 1. summary / description
    if (plan.summary) {
      // kept as facts for the AI only; the brief box keeps just what the creator typed
      tl.aiSummary = String(plan.summary).trim();
    }
    tl.sense = cleanThumbSense(plan, ctx.topicTitle);
    // topic card: who / when / where / what it looked like. Every later step and the prompt use it
    {
      const t = plan.topic && typeof plan.topic === 'object' ? plan.topic : {};
      const c = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
      tl.topicCard = (c(t.subjectEn, 90) || c(t.subject, 90))
        ? { key: runKey, subject: c(t.subject, 90), subjectEn: c(t.subjectEn, 90), era: c(t.era, 80), place: c(t.place, 80), visuals: c(t.visuals, 260), wiki: '', wikiTitle: '' }
        : null;
    }
    const wikiFacts = tl.topicCard ? fetchThumbWikiFacts(tl.topicCard).catch(() => null) : Promise.resolve(null);
    // 2. format + intent + face expression
    // the creator's own Format / Intent pick always wins; AI only fills what is on Auto
    const fm = fmts.find(f => f.id === plan.format);
    if (fm && !tl.formatLock) { tl.formatId = fm.id; tl.subStyleId = fm.subStyles?.[0]?.id || tl.subStyleId; }
    // the style inside the format: the creator's pick wins, else the AI's pick for this topic
    { const fNow = YT_THUMB_FORMATS_DB[tl.formatId]; if (!tl.subStyleLock && fNow?.subStyles?.some(x => x.id === plan.style)) tl.subStyleId = plan.style; }
    if (!tl.intentLock && YT_INTENT_RULES[plan.intent]) { tl.intentAuto = plan.intent; tl.intent = 'auto'; }
    // auto-setup only gives a soft hint; each layout concept still picks the face that fits it (the user's own pick always wins)
    if (plan.expression && THUMB_BANK_TAGS[plan.expression]) tl.expressionAuto = plan.expression;
    saveState();
    // 3 + 4. design reference search and internet photos run IN PARALLEL (faster)
    // photos the creator already searched / picked for THIS topic are kept as they are; a new topic starts clean
    const samePhotoTopic = Boolean(tl.photoTopicKey) && tl.photoTopicKey === thumbTopicKey(tl);
    if (!samePhotoTopic) {
      tl.selectedWikiUrls = (tl.selectedWikiUrls || []).filter(u => tl.wikiImages?.some(w => w.url === u && (w.fromDoc || (w.source === 'My photo' && String(u).startsWith('data:image/')))));
      tl.photoMissing = []; tl.photoMeta = {};
    }
    // photos he gave himself are the thumbnail's photos: no web photos are added beside them (Find photos still searches on his tap)
    const ownGiven = (tl.selectedWikiUrls || []).some(u => thumbIsUserPhoto(tl, u));
    // v225: his file had fitting pictures (or he has not judged them yet): no web search; only a file without a fitting picture is searched
    const docPics = (tl.wikiImages || []).filter(w => w.fromDoc);
    const docFits = docPics.length && (docPics.some(w => (w.rel || 0) >= 6) || !docPics.some(w => typeof w.rel === 'number'));
    const keepPhotos = ownGiven || docFits || (samePhotoTopic && Boolean((tl.selectedWikiUrls || []).length || (tl.wikiImages || []).length || (tl.photoMissing || []).length));
    const queries = (Array.isArray(plan.photoQueries) ? plan.photoQueries : [plan.photoQuery]).map(q => String(q || '').trim()).filter(Boolean);
    tl.wikiQuery = queries[0] || tl.wikiQuery || '';
    stepLbl(keepPhotos ? '2/3 आपकी फ़ोटो…' : '2/3 फ़ोटो ढूँढ रहा…', { hi: keepPhotos ? 'आपकी चुनी फ़ोटो ले रहा है (2/3)' : 'फ़ोटो ढूँढ रहा है (2/3)', en: keepPhotos ? 'Using your picked photos (2/3)' : 'Finding photos (2/3)' }, 30, 55);
    const noPhotoNeeded = plan.intent === 'funny' && !queries.length && !(plan.photoSubjects || []).length; // characters are drawn, not searched
    if (!keepPhotos && noPhotoNeeded) { tl.photoTopicKey = thumbTopicKey(tl); tl.personSceneContext = { mode: plan.sceneMode || '', secondPersonName: String(plan.secondPerson || '').trim(), secondPersonRole: '', poseGuidance: '' }; }
    if (!keepPhotos && !noPhotoNeeded) {
      try {
        await smartAutoFetchBestWebPhotos(ctx.topicTitle, tl.aiSummary || ctx.sourceFacts, tl, queries.length ? { queries, bookQuery: plan.bookQuery, secondPerson: plan.secondPerson, sceneMode: plan.sceneMode, subjects: plan.photoSubjects } : '');
      } catch (e) {}
      if (moved()) return stop();
      tl.photoTopicKey = runKey;
    }
    // too many: only auto-found photos give way, never one the creator gave
    while ((tl.selectedWikiUrls || []).length > THUMB_PHOTO_MAX) {
      const i = tl.selectedWikiUrls.map(u => thumbIsUserPhoto(tl, u)).lastIndexOf(false);
      if (i < 0) break;
      tl.selectedWikiUrls.splice(i, 1);
    }
    // what each of his photos is (himself / the one he talks about / proof); a target's name is checked on YouTube
    try {
      if (await classifyThumbPhotoRoles(tl)) saveState();
      for (const u of thumbTargetUrls(tl)) await lookupThumbTarget(tl, u).catch(() => null);
    } catch (e) {}
    // research: Wikipedia confirms who/when before the ideas are written
    await wikiFacts;
    if (moved()) return stop();
    // 5. hooks + 6 concepts using all of the above
    ctx = getActiveThumbContext();
    const curVid = tl.inputMode === 'video' ? getSelectedVideo() : null;
    const counterHint = curVid?.thumbAudit?.weaknesses?.length ? `Old thumbnail flaws to COUNTER: ${curVid.thumbAudit.weaknesses.join('; ')}` : '';
    stepLbl('3/3 हुक + 6 कॉन्सेप्ट…', { hi: 'हुक और 6 कॉन्सेप्ट बना रहा है (3/3)', en: 'Writing the hook and 6 concepts (3/3)' }, 55, 97);
    let provUsed = '';
    try { provUsed = await generateThumbConceptsAndVariantsCore({ topicTitle: ctx.topicTitle, sourceFacts: ctx.sourceFacts, cls: ctx.cls, tl, counterHint }); }
    finally { delete tl.__freshRun; }
    if (moved()) return stop();
    tl.handoffBanner = '';
    // his own photo bank: the best photo for each concept of this topic
    try { await pickThumbFacesForConcepts(tl, ctx); } catch (e) {}
    addLog('Thumbnail Lab', `Built ${tl.concepts?.length || 0} concepts + A/B/C (${provUsed || 'AI'})`, 'emerald');
    // A/B/C get three different hooks (a real test); the creator can still lock one hook for all
    tl.lockedHookIdx = 'all'; tl.hookLocked = false; tl.customLockedHook = '';
    tl.activeVar = 'A';
    tl.selectedConceptIdx = 0;
    tl.autoSetupDone = true;
    tl.autoSetupKey = ctx.topicTitle;
    rebuildThumbVariantsIfReady();
    saveState();
    if (tl.hookWarn) showToast('⚠️ ' + tl.hookWarn, 'info');
    showToast(`✅ ${tl.concepts?.length || 0} concepts, ${tl.selectedWikiUrls?.length || 0} photos — अब concept चुनें`);
    renderAll();
    setTimeout(() => document.getElementById('thumbPlanBox')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250);
    thumbAutoFinals(tl, runKey); // v232: the final prompts are made in the background, no extra tap per design
  };
  // v232: after Create, A/B/C get their final prompt one after another; the Send buttons show as each is ready
  const thumbAutoFinals = async (tl, runKey) => {
    for (const vr of [...(tl.variants || [])].sort((a, b) => (a.id === tl.activeVar ? -1 : b.id === tl.activeVar ? 1 : 0))) {
      if (THUMB_RUN.busy || thumbTopicKey(tl) !== runKey || tl.resultsFor !== runKey) return;
      const ctx = getActiveThumbContext();
      if (thumbFinalReady(vr, ctx.topicTitle, tl)) continue;
      try { const r = await buildThumbFinal(vr, ctx.topicTitle, ctx.sourceFacts, tl); if (r?.changed) return; } catch (e) { return; }
      if (thumbTopicKey(tl) !== runKey) return;
      rebuildThumbVariantsIfReady(); saveState();
      const f = document.activeElement; if (!(f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)) && state.activeTab === 'thumbnail') { const y = window.scrollY; renderAll(); window.scrollTo(0, y); }
    }
  };
  const runTlBtn = document.getElementById('runAgentThumbPipelineBtn');
  if (runTlBtn) runTlBtn.addEventListener('click', () => withButtonLoading(runTlBtn, 'Working…', async () => {
    const { tl, topicTitle, sourceFacts } = await getActiveThumbContextAsync();
    if (!topicTitle && !sourceFacts) { showToast('पहले Title / PDF / Video चुनें', 'error'); return; }
    const again = Boolean(tl.autoSetupDone && tl.concepts?.length);
    if (again) tl.autoSetupDone = false;
    await runThumbFullSetup({ fresh: again });
  }));
  // Final Prompt: the AI locks every pick into one plan; only then can it be sent
  document.querySelectorAll('.final-prompt-btn').forEach(btn => btn.addEventListener('click', () => withButtonLoading(btn, 'Working…', async () => {
    const { tl, topicTitle, sourceFacts } = getActiveThumbContext();
    const vr = tl.variants.find(x => x.id === btn.getAttribute('data-final-var'));
    if (!vr) return;
    const pj = window.SSIRO_Progress ? SSIRO_Progress.begin({ hi: 'फ़ाइनल प्रॉम्प्ट बना रहा है', en: 'Building the final prompt' }) : null;
    try {
      const pics = thumbPhotoUrls(tl).filter(u => !tl.wikiDataUrlCache?.[u]);
      if (pics.length) {
        pj?.step({ hi: 'फ़ोटो ला रहा है', en: 'Loading photos' }, 5, 30);
        await Promise.all(pics.map(async u => { const d = await urlToCompressedDataUrl(u, 900).catch(() => ''); if (d) tl.wikiDataUrlCache = { ...(tl.wikiDataUrlCache || {}), [u]: d }; }));
      }
      pj?.step({ hi: 'AI सब चुनाव जोड़कर योजना बना रहा है', en: 'AI is combining all your picks' }, 30, 95);
      const r = await buildThumbFinal(vr, topicTitle, sourceFacts, tl);
      if (r.changed) { pj?.fail({ hi: 'बीच में चुनाव बदला, फिर दबाएँ', en: 'A pick changed, press again' }); showToast('चुनाव बीच में बदला — Final Prompt फिर दबाएँ', 'info'); renderAll(); return; }
      rebuildThumbVariantsIfReady();
      saveState();
      pj?.done({ hi: 'फ़ाइनल प्रॉम्प्ट तैयार', en: 'Final prompt ready' });
      showToast(r.byAi ? '✅ Final prompt ready' : 'AI व्यस्त था — चुने concept से prompt बना', r.byAi ? 'success' : 'info');
      const y = window.scrollY; renderAll(); window.scrollTo(0, y);
      setTimeout(() => document.querySelector('[data-bridge-var^="chatgpt:"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200);
    } catch (e) { pj?.fail('⚠️ ' + String(e?.message || e).slice(0, 80)); showToast(String(e?.message || e).slice(0, 120), 'error'); }
  })));

  // Live Editable Line 1 / Line 2 -> live-update 2D Canvas & Prompt
  document.querySelectorAll('.edit-hook-in').forEach(inp => {
    inp.addEventListener('input', () => {
      const [vid, field] = inp.getAttribute('data-edit-hook').split(':');
      const vr = state.thumbLab.variants.find(x => x.id === vid);
      if (!vr) return;
      vr[field] = inp.value;
      const { topicTitle, sourceFacts, cls } = getActiveThumbContext();
      vr.prompt = buildVariantPromptFromData(vr, topicTitle, sourceFacts, state.thumbLab.detected || cls, state.thumbLab);
      const pEl = document.getElementById(`varPromptText_${vid}`);
      if (pEl) pEl.textContent = vr.prompt;
      const fontFam = getThumbFontName(state.thumbLab).replace(' Bold', '').split('/')[0].trim();
      const fpImg = document.getElementById('tlFontPreviewImg');
      if (fpImg) fpImg.src = renderFontBlueprintDataUrl(`${vr.hook1} | ${vr.hook2}`, fontFam, state.thumbLab.lineMode || '2line');
    });
  });

  // Render 2D Blueprint Canvases for Variants without generated AI images
  if (state.activeTab === 'thumbnail') {
    state.thumbLab.variants.forEach(vr => {
      if (!state.thumbLab.generatedImages?.[vr.id]) drawVariant2DCanvas(vr, state.thumbLab);
    });
  }

  // Multi-Source Free-Domain Image Search & Selection
  const wikiIn = document.getElementById('wikiSearchInput');
  if (wikiIn) {
    wikiIn.addEventListener('input', e => { state.thumbLab.wikiQuery = e.target.value; });
    wikiIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('wikiSearchBtn')?.click(); } });
  }
  document.querySelectorAll('.photo-cat-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      state.thumbLab.photoCategory = btn.getAttribute('data-photo-cat') || 'all';
      saveState();
      renderAll();
    });
  });
  document.getElementById('savePhotoKeysBtn')?.addEventListener('click', () => {
    state.thumbLab.pixabayKey = (document.getElementById('tlPixabayKeyIn')?.value || '').trim();
    state.thumbLab.pexelsKey = (document.getElementById('tlPexelsKeyIn')?.value || '').trim();
    saveState();
    showToast('Pixabay / Pexels API Keys saved securely!');
  });
  const ownPhotoIn = document.getElementById('tlOwnPhotoInput');
  if (ownPhotoIn) ownPhotoIn.addEventListener('change', async (e) => {
    const tl = state.thumbLab;
    if (!Array.isArray(tl.selectedWikiUrls)) tl.selectedWikiUrls = [];
    const all = Array.from(e.target.files || []);
    // his photos come first: auto-found ones make room, his own are never pushed out
    while (all.length > thumbPhotoRoom(tl)) {
      const i = tl.selectedWikiUrls.map(u => thumbIsUserPhoto(tl, u)).lastIndexOf(false);
      if (i < 0) break;
      tl.selectedWikiUrls.splice(i, 1);
    }
    const files = all.slice(0, thumbPhotoRoom(tl));
    const left = all.length - files.length;
    e.target.value = '';
    if (!files.length) { if (left) showToast(`${THUMB_PHOTO_MAX} फ़ोटो पूरी हैं — कोई हटाकर जोड़ें`, 'error'); return; }
    if (!Array.isArray(tl.wikiImages)) tl.wikiImages = [];
    if (!tl.wikiDataUrlCache) tl.wikiDataUrlCache = {};
    try {
      for (const f of files) {
        const d = await compressImageFile(f, 1000, 0.88);
        tl.wikiDataUrlCache[d] = d;
        tl.wikiImages.unshift({ url: d, thumb: d, title: 'My photo', source: 'My photo', addedAt: Date.now() });
        tl.selectedWikiUrls.unshift(d);
      }
      if (!tl.photoTopicKey) tl.photoTopicKey = thumbTopicKey(tl);
      try { saveState(); } catch (err) {}
      rebuildThumbVariantsIfReady();
      showToast(left ? `${files.length} फ़ोटो जुड़ी; ${left} नहीं जुड़ी — ${THUMB_PHOTO_MAX} तक जाती हैं` : `✅ ${files.length} फ़ोटो जुड़ी — कुल ${tl.selectedWikiUrls.length}, सब थंबनेल में लगेंगी`, left ? 'error' : 'success');
      renderAll();
    } catch (err) { showToast('Photo error: ' + err.message, 'error'); }
  });
  const wikiBtn = document.getElementById('wikiSearchBtn');
  if (wikiBtn) wikiBtn.addEventListener('click', () => withButtonLoading(wikiBtn, 'Searching...', async () => {
    const tl = state.thumbLab;
    const modeFallback = tl.inputMode === 'title' ? tl.manualTitle : (tl.inputMode === 'doc' ? (tl.docName || tl.docText.slice(0, 120)) : v.title);
    const typedQ = (document.getElementById('wikiSearchInput')?.value || '').trim();
    try {
      const curTopic = thumbTopicKey(tl);
      if (tl.photoTopicKey !== curTopic) { tl.photoMissing = []; tl.photoTopicKey = curTopic; }
      const imgs = await smartAutoFetchBestWebPhotos(modeFallback || typedQ, tl.docText || v.description || v.transcript || '', tl, typedQ);
      if (thumbTopicKey(tl) !== curTopic) { // v232: the title changed during the search: these photos belong to the old topic
        const got = new Set((imgs || []).map(x => x.url || x));
        tl.wikiImages = (tl.wikiImages || []).filter(w => !got.has(w.url)); tl.selectedWikiUrls = (tl.selectedWikiUrls || []).filter(u => !got.has(u)); tl.photoMissing = []; tl.photoTopicKey = '';
        showToast('Title बदल गया, पुराने टॉपिक की फ़ोटो छोड़ दीं', 'info'); renderAll(); return;
      }
      saveState();
      rebuildThumbVariantsIfReady();
      const missN = (tl.photoMissing || []).length;
      showToast(imgs.length ? `✅ ${imgs.length} photos${missN ? ` · ${missN} not found (real source only, or switch on AI)` : ''}` : 'Real photo not found — add one, or switch on AI reconstruction', imgs.length ? 'success' : 'info');
      renderAll();
    } catch (err) {
      showToast(`Photo search error: ${err.message}`, 'error');
    }
  }));
  document.querySelectorAll('.wiki-pick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const y = window.scrollY;
      const idx = Number(btn.getAttribute('data-wiki-toggle'));
      const img = state.thumbLab.wikiImages?.[idx];
      if (!img) return;
      if (!Array.isArray(state.thumbLab.selectedWikiUrls)) state.thumbLab.selectedWikiUrls = [];
      const arr = state.thumbLab.selectedWikiUrls;
      const pos = arr.indexOf(img.url);
      if (pos >= 0) { arr.splice(pos, 1); showToast(`Photo removed (${arr.length} selected)`, 'info'); }
      else {
        if (arr.length >= THUMB_PHOTO_MAX) { showToast(`${THUMB_PHOTO_MAX} फ़ोटो पूरी हैं — पहले कोई हटाएँ`, 'error'); return; }
        arr.push(img.url);
        rememberPhotoMeta(state.thumbLab, img.url);
        // picked by hand = his photo, never trimmed away
        const pm = state.thumbLab.photoMeta || {};
        if (pm[img.url]) pm[img.url] = { ...pm[img.url], p: 1 };
        state.thumbLab.photoTopicKey = thumbTopicKey(state.thumbLab);
        showToast(`✓ Photo selected (${arr.length}/${THUMB_PHOTO_MAX})`, 'info');
        urlToCompressedDataUrl(img.url, 900).then(d => {
          if (d) { state.thumbLab.wikiDataUrlCache = { ...(state.thumbLab.wikiDataUrlCache || {}), [img.url]: d }; showToast(`✓ Photo ${arr.length}/${THUMB_PHOTO_MAX} ready`); }
          else showToast('Download failed — pick another', 'error');
        }).catch(() => showToast('Download failed — pick another', 'error'));
      }
      saveState();
      rebuildThumbVariantsIfReady();
      renderAll();
      window.scrollTo(0, y);
    });
  });
  // "Not found" items: AI on = the prompt asks the image AI to create it; ✕ = leave it out
  document.querySelectorAll('.ai-make-btn').forEach(btn => btn.addEventListener('click', () => {
    const y = window.scrollY;
    const m = (state.thumbLab.photoMissing || [])[Number(btn.getAttribute('data-ai-make'))];
    if (!m) return;
    m.ai = m.ai === true ? undefined : true; // off (real source only) ⇄ on (AI reconstruction)
    saveState(); rebuildThumbVariantsIfReady(); renderAll(); window.scrollTo(0, y);
  }));
  document.querySelectorAll('.miss-copy-btn').forEach(btn => btn.addEventListener('click', () => {
    const m = (state.thumbLab.photoMissing || [])[Number(btn.getAttribute('data-miss-copy'))];
    if (m) copyText(missingImagePrompt(m), 'Image prompt copied');
  }));
  document.querySelectorAll('.miss-add-in').forEach(inp => inp.addEventListener('change', async e => {
    const f = e.target.files?.[0], tl = state.thumbLab, m = (tl.photoMissing || [])[Number(inp.getAttribute('data-miss-add'))];
    if (!f || !m) return;
    try {
      if (!thumbPhotoRoom(tl) && !(tl.selectedWikiUrls || []).some(u => !thumbIsUserPhoto(tl, u))) { showToast(`${THUMB_PHOTO_MAX} फ़ोटो पूरी हैं — पहले कोई हटाएँ`, 'error'); return; }
      const d = await compressImageFile(f, 1000, 0.88), y = window.scrollY;
      tl.wikiDataUrlCache = { ...(tl.wikiDataUrlCache || {}), [d]: d };
      tl.wikiImages = [{ url: d, thumb: d, title: m.name, source: 'My photo', subject: m.name, addedAt: Date.now() }, ...(tl.wikiImages || [])];
      tl.selectedWikiUrls = [d, ...(tl.selectedWikiUrls || [])];
      while (tl.selectedWikiUrls.length > THUMB_PHOTO_MAX) { const i = tl.selectedWikiUrls.map(u => thumbIsUserPhoto(tl, u)).lastIndexOf(false); if (i < 0) break; tl.selectedWikiUrls.splice(i, 1); }
      tl.photoMissing = tl.photoMissing.filter(x => x !== m);
      if (!tl.photoTopicKey) tl.photoTopicKey = thumbTopicKey(tl);
      saveState(); rebuildThumbVariantsIfReady(); renderAll(); window.scrollTo(0, y);
      showToast('✅ Photo added');
    } catch (err) { showToast('Photo error: ' + err.message, 'error'); }
  }));
  document.querySelectorAll('.miss-del-btn').forEach(btn => btn.addEventListener('click', () => {
    const y = window.scrollY;
    (state.thumbLab.photoMissing || []).splice(Number(btn.getAttribute('data-miss-del')), 1);
    saveState(); rebuildThumbVariantsIfReady(); renderAll(); window.scrollTo(0, y);
  }));
  const lockCb = document.getElementById('strictPhotoLockCb');
  if (lockCb) lockCb.addEventListener('change', e => { state.thumbLab.strictPhotoLock = e.target.checked; });
  const dlRef = document.getElementById('dlRefSheetBtn');
  if (dlRef) dlRef.addEventListener('click', () => downloadCombinedReferenceSheet(state.thumbLab));

  document.getElementById('tlClearHostPhotoBtn')?.addEventListener('click', () => {
    const y = window.scrollY;
    state.thumbLab.hostPhoto = null;
    saveState();
    rebuildThumbVariantsIfReady();
    renderAll();
    window.scrollTo(0, y);
  });
  document.getElementById('tlClearWikiBtn')?.addEventListener('click', () => {
    const y = window.scrollY;
    state.thumbLab.selectedWikiUrls = [];
    saveState();
    rebuildThumbVariantsIfReady();
    renderAll();
    window.scrollTo(0, y);
  });
  document.querySelectorAll('.wiki-remove-url-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const y = window.scrollY;
      const idx = Number(btn.getAttribute('data-wiki-remove-url'));
      const tl = state.thumbLab;
      const gone = Array.isArray(tl.selectedWikiUrls) ? tl.selectedWikiUrls.splice(idx, 1)[0] : null;
      if (gone && !(tl.selectedWikiUrls || []).includes(gone)) { if (tl.photoRoles) delete tl.photoRoles[gone]; if (tl.oppInfo) delete tl.oppInfo[gone]; }
      saveState();
      rebuildThumbVariantsIfReady();
      renderAll();
      window.scrollTo(0, y);
    });
  });

  // Photo roles: tap cycles Topic -> Me -> Target; his pick always wins over the auto guess
  document.querySelectorAll('.photo-role-btn').forEach(btn => btn.addEventListener('click', () => {
    const tl = state.thumbLab;
    const u = (tl.selectedWikiUrls || [])[Number(btn.getAttribute('data-photo-role'))];
    if (!u) return;
    const next = THUMB_ROLES[(THUMB_ROLES.indexOf(thumbPhotoRole(tl, u)) + 1) % THUMB_ROLES.length];
    tl.photoRoles = { ...(tl.photoRoles || {}), [u]: next };
    if (next === 'target' && !tl.oppInfo?.[u]) tl.oppInfo = { ...(tl.oppInfo || {}), [u]: { kind: 'other', name: '' } };
    const y = window.scrollY;
    saveState(); rebuildThumbVariantsIfReady(); renderAll(); window.scrollTo(0, y);
  }));
  document.querySelectorAll('.target-name-in').forEach(inp => inp.addEventListener('change', () => {
    const tl = state.thumbLab;
    const u = (tl.selectedWikiUrls || [])[Number(inp.getAttribute('data-target-name'))];
    if (!u) return;
    tl.oppInfo = { ...(tl.oppInfo || {}), [u]: { ...(tl.oppInfo?.[u] || {}), name: inp.value.trim().slice(0, 60), channel: '', channelId: '', subs: '', checked: '' } };
    saveState(); rebuildThumbVariantsIfReady(); renderAll();
  }));
  document.querySelectorAll('.target-find-btn').forEach(btn => btn.addEventListener('click', () => withButtonLoading(btn, '…', async () => {
    const tl = state.thumbLab;
    const u = (tl.selectedWikiUrls || [])[Number(btn.getAttribute('data-target-find'))];
    const inp = document.querySelector(`.target-name-in[data-target-name="${btn.getAttribute('data-target-find')}"]`);
    if (!u) return;
    if (inp && inp.value.trim()) tl.oppInfo = { ...(tl.oppInfo || {}), [u]: { ...(tl.oppInfo?.[u] || {}), name: inp.value.trim().slice(0, 60) } };
    if (!tl.oppInfo?.[u]?.name) { showToast('पहले टारगेट का नाम लिखें', 'info'); return; }
    if (!hasYtAccess()) { showToast('YouTube से जुड़ें, फिर ढूँढें', 'error'); return; }
    const o = await lookupThumbTarget(tl, u, true);
    showToast(o?.channel ? `YouTube: ${o.channel}${o.subs ? ` · ${o.subs}` : ''}` : 'YouTube पर यह चैनल नहीं मिला', o?.channel ? 'success' : 'info');
    saveState(); rebuildThumbVariantsIfReady(); renderAll();
  })));

  // Shared helper to collect real DataURL images (Host + Font Blueprint + Opponent + converted Wiki/PDF URLs)
  const buildStrictPrompt = (vr) => {
    const tl = state.thumbLab;
    // Rebuild fresh from the topic on screen now (never from an older topic's saved copy)
    const ctx = getActiveThumbContext();
    vr.prompt = thumbWithRevision(buildVariantPromptFromData(vr, ctx.topicTitle, ctx.sourceFacts, tl.detected || ctx.cls, tl), tl, vr.id);
    if (typeof markThumbConceptUsed === 'function') markThumbConceptUsed(tl, vr);
    return vr.prompt;
  };
  const collectAttachedThumbImages = async (vr) => {
    const tl = state.thumbLab;
    await Promise.all(thumbPhotoUrls(tl).filter(u => !tl.wikiDataUrlCache?.[u]).map(async u => { const d = await urlToCompressedDataUrl(u, 900).catch(() => ''); if (d) tl.wikiDataUrlCache = { ...(tl.wikiDataUrlCache || {}), [u]: d }; }));
    return thumbSendDataUrls(tl, vr).map(x => x.d);
  };

  // Check before anything leaves the app: the ideas must belong to the topic on screen and name its subject
  const thumbSendBlocked = (vr, needData = false) => {
    const tl = state.thumbLab;
    if (THUMB_RUN.busy) return 'नया थंबनेल अभी बन रहा है — पूरा होने दें';
    if (tl.resultsFor && tl.resultsFor !== thumbTopicKey(tl)) return 'ये आइडिया इस टॉपिक के नहीं हैं — पहले ✨ Create दबाएँ';
    const c = thumbTopicCard(tl);
    const p = String(buildStrictPrompt(vr) || '').toLowerCase();
    if (c && ![c.subjectEn, c.subject].filter(Boolean).some(n => p.includes(String(n).toLowerCase()))) return `प्रॉम्प्ट में "${c.subject || c.subjectEn}" नहीं है — ✨ Create फिर दबाएँ`;
    return thumbPhotoProblem(tl, vr, buildStrictPrompt(vr), needData);
  };
  const thumbSendOk = (vr, needData = false) => { const m = thumbSendBlocked(vr, needData); if (m) showToast('⚠️ ' + m, 'error'); return !m; };
  // sending: download every photo first, then check that all of them go
  const thumbSendReady = async (vr) => {
    // the lettering card is drawn in the real font only once that font is loaded (else the card showed a plain font)
    const fam = (() => { try { const bk = getBrandKit(); return bk.enabled ? [bk.hindiFont, bk.englishFont] : [getThumbFontName(state.thumbLab).replace(' Bold', '')]; } catch (e) { return ['Khand']; } })();
    await Promise.all([ensureThumbPhotoData(state.thumbLab).catch(() => {}), Promise.race([Promise.all(fam.map(f => document.fonts?.load?.(`700 80px "${f}"`, 'अआक AB') || null)), new Promise(r => setTimeout(r, 2500))]).catch(() => {})]);
    return thumbSendOk(vr, true);
  };

  // Direct In-App AI Image Generation (Nano Banana 2.1 / 3.1 / 2.5 + OpenRouter fallback)
  document.querySelectorAll('.gen-img-var-btn').forEach(btn => {
    btn.addEventListener('click', () => withButtonLoading(btn, 'Generating 8K...', async () => {
      const vid = btn.getAttribute('data-gen-img');
      const vr = state.thumbLab.variants.find(x => x.id === vid);
      if (!vr || !(await thumbSendReady(vr))) return;
      const gemKey = state.providers.find(p => p.id === 'gemini' && p.apiKey)?.apiKey || '';
      const orKey = state.providers.find(p => p.id === 'openrouter' && p.apiKey)?.apiKey || '';
      const allImgs = await collectAttachedThumbImages(vr);
      const cleanPrompt = stripPromptGatesForDirectApi(buildStrictPrompt(vr));
      let outSrc = '';
      let lastErr = '';
      let noFreeQuota = false; // free API keys can't make images (quota "limit: 0", 402 credits) -> say so clearly
      const noQuotaRe = /limit:\s*0\b|billing|insufficient|credits|not available in your|requires a paid/i;
      const tryLocalGpu = async () => (typeof generateWithLocalGpu === 'function' ? await generateWithLocalGpu(cleanPrompt, state.thumbLab.sizeRatio) : '');
      const pointToChatGpt = () => {
        const b = document.querySelector(`[data-bridge-var="chatgpt:${vid}"]`);
        if (b) { b.scrollIntoView({ behavior: 'smooth', block: 'center' }); b.classList.add('ring-4', 'ring-emerald-400'); setTimeout(() => b.classList.remove('ring-4', 'ring-emerald-400'), 6000); }
      };
      if (window.__ssiroImgApiNoQuota && !outSrc) {
        // Already known this session: the free keys can't make images. Don't wait again.
        outSrc = await tryLocalGpu();
        if (!outSrc) { showToast('फ़्री API key से इमेज नहीं बनती — हरे ChatGPT बटन से भेजें (फ़्री), बनी थंबनेल अपने-आप स्लॉट में आएगी', 'info'); pointToChatGpt(); return; }
      }
      if (!gemKey && !orKey && !outSrc) {
        if (typeof generateWithLocalGpu === 'function') {
          outSrc = await generateWithLocalGpu(cleanPrompt, state.thumbLab.sizeRatio);
        }
        if (!outSrc) {
          showToast('Add Gemini/OpenRouter key, start Local GPU (A1111 :7860), or use ↗ Gemini / ChatGPT', 'info');
          return;
        }
      }

      if (gemKey) {
        const parts = [{ text: cleanPrompt }];
        const interInput = [{ type: 'text', text: cleanPrompt }];
        allImgs.forEach(dUrl => {
          const [meta, b64] = dUrl.split(',');
          const mime = (meta?.match(/data:(.*?);/) || [])[1] || 'image/jpeg';
          if (b64) {
            parts.push({ inlineData: { mimeType: mime, data: b64 } });
            interInput.push({ type: 'image', mime_type: mime, data: b64 });
          }
        });
        for (const mName of ['gemini-nano-banana-2.1', 'gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image', 'gemini-2.5-flash-image']) {
          if (outSrc) break;
          try {
            const resp = await fetchWithTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${mName}:generateContent?key=${encodeURIComponent(gemKey)}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } })
            }, 75000);
            const data = await resp.json().catch(() => ({}));
            const imgPart = (data?.candidates?.[0]?.content?.parts || []).find(pt => pt.inlineData?.data);
            if (imgPart) { outSrc = `data:${imgPart.inlineData.mimeType || 'image/png'};base64,${imgPart.inlineData.data}`; break; }
            if (data?.error?.message) {
              lastErr = `${mName}: ${data.error.message.slice(0, 90)}`;
              if ((resp.status === 429 || resp.status === 403 || resp.status === 400) && noQuotaRe.test(data.error.message)) noFreeQuota = true;
            }
          } catch (e) { lastErr = e.message; }
        }
        if (!outSrc && !noFreeQuota) {
          try {
            const ir = await fetchWithTimeout('https://generativelanguage.googleapis.com/v1beta/interactions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'x-goog-api-key': gemKey },
              body: JSON.stringify({ model: 'gemini-nano-banana-2.1', input: interInput })
            }, 75000);
            const idata = await ir.json().catch(() => ({}));
            const outImg = idata?.output_image || idata?.interaction?.output_image;
            if (outImg?.data) outSrc = `data:${outImg.mime_type || 'image/png'};base64,${outImg.data}`;
          } catch (e) {}
        }
      }
      if (!outSrc && orKey) {
        try {
          const r = await fetchWithTimeout('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${orKey}`, 'HTTP-Referer': location.origin },
            body: JSON.stringify({ model: 'google/gemini-2.5-flash-image-preview', modalities: ['image', 'text'], messages: [{ role: 'user', content: cleanPrompt }] })
          }, 75000);
          const d = await r.json().catch(() => ({}));
          outSrc = d?.choices?.[0]?.message?.images?.[0]?.image_url?.url || '';
          if (!outSrc && (r.status === 402 || noQuotaRe.test(d?.error?.message || ''))) noFreeQuota = true;
          else if (!outSrc && d?.error?.message) lastErr = `OpenRouter: ${String(d.error.message).slice(0, 90)}`;
        } catch (e) { lastErr = e.message; }
      }
      if (!outSrc && (gemKey || orKey)) outSrc = await tryLocalGpu(); // PC GPU (A1111) as the last free option
      if (!outSrc && noFreeQuota) window.__ssiroImgApiNoQuota = true;

      if (outSrc) {
        state.thumbLab.generatedImages = { ...(state.thumbLab.generatedImages || {}), [vid]: outSrc };
        addLog('Thumbnail Lab', `Generated AI Thumbnail for Variant ${vid}`, 'emerald');
        showToast(`✅ Thumbnail ${vid} ready`);
        renderAll();
      } else {
        if (noFreeQuota) showToast('फ़्री API key से इमेज नहीं बनती (Google/OpenRouter इसके पैसे लेते हैं) — हरे ChatGPT बटन से भेजें, बनी थंबनेल अपने-आप स्लॉट में आएगी', 'info');
        else showToast(lastErr ? `Image API: ${lastErr} — ChatGPT बटन से भेजें` : 'Image generation unavailable — use ↗ Gemini / ChatGPT', 'info');
        pointToChatGpt();
      }
    }));
  });

  document.querySelectorAll('.use-gen-slot-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const vid = btn.getAttribute('data-use-gen');
      const idx = ['A', 'B', 'C'].indexOf(vid);
      const imgUrl = state.thumbLab.generatedImages?.[vid];
      if (idx >= 0 && imgUrl) {
        thumbPutSlot(idx, imgUrl);
        state.thumbLab.slotCodes = { ...(state.thumbLab.slotCodes || {}), [idx]: vid };
        state.thumbLab.arenaReview = null;
        showToast(`Variant ${vid} loaded into Test Arena Slot ${vid}!`);
        renderAll();
        thumbAfterLanding([idx]);
      }
    });
  });

  document.querySelectorAll('.copy-var-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const vr = state.thumbLab.variants.find(x => x.id === btn.getAttribute('data-copy-var'));
      if (vr && thumbSendOk(vr)) copyText(buildStrictPrompt(vr), `Variant ${vr.id} Pro Prompt copied!`);
    });
  });

  const openBridgeDispatchModal = (target, vr, fullP, imgsPromise) => {
    const label = target === 'gemini' ? 'Gemini' : 'ChatGPT';
    const targetUrl = target === 'gemini'
      ? 'https://gemini.google.com/app'
      : chatgptLinkFor(fullP);
    openModal(`Send to ${label}`, `
      <div class="space-y-3 text-xs">
        <div class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold">
          ✅ Prompt copied to clipboard.
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" id="bdCopyPromptBtn" class="px-3 py-1.5 rounded-xl bg-ink text-white font-bold text-[11px]">📋 Copy Prompt</button>
          <a href="${escapeHtml(targetUrl)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-crimson text-white font-bold text-[11px]">↗ Open ${label}</a>
          <button type="button" id="bdCopySheetImgBtn" class="px-3 py-1.5 rounded-xl bg-emeraldpro text-white font-bold text-[11px]">🖼️ Copy All Photos</button>
        </div>
        <div id="bdPhotosGrid" class="space-y-2">
          <div class="text-[11px] text-muted">⏳ Preparing reference photos...</div>
        </div>
        <details class="desk-only p-2 rounded-xl bg-[#F7F6F2] border border-warmborder text-[11px] text-muted">
          <summary class="cursor-pointer font-bold text-ink">Chrome Bridge Extension Setup</summary>
          <p class="mt-1 leading-relaxed">Open <code>chrome://extensions</code> → enable Developer Mode → click <strong>Load unpacked</strong> and select the <code>chrome-bridge-extension</code> folder to auto-attach prompts and photos inside ChatGPT and Gemini.</p>
        </details>
      </div>
    `);
    document.getElementById('bdCopyPromptBtn')?.addEventListener('click', () => copyText(fullP, 'Prompt copied!'));

    const renderImgsInModal = async () => {
      const imgs = await imgsPromise;
      sendToChromeBridgeExtension(target, fullP, [...imgs]);
      const grid = document.getElementById('bdPhotosGrid');
      const sheetBtn = document.getElementById('bdCopySheetImgBtn');
      if (sheetBtn) {
        sheetBtn.onclick = async () => {
          if (!imgs.length) { showToast('No photos attached yet', 'info'); return; }
          try {
            const c = document.createElement('canvas');
            c.width = Math.min(1600, imgs.length * 420); c.height = 420;
            const ctx = c.getContext('2d');
            ctx.fillStyle = '#111827'; ctx.fillRect(0, 0, c.width, c.height);
            const cellW = Math.floor(c.width / imgs.length);
            await Promise.all(imgs.map((dUrl, i) => new Promise(res => {
              const im = new Image();
              im.onload = () => {
                const sc = Math.min((cellW - 16) / im.width, 380 / im.height);
                ctx.drawImage(im, i * cellW + (cellW - im.width * sc) / 2, 20 + (380 - im.height * sc) / 2, im.width * sc, im.height * sc);
                res();
              };
              im.onerror = res; im.src = dUrl;
            })));
            const blob = await new Promise(res => c.toBlob(res, 'image/png'));
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            showToast(`✅ ${imgs.length} photos copied — Ctrl+V in ${label}`);
          } catch (e) {
            showToast('Clipboard blocked — copy individually', 'info');
          }
        };
      }
      if (!grid) return;
      if (!imgs.length) {
        grid.innerHTML = `<div class="text-[11px] text-muted">No photos attached</div>`;
        return;
      }
      grid.innerHTML = `
        <div class="text-[11px] font-bold text-ink">Attached photos (${imgs.length})</div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          ${imgs.map((dUrl, i) => `
            <div class="p-1.5 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-1">
              <img src="${escapeHtml(dUrl)}" class="w-full h-20 object-contain rounded-lg bg-zinc-900" />
              <div class="flex gap-1">
                <button type="button" data-bd-copy-img="${i}" class="flex-1 py-1 rounded bg-ink text-white text-[10px] font-bold">Copy</button>
                <a href="${escapeHtml(dUrl)}" download="ssiro_ref_${i + 1}.jpg" class="px-2 py-1 rounded bg-white border border-warmborder text-ink text-[10px] font-bold">⬇</a>
              </div>
            </div>
          `).join('')}
        </div>
      `;
      grid.querySelectorAll('[data-bd-copy-img]').forEach(cb => {
        cb.addEventListener('click', async () => {
          const dUrl = imgs[Number(cb.getAttribute('data-bd-copy-img'))];
          try {
            const img = new Image();
            await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = dUrl; });
            const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
            c.getContext('2d').drawImage(img, 0, 0);
            const blob = await new Promise(res => c.toBlob(res, 'image/png'));
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            showToast('Image copied! Paste (Ctrl+V) in ChatGPT/Gemini.');
          } catch (e) { showToast('Click ⬇ to save & drop into chat', 'info'); }
        });
      });
    };
    renderImgsInModal();
  };

  window.thumbAutoResend = async (idx) => {
    const tl = state.thumbLab;
    if (THUMB_RUN.busy) return false;
    const vr = (tl.variants || []).find(x => x.id === thumbSlotVariantId(tl, idx));
    if (!vr || thumbSendBlocked(vr)) return false;
    if ((await bridgeAlive()) !== true) return false;
    const fullP = buildStrictPrompt(vr);
    const imgs = await collectAttachedThumbImages(vr);
    sendToChromeBridgeExtension(tl.lastSendTarget || 'chatgpt', fullP, imgs.slice(0, 10), { returnImages: true, code: vr.id });
    return true;
  };
  document.querySelectorAll('.bridge-var-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const [target, vid] = btn.getAttribute('data-bridge-var').split(':');
      const vr = state.thumbLab.variants.find(x => x.id === vid);
      if (!vr) return;
      const label = target === 'gemini' ? 'Gemini' : 'ChatGPT';
      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (window.matchMedia?.('(pointer: coarse)').matches && window.innerWidth < 900);
      // v225: everything that needs the tap itself happens NOW, before any waiting: the full prompt goes to the clipboard
      // and on a PC the new tab is opened (a tab opened after a long photo download was blocked as a pop-up).
      let earlyP = '';
      try { earlyP = buildStrictPrompt(vr); navigator.clipboard?.writeText(earlyP).catch(() => {}); } catch (e) {}
      let win = null;
      if (!isMobile) { try { win = window.open('', '_blank'); if (win) { win.opener = null; try { win.document.title = `Opening ${label}…`; win.document.body.innerHTML = `<p style="font:16px sans-serif;padding:24px">Opening ${label}…</p>`; } catch (e) {} } } catch (e) { win = null; } }
      const go = (url) => { if (win && !win.closed) { try { win.location.href = url; return; } catch (e) {} } window.open(url, '_blank', 'noopener,noreferrer'); };
      if (!(await thumbSendReady(vr))) { try { win?.close(); } catch (e) {} return; }
      const fullP = buildStrictPrompt(vr);
      if (fullP !== earlyP) { try { navigator.clipboard?.writeText(fullP).catch(() => {}); } catch (e) {} }
      const tl = state.thumbLab;
      tl.lastSendTarget = target;
      if (tl.refine && tl.refine.topic === thumbTopicKey(tl) && (tl.refine.byVar?.[vr.id] || []).length) {
        const fi = [0, 1, 2].find(i => thumbSlotVariantId(tl, i) === vr.id && sanitizeImageUrl(tl.slots[i]));
        if (fi !== undefined) tl.refine.target = [fi];
      }
      // only pictures are sent: photos + the lettering card (which carries the font, colours and shadow in writing)
      const imgs = thumbSendDataUrls(tl, vr).map(x => x.d);

      // Check the extension really answers; a disconnected one used to swallow the prompt silently
      const alive = isMobile && document.documentElement.dataset.ssiroBridge !== '1' ? false : await bridgeAlive();
      let hasBridge = alive !== false;
      if (alive === false && document.documentElement.dataset.ssiroBridge === '1') {
        showToast('⚠️ Bridge extension का कनेक्शन टूटा — यह पेज एक बार Reload करें। अभी prompt कॉपी करके भेज रहा हूँ।', 'error');
      }

      if (isMobile && !hasBridge) {
        const pack = collectThumbSendPack(vr, buildStrictPrompt);
        let files = [];
        try { files = pack.items.map(([d, n]) => dataUrlToFile(d, n)); } catch (e) {}
        const shareData = files.length ? { files, text: pack.fullP, title: 'SSIRO Thumbnail' } : { text: pack.fullP, title: 'SSIRO Thumbnail' };
        if (navigator.share && (!navigator.canShare || navigator.canShare(shareData))) {
          try {
            await navigator.share(shareData);
            showToast(`✅ ${files.length} फ़ोटो भेजीं · पूरा prompt कॉपी है — ${label} में लंबा दबाकर Paste करें`);
            return;
          } catch (e) { if (e?.name === 'AbortError') return; }
        }
        // the tap's permission ran out while photos were downloading: one more tap on Share in the sheet sends them
        openMobileAiSendSheet(target, vr, buildStrictPrompt);
        return;
      }

      if (hasBridge) {
        const ok = await sendToChromeBridgeExtension(target, fullP, imgs, { returnImages: true, code: vr.id });
        if (!ok) {
          hasBridge = false;
          showToast(`⚠️ Bridge ने prompt नहीं लिया — prompt कॉपी है, ${label} में Ctrl+V करें। Extension को chrome://extensions में Reload करें।`, 'error');
        }
      }
      const targetUrl = target === 'gemini' ? 'https://gemini.google.com/app' : (hasBridge ? 'https://chatgpt.com/' : chatgptLinkFor(fullP));

      if (!hasBridge && imgs.length && navigator.clipboard?.write) {
        // no bridge on a PC: the prompt is in the box (or clipboard) and all photos go to the clipboard as one picture
        try {
          const c = document.createElement('canvas');
          c.width = Math.min(1600, imgs.length * 420); c.height = 420;
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#111827'; ctx.fillRect(0, 0, c.width, c.height);
          const cellW = Math.floor(c.width / imgs.length);
          await Promise.all(imgs.map((dUrl, i) => new Promise(res => {
            const im = new Image();
            im.onload = () => {
              const sc = Math.min((cellW - 16) / im.width, 380 / im.height);
              ctx.drawImage(im, i * cellW + (cellW - im.width * sc) / 2, 20 + (380 - im.height * sc) / 2, im.width * sc, im.height * sc);
              res();
            };
            im.onerror = res; im.src = dUrl;
          })));
          const blob = await new Promise(res => c.toBlob(res, 'image/png'));
          // v232: when the prompt rides in the link, the photos go to the clipboard; when the prompt is in the clipboard
          // (long prompt, or Gemini), the photos are saved as one picture to Downloads so neither overwrites the other
          if (blob && target === 'chatgpt' && targetUrl !== 'https://chatgpt.com/') await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          else if (blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `ssiro-photos-${vr.id}.png`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); window.__ssiroPhotosSaved = imgs.length; }
        } catch (e) {}
      }
      go(targetUrl);
      if (hasBridge) showToast(`✅ ${imgs.length} फ़ोटो + पूरा prompt ${label} को दिया — बनी थंबनेल अपने-आप स्लॉट में आएगी`);
      else if (window.__ssiroPhotosSaved) { showToast(`✅ पूरा prompt कॉपी (Ctrl+V) · ${window.__ssiroPhotosSaved} फ़ोटो Downloads में ssiro-photos-${vr.id}.png — ${label} में खींचकर डालें`); window.__ssiroPhotosSaved = 0; }
      else showToast(target === 'chatgpt' && targetUrl !== 'https://chatgpt.com/' ? `✅ Prompt ChatGPT में · ${imgs.length} फ़ोटो कॉपी — Ctrl+V करें` : `✅ पूरा prompt कॉपी — ${label} में Ctrl+V करें, फिर फ़ोटो जोड़ें`);
    });
  });

  // 3-Slot Test & Compare Arena events
  document.querySelectorAll('.sim-view-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.thumbLab.simView = btn.getAttribute('data-sim-view'); renderAll(); });
  });
  document.querySelectorAll('.pick-winner-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const i = Number(btn.getAttribute('data-pick-winner'));
      if (!sanitizeImageUrl((state.thumbLab.slots || [])[i])) { showToast('यह स्लॉट खाली है', 'info'); return; }
      state.thumbLab.winnerSlot = i; try { saveState(); } catch (e) {} renderAll();
    });
  });
  document.querySelectorAll('.slot-upload-input').forEach(inp => {
    inp.addEventListener('change', e => {
      const idx = Number(inp.getAttribute('data-slot-upload'));
      const f = e.target.files?.[0];
      if (!f) return;
      thumbSlotDataUrl(f).then(d => { thumbPutSlot(idx, d); state.thumbLab.arenaReview = null; try { saveState(); } catch (e) {} showToast(`Slot ${['A','B','C'][idx]} thumbnail loaded!`); renderAll(); if (idx > 0 || !state.thumbLab.handoffVideoId) thumbAfterLanding([idx], 4000); }).catch(err => showToast('Image load failed: ' + err.message, 'error'));
      inp.value = '';
    });
  });
  document.getElementById('thumbTextModeSel')?.addEventListener('change', (e) => {
    state.thumbLab.textMode = e.target.value; state.thumbLab.textModeSet = true;
    rebuildThumbVariantsIfReady(); // the prompt's HEADLINE part changes with this pick
    saveState(); renderAll();
    showToast(e.target.value === 'overlay' ? 'AI makes image without text — add real font after' : 'AI writes the headline');
  });
  document.querySelectorAll('.thumb-fb-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      toggleThumbFeedback(Number(btn.getAttribute('data-fb-slot')), btn.getAttribute('data-fb-tag'));
      saveState(); const y = window.scrollY; renderAll(); window.scrollTo(0, y);
    });
  });
  document.querySelectorAll('.undo-slot-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-undo-slot'));
      if (undoSlot(idx)) { state.thumbLab.arenaReview = null; saveState(); const y = window.scrollY; renderAll(); window.scrollTo(0, y); showToast(`Slot ${['A', 'B', 'C'][idx]}: previous version`); }
    });
  });
  document.querySelectorAll('.paste-slot-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const idx = Number(btn.getAttribute('data-paste-slot'));
      try {
        if (!navigator.clipboard || !navigator.clipboard.read) throw new Error('Direct clipboard API unavailable');
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find(t => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            const d = await thumbSlotDataUrl(blob);
            thumbPutSlot(idx, d);
            state.thumbLab.arenaReview = null;
            try { saveState(); } catch (e) {}
            showToast(`📋 Pasted into Slot ${['A', 'B', 'C'][idx]}`);
            renderAll();
            if (idx > 0 || !state.thumbLab.handoffVideoId) thumbAfterLanding([idx], 4000);
            return;
          }
        }
        showToast('No image in clipboard', 'info');
      } catch (err) {
        showToast('Press Ctrl+V or use + Attach', 'info');
      }
    });
  });
  const cmpBtn = document.getElementById('compareArenaVisionBtn');
  if (cmpBtn) cmpBtn.addEventListener('click', () => withButtonLoading(cmpBtn, 'AI Vision X-Ray Scanning...', async () => {
    document.querySelectorAll('.arena-xray-overlay').forEach(el => el.classList.remove('hidden'));
    const rev = await compareArenaThumbnailsWithVision((msg) => {
      const stEl = document.getElementById('thumbArenaReviewStatus');
      if (stEl) { stEl.classList.remove('hidden'); stEl.textContent = `🔬 ${msg}`; }
    });
    document.querySelectorAll('.arena-xray-overlay').forEach(el => el.classList.add('hidden'));
    if (rev) {
      addLog('Thumbnail Arena', `Vision Review picked Slot ${['A', 'B', 'C'][rev.winnerSlot]} (${rev.providerUsed})`, 'emerald');
      showToast(`🏆 Review ready — best: Slot ${['A', 'B', 'C'][rev.winnerSlot]}`);
      renderAll();
    }
  }));
  document.getElementById('thumbExportFmt')?.addEventListener('change', (e) => { state.thumbLab.exportFmt = e.target.value; saveState(); });
  document.getElementById('thumbExportBtn')?.addEventListener('click', async () => {
    const tl = state.thumbLab, w = Number.isInteger(tl.winnerSlot) ? tl.winnerSlot : 0;
    try { await exportThumbSlot(w, tl.exportFmt || 'jpg'); } catch (e) { showToast('Export failed: ' + e.message, 'error'); }
  });
  const pushWinBtn = document.getElementById('pushWinnerThumbBtn');
  if (pushWinBtn) pushWinBtn.addEventListener('click', () => withButtonLoading(pushWinBtn, 'Uploading to YouTube...', async () => {
    const idx = state.thumbLab.winnerSlot;
    if (!Number.isInteger(idx)) { showToast('पहले 🏆 से विजेता थंबनेल चुनें या Review चलाएँ', 'error'); return; }
    const slotLetter = ['A', 'B', 'C'][idx];
    const dataUrl = sanitizeImageUrl(state.thumbLab.slots[idx]);
    if (!dataUrl) { showToast(`First upload an image into Slot ${slotLetter}!`, 'error'); return; }
    const v = typeof thumbPushTarget === 'function' ? thumbPushTarget() : null;
    if (!v) { showToast('यह थंबनेल नए टॉपिक का है — किसी वीडियो पर लगाने के लिए ऊपर "Video" मोड में वह वीडियो चुनें।', 'info'); return; }
    if (!state.oauth.connected || !state.oauth.accessToken || !v.id || v.id.startsWith('custom') || v.id.startsWith('vid_') || v.id.startsWith('studio_')) {
      addLog('Thumbnail Lab', `Locked Slot ${slotLetter} locally (connect OAuth & select synced video to push live).`, 'amber');
      showToast(`Slot ${slotLetter} locked — log in to push`, 'info');
      return;
    }
    try {
      const blob = await ytThumbBlob(dataUrl);
      const res = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(v.id)}&uploadType=media`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${state.oauth.accessToken}`, 'Content-Type': blob.type || 'image/png' },
        body: blob
      });
      if (res.status === 401) {
        state.oauth.connected = false; state.oauth.accessToken = ''; saveState();
        throw new Error('OAuth token expired (401) — reconnect Google Auth');
      }
      if (!res.ok) throw new Error(`Thumbnails API ${res.status}`);
      v.thumbUrl = lightThumbUrl({ ...v, thumbUrl: dataUrl });
      SSIRO_THUMB_MEM[v.id] = dataUrl; // Fix reads this to match the SEO to it
      rescanThumbAfterUpload(v, dataUrl);
      const existingRec = state.fixHistory?.[v.id];
      const seoAlreadyOk = existingRec?.seoFixed || auditSeoMetadata(v.title, v.description, v.tags).overall >= 68;
      recordVideoFixInHistory(v, 'Thumbnail', null, { liveVerified: true, thumbFixed: true, seoFixed: seoAlreadyOk, allFixed: seoAlreadyOk });
      v.applied = true;
      v.status = 'healthy';
      v.lastEditedAt = new Date().toISOString();
      saveState();
      v.thumbUrl = lightThumbUrl(v);
      state.thumbLab.doneAt = Date.now();
      addLog('Thumbnail Lab', `Pushed Slot ${slotLetter} live to YouTube (${v.id})!`, 'emerald');
      waNotifyChange(`🖼 Thumbnail ${slotLetter} pushed live\n🎬 ${String(v.title || '').slice(0, 90)}`);
      showToast(`✅ Slot ${slotLetter} live — 14-day tracking`);
    } catch (err) {
      showToast(`Thumbnail upload failed: ${err.message}`, 'error');
    }
  }));

  // Radar events
  // Trend Reader + Competitor Watch events
  const radarIn = document.getElementById('radarNicheInput');
  if (radarIn) radarIn.addEventListener('input', e => { state.radarQuery = e.target.value; });
  const runRad = document.getElementById('runRadarBtn');
  if (runRad) runRad.addEventListener('click', () => withButtonLoading(runRad, rdT('स्कैन हो रहा है…', 'Scanning…'), async () => {
    try {
      const out = await scanNicheTrends((radarIn?.value || state.radarQuery || '').trim() || MY_NICHE_DEFAULT);
      saveState(); renderAll();
      showToast(rdT(`${out.count} विषय तैयार (${out.refs} ट्रेंड वीडियो से)`, `${out.count} topics ready (from ${out.refs} trend videos)`));
    } catch (e) { showToast(String(e.message || e).slice(0, 160), 'error'); }
  }));
  const compCard = document.getElementById('compRadarCard');
  const compCompactBar = document.getElementById('compCompactBar');
  if (window.__compScrollHandler) {
    window.removeEventListener('scroll', window.__compScrollHandler);
    window.__compScrollHandler = null;
  }
  if (compCard) {
    const hdrEl = document.querySelector('header');
    if (hdrEl) document.documentElement.style.setProperty('--ssiro-hdr-h', `${hdrEl.offsetHeight + 4}px`);
    let lastY = window.scrollY || 0;
    let lockUntil = 0;
    const setCollapsed = (collapsed) => {
      if (compCard.classList.contains('is-collapsed') === collapsed) return;
      lockUntil = Date.now() + 300;
      compCard.classList.toggle('is-collapsed', collapsed);
    };
    compCompactBar?.addEventListener('click', () => setCollapsed(false));
    window.__compScrollHandler = () => {
      if (window.innerWidth < 640) return;
      if (!document.body.contains(compCard)) return;
      const y = window.scrollY || 0;
      const delta = y - lastY;
      lastY = y;
      if (Date.now() < lockUntil) return;
      if (y > 100 && delta > 6) setCollapsed(true);
      else if (y <= 40 || delta < -14) setCollapsed(false);
    };
    window.addEventListener('scroll', window.__compScrollHandler, { passive: true });
  }
  const compAdd = document.getElementById('compAddBtn');
  if (compAdd) compAdd.addEventListener('click', () => withButtonLoading(compAdd, '...', async () => {
    try {
      state.competitors = state.competitors || [];
      if (state.competitors.length >= 8) { showToast('Max 8 competitors', 'error'); return; }
      const ch = await resolveCompetitorChannel(document.getElementById('compAddInput')?.value);
      if (state.competitors.some(c => c.id === ch.id)) { showToast('Already added', 'info'); return; }
      state.competitors.push(ch);
      saveState(); renderAll();
      showToast(`${ch.title} added`);
    } catch (e) { showToast(e.message, 'error'); }
  }));
  document.querySelectorAll('.comp-del-btn').forEach(btn => btn.addEventListener('click', () => {
    const id = btn.getAttribute('data-comp-del');
    state.competitors = (state.competitors || []).filter(c => c.id !== id);
    state.compVideos = (state.compVideos || []).filter(v => v.channelId !== id);
    saveState(); renderAll();
  }));
  const compList = document.getElementById('compListBtn');
  if (compList) compList.addEventListener('click', () => { COMP_UI.list = !COMP_UI.list; renderAll(); });
  const compManage = document.getElementById('compManageBtn');
  if (compManage) compManage.addEventListener('click', () => { COMP_UI.manage = !COMP_UI.manage; renderAll(); });
  const compStrip = document.getElementById('compStrip'), compBar = document.getElementById('compStripBar');
  if (compStrip && compBar) {
    const upd = () => { const max = compStrip.scrollWidth - compStrip.clientWidth; compBar.style.transform = `translateX(${max > 0 ? (compStrip.scrollLeft / max) * 100 : 0}%)`; compBar.style.width = max > 0 ? '50%' : '100%'; };
    compStrip.addEventListener('scroll', upd, { passive: true }); upd();
  }
  const scanComp = document.getElementById('scanCompBtn');
  if (scanComp) scanComp.addEventListener('click', () => withButtonLoading(scanComp, 'Reading…', async () => {
    await scanCompetitors();
    saveState(); renderAll();
    showToast(`${(state.compVideos || []).length} videos found`);
  }));
  const findVideoById = (id) => (state.compVideos || []).find(v => v.id === id)
    || (() => { const r = (state.radarResults || []).find(it => it.ref?.id === id)?.ref; return r ? { ...r } : null; })();
  const openCompVideoModal = (v) => {
    if (!v) return;
    const x = state.videoXray?.[v.id];
    openModal(v.channel || 'Competitor Video', `
      <div class="space-y-4">
        <div class="relative aspect-video w-full rounded-2xl overflow-hidden bg-black border border-warmborder shadow-sm">
          ${ytThumbImg(v.id, v.thumb, { lazy: false, cls: 'w-full h-full object-cover' })}
          ${v.duration && v.duration !== '0:00' ? `<span class="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/85 text-white text-[11px] font-bold">${escapeHtml(v.duration)}</span>` : ''}
        </div>
        <div class="space-y-2">
          <h3 class="text-sm sm:text-base font-bold text-ink leading-snug">${escapeHtml(v.title)}</h3>
          <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span class="px-2.5 py-0.5 rounded-full bg-[#F7F6F2] border border-warmborder font-semibold text-ink">${escapeHtml(v.channel || 'Channel')}</span>
            <span class="px-2.5 py-0.5 rounded-full bg-[#F7F6F2] border border-warmborder text-muted">${fmtCount(v.views)} views</span>
            <span class="px-2.5 py-0.5 rounded-full bg-[#F7F6F2] border border-warmborder text-muted">${v.ageDays}d ago</span>
            ${v.isViral ? `<span class="px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-crimson font-bold">🔥 ${v.outlier}x Viral</span>` : ''}
            ${v.isRecent ? `<span class="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold">🆕 Recent</span>` : ''}
          </div>
        </div>
        <div class="doc-acts is-two">
          <button type="button" id="modalCompXrayBtn" class="doc-act ${x ? 'is-done' : 'is-primary'}"><i data-lucide="${x ? 'check-circle-2' : 'sparkles'}"></i><span>${x ? 'X-Ray Ready' : 'AI X-Ray'}</span></button>
          <a href="${escapeHtml(ytOpenUrl(v.id))}" target="_blank" rel="noopener noreferrer" class="doc-act"><i data-lucide="external-link"></i><span>${ytOpenLabel(v.id)}</span></a>
        </div>
        ${x ? `<div class="pt-3 border-t border-warmborder">${renderXrayHtml(v, x)}</div>` : ''}
      </div>
    `);
    document.querySelector('.xray-to-script-btn')?.addEventListener('click', () => {
      const first = (x?.replyAngles || [])[0] || {};
      state.scriptBp = { ...(state.scriptBp || {}), topic: first.titleHindi || v.title, format: 'reply', minutes: 10, refVideoId: v.id, refTitle: v.title, refChannel: v.channel, guide: null };
      state.activeTab = 'script';
      closeModal?.();
      saveState(); renderAll();
    });
    const xBtn = document.getElementById('modalCompXrayBtn');
    if (xBtn) xBtn.addEventListener('click', () => withButtonLoading(xBtn, 'Analyzing…', async () => {
      let xr = state.videoXray?.[v.id];
      if (!xr) {
        showToast('Analyzing video…', 'info');
        xr = await xrayVideo(v);
        if (!xr) { showToast('X-Ray failed — check Gemini key', 'error'); return; }
        state.videoXray = { ...(state.videoXray || {}), [v.id]: xr };
        saveState();
      }
      openCompVideoModal(v);
    }));
  };
  document.querySelectorAll('.comp-vid-thumb-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const v = findVideoById(btn.getAttribute('data-comp-vid-modal'));
      openCompVideoModal(v);
    });
  });
  document.querySelectorAll('.xray-btn').forEach(btn => btn.addEventListener('click', () => withButtonLoading(btn, 'Analyzing…', async () => {
    const id = btn.getAttribute('data-xray-vid');
    const v = findVideoById(id);
    if (!v) return;
    let x = state.videoXray?.[id];
    if (!x) {
      showToast('Analyzing video…', 'info');
      x = await xrayVideo(v);
      if (!x) { showToast('X-Ray failed — check Gemini key', 'error'); return; }
      state.videoXray = { ...(state.videoXray || {}), [id]: x };
      saveState();
    }
    openModal(`🔍 X-Ray: ${String(v.title).slice(0, 60)}`, renderXrayHtml(v, x));
    document.querySelector('.xray-to-script-btn')?.addEventListener('click', () => {
      const first = (x.replyAngles || [])[0] || {};
      state.scriptBp = { ...(state.scriptBp || {}), topic: first.titleHindi || v.title, format: 'reply', minutes: 10, refVideoId: v.id, refTitle: v.title, refChannel: v.channel, guide: null };
      state.activeTab = 'script';
      closeModal?.();
      saveState(); renderAll();
    });
    renderAll();
  })));
  document.querySelectorAll('.idea-script-btn').forEach(btn => btn.addEventListener('click', () => {
    const it = (state.radarResults || [])[Number(btn.getAttribute('data-idea-script'))];
    if (!it) return;
    const fmt = (typeof SCRIPT_FORMATS !== 'undefined' && SCRIPT_FORMATS[it.format]) ? it.format : (it.kind === 'reply' ? 'reply' : (state.scriptBp?.format || 'documentary'));
    const isReply = it.kind === 'reply' && it.ref;
    state.scriptBp = { ...(state.scriptBp || {}), topic: it.topic, format: fmt, minutes: (SCRIPT_FORMATS[fmt] || {}).min || 10, angle: [it.angle, it.evidence ? `प्रमाण: ${it.evidence}` : ''].filter(Boolean).join('\n'), refVideoId: isReply ? it.ref.id : null, refTitle: isReply ? it.ref.title : '', refChannel: isReply ? it.ref.channel : '', guide: null, guideErr: '' };
    state.scriptTopic = it.topic;
    state.activeTab = 'script';
    saveState(); renderAll();
    showToast(rdT('Script Architect में भेजा — "स्क्रिप्ट ढाँचा बनाएँ" दबाएँ', 'Sent to Script Architect — press "Build script structure"'));
  }));

  // Script Architect events → bindScriptViewEvents() in js/07-views-studio.js
  if (typeof bindScriptViewEvents === 'function') bindScriptViewEvents();

  // Comment Monitor (live feed, tabs, replies, auto-reply settings)
  if (state.activeTab === 'comments' && typeof bindCommentsViewEvents === 'function') bindCommentsViewEvents();

  // SSIRO Smart Live Moderator & Voice-Linked Bot handlers
  const smBotIn = document.getElementById('smBotNameIn');
  if (smBotIn) smBotIn.addEventListener('input', e => { state.ssiroSmart.botName = e.target.value; });
  const smLiveIn = document.getElementById('smLiveVideoIn');
  if (smLiveIn) smLiveIn.addEventListener('input', e => { state.ssiroSmart.liveVideoInput = e.target.value; });
  document.getElementById('smPromoIn')?.addEventListener('input', e => { state.ssiroSmart.promoText = e.target.value; saveState(); });
  document.getElementById('smEndNowBtn')?.addEventListener('click', smEndNow);
  document.getElementById('smBudgetSel')?.addEventListener('change', e => { state.ssiroSmart.quotaBudget = Number(e.target.value); saveState(); });
  document.getElementById('smAutoEndSel')?.addEventListener('change', e => { state.ssiroSmart.autoEndMins = Number(e.target.value); saveState(); });
  document.getElementById('smQuickIn')?.addEventListener('input', e => { state.ssiroSmart.quickText = e.target.value; saveState(); });
  const smBanCb = document.getElementById('smAutoBanCb');
  if (smBanCb) smBanCb.addEventListener('change', e => { state.ssiroSmart.autoBanOnRepeat = e.target.checked; });
  const smVoiceCb = document.getElementById('smVoiceListenCb');
  if (smVoiceCb) smVoiceCb.addEventListener('change', e => { state.ssiroSmart.voiceListen = e.target.checked; saveState(); });

  const smConnBtn = document.getElementById('smConnectBotBtn');
  if (smConnBtn) smConnBtn.addEventListener('click', () => {
    const cid = (state.oauth.clientId || '').trim();
    if (!cid) { showToast('पहले मुख्य Google login करें', 'error'); return; }
    if (!window.google?.accounts?.oauth2) { showToast('Google Sign-In loading...', 'info'); return; }
    if (state.oauth.clientSecret) { smBotCodeLogin(cid); return; }
    const cl = google.accounts.oauth2.initTokenClient({
      client_id: cid,
      scope: 'https://www.googleapis.com/auth/youtube.force-ssl',
      prompt: 'select_account consent',
      callback: (resp) => {
        if (resp?.access_token) {
          state.ssiroSmart.botToken = resp.access_token;
          state.ssiroSmart.botTokenExp = Date.now() + Math.max(300, Number(resp.expires_in) || 3500) * 1000;
          showToast('Moderator Bot OAuth Connected!');
          renderAll();
        }
      }
    });
    cl.requestAccessToken();
  });

  // Permanent bot login (code flow + refresh token) when a Client Secret is saved.
  function smBotCodeLogin(cid, retried = false) {
    const cl = google.accounts.oauth2.initCodeClient({
      client_id: cid, scope: 'https://www.googleapis.com/auth/youtube.force-ssl', ux_mode: 'popup', select_account: true,
      error_callback: (err) => { if (err?.type === 'popup_failed_to_open') showToast('Popup blocked — tap Bot Login again', 'error'); },
      callback: async (resp) => {
        if (!resp?.code) { showToast('Bot sign-in cancelled', 'error'); return; }
        try {
          const r = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ code: resp.code, client_id: cid, client_secret: state.oauth.clientSecret, redirect_uri: 'postmessage', grant_type: 'authorization_code' })
          });
          const j = await r.json();
          if (!r.ok || !j.access_token) throw new Error(j.error_description || j.error || r.status);
          if (!j.refresh_token && !retried) { // no fresh consent: drop the old grant and ask once more
            let botCh = '';
            try { const cr = await __origFetch('https://www.googleapis.com/youtube/v3/channels?part=id&mine=true', { headers: { Authorization: `Bearer ${j.access_token}` } }); botCh = (await cr.json())?.items?.[0]?.id || ''; } catch (e) {}
            // Never revoke the channel owner's own grant (that would sign the main account out).
            if (botCh && botCh !== state.selectedChannel) {
              try { google.accounts.oauth2.revoke(j.access_token, () => smBotCodeLogin(cid, true)); return; } catch (e) {}
            }
          }
          const sm = state.ssiroSmart;
          sm.botToken = j.access_token;
          sm.botTokenExp = Date.now() + Math.max(300, Number(j.expires_in) || 3500) * 1000;
          sm.botSetUpAt = sm.botSetUpAt || Date.now();
          if (j.refresh_token) sm.botRefreshToken = j.refresh_token;
          saveState();
          showToast(sm.botRefreshToken ? '✅ Moderator bot signed in permanently' : 'Moderator bot connected');
          renderAll();
        } catch (e) { showToast(`❌ Bot login: ${e.message || e}`, 'error'); }
      }
    });
    cl.requestCode();
  }

  const smDetectBtn = document.getElementById('smDetectLiveBtn');
  if (smDetectBtn) smDetectBtn.addEventListener('click', () => withButtonLoading(smDetectBtn, 'Checking...', async () => {
    const tok = state.oauth.accessToken || state.ssiroSmart.botToken;
    if (!tok) { showToast('Connect OAuth first!', 'error'); return; }
    try {
      let b = null;
      const manualId = (state.ssiroSmart.liveVideoInput || '').trim();
      const vidMatch = manualId.match(/(?:v=|youtu\.be\/|live\/)([A-Za-z0-9_-]{11})/) || (manualId.length === 11 ? [null, manualId] : null);
      if (vidMatch && vidMatch[1]) {
        const vr = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails,snippet&id=${encodeURIComponent(vidMatch[1])}`, {
          headers: { 'Authorization': `Bearer ${tok}` }
        });
        if (!vr.ok) throw new Error(`YouTube ${vr.status}${vr.status === 401 ? ' — login expired, reconnect' : ''}`);
        const vd = await vr.json();
        const item = vd.items?.[0];
        if (item?.liveStreamingDetails?.activeLiveChatId) {
          b = { id: item.id, snippet: { title: item.snippet?.title || 'Live', liveChatId: item.liveStreamingDetails.activeLiveChatId } };
        }
      } else {
        const res = await fetch('https://www.googleapis.com/youtube/v3/liveBroadcasts?part=snippet&broadcastStatus=active&mine=true', {
          headers: { 'Authorization': `Bearer ${tok}` }
        });
        if (!res.ok) throw new Error(`YouTube ${res.status}${res.status === 401 ? ' — login expired, reconnect' : ''}`);
        const d = await res.json();
        b = d.items?.[0];
      }
      if (b?.snippet?.liveChatId) {
        state.ssiroSmart.liveChatId = b.snippet.liveChatId;
        state.ssiroSmart.liveVideoInput = b.id;
        state.ssiroSmart.nextPageToken = '';
        showToast(`Active Live Found: ${b.snippet.title}`);
        renderAll();
      } else {
        showToast('No live stream found', 'info');
      }
    } catch (e) { showToast(`Detect error: ${e.message}`, 'error'); }
  }));

  document.getElementById('smPollNowBtn')?.addEventListener('click', (e) => withButtonLoading(e.currentTarget, '...', () => smPollOnce().catch(err => showToast(err.message, 'error'))));
  const smTestBtn = document.getElementById('smTestReplyBtn');
  if (smTestBtn) smTestBtn.addEventListener('click', () => withButtonLoading(smTestBtn, '...', async () => {
    const txt = (document.getElementById('smTestCommentIn')?.value || '').trim();
    if (!txt) return;
    await smProcessMessage('ViewerTest', txt, null, { test: true });
    smRerender();
  }));
  document.querySelectorAll('.sm-mode-btn').forEach(b => b.addEventListener('click', () => { state.ssiroSmart.mode = b.getAttribute('data-sm-mode'); saveState(); smRerender(); }));
  document.getElementById('smClearPendingBtn')?.addEventListener('click', () => { state.ssiroSmart.pending = []; smRerender(); });
  document.querySelectorAll('.sm-skip-btn').forEach(b => b.addEventListener('click', () => { const id = b.getAttribute('data-sm-skip'); state.ssiroSmart.pending = (state.ssiroSmart.pending || []).filter(x => x.id !== id); smRerender(); }));
  document.querySelectorAll('.sm-ok-btn').forEach(b => b.addEventListener('click', () => withButtonLoading(b, '...', async () => {
    const sm = state.ssiroSmart; const id = b.getAttribute('data-sm-ok');
    const pd = (sm.pending || []).find(x => x.id === id); if (!pd) return;
    const text = (document.querySelector(`[data-sm-edit="${id}"]`)?.value || pd.reply).trim();
    if (pd.test) { sm.pending = sm.pending.filter(x => x.id !== id); showToast('यह टेस्ट जवाब था, लाइव में नहीं भेजा', 'info'); smRerender(); return; } // v232
    const ok = pd.kind === 'ban' ? await smTimeout(pd.channelId) : await smPostChat(text);
    if (!ok) { showToast('Not sent — is the live on?', 'error'); return; }
    sm.pending = sm.pending.filter(x => x.id !== id);
    sm.modLogs = [{ viewer: pd.viewer, comment: pd.comment, reply: pd.kind === 'ban' ? '⏱ timeout' : text, kind: pd.kind }, ...(sm.modLogs || [])].slice(0, 60);
    smRerender();
  })));

  document.getElementById('smToggleRunBtn')?.addEventListener('click', () => { if (state.ssiroSmart.running) { smStop(); showToast('Live assistant stopped'); } else smStart(); });

  // Repurpose / Shorts & Social events (Daily Freshness + Tone + Posted Checklist + Per-Card Regen)
  if (state.activeTab === 'repurpose' && v) {
    const todayK = ssiroLocalYmd();
    const repCur = state.repurposeResult;
    const autoKey = `${todayK}|${v.id}|${state.repurposeMode || 'video_promo'}|${state.repurposeTone || 'heartfelt'}`;
    // v232: a day's template (AI was busy) is tried again with AI after 30 minutes
    const repTpl = repCur && /Template/i.test(String(repCur.providerUsed || ''));
    const retryTpl = repTpl && Date.now() - (window.__autoRepTriedAt?.[autoKey] || 0) > 30 * 60000;
    if ((!repCur || repCur.dateKey !== todayK || repCur.videoId !== v.id || (repCur.mode || 'video_promo') !== (state.repurposeMode || 'video_promo') || retryTpl) && !state.repurposeLoading && (window.__autoRepDoneKey !== autoKey || retryTpl) && getActiveProviders().length > 0) {
      window.__autoRepDoneKey = autoKey;
      window.__autoRepTriedAt = { ...(window.__autoRepTriedAt || {}), [autoKey]: Date.now() };
      setTimeout(() => runDailyRepurposeGeneration(v, state.repurposeMode || 'video_promo', true, { tone: state.repurposeTone || 'heartfelt', focusNote: state.repurposeFocus || '' }), 40);
    }
  }
  // v232: switching Promo/Poll/Fact or the tone keeps each version (AI-written or edited by him) for today;
  // a version not made yet is written by AI (the template shows only when no AI is set up)
  const repKey = () => `${ssiroLocalYmd()}|${v.id}|${state.repurposeMode || 'video_promo'}|${state.repurposeTone || 'heartfelt'}`;
  const repStash = () => { const r = state.repurposeResult; if (r && r.videoId === v.id) { window.__repCache = { ...(window.__repCache || {}), [repKey()]: r }; } };
  const repUnstash = () => {
    const hit = window.__repCache?.[repKey()];
    if (hit) { state.repurposeResult = hit; return; }
    const mode = state.repurposeMode || 'video_promo', tone = state.repurposeTone || 'heartfelt', focusNote = state.repurposeFocus || '';
    state.repurposeResult = getActiveProviders().length > 0 ? null : normalizeRepurposeResult(buildDailyRepurposeFallback(v, mode, tone, focusNote), v, mode, tone, focusNote);
  };
  const ensureMutableRep = () => {
    const mode = state.repurposeMode || 'video_promo';
    const tone = state.repurposeTone || 'heartfelt';
    const focusNote = state.repurposeFocus || '';
    state.repurposeResult = normalizeRepurposeResult(state.repurposeResult, v, mode, tone, focusNote);
    return state.repurposeResult;
  };
  const setRepPosted = (cardKey, val = true) => {
    const todayK = ssiroLocalYmd();
    if (!state.repurposePosted) state.repurposePosted = {};
    if (!state.repurposePosted[todayK]) state.repurposePosted[todayK] = {};
    state.repurposePosted[todayK][cardKey] = val;
    saveState();
  };
  document.getElementById('repVideoPicker')?.addEventListener('change', e => {
    state.selectedVideoId = e.target.value;
    window.__autoRepDoneKey = '';
    renderAll();
  });
  document.querySelectorAll('.rep-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      repStash();
      state.repurposeMode = btn.getAttribute('data-rep-mode') || 'video_promo';
      repUnstash();
      window.__autoRepDoneKey = '';
      saveState();
      renderAll();
    });
  });
  document.querySelectorAll('.rep-tone-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      repStash();
      state.repurposeTone = btn.getAttribute('data-rep-tone') || 'heartfelt';
      repUnstash();
      window.__autoRepDoneKey = '';
      saveState();
      renderAll();
    });
  });
  const repFocusEl = document.getElementById('repFocusIn');
  if (repFocusEl) {
    repFocusEl.addEventListener('input', e => {
      state.repurposeFocus = e.target.value;
      saveState();
    });
    repFocusEl.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('regenRepurposeBtn')?.click();
      }
    });
  }
  document.querySelectorAll('.rep-posted-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const k = btn.getAttribute('data-rep-posted');
      const todayK = ssiroLocalYmd();
      const cur = !!(state.repurposePosted?.[todayK]?.[k]);
      setRepPosted(k, !cur);
      renderAll();
    });
  });
  document.querySelectorAll('.rep-card-refresh-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const k = btn.getAttribute('data-rep-refresh');
      if (!k || state.repurposeCardLoading) return;
      const out = await runDailyRepurposeGeneration(v, state.repurposeMode || 'video_promo', false, {
        tone: state.repurposeTone || 'heartfelt',
        focusNote: state.repurposeFocus || '',
        targetCard: k
      });
      if (out) showToast(`Refreshed ${k.toUpperCase()} (${out.tone}) via ${out.providerUsed}`, 'success');
      renderAll();
    });
  });
  const autoGrowRepBoxes = () => {
    document.querySelectorAll('.rep-autogrow').forEach(ta => {
      if (ta.offsetParent === null) return;
      ta.style.height = 'auto';
      ta.style.height = `${Math.max(58, ta.scrollHeight)}px`;
    });
  };
  if (state.activeTab === 'repurpose') setTimeout(autoGrowRepBoxes, 15);
  document.querySelectorAll('.rep-toggle-hdr').forEach(hdr => {
    hdr.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      const k = hdr.getAttribute('data-rep-toggle');
      if (!state.repurposeToggles) state.repurposeToggles = { yt: false, broadcast: false, social: false, x: false };
      state.repurposeToggles[k] = !state.repurposeToggles[k];
      renderAll();
    });
  });
  const syncRepPreviewLink = (slotKey, text, fallback) => {
    const a = document.querySelector(`[data-rep-preview-link="${slotKey}"]`);
    if (!a) return;
    const href = extractFirstPostUrl(text, fallback);
    a.href = href;
    a.textContent = `🔗 ${href}`;
  };
  document.getElementById('copyRepVidUrlBtn')?.addEventListener('click', () => {
    copyText(getRepurposeVideoUrl(v), 'Clickable video link copied!');
  });
  document.getElementById('repPollIn')?.addEventListener('input', e => { ensureMutableRep().communityPoll = e.target.value; syncRepPreviewLink('poll', e.target.value, getRepurposeVideoUrl(v)); autoGrowRepBoxes(); saveState(); });
  document.getElementById('repPostIn')?.addEventListener('input', e => { ensureMutableRep().communityPost = e.target.value; syncRepPreviewLink('post', e.target.value, getRepurposeVideoUrl(v)); autoGrowRepBoxes(); saveState(); });
  document.getElementById('repBroadcastIn')?.addEventListener('input', e => { ensureMutableRep().broadcastPost = e.target.value; syncRepPreviewLink('broadcast', e.target.value, getRepurposeVideoUrl(v)); autoGrowRepBoxes(); saveState(); });
  document.getElementById('repIgFbIn')?.addEventListener('input', e => { ensureMutableRep().igFbCaption = e.target.value; syncRepPreviewLink('social', e.target.value, getRepurposeVideoUrl(v)); autoGrowRepBoxes(); saveState(); });

  document.querySelectorAll('.rep-tweet-in').forEach(ta => {
    ta.addEventListener('input', () => {
      const idx = Number(ta.getAttribute('data-tw-input'));
      const repObj = ensureMutableRep();
      repObj.xTweets[idx] = ta.value;
      const cntEl = document.querySelector(`[data-tw-count="${idx}"]`);
      if (cntEl) {
        cntEl.textContent = `${ta.value.length}/280`;
        cntEl.className = `${ta.value.length > 280 ? 'text-crimson' : 'text-emerald-700'} font-mono`;
      }
      syncRepPreviewLink(`tw_${idx}`, ta.value, getRepurposeShortUrl(v));
      autoGrowRepBoxes();
      saveState();
    });
  });
  document.querySelectorAll('.copy-field-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const repObj = ensureMutableRep();
      const fld = btn.getAttribute('data-copy-field');
      const vidUrl = getRepurposeVideoUrl(v);
      const cleanTxt = ensureClickablePostUrl(repObj[fld] || '', vidUrl, { requireUrl: true });
      copyText(cleanTxt, 'Post with clickable link copied!');
    });
  });
  document.querySelectorAll('.copy-tw-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(btn.getAttribute('data-copy-tw'));
      const repObj = ensureMutableRep();
      const shortUrl = getRepurposeShortUrl(v);
      const rawTw = repObj.xTweets[idx] || '';
      const cleanTw = idx === repObj.xTweets.length - 1 || /https?:\/\/\S+/i.test(rawTw)
        ? ensureClickablePostUrl(rawTw, shortUrl, { requireUrl: true, maxLen: 278 })
        : rawTw;
      copyText(cleanTw, `Tweet #${idx + 1} copied!`);
    });
  });
  document.querySelectorAll('.post-tw-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(btn.getAttribute('data-post-tw'));
      const repObj = ensureMutableRep();
      const shortUrl = getRepurposeShortUrl(v);
      const rawTw = repObj.xTweets[idx] || '';
      const hasUrl = /https?:\/\/\S+/i.test(rawTw);
      const txt = hasUrl ? ensureClickablePostUrl(rawTw, shortUrl, { requireUrl: true, maxLen: 278 }) : rawTw;
      copyText(hasUrl ? txt : `${txt}\n${shortUrl}`, `Tweet #${idx + 1} copied & opening X!`);
      setRepPosted('x', true);
      const xIntent = hasUrl
        ? `https://twitter.com/intent/tweet?text=${encodeURIComponent(txt)}`
        : `https://twitter.com/intent/tweet?text=${encodeURIComponent(txt)}&url=${encodeURIComponent(shortUrl)}`;
      window.open(xIntent, '_blank', 'noopener,noreferrer');
      renderAll();
    });
  });
  document.getElementById('copyFullXThreadBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const repObj = ensureMutableRep();
    const shortUrl = getRepurposeShortUrl(v);
    const cleanTweets = repObj.xTweets.map((t, i, a) => i === a.length - 1 ? ensureClickablePostUrl(t, shortUrl, { requireUrl: true, maxLen: 278 }) : t);
    copyText(cleanTweets.join('\n\n---\n\n'), `All ${cleanTweets.length} Tweets copied!`);
  });
  document.querySelectorAll('.social-launch-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = btn.getAttribute('data-social-launch');
      const repObj = ensureMutableRep();
      const vidUrl = getRepurposeVideoUrl(v);
      const chId = state.selectedChannel && String(state.selectedChannel).startsWith('UC') ? state.selectedChannel : '';
      const ytCommUrl = chId ? `https://www.youtube.com/channel/${chId}/community` : 'https://studio.youtube.com/';
      if (target === 'yt_poll' || target === 'yt_post') {
        const raw = target === 'yt_poll' ? repObj.communityPoll : repObj.communityPost;
        const txt = ensureClickablePostUrl(raw, vidUrl, { requireUrl: true });
        copyText(txt, `Copied with clickable link! Paste inside YouTube Community.`);
        setRepPosted('yt', true);
        window.open(ytCommUrl, '_blank', 'noopener,noreferrer');
      } else if (target === 'telegram') {
        const tgTxt = ensureClickablePostUrl(repObj.broadcastPost, vidUrl, { requireUrl: true });
        copyText(tgTxt, 'Broadcast with link copied — opening Telegram!');
        setRepPosted('broadcast', true);
        const tgSafe = buildPlatformSafeShareText(tgTxt, vidUrl, 1500);
        window.open(`https://t.me/share/url?url=${encodeURIComponent(vidUrl)}&text=${encodeURIComponent(tgSafe)}`, '_blank', 'noopener,noreferrer');
      } else if (target === 'whatsapp') {
        const waTxt = ensureClickablePostUrl(repObj.broadcastPost, vidUrl, { requireUrl: true });
        copyText(waTxt, 'Broadcast with link copied — opening WhatsApp!');
        setRepPosted('broadcast', true);
        const waSafe = buildPlatformSafeShareText(waTxt, vidUrl, 1650);
        window.open(`https://wa.me/?text=${encodeURIComponent(waSafe)}`, '_blank', 'noopener,noreferrer');
      } else if (target === 'threads') {
        const thTxt = ensureClickablePostUrl(repObj.igFbCaption, vidUrl, { requireUrl: true });
        copyText(thTxt, 'Caption with link copied — opening Threads!');
        setRepPosted('social', true);
        const thSafe = buildPlatformSafeShareText(thTxt, vidUrl, 1600);
        window.open(`https://www.threads.net/intent/post?text=${encodeURIComponent(thSafe)}`, '_blank', 'noopener,noreferrer');
      } else if (target === 'facebook') {
        const fbTxt = ensureClickablePostUrl(repObj.igFbCaption, vidUrl, { requireUrl: true });
        copyText(fbTxt, 'Caption & link copied — opening Facebook Share!');
        setRepPosted('social', true);
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(vidUrl)}`, '_blank', 'noopener,noreferrer');
      } else if (target === 'instagram') {
        const igTxt = ensureClickablePostUrl(repObj.igFbCaption, vidUrl, { requireUrl: true });
        copyText(igTxt, 'Caption copied');
        setRepPosted('social', true);
        window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
      }
      renderAll();
    });
  });
  document.getElementById('repNativeShareBtn')?.addEventListener('click', async () => {
    const repObj = ensureMutableRep();
    const vidUrl = getRepurposeVideoUrl(v);
    const sharePost = ensureClickablePostUrl(repObj.broadcastPost, vidUrl, { requireUrl: true });
    if (navigator.share) {
      try {
        await navigator.share({ title: v.optimizedTitle || v.title, text: `${sharePost}\n`, url: vidUrl });
        return;
      } catch (e) {}
    }
    copyText(sharePost, 'Broadcast & clickable link copied!');
  });
  const regRep = document.getElementById('regenRepurposeBtn');
  if (regRep) regRep.addEventListener('click', () => withButtonLoading(regRep, '...', async () => {
    const out = await runDailyRepurposeGeneration(v, state.repurposeMode || 'video_promo', false, {
      tone: state.repurposeTone || 'heartfelt',
      focusNote: state.repurposeFocus || '',
      targetCard: 'all'
    });
    if (out) {
      addLog('Shorts & Social', `Generated Today's Social Pack (${out.mode}/${out.tone}) via ${out.providerUsed}`, 'emerald');
      showToast(`Generated ${out.tone} posts via ${out.providerUsed}!`, 'success');
      renderAll();
    }
  }));

  // AI Command Chat events (engine in js/07i-chat.js)
  const sendChat = async (customText) => {
    const inp = document.getElementById('chatInput');
    const txt = (customText || inp?.value || '').trim();
    if (!txt || CHAT.busy) return;
    if (inp && !customText) { inp.value = ''; chatAutoGrow(inp); }
    await ssiroChatSend(txt, { pref: document.getElementById('chatProviderSelect')?.value || 'auto' });
  };
  document.getElementById('chatProviderSelect')?.addEventListener('change', e => { state.chatPref = e.target.value; saveState(); });
  { const box = document.getElementById('chatMessagesBox'); if (box) box.scrollTop = box.scrollHeight; }
  const clrChatBtn = document.getElementById('clearAllChatBtn');
  if (clrChatBtn) clrChatBtn.addEventListener('click', () => {
    if ((state.chatMessages || []).length && !confirm((window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en') ? 'Start a new chat? Old messages will be removed.' : 'नई चैट शुरू करें? पुराने मैसेज हट जाएँगे।')) return;
    state.chatMessages = []; saveState();
    chatRepaint();
  });
  const sendBtn = document.getElementById('sendChatBtn');
  if (sendBtn) sendBtn.addEventListener('click', () => sendChat());
  const mainMic = document.getElementById('mainMicBtn');
  if (mainMic) mainMic.addEventListener('click', () => {
    startEphemeralVoiceCommand(mainMic, async (spoken) => {
      await sendChat(spoken);
    });
  });
  const chatIn = document.getElementById('chatInput');
  if (chatIn) { chatIn.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendChat(); } }); chatIn.addEventListener('input', () => chatAutoGrow(chatIn)); }
  const cBG = document.getElementById('chatBridgeGeminiBtn');
  if (cBG) cBG.addEventListener('click', () => launchPaidBridge('gemini', v, 'Custom Channel Strategy Chat'));
  const cBC = document.getElementById('chatBridgeChatGPTBtn');
  if (cBC) cBC.addEventListener('click', () => launchPaidBridge('chatgpt', v, 'Custom Channel Strategy Chat'));

  // AI keys: save + real test (clear status), show/hide, on/off, remove
  const aikEn = () => (window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en');
  document.querySelectorAll('.test-prov-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-test-prov');
      const inp = document.querySelector(`[data-key-prov="${id}"]`);
      const p = state.providers.find(x => x.id === id);
      if (!p || !inp) return;
      const val = inp.value.replace(/\s+/g, '');
      if (!val) { showToast(aikEn() ? 'Paste a key first' : 'पहले key पेस्ट करें', 'info'); inp.focus(); return; }
      if (val !== p.apiKey) { p.apiKey = val; p.status = 'ready'; p.err = null; p.testedAt = 0; }
      p.enabled = true;
      saveState();
      if (btn.disabled) return;
      btn.textContent = aikEn() ? 'Testing…' : 'जाँच रहा है…'; btn.disabled = true;
      let code = 'other';
      try { code = await testOneProvider(p); } catch (e) { console.warn('testOneProvider', e); } // a throw must not leave the button disabled; renderAll() below restores it
      saveState();
      const t = PROV_STATE_TEXT[code] || PROV_STATE_TEXT.other;
      if (code === 'ok') showToast(aikEn() ? `${p.name}: working (${p.model})` : `${p.name}: चालू है (${p.model})`);
      else if (code === 'limit') showToast(aikEn() ? `${p.name}: key is fine, free limit hit for now` : `${p.name}: key सही है, अभी फ़्री सीमा पूरी — थोड़ी देर बाद अपने-आप चलेगी`, 'info');
      else if (code === 'offline') showToast(aikEn() ? 'No internet — key saved, test again when online' : 'इंटरनेट नहीं — key सेव हो गई, इंटरनेट आने पर फिर जाँचें', 'info');
      else { showToast(`${p.name}: ${aikEn() ? t.en : t.hi}`, 'error'); try { showProviderFix(p, p.err || {}); } catch (e) {} }
      renderAll();
    });
  });
  document.querySelectorAll('.prov-key-input').forEach(inp => inp.addEventListener('keydown', e => { if (e.key === 'Enter') document.querySelector(`[data-test-prov="${inp.getAttribute('data-key-prov')}"]`)?.click(); }));
  document.querySelectorAll('[data-aik-eye]').forEach(b => b.addEventListener('click', () => { const i = document.querySelector(`[data-key-prov="${b.getAttribute('data-aik-eye')}"]`); if (i) i.type = i.type === 'password' ? 'text' : 'password'; }));
  document.querySelectorAll('[data-aik-on]').forEach(cb => cb.addEventListener('change', () => {
    const p = state.providers.find(x => x.id === cb.getAttribute('data-aik-on')); if (!p) return;
    p.enabled = cb.checked; saveState();
    showToast(cb.checked ? (aikEn() ? `${p.name} on` : `${p.name} चालू`) : (aikEn() ? `${p.name} off — the app won't use it` : `${p.name} बंद — ऐप इसे इस्तेमाल नहीं करेगा`), 'info');
    renderAll();
  }));
  document.querySelectorAll('[data-aik-del]').forEach(b => b.addEventListener('click', () => {
    const p = state.providers.find(x => x.id === b.getAttribute('data-aik-del')); if (!p) return;
    if (!confirm(aikEn() ? `Remove the ${p.name} key from this device?` : `${p.name} की key इस डिवाइस से हटाएँ?`)) return;
    p.apiKey = ''; p.status = 'idle'; p.err = null; p.testedAt = 0; p.ms = 0; saveState();
    showToast(aikEn() ? `${p.name} key removed` : `${p.name} की key हटा दी`);
    renderAll();
  }));
  document.querySelectorAll('[data-aik-status]').forEach(el => el.addEventListener('click', () => { const p = state.providers.find(x => x.id === el.getAttribute('data-aik-status')); if (p && p.err) showProviderFix(p, p.err); }));

  document.getElementById('testAllProvBtn')?.addEventListener('click', e => withButtonLoading(e.currentTarget, 'Testing…', testAllProviders));
  document.getElementById('installOllamaBtn')?.addEventListener('click', async () => {
    const stEl = document.getElementById('ollamaInstallStatus');
    const liveNow = await detectOllamaOnStartup();
    if (liveNow) { showToast('✅ Local PC AI (Ollama) is live!'); renderAll(); return; }
    if (window.SSIRO_Device?.blockIfNoPc('लोकल AI (Ollama)', 'ollama', 'Local AI (Ollama)')) return;
    const pcUrl = String(state.pcEngine?.url || 'http://127.0.0.1:5050').trim().replace(/\/+$/, '');
    const pcPin = String(state.pcEngine?.pin || '').trim();
    if (!state.pcEngine?.connected || !pcPin) {
      if (stEl) stEl.textContent = 'Start PC Engine (or download OllamaSetup.exe from ollama.com)';
      window.open('https://ollama.com/download/windows', '_blank', 'noopener');
      showToast('Start PC Engine for 1-click auto-install, or install Ollama from opened tab', 'info');
      return;
    }
    try {
      if (stEl) stEl.textContent = 'Starting 1-click Ollama setup & downloading fast model…';
      await fetch(`${pcUrl}/api/ollama/install`, { method: 'POST', headers: { 'X-SSIRO-PIN': pcPin } });
      for (let i = 0; i < 60; i++) {
        await new Promise(r => setTimeout(r, 3000));
        const r = await fetch(`${pcUrl}/api/ollama/status`, { headers: { 'X-SSIRO-PIN': pcPin } });
        const j = await r.json().catch(() => ({}));
        if (stEl) stEl.textContent = j.step || (j.running ? 'Running' : 'Working…');
        if (!j.installing && j.running && (j.models || []).length) {
          await detectOllamaOnStartup();
          showToast(`✅ Local AI ready (${j.models[0]})!`);
          renderAll();
          return;
        }
        if (!j.installing && j.error) { showToast(`Ollama error: ${j.error}`, 'error'); return; }
      }
    } catch (e) { showToast(`Ollama setup error: ${e.message}`, 'error'); }
  });
  document.querySelectorAll('[data-prov-status]').forEach(el => el.addEventListener('click', () => { const p = state.providers.find(x => x.id === el.getAttribute('data-prov-status')); if (p?.status === 'warn') showProviderFix(p, p.err || {}); }));
  document.getElementById('syncConnectBtn')?.addEventListener('click', connectSyncAccount);
  document.getElementById('syncOffBtn')?.addEventListener('click', () => { if (confirm('Remove Sync account from this device?')) disconnectSyncAccount(); });
  document.getElementById('appLockBtn')?.addEventListener('click', openLockSettings);
  document.getElementById('googleLoginBtn')?.addEventListener('click', () => window.SSIRO_LOGIN?.settings());
  const syncNow = document.getElementById('syncNowBtn');
  if (syncNow) { paintSyncBtn(); syncNow.addEventListener('click', async () => { syncNow.textContent = 'Syncing…'; syncNow.className = 'px-3 py-1 rounded-full text-[10px] font-bold text-white bg-amber-500'; SYNC.warned = false; SYNC.authBad = false; SYNC.blocked = false; SYNC.err = ''; MEDIA_SYNC.err = ''; try { await cloudSyncPull({ silent: false }); const m = syncMeta(); setSyncMeta({ pushedAt: 0 }); if (!m.at) setSyncMeta({ at: Date.now() }); await cloudSyncPush(); const mm = mMeta(); setMMeta({ pushedAt: 0 }); if (!mm.at) setMMeta({ at: Date.now() }); await cloudMediaPush(); } catch (e) { SYNC.err = SYNC.err || String(e.message || 'Failed'); } if (!(SYNC.err || MEDIA_SYNC.err)) SYNC.okAt = Date.now(); paintSyncBtn(); showToast(SYNC.err || MEDIA_SYNC.err ? '⚠ ' + (SYNC.err || MEDIA_SYNC.err) : `☁ Synced · photos ${(state.thumbLab.hostBank || []).length}/${MEDIA_SYNC.cloud ?? '?'}`, SYNC.err || MEDIA_SYNC.err ? 'error' : undefined); }); }
  const saveOauth = document.getElementById('saveOauthBtn');
  if (saveOauth) saveOauth.addEventListener('click', () => {
    state.oauth.clientId = document.getElementById('oauthClientIdInput').value.trim();
    state.oauth.clientSecret = (document.getElementById('oauthSecretInput')?.value || '').trim();
    state.oauth.accessToken = document.getElementById('oauthTokenInput').value.trim();
    state.oauth.connected = Boolean(state.oauth.accessToken);
    SYNC.authBad = false; SYNC.blocked = false; SYNC.err = '';
    saveState();
    showToast(state.oauth.connected ? 'OAuth Client ID & Token saved!' : 'OAuth Client ID saved (click Google Auth to sign in)!');
    addLog('Security', 'Updated local Google OAuth 2.0 configuration', 'emerald');
    renderHeaderAndPoolStatus();
  });

  const ogBtn = document.getElementById('oauthGuideBtn');
  if (ogBtn) ogBtn.addEventListener('click', showOAuthSetupGuideModal);

  const qSyncBtn = document.getElementById('quickSyncHandleBtn');
  if (qSyncBtn) qSyncBtn.addEventListener('click', () => withButtonLoading(qSyncBtn, 'Syncing...', async () => {
    await syncChannelByHandle(
      (document.getElementById('quickYtHandleIn')?.value || '').trim(),
      (document.getElementById('quickYtApiKeyIn')?.value || '').trim()
    );
  }));

  const gsiBtn = document.getElementById('googleSignInBtn');
  if (gsiBtn) gsiBtn.addEventListener('click', () => {
    const cid = (document.getElementById('oauthClientIdInput')?.value || state.oauth.clientId || '').trim();
    state.oauth.clientSecret = (document.getElementById('oauthSecretInput')?.value || state.oauth.clientSecret || '').trim();
    triggerGoogleOAuthConnect({ fastReconnect: false, autoSync: true, clientIdOverride: cid });
  });

  const logoIn = document.getElementById('customLogoUploadIn');
  if (logoIn) logoIn.addEventListener('change', async e => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      state.customLogo = await compressImageFile(f, 256, 0.85);
      saveState();
      showToast('Custom App Logo compressed & updated!');
      renderAll();
    } catch (err) { showToast(`Logo error: ${err.message}`, 'error'); }
  });

  const rstLogo = document.getElementById('resetLogoBtn');
  if (rstLogo) rstLogo.addEventListener('click', () => {
    state.customLogo = null;
    saveState();
    showToast('Logo reset to default SSIRO icon');
    renderAll();
  });

  const syncYt = document.getElementById('syncLiveYtBtn');
  if (syncYt) syncYt.addEventListener('click', () => withButtonLoading(syncYt, 'Syncing...', async () => {
    await syncChannelWithToken((document.getElementById('oauthTokenInput')?.value || '').trim());
  }));


  const dlCl = document.getElementById('dlClipperKitBtn');
  if (dlCl) dlCl.addEventListener('click', () => downloadFile('ssiro_auto_clipper.py', generateAutoClipperPython(v), 'text/x-python'));
}

// ============================================================================
// GLOBAL SHELL LISTENERS
// ============================================================================
function closeMobileDrawer() {
  document.getElementById('mobileDrawer').classList.add('-translate-x-full');
  document.getElementById('mobileDrawerBackdrop').classList.add('hidden');
}

document.getElementById('mobileMenuBtn').addEventListener('click', () => {
  document.getElementById('mobileDrawer').classList.remove('-translate-x-full');
  document.getElementById('mobileDrawerBackdrop').classList.remove('hidden');
});
document.getElementById('closeMobileDrawer').addEventListener('click', closeMobileDrawer);
document.getElementById('mobileDrawerBackdrop').addEventListener('click', closeMobileDrawer);
document.getElementById('closeModalBtn').addEventListener('click', closeModal);
document.getElementById('modalBackdrop').addEventListener('click', e => { if (e.target.id === 'modalBackdrop') closeModal(); });

// v231: the header switch is the real pause of all 24x7 work (same as Pause in the 24x7 card)
document.getElementById('autopilotToggle').addEventListener('click', () => {
  const on = window.SSIRO_24x7 ? SSIRO_24x7.paused() : !state.autopilot;
  if (window.SSIRO_24x7) SSIRO_24x7.setPaused(!on);
  state.autopilot = on;
  saveState();
  renderHeaderAndPoolStatus();
  addLog('Auto-Pilot', `24/7 Autonomous mode switched ${state.autopilot ? 'ON' : 'PAUSED'}`, state.autopilot ? 'emerald' : 'amber');
  showToast(`24/7 Auto-Pilot ${state.autopilot ? 'Enabled' : 'Paused'}`);
});

window.addEventListener('ssiro24x7', () => { try { const on = !SSIRO_24x7.paused(); if (state.autopilot !== on) { state.autopilot = on; renderHeaderAndPoolStatus(); } } catch (e) {} });
document.getElementById('channelSelector').addEventListener('change', e => {
  const val = e.target.value;
  if (val === 'oauth') {
    renderHeaderAndPoolStatus();
    openChannelConnectModal();
    return;
  } else {
    switchToSavedChannel(val, { showSwitchToast: true });
  }
  renderAll();
});

// One audit only: the header button opens Channel Full Audit and runs it there.
// (It used to write its own SEO drafts — that is Upload Autopilot's job, with the completeness check.)
document.getElementById('runAuditBtn').addEventListener('click', () => {
  if (!state.videos.length) {
    state.activeTab = 'autopilot';
    renderAll();
    showToast('First sync your YouTube channel or add API keys!', 'info');
    return;
  }
  state.activeTab = 'full_audit';
  renderAll();
  window.scrollTo(0, 0);
  // v231: opens the audit; a new (AI) audit runs only when this channel has none from the last 24 hours
  const ch = (state.savedChannels || []).find(c => c.id === state.selectedChannel);
  if (!ch?.auditReport || Date.now() - (ch.lastAuditAt || 0) > 24 * 3600000) setTimeout(() => document.getElementById('runDeepFullAuditBtn')?.click(), 80);
});

document.getElementById('openAiPoolBtn').addEventListener('click', () => { state.activeTab = 'autopilot'; renderAll(); });
const handleHeaderAuthClick = () => {
  // vidIQ-style: signed in → the channel sheet (switch, add, sync, log out); signed out → straight to Google.
  if ((state.oauth.connected && state.oauth.accessToken) || state.oauth.refreshToken) { openChannelConnectModal(); return; }
  const cid = (state.oauth.clientId || DEFAULT_OAUTH_CLIENT_ID || (window.ssiroPubCid ? window.ssiroPubCid() : '')).trim();
  if (cid) triggerGoogleOAuthConnect({ fastReconnect: Boolean(state.savedChannels.length), autoSync: true, keepCurrentTab: true, clientIdOverride: cid });
  else openChannelConnectModal();
};
document.getElementById('authHeaderBtn')?.addEventListener('click', handleHeaderAuthClick);
document.getElementById('authHeaderBtnMobile')?.addEventListener('click', handleHeaderAuthClick);
document.getElementById('logoutHeaderBtn')?.addEventListener('click', () => { if (confirmLogout()) logoutYouTubeAccount(); });
document.getElementById('logoutHeaderBtnMobile')?.addEventListener('click', () => { if (confirmLogout()) logoutYouTubeAccount(); });
document.getElementById('openAiPoolBtnMobile')?.addEventListener('click', () => { state.activeTab = 'autopilot'; renderAll(); });
document.getElementById('fullscreenBtn')?.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
});
document.getElementById('openHelpBtnMobile')?.addEventListener('click', () => { document.getElementById('openHelpBtn').click(); });
document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    saveState();
    renderAll();
    showToast(`${state.theme === 'dark' ? 'Dark Mode' : 'Light Mode'} activated!`);
  });
});
document.getElementById('sidebarConfigAiBtn').addEventListener('click', () => { state.activeTab = 'autopilot'; renderAll(); });
document.getElementById('quickBridgeGemini').addEventListener('click', () => launchPaidBridge('gemini'));
document.getElementById('quickBridgeChatGPT').addEventListener('click', () => launchPaidBridge('chatgpt'));

document.querySelectorAll('.mobile-tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.activeTab = btn.getAttribute('data-mobile-tab');
    renderAll();
  });
});

document.getElementById('openHelpBtn').addEventListener('click', () => {
  openModal('Help', `
    <ul class="space-y-1.5 text-xs">
      <li>🔑 <b>AI Pool:</b> add 1–10 free API keys (Gemini, Groq, NVIDIA, GitHub, OpenRouter)</li>
      <li>▶️ <b>YouTube:</b> sign in once — stays connected</li>
      <li>↗ <b>Gemini / ChatGPT:</b> send video data to your paid app, paste the reply back</li>
      <li>🖥️ <b>PC Engine:</b> download from AI Pool for clipping & subtitles</li>
    </ul>
  `);
});

// ============================================================================
// GLOBAL FLOATING CHATBOT + EPHEMERAL VOICE COMMAND (AUTO-WIPES AFTER REPLY)
// ============================================================================
function speakHindiGuide(text) { try { window.SSIRO_MANAGER && SSIRO_MANAGER.speak(text); } catch (e) {} }

function getLiveScreenStateSummary() {
  const activeKeys = getActiveProviders().map(p => `${p.name} (${p.model})`);
  const mod = AGENT_MODULES.find(m => m.id === state.activeTab);
  const v = getSelectedVideo();
  return [
    `Current Screen: ${mod ? mod.label : state.activeTab} (${state.activeTab})`,
    `Theme: ${state.theme} | Auto-Pilot: ${state.autopilot ? 'ON' : 'PAUSED'}`,
    `Active AI Keys (${activeKeys.length}): ${activeKeys.join(', ') || 'None'}`,
    `YouTube OAuth: ${state.oauth.connected ? `Connected (${state.oauth.channelTitle || 'Channel'})` : 'Not Connected'} | Synced Videos: ${state.videos.length}`,
    v ? `Selected Video: "${v.title}" (CTR ${v.ctr}%, Health ${v.healthScore})` : 'Selected Video: None',
    state.activeTab === 'thumbnail' ? `Thumbnail Lab State: Mode=${state.thumbLab.inputMode}, Title="${state.thumbLab.manualTitle}", Variants=${state.thumbLab.variants.length}, WikiPhotos=${state.thumbLab.selectedWikiUrls.length}` : '',
    state.activeTab === 'clipper' ? `Clipper State: URL="${state.clipperLab.sourceUrl}", LoadedVideo=${state.clipperLab.localVideoName || 'None'}, Clips=${(v?.clips || []).length}` : ''
  ].filter(Boolean).join(' | ');
}

function renderFloatingChat() {
  const box = document.getElementById('floatChatMessages');
  if (!box) return;
  box.innerHTML = chatBoxInner(true);
  box.scrollTop = box.scrollHeight;
}

function startEphemeralVoiceCommand(micBtn, onTranscriptReady) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { showToast('Voice needs Chrome or Edge', 'error'); return; }
  let rec = new SR();
  rec.lang = 'hi-IN';
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  micBtn.classList.add('bg-crimson', 'text-white');
  showToast('Listening…', 'info');
  rec.onresult = async (ev) => {
    const spoken = ev.results?.[0]?.[0]?.transcript || '';
    micBtn.classList.remove('bg-crimson', 'text-white');
    try { rec.stop(); } catch (e) {}
    rec = null; // Immediately discard speech object — zero voice saved!
    if (spoken.trim()) await onTranscriptReady(spoken.trim());
  };
  rec.onerror = () => { micBtn.classList.remove('bg-crimson', 'text-white'); rec = null; showToast('Voice capture stopped', 'info'); };
  rec.onend = () => { micBtn.classList.remove('bg-crimson', 'text-white'); rec = null; };
  rec.start();
}

// Floating AI button, its panel, voice and dragging live in js/07j-manager.js (SSIRO Manager)

// INIT
loadState();
try {
  if (location.hash && location.hash.startsWith('#ssiro_sync=')) {
    const token = location.hash.slice('#ssiro_sync='.length);
    history.replaceState(null, '', location.pathname + location.search);
    if (token.startsWith('AESv2:')) {
      setTimeout(() => {
        openModal('Decrypt Sync Link (AES-256)', `
          <p class="text-xs text-muted">Sync password:</p>
          <input id="hashSyncPassIn" type="password" placeholder="Enter Sync Password..." class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs" />
          <div class="flex justify-end gap-2 pt-2">
            <button id="hashSyncApplyBtn" class="px-4 py-2 rounded-xl text-xs font-bold bg-crimson text-white">Decrypt &amp; Sync</button>
          </div>
        `);
        document.getElementById('hashSyncApplyBtn').addEventListener('click', async () => {
          const pass = (document.getElementById('hashSyncPassIn')?.value || '').trim();
          try {
            const data = JSON.parse(await aesDecryptPayload(token, pass));
            (data.providers || []).forEach(dp => {
              const m = state.providers.find(x => x.id === dp.id);
              if (m && dp.apiKey) { m.apiKey = vaultDecryptStr(dp.apiKey); if (dp.model) m.model = dp.model; m.status = 'ok'; }
            });
            if (data.oauth?.clientId) state.oauth.clientId = vaultDecryptStr(data.oauth.clientId);
            if (data.oauth?.ytApiKey) state.oauth.ytApiKey = vaultDecryptStr(data.oauth.ytApiKey);
            if (data.theme) state.theme = data.theme;
            saveState(); closeModal(); showToast('Encrypted Sync applied!'); renderAll();
          } catch (err) { showToast('Wrong Sync Password', 'error'); }
        });
      }, 150);
    } else {
      const data = JSON.parse(decodeURIComponent(escape(atob(token))));
      (data.providers || []).forEach(dp => {
        const m = state.providers.find(x => x.id === dp.id);
        if (m && dp.apiKey) { m.apiKey = vaultDecryptStr(dp.apiKey); if (dp.model) m.model = dp.model; m.status = 'ok'; }
      });
      if (data.oauth?.clientId) state.oauth.clientId = vaultDecryptStr(data.oauth.clientId);
      if (data.theme) state.theme = data.theme;
      saveState();
    }
  }
} catch (e) { /* ignore invalid hash */ }
renderAll();
try { if (document.fonts?.load) ['Khand', 'Teko', 'Anton', 'Bebas Neue', 'Montserrat', 'Noto Sans Devanagari', 'Poppins'].forEach(f => document.fonts.load(`700 48px "${f}"`, 'अआक AB').catch(() => {})); } catch (e) {}
function renderDesktopStatusBar() {
  const sbVer = document.getElementById('sbAppVersion');
  if (sbVer) sbVer.textContent = typeof APP_VERSION === 'string' ? APP_VERSION : 'v115';
  const sbPc = document.getElementById('sbPcEngine');
  if (sbPc) {
    const ok = Boolean(state.pcEngine?.connected);
    sbPc.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${ok ? 'bg-emerald-500' : 'bg-stone-300'}"></span>PC Engine: ${ok ? 'Connected' : 'Offline'}`;
  }
  const sbOl = document.getElementById('sbOllama');
  if (sbOl) {
    const ok = Boolean(window.__SSIRO_OLLAMA_LIVE);
    const m = (state.providers || []).find(p => p.id === 'ollama')?.model || 'Ready';
    sbOl.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${ok ? 'bg-emerald-500' : 'bg-amber-400'}"></span>Ollama: ${ok ? escapeHtml(m) : 'Standby'}`;
  }
  const sbDr = document.getElementById('sbDriveSync');
  if (sbDr) {
    // v232: shows the real state of the last sync, not just that an account exists
    const ok = Boolean(state.googleServices?.driveStatus === 'active' || (typeof hasSyncAccount === 'function' && hasSyncAccount()));
    const err = ok && typeof SYNC !== 'undefined' && SYNC.err;
    const lbl = !ok ? 'Idle' : err ? 'Error' : (typeof SYNC !== 'undefined' && SYNC.okAt ? 'Live' : 'Waiting');
    sbDr.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${!ok ? 'bg-stone-300' : err ? 'bg-red-500' : 'bg-emerald-500'}"></span>Drive Sync: ${lbl}`;
    sbDr.title = err ? String(SYNC.err).slice(0, 160) : '';
  }
}

function openQuickJumpModal() {
  openModal('Quick Jump (Ctrl+K)', `
    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
      ${(typeof orderedAgentModules === 'function' ? orderedAgentModules() : AGENT_MODULES).map(m => `
        <button type="button" data-qjump="${m.id}" class="qjump-btn p-2.5 rounded-xl border border-warmborder bg-[#F7F6F2] hover:border-crimson text-left transition">
          <div class="text-xs font-bold text-ink truncate">${escapeHtml(m.label)}</div>
          <div class="text-[10px] text-muted truncate">${escapeHtml(m.sub)}</div>
        </button>
      `).join('')}
    </div>
  `);
  document.querySelectorAll('.qjump-btn').forEach(b => {
    b.addEventListener('click', () => {
      state.activeTab = b.getAttribute('data-qjump');
      closeModal();
      renderAll();
    });
  });
}

document.getElementById('desktopUpdateBtn')?.addEventListener('click', async () => {
  const btn = document.getElementById('desktopUpdateBtn');
  if (btn) btn.textContent = 'Updating…';
  try {
    const infoRes = await fetch('/__ssiro_desktop/info').catch(() => null);
    if (infoRes && infoRes.ok) {
      const upRes = await fetch('/__ssiro_desktop/update', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const data = await upRes.json().catch(() => ({}));
      if (data.ok) {
        showToast(`✅ Updated locally (${data.version}) — reloading…`);
        return;
      }
      throw new Error(data.error || 'Local update failed');
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.update().catch(() => {})));
      if (window.caches) {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      }
    }
    showToast('✅ Refreshing latest version…');
    setTimeout(() => location.reload(), 400);
  } catch (e) {
    if (btn) btn.textContent = '↻ Update Software';
    showToast(`Update error: ${e.message}`, 'error');
  }
});

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (!document.documentElement.classList.contains('ssiro-auth-locked')) openQuickJumpModal();
  }
});

initVaultKey().then(() => { loadState(); try { purgeClipperStubs(); } catch (e) {} try { state.googleServices.lastSyncAt = Math.max(Number(state.googleServices.lastSyncAt) || 0, Number(localStorage.getItem('ssiro_full_sync_at')) || 0); } catch (e) {} ssiroRestoreTab(); saveState(); if (new URLSearchParams(location.search).get('preview') === '1' && typeof DEFAULT_VIDEOS !== 'undefined' && !state.videos.length) { state.videos = DEFAULT_VIDEOS.map(x => ({ ...x })); if (typeof applyVideoStatsAndHealth === 'function') applyVideoStatsAndHealth(state.videos); state.selectedVideoId = state.videos[0].id; state.theme = 'dark'; } try { window.SSIRO_AUTH?.refreshGate?.(); } catch (e) {} try { detectOllamaOnStartup().then(() => renderDesktopStatusBar()); } catch (e) {} try { renderAll(); renderDesktopStatusBar(); } catch (e) {} (async () => { for (let i = 0; i < 6 && !state.pcEngine.connected; i++) { if (await pcQuickConnect()) { try { await detectOllamaOnStartup(); renderAll(); renderDesktopStatusBar(); } catch (e) {} break; } await new Promise(r => setTimeout(r, i ? 15000 : 1500)); } })(); try { const sy = JSON.parse(sessionStorage.getItem('ssiro_scroll') || 'null'); if (sy && sy.tab === state.activeTab) setTimeout(() => window.scrollTo(0, sy.y), 250); } catch (e) {} })
  .then(() => restoreFromIndexedDbIfNeeded())
  .then(() => (typeof thumbPhotoRestore === 'function' ? thumbPhotoRestore() : false).then(ok => { if (ok && state.activeTab === 'thumbnail') { try { renderAll(); } catch (e) {} } }).catch(() => {}))
  .then(() => setTimeout(() => cloudSyncPull({ silent: false }), 2500))
  .then(() => { setTimeout(() => { try { if (typeof testAllProviders === 'function' && (Date.now() - Number(localStorage.getItem('ssiro_keys_tested_at') || 0) > 6 * 3600000 || state.providers.some(p => p.apiKey && p.status !== 'ok'))) testAllProviders({ silent: true }); } catch (e) {} }, 2500); setTimeout(attemptSilentOAuthRefresh, 1200); setTimeout(() => runBackgroundTracking(), 7000); registerWeeklyAuditJob(); if (window.SSIRO_24x7) SSIRO_24x7.register('tracking', { label: { hi: 'वीडियो हेल्थ + फ़िक्स का असर (Analytics)', en: 'Video health + fix impact (Analytics)' }, everyMin: 360, firstDelayMin: 60, when: () => (state.oauth.connected || state.oauth.refreshToken) && state.videos?.length ? true : 'YouTube लॉगिन नहीं', run: async () => { await runBackgroundTracking(); return 'हेल्थ और असर अपडेट'; } }); setTimeout(() => { try { if (autoSenseClean()?.done?.length && ['thumbnail', 'seo', 'autopilot'].includes(state.activeTab)) renderAll(); } catch (e) {} }, 4000); });
setInterval(() => { if (state.oauth.refreshToken) ensureFreshToken(); }, 10 * 60000);
// Published drafts (applied SEO, thumbnail 30 min after push) are cleaned while the app stays open, not only at start-up.
setInterval(() => { try { if (typeof autoSenseClean === 'function') autoSenseClean({ silent: true }); } catch (e) {} }, 15 * 60000);
setInterval(() => {
  if (document.visibilityState === 'visible' && navigator.onLine && typeof hasSyncAccount === 'function' && hasSyncAccount() && !SYNC.busy && !SYNC.authBad) {
    cloudSyncPull({ silent: true });
  }
}, 25000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(() => cloudSyncPull({ silent: false }), 800); else cloudSyncPush(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && state.oauth.refreshToken) ensureFreshToken().then(ok => { if (ok) renderHeaderAndPoolStatus?.(); }); });
window.addEventListener('online', () => {
  if (state.oauth.refreshToken) ensureFreshToken();
  if (typeof hasSyncAccount === 'function' && hasSyncAccount()) { cloudSyncPush().then(() => cloudSyncPull({ silent: true })); }
});
let __scrT = null;
window.addEventListener('scroll', () => { clearTimeout(__scrT); __scrT = setTimeout(() => { try { sessionStorage.setItem('ssiro_scroll', JSON.stringify({ tab: state.activeTab, y: window.scrollY })); } catch (e) {} }, 300); }, { passive: true });
window.addEventListener('pagehide', () => { try { saveState(); cloudSyncPush(); } catch (e) {} });
let deferredPwaPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPwaPrompt = e;
});
document.getElementById('installPwaBtn').addEventListener('click', async () => {
  if (deferredPwaPrompt) {
    deferredPwaPrompt.prompt();
    await deferredPwaPrompt.userChoice;
    deferredPwaPrompt = null;
    return;
  }
  openModal('Install App', `
    <div class="space-y-3 text-xs leading-relaxed">
      <p><b>Android:</b> ⋮ menu → Install app</p>
      <p><b>PC (Chrome / Edge):</b> Install icon in the address bar</p>
    </div>
  `);
});
(() => {
  let w = window.innerWidth, t = null;
  window.addEventListener('resize', () => {
    if (window.innerWidth === w) return;
    w = window.innerWidth;
    clearTimeout(t);
    t = setTimeout(() => { renderSidebarNav(); if (window.lucide) lucide.createIcons(); }, 150);
  });
})();
// One-step Ctrl+V clipboard image paste into Test Arena Slots (B -> C -> A)
document.addEventListener('paste', (ev) => {
  if (state.activeTab !== 'thumbnail') return;
  const activeTag = document.activeElement?.tagName?.toLowerCase();
  if (activeTag === 'input' || activeTag === 'textarea') return;
  const items = Array.from(ev.clipboardData?.items || []);
  const imgItem = items.find(it => it.type && it.type.startsWith('image/'));
  if (!imgItem) return;
  const file = imgItem.getAsFile();
  if (!file) return;
  ev.preventDefault();
  // only when the Test & Upload box is on screen, and only into an empty New slot (a pasted photo never lands there by accident)
  const box = document.getElementById('thumbArenaSection')?.getBoundingClientRect();
  if (!box || box.bottom < 0 || box.top > window.innerHeight) return;
  const targetIdx = [1, 2].find(i => !sanitizeImageUrl(state.thumbLab.slots[i]));
  if (targetIdx === undefined) return;
  const r = new FileReader();
  r.onload = (e) => {
    thumbPutSlot(targetIdx, e.target.result);
    state.thumbLab.arenaReview = null;
    showToast(`📋 Pasted new thumbnail directly into Slot ${['A', 'B', 'C'][targetIdx]}!`);
    renderAll();
    thumbAfterLanding([targetIdx], 4000);
  };
  r.readAsDataURL(file);
});
// Minimal zip reader for .docx/.pptx/.odt (browser DecompressionStream, no library)
async function ssiroUnzip(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('फ़ाइल खुली नहीं (zip नहीं है) — Save As करके फिर डालें');
  const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const out = {};
  for (let k = 0; k < n && dv.getUint32(p, true) === 0x02014b50; k++) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + el + cl;
    const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
    const raw = u8.subarray(start, start + csize);
    const bytes = async () => {
      if (method === 0) return raw;
      if (method !== 8 || typeof DecompressionStream === 'undefined') throw new Error('यह ब्राउज़र फ़ाइल नहीं खोल पाया — Chrome अपडेट करें');
      return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    };
    out[name] = {
      text: async () => new TextDecoder().decode(await bytes()),
      dataUrl: async () => { const b = await bytes(); const mime = /\.png$/i.test(name) ? 'image/png' : /\.webp$/i.test(name) ? 'image/webp' : 'image/jpeg';
        return await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(new Blob([b], { type: mime })); }); }
    };
  }
  return out;
}
// ---------- v225: every real picture inside a PDF / Word / PowerPoint file, shown for the creator to pick ----------
const SSIRO_DOC_PHOTO_MAX = 24;
function ssiroCanvasFromPdfImg(o) {
  try {
    const w = o?.width | 0, h = o?.height | 0;
    if (!w || !h) return null;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    // Chrome's pdf.js gives a ready picture (bitmap) and no pixel data: the old reader skipped every such photo
    if (o.bitmap) { ctx.drawImage(o.bitmap, 0, 0); return cv; }
    if (typeof ImageBitmap !== 'undefined' && o instanceof ImageBitmap) { ctx.drawImage(o, 0, 0); return cv; }
    const src = o.data; if (!src) return null;
    const id = ctx.createImageData(w, h), d = id.data, n = w * h;
    if (src.length === n * 4) d.set(src);
    else if (src.length === n * 3) { for (let p = 0, q = 0; p < src.length; p += 3, q += 4) { d[q] = src[p]; d[q + 1] = src[p + 1]; d[q + 2] = src[p + 2]; d[q + 3] = 255; } }
    else if (src.length === n) { for (let p = 0, q = 0; p < n; p++, q += 4) { d[q] = d[q + 1] = d[q + 2] = src[p]; d[q + 3] = 255; } }
    else if (src.length === Math.ceil(w / 8) * h) { // 1 bit per pixel
      const rb = Math.ceil(w / 8);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = (src[y * rb + (x >> 3)] >> (7 - (x & 7))) & 1 ? 255 : 0, q = (y * w + x) * 4; d[q] = d[q + 1] = d[q + 2] = v; d[q + 3] = 255; }
    } else return null;
    ctx.putImageData(id, 0, 0);
    return cv;
  } catch (e) { return null; }
}
// a real photo, not a blank page, a flat colour block or a line: gives its 8x8 fingerprint, or '' to skip it
function ssiroPhotoPrint(cv) {
  try {
    const t = document.createElement('canvas'); t.width = 24; t.height = 24;
    const g = t.getContext('2d'); g.drawImage(cv, 0, 0, 24, 24);
    const px = g.getImageData(0, 0, 24, 24).data;
    let white = 0, sum = 0, sum2 = 0; const lum = [];
    for (let k = 0; k < px.length; k += 4) { const l = px[k] * 0.3 + px[k + 1] * 0.59 + px[k + 2] * 0.11; lum.push(l); sum += l; sum2 += l * l; if (px[k] > 235 && px[k + 1] > 235 && px[k + 2] > 235) white++; }
    const n = lum.length, mean = sum / n, sd = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
    if (white / n > 0.85 || sd < 10) return '';
    const s8 = document.createElement('canvas'); s8.width = 8; s8.height = 8;
    const g8 = s8.getContext('2d'); g8.drawImage(cv, 0, 0, 8, 8);
    const p8 = g8.getImageData(0, 0, 8, 8).data; const l8 = [];
    for (let k = 0; k < p8.length; k += 4) l8.push(p8[k] * 0.3 + p8[k + 1] * 0.59 + p8[k + 2] * 0.11);
    const m8 = l8.reduce((a, b) => a + b, 0) / l8.length;
    return l8.map(v => (v > m8 ? '1' : '0')).join('');
  } catch (e) { return 'x' + Math.random(); }
}
function ssiroPrintNear(a, b) { if (!a || !b || a.length !== b.length) return false; let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n <= 4; }
function ssiroCanvasJpeg(cv, max = 1280) {
  const sc = Math.min(1, max / Math.max(cv.width, cv.height));
  if (sc >= 1) return cv.toDataURL('image/jpeg', 0.88);
  const o = document.createElement('canvas'); o.width = Math.round(cv.width * sc); o.height = Math.round(cv.height * sc);
  o.getContext('2d').drawImage(cv, 0, 0, o.width, o.height);
  return o.toDataURL('image/jpeg', 0.88);
}
// all pictures painted on one PDF page (XObjects, inline pictures, repeated ones), with whether one covers the whole page (a scan)
async function ssiroPdfPagePhotos(page, prints) {
  const out = [];
  const OPS = window.pdfjsLib?.OPS || {};
  const paint = new Set([OPS.paintImageXObject, OPS.paintImageXObjectRepeat, OPS.paintJpegXObject].filter(v => v !== undefined));
  const inline = OPS.paintInlineImageXObject;
  const ops = await page.getOperatorList();
  const vp = page.getViewport({ scale: 1 }); const pageAsp = vp.width / Math.max(1, vp.height);
  const getObj = (name) => new Promise((res) => {
    const store = String(name).startsWith('g_') ? page.commonObjs : page.objs;
    const t = setTimeout(() => res(null), 4000);
    try { if (store.has && store.has(name)) { clearTimeout(t); res(store.get(name)); } else store.get(name, (v) => { clearTimeout(t); res(v); }); } catch (e) { clearTimeout(t); res(null); }
  });
  let painted = 0;
  for (let j = 0; j < ops.fnArray.length; j++) {
    const fn = ops.fnArray[j];
    if (!paint.has(fn) && fn !== inline) continue;
    painted++;
    const o = fn === inline ? ops.argsArray[j]?.[0] : await getObj(ops.argsArray[j]?.[0]);
    if (!o || (o.width || 0) < 140 || (o.height || 0) < 120) continue;
    const cv = ssiroCanvasFromPdfImg(o);
    if (!cv) continue;
    const pr = ssiroPhotoPrint(cv);
    if (!pr || prints.some(x => ssiroPrintNear(x, pr))) continue; // blank, flat, or the same logo again
    prints.push(pr);
    out.push({ dUrl: ssiroCanvasJpeg(cv), cover: Math.abs(o.width / o.height - pageAsp) < 0.06 });
  }
  if (out.length === 1 && painted === 1 && out[0].cover) out[0].scan = true;
  return out;
}
// Word / PowerPoint / OpenDocument pictures, in document order, as small JPEGs
async function ssiroOfficePhotos(zip, names, prints) {
  const num = (n) => parseInt((n.match(/(\d+)\.[a-z]+$/i) || [0, 0])[1], 10) || 0;
  const media = names.filter(n => /^(ppt|word|xl)\/media\/.+\.(png|jpe?g|webp|gif|bmp)$|^Pictures\/.+\.(png|jpe?g|webp|gif|bmp)$/i.test(n)).sort((a, b) => num(a) - num(b)).slice(0, 60);
  const out = [];
  for (const n of media) {
    if (out.length >= SSIRO_DOC_PHOTO_MAX) break;
    try {
      const d = await zip[n].dataUrl();
      if (d.length < 9000) continue; // icons and bullets
      const im = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = d; });
      if (!im || im.width < 140 || im.height < 120) continue;
      const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; cv.getContext('2d').drawImage(im, 0, 0);
      const pr = ssiroPhotoPrint(cv);
      if (!pr || prints.some(x => ssiroPrintNear(x, pr))) continue;
      prints.push(pr);
      out.push({ dUrl: ssiroCanvasJpeg(cv), name: n.split('/').pop() });
    } catch (e) {}
  }
  return out;
}
// One vision look at all pictures from the file: what each one shows, how well it fits the topic and where it belongs.
// Without a vision key every picture stays, in file order. Never names a person from the face.
async function ssiroRankDocPhotos(tl, photos, topicText) {
  if (!photos.length || !getActiveProviders().some(p => VISION_CAPABLE_PROVIDERS.has(p.id))) return false;
  try {
    const imgs = [];
    for (let i = 0; i < photos.length; i++) imgs.push({ dataUrl: await thumbShrinkDataUrl(photos[i].thumb, 288), label: `PICTURE ${i + 1}` });
    const res = await runMasterAI({
      taskType: 'vision', json: true, maxTokens: 1400, temperature: 0.1, deadlineMs: 60000, quiet: true,
      systemPrompt: 'These pictures come from the creator\'s own document for one YouTube video. For each picture say what kind of thing it shows and how useful it is for that video\'s thumbnail. Describe only what is visible or written on it; never identify a real person from the face (a name printed on the picture may be used). Return STRICT JSON ONLY: {"pics":[{"n":1,"kind":"inscription|book|manuscript|statue|deity|person|coin|artifact|place|map|chart|screenshot|text page|other","subject":"English, max 8 words","rel":0-10,"layer":"main|second|background|inset|none"}]} rel 8-10 = shows the topic\'s key proof or subject; 0-3 = decoration, chart, text page, logo.',
      userPrompt: `Video topic: ${String(topicText || '').slice(0, 700)}`,
      images: imgs,
      demoFallbackFn: () => '{}'
    });
    if (/^Demo/.test(res.providerUsed || '')) return false;
    const j = extractJsonFromAI(res.text || '') || {};
    let n = 0;
    (Array.isArray(j.pics) ? j.pics : []).forEach(x => {
      const ph = photos[Number(x.n) - 1]; if (!ph) return;
      n++;
      ph.kind = String(x.kind || '').slice(0, 20); ph.subject = String(x.subject || '').slice(0, 60);
      ph.rel = Math.max(0, Math.min(10, Number(x.rel) || 0)); ph.layer = String(x.layer || '').slice(0, 12);
      if (ph.subject) ph.title = `${ph.title} · ${ph.subject}`.slice(0, 80);
    });
    return n > 0;
  } catch (e) { return false; }
}
function ssiroXmlText(xml = '') {
  return String(xml).replace(/<(w:tab|a:tab|text:tab)\b[^>]*\/?>/g, ' ').replace(/<\/(w:p|a:p|text:p|text:h)>|<(w:br|a:br|text:line-break)\b[^>]*\/?>/g, '\n')
    .replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}
// Old .doc/.ppt: text runs stored as UTF-16 (Hindi too) or plain bytes; keep only runs that read like words
function ssiroLegacyOfficeText(u8) {
  const runs = [], seen = new Set();
  const ok16 = (c) => (c >= 0x20 && c < 0x7f) || (c >= 0x900 && c <= 0x97f) || (c >= 0xa0 && c <= 0xff) || (c >= 0x2010 && c <= 0x2027) || c === 0x0d || c === 0x0b;
  const keep = (t) => { t = t.replace(/[\r\v]+/g, '\n').replace(/[ \t]+/g, ' ').trim(); const letters = (t.match(/[\p{L}\p{M}]/gu) || []).length;
    if (t.length >= 4 && letters / t.length > 0.55 && /[\p{L}]{3}/u.test(t) && !seen.has(t)) { seen.add(t); runs.push(t); } };
  for (let off = 0; off < 2; off++) { let cur = '';
    for (let i = off; i + 1 < u8.length; i += 2) { const c = u8[i] | (u8[i + 1] << 8); if (ok16(c)) cur += String.fromCharCode(c); else { if (cur.length >= 4) keep(cur); cur = ''; } }
    if (cur.length >= 4) keep(cur); }
  let cur = '';
  for (let i = 0; i < u8.length; i++) { const c = u8[i]; if ((c >= 0x20 && c < 0x7f) || c === 0x0d) cur += String.fromCharCode(c); else { if (cur.length >= 8) keep(cur); cur = ''; } }
  return runs.filter(t => !/^(Microsoft|Times New Roman|Arial|Calibri|Normal|Default Paragraph|Title|Heading|Office Theme|PowerPoint|Word\.Document|Root Entry|SummaryInformation|DocumentSummary)/i.test(t)).join('\n').slice(0, 8000);
}
// A PDF whose Hindi text layer is broken: show its pages to a vision AI and have it copy the text exactly
async function ssiroPdfReadByVision(pdf, brokenText, fileName = '') {
  const canVision = getActiveProviders().some(p => VISION_CAPABLE_PROVIDERS.has(p.id));
  if (!canVision) return brokenText;
  showToast('PDF की Hindi टूटी है — AI से पन्ने पढ़वा रहा हूँ…', 'info');
  const pages = Math.min(pdf.numPages, 6);
  const imgs = [];
  for (let i = 1; i <= pages; i++) {
    try {
      const page = await pdf.getPage(i);
      const vp0 = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: Math.min(2.2, 1400 / vp0.width) });
      const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
      await page.render({ canvasContext: cx, viewport: vp }).promise;
      imgs.push({ label: `Page ${i}`, dataUrl: cv.toDataURL('image/jpeg', 0.82) });
    } catch (e) {}
  }
  let out = '';
  for (let k = 0; k < imgs.length; k += 2) {
    try {
      const r = await runMasterAI({
        taskType: 'vision', maxTokens: 4000, timeoutMs: 90000,
        systemPrompt: 'You are an exact OCR reader. Copy ALL the text on these document pages word for word, in reading order. Hindi must be correct Unicode Devanagari with every matra and conjunct right. Do not translate, summarise, explain or add anything. Plain text only, one blank line between pages.',
        userPrompt: `Pages ${k + 1}-${Math.min(k + 2, imgs.length)} of "${fileName}". Copy the text exactly.`,
        images: imgs.slice(k, k + 2),
        demoFallbackFn: () => ''
      });
      if (r?.text && !/^Demo/.test(r.providerUsed || '')) out += String(r.text).replace(/^```\w*\n?|```$/g, '').trim() + '\n\n';
    } catch (e) {}
  }
  if (out.replace(/\s/g, '').length > 80 && ssiroDevaGarble(out) <= 0.15) {
    showToast(`PDF के ${imgs.length} पन्ने AI से ठीक पढ़े गए`, 'success');
    return out;
  }
  return brokenText;
}
function ssiroLoadLib(src) { // heavy libraries (PDF/Word readers) load only when first needed
  window.__libP = window.__libP || {};
  return window.__libP[src] = window.__libP[src] || new Promise((ok) => { const s = document.createElement('script'); s.src = src; s.onload = () => ok(true); s.onerror = () => ok(false); document.head.appendChild(s); });
}
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const hadCtrl = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then(reg => {
      reg.update().catch(() => {});
      // v231: an app left open (phone PWA) also looks for a new version, every 30 min and when it comes back on screen
      setInterval(() => reg.update().catch(() => {}), 30 * 60000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    })
    .catch(() => {});
  const ssiroReloadForUpdate = () => { sessionStorage.setItem('ssiro_sw_reloaded_at', String(Date.now())); try { saveState(); } catch (e) {} location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const last = Number(sessionStorage.getItem('ssiro_sw_reloaded_at') || 0);
    if (!hadCtrl || Date.now() - last < 8000) return;
    // never reload under the owner's fingers: while typing or with a popup open, a small "Update" button waits instead
    const busy = Date.now() - (window.__ssiroLastInputAt || 0) < 60000 || !document.getElementById('modalBackdrop')?.classList.contains('hidden');
    if (!busy && document.visibilityState === 'visible') { ssiroReloadForUpdate(); return; }
    if (document.getElementById('ssiroUpdateBar')) return;
    const b = document.createElement('button');
    b.id = 'ssiroUpdateBar'; b.type = 'button';
    b.className = 'fixed z-[2147483000] left-1/2 -translate-x-1/2 bottom-20 sm:bottom-6 px-4 py-2 rounded-full bg-ink text-white text-xs font-bold shadow-lg flex items-center gap-1.5';
    b.innerHTML = '<i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i><span>New version · Update</span>';
    b.addEventListener('click', ssiroReloadForUpdate);
    document.body.appendChild(b);
    try { lucide.createIcons(); } catch (e) {}
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && document.getElementById('ssiroUpdateBar')) { try { saveState(); } catch (e) {} } }, { once: true });
  });
}
