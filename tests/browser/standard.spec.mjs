import {test,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
test('Standard setup, coin, opening board and deck library',async({page})=>{
 test.setTimeout(120000);
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Browser runtime error:',e.message);});
 await page.route('**/api/**',route=>route.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(async()=>{
   // Use the real page's global UI helpers, without modifying production access controls.
   const home=document.getElementById('home');home.replaceChildren();
   const mount=document.createElement('section');home.append(mount);
   const {mountMiniTcgSetup}=await import('/src/mini-tcg-board.js');
   mountMiniTcgSetup(mount,()=>{},'standard');
 });
 await expect(page.locator('select[name=own] option')).toHaveCount(9);
 await expect(page.locator('select[name=own] option[value="dragapult-hammers"]')).toHaveText('Katapuldra-ex / Hammer');
 await page.selectOption('select[name=own]','random');
 await page.evaluate(()=>{Math.random=()=>0.01;});
 await page.selectOption('select[name=opponent]','mega-excadrill');
 await mkdir('browser-artifacts',{recursive:true});
 await page.screenshot({path:'browser-artifacts/01-setup.png',fullPage:true});
 await page.getByRole('button',{name:'Partie starten'}).click();
 await expect(page.getByRole('heading',{name:'Kopf oder Zahl?'})).toBeVisible();
 await expect(page.locator('.miniCoinDeck')).toHaveText('Dein Deck: Katapuldra-ex / Hammer');
 await page.screenshot({path:'browser-artifacts/02-coin.png'});
 await page.evaluate(()=>{let seed=314159;let first=true;Math.random=()=>{if(first){first=false;return 0.25;}seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};});
 await page.getByRole('button',{name:'Kopf',exact:true}).click();
 const startChoice=page.getByRole('button',{name:'Ich beginne',exact:true});
 await expect(startChoice.or(page.locator('.standardTcgField')).first()).toBeVisible({timeout:20000});
 if(await startChoice.isVisible()){await expect(page.locator('.miniCoinDeck')).toHaveText('Dein Deck: Katapuldra-ex / Hammer');await startChoice.click();}
 else console.log('Computer won coin; Stalobor chooses second.');
 await expect(page.locator('.standardTcgField')).toBeVisible({timeout:30000});
 await expect(page.locator('.matchClock')).toHaveCount(0);
 await expect(page.locator('[data-seat="0"][data-slot="-1"]')).toBeVisible();
 // Finish the actual opening through the same drag/drop controls as a player.
 for(let i=0;i<30;i++){
   if(await page.locator('.miniNotice').textContent()==='Du bist am Zug.')break;
   const dialog=page.locator('.miniEffectDialog[open] [data-mini-choice]').first();
   if(await dialog.isVisible()){await dialog.click();continue;}
   const notice=await page.locator('.miniNotice').textContent();
   if(notice.includes('aktives Basis-Pokémon')){
     const card=page.locator('[data-mini-hand].miniCanPlay').first();
     if(await card.isVisible()){
       const from=await card.boundingBox(),to=await page.locator('[data-seat="0"][data-slot="-1"]').boundingBox();
       await page.mouse.move(from.x+from.width/2,from.y+from.height/2);
       await page.mouse.down();await page.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:12});await page.mouse.up();
     }
   }else{
     const confirm=page.getByRole('button',{name:'Aufstellung bestätigen'});
     if(await confirm.isVisible())await confirm.click();
     else if(await page.locator('.miniMessageActions [data-mini-choice]').first().isVisible())await page.locator('.miniMessageActions [data-mini-choice]').first().click();
   }
   await page.waitForTimeout(750);
 }
 await expect(page.locator('.miniNotice')).toHaveText('Du bist am Zug.',{timeout:30000});
 await expect(page.locator('.miniYourPrices .miniPrize')).toHaveCount(6);
 await expect(page.locator('.miniOpponentPrices .miniPrize')).toHaveCount(6);
 await expect(page.locator('[data-seat="0"][data-slot="-1"] .miniCardFace')).toBeVisible();
 await expect(page.locator('[data-seat="1"][data-slot="-1"] .miniCardFace')).toBeVisible();
 await page.evaluate(async()=>{await Promise.race([Promise.all([...document.querySelectorAll('.standardTcgField img')].map(img=>img.decode().catch(()=>{}))),new Promise(r=>setTimeout(r,12000))]);});
 console.log('Opening unavailable images:',JSON.stringify(await page.locator('.standardTcgField img').evaluateAll(imgs=>imgs.filter(i=>!i.complete||!i.naturalWidth).map(i=>i.src))));
 await page.screenshot({path:'browser-artifacts/03-board.png',fullPage:true});
 await page.setViewportSize({width:412,height:915});
 await page.screenshot({path:'browser-artifacts/04-mobile.png',fullPage:true});
 await page.locator('[data-mini-leave]').click();
 await page.evaluate(async()=>{
   const home=document.getElementById('home');home.replaceChildren();
   const {mountStandardDeckLibrary}=await import('/src/standard-tcg-library.js');
   mountStandardDeckLibrary(home);
 });
 await expect(page.locator('#home details')).toHaveCount(8);
 await page.locator('#home details summary').first().click();
 const firstDeck=page.locator('#home details').first();
 await expect(firstDeck.locator('summary')).toHaveText('Katapuldra-ex / Hammer');
 const tile=firstDeck.locator('[data-standard-card="ASC/158"]');
 await expect(tile.locator('.deckLibraryQuantity')).toHaveText('4');
 await expect(tile.locator('.deckLibraryCardName')).toBeVisible();
 await tile.click();
 await expect(page.locator('.deckLibraryDetail img')).toBeVisible();
 await page.locator('#modal').evaluate(d=>d.close());
 await page.screenshot({path:'browser-artifacts/05-library.png',fullPage:true});
 expect(errors).toEqual([]);
});

test('Standard expanded bench and stadium visual fixture',async({page})=>{
 test.setTimeout(60000);
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Browser runtime error:',e.message);});
 await page.route('**/api/**',route=>route.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(async()=>{
   const {renderMiniTcgOnline}=await import('/src/mini-tcg-board.js');
   const {MINI_DECK_CARDS:cards}=await import('/src/mini-tcg-catalog.js');
   const tera=Object.keys(cards).find(id=>cards[id].tera);
   if(!tera)throw Error('No Tera Pokémon in catalog');
   let next=1;
   const unit=(id,owner)=>({id:next++,owner,stack:[id],energy:[],tool:null,damage:0,putOnTurn:0,evolvedTurn:0});
   const p=(owner,deckId)=>({index:owner,deckId,active:unit(tera,owner),bench:Array.from({length:8},(_,i)=>i<4?unit('MEG/54',owner):null),hand:owner?[]:['MEE/5','MEG/127','ASC/158'],handCount:3,deckCount:45,prizeCount:6,discard:[],knownBottom:[]});
   // Rendering fixture only: not a multiplayer feature or proof of a legal game history.
   const fixture={id:'visual-standard-fixture',you:0,names:['Testspieler','Computer'],serverNow:Date.now(),revision:1,sequence:1,phase:'play',paused:false,turn:0,game:{format:'standard',turn:4,current:0,players:[p(0,'dragapult-hammers'),p(1,'mega-excadrill')],stadium:{id:'SCR/131',owner:0}},decision:null,motion:[],startAt:Date.now(),actionAt:Date.now()+30000,endAt:Date.now()+1800000};
   renderMiniTcgOnline({...fixture},()=>{});
   window.changeTestStadium=id=>{fixture.revision++;fixture.sequence++;fixture.game={...fixture.game,stadium:id?{id,owner:0}:null};renderMiniTcgOnline({...fixture},()=>{});};
 });
 await expect(page.locator('.standardTcgField .miniBenchExpanded')).toHaveCount(2);
 await expect(page.locator('.miniYourBench [data-slot]')).toHaveCount(8);
 await expect(page.locator('.miniOpponentBench [data-slot]')).toHaveCount(8);
 await expect(page.locator('.miniFullMat svg image')).toHaveCount(1);
 await expect(page.locator('.standardTcgField > .miniZone')).toHaveCount(0);
 await expect(page.locator('.miniFullMat svg')).toHaveCSS('opacity','0.4');
 await expect(page.locator('.miniFullMat svg')).toHaveAttribute('preserveAspectRatio','xMidYMid meet');
 await expect(page.locator('[data-mini-stadium]')).toBeVisible();
 await mkdir('browser-artifacts',{recursive:true});
 await expect(page.locator('.actionClock')).toHaveText(/^\d+:\d{2}$/);
 await page.evaluate(async()=>{
   await Promise.race([Promise.all([...document.querySelectorAll('.standardTcgField img')].map(img=>img.decode().catch(()=>{}))),new Promise(r=>setTimeout(r,12000))]);
 });
 await page.waitForTimeout(1000);
 const missing=await page.locator('.standardTcgField img').evaluateAll(imgs=>imgs.filter(i=>!i.complete||!i.naturalWidth).map(i=>i.src));
 console.log('Expanded fixture unavailable images:',JSON.stringify(missing));
 await page.screenshot({path:'browser-artifacts/06-expanded-stadium.png',fullPage:true});
 await page.setViewportSize({width:412,height:915});
 await page.screenshot({path:'browser-artifacts/07-expanded-mobile.png',fullPage:true});
 const original=await page.locator('.miniFullMat svg image').getAttribute('href');
 await page.evaluate(()=>window.changeTestStadium('MEG/127'));
 await expect(page.locator('.miniFullMat svg image')).not.toHaveAttribute('href',original);
 await expect(page.locator('.miniFullMat svg')).toHaveCSS('opacity','0.4');
 await page.evaluate(()=>window.changeTestStadium(null));
 await expect(page.locator('.miniFullMat svg')).toHaveCount(0);
 await expect(page.locator('.miniFullMat')).toHaveCSS('background-image','none');
 await expect(page.locator('[data-mini-stadium]')).toHaveCount(0);
 await page.evaluate(()=>window.changeTestStadium('SCR/131'));
 await expect(page.locator('.miniFullMat svg image')).toHaveAttribute('href',original);
 expect(errors).toEqual([]);
});

test('adaptive playable hand: all cards fit and sideways drag can be cancelled',async({browser})=>{
 const context=await browser.newContext({viewport:{width:412,height:915},hasTouch:true,isMobile:true});
 const page=await context.newPage();
 try{
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(async()=>{
  const {renderMiniTcgOnline}=await import('/src/mini-tcg-board.js');
  const unit=(id,owner)=>({id:owner+1,owner,stack:[id],energy:[],tool:null,damage:0,putOnTurn:0,evolvedTurn:0});
  const hand=Array(14).fill('MEE/5');
  const p=(owner)=>({index:owner,deckId:'dragapult-hammers',active:unit('ASC/158',owner),bench:Array(5).fill(null),hand:owner?[]:hand,handCount:14,deckCount:35,prizeCount:6,discard:[],knownBottom:[]});
  window.testPlayed=[];
  renderMiniTcgOnline({id:'hand-gesture-fixture',you:0,names:['Test','Computer'],serverNow:Date.now(),revision:1,sequence:1,phase:'play',paused:false,turn:0,game:{format:'standard',turn:4,current:0,players:[p(0),p(1)],stadium:null},decision:{prompt:'action',options:hand.map((card,index)=>({kind:'attach',card,index,target:1}))},motion:[],startAt:Date.now(),actionAt:Date.now()+30000,endAt:Date.now()+1800000},(kind,body)=>window.testPlayed.push({kind,body}));
 });
 const strip=page.locator('.miniOwnHandCards');
 await expect(page.locator('[data-mini-hand].miniCanPlay')).toHaveCount(14);
 await expect.poll(()=>strip.evaluate(e=>!!e.firstElementChild.style.getPropertyValue('--adaptive-card-width'))).toBe(true);
 const cards=page.locator('[data-mini-hand]');
 expect(await strip.evaluate(e=>{const b=e.getBoundingClientRect();return [...e.querySelectorAll('button')].every(c=>{const r=c.getBoundingClientRect();return r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1;});})).toBe(true);
 const b=await cards.nth(2).boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-40,y,{steps:5});
 await expect(page.locator('.miniDragGhost')).toHaveCount(1);
 await page.mouse.move(1,1);await page.mouse.up();
 await expect(page.locator('.miniDragGhost')).toHaveCount(0);
 expect(await page.evaluate(()=>window.testPlayed.length)).toBe(0);
 }finally{await context.close();}
});

for(const mode of ['catch','mes']){
 test(mode+' adaptive hand fits and recovers from cancelled touch',async({browser})=>{
 const context=await browser.newContext({viewport:{width:412,height:915},hasTouch:true,isMobile:true});
 const page=await context.newPage();
 try{
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(mode=>{
  window.testPlayed=[];
  if(mode==='catch'){
   const hand=Array.from({length:20},(_,i)=>({id:i+1,type:'grass'}));
   document.getElementById('home').hidden=true;document.getElementById('arena').hidden=false;
   render({state:{winner:null,turn:0,goal:{points:6},players:[{hand,caught:[]},{hand:[],caught:[]}],board:data.pokemon.slice(0,4).map(card=>({card,attached:[[],[]]})),discard:[]},canPlay:()=>true,play:(...a)=>window.testPlayed.push(a),logs:[]});
  }else{
   const engine=MESEngine.create(['grass','lightning'],0);
   engine.state.players[0].hand=Array.from({length:20},(_,i)=>({...MESEngine.cards.Myrapla,id:100+i}));
   const players=engine.state.players.map(p=>({...p,deckCount:p.deck.length,handCount:p.hand.length}));
   TCGMESOnline.render(document.body,{id:'mes-hand-fixture',you:0,names:['Test','Computer'],serverNow:Date.now(),revision:1,phase:'play',paused:false,turn:0,round:2,game:{players,pending:null},legal:engine.legal(),startAt:Date.now()-1000,actionAt:Date.now()+30000,endAt:Date.now()+900000},(...a)=>window.testPlayed.push(a));
  }
 },mode);
 const strip=page.locator(mode==='catch'?'#hand':'#mesOnlineHand');
 const cards=strip.locator(mode==='catch'?'.handcard':'.mesHandCard');
 await expect(cards).toHaveCount(20);
 await expect.poll(()=>strip.evaluate(e=>!!e.style.getPropertyValue('--adaptive-card-width'))).toBe(true);
 expect(await strip.evaluate(e=>{const b=e.getBoundingClientRect();return [...e.querySelectorAll('.handcard,.mesHandCard')].every(c=>{const r=c.getBoundingClientRect();return r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1;});})).toBe(true);
 const b=await cards.nth(1).boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
 const session=await context.newCDPSession(page);
 for(let i=0;i<2;i++){
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+20,y}]});
  await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  await expect(page.locator('.ghost,.mesGhost')).toHaveCount(0);
 }
 expect(await page.evaluate(()=>window.testPlayed.length)).toBe(0);
 }finally{await context.close();}
 });
}

test('capture actual German Standard Pokemon scans for manual hitbox measurement',async({page})=>{
 test.setTimeout(120000);
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await mkdir('browser-artifacts/card-scans',{recursive:true});
 const scans=await page.evaluate(async()=>{
   const {MINI_DECK_CARDS:cards}=await import('/src/mini-tcg-catalog.js');
   const {miniCardActionAreas}=await import('/src/mini-tcg-card-areas.js');
   return Object.entries(cards).filter(([id,c])=>c.kind==='pokemon'&&(miniCardActionAreas(id)?.provisional||['ASC/158','ASC/159'].includes(id))).map(([id,c])=>({id,url:c.image}));
 });
 const missing=[];
 for(let i=0;i<scans.length;i+=8){
   await page.evaluate(batch=>{
     document.body.innerHTML='<main id="scan-sheet" style="display:grid;grid-template-columns:repeat(4,260px);gap:10px;padding:10px;background:#fff;color:#111;width:max-content"></main>';
     document.body.style.overflow='auto';
     for(const c of batch){const f=document.createElement('figure');f.style.margin='0';const t=document.createElement('figcaption');t.textContent=c.id;const im=document.createElement('img');im.src=c.url;im.dataset.id=c.id;im.style.cssText='display:block;width:260px;height:auto;aspect-ratio:23/32;object-fit:contain';f.append(t,im);document.querySelector('#scan-sheet').append(f);}
   },scans.slice(i,i+8));
   await page.evaluate(async()=>{await Promise.race([Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))),new Promise(r=>setTimeout(r,10000))]);});
   missing.push(...await page.locator('#scan-sheet img').evaluateAll(imgs=>imgs.filter(i=>!i.naturalWidth).map(i=>i.dataset.id)));
   await page.locator('#scan-sheet').screenshot({path:'browser-artifacts/card-scans/sheet-'+String(i/8+1).padStart(2,'0')+'.png'});
 }
 console.log('Scan inventory:',scans.length,'missing:',JSON.stringify(missing));
});

test('Catch repeatedly plays cards after interrupted drag and refreshed board',async({browser})=>{
 const context=await browser.newContext({viewport:{width:412,height:915},hasTouch:true,isMobile:true});
 const page=await context.newPage();
 try{
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(()=>{
  window.testPlayed=[];
  const hand=Array.from({length:20},(_,i)=>({id:i+1,type:'grass'}));
  const state={winner:null,turn:0,goal:{points:6},players:[{hand,caught:[]},{hand:[],caught:[]}],board:data.pokemon.slice(0,4).map(card=>({card,attached:[[],[]]})),discard:[]};
  document.getElementById('home').hidden=true;document.getElementById('arena').hidden=false;
  window.repaintCatch=()=>render({state,canPlay:()=>state.turn===0,play:(id,slot)=>{window.testPlayed.push([id,slot]);state.players[0].hand=state.players[0].hand.filter(c=>c.id!==id);state.turn=1;window.repaintCatch();},logs:[]});
  window.nextCatchTurn=()=>{state.turn=0;window.repaintCatch();};
  window.repaintCatch();
 });
 const cards=page.locator('#hand .handcard');
 const target=page.locator('#board .slot').first();
 for(let n=0;n<3;n++){
  await expect(cards).toHaveCount(20-n);
  await expect.poll(()=>page.locator('#hand').evaluate(e=>!!e.style.getPropertyValue('--adaptive-card-width'))).toBe(true);
  const first=await cards.first().boundingBox();
  const x=first.x+first.width/2,y=first.y+first.height/2;
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+20,y,{steps:5});
  await expect(page.locator('.ghost')).toHaveCount(1);
  await page.evaluate(()=>window.repaintCatch());
  await expect(page.locator('.ghost')).toHaveCount(0);
  await page.mouse.up();
  const last=await cards.last().boundingBox(),to=await target.boundingBox();
  await page.mouse.move(last.x+last.width/2,last.y+last.height/2);await page.mouse.down();
  await page.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:12});await page.mouse.up();
  await expect.poll(()=>page.evaluate(()=>window.testPlayed.length)).toBe(n+1);
  await expect(page.locator('.ghost')).toHaveCount(0);
  await page.evaluate(()=>window.nextCatchTurn());
 }
 expect(await page.evaluate(()=>window.testPlayed)).toEqual([[20,0],[19,0],[18,0]]);
 }finally{await context.close();}
});

test('Catch adaptive hand fits 2 to 30 cards in portrait and landscape and plays from every row',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(()=>{
  window.testPlayed=[];
  document.getElementById('home').hidden=true;document.getElementById('arena').hidden=false;
  window.catchHandFixture=n=>render({state:{winner:null,turn:0,goal:{points:6},players:[{hand:Array.from({length:n},(_,i)=>({id:i+1,type:'grass'})),caught:[]},{hand:[],caught:[]}],board:data.pokemon.slice(0,4).map(card=>({card,attached:[[],[]]})),discard:[]},canPlay:()=>true,play:(id,slot)=>window.testPlayed.push([id,slot]),logs:[]});
 });
 for(const viewport of [{width:412,height:915},{width:915,height:412},{width:1280,height:800}]){
  await page.setViewportSize(viewport);
  for(const n of [2,5,10,15,20,30]){
   await page.evaluate(n=>window.catchHandFixture(n),n);
   const hand=page.locator('#hand');
   await expect.poll(()=>hand.evaluate(e=>{const b=e.getBoundingClientRect();return [...e.querySelectorAll('.handcard')].every(c=>{const r=c.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1;});})).toBe(true);
   const rows=await hand.locator('.handcard').evaluateAll(cs=>{const seen=new Set();return cs.flatMap((c,i)=>{const y=Math.round(c.getBoundingClientRect().top);if(seen.has(y))return [];seen.add(y);return [i];});});
   for(const i of rows){
    const b=await hand.locator('.handcard').nth(i).boundingBox(),t=await page.locator('#board .slot').first().boundingBox();
    const before=await page.evaluate(()=>window.testPlayed.length);
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.mouse.move(t.x+t.width/2,t.y+t.height/2,{steps:8});await page.mouse.up();
    await expect.poll(()=>page.evaluate(()=>window.testPlayed.length)).toBe(before+1);
    expect(await page.evaluate(()=>window.testPlayed.at(-1))).toEqual([i+1,0]);
   }
  }
 }
});

test('Catch fallback selects target, cancels and rejects stale hand selection',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(()=>{
  window.testPlayed=[];
  document.getElementById('home').hidden=true;document.getElementById('arena').hidden=false;
  const state={winner:null,turn:0,goal:{points:6},players:[{hand:[{id:1,type:'grass'}],caught:[]},{hand:[],caught:[]}],board:data.pokemon.slice(0,4).map(card=>({card,attached:[[],[]]})),discard:[]};
  window.paintBackupCatch=()=>render({state,canPlay:()=>state.turn===0,play:(...a)=>window.testPlayed.push(a),logs:[]});
  window.paintBackupCatch();
 });
 const card=page.locator('#hand .handcard'),button=page.getByRole('button',{name:'Karte spielen',exact:true});
 await card.click();await button.click();
 await expect(page.locator('.catchPickTarget')).toHaveCount(4);
 await page.locator('#catchCancelTarget').click();
 await expect(page.locator('.catchPickTarget')).toHaveCount(0);
 await card.click();await button.click();await page.locator('#board .slot').nth(2).click();
 expect(await page.evaluate(()=>window.testPlayed)).toEqual([[1,2]]);
 await card.click();await button.click();await page.evaluate(()=>window.paintBackupCatch());
 await expect(page.locator('.catchPickTarget')).toHaveCount(0);
 expect(await page.evaluate(()=>window.testPlayed.length)).toBe(1);
});

test('MES online fallback uses only legal targets and rejects obsolete revision',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(()=>{
  window.testPlayed=[];
  const engine=MESEngine.create(['grass','lightning'],0);
  engine.state.players[0].hand=[{...MESEngine.cards.Myrapla,id:100}];
  const players=engine.state.players.map(p=>({...p,deckCount:p.deck.length,handCount:p.hand.length}));
  window.paintBackupMES=revision=>TCGMESOnline.render(document.body,{id:'mes-backup',you:0,names:['Test','Computer'],serverNow:Date.now(),revision,phase:'play',paused:false,turn:0,round:2,game:{players,pending:null},legal:[{kind:'play',id:100,i:1}],startAt:Date.now()-1000,actionAt:Date.now()+30000,endAt:Date.now()+900000},(...a)=>window.testPlayed.push(a));
  window.paintBackupMES(1);
 });
 const card=page.locator('#mesOnlineHand .mesHandCard'),button=page.getByRole('button',{name:'Karte spielen',exact:true});
 await card.click();await button.click();
 await expect(page.locator('.mesBackupTarget')).toHaveCount(1);
 await expect(page.locator('.mesBackupTarget')).toContainText('Bankplatz 2');
 await page.getByRole('button',{name:'Abbrechen',exact:true}).click();
 expect(await page.evaluate(()=>window.testPlayed.length)).toBe(0);
 await card.click();await button.click();await page.locator('.mesBackupTarget').click();
 expect(await page.evaluate(()=>window.testPlayed[0])).toEqual(['play',{revision:1,action:{kind:'play',id:100,i:1}}]);
 await card.click();await button.click();await page.evaluate(()=>window.paintBackupMES(2));
 await page.locator('.mesBackupTarget').click();
 expect(await page.evaluate(()=>window.testPlayed.length)).toBe(1);
});

test('MES fallback plays basic, evolution, potion, switch and energy with real engine',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(()=>{
  const engine=MESEngine.create(['grass','lightning'],0),p=engine.state.players[0];
  const energy=[...p.hand,...p.deck].find(c=>c.kind==='energy');
  p.hand=['Myrapla','Duflor','Trank','Tausch'].map((name,i)=>({...MESEngine.cards[name],id:100+i}));
  p.hand.push({...energy,id:104});p.active.damage=30;
  let revision=1;
  window.mesBackupEngine=engine;
  function paint(){
   const players=engine.state.players.map(p=>({...p,deckCount:p.deck.length,handCount:p.hand.length}));
   TCGMESOnline.render(document.body,{id:'mes-real-actions',you:0,names:['Test','Computer'],serverNow:Date.now(),revision,phase:'play',paused:false,turn:0,round:2,game:{players,pending:null},legal:engine.legal(),startAt:Date.now()-1000,actionAt:Date.now()+30000,endAt:Date.now()+900000},(kind,body)=>{
    if(kind!=='play'||body.revision!==revision||!engine.act(body.action))throw Error('Invalid fallback action');
    revision++;paint();
   });
  }
  paint();
 });
 for(const [id,label,count] of [[100,'Bankplatz 1',3],[101,'Bankplatz 1',1],[102,'Aktives Pokémon',1],[103,'Bankplatz 1',1],[104,'Energiezone',1]]){
  await page.locator('#mesOnlineHand [data-id="'+id+'"]').click();
  await page.getByRole('button',{name:'Karte spielen',exact:true}).click();
  await expect(page.locator('.mesBackupTarget')).toHaveCount(count);
  await page.locator('.mesBackupTarget').filter({hasText:label}).click();
  await expect(page.locator('#mesOnlineHand [data-id="'+id+'"]')).toHaveCount(0);
 }
 const result=await page.evaluate(()=>{const p=window.mesBackupEngine.state.players[0];return {active:p.active.cards.at(-1).name,bench:p.bench[0].cards.at(-1).name,damage:p.bench[0].damage,energy:p.energy.length,discard:p.discard.map(c=>c.name)}});
 expect(result).toEqual({active:'Duflor',bench:'Bisasam',damage:0,energy:2,discard:['Trank','Tausch']});
});

test('Local MES tutorial accepts fallback for energy, basic, evolution, potion and switch',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 for(const [lesson,label,count] of [[1,'Energiezone',1],[4,'Bankplatz 1',3],[5,'Aktives Pokémon',1],[6,'Aktives Pokémon',1],[7,'Bankplatz 1',1]]){
  await page.evaluate(()=>window.openMESTutorial());
  await page.locator('[data-training="'+lesson+'"]').click();
  await page.locator('#goTraining').click();
  await page.locator('#mesHand .mesHandCard').click();
  await page.getByRole('button',{name:'Karte spielen',exact:true}).click();
  await expect(page.locator('.mesBackupTarget')).toHaveCount(count);
  await page.locator('.mesBackupTarget').filter({hasText:label}).click();
  await expect(page.locator('#mesHand .mesHandCard')).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Super gemacht!'})).toBeVisible();
  await page.locator('#trainingExit').click();
 }
});

test('Mini TCG both seats transition to a fresh tiebreaker coin screen and three prizes',async({page})=>{
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Browser runtime error:',e.message);});
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(async()=>{
  const {renderMiniTcgOnline,stopMiniTcgOnline}=await import('/src/mini-tcg-board.js');
  window.tiebreakActions=[];
  window.tiebreakFixture=(seat,stage)=>{
   const now=Date.now();
   const p=owner=>({index:owner,deckId:'fire',active:{id:owner+1,owner,stack:['BRS/24'],energy:[],damage:0},bench:Array(3).fill(null),hand:owner===seat?['HS/116']:[],handCount:1,deckCount:22,prizeCount:3,discard:[]});
   const coin=stage===1;
   renderMiniTcgOnline({id:'tiebreak-fixture-'+seat,you:seat,names:['A','B'],serverNow:now,revision:stage+1,sequence:stage+1,phase:coin?'coin':'play',paused:false,turn:0,tiebreaker:stage>0,coinDeadline:now+30000,coin:coin?null:{choice:'heads',result:'heads'},game:coin?null:{turn:2,current:0,tiebreaker:stage>0,players:[p(0),p(1)],stadium:null},decision:null,motion:[],startAt:now-1000,actionAt:now+30000,endAt:now+900000},(kind,body)=>window.tiebreakActions.push({kind,body}));
  };
  window.stopTiebreakFixture=stopMiniTcgOnline;
 });
 for(const seat of [0,1]){
  await page.evaluate(seat=>window.tiebreakFixture(seat,0),seat);
  await expect(page.locator('.miniYourPrices .miniPrize')).toHaveCount(3);
  await page.evaluate(seat=>window.tiebreakFixture(seat,1),seat);
  await expect(page.getByRole('heading',{name:'Gleichstand – Entscheidungsspiel'})).toBeVisible();
  await expect(page.locator('.miniDragGhost')).toHaveCount(0);
  const coin=page.getByRole('button',{name:'Kopf',exact:true});
  if(seat===0){await expect(coin).toBeEnabled();await coin.click();}
  else await expect(coin).toBeDisabled();
  await page.evaluate(seat=>window.tiebreakFixture(seat,2),seat);
  await expect(page.locator('.miniHeader h1')).toHaveText('Kleines TCG · Entscheidungsspiel');
  await expect(page.locator('.miniYourPrices .miniPrize')).toHaveCount(3);
  await expect(page.locator('.miniOpponentPrices .miniPrize')).toHaveCount(3);
  await page.evaluate(()=>window.stopTiebreakFixture());
 }
 expect(await page.evaluate(()=>window.tiebreakActions.map(a=>a.kind))).toEqual(['coin']);
 expect(errors).toEqual([]);
});

test('Local Standard remains playable without any deadline',async({page})=>{
 test.setTimeout(120000);
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Browser runtime error:',e.message);});
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(async()=>{
  const home=document.getElementById('home');home.replaceChildren();
  const {mountMiniTcgSetup}=await import('/src/mini-tcg-board.js');
  mountMiniTcgSetup(home,()=>{},'standard');
  let seed=314159;Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
 });
 await page.selectOption('select[name=own]','dragapult-hammers');
 await page.selectOption('select[name=opponent]','mega-excadrill');
 await page.getByRole('button',{name:'Partie starten'}).click();
 const toss=async()=>{
  await expect(page.getByRole('heading',{name:'Kopf oder Zahl?'})).toBeVisible();
  await page.getByRole('button',{name:'Kopf',exact:true}).click();
  const first=page.getByRole('button',{name:'Ich beginne',exact:true});
  await expect(first.or(page.locator('.standardTcgField')).first()).toBeVisible({timeout:20000});
  if(await first.isVisible())await first.click();
  await expect(page.locator('.standardTcgField')).toBeVisible({timeout:30000});
 };
 await toss();
 await page.evaluate(()=>{const original=Date.now.bind(Date);Date.now=()=>original()+1801000;});
 await page.waitForTimeout(1200);
 await expect(page.locator('.standardTcgField')).toBeVisible();
 await expect(page.locator('.miniOnlineTimers')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Neue Partie',exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Entscheidungsspiel starten',exact:true})).toHaveCount(0);
 expect(errors).toEqual([]);
});

test('Background accessories: exact ten-win threshold, mode separation, admin access and image inventory',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(()=>{
  const values=new Map();
  window.TCGStore={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};
  window.TCGAccount={name:'Testtier',online:true,admin:false,testing:false};
  document.getElementById('account').append(new Option('Testtier','Testtier'));
  document.getElementById('account').value='Testtier';
 });
 let wins=9;
 await page.route('**/api/results/backgrounds',r=>r.fulfill({json:{allUnlocked:false,decks:[
  {mode:'mes',variant:'standard',deck:'grass',wins},
  {mode:'tcg',variant:'mini',deck:'fire',wins:99},
  {mode:'tcg',variant:'standard',deck:'dragapult-hammers',wins:10}
 ]}}));
 await page.evaluate(()=>openAccessories());
 const grass=page.locator('[data-equip="background-grass"]'),fire=page.locator('[data-equip="background-fire"]'),dragapult=page.locator('[data-equip="background-dragapult-hammers"]');
 await expect(grass).toContainText('9/10');
 await expect(grass).toBeDisabled();
 await expect(fire).toBeDisabled();
 await expect(dragapult).toBeEnabled();
 wins=10;
 await page.evaluate(()=>openAccessories());
 await expect(grass).toBeEnabled();
 await grass.click();
 await expect(grass).toContainText('Ausgerüstet');
 expect(await page.evaluate(()=>ownBackground())).toBe('accessories/background-grass.webp');
 await page.locator('[data-equip="background-default"]').click();
 expect(await page.evaluate(()=>ownBackground())).toBeNull();
 await page.evaluate(()=>{TCGAccount.admin=true;openAccessories(undefined,false);});
 await expect(page.locator('.accessBackgroundGrid button:not(:disabled)')).toHaveCount(13);
 await expect(page.locator('.accessBackgroundPreview img')).toHaveCount(12);
 await expect.poll(()=>page.locator('.accessBackgroundPreview img').evaluateAll(imgs=>imgs.every(i=>i.complete&&i.naturalWidth>0))).toBe(true);
});

test('Personal TCG mats stay local to each browser and return after a stadium',async({browser})=>{
 const contexts=await Promise.all([browser.newContext(),browser.newContext()]);
 try{
 const pages=await Promise.all(contexts.map(c=>c.newPage()));
 for(const [seat,page] of pages.entries()){
  await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
  await page.goto('http://127.0.0.1:8765/');
  await page.evaluate(seat=>{
   const deck=seat?'fire':'grass',who='Testtier'+seat,id='background-'+deck;
   window.TCGAccount={name:who,online:true,admin:false,testing:false};
   window.TCGStore={getItem:k=>k==='tcg-access:v21:'+who?JSON.stringify({background:id,unlocked:[id]}):null,setItem:()=>{}};
   const account=document.getElementById('account');account.append(new Option(who,who));account.value=who;
  },seat);
  await page.evaluate(async seat=>{
   const {renderMiniTcgOnline}=await import('/src/mini-tcg-board.js');
   const p=owner=>({index:owner,deckId:'dragapult-hammers',active:{id:owner+1,owner,stack:['ASC/158'],energy:[],damage:0},bench:Array(5).fill(null),hand:[],handCount:0,deckCount:40,prizeCount:6,discard:[]});
   let revision=0;
   window.paintPersonalStadium=id=>{
    const now=Date.now();revision++;
    renderMiniTcgOnline({id:'same-fixture',you:seat,names:['A','B'],serverNow:now,revision,sequence:revision,phase:'play',paused:false,turn:0,game:{format:'standard',turn:4,current:0,players:[p(0),p(1)],stadium:id?{id,owner:0}:null},decision:null,motion:[],startAt:now-1000,actionAt:now+30000,endAt:now+1800000},()=>{});
   };
   window.paintPersonalStadium(null);
  },seat);
 }
 for(const [seat,page] of pages.entries()){
  const board=page.locator('.miniBoard');
  const own=seat?'fire':'grass';
  await expect(board).toHaveClass(/personalPlaymat/);
  expect(await board.evaluate(el=>getComputedStyle(el,'::before').backgroundImage)).toContain('background-'+own+'.webp');
  expect(await board.evaluate(el=>getComputedStyle(el,'::before').opacity)).toBe('0.4');
  await page.evaluate(()=>window.paintPersonalStadium('SCR/131'));
  await expect(board).not.toHaveClass(/personalPlaymat/);
  await expect(page.locator('.miniFullMat svg')).toHaveCSS('opacity','0.4');
  await page.evaluate(()=>window.paintPersonalStadium(null));
  await expect(board).toHaveClass(/personalPlaymat/);
  expect(await board.evaluate(el=>getComputedStyle(el,'::before').backgroundImage)).toContain('background-'+own+'.webp');
 }
 }finally{await Promise.all(contexts.map(c=>c.close()));}
});

for(const mode of ['catch','mes','mini','standard']){
 test(mode+' displays the selected personal background on the actual match surface',async({page})=>{
  await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
  await page.goto('http://127.0.0.1:8765/');
  await page.evaluate(async mode=>{
   const who='Testtier',id='background-lightning';
   window.TCGAccount={name:who,online:true,admin:false,testing:false};
   window.TCGStore={getItem:k=>k==='tcg-access:v21:'+who?JSON.stringify({background:id,unlocked:[id]}):null,setItem:()=>{}};
   const account=document.getElementById('account');account.append(new Option(who,who));account.value=who;
   if(mode==='catch'){
    document.getElementById('home').hidden=true;document.getElementById('arena').hidden=false;
    render({state:{winner:null,turn:0,goal:{points:6},players:[{hand:[{id:1,type:'grass'}],caught:[]},{hand:[],caught:[]}],board:data.pokemon.slice(0,4).map(card=>({card,attached:[[],[]]})),discard:[]},canPlay:()=>true,play:()=>{},logs:[]});
   }else if(mode==='mes'){
    const engine=MESEngine.create(['grass','lightning'],0);
    const players=engine.state.players.map(p=>({...p,deckCount:p.deck.length,handCount:p.hand.length}));
    const now=Date.now();
    TCGMESOnline.render(document.body,{id:'mes-mat',you:0,names:['A','B'],serverNow:now,revision:1,phase:'play',paused:false,turn:0,round:2,game:{players,pending:null},legal:engine.legal(),startAt:now-1000,actionAt:now+30000,endAt:now+900000},()=>{});
   }else{
    const {renderMiniTcgOnline}=await import('/src/mini-tcg-board.js');
    const p=owner=>({index:owner,deckId:'fire',active:{id:owner+1,owner,stack:['BRS/24'],energy:[],damage:0},bench:Array(mode==='mini'?3:5).fill(null),hand:[],handCount:0,deckCount:20,prizeCount:mode==='mini'?3:6,discard:[]});
    const now=Date.now();
    renderMiniTcgOnline({id:'mat-'+mode,you:0,names:['A','B'],serverNow:now,revision:1,sequence:1,phase:'play',paused:false,turn:0,game:{format:mode,turn:2,current:0,players:[p(0),p(1)],stadium:null},decision:null,motion:[],startAt:now-1000,actionAt:now+30000,endAt:now+900000},()=>{});
   }
  },mode);
  const board=page.locator(mode==='catch'?'#arena':mode==='mes'?'.mesOnlineArena':'.miniBoard');
  await expect(board).toHaveClass(/personalPlaymat/);
  const style=await board.evaluate(el=>{const s=getComputedStyle(el,'::before');return {image:s.backgroundImage,opacity:s.opacity,pointer:s.pointerEvents};});
  expect(style.image).toContain('background-lightning.webp');
  expect(style.opacity).toBe('0.4');
  expect(style.pointer).toBe('none');
  const imageLoaded=await page.evaluate(async()=>{const im=new Image();im.src=path('accessories/background-lightning.webp');await im.decode();return im.naturalWidth>0;});
  expect(imageLoaded).toBe(true);
 });
}

test('Standard tutorial: fourteen missions, wrong answers, persistent progress and replay',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(async()=>{
  const home=document.getElementById('home');home.replaceChildren();
  const mount=document.createElement('section');home.append(mount);
  const {mountStandardLearning}=await import('/src/standard-tcg-learning.js');
  let progress=[];
  window.mountTutorialTest=()=>mountStandardLearning(mount,{load:()=>progress,save:ids=>{progress=ids;window.savedTutorial=ids}});
  window.mountTutorialTest();
 });
 await expect(page.locator('[data-standard-mission]')).toHaveCount(14);
 const missions=[['setup',1],['turn',0],['evolution',1],['trainers',1],['retreat',0],['starter',1],['rulebox',2],['energy',0],['ace',0],['conditions',0],['counters',1],['optional',0],['interaction',0],['exam',1]];
 for(const [id,correct] of missions){
  await page.locator('[data-standard-mission="'+id+'"]').click();
  await page.locator('[data-standard-answer="'+(correct===0?1:0)+'"]').click();
  await expect(page.locator('.miniLessonFeedback')).toHaveText('Versuche es nochmals.');
  await expect(page.locator('[data-standard-answer="'+correct+'"]')).toBeEnabled();
  await page.locator('[data-standard-answer="'+correct+'"]').click();
  await expect(page.locator('[data-standard-answer="'+correct+'"]')).toBeDisabled();
  await page.locator('[data-standard-back]').click();
  await expect(page.locator('[data-standard-mission="'+id+'"]')).toContainText('Abgeschlossen');
 }
 expect(await page.evaluate(()=>window.savedTutorial)).toEqual(missions.map(x=>x[0]));
 await page.evaluate(()=>window.mountTutorialTest());
 await expect(page.getByText('14 / 14 abgeschlossen',{exact:true})).toBeVisible();
 await page.locator('[data-standard-mission="setup"]').click();
 await expect(page.locator('[data-standard-answer="1"]')).toBeEnabled();
 await page.locator('[data-standard-answer="1"]').click();
 expect(await page.evaluate(()=>window.savedTutorial.length)).toBe(14);
 expect(errors).toEqual([]);
});

test('Aura Jab practical tutorial on real board: failed and successful attempts',async({page})=>{
 test.setTimeout(120000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(async()=>{
  const home=document.getElementById('home');home.replaceChildren();
  const mount=document.createElement('section');home.append(mount);
  const {mountStandardLearning}=await import('/src/standard-tcg-learning.js');
  const {auraJabMission}=await import('/src/standard-tcg-scenarios.js');
  const {startStandardTutorial}=await import('/src/mini-tcg-board.js');
  window.savedTutorial=[];
  mountStandardLearning(mount,{load:()=>window.savedTutorial,save:ids=>{window.savedTutorial=ids;},onPractice:done=>startStandardTutorial(auraJabMission(done),()=>{})});
 });
 async function begin(){
  await page.locator('[data-standard-answer="0"]').click();
  await page.getByRole('button',{name:'Jetzt auf dem Spielfeld üben'}).click();
  await expect(page.locator('.standardTcgField')).toBeVisible();
  await expect(page.locator('.miniOnlineTimers')).toHaveCount(0);
  await expect(page.locator('.miniPracticeHint')).toContainText('Aura-Hieb');
 }
 await page.locator('[data-standard-mission="optional"]').click();
 await begin();
 await page.getByRole('button',{name:'Zug beenden',exact:true}).click();
 await expect(page.locator('.miniLessonFeedback')).toHaveText('Versuche die Mission erneut.');
 expect(await page.evaluate(()=>window.savedTutorial)).toEqual([]);
 await begin();
 await page.locator('.miniYourActive [data-inspect]').click();
 await page.locator('#modal').getByRole('button',{name:'Aura-Hieb',exact:true}).click();
 for(let i=0;i<3;i++){
  const choice=page.locator('.miniEffectDialog[open] .miniPoolEligible:enabled:visible').first();
  await expect(choice).toBeVisible({timeout:20000});
  await choice.click();
  await page.locator('[data-draft-confirm]').click();
  const target=page.locator('.miniYourBench [data-slot="0"] [data-mini-choice]');
  await expect(target).toBeVisible({timeout:20000});
  await target.click();
 }
 await expect(page.locator('.miniLessonFeedback')).toHaveText('Mission geschafft!',{timeout:30000});
 expect(await page.evaluate(()=>window.savedTutorial)).toEqual(['optional']);
 await page.locator('[data-standard-back]').click();
 await expect(page.locator('[data-standard-mission="optional"]')).toContainText('Abgeschlossen');
 expect(errors).toEqual([]);
});

test('Phantom Dive practical tutorial: wrong distribution and successful 4:2 distribution',async({page})=>{
 test.setTimeout(120000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(async()=>{
  const home=document.getElementById('home');home.replaceChildren();
  const mount=document.createElement('section');home.append(mount);
  const {mountStandardLearning}=await import('/src/standard-tcg-learning.js');
  const {STANDARD_PRACTICAL_MISSIONS}=await import('/src/standard-tcg-scenarios.js');
  const {startStandardTutorial}=await import('/src/mini-tcg-board.js');
  window.savedTutorial=[];
  mountStandardLearning(mount,{load:()=>window.savedTutorial,save:ids=>{window.savedTutorial=ids;},practicalIds:Object.keys(STANDARD_PRACTICAL_MISSIONS),onPractice:(done,id)=>startStandardTutorial(STANDARD_PRACTICAL_MISSIONS[id](done),()=>{})});
 });
 await page.locator('[data-standard-mission="counters"]').click();
 async function attempt(first){
  await page.locator('[data-standard-answer="1"]').click();
  await page.getByRole('button',{name:'Jetzt auf dem Spielfeld üben'}).click();
  await expect(page.locator('.standardTcgField')).toBeVisible();
  await expect(page.locator('.miniOnlineTimers')).toHaveCount(0);
  await expect(page.locator('.miniPracticeHint')).toContainText('Phantomsturzflug');
  await page.locator('.miniYourActive [data-inspect]').click();
  await page.locator('#modal').getByRole('button',{name:'Phantomsturzflug',exact:true}).click();
  for(let i=0;i<6;i++){
   const target=page.locator('.miniOpponentBench [data-slot="'+(i<first?0:1)+'"] [data-mini-choice]');
   await expect(target).toBeVisible({timeout:20000});
   await expect(page.locator('.miniCounterTray .miniCounterToken')).toHaveCount(6);
   await expect(page.locator('.miniCounterPreview .miniPlacedCounter')).toHaveCount(i);
   if(i%2===0){
    await page.locator('.miniCounterToken').first().scrollIntoViewIfNeeded();
   const from=await page.locator('.miniCounterToken').first().boundingBox(),to=await target.boundingBox();
    await page.mouse.move(from.x+from.width/2,from.y+from.height/2);
    await page.mouse.down();
    await page.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:12});
    await page.mouse.up();
   }else await target.click();
  }
  await expect(page.locator('.miniCounterPreview .miniPlacedCounter')).toHaveCount(6);
  await page.locator('.miniCounterTray .primary').click();
 }
 await attempt(3);
 await expect(page.locator('.miniLessonFeedback')).toHaveText('Versuche die Mission erneut.',{timeout:30000});
 expect(await page.evaluate(()=>window.savedTutorial)).toEqual([]);
 await attempt(4);
 await expect(page.locator('.miniLessonFeedback')).toHaveText('Mission geschafft!',{timeout:30000});
 expect(await page.evaluate(()=>window.savedTutorial)).toEqual(['counters']);
 await page.locator('[data-standard-back]').click();
 await expect(page.locator('[data-standard-mission="counters"]')).toContainText('Abgeschlossen');
 await expect(page.locator('[data-standard-mission="optional"]')).not.toContainText('Abgeschlossen');
 expect(errors).toEqual([]);
});

for(const [id,answer] of [['rulebox',2],['energy',0],['conditions',0],['interaction',0],['exam',1]]){
 test('Practical tutorial browser: '+id,async({page})=>{
  test.setTimeout(120000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
  await page.goto('http://127.0.0.1:8765/');
  await page.evaluate(async()=>{
   const home=document.getElementById('home');home.replaceChildren();
   const mount=document.createElement('section');home.append(mount);
   const {mountStandardLearning}=await import('/src/standard-tcg-learning.js');
   const {STANDARD_PRACTICAL_MISSIONS}=await import('/src/standard-tcg-scenarios.js');
   const {startStandardTutorial}=await import('/src/mini-tcg-board.js');
   window.savedTutorial=[];
   mountStandardLearning(mount,{load:()=>window.savedTutorial,save:ids=>{window.savedTutorial=ids;},practicalIds:Object.keys(STANDARD_PRACTICAL_MISSIONS),onPractice:(done,id)=>startStandardTutorial(STANDARD_PRACTICAL_MISSIONS[id](done),()=>{})});
  });
  await page.locator('[data-standard-mission="'+id+'"]').click();
  await page.locator('[data-standard-answer="'+answer+'"]').click();
  await page.getByRole('button',{name:'Jetzt auf dem Spielfeld üben'}).click();
  await expect(page.locator('.standardTcgField')).toBeVisible();
  await expect(page.locator('.miniOnlineTimers')).toHaveCount(0);
  async function playTrainer(name){
   await page.locator('.miniHand [data-mini-hand]').filter({has:page.locator('img[alt="'+name+'"]')}).click();
   await page.locator('#modal').getByRole('button',{name:name+' spielen',exact:true}).click();
  }
  async function attach(name){
   await page.locator('.miniHand [data-mini-hand]').filter({has:page.locator('img[alt="'+name+'"]')}).first().click();
   await page.locator('#modal').getByRole('button',{name:'Anlegen',exact:true}).click();
   await page.locator('.miniYourActive [data-mini-choice]').click();
  }
  async function attack(name){
   await page.locator('.miniYourActive [data-inspect]').click();
   await page.locator('#modal').getByRole('button',{name,exact:true}).click();
  }
  async function prizes(n){
   for(let i=0;i<n;i++)await page.locator('.miniYourPrices [data-mini-choice]').first().click();
  }
  if(id==='rulebox'){await attack('Flinke Kopfnuss');await prizes(3);}
  if(id==='energy'){await attach('Zünd-Energie');await attack('Strahl');}
  if(id==='conditions'||id==='exam'){
   await playTrainer('Tausch');
   await page.locator('.miniYourBench [data-slot="0"] [data-mini-choice]').click();
   if(id==='conditions')await attack('Beschleunigter Stich');
   else{
    await attach('Psycho-Energie');
    await attack('Phantomsturzflug');
    for(let i=0;i<6;i++)await page.locator('.miniOpponentBench [data-slot="'+(i<5?0:1)+'"] [data-mini-choice]').click();
    await page.locator('.miniCounterTray .primary').click();
    await prizes(4);
   }
  }
  if(id==='interaction'){await playTrainer('Störturm');await attack('Flinke Kopfnuss');}
  await expect(page.locator('.miniLessonFeedback')).toHaveText('Mission geschafft!',{timeout:30000});
  expect(await page.evaluate(()=>window.savedTutorial)).toEqual([id]);
  await page.locator('[data-standard-back]').click();
  await expect(page.locator('[data-standard-mission="'+id+'"]')).toContainText('Abgeschlossen');
  expect(errors).toEqual([]);
 });
}

test('Standard tutorial progress syncs through real account storage and stays isolated',async({browser})=>{
 const profiles=new Map([['Ergo',{values:{},revision:0}],['Riolu',{values:{},revision:0}]]);
 const contexts=[];
 async function session(){
  const context=await browser.newContext();contexts.push(context);
  let who=null;
  await context.route('**/api/**',async route=>{
   const req=route.request(),endpoint=new URL(req.url()).pathname;
   const reply=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
   const snapshot=()=>({identity:{username:who,role:who==='Ergo'?'admin':'student'},...profiles.get(who)});
   if(endpoint==='/api/login'&&req.method()==='POST'){
    who=req.postDataJSON().username;return reply(snapshot());
   }
   if(endpoint==='/api/logout'){who=null;return reply({});}
   if(endpoint==='/api/profile'&&who){
    if(req.method()==='PUT'){
     const b=req.postDataJSON(),p=profiles.get(who);
     if(b.username!==who||b.revision!==p.revision)return reply({error:'Conflict'},409);
     p.values=structuredClone(b.values);p.revision++;return reply({revision:p.revision});
    }
    return reply(snapshot());
   }
   return reply({},401);
  });
  const page=await context.newPage();await page.goto('http://127.0.0.1:8765/');
  return page;
 }
 try{
  const first=await session();
  await first.evaluate(async()=>{
   await TCGAccount.login('Ergo','fixture');
   const home=document.getElementById('home');home.replaceChildren();
   const mount=document.createElement('section');home.append(mount);
   const {mountStandardLearning}=await import('/src/standard-tcg-learning.js');
   mountStandardLearning(mount,{load:()=>read()[TCGAccount.name]?.standardTutorial||[],save:ids=>{
    const all=read();(all[TCGAccount.name]??={}).standardTutorial=ids;
    TCGStore.setItem('tcg-v21-profiles',JSON.stringify(all));
   }});
  });
  await first.locator('[data-standard-mission="setup"]').click();
  await first.locator('[data-standard-answer="1"]').click();
  expect(await first.evaluate(()=>TCGAccount.flush())).toBe(true);
  expect(JSON.parse(profiles.get('Ergo').values['tcg-v21-profiles']).Ergo.standardTutorial).toEqual(['setup']);
  await first.evaluate(()=>TCGAccount.logout());
  const second=await session();
  await second.evaluate(()=>TCGAccount.login('Ergo','fixture'));
  expect(await second.evaluate(()=>read().Ergo.standardTutorial)).toEqual(['setup']);
  await second.evaluate(async()=>{
   await TCGAccount.enterTest();
   TCGStore.setItem('tcg-v21-profiles',JSON.stringify({Ergo:{standardTutorial:['exam']}}));
   await TCGAccount.flush();TCGAccount.exitTest();
  });
  expect(await second.evaluate(()=>read().Ergo.standardTutorial)).toEqual(['setup']);
  await second.evaluate(()=>TCGAccount.logout());
  await second.evaluate(()=>TCGAccount.login('Riolu','fixture'));
  expect(await second.evaluate(()=>read()[TCGAccount.name]?.standardTutorial??[])).toEqual([]);
  expect(await second.evaluate(()=>TCGAccount.admin)).toBe(false);
  expect(JSON.parse(profiles.get('Ergo').values['tcg-v21-profiles']).Ergo.standardTutorial).toEqual(['setup']);
 }finally{for(const context of contexts)await context.close();}
});

test('Search draft: Dawn categories, reversible selection and board inspection',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(async()=>{
  const {renderMiniTcgOnline}=await import('/src/mini-tcg-board.js');
  const {MINI_DECK_CARDS:cards}=await import('/src/mini-tcg-catalog.js');
  const ids=[0,1,2].map(stage=>Object.keys(cards).find(id=>cards[id].kind==='pokemon'&&cards[id].stage===stage));
  const unit=(id,owner)=>({id:owner+1,owner,stack:[id],energy:[],tool:null,damage:0,putOnTurn:0,evolvedTurn:0});
  const p=owner=>({index:owner,deckId:'dragapult-hammers',active:unit(ids[0],owner),bench:Array(5).fill(null),hand:[],handCount:0,deckCount:40,prizeCount:6,discard:[ids[1]],knownBottom:[]});
  window.draftSent=[];
  renderMiniTcgOnline({id:'draft-fixture',you:0,names:['Test','Computer'],serverNow:Date.now(),revision:1,sequence:1,phase:'play',paused:false,turn:0,game:{format:'standard',turn:4,current:0,players:[p(0),p(1)],stadium:null},decision:{prompt:'searchHand',source:'PFL/87',view:{kind:'grid',zone:'deck',cards:ids},options:[{kind:'card',index:0,card:ids[0]},{kind:'pass'}]},motion:[],startAt:Date.now()-1000,actionAt:Date.now()+30000,endAt:Date.now()+1800000},(kind,body)=>window.draftSent.push({kind,body}));
 });
 const slots=page.locator('.miniDraftSlot');
 await expect(slots).toHaveCount(3);
 for(let i=0;i<3;i++)await page.locator('.miniCardPool button:enabled:visible').first().click();
 await expect(slots.locator('img')).toHaveCount(3);
 await slots.nth(1).click();
 await expect(slots.locator('img')).toHaveCount(2);
 await page.locator('.miniCardPool button:enabled:visible').first().click();
 await page.getByRole('button',{name:'Spielfeld ansehen',exact:true}).click();
 await page.locator('.miniYourDiscard').click();
 await expect(page.locator('#modal')).toBeVisible();
 await page.locator('#modal').evaluate(d=>d.close());
 await page.getByRole('button',{name:'Zur Auswahl zurück',exact:true}).click();
 await expect(slots.locator('img')).toHaveCount(3);
 expect(await page.evaluate(()=>window.draftSent.length)).toBe(0);
 await page.locator('[data-draft-confirm]').click();
 await expect.poll(()=>page.evaluate(()=>window.draftSent.length)).toBe(1);
 expect(await page.evaluate(()=>window.draftSent[0].body.index)).toBe(0);
});

test('Ciphermaniac draft commits top then bottom after one confirmation',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(async()=>{
  const {renderMiniTcgOnline}=await import('/src/mini-tcg-board.js');
  const ids=['ASC/158','MEG/127','MEE/5'];
  const unit=owner=>({id:owner+1,owner,stack:['ASC/158'],energy:[],tool:null,damage:0,putOnTurn:0,evolvedTurn:0});
  const p=owner=>({index:owner,deckId:'dragapult-hammers',active:unit(owner),bench:Array(5).fill(null),hand:[],handCount:0,deckCount:40,prizeCount:6,discard:[],knownBottom:[]});
  const now=Date.now();
  const snapshot={id:'cipher-draft-fixture',you:0,names:['Test','Computer'],serverNow:now,revision:1,sequence:1,phase:'play',paused:false,turn:0,game:{format:'standard',turn:4,current:0,players:[p(0),p(1)],stadium:null},motion:[],startAt:now-1000,actionAt:now+30000,endAt:now+1800000};
  const pool=ids.slice();window.cipherSent=[];
  const paint=()=>renderMiniTcgOnline({...snapshot,decision:window.cipherSent.length<2?{prompt:'searchTop',source:'TEF/145',context:{selectionLimit:2,selectionStep:window.cipherSent.length},view:{kind:'grid',zone:'deck',cards:pool.slice()},options:pool.map((card,index)=>({kind:'card',card,index}))}:null},async(kind,body)=>{
   if(kind!=='play')throw Error('Unexpected request');
   window.cipherSent.push(pool.splice(body.index,1)[0]);
   snapshot.revision++;snapshot.sequence++;
   // Simulate a server revision arriving during the request.
   paint();
  });
  paint();
 });
 await expect(page.locator('.miniDraftSlot').nth(0)).toContainText('Obere Karte');
 await expect(page.locator('.miniDraftSlot').nth(1)).toContainText('Untere Karte');
 await expect(page.locator('[data-draft-confirm]')).toBeDisabled();
 await page.locator('.miniCardPool button').nth(2).click();
 await expect(page.locator('[data-draft-confirm]')).toBeDisabled();
 await page.locator('.miniCardPool button').nth(0).click();
 expect(await page.evaluate(()=>window.cipherSent)).toEqual([]);
 await page.locator('[data-draft-confirm]').click();
 await expect.poll(()=>page.evaluate(()=>window.cipherSent)).toEqual(['MEE/5','ASC/158']);
});

for(const amount of [1,2,3]){
 test('Munkidori counter tray touch selection '+amount,async({browser})=>{
  const context=await browser.newContext({viewport:{width:915,height:412},hasTouch:true,isMobile:true});
  const page=await context.newPage();
  try{
   await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
   await page.goto('http://127.0.0.1:8765/');
   await page.evaluate(async()=>{
    const {renderMiniTcgOnline}=await import('/src/mini-tcg-board.js');
    const unit=owner=>({id:owner+1,owner,stack:[owner?'ASC/158':'TWM/95'],energy:[],tool:null,damage:owner?0:30,putOnTurn:0,evolvedTurn:0});
    const p=owner=>({index:owner,deckId:'dragapult-hammers',active:unit(owner),bench:Array(5).fill(null),hand:[],handCount:0,deckCount:40,prizeCount:6,discard:[],knownBottom:[]});
    const now=Date.now();window.counterSent=[];
    renderMiniTcgOnline({id:'adrena-fixture',you:0,names:['Test','Computer'],serverNow:now,revision:1,sequence:1,phase:'play',paused:false,turn:0,game:{format:'standard',turn:4,current:0,players:[p(0),p(1)],stadium:null},decision:{prompt:'moveCounterCount',source:'TWM/95',context:{adrena:true,from:unit(0),to:unit(1)},options:[1,2,3].map(number=>({kind:'counterCount',number}))},motion:[],startAt:now-1000,actionAt:now+30000,endAt:now+1800000},(kind,body)=>window.counterSent.push({kind,body}));
   });
   await expect(page.locator('.miniCounterToken')).toHaveCount(3);
   const target=page.locator('[data-unit="2"] .miniCardFace');
   // Exercise touch drag for the first marker and tap for the remaining markers.
   const from=await page.locator('.miniCounterToken').first().boundingBox(),to=await target.boundingBox();
   const session=await context.newCDPSession(page);
   // CDP coordinates are visual viewport CSS pixels, while mobile emulation can scale the layout viewport.
   const scale=await page.evaluate(()=>window.visualViewport.scale);
   const start={x:Math.round((from.x+from.width/2)*scale),y:Math.round((from.y+from.height/2)*scale)},end={x:Math.round((to.x+to.width/2)*scale),y:Math.round((to.y+to.height/2)*scale)};
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
   for(let j=1;j<=10;j++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:Math.round(start.x+(end.x-start.x)*j/10),y:Math.round(start.y+(end.y-start.y)*j/10)}]});
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await expect(page.locator('.miniCounterTray b')).toContainText('1 von 3');
   await expect(page.locator('[data-unit="2"] .miniCounterPreview .miniPlacedCounter')).toHaveCount(1);
   await expect(page.locator('[data-unit="2"] .miniDamageMarker')).toHaveCount(0);
   const tap=async locator=>{
    await locator.scrollIntoViewIfNeeded();const b=await locator.boundingBox();
    const point={x:Math.round((b.x+b.width/2)*scale),y:Math.round((b.y+b.height/2)*scale)};
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   };
   for(let i=1;i<amount;i++){await tap(target);await expect(page.locator('.miniCounterTray b')).toContainText((i+1)+' von 3');}
   await expect(page.locator('[data-unit="2"] .miniPlacedCounter')).toHaveCount(amount);
   expect(await page.evaluate(()=>window.counterSent)).toEqual([]);
   await tap(page.locator('.miniCounterTray .primary'));
   await expect.poll(()=>page.evaluate(()=>window.counterSent.length)).toBe(1);
   expect(await page.evaluate(()=>window.counterSent[0].body.index)).toBe(amount-1);
  }finally{await context.close();}
 });
}

for(const mode of ['skip-stage','duplicate','empty']){
 test('Search draft special case: '+mode,async({page})=>{
  await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
  await page.goto('http://127.0.0.1:8765/');
  await page.evaluate(async mode=>{
   const {renderMiniTcgOnline}=await import('/src/mini-tcg-board.js');
   const {MINI_DECK_CARDS:cards}=await import('/src/mini-tcg-catalog.js');
   const ids=[0,1,2].map(stage=>Object.keys(cards).find(id=>cards[id].kind==='pokemon'&&cards[id].stage===stage));
   const duplicate=mode==='duplicate',pool=duplicate?[ids[0],ids[0],ids[1]]:ids.slice();
   const unit=owner=>({id:owner+1,owner,stack:[ids[0]],energy:[],tool:null,damage:0,putOnTurn:0,evolvedTurn:0});
   const p=owner=>({index:owner,deckId:'dragapult-hammers',active:unit(owner),bench:Array(5).fill(null),hand:[],handCount:0,deckCount:40,prizeCount:6,discard:[],knownBottom:[]});
   const now=Date.now(),snapshot={id:'special-'+mode,you:0,names:['Test','Computer'],serverNow:now,revision:1,sequence:1,phase:'play',paused:false,turn:0,game:{format:'standard',turn:4,current:0,players:[p(0),p(1)],stadium:null},motion:[],startAt:now-1000,actionAt:now+30000,endAt:now+1800000};
   let currentOptions=[];
   window.specialSent=[];window.specialExpected=duplicate?[ids[0],ids[0]]:mode==='empty'?[null,null,null]:[null,ids[1],ids[2]];
   const paint=()=>{
    const step=window.specialSent.length;
    const options=pool.flatMap((card,index)=>cards[card].stage===(duplicate?0:step)?[{kind:'card',card,index}]:[]);
    options.push({kind:'pass'});currentOptions=options;
    renderMiniTcgOnline({...snapshot,decision:step<(duplicate?2:3)?{prompt:duplicate?'searchBench':'searchHand',source:duplicate?Object.keys(cards).find(id=>cards[id].rule==='Buddy-Buddy Poffin'):'PFL/87',context:{selectionLimit:duplicate?2:1,selectionStep:duplicate?step:0},view:{kind:'grid',zone:'deck',cards:pool.slice()},options}:null},async(kind,body)=>{
     const action=currentOptions[body.index];window.specialSent.push(action.kind==='pass'?null:pool.splice(action.index,1)[0]);snapshot.revision++;snapshot.sequence++;paint();
    });
   };paint();
  },mode);
  const slots=page.locator('.miniDraftSlot');
  if(mode==='skip-stage'){
   await slots.nth(1).click();
   await page.locator('.miniCardPool button:enabled:visible').first().click();
   await slots.nth(2).click();
   await page.locator('.miniCardPool button:enabled:visible').first().click();
  }else if(mode==='duplicate')for(let i=0;i<2;i++)await page.locator('.miniCardPool button:enabled:visible').first().click();
  await expect(slots.locator('img')).toHaveCount(mode==='empty'?0:2);
  await expect(page.locator('[data-draft-confirm]')).toBeEnabled();
  expect(await page.evaluate(()=>window.specialSent)).toEqual([]);
  await page.locator('[data-draft-confirm]').click();
  await expect.poll(()=>page.evaluate(()=>window.specialSent)).toEqual(await page.evaluate(()=>window.specialExpected));
 });
}

for(const rule of ['Hilda',"Colress's Tenacity",'Secret Box','Crispin','Bug Catching Set']){
 test('Card-specific search draft: '+rule,async({page})=>{
  await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
  await page.goto('http://127.0.0.1:8765/');
  await page.evaluate(async rule=>{
   const {renderMiniTcgOnline}=await import('/src/mini-tcg-board.js');
   const {MINI_DECK_CARDS:cards}=await import('/src/mini-tcg-catalog.js');
   const id=f=>Object.keys(cards).find(k=>f(cards[k]));
   const kind=k=>c=>c.kind===k;
   const basic=id(c=>c.kind==='pokemon'&&c.stage===0);
   const energy=id(kind('Basic Energy'));
   const other=id(c=>c.kind==='Basic Energy'&&c.type!==cards[energy].type);
   const grass=id(c=>c.kind==='pokemon'&&c.type==='Grass');
   const grassEnergy=id(c=>c.kind==='Basic Energy'&&c.type==='Grass');
   const expected=rule==='Hilda'?[id(c=>c.kind==='pokemon'&&c.stage>0),energy]:
    rule==="Colress's Tenacity"?[id(kind('Stadium')),energy]:
    rule==='Secret Box'?['Item','Tool','Supporter','Stadium'].map(k=>id(kind(k))):
    rule==='Crispin'?[energy,other]:[grass,grassEnergy];
   const source=id(c=>c.rule===rule),peek=rule==='Bug Catching Set',separate=['Hilda',"Colress's Tenacity",'Secret Box'].includes(rule);
   const pool=[...expected,basic];window.cardExpected=expected;window.cardSent=[];
   const unit=owner=>({id:owner+1,owner,stack:[basic],energy:[],tool:null,damage:0,putOnTurn:0,evolvedTurn:0});
   const p=owner=>({index:owner,deckId:'dragapult-hammers',active:unit(owner),bench:Array(5).fill(null),hand:[],handCount:0,deckCount:40,prizeCount:6,discard:[],knownBottom:[]});
   const now=Date.now(),snapshot={id:'card-specific',you:0,names:['Test','Computer'],serverNow:now,revision:1,sequence:1,phase:'play',paused:false,turn:0,game:{format:'standard',turn:4,current:0,players:[p(0),p(1)],stadium:null},motion:[],startAt:now-1000,actionAt:now+30000,endAt:now+1800000};
   let currentOptions=[];
   const paint=()=>{
    const step=window.cardSent.length;
    currentOptions=pool.flatMap((card,index)=>(separate?card===expected[step]:expected.includes(card))?[{kind:'card',card,index}]:[]);
    currentOptions.push({kind:'pass'});
    renderMiniTcgOnline({...snapshot,decision:step<expected.length?{prompt:peek?'bugCatchingSet':'searchHand',source,context:{selectionLimit:expected.length,selectionStep:step},view:{kind:peek?'peek':'grid',zone:'deck',cards:pool.slice()},options:currentOptions}:null},async(kind,body)=>{
     const a=currentOptions[body.index];window.cardSent.push(a.kind==='pass'?null:pool.splice(a.index,1)[0]);snapshot.revision++;snapshot.sequence++;paint();
    });
   };paint();
  },rule);
  const count=rule==='Secret Box'?4:2;
  await expect(page.locator('.miniDraftSlot')).toHaveCount(count);
  for(let i=0;i<count;i++)await page.locator('.miniCardPool button:enabled:visible').first().click();
  await expect(page.locator('.miniDraftSlot img')).toHaveCount(count);
  await page.locator('[data-draft-confirm]').click();
  await expect.poll(()=>page.evaluate(()=>window.cardSent)).toEqual(await page.evaluate(()=>window.cardExpected));
 });
}

test('Standard rules render eleven illustrated sections and mini rules remain separate',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(async()=>{
  const home=document.getElementById('home');home.replaceChildren();
  const {mountMiniLearning}=await import('/src/mini-tcg-learning.js');
  window.showRules=format=>mountMiniLearning(home,'rules',{format});
  window.showRules('standard');
 });
 await expect(page.locator('.miniRuleList > li')).toHaveCount(11);
 await expect(page.locator('.miniRuleList')).toContainText('60 Karten');
 await expect(page.locator('.miniRuleList')).toContainText('sechs verdeckte Preiskarten');
 await page.locator('[data-mini-demo]').last().click();
 await page.evaluate(()=>window.showRules('mini'));
 await expect(page.locator('.miniRuleList > li')).toHaveCount(8);
 await expect(page.locator('.miniRuleList')).toContainText('30 Karten');
});

test('Deck training menu: eight decks, replay, success only and isolated progress',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(async()=>{
  const home=document.getElementById('home');home.replaceChildren();
  const {mountStandardDeckLearning}=await import('/src/standard-tcg-learning.js');
  const accounts={a:[],b:[]};
  window.mountDeckTraining=who=>mountStandardDeckLearning(home,{load:()=>accounts[who],save:ids=>{accounts[who]=ids},onPractice:async (mission,exit)=>{window.finishDeckMission=mission.onFinish;window.exitDeckMission=exit;}});
  window.deckTrainingAccounts=accounts;window.mountDeckTraining('a');
 });
 await expect(page.locator('[data-deck-training]')).toHaveCount(8);
 await page.locator('[data-deck-training="dragapult-hammers"]').click();
 await expect(page.locator('[data-deck-mission]')).toHaveCount(3);
 await page.locator('[data-deck-mission="0"]').click();
 await page.evaluate(()=>window.finishDeckMission(false));
 await expect(page.getByRole('status')).toHaveText('Versuche die Mission erneut.');
 expect(await page.evaluate(()=>window.deckTrainingAccounts.a)).toEqual([]);
 await page.locator('[data-deck-mission="0"]').click();
 await page.evaluate(()=>window.finishDeckMission(true));
 await expect(page.locator('[data-deck-mission="0"]')).toContainText('Abgeschlossen');
 await page.locator('[data-deck-mission="0"]').click();
 await page.evaluate(()=>window.finishDeckMission(true));
 expect(await page.evaluate(()=>window.deckTrainingAccounts.a)).toEqual(['dragapult-hammers:evolve']);
 await page.locator('[data-deck-training-back]').click();
 await expect(page.locator('[data-deck-training="dragapult-hammers"]')).toContainText('1 / 3');
 await page.evaluate(()=>window.mountDeckTraining('b'));
 await expect(page.locator('[data-deck-training="dragapult-hammers"]')).toContainText('0 / 3');
 await page.evaluate(()=>window.mountDeckTraining('a'));
 await expect(page.locator('[data-deck-training="dragapult-hammers"]')).toContainText('1 / 3');
 expect(errors).toEqual([]);
});

test('Public guest menu exposes Standard rules, tutorials, decks and computer setup',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',r=>r.fulfill({status:r.request().url().includes('/profile')?401:200,contentType:'application/json',body:JSON.stringify(r.request().url().includes('/profile')?{}:{locked:false})}));
 await page.goto('http://127.0.0.1:8765/');
 await page.getByRole('button',{name:'Als Gast fortfahren'}).click();
 await page.locator('.menuTile[data-nav="computer"]').click();
 await page.locator('.menuTile[data-nav="standard"]').click();
 await expect(page.locator('.menuTile[data-nav="standardRules"]')).toBeVisible();
 await expect(page.locator('.menuTile[data-nav="standardTutorial"]')).toBeVisible();
 await expect(page.locator('.menuTile[data-nav="standardDeckTutorial"]')).toBeVisible();
 await page.locator('.menuTile[data-nav="standardSetup"]').click();
 await expect(page.locator('select[name=own] option')).toHaveCount(9);
 expect(errors).toEqual([]);
});
test('Pokepad shows separate TCG difficulty and deck stats and five new achievements',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(()=>{
 const p={results:{tcg:{mini:{easy:{wins:7}},standard:{pro:{wins:2,losses:1,draws:1}}}},tcgDecks:{standard:{'dragapult-hammers':{pro:{wins:2}}}},standardTutorial:['setup'],standardDeckTutorial:['dragapult-hammers:evolve']};
 TCGStore.setItem('tcg-v21-profiles',JSON.stringify({Gast:p}));
 document.getElementById('account').value='Gast';openStats();
 });
 await page.locator('[data-tab="standard"]').click();
 await expect(page.locator('#statBody .statTable').first().locator('tbody tr').last()).toContainText('Profi');
 await expect(page.locator('#statBody .statTable').first().locator('tbody tr').last().locator('td').nth(1)).toHaveText('2');
 await page.locator('#tcgStatDeck').selectOption('dragapult-hammers');
 await expect(page.locator('#tcgDeckRows tbody tr').last().locator('td').nth(1)).toHaveText('2');
 await page.locator('[data-tab="mini"]').click();
 await expect(page.locator('#statBody .statTable').first().locator('tbody tr').first().locator('td').nth(1)).toHaveText('7');
 await page.evaluate(()=>{document.getElementById('modal').close();openAchievements();});
 for(const name of ['TCG-Trainer','Deckmeister','Erster TCG-Sieg','TCG-Profi','Deck-Alleskönner'])await expect(page.locator('.achievement').filter({hasText:name})).toBeVisible();
 await expect(page.locator('.achievement.complete').filter({hasText:'TCG-Profi'})).toHaveCount(1);
 await expect(page.locator('.achievement').filter({hasText:'Deckmeister'})).toContainText('1 / 24');
});

test('Regular tier account sees Standard computer and multiplayer lobby options',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let logged=false;const requests=[];
 await page.route('**/api/**',async r=>{
  const req=r.request(),url=new URL(req.url()),endpoint=url.pathname;
  const reply=(body,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(endpoint==='/api/login'){logged=true;return reply({identity:{username:'Riolu',role:'child'},values:{},revision:0});}
  if(endpoint==='/api/profile')return logged?reply({identity:{username:'Riolu',role:'child'},values:{},revision:0}):reply({},401);
  const directory={lobby:null,open:[],running:[],requests:[],paused:false,tournament:null};
  if(endpoint==='/api/lobby/current')return reply(directory);
  if(endpoint==='/api/lobby/create'){
   requests.push(req.postDataJSON());
   return reply({...directory,lobby:{code:'fixture',host:'Riolu',guest:null,mode:'tcg',variant:'standard',ownDeck:null,hostReady:false,guestReady:false,isHost:true,requests:[],spectators:[],expiresAt:Date.now()+600000,revision:0}});
  }
  return reply({locked:false});
 });
 await page.goto('http://127.0.0.1:8765/');
 await page.locator('#tierLogin [name=username]').fill('Riolu');
 await page.locator('#tierLogin [name=password]').fill('fixture');
 await page.locator('#tierLogin button[type=submit]').click();
 await page.locator('.menuTile[data-nav=computer]').click();
 await page.locator('.menuTile[data-nav=standard]').click();
 await expect(page.locator('.menuTile[data-nav=standardTutorial]')).toBeVisible();
 await expect(page.locator('.menuTile[data-nav=standardDeckTutorial]')).toBeVisible();
 await page.locator('.menuTile[data-nav=standardSetup]').click();
 await expect(page.locator('select[name=own] option')).toHaveCount(9);
 await page.locator('.arenaNav [data-nav=multi]').click();
 await page.locator('#lobbyMode').selectOption('standard-tcg');
 await page.locator('#lobbyCreate').click();
 await expect.poll(()=>requests).toEqual([{mode:'tcg',variant:'standard',timed:true}]);
 await expect(page.locator('#ownMesDeck option')).toHaveCount(10);
 await expect(page.locator('#ownMesDeck option[value=dragapult-hammers]')).toHaveCount(1);
 expect(await page.evaluate(()=>TCGAccount.admin)).toBe(false);
 expect(errors).toEqual([]);
});

test('Hyper Ball shows two mandatory discard slots and commits duplicate cards separately',async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(async()=>{
  const {renderMiniTcgOnline}=await import('/src/mini-tcg-board.js');
  const {MINI_DECK_CARDS:cards}=await import('/src/mini-tcg-catalog.js');
  const source=Object.keys(cards).find(id=>cards[id].rule==='Ultra Ball');
  const energy=Object.keys(cards).find(id=>cards[id].kind==='Basic Energy');
  const basic=Object.keys(cards).find(id=>cards[id].kind==='pokemon'&&cards[id].stage===0);
  const hand=[energy,energy,basic];window.hyperSent=[];
  const unit=owner=>({id:owner+1,owner,stack:[basic],energy:[],tool:null,damage:0,putOnTurn:0,evolvedTurn:0});
  const p=owner=>({index:owner,deckId:'dragapult-hammers',active:unit(owner),bench:Array(5).fill(null),hand:owner?[]:hand,handCount:owner?0:hand.length,deckCount:40,prizeCount:6,discard:[],knownBottom:[]});
  const now=Date.now();let revision=1;
  const paint=()=>renderMiniTcgOnline({id:'hyper-fixture',you:0,names:['Test','Computer'],timed:false,serverNow:now,revision,sequence:revision,phase:'play',paused:false,turn:0,game:{format:'standard',turn:4,current:0,players:[p(0),p(1)],stadium:null},motion:[],startAt:now-1000,actionAt:null,endAt:null,decision:window.hyperSent.length<2?{source,prompt:'discard',context:{selectionLimit:2,selectionStep:window.hyperSent.length},view:{kind:'grid',zone:'hand',cards:hand.slice()},options:hand.map((card,index)=>({kind:'card',index,card}))}:null},async(kind,body)=>{window.hyperSent.push(hand.splice(body.index,1)[0]);revision++;paint();});
  window.hyperEnergy=energy;paint();
 });
 await expect(page.locator('.miniDraftSlot')).toHaveCount(2);
 const confirm=page.locator('[data-draft-confirm]');
 await expect(confirm).toBeDisabled();
 await page.locator('.miniCardPool button:visible').first().click();
 await expect(confirm).toBeDisabled();
 await page.locator('.miniCardPool button:visible').first().click();
 await expect(confirm).toBeEnabled();
 await expect(page.locator('.miniDraftSlot img')).toHaveCount(2);
 expect(await page.evaluate(()=>window.hyperSent)).toEqual([]);
 await confirm.click();
 await expect.poll(()=>page.evaluate(()=>window.hyperSent)).toEqual(await page.evaluate(()=>[window.hyperEnergy,window.hyperEnergy]));
});
