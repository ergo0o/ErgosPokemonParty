import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {offlineImageURLs} from '../../site/src/offline-card-images.js';
const allCount=offlineImageURLs().length;
const retryCount=11;

const {chromium}=createRequire(import.meta.url)('playwright');
const site=fileURLToPath(new URL('../../site/',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.woff':'font/woff','.mp3':'audio/mpeg'};
test('mobile offline PWA caches the independent shell and card pack, reloads and starts a historical match without network',{timeout:210000},async t=>{
 const png=await readFile(resolve(site,'offline/icon-192.png'));
 const served=[],cdnRequests=[],relayRequests=[],firstAttempts=new Set(),simulatedFailures=new Set();
 const webp=Buffer.from('UklGRqwBAABXRUJQVlA4IKABAABQCgCdASogACAAPlEkj0WjoiEUBAA4BQSyAFiPmhzHQXIDBAP0A9kn9AMsA/W70qvYrb4HdJxnamVeWbmpf578ue5mjpBjKGzg4mB01PHOnOtdrV38AjhgzyoAAP7/VmL6KMdmul+BLalOw/91ITx4KRl/d+t6DISq7L+TRkdNb/6V/b8dBxXsSsYmywQGH7Ped/49/DiUTH55AFHSzR6/ieZUdZ7wX/O5RIR/160fbVatu/7fUR7vYexRfKOeZQyvMGrqBjCDVcxxE/vu93Bf+jjT+Vplj3+BSN8ADF/6Ewl9VSV/52u/h1YWTu+y+2AOw69KfiVQNg3zfnMYliwan7HH/xgPmXT8258FtkThf3+uPZXPJO9d9HNmnKdOsGPAzwqXK617xBLtsQEZqzowd5/TUrntKZukX2ozV3QXY9CYWUs//4PmKqV+3vve1IxHfjx/1fVFRfN/GWSE7vJKycW2RzW7KbQ3U3vBMuiVM1mtVlCyEpaBmD3Jpi3glLRXIC1+zd2FlX2PeRsnaZ0o7a+BmPP4wtFqQKkY+qAAAA==','base64');
 // Playwright routing does not reliably intercept requests originating inside
 // service workers on the pinned Chromium. Use a real local HTTP image origin
 // instead; only the CDN origin and worker's allowlist are substituted.
 const cdn=createServer((req,res)=>{
  cdnRequests.push(req.url);
  if(!req.url.startsWith('/tpci/')){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Access-Control-Allow-Origin':'*','Content-Type':req.url.endsWith('.webp')?'image/webp':'image/png','Cache-Control':'no-store'});res.end(req.url.endsWith('.webp')?webp:png);
 });
 await new Promise(r=>cdn.listen(0,'127.0.0.1',r));
 t.after(()=>{cdn.closeAllConnections();cdn.close();});
 const cdnOrigin='http://127.0.0.1:'+cdn.address().port;

 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost');served.push(url.pathname);
   if(url.pathname.startsWith('/offline/card-images/')){
    const cardPath=url.pathname.slice('/offline/card-images'.length);
    relayRequests.push(cardPath);
    if(!firstAttempts.has(cardPath)){
     firstAttempts.add(cardPath);
     if(simulatedFailures.size<retryCount){
      simulatedFailures.add(cardPath);
      if(simulatedFailures.size<=6){res.writeHead(503);return res.end('temporary CDN error');}
      res.writeHead(200,{'Content-Type':'image/webp'});return res.end(webp.subarray(0,24));
     }
    }
    const result=await fetch(cdnOrigin+cardPath);
    res.writeHead(result.status,Object.fromEntries(result.headers));return res.end(Buffer.from(await result.arrayBuffer()));
   }
   const path=resolve(site,'.'+(url.pathname==='/offline/'?'/offline/index.html':decodeURIComponent(url.pathname)));
   if(!path.startsWith(resolve(site)+sep)){res.writeHead(403);return res.end();}
   if(url.pathname.startsWith('/api/')){res.writeHead(500);return res.end('Offline app must not call API');}
   if(extname(path)==='.png'||extname(path)==='.webp'){res.writeHead(200,{'Content-Type':'image/png'});return res.end(png);}
   let body=await readFile(path);
   if(url.pathname==='/offline/sw.js'){
    body=body.toString().replace("url.protocol==='https:'&&url.hostname==='limitlesstcg.nyc3.cdn.digitaloceanspaces.com'",'url.origin==='+JSON.stringify(cdnOrigin));
   }else if(['/src/mini-tcg-catalog.js','/src/bst-paf-engine-cards.js','/src/offline-card-images.js'].includes(url.pathname)){
    body=body.toString().replaceAll('https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com',cdnOrigin);
   }
   res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(body);
  }catch{if(!res.headersSent)res.writeHead(404);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.closeAllConnections();server.close();});
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});t.after(()=>browser.close());
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'allow',reducedMotion:'reduce'});t.after(()=>context.close());
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error('Offline page error:',e.message);});
 page.on('dialog',d=>d.accept());
 await page.goto(origin+'/offline/',{waitUntil:'domcontentloaded'});
 await page.locator('.miniPlaySetup').waitFor();
 assert.equal(await page.locator('#offlineArenaColour').inputValue(),'brand');
 assert.equal(await page.locator('.brandLogo').evaluate(img=>img.decode().then(()=>img.naturalWidth)),192);
 assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--brand-red').trim()),'#e52d3b');
 const retro=await page.evaluate(async()=>{await document.fonts.ready;const face=[...document.fonts].find(f=>f.family.replace(/["']/g,'')==='Ergos Pixel');const heading=document.querySelector('.offlineIntro h1'),panel=document.querySelector('.offlinePanel');return {loaded:face?.status==='loaded',heading:getComputedStyle(heading).fontFamily.includes('Ergos Pixel'),panelRadius:getComputedStyle(panel).borderTopLeftRadius,bodyDisplay:getComputedStyle(document.body).fontFamily.includes('Ergos Pixel'),fits:document.documentElement.scrollWidth<=innerWidth};});
 assert.deepEqual(retro,{loaded:true,heading:true,panelRadius:'2px',bodyDisplay:false,fits:true});
 await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/offline/sw.js'),{timeout:35000});
 await page.locator('#packState').filter({hasText:/Kartenbilder gespeichert/}).waitFor();
 assert.equal(await page.locator('[name=own] option').count(),25);
 assert.equal(await page.evaluate(()=>typeof window.TCGAccount),'undefined');
 await page.locator('#historicalFeedback').uncheck();
 await page.reload({waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('#historicalFeedback').isChecked(),false);
 await page.locator('#historicalFeedback').check();

 assert.equal(await page.evaluate(async()=> (await navigator.serviceWorker.getRegistration()).scope),origin+'/offline/');
 // A malformed packet must be refused before the worker makes any request.
 const denied=await page.evaluate(()=>new Promise(resolve=>{
   const ch=new MessageChannel();ch.port1.onmessage=e=>resolve(e.data);
   navigator.serviceWorker.controller.postMessage({type:'prepare',urls:[location.origin+'/api/access']},[ch.port2]);
 }));assert.equal(denied.type,'error');
 // Two actual controlled tabs in the same browser start overlapping full
 // downloads. Both must complete without duplicating the relay transfers.
 const peer=await context.newPage();
 peer.on('pageerror',e=>errors.push(e.message));
 await peer.goto(origin+'/offline/',{waitUntil:'domcontentloaded'});
 await peer.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await peer.locator('#packState').filter({hasText:/Kartenbilder gespeichert/}).waitFor();
 await Promise.all([page.locator('#downloadAll').click(),peer.locator('#downloadAll').click()]);
 try{await page.locator('#packState').filter({hasText:'Offline-Paket gespeichert. Du kannst die App jetzt ohne Internet öffnen.'}).waitFor({timeout:45000});}
 catch(err){throw new Error('Offline pack status: '+await page.locator('#packState').innerText()+'; CDN requests: '+cdnRequests.length,{cause:err});}
 await peer.locator('#packState').filter({hasText:'Offline-Paket gespeichert. Du kannst die App jetzt ohne Internet öffnen.'}).waitFor({timeout:45000});
 assert.equal(simulatedFailures.size,retryCount);
 assert.equal(relayRequests.length,allCount+retryCount,'overlapping tabs share transfers including retries of the 11 failed images');
 await peer.locator('#historicalFeedback').uncheck();
 await page.waitForFunction(()=>!document.querySelector('#historicalFeedback').checked);
 await peer.locator('#historicalFeedback').check();
 await page.waitForFunction(()=>document.querySelector('#historicalFeedback').checked);
 const saved=await page.evaluate(async()=>{const media=await caches.open('ergo-offline-media-v3');return (await media.keys()).length;});
 assert.equal(saved,allCount);
 assert.equal(new Set(relayRequests).size,allCount);
 assert.ok(relayRequests.every(path=>/_R_DE_LG\.webp$/.test(path)),'all cached playable artwork must be German');
 assert.match(await page.locator('#allPackState').innerText(),new RegExp(`${allCount} / ${allCount}`));
 assert.equal(await page.evaluate(async()=>{const c=await caches.open('ergo-offline-media-v3');const keys=await c.keys();let n=0;for(const k of keys){const r=await c.match(k);if(r.type!=='opaque'&&(await r.blob()).size>0)n++;}return n;}),allCount);
 assert.ok(!served.some(path=>path.startsWith('/api/')));
 assert.ok(cdnRequests.length>=allCount,'must exercise real service-worker image downloads');
 // Repeat the download: already stored images must not cause another relay call.
 await page.locator('#download').click();
 await page.locator('#packState').filter({hasText:'Offline-Paket gespeichert. Du kannst die App jetzt ohne Internet öffnen.'}).waitFor();
 assert.equal(relayRequests.length,allCount+retryCount);
 // A cache entry that exists but contains a damaged response must not be
 // advertised as ready. Repair only the affected entries, preserving the rest.
 const damaged=await page.evaluate(async()=>{
  const cache=await caches.open('ergo-offline-media-v3'),keys=await cache.keys();
  const key=keys[0],second=keys[1],bytes=await (await cache.match(second)).arrayBuffer();
  await cache.put(key,new Response('not a WebP image',{headers:{'Content-Type':'image/webp'}}));
  await cache.put(second,new Response(bytes.slice(0,24),{headers:{'Content-Type':'image/webp'}}));
  return [key.url,second.url];
 });
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('#allPackState').filter({hasText:`${allCount-2} / ${allCount}`}).waitFor();
 assert.equal(await page.evaluate(async keys=>{const c=await caches.open('ergo-offline-media-v3');return (await Promise.all(keys.map(key=>c.match(key)))).filter(Boolean).length;},damaged),0);
 await page.locator('#downloadAll').click();
 await page.locator('#packState').filter({hasText:'Offline-Paket gespeichert. Du kannst die App jetzt ohne Internet öffnen.'}).waitFor({timeout:45000});
 assert.equal(relayRequests.length,allCount+retryCount+2);
 assert.match(await page.locator('#allPackState').innerText(),new RegExp(`${allCount} / ${allCount}`));

 // Exercise the actual board's allocation controls in a deterministic tutorial fixture.
 const allocationPage=await context.newPage();
 const allocationErrors=[];allocationPage.on('pageerror',e=>allocationErrors.push(e.message));
 await allocationPage.goto(origin+'/offline/',{waitUntil:'domcontentloaded'});
 await allocationPage.locator('.miniPlaySetup').waitFor();
 const guardResults=await allocationPage.evaluate(async()=>{
  const {selectionSnapshotAllowed:allowed,selectionSnapshotInvalidated:invalid}=await import('/src/mini-tcg-board.js');
  const s={id:'fixture',you:0,spectator:false,revision:10,phase:'play',decision:{},startAt:100,actionAt:200,endAt:300};
  return [allowed(s,199),allowed(s,200),allowed({...s,endAt:150},150),allowed({...s,timed:false},400),allowed({...s,paused:true},150),invalid(s,{...s,revision:11}),invalid(s,{...s,revision:12}),invalid(s,{...s,you:1}),invalid(s,{...s,paused:true}),invalid(s,{...s,id:'other'}),invalid(s,{...s,spectator:true})];
 });
 assert.deepEqual(guardResults,[true,false,false,true,false,false,true,true,true,true,true]);

 await allocationPage.evaluate(async()=>{
  const {startStandardTutorial}=await import('/src/mini-tcg-board.js');
  const mon=(id,energy=[])=>({stack:[id],energy});
  await startStandardTutorial({decks:['dragapult-hammers','dragapult-hammers'],hint:'Allocation fixture',goal:state=>{window.allocationDamage=[state.players[1].active,...state.players[1].bench].filter(Boolean).map(u=>u.damage);return true;},onFinish:()=>{},scenario:{turn:4,players:[
   {active:mon('LOR/70',['SVE/5']),bench:[],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:Array(10).fill('SVE/5')},
   {active:mon('LOR/130'),bench:[mon('LOR/130'),mon('LOR/130')],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]}
  ]}},()=>{});
 });
 await allocationPage.locator('.miniBoard [data-seat="0"][data-slot="-1"] .miniCardFace').click();
 await allocationPage.locator('[data-mini-choice]').filter({hasText:/Nirgendwo-Mine/i}).first().click();
 const allocation=allocationPage.locator('.miniAllocationRows');
 await allocation.waitFor();
 const plus=allocation.getByRole('button',{name:/Schadensmarke hinzufügen/}),minus=allocation.getByRole('button',{name:/Schadensmarke entfernen/});
 const confirm=allocationPage.locator('.miniCounterTray').getByRole('button',{name:'Bestätigen'});
 assert.equal(await confirm.isDisabled(),true);
 await plus.first().click();await plus.first().click();await minus.first().click();
 assert.equal(await allocation.locator('output').first().innerText(),'1');
 for(let i=0;i<11;i++)await plus.nth(1).click();
 assert.equal(await confirm.isEnabled(),true);
 await confirm.click();
 await allocation.waitFor({state:'detached'});
 await allocationPage.waitForFunction(()=>Array.isArray(window.allocationDamage),null,{timeout:12000}).catch(async e=>{throw new Error('Allocation did not finish: '+JSON.stringify({errors:allocationErrors,board:await allocationPage.locator('.miniBoard').innerText().catch(()=> 'closed')}),{cause:e});});
 assert.deepEqual(await allocationPage.evaluate(()=>window.allocationDamage),[10,110,0]);
 // Start a fresh real board for each energy allocation scenario.
 for(const mode of ['bax','gate']){
  await allocationPage.evaluate(async mode=>{
   const {startStandardTutorial}=await import('/src/mini-tcg-board.js');
   const mon=id=>({stack:[id],energy:[]});
   await startStandardTutorial({decks:['dragapult-hammers','dragapult-hammers'],hint:'Energy fixture',goal:()=>false,onFinish:()=>{},scenario:{turn:4,players:[
    {active:mon('PAL/60'),bench:[mon('PAL/61')],hand:mode==='bax'?['SVE/3','SVE/3']:['LOR/163'],discard:[],deck:['SVE/5','SVE/3',...Array(20).fill('SVE/5')],prizes:Array(6).fill('SVE/5'),lostZone:Array(7).fill('SVE/5')},
    {active:mon('LOR/130'),bench:[],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]}
   ]}},()=>{});
  },mode);
  if(mode==='bax'){
   await allocationPage.locator('.miniBoard [data-seat="0"][data-slot="-1"] .miniCardFace').click();
   await allocationPage.locator('[data-mini-choice]').filter({hasText:/Unfassbare Kälte/i}).first().click();
  }else{
   await allocationPage.locator('.miniBoard img[alt="Illusionsportal"]').first().click();
   await allocationPage.locator('#modal [data-mini-choice]').first().click();
  }
  const rows=allocationPage.locator('.miniEffectDialog .miniAllocationRows');
  await rows.waitFor();
  const add=rows.getByRole('button',{name:'Energie hinzufügen'});
  await add.first().click();
  await rows.getByRole('button',{name:'Energie entfernen'}).first().click();
  assert.equal(await rows.locator('output').first().innerText(),'0');
  await add.first().click();
  assert.equal(await add.last().isEnabled(),true,mode+' second recipient must be eligible: '+await rows.innerText());
  await add.last().click();
  await allocationPage.getByRole('button',{name:'Energien anlegen',exact:true}).click();
  await allocationPage.waitForFunction(mode=>[-1,0].every((slot,i)=>{
   const badges=document.querySelectorAll('[data-seat="0"][data-slot="'+slot+'"] .miniEnergyCount');
   return badges.length===1&&badges[0].querySelector('.orb')?.dataset.type===(mode==='gate'&&i===1?'psychic':'water')&&badges[0].getAttribute('aria-label').startsWith('1 Energie-Einheit ·');
  }),mode);
 }

 // Exercise ordered multi-category searches using the same mobile board.
 for(const mode of ['irida','secretBox']){
  await allocationPage.evaluate(async mode=>{
   const {startStandardTutorial}=await import('/src/mini-tcg-board.js');
   const mon=id=>({stack:[id],energy:[]});
   const trainer=mode==='irida'?'ASR/147':'TWM/163';
   await startStandardTutorial({decks:['dragapult-hammers','dragapult-hammers'],hint:'Search fixture',goal:state=>{
    window.searchHand=state.players[0].hand.slice();return true;
   },onFinish:()=>{},scenario:{turn:4,players:[
    {active:mon('LOR/130'),bench:[],hand:[trainer,'SVE/5','SVE/5','SVE/5'],discard:[],deck:['SVE/5','PAL/60','LOR/163','ASR/147',...Array(20).fill('SVE/5')],prizes:Array(6).fill('SVE/5'),lostZone:[]},
    {active:mon('LOR/130'),bench:[],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]}
   ]}},()=>{});
   window.searchHand=null;
  },mode);
  await allocationPage.locator('.miniBoard img[alt="'+(mode==='irida'?'Perla':'Geheime Box')+'"]').first().click();
  await allocationPage.locator('#modal [data-mini-choice]').first().click();
  const dialog=allocationPage.locator('.miniEffectDialog');
  if(mode==='secretBox'){
   await dialog.locator('.miniDraftSlot').first().waitFor();
   for(let i=0;i<3;i++)await dialog.locator('.miniPoolEligible:enabled:visible').first().click();
   await dialog.locator('[data-draft-confirm]').click();
  }
  await dialog.locator('.miniDraftSlot').filter({hasText:'Item'}).waitFor();
  assert.equal(await dialog.locator('.miniDraftSlot').count(),mode==='irida'?2:4);
  if(mode==='irida')await dialog.locator('.miniPoolEligible').filter({hasText:'Espinodon'}).first().click();
  await dialog.locator('.miniPoolEligible').filter({hasText:'Illusionsportal'}).first().click();
  if(mode==='secretBox'){
   await dialog.locator('.miniDraftSlot').filter({hasText:'Unterstützer'}).click();
   await dialog.locator('.miniPoolEligible').filter({hasText:'Perla'}).first().click();
  }
  await dialog.locator('[data-draft-confirm]').click();
  // Public reveal is an explicit engine acknowledgement when present.
  const reveal=allocationPage.locator('.miniEffectDialog [data-mini-choice]').first();
  if(await reveal.isVisible())await reveal.click();
  await allocationPage.waitForFunction(()=>Array.isArray(window.searchHand));
  const hand=await allocationPage.evaluate(()=>window.searchHand);
  assert.ok(hand.includes('LOR/163'));
  assert.ok(hand.includes(mode==='irida'?'PAL/60':'ASR/147'));
 }
 // Play the final attack without any network or manual prize clicks.
 await context.setOffline(true);
 await allocationPage.evaluate(async()=>{
  const {startStandardTutorial}=await import('/src/mini-tcg-board.js');
  const mon=(id,energy=[])=>({stack:[id],energy});
  await startStandardTutorial({decks:['dragapult-hammers','dragapult-hammers'],hint:'Final prize fixture',goal:state=>{window.finalPrizeResult={winner:state.result?.winner,remaining:state.players[0].prizes.length,hand:state.players[0].hand};return state.result?.winner===0;},onFinish:()=>{},scenario:{turn:4,players:[
   {active:mon('SVI/81',['SVE/4','SVE/4','SVE/4']),bench:[],hand:[],discard:[],deck:Array(10).fill('SVE/5'),prizes:['SVE/1','SVE/3']},
   {active:mon('SVI/81'),bench:[mon('LOR/79')],hand:[],discard:[],deck:Array(10).fill('SVE/5'),prizes:Array(6).fill('SVE/5')}
  ]}},()=>{});
 });
 await allocationPage.locator('.miniBoard [data-seat="0"][data-slot="-1"] .miniCardFace').click();
 await allocationPage.locator('[data-mini-choice]').filter({hasText:/Photonen-Blaster|Photonenblaster|Photon Blaster/i}).first().click();
 await allocationPage.waitForFunction(()=>window.finalPrizeResult?.winner===0);
 assert.deepEqual(await allocationPage.evaluate(()=>window.finalPrizeResult),{winner:0,remaining:0,hand:['SVE/5','SVE/3','SVE/1']});
 await allocationPage.close();
 // A newly opened offline document must load the corrected attack from the
 // cached game modules, not from a game that was already open online.
 const pumpPage=await context.newPage();
 pumpPage.on('pageerror',e=>errors.push(e.message));
 await pumpPage.goto(origin+'/offline/',{waitUntil:'domcontentloaded'});
 await pumpPage.locator('#connection').filter({hasText:'Offline'}).waitFor();
 await pumpPage.locator('.miniPlaySetup').waitFor();
 assert.equal(await pumpPage.evaluate(()=>navigator.onLine),false);
 assert.equal(await pumpPage.evaluate(()=>!!navigator.serviceWorker.controller),true);
 await pumpPage.evaluate(async()=>{
  const {startStandardTutorial}=await import('/src/mini-tcg-board.js');
  const mon=(id,energy=[],extra={})=>({stack:[id],energy,...extra});
  await startStandardTutorial({decks:['tera-box','dragapult-hammers'],hint:'Torrential Pump offline fixture',goal:state=>{
   if(state.result?.winner!==0)return false;
   const [p,q]=state.players;
   window.pumpResult={winner:state.result.winner,damage:q.active.damage,energy:p.active.energy,tool:p.active.tool,returned:['MEE/11','MEE/9'].every(id=>p.deck.includes(id)),knockedOut:q.discard.includes('MEG/104')};
   return true;
  },onFinish:()=>{},scenario:{turn:4,players:[
   {active:mon('TWM/64',['MEE/11','MEE/9'],{tool:'SCR/142'}),bench:[],hand:[],discard:[],deck:Array(20).fill('MEE/13'),prizes:['MEE/13']},
   {active:mon('MEG/104'),bench:[mon('MEG/104',[],{damage:180}),mon('SCR/114')],hand:[],discard:[],deck:Array(20).fill('MEE/13'),prizes:Array(6).fill('MEE/13')}
  ]}},()=>{});
 });
 await pumpPage.locator('.miniBoard [data-seat="0"][data-slot="-1"] .miniCardFace').click();
 await pumpPage.getByRole('button',{name:/Sintflutpumpe|Torrential Pump/i}).first().click();
 const pumpDialog=pumpPage.locator('.miniEffectDialog');
 await pumpDialog.filter({hasText:'2 Energien ins Deck zurückmischen'}).waitFor();
 await pumpDialog.locator('[data-mini-choice]').first().click();
 await pumpDialog.filter({hasText:'Wähle die Energie zum Zurückmischen ins Deck.'}).locator('[data-mini-choice]').first().click();
 await pumpPage.locator('.miniBoard [data-seat="1"][data-slot="0"] .miniCardFace[data-mini-choice]').click();
 await pumpPage.waitForFunction(()=>window.pumpResult?.winner===0);
 assert.deepEqual(await pumpPage.evaluate(()=>window.pumpResult),{winner:0,damage:100,energy:[],tool:'SCR/142',returned:true,knockedOut:true});
 await pumpPage.close();
 // Disable the connection. Fresh navigation and image rendering must use the SW.
 await context.setOffline(true);const requestsBefore=served.length,cdnBefore=cdnRequests.length;
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('#connection').filter({hasText:'Offline'}).waitFor();
 assert.equal(await page.locator('.brandLogo').evaluate(img=>img.decode().then(()=>img.naturalWidth)),192);
 assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--brand-red').trim()),'#e52d3b');
 assert.equal(await page.evaluate(async()=>{await document.fonts.ready;return [...document.fonts].some(f=>f.family.replace(/["']/g,'')==='Ergos Pixel'&&f.status==='loaded');}),true);
 assert.equal(await page.evaluate(async()=>{for(const key of await caches.keys()){if(await (await caches.open(key)).match('/src/ergos-pixel.woff'))return true;}return false;}),true);
 await page.locator('#packState').filter({hasText:'Paket auf diesem Gerät gespeichert.'}).waitFor();
 assert.equal(await page.locator('[name=own] option').count(),25);
 const form=page.locator('.miniPlaySetup');
 for(const id of ['gholdengo','palkia-ice-rider','banette','klawf-electrode','regigigas','rapid-strike-urshifu-inteleon','zoroark-toolbox','pidgeot-control']){
  await form.locator('[name=own]').selectOption(id);
  assert.ok(await page.locator('[data-deck-preview=own] img').evaluate(img=>img.decode().then(()=>img.naturalWidth>0)));
 }
 await form.locator('[name=own]').selectOption('giratina-lost-zone');
 await form.locator('[name=opponent]').selectOption('mew-fusion-strike');
 await form.locator('[name=difficulty]').selectOption('pro');
 assert.ok(await page.locator('[data-deck-preview=own] img').evaluate(img=>img.decode().then(()=>img.naturalWidth>0)));
 await page.evaluate(()=>{let seed=14,first=true;Math.random=()=>{if(first){first=false;return .1;}return ((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/2**32;};});
 await form.locator('button[type=submit]').click();
 await page.locator('[data-side=heads]').click();
 const first=page.locator('[data-first="0"]'),board=page.locator('.standardTcgField');
 await Promise.race([first.waitFor({timeout:25000}).catch(()=>{}),board.waitFor({timeout:25000}).catch(()=>{})]);
 if(await first.isVisible())await first.click();
 await board.waitFor({timeout:25000});
 assert.match(await page.locator('.miniHeader h1').innerText(),/Historisches TCG/);
 assert.equal(await page.locator('.standardTcgField').evaluate(el=>getComputedStyle(el).borderTopLeftRadius),'2px');
 assert.equal(await page.locator('.miniBoard img').first().evaluate(el=>getComputedStyle(el).imageRendering),'auto');
 assert.equal(await page.locator('.miniVstarMarker').count(),2);
 assert.equal(await page.locator('.miniLostZonePortal').count(),2);
 const feedbackToggle=page.locator('[data-feedback-toggle]');
 assert.equal(await feedbackToggle.getAttribute('aria-pressed'),'true');
 await peer.evaluate(()=>localStorage.setItem('ergo-historical-feedback','off'));
 await page.waitForFunction(()=>document.querySelector('[data-feedback-toggle]')?.getAttribute('aria-pressed')==='false');
 assert.equal(await page.evaluate(()=>localStorage.getItem('ergo-historical-feedback')),'off');
 await feedbackToggle.click();
 assert.equal(await feedbackToggle.getAttribute('aria-pressed'),'true');
 await peer.waitForFunction(()=>document.querySelector('#historicalFeedback').checked);
 await peer.evaluate(()=>localStorage.setItem('ergo-arena-preferences-v1',JSON.stringify({colour:'neutral',motion:'calm'})));
 await page.waitForFunction(()=>document.querySelector('.miniBoard')?.dataset.arenaMotion==='calm');
 assert.equal(await page.locator('.miniBoard').getAttribute('data-arena-own-pattern'),'neutral');
 assert.equal(await feedbackToggle.getAttribute('aria-pressed'),'true');
 await page.locator('.miniArenaSettings summary').click();
 await page.locator('[data-arena-colour]').selectOption('matchup');
 await page.locator('.miniArenaSettings [data-arena-motion]').selectOption('full');
 await peer.waitForFunction(()=>document.querySelector('#offlineArenaColour')?.value==='matchup'&&document.querySelector('#offlineArenaMotion')?.value==='full');
 await page.locator('.miniArenaSettings summary').click();
 assert.equal(await page.locator('.miniArenaPattern').count(),2);
 await peer.close();
 // Exercise the actual CSS/DOM feedback on the offline board; temporary
 // overlays do not intercept pointer input or survive explicit cleanup.
 await page.emulateMedia({reducedMotion:'no-preference'});
 const paint=await page.evaluate(async()=>{
  const {paintFeedback,clearFeedback}=await import('/src/historical-ui-feedback.js');
  const root=document.querySelector('.miniBoard');
  paintFeedback(root,[{kind:'stadium',placed:true},{kind:'conditionClear',unit:-999}],true,false);
  const effect=root.querySelector('.historicalFeedback-stadium');
  const result={exists:!!effect,events:effect&&getComputedStyle(effect).pointerEvents,hidden:effect?.getAttribute('aria-hidden')};
  clearFeedback(root);result.remaining=root.querySelectorAll('.historicalFeedback').length;
  return result;
 });
 assert.deepEqual(paint,{exists:true,events:'none',hidden:'true',remaining:0});
 await page.emulateMedia({reducedMotion:'reduce'});
 // The installed shell must actually load and execute its gesture dependency.
 assert.equal(await page.evaluate(()=>typeof window.TCGHandGesture?.begin),'function');
 await page.locator('.miniNotice').filter({hasText:'Wähle dein aktives Basis-Pokémon.'}).waitFor();
 const coachToggle=page.locator('.miniMessageActions [data-coach-toggle]');
 const dock=page.locator('[data-coach-dock]');
 await coachToggle.tap();
 assert.equal(await coachToggle.getAttribute('aria-pressed'),'true');
 await dock.locator('.miniCoachAdvice strong').waitFor();
 assert.match(await dock.locator('details h3').textContent(),/Giratina|Mew/i);
 await coachToggle.tap();assert.equal(await dock.isVisible(),false);
 const musicToggle=page.locator('[data-music-toggle]');
 assert.equal(await musicToggle.getAttribute('aria-pressed'),'true');
 await musicToggle.tap();assert.equal(await musicToggle.getAttribute('aria-pressed'),'false');
 for(const track of ['pixel-duel.mp3','pixel-lounge.mp3']){
  const audioRange=await page.evaluate(async track=>{const r=await fetch('/public/audio/'+track,{headers:{Range:'bytes=0-1023'}});return [r.status,(await r.arrayBuffer()).byteLength,r.headers.get('Content-Type')];},track);
  assert.deepEqual(audioRange,[206,1024,'audio/mpeg']);
 }
 await musicToggle.tap();assert.equal(await musicToggle.getAttribute('aria-pressed'),'true');
 const playable=page.locator('[data-mini-hand].miniCanPlay').first();
 const active=page.locator('[data-seat="0"][data-slot="-1"]');
 await playable.waitFor();
 const selected=await playable.locator('img').getAttribute('alt');
 const point=async locator=>{const b=await locator.boundingBox();assert.ok(b);return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)};};
 const from=await point(playable),to=await point(active);
 const cdp=await context.newCDPSession(page);
 const touch=(type,pts=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
 // Cancellation after moving must never dispatch a card or leave ghost/targets behind.
 await touch('touchStart',[from]);await touch('touchMove',[to]);
 await page.locator('.miniDragGhost').waitFor();
 await touch('touchCancel');
 await page.locator('.miniDragGhost').waitFor({state:'detached'});
 assert.equal(await active.locator('.miniEmpty').count(),1);
 // A genuine touch gesture must commit the starter and show it immediately:
 // opponent's delayed decision has not yet been dispatched.
 await touch('touchStart',[from]);await touch('touchMove',[to]);await touch('touchEnd');
 const preview=active.locator('.miniStarterPreview');
 await preview.waitFor({timeout:800});
 assert.equal(await preview.locator('img').getAttribute('alt'),selected);
 assert.equal(await page.locator('.miniDragGhost').count(),0);
 assert.equal(await page.locator('.miniDropReady').count(),0);
 assert.equal(await page.locator('[data-seat="1"][data-slot="-1"] .miniCardFace').count(),0);
 await active.locator('[data-inspect]').waitFor({timeout:15000});
 assert.equal(await active.locator('img').first().getAttribute('alt'),selected);
 await cdp.detach();
 // Exercise transfer motion in the actual mobile browser without mutating the match.
 await page.emulateMedia({reducedMotion:'no-preference'});
 const transferMotion=await page.evaluate(async()=>{
  const {animateMiniTransfers,animateMiniAction,animateMiniPeek,animateMiniRecon,animateMiniSelection,animateMiniPublicReveal}=await import('/src/mini-tcg-table-motion.js?v=historical-zone2');
  const root=document.createElement('div');root.dataset.arenaMotion='calm';
  root.innerHTML='<div data-seat="0" data-slot="-1" data-unit="101"><div class="miniSlotCard"></div></div><div data-seat="0" data-slot="0" data-unit="102"><div class="miniSlotCard"></div></div>';
  document.body.append(root);
  try{
   const events=[{kind:'switch',player:0,active:101,target:102}],signal=new AbortController().signal;
   const calm=animateMiniTransfers(root,events,'',signal)===null;
   const calmPaths=[
    animateMiniAction(root,{}, {prompt:'action',player:0},{kind:'attack'},signal),
    animateMiniPeek(root,{prompt:'publicReveal'},'',signal),
    animateMiniRecon(root,{prompt:'recon'}, {},'',signal),
    animateMiniSelection(root,{view:{kind:'grid'},prompt:'discard'},{kind:'card'},'',signal),
    animateMiniPublicReveal(root,{prompt:'publicReveal'},{kind:'confirm'},'',signal)
   ].every(result=>result===null);
   root.dataset.arenaMotion='full';
   const full=animateMiniTransfers(root,events,'',signal);
   const animated=root.querySelectorAll('.miniSlotCard')[0].getAnimations().length>0;
   await full;
   return {calm,animated,calmPaths};
  }finally{root.remove();}
 });
 assert.deepEqual(transferMotion,{calm:true,animated:true,calmPaths:true});
 // Use a real mobile card node for simultaneous feedback. Status, impact and
 // resources must have disjoint vertical ranges even with multiple effects.
 await page.emulateMedia({reducedMotion:'no-preference'});
 const compact=await page.evaluate(async()=>{
  const {paintFeedback,clearFeedback}=await import('/src/historical-ui-feedback.js');
  const root=document.querySelector('.miniBoard'),slot=root.querySelector('.miniYourActive[data-unit], .miniYourActive [data-unit], [data-seat="0"][data-slot="-1"][data-unit]'),unit=Number(slot.dataset.unit),card=slot.querySelector('.miniSlotCard');
  paintFeedback(root,[{kind:'damageCounters',unit,amount:30},{kind:'damageCounters',unit,amount:30},{kind:'heal',unit,amount:10},{kind:'attackLock',unit},{kind:'retreatLock',unit},{kind:'energyTransfer',unit,amount:2},{kind:'tool',unit,placed:true},{kind:'evolution',unit},{kind:'switch',seat:0}],true,false);
  const overlays=[...card.querySelectorAll('.historicalFeedback')],bounds=card.getBoundingClientRect();
  const lanes=['status','impact','resource'].map(lane=>card.querySelector('.historicalFeedback-lane-'+lane).getBoundingClientRect());
  const result={arenaPulse:root.classList.contains('miniArenaPulse'),pulseSide:root.dataset.arenaPulse,count:overlays.length,nonOverlapping:lanes[0].bottom<=lanes[1].top+1&&lanes[1].bottom<=lanes[2].top+1,inside:lanes.every(r=>r.top>=bounds.top-1&&r.bottom<=bounds.bottom+1),pointerSafe:overlays.every(n=>getComputedStyle(n).pointerEvents==='none')};
  clearFeedback(root);result.remaining=card.querySelectorAll('.historicalFeedback').length;result.pulseCleared=!root.classList.contains('miniArenaPulse');
  return result;
 });
 assert.deepEqual(compact,{arenaPulse:true,pulseSide:'own',count:4,nonOverlapping:true,inside:true,pointerSafe:true,remaining:0,pulseCleared:true});
 const arena=await page.evaluate(()=>{
  const root=document.querySelector('.miniBoard'),field=root.querySelector('.standardTcgField'),style=getComputedStyle(root),panels=[...field.querySelectorAll('.miniPrices')];
  return {themed:root.classList.contains('miniStandardArena')&&/^#[a-f0-9]{6}$/i.test(style.getPropertyValue('--arena-own').trim()),
   fits:field.getBoundingClientRect().width<=root.clientWidth,turn:field.querySelectorAll('.miniSeatTurn').length,
   prices:panels.every(p=>Number(p.querySelector('.miniPrizeSummary b')?.textContent)===p.querySelectorAll('.miniPrizeRow .miniPrize').length),
   panels:panels.every(p=>getComputedStyle(p).backgroundColor!=='rgba(0, 0, 0, 0)')};
 });
 const {turn:turnMarkers,...visual}=arena;
 assert.deepEqual(visual,{themed:true,fits:true,prices:true,panels:true});
 assert.ok(turnMarkers===0||turnMarkers===1);
 for(const [width,height] of [[360,780],[844,390],[768,1024],[390,844]]){
  await page.setViewportSize({width,height});
  const fits=await page.evaluate(()=>{
   const root=document.querySelector('.miniBoard'),field=root.querySelector('.standardTcgField'),r=field.getBoundingClientRect();
   return r.width<=root.clientWidth+1&&[...field.querySelectorAll('.miniPrices')].every(p=>{const b=p.getBoundingClientRect();return b.left>=r.left-1&&b.right<=r.right+1;})&&!!field.querySelector('.miniPokemonName')?.textContent.trim();
  });
  assert.ok(fits,'arena fits '+width+'×'+height);
 }

 await page.emulateMedia({reducedMotion:'reduce'});

 const appRequests=()=>served.slice(requestsBefore).filter(path=>!['/offline/sw.js','/favicon.ico'].includes(path));
 // Chromium may independently check its SW script for updates or request its
 // browser favicon. Neither is an application dependency or an API call.
 assert.deepEqual(appRequests(),[],'offline reload and match must not fetch app resources');
 assert.equal(cdnRequests.length,cdnBefore,'offline reload and match must not contact image origin');
 assert.deepEqual(errors,[]);
 // Simulate an evicted media cache (but intact app shell); the actual game
 // still loads and renders an original text card for the missing artwork.
 // The worker can have a separate network stack from the emulated page;
 // shut down the actual image server to reproduce a genuinely unavailable CDN.
 cdn.closeAllConnections();await new Promise(resolve=>cdn.close(resolve));
 await page.evaluate(async()=>{const cache=await caches.open('ergo-offline-media-v3');for(const key of await cache.keys())await cache.delete(key);});
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('#packState').filter({hasText:'Offline-Spiel mit Textkarten möglich.'}).waitFor();
 await page.locator('[name=own]').selectOption('giratina-lost-zone');
 const fallback=page.locator('[data-deck-preview=own] img[data-offline-text-card=true]');
 await fallback.waitFor();
 assert.match(await fallback.getAttribute('src'),/^data:image\/png/);
 assert.match(await fallback.getAttribute('alt'),/Textkarte/);
 assert.ok(await fallback.evaluate(img=>img.decode().then(()=>img.naturalWidth>0)));
 assert.deepEqual(appRequests(),[],'text fallback must not fetch app resources');
 assert.equal(cdnRequests.length,cdnBefore);
});

test('installed offline app activates a fresh shell only after old windows close and keeps media',{timeout:90000},async t=>{
 const worker=await readFile(resolve(site,'offline/sw.js'),'utf8');
 const actualShell=await readFile(resolve(site,'offline/index.html'),'utf8');
 const guard=actualShell.match(/<script id="offline-shell-guard">[\s\S]*?<\/script>/)[0];
 let version='ergo-offline-v1';
 const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/offline/sw.js'){res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});return res.end(worker.replace("const VERSION='ergo-offline-v1';","const VERSION='"+version+"';"));}
  res.writeHead(200,{'Content-Type':path==='/offline/'?'text/html':'text/plain','Cache-Control':path==='/offline/'?'no-store':'max-age=3600'});
  res.end(path==='/offline/'?'<!doctype html><title>Offline update fixture</title><meta name="offline-build" content="'+version+'">'+guard+'<p>'+version+'</p>':version);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.closeAllConnections();server.close();});
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});t.after(()=>browser.close());
 const context=await browser.newContext({serviceWorkers:'allow'});t.after(()=>context.close());
 const page=await context.newPage();await page.goto(origin+'/offline/');
 await page.evaluate(async()=>{await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});await navigator.serviceWorker.ready;});
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await page.evaluate(async()=>{const media=await caches.open('ergo-offline-media-v3');await media.put('/fixture-media',new Response('retained'));await media.put('https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_113_R_EN_LG.png',new Response('obsolete'));await media.put('https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_113_R_DE_LG.png',new Response('retained German'));});
 version='ergo-offline-v2';
 await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();});
 await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting);
 assert.match(await page.evaluate(()=>fetch('/src/style.css?v=0296').then(r=>r.text())),/ergo-offline-v1/);
 // Do not create a cache from the test itself. Wait for the new worker's
 // atomic cache write to be visible in the page's CacheStorage.
 await page.waitForFunction(async()=>{
  const r=await caches.match(location.origin+'/offline/',{cacheName:'ergo-offline-v2-core'});
  return !!r&&(await r.text()).includes('ergo-offline-v2');
 },null,{timeout:15000});
 await page.goto(origin+'/status',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!navigator.serviceWorker.controller);
 await page.close();
 // Use an uncontrolled page to check activation without holding an old client open.
 const next=await context.newPage();await next.goto(origin+'/status');
 await next.waitForFunction(async()=>{
  const keys=await caches.keys(),registration=await navigator.serviceWorker.getRegistration('/offline/');
  // Deleting the old cache happens inside the activate event, before the
  // replacement is necessarily ready to control the next navigation.
  return registration?.active?.state==='activated'&&!registration.waiting&&keys.includes('ergo-offline-v2-core')&&!keys.includes('ergo-offline-v1-core');
 });
 await next.goto(origin+'/offline/',{waitUntil:'domcontentloaded'});
 await next.waitForFunction(()=>!!navigator.serviceWorker.controller);
 assert.match(await next.title(),/Offline update fixture/);
 await next.waitForFunction(()=>document.querySelector('p')?.textContent==='ergo-offline-v2',null,{timeout:30000}).catch(async error=>{throw new Error('Updated shell not visible: '+JSON.stringify(await next.evaluate(async()=>({body:document.body?.innerText,build:document.querySelector('meta[name=offline-build]')?.content,controller:navigator.serviceWorker.controller?.state,caches:await caches.keys()}))) ,{cause:error});});
 assert.match(await next.locator('p').innerText(),/ergo-offline-v2/);
 assert.equal(await next.evaluate(async()=>{const c=await caches.open('ergo-offline-media-v3');return (await c.match('/fixture-media')).text();}),'retained');
 assert.deepEqual(await next.evaluate(async()=>{const c=await caches.open('ergo-offline-media-v3');const base='https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_113_R_';return [!!await c.match(base+'EN_LG.png'),await (await c.match(base+'DE_LG.png')).text()];}),[false,'retained German']);
 await context.setOffline(true);await next.reload({waitUntil:'domcontentloaded'});
 assert.match(await next.locator('p').innerText(),/ergo-offline-v2/);
});

test('mobile card selections support long opposing hands, duplicate tools and grouped recovery actions',{timeout:120000},async t=>{
 const html=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/src/style.css"><link rel="stylesheet" href="/src/historical-zone.css"><main id="home"></main><dialog id="modal"><button id="close">Schliessen</button><div id="modalContent"></div></dialog><script>
 window.$=id=>document.getElementById(id);window.path=x=>'/public/'+x;
 window.escapeStat=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 window.applyOwnBackground=()=>{};window.info=(html,cls='')=>{const d=document.createElement('div');d.innerHTML=html;$('modalContent').className=cls;$('modalContent').replaceChildren(d);if(!$('modal').open)$('modal').showModal();return d;};$('close').onclick=()=>$('modal').close();
 </script><script type="module">import '/src/hand-gesture.js';import {startStandardTutorial} from '/src/mini-tcg-board.js';window.startSelectionFixture=startStandardTutorial;</script>`;
 const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end(html);}
  if(!path.startsWith('/src/')&&path!='/public/audio/pixel-duel.mp3'){res.writeHead(404);return res.end();}
  try{const file=resolve(site,'.'+path);res.writeHead(200,{'Content-Type':types[extname(file)]});res.end(await readFile(file));}catch{res.writeHead(404);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.closeAllConnections();server.close();});
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await page.route('**/*',route=>route.request().resourceType()==='image'?route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="140"/>'}):route.continue());
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  window.cardSounds=0;
  const original=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){window.cardSounds++;return original.apply(this,args);};
 });
 await page.goto(origin);await page.waitForFunction(()=>typeof window.startSelectionFixture==='function');
 const start=async(mode,n=0,targetPage=page)=>targetPage.evaluate(async({mode,n})=>{
  const mon=(id,energy=[],tool)=>({stack:[id],energy,...(tool?{tool}:{})});
  const p={active:mon('LOR/130'),bench:[],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]};
  const q={active:mon('LOR/130'),bench:[],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]};
  if(mode==='fang'){p.active=mon('ASR/50',['BRS/151']);q.hand=[...Array(n).fill('SVI/171'),'SVE/5'];}
  if(mode==='vacuum'){p.hand=['LOR/162','SVE/5'];p.active=mon('LOR/130',[],'PAL/173');q.active=mon('LOR/130',[],'PAL/173');q.bench=[mon('LOR/130',[],'PAL/173')];}
  if(mode==='retrieval'){p.hand=['SVI/171'];p.discard=['SVE/3','SVE/3','SVE/5'];}
  if(mode==='superior'){p.hand=['PAL/189','SVI/194','SVI/194'];p.discard=['SVE/3','SVE/3','SVE/5','SVE/5'];}
  if(mode==='palpad'){p.hand=['SVI/182'];p.discard=['OBF/186','OBF/186','PAL/185'];}
  if(mode==='arven'){p.hand=['OBF/186'];p.deck=['SVE/5','SVI/171','PAL/173',...Array(18).fill('SVE/5')];}
  if(mode==='coach'){
   p.active=mon('MEG/75',['MEE/14']);p.bench=[mon('MEG/74'),mon('MEG/76')];
   p.hand=['MEE/14','MEG/116'];p.deck=['MEG/72','MEG/74',...Array(18).fill('MEE/14')];
   q.active=mon('DRI/12');
  }
  if(mode==='ability'){
   p.active=mon('TWM/25');p.bench=[mon('TWM/25'),mon('MEG/74'),mon('MEG/75')];
   p.hand=['MEE/9','MEE/9','MEE/9','MEE/14'];q.active=mon('TWM/25');q.hand=['MEE/9'];
  }
  if(mode==='inspect'){p.discard=['PAL/60','SVI/171','SVI/171'];p.lostZone=['PAL/173','OBF/186'];q.discard=['LOR/163'];q.lostZone=['ASR/147'];}
  if(mode==='bax'){p.active=mon('PAL/60');p.bench=[mon('PAL/61')];p.hand=Array(n).fill('SVE/3');}
  if(mode==='fortune'){p.hand=['LOR/164'];q.deck=Array(20).fill('SVE/5');}
  window.selectionResult=null;
  await window.startSelectionFixture({decks:mode==='coach'?['mega-lucario','crustle']:['dragapult-hammers','dragapult-hammers'],hint:'Selection fixture',goal:state=>{
    const [p,q]=state.players;window.selectionResult={hand:p.hand.slice(),discard:p.discard.slice(),deck:p.deck.slice(),foeHand:q.hand.slice(),foeDiscard:q.discard.slice(),tools:[p.active.tool,q.active.tool,q.bench[0]?.tool],foeLost:q.lostZone.slice(),energy:[p.active.energy.slice(),p.bench[0]?.energy.slice()]};
    return !['ability','coach'].includes(mode)&&(mode!=='bax'||p.active.energy.length+(p.bench[0]?.energy.length??0)===n);
  },onFinish:()=>{},scenario:{turn:4,players:[p,q]}},()=>{});
 },{mode,n});
 const dialog=page.locator('.miniEffectDialog');
 const playTrainer=async(name,targetPage=page)=>{await targetPage.locator('.miniBoard img[alt="'+name+'"]').first().click();await targetPage.locator('#modal [data-mini-choice]').first().click();};
 const confirmReveal=async()=>{await dialog.locator('.miniPublicCards').waitFor();await dialog.locator('.miniSelectionActions [data-mini-choice]').click();};
 // The optional coach gives real match-specific advice without playing cards.
 await start('coach');
 const coachToggle=page.locator('.miniMessageActions [data-coach-toggle]'),coachDock=page.locator('[data-coach-dock]');
 assert.equal(await coachDock.isVisible(),false);
 const handCount=await page.locator('[data-mini-hand]').count();
 await coachToggle.tap();
 await coachDock.locator('.miniCoachAdvice strong').waitFor();
 const baselineClicks=await page.evaluate(()=>window.cardSounds);
 await coachToggle.tap();await coachToggle.tap();
 assert.ok(await page.evaluate(n=>window.cardSounds>n,baselineClicks),'button click sounds without card moves');
 assert.match(await coachDock.locator('details h3').textContent(),/Castellith/);
 assert.ok(await page.locator('.miniCoachSuggested').count()>0);
 assert.equal(await page.locator('[data-mini-hand]').count(),handCount);
 assert.equal(await page.evaluate(()=>window.selectionResult),null);
 await playTrainer('Kampfgong');
 await dialog.locator('[data-coach-inline]').waitFor({state:'visible'});
 await dialog.locator('.miniPoolEligible:not([disabled])').first().tap();
 assert.equal(await dialog.locator('.miniDraftSlot img').count(),1);
 await dialog.locator('[data-coach-toggle]').tap();
 assert.equal(await dialog.locator('[data-coach-inline]').isVisible(),false);
 await dialog.locator('[data-coach-toggle]').tap();
 assert.equal(await dialog.locator('.miniDraftSlot img').count(),1);
 await dialog.locator('[data-draft-confirm]').tap();
 await confirmReveal();
 await coachDock.locator('.miniCoachAdvice strong').waitFor();
 await coachToggle.tap();
 // Legal abilities are marked on both Active and Bench; the opponent,
 // passive Solrock and an already-used Ogerpon must not be marked.
 await start('ability');
 const abilitySlot=(slot)=>page.locator('.miniBoard [data-seat="0"][data-slot="'+slot+'"]');
 const halo=slot=>abilitySlot(slot).locator('.miniAbilityHalo');
 assert.equal(await page.locator('.miniAbilityHalo').count(),3);
 assert.equal(await page.locator('[data-seat="1"] .miniAbilityHalo').count(),0);
 assert.equal(await halo(2).count(),0);
 assert.equal(await halo(-1).evaluate(el=>getComputedStyle(el).animationName),'none');
 await page.emulateMedia({reducedMotion:'no-preference'});
 assert.equal(await halo(-1).evaluate(el=>getComputedStyle(el).animationName),'miniAbilityTravel');
 await page.emulateMedia({reducedMotion:'reduce'});
 await abilitySlot(-1).locator('.miniCardFace').tap();
 await page.locator('#modal [data-mini-choice]').first().tap();
 await dialog.locator('.miniPoolEligible:not([disabled])').first().tap();
 await dialog.locator('[data-draft-confirm]').tap();
 await halo(0).waitFor({state:'visible'});
 assert.equal(await halo(-1).count(),0);
 assert.equal(await halo(0).count(),1);
 assert.equal(await halo(1).count(),1);
 assert.ok(await page.evaluate(()=>window.cardSounds)>0,'card sounds played after a trusted tap');
 await page.locator('[data-sound-toggle]').tap();
 assert.equal(await page.locator('[data-sound-toggle]').getAttribute('aria-pressed'),'false');
 const previousSounds=await page.evaluate(()=>window.cardSounds);
 await abilitySlot(0).locator('.miniCardFace').tap();
 await page.locator('#modal [data-mini-choice]').first().tap();
 await dialog.locator('.miniPoolEligible:not([disabled])').first().tap();
 await dialog.locator('[data-draft-confirm]').tap();
 await halo(1).waitFor({state:'visible'});
 assert.equal(await halo(0).count(),0);
 assert.equal(await page.evaluate(()=>window.cardSounds),previousSounds);
 await page.locator('[data-sound-toggle]').tap();
 assert.equal(await page.locator('[data-sound-toggle]').getAttribute('aria-pressed'),'true');
 // Inspect either public pile without removing or reordering any card.
 await start('inspect');
 for(const [zone,seat,ids] of [['discard',0,['SVI/171','SVI/171','PAL/60']],['lost-zone',0,['PAL/173','OBF/186']],['discard',1,['LOR/163']],['lost-zone',1,['ASR/147']]]){
  await page.locator('[data-'+zone+'="'+seat+'"]').tap();
  const gallery=page.locator('#modal .miniPileGallery');
  assert.deepEqual(await gallery.locator('[data-mini-read-card]').evaluateAll(els=>els.map(e=>e.dataset.miniReadCard)),ids);
  const card=gallery.locator('[data-mini-read-card]').last();
  const name=await card.getAttribute('aria-label');
  await card.tap();
  const preview=page.locator('.miniReadDialog[open]');
  assert.equal(await preview.locator('img').getAttribute('alt'),name.replace(/ ansehen$/,''));
  assert.equal(await preview.locator('[data-mini-choice]').count(),0);
  const box=await preview.locator('img').boundingBox();assert.ok(box.width>250,JSON.stringify(box));
  await preview.getByRole('button',{name:'Zurück',exact:true}).tap();
  await preview.waitFor({state:'detached'});
  assert.deepEqual(await gallery.locator('[data-mini-read-card]').evaluateAll(els=>els.map(e=>e.dataset.miniReadCard)),ids);
  await page.locator('#close').tap();
 }
 // Search preview (also a card presently ineligible) cannot select or confirm.
 await start('arven');await playTrainer('Pepper');
 await dialog.locator('.miniDraftSlot').first().waitFor();
 const item=dialog.locator('.miniPoolTile').filter({has:page.locator('[data-mini-read-card="SVI/171"]')});
 const tool=dialog.locator('.miniPoolTile').filter({has:page.locator('[data-mini-read-card="PAL/173"]')});
 assert.equal(await tool.locator('.miniPoolEligible').isDisabled(),true);
 await tool.locator('.miniReadCard').tap();
 assert.equal(await page.locator('.miniReadDialog[open] img').getAttribute('alt'),'Amulett der Tapferkeit');
 await page.locator('.miniReadDialog[open] .miniReadClose').tap();
 assert.equal(await dialog.locator('.miniDraftSlot img').count(),0);
 await item.locator('.miniPoolEligible').tap();
 assert.equal(await dialog.locator('.miniDraftSlot img').count(),1);
 await tool.locator('.miniReadCard').tap();
 await page.keyboard.press('Escape');
 await page.locator('.miniReadDialog').waitFor({state:'detached'});
 assert.equal(await dialog.evaluate(el=>el.open),true);
 assert.equal(await dialog.locator('.miniDraftSlot img').count(),1);
 assert.equal(await page.evaluate(()=>window.selectionResult),null);
 await tool.locator('.miniPoolEligible').tap();
 await dialog.locator('[data-draft-confirm]').tap();
 await confirmReveal();
 await page.waitForFunction(()=>window.selectionResult!==null);
 assert.ok((await page.evaluate(()=>window.selectionResult.hand)).includes('SVI/171'));
 // The actual option index, not card ID, must remain clickable after a long scroll.
 for(const n of [26,2,1]){
  await start('fang',n);
  await page.locator('.miniBoard [data-seat="0"][data-slot="-1"] .miniCardFace').click();
  await page.locator('#modal [data-mini-choice]').filter({hasText:'Rasanter Reißzahn'}).first().click();
  await confirmReveal();
  const choices=dialog.locator('.miniCardPool [data-mini-choice]');
  await choices.last().waitFor();
  assert.equal(await choices.count(),n);
  await choices.last().click();
  await page.waitForFunction(()=>!document.querySelector('.miniBoard'));
 }
 await start('vacuum');await playTrainer('Nirgendwo-Sauger');
 // Cost and removal are two distinct decisions.
 await dialog.locator('.miniPoolEligible:enabled:visible').first().click();
 await dialog.locator('[data-draft-confirm]').click();
 const tools=dialog.locator('.miniVacuumPair');
 await tools.first().waitFor();assert.equal(await tools.count(),3);
 const target=dialog.getByRole('button',{name:/Gegnerisches Pokémon · Bankplatz 1/});
 assert.equal(await target.locator('img').count(),2);await target.click();
 await page.waitForFunction(()=>window.selectionResult?.foeLost.includes('PAL/173'));
 assert.deepEqual(await page.evaluate(()=>window.selectionResult.tools),['PAL/173','PAL/173',null]);
 for(const [mode,name,count] of [['retrieval','Energie-Zugewinn',2],['palpad','Adressbuch',2],['superior','Hochwertiger Energie-Zugewinn',4],['arven','Pepper',2]]){
  await start(mode);await playTrainer(name);
  if(mode==='superior'){
   await dialog.locator('.miniDraftSlot').first().waitFor();
   assert.equal(await dialog.locator('.miniDraftSlot').count(),2);
   for(let i=0;i<2;i++)await dialog.locator('.miniPoolEligible:enabled:visible').first().click();
   await dialog.locator('[data-draft-confirm]').click();
  }
  await dialog.locator('.miniDraftSlot').first().waitFor();
  assert.equal(await dialog.locator('.miniDraftSlot').count(),count,mode);
  if(mode==='arven'){
   await dialog.locator('.miniPoolEligible').filter({hasText:'Energie-Zugewinn'}).click();
   await dialog.locator('.miniPoolEligible').filter({hasText:'Amulett der Tapferkeit'}).click();
  }else for(let i=0;i<count;i++)await dialog.locator('.miniPoolEligible:enabled:visible').first().click();
  await dialog.locator('[data-draft-confirm]').click();
  await confirmReveal();
  await page.waitForFunction(()=>window.selectionResult!==null);
  const result=await page.evaluate(()=>window.selectionResult);
  if(mode==='retrieval')assert.equal(result.hand.filter(id=>id==='SVE/3').length,2);
  if(mode==='palpad')assert.equal(result.deck.filter(id=>id==='OBF/186').length,2);
  if(mode==='superior')assert.equal(result.hand.filter(id=>id==='SVE/3').length,2);
  if(mode==='arven')assert.ok(result.hand.includes('SVI/171')&&result.hand.includes('PAL/173'));
 }
 for(const n of [1,4]){
  await start('bax',n);await page.locator('.miniBoard [data-seat="0"][data-slot="-1"] .miniCardFace').click();
  await page.locator('#modal [data-mini-choice]').filter({hasText:/Unfassbare Kälte/i}).first().click();
  const add=dialog.getByRole('button',{name:'Energie hinzufügen'});
  await add.first().waitFor();
  await dialog.locator('.miniAllocationRows [data-mini-read-card]').first().tap();
  await page.locator('.miniReadDialog[open] .miniReadClose').tap();
  assert.equal(await dialog.locator('output').first().innerText(),'0');
  for(let i=0;i<n;i++)await add.nth(i%2).click();
  await dialog.getByRole('button',{name:'Energien anlegen',exact:true}).click();
  await page.waitForFunction(n=>window.selectionResult?.energy.flat().length===n,n);
  assert.deepEqual(await page.evaluate(()=>window.selectionResult.energy.map(a=>a.length)),[Math.ceil(n/2),Math.floor(n/2)]);
 }
 const desktop=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
 desktop.on('pageerror',e=>errors.push(e.message));
 await desktop.route('**/*',route=>route.request().resourceType()==='image'?route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="140"/>'}):route.continue());
 await desktop.goto(origin);await desktop.waitForFunction(()=>typeof window.startSelectionFixture==='function');
 await start('arven',0,desktop);await playTrainer('Pepper',desktop);
 const desktopDialog=desktop.locator('.miniEffectDialog');
 await desktopDialog.locator('.miniDraftSlot').first().waitFor();
 const desktopEye=desktopDialog.locator('[data-mini-read-card="SVI/171"]');
 await desktopEye.focus();await desktop.keyboard.press('Enter');
 const desktopPreview=desktop.locator('.miniReadDialog[open]');
 await desktopPreview.waitFor();assert.ok((await desktopPreview.locator('img').boundingBox()).width>380);
 await desktop.keyboard.press('Escape');await desktopPreview.waitFor({state:'detached'});
 assert.ok(await desktopEye.evaluate(el=>el===document.activeElement));
 assert.equal(await desktopDialog.locator('.miniDraftSlot img').count(),0);
 await desktop.close();
 await start('fortune');await playTrainer('Banditenschwestern');
 await dialog.locator('.miniPublicCards').waitFor();
 assert.equal(await dialog.locator('[data-mini-revealed]').count(),5);
 await confirmReveal();await page.waitForFunction(()=>window.selectionResult!==null);
 assert.deepEqual(errors,[]);
});
