// Runs in the ChatGPT / Gemini pages of the panel. The page itself sees nothing of it: the small bridge
// is given only to the separate world in which the SSIRO filler script runs.
const { contextBridge, ipcRenderer } = require('electron');
const WORLD = 1717;
if (window.top === window && ['chatgpt.com', 'chat.openai.com', 'gemini.google.com'].includes(location.hostname) && location.protocol === 'https:') {
  contextBridge.exposeInIsolatedWorld(WORLD, 'ssiroHost', {
    ready: () => ipcRenderer.send('ai-host:ready'),
    event: (ev) => ipcRenderer.send('ai-host:event', ev),
    fetchImg: (url) => ipcRenderer.invoke('ai-host:img', String(url || '')),
    onJob: (cb) => { ipcRenderer.on('ai-host:job', (_e, job) => cb(job)); },
    onForce: (cb) => { ipcRenderer.on('ai-host:force', () => cb()); }
  });
}
