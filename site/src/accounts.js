/* Authenticated profiles never fall back to browser guest/test data. */
(()=>{let testBackup=null, identity=null, values={}, revision=0, dirty=false, pending=null, timer=null, failure='', epoch=0, authBusy=false, invalidated=false, operation=null, conflict=false, base={}, adminRevision=0, conflictPaths=[], snapshotId=null, storageId=null, priorSlot=null, strictRecovery=false, storageWarning=false, retryTimer=null, retryDelay=2000;// Access itself can throw SecurityError in restricted browser contexts.
const native=(()=>{try{return window.localStorage;}catch{return null;}})(),guestMemory=new Map(),listedRecovery=new Map(),sessionSignal='party-session-change:v1';
const MAX_DRAFT_BYTES=2000000;
const byteSize=s=>{let n=0;for(const c of s){const cp=c.codePointAt(0);n+=cp<128?1:cp<2048?2:cp<65536?3:4;if(n>MAX_DRAFT_BYTES)return n;}return n;};const announce=()=>{try{native.setItem(sessionSignal,String(Date.now())+':'+Math.random());}catch{}};const status=()=>{const e=document.getElementById('syncStatus');if(e)e.textContent=identity?(testBackup?'Testmodus · nichts wird gespeichert':conflict?'Profilkonflikt – Änderungen prüfen':failure?(storageWarning?'Speichern fehlgeschlagen – Entwurf herunterladen':window.navigator?.onLine===false?'Offline · Entwurf lokal gespeichert':'Speichern fehlgeschlagen – erneut versuchen'):dirty||pending?(storageWarning?'Lokal nur vorübergehend gesichert – erneut versuchen':'Wird gespeichert …'):'Gespeichert'):''};
async function api(route,method='GET',body,checkAccount=true){return window.TCGTransport.request(route,{method,body,account:checkAccount?identity?.username:undefined});}
async function auth(route,body){if(authBusy)throw Error('Eine Anmeldung läuft bereits.');authBusy=true;const g=epoch;try{const j=await api(route,'POST',body,false);if(g!==epoch)throw Error('Sitzung wurde während der Anmeldung gewechselt. Bitte erneut anmelden.');setIdentity(j);announce();}finally{authBusy=false;}}
const copy=x=>JSON.parse(JSON.stringify(x));
const journalKey=name=>'party-profile-draft:v1:'+name;
const recoveryPrefix=name=>'party-profile-recovery:v2:'+name+':';
const recoveryNamespace='party-profile-recovery:v2:';
const newId=()=>window.crypto?.randomUUID?.()||null;
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
function snapshot(){return {version:2,account:identity.username,revision,adminRevision,base,values,operation,conflict,conflictPaths,snapshotId,storageId,strictRecovery};}
function journal(){
 if(!identity||testBackup)return;
 const key=journalKey(identity.username),slot=storageId?recoveryPrefix(identity.username)+storageId:null,unsaved=!!(dirty||operation);
 let raw=null;
 if(unsaved){try{raw=JSON.stringify({...snapshot(),updated:Date.now()});if(byteSize(raw)>MAX_DRAFT_BYTES)raw=null;}catch{}}
 try{const storage=window.sessionStorage;if(storage){if(unsaved){if(raw!==null)storage.setItem(key,raw);}else storage.removeItem(key);}}catch{}
 // A failed quota write never deletes the older recoverable copy or other accounts' data.
 try{
  if(!native||!slot)throw Error('Kein dauerhafter Browserspeicher');
  if(unsaved){if(raw===null)throw Error('Entwurf zu gross');native.setItem(slot,raw);}
  else native.removeItem(slot);
  storageWarning=false;
 }catch{storageWarning=unsaved;}
 // Only remove the prior page's exact saved copy, never a concurrently updated tab.
 if(!unsaved&&priorSlot){
  try{if(native?.getItem(priorSlot.key)===priorSlot.raw)native.removeItem(priorSlot.key);}catch{}
  priorSlot=null;
 }
}
function readDraft(name){
 try{
  const storage=window.sessionStorage,raw=storage?.getItem(journalKey(name));if(!raw||byteSize(raw)>MAX_DRAFT_BYTES)return null;
  const d=JSON.parse(raw);
  return validateDraft(JSON.stringify(d.account===undefined?{...d,account:name}:d));
 }catch{return null;}
}
function recoveryList(){
 listedRecovery.clear();
 if(!identity||testBackup)return [];
 const prefix=recoveryPrefix(identity.username),out=[];
 try{for(let i=0;i<(native?.length??0);i++){
  const key=native.key(i);if(!key?.startsWith(prefix)||key===prefix+storageId)continue;
  const id=key.slice(prefix.length),raw=native.getItem(key);if(raw===null)continue;
  let d;try{if(!uuid(id))throw Error('Ungültiger Speicherplatz');d=validateDraft(raw);}catch{}
  listedRecovery.set(id,{key,raw});
  out.push({id,revision:d?.revision??null,updated:Number.isFinite(d?.updated)?d.updated:0,snapshotId:d?.snapshotId??null,invalid:!d,bytes:byteSize(raw)});
 }}catch{}
 // A corrupt session draft is not silently overwritten on login and can be deleted explicitly.
 try{const key=journalKey(identity.username),raw=window.sessionStorage?.getItem(key);if(raw&&!dirty&&!operation&&!readDraft(identity.username)){
  const id='session';listedRecovery.set(id,{key,raw,session:true});out.push({id,revision:null,updated:0,snapshotId:null,invalid:true,bytes:byteSize(raw)});
 }}catch{}
 return out.sort((a,b)=>b.updated-a.updated||a.id.localeCompare(b.id));
}
function stopRetry(){clearTimeout(retryTimer);retryTimer=null;retryDelay=2000;}
function retryLater(error,g){
 if(g!==epoch||!identity||testBackup||conflict||![0,429,502,503,504].includes(error?.status))return;
 clearTimeout(retryTimer);const delay=retryDelay;retryDelay=Math.min(retryDelay*2,60000);
 retryTimer=setTimeout(()=>{retryTimer=null;if(g===epoch&&identity&&dirty&&!conflict&&!testBackup&&window.navigator?.onLine!==false)flush();},delay);
}
function setIdentity(j){
 if(identity&&!testBackup&&(dirty||operation))journal();listedRecovery.clear();clearTimeout(timer);stopRetry();epoch++;pending=null;testBackup=null;identity=j?.identity||null;invalidated=false;
 values=j?.values||{};base=copy(values);revision=j?.revision||0;adminRevision=j?.adminRevision??0;
 dirty=false;failure='';operation=null;conflict=false;conflictPaths=[];snapshotId=null;storageId=newId();priorSlot=null;strictRecovery=false;storageWarning=false;
 if(identity){
  const d=readDraft(identity.username);
  if(d){values=d.values;base=d.base;revision=d.revision;adminRevision=d.adminRevision??0;
   operation=d.operation?{...d.operation,uncertain:!d.operation.rejected}:null;dirty=true;
   snapshotId=uuid(d.snapshotId)?d.snapshotId:(operation&&same(operation.values,values)?operation.id:newId());
   strictRecovery=true; // A restored draft may be a duplicated tab; replay only exact receipts/revisions.
   if(uuid(d.storageId)){const key=recoveryPrefix(identity.username)+d.storageId;try{const raw=native.getItem(key);if(raw){const stored=JSON.parse(raw);if(stored.snapshotId===d.snapshotId&&stored.revision===d.revision&&same(stored.values,d.values)&&same(stored.base,d.base)&&same(stored.operation,d.operation))priorSlot={key,raw};}}catch{}}
   conflict=d.conflict||false;conflictPaths=Array.isArray(d.conflictPaths)?d.conflictPaths:[];
   if(d.revision>(j.revision||0)||d.revision===(j.revision||0)&&!same(d.base,j.values||{})){conflict='uncertain';conflictPaths=['Lokaler Ausgangsstand stimmt nicht mit der Serverrevision überein.'];}
   journal();if(dirty&&!conflict)timer=setTimeout(flush,300);
  }
 }
 status();window.dispatchEvent?.(new Event('party-account-changed'));
}
function invalidateSession(account,generation){if(account!==undefined&&(!identity||account!==identity.username||generation!==epoch))return;if(!identity&&!authBusy)return;setIdentity(null);invalidated=true;window.dispatchEvent?.(new Event('party-session-invalidated'));}
window.addEventListener('storage',e=>{if(e.key===sessionSignal&&e.newValue)invalidateSession();});
// Three-way merge for confirmed rejected writes only. Unknown changes never get guessed.
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function same(a,b){
 if(a===b)return true;
 if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((v,i)=>same(v,b[i]));
 if(isObject(a)&&isObject(b))return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
 return false;
}
const nonnegative=x=>Number.isSafeInteger(x)&&x>=0;
function counter(path){
 const [key,username,section,...rest]=path;
 if(key!=='tcg-v21-profiles'||username!==identity?.username)return false;
 const results=['games','wins','losses','draws','aborted'];
 if(!rest.length)return results.includes(section);
 const last=rest.at(-1);
 if(section==='levels')return rest.length===1&&['easy','normal','pro','human'].includes(last);
 if(section==='combat')return rest.length===1&&['damage','knockouts','evolutions','healed','attacks'].includes(last);
 return ['variants','mes','results','opponents','tcgDecks'].includes(section)&&results.includes(last);
}
const own=(o,k)=>Object.hasOwn(o,k)?o[k]:undefined;
// Counts are additive, but first-discovery numbers need a deterministic order.
function mergeCatches(old,local,remote){
 const read=p=>{
  const f=p.fangs??{},seq=p.fangSequence??0;
  if(!isObject(f)||!nonnegative(seq))return null;
  const used=new Set();
  for(const e of Object.values(f)){
   if(!isObject(e)||!nonnegative(e.count)||e.count<1||!nonnegative(e.first)||e.first<1||e.first>seq||used.has(e.first))return null;
   used.add(e.first);
  }
  return {f,seq};
 };
 const b=read(old),l=read(local),r=read(remote);if(!b||!l||!r)return null;
 const validExtension=x=>x.seq>=b.seq&&Object.entries(b.f).every(([k,v])=>own(x.f,k)?.first===v.first&&x.f[k].count>=v.count)&&Object.entries(x.f).every(([k,v])=>Object.hasOwn(b.f,k)||v.first>b.seq);
 if(!validExtension(l)||!validExtension(r))return null;
 const f=Object.assign(Object.create(null),copy(r.f));let seq=r.seq;
 for(const [k,v] of Object.entries(l.f).sort((a,b)=>a[1].first-b[1].first)){
  const delta=v.count-(own(b.f,k)?.count??0);
  if(Object.hasOwn(f,k)){const count=f[k].count+delta;if(!nonnegative(count))return null;f[k]={...f[k],count};}
  else{if(!Number.isSafeInteger(seq+1))return null;f[k]={...v,first:++seq};}
 }
 return {fangs:f,fangSequence:seq};
}
function mergeField(old,local,remote,path,conflicts){
 if(same(local,old))return remote;
 if(same(remote,old))return local;
 // Independent increments to known monotonic counters are additive, even when equal.
 const start=old===undefined?0:old;
 if(counter(path)&&nonnegative(start)&&nonnegative(local)&&nonnegative(remote)&&local>=start&&remote>=start&&Number.isSafeInteger(local+remote-start))return local+remote-start;
 if(same(local,remote)){
  // Identical decrements or resets of counters cannot be inferred as independent increments.
  if(!counter(path)&&!isObject(local))return local;
 }
 if(isObject(local)&&isObject(remote)&&(isObject(old)||old===undefined)){
  old=old??{};
  const out=Object.create(null),keys=new Set([...Object.keys(old),...Object.keys(local),...Object.keys(remote)]);
  // Catch counts and discovery ordering are a single coupled value.
  if(path[0]==='tcg-v21-profiles'&&path.length===2){
   const catchChanged=x=>!same(own(x,'fangs'),own(old,'fangs'))||!same(own(x,'fangSequence'),own(old,'fangSequence'));
   if(catchChanged(local)&&catchChanged(remote)){
    const catches=mergeCatches(old,local,remote);
    if(!catches)conflicts.push([...path,'fangs / fangSequence'].join(' › '));
    for(const k of ['fangs','fangSequence']){if(catches)out[k]=catches[k];else if(Object.hasOwn(remote,k))out[k]=remote[k];keys.delete(k);}
   }
  }
  for(const k of keys){const v=mergeField(own(old,k),own(local,k),own(remote,k),[...path,k],conflicts);if(v!==undefined)out[k]=v;}
  return out;
 }
 // Only explicitly append-only tutorial sets can be unioned safely.
 if(path[0]==='tcg-v21-profiles'&&path.length===3&&['tutorial','mesTutorial','standardTutorial','standardDeckTutorial'].includes(path[2])&&Array.isArray(local)&&Array.isArray(remote)&&(old===undefined||Array.isArray(old))&&[...local,...remote,...(old||[])].every(x=>typeof x==='string'||nonnegative(x))&&(old||[]).every(x=>local.includes(x)&&remote.includes(x)))return [...new Set([...remote,...local])];
 conflicts.push(path.join(' › '));return remote;
}
function mergePlan(remote){
 if((remote.adminRevision??0)!==adminRevision||!remote.lastSaveId)return {values:copy(remote.values),conflicts:['Profil wurde administrativ, durch eine Wiederherstellung oder ohne Speicherkennung geändert.'],barrier:true};
 const merged=Object.create(null),conflicts=[];
 for(const key of new Set([...Object.keys(base),...Object.keys(values),...Object.keys(remote.values)])){
  const old=own(base,key),local=own(values,key),server=own(remote.values,key);
  let result;
  if(same(local,old))result=server;
  else if(same(server,old))result=local;
  else if(key==='tcg-v21-profiles'||key==='tcg-access:v21:'+identity?.username){
   try{
    const parse=v=>v===undefined?undefined:JSON.parse(v);
    const o=parse(old),l=parse(local),r=parse(server);
    const v=mergeField(o,l,r,[key],conflicts);
    result=v===undefined?undefined:JSON.stringify(v);
   }catch{conflicts.push(key);result=server;}
  }else if(same(local,server))result=local;
  else{conflicts.push(key);result=server;}
  if(result!==undefined)merged[key]=result;
 }
 return {values:merged,conflicts,barrier:false};
}
function acceptRemote(remote,merged){
 values=merged;base=copy(remote.values);revision=remote.revision;adminRevision=remote.adminRevision??0;
 operation=null;snapshotId=newId();dirty=!same(values,base);conflict=false;conflictPaths=[];failure='';journal();
}
async function flush(){
 if(testBackup)return true;const g=epoch;clearTimeout(timer);clearTimeout(retryTimer);retryTimer=null;
 if(pending){await pending;if(g!==epoch)return false;return dirty&&!failure?flush():!failure&&!conflict;}
 if(g!==epoch)return false;if(!identity||(!dirty&&!operation))return !failure;if(conflict)return false;
 if(window.navigator?.onLine===false){failure='Offline – Entwurf lokal gesichert.';journal();status();return false;}
 pending=(async()=>{try{
  for(let attempts=0;attempts<3;attempts++){
   if(!operation)operation={id:snapshotId||newId(),values:copy(values),uncertain:strictRecovery};
   const current=operation;dirty=false;journal();
   try{
    const j=await api('profile','PUT',{username:identity.username,revision,values:current.values,...(current.id?{saveId:current.id}:{}),...(strictRecovery?{recovery:true}:{})});
    if(g!==epoch)return;
    revision=j.revision;adminRevision=j.adminRevision??adminRevision;base=copy(current.values);
    operation=null;failure='';stopRetry();conflict=false;conflictPaths=[];dirty=!same(values,base);journal();
    if(!dirty){strictRecovery=false;journal();}
    if(!dirty&&j.currentRevision>revision){
     try{const latest=await api('profile');if(g!==epoch)return;if(same(values,base))acceptRemote(latest,copy(latest.values));}catch{/* Historical acknowledgement is still valid; refresh on the next write. */}
    }
    return;
   }catch(e){
    if(g!==epoch)return;dirty=true;
    if(e.status===409&&!current.uncertain&&!strictRecovery){
     current.rejected=true;journal();
     const remote=await api('profile');if(g!==epoch)return;
     const plan=mergePlan(remote);
     if(!plan.conflicts.length){acceptRemote(remote,plan.values);if(!dirty)return;continue;}
     conflict=plan.barrier?'barrier':'fields';conflictPaths=plan.conflicts;
    }else if(e.status===409){conflict='uncertain';conflictPaths=['Bestätigung einer früheren Speicherung nicht mehr verfügbar.'];}
    else current.uncertain=true;
    failure=e.message;journal();retryLater(e,g);return;
   }
  }
  conflict='fields';conflictPaths=['Profil wurde wiederholt geändert.'];failure='Profil wurde wiederholt geändert.';journal();
 }catch(e){if(g!==epoch)return;dirty=true;if(operation&&!operation.rejected)operation.uncertain=true;failure=e.message;journal();retryLater(e,g);}
 finally{if(g===epoch){pending=null;status();}}})();status();await pending;if(g!==epoch)return false;if(dirty&&!failure)return flush();return !failure&&!conflict;
}
function schedule(){if(testBackup)return;dirty=true;snapshotId=newId();journal();status();clearTimeout(timer);timer=setTimeout(flush,300);}
async function retry(){
 if(!conflict)return flush();
 const g=epoch;
 try{
  const remote=await api('profile');if(g!==epoch)return false;
  const plan=conflict==='uncertain'?{values:copy(remote.values),conflicts:conflictPaths,barrier:true}:mergePlan(remote);
  const labels=plan.conflicts.slice(0,6).join('\n');
  const count=plan.conflicts.length>6?'\n… und '+(plan.conflicts.length-6)+' weitere':'';
  const message=plan.barrier?'Der lokale Entwurf kann nicht sicher zusammengeführt werden. Serverstand laden und lokalen Entwurf verwerfen?':
   'Konfliktfelder vom Server übernehmen und alle sicher zusammenführbaren lokalen Änderungen behalten?';
  if(!window.confirm?.(message+'\n\n'+labels+count+'\n\nAbbrechen behält den lokalen Entwurf.'))return false;
  strictRecovery=false;acceptRemote(remote,plan.values);status();return dirty?flush():true;
 }catch(e){if(g===epoch){failure=e.message;status();}return false;}
}
function draft(){return identity&&!testBackup&&(dirty||operation)?JSON.stringify({...snapshot(),updated:Date.now()},null,2):null;}
function allowedFor(k,name){return k==='tcg-v21-profiles'||k==='tcg-access:v21:'+name||k.startsWith('mesWarn:v21:'+name+':');}
function allowed(k){return allowedFor(k,identity?.username);}
const reserved=k=>typeof k==='string'&&(k===sessionSignal||k.startsWith(recoveryNamespace)||k.startsWith('party-profile-draft:v1:'));
function validateDraft(raw){
 if(!identity||testBackup)throw Error('Bitte mit dem passenden Spielerkonto anmelden.');
 if(typeof raw!=='string'||byteSize(raw)>MAX_DRAFT_BYTES)throw Error('Entwurf ist zu gross oder ungültig.');
 let d;try{d=JSON.parse(raw);}catch{throw Error('Ungültige JSON-Entwurfsdatei.');}
 if(!isObject(d)||d.account!==identity.username)throw Error('Entwurf gehört nicht zu diesem Spielerkonto.');
 if(d.version!==undefined&&d.version!==2)throw Error('Unbekanntes Entwurfsformat.');
 if(!nonnegative(d.revision)||!nonnegative(d.adminRevision??0)||(d.adminRevision??0)>d.revision)throw Error('Ungültige Profilrevision.');
 const safeTree=(root,depth=0)=>{
  if(depth>32)return false;
  if(root===null||typeof root==='boolean'||typeof root==='string')return true;
  if(typeof root==='number')return Number.isFinite(root);
  if(Array.isArray(root))return root.every(x=>safeTree(x,depth+1));
  return isObject(root)&&Object.keys(root).every(k=>!['__proto__','prototype','constructor'].includes(k)&&safeTree(root[k],depth+1));
 };
 const validateValues=v=>{
  if(!isObject(v)||byteSize(JSON.stringify(v))>249000)throw Error('Ungültige oder zu grosse Profildaten.');
  for(const [k,x] of Object.entries(v)){
   if(typeof x!=='string'||!allowedFor(k,identity.username))throw Error('Fremder oder ungültiger Profilbereich.');
   if(k==='tcg-v21-profiles'||k==='tcg-access:v21:'+identity.username){
    let p;try{p=JSON.parse(x);}catch{throw Error('Ungültige Profildaten.');}
    if(!isObject(p)||!safeTree(p)||k==='tcg-v21-profiles'&&Object.keys(p).some(n=>n!==identity.username))throw Error('Ungültige oder fremde Profildaten.');
    if(k==='tcg-v21-profiles'){
     if(Object.hasOwn(p,identity.username)&&!isObject(p[identity.username]))throw Error('Ungültiges Spielerprofil.');
     const check=(v,path)=>{
      if(counter(path)&&!nonnegative(v))throw Error('Ungültiger Statistikzähler.');
      if(isObject(v))for(const [n,x] of Object.entries(v))check(x,[...path,n]);
     };check(p,[k]);
     const profile=p[identity.username]||{};
     if(profile.fangs!==undefined||profile.fangSequence!==undefined){
      const f=profile.fangs??{},seq=profile.fangSequence??0,seen=new Set();
      if(!isObject(f)||!nonnegative(seq))throw Error('Ungültige Fangstatistik.');
      for(const entry of Object.values(f)){if(!isObject(entry)||!nonnegative(entry.count)||entry.count<1||!nonnegative(entry.first)||entry.first<1||entry.first>seq||seen.has(entry.first))throw Error('Ungültige Fangstatistik.');seen.add(entry.first);}
     }
     for(const n of ['tutorial','mesTutorial','standardTutorial','standardDeckTutorial'])if(profile[n]!==undefined&&(!Array.isArray(profile[n])||!profile[n].every(x=>typeof x==='string'||nonnegative(x))))throw Error('Ungültiger Tutorialfortschritt.');
    }
   }
  }
 };
 validateValues(d.base);validateValues(d.values);
 if(d.operation!=null){if(!isObject(d.operation)||!uuid(d.operation.id)||['uncertain','rejected'].some(k=>d.operation[k]!==undefined&&typeof d.operation[k]!=='boolean'))throw Error('Ungültige Speicherkennung.');validateValues(d.operation.values);}
 if(d.storageId!=null&&!uuid(d.storageId))throw Error('Ungültiger Speicherplatz.');
 if(d.updated!==undefined&&(!nonnegative(d.updated)||d.updated>8640000000000000))throw Error('Ungültiger Zeitstempel.');
 if(d.conflict!==undefined&&![false,'fields','barrier','uncertain'].includes(d.conflict))throw Error('Ungültiger Konfliktstatus.');
 if(d.conflictPaths!==undefined&&(!Array.isArray(d.conflictPaths)||d.conflictPaths.length>10000||!d.conflictPaths.every(x=>typeof x==='string')))throw Error('Ungültige Konfliktfelder.');
 if(d.snapshotId!=null&&!uuid(d.snapshotId))throw Error('Ungültige Entwurfskennung.');
 return d;
}
let importing=false;
async function importDraft(raw,sourceId){
 if(!identity||testBackup||authBusy||importing)throw Error('Import momentan nicht möglich.');
 if(dirty||operation||pending)throw Error('Bitte zuerst den aktuellen lokalen Entwurf sichern oder auflösen.');
 const d=validateDraft(raw),g=epoch;
 importing=true;try{
  let remote=await api('profile');
  if(g!==epoch)throw Error('Konto gewechselt. Import abgebrochen.');
  if(dirty||operation||pending)throw Error('Während des Imports wurden lokale Änderungen vorgenommen.');
  if((remote.adminRevision??0)!==(d.adminRevision??0)&&remote.revision<=d.revision)throw Error('Profil wurde administrativ geändert. Entwurf kann nicht sicher übernommen werden.');
  // With a newer server revision, strict replay may only acknowledge a known receipt.
  // A reset clears receipts and therefore cannot resurrect the old snapshot.
  if(remote.revision<d.revision||remote.revision===d.revision&&!same(remote.values,d.base))throw Error('Der gespeicherte Ausgangsstand stimmt nicht überein.');
  if(!d.operation&&!uuid(d.snapshotId)&&remote.revision!==d.revision)throw Error('Älterer Entwurf ohne Speicherkennung: bereits gespeicherte Änderungen sind nicht unterscheidbar.');
  if(d.operation&&!same(d.operation.values,d.values)&&!uuid(d.snapshotId))throw Error('Älterer Entwurf enthält mehrere Änderungen ohne eindeutige Speicherkennung.');
  if(!window.confirm?.('Entwurf für '+identity.username+' prüfen und sicher wiederherstellen? Bereits gespeicherte oder widersprüchliche Änderungen werden nicht erneut gezählt.'))return false;
  if(g!==epoch||dirty||operation||pending)throw Error('Konto oder lokale Änderungen wurden gewechselt.');
  if(sourceId&&uuid(sourceId)){const key=recoveryPrefix(identity.username)+sourceId;try{const stored=native.getItem(key);if(stored===raw)priorSlot={key,raw:stored};}catch{}}
  values=copy(d.values);base=copy(d.base);revision=d.revision;adminRevision=d.adminRevision??0;
  snapshotId=d.snapshotId||d.operation?.id||newId();
  operation=d.operation?{id:d.operation.id,values:copy(d.operation.values),uncertain:true}:null;
  strictRecovery=true;dirty=true;failure='';conflict=false;conflictPaths=[];journal();status();
  // A stale import without a receipt can never be automatically rebased.
  return await flush();
 }finally{importing=false;}
}
function discardRecovery(id,expected){
 if(!identity||testBackup||id===storageId)return false;
 const entry=listedRecovery.get(id);if(!entry||!expected||expected.id!==id)return false;
 const g=epoch,storage=entry.session?window.sessionStorage:native;
 if(!storage||storage.getItem(entry.key)!==entry.raw)throw Error('Entwurf wurde in einem anderen Tab aktualisiert. Bitte Liste neu öffnen.');
 if(entry.session&&(dirty||operation))throw Error('Der aktuelle Entwurf wird noch verwendet.');
 if(!window.confirm?.('Diesen gespeicherten lokalen Entwurf endgültig entfernen? Ungespeicherter Fortschritt kann verloren gehen.'))return false;
 if(g!==epoch||storage.getItem(entry.key)!==entry.raw)throw Error('Entwurf oder Konto wurde inzwischen geändert.');
 storage.removeItem(entry.key);listedRecovery.delete(id);return true;
}
function discardAllRecovery(){
 if(!identity||testBackup)return 0;
 const rows=recoveryList(),g=epoch,entries=rows.map(row=>listedRecovery.get(row.id));
 if(!entries.length||!window.confirm?.('Alle '+entries.length+' älteren lokalen Entwürfe dieses Kontos endgültig entfernen? Der aktuelle Entwurf bleibt erhalten. Ungespeicherter Fortschritt kann verloren gehen.'))return 0;
 if(g!==epoch)return 0;let removed=0;
 for(const entry of entries){try{const storage=entry.session?window.sessionStorage:native;if(entry.session&&(dirty||operation))continue;if(storage?.getItem(entry.key)===entry.raw){storage.removeItem(entry.key);removed++;}}catch{}}
 listedRecovery.clear();return removed;
}
async function recoverLocal(id){
 if(!identity||!uuid(id))throw Error('Ungültiger Entwurf.');
 const raw=native?.getItem(recoveryPrefix(identity.username)+id);if(!raw)throw Error('Entwurf nicht mehr vorhanden.');
 return importDraft(raw,id);
}
window.TCGStore={getItem(k){if(reserved(k))return null;if(!identity){if(invalidated)return null;if(guestMemory.has(k))return guestMemory.get(k);try{return native?.getItem(k)??null;}catch{return null;}}if(!allowed(k))return null;return Object.hasOwn(values,k)?values[k]:null;},setItem(k,v){if(reserved(k))return;if(!identity){if(!invalidated){v=String(v);try{if(!native)throw Error();native.setItem(k,v);guestMemory.delete(k);}catch{guestMemory.set(k,v);}}return;}if(!allowed(k))return;v=String(v);if(k==='tcg-v21-profiles'){try{const profile=JSON.parse(v);if(!isObject(profile)||Object.keys(profile).some(n=>n!==identity.username))return;}catch{return;}}if(values[k]!==v){values[k]=v;schedule();}}};
async function secureSessions(currentPassword,newPassword){
 if(!identity||testBackup||authBusy)throw Error('Kontosicherheit momentan nicht verfügbar.');
 const g=epoch;authBusy=true;
 try{
  if(!await flush())throw Error('Bitte sichere oder bereinige zuerst deinen Profilentwurf.');
  if(g!==epoch||!identity)throw Error('Konto wurde gewechselt.');
  const change=newPassword!==undefined;
  const j=await api(change?'security/password':'security/revoke-all','POST',{currentPassword,...(change?{newPassword}:{}),confirm:true});
  if(g!==epoch)return;
  if(j.reauthenticate!==true)throw Error('Ungültige Serverantwort.');
  invalidateSession();announce();window.dispatchEvent(new CustomEvent('party-security-complete',{detail:{changed:change}}));
 }finally{authBusy=false;}
}
async function recoverPassword(username,code,newPassword){
 if(authBusy||identity)throw Error('Bitte zuerst abmelden.');
 authBusy=true;const g=epoch;
 try{await api('security/recover','POST',{username,code,newPassword},false);if(g!==epoch)throw Error('Konto wurde gewechselt.');}
 finally{authBusy=false;}
}
async function listSessions(){
 if(!identity||testBackup)throw Error('Bitte anmelden.');
 return api('security/sessions');
}
async function revokeOneSession(id,currentPassword,current){
 if(!identity||testBackup||authBusy)throw Error('Kontosicherheit momentan nicht verfügbar.');
 authBusy=true;const g=epoch;
 try{if(current&&!await flush())throw Error('Bitte sichere oder bereinige zuerst deinen Profilentwurf.');if(g!==epoch||!identity)throw Error('Konto wurde gewechselt.');
  const j=await api('security/session/revoke','POST',{id,currentPassword,confirm:true});
  if(g!==epoch)return;
  if(j.reauthenticate===true){invalidateSession();announce();window.dispatchEvent(new CustomEvent('party-security-complete',{detail:{single:true}}));}
 }finally{authBusy=false;}
}
window.TCGAccount={get name(){return identity?.username||'Gast'},get generation(){return epoch},invalidateSession,get online(){return !!identity},secureSessions,recoverPassword,listSessions,revokeOneSession,get admin(){return identity?.role==='admin'},get testing(){return !!testBackup},async enterTest(){if(identity?.role!=='admin'||testBackup)return;if(!await flush())throw Error('Speichern fehlgeschlagen.');testBackup={values,revision};values={};dirty=false;status();},exitTest(){if(!testBackup)return;values=testBackup.values;revision=testBackup.revision;testBackup=null;dirty=false;status();},async adminList(){if(identity?.role!=='admin')throw Error('Kein Adminzugriff.');return api('admin/accounts');},async adminChange(body){if(identity?.role!=='admin')throw Error('Kein Adminzugriff.');return api('admin/change','POST',body);},async login(username,password){if(location.protocol==='file:')throw Error('Spieler-Login ist erst auf der Webseite verfügbar.');await auth('login',{username,password});},async register(username,password,invite){await auth('register',{username,password,invite});},async restore(){if(location.protocol==='file:')return false;if(authBusy)return false;authBusy=true;const g=epoch;try{const data=await api('profile','GET',undefined,false);if(g!==epoch)return false;setIdentity(data);return true}catch{return false}finally{authBusy=false}},async logout(){if(authBusy)throw Error('Eine Anmeldung läuft bereits.');authBusy=true;const g=epoch;try{if(testBackup)this.exitTest();if(identity){const saved=await flush();if(g!==epoch)return;if(!saved&&!window.confirm(storageWarning?'Der Entwurf konnte nicht dauerhaft auf diesem Gerät gesichert werden. Lade ihn vor dem Abmelden herunter. Trotzdem abmelden und möglichen Fortschrittsverlust akzeptieren?':'Fortschritt konnte nicht gespeichert werden. Der lokale Entwurf bleibt auf diesem Gerät. Trotzdem abmelden?'))throw Error(failure||'Fortschritt konnte nicht gespeichert werden.');try{await api('logout','POST',{});}catch(e){if(e.status!==401)throw e;return;}if(g!==epoch)return;setIdentity(null);announce();}else setIdentity(null);}finally{authBusy=false;}},flush,retry,status,draft,importDraft,recoveryList,recoverLocal,discardRecovery,discardAllRecovery,get storageWarning(){return storageWarning},get conflict(){return !!conflict}};window.addEventListener('online',()=>{if(identity&&dirty&&!pending&&!testBackup&&!conflict){stopRetry();flush();}});window.addEventListener('pagehide',()=>{if(identity&&!testBackup&&(dirty||operation))journal();});window.addEventListener('beforeunload',e=>{if(identity&&(dirty||pending||operation)){e.preventDefault();e.returnValue='';}});})();
