const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WWW = path.join(ROOT, 'www');
const ITEMS = ['index.html', 'manifest.json', 'sw.js', 'icon-192.png', 'icon-512.png', 'icons', 'styles', 'js', 'vendor', 'fonts', 'chrome-bridge-extension'];

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

if (fs.existsSync(WWW)) {
  fs.rmSync(WWW, { recursive: true, force: true });
}
fs.mkdirSync(WWW, { recursive: true });

for (const item of ITEMS) {
  const srcPath = path.join(ROOT, item);
  if (fs.existsSync(srcPath)) {
    copyRecursive(srcPath, path.join(WWW, item));
  }
}

console.log('Prepared www/ directory for Android APK / Capacitor build.');
