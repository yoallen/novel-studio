// The Research Room's browser: a walled-off web view inside the window. Its own in-memory session, so nothing
// she signs into is kept, and all of it is cleared the moment the room closes. It cannot reach her books, her
// files or the program's own service. Ads and trackers are blocked unless she allows a site.
import { BrowserWindow, WebContentsView, ipcMain, session, shell } from 'electron';

const BLOCK = ['doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'adservice.google.com', 'google-analytics.com', 'googletagmanager.com', 'googletagservices.com',
  'connect.facebook.net', 'facebook.net', 'scorecardresearch.com', 'taboola.com', 'outbrain.com', 'criteo.com', 'criteo.net', 'adnxs.com', 'amazon-adsystem.com', 'pubmatic.com',
  'rubiconproject.com', 'openx.net', 'quantserve.com', 'quantcount.com', 'hotjar.com', 'moatads.com', 'adsrvr.org', 'casalemedia.com', 'sharethrough.com', 'teads.tv', 'yieldmo.com',
  '33across.com', 'media.net', 'bidswitch.net', 'everesttech.net', 'krxd.net', 'mathtag.com', 'demdex.net', 'omtrdc.net', 'chartbeat.com', 'chartbeat.net', 'parsely.com', 'segment.io',
  'mixpanel.com', 'adform.net', 'smartadserver.com', 'yahoo-net.jp', 'ads.yahoo.com', 'advertising.com', 'bluekai.com', 'exelator.com', 'tapad.com', 'zemanta.com', 'revcontent.com',
  'mgid.com', 'adroll.com', 'lijit.com', 'sovrn.com', 'indexww.com', 'gumgum.com', 'contextweb.com', 'districtm.io', 'emxdgt.com', 'onetag-sys.com', 'clarity.ms', 'bat.bing.com', 'ads-twitter.com', 'analytics.tiktok.com'];
const hostOf = (u: string) => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } };
const listed = (h: string) => BLOCK.some((d) => h === d || h.endsWith(`.${d}`));

export function researchRoom(getWin: () => BrowserWindow | null, ownOrigin: () => string) {
  let view: WebContentsView | null = null;
  let allowed = new Set<string>();
  let blocked = 0;
  const send = () => {
    const w = getWin(); if (!w || !view) return;
    const wc = view.webContents;
    w.webContents.send('research-state', { url: wc.getURL(), title: wc.getTitle(), canBack: wc.navigationHistory.canGoBack(), canForward: wc.navigationHistory.canGoForward(), loading: wc.isLoading(), blocked });
  };
  const ensure = () => {
    const w = getWin(); if (!w) return null;
    if (view) return view;
    // No "persist:" in the name: the session lives in memory only, and is forgotten when the program closes.
    const ses = session.fromPartition(`research-${Date.now()}`);
    ses.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
    ses.setPermissionCheckHandler(() => false);
    ses.on('will-download', (e) => e.preventDefault());
    ses.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (d, cb) => {
      const h = hostOf(d.url);
      // Never her own program, never her computer's files.
      if (d.url.startsWith(ownOrigin()) || h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || /^(file|chrome|devtools):/i.test(d.url)) return cb({ cancel: true });
      const site = view ? hostOf(view.webContents.getURL()) : '';
      if (listed(h) && !allowed.has(site)) { blocked++; return cb({ cancel: true }); }
      cb({});
    });
    view = new WebContentsView({ webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: true, webviewTag: false } });
    const wc = view.webContents;
    wc.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) void wc.loadURL(url); return { action: 'deny' }; });
    wc.on('will-navigate', (e, url) => { if (!/^https?:/i.test(url)) e.preventDefault(); });
    wc.on('did-start-navigation', (_e, _u, _inPlace, isMain) => { if (isMain) blocked = 0; });
    // A right-click on a picture offers it to the room, for the Mood Board. The picture is fetched through the room's
    // own walled-off session (never her program's), and only pictures, at most 8 MB.
    wc.on('context-menu', (_e, p) => {
      if (p.mediaType !== 'image' || !/^(https?:|data:image\/)/i.test(p.srcURL)) return;
      void (async () => {
        try {
          let data = p.srcURL;
          if (/^https?:/i.test(p.srcURL)) {
            const r = await ses.fetch(p.srcURL);
            const type = r.headers.get('content-type') ?? '';
            if (!r.ok || !type.startsWith('image/')) return;
            const buf = Buffer.from(await r.arrayBuffer());
            if (buf.length > 8_000_000) return;
            data = `data:${type.split(';')[0]};base64,${buf.toString('base64')}`;
          } else if (data.length > 11_000_000) return;
          getWin()?.webContents.send('research-picture', { data, src: /^https?:/i.test(p.srcURL) ? p.srcURL : '', title: wc.getTitle(), url: wc.getURL(), alt: String(p.altText ?? '').slice(0, 200) });
        } catch { /* a picture that will not come is simply not offered */ }
      })();
    });
    for (const ev of ['did-navigate', 'did-navigate-in-page', 'page-title-updated', 'did-stop-loading', 'did-start-loading'] as const) wc.on(ev as never, send);
    w.contentView.addChildView(view);
    view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
    return view;
  };
  const close = async () => {
    const w = getWin();
    if (!view) return;
    const v = view; view = null;
    try { w?.contentView.removeChildView(v); } catch { /* fine */ }
    try { await v.webContents.session.clearStorageData(); await v.webContents.session.clearCache(); } catch { /* fine */ }
    try { v.webContents.close(); } catch { /* fine */ }
  };

  ipcMain.handle('research-open', (_e, url: unknown, allow: unknown) => {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return;
    if (Array.isArray(allow)) allowed = new Set(allow.filter((x): x is string => typeof x === 'string'));
    const v = ensure(); if (v) void v.webContents.loadURL(url);
  });
  ipcMain.handle('research-bounds', (_e, b: unknown) => {
    const r = b as { x: number; y: number; width: number; height: number } | null;
    if (!view || !r) return;
    view.setBounds({ x: Math.round(r.x), y: Math.round(r.y), width: Math.max(0, Math.round(r.width)), height: Math.max(0, Math.round(r.height)) });
  });
  ipcMain.handle('research-go', (_e, how: unknown) => {
    if (!view) return; const h = view.webContents.navigationHistory;
    if (how === 'back' && h.canGoBack()) h.goBack(); else if (how === 'forward' && h.canGoForward()) h.goForward(); else if (how === 'reload') view.webContents.reload();
  });
  ipcMain.handle('research-allow', (_e, list: unknown) => { if (Array.isArray(list)) allowed = new Set(list.filter((x): x is string => typeof x === 'string')); if (view) view.webContents.reload(); });
  ipcMain.handle('research-selection', async () => {
    if (!view) return null;
    const text = await view.webContents.executeJavaScript('String(window.getSelection ? window.getSelection() : "")', false).catch(() => '');
    return { text: String(text ?? '').slice(0, 20000), title: view.webContents.getTitle(), url: view.webContents.getURL() };
  });
  ipcMain.handle('research-external', (_e, url: unknown) => { if (typeof url === 'string' && /^https?:\/\//i.test(url)) void shell.openExternal(url); });
  ipcMain.handle('research-close', () => close());
  return { close };
}
