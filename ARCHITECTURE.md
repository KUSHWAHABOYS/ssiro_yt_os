# SSIRO YT OS — Complete Architecture & Audit Guide

## 1. Repository Structure
- `index.html`: Self-contained Daylight/Dark Bento PWA (`SSIRO YT OS`). Uses Tailwind CSS (CDN), Chart.js 4.4.1, Lucide Icons, PDF.js, Mammoth.js, Web Crypto (`AES-GCM` + `PBKDF2`), and Google Identity Services (`gsi/client`).
- `manifest.json` & `sw.js`: Installable PWA configuration (`theme_color: #F7F6F2`, `window-controls-overlay`, `icon-192.png`, `icon-512.png`, auto-pruning `v3` cache).
- `ssiro_watch_clipper.py` + `Start_SSIRO_Clipper.bat`: Zero-CMD PC GUI clipper using `yt-dlp` + `FFprobe` + `FFmpeg` (real duration probing, Pro Studio Vocal EQ `-14 LUFS`, multi-clip batching, and `<88 MB` Gemini-safe dynamic bitrate compression).
- `pc-engine/server.py`: Hardened Localhost PC Engine (`:5050`, `v4.5`) serving root UI + authenticated APIs (`X-SSIRO-PIN` header with brute-force lockout, strict CORS, YouTube URL validation, Smart Censor Bleep muting, and Studio Vocal Chain).
- **Paid App Bridge (`window.postMessage` + Clipboard):** Dispatches `SSIRO_CHATGPT_SEND` / `SSIRO_GEMINI_SEND` / `SSIRO_DISPATCH_AI` and accepts sanitized `SSIRO_RETURN_THUMBNAILS` when an optional browser bridge extension is installed, with full clipboard fallback built in.

## 2. Core Engines Inside `index.html`
- **Encrypted Sync & Vault Backup:** Exported Vault JSON backups and PC ↔ Mobile Sync codes use Web Crypto `AES-256-GCM` (`PBKDF2` 100k iterations, `AESv2:`). OAuth `accessToken` and `ssiroSmart.botToken` remain strictly in volatile RAM; PC Engine PIN uses `sessionStorage`.
- **Dynamic Master Manager (`runMasterAI`, `autoDiscoverBestFreeModel`, `callSingleProvider`):** Automatically discovers the best/fastest free model from `/models` (Gemini native `generateContent`, Groq, OpenRouter, NVIDIA NIM, GitHub Models) and self-heals on `404`.
- **YouTube Integration & SSIRO Smart:** GIS OAuth (`youtube.force-ssl`, `yt-analytics.readonly`, `userinfo.email`), paginated video sync (up to 150 videos), Studio CSV import, live `videos.update`, `thumbnails.set`, `commentThreads`/`comments.insert`, and `SSIRO Smart` real-time `liveChat/messages` polling + quota guard + auto-timeout/ban.
- **Agentic 3-Slot Thumbnail Studio:** Title / PDF / Word / Channel Video input -> free-domain photo finder -> 3 designs (`A`, `B`, `C`), each with a **Layout Blueprint** (`js/04d-thumb-blueprint.js`: one box plan per design, drawn as a PNG with black boxes + blue notes and written into the prompt in percent) -> prompt, photos, lettering card and blueprint go to ChatGPT / Gemini in one send -> 3-Slot Test Arena.

## 3. Security Hardening (Dec 2026)
- **Vault v2:** API keys / tokens in browser storage are encrypted (`ENCv2`, HMAC-SHA256 stream + 128-bit MAC) with a random per-device key kept in IndexedDB (`ssiro_vault_keys`), never in localStorage or exports. Legacy `ENCv1` values auto-migrate on first load.
- **No third-party CDN scripts:** Tailwind (prebuilt CSS), Chart.js, Lucide, PDF.js, Mammoth are self-hosted in `vendor/`. Only Google Identity Services loads remotely. A Content-Security-Policy meta tag restricts script sources.
- **PC Engine:** binds to `127.0.0.1` by default. Set `"lan_mode": true` in `pc-engine/studio_config.json` to allow phones on home Wi-Fi (plain HTTP — trusted networks only).
- **Chrome Bridge v5.0:** content script runs only on the real app pages (`/ssiro_yt_os/`, `/yt-seo/`, `127.0.0.1:5050`). The extension opens the ChatGPT / Gemini tab itself and a job belongs to that one tab (older open tabs never take it); results go back only to the page that sent the job.
- **ChatGPT / Gemini inside the EXE (v259, EXE 4.9+):** `electron/ai-panel.js` keeps one locked-down `WebContentsView` per site (own saved session `persist:ssiro-ai`, no Node, no camera/mic/location, other links go to the normal browser). `electron/preload.js` gives only the app's own page `window.ssiroDesk.ai`; `js/03b-exe-ai-panel.js` draws the bar on the right and tells the EXE where the page goes (the page is taken away while a dialog of ours covers it). In the site an isolated world runs `chrome-bridge-extension/exe_shim.js` + the **same** `content_chatgpt.js` / `content_gemini.js` as the extension, read from the live overlay, so a change of the sites is fixed by a normal update, without a new EXE. A signed-out page keeps the job until the sign-in is done. `exeBridgeSend` picks the panel first. Changing `electron/*` needs a new EXE (raise `version` in package.json).
- **Panel rules (v260):** Thumbnail Lab opens the panel by itself, other sections close it, his X keeps it closed until the button / Send / a restart. The page in the panel reports itself every few seconds (`{page: login|ok|wait}` from `exe_shim.js`), so the bar always says loading, sign in, or Reload. Only real dialogs may hide the page: floating buttons and toasts are ignored in `aiDockPlace` and step aside. Phone: `manifest.json` `share_target` + `sw.js` `/share-in` put a picture shared from the ChatGPT / Gemini app into the Test slots. Sign-ins are never copied between devices.
- **Three designs in one click (v261, `js/03c-ai-run.js` + `exe_shim.js`):** `aiRunStart(site, [A,B,C])` puts the designs in a line; each goes into its **own new chat** with its own prompt, photos, lettering card and blueprint (so the 10-picture limit is per design and pictures cannot mix), the next one after the picture of the one before. Orders travel as `[[ssiro:{cmd,id,code,chat}]]` in front of the prompt (EXE 4.9.0 passes them unchanged): `send`, `watch`, `take`. The page reports `up / click / making / made / got / err(why)` and a heartbeat with a boot id. Rules: a run starts only from a click; it waits while the panel is closed or offline; limit = stop until Resume; before `click` a design may be sent again once, after `click` never by itself (its chat is watched instead). Runs, chats and versions live in `tl.aiRuns / slotHistory / slotFuture / slotFrom`, saved in IndexedDB on this device only: never add them to `thumbLabMeta` or `SYNC_PARTS`. Corrections go into the design's chat; after an Undo the shown picture is attached. **Sign-in data:** cookies exist only in `%APPDATA%/ssiro-yt-os/Partitions/ssiro-ai`; keep `PARTITION` and the app name as they are, or he is signed out.
- **EXE -> Chrome (v258, now the fallback):** for an EXE older than 4.9, or when Google refuses the sign-in inside the app, `exeBridgeSend` (js/03) leaves prompt + pictures in the PC Engine (`/api/bridge/*`, memory only, one-time secret id, this PC and own origins only) and opens `pc-engine/send.html` in the normal browser, which hands them to the extension and brings the finished picture back. Without the engine (or with an older one still running) the package goes over the clipboard and needs one press on that page.
- **Photo count (v258):** `thumbPhotosFor(tl, vr)` (js/04c) is the one list of photos for a design: own and hand-picked ones always, found ones only as many as the final plan (`finals[id].photos`) or, without AI, the layout's places need.

## 4. Channel Worker (`js/07l-worker.js`, v251)
- 24x7 job `worker` in `02e-runner.js`: once a day lists every public video (about 80 units for 1,300 videos), then completes missing descriptions/tags one video at a time (min. 20 min apart). Off until Start is pressed on a channel.
- Day target = smaller of the chosen 5/10/15 and `(background quota − playlist share) / 302 units`. Background quota = 10,000 − live reserve − 1,700.
- Reuses Upload Autopilot's writer and checks (`uapWriteSeo`, `seoCompleteness`, `metaPolicyCheck`, `uapApplyMeta`); no transcript = no write; near-identical text is rejected; old text of each video is kept in IndexedDB `ssiro_worker/old` for Undo.
- Daily Fix waits while a channel's worker still has due videos. Playlist Manager reports confirmed changes through `SSIRO_Worker.note()`.
- Briefing is built only from recorded events (`briefText`), spoken through `SSIRO_MANAGER.speak`; silent during live time. The desktop shell fires `ssiro-user-back` on unlock / wake / first touch after 20 min.
- Quota table in `02c-yt-quota.js` follows Google's Dec 2026 table (search and upload have their own 100-a-day buckets).

## 5. Description Keeper (`js/02j-desc-keep.js`, v252)
- Rule for every writer: text already in a description (words, sources, licence, credits, links, disclaimer) and the video's own tags stay; only missing parts are added in the channel's format. `apply()` puts a draft in keep mode, `build()` composes, `lost()` is the guard in `uapApplyMetaInner`: one missing line of his = nothing is sent.
- Full rewrites (SEO Surgeon) go through `mergeChannelKitIntoDescription`, which now carries sources / licence blocks over word for word.
- If YouTube answers "invalid description", only the added parts are shortened (limit counted in bytes) and sent once more.

## 6. Desktop shell ports (v4.8.0)
- The page address stays `http://localhost:5050` (saved data belongs to it), but the shell maps it to its own server on 127.0.0.1:47505. PC Engine owns 5050; `/api/*` on the page's address is passed to it. Start order no longer matters.
- Starts hidden with Windows (`--hidden`); switch: tray menu or Channel Worker settings (`/__ssiro_desktop/autostart`).

## 7. v253
- `SSIRO_IDENTITY` / `NO_MYTH_RE` (02-utils): no playlist, title, tag or description calls the subject mythology / myth / legend. `healNames()` in 07k corrects saved topics, waiting plans and running queues; renames go first in every queue.
- Transcripts for background work: Gemini reads the public video from its link (≤ 40 min, 7 h a day of the free 8 h, `SSIRO_VideoTime`), YouTube captions (250 units) are the fallback. No use of extra Cloud projects and no Studio automation: both are against YouTube's terms.
- Playlists: one-click delete for backups (auto-removed after 30 days) and for old playlists whose videos all sit in the new ones.

## 8. Channel safety (v254)
- Brake: a 403 that is not about quota (or five refusals in a row) stops Channel Worker and pauses playlist work until he resumes it.
- Slow start: 5 videos a day for 3 days, 15 until day 7, then the chosen pace.
- Background work reads videos only through the captions API or Gemini; PC Engine (yt-dlp) runs only on his own click.
- The live assistant never answers "are you a bot / AI?"; the question goes to him.

## 9. Updates (v255)
- `ssiroUpdateNow()` is the only update path: EXE → `/__ssiro_desktop/update`; page served by PC Engine → `POST /api/app-update`; then it compares the served `sw.js` version. It reports success only when the version rose.
- PC Engine looks at the version on GitHub every 10 min and downloads only when it is newer. Changes in `server.py` itself start working at the next engine start.
- EXE older than 4.7 shows whatever PC Engine serves on port 5050; from 4.7 on it serves its own code.
