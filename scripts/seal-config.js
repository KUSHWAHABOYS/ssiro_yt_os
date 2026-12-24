// Local / GitHub-Actions build helper: seals your Google OAuth Client ID into build output
// without ever committing it to GitHub in plain text.
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const ROOT = path.resolve(__dirname, '..');
const ENV_FILE = path.join(ROOT, '.env.local');

async function getClientId() {
  if (process.env.SSIRO_OAUTH_CLIENT_ID) {
    return process.env.SSIRO_OAUTH_CLIENT_ID.trim();
  }
  if (fs.existsSync(ENV_FILE)) {
    const m = fs.readFileSync(ENV_FILE, 'utf8').match(/^SSIRO_OAUTH_CLIENT_ID=(.+)$/m);
    if (m && m[1].trim()) return m[1].trim();
  }
  // Non-interactive build (GitHub Actions / CI): don't prompt — the app asks once on first login instead.
  if (process.env.CI || !process.stdin.isTTY) return '';
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ans = await new Promise((res) => rl.question('Paste your Google OAuth Client ID (saved locally in .env.local, gitignored): ', res));
  rl.close();
  const cid = (ans || '').trim();
  if (cid) {
    fs.writeFileSync(ENV_FILE, `SSIRO_OAUTH_CLIENT_ID=${cid}\n`, 'utf8');
    console.log('Saved to .env.local (ignored by Git).');
  }
  return cid;
}

(async () => {
  const cid = await getClientId();
  if (!cid) {
    console.log('No Client ID provided — app will ask once on first login and save encrypted in Vault.');
    process.exit(0);
  }
  const wwwSync = path.join(ROOT, 'www', 'js', '01-state-sync.js');
  if (fs.existsSync(wwwSync)) {
    const src = fs.readFileSync(wwwSync, 'utf8');
    const updated = src.replace(/const DEFAULT_OAUTH_CLIENT_ID = '[^']*';/, `const DEFAULT_OAUTH_CLIENT_ID = '${cid.replace(/'/g, '')}';`);
    fs.writeFileSync(wwwSync, updated, 'utf8');
    console.log('Sealed Client ID into www/ build output.');
  }
})();
