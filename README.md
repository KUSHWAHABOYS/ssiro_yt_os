# SSIRO YT OS — Complete Package

## 1. GitHub Upload
Upload all extracted files & folders (`.github/`, `pc-engine/`, `index.html`, `manifest.json`, `sw.js`, `ssiro_yt_agent.py`, `ssiro_watch_clipper.py`, `Start_SSIRO_Clipper.bat`, `icon-192.png`, `icon-512.png`) to your GitHub repository.

## 2. Enable Mobile & PC App (GitHub Pages + PWA)
1. Repository **Settings -> Pages -> Branch: main / (root) -> Save**.
2. Open your live GitHub Pages URL on Mobile Chrome -> **Add to Home Screen** (or PC Chrome -> **Install App**).

## 3. Enable 24/7 Background Automation
Add your keys in **Settings -> Secrets and variables -> Actions**:
`GEMINI_API_KEY`, `GROQ_API_KEY`, `NVIDIA_API_KEY`, `OPENROUTER_API_KEY`, `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`.

## 4. Run Local PC Engine (:5050) or Zero-CMD Clipper
- **Full PC Studio Engine:** Run `python pc-engine/server.py`, check your 6-digit PIN in `pc-engine/studio_config.json`, and connect from **Live Clipper -> PC Studio Engine (:5050)**.
- **Quick Standalone Clipper:** Double-click `Start_SSIRO_Clipper.bat`.
