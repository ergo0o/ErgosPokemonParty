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

const conditions=['poison','burn','asleep','paralyzed','confused'];
const conditionSymbols={poison:'☠',burn:'♨',asleep:'Zz',paralyzed:'ϟ',confused:'?'};

// Snapshots contain no hand/deck identities, only public counts and visible field state.
export function feedbackSnapshot(state) {
  if (!state.historical || !state.turn) return null;
  return state.players.map(p => ({
    seat:p.index, active:p.active?.id, vstar:!!p.vstarUsed,
    hand:p.hand.length, discard:p.discard.length,
    itemLock: (p.turnEffects??[]).some(e=>e.kind==='itemLock' && e.turn===state.turn),
    units:[p.active,...p.bench].filter(Boolean).map(u=>({id:u.id,damage:u.damage??0,stage:u.stack?.length??1,conditions:conditions.filter(key=>u[key])}))
  }));
}
export function feedbackChanges(before, after, motion=[]) {
  if (!before || !after) return [];
  const changes=[];
  for (const p of after) {
    const old=before.find(x=>x.seat===p.seat);
    if (!old) continue;
    if (!old.itemLock && p.itemLock) changes.push({kind:'lock',seat:p.seat});
    if (!old.vstar && p.vstar) changes.push({kind:'power',seat:p.seat});
    if (old.active!=null && p.active!=null && old.active!==p.active &&
        old.units.some(u=>u.id===p.active) && p.units.some(u=>u.id===old.active))
      changes.push({kind:'switch',seat:p.seat});
    const knockedOut=new Set(motion.filter(e=>e.kind==='knockout'&&e.player===p.seat&&old.units.some(u=>u.id===e.unit)&&!p.units.some(u=>u.id===e.unit)).map(e=>e.unit));
    if(knockedOut.size)changes.push({kind:'knockout',seat:p.seat,amount:knockedOut.size});
    for(const u of p.units){
      const previous=old.units.find(x=>x.id===u.id);
      if(previous && u.stage>previous.stage)changes.push({kind:'evolution',unit:u.id});
      const added=previous?u.conditions.filter(c=>!previous.conditions.includes(c)):[];
      if(added.length)changes.push({kind:'condition',unit:u.id,conditions:added});
      if(previous && previous.damage!==u.damage)
        changes.push({kind:u.damage>previous.damage?'damage':'heal',unit:u.id,amount:Math.abs(u.damage-previous.damage)});
    }
    if (old.discard!==p.discard&&!knockedOut.size)changes.push({kind:'move',seat:p.seat,zone:'discard'});
    else if(old.hand!==p.hand)changes.push({kind:'move',seat:p.seat,zone:'hand'});
  }
  return changes;
}
export function paintFeedback(root, events, enabled, reducedMotion) {
  if (!enabled || reducedMotion) return;
  for(const event of events){
    const side=event.seat===0?'Your':'Opponent';
    const target=event.kind==='power'?root.querySelector('.mini'+side+'Prices .miniVstarMarker'):
      event.kind==='lock'?root.querySelector('.mini'+side+'Prices .miniEffectsList'):
      event.kind==='switch'?root.querySelector('.mini'+side+'Active .miniSlotCard'):
      event.kind==='knockout'?root.querySelector('.mini'+side+'Discard'):
      event.kind==='move'?root.querySelector(event.zone==='discard'?'.mini'+side+'Discard':event.seat===0?'.miniOwnHandCards':'.miniOpponentHand'):
      root.querySelector('[data-unit="'+event.unit+'"] .miniSlotCard');
    if(!target)continue;
    const animation=target.ownerDocument.createElement('span');
    animation.className='historicalFeedback historicalFeedback-'+event.kind;
    animation.setAttribute('aria-hidden','true');
    if(event.kind==='damage'||event.kind==='heal')animation.textContent=(event.kind==='heal'?'+':'−')+event.amount;
    else if(event.kind==='switch')animation.textContent='↕';
    else if(event.kind==='knockout')animation.textContent=event.amount>1?event.amount+' × K.O.':'K.O.';
    else if(event.kind==='evolution')animation.textContent='✦';
    else if(event.kind==='condition')animation.textContent=event.conditions.map(c=>conditionSymbols[c]).filter(Boolean).join(' ');
    else if(event.kind==='lock')for(let i=0;i<8;i++){const dot=target.ownerDocument.createElement('i');dot.style.setProperty('--dot',String(i));animation.append(dot);}
    target.append(animation);
    animation.addEventListener('animationend',()=>animation.remove(),{once:true});
    // Also clean up if CSS motion is suppressed or the node is replaced.
    setTimeout(()=>animation.remove(),1100);
  }
}
