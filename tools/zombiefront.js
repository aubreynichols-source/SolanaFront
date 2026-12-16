// Plays ZombieFront with nothing installed: a tiny static server for public/, then opens the browser.
// Usage: node tools/zombiefront.js [port]     (default 3000)
const serve = require('../tests/zf-serve.js');
const port = +process.argv[2] || +process.env.PORT || 3000;
serve(port).then(() => {
  const url = `http://127.0.0.1:${port}/zombie`;
  console.log(`ZombieFront is running: ${url}\nClose this window to stop it.`);
  if (!process.env.NO_OPEN) {
    const { exec } = require('child_process');
    exec(process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`, () => {});
  }
}).catch(e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Try: node tools/zombiefront.js 3001` : e); process.exit(1); });
