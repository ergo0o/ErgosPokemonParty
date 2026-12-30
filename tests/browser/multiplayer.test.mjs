import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {setup,password,adminInvite} from '../fixtures/isolated-party.mjs';
import {onRequest} from '../../functions/api/[[route]].js';
const {chromium}=createRequire(import.meta.url)('playwright');
const site=fileURLToPath(new URL('../../site/',import.meta.url));
const contentTypes={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jp/8AAAAASUVORK5CYII=','base64');
async function localSite(t,x){
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://'+req.headers.host);
   if(url.pathname.startsWith('/api/')){
    const body=[];for await(const chunk of req)body.push(chunk);
    const request=new Request(url,{method:req.method,headers:Object.fromEntries(Object.entries(req.headers).filter(([,v])=>typeof v==='string')),...(['GET','HEAD'].includes(req.method)?{}:{body:Buffer.concat(body)})});
    const answer=await onRequest({request,env:x.env,params:{route:url.pathname.slice(5).split('/')}});
    res.writeHead(answer.status,Object.fromEntries(answer.headers));res.end(Buffer.from(await answer.arrayBuffer()));return;
   }
   const path=resolve(site,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
   if(!path.startsWith(resolve(site)+sep)){res.writeHead(403);res.end();return;}
   // Gameplay works with real modules and data; avoid transferring card artwork
   // repeatedly in four isolated browser tests. No image pixels are asserted.
   if(['.png','.webp','.jpg','.jpeg','.gif'].includes(extname(path))){res.writeHead(200,{'Content-Type':'image/png'});res.end(png);return;}
   const body=await readFile(path);res.writeHead(200,{'Content-Type':contentTypes[extname(path)]||'application/octet-stream'});res.end(body);
  }catch(e){res.writeHead(e.code==='ENOENT'?404:500);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.closeAllConnections();server.close();});
 return 'http://127.0.0.1:'+server.address().port;
}
async function browserPage(browser,t,origin){
 const context=await browser.newContext();t.after(()=>context.close());
 await context.route('https://s3.pokeos.com/**',route=>route.fulfill({status:200,contentType:'image/png',body:png}));
 const page=await context.newPage();page.on('dialog',dialog=>dialog.accept());
 await page.goto(origin,{waitUntil:'domcontentloaded'});return page;
}
async function login(p,name,pass=password){
 await p.locator('#tierLogin [name=username]').fill(name);await p.locator('#tierLogin [name=password]').fill(pass);await p.locator('#tierLogin button').click();
 await p.locator('.menuTile[data-nav=profile]').waitFor();
}
async function multi(p){await p.locator('nav [data-nav=multi]').click();}
const snapshot=p=>p.evaluate(async()=> (await TCGTransport.request('match/current',{account:TCGAccount.name})).match);
async function eventually(fn,predicate,ms=30000){
 const deadline=Date.now()+ms;let value,lastError;
 while(Date.now()<deadline){try{value=await fn();if(predicate(value))return value;}catch(error){lastError=error;}await new Promise(r=>setTimeout(r,250));}
 throw Error('Condition not reached: '+JSON.stringify(value?.phase??value)+' '+(lastError?.message||''));
}
async function refresh(p){await p.evaluate(()=>window.dispatchEvent(new Event('online')));}
async function playAction(p,state,lobbyCode,mode){
 // Use the real browser's authenticated transport and the server-provided
 // legal action; the board is independently verified before and afterwards.
 const payload={lobbyCode,gameId:state.id,revision:state.revision};
 if(mode==='catch'){payload.id=state.players[state.you].hand[0].id;payload.slot=state.board.findIndex(Boolean);}
 else if(mode==='mes'){payload.action=state.legal.find(x=>x.kind==='end')||state.legal[0];}
 else{payload.index=0;payload.sequence=state.sequence;}
 return p.evaluate(async body=>(await TCGTransport.request('match/play',{method:'POST',body,account:TCGAccount.name})).match,payload);
}
const modes=process.env.PARTY_MODE?[process.env.PARTY_MODE]:['catch','mes','tcg','standard-tcg'];
for(const mode of modes)test('real two-player browser lifecycle: '+mode,{timeout:150000},async t=>{
 const x=setup(t);const aa=await x.register('Pikachu'),bb=await x.register('Glurak');await x.call('logout',aa,{});await x.call('logout',bb,{});
 const origin=await localSite(t,x),browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});t.after(()=>browser.close());
 const a=await browserPage(browser,t,origin),b=await browserPage(browser,t,origin),control=await browserPage(browser,t,origin);
 await Promise.all([login(a,'Pikachu'),login(b,'Glurak'),login(control,'Pikachu')]);await Promise.all([multi(a),multi(b)]);
 await a.locator('#lobbyMode').selectOption(mode);await a.locator('#lobbyTimed').selectOption('no');await a.locator('#lobbyCreate').click();await a.locator('#lobbyReady').waitFor({state:'attached'});
 await refresh(b);await b.locator('[data-join]').first().click();await b.locator('[data-cancel]').first().waitFor();
 await refresh(a);await a.locator('[data-accept]').first().click();await a.locator('[data-accept]').waitFor({state:'detached'});await refresh(b);await b.locator('#lobbyReady').waitFor({state:'attached'});
 const lobbyCode=x.sqlite.prepare('SELECT code FROM tcg_lobbies').get().code;
 if(mode!=='catch'){
  for(const p of [a,b]){await p.waitForFunction(()=>document.querySelector('#ownMesDeck')?.options.length>1);await p.locator('#ownMesDeck').selectOption({index:1});await p.waitForFunction(()=>document.querySelector('#lobbyReady')&&!document.querySelector('#lobbyReady').hidden);}
 }
 await a.locator('#lobbyReady').click();await b.locator('#lobbyReady').click();await refresh(a);await a.locator('#lobbyStart').click();
 const coin=await eventually(()=>snapshot(a),s=>s?.phase==='coin');
 await refresh(b);const coinSelector=mode==='catch'||mode==='mes'?'#modal [data-choice=heads]':'[data-mini-coin=heads]';
 await a.locator(coinSelector).click();
 let state=await eventually(()=>snapshot(a),s=>s?.phase==='play'||s?.phase==='startChoice');
 if(mode==='standard-tcg'&&state.phase==='startChoice'){
  const winner=state.turn===0?a:b;await refresh(winner);await winner.locator('[data-mini-first]:visible').first().click({timeout:25000});state=await eventually(()=>snapshot(a),s=>s?.phase==='play');
 }
 assert.equal(state.id,coin.id);
 await refresh(a);await refresh(b);
 const badgeSelector=mode==='catch'?'#arena [data-account-sprite]':mode==='mes'?'.mesPlayer [data-account-sprite]':'.miniPrices [data-account-sprite]';
 for(const p of [a,b]){
  // Both avatars must appear in the actual game board, not only the lobby.
  await p.waitForFunction(selector=>document.querySelectorAll(selector).length>=2,badgeSelector,{timeout:35000});
  const paths=await p.locator(badgeSelector).evaluateAll(imgs=>imgs.map(i=>i.getAttribute('src')));
  assert.ok(paths.some(v=>v.includes('/25.png')));assert.ok(paths.some(v=>v.includes('/6.png')));
 }
 if(mode==='standard-tcg'){
  for(const p of [a,b]){
   assert.equal(await p.locator('.miniArenaPattern').count(),2);
   assert.equal(await p.locator('.miniBoard').getAttribute('data-arena-motion'),'full');
  }
  await a.locator('.miniArenaSettings summary').click();
  await a.locator('[data-arena-colour]').selectOption('neutral');
  await a.locator('.miniArenaSettings [data-arena-motion]').selectOption('calm');
  assert.equal(await a.locator('.miniBoard').getAttribute('data-arena-own-pattern'),'neutral');
  assert.equal(await a.locator('.miniBoard').getAttribute('data-arena-motion'),'calm');
  assert.equal(await b.locator('.miniBoard').getAttribute('data-arena-motion'),'full');
  await a.locator('[data-arena-colour]').selectOption('matchup');
  await a.locator('.miniArenaSettings [data-arena-motion]').selectOption('full');
  await a.locator('.miniArenaSettings summary').click();
 }
 state=await eventually(()=>snapshot(a),s=>s?.serverNow>=s.startAt);
 let actor=state.turn===0?a:b,turn=await snapshot(actor);
 if(mode!=='catch'&&mode!=='mes'&&!turn.decision?.options?.length){actor=actor===a?b:a;turn=await snapshot(actor);}
 assert.ok(mode==='catch'||mode==='mes'||turn.decision?.options?.length);
 const played=await playAction(actor,turn,lobbyCode,mode);assert.ok(played.revision>turn.revision);

 if(mode==='standard-tcg'){
  // Construct a reproducible legal replay in the isolated database only.
  const {newMiniLog}=await import('../../site/src/mini-tcg-replay-core.js');
  const row=x.sqlite.prepare('SELECT state,revision FROM tcg_matches WHERE code=?').get(lobbyCode);
  const stored=JSON.parse(row.state);
  const replay={...stored.replay,first:0,seed:[1,2,3,4],events:[],deckLists:[
   [...Array(20).fill('PAL/61'),...Array(20).fill('TWM/163'),...Array(20).fill('SVE/5')],
   [...Array(20).fill('PAL/61'),...Array(40).fill('SVE/5')]
  ]};
  const game=newMiniLog(replay);
  let found=false;
  for(let i=0;i<200&&game.decision;i++){
   const d=game.decision;
   if(d.prompt==='discard'&&d.source==='TWM/163'){found=true;break;}
   let index=d.options.findIndex(v=>d.prompt==='action'?v.kind==='play'&&v.card==='TWM/163':false);
   if(index<0)index=d.options.findIndex(v=>v.kind==='end'||v.kind==='pass');
   if(index<0)index=0;
   game.dispatch(index);replay.events.push([index,i,false]);
  }
  assert.ok(found,'deterministic Secret Box discard fixture');
  const now=Date.now();
  Object.assign(stored,{replay,phase:'play',timed:true,turn:game.decision.player,startAt:now-1000,endAt:now+120000,actionAt:now+60000,acknowledged:[],motion:[],last:null,score:[0,0]});
  x.sqlite.prepare('UPDATE tcg_matches SET state=?,revision=revision+1 WHERE code=?').run(JSON.stringify(stored),lobbyCode);
  const picker=stored.turn===0?a:b;
  await refresh(picker);
  await picker.locator('.miniDraftSlot').first().waitFor();
  assert.equal(await picker.locator('.miniDraftSlot').count(),3);
  await picker.locator('.miniPoolEligible:enabled:visible').first().click();
  const before=await snapshot(picker);
  await picker.reload({waitUntil:'domcontentloaded'});await picker.locator('.menuTile[data-nav=profile]').waitFor();await multi(picker);
  await picker.locator('.miniDraftSlot').first().waitFor();
  const resumed=await snapshot(picker);
  assert.equal(resumed.sequence,before.sequence);
  assert.equal(await picker.locator('.miniDraftSlot img').count(),0);
  // Expire the action server-side without sleeping for the full timer.
  const pending=x.sqlite.prepare('SELECT state FROM tcg_matches WHERE code=?').get(lobbyCode);
  const expired=JSON.parse(pending.state);expired.actionAt=Date.now()-1;
  x.sqlite.prepare('UPDATE tcg_matches SET state=?,revision=revision+1 WHERE code=?').run(JSON.stringify(expired),lobbyCode);
  const completed=await eventually(()=>snapshot(picker),v=>v.sequence>resumed.sequence);
  assert.notEqual(completed.decision?.source,'TWM/163');
  const final=JSON.parse(x.sqlite.prepare('SELECT state FROM tcg_matches WHERE code=?').get(lobbyCode).state);
  assert.ok(final.replay.events.slice(resumed.sequence).every(e=>e[2]===true));
  // Additional deterministic replay fixtures exercise the other two draft queues.
  for(const kind of ['energy','counter']){
   const deck=kind==='energy'
    ? [...Array(6).fill('PAL/61'),...Array(8).fill('PAL/60'),...Array(8).fill('PAL/58'),...Array(8).fill('SVI/191'),...Array(30).fill('SVE/3')]
    : [...Array(12).fill('ASC/158'),...Array(12).fill('ASC/159'),...Array(12).fill('ASC/160'),...Array(12).fill('SVE/2'),...Array(12).fill('SVE/5')];
   const log={...replay,seed:[1,2,3,4],events:[],deckLists:[deck,[...Array(30).fill('PAL/61'),...Array(30).fill('SVE/5')]]};
   const g=newMiniLog(log);
   let reached=false;
   for(let i=0;i<500&&g.decision;i++){
    const d=g.decision;
    if(kind==='energy'?d.prompt==='searchEnergyAttach'&&d.source==='PAL/60':d.prompt==='spreadCounter'&&d.context?.batchKind==='phantomDive'){reached=true;break;}
    const priorities=d.player===0?(kind==='energy'?['evolve','ability','play','bench','end','pass']:['evolve','bench','attach','attack','end','pass']):['bench','end','pass'];
    let index=-1;
    for(const k of priorities){index=d.options.findIndex(v=>v.kind===k&&(k!=='ability'||v.card==='PAL/60')&&(k!=='attack'||kind!=='counter'||v.attackIndex===1));if(index>=0)break;}
    if(index<0)index=0;
    g.dispatch(index);log.events.push([index,i,false]);
   }
   assert.ok(reached,'deterministic '+kind+' fixture: '+JSON.stringify({turn:g.state.turn,result:g.state.result,players:g.state.players.map(p=>({active:p.active?.stack,bench:p.bench.filter(Boolean).map(u=>u.stack),hand:p.hand})),prompt:g.decision?.prompt}));
   const at=Date.now();
   Object.assign(stored,{replay:log,phase:'play',timed:true,turn:g.decision.player,startAt:at-1000,endAt:at+120000,actionAt:at+60000,acknowledged:[],motion:[],last:null,score:[0,0]});
   x.sqlite.prepare('UPDATE tcg_matches SET state=?,revision=revision+2 WHERE code=?').run(JSON.stringify(stored),lobbyCode);
   const p=stored.turn===0?a:b;
   await refresh(p);
   const rows=p.locator('.miniAllocationRows');
   await rows.waitFor();
   await rows.getByRole('button',{name:kind==='energy'?/Energie hinzufügen/:/Schadensmarke hinzufügen/}).first().click();
   const initial=await snapshot(p);
   await p.reload({waitUntil:'domcontentloaded'});await p.locator('.menuTile[data-nav=profile]').waitFor();await multi(p);
   await rows.waitFor();
   assert.equal((await snapshot(p)).sequence,initial.sequence);
   assert.ok((await rows.locator('output').allTextContents()).every(v=>v==='0'));
   stored.actionAt=Date.now()-1;
   x.sqlite.prepare('UPDATE tcg_matches SET state=?,revision=revision+1 WHERE code=?').run(JSON.stringify(stored),lobbyCode);
   const done=await eventually(()=>snapshot(p),v=>v.sequence>initial.sequence);
   assert.notEqual(done.decision?.prompt,kind==='energy'?'searchEnergyAttach':'spreadCounter');
  }

 }
 // A new browser page with the same cookie resumes the stored game.
 await a.reload({waitUntil:'domcontentloaded'});await a.locator('.menuTile[data-nav=profile]').waitFor();await multi(a);
 await a.waitForFunction(selector=>document.querySelectorAll(selector).length>=2,badgeSelector,{timeout:35000});
 assert.equal((await snapshot(a)).id,coin.id);
 // Revoke only A's session through another real browser's security screen.
 await control.locator('nav [data-nav=profile]').click();await control.locator('#profileSecurity').click();
 const remote=control.locator('#sessionList [data-session-current=false]');await remote.waitFor();assert.equal(await remote.count(),1);
 await control.locator('#sessionPassword').fill(password);await remote.click();await control.locator('#sessionListStatus').filter({hasText:'Sitzung abgemeldet'}).waitFor();
 await refresh(a);await a.locator('#tierLogin').waitFor({timeout:20000});
 assert.equal(await a.evaluate(()=>TCGAccount.online),false);assert.equal((await snapshot(b)).id,coin.id);
 await login(a,'Pikachu');await multi(a);await a.waitForFunction(selector=>document.querySelectorAll(selector).length>=2,badgeSelector,{timeout:35000});
 const after=await snapshot(a);assert.equal(after.id,coin.id);assert.ok(after.revision>=played.revision);
 // End using the actual game controls and verify the immutable archive.
 const exit=mode==='catch'?'#quit':mode==='mes'?'#mesOnlineExit':'[data-mini-leave]';
 // Synchronise the opponent's UI with the latest server revision before
 // clicking. The direct transport action above may have left its UI stale.
 const refreshed=b.waitForResponse(r=>r.url().includes('/api/match/current')&&r.ok());
 await refresh(b);await refreshed;
 await b.locator(exit).click({timeout:20000});
 await eventually(()=>x.sqlite.prepare('SELECT * FROM tcg_match_results WHERE game_id=?').get(coin.id),r=>!!r);
 const result=x.sqlite.prepare('SELECT * FROM tcg_match_results WHERE game_id=?').get(coin.id);assert.equal(result.winner,0);assert.equal(result.end_reason,'forfeit');
});

if(!process.env.PARTY_MODE||process.env.PARTY_MODE==='catch')test('real Area Zero recovery screens issue a single-use code and preserve account', {timeout:90000},async t=>{
 const x=setup(t),admin=await x.register('Ho-Oh',adminInvite),player=await x.register('Pikachu');await x.call('logout',admin,{});await x.call('logout',player,{});
 const origin=await localSite(t,x),browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});t.after(()=>browser.close());
 const a=await browserPage(browser,t,origin),b=await browserPage(browser,t,origin),c=await browserPage(browser,t,origin);
 await Promise.all([login(a,'Ho-Oh'),login(b,'Pikachu')]);await a.locator('nav [data-nav=admin]').click();
 await a.locator('#adminResetForm [name=username]').fill('Pikachu');await a.locator('#adminResetForm [name=currentPassword]').fill(password);await a.locator('#issueReset').click();
 await a.locator('#resetCreated').waitFor();const code=await a.locator('#resetCode').inputValue();assert.match(code,/^PR-[a-f0-9]{32}$/);
 await c.getByText('Passwort vergessen?',{exact:true}).click();const form=c.locator('#partyRecover');
 await form.locator('[name=username]').fill('Pikachu');await form.locator('[name=code]').fill(code);
 const next='browser-recovered-password';await form.locator('[name=newPassword]').fill(next);await form.locator('[name=confirmPassword]').fill(next);await form.locator('button').click();await form.locator('[role=status]').filter({hasText:'Passwort neu gesetzt'}).waitFor();
 await b.reload();await b.locator('#tierLogin').waitFor();assert.equal(await b.evaluate(()=>TCGAccount.online),false);
 await login(c,'Pikachu',next);assert.equal(await c.evaluate(()=>TCGAccount.name),'Pikachu');assert.equal(await a.evaluate(()=>TCGAccount.admin),true);
});

if(!process.env.PARTY_MODE||process.env.PARTY_MODE==='catch')test('historical local training can be selected and started from the actual menu',{timeout:210000},async t=>{
 const x=setup(t),origin=await localSite(t,x),browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});t.after(()=>browser.close());
 const page=await browserPage(browser,t,origin);
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Historical browser error:',e.message);});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/**',route=>route.fulfill({status:200,contentType:'image/png',body:png}));
 await page.locator('[data-nav=guest]').click();
 await page.locator('.menuTile[data-nav=computer]').click();
 await page.locator('.menuTile[data-nav=standard]').click();
 await page.locator('#partyFormat').selectOption('BST-PAF');
 await page.locator('[data-nav=historicalSetup]').click();
 const form=page.locator('.miniPlaySetup');await form.waitFor();
 assert.deepEqual(await form.locator('[name=own] option').evaluateAll(o=>o.map(x=>x.value)),['random','mew-fusion-strike','roaring-moon','miraidon-flaaffy','gardevoir','giratina-lost-zone','charizard-pidgeot','iron-valiant-entei','zoroark-toolbox','chien-pao-baxcalibur','rapid-strike-urshifu-inteleon','lost-box-roaring-moon-kyogre','lost-box-heavy-kyogre','lost-box-sablezard','lost-box-paradox','gholdengo','palkia-ice-rider','lugia-colorless','klawf-electrode','arceus-armarouge','pidgeot-control','regigigas','mew-dte','banette','crimson-mind']);
 await form.locator('[name=own]').selectOption('giratina-lost-zone');
 await form.locator('[name=opponent]').selectOption('mew-fusion-strike');
 await form.locator('[name=difficulty]').selectOption('pro');
 // Reproducible coin and shuffle, while using the real game UI and AI.
 await page.evaluate(()=>{let seed=14,first=true;Math.random=()=>{if(first){first=false;return .1;}return ((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/2**32;};});
 await form.locator('button[type=submit]').click();
 await page.locator('[data-side=heads]').click();
 const first=page.locator('[data-first="0"]'),board=page.locator('.standardTcgField');
 await Promise.race([first.waitFor({timeout:25000}).catch(()=>{}),board.waitFor({timeout:25000}).catch(()=>{})]);
 if(await first.isVisible())await first.click();
 await board.waitFor({timeout:25000});
 assert.match(await page.locator('.miniHeader h1').innerText(),/Historisches TCG/);
 for(let i=0;i<50;i++){
   const starter=page.locator('.miniNotice').filter({hasText:'Wähle dein aktives Basis-Pokémon'});
   if(await starter.isVisible())break;
   const reveal=page.locator('.miniEffectDialog [data-mini-choice]:visible').first();
   if(await reveal.isVisible())await reveal.click();
   else await page.waitForTimeout(500);
 }
 await page.locator('.miniNotice').filter({hasText:'Wähle dein aktives Basis-Pokémon'}).waitFor({timeout:35000});
 // Select a legal basic from the actual opening hand, using the card detail button.
 const card=page.getByRole('button',{name:'Curelei · spielbar',exact:true}).first();
 await card.waitFor();await card.click();
 await page.locator('#modal [data-mini-choice]').filter({hasText:'Als aktives Pokémon aufstellen'}).click();
 await page.locator('.miniYourActive .miniSlotCard').waitFor({timeout:40000});
 // Confirm the setup and let the animated opponent complete its own opening.
 const confirm=page.getByRole('button',{name:'Aufstellung bestätigen'});
 if(await confirm.isVisible())await confirm.click();
 for(let i=0;i<80;i++){
   if(await page.locator('.miniNotice').filter({hasText:'Du bist am Zug.'}).isVisible())break;
   const draw=page.getByRole('button',{name:'Keine Karte ziehen'});
   if(await confirm.isVisible())await confirm.click();
   else if(await draw.isVisible())await draw.click();
   else {const reveal=page.locator('.miniEffectDialog[open] [data-mini-choice]').first();if(await reveal.isVisible())await reveal.click();else await page.waitForTimeout(750);}
   assert.deepEqual(errors,[]);
 }
 await page.locator('.miniNotice').filter({hasText:'Du bist am Zug.'}).waitFor({timeout:30000});
 const portals=page.locator('.miniLostZonePortal');
 assert.equal(await portals.count(),2);
 assert.equal(await page.locator('.miniVstarMarker').count(),2);
 assert.equal(await page.locator('.miniVstarMarker').filter({hasText:'Verfügbar'}).count(),2);
 const activeBox=await page.locator('.miniYourActive .miniSlotCard').boundingBox(),portalBox=await page.locator('[data-lost-zone="0"]').boundingBox();
 assert.ok(portalBox.x>=activeBox.x+activeBox.width-2,'Lost Zone must be right of active Pokémon');
 await page.locator('[data-lost-zone="0"]').click();
 await page.locator('#modal').getByText('Die Lost Zone ist leer.').waitFor();
 await page.locator('#close').click();
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.locator('.miniYourActive [data-inspect]').click();
 await page.locator('#modal').getByRole('button',{name:/Blumenauslese/}).first().click();
 await page.locator('.miniEffectDialog[open] .miniCardPool .miniPoolEligible').first().click();
 await page.locator('.miniEffectDialog[open] [data-draft-confirm]').click();
 const filled=page.locator('[data-lost-zone="0"]');
 await filled.locator('.miniLostZoneCount').filter({hasText:'1'}).waitFor();
 await page.locator('.miniNotice').filter({hasText:'Du bist am Zug.'}).waitFor();
 assert.equal(await filled.locator('.miniLostZoneStack img').count(),1);
 assert.equal(await filled.locator('.miniLostZoneAura').evaluate(el=>getComputedStyle(el).animationName),'miniLostPortal');
 const smallActive=await page.locator('.miniYourActive .miniSlotCard').boundingBox(),smallPortal=await filled.boundingBox();
 assert.ok(smallPortal.x>=smallActive.x+smallActive.width-2);
 assert.ok(smallPortal.x+smallPortal.width<=390,'portal overflows mobile viewport');
 await filled.click();
 assert.equal(await page.locator('#modal .gallery img').count(),1);
 await page.locator('#close').click();
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.getByRole('button',{name:'Zug beenden',exact:true}).click();
 await page.locator('.miniNotice').filter({hasText:'Der Computer ist am Zug.'}).waitFor({timeout:20000});
 // Wait until the computer's visible actions are complete (or the game ends).
 for(let i=0;i<65;i++){
   if(await page.locator('.miniNotice').filter({hasText:/Du bist am Zug|gewinnt|gewonnen/}).isVisible())break;
   const dialog=page.locator('.miniEffectDialog[open] [data-mini-choice]').first();
   if(await dialog.isVisible())await dialog.click();else await page.waitForTimeout(600);
   assert.deepEqual(errors,[]);
 }
 await page.locator('.miniNotice').filter({hasText:/Du bist am Zug|gewinnt|gewonnen/}).waitFor({timeout:20000});
 await page.locator('[data-mini-leave]').click();
 await page.locator('#partyFormat').waitFor();
 assert.equal(await page.locator('#partyFormat').inputValue(),'TEF-DLR');assert.deepEqual(errors,[]);
});

