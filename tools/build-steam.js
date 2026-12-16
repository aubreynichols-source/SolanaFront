// Builds the Steam edition into dist-steam/: the same game with every SOL, wallet and money page removed.
//   node tools/build-steam.js [https://your-multiplayer-server]
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', 'public'), out = path.join(__dirname, '..', 'dist-steam');
const KEEP = ['index.html', 'game.html', 'hideout.html', 'create.html', 'math.html', 'fair.html'];
const server = (process.argv[2] || '').replace(/\/$/, '');
const NAME = process.env.GAME_NAME || 'Frontline';
const pages = new Set(KEEP.map(f => '/' + f.replace(/\.html$/, '')).concat(['/']));
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
for (const f of KEEP) {
  let t = fs.readFileSync(path.join(src, f), 'utf8');
  // strip wallet and sign-in links outright, so they are not even in the page source
  t = t.replace(/<a href="\/(deposit|withdraw|login)"[^>]*>[\s\S]*?<\/a>/g, '');
  t = t.replace(/href="\/(deposit|withdraw|login)"/g, 'href="#"');
  // pages the Steam edition does not ship: point their links at the real thing
  t = t.replace(/href="\/lobby"/g, 'href="/game?mp"').replace(/<a href="\/terms[^"]*"[^>]*>[^<]*<\/a>/g, '');
  // drop menu links to pages this edition does not have (profile, leaderboard, settings…)
  t = t.replace(/<a\b[^>]*href="\/([a-z]+)[^"]*"[^>]*>[^<]*<\/a>/g, (m, pg) => pages.has('/' + pg) ? m : '');
  // the note about planned real-money bounties does not belong in this edition
  t = t.replace(/<section[^>]*>\s*<div class="in">\s*<details class="future">[\s\S]*?<\/section>/, '');
  // the Steam game is called Frontline
  t = t.replace(/SOLANA FRONT/g, NAME.toUpperCase()).replace(/Solana Front/g, NAME).replace(/solana-front-result/g, 'match-result')
       .replace(/(<i[^>]*>)SF<\/i>/g, '$1' + NAME[0] + '</i>').replace(/content:'SF'/g, "content:'" + NAME[0] + "'").replace(/(<div class="mk">)SF(<\/div>)/g, '$1' + NAME[0] + '$2').replace(/(class="logo"[^>]*>)SF</g, '$1' + NAME[0] + '<');   // any left are controls the page's own script expects to exist; they stay hidden
  fs.writeFileSync(path.join(out, f), t);
}
fs.writeFileSync(path.join(out, 'config.js'), `window.MF_SERVER = ${JSON.stringify(server)};\nwindow.MF_EDITION = 'steam';\n`);
// safety net: fail the build if anything crypto-related would be visible in the Steam edition's own pages
const banned = /href="\/(deposit|withdraw|login)"|Solana Front|SOLANA FRONT/;
for (const f of KEEP) { const t = fs.readFileSync(path.join(out, f), 'utf8'); if (banned.test(t)) { console.error('Money link left in ' + f); process.exit(1); } }
// every link inside the build must lead somewhere that exists in the build
for (const f of KEEP) { const t = fs.readFileSync(path.join(out, f), 'utf8'); for (const m of t.matchAll(/<a\b[^>]*href="(\/[^"#?]*)[^"]*"/g)) { const p = m[1] === '/index' ? '/' : m[1]; if (!pages.has(p) && p !== '/config.js') { console.error('Broken link in ' + f + ': ' + m[0]); process.exit(1); } } }
console.log('Steam edition built in dist-steam/ (' + KEEP.length + ' pages' + (server ? ', multiplayer at ' + server : ', single-player only: no server address given') + ')');
