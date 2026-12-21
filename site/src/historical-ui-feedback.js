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

// Snapshots contain no hand/deck identities, only public counts and visible field state.
export function feedbackSnapshot(state) {
  if (!state.historical || !state.turn) return null;
  return state.players.map(p => ({
    seat:p.index, active:p.active?.id, vstar:!!p.vstarUsed,
    hand:p.hand.length, discard:p.discard.length,
    itemLock: (p.turnEffects??[]).some(e=>e.kind==='itemLock' && e.turn===state.turn),
    units:[p.active,...p.bench].filter(Boolean).map(u=>({id:u.id,damage:u.damage??0}))
  }));
}
export function feedbackChanges(before, after) {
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
    for(const u of p.units){
      const previous=old.units.find(x=>x.id===u.id);
      if(previous && previous.damage!==u.damage)
        changes.push({kind:u.damage>previous.damage?'damage':'heal',unit:u.id,amount:Math.abs(u.damage-previous.damage)});
    }
    if (old.hand!==p.hand || old.discard!==p.discard) changes.push({kind:'move',seat:p.seat,zone:old.discard!==p.discard?'discard':'hand'});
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
      event.kind==='move'?root.querySelector(event.zone==='discard'?'.mini'+side+'Discard':event.seat===0?'.miniOwnHandCards':'.miniOpponentHand'):
      root.querySelector('[data-unit="'+event.unit+'"] .miniSlotCard');
    if(!target)continue;
    const animation=target.ownerDocument.createElement('span');
    animation.className='historicalFeedback historicalFeedback-'+event.kind;
    animation.setAttribute('aria-hidden','true');
    if(event.kind==='damage'||event.kind==='heal')animation.textContent=(event.kind==='heal'?'+':'−')+event.amount;
    else if(event.kind==='switch')animation.textContent='↕';
    else if(event.kind==='lock')for(let i=0;i<8;i++){const dot=target.ownerDocument.createElement('i');dot.style.setProperty('--dot',String(i));animation.append(dot);}
    target.append(animation);
    animation.addEventListener('animationend',()=>animation.remove(),{once:true});
    // Also clean up if CSS motion is suppressed or the node is replaced.
    setTimeout(()=>animation.remove(),1100);
  }
}
