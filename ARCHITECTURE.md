# SSIRO YT OS — Complete Architecture & Audit Guide

## 1. Repository Structure
- `index.html`: Self-contained Daylight/Dark Bento PWA (`SSIRO YT OS`). Uses Tailwind CSS (CDN), Chart.js 4.4.1, Lucide Icons, PDF.js, Mammoth.js, Web Crypto (`AES-GCM` + `PBKDF2`), and Google Identity Services (`gsi/client`).
- `manifest.json` & `sw.js`: Installable PWA configuration (`theme_color: #F7F6F2`, `window-controls-overlay`, `icon-192.png`, `icon-512.png`, auto-pruning `v3` cache).
- `.github/workflows/ssiro-yt-24x7.yml` + `ssiro_yt_agent.py`: Free ₹0 24/7 GitHub Actions cron worker for automated channel auditing & metadata updates using `GitHub Secrets`, `youtube-transcript-api`, `ssiro_daily_state.json` cache (enforcing daily cap + 14-day cooldown), and artifact upload (`ssiro_audit_report.json`).
- `ssiro_watch_clipper.py` + `Start_SSIRO_Clipper.bat`: Zero-CMD PC GUI clipper using `yt-dlp` + `FFprobe` + `FFmpeg` (real duration probing, Pro Studio Vocal EQ `-14 LUFS`, multi-clip batching, and `<88 MB` Gemini-safe dynamic bitrate compression).
- `pc-engine/server.py`: Hardened Localhost PC Engine (`:5050`, `v4.5`) serving root UI + authenticated APIs (`X-SSIRO-PIN` header with brute-force lockout, strict CORS, YouTube URL validation, Smart Censor Bleep muting, and Studio Vocal Chain).
- **Paid App Bridge (`window.postMessage` + Clipboard):** Dispatches `SSIRO_CHATGPT_SEND` / `SSIRO_GEMINI_SEND` / `SSIRO_DISPATCH_AI` and accepts sanitized `SSIRO_RETURN_THUMBNAILS` when an optional browser bridge extension is installed, with full clipboard fallback built in.

## 2. Core Engines Inside `index.html`
- **Encrypted Sync & Vault Backup:** Exported Vault JSON backups and PC ↔ Mobile Sync codes use Web Crypto `AES-256-GCM` (`PBKDF2` 100k iterations, `AESv2:`). OAuth `accessToken` and `ssiroSmart.botToken` remain strictly in volatile RAM; PC Engine PIN uses `sessionStorage`.
- **Dynamic Master Manager (`runMasterAI`, `autoDiscoverBestFreeModel`, `callSingleProvider`):** Automatically discovers the best/fastest free model from `/models` (Gemini native `generateContent`, Groq, OpenRouter, NVIDIA NIM, GitHub Models) and self-heals on `404`.
- **YouTube Integration & SSIRO Smart:** GIS OAuth (`youtube.force-ssl`, `yt-analytics.readonly`, `userinfo.email`), paginated video sync (up to 150 videos), Studio CSV import, live `videos.update`, `thumbnails.set`, `commentThreads`/`comments.insert`, and `SSIRO Smart` real-time `liveChat/messages` polling + quota guard + auto-timeout/ban.
- **Agentic 3-Slot Thumbnail Studio:** Title / PDF / Word / Channel Video input -> Wikimedia Commons free-domain photo finder -> 3 distinct 2D Canvas blueprints (`A`, `B`, `C`) matching `16:9` / `9:16` / `1:1`, compressed host/opponent photos, and 3-Slot Test Arena.

## 3. Security Hardening (Dec 2026)
- **Vault v2:** API keys / tokens in browser storage are encrypted (`ENCv2`, HMAC-SHA256 stream + 128-bit MAC) with a random per-device key kept in IndexedDB (`ssiro_vault_keys`), never in localStorage or exports. Legacy `ENCv1` values auto-migrate on first load.
- **No third-party CDN scripts:** Tailwind (prebuilt CSS), Chart.js, Lucide, PDF.js, Mammoth are self-hosted in `vendor/`. Only Google Identity Services loads remotely. A Content-Security-Policy meta tag restricts script sources.
- **PC Engine:** binds to `127.0.0.1` by default. Set `"lan_mode": true` in `pc-engine/studio_config.json` to allow phones on home Wi-Fi (plain HTTP — trusted networks only).
- **Chrome Bridge v3.1:** content script runs only on the real app pages (`/ssiro_yt_os/`, `/yt-seo/`, `127.0.0.1:5050`).
- **Actions:** least-privilege `permissions: contents: read`; artifacts kept 5 days.
