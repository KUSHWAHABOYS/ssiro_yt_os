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
async function pcQuickConnect() {
  const base = String(state.pcEngine?.url || 'http://127.0.0.1:5050').replace(/\/+$/, ''), pin = (state.pcEngine?.pin || '').trim();
  if (!pin) return false;
  pcQuickConnect.lastCode = 0;
  try {
    let r = await fetch(base + '/api/status', { headers: { 'X-SSIRO-PIN': pin } });
    pcQuickConnect.lastCode = r.status;
    if (r.status === 401) { // fresh engine: pair our PIN once, then retry
      const pr = await fetch(base + '/api/pair', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin }) });
      if (!pr.ok) { pcQuickConnect.lastCode = pr.status; return false; }
      r = await fetch(base + '/api/status', { headers: { 'X-SSIRO-PIN': pin } });
    }
    if (!r.ok) return false;
    state.pcEngine.status = await r.json(); state.pcEngine.connected = true; return true;
  } catch (e) { return false; }
}
function pcEngineFixPopup(err) {
  const m = String(err?.message || ''), pinBad = /PIN|401|403|locked|429/i.test(m), noPin = /Enter 6-digit/i.test(m);
  const steps = noPin ? ['Open pc-engine/studio_config.json (or the black engine window)', 'Copy the 6-digit PIN into the PIN box', 'Press Connect PC']
    : pinBad ? ['PIN is wrong (or locked for 5 min after 5 wrong tries)', 'Copy the PIN shown in the black engine window', 'Paste it in the PIN box and press Connect PC']
    : ['Engine is not running: double-click Start_PC_Engine.bat in the pc-engine folder', 'Keep the black window open', 'Press Connect PC again', 'Still failing? Chrome → Site settings → allow "Local network access" for this app'];
  openModal('PC Engine not connected', `<div class="space-y-2 text-xs text-ink"><ol class="list-decimal pl-4 space-y-1">${steps.map(x => '<li>' + escapeHtml(x) + '</li>').join('')}</ol><div class="text-[10px] text-muted break-words">${escapeHtml(m.slice(0, 120))}</div><button onclick="closeModal()" class="px-3 py-1.5 rounded-lg bg-white border border-warmborder text-[11px] font-bold">Close</button></div>`);
}
const APP_VERSION = 'v123';
function ssiroRestoreTab() { try { const t = localStorage.getItem('ssiro_tab'); if (t && AGENT_MODULES.some(m => m.id === t)) state.activeTab = t; } catch (e) {} window.__tabReady = true; }
function renderAll() {
  if (window.__tabReady) { try { localStorage.setItem('ssiro_tab', state.activeTab); } catch (e) {} }
  destroyCharts();
  renderSidebarNav();
  renderHeaderAndPoolStatus();
  renderLiveLog();
  try { renderDesktopStatusBar(); } catch (e) {}

  const main = document.getElementById('mainContent');
  const views = {
    dashboard: renderDashboardView,
    impact: renderImpactView,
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
    uploads: renderUploadAutopilotView
  };
  main.innerHTML = lightenInlineImages((views[state.activeTab] || renderDashboardView)());
  document.querySelectorAll('input, textarea').forEach(el => el.setAttribute('autocomplete', 'off'));
  if (window.lucide) lucide.createIcons();
  bindViewEvents();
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
    const res = await runMasterAI({
      taskType: 'seo', maxTokens: 120,
      systemPrompt: `Return ONE YouTube title only (no quotes, no explanation) in Hindi (Devanagari, English/Hinglish search words where natural) for a history/archaeology channel: 45-70 characters, main search keyword within the first 40 characters, honest to the video, no clickbait words, no ALL CAPS, emoji at most one and usually none. Use only facts from the input. Match the voice of the channel's best titles.`,
      userPrompt: `Channel's best titles:\n${topChannelTitles(v.id, 5) || '-'}\n\nCurrent title: ${v.title}\nDescription: ${String(v.description || '').slice(0, 500)}`,
      demoFallbackFn: () => ''
    });
    if (!aiOk(res)) { showToast('AI unavailable', 'error'); return; }
    const t = res.text.split('\n').map(x => x.trim()).filter(Boolean)[0].replace(/^["'“”]+|["'“”]+$/g, '').replace(/\*+/g, '').slice(0, 98);
    if (t.length < 20) { showToast('Incomplete AI reply — retry', 'error'); return; }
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

  const dashThumb = document.getElementById('dashOpenThumbLab');
  if (dashThumb) dashThumb.addEventListener('click', () => { state.activeTab = 'thumbnail'; renderAll(); });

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
  document.getElementById('dashFixPrev')?.addEventListener('click', () => {
    const qLen = Math.max(1, getAutoFixQueueVideos(state.videos).length);
    state.dashFixTickerIdx = ((state.dashFixTickerIdx || 0) - 1 + qLen) % qLen;
    renderAll();
  });
  document.getElementById('dashFixNext')?.addEventListener('click', () => {
    const qLen = Math.max(1, getAutoFixQueueVideos(state.videos).length);
    state.dashFixTickerIdx = ((state.dashFixTickerIdx || 0) + 1) % qLen;
    renderAll();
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
        showToast(state.fixHistory[id].archived ? 'Archived to Completed!' : 'Moved back to Active 14d!');
        renderAll();
      }
    });
  });
  document.querySelectorAll('.impact-delete-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-impact-delete');
      if (!id || !state.fixHistory?.[id]) return;
      delete state.fixHistory[id];
      const vidObj = state.videos.find(x => x.id === id);
      if (vidObj) vidObj.applied = false;
      const ch = state.savedChannels.find(c => c.id === state.selectedChannel);
      const chVid = ch?.videos?.find(x => x.id === id);
      if (chVid) chVid.applied = false;
      saveState();
      showToast('Record deleted from Impact & Fixed!');
      renderAll();
    });
  });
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
    if (state.oauth.connected && state.oauth.accessToken && !curAuditCh.realAnalytics) {
      curAuditCh.realAnalytics = await fetchRealChannelAnalytics(state.oauth.accessToken, 28);
    }
    const brain = analyzeChannelDnaAndSkill(curAuditCh, state.videos);
    brain.customNotes = curAuditCh.channelBrain?.customNotes || brain.customNotes || '';
    curAuditCh.channelBrain = brain;
    const sum = curAuditCh.realAnalytics?.summary;
    await refreshVideoHealthAnalytics();
    const dg = channelHealthDigest(state.videos);
    const line = (x) => `"${x.title.slice(0, 60)}" [${x.type}] ${x.health?.label || ''}${x.a28 ? ` views28d=${x.a28.v28} prev28d=${x.a28.p28}${x.a28.imp28 != null ? ` impr=${x.a28.imp28}` : ''}${x.a28.ctr28 != null ? ` ctr=${x.a28.ctr28}%` : ''}${x.a28.avp28 != null ? ` avgViewed=${x.a28.avp28}%` : ''}` : ` views=${x.views}`} seo=${x.health?.seo ?? '-'}`;
    const topVids = [...dg.by.growing, ...dg.by.stable].sort((a, b) => (b.a28?.v28 || b.views || 0) - (a.a28?.v28 || a.views || 0)).slice(0, 5).map(line).join('\n');
    const weakVids = dg.queue.slice(0, 6).map(x => `${line(x)} reasons=${(x.health?.tags || []).join('/')}`).join('\n');
    const statsPrompt = `Channel: ${curAuditCh.title} | Format: ${brain.dominantFormat} | Lang: ${brain.languageTone} | Goal: ${brain.customNotes || 'Channel Growth'}\n` +
      (sum ? `Real 28d channel analytics: ${sum.views} views, ${sum.watchHours} watch hours, avg viewed ${sum.avgRetentionPct}%, +${sum.subsGained}/-${sum.subsLost} subs.\n` : 'No channel analytics (approx only).\n') +
      `Video status counts: growing ${dg.by.growing.length}, stable ${dg.by.stable.length}, slowing ${dg.by.slowing.length}, dead ${dg.by.dead.length}, new ${dg.by.new.length}. Channel CTR ${dg.ctr ?? 'n/a'}%. Fixed videos under 14-day tracking: ${dg.tracking}.\n` +
      `Top videos:\n${topVids || '-'}\nWeak videos needing fix:\n${weakVids || 'NONE — channel is healthy'}\nRetention-only problems: ${dg.contentOnly.length}`;
    const res = await runMasterAI({
      taskType: 'reasoning',
      json: true,
      systemPrompt: 'You are a Chief YouTube Strategist for a Hindi history/research channel. Use ONLY the real numbers given; never invent metrics. If there are no weak videos, say plainly the channel is healthy and do not invent problems. Return STRICT JSON ONLY: {"currentStatus":{"summary":"1-2 crisp Hindi sentences","strengths":["..."],"weaknesses":["..."]},"immediateFixes":[{"title":"...","impact":"CTR/Impressions/Retention","action":"specific Hindi action naming the video"}],"contentPlan":[{"format":"Long Video/Short","topic":"...","hook":"..."}]}',
      userPrompt: statsPrompt,
      demoFallbackFn: () => JSON.stringify(buildRuleBasedAudit(curAuditCh, brain, sum, dg))
    });
    if (/^(Demo|API Error)/.test(res.providerUsed || '')) { res.providerUsed = 'Rule-based (real data)'; res.text = JSON.stringify(buildRuleBasedAudit(curAuditCh, brain, sum, dg)); }
    state.fullAuditReport = `[Multi-Agent Audit via ${res.providerUsed}]\n\n${res.text}`;
    const todayD = new Date().toISOString().slice(0, 10);
    curAuditCh.auditHistory = (curAuditCh.auditHistory || []).filter(x => x.date !== todayD);
    curAuditCh.auditHistory.push({
      date: todayD,
      avgHealth: brain.avgHealth,
      avgSeo: brain.avgSeo,
      views28d: sum?.views || 0,
      focus: brain.weakAreas[0] ? brain.weakAreas[0].slice(0, 28) : 'Growth Steady'
    });
    saveState();
    addLog('Full Audit', `Saved daily audit & trained Channel Brain for ${curAuditCh.title}`, 'emerald');
    showToast(`✅ Daily audit saved (${todayD})`);
    renderAll();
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
    card.addEventListener('click', () => {
      const vidId = card.getAttribute('data-select-vid');
      state.selectedVideoId = vidId;
      const picked = state.videos.find(x => x.id === vidId) || v;
      const y = window.scrollY;
      renderAll();
      window.scrollTo(0, y);
      if (state.activeTab === 'doctor') document.getElementById('doctorDeepXrayCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      openVideoStatusModal(picked);
    });
  });
  if (document.getElementById('doctorRetentionCanvas')) {
    renderRetentionChart('doctorRetentionCanvas', v);
    ensureVideoRealRetentionCurve(v, 'doctorRetentionCanvas');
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

  const docAiBtn = document.getElementById('runDoctorAiBtn');
  if (docAiBtn) docAiBtn.addEventListener('click', () => withButtonLoading(docAiBtn, 'Analyzing...', async () => {
    const h = v.health || {};
    const res = await runMasterAI({
      taskType: 'reasoning',
      maxTokens: 700,
      systemPrompt: 'You are a YouTube growth doctor for a Hindi history/research channel. Use ONLY the real metrics given — never invent numbers. In Hindi, give 3 short bullets: (1) where the video loses (discovery/impressions, click/CTR, or watch/retention) with the number, (2) the single best fix, (3) what NOT to change. If the video is growing or stable, say clearly that it should not be touched. No markdown asterisks.',
      userPrompt: `Title: ${v.title}\nType: ${v.type}, published ${String(v.publishedAt || '').slice(0, 10)}\nStatus: ${h.label || '-'}\nMetrics: ${doctorMetricsLine(v)}\nChannel medians: ${JSON.stringify(buildHealthContext(state.videos)[healthGroup(v)] || {})}\nRule findings: ${(h.reasons || []).join(' | ')}`,
      demoFallbackFn: () => (h.reasons || ['पर्याप्त data नहीं']).map(r => `• ${r}`).join('\n')
    });
    const out = document.getElementById('doctorAiOutput');
    if (!aiOk(res)) {
      const why = getActiveProviders().length ? 'AI अभी व्यस्त था — थोड़ी देर बाद दोबारा दबाएँ (ऊपर नियम वाली जाँच सही है)' : 'No AI key — add in AI Pool';
      if (out) out.innerHTML = `${renderDoctorDiagnosisHtml(v)}<div class="mt-2 text-[10px] text-muted">${why}</div>`;
      out?.querySelectorAll('.dash-fix-now-btn').forEach(b => b.addEventListener('click', () => openFixReviewModal(b.getAttribute('data-dash-fix-now'))));
      return;
    }
    if (out) out.innerHTML = `${renderDoctorDiagnosisHtml(v)}<div class="mt-2 pt-2 border-t border-warmborder"><div class="text-[10px] font-bold text-crimson mb-1">${escapeHtml(res.providerUsed)}</div><div class="text-ink">${formatAiRichHtml(res.text)}</div></div>`;
    out?.querySelectorAll('.dash-fix-now-btn').forEach(b => b.addEventListener('click', () => openFixReviewModal(b.getAttribute('data-dash-fix-now'))));
  }));

  const genPlBtn = document.getElementById('genPlaylistClustersBtn');
  if (genPlBtn) genPlBtn.addEventListener('click', () => withButtonLoading(genPlBtn, 'Grouping...', async () => {
    const stopWords = new Set(['with', 'from', 'that', 'this', 'what', 'when', 'where', 'part', 'full', 'video', 'hindi', 'latest', 'truth', 'shorts', 'short', 'live', '2025', '2026']);
    const clusters = {};
    state.videos.filter(x => x.type !== 'Short').forEach(vid => {
      const words = (vid.title || '').toLowerCase().replace(/[^a-z0-9\u0900-\u097f\s]/gi, ' ').split(/\s+/).filter(w => w.length >= 3 && !stopWords.has(w));
      const tagKey = (vid.tags && vid.tags[0]) ? vid.tags[0] : (words[0] || 'Featured Series');
      const normKey = tagKey.slice(0, 26);
      if (!clusters[normKey]) clusters[normKey] = { name: `${normKey.replace(/\b\w/g, c => c.toUpperCase())} Series`, videoIds: [], sampleTitles: [] };
      clusters[normKey].videoIds.push(vid.id);
      if (clusters[normKey].sampleTitles.length < 3) clusters[normKey].sampleTitles.push(vid.title);
    });
    state.playlistClusters = Object.values(clusters).filter(c => c.videoIds.length >= 2).sort((a, b) => b.videoIds.length - a.videoIds.length).slice(0, 6);
    if (!state.playlistClusters.length && state.videos.length) {
      state.playlistClusters = [{ name: `${state.oauth.channelTitle || 'Channel'} Best Uploads`, videoIds: state.videos.slice(0, 10).map(x => x.id), sampleTitles: state.videos.slice(0, 3).map(x => x.title) }];
    }
    showToast(`${state.playlistClusters.length} playlist groups`);
    renderAll();
  }));

  document.querySelectorAll('.create-yt-pl-btn').forEach(btn => {
    btn.addEventListener('click', () => withButtonLoading(btn, 'Creating...', async () => {
      const idx = Number(btn.getAttribute('data-create-pl-idx'));
      const pl = state.playlistClusters[idx];
      if (!pl) return;
      if (!state.oauth.connected || !state.oauth.accessToken) {
        showToast('Reconnect YouTube to create playlists', 'info');
        openChannelConnectModal();
        return;
      }
      try {
        const res = await fetch('https://www.googleapis.com/youtube/v3/playlists?part=snippet,status', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${state.oauth.accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ snippet: { title: pl.name.slice(0, 140), description: `Auto-organized by SSIRO YT OS (${pl.videoIds.length} videos)` }, status: { privacyStatus: 'public' } })
        });
        if (res.status === 401) { state.oauth.connected = false; state.oauth.accessToken = ''; saveState(); throw new Error('OAuth expired (401)'); }
        if (!res.ok) throw new Error(`Playlist API HTTP ${res.status}`);
        const created = await res.json();
        pl.createdId = created.id;
        let added = 0, failedAdd = 0;
        for (const vidId of pl.videoIds.slice(0, 15)) {
          const r = await fetch('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${state.oauth.accessToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ snippet: { playlistId: created.id, resourceId: { kind: 'youtube#video', videoId: vidId } } })
          }).catch(() => null);
          if (r && r.ok) added++; else failedAdd++;
        }
        addLog('Playlist Organizer', `Created YouTube Playlist "${pl.name}" (${added} videos added${failedAdd ? `, ${failedAdd} failed` : ''})`, failedAdd ? 'amber' : 'emerald');
        showToast(failedAdd ? `"${pl.name}" बनी — ${added} वीडियो जुड़े, ${failedAdd} नहीं जुड़े (quota/permission)` : `Created "${pl.name}" on YouTube! (${added} videos)`, failedAdd ? 'info' : undefined);
        renderAll();
      } catch (err) {
        showToast(`Playlist create failed: ${err.message}`, 'error');
      }
    }));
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
      (async () => {
        try {
          const { needTitle, needDesc, allGood, systemPrompt, userPrompt } = buildProSeoPrompts(v, v.title, v.description, v.tags || [], false);
          if (allGood) return;
          const res = await runMasterAI({ taskType: 'seo', systemPrompt, userPrompt, demoFallbackFn: () => '{}' });
          const r = normalizeSeoAiReply(extractJsonFromAI(res.text), { needTitle, needDesc, needTags: false, origDesc: v.description || '' });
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
            if (state.activeTab === 'seo' && state.selectedVideoId === v.id) renderAll();
          }
        } catch (e) {}
      })();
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
    const aud = auditSeoMetadata(tVal, dVal, tagsArr);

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

  document.getElementById('saveChannelKitBtn')?.addEventListener('click', () => {
    const cleanSocial = normalizeKitBlock(document.getElementById('kitSocialIn')?.value || '', 'social', 8);
    const cleanChannels = normalizeKitBlock(document.getElementById('kitChannelsIn')?.value || '', 'channel', 6);
    if (document.getElementById('kitSocialIn')) document.getElementById('kitSocialIn').value = cleanSocial;
    if (document.getElementById('kitChannelsIn')) document.getElementById('kitChannelsIn').value = cleanChannels;
    state.channelDescKit = {
      socialLinks: cleanSocial,
      otherChannels: cleanChannels,
      disclaimer: document.getElementById('kitDisclaimerIn')?.value.trim() || ''
    };
    saveState();
    showToast('✅ Channel Kit saved (deduplicated + icons)');
  });

  const runSmartSeoUpdate = async (btnEl, surgicalOnly = false) => {
    const curTitle = document.getElementById('seoTitleInput')?.value || v.title || '';
    const curDesc = document.getElementById('seoDescInput')?.value || v.description || '';
    const typedCurTags = (document.getElementById('seoTagsInput')?.value || '').split(',').map(s => s.trim()).filter(Boolean);
    const curTags = typedCurTags.length ? typedCurTags : (v.tags || []);
    const { curAud, needTitle, needDesc, needTags, allGood, systemPrompt, userPrompt } = buildProSeoPrompts(v, curTitle, curDesc, curTags, surgicalOnly);

    if (allGood) {
      showToast('✅ All Good! Title, Description & Tags are already strong');
      return;
    }

    const res = await runMasterAI({
      taskType: 'seo',
      systemPrompt,
      userPrompt,
      maxTokens: needDesc ? 2000 : 700,
      demoFallbackFn: () => ''
    });
    if (!aiOk(res)) { showToast('AI unavailable — add a key or retry', 'error'); return; }
    try {
      const r = normalizeSeoAiReply(extractJsonFromAI(res.text), { needTitle, needDesc, needTags, origDesc: v.description || curDesc });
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
      if (r.comment && !state.chapterPinResult?.pinnedComment) state.chapterPinResult = { ...(state.chapterPinResult || {}), pinnedComment: r.comment };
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
  if (seoGen) seoGen.addEventListener('click', () => withButtonLoading(seoGen, 'Generating...', () => runSmartSeoUpdate(seoGen, false)));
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
    const res = await runMasterAI({
      taskType: 'seo',
      json: true, maxTokens: 500,
      systemPrompt: `Write 3 YouTube title options in Hindi (Devanagari, with English/Hinglish search words where natural) for a history/archaeology channel. Each 45-70 characters, main search keyword within the first 40 characters, honest to the video, no clickbait words, no ALL CAPS, emoji at most one and usually none. Use only facts from the input. Match the voice of the channel's best titles.
Return STRICT JSON array: [{"angle":"Curiosity","title":"..."},{"angle":"Evidence","title":"..."},{"angle":"Question","title":"..."}]`,
      userPrompt: `Channel's best titles:\n${topChannelTitles(v.id, 5) || '-'}\n\nOriginal title: ${v.title}\nDescription: ${(v.description || '').slice(0, 600)}`,
      demoFallbackFn: () => ''
    });
    if (!aiOk(res)) { showToast('AI unavailable', 'error'); return; }
    try {
      const m = res.text.match(/\[[\s\S]*\]/);
      const arr = JSON.parse(m ? m[0] : res.text);
      if (Array.isArray(arr) && arr.length) state.abTitles = arr.slice(0, 3);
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
    state.chapterPinResult = { chapters: ok.length >= 3 ? ok.join('\n') : '', pinnedComment: String(parsed.pinnedComment || '').trim() };
    showToast(ok.length >= 3 ? `Chapters (${ok.length}) + pin comment ready` : 'Pin comment ready (no timestamps for chapters)');
    renderAll();
  }));
  document.getElementById('insertChaptersBtn')?.addEventListener('click', () => {
    if (!state.chapterPinResult?.chapters) return;
    const dIn = document.getElementById('seoDescInput');
    const curDesc = (dIn?.value || v.optimizedDescription || '').trim();
    const updated = `${curDesc}\n\n⏱️ Chapters:\n${state.chapterPinResult.chapters}`.slice(0, 4800);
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
  const pcFetch = async (path, opts = {}) => {
    const base = (state.pcEngine.url || 'http://127.0.0.1:5050').replace(/\/+$/, '');
    const pin = (state.pcEngine.pin || '').trim();
    if (!pin) throw new Error('Enter 6-digit PIN from pc-engine/studio_config.json');
    const res = await fetch(`${base}${path}`, {
      ...opts,
      headers: { 'Content-Type': 'application/json', 'X-SSIRO-PIN': pin, ...(opts.headers || {}) }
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
  };
  const pcConnBtn = document.getElementById('pcEngineConnectBtn');
  if (pcConnBtn) pcConnBtn.addEventListener('click', () => withButtonLoading(pcConnBtn, 'Checking...', async () => {
    try {
      saveState();
      if (/^\d{6}$/.test(state.pcEngine.pin || '')) await pcQuickConnect();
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
    const srcUrl = (document.getElementById('clipYoutubeUrlIn')?.value || state.clipperLab.sourceUrl || '').trim();
    if (!srcUrl) { showToast('Paste YouTube URL first!', 'error'); return; }
    try {
      const { job_id } = await pcFetch('/api/scout/analyze', { method: 'POST', body: JSON.stringify({ url: srcUrl, title: v.title || 'YouTube Video' }) });
      showToast('Fetching real subtitles & AI plan on PC Engine...');
      await pollPcJob(job_id, async (j) => {
        if (j.status === 'error') { showToast(j.error || 'Analyze failed', 'error'); return; }
        if (j.transcript) {
          v.transcript = j.transcript;
          state.clipperLab.customTranscript = j.transcript;
        }
        if (j.plan) {
          const allClips = [
            ...(j.plan.long_debates || []).map((d, idx) => ({ id: `pc_d_${idx}`, kind: 'debate_part', label: d.title || `Debate ${idx+1}`, start: d.start, end: d.end, score: 92, reason: d.summary || '', bleeps: d.bleeps || [] })),
            ...(j.plan.viral_shorts || []).map((s, idx) => ({ id: `pc_s_${idx}`, kind: 'short', label: s.title || `Short ${idx+1}`, start: s.start, end: s.end, score: 95, reason: s.summary || '', bleeps: s.bleeps || [] }))
          ];
          if (allClips.length) {
            v.clips = allClips;
            state.clipperLab.studioTimestamps = allClips.map(c => `${c.start}-${c.end} | ${c.label}${c.bleeps?.length ? ` | BLEEP:${c.bleeps.join(',')}` : ''}`).join('\n');
          }
        }
        showToast(j.warning || 'Real subtitles & clips loaded from PC Engine!');
      });
    } catch (err) { showToast(err.message, 'error'); }
  }));
  const pcExtractBtn = document.getElementById('pcEngineExtractBtn');
  if (pcExtractBtn) pcExtractBtn.addEventListener('click', () => withButtonLoading(pcExtractBtn, 'Cutting...', async () => {
    const srcUrl = (document.getElementById('clipYoutubeUrlIn')?.value || state.clipperLab.sourceUrl || '').trim();
    const tsRaw = (document.getElementById('clipStudioTsIn')?.value || state.clipperLab.studioTimestamps || '').trim()
      || v.clips.filter(c => c.kind !== 'cut').map(c => `${c.start}-${c.end} | ${c.label}`).join('\n');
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
    btn.addEventListener('click', async () => {
      const cid = btn.getAttribute('data-sb-clip');
      const clip = v.clips.find(x => x.id === cid);
      if (!clip) return;
      const oldLbl = btn.textContent; btn.textContent = 'Building...';
      const cs = tsToSec(clip.start), ce = tsToSec(clip.end);
      const part = String(v.transcript || '').split('\n').filter(l => { const m = l.match(/(\d{1,2}:\d{2}(?::\d{2})?)/); if (!m) return false; const t = tsToSec(m[1]); return t >= cs - 5 && t <= ce + 5; }).join('\n');
      const res = await runMasterAI({
        taskType: 'reasoning',
        systemPrompt: 'Create a clean second-by-second video editing storyboard in Hindi/Hinglish specifying timestamps, font (Khand/Poppins), graphics/B-roll, SFX, and bleep spots if needed. Keep lines short and clean, ZERO markdown asterisks (*** or ###).',
        userPrompt: `Clip: ${clip.label} (${clip.start}-${clip.end})\nTranscript of this clip:\n${(part || String(v.transcript || '')).slice(0, 6000)}`,
        demoFallbackFn: () => ''
      });
      if (!aiOk(res)) { btn.textContent = oldLbl; showToast('AI unavailable', 'error'); return; }
      state.clipperLab.storyboards[cid] = `[AI Storyboard via ${res.providerUsed}]\n${res.text}`;
      showToast('Second-by-second storyboard ready!');
      renderAll();
    });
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
    if (!state.videos.length) {
      state.videos.push({ id: 'studio_batch', channelId: state.selectedChannel, title: state.clipperLab.localVideoName || 'SSIRO Studio Batch', optimizedTitle: '', description: '', optimizedDescription: '', tags: [], optimizedTags: [], hashtags: [], optimizedHashtags: [], views: 0, ctr: 0, predictedCtr: 0, avgRetention: 0, duration: 'Batch', type: 'Studio', healthScore: 80, status: 'healthy', issues: [], retentionCurve: [100,80,70,60], retentionLabels: ['0%','33%','66%','100%'], thumbBg: 'from-zinc-900 to-stone-800', thumbTextOld: 'BATCH', thumbTextNew: 'NEW', applied: false, transcript: state.clipperLab.customTranscript || '', clips: parsed });
      state.selectedVideoId = 'studio_batch';
    } else {
      v.clips = parsed;
    }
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
    openModal('🔒 Backup', `
      <p class="text-xs text-muted">Backup password (encrypts your keys):</p>
      <input id="vaultExportPassIn" type="password" placeholder="Set Backup Encryption Password (min 4 chars)..." class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs" />
      <div class="flex justify-end gap-2 pt-2">
        <button id="confirmExportVaultBtn" class="px-4 py-2 rounded-xl text-xs font-bold bg-ink text-white">Download Encrypted Backup</button>
      </div>
    `);
    document.getElementById('confirmExportVaultBtn').addEventListener('click', async () => {
      const pass = (document.getElementById('vaultExportPassIn')?.value || '').trim();
      if (pass.length < 4) { showToast('Password must be at least 4 characters', 'error'); return; }
      try {
        const backup = {
          providers: state.providers.map(p => ({ id: p.id, apiKey: p.apiKey, model: p.model })),
          oauth: { clientId: state.oauth.clientId, ytApiKey: state.oauth.ytApiKey },
          customLogo: state.customLogo,
          hostPhoto: state.thumbLab.hostPhoto
        };
        const encrypted = await aesEncryptPayload(JSON.stringify(backup), pass);
        downloadFile('ssiro_yt_os_encrypted_vault.json', JSON.stringify({ version: 2, alg: 'AES-GCM-PBKDF2', encrypted }, null, 2), 'application/json');
        closeModal();
      } catch (err) { showToast(`Export error: ${err.message}`, 'error'); }
    });
  });
  const wipeBtn = document.getElementById('wipeAllDataBtn');
  if (wipeBtn) wipeBtn.addEventListener('click', () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(CORE_STORAGE_KEY);
      localStorage.removeItem(MEDIA_STORAGE_KEY);
      sessionStorage.removeItem('ssiro_pc_pin'); localStorage.removeItem('ssiro_pc_pin_e');
    } catch (e) {}
    idbClearSnapshot();
    state.providers.forEach(p => { p.apiKey = ''; p.status = 'idle'; });
    state.oauth = { clientId: '', accessToken: '', connected: false, channelTitle: '', ytApiKey: '', quickHandle: '' };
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
    const applyBackupObj = (data) => {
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
        openModal('Decrypt Vault Backup', `
          <p class="text-xs text-muted">Backup password:</p>
          <input id="vaultImportPassIn" type="password" placeholder="Enter Backup Password..." class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs" />
          <div class="flex justify-end gap-2 pt-2">
            <button id="confirmImportVaultBtn" class="px-4 py-2 rounded-xl text-xs font-bold bg-crimson text-white">Unlock &amp; Restore</button>
          </div>
        `);
        document.getElementById('confirmImportVaultBtn').addEventListener('click', async () => {
          const pass = (document.getElementById('vaultImportPassIn')?.value || '').trim();
          try {
            const plain = await aesDecryptPayload(parsed.encrypted, pass);
            applyBackupObj(JSON.parse(plain));
            closeModal();
          } catch (decErr) { showToast('Wrong password or corrupted backup', 'error'); }
        });
      } else {
        applyBackupObj(parsed);
      }
    } catch (err) {
      showToast('Invalid Vault JSON file', 'error');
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
    const ex = state.videos.findIndex(x => x.id === vidId);
    if (ex >= 0) state.videos[ex] = newVid;
    else state.videos.unshift(newVid);
    state.selectedVideoId = vidId;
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
    const sourceFacts = tl.inputMode === 'video'
      ? [v?.description && `Description:\n${String(v.description).slice(0, 1500)}`, v?.transcript && `Transcript:\n${v.transcript}`].filter(Boolean).join('\n\n') || (v?.title || '')
      : link ? link.facts : (tl.docText || tl.manualTitle || '');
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
      if (!YT_THUMB_FORMATS_DB[fId]) return;
      const y = window.scrollY;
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
    state.thumbLab.subStyleId = e.target.value;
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
  if (document.getElementById('thumbRefSection')) bindRefAndBrandEvents();
  const tlFont = document.getElementById('thumbFontSel');
  if (tlFont) tlFont.addEventListener('change', e => {
    state.thumbLab.selectedFont = e.target.value;
    rebuildThumbVariantsIfReady();
    renderAll();
  });
  const tlSize = document.getElementById('thumbSizeSel');
  if (tlSize) tlSize.addEventListener('change', e => { state.thumbLab.sizeRatio = e.target.value; rebuildThumbVariantsIfReady(); renderAll(); });
  const tlTitleIn = document.getElementById('tlManualTitleInput');
  if (tlTitleIn) tlTitleIn.addEventListener('input', e => {
    const tl = state.thumbLab;
    tl.manualTitle = e.target.value; tl.autoSetupDone = false;
    // The brief the AI wrote for the OLD title must not be used as facts for the new one
    if (tl.docAutoKey && tl.docAutoKey !== tl.manualTitle) { tl.docText = ''; tl.docAutoKey = ''; }
  });
  const tlBriefIn = document.getElementById('tlTopicBriefIn');
  if (tlBriefIn) tlBriefIn.addEventListener('input', e => { state.thumbLab.docText = e.target.value; state.thumbLab.docAutoKey = ''; });
  const tlDocPrev = document.getElementById('tlDocTextPreview');
  if (tlDocPrev) tlDocPrev.addEventListener('input', e => { state.thumbLab.docText = e.target.value; state.thumbLab.docAutoKey = ''; });

  // Client-side PDF (with real embedded XObject photo extraction) / PPTX / Word / Text extraction + Auto Title pick
  const tlDocUp = document.getElementById('tlDocUploadInput');
  if (tlDocUp) tlDocUp.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    state.thumbLab.docName = file.name;
    showToast(`Reading ${file.name}...`, 'info');
    try {
      const ext = file.name.split('.').pop().toLowerCase();
      let extracted = '';
      const docPhotos = [];
      if (!state.thumbLab.wikiDataUrlCache) state.thumbLab.wikiDataUrlCache = {};
      if (!Array.isArray(state.thumbLab.selectedWikiUrls)) state.thumbLab.selectedWikiUrls = [];

      if (ext === 'pdf') await ssiroLoadLib('./vendor/pdf.min.js');
      if (ext === 'docx') await ssiroLoadLib('./vendor/mammoth.browser.min.js');
      if (ext === 'pdf' && window.pdfjsLib) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.js';
        const buf = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
        const maxPages = Math.min(pdf.numPages, 12);
        for (let i = 1; i <= maxPages; i++) {
          const page = await pdf.getPage(i);
          const tc = await page.getTextContent();
          extracted += tc.items.map(it => it.str).join(' ') + '\n';
          if (docPhotos.length < 6) {
            try {
              const ops = await page.getOperatorList();
              const paintOp = pdfjsLib.OPS?.paintImageXObject;
              for (let j = 0; j < ops.fnArray.length && docPhotos.length < 6; j++) {
                if (ops.fnArray[j] !== paintOp) continue;
                const imgName = ops.argsArray[j]?.[0];
                if (!imgName) continue;
                const imgObj = await new Promise(res => {
                  try { page.objs.get(imgName, v => res(v)); } catch (e) { res(null); }
                });
                if (!imgObj || !imgObj.data || (imgObj.width || 0) < 140 || (imgObj.height || 0) < 120) continue;
                const cv = document.createElement('canvas');
                cv.width = imgObj.width; cv.height = imgObj.height;
                const cctx = cv.getContext('2d');
                const imgData = cctx.createImageData(imgObj.width, imgObj.height);
                const src = imgObj.data;
                if (src.length === imgObj.width * imgObj.height * 4) imgData.data.set(src);
                else if (src.length === imgObj.width * imgObj.height * 3) {
                  for (let p = 0, q = 0; p < src.length; p += 3, q += 4) {
                    imgData.data[q] = src[p]; imgData.data[q + 1] = src[p + 1]; imgData.data[q + 2] = src[p + 2]; imgData.data[q + 3] = 255;
                  }
                } else continue;
                cctx.putImageData(imgData, 0, 0);
                const px = imgData.data; let wCnt = 0; const step = 12;
                for (let k = 0; k < px.length; k += 4 * step) if (px[k] > 235 && px[k + 1] > 235 && px[k + 2] > 235) wCnt++;
                if (wCnt / (px.length / (4 * step)) > 0.85) continue;
                const dUrl = cv.toDataURL('image/jpeg', 0.88);
                const idKey = `pdf_obj_${i}_${j}_${Date.now()}`;
                state.thumbLab.wikiDataUrlCache[idKey] = dUrl;
                docPhotos.push({ url: idKey, thumb: dUrl, title: `PDF Photo p.${i}`, source: 'PDF' });
              }
            } catch (e) {}
          }
        }
      } else if ((ext === 'pptx' || ext === 'ppsx') && window.JSZip) {
        const zip = await JSZip.loadAsync(await file.arrayBuffer());
        const slideFiles = Object.keys(zip.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/i.test(n)).sort();
        for (const sf of slideFiles.slice(0, 18)) {
          const xml = await zip.files[sf].async('string');
          extracted += xml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() + '\n';
        }
        const mediaFiles = Object.keys(zip.files).filter(n => /^ppt\/media\/.+\.(png|jpe?g|webp)$/i.test(n)).slice(0, 6);
        for (let m = 0; m < mediaFiles.length; m++) {
          try {
            const b64 = await zip.files[mediaFiles[m]].async('base64');
            const mime = mediaFiles[m].endsWith('.png') ? 'image/png' : 'image/jpeg';
            const dUrl = `data:${mime};base64,${b64}`;
            const idKey = `pptx_img_${m}_${Date.now()}`;
            state.thumbLab.wikiDataUrlCache[idKey] = dUrl;
            docPhotos.push({ url: idKey, thumb: dUrl, title: `Slide Photo ${m + 1}`, source: 'PPTX' });
          } catch (e) {}
        }
      } else if (ext === 'docx' && window.mammoth) {
        const buf = await file.arrayBuffer();
        const res = await mammoth.extractRawText({ arrayBuffer: buf });
        extracted = res.value || '';
      } else {
        extracted = await file.text();
      }
      if (docPhotos.length) {
        state.thumbLab.wikiImages = [...docPhotos, ...(state.thumbLab.wikiImages || [])].slice(0, 12);
        docPhotos.forEach(dp => {
          if (state.thumbLab.selectedWikiUrls.length < 4 && !state.thumbLab.selectedWikiUrls.includes(dp.url)) {
            state.thumbLab.selectedWikiUrls.push(dp.url);
          }
        });
      }
      state.thumbLab.docText = extracted.trim().slice(0, 6000); state.thumbLab.docAutoKey = '';
      // AI reads uploaded PDF/DOCX and auto-picks the best Video Title if available
      if (state.thumbLab.docText.length > 40 && getActiveProviders().length) {
        try {
          const tRes = await runMasterAI({
            taskType: 'reasoning',
            systemPrompt: 'Read this document and return STRICT JSON ONLY: {"videoTitle":"55-70 char compelling Hindi/Hinglish YouTube title based strictly on this document"}',
            userPrompt: state.thumbLab.docText.slice(0, 2600),
            demoFallbackFn: () => '{}'
          });
          const tp = extractJsonFromAI(tRes.text);
          if (tp?.videoTitle) state.thumbLab.manualTitle = String(tp.videoTitle).trim();
        } catch (e) {}
      }
      saveState();
      showToast(`Extracted ${state.thumbLab.docText.length} chars${docPhotos.length ? ` + ${docPhotos.length} real photos` : ''} from ${file.name}!`);
      renderAll();
    } catch (err) {
      showToast(`File read error: ${err.message}`, 'error');
    }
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
        let tag = 'auto';
        if (canVision) {
          const r = await runMasterAI({
            taskType: 'vision', json: true, maxTokens: 120, timeoutMs: 30000,
            systemPrompt: 'Classify this photo of a YouTube creator. Return STRICT JSON ONLY: {"type":"single|chart","expression":"shock|confident|curious|smile|serious"}. "chart" = one image containing a grid/collage of many photos of the same person.',
            userPrompt: 'Classify the photo.',
            images: [{ dataUrl, label: 'Creator photo' }],
            demoFallbackFn: () => '{}'
          });
          const j = extractJsonFromAI(r.text || '') || {};
          tag = j.type === 'chart' ? 'chart' : (THUMB_BANK_TAGS[j.expression] ? j.expression : 'auto');
        }
        tl.hostBank.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), dataUrl, tag });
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

  // Hook & Concept Switchers
  document.querySelectorAll('.pick-hook-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      state.thumbLab.lockedHookIdx = Number(btn.getAttribute('data-pick-hook')) || 0;
      state.thumbLab.customLockedHook = '';
      rebuildThumbVariantsIfReady();
      renderAll();
    });
  });
  document.getElementById('useAll3HooksBtn')?.addEventListener('click', () => {
    state.thumbLab.lockedHookIdx = 'all';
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
    const pj = window.SSIRO_Progress ? SSIRO_Progress.begin('थंबनेल बना रहा है', { step: 'शुरू कर रहा है…' }) : null;
    try {
      const out = await runThumbFullSetupCore(o, pj);
      if (pj && out === false) pj.fail('पहले Title / PDF / Video चुनें');
      else if (pj) pj.done(`${state.thumbLab.concepts?.length || 0} कॉन्सेप्ट + ${state.thumbLab.selectedWikiUrls?.length || 0} फ़ोटो तैयार`);
    } catch (e) { if (pj) pj.fail('⚠️ ' + String(e?.message || e).slice(0, 80)); throw e; }
  };
  const runThumbFullSetupCore = async ({ fresh = false } = {}, pj = null) => {
    let ctx = await getActiveThumbContextAsync();
    const tl = ctx.tl;
    if (!ctx.topicTitle && !ctx.sourceFacts) { showToast('पहले Title / PDF / Video चुनें', 'error'); return false; }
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
    stepLbl('1/3 विषय समझ रहा…', 'टॉपिक समझ रहा है (1/3)', 2, 30);
    try {
      const res = await runMasterAI({
        taskType: 'seo', json: true, maxTokens: 1200, deadlineMs: 45000, fresh,
        systemPrompt: 'Return STRICT JSON ONLY: {"summary":"2-3 sentence Hindi description of what this video is about (only facts present in the title/material)","format":"<one id from the list>","intent":"exposing|shock|tribute|debate|documentary","expression":"shock|confident|curious|smile|serious","photoQueries":["2-3 DIFFERENT English Wikimedia-Commons-style search queries using the exact proper nouns of the subject (e.g. \"Ashoka Rock Edict Girnar\", \"Gautama Buddha statue Sarnath\", \"Brahmi inscription Sanchi\"); most specific first"],"photoSubjects":[{"name":"exact English Wikipedia article title of a real thing this video is about (the book, historical person / mahapurush, inscription, site, artifact)","kind":"person|book|inscription|site|artifact|deity"}],"bookQuery":"English book title/author if a book is central else empty","secondPerson":"English name of the opposing/other historical or public figure if the video is a reply/debate, else empty","sceneMode":"reply_two_person|support_two_person|mahapurush_tribute|single_host_evidence","refQuery":"short Hindi or English YouTube search keywords to find high-performing thumbnails on this exact topic"}. Formats: ' + fmts.map(f => `${f.id} = ${f.name} (${f.shortDesc || ''})`).join('; '),
        userPrompt: `Title: ${ctx.topicTitle}\nMaterial: ${sampleThumbSource(ctx.sourceFacts, 3500)}`,
        demoFallbackFn: () => '{}'
      });
      const p = extractJsonFromAI(res.text);
      if (p && typeof p === 'object') plan = p;
    } catch (e) {}
    // 1. summary / description
    if (plan.summary) {
      tl.aiSummary = String(plan.summary).trim();
      if ((tl.inputMode !== 'doc' || !tl.docText) && !ctx.tl.linkSource) { tl.docText = tl.aiSummary; tl.docAutoKey = ctx.topicTitle; }
    }
    // 2. format + intent + face expression
    const fm = fmts.find(f => f.id === plan.format);
    if (fm) { tl.formatId = fm.id; tl.subStyleId = fm.subStyles?.[0]?.id || tl.subStyleId; }
    if (['exposing', 'shock', 'tribute', 'debate', 'documentary'].includes(plan.intent)) tl.intent = plan.intent;
    // auto-setup only gives a soft hint; each layout concept still picks the face that fits it (the user's own pick always wins)
    if (plan.expression && THUMB_BANK_TAGS[plan.expression]) tl.expressionAuto = plan.expression;
    saveState();
    // 3 + 4. design reference search and internet photos run IN PARALLEL (faster)
    tl.selectedWikiUrls = (tl.selectedWikiUrls || []).filter(u => String(u).startsWith('data:image/') && tl.wikiImages?.some(w => w.url === u && w.source === 'My photo'));
    const queries = (Array.isArray(plan.photoQueries) ? plan.photoQueries : [plan.photoQuery]).map(q => String(q || '').trim()).filter(Boolean);
    tl.wikiQuery = queries[0] || tl.wikiQuery || '';
    stepLbl('2/3 फ़ोटो + रेफ़रेंस…', 'फ़ोटो और रेफ़रेंस ढूँढ रहा है (2/3)', 30, 55);
    await Promise.all([
      (async () => {
        if (tl.refId === 'none') return;
        tl.refId = 'auto';
        try { await findTopicViralRefs(plan.refQuery || ctx.topicTitle, { max: 4, silent: true }); } catch (e) {}
      })(),
      (async () => {
        try {
          await smartAutoFetchBestWebPhotos(ctx.topicTitle, tl.aiSummary || ctx.sourceFacts, tl, queries.length ? { queries, bookQuery: plan.bookQuery, secondPerson: plan.secondPerson, sceneMode: plan.sceneMode, subjects: plan.photoSubjects } : '');
        } catch (e) {}
      })()
    ]);
    if ((tl.selectedWikiUrls || []).length > 3) tl.selectedWikiUrls = tl.selectedWikiUrls.slice(0, 3);
    // 5. hooks + 6 concepts using all of the above
    ctx = getActiveThumbContext();
    const curVid = tl.inputMode === 'video' ? getSelectedVideo() : null;
    const counterHint = curVid?.thumbAudit?.weaknesses?.length ? `Old thumbnail flaws to COUNTER: ${curVid.thumbAudit.weaknesses.join('; ')}` : '';
    stepLbl('3/3 हुक + 6 कॉन्सेप्ट…', 'हुक और 6 कॉन्सेप्ट बना रहा है (3/3)', 55, 97);
    let provUsed = '';
    try { provUsed = await generateThumbConceptsAndVariantsCore({ topicTitle: ctx.topicTitle, sourceFacts: ctx.sourceFacts, cls: ctx.cls, tl, counterHint }); }
    finally { delete tl.__freshRun; }
    tl.handoffBanner = '';
    addLog('Thumbnail Lab', `Built ${tl.concepts?.length || 0} concepts + A/B/C (${provUsed || 'AI'})`, 'emerald');
    if (Array.isArray(tl.hooksPreview) && tl.hooksPreview.length) {
      let bi = 0, bs = -1;
      tl.hooksPreview.forEach((h, i) => { const s = Number(h?.score || 0); if (s > bs) { bs = s; bi = i; } });
      tl.lockedHookIdx = bi; tl.customLockedHook = '';
    }
    tl.selectedConceptIdx = 0;
    tl.autoSetupDone = true;
    tl.autoSetupKey = ctx.topicTitle;
    rebuildThumbVariantsIfReady();
    saveState();
    if (tl.hookWarn) showToast('⚠️ ' + tl.hookWarn, 'info');
    showToast(`✅ ${tl.concepts?.length || 0} concepts, ${tl.selectedWikiUrls?.length || 0} photos — prompt ready`);
    renderAll();
    setTimeout(() => document.querySelector('[data-bridge-var^="chatgpt:"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250);
  };
  const runTlBtn = document.getElementById('runAgentThumbPipelineBtn');
  if (runTlBtn) runTlBtn.addEventListener('click', () => withButtonLoading(runTlBtn, 'Working…', async () => {
    const { tl, topicTitle, sourceFacts } = await getActiveThumbContextAsync();
    if (!topicTitle && !sourceFacts) { showToast('पहले Title / PDF / Video चुनें', 'error'); return; }
    if (tl.autoSetupDone && tl.concepts?.length && (!tl.autoSetupKey || tl.autoSetupKey === topicTitle)) {
      // same topic: keep the user's choices and only rewrite the prompts
      tl.generatedImages = {};
      rebuildThumbVariantsIfReady();
      saveState();
      showToast(`✅ Prompt updated — Concept ${(tl.selectedConceptIdx || 0) + 1}`);
      renderAll();
      setTimeout(() => document.querySelector('[data-bridge-var^="chatgpt:"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250);
      return;
    }
    await runThumbFullSetup();
  }));
  const freshBtn = document.getElementById('thumbFreshIdeasBtn');
  if (freshBtn) freshBtn.addEventListener('click', () => withButtonLoading(freshBtn, 'Working…', async () => { state.thumbLab.autoSetupDone = false; await runThumbFullSetup({ fresh: true }); }));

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
    const files = Array.from(e.target.files || []).slice(0, 3);
    if (!files.length) return;
    const tl = state.thumbLab;
    if (!Array.isArray(tl.selectedWikiUrls)) tl.selectedWikiUrls = [];
    if (!Array.isArray(tl.wikiImages)) tl.wikiImages = [];
    if (!tl.wikiDataUrlCache) tl.wikiDataUrlCache = {};
    try {
      for (const f of files) {
        const d = await compressImageFile(f, 1000, 0.88);
        tl.wikiDataUrlCache[d] = d;
        tl.wikiImages.unshift({ url: d, thumb: d, title: 'My photo', source: 'My photo' });
        tl.selectedWikiUrls.unshift(d);
      }
      tl.selectedWikiUrls = tl.selectedWikiUrls.slice(0, 3);
      try { saveState(); } catch (err) {}
      rebuildThumbVariantsIfReady();
      showToast(`✅ ${files.length} अपनी फ़ोटो जुड़ गई (अब कुल ${tl.selectedWikiUrls.length} अटैच)`);
      renderAll();
    } catch (err) { showToast('Photo error: ' + err.message, 'error'); }
  });
  const wikiBtn = document.getElementById('wikiSearchBtn');
  if (wikiBtn) wikiBtn.addEventListener('click', () => withButtonLoading(wikiBtn, 'Searching...', async () => {
    const tl = state.thumbLab;
    const modeFallback = tl.inputMode === 'title' ? tl.manualTitle : (tl.inputMode === 'doc' ? (tl.docName || tl.docText.slice(0, 120)) : v.title);
    const typedQ = (document.getElementById('wikiSearchInput')?.value || '').trim();
    try {
      const imgs = await smartAutoFetchBestWebPhotos(modeFallback || typedQ, tl.docText || v.description || v.transcript || '', tl, typedQ);
      saveState();
      rebuildThumbVariantsIfReady();
      showToast(imgs.length ? `✅ Found ${imgs.length} photos (${tl.selectedWikiUrls.length} AI picked)!` : 'No photos found — try broader English/Hindi keywords', imgs.length ? 'success' : 'info');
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
        if (arr.length >= 3) { arr.shift(); showToast('3 max: oldest photo replaced', 'info'); }
        arr.push(img.url);
        showToast(`✓ Photo selected (${arr.length}/3)`, 'info');
        urlToCompressedDataUrl(img.url, 900).then(d => {
          if (d) { state.thumbLab.wikiDataUrlCache = { ...(state.thumbLab.wikiDataUrlCache || {}), [img.url]: d }; showToast(`✓ Photo ${arr.length}/3 ready`); }
          else showToast('Download failed — pick another', 'error');
        }).catch(() => showToast('Download failed — pick another', 'error'));
      }
      saveState();
      rebuildThumbVariantsIfReady();
      renderAll();
      window.scrollTo(0, y);
    });
  });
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
      if (Array.isArray(state.thumbLab.selectedWikiUrls)) state.thumbLab.selectedWikiUrls.splice(idx, 1);
      saveState();
      rebuildThumbVariantsIfReady();
      renderAll();
      window.scrollTo(0, y);
    });
  });

  // Shared helper to collect real DataURL images (Host + Font Blueprint + Opponent + converted Wiki/PDF URLs)
  const buildStrictPrompt = (vr) => {
    const tl = state.thumbLab;
    // Rebuild fresh so the prompt always matches the photos attached right now
    const ctx = tl._lastPromptCtx;
    if (ctx) vr.prompt = buildVariantPromptFromData(vr, ctx.title, ctx.facts, ctx.cls, tl);
    if (typeof markThumbConceptUsed === 'function') markThumbConceptUsed(tl);
    return vr.prompt;
  };
  const collectAttachedThumbImages = async (vr) => {
    const tl = state.thumbLab;
    const fontFam = getThumbFontName(state.thumbLab).replace(' Bold', '');
    const fontPng = renderFontBlueprintDataUrl(`${vr.hook1} | ${vr.hook2}`, fontFam, tl.lineMode || '2line');
    const wikiDataUrls = await Promise.all((tl.selectedWikiUrls || []).slice(0, 3).map(u => urlToCompressedDataUrl(u, 900)));
    const hp = getThumbHostPick(tl, null, vr);
    return [hp.photo, hp.chart, (tl.textMode || 'ai') === 'overlay' ? null : fontPng, tl.opponentPhoto, activeRefImage(tl), ...wikiDataUrls].filter(s => s && String(s).startsWith('data:image/')).slice(0, 7);
  };

  // Direct In-App AI Image Generation (Nano Banana 2.1 / 3.1 / 2.5 + OpenRouter fallback)
  document.querySelectorAll('.gen-img-var-btn').forEach(btn => {
    btn.addEventListener('click', () => withButtonLoading(btn, 'Generating 8K...', async () => {
      const vid = btn.getAttribute('data-gen-img');
      const vr = state.thumbLab.variants.find(x => x.id === vid);
      if (!vr) return;
      const gemKey = state.providers.find(p => p.id === 'gemini' && p.apiKey)?.apiKey || '';
      const orKey = state.providers.find(p => p.id === 'openrouter' && p.apiKey)?.apiKey || '';
      const cleanPrompt = stripPromptGatesForDirectApi(buildStrictPrompt(vr));
      const allImgs = await collectAttachedThumbImages(vr);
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
        state.thumbLab.slots[idx] = imgUrl;
        state.thumbLab.winnerSlot = idx;
        showToast(`Variant ${vid} loaded into Test Arena Slot ${vid}!`);
        renderAll();
      }
    });
  });

  document.querySelectorAll('.copy-var-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const vr = state.thumbLab.variants.find(x => x.id === btn.getAttribute('data-copy-var'));
      if (vr) copyText(buildStrictPrompt(vr), `Variant ${vr.id} Pro Prompt copied!`);
    });
  });

  const openBridgeDispatchModal = (target, vr, fullP, imgsPromise) => {
    const label = target === 'gemini' ? 'Gemini' : 'ChatGPT';
    const targetUrl = target === 'gemini'
      ? 'https://gemini.google.com/app'
      : `https://chatgpt.com/?q=${encodeURIComponent(fullP.slice(0, 3200))}`;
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
        <details class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder text-[11px] text-muted">
          <summary class="cursor-pointer font-bold text-ink">Chrome Bridge Extension Setup</summary>
          <p class="mt-1 leading-relaxed">Open <code>chrome://extensions</code> → enable Developer Mode → click <strong>Load unpacked</strong> and select the <code>chrome-bridge-extension</code> folder to auto-attach prompts and photos inside ChatGPT and Gemini.</p>
        </details>
      </div>
    `);
    document.getElementById('bdCopyPromptBtn')?.addEventListener('click', () => copyText(fullP, 'Prompt copied!'));

    const renderImgsInModal = async () => {
      const imgs = await imgsPromise;
      sendToChromeBridgeExtension(target, fullP, [...imgs, ...fontFilesNow]);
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

  document.querySelectorAll('.bridge-var-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const [target, vid] = btn.getAttribute('data-bridge-var').split(':');
      const vr = state.thumbLab.variants.find(x => x.id === vid);
      if (!vr) return;
      const fullP = buildStrictPrompt(vr);
      const tl = state.thumbLab;
      const fontFamNow = getThumbFontName(state.thumbLab).replace(' Bold', '');
      const fontPngNow = renderFontBlueprintDataUrl(`${vr.hook1} | ${vr.hook2}`, fontFamNow, tl.lineMode || '2line');

      // Use pre-cached DataURLs so images are ready SYNCHRONOUSLY before opening ChatGPT/Gemini
      const wikiCached = (tl.selectedWikiUrls || []).slice(0, 3).map(u => tl.wikiDataUrlCache?.[u]).filter(Boolean);
      const hpNow = getThumbHostPick(tl, null, vr);
      const imgs = [hpNow.photo, hpNow.chart, (tl.textMode || 'ai') === 'overlay' ? null : fontPngNow, tl.opponentPhoto, activeRefImage(tl), ...wikiCached].filter(s => s && String(s).startsWith('data:image/'));
      const fontFilesNow = target === 'chatgpt' && (tl.textMode || 'ai') !== 'overlay' ? brandFontDataUrlsSync() : [];
      const missingPhotos = (tl.selectedWikiUrls || []).slice(0, 3).length - wikiCached.length;
      if (missingPhotos > 0) showToast(`⚠️ ${missingPhotos} चुनी फ़ोटो अभी डाउनलोड नहीं हुई — बाकी के साथ भेज रहा हूँ`, 'info');

      // Check the extension really answers; a disconnected one used to swallow the prompt silently
      const alive = await bridgeAlive();
      const hasBridge = alive !== false;
      if (alive === false && document.documentElement.dataset.ssiroBridge === '1') {
        showToast('⚠️ Bridge extension का कनेक्शन टूटा — यह पेज एक बार Reload करें। अभी prompt कॉपी करके भेज रहा हूँ।', 'error');
      }
      // With the bridge, the extension types the prompt + photos; ?q= would trigger a second, photo-less generation.
      const targetUrl = target === 'gemini'
        ? 'https://gemini.google.com/app'
        : (hasBridge ? 'https://chatgpt.com/' : `https://chatgpt.com/?q=${encodeURIComponent(fullP.slice(0, 3200))}`);

      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (window.matchMedia?.('(pointer: coarse)').matches && window.innerWidth < 900);
      if (isMobile && !hasBridge) {
        const pack = collectThumbSendPack(vr, buildStrictPrompt);
        let files = [];
        try { files = pack.items.map(([d, n]) => dataUrlToFile(d, n)); } catch (e) {}
        try { navigator.clipboard?.writeText(pack.fullP).catch(() => {}); } catch (e) {}
        const shareData = files.length ? { files, text: pack.fullP, title: 'SSIRO Thumbnail' } : { text: pack.fullP, title: 'SSIRO Thumbnail' };
        if (navigator.share && (!navigator.canShare || navigator.canShare(shareData))) {
          try {
            await navigator.share(shareData);
            showToast(`✅ Sent ${files.length} photos + prompt (prompt copied)`);
            return;
          } catch (e) { if (e?.name === 'AbortError') return; }
        }
        openMobileAiSendSheet(target, vr, buildStrictPrompt);
        return;
      }

      // Send prompt + DataURL images (+ brand font files if room) to Chrome Bridge BEFORE opening tab; finished images come back on their own.
      if (hasBridge) sendToChromeBridgeExtension(target, fullP, [...imgs, ...fontFilesNow].slice(0, 6), { returnImages: true, code: vr.id });

      const hasExt = hasBridge;
      if (!hasExt && target === 'chatgpt' && imgs.length && navigator.clipboard?.write) {
        // Focus is STILL on SSIRO tab -> copy Combined Photos PNG into clipboard BEFORE window.open!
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
          if (blob) await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
          showToast(`✅ Prompt sent + ${imgs.length} photos copied`);
          return;
        } catch (e) {}
      }

      if (target === 'gemini' || !hasExt) copyText(fullP, 'Prompt copied — chat box में Paste करें');
      else { try { navigator.clipboard?.writeText(fullP).catch(() => {}); } catch (e) {} } // backup if the page loads slowly
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
      showToast(hasExt ? `✅ Sent prompt + ${imgs.length} photos — बनी थंबनेल अपने-आप स्लॉट में आएगी` : `✅ ${target} opened`);
    });
  });

  // 3-Slot Test & Compare Arena events
  document.querySelectorAll('.sim-view-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.thumbLab.simView = btn.getAttribute('data-sim-view'); renderAll(); });
  });
  document.querySelectorAll('.pick-winner-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.thumbLab.winnerSlot = Number(btn.getAttribute('data-pick-winner')); renderAll(); });
  });
  document.querySelectorAll('.slot-upload-input').forEach(inp => {
    inp.addEventListener('change', e => {
      const idx = Number(inp.getAttribute('data-slot-upload'));
      const f = e.target.files?.[0];
      if (!f) return;
      compressImageFile(f, 1600, 0.9).then(d => { state.thumbLab.slots[idx] = d; state.thumbLab.winnerSlot = idx; state.thumbLab.arenaReview = null; try { saveState(); } catch (e) {} showToast(`Slot ${['A','B','C'][idx]} thumbnail loaded!`); renderAll(); }).catch(err => showToast('Image load failed: ' + err.message, 'error'));
      inp.value = '';
    });
  });
  document.getElementById('thumbTextModeSel')?.addEventListener('change', (e) => {
    state.thumbLab.textMode = e.target.value;
    saveState();
    showToast(e.target.value === 'overlay' ? 'AI makes image without text — add real font after' : 'AI writes the headline');
  });
  document.querySelectorAll('.realfont-slot-btn').forEach(btn => {
    btn.addEventListener('click', () => withButtonLoading(btn, '...', async () => {
      const tl = state.thumbLab;
      const idx = Number(btn.getAttribute('data-realfont-slot'));
      tl.slotsRaw = tl.slotsRaw || [];
      tl.slotsComposed = tl.slotsComposed || [];
      const raw = sanitizeImageUrl((tl.slotsComposed[idx] && tl.slotsComposed[idx] === tl.slots[idx] && tl.slotsRaw[idx]) || tl.slots[idx]);
      if (!raw) return;
      const vr = (tl.variants || []).find(x => x.id === ['A', 'B', 'C'][idx]) || (tl.variants || [])[0] || {};
      const hk = splitHookIntoTwoLines(String(tl.customLockedHook || '').trim() || `${vr.hook1 || ''} | ${vr.hook2 || ''}`);
      if (!hk.line1) { showToast('Pick a headline first', 'error'); return; }
      const fontFam = getThumbFontName(state.thumbLab).replace(' Bold', '').split('/')[0].trim();
      try {
        tl.slotsRaw[idx] = raw; // keep the clean original so text can be re-applied without stacking
        tl.slots[idx] = tl.slotsComposed[idx] = await composeRealFontThumbnail(raw, hk.line1, tl.lineMode === '1line' ? '' : hk.line2, { font: fontFam });
        saveState(); renderAll();
        showToast(`Slot ${['A', 'B', 'C'][idx]}: headline applied`);
      } catch (e) { showToast('Could not apply text — re-add image', 'error'); }
    }));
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
            const r = new FileReader();
            r.onload = ev => {
              state.thumbLab.slots[idx] = ev.target.result;
              state.thumbLab.winnerSlot = idx;
              state.thumbLab.arenaReview = null;
              showToast(`📋 Pasted into Slot ${['A', 'B', 'C'][idx]}`);
              renderAll();
            };
            r.readAsDataURL(blob);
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
  const pushWinBtn = document.getElementById('pushWinnerThumbBtn');
  if (pushWinBtn) pushWinBtn.addEventListener('click', () => withButtonLoading(pushWinBtn, 'Uploading to YouTube...', async () => {
    const idx = state.thumbLab.winnerSlot;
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
  if (runRad) runRad.addEventListener('click', () => withButtonLoading(runRad, 'Scanning…', async () => {
    const out = await scanNicheTrends((radarIn?.value || state.radarQuery || '').trim() || MY_NICHE_DEFAULT);
    saveState(); renderAll();
    showToast(`${out.count} ideas (${out.refs} trending refs) • ${out.provider}`);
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
          ${v.thumb ? `<img src="${escapeHtml(v.thumb)}" alt="" class="w-full h-full object-cover" />` : ''}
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
        <div class="flex flex-wrap items-center gap-2 pt-1">
          <button type="button" id="modalCompXrayBtn" class="px-4 py-2 rounded-full text-xs font-bold ${x ? 'bg-emeraldpro text-white' : 'bg-crimson hover:bg-red-600 text-white'} shadow-xs transition">${x ? '✅ X-Ray Ready (Re-open)' : '🔍 Run AI X-Ray'}</button>
          <a href="https://www.youtube.com/watch?v=${escapeHtml(v.id)}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-full text-xs font-bold bg-white border border-warmborder hover:border-ink text-ink transition">▶ Watch on YouTube</a>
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
    state.scriptBp = { ...(state.scriptBp || {}), topic: it.topic, format: it.kind === 'reply' ? 'reply' : (state.scriptBp?.format || 'documentary'), angle: it.angle || '', refVideoId: it.ref?.id || null, refTitle: it.ref?.title || '', refChannel: it.ref?.channel || '', guide: null };
    state.activeTab = 'script';
    saveState(); renderAll();
    showToast('Sent to Script Blueprint');
  }));

  // Script Blueprint events
  const bpRead = () => {
    const bp = state.scriptBp = state.scriptBp || {};
    const val = (id) => document.getElementById(id)?.value;
    if (val('bpTopicIn') !== undefined) bp.topic = val('bpTopicIn').trim();
    if (val('bpFormatSel')) bp.format = val('bpFormatSel');
    if (val('bpMinutesIn')) bp.minutes = Math.max(1, Math.min(60, Number(val('bpMinutesIn')) || 10));
    if (val('bpLangSel')) bp.lang = val('bpLangSel');
    if (val('bpAngleIn') !== undefined) bp.angle = val('bpAngleIn').trim();
    if (val('bpNotesIn') !== undefined) bp.notes = val('bpNotesIn').trim();
    state.scriptTopic = bp.topic || '';
    return bp;
  };
  const bpRefreshPrompt = () => { const bp = bpRead(); const pre = document.getElementById('bpPromptPre'); if (pre && bp.topic) pre.textContent = buildScriptMasterPrompt(bp); saveState(); };
  ['bpTopicIn', 'bpMinutesIn', 'bpAngleIn', 'bpNotesIn'].forEach(id => document.getElementById(id)?.addEventListener('input', bpRefreshPrompt));
  ['bpFormatSel', 'bpLangSel'].forEach(id => document.getElementById(id)?.addEventListener('change', () => {
    const bp = bpRead();
    if (id === 'bpFormatSel') { bp.minutes = (SCRIPT_FORMATS[bp.format] || {}).min || 10; }
    saveState(); renderAll();
  }));
  document.getElementById('bpClearRefBtn')?.addEventListener('click', () => { const bp = bpRead(); bp.refVideoId = null; bp.refTitle = ''; bp.refChannel = ''; saveState(); renderAll(); });
  const bpGuide = document.getElementById('bpGuideBtn');
  if (bpGuide) bpGuide.addEventListener('click', () => withButtonLoading(bpGuide, 'Building…', async () => {
    const bp = bpRead();
    if (!bp.topic) { showToast('Enter a topic', 'error'); return; }
    const x = bp.refVideoId ? state.videoXray?.[bp.refVideoId] : null;
    const fmt = SCRIPT_FORMATS[bp.format] || SCRIPT_FORMATS.documentary;
    const res = await runMasterAI({
      taskType: 'reasoning', json: true, maxTokens: 2500,
      systemPrompt: `You are a senior story editor for an evidence-first Hindi history YouTube channel. Do NOT write the script. Plan it. Return STRICT JSON ONLY:
{"coreQuestion":"the one question the video answers","audiencePromise":"what the viewer gains by the end","hookOptions":["3 spoken Hindi hook lines, 1-2 sentences each"],"beats":[{"title":"short","whatToSay":"what this part must explain, in plain Hindi","evidenceToShow":"which proof/screenshot/map to show","emotion":"curiosity/surprise/clarity/pride"}],"mustCite":["primary sources to cite"],"avoid":["mistakes, clichés or sensitive framings to avoid"],"ctaIdea":"natural ending + call to action"}
Rules: 5-8 beats sized for ${bp.minutes || fmt.min} minutes; only well-established facts or the creator's notes; respectful to all communities; if reply context exists, answer claims not people.`,
      userPrompt: `Topic: ${bp.topic}\nFormat: ${fmt.label}\nAngle: ${bp.angle || '-'}\nNotes: ${bp.notes || '-'}\n${bp.refTitle ? `Reply/inspiration video: "${bp.refTitle}" (${bp.refChannel})\n` : ''}${x?.issues?.length ? `Its weak points: ${x.issues.map(i => i.detailHindi).join(' | ')}` : ''}`,
      demoFallbackFn: () => '{}'
    });
    if (/^(Demo|API Error)/.test(res.providerUsed || '')) { showToast('AI unavailable — Master Prompt is ready to send', 'error'); return; }
    const j = extractJsonFromAI(res.text) || {};
    if (!Array.isArray(j.beats) || !j.beats.length) { showToast('Incomplete blueprint — retry', 'error'); return; }
    bp.guide = j; bp.guideProvider = res.providerUsed;
    saveState(); renderAll();
    showToast('Blueprint ready');
  }));
  document.querySelectorAll('.send-prompt-btn').forEach(btn => btn.addEventListener('click', async () => {
    const bp = bpRead();
    if (!bp.topic) return;
    const prompt = buildScriptMasterPrompt(bp);
    const target = btn.getAttribute('data-send-prompt');
    await copyText(prompt, 'Master Prompt कॉपी हो गया!');
    if (target === 'copy') return;
    const short = prompt.length < 6000;
    let url = '';
    if (target === 'claude') url = short ? `https://claude.ai/new?q=${encodeURIComponent(prompt)}` : 'https://claude.ai/new';
    else if (target === 'chatgpt') url = short ? `https://chatgpt.com/?q=${encodeURIComponent(prompt)}` : 'https://chatgpt.com/';
    else { url = 'https://gemini.google.com/app'; sendToChromeBridgeExtension('gemini', prompt, []); }
    window.open(url, '_blank', 'noopener,noreferrer');
    if (!short || target === 'gemini') showToast('Paste with Ctrl+V and send', 'info');
  }));

  // Comment Miner events (Human Triage + Anti-Duplicate Memory + Follow-up Conversation)
  document.querySelectorAll('.cm-scope-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      state.commentScope = btn.getAttribute('data-cm-scope') || 'channel';
      renderAll();
    });
  });
  document.querySelectorAll('.cm-filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      state.commentFilter = btn.getAttribute('data-cm-filter') || 'pending';
      renderAll();
    });
  });

  const markCommentRepliedInMemory = (cm) => {
    if (!state.repliedComments || typeof state.repliedComments !== 'object') state.repliedComments = {};
    const key = cm.topLevelId || cm.id;
    state.repliedComments[key] = {
      threadId: cm.id,
      topLevelId: cm.topLevelId || cm.id,
      videoId: cm.videoId || '',
      author: cm.author,
      lastReplyText: cm.draftReply,
      repliedAt: new Date().toISOString(),
      knownReplyCount: Number(cm.totalReplyCount || 0) + 1
    };
    cm.replied = true;
    cm.threadStatus = 'answered';
    cm.lastCreatorReply = cm.draftReply;
    cm.needsReply = false;
    saveState();
  };

  document.querySelectorAll('.post-reply-btn').forEach(btn => {
    btn.addEventListener('click', () => withButtonLoading(btn, 'Posting…', async () => {
      const id = btn.getAttribute('data-post-reply');
      const cm = state.comments.find(x => x.id === id);
      const inp = document.querySelector(`[data-reply-input="${id}"]`);
      if (!cm || !inp) return;
      const txt = inp.value.trim();
      if (!txt) { showToast('Write a reply first', 'error'); return; }
      if (!state.oauth.accessToken) { showToast('Connect YouTube first', 'error'); return; }
      if (await cbPostReply(cm, txt)) { showToast(`Reply posted to ${cm.replyTo?.name || cm.author}`); waNotifyChange(`✋ You replied to ${cm.replyTo?.name || cm.author}\n“${String(cm.replyTo?.text || cm.text).slice(0, 80)}”\n↳ ${txt.slice(0, 160)}`); renderAll(); }
      else showToast('Reply failed — check connection', 'error');
    }));
  });

  document.querySelectorAll('.ai-single-reply-btn').forEach(btn => {
    btn.addEventListener('click', () => withButtonLoading(btn, '...', async () => {
      const id = btn.getAttribute('data-ai-reply');
      const cm = state.comments.find(x => x.id === id);
      if (!cm) return;
      cm.needsReply = true;
      await generateSmartRepliesForComments([cm], { includeLowSignal: true });
      showToast(`Tailored human reply drafted for ${cm.author}!`);
      renderAll();
    }));
  });

  const rewriteAllCm = document.getElementById('aiRewriteAllCommentsBtn');
  if (rewriteAllCm) rewriteAllCm.addEventListener('click', () => withButtonLoading(rewriteAllCm, 'Drafting...', async () => {
    const targetCm = state.comments.filter(c => !c.replied && c.threadStatus !== 'answered' && c.needsReply !== false);
    await generateSmartRepliesForComments(targetCm);
    showToast(`✨ ${targetCm.length} replies drafted`);
    renderAll();
  }));

  const pullCmBtn = document.getElementById('pullLiveCommentsBtn');
  if (pullCmBtn) pullCmBtn.addEventListener('click', () => withButtonLoading(pullCmBtn, 'Pulling...', async () => {
    if (!state.oauth.accessToken) { showToast('Connect YouTube first', 'error'); openChannelConnectModal(); return; }
    try {
      const fetched = await cmPullCore();
      await generateSmartRepliesForComments(fetched);
      state.comments = fetched; state.commentFilter = 'pending';
      const pendingCnt = fetched.filter(c => !c.replied && c.needsReply !== false).length;
      const ansCnt = fetched.filter(c => c.replied).length;
      addLog('Comment Miner', `Pulled ${fetched.length} threads: ${pendingCnt} need reply, ${ansCnt} answered`, 'emerald');
      showToast(`${pendingCnt} replies drafted · ${ansCnt} answered`);
      saveState(); renderAll();
      cbLearn().catch(() => {});
    } catch (err) { showToast(`Comments pull failed: ${err.message}`, 'error'); }
  }));
  bindCommentBrainEvents();

  document.querySelectorAll('.idea-from-cm-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.scriptTopic = btn.getAttribute('data-idea-from-cm') || '';
      const _t = String(state.scriptTopic).trim().slice(0, 200);
      if (_t && !ibList().some(x => x.title === _t)) ibList().unshift({ id: plId(), title: _t, src: 'comment' });
      state.activeTab = 'script';
      saveState();
      renderAll();
      showToast('Viewer question converted to Script Topic!');
    });
  });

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
  if (smVoiceCb) smVoiceCb.addEventListener('change', e => { state.ssiroSmart.voiceListen = e.target.checked; });

  const smConnBtn = document.getElementById('smConnectBotBtn');
  if (smConnBtn) smConnBtn.addEventListener('click', () => {
    const cid = (state.oauth.clientId || '').trim();
    if (!cid) { showToast('Add Google Client ID first', 'error'); return; }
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
        const vd = await vr.json();
        const item = vd.items?.[0];
        if (item?.liveStreamingDetails?.activeLiveChatId) {
          b = { id: item.id, snippet: { title: item.snippet?.title || 'Live', liveChatId: item.liveStreamingDetails.activeLiveChatId } };
        }
      } else {
        const res = await fetch('https://www.googleapis.com/youtube/v3/liveBroadcasts?part=snippet&broadcastStatus=active&mine=true', {
          headers: { 'Authorization': `Bearer ${tok}` }
        });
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
    const ok = pd.kind === 'ban' ? await smTimeout(pd.channelId) : await smPostChat(text);
    if (!ok) { showToast('Not sent — is the live on?', 'error'); return; }
    sm.pending = sm.pending.filter(x => x.id !== id);
    sm.modLogs = [{ viewer: pd.viewer, comment: pd.comment, reply: pd.kind === 'ban' ? '⏱ timeout' : text, kind: pd.kind }, ...(sm.modLogs || [])].slice(0, 60);
    smRerender();
  })));

  document.getElementById('smToggleRunBtn')?.addEventListener('click', () => { if (state.ssiroSmart.running) { smStop(); showToast('Live assistant stopped'); } else smStart(); });

  // Repurpose / Shorts & Social events (Daily Freshness + Tone + Posted Checklist + Per-Card Regen)
  if (state.activeTab === 'repurpose' && v) {
    const todayK = new Date().toISOString().slice(0, 10);
    const repCur = state.repurposeResult;
    const autoKey = `${todayK}|${v.id}|${state.repurposeMode || 'video_promo'}|${state.repurposeTone || 'heartfelt'}`;
    if ((!repCur || repCur.dateKey !== todayK || repCur.videoId !== v.id) && !state.repurposeLoading && window.__autoRepDoneKey !== autoKey && getActiveProviders().length > 0) {
      window.__autoRepDoneKey = autoKey;
      setTimeout(() => runDailyRepurposeGeneration(v, state.repurposeMode || 'video_promo', true, { tone: state.repurposeTone || 'heartfelt', focusNote: state.repurposeFocus || '' }), 40);
    }
  }
  const ensureMutableRep = () => {
    const mode = state.repurposeMode || 'video_promo';
    const tone = state.repurposeTone || 'heartfelt';
    const focusNote = state.repurposeFocus || '';
    state.repurposeResult = normalizeRepurposeResult(state.repurposeResult, v, mode, tone, focusNote);
    return state.repurposeResult;
  };
  const setRepPosted = (cardKey, val = true) => {
    const todayK = new Date().toISOString().slice(0, 10);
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
      state.repurposeMode = btn.getAttribute('data-rep-mode') || 'video_promo';
      const tone = state.repurposeTone || 'heartfelt';
      const focusNote = state.repurposeFocus || '';
      state.repurposeResult = normalizeRepurposeResult(buildDailyRepurposeFallback(v, state.repurposeMode, tone, focusNote), v, state.repurposeMode, tone, focusNote);
      window.__autoRepDoneKey = '';
      saveState();
      renderAll();
    });
  });
  document.querySelectorAll('.rep-tone-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.repurposeTone = btn.getAttribute('data-rep-tone') || 'heartfelt';
      const mode = state.repurposeMode || 'video_promo';
      const focusNote = state.repurposeFocus || '';
      state.repurposeResult = normalizeRepurposeResult(buildDailyRepurposeFallback(v, mode, state.repurposeTone, focusNote), v, mode, state.repurposeTone, focusNote);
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
      const todayK = new Date().toISOString().slice(0, 10);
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

  // AI Command Chat events
  const sendChat = async (customText) => {
    const inp = document.getElementById('chatInput');
    const txt = (customText || inp?.value || '').trim();
    if (!txt) return;
    const pref = document.getElementById('chatProviderSelect')?.value || 'auto';
    const recentHistory = state.chatMessages.slice(-8);
    state.chatMessages.push({ role: 'user', text: txt });
    if (inp) inp.value = '';
    renderAll();
    const chatBtn = document.getElementById('sendChatBtn');
    if (chatBtn) { chatBtn.textContent = '...'; chatBtn.disabled = true; }
    // Local commands — instant, no AI quota
    const vids = state.videos || [];
    const weak = vids.map(x => ({ x, sc: computeVideoPerformanceScore(x) })).sort((a, b) => a.sc - b.sc);
    const localReply = (t) => { state.chatMessages.push({ role: 'assistant', provider: 'SSIRO • Local', text: t }); renderAll(); if (chatBtn) { chatBtn.textContent = 'Send'; chatBtn.disabled = false; } };
    if (vids.length && /(कमज़ोर|कमजोर|weak|खराब|low)\s*(वीडियो|videos?)/i.test(txt)) {
      return localReply('Weakest 5 videos:\n' + weak.slice(0, 5).map((w, i) => `${i + 1}. ${w.x.title} — ${Number(w.x.views || 0).toLocaleString('en-IN')} views, score ${Math.round(w.sc)}`).join('\n') + '\n\nType "open seo <name>".');
    }
    const openM = txt.match(/^(seo|thumbnail|थंबनेल|clip|क्लिप)\s*(?:खोलो|open)\s+(.+)$/i) || txt.match(/^open\s+(seo|thumbnail|clip)\s+(.+)$/i);
    if (vids.length && openM) {
      const hit = findBestChannelVideoForTopic(openM[2]) || vids.find(x => String(x.title).toLowerCase().includes(openM[2].toLowerCase()));
      if (!hit) return localReply('Video not found — type 2–3 title words.');
      state.selectedVideoId = hit.id;
      state.activeTab = /seo/i.test(openM[1]) ? 'seo' : /clip|क्लिप/i.test(openM[1]) ? 'clipper' : 'thumbnail';
      saveState(); if (chatBtn) { chatBtn.textContent = 'Send'; chatBtn.disabled = false; } renderAll(); return;
    }
    const avg = (k) => vids.length ? Math.round(vids.reduce((a, x) => a + (Number(x[k]) || 0), 0) / vids.length) : 0;
    const channelSummary = vids.length
      ? `Channel: ${state.oauth.channelTitle || 'Connected'} — ${vids.length} videos, avg views ${avg('views')}. Best: ${[...vids].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 3).map(x => `"${x.title}" (${x.views})`).join('; ')}. Weakest: ${weak.slice(0, 3).map(w => `"${w.x.title}" (${w.x.views} views)`).join('; ')}. Open video: "${v.title}" (views ${v.views}, CTR ${v.ctr}%${v.ctrEstimated ? ' est.' : ''}, retention ${v.avgRetention}%).`
      : 'No channel synced yet.';
    const detectAgentForQuery = (q) => {
      const l = q.toLowerCase();
      if (/(thumb|थंबनेल|ctr|photo|फोटो)/i.test(l)) return 'Thumbnail Lab Agent';
      if (/(seo|title|desc|tag|टाइटल|टैग)/i.test(l)) return 'SEO Surgeon Agent';
      if (/(clip|short|debate|कट|शॉर्ट्स|डिबेट)/i.test(l)) return 'Live Clipper Agent';
      if (/(script|hook|स्क्रिप्ट|हुक)/i.test(l)) return 'Script Architect Agent';
      if (/(audit|retention|doctor|रिटेंशन|व्यू)/i.test(l)) return 'Channel Doctor Agent';
      return 'Master Manager Agent';
    };
    const activeAgentName = detectAgentForQuery(txt);
    const res = await runMasterAI({
      taskType: activeAgentName.includes('SEO') ? 'seo' : activeAgentName.includes('Doctor') ? 'reasoning' : 'general',
      preferredProvider: pref,
      history: recentHistory,
      systemPrompt: `You are ${activeAgentName} inside SSIRO YT OS, Live Screen State: [${getLiveScreenStateSummary()}]. Context: ${channelSummary}. Reply clearly and concisely in modern professional Hindi/Hinglish without raw markdown clutter (### or ***). Guide the user on the current screen if asked.`,
      userPrompt: txt,
      demoFallbackFn: () => `नमस्ते! मैं ${activeAgentName} हूँ। अभी कोई लाइव AI API Key सेव नहीं है—AI Pool में अपनी फ़्री Gemini या Groq API Key डालें।`
    });
    state.chatMessages.push({ role: 'assistant', provider: `${activeAgentName} • ${res.providerUsed}`, text: res.text });
    renderAll();
    const box = document.getElementById('chatMessagesBox');
    if (box) box.scrollTop = box.scrollHeight;
  };
  const clrChatBtn = document.getElementById('clearAllChatBtn');
  if (clrChatBtn) clrChatBtn.addEventListener('click', () => {
    state.chatMessages = [];
    showToast('Chat cleared!');
    renderAll();
  });
  document.querySelectorAll('.del-msg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-del-msg'));
      if (!isNaN(idx)) { state.chatMessages.splice(idx, 1); renderAll(); }
    });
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
  if (chatIn) chatIn.addEventListener('keydown', e => { if (e.key === 'Enter') sendChat(); });
  document.querySelectorAll('.quick-chat-chip').forEach(ch => ch.addEventListener('click', () => sendChat(ch.getAttribute('data-quick-prompt'))));
  const cBG = document.getElementById('chatBridgeGeminiBtn');
  if (cBG) cBG.addEventListener('click', () => launchPaidBridge('gemini', v, 'Custom Channel Strategy Chat'));
  const cBC = document.getElementById('chatBridgeChatGPTBtn');
  if (cBC) cBC.addEventListener('click', () => launchPaidBridge('chatgpt', v, 'Custom Channel Strategy Chat'));

  // Autopilot & AI Pool events (Live Test + Save)
  document.querySelectorAll('.test-prov-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-test-prov');
      const inp = document.querySelector(`[data-key-prov="${id}"]`);
      const p = state.providers.find(x => x.id === id);
      if (!p || !inp) return;
      p.apiKey = inp.value.trim();
      if (!p.apiKey) {
        p.status = 'idle';
        saveState();
        showToast(`${p.name} key cleared`);
        renderAll();
        return;
      }
      btn.textContent = 'Testing...';
      btn.disabled = true;
      try {
        await autoDiscoverBestFreeModel(p);
        await callSingleProvider(p, 'Reply with OK.', 'Say OK');
        p.status = 'ok';
        saveState();
        showToast(`${p.name} Auto-Picked [${p.model}] & Connected!`);
      } catch (err) {
        p.status = 'warn';
        saveState();
        p.err = { status: err.status || 0, msg: String(err.message || '').slice(0, 160) }; saveState();
        showToast(`${p.name}: key problem`, 'error'); try { showProviderFix(p, err); } catch (e) {}
      }
      renderAll();
    });
  });

  document.getElementById('testAllProvBtn')?.addEventListener('click', e => withButtonLoading(e.currentTarget, 'Testing…', testAllProviders));
  document.getElementById('installOllamaBtn')?.addEventListener('click', async () => {
    const stEl = document.getElementById('ollamaInstallStatus');
    const liveNow = await detectOllamaOnStartup();
    if (liveNow) { showToast('✅ Local PC AI (Ollama) is live!'); renderAll(); return; }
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

  const schSel = document.getElementById('scheduleHoursSelect');
  if (schSel) schSel.addEventListener('change', e => { state.scheduleHours = Number(e.target.value); saveState(); });
  const capIn = document.getElementById('safeCapInput');
  if (capIn) capIn.addEventListener('change', e => { state.dailySafeCap = Math.max(1, Math.min(10, Number(e.target.value) || 4)); saveState(); });

  const dlWf = document.getElementById('dlWorkflowBtn');
  if (dlWf) dlWf.addEventListener('click', () => downloadFile('ssiro-yt-24x7.yml', generateGithubWorkflowYaml(), 'text/yaml'));
  const dlAg = document.getElementById('dlAgentPyBtn');
  if (dlAg) dlAg.addEventListener('click', () => downloadFile('ssiro_yt_agent.py', generateGithubAgentPython(), 'text/x-python'));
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

document.getElementById('autopilotToggle').addEventListener('click', () => {
  state.autopilot = !state.autopilot;
  saveState();
  renderHeaderAndPoolStatus();
  addLog('Auto-Pilot', `24/7 Autonomous mode switched ${state.autopilot ? 'ON' : 'PAUSED'}`, state.autopilot ? 'emerald' : 'amber');
  showToast(`24/7 Auto-Pilot ${state.autopilot ? 'Enabled' : 'Paused'}`);
});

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

document.getElementById('runAuditBtn').addEventListener('click', () => {
  if (!state.videos.length) {
    state.activeTab = 'autopilot';
    renderAll();
    showToast('First sync your YouTube channel or add API keys!', 'info');
    return;
  }
  const btn = document.getElementById('runAuditBtn');
  withButtonLoading(btn, 'Auditing...', async () => {
    let fixed = 0, aiDown = false;
    const avgV = Math.round(state.videos.reduce((acc, x) => acc + (x.views || 0), 0) / Math.max(1, state.videos.length));
    for (const vid of state.videos.slice(0, 10)) {
      const scoreObj = computeVidIqSeoScore(vid);
      vid.healthScore = scoreObj.total;
      const win = evaluateVideoActionWindow(vid, avgV);
      if (win.shouldEdit && fixed < 3 && !aiDown) {
        const sp = buildProSeoPrompts(vid, vid.title, vid.description || '', vid.tags || [], true);
        if (sp.allGood) continue;
        const { systemPrompt, userPrompt } = sp;
        const res = await runMasterAI({ taskType: 'seo', json: true, maxTokens: 2200, systemPrompt, userPrompt, demoFallbackFn: () => '' });
        if (!aiOk(res)) { aiDown = true; continue; }
        try {
          const r = normalizeSeoAiReply(extractJsonFromAI(res.text), { needTitle: sp.needTitle, needDesc: sp.needDesc, needTags: sp.needTags, origDesc: vid.description || '' });
          if (r.title) vid.optimizedTitle = r.title;
          if (r.description) vid.optimizedDescription = r.description;
          if (r.tags?.length) vid.optimizedTags = r.tags;
          if (r.hashtags?.length) vid.optimizedHashtags = r.hashtags;
          fixed++;
        } catch (e) { /* keep existing */ }
      }
    }
    saveState();
    addLog('Master Manager', `Audited ${state.videos.length} videos — generated ${fixed} AI SEO upgrades.`, 'emerald');
    showToast(aiDown && !fixed ? 'Audit done — AI unavailable, no SEO drafts' : `Audit done: ${fixed} SEO drafts ready`, aiDown && !fixed ? 'info' : 'success');
    renderAll();
  });
});

document.getElementById('openAiPoolBtn').addEventListener('click', () => { state.activeTab = 'autopilot'; renderAll(); });
const handleHeaderAuthClick = () => {
  if (state.oauth.connected && state.oauth.accessToken) {
    const gs = state.googleServices || {};
    openModal('Google Account & Ecosystem', `
      <div class="space-y-3 text-xs">
        <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
          <div class="font-bold">● Signed in: ${escapeHtml(state.oauth.userEmail || state.oauth.channelTitle || 'Google Account')}</div>
          <div class="text-[11px] opacity-80 mt-0.5">${escapeHtml(state.oauth.channelTitle || 'Channel')} • YouTube + Analytics + Drive + Search Console</div>
        </div>
        <div class="grid grid-cols-2 gap-2 text-[11px]">
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder"><b>YouTube:</b> ${gs.youtubeStatus === 'active' ? `✅ ${state.videos.length} videos` : '⏳ Ready'}</div>
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder"><b>Analytics:</b> ${gs.analyticsStatus === 'active' ? '✅ 28d Live' : '⏳ Ready'}</div>
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder"><b>Google Drive:</b> ${gs.driveStatus === 'active' ? `✅ ${(gs.driveFiles || []).length} files` : escapeHtml(gs.driveStatus || 'Ready')}</div>
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder"><b>Search Console:</b> ${gs.searchConsoleStatus === 'active' ? `✅ ${(gs.searchConsoleSites || []).length} site(s)` : escapeHtml(gs.searchConsoleStatus || 'Ready')}</div>
        </div>
        <div class="flex flex-wrap justify-end gap-2">
          <button type="button" id="hdrSyncAllBtn" class="px-3 py-2 rounded-xl bg-emeraldpro text-white font-bold hover:opacity-90">↻ Sync All Data</button>
          <button type="button" id="hdrManageChBtn" class="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 font-bold text-ink">Switch Account</button>
          <button type="button" id="hdrConfirmLogoutBtn" class="px-4 py-2 rounded-xl bg-crimson text-white font-bold hover:bg-red-600">Logout Now</button>
        </div>
      </div>
    `);
    document.getElementById('hdrSyncAllBtn')?.addEventListener('click', () => { closeModal(); runUnifiedPostLoginSync(state.oauth.accessToken, { keepCurrentTab: true }); });
    document.getElementById('hdrManageChBtn')?.addEventListener('click', () => { closeModal(); openChannelConnectModal(); });
    document.getElementById('hdrConfirmLogoutBtn')?.addEventListener('click', () => { closeModal(); logoutYouTubeAccount(); });
  } else if (state.oauth.clientId) {
    triggerGoogleOAuthConnect({ fastReconnect: Boolean(state.savedChannels.length), autoSync: true, keepCurrentTab: true });
  } else {
    openChannelConnectModal();
  }
};
document.getElementById('authHeaderBtn')?.addEventListener('click', handleHeaderAuthClick);
document.getElementById('authHeaderBtnMobile')?.addEventListener('click', handleHeaderAuthClick);
document.getElementById('logoutHeaderBtn')?.addEventListener('click', () => logoutYouTubeAccount());
document.getElementById('logoutHeaderBtnMobile')?.addEventListener('click', () => logoutYouTubeAccount());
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

document.getElementById('simulateOvernightBtn').addEventListener('click', () => {
  addLog('24/7 GitHub Pilot', 'Overnight cron check complete: 2 SEO upgrades queued, 3 Shorts timestamps ready.', 'emerald');
  showToast('Simulated 24/7 overnight agent run!');
});

document.getElementById('export24x7QuickBtn').addEventListener('click', () => { state.activeTab = 'autopilot'; renderAll(); });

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
let floatVoiceSpeakEnabled = false;
function speakHindiGuide(text) {
  try {
    if (!floatVoiceSpeakEnabled || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text).replace(/[*#`]/g, '').slice(0, 320));
    u.lang = 'hi-IN';
    u.rate = 1.02;
    window.speechSynthesis.speak(u);
  } catch (e) { /* safe fallback */ }
}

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
    state.activeTab === 'clipper' ? `Clipper State: URL="${state.clipperLab.sourceUrl}", LoadedVideo=${state.clipperLab.localVideoName || 'None'}, Clips=${v ? v.clips.length : 0}` : ''
  ].filter(Boolean).join(' | ');
}

function renderFloatingChat() {
  const box = document.getElementById('floatChatMessages');
  if (!box) return;
  box.innerHTML = state.chatMessages.map((m, idx) => `
    <div class="flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}">
      <div class="relative max-w-[88%] rounded-xl px-3 py-2 pr-6 ${m.role === 'user' ? 'bg-ink text-white' : 'bg-[#F7F6F2] border border-warmborder text-ink'}">
        <button data-fdel-msg="${idx}" class="fdel-msg-btn absolute top-1.5 right-1.5 text-[10px] opacity-50 hover:opacity-100 font-bold">✕</button>
        ${m.provider ? `<div class="text-[9px] font-bold text-crimson mb-0.5">${escapeHtml(m.provider)}</div>` : ''}
        <div class="leading-snug">${m.role === 'user' ? escapeHtml(m.text) : formatAiRichHtml(m.text)}</div>
      </div>
    </div>
  `).join('') || `<div class="text-center text-muted py-6">Ask or speak to any SSIRO Agent from here.</div>`;
  box.scrollTop = box.scrollHeight;
  document.querySelectorAll('.fdel-msg-btn').forEach(b => {
    b.addEventListener('click', () => {
      const i = Number(b.getAttribute('data-fdel-msg'));
      if (!isNaN(i)) { state.chatMessages.splice(i, 1); renderFloatingChat(); if (state.activeTab === 'chat') renderAll(); }
    });
  });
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

async function sendGlobalFloatingChat(customText) {
  const inp = document.getElementById('floatChatInput');
  const txt = (customText || inp?.value || '').trim();
  if (!txt) return;
  const v = getSelectedVideo() || { title: state.thumbLab.manualTitle || 'Fresh Workspace', views: 0, ctr: 0, avgRetention: 0 };
  const recentHistory = state.chatMessages.slice(-8);
  state.chatMessages.push({ role: 'user', text: txt });
  if (inp) inp.value = '';
  renderFloatingChat();
  const l = txt.toLowerCase();
  const agentName = /(thumb|थंबनेल|ctr)/i.test(l) ? 'Thumbnail Lab Agent'
    : /(seo|title|desc|tag|टाइटल)/i.test(l) ? 'SEO Surgeon Agent'
    : /(clip|short|debate|कट|डिबेट)/i.test(l) ? 'Live Clipper Agent'
    : /(script|hook|स्क्रिप्ट)/i.test(l) ? 'Script Architect Agent'
    : /(audit|retention|doctor)/i.test(l) ? 'Channel Doctor Agent'
    : 'Master Manager Agent';
  const badge = document.getElementById('floatingAgentBadge');
  if (badge) badge.textContent = `Working: ${agentName}...`;
  const res = await runMasterAI({
    taskType: 'general',
    history: recentHistory,
    systemPrompt: `You are ${agentName} inside SSIRO YT OS. You CAN SEE the user's current screen state: [${getLiveScreenStateSummary()}]. Guide the user step-by-step in clean, modern Hindi/Hinglish (avoid raw *** or ### markdown clutter) on how to use the current page or fix any missing setup.`,
    userPrompt: txt,
    demoFallbackFn: () => `मैं ${agentName} हूँ। लाइव जवाब के लिए AI Pool में अपनी फ़्री API Key डालें।`
  });
  state.chatMessages.push({ role: 'assistant', provider: `${agentName} • ${res.providerUsed}`, text: res.text });
  speakHindiGuide(res.text);
  if (badge) badge.textContent = `Last: ${agentName} (${res.providerUsed.split(' ')[0]})`;
  renderFloatingChat();
  if (state.activeTab === 'chat') renderAll();
}

(() => {
  const fab = document.getElementById('floatingChatFab');
  let dragging = false, moved = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;

  const onDown = (cx, cy) => {
    const r = fab.getBoundingClientRect();
    dragging = true; moved = false;
    startX = cx; startY = cy;
    origLeft = r.left; origTop = r.top;
    fab.style.right = 'auto';
    fab.style.bottom = 'auto';
    fab.style.left = `${origLeft}px`;
    fab.style.top = `${origTop}px`;
  };
  const onMove = (cx, cy) => {
    if (!dragging) return;
    const dx = cx - startX, dy = cy - startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;
    const maxL = window.innerWidth - fab.offsetWidth - 6;
    const maxT = window.innerHeight - fab.offsetHeight - 6;
    fab.style.left = `${Math.max(6, Math.min(maxL, origLeft + dx))}px`;
    fab.style.top = `${Math.max(6, Math.min(maxT, origTop + dy))}px`;
  };
  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    if (!moved) {
      const dr = document.getElementById('floatingChatDrawer');
      dr.classList.toggle('hidden');
      dr.classList.toggle('flex');
      renderFloatingChat();
      if (window.lucide) lucide.createIcons();
    }
  };

  let lastTouch = 0;
  fab.addEventListener('mousedown', (e) => { if (Date.now() - lastTouch < 800) return; e.preventDefault(); onDown(e.clientX, e.clientY); });
  window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY));
  window.addEventListener('mouseup', onUp);

  fab.addEventListener('touchstart', (e) => { lastTouch = Date.now(); const t = e.touches[0]; if (t) onDown(t.clientX, t.clientY); }, { passive: true });
  window.addEventListener('touchmove', (e) => { if (!dragging) return; const t = e.touches[0]; if (t) onMove(t.clientX, t.clientY); }, { passive: true });
  window.addEventListener('touchend', () => { lastTouch = Date.now(); onUp(); });
})();
document.getElementById('closeFloatChatBtn').addEventListener('click', () => {
  const dr = document.getElementById('floatingChatDrawer');
  dr.classList.add('hidden');
  dr.classList.remove('flex');
});
document.getElementById('floatClearChatBtn').addEventListener('click', () => {
  state.chatMessages = [];
  renderFloatingChat();
  if (state.activeTab === 'chat') renderAll();
});
document.getElementById('floatSendBtn').addEventListener('click', () => sendGlobalFloatingChat());
document.getElementById('floatChatInput').addEventListener('keydown', e => { if (e.key === 'Enter') sendGlobalFloatingChat(); });
document.getElementById('floatSpeakToggleBtn').addEventListener('click', () => {
  floatVoiceSpeakEnabled = !floatVoiceSpeakEnabled;
  const b = document.getElementById('floatSpeakToggleBtn');
  b.textContent = floatVoiceSpeakEnabled ? '🔊 ON' : '🔊 OFF';
  b.className = floatVoiceSpeakEnabled
    ? 'text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700'
    : 'text-[10px] font-bold px-2 py-1 rounded-lg bg-stone-100 text-muted';
  if (!floatVoiceSpeakEnabled && 'speechSynthesis' in window) window.speechSynthesis.cancel();
});
document.getElementById('floatMicBtn').addEventListener('click', () => {
  startEphemeralVoiceCommand(document.getElementById('floatMicBtn'), async (spoken) => {
    await sendGlobalFloatingChat(spoken);
    // Voice buffer discarded immediately after response!
  });
});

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
    const ok = Boolean(state.googleServices?.driveStatus === 'active' || (typeof hasSyncAccount === 'function' && hasSyncAccount()));
    sbDr.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${ok ? 'bg-emerald-500' : 'bg-stone-300'}"></span>Drive Sync: ${ok ? 'Live' : 'Idle'}`;
  }
}

function openQuickJumpModal() {
  openModal('Quick Jump (Ctrl+K)', `
    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
      ${AGENT_MODULES.map(m => `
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

initVaultKey().then(() => { loadState(); ssiroRestoreTab(); saveState(); if (new URLSearchParams(location.search).get('preview') === '1' && typeof DEFAULT_VIDEOS !== 'undefined' && !state.videos.length) { state.videos = DEFAULT_VIDEOS.map(x => ({ ...x })); if (typeof applyVideoStatsAndHealth === 'function') applyVideoStatsAndHealth(state.videos); state.selectedVideoId = state.videos[0].id; state.theme = 'dark'; } try { window.SSIRO_AUTH?.refreshGate?.(); } catch (e) {} try { detectOllamaOnStartup().then(() => renderDesktopStatusBar()); } catch (e) {} try { renderAll(); renderDesktopStatusBar(); } catch (e) {} (async () => { for (let i = 0; i < 6 && !state.pcEngine.connected; i++) { if (await pcQuickConnect()) { try { await detectOllamaOnStartup(); renderAll(); renderDesktopStatusBar(); } catch (e) {} break; } await new Promise(r => setTimeout(r, i ? 15000 : 1500)); } })(); try { const sy = JSON.parse(sessionStorage.getItem('ssiro_scroll') || 'null'); if (sy && sy.tab === state.activeTab) setTimeout(() => window.scrollTo(0, sy.y), 250); } catch (e) {} })
  .then(() => restoreFromIndexedDbIfNeeded())
  .then(() => setTimeout(() => cloudSyncPull({ silent: false }), 2500))
  .then(() => { setTimeout(() => { try { if (typeof testAllProviders === 'function') testAllProviders({ silent: true }); } catch (e) {} }, 2500); setTimeout(attemptSilentOAuthRefresh, 1200); setTimeout(() => runBackgroundTracking(), 7000); setTimeout(() => { try { if (autoSenseClean()?.done?.length && ['thumbnail', 'seo', 'autopilot'].includes(state.activeTab)) renderAll(); } catch (e) {} }, 4000); });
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
  const targetIdx = !state.thumbLab.slots[1] ? 1 : (!state.thumbLab.slots[2] ? 2 : (!state.thumbLab.slots[0] ? 0 : 1));
  const r = new FileReader();
  r.onload = (e) => {
    state.thumbLab.slots[targetIdx] = e.target.result;
    state.thumbLab.winnerSlot = targetIdx;
    state.thumbLab.arenaReview = null;
    showToast(`📋 Pasted new thumbnail directly into Slot ${['A', 'B', 'C'][targetIdx]}!`);
    renderAll();
  };
  r.readAsDataURL(file);
});
function ssiroLoadLib(src) { // heavy libraries (PDF/Word readers) load only when first needed
  window.__libP = window.__libP || {};
  return window.__libP[src] = window.__libP[src] || new Promise((ok) => { const s = document.createElement('script'); s.src = src; s.onload = () => ok(true); s.onerror = () => ok(false); document.head.appendChild(s); });
}
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const hadCtrl = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then(reg => { reg.update().catch(() => {}); })
    .catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const last = Number(sessionStorage.getItem('ssiro_sw_reloaded_at') || 0);
    if (hadCtrl && Date.now() - last > 8000) {
      sessionStorage.setItem('ssiro_sw_reloaded_at', String(Date.now()));
      location.reload();
    }
  });
}
