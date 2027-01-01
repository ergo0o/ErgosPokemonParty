import { historicalDecisionScore } from './historical-opponent.js';
import { HISTORICAL_TRAINING_DECKS } from './historical-training.js';
import { STANDARD_TCG_DECKS } from './standard-tcg-decks.js';
import { MINI_DECK_CARDS, MINI_DECKS } from './mini-tcg-catalog.js';
import { HISTORICAL_ENGINE_CARDS } from './bst-paf-engine-cards.js';
const cards={...MINI_DECK_CARDS,...HISTORICAL_ENGINE_CARDS};
import { active, basic, basicEnergy, benched, cardOf, damageAmount, energy, field, energyUnits, missingEnergy, pokemon, providesMiniEnergy, remainingHp, retreatCost, retreatPayments, miniRetreatLocked, hideSneakProtected, hideSneakCount } from './mini-tcg-match.js';

import { hasMiniTurnEffect, miniAttackLocked } from './mini-tcg-turn-effects.js';

const deckCards = Object.fromEntries([...MINI_DECKS,...STANDARD_TCG_DECKS,...HISTORICAL_TRAINING_DECKS].map(deck => [deck.id, Object.keys(deck.cards)]));
const signature = {
  'dragapult-hammers':['ASC/160','ASC/159','ASC/158','ASC/99','ASC/16'],
  'crustle':['DRI/12','DRI/11','MEG/104','DLR/80'],
  'dragapult-blaziken':['TWM/130','TWM/129','TWM/128','JTG/24','DRI/40','DRI/41','PR-SV/149'],
  'alakazam-clefairy':['MEG/56','MEG/55','MEG/54','TEF/129','JTG/56'],
  'basic-box':['MEG/104','POR/62','TWM/25','TEF/123','JTG/56'],
  'ghost-arsenal':['PBL/39','PBL/33','PBL/34','PBL/5','PBL/6','PBL/35'],
  'tera-box':['SCR/114','SCR/115','SCR/118','JTG/56','TWM/25'],
  'slowking':['SCR/58','SCR/57','MEG/104','30C/66'],
  'mega-excadrill':['PBL/65','PBL/46','TEF/114','TEF/113','BLK/67'],
  'ns-zoroark':['JTG/98','JTG/97','ASC/155','SFA/39'],
  'hydrapple':['SCR/14','TWM/25','MEG/10','MEG/9','TWM/17','TWM/18'],
  'mega-lucario':['MEG/77','MEG/76','MEG/75','MEG/74','MEG/73','MEG/72'],
  fire: ['BRS/21', 'BRS/26', 'BRS/24', 'BRS/25'],
  darkness: ['BRS/94', 'BRS/92', 'BRS/93', 'BRS/91', 'BRS/90'],
  grass: ['BRS/8', 'BRS/6', 'BRS/7', 'BRS/121', 'BRS/120'],
  lucario: ['BRS/110', 'BRS/112', 'BRS/79', 'BRS/78'],
  'bug-out': ['DLR/3', 'DLR/2', 'DLR/28', 'DLR/27'],
  dragon: ['DLR/75', '30C/110', '30C/111', 'ASC/153'],
  solrock: ['MEG/75', 'MEG/74', 'MEG/73', 'MEG/72'],
  psychic: ['MEG/56', 'MEG/54', 'MEG/55', 'SSP/143', 'SFA/22'],
};
const cannotUseFirstMove = new Set(['BRS/92:0', 'DLR/2:0', 'BRS/127:0', 'DLR/58:0', 'PBL/9:0', '30C/110:0', 'SFA/22:0']);
const cone = (player, species) => field(player).some(u => cardOf(u).species === species);
const candidateId = unit => unit.stack.at(-1);

const bugAttackers = new Set(['DLR/3', 'DLR/6', 'DLR/58', 'PBL/9']);
const bugReserves = new Set(['DLR/58', 'PBL/9']);
const deckLists = Object.fromEntries([...MINI_DECKS,...STANDARD_TCG_DECKS,...HISTORICAL_TRAINING_DECKS].map(({ id, cards }) => [id, cards]));

function estimatedDeckHits(player, size, matches, fromBottom = false) {
  const known = player.knownBottom ?? [];
  const knownInWindow = fromBottom ? known.slice(-size) : known.slice(0, Math.max(0, size - (player.deck.length - known.length)));
  const visible = [...player.hand, ...player.discard, ...known,
    ...field(player).flatMap(unit => [...unit.stack, ...unit.energy])];
  const copies = Object.entries(deckLists[player.deckId] ?? {}).reduce((n, [id, count]) => n + (matches(id) ? count : 0), 0);
  const unknown = player.deck.length - known.length + player.prizes.length;
  const available = Math.max(0, copies - visible.filter(matches).length);
  return knownInWindow.filter(matches).length + (size - knownInWindow.length) * (unknown ? Math.min(1, available / unknown) : 0);
}

// Matchup forecasts use only decklist and public zones, never hidden opponent cards.
export function remainingPublicCopies(state,p,id){
  const visible=p.discard.filter(x=>x===id).length+field(p).reduce((n,u)=>n+u.stack.filter(x=>x===id).length+u.energy.filter(x=>x===id).length+Number(u.tool===id),0)+Number(state.stadium?.owner===p.index&&state.stadium.id===id);
  return Math.max(0,(deckLists[p.deckId]?.[id]??0)-visible);
}
function matchupHas(state,p,predicate){
  return Object.keys(deckLists[p.deckId]??{}).some(id=>predicate(cards[id],id)&&remainingPublicCopies(state,p,id)>0);
}
export function nextTurnDragapult(state,q){
  if(!['dragapult-hammers','dragapult-blaziken'].includes(q.deckId))return false;
  const canCandy=matchupHas(state,q,c=>c?.rule==='Rare Candy');
  const canEvolve=remainingPublicCopies(state,q,q.deckId==='dragapult-blaziken'?'TWM/130':'ASC/160')>0;
  return field(q).some(u=>{
    const id=candidateId(u);
    if(!['ASC/160','TWM/130'].includes(id)&&!(canEvolve&&(['ASC/159','TWM/129'].includes(id)||(['ASC/158','TWM/128'].includes(id)&&canCandy))))return false;
    // One manual attachment, or Crispin if still available and both types missing.
    const gap=missingEnergy(u,'RP',state);
    return gap<=1||(gap===2&&matchupHas(state,q,c=>c?.rule==='Crispin'));
  });
}
function engineDenialValue(state,q,u){
  const id=candidateId(u),others=field(q).filter(v=>v!==u);
  const count=ids=>others.filter(v=>ids.includes(candidateId(v))).length;
  switch(q.deckId){
    case 'mega-excadrill':
      if(id==='TEF/114')return count(['TEF/114'])?95:180;
      if(id==='TEF/113')return count(['TEF/114','TEF/113'])?40:115;
      break;
    case 'dragapult-hammers':
      if(id==='ASC/159')return count(['ASC/159'])?80:145;
      if(id==='ASC/158')return count(['ASC/158','ASC/159','ASC/160'])?40:110;
      break;
    case 'hydrapple':
      if(id==='MEG/10')return count(['MEG/10'])?95:220;
      if(['ASC/8','MEG/9'].includes(id))return count(['MEG/10','ASC/8','MEG/9'])?35:135;
      if(id==='SCR/14')return count(['SCR/14'])?65:140;
      break;
    case 'ns-zoroark':
      if(id==='ASC/155')return count(['ASC/155'])?35:170;
      if(id==='JTG/98')return count(['JTG/98'])?65:150;
      break;
    case 'alakazam-clefairy':
      if(id==='TEF/129')return count(['TEF/129'])?70:130;
      if(id==='MEG/55')return count(['MEG/55','MEG/56'])?45:120;
      break;
    case 'basic-box':
      if(id==='SSP/76')return count(['SSP/76'])?20:125;
      if(id==='TWM/25')return count(['TWM/25'])?45:120;
      break;
    case 'slowking':
      if(id==='SCR/58')return count(['SCR/58'])?65:145;
      break;
    case 'mega-lucario':
      if(id==='MEG/74'||id==='MEG/75')return count([id])?30:135;
      if(id==='MEG/76')return count(['MEG/76','MEG/77'])?40:115;
      break;
  }
  return 0;
}
function guaranteedAttackDamage(state,p,q,u){
 if(!u||u.asleep||u.paralyzed||u.confused||!q.active)return 0;
 return Math.max(0,...cardOf(u).attacks.map((a,i)=>{
   if(missingEnergy(u,a.cost,state)||miniAttackLocked(u,i,state.turn))return 0;
   if(candidateId(u)==='SCR/58'&&i===0)return 0;
   return attackValue(state,p,u,a,i,q,true);
 }));
}
function prizeRouteValue(p,q,target){
 const left=p.prizes.length,prize=cardOf(target).prizeValue??1;
 if(prize>=left)return 10000;
 const available=field(q).filter(u=>u!==target).map(u=>cardOf(u).prizeValue??1);
 const reachable=new Set([0]);
 for(const n of available)for(const k of [...reachable])reachable.add(k+n);
 const need=left-prize;
 return reachable.has(need)?45:available.some(n=>n>=need)?25:0;
}
// Evaluate a public-board retreat-lock opportunity independently of raw damage.
function wellspringTrapValue(state,p,q,target){
  if(p.deckId!=='basic-box'||!p.active||candidateId(p.active)!=='TWM/64'||!target||missingEnergy(p.active,'C',state))return 0;
  if(p.active.asleep||p.active.paralyzed||p.active.confused||miniAttackLocked(p.active,0,state.turn))return 0;
  if(hasMiniTurnEffect(target,'attackProtection',state.turn)||target.energy.includes('TEF/161')||(cardOf(target).type==='Fighting'&&target.energy.includes('POR/87')))return 0;
  if(matchupHas(state,q,c=>['Switch','Switch Cart','Escape Rope','Wally\'s Compassion'].includes(c?.rule)))return 0;
  if(field(q).some(u=>candidateId(u)==='SFA/39'))return 0;
  const evolution=nextStage(q,target);
  if(evolution&&remainingPublicCopies(state,q,evolution)>0)return 0;
  if(cardOf(target).stage===0&&matchupHas(state,q,c=>c?.rule==='Rare Candy')&&evolution)return 0;
  const threat=activePublicThreat(state,{...q,active:target},p.active);
  if(threat>=60||threat>=remainingHp(state,p.active))return 0;
  if(remainingHp(state,target)<=damageAmount(state,p.active,target,20))return 0;
  const benchThreat=benched(q).some(u=>u!==target&&u.energy.length>=2);
  return Math.min(230,90+(benchThreat?60:0)+cardOf(target).retreat*15+(threat===0?25:0));
}
function boxAttackPrizes(state,u){
  return Math.max(0,(cardOf(u).prizeValue??1)-Number(candidateId(u)==='JTG/56'&&u.tool==='JTG/151'&&state.stadium?.id!=='TWM/153')-Number(u.energy.includes('TWM/167')&&!state.players[u.owner]?.legacyEnergyUsed));
}
// Prefer reachable prize routes over merely high printed prize values.
function boxPrizeRoute(state,p,q,target){
  const gained=boxAttackPrizes(state,target),left=p.prizes.length-gained;
  if(left<=0)return 10000;
  const attackers=field(p).filter(u=>!u.asleep&&!u.paralyzed&&!u.confused);
  const remaining=field(q).filter(u=>u!==target);
  const routes=remaining.map(t=>{
    const enemy={...q,active:t};
    const power=Math.max(0,...attackers.map(u=>guaranteedAttackDamage(state,p,enemy,u)));
    return {prizes:boxAttackPrizes(state,t),ready:power>=remainingHp(state,t)};
  });
  const turns=new Map([[0,0]]);
  for(const route of routes)for(const [n,cost] of [...turns]){
    const next=Math.min(left,n+route.prizes);
    turns.set(next,Math.min(turns.get(next)??Infinity,cost+(route.ready?1:2)));
  }
  return turns.has(left)?Math.max(0,100-25*turns.get(left)):0;
}
// Evaluate the direct attack plus the best legal allocation of Phantom Dive
// counters, with attack-KO and counter-KO prizes distinguished.
function dragapultGustValue(state,p,q,target){
  const attacker=p.active;
  const projected={...q,active:target,bench:q.bench.map(u=>u===target?q.active:u)};
  const board={...state,players:state.players.map(v=>v.index===q.index?projected:v)};
  const hp=remainingHp(board,target);
  const power=guaranteedAttackDamage(board,p,projected,attacker);
  const direct=power>=hp?boxAttackPrizes(board,target):0;
  if(direct>=p.prizes.length)return 20000;
  const phantom=candidateId(attacker)==='ASC/160'&&!missingEnergy(attacker,'RP',board)&&!miniAttackLocked(attacker,1,board.turn)&&!attacker.confused&&!attacker.asleep&&!attacker.paralyzed;
  if(!phantom)return direct?250+direct*100+engineDenialValue(board,q,target)+prizeRouteValue(p,q,target):Math.min(power,hp)*.4;
  const spread=phantomCounterPlan(board,{...p,prizes:p.prizes.slice(direct)},projected,6);
  if(spread>=10000)return 20000;
  return Math.min(power,hp)*.55+direct*130+(direct?engineDenialValue(board,q,target):0)+spread*.7;
}
function excadrillGustValue(state,p,q,target){
 const enemy={...q,active:target,bench:q.bench.map(v=>v===target?q.active:v)};
 const board={...state,players:state.players.map(v=>v.index===q.index?enemy:v)};
 const hp=remainingHp(board,target);
 const raw=guaranteedAttackDamage(board,p,enemy,p.active);
 const prize=boxAttackPrizes(board,target);
 if(raw>=hp){
   if(prize>=p.prizes.length)return 10000;
   const denial=engineDenialValue(board,enemy,target);
   const threat=publicThreat(board,enemy,p.active);
   return 250+prize*100+denial+boxPrizeRoute(board,p,enemy,target)+Math.min(100,target.energy.length*25)+(threat>=remainingHp(board,p.active)?30:0);
 }
 return Math.min(raw,hp)*.4+engineDenialValue(board,enemy,target)*.2;
}
function zoroarkGustValue(state,p,q,target){
 const enemy={...q,active:target,bench:q.bench.map(v=>v===target?q.active:v)};
 const board={...state,players:state.players.map(v=>v.index===q.index?enemy:v)};
 const hp=remainingHp(board,target),raw=guaranteedAttackDamage(board,p,enemy,p.active);
 const prize=boxAttackPrizes(board,target);
 const denial=engineDenialValue(board,enemy,target);
 if(raw>=hp){
   if(prize>=p.prizes.length)return 10000;
   const grass=cardOf(target).type==='Grass'&&cardOf(p.active).weakness==='Grass';
   return 250+prize*100+denial+boxPrizeRoute(board,p,enemy,target)+Math.min(90,target.energy.length*25)+(grass?60:0);
 }
 return Math.min(raw,hp)*.4+denial*.2;
}
function lucarioGustValue(state,p,q,target){
 const enemy={...q,active:target,bench:q.bench.map(v=>v===target?q.active:v)};
 const board={...state,players:state.players.map(v=>v.index===q.index?enemy:v)};
 const hp=remainingHp(board,target),raw=guaranteedAttackDamage(board,p,enemy,p.active);
 const prize=boxAttackPrizes(board,target),denial=engineDenialValue(board,enemy,target);
 if(raw>=hp){
   if(prize>=p.prizes.length)return 10000;
   return 250+prize*100+denial+boxPrizeRoute(board,p,enemy,target)+Math.min(100,target.energy.length*25);
 }
 return Math.min(raw,hp)*.4+denial*.2;
}
function standardGustValue(state,p,q,u){
  if(!p.active||!q.active)return -30;
  const target=u??q.active;
  if(p.deckId==='dragapult-hammers')return dragapultGustValue(state,p,q,target);
  if(p.deckId==='hydrapple')return hydrappleGustValue(state,p,q,target);
  if(p.deckId==='mega-excadrill')return excadrillGustValue(state,p,q,target);
  if(p.deckId==='ns-zoroark')return zoroarkGustValue(state,p,q,target);
  if(p.deckId==='mega-lucario')return lucarioGustValue(state,p,q,target);
  if(p.deckId==='slowking'&&academyCopyReady(state,p)){
    // Project the actual active/bench swap: Flower Curtain works even while Shaymin is Active.
    const enemy=target===q.active?q:{...q,active:target,bench:q.bench.map(v=>v===target?q.active:v)};
    const board={...state,players:state.players.map(v=>v.index===q.index?enemy:v)};
    const prepared=slowkingPreparedValue(board,p,enemy,p.active);
    const shaymin=candidateId(target)==='DRI/10';
    const direct=damageAmount(board,p.active,target,110);
    const kyurem= p.knownTop?.[0]==='SFA/47'||(state.stadium?.id==='SFA/54'&&!state.usedStadium?.has('SFA/54')&&p.hand.includes('SFA/47'));
    const unlock=shaymin&&kyurem&&direct>=remainingHp(board,target)?90:0;
    return prepared>=10000?10000:prepared+unlock;
  }
  // Damage and retreat-lock evaluation must see the same projected board as the gust.
  const enemy=target===q.active?q:{...q,active:target,bench:q.bench.map(v=>v===target?q.active:v)};
  const board={...state,players:state.players.map(v=>v.index===q.index?enemy:v)};
  const hp=remainingHp(board,target),prizes=p.deckId==='basic-box'?boxAttackPrizes(board,target):(cardOf(target).prizeValue??1);
  const power=guaranteedAttackDamage(board,p,enemy,p.active);
  if(power>=hp)return 250+prizes*100+engineDenialValue(board,enemy,target)+(p.deckId==='basic-box'?boxPrizeRoute(board,p,enemy,target):prizeRouteValue(p,enemy,target));
  return Math.min(power,hp)*.4+engineDenialValue(board,enemy,target)*.2+wellspringTrapValue(board,p,enemy,target);
}
function matchupAttackerValue(state,p,q,u){
  if(!u||!q.active)return 0;
  const raw=guaranteedAttackDamage(state,p,q,u);
  const hp=remainingHp(state,q.active);
  const cid=candidateId(u),prize=cardOf(u).prizeValue??1;
  let value=raw>=hp?70+Math.max(0,3-prize)*35:0;
  if(raw>0&&cardOf(u).type===cardOf(q.active).weakness&&cid!=='MEG/56')value+=45;
  if(['JTG/56','SSP/76'].includes(cid)&&['dragapult-hammers','mega-lucario'].includes(q.deckId)&&raw>=hp)value+=75;
  if(cid==='MEG/56'&&q.deckId==='mega-lucario'&&raw>=hp)value+=50;
  if(cid==='TWM/112'&&q.deckId!=='alakazam-clefairy'&&cardOf(q.active).ability&&raw>0)value+=30;
  if(publicThreat(state,q,u)>=remainingHp(state,u)&&raw<hp)value-=45+25*(prize-1);
  return value;
}
export function matchupAdjustment(state,p,q,option,score){
  // Do not penalize mandatory setup or turn already committed to an attack.

  if(!q.active||!p.active)return 0;
  const itemThreat=field(q).some(u=>candidateId(u)==='ASC/16')||remainingPublicCopies(state,q,'ASC/16')>0;
  const phantom=nextTurnDragapult(state,q);
  const wellspring=field(q).some(u=>candidateId(u)==='TWM/64')||remainingPublicCopies(state,q,'TWM/64')>0;
  const gust=matchupHas(state,q,c=>c?.rule==="Boss's Orders"||c?.rule==='Counter Catcher')||field(q).some(u=>candidateId(u)==='MEG/72')&&remainingPublicCopies(state,q,'MEG/73')>0;
  const switchOut=matchupHas(state,p,c=>['Switch','Switch Cart','Escape Rope'].includes(c?.rule))||field(p).some(u=>candidateId(u)==='SFA/39');
  const reset=matchupHas(state,q,c=>['Judge','Special Red Card','Unfair Stamp'].includes(c?.rule));
  let delta=0;
  if(option.kind==='attach'&&option.target&&score>0){
    const u=option.target,charged={...u,energy:[...u.energy,option.card]};
    delta+=Math.max(-60,Math.min(150,matchupAttackerValue(state,p,q,charged)-matchupAttackerValue(state,p,q,u)));
  }
  if(option.kind==='retreat'&&option.target&&score>0){
    const before=matchupAttackerValue(state,p,q,p.active),after=matchupAttackerValue(state,p,q,option.target);
    delta+=Math.max(-100,Math.min(100,after-before));
  }
  if(option.kind==='play'&&cards[option.card]?.kind==='Item'&&itemThreat&&score>0){
    const rule=cards[option.card].rule;
    if(['Ultra Ball','Buddy-Buddy Poffin','Poké Pad','Fighting Gong','Bug Catching Set','Night Stretcher','N\'s PP Up'].includes(rule))delta+=phantom?35:95;
  }
  if(option.kind==='bench'&&score>0){
    const card=cards[option.card];
    const support=['POR/62','ASC/142','SSP/76','MEG/104'].includes(option.card);
    if(phantom&&card.hp<=60&&benched(p).length>=2)delta-=65;
    if(wellspring&&gust&&support&&card.retreat>=1&&!card.attacks.some(a=>a.cost.length<=1)&&benched(p).length>=2)delta-=switchOut?55:150;
    if(q.deckId==='slowking'&&remainingPublicCopies(state,q,'SFA/47')>0&&card.hp<=110&&benched(p).length>=2&&support)delta-=85;
  }
  if(option.kind==='stadium'&&option.card==='PFL/85'&&phantom)delta+=100;
  if(option.kind==='stadium'&&option.card==='DRI/180'&&field(q).some(u=>cardOf(u).type==='Colorless'&&cardOf(u).ability)&&!field(p).some(u=>cardOf(u).type==='Colorless'&&cardOf(u).ability))delta+=80;
  if(option.kind==='play'&&cards[option.card]?.rule==='Special Red Card'&&q.deckId==='alakazam-clefairy'&&q.hand.length>=6&&score>0)delta+=150;
  if(option.kind==='play'&&cards[option.card]?.rule==='Judge'&&q.deckId==='alakazam-clefairy'&&q.hand.length>=7&&score>0)delta+=100;
  if(option.kind==='play'&&cards[option.card]?.rule==='Switch'&&wellspring&&gust&&p.hand.filter(x=>cards[x]?.rule==='Switch').length===1&&score>0&&!p.active.asleep&&!p.active.paralyzed&&!hasMiniTurnEffect(p.active,'retreatLock',state.turn))delta-=80;
  if(option.kind==='play'&&score>0&&reset&&p.prizes.length<=3&&['Ultra Ball','Poké Pad','Buddy-Buddy Poffin','Fighting Gong','Bug Catching Set'].includes(cards[option.card]?.rule))delta+=35;
  if(option.kind==='stadium'&&option.card==='SSP/177'&&['hydrapple','dragapult-hammers','alakazam-clefairy'].includes(q.deckId)&&field(q).some(u=>cardOf(u).stage===2))delta+=75;
  return delta;
}
export function standardPublicThreat(state,opponent,target){
  const active=opponent.active;
  if(!active)return 0;
  let max=activePublicThreat(state,opponent,target);
  const canSwitch=matchupHas(state,opponent,c=>['Switch','Switch Cart','Escape Rope'].includes(c?.rule));
  const freePivot=field(opponent).some(u=>candidateId(u)==='SSP/76')&&cardOf(active).stage===0;
  const canRetreat=!active.asleep&&!active.paralyzed&&!hasMiniTurnEffect(active,'retreatLock',state.turn+1)&&(retreatCost(active,state)<=active.energy.length||freePivot);
  if(canSwitch||canRetreat)for(const u of benched(opponent)){
    const projected={...opponent,active:u,bench:opponent.bench.map(v=>v===u?active:v)};
    max=Math.max(max,activePublicThreat(state,projected,target));
  }
  return max;
}
function activePublicThreat(state,opponent,target){
  const source=opponent.active;
  if(!source||source.asleep||source.paralyzed)return 0;
  const board={...state,turn:state.turn+1,players:state.players.map(p=>p.index===target.owner?{...p,active:target}:p)};
  const candidates=[source];
  const id=candidateId(source);
  const remaining=id=>remainingPublicCopies(state,opponent,id)>0;
  for(const next of Object.keys(deckLists[opponent.deckId]??{})){
    const card=cards[next];
    if(!pokemon(next)||!remaining(next))continue;
    if(card.evolvesFrom===cardOf(source).species)candidates.push({...source,stack:[...source.stack,next]});
    else if(card.stage===2&&cardOf(source).stage===0&&matchupHas(state,opponent,c=>c?.rule==='Rare Candy')&&Object.keys(deckLists[opponent.deckId]??{}).some(mid=>pokemon(mid)&&cards[mid].evolvesFrom===cardOf(source).species&&card.evolvesFrom===cards[mid].species))candidates.push({...source,stack:[...source.stack,next]});
  }
  const available=Object.keys(deckLists[opponent.deckId]??{}).filter(e=>energy(e)&&remaining(e));
  let max=0;
  for(const candidate of candidates){
    const variants=[candidate,...available.map(e=>({...candidate,energy:[...candidate.energy,e]}))];
    if(matchupHas(state,opponent,c=>c?.rule==='Crispin'))for(const e of available)for(const f of available)if(cards[e].type!==cards[f].type&&basicEnergy(e)&&basicEnergy(f))variants.push({...candidate,energy:[...candidate.energy,e,f]});
    if(candidateId(candidate)==='JTG/98'&&remaining('JTG/153')&&opponent.discard.some(e=>basicEnergy(e)&&cards[e].type==='Darkness')&&candidate!==source)variants.push({...candidate,energy:[...candidate.energy,'MEE/15']});
    for(const u of variants){
      const cid=candidateId(u);
      for(const [i,attack] of cardOf(u).attacks.entries()){
        if(candidate===source&&miniAttackLocked(u,i,board.turn)||missingEnergy(u,attack.cost,board))continue;
        let raw=attack.damage,opts={};
        if(cid==='MEG/56'){max=Math.max(max,20*(opponent.hand.length+3));continue;}
        if(cid==='SCR/58'&&i===0){
          const possible=Object.keys(deckLists[opponent.deckId]??{}).filter(id=>pokemon(id)&&!cards[id].ruleBox&&id!=='SCR/58'&&remaining(id));
          if(!matchupHas(state,opponent,c=>c?.rule==='Ciphermaniac\'s Codebreaking'||c?.rule==='Academy at Night')&&state.stadium?.id!=='SFA/54')continue;
          raw=Math.max(0,...possible.flatMap(id=>cards[id].attacks.map(a=>id==='SFA/47'?110:id==='DRI/78'?0:a.damage)));
        }
        if(cid==='ASC/160'&&i===1)raw=200;
        if(cid==='MEG/75'){if(!benched(opponent).some(v=>candidateId(v)==='MEG/74'))continue;opts={ignoreWeakness:true,ignoreResistance:true};}
        if(cid==='TWM/112')opts={ignoreWeakness:true,ignoreResistance:true,ignoreTargetEffects:true};
        if(cid==='DRI/12')opts={ignoreTargetEffects:true};
        if(cid==='TWM/25')raw=30+30*(u.energy.flatMap(e=>[...energyUnits(u,e,board)]).length+target.energy.flatMap(e=>[...energyUnits(target,e,board)]).length);
        if(cid==='SCR/14')raw=30+30*(field(opponent).filter(v=>v!==source).reduce((n,v)=>n+v.energy.flatMap(e=>[...energyUnits(v,e,board)]).filter(x=>x==='G').length,0)+u.energy.flatMap(e=>[...energyUnits(u,e,board)]).filter(x=>x==='G').length);
        if(cid==='JTG/98'){
          const templates=benched(opponent).filter(v=>cardOf(v).species.startsWith("N's ")&&candidateId(v)!=='JTG/98');
          raw=Math.max(0,...templates.flatMap(v=>cardOf(v).attacks.map(a=>a.damage)));
        }
        if(cid==='SFA/39')raw=60*((state.setup?.prizeCount??6)-state.players[target.owner].prizes.length);
        if(cid==='TEF/123'&&i===1)raw=70*(field(opponent).filter(v=>v!==source).reduce((n,v)=>n+v.energy.filter(basicEnergy).length,0)+u.energy.filter(basicEnergy).length);
        if(cid==='PBL/65'&&i===1&&u.energy.length>=5)raw+=130;
        if(cid==='MEG/77'&&raw>0){
          const boosts=Math.min(2,remainingPublicCopies(state,opponent,'MEG/124'));
          raw+=30*boosts;
        }
        max=Math.max(max,damageAmount(board,u,target,raw,opts));
      }
    }
  }
  return max;
}
function publicThreat(state, opponent, target) {
  if(state.format==='standard')return standardPublicThreat(state,opponent,target);
  const source = opponent.active;
  if (!source || source.asleep || source.paralyzed) return 0;
  const card = cardOf(source);
  const board = { ...state, players: state.players.map(p => p.index === target.owner ? { ...p, active: target } : p) };
  return Math.max(0, ...card.attacks.map((attack, index) => {
    if (miniAttackLocked(source, index, state.turn + 1)) return 0;
    const missing = missingEnergy(source, attack.cost);
    if (missing > 1 || (missing && !(deckCards[opponent.deckId] ?? []).some(id => energy(id) &&
      !missingEnergy({ ...source, energy: [...source.energy, id] }, attack.cost)))) return 0;
    let damage = attack.damage;
    if (candidateId(source) === 'BRS/21') damage += source.damage ? 70 : 0;
    if (candidateId(source) === 'BRS/8' && index === 0) damage *= field(opponent).filter(u => cardOf(u).stage).length;
    if (candidateId(source) === 'BRS/79') damage += 60 * source.energy.filter(id => providesMiniEnergy(source, id, 'F')).length;
    if (candidateId(source) === 'MEG/75' && !benched(opponent).some(u => cardOf(u).species === 'Lunatone')) return 0;
    if (candidateId(source) === 'MEG/56') return opponent.hand.length * 20;
    return damageAmount(board, source, target, damage);
  }));
}

function emergencyBench(state, player, opponent) {
  return !benched(player).length && player.active &&
    publicThreat(state, opponent, player.active) >= remainingHp(state, player.active);
}

function holdEvolution(state, player, opponent, action) {
  const { target, card: id } = action;
  if (active(state, target)) return false;
  if (cardOf(player.active).species === 'Torterra' && cardOf(target).stage === 0 &&
    !missingEnergy(player.active, cardOf(player.active).attacks[0].cost)) {
    const current = bestAttack(state, player, opponent, player.active);
    const hp = remainingHp(state, opponent.active);
    if (current < hp && current + 50 >= hp) return false;
  }
  if (['BRS/7', 'BRS/79', 'BRS/91', 'DLR/28', 'TWM/129', 'MEG/55', 'MEG/56', 'DLR/75'].includes(id)) return false;
  if (id === 'BRS/121') return player.hand.length >= 5;
  if (id === 'BRS/11') return !(player.active && player.active.energy.length && target.energy.length >= 2);
  if (id === 'MEG/73') return !benched(opponent).some(unit => remainingHp(state, unit) <= bestAttack(state, player, { ...opponent, active: unit }, player.active));
  const next = { ...target, stack: [...target.stack, id] };
  const threat = publicThreat(state, opponent, target);
  if (threat >= remainingHp(state, target)) return publicThreat(state, opponent, next) >= remainingHp(state, next);
  return target.energy.length === 0 && !player.hand.some(energy);
}

function planningPower(state, p, q, unit) {
  return Math.max(0, ...cardOf(unit).attacks.map((attack, index) => {
    if (miniAttackLocked(unit, index, state.turn)) return 0;
    const gaps = missingEnergy(unit, attack.cost,state);
    // A charged Rayquaza can get its bonus by moving up from the Bench.
    const planned = candidateId(unit) === 'ASC/153' && !active(state, unit) && index === 0
      ? { ...unit, movedTurn: state.turn } : unit;
    const power = attackValue(state, p, planned, attack, index, q);
    return gaps <= 2 ? power / (1 + gaps * 1.25) : 0;
  }));
}

// Item lock buys setup time only if the opposing list still has relevant items.
function dragapultItemLockValue(state,p,q){
  const relevant=Object.keys(deckLists[q.deckId]??{}).filter(id=>cards[id]?.kind==='Item'&&remainingPublicCopies(state,q,id)>0);
  const search=relevant.some(id=>['Ultra Ball','Buddy-Buddy Poffin','Poké Pad','Rare Candy','Precious Trolley','Bug Catching Set','Fighting Gong'].includes(cards[id].rule));
  const acceleration=relevant.some(id=>['Energy Switch',"N's PP Up",'Wondrous Patch','Glass Trumpet'].includes(cards[id].rule));
  const developing=field(q).some(u=>cardOf(u).stage===0&&nextStage(q,u));
  const ownReady=field(p).some(u=>candidateId(u)==='ASC/160'&&!missingEnergy(u,'RP',state));
  if(!relevant.length)return 0;
  return Math.min(150,20+(search?(developing?65:25):0)+(acceleration?35:0)+(state.turn<=4?30:0)-(ownReady?20:0));
}
// Estimate how much an energy removal actually changes the next-turn attack.
function dragapultHammerValue(state,p,q,u,index){
  if(!p.active||!u?.energy[index])return -1000;
  const after={...u,energy:u.energy.filter((_,i)=>i!==index)};
  const project=v=>({...q,active:v,bench:q.bench.map(x=>x===u?q.active:x)});
  const beforeThreat=activePublicThreat(state,project(u),p.active);
  const afterThreat=activePublicThreat(state,project(after),p.active);
  const hp=remainingHp(state,p.active);
  const current=Math.max(0,guaranteedAttackDamage(state,q,p,u)-guaranteedAttackDamage(state,q,p,after));
  const recovery=matchupHas(state,q,c=>['Energy Switch',"N's PP Up",'Crispin'].includes(c?.rule))||field(q).some(v=>['TEF/114','MEG/10','MEG/77'].includes(candidateId(v)));
  const dark=cards[u.energy[index]]?.type==='Darkness'&&['ASC/99','TWM/95'].includes(candidateId(u));
  const lastType=u.energy.filter(e=>cards[e]?.type===cards[u.energy[index]]?.type).length===1;
  return Math.max(0,beforeThreat-afterThreat)*(recovery ? .55 : 1.1)+current*.45+(beforeThreat>=hp&&afterThreat<hp?160:0)+(dark?125:0)+(lastType?20:0)+(u===q.active?25:0)+(cards[u.energy[index]]?.kind==='Special Energy'?30:0);
}
// Enumerate all allocations of up to six counters using the public board.
// Counter KOs ignore attack-damage modifiers, including Lillie's Pearl.
function phantomCounterPlan(state,p,q,budget,preferred=null){
  const targets=benched(q).filter(u=>remainingHp(state,u)>0&&!counterShield(state,q,u));
  const pending=field(q).filter(u=>remainingHp(state,u)<=0).reduce((n,u)=>n+(cardOf(u).prizeValue??1),0);
  let best=-Infinity;
  function visit(i,left,points,prizes){
    if(i===targets.length||!left){
      if(preferred&&i===0)return;
      best=Math.max(best,points+(prizes+pending>=p.prizes.length?10000:0));return;
    }
    const u=targets[i],hp=remainingHp(state,u),prize=cardOf(u).prizeValue??1;
    const cap=Math.min(left,Math.ceil(hp/10));
    for(let n=u===preferred?1:0;n<=cap;n++){
      const damage=n*10,ko=damage>=hp;
      const denial=engineDenialValue(state,q,u);
      const residual=hp-damage;
      let value=ko?160+prize*115+denial:damage*(.65+denial/300);
      if(!ko&&n&&residual<=200&&hp>200)value+=45;
      if(!ko&&n&&residual<=60&&hp>60)value+=32;
      if(!ko&&n&&residual<=30&&hp>30&&field(p).some(v=>['ASC/99','TWM/95'].includes(candidateId(v))&&v.energy.some(e=>cards[e]?.type==='Darkness')))value+=35;
      visit(i+1,left-n,points+value,prizes+(ko?prize:0));
    }
  }
  if(preferred&&!targets.includes(preferred))return -1000;
  // Force at least one counter on the candidate by putting it first.
  if(preferred){targets.splice(targets.indexOf(preferred),1);targets.unshift(preferred);}
  visit(0,budget,0,0);
  return best===-Infinity?0:best;
}
// Jointly value a donor's survival and the recipient's attack/counter thresholds.
function adrenaTransferValue(state,p,q,from,to,n){
  if(!from||!to||n<=0||from.damage<n||remainingHp(state,to)<=0||hideSneakProtected(state,to)||(state.stadium?.id==='PFL/85'&&to!==q.active))return -1000;
  const hp=remainingHp(state,to),prize=cardOf(to).prizeValue??1;
  const threat=publicThreat(state,q,from),ownHp=remainingHp(state,from);
  const heal=n*.65+(from===p.active?30:0)+(threat>=ownHp&&threat<ownHp+n?180:0);
  const attack=p.active?guaranteedAttackDamage(state,p,q,p.active):0;
  const phantom=p.active&&['ASC/160','TWM/130'].includes(candidateId(p.active))&&!missingEnergy(p.active,'RP',state)&&!p.active.confused;
  // Stadium protection from attacks does not prevent ability counter placement.
  if(n>=hp)return heal+400+prize*100+engineDenialValue(state,q,to)+(prize>=p.prizes.length?10000:0)-(n-hp)*1.5;
  if(to===q.active&&attack<hp&&attack+n>=hp)return heal+300+prize*70+(boxAttackPrizes(state,to)>=p.prizes.length?10000:0);
  if(phantom&&to!==q.active&&!counterShield(state,q,to)){
    const before=phantomCounterPlan(state,p,q,6);
    const damaged={...to,damage:to.damage+n};
    const projected={...q,bench:q.bench.map(u=>u===to?damaged:u)};
    const after=phantomCounterPlan(state,p,projected,6);
    return heal+n+Math.max(0,after-before)*.7+engineDenialValue(state,q,to)*.1;
  }
  return heal+n+engineDenialValue(state,q,to)*.12+(hp>200&&hp-n<=200?65:0);
}
function counterShield(state,q,u){
  return hideSneakProtected(state,u)||(state.stadium?.id==='PFL/85'&&u!==q.active)||hasMiniTurnEffect(u,'attackProtection',state.turn)||u.energy.includes('TEF/161')||(cardOf(u).type==='Fighting'&&u.energy.includes('POR/87'));
}
function attackValue(state, player, unit, attack, index, opponent, damageOnly=false) {
  const target = opponent.active;
  if (!target) return 0;
  const id = candidateId(unit);
  const bench = benched(player);
  let base = attack.damage;
  let bonus = 0;
  let penalty = 0;
  let options = {};
  switch (id) {
    case 'SCR/128': if(index===0)base=30*bench.length;break;
    case 'PBL/39': base+=hideSneakCount(player)>=4?140:0;break;
    case 'ASC/16': if(index===0&&player.deckId==='dragapult-hammers')bonus+=dragapultItemLockValue(state,player,opponent);break;
    case 'TWM/130': case 'ASC/160': if(index===1)bonus+=Math.min(60,benched(opponent).length*30);break;
    case 'SSP/111': base=20*field(player).filter(u=>cardOf(u).stage===0).length;break;
    case 'SCR/58': if(index===0){base=0;bonus=player.hand.some(x=>pokemon(x)&&cards[x].stage>=1&&!cards[x].ruleBox)?100:35;}break;
    case 'TWM/25': base=30+30*(unit.energy.flatMap(e=>[...energyUnits(unit,e,state)]).length+(target.energy??[]).flatMap(e=>[...energyUnits(target,e,state)]).length);break;
    case 'MEG/12': if(index===0&&player.deckId==='hydrapple'&&!damageOnly)bonus=Math.min(3,hydrappleSetupNeed(state,player))*(state.turn<=4?48:32);break;
    case 'TWM/18': base=20*bench.length;break;
    case 'SCR/14': base=30+30*field(player).reduce((n,u)=>n+u.energy.flatMap(x=>[...energyUnits(u,x,state)]).filter(x=>x==='G').length,0);break;
    case 'JTG/98': {
      const templates=bench.filter(u=>cardOf(u).species.startsWith("N's ")&&candidateId(u)!=='JTG/98');
      const choices=templates.flatMap(u=>cardOf(u).attacks.map((a,i)=>({base:a.damage,options:candidateId(u)==='ASC/155'&&i===0?{ignoreTargetEffects:true}:{},lock:candidateId(u)==='ASC/155'&&i===1})));
      const value=x=>damageAmount(state,unit,target,x.base,x.options);
      choices.sort((a,b)=>value(b)-value(a));
      if(choices.length){base=choices[0].base;options=choices[0].options;}
      break;
    }
    case 'SFA/39': base=60*((state.setup?.prizeCount??(state.format==='standard'?6:3))-opponent.prizes.length);break;
    case 'MEG/104': bonus=45;break;
    case 'DRI/12': options={ignoreTargetEffects:true};break;
    case 'DRI/41': if(index===1)base=40;break;
    case 'TEF/123':
      if(index===0)bonus=player.hand.length<4&&player.deck.length>6?85:0;
      else {
        const n=field(player).reduce((sum,u)=>sum+u.energy.filter(basicEnergy).length,0);
        const hp=remainingHp(state,target);
        const needed=Array.from({length:n},(_,i)=>i+1).find(k=>damageAmount(state,unit,target,k*70)>=hp);
        const spend=needed??Math.min(n,Math.max(0,n-2));
        base=70*spend;
        penalty=spend*(needed?8:18);
      }
      break;
    case 'TWM/64':
      if(index===0&&!damageOnly)bonus+=wellspringTrapValue(state,{...player,active:unit},opponent,target)*.65;
      if(index===1&&!damageOnly&&unit.energy.some(e=>energyUnits(unit,e,state).length>0)){
        const hp=remainingHp(state,target),direct=damageAmount(state,unit,target,100);
        const activePrizes=direct>=hp?(cardOf(target).prizeValue??1):0;
        const benchPrizes=Math.max(0,...benched(opponent).map(u=>remainingHp(state,u)>0&&damageAmount(state,unit,u,120)>=remainingHp(state,u)?(cardOf(u).prizeValue??1):0));
        if(activePrizes+benchPrizes>=player.prizes.length)bonus+=10000;
        else if(benchPrizes)bonus+=85+60*benchPrizes+activePrizes*45;
        else if(!activePrizes&&wellspringTrapValue(state,{...player,active:unit},opponent,target)>=140)penalty+=85;
      }
      break;
    case 'MEG/77': if(index===0)bonus+=Math.min(3,player.discard.filter(e=>basicEnergy(e)&&cards[e].type==='Fighting').length,bench.reduce((n,u)=>n+(['MEG/76','MEG/77'].includes(candidateId(u))?missingEnergy(u,'FF',state):0),0))*35;break;
    case 'MEG/75': base=bench.some(u=>candidateId(u)==='MEG/74')?70:0;options={ignoreWeakness:true,ignoreResistance:true};break;
    case 'PBL/46':
      if(index===0&&player.deck.length&&player.deckId==='mega-excadrill'){
        const room=player.bench.filter(u=>!u).length;
        const engines=field(player).filter(u=>['TEF/113','TEF/114'].includes(candidateId(u))).length;
        bonus=damageOnly?0:Math.min(room,2,Math.max(0,3-engines),remainingPublicCopies(state,player,'TEF/113'))*48;
        if(!damageOnly&&room&&!field(player).some(u=>candidateId(u)==='BLK/67')&&remainingPublicCopies(state,player,'BLK/67')>0)bonus+=25;
      }
      break;
    case 'PBL/65':
      if(index===1&&unit.energy.length>=5)base+=130;
      if(index===0)bonus=opponent.deck.length<=5?65:8;
      break;
    case 'CRI/61':
      if(index===1){
        const normal=damageAmount(state,unit,target,base);
        const boosted=damageAmount(state,unit,target,base+150);
        if(normal<remainingHp(state,target)&&boosted>=remainingHp(state,target))base+=150;
      }
      break;
    case 'MEG/56': base=player.hand.length*20;break;
    case 'JTG/56': base=20+20*(bench.length+benched(opponent).length);break;
    case 'JTG/121':
      if(index===0)base=60*field(opponent).filter(u=>cardOf(u).ruleBox&&cardOf(u).prizeValue>=2).length;
      else options={ignoreTargetEffects:true};
      break;
    case 'MEG/75':
      if (!bench.some(p => cardOf(p).species === 'Lunatone')) return -8;
      options = { ignoreWeakness: true, ignoreResistance: true };
      break;
    case 'BRS/21':
      base += unit.damage ? 70 : 0;
      options = { ignoreWeakness: true };
      break;
    case 'BRS/26':
      if (index === 0) base = player.index === state.current
        ? 80 * estimatedDeckHits(player, Math.min(player.deck.length, 5), energy) : Math.min(player.deck.length, 5) * 21;
      else penalty = unit.energy.length * 14;
      break;
    case 'BRS/94':
      if (index === 0) {
        base = 30 * unit.energy.filter(id => providesMiniEnergy(unit, id, 'D')).length;
        if (benched(opponent).some(other => remainingHp(state, other) <= base)) bonus = 105;
      }
      break;
    case 'BRS/116':
      if (index === 0) bonus = player.deck.length > 3 && player.hand.length < 6 ? 46 : 5;
      else if (bench.length) bonus = 4;
      break;
    case 'BRS/121': case 'BRS/90': base /= 2; break;
    case 'BRS/8': if (index === 0) base *= field(player).filter(p => cardOf(p).stage).length; break;
    case 'BRS/11': if (index === 0 && unit.evolvedTurn === state.turn) base += 90; break;
    case 'BRS/79':
      base += 60 * unit.energy.filter(id => providesMiniEnergy(unit, id, 'F')).length;
      penalty = 25;
      break;
    case 'BRS/110':
      bonus = player.deck.length && !player.hand.includes('BRS/112') ? 60 : 19;
      break;
    case 'BRS/112': if (index === 1) penalty = remainingHp(state, unit) <= 30 ? 80 : 10; break;
    case 'BRS/127':
      if (index === 1 && cardOf(target).stage) base += 30;
      if (index === 0 && bench.length) bonus = 34 * Math.min(2, player.discard.filter(basicEnergy).length);
      break;
    case 'DLR/3': case 'DLR/6': case 'DLR/58': case 'PBL/9':
      if (index === 1) {
        base = player.index === state.current && player.knownBottom?.length
          ? 50 * estimatedDeckHits(player, Math.min(player.deck.length, 7), id => bugAttackers.has(id), true)
          : Math.min(player.deck.length, 7) * 17;
        bonus = player.deck.length > 5 ? 8 : 0;
      } else if (id === 'DLR/3') bonus = hasMiniTurnEffect(opponent.active, 'attackLock', state.turn + 1) ? 0 : 66;
      else if (id === 'DLR/6') penalty = bench.length ? 20 : 1000;
      else if (id === 'DLR/58') bonus = target.poison ? 0 : 24;
      else if (id === 'PBL/9') bonus = opponent.deck.length <= 1 ? 120 : 6;
      break;
    case 'ASC/153': if (index === 0 && unit.movedTurn === state.turn) base += 90; break;
    case 'MEG/73': penalty = remainingHp(state, unit) <= 70 ? 100 : 27; break;
    case 'SSP/143': penalty = remainingHp(state, unit) <= 10 ? 100 : 10; break;
    case 'SFA/22':
      if (index === 0) bonus = benched(opponent).length ? Math.max(...benched(opponent).map(p => p.energy.length * 15 + 16 * cardOf(p).stage)) : 0;
      else bonus = 15;
      break;
    case 'TWM/38': base = opponent.hand.length * 30; break;
    case 'BRS/24': penalty = 11; break;
    case 'BRS/25': if (index === 1) penalty = 11; break;
    case 'BRS/92': case 'DLR/2':
      if (!index && bench.length < 3 && player.deck.length) bonus = bench.length === 0 ? 57 : 29;
      break;
  }
  if(id==='MEG/56')return alakazamCounterDamage(state,player,target);
  if(id==='TWM/112')options={ignoreWeakness:true,ignoreResistance:true,ignoreTargetEffects:true};
  return damageAmount(state, unit, target, base, options) + (damageOnly?0:bonus-penalty);
}

function fromCard(id, owner) {
  return { owner, stack: [id], energy: [], damage: 0, movedTurn: -1, evolvedTurn: -1 };
}

function nextStage(player, unit) {
  const species = cardOf(unit).species;
  return (deckCards[player.deckId] ?? []).find(id => cards[id].evolvesFrom === species)
    ?? (species === 'Axew' ? 'BRS/112' : species === 'Litwick' ? 'TWM/38' : null);
}

function signatureValue(player, id) {
  const i = (signature[player.deckId] ?? []).indexOf(id);
  return i >= 0 ? 34 - i * 4 : 0;
}

function unitValue(state, player, opponent, unit, strategy) {
  const card = cardOf(unit);
  const id = candidateId(unit);
  const evolution = nextStage(player, unit);
  const outlook = card.attacks.map((attack, i) => {
    const missing = missingEnergy(unit, attack.cost,state);
    const power = attackValue(state, player, unit, attack, i, opponent);
    return missing === 0 ? power : power / (missing + 1) - missing * 6;
  });
  const kp = remainingHp(state, unit);
  return Math.max(...outlook, 0) * 0.7 + kp * 0.21 + unit.energy.length * 6 +
    (evolution ? (strategy === 'setup' ? 22 : 11) + (player.hand.includes(evolution) ? 11 : 0) : 0) +
    signatureValue(player, id) * (strategy === 'setup' ? 0.64 : 0.48) -
    (opponent.active && cardOf(opponent.active).type === card.weakness ? 10 : 0);
}

// Reserve bench slots for the energy engine and an attacker before optional support.
// Only public board information is used; search candidates come from legal options.
function excadrillEvolutionNeed(state,p){
 const units=field(p);
 return ['TEF/114','PBL/65','CRI/61'].reduce((n,id)=>{
  const compatible=units.filter(u=>nextStage(p,u)===id).length;
  const hand=p.hand.filter(x=>x===id).length;
  return n+Math.max(0,Math.min(compatible-hand,remainingPublicCopies(state,p,id)-hand));
 },0);
}
function excadrillSearchValue(state,p,q,id){
 const copies=p.hand.filter(x=>x===id).length;
 if(['TEF/114','PBL/65','CRI/61'].includes(id)){
  const targets=field(p).filter(u=>nextStage(p,u)===id);
  const engines=field(p).filter(u=>candidateId(u)==='TEF/114').length;
  return Math.max(10,60+Math.max(0,targets.length-copies)*(id==='TEF/114'?220:id==='PBL/65'?180:engines>=2?115:35)-copies*100);
 }
 if(basic(id))return Math.max(10,excadrillBenchValue(state,p,q,id)+40)-copies*90;
 if(id==='SSP/185')return !copies&&p.bench.filter(u=>!u).length>=2?340:15;
 if(id==='DRI/164')return !copies&&p.discard.filter(x=>x==='MEE/16').length>=3?280:25;
 if(id==='DRI/176')return copies? -20:180;
 if(id==='CRI/82')return !copies&&q.prizes.length<=3&&q.hand.length>=5?260:15;

 return null;
}
function excadrillBenchValue(state,p,q,id) {
  const units=field(p);
  const engine=units.filter(u=>['TEF/113','TEF/114'].includes(candidateId(u))).length;
  const attackers=units.filter(u=>['PBL/46','PBL/65','CRI/61'].includes(candidateId(u))).length;
  const genesect=units.some(u=>candidateId(u)==='BLK/67');
  const room=p.bench.filter(u=>!u).length;
  const reserve=Math.max(0,2-engine)+Number(!attackers);
  if(id==='TEF/113')return engine===0?230:engine===1?205:engine===2&&attackers>=2&&genesect&&room>0?135:-20;
  if(id==='PBL/46')return attackers===0?engine>0?270:170:attackers===1&&room>Math.max(0,2-engine)?95:-15;
  if(id==='BLK/67')return genesect?-30:room>reserve?130+Math.min(engine>=2?90:50,excadrillEvolutionNeed(state,p)*45):25;
  if(id==='DRI/10'){
    const dragapult=field(q).some(u=>['ASC/158','ASC/159','ASC/160'].includes(candidateId(u)));
    // Shaymin prevents attack damage, not Dragapult's placed damage counters.
    const benchDamage=field(q).some(u=>['ASC/142','TWM/64'].includes(candidateId(u)))||(!dragapult&&remainingPublicCopies(state,q,'TWM/64')>0);
    return !units.some(u=>candidateId(u)===id)&&room>reserve&&benchDamage?105:-25;
  }
  if(id==='ASC/142')return !units.some(u=>candidateId(u)===id)&&room>reserve&&p.hand.length<=3?72:-20;
  return -10;
}

function dudunsparceOpportunity(state,p,q){
  if(!q.active)return 0;
  const count=field(q).filter(u=>cardOf(u).ruleBox&&(cardOf(u).prizeValue??1)>=2).length;
  const attacker=fromCard('JTG/121',p.index);
  const raw=damageAmount(state,attacker,q.active,count*60);
  const hp=remainingHp(state,q.active);
  const phantom=field(p).some(u=>candidateId(u)==='ASC/160'&&!missingEnergy(u,'RP',state));
  return raw>=hp&&count>=2?phantom?160:260:count>=4?150:count>=3?70:0;
}
function dragapultSupporterValue(state,p,q,id){
  const rule=cards[id].rule;
  const lines=field(p).filter(u=>['ASC/158','ASC/159','ASC/160'].includes(candidateId(u)));
  if(rule==="Lillie's Determination")return p.hand.length<=4?340:100;
  if(rule==='Judge')return q.hand.length>=7&&q.deckId==='alakazam-clefairy'?480:q.hand.length>=7?280:90;
  if(rule==='Crispin')return lines.some(u=>missingEnergy(u,'RP',state)>0)?330:50;
  if(rule==="Rosa's Encouragement")return p.prizes.length>q.prizes.length&&p.discard.some(basicEnergy)&&lines.some(u=>candidateId(u)==='ASC/160'&&missingEnergy(u,'RP',state)>0)?430:15;
  if(rule==="Boss's Orders"&&p.active&&q.active){
    const active=standardGustValue(state,p,q,q.active);
    const best=Math.max(0,...benched(q).map(u=>standardGustValue(state,p,q,u)));
    return best>=350&&best>active+20?460:65;
  }
  return 70;
}
// Munkidori is a resource conversion engine, not a compulsory setup piece.
// Use public next-turn damage estimates, never the opponent's hidden cards.
function dragapultAdrenaSupply(state,p,q){
  const units=field(p);
  const available=units.reduce((n,u)=>n+Math.max(0,Math.floor(u.damage/10)*10),0);
  const active=p.active;
  const line=active&&['ASC/158','ASC/159','ASC/160'].includes(candidateId(active));
  const body=line&&candidateId(active)!=='ASC/160'?{...active,stack:['ASC/158','ASC/159','ASC/160']}:active;
  const threat=body&&q.active?publicThreat(state,q,body):0;
  const hp=body?remainingHp(state,body):320;
  const surviving=threat>0&&threat<hp?Math.min(60,threat):0;
  const ruins=state.stadium?.id==='MEG/127'||p.hand.includes('MEG/127');
  const room=p.bench.filter(u=>!u).length;
  const basics=p.hand.filter(id=>basic(id)&&cards[id].type!=='Darkness').length;
  const generated=ruins?20*Math.min(room,basics):0;
  const darkAvailable=p.hand.some(e=>basicEnergy(e)&&cards[e].type==='Darkness')||remainingPublicCopies(state,p,'MEE/7')>0;
  const charged=units.filter(u=>candidateId(u)==='ASC/99'&&u.energy.some(e=>providesMiniEnergy(u,e,'D'))).length;
  return {available,surviving,generated,darkAvailable,charged,oneShot:threat>=hp};
}
function dragapultBenchValue(state,p,q,id){
  const units=field(p);
  const lines=units.filter(u=>['ASC/158','ASC/159','ASC/160'].includes(candidateId(u))).length;
  const room=p.bench.filter(u=>!u).length;
  const reserve=Math.max(0,3-lines);
  if(id==='ASC/158')return lines===0?185:lines===1?165:lines===2?140:lines===3&&room>1?55:-20;
  if(id==='ASC/99'){
    const count=units.filter(u=>candidateId(u)===id).length;
    if(room<=reserve)return -20;
    const supply=dragapultAdrenaSupply(state,p,q);
    if(!supply.darkAvailable)return -20;
    const useful=supply.available+supply.generated;
    if(!count){
      if(useful>=30)return 140;
      if(supply.surviving>=20)return 120;
      if(supply.oneShot)return useful>=10?55:-20;
      return state.turn<=3&&lines>=2?65:useful>=10?75:35;
    }
    return count===1&&lines>=2&&useful>=40&&useful+supply.surviving>=60?110:-20;
  }
  if(id==='ASC/16')return !units.some(u=>candidateId(u)===id)&&room>reserve&&state.turn<=3?85:-15;
  if(id==='TEF/128')return !units.some(u=>['TEF/128','TEF/129','JTG/121'].includes(candidateId(u)))&&room>reserve?Math.max(95,dudunsparceOpportunity(state,p,q)*.85):-20;
  if(id==='POR/62')return !units.some(u=>candidateId(u)===id)&&room>reserve&&!p.hand.some(x=>cards[x]?.kind==='Supporter'&&dragapultSupporterValue(state,p,q,x)>=200)?115:-25;
  if(id==='ASC/142')return !units.some(u=>candidateId(u)===id)&&room>reserve&&state.turn>2&&p.hand.length<=3?70:-25;
  return -15;
}

function lucarioBenchValue(state,p,q,id){
 const units=field(p),count=ids=>units.filter(u=>ids.includes(candidateId(u))).length;
 const lines=count(['MEG/76','MEG/77']),moon=count(['MEG/74']),sun=count(['MEG/75']);
 const room=p.bench.filter(u=>!u).length,reserve=Math.max(0,2-lines)+Number(!moon)+Number(!sun);
 if(id==='MEG/76')return lines<2?205:lines===2&&room>reserve+1?135:-20;
 if(id==='MEG/74')return !moon?210:-20;
 if(id==='MEG/75')return !sun?215:-20;
 if(id==='MEG/72')return !count(['MEG/72','MEG/73'])&&room>reserve?130:-20;
 if(id==='TWM/112')return !count([id])&&room>reserve&&field(q).some(u=>cardOf(u).ability)?160:-20;
 if(id==='POR/62')return !count([id])&&room>reserve&&!p.hand.some(x=>cards[x]?.kind==='Supporter')?140:-20;
 if(id==='TEF/128')return !count([id])&&room>reserve?110:-20;
 if(id==='JTG/121')return !count([id])&&room>reserve&&field(q).some(u=>cardOf(u).ruleBox)?120:-20;
 return -20;
}

function hydrappleGustValue(state,p,q,target){
 if(!p.active||!q.active||!target)return -20;
 const opponent={...q,active:target,bench:q.bench.map(v=>v===target?q.active:v)};
 const board={...state,players:state.players.map(v=>v.index===q.index?opponent:v)};
 const hp=remainingHp(board,target);
 const raw=guaranteedAttackDamage(board,p,opponent,p.active);
 const prize=boxAttackPrizes(board,target);
 if(raw>=hp&&prize>=p.prizes.length)return 10000;
 if(raw<hp)return Math.min(raw,hp)*.25;
 const denial=engineDenialValue(board,opponent,target);
 const energyLost=target.energy.reduce((n,e)=>n+energyUnits(target,e,board).length,0);
 const main=['SCR/14','ASC/160','MEG/56','PBL/65','JTG/98','MEG/77','SCR/58'].includes(candidateId(target));
 const next=publicThreat(board,opponent,p.active);
 const rest={...opponent,active:null,bench:opponent.bench.filter(Boolean)};
 const otherThreat=Math.max(0,...rest.bench.map(v=>activePublicThreat(board,{...rest,active:v},p.active)));
 const protection=next>=remainingHp(board,p.active)&&otherThreat<remainingHp(board,p.active)?90:0;
 return 250+prize*100+denial+Math.min(110,energyLost*22)+(main?35:0)+protection+Math.min(45,prizeRouteValue(p,opponent,target));
}
function hydrappleAttachmentPlan(state,p,q,u,id){
 if(!q.active||!u||!id)return 0;
 const charged={...u,energy:[...u.energy,id]};
 const projected={...p,active:p.active===u?charged:p.active,bench:p.bench.map(v=>v===u?charged:v)};
 const board={...state,players:state.players.map(v=>v.index===p.index?projected:v)};
 const before=guaranteedAttackDamage(state,p,q,p.active),after=guaranteedAttackDamage(board,projected,q,projected.active);
 const hp=remainingHp(state,q.active);
 const cid=candidateId(u);
 const threat=publicThreat(state,q,u);
 const cost=cid==='SCR/14'?'CC':cid==='TWM/25'?'GGG':cid==='MEG/10'?'GGCC':['TWM/17','TWM/18','MEG/12'].includes(cid)?'G':null;
 const gap=cost?missingEnergy(u,cost,state)-missingEnergy(charged,cost,state):0;
 const safe=threat<remainingHp(state,u);
 const gain=energyUnits(u,id,state).length;
 const upcoming=field(p).some(v=>candidateId(v)==='SCR/14');
 const activeBonus=before<hp&&after>=hp?200:0;
 const reserve=cid==='MEG/10'&&gap>0?25:0;
 const gust=matchupHas(state,q,c=>c?.rule==="Boss's Orders"||c?.rule==='Counter Catcher');
 const fragile=nextTurnDragapult(state,q)&&u!==p.active&&remainingHp(state,u)<=60;
 const lock=field(q).some(v=>candidateId(v)==='TWM/64')&&gust;
 const pivot=lock&&u!==p.active&&u.energy.length===0&&retreatCost(u,state)>0?40:0;
 const monopoly=gust&&u.energy.length>=2&&threat>=remainingHp(state,u)?65:0;
 return gap*65+activeBonus+Math.max(0,after-before)*.55+(safe?55:-65)+(upcoming?gain*20:0)+reserve-(u.energy.length*9)+pivot-monopoly-(fragile?100:0);
}
function hydrappleSearchValue(state,p,q,id){
 const units=field(p),copies=p.hand.filter(x=>x===id).length;
 const forest=state.stadium?.id==='MEG/117'||p.hand.includes('MEG/117');
 const lines=[['TWM/17','TWM/18','SCR/14'],['ASC/8','MEG/9','MEG/10']];
 for(const line of lines){
  const stage=line.indexOf(id);
  if(stage<=0)continue;
  const immediate=units.filter(u=>candidateId(u)===line[stage-1]).length;
  const chained=stage===2&&forest&&p.hand.includes(line[1])&&units.some(u=>candidateId(u)===line[0]);
  const reserve=units.some(u=>candidateId(u)===line[2]);
  return Math.max(15,65+Math.max(0,immediate-copies)*140+(chained&&!copies?130:0)+(id==='MEG/10'&&!reserve?65:0)-copies*90);
 }
 if(basic(id))return Math.max(10,hydrappleBenchValue(state,p,q,id)+45)-copies*100;
 if(id==='MEG/117'){
  if(state.stadium?.id===id||copies)return 15-copies*40;
  return Math.max(60,hydrappleForestValue(state,p,q)>1000?320:units.some(u=>['TWM/17','TWM/18','ASC/8','MEG/9'].includes(candidateId(u)))?170:40);
 }
 if(id==='MEE/9'){
  const engines=units.filter(u=>['TWM/25','SCR/14'].includes(candidateId(u))).length;
  return Math.max(25,190+engines*35+(!state.attached?30:0)-copies*55);
 }
 return null;
}
function hydrappleSetupNeed(state,p){
 const units=field(p),hand=p.hand;
 const lines=[['TWM/17','TWM/18','SCR/14'],['ASC/8','MEG/9','MEG/10']];
 let need=0;
 for(const line of lines){
  const present=units.filter(u=>line.includes(candidateId(u)));
  if(!present.length){if(!hand.includes(line[0])&&remainingPublicCopies(state,p,line[0])>0)need+=1;continue;}
  const stage=Math.max(...present.map(u=>line.indexOf(candidateId(u))));
  for(const id of line.slice(stage+1))if(!hand.includes(id)&&remainingPublicCopies(state,p,id)>0)need+=1;
 }
 if(!units.some(u=>candidateId(u)==='TWM/25')&&!hand.includes('TWM/25')&&remainingPublicCopies(state,p,'TWM/25')>0)need+=1;
 if(state.stadium?.id!=='MEG/117'&&!hand.includes('MEG/117')&&remainingPublicCopies(state,p,'MEG/117')>0&&units.some(u=>['TWM/17','TWM/18','ASC/8','MEG/9'].includes(candidateId(u))))need+=1;
 return need;
}
function hydrappleForestValue(state,p,q){
 const basics=field(p).filter(u=>['TWM/17','TWM/18','ASC/8','MEG/9'].includes(candidateId(u)));
 const chain=u=>({ 'TWM/17':['TWM/18','SCR/14'],'TWM/18':['SCR/14'],'ASC/8':['MEG/9','MEG/10'],'MEG/9':['MEG/10']}[candidateId(u)]??[]);
 const gain=basics.map(u=>{
  const ids=chain(u);let n=0;
  for(const id of ids){if(!p.hand.includes(id))break;n++;}
  const alreadyLegal=u.putOnTurn<state.turn&&u.evolvedTurn!==state.turn?1:0;
  return Math.max(0,n-alreadyLegal)+(n&&nextTurnDragapult(state,q)&&remainingHp(state,u)<=60?1:0);
 });
 if(gain.some(n=>n>0))return 1550+Math.max(...gain)*60;
 if(state.stadium?.owner===q.index&&state.stadium.id!=='MEG/117')return 430;
 return -20;
}
function hydrappleBenchValue(state,p,q,id){
 const units=field(p),count=ids=>units.filter(u=>ids.includes(candidateId(u))).length;
 const apples=count(['TWM/17','TWM/18','SCR/14']),leaves=count(['ASC/8','MEG/9','MEG/10']),oger=count(['TWM/25']);
 const room=p.bench.filter(u=>!u).length,reserve=Number(!apples)+Number(!leaves)+Number(!oger);
 if(id==='TWM/17')return !apples?205:apples===1&&room>reserve+1?(nextTurnDragapult(state,q)&&!p.hand.includes('TWM/18')&&state.stadium?.id!=='MEG/117'?60:150):-20;
 if(id==='ASC/8')return !leaves?225:leaves===1&&room>reserve+1?field(p).some(u=>candidateId(u)==='MEG/10')?85:155:-20;
 if(id==='TWM/25')return !oger?220:oger===1&&room>reserve?180:oger===2&&room>reserve+1?95:-20;
 if(id==='MEG/12')return !count([id])&&room>reserve&&state.turn<=2&&hydrappleSetupNeed(state,p)>=3&&!p.hand.includes('MEG/117')?100:-20;
 if(id==='POR/62')return !count([id])&&room>reserve&&!p.hand.some(x=>cards[x]?.kind==='Supporter')?125:-20;
 if(id==='ASC/142')return !count([id])&&room>reserve&&p.hand.length<=4?115:-20;
 return -20;
}

function lucarioRotationValue(state,p,q,u,payment=[]){
 if(!p.active||!q.active||!u)return -1000;
 const next={...u,movedTurn:state.turn,turnEffects:[]};
 const previous={...p.active,energy:p.active.energy.filter((_,i)=>!payment.includes(i)),poison:false,confused:false,asleep:false,paralyzed:false,turnEffects:[]};
 const own={...p,active:next,bench:p.bench.map(v=>v===u?previous:v)};
 const board={...state,players:state.players.map(v=>v.index===p.index?own:v)};
 const before=guaranteedAttackDamage(state,p,q,p.active),raw=guaranteedAttackDamage(board,own,q,next),hp=remainingHp(state,q.active);
 const price=boxAttackPrizes(state,p.active),nextPrice=boxAttackPrizes(board,next);
 if(raw>=hp&&boxAttackPrizes(state,q.active)>=p.prizes.length)return 10000;
 if(before>=hp&&raw<hp)return -250;
 const danger=publicThreat(board,q,next)>=remainingHp(board,next);
 const exposed=publicThreat(state,q,p.active)>=remainingHp(state,p.active);
 return Math.min(raw,hp)-Math.min(before,hp)+(raw>=hp&&before<hp?220:0)+(raw>=hp&&before>=hp?(price-nextPrice)*75:0)+(exposed&&price>nextPrice&&raw>0?45:0)-(danger?nextPrice*25:0)-payment.length*35;
}
function zoroarkSwitchValue(state,p,q,u,poison=false){
 if(!p.active||!q.active||!u)return -100;
 const next={...u,poison:poison||u.poison,turnEffects:[]};
 const previous={...p.active,poison:false,confused:false,asleep:false,paralyzed:false,turnEffects:[]};
 const own={...p,active:next,bench:p.bench.map(v=>v===u?previous:v)};
 const board={...state,players:state.players.map(v=>v.index===p.index?own:v)};
 const raw=guaranteedAttackDamage(board,own,q,next);
 const before=guaranteedAttackDamage(state,p,q,p.active);
 const hp=remainingHp(state,q.active);
 if(raw>=hp&&boxAttackPrizes(state,q.active)>=p.prizes.length)return 10000;
 const danger=publicThreat(board,q,next)>=remainingHp(board,next)-(poison?10:0);
 return Math.min(raw,hp)-Math.min(before,hp)+(raw>=hp&&before<hp?220:0)-(poison?10:0)-(danger?45:0)-(before>=hp&&raw<hp?220:0);
}
function zoroarkCopyValue(state,p,q,attacker,template,index,damageOnly=false){
 const attack=cardOf(template).attacks[index];
 if(!attack||!q.active)return 0;
 const hp=remainingHp(state,q.active);
 const zekrom=candidateId(template)==='ASC/155';
 const raw=damageAmount(state,attacker,q.active,attack.damage,zekrom&&index===0?{ignoreTargetEffects:true}:{});
 if(damageOnly)return raw;
 const gained=raw>=hp?boxAttackPrizes(state,q.active):0;
 if(gained>=p.prizes.length)return 10000;
 const lock=zekrom&&index===1;
 const backup=benched(p).some(u=>u!==attacker&&candidateId(u)==='JTG/98'&&!missingEnergy(u,'DD',state));
 const mobility=state.stadium?.id==='JTG/152'||field(p).some(u=>candidateId(u)==='SFA/39')||attacker.energy.length>2;
 const danger=publicThreat(state,q,attacker)>=remainingHp(state,attacker);
 return Math.min(raw,hp)+(gained?350+gained*30:0)-(lock&&!danger?(backup&&mobility?10:backup||mobility?35:95):0);
}
function zoroarkChargeValue(state,p,q,u){
 const cid=candidateId(u);
 if(!['JTG/97','JTG/98'].includes(cid))return -100;
 const gap=missingEnergy(u,'DD',state);
 if(!gap)return -100;
 const evolved=cid==='JTG/97'?{...u,stack:[...u.stack,'JTG/98']}:u;
 const charged={...evolved,energy:[...evolved.energy,'MEE/15']};
 const templates=benched(p).filter(v=>v!==u&&cardOf(v).species.startsWith("N's ")&&candidateId(v)!=='JTG/98');
 const damage=q.active?Math.max(0,...templates.flatMap(v=>cardOf(v).attacks.map((_,i)=>zoroarkCopyValue(state,p,q,charged,v,i,true)))):0;
 const hp=q.active?remainingHp(state,q.active):Infinity;
 const activeReady=p.active&&candidateId(p.active)==='JTG/98'&&!missingEnergy(p.active,'DD',state)&&!miniAttackLocked(p.active,0,state.turn);
 const risk=q.active&&publicThreat(state,q,u)>=remainingHp(state,u);
 return 140+(cid==='JTG/98'?55:0)+(gap===1?110:0)+(gap===1&&damage>=hp?90:0)+(u===p.active&&!activeReady?60:0)-(risk&&u!==p.active?45:0);
}
function zoroarkDiscardValue(state,p,q,id){
 const units=field(p),copies=p.hand.filter(x=>x===id).length;
 const lines=units.filter(u=>['JTG/97','JTG/98'].includes(candidateId(u)));
 const basics=lines.filter(u=>candidateId(u)==='JTG/97').length;
 const ready=lines.filter(u=>!missingEnergy(u,'DD',state)).length;
 const pp=p.hand.filter(x=>x==='JTG/153').length;
 const targets=benched(p).filter(u=>['JTG/97','JTG/98'].includes(candidateId(u))&&missingEnergy(u,'DD',state)>0);
 if(id==='MEE/15'){
   const discard=p.discard.filter(x=>x===id).length;
   if(!state.attached&&copies<=1&&ready<lines.length)return -220;
   if(targets.length&&pp>discard&&(copies>=2||state.attached))return 260;
   return copies>=3?120:copies>=2&&state.attached?80:-50;
 }
 if(id==='JTG/98')return copies>basics&&lines.length>=2?85:-190;
 if(id==='JTG/97')return lines.length>=3?100:lines.length+copies>3?55:-170;
 if(id==='ASC/155'||id==='TWM/95')return units.some(u=>candidateId(u)===id)&&copies>=1?100:copies>1?85:-160;
 if(id==='JTG/153')return targets.length&&pp<=2?-140:pp>2?85:-35;
 if(cards[id]?.kind==='Supporter'&&copies>1)return 110;
 if(id==='TEF/144'&&lines.length>=2&&state.turn>3)return 105;
 return null;
}
function zoroarkSearchValue(state,p,q,id){
 const lines=field(p).filter(u=>['JTG/97','JTG/98'].includes(candidateId(u)));
 const copies=p.hand.filter(x=>x===id).length;
 if(id==='JTG/98')return Math.max(10,80+Math.max(0,lines.filter(u=>candidateId(u)==='JTG/97').length-copies)*200-copies*90);
 if(basic(id))return Math.max(5,zoroarkBenchValue(state,p,q,id)+45)-copies*100;
 if(id==='MEE/15')return !state.attached&&!p.hand.includes(id)&&lines.some(u=>missingEnergy(u,'DD',state)>0)?240:30-copies*15;
 return null;
}
function zoroarkBenchValue(state,p,q,id){
  const units=field(p),count=x=>units.filter(u=>candidateId(u)===x).length;
  const lines=count('JTG/97')+count('JTG/98');
  const room=p.bench.filter(u=>!u).length;
  const reserve=Math.max(0,2-lines)+Number(!count('ASC/155'));
  if(id==='JTG/97')return lines<2?245:lines===2&&room>reserve+1?155:-20;
  if(id==='ASC/155')return !count(id)?195:count(id)===1&&room>reserve+1?60:-20;
  if(id==='TWM/95')return !count(id)&&room>reserve?150:-20;
  if(id==='SFA/39')return !count(id)&&room>reserve&&q.prizes.length<=4?165:-20;
  if(id==='ASC/142')return !count(id)&&room>reserve&&p.hand.length<=4?125:-20;
  if(id==='POR/62')return !count(id)&&room>reserve&&!p.hand.some(x=>cards[x]?.kind==='Supporter')?145:-20;
  if(id==='ASC/16')return !count(id)&&room>reserve&&state.turn<=2?130:-20;
  return -20;
}

function slowkingBenchValue(state,p,q,id){
  const units=field(p),count=x=>units.filter(u=>candidateId(u)===x).length;
  const lines=count('SCR/57')+count('SCR/58');
  const room=p.bench.filter(u=>!u).length;
  const reserve=Math.max(0,2-lines);
  if(id==='SCR/57')return lines<2?310:lines===2&&room>1?(['alakazam-clefairy','mega-excadrill','hydrapple'].includes(q.deckId)?285:220):-20;
  if(id==='SSP/76')return count(id)?-20:units.some(u=>candidateId(u)==='MEG/104')?lines<2?250:340:180;
  if(id==='MEG/104')return !count(id)&&room>reserve?165:-20;
  if(id==='POR/62')return !count(id)&&room>reserve&&!p.hand.some(x=>cards[x]?.kind==='Supporter')?150:-20;
  if(id==='ASC/142')return !count(id)&&room>reserve&&p.hand.length<=4?120:-20;
  if(id==='JTG/56')return !count(id)&&room>reserve&&field(q).some(u=>cardOf(u).type==='Dragon')?290:-20;
  if(id==='TWM/95'){
    const plan=remainingPublicCopies(state,p,'POR/52')>0&&field(q).some(u=>remainingHp(state,u)>=180);
    return !count(id)&&room>reserve?(plan?170:85):-20;
  }
  return -25;
}

// A stadium removal can deny prizes only when the bench will actually shrink.
function boxBenchSacrifice(state,p,q,u){
  const prize=cardOf(u).prizeValue??1;
  const hp=remainingHp(state,u);
  const danger=publicThreat(state,q,u)>=hp;
  const engine=['TWM/25','SSP/76'].includes(candidateId(u));
  return (danger?prize*95:0)+(u.damage??0)*.45-u.energy.length*35-(engine?100:0)-guaranteedAttackDamage(state,p,q,u)*.4;
}
function boxSelfStadiumRemoval(state,p,q){
  if(state.stadium?.id!=='SCR/131'||benched(p).length<5||!field(p).some(u=>cardOf(u).tera))return false;
  return benched(p).some(u=>(cardOf(u).prizeValue??1)>=2&&u.damage>=100&&boxBenchSacrifice(state,p,q,u)>=170);
}
function basicBoxBenchValue(state,p,q,id){
  const units=field(p),count=x=>units.filter(u=>candidateId(u)===x).length;
  const room=p.bench.filter(u=>!u).length;
  const enemy=field(q);
  const weak=type=>enemy.some(u=>cardOf(u).weakness===type);
  const reserve=Number(!count('SSP/76'))+Number(!count('TWM/25'));
  if(id==='SSP/76')return count(id)?-20:195;
  if(id==='TWM/25')return count(id)===0?190:count(id)===1&&room>1?155:-20;
  if(id==='MEG/104')return count(id)===0?(q.deckId==='mega-lucario'?85:180):count(id)===1&&room>reserve+1&&q.deckId!=='mega-lucario'?95:-20;
  if(id==='POR/62')return count(id)===0&&room>reserve&&(!p.hand.some(x=>cards[x]?.kind==='Supporter'))?165:-20;
  if(id==='JTG/56')return !count(id)&&room>reserve&&(enemy.some(u=>cardOf(u).type==='Dragon')||weak('Psychic'))?185:-20;
  if(id==='SSP/111'){
    const capacity=units.length+Math.max(0,room-reserve);
    const power=20*Math.min(9,capacity);
    const favorable=enemy.some(u=>cardOf(u).weakness==='Fighting'&&remainingHp(state,u)<=power*2);
    const prizeTrade=enemy.some(u=>(cardOf(u).prizeValue??1)===1&&remainingHp(state,u)<=power);
    return !count(id)&&room>reserve?(favorable?230:prizeTrade?150:weak('Fighting')?100:-20):-20;
  }
  if(id==='TEF/25'){
    // Opening/search placement does not trigger the hand-play ability.
    return !count(id)&&room>reserve&&weak('Grass')&&units.length===1?45:-25;
  }
  if(id==='TEF/123')return !count(id)&&room>reserve?125:-20;
  if(id==='TWM/64'){
    const trap=enemy.some(u=>cardOf(u).retreat>=2&&!nextStage(q,u)&&cardOf(u).attacks.every(a=>missingEnergy(u,a.cost,state)>1));
    const small=enemy.filter(u=>remainingHp(state,u)<=120).length;
    const switchOut=matchupHas(state,q,c=>['Switch','Switch Cart','Escape Rope'].includes(c?.rule));
    return !count(id)&&room>reserve?(small>=2?215:trap&&!switchOut?190:110):-20;
  }
  if(id==='SSP/56')return -25;
  if(id==='ASC/142')return !count(id)&&room>reserve&&p.hand.length<=4?110:-20;
  return -20;
}

function alakazamCounterDamage(state,p,target){
  if(!target||hasMiniTurnEffect(target,'attackProtection',state.turn)||target.energy.includes('TEF/161')||(cardOf(target).type==='Fighting'&&target.energy.includes('POR/87')))return 0;
  return p.hand.length*20;
}
// Evaluate a legal patch + manual attachment sequence without looking at deck order.
function alakazamPatchPlan(state,p,q,u){
  if(!q.active||!p.discard.includes('MEE/13')||u===p.active||cardOf(u).type!=='Psychic')return -100;
  const patched={...u,energy:[...u.energy,'MEE/13']};
  const before=guaranteedAttackDamage(state,p,q,u);
  const options=[patched];
  if(!state.attached)for(const e of p.hand.filter(energy))options.push({...patched,energy:[...patched.energy,e]});
  const after=Math.max(...options.map(v=>guaranteedAttackDamage(state,p,q,v)));
  const hp=remainingHp(state,q.active);
  const current=guaranteedAttackDamage(state,p,q,p.active);
  const retreatReady=!state.retreated&&!p.active.asleep&&!p.active.paralyzed&&!hasMiniTurnEffect(p.active,'retreatLock',state.turn)&&!hasMiniTurnEffect(p,'retreatLock',state.turn)&&p.active.energy.reduce((n,e)=>n+energyUnits(p.active,e,state).length,0)>=retreatCost(p.active,state);
  const cost=candidateId(u)==='JTG/56'?'PC':'P';
  const gap=missingEnergy(u,cost,state)-missingEnergy(patched,cost,state);
  if(!gap)return -100;
  const prize=u.tool==='JTG/151'&&state.stadium?.id!=='TWM/153'?1:cardOf(u).prizeValue??1;
  return gap*65+Math.min(180,Math.max(0,after-before))*.55+(after>=hp&&before<hp&&current<hp&&retreatReady?180:0)+(prize===1?25:0);
}
function clefairyOpportunity(state,p,q){
  const targets=field(q);
  const dragon=targets.some(u=>cardOf(u).type==='Dragon');
  const protectedTarget=targets.some(u=>u.energy.includes('TEF/161')||(cardOf(u).type==='Fighting'&&u.energy.includes('POR/87'))||hasMiniTurnEffect(u,'attackProtection',state.turn));
  const ready=field(p).some(u=>candidateId(u)==='MEG/56'&&!missingEnergy(u,'P',state));
  const patch=p.hand.includes('PFL/94')&&p.discard.includes('MEE/13');
  const insufficient=q.active&&alakazamCounterDamage(state,p,q.active)<remainingHp(state,q.active);
  return (dragon?110:0)+(protectedTarget?110:0)+(!ready?45:0)+(insufficient?35:0)+(patch?45:0)+(p.hand.includes('JTG/151')?25:0);
}
function alakazamDudunsparcePlan(state,p,q,u){
  if(!q.active)return 0;
  const evolved=candidateId(u)==='JTG/121'?u:{...u,stack:[...u.stack,'JTG/121']};
  const hp=remainingHp(state,q.active);
  const variants=[evolved];
  if(!state.attached)for(const e of p.hand.filter(energy))variants.push({...evolved,energy:[...evolved.energy,e]});
  const power=Math.max(...variants.map(v=>guaranteedAttackDamage(state,p,q,v)));
  const count=field(q).filter(v=>cardOf(v).ruleBox&&(cardOf(v).prizeValue??1)>=2).length;
  const alternative=Math.max(0,...field(p).filter(v=>v!==u).map(v=>guaranteedAttackDamage(state,p,q,v)));
  const prizes=boxAttackPrizes(state,q.active);
  const drawNeed=p.hand.length<8&&p.deck.length>=4;
  if(power>=hp&&prizes>=p.prizes.length)return 900;
  if(power>=hp&&alternative<hp)return 650+(count>=3?30:0);
  if(power>=hp&&alternative>=hp)return 120;
  if(count>=4&&alternative<hp&&power>=180&&!drawNeed)return 380;
  return 0;
}
function alakazamGenesectValue(state,p,q){
  const ace=Object.keys(deckLists[q.deckId]??{}).filter(id=>cards[id]?.aceSpec&&remainingPublicCopies(state,q,id)>0);
  if(!ace.length)return 0;
  return Math.max(...ace.map(id=>cards[id].kind==='Special Energy'?180:id==='TWM/163'||id==='SSP/185'?state.turn<=4?155:65:100));
}
function alakazamBenchValue(state,p,q,id){
  const units=field(p);
  const lines=units.filter(u=>['Abra','Kadabra','Alakazam'].includes(cardOf(u).species)).length;
  const draw=units.filter(u=>cardOf(u).species==='Dunsparce'||cardOf(u).species==='Dudunsparce').length;
  const room=p.bench.filter(u=>!u).length;
  const reserve=Math.max(0,2-lines)+Math.max(0,1-draw);
  if(['MEG/54','TWM/80'].includes(id))return lines<2?180-lines*15:lines===2&&room>1?90:-20;
  if(id==='JTG/120')return draw===0?155:draw===1&&room>Math.max(0,2-lines)?110:-20;
  if(id==='JTG/56'){const n=units.filter(u=>candidateId(u)===id).length;const value=clefairyOpportunity(state,p,q);return room>reserve&&n===0&&value>=75?Math.min(190,value+20):room>reserve+1&&n===1&&value>=220?110:-20;}
  if(id==='SFA/40'){const v=alakazamGenesectValue(state,p,q);const tool=p.hand.includes('TWM/150')||p.hand.includes('JTG/151');return !units.some(u=>candidateId(u)===id)&&room>reserve&&v>0?Math.round(v*(tool?1:.35)):-20;}
  if(id==='ASC/142')return !units.some(u=>candidateId(u)===id)&&room>reserve&&p.hand.length<=4?70:-20;
  return -20;
}

function boxSupporterValue(state,p,q,id){
  if(!p.active||!q.active)return 50;
  const units=field(p),rule=cards[id].rule;
  if(rule==="Boss's Orders"){
    const current=standardGustValue(state,p,q,q.active);
    const best=Math.max(0,...benched(q).map(u=>standardGustValue(state,p,q,u)));
    return best>current+40&&best>=350?440:best>current+70?190:35;
  }
  if(rule==='Crispin'){
    const types=Object.keys(deckLists[p.deckId]??{}).filter(e=>basicEnergy(e)&&remainingPublicCopies(state,p,e)>0);
    const gain=Math.max(0,...units.flatMap(u=>types.map(e=>attachmentValue(state,p,q,u,e,'pro'))));
    return 120+Math.min(240,gain)+(state.attached?0:35);
  }
  if(rule==='Cyrano'){
    const missing=['TWM/25','SSP/76','MEG/104'].filter(x=>!units.some(u=>candidateId(u)===x)&&!p.hand.includes(x)).length;
    return 90+missing*95+(p.bench.some(u=>!u)?30:0);
  }
  if(rule==='Judge')return q.deckId==='alakazam-clefairy'&&q.hand.length>=7?420:q.hand.length>=7&&p.hand.length<=4?290:80;
  if(rule==="Ciphermaniac's Codebreaking")return candidateId(p.active)==='MEG/104'&&p.runErrandTurn!==state.turn&&!p.hand.some(energy)?340:75;
  return 60;
}
function alakazamRecoveryValue(state,p,q,id){
  if(id==='MEE/13'){
    const patch=p.hand.includes('PFL/94')&&benched(p).some(u=>alakazamPatchPlan(state,p,q,u)>100);
    if(state.attached)return 0;
    if(p.hand.some(energy))return 30;
    const ready=field(p).some(u=>['MEG/54','TWM/80','MEG/55','MEG/56','JTG/56'].includes(candidateId(u))&&missingEnergy(u,candidateId(u)==='JTG/56'?'PC':'P',state)>0);
    return ready?(patch&&p.discard.filter(x=>x===id).length===1?110:250):50;
  }
  if(!pokemon(id))return 0;
  const value=alakazamSearchValue(state,p,q,id)??0;
  const compatible=field(p).some(u=>nextStage(p,u)===id&&!p.hand.includes(id));
  return value+(compatible?65:0);
}
function alakazamSearchValue(state,p,q,id){
  const units=field(p),copies=p.hand.filter(x=>x===id).length;
  const count=ids=>units.filter(u=>ids.includes(candidateId(u))).length;
  const eligible=u=>u.putOnTurn===undefined||u.putOnTurn<state.turn;
  const abra=units.filter(u=>['MEG/54','TWM/80'].includes(candidateId(u)));
  const kadabra=units.filter(u=>candidateId(u)==='MEG/55');
  if(id==='MEG/55')return 90+Math.max(0,abra.length-copies)*105+(abra.some(eligible)&&!copies?80:0)-copies*45;
  if(id==='MEG/56')return 70+Math.max(0,kadabra.length-copies)*110+(kadabra.some(eligible)&&!copies?80:0)+(p.hand.includes('MEG/125')&&abra.some(eligible)&&!copies?160:0)-copies*40;
  if(id==='TEF/129')return 65+Math.max(0,count(['JTG/120'])-copies)*120+(p.hand.length<8?30:0)-copies*45;
  if(id==='JTG/121')return Math.max(10,...units.filter(u=>candidateId(u)==='JTG/120').map(u=>alakazamDudunsparcePlan(state,p,q,u)*.45))-copies*100;
  if(basic(id))return Math.max(15,alakazamBenchValue(state,p,q,id)+50)-copies*65;
  if(energy(id)){
    const values=units.map(u=>attachmentValue(state,p,q,u,id,'pro'));
    const best=Math.max(0,...values);
    const spare=p.hand.filter(energy).length;
    return 35+Math.min(180,best*.6)+(id==='POR/88'&&p.bench.some(v=>!v)?55:0)+(id==='TEF/161'&&q.deckId==='dragapult-hammers'?30:0)+(id==='SSP/191'&&p.deck.length>=5?35:0)-spare*50-copies*15;
  }
  return null;
}
function chooseCard(state, player, opponent, id, strategy) {
  const c = cards[id];
  const fieldCards = field(player);
  const duplicates = player.hand.filter(card => card === id).length;
  if(state.format==='standard'&&player.deckId==='ns-zoroark'&&strategy!=='easy'){
    const v=zoroarkSearchValue(state,player,opponent,id);
    if(v!==null)return v;
  }
  if(state.format==='standard'&&player.deckId==='mega-excadrill'&&strategy!=='easy'){
    const v=excadrillSearchValue(state,player,opponent,id);
    if(v!==null)return v;
  }
  if(state.format==='standard'&&player.deckId==='hydrapple'&&strategy!=='easy'){
    const v=hydrappleSearchValue(state,player,opponent,id);
    if(v!==null)return v;
  }
  if(state.format==='standard'&&player.deckId==='alakazam-clefairy'&&strategy!=='easy'){
    const v=alakazamSearchValue(state,player,opponent,id);
    if(v!==null)return v;
  }
  if(state.format==='standard'&&player.deckId==='dragapult-hammers'&&strategy!=='easy'&&c.kind==='Supporter')return dragapultSupporterValue(state,player,opponent,id)-duplicates*100;
  if(state.format==='standard'&&player.deckId==='basic-box'&&strategy!=='easy'&&c.kind==='Supporter')return boxSupporterValue(state,player,opponent,id)-duplicates*85;
  if(state.format==='standard'&&player.deckId==='slowking'&&strategy!=='easy'){
    const lines=fieldCards.filter(u=>['SCR/57','SCR/58'].includes(candidateId(u)));
    const basics=lines.filter(u=>candidateId(u)==='SCR/57').length;
    const copyUser=lines.find(u=>candidateId(u)==='SCR/58'&&academyCopyReady(state,{...player,active:u}));
    if(copyUser&&opponent.active&&(state.stadium?.id==='SFA/54'||player.hand.includes('SFA/54'))&&!state.usedStadium?.has('SFA/54')&&pokemon(id)&&!c.ruleBox){
      const projected={...player,active:copyUser};
      const current=Math.max(0,...player.hand.map(x=>slowkingTemplateValue(state,projected,opponent,x)),slowkingTemplateValue(state,projected,opponent,player.knownTop?.[0]));
      const value=slowkingTemplateValue(state,projected,opponent,id);
      if(value>=160&&value>current+100)return 400+Math.min(300,value*.3);
    }
    if(id==='SCR/58')return basics>duplicates?310-duplicates*40:55-duplicates*35;
    if(id==='SCR/57')return lines.length+duplicates<2?280-duplicates*30:lines.length+duplicates<3&&player.bench.filter(u=>!u).length>1?155-duplicates*25:35-duplicates*20;
    if(id==='MEE/13'||id==='POR/88'||id==='TWM/166'){
      const gap=lines.some(u=>missingEnergy(u,'PC',state)>0);
      return gap&&!player.hand.some(energy)?240:gap?100-duplicates*25:25-duplicates*15;
    }
    if(id==='SFA/54'&&state.stadium?.id!=='SFA/54'&&!duplicates)return 260;
    if(id==='PFL/94'&&player.discard.includes('MEE/13')&&lines.some(u=>u!==player.active&&missingEnergy(u,'PC',state)>0)&&!duplicates)return 350;
    if(id==='TEF/145'&&!state.supporter&&!duplicates&&lines.some(u=>candidateId(u)==='SCR/58'&&!missingEnergy(u,'PC',state)))return 360;
    if(id==='SFA/63'&&!duplicates&&lines.some(u=>!u.tool&&u.energy.length))return 240;
  }
  if (basic(id)) {
    const unit = fromCard(id, player.index);
    let priority = unitValue(state, player, opponent, unit, strategy);
    if (fieldCards.some(p => cardOf(p).species === c.species)) priority -= 16;
    if (id === 'MEG/74' && cone(player, 'Solrock') && !cone(player, 'Lunatone')) priority += 52;
    if (id === 'MEG/75' && cone(player, 'Lunatone') && !cone(player, 'Solrock')) priority += 58;
    if (id === 'DLR/2' && !cone(player, 'Surskit') && player.hand.includes('DLR/3')) priority += 33;
    if (id === 'BRS/126' && player.deckId === 'fire' && benched(player).length >= 1) priority -= 11;
    if (id === 'BRS/21' && player.hand.includes('BRS/144')) priority += 12;
    if (!benched(player).length) priority += 8;
    return priority - duplicates * 10;
  }
  if (pokemon(id)) {
    const compatible = fieldCards.some(u => nextStage(player, u) === id);
    const rareCandy = player.hand.some(x => cards[x].rule === 'Rare Candy');
    const ready = compatible || (rareCandy && fieldCards.some(u => nextStage(player, fromCard(nextStage(player, u) ?? candidateId(u), player.index)) === id));
    return 11 + signatureValue(player, id) + (ready ? 54 : 0) - duplicates * 22;
  }
  if (energy(id)) {
    const same = player.hand.filter(x => energy(x) && cards[x].type === c.type).length;
    return 23 + (player.hand.some(energy) ? 2 : 43) - same * 13;
  }
  if (c.rule === 'Rare Candy') return 9 + (player.hand.some(x => pokemon(x) && cards[x].stage === 2) ? 37 : 0) - duplicates * 18;
  if (['Team Rocket\'s Petrel', 'Brock\'s Scouting', 'Lillie\'s Determination', "Professor's Research", 'Barry', 'Cheren', 'Hilda'].includes(c.rule)) return 41 - duplicates * 12;
  if (id === 'ASC/203') return 23 + (state.supporter?.startsWith('Team Rocket') ? 34 : 0) - duplicates * 10;
  if (id === 'BRS/144') return 32 + (player.discard.some(x => cards[x].type === 'Fire') ? 15 : 0) - duplicates * 15;
  return 18 - duplicates * 7;
}

function bestAttack(state, player, opponent, unit, { includeUnready = false, moved = false } = {}) {
  const attacker = moved ? { ...unit, movedTurn: state.turn } : unit;
  return Math.max(0, ...cardOf(attacker).attacks.map((a, i) => {
    if ((!moved && miniAttackLocked(attacker, i, state.turn)) || (!includeUnready && missingEnergy(attacker, a.cost,state))) return 0;
    return attackValue(state, player, attacker, a, i, opponent);
  }));
}

// Score a direct attachment plus one legal manual attachment, or a Grass
// attachment via an available Teal Mask and Energy Switch.
function dragapultEnergyPairValue(state,p,q,u,first,second){
  if(!first||!q.active)return 0;
  const cid=candidateId(u);
  const charged={...u,energy:[...u.energy,first]};
  let value=attachmentValue(state,p,q,u,first,'pro');
  if(['ASC/158','ASC/159','ASC/160'].includes(cid)){
    const gap=missingEnergy(u,'RP',state);
    const next=missingEnergy(charged,'RP',state);
    const options=state.attached?[]:[...p.hand.filter(energy),...(second?[second]:[])];
    const final=Math.min(next,...options.map(e=>missingEnergy({...charged,energy:[...charged.energy,e]},'RP',state)));
    value+=(gap-next)*45+(next-final)*35;
    if(gap>0&&final===0)value+=cid==='ASC/160'?180:cid==='ASC/159'?100:45;
  }
  return value;
}
function boxEnergyPairValue(state,p,q,u,first,second){
  if(!first||!q.active)return 0;
  const charged={...u,energy:[...u.energy,first]};
  const before=guaranteedAttackDamage(state,p,q,u);
  const hp=remainingHp(state,q.active);
  const candidates=[charged];
  const manual=!state.attached?[...p.hand.filter(energy),...(second?[second]:[])]:[];
  for(const e of manual)candidates.push({...charged,energy:[...charged.energy,e]});
  if(p.hand.some(id=>cards[id]?.rule==='Energy Switch')&&field(p).some(v=>v!==u&&candidateId(v)==='TWM/25'&&v.energy.includes('MEE/9'))){
    for(const e of candidates.slice())candidates.push({...e,energy:[...e.energy,'MEE/9']});
  }
  const power=Math.max(...candidates.map(v=>guaranteedAttackDamage(state,p,q,v)));
  return attachmentValue(state,p,q,u,first,'pro')+Math.max(0,Math.min(power,hp)-Math.min(before,hp))*.7+(power>=hp&&before<hp?180:0);
}
function boxTransferValue(state,p,q,from,index,to){
  const id=from.energy[index];
  if(!id||!basicEnergy(id)||from===to)return -1000;
  const stripped={...from,energy:from.energy.filter((_,i)=>i!==index)};
  const charged={...to,energy:[...to.energy,id]};
  const before=bestAttack(state,p,q,to),after=bestAttack(state,p,q,charged);
  const loss=Math.max(0,bestAttack(state,p,q,from)-bestAttack(state,p,q,stripped));
  const hp=q.active?remainingHp(state,q.active):Infinity;
  const gap=Math.max(0,...cardOf(to).attacks.map(a=>missingEnergy(to,a.cost,state)-missingEnergy(charged,a.cost,state)));
  return (after-before)*.8+gap*35-loss*(from===p.active?1.5:.8)+(after>=hp&&before<hp?180:0)+(to===p.active&&gap?30:0)-(gap===0?80:0)+(candidateId(from)==='TWM/25'&&from.energy.length>3?45:0);
}
function boxBestTransfer(state,p,q,from,index){
  return Math.max(-1000,...field(p).filter(to=>to!==from).map(to=>boxTransferValue(state,p,q,from,index,to)));
}

function attachmentValue(state, player, opponent, unit, id, strategy) {
  const unready = bestAttack(state, player, opponent, unit);
  const withEnergy = { ...unit, energy: [...unit.energy, id] };
  const newlyReady = bestAttack(state, player, opponent, withEnergy);
  const upgrade = Math.max(...cardOf(unit).attacks.map(a => missingEnergy(unit, a.cost,state) - missingEnergy(withEnergy, a.cost,state)));
  const target = nextStage(player, unit);
  let points = Math.max(0, newlyReady - unready) * 0.62 + upgrade * 20 + (active(state, unit) ? 14 : 0);
  if (strategy === 'setup' && target && !active(state, unit)) points += 18;
  if (target && player.hand.includes(target)) points += 8;
  if (unit.energy.length) points -= 4 * unit.energy.length;
  if (strategy === 'easy') points += active(state, unit) ? 20 : -12;
  if (strategy === 'pro') {
    points += (planningPower(state, player, opponent, withEnergy) - planningPower(state, player, opponent, unit)) * .65;
    if (publicThreat(state, opponent, unit) >= remainingHp(state, unit) && newlyReady < remainingHp(state, opponent.active) &&
      (benched(player).length || !active(state, unit))) points -= 45;
    if (player.deckId === 'bug-out' && (bugReserves.has(candidateId(unit)) || candidateId(unit) === 'DLR/28')) points -= 42;
  }
  if(state.format==='standard'&&player.deckId==='mega-lucario'&&strategy!=='easy'){
    const cid=candidateId(unit),gap=cost=>missingEnergy(unit,cost,state)-missingEnergy(withEnergy,cost,state);
    if(['MEG/76','MEG/77'].includes(cid))points+=gap('FF')>0?145+(cid==='MEG/77'?40:0)+(active(state,unit)?30:0):-220;
    else if(cid==='MEG/75')points+=gap('F')>0&&field(player).some(u=>candidateId(u)==='MEG/74')?110:-180;
    else if(['MEG/72','MEG/73','TWM/112','JTG/121'].includes(cid))points+=gap(cid==='JTG/121'?'C':cid==='TWM/112'?'FCC':'FFF')>0?45:-160;
    else points-=180;
    if(id==='POR/87'&&['MEG/76','MEG/77'].includes(cid)&&gap('FF')>0)points+=45;
    // Reward a newly reachable knockout, including a one-prize backup attacker.
    if(opponent.active&&active(state,unit)&&upgrade>0){
      const hp=remainingHp(state,opponent.active);
      if(unready<hp&&newlyReady>=hp)points+=180;
    }
    // Avoid investing in a doomed bench attacker when another attacker can be prepared.
    if(!active(state,unit)&&publicThreat(state,opponent,unit)>=remainingHp(state,unit)
      &&field(player).some(v=>v!==unit&&['MEG/76','MEG/77','MEG/75','MEG/72','MEG/73','TWM/112'].includes(candidateId(v))))points-=55;

  }
  if(state.format==='standard'&&player.deckId==='hydrapple'&&strategy!=='easy'){
    points+=hydrappleAttachmentPlan(state,player,opponent,unit,id);
    if(candidateId(unit)==='TWM/25'&&player.hand.filter(x=>basicEnergy(x)).length===1)points-=25;
  }
  if(state.format==='standard'&&player.deckId==='ns-zoroark'&&strategy!=='easy'){
    const cid=candidateId(unit),gap=cost=>missingEnergy(unit,cost,state)-missingEnergy(withEnergy,cost,state);
    if(['JTG/97','JTG/98'].includes(cid)){
      points+=gap('DD')>0?140+(cid==='JTG/98'?45:0)+(active(state,unit)?25:0)+(!missingEnergy(withEnergy,'DD',state)?80:0):-230;
    }else if(cid==='TWM/95')points+=!unit.energy.some(e=>providesMiniEnergy(unit,e,'D'))?155:-230;
    else if(cid==='SFA/39')points+=gap('DD')>0&&opponent.prizes.length<=3?120:-130;
    else points-=220;
  }
  if(state.format==='standard'&&player.deckId==='slowking'&&strategy!=='easy'){
    const cid=candidateId(unit),isActive=active(state,unit);
    const gap=cost=>missingEnergy(unit,cost,state)-missingEnergy(withEnergy,cost,state);
    if(['SCR/57','SCR/58'].includes(cid)){
      if(gap('PC')>0){
        points+=115+(cid==='SCR/58'?45:0)+(isActive?20:0)+(missingEnergy(withEnergy,'PC',state)===0?80:0);
        const lead=player.active;
        if(!isActive&&lead&&candidateId(lead)==='SCR/58'&&!missingEnergy(lead,'PC',state)){
          const threatened=publicThreat(state,opponent,lead)>=remainingHp(state,lead);
          const kyuremPlanned=player.knownTop?.[0]==='SFA/47'&&slowkingTemplateValue(state,player,opponent,'SFA/47')>=160;
          const kyuremAvailable=player.hand.includes('SFA/47')&&state.stadium?.id==='SFA/54'&&!state.usedStadium?.has('SFA/54')&&slowkingTemplateValue(state,player,opponent,'SFA/47')>=220;
          const otherReady=benched(player).some(v=>v!==unit&&candidateId(v)==='SCR/58'&&!missingEnergy(v,'PC',state));
          points+=otherReady?25:threatened||kyuremPlanned||kyuremAvailable?160:55;
          if(!otherReady&&!missingEnergy(withEnergy,'PC',state))points+=65;
        }
      }
      else points-=200;
      if(id==='POR/88'&&gap('PC')>0)points+=field(player).filter(u=>['SCR/57','SCR/58'].includes(candidateId(u))).length<2?95:35;
      if(id==='TWM/166'&&gap('PC')>0&&unit.energy.some(e=>providesMiniEnergy(unit,e,'P',state)))points+=85+(unit.tool==='SFA/63'?65:0);
      if(gap('PC')>0&&id==='MEE/13'&&unit.energy.includes('TWM/166')&&unit.tool==='SFA/63')points+=65;
    }else if(cid==='MEG/104'){
      if(gap('CCC')>0)points+=isActive?55:15;
      else points-=180;
      if(id==='POR/88')points-=100;
    }else if(cid==='TWM/95'){
      const damaged=field(player).some(u=>u.damage>=30);
      const ready=field(player).some(u=>candidateId(u)==='SCR/58'&&!missingEnergy(u,'PC',state));
      points+=cards[id].type==='Darkness'&&!unit.energy.some(e=>providesMiniEnergy(unit,e,'D'))?(damaged&&ready?245:ready?180:100):-180;
    }else if(cid==='JTG/56'&&field(opponent).some(u=>cardOf(u).type==='Dragon')){
      const ready=missingEnergy(withEnergy,'PC',state)===0;
      const ko=opponent.active&&bestAttack(state,player,opponent,withEnergy,{moved:true})>=remainingHp(state,opponent.active);
      const mainReady=field(player).some(u=>candidateId(u)==='SCR/58'&&!missingEnergy(u,'PC',state));
      points+=gap('PC')>0?90+(ready&&ko&&!mainReady?240:0)+(!mainReady?45:0):-180;
    }else points-=180;
  }
  if(state.format==='standard'&&player.deckId==='basic-box'&&strategy!=='easy'){
    const cid=candidateId(unit),isActive=active(state,unit);
    const gap=cost=>missingEnergy(unit,cost,state)-missingEnergy(withEnergy,cost,state);
    const ready=cost=>missingEnergy(withEnergy,cost,state)===0;
    const costs={'MEG/104':'CCC','TWM/25':'GGG','JTG/56':'PC','TEF/25':'GGC','SSP/111':'FC','SSP/56':'WWC','TWM/64':'WCC','TEF/123':'LF','SSP/76':'PPC'};
    const cost=costs[cid];
    if(cost&&gap(cost)>0){
      points+=45+(ready(cost)?65:0)+(isActive?20:0);
      if(cid==='MEG/104')points+=opponent.deckId==='mega-lucario'?5:65;
      if(cid==='TWM/25'&&cards[id].type==='Grass')points-=65;
      if(cid==='JTG/56'&&field(opponent).some(u=>cardOf(u).type==='Dragon'))points+=85;
      if(cid==='SSP/76'&&cards[id].type==='Psychic'){
        const fairy=field(player).some(u=>candidateId(u)==='JTG/56');
        const dragon=field(opponent).some(u=>cardOf(u).type==='Dragon');
        const psychicWeak=field(opponent).some(u=>cardOf(u).weakness==='Psychic');
        if((fairy&&dragon)||psychicWeak)points+=75+(ready(cost)?55:0);
      }
      if(opponent.active&&cardOf(opponent.active).weakness===cardOf(unit).type)points+=70;
      if(cid==='TEF/123')points+=30;
      if(cid==='TWM/64'&&unit.energy.length===0&&opponent.active&&cardOf(opponent.active).retreat>=2&&!nextStage(opponent,opponent.active)&&cardOf(opponent.active).attacks.every(a=>missingEnergy(opponent.active,a.cost,state)>1)&&!matchupHas(state,opponent,c=>['Switch','Switch Cart','Escape Rope'].includes(c?.rule)))points+=95;
    }else if(cid==='TWM/25'&&cards[id].type==='Grass')points+=10;
    else points-=170;
    if(cards[id].type==='Grass'&&cid!=='TWM/25'&&player.deck.length>1&&field(player).some(u=>candidateId(u)==='TWM/25')&&player.hand.filter(e=>basicEnergy(e)&&cards[e].type==='Grass').length===1)points-=40;
  }
  if(state.format==='standard'&&player.deckId==='alakazam-clefairy'&&strategy!=='easy'){
    const cid=candidateId(unit),isActive=active(state,unit);
    const gap=cost=>missingEnergy(unit,cost,state)-missingEnergy(withEnergy,cost,state);
    if(['MEG/54','TWM/80','MEG/55','MEG/56'].includes(cid)){
      if(gap('P')>0)points+=100+(cid==='MEG/56'?70:cid==='MEG/55'?35:0)+(isActive?30:0);
      else points-=250;
      if(id==='POR/88'&&gap('P')>0)points+=25;
    }else if(cid==='JTG/56'){
      const dragons=field(opponent).some(u=>cardOf(u).type==='Dragon');
      if(gap('PC')>0){
        points+=Math.min(175,25+clefairyOpportunity(state,player,opponent)*.65);
        if(!isActive&&player.hand.includes('PFL/94')&&player.discard.includes('MEE/13')&&missingEnergy(withEnergy,'PC',state)>0&&!missingEnergy({...withEnergy,energy:[...withEnergy.energy,'MEE/13']},'PC',state))points+=95;
      }
      else points-=250;
      if(dragons&&opponent.active&&cardOf(opponent.active).type==='Dragon'&&missingEnergy(withEnergy,'PC',state)===0)points+=80;
    }else if(cid==='JTG/121'||cid==='JTG/120'&&player.hand.includes('JTG/121')){
      const plan=alakazamDudunsparcePlan(state,player,opponent,unit);
      if(gap('C')>0)points+=plan>=650?160:plan>=380?80:15;
      else if(gap('CCC')>0&&cid==='JTG/121'&&newlyReady>=remainingHp(state,opponent.active)&&unready<remainingHp(state,opponent.active))points+=100;
      else points-=250;
    }else{
      const immediateKO=isActive&&opponent.active&&newlyReady>=remainingHp(state,opponent.active)&&unready<remainingHp(state,opponent.active);
      if(!immediateKO)points-=220;
    }
    if(id==='SSP/191'&&player.deck.length>=4)points+=35;
  }
  if(state.format==='standard'&&player.deckId==='dragapult-hammers'&&strategy!=='easy'){
    const cid=candidateId(unit);
    const type=cards[id].type;
    const isActive=active(state,unit);
    if(['ASC/158','ASC/159','ASC/160'].includes(cid)){
      const gap=missingEnergy(unit,'RP',state)-missingEnergy(withEnergy,'RP',state);
      if(gap>0)points+=85+(cid==='ASC/160'?35:cid==='ASC/159'?20:0)+(isActive?25:0)+(missingEnergy(withEnergy,'RP',state)===0?80:0);
      else points-=110;
    }else if(cid==='ASC/99'){
      const dark=unit.energy.some(e=>providesMiniEnergy(unit,e,'D'));
      const supply=dragapultAdrenaSupply(state,player,opponent);
      const useful=Math.max(0,supply.available+supply.generated-30*supply.charged);
      const future=Math.max(0,supply.surviving-30*supply.charged);
      points+=type==='Darkness'&&!dark?(useful>=30?170:useful>=10?95:future>=20?100:supply.oneShot?-160:15):-120;
    }else if(cid==='JTG/121'||cid==='TEF/128'&&player.hand.includes('JTG/121')){
      const opportunity=dudunsparceOpportunity(state,player,opponent);
      points+=unit.energy.length===0&&opportunity>=150?opportunity-50:-150;
    }else if(cid==='ASC/16')points-=180;
    else points-=55;
  }
  if(state.format==='standard'&&player.deckId==='mega-excadrill'&&strategy!=='easy'&&cards[id].type==='Metal'){
    const cid=candidateId(unit);
    const n=unit.energy.filter(e=>providesMiniEnergy(unit,e,'M')).length;
    const isActive=active(state,unit);
    const hp=opponent.active?remainingHp(state,opponent.active):Infinity;
    const safe=!opponent.active||publicThreat(state,opponent,unit)<remainingHp(state,unit);
    const currentKO=isActive&&unready>=hp;
    const newKO=isActive&&newlyReady>=hp&&!currentKO;
    if(cid==='PBL/65'){
      const threshold=opponent.active&&damageAmount(state,unit,opponent.active,200)<hp&&damageAmount(state,unit,opponent.active,330)>=hp;
      if(n<3)points+=100+(isActive?45:0);
      else if(n<5)points+=threshold?100+(isActive?40:0)+(n===4&&isActive?160:0):safe?15:-75;
      else points-=110;
      if(currentKO)points-=140;
      if(newKO)points+=180;
      if(!safe&&!newKO)points-=85;
    }else if(cid==='PBL/46'){
      points+=n<3?85:n<5&&safe?30:-85;
      if(!safe&&!newKO)points-=75;
    }else if(cid==='CRI/61'){
      points+=n<1?85:n<4?90:-100;
      if(currentKO)points-=120;
      if(newKO)points+=150;
      if(!safe&&!newKO)points-=70;
    }else if(cid==='TEF/114'){
      const reserve=player.hand.includes('CRI/61')&&field(player).filter(v=>candidateId(v)==='TEF/114').length>=3;
      points+=reserve&&safe&&n<4?55:-100;
      if(newKO)points+=200;
    }else if(['TEF/113','BLK/67','ASC/142','DRI/10'].includes(cid)){
      if(!newKO)points-=isActive?45:100;
      if(!isActive&&n===0&&opponent.deckId==='basic-box'&&field(opponent).some(v=>candidateId(v)==='TWM/64'))points+=35;
    }
  }
  if (id === 'WHT/86' && (!active(state, unit) || newlyReady <= unready || state.turn === 1)) points -= 115;
  if (id === 'POR/88' && cardOf(unit).type === 'Psychic' && benched(player).length < 3) points += 24;
  if(state.format==='standard'&&player.deckId==='slowking'&&strategy!=='easy'&&id==='POR/88'&&cardOf(unit).type==='Psychic'){
    const units=field(player),room=player.bench.filter(u=>!u).length;
    const lines=units.filter(u=>['SCR/57','SCR/58'].includes(candidateId(u))).length;
    const needLine=lines<2&&remainingPublicCopies(state,player,'SCR/57')>0;
    const needLatias=!units.some(u=>candidateId(u)==='SSP/76')&&remainingPublicCopies(state,player,'SSP/76')>0;
    const needsMobility=units.some(u=>candidateId(u)==='MEG/104')&&needLatias;
    if(room>0&&(needLine||needsMobility))points+=Math.min(room,Number(needLine)+Number(needsMobility))*75+(state.turn<=2?65:0);
  }
  if (active(state, unit) && opponent.active && cardOf(opponent.active).type === cardOf(unit).weakness && remainingHp(state, unit) < 100) points -= strategy === 'setup' ? 23 : 10;
  return points;
}

// Only use public opponent information: deck archetype, discard, prizes and hand size.
function slowkingPreparedValue(state,p,q,u){
  const projected={...p,active:u};
  if(!academyCopyReady(state,projected))return 0;
  const known=slowkingTemplateValue(state,projected,q,p.knownTop?.[0]);
  const available=state.stadium?.id==='SFA/54'&&!state.usedStadium?.has('SFA/54')?Math.max(0,...p.hand.map(id=>slowkingTemplateValue(state,projected,q,id))):0;
  return Math.max(0,known,available);
}
function academyCopyReady(state,p){
  return p.active?.stack.at(-1)==='SCR/58' && state.turn!==1 &&
    !p.active.asleep && !p.active.paralyzed && !p.active.confused &&
    !miniAttackLocked(p.active,0,state.turn) &&
    !missingEnergy(p.active,cardOf(p.active).attacks[0].cost,state);
}
function slowkingCopyScore(state,p,q,id,index){
  if(!id||!p.active||!q.active||!pokemon(id)||cards[id].ruleBox||id==='SCR/58'&&index===0)return -10;
  const a=p.active,t=q.active;
  const prizes=(u,d)=>d>=remainingHp(state,u)&&remainingHp(state,u)>0?(cardOf(u).prizeValue??1):0;
  const scoreDamage=(u,d)=>{
    const hp=remainingHp(state,u),gained=prizes(u,d);
    const denial=gained?Math.min(90,engineDenialValue(state,q,u)*.5):0;
    const route=gained&&gained<p.prizes.length?Math.min(45,prizeRouteValue(p,q,u)):0;
    return Math.max(0,Math.min(d,hp))+110*gained+denial+route;
  };
  const score=(u,n)=>{const d=damageAmount(state,a,u,n);return prizes(u,d)>=p.prizes.length?10000+scoreDamage(u,d):scoreDamage(u,d);};
  const bench=benched(q);
  const counterTargets=state.stadium?.id==='PFL/85'?[]:bench.filter(u=>!hasMiniTurnEffect(u,'attackProtection',state.turn)&&!u.energy.includes('TEF/161')&&!(cardOf(u).type==='Fighting'&&u.energy.includes('POR/87')));
  // Losing all attached energy matters less when a replacement Slowking is ready.
  const backup=benched(p).some(u=>candidateId(u)==='SCR/58'&&!missingEnergy(u,cardOf(u).attacks[0].cost,state));
  const retained=a.energy.filter(e=>e==='TWM/166');
  const recoverable=[...p.discard,...a.energy].filter(basicEnergy);
  const restored=a.tool==='SFA/63'&&state.stadium?.id!=='TWM/153'&&recoverable.length?[recoverable.find(e=>cards[e].type==='Psychic')??recoverable[0]]:[]; 
  const recovery={...a,energy:[...retained,...restored]};
  const recoveryGap=missingEnergy(recovery,'PC',state);
  const reloadPenalty=Math.max(10,(backup?35:65+Math.max(0,a.energy.length-2)*20)-(recoveryGap===0?55:recoveryGap===1?25:0));
  if(id==='SFA/47'){
    const targets=field(q).map(u=>({u,d:damageAmount(state,a,u,110)}));
    let best=-reloadPenalty;
    for(let i=0;i<targets.length;i++)for(let j=i+1;j<=targets.length;j++)for(let k=j+1;k<=targets.length+1;k++){
      const picks=[targets[i],targets[j],targets[k]].filter(Boolean);
      const gained=picks.reduce((n,x)=>n+prizes(x.u,x.d),0);
      const value=picks.reduce((n,x)=>n+scoreDamage(x.u,x.d),0);
      best=Math.max(best,gained>=p.prizes.length?10000+value:value-reloadPenalty);
    }
    return best;
  }
  if(id==='DRI/78'&&index===1){
    const value=Math.max(0,...bench.filter(u=>cardOf(u).ruleBox&&(cardOf(u).prizeValue??1)>=2).map(u=>score(u,210)));
    return value>=10000?value:value-reloadPenalty;
  }
  if(id==='PBL/41'){
    const d=damageAmount(state,a,t,100),base=scoreDamage(t,d),gained=prizes(t,d);
    return Math.max(gained>=p.prizes.length?10000+base:base,...counterTargets.map(u=>{
      const value=base+scoreDamage(u,50);
      return gained+prizes(u,50)>=p.prizes.length?10000+value:value;
    }));
  }
  if(id==='POR/52'&&index===1){
    const direct=damageAmount(state,a,t,100),hp=remainingHp(state,t),self=remainingHp(state,a);
    const base=score(t,100);
    if(base>=10000)return base;
    const blocked=hasMiniTurnEffect(t,'attackProtection',state.turn)||t.energy.includes('TEF/161')||(cardOf(t).type==='Fighting'&&t.energy.includes('POR/87'));
    const escape=matchupHas(state,q,c=>['Switch','Switch Cart','Escape Rope','Wally\'s Compassion'].includes(c?.rule));
    const evolution=nextStage(q,t);
    const canEvolve=!!evolution&&remainingPublicCopies(state,q,evolution)>0;
    const gust=matchupHas(state,q,c=>c?.rule==="Boss's Orders"||c?.rule==='Counter Catcher');
    const brain=u=>['TWM/95','ASC/99'].includes(candidateId(u))&&u.energy.some(e=>providesMiniEnergy(u,e,'D'));
    const ownBrain=field(p).some(brain),enemyBrain=field(q).some(brain);
    const risk=enemyBrain?30:0;
    if(self<=70)return base-200;
    if(direct>=hp)return base-35;
    if(blocked)return base-65;
    const lock=escape||canEvolve?0.25:gust?0.65:0.9;
    const threat=publicThreat(state,q,a);
    const poison=Math.min(20,Math.max(0,hp-direct));
    const followup=ownBrain?30:0;
    const nextHp=hp-direct-poison-followup;
    // Only count follow-up templates actually in hand and a usable preparation route.
    const canPrepare=state.stadium?.id==='SFA/54'||p.hand.includes('SFA/54')||p.hand.includes('TEF/145');
    const metalReady=canPrepare&&p.hand.includes('CRI/61');
    const epitaffReady=canPrepare&&p.hand.includes('PBL/41');
    const kyuremReady=canPrepare&&p.hand.includes('SFA/47');
    const nextHit=Math.max(metalReady?damageAmount(state,a,t,300):0,epitaffReady?damageAmount(state,a,t,100):0,kyuremReady?damageAmount(state,a,t,110):0);
    const twoTurnKo=nextHp>0&&nextHp<=nextHit&&self>70+risk;
    const nextPrize=twoTurnKo?55*(cardOf(t).prizeValue??1)*lock:0;
    return base+poison+followup+nextPrize+lock*(Math.min(150,threat)+65)-(self<=70+risk?130:35)-risk;
  }
  if(id==='CRI/61'&&index===1){
    const metal=a.energy.filter(e=>providesMiniEnergy(a,e,'M')).length;
    const boosted=score(t,300);
    return Math.max(score(t,150),boosted-(boosted>=10000?0:Math.min(3,metal)*30));
  }
  return score(t,cards[id].attacks[index]?.damage??0);
}
function slowkingTemplateValue(state,p,q,id){
  if(!id||!pokemon(id)||cards[id].ruleBox)return -10;
  return Math.max(...cards[id].attacks.map((_,i)=>slowkingCopyScore(state,p,q,id,i)));
}
function academyCopyValue(id){
  return pokemon(id)&&!cards[id].ruleBox
    ? Math.max(0,...cards[id].attacks.map(a=>a.damage),id==='SFA/47'?110:0,id==='DRI/78'?100:0):0;
}
function academyResetRisk(p,q){
  const remaining=Object.entries(deckLists[q.deckId]??{}).reduce((n,[id,count])=>{
    const rule=cards[id]?.rule;
    if(rule==='Special Red Card'&&p.prizes.length>3)return n;
    if(!['Special Red Card','Judge','Unfair Stamp'].includes(rule))return n;
    if(rule==='Unfair Stamp'&&!p.lastOpponentTurnKnockout)return n;
    return n+Math.max(0,count-q.discard.filter(x=>x===id).length);
  },0);
  return remaining>0 && q.hand.length>=2 && p.hand.length>=2;
}
function academyProtectValue(state,p,q,id){
  if(!id||!academyResetRisk(p,q))return 0;
  const unique=p.hand.filter(x=>x===id).length===1;
  if(!unique)return 0;
  if(pokemon(id)&&cards[id].stage>0&&field(p).some(u=>cards[id].evolvesFrom===cardOf(u).species))return 95;
  if(energy(id)&&!state.attached)return 70;
  if(cards[id].aceSpec)return 110;
  if(cards[id].rule==='Rare Candy'&&p.hand.some(x=>pokemon(x)&&cards[x].stage===2))return 100;
  if(cards[id].kind==='Supporter'&&state.supporter)return 75;
  return 0;
}
function boardAdvantage(state,p,q){
  const strength=player=>field(player).reduce((sum,u)=>{
    const hp=remainingHp(state,u);
    const ready=Math.max(0,...cardOf(u).attacks.filter(a=>!missingEnergy(u,a.cost,state)).map(a=>a.damage));
    return sum+Math.max(0,hp)*.16+u.energy.length*12+ready*.45+cardOf(u).stage*12;
  },0);
  return strength(p)-strength(q)+(q.prizes.length-p.prizes.length)*45;
}
function actionValue(state, p, q, a, strategy) {
  switch (a.kind) {
    case 'end': return 0;
    case 'bench': {
      if(state.format==='standard'&&p.deckId==='mega-lucario'&&strategy!=='easy'){
        const value=lucarioBenchValue(state,p,q,a.card);
        return value>0?240+value:emergencyBench(state,p,q)?330:-10;
      }
      if(state.format==='standard'&&p.deckId==='hydrapple'&&strategy!=='easy'){
        const value=hydrappleBenchValue(state,p,q,a.card);
        return value>0?240+value:emergencyBench(state,p,q)?330:-10;
      }
      if(state.format==='standard'&&p.deckId==='ns-zoroark'&&strategy!=='easy'){
        const value=zoroarkBenchValue(state,p,q,a.card);
        return value>0?240+value:emergencyBench(state,p,q)?330:-10;
      }
      if(state.format==='standard'&&p.deckId==='slowking'&&strategy!=='easy'){
        const value=slowkingBenchValue(state,p,q,a.card);
        return value>0?240+value:emergencyBench(state,p,q)?330:-10;
      }
      if(state.format==='standard'&&p.deckId==='basic-box'&&strategy!=='easy'){
        if(a.card==='TEF/25'&&q.active&&p.active){
          const leaves=fromCard('TEF/25',p.index);
          const available=field(p).flatMap(u=>u.energy);
          const grass=available.filter(e=>providesMiniEnergy(leaves,e,'G'));
          const enough=grass.length>=2&&available.length>=3;
          const damage=damageAmount(state,leaves,q.active,180);
          const hp=remainingHp(state,q.active);
          const current=guaranteedAttackDamage(state,p,q,p.active);
          if(enough&&damage>=hp&&current<hp)return 850+(cardOf(q.active).prizeValue??1)*40;
          if(enough&&damage>current+80&&publicThreat(state,q,leaves)<remainingHp(state,leaves))return 410;
          return emergencyBench(state,p,q)?330:-25;
        }
        if(a.card==='SSP/56'){
          const hostile=state.stadium&&state.stadium.owner!==p.index&&state.stadium.id!=='SCR/131';
          const useful=hostile&&(!p.hand.includes('SCR/131')||state.playedStadium);
          const watchtower=state.stadium?.id==='DRI/180'&&field(p).some(u=>cardOf(u).type==='Colorless'&&cardOf(u).ability);
          return boxSelfStadiumRemoval(state,p,q)&&p.bench.some(u=>!u)?1700:watchtower&&(!p.hand.includes('SCR/131')||state.playedStadium)?1750:useful?490:emergencyBench(state,p,q)?330:-25;
        }
        const value=basicBoxBenchValue(state,p,q,a.card);
        return value>0?240+value:emergencyBench(state,p,q)?330:-10;
      }
      if(state.format==='standard'&&p.deckId==='alakazam-clefairy'&&strategy!=='easy'){
        const value=alakazamBenchValue(state,p,q,a.card);
        return value>0?240+value:emergencyBench(state,p,q)?330:-10;
      }
      if(state.format==='standard'&&p.deckId==='dragapult-hammers'&&strategy!=='easy'){
        const value=dragapultBenchValue(state,p,q,a.card);
        return value>0?240+value:emergencyBench(state,p,q)?330:-10;
      }
      if(state.format==='standard'&&p.deckId==='mega-excadrill'&&strategy!=='easy') {
        const value=excadrillBenchValue(state,p,q,a.card);
        return value>0?240+value:emergencyBench(state,p,q)?330:-10;
      }
      if (strategy === 'pro' && p.deckId === 'bug-out') {
        if (bugReserves.has(a.card)) {
          return emergencyBench(state, p, q) && !p.hand.some(id => basic(id) && !bugReserves.has(id)) ? 365 : -25;
        }
        if (a.card === 'DLR/2' && !cone(p, 'Surskit')) return 425;
        if (a.card === 'DLR/27' && !cone(p, 'Frillish') && !cone(p, 'Jellicent')) return 389;
      }
      if (!benched(p).length) return 330 + chooseCard(state, p, q, a.card, strategy);
      if (benched(p).length < 2) return 275 + chooseCard(state, p, q, a.card, strategy);
      const useful = ['MEG/74', 'MEG/75', 'DLR/2'].includes(a.card) && !cone(p, cards[a.card].species);
      return useful ? 245 : chooseCard(state, p, q, a.card, strategy) > 36 ? 175 : -2;
    }
    case 'evolve': {
      if(state.format==='standard'&&p.deckId==='mega-lucario'&&strategy!=='easy'){
        if(a.card==='MEG/77')return 850;
        if(a.card==='MEG/73')return 600;
      }
      if(state.format==='standard'&&p.deckId==='hydrapple'&&strategy!=='easy'){
        if(a.card==='MEG/10')return 950;
        if(a.card==='SCR/14')return 900;
        if(['MEG/9','TWM/18'].includes(a.card))return 650;
      }
      if(state.format==='standard'&&p.deckId==='ns-zoroark'&&strategy!=='easy'&&a.card==='JTG/98')return 590;
      if(state.format==='standard'&&p.deckId==='slowking'&&strategy!=='easy'&&a.card==='SCR/58')return 580;
      if(state.format==='standard'&&p.deckId==='alakazam-clefairy'&&strategy!=='easy'){
        if(a.card==='MEG/55')return 585;
        if(a.card==='MEG/56')return 575;
        if(a.card==='JTG/121')return alakazamDudunsparcePlan(state,p,q,a.target)>=380?alakazamDudunsparcePlan(state,p,q,a.target):-20;
        if(a.card==='TEF/129')return p.hand.includes('JTG/121')&&alakazamDudunsparcePlan(state,p,q,a.target)>=650?100:550;
      }
      if(state.format==='standard'&&p.deckId==='dragapult-hammers'&&strategy!=='easy'){
        if(a.card==='ASC/159')return 585;
        if(a.card==='ASC/160'){
          const others=field(p).filter(u=>u!==a.target&&candidateId(u)==='ASC/159').length;
          const evolved={...a.target,stack:[...a.target.stack,a.card]};
          const ready=missingEnergy(a.target,'RP',state)===0;
          const primary=active(state,a.target);
          const existing=field(p).some(u=>u!==a.target&&candidateId(u)==='ASC/160'&&!missingEnergy(u,'RP',state));
          const hp=remainingHp(state,a.target);
          const danger=publicThreat(state,q,a.target);
          const survives=publicThreat(state,q,evolved)<remainingHp(state,evolved);
          if(danger>=hp&&survives)return 680;
          if(primary&&(ready||!missingEnergy(a.target,'C',state)))return 620;
          if(ready&&!existing)return 590;
          if(ready&&others>=2)return 440;
          if(primary&&others>=1)return 420;
          return -20;
        }
        if(a.card==='JTG/121')return dudunsparceOpportunity(state,p,q)>=150?620:-20;
        if(a.card==='TEF/129')return 535;
      }
      if(state.format==='standard'&&p.deckId==='mega-excadrill'&&strategy!=='easy'){
        if(a.card==='TEF/114')return 580;
        if(a.card==='PBL/65')return 565;
        if(a.card==='CRI/61'){
          const engines=field(p).filter(u=>candidateId(u)==='TEF/114'&&u!==a.target).length;
          const evolved={...a.target,stack:[...a.target.stack,a.card]};
          const activeTarget=active(state,a.target);
          const ko=activeTarget&&q.active&&bestAttack(state,p,q,evolved)>=remainingHp(state,q.active);
          if(ko)return 375;
          if(engines<2)return -15;
          const ready=q.active&&guaranteedAttackDamage(state,p,q,evolved)>=remainingHp(state,q.active);
          const threatened=q.active&&publicThreat(state,q,a.target)>=remainingHp(state,a.target);
          const survives=q.active&&publicThreat(state,q,evolved)<remainingHp(state,evolved);
          if(ready||threatened&&survives)return 390;
          return bestAttack(state,p,q,evolved)>bestAttack(state,p,q,a.target)?365:-10;
        }
      }
      return strategy === 'pro' && holdEvolution(state, p, q, a) ? -9 : 510 + signatureValue(p, a.card);
    }
    case 'ability': {
      if(strategy!=='easy'&&a.card==='LOR/79')return p.deck.length>2?1600:p.deck.length===2?200:-20;
      if(strategy!=='easy'&&a.card==='FST/185')return p.deck.length>1?1250+Math.max(0,field(p).filter(u=>cardOf(u).fusionStrike).length-p.hand.length)*100:-20;
      if(state.format==='standard'){
        if(p.deckId==='mega-excadrill'&&strategy!=='easy'){
          if(a.card==='BLK/67')return excadrillEvolutionNeed(state,p)>0?1850:60;
          if(a.card==='TEF/114'){
            const expected=estimatedDeckHits(p,Math.min(4,p.deck.length),id=>id==='MEE/16');
            return expected>0?1350+Math.min(250,expected*100):-20;
          }
          if(a.card==='ASC/142')return p.deck.length>=4?1750:-20;
        }
        if(p.deckId==='dragapult-hammers'&&strategy!=='easy'&&a.card==='ASC/159')return p.deck.length>=3?1450:p.deck.length===2?360:-20;
        if(p.deckId==='dragapult-hammers'&&strategy!=='easy'&&a.card==='ASC/142')return p.deck.length>=4?1550:-20;
        if(strategy!=='easy'&&a.card==='ASC/159')return p.deck.length>=2?1450:p.deck.length?320:-20;
        if(p.deckId==='mega-lucario'&&strategy!=='easy'){
          if(a.card==='MEG/74')return p.deck.length>=4&&(state.attached||p.hand.filter(basicEnergy).length>=2||p.active&&candidateId(p.active)==='MEG/77'&&!missingEnergy(p.active,'F',state))?1350:220;
          if(a.card==='ASC/142')return p.deck.length>=4?1300:-20;
        }
        if(p.deckId==='hydrapple'&&strategy!=='easy'){
          if(a.card==='TWM/25'){
            if(p.deck.length<2)return -20;
            const last=p.hand.filter(x=>x==='MEE/9').length===1;
            const heal=field(p).some(u=>candidateId(u)==='SCR/14')&&field(p).some(u=>u.damage>=30&&publicThreat(state,q,u)>=remainingHp(state,u)&&publicThreat(state,q,u)<remainingHp(state,u)+30);
            if(last&&heal)return 1100;
            return 1500+Math.min(150,hydrappleAttachmentPlan(state,p,q,a.target,'MEE/9'));
          }
          if(a.card==='SCR/14')return 1250;
          if(a.card==='ASC/142')return p.deck.length>=4?1700:-20;
        }
        if(p.deckId==='ns-zoroark'&&strategy!=='easy'){
          if(a.card==='JTG/98'){
            if(p.deck.length<3||!p.hand.length)return -20;
            const best=Math.max(...p.hand.map(id=>zoroarkDiscardValue(state,p,q,id)??(36-chooseCard(state,p,q,id,strategy))));
            return best>=100?1550:p.hand.length<=4?1100:best>=0?850:best>=-100?350:-20;
          }
          if(a.card==='ASC/142')return p.deck.length>=4?1080:-20;
          if(a.card==='TWM/95')return 430;
          if(a.card==='SFA/39') {
            const best=Math.max(-100,...benched(p).filter(u=>cardOf(u).type==='Darkness'&&candidateId(u)!=='SFA/39').map(u=>zoroarkSwitchValue(state,p,q,u,true)));
            return best>=10000?1900:best>45?500+Math.min(250,best):-30;
          }
        }
        if(p.deckId==='slowking'&&strategy!=='easy'){
          if(a.card==='MEG/104')return p.deck.length>=3?(p.knownTop?.length>=2?1900:1500):-10;
          if(a.card==='ASC/142')return p.deck.length>=4?1950:-10;
        }
        if(p.deckId==='basic-box'&&strategy!=='easy'){
          if(a.card==='MEG/104')return p.deck.length>=3?(p.knownTop?.length>=2?1950:1500):-10;
          if(a.card==='TWM/25')return p.deck.length>=2?(p.hand.includes('TEF/145')&&p.active&&candidateId(p.active)==='MEG/104'&&p.runErrandTurn!==state.turn?1850:1450):-10;
          if(a.card==='ASC/142')return p.deck.length>=4?1900:-10;
        }
        if(p.deckId==='alakazam-clefairy'&&strategy!=='easy'){
          const hp=q.active?remainingHp(state,q.active):0;
          const hand=p.hand.length;
          const current=guaranteedAttackDamage(state,p,q,p.active);
          const counterKO=q.active&&alakazamCounterDamage(state,p,q.active)>=hp;
          const winning=current>=hp&&hp>0&&p.prizes.length<=(candidateId(p.active)==='MEG/56'?(cardOf(q.active).prizeValue??1):boxAttackPrizes(state,q.active));
          if(a.card==='MEG/55'||a.card==='MEG/56'){
            if(p.deck.length<2||winning)return -20;
            return p.deck.length>=3?1250:current<hp?580:90;
          }
          if(a.card==='TEF/129'){
            if(a.target===p.active&&!benched(p).length)return -20;
            if(p.deck.length<1||winning)return -20;
            if(a.target===p.active&&current>=hp)return -20;
            if(a.target.energy.length&&a.target!==p.active&&retreatCost(p.active,state)>p.active.energy.reduce((n,e)=>n+energyUnits(p.active,e,state).length,0)&&!counterKO)return 210;
            return p.deck.length<=3?1150:1050;
          }
          if(a.card==='ASC/142')return p.deck.length>=4&&!winning?1150:-20;
        }
        if(a.card==='TEF/129')return a.target===p.active&&benched(p).length===0?-10:p.hand.length<7?350:130;
        if(a.card==='SFA/39')return p.active.poison?-10:bestAttack(state,p,q,p.active)<40?250:-5;
        if(a.card==='TWM/95'||a.card==='ASC/99')return 380;
        if(a.card==='TEF/114'||a.card==='TWM/25'||a.card==='SCR/14')return 390;
        if(a.card==='JTG/98')return p.hand.length<=7?350:-4;
      }
      if (a.card === 'BRS/79') {
        if (remainingHp(state, a.target) <= 20) return -10;
        if (a.target.energy.filter(x => cards[x].type === 'Fighting').length >= 3) return -8;
        if (strategy === 'pro') {
          const danger = publicThreat(state, q, a.target);
          const ready = bestAttack(state, p, q, a.target);
          if (danger >= remainingHp(state, a.target) - 20 && ready >= remainingHp(state, q.active)) return -12;
          if (a.target.energy.length >= 2 && ready >= remainingHp(state, q.active)) return -8;
        }
        return p.deck.length ? 275 + Number(active(state, a.target)) * 34 : -4;
      }
      if (strategy === 'easy' && a.card === 'DLR/75' && bestAttack(state, p, q, p.active) >= remainingHp(state, q.active)) return -1;
      if (a.card === 'BRS/121') return p.hand.length >= 4 ? 225 : 311;
      if (a.card === 'TWM/38') return p.deck.length > 3 && p.hand.length < 8 ? 235 : -4;
      if (a.card === 'MEG/74') return p.deck.length > 3 && (p.hand.filter(energy).length >= 2 || state.attached || p.hand.length <= 2) ? 300 : -10;
      return 319;
    }
    case 'attach': {
      let value = attachmentValue(state, p, q, a.target, a.card, strategy);
      if (value < 1) return -1;
      if (p.hand.some(x => cards[x].rule === 'Kofu') && p.hand.length === 3 && value <= 27) return 110 + value;
      return 216 + value;
    }
    case 'tool':
      if(state.format==='standard'&&p.deckId==='basic-box'&&strategy!=='easy'&&a.card==='JTG/151'){
        if(candidateId(a.target)!=='JTG/56')return -100;
        const imminent=q.active&&publicThreat(state,q,a.target)>=remainingHp(state,a.target);
        const attacking=q.active&&guaranteedAttackDamage(state,p,q,a.target)>=remainingHp(state,q.active);
        const decisive=q.prizes.length===2;
        return 390+(imminent?120:0)+(attacking?70:0)+(decisive?180:0)+(a.target===p.active?45:0);
      }
      if(state.format==='standard'&&p.deckId==='slowking'&&strategy!=='easy'&&a.card==='SFA/63'){
        const cid=candidateId(a.target);
        if(!['SCR/57','SCR/58'].includes(cid))return -20;
        const ready=!missingEnergy(a.target,'PC',state);
        const danger=publicThreat(state,q,a.target)>=remainingHp(state,a.target);
        return (cid==='SCR/58'?330:260)+(a.target===p.active?60:0)+(a.target.energy.includes('TWM/166')?120:0)+(ready?80:0)-(danger&&a.target!==p.active?75:0);
      }
      if(state.format==='standard'&&p.deckId==='ns-zoroark'&&strategy!=='easy'&&a.card==='PRE/95'){
        const cid=candidateId(a.target);
        return cid==='JTG/98'?a.target.poison?540:350:cid==='SFA/39'?230:-20;
      }
      if(state.format==='standard'&&p.deckId==='alakazam-clefairy'&&strategy!=='easy'){
        const cid=candidateId(a.target);
        if(cid==='SFA/40'){
          const value=alakazamGenesectValue(state,p,q);
          if(value>0)return a.card==='TWM/150'?350+value:p.hand.includes('TWM/150')?100:300+value-(field(p).some(u=>candidateId(u)==='JTG/56'&&!u.tool)?160:0);
          return -20;
        }
        if(a.card==='JTG/151')return cid==='JTG/56'?400:-20;
        if(a.card==='TWM/150')return a.target===p.active&&q.active&&q.active.energy.length&&benched(q).length?325:-10;
      }
      return cardOf(a.target).retreat && (active(state, a.target) || !a.target.energy.length) ? 286 + cardOf(a.target).retreat : 170;
    case 'stadium':
      if(state.format==='standard'&&p.deckId==='mega-excadrill'&&strategy!=='easy'){
        const old=state.stadium?.id;
        const hostile=state.stadium?.owner===q.index;
        const removal=hostile?({'MEG/117':260,'SCR/131':240,'SFA/54':190,'PFL/85':90,'MEG/127':90,'JTG/152':200}[old]??90):0;
        const projected={...state,stadium:{id:a.card,owner:p.index}};
        const ko=(board,owner,enemy,u)=>enemy.active&&guaranteedAttackDamage(board,owner,enemy,u)>=remainingHp(board,enemy.active);
        const gain=p.active&&q.active&&!ko(state,p,q,p.active)&&ko(projected,p,q,p.active)?430:0;
        const ownRisk=field(p).some(u=>remainingHp(state,u)>0&&remainingHp(projected,u)<=0);
        const enemyKO=field(q).filter(u=>remainingHp(state,u)>0&&remainingHp(projected,u)<=0).length;
        if(a.card==='SSP/177'){
          const enemy=field(q).filter(u=>cardOf(u).stage===2).length;
          const own=field(p).filter(u=>cardOf(u).stage===2).length;
          return ownRisk?-100:gain+enemyKO*350+removal+enemy*85-own*75+(enemy?100:-90);
        }
        if(a.card==='DRI/180'){
          const blocked=field(q).filter(u=>cardOf(u).type==='Colorless'&&cardOf(u).ability).length;
          return removal+blocked*155+(blocked?100:-90);
        }
        if(a.card==='TWM/153'){
          const tools=field(q).filter(u=>u.tool).length;
          const ownTools=field(p).filter(u=>u.tool).length;
          const pearl=field(q).some(u=>candidateId(u)==='JTG/56'&&u.tool==='JTG/151');
          return removal+gain+tools*100-ownTools*100+(pearl?170:0)+(tools?80:-90);
        }
      }
      if(state.format==='standard'&&p.deckId==='dragapult-hammers'&&strategy!=='easy'&&a.card==='MEG/127'){
        const old=state.stadium?.id;
        if(old==='PFL/85'&&field(p).some(u=>candidateId(u)==='ASC/160'))return 1250;
        if(old&&old!=='MEG/127'&&state.stadium.owner===q.index)return 480;
        const enemyRoom=q.bench.filter(u=>!u).length;
        const ownRoom=p.bench.filter(u=>!u).length;
        const ownBasics=p.hand.filter(id=>basic(id)&&cards[id].type!=='Darkness').length;
        const ownAdrena=field(p).some(u=>candidateId(u)==='ASC/99'&&u.energy.some(e=>cards[e]?.type==='Darkness'));
        const enemyAdrena=field(q).some(u=>['ASC/99','TWM/95'].includes(candidateId(u))&&u.energy.some(e=>cards[e]?.type==='Darkness'));
        if(enemyAdrena&&!ownAdrena)return -15;
        if(!enemyRoom&&!ownAdrena)return -20;
        if(ownRoom&&ownBasics&&!ownAdrena)return 90;
        return enemyRoom||ownAdrena?390:-10;
      }
      if(state.format==='standard'&&p.deckId==='hydrapple'&&strategy!=='easy'&&a.card==='MEG/117')return hydrappleForestValue(state,p,q);
      if(state.format==='standard'&&p.deckId==='ns-zoroark'&&strategy!=='easy'){
        if(a.card==='JTG/152'){
          const benefit=p.active&&cardOf(p.active).species.startsWith("N's ")&&benched(p).length;
          const locked=p.active&&miniAttackLocked(p.active,0,state.turn);
          const useful=Math.max(-100,...benched(p).map(u=>zoroarkSwitchValue(state,p,q,u,false)));
          return benefit&&locked&&useful>45?1250:benefit&&useful>45?650:state.stadium?.owner===q.index?390:benefit?300:-20;
        }
        if(a.card==='DRI/180'){
          const blocked=field(q).filter(u=>cardOf(u).type==='Colorless'&&cardOf(u).ability).length;
          const own=field(p).filter(u=>cardOf(u).type==='Colorless'&&cardOf(u).ability).length;
          const castle=state.stadium?.id==='JTG/152'&&p.active&&miniAttackLocked(p.active,0,state.turn);
          return castle?-40:blocked*170-own*70+(state.stadium?.owner===q.index?240:0)+(blocked?100:-50);
        }
      }
      if(state.format==='standard'&&p.deckId==='basic-box'&&strategy!=='easy'&&a.card==='SCR/131'){
        const tera=field(p).some(u=>cardOf(u).tera);
        const enemyTera=field(q).some(u=>cardOf(u).tera);
        return tera&&benched(p).length>=4?460:tera&&!enemyTera?380:state.stadium&&state.stadium.owner!==p.index&&tera?310:-10;
      }
      if(state.format==='standard'&&p.deckId==='alakazam-clefairy'&&strategy!=='easy'&&a.card==='PFL/85'){
        const phantom=nextTurnDragapult(state,q);
        const slowking=q.deckId==='slowking'&&remainingPublicCopies(state,q,'SFA/47')>0;
        const vulnerable=benched(p).some(u=>remainingHp(state,u)<=60);
        if(phantom&&benched(p).length)return vulnerable?680:460;
        if(state.stadium?.id==='MEG/127')return 490;
        if(state.stadium?.owner===q.index&&state.stadium.id!=='PFL/85')return slowking?440:285;
        return slowking&&vulnerable?320:-20;
      }
      if(state.format==='standard'&&p.deckId==='slowking'&&strategy!=='easy'&&a.card==='SFA/54'){
        const ready=field(p).find(u=>candidateId(u)==='SCR/58'&&academyCopyReady(state,{...p,active:u}));
        if(ready&&p.hand.some(id=>slowkingTemplateValue(state,{...p,active:ready},q,id)>=60))return 1100;
        if(state.stadium?.id==='DRI/180'&&field(p).some(u=>candidateId(u)==='MEG/104'))return 1450;
      }
      if (a.card === 'SSP/177') {
        const enemy = field(q).filter(u => cardOf(u).stage === 2).length;
        return enemy ? 400 : state.stadium ? 210 : -5;
      }
      return 410;
    case 'useStadium':
      if (a.card === 'SFA/54') {
        const ready=academyCopyReady(state,p);
        const copy=ready?Math.max(0,...p.hand.map(academyCopyValue)):0;
        if(p.deckId==='slowking'&&strategy!=='easy'&&ready&&q.active){
          const prepared=slowkingTemplateValue(state,p,q,p.knownTop?.[0]);
          const proposed=Math.max(0,...p.hand.map(id=>slowkingTemplateValue(state,p,q,id)));
          if(proposed>=60&&proposed>prepared)return 1250;
          if(prepared>=60)return -5;
        }else if(copy>=60)return p.deckId==='slowking'?1250:240;
        const protect=Math.max(0,...p.hand.map(id=>academyProtectValue(state,p,q,id)));
        const ahead=boardAdvantage(state,p,q)>25;
        const stagnating=(state.turn-(state.lastProgressTurn??0))>=6;
        // Saving a card is useful even without an attack. Never loop indefinitely
        // solely to preserve hand cards; favour progress when ahead or stalled.
        if(protect>=70 && !(stagnating&&ahead) && !(stagnating&&state.turn-(state.lastProgressTurn??0)>=12))return 145;
        return -5;
      }
      if (a.card === 'ASC/203') return p.deck.length > 2 ? 335 : -15;
      return benched(p).some(u => remainingHp(state, u) > 20 && (candidateId(u) === 'BRS/21' || u.energy.length < 2)) ? 322 : -5;
    case 'retreat': {
      if(strategy!=='easy'&&candidateId(a.target)==='LOR/79'&&a.target.usedTurn!==state.turn&&p.deck.length>2&&(p.lostZone?.length??0)<10&&(!q.active||bestAttack(state,p,q,p.active)<remainingHp(state,q.active)))return 650-a.payment.length*40;
      const current = bestAttack(state, p, q, p.active);
      const after = bestAttack(state, p, q, a.target, { moved: true });
      if(state.format==='standard'&&p.deckId==='mega-lucario'&&strategy!=='easy'&&q.active){
        const value=lucarioRotationValue(state,p,q,a.target,a.payment);
        if(value>=10000)return 1800;
        if(value>45)return 460+Math.min(160,value*.4);
        if(value<0)return -30;
      }
      if(state.format==='standard'&&p.deckId==='ns-zoroark'&&strategy!=='easy'&&q.active){
        const value=zoroarkSwitchValue(state,p,q,a.target,false);
        if(value>=10000)return 1800;
        if(value>45)return 480+Math.min(180,value*.4)-a.payment.length*55;
        if(value<0)return -30;
      }
      if(state.format==='standard'&&p.deckId==='mega-excadrill'&&strategy!=='easy'&&q.active){
        const hp=remainingHp(state,q.active);
        const raw=guaranteedAttackDamage(state,p,q,p.active);
        const next=guaranteedAttackDamage(state,p,q,a.target);
        const price=boxAttackPrizes(state,p.active),nextPrice=boxAttackPrizes(state,a.target);
        const cost=a.payment.length;
        const lastEngine=candidateId(a.target)==='TEF/114'&&field(p).filter(v=>candidateId(v)==='TEF/114').length<=1;
        const danger=publicThreat(state,q,a.target)>=remainingHp(state,a.target);
        if(next>=hp&&boxAttackPrizes(state,q.active)>=p.prizes.length)return 1800;
        if(next>=hp&&raw<hp)return 530-cost*35-(lastEngine&&danger?100:0);
        if(raw>=hp&&next<hp)return -40;
        if(raw>=hp&&next>=hp&&nextPrice<price&&!lastEngine&&cost<=2)return 445-cost*40;
      }
      if(state.format==='standard'&&p.deckId==='hydrapple'&&strategy!=='easy'&&q.active){
        const hp=remainingHp(state,q.active),payment=a.payment.length;
        const retreated={...p.active,energy:p.active.energy.filter((_,i)=>!a.payment.includes(i))};
        const projected={...p,active:a.target,bench:p.bench.map(v=>v===a.target?retreated:v)};
        const board={...state,players:state.players.map(v=>v.index===p.index?projected:v)};
        const adjusted=guaranteedAttackDamage(board,projected,q,a.target);
        const raw=guaranteedAttackDamage(state,p,q,p.active);
        const blocked=p.active.confused||p.active.asleep||p.active.paralyzed;
        const lost=p.active.energy.length-retreated.energy.length;
        const prize=boxAttackPrizes(state,p.active),nextPrize=boxAttackPrizes(state,a.target);
        const engine=candidateId(a.target)==='MEG/10'&&field(p).filter(v=>candidateId(v)==='MEG/10').length===1;
        const danger=publicThreat(board,q,a.target)>=remainingHp(board,a.target);
        if(adjusted>=hp&&boxAttackPrizes(state,q.active)>=p.prizes.length)return 1800;
        if(adjusted>=hp&&(raw<hp||blocked))return 510-lost*25-(engine&&danger?80:0);
        if(raw>=hp&&adjusted<hp&&!blocked)return -40;
        if(raw>=hp&&adjusted>=hp&&nextPrize<prize&&!engine)return 440-lost*35;
        if(raw>=hp&&adjusted>=hp&&engine&&danger)return -30;
        if(adjusted>raw+90&&candidateId(a.target)==='SCR/14')return 400-lost*30;
      }
      if(state.format==='standard'&&p.deckId==='slowking'&&strategy!=='easy'&&q.active){
        const prepared=slowkingPreparedValue(state,p,q,a.target);
        const currentPrepared=slowkingPreparedValue(state,p,q,p.active);
        const hp=remainingHp(state,q.active);
        if(prepared>=120&&current<hp&&prepared>currentPrepared+30&&prepared>current+30+a.payment.length*35)return 480-a.payment.length*35;
        if(candidateId(a.target)==='SCR/58'&&academyCopyReady(state,{...p,active:a.target})&&currentPrepared<60&&a.payment.length<=1&&p.hand.includes('TEF/145')&&!state.supporter)return 520-a.payment.length*35;
        if(candidateId(a.target)==='MEG/104'&&p.runErrandTurn!==state.turn&&p.deck.length>=3&&state.stadium?.id!=='DRI/180'&&currentPrepared<60&&current<hp&&a.payment.length===0&&!field(p).some(u=>candidateId(u)==='SCR/58'&&!missingEnergy(u,'PC',state)))return 440;
        if(candidateId(a.target)==='SCR/58'&&academyCopyReady(state,{...p,active:a.target})&&candidateId(p.active)!=='SCR/58'&&current<hp&&current<60&&a.payment.length<=1)return 390-a.payment.length*35;
        if(currentPrepared>=120&&after<hp)return -20;
        if(after>=hp&&currentPrepared<60&&current<hp)return 450-a.payment.length*25;
      }
      if(state.format==='standard'&&p.deckId==='basic-box'&&strategy!=='easy'&&q.active){
        const hp=remainingHp(state,q.active);
        const exposedPrize=u=>Math.max(1,(cardOf(u).prizeValue??1)-Number(u.tool==='JTG/151'&&candidateId(u)==='JTG/56'&&state.stadium?.id!=='TWM/153'));
        const currentPrize=exposedPrize(p.active),targetPrize=exposedPrize(a.target);
        const blocked=p.active.confused||p.active.asleep||p.active.paralyzed;
        if(!blocked&&candidateId(p.active)==='TWM/64'&&wellspringTrapValue(state,p,q,q.active)>=140&&guaranteedAttackDamage(state,p,q,a.target)<hp)return -35;
        if(after>=hp&&(current<hp||blocked))return 475-a.payment.length*20;
        if(after>=hp&&current>=hp&&targetPrize<currentPrize)return 440-a.payment.length*20;
        if(current>=hp&&after>=hp&&targetPrize>currentPrize&&!blocked)return -20;
      }
      if(state.format==='standard'&&p.deckId==='alakazam-clefairy'&&strategy!=='easy'&&q.active){
        const hp=remainingHp(state,q.active);
        const ready=!p.active.confused&&!p.active.asleep&&!p.active.paralyzed;
        if(after>=hp&&(!ready||current<hp))return 470;
        if(ready&&current>=hp&&after>=hp&&boxAttackPrizes(state,p.active)<boxAttackPrizes(state,a.target))return -20;
        if(after>=hp&&current>=hp&&boxAttackPrizes(state,a.target)<boxAttackPrizes(state,p.active))return 420;
      }
      const blocked = hasMiniTurnEffect(p.active, 'attackLock', state.turn) || p.active.confused;
      const cost = a.payment.length;
      const upgrade = after - current + (blocked ? 49 : 0) - 22 * cost;
      const save = remainingHp(state, p.active) <= 40 && p.active.energy.length >= 1 ? 17 : 0;
      const threatened = strategy === 'pro' && publicThreat(state, q, p.active) >= remainingHp(state, p.active);
      const rescue = threatened && (p.active.energy.length >= 2 || p.prizes.length > q.prizes.length) &&
        publicThreat(state, q, a.target) < remainingHp(state, a.target) ? 40 : 0;
      return state.turn > 1 && upgrade + save + rescue >= (strategy === 'easy' ? 45 : strategy === 'setup' ? 27 : 18) ?
        190 + Math.min(90, upgrade + rescue) : -5;
    }
    case 'attack': {
      let estimated = attackValue(state, p, p.active, a.attack, a.attackIndex, q);
      if(state.format==='standard'&&p.deckId==='mega-lucario'&&strategy!=='easy'&&q.active&&!p.active.confused){
        const raw=attackValue(state,p,p.active,a.attack,a.attackIndex,q,true);
        if(raw>=remainingHp(state,q.active)&&boxAttackPrizes(state,q.active)>=p.prizes.length)return 20000;
      }
      if(state.format==='standard'&&p.deckId==='ns-zoroark'&&strategy!=='easy'&&q.active&&!p.active.confused){
        const raw=attackValue(state,p,p.active,a.attack,a.attackIndex,q,true);
        if(raw>=remainingHp(state,q.active)&&boxAttackPrizes(state,q.active)>=p.prizes.length)return 20000;
      }
      if(state.format==='standard'&&p.deckId==='mega-excadrill'&&strategy!=='easy'&&q.active&&!p.active.confused){
        const raw=attackValue(state,p,p.active,a.attack,a.attackIndex,q,true);
        if(raw>=remainingHp(state,q.active)&&boxAttackPrizes(state,q.active)>=p.prizes.length)return 20000;
        if(a.card==='PBL/65'&&a.attackIndex===0&&q.deck.length<=2)return 19500;
      }
      if(state.format==='standard'&&p.deckId==='hydrapple'&&strategy!=='easy'&&q.active&&!p.active.confused){
        const raw=attackValue(state,p,p.active,a.attack,a.attackIndex,q,true);
        if(raw>=remainingHp(state,q.active)&&boxAttackPrizes(state,q.active)>=p.prizes.length)return 20000;
      }
      if(state.format==='standard'&&p.deckId==='dragapult-hammers'&&strategy!=='easy'&&a.card==='ASC/160'&&a.attackIndex===1&&!p.active.confused){
        const raw=damageAmount(state,p.active,q.active,a.attack.damage);
        const ko=raw>=remainingHp(state,q.active);
        const gained=ko?boxAttackPrizes(state,q.active):0;
        if(gained>=p.prizes.length)return 20000;
        const spread=phantomCounterPlan(state,{...p,prizes:p.prizes.slice(gained)},q,6);
        if(spread>=10000)return 20000;
        // Do not let a non-winning attack jump ahead of setup, draw or disruption.
        // Joint counter planning remains active during the actual attack.
        estimated+=Math.min(25,Math.max(0,spread)*.06);
      }
      if(state.format==='standard'&&p.deckId==='basic-box'&&strategy!=='easy'&&q.active&&!p.active.confused){
        const raw=attackValue(state,p,p.active,a.attack,a.attackIndex,q,true);
        const gained=raw>=remainingHp(state,q.active)?boxAttackPrizes(state,q.active):0;
        if(gained>=p.prizes.length)return 20000;
        if(a.card==='TWM/64'&&a.attackIndex===1&&p.active.energy.some(e=>energyUnits(p.active,e,state).length>0)){
          const benchGain=Math.max(0,...benched(q).map(u=>remainingHp(state,u)>0&&damageAmount(state,p.active,u,120)>=remainingHp(state,u)?boxAttackPrizes(state,u):0));
          if(gained+benchGain>=p.prizes.length)return 20000;
          if(benchGain)return 410+90*(gained+benchGain);
        }
        if(gained)return 420+gained*55+Math.min(80,engineDenialValue(state,q,q.active)*.35)+boxPrizeRoute(state,p,q,q.active)*.4;
      }
      if(state.format==='standard'&&strategy!=='easy'&&p.deckId==='mega-lucario'&&a.card==='MEG/77'){
        const hp=remainingHp(state,q.active),raw=attackValue(state,p,p.active,a.attack,a.attackIndex,q,true);
        const backups=benched(p).filter(u=>['MEG/76','MEG/77','MEG/75','MEG/72','MEG/73','TWM/112'].includes(candidateId(u)));
        const future=Math.min(3,p.discard.filter(e=>basicEnergy(e)&&cards[e].type==='Fighting').length,backups.reduce((n,u)=>n+missingEnergy(u,['MEG/76','MEG/77'].includes(candidateId(u))?'FF':candidateId(u)==='MEG/75'?'F':candidateId(u)==='TWM/112'?'FCC':'FFF',state),0));
        const backupReady=backups.some(u=>bestAttack(state,p,q,u,{moved:true})>=hp);
        const lockCost=backupReady?15:65;
        if(raw>=hp)return 330+(boxAttackPrizes(state,q.active)>=p.prizes.length?10000:0)+(a.attackIndex===0?60+future*20:-lockCost*.25);
        if(a.attackIndex===0)return 150+future*38;
        return 250-lockCost;
      }
      if(state.format==='standard'&&strategy!=='easy'&&a.card==='PBL/65'&&a.attackIndex===0&&q.deck.length<=2)return 10000;
      if(state.format==='standard'&&strategy!=='easy'&&a.card==='PBL/65'){
        const raw=a.attack.damage+(a.attackIndex===1&&p.active.energy.length>=5?130:0);
        if(damageAmount(state,p.active,q.active,raw)>=remainingHp(state,q.active)){
          return 230+((cardOf(q.active).prizeValue??1)>=p.prizes.length?1000:0)+(a.attackIndex===0?10:0);
        }
      }
      if(state.format==='standard' && state.stadium?.id==='SFA/54' && a.attack.damage>0 && boardAdvantage(state,p,q)>25)estimated+=30;
      if (strategy === 'pro' && a.card === 'DLR/3' && a.attackIndex === 0) {
        const prevents = publicThreat(state, q, p.active);
        estimated = damageAmount(state, p.active, q.active, a.attack.damage) + Math.min(85, prevents * .65);
      }
      if (!cannotUseFirstMove.has(a.card + ':' + a.attackIndex) && estimated >= remainingHp(state, q.active)) estimated += 69;
      if (strategy !== 'pro') return Math.min(estimated, 193);
      const hp = remainingHp(state, q.active);
      const swift = ['fire', 'darkness', 'lucario', 'psychic'].includes(p.deckId);
      return Math.min(estimated, 214) + (swift && estimated > 65 ? 41 : 0) +
        (p.prizes.length === 1 && estimated >= hp && a.attack.damage > 0 ? 360 : 0);
    }
    case 'play': return trainerValue(state, p, q, a, strategy);
    default: return -1;
  }
}

function trainerValue(state, p, q, a, strategy) {
  const rule = cards[a.card].rule;
  if(state.format==='standard'){
    if(strategy!=='easy'&&['Boss\'s Orders','Counter Catcher'].includes(rule)&&p.active&&q.active){
      const current=standardGustValue(state,p,q,q.active);
      const best=Math.max(-Infinity,...benched(q).map(u=>standardGustValue(state,p,q,u)));
      if(p.deckId==='mega-lucario'&&best>=10000&&current<10000)return 10000;
      if(best>=350&&best>current+20)return Math.min(950,420+best-current);
      if(p.deckId==='basic-box'&&current<350&&best>current+70&&benched(q).some(u=>wellspringTrapValue(state,p,q,u)>=140))return 460;
      if(current>=350)return -20;
    }
    const room=p.bench.filter(u=>!u).length;
    const hand=p.hand.length-1;
    if(p.deckId==='mega-excadrill'&&strategy!=='easy'){
      if(rule==='Special Red Card'){
        if(q.prizes.length>3||q.hand.length<=3)return -20;
        const delta=q.hand.length-3;
        return delta>=3?520+delta*35+(q.deckId==='alakazam-clefairy'?180:0):q.deckId==='alakazam-clefairy'&&delta>=2?510:delta>=2?300:-10;
      }
      if(rule==="Team Rocket's Transceiver"){
        return !p.hand.includes('DRI/176')&&remainingPublicCopies(state,p,'DRI/176')>0?610:-15;
      }
      if(rule==="Team Rocket's Petrel"){
        const need=field(p).filter(u=>['TEF/113','TEF/114'].includes(candidateId(u))).length<2||!field(p).some(u=>['PBL/46','PBL/65','CRI/61'].includes(candidateId(u)));
        const trolley=remainingPublicCopies(state,p,'SSP/185')>0&&!p.hand.includes('SSP/185');
        const recycler=p.discard.filter(id=>id==='MEE/16').length>=3&&remainingPublicCopies(state,p,'DRI/164')>0&&!p.hand.includes('DRI/164');
        return need&&trolley?780:recycler?520:hand<=3?280:90;
      }
    }
    if(p.deckId==='mega-excadrill'&&strategy!=='easy'&&rule==='Energy Recycler'){
      const count=p.discard.filter(id=>id==='MEE/16').length;
      const engines=field(p).filter(u=>candidateId(u)==='TEF/114').length;
      const size=p.deck.length;
      const hits=estimatedDeckHits(p,Math.min(4,size),id=>id==='MEE/16');
      if(!count)return -20;
      if(size<=2)return 1900;
      if(engines&&count>=2&&(hits<1.2||count>=4))return 1800;
      return count>=4?380:-20;
    }
    if(p.deckId==='dragapult-hammers'&&strategy!=='easy'&&rule==='Crispin'){
      const types=Object.keys(deckLists[p.deckId]??{}).filter(e=>basicEnergy(e)&&remainingPublicCopies(state,p,e)>0);
      const value=Math.max(0,...field(p).flatMap(u=>types.flatMap(e=>[dragapultEnergyPairValue(state,p,q,u,e),...types.filter(f=>cards[f].type!==cards[e].type).map(f=>dragapultEnergyPairValue(state,p,q,u,e,f))])));
      return value>=250?610:value>=130?395:value>=60?230:-15;
    }
    if(p.deckId==='dragapult-hammers'&&strategy!=='easy'&&rule==="Rosa's Encouragement"){
      const targets=field(p).filter(u=>candidateId(u)==='ASC/160'&&missingEnergy(u,'RP',state)>0);
      const energies=p.discard.filter(basicEnergy);
      const value=Math.max(0,...targets.flatMap(u=>energies.flatMap((e,i)=>[e,...energies.filter((_,j)=>i!==j)].map(f=>missingEnergy({...u,energy:[...u.energy,e,...(f===e&&energies.filter(x=>x===e).length<2?[]:[f])]},'RP',state)===0?650:250))));
      return value||-20;
    }
    if(p.deckId==='mega-lucario'&&strategy!=='easy'){
      const units=field(p),lines=units.filter(u=>['MEG/76','MEG/77'].includes(candidateId(u)));
      const need=lines.length<2||lines.some(u=>candidateId(u)==='MEG/76')&&!p.hand.includes('MEG/77');
      if(rule==='Fighting Gong')return need||!p.hand.some(energy)||!units.some(u=>candidateId(u)==='MEG/74')||!units.some(u=>candidateId(u)==='MEG/75')?520:260;
      if(rule==='Ultra Ball'||rule==='Poké Pad')return need?480:-10;
      if(rule==='Night Stretcher')return p.discard.includes('MEG/77')&&lines.some(u=>candidateId(u)==='MEG/76')?520:!p.hand.some(energy)&&!state.attached&&p.discard.some(basicEnergy)?420:-20;
      if(rule==="Lillie's Determination"||rule==='Judge')return hand<=3?430:hand<=5?250:-20;
      if(rule==='Premium Power Pro'){
        const u=p.active,t=q.active;
        if(!u||!t||cardOf(u).type!=='Fighting')return -20;
        const hp=remainingHp(state,t),before=Math.max(0,...cardOf(u).attacks.map((attack,i)=>!missingEnergy(u,attack.cost,state)&&!miniAttackLocked(u,i,state.turn)?damageAmount(state,u,t,attack.damage,candidateId(u)==='TWM/112'?{ignoreWeakness:true,ignoreResistance:true,ignoreTargetEffects:true}:candidateId(u)==='MEG/75'?{ignoreWeakness:true,ignoreResistance:true}:{}):0));
        const boosts=p.hand.filter(id=>cards[id].rule==='Premium Power Pro').length;
        return !u.asleep&&!u.paralyzed&&!u.confused&&before<hp&&before>0&&before+boosts*30*(cardOf(t).weakness==='Fighting'&&!['TWM/112','MEG/75'].includes(candidateId(u))?2:1)>=hp?520:-20;
      }
    }
    if(p.deckId==='slowking'&&strategy!=='easy'){
      const lines=field(p).filter(u=>['SCR/57','SCR/58'].includes(candidateId(u)));
      const basics=lines.filter(u=>candidateId(u)==='SCR/57');
      const needEvolution=basics.length>p.hand.filter(id=>id==='SCR/58').length;
      const needBasic=room>0&&lines.length+p.hand.filter(id=>id==='SCR/57').length<2;
      const needEnergy=lines.some(u=>missingEnergy(u,'PC',state)>0);
      if(rule==="Ciphermaniac's Codebreaking"&&p.active&&candidateId(p.active)==='MEG/104'&&p.runErrandTurn!==state.turn&&p.deck.length>=3){
        const ready=lines.some(u=>candidateId(u)==='SCR/58'&&!missingEnergy(u,'PC',state));
        const academy=state.stadium?.id==='SFA/54'||p.hand.includes('SFA/54');
        if(needEvolution||needBasic||needEnergy&&!p.hand.some(energy)||ready&&academy&&!p.hand.some(id=>academyCopyValue(id)>=100))return 2100;
        if(ready&&!academy&&p.hand.some(id=>academyCopyValue(id)>=100))return 1800;
      }
      const copyUser=lines.find(u=>candidateId(u)==='SCR/58'&&academyCopyReady(state,{...p,active:u}));
      const copyPlayer=copyUser?{...p,active:copyUser}:null;
      const canPrepare=copyPlayer&&(state.stadium?.id==='SFA/54'||p.hand.includes('SFA/54'))&&!state.usedStadium?.has('SFA/54');
      const current=canPrepare?Math.max(0,...p.hand.map(id=>slowkingTemplateValue(state,copyPlayer,q,id)),slowkingTemplateValue(state,copyPlayer,q,p.knownTop?.[0])):0;
      const missingTemplate=canPrepare&&Object.keys(deckLists[p.deckId]).some(id=>pokemon(id)&&!cards[id].ruleBox&&remainingPublicCopies(state,p,id)>p.hand.filter(x=>x===id).length&&slowkingTemplateValue(state,copyPlayer,q,id)>=Math.max(160,current+100));
      if(rule==='Secret Box'&&hand>=4){
        const academy=state.stadium?.id==='SFA/54'||p.hand.includes('SFA/54');
        const patch=needEnergy&&p.discard.includes('MEE/13')&&!p.hand.includes('PFL/94');
        const cipher=!state.supporter&&!p.hand.includes('TEF/145');
        if(!academy||patch||cipher&&copyUser)return 890;
      }
      if(rule==='Poké Pad')return missingTemplate?740:needEvolution?680:needBasic?620:280;
      if(rule==='Ultra Ball')return missingTemplate?710:needEvolution?610:needBasic?560:hand>=5?180:-15;
      if(rule==='Night Stretcher'){
        const academy=state.stadium?.id==='SFA/54'&&!state.usedStadium?.has('SFA/54');
        const ready=academyCopyReady(state,p);
        const current=Math.max(0,slowkingTemplateValue(state,p,q,p.knownTop?.[0]),...p.hand.map(id=>slowkingTemplateValue(state,p,q,id)));
        const recovered=Math.max(0,...p.discard.filter(id=>pokemon(id)&&!cards[id].ruleBox).map(id=>slowkingTemplateValue(state,p,q,id)));
        if(ready&&academy&&recovered>=160&&recovered>current+40)return 1650;
        return needEvolution&&p.discard.includes('SCR/58')?710:needBasic&&p.discard.includes('SCR/57')?650:needEnergy&&!state.attached&&!p.hand.some(energy)&&p.discard.some(basicEnergy)?600:-10;
      }
      if(rule==='Wondrous Patch')return benched(p).some(u=>['SCR/57','SCR/58','JTG/56'].includes(candidateId(u))&&missingEnergy(u,'PC',state)>0)&&p.discard.includes('MEE/13')?660: -15;
      if(rule==='Crispin'&&needEnergy&&!state.attached)return 510;
      if(rule==="Ciphermaniac's Codebreaking"&&academyCopyReady(state,p)){
        const prepared=slowkingTemplateValue(state,p,q,p.knownTop?.[0]);
        const available=Math.max(0,...Object.keys(deckLists[p.deckId]??{}).filter(id=>remainingPublicCopies(state,p,id)>p.hand.filter(x=>x===id).length).map(id=>slowkingTemplateValue(state,p,q,id)));
        const handPlan=state.stadium?.id==='SFA/54'&&!state.usedStadium?.has('SFA/54')?Math.max(0,...p.hand.map(id=>slowkingTemplateValue(state,p,q,id))):0;
        if(prepared<10000&&available>Math.max(prepared,handPlan)+100)return 2400+Math.min(500,available-prepared);
        if(prepared<60&&handPlan<60)return 1700;
        return -20;
      }
      if(rule==="Lillie's Determination"&&(needEvolution||needBasic||needEnergy&&!p.hand.some(energy))&&hand<=4)return 450;
    }
    if(p.deckId==='hydrapple'&&strategy!=='easy'){
      const needsEvolution=field(p).some(u=>nextStage(p,u)&&!p.hand.includes(nextStage(p,u)));
      const needsBasic=!field(p).some(u=>['TWM/17','TWM/18','SCR/14'].includes(candidateId(u)))||!field(p).some(u=>['ASC/8','MEG/9','MEG/10'].includes(candidateId(u)));
      const units=field(p),energies=p.hand.filter(basicEnergy).length;
      const engines=units.filter(u=>['TWM/25','SCR/14'].includes(candidateId(u))).length;
      const need=hydrappleSetupNeed(state,p);
      const readyEvolution=p.hand.some(id=>pokemon(id)&&units.some(u=>nextStage(p,u)===id));
      const missing=Object.keys(deckLists[p.deckId]??{}).filter(id=>pokemon(id)&&remainingPublicCopies(state,p,id)>p.hand.filter(x=>x===id).length);
      const searchValue=Math.max(0,...missing.map(id=>hydrappleSearchValue(state,p,q,id)??0));
      if(rule==="Boss's Orders"){
        const current=hydrappleGustValue(state,p,q,q.active);
        const best=Math.max(0,...benched(q).map(u=>hydrappleGustValue(state,p,q,u)));
        if(best>=10000&&current<10000)return 10000;
        return best>=350&&best>current+65?Math.min(700,350+(best-current)*.6):-20;
      }
      if(rule==='Bug Catching Set')return need>0||energies<engines+Number(!state.attached)?780:480;
      if(rule==='Ultra Ball')return hand>=2&&searchValue>=170&&(needsEvolution||needsBasic)?Math.min(680,350+searchValue*.6):-20;
      if(rule==='Night Stretcher'){
        const useful=Math.max(0,...p.discard.filter(id=>pokemon(id)||basicEnergy(id)).map(id=>hydrappleSearchValue(state,p,q,id)??0));
        if(!energies&&p.discard.includes('MEE/9')&&(engines||!state.attached))return 690;
        return useful>=220?620:useful>=150&&need>0?380:-20;
      }
      if(rule==="Lillie's Determination"||rule==='Judge'){
        if(readyEvolution||hydrappleForestValue(state,p,q)>1000)return 150;
        if(p.deck.length<=2&&hand>=3)return -20;
        return hand<=3?560:hand<=5&&(need>0||energies===0)?390:hand<=6&&need>=3?280:-20;
      }
    }
    if(p.deckId==='ns-zoroark'&&strategy!=='easy'){
      const lines=field(p).filter(u=>['JTG/97','JTG/98'].includes(candidateId(u)));
      const need=lines.length<2||lines.some(u=>candidateId(u)==='JTG/97')&&!p.hand.includes('JTG/98');
      if(rule==="N's PP Up"){
        const value=Math.max(-100,...benched(p).map(u=>zoroarkChargeValue(state,p,q,u)));
        return p.discard.includes('MEE/15')&&value>0?420+Math.min(300,value*.6):-15;
      }
      if(rule==='Ultra Ball'||rule==='Poké Pad')return need||!field(p).some(u=>candidateId(u)==='ASC/155')?420:-10;
      if(rule==='Buddy-Buddy Poffin')return room&&lines.length<2?470:-10;
      if(rule==='Night Stretcher')return p.discard.includes('JTG/98')&&lines.some(u=>candidateId(u)==='JTG/97')?470:p.discard.includes('ASC/155')&&!field(p).some(u=>candidateId(u)==='ASC/155')?430:!p.hand.some(energy)&&!state.attached&&p.discard.some(basicEnergy)?310:-15;
      if(rule==='Special Red Card')return q.prizes.length<=3&&q.hand.length>=5?350+(q.hand.length-3)*40+(q.deckId==='alakazam-clefairy'?150:0):-20;
      if(rule==="Lillie's Determination")return hand<=3?550:hand<=5?330:-20;
      if(rule==='Judge')return q.deckId==='alakazam-clefairy'&&q.hand.length>=7?600:hand<=3?360:hand<=5?220:-20;
    }
    if(p.deckId==='alakazam-clefairy'&&strategy!=='easy'){
      if(rule==='Wondrous Patch'){
        if(!p.discard.includes('MEE/13'))return -20;
        const targets=benched(p).filter(u=>cardOf(u).type==='Psychic'&&['MEG/54','TWM/80','MEG/55','MEG/56','JTG/56'].includes(candidateId(u)));
        const value=Math.max(0,...targets.map(u=>alakazamPatchPlan(state,p,q,u)));
        return value>80?350+Math.min(230,value): -20;
      }
      const needsEvolution=field(p).some(u=>nextStage(p,u)&&!p.hand.includes(nextStage(p,u)));
      const needsAttacker=!field(p).some(u=>['MEG/54','TWM/80','MEG/55','MEG/56'].includes(candidateId(u)));
      if(rule==='Ultra Ball')return needsEvolution||needsAttacker?320:-15;
      if(rule==='Rare Candy'){
        const targets=field(p).filter(u=>['MEG/54','TWM/80'].includes(candidateId(u))&&u.putOnTurn<state.turn);
        if(!targets.length||!p.hand.includes('MEG/56'))return -20;
        const urgent=targets.some(u=>u===p.active&&!missingEnergy(u,'P',state)&&q.active&&alakazamCounterDamage(state,p,q.active)>=remainingHp(state,q.active)+40);
        const exposed=targets.some(u=>publicThreat(state,q,u)>=remainingHp(state,u)&&publicThreat(state,q,{...u,stack:[...u.stack,'MEG/56']})<remainingHp(state,{...u,stack:[...u.stack,'MEG/56']}));
        return urgent||exposed?690:!p.hand.includes('MEG/55')?510: -20;
      }
      const units=field(p);
      const available=id=>remainingPublicCopies(state,p,id)>p.hand.filter(c=>c===id).length;
      const missingStage=units.some(u=>['MEG/54','TWM/80'].includes(candidateId(u))&&available('MEG/55')&&!p.hand.includes('MEG/55'))||units.some(u=>candidateId(u)==='MEG/55'&&available('MEG/56')&&!p.hand.includes('MEG/56'))||units.some(u=>candidateId(u)==='JTG/120'&&available('TEF/129')&&!p.hand.includes('TEF/129'));
      const energyNeeded=!state.attached&&!p.hand.some(energy)&&units.some(u=>['MEG/54','TWM/80','MEG/55','MEG/56','JTG/56','JTG/121'].includes(candidateId(u))&&missingEnergy(u,candidateId(u)==='JTG/56'?'PC':candidateId(u)==='JTG/121'?'C':'P',state)>0);
      const reset=matchupHas(state,q,c=>['Judge','Iono','Special Red Card','Unfair Stamp'].includes(c?.rule));
      const candy=units.some(u=>['MEG/54','TWM/80'].includes(candidateId(u))&&u.putOnTurn<state.turn&&p.hand.includes('MEG/125')&&!p.hand.includes('MEG/56')&&available('MEG/56'));
      if(rule==='Dawn')return needsAttacker||missingStage||candy?480:reset&&hand>=10?260:hand<=12?340:210;
      if(rule==='Hilda')return energyNeeded&&(missingStage||candy)?570:energyNeeded?505:missingStage||candy?440:hand<=10?290:reset?90:-10;
      if(rule==='Poké Pad')return needsEvolution||needsAttacker?370:room>0&&field(p).filter(u=>['Abra','Kadabra','Alakazam'].includes(cardOf(u).species)).length<2?320:-10;
      if(rule==='Night Stretcher'){
        const best=Math.max(0,...p.discard.filter(id=>pokemon(id)||basicEnergy(id)).map(id=>alakazamRecoveryValue(state,p,q,id)));
        return best>=220?550:best>=130?380:best>=80?240:-20;
      }
      if(rule==='Sacred Ash'){
        const lost=p.discard.filter(pokemon);
        const core=lost.filter(id=>['MEG/54','TWM/80','MEG/55','MEG/56','JTG/120','TEF/129'].includes(id));
        const depleted=remainingPublicCopies(state,p,'MEG/56')===0&&!units.some(u=>candidateId(u)==='MEG/56')&&lost.includes('MEG/56');
        if(!lost.length)return -20;
        if(p.deck.length<=2)return 1400;
        if(depleted||core.length>=4)return 580;
        if(p.deck.length<=5&&lost.length>=2)return 650;
        return core.length>=3&&p.deck.length<=12?340:-20;
      }
      if(rule==='Special Red Card'){
        const n=q.hand.length;
        const draw=Math.min(q.prizes.length,3);
        if(n<=draw+1)return -20;
        const target=q.deckId==='alakazam-clefairy';
        const threat=target&&units.some(u=>remainingHp(state,u)<=n*20);
        return (n-draw)*35+(threat?260:0)+(q.prizes.length<=2?80:0);
      }
      if(rule==='Judge'||rule==="Professor's Research"||rule==="Lillie's Determination")return hand>=7?-50:285;
    }
    if(p.deckId==='basic-box'&&strategy!=='easy'&&rule==="Ciphermaniac's Codebreaking"&&p.active&&candidateId(p.active)==='MEG/104'&&p.runErrandTurn!==state.turn&&p.deck.length>=4&&hand<=4&&!state.attached&&!p.hand.some(energy))return 1750;
    if(p.deckId==='basic-box'&&strategy!=='easy'&&rule==='Energy Switch'){
      const score=Math.max(-1000,...field(p).flatMap(from=>from.energy.map((_,i)=>boxBestTransfer(state,p,q,from,i))));
      return score>40?300+Math.min(230,score):-20;
    }
    if(p.deckId==='dragapult-hammers'&&strategy!=='easy'&&rule==='Crushing Hammer'){
      const value=Math.max(0,...field(q).flatMap(u=>u.energy.map((_,i)=>dragapultHammerValue(state,p,q,u,i))));
      return value>=120?420+Math.min(150,value*.3):value>=45?290:40;
    }
    switch(rule){
      case 'Buddy-Buddy Poffin': case 'Precious Trolley': return room>=2?390:room?260:-5;
      case 'Cyrano': return hand<7?350:150;
      case 'Dawn': return field(p).some(u=>nextStage(p,u)&&!p.hand.includes(nextStage(p,u)))?390:250;
      case 'Crispin': return state.attached?265:340;
      case 'Crushing Hammer': return field(q).some(u=>u.energy.length)?290:-5;
      case 'Unfair Stamp': return 420;
      case 'Bug Catching Set': case 'Fighting Gong': case 'Tera Orb': case 'Pokégear 3.0': return 315;
      case 'Secret Box': return hand>=5?355:190;
      case 'N\'s PP Up': case 'Glass Trumpet': case 'Wondrous Patch': return 330;
      case 'Ciphermaniac\'s Codebreaking': return p.deckId==='slowking'?365:hand<4?280:120;
      case 'Iris\'s Fighting Spirit': return hand<4?335:-5;
      case 'Special Red Card': return q.hand.length>4?285:-5;
    }
  }
  const size = p.hand.length - 1;
  const drawWindow = p.deck.length > 3 || (p.hand.length < 3 && p.prizes.length === 1);
  switch (rule) {
    case 'Rare Candy': {
      if (strategy !== 'pro') return 480;
      const targets = field(p).filter(unit => {
        const stageOne = nextStage(p, unit);
        const stageTwo = stageOne && nextStage(p, fromCard(stageOne, p.index));
        return basic(candidateId(unit)) && unit.putOnTurn < state.turn && p.hand.includes(stageTwo) &&
          !holdEvolution(state, p, q, { target: unit, card: stageTwo });
      });
      return targets.length ? 480 : -4;
    }
    case 'Sacred Ash': {
      const options = p.discard.filter(pokemon);
      const wanted = options.filter(id => ['DLR/2', 'DLR/3', 'DLR/28'].includes(id));
      if (p.deck.length <= 5) return 355;
      if (strategy === 'pro' && p.knownBottom?.some(id => bugAttackers.has(id)) && !wanted.length) return -8;
      return wanted.length >= 1 || options.length >= 3 ? 260 : -4;
    }
    case 'Night Stretcher': return p.discard.some(id => basicEnergy(id)) && !p.hand.some(energy) && !state.attached
        ? 307 : p.discard.some(id => pokemon(id) && field(p).some(u => nextStage(p, u) === id)) ? 446 : -1;
    case 'Poké Pad': return 325;
    case 'Dark Patch': return 303;
    case 'Energy Search': return !state.attached && !p.hand.some(energy) ? 310 : 154;
    case 'Ultra Ball':
      return (size >= 3 || !benched(p).length) && (field(p).some(u => !p.hand.includes(nextStage(p, u)) && nextStage(p, u)) || !benched(p).length) ? 301 : -2;
    case 'Fresh Water Set': return field(p).some(u => u.damage >= 20) ? 314 : -2;
    case 'Energy Recycler': return p.discard.filter(basicEnergy).length >= 3 || (p.deck.length < 5 && p.discard.filter(basicEnergy).length > 1) ? 319 : -3;
    case 'Premium Power Pro': {
      const power = bestAttack(state, p, q, p.active);
      const hp = remainingHp(state, q.active);
      if (cardOf(p.active).type !== 'Fighting' || state.turn === 1) return -5;
      if (power > 0 && power < hp && power + 60 >= hp) return 250;
      return -3;
    }
    case 'Switch':
      if(state.format==='standard'&&p.deckId==='slowking'&&strategy!=='easy'&&p.active&&q.active){
        const current=slowkingPreparedValue(state,p,q,p.active);
        const best=Math.max(0,...benched(p).map(u=>slowkingPreparedValue(state,p,q,u)));
        const blocked=state.retreated||hasMiniTurnEffect(p.active,'retreatLock',state.turn)||p.active.asleep||p.active.paralyzed||retreatCost(p.active,state)>p.active.energy.reduce((n,e)=>n+energyUnits(p.active,e,state).length,0);
        if(best>=160&&best>current+100&&blocked)return 800;
      }
      if(state.format==='standard'&&p.deckId==='mega-lucario'&&strategy!=='easy'&&p.active&&q.active){
        const value=Math.max(-1000,...benched(p).map(u=>lucarioRotationValue(state,p,q,u)));
        return value>=10000?1800:value>45?460+Math.min(160,value*.4):-20;
      }
      return bestAttack(state, p, q, p.active) + 25 < Math.max(0, ...benched(p).map(u => bestAttack(state, p, q, u, { moved: true }))) || hasMiniTurnEffect(p.active, 'attackLock', state.turn) ? 240 : -4;
    case "Boss's Orders": {
      const power = bestAttack(state, p, q, p.active);
      if (power < remainingHp(state, q.active) && benched(q).some(u => remainingHp(state, u) <= power)) return strategy === 'easy' ? 181 : 306;
      return -7;
    }
    case "Marnie's Pride": return benched(p).some(u => u.energy.length < 2) ? 299 : -3;
    case "Team Yell's Cheer": return p.deck.length < 9 && p.discard.filter(id => pokemon(id) || cards[id].kind === 'Supporter').length >= 2 ? 258 : -3;
    case 'Tarragon': return p.discard.filter(x => cards[x].type === 'Fighting').length >= 3 ? 301 : -5;
    case 'Gloria': return benched(p).length < 2 ? 306 : -1;
    case "Team Rocket's Petrel": return p.deck.length > 3 && (state.stadium?.id === 'ASC/203' || p.hand.includes('ASC/203')) ? 315 : size <= 4 ? 217 : -1;
    case "Colress's Tenacity": return p.deck.length > 3 && (!p.hand.some(energy) || !state.stadium) ? 257 : -3;
    case 'Hilda': return p.deck.length > 3 && (field(p).some(u => nextStage(p, u) && !p.hand.includes(nextStage(p, u))) || !p.hand.some(energy)) ? 322 : -2;
    case "Brock's Scouting": return p.deck.length > 3 && (benched(p).length < 2 || field(p).some(u => nextStage(p, u) && !p.hand.includes(nextStage(p, u)))) ? 256 : -1;
    case 'Kofu': return drawWindow && (p.deck.length >= 4 || p.hand.some(id => bugAttackers.has(id))) ?
      (strategy === 'pro' && p.hand.filter(id => bugReserves.has(id)).length >= 2 ? 346 : 286) : -2;
    case "Professor's Research": return drawWindow && size <= (strategy === 'tempo' ? 3 : 2) ? 308 - 5 * size : -3;
    case 'Barry': case 'Cheren': return drawWindow && size <= 6 ? 277 - 2 * size : -4;
    case "Korrina's Focus": return drawWindow && size <= 3 ? 297 - 3 * size : -4;
    case 'Copycat': return drawWindow && q.hand.length - size >= 2 ? 273 + (q.hand.length - size) * 3 : -5;
    case "Lillie's Determination": return drawWindow && size < 5 ? 324 - 5 * size : -2;
    default: return -2;
  }
}

// Evaluate the opponent's entire next-turn board after a mandatory Fan transfer.
function fanTransferValue(state,p,q,from,index,to){
  const e=from?.energy[index];
  if(!e||!to)return -1000;
  const source={...from,energy:from.energy.filter((_,i)=>i!==index)};
  const dest={...to,energy:[...to.energy,e]};
  const projected={...q,active:q.active===from?source:q.active,bench:q.bench.map(v=>v===to?dest:v===from?source:v)};
  const survivors=field(p).filter(v=>remainingHp(state,v)>0);
  if(!survivors.length)return 0;
  const target=survivors.includes(p.active)?p.active:survivors.reduce((a,b)=>remainingHp(state,a)>=remainingHp(state,b)?a:b);
  const board={...state,players:state.players.map(v=>v.index===q.index?projected:v.index===p.index?{...p,active:target}:v)};
  const next=standardPublicThreat(board,projected,target);
  const current=guaranteedAttackDamage(board,projected,{...p,active:target},source);
  const recipient=planningPower(board,projected,{...p,active:target},dest);
  const readyBefore=missingEnergy(from,cardOf(from).attacks[0]?.cost??'C',state);
  const readyAfter=missingEnergy(source,cardOf(source).attacks[0]?.cost??'C',state);
  const engine=candidateId(to);
  const extra=(['ASC/99','TWM/95'].includes(engine)&&cards[e]?.type==='Darkness'&&!to.energy.some(x=>cards[x]?.type==='Darkness')?180:0)+(engine==='TWM/25'&&cards[e]?.type==='Grass'?65:0);
  return -next-current*.35-recipient*.65-extra+(readyAfter-readyBefore)*18+(remainingHp(state,to)<=0?100:0);
}
function choiceValue(state, p, q, prompt, option, strategy, context) {
  const u = option.target;
  const id = option.card;
  if (prompt === 'action') return actionValue(state, p, q, option, strategy);
  if(state.format==='standard'&&strategy!=='easy'&&context?.source==='TWM/150'&&context.from){
    if(prompt==='transferAttached')return Math.max(-1000,...benched(q).map(v=>fanTransferValue(state,p,q,context.from,option.index,v)));
    if(prompt==='accelerate'&&u)return fanTransferValue(state,p,q,context.from,context.index,u);
  }
  if(state.format==='standard'){
    if(p.deckId==='basic-box'&&strategy!=='easy'&&context?.crispin){
      const selected=context.selected??[];
      const score=(a,b)=>Math.max(0,...field(p).map(v=>boxEnergyPairValue(state,p,q,v,a,b)));
      const types=Object.keys(deckLists[p.deckId]??{}).filter(e=>basicEnergy(e)&&remainingPublicCopies(state,p,e)>0);
      if(prompt==='searchHand'&&id){
        const partners=selected.length?selected:types.filter(e=>cards[e].type!==cards[id].type);
        return 10+Math.max(score(id),...partners.map(e=>Math.max(score(id,e),score(e,id))));
      }
      if(prompt==='crispinAttach')return id?score(id,selected.find(e=>e!==id)):0;
      if(prompt==='crispinDestination')return option.destination==='field'?100:0;
      if(prompt==='accelerate'&&u&&context.energies?.length)return boxEnergyPairValue(state,p,q,u,context.energies[0],selected[0]);
    }
    if(p.deckId==='dragapult-hammers'&&strategy!=='easy'&&context?.rosa){
      const score=(u,e)=>missingEnergy(u,'RP',state)-missingEnergy({...u,energy:[...u.energy,e]},'RP',state);
      if(prompt==='accelerate'&&u){
        const pool=context.energies??[];
        const gap=missingEnergy(u,'RP',state);
        const after=Math.min(gap,...pool.flatMap((e,i)=>[missingEnergy({...u,energy:[...u.energy,e]},'RP',state),...pool.filter((_,j)=>i!==j).map(f=>missingEnergy({...u,energy:[...u.energy,e,f]},'RP',state))]));
        return (gap-after)*100+(gap>0&&after===0?180:0)+(u===p.active?20:0);
      }
      if(prompt==='recoverEnergy'&&context.target)return id?score(context.target,id)*100-10:0;
    }
    if(p.deckId==='dragapult-hammers'&&strategy!=='easy'&&context?.crispin){
      const selected=context.selected??[];
      const value=(e,f)=>Math.max(0,...field(p).map(v=>dragapultEnergyPairValue(state,p,q,v,e,f)));
      const types=Object.keys(deckLists[p.deckId]??{}).filter(e=>basicEnergy(e)&&remainingPublicCopies(state,p,e)>0);
      if(prompt==='searchHand'&&id&&basicEnergy(id)){
        const partners=selected.length?selected:types.filter(e=>cards[e].type!==cards[id].type);
        return 10+Math.max(value(id),...partners.map(e=>Math.max(value(id,e),value(e,id))));
      }
      if(prompt==='crispinAttach')return id?value(id,selected.find(e=>e!==id)):0;
      if(prompt==='accelerate'&&u&&context.energies?.length)return dragapultEnergyPairValue(state,p,q,u,context.energies[0],selected[0]);
    }
    if(p.deckId==='dragapult-hammers'&&strategy!=='easy'&&prompt==='crispinDestination')return option.destination==='field'?100:0;
    if(p.deckId==='dragapult-hammers'&&strategy!=='easy'){
      if(prompt==='discardEnergyTarget'&&u&&u.owner===q.index)return Math.max(-1000,...u.energy.map((_,i)=>dragapultHammerValue(state,p,q,u,i)));
      if(prompt==='discardAttached'&&context?.hammer&&context.target)return dragapultHammerValue(state,p,q,context.target,option.index);
    }
    if(prompt==='discardAttached'&&context?.hammer&&context.target&&strategy!=='easy'){
      const target=context.target;
      const after={...target,energy:target.energy.filter((_,i)=>i!==option.index)};
      const lost=bestAttack(state,q,p,target)-bestAttack(state,q,p,after);
      const gap=Math.max(0,...cardOf(target).attacks.map(a=>missingEnergy(after,a.cost,state)-missingEnergy(target,a.cost,state)));
      return lost*2+gap*30+(cards[id]?.kind==='Special Energy'?10:0)+(id&&cards[id].type==='Darkness'&&['ASC/99','TWM/95'].includes(candidateId(target))?100:0);
    }
    if(context?.bolt&&p.deckId==='basic-box'&&strategy!=='easy'){
      const enough=damageAmount(state,context.attacker,context.target,context.count*70)>=remainingHp(state,context.target);
      const loss=(from,i)=>{
        if(!basicEnergy(from.energy[i]))return 10000;
        const stripped={...from,energy:from.energy.filter((_,j)=>i!==j)};
        const cid=candidateId(from),e=from.energy[i],type=cards[e].type;
        const cost={'TEF/123':'LF','TWM/25':'GGG','MEG/104':'CCC','JTG/56':'PC','TWM/64':'WCC','TEF/25':'GGC','SSP/111':'FC','SSP/76':'PPC','SSP/56':'WWC'}[cid];
        const gap=cost?missingEnergy(stripped,cost,state)-missingEnergy(from,cost,state):0;
        const copies=field(p).reduce((n,v)=>n+v.energy.filter(x=>cards[x].type===type).length,0);
        const rare=type!=='Grass'&&copies===1?55:0;
        return Math.max(0,bestAttack(state,p,q,from)-bestAttack(state,p,q,stripped))+(from===context.attacker?80:0)+gap*75+rare-(cid==='TWM/25'&&from.energy.length>3?40:0);
      };
      if(prompt==='discardEnergyTarget'){
        const left=field(p).reduce((n,v)=>n+v.energy.filter(basicEnergy).length,0);
        const possible=damageAmount(state,context.attacker,context.target,(context.count+left)*70)>=remainingHp(state,context.target);
        const retaliation=publicThreat(state,q,context.attacker)>=remainingHp(state,context.attacker);
        const next=damageAmount(state,context.attacker,context.target,(context.count+1)*70);
        const useful=next>damageAmount(state,context.attacker,context.target,context.count*70);
        if(option.kind==='pass')return enough||!useful||(!possible&&context.count>0&&left<=2)?10000:-10000;
        return u?500-Math.min(...u.energy.map((_,i)=>loss(u,i)))+(retaliation&&u===context.attacker?130:0):-1000;
      }
      if(prompt==='discardAttached')return -loss(context.from,option.index);
    }
    if(p.deckId==='basic-box'&&strategy!=='easy'&&candidateId(p.active??{stack:[]})==='TEF/123'&&prompt==='discardEnergyTarget'&&option.kind==='pass')return 0;
    if(prompt==='discardEnergyTarget'&&strategy!=='easy'){
      if(!u||!u.energy.length)return -1000;
      if(p.deckId==='basic-box'&&p.active&&candidateId(p.active)==='TEF/123'&&u.owner===p.index){
        const loss=Math.min(...u.energy.map((_,i)=>Math.max(0,bestAttack(state,p,q,u)-bestAttack(state,p,q,{...u,energy:u.energy.filter((_,j)=>i!==j)}))));
        return 200-loss+(candidateId(u)==='TWM/25'?35:0)-(u===p.active?80:0)+u.energy.length*5;
      }
      const before=bestAttack(state,q,p,u);
      const after=Math.min(...u.energy.map((_,i)=>bestAttack(state,q,p,{...u,energy:u.energy.filter((_,j)=>i!==j)})));
      const evolution=nextStage(q,u);
      const future=evolution?cards[evolution].attacks.some(a=>a.cost.length>=2):false;
      return (before-after)*1.5+(u===q.active?65:0)+(future?35:0)+u.energy.length*3;
    }
    if(['ns-zoroark','dragapult-hammers'].includes(p.deckId)&&strategy!=='easy'){
      const score=(from,to)=>Math.max(-1000,...Array.from({length:Math.min(3,Math.floor(from.damage/10))},(_,i)=>adrenaTransferValue(state,p,q,from,to,(i+1)*10)));
      if(prompt==='moveCountersFrom'&&u)return Math.max(-1000,...field(q).map(v=>score(u,v)));
      if(prompt==='moveCountersTo'&&u&&context?.adrena)return score(context.from,u);
      if(prompt==='moveCounterCount'&&context?.adrena)return adrenaTransferValue(state,p,q,context.from,context.to,option.number*10);
    }
    if(strategy!=='easy'&&['moveCountersFrom','moveCountersTo','moveCounterCount'].includes(prompt)){
      if(prompt==='moveCounterCount')return option.number??0;
      if(!u)return -1000;
      if(prompt==='moveCountersFrom'){
        const heal=Math.min(30,u.damage);
        const threat=publicThreat(state,q,u),hp=remainingHp(state,u);
        return heal*2+(threat>=hp&&threat<hp+heal?150:0)+(u===p.active?20:0);
      }
      const hp=remainingHp(state,u),prize=cardOf(u).prizeValue??1;
      if(hp<=0||hideSneakProtected(state,u)||(state.stadium?.id==='PFL/85'&&u!==q.active))return -1000;
      const available=Math.min(30,Math.max(0,...field(p).map(v=>v.damage)));
      const critical=['ASC/159','TEF/114','MEG/55','JTG/98','MEG/10','TEF/129'].includes(candidateId(u));
      if(hp<=available)return 500+prize*100+(critical?30:0)+engineDenialValue(state,q,u)-hp;
      const attack=p.active?bestAttack(state,p,q,p.active):0;
      if(u===q.active&&attack<hp&&attack+available>=hp)return 350+prize*20;
      if(u!==q.active&&p.active&&['ASC/160','TWM/130'].includes(candidateId(p.active))&&!missingEnergy(p.active,'RP',state)&&hp<=60+available)return 250+prize*20-hp;
      return 50-hp*.1+(critical?30:0)+u.energy.length*5;
    }
    if(prompt==='spreadCounter'&&context?.counterDamage&&strategy!=='easy'&&u){
      const hp=remainingHp(state,u),n=context.counterDamage;
      if(hp<=0)return -1000;
      if(counterShield(state,q,u)||hasMiniTurnEffect(u,'attackProtection',state.turn)||u.energy.includes('TEF/161')||(cardOf(u).type==='Fighting'&&u.energy.includes('POR/87')))return -100;
      const gained=hp<=n?(cardOf(u).prizeValue??1):0;
      const pending=field(q).filter(v=>v!==u&&remainingHp(state,v)<=0).reduce((sum,v)=>sum+(cardOf(v).prizeValue??1),0);
      return Math.min(hp,n)+(gained?200+100*gained:0)+(gained&&gained+pending>=p.prizes.length?10000:0)+u.energy.length*5;
    }
    if(prompt==='spreadCounter'&&context?.phantomDive&&p.deckId==='dragapult-hammers'&&strategy!=='easy'&&u){
      return phantomCounterPlan(state,p,q,context.remaining??6,u);
    }
    if(prompt==='spreadCounter'&&strategy!=='easy'){
      if(!u)return -100;
      const hp=remainingHp(state,u);
      if(hp<=0||counterShield(state,q,u))return -1000;
      const prize=cardOf(u).prizeValue??1;
      const critical=['ASC/159','TEF/114','MEG/55','JTG/98','MEG/10','TEF/129'].includes(candidateId(u));
      if(hp<=10)return 1000+prize*100+(critical?50:0)+engineDenialValue(state,q,u);
      if(hp<=60)return 300-hp*3+prize*15+(critical?25:0);
      return 30-hp*.1+(critical?30:0)+u.energy.length*5;
    }
    if(prompt==='metalHammer'){
      const attacker=p.active,target=q.active;
      if(!attacker||!target)return option.kind==='pass'?1:0;
      const normal=damageAmount(state,attacker,target,150);
      const boosted=damageAmount(state,attacker,target,300);
      const metal=attacker.energy.filter(e=>providesMiniEnergy(attacker,e,'M')).length;
      const hp=remainingHp(state,target);
      const useful=normal<hp&&(boosted>=hp||metal===0&&boosted>normal);
      return option.kind==='pass'?(useful?0:10):(useful?10:0);
    }
    if(prompt==='copyAttack'){
      if(strategy!=='easy'&&p.active&&candidateId(p.active)==='FST/114'&&q.active){
        const raw=option.attack?.name==='Melodious Echo'?70*field(p).reduce((n,v)=>n+v.energy.filter(x=>x==='FST/244').length,0):option.attack?.damage??0;
        const dmg=damageAmount(state,p.active,q.active,raw,{ignoreTargetEffects:option.attack?.name==='Max Miracle'});
        return dmg>=remainingHp(state,q.active)?1000+dmg-(option.attack?.name==='Techno Blast'?100:0):dmg-(option.attack?.name==='Techno Blast'?35:0);
      }
      if(p.deckId==='ns-zoroark'&&strategy!=='easy'&&u&&p.active&&q.active){
        return zoroarkCopyValue(state,p,q,p.active,u,option.attackIndex??0);
      }
      if(p.deckId==='slowking'&&strategy!=='easy')return slowkingCopyScore(state,p,q,id,option.attackIndex??0);
      return option.attack?.damage??-1;
    }
    if(prompt==='searchTop'&&p.deckId==='basic-box'&&strategy!=='easy'&&id){
      const units=field(p);
      if(energy(id)){
        const useful=Math.max(0,...units.map(u=>attachmentValue(state,p,q,u,id,strategy)));
        const grass=cards[id].type==='Grass'&&units.some(u=>candidateId(u)==='TWM/25');
        return useful+(grass?100:0)+(!state.attached&&!p.hand.some(energy)?120:0);
      }
      if(basic(id))return Math.max(0,basicBoxBenchValue(state,p,q,id))+30;
      if(cards[id].rule==='Energy Switch')return units.some(u=>u.energy.length>=2)?180:30;
      if(cards[id].rule==='Area Zero Underdepths')return state.stadium?.id!=='SCR/131'&&units.some(u=>cardOf(u).tera)?170:15;
      return chooseCard(state,p,q,id,strategy);
    }
    if(prompt==='searchTop'&&p.deckId==='slowking'&&strategy!=='easy'){
      if(!id)return -10;
      if(academyCopyReady(state,p))return slowkingTemplateValue(state,p,q,id);
      if(p.active&&candidateId(p.active)==='MEG/104'&&p.runErrandTurn!==state.turn){
        const selected=context?.selected??[];
        const hand=[...p.hand,...selected];
        const lines=field(p).filter(u=>['SCR/57','SCR/58'].includes(candidateId(u)));
        const ready=lines.find(u=>candidateId(u)==='SCR/58'&&!missingEnergy(u,'PC',state));
        const basicCount=lines.filter(u=>candidateId(u)==='SCR/57').length;
        if(id==='SCR/58'&&basicCount>hand.filter(x=>x==='SCR/58').length)return 650;
        if(energy(id)&&!state.attached&&!hand.some(energy)&&lines.some(u=>missingEnergy(u,'PC',state)>0))return 620+(id==='POR/88'?25:0);
        if(id==='PFL/94'&&p.discard.includes('MEE/13')&&benched(p).some(u=>['SCR/57','SCR/58'].includes(candidateId(u))&&missingEnergy(u,'PC',state)>0)&&!hand.includes(id))return 590;
        if(id==='SCR/57'&&lines.length+hand.filter(x=>x==='SCR/57').length<2)return 560;
        if(id==='SFA/54'&&state.stadium?.id!=='SFA/54'&&!hand.includes(id))return 510;
        if(ready&&(state.stadium?.id==='SFA/54'||hand.includes('SFA/54'))){
          const projected={...p,active:ready};
          const value=slowkingTemplateValue(state,projected,q,id);
          const current=Math.max(0,...hand.map(x=>slowkingTemplateValue(state,projected,q,x)));
          if(value>=160&&value>current+40)return 480+Math.min(200,value*.15);
        }
      }
    }
    if(prompt==='topDeck'){
      if(p.deckId==='slowking'&&strategy!=='easy'&&academyCopyReady(state,p)&&p.hand.some(x=>slowkingTemplateValue(state,p,q,x)>=60))
        return id?slowkingTemplateValue(state,p,q,id):-10;
      return id?Math.max(academyCopyReady(state,p)?academyCopyValue(id)+10:0,academyProtectValue(state,p,q,id),1):-5;
    }
    if(prompt==='heal')return u?.damage??-1;
    if(prompt==='metalMaker'&&p.deckId==='mega-excadrill'&&strategy!=='easy')return id?100:-10;
    if(prompt==='pokegear'||prompt==='metalMaker')return id?chooseCard(state,p,q,id,strategy):-1;
  }
  if (prompt === 'lockAttack') {
    const missing = missingEnergy(u, option.attack.cost);
    return attackValue(state, q, u, option.attack, option.attackIndex, p) / (missing + 1);
  }
  if (prompt === 'starter') {
    if(state.format==='standard'&&p.deckId==='mega-excadrill'&&strategy!=='easy'){
      const ready=p.hand.includes('MEE/16');
      const engines=p.hand.filter(x=>x==='TEF/113').length;
      return ({'PBL/46':ready&&engines<2?250:200,'TEF/113':115,'BLK/67':90,'DRI/10':50,'ASC/142':40}[id]??20);
    }
    if(state.format==='standard'&&p.deckId==='mega-lucario'&&strategy!=='easy')return ({'MEG/75':220,'MEG/76':205,'TEF/128':150,'MEG/74':120}[id]??30);
    if(state.format==='standard'&&p.deckId==='hydrapple'&&strategy!=='easy'){const setup=hydrappleSetupNeed(state,p);return ({'TWM/25':p.hand.includes('MEE/9')?240:205,'MEG/12':setup>=3&&p.hand.includes('MEE/9')?230:150,'ASC/8':110,'TWM/17':90}[id]??30);}
    if(state.format==='standard'&&p.deckId==='ns-zoroark'&&strategy!=='easy'){
      if(id==='ASC/16')return 220;
      if(id==='JTG/97')return 200;
      if(id==='TWM/95')return 125;
      if(id==='POR/62')return 100;
      if(id==='ASC/155')return 50;
      return 30;
    }
    if(state.format==='standard'&&p.deckId==='slowking'&&strategy!=='easy'){
      if(id==='SCR/57')return q.deckId==='mega-lucario'?250:195;
      if(id==='MEG/104')return q.deckId==='mega-lucario'?180:250;
      if(id==='SSP/76')return 150;
      if(id==='POR/62')return 110;
      return 20;
    }
    if(state.format==='standard'&&p.deckId==='basic-box'&&strategy!=='easy'){
      if(id==='MEG/104')return q.deckId==='mega-lucario'?165:220;
      if(id==='TWM/25')return q.deckId==='mega-lucario'?235:185;
      if(id==='SSP/76')return 160;
      if(id==='TEF/123')return 130;
      if(id==='POR/62')return 100;
      return 40;
    }
    if(state.format==='standard'&&p.deckId==='alakazam-clefairy'&&strategy!=='easy'){
      if(id==='JTG/120')return 180;
      if(id==='TWM/80')return 160;
      if(id==='MEG/54')return 145;
      if(id==='JTG/56')return 60;
      return 20;
    }
    if(state.format==='standard'&&p.deckId==='dragapult-hammers'&&strategy!=='easy'){
      if(id==='ASC/16')return 200;
      if(id==='TEF/128')return 150;
      if(id==='ASC/158')return 135;
      if(id==='ASC/99')return 60;
      return 20;
    }
    const test = fromCard(id, p.index);
    const outlet = cards[id].attacks.some(a => a.cost === 'C' || a.cost.length === 1 && p.hand.some(x => energy(x) && missingEnergy({ ...test, energy: [x] }, a.cost) === 0));
    return chooseCard(state, p, q, id, strategy) + (outlet ? 22 : 0) + (id === 'MEG/75' ? 12 : 0) -
      (strategy === 'pro' && p.deckId === 'bug-out' && bugReserves.has(id) ? 80 : 0);
  }
  if (prompt === 'openingBench' || prompt === 'searchBench') {
    if(state.format==='standard'&&p.deckId==='mega-lucario'&&strategy!=='easy')return option.kind==='pass'?0:lucarioBenchValue(state,p,q,id);
    if(state.format==='standard'&&p.deckId==='hydrapple'&&strategy!=='easy')return option.kind==='pass'?0:hydrappleBenchValue(state,p,q,id);
    if(state.format==='standard'&&p.deckId==='ns-zoroark'&&strategy!=='easy')return option.kind==='pass'?0:zoroarkBenchValue(state,p,q,id);
    if(state.format==='standard'&&p.deckId==='slowking'&&strategy!=='easy')return option.kind==='pass'?0:slowkingBenchValue(state,p,q,id);
    if(state.format==='standard'&&p.deckId==='basic-box'&&strategy!=='easy')return option.kind==='pass'?0:basicBoxBenchValue(state,p,q,id);
    if(state.format==='standard'&&p.deckId==='alakazam-clefairy'&&strategy!=='easy')return option.kind==='pass'?0:alakazamBenchValue(state,p,q,id);
    if(state.format==='standard'&&p.deckId==='dragapult-hammers'&&strategy!=='easy')return option.kind==='pass'?0:dragapultBenchValue(state,p,q,id);
    if (state.format==='standard' && p.deckId==='mega-excadrill' && strategy!=='easy') return option.kind==='pass'?0:excadrillBenchValue(state,p,q,id);
    if (strategy === 'pro' && p.deckId === 'bug-out') {
      if (option.kind === 'pass') return 14;
      if (bugReserves.has(id)) return emergencyBench(state, p, q) ? 32 : -35;
    }
    return option.kind === 'pass' ? benched(p).length >= 2 ? 48 : 2 : chooseCard(state, p, q, id, strategy);
  }
  if (prompt === 'promote' || prompt === 'switch' || prompt === 'forcedSwitch') {
    if (!u) return -1;
    if(state.format==='standard'&&p.deckId==='mega-lucario'&&strategy!=='easy'&&q.active){
      if(prompt==='switch'&&p.active)return lucarioRotationValue(state,p,q,u);
      const own={...p,active:u,bench:p.bench.map(v=>v===u?null:v)};
      const board={...state,players:state.players.map(v=>v.index===p.index?own:v)};
      const raw=guaranteedAttackDamage(board,own,q,u),hp=remainingHp(board,q.active);
      const price=boxAttackPrizes(board,u),danger=publicThreat(board,q,u)>=remainingHp(board,u);
      return unitValue(board,own,q,u,strategy)+Math.min(raw,hp)*.7+(raw>=hp?340+(3-price)*65:0)-(danger?price*45:0);
    }
    if(prompt==='promote'&&state.format==='standard'&&p.deckId==='ns-zoroark'&&strategy!=='easy'&&q.active){
      const own={...p,active:u,bench:p.bench.map(v=>v===u?null:v)};
      const board={...state,players:state.players.map(v=>v.index===p.index?own:v)};
      const raw=guaranteedAttackDamage(board,own,q,u),hp=remainingHp(board,q.active);
      const danger=publicThreat(board,q,u)>=remainingHp(board,u);
      const template=candidateId(u)==='ASC/155'&&field(p).filter(v=>candidateId(v)==='ASC/155').length===1;
      return unitValue(board,own,q,u,strategy)+Math.min(raw,hp)*.7+(raw>=hp?350:0)-(danger?boxAttackPrizes(board,u)*45:0)-(template?160:0);
    }
    if(prompt==='switch'&&state.format==='standard'&&p.deckId==='ns-zoroark'&&strategy!=='easy'&&p.active&&q.active)
      return zoroarkSwitchValue(state,p,q,u,Boolean(context?.poisonSwitch));

    if(state.format==='standard'&&p.deckId==='mega-excadrill'&&strategy!=='easy'&&q.active){
      const raw=guaranteedAttackDamage(state,p,q,u),hp=remainingHp(state,q.active);
      const price=boxAttackPrizes(state,u);
      const danger=publicThreat(state,q,u)>=remainingHp(state,u);
      const engine=candidateId(u)==='TEF/114'&&field(p).filter(v=>candidateId(v)==='TEF/114').length<=1;
      return unitValue(state,p,q,u,strategy)+Math.min(raw,hp)*.7+(raw>=hp?340+(3-price)*85:0)-(danger?price*35:0)-(engine&&danger?170:0);
    }
    if(state.format==='standard'&&p.deckId==='slowking'&&strategy!=='easy'&&q.active){
      const prepared=slowkingPreparedValue(state,p,q,u);
      return unitValue(state,p,q,u,strategy)+Math.max(prepared,bestAttack(state,p,q,u,{moved:true}))*.8+(prepared>=120?130:0);
    }
    if(state.format==='standard'&&p.deckId==='basic-box'&&strategy!=='easy'&&q.active){
      const power=bestAttack(state,p,q,u,{moved:true}),hp=remainingHp(state,q.active);
      const prize=Math.max(1,(cardOf(u).prizeValue??1)-Number(u.tool==='JTG/151'&&candidateId(u)==='JTG/56'&&state.stadium?.id!=='TWM/153'));
      return unitValue(state,p,q,u,strategy)+Math.min(power,hp)*.65+(power>=hp?330-65*(prize-1):0);
    }
    if(state.format==='standard'&&p.deckId==='alakazam-clefairy'&&strategy!=='easy'&&q.active){
      const damage=bestAttack(state,p,q,u,{moved:true});
      const prize=cardOf(u).prizeValue??1;
      const hp=remainingHp(state,q.active);
      return unitValue(state,p,q,u,strategy)+Math.min(damage,hp)*.55+(damage>=hp?300-80*(prize-1):0);
    }
    return unitValue(state, p, q, u, strategy) + bestAttack(state, p, q, u, { moved: true }) * 0.55;
  }
  if (prompt === 'gust' || prompt === 'snipe' || prompt === 'returnBench') {
    const value = u ? unitValue(state, q, p, u, strategy) : 20;
    if (prompt === 'returnBench') return value;
    if (prompt === 'snipe') {
      if (!u) return -10;
      if(context?.copyDamage&&strategy!=='easy'){
        const power=damageAmount(state,context.attacker??p.active,u,context.copyDamage);
        const hp=remainingHp(state,u);
        if(hp<=0)return -1000;
        if(power<=0)return -100;
        const gained=power>=hp?(cardOf(u).prizeValue??1):0;
        const pending=field(q).filter(v=>v!==u&&remainingHp(state,v)<=0).reduce((sum,v)=>sum+(cardOf(v).prizeValue??1),0);
        return Math.min(power,hp)+(gained?250+100*gained:0)+(gained&&gained+pending>=p.prizes.length?10000:0)+u.energy.length*4;
      }
      if(p.deckId==='basic-box'&&p.active&&candidateId(p.active)==='TWM/64'){
        const damage=damageAmount(state,p.active,u,120);
        return damage>=remainingHp(state,u)?500+100*(cardOf(u).prizeValue??1):damage+value/3;
      }
      const power = damageAmount(state, p.active, u, 30 * p.active.energy.filter(e => providesMiniEnergy(p.active, e, 'D')).length);
      return power >= remainingHp(state, u) ? 300 + value : power + (u === q.active ? 10 : 0) + value / 3;
    }
    if(state.format==='standard'&&strategy!=='easy'&&prompt==='gust'&&p.active&&q.active){
      return standardGustValue(state,p,q,u);
    }
    if(p.deckId==='mega-lucario'&&strategy!=='easy'&&prompt==='gust'&&p.active&&q.active){
      const current=bestAttack(state,p,q,p.active);
      if(!u)return current>=remainingHp(state,q.active)?300:50;
      const power=bestAttack(state,p,{...q,active:u},p.active);
      const prizes=cardOf(u).prizeValue??1;
      if(power>=remainingHp(state,u))return 250+prizes*100+(prizes>=p.prizes.length?1000:0);
      return -20;
    }
    if (!u) return 50;
    const canKo = bestAttack(state, p, { ...q, active: u }, p.active) >= remainingHp(state, u);
    const currentKo = bestAttack(state, p, q, p.active) >= remainingHp(state, q.active);
    return canKo ? 180 + value : (currentKo ? -10 : 45 - value * 0.2);
  }
  if(state.format==='standard'&&p.deckId==='basic-box'&&strategy!=='easy'){
    if(context?.ironLeaves){
      const dest=context.target;
      if(!missingEnergy(dest,'GGC',state))return option.kind==='pass'?1000:-1000;
      const value=(from,index)=>{
        const e=from.energy[index];
        const after={...dest,energy:[...dest.energy,e]};
        const gap=missingEnergy(dest,'GGC',state)-missingEnergy(after,'GGC',state);
        const stripped={...from,energy:from.energy.filter((_,i)=>i!==index)};
        const loss=Math.max(0,bestAttack(state,p,q,from)-bestAttack(state,p,q,stripped));
        return gap?300-loss*.5+(candidateId(from)==='TWM/25'&&from.energy.length>3?50:0):-100;
      };
      if(prompt==='energySwitchFrom')return u?Math.max(...u.energy.map((_,i)=>value(u,i))):0;
      if(prompt==='transferAttached')return value(context.from,option.index);
    }
    if(prompt==='energySwitchFrom')return u?Math.max(-1000,...u.energy.map((_,i)=>boxBestTransfer(state,p,q,u,i))):0;
    if(prompt==='transferAttached'&&context?.energySwitch)return boxBestTransfer(state,p,q,context.from,option.index);
    if(prompt==='energySwitchTo'&&context?.energySwitch&&u)return boxTransferValue(state,p,q,context.from,context.index,u);
  }
  if(prompt==='benchReduction'&&u&&state.format==='standard'&&strategy!=='easy'){
    if(p.deckId==='basic-box')return boxBenchSacrifice(state,p,q,u);
    return -unitValue(state,p,q,u,strategy)+(u.damage??0)*.6;
  }
  if(prompt==='pumpBonus'&&strategy!=='easy'&&(context?.pump||state.format==='standard'&&p.deckId==='basic-box')){
    const attacker=context?.attacker??p.active;
    const ko=benched(q).some(u=>remainingHp(state,u)>0&&damageAmount(state,attacker,u,120)>=remainingHp(state,u));
    return option.kind==='pass'?(ko?0:10):(ko?20:0);
  }
  if (prompt === 'cyclone') return option.kind === 'pass' ? 1 : q.active.energy.length >= 2 && benched(q).every(v => v.energy.length === 0) ? 2 : 0;
  if ((prompt === 'recoverEnergy' || prompt === 'transferAttached') && context?.target && option.kind !== 'pass') {
    return 30 + attachmentValue(state, p, q, context.target, id, strategy);
  }
  if(prompt==='discard'&&state.format==='standard'&&p.deckId==='slowking'&&strategy!=='easy'&&id){
    const count=p.hand.filter(x=>x===id).length;
    const lines=field(p).filter(u=>['SCR/57','SCR/58'].includes(candidateId(u)));
    if(id==='SCR/58'&&lines.some(u=>candidateId(u)==='SCR/57')&&count<=1)return -300;
    if(id==='SCR/57'&&lines.length<2&&count<=1)return -280;
    if(id==='SFA/54'&&count===1&&state.stadium?.id!=='SFA/54')return -180;
    if(energy(id)&&!state.attached&&p.hand.filter(energy).length===1)return -230;
    if(id==='MEE/13'&&(state.attached||p.hand.filter(energy).length>1)&&p.hand.includes('PFL/94')&&benched(p).some(u=>['SCR/57','SCR/58'].includes(candidateId(u))&&missingEnergy(u,'PC',state)>0)&&!p.discard.includes(id))return 180;
    if(count===1){
      if(id==='CRI/61')return -190;
      if(id==='POR/52'&&['hydrapple','mega-excadrill','basic-box'].includes(q.deckId))return -170;
      if(id==='SFA/47'&&['dragapult-hammers','alakazam-clefairy','ns-zoroark','hydrapple'].includes(q.deckId))return field(q).filter(u=>remainingHp(state,u)<=110).length>=2&&!field(q).some(u=>candidateId(u)==='DRI/10')?-260:-175;
      if(id==='DRI/78'&&q.deckId==='basic-box')return -145;
      if(id==='PBL/41'&&['mega-excadrill','dragapult-hammers'].includes(q.deckId))return -130;
      if(id==='MEE/15'&&field(p).some(u=>candidateId(u)==='TWM/95'&&!u.energy.some(e=>providesMiniEnergy(u,e,'D'))))return -140;
    }
    if(count>1&&['SFA/47','SFA/54','SCR/58'].includes(id))return 75;
  }
  if(prompt==='discard'&&state.format==='standard'&&p.deckId==='mega-lucario'&&strategy!=='easy'&&id){
    if(basicEnergy(id)&&cards[id].type==='Fighting'&&(p.hand.filter(x=>x===id).length>=2||state.attached))return 150;
    if(['MEG/76','MEG/77','MEG/74','MEG/75','POR/87'].includes(id)&&p.hand.filter(x=>x===id).length===1)return -100;
  }
  if(prompt==='discard'&&state.format==='standard'&&p.deckId==='hydrapple'&&strategy!=='easy'&&id){
    const copies=p.hand.filter(x=>x===id).length;
    if(basicEnergy(id)){
      const engines=field(p).filter(u=>['TWM/25','SCR/14'].includes(candidateId(u))).length;
      return copies<=Math.max(2,engines+Number(!state.attached))?-220:copies>=5?65:-30;
    }
    if(copies>1&&['MEG/117','MEG/119','MEG/114'].includes(id))return 150;
    const value=hydrappleSearchValue(state,p,q,id);
    if(value!==null)return 90-value;
    if(id==='ASC/196'&&copies===1)return -80;
  }
  if(prompt==='discard'&&state.format==='standard'&&p.deckId==='ns-zoroark'&&strategy!=='easy'&&id){
    const v=zoroarkDiscardValue(state,p,q,id);
    if(v!==null)return v;
  }
  if (prompt === 'discard' || prompt === 'bottom' || prompt === 'discardAttached' || prompt === 'transferAttached') {
    if (option.kind === 'pass') return prompt === 'bottom' && p.deck.length <= 8 && p.deckId === 'bug-out' ? 0 : 11;
    if (prompt === 'bottom' && p.deckId === 'bug-out' && ['DLR/3', 'DLR/6', 'DLR/58', 'PBL/9'].includes(id)) {
      if (strategy === 'pro') {
        if (bugReserves.has(id)) return emergencyBench(state, p, q) && !p.hand.some(x => basic(x) && !bugReserves.has(x)) ? -10 : 110;
        if (id === 'DLR/3' && p.hand.filter(x => x === id).length === 1 && !cone(p, 'Masquerain')) return -22;
        if (id === 'DLR/6' && !benched(p).length) return -12;
      }
      if (id !== 'DLR/3' || p.hand.filter(x => x === id).length > 1 || cone(p, 'Masquerain')) return 80;
    }
    if (prompt === 'discardAttached' || prompt === 'transferAttached') return cards[id].kind === 'Special Energy' ? 20 : 5;
    return 36 - chooseCard(state, p, q, id, strategy);
  }
  if(state.format==='standard'&&p.deckId==='alakazam-clefairy'&&strategy!=='easy'){
    if(prompt==='recover'&&id)return alakazamRecoveryValue(state,p,q,id);
    if(prompt==='recycle')return option.kind==='pass'?0:20+Math.max(0,alakazamSearchValue(state,p,q,id)??0)+(['MEG/54','TWM/80','MEG/55','MEG/56','JTG/120','TEF/129'].includes(id)?100:0);
  }
  if (prompt === 'recycle') return option.kind === 'pass' ? 4 : chooseCard(state, p, q, id, strategy) + 22;
  if(prompt==='recover'&&state.format==='standard'&&p.deckId==='slowking'&&strategy!=='easy'&&id&&academyCopyReady(state,p)&&state.stadium?.id==='SFA/54'&&!state.usedStadium?.has('SFA/54')){
    const current=Math.max(0,slowkingTemplateValue(state,p,q,p.knownTop?.[0]),...p.hand.map(x=>slowkingTemplateValue(state,p,q,x)));
    const recovered=slowkingTemplateValue(state,p,q,id);
    if(recovered>=160&&recovered>current+40)return 1000+recovered;
  }
  if (prompt === 'searchHand' || prompt === 'recover' || prompt === 'recon' || prompt === 'recoverEnergy') {
    return option.kind === 'pass' ? 0 : chooseCard(state, p, q, id, strategy);
  }
  if (prompt === 'beatScalesCards') {
    if (option.kind === 'pass') return 0;
    return Math.max(0, ...field(p).filter(u => cardOf(u).type === 'Dragon')
      .map(u => attachmentValue(state, p, q, u, id, strategy))) + 1;
  }
  if(prompt==='accelerate'&&state.format==='standard'&&p.deckId==='mega-lucario'&&strategy!=='easy'&&u){
    const cid=candidateId(u);
    if(['MEG/76','MEG/77'].includes(cid)&&missingEnergy(u,'FF',state)>0)return 250+(cid==='MEG/77'?45:0)+(missingEnergy(u,'FF',state)===1?55:0);
    if(cid==='MEG/75'&&!u.energy.length&&field(p).some(v=>candidateId(v)==='MEG/74'))return 170;
    if(['MEG/72','MEG/73','TWM/112'].includes(cid)&&u.energy.length<3)return 100;
    return -20;
  }
  if(prompt==='accelerate'&&state.format==='standard'&&p.deckId==='hydrapple'&&strategy!=='easy'&&u){
    const hp=remainingHp(state,u),threat=publicThreat(state,q,u),heal=Math.min(30,u.damage);
    const next=publicThreat(state,q,{...u,damage:Math.max(0,u.damage-heal)});
    const saved=heal>0&&threat>=hp&&next<hp+heal;
    const engine=candidateId(u)==='MEG/10'||candidateId(u)==='SCR/14';
    const phantom=nextTurnDragapult(state,q)&&u!==p.active&&hp<=60&&hp+heal>60;
    return attachmentValue(state,p,q,u,'MEE/9',strategy)+heal*.8+(saved?170+boxAttackPrizes(state,u)*55+(engine?65:0):0)+(phantom?120:0);
  }
  if(prompt==='accelerate'&&state.format==='standard'&&p.deckId==='ns-zoroark'&&strategy!=='easy'&&u){
    const cid=candidateId(u);
    return zoroarkChargeValue(state,p,q,u);
  }
  if (prompt === 'accelerate' || prompt.startsWith('beatScales:')) {
    if (!u) return 0;
    const sources = context?.energies ?? [prompt.split(':')[1] ?? p.discard.find(basicEnergy) ?? p.hand.find(energy)].filter(Boolean);
    if (remainingHp(state, u) <= (context?.damage ?? 0)) return -2;
    if (context?.damage && candidateId(u) === 'BRS/21' && u.damage === 0) return 140;
    if(prompt==='accelerate'&&state.format==='standard'&&p.deckId==='slowking'&&strategy!=='easy'&&p.discard.includes('MEE/13')&&sources.every(e=>e==='MEE/13')){
      const cid=candidateId(u);
      if(!['SCR/57','SCR/58','JTG/56','30C/66'].includes(cid))return -100;
      const before=missingEnergy(u,'PC',state),charged={...u,energy:[...u.energy,'MEE/13']};
      const after=missingEnergy(charged,'PC',state);
      if(after>=before)return -80;
      const manual=!state.attached?p.hand.filter(energy):[];
      const final=Math.min(after,...manual.map(e=>missingEnergy({...charged,energy:[...charged.energy,e]},'PC',state)));
      const evolved=cid==='SCR/58'||cid==='SCR/57'&&p.hand.includes('SCR/58')&&u.putOnTurn!==state.turn;
      const backup=field(p).some(v=>v!==u&&candidateId(v)==='SCR/58'&&!missingEnergy(v,'PC',state));
      return attachmentValue(state,p,q,u,'MEE/13',strategy)+(final===0&&evolved&&!backup?150:0)+(after===0?95:0);
    }
    if(prompt==='accelerate'&&state.format==='standard'&&p.deckId==='alakazam-clefairy'&&strategy!=='easy'&&p.discard.includes('MEE/13')&&sources.every(e=>e==='MEE/13'))return alakazamPatchPlan(state,p,q,u);
    if(prompt==='accelerate'&&state.format==='standard'&&p.deckId==='dragapult-hammers'&&strategy!=='easy'){
      const candidates=sources.length?sources:['MEE/2','MEE/5','MEE/7'];
      return Math.max(...candidates.map(e=>attachmentValue(state,p,q,u,e,strategy)));
    }
    if(prompt==='accelerate'&&state.format==='standard'&&p.deckId==='mega-excadrill'&&strategy!=='easy'&&!sources.length)
      return attachmentValue(state,p,q,u,'MEE/16',strategy);
    if(prompt==='accelerate'&&state.format==='standard'&&p.deckId==='mega-excadrill'&&strategy!=='easy'&&sources.every(id=>cards[id]?.type==='Metal'))
      return Math.max(...sources.map(id=>attachmentValue(state,p,q,u,id,strategy)));
    return Math.max(10, ...sources.map(id => attachmentValue(state, p, q, u, id, strategy))) + 8;
  }
  if (prompt === 'rareCandyTarget') {
    if(state.format==='standard'&&p.deckId==='alakazam-clefairy'&&strategy!=='easy'&&u){
      const evolved={...u,stack:[...u.stack,'MEG/56']};
      const ready=!missingEnergy(evolved,'P',state);
      return (ready?120:0)+(u===p.active&&ready?160:0)+(publicThreat(state,q,u)>=remainingHp(state,u)&&publicThreat(state,q,evolved)<remainingHp(state,evolved)?100:0);
    }
    const stage = nextStage(p, u);
    const evolution = stage && nextStage(p, fromCard(stage, p.index));
    return unitValue(state, p, q, u, strategy) + (evolution && strategy === 'pro' && !holdEvolution(state, p, q, { target: u, card: evolution }) ? 90 : 0);
  }
  if (prompt === 'searchEnergyAttach' || prompt === 'searchEvolution' || prompt === 'rareCandy') return option.kind === 'pass' ? -1 : 50 + signatureValue(p, id);
  if(prompt==='evolutionDraw'&&state.format==='standard'&&p.deckId==='alakazam-clefairy'&&strategy!=='easy'){
    if(option.kind==='pass')return 1;
    const n=option.number??3;
    return p.deck.length>n+1?10:-10;
  }
  if (prompt === 'evolutionDraw') return option.kind === 'pass' ? p.deck.length < 4 ? 4 : 0 : 3;
  if (prompt === 'mulliganDraw') return option.number;
  return 0;
}

// New-format archetypes: strategy uses own hand, public zones, and the legal
// choices supplied by the engine. It never reads the opponent's hidden cards.
const newArchetype = p => ['crustle','dragapult-blaziken'].includes(p.deckId);
const crustleLine = ['DRI/11','DRI/12'];
const pultLine = ['TWM/128','TWM/129','TWM/130'];
const chickenLine = ['DRI/40','DRI/41','JTG/24'];
const lineCount = (p,ids) => field(p).filter(u=>ids.includes(candidateId(u))).length;
const hasCounterMover = p => ['ASC/99','TWM/95','SIT/59'].some(id=>deckLists[p.deckId]?.[id]);
const checkupProtected = (state,u) => state.stadium?.id==='TWM/149'&&u.energy.length>0 ||
  ['TEF/140','PAR/159'].includes(u.tool)&&cardOf(u).ancient&&state.stadium?.id!=='TWM/153';
const isPechProtected = (state,u) => checkupProtected(state,u)||u.energy.includes('TEF/161')||
  (cardOf(u).type==='Fighting'&&u.energy.includes('POR/87'))||hasMiniTurnEffect(u,'attackProtection',state.turn);
const escapeCount=(state,q)=>Object.keys(deckLists[q.deckId]??{}).reduce((n,id)=>n+(
  ['Switch','Switch Cart','Escape Rope','Prime Catcher'].includes(cards[id]?.rule)||id==='TEF/25'||id==='SFA/39' ? remainingPublicCopies(state,q,id):0),0);
const canEvolveOut=(state,q,u)=>Object.keys(deckLists[q.deckId]??{}).some(id=>pokemon(id)&&remainingPublicCopies(state,q,id)>0&&
  (cards[id].evolvesFrom===cardOf(u).species || cardOf(u).stage===0&&cards[id].stage===2&&matchupHas(state,q,c=>c?.rule==='Rare Candy')&&
    Object.keys(deckLists[q.deckId]??{}).some(mid=>pokemon(mid)&&cards[mid].evolvesFrom===cardOf(u).species&&cards[id].evolvesFrom===cards[mid].species)));
function trapScore(state,p,q,u,target){
 if(isPechProtected(state,target))return 0;
 const base=damageAmount({...state,players:state.players.map(v=>v.index===q.index?{...q,active:target}:v)},u,target,10);
 const hp=remainingHp(state,target),prize=cardOf(target).prizeValue??1;
 const extra=60;
 if(hp<=base+extra)return 450+110*prize+(prize>=p.prizes.length?10000:0);
 const outs=escapeCount(state,q),evolve=canEvolveOut(state,q,target);
 // A KO at checkup does not activate opponent-turn-KO rewards. A possible
 // switch/evolution or counter attack reduces, but does not erase, trap value.
 const board={...state,players:state.players.map(v=>v.index===q.index?{...q,active:target}:v.index===p.index?{...p,active:u}:v)};
 const threat=activePublicThreat(board,{...q,active:target},u);
 const canAttack=threat>=remainingHp(state,u);
 const confused=target.confused || p.hand.includes('PBL/75')&&cardOf(target).type!=='Darkness'&&!hasMiniTurnEffect(p,'itemLock',state.turn);
 const survives=!canAttack||confused;
 const secondTick=hp<=base+extra*2 && survives&&!evolve;
 const thirdTick=hp<=2*base+extra*3 && survives&&!evolve;
 return 65+Math.min(100,hp*.32)+(secondTick?160+prize*55:thirdTick?92+prize*35:0)+(confused?35:0)
   -(outs?Math.min(100,outs*24):0)-(evolve?100:0)-(canAttack&&!confused?75:0)
   +(target.energy.length===0&&!evolve?40:0);
}
function newBenchPriority(state,p,q,id){
 const units=field(p),room=p.bench.filter(u=>!u).length,has=ids=>lineCount(p,ids);
 if(p.deckId==='crustle'){
   if(id==='DRI/11')return has(crustleLine)<2?320:has(crustleLine)<3&&room>=2?110:-80;
   if(id==='MEG/104')return !has([id])?280:has([id])===1&&has(crustleLine)>=2&&room>=3&&q.deckId==='alakazam-clefairy'?85:-100;
   if(id==='DLR/80')return state.turn<=4&&!has([id])&&has(crustleLine)+has(['MEG/104'])>0&&room>1?155:-80;
 }else{
   if(id==='TWM/128')return has(pultLine)<2?340:has(pultLine)<3&&room>2?125:-70;
   if(id==='DRI/40')return has(chickenLine)===0&&has(pultLine)>=1?245:has(chickenLine)===0?150:has(chickenLine)===1&&has(pultLine)>=2&&room>2?100:-80;
   if(id==='PR-SV/149'){
     const target=field(q).some(u=>!isPechProtected(state,u)&&!canEvolveOut(state,q,u)&&!u.energy.length);
     const canPower=p.hand.some(e=>cards[e]?.type==='Darkness')||has(['JTG/24'])||p.hand.includes('SCR/133');
     const canPlan=has(pultLine)>=2&&room>1&&(target||['dragapult-hammers','dragapult-blaziken','basic-box','ns-zoroark'].includes(q.deckId));
     if(q.deckId==='crustle'&&!target)return -100;
     return has([id])===0&&canPlan?canPower?180:90:has([id])===1&&canPlan&&room>=3&&canPower?60:-95;
   }
   if(id==='CRI/70')return !has([id])&&hasCounterMover(q)&&has(pultLine)>=2&&room>1&&(!has(['TWM/95'])||q.deckId==='dragapult-hammers'||q.deckId==='dragapult-blaziken')?145:-100;
   if(id==='TWM/95')return !has([id])&&has(pultLine)>=2&&room>1&&(!has(['CRI/70'])||state.stadium?.id==='DRI/180')?145:-95;
   if(id==='ASC/16')return !has([id])&&state.turn<=4&&room>1&&(has(pultLine)<2||p.active?.stack.at(-1)==='DRI/40')?120:-95;
   if(id==='POR/62')return !has([id])&&state.turn>0&&state.stadium?.id!=='DRI/180'&&!state.supporter&&!p.hand.some(x=>cards[x]?.kind==='Supporter')&&room>=1?205:-120;
   if(id==='ASC/142')return !has([id])&&state.turn>0&&p.lastOpponentTurnKnockout===state.turn-1&&p.hand.length<6&&p.deck.length>=4&&room>=1?240:-120;
 }
 return -100;
}
function deckPlanCost(p,u){
 const cid=candidateId(u);
 if(crustleLine.includes(cid))return 'GCC';
 if(cid==='MEG/104')return 'CCC';
 if(pultLine.includes(cid))return 'RP';
 if(chickenLine.includes(cid))return 'RC';
 if(cid==='PR-SV/149')return 'DC';
 if(cid==='TWM/95')return 'D';
 if(cid==='ASC/142')return 'CCC';
 return null;
}
function newAttachPriority(state,p,q,u,id){
 const cid=candidateId(u),cost=deckPlanCost(p,u);
 if(!cost)return -120;
 const before=missingEnergy(u,cost,state),charged={...u,energy:[...u.energy,id]},after=missingEnergy(charged,cost,state);
 const delta=before-after,typ=cards[id].type;
 let n=delta?125+45*Number(after===0): -140;
 if(cid==='DRI/11'&&u===p.active&&!u.energy.length&&p.deck.length&&remainingPublicCopies(state,p,'DRI/12')>0)n+=105;
 if(p.deckId==='crustle'){
   if(crustleLine.includes(cid)){
     n+=delta?65:0;
     if(id==='POR/86')n+=before===after?140:65;
     if(id==='TEF/161'&&!u.energy.includes(id))n+=['dragapult-hammers','dragapult-blaziken','ns-zoroark'].includes(q.deckId)?105:35;
     if(id==='JTG/159'&&q.active&&!cardOf(q.active).ruleBox)n+=45;
     if(after===0&&before===0&&id==='POR/86')n+=55;
   }else{
     if(id==='POR/86'&&field(p).some(v=>crustleLine.includes(candidateId(v))&&missingEnergy(v,'GCC',state)>0))n-=110;
     if(id==='TEF/161'&&field(p).some(v=>crustleLine.includes(candidateId(v))&&!v.energy.includes(id)))n-=60;
   }
 }else{
   if(pultLine.includes(cid))n+=delta?72:0;
   if(chickenLine.includes(cid))n+=delta?35:0;
   // Against a Crustle wall, keep and charge a single-prize Fire attacker.
   if(q.deckId==='crustle'&&['DRI/40','DRI/41'].includes(cid)&&delta&&field(q).some(v=>crustleLine.includes(candidateId(v))))n+=95;
   if(cid==='PR-SV/149'){
     const useful=field(q).some(v=>!isPechProtected(state,v)&&!canEvolveOut(state,q,v));
     n+=useful&&delta?65: -50;
     if(typ==='Darkness'&&!u.energy.some(e=>cards[e].type==='Darkness'))n+=65;
   }
   if(cid==='TWM/95'){
     if(typ!=='Darkness'||!delta)return -200;
     const locked=state.stadium?.id!=='DRI/180'&&[p,q].some(x=>field(x).some(v=>candidateId(v)==='CRI/70'));
     return locked? -60:field(p).some(v=>v.damage>=10)?270:100;
   }
   if(typ==='Darkness'&&cid!=='PR-SV/149'&&cid!=='TWM/95'&&field(p).some(v=>['PR-SV/149','TWM/95'].includes(candidateId(v))&&!v.energy.some(e=>cards[e].type==='Darkness')))n-=130;
   if(typ==='Fire'&&cid==='PR-SV/149'&&field(p).some(v=>pultLine.concat(chickenLine).includes(candidateId(v))&&missingEnergy(v,'R',state)>0))n-=70;
 }
 if(delta&&u===p.active)n+=30;
 if(delta&&q.active&&remainingHp(state,u)>0){
   const ready=cardOf(u).stage>0||p.hand.includes(nextStage(p,u));
   if(ready)n+=65;
   if(publicThreat(state,q,u)>=remainingHp(state,u)&&u===p.active&&after>0)n-=100;
 }
 if(cid==='ASC/142')n-=100;
 return n;
}
function newAttackPriority(state,p,q,u,attack,index,target=q.active){
 if(!target||u.asleep||u.paralyzed||missingEnergy(u,attack.cost,state)||miniAttackLocked(u,index,state.turn))return -1000;
 const cid=candidateId(u),hp=remainingHp(state,target),prize=cardOf(target).prizeValue??1;
 const board={...state,players:state.players.map(v=>v.index===p.index?{...p,active:u}:v.index===q.index?{...q,active:target}:v)};
 let raw=damageAmount(board,u,target,attack.damage,cid==='DRI/12'?{ignoreTargetEffects:true}:{});
 if(cid==='MEG/104')raw=damageAmount(board,u,target,220);
 if(cid==='DRI/41'&&index===1)raw=damageAmount(board,u,target,40);
 const direct=damageAmount(board,u,target,attack.damage,cid==='DRI/12'?{ignoreTargetEffects:true}:{});
 let value=Math.min(hp,raw)+(direct>=hp?280+prize*100+(prize>=p.prizes.length?10000:0):raw>=hp?130+prize*55:0);
 if(cid==='PR-SV/149')value=Math.max(value,trapScore(board,p,q,u,target));
 if(cid==='TWM/130'&&index===1){
   const foe={...q,active:{...target,damage:target.damage+direct},bench:q.bench.filter(v=>v!==target)};
   const extra=phantomCounterPlan(board,p,foe,6);
   value+=Math.min(500,extra*.65)+(extra>=10000?10000:0);
 }
 if(cid==='DRI/11'&&remainingPublicCopies(state,p,'DRI/12')>0)value+=210;
 if(cid==='DLR/80'&&benched(p).some(v=>deckPlanCost(p,v)&&missingEnergy(v,deckPlanCost(p,v),state)>0)&&[...Object.keys(deckLists[p.deckId]??{})].some(id=>energy(id)&&remainingPublicCopies(state,p,id)>0))value+=155;
 if(cid==='ASC/16')value+=dragapultItemLockValue(state,p,q)+45*(state.turn<=4);
 if(cid==='DRI/40'&&index===0)value+=p.hand.length<=3&&p.deck.length>1?40:7;
 if(cid==='JTG/24'&&direct<hp&&!benched(p).some(v=>pultLine.includes(candidateId(v))&&!missingEnergy(v,'RP',state)))value-=35;
 if(u.confused)value=value*.47-15;
 return value;
}
function newBestPosition(state,p,q,u,{moved=false,target=q.active}={}){
 if(!u||!target)return -1000;
 const current=moved?{...u,turnEffects:undefined,confused:false,asleep:false,paralyzed:false}:u;
 let n=Math.max(-30,...cardOf(current).attacks.map((a,i)=>newAttackPriority(state,p,q,current,a,i,target)));
 const cid=candidateId(u);
 if(p.deckId==='crustle'){
   if(cid==='DRI/12'){
     const ex=/-ex$| ex$/i.test(cardOf(target).name);
     if(ex&&publicThreat(state,q,u)<remainingHp(state,u))n+=155;
     if(ex&&q.deckId==='basic-box')n+=50;
   }
   if(cid==='MEG/104'&&p.runErrandTurn!==state.turn&&p.deck.length>=3&&state.stadium?.id!=='DRI/180')n+=state.turn<=4?135:70;
   if(cid==='MEG/104'&&remainingHp(state,u)<=publicThreat(state,q,u)&&p.prizes.length>1)n-=155;
 }
 if(cid==='PR-SV/149'&&target.poison&&!checkupProtected(state,target))n+=70;
 if(u.energy.length===0&&retreatCost(u,state)===0&&state.turn<=4)n+=35;
 return n;
}
function newGustPriority(state,p,q,target){
 if(!target||!p.active)return -1000;
 const value=newBestPosition(state,p,q,p.active,{target})+engineDenialValue(state,q,target)*.18;
 if(p.deckId==='dragapult-blaziken'&&q.deckId==='crustle'&&cardOf(p.active).ruleBox&&candidateId(target)==='DRI/12')return value-180;
 return value;
}
function newCardPriority(state,p,q,id){
 const c=cards[id],duplicate=p.hand.filter(x=>x===id).length;
 if(!c)return -100;
 const units=field(p);
 if(basic(id))return newBenchPriority(state,p,q,id)+40-duplicate*100;
 if(pokemon(id)){
   const possible=units.filter(u=>c.evolvesFrom===cardOf(u).species).length;
   const candy=c.stage===2&&p.hand.includes('MEG/125')&&units.some(u=>candidateId(u)===(id==='TWM/130'?'TWM/128':'DRI/40'));
   if(id==='TWM/130'&&possible&&units.filter(u=>candidateId(u)==='TWM/129').length===1&&!units.some(u=>!missingEnergy(u,'RP',state)))return 80-duplicate*120;
   return (possible>duplicate?300: candy&&!duplicate?310:45)-duplicate*100;
 }
 if(energy(id)){
   const best=Math.max(-100,...units.map(u=>newAttachPriority(state,p,q,u,id)));
   return best*.8+(p.hand.some(energy)?0:110)-duplicate*48;
 }
 const rule=c.rule;
 let value=45;
 if(rule==="Lillie's Determination")value=p.hand.length<=4?260:160;
 if(rule==="Boss's Orders")value=q.active&&benched(q).some(v=>newGustPriority(state,p,q,v)>newGustPriority(state,p,q,q.active)+65)?280:125;
 if(rule==='Hilda')value=units.some(v=>nextStage(p,v)&&!p.hand.includes(nextStage(p,v)))||!p.hand.some(energy)?260:125;
 if(rule==="Team Rocket's Petrel")value=150;
 if(rule==='Eri')value=q.hand.length>=5?220:110;
 if(rule==="Xerosic's Machinations")value=q.hand.length>=6?235:60;
 if(rule==='Buddy-Buddy Poffin')value=Object.keys(deckLists[p.deckId]??{}).some(k=>basic(k)&&cards[k].hp<=70&&newBenchPriority(state,p,q,k)>100)?295:30;
 if(rule==='Ultra Ball')value=units.some(v=>nextStage(p,v)&&!p.hand.includes(nextStage(p,v)))?240:100;
 if(rule==='Poké Pad')value=units.some(v=>nextStage(p,v)&&!p.hand.includes(nextStage(p,v)))||lineCount(p,pultLine)<2?280:100;
 if(rule==='Rare Candy')value=p.hand.some(x=>['TWM/130','JTG/24'].includes(x))?280:100;
 if(rule==='Crispin')value=units.some(v=>deckPlanCost(p,v)&&missingEnergy(v,deckPlanCost(p,v),state)>0)?260:70;
 if(rule==='Pokégear 3.0')value=!p.hand.some(x=>cards[x].kind==='Supporter')?270:90;
 if(rule==='Night Stretcher')value=Math.max(30,...p.discard.filter(x=>pokemon(x)||basicEnergy(x)).map(x=>newCardPriority(state,p,q,x)*.9));
 if(rule==='Jumbo Ice Cream')value=p.active?.energy.length>=3&&p.active.damage>=60?250:105;
 if(rule==='Tasty Rice Ball')value=p.active?.damage>=30?245:110;
 if(rule==="Hero's Cape")value=units.some(v=>crustleLine.includes(candidateId(v))&&!v.tool)?330:50;
 if(rule==='Switch'||rule==='Air Balloon')value=p.active&&retreatCost(p.active,state)>p.active.energy.length?225:110;
 if(rule==='Dark Bell')value=q.active&&cardOf(q.active).type!=='Darkness'&&!checkupProtected(state,q.active)&&units.some(u=>candidateId(u)==='PR-SV/149')?220:100;
 if(rule==='Unfair Stamp')value=p.lastOpponentTurnKnockout===state.turn-1?310:130;
 if(c.kind==='Stadium')value=state.stadium?.owner===q.index?175:90;
 return value-duplicate*85;
}
function newCrispinPlan(state,p,q,first,second,target){
 const list=target?[target]:field(p);
 return Math.max(-100,...list.map(u=>{
   const cost=deckPlanCost(p,u);
   if(!cost)return -100;
   const before=missingEnergy(u,cost,state),one={...u,energy:[...u.energy,first]};
   const two=second&&!state.attached?{...one,energy:[...one.energy,second]}:one;
   const after=missingEnergy(two,cost,state);
   return newAttachPriority(state,p,q,u,first)+(before-after)*100+(before>0&&after===0?155:0)+(second?newAttachPriority(state,p,q,u,second)*.2:0);
 }));
}
function newDeckDecision(state,p,q,d,a){
 const id=a.card,u=a.target,c=cards[id],rule=c?.rule,ctx=d.context??{},pass=a.kind==='pass';
 if(d.prompt==='starter'){
   if(p.deckId==='crustle')return ({'MEG/104':280,'DLR/80':250,'DRI/11':215}[id]??0)+(id==='DLR/80'&&state.current!==p.index&&p.hand.some(x=>['DRI/11','MEG/104'].includes(x))?65:0);
   return ({'ASC/16':280,'TWM/128':180,'DRI/40':145,'PR-SV/149':150,'CRI/70':105,'TWM/95':100,'ASC/142':50,'POR/62':40}[id]??0);
 }
 if(['openingBench','searchBench'].includes(d.prompt))return pass?0:newBenchPriority(state,p,q,id);
 if(d.prompt==='gust'&&u)return newGustPriority(state,p,q,u);
 if(d.prompt==='promote'||d.prompt==='switch')return u?newBestPosition(state,p,q,u,{moved:true}):-1000;
 if(d.prompt==='benchReduction'&&u)return -newBestPosition(state,p,q,u)-u.energy.length*40+(candidateId(u)==='POR/62'?90:0);
 if(d.prompt==='spreadCounter'&&ctx.phantomDive&&u)return phantomCounterPlan(state,p,q,ctx.remaining??6,u);
 if(['moveCountersFrom','moveCountersTo','moveCounterCount'].includes(d.prompt)&&p.deckId==='dragapult-blaziken'){
   if(d.prompt==='moveCountersFrom')return u?Math.max(-100,...field(q).flatMap(v=>[10,20,30].filter(n=>u.damage>=n).map(n=>adrenaTransferValue(state,p,q,u,v,n)))):-100;
   if(d.prompt==='moveCountersTo')return u&&ctx.from?Math.max(-100,...[10,20,30].filter(n=>ctx.from.damage>=n).map(n=>adrenaTransferValue(state,p,q,ctx.from,u,n))):-100;
   if(d.prompt==='moveCounterCount')return adrenaTransferValue(state,p,q,ctx.from,ctx.to,a.number*10);
 }
 if(ctx.crispin){
   const selected=ctx.selected??[];
   const types=Object.keys(deckLists[p.deckId]).filter(e=>basicEnergy(e)&&remainingPublicCopies(state,p,e)>0);
   if(d.prompt==='searchHand')return pass?0:Math.max(newCrispinPlan(state,p,q,id),...(selected.length?selected:types.filter(e=>cards[e].type!==cards[id].type)).map(e=>Math.max(newCrispinPlan(state,p,q,id,e),newCrispinPlan(state,p,q,e,id))));
   if(d.prompt==='crispinAttach')return newCrispinPlan(state,p,q,id,selected.find(e=>e!==id));
   if(d.prompt==='crispinDestination')return a.destination==='field'?100:0;
   if(d.prompt==='accelerate'&&u&&ctx.energies?.length)return newCrispinPlan(state,p,q,ctx.energies[0],selected[0],u);
 }
 if(d.prompt==='crispinDestination')return a.destination==='field'?100:0;
 if(d.prompt==='accelerate'&&u){
   const sources=ctx.energies??(ctx.energy?[ctx.energy]:p.discard.filter(basicEnergy));
   return Math.max(-100,...sources.map(e=>newAttachPriority(state,p,q,u,e)));
 }
 if(d.prompt==='recoverEnergy'&&ctx.target&&id)return newAttachPriority(state,p,q,ctx.target,id);
 if(d.prompt==='searchEnergyAttach'&&id)return Math.max(-100,...benched(p).map(v=>newAttachPriority(state,p,q,v,id)));
 if(d.prompt==='searchEnergyAttach'&&pass)return -10;
 if(['searchHand','recon','recover','pokegear','rareCandy'].includes(d.prompt))return pass?5:id?newCardPriority(state,p,q,id):-100;
 if(d.prompt==='rareCandyTarget'&&u){
   const evolution=candidateId(u)==='TWM/128'?'TWM/130':'JTG/24',gap=missingEnergy(u,evolution==='TWM/130'?'RP':'RC',state);
   const canCharge=p.discard.some(basicEnergy)&&evolution==='JTG/24';
   return 240-gap*80+(canCharge?145:0)+(u===p.active?40:0)+(evolution==='TWM/130'&&lineCount(p,['TWM/129'])===0?-90:0);
 }
 if(d.prompt==='discard'&&id){
   let n=-newCardPriority(state,p,q,id)+p.hand.filter(x=>x===id).length*60;
   if(basicEnergy(id)&&p.deckId==='dragapult-blaziken'&&lineCount(p,['JTG/24'])&&p.hand.filter(energy).length>1&&(state.attached||p.hand.filter(energy).length>=3))n+=240;
   return n;
 }
 if(d.prompt==='foeHand'&&p.deckId==='crustle')return pass?-10:({'MEG/130':400,'TWM/165':280,'MEG/125':240,'MEG/131':180,'POR/81':150,'TEF/144':160,'ASC/196':220}[id]??95);
 if(d.prompt==='entryAbility'&&d.source==='POR/62')return pass?0:!state.supporter?100:-10;
 if(d.prompt!=='action')return null;
 if(a.kind==='bench'){
   const n=newBenchPriority(state,p,q,id);
   return n>0?330+n:emergencyBench(state,p,q)?330:-100;
 }
 if(a.kind==='evolve'){
   if(id==='DRI/12'||id==='TWM/129'||id==='DRI/41'||id==='JTG/24'){
     if(id==='JTG/24'&&q.deckId==='crustle'&&candidateId(u)==='DRI/41'&&field(q).some(v=>candidateId(v)==='DRI/12')&&lineCount(p,['JTG/24'])&& !missingEnergy(u,'RC',state))return -80;
     return id==='JTG/24'?900:800;
   }
   if(id==='TWM/130'){
     if(q.deckId==='crustle'&&q.active&&candidateId(q.active)==='DRI/12'&&!missingEnergy(u,'RP',state)&&lineCount(p,['TWM/130'])&&benched(q).every(v=>v.energy.includes('TEF/161')))return -50;
     // Recon before evolving, keep one draw engine if the attack isn't ready.
     if(u.usedTurn!==state.turn&&p.deck.length>=2)return 250;
     const ready=!missingEnergy(u,'RP',state);
     return ready||u===p.active||publicThreat(state,q,u)>=remainingHp(state,u)?730:lineCount(p,['TWM/129'])>1?480:-30;
   }
 }
 if(a.kind==='ability'){
   if(id==='TWM/129')return p.deck.length>=2?1550:-40;
   if(id==='MEG/104')return p.deck.length>=3?1600:-40;
   if(id==='ASC/142')return p.deck.length>=4?1550:-40;
   if(id==='JTG/24'){
     const value=Math.max(-100,...field(p).flatMap(v=>p.discard.filter(basicEnergy).map(e=>newAttachPriority(state,p,q,v,e))));
     return value>=60?1250+Math.min(300,value): -30;
   }
   if(id==='TWM/95')return 1450;
 }
 if(a.kind==='attach'){const v=newAttachPriority(state,p,q,u,id);return v>0?400+v:-100;}
 if(a.kind==='tool'){
   if(id==='TEF/152')return crustleLine.includes(candidateId(u))?650+(u.energy.length*25)+(u===p.active?40:0):lineCount(p,crustleLine)?-100:200;
   if(id==='ASC/181')return u.tool? -100:retreatCost(u,state)>0&&(u===p.active||candidateId(u)==='MEG/104')?460:70;
 }
 if(a.kind==='stadium'){
   const old=state.stadium?.id,enemy=state.stadium?.owner===q.index;
   if(id==='TWM/149'){
     const bad=field(p).some(v=>v.energy.length&&(v.poison||v.confused||v.asleep||v.paralyzed));
     return bad?900:enemy?430:q.deckId==='dragapult-blaziken'||q.deckId==='ns-zoroark'?300:-25;
   }
   if(id==='POR/77'||id==='CRI/80')return enemy?380:id==='POR/77'&&lineCount(p,crustleLine)<2&&!p.hand.some(basic)?310:-30;
   if(id==='SCR/131')return field(p).some(v=>cardOf(v).tera)&&(p.bench.filter(Boolean).length>=4||enemy)?500:enemy&&!state.stadium?.id.includes('SCR/131')?250:-40;
   if(id==='DRI/180'){
     const ownLock=field(p).some(v=>candidateId(v)==='CRI/70'),ourMunki=field(p).some(v=>candidateId(v)==='TWM/95'&&v.energy.some(e=>cards[e].type==='Darkness'));
     const enemyLock=field(q).some(v=>candidateId(v)==='CRI/70'),theirMunki=field(q).some(v=>['TWM/95','ASC/99'].includes(candidateId(v))&&v.energy.some(e=>cards[e].type==='Darkness'));
     const blocks=field(q).filter(v=>cardOf(v).type==='Colorless'&&cardOf(v).ability&&!['CRI/70'].includes(candidateId(v))).length;
     const fest=old==='TWM/149'&&field(p).some(v=>candidateId(v)==='PR-SV/149');
     return (ourMunki&&(ownLock||enemyLock)&&field(p).some(v=>v.damage>=10)?500:0)+(fest?420:0)+blocks*140+(enemy?160:0)-(theirMunki&&ownLock?310:0)-(p.bench.length>5&&p.bench.filter(Boolean).length>5?150:0);
   }
 }
 if(a.kind==='useStadium'){
   if(id==='POR/77'){
     const useful=Object.keys(deckLists[p.deckId]).some(k=>basic(k)&&newBenchPriority(state,p,q,k)>100&&remainingPublicCopies(state,p,k)>0);
     return useful&&(state.turn===1||newBestPosition(state,p,q,p.active)<55)?30:-100;
   }
   if(id==='CRI/80')return p.deck.length>1&&p.hand.filter(x=>p.hand.filter(v=>v===x).length>1||newCardPriority(state,p,q,x)<45).length>=2?100:-80;
 }
 if(a.kind==='retreat'){
   const current=newBestPosition(state,p,q,p.active),next=newBestPosition(state,p,q,u,{moved:true});
   const diff=next-current-a.payment.length*35;
   return diff>50?Math.min(1160,470+diff*.65):-100;
 }
 if(a.kind==='attack'){
   const score=newAttackPriority(state,p,q,p.active,a.attack,a.attackIndex);
   return score>=10000?score:score>=400?500+score*.3: Math.max(0,score);
 }
 if(a.kind==='play'){
   if(rule==="Boss's Orders"){
     const current=newGustPriority(state,p,q,q.active),best=Math.max(-1000,...benched(q).map(v=>newGustPriority(state,p,q,v)));
     return best>current+90&&best>=200?Math.min(1400,530+(best-current)*.55):-90;
   }
   if(rule==='Switch'){
     const current=newBestPosition(state,p,q,p.active),next=Math.max(-1000,...benched(p).map(v=>newBestPosition(state,p,q,v,{moved:true})));
     const blocked=state.retreated||p.active.confused||p.active.asleep||p.active.paralyzed||hasMiniTurnEffect(p.active,'retreatLock',state.turn)||retreatCost(p.active,state)>p.active.energy.length;
     return next>current+60&&(blocked||retreatCost(p.active,state)>0)?510+Math.min(300,(next-current)*.5):-100;
   }
   if(rule==='Jumbo Ice Cream'||rule==='Tasty Rice Ball'){
     const heal=rule==='Jumbo Ice Cream'?80:30*(1+p.discard.filter(x=>x==='DLR/101').length);
     const damage=p.active.damage,hp=remainingHp(state,p.active),threat=publicThreat(state,q,p.active);
     // Save if small chip damage; heal to move outside the predicted KO range.
     return damage>=heal||damage>=30&&threat>=hp&&threat<hp+Math.min(heal,damage)?(damage>=heal?850:1100):damage>=heal*.7?460:-70;
   }
   if(rule==='Dark Bell'){
     if(!q.active||q.active.confused||cardOf(q.active).type==='Darkness'||checkupProtected(state,q.active))return -100;
     const safe=cardOf(p.active).type==='Darkness'||p.active.confused||retreatCost(p.active,state)===0&&!state.retreated&&benched(p).some(v=>newBestPosition(state,p,q,v,{moved:true})>newBestPosition(state,p,q,p.active));
     if(!safe)return -80;
     return candidateId(p.active)==='PR-SV/149'&&!missingEnergy(p.active,'DC',state)||hasMiniTurnEffect(q.active,'retreatLock',state.turn+1)?700:escapeCount(state,q)<=1&&publicThreat(state,q,p.active)>0?410:100;
   }
   if(rule==='Eri')return q.hand.length>=4?480+(q.deckId==='dragapult-hammers'||q.deckId==='dragapult-blaziken'?65:0):-70;
   if(rule==="Xerosic's Machinations")return q.hand.length>=7?600+Math.min(180,(q.hand.length-7)*30):q.hand.length>=5&&q.deckId==='alakazam-clefairy'?510:-90;
   if(rule==='Crispin'){
     const types=Object.keys(deckLists[p.deckId]??{}).filter(e=>basicEnergy(e)&&remainingPublicCopies(state,p,e)>0);
     const plan=Math.max(-100,...types.flatMap(e=>[newCrispinPlan(state,p,q,e),...types.filter(f=>cards[e].type!==cards[f].type).map(f=>newCrispinPlan(state,p,q,e,f))]));
     return plan>340?870:plan>210&&!state.attached?650:plan>150?370:-90;
   }
   if(rule==="Lillie's Determination"){
     const count=p.prizes.length===6?8:6;
     if(p.deck.length+p.hand.length-1<=count)return -90;
     return p.hand.length<=3?920:p.hand.length<=5?570:p.hand.length<=7&&state.turn<=4?360:-80;
   }
   if(rule==='Hilda'){
     const missing=field(p).some(v=>nextStage(p,v)&&!p.hand.includes(nextStage(p,v))&&remainingPublicCopies(state,p,nextStage(p,v))>0);
     return missing?820:!state.attached&&!p.hand.some(energy)?680:190;
   }
   if(rule==="Team Rocket's Petrel"){
     const best=Math.max(-100,...Object.keys(deckLists[p.deckId]).filter(x=>!pokemon(x)&&!energy(x)&&remainingPublicCopies(state,p,x)>0&&!p.hand.includes(x)&&x!==id).map(x=>newCardPriority(state,p,q,x)));
     return best>=230?590:best>=150?350:-70;
   }
   if(rule==='Buddy-Buddy Poffin'||rule==='Poké Pad'||rule==='Ultra Ball'){
     const potential=Object.keys(deckLists[p.deckId]).filter(x=>pokemon(x)&&remainingPublicCopies(state,p,x)>0&&(rule!=='Buddy-Buddy Poffin'||basic(x)&&cards[x].hp<=70)&&(rule!=='Poké Pad'||!cards[x].ruleBox));
     const best=Math.max(-100,...potential.map(x=>newCardPriority(state,p,q,x)));
     return best>=200?(rule==='Ultra Ball'?690:780):best>=100?360:-65;
   }
   if(rule==='Rare Candy')return p.hand.includes('JTG/24')&&p.discard.some(basicEnergy)?840:lineCount(p,['TWM/129'])>=1&&p.hand.includes('TWM/130')?740:530;
   if(rule==='Night Stretcher'){
     const best=Math.max(-100,...p.discard.filter(x=>pokemon(x)||basicEnergy(x)).map(x=>newCardPriority(state,p,q,x)));
     return best>=190?660:best>=100?340:-80;
   }
   if(rule==='Pokégear 3.0')return !state.supporter&&!p.hand.some(x=>cards[x].kind==='Supporter')?720:180;
   if(rule==='Unfair Stamp')return q.hand.length>2&&p.deck.length+p.hand.length>6?760:120;
 }
 return null;
}

// Lucario/Hariyama, exact 17/32/11 list. Decisions use own cards and public
// opponent information; an unknown hand is represented only by its size.
const lucLine=['MEG/76','MEG/77'], hariLine=['MEG/72','MEG/73'];
const lucCount=(p,ids)=>field(p).filter(u=>ids.includes(candidateId(u))).length;
const lucStock=(s,p,id)=>Math.max(0,remainingPublicCopies(s,p,id)-p.hand.filter(x=>x===id).length);
const lucFight=id=>basicEnergy(id)&&cards[id].type==='Fighting';
const lucEnergyCount=p=>p.hand.filter(lucFight).length;
const lucCost=u=>lucLine.includes(candidateId(u))?'FF':hariLine.includes(candidateId(u))?'FFF':candidateId(u)==='MEG/75'?'F':candidateId(u)==='MEG/74'?'FF':null;
const lucHasMoon=p=>lucCount(p,['MEG/74'])>0;
const lucAceValue=(s,q)=>Math.max(0,...Object.keys(deckLists[q.deckId]??{}).filter(id=>cards[id]?.aceSpec&&remainingPublicCopies(s,q,id)>0).map(id=>id==='TEF/152'&&q.deckId==='crustle'?300:id==='TWM/163'?s.turn<=4?250:90:id==='TWM/165'?220:id==='TEF/157'?240:180));
function lucShayminValue(s,q){
 // Phantom Dive places counters, rather than dealing bench damage.
 return matchupHas(s,q,(_,id)=>['SFA/47','TWM/64','BRS/48','LOR/50'].includes(id))?q.deckId==='slowking'?270:210:0;
}
function lucBench(s,p,q,id){
 const lines=lucCount(p,lucLine),hari=lucCount(p,hariLine),sun=lucCount(p,['MEG/75']),moon=lucCount(p,['MEG/74']);
 const room=p.bench.filter(u=>!u).length,reserve=Math.max(0,2-lines)+Number(!moon)+Number(!sun);
 const count=lucCount(p,[id]);
 if(id==='MEG/76')return lines<2?330-lines*35:lines===2&&room>reserve+1&&hari===0?125:-100;
 if(id==='MEG/74')return !moon?sun?345:300:room>reserve+1&&q.deckId==='crustle'&&sun?80:-100;
 if(id==='MEG/75')return !sun?moon?345:305:sun===1&&room>reserve&&['crustle','alakazam-clefairy','mega-lucario'].includes(q.deckId)?150:-100;
 if(id==='MEG/72'){
   if(!hari&&room>reserve)return q.deckId==='crustle'?290:220;
   if(hari===1&&room>reserve&&lines>=1&&['crustle','alakazam-clefairy','basic-box','mega-excadrill','ns-zoroark'].includes(q.deckId))return 155;
   return -80;
 }
 if(id==='SFA/40'){
   const v=lucAceValue(s,q),tool=p.hand.includes('ASC/181')||lucStock(s,p,'ASC/181')>0;
   return !count&&room>reserve&&tool&&v>0?Math.min(295,v+(p.hand.includes('ASC/181')?30:-65)):-100;
 }
 if(id==='DRI/10')return !count&&room>reserve&&lucShayminValue(s,q)>0?lucShayminValue(s,q)+(field(p).length>=3?15:0):-100;
 if(id==='POR/62')return !count&&room>reserve&&s.turn>0&&s.stadium?.id!=='DRI/180'&&!s.supporter&&!p.hand.some(x=>cards[x]?.kind==='Supporter')&&p.deck.length>2?225:-100;
 return -100;
}
function lucBoostBoard(s,p,n){
 if(!n)return [s,p];
 const own={...p,turnEffects:[...(p.turnEffects??[]),{kind:'fightingDamageBonus',turn:s.turn,amount:30*n}]};
 return [{...s,players:s.players.map(v=>v.index===p.index?own:v)},own];
}
function lucPosition(s,p,q,u,t=q.active,moved=false){
 const ownUnit=moved?{...u,movedTurn:s.turn,confused:false,asleep:false,paralyzed:false,poison:false,burn:false,turnEffects:[]}:u;
 const own={...p,active:ownUnit,bench:p.bench.map(v=>v===u?p.active:v)};
 const foe=t===q.active?q:{...q,active:t,bench:q.bench.map(v=>v===t?q.active:v)};
 return [{...s,players:s.players.map(v=>v.index===p.index?own:v.index===q.index?foe:v)},own,foe,ownUnit];
}
function lucAuraSupply(s,p){
 const pool=p.discard.filter(lucFight).length;
 const need=benched(p).reduce((n,u)=>{const cost=lucCost(u);return n+(cost?missingEnergy(u,cost,s):0);},0);
 return Math.min(3,pool,need);
}
function lucAttackScore(s,p,q,u,a,i,{boosts=0}={}){
 if(!u||!q.active||u.asleep||u.paralyzed||missingEnergy(u,a.cost,s)||miniAttackLocked(u,i,s.turn)||s.turn===1)return -1000;
 const [board,own]=lucBoostBoard(s,p,boosts),cid=candidateId(u),t=q.active,hp=remainingHp(board,t),prize=boxAttackPrizes(board,t);
 const raw=attackValue(board,own,u,a,i,q,true),ko=raw>=hp;
 if(ko&&prize>=p.prizes.length&&!u.confused)return 20000;
 let value=Math.min(hp,raw)*.85+(ko?380+prize*115+engineDenialValue(board,q,t)*(q.deckId==='hydrapple'?1.5:.4):0);
 const future=cid==='MEG/77'&&i===0?lucAuraSupply(s,p):0;
 value+=future*(q.deckId==='crustle'?85:68);
 if(cid==='MEG/77'&&i===1)value-=benched(p).some(v=>lucLine.includes(candidateId(v))&&!missingEnergy(v,'FF',s))||u.tool==='ASC/181'?15:55;
 // Do not expose three prizes for the same prize trade if a one-prize attacker works.
 if(ko&&cardOf(u).prizeValue===3&&publicThreat(s,q,u)>=remainingHp(s,u))value-=105;
 if(cid==='MEG/73'){value-=remainingHp(s,u)<=70?135:20;if(ko&&prize>=2)value+=55;}
 if(!ko&&cid==='MEG/77'&&raw===0&&future===0)value-=120;
 if(cid==='MEG/75'&&!benched(p).some(v=>candidateId(v)==='MEG/74'))return -1000;
 if(u.confused)value=value*.43-35;
 return value-boosts*52;
}
function lucBestAttack(s,p,q,u,boosts=0){
 if(!u||!q.active)return -1000;
 return Math.max(-1000,...cardOf(u).attacks.map((a,i)=>lucAttackScore(s,p,q,u,a,i,{boosts})));
}
function lucBestBoost(s,p,q,u){
 const max=p.hand.filter(x=>x==='MEG/124').length;
 if(!u||cardOf(u).type!=='Fighting'||u.confused||!q.active)return {value:lucBestAttack(s,p,q,u),n:0};
 let value=lucBestAttack(s,p,q,u),n=0;
 for(let i=1;i<=max;i++){
   const candidate=lucBestAttack(s,p,q,u,i);
   // Buffs should buy a knockout or advance a specific two-hit plan, not vanish on walls.
   const [board,own]=lucBoostBoard(s,p,i);
   const hp=remainingHp(board,q.active),raw=guaranteedAttackDamage(board,own,q,u);
   if(raw<hp)continue;
   if(candidate>value+15){value=candidate;n=i;}
 }
 return {value,n};
}
function lucCanPivot(s,p){
 if(!p.active)return false;
 return p.hand.includes('MEG/130')&&!hasMiniTurnEffect(p,'itemLock',s.turn) || !s.retreated&&!p.active.asleep&&!p.active.paralyzed&&!miniRetreatLocked(s,p.active)&&
 (retreatPayments(p.active,s).length>0||(!p.active.tool&&p.hand.includes('ASC/181')&&retreatCost({...p.active,tool:'ASC/181'},s)<=p.active.energy.length));
}
function lucTarget(s,p,q,t){
 if(!p.active||!t)return -1000;
 let best=-1000;
 for(const u of [p.active,...(lucCanPivot(s,p)?benched(p):[])]){
   const [board,own,foe,v]=lucPosition(s,p,q,u,t,u!==p.active);
   let value=lucBestBoost(board,own,foe,v).value;
   if(!s.attached&&lucEnergyCount(p)){
     const charged={...v,energy:[...v.energy,'MEE/14']};
     const chargedOwn={...own,active:charged};
     const chargedBoard={...board,players:board.players.map(x=>x.index===p.index?chargedOwn:x)};
     value=Math.max(value,lucBestBoost(chargedBoard,chargedOwn,foe,charged).value-45);
   }
   if(u!==p.active)value-=55;
   best=Math.max(best,value);
 }
 return best;
}
function lucAttach(s,p,q,u,id){
 if(!u||!lucFight(id))return -100;
 const cost=lucCost(u),cid=candidateId(u);
 if(!cost)return -160;
 const charged={...u,energy:[...u.energy,id]},before=missingEnergy(u,cost,s),after=missingEnergy(charged,cost,s),gap=before-after;
 if(!gap)return -110;
 let value=120+gap*50+(after===0?75:0);
 if(lucLine.includes(cid))value+=cid==='MEG/77'?85:55;
 if(hariLine.includes(cid))value+=q.deckId==='crustle'?160:q.deckId==='alakazam-clefairy'?85:15;
 if(cid==='MEG/75')value+=lucHasMoon(p)?q.deckId==='crustle'||q.deckId==='alakazam-clefairy'?125:55:-120;
 if(cid==='MEG/74')value-=q.deckId==='crustle'?15:110;
 if(u===p.active)value+=40;
 if(q.active){
   const [board,own,foe,v]=lucPosition(s,p,q,u,q.active,u!==p.active);
   const next={...v,energy:[...v.energy,id]},ownNext={...own,active:next};
   const nextBoard={...board,players:board.players.map(x=>x.index===p.index?ownNext:x)};
   const gain=guaranteedAttackDamage(nextBoard,ownNext,foe,next)-guaranteedAttackDamage(board,own,foe,v);
   value+=Math.min(250,Math.max(0,gain)*.33)*(u===p.active||lucCanPivot(s,p)?1:.45);
   if(publicThreat(s,q,u)>=remainingHp(s,u)&&after>0&&u===p.active)value-=110;
 }
 if(cid==='MEG/76'&&!p.hand.includes('MEG/77')&&!lucStock(s,p,'MEG/77'))value-=130;
 if(u===p.active&&cid==='MEG/76'&&!u.energy.length&&s.turn>1&&q.active&&missingEnergy(charged,'F',s)===0)value+=85;
 if(cid==='MEG/72'&&!p.hand.includes('MEG/73')&&!lucStock(s,p,'MEG/73'))value-=120;
 return value;
}
function lucHeal(s,p,q,u){
 if(!u||candidateId(u)!=='MEG/77'||u.damage<=0)return -100;
 const lost=u.energy.length,threat=q.active?publicThreat(s,q,u):0,hp=remainingHp(s,u);
 const danger=threat>=hp,canSave=threat<cardOf(u).hp;
 const alternate=benched(p).some(v=>lucCost(v)&&!missingEnergy(v,lucCost(v),s)&&v!==u);
 const canAttack=u!==p.active||(!s.attached&&(!lost||lucEnergyCount(p)+lost>0))||alternate&&lucCanPivot(s,p);
 if(!canAttack&&u===p.active&&p.prizes.length<=3&&q.active&&lucBestBoost(s,p,q,u).value>=650)return -100;
 return u.damage*.95+(danger&&canSave?250:0)+(lost&&alternate?55:0)-(u===p.active&&!canAttack?185:0)-lost*20;
}
function lucStadium(s,p,q){
 if(!q.active||!p.active||s.stadium?.id==='SSP/177')return -25;
 const next={...s,stadium:{id:'SSP/177',owner:p.index}};
 const knockouts=field(q).filter(u=>remainingHp(s,u)>0&&remainingHp(next,u)<=0).reduce((n,u)=>n+boxAttackPrizes(s,u),0);
 if(knockouts>=p.prizes.length)return 20000;
 const before=lucBestBoost(s,p,q,p.active).value,after=lucBestBoost(next,p,q,p.active).value;
 const hostile=s.stadium?.owner===q.index;
 const baseline=hostile?({'MEG/117':380,'SFA/54':370,'SCR/131':340,'DRI/180':lucCount(p,['POR/62'])?200:110,'TWM/149':90,'PFL/85':100,'JTG/152':280}[s.stadium.id]??160):0;
 return knockouts?1200+knockouts*150:after>before+100?890:baseline+ (field(q).some(u=>cardOf(u).stage===2)?120:0);
}
function lucSearchValue(s,p,q,id){
 const c=cards[id];if(!c)return -100;
 const dup=p.hand.filter(x=>x===id).length;
 if(basic(id))return lucBench(s,p,q,id)-dup*155+(id==='POR/62'&&!s.supporter&&!p.hand.some(x=>cards[x]?.kind==='Supporter')?35:0);
 if(id==='MEG/77'){
   const basics=lucCount(p,['MEG/76']);
   return basics>dup?400-dup*70:lucCount(p,lucLine)<2&&!dup?145:40-dup*70;
 }
 if(id==='MEG/73')return lucCount(p,['MEG/72'])>dup?330-dup*75:lucCount(p,hariLine)<2&&!dup?105:25-dup*75;
 if(lucFight(id)){
   const best=Math.max(-100,...field(p).map(u=>lucAttach(s,p,q,u,id)));
   return !s.attached&&lucEnergyCount(p)===0?390:lucEnergyCount(p)===0?220:lucEnergyCount(p)===1&&lucHasMoon(p)?190:Math.max(30,best*.35)-dup*25;
 }
 const rule=c.rule;
 let v=40;
 if(rule==="Lillie's Determination")v=p.hand.length<=4?270:160;
 if(rule==='Judge')v=q.hand.length>=7?265:q.deckId==='alakazam-clefairy'?230:p.hand.length<=3?185:65;
 if(rule==="Boss's Orders")v=Math.max(-100,...benched(q).map(t=>lucTarget(s,p,q,t)))>lucTarget(s,p,q,q.active)+80?330:140;
 if(rule==="Wally's Compassion")v=Math.max(50,...field(p).map(u=>lucHeal(s,p,q,u)*.72));
 if(rule==='Fighting Gong'||rule==='Poké Pad'||rule==='Ultra Ball'){
   const filters=rule==='Fighting Gong'?x=>lucFight(x)||basic(x)&&cards[x].type==='Fighting':rule==='Poké Pad'?x=>pokemon(x)&&!cards[x].ruleBox:x=>pokemon(x);
   // Evaluate only concrete Pokémon/energy targets; no recursive trainer valuation.
   const best=Math.max(-100,...Object.keys(deckLists[p.deckId]??{}).filter(x=>filters(x)&&lucStock(s,p,x)>0).map(x=>lucSearchValue(s,p,q,x)));
   v=best>275?300:best>150?205:60;
 }
 if(rule==='Premium Power Pro')v=q.active&&p.active&&lucBestBoost(s,p,q,p.active).n>0?340:190;
 if(rule==='Switch')v=p.active&&(miniRetreatLocked(s,p.active)||p.active.asleep||p.active.paralyzed||retreatCost(p.active,s)>p.active.energy.length)?245:120;
 if(rule==='Air Balloon')v=lucCount(p,['SFA/40'])&&field(p).some(u=>candidateId(u)==='SFA/40'&&!u.tool)&&lucAceValue(s,q)?320:field(p).some(u=>!u.tool&&lucLine.includes(candidateId(u)))?270:150;
 if(rule==='Gravity Mountain')v=Math.max(80,lucStadium(s,p,q)*.55);
 if(rule==='Secret Box')v=250;
 return v-dup*90;
}
function lucDiscard(s,p,q,id){
 const copies=p.hand.filter(x=>x===id).length;
 if(lucFight(id)){
   if(!s.attached&&lucEnergyCount(p)===1&&field(p).some(u=>lucCost(u)&&missingEnergy(u,lucCost(u),s)>0))return -520;
   if(p.discard.filter(lucFight).length<3&&field(p).some(u=>lucLine.includes(candidateId(u)))&&benched(p).some(u=>lucCost(u)&&missingEnergy(u,lucCost(u),s)>0))return 260+(copies-1)*25;
   return copies>2?160:40;
 }
 if(cards[id].aceSpec)return -600;
 if(id==='MEG/124'&&copies<=2)return -200;
 if(id==='ASC/181'&&copies===1&&lucCount(p,['SFA/40'])&&lucAceValue(s,q)>0)return -220;
 if(id==='MEG/77'&&copies<=lucCount(p,['MEG/76']))return -420;
 if(id==='MEG/73'&&copies<=lucCount(p,['MEG/72']))return -280;
 return 95-lucSearchValue(s,p,q,id)*.75+Math.max(0,copies-1)*35;
}
function lucarioListDecision(s,p,q,d,a){
 const id=a.card,u=a.target,rule=cards[id]?.rule,pass=a.kind==='pass',ctx=d.context??{};
 if(d.prompt==='starter'){
   const sun=p.hand.includes('MEG/75'),moon=p.hand.includes('MEG/74'),goingSecond=s.current!==p.index;
   if(id==='MEG/75')return goingSecond&&moon?360:moon?270:p.hand.includes('MEG/76')?215:245;
   if(id==='MEG/76')return p.hand.includes('MEG/77')||!goingSecond?310:260;
   return ({'MEG/72':140,'MEG/74':145,'SFA/40':105,'DRI/10':100,'POR/62':30}[id]??20);
 }
 if(['openingBench','searchBench'].includes(d.prompt))return pass?0:lucBench(s,p,q,id);
 if(d.prompt==='searchHand'||d.prompt==='pokegear')return pass?-500:lucSearchValue(s,p,q,id);
 if(d.prompt==='discard')return id?lucDiscard(s,p,q,id):-500;
 if(d.prompt==='recoverEnergy')return pass?(benched(p).some(v=>lucCost(v)&&missingEnergy(v,lucCost(v),s)>0)?-80:150):100;
 if(d.prompt==='accelerate'&&u)return lucAttach(s,p,q,u,'MEE/14');
 if(d.prompt==='entryAbility'&&d.source==='POR/62')return pass?-10:150;
 if(d.prompt==='heal'&&u)return lucHeal(s,p,q,u);
 if(d.prompt==='gust'){
   const current=lucTarget(s,p,q,q.active);
   return pass?current+25:lucTarget(s,p,q,u);
 }
 if(['promote','switch','forcedSwitch'].includes(d.prompt)&&u&&q.active){
   if(!p.active){
     const own={...p,active:u,bench:p.bench.map(v=>v===u?null:v)};
     const board={...s,players:s.players.map(v=>v.index===p.index?own:v)};
     return lucBestBoost(board,own,q,u).value+Math.min(150,remainingHp(s,u))-(retreatCost(u,s)>0?55:0)-(cardOf(u).prizeValue===3?60:0);
   }
   const [board,own,foe,v]=lucPosition(s,p,q,u,q.active,true);
   return lucBestBoost(board,own,foe,v).value+(retreatCost(v,board)===0?20:0)-(publicThreat(board,foe,v)>=remainingHp(board,v)?(cardOf(v).prizeValue??1)*65:0);
 }
 if(d.prompt==='action'){
   const current=p.active&&q.active?lucBestBoost(s,p,q,p.active).value:-1000;
   if(a.kind==='bench'){const v=lucBench(s,p,q,id);return v>0?320+v:emergencyBench(s,p,q)?280:-100;}
   if(a.kind==='evolve'){
     if(id==='MEG/77'){
       const ready=!missingEnergy(u,'F',s)||(!s.attached&&lucEnergyCount(p));
       const threatened=q.active&&publicThreat(s,q,{...u,stack:[...u.stack,id]})>=340-u.damage;
       return threatened&&!ready&&u!==p.active?-70:u===p.active&&ready?1080:ready?850:lucCount(p,['MEG/77'])?340:650;
     }
     if(id==='MEG/73'){
       const current=lucTarget(s,p,q,q.active),best=Math.max(-1000,...benched(q).map(t=>lucTarget(s,p,q,t)));
       if(best>=20000&&current<20000)return 19000;
       if(best>current+90&&best>300)return 1150;
       if(u===p.active&&!missingEnergy(u,'FFF',s)||publicThreat(s,q,u)>=remainingHp(s,u)&&publicThreat(s,q,{...u,stack:[...u.stack,id]})<150-u.damage)return 760;
       // Keep a delayed gust for a later prize turn rather than evolve just because legal.
       return u.energy.length>=2||q.deckId==='crustle'&&u.energy.length?680:-50;
     }
   }
   if(a.kind==='ability'&&id==='MEG/74'){
     if(p.deck.length<=3)return -80;
     const safe=s.attached||lucEnergyCount(p)>=2||p.active&&candidateId(p.active)==='MEG/77'&&!missingEnergy(p.active,'F',s)&&lucAuraSupply(s,p)>0;
     return safe?p.hand.length<=7?1420:500: -40;
   }
   if(a.kind==='attach'){
     const v=lucAttach(s,p,q,u,id);return v>0?340+v:-100;
   }
   if(a.kind==='tool'&&id==='ASC/181'){
     const cid=candidateId(u),ace=lucAceValue(s,q);
     if(cid==='SFA/40'&&ace>0)return 920+Math.min(150,ace);
     if(cid==='MEG/77'||cid==='MEG/76')return u===p.active&&(miniAttackLocked(u,1,s.turn)||!u.energy.length)?850:620+(u.energy.length?30:0);
     if(hariLine.includes(cid)&&u===p.active&&retreatCost(u,s)>0)return 590;
     if(u===p.active&&retreatCost(u,s)>0&&benched(p).some(v=>lucCost(v)&&!missingEnergy(v,lucCost(v),s)))return 610;
     return -50;
   }
   if(a.kind==='stadium'&&id==='SSP/177')return lucStadium(s,p,q);
   if(a.kind==='retreat'&&u){
     const [board,own,foe,v]=lucPosition(s,p,q,u,q.active,true);
     const next=lucBestBoost(board,own,foe,v).value,delta=next-current-a.payment.length*55;
     return next>=20000&&current<20000?19000:delta>65?Math.min(1250,640+delta*.45):-100;
   }
   if(a.kind==='attack'){
     const val=lucAttackScore(s,p,q,p.active,a.attack,a.attackIndex);
     return val>=20000?val:val>=450?Math.min(530,310+val*.19):Math.max(1,val*.72);
   }
   if(a.kind==='play'){
     if(rule==='Premium Power Pro'){
       const plan=lucBestBoost(s,p,q,p.active);return plan.n>0?plan.value>=20000?19000:1120:-100;
     }
     if(rule==='Switch'){
       if(!p.active||!q.active)return -100;
       const best=Math.max(-1000,...benched(p).map(v=>{const [board,own,foe,u]=lucPosition(s,p,q,v,q.active,true);return lucBestBoost(board,own,foe,u).value;}));
       const blocked=s.retreated||p.active.asleep||p.active.paralyzed||p.active.confused||miniRetreatLocked(s,p.active)||!retreatPayments(p.active,s).length;
       return best>=20000&&current<20000?19000:best>current+100&&(blocked||retreatCost(p.active,s)>0)?640+Math.min(300,(best-current)*.35):-100;
     }
     if(rule==="Wally's Compassion"){
       const best=Math.max(-100,...field(p).map(v=>lucHeal(s,p,q,v)));
       return best>=290?1150:best>=210?760:-100;
     }
     if(rule==="Boss's Orders"){
       const before=lucTarget(s,p,q,q.active),best=Math.max(-1000,...benched(q).map(t=>lucTarget(s,p,q,t)));
       // A live Hariyama evolution can provide the same gust without using a supporter.
       const free=field(p).some(v=>candidateId(v)==='MEG/72'&&v.putOnTurn!==s.turn&&v.evolvedTurn!==s.turn)&&p.hand.includes('MEG/73');
       return best>=20000&&before<20000?free?17000:19500:best>before+95&&best>=420?free?400:850+Math.min(200,(best-before)*.3):-100;
     }
     if(rule==="Lillie's Determination"||rule==='Judge'){
       const draw=rule==='Judge'?4:p.prizes.length===6?8:6,hand=p.hand.length-1;
       if(p.deck.length+hand<=draw)return -100;
       if(rule==='Judge'&&q.hand.length>=7&&q.deckId==='alakazam-clefairy'&&lucCount(p,['MEG/77']))return 1050;
       if(rule==='Judge'&&q.hand.length>=8&&hand<=5)return 850;
       return hand<=2?1000:hand<=4?730:hand<=6&&s.turn<=3&&rule!=='Judge'?420:-80;
     }
     if(rule==='Fighting Gong'||rule==='Poké Pad'||rule==='Ultra Ball'){
       const filter=rule==='Fighting Gong'?x=>lucFight(x)||basic(x)&&cards[x].type==='Fighting':rule==='Poké Pad'?x=>pokemon(x)&&!cards[x].ruleBox:x=>pokemon(x);
       const best=Math.max(-100,...Object.keys(deckLists[p.deckId]).filter(x=>filter(x)&&lucStock(s,p,x)>0).map(x=>lucSearchValue(s,p,q,x)));
       if(rule==='Ultra Ball'){
         const cost=p.hand.filter((_,i)=>i!==a.index).map(x=>lucDiscard(s,p,q,x)).sort((a,b)=>b-a);
         if(best<200||cost[1]<-220&&best<370)return -80;
         return best>=350?970:best>=250?720:410;
       }
       return best>=320?990:best>=200?730:best>=100?360:-90;
     }
     if(rule==='Secret Box'){
       const cost=p.hand.filter((_,i)=>i!==a.index).map(x=>lucDiscard(s,p,q,x)).sort((a,b)=>b-a);
       const categories=['Item','Tool','Supporter','Stadium'].map(kind=>Math.max(-100,...Object.keys(deckLists[p.deckId]).filter(x=>cards[x].kind===kind&&lucStock(s,p,x)>0).map(x=>lucSearchValue(s,p,q,x))));
       const useful=categories.filter(v=>v>=120).length;
       return useful>=3&&cost[2]>=-180?1050:useful>=2&&cost[2]>=-100?690:-90;
     }
   }
 }
 return null;
}

// Tera Box has a separate setup and prize-trade policy. Use only its own hand
// and public board information; keep the opposing policy untouched.
const teraDragon=q=>['dragapult-hammers','dragapult-blaziken'].includes(q.deckId)||field(q).some(v=>cardOf(v).type==='Dragon');
const teraUnits=(p,id)=>field(p).filter(v=>candidateId(v)===id);
const teraLiveStamp=(state,q)=>matchupHas(state,q,c=>c?.rule==='Unfair Stamp')&&!q.discard.includes('TWM/165')&&!q.lost?.includes('TWM/165');
const teraCost=u=>({'DLR/88':'CC','JTG/56':'PC','TWM/25':'GGG','TWM/64':'WCC','TWM/141':'CCCCC','SCR/128':'CC','SSP/57':'GLM','TEF/25':'GGC','SSP/56':'WWC','MEG/104':'CCC','SCR/118':'C','SCR/115':'CC','SSP/76':'PPC'}[candidateId(u)]);
function teraBench(state,p,q,id){
 const count=x=>teraUnits(p,x).length,room=p.bench.filter(v=>!v).length,hand=p.hand,early=p.turns<=2;
 if(!room)return -100;
 if(id==='SCR/118')return state.turn<=2&&p.turns<=1&&!count(id)&&p.fanCallTurn!==state.turn?440:-90;
 if(id==='SCR/114')return count(id)<2&&early?290-count(id)*35:room>=2&&count(id)<2&&hand.includes('SCR/115')?170:-35;
 if(id==='TWM/25')return !count(id)?380:count(id)<2&&room>=2?240:count(id)<3&&hand.some(e=>cards[e]?.type==='Grass')&&room>=2?120:-30;
 if(id==='JTG/56')return teraDragon(q)?count(id)<1?380:count(id)<2&&room>=2?260:room>=2&&p.prizes.length<=4?135:-20:count(id)<1&&room>=2?170:-50;
 if(id==='TWM/64')return !count(id)&&(early||field(q).filter(v=>remainingHp(state,v)<=120).length>=2)&&room>=1?310:-60;
 if(id==='SCR/128')return !count(id)&&room>=1&&(state.stadium?.id==='SCR/131'||hand.includes('SCR/131')||!field(p).some(v=>cardOf(v).tera))?270:-75;
 if(id==='TWM/141')return !count(id)&&q.prizes.length<=3&&room>=1?350+(q.prizes.length<=1?90:0):-100;
 if(id==='SSP/57')return !count(id)&&room>=2&&(hand.includes('SCR/142')||hand.includes('MEE/12')||hand.includes('MEE/16'))&&q.active&&remainingHp(state,q.active)>=200?330:-70;
 if(id==='TEF/25')return !count(id)&&room>=1&&q.active&&field(p).reduce((n,v)=>n+v.energy.filter(e=>cards[e].type==='Grass').length,0)>=2&&(cardOf(q.active).weakness==='Grass'||remainingHp(state,q.active)<=180)?390:-90;
 if(id==='SSP/56')return !count(id)&&room>=1&&state.stadium&&state.stadium.id!=='SCR/131'&&state.stadium.owner===q.index?410:-95;
 if(id==='SSP/76')return !count(id)?290:-70;
 if(id==='SFA/40')return !count(id)&&teraLiveStamp(state,q)&&room>=2?(hand.some(x=>cards[x]?.kind==='Tool')?315:150):-100;
 if(id==='DLR/88')return !count(id)&&count('MEG/104')&&room>=1?340:-100;
 if(id==='MEG/104'&&!count(id)&&hand.includes('DLR/88')&&room>=2)return 325;
 if(id==='MEG/104')return !count(id)&&early&&p.active&&remainingHp(state,p.active)<=110&&room>=3?130:-80;
 if(id==='POR/62')return !count(id)&&!state.supporter&&!hand.some(x=>cards[x]?.kind==='Supporter')&&room>=2?260:-80;
 if(id==='ASC/142')return !count(id)&&early===false&&p.lastOpponentTurnKnockout===state.turn-1&&hand.length<=5&&room?380:-80;
 if(id==='CRI/70')return !count(id)&&room>=2&&field(q).some(v=>candidateId(v)==='TWM/95'&&v.energy.length)?270:-85;
 return -60;
}
function teraAttack(state,p,q,u,target=q.active,onlyIndex=null){
 if(!u||!target||u.asleep||u.paralyzed)return -100;
 const foe={...q,active:target,bench:q.bench.map(v=>v===target?q.active:v)};
 const board={...state,players:state.players.map(v=>v.index===q.index?foe:v)};
 return Math.max(-30,...cardOf(u).attacks.map((a,i)=>{
  if((onlyIndex!==null&&onlyIndex!==i)||missingEnergy(u,a.cost,state)||miniAttackLocked(u,i,state.turn))return -100;
  if(candidateId(u)==='SCR/118'&&!state.stadium||candidateId(u)==='SCR/128'&&i===0&&state.turn===2)return -100;
  const raw=attackValue(board,p,u,a,i,foe,true),hp=remainingHp(state,target),prize=boxAttackPrizes(state,target);
  let gain=Math.min(raw,hp)+(raw>=hp?320+prize*145+(prize>=p.prizes.length?12000:0):0);
  if(candidateId(u)==='DLR/88'&&p.deck.length>=2)gain+=p.hand.length<=3?125:70;
  if(candidateId(u)==='TWM/64'&&i===1&&u.energy.some(e=>energyUnits(u,e,state).length>0)){
   const n=Math.max(0,...benched(q).filter(v=>v!==target).map(v=>damageAmount(board,u,v,120)>=remainingHp(state,v)?boxAttackPrizes(state,v):0));
   gain+=n?250+n*135+(n+(raw>=hp?prize:0)>=p.prizes.length?12000:0):0;
  }
  if(candidateId(u)==='SSP/57'&&raw<hp)gain-=120;
  if(candidateId(u)==='TWM/141'&&q.prizes.length>=4)gain-=100;
  return u.confused?gain*.48:gain;
 }));
}
function teraCharge(state,p,q,u,e){
 const id=candidateId(u),cost=teraCost(u);
 if(!cost||!e)return -110;
 const after={...u,energy:[...u.energy,e]},gap=missingEnergy(u,cost,state),left=missingEnergy(after,cost,state);

 if(id==='TWM/25'&&cards[e]?.type==='Grass'&&u.usedTurn!==state.turn&&p.hand.includes(e)&&gap===left&&gap>0)return -60;
 let value=(gap-left)*150+(gap>0&&left===0?95:0);
 if(gap===left)return id==='TWM/25'&&q.active&&teraAttack(state,p,q,after)>teraAttack(state,p,q,u)+100?140:-85;
 if(id==='JTG/56'&&teraDragon(q))value+=100+(cards[e].type==='Psychic'&&!u.energy.some(x=>cards[x]?.type==='Psychic')?65:0);
 if(id==='TWM/64')value+=q.turns<=2?110:field(q).filter(v=>remainingHp(state,v)<=120).length>=2?85:10;
 if(id==='SCR/118')value+=state.stadium&&q.active&&remainingHp(state,q.active)<=70&&u===p.active?175:-110;
 if(id==='SCR/115'&&u!==p.active)return -90;
 if(['SCR/115','SSP/76'].includes(id))value-=90;
 if(id==='MEG/104')value-=45;
 if(id==='TWM/141')value+=q.prizes.length<=2?120:-150;
 if(id==='SCR/128')value+=field(p).length>=5?75:0;
 if(id==='SSP/57')value+=cards[e].type==='Lightning'||cards[e].type==='Metal'?100:20;
 if(id==='TEF/25')value+=cardOf(q.active??u).weakness==='Grass'?100:0;
 if(id==='DLR/88')value+=q.active&&remainingHp(state,q.active)<=150?100:45;
 if(u===p.active)value+=55;
 if(q.active&&teraAttack(state,p,q,after)>teraAttack(state,p,q,u)+200)value+=145;
 if(q.active&&publicThreat(state,q,u)>=remainingHp(state,u)&&left>0&&u===p.active)value-=150;
 const ready=field(p).some(v=>v!==u&&teraAttack(state,p,q,v)>=500);
 if(ready&&u===p.active&&left>0)value-=50;
 return value;
}
function teraCard(state,p,q,id,selected=[]){
 const h=[...p.hand,...selected],n=x=>h.filter(v=>v===x).length,count=x=>teraUnits(p,x).length,units=field(p),c=cards[id],rule=c?.rule,room=p.bench.filter(v=>!v).length;
 if(!c)return -100;
 if(id==='SCR/115')return 180+Math.max(0,count('SCR/114')-n(id))*190+(units.some(v=>cardOf(v).tera)?55:0)-n(id)*130;
 if(id==='SCR/114')return p.turns<=2&&count(id)+n(id)<2?380-45*(count(id)+n(id)):count(id)+n(id)<2&&room>=2?150:-40;
 if(id==='SCR/118')return p.turns<=1&&!count(id)&&!n(id)?440:-50;
 if(id==='DLR/88')return !count(id)&&!n(id)&&(count('MEG/104')||h.includes('MEG/104'))?390:15;
 if(id==='MEG/104'&&!count(id)&&h.includes('DLR/88')&&!n(id))return 400;
 if(pokemon(id)&&c.tera&&p.turns<=2&&!units.some(v=>cardOf(v).tera)&&!h.some(x=>cards[x]?.tera))return id==='TWM/25'?550:510;
 if(pokemon(id))return teraBench(state,p,q,id)-n(id)*145;
 if(energy(id))return Math.max(-50,...units.map(u=>teraCharge(state,p,q,u,id)))-h.filter(energy).length*45;
 const needTera=!units.some(v=>cardOf(v).tera)&&!h.some(x=>cards[x]?.tera);
 const needClef=teraDragon(q)&&count('JTG/56')+n('JTG/56')<1;
 const needNoct=count('SCR/114')>n('SCR/115')&&state.stadium?.id!=='DRI/180';
 const support=h.filter(x=>cards[x]?.kind==='Supporter'&&x!=='MEG/114').length;
 const gene=units.find(v=>candidateId(v)==='SFA/40'&&!v.tool);
 const clef=units.find(v=>candidateId(v)==='JTG/56'&&!v.tool);
 const charge=Math.max(0,...units.flatMap(v=>['MEE/9','MEE/13','MEE/11','MEE/12','MEE/16'].map(e=>teraCharge(state,p,q,v,e))));
 let value=110;
 if(rule==='Crispin')value=!state.supporter&&charge>=150?370+charge*.22:170;
 if(rule==="Lillie's Determination")value=!state.supporter&&h.length<=6?340:190;
 if(rule==="Boss's Orders")value=benched(q).some(v=>teraAttack(state,p,q,p.active,v)>=500&&teraAttack(state,p,q,p.active,v)>teraAttack(state,p,q,p.active)+200)?520:135;
 if(rule==='Cyrano')value=needTera||needClef?490:field(p).length<=4?350:130;
 if(rule==="Brock's Scouting")value=needNoct?470:count('SCR/114')<2?350:155;
 if(rule==='Energy Search')value=charge>=120&&!h.some(energy)?405:160;
 if(id==='SCR/142')value=units.some(v=>cardOf(v).tera&&!v.tool&&cardOf(v).attacks.some(a=>missingEnergy(v,a.cost,state)>0))?490:200;
 if(id==='CRI/82')value=q.prizes.length<=3&&q.hand.length>=4?410:115;
 if(rule==='Switch')value=p.active&&retreatCost(p.active,state)>0&&units.some(v=>v!==p.active&&teraAttack(state,p,q,v)>teraAttack(state,p,q,p.active)+150)?500:140;
 if(rule==='Gwynn')value=h.filter(x=>pokemon(x)&&!cards[x].ruleBox).length>=3?260:100;
 if(rule==='Poké Pad'||rule==='Poke Pad'||id==='POR/81')value=needNoct?430:!count('SCR/118')&&p.turns===1?370:teraLiveStamp(state,q)&&!count('SFA/40')?235:145;
 if(rule==='Ultra Ball')value=needTera||needClef?480:needNoct?410:170;
 if(rule==='Tera Orb')value=needTera?500:!count('TWM/25')?285:105;
 if(rule==='Night Stretcher')value=p.discard.some(x=>x==='JTG/56'||x==='SCR/115')?310:p.discard.some(energy)&&!h.some(energy)?300:110;
 if(rule==='Wondrous Patch')value=p.discard.includes('MEE/13')&&benched(p).some(v=>candidateId(v)==='JTG/56'&&missingEnergy(v,'PC',state))?450:155;
 if(rule==='Energy Switch')value=Math.max(0,...units.flatMap(v=>v.energy.map((_,i)=>boxBestTransfer(state,p,q,v,i))))>90?390:140;
 if(id==='SCR/131')value=state.stadium?.id!=='SCR/131'?430+Number(needClef)*50:150;
 if(id==='JTG/151')value=clef?350:needClef?230:100;
 if(id==='ASC/181'||id==='TWM/158')value=gene&&teraLiveStamp(state,q)?550:p.active&&retreatCost(p.active,state)>0&&id==='ASC/181'?260:105;
 if(id==='TWM/165')value=p.lastOpponentTurnKnockout===state.turn-1&&q.hand.length>=4?350:150;
 if(c.kind==='Supporter'&&rule!=="Boss's Orders"&&support>0)value-=support*105;
 return value-n(id)*140;
}
function teraBoxDecision(state,p,q,d,a,fallback){
 const id=a.card,u=a.target,c=cards[id],rule=c?.rule,ctx=d.context??{},pass=a.kind==='pass',units=field(p),count=x=>teraUnits(p,x).length;
 const cost=u&&teraCost(u);
 if(d.prompt==='entryAbility'&&d.source==='SSP/56')return pass?(state.stadium?.id==='SCR/131'?100:0):state.stadium?.id==='SCR/131'?-100:200;
 if(d.prompt==='starter')return ({'SCR/118':480,'MEG/104':410,'TWM/25':370,'SCR/114':300,'TWM/64':250,'JTG/56':200,'SSP/76':150,'SFA/40':70,'POR/62':40,'ASC/142':30}[id]??20);
 if(['openingBench','searchBench'].includes(d.prompt))return pass?0:teraBench(state,p,q,id);
 if(d.prompt==='searchHand'&&ctx.teraSearch==='fan'){
  const h=[...p.hand,...ctx.selected],n=x=>h.filter(v=>v===x).length;
  if(id==='SCR/114')return count(id)+n(id)<2?380-60*n(id):45;
  if(id==='SCR/115')return n(id)<count('SCR/114')+n('SCR/114')?410-55*n(id):100-40*n(id);
  if(id==='CRI/70')return 10;
  return pass?0:-15;
 }
 if(ctx.crispin){
  const selected=ctx.selected??[],types=['MEE/9','MEE/13','MEE/11','MEE/12','MEE/16'].filter(e=>remainingPublicCopies(state,p,e)>0);
  const evalPair=(e,f,target)=>Math.max(-100,...(target?[target]:units).map(v=>{
   if(!e)return -100;
   const k=teraCost(v);if(!k)return -100;
   const after={...v,energy:[...v.energy,e,...(f&&!state.attached?[f]:[])]};
   return teraCharge(state,p,q,v,e)+(missingEnergy(v,k,state)-missingEnergy(after,k,state))*100+(teraAttack(state,p,q,after)>teraAttack(state,p,q,v)+200?180:0);
  }));
  if(d.prompt==='searchHand')return pass?0:Math.max(evalPair(id),...(selected.length?selected:types.filter(e=>cards[e]?.type!==cards[id]?.type)).map(e=>Math.max(evalPair(id,e),evalPair(e,id))));
  if(d.prompt==='crispinAttach')return evalPair(id,selected.find(e=>e!==id));
  if(d.prompt==='crispinDestination')return a.destination==='field'?100:0;
  if(d.prompt==='accelerate'&&u&&ctx.energies?.length)return evalPair(ctx.energies[0],selected.find(e=>e!==ctx.energies[0]),u);
 }
 if(['searchHand','recover','pokegear'].includes(d.prompt)){
  if(d.prompt==='searchHand'&&p.turns===1&&d.source==='POR/81'&&id==='SCR/118'&&!count(id)&&!p.hand.includes(id))return 900;
  if(d.prompt==='searchHand'&&d.source==='MEG/131'&&c?.tera&&p.turns<=2&&!units.some(v=>cardOf(v).tera)&&!p.hand.some(x=>cards[x]?.tera))return id==='TWM/25'?900:850;
  return pass?5:teraCard(state,p,q,id,ctx.selected??[]);
 }
 if(d.prompt==='discard'&&id){let score=-teraCard(state,p,q,id)+p.hand.filter(x=>x===id).length*45;if(id==='MEE/9'&&count('TWM/25')&&p.hand.filter(x=>x===id).length<=count('TWM/25')+1)score-=230;if(id==='MEE/13'&&count('JTG/56')&&p.hand.filter(x=>x===id).length<=1)score-=160;return score;}
 if(d.prompt==='accelerate'&&u&&ctx.source==='PFL/94')return teraCharge(state,p,q,u,'MEE/13');
 if(d.prompt==='gust'&&u)return teraAttack(state,p,q,p.active,u)+engineDenialValue(state,q,u)*.15;
 if(['promote','switch','forcedSwitch'].includes(d.prompt)&&u)return teraAttack(state,p,q,u)+(cost?Math.max(0,160-missingEnergy(u,cost,state)*75):0)+(retreatCost(u,state)===0?70:0)-(boxAttackPrizes(state,u)-1)*35;
 if(d.prompt==='benchReduction'&&u)return -teraAttack(state,p,q,u)-u.energy.length*90-(candidateId(u)==='SFA/40'&&u.tool&&teraLiveStamp(state,q)?400:0);
 if(d.prompt!=='action')return null;
 if(a.kind==='ability'&&id==='SCR/118')return 2400;
 if(a.kind==='ability'&&id==='TWM/25')return p.deck.length>=2?1700:-60;
 if(a.kind==='ability'&&['ASC/142','MEG/104'].includes(id))return p.deck.length>=4?1650:-60;
 if(a.kind==='evolve'&&id==='SCR/115'){if(u===p.active&&retreatCost(u,state)===0&&!state.retreated&&!miniRetreatLocked(state,u)&&benched(p).some(v=>teraAttack(state,p,q,v)>150))return 250;if(!units.some(v=>cardOf(v).tera)||state.stadium?.id==='DRI/180')return -60;const ready=teraAttack(state,p,q,p.active)>=500;return ready&&p.hand.length>=6&&p.prizes.length>2&&teraLiveStamp(state,q)&&!units.some(v=>candidateId(v)==='SFA/40'&&v.tool)?250:1550;}
 if(a.kind==='bench'){
  if(p.turns===1&&id==='SCR/118'&&!count(id))return 2300;
  if(p.turns<=2&&c?.tera&&!units.some(v=>cardOf(v).tera))return 2150;
  if(p.turns===1&&id==='SCR/114'&&!count(id))return 2100;
  let val=teraBench(state,p,q,id);
  // A bench slot is worth an immediate knockout if it powers Moonlight Rondo.
  if(q.active&&cardOf(q.active).type==='Dragon'&&units.some(v=>candidateId(v)==='JTG/56'&&!missingEnergy(v,'PC',state))){
    const v=units.find(v=>candidateId(v)==='JTG/56'&&!missingEnergy(v,'PC',state)),raw=guaranteedAttackDamage(state,p,q,v),hp=remainingHp(state,q.active);
    if(raw<hp&&raw+40>=hp)val=Math.max(val,500);
  }
  return val>0?500+val:emergencyBench(state,p,q)?300:-100;
 }
 if(a.kind==='attach'&&u){
  const charged={...u,energy:[...u.energy,id]};
  if(u===p.active&&!state.retreated&&!miniRetreatLocked(state,u)&&!u.asleep&&!u.paralyzed&&
     !retreatPayments(u,state).length&&retreatPayments(charged,state).length&&
     Math.max(-100,...benched(p).map(v=>teraAttack(state,p,q,v)))>Math.max(0,teraAttack(state,p,q,charged))+100)
   return 1550-Number(['MEE/11','MEE/12','MEE/16'].includes(id))*140-Number(id==='MEE/13')*65;
  const v=teraCharge(state,p,q,u,id);return v>0?300+v:-90;
 }
 if(a.kind==='tool'&&u){
  if(candidateId(u)==='SFA/40'&&teraLiveStamp(state,q)&&['ASC/181','TWM/158'].includes(id))return 1420;
  if(id==='JTG/151')return candidateId(u)==='JTG/56'?950+Number(u===p.active)*90+u.energy.length*30:-100;
  if(id==='SCR/142'){
   if(!cardOf(u).tera||state.stadium?.id==='TWM/153')return -100;
   const after={...u,tool:id},gain=teraAttack(state,p,q,after)-teraAttack(state,p,q,u);
   return gain>200?1650:cost&&missingEnergy(u,cost,state)===1?1100:cost&&missingEnergy(u,cost,state)>1&&u.energy.length?720:-80;
  }
  if(id==='TWM/158')return u===p.active&&remainingHp(state,u)>=60&&p.deck.length>=4?640:-80;
  if(id==='ASC/181')return u===p.active&&retreatCost(u,state)>0?700:!count('SSP/76')&&retreatCost(u,state)>0?365:-80;
 }
 if(a.kind==='stadium'&&id==='SCR/131')return state.stadium?.id!=='SCR/131'&&units.some(v=>cardOf(v).tera)?1050:-30;
 if(a.kind==='attack'&&p.active&&q.active){
  if(id==='SCR/118'&&!state.stadium)return -40;
  const attack=teraAttack(state,p,q,p.active,q.active,a.attackIndex);return attack>=12000?25000:Math.max(fallback,attack*.82);
 }
 if(a.kind==='retreat'&&u&&p.active){
  const before=teraAttack(state,p,q,p.active),after=teraAttack(state,p,q,u);
  if(after>=12000)return 25000;
  if(after>=500&&after>before+140||before<0&&after>100)return 1200+Math.min(450,after-before);
  if(before>=500&&after<before+70)return -100;
 }
 if(a.kind==='play'){
  if(rule==='Lillie\'s Determination'||rule==='Gwynn'){
   if(rule==='Gwynn')return p.hand.filter(x=>pokemon(x)&&!cards[x].ruleBox).length>=3&&p.hand.length<=6?800:-80;
   const n=p.prizes.length===6?8:6;
   if(p.deck.length+p.hand.length-1<=n)return -100;
   return p.hand.length<=3?1200:p.hand.length<=5?750:p.hand.length<=7?420:-50;
  }
  if(rule==='Crispin'){
   const gain=Math.max(0,...units.flatMap(v=>['MEE/9','MEE/13','MEE/11','MEE/12','MEE/16'].filter(e=>remainingPublicCopies(state,p,e)>0).map(e=>teraCharge(state,p,q,v,e))));
   return gain>=170?1000+Math.min(250,gain*.5):gain>=100?750:-50;
  }
  if(id==='TEF/144'&&p.turns===1&&!count('SCR/118')&&!p.hand.includes('SCR/118'))return 2050;
  if(id==='TEF/144'&&p.turns<=2&&count('SCR/114')<1&&!p.hand.includes('SCR/114'))return 1750;
  if(id==='POR/81'&&p.turns===1&&!count('SCR/118')&&!p.hand.includes('SCR/118'))return 2000;
  if(['SSP/189','MEG/131'].includes(id)&&p.turns<=2&&!units.some(v=>cardOf(v).tera)&&!p.hand.some(x=>cards[x]?.tera))return id==='SSP/189'?1950:1800;
  if(id==='POR/81'||id==='MEG/131'||id==='SSP/189'||id==='ASC/196'){
   const allowed=x=>id==='POR/81'?pokemon(x)&&!cards[x].ruleBox:id==='MEG/131'?pokemon(x):id==='SSP/189'?cards[x]?.tera:pokemon(x)||basicEnergy(x);
   const pool=id==='ASC/196'?p.discard:Object.keys(deckLists[p.deckId]??{}).filter(x=>remainingPublicCopies(state,p,x)>p.hand.filter(v=>v===x).length);
   const gain=Math.max(0,...pool.filter(allowed).map(x=>teraCard(state,p,q,x)));
   return gain>=180?600+gain:gain>=100&&p.hand.length<=4?500:-70;
  }
  if(rule==='Wondrous Patch'){const gain=Math.max(0,...benched(p).filter(v=>cardOf(v).type==='Psychic').map(v=>teraCharge(state,p,q,v,'MEE/13')));return gain>100?1050+gain:-80;}
  if(rule==="Brock's Scouting")return count('SCR/114')>p.hand.filter(x=>x==='SCR/115').length||count('SCR/114')<2?1090:350;
  if(rule==='Energy Search')return !p.hand.some(energy)&&!state.attached?1250:600;
  if(id==='CRI/82')return q.hand.length>=4?1450:q.hand.length>=3?800:-90;
  if(rule==='Energy Switch'){const gain=Math.max(-1000,...units.flatMap(v=>v.energy.map((_,i)=>boxBestTransfer(state,p,q,v,i))));return gain>90?1100+Math.min(400,gain):-100;}
  if(rule==='Switch'){const before=teraAttack(state,p,q,p.active),after=Math.max(-100,...benched(p).map(v=>teraAttack(state,p,q,v)));return after>before+130?1400+Math.min(500,after-before):-90;}
  if(rule==='Cyrano')return !units.some(v=>cardOf(v).tera)&&!p.hand.some(x=>cards[x]?.tera)||!count('JTG/56')&&teraDragon(q)?1050:450;
  if(rule==="Boss's Orders"&&q.active){
   const before=teraAttack(state,p,q,p.active),best=Math.max(0,...benched(q).map(v=>teraAttack(state,p,q,p.active,v)));
   return best>before+200&&best>=500?best>=12000?24000:1260:30;
  }
  if(rule==='Unfair Stamp')return q.hand.length>=5||p.hand.length<=2?1350:q.hand.length>=3?620:-50;
 }
 return null;
}

// Ghost Arsenal: all strategic evaluations use own hand/discard and public opposing zones.
const ghostIds=new Set(['PBL/5','PBL/6','PBL/33','PBL/34']);
const ghostAttackers=new Set(['PBL/39','PBL/34','PBL/6','PBL/35','ASC/16','JTG/56','TWM/141','JTG/121']);
const ghostCount=(p,id)=>field(p).filter(u=>candidateId(u)===id).length;
const ghostHand=(p,id)=>p.hand.filter(x=>x===id).length;
const ghostEnergy=id=>id==='POR/88'||id==='MEE/13'||id==='TWM/167';
const ghostAce=(s,q)=>matchupHas(s,q,c=>c?.aceSpec);
const ghostDragapult=q=>['dragapult-hammers','dragapult-blaziken'].includes(q.deckId);
const ghostSpreadThreat=q=>['dragapult-hammers','dragapult-blaziken','alakazam-clefairy','ghost-arsenal'].includes(q.deckId);
function ghostHit(s,p,q,u,target=q.active,onlyIndex=null){
 if(!target||!u||u.asleep||u.paralyzed)return -100;
 if(onlyIndex===null)return Math.max(-100,...cardOf(u).attacks.map((_,i)=>ghostHit(s,p,q,u,target,i)));
 if(miniAttackLocked(u,onlyIndex,s.turn))return -100;
 const id=candidateId(u),atk=cardOf(u).attacks[onlyIndex];
 if(!atk||missingEnergy(u,atk.cost,s))return -100;
 const n=hideSneakCount(p),op={...q,active:target,bench:q.bench.map(v=>v===target?q.active:v)};
 const board={...s,players:s.players.map(v=>v.index===q.index?op:v)};
 const hit=(v,points)=>({v,points:Math.max(0,points),ko:points>0&&points>=remainingHp(s,v)});
 const counter=(v,points)=>hit(v,counterShield(board,op,v)?0:points);
 let hits=[];
 if(id==='PBL/6')hits=n>=6?field(op).map(v=>counter(v,40)):[];
 else if(id==='PBL/35')hits=n>=13?field(op).map(v=>counter(v,3*v.damage)).sort((a,b)=>ghostHitValue(s,b)-ghostHitValue(s,a)).slice(0,2):[];
 else if(id==='PBL/5')hits=[counter(target,10)];
 else hits=[hit(target,damageAmount(board,u,target,id==='JTG/56'?20+20*(benched(p).length+benched(op).length):id==='JTG/121'&&onlyIndex===0?60*field(op).filter(v=>cardOf(v).ruleBox&&(cardOf(v).prizeValue??1)>=2).length:atk.damage+(id==='PBL/39'&&n>=4?140:0),id==='JTG/121'&&onlyIndex===1?{ignoreTargetEffects:true}:undefined))];
 const prizes=hits.reduce((n,x)=>n+(x.ko?boxAttackPrizes(s,x.v):0),0);
 let value=hits.reduce((n,x)=>n+ghostHitValue(s,x),0)+(prizes>=p.prizes.length?20000:0);
 if(id==='ASC/16'){
  const items=Object.keys(deckLists[q.deckId]??{}).filter(x=>cards[x]?.kind==='Item').reduce((n,id)=>n+remainingPublicCopies(s,q,id),0);
  value+=items>=8?(q.turns<=1?380:q.turns<=2?260:q.turns<=3?140:20):0;
 }
 if(id==='PBL/34'&&p.deck.length>1)value+=p.hand.length<=3?175:85;
 if(id==='PBL/6'&&n>=6){
  value+=field(op).length>=4?65:0;
  if(ghostDragapult(q))value+=hits.filter(x=>x.points&&['ASC/158','ASC/159','TWM/128','TWM/129'].includes(candidateId(x.v))).length*55;
  if(n>=10&&p.prizes.length>=3)value+=hits.filter(x=>x.points&&x.v.damage>=20&&x.v.damage+40>=remainingHp(s,x.v)/3).length*35;
 }
 // Placing damage on a high-HP active for the next Dhelmise / Spiritomb can matter.
 if(id==='PBL/39'&&n>=4&&target.damage===0&&remainingHp(s,target)<=340)value+=30;
 return u.confused?value*.5:value;
}
function ghostHitValue(s,x){
 return Math.min(x.points,Math.max(0,remainingHp(s,x.v)))*(x.v===s.players[x.v.owner].active?1:.85)+(x.ko?220+260*(cardOf(x.v).prizeValue??1):0);
}
function ghostBench(s,p,q,id){
 const count=ghostCount(p,id),room=p.bench.filter(v=>!v).length,n=hideSneakCount(p);
 if(!room)return -100;
 if(id==='PBL/39')return count===0?480:count===1&&room>=2&&(n>=2||p.turns>=2)?260:count===2&&room>=3&&!ghostDragapult(q)?80:-100;
 if(id==='PBL/33')return count+ghostCount(p,'PBL/34')===0?320:room>=3&&ghostHand(p,'PBL/34')>count?160:-100;
 if(id==='PBL/5')return count+ghostCount(p,'PBL/6')===0&&room>=2&&(n>=4||p.turns<=2&&ghostHand(p,'PBL/6')>0)?250:room>=3&&ghostHand(p,'PBL/6')>count?140:-100;
 if(id==='JTG/56')return !count&&room>=1&&(ghostDragapult(q)||field(q).some(v=>cardOf(v).type==='Dragon'))?(n>=4&&ghostCount(p,'PBL/39')?640:340):-90;
 if(id==='SSP/76')return !count&&room>=1&&field(p).some(v=>candidateId(v)==='PBL/39')?380:-90;
 if(id==='TWM/141')return !count&&room>=1&&q.prizes.length<=2?380:-95;
 if(id==='JTG/120')return count+ghostCount(p,'TEF/129')===0&&room>=2?350:room>=3&&count<2?185:-95;
 if(id==='ASC/16')return !count&&q.turns<=2&&room>=2?360:-100;
 if(id==='PBL/35')return n>=12&&!count&&room>=1&&field(q).filter(u=>u.damage>=40).length>=1?400:-100;
 if(id==='SFA/40')return !count&&ghostAce(s,q)&&room>=2?(p.hand.some(x=>cards[x]?.kind==='Tool')?350:100):-100;
 if(id==='DRI/10')return !count&&room>=2&&(matchupHas(s,q,(_,x)=>['TWM/64','SFA/47','PBL/9','JTG/123','ASC/142'].includes(x))||q.deckId==='slowking')?270:-100;
 return -50;
}
function ghostDiscard(s,p,q,id){
 const count=ghostHand(p,id),n=hideSneakCount(p),board=field(p),ready=board.some(u=>ghostAttackers.has(candidateId(u)));
 if(ghostIds.has(id)){
  const base=id==='PBL/33'||id==='PBL/5',other=id==='PBL/33'?'PBL/34':id==='PBL/5'?'PBL/6':id==='PBL/34'?'PBL/33':'PBL/5';
  const needed=base?(!ghostCount(p,id)&&!ghostCount(p,other)&&ghostHand(p,other)>0&&!ready):ghostCount(p,other)>0&&!ghostCount(p,id);
  return 200+(n<4?110:n<6?75:n<13?30:0)+Math.max(0,count-1)*60-(needed&&count===1?380:0);
 }
 if(id==='PBL/39')return count>=2&&ghostCount(p,id)>=1?80:count>=3?80:-450;
 if(id==='PBL/35')return n<5&&p.prizes.length<=2?-60:-300;
 if(id==='SFA/40')return ghostCount(p,id)>0||!ghostAce(s,q)?160:-130;
 if(id==='DRI/10'||id==='ASC/16')return ghostBench(s,p,q,id)<0?150:-120;
 if(id==='TWM/167')return -650;
 if(ghostEnergy(id))return p.hand.filter(ghostEnergy).length>=3?50:-450;
 if(['JTG/56','SSP/76','TWM/141','JTG/120','TEF/129','JTG/121'].includes(id))return ghostHand(p,id)>1?45:ghostBench(s,p,q,id)>0?-250:-110;
 if(id==='ASC/196')return count>=2?35:-320;
 if(id==='TEF/152')return -400;
 if(id==='MEG/114')return count>=2?35:-180;
 if(id==='MEG/130')return count>=2?60:-180;
 if(id==='PFL/85')return ghostSpreadThreat(q)?-110:100;
 if(id==='MEG/119')return p.hand.length>5?75:-140;
 if(id==='TEF/147'||id==='PBL/78')return count>=2?90:-150;
 if(id==='POR/81'||id==='MEG/131')return count>=2?80:-100;
 if(cards[id]?.kind==='Tool')return count>=2?80:-90;
 return count>=2?70:-80;
}
function ghostCard(s,p,q,id){
 const h=p.hand,n=hideSneakCount(p),cnt=ghostHand(p,id),board=field(p),room=p.bench.filter(v=>!v).length;
 if(!id)return -100;
 if(ghostEnergy(id))return h.some(ghostEnergy)?150:650;
 if(id==='JTG/56'&&ghostDragapult(q)&&!ghostCount(p,id)&&!cnt&&n>=4&&ghostCount(p,'PBL/39'))return 900;
 if(id==='PBL/39')return ghostCount(p,id)+cnt===0?570:ghostCount(p,id)+cnt<=1?440:160;
 if(id==='PBL/34'||id==='PBL/6'){
  const basicId=id==='PBL/34'?'PBL/33':'PBL/5';
  if(ghostCount(p,basicId)>cnt&&(id==='PBL/34'||n>=4))return 510;
  return n<13&&h.some(x=>['PBL/78','MEG/131','CRI/80'].includes(x))?230:90;
 }
 if(ghostIds.has(id)){
  const deploy=ghostBench(s,p,q,id);
  return Math.max(deploy-cnt*100,n<13&&h.some(x=>['PBL/78','MEG/131','CRI/80'].includes(x))?230:100);
 }
 if(id==='TEF/129'||id==='JTG/121')return ghostCount(p,'JTG/120')>cnt?(id==='TEF/129'?490:field(q).filter(v=>cardOf(v).ruleBox).length>=3?520:200):80;
 if(['JTG/56','SSP/76','TWM/141','JTG/120'].includes(id))return ghostBench(s,p,q,id)-cnt*160;
 if(id==='PBL/35')return n>=11&&field(q).some(v=>v.damage>=40)&&!cnt&&!ghostCount(p,id)?540:10;
 if(id==='SFA/40'||id==='DRI/10'||id==='ASC/16')return ghostBench(s,p,q,id)-cnt*100;
 if(id==='TWM/163')return n<8&&h.length>=3?610:300;
 if(id==='TEF/152')return ghostCount(p,'PBL/39')&&!board.some(u=>u.tool===id)?340:70;
 if(id==='TWM/158'||id==='ASC/181'){
  if(ghostAce(s,q)&&board.some(u=>candidateId(u)==='SFA/40'&&!u.tool))return 480;
  if(id==='ASC/181'&&p.active&&retreatCost(p.active,s)>0)return 300;
  return 170;
 }
 if(id==='PBL/78')return h.filter(x=>ghostIds.has(x)).length>=2?560:h.some(x=>ghostIds.has(x))?290:120;
 if(id==='SVI/186')return !s.supporter&&!h.some(x=>['PBL/78','TEF/147','MEG/119'].includes(x))?430:100;
 if(id==='TEF/147')return n<6&&p.deck.length>=8?440:p.deck.length>=8?200:0;
 if(id==='MEG/119')return h.length<=3?400:120;
 if(id==='ASC/196')return !h.some(ghostEnergy)&&p.discard.some(basicEnergy)?560:p.discard.includes('PBL/39')&&ghostCount(p,'PBL/39')+ghostHand(p,'PBL/39')<2?510:140;
 if(id==='MEG/114')return p.active&&Math.max(0,...benched(q).map(v=>ghostHit(s,p,q,p.active,v)))>ghostHit(s,p,q,p.active)+300?550:220;
 if(id==='MEG/130')return p.active&&retreatCost(p.active,s)>0&&board.some(v=>v!==p.active&&ghostHit(s,p,q,v)>ghostHit(s,p,q,p.active)+100)?540:190;
 if(id==='CRI/80')return (n<6||h.length<=3)&&s.stadium?.id!=='CRI/80'?255:60;
 if(id==='PFL/85')return ghostSpreadThreat(q)&&board.some(u=>u!==p.active&&!hideSneakProtected(s,u))?260:30;
 if(id==='POR/81')return ghostCount(p,'PBL/39')+ghostHand(p,'PBL/39')<2?490:230;
 if(id==='MEG/131')return h.filter(x=>ghostIds.has(x)).length>=2&&n<13?520:190;
 return 100;
}
function ghostFodderPlan(s,p,q){
 const n=hideSneakCount(p),hand=p.hand,board=field(p);
 const ghosts=hand.filter(id=>ghostIds.has(id)&&ghostDiscard(s,p,q,id)>80).length;
 const gwynn=!s.supporter&&hand.includes('PBL/78');
 const ultra=hand.includes('MEG/131');
 const prism=s.stadium?.id==='CRI/80'&&!s.usedStadium?.has('CRI/80')||s.stadium?.id!=='CRI/80'&&!s.playedStadium&&hand.includes('CRI/80');
 const needsMoruda=!board.some(v=>candidateId(v)==='PBL/39')&&!hand.includes('PBL/39');
 const recovery=gwynn&&hand.length<=4&&!hand.some(x=>['TEF/147','MEG/119'].includes(x));
 const planned=Math.max(recovery?2:0,Math.min(Math.max(0,4-n),2*((gwynn?1:0)+(ultra?1:0)+(prism?1:0))));
 return {n,ghosts,gwynn,ultra,prism,needsMoruda,recovery,planned,need:Math.max(0,planned-ghosts)};
}
function ghostDecision(s,p,q,d,a){
 const id=a.card,u=a.target,pass=a.kind==='pass',n=hideSneakCount(p),board=field(p),hand=p.hand,active=p.active;
 const usable=x=>ghostHit(s,p,q,x),current=usable(active);
 const positiveDiscard=hand.map(x=>ghostDiscard(s,p,q,x)).sort((a,b)=>b-a);
 const availableAttack=board.some(v=>ghostAttackers.has(candidateId(v)));
 const fodderPlan=ghostFodderPlan(s,p,q);
 const gwynnEligible=hand.filter(x=>pokemon(x)&&!cards[x]?.ruleBox).map(x=>ghostDiscard(s,p,q,x)).sort((a,b)=>b-a);
 if(d.prompt==='starter')return id==='JTG/120'?450:id==='ASC/16'?610:id==='PBL/39'?400+(hand.some(ghostEnergy)?100:0):id==='PBL/33'?300:id==='PBL/5'?260:id==='SFA/40'?80:0;
 if(['openingBench','searchBench'].includes(d.prompt))return pass?0:ghostBench(s,p,q,id);
 if(['searchHand','recover','pokegear'].includes(d.prompt)){
  if(d.source==='POR/81'&&fodderPlan.need>0&&!fodderPlan.needsMoruda&&ghostIds.has(id)){
   // Search for discard fuel instead of a third attacker; keep evolution cards with a real board purpose.
   return 680+ghostDiscard(s,{...p,hand:[...p.hand,id]},q,id)*.28-ghostHand(p,id)*25;
  }
  if(d.source==='TEF/147'){
   // Keep necessary resources; the unwanted Hide 'n' Sneak cards fuel the attacks.
   return ghostIds.has(id)?ghostCard(s,p,q,id)-(n<6?250:100):ghostCard(s,p,q,id);
  }
  return pass?0:ghostCard(s,p,q,id);
 }
 if(d.prompt==='discard'&&id)return ghostDiscard(s,p,q,id);
 if(d.prompt==='spreadCounter'&&d.context?.spiritomb&&u)return ghostHitValue(s,{v:u,points:counterShield(s,q,u)?0:3*u.damage,ko:!counterShield(s,q,u)&&3*u.damage>=remainingHp(s,u)});
 if(d.prompt==='gust'&&u)return ghostHit(s,p,q,active,u);
 if(['promote','switch','forcedSwitch'].includes(d.prompt)&&u)return usable(u)+(ghostAttackers.has(candidateId(u))?80:0)+(candidateId(u)==='PBL/39'?45:0)-retreatCost(u,s)*15;
 if(d.prompt==='benchReduction'&&u)return -usable(u)+(hideSneakProtected(s,u)?100:0);
 if(d.prompt!=='action')return null;
 if(a.kind==='end')return -5;
 if(a.kind==='bench'){
  const v=ghostBench(s,p,q,id);
  return v>0?650+v:(!benched(p).length&&publicThreat(s,q,active)>=remainingHp(s,active)?500:-100);
 }
 if(a.kind==='ability'&&id==='TEF/129')return p.deck.length>=3&&(hand.length<7||u!==active)?1700:100;
 if(a.kind==='evolve'&&u){
  if(id==='TEF/129')return 1320;
  if(id==='JTG/121')return field(q).filter(v=>cardOf(v).ruleBox).length>=3&&!u.energy.length?1120:field(q).filter(v=>cardOf(v).ruleBox).length>=3?1500:-80;
  if(id==='PBL/34')return ghostCount(p,'PBL/34')===0||u.energy.length?1180:n>=13?580:-100;
  if(id==='PBL/6')return n>=5||u.energy.length?1350:hand.some(x=>x==='PBL/78')&&n<4?-80:660;
 }
 if(a.kind==='attach'&&u&&ghostEnergy(id)){
  const c=candidateId(u),atk=cardOf(u).attacks[0];
  const charged={...u,energy:[...u.energy,id]},v=usable(charged),old=usable(u),setup=id==='POR/88'&&cardOf(u).type==='Psychic'&&p.bench.filter(x=>!x).length>=2&&ghostCount(p,'PBL/39')<2;
  // A single attachment to a stranded active can enable a retreat into an already loaded attacker.
  // Do not spend the turn attaching to a second reserve while Budew/Hammers keep us stuck.
  if(u===active&&!s.retreated&&!miniRetreatLocked(s,active)&&!active.asleep&&!active.paralyzed&&
    !retreatPayments(active,s).length&&retreatPayments(charged,s).length&&
    Math.max(-100,...benched(p).map(usable))>Math.max(0,v)+100)return 1600+(setup?50:0);
  if(!atk||!missingEnergy(u,atk.cost,s))return -100;
  if(!ghostAttackers.has(c)&&!['PBL/33','PBL/5','JTG/120'].includes(c))return -100;
  if(c==='TWM/141'&&q.prizes.length>2)return -100;
  if(c==='JTG/56'&&!ghostDragapult(q)&&!field(q).some(v=>cardOf(v).type==='Dragon'))return -70;
  if(c==='PBL/35'&&n<12)return -100;
  if(c==='PBL/6'&&n<5&&!hand.some(x=>x==='PBL/78'||x==='TEF/147'))return -60;
  const weakStarter=['PBL/33','PBL/5'].includes(c)&&!ghostHand(p,c==='PBL/33'?'PBL/34':'PBL/6')&&board.some(w=>w!==u&&candidateId(w)==='PBL/39');
  return 670+(u===active&&!weakStarter?220:0)+Math.max(0,v-old)*.6+(setup?190:0)+(c==='PBL/39'?100:0)+(c==='PBL/34'?85:0)+(id==='TWM/167'&&c==='PBL/39'&&n>=4?150:0);
 }
 if(a.kind==='tool'&&u){
  if(candidateId(u)==='SFA/40'&&ghostAce(s,q)&&['ASC/181','TWM/158'].includes(id))return 1800;
  if(id==='TEF/152'&&candidateId(u)==='PBL/39'&&u.damage<40)return u===active?1450:960;
  if(id==='ASC/181'&&u===active&&retreatCost(u,s)>0&&board.some(v=>v!==u&&usable(v)>current+80))return 1550;
  if(id==='ASC/181'&&candidateId(u)==='PBL/39'&&retreatCost(u,s)>1)return 640;
  if(id==='TWM/158'&&u===active&&p.deck.length>2&&ghostAttackers.has(candidateId(u)))return 1350;
  return -100;
 }
 if(a.kind==='stadium'){
  if(id==='CRI/80'&&(n<13||s.stadium?.id==='PFL/85')&&s.stadium?.id!=='CRI/80')return 750+Math.max(0,positiveDiscard[1]??0);
  if(id==='PFL/85'&&ghostSpreadThreat(q)&&s.stadium?.id!=='PFL/85'&&board.some(v=>v!==active&&!hideSneakProtected(s,v))&&!board.some(v=>['PBL/6','PBL/35'].includes(candidateId(v))&&usable(v)>140))return 850;
  return -100;
 }
 if(a.kind==='useStadium'&&id==='CRI/80')return positiveDiscard[1]>80&&p.deck.length>2&&(n<6||hand.length<=4)?1260:-100;
 if(a.kind==='retreat'&&u){
  const after=usable(u),cost=a.payment?.length??0;
  if(after>=20000)return 25000;
  return after>=0&&(after>current+Math.max(60,cost*80)||cost===0&&after>current+10)?1000+Math.min(700,after-current)-cost*30:-100;
 }
 if(a.kind==='attack'){const value=ghostHit(s,p,q,active,q.active,a.attackIndex);return value>=20000?30000:value>=0?700+value*.9:20;}
 if(a.kind==='play'){
  if(id==='TWM/163')return n<13&&positiveDiscard[2]>0?1750:n<4&&positiveDiscard[1]>0&&hand.length>=5?1400:-100;
  if(id==='SVI/186')return !s.supporter&&!hand.some(x=>['PBL/78','TEF/147','MEG/119'].includes(x))?1330:-100;
  if(id==='PBL/78'){
   if(p.deck.length<3||!(gwynnEligible[0]>0))return -100;
   if((fodderPlan.n<4||fodderPlan.recovery)&&fodderPlan.ghosts<2&&hand.includes('POR/81')&&!hasMiniTurnEffect(p,'itemLock',s.turn))return 950;
   return (fodderPlan.n<4?1380:1210)+Math.min(200,gwynnEligible[0]*.4)+(gwynnEligible[1]>0?180:0);
  }
  if(id==='TEF/147')return p.deck.length>=7&&n<13&&(n<6||hand.length<=4)?1240:n>=13&&hand.length<=2&&p.deck.length>7?740:-100;
  if(id==='MEG/119')return hand.length<=3&&p.deck.length+hand.length-1>(p.prizes.length===6?8:6)?1500:hand.length<=5?850:-100;
  if(id==='MEG/114'&&active){const best=Math.max(-100,...benched(q).map(v=>ghostHit(s,p,q,active,v)));return best>=20000?24000:best>current+200&&best>350?1400+(best-current)*.3:-100;}
  if(id==='MEG/130'&&active){const best=Math.max(-100,...benched(p).map(v=>usable(v)));return best>current+100&&best>150?1400:!ghostAttackers.has(candidateId(active))&&best>0?1200:-100;}
  if(id==='ASC/196'){
   const gain=Math.max(0,...p.discard.filter(x=>pokemon(x)||basicEnergy(x)).map(x=>ghostCard(s,p,q,x)));
   return gain>=400?940+gain*.5:-100;
  }
  if(id==='POR/81'||id==='MEG/131'){
   const gain=Math.max(0,...Object.keys(deckLists[p.deckId]??{}).filter(x=>pokemon(x)&&(id!=='POR/81'||!cards[x].ruleBox)&&remainingPublicCopies(s,p,x)>ghostHand(p,x)).map(x=>ghostCard(s,p,q,x)));
   if(id==='POR/81'){
    if(fodderPlan.need>0&&!fodderPlan.needsMoruda&&Object.keys(deckLists[p.deckId]??{}).some(x=>ghostIds.has(x)&&remainingPublicCopies(s,p,x)>ghostHand(p,x)))return 1800;
    return gain>=200?800+gain*.6:-100;
   }
   const fodder=hand.filter(x=>ghostIds.has(x)&&ghostDiscard(s,p,q,x)>80).length;
   if(id==='MEG/131'&&ghostDragapult(q)&&n>=4&&ghostCount(p,'PBL/39')&&!ghostCount(p,'JTG/56')&&!ghostHand(p,'JTG/56')&&remainingPublicCopies(s,p,'JTG/56')>0&&hand.length>=3&&positiveDiscard[1]>-300)return 1650;
   return gain>=430&&(fodder>=2||!availableAttack)||fodder>=2&&n<6?1050+gain*.4:-100;
  }
 }
 return null;
}

export function chooseMiniTcgAction(state, decision, strategy = 'tempo') {
  const p = state.players[decision.player];
  const opponent = state.players[1 - decision.player];
  const q = state.turn === 0 ? { ...opponent, active: null, bench: [] } : opponent;
  const tera=state.format==='standard'&&!state.historical&&p.deckId==='tera-box'&&strategy!=='easy';
  const scoringPlayer=tera?{...p,deckId:'basic-box'}:p;
  let best = -Infinity;
  let choice = 0;
  for (const [index, option] of decision.options.entries()) {
    let score = (state.historical&&strategy!=='easy'?historicalDecisionScore(state,decision,option):null) ?? choiceValue(state, scoringPlayer, q, decision.prompt, option, strategy, decision.context);
    if(state.format==='standard'&&p.deckId==='ghost-arsenal'&&strategy!=='easy'){const specific=ghostDecision(state,p,q,decision,option);if(specific!==null)score=specific;}
    if(tera){const specific=teraBoxDecision(state,p,q,decision,option,score);if(specific!==null)score=specific;}
    if(state.format==='standard'&&p.deckId==='alakazam-clefairy'&&strategy!=='easy'&&decision.prompt==='action'&&p.active&&q.active&&candidateId(p.active)==='MEG/56'&&!p.active.asleep&&!p.active.paralyzed&&!p.active.confused&&!missingEnergy(p.active,'P',state)&&decision.options.some(a=>a.kind==='attack'&&a.card==='MEG/56')){
      const hp=remainingHp(state,q.active);
      const damage=alakazamCounterDamage(state,p,q.active);
      if(damage>=hp){
        if(option.kind==='attack'&&option.card==='MEG/56')score=Math.max(score, (cardOf(q.active).prizeValue??1)>=p.prizes.length?10000:480);
        else if(['bench','attach','tool','stadium'].includes(option.kind)&&Math.max(0,damage-20)<hp)score=-30;
        else if(option.kind==='play'&&['Ultra Ball','Judge',"Professor's Research","Lillie's Determination"].includes(cards[option.card]?.rule))score=-30;
      }
    }
    if(state.format==='standard'&&p.deckId==='slowking'&&strategy!=='easy'&&decision.prompt==='action'&&academyCopyReady(state,p)&&p.knownTop?.length){
      const value=slowkingTemplateValue(state,p,q,p.knownTop[0]);
      if(value>=60&&decision.options.some(a=>a.kind==='attack'&&a.attackIndex===0)){
        const upgrade=state.stadium?.id==='SFA/54'&&!state.usedStadium?.has('SFA/54')?Math.max(0,...p.hand.map(id=>slowkingTemplateValue(state,p,q,id))):0;
        if(option.kind==='useStadium'&&option.card==='SFA/54'&&value<10000&&upgrade>value+40)score=Math.max(score,2400+upgrade);
        if(option.kind==='attack'&&option.attackIndex===0)score=Math.max(score,2000+value);
        if(value<10000&&p.knownTop[0]==='SFA/47'&&value>=160){
          const target=option.target;
          if(option.kind==='attach'&&target&&target!==p.active&&['SCR/57','SCR/58'].includes(candidateId(target))&&attachmentValue(state,p,q,target,option.card,strategy)>200)
            score=Math.max(score,2300+Math.min(400,attachmentValue(state,p,q,target,option.card,strategy)));
          if(option.kind==='play'&&option.card==='PFL/94'&&score>=660)score=Math.max(score,2450);
        }
      }
    }
    if(state.format==='standard'&&strategy!=='easy'&&decision.prompt==='action')score+=matchupAdjustment(state,p,q,option,score);
    if(state.format==='standard'&&p.deckId==='slowking'&&strategy!=='easy'&&decision.prompt==='action'&&option.kind==='attack'&&!p.active?.confused){
      if(q.active&&(option.card==='SCR/58'||option.copyCard==='SCR/58')&&option.attackIndex===1&&damageAmount(state,p.active,q.active,120)>=remainingHp(state,q.active)){
        const direct=slowkingCopyScore(state,p,q,'SCR/58',1);
        const known=slowkingTemplateValue(state,p,q,p.knownTop?.[0]);
        const hand=state.stadium?.id==='SFA/54'&&!state.usedStadium?.has('SFA/54')?Math.max(0,...p.hand.map(id=>slowkingTemplateValue(state,p,q,id))):0;
        if(direct>=10000)score=Math.max(score,20000);
        else if(direct>=Math.max(known,hand))score=Math.max(score,known>=60?2015+direct:480);
      }
      score=Math.max(1,score);
    }
    // Keep a mandatory next-turn draw available when a hand reset cannot refill the deck.
    if(state.format==='standard'&&strategy!=='easy'&&decision.prompt==='action'&&option.kind==='play'&&['slowking','basic-box','ns-zoroark'].includes(p.deckId)){
      const rule=cards[option.card]?.rule;
      const draw=rule==='Judge'?4:rule==="Lillie's Determination"?(p.prizes.length===6?8:6):0;
      if(draw&&p.deck.length+p.hand.length-1<=draw)score=Math.min(score,-100);
    }
    if(state.format==='standard'&&!state.historical&&strategy!=='easy'&&p.deckId==='mega-lucario'){
      const specific=lucarioListDecision(state,p,q,decision,option);
      if(specific!==null){
        // Preserve the established core policy while adding the new list's
        // techs and priority for proven exact knockout / energy decisions.
        const id=option.card,kind=option.kind,prompt=decision.prompt,cid=option.target&&candidateId(option.target);
        const tech=['MEG/72','MEG/73','SFA/40','DRI/10','POR/62','TWM/163'].includes(id);
        if(prompt==='action'){
          if(specific>=19000||kind==='evolve'&&id==='MEG/73'||kind==='tool'&&id==='ASC/181'&&cid==='SFA/40'||kind==='play'&&id==='MEG/124'||
             kind==='attack'&&q.active&&candidateId(q.active)==='DRI/12'||kind==='attach'&&q.deckId==='crustle'||
             kind==='bench'&&tech||kind==='play'&&['TWM/163','MEG/132'].includes(id)||kind==='stadium'&&id==='SSP/177')score=specific>=19000?specific:specific*.73;
          else if(kind==='play'&&id==='POR/76'&&q.deckId==='alakazam-clefairy')score=specific>=1000?850:score;
          else if(kind==='play'&&['MEG/116','POR/81','MEG/131'].includes(id))score=specific<0?Math.min(score,0):Math.max(score,specific*.58);
          else if(kind==='attack'&&id==='MEG/77'&&option.attackIndex===0&&lucAuraSupply(state,p)>=2)score+=35;
          else if(kind==='tool'&&id==='ASC/181')score=specific<0?-50:Math.min(score,specific*.73);
        }else if(prompt==='gust'||prompt==='accelerate'&&q.deckId==='crustle'||prompt==='heal'||prompt==='recoverEnergy')score=specific;
        else if(['openingBench','searchBench'].includes(prompt)&&tech)score=specific*.65;
        else if(prompt==='searchHand')score=score*.35+specific*.65;
        else if(prompt==='discard')score=score*.55+specific*.45;
      }
    }
    if(state.format==='standard'&&!state.historical&&strategy!=='easy'&&newArchetype(p)){
      const specific=newDeckDecision(state,p,q,decision,option);
      if(specific!==null)score=specific;
    }
    if (strategy === 'easy' && decision.prompt === 'action' && option.kind === 'attack') score += score > 0 ? 85 : 0;
    if (score > best) {
      best = score;
      choice = index;
    }
  }
  return choice;
}

