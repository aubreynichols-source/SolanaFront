// Multiplayer under stress: starts its own server behind a pretend proxy, then runs several full matches at once with
// players dropping out and coming back. Every player's map must match everyone else's at the same moment.
//   node tests/multiplayer-stress.js [rooms=3] [players=20]
const { io } = require('socket.io-client'), { spawn } = require('child_process'), path = require('path'), os = require('os'), fs = require('fs');
const ROOMS = +process.argv[2] || 3, N = +process.argv[3] || 20, PORT = 3177, BASE = 'http://127.0.0.1:' + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms)), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mfstress-'));
let fails = 0; const check = (name, ok, info) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info === undefined ? '' : '  ' + JSON.stringify(info))); if (!ok) fails++; };
const unrle = a => { const o = []; for (let k = 0; k < a.length; k += 2) for (let j = 0; j < a[k + 1]; j++) o.push(a[k]); return o; };
const hash = a => { let h = 0x811c9dc5; for (let i = 0; i < a.length; i++) h = Math.imul(h ^ (a[i] + i * 31), 16777619) >>> 0; return h; };
const until = async (f, ms) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await sleep(50); return !!f(); };
let ipN = 1;
class Player {
  constructor(room, k) { this.room = room; this.token = 'stress-' + room + '-' + k + '-' + Math.random().toString(36).slice(2); this.ip = '10.1.' + (ipN >> 8) + '.' + (ipN++ & 255); this.k = k; this.over = null; this.fulls = 0; this.lobby = null; this.busy = []; this.marks = new Map(); this.last = 0; this.gap = 0; this.acks = []; this.noAck = 0; }
  connect(room = this.room, resume = false) {
    const s = this.s = io(BASE, { transports: ['websocket'], forceNew: true, reconnection: false, extraHeaders: { 'x-forwarded-for': this.ip } });
    this.last = 0;
    s.on('connect', () => s.emit('join', { room, token: this.token, resume, name: 'P' + this.k, seed: 's' + this.k }));
    s.on('connect_error', e => this.busy.push('connect ' + e.message));
    s.on('lobby', L => this.lobby = L); s.on('busy', m => this.busy.push(m)); s.on('over', o => this.over = o);
    s.on('full', F => { this.fulls++; this.me = F.me; this.owner = unrle(F.owner); this.t = F.t; this.pick = F.snap.pick; });
    s.on('s', S => { if (!this.owner) return; const now = Date.now(); if (this.last) this.gap = Math.max(this.gap, now - this.last); this.last = now;
      for (let j = 0; j < S.o.length; j += 2) this.owner[S.o[j]] = S.o[j + 1]; this.t = S.t; this.pick = S.pick; if (!S.pick && S.t % 5000 < 200) this.marks.set(S.t, hash(this.owner)); });
  }
  cmd(c) { const t = Date.now(); return new Promise(r => { const to = setTimeout(() => { this.noAck++; r(null); }, 4000); this.s.emit('c', c, R => { clearTimeout(to); this.acks.push(Date.now() - t); r(R); }); }); }
  async place() { for (let n = 0; n < 60; n++) { const i = Math.floor(Math.random() * this.owner.length); if (this.owner[i] !== 255) continue; const R = await this.cmd({ t: 'spawn', i }); if (R && !R.r) return true; if (R && /already/.test(R.r)) return false; await sleep(120); } return false; }
}
async function runRoom(code) {
  const P = []; for (let k = 0; k < N; k++) { const p = new Player(code, k); P.push(p); p.connect(); if (!k) await until(() => p.lobby, 5000); }
  const inLobby = await until(() => P.every(p => p.lobby && p.lobby.players.length === N), 10000);
  P[0].s.emit('start'); const started = await until(() => P.every(p => p.fulls), 10000);
  await Promise.all(P.map(p => p.place()));
  let drops = 0, back = 0; const stop = () => P.every(p => p.over || !p.s.connected);
  const loops = P.map(async p => { while (!p.over) { if (p.s.connected && !p.pick) p.cmd({ t: 'atk', o: Math.random() < .6 ? 255 : Math.floor(Math.random() * N), f: .3 }); await sleep(900 + Math.random() * 600); if (Date.now() - t0 > 150000) return; } });
  const t0 = Date.now();
  const churn = (async () => { while (Date.now() - t0 < 50000) { await sleep(1500); const p = P[Math.floor(Math.random() * N)]; if (p.over || !p.s.connected) continue; const f = p.fulls, me = p.me; drops++; p.s.disconnect(); await sleep(300 + Math.random() * 2500); p.connect(); if (await until(() => p.fulls > f, 5000) && p.me === me) back++; } })();
  await churn; const ended = await until(() => P.every(p => p.over), 120000); await Promise.all(loops);
  return { P, inLobby, started, ended, drops, back };
}
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, NODE_ENV: 'production', TRUST_PROXY: '1', DATA_DIR: dir, MATCH_MINUTES: '1.5' } });
  let log = ''; srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d);
  for (let i = 0; i < 60; i++) { if (await fetch(BASE + '/healthz').then(r => r.ok).catch(() => false)) break; await sleep(250); }
  try {
    const R = await Promise.all(Array.from({ length: ROOMS }, (_, i) => runRoom('STR' + i)));
    const all = R.flatMap(r => r.P);
    check('everyone got into the lobby', R.every(r => r.inLobby)); check('every match started for everyone', R.every(r => r.started)); check('every match ended for everyone', R.every(r => r.ended));
    check('dropped players got their own nation back', R.every(r => r.drops === r.back), R.map(r => r.back + '/' + r.drops));
    let cmp = 0, bad = 0; for (const r of R) { const by = new Map(); for (const p of r.P) for (const [t, h] of p.marks) { if (!by.has(t)) by.set(t, new Set()); by.get(t).add(h); cmp++; } for (const s of by.values()) if (s.size > 1) bad++; }
    check('all players saw the same map at the same time', cmp > 100 && !bad, { compared: cmp, mismatches: bad });
    check('all players were told the same result', R.every(r => new Set(r.P.map(p => JSON.stringify(p.over))).size === 1));
    const a = all.flatMap(p => p.acks).sort((x, y) => x - y); const lost = all.reduce((n, p) => n + p.noAck, 0), drops = R.reduce((n, r) => n + r.drops, 0);
    check('commands were answered', a.length > 500 && lost <= drops * 3, { answered: a.length, lostWhileDisconnected: lost, p95ms: a[Math.floor(a.length * .95)], slowestMs: a[a.length - 1] });
    check('updates kept flowing', Math.max(...all.map(p => p.gap)) < 2000, { longestGapMs: Math.max(...all.map(p => p.gap)) });
    check('no unexpected refusals', !all.some(p => p.busy.length), [...new Set(all.flatMap(p => p.busy))].slice(0, 4));
    const h = await fetch(BASE + '/healthz').then(r => r.json()); check('server kept up', h.tickAvgMs < 30, h);

    const z = R[1].P[0], before = JSON.stringify(z.over); z.s.disconnect(); z.over = null; z.connect('STR1', true); await until(() => z.over, 4000);
    check('a player cut off right at the end still gets the result', JSON.stringify(z.over) === before);

    // straight into another match, with the same browser tab (same token)
    const p = R[0].P[0]; p.s.disconnect(); p.lobby = null; const f = p.fulls; p.connect(''); await until(() => p.lobby || p.fulls > f, 4000);
    check('"Play another match" opens a new lobby', !!p.lobby && p.fulls === f, { lobby: !!p.lobby, sentBackToFinishedMatch: p.fulls > f });
    const q = R[0].P.slice(1, 3); for (const x of q) { x.s.disconnect(); x.lobby = null; x.busy = []; x.connect(); await sleep(400); }
    await until(() => q.every(x => x.lobby && x.lobby.players.length === 2), 4000);
    check('friends can reuse their invite link for a rematch', q.every(x => x.lobby && x.lobby.players.length === 2), q.map(x => x.busy[0] || (x.lobby ? x.lobby.players.length + ' in lobby' : 'no lobby')));
    await sleep(31000); q[1].lobby = null; q[1].s.emit('name', 'Still here'); await until(() => q[1].lobby, 3000);
    check('the rematch lobby survives the old match being cleaned up', !!q[1].lobby); const ff = q[0].fulls; q[0].s.emit('start'); await until(() => q[0].fulls > ff, 4000);
    const g = new Player('STR0', 99); g.connect(); await until(() => g.busy.length || g.lobby, 4000); check('a latecomer is told the match has started', /already started/.test(g.busy[0] || ''), g.busy);
    const bad2 = log.split('\n').filter(l => /failed|uncaught|unhandled/i.test(l)); check('no server errors', !bad2.length, bad2.slice(0, 3));
  } catch (e) { check('test ran to the end', false, e.stack); }
  srv.kill(); await sleep(800); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
