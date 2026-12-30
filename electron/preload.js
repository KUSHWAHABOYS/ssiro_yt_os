// The app page's only link to the desktop program: the ChatGPT / Gemini panel. Nothing else is exposed,
// and only the app's own page gets it (electron/ai-panel.js checks the sender again).
const { contextBridge, ipcRenderer } = require('electron');
if (location.protocol === 'http:' && ['localhost:5050', '127.0.0.1:5050'].includes(location.host) && window.top === window) {
  contextBridge.exposeInMainWorld('ssiroDesk', {
    ai: {
      version: 1,
      send: (job) => ipcRenderer.invoke('ai:send', job),
      show: (target, bounds) => ipcRenderer.invoke('ai:show', target, bounds),
      bounds: (b) => ipcRenderer.send('ai:bounds', b),
      hide: () => ipcRenderer.send('ai:hide'),
      reload: (target) => ipcRenderer.send('ai:reload', target),
      force: (target) => ipcRenderer.send('ai:force', target),
      onEvent: (cb) => { ipcRenderer.on('ai:event', (_e, ev) => cb(ev)); }
    }
  });
}
