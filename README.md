# SSIRO YT OS — Complete Package

## 1. GitHub Upload (Extract First!)
Unzip `ssiro_yt_os_complete.zip` first, then upload all extracted files & folders (`.github/`, `index.html`, `manifest.json`, `sw.js`, `ssiro_yt_agent.py`) to your GitHub repository.

## 2. Enable Mobile & PC App (GitHub Pages + PWA)
1. Repository **Settings -> Pages -> Branch: main / (root) -> Save**.
2. Open your live GitHub Pages URL on Mobile Chrome -> **Add to Home Screen** (or PC Chrome -> **Install App**).

## 3. Enable 24/7 Background Automation
Add your keys in **Settings -> Secrets and variables -> Actions**:
`GEMINI_API_KEY`, `GROQ_API_KEY`, `NVIDIA_API_KEY`, `OPENROUTER_API_KEY`, `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`.

## 4. Install Chrome Bridge Extension
Open `chrome://extensions` -> Enable **Developer Mode** -> **Load unpacked** -> select the `ssiro_chrome_bridge` folder.
