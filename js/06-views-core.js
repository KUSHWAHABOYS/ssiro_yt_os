// ============================================================================
// VIEW 1: COMMAND HOME (DAYLIGHT BENTO DASHBOARD)
// ============================================================================
function renderDashboardView() {
  const v = getSelectedVideo();
  if (!v) {
    return `
      ${moduleHeader('dashboard')}
      <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div class="bento-card p-4"><div class="text-[11px] font-medium text-muted">Channel Avg CTR</div><div class="mt-1 text-2xl font-extrabold text-ink">—</div></div>
        <div class="bento-card p-4"><div class="text-[11px] font-medium text-muted">Avg Retention</div><div class="mt-1 text-2xl font-extrabold text-ink">—</div></div>
        <div class="bento-card p-4"><div class="text-[11px] font-medium text-muted">Videos Tracked</div><div class="mt-1 text-2xl font-extrabold text-ink">0</div></div>
        <div class="bento-card p-4"><div class="text-[11px] font-medium text-muted">Auto-Fixes Ready</div><div class="mt-1 text-2xl font-extrabold text-emeraldpro">0</div></div>
      </div>

      <div class="bento-card p-6 sm:p-8 text-center space-y-4">
        <div class="w-12 h-12 rounded-2xl bg-red-50 text-crimson mx-auto flex items-center justify-center">
          <i data-lucide="sparkles" class="w-6 h-6"></i>
        </div>
        <div class="max-w-lg mx-auto space-y-1.5">
          <h2 class="text-base sm:text-lg font-bold text-ink">SSIRO YT OS — Clean Workspace</h2>
          <details class="text-xs text-muted">
            <summary class="cursor-pointer font-semibold hover:text-ink">Quick Start Guide</summary>
            <ul class="mt-2 text-left list-disc pl-5 space-y-1">
              <li>Add free AI API keys and connect YouTube OAuth in <strong>AI Pool &amp; 24/7 Kit</strong>.</li>
              <li>Create 3-variant thumbnails from a Title, PDF, or Word file in <strong>Thumbnail Lab</strong>.</li>
              <li>Extract narrative Shorts and Debate Parts in <strong>Live Clipper</strong> (PC).</li>
            </ul>
          </details>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button id="dashOpenConnectModalBtn" class="px-5 py-2.5 rounded-xl bg-crimson text-white font-bold text-xs shadow-sm hover:bg-red-600 transition flex items-center gap-1.5">
            <i data-lucide="shield-check" class="w-4 h-4"></i> Connect YouTube Right Here
          </button>
          <button data-quick-go="autopilot" class="quick-go-btn px-4 py-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder text-ink font-bold text-xs hover:border-ink transition">
            AI Pool &amp; 24/7 Keys
          </button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto pt-2 text-left">
          <button id="dashCardConnectBtn" class="p-4 rounded-2xl bg-[#F7F6F2] border border-warmborder hover:border-ink transition space-y-1 text-left">
            <div class="text-xs font-bold text-ink">1. Connect YouTube Channel</div>
            <div class="text-[11px] text-muted">1-click Google OAuth or @Handle sync right inside Dashboard.</div>
          </button>
          <button data-quick-go="thumbnail" class="quick-go-btn p-4 rounded-2xl bg-[#F7F6F2] border border-warmborder hover:border-ink transition space-y-1 text-left">
            <div class="text-xs font-bold text-ink">2. Build 3 Thumbnails (A/B/C)</div>
            <div class="text-[11px] text-muted">Enter Title or upload PDF/Word to research &amp; design thumbnails.</div>
          </button>
          <button data-quick-go="clipper" class="quick-go-btn p-4 rounded-2xl bg-[#F7F6F2] border border-warmborder hover:border-ink transition space-y-1 text-left">
            <div class="text-xs font-bold text-ink">3. Cut Shorts &amp; Debate Parts</div>
            <div class="text-[11px] text-muted">Paste transcript or load video to extract clips &amp; FFmpeg script.</div>
          </button>
        </div>
      </div>
    `;
  }

  const _ctr = channelAvgCtr(state.videos);
  const avgCtr = _ctr != null ? `${_ctr}%` : '—';
  const realRetVids = state.videos.filter(x => (x.retentionReal || String(x.id || '').startsWith('vid_')) && x.avgRetention > 0);
  const avgRet = realRetVids.length ? `${Math.round(realRetVids.reduce((s, x) => s + x.avgRetention, 0) / realRetVids.length)}%` : '—';
  const fixQueue = getAutoFixQueueVideos(state.videos);
  const healthCounts = state.videos.reduce((acc, x) => { const c = x.health?.code; if (c) acc[c] = (acc[c] || 0) + 1; if (x.health?.real) acc.real++; if (x.health?.contentOnly) acc.contentOnly++; return acc; }, { real: 0, contentOnly: 0 });
  const cooldownSummary = getCooldownWaitingSummary(state.videos);
  const pendingFixes = fixQueue.length;
  const fixedTotalCount = Object.keys(state.fixHistory || {}).length;
  const countVideos = state.videos.filter(x => x.type === 'Video' || x.type === 'Long Video').length;
  const countShorts = state.videos.filter(x => x.type === 'Short').length;
  const countLive = state.videos.filter(x => x.type === 'Live' || x.type === 'Live Stream').length;

  return `
    <!-- 1. CHANNEL INFO BAR (~72px) -->
    <div class="bento-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
      <div class="flex items-center gap-3 min-w-0">
        ${(() => {
          const curCh = state.savedChannels.find(x => x.id === state.selectedChannel) || state.savedChannels[0];
          const av = curCh?.avatar;
          return av
            ? `<img src="${escapeHtml(av)}" alt="Channel Logo" style="min-width:40px;min-height:40px;flex-shrink:0;" class="w-10 h-10 rounded-full object-cover border-2 border-emeraldpro shrink-0" />`
            : `<div style="min-width:40px;min-height:40px;flex-shrink:0;" class="w-10 h-10 rounded-full bg-crimson text-white font-extrabold flex items-center justify-center shrink-0">${escapeHtml((curCh?.title || 'YT')[0])}</div>`;
        })()}
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-sm font-bold text-ink truncate">${escapeHtml((state.savedChannels.find(x => x.id === state.selectedChannel)?.title) || state.oauth.channelTitle || 'Connected Channel')}</span>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${(state.oauth.connected && state.oauth.accessToken) ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}">${(state.oauth.connected && state.oauth.accessToken) ? '● OAuth Live' : (state.savedChannels.length ? '● Reconnect OAuth (Read-Only)' : '● Synced')}</span>
            ${!(state.oauth.connected && state.oauth.accessToken) ? `<button id="dashQuickReconnectBtn" title="Reconnect OAuth" class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-crimson text-white hover:bg-red-600 transition shadow-sm">⚡ Reconnect</button>` : ''}
          </div>
          <div class="text-[11px] text-muted mt-0.5 truncate">
            ${(() => {
              const curCh = state.savedChannels.find(x => x.id === state.selectedChannel);
              const breakdown = `${countVideos} Videos • ${countShorts} Shorts${countLive ? ` • ${countLive} Live` : ''}`;
              return `${curCh?.email ? `${escapeHtml(curCh.email)} • ` : ''}${curCh?.subs ? `${curCh.subs} Subscribers • ` : ''}${breakdown}`;
            })()}
          </div>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        ${state.savedChannels.map(ch => `
          <button data-switch-ch="${escapeHtml(ch.id)}" class="switch-ch-pill px-2.5 py-1 rounded-xl text-[11px] font-bold transition ${ch.id === state.selectedChannel ? 'bg-ink text-white' : 'bg-stone-100 text-muted hover:text-ink'}">${escapeHtml(ch.title)}</button>
        `).join('')}
        <button id="dashQuickSyncBtn" title="Refresh YouTube, Analytics, Drive & Search Console" class="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-stone-100 text-ink hover:bg-stone-200 transition">↻ Sync All</button>
        <button data-quick-go="full_audit" class="quick-go-btn px-2.5 py-1 rounded-xl text-[11px] font-bold bg-ink text-white hover:bg-zinc-800 transition">📊 Full Audit</button>
        <button id="dashOpenConnectModalBtn" class="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition">+ Connect / Manage YT</button>
      </div>
    </div>

    <!-- 2. GOOGLE ECOSYSTEM BAR (~40px) -->
    ${(() => {
      const gs = state.googleServices || {};
      const isLive = Boolean(state.oauth.connected && state.oauth.accessToken);
      const pill = (name, ok, detail) => `<div class="flex items-center gap-1.5 px-2.5 py-0.5 rounded-xl border text-[11px] font-semibold ${ok ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800' : 'bg-[#F7F6F2] border-warmborder text-muted'}"><span>${ok ? '●' : '○'}</span><span>${name}:</span><span class="font-bold">${escapeHtml(detail)}</span></div>`;
      return `<div class="bento-card px-3.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[10px] font-bold text-muted uppercase tracking-wider mr-1">Google Ecosystem:</span>
          ${pill('YouTube', isLive && gs.youtubeStatus === 'active', isLive ? `${state.videos.length} videos` : 'Offline')}
          ${pill('Analytics', isLive && gs.analyticsStatus === 'active', isLive ? '28d Live' : 'Pending')}
          ${pill('Drive', isLive && gs.driveStatus === 'active', gs.driveStatus === 'active' ? `${(gs.driveFiles || []).length} files + Sync` : (gs.driveStatus || 'Idle'))}
          ${pill('Search Console', isLive && gs.searchConsoleStatus === 'active', gs.searchConsoleStatus === 'active' ? `${(gs.searchConsoleSites || []).length} site • ${(gs.searchQueries || []).length} queries` : (gs.searchConsoleStatus || 'Idle'))}
        </div>
        ${gs.lastSyncAt ? `<span class="text-[10px] text-muted">Synced ${new Date(gs.lastSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>` : ''}
      </div>`;
    })()}

    <!-- 3. QUERY / VIDEO SELECTOR BAR (~48px) -->
    <select id="dashVideoPicker" aria-label="Pick a video" class="w-full text-[13px] font-medium bg-white border border-warmborder rounded-xl px-3 py-2 truncate focus:outline-none focus:border-ink">
      ${state.videos.map(x => `<option value="${x.id}" ${x.id === v.id ? 'selected' : ''}>${escapeHtml(x.title)}</option>`).join('')}
    </select>

    ${state.savedChannels.length >= 2 ? `
      <div class="bento-card p-3.5 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-xs sm:text-sm font-bold text-ink">Connected Channels (${state.savedChannels.length}/${MAX_CONNECTED_CHANNELS})</h2>
            <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-stone-100 text-muted">Multi-Channel</span>
          </div>
        <div class="grid grid-cols-1 md:grid-cols-2 ${state.savedChannels.length >= 3 ? 'xl:grid-cols-3' : ''} gap-2.5">
          ${state.savedChannels.map(ch => {
            const normVids = normalizeCachedVideos(ch.videos || [], ch.typeVerified || 0);
            const chVideos = normVids.filter(x => x.type === 'Video' || x.type === 'Long Video').length;
            const chShorts = normVids.filter(x => x.type === 'Short').length;
            const chLive = normVids.filter(x => x.type === 'Live' || x.type === 'Live Stream').length;
            const avgHp = normVids.length ? Math.round(normVids.reduce((acc, x) => acc + (x.healthScore || 0), 0) / normVids.length) : 0;
            const isSel = ch.id === state.selectedChannel;
            const isLiveAuth = Boolean(ch.accessToken);
            return `
              <div class="p-2.5 rounded-2xl border ${isSel ? 'border-crimson bg-red-50/30 ring-1 ring-crimson/30' : 'border-warmborder bg-[#F7F6F2]'} flex flex-col justify-between gap-2 min-w-0">
                <div class="flex items-start justify-between gap-2 min-w-0">
                  <div class="flex items-center gap-2 min-w-0">
                    ${ch.avatar
                      ? `<img src="${escapeHtml(ch.avatar)}" alt="${escapeHtml(ch.title)}" class="w-8 h-8 rounded-full object-cover shrink-0 border border-warmborder" />`
                      : `<div class="w-8 h-8 rounded-full bg-crimson text-white text-xs font-extrabold flex items-center justify-center shrink-0">${escapeHtml((ch.title || 'Y')[0])}</div>`}
                    <div class="min-w-0">
                      <div class="text-xs font-bold text-ink truncate">${escapeHtml(ch.title)}</div>
                      <div class="text-[10px] text-muted truncate">${ch.subs ? `${escapeHtml(ch.subs)} subs • ` : ''}${ch.email ? escapeHtml(ch.email) : 'Channel Cached'}</div>
                    </div>
                  </div>
                  <span class="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${isLiveAuth ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}">${isLiveAuth ? '● OAuth' : '● Read-Only'}</span>
                </div>
                <div class="flex items-center justify-between text-[11px] pt-1 border-t border-warmborder">
                  <span class="text-muted truncate">${chVideos} Videos • ${chShorts} Shorts${chLive ? ` • ${chLive} Live` : ''}</span>
                  <span class="font-bold shrink-0 ${avgHp >= 70 ? 'text-emerald-700' : 'text-crimson'}">Health ${avgHp}/100</span>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                  <button data-switch-ch="${escapeHtml(ch.id)}" class="switch-ch-pill flex-1 py-1 px-2.5 rounded-xl text-[11px] font-bold transition ${isSel ? 'bg-ink text-white' : 'bg-white border border-warmborder text-ink hover:border-ink'}">${isSel ? '✓ Active View' : 'Open Dashboard'}</button>
                  ${!isLiveAuth ? `<button class="ch-connect-oauth-btn py-1 px-2.5 rounded-xl text-[11px] font-bold bg-crimson text-white hover:bg-red-600 transition shrink-0">⚡ Connect OAuth</button>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    ` : ''}

    <!-- 4. METRICS ROW (~88px) -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
      <div class="bento-card px-4 py-3">
        <div class="text-[11px] font-medium text-muted">Channel Avg CTR</div>
        <div class="mt-0.5 flex items-baseline gap-2">
          <span class="text-xl sm:text-2xl font-extrabold text-ink">${avgCtr}</span>${avgCtr === '—' ? `<span class="text-[10px] text-muted truncate">${escapeHtml(state.imprError ? 'API: ' + state.imprError : 'needs Analytics')}</span>` : ''}
        </div>
      </div>
      <div class="bento-card px-4 py-3">
        <div class="text-[11px] font-medium text-muted">Avg Retention</div>
        <div class="mt-0.5 flex items-baseline gap-2">
          <span class="text-xl sm:text-2xl font-extrabold text-ink">${avgRet}</span>${avgRet === '—' ? '<span class="text-[10px] text-muted">needs Analytics</span>' : ''}
        </div>
      </div>
      <div class="bento-card px-4 py-3">
        <div class="text-[11px] font-medium text-muted">Videos Tracked</div>
        <div class="mt-0.5 flex items-baseline gap-2">
          <span class="text-xl sm:text-2xl font-extrabold text-ink">${state.videos.length}</span>
        </div>
      </div>
      <button id="dashAutoFixKpiCard" type="button" class="bento-card px-4 py-3 text-left hover:border-crimson transition cursor-pointer group">
        <div class="flex items-center justify-between text-[11px] font-medium text-muted">
          <span>Fixes Ready</span>
          <span class="text-[10px] font-bold text-crimson group-hover:underline">View →</span>
        </div>
        <div class="mt-0.5 flex items-baseline gap-2 flex-wrap">
          <span class="text-xl sm:text-2xl font-extrabold ${pendingFixes > 0 ? 'text-crimson' : 'text-emeraldpro'}">${pendingFixes}</span>
          ${pendingFixes === 0 && cooldownSummary.count > 0
            ? `<span class="text-[10px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full">⏳ ${cooldownSummary.count} Waiting (${cooldownSummary.minDaysLeft}d)</span>`
            : fixedTotalCount > 0 ? `<span class="text-[10px] text-muted">${fixedTotalCount} Fixed Tracked</span>` : ''}
        </div>
      </button>
    </div>

    <!-- 5. MAIN 2-COLUMN CONTENT ROW (LATEST VIDEO + RETENTION WITH FULL WIDTH) -->
    <div class="dash-main-2col">
      <!-- LEFT: LATEST VIDEO (16:9 480x270 THUMBNAIL + RESCUE CONTROLS) -->
      <div class="bento-card p-3.5 sm:p-4 flex flex-col justify-between gap-3 min-w-0">
        <div class="flex items-center justify-between gap-1.5">
          <h2 class="text-xs sm:text-sm font-bold text-ink flex items-center gap-1.5 min-w-0">
            <span class="w-2 h-2 rounded-full bg-crimson shrink-0"></span>
            <span class="truncate">${state.videos[0]?.id === v.id ? 'Latest Video' : 'Selected Video'}</span>
          </h2>
          <span class="text-[11px] font-bold px-2 py-0.5 rounded-lg shrink-0 ${(v.healthScore ?? 0) >= 75 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70' : 'bg-red-50 text-crimson border border-red-200/70'}">SEO ${Math.round(v.healthScore ?? videoSeoScore(v) ?? 0)}/100</span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-start flex-1">
          <div class="md:col-span-7 space-y-2 min-w-0">
            <div id="dashThumbInspectBtn" class="cursor-pointer rounded-xl overflow-hidden hover:ring-2 hover:ring-crimson transition aspect-video w-full max-w-[480px] bg-black" title="Open thumbnail & status">
              ${renderThumbnailArt(v, v.applied, false)}
            </div>
            <div class="grid grid-cols-2 2xl:grid-cols-4 gap-1.5">
              <button id="dashRegenSeoBtn" class="dash-action-btn rounded-lg text-[11px] font-semibold bg-white border border-warmborder hover:border-ink text-ink transition py-1.5">
                <i data-lucide="refresh-cw" class="w-3 h-3 shrink-0"></i>
                <span>Scan</span>
              </button>
              <button id="dashPasteBtn" class="dash-action-btn rounded-lg text-[11px] font-semibold bg-white border border-warmborder hover:border-ink text-ink transition py-1.5">
                <i data-lucide="clipboard" class="w-3 h-3 shrink-0"></i>
                <span>Paste</span>
              </button>
              <button type="button" data-select-vid-tab="${escapeHtml(v.id)}|seo" class="dash-quick-vid-btn dash-action-btn rounded-lg text-[11px] font-semibold bg-white border border-warmborder hover:border-ink text-ink transition py-1.5">
                <i data-lucide="bar-chart-2" class="w-3 h-3 shrink-0"></i>
                <span>SEO</span>
              </button>
              <button type="button" data-select-vid-tab="${escapeHtml(v.id)}|doctor" class="dash-quick-vid-btn dash-action-btn rounded-lg text-[11px] font-semibold bg-ink text-white hover:bg-zinc-800 transition py-1.5">
                <i data-lucide="stethoscope" class="w-3 h-3 shrink-0"></i>
                <span>Doctor</span>
              </button>
            </div>
          </div>

          <div class="md:col-span-5 space-y-2 min-w-0">
            ${(() => {
              const avgV = Math.round(state.videos.reduce((acc, x) => acc + (x.views || 0), 0) / Math.max(1, state.videos.length));
              const win = evaluateVideoActionWindow(v, avgV);
              const hasDiff = v.optimizedTitle && v.optimizedTitle !== v.title;
              const titleLen = (v.title || '').length;
              const winTheme = win.tone === 'emerald'
                ? { box: 'bg-emerald-50/70 border-emerald-200/90 text-emerald-900', pill: 'bg-emerald-600 text-white', icon: '🟢' }
                : win.tone === 'amber'
                  ? { box: 'bg-amber-50/70 border-amber-200/90 text-amber-950', pill: 'bg-amber-500 text-white', icon: '⏳' }
                  : win.tone === 'muted'
                    ? { box: 'bg-stone-100 border-stone-200 text-ink', pill: 'bg-crimson text-white', icon: '🔒' }
                    : { box: 'bg-red-50/70 border-red-200/90 text-red-950', pill: 'bg-crimson text-white', icon: '🔥' };
              const cleanBadge = win.badge.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s]+/u, '');
              const statusText = hasDiff
                ? escapeHtml(v.optimizedTitle)
                : (win.shouldEdit ? 'Click Scan to generate a higher-CTR title' : 'Title & tags look solid');
              return `
                <div class="p-2.5 rounded-xl border ${winTheme.box} space-y-1.5">
                  <div class="flex items-center justify-between gap-1.5">
                    <span class="text-[11px] font-extrabold truncate">${winTheme.icon} ${win.code === 'testing' ? `Testing (${win.ageHrs}h)` : escapeHtml(cleanBadge)}</span>
                    <span class="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${winTheme.pill} shrink-0">${escapeHtml(win.code)}</span>
                  </div>
                  <p class="text-[10px] leading-snug opacity-85 line-clamp-2">${escapeHtml(win.reason)}</p>
                  <button id="dashApplyFixBtn" class="w-full py-1.5 rounded-xl text-xs font-bold ${v.applied ? 'bg-emeraldpro text-white' : 'bg-crimson hover:bg-red-600 text-white'} transition shadow-xs">
                    ${v.applied ? 'Applied ✓' : (win.code === 'rescue' ? 'RESCUE NOW' : 'Apply Fix')}
                  </button>
                </div>

                <div class="rounded-xl bg-[#F7F6F2] border border-warmborder p-2.5 space-y-1.5">
                  <div class="flex items-center justify-between gap-1">
                    <span class="text-[9px] font-extrabold uppercase tracking-wider text-muted">Current Title</span>
                    <span class="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-white border border-warmborder text-muted">${titleLen} chars</span>
                  </div>
                  <div class="text-xs font-bold text-ink leading-snug line-clamp-2">${escapeHtml(v.title)}</div>
                  <div class="pt-1.5 border-t border-warmborder/80 flex items-center justify-between gap-1">
                    <span class="text-[9px] font-bold ${hasDiff ? 'text-emerald-700' : 'text-muted'} truncate">${statusText}</span>
                    <span class="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full ${hasDiff ? 'bg-emerald-100 text-emerald-800' : win.shouldEdit ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'}">
                      ${hasDiff ? 'Ready' : (win.shouldEdit ? 'Needs Scan' : 'Healthy')}
                    </span>
                  </div>
                </div>
              `;
            })()}
          </div>
        </div>
      </div>

      <!-- CENTER: RETENTION X-RAY (520fr) -->
      <div class="bento-card p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 min-w-0">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-7 h-7 rounded-full bg-crimson text-white flex items-center justify-center shrink-0 shadow-xs">
              <i data-lucide="play" class="w-3.5 h-3.5 fill-white"></i>
            </span>
            <div class="min-w-0">
              <h2 class="text-xs sm:text-sm font-bold text-ink truncate">${v.type === 'Live' || v.type === 'Live Stream' ? 'Live Cuts' : 'Retention'}</h2>
              <p class="text-[10px] text-muted truncate">${escapeHtml(v.type || 'Video')} · ${escapeHtml(v.duration || '0:00')}</p>
            </div>
          </div>
          <button id="dashGoClipperBtn" class="text-[11px] font-semibold px-2.5 py-1 rounded-xl bg-ink text-white hover:bg-zinc-800 transition shrink-0">✂️ Clips</button>
        </div>

        <div class="grid grid-cols-4 gap-1.5 text-center">
          <div class="p-1.5 rounded-xl bg-[#F7F6F2] border border-warmborder min-w-0">
            <div class="text-[9px] text-muted truncate">Views</div>
            <div class="text-xs font-extrabold text-ink truncate">${Number(v.views || 0).toLocaleString()}</div>
          </div>
          <div class="p-1.5 rounded-xl bg-[#F7F6F2] border border-warmborder min-w-0">
            <div class="text-[9px] text-muted truncate">CTR</div>
            <div class="text-xs font-extrabold text-ink truncate">${!v.ctrEstimated && v.ctr > 0 ? `${v.ctr}%` : '—'}</div>
          </div>
          <div class="p-1.5 rounded-xl bg-[#F7F6F2] border border-warmborder min-w-0">
            <div class="text-[9px] text-muted truncate">Avg Ret.</div>
            <div class="text-xs font-extrabold text-ink truncate">${(v.retentionReal || String(v.id || '').startsWith('vid_')) && v.avgRetention > 0 ? `${v.avgRetention}%` : '—'}</div>
          </div>
          <div class="p-1.5 rounded-xl bg-[#F7F6F2] border border-warmborder min-w-0">
            <div class="text-[9px] text-muted truncate">Score</div>
            <div class="text-xs font-extrabold text-emerald-700 truncate">${computeVideoPerformanceScore(v)}/100</div>
          </div>
        </div>

        <div class="relative flex-1 min-h-[180px] w-full"><canvas id="dashRetentionCanvas"></canvas></div>
      </div>
    </div>

    ${(() => {
      const sortedRecent = [...state.videos].sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
      const showIdx = ((state.dashShowcaseIdx || 0) % Math.max(1, sortedRecent.length));
      const showcaseSlice = [];
      for (let i = 0; i < Math.min(3, sortedRecent.length); i++) showcaseSlice.push(sortedRecent[(showIdx + i) % sortedRecent.length]);

      const fixIdx = fixQueue.length ? ((state.dashFixTickerIdx || 0) % fixQueue.length) : 0;
      const fixSlice = [];
      for (let i = 0; i < Math.min(3, fixQueue.length); i++) fixSlice.push(fixQueue[(fixIdx + i) % fixQueue.length]);

      return `
        <!-- 1. MOVING CHANNEL VIDEOS FEED (RIGHT BELOW BALANCED BENTO, NO DUPLICATE POSTER) -->
        <div id="dashMovingVideos" class="bento-card p-3.5 sm:p-4 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-emeraldpro pulse-dot"></span>
              <h2 class="text-xs sm:text-sm font-bold text-ink">Recent Videos</h2>
              <span class="text-[10px] text-muted hidden sm:inline">${showIdx + 1}/${sortedRecent.length}</span>
            </div>
            <div class="flex items-center gap-1">
              <button type="button" id="dashShowcasePrev" class="w-8 h-8 rounded-lg bg-[#F7F6F2] border border-warmborder hover:border-ink text-sm font-bold">‹</button>
              <button type="button" id="dashShowcaseNext" class="w-8 h-8 rounded-lg bg-[#F7F6F2] border border-warmborder hover:border-ink text-sm font-bold">›</button>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 ssiro-slide-in">
            ${showcaseSlice.map(sv => {
              const st = getVideoFixStatus(sv);
              return `
                <div data-pick-dash-vid="${escapeHtml(sv.id)}" class="dash-pick-vid-card cursor-pointer rounded-2xl border ${sv.id === v.id ? 'border-crimson bg-red-50/20' : 'border-warmborder bg-[#F7F6F2] hover:border-ink'} p-2.5 flex sm:flex-col gap-3 sm:gap-2 items-center sm:items-stretch transition min-w-0">
                  <img src="${escapeHtml(sv.thumbUrl || `https://i.ytimg.com/vi/${sv.id}/mqdefault.jpg`)}" alt="" class="w-32 sm:w-full aspect-video rounded-lg object-cover shrink-0 bg-black" />
                  <div class="min-w-0 flex-1 space-y-1">
                    <div class="text-[13px] font-bold text-ink line-clamp-2 leading-snug">${escapeHtml(sv.title)}</div>
                    <div class="flex flex-wrap items-center gap-1.5 text-[10px] text-muted">
                      <span>${Number(sv.views || 0).toLocaleString()} views</span>
                      <span>• Score ${st.afterScore}</span>
                      ${st.isFixed ? `<span class="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">${escapeHtml(st.verdictLabel)}</span>` : ''}
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <!-- 1B. VIRAL VIDEOS COLLAPSIBLE BANNER -->
        ${(() => {
          const avgV = Math.max(200, Math.round(state.videos.reduce((s, x) => s + (Number(x.views) || 0), 0) / Math.max(1, state.videos.length)));
          const viralList = state.videos.filter(x => x.health?.code === 'growing' || (Number(x.views) || 0) >= avgV * 1.5 || x.isViral)
            .sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0));
          const viralOpen = Boolean(state.dashViralOpen);
          return `
            <div id="dashViralSection" class="bento-card viral-banner-card overflow-hidden">
              <button type="button" id="dashViralToggle" class="w-full px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2 text-left">
                <span class="flex items-center gap-2 min-w-0">
                  <span class="w-6 h-6 rounded-full bg-emerald-500/15 text-emeraldpro flex items-center justify-center shrink-0 text-xs">🔥</span>
                  <span class="text-xs sm:text-sm font-bold text-ink truncate">Viral Videos (${viralList.length})</span>
                </span>
                <i data-lucide="${viralOpen ? 'chevron-down' : 'chevron-right'}" class="w-4 h-4 text-crimson shrink-0"></i>
              </button>
              ${viralOpen ? `
                <div class="px-3.5 sm:px-4 pb-3.5 pt-1 border-t border-warmborder space-y-2">
                  ${viralList.length ? viralList.slice(0, 6).map(vv => `
                    <div class="fix-video-card rounded-xl p-2.5 flex items-center gap-2.5">
                      <img src="${escapeHtml(lightThumbUrl(vv) || `https://i.ytimg.com/vi/${vv.id}/mqdefault.jpg`)}" alt="" loading="lazy" class="w-20 aspect-video rounded-lg object-cover shrink-0 bg-black" />
                      <div class="min-w-0 flex-1">
                        <div class="text-xs font-bold text-ink line-clamp-1">${escapeHtml(vv.title)}</div>
                        <div class="text-[10px] text-muted">${fmtCount(vv.views)} views • Score ${Math.round(vv.healthScore ?? videoSeoScore(vv) ?? 0)}/100</div>
                      </div>
                      <button type="button" data-select-vid-tab="${escapeHtml(vv.id)}|seo" class="dash-quick-vid-btn px-2.5 py-1 rounded-lg bg-white border border-warmborder text-[10px] font-bold text-ink shrink-0">SEO</button>
                    </div>
                  `).join('') : '<div class="text-xs text-muted py-1">No breakout viral videos detected yet.</div>'}
                </div>
              ` : ''}
            </div>
          `;
        })()}

        <!-- 2. VIDEOS NEEDING FIX (COMPACT CARDS + CATEGORY FILTERS + SCORE BARS) -->
        ${(() => {
          const fixOpen = state.dashFixOpen !== false;
          const activeFilter = state.dashFixFilter || 'all';
          const classifyFix = (fv) => {
            if (fv.thumbAudit?.verdict === 'weak' || (fv.issues || []).some(i => /thumb/i.test(i))) return 'thumb';
            if (fv.health?.code === 'dead' || (fv.health?.reasons || []).some(r => /metadata|description|hook/i.test(r))) return 'metadata';
            return 'seo';
          };
          const metaList = fixQueue.filter(fv => classifyFix(fv) === 'metadata');
          const thumbList = fixQueue.filter(fv => classifyFix(fv) === 'thumb');
          const seoList = fixQueue.filter(fv => classifyFix(fv) === 'seo');
          const filteredFix = activeFilter === 'metadata' ? metaList
            : activeFilter === 'thumb' ? thumbList
            : activeFilter === 'seo' ? seoList
            : fixQueue;

          return `
            <div id="dashFixQueueSection" class="bento-card overflow-hidden">
              <button type="button" id="dashFixToggle" class="fix-queue-header-bar w-full px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2 text-left">
                <span class="flex items-center gap-2 min-w-0">
                  <span class="w-5 h-5 rounded-full ${fixQueue.length ? 'bg-crimson text-white' : 'bg-emeraldpro text-white'} flex items-center justify-center shrink-0 text-[11px] font-extrabold">${fixQueue.length ? '!' : '✓'}</span>
                  <span class="text-xs sm:text-sm font-bold text-ink truncate">Videos Needing Fix (${fixQueue.length})</span>
                </span>
                <i data-lucide="${fixOpen ? 'chevron-down' : 'chevron-right'}" class="w-4 h-4 text-crimson shrink-0"></i>
              </button>

              ${fixOpen ? `
                <div class="p-3.5 sm:p-4 pt-2.5 space-y-3">
                  <!-- Category Filter Bar -->
                  <div class="flex flex-wrap items-center gap-1.5 pb-0.5">
                    <button type="button" data-quick-go="impact" title="Impact &amp; Fixed (${fixedTotalCount})" class="quick-go-btn w-8 h-8 rounded-xl border border-warmborder bg-white flex items-center justify-center text-ink shrink-0 hover:border-ink">
                      <i data-lucide="list-filter" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" data-fix-filter="all" class="fix-filter-pill px-3 py-1 rounded-full text-[11px] font-bold ${activeFilter === 'all' ? 'is-active' : ''}">All (${fixQueue.length})</button>
                    <button type="button" data-fix-filter="metadata" class="fix-filter-pill px-3 py-1 rounded-full text-[11px] font-bold ${activeFilter === 'metadata' ? 'is-active' : ''}">Metadata (${metaList.length})</button>
                    <button type="button" data-fix-filter="thumb" class="fix-filter-pill px-3 py-1 rounded-full text-[11px] font-bold ${activeFilter === 'thumb' ? 'is-active' : ''}">Thumb (${thumbList.length})</button>
                    <button type="button" data-fix-filter="seo" class="fix-filter-pill px-3 py-1 rounded-full text-[11px] font-bold ${activeFilter === 'seo' ? 'is-active' : ''}">SEO (${seoList.length})</button>
                  </div>

                  ${filteredFix.length ? `
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5 ssiro-slide-in">
                      ${filteredFix.slice(0, 12).map(fv => {
                        const h = fv.health || {};
                        const cat = classifyFix(fv);
                        const seoSc = Math.max(0, Math.min(100, Math.round(fv.healthScore ?? videoSeoScore(fv) ?? 0)));
                        const barColor = seoSc < 40 ? '#E63946' : seoSc < 70 ? '#F59E0B' : '#10B981';
                        const reasonLabel = cat === 'thumb' ? 'Weak thumbnail' : cat === 'metadata' ? 'Weak metadata' : 'Weak SEO';
                        const viewsTxt = fv.a28 ? `${fmtCount(fv.a28.v28)} views /28d` : `${fmtCount(fv.views)} views`;
                        return `
                          <div class="fix-video-card rounded-2xl p-3 space-y-2.5 min-w-0">
                            <div class="flex items-start gap-2.5 min-w-0">
                              <div class="relative w-28 sm:w-40 aspect-video rounded-xl overflow-hidden shrink-0 bg-black">
                                <img src="${escapeHtml(lightThumbUrl(fv) || `https://i.ytimg.com/vi/${fv.id}/mqdefault.jpg`)}" alt="" loading="lazy" class="w-full h-full object-cover" />
                                ${fv.duration && fv.duration !== '0:00' ? `<span class="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-bold leading-none">${escapeHtml(fv.duration)}</span>` : ''}
                              </div>
                              <div class="min-w-0 flex-1 space-y-1">
                                <div class="text-[13px] font-bold text-ink line-clamp-2 leading-snug">${escapeHtml(fv.title)}</div>
                                <div class="flex flex-wrap items-center gap-1 text-[11px]">
                                  <span class="font-bold ${h.code === 'dead' ? 'text-crimson' : 'text-amber-600'}">${escapeHtml(h.label || 'Weak')}</span>
                                  <span class="text-muted">• ${viewsTxt}</span>
                                </div>
                              </div>
                              <button type="button" data-dash-fix-now="${escapeHtml(fv.id)}" class="dash-fix-now-btn p-1 rounded-lg text-muted hover:text-ink shrink-0" title="Details">
                                <i data-lucide="more-vertical" class="w-4 h-4"></i>
                              </button>
                            </div>

                            <div class="flex items-center justify-between gap-2.5 pt-0.5">
                              <span class="text-[11px] font-semibold text-ink/90 truncate flex items-center gap-1.5">
                                <i data-lucide="trending-up" class="w-3.5 h-3.5 ${seoSc < 40 ? 'text-crimson' : 'text-amber-500'} shrink-0"></i>
                                <span>${reasonLabel} — SEO ${seoSc}/100</span>
                              </span>
                              <div class="fix-score-track w-20 sm:w-24 h-1.5 rounded-full overflow-hidden shrink-0">
                                <div class="h-full rounded-full transition-all" style="width:${Math.max(6, seoSc)}%; background:${barColor};"></div>
                              </div>
                            </div>

                            <div class="grid grid-cols-3 gap-2 pt-0.5">
                              <button type="button" data-dash-fix-now="${escapeHtml(fv.id)}" class="fix-action-btn dash-fix-now-btn rounded-xl bg-crimson hover:bg-red-600 text-white text-[11px] font-bold transition">
                                <i data-lucide="wrench" class="w-3.5 h-3.5 shrink-0"></i>
                                <span>Fix Now</span>
                              </button>
                              <button type="button" data-select-vid-tab="${escapeHtml(fv.id)}|seo" class="fix-action-btn dash-quick-vid-btn rounded-xl bg-white border border-warmborder hover:border-ink text-ink text-[11px] font-bold transition">
                                <i data-lucide="bar-chart-2" class="w-3.5 h-3.5 shrink-0"></i>
                                <span>SEO</span>
                              </button>
                              <button type="button" data-select-vid-tab="${escapeHtml(fv.id)}|thumbnail" class="fix-action-btn dash-quick-vid-btn rounded-xl bg-white border border-warmborder hover:border-ink text-ink text-[11px] font-bold transition">
                                <i data-lucide="image" class="w-3.5 h-3.5 shrink-0"></i>
                                <span>Thumb</span>
                              </button>
                            </div>
                          </div>
                        `;
                      }).join('')}
                    </div>
                  ` : `
                    <div class="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1 text-xs">
                      <div class="font-bold text-emerald-800">✅ All good${activeFilter !== 'all' ? ` in ${activeFilter}` : ''} — no fixes needed</div>
                      <div class="text-[11px] text-emerald-800 leading-relaxed">
                        ${healthCounts.real ? 'No weak titles, descriptions, tags or thumbnails found.' : 'No major metadata issues. Connect Analytics for real views/CTR.'}
                        ${cooldownSummary.count ? ` ${cooldownSummary.count} fixed videos in tracking (next check in ${cooldownSummary.minDaysLeft}d).` : ''}
                      </div>
                    </div>
                  `}
                </div>
              ` : ''}
            </div>
          `;
        })()}
      `;
    })()}
  `;
}

function openAutoFixQueueModal() {
  const queue = getAutoFixQueueVideos(state.videos);
  const wait = getCooldownWaitingSummary(state.videos);
  openModal(`Fixes Ready (${queue.length})`, `
    <div class="space-y-4">
      ${queue.length ? `
        
        <div class="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
          ${queue.map(qv => `
            <div class="p-3 rounded-2xl bg-[#F7F6F2] border border-warmborder flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex items-start gap-2.5 min-w-0">
                <img src="${escapeHtml(qv.thumbUrl || `https://i.ytimg.com/vi/${qv.id}/mqdefault.jpg`)}" alt="" class="w-20 aspect-video rounded-lg object-cover shrink-0 bg-black" />
                <div class="min-w-0 space-y-1">
                  <div class="text-xs font-bold text-ink line-clamp-2">${escapeHtml(qv.title)}</div>
                  <div class="flex flex-wrap gap-1">
                    ${(qv.issues || []).slice(0, 3).map(iss => `<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-red-50 text-crimson">${escapeHtml(iss)}</span>`).join('')}
                  </div>
                  ${qv.health?.reasons?.length ? `<div class="text-[10px] text-muted leading-snug">${escapeHtml(qv.health.reasons.slice(0, 2).join(' · '))}</div>` : ''}
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" data-modal-fix-id="${escapeHtml(qv.id)}" class="modal-fix-now-btn px-3 py-1.5 rounded-xl bg-crimson text-white text-[11px] font-bold hover:bg-red-600">Fix Now</button>
                <button type="button" data-modal-go-seo="${escapeHtml(qv.id)}" class="modal-go-seo-btn px-2.5 py-1.5 rounded-xl bg-ink text-white text-[11px] font-bold">SEO Surgeon</button>
              </div>
            </div>
          `).join('')}
        </div>
      ` : `
        <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
          <div class="font-bold text-emerald-800">✅ No Pending Auto-Fixes Right Now</div>
          <p class="text-emerald-700">${wait.count ? `${wait.count} fixed video(s) are safely resting in the ${FIX_COOLDOWN_DAYS}-day algorithm wait window (next check in ${wait.minDaysLeft} day(s)).` : 'All channel videos are healthy.'}</p>
        </div>
      `}
      ${wait.count ? `
        <div class="pt-2 border-t border-warmborder space-y-1.5">
          <div class="text-[11px] font-bold text-muted">⏳ Fixed Videos in ${FIX_COOLDOWN_DAYS}-Day Observation (${wait.count})</div>
          <div class="space-y-1">
            ${wait.items.slice(0, 5).map(w => `
              <div class="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-xl bg-white border border-warmborder">
                <span class="truncate pr-2 font-medium text-ink">${escapeHtml(w.video.title)}</span>
                <span class="shrink-0 font-bold text-amber-700">${w.status.daysLeft}d left</span>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
    </div>
  `);

  document.querySelectorAll('.modal-fix-now-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-modal-fix-id');
      closeModal();
      openFixReviewModal(id);
    });
  });
  document.querySelectorAll('.modal-go-seo-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.selectedVideoId = btn.getAttribute('data-modal-go-seo');
      state.activeTab = 'seo';
      closeModal();
      renderAll();
    });
  });
}

// ============================================================================
// VIEW 1C: IMPACT & FIXED VIDEOS TRACKER (BEFORE vs AFTER ROI + 14D WAIT)
// ============================================================================
async function runImpactLedgerAnalysis() {
  const entries = Object.values(state.fixHistory || {}).filter(r => r && r.liveVerified === true);
  if (!entries.length) { showToast('No live fixes tracked', 'info'); return; }
  if (!state.oauth.accessToken && !state.oauth.ytApiKey) { showToast('Connect YouTube for tracking', 'info'); openChannelConnectModal(); return; }
  const res = await autoTrackFixImpacts({ force: true });
  const anyAnalytics = entries.some(r => r.impact?.source === 'analytics');
  if (!analyticsTokenReady()) showToast('Sign in for analytics — views snapshot updated', 'info');
  else if (res?.errors && !res?.tracked) showToast('No analytics data yet — try later', 'error');
  else showToast(`✅ ${res?.tracked || 0} videos updated`);
  // Short AI read-out only on finished windows with real numbers; otherwise the rule verdict is shown as-is.
  const done = entries.filter(r => { const lv = state.videos.find(x => x.id === r.videoId); const st = getVideoFixStatus(lv, r); return !st.inCooldown && r.impact?.before && r.impact?.after && !r.aiAnalysis; }).slice(0, 8);
  if (anyAnalytics && done.length && getActiveProviders().length) {
    const rows = done.map(r => ({ videoId: r.videoId, title: (r.afterTitle || r.videoTitle).slice(0, 70), change: r.fixType, before: r.impact.before, after: r.impact.after, verdict: computeImpactVerdict(r).label }));
    try {
      const ai = await runMasterAI({
        taskType: 'reasoning', json: true, maxTokens: 900,
        systemPrompt: 'You are a YouTube growth analyst. Use ONLY the numbers given (per-day averages, 14 days before vs after a metadata/thumbnail change). Return STRICT JSON: {"analyses":[{"videoId":"...","summary":"1-2 short Hindi sentences: what moved (views/day, impressions, CTR, avg viewed %) and the single next step"}]}. Never invent numbers.',
        userPrompt: JSON.stringify(rows),
        demoFallbackFn: () => JSON.stringify({ analyses: [] })
      });
      (extractJsonFromAI(ai.text).analyses || []).forEach(it => { if (state.fixHistory[it.videoId]) state.fixHistory[it.videoId].aiAnalysis = String(it.summary || '').replace(/\*{2,}/g, '').trim().slice(0, 400); });
    } catch (e) {}
  }
  saveState();
  renderAll();
}

function impactMetricTile(label, b, a, unit = '', digits = 1) {
  const has = a != null && b != null;
  const d = has ? +(a - b).toFixed(digits) : null;
  const pct = has && b > 0 ? Math.round((a - b) / b * 100) : null;
  const tone = d == null ? 'text-muted' : d > 0 ? 'text-emerald-700' : d < 0 ? 'text-crimson' : 'text-muted';
  const fmt = (x) => x == null ? '—' : `${Number(x).toLocaleString(undefined, { maximumFractionDigits: digits })}${unit}`;
  return `<div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder min-w-0">
    <div class="text-[10px] text-muted truncate">${label}</div>
    <div class="font-extrabold text-ink text-xs mt-0.5 truncate">${fmt(b)} → ${fmt(a)}</div>
    <div class="text-[10px] font-bold ${tone}">${d == null ? '&nbsp;' : `${d > 0 ? '+' : ''}${unit === '%' ? `${d} pt` : pct != null ? `${pct > 0 ? '+' : ''}${pct}%` : d}`}</div>
  </div>`;
}
function impactSparkHtml(daily = []) {
  if (!daily.length) return '';
  const max = Math.max(1, ...daily.map(x => x.v));
  return `<div class="flex items-end gap-[2px] h-10" title="Daily views — grey: before, red: after">
    ${daily.map(x => `<div class="flex-1 rounded-sm ${x.post ? 'bg-crimson' : 'bg-stone-300'}" style="height:${Math.max(4, Math.round(x.v / max * 100))}%" title="${escapeHtml(x.d)}: ${x.v} views${x.c != null ? ` · CTR ${x.c}%` : ''}"></div>`).join('')}
  </div>`;
}
function renderImpactView() {
  const curChId = state.selectedChannel;
  const allEntries = Object.values(state.fixHistory || {})
    .filter(rec => rec && rec.liveVerified === true)
    .filter(rec => !curChId || curChId === 'live' || !rec.channelId || rec.channelId === curChId || state.videos.some(v => v.id === rec.videoId))
    .sort((a, b) => new Date(b.fixedAt || 0) - new Date(a.fixedAt || 0));
  const enrichedAll = allEntries.map(rec => {
    const liveVid = state.videos.find(x => x.id === rec.videoId);
    return { rec, liveVid, st: getVideoFixStatus(liveVid, rec) };
  });
  const filterMode = state.impactFilter || 'all';
  const live = enrichedAll.filter(x => !x.rec.archived);
  const lists = {
    all: live,
    active: live.filter(x => x.st.inCooldown || x.st.verdict === 'pending_data'),
    improved: live.filter(x => x.st.verdict === 'improved'),
    refix: live.filter(x => x.st.verdict === 'needs_recheck'),
    archived: enrichedAll.filter(x => x.rec.archived)
  };
  const enriched = lists[filterMode] || lists.all;
  const realCnt = enrichedAll.filter(x => x.rec.impact?.source === 'analytics').length;
  const lastTrack = state.lastImpactTrackAt ? new Date(state.lastImpactTrackAt) : null;

  return `
    ${moduleHeader('impact', `
      <div class="flex flex-wrap items-center gap-1.5">
        ${lastTrack ? `<span class="text-[10px] text-muted">Updated ${lastTrack.toLocaleDateString()} ${lastTrack.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>` : ''}
        ${enrichedAll.length ? `<button id="exportImpactCsvBtn" title="Export CSV" class="w-8 h-8 rounded-xl bg-white border border-warmborder hover:border-ink text-ink flex items-center justify-center"><i data-lucide="download" class="w-3.5 h-3.5"></i></button>` : ''}
        ${enrichedAll.length ? `<button id="clearAllImpactBtn" title="Clear all" class="w-8 h-8 rounded-xl bg-white border border-warmborder hover:border-crimson text-crimson flex items-center justify-center"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>` : ''}
        <button id="impactSyncAndAnalyzeBtn" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-crimson text-white hover:bg-red-600 transition flex items-center gap-1.5">
          <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i> Refresh
        </button>
      </div>
    `)}

    <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
      <div class="bento-card p-4"><div class="text-[11px] font-medium text-muted">Tracking</div><div class="mt-1 text-2xl font-extrabold text-amberpro">${lists.active.length}</div></div>
      <div class="bento-card p-4"><div class="text-[11px] font-medium text-muted">Worked</div><div class="mt-1 text-2xl font-extrabold text-emeraldpro">${lists.improved.length}</div></div>
      <div class="bento-card p-4"><div class="text-[11px] font-medium text-muted">No gain → Re-fix</div><div class="mt-1 text-2xl font-extrabold text-crimson">${lists.refix.length}</div></div>
      <div class="bento-card p-4"><div class="text-[11px] font-medium text-muted">Data source</div><div class="mt-1 text-sm font-extrabold ${realCnt ? 'text-emeraldpro' : 'text-muted'}">${realCnt ? `YouTube Analytics (${realCnt})` : enrichedAll.length ? 'Views snapshot (approx)' : '—'}</div></div>
    </div>

    ${infoToggle(`हर live बदलाव (Title/Description/Tags/Thumbnail) के बाद वीडियो <b>14 दिन lock</b> रहता है। YouTube Analytics से fix से पहले के 14 दिन और बाद के दिनों का <b>प्रति-दिन औसत</b> (Views, Impressions, CTR, Avg viewed %) मिलाया जाता है; data 2-3 दिन देर से आता है। 14 दिन बाद: सुधार हुआ → <b>Worked</b> (दोबारा नहीं छेड़ा जाएगा); सुधार नहीं → Fix Queue में वापस। App खुलते ही दिन में एक बार अपने-आप update होता है।`, 'How it is measured')}

    ${enrichedAll.length ? `
      <div class="flex flex-wrap gap-1.5">
        ${[['all', 'All', lists.all.length], ['active', 'Tracking', lists.active.length], ['improved', 'Worked', lists.improved.length], ['refix', 'Re-fix', lists.refix.length], ['archived', 'Archived', lists.archived.length]].map(([fk, fl, n]) => `
          <button type="button" data-impact-filter="${fk}" class="impact-filter-pill px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${filterMode === fk ? 'bg-ink text-white' : 'bg-white border border-warmborder text-muted hover:text-ink'}">${fl} (${n})</button>
        `).join('')}
      </div>
    ` : ''}

    ${!enriched.length ? `
      <div class="bento-card p-8 text-center space-y-1.5">
        <div class="text-sm font-bold text-ink">${enrichedAll.length ? 'Nothing in this filter' : 'No live fixes'}</div>
        <p class="text-xs text-muted max-w-md mx-auto">${enrichedAll.length ? '' : ''}</p>
      </div>
    ` : `
      <div class="space-y-3">
        ${enriched.map(({ rec, liveVid, st }) => {
          const pctWait = Math.min(100, Math.round((st.daysSinceFix / st.cooldownDays) * 100));
          const titleDisplay = liveVid?.title || rec.afterTitle || rec.videoTitle;
          const ytUrl = rec.videoId && !/^(vid_|studio_|custom)/.test(rec.videoId) ? `https://www.youtube.com/watch?v=${rec.videoId}` : '';
          const im = rec.impact;
          const b = im?.before, a = im?.after;
          const iv = st.impact || {};
          const toneCls = st.verdictTone === 'emerald' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : st.verdictTone === 'crimson' ? 'bg-red-50 text-crimson border-red-200' : 'bg-amber-50 text-amber-800 border-amber-200';
          const titleChanged = rec.videoTitle && titleDisplay && rec.videoTitle !== titleDisplay;
          return `
            <div class="bento-card p-4 space-y-3 ${rec.archived ? 'opacity-80' : ''}">
              <div class="flex items-start gap-3">
                <img src="${escapeHtml(rec.thumbUrl || lightThumbUrl(liveVid || {}))}" alt="" loading="lazy" class="w-24 sm:w-28 aspect-video rounded-xl object-cover shrink-0 bg-black border border-warmborder" />
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex items-start justify-between gap-2">
                    <div class="text-xs sm:text-sm font-bold text-ink line-clamp-2">${escapeHtml(titleDisplay)}</div>
                    <span class="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border ${toneCls}">${escapeHtml(st.verdictLabel)}</span>
                  </div>
                  ${titleChanged ? `<div class="text-[10px] text-muted line-clamp-1">Before: ${escapeHtml(rec.videoTitle)}</div>` : ''}
                  <div class="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span class="px-1.5 py-0.5 rounded bg-white border border-warmborder font-bold text-ink">${escapeHtml(rec.fixType)}</span>
                    <span class="text-muted">${new Date(rec.fixedAt).toLocaleDateString()}</span>
                    ${(rec.cycles || []).length ? `<span class="text-muted">· Fix #${rec.cycles.length + 1}</span>` : ''}
                  </div>
                </div>
              </div>

              ${st.inCooldown ? `
                <div class="space-y-1">
                  <div class="flex justify-between text-[10px] font-semibold text-muted"><span>Day ${Math.floor(st.daysSinceFix)}/${st.cooldownDays}</span><span>${st.daysLeft}d left</span></div>
                  <div class="h-1.5 w-full rounded-full bg-stone-200 overflow-hidden"><div class="h-full bg-amberpro" style="width:${pctWait}%"></div></div>
                </div>` : ''}

              ${b || a ? `
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  ${impactMetricTile('Views / day', b?.viewsPerDay, a?.viewsPerDay)}
                  ${impactMetricTile('Impressions / day', b?.imprPerDay, a?.imprPerDay)}
                  ${impactMetricTile('CTR', b?.ctr, a?.ctr, '%', 2)}
                  ${impactMetricTile('Avg viewed', b?.avp, a?.avp, '%')}
                </div>
                <div class="text-[10px] text-muted">Before: ${b ? `${b.from} → ${b.to} (${b.days}d)` : '—'} · After: ${a ? `${a.from} → ${a.to} (${a.days}d)` : 'Data in 2–3 days'}${im?.hasImpr === false ? ' · No impressions/CTR' : ''}</div>
                ${impactSparkHtml(im?.daily || [])}
              ` : `
                <div class="grid grid-cols-2 gap-2">
                  ${impactMetricTile('Total views (snapshot)', rec.beforeViews, st.curViews, '', 0)}
                  ${impactMetricTile('Likes', rec.beforeLikes, rec.afterLikes ?? liveVid?.likes, '', 0)}
                </div>
                <div class="text-[10px] text-muted">${analyticsTokenReady() ? 'Data on next refresh' : 'Approx · sign in'}${rec.impactError ? ` · ${escapeHtml(rec.impactError)}` : ''}</div>
              `}

              ${(iv.reasons || []).length && !st.inCooldown ? `<div class="text-[11px] text-ink">${escapeHtml(iv.reasons.join(' · '))}${iv.approx ? ' <span class="text-muted">(approx)</span>' : ''}</div>` : ''}
              ${rec.aiAnalysis ? `<div class="p-2.5 rounded-xl bg-white border border-warmborder text-[11px] text-ink leading-relaxed">${escapeHtml(rec.aiAnalysis)}</div>` : ''}

              <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-warmborder/60">
                <div class="flex flex-wrap items-center gap-1.5">
                  ${ytUrl ? `<a href="${escapeHtml(ytUrl)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-white border border-warmborder hover:border-ink text-[10px] font-bold text-ink">↗ YouTube</a>` : ''}
                  ${st.verdict === 'needs_recheck' && liveVid ? `<button type="button" data-impact-recheck="${escapeHtml(rec.videoId)}" class="impact-recheck-btn px-2.5 py-1 rounded-lg bg-crimson text-white text-[10px] font-bold">Fix again</button>` : ''}
                </div>
                <div class="flex items-center gap-1">
                  <button type="button" data-impact-archive="${escapeHtml(rec.videoId)}" title="${rec.archived ? 'Unarchive' : 'Archive'}" class="impact-archive-btn w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 text-ink flex items-center justify-center"><i data-lucide="${rec.archived ? 'archive-restore' : 'archive'}" class="w-3.5 h-3.5"></i></button>
                  <button type="button" data-impact-delete="${escapeHtml(rec.videoId)}" title="Delete record" class="impact-delete-btn w-7 h-7 rounded-lg bg-red-50 hover:bg-red-100 text-crimson flex items-center justify-center"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `}
  `;
}

// ============================================================================
// VIEW 1B: CHANNEL FULL AUDIT STATUS (REAL ANALYTICS, BRAIN & MULTI-AGENT PLAN)
// ============================================================================
function renderFullAuditView() {
  const curCh = state.savedChannels.find(x => x.id === state.selectedChannel);
  if (!curCh || !state.videos.length) {
    return `
      ${moduleHeader('full_audit')}
      <div class="bento-card p-6 text-center space-y-3">
        <div class="text-sm font-bold text-ink">No Channel Synced Yet</div>
        <p class="text-xs text-muted">Sign in to YouTube first</p>
        <button id="auditEmptyConnectBtn" class="px-4 py-2 rounded-xl text-xs font-bold bg-crimson text-white hover:bg-red-600 transition">Connect YouTube Channel</button>
      </div>
    `;
  }
  const brain = curCh.channelBrain || analyzeChannelDnaAndSkill(curCh, state.videos);
  curCh.channelBrain = brain;
  const ra = curCh.realAnalytics;
  const sum = ra?.summary || null;
  const history = curCh.auditHistory || [];
  const todayKey = new Date().toISOString().slice(0, 10);
  const longs = state.videos.filter(x => x.type === 'Video' || x.type === 'Long Video');
  const shorts = state.videos.filter(x => x.type === 'Short');
  const avgRet = state.videos.length ? Math.round(state.videos.reduce((s, x) => s + (x.avgRetention || 0), 0) / state.videos.length) : 0;
  const weakSeoCount = state.videos.filter(x => auditSeoMetadata(x.optimizedTitle || x.title, x.optimizedDescription || x.description, x.optimizedTags || x.tags).overall < 68).length;
  const clipReadyCount = longs.filter(x => parseIsoDuration(x.duration || '').seconds >= 480).length;
  const questionComments = (state.comments || []).filter(c => c.category === 'question' || c.category === 'criticism').length;
  const fmtDur = (sec) => `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, '0')}s`;
  const auditDigest = channelHealthDigest(state.videos);

  return `
    ${moduleHeader('full_audit', `
      <div class="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
        <button id="auditRefreshAnalyticsBtn" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-white border border-warmborder hover:border-ink transition">↻ Real Analytics</button>
        <button id="runDeepFullAuditBtn" class="px-3.5 py-1.5 rounded-xl text-[11px] font-bold bg-crimson text-white hover:bg-red-600 transition flex items-center gap-1.5">
          <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> Run Daily Full Audit
        </button>
      </div>
    `)}

    ${renderWeeklyReportCard()}

    <!-- SECTION 1: REAL YOUTUBE ANALYTICS API v2 (28 DAYS) -->
    <div class="bento-card p-4 sm:p-5 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-bold text-ink">Real YouTube Analytics (Last 28 Days)</h2>
          <p class="text-[10px] text-muted">${sum ? `Live API Data • ${escapeHtml(ra.fetchedAt.slice(0, 10))}` : 'Sign in → ↻ Real Analytics'}</p>
        </div>
        <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full ${sum ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}">${sum ? '● Real API Live' : '● OAuth Needed'}</span>
      </div>

      ${sum ? `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder">
            <div class="text-[10px] text-muted">28d Views</div>
            <div class="text-base font-extrabold text-ink">${sum.views.toLocaleString()}</div>
          </div>
          <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder">
            <div class="text-[10px] text-muted">Watch Time</div>
            <div class="text-base font-extrabold text-ink">${sum.watchHours.toLocaleString()} hrs</div>
          </div>
          <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder">
            <div class="text-[10px] text-muted">Avg Retention</div>
            <div class="text-base font-extrabold text-emerald-700">${sum.avgRetentionPct}% <span class="text-[10px] font-normal text-muted">(${fmtDur(sum.avgViewDurSec)})</span></div>
          </div>
          <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder">
            <div class="text-[10px] text-muted">Net Subscribers</div>
            <div class="text-base font-extrabold ${sum.netSubs >= 0 ? 'text-emerald-700' : 'text-crimson'}">${sum.netSubs >= 0 ? '+' : ''}${sum.netSubs.toLocaleString()} <span class="text-[10px] font-normal text-muted">(+${sum.subsGained}/-${sum.subsLost})</span></div>
          </div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] px-1 text-muted">
          <span>Engagement (28d): 👍 <strong>${sum.likes.toLocaleString()}</strong> • 💬 <strong>${sum.comments.toLocaleString()}</strong> • 🔗 <strong>${sum.shares.toLocaleString()}</strong></span>
          <span>${auditDigest.ctr != null ? `CTR (28d): <strong>${auditDigest.ctr}%</strong> · Impressions ${fmtCount(auditDigest.impr)}` : 'CTR: YouTube ने इस report में नहीं दिया'}</span>
        </div>
        ${(ra.dailyRows && ra.dailyRows.length) ? `<div class="relative h-40 w-full"><canvas id="auditAnalyticsChartCanvas"></canvas></div>` : ''}
      ` : `
        <div class="p-3.5 rounded-xl bg-[#F7F6F2] border border-warmborder flex flex-wrap items-center justify-between gap-2 text-xs">
          <span class="text-muted">Connect OAuth for watch hours & retention</span>
          <button id="auditReconnectQuickBtn" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-crimson text-white hover:bg-red-600 transition shrink-0">⚡ Connect</button>
        </div>
      `}
    </div>

    <!-- SECTION 2: CHANNEL BRAIN & LEARNED SKILL PROFILE -->
    <div class="bento-card p-4 sm:p-5 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-sm font-bold text-ink">Channel DNA</h2>
        <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-stone-100 text-ink">${escapeHtml(brain.dominantFormat)}</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <div class="p-3 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-1">
          <div class="text-[10px] font-bold uppercase text-muted">Format &amp; Voice</div>
          <div class="font-bold text-ink">${escapeHtml(brain.languageTone)}</div>
          <div class="text-[11px] text-muted">${brain.counts.videos} Videos • ${brain.counts.shorts} Shorts • ${brain.counts.live} Live</div>
        </div>
        <div class="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-1">
          <div class="text-[10px] font-bold uppercase text-emerald-700">Winning Strength</div>
          <div class="text-[11px] font-semibold text-ink">${escapeHtml(brain.bestFormatInsight)}</div>
          <div class="flex flex-wrap gap-1 pt-0.5">${(brain.topTopics || []).slice(0, 4).map(t => `<span class="text-[10px] px-1.5 py-0.5 rounded bg-white border border-warmborder text-ink">${escapeHtml(t)}</span>`).join('')}</div>
        </div>
        <div class="p-3 rounded-xl bg-red-50/40 border border-red-200 space-y-1">
          <div class="text-[10px] font-bold uppercase text-crimson">Bottlenecks Detected</div>
          <div class="text-[11px] text-ink">${brain.weakAreas.length ? escapeHtml(brain.weakAreas.join(' • ')) : 'No major leaks'}</div>
        </div>
      </div>
      <div class="flex flex-col sm:flex-row gap-2 pt-1">
        <input id="auditBrainNotesIn" type="text" value="${escapeHtml(brain.customNotes || '')}" placeholder="Channel goal / rules…" class="flex-1 min-w-0 px-3 py-2 rounded-xl border border-warmborder text-xs bg-white" />
        <button id="saveBrainNoteBtn" class="px-3.5 py-2 rounded-full text-[11px] font-bold bg-crimson text-white hover:bg-red-600 shrink-0">Train Brain</button>
      </div>
    </div>

    ${renderAuditHealthSection(auditDigest)}

    <!-- SECTION 4: FULL STRATEGIC AUDIT & NEXT CONTENT PLAN -->
    <div class="bento-card p-4 sm:p-5 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <h2 class="text-sm font-bold text-ink">AI Growth Plan</h2>
          <span class="text-[10px] text-muted">${todayKey}</span>
        </div>
      </div>
      <div id="fullAuditAiBox" class="p-3.5 sm:p-4 rounded-2xl bg-[#F7F6F2] border border-warmborder text-xs leading-relaxed text-ink">${renderFullAuditReportHtml(state.fullAuditReport)}</div>
    </div>

    <!-- SECTION 5: DAILY AUDIT TRACKER -->
    ${history.length ? `
      <div class="bento-card p-4 sm:p-5 space-y-2.5">
        <h2 class="text-sm font-bold text-ink">Audit Log (${history.length}d)</h2>
        <div class="space-y-2 max-h-56 overflow-y-auto scrollbar-thin">
          ${[...history].reverse().map(h => `
            <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span class="font-bold text-ink">${escapeHtml(h.date)}</span>
                <span class="text-[11px] text-muted ml-2">Health: <strong>${h.avgHealth}/100</strong> • SEO: <strong>${h.avgSeo}/100</strong>${h.views28d ? ` • 28d Views: <strong>${Number(h.views28d).toLocaleString()}</strong>` : ''}</span>
              </div>
              <span class="text-[10px] font-semibold px-2 py-0.5 rounded bg-white border border-warmborder text-ink">${escapeHtml(h.focus || 'Growth Check')}</span>
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}
  `;
}

// ============================================================================
// VIEW 2: CHANNEL DOCTOR & RETENTION X-RAY
// ============================================================================
function doctorMetricsLine(v) {
  const a = v.a28;
  const parts = [];
  if (a) {
    parts.push(`28d views ${a.v28} (prev 28d ${a.p28})`);
    if (a.imp28 != null) parts.push(`impressions ${a.imp28}`);
    if (a.ctr28 != null) parts.push(`CTR ${a.ctr28}%`);
    if (a.avp28 != null) parts.push(`avg viewed ${a.avp28}%`);
    parts.push(`watch ${a.wm28} min`);
  } else {
    parts.push(`lifetime views ${v.views}`);
    if (v.retentionReal) parts.push(`avg viewed ${v.avgRetention}%`);
  }
  parts.push(`SEO ${v.health?.seo ?? computeVidIqSeoScore(v).total}/100`);
  if (v.thumbAudit?.score) parts.push(`thumbnail ${v.thumbAudit.score}/100`);
  return parts.join(', ');
}
// Metric tiles: this video vs the channel median of its own group (Video / Short / Live)
function doctorCompareTilesHtml(v, ctx) {
  const a = v.a28; if (!a) return '';
  let c = {}; try { const all = ctx || buildHealthContext(state.videos); let g = healthGroup(v); if (g === 'live' && (all.live?.n || 0) < 5) g = 'long'; c = all[g] || {}; } catch (e) {}
  const tile = (label, val, ref, refLabel, unit = '', higherIsBetter = true) => {
    if (val == null) return '';
    const pct = ref ? Math.round((val - ref) / Math.max(0.01, ref) * 100) : null;
    const good = pct == null ? null : higherIsBetter ? pct >= 0 : pct <= 0;
    const tone = pct == null ? 'text-muted' : good ? 'text-emerald-700' : pct <= -30 ? 'text-crimson' : 'text-amber-700';
    const fmt = (x) => unit === '%' ? `${(+x).toFixed(1).replace(/\.0$/, '')}%` : fmtCount(Math.round(x));
    return `<div class="p-2.5 rounded-xl bg-white border border-warmborder">
      <div class="text-[10px] font-semibold text-muted">${label}</div>
      <div class="text-base font-extrabold text-ink leading-tight">${fmt(val)}</div>
      <div class="text-[10px] font-semibold ${tone}">${pct == null ? '—' : `${pct > 0 ? '+' : ''}${pct}%`} <span class="text-muted font-medium">vs ${refLabel} ${ref != null ? fmt(ref) : '—'}</span></div>
    </div>`;
  };
  return `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
    ${tile('Views · 28d', a.v28, a.p28 || null, 'prev')}
    ${tile('Impressions', a.imp28, c.imp, 'median')}
    ${tile('CTR', a.ctr28, c.ctr, 'median', '%')}
    ${tile('Avg viewed', a.avp28, c.avp, 'median', '%')}
  </div>`;
}
function renderDoctorDiagnosisHtml(v, ctx) {
  const h = v.health || {};
  const lock = getVideoFixLock(v);
  const nextStep = lock.locked ? lock.reason
    : h.fixable ? `Fix: ${(h.levers || []).includes('packaging') ? 'Thumbnail + Title' : ''}${(h.levers || []).includes('packaging') && ((h.levers || []).includes('discovery') || (h.levers || []).includes('metadata')) ? ' और ' : ''}${(h.levers || []).includes('discovery') || (h.levers || []).includes('metadata') ? 'SEO (title, description, tags)' : ''}`
    : h.contentOnly ? 'Metadata ठीक है — अगली videos में hook/शुरुआत सुधारें'
    : h.code === 'new' ? 'Wait — YouTube is testing'
    : 'No change needed';
  return `
    <div class="flex flex-wrap items-center gap-2"><span class="font-bold text-ink">${escapeHtml(h.label || 'Status')}</span><span class="text-[10px] text-muted">${h.real ? 'YouTube Analytics · 28d' : 'Approx'}</span></div>
    ${v.a28 ? doctorCompareTilesHtml(v, ctx) : `<div class="text-[11px] text-muted">${escapeHtml(doctorMetricsLine(v))}</div>`}
    ${(h.reasons || []).length ? `<ul class="list-disc pl-4 space-y-1 text-ink">${h.reasons.map(r => `<li>${escapeHtml(r)}</li>`).join('')}</ul>` : ''}
    <div class="text-[11px]"><strong class="text-ink">Next:</strong> <span class="text-ink">${escapeHtml(nextStep)}</span></div>
    ${h.fixable && !lock.locked ? `<button type="button" data-dash-fix-now="${escapeHtml(v.id)}" class="dash-fix-now-btn px-3 py-1.5 rounded-xl bg-crimson text-white text-[11px] font-bold">Fix Now</button>` : ''}
  `;
}
function renderDoctorView() {
  const v = getSelectedVideo();
  if (!v) {
    return `
      ${moduleHeader('doctor', `
        <label class="cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-warmborder px-3 py-1.5 rounded-xl hover:bg-stone-50">
          <i data-lucide="upload" class="w-3.5 h-3.5"></i> Import Studio CSV
          <input id="csvImportInput" type="file" accept=".csv" class="hidden" />
        </label>
      `)}
      <div class="bento-card p-6 text-center space-y-2">
        <div class="text-sm font-bold text-ink">No Channel Videos Synced Yet</div>
        <p class="text-xs text-muted">Connect YouTube first</p>
      </div>
    `;
  }
  const curChDoc = state.savedChannels.find(x => x.id === state.selectedChannel);
  const needsResyncNotice = curChDoc && (!curChDoc.typeVerified || curChDoc.typeVerified < 4);
  const docTabs = ['All', 'Weak', 'Video', 'Short', 'Live'];
  const HC = { Dead: 'dead', Slowing: 'slowing', Stable: 'stable', Growing: 'growing', New: 'new' };
  const matchDoctorFilter = (x, f) => f === 'All' || (f === 'Weak' && ['dead', 'slowing'].includes(x.health?.code)) || (HC[f] && x.health?.code === HC[f]) || (f === 'Tracking' && getVideoFixLock(x).locked) || x.type === f || (f === 'Video' && x.type === 'Long Video') || (f === 'Live' && x.type === 'Live Stream');
  const weakN = state.videos.filter(x => ['dead', 'slowing'].includes(x.health?.code)).length;
  const activeDocFilter = state.doctorFilter || (weakN ? 'Weak' : 'All');
  const docQ = String(state.doctorQ || '').trim().toLowerCase();
  const docSort = state.doctorSort || 'worst';
  const rank = { dead: 0, slowing: 1, stable: 2, new: 3, growing: 4 };
  const trendOf = (x) => x.a28 && x.a28.p28 ? (x.a28.v28 - x.a28.p28) / x.a28.p28 : 0;
  const filteredDocVideos = state.videos.filter(item => matchDoctorFilter(item, activeDocFilter) && (!docQ || String(item.title || '').toLowerCase().includes(docQ)))
    .sort((a, b) => docSort === 'newest' ? new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0)
      : docSort === 'views' ? (b.a28?.v28 ?? b.views ?? 0) - (a.a28?.v28 ?? a.views ?? 0)
      : ((rank[a.health?.code] ?? 5) - (rank[b.health?.code] ?? 5)) || (trendOf(a) - trendOf(b)) || ((a.a28?.v28 ?? a.views ?? 0) - (b.a28?.v28 ?? b.views ?? 0)));
  const docShow = Math.max(24, Number(state.doctorShow) || 24);
  const healthCtx = (() => { try { return buildHealthContext(state.videos); } catch (e) { return null; } })();
  const hcCount = state.videos.reduce((acc, x) => { const c = x.health?.code; if (c) acc[c] = (acc[c] || 0) + 1; return acc; }, {});
  let fixQN = 0, trackN = 0; try { fixQN = getAutoFixQueueVideos(state.videos).length; trackN = state.videos.filter(x => getVideoFixLock(x).locked).length; } catch (e) {}
  const sumTile = (key, label, n, tone) => `<button type="button" data-doc-filter="${key}" class="doc-filter-btn p-2.5 rounded-2xl border text-left transition ${activeDocFilter === key ? 'border-ink bg-white ring-1 ring-ink/20' : 'border-warmborder bg-white hover:border-ink/50'}"><div class="text-[10px] font-semibold text-muted">${label}</div><div class="text-lg font-extrabold leading-tight ${tone}">${n}</div></button>`;
  return `
    ${moduleHeader('doctor', `
      <label class="cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-warmborder px-3 py-1.5 rounded-xl hover:bg-stone-50">
        <i data-lucide="upload" class="w-3.5 h-3.5"></i> Import Studio CSV
        <input id="csvImportInput" type="file" accept=".csv" class="hidden" />
      </label>
    `)}

    ${needsResyncNotice ? `
      <div class="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span class="text-amber-900 font-semibold">🔄 Refresh channel <strong>Shorts / Video / Live</strong> to update categories.</span>
        <button id="docVerifySyncBtn" class="px-3 py-1.5 rounded-xl bg-crimson text-white font-bold text-[11px] hover:bg-red-600 transition shrink-0">↻ 1-Click Sync &amp; Separate</button>
      </div>
    ` : ''}

    <div class="grid grid-cols-3 sm:grid-cols-7 gap-2">
      ${sumTile('Dead', 'Dead', hcCount.dead || 0, 'text-crimson')}
      ${sumTile('Slowing', 'Slowing', hcCount.slowing || 0, 'text-amber-700')}
      ${sumTile('Stable', 'Stable', hcCount.stable || 0, 'text-blue-700')}
      ${sumTile('Growing', 'Growing', hcCount.growing || 0, 'text-emerald-700')}
      ${sumTile('New', 'New (7d)', hcCount.new || 0, 'text-ink')}
      ${sumTile('Weak', 'Fix queue', fixQN, 'text-crimson')}
      ${sumTile('Tracking', 'Tracking 14d', trackN, 'text-amber-700')}
    </div>
    <div class="flex flex-wrap items-center gap-1.5">
      ${docTabs.map(f => `<button data-doc-filter="${f}" class="doc-filter-btn px-3 py-1.5 rounded-full text-xs font-bold ${activeDocFilter === f ? 'bg-crimson text-white border border-crimson shadow-xs' : 'bg-white border border-warmborder text-ink hover:border-crimson/60'}">${f} (${state.videos.filter(x => matchDoctorFilter(x, f)).length})</button>`).join('')}
      <span class="flex-1"></span>
      <input id="docSearchIn" type="search" value="${escapeHtml(state.doctorQ || '')}" placeholder="Search title" class="w-full sm:w-48 px-3 py-1.5 rounded-xl border border-warmborder text-xs bg-white" />
      <select id="docSortSel" class="px-2.5 py-1.5 rounded-xl border border-warmborder text-xs bg-white">
        ${[['worst', 'Worst first'], ['newest', 'Newest'], ['views', 'Most views']].map(([k, n]) => `<option value="${k}" ${docSort === k ? 'selected' : ''}>${n}</option>`).join('')}
      </select>
    </div>
    ${filteredDocVideos.length === 0 ? `
      <div class="bento-card p-6 text-center space-y-1.5">
        <div class="text-sm font-bold text-ink">${activeDocFilter === 'Live' ? '📺 No live streams' : `No ${escapeHtml(activeDocFilter)} Found`}</div>
        <p class="text-xs text-muted">${activeDocFilter === 'Live' ? '' : ''}</p>
      </div>
    ` : `
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${filteredDocVideos.slice(0, docShow).map(item => `
        <div data-select-vid="${item.id}" class="video-select-card bento-card p-3.5 cursor-pointer hover:border-ink transition ${item.id === v.id ? 'ring-2 ring-crimson' : ''}">
          ${renderThumbnailArt(item, item.applied, false)}
          <div class="mt-3 flex items-start justify-between gap-2">
            <div class="text-xs font-bold text-ink line-clamp-2 leading-snug">${escapeHtml(item.title)}</div>
            <span class="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-lg ${({ emerald: 'bg-emerald-50 text-emerald-700', blue: 'bg-blue-50 text-blue-700', amber: 'bg-amber-50 text-amber-800', crimson: 'bg-red-50 text-crimson' })[item.health?.tone] || 'bg-stone-100 text-muted'}">${escapeHtml(item.health?.label || '—')}</span>
          </div>
          <div class="mt-2 flex items-center justify-between text-[11px] text-muted">
            <span>CTR <strong class="text-ink">${item.ctrEstimated || !item.ctr ? '—' : `${item.ctr}%`}</strong></span>
            <span>Viewed <strong class="text-ink">${item.a28?.avp28 ?? (item.retentionReal ? item.avgRetention : '—')}${(item.a28?.avp28 ?? (item.retentionReal ? 1 : null)) != null ? '%' : ''}</strong></span>
            <span>${item.a28 ? `${fmtCount(item.a28.v28)}/28d${item.a28.p28 ? ` <strong class="${item.a28.v28 >= item.a28.p28 ? 'text-emerald-700' : 'text-crimson'}">${item.a28.v28 >= item.a28.p28 ? '↑' : '↓'}${Math.abs(Math.round((item.a28.v28 - item.a28.p28) / item.a28.p28 * 100))}%</strong>` : ''}` : `${fmtCount(item.views)} views`}</span>
          </div>
          <div class="mt-2 pt-2 border-t border-warmborder flex items-center justify-between text-[10px] font-semibold">
            <span class="text-muted">SEO ${computeVidIqSeoScore(item).total}/100 • ${item.thumbAudit ? `${item.thumbAudit.score >= 78 ? '✅' : '⚠️'} Thumb ${item.thumbAudit.score}/100` : '🔬 Tap to X-Ray'}</span>
            <span class="text-crimson">X-Ray &amp; Status →</span>
          </div>
        </div>
      `).join('')}
      </div>
      ${filteredDocVideos.length > docShow ? `<button id="docShowMoreBtn" class="w-full py-2 rounded-xl text-xs font-bold bg-white border border-warmborder text-ink hover:border-ink">Show more (${filteredDocVideos.length - docShow})</button>` : ''}
    `}

    <div id="doctorDeepXrayCard" class="bento-card p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-sm font-bold text-ink truncate max-w-xl">X-Ray: ${escapeHtml(v.title)}</h2>
        <button id="runDoctorAiBtn" class="text-xs font-bold px-3.5 py-2 rounded-full bg-crimson text-white hover:bg-red-600 flex items-center gap-1.5">
          <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> Run AI X-Ray
        </button>
      </div>
      <div class="relative h-56 w-full">
        <canvas id="doctorRetentionCanvas"></canvas>
      </div>
      <div id="doctorAiOutput" class="rounded-xl bg-[#F7F6F2] border border-warmborder p-4 text-xs leading-relaxed space-y-2">
        ${renderDoctorDiagnosisHtml(v, healthCtx)}
      </div>
    </div>

    <!-- TOPIC-WISE PLAYLIST ORGANIZER -->
    <div class="bento-card p-4 sm:p-5 space-y-3.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-sm font-bold text-ink">Smart Topic Playlist Organizer</h2>
        <button id="genPlaylistClustersBtn" class="px-3.5 py-2 rounded-full text-xs font-bold bg-crimson text-white hover:bg-red-600 transition shrink-0">Auto-Group Playlists</button>
      </div>
      ${(state.playlistClusters && state.playlistClusters.length) ? `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          ${state.playlistClusters.map((pl, idx) => `
            <div class="p-3.5 rounded-2xl bg-[#F7F6F2] border border-warmborder flex flex-col justify-between gap-2.5">
              <div class="space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold text-ink truncate">${escapeHtml(pl.name)}</span>
                  <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-warmborder text-muted shrink-0">${pl.videoIds.length} Videos</span>
                </div>
                <p class="text-[11px] text-muted line-clamp-2">${escapeHtml(pl.sampleTitles.join(' • '))}</p>
              </div>
              <button data-create-pl-idx="${idx}" class="create-yt-pl-btn w-full py-1.5 px-3 rounded-xl text-[11px] font-bold ${pl.createdId ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-crimson text-white hover:bg-red-600'} transition">${pl.createdId ? '✓ Created on YouTube' : '+ Create on YouTube'}</button>
            </div>
          `).join('')}
        </div>
      ` : `<div class="p-3 rounded-xl bg-[#F7F6F2] border border-warmborder text-xs text-muted">Click <strong>Auto-Group Playlists</strong> to organize channel series.</div>`}
    </div>
  `;
}

// ============================================================================
// VIEW 3: SEO SURGEON
// ============================================================================
function renderSeoView() {
  const v = getSelectedVideo();
  if (!v) {
    return `
      ${moduleHeader('seo')}
      <div class="bento-card p-6 text-center space-y-2">
        <div class="text-sm font-bold text-ink">No Video Loaded for SEO Surgeon</div>
        <p class="text-xs text-muted">Connect YouTube first</p>
      </div>
    `;
  }
  const beforeAudit = auditSeoMetadata(v.title, v.description, v.tags);
  const afterAudit = auditSeoMetadata(v.optimizedTitle || v.title, v.optimizedDescription || v.description, v.optimizedTags || v.tags);
  const rpmPreset = REVENUE_RPM_PRESETS[state.revenueNiche] || REVENUE_RPM_PRESETS.indology_edu;
  const isInr = (state.revenueCurrency || 'INR') === 'INR';
  const sym = isInr ? '₹' : '$';
  const dec = isInr ? 0 : 2;
  const vidEst = estimateRealisticVideoRevenue(v, state.revenueNiche, state.revenueCurrency);
  const chEstTotals = state.videos.reduce((acc, item) => {
    const e = estimateRealisticVideoRevenue(item, state.revenueNiche, state.revenueCurrency);
    return { min: acc.min + e.minRev, max: acc.max + e.maxRev };
  }, { min: 0, max: 0 });
  const cp = state.chapterPinResult;
  const tg = state.seoToggles || { beforeDesc: false, beforeTags: false, afterDesc: false, afterTags: false };
  const tagsChanged = Array.isArray(v.optimizedTags) && v.optimizedTags.length > 0 && JSON.stringify(v.optimizedTags) !== JSON.stringify(v.tags || []);
  const displayNewTags = tagsChanged ? v.optimizedTags : [];
  const afterDescText = v.optimizedDescription || v.aiSuggestedDescription || '';
  const pushOk = (state.seoPushSuccess && state.seoPushSuccess.videoId === v.id) ? state.seoPushSuccess : null;
  const descLinesCount = Math.max(8, Math.ceil(afterDescText.length / 54) + (afterDescText.match(/\n/g) || []).length + 1);
  const tagLinesCount = Math.max(3, Math.ceil((displayNewTags.join(', ')).length / 54) + 1);

  return `
    ${moduleHeader('seo', `
      <select id="seoVideoPicker" class="text-xs font-medium bg-white border border-warmborder rounded-xl px-2.5 py-1.5 w-full sm:w-auto sm:max-w-[260px] truncate">
        ${state.videos.map(x => `<option value="${x.id}" ${x.id === v.id ? 'selected' : ''}>${escapeHtml(x.title)}</option>`).join('')}
      </select>
    `)}

    ${pushOk ? `
      <div class="bento-card p-6 sm:p-8 border-2 border-emeraldpro bg-emerald-50/40 text-center space-y-4">
        <div class="w-12 h-12 rounded-2xl bg-emeraldpro text-white flex items-center justify-center mx-auto text-xl shadow-xs">✓</div>
        <div class="space-y-1.5 max-w-xl mx-auto">
          <h2 class="text-base sm:text-lg font-extrabold text-ink">${pushOk.liveUpdated ? 'Fix Complete! Your SEO Update Is Live on YouTube' : 'Fix Saved Locally!'}</h2>
          <p class="text-xs sm:text-sm text-ink/80 leading-relaxed">${escapeHtml(pushOk.message)}</p>
          <div class="text-[11px] font-semibold text-emerald-700 pt-1">Updated Video: ${escapeHtml(pushOk.videoTitle)} (${escapeHtml(pushOk.time || '')})</div>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          ${pushOk.ytUrl ? `<a href="${escapeHtml(pushOk.ytUrl)}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-xl text-xs font-bold bg-crimson text-white hover:bg-red-600 shadow-xs transition">▶ Check Live on YouTube</a>` : ''}
          <button type="button" id="reopenSeoEditorBtn" class="px-4 py-2 rounded-xl text-xs font-bold bg-white border border-warmborder hover:border-ink text-ink transition">Edit Again / Re-Open SEO Editor</button>
        </div>
      </div>
    ` : `
    <!-- SEO SCORE & RATIO STRIP -->
    <div class="bento-card p-3 sm:p-4 space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-xs font-bold text-ink">SEO Audit Score</span>
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[11px] font-semibold text-muted">Before: ${beforeAudit.overall}/100</span>
          <span id="seoScoreBadge" class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${afterAudit.overall >= 80 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}">After: ${afterAudit.overall}/100</span>
          ${(afterAudit.titleScore >= 80 && afterAudit.descPassed && afterAudit.tagsScore >= 80 && afterAudit.tagCount >= 8) ? '<span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">✅ All Good</span>' : ''}
        </div>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
        <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder">
          <div class="text-[10px] text-muted">Title</div>
          <div id="seoRatioTitle" class="text-xs font-extrabold text-ink mt-0.5"><span class="${afterAudit.titleScore >= 80 ? 'text-emerald-700' : afterAudit.titleScore >= 56 ? 'text-amber-700' : 'text-crimson'}">${afterAudit.titleScore}/100</span></div>
        </div>
        <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder">
          <div class="text-[10px] text-muted">Description</div>
          <div id="seoRatioDesc" class="text-xs font-extrabold text-ink mt-0.5"><span class="${afterAudit.descPassed ? 'text-emerald-700' : 'text-crimson'}">${afterAudit.descScore}/100</span></div>
        </div>
        <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder">
          <div class="text-[10px] text-muted">Tags</div>
          <div id="seoRatioTags" class="text-xs font-extrabold text-ink mt-0.5">${afterAudit.tagsScore}/100</div>
        </div>
        <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder">
          <div class="text-[10px] text-muted">Tag Chars</div>
          <div id="seoRatioChars" class="text-xs font-extrabold ${afterAudit.tagChars > 500 ? 'text-crimson' : 'text-emerald-700'} mt-0.5">${afterAudit.tagChars}/500</div>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      <!-- BEFORE CARD (FULL-HEIGHT TOGGLES — ZERO CLIPPED SCROLLBOXES) -->
      <div class="bento-card p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold uppercase tracking-wider text-muted">Before (Original)</span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${beforeAudit.descPassed ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}">Desc ${beforeAudit.descScore}/100</span>
        </div>
        <div>
          <div class="flex items-center justify-between gap-2">
            <label class="text-[11px] font-semibold text-muted">Title (${(v.title || '').length})</label>
            <span class="text-[10px] font-bold ${beforeAudit.titleScore >= 80 ? 'text-emerald-700' : beforeAudit.titleScore >= 56 ? 'text-amber-700' : 'text-crimson'}">${beforeAudit.titleScore}/100 • ${beforeAudit.titleVerdict}</span>
          </div>
          <div class="mt-1 p-3 rounded-xl bg-stone-50 border border-warmborder text-xs text-ink leading-relaxed whitespace-pre-wrap break-words">${escapeHtml(v.title)}</div>
          ${beforeAudit.titleIssues.length ? `<div class="mt-1 text-[10px] text-amber-800">Fix: ${escapeHtml(beforeAudit.titleIssues.join(' • '))}</div>` : ''}
        </div>
        <div>
          <button type="button" data-seo-toggle="beforeDesc" class="seo-toggle-btn w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder hover:border-ink transition text-left">
            <span class="text-[11px] font-bold text-ink">${tg.beforeDesc ? '▲' : '▼'} Description · ${(v.description || '').length}</span>
            <span class="text-[10px] font-bold ${beforeAudit.descPassed ? 'text-emerald-700' : 'text-crimson'}">${beforeAudit.descPassed ? 'Passed ✓' : `${beforeAudit.descMissing.length} missing`}</span>
          </button>
          ${tg.beforeDesc
            ? `<div class="mt-1.5 p-3 rounded-xl bg-stone-50 border border-warmborder text-xs text-ink/90 whitespace-pre-line leading-relaxed break-words">${escapeHtml(v.description || '—')}</div>`
            : `<div class="mt-1 px-2 text-[11px] text-muted truncate">${escapeHtml((v.description || '—').replace(/\n+/g, ' '))}</div>`}
        </div>
        <div>
          <button type="button" data-seo-toggle="beforeTags" class="seo-toggle-btn w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder hover:border-ink transition text-left">
            <span class="text-[11px] font-bold text-ink">${tg.beforeTags ? '▲' : '▼'} Current Tags (${beforeAudit.tagCount})</span>
            <span class="text-[10px] font-bold text-muted">${beforeAudit.tagChars}/500</span>
          </button>
          ${tg.beforeTags
            ? `<div class="mt-1.5 flex flex-wrap gap-1.5 p-3 rounded-xl bg-stone-50 border border-warmborder">${beforeAudit.rankedTags.length ? beforeAudit.rankedTags.map(rt => renderRankedTagPill(rt, false)).join('') : '<span class="text-[11px] text-muted">No tags</span>'}</div>`
            : `<div class="mt-1 px-2 text-[11px] text-muted truncate">${escapeHtml((v.tags || []).slice(0, 4).join(', ') || 'No tags')}</div>`}
        </div>
      </div>

      <!-- AFTER EDITOR CARD (FULL-HEIGHT EXPANDABLE TOGGLES — ZERO INNER SCROLLING) -->
      <div class="bento-card p-4 space-y-3 border-emerald-200">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-bold uppercase tracking-wider text-emerald-700">After (Editable)</span>
          <div class="flex flex-wrap gap-1.5">
            <button id="seoSurgicalBtn" class="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-emeraldpro text-white hover:bg-emerald-600 transition shrink-0">✨ Fix Weak</button>
            <button id="seoGenerateBtn" class="text-[11px] font-bold px-3 py-1 rounded-full bg-crimson text-white hover:bg-red-600 shrink-0">Full AI SEO</button>
          </div>
        </div>

        <div>
          <div class="flex items-center justify-between gap-2">
            <label class="text-[11px] font-semibold text-ink">Title</label>
            <span id="seoTitleRankBadge" class="text-[10px] font-bold ${afterAudit.titleScore >= 80 ? 'text-emerald-700' : afterAudit.titleScore >= 56 ? 'text-amber-700' : 'text-crimson'}">${afterAudit.titleVerdict} ${afterAudit.titleScore}/100</span>
          </div>
          ${(v.aiSuggestedTitle && v.aiSuggestedTitle !== v.optimizedTitle) ? `
            <div class="mt-1 mb-1.5 p-2 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-2">
              <span class="text-[11px] font-semibold text-emerald-950 leading-snug break-words">✨ <strong>AI Suggest:</strong> ${escapeHtml(v.aiSuggestedTitle)}</span>
              <button type="button" id="applyAiSuggestedTitleBtn" class="px-2.5 py-1 rounded-lg bg-emeraldpro text-white text-[10px] font-bold shrink-0 hover:bg-emerald-600">Apply</button>
            </div>
          ` : ''}
          <textarea id="seoTitleInput" rows="2" class="seo-autogrow mt-1 w-full p-2.5 rounded-xl bg-white border border-warmborder text-xs font-semibold leading-snug resize-none overflow-hidden focus:outline-none focus:border-ink">${escapeHtml(v.optimizedTitle)}</textarea>
        </div>

        <div>
          <button type="button" data-seo-toggle="afterDesc" class="seo-toggle-btn w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder hover:border-ink transition text-left">
            <span class="text-[11px] font-bold text-ink">${tg.afterDesc ? '▲' : '▼'} Description${v.aiSuggestedDescription && (!v.optimizedDescription || v.optimizedDescription === v.description) ? ' · ✨ AI' : ''}</span>
            <span id="seoDescAuditBadge" class="text-[10px] font-bold ${afterAudit.descPassed ? 'text-emerald-700' : 'text-amber-700'}">${afterAudit.descPassed ? `Passed ✓ (${afterAudit.descScore})` : `${afterAudit.descScore}/100 · ${afterAudit.descMissing.length} missing`}</span>
          </button>
          <div class="${tg.afterDesc ? 'mt-1.5' : 'hidden'}">
            <textarea id="seoDescInput" rows="${descLinesCount}" class="seo-autogrow w-full p-3 rounded-xl bg-white border border-warmborder text-xs leading-relaxed resize-none overflow-hidden focus:outline-none focus:border-ink">${escapeHtml(afterDescText)}</textarea>
          </div>
        </div>

        <div>
          <button type="button" data-seo-toggle="afterTags" class="seo-toggle-btn w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder hover:border-ink transition text-left">
            <span class="text-[11px] font-bold text-ink">${tg.afterTags ? '▲' : '▼'} New Tags</span>
            <span id="seoTagStatsBadge" class="text-[10px] font-bold ${afterAudit.tagChars > 500 ? 'text-crimson' : 'text-muted'}">${tagsChanged ? `${displayNewTags.length} New • ${displayNewTags.join(', ').length}/500` : 'Click Fix to generate'}</span>
          </button>
          <div class="${tg.afterTags ? 'mt-1.5' : 'hidden'}">
            <textarea id="seoTagsInput" rows="${tagLinesCount}" placeholder="Tags…" class="seo-autogrow w-full p-2.5 rounded-xl bg-white border border-warmborder text-xs leading-relaxed resize-none overflow-hidden focus:outline-none focus:border-ink">${escapeHtml(displayNewTags.join(', '))}</textarea>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 pt-1">
          <button id="seoPushBtn" class="px-4 py-2 rounded-xl text-xs font-bold bg-crimson hover:bg-red-600 text-white transition shadow-xs">Push to YT</button>
          <button id="seoBridgeGemini" class="px-3 py-2 rounded-xl text-[11px] font-semibold bg-stone-100 hover:bg-stone-200 text-ink">↗ Gemini</button>
          <button id="seoBridgeChatGPT" class="px-3 py-2 rounded-xl text-[11px] font-semibold bg-stone-100 hover:bg-stone-200 text-ink">↗ ChatGPT</button>
        </div>

        <details class="pt-1">
          <summary class="cursor-pointer text-[11px] font-semibold text-muted hover:text-ink select-none">⚙️ Channel Kit</summary>
          ${(() => {
            const kit = extractChannelDescriptionKit();
            return `
              <div class="mt-2 p-3 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-2 text-xs">
                <div>
                  <label class="text-[10px] font-bold uppercase text-muted block mb-1">Social Media Links</label>
                  <textarea id="kitSocialIn" rows="2" placeholder="Instagram: https://...&#10;Telegram / X: https://..." class="w-full p-2 rounded-lg border border-warmborder bg-white text-[11px]">${escapeHtml(kit.socialLinks)}</textarea>
                </div>
                <div>
                  <label class="text-[10px] font-bold uppercase text-muted block mb-1">Other Channels</label>
                  <textarea id="kitChannelsIn" rows="2" placeholder="Second Channel: https://youtube.com/@..." class="w-full p-2 rounded-lg border border-warmborder bg-white text-[11px]">${escapeHtml(kit.otherChannels)}</textarea>
                </div>
                <div>
                  <label class="text-[10px] font-bold uppercase text-muted block mb-1">Disclaimer</label>
                  <textarea id="kitDisclaimerIn" rows="2" class="w-full p-2 rounded-lg border border-warmborder bg-white text-[11px]">${escapeHtml(kit.disclaimer)}</textarea>
                </div>
                <button type="button" id="saveChannelKitBtn" class="px-3.5 py-1.5 rounded-full bg-crimson text-white text-[11px] font-bold hover:bg-red-600 hover:bg-zinc-800">Save Kit</button>
              </div>
            `;
          })()}
        </details>
      </div>
    </div>
    `}

    <!-- PERFORMANCE-BASED GRAPHICAL REVENUE ESTIMATOR + A/B TITLE LAB -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div class="bento-card p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-bold text-ink">Revenue Estimate</h2>
          </div>
          <select id="revenueCurrencySel" class="text-xs font-semibold bg-white border border-warmborder rounded-xl pl-2.5 pr-7 py-1 shrink-0 w-auto">
            <option value="INR" ${isInr ? 'selected' : ''}>₹ INR</option>
            <option value="USD" ${!isInr ? 'selected' : ''}>$ USD</option>
          </select>
        </div>
        <select id="revenueNicheSel" class="w-full px-3 py-1.5 rounded-xl border border-warmborder text-xs bg-white">
          ${Object.entries(REVENUE_RPM_PRESETS).map(([k, val]) => `<option value="${k}" ${state.revenueNiche === k ? 'selected' : ''}>${escapeHtml(val.label)} (${sym}${isInr ? val.longInr[0] + '–' + val.longInr[1] : val.longUsd[0] + '–' + val.longUsd[1]}/1k)</option>`).join('')}
        </select>

        <div class="grid grid-cols-3 gap-2 text-center">
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder">
            <div class="text-[10px] text-muted">${escapeHtml(vidEst.bucketLabel)}</div>
            <div class="text-xs font-extrabold text-ink mt-0.5">${sym}${vidEst.rpmLow.toFixed(isInr ? 1 : 2)}–${vidEst.rpmHigh.toFixed(isInr ? 1 : 2)}</div>
          </div>
          <div class="p-2 rounded-xl bg-emerald-50/60 border border-emerald-200">
            <div class="text-[10px] text-emerald-800 font-semibold">This Video</div>
            <div class="text-xs sm:text-sm font-extrabold text-emerald-700 mt-0.5">${sym}${vidEst.minRev.toFixed(dec)}–${vidEst.maxRev.toFixed(dec)}</div>
          </div>
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder">
            <div class="text-[10px] text-muted">${state.videos.length} Vids</div>
            <div class="text-xs font-extrabold text-ink mt-0.5">${sym}${Math.round(chEstTotals.min).toLocaleString()}–${Math.round(chEstTotals.max).toLocaleString()}</div>
          </div>
        </div>

        <div class="relative h-40 w-full">
          <canvas id="seoRevenueChartCanvas"></canvas>
        </div>
      </div>

      <div class="bento-card p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-bold text-ink">A/B Title Lab</h2>
          </div>
          <button id="genAbTitlesBtn" class="px-3.5 py-1.5 rounded-full text-[11px] font-bold bg-crimson text-white hover:bg-red-600 shrink-0">3 Titles</button>
        </div>
        ${(state.abTitles && state.abTitles.length) ? `
          <div class="space-y-2">
            ${state.abTitles.map((t, i) => {
              const tAud = auditSeoMetadata(t.title, v.optimizedDescription || v.description, v.optimizedTags || v.tags);
              return `
              <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="text-[10px] font-bold text-crimson uppercase">${escapeHtml(t.angle || `Option ${i + 1}`)}</span>
                    <span class="text-[10px] font-bold px-1.5 rounded bg-white border border-warmborder ${tAud.titleScore >= 80 ? 'text-emerald-700' : 'text-amber-700'}">${tAud.titleScore}/100</span>
                  </div>
                  <div class="text-xs font-semibold text-ink break-words mt-0.5">${escapeHtml(t.title)}</div>
                </div>
                <button data-pick-ab-title="${escapeHtml(t.title)}" class="pick-ab-title-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white border border-warmborder hover:border-ink shrink-0">Apply</button>
              </div>
            `;}).join('')}
          </div>
        ` : ''}
      </div>
    </div>

    <!-- AUTO CHAPTERS & PINNED COMMENT GENERATOR -->
    <div class="bento-card p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-bold text-ink">Chapters &amp; Pin</h2>
        </div>
        <button id="genChapterPinBtn" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-crimson text-white hover:bg-red-600 transition shrink-0">Chapters + Pin</button>
      </div>
      ${cp ? `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div class="p-3 rounded-2xl bg-[#F7F6F2] border border-warmborder space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-ink">⏱️ Chapters</span>
              <button id="insertChaptersBtn" class="px-3 py-1 rounded-full text-[11px] font-bold bg-crimson text-white hover:bg-red-600">+ Add to Desc</button>
            </div>
            <pre class="text-xs text-ink whitespace-pre-wrap font-sans bg-white p-2.5 rounded-xl border border-warmborder">${escapeHtml(cp.chapters)}</pre>
          </div>
          <div class="p-3 rounded-2xl bg-[#F7F6F2] border border-warmborder space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-bold text-ink">📌 Pinned Comment</span>
              <div class="flex items-center gap-1.5">
                <button id="copyPinBtn" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white border border-warmborder hover:border-ink">Copy</button>
                <button id="postPinYtBtn" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-crimson text-white hover:bg-red-600" title="Posts comment — pin it in YouTube Studio">💬 Post</button>
              </div>
            </div>
            <textarea id="pinCommentDraftIn" rows="3" class="w-full p-2 rounded-xl border border-warmborder text-xs bg-white">${escapeHtml(cp.pinnedComment)}</textarea>
          </div>
        </div>
      ` : ''}
    </div>
    ${renderCleanCard('seo')}
  `;
}

// ============================================================================
// VIEW 4: SMART LIVE CLIPPER (3-GATE GEMINI PROTOCOL + SMART BLEEP + STORYBOARD)
// ============================================================================
function buildClipEditingPrompt(clip, video, cl) {
  const platformMap = {
    yt_shorts: 'YouTube Shorts (9:16 Vertical, flexible up to 3 min)',
    yt_debate_part: 'YouTube Debate Part (16:9 Horizontal, 10-30 min)',
    ig_reels: 'Instagram Reels (9:16 Vertical, <= 90 sec)',
    fb_video: 'Facebook Reels / Video (4:5 or 9:16)'
  };
  const sb = cl.storyboards[clip.id] || 'Not pre-generated — design a fresh second-by-second visual, font & B-roll plan after watching.';
  const skillText = cl.autoRecommendStyle
    ? 'AUTO-RECOMMEND (Watch & Listen first, then suggest Single Skill, Hybrid Mix Skill, or a Fresh Custom Style so the channel never looks repetitive)'
    : `Selected Skills: ${cl.selectedSkills.join(' + ') || 'sanatan-samiksha-debate-shorts'}`;
  const bleepRule = cl.smartBleep
    ? 'SMART CENSOR BLEEP RULE: Do NOT cut or jump-cut any abusive, slang, or unconstitutional/sensitive words! Detect their exact timestamps, dip ONLY that word, and overlay a clean studio-safe 1000Hz soft bleep (+ optional censored caption) so the debate flow stays 100% unbroken.'
    : 'Standard audio cleanup.';

  return `=== SSIRO YT OS — 3-GATE VIDEO EDITING TASK ===
Source Video: ${video.title}
Clip Label: ${clip.label}
Exact Cut Timestamps: ${clip.start} -> ${clip.end}
Target Platform: ${platformMap[cl.platform] || platformMap.yt_shorts}
Editing Skill Mode: ${skillText}
Custom Notes: ${cl.customEditNote}

FOLLOW THIS STRICT 3-GATE WORKFLOW:
[GATE 1 — WATCH, LISTEN & SMART BLEEP CHECK]
• Watch the entire attached video clip and listen to the full audio carefully.
• Identify whether it is a Heated Debate, PPT Fact Breakdown, Documentary Story, or Mixed Q&A.
• ${bleepRule}

[GATE 2 — STUDIO AUDIO SAMPLE + FRESH VARIETY RECOMMENDATION (PAUSE FOR MY "DONE")]
• First, master the voice to Studio Quality (deep bass, crisp clarity, noise removal, loudness normalization + smart bleeps applied).
• Deliver ONLY the mastered audio sample first, AND recommend the best fresh visual style (Single Skill / Hybrid Mix / Custom New Style with fresh colors & typography) so this video looks distinct from previous uploads.
• STOP and wait for my "Done" approval before rendering the video.

[GATE 3 — FINAL VIDEO RENDER (ONLY AFTER MY "DONE")]
• Render the complete video using that exact approved audio + the agreed style/storyboard below:

AI Second-by-Second Storyboard:
${sb}

Transcript Excerpt:
${video.transcript.slice(0, 1200)}`;
}

function renderClipperView() {
  const v = getSelectedVideo() || { id: 'custom_clip', title: state.clipperLab.localVideoName || 'Custom Transcript / Video', transcript: state.clipperLab.customTranscript || '', clips: [] };
  if (!Array.isArray(v.clips)) v.clips = [];
  const cl = state.clipperLab;
  const keepClips = v.clips.filter(c => c.kind !== 'cut');
  const ffmpegOneLiner = keepClips.map((c, i) =>
    c.kind === 'short'
      ? `ffmpeg -ss ${c.start} -to ${c.end} -i input.mp4 -vf "crop=ih*9/16:ih,scale=1080:1920" -c:v libx264 -c:a aac short_${i+1}.mp4`
      : c.kind === 'master_debate'
      ? `ffmpeg -ss ${c.start} -to ${c.end} -i input.mp4 -c copy master_debate_full.mp4`
      : `ffmpeg -ss ${c.start} -to ${c.end} -i input.mp4 -c copy debate_part_${i+1}.mp4`
  ).join('\n');

  const skillOptions = [
    { id: 'sanatan-samiksha-debate-shorts', name: 'Debate Shorts' },
    { id: 'dhruv-rathee-explainer-editor', name: 'Explainer' },
    { id: 'decoding-indology-ssiro-master-editor', name: 'Decoding Indology' },
    { id: 'aiwalisarkar-documentary', name: 'Evidence Board' },
    { id: 'fact-check-news-ticker', name: 'Fact-Check' },
    { id: 'podcast-highlight-cut', name: 'Podcast Cut' },
    { id: 'sanskrit-history-map-overlay', name: 'History Map' }
  ];

  return `
    ${moduleHeader('clipper', `
      <select id="clipperVideoPicker" class="w-full sm:w-auto sm:max-w-[320px] text-[13px] font-medium bg-white border border-warmborder rounded-xl px-3 py-2 truncate">
        ${state.videos.map(x => `<option value="${x.id}" ${x.id === v.id ? 'selected' : ''}>${escapeHtml(x.title)}</option>`).join('')}
      </select>
    `)}

    ${typeof csHtml === 'function' ? csHtml() : ''}

    <details id="clipMoreTools" class="bento-card overflow-hidden" ${cl.moreOpen ? 'open' : ''}>
      <summary class="cursor-pointer select-none px-4 py-3 flex items-center justify-between gap-2">
        <span class="text-xs font-bold text-ink">🧰 More Tools</span>
        <span class="text-[10px] font-semibold text-muted">Manual Cut · Local Video · PC Engine</span>
      </summary>
      <div class="p-3 space-y-3 border-t border-warmborder">
    <!-- MANUAL CUT: LINK + TIMESTAMPS -->
    <div class="p-3 rounded-xl border border-warmborder bg-white space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div class="text-xs font-bold text-ink">Manual Cut</div>

        </div>
      </div>
      <div class="flex flex-col sm:flex-row gap-2">
        <input id="clipYoutubeUrlIn" type="url" value="${escapeHtml(cl.sourceUrl)}" placeholder="https://www.youtube.com/watch?v=..." class="flex-1 px-3.5 py-2 rounded-xl border border-warmborder text-xs focus:outline-none focus:border-ink" />
        <button id="loadClipUrlBtn" class="px-4 py-2 rounded-xl text-xs font-bold bg-crimson hover:bg-red-600 text-white shrink-0">Load URL</button>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-12 gap-2 pt-1">
        <div class="md:col-span-7">
          <label class="text-[10px] font-bold uppercase text-muted block mb-1">Timestamps</label>
          <textarea id="clipStudioTsIn" rows="2" placeholder="04:15-27:30 | Debate_Part1&#10;04:15-05:27 | Viral_Short1" class="w-full px-3 py-1.5 rounded-xl border border-warmborder text-xs font-mono bg-[#F7F6F2] focus:outline-none focus:border-ink">${escapeHtml(cl.studioTimestamps)}</textarea>
        </div>
        <div class="md:col-span-5 flex flex-col justify-end gap-2">
          <div class="grid grid-cols-3 gap-1.5">
            <button id="parseStudioTsBtn" class="py-1.5 rounded-lg text-[11px] font-bold bg-ink text-white">Apply</button>
            <button id="pcEngineExtractBtn" class="py-1.5 rounded-lg text-[11px] font-bold bg-crimson text-white hover:bg-red-600">✂ Cut on PC</button>
            <button id="pcEngineAnalyzeBtn" class="py-1.5 rounded-lg text-[11px] font-bold bg-emeraldpro text-white hover:bg-emerald-600">Subtitles</button>
          </div>
        </div>
      </div>
    </div>
    <!-- 3-GATE PROTOCOL, MULTI-SKILL & SMART BLEEP CONTROL PANEL -->
    <div class="p-3 rounded-xl border border-warmborder bg-white space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="text-xs font-bold text-ink">AI Style &amp; Bleep</div>
        <div class="flex flex-wrap items-center gap-3">
          <label class="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 cursor-pointer">
            <input id="clipAutoRecCb" type="checkbox" ${cl.autoRecommendStyle ? 'checked' : ''} class="rounded" />
            AI Auto-Style
          </label>
          <label class="flex items-center gap-1.5 text-[11px] font-bold text-crimson cursor-pointer">
            <input id="clipSmartBleepCb" type="checkbox" ${cl.smartBleep ? 'checked' : ''} class="rounded" />
            Smart Bleep (No Cut)
          </label>
        </div>
      </div>

      <div class="space-y-2.5">
        <div>
          <label class="text-[10px] font-bold uppercase text-muted block mb-1.5">Target Platform</label>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            ${[
              { id: 'yt_shorts', title: 'YT Shorts', sub: '9:16 • ≤3m' },
              { id: 'yt_debate_part', title: 'Debate Part', sub: '16:9 • Long' },
              { id: 'ig_reels', title: 'IG Reels', sub: '9:16 • ≤90s' },
              { id: 'fb_video', title: 'Facebook', sub: '4:5 / 9:16' }
            ].map(pl => `
              <button type="button" data-clip-plat="${pl.id}" class="clip-plat-pill p-2.5 rounded-xl border text-left transition ${cl.platform === pl.id ? 'border-crimson bg-red-50/40 ring-1 ring-crimson/30' : 'border-warmborder bg-[#F7F6F2] hover:border-ink'}">
                <div class="text-xs font-bold text-ink">${pl.title}</div>
                <div class="text-[10px] ${cl.platform === pl.id ? 'text-crimson font-semibold' : 'text-muted'}">${pl.sub}</div>
              </button>
            `).join('')}
          </div>
        </div>
        <div>
          <label class="text-[10px] font-bold uppercase text-muted block mb-1">Custom Note</label>
          <input id="clipCustomNoteIn" type="text" value="${escapeHtml(cl.customEditNote)}" class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs bg-white focus:outline-none focus:border-ink" />
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 pt-1">
        <span class="text-[10px] font-bold uppercase text-muted mr-1">Skills:</span>
        ${skillOptions.map(sk => {
          const active = cl.selectedSkills.includes(sk.id);
          return `<button data-toggle-skill="${sk.id}" class="toggle-skill-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold ${active ? 'bg-ink text-white' : 'bg-stone-100 text-muted hover:text-ink'}">${active ? '✓ ' : '+ '}${sk.name}</button>`;
        }).join('')}
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div class="lg:col-span-7 p-4 rounded-xl border border-warmborder bg-white space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-sm font-bold text-ink">Clip Preview &amp; Storyboard</h2>
          <div class="flex items-center gap-1.5">
            <label class="cursor-pointer text-xs font-semibold px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100">
              Load Video
              <input id="clipLocalVideoIn" type="file" accept="video/*" class="hidden" />
            </label>
            <button id="analyzeTranscriptBtn" class="text-xs font-bold px-3.5 py-1.5 rounded-full bg-crimson text-white hover:bg-red-600">✨ Find Clips</button>
          </div>
        </div>
        ${cl.localVideoUrl ? `
          <div class="rounded-xl overflow-hidden bg-black border border-warmborder space-y-1">
            <video id="clipPreviewPlayer" src="${cl.localVideoUrl}" controls class="w-full max-h-64 bg-black"></video>
            <div class="px-3 py-1.5 bg-zinc-900 text-[11px] text-zinc-300 flex items-center justify-between">
              <span class="truncate">Loaded: ${escapeHtml(cl.localVideoName)}</span>
              <span id="clipPreviewRangeLabel" class="text-emerald-400 font-mono">${cl.previewRange ? `${cl.previewRange.start} → ${cl.previewRange.end}` : 'Click Preview on any clip'}</span>
            </div>
          </div>
        ` : ''}

        <div class="space-y-3">
          ${v.clips.length ? v.clips.map(c => {
            const m = c.metrics || { hook: c.score, info: Math.max(70, c.score - 4), heat: Math.max(68, c.score - 6), reupload: c.score };
            const sb = cl.storyboards[c.id];
            return `
            <div class="p-3.5 rounded-xl border ${c.kind === 'cut' ? 'bg-red-50/60 border-red-200' : c.kind === 'short' ? 'bg-emerald-50/60 border-emerald-200' : 'bg-amber-50/60 border-amber-200'} space-y-2.5">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md ${c.kind === 'cut' ? 'bg-crimson text-white' : c.kind === 'short' ? 'bg-emeraldpro text-white' : c.kind === 'master_debate' ? 'bg-ink text-white' : 'bg-amberpro text-white'}">${c.kind === 'cut' ? 'CUT / REMOVE' : c.kind === 'short' ? 'SHORT (FLEX ≤3m)' : c.kind === 'master_debate' ? 'STAGE 1: FULL DEBATE' : 'STAGE 2: DEBATE PART'}</span>
                    <span class="text-xs font-bold text-ink">${escapeHtml(c.label)}</span>
                  </div>
                  <p class="text-[11px] text-muted mt-1">${escapeHtml(c.reason)}</p>
                </div>
                <div class="shrink-0 text-right">
                  <div class="text-xs font-mono font-bold text-ink">${c.start} — ${c.end}</div>
                  <div class="text-[10px] text-muted">Score: ${c.score}/100</div>
                </div>
              </div>

              ${c.kind !== 'cut' ? `
                <!-- CLIP SUMMARY & RE-UPLOAD VALUE CHART -->
                <div class="p-2.5 rounded-xl bg-white/90 border border-warmborder space-y-2">
                  <div class="text-[11px] text-ink leading-snug"><strong>Summary:</strong> ${escapeHtml(c.summary || 'High-retention segment')}</div>
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center">
                    <div class="p-1.5 rounded-lg bg-[#F7F6F2]"><div class="text-[9px] text-muted">Hook</div><div class="text-[11px] font-extrabold text-ink">${m.hook}%</div></div>
                    <div class="p-1.5 rounded-lg bg-[#F7F6F2]"><div class="text-[9px] text-muted">Info</div><div class="text-[11px] font-extrabold text-ink">${m.info}%</div></div>
                    <div class="p-1.5 rounded-lg bg-[#F7F6F2]"><div class="text-[9px] text-muted">Debate Heat</div><div class="text-[11px] font-extrabold text-crimson">${m.heat}%</div></div>
                    <div class="p-1.5 rounded-lg bg-emerald-50"><div class="text-[9px] text-emerald-700">Re-Upload</div><div class="text-[11px] font-extrabold text-emerald-700">${m.reupload}%</div></div>
                  </div>
                </div>

                ${sb ? `<div class="p-3 rounded-xl bg-white/95 border border-warmborder text-[11px] leading-relaxed text-ink">${formatAiRichHtml(sb)}</div>` : ''}

                <div class="flex flex-wrap gap-1.5 pt-0.5">
                  <button data-preview-clip="${c.id}" class="preview-clip-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emeraldpro text-white hover:bg-emerald-600">▶ Preview</button>
                  <button data-browser-cut="${c.id}" class="browser-cut-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-crimson text-white hover:bg-red-600">✂ Cut &amp; Download (No CMD)</button>
                  <button data-sb-clip="${c.id}" class="sb-clip-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white border border-warmborder hover:bg-stone-100 text-ink">AI Build Storyboard</button>
                  <button data-handoff-clip="${c.id}" class="handoff-clip-btn px-3 py-1 rounded-lg text-[11px] font-bold bg-ink text-white hover:bg-zinc-800">Send to AI</button>
                </div>
              ` : ''}
            </div>
          `;}).join('') : `<div class="p-4 rounded-xl bg-[#F7F6F2] border border-warmborder text-xs text-muted text-center">No clips yet</div>`}
        </div>

        <div class="pt-2">
          <label class="text-xs font-bold text-ink block mb-1.5">Transcript with timestamps</label>
          <textarea id="clipperTranscriptInput" rows="4" class="w-full p-3 rounded-xl bg-[#F7F6F2] border border-warmborder text-xs font-mono focus:outline-none focus:border-ink">${escapeHtml(v.transcript)}</textarea>
        </div>
      </div>

      <div class="lg:col-span-5 p-4 rounded-xl border border-warmborder bg-white flex flex-col justify-between gap-4">
        <div class="space-y-3">
          <h2 class="text-sm font-bold text-ink">Export Tools</h2>
          <pre id="ffmpegCmdPre" class="${ffmpegOneLiner ? '' : 'hidden '}p-3 rounded-xl bg-zinc-900 text-emerald-300 text-[11px] font-mono overflow-x-auto whitespace-pre-wrap max-h-44 overflow-y-auto">${escapeHtml(ffmpegOneLiner)}</pre>
        </div>
        <div class="space-y-2">
          <button id="downloadAutoClipperBtn" class="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-crimson hover:bg-red-600 text-white transition flex items-center justify-center gap-2">
            <i data-lucide="download" class="w-4 h-4"></i> Get Clipper
          </button>
          <div class="grid grid-cols-2 gap-2">
            <button id="copyFfmpegCmdBtn" class="py-2 px-3 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-ink transition">📋 FFmpeg</button>
            <button id="downloadCleanupBatBtn" class="py-2 px-3 rounded-full text-xs font-bold bg-crimson text-white hover:bg-red-600 transition">Clean .bat</button>
          </div>
          <button id="clearPreviewMemBtn" class="w-full py-1.5 px-3 rounded-xl text-[11px] font-semibold text-crimson hover:bg-red-50 transition">Clear Preview</button>
        </div>
      </div>
    </div>
      <!-- PC ENGINE (:5050) CONNECTION -->
    <div class="p-3 rounded-xl border border-warmborder bg-white space-y-2.5 border-emerald-200">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full ${state.pcEngine.connected ? 'bg-emeraldpro pulse-dot' : 'bg-stone-300'}"></span>
          <div class="text-xs font-bold text-ink">PC Engine (:5050)</div>
        </div>
        <span class="text-[10px] font-bold px-2 py-0.5 rounded-md ${state.pcEngine.connected ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-muted'}">${state.pcEngine.connected ? `Connected v${escapeHtml(state.pcEngine.status?.version || '4.5')}` : 'Not Connected'}</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <input id="pcEngineUrlIn" type="url" value="${escapeHtml(state.pcEngine.url)}" placeholder="http://127.0.0.1:5050" class="sm:col-span-6 px-3 py-1.5 rounded-xl border border-warmborder text-xs font-mono bg-white" />
        <input id="pcEnginePinIn" type="password" value="${escapeHtml(state.pcEngine.pin)}" placeholder="6-Digit PIN (studio_config.json)" class="sm:col-span-4 px-3 py-1.5 rounded-xl border border-warmborder text-xs font-mono bg-white" />
        <button id="pcEngineConnectBtn" class="sm:col-span-2 px-3 py-1.5 rounded-full text-xs font-bold bg-crimson text-white hover:bg-red-600">Connect PC</button>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        ${state.pcEngine.connected ? '' : '<button id="pcEngineStartBtn" class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-ink text-white hover:bg-zinc-800">▶ Start PC Engine</button>'}
        <button id="pcEngineRefreshFilesBtn" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-ink">Refresh</button>
        ${state.pcEngine.lastJobId ? `<span class="text-[11px] font-mono text-muted">Job ${escapeHtml(state.pcEngine.lastJobId)}: <strong>${escapeHtml(state.pcEngine.jobStatus || 'running')}</strong></span>` : ''}
      </div>
      ${state.pcEngine.jobLogs.length ? `<pre class="p-2.5 rounded-xl bg-zinc-900 text-emerald-300 text-[10px] font-mono max-h-24 overflow-y-auto">${escapeHtml(state.pcEngine.jobLogs.slice(-8).join('\n'))}</pre>` : ''}
      ${state.pcEngine.files.inbox.length ? `
        <div class="flex flex-wrap gap-1.5 pt-1">
          ${state.pcEngine.files.inbox.slice(0, 6).map(f => `<button data-pc-dl="inbox/${escapeHtml(f.name)}" class="pc-dl-btn text-[10px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100">⬇ ${escapeHtml(f.name)} (${f.size_mb}MB)</button>`).join('')}
        </div>
      ` : ''}
    </div>

      </div>
    </details>
  `;
}

