const { app, BrowserWindow, shell } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const WWW_DIR = path.join(ROOT_DIR, 'www');
const SERVE_DIR = fs.existsSync(path.join(WWW_DIR, 'index.html')) ? WWW_DIR : ROOT_DIR;
const PREFERRED_PORT = 5050;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

let serverInstance = null;

function isPortListening(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/index.html`, (res) => {
      res.resume();
      resolve(res.statusCode >= 200 && res.statusCode < 500);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(600, () => { req.destroy(); resolve(false); });
  });
}

function startStaticServer() {
  return new Promise(async (resolve, reject) => {
    // If pc-engine/server.py is already running on 5050, reuse it directly
    if (await isPortListening(PREFERRED_PORT)) {
      return resolve(`http://localhost:${PREFERRED_PORT}`);
    }

    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let relPath = decodeURIComponent(urlPath === '/' ? '/index.html' : urlPath);
      const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(SERVE_DIR, safePath);

      if (!filePath.startsWith(SERVE_DIR)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }

      fs.stat(filePath, (err, stats) => {
        if (err || !stats.isFile()) {
          filePath = path.join(SERVE_DIR, 'index.html');
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': 'no-cache'
        });
        fs.createReadStream(filePath).pipe(res);
      });
    });

    server.on('error', () => {
      // Fallback to any free localhost port if 5050 is occupied by another process
      server.listen(0, '127.0.0.1', () => {
        serverInstance = server;
        resolve(`http://localhost:${server.address().port}`);
      });
    });

    server.listen(PREFERRED_PORT, '127.0.0.1', () => {
      serverInstance = server;
      resolve(`http://localhost:${PREFERRED_PORT}`);
    });
  });
}

async function createMainWindow() {
  const appUrl = await startStaticServer();

  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: 'SSIRO YT OS',
    icon: path.join(ROOT_DIR, 'icon-512.png'),
    autoHideMenuBar: true,
    backgroundColor: '#F7F6F2',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  // Allow Google OAuth / YouTube auth popups inside Electron, open external links in default browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (
      url.startsWith('https://accounts.google.com') ||
      url.startsWith('https://oauth2.googleapis.com') ||
      url.startsWith('http://localhost') ||
      url.startsWith('http://127.0.0.1')
    ) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
          parent: win,
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
          }
        }
      };
    }
    shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });

  win.loadURL(appUrl);
}

app.whenReady().then(() => {
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (serverInstance) {
    try { serverInstance.close(); } catch (e) {}
  }
  if (process.platform !== 'darwin') app.quit();
});
