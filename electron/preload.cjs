// The only bridge between the window and the computer: the system's folder picker, saving an exported file,
// and the computer's spelling check.
const { contextBridge, ipcRenderer, webFrame } = require('electron');
contextBridge.exposeInMainWorld('storyCanon', {
  isDesktop: true,
  chooseFolder: (title) => ipcRenderer.invoke('choose-folder', typeof title === 'string' ? title.slice(0, 120) : undefined),
  saveFile: (name, base64) => ipcRenderer.invoke('save-file', String(name), String(base64)),
  showFile: (path) => ipcRenderer.invoke('show-file', String(path)),
  // How Did Today Feel?: the window may ask before it closes, then says when it is ready.
  onCloseAsked: (fn) => { ipcRenderer.removeAllListeners('close-asked'); ipcRenderer.on('close-asked', () => { try { fn(); } catch { ipcRenderer.send('close-now'); } }); ipcRenderer.send('close-listening'); },
  closeNow: () => ipcRenderer.send('close-now'),
  // The Research Room: a walled-off browser the window places and steers. It never sees the books.
  research: {
    open: (url, allowed) => ipcRenderer.invoke('research-open', String(url), Array.isArray(allowed) ? allowed.map(String) : []),
    bounds: (r) => ipcRenderer.invoke('research-bounds', r ? { x: +r.x, y: +r.y, width: +r.width, height: +r.height } : null),
    go: (how) => ipcRenderer.invoke('research-go', String(how)),
    allow: (list) => ipcRenderer.invoke('research-allow', Array.isArray(list) ? list.map(String) : []),
    selection: () => ipcRenderer.invoke('research-selection'),
    external: (url) => ipcRenderer.invoke('research-external', String(url)),
    close: () => ipcRenderer.invoke('research-close'),
    onPicture: (fn) => { ipcRenderer.removeAllListeners('research-picture'); ipcRenderer.on('research-picture', (_e, p) => { try { fn(p); } catch { /* fine */ } }); },
    onState: (fn) => { ipcRenderer.removeAllListeners('research-state'); ipcRenderer.on('research-state', (_e, s) => { try { fn(s); } catch { /* fine */ } }); },
  },
  // Spelling: the computer's own spelling check, asked about one word at a time. Nothing leaves the computer.
  spell: {
    isMisspelled: (word) => { try { return webFrame.isWordMisspelled(String(word).slice(0, 80)); } catch { return false; } },
    suggestions: (word) => { try { return webFrame.getWordSuggestions(String(word).slice(0, 80)).slice(0, 6); } catch { return []; } },
    learn: (words) => ipcRenderer.invoke('spell-learn', Array.isArray(words) ? words.map(String).slice(0, 5000) : []),
    forget: (words) => ipcRenderer.invoke('spell-forget', Array.isArray(words) ? words.map(String).slice(0, 5000) : []),
  },
});
