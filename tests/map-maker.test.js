const {chromium,devices}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const errs=[];let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++}else{fail++;console.log('FAIL',m)}};
const ctx=await b.newContext({viewport:{width:1440,height:950}});await ctx.grantPermissions(['clipboard-read','clipboard-write']);const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(e.message));
await pg.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));
await pg.route('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json',r=>r.fulfill({contentType:'application/json',body:fs.readFileSync('/tmp/claude-0/wa/package/countries-50m.json')}));
await pg.goto('http://127.0.0.1:4173/create');await pg.waitForTimeout(800);
const E=(f,a)=>pg.evaluate(f,a);const st=()=>E(()=>$('#st').textContent);const box=await pg.$('#cv').then(e=>e.boundingBox());
const tile=(x,y)=>[box.x+(x+.5)/240*box.width,box.y+(y+.5)/150*box.height];
const count=v=>E(v=>[...t].filter(x=>x===v).length,v);
// 1 start
ok(await E(()=>[...t].some(v=>v===1)),'starts with land');ok(await E(()=>!!$('#grade b').textContent),'check runs on load');
// 2 blank sea, check flags no land
await pg.click('#ocean');await pg.waitForTimeout(250);ok(await count(0)===36000,'blank sea is all water');ok(await E(()=>$('#grade').classList.contains('no')),'no-land map fails check');
// 3 brush stroke paints a line
await pg.mouse.move(...tile(40,75));await pg.mouse.down();for(let x=40;x<=200;x+=4)await pg.mouse.move(...tile(x,75));await pg.mouse.up();
const g1=await count(1);ok(g1>160*10,'brush stroke paints a continuous line ('+g1+')');
// 4 undo/redo
await pg.keyboard.press('Control+z');ok(await count(1)===0,'undo removes stroke');await pg.keyboard.press('Control+Shift+z');ok(await count(1)===g1,'redo restores stroke');
// 5 fill water with grass then undo
await pg.keyboard.press('f');await pg.keyboard.press('1');await pg.mouse.click(...tile(5,5));ok(await count(1)===36000,'fill floods the sea with grass ('+await count(1)+')');await pg.keyboard.press('Control+z');ok(await count(1)===g1,'fill undoes');
// 6 mirror four-way
await pg.click('#ocean');await pg.keyboard.press('b');await pg.selectOption('#mirror','4');await pg.mouse.click(...tile(30,30));
ok(await E(()=>t[30*240+30]===1&&t[30*240+209]===1&&t[119*240+30]===1&&t[119*240+209]===1),'four-way mirror paints all corners');
await pg.selectOption('#mirror','r');await pg.click('#ocean');await pg.mouse.click(...tile(50,40));ok(await E(()=>t[40*240+50]===1&&t[109*240+189]===1&&t[40*240+189]===0),'rotate mirror paints the opposite point only');await pg.selectOption('#mirror','0');
// 7 pick terrain with space
await pg.click('#gen');await pg.waitForTimeout(200);const mt=await E(()=>{for(let i=0;i<t.length;i++)if(t[i]===3)return[i%240,(i/240)|0];return null});
if(mt){await pg.keyboard.down('Space');await pg.mouse.click(...tile(mt[0],mt[1]));await pg.keyboard.up('Space');ok(await E(()=>tool==='3'),'space-click picks up mountain')}
// 8 nations: add by click, drag, remove by right-click, delete key
await pg.click('.steps [data-step="2"]');ok(await E(()=>mode==='pin'),'step 2 switches to nation tool');
const land=await E(()=>{const o=[];for(let y=20;y<130;y+=6)for(let x=20;x<220;x+=6){const i=y*240+x;if(t[i]===1)o.push([x,y])}return o});
await pg.mouse.click(...tile(...land[0]));await pg.mouse.click(...tile(...land[Math.floor(land.length/2)]));ok(await E(()=>pins.length)===2,'two nations added');
const p0=await E(()=>[pins[0].x,pins[0].y]),dest=land.find(([x,y])=>Math.hypot(x-p0[0],y-p0[1])>20);
await pg.mouse.move(...tile(p0[0],p0[1]-2));await pg.mouse.down();await pg.mouse.move(...tile(dest[0],dest[1]),{steps:8});await pg.mouse.up();
ok(await E(d=>pins[0].x===d[0]&&pins[0].y===d[1],dest),'drag moves a nation');
await pg.mouse.click(...tile(dest[0],dest[1]-2),{button:'right'});ok(await E(()=>pins.length)===1,'right-click removes a nation');
await pg.keyboard.press('Control+z');ok(await E(()=>pins.length)===2,'undo brings the nation back');
await pg.mouse.click(...tile(5,2));const wt=await E(()=>t[2*240+5]);if(wt===0)ok(/start on land/.test(await st()),'nation refused on water');
// 9 spread evenly, fairness
await pg.fill('#spreadN','10');await pg.click('#spread');ok(await E(()=>pins.length)===10,'spread places 10');
const minD=await E(()=>{let m=1e9;for(let a=0;a<pins.length;a++)for(let b2=a+1;b2<pins.length;b2++)m=Math.min(m,Math.hypot(pins[a].x-pins[b2].x,pins[a].y-pins[b2].y));return m});ok(minD>=12,'spread keeps nations apart ('+minD.toFixed(1)+')');
ok(await E(()=>runChecks().R.some(r=>r.title==='AI nations evenly spread')),'spread passes the evenness check: '+await E(()=>JSON.stringify(runChecks().R.filter(r=>/AI nations/.test(r.title)).map(r=>r.why))));
// unfair: cram all into one corner
await E(()=>{const L=[];for(let y=0;y<150;y++)for(let x=0;x<240;x++)if(t[y*240+x]===1)L.push([x,y]);pins=[{name:'Big',x:L[(L.length/2)|0][0],y:L[(L.length/2)|0][1]}];for(let k=0;k<4;k++){const q=L[k*3];pins.push({name:'Tiny'+k,x:q[0],y:q[1]})}renderPins();runChecks()});
ok(await E(()=>runChecks().R.some(r=>/Uneven AI nations|too close/i.test(r.title))),'crowded starts are flagged');
await pg.click('#spread');
// 10 rename a nation via list; name stripped of html
await pg.fill('#pins .pinrow:first-child input','<b>Rome</b>');ok(await E(()=>pins[0].name)==='bRome/b','nation name stripped of HTML');
// 11 delete key removes selected
await pg.click('#pins .pinrow:nth-child(2) input');await E(()=>{document.activeElement.blur();selPin=1});await pg.keyboard.press('Delete');ok(await E(()=>pins.length)===9,'Delete removes selected nation');
// 12 details, save to library, reload restores
await pg.click('.steps [data-step="3"]');await pg.fill('#nm','Test Front');await pg.fill('#au','Tester');await pg.fill('#ds','A test map');await pg.selectOption('#sz','20');
await pg.click('#save');ok(/Saved/.test(await st()),'save says saved');ok(await E(()=>libLoad().length)===1,'library has the map');
const sig=await E(()=>pack());await pg.reload();await pg.waitForTimeout(700);ok(await E(()=>pack())===sig,'reload reopens the same map exactly');ok(await E(()=>$('#nm').value)==='Test Front','name restored');
// 13 library: copy, open, delete
await pg.click('#libBtn');await pg.waitForTimeout(200);ok(await E(()=>$$('#lg .mc').length)===1,'library shows 1');await pg.click('#lg .mc .ma button:nth-child(2)');ok(await E(()=>$$('#lg .mc').length)===2,'copy adds a map');
await pg.click('#lg .mc:first-child .ma button:nth-child(3)');await pg.click('#lg .mc:first-child .ma button:nth-child(3)');ok(await E(()=>$$('#lg .mc').length)===1,'delete needs two clicks and works');
await pg.click('#newMap');await pg.waitForTimeout(200);ok(await E(()=>$('#nm').value)==='Untitled Front'&&await E(()=>pins.length)===0,'new map resets');
await pg.click('#libBtn');await pg.click('#lg .mc .ma button:nth-child(1)');await pg.waitForTimeout(200);ok(await E(()=>$('#nm').value)==='Test Front','open from library');
// 14 export/import round trip, bad file rejected
await pg.click('.steps [data-step="3"]');await pg.click('#export');const clip=await E(()=>navigator.clipboard.readText());ok(clip===await E(()=>pack()),'copy map file = current map');
fs.writeFileSync('/tmp/claude-0/t/mapfile.json',clip);fs.writeFileSync('/tmp/claude-0/t/bad.json','{"format":"moneyfront-map-1","w":240,"h":150,"data":"1z"}');
await E(()=>{t.fill(0);changed()});await pg.setInputFiles('#importFile','/tmp/claude-0/t/mapfile.json');await pg.waitForTimeout(400);ok(await E(()=>pack())===clip,'load map file restores it');
await pg.setInputFiles('#importFile','/tmp/claude-0/t/bad.json');await pg.waitForTimeout(400);ok(/isn.t a map file/.test(await st()),'damaged file is refused');ok(await E(()=>pack())===clip,'map untouched after bad file');
// 15 submit needs a name and no red
await E(()=>{$('#nm').value='Untitled Front'});await pg.click('#submit');ok(/name/.test(await st()),'submit asks for a name: '+await st()+' | '+await E(()=>JSON.stringify(runChecks().R.filter(r=>r.lv!=='ok').map(r=>r.title))));
await pg.fill('#nm','Test Front');await pg.click('#submit');ok(/Submissions open/.test(await st()),'submit saves and explains');
// 16 PNG import colour and grayscale
await pg.click('.steps [data-step="1"]');await pg.setInputFiles('#file','/tmp/claude-0/t/testmap.png');await pg.waitForTimeout(600);
ok(await E(()=>[...t].filter(v=>v===1).length>8000&&[...t].filter(v=>v===3).length>100&&[...t].filter(v=>v===4).length>500&&[...t].filter(v=>v===2).length>20),'colour image: grass, mountain, snow and void read ('+await E(()=>[0,1,2,3,4].map(v=>[...t].filter(x=>x===v).length).join('/'))+')');
await pg.click('#imode [data-v="height"]');await pg.waitForTimeout(400);ok(await E(()=>!$('#hctl').hidden),'grayscale shows water level');
// 17 real world: region, country, frame move
await pg.selectOption('#rg','9');await pg.waitForTimeout(2500);const uk=await E(()=>({land:[...t].filter(v=>v>=1&&v<=3).length,pins:pins.map(p=>p.name),name:$('#nm').value}));
ok(uk.land>3000,'British Isles has land ('+uk.land+')');ok(uk.pins.includes('United Kingdom')&&uk.pins.includes('Ireland'),'British Isles nations: '+uk.pins.join(', '));
await pg.fill('#cq','Japan');await pg.press('#cq','Enter');await pg.waitForTimeout(1200);ok(await E(()=>pins.some(p=>p.name==='Japan')),'Japan found: '+await st());
const before=await E(()=>pack());await pg.click('.frm [data-m="o"]');await pg.waitForTimeout(800);ok(await E(()=>pack())!==before,'zoom out redraws');
await pg.selectOption('#rg','0');await pg.waitForTimeout(2500);const world=await E(()=>({land:[...t].filter(v=>v>=1&&v<=3).length,ice:[...t].filter(v=>v===2).length,pins:pins.length}));ok(world.land>6000&&world.ice>200&&world.pins>=25,'world map: '+JSON.stringify(world));
await pg.screenshot({path:'/tmp/claude-0/t/maker-world.png'});
// 18 play test opens game with the map and named nations
await pg.click('.steps [data-step="3"]');await pg.fill('#nm','World Test');await pg.click('#play');await pg.waitForURL(/game\?map=custom/);await pg.waitForTimeout(1500);
ok(await pg.evaluate(()=>curMap&&curMap.name)==='World Test','game opened the map');await pg.evaluate(()=>{let c=-1;for(let i=0;i<owner.length;i+=13)if(owner[i]===NEUTRAL){c=i;break}placeStart(c)});await pg.waitForTimeout(500);
const named=await pg.evaluate(()=>P.filter(p=>p.grey&&p.placed).map(p=>p.name));ok(named.includes('China')||named.includes('Brazil')||named.includes('Canada'),'country names used in match: '+named.slice(0,6).join(', '));
// 19 earnings estimate
await pg.goto('http://127.0.0.1:4173/create');await pg.waitForTimeout(600);await pg.click('.steps [data-step="3"]');ok(/SOL a month/.test(await E(()=>$('#eout').textContent)),'estimate shows');
await pg.screenshot({path:'/tmp/claude-0/t/maker-step3.png'});
// 20 mobile
const m=await b.newContext({...devices['iPhone 12']});const mp=await m.newPage();mp.on('pageerror',e=>errs.push('mobile: '+e.message));await mp.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));await mp.goto('http://127.0.0.1:4173/create');await mp.waitForTimeout(700);
ok(await mp.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=0,'no sideways scroll on phone');const mb=await mp.$('#cv').then(e=>e.boundingBox());ok(mb.y<500,'map is near the top on phone ('+Math.round(mb.y)+')');await mp.screenshot({path:'/tmp/claude-0/t/maker-phone.png'});
console.log('PASSED',pass,'FAILED',fail);console.log('errs',errs);await b.close()})();
