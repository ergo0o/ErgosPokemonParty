const ACCESS=[{id:'default',kind:'sleeve',name:'Standard',image:data.cardBack},{id:'tera',kind:'sleeve',name:'Tera-Pikachu-ex',req:'Pokémon Catch: Tutorial abschliessen'},{id:'151',kind:'sleeve',name:'151 ETB',req:'Pokémon Catch: 1 Sieg'},...['grass','fire','water','lightning'].flatMap((t,i)=>[{id:t,kind:'sleeve',name:['Bisasam','Glumanda','Schiggy','Pikachu'][i],req:'Mit diesem Deck gewinnen'},{id:'coin-'+t,kind:'coin',name:['Bisasam','Glumanda','Schiggy','Pikachu'][i],req:'Mein erstes Spiel: Tutorial abschliessen'}]),{id:'defaultCoin',kind:'coin',name:'Goldene Pikachu-Münze',image:'heads.webp'}].map(a=>({...a,image:a.image||'accessories/'+a.id+'.webp'}));
function accRead(who=$('account').value){try{const key='tcg-access:v21:'+who,raw=TCGStore.getItem(key);if(raw)return JSON.parse(raw);const legacy=who==='Gast'?JSON.parse(TCGStore.getItem('tcg-access:Gast')||'{}'):{};const valid=eligibleRewards(read()[who]||{});const p={unlocked:(legacy.unlocked||[]).filter(id=>valid.includes(id))};for(const kind of ['sleeve','coin'])if(p.unlocked.includes(legacy[kind]))p[kind]=legacy[kind];TCGStore.setItem(key,JSON.stringify(p));return p}catch{return {}}}
function accWrite(p,who=$('account').value){try{TCGStore.setItem('tcg-access:v21:'+who,JSON.stringify(p))}catch{}}
function eligibleRewards(stats,event,deck){const ids=[];const allow=x=>!event||event===x;if(allow('catchTutorial')&&(stats.tutorial||[]).length>=LESSONS.length)ids.push('tera');if(allow('catchWin')&&stats.wins>0)ids.push('151');if(allow('mesWin'))for(const t of ['grass','fire','water','lightning'])if((!deck||deck===t)&&stats.mes?.[t]?.wins>0)ids.push(t);if(allow('mesTutorial')&&(stats.mesTutorial||[]).length>=10)ids.push(...['grass','fire','water','lightning'].map(t=>'coin-'+t));return ids;}
function unlocked(a,p){return !!window.TCGAccount?.admin||!a.req||(p.unlocked||[]).includes(a.id)}
function equip(id,who=$('account').value){const p=accRead(who),a=ACCESS.find(x=>x.id===id);if(a&&unlocked(a,p)){p[a.kind]=id;accWrite(p,who)}}
function ownSleeve(){return ACCESS.find(x=>x.id===accRead().sleeve&&x.kind==='sleeve')?.image||data.cardBack}
// Background assets can be registered in ACCESS with kind 'background'.
function ownBackground(){if(!ACCESS.some(x=>x.kind==='background'))return null;const account=$('account');if(!account)return null;const p=accRead(account.value);return ACCESS.find(x=>x.kind==='background'&&x.id===p.background&&unlocked(x,p))?.image||null}
// Personal mats are local presentation only; never send them in multiplayer actions.
function applyOwnBackground(root,asset=ownBackground()){if(!root)return;root.classList.toggle('personalPlaymat',!!asset);if(asset)root.style.setProperty('--personal-playmat-image','url('+JSON.stringify(path(asset))+')');else root.style.removeProperty('--personal-playmat-image');}
function ownCoin(){return ACCESS.find(x=>x.id===accRead().coin&&x.kind==='coin')?.image||'heads.webp'}
function cpuSleeve(t){return t?'accessories/'+t+'.webp':data.cardBack}
function cpuCoin(t){return t?'accessories/coin-'+t+'.webp':'heads.webp'}
function setCoin(el,asset){el.querySelector('.heads').style.backgroundImage=`url("${path(asset)}")`}
const BACKGROUND_REWARDS=[
 ['mes','standard','lightning','Pikachu'],['mes','standard','grass','Bisasam'],['mes','standard','fire','Glumanda'],['mes','standard','water','Schiggy'],
 ['tcg','standard','dragapult-hammers','Katapuldra'],['tcg','standard','alakazam-clefairy','Abra / Simsala'],['tcg','standard','basic-box','Mega-Kangama'],['tcg','standard','mega-excadrill','Mega-Stalobor'],['tcg','standard','slowking','Laschoking'],['tcg','standard','mega-lucario','Mega-Lucario'],['tcg','standard','ns-zoroark','Zoroark'],['tcg','standard','hydrapple','Meganie']
].map(([mode,variant,deck,name])=>({mode,variant,deck,name,id:'background-'+deck,kind:'background',req:'10 Multiplayer-Siege mit diesem Deck',image:'accessories/background-'+deck+'.webp'}));
ACCESS.push({id:'background-default',kind:'background',name:'Standard',image:null},...BACKGROUND_REWARDS);
async function refreshBackgroundRewards(){
 const who=window.TCGAccount?.name;
 if(!window.TCGAccount?.online||window.TCGAccount.testing)return null;
 const res=await fetch('/api/results/backgrounds',{credentials:'same-origin',cache:'no-store'});
 if(!res.ok)throw Error('Hintergrund-Fortschritt nicht verfügbar.');
 const result=await res.json();
 if(window.TCGAccount.name!==who||window.TCGAccount.testing)return null;
 const p=accRead(who);p.unlocked??=[];
 const counts={};
 for(const a of BACKGROUND_REWARDS){
  const n=(result.decks||[]).filter(d=>d.mode===a.mode&&d.variant===a.variant&&d.deck===a.deck).reduce((sum,d)=>sum+Number(d.wins||0),0);
  counts[a.id]=n;
  if((n>=10||result.allUnlocked===true)&&!p.unlocked.includes(a.id))p.unlocked.push(a.id);
 }
 p.backgroundWins=counts;accWrite(p,who);return counts;
}
function openAccessories(onBack, refresh=true){
 const p=accRead(),who=window.TCGAccount?.name;
 const selected={sleeve:'default',coin:'defaultCoin',background:'background-default'};
 const labels={sleeve:'Sleeves',coin:'Münzen',background:'Spielhintergründe'};
 const d=info('<h2>Meine Accessoires</h2>'+['sleeve','coin','background'].map(k=>'<h3>'+labels[k]+'</h3><div class="accessGrid '+(k==='background'?'accessBackgroundGrid':'')+'">'+ACCESS.filter(a=>a.kind===k).map(a=>{
 const ok=unlocked(a,p),active=(p[k]||selected[k])===a.id;
 const preview=k==='background'?'<span class="accessBackgroundPreview">'+(a.image?'<img src="'+path(a.image)+'" alt="" onerror="this.hidden=true">':'')+'</span>':'<img class="'+k+'" src="'+path(a.image)+'" alt="">';
 const progress=Math.min(10,p.backgroundWins?.[a.id]||0);
 const status=active?'✓ Ausgerüstet':ok?'Ausrüsten':k==='background'?'🔒 '+progress+'/10 Multiplayer-Siege':'🔒 '+a.req;
 return '<button data-equip="'+a.id+'" '+(ok?'':'disabled')+' class="accessTile '+(active?'equipped':'')+'">'+preview+'<b>'+a.name+'</b><small>'+status+'</small></button>';
 }).join('')+'</div>').join('')+'<p data-background-status role="status"></p><h3>Energien</h3><p>Weitere Designs folgen.</p>'+(onBack?'<button id="accBack">Zurück</button>':''),'accessModal');
 d.querySelectorAll('[data-equip]').forEach(b=>b.onclick=()=>{equip(b.dataset.equip);openAccessories(onBack,false)});
 if(onBack)d.querySelector('#accBack').onclick=onBack;
 if(refresh&&window.TCGAccount?.online&&!window.TCGAccount.testing){
 const marker=d.querySelector('[data-background-status]');marker.textContent='Multiplayer-Fortschritt wird geladen …';
 refreshBackgroundRewards().then(()=>{if(marker.isConnected&&window.TCGAccount.name===who)openAccessories(onBack,false);}).catch(()=>{if(marker.isConnected)marker.textContent='Multiplayer-Fortschritt konnte nicht aktualisiert werden.';});
 }
}
function checkRewards(who,event,deck){if(!event)return;const stats=read()[who]||{},p=accRead(who);p.unlocked??=[];const ids=eligibleRewards(stats,event,deck);const fresh=ids.filter(id=>!p.unlocked.includes(id));if(!fresh.length)return;p.unlocked.push(...fresh);accWrite(p,who);const dlg=$('modal'),old=$('modalContent').firstElementChild,oldClass=$('modalContent').className;const restore=()=>{if(old)modal(old,oldClass);else dlg.close()};const reward=document.createElement('dialog');reward.className='rewardDialog';document.body.append(reward);function dismiss(){reward.close();reward.remove()}reward.innerHTML=`<button class="rewardClose" aria-label="Schliessen">×</button><h2>Neu freigeschaltet!</h2><div class="accessGrid">${fresh.map(id=>{const a=ACCESS.find(x=>x.id===id);return `<div class="accessTile"><img class="${a.kind}" src="${path(a.image)}"><b>${a.name}</b><button data-reward="${id}">Ausrüsten</button></div>`}).join('')}</div><button id="allAccess">Alle Accessoires anschauen</button>`;reward.querySelector('.rewardClose').onclick=dismiss;reward.addEventListener('cancel',e=>{e.preventDefault();dismiss()});reward.querySelectorAll('[data-reward]').forEach(b=>b.onclick=()=>{equip(b.dataset.reward,who);if(fresh.length===1)dismiss();else{reward.querySelectorAll('[data-reward]').forEach(x=>x.textContent='Ausrüsten');b.textContent='✓ Ausgerüstet'}});reward.querySelector('#allAccess').onclick=()=>{dismiss();openAccessories(restore)};reward.showModal()}
