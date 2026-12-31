// Presentation only. Never modify game state or expose an uncommitted opponent card.
export function pendingStarter(match, decision, action) {
  if (!match.state.historical || match.state.turn || decision.player !== 0 ||
      decision.prompt !== 'starter' || !action || action.zone !== 'hand' ||
      match.state.players[0].hand[action.index] !== action.card) return null;
  return {match, index: action.index, card: action.card};
}
export function visibleStarter(match, pending) {
  if (!pending || pending.match !== match || match.state.turn ||
      match.state.players[0].active || match.state.players[0].hand[pending.index] !== pending.card) return null;
  return pending;
}

export const feedbackKey='ergo-historical-feedback';
let preference=true,storageWriteFailed=false;
export function feedbackEnabled(){
  if(storageWriteFailed)return preference;
  try{const saved=globalThis.localStorage?.getItem(feedbackKey);if(saved!==null&&saved!==undefined)preference=saved!=='off'&&saved!=='false'&&saved!=='0';}catch{}
  return preference;
}
export function setFeedbackEnabled(value){
  preference=Boolean(value);try{globalThis.localStorage?.setItem(feedbackKey,preference?'on':'off');storageWriteFailed=false;}catch{storageWriteFailed=true;}
}
export const arenaPreferenceKey='ergo-arena-preferences-v1';
const arenaDefaults=Object.freeze({colour:'brand',motion:'full'});
const allowedArena={colour:['brand','matchup','deck','neutral'],motion:['calm','full']};
let arenaSaved={...arenaDefaults},arenaWriteFailed=false;
export function arenaPreferences(){
  if(!arenaWriteFailed)try{
    const raw=globalThis.localStorage?.getItem(arenaPreferenceKey);
    if(raw!==undefined){
      const saved=raw===null?{}:JSON.parse(raw);
      for(const k of Object.keys(arenaDefaults))arenaSaved[k]=allowedArena[k].includes(saved?.[k])?saved[k]:arenaDefaults[k];
    }
  }catch{}
  return {...arenaSaved};
}
export function setArenaPreference(key,value){
  if(!Object.hasOwn(allowedArena,key)||!allowedArena[key].includes(value))return false;
  arenaSaved={...arenaPreferences(),[key]:value};
  try{globalThis.localStorage?.setItem(arenaPreferenceKey,JSON.stringify(arenaSaved));arenaWriteFailed=false;}catch{arenaWriteFailed=true;}
  return true;
}
export function consecutiveOnlineMotion(previous,next){
  return !!(previous?.id===next.id&&previous.game&&next.game&&previous.you===next.you&&previous.spectator===next.spectator&&previous.sequence+1===next.sequence);
}
export function onlineFeedbackChanges(previous,next,before,after,motion){
  return consecutiveOnlineMotion(previous,next)?feedbackChanges(feedbackSnapshot(before),feedbackSnapshot(after),motion):[];
}

const conditions=['poison','burn','asleep','paralyzed','confused'];
const restrictionKinds=new Set(['attackLock','retreatLock','evolutionLock']);
function restrictions(subject,turn){
  return [...new Set((subject.turnEffects??[]).filter(e=>restrictionKinds.has(e.kind)&&e.turn>=turn).map(e=>e.kind+':'+e.turn+':'+(e.attackIndex??'')))];
}
function newRestrictions(old,next,target){
  const added=new Set((next??[]).filter(e=>!(old??[]).includes(e)).map(e=>e.split(':')[0]));
  return [...added].map(kind=>({kind,...target}));
}
const conditionSymbols={poison:'☠',burn:'♨',asleep:'Zz',paralyzed:'ϟ',confused:'?'};

// Palette is decorative only: own selected deck or public active cards.
// Never infer an opponent deck from its hidden hand, deck list or setup.
const palette=Object.freeze({Grass:'#79cc8c',Fire:'#f5a36b',Water:'#76b9ed',Lightning:'#f0d36f',Psychic:'#c9a2ef',Fighting:'#dfaf8a',Darkness:'#9ba8ce',Metal:'#b8c9d1',Dragon:'#e3c783',Colorless:'#b5c5d0'});
const deckArenaProfiles=Object.freeze({
  'charizard':{colour:'#ff9859'},'giratina':{colour:'#d5b46e'},
  'dragapult':{colour:'#a6b7f5'},'mew':{colour:'#f0a7d7'},
  'banette':{colour:'#b39bdb'},
  'chien-pao':{colour:'#82d5ee'},
  'miraidon':{colour:'#e8d16a'},
  'roaring-moon':{colour:'#a48bb9'},
  'gardevoir':{colour:'#e8a9d1'},'crimson-mind':{colour:'#df797f'},
  'lost-box':{colour:'#a3c8e0'},
  'lugia':{colour:'#c3d8e7'},
  'arceus':{colour:'#e2c9a3'},
  'iron-valiant':{colour:'#9ed9cc'},
  'gholdengo':{colour:'#e5bf59'},
  'palkia':{colour:'#91a9e9'},
  'klawf':{colour:'#d9ad81'},
  'regigigas':{colour:'#c9d5aa'},
  'rapid-strike':{colour:'#80c6d9'},
  'zoroark':{colour:'#a99ac5'},
  'pidgeot':{colour:'#e1c6a4'},
  'alakazam':{colour:'#e3b6e9'},
  'basic-box':{colour:'#9bd0bc'},
  'tera-box':{colour:'#c6a6ff'},
  'ghost-arsenal':{colour:'#ad85cf'},
  'slowking':{colour:'#c4a5e0'},
  'mega-excadrill':{colour:'#aebfc8'},
  'ns-zoroark':{colour:'#8d9ac4'},
  'hydrapple':{colour:'#a3d18a'},
  'mega-lucario':{colour:'#d9b18b'},
  'crustle':{colour:'#b1ce78'},
  'dragapult-blaziken':{colour:'#e79c7d'}
});
export function arenaTheme(state,decks,cards,{spectator=false}={}){
  const [own,foe]=state.players;
  const cardType=u=>u?.stack?.length?cards[u.stack.at(-1)]?.type:null;
  const deck=!spectator&&own.deckId?decks.find(d=>d.id===own.deckId):null;
  let ownType=deck?.preview&&cards[deck.preview]?.kind==='pokemon'?cards[deck.preview].type:null;
  if(!ownType&&deck){
    const weights=new Map();
    for(const [id,count] of Object.entries(deck.cards??{})){
      const c=cards[id];if(c?.kind==='pokemon'&&palette[c.type])weights.set(c.type,(weights.get(c.type)??0)+count);
    }
    ownType=[...weights].sort((a,b)=>b[1]-a[1])[0]?.[0];
  }
  ownType??=state.turn||!spectator?cardType(own.active):null;
  const foeType=state.turn?cardType(foe.active):null;
  const profile=deck&&Object.entries(deckArenaProfiles).find(([prefix])=>deck.id===prefix||deck.id.startsWith(prefix+'-'))?.[1];
  return {own:profile?.colour??palette[ownType]??'#91c3b8',foe:palette[foeType]??'#93a7c0'};
}

const patternFor=colour=>({
  '#e52d3b':'fire','#ddb55e':'metal',
  '#79cc8c':'grass','#f5a36b':'fire','#76b9ed':'water','#f0d36f':'lightning',
  '#c9a2ef':'psychic','#dfaf8a':'fighting','#9ba8ce':'darkness','#b8c9d1':'metal',
  '#e3c783':'dragon','#b5c5d0':'neutral', '#ff9859':'fire','#d5b46e':'dragon','#a6b7f5':'dragon','#f0a7d7':'psychic','#b39bdb':'psychic',
  '#82d5ee':'water',
  '#e8d16a':'lightning',
  '#a48bb9':'darkness',
  '#e8a9d1':'psychic',
  '#a3c8e0':'water',
  '#c3d8e7':'neutral',
  '#e2c9a3':'neutral',
  '#9ed9cc':'psychic',
  '#e5bf59':'metal',
  '#91a9e9':'water',
  '#d9ad81':'fighting',
  '#c9d5aa':'neutral',
  '#80c6d9':'fighting',
  '#a99ac5':'darkness',
  '#e1c6a4':'neutral',
  '#e3b6e9':'psychic',
  '#9bd0bc':'grass',
  '#c4a5e0':'psychic',
  '#aebfc8':'metal',
  '#8d9ac4':'darkness',
  '#a3d18a':'grass',
  '#d9b18b':'fighting'
})[colour]??'neutral';
export function arenaAppearance(state,decks,cards,options={},prefs=arenaPreferences()){
  const theme=arenaTheme(state,decks,cards,options);
  const own=prefs.colour==='brand'?'#e52d3b':prefs.colour==='neutral'?'#91c3b8':theme.own;
  const foe=prefs.colour==='brand'?'#ddb55e':prefs.colour==='matchup'?theme.foe:'#93a7c0';
  return {own,foe,ownPattern:patternFor(own),foePattern:patternFor(foe),motion:prefs.motion==='calm'?'calm':'full'};
}
export function applyArenaAppearance(root,appearance){
  root.style.setProperty('--arena-own',appearance.own);
  root.style.setProperty('--arena-foe',appearance.foe);
  root.dataset.arenaOwnPattern=appearance.ownPattern;
  root.dataset.arenaFoePattern=appearance.foePattern;
  root.dataset.arenaMotion=appearance.motion;
}

// Snapshots contain no hand/deck identities, only public counts and visible field state.
export function feedbackSnapshot(state) {
  if (!state?.turn || (!state.historical && state.format!=='standard')) return null;
  return state.players.map(p => ({
    seat:p.index, active:p.active?.id, vstar:!!p.vstarUsed, stadium:state.stadium?.id??null,
    hand:p.hand.length, discard:p.discard.length, prizes:p.prizes?.length??0, lost:p.lostZone?.length??0,
    restrictions:restrictions(p,state.turn),
    itemLock: (p.turnEffects??[]).some(e=>e.kind==='itemLock' && e.turn===state.turn),
    units:[p.active,...p.bench].filter(Boolean).map(u=>({id:u.id,damage:u.damage??0,stage:u.stack?.length??1,usedTurn:u.usedTurn??null,tool:u.tool??null,restrictions:restrictions(u,state.turn),energy:u.energy?.length??0,conditions:conditions.filter(key=>u[key])}))
  }));
}
export function feedbackChanges(before, after, motion=[]) {
  if (!before || !after || before===after) return [];
  const changes=[],byUnit=new Map(),fromUnit=new Map();
  for(const e of motion)if(e.kind==='specialEffect'&&["bossOrders","phantomDive","lostMine","starRequiem","itchyPollen"].includes(e.effect)&&after.some(p=>p.seat===e.player&&p.units.some(u=>u.id===e.unit)))changes.push({kind:e.effect,unit:e.unit});
  // Index the public event batch once; no repeated scans for every card.
  for(const event of motion){
    if(Number.isSafeInteger(event.unit)){
      let list=byUnit.get(event.unit);if(!list)byUnit.set(event.unit,list=[]);list.push(event);
    }
    if(event.kind==='attach'&&Number.isSafeInteger(event.source)){
      let list=fromUnit.get(event.source);if(!list)fromUnit.set(event.source,list=[]);list.push(event);
    }
  }
  if(before[0]&&after[0]&&before[0].stadium!==after[0].stadium)changes.push({kind:'stadium',placed:!!after[0].stadium});
  for (const p of after) {
    const old=before.find(x=>x.seat===p.seat);
    if (!old) continue;
    if (!old.itemLock && p.itemLock) changes.push({kind:'lock',seat:p.seat});
    changes.push(...newRestrictions(old.restrictions,p.restrictions,{seat:p.seat}));
    if (!old.vstar && p.vstar) changes.push({kind:'power',seat:p.seat});
    if (old.active!=null && p.active!=null && old.active!==p.active &&
        old.units.some(u=>u.id===p.active) && p.units.some(u=>u.id===old.active))
      changes.push({kind:'switch',seat:p.seat});
    const prizes=old.prizes-p.prizes;
    if(prizes>0&&motion.some(e=>e.kind==='prize'&&e.player===p.seat))changes.push({kind:'prize',seat:p.seat,amount:prizes});
    if(p.lost>old.lost)changes.push({kind:'lost',seat:p.seat,amount:p.lost-old.lost});
    const knockedOut=new Set(motion.filter(e=>e.kind==='knockout'&&e.player===p.seat&&old.units.some(u=>u.id===e.unit)&&!p.units.some(u=>u.id===e.unit)).map(e=>e.unit));
    if(knockedOut.size)changes.push({kind:'knockout',seat:p.seat,amount:knockedOut.size});
    // Only explicit public departure events, never infer a knockout from an empty slot.
    const departed=new Set(knockedOut);
    for(const event of motion){
      if(!['returnUnit','benchDiscard'].includes(event.kind)||event.player!==p.seat||departed.has(event.unit)||!old.units.some(u=>u.id===event.unit)||p.units.some(u=>u.id===event.unit))continue;
      if(event.kind==='returnUnit'&&!['hand','deck'].includes(event.zone))continue;
      departed.add(event.unit);
      changes.push({kind:event.kind,seat:p.seat,...(event.kind==='returnUnit'?{zone:event.zone}:{})});
    }
    for(const u of p.units){
      const previous=old.units.find(x=>x.id===u.id);
      if(previous)changes.push(...newRestrictions(previous.restrictions,u.restrictions,{unit:u.id}));
      const events=byUnit.get(u.id)??[];
      if(previous && u.energy>previous.energy){
        const added=u.energy-previous.energy,attached=events.filter(e=>['attach','energyAttach'].includes(e.kind)&&e.player===p.seat);
        if(attached.length){
          const totals=new Map();
          for(const e of attached){
            const kind=e.source==='deck'?'energyDeck':e.source==='discard'?'energyRecover':Number.isSafeInteger(e.source)||e.source==='field'?'energyTransfer':'energy';
            totals.set(kind,(totals.get(kind)??0)+1);
          }
          if(attached.length===added)for(const [kind,amount] of totals)changes.push({kind,unit:u.id,amount});
          else changes.push({kind:'energy',unit:u.id,amount:added});
        }
      }
      if(previous && u.energy<previous.energy){
        const removed=previous.energy-u.energy,transferred=(fromUnit.get(u.id)??[]).length;
        if(transferred>0&&transferred<=removed)changes.push({kind:'energyTransferOut',unit:u.id,amount:transferred});
        if(removed>transferred&&events.some(e=>e.kind==='discardAttached'&&e.player===p.seat))changes.push({kind:'energyLoss',unit:u.id,amount:removed-transferred});
      }
      if(events.some(e=>e.kind==='abilityUsed'&&e.player===p.seat)||(previous&&u.usedTurn!=null&&u.usedTurn!==previous.usedTurn))changes.push({kind:'ability',unit:u.id});
      if(previous && u.tool!==previous.tool)changes.push({kind:'tool',unit:u.id,placed:!!u.tool});
      if(previous && u.stage>previous.stage)changes.push({kind:'evolution',unit:u.id});
      const added=previous?u.conditions.filter(c=>!previous.conditions.includes(c)):[];
      if(added.length)changes.push({kind:'condition',unit:u.id,conditions:added});
      if(previous && previous.conditions.length && !u.conditions.length && old.active===u.id && p.active===u.id && u.stage===previous.stage)
        changes.push({kind:'conditionClear',unit:u.id});
      if(previous && previous.damage!==u.damage){
        const delta=u.damage-previous.damage;
        const ticks=events.filter(e=>(e.kind==='damageCounters'&&e.player===p.seat||e.kind==='conditionDamage'&&['poison','burn','stadium'].includes(e.condition))&&Number.isSafeInteger(e.damage)&&e.damage>0);
        const total=ticks.reduce((n,e)=>n+e.damage,0);
        // Motion can span multiple effects; never overstate the confirmed net damage.
        if(delta>0&&total>0&&total<=delta){
          for(const condition of ['poison','burn','stadium']){
            const amount=ticks.filter(e=>e.kind==='conditionDamage'&&e.condition===condition).reduce((n,e)=>n+e.damage,0);
            if(amount)changes.push({kind:'conditionDamage',unit:u.id,condition,amount});
          }
          const counters=ticks.filter(e=>e.kind==='damageCounters').reduce((n,e)=>n+e.damage,0);
          if(counters)changes.push({kind:'damageCounters',unit:u.id,amount:counters});
          if(delta>total)changes.push({kind:'damage',unit:u.id,amount:delta-total});
        }else changes.push({kind:delta>0?'damage':'heal',unit:u.id,amount:Math.abs(delta)});
      }
    }
    const drawn=motion.filter(e=>e.kind==='draw'&&e.player===p.seat&&Number.isSafeInteger(e.count)&&e.count>0).reduce((n,e)=>n+e.count,0);
    if(p.hand>old.hand && drawn)changes.push({kind:'draw',seat:p.seat,amount:drawn});
    if (old.discard!==p.discard&&!knockedOut.size)changes.push({kind:'move',seat:p.seat,zone:'discard'});
    else if(old.hand!==p.hand)changes.push({kind:'move',seat:p.seat,zone:'hand'});
  }
  return changes;
}
// One bounded batch per board. Cancel detached animations and their timer on
// rerender, leave, opt-out, or replacement. No state or network side effects.
const batches=new WeakMap();
export function clearFeedback(root){
  if(!root)return;
  const batch=batches.get(root);
  if(!batch)return;
  batches.delete(root);
  clearTimeout(batch.timer);
  root.classList?.remove('miniArenaPulse');
  if(root.dataset)delete root.dataset.arenaPulse;
  for(const node of batch.nodes)node.remove();
}
// Group by DOM destination and channel before touching the DOM. A card may
// have one impact, one status, one resource and one frame overlay; redundant
// movement pulses and duplicate notifications never hide the important result.
const laneFor=kind=>['damage','heal','knockout','conditionDamage','damageCounters'].includes(kind)?'impact':
  ['condition','conditionClear','lock','attackLock','retreatLock','evolutionLock'].includes(kind)?'status':
  ['energy','energyLoss','energyDeck','energyRecover','energyTransfer','energyTransferOut','tool','prize','lost','draw','returnUnit','benchDiscard'].includes(kind)?'resource':'frame';
const knownKinds=new Set(['bossOrders','phantomDive','lostMine','starRequiem','itchyPollen','energyDeck','energyRecover','energyTransfer','energyTransferOut','damageCounters','ability','conditionDamage','damage','heal','knockout','condition','conditionClear','lock','attackLock','retreatLock','evolutionLock','energy','energyLoss','tool','prize','lost','draw','returnUnit','benchDiscard','power','switch','evolution','stadium','move']);
function targetFor(event){
  const side=event.seat===0?'Your':'Opponent',hand=event.seat===0?'.miniOwnHandCards':'.miniFoeHandCards';
  if(event.kind==='stadium')return '.miniStadiumSpot';
  if(event.unit==null&&event.seat!==0&&event.seat!==1)return null;
  if(event.kind==='draw')return hand;
  if(event.kind==='power')return '.mini'+side+'Prices .miniVstarMarker';
  if(event.kind==='lock'||(restrictionKinds.has(event.kind)&&event.unit==null))return '.mini'+side+'Prices .miniEffectsList';
  if(event.kind==='prize')return '.mini'+side+'Prices .miniPrizeRow';
  if(event.kind==='lost')return '[data-lost-zone="'+event.seat+'"]';
  if(event.kind==='switch')return '.mini'+side+'Active .miniSlotCard';
  if(event.kind==='knockout'||event.kind==='benchDiscard')return '.mini'+side+'Discard .miniPileFace';
  if(event.kind==='returnUnit')return event.zone==='hand'?hand:'.mini'+side+'Deck .miniPileFace';
  if(event.kind==='move')return event.zone==='discard'?'.mini'+side+'Discard .miniPileFace':hand;
  if(!Number.isSafeInteger(event.unit))return null;
  return '[data-unit="'+event.unit+'"] .miniSlotCard';
}
function labelFor(event){
  const signature={bossOrders:'↕ Befehl vom Boss',phantomDive:'✦ Phantomsturzflug',lostMine:'◉ Nirgendwo-Mine',starRequiem:'✧ Sternenrequiem',itchyPollen:'✿ Juckende Pollen'};
  if(Object.hasOwn(signature,event.kind))return signature[event.kind];
  const amount=Number.isSafeInteger(event.amount)&&event.amount>0?event.amount:null;
  if(event.kind==='conditionDamage')return amount?(event.condition==='stadium'?'Stadion':conditionSymbols[event.condition]??'')+' −'+amount:'';
  if(event.kind==='damageCounters')return amount?'◉ −'+amount:'';
  if(['energyDeck','energyRecover','energyTransfer','energyTransferOut'].includes(event.kind)){
    const symbol={energyDeck:'⇣',energyRecover:'↶',energyTransfer:'↪',energyTransferOut:'↗'}[event.kind];
    return amount?symbol+(event.kind==='energyTransferOut'?'−':'+')+amount+' ⚡':'';
  }
  if(event.kind==='ability')return '✦ Fähigkeit';
  if(event.kind==='damage'||event.kind==='heal')return amount?(event.kind==='heal'?'+':'−')+amount:'';
  if(event.kind==='energy'||event.kind==='energyLoss')return amount?(event.kind==='energy'?'+':'−')+amount+' ⚡':'';
  if(['prize','lost','draw'].includes(event.kind))return amount?'+'+amount:'';
  if(event.kind==='tool')return event.placed?'◇':'−◇';
  if(event.kind==='stadium')return event.placed?'✧':'−✧';
  if(event.kind==='conditionClear')return '✓';
  if(event.kind==='power'||event.kind==='evolution')return '✦';
  if(event.kind==='switch')return '↕';
  if(event.kind==='knockout')return amount>1?amount+' × K.O.':'K.O.';
  if(event.kind==='condition')return (Array.isArray(event.conditions)?event.conditions:[]).map(c=>conditionSymbols[c]).filter(Boolean).join(' ');
  if(event.kind==='attackLock')return 'Attacke ⊘';
  if(event.kind==='retreatLock')return 'Rückzug ⊘';
  if(event.kind==='evolutionLock')return 'Entwicklung ⊘';
  if(event.kind==='returnUnit')return event.zone==='hand'?'↶ Hand':'↶ Deck';
  if(event.kind==='benchDiscard')return 'Bank −';
  if(event.kind==='lock')return 'Items ⊘';
  return '';
}
const priority={impact:0,status:1,resource:2,frame:3};
function buildFeedback(events,resolve){
  const destinations=new Map(),selectors=new Map();
  for(const event of events.slice(0,256)){
    if(!event||!knownKinds.has(event.kind))continue;
    const selector=targetFor(event);if(!selector)continue;
    if(!selectors.has(selector)){
      if(selectors.size>=64)continue;
      selectors.set(selector,resolve(selector));
    }
    const target=selectors.get(selector);if(!target)continue;
    let lanes=destinations.get(target);
    if(!lanes){lanes=new Map();destinations.set(target,lanes);}
    const lane=laneFor(event.kind),label=labelFor(event);
    let item=lanes.get(lane);
    if(!item){item={selector,target,lane,kind:event.kind,labels:[],overflow:0,seen:new Set()};lanes.set(lane,item);}
    if(item.kind==='move'&&event.kind!=='move')item.kind=event.kind;
    if(['bossOrders','phantomDive','lostMine','starRequiem','itchyPollen'].includes(event.kind))item.kind=event.kind;
    if(event.kind==='lock')item.kind='lock';
    if(label&&!item.seen.has(label)){
      item.seen.add(label);
      if(item.labels.length<3)item.labels.push(label);else item.overflow++;
    }
  }
  // Give each affected target a visible effect before allocating extra lanes.
  const queues=[...destinations.values()].map(lanes=>[...lanes.values()].sort((a,b)=>priority[a.lane]-priority[b.lane]));
  const selected=[];
  for(let round=0;round<4&&selected.length<24;round++){
    const items=queues.map(q=>q[round]).filter(Boolean).sort((a,b)=>priority[a.lane]-priority[b.lane]);
    selected.push(...items.slice(0,24-selected.length));
  }
  return selected.map(({seen,...item})=>item);
}
export function planFeedback(events){
  return buildFeedback(events,selector=>selector).map(({target,...item})=>item);
}
export function paintFeedback(root, events, enabled, reducedMotion) {
  clearFeedback(root);
  if (!enabled || reducedMotion || root.ownerDocument?.hidden) return;
  const nodes=[],plan=buildFeedback(events,selector=>{
    const fallback=selector.endsWith(' .miniVstarMarker')||selector.endsWith(' .miniEffectsList')?selector.replace(/ (?:\.miniVstarMarker|\.miniEffectsList)$/,' .miniPrizeRow'):null;
    return root.querySelector(selector)??(fallback?root.querySelector(fallback):null);
  });
  const lanes=new Map();for(const item of plan)lanes.set(item.target,(lanes.get(item.target)??0)+1);
  for(const item of plan){
    const target=item.target;
    const animation=target.ownerDocument.createElement('span');
    animation.className='historicalFeedback historicalFeedback-'+item.kind+' historicalFeedback-lane-'+item.lane+(lanes.get(target)>1?' historicalFeedback-mixed':'');
    animation.setAttribute('aria-hidden','true');
    animation.textContent=item.labels.join(' · ')+(item.overflow?' +'+item.overflow:'');
    if(item.kind==='lock'&&root.dataset?.arenaMotion!=='calm')for(let i=0;i<4;i++){const dot=target.ownerDocument.createElement('i');dot.style.setProperty('--dot',String(i));animation.append(dot);}
    target.append(animation);
    nodes.push(animation);
    animation.addEventListener('animationend',event=>{if(event.target===animation)animation.remove();});
  }
  if(nodes.length){
    const accents=plan.filter(item=>item.lane==='impact'||item.lane==='frame'&&item.kind!=='move'||item.kind.startsWith('energy'));
    if(accents.length&&root.dataset?.arenaMotion!=='calm'){
      const seats=new Set();
      for(const item of accents){
        const seat=item.target.closest?.('[data-seat]')?.dataset.seat;
        if(seat==='0'||seat==='1')seats.add(seat);
        else if(item.selector.includes('miniYour')||item.selector.includes('miniOwn'))seats.add('0');
        else if(item.selector.includes('miniOpponent')||item.selector.includes('miniFoe'))seats.add('1');
        else{seats.add('0');seats.add('1');}
      }
      if(root.dataset)root.dataset.arenaPulse=seats.size===2?'both':seats.has('0')?'own':'foe';
      root.classList?.add('miniArenaPulse');
    }
    const batch={nodes,timer:null};
    batches.set(root,batch);
    batch.timer=setTimeout(()=>{if(batches.get(root)===batch)clearFeedback(root);},1100);
  }
}
