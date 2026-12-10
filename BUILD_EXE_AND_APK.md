# SSIRO YT OS — Build Windows `.exe` & Android `.apk`

## 1. Prerequisites
- **Node.js** (v18+ installed — verified v24.18.0)
- For Android APK: **Android Studio / Android SDK** (with `ANDROID_HOME` set) and Java JDK 17+.

## 2. Install Dependencies (One Time)
```powershell
npm install
```

## 3. Run or Build Windows Desktop Software (`.exe`)
- **Test Desktop App Live:**
  ```powershell
  npm start
  ```
- **Build Windows Installer + Portable `.exe`:**
  ```powershell
  npm run build:exe
  ```
  Output `.exe` files will be created inside the `dist/` folder (`SSIRO YT OS Setup x.x.x.exe` and `SSIRO YT OS x.x.x.exe`).

## 4. Build Android Mobile App (`.apk`)
- **First time only** (add Android platform):
  ```powershell
  npm run build:www
  npx cap add android
  ```
- **Sync & Build Debug APK:**
  ```powershell
  npm run build:apk
  ```
  Output APK: `android/app/build/outputs/apk/debug/app-debug.apk`

## 5. Google OAuth Origin Note
In Google Cloud Console -> OAuth 2.0 Client ID -> **Authorized JavaScript origins**, make sure these are added:
- `http://localhost:5050` (Windows EXE & PC Engine)
- `https://localhost` (Android APK via Capacitor)
- Your live web URL (if using Web App)
