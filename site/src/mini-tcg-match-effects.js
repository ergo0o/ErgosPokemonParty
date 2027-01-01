const any = () => true;
const draw = n => function* (r) { r.draw(r.p, n); };
const drawTo = n => function* (r) { r.draw(r.p, n - r.p.hand.length); };
const effect = (legal, run) => ({ legal, run });

function* take(r, zone, prompt, filter, limit, receive, { optional = false, firstRequired = false, context } = {}) {
  for (let i = 0; i < limit; i++) {
    const pick = yield* r.pickCards(r.p, prompt, zone, filter, optional && (!firstRequired || i > 0), { ...context, selectionLimit: limit, selectionStep: i });
    if (!pick) break;
    receive(r.remove(r.p[zone], pick.index));
  }
}

function* searchHand(r, filter, n = 1, optional = true) {
  const found = [];
  yield* take(r, 'deck', 'searchHand', filter, n, id => found.push(id), { optional });
  yield* finishSearch(r, found, filter !== any || r.state.legacyRules===true);
}

function* teraSearch(r, filter, n, source) {
  const found=[];
  for(let i=0;i<n;i++){
    const pick=yield* r.pickCards(r.p,'searchHand','deck',filter,true,{teraSearch:source,selected:[...found],selectionStep:i,selectionLimit:n});
    if(!pick)break;
    found.push(r.takeDeckCard(r.p,pick.index));
  }
  yield* finishSearch(r,found,true);
}
function* finishSearch(r, found, reveal = true) {
  // Only a search restricted by card characteristics needs public proof.
  if (reveal) yield* r.reveal(r.p, found, { destinations: found.map(() => 'hand') });
  r.p.hand.push(...found);
  r.shuffle(r.p.deck);
}

function* searchBench(r, filter, n) {
  yield* take(r, 'deck', 'searchBench', filter, Math.min(n, r.space(r.p)), id => r.bench(r.p, id), { optional: true });
  r.shuffle(r.p.deck);
}

function* recycle(r, filter, n, zone) {
  const received = [];
  yield* take(r, 'discard', zone === 'deck' ? 'recycle' : 'recover', filter, n, id => received.push(id),
    { optional: n > 1, firstRequired: true });
  yield* r.reveal(r.p, received, { zone: 'discard', destinations: received.map(() => zone), label: 'recover' });
  r.p[zone].push(...received);
  if (zone === 'deck' && received.length) r.shuffle(r.p.deck);
}

function attachFromDiscard(filterEnergy, filterPokemon, damage = 0) {
  return effect(
    r => r.p.discard.some(id => filterEnergy(r, id)) && r.benched(r.p).some(unit => filterPokemon(r, unit)),
    function* (r) {
      const energies = r.p.discard.filter(id => filterEnergy(r, id));
      const { target } = yield* r.pickUnits(r.p, 'accelerate', r.benched(r.p).filter(unit => filterPokemon(r, unit)), false, { energies, damage });
      const pick = yield* r.pickCards(r.p, 'recoverEnergy', 'discard', id => filterEnergy(r, id), false, { target });
      r.attach(target, r.remove(r.p.discard, pick.index), 'discard');
      target.damage += damage;
    },
  );
}

const benchSwitch = opponent => effect(
  r => r.benched(opponent ? r.q : r.p).length > 0,
  function* (r) {
    const owner = opponent ? r.q : r.p;
    const pick = yield* r.pickUnits(r.p, opponent ? 'gust' : 'switch', r.benched(owner));
    r.switch(owner, pick.target);
  },
);

const recovery = (filter, max, zone) => effect(
  r => r.p.discard.some(id => filter(r, id)),
  function* (r) { yield* recycle(r, id => filter(r, id), max, zone); },
);
const search = filter => effect(
  r => r.p.deck.length > 0,
  function* (r) { yield* searchHand(r, id => filter(r, id)); },
);
const deckHasCards = r => r.p.deck.length > 0;
const canRefresh = r => r.p.deck.length > 0 || r.p.hand.length > 1;
const drawThree = effect(deckHasCards, draw(3));
const eligibleYell = (r, id) => r.pokemon(id) || (r.cards[id].kind === 'Supporter' && r.fullName(id) !== "Team Yell's Cheer");

const candyPairs = r => r.p.hand.flatMap((id, index) => r.cards[id].stage === 2
  ? r.field(r.p).filter(target => r.candy(target, id)).map(target => ({ kind: 'evolve', target, index, card: id }))
  : []);

const conditions=u=>['poison','burn','asleep','paralyzed','confused'].filter(key=>u[key]).length;
const ancientCapsule=u=>['PAR/159','TEF/140'].includes(u.tool);
const regiGate=function* (r){yield* searchBench(r,r.basic,1);};
const regis=['Regirock','Regice','Registeel','Regieleki','Regidrago'];
const vPokemon=u=>/ V(?:MAX|STAR)?$/.test(u);
function* revealHandChoice(r,filter,max,optional=false){
  yield* r.reveal(r.q,r.q.hand.slice(),{zone:'hand',label:'inspect'});
  for(let i=0;i<max;i++){
    // Local human selection must remain explicit even when only one eligible card remains.
    const force=Boolean(r.state.motion&&!r.state.online&&r.p.index===0&&!optional);
    const pick=yield* r.choose(r.p,'foeHand',r.q.hand.flatMap((card,index)=>filter(card)?[{kind:'card',card,index,zone:'hand'}]:[]),{optional,force});
    if(!pick)break;r.q.discard.push(r.remove(r.q.hand,pick.index));
  }
}
export const trainers = {
  "Explorer's Guidance": effect(deckHasCards,function* (r){
    const top=r.takeDeckCards(r.p,6);
    for(let i=0;i<2&&top.length;i++){
      const pick=yield* r.pickLookedAtCards(r.p,'searchHand',top,any);
      if(!pick)break;
      r.p.hand.push(top.splice(pick.index,1)[0]);
    }
    yield* r.reveal(r.p,top,{zone:'deck',label:'discard',destinations:top.map(()=> 'discard')});
    r.p.discard.push(...top);
  }),
  Gwynn: effect(r=>r.p.hand.some(id=>r.pokemon(id)&&!r.cards[id].ruleBox),function* (r){
    let n=0;
    for(let i=0;i<2;i++){
      const pick=yield* r.pickCards(r.p,'discard','hand',id=>r.pokemon(id)&&!r.cards[id].ruleBox,i>0,{gwynn:true});
      if(!pick)break;
      r.p.discard.push(r.remove(r.p.hand,pick.index));n++;
    }
    r.draw(r.p,3*n);
  }),
  Eri:effect(r=>r.q.hand.length>0,function* (r){yield* revealHandChoice(r,id=>r.cards[id].kind==='Item',2,true);}),
  "Xerosic's Machinations":effect(r=>r.q.hand.length>3,function* (r){
    while(r.q.hand.length>3){
      const pick=yield* r.pickCards(r.q,'discard','hand',any);
      r.q.discard.push(r.remove(r.q.hand,pick.index));
    }
  }),
  "Jumbo Ice Cream":effect(r=>r.p.active.damage>0&&r.energyCount(r.p.active,'*')>=3,function* (r){r.p.active.damage=Math.max(0,r.p.active.damage-80);}),
  "Tasty Rice Ball":effect(r=>r.p.active.damage>0,function* (r){r.p.active.damage=Math.max(0,r.p.active.damage-30*(1+r.p.discard.filter(id=>id==='DLR/101').length));}),
  "Dark Bell":effect(r=>[r.p.active,r.q.active].some(u=>r.cardOf(u).type!=='Darkness'&&!u.confused&&!r.conditionProtected(u)),function* (r){
    for(const u of [r.p.active,r.q.active])if(r.cardOf(u).type!=='Darkness')r.inflict(u,'confused');
  }),
  Penny:effect(r=>r.field(r.p).length>1&&r.field(r.p).some(u=>r.cardOf(u).stage===0),function* (r){
    const {target}=yield* r.pickUnits(r.p,'returnUnit',r.field(r.p).filter(u=>r.cardOf(u).stage===0));r.returnUnit(r.p,target,'hand');
  }),
  "Erika's Invitation":effect(r=>r.space(r.q)>0&&r.q.hand.length>0,function* (r){
    yield* r.reveal(r.q,r.q.hand.slice(),{zone:'hand',label:'inspect'});
    const pick=yield* r.choose(r.p,'erikaTarget',r.q.hand.flatMap((card,index)=>r.basic(card)?[{kind:'card',card,index,zone:'hand'}]:[]));
    if(pick){const target=r.bench(r.q,r.remove(r.q.hand,pick.index));r.switch(r.q,target);}
  }),
  'Miss Fortune Sisters':effect(r=>r.q.deck.length>0,function* (r){
    const pool=r.takeDeckCards(r.q,5);const discarded=[];
    // A human choosing items already sees the entire pool. Without a choice
    // (or when the computer chooses) explicitly show all five public cards.
    if(!r.state.online&&(r.p.index!==0||!pool.some(id=>r.cards[id].kind==='Item')))
      yield* r.reveal(r.q,pool,{label:'fortune'});
    while(pool.some(id=>r.cards[id].kind==='Item')){const pick=yield* r.pickLookedAtCards(r.p,'millItems',pool,id=>r.cards[id].kind==='Item',{optional:true});if(!pick)break;discarded.push(r.remove(pool,pick.index));}
    yield* r.reveal(r.q,discarded,{label:'mill',destinations:discarded.map(()=> 'discard')});r.q.discard.push(...discarded);r.q.deck.push(...pool);r.shuffle(r.q.deck);
  }),
  Cyllene:effect(r=>r.p.discard.length>0,function* (r){let n=0;for(let i=0;i<2;i++)if(r.coin('trainer'))n++;const selected=[];
    yield* take(r,'discard','recover',any,n,id=>selected.push(id),{optional:true});
    r.p.deck.unshift(...selected);(r.p.knownTop??=[]).unshift(...selected);
  }),
  Sidney:effect(r=>r.q.hand.length>0,function* (r){yield* revealHandChoice(r,id=>['Tool','Special Energy','Stadium'].includes(r.cards[id].kind),2,true);}),
  Giacomo:effect(r=>r.field(r.q).some(u=>u.energy.some(id=>r.cards[id].kind==='Special Energy')),function* (r){
    for(const u of r.field(r.q)){const pick=yield* r.choose(r.p,'discardAttached',u.energy.flatMap((card,index)=>r.cards[card].kind==='Special Energy'?[{kind:'card',card,index,zone:'attached',target:u}]:[]));if(pick)r.discardAttached(u,[r.remove(u.energy,pick.index)]);}
  }),
  Cheryl:effect(r=>r.field(r.p).some(u=>r.cardOf(u).stage>0&&u.damage>0),function* (r){for(const u of r.field(r.p))if(r.cardOf(u).stage>0&&u.damage>0){u.damage=0;r.discardAttached(u,u.energy.splice(0));}}),
  Peonia:effect(r=>r.p.prizes.length>0,function* (r){
    let n=0;for(;n<3&&r.p.prizes.length;n++){const pick=yield* r.choose(r.p,'peoniaPrize',r.p.prizes.map((_,index)=>({kind:'prize',index})),{optional:true});if(!pick)break;r.p.hand.push(r.remove(r.p.prizes,pick.index));}
    for(let i=0;i<n;i++){const pick=yield* r.pickCards(r.p,'peoniaReturn','hand',any);r.p.prizes.push(r.remove(r.p.hand,pick.index));}
  }),
  Arezu:effect(deckHasCards,function* (r){yield* searchHand(r,id=>r.pokemon(id)&&r.cards[id].stage>0&&!r.cards[id].ruleBox,3);}),
  Thorton:effect(r=>r.p.discard.some(r.basic)&&r.field(r.p).some(u=>r.cardOf(u).stage===0),function* (r){
    const pick=yield* r.pickCards(r.p,'recover','discard',r.basic);const {target}=yield* r.pickUnits(r.p,'thortonTarget',r.field(r.p).filter(u=>r.cardOf(u).stage===0));
    const id=r.remove(r.p.discard,pick.index);r.p.discard.push(target.stack[0]);target.stack[0]=id;
  }),
  "Cynthia's Ambition":effect(r=>deckHasCards(r)&&r.p.hand.length<=(r.p.lastOpponentTurnKnockout===r.state.turn-1?8:5),function* (r){r.draw(r.p,(r.p.lastOpponentTurnKnockout===r.state.turn-1?8:5)-r.p.hand.length);}),
  "Zinnia's Resolve":effect(r=>r.p.hand.length>=3&&deckHasCards(r),function* (r){yield* take(r,'hand','discard',any,2,id=>r.p.discard.push(id));r.draw(r.p,r.field(r.q).length);}),
  'Spicy Seasoned Curry':effect(r=>!r.p.active.burn||r.p.active.damage>0,function* (r){r.inflict(r.p.active,'burn');r.p.active.damage=Math.max(0,r.p.active.damage-40);}),
  Serena:effect(r=>r.p.hand.length>1&&deckHasCards(r)||r.benched(r.q).some(u=>vPokemon(r.cardOf(u).name)),function* (r){
    const modes=[];if(r.p.hand.length&&deckHasCards(r))modes.push({kind:'confirm',mode:'draw'});
    const foes=r.benched(r.q).filter(u=>vPokemon(r.cardOf(u).name));if(foes.length)modes.push({kind:'confirm',mode:'gust'});
    const mode=yield* r.choose(r.p,'serenaMode',modes);
    if(mode.mode==='gust'){const {target}=yield* r.pickUnits(r.p,'gust',foes);r.switch(r.q,target);}
    else{yield* take(r,'hand','discard',any,3,id=>r.p.discard.push(id),{optional:true,firstRequired:true});r.draw(r.p,Math.max(0,5-r.p.hand.length));}
  }),
  'Energy Retrieval': recovery((r,id)=>r.basicEnergy(id),2,'hand'),
  'Letter of Encouragement': effect(r=>r.p.lastOpponentTurnKnockout===r.state.turn-1&&deckHasCards(r),function* (r){yield* searchHand(r,r.basicEnergy,3);}),
  Melony: effect(r=>r.p.discard.includes('SVE/3')&&r.field(r.p).some(u=>/ V(?:MAX|STAR)?$/.test(r.cardOf(u).name)),function* (r){
    const {target}=yield* r.pickUnits(r.p,'accelerate',r.field(r.p).filter(u=>/ V(?:MAX|STAR)?$/.test(r.cardOf(u).name)),false,{energy:'SVE/3'});
    const pick=yield* r.pickCards(r.p,'recoverEnergy','discard',id=>id==='SVE/3');r.attach(target,r.remove(r.p.discard,pick.index),'discard');r.draw(r.p,3);
  }),
  Klara: effect(r=>r.p.discard.some(id=>r.pokemon(id)||r.basicEnergy(id)),function* (r){
    yield* take(r,'discard','recover',r.pokemon,2,id=>r.p.hand.push(id),{optional:true});
    yield* take(r,'discard','recover',r.basicEnergy,2,id=>r.p.hand.push(id),{optional:true});
  }),
  'Professor Burnet': effect(deckHasCards,function* (r){
    yield* take(r,'deck','discard',any,2,id=>r.p.discard.push(id),{optional:true});r.shuffle(r.p.deck);
  }),
  'Capturing Aroma': effect(deckHasCards,function* (r){const evolved=r.coin('trainer');yield* searchHand(r,id=>r.pokemon(id)&&(r.cards[id].stage>0)===evolved);}),
  'Great Ball': effect(deckHasCards,function* (r){
    const shown=r.takeDeckCards(r.p,7);const pick=yield* r.pickLookedAtCards(r.p,'searchHand',shown,r.pokemon,{optional:true});
    const found=pick?[shown.splice(pick.index,1)[0]]:[];r.p.deck.push(...shown);yield* finishSearch(r,found);
  }),
  Raihan: effect(r=>r.p.lastOpponentTurnKnockout===r.state.turn-1&&r.p.discard.some(r.basicEnergy),function* (r){
    const {target}=yield* r.pickUnits(r.p,'accelerate',r.field(r.p));
    const pick=yield* r.pickCards(r.p,'recoverEnergy','discard',r.basicEnergy);
    r.attach(target,r.remove(r.p.discard,pick.index),'discard');
    yield* searchHand(r,any,1,r.state.legacyRules===true);
  }),
  Worker: effect(r=>deckHasCards(r)||r.state.stadium,function* (r){
    r.draw(r.p,3);if(r.state.stadium){const s=r.state.stadium;r.state.players[s.owner].discard.push(s.id);r.state.stadium=null;}
  }),
  Avery: effect(deckHasCards,function* (r){r.draw(r.p,3);while(r.benched(r.q).length>3){const {target}=yield* r.pickUnits(r.q,'benchReduction',r.benched(r.q));r.returnUnit(r.q,target,'discard');}}),
  "Professor Turo's Scenario": effect(r=>r.field(r.p).length>1,function* (r){
    const {target}=yield* r.pickUnits(r.p,'returnUnit',r.field(r.p));
    r.discardAttached(target,target.energy.splice(0));if(target.tool){r.p.discard.push(target.tool);target.tool=null;}r.returnUnit(r.p,target,'hand');
  }),
  'Fog Crystal': search((r,id)=>r.cards[id].type==='Psychic'&&(r.energy(id)||r.basic(id))),

  "Professor Sada's Vitality": effect(r=>r.field(r.p).some(u=>r.cardOf(u).ancient)&&r.p.discard.some(r.basicEnergy),function* (r){
    let targets=r.field(r.p).filter(u=>r.cardOf(u).ancient),attached=0;
    for(let i=0;i<2&&targets.length&&r.p.discard.some(r.basicEnergy);i++){
      const pick=yield* r.pickUnits(r.p,'accelerate',targets,i>0);if(!pick)break;
      const e=yield* r.pickCards(r.p,'recoverEnergy','discard',r.basicEnergy);r.attach(pick.target,r.remove(r.p.discard,e.index),'discard');attached++;targets=targets.filter(u=>u!==pick.target);
    }if(attached)r.draw(r.p,3);
  }),
  'Energy Switch': effect(r=>r.field(r.p).length>=2&&r.field(r.p).some(u=>u.energy.some(r.basicEnergy)),function* (r){
    const {target:from}=yield* r.pickUnits(r.p,'discardEnergyTarget',r.field(r.p).filter(u=>u.energy.some(r.basicEnergy)));
    const pick=yield* r.choose(r.p,'transferAttached',from.energy.flatMap((card,index)=>r.basicEnergy(card)?[{kind:'card',card,index,zone:'attached'}]:[]));
    const {target}=yield* r.pickUnits(r.p,'accelerate',r.field(r.p).filter(u=>u!==from),false,{energy:pick.card});
    r.attach(target,r.remove(from.energy,pick.index),from.id);
  }),
  'Pokémon Catcher': effect(r=>r.benched(r.q).length>0,function* (r){if(r.coin('trainer')){const {target}=yield* r.pickUnits(r.p,'gust',r.benched(r.q));r.switch(r.q,target);}}),
  'Trekking Shoes': effect(deckHasCards,function* (r){
    const shown=r.takeDeckCards(r.p,1);
    const pick=yield* r.pickLookedAtCards(r.p,'searchHand',shown,any,{optional:true,showEmpty:true});
    if(pick)r.p.hand.push(shown[0]);else{r.p.discard.push(shown[0]);r.draw(r.p,1);}
  }),

  Peony: effect(deckHasCards,function* (r){r.discardHand(r.p);yield* searchHand(r,id=>!r.pokemon(id)&&!r.energy(id),2);}),
  'Electric Generator': effect(r=>deckHasCards(r)&&r.benched(r.p).some(u=>r.cardOf(u).type==='Lightning'),function* (r){
    const shown=r.takeDeckCards(r.p,5);
    for(let i=0;i<2;i++){
      const pick=yield* r.pickLookedAtCards(r.p,'searchEnergyAttach',shown,id=>r.basicEnergy(id)&&r.cards[id].type==='Lightning',{optional:true,showEmpty:true});
      if(!pick)break;
      const {target}=yield* r.pickUnits(r.p,'accelerate',r.benched(r.p).filter(u=>r.cardOf(u).type==='Lightning'),false,{energy:pick.card});
      r.attach(target,shown.splice(pick.index,1)[0],'deck');
    }r.p.deck.push(...shown);r.shuffle(r.p.deck);
  }),

  Arven: effect(deckHasCards,function* (r){
    const found=[];
    for(const [step,kind] of ['Item','Tool'].entries())yield* take(r,'deck','searchHand',id=>r.cards[id].kind===kind,1,id=>found.push(id),{optional:true,context:{batchKind:'arven',batchStep:step,batchLimit:2}});
    yield* finishSearch(r,found);
  }),
  'Level Ball': search((r,id)=>r.pokemon(id)&&r.cards[id].hp<=90),

  Irida: effect(deckHasCards,function* (r){
    const found=[];
    for(const [step,filter] of [id=>r.pokemon(id)&&r.cards[id].type==='Water',id=>r.cards[id].kind==='Item'].entries())
      yield* take(r,'deck','searchHand',filter,1,id=>found.push(id),{optional:true,context:{batchKind:'irida',batchStep:step,batchLimit:2}});
    yield* finishSearch(r,found);
  }),
  'Earthen Vessel': effect(r=>r.p.hand.length>=2&&deckHasCards(r),function* (r){
    yield* take(r,'hand','discard',any,1,id=>r.p.discard.push(id));
    yield* searchHand(r,r.basicEnergy,2);
  }),
  'Superior Energy Retrieval': effect(r=>r.p.hand.length>=3&&r.p.discard.some(r.basicEnergy),function* (r){
    const prior=r.p.discard.length;
    yield* take(r,'hand','discard',any,2,id=>r.p.discard.push(id));
    const found=[];
    for(let i=0;i<4;i++){
      const pick=yield* r.pickCards(r.p,'recover','discard',(id,index)=>index<prior-found.length&&r.basicEnergy(id),i>0&&!r.p.discard.slice(0,prior-found.length).some(r.basicEnergy),{selectionLimit:Math.min(4,r.p.discard.slice(0,prior-found.length).filter(r.basicEnergy).length+found.length),selectionStep:i});
      if(!pick)break;
      found.push(r.remove(r.p.discard,pick.index));
    }
    yield* r.reveal(r.p,found,{zone:'discard',destinations:found.map(()=> 'hand'),label:'recover'});
    r.p.hand.push(...found);
  }),
  'Cross Switcher': effect(r=>r.p.hand.filter(id=>id==='FST/230').length>=2&&r.benched(r.q).length>0,function* (r){
    r.p.discard.push(r.remove(r.p.hand,r.p.hand.indexOf('FST/230')));
    const {target}=yield* r.pickUnits(r.p,'gust',r.benched(r.q));r.switch(r.q,target);
    if(r.benched(r.p).length){const pick=yield* r.pickUnits(r.p,'switch',r.benched(r.p));r.switch(r.p,pick.target);}
  }),
  'Canceling Cologne': effect(r=>!!r.q.active,function* (r){r.q.active.cologneTurn=r.state.turn;}),

  'Hisuian Heavy Ball': effect(r=>r.p.prizes.length>0,function* (r){
    const pick=yield* r.pickLookedAtCards(r.p,'heavyBall',r.p.prizes,r.basic,{optional:true,showEmpty:true});
    if(pick){const id=r.p.prizes[pick.index];yield* r.reveal(r.p,[id],{zone:'prizes',destinations:['hand']});r.p.prizes[pick.index]='ASR/146';r.p.hand.push(id);r.skipTrainerDiscard=true;}
    r.shuffle(r.p.prizes);
  }),

  Iono: effect(any,function* (r){
    for(const p of [r.p,r.q]){const hand=p.hand.splice(0);r.shuffle(hand);for(const id of hand)r.putBottom(p,id);}
    r.draw(r.p,r.p.prizes.length);r.draw(r.q,r.q.prizes.length);
  }),
  'Cram-o-matic': effect(r=>r.p.hand.filter(id=>r.cards[id].kind==='Item').length>=2&&deckHasCards(r),function* (r){
    yield* take(r,'hand','discard',id=>r.cards[id].kind==='Item',1,id=>r.p.discard.push(id));
    if(r.coin('trainer'))yield* searchHand(r,any,1,r.state.legacyRules===true);
  }),
  'Escape Rope': effect(r=>r.benched(r.p).length>0||r.benched(r.q).length>0,function* (r){
    if(r.benched(r.q).length){const {target}=yield* r.pickUnits(r.q,'forcedSwitch',r.benched(r.q));r.switch(r.q,target);}
    if(r.benched(r.p).length){const {target}=yield* r.pickUnits(r.p,'switch',r.benched(r.p));r.switch(r.p,target);}
  }),
  'Feather Ball': search((r,id)=>r.pokemon(id)&&r.cards[id].retreat===0),
  'Pal Pad': recovery((r,id)=>r.cards[id].kind==='Supporter',2,'deck'),
  'Lost Vacuum': effect(r=>r.p.hand.length>=2&&(r.state.stadium||[...r.field(r.p),...r.field(r.q)].some(u=>u.tool)),function* (r){
    yield* take(r,'hand','lostZoneHand',any,1,id=>r.p.lostZone.push(id));
    const options=[...r.field(r.p),...r.field(r.q)].filter(u=>u.tool).map(target=>({kind:'card',card:target.tool,target,zone:'tool'}));
    if(r.state.stadium)options.push({kind:'card',card:r.state.stadium.id,zone:'stadium'});
    const pick=yield* r.choose(r.p,'lostVacuum',options,{force:true});
    if(pick?.target){const owner=r.state.players[pick.target.owner];owner.lostZone.push(pick.target.tool);pick.target.tool=null;}
    else if(pick){const stadium=r.state.stadium;r.state.players[stadium.owner].lostZone.push(stadium.id);r.state.stadium=null;}
  }),

  'Battle VIP Pass': effect(r=>r.p.turns===1&&r.space(r.p)>0&&deckHasCards(r),function* (r){yield* searchBench(r,r.basic,2);}),
  'Nest Ball': effect(r=>r.space(r.p)>0&&deckHasCards(r),function* (r){yield* searchBench(r,r.basic,1);}),
  'Super Rod': recovery((r,id)=>r.pokemon(id)||r.basicEnergy(id),3,'deck'),
  'Counter Catcher': effect(r=>r.p.prizes.length>r.q.prizes.length&&r.benched(r.q).length>0,function* (r){
    const {target}=yield* r.pickUnits(r.p,'gust',r.benched(r.q));r.switch(r.q,target);
  }),
  'Switch Cart': effect(r=>r.cardOf(r.p.active).stage===0&&r.benched(r.p).length>0,function* (r){
    const previous=r.p.active;const {target}=yield* r.pickUnits(r.p,'switch',r.benched(r.p));r.switch(r.p,target);previous.damage=Math.max(0,previous.damage-30);
  }),
  Roxanne: effect(r=>r.q.prizes.length<=3,function* (r){r.shuffleHand(r.p);r.shuffleHand(r.q);r.draw(r.p,6);r.draw(r.q,2);}),

  'Power Tablet': effect(any,function* (r){r.affect(r.p,'powerTablet',{turn:r.state.turn,amount:30,stack:true});}),
  "Elesa's Sparkle": effect(r=>r.field(r.p).some(u=>r.cardOf(u).fusionStrike)&&r.p.deck.length>0,function* (r){
    let targets=r.field(r.p).filter(u=>r.cardOf(u).fusionStrike);
    for(let i=0;i<2&&targets.length;i++){
      const pick=yield* r.pickUnits(r.p,'accelerate',targets,i>0);if(!pick)break;
      const energy=yield* r.pickCards(r.p,'searchEnergyAttach','deck',id=>id==='FST/244',true);
      if(energy)r.attach(pick.target,r.takeDeckCard(r.p,energy.index),'deck');
      targets=targets.filter(u=>u!==pick.target);
    }r.shuffle(r.p.deck);
  }),
  "Colress's Experiment": effect(deckHasCards,function* (r){
    const shown=r.takeDeckCards(r.p,5);
    r.state?.motion?.push({kind:'lostPeek',player:r.p.index,count:shown.length});
    for(let i=0,n=Math.min(3,shown.length);i<n;i++){
      const pick=yield* r.pickLookedAtCards(r.p,'searchHand',shown,any);
      const id=shown.splice(pick.index,1)[0];r.p.hand.push(id);r.state?.motion?.push({kind:'lostRoute',player:r.p.index,destination:'hand',cards:[id]});
    }
    r.p.lostZone.push(...shown);r.state?.motion?.push({kind:'lostRoute',player:r.p.index,destination:'lostZone',cards:shown.slice()});
  }),
  // The deck is hidden: a search may legitimately fail. Do not expose its
  // contents by disabling the Item before the search even opens.
  "Mirage Gate": effect(r=>r.p.lostZone.length>=7&&deckHasCards(r),function* (r){
    const types=new Set();
    for(let i=0;i<2;i++){
      const pick=yield* r.pickCards(r.p,'searchEnergyAttach','deck',id=>r.basicEnergy(id)&&!types.has(r.cards[id].type),true,{batchKind:'mirageGate',batchStep:i,batchLimit:2});
      if(!pick)break;
      const target=yield* r.pickUnits(r.p,'accelerate',r.field(r.p),false,{energy:pick.card,batchKind:'mirageGate',batchStep:i,batchLimit:2});
      const id=r.takeDeckCard(r.p,pick.index);types.add(r.cards[id].type);r.attach(target.target,id,'deck');
    }
    r.shuffle(r.p.deck);
  }),
  "Precious Trolley": effect(r => r.space(r.p) > 0 && deckHasCards(r), function* (r) {
    yield* searchBench(r, r.basic, r.space(r.p));
  }),
  "Pokégear 3.0": effect(deckHasCards, function* (r) {
    const top = r.takeDeckCards(r.p, 7);
    const pick = yield* r.pickLookedAtCards(r.p, 'pokegear', top, id => r.cards[id].kind === 'Supporter', { optional: true, showEmpty: true });
    const found = pick ? [top.splice(pick.index, 1)[0]] : [];
    r.p.deck.push(...top);
    yield* finishSearch(r, found);
  }),
  "Wally's Compassion": effect(r=>r.field(r.p).some(u=>r.cardOf(u).prizeValue===3&&u.damage>0),function* (r){
    const {target}=yield* r.pickUnits(r.p,'heal',r.field(r.p).filter(u=>r.cardOf(u).prizeValue===3&&u.damage>0));
    target.damage=0;r.p.hand.push(...target.energy.splice(0));
  }),
  "Fighting Gong": search((r,id)=>r.cards[id].type==='Fighting'&&(r.basic(id)||r.basicEnergy(id))),
  "Janine's Secret Art": effect(r=>r.field(r.p).some(u=>r.cardOf(u).type==='Darkness')&&deckHasCards(r),function* (r){
    let targets=r.field(r.p).filter(u=>r.cardOf(u).type==='Darkness');
    for(let i=0;i<2&&targets.length;i++){
      const pick=yield* r.pickUnits(r.p,'accelerate',targets,i>0);
      if(!pick)break;
      const e=yield* r.pickCards(r.p,'searchEnergyAttach','deck',id=>r.basicEnergy(id)&&r.cards[id].type==='Darkness',true);
      if(e){r.attach(pick.target,r.remove(r.p.deck,e.index),'deck');if(pick.target===r.p.active)r.inflict(pick.target,'poison');}
      targets=targets.filter(u=>u!==pick.target);
    }
    r.shuffle(r.p.deck);
  }),
  "Black Belt's Training": effect(any,function* (r){r.p.blackBeltTurn=r.state.turn;}),
  "N's PP Up": attachFromDiscard((r,id)=>r.basicEnergy(id),(r,u)=>r.cardOf(u).species.startsWith("N's ")),
  "Secret Box": effect(r=>r.p.hand.length>=4&&deckHasCards(r),function* (r){
    yield* take(r,'hand','discard',any,3,id=>r.p.discard.push(id));
    const found=[];
    for(const [step,kind] of ['Item','Tool','Supporter','Stadium'].entries())yield* take(r,'deck','searchHand',id=>r.cards[id].kind===kind,1,id=>found.push(id),{optional:true,context:{batchKind:'secretBox',batchStep:step,batchLimit:4}});
    yield* finishSearch(r,found);
  }),
  "Glass Trumpet": effect(r=>r.field(r.p).some(u=>r.cardOf(u).tera)&&r.benched(r.p).some(u=>r.cardOf(u).type==='Colorless')&&r.p.discard.some(r.basicEnergy),function* (r){
    let targets=r.benched(r.p).filter(u=>r.cardOf(u).type==='Colorless');
    for(let i=0;i<2&&targets.length&&r.p.discard.some(r.basicEnergy);i++){
      const pick=yield* r.pickUnits(r.p,'accelerate',targets,i>0);
      if(!pick)break;
      const energy=yield* r.pickCards(r.p,'recoverEnergy','discard',r.basicEnergy);
      r.attach(pick.target,r.remove(r.p.discard,energy.index),'discard');
      targets=targets.filter(u=>u!==pick.target);
    }
  }),
  Crispin: effect(deckHasCards, function* (r) {
    const found = [];
    const first = yield* r.pickCards(r.p, 'searchHand', 'deck', r.basicEnergy, true,{crispin:true,selected:[]});
    if (first) {
      found.push(r.remove(r.p.deck, first.index));
      const second = yield* r.pickCards(r.p, 'searchHand', 'deck', id => r.basicEnergy(id) && r.cards[id].type !== r.cards[found[0]].type, true,{crispin:true,selected:[...found]});
      if (second) found.push(r.remove(r.p.deck, second.index));
    }
    if (found.length === 2) {
      const pick = yield* r.choose(r.p, 'crispinAttach', found.map((card,index)=>({kind:'card',card,index})), {force:true,context:{crispin:true,selected:[...found]}});
      const id = found.splice(pick.index,1)[0];
      const {target} = yield* r.pickUnits(r.p,'accelerate',r.field(r.p),false,{crispin:true,energies:[id],selected:[...found]});
      yield* r.reveal(r.p,[id],{destinations:['field']});
      r.attach(target,id,'deck');
    } else if (found.length === 1) {
      const pick = yield* r.choose(r.p,'crispinDestination',[{kind:'confirm',destination:'field'},{kind:'confirm',destination:'hand'}],{force:true});
      if (pick.destination === 'field') {
        const id=found.pop();
        const {target} = yield* r.pickUnits(r.p,'accelerate',r.field(r.p),false,{crispin:true,energies:[id],selected:[...found]});
        yield* r.reveal(r.p,[id],{destinations:['field']});
        r.attach(target,id,'deck');
      }
    }
    yield* finishSearch(r,found);
  }),
  "Rosa's Encouragement": effect(r => r.p.prizes.length > r.q.prizes.length && r.p.discard.some(r.basicEnergy) && r.field(r.p).some(u=>r.cardOf(u).stage===2), function* (r) {
    const {target} = yield* r.pickUnits(r.p,'accelerate',r.field(r.p).filter(u=>r.cardOf(u).stage===2),false,{rosa:true,energies:r.p.discard.filter(r.basicEnergy)});
    for(let i=0;i<2;i++){
      const pick=yield* r.pickCards(r.p,'recoverEnergy','discard',r.basicEnergy,i>0,{rosa:true,target,remaining:2-i});
      if(!pick) break;
      r.attach(target,r.remove(r.p.discard,pick.index),'discard');
    }
  }),
  "Ciphermaniac's Codebreaking": effect(deckHasCards,function* (r){
    const found=[];
    yield* take(r,'deck','searchTop',any,2,id=>found.push(id),{context:{selected:found}});
    r.shuffle(r.p.deck);
    r.p.deck.unshift(...found);
    r.p.knownTop=found.slice();
  }),
  Cyrano: effect(deckHasCards,function* (r){
    yield* searchHand(r,id=>r.pokemon(id)&&r.cards[id].ruleBox&&(r.cards[id].prizeValue??1)>=2,3);
  }),
  "Team Rocket's Transceiver": search((r,id)=>r.cards[id].kind==='Supporter'&&r.cards[id].rule.startsWith("Team Rocket")),
  Dawn: effect(deckHasCards, function* (r) {
    const found = [];
    for (const stage of [0, 1, 2]) {
      yield* take(r, 'deck', 'searchHand', id => r.pokemon(id) && r.cards[id].stage === stage, 1, id => found.push(id), { optional: true });
    }
    yield* finishSearch(r, found);
  }),
  "Wondrous Patch": attachFromDiscard((r, id) => r.basicEnergy(id) && r.cards[id].type === 'Psychic', (r, u) => r.cardOf(u).type === 'Psychic'),
  "Special Red Card": effect(r => r.q.prizes.length <= 3 && r.q.hand.length > 0, function* (r) {
    const hand = r.q.hand.splice(0);
    r.shuffle(hand);
    for (const id of hand) r.putBottom(r.q, id);
    r.draw(r.q, 3);
  }),
  "Iris's Fighting Spirit": effect(r => r.p.hand.length >= 2 && r.p.hand.length <= 7 && deckHasCards(r), function* (r) {
    yield* take(r, 'hand', 'discard', any, 1, id => r.p.discard.push(id));
    r.draw(r.p, 6 - r.p.hand.length);
  }),
  "Bug Catching Set": effect(deckHasCards, function* (r) {
    const top = r.takeDeckCards(r.p, 7);
    const found = [];
    for (let i = 0; i < 2; i++) {
      const pick = yield* r.pickLookedAtCards(r.p, 'bugCatchingSet', top,
        id => r.cards[id].type === 'Grass' && (r.pokemon(id) || r.basicEnergy(id)), { optional: true, showEmpty: i === 0, context:{selectionLimit:2,selectionStep:i} });
      if (!pick) break;
      found.push(top.splice(pick.index, 1)[0]);
    }
    r.p.deck.push(...top);
    yield* finishSearch(r, found);
  }),
  "Tera Orb": search((r, id) => r.pokemon(id) && r.cards[id].tera === true),
  "Unfair Stamp": effect(r => r.p.lastOpponentTurnKnockout === r.state.turn - 1, function* (r) {
    r.shuffleHand(r.p);
    r.shuffleHand(r.q);
    r.draw(r.p, 5);
    r.draw(r.q, 2);
  }),
  Barry: drawThree,
  Cheren: drawThree,
  "Korrina's Focus": effect(r => deckHasCards(r) && r.p.hand.length <= 6, drawTo(6)),
  "Professor's Research": effect(r => deckHasCards(r) || r.p.hand.length > 1, function* (r) {
    r.discardHand(r.p);
    r.draw(r.p, 7);
  }),
  "Lillie's Determination": effect(canRefresh, function* (r) {
    r.shuffleHand(r.p);
    r.draw(r.p, r.p.prizes.length === 6 ? 8 : 6);
  }),
  Judge: effect(any, function* (r) {
    r.shuffleHand(r.p);
    r.shuffleHand(r.q);
    r.draw(r.p, 4);
    r.draw(r.q, 4);
  }),
  "Buddy-Buddy Poffin": effect(r => r.space(r.p) && deckHasCards(r), function* (r) {
    yield* searchBench(r, id => r.basic(id) && r.cards[id].hp <= 70, 2);
  }),
  "Crushing Hammer": effect(r => r.field(r.q).some(u => u.energy.length), function* (r) {
    if (!r.coin('trainer')) return;
    const pick = yield* r.pickUnits(r.p, 'discardEnergyTarget', r.field(r.q).filter(u => u.energy.length));
    const target = pick.target;
    const chosen = yield* r.choose(r.p, 'discardAttached', target.energy.map((card, index) => ({ kind: 'card', card, index, zone: 'attached' })), { force: true, context:{target,hammer:true} });
    r.discardAttached(target, [r.remove(target.energy, chosen.index)]);
  }),
  "Energy Switch": effect(r => r.field(r.p).length > 1 && r.field(r.p).some(u => u.energy.some(r.basicEnergy)), function* (r) {
    const { target: from } = yield* r.pickUnits(r.p, 'energySwitchFrom', r.field(r.p).filter(u => u.energy.some(r.basicEnergy)));
    const chosen = yield* r.choose(r.p, 'transferAttached', from.energy.flatMap((card, index) => r.basicEnergy(card) ? [{ kind: 'card', card, index, zone: 'attached' }] : []), { force: true, context:{energySwitch:true,from} });
    const { target: to } = yield* r.choose(r.p,'energySwitchTo',r.field(r.p).filter(u=>u!==from).map(target=>({kind:'target',target})),{context:{energySwitch:true,from,index:chosen.index}});
    r.attach(to, r.remove(from.energy, chosen.index), from.id);
  }),
  Copycat: effect(canRefresh, function* (r) {
    r.shuffleHand(r.p);
    r.draw(r.p, r.q.hand.length);
  }),
  Kofu: effect(r => r.p.hand.length >= 3, function* (r) {
    yield* take(r, 'hand', 'bottom', any, 2, id => r.putBottom(r.p, id));
    r.draw(r.p, 4);
  }),
  "Boss's Orders": benchSwitch(true),
  Switch: benchSwitch(false),
  "Marnie's Pride": attachFromDiscard((r, id) => r.basicEnergy(id), any),
  "Dark Patch": attachFromDiscard((r, id) => r.basicEnergy(id) && r.cards[id].type === 'Darkness', (r, u) => r.cardOf(u).type === 'Darkness'),
  "Team Yell's Cheer": recovery(eligibleYell, 3, 'deck'),
  "Sacred Ash": recovery((r, id) => r.pokemon(id), 5, 'deck'),
  "Energy Recycler": recovery((r, id) => r.basicEnergy(id), 5, 'deck'),
  "Night Stretcher": recovery((r, id) => r.pokemon(id) || r.basicEnergy(id), 1, 'hand'),
  Tarragon: recovery((r, id) => (r.pokemon(id) || r.basicEnergy(id)) && r.cards[id].type === 'Fighting', 4, 'hand'),
  "Energy Search": search((r, id) => r.basicEnergy(id)),
  "Poké Pad": search((r, id) => r.pokemon(id) && !r.cards[id].ruleBox && (r.cards[id].prizeValue ?? 1) === 1),
  "Team Rocket's Petrel": search((r, id) => !r.pokemon(id) && !r.energy(id)),
  "Ultra Ball": effect(r => r.p.hand.length >= 3 && deckHasCards(r), function* (r) {
    yield* take(r, 'hand', 'discard', any, 2, id => r.p.discard.push(id));
    yield* searchHand(r, r.pokemon);
  }),
  Gloria: effect(r => r.space(r.p) && deckHasCards(r), function* (r) { yield* searchBench(r, id => r.basic(id) && !r.cards[id].ruleBox, 3); }),
  "Brock's Scouting": effect(deckHasCards, function* (r) {
    const first = yield* r.pickCards(r.p, 'searchHand', 'deck', r.pokemon, true);
    const found = [];
    if (first) {
      found.push(r.remove(r.p.deck, first.index));
      if (r.basic(first.card)) {
        const second = yield* r.pickCards(r.p, 'searchHand', 'deck', r.basic, true);
        if (second) found.push(r.remove(r.p.deck, second.index));
      }
    }
    yield* finishSearch(r, found);
  }),
  Hilda: effect(deckHasCards, function* (r) {
    const found = [];
    yield* take(r, 'deck', 'searchHand', id => r.pokemon(id) && r.cards[id].stage > 0, 1, id => found.push(id), { optional: true });
    yield* take(r, 'deck', 'searchHand', r.energy, 1, id => found.push(id), { optional: true });
    yield* finishSearch(r, found);
  }),
  "Colress's Tenacity": effect(deckHasCards, function* (r) {
    const found = [];
    yield* take(r, 'deck', 'searchHand', id => r.cards[id].kind === 'Stadium', 1, id => found.push(id), { optional: true });
    yield* take(r, 'deck', 'searchHand', r.energy, 1, id => found.push(id), { optional: true });
    yield* finishSearch(r, found);
  }),
  "Rare Candy": effect(r => candyPairs(r).length > 0, function* (r) {
    const pairs = candyPairs(r);
    const { target } = yield* r.pickUnits(r.p, 'rareCandyTarget', [...new Set(pairs.map(pair => pair.target))]);
    const choices = [...new Map(pairs.filter(pair => pair.target === target).map(pair => [pair.card, pair])).values()];
    const { index } = yield* r.choose(r.p, 'rareCandy', choices);
    yield* r.evolve(target, r.remove(r.p.hand, index), true);
  }),
  "Fresh Water Set": effect(r => r.field(r.p).some(u => u.damage), function* (r) {
    for (const unit of r.field(r.p)) unit.damage = Math.max(0, unit.damage - 20);
  }),
  "Premium Power Pro": effect(any, function* (r) {
    r.affect(r.p, 'fightingDamageBonus', { turn: r.state.turn, amount: 30, stack: true });
  }),
};

export const stadiums = {
  'CRI/80':effect(r=>r.p.hand.length>=2&&deckHasCards(r),function* (r){yield* take(r,'hand','discard',any,2,id=>r.p.discard.push(id));r.draw(r.p,1);}),
  'POR/77':effect(r=>r.space(r.p)>0&&deckHasCards(r),function* (r){yield* searchBench(r,r.basic,1);r.state.abilityEndsTurn=true;}),
  'EVS/161':effect(r=>r.space(r.p)>0&&deckHasCards(r),function* (r){yield* searchBench(r,id=>r.basic(id)&&['Lightning','Dragon'].includes(r.cards[id].type),1);}),
  'SVI/178':effect(deckHasCards,function* (r){if(r.coin('stadium'))yield* searchHand(r,r.pokemon);}),
  'PAL/171': effect(r=>r.space(r.p)>0&&deckHasCards(r),function* (r){yield* searchBench(r,id=>r.basic(id)&&!r.cards[id].ruleBox,1);}),

  'PGO/68': effect(deckHasCards,function* (r){
    const shown=r.takeDeckCards(r.p,3);
    yield* r.reveal(r.p,shown,{destinations:shown.map(id=>r.cards[id].kind==='Item'?'hand':'discard')});
    for(const id of shown)r.p[r.cards[id].kind==='Item'?'hand':'discard'].push(id);
  }),

  'OBF/196': search((r,id)=>r.cards[id].kind==='Tool'),

  'SFA/54': effect(r => r.p.hand.length > 0, function* (r) {
    const pick = yield* r.pickCards(r.p,'topDeck','hand',any);
    if(pick) { const id=r.remove(r.p.hand,pick.index); r.p.deck.unshift(id); (r.p.knownTop??=[]).unshift(id); }
  }),
  'BRS/144': attachFromDiscard(
    (r, id) => r.cards[id].type === 'Fire' && r.basicEnergy(id),
    (r, unit) => r.cardOf(unit).type === 'Fire', 20,
  ),
  'ASC/203': effect(r => deckHasCards(r) && r.state.supporter?.startsWith('Team Rocket'), draw(2)),
};

export const abilities = {
  'SCR/118': effect(r=>r.p.turns===1&&r.p.fanCallTurn!==r.state.turn&&r.p.deck.length>0,function* (r){
    r.p.fanCallTurn=r.state.turn;
    yield* teraSearch(r,id=>r.pokemon(id)&&r.cards[id].type==='Colorless'&&r.cards[id].hp<=100,3,'fan');
  }),
  'JTG/24':effect(r=>r.p.discard.some(r.basicEnergy),function* (r){
    const energies=r.p.discard.filter(r.basicEnergy);
    const pick=yield* r.pickUnits(r.p,'accelerate',r.field(r.p),false,{energies,seethingSpirit:true});
    const e=yield* r.pickCards(r.p,'recoverEnergy','discard',r.basicEnergy,false,{target:pick.target,seethingSpirit:true});
    r.attach(pick.target,r.remove(r.p.discard,e.index),'discard');
  }),
  'EVS/103':effect(r=>r.p.discard.some(id=>r.pokemon(id)&&r.cards[id].stage===1&&!r.cards[id].name.includes('Zoroark')),function* (r,u){
    const pick=yield* r.pickCards(r.p,'recover','discard',id=>r.pokemon(id)&&r.cards[id].stage===1&&!r.cards[id].name.includes('Zoroark'),false,{target:u});
    r.transformUnit(r.p,u,r.remove(r.p.discard,pick.index));
  }),
  'ASR/62':search((r,id)=>r.cards[id].kind==='Supporter'),
  'BST/37':effect(r=>r.p.rapidStrikeSearchTurn!==r.state.turn&&deckHasCards(r),function* (r){r.p.rapidStrikeSearchTurn=r.state.turn;yield* searchHand(r,id=>r.cards[id].rapidStrike||id==='BST/128');}),
  'FST/79':effect(r=>r.p.hand.some(id=>r.energy(id)&&r.cards[id].type==='Water'&&id!=='BST/140')&&r.benched(r.q).length>0,function* (r){
    yield* take(r,'hand','discard',id=>r.energy(id)&&r.cards[id].type==='Water'&&id!=='BST/140',1,id=>r.p.discard.push(id));
    let targets=r.benched(r.q);for(let i=0;i<2&&targets.length;i++){const {target}=yield* r.pickUnits(r.p,'spreadCounter',targets,false,{counterDamage:20});r.placeCounters(target,20);targets=targets.filter(u=>u!==target);}
  }),
  'PAR/123':effect((r,u)=>ancientCapsule(u)&&(!r.p.active.poison||!r.q.active.poison),function* (r){r.inflict(r.p.active,'poison');r.inflict(r.q.active,'poison');}),
  'ASR/118':effect((r,u)=>u===r.p.active&&r.p.dragonHoardTurn!==r.state.turn&&r.p.hand.length<4&&deckHasCards(r),function* (r){r.p.dragonHoardTurn=r.state.turn;r.draw(r.p,4-r.p.hand.length);}),
  'ASR/130':effect(r=>regis.every(name=>r.field(r.p).some(u=>r.cardOf(u).species===name))&&r.p.discard.some(r.energy),function* (r){
    const {target}=yield* r.pickUnits(r.p,'accelerate',r.field(r.p),false,{ancientWisdom:true});
    for(let i=0;i<3;i++){const pick=yield* r.pickCards(r.p,'recoverEnergy','discard',r.energy,true,{target,ancientWisdom:true});if(!pick)break;r.attach(target,r.remove(r.p.discard,pick.index),'discard');}
  }),
  'LOR/73':effect((r,u)=>r.field(r.p).length>1&&r.p.discard.some(id=>r.cards[id].kind==='Supporter'),function* (r,u){
    yield* recycle(r,id=>r.cards[id].kind==='Supporter',1,'hand');
    r.discardAttached(u,u.energy.splice(0));if(u.tool){r.p.discard.push(u.tool);u.tool=null;}r.returnUnit(r.p,u,'lostZone');
  }),
  'SIT/59':effect(r=>!r.countersLocked()&&r.field(r.q).length>1&&r.field(r.q).some(u=>u.damage>=10),function* (r){
    const from=yield* r.pickUnits(r.p,'moveCountersFrom',r.field(r.q).filter(u=>u.damage>=10));
    const to=yield* r.pickUnits(r.p,'moveCountersTo',r.field(r.q).filter(u=>u!==from.target),false,{painfulSpoons:true,from:from.target,available:Math.min(20,from.target.damage)});
    const max=Math.min(2,Math.floor(from.target.damage/10));
    const pick=yield* r.choose(r.p,'moveCounterCount',Array.from({length:max},(_,i)=>({kind:'counterCount',number:i+1})),{force:true,context:{painfulSpoons:true,from:from.target,to:to.target}});
    if(r.placeCounters(to.target,pick.number*10))from.target.damage-=pick.number*10;
  }),
  'PAR/139':effect(deckHasCards,function* (r,u){r.draw(r.p,u===r.p.active?2:1);}),
  'EVS/31':effect((r,u)=>u===r.p.active&&deckHasCards(r),draw(1)),
  'ASR/40':effect(r=>!r.p.vstarUsed&&r.p.discard.includes('SVE/3')&&r.field(r.p).some(u=>r.cardOf(u).type==='Water'),function* (r){
    r.p.vstarUsed=true;
    for(let i=0;i<3&&r.p.discard.includes('SVE/3');i++){
      const pick=yield* r.pickUnits(r.p,'accelerate',r.field(r.p).filter(u=>r.cardOf(u).type==='Water'),true,{starPortal:true,energy:'SVE/3'});if(!pick)break;
      r.attach(pick.target,r.remove(r.p.discard,r.p.discard.indexOf('SVE/3')),'discard');
    }
  }),
  'SIT/147':effect(r=>r.p.deck.some(id=>r.cards[id].kind==='Special Energy'),function* (r){
    const pick=yield* r.pickUnits(r.p,'accelerate',r.field(r.p),false,{primalTurbo:true});
    for(let i=0;i<2;i++){const e=yield* r.pickCards(r.p,'searchEnergyAttach','deck',id=>r.cards[id].kind==='Special Energy',true,{target:pick.target,primalTurbo:true,selectionLimit:2,selectionStep:i});if(!e)break;r.attach(pick.target,r.takeDeckCard(r.p,e.index),'deck');}r.shuffle(r.p.deck);
  }),
  'SIT/139':effect(r=>!r.p.vstarUsed&&r.space(r.p)>0&&r.p.discard.some(id=>r.pokemon(id)&&r.cards[id].type==='Colorless'&&!r.cards[id].ruleBox),function* (r){
    r.p.vstarUsed=true;yield* take(r,'discard','summon',id=>r.pokemon(id)&&r.cards[id].type==='Colorless'&&!r.cards[id].ruleBox,Math.min(2,r.space(r.p)),id=>r.bench(r.p,id),{optional:true});
  }),
  'EVS/76':{...effect(r=>!!r.state.stadium,function* (r){const s=r.state.stadium;r.state.players[s.owner].discard.push(s.id);r.state.stadium=null;}),onPlay:true},
  'BRS/123':effect(r=>!r.p.vstarUsed&&deckHasCards(r),function* (r){r.p.vstarUsed=true;yield* searchHand(r,any,2);}),
  'SVI/41':{...effect(r=>r.benched(r.p).some(u=>u.energy.some(id=>r.providesEnergy(u,id,'R'))),function* (r){
    const pick=yield* r.pickUnits(r.p,'transferSource',r.benched(r.p).filter(u=>u.energy.some(id=>r.providesEnergy(u,id,'R'))));
    const e=yield* r.choose(r.p,'transferAttached',pick.target.energy.flatMap((card,index)=>r.providesEnergy(pick.target,card,'R')?[{kind:'card',card,index,zone:'attached'}]:[]));
    r.attach(r.p.active,r.remove(pick.target.energy,e.index),pick.target.id);
  }),repeatable:true},
  'BRS/22':effect((r,u)=>u===r.p.active&&deckHasCards(r),draw(1)),
  'LOR/137': effect((r,u)=>r.benched(r.p).includes(u),function* (r,u){r.returnUnit(r.p,u,'deck');r.shuffle(r.p.deck);}),
  'SIT/68': effect(r=>r.p.hand.length>0&&deckHasCards(r),function* (r){yield* take(r,'hand','discard',any,1,id=>r.p.discard.push(id));r.draw(r.p,2);}),
  'SVI/86': {...effect(r=>r.p.discard.some(id=>r.basicEnergy(id)&&r.cards[id].type==='Psychic')&&r.field(r.p).some(u=>r.cardOf(u).type==='Psychic'&&r.remainingHp(u)>20),function* (r){
    const {target}=yield* r.pickUnits(r.p,'accelerate',r.field(r.p).filter(u=>r.cardOf(u).type==='Psychic'&&r.remainingHp(u)>20),false,{psychicEmbrace:true});
    const pick=yield* r.pickCards(r.p,'recoverEnergy','discard',id=>r.basicEnergy(id)&&r.cards[id].type==='Psychic');
    r.attach(target,r.remove(r.p.discard,pick.index),'discard');target.damage+=20;
  }),repeatable:true},
  'CRE/61': effect(deckHasCards,function* (r){
    const shown=r.takeDeckCards(r.p,2);
    while(shown.some(r.basicEnergy)){
      const pick=yield* r.pickLookedAtCards(r.p,'searchEnergyAttach',shown,r.basicEnergy,{optional:true});
      if(!pick)break;
      const {target}=yield* r.pickUnits(r.p,'accelerate',r.field(r.p),false,{energy:pick.card});
      r.attach(target,shown.splice(pick.index,1)[0],'deck');
    }r.p.hand.push(...shown);
  }),
  'CEL/16': effect(deckHasCards,function* (r){
    const pick=yield* r.pickCards(r.p,'searchEnergyAttach','deck',id=>r.energy(id)&&r.cards[id].type==='Psychic',true);
    if(pick){const {target}=yield* r.pickUnits(r.p,'accelerate',r.field(r.p),false,{energy:pick.card});r.attach(target,r.takeDeckCard(r.p,pick.index),'deck');}
    r.shuffle(r.p.deck);r.state.abilityEndsTurn=true;
  }),

  'CRE/97': effect((r,u)=>r.p.direflameTurn!==r.state.turn&&r.p.discard.some(id=>r.cards[id].type==='Darkness'&&r.energy(id)),function* (r,u){
    const pick=yield* r.pickCards(r.p,'recoverEnergy','discard',id=>r.cards[id].type==='Darkness'&&r.energy(id));r.attach(u,r.remove(r.p.discard,pick.index),'discard');r.p.direflameTurn=r.state.turn;
  }),

  'SVI/81': effect(r=>r.space(r.p)>0&&deckHasCards(r),function* (r){yield* searchBench(r,id=>r.basic(id)&&r.cards[id].type==='Lightning',2);}),
  'EVS/55': attachFromDiscard((r,id)=>r.basicEnergy(id)&&r.cards[id].type==='Lightning',()=>true),
  'BRS/48': effect((r,u)=>u===r.p.active&&deckHasCards(r),draw(1)),
  'PAL/169': effect(r=>r.p.turns===1&&r.p.squawkTurn!==r.state.turn&&deckHasCards(r),function* (r){r.p.squawkTurn=r.state.turn;r.discardHand(r.p);r.draw(r.p,6);}),
  'MEW/151': effect(r=>r.p.hand.length<3&&deckHasCards(r),drawTo(3)),

  'OBF/164': effect(r=>r.p.quickSearchTurn!==r.state.turn&&deckHasCards(r),function* (r){r.p.quickSearchTurn=r.state.turn;yield* searchHand(r,any,1,false);}),
  'CEL/11': effect((r,u)=>u===r.p.active&&deckHasCards(r),function* (r){
    const shown=r.takeDeckCards(r.p,6);
    const pick=yield* r.pickLookedAtCards(r.p,'searchHand',shown,id=>r.cards[id].kind==='Item',{optional:true,showEmpty:true});
    if(pick){const id=shown.splice(pick.index,1)[0];yield* r.reveal(r.p,[id],{destinations:['hand']});r.p.hand.push(id);}
    r.p.deck.push(...shown);r.shuffle(r.p.deck);
  }),
  'LOR/58': effect(deckHasCards,function* (r){r.draw(r.p,3);r.state.abilityEndsTurn=true;}),
  'BRS/40': {...search((r,id)=>r.cards[id].kind==='Supporter'),onPlay:true},

  'PAL/61': effect((r,u)=>r.p.active===u&&deckHasCards(r),function* (r){yield* searchHand(r,id=>r.basicEnergy(id)&&r.cards[id].type==='Water',2);}),
  'PAL/60': {...effect(r=>r.p.hand.some(id=>r.basicEnergy(id)&&r.cards[id].type==='Water'),function* (r,u){
    const pick=yield* r.pickCards(r.p,'searchEnergyAttach','hand',id=>r.basicEnergy(id)&&r.cards[id].type==='Water',false,{batchKind:'baxcalibur',abilityUnit:u.id});
    const {target}=yield* r.pickUnits(r.p,'accelerate',r.field(r.p),false,{energy:pick.card});
    r.attach(target,r.remove(r.p.hand,pick.index),'hand');
  }),repeatable:true},

  'SIT/156': effect(r=>!r.p.vstarUsed&&deckHasCards(r),function* (r){r.p.vstarUsed=true;yield* searchHand(r,any,1,r.state.legacyRules===true);}),

  'ASR/46': effect(r=>r.p.hand.some(r.energy)&&deckHasCards(r),function* (r){
    yield* take(r,'hand','discard',r.energy,1,id=>r.p.discard.push(id));r.draw(r.p,2);
  }),

  'FST/185': effect(r=>r.p.deck.length>0&&r.field(r.p).filter(u=>r.cardOf(u).fusionStrike).length>r.p.hand.length,function* (r){
    r.draw(r.p,Math.max(0,r.field(r.p).filter(u=>r.cardOf(u).fusionStrike).length-r.p.hand.length));
  }),
  'LOR/79': effect((r,u)=>r.p.active===u&&r.p.deck.length>0,function* (r){
    const shown=r.takeDeckCards(r.p,2);
    r.state?.motion?.push({kind:'lostPeek',player:r.p.index,count:shown.length});
    const pick=yield* r.pickLookedAtCards(r.p,'searchHand',shown,any);
    const id=shown.splice(pick.index,1)[0];r.p.hand.push(id);r.p.lostZone.push(...shown);
    r.state?.motion?.push({kind:'lostRoute',player:r.p.index,destination:'hand',cards:[id]},{kind:'lostRoute',player:r.p.index,destination:'lostZone',cards:shown.slice()});
  }),
  'TEF/114': effect(deckHasCards, function* (r) {
    const top = r.takeDeckCards(r.p, 4);
    while (top.some(id => r.basicEnergy(id) && r.cards[id].type === 'Metal')) {
      const pick = yield* r.pickLookedAtCards(r.p, 'metalMaker', top, id => r.basicEnergy(id) && r.cards[id].type === 'Metal', { optional: true });
      if (!pick) break;
      const { target } = yield* r.pickUnits(r.p, 'accelerate', r.field(r.p));
      r.attach(target, top.splice(pick.index, 1)[0], 'deck');
    }
    r.shuffle(top);
    for (const id of top) r.putBottom(r.p, id);
  }),
  'BLK/67': effect(deckHasCards, function* (r) {
    yield* searchHand(r, id => r.pokemon(id) && r.cards[id].type === 'Metal' && r.cards[id].stage > 0, 2);
  }),
  'JTG/98': effect(r=>r.p.hand.length>0&&deckHasCards(r),function* (r){
    yield* take(r,'hand','discard',any,1,id=>r.p.discard.push(id));r.draw(r.p,2);
  }),
  'SFA/39': effect(r=>r.p.subjugatingChainsTurn!==r.state.turn&&r.benched(r.p).some(u=>r.cardOf(u).type==='Darkness'&&r.cardOf(u).species!=='Pecharunt'),function* (r){
    const pick=yield* r.pickUnits(r.p,'switch',r.benched(r.p).filter(u=>r.cardOf(u).type==='Darkness'&&r.cardOf(u).species!=='Pecharunt'),false,{poisonSwitch:true});
    r.p.subjugatingChainsTurn=r.state.turn;r.switch(r.p,pick.target);r.inflict(pick.target,'poison');
  }),
  'MEG/104': effect((r,u)=>r.p.active===u&&r.p.runErrandTurn!==r.state.turn&&deckHasCards(r),function* (r){
    r.p.runErrandTurn=r.state.turn;r.draw(r.p,2);
  }),
  'TEF/25': {...effect((r,u)=>Boolean(r.p.active),function* (r,u){
    r.switch(r.p,u);
    while(r.field(r.p).some(v=>v!==u&&v.energy.length)){
      const from=yield* r.choose(r.p,'energySwitchFrom',r.field(r.p).filter(v=>v!==u&&v.energy.length).map(target=>({kind:'target',target})),{optional:true,context:{ironLeaves:true,target:u}});
      if(!from)break;
      const pick=yield* r.choose(r.p,'transferAttached',from.target.energy.map((card,index)=>({kind:'card',card,index,zone:'attached'})),{context:{ironLeaves:true,target:u,from:from.target}});
      r.attach(u,r.remove(from.target.energy,pick.index),from.target.id);
    }
  }),onPlay:true},
  'TWM/80': effect((r, unit) => r.p.active === unit, function* (r, unit) {
    r.returnUnit(r.p, unit, 'deck');
    r.shuffle(r.p.deck);
  }),
  'TWM/25': effect(r => r.p.hand.some(id => r.basicEnergy(id) && r.cards[id].type === 'Grass'), function* (r, unit) {
    const pick = yield* r.pickCards(r.p, 'attachEnergy', 'hand', id => r.basicEnergy(id) && r.cards[id].type === 'Grass');
    if (!pick) return;
    r.attach(unit, r.remove(r.p.hand, pick.index), 'hand');
    r.draw(r.p, 1);
  }),
  'SCR/14': effect(r => r.p.hand.some(id => r.basicEnergy(id) && r.cards[id].type === 'Grass'), function* (r) {
    const pick = yield* r.pickCards(r.p, 'attachEnergy', 'hand', id => r.basicEnergy(id) && r.cards[id].type === 'Grass');
    if (!pick) return;
    const { target } = yield* r.pickUnits(r.p, 'accelerate', r.field(r.p));
    r.attach(target, r.remove(r.p.hand, pick.index), 'hand');
    target.damage = Math.max(0, target.damage - 30);
  }),
  'TWM/95': effect((r, unit) => !r.countersLocked() && unit.energy.some(id => r.providesEnergy(unit, id, 'D')) &&
    r.field(r.p).some(u => u.damage >= 10) && r.field(r.q).length > 0, function* (r) {
    const from = yield* r.pickUnits(r.p, 'moveCountersFrom', r.field(r.p).filter(u => u.damage >= 10));
    if (!from) return;
    const to = yield* r.pickUnits(r.p, 'moveCountersTo', r.field(r.q),false,{adrena:true,from:from.target,available:Math.min(30,from.target.damage)});
    if (!to) return;
    const max = Math.min(3, Math.floor(from.target.damage / 10));
    const pick = yield* r.choose(r.p, 'moveCounterCount', Array.from({ length: max }, (_, i) => ({ kind: 'counterCount', number: i + 1 })), { force: true, context:{adrena:true,from:from.target,to:to.target} });
    if (r.placeCounters(to.target, pick.number * 10)) from.target.damage -= pick.number * 10;
  }),
  'POR/62': { ...effect(r => deckHasCards(r) && r.p.lastDitchTurn !== r.state.turn, function* (r) {
    r.p.lastDitchTurn = r.state.turn;
    yield* searchHand(r, id => r.cards[id].kind === 'Supporter');
  }), onPlay: true },
  'TEF/129': effect(deckHasCards, function* (r, unit) {
    r.draw(r.p, 3);
    r.returnUnit(r.p, unit, 'deck');
    r.shuffle(r.p.deck);
  }),
  'ASC/142': effect(r => r.p.lastOpponentTurnKnockout === r.state.turn - 1 &&
    r.p.flipTheScriptTurn !== r.state.turn && deckHasCards(r), function* (r) {
    r.p.flipTheScriptTurn = r.state.turn;
    r.draw(r.p, 3);
  }),
  'BRS/91': effect(r => r.p.hand.length > 0 && deckHasCards(r), function* (r) {
    const pick = yield* r.pickCards(r.p, 'discard', 'hand', any);
    r.p.discard.push(r.remove(r.p.hand, pick.index));
    r.draw(r.p, 2);
  }),
  'BRS/121': effect(r => r.p.hand.length < 5 && deckHasCards(r), drawTo(5)),
  'BRS/7': search((r, id) => r.pokemon(id) && r.cards[id].type === 'Grass'),
  'BRS/79': effect(any, function* (r, unit) {
    unit.damage += 20;
    const pick = yield* r.pickCards(r.p, 'searchEnergyAttach', 'deck', id => r.basicEnergy(id) && r.cards[id].type === 'Fighting', true);
    if (pick) r.attach(unit, r.remove(r.p.deck, pick.index), 'deck');
    r.shuffle(r.p.deck);
  }),
  'DLR/28': effect(deckHasCards, function* (r) {
    r.draw(r.p, 1);
    const pick = yield* r.pickCards(r.p, 'bottom', 'hand', any, true);
    if (pick) r.putBottom(r.p, r.remove(r.p.hand, pick.index));
  }),
  'DLR/75': effect(deckHasCards, function* (r) {
    const top = r.takeDeckCards(r.p, 6);
    let firstChoice = true;
    while (top.length) {
      const choice = yield* r.pickLookedAtCards(r.p, 'beatScalesCards', top, r.basicEnergy, {
        optional: true, showEmpty: firstChoice,
      });
      if (!choice) break;
      firstChoice = false;
      const pick = yield* r.pickUnits(r.p, 'beatScales:' + choice.card, r.field(r.p).filter(u => r.cardOf(u).type === 'Dragon'));
      r.attach(pick.target, top.splice(choice.index, 1)[0], 'deck');
    }
    r.p.deck.push(...top);
    r.shuffle(r.p.deck);
  }),
  'TWM/129': effect(deckHasCards, function* (r) {
    const pick = yield* r.pickLookedAtCards(r.p, 'recon', r.p.deck.slice(0, 2), any);
    r.p.hand.push(r.takeDeckCard(r.p, pick.index));
    if (r.p.deck.length) r.putBottom(r.p, r.takeDeckCards(r.p, 1)[0]);
  }),
  'MEG/74': effect(r => !r.state.lunarUsed && deckHasCards(r) && r.field(r.p).some(u => r.cardOf(u).species === 'Solrock')
      && r.p.hand.some(id => r.basicEnergy(id) && r.cards[id].type === 'Fighting'), function* (r) {
    const pick = yield* r.pickCards(r.p, 'discard', 'hand', id => r.basicEnergy(id) && r.cards[id].type === 'Fighting');
    r.p.discard.push(r.remove(r.p.hand, pick.index));
    r.state.lunarUsed = true;
    r.draw(r.p, 3);
  }),
  'TWM/38': effect(r => r.p.deck.length > 0 || r.q.deck.length > 0, function* (r) {
    r.draw(r.p, 1);
    r.draw(r.q, 1);
  }),
};

abilities['ASC/159'] = abilities['TWM/129'];
abilities['ASC/99'] = abilities['TWM/95'];

const onEvolutionDraw = n => function* (r) {
  if (r.p.deck.length && (yield* r.choose(r.p, 'evolutionDraw', [{ kind: 'draw', number: n }], { optional: true }))) r.draw(r.p, n);
};
export const evolutionTriggers = {
  'SCR/115': function* (r,u){
    if(r.state.stadium?.id==='DRI/180'||!r.field(r.p).some(v=>r.cardOf(v).tera))return;
    yield* teraSearch(r,id=>['Item','Tool','Supporter','Stadium'].includes(r.cards[id]?.kind),2,'jewel');
  },
  'OBF/125': function* (r,u){
    if(r.state.stadium?.id==='CRE/148')return;
    for(let i=0;i<3;i++){
      const pick=yield* r.pickCards(r.p,'searchEnergyAttach','deck',id=>r.basicEnergy(id)&&r.cards[id].type==='Fire',true);
      if(!pick)break;
      const {target}=yield* r.pickUnits(r.p,'accelerate',r.field(r.p),false,{energy:pick.card});
      r.attach(target,r.takeDeckCard(r.p,pick.index),'deck');
    }r.shuffle(r.p.deck);
  },

  'MEG/55': onEvolutionDraw(2),
  'MEG/56': onEvolutionDraw(3),
  'MEG/73': function* (r) {
    const pick = yield* r.pickUnits(r.p, 'gust', r.benched(r.q), true);
    if (pick) r.switch(r.q, pick.target);
  },
};

const discardOneAttack = function* (r, attacker, target, n) {
  r.deal(attacker, target, n);
  const pick = yield* r.choose(r.p, 'discardAttached', attacker.energy.map((card, index) => ({ kind: 'card', card, index, zone: 'attached' })));
  if (pick) r.discardAttached(attacker, [r.remove(attacker.energy, pick.index)]);
};
const coinDamage = function* (r, attacker, target, n) { if (r.coin()) r.deal(attacker, target, n); };
const recoil = damage => function* (r, attacker, target, n) {
  r.deal(attacker, target, n);
  attacker.damage += damage;
};
const bugOut = function* (r, attacker, target) {
  const bottom = r.p.deck.slice(-7);
  const destinations = bottom.map(id => r.pokemon(id) ? 'deck' : 'discard');
  yield* r.reveal(r.p, bottom, { destinations, label: 'bottom' });
  r.takeDeckCards(r.p, bottom.length, true);
  const pokemon = bottom.filter(r.pokemon);
  const hits = pokemon.filter(id => r.cards[id].attacks.some(attack => attack.name === r.cards['DLR/3'].attacks[1].name)).length;
  r.deal(attacker, target, 50 * hits);
  r.p.discard.push(...bottom.filter(id => !r.pokemon(id)));
  r.p.deck.push(...pokemon);
  if (pokemon.length) r.shuffle(r.p.deck);
};

function* trinityCharge(r){
  const targets=r.field(r.p).filter(u=>/ V(?:MAX|STAR)?$/.test(r.cardOf(u).name));
  for(let i=0;i<3&&targets.length;i++){
    const e=yield* r.pickCards(r.p,'searchEnergyAttach','deck',r.basicEnergy,true);if(!e)break;
    const {target}=yield* r.pickUnits(r.p,'accelerate',targets,false,{energy:e.card});r.attach(target,r.takeDeckCard(r.p,e.index),'deck');
  }r.shuffle(r.p.deck);
}
function* dive(r,a,t,n){r.deal(a,t,n);if(r.state.stadium){const pick=yield* r.choose(r.p,'entryAbility',[{kind:'confirm'}],{optional:true});if(pick){const s=r.state.stadium;r.state.players[s.owner].discard.push(s.id);r.state.stadium=null;}}}
export const attacks = {
  'TWM/141':[function* (r,a,t,n){r.deal(a,t,n);r.affect(a,'attackLock',{turn:r.state.turn+2});}],
  'SCR/128':[function* (r,a,t,n){r.deal(a,t,n*r.benched(r.p).length);},function* (r,a,t,n){r.deal(a,t,n);r.affect(a,'crownOpal');}],
  'SSP/57':[function* (r,a,t,n){r.deal(a,t,n);for(let i=0;i<3&&a.energy.length;i++){const pick=yield* r.choose(r.p,'discardAttached',a.energy.map((card,index)=>({kind:'card',card,index,zone:'attached',target:a})));r.discardAttached(a,[r.remove(a.energy,pick.index)]);}}],

  'PBL/39':[function* (r,a,t,n){r.deal(a,t,n+(r.hideSneakCount(r.p)>=4?140:0));}],
  'PBL/5':[function* (r,a,t){r.placeCounters(t,10);}],
  'PBL/6':[function* (r){if(r.hideSneakCount(r.p)>=6)for(const t of r.field(r.q))r.placeCounters(t,40);}],
  'PBL/34':[function* (r,a,t,n){r.deal(a,t,n);yield* searchHand(r,any,1);}],
  'PBL/35':[function* (r){if(r.hideSneakCount(r.p)<13)return;let targets=r.field(r.q);for(let i=0;i<2&&targets.length;i++){
    const pick=yield* r.pickUnits(r.p,'spreadCounter',targets,false,{spiritomb:true});
    if(!pick)break;r.placeCounters(pick.target,3*pick.target.damage);targets=targets.filter(u=>u!==pick.target);
  }}],
  'SCR/114':[function* (r,a,t,n){r.deal(a,t,n*[r.coin(),r.coin(),r.coin()].filter(Boolean).length);}],
  'SCR/118':[function* (r,a,t,n){if(r.state.stadium)r.deal(a,t,n);}],
  'DRI/11':[function* (r,a){
    const e=yield* r.pickCards(r.p,'searchEvolution','deck',id=>r.cards[id].evolvesFrom===r.cardOf(a).species,true);
    if(e)yield* r.evolve(a,r.takeDeckCard(r.p,e.index));r.shuffle(r.p.deck);
  }],
  'DRI/12':[function* (r,a,t,n){r.deal(a,t,n,{ignoreTargetEffects:true});}],
  'DLR/80':[function* (r){
    if(!r.benched(r.p).length)return;
    const e=yield* r.pickCards(r.p,'searchEnergyAttach','deck',r.energy,true);
    if(e){const {target}=yield* r.pickUnits(r.p,'accelerate',r.benched(r.p),false,{energy:e.card,energies:[e.card],azurill:true});r.attach(target,r.takeDeckCard(r.p,e.index),'deck');}
    r.shuffle(r.p.deck);
  }],
  'DRI/40':[draw(1)],
  'DRI/41':[null,function* (r,a,t,n){r.deal(a,t,n*(Number(r.coin())+Number(r.coin())));}],
  'JTG/24':[function* (r,a,t,n){r.deal(a,t,n);r.affect(a,'attackLock',{turn:r.state.turn+2});}],
  'PR-SV/149':[function* (r,a,t,n){r.deal(a,t,n);r.inflict(t,'poison');r.affect(t,'retreatLock');}],

  'PGO/55':[function* (r,a,t,n){r.deal(a,t,n);r.inflict(a,'asleep');}],
  'ASR/50':[function* (r,a,t,n){r.deal(a,t,n);yield* revealHandChoice(r,id=>['Item','Tool','Supporter','Stadium'].includes(r.cards[id].kind),1);},function* (r,a,t,n){r.deal(a,t,n);for(let i=0;i<2&&a.energy.length;i++){const pick=yield* r.choose(r.p,'discardAttached',a.energy.map((card,index)=>({kind:'card',card,index,zone:'attached'})));r.discardAttached(a,[r.remove(a.energy,pick.index)]);}r.inflict(t,'paralyzed');}],
  'PAL/40':[function* (r){const milled=r.takeDeckCards(r.q,2);yield* r.reveal(r.q,milled,{label:'mill',destinations:milled.map(()=> 'discard')});r.q.discard.push(...milled);},function* (r,a,t,n){r.deal(a,t,n);let targets=r.benched(r.p);for(let i=0;i<3&&targets.length;i++){const pick=yield* r.pickUnits(r.p,'accelerate',targets,true);if(!pick)break;targets=targets.filter(u=>u!==pick.target);const e=yield* r.pickCards(r.p,'searchEnergyAttach','deck',id=>r.basicEnergy(id)&&r.cards[id].type==='Fire',true);if(e)r.attach(pick.target,r.takeDeckCard(r.p,e.index),'deck');}r.shuffle(r.p.deck);}],
  'PAL/97':[function* (r,a,t){r.placeCounters(t,70);}],
  'ASR/62':[function* (r,a,t,n){r.deal(a,t,n);if(r.benched(r.p).length&&a.energy.length){const {target}=yield* r.pickUnits(r.p,'accelerate',r.benched(r.p));const pick=yield* r.choose(r.p,'transferAttached',a.energy.map((card,index)=>({kind:'card',card,index,zone:'attached'})));r.attach(target,r.remove(a.energy,pick.index),a.id);}}],
  'PAF/12':[function* (r,a,t){r.inflict(t,'burn');},function* (r,a,t,n){const pick=yield* r.choose(r.p,'discardAttached',a.energy.flatMap((card,index)=>r.providesEnergy(a,card,'F')?[{kind:'card',card,index,zone:'attached'}]:[]),{optional:true});if(pick){r.discardAttached(a,[r.remove(a.energy,pick.index)]);n+=120;}r.deal(a,t,n);}],
  'EVS/120':[function* (r,a,t){r.deal(a,t,50*r.field(r.q).filter(u=>r.cardOf(u).ability).length);},function* (r,a,t,n){r.deal(a,t,n+(vPokemon(r.cardOf(t).name)?80:0));}],
  'ASR/85':[function* (r,a,t,n){r.deal(a,t,n+30*r.benched(r.q).length);},function* (r,a,t,n){r.deal(a,t,n);a.damage+=50;}],
  'PGO/20':[function* (r,a,t,n){r.deal(a,t,n);r.inflict(a,'asleep');r.inflict(t,'asleep');},function* (r){
    if(r.q.prizes.length!==1)return;for(let i=0;i<2&&r.p.prizes.length;i++){const pick=yield* r.choose(r.p,'prize',r.p.prizes.map((_,index)=>({kind:'prize',index})));r.p.hand.push(r.remove(r.p.prizes,pick.index));r.state.motion?.push({kind:'prize',player:r.p.index,index:pick.index});}
  }],
  'ASR/96':[function* (r,a,t,n){r.deal(a,t,n);a.damage+=50;}],
  'SVI/57':[null,function* (r){let count=0;for(let i=0;i<3;i++)if(r.coin())count+=3;const milled=r.takeDeckCards(r.q,count);yield* r.reveal(r.q,milled,{destinations:milled.map(()=> 'discard'),label:'mill'});r.q.discard.push(...milled);}],
  'SVI/29':[function* (r,a,t,n){r.deal(a,t,n);r.inflict(t,'burn');},function* (r,a,t,n){r.deal(a,t,n+(a.energy.some(id=>r.providesEnergy(a,id,'R'))?90:0));}],
  'FST/78':[null,function* (r,a,t,n){r.deal(a,t,n);if(r.benched(r.q).length){const {target}=yield* r.pickUnits(r.p,'snipe',r.benched(r.q),false,{copyDamage:20});r.deal(a,target,20);}}],
  'FST/79':[function* (r,a,t,n){const pick=yield* r.choose(r.p,'returnAttached',a.energy.map((card,index)=>({kind:'card',card,index,zone:'attached'})),{optional:true});if(pick){r.p.hand.push(r.remove(a.energy,pick.index));n+=70;}r.deal(a,t,n);}],
  'BST/87':[function* (r,a,t,n){r.deal(a,t,n);const pick=yield* r.pickUnits(r.p,'switch',r.benched(r.p),true);if(pick)r.switch(r.p,pick.target);}],
  'BST/88':[function* (r,a,t,n){r.deal(a,t,n+(a.movedTurn===r.state.turn?120:0));},function* (r,a){
    r.discardAttached(a,a.energy.splice(0));let targets=r.field(r.q);for(let i=0;i<2&&targets.length;i++){const {target}=yield* r.pickUnits(r.p,'snipe',targets,false,{copyDamage:120});r.deal(a,target,120);targets=targets.filter(u=>u!==target);}
  }],
  'EVS/83':[function* (r){r.p.yogaLoopTurn=r.p.turns;const {target}=yield* r.pickUnits(r.p,'spreadCounter',r.field(r.q),false,{counterDamage:20,yogaLoop:true});if(r.placeCounters(target,20)&&r.remainingHp(target)<=0)r.state.extraYogaTurn=true;},function* (r,a,t,n){r.deal(a,t,n,{ignoreResistance:true});}],
  'PAR/105':[function* (r,a,t,n){r.deal(a,t,n+(conditions(a)?160:0));},function* (r,a,t,n){r.deal(a,t,n);r.inflict(a,'burn');}],
  'PR-SW/294':[function* (r,a,t){r.deal(a,t,100*conditions(a));},function* (r,a,t,n){r.deal(a,t,n);r.discardAttached(a,a.energy.splice(0));}],
  'PAR/123':[function* (r,a,t,n){r.deal(a,t,n);r.affect(a,'attackLock',{turn:r.state.turn+2});}],
  'LOR/123':[function* (r,a,t,n){r.deal(a,t,n);r.inflict(t,'poison');}],
  'EVS/124':[null,function* (r,a,t,n){r.deal(a,t,Math.max(0,n-2*a.damage));}],
  'ASR/130':[function* (r,a,t,n){r.deal(a,t,n+(r.cardOf(t).name.endsWith(' VMAX')?150:0));}],
  'ASR/75':[regiGate,function* (r,a,t,n){r.deal(a,t,n);r.affect(a,'attackLock',{turn:r.state.turn+2});}],
  'ASR/108':[regiGate,function* (r,a,t,n){r.deal(a,t,Math.max(0,n-50*r.retreatCost(t)));}],
  'ASR/37':[regiGate,function* (r,a,t,n){r.deal(a,t,n);if(vPokemon(r.cardOf(t).name))r.affect(t,'attackLock');}],
  'EVS/60':[null,function* (r,a,t,n){
    r.deal(a,t,n);const discarded=a.energy.filter(id=>r.providesEnergy(a,id,'L'));a.energy=a.energy.filter(id=>!discarded.includes(id));r.discardAttached(a,discarded);
    let targets=r.benched(r.q);for(let i=0;i<2&&targets.length;i++){const {target}=yield* r.pickUnits(r.p,'snipe',targets);r.deal(a,target,40);targets=targets.filter(u=>u!==target);}
  }],
  'SVI/87':[function* (r,a,t,n){r.deal(a,t,n);if(r.coin('attack',a))r.affect(r.q,'itemLock');}],
  'SVI/88':[function* (r,a,t,n){r.deal(a,t,n);r.affect(r.q,'itemLock');},function* (r,a,t){
    yield* r.reveal(r.q,r.q.hand,{zone:'hand',label:'opponentHand'});r.deal(a,t,60*r.q.hand.filter(id=>['Item','Tool','Stadium','Supporter'].includes(r.cards[id].kind)).length);
  }],
  'SIT/59':[function* (r,a,t){r.deal(a,t,20*r.q.hand.length);}],
  'FST/128':[function* (r,a,t,n){r.deal(a,t,n);r.affect(t,'retreatLock');}],
  'PAR/88':[function* (r,a,t,n){let count=0;while(r.coin('attack',a))count++;r.deal(a,t,n*count);}],
  'PAR/87':[function* (r){yield* searchBench(r,r.basic,1);}],
  'PAR/139':[function* (r,a,t){
    let count=0;
    while(r.p.hand.some(r.basicEnergy)){
      const pick=yield* r.pickCards(r.p,'discard','hand',r.basicEnergy,true,{rain:true,count,attacker:a,target:t});if(!pick)break;
      r.p.discard.push(r.remove(r.p.hand,pick.index));count++;
    }r.deal(a,t,count*50);
  }],
  'ASR/39':[function* (r){yield* searchHand(r,id=>r.cards[id].kind==='Stadium');},function* (r,a,t,n){r.deal(a,t,n);r.affect(a,'attackLock',{turn:r.state.turn+2});}],
  'ASR/40':[function* (r,a,t,n){r.deal(a,t,n+20*(r.benched(r.p).length+r.benched(r.q).length));}],
  'CRE/45':[null,function* (r,a,t,n){r.deal(a,t,n);for(let i=0;i<2&&a.energy.length;i++){const pick=yield* r.choose(r.p,'discardAttached',a.energy.map((card,index)=>({kind:'card',card,index,zone:'attached',target:a})));r.discardAttached(a,[r.remove(a.energy,pick.index)]);}}],
  'CRE/46':[function* (r,a,t,n){r.deal(a,t,n+30*r.benched(r.q).length);},function* (r,a,t,n){
    let count=0;for(let i=0;i<2&&a.energy.length;i++){
      const pick=yield* r.choose(r.p,'discardAttached',a.energy.map((card,index)=>({kind:'card',card,index,zone:'attached',target:a})),{optional:true,context:{maxLance:true,count,attacker:a,target:t}});if(!pick)break;
      r.discardAttached(a,[r.remove(a.energy,pick.index)]);count++;
    }r.deal(a,t,n+120*count);
  }],
  'EVS/31':[function* (r,a,t,n){r.deal(a,t,n+20*(r.benched(r.p).length+r.benched(r.q).length));}],
  'SIT/36':[null,function* (r,a,t,n){r.deal(a,t,n);a.damage+=50;r.inflict(t,'paralyzed');}],
  'SIT/138':[function* (r){if(r.p.hand.length){yield* take(r,'hand','discard',any,1,id=>r.p.discard.push(id));r.draw(r.p,3);}},dive],
  'SIT/139':[dive],
  'BRS/13':[null,function* (r,a,t,n){r.deal(a,t,n+40*(6-r.q.prizes.length));}],
  'LOR/118':[function* (r,a,t,n){r.deal(a,t,n);const {target}=yield* r.pickUnits(r.p,'selfDamage',r.field(r.p));r.deal(a,target,60);}],
  'BRS/122':[trinityCharge],
  'BRS/123':[function* (r,a,t,n){r.deal(a,t,n);yield* trinityCharge(r);}],
  'SVI/41':[function* (r,a,t,n){r.deal(a,t,n);r.inflict(t,'burn');}],
  'ASR/27':[function* (r,a,t){r.deal(a,t,7*a.damage);}],
  'LOR/27':[function* (r,a,t){r.inflict(t,'burn');r.inflict(t,'confused');},function* (r,a,t,n){
    r.deal(a,t,n);for(let i=0;i<2&&a.energy.length;i++){const pick=yield* r.choose(r.p,'discardAttached',a.energy.map((card,index)=>({card,index,kind:'card',zone:'attached'})));r.p.lostZone.push(r.remove(a.energy,pick.index));}
    if(r.benched(r.q).length){const {target}=yield* r.pickUnits(r.p,'snipe',r.benched(r.q),false,{copyDamage:120});r.deal(a,target,120);}
  }],
  'FST/41':[function* (r,a,t,n){r.deal(a,t,n);const e=yield* r.pickCards(r.p,'recoverEnergy','discard',id=>r.energy(id)&&r.cards[id].type==='Fire',true);if(e)r.attach(a,r.remove(r.p.discard,e.index),'discard');},function* (r,a,t,n){r.deal(a,t,n);if(r.energyCount(a,'*')>=6&&r.benched(r.q).length){const {target}=yield* r.pickUnits(r.p,'snipe',r.benched(r.q),false,{copyDamage:180});r.deal(a,target,180);}}],
  'PAR/89':[function* (r,a,t,n){r.deal(a,t,n);r.affect(a,'attackLock',{turn:r.state.turn+2});}],
  'BRS/22':[function* (r,a,t,n){r.deal(a,t,n+20*(r.benched(r.p).length+r.benched(r.q).length));}],
  'CEL/3':[function* (r,a){
    const discarded=r.takeDeckCards(r.p,5);r.p.discard.push(...discarded);
    const damage=50*discarded.filter(r.energy).length;
    let targets=r.benched(r.q);
    for(let i=0;i<2&&targets.length;i++){
      const {target}=yield* r.pickUnits(r.p,'snipe',targets,false,{copyDamage:damage,attacker:a});
      r.deal(a,target,damage);targets=targets.filter(u=>u!==target);
    }
  }],
  'PR-SW/154':[function* (r,a,t,n){r.deal(a,t,n,{ignoreTargetEffects:true});},function* (r,a,t,n){r.deal(a,t,n);for(const u of r.benched(r.p))r.deal(a,u,20);}],
  'LOR/137':[function* (r,a,t,n){r.deal(a,t,n+(r.state.stadium?.owner===r.p.index?80:0));}],
  'LOR/71':[function* (r,a,t){if(!r.blocked(t)){r.affect(t,'retreatLock');r.affect(t,'attackDamageTaken',{turn:r.state.turn+2,amount:90});}}],
  'EVS/6':[function* (r,a,t,n){r.deal(a,t,n+(r.p.lastOpponentAttackKnockout===r.state.turn-1?90:0));}],
  'ASR/60':[function* (r,a,t,n){r.deal(a,t,n);if(r.benched(r.p).length){const {target}=yield* r.pickUnits(r.p,'switch',r.benched(r.p));r.switch(r.p,target);}}],
  'CRE/60':[function* (r){yield* searchBench(r,id=>r.pokemon(id)&&r.cards[id].species==='Kirlia',3);}],
  'SVI/86':[function* (r,a,t,n){r.deal(a,t,n);r.clearConditions(a);}],
  'CRE/61':[function* (r,a,t,n){r.deal(a,t,n+30*r.energyCount(a,'P'));}],
  'CEL/16':[function* (r,a,t,n){r.deal(a,t,n+30*r.energyCount(a,'P'));}],
  'PAR/86':[null,function* (r,a){const {target}=yield* r.pickUnits(r.p,'snipe',r.field(r.q),false,{copyDamage:2*a.damage,attacker:a});r.deal(a,target,2*a.damage);}],
  'LOR/74':[function* (r){const {target}=yield* r.pickUnits(r.p,'spreadCounter',r.field(r.q));const donors=r.field(r.p).filter(u=>u.damage>0);const points=donors.reduce((n,u)=>n+Math.min(u.damage,20),0);if(r.placeCounters(target,points))for(const u of donors)u.damage=Math.max(0,u.damage-20);}],

  'PAR/124':[function* (r,a,t){if(r.knockoutByEffect(t))a.damage+=200;},function* (r,a,t,n){
    if(r.state.stadium){const pick=yield* r.choose(r.p,'entryAbility',[{kind:'confirm'}],{optional:true});if(pick){const s=r.state.stadium;r.state.players[s.owner].discard.push(s.id);r.state.stadium=null;n+=120;}}
    r.deal(a,t,n);
  }],
  'CRE/97':[recoil(30)],
  'PAR/121':[function* (r,a,t,n){r.deal(a,t,n);if(!r.benched(r.p).length)return;const {target}=yield* r.pickUnits(r.p,'accelerate',r.benched(r.p));
    for(let i=0;i<2;i++){const options=a.energy.flatMap((card,index)=>r.providesEnergy(a,card,'D')?[{kind:'card',card,index,zone:'attached'}]:[]);if(!options.length)break;const pick=yield* r.choose(r.p,'transferAttached',options);r.attach(target,r.remove(a.energy,pick.index),a.id);}
  }],

  'SVI/81':[function* (r,a,t,n){r.deal(a,t,n);r.affect(a,'attackLock',{turn:r.state.turn+2});}],
  'PAR/70':[null,function* (r,a,t,n){r.deal(a,t,n);if(t.attackDamageKnockoutTurn===r.state.turn)t.extraPrizeTurn=r.state.turn;}],
  'BRS/45':[function* (r,a){const pick=yield* r.pickCards(r.p,'searchEnergyAttach','deck',id=>r.energy(id)&&r.cards[id].type==='Lightning',true);if(pick)r.attach(a,r.takeDeckCard(r.p,pick.index),'deck');r.shuffle(r.p.deck);},
    function* (r,a,t){let count=0;while(r.field(r.p).some(u=>u.energy.some(id=>r.providesEnergy(u,id,'L')))){
      const from=yield* r.choose(r.p,'discardEnergyTarget',r.field(r.p).filter(u=>u.energy.some(id=>r.providesEnergy(u,id,'L'))).map(target=>({kind:'target',target})),{optional:true,context:{hail:true,count,attacker:a,target:t}});
      if(!from)break;
      const pick=yield* r.choose(r.p,'discardAttached',from.target.energy.flatMap((card,index)=>r.providesEnergy(from.target,card,'L')?[{kind:'card',card,index,zone:'attached'}]:[]));r.discardAttached(from.target,[r.remove(from.target.energy,pick.index)]);count++;
    }r.deal(a,t,count*60);}],
  'BRS/48':[function* (r,a,t,n){r.deal(a,t,n+20*(r.benched(r.p).length+r.benched(r.q).length));}],
  'PAL/169':[function* (r,a,t,n){r.deal(a,t,n);if(!r.benched(r.p).length||!r.p.discard.some(r.basicEnergy))return;
    const pick=yield* r.pickUnits(r.p,'accelerate',r.benched(r.p),true);if(!pick)return;
    for(let i=0;i<2;i++){const e=yield* r.pickCards(r.p,'recoverEnergy','discard',r.basicEnergy,true);if(!e)break;r.attach(pick.target,r.remove(r.p.discard,e.index),'discard');}
  }],
  'MEW/151':[function* (r,a,t){
    const id=t.stack.at(-1);
    const options=r.cardOf(t).attacks.map((attack,attackIndex)=>({kind:'attackChoice',card:id,attack,attackIndex})).filter(x=>x.attack.name!=='Genome Hacking');
    const pick=yield* r.choose(r.p,'copyAttack',options,{force:true});if(!pick)return;
    const run=attacks[id]?.[pick.attackIndex];if(run)yield* run(r,a,t,pick.attack.damage);else r.deal(a,t,pick.attack.damage);
    if(pick.attack.lockAttack)yield* r.lockAttack(t);
  }],

  'PAF/7':[function* (r){if(r.state.stadium){const s=r.state.stadium;r.state.players[s.owner].discard.push(s.id);r.state.stadium=null;}}],
  'OBF/26':[recoil(10)],
  'PR-SV/47':[discardOneAttack],
  'OBF/125':[function* (r,a,t,n){r.deal(a,t,n+30*(6-r.q.prizes.length));}],
  'MEW/16':[function* (r){yield* searchBench(r,r.basic,2);}],
  'OBF/164':[function* (r,a,t,n){r.deal(a,t,n);if(r.state.stadium){const yes=yield* r.choose(r.p,'entryAbility',[{kind:'confirm'}],{optional:true});if(yes){const s=r.state.stadium;r.state.players[s.owner].discard.push(s.id);r.state.stadium=null;}}}],
  'CRZ/20':[function* (r,a,t,n){r.deal(a,t,n);r.affect(a,'attackLock',{turn:r.state.turn+2,attackIndex:0});}],
  'PAR/126':[function* (r){yield* searchHand(r,r.basicEnergy,2);}],
  'LOR/58':[function* (r,a,t,n){let count=0;while(r.p.discard.some(id=>r.cards[id].kind==='Tool')){const pick=yield* r.pickCards(r.p,'recover','discard',id=>r.cards[id].kind==='Tool',true);if(!pick)break;r.p.lostZone.push(r.remove(r.p.discard,pick.index));count++;}r.deal(a,t,n+40*count);}],
  'BRS/40':[function* (r,a,t,n){r.deal(a,t,n);r.returnUnit(r.p,a,'deck');r.shuffle(r.p.deck);}],

  'CRZ/111':[coinDamage],
  'PAL/61':[function* (r,a,t){
    let count=0;
    while(r.field(r.p).some(u=>u.energy.some(id=>r.providesEnergy(u,id,'W')))){
      const from=yield* r.choose(r.p,'discardEnergyTarget',r.field(r.p).filter(u=>u.energy.some(id=>r.providesEnergy(u,id,'W'))).map(target=>({kind:'target',target})),{optional:true,context:{hail:true,count,attacker:a,target:t}});
      if(!from)break;
      const pick=yield* r.choose(r.p,'discardAttached',from.target.energy.flatMap((card,index)=>r.providesEnergy(from.target,card,'W')?[{kind:'card',card,index,zone:'attached'}]:[]),{context:{hail:true,from:from.target,count}});
      r.discardAttached(from.target,[r.remove(from.target.energy,pick.index)]);count++;
    }
    r.deal(a,t,count*60);
  }],

  'BRS/44':[function* (r,a){
    const {target}=yield* r.pickUnits(r.p,'snipe',r.field(r.q),false,{copyDamage:40*r.field(r.p).reduce((n,u)=>n+u.energy.filter(id=>id==='FST/244').length,0),attacker:a});
    r.deal(a,target,40*r.field(r.p).reduce((n,u)=>n+u.energy.filter(id=>id==='FST/244').length,0));
  }],
  'MEW/4':[function* (r){if(r.state.stadium){const s=r.state.stadium;r.state.players[s.owner].discard.push(s.id);r.state.stadium=null;}},null],
  'OBF/27':[recoil(20)],
  'PAR/178':[function* (r){
    // This attack evolves directly from the deck, including newly played Basics.
    let targets=r.benched(r.p).filter(u=>!r.evolutionLocked(u));
    for(let i=0;i<2&&targets.length;i++){
      const pick=yield* r.pickUnits(r.p,'tmEvolutionTarget',targets,true,{selectionStep:i,selectionLimit:2});
      if(!pick)break;
      const u=pick.target;targets=targets.filter(v=>v!==u);
      const e=yield* r.pickCards(r.p,'searchEvolution','deck',id=>r.pokemon(id)&&r.cards[id].evolvesFrom===r.cardOf(u).name,true,{evolutionTarget:u});
      if(e)yield* r.evolve(u,r.takeDeckCard(r.p,e.index),false);
    }
    r.shuffle(r.p.deck);
  }],
  'PAR/177':[function* (r){
    for(const target of r.field(r.q))if(target.stack.length>1&&!r.blocked(target)){r.q.hand.push(target.stack.pop());}
  }],

  'LOR/130':[function* (r){
    const shown=r.takeDeckCards(r.p,4);
    r.state?.motion?.push({kind:'lostPeek',player:r.p.index,count:shown.length});
    for(let i=0,n=Math.min(2,shown.length);i<n;i++){const pick=yield* r.pickLookedAtCards(r.p,'searchHand',shown,any);const id=shown.splice(pick.index,1)[0];r.p.hand.push(id);r.state?.motion?.push({kind:'lostRoute',player:r.p.index,destination:'hand',cards:[id]});}
    r.p.lostZone.push(...shown);r.state?.motion?.push({kind:'lostRoute',player:r.p.index,destination:'lostZone',cards:shown.slice()});
  },function* (r,a,t,n){r.deal(a,t,n,{ignoreTargetEffects:true});}],
  'ASR/46':[function* (r,a){
    for(let i=0;i<2&&a.energy.length;i++){
      const pick=yield* r.choose(r.p,'discardAttached',a.energy.map((card,index)=>({kind:'card',card,index,target:a,zone:'attached'})));
      if(pick)r.discardAttached(a,[r.remove(a.energy,pick.index)]);
    }
    const targets=r.field(r.q);
    for(let i=0;i<2&&targets.length;i++){const {target}=yield* r.pickUnits(r.p,'snipe',targets,false,{copyDamage:90,attacker:a});r.deal(a,target,90);targets.splice(targets.indexOf(target),1);}
  }],
  'PAL/89':[function* (r,a,t,n){r.deal(a,t,n);r.returnUnit(r.p,a,'hand');}],

  'FST/124':[function* (r,a,t){r.deal(a,t,70*r.field(r.p).reduce((n,u)=>n+u.energy.filter(id=>id==='FST/244').length,0));}],
  'FST/113':[function* (r){
    const pick=yield* r.pickCards(r.p,'searchEnergyAttach','deck',id=>r.basicEnergy(id)||r.cards[id].kind==='Special Energy',true);
    if(pick){const target=yield* r.pickUnits(r.p,'accelerate',r.field(r.p).filter(u=>r.cardOf(u).fusionStrike));if(target)r.attach(target.target,r.takeDeckCard(r.p,pick.index),'deck');}r.shuffle(r.p.deck);
  },function* (r,a,t,n){r.deal(a,t,n);const pick=yield* r.choose(r.p,'returnUnit',[{kind:'confirm'}],{optional:true});if(pick){r.returnUnit(r.p,a,'deck');r.shuffle(r.p.deck);}}],

  'FST/185':[function* (r,a,t,n){r.deal(a,t,n);r.affect(a,'attackLock',{turn:r.state.turn+2});}],
  'FST/114':[function* (r,a,t){
    const options=r.benched(r.p).filter(u=>r.cardOf(u).fusionStrike).flatMap(u=>r.cardOf(u).attacks.filter(at=>at.name!=='Cross Fusion Strike').map(at=>({kind:'attackChoice',card:u.stack.at(-1),attack:at,attackIndex:r.cardOf(u).attacks.indexOf(at)})));
    const pick=yield* r.choose(r.p,'copyAttack',options,{force:true});
    if(!pick)return;
    const run=attacks[pick.card]?.[pick.attackIndex];if(run)yield* run(r,a,t,pick.attack.damage);else r.deal(a,t,pick.attack.damage);
  },function* (r,a,t,n){r.deal(a,t,n,{ignoreTargetEffects:true});}],
  'LOR/50':[function* (r,a,t,n){r.deal(a,t,n,{ignoreWeakness:true});}],
  'LOR/70':[function* (r){
    if(r.p.lostZone.length<10)return;
    for(let i=0;i<12;i++){const pick=yield* r.pickUnits(r.p,'spreadCounter',r.field(r.q),false,{counterDamage:10,batchKind:'lostMine',batchStep:i,batchLimit:12});if(pick)r.placeCounters(pick.target,10);}
  }],
  'LOR/131':[function* (r,a,t,n){
    r.deal(a,t,n);
    for(let i=0;i<2;i++){
      const options=r.field(r.p).flatMap(unit=>unit.energy.map((card,index)=>({kind:'card',card,index,target:unit,zone:'attached'})));
      if(!options.length)break;
      const pick=yield* r.choose(r.p,'discardAttached',options);
      if(pick)r.p.lostZone.push(r.remove(pick.target.energy,pick.index));
    }
  },function* (r,a,t){
    if(r.p.vstarUsed||r.p.lostZone.length<10)return;
    r.p.vstarUsed=true;
    r.knockoutByEffect(t);
  }],
  'DLR/88': [function* (r,a,t,n){r.deal(a,t,n);yield* searchHand(r,any,2);}],
  '30C/66': [function* (r,a,t,n){r.deal(a,t,n);const pick=yield* r.pickUnits(r.p,'switch',r.benched(r.p),true);if(pick)r.switch(r.p,pick.target);}],
  'SSP/111': [function* (r,a,t){
    r.deal(a,t,20*r.field(r.p).filter(u=>r.cardOf(u).stage===0).length);
  }],
  'SCR/57': [function* (r){yield* recycle(r,r.pokemon,1,'hand');}],
  'SCR/58': [function* (r,a,t){
    const top=r.takeDeckCards(r.p,1);
    if(!top.length)return;
    const id=top[0];
    yield* r.reveal(r.p,top,{destinations:['discard'],label:'mill'});
    r.p.discard.push(id);
    if(!r.pokemon(id)||r.cards[id].ruleBox||(r.cards[id].prizeValue??1)>1)return;
    const options=r.cards[id].attacks.map((attack,attackIndex)=>({kind:'attackChoice',card:id,attack,attackIndex}));
    const pick=yield* r.choose(r.p,'copyAttack',options,{force:true});
    if(!pick)return;
    const run=attacks[id]?.[pick.attackIndex];
    if(run)yield* run(r,a,t,pick.attack.damage);else r.deal(a,t,pick.attack.damage);
  }],
  'SFA/47': [function* (r,a){
    r.discardAttached(a,a.energy.splice(0));
    let targets=r.field(r.q);
    for(let i=0;i<3&&targets.length;i++){
      const pick=yield* r.pickUnits(r.p,'snipe',targets,false,{copyDamage:110,attacker:a});
      if(!pick)break;
      r.deal(a,pick.target,110);
      targets=targets.filter(u=>u!==pick.target);
    }
  }],
  'PBL/41': [function* (r,a,t,n){
    r.deal(a,t,n);
    const pick=yield* r.pickUnits(r.p,'spreadCounter',r.benched(r.q),false,{counterDamage:50});
    if(pick)r.placeCounters(pick.target,50);
  }],
  'POR/52': [null,function* (r,a,t,n){
    r.deal(a,t,n);a.damage+=70;r.inflict(t,'paralyzed');r.inflict(t,'poison');
  }],
  'DRI/78': [null,function* (r,a){
    r.discardAttached(a,a.energy.splice(0));
    const pick=yield* r.pickUnits(r.p,'snipe',r.benched(r.q).filter(u=>r.cardOf(u).ruleBox&&(r.cardOf(u).prizeValue??1)>=2),false,{copyDamage:210,attacker:a});
    if(pick)r.deal(a,pick.target,210);
  }],
  'TEF/113': [null, recoil(10)],
  'CRI/61': [function* (r, a, t, n) {
    r.deal(a, t, n);
    if (t.damage < r.cardOf(t).hp) {
      const pick = yield* r.pickUnits(r.q, 'forcedSwitch', r.benched(r.q));
      if (pick) r.switch(r.q, pick.target);
    }
  }, function* (r, a, t, n) {
    const eligible = a.energy.filter(id => r.providesEnergy(a, id, 'M'));
    const use = yield* r.choose(r.p, 'metalHammer', [{ kind: 'confirm' }], { optional: true });
    if (use) for (let i = 0; i < Math.min(3, eligible.length); i++) {
      const pick = yield* r.choose(r.p, 'discardAttached', a.energy.flatMap((card,index) => r.providesEnergy(a,card,'M') ? [{kind:'card',card,index,zone:'attached'}] : []));
      r.discardAttached(a,[r.remove(a.energy,pick.index)]);
    }
    r.deal(a,t,n+(use?150:0));
  }],
  'PBL/46': [function* (r) { yield* searchBench(r,r.basic,2); }],
  'PBL/65': [function* (r,a,t,n) {
    r.deal(a,t,n);
    const milled=r.takeDeckCards(r.q,2);
    yield* r.reveal(r.q,milled,{zone:'deck',destinations:milled.map(()=> 'discard'),label:'mill'});
    r.q.discard.push(...milled);
  }, function* (r,a,t,n) {
    r.deal(a,t,n+(r.energyCount(a,'*')>=5?130:0));
  }],
  'BLK/67': [function* (r,a,t,n) {
    r.deal(a,t,n);
    r.affect(a,'attackDamageTaken',{amount:-30});
  }],
  'MEG/76': [function* (r,a,t,n){r.deal(a,t,n);r.affect(a,'attackLock',{turn:r.state.turn+2,attackIndex:0});}],
  'MEG/77': [function* (r,a,t,n){
    r.deal(a,t,n);
    for(let i=0;i<3&&r.benched(r.p).length;i++){
      const pick=yield* r.pickCards(r.p,'recoverEnergy','discard',id=>r.basicEnergy(id)&&r.cards[id].type==='Fighting',true);
      if(!pick)break;
      const {target}=yield* r.pickUnits(r.p,'accelerate',r.benched(r.p));
      r.attach(target,r.remove(r.p.discard,pick.index),'discard');
    }
  },function* (r,a,t,n){r.deal(a,t,n);r.affect(a,'attackLock',{turn:r.state.turn+2,attackIndex:1});}],
  'TWM/112': [function* (r,a,t,n){r.deal(a,t,n,{ignoreWeakness:true,ignoreResistance:true,ignoreTargetEffects:true});}],
  'ASC/155': [function* (r,a,t,n){r.deal(a,t,n,{ignoreTargetEffects:true});},function* (r,a,t,n){r.deal(a,t,n);r.affect(a,'attackLock',{turn:r.state.turn+2});}],
  'SFA/39': [function* (r,a,t){r.deal(a,t,60*(r.state.setup.prizeCount-r.q.prizes.length));}],
  'JTG/98': [function* (r,a,t){
    const options=r.benched(r.p).filter(u=>r.cardOf(u).species.startsWith("N's ")&&u.stack.at(-1)!=='JTG/98').flatMap(u=>r.cardOf(u).attacks.map((attack,attackIndex)=>({kind:'attackChoice',target:u,attack,attackIndex})));
    const pick=yield* r.choose(r.p,'copyAttack',options,{force:true});
    if(!pick)return;
    const run=attacks[pick.target.stack.at(-1)]?.[pick.attackIndex];
    if(run)yield* run(r,a,t,pick.attack.damage);else r.deal(a,t,pick.attack.damage);
  }],
  'MEG/104': [function* (r,a,t,n){let bonus=0;while(r.coin())bonus+=50;r.deal(a,t,n+bonus);}],
  'TEF/25': [function* (r,a,t,n){r.deal(a,t,n);r.affect(a,'attackLock',{turn:r.state.turn+2});}],
  'SSP/56': [function* (r,a,t,n){
    r.deal(a,t,n);
    const pick=yield* r.choose(r.p,'returnEnergy',a.energy.map((card,index)=>({kind:'card',card,index,zone:'attached'})));
    if(pick)r.p.hand.push(r.remove(a.energy,pick.index));
  }],
  'TEF/123': [function* (r){r.discardHand(r.p);r.draw(r.p,6);},function* (r,a,t){
    let count=0;
    while(r.field(r.p).some(u=>u.energy.some(r.basicEnergy))){
      const from=yield* r.choose(r.p,'discardEnergyTarget',r.field(r.p).filter(u=>u.energy.some(r.basicEnergy)).map(target=>({kind:'target',target})),{optional:true,context:{bolt:true,count,attacker:a,target:t}});
      if(!from)break;
      const pick=yield* r.choose(r.p,'discardAttached',from.target.energy.flatMap((card,index)=>r.basicEnergy(card)?[{kind:'card',card,index,zone:'attached'}]:[]),{context:{bolt:true,from:from.target,attacker:a,target:t,count}});
      r.discardAttached(from.target,[r.remove(from.target.energy,pick.index)]);count++;
    }
    r.deal(a,t,count*70);
  }],
  'TWM/64': [function* (r,a,t,n){r.deal(a,t,n);r.affect(t,'retreatLock');},function* (r,a,t,n){
    r.deal(a,t,n);
    // Stellar Crown FAQ: do as much as possible, but at least one Energy
    // must be shuffled in. Count provided Energy, not cards.
    const count=Math.min(3,r.energyCount(a,'*'));
    if(!count||!r.benched(r.q).length)return;
    const use=yield* r.choose(r.p,'pumpBonus',[{kind:'confirm'}],{optional:true,context:{pump:true,attacker:a,energyCount:count}});
    if(!use)return;
    let payments=r.energyPayments(a,count);
    const selected=[];
    while(!payments.some(indices=>indices.length===selected.length)){
      // Keep indices stable and offer only cards that can complete a valid payment.
      const available=[...new Set(payments.flat().filter(i=>!selected.includes(i)))];
      const pick=yield* r.choose(r.p,'returnEnergy',available.map(index=>({kind:'card',card:a.energy[index],index,zone:'attached',target:a})),{context:{pump:true,attacker:a,selected:[...selected]}});
      selected.push(pick.index);
      payments=payments.filter(indices=>indices.includes(pick.index));
    }
    const pick=yield* r.pickUnits(r.p,'snipe',r.benched(r.q),false,{copyDamage:120,attacker:a});
    // Both damage calculations precede detachment (Double Turbo Energy still reduces both).
    r.deal(a,pick.target,120);
    for(const index of selected.sort((x,y)=>y-x))r.p.deck.push(r.remove(a.energy,index));
    r.shuffle(r.p.deck);
  }],
  'TEF/128': [null,function* (r,attacker,target,n){
    r.deal(attacker,target,n);
    if(r.coin())r.affect(attacker,'attackProtection');
  }],
  'JTG/120': [function* (r) {
    const pick = yield* r.pickUnits(r.p, 'switch', r.benched(r.p));
    if (pick) r.switch(r.p, pick.target);
  }],
  'JTG/121': [function* (r, attacker, target) {
    r.deal(attacker, target, 60 * r.field(r.q).filter(u => r.cardOf(u).prizeValue >= 2 && r.cardOf(u).ruleBox).length);
  }, function* (r, attacker, target, n) {
    r.deal(attacker, target, n, { ignoreTargetEffects: true });
  }],
  'TWM/25': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n + 30 * (r.energyCount(attacker, '*') + r.energyCount(target, '*')));
  }],
  'SCR/14': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n + 30 * r.field(r.p).reduce((sum, u) => sum + r.energyCount(u, 'G'), 0));
  }],
  'TWM/17': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n + (r.coin() ? 20 : 0));
  }],
  'TWM/18': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n * r.benched(r.p).length);
  }],
  'MEG/9': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n);
    if (target.damage >= r.cardOf(target).hp) return;
    const pick = yield* r.pickUnits(r.q, 'forcedSwitch', r.benched(r.q));
    if (pick) r.switch(r.q, pick.target);
  }],
  'MEG/12': [function* (r) {
    yield* searchHand(r, id => (r.pokemon(id) && r.cards[id].type === 'Grass') || r.cards[id].kind === 'Stadium', 3);
  }],
  'JTG/56': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n + 20 * (r.benched(r.p).length + r.benched(r.q).length));
  }],
  'SSP/76': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n);
    r.affect(attacker, 'attackLock', { turn: r.state.turn + 2 });
  }],
  'ASC/16': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n);
    r.affect(r.q, 'itemLock');
  }],
  'TWM/95': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n);
    r.inflict(target, 'confused');
  }],
  'ASC/99': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n);
    r.inflict(target, 'confused');
  }],
  'POR/62': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n);
    r.returnUnit(r.p, attacker, 'hand');
  }],
  'ASC/160': [null, function* (r, attacker, target, n) {
    r.deal(attacker, target, n);
    for (let i = 0; i < 6 && r.benched(r.q).length; i++) {
      const { target: selected } = yield* r.pickUnits(r.p, 'spreadCounter', r.benched(r.q),false,{phantomDive:true,remaining:6-i,batchKind:'phantomDive',batchStep:i,batchLimit:6});
      r.placeCounters(selected, 10);
    }
  }],
  'ASC/142': [function* (r, attacker) {
    const pick = yield* r.pickUnits(r.p, 'snipe', r.field(r.q));
    if (pick) r.deal(attacker, pick.target, 100);
  }],
  'BRS/24': [discardOneAttack],
  'BRS/25': [null, discardOneAttack],
  'BRS/26': [function* (r, attacker, target) {
    const top = r.p.deck.slice(0, 5);
    const destinations = top.map(id => r.energy(id) ? 'discard' : 'deck');
    yield* r.reveal(r.p, top, { destinations, label: 'top' });
    r.takeDeckCards(r.p, top.length);
    const energy = top.filter(r.energy);
    r.deal(attacker, target, 80 * energy.length);
    r.p.discard.push(...energy);
    r.p.deck.push(...top.filter(id => !r.energy(id)));
    if (top.length > energy.length) r.shuffle(r.p.deck);
  }, function* (r, attacker, target, n) {
    r.deal(attacker, target, n);
    r.discardAttached(attacker, attacker.energy.splice(0));
  }],
  'BRS/21': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n + (attacker.damage > 0 ? 70 : 0), { ignoreWeakness: true });
  }],
  'BRS/92': [function* (r) { yield* searchBench(r, r.basic, 1); }],
  'BRS/94': [function* (r, attacker) {
    const { target } = yield* r.pickUnits(r.p, 'snipe', r.field(r.q));
    r.deal(attacker, target, 30 * attacker.energy.filter(id => r.providesEnergy(attacker, id, 'D')).length);
  }],
  'BRS/90': [coinDamage],
  'BRS/116': [draw(2), function* (r, attacker, target, n) {
    r.deal(attacker, target, n);
    if (attacker.energy.some(r.basicEnergy) && r.benched(r.p).length) {
      const energies = attacker.energy.filter(r.basicEnergy);
      const pick = yield* r.pickUnits(r.p, 'accelerate', r.benched(r.p), false, { energies });
      const source = yield* r.choose(r.p, 'transferAttached',
        attacker.energy.flatMap((card, index) => r.basicEnergy(card) ? [{ kind: 'card', card, index, zone: 'attached' }] : []),
        { context: { target: pick.target } });
      r.attach(pick.target, r.remove(attacker.energy, source.index), attacker.id);
    }
  }],
  'BRS/121': [coinDamage],
  'BRS/8': [function* (r, attacker, target) {
    r.deal(attacker, target, 50 * r.field(r.p).filter(unit => r.cardOf(unit).stage > 0).length);
  }],
  'BRS/11': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n + (attacker.evolvedTurn === r.state.turn ? 90 : 0));
  }],
  'BRS/79': [function* (r, attacker, target, n) {
    const fighting = id => r.providesEnergy(attacker, id, 'F');
    const discarded = attacker.energy.filter(fighting);
    r.deal(attacker, target, n + 60 * discarded.length);
    r.discardAttached(attacker, discarded);
    attacker.energy = attacker.energy.filter(id => !fighting(id));
  }],
  'BRS/110': [function* (r, attacker) {
    if (r.coin()) {
      const pick = yield* r.pickCards(r.p, 'searchEvolution', 'deck', id => r.fullName(id) === 'Haxorus', true);
      if (pick) yield* r.evolve(attacker, r.remove(r.p.deck, pick.index));
      r.shuffle(r.p.deck);
    }
  }],
  'BRS/112': [null, recoil(30)],
  'BRS/127': [function* (r) {
    if (!r.p.discard.some(r.basicEnergy)) return;
    const energies = r.p.discard.filter(r.basicEnergy);
    const pick = yield* r.pickUnits(r.p, 'accelerate', r.benched(r.p), true, { energies });
    if (!pick) return;
    yield* take(r, 'discard', 'recoverEnergy', r.basicEnergy, 2, id => r.attach(pick.target, id, 'discard'),
      { optional: true, context: { target: pick.target } });
  }, function* (r, attacker, target, n) {
    r.deal(attacker, target, n + (r.cardOf(target).stage ? 30 : 0));
  }],
  'DLR/2': [function* (r) { yield* searchBench(r, id => r.fullName(id) === 'Surskit', 2); }],
  'DLR/3': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n);
    r.affect(target, 'attackLock');
  }, bugOut],
  'DLR/6': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n);
    r.returnUnit(r.p, attacker, 'hand');
  }, bugOut],
  'DLR/58': [function* (r, attacker, target) { r.inflict(target, 'poison'); }, bugOut],
  'PBL/9': [function* (r) {
    yield* r.reveal(r.q, r.q.deck.slice(0, 1), { destinations: ['discard'], label: 'mill' });
    r.q.discard.push(...r.takeDeckCards(r.q, 1));
  }, bugOut],
  '30C/110': [function* (r, attacker, target) {
    r.affect(target, 'attackDamageTaken', { turn: r.state.turn + 2, amount: 30 });
  }],
  'ASC/153': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n + (attacker.movedTurn === r.state.turn ? 90 : 0));
  }],
  'MEG/73': [recoil(70)],
  'MEG/75': [function* (r, attacker, target, n) {
    if (r.benched(r.p).some(u => r.cardOf(u).species === 'Lunatone')) r.deal(attacker, target, n, { ignoreWeakness: true, ignoreResistance: true });
  }],
  'SSP/143': [recoil(10)],
  'MEG/54': [function* (r, attacker, target, n) {
    r.deal(attacker, target, n);
    const pick = yield* r.pickUnits(r.p, 'switch', r.benched(r.p));
    if (pick) r.switch(r.p, pick.target);
  }],
  'MEG/56': [function* (r, attacker, target) { r.placeCounters(target, 20 * r.p.hand.length); }],
  'SFA/22': [function* (r) {
    if (!r.coin()) return;
    const pick = yield* r.pickUnits(r.p, 'returnBench', r.benched(r.q));
    if (pick) {
      r.returnUnit(r.q, pick.target, 'deck');
      r.shuffle(r.q.deck);
    }
  }, function* (r, attacker, target, n) {
    r.deal(attacker, target, n);
    r.inflict(target, 'confused');
  }],
  'TWM/38': [function* (r, attacker, target) {
    r.deal(attacker, target, 30 * r.q.hand.length);
  }],
};

attacks['TWM/130'] = attacks['ASC/160'];
