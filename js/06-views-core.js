// ============================================================================
// VIEW 1: COMMAND HOME (DAYLIGHT BENTO DASHBOARD)
// ============================================================================
// Command Home sections you can reorder (⇅ सेक्शन का क्रम). Ids match the <!--ssl:id--> markers below.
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
          <h2 class="text-base sm:text-lg font-bold text-ink">शुरू करें</h2>
          <details class="text-xs text-muted">
            <summary class="cursor-pointer font-semibold hover:text-ink">कैसे शुरू करें?</summary>
            <ul class="mt-2 text-left list-disc pl-5 space-y-1">
              <li><strong>AI Pool &amp; 24/7 Kit</strong> में फ़्री AI key जोड़ें और Google से लॉगिन करें।</li>
              <li><strong>Thumbnail Lab</strong> में टाइटल, PDF या Word से 3 थंबनेल बनाएँ।</li>
              <li><strong>Live Clipper</strong> (PC) में Shorts और डिबेट क्लिप काटें।</li>
            </ul>
          </details>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button id="dashOpenConnectModalBtn" class="px-5 py-2.5 rounded-xl bg-crimson text-white font-bold text-xs shadow-sm hover:bg-red-600 transition flex items-center gap-1.5">
            <i data-lucide="shield-check" class="w-4 h-4"></i> YouTube जोड़ें
          </button>
          <button data-quick-go="autopilot" class="quick-go-btn px-4 py-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder text-ink font-bold text-xs hover:border-ink transition">
            AI keys
          </button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto pt-2 text-left">
          <button id="dashCardConnectBtn" class="p-4 rounded-2xl bg-[#F7F6F2] border border-warmborder hover:border-ink transition space-y-1 text-left">
            <div class="text-xs font-bold text-ink">1. चैनल जोड़ें</div>
            <div class="text-[11px] text-muted">Google या @Handle से</div>
          </button>
          <button data-quick-go="thumbnail" class="quick-go-btn p-4 rounded-2xl bg-[#F7F6F2] border border-warmborder hover:border-ink transition space-y-1 text-left">
            <div class="text-xs font-bold text-ink">2. 3 थंबनेल बनाएँ</div>
            <div class="text-[11px] text-muted">टाइटल या PDF/Word से</div>
          </button>
          <button data-quick-go="clipper" class="quick-go-btn p-4 rounded-2xl bg-[#F7F6F2] border border-warmborder hover:border-ink transition space-y-1 text-left">
            <div class="text-xs font-bold text-ink">3. Shorts काटें</div>
            <div class="text-[11px] text-muted">ट्रांसक्रिप्ट या वीडियो से</div>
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

  const dashHtml = `
    <!--ssl:channel--><!-- 1. CHANNEL INFO BAR (~72px) -->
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
              return `${curCh?.email ? `${escapeHtml(curCh.email)} • ` : ''}${curCh?.subs ? `${escapeHtml(String(curCh.subs))} Subscribers • ` : ''}${breakdown}`;
            })()}
          </div>
        </div>
      </div>
      <div class="dash-ch-acts flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
        ${state.savedChannels.length > 1 ? `<div class="dash-ch-pills flex flex-wrap items-center gap-1.5">${state.savedChannels.map(ch => `
          <button data-switch-ch="${escapeHtml(ch.id)}" class="switch-ch-pill px-2.5 py-1 rounded-full text-[11px] font-bold transition ${ch.id === state.selectedChannel ? 'bg-ink text-white' : 'bg-stone-100 text-muted hover:text-ink'}">${escapeHtml(ch.title)}</button>
        `).join('')}</div>` : ''}
        <div class="dash-ch-btns flex flex-wrap items-center gap-1.5">
          <button id="dashQuickSyncBtn" title="Refresh YouTube, Analytics, Drive & Search Console" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-stone-100 text-ink hover:bg-stone-200 transition"><i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>Sync All</button>
          <button data-quick-go="full_audit" class="quick-go-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-ink text-white hover:bg-zinc-800 transition"><i data-lucide="bar-chart-3" class="w-3.5 h-3.5"></i>Full Audit</button>
          <button id="dashOpenConnectModalBtn" data-short="Channels" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition"><i data-lucide="users" class="w-3.5 h-3.5"></i>Connect / Manage YT</button>
        </div>
      </div>
    </div>

    <!--ssl:google--><!-- 2. GOOGLE ECOSYSTEM BAR (~40px) -->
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

    <!--ssl:picker--><!-- 3. QUERY / VIDEO SELECTOR BAR (~48px) -->
    <select id="dashVideoPicker" aria-label="Pick a video" class="w-full text-[13px] font-medium bg-white border border-warmborder rounded-xl px-3 py-2 truncate focus:outline-none focus:border-ink">
      ${state.videos.map(x => `<option value="${x.id}" ${x.id === v.id ? 'selected' : ''}>${escapeHtml(x.title)}</option>`).join('')}
    </select>

    <!--ssl:channels-->${state.savedChannels.length >= 2 ? `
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
            const isLiveAuth = Boolean(ch.accessToken || ch.refreshToken);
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

    <!--ssl:metrics--><!-- 4. METRICS ROW (~88px) -->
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

    <!--ssl:revenue-->${typeof revenueSnapshotCardHtml === 'function' ? revenueSnapshotCardHtml() : ''}

    <!--ssl:main--><!-- 5. MAIN 2-COLUMN CONTENT ROW (LATEST VIDEO + RETENTION WITH FULL WIDTH) -->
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
        <!--ssl:recent--><!-- 1. MOVING CHANNEL VIDEOS FEED (RIGHT BELOW BALANCED BENTO, NO DUPLICATE POSTER) -->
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

        <!--ssl:viral--><!-- 1B. VIRAL VIDEOS COLLAPSIBLE BANNER -->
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

        <!--ssl:fixq--><!-- 2. VIDEOS NEEDING FIX (COMPACT CARDS + CATEGORY FILTERS + SCORE BARS) -->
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
          const pendList = fixPendingVideos(state.videos);
          const filteredFix = activeFilter === 'pending' ? pendList
            : activeFilter === 'metadata' ? metaList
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
                    ${pendList.length || activeFilter === 'pending' ? `<button type="button" data-fix-filter="pending" title="SEO or thumbnail still left" class="fix-filter-pill px-3 py-1 rounded-full text-[11px] font-bold ${activeFilter === 'pending' ? 'is-active' : ''}">Pending (${pendList.length})</button>` : ''}
                  </div>

                  ${filteredFix.length ? `
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5 ssiro-slide-in">
                      ${filteredFix.slice(0, 12).map(fv => {
                        const h = fv.health || {};
                        const cat = classifyFix(fv);
                        const seoSc = Math.max(0, Math.min(100, Math.round(fv.healthScore ?? videoSeoScore(fv) ?? 0)));
                        const barColor = seoSc < 40 ? '#E63946' : seoSc < 70 ? '#F59E0B' : '#10B981';
                        const left = fixStageLeft(fv);
                        const reasonLabel = left === 'thumb' ? 'Thumbnail left' : left === 'seo' ? 'SEO left' : cat === 'thumb' ? 'Weak thumbnail' : cat === 'metadata' ? 'Weak metadata' : 'Weak SEO';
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
                                <span>${left === 'thumb' ? 'Add Thumb' : left === 'seo' ? 'Fix SEO' : 'Fix Now'}</span>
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
  return window.SSIRO_Layout ? SSIRO_Layout.arrangeHtml('dash', dashHtml) : dashHtml;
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
  if (!entries.length) { showToast('अभी कोई live बदलाव ट्रैक नहीं हो रहा', 'info'); return; }
  if (!state.oauth.accessToken && !state.oauth.ytApiKey && !state.oauth.refreshToken) { showToast('असर मापने के लिए YouTube जोड़ें', 'info'); openChannelConnectModal(); return; }
  const res = await autoTrackFixImpacts({ force: true });
  const anyAnalytics = entries.some(r => r.impact?.source === 'analytics');
  if (res?.busy) showToast('जाँच पहले से चल रही है', 'info');
  else if (!res?.ran) showToast(res?.count === 0 ? 'सब वीडियो का नतीजा आ चुका — नया कुछ जाँचना नहीं' : 'जाँच नहीं हो पाई', 'info');
  else if (!res.tracked && !res.snapOk) showToast(`जाँच नहीं हो पाई${res.lastError ? `: ${res.lastError}` : ''}`, 'error');
  else if (!res.tracked) showToast(analyticsTokenReady() ? `${res.snapOk} वीडियो के views अपडेट · Analytics data अभी नहीं आया` : `${res.snapOk} वीडियो के views अपडेट · Analytics के लिए Google login करें`, 'info');
  else showToast(`✅ ${res.tracked} वीडियो का असली Analytics अपडेट${res.errors ? ` · ${res.errors} में दिक़्क़त` : ''}`);
  // Short AI read-out only on finished windows with real numbers; otherwise the rule verdict is shown as-is.
  const done = entries.filter(r => { const lv = state.videos.find(x => x.id === r.videoId); const st = getVideoFixStatus(lv, r); return !st.inCooldown && r.impact?.before && r.impact?.after && !r.aiAnalysis; }).slice(0, 8);
  if (anyAnalytics && done.length && getActiveProviders().length) {
    const rows = done.map(r => ({ videoId: r.videoId, title: String(r.afterTitle || r.videoTitle || '').slice(0, 70), change: r.fixType, before: r.impact.before, after: r.impact.after, verdict: computeImpactVerdict(r).label }));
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
  return `<div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder min-w-0">
    <div class="text-[10px] text-muted truncate">${label}</div>
    <div class="font-bold text-ink text-xs mt-0.5 truncate">${fmt(b)} → ${fmt(a)}</div>
    <div class="text-[10px] font-bold ${tone}">${d == null ? '&nbsp;' : unit === '%' ? `${d > 0 ? '+' : ''}${d} pt` : pct != null ? `${pct > 0 ? '+' : ''}${pct}%` : `${d > 0 ? '+' : ''}${d}`}</div>
  </div>`;
}
function impactSparkHtml(daily = []) {
  if (!daily.length) return '';
  const max = Math.max(1, ...daily.map(x => x.v));
  return `<div class="space-y-1">
    <div class="flex items-end gap-[2px] h-9" title="Daily views">
      ${daily.map(x => `<div class="flex-1 rounded-sm ${x.post ? 'bg-crimson' : 'bg-stone-300'}" style="height:${Math.max(4, Math.round(x.v / max * 100))}%" title="${escapeHtml(x.d)}: ${x.v} views${x.c != null ? ` · CTR ${x.c}%` : ''}"></div>`).join('')}
    </div>
    <div class="flex items-center gap-3 text-[10px] text-muted"><span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-sm bg-stone-300"></span>पहले</span><span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-sm bg-crimson"></span>बाद में</span><span class="ml-auto">रोज़ के views</span></div>
  </div>`;
}
const fmtImpactWhen = (ms) => {
  if (!ms) return '';
  const d = new Date(ms), now = Date.now(), mins = Math.round((now - d.getTime()) / 60000);
  if (mins < 2) return 'अभी';
  if (mins < 60) return `${mins} मिनट पहले`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)} घंटे पहले`;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};
// One line that says what the tracker really did last time — never a made-up "running" state.
function impactStatusStrip(totalTracked) {
  const log = state.impactTrackLog || null;
  const signedIn = analyticsTokenReady() || Boolean(state.oauth?.refreshToken);
  const ytOk = Boolean(state.oauth?.accessToken || state.oauth?.ytApiKey);
  let tone = 'bg-stone-400', main = '', sub = '', action = '';
  if (!totalTracked) { tone = 'bg-stone-400'; main = 'अभी कोई live बदलाव ट्रैक नहीं हो रहा'; sub = 'SEO Surgeon या Thumbnail Lab से YouTube पर बदलाव करते ही वीडियो यहाँ आ जाएगा'; }
  else if (!ytOk) { tone = 'bg-crimson'; main = 'YouTube जुड़ा नहीं — असर नहीं मापा जा सकता'; action = `<button type="button" id="impactConnectBtn" class="px-3 py-1.5 rounded-xl bg-crimson text-white text-[11px] font-bold shrink-0">Add</button>`; }
  else if (log && log.errors && !log.tracked && !log.snapOk) { tone = 'bg-crimson'; main = `आख़िरी जाँच नहीं हो पाई · ${fmtImpactWhen(log.at)}`; sub = log.lastError ? String(log.lastError).slice(0, 90) : 'दोबारा Refresh दबाएँ'; }
  else if (!state.lastImpactTrackAt) { tone = 'bg-amberpro'; main = 'अभी तक जाँच नहीं हुई'; sub = 'Refresh दबाएँ — या ऐप खुलने के कुछ देर बाद अपने-आप होगी'; }
  else {
    const mode = log?.mode || (signedIn ? 'analytics' : 'snapshot');
    tone = mode === 'analytics' ? 'bg-emeraldpro' : 'bg-amberpro';
    main = `आख़िरी जाँच ${fmtImpactWhen(state.lastImpactTrackAt)}`;
    const nextH = Math.max(0, Math.ceil((state.lastImpactTrackAt + 20 * 3600000 - Date.now()) / 3600000));
    sub = [
      mode === 'analytics' ? `YouTube Analytics · ${log?.tracked ?? 0}/${log?.checked ?? totalTracked} वीडियो` : 'सिर्फ़ views गिनती (अनुमान) · Analytics के लिए Google login',
      log?.errors ? `${log.errors} में दिक़्क़त` : '',
      nextH ? `अगली अपने-आप ~${nextH} घंटे में` : 'अगली जाँच जल्द'
    ].filter(Boolean).join(' · ');
    if (mode !== 'analytics' && !signedIn) action = `<button type="button" id="impactConnectBtn" class="px-3 py-1.5 rounded-xl bg-white border border-warmborder text-ink text-[11px] font-bold shrink-0">Login</button>`;
  }
  return `<div class="bento-card px-3.5 py-2.5 flex items-center gap-3">
    <span class="w-2.5 h-2.5 rounded-full ${tone} shrink-0"></span>
    <div class="min-w-0 flex-1"><div class="text-xs font-bold text-ink truncate">${main}</div>${sub ? `<div class="text-[10px] text-muted truncate">${escapeHtml(sub)}</div>` : ''}</div>
    ${action}
  </div>`;
}
const IMPACT_HOW_HTML = `<dl class="ssiro-help-rows">
  <dt>कब</dt><dd>Title, Description, Tags या Thumbnail YouTube पर बदलते ही।</dd>
  <dt>क्या</dt><dd>सबसे पहले Watch time/दिन (YouTube भी इसी से जीत तय करता है), फिर Views, Impressions, CTR और Avg viewed %।</dd>
  <dt>तुलना</dt><dd>बदलाव से पहले के 14 दिन बनाम बाद के 14 दिन। Data 2 दिन देर से आता है, इसलिए फ़ैसला 16वें दिन।</dd>
  <dt>Lock</dt><dd>इन 14 दिनों में वीडियो नहीं छेड़ा जाता, वरना पता नहीं चलेगा कि किस बदलाव से फ़र्क पड़ा।</dd>
  <dt>कम data</dt><dd>1000 से कम impressions हों तो 28 दिन तक देखते हैं। फिर भी कम हों तो 60 दिन आराम।</dd>
  <dt>Worked</dt><dd>Watch time या Views साफ़ बढ़े। 90 दिन तक नहीं छेड़ते।</dd>
  <dt>Dropped</dt><dd>Watch time घटा, या CTR बढ़ा पर लोग जल्दी छोड़ गए (clickbait)। पुराना title वापस लगता है।</dd>
  <dt>No gain</dt><dd>एक बार फिर सुधारते हैं। दूसरी बार भी फ़र्क नहीं तो 60 दिन आराम।</dd>
  <dt>नई वीडियो</dt><dd>21 दिन से कम पुरानी वीडियो की तुलना ठीक नहीं होती, 28 दिन बाद आम जाँच में लौटती है।</dd>
</dl>`;
function impactKeyLine(rec, st, liveVid) {
  const b = rec.impact?.before, a = rec.impact?.after;
  const pctTxt = (x, y) => (x > 0 ? `${Math.round((y - x) / x * 100) >= 0 ? '+' : ''}${Math.round((y - x) / x * 100)}%` : '');
  if (a && b) {
    const parts = [`Watch ${b.watchMinPerDay} → <b class="${a.watchMinPerDay >= b.watchMinPerDay ? 'text-emerald-700' : 'text-crimson'}">${a.watchMinPerDay}</b> min/दिन ${pctTxt(b.watchMinPerDay, a.watchMinPerDay)}`, `Views/दिन ${b.viewsPerDay} → ${a.viewsPerDay}`];
    if (a.ctr != null && b.ctr != null) parts.push(`CTR ${b.ctr} → ${a.ctr}%`);
    return parts.join(' · ');
  }
  if (b && !a) return `पहले: ${b.viewsPerDay} views/दिन · बाद का data 2–3 दिन में`;
  const cur = st.curViews, before = Number(rec.beforeViews || 0);
  return `Views ${fmtCount(before)} → ${fmtCount(cur)}${cur > before ? ` <span class="text-emerald-700">(+${fmtCount(cur - before)})</span>` : ''} <span class="text-muted">· अनुमान</span>`;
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
    rest: live.filter(x => x.st.verdict === 'rested' || x.st.verdict === 'no_base'),
    archived: enrichedAll.filter(x => x.rec.archived)
  };
  const enriched = lists[filterMode] || lists.all;
  const statTile = (key, label, n, tone) => {
    const on = filterMode === key;
    return `<button type="button" data-impact-filter="${on && key !== 'all' ? 'all' : key}" aria-pressed="${on}" class="impact-filter-pill wrap-ok min-w-0 px-2 py-2 rounded-2xl border text-left transition ${on ? 'border-ink bg-white ring-1 ring-ink/20' : 'border-warmborder bg-white hover:border-ink/50'}">
      <div class="text-[10px] font-semibold text-muted truncate">${label}</div>
      <div class="text-lg font-extrabold leading-tight ${n ? tone : 'text-muted'}">${n}</div>
    </button>`;
  };
  const listTitle = { all: 'All', active: 'Tracking', improved: 'Worked', refix: 'Re-fix', rest: 'Resting', archived: 'Archived' }[filterMode] || 'All';

  return `
    ${moduleHeader('impact', `
      <div class="flex items-center gap-1.5 ml-auto sm:ml-0">
        ${enrichedAll.length ? `<button id="exportImpactCsvBtn" title="Download CSV" aria-label="Download CSV" class="w-9 h-9 rounded-xl bg-white border border-warmborder hover:border-ink text-ink flex items-center justify-center"><i data-lucide="download" class="w-3.5 h-3.5"></i></button>` : ''}
        ${enrichedAll.length ? `<button id="clearAllImpactBtn" title="Delete all records" aria-label="Delete all records" class="w-9 h-9 rounded-xl bg-white border border-warmborder hover:border-crimson text-crimson flex items-center justify-center"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>` : ''}
        <button id="impactSyncAndAnalyzeBtn" class="h-9 px-3.5 rounded-xl text-xs font-bold bg-crimson text-white hover:bg-red-600 transition flex items-center gap-1.5">
          <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i> Refresh
        </button>
      </div>
    `)}

    ${impactStatusStrip(live.length)}

    ${enrichedAll.length ? `<div class="grid grid-cols-5 gap-1.5">
      ${statTile('all', 'All', lists.all.length, 'text-ink')}
      ${statTile('active', 'Tracking', lists.active.length, 'text-amber-700')}
      ${statTile('improved', 'Worked', lists.improved.length, 'text-emerald-700')}
      ${statTile('refix', 'Re-fix', lists.refix.length, 'text-crimson')}
      ${statTile('rest', 'Resting', lists.rest.length, 'text-muted')}
    </div>` : ''}

    ${infoToggle(IMPACT_HOW_HTML, 'How is it measured?')}

    ${enrichedAll.length ? `<div class="flex items-center justify-between gap-2 px-0.5">
      <span class="text-xs font-bold text-ink">${listTitle} · ${enriched.length}</span>
      ${lists.archived.length || filterMode === 'archived' ? `<button type="button" data-impact-filter="${filterMode === 'archived' ? 'all' : 'archived'}" class="impact-filter-pill text-[11px] font-semibold text-muted hover:text-ink inline-flex items-center gap-1"><i data-lucide="archive" class="w-3 h-3"></i>${filterMode === 'archived' ? 'Back' : `Archived (${lists.archived.length})`}</button>` : ''}
    </div>` : ''}

    ${!enriched.length ? (enrichedAll.length ? `
      <div class="bento-card p-6 text-center text-xs text-muted">No videos in this filter</div>
    ` : '') : `
      <div class="bento-card divide-y divide-warmborder overflow-hidden p-0">
        ${enriched.map(({ rec, liveVid, st }) => {
          const pctWait = Math.min(100, Math.round((st.daysSinceFix / st.cooldownDays) * 100));
          const titleDisplay = liveVid?.title || rec.afterTitle || rec.videoTitle;
          const ytUrl = studioVideoUrl(rec.videoId);
          const im = rec.impact;
          const b = im?.before, a = im?.after;
          const iv = st.impact || {};
          const toneCls = st.verdictTone === 'emerald' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : st.verdictTone === 'crimson' ? 'bg-red-50 text-crimson border-red-200' : 'bg-amber-50 text-amber-800 border-amber-200';
          const titleChanged = rec.videoTitle && titleDisplay && rec.videoTitle !== titleDisplay;
          const checked = im?.checkedAt ? new Date(im.checkedAt).getTime() : 0;
          return `
            <details class="imp-row ${rec.archived ? 'opacity-80' : ''}" ${keepOpen('imp_' + rec.videoId)}>
              <summary class="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-stone-50">
                <img src="${escapeHtml(rec.thumbUrl || lightThumbUrl(liveVid || {}))}" alt="" loading="lazy" class="w-20 aspect-video rounded-lg object-cover shrink-0 bg-black" />
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex items-start justify-between gap-2">
                    <div class="text-xs font-bold text-ink line-clamp-1">${escapeHtml(titleDisplay)}</div>
                    <span class="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${toneCls}">${escapeHtml(st.verdictLabel)}</span>
                  </div>
                  <div class="text-[11px] text-ink truncate">${impactKeyLine(rec, st, liveVid)}</div>
                  ${st.inCooldown ? `<div class="h-1 w-full rounded-full bg-stone-200 overflow-hidden"><div class="h-full bg-amberpro" style="width:${pctWait}%"></div></div>` : `<div class="text-[10px] text-muted truncate">${escapeHtml(rec.fixType)} · ${rec.fixedAt && !isNaN(new Date(rec.fixedAt)) ? new Date(rec.fixedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—'}</div>`}
                </div>
                <i data-lucide="chevron-down" class="imp-chev w-4 h-4 text-muted shrink-0"></i>
              </summary>
              <div class="px-3 pb-3 pt-1 space-y-2.5">
                <div class="flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span class="px-1.5 py-0.5 rounded bg-white border border-warmborder font-bold text-ink">${escapeHtml(rec.fixType)}</span>
                  <span class="text-muted">Fixed: ${rec.fixedAt && !isNaN(new Date(rec.fixedAt)) ? new Date(rec.fixedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</span>
                  ${(rec.cycles || []).length ? `<span class="text-muted">· Fix #${rec.cycles.length + 1}</span>` : ''}
                  ${st.inCooldown ? `<span class="text-muted">· Day ${Math.floor(st.daysSinceFix)}/${st.cooldownDays}, ${st.daysLeft} left</span>` : ''}
                </div>
                ${titleChanged ? `<div class="text-[10px] ${st.restore ? 'text-crimson font-semibold' : 'text-muted'} line-clamp-2">Old title${st.restore ? ' (Auto-fix इसे वापस लगाएगा)' : ''}: ${escapeHtml(rec.videoTitle)}</div>` : ''}
                ${b || a ? `
                  <div class="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    ${impactMetricTile('Watch min / day', b?.watchMinPerDay, a?.watchMinPerDay)}
                    ${impactMetricTile('Views / day', b?.viewsPerDay, a?.viewsPerDay)}
                    ${impactMetricTile('Impressions / day', b?.imprPerDay, a?.imprPerDay)}
                    ${impactMetricTile('CTR', b?.ctr, a?.ctr, '%', 2)}
                    ${impactMetricTile('Avg viewed', b?.avp, a?.avp, '%')}
                  </div>
                  ${impactSparkHtml(im?.daily || [])}
                  <div class="text-[10px] text-muted">Before ${b ? `${b.from} → ${b.to}` : '—'} · After ${a ? `${a.from} → ${a.to}` : 'data in 2–3 days'}${im?.hasImpr === false ? ' · CTR/Impressions not given by YouTube' : ''}</div>
                ` : `
                  <div class="grid grid-cols-2 gap-2">
                    ${impactMetricTile('Total views', rec.beforeViews, st.curViews, '', 0)}
                    ${impactMetricTile('Likes', rec.beforeLikes, rec.afterLikes ?? liveVid?.likes, '', 0)}
                  </div>
                `}
                ${((st.judged?.reasons || iv.reasons) || []).length && !st.inCooldown ? `<div class="text-[11px] text-ink">${escapeHtml((st.judged?.reasons || iv.reasons).join(' · '))}${iv.approx ? ' <span class="text-muted">(approx)</span>' : ''}</div>` : ''}
                ${rec.aiAnalysis ? `<div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder text-[11px] text-ink leading-relaxed">${escapeHtml(rec.aiAnalysis)}</div>` : ''}
                <div class="text-[10px] ${rec.impactError ? 'text-crimson' : 'text-muted'}">${rec.impactError ? `Check failed: ${escapeHtml(rec.impactError)}` : checked ? `Analytics check: ${fmtImpactWhen(checked)}` : im?.source === 'analytics' ? '' : 'No Analytics data yet — estimated from view count'}</div>
                <div class="grid ${st.verdict === 'needs_recheck' && liveVid ? 'grid-cols-4' : 'grid-cols-3'} gap-1.5">
                  ${ytUrl ? `<a href="${escapeHtml(ytUrl)}" target="_blank" rel="noopener noreferrer" class="px-2 py-1.5 rounded-lg bg-white border border-warmborder hover:border-ink text-[11px] font-bold text-ink inline-flex items-center justify-center gap-1"><i data-lucide="external-link" class="w-3 h-3"></i>Studio</a>` : '<span></span>'}
                  ${st.verdict === 'needs_recheck' && liveVid ? `<button type="button" data-impact-recheck="${escapeHtml(rec.videoId)}" class="impact-recheck-btn px-2 py-1.5 rounded-lg bg-crimson text-white text-[11px] font-bold">Fix again</button>` : ''}
                  <button type="button" data-impact-archive="${escapeHtml(rec.videoId)}" class="impact-archive-btn px-2 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-ink text-[11px] font-bold inline-flex items-center justify-center gap-1"><i data-lucide="${rec.archived ? 'archive-restore' : 'archive'}" class="w-3 h-3"></i>${rec.archived ? 'Restore' : 'Archive'}</button>
                  <button type="button" data-impact-delete="${escapeHtml(rec.videoId)}" class="impact-delete-btn px-2 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-crimson text-[11px] font-bold inline-flex items-center justify-center gap-1"><i data-lucide="trash-2" class="w-3 h-3"></i>हटाएँ</button>
                </div>
              </div>
            </details>
          `;
        }).join('')}
      </div>
    `}
  `;
}

// ============================================================================
// VIEW 1B: CHANNEL FULL AUDIT — one place for the whole-channel picture:
// weekly report, 28-day numbers, video health summary, channel DNA, AI growth plan.
// Fixing single videos lives in Channel Doctor / SEO Surgeon (no duplicate lists here).
// ============================================================================
function faAgo(ts) {
  if (!ts) return '';
  const d = Math.floor((Date.now() - ts) / 86400000);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
}
function faPct(p) {
  if (p == null || !isFinite(p)) return '<span class="fa-chg">—</span>';
  const up = p >= 0;
  return `<span class="fa-chg ${up ? 'fa-up' : 'fa-down'}">${up ? '▲' : '▼'} ${Math.abs(p)}%</span>`;
}
function faHelp(key, items, label = 'What is this?') {
  return helpToggle(key, `<ul class="fa-bullets">${items.map(t => `<li>${t}</li>`).join('')}</ul>`, label);
}
function renderFullAuditView() {
  const curCh = state.savedChannels.find(x => x.id === state.selectedChannel);
  if (!curCh || !state.videos.length) {
    return `
      ${moduleHeader('full_audit')}
      <div class="bento-card p-6 text-center space-y-3">
        <div class="text-sm font-bold text-ink">No channel connected</div>
        <p class="text-xs text-muted">YouTube चैनल जोड़ते ही पूरी रिपोर्ट यहाँ दिखेगी।</p>
        <button id="auditEmptyConnectBtn" class="px-4 py-2 rounded-xl text-xs font-bold bg-crimson text-white hover:bg-red-600 transition">Connect Channel</button>
      </div>
    `;
  }
  const brain = curCh.channelBrain || analyzeChannelDnaAndSkill(curCh, state.videos);
  curCh.channelBrain = brain;
  const ra = curCh.realAnalytics;
  const sum = ra?.summary || null;
  const history = curCh.auditHistory || [];
  const lastAt = curCh.lastAuditAt || (history.length ? new Date(history[history.length - 1].date).getTime() : 0);
  const dg = channelHealthDigest(state.videos);
  const fmtDur = (sec) => `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, '0')}s`;

  return `
    ${moduleHeader('full_audit', `
      <div class="flex items-center gap-1.5 w-full sm:w-auto">
        <button id="auditRefreshAnalyticsBtn" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-white border border-warmborder hover:border-ink transition">↻ Refresh</button>
        <button id="runDeepFullAuditBtn" class="flex-1 sm:flex-none px-3.5 py-1.5 rounded-xl text-[11px] font-bold bg-crimson text-white hover:bg-red-600 transition flex items-center justify-center gap-1.5">
          <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> Run Audit
        </button>
      </div>
    `)}

    <div class="fa-status">
      <span class="fa-dot ${lastAt && Date.now() - lastAt < 8 * 86400000 ? 'fa-dot-ok' : 'fa-dot-warn'}"></span>
      <span><b>Last audit:</b> ${lastAt ? `${escapeHtml(faAgo(lastAt))}${curCh.lastAuditBy === 'auto' ? ' (auto)' : ''}` : 'never'}</span>
      <span class="fa-sep">·</span>
      <span><b>Auto:</b> weekly</span>
      ${sum ? `<span class="fa-sep">·</span><span><b>Data:</b> ${escapeHtml(faAgo(new Date(ra.fetchedAt).getTime()))}</span>` : ''}
    </div>
    ${faHelp('fa_about', [
      'यह टैब पूरे चैनल की हालत एक जगह दिखाता है',
      '<b>Weekly Report</b>: पिछले 7 दिन बनाम उससे पहले के 7 दिन',
      '<b>Run Audit</b>: AI असली नंबर पढ़कर Growth Plan बनाता है',
      'हफ़्ते में एक बार अपने-आप चलता है (ऐप खुला हो तब)',
      'किसी एक वीडियो को ठीक करना: <b>Channel Doctor</b> / <b>SEO Surgeon</b> में'
    ], 'What does this tab do?')}

    ${renderWeeklyReportCard(ra)}

    <!-- 28-DAY NUMBERS -->
    <div class="bento-card p-4 sm:p-5 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-bold text-ink">Last 28 Days</h2>
        <span class="fa-pill ${sum ? 'fa-pill-ok' : 'fa-pill-warn'}">${sum ? 'YouTube Analytics' : 'Sign-in needed'}</span>
      </div>
      ${sum ? `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div class="fa-kpi"><div class="fa-kpi-l">Views</div><div class="fa-kpi-v">${fmtCount(sum.views)}</div></div>
          <div class="fa-kpi"><div class="fa-kpi-l">Watch hours</div><div class="fa-kpi-v">${fmtCount(Math.round(sum.watchHours))}</div></div>
          <div class="fa-kpi"><div class="fa-kpi-l">Avg viewed</div><div class="fa-kpi-v">${sum.avgRetentionPct}%</div><div class="fa-kpi-s">${fmtDur(sum.avgViewDurSec)}</div></div>
          <div class="fa-kpi"><div class="fa-kpi-l">Subscribers</div><div class="fa-kpi-v ${sum.netSubs >= 0 ? 'text-emerald-700' : 'text-crimson'}">${sum.netSubs >= 0 ? '+' : ''}${fmtCount(sum.netSubs)}</div><div class="fa-kpi-s">+${fmtCount(sum.subsGained)} / -${fmtCount(sum.subsLost)}</div></div>
        </div>
        <div class="fa-mini">
          <span>👍 ${fmtCount(sum.likes)}</span><span>💬 ${fmtCount(sum.comments)}</span><span>🔗 ${fmtCount(sum.shares)}</span>
          ${dg.ctr != null ? `<span>CTR ${dg.ctr}%</span><span>Impressions ${fmtCount(dg.impr)}</span>` : ''}
        </div>
        ${(ra.dailyRows && ra.dailyRows.length) ? `<div class="relative h-36 w-full"><canvas id="auditAnalyticsChartCanvas"></canvas></div>` : ''}
      ` : `
        <div class="fa-empty">
          <span>Watch hours, retention और subscribers के लिए Google से लॉगिन करें</span>
          <button id="auditReconnectQuickBtn" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-crimson text-white hover:bg-red-600 transition shrink-0">Connect</button>
        </div>
      `}
    </div>

    ${renderAuditHealthSection(dg)}

    <!-- GROWTH PLAN -->
    <div class="bento-card p-4 sm:p-5 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-bold text-ink">Growth Plan</h2>
        <span class="text-[10px] text-muted">${lastAt ? escapeHtml(new Date(lastAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })) : ''}</span>
      </div>
      ${faHelp('fa_plan', [
        'AI सिर्फ़ असली नंबर पढ़ता है, कुछ गढ़ता नहीं',
        '<b>Strengths / Weaknesses</b>: चैनल में क्या चल रहा है, क्या नहीं',
        '<b>Next 48h fixes</b>: सबसे पहले करने वाले काम',
        '<b>Content plan</b>: अगले वीडियो के विषय',
        'AI key न हो तो नियम-आधारित रिपोर्ट बनती है'
      ])}
      <div id="fullAuditAiBox" class="fa-plan">${((state.savedChannels || []).find(c => c.id === state.selectedChannel)?.auditReport) ? renderFullAuditReportHtml((state.savedChannels || []).find(c => c.id === state.selectedChannel).auditReport) : `<div class="fa-empty"><span>अभी कोई प्लान नहीं — "Run Audit" दबाएँ</span></div>`}</div>
    </div>

    <!-- CHANNEL DNA -->
    <details class="bento-card fa-fold" ${keepOpen('fa_dna')}>
      <summary><span class="text-sm font-bold text-ink">Channel DNA</span><span class="fa-pill">${escapeHtml(brain.dominantFormat)}</span></summary>
      <div class="fa-fold-body space-y-2.5">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div class="fa-box"><div class="fa-box-l">Format</div><div class="font-bold text-ink">${escapeHtml(brain.languageTone)}</div><div class="text-[11px] text-muted">${brain.counts.videos} Videos · ${brain.counts.shorts} Shorts · ${brain.counts.live} Live</div></div>
          <div class="fa-box fa-box-ok"><div class="fa-box-l">Strength</div><div class="text-[11px] font-semibold text-ink">${escapeHtml(brain.bestFormatInsight)}</div>
            <div class="flex flex-wrap gap-1 pt-0.5">${(brain.topTopics || []).slice(0, 4).map(t => `<span class="fa-tag">${escapeHtml(t)}</span>`).join('')}</div></div>
          <div class="fa-box fa-box-bad"><div class="fa-box-l">Weak spots</div><div class="text-[11px] text-ink">${brain.weakAreas.length ? escapeHtml(brain.weakAreas.join(' · ')) : 'None found'}</div></div>
        </div>
        <div class="flex gap-2">
          <input id="auditBrainNotesIn" type="text" value="${escapeHtml(brain.customNotes || '')}" placeholder="Channel goal (AI इसे हर audit में पढ़ेगा)" class="flex-1 min-w-0 px-3 py-2 rounded-xl border border-warmborder text-xs bg-white" />
          <button id="saveBrainNoteBtn" class="px-3.5 py-2 rounded-xl text-[11px] font-bold bg-ink text-white shrink-0">Save Goal</button>
        </div>
      </div>
    </details>

    <!-- AUDIT HISTORY -->
    ${history.length ? `
      <details class="bento-card fa-fold" ${keepOpen('fa_hist')}>
        <summary><span class="text-sm font-bold text-ink">Audit History</span><span class="fa-pill">${history.length}</span></summary>
        <div class="fa-fold-body space-y-1.5 max-h-56 overflow-y-auto scrollbar-thin">
          ${[...history].reverse().map(h => `
            <div class="fa-hrow">
              <b>${escapeHtml(new Date(h.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }))}</b>
              <span>Health ${h.avgHealth}</span><span>SEO ${h.avgSeo}</span>${h.views28d ? `<span>${fmtCount(Number(h.views28d))} views/28d</span>` : ''}
            </div>
          `).join('')}
        </div>
      </details>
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
  try { const ps = videoPerfStats(v); if (ps?.outlier != null) parts.push(`outlier ${ps.outlier}x vs similar videos`); if (ps?.eng != null) parts.push(`engagement ${ps.eng}%`); } catch (e) {}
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
    return `<div class="doc-tile">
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
// ---- Channel Doctor: shared bits ---------------------------------------------------------
const DOC_TONE = { emerald: 'doc-tone-good', blue: 'doc-tone-info', amber: 'doc-tone-warn', crimson: 'doc-tone-bad' };
function docThumbUrl(v, size = 'hqdefault') {
  return sanitizeImageUrl(/^[\w-]{11}$/.test(String(v.id || '')) ? `https://i.ytimg.com/vi/${v.id}/${size}.jpg` : (v.thumbUrl || ''));
}
// Best-quality YouTube thumbnail: tries maxres (1280px) and falls back to hq (480px) when YouTube has no maxres.
window.ssiroThumbFix = window.ssiroThumbFix || function (img, err) {
  if (!img || !img.dataset.fb) return;
  if (err || (img.naturalWidth && img.naturalWidth <= 120)) { const f = img.dataset.fb; img.dataset.fb = ''; img.src = f; }
};
function ytThumbImg(id, fallback, opts = {}) {
  const yt = /^[\w-]{11}$/.test(String(id || ''));
  const hi = sanitizeImageUrl(yt ? `https://i.ytimg.com/vi/${id}/maxresdefault.jpg` : (fallback || ''));
  const lo = sanitizeImageUrl(yt ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '');
  if (!hi) return '';
  return `<img src="${escapeHtml(hi)}"${lo ? ` data-fb="${escapeHtml(lo)}" onload="ssiroThumbFix(this)" onerror="ssiroThumbFix(this,1)"` : ''} alt="${escapeHtml(opts.alt || '')}"${opts.lazy === false ? '' : ' loading="lazy"'} decoding="async"${opts.cls ? ` class="${opts.cls}"` : ''} />`;
}
function docTypeOf(v) { return v.type === 'Short' ? 'Short' : (v.type === 'Live Stream' || v.type === 'Live') ? 'Live' : 'Video'; }
function docTrendHtml(pct) {
  if (pct == null || !isFinite(pct)) return '';
  const up = pct >= 0;
  return `<span class="doc-trend ${up ? 'is-up' : 'is-down'}" title="vs previous 28 days"><i data-lucide="${up ? 'trending-up' : 'trending-down'}"></i>${Math.abs(pct)}%</span>`;
}
// One light card per video: full thumbnail on top, then views (with trend), CTR and watch %.
function docVideoCardHtml(item) {
  const avp = item.a28?.avp28 ?? (item.retentionReal ? item.avgRetention : null);
  const tr = item.a28 && item.a28.p28 ? Math.round((item.a28.v28 - item.a28.p28) / item.a28.p28 * 100) : null;
  const ctrV = item.a28?.ctr28 ?? (item.ctrEstimated || !item.ctr ? null : item.ctr);
  const t = docTypeOf(item);
  let locked = false; try { locked = getVideoFixLock(item).locked; } catch (e) {}
  const views = item.a28 ? item.a28.v28 : item.views;
  const h = item.health || {};
  return `
  <div data-select-vid="${escapeHtml(item.id)}" data-m-card role="button" tabindex="0" class="video-select-card doc-card min-w-0">
    <div class="doc-thumb">
      ${ytThumbImg(item.id, item.thumbUrl) || `<div class="doc-thumb-txt">${escapeHtml(item.title || '')}</div>`}
      ${t !== 'Video' ? `<span class="doc-badge tl ${t === 'Short' ? 'is-short' : 'is-live'}">${t}</span>` : ''}
      ${locked ? `<span class="doc-badge tr"><i data-lucide="hourglass"></i>14d</span>` : ''}
      ${item.duration ? `<span class="doc-badge br">${escapeHtml(item.duration)}</span>` : ''}
    </div>
    <div class="doc-card-body">
      <div class="doc-card-title">${escapeHtml(item.title || '')}</div>
      <div class="doc-stats">
        <span class="doc-st doc-st-views" title="${item.a28 ? 'Views · last 28 days' : 'Total views'}"><i data-lucide="eye"></i><b>${fmtCount(views)}</b>${docTrendHtml(tr)}</span>
        <span class="doc-st" title="Click-through rate"><span class="doc-st-l">CTR</span><b>${ctrV != null ? `${ctrV}%` : '—'}</b></span>
        <span class="doc-st" title="Average % viewed"><i data-lucide="timer"></i><b>${avp != null ? `${avp}%` : '—'}</b></span>
        <span class="doc-health ${DOC_TONE[h.tone] || ''}" title="${escapeHtml(h.label || '')}"><span class="doc-dot"></span>${escapeHtml(h.label || '—')}</span>
      </div>
    </div>
  </div>`;
}
function renderDoctorDiagnosisHtml(v, ctx) {
  const h = v.health || {};
  const lock = getVideoFixLock(v);
  const lev = h.levers || [];
  const pk = lev.includes('packaging'), sx = lev.includes('discovery') || lev.includes('metadata');
  const nextStep = lock.locked ? lock.reason
    : h.fixable ? `Fix: ${pk ? 'Thumbnail + Title' : ''}${pk && sx ? ' + ' : ''}${sx ? 'SEO (title, description, tags)' : ''}`
    : h.contentOnly ? 'Metadata is fine — improve the hook in next videos'
    : h.code === 'new' ? 'Wait — YouTube is testing'
    : 'No change needed';
  return `
    <div class="doc-status ${DOC_TONE[h.tone] || ''}">
      <div class="doc-status-top">
        <span class="doc-status-label"><span class="doc-dot"></span>${escapeHtml(h.label || 'Status')}</span>
        <span class="doc-src">${h.real ? 'YouTube Analytics · 28d' : 'Approx'}</span>
      </div>
      <div class="doc-next"><span>Next</span>${escapeHtml(nextStep)}</div>
      ${h.fixable && !lock.locked ? `<button type="button" data-dash-fix-now="${escapeHtml(v.id)}" class="dash-fix-now-btn doc-fix-btn"><i data-lucide="wand-2"></i>Fix Now</button>` : ''}
      ${fixStageLeft(v) && v.type !== 'Short' ? `<button type="button" data-dash-fix-now="${escapeHtml(v.id)}" class="dash-fix-now-btn doc-fix-btn"><i data-lucide="${fixStageLeft(v) === 'thumb' ? 'image' : 'wand-2'}"></i>${fixStageLeft(v) === 'thumb' ? 'Add Thumb' : 'Fix SEO'}</button>` : ''}
    </div>
    ${v.a28 ? doctorCompareTilesHtml(v, ctx) : `<div class="text-[11px] text-muted">${escapeHtml(doctorMetricsLine(v))}</div>`}
    ${(h.reasons || []).length ? `<div class="doc-sec"><div class="doc-sec-h">Why</div><ul class="doc-why">${h.reasons.map(r => `<li>${escapeHtml(r)}</li>`).join('')}</ul></div>` : ''}
  `;
}
// Tap a video in Channel Doctor → full status sheet.
// PC: big thumbnail on the left, complete status right beside it. Phone: thumbnail, then status as cards below.
function openDoctorVideoModal(v) {
  if (!v) return;
  state.selectedVideoId = v.id;
  const ctx = (() => { try { return buildHealthContext(state.videos); } catch (e) { return null; } })();
  const vType = docTypeOf(v);
  const vDate = v.publishedAt ? new Date(v.publishedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const realId = /^[\w-]{11}$/.test(String(v.id || ''));
  const seo = (() => { try { return computeVidIqSeoScore(v).total; } catch (e) { return null; } })();
  const a = v.a28 || {};
  const h0 = v.health || {};
  const chip = (txt, cls = '') => `<span class="doc-chip ${cls}">${txt}</span>`;
  const chips = [
    chip(`<span class="doc-dot"></span>${escapeHtml(h0.label || 'Status')}`, `is-status ${DOC_TONE[h0.tone] || ''}`),
    chip(`${fmtCount(v.views)} views`),
    vDate ? chip(escapeHtml(vDate)) : '',
    vType !== 'Video' ? chip(vType) : '',
    v.likes != null ? chip(`<i data-lucide="thumbs-up"></i>${fmtCount(v.likes)}`) : '',
    v.commentCount != null ? chip(`<i data-lucide="message-circle"></i>${fmtCount(v.commentCount)}`) : '',
    a.wm28 != null ? chip(`<i data-lucide="clock"></i>${fmtCount(Math.round(a.wm28 / 60))} hrs`) : '',
    seo != null ? chip(`SEO ${seo}`) : '',
    v.thumbAudit?.score ? chip(`Thumb ${v.thumbAudit.score}`) : ''
  ].join('');
  openModal('Video Status', `
    <div class="doc-detail">
      <div class="doc-detail-side">
        <div class="doc-detail-thumb">
          ${ytThumbImg(v.id, v.thumbUrl, { lazy: false }) || `<div class="doc-thumb-txt">${escapeHtml(v.title || '')}</div>`}
          ${v.duration ? `<span class="doc-badge br">${escapeHtml(v.duration)}</span>` : ''}
        </div>
        <div class="doc-detail-title">${escapeHtml(v.title || '')}</div>
        <div class="doc-chips">${chips}</div>
        <div class="doc-acts">
          <button type="button" id="runDoctorAiBtn" class="doc-act is-primary"><i data-lucide="sparkles"></i><span>AI X-Ray</span></button>
          ${realId ? `<a href="${escapeHtml(ytOpenUrl(v.id, vType))}" target="_blank" rel="noopener noreferrer" class="doc-act"><i data-lucide="external-link"></i><span>${ytOpenLabel(v.id)}</span></a>` : ''}
          <button type="button" id="docFullStatusBtn" class="doc-act" title="Thumbnail scan"><i data-lucide="image"></i><span>Thumbnail</span></button>
        </div>
      </div>
      <div class="doc-detail-main">
        <div id="doctorAiOutput" class="space-y-3">${renderDoctorDiagnosisHtml(v, ctx)}</div>
        ${renderVideoPerfChips(v)}
        ${(() => { try { return renderSeoChecklist(computeVidIqSeoScore(v)); } catch (e) { return ''; } })()}
        <div id="doctorAiText" class="doc-sec hidden"></div>
        <div class="doc-sec">
          <div class="doc-sec-h">Retention</div>
          <div class="relative h-44 w-full"><canvas id="doctorRetentionCanvas"></canvas></div>
          <div id="doctorRetentionNote"></div>
        </div>
      </div>
    </div>
  `);
  const out = document.getElementById('doctorAiOutput');
  const bindFix = () => out?.querySelectorAll('.dash-fix-now-btn').forEach(b => b.addEventListener('click', () => openFixReviewModal(b.getAttribute('data-dash-fix-now'))));
  bindFix();
  requestAnimationFrame(() => {
    if (!document.getElementById('doctorRetentionCanvas')) return;
    const leakNote = () => {
      const box = document.getElementById('doctorRetentionNote'), L = retentionLeaks(v);
      if (!box || !L) return;
      box.innerHTML = `<ul class="doc-why"><li>पहले ${secToTs(L.open.to)} में ${L.open.lost}% दर्शक गए</li>${L.cliff ? `<li>उसके बाद सबसे बड़ी गिरावट ${secToTs(L.cliff.from)}–${secToTs(L.cliff.to)} पर (−${L.cliff.lost}%)${L.cliff.said ? `: "${escapeHtml(L.cliff.said)}…"` : ''}</li>` : ''}</ul>`;
    };
    renderRetentionChart('doctorRetentionCanvas', v);
    leakNote();
    ensureVideoRealRetentionCurve(v, 'doctorRetentionCanvas').then(leakNote);
  });
  document.getElementById('docFullStatusBtn')?.addEventListener('click', () => openVideoStatusModal(v));
  const aiBtn = document.getElementById('runDoctorAiBtn');
  aiBtn?.addEventListener('click', () => withButtonLoading(aiBtn, 'Analyzing...', async () => {
    const h = v.health || {};
    const res = await runMasterAI({
      taskType: 'reasoning',
      maxTokens: 700,
      systemPrompt: 'You are a YouTube growth doctor for a Hindi history/research channel. Use ONLY the real metrics given — never invent numbers. In Hindi, give 3 short bullets: (1) where the video loses (discovery/impressions, click/CTR, or watch/retention) with the number, (2) the single best fix, (3) what NOT to change. If the video is growing or stable, say clearly that it should not be touched. No markdown asterisks.',
      userPrompt: `Title: ${v.title}\nType: ${v.type}, published ${String(v.publishedAt || '').slice(0, 10)}\nStatus: ${h.label || '-'}\nMetrics: ${doctorMetricsLine(v)}\nChannel medians: ${JSON.stringify((ctx || buildHealthContext(state.videos))[healthGroup(v)] || {})}\nRule findings: ${(h.reasons || []).join(' | ')}`,
      demoFallbackFn: () => (h.reasons || ['पर्याप्त data नहीं']).map(r => `• ${r}`).join('\n')
    });
    const box = document.getElementById('doctorAiText');
    if (!box) return;
    box.classList.remove('hidden');
    if (!aiOk(res)) {
      const why = getActiveProviders().length ? 'AI अभी व्यस्त था — थोड़ी देर बाद दोबारा दबाएँ (ऊपर नियम वाली जाँच सही है)' : 'AI key नहीं है — AI Pool में जोड़ें';
      box.innerHTML = `<div class="doc-sec-h">AI X-Ray</div><div class="text-[11px] text-muted">${why}</div>`;
    } else {
      box.innerHTML = `<div class="doc-sec-h">AI X-Ray <span class="doc-src">${escapeHtml(res.providerUsed)}</span></div><div class="text-xs text-ink leading-relaxed">${formatAiRichHtml(res.text)}</div>`;
    }
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }));
}
function renderDoctorView() {
  const v = getSelectedVideo();
  const csvBtn = `
        <label class="cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-warmborder px-3 py-1.5 rounded-xl hover:bg-stone-50">
          <i data-lucide="upload" class="w-3.5 h-3.5"></i> Import Studio CSV
          <input id="csvImportInput" type="file" accept=".csv" class="hidden" />
        </label>`;
  if (!v) {
    return `
      ${moduleHeader('doctor', csvBtn)}
      <div class="bento-card p-8 text-center space-y-3">
        <div class="mx-auto w-12 h-12 rounded-2xl bg-stone-100 flex items-center justify-center"><i data-lucide="stethoscope" class="w-5 h-5 text-muted"></i></div>
        <div class="text-sm font-bold text-ink">No videos yet</div>
        <p class="text-xs text-muted max-w-sm mx-auto">चैनल जोड़ते ही हर वीडियो की हेल्थ यहाँ दिखेगी।</p>
        <button id="docConnectBtn" type="button" class="px-4 py-2 rounded-full text-xs font-bold bg-crimson text-white hover:bg-red-600">Connect Channel</button>
      </div>
    `;
  }
  const curChDoc = state.savedChannels.find(x => x.id === state.selectedChannel);
  const needsResyncNotice = curChDoc && (!curChDoc.typeVerified || curChDoc.typeVerified < 4);
  // older saved filters mixed type and health in one value: split them
  if (['Video', 'Short', 'Live'].includes(state.doctorFilter)) { state.doctorType = state.doctorFilter; state.doctorFilter = 'All'; }
  const HC = { Dead: 'dead', Slowing: 'slowing', Stable: 'stable', Growing: 'growing', New: 'new' };
  let fixQIds = new Set(); try { fixQIds = new Set(getAutoFixQueueVideos(state.videos).map(x => x.id)); } catch (e) {}
  const matchHealth = (x, f) => f === 'All' || (f === 'Weak' && ['dead', 'slowing'].includes(x.health?.code)) || (HC[f] && x.health?.code === HC[f]) || (f === 'FixQueue' && fixQIds.has(x.id)) || (f === 'Tracking' && getVideoFixLock(x).locked);
  const matchType = (x, t) => t === 'All' || (t === 'Video' && (x.type === 'Long Video' || x.type === 'Video')) || (t === 'Short' && x.type === 'Short') || (t === 'Live' && (x.type === 'Live Stream' || x.type === 'Live'));
  const activeDocFilter = state.doctorFilter || 'All';
  const activeType = state.doctorType || 'All';
  const docQ = String(state.doctorQ || '').trim().toLowerCase();
  const docSort = state.doctorSort || 'worst';
  const rank = { dead: 0, slowing: 1, stable: 2, new: 3, growing: 4 };
  const trendOf = (x) => x.a28 && x.a28.p28 ? (x.a28.v28 - x.a28.p28) / x.a28.p28 : 0;
  const typeVids = state.videos.filter(x => matchType(x, activeType));
  const filteredDocVideos = typeVids.filter(item => matchHealth(item, activeDocFilter) && (!docQ || String(item.title || '').toLowerCase().includes(docQ)))
    .sort((a, b) => docSort === 'newest' ? new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0)
      : docSort === 'views' ? (b.a28?.v28 ?? b.views ?? 0) - (a.a28?.v28 ?? a.views ?? 0)
      : ((rank[a.health?.code] ?? 5) - (rank[b.health?.code] ?? 5)) || (trendOf(a) - trendOf(b)) || ((a.a28?.v28 ?? a.views ?? 0) - (b.a28?.v28 ?? b.views ?? 0)));
  const docShow = Math.max(24, Number(state.doctorShow) || 24);
  const hcCount = typeVids.reduce((acc, x) => { const c = x.health?.code; if (c) acc[c] = (acc[c] || 0) + 1; return acc; }, {});
  const fixQN = typeVids.filter(x => fixQIds.has(x.id)).length;
  let trackN = 0; try { trackN = typeVids.filter(x => getVideoFixLock(x).locked).length; } catch (e) {}
  const totalH = ['dead', 'slowing', 'stable', 'growing', 'new'].reduce((a, k) => a + (hcCount[k] || 0), 0);
  const SEG = [['dead', 'Dead', 'bg-red-500', 'text-crimson'], ['slowing', 'Slowing', 'bg-amber-400', 'text-amber-700'], ['stable', 'Stable', 'bg-blue-400', 'text-blue-700'], ['growing', 'Growing', 'bg-emerald-500', 'text-emerald-700'], ['new', 'New (7d)', 'bg-stone-400', 'text-ink']];
  const healthBar = totalH ? `<div class="flex h-2 w-full rounded-full overflow-hidden bg-stone-100" role="img" aria-label="Channel health split">${SEG.map(([k, , bg]) => hcCount[k] ? `<span class="${bg} h-full" style="width:${(hcCount[k] / totalH * 100).toFixed(2)}%"></span>` : '').join('')}</div>` : '';
  const healthTile = ([k, label, bg, tone]) => {
    const key = Object.keys(HC).find(x => HC[x] === k), on = activeDocFilter === key, n = hcCount[k] || 0;
    return `<button type="button" data-doc-filter="${on ? 'All' : key}" aria-pressed="${on}" class="doc-filter-btn wrap-ok min-w-0 p-2.5 rounded-2xl border text-left transition ${on ? 'border-ink bg-white ring-1 ring-ink/20' : 'border-warmborder bg-white hover:border-ink/50'}">
      <div class="flex items-center gap-1.5 text-[10px] font-semibold text-muted"><span class="w-2 h-2 rounded-full ${bg} shrink-0"></span><span class="truncate">${label}</span></div>
      <div class="text-lg font-extrabold leading-tight ${n ? tone : 'text-muted'}">${n}</div>
    </button>`;
  };
  const actChip = (key, icon, label, n, sub) => {
    const on = activeDocFilter === key;
    return `<button type="button" data-doc-filter="${on ? 'All' : key}" aria-pressed="${on}" class="doc-filter-btn wrap-ok flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition ${on ? 'border-crimson bg-red-50' : 'border-warmborder bg-white hover:border-crimson/60'}">
      <span class="text-base leading-none">${icon}</span>
      <span class="min-w-0"><span class="block text-xs font-bold text-ink">${label} · ${n}</span><span class="block text-[10px] text-muted">${sub}</span></span>
    </button>`;
  };
  const docKpiHtml = (() => {
    const withA = typeVids.filter(x => x.a28);
    if (!withA.length) return `<div class="text-[11px] text-muted">Sign in with Google for 28-day views, CTR and watch time (now approx).</div>`;
    const v28 = withA.reduce((s2, x) => s2 + (x.a28.v28 || 0), 0), p28 = withA.reduce((s2, x) => s2 + (x.a28.p28 || 0), 0);
    const wh = Math.round(withA.reduce((s2, x) => s2 + (x.a28.wm28 || 0), 0) / 60);
    const avpRows = withA.filter(x => x.a28.avp28 != null && x.a28.v28 > 0), avpV = avpRows.reduce((s2, x) => s2 + x.a28.v28, 0);
    const avp = avpV ? +(avpRows.reduce((s2, x) => s2 + x.a28.avp28 * x.a28.v28, 0) / avpV).toFixed(1) : null;
    let ctr = null; try { ctr = channelAvgCtr(typeVids); } catch (e) {}
    const trend = p28 ? Math.round((v28 - p28) / p28 * 100) : null;
    const k = (label, val, extra = '') => `<div class="min-w-0 p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder"><div class="text-[10px] text-muted truncate">${label}</div><div class="text-sm font-extrabold text-ink truncate">${val}</div>${extra ? `<div class="text-[10px] font-semibold truncate">${extra}</div>` : ''}</div>`;
    return `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
      ${k('Views · 28d', fmtCount(v28), trend != null ? `<span class="${trend >= 0 ? 'text-emerald-700' : 'text-crimson'}">${trend >= 0 ? '↑' : '↓'} ${Math.abs(trend)}%</span> <span class="text-muted font-medium">vs prev 28d</span>` : '')}
      ${k('Watch time', `${fmtCount(wh)} hrs`)}
      ${k('CTR', ctr != null ? `${ctr}%` : '—', ctr == null ? '<span class="text-muted font-medium">not given</span>' : '')}
      ${k('Avg viewed', avp != null ? `${avp}%` : '—')}
    </div>`;
  })();
  const typeCount = (t) => state.videos.filter(x => matchType(x, t)).length;
  const filtersOn = activeDocFilter !== 'All' || activeType !== 'All' || docQ;
  const filterName = { Dead: 'Dead', Slowing: 'Slowing', Stable: 'Stable', Growing: 'Growing', New: 'New', Weak: 'Weak', FixQueue: 'Fix queue', Tracking: 'Tracking' }[activeDocFilter] || '';
  return `
    ${moduleHeader('doctor', csvBtn)}

    ${needsResyncNotice ? `
      <div class="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
        <span class="text-amber-900 font-semibold">🔄 Refresh the channel once to split Shorts / Video / Live.</span>
        <button id="docVerifySyncBtn" class="px-3 py-1.5 rounded-xl bg-crimson text-white font-bold text-[11px] hover:bg-red-600 transition shrink-0">↻ 1-Click Sync &amp; Separate</button>
      </div>
    ` : ''}

    <div class="bento-card p-4 space-y-3">
      <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 class="text-sm font-bold text-ink">Channel Health</h2>
        <span class="text-[10px] text-muted">${typeVids.length} videos · last 28d vs previous 28d</span>
      </div>
      ${docKpiHtml}
      ${healthBar}
      <div class="grid grid-cols-3 sm:grid-cols-5 gap-2">${SEG.map(healthTile).join('')}</div>
      ${(fixQN || trackN) ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        ${fixQN ? actChip('FixQueue', '🛠', 'Fix queue', fixQN, 'जिनकी title/thumbnail सुधारने से views बढ़ सकते हैं') : ''}
        ${trackN ? actChip('Tracking', '⏳', 'Tracking 14d', trackN, 'सुधार हो चुका, नतीजे देखे जा रहे हैं, अभी न छेड़ें') : ''}
      </div>` : ''}
    </div>

    <div class="flex flex-col lg:flex-row lg:items-center gap-2">
      <div class="grid grid-cols-4 gap-1 p-1 rounded-xl bg-stone-100 lg:w-auto" role="tablist">
        ${[['All', 'All'], ['Video', 'Video'], ['Short', 'Shorts'], ['Live', 'Live']].map(([t, l]) => `<button type="button" role="tab" aria-selected="${activeType === t}" data-doc-type="${t}" class="doc-type-btn px-2 sm:px-3 py-1.5 rounded-lg text-[11px] font-bold transition ${activeType === t ? 'bg-white text-ink shadow-xs' : 'text-muted hover:text-ink'}">${l} <span class="font-semibold opacity-70">${typeCount(t)}</span></button>`).join('')}
      </div>
      <div class="flex items-center gap-2 lg:ml-auto">
        <input id="docSearchIn" type="search" value="${escapeHtml(state.doctorQ || '')}" placeholder="Search title" class="flex-1 min-w-0 lg:flex-none lg:w-56 px-3 py-2 rounded-xl border border-warmborder text-xs bg-white" />
        <select id="docSortSel" class="shrink-0 px-2.5 py-2 rounded-xl border border-warmborder text-xs bg-white" aria-label="Sort">
          ${[['worst', 'Weakest first'], ['newest', 'Newest first'], ['views', 'Most views']].map(([k, n]) => `<option value="${k}" ${docSort === k ? 'selected' : ''}>${n}</option>`).join('')}
        </select>
      </div>
    </div>
    ${filtersOn ? `<div class="flex flex-wrap items-center gap-2 text-[11px] text-muted">
      <span>${filteredDocVideos.length} videos${filterName ? ` · ${escapeHtml(filterName)}` : ''}${activeType !== 'All' ? ` · ${escapeHtml(activeType)}` : ''}${docQ ? ` · “${escapeHtml(state.doctorQ.trim())}”` : ''}</span>
      <button type="button" id="docClearFilters" class="px-2.5 py-1 rounded-full bg-white border border-warmborder font-bold text-ink hover:border-ink">✕ Clear filters</button>
    </div>` : ''}

    <div class="min-w-0 space-y-3">
        ${filteredDocVideos.length === 0 ? `
          <div class="bento-card p-8 text-center space-y-2">
            <div class="text-2xl">${activeDocFilter === 'Dead' || activeDocFilter === 'FixQueue' ? '🎉' : '🔍'}</div>
            <div class="text-sm font-bold text-ink">${docQ ? 'No video with this name' : activeDocFilter === 'Dead' ? 'No Dead videos' : activeDocFilter === 'FixQueue' ? 'No video in the fix queue' : activeType === 'Live' ? 'No live streams found' : 'No videos in this filter'}</div>
            <p class="text-xs text-muted">दूसरा फ़िल्टर चुनें।</p>
            <button type="button" id="docClearFilters2" class="px-4 py-1.5 rounded-full text-xs font-bold bg-ink text-white">Show all videos</button>
          </div>
        ` : `
          <div class="doc-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3">
            ${filteredDocVideos.slice(0, docShow).map(docVideoCardHtml).join('')}
          </div>
          ${filteredDocVideos.length > docShow ? `<button id="docShowMoreBtn" class="w-full py-2.5 rounded-xl text-xs font-bold bg-white border border-warmborder text-ink hover:border-ink">Show more (${filteredDocVideos.length - docShow} left)</button>` : ''}
        `}
    </div>
  `;
}

// ============================================================================
// VIEW 3: SEO SURGEON
// ============================================================================
// v231: A/B titles, chapters and the pin comment belong to the video they were made for; on another video they are dropped
function seoExtrasSync(v) {
  const id = (v && v.id) || '';
  if (state.seoExtrasFor === id) return;
  if (state.seoExtrasFor || state.abTitles?.length || state.chapterPinResult) { state.abTitles = []; state.chapterPinResult = null; }
  state.seoExtrasFor = id;
}
// Chapters go after the main text, above the disclaimer / links / hashtags; an older chapters block is replaced, never doubled
function descWithChapters(desc, chapters) {
  const lines = String(desc || '').replace(/\n*⏱️ Chapters:\n(?:\d{1,2}:\d{2}(?::\d{2})?[^\n]*\n?)+/g, '\n').trim().split('\n');
  let cut = lines.length;
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i].trim();
    if (!l || /^#\S/.test(l) || /disclaimer|डिस्क्लेमर|अस्वीकरण|https?:\/\/|^(?:follow|subscribe|join|📌|🔔|👉|▶)/i.test(l)) { if (l) cut = i; continue; }
    break;
  }
  const head = lines.slice(0, cut).join('\n').trim(), tail = lines.slice(cut).join('\n').trim();
  const out = [head, `⏱️ Chapters:\n${String(chapters || '').trim()}`, tail].filter(Boolean).join('\n\n');
  return typeof seoTrimDesc === 'function' ? seoTrimDesc(out, 4900) : out.slice(0, 4900);
}
function renderSeoView() {
  const v = getSelectedVideo();
  seoExtrasSync(v);
  if (!v) {
    return `
      ${moduleHeader('seo')}
      <div class="bento-card p-6 text-center space-y-2">
        <div class="text-sm font-bold text-ink">No Video Loaded for SEO Surgeon</div>
        <p class="text-xs text-muted">Connect YouTube first</p>
      </div>
    `;
  }
  const seoKind = v.type === 'Short' ? 'short' : 'long';
  const beforeAudit = auditSeoMetadata(v.title, v.description, v.tags, seoKind);
  const afterAudit = auditSeoMetadata(v.optimizedTitle || v.title, v.optimizedDescription || v.description, v.optimizedTags || v.tags, seoKind);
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
        ${v === state.clipperLab.urlVideo ? `<option value="" selected>🔗 ${escapeHtml(v.title)}</option>` : ''}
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
          ${studioVideoUrl(v.id) ? `<a href="${escapeHtml(studioVideoUrl(v.id))}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-xl text-xs font-bold bg-crimson text-white hover:bg-red-600 shadow-xs transition">Open in Studio</a>` : ''}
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
      <div id="seoChecksRow" class="flex flex-wrap items-center gap-1">${seoChecksInline(afterAudit)}</div>
      ${helpToggle('seo_surgeon_checks', `<ul class="fa-bullets"><li>vidIQ / TubeBuddy की तरह: एक मुख्य कीवर्ड टाइटल के पहले 60 अक्षर, डिस्क्रिप्शन के पहले 200 अक्षर और टैग — तीनों में</li><li>8+ टैग, कुल 200-500 अक्षर; ठीक 3 हैशटैग</li><li>टैग का असर YouTube पर कम है, इसलिए स्कोर में उनका हिस्सा छोटा</li></ul>`, 'What is checked?')}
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
          <button id="seoBridgeGemini" title="Send to my Gemini" aria-label="Send to my Gemini" class="w-10 h-9 flex items-center justify-center rounded-xl bg-stone-100 hover:bg-stone-200 text-ink">${AI_ICONS.gemini}</button>
          <button id="seoBridgeChatGPT" title="Send to my ChatGPT" aria-label="Send to my ChatGPT" class="w-10 h-9 flex items-center justify-center rounded-xl bg-stone-100 hover:bg-stone-200 text-ink">${AI_ICONS.chatgpt}</button>
        </div>

        <details class="pt-1">
          <summary class="cursor-pointer text-[11px] font-semibold text-muted hover:text-ink select-none">⚙️ Channel Kit</summary>
          <div class="mt-2">${channelKitEditorHtml(state.selectedChannel)}</div>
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
              const tAud = auditSeoMetadata(t.title, v.optimizedDescription || v.description, v.optimizedTags || v.tags, v.type === 'Short' ? 'short' : 'long');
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

// v231: a video loaded by link for cutting lives only in the clipper (never in your channel's video list)
function clipperActiveVideo() {
  const cl = state.clipperLab || {};
  if (cl.useUrlVideo && cl.urlVideo && cl.urlVideo.id) return cl.urlVideo;
  return getSelectedVideo() || { id: 'custom_clip', title: cl.localVideoName || 'Custom Transcript / Video', transcript: cl.customTranscript || '', clips: [] };
}
// older versions put a link-loaded video (or a "Studio Batch" stand-in) into the channel's own list: take them out once
function purgeClipperStubs() {
  const stub = (x) => x && (x.type === 'YouTube Link' && x.duration === 'URL' || x.id === 'studio_batch' || /^url_\d+$/.test(String(x.id || '')));
  let n = 0;
  const clean = (list) => { if (!Array.isArray(list)) return; for (let i = list.length - 1; i >= 0; i--) if (stub(list[i])) { list.splice(i, 1); n++; } }; // in place: lists may be shared
  clean(state.videos);
  (state.savedChannels || []).forEach(ch => clean(ch.videos));
  if (n && !state.videos.some(x => x.id === state.selectedVideoId)) state.selectedVideoId = state.videos[0]?.id || null;
  return n;
}
function renderClipperView() {
  const v = clipperActiveVideo();
  if (!Array.isArray(v.clips)) v.clips = [];
  const cl = state.clipperLab;
  return `
    ${moduleHeader('clipper', `
      <select id="clipperVideoPicker" class="w-full sm:w-auto sm:max-w-[320px] text-[13px] font-medium bg-white border border-warmborder rounded-xl px-3 py-2 truncate">
        ${v === state.clipperLab.urlVideo ? `<option value="" selected>🔗 ${escapeHtml(v.title)}</option>` : ''}
        ${state.videos.map(x => `<option value="${x.id}" ${x.id === v.id ? 'selected' : ''}>${escapeHtml(x.title)}</option>`).join('')}
      </select>
    `)}

    ${typeof csHtml === 'function' ? csHtml() : ''}

    <details id="clipMoreTools" class="bento-card overflow-hidden pc-only" ${cl.moreOpen ? 'open' : ''}>
      <summary class="cursor-pointer select-none px-4 py-3 flex items-center justify-between gap-2">
        <span class="text-xs font-bold text-ink">🧰 Manual Cut &amp; PC Engine</span>
        <span class="text-[10px] font-semibold text-muted">Manual Cut · PC Engine</span>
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
      <!-- PC ENGINE (:5050) CONNECTION -->
    <div class="p-3 rounded-xl border border-warmborder bg-white space-y-2.5 border-emerald-200">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full ${state.pcEngine.connected ? 'bg-emeraldpro pulse-dot' : 'bg-stone-300'}"></span>
          <div class="text-xs font-bold text-ink">PC Engine (:5050)</div>
        </div>
        <span class="text-[10px] font-bold px-2 py-0.5 rounded-md ${state.pcEngine.connected ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-muted'}">${state.pcEngine.connected ? `Connected v${escapeHtml(state.pcEngine.status?.version || '4.5')}` : 'Not Connected'}</span>
      </div>
      ${window.SSIRO_Device && SSIRO_Device.needsPc('clip') ? SSIRO_Device.pcOnlyNotice('वीडियो काटना, सबटाइटल और डाउनलोड', 'Cutting, subtitles and downloads') : ''}
      <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <input id="pcEngineUrlIn" type="url" value="${escapeHtml(state.pcEngine.url)}" placeholder="http://127.0.0.1:5050" class="${pcIsLocal(state.pcEngine.url) ? 'sm:col-span-10' : 'sm:col-span-6'} px-3 py-1.5 rounded-xl border border-warmborder text-xs font-mono bg-white" />
        ${pcIsLocal(state.pcEngine.url) ? '' : `<input id="pcEnginePinIn" type="password" value="${escapeHtml(state.pcEngine.pin)}" placeholder="PIN (Wi-Fi only)" class="sm:col-span-4 px-3 py-1.5 rounded-xl border border-warmborder text-xs font-mono bg-white" />`}
        <button id="pcEngineConnectBtn" class="sm:col-span-2 px-3 py-1.5 rounded-full text-xs font-bold bg-crimson text-white hover:bg-red-600">Connect PC</button>
      </div>
      ${state.pcEngine.connected && state.pcEngine.status?.wifi_pin && state.pcEngine.status?.lan_mode ? `<div class="flex items-center gap-2 text-[11px] text-ink"><span class="text-muted">Phone / Wi-Fi PIN</span><b class="font-mono tracking-widest">${escapeHtml(state.pcEngine.status.wifi_pin)}</b><button id="pcWifiPinCopy" type="button" title="Copy" aria-label="Copy PIN" class="px-2 py-0.5 rounded-lg bg-stone-100 hover:bg-stone-200">⧉</button></div>` : ''}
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

