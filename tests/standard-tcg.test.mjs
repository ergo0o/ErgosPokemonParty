import test from 'node:test';
import assert from 'node:assert/strict';
import { STANDARD_TCG_DECKS } from '../site/src/standard-tcg-decks.js';
import { MINI_DECK_CARDS as cards } from '../site/src/mini-tcg-catalog.js';
import { trainers, attacks } from '../site/src/mini-tcg-match-effects.js';
import { createMiniTcgMatch, basic, field, energyUnits, missingEnergy, attackDamage } from '../site/src/mini-tcg-match.js';

const expand = d => Object.entries(d.cards).flatMap(([id,n])=>Array(n).fill(id));
function random(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function inventory(p){return [...p.deck,...p.hand,...p.discard,...p.prizes,...field(p).flatMap(u=>[...u.stack,...u.energy,...(u.tool?[u.tool]:[])])];}
test('all original Standard decks resolve to 60 cards and trainer handlers',()=>{
  assert.equal(STANDARD_TCG_DECKS.length,10);
  assert.equal(new Set(STANDARD_TCG_DECKS.flatMap(d=>Object.keys(d.cards))).size,150);
  for(const d of STANDARD_TCG_DECKS){
    const ids=expand(d);assert.equal(ids.length,60,d.id);assert.ok(ids.some(basic),d.id);
    for(const id of ids){assert.ok(cards[id],id);if(['Item','Supporter'].includes(cards[id].kind))assert.ok(trainers[cards[id].rule],id);}
  }
});
for(let i=0;i<STANDARD_TCG_DECKS.length;i++)for(let j=i;j<STANDARD_TCG_DECKS.length;j++){
  const ds=[STANDARD_TCG_DECKS[i],STANDARD_TCG_DECKS[j]];
  test('Standard opening: '+ds.map(d=>d.id).join(' vs '),()=>{
    const openingHands=ds.map(d=>{const ids=expand(d);const k=ids.findIndex(basic);return [ids.splice(k,1)[0],...ids.slice(0,6)];});
    const match=createMiniTcgMatch(ds.map(d=>d.id),{format:'standard',random:random(i*STANDARD_TCG_DECKS.length+j+1),openingHands});
    for(let n=0;match.decision?.prompt!=='action'&&n<100;n++){
      assert.ok(match.decision,'opening ended prematurely');
      const opts=match.decision.options;
      const pass=opts.findIndex(x=>x.kind==='pass');
      match.dispatch(pass>=0?pass:0);
    }
    assert.equal(match.decision?.prompt,'action');
    for(const [k,p] of match.state.players.entries()){
      assert.equal(p.bench.length,5);assert.equal(p.prizes.length,6);assert.ok(basic(p.active.stack.at(-1)));
      assert.deepEqual(inventory(p).sort(),expand(ds[k]).sort());
    }
  });
}
test('Meganium doubles basic Grass energy without stacking',()=>{
 const a={owner:0,stack:['SCR/14'],energy:['MEE/9'],damage:0};
 const m={owner:0,stack:['MEG/10'],energy:[],damage:0};
 const state={players:[{active:a,bench:[m,m]},{active:null,bench:[]}]};
 assert.equal(energyUnits(a,'MEE/9',state),'GG');
 assert.equal(missingEnergy(a,'CC',state),0);
 state.players[0].bench=[];assert.equal(missingEnergy(a,'CC',state),1);
});
test('Tera bench protection does not block active damage',()=>{
 const a={owner:0,stack:['MEG/54'],energy:[],damage:0};
 const t={owner:1,stack:['ASC/160'],energy:[],damage:0};
 const state={turn:2,players:[{active:a,bench:[]},{active:null,bench:[t]}]};
 assert.equal(attackDamage(state,a,t,100).total,0);
 state.players[1].active=t;state.players[1].bench=[];
 assert.equal(attackDamage(state,a,t,100).total,100);
});

 // Exercise entire matches with a reproducible exploratory policy, not a competitive AI.
function exploratoryChoice(match,rng){
  const d=match.decision;
  if(d.prompt==='action'){
    const weights={bench:6,evolve:12,attach:10,attack:14,ability:5,play:5,tool:3,stadium:2,useStadium:2,retreat:1,end:2};
    const scores=d.options.map(a=>(weights[a.kind]??1)*rng());
    return scores.indexOf(Math.max(...scores));
  }
  return Math.floor(rng()*d.options.length);
}
for(let i=0;i<STANDARD_TCG_DECKS.length;i++)for(let j=i;j<STANDARD_TCG_DECKS.length;j++)for(const first of [0,1]){
  const ds=[STANDARD_TCG_DECKS[i],STANDARD_TCG_DECKS[j]];
  test('Standard full game: '+ds.map(d=>d.id).join(' vs ')+' first='+first,()=>{
    const seed=1000+i*STANDARD_TCG_DECKS.length*2+j*2+first;
    const rng=random(seed+5000);
    const match=createMiniTcgMatch(ds.map(d=>d.id),{format:'standard',first,random:random(seed)});
    let steps=0;
    while(match.decision&&steps++<4000){
      const d=match.decision;
      assert.ok(d.options.length,'empty decision '+d.prompt);
      match.dispatch(exploratoryChoice(match,rng));
      if(match.decision?.prompt==='action'||!match.decision){
        for(const [k,p] of match.state.players.entries()){
          const actual=inventory(p);
          if(match.state.stadium?.owner===k)actual.push(match.state.stadium.id);
          assert.deepEqual(actual.sort(),expand(ds[k]).sort(),'card conservation at turn '+match.state.turn);
          assert.ok(p.bench.length===5||p.bench.length===8);
        }
      }
    }
    assert.ok(match.state.result,'match failed to finish in 4000 decisions');
  });
}

import { chooseMiniTcgAction } from '../site/src/mini-tcg-opponent.js';
for(let i=0;i<STANDARD_TCG_DECKS.length;i++)for(let j=i;j<STANDARD_TCG_DECKS.length;j++)for(const first of [0,1]){
  const ds=[STANDARD_TCG_DECKS[i],STANDARD_TCG_DECKS[j]];
  test('Standard AI game: '+ds.map(d=>d.id).join(' vs ')+' first='+first,()=>{
    const seed=2000+i*STANDARD_TCG_DECKS.length*2+j*2+first;
    const match=createMiniTcgMatch(ds.map(d=>d.id),{format:'standard',first,random:random(seed)});
    let steps=0;
    const recent=[];
    while(match.decision&&steps++<4000){
      const d=match.decision;
      assert.ok(d.options.length,'empty decision '+d.prompt);
      const index=chooseMiniTcgAction(match.state,d,'pro');
      assert.ok(Number.isInteger(index)&&d.options[index],'invalid AI decision');
      recent.push({turn:match.state.turn,prompt:d.prompt,kind:d.options[index].kind,card:d.options[index].card});
      if(recent.length>10)recent.shift();
      try{match.dispatch(index);}catch(e){throw new Error(JSON.stringify(recent),{cause:e});}
      if(match.decision?.prompt==='action'||!match.decision){
        for(const [k,p] of match.state.players.entries()){
          const actual=inventory(p);
          if(match.state.stadium?.owner===k)actual.push(match.state.stadium.id);
          assert.deepEqual(actual.sort(),expand(ds[k]).sort(),'card conservation at turn '+match.state.turn);
          assert.ok(p.bench.length===5||p.bench.length===8);
        }
      }
    }
    assert.ok(match.state.result,'AI game did not finish: '+JSON.stringify(recent));
  });
}

 // Focused policy tests: synthetic public boards isolate target choice.
function slowkingPolicyBoard(){
 const unit=(owner,id,damage=0,energy=[])=>({owner,stack:[id],damage,energy,tool:null});
 const a=unit(0,'SCR/58',0,['MEE/13','MEE/13']);
 const target=unit(1,'MEG/56');
 const p={index:0,deckId:'slowking',active:a,bench:[],hand:[],deck:[],discard:[],prizes:['x'],knownTop:[]};
 const q={index:1,deckId:'alakazam-clefairy',active:target,bench:[],hand:[],deck:[],discard:[],prizes:['x','y']};
 return {state:{format:'standard',turn:4,players:[p,q]},p,q,unit};
}
test('Slowking counters avoid effect-protected targets',()=>{
 const {state,q,unit}=slowkingPolicyBoard();
 const protectedUnit=unit(1,'MEG/54',cards['MEG/54'].hp-10,['TEF/161']);
 const open=unit(1,'MEG/56');
 q.bench=[protectedUnit,open];
 const options=[{target:protectedUnit},{target:open}];
 assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'spreadCounter',context:{counterDamage:50},options},'pro'),1);
});
test('Slowking counters take the final prize over nonlethal damage',()=>{
 const {state,q,unit}=slowkingPolicyBoard();
 const open=unit(1,'MEG/56');
 const knockout=unit(1,'MEG/54',cards['MEG/54'].hp-10);
 q.bench=[open,knockout];
 assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'spreadCounter',context:{counterDamage:50},options:[{target:open},{target:knockout}]},'pro'),1);
});

test('Slowking copies Kyurem for a multi-prize win rather than single damage',()=>{
 const {state,p,q,unit}=slowkingPolicyBoard();
 p.prizes=['x','y'];
 q.active=unit(1,'MEG/56');
 q.bench=[unit(1,'MEG/54'),unit(1,'MEG/54')];
 const options=[{card:'PBL/41',attackIndex:0},{card:'SFA/47',attackIndex:0}];
 assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'copyAttack',options},'pro'),1);
});
test('Slowking copied bench attack avoids Tera damage immunity',()=>{
 const {state,p,q,unit}=slowkingPolicyBoard();
 const protectedUnit=unit(1,'ASC/160',cards['ASC/160'].hp-10);
 const open=unit(1,'MEG/56');
 q.bench=[protectedUnit,open];
 const options=[{target:protectedUnit},{target:open}];
 assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'snipe',context:{copyDamage:110,attacker:p.active},options},'pro'),1);
});

test('Slowking Academy selects a winning copy template over ordinary damage',()=>{
 const {state,p,q,unit}=slowkingPolicyBoard();
 p.prizes=['x','y'];
 p.hand=['PBL/41','SFA/47'];
 q.bench=[unit(1,'MEG/54'),unit(1,'MEG/54')];
 state.stadium={id:'SFA/54',owner:0};
 const options=p.hand.map(card=>({card}));
 assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'topDeck',options},'pro'),1);
});
test('Slowking Academy does not replace a prepared winning Kyurem attack',()=>{
 const {state,p,q,unit}=slowkingPolicyBoard();
 p.prizes=['x','y'];
 p.hand=['PBL/41'];
 p.knownTop=['SFA/47'];
 q.bench=[unit(1,'MEG/54'),unit(1,'MEG/54')];
 state.stadium={id:'SFA/54',owner:0};
 const options=[{kind:'useStadium',card:'SFA/54'},{kind:'attack',card:'SCR/58',attackIndex:0,attack:cards['SCR/58'].attacks[0]}];
 assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},'pro'),1);
});

test('Slowking charges a reserve instead of overcharging its ready active attacker',()=>{
 const {state,p,q,unit}=slowkingPolicyBoard();
 const reserve=unit(0,'SCR/58',0,['MEE/13']);
 p.bench=[reserve];
 p.hand=['MEE/13'];
 q.hand=Array(8).fill('MEE/13');
 q.active.energy=['MEE/13'];
 const options=[{kind:'attach',card:'MEE/13',target:p.active},{kind:'attach',card:'MEE/13',target:reserve}];
 assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},'pro'),1);
});

test('Slowking searches its missing evolution before a copy template',()=>{
 const {state,p,q,unit}=slowkingPolicyBoard();
 p.active=unit(0,'SCR/57',0,['MEE/13']);
 p.hand=[];
 const options=[{card:'SFA/47'},{card:'SCR/58'}];
 assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'searchHand',options},'pro'),1);
});
test('Slowking prioritizes Powerglass on its main attacker over a support Pokemon',()=>{
 const {state,p,q,unit}=slowkingPolicyBoard();
 const support=unit(0,'MEG/104');
 p.bench=[support];
 p.hand=['SFA/63'];
 const options=[{kind:'tool',card:'SFA/63',target:support},{kind:'tool',card:'SFA/63',target:p.active}];
 assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},'pro'),1);
});
test('Slowking prefers a legal attack to passing with an unconfused attacker',()=>{
 const {state,p,q}=slowkingPolicyBoard();
 const options=[{kind:'end'},{kind:'attack',card:'SCR/58',attackIndex:0,attack:cards['SCR/58'].attacks[0]}];
 assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},'pro'),1);
});

for(const count of [0,1,2,3,4]){
 test('Metallic Hammer boost with '+count+' Metal energy discards up to three',()=>{
  const a={energy:['MEE/13',...Array(count).fill('metal')]},t={damage:0};
  const discarded=[];
  const r={
   providesEnergy:(_u,id,type)=>id==='metal'&&type==='M',
   choose:function*(_p,prompt,options){assert.ok(options.length);return options[0];},
   remove:(arr,i)=>arr.splice(i,1)[0],
   discardAttached:(_u,ids)=>discarded.push(...ids),
   deal:(_a,target,n)=>{target.damage+=n;}
  };
  for(const _ of attacks['CRI/61'][1](r,a,t,150)){}
  assert.equal(t.damage,300);
  assert.equal(discarded.length,Math.min(count,3));
  assert.ok(a.energy.includes('MEE/13'));
 });
}
test('Metallic Hammer may decline boost and preserve Metal energy',()=>{
 const a={energy:['metal']},t={damage:0};
 const r={providesEnergy:()=>true,choose:function*(){return null;},deal:(_a,target,n)=>{target.damage+=n;}};
 for(const _ of attacks['CRI/61'][1](r,a,t,150)){}
 assert.equal(t.damage,150);
 assert.deepEqual(a.energy,['metal']);
});
test('Slowking chooses boosted Metallic Hammer without Metal energy',()=>{
 const {state,p,q,unit}=slowkingPolicyBoard();
 q.active=unit(1,'MEG/104');
 const options=[{kind:'pass'},{kind:'confirm'}];
 assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'metalHammer',options},'pro'),1);
});

for(const [deck,id] of [['slowking','SCR/58'],['basic-box','MEG/104'],['ns-zoroark','JTG/98']]){
 test(deck+' avoids a hand reset that consumes the entire remaining deck',()=>{
  const {state,p,q,unit}=slowkingPolicyBoard();
  p.deckId=deck;p.active=unit(0,id);p.prizes=['x','y'];p.bench=[null,null,null,null,null];
  q.hand=Array(8).fill('MEE/13');
  const trainer=Object.keys(cards).find(id=>cards[id].rule==='Judge');
  p.hand=[trainer,'MEE/13'];p.deck=Array(3).fill('MEE/13');
  const options=[{kind:'play',card:trainer},{kind:'end'}];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},'pro'),1);
 });
}

test('Basic Box gust recognizes a knockout on a Tera Pokemon moved to Active',()=>{
 const {state,p,q,unit}=slowkingPolicyBoard();
 p.deckId='basic-box';p.active=unit(0,'TWM/25',0,['MEE/9','MEE/9','MEE/9']);
 p.prizes=['x','y'];p.bench=[null,null,null,null,null];
 q.deckId='dragapult-hammers';q.active=unit(1,'ASC/160');
 const ordinary=unit(1,'ASC/158',cards['ASC/158'].hp-10);
 const tera=unit(1,'ASC/160',cards['ASC/160'].hp-10);
 q.bench=[ordinary,tera,null,null,null];
 assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'gust',options:[{target:ordinary},{target:tera}]},'pro'),1);
});
