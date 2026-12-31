import '/src/hand-gesture.js';
import {textImageCache,offlineImageScanner} from '/src/offline-image-runtime.js';
import {feedbackEnabled,setFeedbackEnabled,feedbackKey,arenaPreferences,arenaPreferenceKey,setArenaPreference} from '/src/historical-ui-feedback.js';
import {miniMusicEnabled,setMiniMusicEnabled,setMiniMusicLobby,miniMusicChange} from '/src/mini-tcg-music.js';
import {mountMiniTcgSetup} from '/src/mini-tcg-board.js';
import {displayCards as cards,displayTerm} from '/src/card-display-de.js';
import {offlineImageURLs} from '/src/offline-card-images.js';
if(window.offlineShellReady&&!(await window.offlineShellReady)){
 document.getElementById('packState').textContent='App-Version wird aktualisiert. Falls nötig, lade die Seite erneut.';
 await new Promise(()=>{});
}
const types={Grass:'Pflanze',Fire:'Feuer',Water:'Wasser',Lightning:'Elektro',Psychic:'Psycho',Fighting:'Kampf',Darkness:'Finsternis',Metal:'Metall',Dragon:'Drache',Colorless:'Farblos'};
const kinds={pokemon:'Pokémon',Item:'Item',Tool:'Pokémon-Ausrüstung',Supporter:'Unterstützer',Stadium:'Stadion','Basic Energy':'Basis-Energie','Special Energy':'Spezial-Energie'};
const cardsByImage=new Map(Object.values(cards).filter(c=>c.image).map(c=>[c.image,c]));
const textImages=textImageCache();
// An original text-only representation, not a recreation of card artwork.
// Keep the engine usable when an external image is unavailable or evicted.
function textCard(card){
 const cached=textImages.get(card.image);if(cached)return cached;
 const canvas=document.createElement('canvas');canvas.width=440;canvas.height=620;
 const ctx=canvas.getContext('2d');if(!ctx)return '';
 ctx.fillStyle='#20191f';ctx.fillRect(0,0,440,620);
 ctx.strokeStyle='#e52d3b';ctx.lineWidth=6;ctx.strokeRect(12,12,416,596);
 const line=(value,y,size=25,color='#e9f4fb',weight='normal')=>{
  ctx.font=weight+' '+size+'px system-ui, sans-serif';ctx.fillStyle=color;ctx.fillText(String(value),30,y,380);
 };
 line('OFFLINE · TEXTKARTE',48,19,'#ddb55e','bold');
 line(card.name,100,37,'#ffffff','bold');
 line([kinds[card.kind],types[card.type],card.hp?'KP '+card.hp:''].filter(Boolean).join(' · '),146,23);
 let y=205;
 if(card.evolvesFrom&&displayTerm(card.evolvesFrom)!==card.evolvesFrom){line('Aus: '+displayTerm(card.evolvesFrom),y,23);y+=46;}
 for(const attack of card.attacks||[]){line(attack.name,y,28,'#ffffff','bold');line([attack.cost?'Energie: '+attack.cost:'',attack.damage?'Schaden: '+attack.damage:''].filter(Boolean).join(' · '),y+34,21);y+=88;}
 if(card.ability&&y<540)line('Fähigkeit: '+card.ability,y,23);
 line('Kartenbild nicht verfügbar',579,20,'#94d5ba');
 const data=canvas.toDataURL('image/png');textImages.set(card.image,data);return data;
}
function showTextCard(img){
 if(!(img instanceof HTMLImageElement)||!img.isConnected||img.dataset.offlineTextCard)return;
 const card=cardsByImage.get(img.src)||cardsByImage.get(img.currentSrc);if(!card)return;
 const fallback=textCard(card);if(!fallback)return;
 img.dataset.offlineOriginal=card.image;img.dataset.offlineAlt=img.alt;img.dataset.offlineTextCard='true';img.alt=card.name+' (Textkarte)';img.src=fallback;
}
window.addEventListener('error',event=>showTextCard(event.target),true);
// When offline use CacheStorage as the source of truth rather than waiting
// for browsers to report broken images (or stale memory-cached artwork).
const scanner=offlineImageScanner({
 isOffline:()=>!navigator.onLine,images:()=>document.querySelectorAll('img[src]'),
 known:url=>cardsByImage.has(url),openCache:()=>caches.open('ergo-offline-media-v3'),
 fallback:showTextCard,schedule:callback=>requestAnimationFrame(callback)
});
// Only new or changed real card images warrant a scan, not animation particles,
// counters, text updates, or the fallback data URL we set ourselves.
new MutationObserver(records=>{
 if(records.some(r=>r.type==='attributes'?cardsByImage.has(r.target.src):
   [...r.addedNodes].some(n=>n.nodeType===1&&(cardsByImage.has(n.src)||n.querySelector?.('img[src]')))))scanner.queue();
}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});
window.addEventListener('offline',scanner.queue);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)scanner.queue();});
function restoreTextCards(){
 for(const img of document.querySelectorAll('img[data-offline-original]')){
  const original=img.dataset.offlineOriginal,alt=img.dataset.offlineAlt;
  delete img.dataset.offlineTextCard;delete img.dataset.offlineOriginal;delete img.dataset.offlineAlt;
  img.alt=alt??'';img.src=original;
 }
}
window.addEventListener('online',restoreTextCards);
const $=id=>document.getElementById(id);
// Minimal board host. No authenticated account module, transport, profile or persistence.
window.$=$;
window.path=x=>'/public/'+x;
window.escapeStat=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
window.applyOwnBackground=()=>{};
window.info=(html,cls='')=>{const d=document.createElement('div');d.innerHTML=html;$('modalContent').className=cls;$('modalContent').replaceChildren(d);if(!$('modal').open)$('modal').showModal();return d;};
$('close').onclick=()=>$('modal').close();
const musicToggle=$('offlineMusic');
function refreshMusicToggle(){musicToggle.checked=miniMusicEnabled();}
musicToggle.onchange=()=>setMiniMusicEnabled(musicToggle.checked);
window.addEventListener(miniMusicChange,refreshMusicToggle);
refreshMusicToggle();setMiniMusicLobby(true);
const effectToggle=$('historicalFeedback');
effectToggle.checked=feedbackEnabled();
effectToggle.onchange=()=>setFeedbackEnabled(effectToggle.checked);
function syncArenaControls(){
 const prefs=arenaPreferences();$('offlineArenaColour').value=prefs.colour;$('offlineArenaMotion').value=prefs.motion;
}
$('offlineArenaColour').onchange=e=>setArenaPreference('colour',e.target.value);
$('offlineArenaMotion').onchange=e=>setArenaPreference('motion',e.target.value);
window.addEventListener('storage',event=>{if(event.key===feedbackKey||event.key===null)effectToggle.checked=feedbackEnabled();if(event.key===arenaPreferenceKey||event.key===null)syncArenaControls();});
let generation=0,preparing=false,installPrompt;
function current(){return $('offlineFormat').value;}
const imageURLs=offlineImageURLs;
function mount(){effectToggle.checked=feedbackEnabled();syncArenaControls();const f=current();mountMiniTcgSetup($('miniPageMount'),mount,f==='mini'?'mini':'standard',f==='historical');}
function connection(){$('connection').textContent=navigator.onLine?'Internet verbunden':'Offline · lokales Training';}
window.addEventListener('online',connection);window.addEventListener('offline',connection);connection();mount();
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('install').hidden=false;});
$('install').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;$('install').hidden=true;}};
let workerReady;
function readyWorker(){
 if(!('serviceWorker' in navigator))return Promise.reject(Error('Dieser Browser unterstützt die Offline-Installation nicht.'));
 if(!workerReady){
  let timer;
  workerReady=navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(()=>Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Offline-Installation noch nicht bereit. Bitte erneut versuchen.')),30000);})])).finally(()=>clearTimeout(timer)).catch(err=>{workerReady=null;throw err;});
 }
 return workerReady;
}
function request(type,urls,onprogress=()=>{},hash){
 return readyWorker().then(reg=>new Promise((resolve,reject)=>{
  const channel=new MessageChannel();let timer;
  const finish=(callback,value)=>{clearTimeout(timer);channel.port1.close();callback(value);};
  const deadline=()=>{clearTimeout(timer);timer=setTimeout(()=>finish(reject,Error('Download unterbrochen oder zu langsam. Bitte erneut versuchen.')),90000);};
  deadline();channel.port1.onmessage=e=>{const data=e.data;if(data.type==='progress'){deadline();onprogress(data);}else if(data.type==='done')finish(resolve,data);else finish(reject,Error(data.message));};
  try{if(!reg.active)throw Error('Offline-Installation noch nicht bereit. Bitte erneut versuchen.');reg.active.postMessage({type,urls,...(hash?{hash}:{})},[channel.port2]);}catch(err){workerReady=null;finish(reject,err);}
 }));
}
// Decode the exact cached bytes, never a network or memory-cache substitute.
async function validateMedia(urls,progress){
 const cache=await caches.open('ergo-offline-media-v3');const failed=[];let done=0;
 for(let i=0;i<urls.length;i+=8){
  await Promise.all(urls.slice(i,i+8).map(async url=>{
   const cached=await cache.match(url,{ignoreVary:true});
   if(!cached){failed.push(url);return;}
   const image=new Image();let timer,objectURL,bytes,timedOut=false;
   try{bytes=await cached.arrayBuffer();objectURL=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));image.src=objectURL;await Promise.race([image.decode(),new Promise((_,reject)=>{timer=setTimeout(()=>{timedOut=true;reject(Error('Bildprüfung dauerte zu lange'));},15000);})]);if(!image.naturalWidth||!image.naturalHeight)throw Error('Bild leer');}
   catch{
    failed.push(url);
    // A slow decode is not evidence of corruption. Actual decode failures
    // invalidate only the same byte revision via the worker's shared lock.
    if(bytes&&!timedOut&&globalThis.crypto?.subtle)try{
     const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
     await request('invalidate',[url],()=>{},hash);
    }catch{}
   }
   finally{clearTimeout(timer);if(objectURL)URL.revokeObjectURL(objectURL);}
  }));
  done=Math.min(i+8,urls.length);progress(done,urls.length);
 }
 return failed;
}
function setStatus(msg){$('packState').textContent=msg;}
async function check(){
 const token=++generation,f=current();
 try{
  const result=await request('status',imageURLs(f));
  const all=await request('status',imageURLs('all'));
  if(token!==generation)return;
  $('allPackState').textContent=all.complete+' / '+all.total+' Kartenbilder aller Formate gespeichert.';
  setStatus(!result.coreReady?'App-Dateien fehlen. Offline-Paket erneut herunterladen.':result.failed===0?'Paket auf diesem Gerät gespeichert.':result.complete+' / '+result.total+' Kartenbilder gespeichert. Offline-Spiel mit Textkarten möglich.');
 }catch(err){if(token===generation)setStatus(err.message);}
}
$('offlineFormat').onchange=()=>{mount();check();};
async function download(format){
 if(preparing)return;preparing=true;++generation;
 const urls=imageURLs(format),progress=$('downloadProgress');
 $('download').disabled=true;$('downloadAll').disabled=true;$('offlineFormat').disabled=true;progress.hidden=false;progress.max=urls.length;progress.value=0;setStatus('Offline-Paket wird vorbereitet …');
 try{
  // Persistence is optional; browser storage limits and eviction still apply.
  navigator.storage?.persist?.().catch(()=>{});
  const result=await request('prepare',urls,p=>{progress.value=p.complete+p.failed;setStatus(p.complete+' / '+p.total+' Kartenbilder gespeichert …');});
  if(!navigator.serviceWorker.controller)await new Promise(resolve=>{const timer=setTimeout(resolve,3000);navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(timer);resolve();},{once:true});});
  let failures=await validateMedia(urls,(done,total)=>setStatus('Kartenbilder prüfen: '+done+' / '+total));
  let quotaFailures=result.quotaFailures;
  // Retry only files that are still missing or actually failed decoding.
  // Already verified artwork is left intact even if another tab is open.
  if(failures.length&&!quotaFailures&&navigator.onLine){
   const repair=await request('prepare',failures,p=>setStatus('Fehlende Kartenbilder nachladen: '+p.complete+' / '+p.total));
   quotaFailures+=repair.quotaFailures;
   failures=await validateMedia(failures,(done,total)=>setStatus('Nachgeladene Kartenbilder prüfen: '+done+' / '+total));
  }
  const final=await request('status',urls);
  const all=format==='all'?final:await request('status',imageURLs('all'));$('allPackState').textContent=all.complete+' / '+all.total+' Kartenbilder aller Formate gespeichert.';
  const missing=Math.max(failures.length,final.failed);
  if(!missing)restoreTextCards();
  const names=failures.slice(0,12).map(url=>(cardsByImage.get(url)?.name??'Karte')+' ('+new URL(url).pathname.split('/').at(-1).replace('_R_DE_LG.png','')+')');
  setStatus(missing||!result.coreReady||!final.coreReady?'Download unvollständig: '+missing+' Kartenbilder fehlen. '+(quotaFailures?'Nicht genügend Speicherplatz. Gib Speicher frei und versuche es erneut.':'Erneut versuchen, bevor du offline gehst.')+(names.length?' Betroffen: '+names.join(', ')+(failures.length>names.length?' …':''):''):'Offline-Paket gespeichert. Du kannst die App jetzt ohne Internet öffnen.');
 }catch(err){setStatus('Download fehlgeschlagen: '+err.message);}
 finally{preparing=false;$('download').disabled=false;$('downloadAll').disabled=false;$('offlineFormat').disabled=false;}
}
$('download').onclick=()=>download(current());
$('downloadAll').onclick=()=>download('all');
// A reconnect or returning to an idle tab refreshes readiness after eviction
// or downloads from another tab, without starting an unsolicited download.
window.addEventListener('online',()=>{if(!preparing)check();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!preparing)check();});
check();
