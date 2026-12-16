// Desktop wrapper for the Steam edition. Serves dist-steam/ on a private local port and opens it in a window.
//   cd steam && npm install && npm start        (after: node tools/build-steam.js https://your-server)
//   npm run dist                                 builds release/win-unpacked, the folder you upload to Steam
// Not yet wired to Steamworks (achievements, overlay, Steam login): that needs your Steam app id.
const { app, BrowserWindow, shell } = require('electron');
const http = require('http'), fs = require('fs'), path = require('path');
// packaged builds carry the game in resources/dist-steam; from source it sits next to this folder
const root = app.isPackaged ? path.join(process.resourcesPath, 'dist-steam') : path.join(__dirname, '..', 'dist-steam');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  if (!path.extname(p)) p += '.html';
  const file = path.join(root, path.normalize(p));
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
app.whenReady().then(() => server.listen(0, '127.0.0.1', () => {
  const win = new BrowserWindow({ width: 1440, height: 900, backgroundColor: '#0a0f0c', autoHideMenuBar: true, webPreferences: { contextIsolation: true, nodeIntegration: false } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('http://127.0.0.1')) return { action: 'allow' }; shell.openExternal(url); return { action: 'deny' }; });
  win.loadURL('http://127.0.0.1:' + server.address().port + '/');
}));
app.on('window-all-closed', () => app.quit());
