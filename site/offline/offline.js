import {mountMiniTcgSetup} from '/src/mini-tcg-board.js';
import {HISTORICAL_TRAINING_DECKS} from '/src/historical-training.js';
import {STANDARD_TCG_DECKS} from '/src/standard-tcg-decks.js';
import {MINI_DECKS,MINI_DECK_CARDS} from '/src/mini-tcg-catalog.js';
import {HISTORICAL_ENGINE_CARDS} from '/src/bst-paf-engine-cards.js';
const cards={...MINI_DECK_CARDS,...HISTORICAL_ENGINE_CARDS};
const $=id=>document.getElementById(id);
// Minimal board host. No authenticated account module, transport, profile or persistence.
window.$=$;
window.path=x=>'/public/'+x;
window.escapeStat=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
window.applyOwnBackground=()=>{};
window.info=(html,cls='')=>{const d=document.createElement('div');d.innerHTML=html;$('modalContent').className=cls;$('modalContent').replaceChildren(d);if(!$('modal').open)$('modal').showModal();return d;};
$('close').onclick=()=>$('modal').close();
const pools={historical:HISTORICAL_TRAINING_DECKS,standard:STANDARD_TCG_DECKS,mini:MINI_DECKS};
let generation=0,preparing=false,installPrompt;
function current(){return $('offlineFormat').value;}
function imageURLs(format){return [...new Set(pools[format].flatMap(d=>[...Object.keys(d.cards),...(d.preview?[d.preview]:[])].map(id=>cards[id]?.image)).filter(Boolean))];}
function mount(){const f=current();mountMiniTcgSetup($('miniPageMount'),mount,f==='mini'?'mini':'standard',f==='historical');}
function connection(){$('connection').textContent=navigator.onLine?'Internet verbunden':'Offline · lokales Training';}
window.addEventListener('online',connection);window.addEventListener('offline',connection);connection();mount();
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('install').hidden=false;});
$('install').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;$('install').hidden=true;}};
const workerReady='serviceWorker' in navigator?navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(()=>Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Offline-Installation noch nicht bereit. Seite neu laden und nochmals versuchen.')),30000))])):Promise.reject(Error('Dieser Browser unterstützt die Offline-Installation nicht.'));
function request(type,urls,onprogress=()=>{}){
 return workerReady.then(reg=>new Promise((resolve,reject)=>{
  const channel=new MessageChannel();let timer;
  const finish=(callback,value)=>{clearTimeout(timer);channel.port1.close();callback(value);};
  const deadline=()=>{clearTimeout(timer);timer=setTimeout(()=>finish(reject,Error('Download unterbrochen oder zu langsam. Bitte erneut versuchen.')),90000);};
  deadline();channel.port1.onmessage=e=>{const data=e.data;if(data.type==='progress'){deadline();onprogress(data);}else if(data.type==='done')finish(resolve,data);else finish(reject,Error(data.message));};
  (reg.active??reg.waiting).postMessage({type,urls},[channel.port2]);
 }));
}
// Opaque HTTP responses hide their status: decode the downloaded images before
// confirming completion and remove failed entries so the next download can retry.
async function validateMedia(urls,progress){
 const cache=await caches.open('ergo-offline-media-v1');let failed=0,done=0;
 for(let i=0;i<urls.length;i+=8){
  await Promise.all(urls.slice(i,i+8).map(async url=>{
   if(!await cache.match(url,{ignoreVary:true})){failed++;return;}
   const image=new Image();let timer;
   try{image.src=url;await Promise.race([image.decode(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Bildprüfung dauerte zu lange')),15000);})]);}
   catch{failed++;await cache.delete(url,{ignoreVary:true});}
   finally{clearTimeout(timer);}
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
  if(token!==generation)return;
  setStatus(!result.coreReady?'App-Dateien fehlen. Offline-Paket erneut herunterladen.':result.failed===0?'Paket auf diesem Gerät gespeichert.':result.complete+' / '+result.total+' Kartenbilder gespeichert.');
 }catch(err){if(token===generation)setStatus(err.message);}
}
$('offlineFormat').onchange=()=>{mount();check();};
$('download').onclick=async()=>{
 if(preparing)return;preparing=true;++generation;
 const format=current(),urls=imageURLs(format),progress=$('downloadProgress');
 $('download').disabled=true;$('offlineFormat').disabled=true;progress.hidden=false;progress.max=urls.length;progress.value=0;setStatus('Offline-Paket wird vorbereitet …');
 try{
  // Persistence is optional; browser storage limits and eviction still apply.
  navigator.storage?.persist?.().catch(()=>{});
  const result=await request('prepare',urls,p=>{progress.value=p.complete+p.failed;setStatus(p.complete+' / '+p.total+' Kartenbilder gespeichert …');});
  if(!navigator.serviceWorker.controller)await new Promise(resolve=>{const timer=setTimeout(resolve,3000);navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(timer);resolve();},{once:true});});
  const failures=await validateMedia(urls,(done,total)=>setStatus('Kartenbilder prüfen: '+done+' / '+total));
  setStatus(failures?'Teilweise gespeichert: '+failures+' Bilder fehlen. Erneut versuchen.':'Offline-Paket gespeichert. Du kannst die App jetzt ohne Internet öffnen.');
 }catch(err){setStatus('Download fehlgeschlagen: '+err.message);}
 finally{preparing=false;$('download').disabled=false;$('offlineFormat').disabled=false;}
};
workerReady.catch(()=>{});check();
