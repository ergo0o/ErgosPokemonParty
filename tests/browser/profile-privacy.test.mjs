import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {pokemonAccountName} from '../../site/src/pokemon-account-names.js';
import {STANDARD_TCG_DECKS} from '../../site/src/standard-tcg-decks.js';
const {chromium}=createRequire(import.meta.url)('playwright');
const profileKey='tcg-v21-profiles',prefix='party-profile-recovery:v2:';
const scriptNames=['party-transport.js','accounts.js','progress.js','swiss-ui.js','menu.js'];
const files=new Map([...scriptNames,'pokemon-account-names.js','historical-deck-library.js','historical-training.js','bst-par-decks.js','bst-paf-engine-cards.js','mini-tcg-catalog.js','card-display-de.js','standard-tcg-library.js','standard-tcg-decks.js'].map(n=>['/'+n,readFileSync(new URL('../../site/src/'+n,import.meta.url),'utf8')]));
// Real production account, transport and menu scripts, with a minimal isolated page
// shell and a deterministic HTTP API. No production credentials or gameplay assets.
const html=`<!doctype html><meta charset="utf-8"><main id="home"><div class="hero"><select id="account"></select></div></main><main id="arena" hidden></main><dialog id="modal"><div id="modalContent"></div></dialog><script>
const $=id=>document.getElementById(id),path=()=>'/blank',data={pokemon:['MEG001','SSP057','TWM130'].map(id=>({id,image:'blank'}))};
const MESEngine={deckNames:{}},read=()=>JSON.parse(TCGStore.getItem('tcg-v21-profiles')||'{}'),info=html=>{const d=$('modalContent');d.innerHTML=html;if(!$('modal').open)$('modal').showModal();return d};
</script>${scriptNames.map(n=>'<script src="/'+n+'"></script>').join('')}`;
async function fixture(t){
 const sessions=new Map(),profiles=new Map(),receipts=new Map(),invitations=new Map(),passwords=new Map();let writes=0;
 const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),path=url.pathname;const json=(status,body,headers={})=>{res.writeHead(status,{'content-type':'application/json',...headers});res.end(JSON.stringify(body));};
  if(['/src/style.css','/src/historical-zone.css','/src/brand.css','/src/ergos-pixel.woff'].includes(path)){res.writeHead(200,{'content-type':path.endsWith('.woff')?'font/woff':'text/css'});res.end(readFileSync(new URL('../../site'+path,import.meta.url)));return;}
  if(files.has(path)){res.writeHead(200,{'content-type':'application/javascript; charset=utf-8'});res.end(files.get(path));return;}
  if(path==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(url.searchParams.has('retro')?html.replace('<main id="home">','<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/src/style.css"><link rel="stylesheet" href="/src/historical-zone.css"><link rel="stylesheet" href="/src/brand.css?v=2"><main id="home">'):html);return;}
  if(path==='/api/access')return json(200,{locked:false});
  if(path==='/api/registration/pokemon-name'){const x=pokemonAccountName(url.searchParams.get('name'));return json(200,x?{valid:true,name:x.name,german:x.de,english:x.en,available:x.id!==6}:{valid:false});}
  const token=req.headers.cookie?.match(/testsession=([^;]+)/)?.[1],name=sessions.get(token);
  let body={};if(req.method==='POST'||req.method==='PUT'){let raw='';for await(const c of req)raw+=c;body=JSON.parse(raw);}
  const state=n=>profiles.get(n)||{revision:0,values:{},adminRevision:0};
  const result=n=>({identity:{username:n,role:n==='Ho-Oh'?'admin':'player'},...state(n)});
  if(path==='/api/login'||path==='/api/register'){if(path==='/api/register'){const x=pokemonAccountName(body.username);if(!x||x.id===6)return json(409,{error:'Name bereits vergeben'});body.username=x.name;passwords.set(body.username,body.password);}else if(passwords.has(body.username)&&passwords.get(body.username)!==body.password)return json(401,{error:'Anmeldung fehlgeschlagen'});sessions.delete(token);const next=randomUUID();sessions.set(next,body.username);return json(200,result(body.username),{'set-cookie':'testsession='+next+'; Path=/; HttpOnly; SameSite=Lax'});}
  if(!name||req.headers['x-party-account']&&decodeURIComponent(req.headers['x-party-account'])!==name)return json(401,{error:'Sitzung abgelaufen'});
  if(path.startsWith('/api/security/')){
   if(body.currentPassword!==(passwords.get(name)||'test-password'))return json(403,{error:'Aktuelles Passwort ist falsch.'});
   if(path.endsWith('/password'))passwords.set(name,body.newPassword);
   for(const [key,user] of sessions)if(user===name)sessions.delete(key);
   return json(200,{ok:true,reauthenticate:true});
  }
  if(path==='/api/results/recent')return json(200,{results:[{player0_name:'Pikachu',player1_name:'Glurak',winner:0,ended_at:Date.now(),end_reason:'goal',game_id:'archived',mode:'catch',variant:'short',score0:4,score1:2,duration_ms:1000,has_replay:false}],nextCursor:null});
  if(path==='/api/tournaments/current')return json(200,{tournament:{id:'test-tournament',name:'Test-Turnier',createdAt:Date.now(),serverNow:Date.now(),mode:'catch',variant:'short',status:'finished',members:2,round:1,rounds:1,standings:[{rank:1,name:'Pikachu',points:3,wins:1,draws:0,losses:0,byes:0},{rank:2,name:'Charizard',points:0,wins:0,draws:0,losses:1,byes:0}],results:[{round:1,first:'Pikachu',second:'Charizard',outcome:'a'}],viewer:{joined:true}}});
  if(path.startsWith('/api/admin/')){
   if(name!=='Ho-Oh')return json(403,{error:'Kein Adminzugriff'});
   if(path==='/api/admin/access')return json(200,{locked:false,revision:0});
   if(path==='/api/admin/pause')return json(200,{paused:false,revision:0});
   if(path==='/api/admin/accounts')return json(200,{accounts:[]});
   if(path==='/api/admin/invitations'&&req.method==='GET')return json(200,{invitations:[...invitations.values()],now:Date.now()});
   if(path==='/api/admin/invitations'&&req.method==='POST'){const invitation={id:randomUUID(),label:body.label,expiresAt:body.expiresAt,maxUses:body.maxUses,uses:0,createdAt:Date.now(),disabledAt:null};invitations.set(invitation.id,invitation);return json(201,{invitation,code:'EP-'+randomUUID().replaceAll('-','')});}
   if(path==='/api/admin/invitations/disable'&&req.method==='POST'){const item=invitations.get(body.id);if(!item||body.confirm!==true)return json(400,{error:'Ungültig'});item.disabledAt=Date.now();return json(200,{ok:true});}
  }
  if(path==='/api/logout'){sessions.delete(token);return json(200,{ok:true},{'set-cookie':'testsession=; Max-Age=0; Path=/'});}
  if(path==='/api/profile'&&req.method==='GET')return json(200,result(name));
  if(path==='/api/profile'&&req.method==='PUT'){
   const old=state(name);const saved=receipts.get(name+':'+body.saveId);if(saved)return json(200,{...saved,currentRevision:old.revision});
   if(body.username!==name||body.revision!==old.revision)return json(409,{error:'Revision geändert'});
   const current={revision:old.revision+1,values:body.values,lastSaveId:body.saveId,adminRevision:body.recovery?old.revision+1:old.adminRevision};profiles.set(name,current);receipts.set(name+':'+body.saveId,{revision:current.revision,adminRevision:current.adminRevision});writes++;return json(200,{revision:current.revision,adminRevision:current.adminRevision});
  }
  res.writeHead(404);res.end();
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;t.after(async()=>{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));});
 browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}),args:['--no-sandbox']});
 const origin='http://127.0.0.1:'+server.address().port;
 async function page(options={}){const context=await browser.newContext(options);const p=await context.newPage();p.on('dialog',d=>d.accept());return {context,p};}
 async function login(p,name){await p.goto(origin);await p.locator('#tierLogin input[name=username]').fill(name);await p.locator('#tierLogin input[name=password]').fill('test-password');await p.locator('#tierLogin button').click();await p.locator('.menuTile[data-nav=profile]').waitFor();}
 async function recovery(p){await p.locator('.menuTile[data-nav=profile]').click();await p.locator('#profileRecovery').click();await p.locator('#recoveryList').waitFor();}
 return {browser,origin,page,login,recovery,profiles,invitations,get writes(){return writes}};
}
const draft=(p,n)=>p.evaluate(([key,n])=>TCGStore.setItem(key,JSON.stringify({[TCGAccount.name]:{wins:n}})),[profileKey,n]);
test('browser restart recovery; corrupted and foreign drafts are isolated in actual menu',async t=>{
 const f=await fixture(t),a=await f.page();await f.login(a.p,'Alice');
 await a.context.setOffline(true);await draft(a.p,1);assert.equal(await a.p.evaluate(()=>TCGAccount.flush()),false);
 const aliceBad=prefix+'Alice:'+randomUUID(),bobBad=prefix+'Bob:'+randomUUID();
 await a.p.evaluate(([a,b])=>{localStorage.setItem(a,'broken');localStorage.setItem(b,'foreign');},[aliceBad,bobBad]);
 const saved=await a.context.storageState();await a.context.close();
 const b=await f.page({storageState:saved});await b.p.goto(f.origin);await b.p.locator('.menuTile[data-nav=profile]').waitFor();await f.recovery(b.p);
 assert.equal(await b.p.locator('#recoveryList > div').count(),2);
 const corrupt=b.p.locator('#recoveryList > div').filter({hasText:'Beschädigter'});assert.equal(await corrupt.getByRole('button',{name:'Prüfen und wiederherstellen'}).isDisabled(),true);
 await corrupt.getByRole('button',{name:'Entfernen'}).click();assert.equal(await b.p.locator('#recoveryList > div').count(),1);
 await b.p.getByRole('button',{name:'Prüfen und wiederherstellen'}).click();await b.p.getByText('Entwurf erfolgreich geprüft und gespeichert.').waitFor();
 assert.equal(f.writes,1);assert.equal(JSON.parse(f.profiles.get('Alice').values[profileKey]).Alice.wins,1);
 assert.equal(await b.p.evaluate(k=>localStorage.getItem(k),bobBad),'foreign');assert.equal(await b.p.evaluate(k=>localStorage.getItem(k),aliceBad),null);
 await b.context.close();
});
test('quota failure exposes real download and preserves current data until reconnect',async t=>{
 const f=await fixture(t),a=await f.page({acceptDownloads:true});await f.login(a.p,'Alice');
 await a.p.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('party-profile-'))throw new DOMException('Full','QuotaExceededError');return set.call(this,k,v);};});
 await a.context.setOffline(true);await draft(a.p,2);assert.equal(await a.p.evaluate(()=>TCGAccount.flush()),false);
 assert.equal(await a.p.evaluate(()=>TCGAccount.storageWarning),true);await f.recovery(a.p);
 const downloadEvent=a.p.waitForEvent('download');await a.p.locator('#recoveryExport').click();const download=await downloadEvent;assert.equal(download.suggestedFilename(),'party-profil-entwurf.json');const raw=JSON.parse(readFileSync(await download.path(),'utf8'));assert.equal(JSON.parse(raw.values[profileKey]).Alice.wins,2);
 await a.context.setOffline(false);await a.p.evaluate(()=>TCGAccount.flush());assert.equal(JSON.parse(f.profiles.get('Alice').values[profileKey]).Alice.wins,2);
 await a.context.close();
});
test('two independent browser contexts merge same-account changes and logout is device-scoped',async t=>{
 const f=await fixture(t),a=await f.page(),b=await f.page();await Promise.all([f.login(a.p,'Alice'),f.login(b.p,'Alice')]);
 await Promise.all([draft(a.p,1),draft(b.p,1)]);assert.equal(await a.p.evaluate(()=>TCGAccount.flush()),true);assert.equal(await b.p.evaluate(()=>TCGAccount.flush()),true);
 assert.equal(JSON.parse(f.profiles.get('Alice').values[profileKey]).Alice.wins,2);
 await a.p.getByRole('button',{name:'Abmelden',exact:true}).click();await a.p.locator('#tierLogin').waitFor();
 await b.p.reload();await b.p.locator('.menuTile[data-nav=profile]').waitFor();assert.equal(await b.p.evaluate(()=>TCGAccount.name),'Alice');
 assert.equal(await b.p.evaluate(k=>JSON.parse(TCGStore.getItem(k)).Alice.wins,profileKey),2);await a.context.close();await b.context.close();
});
test('blocked localStorage getter leaves login and authenticated writes functional',async t=>{
 const f=await fixture(t),a=await f.page();await a.context.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError');}}));
 await f.login(a.p,'Alice');await draft(a.p,1);assert.equal(await a.p.evaluate(()=>TCGAccount.flush()),true);assert.equal(f.writes,1);await a.context.close();
});

test('Ho-Oh can create, view once, refresh and deactivate invitation codes in the real admin menu',async t=>{
 const f=await fixture(t),a=await f.page();await f.login(a.p,'Ho-Oh');
 const sprite=a.p.locator('.menuTop img[data-account-sprite]');await sprite.waitFor({state:'attached'});assert.match(await sprite.getAttribute('src'),/home\/250\.png/);assert.equal(await sprite.getAttribute('referrerpolicy'),'no-referrer');
 await a.p.getByRole('button',{name:'Area Zero',exact:true}).click();
 await a.p.getByText('Noch keine verwalteten Einladungen.').waitFor();
 await a.p.locator('#inviteForm input[name=label]').fill('Friends');
 await a.p.locator('#inviteForm input[name=limit]').fill('3');
 await a.p.getByRole('button',{name:'Einladung erstellen',exact:true}).click();
 await a.p.locator('#inviteCreated').waitFor();
 const code=await a.p.locator('#inviteCode').inputValue();assert.match(code,/^EP-[a-f0-9]{32}$/);
 await a.p.locator('#inviteList').getByText('Aktiv · 0 / 3 verwendet',{exact:false}).waitFor();
 const invitation=[...f.invitations.values()][0];assert.equal(invitation.maxUses,3);assert.ok(invitation.expiresAt>Date.now());
 await a.p.reload();await a.p.locator('nav button[data-nav=admin]').click();
 await a.p.locator('#inviteList').getByText('Friends').waitFor();assert.equal(await a.p.locator('#inviteCreated').isVisible(),false);
 assert.equal((await a.p.locator('#inviteList').innerText()).includes(code),false);
 await a.p.locator('#inviteList').getByRole('button',{name:'Deaktivieren',exact:true}).click();
 await a.p.locator('#inviteList').getByText('Deaktiviert',{exact:false}).waitFor();assert.ok(invitation.disabledAt);
 const b=await f.page();await f.login(b.p,'Alice');assert.equal(await b.p.locator('nav button[data-nav=admin]').count(),0);
 await a.context.close();await b.context.close();
});

test('registration suggests German and English names, reports reserved species, and supports Unicode account headers',async t=>{
 const f=await fixture(t),a=await f.page();await a.p.goto(f.origin);
 await a.p.getByText('Konto erstellen',{exact:true}).click();
 const form=a.p.locator('#partyRegister'),name=form.locator('input[name=username]');
 await a.p.locator('#pokemonNames option[value=Charizard]').waitFor({state:'attached'});
 assert.equal(await a.p.locator('#pokemonNames option[value=Glurak]').count(),1);
 await name.fill('Charizard');await name.blur();await a.p.locator('#pokemonNameStatus').filter({hasText:'bereits vergeben'}).waitFor();
 await name.fill('Nidoran♀');await name.blur();await a.p.locator('#pokemonNameStatus').filter({hasText:'verfügbar'}).waitFor();
 const preview=a.p.locator('#pokemonNamePreview img[data-account-sprite]');await preview.waitFor({state:'attached'});assert.match(await preview.getAttribute('src'),/home\/29\.png/);
 await form.locator('input[name=password]').fill('long-test-password');await form.locator('input[name=invite]').fill('generated-test-invite');
 await form.getByRole('button',{name:'Registrieren',exact:true}).click();await a.p.locator('.menuTile[data-nav=profile]').waitFor();
 assert.equal(await a.p.evaluate(()=>TCGAccount.name),'Nidoran♀');await draft(a.p,1);assert.equal(await a.p.evaluate(()=>TCGAccount.flush()),true);
 assert.equal(JSON.parse(f.profiles.get('Nidoran♀').values[profileKey])['Nidoran♀'].wins,1);await a.context.close();
});

test('real avatar rendering covers delayed labels, tournament standings, archived rounds and match archive',async t=>{
 const f=await fixture(t),a=await f.page();await f.login(a.p,'Pikachu');
 await a.p.evaluate(()=>{const div=document.createElement('div');div.id='dynamicAvatars';document.body.append(div);div.innerHTML=partyAccountBadge('Glurak')+partyAccountBadge('Charizard')+partyAccountBadge('Computer')+partyAccountBadge('<img src=x onerror=alert(1)>');});
 const avatars=a.p.locator('#dynamicAvatars img[data-account-sprite]');await avatars.first().waitFor({state:'attached'});assert.equal(await avatars.count(),2);
 assert.equal(await avatars.nth(0).getAttribute('src'),await avatars.nth(1).getAttribute('src'));assert.match(await avatars.first().getAttribute('src'),/home\/6\.png/);
 assert.equal(await a.p.locator('#dynamicAvatars img:not([data-account-sprite])').count(),0);
 await a.p.evaluate(()=>openMatchArchive());
 const archived=a.p.locator('#matchArchiveList img[data-account-sprite]');await archived.first().waitFor({state:'attached'});assert.equal(await archived.count(),2);
 await a.p.evaluate(()=>{document.getElementById('modal').close();const node=document.createElement('div');node.id='testTournament';document.body.append(node);TCGTournament.open(node);});
 const ranking=a.p.locator('#testTournament .tournamentTable img[data-account-sprite]');await ranking.first().waitFor({state:'attached'});assert.equal(await ranking.count(),2);
 assert.match(await ranking.nth(1).getAttribute('src'),/home\/6\.png/);assert.ok(await a.p.locator('#testTournament .studioRow img[data-account-sprite]').count()>=2);
 await a.context.close();
});

test('security menu saves pending changes, validates confirmation and revokes a second device',async t=>{
 const f=await fixture(t),a=await f.page(),b=await f.page();await f.login(a.p,'Pikachu');await f.login(b.p,'Pikachu');
 await draft(a.p,9);await a.p.locator('.menuTile[data-nav=profile]').click();await a.p.locator('#profileSecurity').click();
 const form=a.p.locator('#securityChange');
 await form.locator('[name=currentPassword]').fill('wrong');
 await form.locator('[name=newPassword]').fill('new-browser-password');await form.locator('[name=confirmPassword]').fill('new-browser-password');await form.locator('button').click();
 await a.p.locator('#securityStatus').filter({hasText:'falsch'}).waitFor();
 assert.equal(await a.p.evaluate(()=>TCGAccount.online),true);
 await form.locator('[name=currentPassword]').fill('test-password');await form.locator('[name=newPassword]').fill('new-browser-password');await form.locator('[name=confirmPassword]').fill('new-browser-password');await form.locator('button').click();
 await a.p.locator('#tierLogin').waitFor();assert.match(await a.p.locator('#loginStatus').innerText(),/Passwort geändert/);
 assert.equal(JSON.parse(f.profiles.get('Pikachu').values[profileKey]).Pikachu.wins,9);
 await b.p.reload();await b.p.locator('#tierLogin').waitFor();
 await a.p.locator('#tierLogin input[name=username]').fill('Pikachu');await a.p.locator('#tierLogin input[name=password]').fill('new-browser-password');await a.p.locator('#tierLogin button').click();
 await a.p.locator('.menuTile[data-nav=profile]').waitFor();await a.p.locator('.menuTile[data-nav=profile]').click();await a.p.locator('#profileSecurity').click();
 await a.p.locator('#securityRevoke [name=currentPassword]').fill('new-browser-password');await a.p.locator('#securityRevoke button').click();await a.p.locator('#tierLogin').waitFor();assert.match(await a.p.locator('#loginStatus').innerText(),/Alle Geräte/);
 await a.context.close();await b.context.close();
});

// Render the real online menu with the shared style and locally served typeface.
test('online login and menu keep retro chrome readable on mobile and desktop',async t=>{
 const f=await fixture(t);
 for(const viewport of [{width:390,height:844},{width:1280,height:900}]){
  const {context,p}=await f.page({viewport});
  await p.goto(f.origin+'/?retro');
  await p.locator('#tierLogin input[name=username]').fill('Pikachu');
  await p.locator('#tierLogin input[name=password]').fill('test-password');
  await p.locator('#tierLogin button').click();
  await p.locator('.menuTile[data-nav=profile]').waitFor();
  const style=await p.evaluate(async()=>{await document.fonts.ready;const h=document.querySelector('.newMenu h1'),tile=document.querySelector('.menuTile');return {fontLoaded:[...document.fonts].some(f=>f.family.replace(/["']/g,'')==='Ergos Pixel'&&f.status==='loaded'),title:h&&getComputedStyle(h).fontFamily.includes('Ergos Pixel'),tileRadius:getComputedStyle(tile).borderTopLeftRadius,bodyFont:getComputedStyle(document.body).fontFamily.includes('Ergos Pixel'),fits:document.documentElement.scrollWidth<=innerWidth};});
  assert.deepEqual(style,{fontLoaded:true,title:true,tileRadius:'2px',bodyFont:false,fits:true});
  await context.close();
 }
});

test('historical format has the same deck overview navigation and all 24 visual strategy guides',async t=>{
 const f=await fixture(t),{context,p}=await f.page({viewport:{width:390,height:844}});
 await f.login(p,'Pikachu');
 await p.locator('.arenaNav [data-nav=computer]').click();
 await p.locator('.menuTile[data-nav=standard]').click();
 await p.locator('#partyFormat').selectOption('BST-PAF');
 assert.equal(await p.locator('#historicalTraining .menuTile[data-nav=historicalSetup]').isVisible(),true);
 assert.equal(await p.locator('#standardOptions').isVisible(),false);
 await p.locator('.menuTile[data-nav=historicalDecks]').click();
 const entries=p.locator('[data-historical-deck]');
 await entries.first().waitFor();
 assert.equal(await entries.count(),24);
 for(const entry of await entries.all()){
  await entry.locator('summary').click();
  await entry.locator('[data-historical-card]').first().waitFor();
  assert.equal(await entry.locator('[data-historical-card]').evaluateAll(nodes=>nodes.reduce((n,e)=>n+Number(e.dataset.quantity),0)),60);
  assert.equal(await entry.locator('h3').filter({hasText:'Spielplan'}).count(),1);
  assert.equal(await entry.locator('h3').filter({hasText:'Gegnerische Decks'}).count(),1);
  await entry.locator('summary').click();
 }
 const crimson=p.locator('[data-historical-deck=crimson-mind]');
 await crimson.locator('summary').click();
 assert.equal(await crimson.locator('[data-historical-card]').evaluateAll(nodes=>nodes.reduce((n,e)=>n+Number(e.dataset.quantity),0)),60);
 assert.match(await crimson.innerText(),/Eigenes Deck · BST–PAR/);
 assert.match(await crimson.innerText(),/Schimmernde Arkana/);
 await crimson.locator('summary').click();
 await entries.first().locator('summary').click();
 await entries.first().locator('[data-historical-card]').first().click();
 await p.locator('.deckLibraryDetail img').waitFor();
 await p.evaluate(()=>document.querySelector('#modal').close());
 await p.locator('.menuTop [data-nav=standard]').click();
 assert.equal(await p.locator('#partyFormat').inputValue(),'BST-PAF');
 await p.locator('#partyFormat').selectOption('TEF-DLR');
 assert.equal(await p.locator('#historicalTraining').isVisible(),false);
 await p.locator('.menuTile[data-nav=standardDecks]').click();
 await p.locator('.miniDecks details').first().waitFor();
 assert.equal(await p.locator('.miniDecks details').count(),STANDARD_TCG_DECKS.length);
 const ghost=p.locator('.miniDecks details > summary').filter({hasText:'Hide & Sneak / Moruda'});
 assert.equal(await ghost.count(),1);
 assert.equal(await p.locator('.miniDecks details > summary').filter({hasText:'Ghost Arsenal / Moruda'}).count(),0);
 await context.close();
});

