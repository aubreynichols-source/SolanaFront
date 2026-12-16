const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}};
const ctx=await b.newContext({viewport:{width:1280,height:900}});const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(e.message));await pg.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
await pg.addInitScript(()=>{try{localStorage.setItem('mf_tut_done','1')}catch(_){}});
const U='http://127.0.0.1:4180';const api=async(p,body)=>pg.evaluate(async([p,body])=>{const r=await fetch('/api'+p,{method:body?'POST':'GET',headers:Object.assign({Authorization:'Bearer '+localStorage.getItem('mf_acct')},body?{'Content-Type':'application/json'}:{}),body:body?JSON.stringify(body):undefined});return r.json()},[p,body]);
await pg.goto(U+'/hideout');await pg.waitForTimeout(1500);
ok(await pg.evaluate(()=>MF_SYNC.on&&!!localStorage.getItem('mf_acct')),'hideout signs in as a guest');ok(/game server/.test(await pg.evaluate(()=>document.querySelector('.sample').textContent)),'banner says progress is on the server');
// cheating in the browser doesn't stick
await pg.evaluate(()=>{localStorage.setItem('mf_cr','999999');localStorage.setItem('mf_owned',JSON.stringify({territory:['gold']}))});await pg.reload();await pg.waitForTimeout(1500);
ok(await pg.evaluate(()=>crGet())===0,'edited Credits are replaced by the server ('+await pg.evaluate(()=>crGet())+')');ok(!(await pg.evaluate(()=>isOwned('territory','gold'))),'edited ownership is replaced by the server');
// upgrade refused by server
await pg.evaluate(()=>{localStorage.setItem('mf_cr','999999')});await pg.evaluate(()=>document.querySelector('.tag[data-room=mint]').click());await pg.waitForTimeout(200);await pg.click('#pop [data-up=mint]');await pg.waitForTimeout(500);
ok(/need/i.test(await pg.evaluate(()=>$('#msg').textContent)),'upgrade with faked Credits refused by server: '+await pg.evaluate(()=>$('#msg').textContent));ok(await pg.evaluate(()=>crGet())===0,'faked Credits wiped after refusal');
// earn by playing solo, then buy with Credits through the page
const gp=await ctx.newPage();gp.on('pageerror',e=>errs.push('game '+e.message));await gp.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));await gp.goto(U+'/game');await gp.waitForTimeout(1500);
await gp.evaluate(()=>{let c=-1;for(let i=0;i<owner.length;i+=11)if(owner[i]===NEUTRAL){c=i;break}placeStart(c);g.t=120000;end(P[0])});await gp.waitForTimeout(1200);
const rw=await gp.evaluate(()=>document.getElementById('endRw').textContent);ok(/season XP · \+\d+ Credits/.test(rw),'end screen shows server reward: '+rw);
await gp.evaluate(()=>{document.getElementById('end').style.display='none';init()});await gp.waitForTimeout(400);await gp.evaluate(()=>{let c=-1;for(let i=0;i<owner.length;i+=11)if(owner[i]===NEUTRAL){c=i;break}placeStart(c);g.t=120000;end(P[0])});await gp.waitForTimeout(1200);
ok(/90 seconds/.test(await gp.evaluate(()=>document.getElementById('endRw').textContent)),'second quick solo match explains the cooldown');
const me1=await api('/me');ok(+me1.state.mf_cr>0,'Credits stored on server: '+me1.state.mf_cr);
// give enough credits server-side for a colour, by many solo rewards? use test SOL instead for the SOL path, and check Credits path with a cheap colour
await pg.reload();await pg.waitForTimeout(1200);ok(await pg.evaluate(()=>crGet())===+me1.state.mf_cr,'hideout shows the server balance');
await pg.click('#topup');await pg.waitForTimeout(400);ok(await pg.evaluate(()=>balGet())===1,'test SOL top-up goes through the server');
await pg.evaluate(()=>{const it=SKINS.territory.find(s=>s.price&&s.price<=.06&&!isOwned('territory',s.id));window.__it=it.id;openBuy('item','territory',it.id)});await pg.waitForTimeout(200);await pg.click('#dok');await pg.waitForTimeout(600);
const it=await pg.evaluate(()=>window.__it);const me2=await api('/me');ok(JSON.parse(me2.state.mf_owned).territory.includes(it),'bought '+it+' is owned on the server');ok(JSON.parse(me2.state.mf_equip).territory===it,'and worn');
// equipping goes to server
await pg.evaluate(()=>{EQ.territory='classic';skinSave(EQ);doLoadout()});await pg.waitForTimeout(500);ok(JSON.parse((await api('/me')).state.mf_equip).territory==='classic','equip change saved on server');
// collect after time passes: fake the vault clock on the server side is not possible from page; check button path works
await pg.evaluate(()=>document.querySelector('.tag[data-room=vault]').click());await pg.waitForTimeout(200);
// game picks up the skin bought on the server
await pg.evaluate(()=>{EQ.territory=window.__it;skinSave(EQ);doLoadout()});await pg.waitForTimeout(500);await gp.reload();await gp.waitForTimeout(1500);ok(await gp.evaluate(()=>SKIN.territory)===it,'game wears the server loadout');
// multiplayer: account loadout used, reward paid
const other=await (await b.newContext()).newPage();await other.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));await other.addInitScript(()=>{try{localStorage.setItem('mf_tut_done','1');localStorage.setItem('mf_equip',JSON.stringify({territory:'gold'}));localStorage.setItem('mf_owned',JSON.stringify({territory:['gold']}))}catch(_){}});
await gp.goto(U+'/game?room=acct1');await other.goto(U+'/game?room=acct1');await gp.waitForTimeout(2000);await gp.click('#mpGo');await gp.waitForTimeout(5000);
const emit=(p,c)=>p.evaluate(c=>new Promise(r=>MP.sock.emit('c',c,r)),c);
const sp=await gp.evaluate(()=>{const o=[];for(let t=0;t<90000&&o.length<2;t++){const i=Math.floor(Math.random()*W*H);if(owner[i]===NEUTRAL&&!coastal(i)&&(!o.length||Math.hypot(o[0]%W-i%W,(o[0]/W|0)-(i/W|0))>60))o.push(i)}return o});
await emit(gp,{t:'spawn',i:sp[0]});await emit(other,{t:'spawn',i:sp[1]});await gp.waitForTimeout(2000);
ok(await other.evaluate(()=>JSON.stringify(MP.skins[mpSw(0)]&&MP.skins[mpSw(0)].territory))===JSON.stringify(it),'other player sees the skin my account owns');
ok(await gp.evaluate(()=>{const s=MP.skins[mpSw(1)];return !s||s.territory==='classic'}),'faked skin on the other browser is not shown to me');
for(let r=0;r<20&&!(await gp.evaluate(()=>g.over));r++){await emit(gp,{t:'atk',o:255,f:.5});await gp.waitForTimeout(2500)}
await gp.waitForTimeout(1500);const mrw=await gp.evaluate(()=>document.getElementById('endRw')&&document.getElementById('endRw').textContent);ok(/season XP/.test(mrw||''),'multiplayer reward shown: '+mrw);
const me3=await api('/me');ok(+me3.state.mf_xp>+me2.state.mf_xp,'multiplayer XP saved on server');
// offline: the static site with no server keeps working on the device
const off=await (await b.newContext()).newPage();off.on('pageerror',e=>errs.push('offline '+e.message));await off.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));await off.goto('http://127.0.0.1:4173/hideout');await off.waitForTimeout(1500);
ok(await off.evaluate(()=>!MF_SYNC.on&&/Offline/.test(document.querySelector('.sample').textContent)),'no server: offline banner');await off.click('#topup');await off.waitForTimeout(300);ok(await off.evaluate(()=>balGet())===1,'offline top-up still works locally');
console.log('PASSED',pass,'FAILED',fail);console.log('errs',errs);await b.close()})();
