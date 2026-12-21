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
export function onlineFeedbackChanges(previous,next,before,after,motion){
  return previous?.id===next.id&&previous.game&&next.game&&previous.sequence+1===next.sequence
    ?feedbackChanges(feedbackSnapshot(before),feedbackSnapshot(after),motion):[];
}

const conditions=['poison','burn','asleep','paralyzed','confused'];
const conditionSymbols={poison:'☠',burn:'♨',asleep:'Zz',paralyzed:'ϟ',confused:'?'};

// Snapshots contain no hand/deck identities, only public counts and visible field state.
export function feedbackSnapshot(state) {
  if (!state?.turn || (!state.historical && state.format!=='standard')) return null;
  return state.players.map(p => ({
    seat:p.index, active:p.active?.id, vstar:!!p.vstarUsed, stadium:state.stadium?.id??null,
    hand:p.hand.length, discard:p.discard.length, prizes:p.prizes?.length??0, lost:p.lostZone?.length??0,
    itemLock: (p.turnEffects??[]).some(e=>e.kind==='itemLock' && e.turn===state.turn),
    units:[p.active,...p.bench].filter(Boolean).map(u=>({id:u.id,damage:u.damage??0,stage:u.stack?.length??1,tool:u.tool??null,energy:u.energy?.length??0,conditions:conditions.filter(key=>u[key])}))
  }));
}
export function feedbackChanges(before, after, motion=[]) {
  if (!before || !after) return [];
  const changes=[];
  if(before[0]&&after[0]&&before[0].stadium!==after[0].stadium)changes.push({kind:'stadium',placed:!!after[0].stadium});
  for (const p of after) {
    const old=before.find(x=>x.seat===p.seat);
    if (!old) continue;
    if (!old.itemLock && p.itemLock) changes.push({kind:'lock',seat:p.seat});
    if (!old.vstar && p.vstar) changes.push({kind:'power',seat:p.seat});
    if (old.active!=null && p.active!=null && old.active!==p.active &&
        old.units.some(u=>u.id===p.active) && p.units.some(u=>u.id===old.active))
      changes.push({kind:'switch',seat:p.seat});
    const prizes=old.prizes-p.prizes;
    if(prizes>0&&motion.some(e=>e.kind==='prize'&&e.player===p.seat))changes.push({kind:'prize',seat:p.seat,amount:prizes});
    if(p.lost>old.lost)changes.push({kind:'lost',seat:p.seat,amount:p.lost-old.lost});
    const knockedOut=new Set(motion.filter(e=>e.kind==='knockout'&&e.player===p.seat&&old.units.some(u=>u.id===e.unit)&&!p.units.some(u=>u.id===e.unit)).map(e=>e.unit));
    if(knockedOut.size)changes.push({kind:'knockout',seat:p.seat,amount:knockedOut.size});
    for(const u of p.units){
      const previous=old.units.find(x=>x.id===u.id);
      if(previous && u.energy>previous.energy && motion.some(e=>e.kind==='attach'&&e.unit===u.id&&e.player===p.seat))
        changes.push({kind:'energy',unit:u.id,amount:u.energy-previous.energy});
      if(previous && u.energy<previous.energy && motion.some(e=>e.kind==='discardAttached'&&e.unit===u.id&&e.player===p.seat))
        changes.push({kind:'energyLoss',unit:u.id,amount:previous.energy-u.energy});
      if(previous && u.tool!==previous.tool)changes.push({kind:'tool',unit:u.id,placed:!!u.tool});
      if(previous && u.stage>previous.stage)changes.push({kind:'evolution',unit:u.id});
      const added=previous?u.conditions.filter(c=>!previous.conditions.includes(c)):[];
      if(added.length)changes.push({kind:'condition',unit:u.id,conditions:added});
      if(previous && previous.conditions.length && !u.conditions.length && old.active===u.id && p.active===u.id && u.stage===previous.stage)
        changes.push({kind:'conditionClear',unit:u.id});
      if(previous && previous.damage!==u.damage)
        changes.push({kind:u.damage>previous.damage?'damage':'heal',unit:u.id,amount:Math.abs(u.damage-previous.damage)});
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
  for(const node of batch.nodes)node.remove();
}
export function paintFeedback(root, events, enabled, reducedMotion) {
  clearFeedback(root);
  if (!enabled || reducedMotion || root.ownerDocument?.hidden) return;
  const nodes=[];
  // Real matches have a small field; the cap also protects malformed/replayed input.
  for(const event of events.slice(0,32)){
    const side=event.seat===0?'Your':'Opponent';
    const target=event.kind==='stadium'?root.querySelector('.miniStadiumSpot'):
      event.kind==='draw'?root.querySelector(event.seat===0?'.miniOwnHandCards':'.miniOpponentHand'):
      event.kind==='power'?(root.querySelector('.mini'+side+'Prices .miniVstarMarker')??root.querySelector('.mini'+side+'Prices .miniPrizeRow')):
      event.kind==='lock'?root.querySelector('.mini'+side+'Prices .miniEffectsList'):
      event.kind==='prize'?root.querySelector('.mini'+side+'Prices .miniPrizeRow'):
      event.kind==='lost'?root.querySelector('[data-lost-zone="'+event.seat+'"]'):
      event.kind==='switch'?root.querySelector('.mini'+side+'Active .miniSlotCard'):
      event.kind==='knockout'?root.querySelector('.mini'+side+'Discard'):
      event.kind==='move'?root.querySelector(event.zone==='discard'?'.mini'+side+'Discard':event.seat===0?'.miniOwnHandCards':'.miniOpponentHand'):
      root.querySelector('[data-unit="'+event.unit+'"] .miniSlotCard');
    if(!target)continue;
    const animation=target.ownerDocument.createElement('span');
    animation.className='historicalFeedback historicalFeedback-'+event.kind;
    animation.setAttribute('aria-hidden','true');
    if(event.kind==='damage'||event.kind==='heal')animation.textContent=(event.kind==='heal'?'+':'−')+event.amount;
    else if(event.kind==='energy'||event.kind==='energyLoss')animation.textContent=(event.kind==='energy'?'+' :'−')+event.amount+' ⚡';
    else if(event.kind==='tool')animation.textContent=event.placed?'◇':'−◇';
    else if(event.kind==='stadium')animation.textContent=event.placed?'✧':'−✧';
    else if(event.kind==='conditionClear')animation.textContent='✓';
    else if(event.kind==='draw')animation.textContent='+'+event.amount;
    else if(event.kind==='prize'||event.kind==='lost')animation.textContent='+'+event.amount;
    else if(event.kind==='power')animation.textContent='✦';
    else if(event.kind==='switch')animation.textContent='↕';
    else if(event.kind==='knockout')animation.textContent=event.amount>1?event.amount+' × K.O.':'K.O.';
    else if(event.kind==='evolution')animation.textContent='✦';
    else if(event.kind==='condition')animation.textContent=event.conditions.map(c=>conditionSymbols[c]).filter(Boolean).join(' ');
    else if(event.kind==='lock')for(let i=0;i<8;i++){const dot=target.ownerDocument.createElement('i');dot.style.setProperty('--dot',String(i));animation.append(dot);}
    target.append(animation);
    nodes.push(animation);
    animation.addEventListener('animationend',event=>{if(event.target===animation)animation.remove();});
  }
  if(nodes.length){
    const batch={nodes,timer:null};
    batches.set(root,batch);
    batch.timer=setTimeout(()=>{if(batches.get(root)===batch)clearFeedback(root);},1100);
  }
}
