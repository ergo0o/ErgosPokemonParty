import {HISTORICAL_TRAINING_DECKS} from './historical-training.js';
import {miniAttackLocked,hasMiniTurnEffect} from './mini-tcg-turn-effects.js';
import {cardOf,field,benched,remainingHp,missingEnergy,damageAmount,basicEnergy,energy,historicalAbilityDisabled,retreatCost,retreatPayments,energyUnits} from './mini-tcg-match.js';
const switchOutCards=['SVI/194','ASR/154','BST/125','PAL/190','PAR/171','SVI/183','FST/230'];
function visibleSwitchStock(q){
 const list=HISTORICAL_TRAINING_DECKS.find(d=>d.id===q.deckId)?.cards;
 if(!list)return null;
 const spent=[...q.discard,...q.lostZone,...field(q).flatMap(v=>v.energy)];
 return switchOutCards.reduce((sum,id)=>sum+Math.max(0,(list[id]??0)-spent.filter(c=>c===id).length)*(id==='FST/230'?.5:1),0);
}
const top=u=>u?.stack.at(-1);
const isTina=u=>['LOR/130','LOR/131'].includes(top(u));
const gap=(state,u,cost)=>missingEnergy(u,cost,state);
const lz=p=>p.lostZone.length;
const lostCost=u=>isTina(u)?'GPC':({'LOR/70':'P','ASR/46':'WWC','CEL/3':'WWC','PR-SW/154':'WWL','PAR/124':'DDC','PAR/70':'LCCC','CRE/97':'DDC','EVS/6':'GC','LOR/137':'CCC','LOR/71':'C','CRZ/20':'RCCCC','LOR/118':'CCCC'}[top(u)]??'C');
const lostAttacker=u=>isTina(u)||['LOR/70','ASR/46','CEL/3','PR-SW/154','PAR/124','PAR/70','CRE/97','EVS/6','CRZ/20','LOR/118'].includes(top(u));
function gateFinishes(state,p,q,u,e){return u===p.active&&best(state,p,q,u)<10000&&best(state,p,q,{...u,energy:[...u.energy,e]})>=10000;}
function lostEnergyGain(state,p,q,u,e){
 if(!u||!lostAttacker(u))return 0;
 const after={...u,energy:[...u.energy,e]};
 const costs=[lostCost(u),...(top(u)==='LOR/131'&&lz(p)>=10&&!p.vstarUsed?['GP']:[])];
 const gain=Math.max(0,...costs.map(c=>gap(state,u,c)-gap(state,after,c)));
 if(!gain)return 0;
 const current=best(state,p,q,u),next=best(state,p,q,after);
 return gain*100+Math.min(600,Math.max(0,next-current))+(u===p.active?40:0);
}
function lostCounterProtected(state,q,u){
 return (top(u)==='PAF/8'&&!historicalAbilityDisabled(state,u))||u.energy.includes('TEF/161')||hasMiniTurnEffect(u,'attackProtection',state.turn)
   ||(u!==q.active&&field(q).some(v=>top(v)==='PAR/126'&&!historicalAbilityDisabled(state,v)));
}
function attackScore(state,p,q,u,attack,index){
 if(!u||!q.active||u.asleep||u.paralyzed||miniAttackLocked(u,index,state.turn))return 0;
 const id=top(u);
 if(id==='LOR/70'&&lz(p)<10||id==='LOR/131'&&index===1&&(lz(p)<10||p.vstarUsed))return 0;
 if(!(id==='LOR/50'&&lz(p)>=4)&&gap(state,u,attack.cost))return 0;
 const hp=remainingHp(state,q.active),prizes=cardOf(q.active).prizeValue??1;
 let damage=attack.damage;
 if(id==='CEL/3'&&index===0)return kyogreValue(state,p,q,u);
 if(id==='PAR/124'){if(index===0)return remainingHp(state,u)>200||prizes>=p.prizes.length?700:-10;damage+=state.stadium?120:0;}
 if(id==='EVS/6'&&index===0&&p.lastOpponentAttackKnockout===state.turn-1)damage+=90;
 if(id==='LOR/137'&&state.stadium?.owner===p.index)damage+=80;
 if(id==='PAR/70'&&index===1&&damageAmount(state,u,q.active,damage)>=hp)return prizes+1>=p.prizes.length?10000:680+prizes*120;
 if(id==='LOR/130'&&index===0)return lz(p)<7&&p.deck.length>5?190:35;
 if(id==='LOR/131'&&index===1){
  if(q.active.stack.at(-1)==='PAF/8'&&!historicalAbilityDisabled(state,q.active)||q.active.energy.includes('TEF/161'))return -20;
  if(prizes>=p.prizes.length)return 10000;
  const impact=damageAmount(state,u,q.active,280);
  return impact<hp||gap(state,u,'GPC')?800+prizes*120:150;
 }
 if(id==='LOR/70'){const targets=field(q).filter(v=>!lostCounterProtected(state,q,v));return targets.length?230+targets.filter(v=>remainingHp(state,v)<=120).length*55:-20;}
 if(id==='ASR/46')return 150+field(q).filter(v=>remainingHp(state,v)<=90).length*95;
 damage=damageAmount(state,u,q.active,damage,id==='LOR/50'?{ignoreWeakness:true}:id==='LOR/130'?{ignoreTargetEffects:true}:{});
 return damage>=hp?(prizes>=p.prizes.length?10000:400+prizes*120):damage-(id==='LOR/131'?70:0);
}
const best=(s,p,q,u)=>Math.max(0,...(u?cardOf(u).attacks.map((a,i)=>attackScore(s,p,q,u,a,i)):[]));
function cardPriority(p,id){
 if(id==='LOR/79')return field(p).filter(u=>top(u)==='LOR/79').length<2?160:25;
 if(['CEL/3','PR-SW/154','PAR/124','PAR/70','CRE/97','EVS/6'].includes(id))return field(p).some(u=>top(u)===id)?25:id==='CEL/3'?75:125;
 if(id==='BST/124')return p.deck.length<=12||p.discard.filter(basicEnergy).length>=3?190:75;
 if(id==='EVS/152')return 100;
 if(['CRZ/20','LOR/118'].includes(id))return field(p).some(u=>top(u)===id)?15:100;
 if(id==='LOR/130')return field(p).some(isTina)?45:145;
 if(id==='LOR/131')return field(p).some(u=>top(u)==='LOR/130')&&!p.hand.includes(id)?140:40;
 if(id==='LOR/155')return lz(p)<10?150:60;
 if(id==='LOR/163')return lz(p)>=5?130:70;
 if(['PAL/190','ASR/154','SVI/194'].includes(id))return 90;
 if(['FST/225','SVI/181'].includes(id))return p.turns===1?150:40;
 if(basicEnergy(id))return p.hand.filter(basicEnergy).length<2?100:46;
 if(id==='LOR/50')return lz(p)<7?100:30;
 if(id==='LOR/70')return lz(p)>=7?100:30;
 if(id==='ASR/46')return field(p).some(u=>top(u)==='ASR/46')?10:65;
 return 20;
}
// Overrides only the released historical deck, never TEF–DLR or online AI.
// Decision scoring uses legal actions and visible board, not opponent hidden cards.
export function historicalDeckReserveScore(p,a,prompt){
 if(!['banette','zoroark-toolbox'].includes(p.deckId)||prompt!=='action')return null;
 const n=p.deck.length,id=a.card,k=a.kind;
 if(k==='useStadium'&&id==='PGO/68'&&n<=5)return -1000;
 if(k==='ability'&&id==='SIT/68'&&n<=4)return -1000;
 if(k==='ability'&&id==='MEW/151'&&(p.hand.length>=3||n-Math.max(0,3-p.hand.length)<2))return -1000;
 if(k==='play'&&id==='PAL/185'&&n+p.hand.length-1-p.prizes.length<Math.min(n,3))return -1000;
 return null;
}
export function historicalDecisionScore(state,decision,a){
 const p=state.players[decision.player],q=state.players[1-decision.player],id=a.card,u=a.target,cid=top(u),prompt=decision.prompt;
 if(!state.historical)return null;
 const reserve=historicalDeckReserveScore(p,a,prompt);if(reserve!==null)return reserve;
 if(['mew-dte','mew-fusion-strike'].includes(p.deckId))return mewScore(state,decision,a,p,q);
 if(['lugia-colorless','arceus-armarouge','iron-valiant-entei'].includes(p.deckId))return setupDeckScore(state,decision,a,p,q);
 if(['gholdengo','palkia-ice-rider'].includes(p.deckId))return waterMetalScore(state,decision,a,p,q);
 if(['klawf-electrode','regigigas'].includes(p.deckId))return regiKlawfScore(state,decision,a,p,q);
 if(p.deckId==='rapid-strike-urshifu-inteleon')return rapidScore(state,decision,a,p,q);
 if(p.deckId==='pidgeot-control')return controlScore(state,decision,a,p,q);
 if(p.deckId==='zoroark-toolbox')return toolboxScore(state,decision,a,p,q);
 if(p.deckId==='banette')return banetteScore(state,decision,a,p,q);
 if(p.deckId==='crimson-mind')return crimsonScore(state,decision,a,p,q);
 if(p.deckId==='gardevoir')return psychicScore(state,decision,a,p,q);
 if(p.deckId==='roaring-moon')return darkScore(state,decision,a,p,q);
 if(p.deckId==='miraidon-flaaffy')return lightningScore(state,decision,a,p,q);
 if(p.deckId==='charizard-pidgeot')return fireScore(state,decision,a,p,q);
 if(p.deckId==='chien-pao-baxcalibur')return waterScore(state,decision,a,p,q);
 if(p.deckId!=='giratina-lost-zone'&&!p.deckId.startsWith('lost-box-'))return null;
 const act=best(state,p,q,p.active);
 if(prompt==='starter')return id==='LOR/79'?500:id==='LOR/130'?200:id==='LOR/50'?120:70;
 if(prompt==='openingBench')return a.kind==='pass'?20:cardPriority(p,id);
 if(prompt==='action'){
  if(a.kind==='end')return 0;
  if(a.kind==='ability'&&id==='LOR/79')return p.deck.length>2&&(lz(p)<10||p.deck.length>6&&(p.deckId==='giratina-lost-zone'?act<400:p.hand.length<7&&act<400))?1250:-10;
  if(a.kind==='ability'&&id==='CRE/97')return 1150;
  if(a.kind==='ability'&&id==='LOR/137')return p.deck.length<=5?850:-20;
  if(a.kind==='ability'&&id==='SIT/156')return 1300;
  if(a.kind==='ability'&&id==='ASR/46')return p.deck.length>3&&p.hand.filter(energy).length>1?700:-20;
  if(a.kind==='bench')return cardPriority(p,id)>60?550+cardPriority(p,id):-5;
  if(a.kind==='evolve')return 900;
  if(a.kind==='attack'&&a.card==='PAF/90')return 100+damageAmount(state,p.active,q.active,280);
  if(a.kind==='attack'){const score=attackScore(state,p,q,p.active,a.attack,a.attackIndex);return score<0?-20:100+score;}
  if(a.kind==='attach'){
   const targetCost=lostCost(u);
   const before=gap(state,u,targetCost),after=gap(state,{...u,energy:[...u.energy,id]},targetCost);
   if(id==='PAL/190'&&cid==='LOR/79'&&u!==p.active&&u.usedTurn!==state.turn&&lz(p)<10&&act<400)return 980;
   if(before<=after||p.deckId.startsWith('lost-box-')&&!lostAttacker(u))return -20;
   return 330+(before-after)*100+(isTina(u)?120:cid==='LOR/70'&&lz(p)>=8?90:0)+(u===p.active?25:0);
  }
  if(a.kind==='retreat'){
   if(cid==='LOR/79'&&u.usedTurn!==state.turn&&p.deck.length>2&&lz(p)<10&&act<400)return 820-a.payment.length*50;
   const power=best(state,p,q,u);
   return power>act+60?180+power-a.payment.length*40:-20;
  }
  if(p.deckId.startsWith('lost-box-')&&a.kind==='stadium'&&['PGO/68','SVI/167','PAL/171'].includes(id))return id==='SVI/167'?900:500;
  if(p.deckId.startsWith('lost-box-')&&a.kind==='useStadium')return p.deck.length>7&&p.hand.length<8?650:-10;
  if(a.kind==='tool'&&id==='PAF/90')return q.prizes.length===1&&u===p.active&&!gap(state,u,'CCC')?1300:-20;
  if(a.kind==='tool'&&id==='ASR/152')return lostAttacker(u)?500:-10;
  if(a.kind==='tool'&&id==='SIT/156')return !p.vstarUsed?950:-10;
  if(a.kind==='stadium')return state.stadium?.id==='CRE/148'?-20:field(q).some(v=>cardOf(v).ruleBox&&cardOf(v).ability)&&!field(p).some(v=>top(v)==='ASR/46')?520:-10;
  if(a.kind==='play'){
   if(id==='EVS/152')return lz(p)>=7?950:750;
   if(id==='BST/124'){
     const count=p.discard.filter(basicEnergy).length,kyogre=field(p).find(v=>top(v)==='CEL/3');
     return count>=2&&kyogre&&p.deck.length<=8?1350:count>=3&&p.deck.length<=8?1200:-20;
   }
   if(id==='CRE/145')return p.discard.some(x=>['CRZ/20','LOR/70','LOR/50'].includes(x))||p.discard.filter(basicEnergy).length>=2?810:-20;
   if(id==='LOR/155')return p.deck.length>6?(lz(p)<10?1100:p.deck.length>10&&(p.deckId==='giratina-lost-zone'||act<400&&p.hand.length<5)?550:-10):-10;
   if(id==='LOR/163')return p.deck.filter(basicEnergy).some(e=>field(p).some(v=>lostEnergyGain(state,p,q,v,e)>0&&(p.deck.length>1||gateFinishes(state,p,q,v,e))))?850:-10;
   if(['FST/225','SVI/181'].includes(id))return field(p).length<4?1000:-15;
   if(['SVI/194','ASR/154','BST/125'].includes(id)){
    const flower=benched(p).some(v=>top(v)==='LOR/79'&&v.usedTurn!==state.turn);
    const power=Math.max(0,...benched(p).map(v=>best(state,p,q,v)));
    return flower&&p.deck.length>2&&lz(p)<10&&act<400?800:power>act+60?220+power:-15;
   }
   if(['PAL/172','PAR/160'].includes(id))return act>=400&&field(q).some(v=>v!==q.active&&remainingHp(state,v)<=160&&(cardOf(v).prizeValue??1)>1)?750:-20;
   if(id==='ASR/150')return p.hand.length<5&&p.deck.length>6?820:-20;
   if(id==='PAL/188')return p.deck.length<10||p.discard.filter(basicEnergy).length>=3?760:-20;
   if(id==='SVI/186')return !p.hand.some(x=>x==='LOR/155')&&p.deck.length>5?700:-10;
  }
 }
 if(prompt==='switch'||prompt==='promote'){
  if(cid==='LOR/79'&&u.usedTurn!==state.turn&&lz(p)<10&&p.deck.length>2&&act<400)return 900;
  return 100+best(state,p,q,u)+(isTina(u)?15:0);
 }
 if(prompt==='snipe'&&top(p.active)==='CEL/3'&&decision.context?.copyDamage!==undefined){
  const damage=damageAmount(state,p.active,u,decision.context.copyDamage),hp=remainingHp(state,u);
  return damage>=hp&&hp>0?1000+(cardOf(u).prizeValue??1)*300:Math.min(damage,hp);
 }
 if(prompt==='spreadCounter'||prompt==='snipe'){
  if(!u)return -1000;
  if(prompt==='spreadCounter'&&top(p.active)==='LOR/70'&&lostCounterProtected(state,q,u))return -1000;
  const hp=remainingHp(state,u),damage=prompt==='snipe'?(decision.context?.copyDamage??90):10;return hp<=0?-100:(hp<=damage?600+(cardOf(u).prizeValue??1)*100:200-hp);
 }
 if(prompt==='accelerate'){
  if(!u)return -10;
  const e=decision.context?.energy;
  return e?lostEnergyGain(state,p,q,u,e):lostAttacker(u)?100*gap(state,u,lostCost(u)):-100;
 }
 if(prompt==='selfDamage')return remainingHp(state,u)>60?300+(u===p.active?-150:0):-500;
 if(prompt==='discardAttached'){
  if(!u)return 0;
  const after={...u,energy:u.energy.filter((_,i)=>i!==a.index)};
  const loss=lostAttacker(u)?gap(state,after,lostCost(u))-gap(state,u,lostCost(u)):0;
  const star=top(u)==='LOR/131'&&!p.vstarUsed&&lz(p)>=8?gap(state,after,'GP')-gap(state,u,'GP'):0;
  return 100-loss*100-star*160-(u===p.active?50:0);
 }
 if(prompt==='discard')return -cardPriority(p,id);
 if(['searchHand','searchBench','recover','recycle','pokegear'].includes(prompt))return a.kind==='pass'?-5:cardPriority(p,id);
 if(prompt==='searchEnergyAttach'){
  if(a.kind==='pass')return 1;
  if(p.deck.length<=1&&!gateFinishes(state,p,q,p.active,id))return -20;
  return Math.max(0,...field(p).map(v=>lostEnergyGain(state,p,q,v,id)));
 }
 return null;
}

function mewScore(state,d,a,p,q){
 const id=a.card,u=a.target,cid=top(u),kind=a.kind,prompt=d.prompt;
 const mews=field(p).filter(v=>['FST/113','FST/114'].includes(top(v)));
 const genesects=field(p).filter(v=>top(v)==='FST/185');
 const ready=u=>['FST/114','FST/113'].includes(top(u))&&!gap(state,u,top(u)==='FST/114'?'CC':'PC');
 const priority=id=>{
  if(id==='FST/113')return mews.length<2?180:30;
  if(id==='FST/185')return genesects.length<3?175:30;
  if(id==='FST/124')return !field(p).some(v=>top(v)==='FST/124')?135:30;
  if(id==='BRS/44')return 50;
  if(id==='FST/114')return mews.some(v=>top(v)==='FST/113')&&!p.hand.includes(id)?190:50;
  if(['BRS/151','FST/244'].includes(id))return p.hand.filter(energy).length<2?165:55;
  if(id==='FST/225')return p.turns===1?160:0;
  if(id==='LOR/162')return state.stadium?.id==='CRE/148'?160:40;
  if(id==='FST/236')return 110;
  if(id==='SIT/156')return p.vstarUsed?5:110;
  return 45;
 };
 const fusionEnergy=field(p).reduce((n,v)=>n+v.energy.filter(e=>e==='FST/244').length,0);
 const copyDamage=(target,base,ignoreTargetEffects=false)=>q.active?damageAmount(state,target,q.active,base,{ignoreTargetEffects}):0;
 const copyBase=at=>at.name==='Melodious Echo'?70*fusionEnergy:at.damage;
 const copies=benched(p).filter(v=>cardOf(v).fusionStrike).flatMap(v=>cardOf(v).attacks.filter(at=>at.name!=='Cross Fusion Strike'));
 const copiedDamage=(v,bonus=0)=>Math.max(0,...copies.filter(at=>copyBase(at)>0).map(at=>copyDamage(v,copyBase(at)+bonus,at.name==='Max Miracle')));
 const damage=u=>{
  if(!u||!q.active||u.asleep||u.paralyzed)return 0;
  if(top(u)==='FST/114'&&!gap(state,u,'CC')&&!miniAttackLocked(u,0,state.turn))return copiedDamage(u);
  if(top(u)==='FST/113'&&!gap(state,u,'PC'))return copyDamage(u,70);
  if(top(u)==='FST/185'&&!gap(state,u,'MMC'))return copyDamage(u,210);
  return 0;
 };
 const currentDamage=damage(p.active);
 const ko=q.active&&currentDamage>=remainingHp(state,q.active);
 if(prompt==='starter')return id==='FST/113'?300:100;
 if(prompt==='openingBench')return kind==='pass'?15:priority(id);
 if(prompt==='copyAttack'){
  if(!a.attack)return 0;
  const n=copyDamage(p.active,copyBase(a.attack),a.attack.name==='Max Miracle');
  const lethal=q.active&&n>=remainingHp(state,q.active);
  return n+(lethal?10000:0)+(a.attack.name==='Psychic Leap'&&mews.length>1&&p.active.damage>=100?60:0)-(a.attack.name==='Techno Blast'?5:0);
 }
 if(prompt==='returnUnit')return kind==='pass'?50:mews.length>1&&p.active.damage>=100?200:0;
 if(prompt==='action'){
  if(kind==='end')return 0;
  if(kind==='ability'&&id==='FST/185')return p.deck.length>Math.max(0,field(p).filter(v=>cardOf(v).fusionStrike).length-p.hand.length)?1500:-10;
  if(kind==='ability'&&id==='SIT/156')return p.hand.some(energy)&&p.hand.includes('FST/114')?400:1250;
  if(kind==='bench')return priority(id)>60?900+priority(id):-10;
  if(kind==='evolve')return 1400;
  if(kind==='attach'){
   if(!['FST/113','FST/114','FST/124'].includes(cid))return -20;
   const cost=cid==='FST/114'?'CC':'PC';
   const before=gap(state,u,cost),after=gap(state,{...u,energy:[...u.energy,id]},cost);
   // DTE pays Cross Fusion Strike in one attachment; keep FSE for a second attacker.
   const future=cid==='FST/113'&&id==='BRS/151'&&gap(state,u,'CC')>0;
   return before>after||future?750+(u===p.active?180:0)+(future?100:0)+(before-after)*80:-15;
  }
  if(kind==='attack'){
   if(id==='PAR/177')return field(q).filter(v=>v.stack.length>1&&v.damage>=cardOf({...v,stack:v.stack.slice(0,-1)}).hp).length?1800:-20;
   const power=a.attack.name==='Cross Fusion Strike'?currentDamage:copyDamage(p.active,copyBase(a.attack),a.attack.name==='Max Miracle');
   return power>=remainingHp(state,q.active)?10000:250+power+(a.attack.name==='Energy Mix'?90:0);
  }
  if(kind==='retreat')return damage(u)>currentDamage+50?600+damage(u):-10;
  if(kind==='useStadium'&&id==='OBF/196')return p.deck.length>2?400:-20;
  if(kind==='tool')return id==='PAR/177'&&u===p.active?100:id==='SIT/156'&&!p.vstarUsed?980:id==='PAL/176'&&['FST/113','FST/114'].includes(cid)?700:id==='LOR/154'&&cid==='FST/185'?520:-20;
  if(kind==='stadium')return id==='CRE/148'?(ko||genesects.every(v=>v.usedTurn===state.turn)?350:-10):state.stadium?.id==='CRE/148'?1300:120;
  if(kind==='play'){
   if(['FST/225','SVI/181'].includes(id))return field(p).length<5?1200:-20;
   if(['SVI/196','ASR/141'].includes(id))return mews.length<2||(!p.hand.includes('FST/114')&&mews.some(v=>top(v)==='FST/113'))?1150:genesects.length<3?500:-20;
   if(id==='LOR/162')return state.stadium?.id==='CRE/148'?1700:field(q).some(v=>v.tool)?600:-20;
   if(id==='FST/236'){
    if(!q.active||ko||!p.active||p.active.asleep||p.active.paralyzed)return -20;
    const tablets=p.hand.filter(c=>c===id).length;
    const improved=Math.max(0,...cardOf(p.active).attacks.filter((at,i)=>!gap(state,p.active,at.cost)&&!miniAttackLocked(p.active,i,state.turn)).map(at=>at.name==='Cross Fusion Strike'?copiedDamage(p.active,30*tablets):copyBase(at)>0?copyDamage(p.active,copyBase(at)+30*tablets,at.name==='Max Miracle'):0));
    return improved>=remainingHp(state,q.active)&&improved>currentDamage?1800:-20;
   }
   if(['BST/125','SVI/194','ASR/154'].includes(id))return benched(p).some(v=>damage(v)>currentDamage+50)?800:-20;
   if(['SVI/176','PAL/185'].includes(id))return p.hand.length<4&&p.deck.length>6?850:-20;
   if(id==='FST/233')return mews.some(v=>!ready(v))?950:-20;
   if(id==='FST/229')return p.hand.length>2&&(!p.hand.some(energy)||genesects.length<3)?650:-20;
   if(id==='ASR/146')return field(p).length<5?850:100;
   if(id==='SVI/182')return p.discard.some(c=>['PAL/172','PAL/185','SVI/176','FST/233'].includes(c))?280:-20;
   if(id==='PAL/172')return !ko&&currentDamage>=160&&benched(q).some(v=>remainingHp(state,v)<=currentDamage)?760:-20;
  }
 }
 if(prompt==='accelerate')return ['FST/113','FST/114','FST/124'].includes(cid)?250+(u===p.active?100:0)-u.energy.length*80:0;
 if(['switch','promote','gust'].includes(prompt))return prompt==='gust'?500-remainingHp(state,u)+(cardOf(u).prizeValue??1)*30:damage(u)+(['FST/113','FST/114'].includes(cid)?80:0);
 if(prompt==='lostVacuum')return a.zone==='stadium'&&state.stadium?.id==='CRE/148'?500:a.target?.owner===q.index?300:0;
 if(prompt==='discard'||prompt==='lostZoneHand')return -priority(id);
 if(['searchHand','searchBench','recycle','recover','searchEnergyAttach','heavyBall'].includes(prompt))return kind==='pass'?-10:priority(id);
 return null;
}

function waterScore(state,d,a,p,q){
 const id=a.card,u=a.target,cid=top(u),k=a.kind,pr=d.prompt;
 const fry=v=>['PAL/57','PAL/58'].includes(top(v)), bax=v=>top(v)==='PAL/60';
 const water=id=>id==='SVE/3';
 const f=field(p),fr=f.filter(fry).length,hasBax=f.some(bax),hasPao=f.some(v=>top(v)==='PAL/61');
 const pool=f.reduce((n,v)=>n+v.energy.filter(water).length,0);
 const priority=id=>id==='PAL/61'?(hasPao?65:190):['PAL/57','PAL/58'].includes(id)?(fr+Number(hasBax)<2?180:20):id==='PAL/60'?(fr&&!hasBax&&!p.hand.includes(id)?210:70):id==='CRZ/111'?(f.some(v=>['CRZ/111','BRS/121'].includes(top(v)))?25:130):id==='BRS/121'?120:id==='SVI/191'?(fr&&!hasBax?205:45):id==='SVI/196'?(fr&&!hasBax?160:55):water(id)?(p.hand.filter(water).length<3?150:60):id==='ASR/46'?100:id==='FST/225'?(p.turns===1?180:5):id==='PAL/189'?(p.discard.filter(water).length>=2?130:50):id==='ASR/147'?155:40;
 const cost=v=>top(v)==='PAL/61'?'WW':top(v)==='PAL/60'||top(v)==='ASR/46'?'WWC':cardOf(v).attacks[0]?.cost??'C';
 const dmg=v=>{
  if(!v||!q.active||v.asleep||v.paralyzed||gap(state,v,cost(v)))return 0;
  const raw=top(v)==='PAL/61'?pool*60:cardOf(v).attacks[0].damage|| (top(v)==='ASR/46'?90:0);
  return damageAmount(state,v,q.active,raw);
 };
 const cur=dmg(p.active),hp=q.active?remainingHp(state,q.active):0;
 if(pr==='starter')return id==='PAL/61'?300:id==='ASR/46'?120:60;
 if(pr==='openingBench')return k==='pass'?45:priority(id);
 if(pr==='action'){
  if(k==='end')return 0;
  if(k==='ability'){
   if(id==='PAL/61')return p.hand.filter(water).length<6?1400:-20;
   if(id==='PAL/60')return 1100;
   if(id==='ASR/46')return p.deck.length>3&&p.hand.filter(water).length>1?900:-20;
   if(id==='BRS/121')return p.deck.length>4?1250:-20;
  }
  if(k==='bench')return priority(id)>=100?1100+priority(id):-10;
  if(k==='evolve')return 1700;
  if(k==='attach'){
   const gain=gap(state,u,cost(u))-gap(state,{...u,energy:[...u.energy,id]},cost(u));
   return gain>0?800+(cid==='PAL/61'?150:0)+(u===p.active?100:0):-10;
  }
  if(k==='attack'){
   const value=dmg(p.active);
   return value>=hp?10000:200+value;
  }
  if(k==='retreat')return dmg(u)>cur+50?600+dmg(u):cid==='PAL/61'&&p.active!==u&&!hasBax?100:-20;
  if(k==='stadium')return 200;
  if(k==='useStadium')return p.deck.length>7&&p.hand.length<7?700:-20;
  if(k==='play'){
   if(id==='SVI/191')return 1800;
   if(id==='FST/225'||id==='SVI/181')return fr+Number(hasBax)<2||!hasPao?1500:-10;
   if(id==='ASR/147')return !hasBax||!hasPao?1350:850;
   if(id==='SVI/196')return !hasBax&&fr&&!p.hand.includes('PAL/60')||!hasPao?1450:450;
   if(id==='PAR/163')return p.hand.filter(water).length<2?950:-20;
   if(id==='PAL/189')return p.discard.filter(water).length>=3?1250:p.discard.filter(water).length&&p.hand.filter(water).length===0?850:-20;
   if(id==='PAL/188')return p.deck.length<10||p.discard.filter(water).length>=4?1000:-20;
   if(id==='PAL/185')return p.hand.length<4&&p.deck.length>5?950:-20;
   if(id==='FST/230')return cur>=120&&benched(q).some(v=>remainingHp(state,v)<=cur&&(cardOf(v).prizeValue??1)>1)&&cur<hp?850:-20;
   if(id==='ASR/146')return !hasBax||!hasPao?1000:-10;
   if(id==='ASR/136')return -10;
  }
 }
 if(pr==='discardEnergyTarget'&&d.context?.hail){
  const {count,attacker,target}=d.context;
  const enough=damageAmount(state,attacker,target,count*60)>=remainingHp(state,target);
  return k==='pass'?(enough?2000:-20):enough?-10:100+(u===p.active?-20:0);
 }
 if(pr==='accelerate'){
  const gain=gap(state,u,cost(u))-gap(state,{...u,energy:[...u.energy,'SVE/3']},cost(u));
  return 20+gain*250+(cid==='PAL/61'?80:0)+(u===p.active?60:0)-u.energy.length;
 }
 if(['switch','promote','forcedSwitch'].includes(pr))return dmg(u)+(cid==='PAL/61'?120:0);
 if(pr==='discard')return -priority(id);
 if(pr==='gust')return 300-remainingHp(state,u)+(cardOf(u).prizeValue??1)*80;
 if(['searchHand','searchBench','recycle','recover','heavyBall','searchEnergyAttach'].includes(pr))return k==='pass'?0:priority(id);
 return null;
}

function fireScore(state,d,a,p,q){
 const id=a.card,u=a.target,cid=top(u),k=a.kind,pr=d.prompt,f=field(p);
 const charmander=v=>['PAF/7','PR-SV/47','OBF/26'].includes(top(v)),char=v=>top(v)==='OBF/125',bird=v=>['MEW/16','OBF/164'].includes(top(v));
 const c=f.filter(v=>charmander(v)||char(v)||top(v)==='PAF/8').length,b=f.filter(bird).length,hasChar=f.some(char),hasBird=f.some(v=>top(v)==='OBF/164');
 const priority=id=>{
  if(['PAF/7','PR-SV/47','OBF/26'].includes(id))return c<2?190:20;
  if(id==='MEW/16')return !b?180:40;
  if(id==='OBF/125')return c&&!p.hand.includes(id)?215:65;
  if(id==='OBF/164')return b&&!hasBird&&!p.hand.includes(id)?210:60;
  if(id==='PAF/8')return f.some(charmander)&&!p.hand.includes('SVI/191')?125:40;
  if(id==='SVI/191')return !hasChar||!hasBird?200:65;
  if(id==='LOR/58')return !f.some(v=>top(v)===id)&&!hasBird?155:20;
  if(id==='CEL/11')return !hasChar?105:20;
  if(id==='BRS/40')return !state.supporter&&!p.hand.some(x=>['OBF/186','PAL/185','SVI/189'].includes(x))?145:20;
  if(id==='CRZ/20')return q.prizes.length<=3?155:25;
  if(id==='SVE/2')return p.hand.includes(id)?40:110;
  if(id==='FST/225')return p.turns===1?180:5;
  if(id==='OBF/186')return !hasChar||!hasBird?170:70;
  if(id==='SIT/156')return !p.vstarUsed?160:5;
  if(id==='SVI/196')return !hasChar||!hasBird?140:50;
  if(id==='PAL/171')return c<2||!b?130:20;
  if(id==='PAL/188')return p.discard.filter(x=>x==='SVE/2').length>=3?140:50;
  return 40;
 };
 const cost=v=>char(v)?'RR':top(v)==='CRZ/20'?'RCCCC':top(v)==='OBF/164'?'CC':charmander(v)||top(v)==='PAF/8'?'RR':top(v)==='MEW/16'?'C':cardOf(v).attacks[0]?.cost??'C';
 const dmg=v=>{if(!v||!q.active||v.asleep||v.paralyzed)return 0;return Math.max(0,...cardOf(v).attacks.map((at,i)=>gap(state,v,at.cost)||miniAttackLocked(v,i,state.turn)?0:damageAmount(state,v,q.active,char(v)?180+30*(6-q.prizes.length):at.damage)));};
 const cur=dmg(p.active),hp=q.active?remainingHp(state,q.active):0;
 if(pr==='starter')return id==='CEL/11'?350:id==='MEW/16'?250:['PAF/7','OBF/26','PR-SV/47'].includes(id)?190:60;
 if(pr==='openingBench')return k==='pass'?60:priority(id);
 if(pr==='action'){
  if(k==='end')return 0;
  if(k==='ability'){
   if(id==='LOR/58')return p.deck.length>4&&cur<90&&p.hand.length<8?100:-20;
   if(id==='OBF/164')return 1800;
   if(id==='CEL/11')return 1500;
   if(id==='SIT/156')return 1700;
  }
  if(k==='evolve')return 2000;
  if(k==='bench')return priority(id)>=100?1050+priority(id):-20;
  if(k==='attach'){
   const gain=gap(state,u,cost(u))-gap(state,{...u,energy:[...u.energy,id]},cost(u));
   return gain>0?800+(char(u)||charmander(u)?200:0)+(u===p.active?70:0):-20;
  }
  if(k==='attack'){
   if(cid==='MEW/16'&&a.attackIndex===0&&c<2)return 200;
   const value=damageAmount(state,p.active,q.active,top(p.active)==='OBF/125'?180+30*(6-q.prizes.length):a.attack.damage);
   if(a.attack.name==='Call for Family'&&c<2)return 250;
   return value>=hp?10000:value>0?200+value:15;
  }
  if(k==='retreat')return dmg(u)>cur+30?700+dmg(u):cid==='CEL/11'&&u.usedTurn!==state.turn&&!hasChar?650:-20;
  if(k==='stadium')return id==='PAL/171'&& (c<2||!b)?1000:state.stadium?.id==='CRE/148'?850:-20;
  if(k==='useStadium')return c<2||!b?1300:-20;
  if(k==='tool')return id==='SIT/156'&&['LOR/58','BRS/40'].includes(cid)&&!p.vstarUsed?1650:char(u)?400:-20;
  if(k==='play'){
   if(id==='SVI/191')return 1900;
   if(['FST/225','SVI/181','BST/129'].includes(id))return c<2||!b?1500:-20;
   if(id==='SVI/196')return (!hasChar&&c&&!p.hand.includes('OBF/125'))||(!hasBird&&b&&!p.hand.includes('OBF/164'))?1450:400;
   if(id==='OBF/186')return !hasChar||!hasBird?1400:500;
   if(id==='SVI/189'||id==='PAL/185')return p.hand.length<4&&p.deck.length>6?1200:-20;
   if(id==='PAL/188')return p.discard.filter(x=>x==='SVE/2').length>=3||p.deck.length<10?1100:-20;
   if(id==='SVI/194')return benched(p).some(v=>dmg(v)>cur+30)?1000:-20;
   if(['PAL/172','PAR/160'].includes(id))return cur>=120&&hp>cur&&benched(q).some(v=>remainingHp(state,v)<=cur&&(cardOf(v).prizeValue??1)>1)?850:-20;
   if(id==='LOR/162')return state.stadium?.id==='CRE/148'?1800:-20;
  }
 }
 if(pr==='accelerate')return !u?-10:300*(gap(state,u,cost(u))-gap(state,{...u,energy:[...u.energy,'SVE/2']},cost(u)))+(char(u)?150:charmander(u)?100:0)+(u===p.active?60:0)-u.energy.length*30;
 if(pr==='searchEnergyAttach')return k==='pass'?-10:100;
 if(pr==='entryAbility')return k==='pass'?0:100;
 if(['switch','promote','forcedSwitch'].includes(pr))return dmg(u)+(char(u)?100:0);
 if(pr==='gust')return 300-remainingHp(state,u)+(cardOf(u).prizeValue??1)*80;
 if(pr==='discard'||pr==='lostZoneHand')return -priority(id);
 if(['searchHand','searchBench','recycle','recover','heavyBall'].includes(pr))return k==='pass'?0:priority(id);
 return null;
}

function lightningScore(state,d,a,p,q){
 const id=a.card,u=a.target,cid=top(u),k=a.kind,pr=d.prompt,f=field(p),l=id=>id==='SVE/4';
 const count=id=>f.filter(v=>top(v)===id).length, pool=f.reduce((n,v)=>n+v.energy.filter(l).length,0);
 const priority=id=>id==='SVI/81'?(count(id)<2?190:30):id==='EVS/54'?(count(id)+count('EVS/55')<2?175:20):id==='EVS/55'?(count('EVS/54')&&!p.hand.includes(id)?200:60):id==='BRS/48'?(count(id)?40:150):id==='PAR/70'?(count(id)?40:145):id==='BRS/45'?(count(id)?40:120):id==='PGO/29'?(count(id)?20:100):id==='PAL/169'?(p.turns===1&&!count(id)?155:15):id==='MEW/151'?(count(id)?20:90):id==='SVI/170'?175:id==='SVI/196'?125:id==='SVI/189'?95:id==='SVE/4'?(p.hand.filter(l).length<2?135:55):id==='BRS/151'?100:id==='SIT/156'&&!p.vstarUsed?110:45;
 const cost=v=>top(v)==='BRS/45'?'LL':top(v)==='PAR/70'?'LCCC':top(v)==='EVS/54'?'LC':cardOf(v).attacks[0]?.cost??'C';
 const raw=(v,at)=>{const i=top(v);return i==='BRS/45'&&at.name==='Dynamic Spark'?pool*60:i==='BRS/48'?20+20*(benched(p).length+benched(q).length):i==='MEW/151'?Math.max(0,...cardOf(q.active).attacks.map(a=>a.damage)):at.damage;};
 const dmg=v=>!v||!q.active||v.asleep||v.paralyzed?0:Math.max(0,...cardOf(v).attacks.map((at,i)=>gap(state,v,at.cost)||miniAttackLocked(v,i,state.turn)?0:damageAmount(state,v,q.active,raw(v,at))));
 const cur=dmg(p.active),hp=q.active?remainingHp(state,q.active):0;
 if(pr==='starter')return id==='SVI/81'?250:id==='BRS/45'?230:id==='BRS/48'?210:id==='MEW/151'?140:60;
 if(pr==='openingBench')return k==='pass'?70:priority(id);
 if(pr==='action'){
  if(k==='end')return 0;
  if(k==='ability'){
   if(id==='SVI/81')return f.length<5?1600:-20;
   if(id==='EVS/55')return 1300;
   if(id==='BRS/48'||id==='MEW/151')return p.deck.length>3?1100:-20;
   if(id==='PAL/169')return p.hand.length<4&&p.deck.length>=6?950:-20;
   if(id==='SIT/156')return 1450;
  }
  if(k==='bench')return priority(id)>90?900+priority(id):-20;
  if(k==='evolve')return 1700;
  if(k==='attach'){const gain=gap(state,u,cost(u))-gap(state,{...u,energy:[...u.energy,id]},cost(u));return gain>0?750+gain*100+(u===p.active?100:0)+(cid==='BRS/48'||cid==='SVI/81'?50:0):-20;}
  if(k==='attack'){
   if(a.attack.name==='Fast Charge')return state.turn===1?600:15;
   const damage=damageAmount(state,p.active,q.active,raw(p.active,a.attack));
   return damage>=hp?10000+(a.attack.name==='Amp You Very Much'?500:0):damage>0?200+damage:10;
  }
  if(k==='retreat')return dmg(u)>cur+40?650+dmg(u):-20;
  if(k==='tool')return id==='SIT/156'&&['BRS/45','BRS/48'].includes(cid)&&!p.vstarUsed?1400:id==='SVI/174'&&u!==p.active?500:-20;
  if(k==='stadium')return id==='CRE/148'&&f.some(v=>top(v)==='SVI/81'&&v.usedTurn!==state.turn)&&f.length<5?-20:180;
  if(k==='play'){
   if(id==='SVI/170')return benched(p).some(v=>cardOf(v).type==='Lightning'&&gap(state,v,cost(v)))?1450:-20;
   if(id==='SVI/196'||id==='SVI/181')return count('SVI/81')===0||count('EVS/54')&&!count('EVS/55')?1300:500;
   if(id==='OBF/186')return 1050;
   if(id==='SVI/189'||id==='SVI/176')return p.hand.length<4&&p.deck.length>7?1150:-20;
   if(id==='CRE/150')return p.hand.length<3&&p.deck.length>5?900:-20;
   if(id==='PAL/188')return p.deck.length<10||p.discard.filter(l).length>=6?1000:-20;
   if(['BST/125','SVI/194'].includes(id))return benched(p).some(v=>dmg(v)>cur+40)?850:-20;
   if(id==='PAL/172')return cur>=120&&cur<hp&&benched(q).some(v=>remainingHp(state,v)<=cur)?850:-20;
   if(id==='LOR/162')return state.stadium?.id==='CRE/148'&&f.length<4?1500:-20;
  }
 }
 if(pr==='copyAttack')return a.attack?raw(q.active,a.attack):0;
 if(pr==='discardEnergyTarget'&&d.context?.hail){const {count,attacker,target}=d.context;const enough=damageAmount(state,attacker,target,count*60)>=remainingHp(state,target);return k==='pass'?(enough?2000:-20):enough?-20:100+(u===p.active?-20:0);}
 if(pr==='accelerate')return !u?-10:300*(gap(state,u,cost(u))-gap(state,{...u,energy:[...u.energy,'SVE/4']},cost(u)))+(cid==='PAR/70'||cid==='SVI/81'||cid==='BRS/48'?80:0)-u.energy.length*25;
 if(['switch','promote','forcedSwitch'].includes(pr))return dmg(u)+(cid==='BRS/48'?60:0);
 if(pr==='gust')return 400-remainingHp(state,u)+(cardOf(u).prizeValue??1)*50;
 if(pr==='discard'||pr==='lostZoneHand')return -priority(id);
 if(['searchHand','searchBench','recover','recycle','searchEnergyAttach','recoverEnergy'].includes(pr))return k==='pass'?0:priority(id);
 return null;
}

function darkScore(state,d,a,p,q){
 const id=a.card,u=a.target,cid=top(u),k=a.kind,pr=d.prompt,f=field(p),dark=x=>x==='SVE/7';
 const moon=v=>top(v)==='PAR/124',count=id=>f.filter(v=>top(v)===id).length;
 const priority=id=>id==='PAR/124'?(count(id)<2?190:60):id==='CRE/97'?(count(id)?30:145):id==='PAR/121'?(count(id)?20:105):id==='PAL/169'?(p.turns===1&&!count(id)?155:20):id==='MEW/151'?(count(id)?20:110):id==='ASR/46'?(count(id)?20:140):id==='PAR/170'?180:id==='FST/225'?(p.turns===1?185:5):id==='SVI/196'?120:id==='SVE/7'?(p.hand.filter(dark).length<2?140:55):id==='ASR/139'?160:id==='PAR/163'?120:id==='TEF/140'?100:id==='PGO/68'||id==='OBF/196'?90:45;
 const cost=v=>moon(v)||top(v)==='CRE/97'?'DDC':top(v)==='PAR/121'?'DD':cardOf(v).attacks[0]?.cost??'C';
 const dmg=v=>!v||!q.active||v.asleep||v.paralyzed||gap(state,v,cost(v))?0:damageAmount(state,v,q.active,moon(v)?(state.stadium?220:100):top(v)==='MEW/151'?Math.max(0,...cardOf(q.active).attacks.map(at=>at.damage)):cardOf(v).attacks[0].damage);
 const cur=dmg(p.active),hp=q.active?remainingHp(state,q.active):0;
 if(pr==='starter')return id==='PAR/121'?300:id==='PAR/124'?240:id==='CRE/97'?150:80;
 if(pr==='openingBench')return k==='pass'?70:priority(id);
 if(pr==='action'){
  if(k==='end')return 0;
  if(k==='ability'){
   if(id==='CRE/97')return 1300;
   if(id==='ASR/46')return p.deck.length>3&&p.hand.some(dark)?1200:-20;
   if(id==='MEW/151')return p.deck.length>3?1000:-20;
   if(id==='PAL/169')return p.hand.length<4&&p.deck.length>6?1100:-20;
   if(id==='SIT/156')return 1400;
  }
  if(k==='bench')return priority(id)>100?1000+priority(id):-20;
  if(k==='attach'){const gain=gap(state,u,cost(u))-gap(state,{...u,energy:[...u.energy,id]},cost(u));return gain>0?770+100*gain+(moon(u)?160:0)+(u===p.active?70:0):-20;}
  if(k==='attack'){
   if(a.attack.name==='Frenzied Gouging')return cur>=hp?-10:remainingHp(state,p.active)>200||p.prizes.length<=(cardOf(q.active).prizeValue??1)?9500:hp>=220?700:-20;
   const damage=moon(p.active)?cur:damageAmount(state,p.active,q.active,a.attack.damage);
   return damage>=hp?10000:200+damage;
  }
  if(k==='retreat')return dmg(u)>cur+30?700+dmg(u):moon(u)&&!gap(state,u,cost(u))&&cur<hp?800:-20;
  if(k==='tool')return id==='TEF/140'&&moon(u)?1350:id==='SIT/155'&&moon(u)?1000:id==='SIT/156'&&cid==='CRE/97'&&!p.vstarUsed?1400:-20;
  if(k==='stadium')return moon(p.active)&&!gap(state,p.active,'DDC')&&!state.stadium?900:200;
  if(k==='useStadium')return p.deck.length>7&&p.hand.length<7?850:-20;
  if(k==='play'){
   if(id==='PAR/170')return 1550;
   if(id==='ASR/139')return benched(p).some(v=>cardOf(v).type==='Darkness'&&gap(state,v,cost(v)))?1450:-20;
   if(id==='FST/225')return count('PAR/124')<2?1500:-20;
   if(id==='SVI/196')return count('PAR/124')<2?1400:500;
   if(id==='PAR/163')return p.hand.filter(dark).length<2?1100:-20;
   if(id==='ASR/156')return p.deck.length>4?800:-20;
   if(id==='SVI/173')return f.some(v=>v!==p.active&&v.energy.some(dark))&&moon(p.active)&&gap(state,p.active,'DDC')===1?1200:-20;
   if(['SVI/189','PAL/185'].includes(id))return p.hand.length<4&&p.deck.length>7?1100:-20;
   if(['BST/125','ASR/154'].includes(id))return benched(p).some(v=>dmg(v)>cur+30||moon(v)&&!gap(state,v,'DDC'))?900:-20;
   if(['SVI/187','PAL/172'].includes(id))return cur>=100&&hp>cur&&benched(q).some(v=>remainingHp(state,v)<=cur)?850:-20;
  }
 }
 if(pr==='entryAbility')return k==='pass'?0:100;
 if(pr==='copyAttack')return a.attack?.name==='Frenzied Gouging'? remainingHp(state,p.active)>200?500:60:a.attack?.damage??0;
 if(pr==='accelerate')return !u?-10:300*(gap(state,u,cost(u))-gap(state,{...u,energy:[...u.energy,'SVE/7']},cost(u)))+(moon(u)?180:0)+(u===p.active?50:0)-u.energy.length*25;
 if(pr==='discardEnergyTarget')return !u?-10:moon(u)?-20:100;
 if(['switch','promote','forcedSwitch'].includes(pr))return dmg(u)+(moon(u)&&!gap(state,u,'DDC')?120:0)+(cid==='PAR/121'&&!u.energy.length?60:0);
 if(pr==='gust')return 400-remainingHp(state,u)+(cardOf(u).prizeValue??1)*70;
 if(pr==='discard')return dark(id)&&p.discard.filter(dark).length<2?160:-priority(id);
 if(['searchHand','searchBench','recover','recycle','searchEnergyAttach','recoverEnergy'].includes(pr))return k==='pass'?0:priority(id);
 return null;
}

function crimsonScore(state,d,a,p,q){
 const {card:id,target:u,kind:k}=a,pr=d.prompt,f=field(p),cid=top(u);
 const isRalts=v=>['ASR/60','SIT/67'].includes(top(v)),ralts=f.filter(isRalts).length,
  kirlia=f.filter(v=>top(v)==='SIT/68').length,ex=f.some(v=>top(v)==='SVI/86'),
  arcana=f.some(v=>top(v)==='CRE/61'),charm=f.filter(v=>top(v)==='MEW/4').length,
  charmeleon=f.filter(v=>top(v)==='OBF/27').length,zard=f.filter(v=>top(v)==='OBF/125').length;
 const count=id=>p.hand.filter(x=>x===id).length,has=id=>f.some(v=>top(v)===id),
  psi='SVE/5',fire='SVE/2',reversal='PAL/192',behind=p.prizes.length>q.prizes.length,
  benchThreat=/lost-box|giratina|chien-pao|rapid-strike|palkia|mew-fusion/.test(q.deckId),
  benchOpen=benched(q).some(v=>!cardOf(v).tera)&&!field(q).some(v=>top(v)==='BRS/41'&&!historicalAbilityDisabled(state,v)),
  disabled=state.stadium?.id==='CRE/148',early=p.turns<=2,control=q.deckId==='pidgeot-control',trapped=control&&top(q.active)==='PGO/55'&&!historicalAbilityDisabled(state,q.active);
 const futureCost=v=>({'MEW/4':'RR','OBF/27':'RR','OBF/125':'RR','SVI/86':'PPC','CRE/61':'CCC','PAR/86':'PC','MEW/151':'CCC','ASR/60':'P','SIT/67':'P','SIT/68':'PC'}[top(v)]??'');
 const futureLine=v=>isRalts(v)||top(v)==='SIT/68';
 const tmChoices=()=>benched(p).filter(v=>(isRalts(v)&&p.deck.includes('SIT/68')||top(v)==='MEW/4'&&p.deck.includes('OBF/27')||top(v)==='OBF/27'&&p.deck.includes('OBF/125')||top(v)==='SIT/68'&&p.deck.some(x=>['SVI/86','CRE/61'].includes(x)))&&!hasMiniTurnEffect(v,'evolutionLock',state.turn)&&!hasMiniTurnEffect(p,'evolutionLock',state.turn));
 const priority=x=>{
  if(['ASR/60','SIT/67'].includes(x))return ralts+kirlia<(!ex?2:1)?(x==='ASR/60'?250:235):25;
  if(x==='MEW/4')return charm+charmeleon+zard<(zard?2:1)?235:charm+charmeleon+zard<2?145:20;
  if(x==='SIT/68')return ralts>count(x)?245:35;
  if(x==='SVI/86')return !ex&&(ralts+kirlia)>0?260:45;
  if(x==='CRE/61')return (ralts+kirlia)>0&&(ex||behind)?220:95;
  if(x==='OBF/27')return charm>0&&!charmeleon?210:30;
  if(x==='OBF/125')return charm+charmeleon>0&&zard<2?265:50;
  if(x==='BRS/41')return !has(x)&&benchThreat?175:10;
  if(x==='ASR/46')return !control&&!has(x)&&p.deck.length>5&&f.length<5?165:15;
  if(x==='MEW/151')return control&&!has(x)?185:!has(x)&&q.active&&cardOf(q.active).attacks.some(t=>t.damage>=180)&&(ex||p.hand.length<3)&&f.length<5?158:30;
  if(x==='PAR/86')return !control&&!has(x)&&ex&&benchOpen?180:35;
  if(x==='SVI/191')return (charm&&!zard||ralts&&!ex)&&!count(x)?245:75;
  if(x==='PAR/178')return early&&tmChoices().length>=1&&!p.active?.tool?235:10;
  if(x==='PAL/173')return has('PAR/86')?175:60;
  if(x==='FST/225')return p.turns===1&&f.length<5?260:0;
  if(x==='SVI/196'||x==='BST/129')return !ex||!zard?190:65;
  if(x==='SVI/166')return !ex||!zard?175:70;
  if(x==='PAL/185')return p.hand.length<5?220:80;
  if(x==='PAL/172')return 115;
  if(x==='PAL/171'||x==='LOR/162'||x==='SIT/167')return disabled?250:x==='PAL/171'&&ralts+charm<3?165:70;
  if(x==='PAL/188')return p.deck.filter(x=>x===fire).length<2&&p.discard.includes(fire)||p.deck.length<10?220:80;
  if(x===psi)return count(psi)<2?125:75;
  if(x===fire)return count(fire)<1?135:70;
  if(x===reversal)return behind&&arcana?220:95;
  return 30;
 };
 function hit(v,target,amount,opts={}){
  if(!v||!target||remainingHp(state,target)<=0)return 0;
  const n=damageAmount(state,v,target,amount,opts),hp=remainingHp(state,target),prizes=cardOf(target).prizeValue??1;
  return n>=hp?(prizes>=p.prizes.length?10000:500+prizes*150):n;
 }
 function copied(v,at,source,target){
  const x=top(source),i=cardOf(source).attacks.findIndex(t=>t.name===at.name);
  if(x==='PAR/124'&&i===0)return remainingHp(state,v)>200?550:target&&((cardOf(target).prizeValue??1)>=p.prizes.length)?10000:-20;
  if(x==='LOR/131'&&i===1||at.name==='Genome Hacking'||at.name==='Cross Fusion Strike')return -20;
  let n=at.damage;
  if(x==='OBF/125')n+=30*(6-q.prizes.length);
  if(x==='CRE/61')n+=30*v.energy.reduce((n,e)=>n+[...energyUnits(v,e,state)].filter(x=>x==='P'||x==='*').length,0);
  if(x==='PAR/124'&&i===1)n+=state.stadium?120:0;
  if(x==='BRS/22')n+=20*(benched(p).length+benched(q).length);
  return hit(v,target,n);
 }
 function val(v,at,i,target=q.active){
  if(!v||!target||v.asleep||v.paralyzed||miniAttackLocked(v,i,state.turn)||gap(state,v,at.cost))return 0;
  const x=top(v);
  if(x==='MEW/151')return Math.max(0,...cardOf(target).attacks.map(t=>copied(v,t,target,target)));
  if(x==='PAR/86'&&i===1)return Math.max(...field(q).map(t=>hit(v,t,2*v.damage)));
  if(x==='OBF/125')return hit(v,target,at.damage+30*(6-q.prizes.length));
  if(x==='CRE/61')return hit(v,target,at.damage+30*v.energy.reduce((n,e)=>n+[...energyUnits(v,e,state)].filter(x=>x==='P'||x==='*').length,0));
  if(x==='ASR/60'&&v===p.active&&trapped&&benched(p).some(w=>value(w)>=500))return 620;
  if(x==='MEW/4'&&i===0)return disabled?180:state.stadium?.owner===q.index?55:0;
  if(x==='OBF/27'&&remainingHp(state,v)<=20)return -10;
  if(x==='ASR/46'&&i===0)return Math.max(0,...field(q).map(t=>hit(v,t,90)));
  return hit(v,target,at.damage);
 }
 const value=(v,target=q.active)=>v?Math.max(0,...cardOf(v).attacks.map((at,i)=>val(v,at,i,target))):0;
 const cur=value(p.active);
 const escapeValue=t=>Math.max(0,...benched(p).map(v=>value(v,t)));
 const escapePlan=trapped&&!state.retreated&&p.hand.includes('PAL/172')&&!state.supporter&&benched(q).some(t=>escapeValue(t)>=500);
 const escapeCost=p.active?'C'.repeat(Math.max(0,retreatCost(p.active,state))):'';
 const canEscape=escapePlan&&gap(state,p.active,escapeCost)===0;
 const projected=(v,e,dam=0)=>({...v,energy:[...v.energy,e],damage:v.damage+dam});
 function gain(v,e,embrace=false){
  if(!v||!e||embrace&&remainingHp(state,v)<=20)return -100;
  const x=top(v),cost=futureCost(v),after=projected(v,e,embrace?20:0),before=value(v),next=value(after);
  if(escapePlan&&v===p.active&&gap(state,v,escapeCost)>gap(state,after,escapeCost))return 900;
  if(trapped&&v===p.active&&x==='ASR/60'&&e===psi&&!v.energy.length&&benched(p).some(w=>value(w)>=500))return 680;
  if(trapped&&v===p.active&&x==='SIT/68'&&gap(state,v,'PC')>gap(state,after,'PC'))return 160;
  if(!embrace&&v===p.active&&early&&!v.energy.length&&tmChoices().length&&(v.tool==='PAR/178'||p.hand.includes('PAR/178'))&&e!==reversal)return 540+(e===psi?15:0);
  if(x==='OBF/125'||x==='OBF/27'||x==='MEW/4'){
    if(e!==fire||!cost)return -30;
    const diff=gap(state,v,cost)-gap(state,after,cost);
    return diff>0?240+(trapped&&v===p.active?250:0)+(x==='OBF/125'?300:40)+(v===p.active?100:0)+Math.min(700,Math.max(0,next-before)):-30;
  }
  if(['SVI/86','CRE/61','PAR/86','MEW/151'].includes(x)){
   if(embrace&&x==='SVI/86'&&before>=500)return -20;
   const diff=gap(state,v,cost)-gap(state,after,cost);
   const increase=next-before;
   if(diff>0||increase>0)return 140+diff*110+(trapped&&v===p.active?240:0)+Math.min(800,Math.max(0,increase))+(v===p.active?180:0)+(x==='CRE/61'&&e===reversal&&behind?260:0);
   // Additional damage counters/energy matter if they move a Psychic attacker closer to a KO.
   if(embrace&&['CRE/61','PAR/86'].includes(x)&&before<500&&(v===p.active||cur<500)&&remainingHp(state,v)>20){
    const viable=field(q).some(t=>hit(after,t,x==='CRE/61'?60+30*after.energy.reduce((n,i)=>n+[...energyUnits(after,i,state)].filter(y=>y==='P'||y==='*').length,0):2*after.damage)>=500);
    if(viable||v===p.active&&next>before)return 100+(v===p.active?70:0);
   }
   return -20;
  }
  if(!embrace&&v===p.active&&v.tool==='PAR/178'&&tmChoices().length&&!v.energy.length)return 530;
  if(!embrace&&v===p.active&&early&&!v.energy.length&&p.hand.includes('PAR/178')&&tmChoices().length)return 480;
  if(!embrace&&futureLine(v)&&e===reversal&&behind&&v.energy.length===0&&arcana===false)return 30;
  return -30;
 }
 const canFetch=()=>ralts+kirlia<(!ex?2:1)||charm+charmeleon+zard<1;
 const evoNeed=x=>x==='OBF/125'?(!zard?270:100):x==='SVI/86'?(!ex?250:85):x==='CRE/61'?(!arcana&&ex?240:110):x==='SIT/68'?220:150;
 if(pr==='starter')return id==='ASR/60'?250:id==='SIT/67'?235:id==='MEW/4'?220:id==='MEW/151'?180:60;
 if(pr==='openingBench')return k==='pass'?100:priority(id);
 if(pr==='action'){
  if(k==='end')return 0;
  if(k==='attack'){
   if(id==='PAR/178')return tmChoices().length?320+tmChoices().length*180:-20;
   const v=val(p.active,a.attack,a.attackIndex);return v>=10000?20000:v>=500?3800+v:v>0?300+v:5;
  }
  if(k==='evolve'){
   if(id==='CRE/61'&&!ex&&p.hand.includes('SVI/86')&&kirlia===1)return -20;
   if(id==='SVI/86'&&ex&&kirlia===1&&!arcana&&p.hand.includes('CRE/61'))return -20;
   return 2100+evoNeed(id);
  }
  if(k==='bench')return priority(id)>=140&&f.length<6?1200+priority(id):-20;
  if(k==='attach'){
   const g=gain(u,id);
   return g>0?800+g+(id===fire&&zard===0&&cid==='MEW/4'?-100:0):-20;
  }
  if(k==='ability'){
   if(id==='SIT/68')return p.deck.length>(control?12:4)&&p.hand.length>0&&(!control||p.hand.length<=5&&cur<500)?1850:-20;
   if(id==='CRE/61')return p.deck.length>(control?8:3)&&(!control||cur<500&&p.hand.length<7)?1950:-20;
   if(id==='ASR/46')return p.deck.length>4&&(count(psi)>0||count(fire)>1&&p.deck.includes(fire))?1700:-20;
   if(id==='MEW/151')return p.deck.length>(control?8:4)&&(!control||cur<500)?1600:-20;
   if(id==='SVI/86')return f.some(v=>cardOf(v).type==='Psychic'&&gain(v,psi,true)>0)?1550:-20;
  }
  if(k==='tool'){
   if(id==='PAR/178')return u===p.active&&early&&tmChoices().length&&(u.energy.length||p.hand.some(energy)&&!state.attached)&&state.turn!==1?1480:-20;
   if(id==='PAL/173')return cid==='PAR/86'?1650:cid==='MEW/4'&&f.length===1?350:-20;
  }
  if(k==='retreat'){
   const next=value(u);
   if(next>cur+50)return 1000+Math.min(12000,next)-a.payment.length*45;
   if(early&&tmChoices().length&&u.tool==='PAR/178'&&u.energy.length&&!p.active.tool)return 1050-a.payment.length*50;
   return -20;
  }
  if(k==='stadium')return disabled||canFetch()?1460:-20;
  if(k==='useStadium')return canFetch()||f.length<4&&!has('ASR/46')?1450:-20;
  if(k==='play'){
   if(id==='SVI/191')return 2300;
   if(id==='FST/225')return 2400;
   if(id==='BST/129')return canFetch()||ralts>count('SIT/68')||charm&&!count('OBF/27')?1650:-20;
   if(id==='SVI/196'){
    const wanted=['OBF/125','SVI/86','SIT/68','OBF/27','CRE/61'].some(x=>p.deck.includes(x)&&count(x)===0&&priority(x)>=200);
    return wanted||canFetch()?1500:-20;
   }
   if(id==='SVI/166')return early||(!ex||!zard)&&!count('SVI/191')?1750:550;
   if(id==='PAL/185'&&control&&p.hand.length>p.prizes.length+2&&p.deck.length<10)return 1750;
   if(id==='PAL/185')return p.deck.length>4&&(p.hand.length<=3||q.prizes.length<=2&&q.hand.length>=5&&p.hand.length<=6)?1400:-20;
   if(id==='SIT/167')return p.deck.length>4&&(disabled||p.hand.length<=4)?disabled?2400:1370:-20;
   if(id==='LOR/162')return disabled?2450:-20;
   if(id==='PAL/188'&&control&&p.deck.length<16&&p.discard.filter(x=>basicEnergy(x)||['MEW/4','OBF/125','SVI/86','CRE/61'].includes(x)).length>=2)return 2200;
   if(id==='PAL/188')return p.discard.includes(fire)&&p.deck.filter(x=>x===fire).length<2&&charm+charmeleon>0||p.deck.length<9||!zard&&!p.deck.includes('OBF/125')&&p.discard.includes('OBF/125')?2050:-20;
   if(id==='PAL/172'){
    if(canEscape)return 3650;
    const next=Math.max(0,...benched(q).map(t=>value(p.active,t)));
    return next>cur+120&&next>=500?next>=10000?19000:3400+next:-20;
   }
  }
 }
 if(pr==='rareCandyTarget')return cid==='MEW/4'?(!zard?320:90):isRalts(u)?(!ex?310:arcana?60:200):10;
 if(pr==='rareCandy')return evoNeed(id);
 if(pr==='tmEvolutionTarget')return k==='pass'?0:tmChoices().includes(u)?cid==='MEW/4'?250:isRalts(u)?245:240:-10;
 if(pr==='searchEvolution')return k==='pass'?0:evoNeed(id);
 if(pr==='entryAbility')return k==='pass'?0:100;
 if(pr==='accelerate')return k==='pass'?0:gain(u,d.context?.energy??psi,!!d.context?.psychicEmbrace);
 if(pr==='searchEnergyAttach')return k==='pass'?1:Math.max(0,...f.map(v=>gain(v,id)));
 if(pr==='recoverEnergy')return k==='pass'?0:id===psi?150:30;
 if(pr==='discard')return id===psi&&p.discard.filter(x=>x===psi).length<5&&(ex||count(psi)>1||kirlia>0)?350:id==='FST/225'&&p.turns>1?320:id===fire?-350:-priority(id);
 if(pr==='recycle'&&control)return k==='pass'?0:id===fire?300:id===psi?200:priority(id);
 if(pr==='recycle')return k==='pass'?50:id===fire&&p.deck.filter(x=>x===fire).length<3?300:id===psi&&ex?5:priority(id);
 if(pr==='searchBench'||pr==='searchHand'||pr==='recover'||pr==='heavyBall')return k==='pass'?35:priority(id);
 if(pr==='promote'||pr==='switch'||pr==='forcedSwitch'){
  if(early&&!q.active)return 0;
  return value(u)+(cid==='OBF/125'?150:cid==='MEW/151'?40:0)+(cid==='MEW/4'&&p.hand.includes('OBF/125')?80:0)-(cid==='SIT/68'&&kirlia===1?60:0);
 }
 if(pr==='gust')return trapped&&escapeValue(u)>=500?1000+escapeValue(u):value(p.active,u);
 if(pr==='snipe')return hit(p.active,u,d.context?.copyDamage??2*p.active.damage);
 if(pr==='copyAttack')return copied(p.active,a.attack,q.active,q.active);
 if(pr==='discardAttached')return id===psi?100:id===fire?-100:0;
 return null;
}

function psychicScore(state,d,a,p,q){
 const id=a.card,u=a.target,cid=top(u),k=a.kind,pr=d.prompt,f=field(p),psy=x=>x==='SVE/5';
 const ralts=f.filter(v=>top(v)==='ASR/60').length,kirlia=f.filter(v=>['SIT/68','CRE/60'].includes(top(v))).length,hasEx=f.some(v=>top(v)==='SVI/86'),hasG=f.some(v=>top(v)==='CRE/61');
 const prio=id=>id==='ASR/60'?(ralts+kirlia<3?190:35):id==='SIT/68'?(ralts?200:50):id==='CRE/60'?(ralts&&kirlia<2?170:45):id==='SVI/86'?(kirlia&&!hasEx?220:60):id==='CRE/61'?(kirlia&&!hasG?190:55):id==='CEL/16'?(f.some(v=>top(v)===id)?30:130):id==='PAR/86'?(hasEx?145:45):id==='ASR/46'?(f.some(v=>top(v)===id)?20:140):id==='SVI/191'?(ralts&&!hasEx?195:50):id==='SVI/196'||id==='BST/129'||id==='CRE/140'?145:id==='SVE/5'?(p.hand.filter(psy).length<2?130:60):id==='PAL/192'?120:45;
 const cost=v=>['SVI/86','LOR/74'].includes(top(v))?'PPC':['CRE/61','CEL/16'].includes(top(v))?'CCC':top(v)==='PAR/86'?'PC':cardOf(v).attacks[0]?.cost??'C';
 const raw=(v,at)=>['CRE/61','CEL/16'].includes(top(v))?60+30*v.energy.reduce((n,e)=>n+(e==='PAL/192'&&p.prizes.length>q.prizes.length?3:Number(psy(e))),0):at.name==='Roaring Scream'?v.damage*2:at.name==='Moonglow Reverse'?f.reduce((n,x)=>n+Math.min(20,x.damage),0):at.damage;
 const dmg=v=>!v||!q.active||v.asleep||v.paralyzed?0:Math.max(0,...cardOf(v).attacks.map((at,i)=>gap(state,v,at.cost)||miniAttackLocked(v,i,state.turn)?0:damageAmount(state,v,q.active,raw(v,at))));
 const cur=dmg(p.active),hp=q.active?remainingHp(state,q.active):0;
 const benefit=v=>{
  if(!v||cardOf(v).type!=='Psychic'||remainingHp(state,v)<=20)return -100;
  const before=gap(state,v,cost(v)),after=gap(state,{...v,energy:[...v.energy,'SVE/5']},cost(v));
  if(['SVI/86','CRE/61','CEL/16','PAR/86','LOR/74'].includes(top(v))){
   if(before>after)return 250+(v===p.active?120:0);
   if(['CRE/61','CEL/16','PAR/86'].includes(top(v))&&v===p.active&&cur<hp)return 180;
  }
  return -20;
 };
 if(pr==='starter')return id==='ASR/60'?240:id==='CEL/16'?220:id==='LOR/74'?110:60;
 if(pr==='openingBench')return k==='pass'?60:prio(id);
 if(pr==='action'){
  if(k==='end')return 0;
  if(k==='ability'){
   if(id==='SIT/68'||id==='CRE/61')return p.deck.length>3?1700:-20;
   if(id==='SVI/86')return f.some(v=>benefit(v)>0)?1500:-20;
   if(id==='ASR/46')return p.deck.length>3&&p.hand.some(psy)?1350:-20;
   if(id==='CEL/16')return p.deck.length>4&&cur<60&&!hasEx?100:-20;
  }
  if(k==='evolve')return id==='SVI/86'?2100:id==='CRE/61'?1900:1800;
  if(k==='bench')return prio(id)>100?1100+prio(id):-20;
  if(k==='attach'){const gain=gap(state,u,cost(u))-gap(state,{...u,energy:[...u.energy,id]},cost(u));return gain>0?750+100*gain+(u===p.active?90:0)+(cid==='CRE/61'||cid==='CEL/16'?50:0):-20;}
  if(k==='attack'){
   if(a.attack.name==='Mirage Step'&&kirlia<3)return 650;
   const damage=damageAmount(state,p.active,q.active,raw(p.active,a.attack));
   return damage>=hp?10000:damage>0?200+damage:20;
  }
  if(k==='retreat')return dmg(u)>cur+40?650+dmg(u):-20;
  if(k==='stadium')return state.stadium?.id==='CRE/148'||id==='PAL/171'&&ralts+kirlia<3?1000:150;
  if(k==='useStadium')return ralts+kirlia<3?1200:-20;
  if(k==='play'){
   if(id==='SVI/191')return 2000;
   if(['SVI/181','BST/129','CRE/140'].includes(id))return ralts+kirlia<3?1500:700;
   if(id==='SVI/196')return !hasEx||!hasG?1450:450;
   if(id==='SIT/167'||id==='CRE/130')return p.deck.length>5&&(state.stadium?.id==='CRE/148'||p.hand.length<5||benched(q).length>3)?1050:-20;
   if(id==='PAL/185')return p.hand.length<4&&p.deck.length>5?1100:-20;
   if(id==='PAL/188')return p.deck.length<10||p.discard.filter(psy).length>=5&&!hasEx?1000:-20;
   if(['PAL/172','PAR/160'].includes(id))return cur>=110&&hp>cur&&benched(q).some(v=>remainingHp(state,v)<=cur)?900:-20;
   if(id==='PAR/171')return f.some(v=>cardOf(v).prizeValue===2&&v.damage>=150&&v!==p.active)?800:-20;
  }
 }
 if(pr==='accelerate')return !u?-10:benefit(u)+(u===p.active?25:0);
 if(['switch','promote','forcedSwitch'].includes(pr))return dmg(u)+(cid==='CRE/60'&&kirlia<2?90:0);
 if(pr==='gust'||pr==='snipe'||pr==='spreadCounter')return 500-remainingHp(state,u)+(cardOf(u).prizeValue??1)*80;
 if(pr==='returnUnit')return k==='pass'?0:u?u.damage:-10;
 if(pr==='discard')return psy(id)&&p.discard.filter(psy).length<5?160:-prio(id);
 if(['searchHand','searchBench','recover','recycle','searchEnergyAttach','recoverEnergy'].includes(pr))return k==='pass'?0:prio(id);
 return null;
}

// Compute the full hypergeometric distribution from own deck composition, not card order.
function kyogreValue(state,p,q,u){
 const targets=benched(q).filter(v=>remainingHp(state,v)>0);
 if(!targets.length||!p.deck.length)return -20;
 const choose=(n,k)=>{if(k<0||k>n)return 0;let c=1;for(let i=1;i<=k;i++)c=c*(n-i+1)/i;return c;};
 const n=p.deck.length,k=p.deck.filter(energy).length,d=Math.min(5,n),den=choose(n,d);
 let win=0,expected=0,chip=0;
 for(let e=0;e<=d;e++){
  const prob=choose(k,e)*choose(n-k,d-e)/den;
  const prizes=targets.filter(v=>damageAmount(state,u,v,50*e)>=remainingHp(state,v)).map(v=>cardOf(v).prizeValue??1).sort((a,b)=>b-a).slice(0,2).reduce((a,b)=>a+b,0);
  if(prizes>=p.prizes.length)win+=prob;
  expected+=prizes*prob;chip+=prob*targets.map(v=>Math.min(remainingHp(state,v),damageAmount(state,u,v,50*e))).sort((a,b)=>b-a).slice(0,2).reduce((a,b)=>a+b,0);
 }
 if(win>=.999)return 10000;
 if(n<=5)return win>=.55?win*3500:-20;
 return win*2500+expected*250+chip*.6-100;
}

function setupDeckScore(state,d,a,p,q){
 const f=field(p),id=a.card,u=a.target,cid=top(u),pr=d.prompt,k=a.kind;
 const lugia=p.deckId==='lugia-colorless',arceus=p.deckId==='arceus-armarouge',valiant=!lugia&&!arceus;
 const count=x=>f.filter(v=>top(v)===x).length, archeops=p.discard.filter(x=>x==='SIT/147').length;
 const core=lugia?'SIT/138':arceus?'BRS/122':'BRS/22',evo=lugia?'SIT/139':'BRS/123';
 const cost=v=>({'SIT/138':'CCCC','SIT/139':'CCCC','SIT/147':'CCC','PAR/70':'LCCC','BRS/13':'GC','BRS/122':'CCC','BRS/123':'CCC','ASR/27':'RCC','LOR/27':'RRC','SVI/41':'RRC','FST/41':'RRC','BRS/22':'RC','CRZ/20':'RCCCC','LOR/118':'CCCC','PAR/89':'PPC','BRS/21':'R'}[top(v)]??cardOf(v).attacks[0]?.cost??'C');
 const isCore=v=>[core,evo].includes(top(v));
 const usable=v=>v&&q.active&&!v.asleep&&!v.paralyzed;
 const damage=(v,at,i,target=q.active)=>{
  if(!usable(v)||!target||miniAttackLocked(v,i,state.turn)||gap(state,v,at.cost))return -20;
  const x=top(v),hp=remainingHp(state,target);
  const board=target===q.active?state:{...state,players:state.players.map(pl=>pl===q?{...q,active:target,bench:benched(q).map(b=>b===target?q.active:b)}:pl)};
  if(x==='SIT/138'&&i===0)return !p.vstarUsed&&archeops<2&&p.hand.includes('SIT/147')?225:p.hand.length<4?75:5;
  if(x==='BRS/122'&&i===0)return f.some(z=>isCore(z)&&gap(state,z,'CCC'))?160:40;
  let raw=at.damage;
  if(x==='PAR/70'&&i===1&&damageAmount(state,v,q.active,raw)>=hp)return (cardOf(q.active).prizeValue??1)+1>=p.prizes.length?10000:900;
  if(x==='BRS/22')raw+=20*(benched(p).length+benched(q).length);
  if(valiant&&x==='BRS/21'&&v.damage>0)raw+=70;
  if(x==='BRS/13'&&i===1)raw+=40*(6-q.prizes.length);
  if(x==='ASR/27')raw=7*v.damage;
  if(x==='LOR/27'&&i===1)raw+=benched(q).length?60:0;
  let actual=damageAmount(board,v,target,raw,valiant&&x==='BRS/21'?{ignoreWeakness:true}:{});
  if(actual>=hp)return (cardOf(target).prizeValue??1)>=p.prizes.length?10000:500+(cardOf(target).prizeValue??1)*150;
  return actual+(x==='BRS/123'&&p.deck.some(basicEnergy)?80:0);
 };
 const powerAgainst=(v,target)=>v?Math.max(0,...cardOf(v).attacks.map((at,i)=>damage(v,at,i,target))):0;
 const power=v=>powerAgainst(v,q.active);
 const priority=x=>{
   if(x===core)return count(core)+count(evo)<2?200:50;
   if(x===evo&&!valiant)return count(core)&&!p.hand.includes(evo)?200:130;
   if(x==='SIT/147')return !p.vstarUsed&&archeops<2?165:20;
   if(x==='PAR/89')return valiant&&count(x)<3?180:35;
   if(x==='SVI/40')return count(x)+count('SVI/41')<1?155:20;
   if(x==='SVI/41')return count('SVI/40')?170:30;
   if(['BRS/121','CRZ/111'].includes(x))return count(x)?20:valiant&&x==='BRS/121'&&count('CRZ/111')&&!p.hand.includes(x)?200:120;
   if(valiant&&x==='PAL/169')return p.turns<=1&&!count(x)&&p.hand.length<5?155:20;
   if(['ASR/27','LOR/27','PAR/70','CRZ/20','BRS/13','LOR/118','BRS/21'].includes(x))return count(x)?20:105;
   if(x==='BRS/40')return p.hand.length<4?100:35;
   if(x==='PR-SW/167')return archeops<2&&!p.vstarUsed?190:10;
   if(['BRS/151','PAL/191'].includes(x))return 160;
   if(energy(x))return p.hand.filter(energy).length<2?120:55;
   if(['SVI/196','SVI/181','SIT/153','FST/225','PAL/183'].includes(x))return 125;
   return 50;
 };
 const gain=(v,e)=>gap(state,v,cost(v))-gap(state,{...v,energy:[...v.energy,e]},cost(v));
 const cur=power(p.active),potential=v=>isCore(v)?90:valiant&&top(v)==='PAR/89'?0:35;
 const tachyonReady=v=>top(v)==='PAR/89'&&v.tachyonTurn!==state.turn&&!historicalAbilityDisabled(state,v);
 const switchCards=p.hand.filter(x=>['SVI/194','ASR/154','BST/125'].includes(x)).length;
 const exit=v=>retreatCost(v,state)===0&&!state.retreated||(!v.asleep&&!v.paralyzed&&switchCards>0);
 const fresh=benched(p).filter(tachyonReady).length;
 const freeMove=p.active&&!p.active.asleep&&!p.active.paralyzed&&!state.retreated&&!hasMiniTurnEffect(p.active,'retreatLock',state.turn)&&retreatPayments(p.active,state).length?1:0;
 const jetMove=!state.attached&&p.hand.includes('PAL/190')?1:0;
 const moves=switchCards+freeMove+jetMove;
 const chipWin=valiant&&field(q).some(v=>remainingHp(state,v)<=20*Math.min(fresh,moves)&&(cardOf(v).prizeValue??1)>=p.prizes.length);
 const canCycle=v=>tachyonReady(v)&&(exit(v)||chipWin||(cur<100&&!f.some(w=>power(w)>=100)));
 const devolved=valiant?field(q).filter(v=>v.stack.length>1&&v.damage>=cardOf({...v,stack:v.stack.slice(0,-1)}).hp&&!hasMiniTurnEffect(v,'attackProtection',state.turn)&&!v.energy.includes('TEF/161')):[];
 const devolutionPrizes=devolved.reduce((n,v)=>n+(cardOf({...v,stack:v.stack.slice(0,-1)}).prizeValue??1),0);
 const devoScore=devolutionPrizes>=p.prizes.length||devolved.length===field(q).length?10000:devolutionPrizes?900+devolutionPrizes*220:0;

 if(pr==='starter')return id===core?500:id==='PAR/89'?170:100;
 if(pr==='openingBench')return k==='pass'?90:priority(id);
 if(pr==='action'){
  if(k==='end')return 0;
  if(k==='evolve')return 1400;
  if(k==='bench')return priority(id)>90?750+priority(id):-20;
  if(k==='ability'){
   if(id==='SIT/139')return archeops>=2||archeops===1&&(p.turns>=3||p.deck.length<10)?1700:-20;
   if(id==='SIT/147')return f.some(v=>gap(state,v,cost(v))>0&&['SIT/139','SIT/138','PAR/70','BRS/13','SIT/147','CRZ/20'].includes(top(v)))?1350:-20;
   if(id==='SIT/156')return lugia&&!p.vstarUsed?-20:arceus&&!p.vstarUsed&&count('BRS/123')? -20:1300;
   if(id==='BRS/123')return 1500;
   if(id==='SVI/41')return gap(state,p.active,cost(p.active))&&benched(p).some(v=>v.energy.some(e=>e==='SVE/2'))?1100:-20;
   if(['BRS/22','BRS/121','MEW/151'].includes(id))return p.deck.length>3?950:-20;
   if(valiant&&id==='PAL/169')return p.turns===1&&p.deck.length>6&&p.hand.length<=3?1550:-20;
  }
  if(k==='attach'){
   if(valiant&&id==='PAL/190'&&u!==p.active&&canCycle(u)&&cur<500)return 1150;
   if(valiant&&cid==='PAR/89')return id==='PAL/190'&&u!==p.active&&chipWin&&tachyonReady(u)?5000:-20;
   if(valiant&&id==='PAL/190'&&u!==p.active&&cur>0&&power({...u,energy:[...u.energy,id]})<cur+20)return -20;
   const improvement=gain(u,id);
   if(improvement<=0)return -20;
   return 690+improvement*110+potential(u)+(u===p.active?80:0);
  }
  if(k==='attack')return valiant&&id==='PAR/177'?100+devoScore:150+damage(p.active,a.attack,a.attackIndex);
  if(k==='retreat'){
   if(valiant&&canCycle(u)&&cur<10000&&(chipWin||cur<500&&(a.payment.length===0||cur<100)))return chipWin?5000:1080-a.payment.length*100;
   return power(u)>cur+30?450+power(u)-a.payment.length*45:-20;
  }
  if(k==='tool')return id==='TEF/149'&&top(u)==='PAR/89'?1250:valiant&&id==='PAR/177'&&u===p.active&&devoScore>0&&!gap(state,u,'C')?1800:id==='SIT/156'&&!p.vstarUsed&&!lugia?1200:-20;
  if(k==='stadium')return id==='BRS/144'||id==='SVI/178'?850:state.stadium?.id==='CRE/148'?1100:-20;
  if(k==='useStadium')return id==='SVI/178'?1050:benched(p).some(v=>cardOf(v).type==='Fire'&&(valiant?gain(v,'SVE/2')>0&&remainingHp(state,v)>20:gap(state,v,cost(v))>0))?1000:-20;
  if(k==='play'){
   if(id==='PR-SW/167')return archeops<2&&!p.vstarUsed?1600:-20;
   if(id==='SVI/196')return lugia&&!p.vstarUsed&&p.hand.includes('SIT/147')&&archeops<2?1500:count(core)<1||(!valiant&&count(core)&&!p.hand.includes(evo)&&!count(evo))?1300:500;
   if(['SVI/181','FST/225','SIT/153','PAL/183'].includes(id))return f.length<4||!count(core)?1250:650;
   if(['SVI/189','PAL/185'].includes(id))return lugia&&archeops<2&&p.hand.includes('SIT/147')?1400:p.hand.length<4&&p.deck.length>7?1100:-20;
   if(id==='PAR/163')return p.hand.filter(energy).length<2?1050:-20;
   if(['SVI/194','BST/125','ASR/154'].includes(id))return valiant&&benched(p).some(v=>tachyonReady(v)&&(chipWin||retreatCost(v,state)===0&&!state.retreated||switchCards>=2))&&(cur<500||chipWin&&cur<10000)?(chipWin?5000:1180):Math.max(0,...benched(p).map(power))>cur+40?1000:-20;
   if(id==='PAL/172')return valiant?benched(q).some(z=>powerAgainst(p.active,z)>=650&&powerAgainst(p.active,z)>cur+100)?1750:-20:cur>=500?-20:cur>100&&benched(q).some(z=>remainingHp(state,z)<=cur)?1000:-20;
   if(id==='CRE/145')return p.discard.filter(basicEnergy).length>=2?900:-20;
  }
 }
 if(pr==='gust'&&valiant)return powerAgainst(p.active,u);
 if(pr==='summon')return k==='pass'?-10:id==='SIT/147'?1000:-20;
 if(pr==='discard'&&d.source==='PR-SW/167')return k==='pass'?0:id==='SIT/147'&&archeops<2?1000:-20;
 if(pr==='discard')return lugia&&id==='SIT/147'&&!p.vstarUsed&&archeops<2?1000:!lugia&&id==='SVE/2'&&!p.discard.includes(id)?150:-priority(id);
 if(['searchHand','searchBench','recover'].includes(pr))return k==='pass'?0:priority(id);
 if(pr==='searchEnergyAttach'){
  if(k==='pass')return 10;
  if(d.context?.target)return gain(d.context.target,id)*200+(id==='LOR/171'?60:0)+(id==='SIT/169'?20:0);
  return 100;
 }
 if(pr==='accelerate'){
  if(k==='pass'||!u)return 0;
  if(valiant&&d.source==='BRS/144')return remainingHp(state,u)<=20?-1000:gain(u,'SVE/2')*300+potential(u)+(top(u)==='BRS/21'&&!u.damage?80:0)+Math.min(500,Math.max(0,power({...u,energy:[...u.energy,'SVE/2'],damage:u.damage+20})-power(u)));
  if(d.context?.energy)return gain(u,d.context.energy)*250+potential(u)+(u===p.active?70:0);
  return gap(state,u,cost(u))*200+potential(u)+(u===p.active?150:0);
 }
 if(pr==='transferSource')return u.energy.length*50+(isCore(u)?-100:0);
 if(['switch','promote','forcedSwitch'].includes(pr))return valiant&&canCycle(u)&&(cur<500||chipWin&&cur<10000)?(chipWin?5000:900):power(u)+potential(u);
 if(pr==='tachyon'){
  if(k==='pass'||!u)return -10;
  const hp=remainingHp(state,u),prizes=cardOf(u).prizeValue??1;
  if(hp<=20)return prizes>=p.prizes.length?10000:1000+prizes*100;
  const readyEntei=f.find(v=>top(v)==='BRS/22'&&!gap(state,v,'RC'));
  const rondo=readyEntei&&u===q.active?damageAmount(state,readyEntei,u,20+20*(benched(p).length+benched(q).length)):0;
  // Reserve one move back into an attacker; the current entry also places two counters.
  const extra=Math.min(fresh,Math.max(0,moves-(readyEntei?1:0)));
  if(prizes>=p.prizes.length&&hp<=20*(1+Math.min(fresh,moves)))return 9500;
  if(rondo<hp&&rondo+20*(1+extra)>=hp)return 800+prizes*100;
  // Damage counters persist after devolution. Plan the final entry before returning to a TM attacker.
  const tm=f.find(v=>(v.tool==='PAR/177'||p.hand.includes('PAR/177')&&!v.tool)&&!missingEnergy(v,'C',state,true)&&!v.asleep&&!v.paralyzed);
  if(tm&&state.turn>1&&state.stadium?.id!=='TWM/153'&&(tm===p.active||moves>0)&&u.stack.length>1&&!u.energy.includes('TEF/161')&&!hasMiniTurnEffect(u,'attackProtection',state.turn)){
   const previous=cardOf({...u,stack:u.stack.slice(0,-1)}),need=previous.hp-u.damage;
   if(need>0&&need<=20*(1+Math.min(fresh,Math.max(0,moves-(tm===p.active?0:1)))))return (previous.prizeValue??1)>=p.prizes.length?9200:900+(previous.prizeValue??1)*100;
  }
  return 500-hp+prizes*20;
 }
 if(pr==='selfDamage')return remainingHp(state,u)>60?200+(u!==p.active?100:0):-200;
 if(pr==='entryAbility')return k==='pass'?0:100;
 return null;
}

function waterMetalScore(state,d,a,p,q){
 const id=a.card,u=a.target,cid=top(u),k=a.kind,pr=d.prompt,f=field(p),gold=p.deckId==='gholdengo';
 const isGold=v=>['PAR/87','PAR/88','PAR/139'].includes(top(v));
 const isPalkia=v=>['ASR/39','ASR/40'].includes(top(v));
 const isIce=v=>['CRE/45','CRE/46'].includes(top(v));
 const nGold=f.filter(isGold).length,nPalkia=f.filter(isPalkia).length,nIce=f.filter(isIce).length;
 const handEnergy=p.hand.filter(basicEnergy).length,discardEnergy=p.discard.filter(basicEnergy).length;
 const waterDiscard=p.discard.filter(x=>x==='SVE/3').length;
 const cost=v=>({'PAR/87':'C','PAR/88':'C','PAR/139':'M','ASR/39':'WWC','ASR/40':'WW','CRE/45':'WWC','CRE/46':'WW','EVS/31':'WC','SIT/36':'WW','ASR/46':'WWC','PAL/61':'WW'}[top(v)]??'CCC');
 const priority=x=>{
  if(['PAR/87','PAR/88'].includes(x))return gold&&nGold<3?230:25;
  if(x==='PAR/139')return f.some(v=>isGold(v)&&top(v)!==x)?245:45;
  if(x==='ASR/39')return nPalkia<(gold?1:3)?(gold?140:250):25;
  if(x==='ASR/40')return f.some(v=>top(v)==='ASR/39')?240:45;
  if(x==='CRE/45')return !gold&&!nIce?170:20;
  if(x==='CRE/46')return f.some(v=>top(v)==='CRE/45')?215:40;
  if(x==='ASR/46')return f.some(v=>top(v)===x)?10:140;
  if(x==='EVS/31'||x==='PAL/61')return f.some(v=>top(v)===x)?10:125;
  if(x==='SVE/8')return gold&&!f.some(v=>isGold(v)&&v.energy.includes(x))?220:125;
  if(x==='SVE/3')return handEnergy<3?155:80;
  if(x==='PAL/189'||x==='SVI/171')return gold&&discardEnergy>=2?180:60;
  if(x==='CRE/146')return waterDiscard?180:55;
  if(x==='ASR/147')return 180;
  if(x==='FST/225')return p.turns<=1?200:0;
  if(x==='PAR/163')return handEnergy<3?170:70;
  return 45;
 };
 const hp=q.active?remainingHp(state,q.active):0;
 function attackValue(v,i,atk,target=q.active,board=state){
  if(!v||!target||v.asleep||v.paralyzed||miniAttackLocked(v,i,state.turn)||gap(state,v,atk.cost))return -1;
  let raw=atk.damage,bonus=0;const x=top(v);
  if(x==='PAR/139')raw=handEnergy*50;
  if(x==='ASR/40'||x==='EVS/31')raw+=20*(benched(p).length+benched(q).length);
  if(x==='CRE/46')raw+=i===0?30*benched(q).length:120*Math.min(2,v.energy.length);
  if(x==='PAR/88')raw=20;
  if(x==='PAR/87'&&i===0)bonus=nGold<3?80:1;
  if(x==='ASR/39'&&i===0)bonus=20;
  if(x==='SIT/36'&&i===1)bonus=20;
  if(x==='ASR/46')raw=90;
  if(x==='PAL/61')raw=60*f.reduce((n,t)=>n+t.energy.filter(e=>e==='SVE/3').length,0);
  const dmg=damageAmount(board,v,target,raw);
  return dmg>=remainingHp(board,target)?((cardOf(target).prizeValue??1)>=p.prizes.length?10000:1000+(cardOf(target).prizeValue??1)*100):Math.max(0,dmg+bonus-(x==='CRE/46'&&i===1?50:0));
 }
 const power=v=>v?Math.max(0,...cardOf(v).attacks.map((atk,i)=>attackValue(v,i,atk))):0;
 const current=power(p.active);
 if(pr==='starter')return gold?(id==='PAR/87'?400:id==='PAR/88'?350:id==='ASR/39'?220:priority(id)):id==='ASR/39'?400:id==='EVS/31'?300:id==='CRE/45'?250:priority(id);
 if(pr==='openingBench')return k==='pass'?50:priority(id);
 if(pr==='action'){
  if(k==='end')return 0;
  if(k==='ability'){
   if(id==='PAR/139'||id==='EVS/31')return p.deck.length>2&&(!gold||p.deck.length>8||current<1000&&handEnergy<Math.min(6,Math.ceil(hp/50)))?1800:-10;
   if(id==='ASR/40')return waterDiscard>=2&&f.some(v=>cardOf(v).type==='Water'&&gap(state,v,cost(v)))?1700:-20;
   if(id==='ASR/46')return p.deck.length>4&&handEnergy>1&&(!gold||current<1000&&p.hand.length<7)?1250:-20;
   if(id==='PAL/61')return handEnergy<6?1600:-10;
  }
  if(k==='bench')return priority(id)>60?1100+priority(id):-20;
  if(k==='evolve')return 1900;
  if(k==='attach'){
   const gain=gap(state,u,cost(u))-gap(state,{...u,energy:[...u.energy,id]},cost(u));
   return gain>0?850+gain*100+(u===p.active?150:0)+(gold&&isGold(u)&&id==='SVE/8'?180:0):-20;
  }
  if(k==='attack')return 100+attackValue(p.active,a.attackIndex,a.attack);
  if(k==='retreat')return power(u)>current+40?550+Math.min(700,power(u)): -20;
  if(k==='stadium')return id==='PGO/68'?600:state.stadium?.id==='CRE/148'?1200:100;
  if(k==='useStadium')return p.deck.length>7&&p.hand.length<9?800:-10;
  if(k==='play'){
   if(['FST/225','SVI/181'].includes(id))return f.length<4?1500:-20;
   if(id==='SVI/196')return f.some(v=>((isGold(v)&&top(v)!=='PAR/139')||(top(v)==='ASR/39')||top(v)==='CRE/45')&&!p.hand.some(c=>c===({ 'PAR/87':'PAR/139','PAR/88':'PAR/139','ASR/39':'ASR/40','CRE/45':'CRE/46'}[top(v)])))?1600: f.length<3?1200:-20;
   if(id==='ASR/147')return p.hand.length<8?1550:650;
   if(id==='CRE/146')return f.some(v=>cardOf(v).type==='Water'&&gap(state,v,cost(v)))?1650:700;
   if(['PAL/189','SVI/171'].includes(id))return discardEnergy>=2&&(gold?handEnergy<6:handEnergy<2)?1550:-20;
   if(['PAR/163','OBF/189'].includes(id))return handEnergy<(gold?6:2)?1400:-20;
   if(id==='PAL/188')return p.deck.length<10||discardEnergy>=5?900:-20;
   if(['SIT/167','CRE/130','ASR/150'].includes(id))return p.deck.length>4&&p.hand.length<6?1100:-20;
   if(['BST/125','SVI/194'].includes(id))return Math.max(0,...benched(p).map(power))>current+40?1000:-20;
   if(id==='FST/230')return current>=120&&benched(q).some(v=>remainingHp(state,v)<=current)&&current<hp?900:-20;
   if(id==='ASR/136'){
    if(top(q.active)!=='PAL/97'||historicalAbilityDisabled(state,q.active)||current>=1000||!p.active)return -20;
    const target={...q.active,cologneTurn:state.turn};
    const board={...state,players:state.players.map(pl=>pl===q?{...q,active:target}:pl)};
    return cardOf(p.active).attacks.some((at,i)=>attackValue(p.active,i,at,target,board)>=1000)?1850:-20;
   }
  }
 }
 if(pr==='discard'&&d.context?.rain||pr==='discardAttached'&&d.context?.maxLance){
  const {count,attacker,target}=d.context,rain=d.context.rain;
  const sufficient=damageAmount(state,attacker,target,rain?count*50:10+120*count)>=remainingHp(state,target);
  return k==='pass'?(sufficient?2000:count===0?-20:rain&&handEnergy===1&&count>=2?300:-20):sufficient?-20:100+(rain&&id==='SVE/3'?10:0);
 }
 if(pr==='accelerate'){
  if(k==='pass')return 25;
  if(!u)return null;
  const gain=gap(state,u,cost(u))-gap(state,{...u,energy:[...u.energy,'SVE/3']},cost(u));
  return gain>0?200+gain*100+(u===p.active?80:0):0;
 }
 if(['switch','promote','forcedSwitch'].includes(pr))return power(u)+priority(cid);
 if(pr==='discard')return -priority(id);
 if(['searchHand','searchBench','recover','searchEnergyAttach','recycle','recoverEnergy'].includes(pr))return k==='pass'?0:priority(id);
 return null;
}

function banetteScore(state,d,a,p,q){
 const id=a.card,u=a.target,cid=top(u),k=a.kind,pr=d.prompt,f=field(p);
 const sh=f.filter(v=>['SVI/87','SVI/88','LOR/73'].includes(top(v))).length,ralts=f.filter(v=>['SIT/67','SIT/68','SVI/86'].includes(top(v))).length;
 const needEnergy=()=>!state.attached&&!p.hand.includes('SVE/5')&&f.some(v=>['SVI/87','SVI/88'].includes(top(v))&&!v.energy.some(e=>energyUnits(v,e,state).includes('P')));
 const prio=x=>x==='SVI/87'?sh<3?230:30:x==='SVI/88'?f.some(v=>top(v)==='SVI/87')?250:45:x==='LOR/73'?sh>=2?130:25:x==='SIT/67'?ralts<2?200:25:x==='SIT/68'?f.some(v=>top(v)==='SIT/67')?225:55:x==='SVI/86'?f.some(v=>top(v)==='SIT/68')?210:65:x==='SIT/59'?f.some(v=>top(v)===x)?10:140:x==='SVE/5'?needEnergy()?320:p.hand.includes(x)?60:180:x==='FST/225'?p.turns<=1?190:0:x==='PAL/185'?130:x==='MEW/151'?f.some(v=>top(v)===x)?20:p.hand.length<=3?165:50:x==='ASR/156'?110:45;
 const cost=v=>({'SVI/87':'P','SVI/88':q.hand.length>=4?'PC':'P','LOR/73':'PP','SIT/67':'P','SIT/59':'PC','SVI/86':'PPC','FST/128':'P'}[top(v)]??'CCC');
 const hp=q.active?remainingHp(state,q.active):0;
 function value(v,i,atk,target=q.active){
  if(!v||!target||v.asleep||v.paralyzed||gap(state,v,atk.cost)||miniAttackLocked(v,i,state.turn))return -1;
  const x=top(v);let damage=atk.damage,lock=0;
  if(x==='SVI/88'){if(i===0)lock=100+Math.min(70,q.hand.length*10);else damage=60*Math.floor(q.hand.length*.5);}
  if(x==='SVI/87'||x==='SIT/67'||x==='FST/128')lock=45;
  if(x==='SIT/59')damage=20*q.hand.length;
  const board=target===q.active?state:{...state,players:state.players.map(pl=>pl===q?{...q,active:target,bench:benched(q).map(w=>w===target?q.active:w)}:pl)};
  const n=damageAmount(board,v,target,damage);
  return n>=remainingHp(state,target)?((cardOf(target).prizeValue??1)>=p.prizes.length?10000:x==='SVI/88'&&i===1?900:1500):n+lock;
 }
 const powerAgainst=(v,target)=>v?Math.max(0,...cardOf(v).attacks.map((atk,i)=>value(v,i,atk,target))):0;
 const power=v=>powerAgainst(v,q.active);
 const current=power(p.active);
 const gain=v=>!v?0:gap(state,v,cost(v))-gap(state,{...v,energy:[...v.energy,'SVE/5']},cost(v));
 if(pr==='starter')return id==='SVI/87'?500:id==='SIT/67'?250:prio(id);
 if(pr==='openingBench')return k==='pass'?55:prio(id);
 if(pr==='action'){
  if(k==='end')return 0;
  if(k==='ability'){
   if(id==='SIT/68')return p.deck.length>3&&(p.deck.length>8||current<100||needEnergy())?1800:-20;
   if(id==='MEW/151')return p.deck.length>3-p.hand.length?1650:-20;
   if(id==='SVI/86')return f.some(v=>remainingHp(state,v)>20&&gain(v)>0&&['SVI/87','SVI/88','SVI/86','SIT/59','SIT/67'].includes(top(v)))?1600:-20;
   if(id==='LOR/73')return !state.supporter&&u!==p.active&&f.some(v=>top(v)==='SVI/88')?1300:-20;
   if(id==='SIT/59')return field(q).some(v=>v.damage>=10&&field(q).some(w=>w!==v&&remainingHp(state,w)<=Math.min(20,v.damage)))?1700:-20;
  }
  if(k==='evolve')return id==='LOR/73'&&sh<2? -20:2000+(id==='SVI/88'?100:0);
  if(k==='bench')return prio(id)>100?1100+prio(id):-20;
  if(k==='attach')return gap(state,u,cost(u))>gap(state,{...u,energy:[...u.energy,id]},cost(u))?850+(u===p.active?200:0)+(cid==='SVI/88'||cid==='SVI/87'?350:0):cid==='SVI/88'&&u===p.active&&u.energy.length===1?1200:-20;
  if(k==='attack')return 100+value(p.active,a.attackIndex,a.attack);
  if(k==='retreat')return power(u)>current+50?600+Math.min(700,power(u)):-20;
  if(k==='stadium')return 400;
  if(k==='play'){
   if(id==='PAL/185'&&p.deck.length<=2&&p.deck.length+p.hand.length-1>p.prizes.length)return 3500;
   if(id==='PAL/188'&&p.deck.length<=2)return 3400;
   if(['FST/225','CRE/140','BST/129','SVI/196'].includes(id)&&p.deck.length<=1)return -20;
   if(['PAL/172','PAR/160'].includes(id))return benched(q).some(w=>powerAgainst(p.active,w)>=900&&powerAgainst(p.active,w)>current+100)?1850:-20;
   if(['FST/225','CRE/140','BST/129'].includes(id))return sh<2||ralts<2?1500:400;
   if(id==='SVI/196')return f.some(v=>top(v)==='SVI/87'&&!p.hand.includes('SVI/88')||top(v)==='SIT/68'&&!p.hand.includes('SVI/86')||top(v)==='SIT/67'&&!p.hand.includes('SIT/68'))||f.length<2?1450:-20;
   if(id==='ASR/156')return p.deck.length>2&&(p.deck.length>8||needEnergy()&&current<100)?1400:-20;
   if(id==='SVI/189')return p.deck.length>7&&(p.hand.length<5||needEnergy()&&current<100)?1300:-20;
   if(id==='PAL/185')return p.deck.length+p.hand.length-1>p.prizes.length&&(p.deck.length<=5?p.hand.length-1>p.prizes.length:p.hand.length<5||needEnergy()&&current<100||q.prizes.length<=2&&q.hand.length>=5)?1300:-20;
   if(id==='PAR/171')return f.some(v=>v.damage>=100&&(v!==p.active||benched(p).some(w=>power(w)>=50)))?1750:-20;
   if(id==='PAL/188')return p.deck.length<12||p.discard.filter(basicEnergy).length>=4?900:-20;
  }
 }
 if(pr==='gust')return powerAgainst(p.active,u);
 if(pr==='returnUnit')return k==='pass'||!u?-10:u===p.active&&!benched(p).some(w=>power(w)>=50)?-100:u.damage*2;
 if(pr==='accelerate')return !u?-20:gain(u)*200+(u===p.active?75:0);
 if(pr==='moveCountersFrom')return field(q).some(v=>v!==u&&remainingHp(state,v)<=Math.min(20,u.damage))?300+u.damage: u.damage;
 if(pr==='moveCountersTo')return remainingHp(state,u)<=d.context.available?2000+(cardOf(u).prizeValue??1)*100:100-remainingHp(state,u);
 if(pr==='moveCounterCount')return a.number;
 if(['switch','promote','forcedSwitch'].includes(pr))return power(u)+prio(cid);
 if(pr==='discard'){
  if(id==='SVE/5'&&!state.attached&&p.hand.filter(energy).length===1&&f.some(v=>['SVI/87','SVI/88'].includes(top(v))&&!v.energy.some(e=>energyUnits(v,e,state).includes('P'))))return -500;
  return basicEnergy(id)&&p.discard.filter(basicEnergy).length<2?90:-prio(id);
 }
 if(pr==='recycle'&&d.source==='PAL/188'&&p.deck.length<=3)return k==='pass'?-20:prio(id);
 if(pr==='searchHand'&&d.source==='ASR/156')return k==='pass'?70:prio(id);
 if(['searchHand','searchBench','recover','recoverEnergy','recycle'].includes(pr))return k==='pass'?0:prio(id);
 return null;
}

const regiSpecies=id=>({'ASR/118':'dragon','EVS/124':'dragon','ASR/130':'gigas','ASR/75':'rock','EVS/60':'eleki','ASR/108':'steel','ASR/37':'ice'}[id]);
const countConditions=u=>['poison','burn','asleep','paralyzed','confused'].filter(k=>u?.[k]).length;
function regiKlawfScore(state,d,a,p,q){
 const {kind:k,card:id,target:u}=a,pr=d.prompt,cid=top(u),f=field(p),regi=p.deckId==='regigigas';
 const species=new Set(f.map(v=>regiSpecies(top(v)))),bonnet=f.find(v=>top(v)==='PAR/123'),sneasler=f.some(v=>top(v)==='LOR/123');
 const wisdom=()=>regi&&species.size===6&&f.some(v=>top(v)==='ASR/130'&&v.usedTurn!==state.turn&&!historicalAbilityDisabled(state,v));
 const canEnter=v=>v===p.active||p.active&&(!state.retreated&&!p.active.asleep&&!p.active.paralyzed&&!hasMiniTurnEffect(p.active,'retreatLock',state.turn)&&retreatPayments(p.active,state).length>0||p.hand.some(x=>['SVI/194','ASR/154','BST/125'].includes(x)));
 const priority=x=>{
  if(regiSpecies(x))return species.has(regiSpecies(x))?25:240;
  if(x==='PAR/105'||x==='PR-SW/294')return f.filter(v=>['PAR/105','PR-SW/294'].includes(top(v))).length<3?210:40;
  if(x==='PAR/123')return bonnet?40:230;
  if(x==='LOR/123')return sneasler?10:185;
  if(x==='CRZ/111')return f.some(v=>['CRZ/111','BRS/121'].includes(top(v)))?25:155;
  if(x==='BRS/121')return f.some(v=>top(v)==='CRZ/111')?210:40;
  if(x==='PAR/159')return bonnet&&!bonnet.tool?250:70;
  if(x==='ASR/151')return 180;
  if(x==='BRS/151')return 220;
  if(energy(x))return regi?120:40;
  if(x==='FST/225')return p.turns===1?220:0;
  return 45;
 };
 const cost=v=>({'PAR/105':'CC','PR-SW/294':'','ASR/130':'CCCCC','ASR/118':'GRC','EVS/124':'GGR','ASR/75':'FFC','EVS/60':'LLC','ASR/108':'MMC','ASR/37':'WWC'}[top(v)]??'CCC');
 const hp=q.active?remainingHp(state,q.active):0;
 function val(v,i,atk,target=q.active){
  if(!v||!target||v.asleep||v.paralyzed||miniAttackLocked(v,i,state.turn)||gap(state,v,atk.cost))return -1;
  let n=atk.damage,bonus=0;const x=top(v),conditions=countConditions(v);
  if(x==='PAR/105'&&i===0)n+=conditions?160:0;
  if(x==='PR-SW/294'&&i===0)n=conditions*100;
  if(x==='ASR/130'&&cardOf(target).name.endsWith(' VMAX'))n+=150;
  if(x==='EVS/124'&&i===1)n=Math.max(0,n-v.damage*2);
  if(x==='ASR/108'&&i===1)n=Math.max(0,n-retreatCost(target,state)*50);
  if(x==='EVS/60'&&i===1)bonus=benched(q).length*20;
  if(atk.name==='Regi Gate')bonus=species.size<6&&f.length<6?160:0;
  const board=target===q.active?state:{...state,players:state.players.map(pl=>pl===q?{...q,active:target,bench:benched(q).map(w=>w===target?q.active:w)}:pl)};
  const damage=damageAmount(board,v,target,n);
  const poison=target.poison?(sneasler?30:10):0;
  return damage+poison>=remainingHp(state,target)?regi&&(cardOf(target).prizeValue??1)>=p.prizes.length?10000:1100+(cardOf(target).prizeValue??1)*100:damage+bonus;
 }
 const powerAgainst=(v,target)=>v?Math.max(0,...cardOf(v).attacks.map((atk,i)=>val(v,i,atk,target))):0;
 const power=v=>powerAgainst(v,q.active);
 function potential(v){
  if(!v)return 0;
  if(!regi&&['PAR/105','PR-SW/294'].includes(top(v)))return top(v)==='PAR/105'?(gap(state,v,'CC')?50:170):180;
  if(regi&&wisdom()){const es=p.discard.filter(e=>energy(e)&&!(e==='LOR/171'&&p.deck.length<=7-p.hand.length));let tmp={...v,energy:[...v.energy]};for(let i=0;i<3;i++){const best=es.map((e,j)=>({j,e,g:gap(state,tmp,cost(v))-gap(state,{...tmp,energy:[...tmp.energy,e]},cost(v))})).sort((a,b)=>b.g-a.g)[0];if(!best||best.g<=0)break;tmp.energy.push(best.e);es.splice(best.j,1);}
   return gap(state,tmp,cost(v))===0?150:gap(state,v,'C')===0?40:0;}
  return 0;
 }
 const current=power(p.active);
 const gustWin=()=>benched(q).some(v=>powerAgainst(p.active,v)>=1100&&powerAgainst(p.active,v)>current+50);
 if(pr==='starter')return regi?['ASR/75','ASR/108','ASR/37'].includes(id)?350:id==='ASR/118'?320:100:id==='PR-SW/294'?400:id==='PAR/105'?350:priority(id);
 if(pr==='openingBench')return k==='pass'?60:priority(id);
 if(pr==='action'){
  if(k==='end')return 0;
  if(k==='bench')return priority(id)>100?(regi?1700:1400)+priority(id):-20;
  if(k==='evolve')return 1800;
  if(k==='ability'){
   if(id==='PAR/123')return ['PAR/105','PR-SW/294'].includes(top(p.active))?1850: q.active&&!q.active.poison?800:-20;
   if(id==='ASR/130')return f.some(v=>gap(state,v,cost(v))&&potential(v)>0)?1800:-20;
   if(id==='ASR/118'||id==='BRS/121')return p.deck.length>(regi&&id==='ASR/118'?Math.max(0,4-p.hand.length):3)?1600:-20;
   if(id==='PAL/169')return p.hand.length<3&&p.deck.length>6?1300:-20;
   if(id==='SIT/156')return 1700;
  }
  if(k==='tool')return id==='PAR/159'&&cid==='PAR/123'?1950:id==='SIT/156'&&cid==='PR-SW/294'?1750:-20;
  if(k==='attach'){
   const after={...u,energy:[...u.energy,id]};
   const gain=gap(state,u,cost(u))-gap(state,after,cost(u));
   if(regi&&id==='LOR/171'&&p.deck.length<=Math.max(0,8-p.hand.length)&&!(u===p.active&&q.active&&power(after)>=1100&&p.prizes.length<=(cardOf(q.active).prizeValue??1)))return -20;
   if(regi&&gain>0){
    const full=gap(state,after,cost(u))===0,win=power(after)>=1100&&u===p.active&&p.prizes.length<=(cardOf(q.active).prizeValue??1);
    return win?5000:850+gain*100+(u===p.active?180:0)+(full&&canEnter(u)?300:0);
   }
   return gain>0?850+gain*100+(u===p.active?180:0):regi&&u===p.active&&species.size<6&&gap(state,u,'C')?900:-20;
  }
  if(k==='attack')return 100+val(p.active,a.attackIndex,a.attack);
  if(k==='retreat')return power(u)>current+50||potential(u)>potential(p.active)+100?600+Math.min(700,power(u)+potential(u)):-20;
  if(k==='stadium')return id==='CRE/148'&&f.some(v=>top(v)==='LOR/123')?-20:600;
  if(k==='useStadium')return regi&&id==='PAL/171'&&species.size<6&&p.deck.length>1||!regi&&id==='OBF/196'&&bonnet&&!bonnet.tool?1450:id==='PGO/68'&&p.deck.length>7?800:-20;
  if(k==='play'){
   if(id==='ASR/151')return ['PAR/105','PR-SW/294'].includes(top(p.active))&&(!p.active.burn||p.active.damage>=40)?1700:-20;
   if(['FST/225','SVI/181'].includes(id))return f.length<(regi?6:5)&&(!regi||p.deck.length>1)?1650:-20;
   if(id==='SVI/196')return f.length<(regi?6:4)&&(!regi||p.deck.length>1)||!regi&&!f.some(v=>top(v)==='BRS/121')?1500:-20;
   if(id==='PAR/163')return regi&&p.deck.length>2&&p.hand.filter(energy).length<3?1500:-20;
   if(id==='OBF/186')return !regi&&(!bonnet||!bonnet.tool)?1700:1050;
   if(regi&&id==='SVI/189')return p.deck.length>7&&p.hand.length<5?1400:-20;
   if(regi&&id==='PAL/185')return p.deck.length+p.hand.length-1>p.prizes.length&&(p.deck.length<=2?true:p.deck.length<=6?p.hand.length-1>p.prizes.length:p.hand.length<5)?(p.deck.length<=2?3500:1400):-20;
   if(regi&&['PAL/172','PAR/160'].includes(id))return gustWin()?1850:-20;
   if(regi&&id==='SIT/164'&&benched(q).some(v=>/ V(?:MAX|STAR)?$/.test(cardOf(v).name)&&powerAgainst(p.active,v)>=1100&&powerAgainst(p.active,v)>current+50))return 1850;
   if(regi&&id==='SIT/164')return p.deck.length>Math.max(1,5-Math.max(0,p.hand.length-4))&&p.hand.length<5?1400:-20;
   if(['PAL/185','SVI/189','SIT/164'].includes(id))return p.deck.length>5&&p.hand.length<5?1400:-20;
   if(id==='PAL/188')return regi&&p.deck.length<=2?3400:p.discard.some(x=>regiSpecies(x)&&!species.has(regiSpecies(x))&&!p.hand.some(h=>regiSpecies(h)===regiSpecies(x)))||p.deck.length<8||!regi&&p.discard.filter(x=>x==='PAR/105'||x==='PR-SW/294').length>=2?1300:-20;
   if(regi&&id==='ASR/146')return species.size<6&&p.deck.length>1?1250:-20;
   if(['SVI/194','BST/125','ASR/154'].includes(id))return benched(p).some(v=>power(v)>current+60||potential(v)>potential(p.active)+100)||p.active.asleep||p.active.paralyzed?1200:-20;
  }
 }
 if(pr==='serenaMode'&&regi&&a.mode==='gust')return benched(q).some(v=>/ V(?:MAX|STAR)?$/.test(cardOf(v).name)&&powerAgainst(p.active,v)>=1100&&powerAgainst(p.active,v)>current+50)?1000:0;
 if(pr==='serenaMode')return a.mode==='draw'?(regi&&p.deck.length<=Math.max(1,5-Math.max(0,p.hand.length-3))?-20:250):current>=100?300:20;
 if(pr==='accelerate'&&d.context?.ancientWisdom){
  if(!u)return -100;
  const missing=gap(state,u,cost(u));
  if(!missing)return -100;
  const es=p.discard.filter(energy);
  let tmp={...u,energy:[...u.energy]};
  for(let i=0;i<3;i++){const pick=es.map((e,j)=>({e,j,g:gap(state,tmp,cost(u))-gap(state,{...tmp,energy:[...tmp.energy,e]},cost(u))})).sort((a,b)=>b.g-a.g)[0];if(!pick||pick.g<=0)break;tmp.energy.push(pick.e);es.splice(pick.j,1);}
  const improved=missing-gap(state,tmp,cost(u));if(!improved)return -50;
  return improved*100+(u===p.active?180:0)+(gap(state,tmp,cost(u))===0?350:0)+Math.min(800,Math.max(0,power(tmp)-power(u)))+(canEnter(u)?250:-250);
 }
 if(pr==='recoverEnergy'&&d.context?.ancientWisdom){
  const t=d.context.target;const after={...t,energy:[...t.energy,id]};
  if(regi&&id==='LOR/171'&&p.deck.length<=Math.max(0,7-p.hand.length)&&!(t===p.active&&q.active&&power(after)>=1100&&p.prizes.length<=(cardOf(q.active).prizeValue??1)))return -20;
  const gain=k==='pass'?0:gap(state,t,cost(t))-gap(state,after,cost(t));return k==='pass'?10:gain>0?100+gain*100+(basicEnergy(id)?20:0):gap(state,t,'C')?80:0;
 }
 if(regi&&['searchBench','searchHand'].includes(pr)&&p.deck.length<=1)return k==='pass'?1000:-20;
 if(regi&&pr==='recycle'&&d.source==='PAL/188'){
  if(k==='pass')return p.deck.length>4?80:0;
  if(basicEnergy(id))return p.deck.length<=4?100:-100;
  return regiSpecies(id)&&!species.has(regiSpecies(id))&&!p.hand.some(h=>regiSpecies(h)===regiSpecies(id))?400:40;
 }
 if(regi&&pr==='searchHand'&&regiSpecies(id)&&p.hand.some(h=>regiSpecies(h)===regiSpecies(id)))return 20;
 if(regi&&pr==='heavyBall')return k==='pass'?0:priority(id);
 if(['searchBench','searchHand','recover','recycle'].includes(pr))return k==='pass'?0:priority(id);
 if(pr==='discard'){
  if(regi&&regiSpecies(id)&&!species.has(regiSpecies(id))&&p.hand.filter(h=>regiSpecies(h)===regiSpecies(id)).length===1)return -500;
  return regi&&id==='PAL/188'&&p.deck.length<=15?-400:regi&&energy(id)?170:-priority(id);
 }
 if(['switch','promote','forcedSwitch'].includes(pr))return power(u)+potential(u)+priority(cid)*.2;
 if(pr==='snipe'&&regi&&top(p.active)==='EVS/60'){const hit=damageAmount(state,p.active,u,40);return hit>=remainingHp(state,u)?1000+(cardOf(u).prizeValue??1)*200:hit>0?hit-remainingHp(state,u): -1000;}
 if(pr==='gust'&&regi)return powerAgainst(p.active,u);
 if(pr==='snipe'||pr==='gust')return (cardOf(u).prizeValue??1)*60-remainingHp(state,u);
 return null;
}

function rapidScore(state,d,a,p,q){
 const id=a.card,u=a.target,cid=top(u),k=a.kind,pr=d.prompt,f=field(p),rapid=v=>['FST/78','FST/79','BST/87','BST/88','BST/36','BST/37','EVS/83'].includes(top(v));
 const count=(...ids)=>f.filter(v=>ids.includes(top(v))).length;
 const prio=x=>x==='FST/78'?count('FST/78','FST/79')<2?230:35:x==='FST/79'?count('FST/78')?250:50:x==='BST/87'?count('BST/87','BST/88')<2?210:30:x==='BST/88'?count('BST/87')?240:50:['BST/36','PAR/33'].includes(x)?count('BST/36','PAR/33','BST/37')<1?220:25:x==='BST/37'?count('BST/36','PAR/33')?245:35:x==='EVS/83'?field(q).some(v=>remainingHp(state,v)<=40)?210:40:x==='SIT/59'?count('SIT/59')?0:150:x==='BST/140'?p.hand.includes(x)?85:230:x==='SVE/3'?160:x==='BST/138'?state.stadium?.id===x?30:150:45;
 const cost=v=>({'FST/78':'WC','FST/79':'WC','BST/87':'F','BST/88':'FFC','EVS/83':'CC'}[top(v)]??'CCC');
 function value(v,i,at){
  if(!v||!q.active||v.asleep||v.paralyzed||miniAttackLocked(v,i,state.turn)||gap(state,v,at.cost))return -1;
  let raw=at.damage;const x=top(v);
  if(x==='BST/88'&&i===0)raw+=v.movedTurn===state.turn?120:0;
  if(x==='BST/88'&&i===1){const vals=field(q).map(t=>{const n=damageAmount(state,v,t,120),hp=remainingHp(state,t);return n>=hp?750+(cardOf(t).prizeValue??1)*100:n;}).sort((a,b)=>b-a);return vals.slice(0,2).reduce((a,b)=>a+b,0)-60;}
  if(x==='EVS/83'&&i===0)return p.yogaLoopTurn===p.turns-1?-20:field(q).some(w=>remainingHp(state,w)<=20&&!lostCounterProtected(state,q,w))?1800:-20;
  if(x==='FST/79')raw+=v.energy.length?70:0;
  const n=damageAmount(state,v,q.active,raw);return n>=remainingHp(state,q.active)?((cardOf(q.active).prizeValue??1)>=p.prizes.length?10000:1200):n+(x==='FST/78'&&i===1?20:0);
 }
 const power=v=>v?Math.max(0,...cardOf(v).attacks.map((at,i)=>value(v===p.active?v:{...v,movedTurn:state.turn},i,at))):0,cur=power(p.active);
 const gapGain=(v,e)=>gap(state,v,cost(v))-gap(state,{...v,energy:[...v.energy,e]},cost(v));
 if(pr==='starter')return id==='FST/78'?400:id==='BST/87'?350:prio(id);
 if(pr==='openingBench')return k==='pass'?55:prio(id);
 if(pr==='action'){
  if(k==='end')return 0;
  if(k==='bench')return prio(id)>100?1200+prio(id):-20;
  if(k==='evolve')return 1900;
  if(k==='ability'){
   if(id==='BST/37')return p.deck.length>2?1800:-20;
   if(id==='FST/79'){const water=p.hand.filter(e=>e==='SVE/3').length,ko=benched(q).some(v=>remainingHp(state,v)<=20);const need=!state.attached&&p.active&&gapGain(p.active,'SVE/3')>0&&!p.hand.includes('BST/140');return ko||water>1||!need?1750:-20;}
   if(id==='SIT/156')return 1850;
   if(id==='SIT/59')return field(q).some(v=>v.damage>=10&&field(q).some(w=>w!==v&&remainingHp(state,w)<=Math.min(20,v.damage)))?1700:-20;
   if(id==='PAL/169')return p.hand.length<4&&p.deck.length>6?1300:-20;
  }
  if(k==='attach'){const gain=gapGain(u,id);return gain>0&&rapid(u)?850+gain*100+(u===p.active?170:0): -20;}
  if(k==='attack')return 100+value(p.active,a.attackIndex,a.attack);
  if(k==='retreat')return power(u)>cur+40||cid==='BST/88'&&gap(state,u,'F')===0&&cur<150?650+Math.min(750,power(u)):-20;
  if(k==='stadium')return id==='BST/138'?1450:250;
  if(k==='tool')return id==='SIT/156'&&cardOf(u).name.includes(' V')?1700:-20;
  if(k==='play'){
   if(['FST/225','SVI/181'].includes(id))return f.length<4?1500:-20;
   if(id==='SVI/196')return f.some(v=>['FST/78','BST/87','BST/36','PAR/33'].includes(top(v)))||f.length<3?1550:-20;
   if(['ASR/147','OBF/186'].includes(id))return p.hand.length<7?1500:800;
   if(id==='SVI/171')return p.discard.filter(e=>e==='SVE/3').length>=1&&p.hand.filter(e=>e==='SVE/3').length<2?1550:-20;
   if(id==='CRE/146')return f.some(v=>gapGain(v,'SVE/3')>0&&cardOf(v).name.includes(' V'))?1600:-20;
   if(id==='SVI/189')return p.deck.length>7&&p.hand.length<5?1250:-20;
   if(id==='PAL/185')return p.deck.length+p.hand.length-1>p.prizes.length&&(p.deck.length<=5?p.hand.length-1>p.prizes.length:p.hand.length<5)?1250:-20;
   if(id==='BST/128')return p.deck.length>5&&p.hand.length<5?1250:-20;
   if(id==='BST/125')return benched(p).some(v=>power(v)>cur+50||top(v)==='BST/88'&&gap(state,v,'F')===0&&cur<150)?1200:-20;
  }
 }
 if(pr==='returnAttached'){
  const v=p.active;if(k==='pass')return 0;
  const after={...v,energy:v.energy.filter((_,i)=>i!==a.index)};
  return 300-gap(state,after,cost(v))*100+(id==='BST/140'?10:0);
 }
 if(pr==='accelerate')return !u?0:gapGain(u,'SVE/3')*200+(u===p.active?100:0);
 if(pr==='moveCountersFrom')return field(q).some(v=>v!==u&&remainingHp(state,v)<=Math.min(20,u.damage))?300+u.damage:u.damage;
 if(pr==='moveCountersTo')return remainingHp(state,u)<=d.context.available?2000+(cardOf(u).prizeValue??1)*100:100-remainingHp(state,u);
 if(pr==='moveCounterCount')return a.number;
 if(pr==='spreadCounter'||pr==='snipe'){
  if(!u)return -1000;
  const dmg=pr==='snipe'?damageAmount(state,p.active,u,d.context?.copyDamage??20):d.context?.counterDamage??20;
  if(!dmg||pr==='spreadCounter'&&d.context?.yogaLoop&&lostCounterProtected(state,q,u))return -1000;
  return remainingHp(state,u)<=dmg?2000+(cardOf(u).prizeValue??1)*100:Math.min(dmg,remainingHp(state,u))+(u===q.active?5:0);
 }
 if(['switch','promote','forcedSwitch'].includes(pr))return power(u)+prio(cid);
 if(pr==='discard')return -prio(id);
 if(['searchHand','searchBench','recover','recoverEnergy','recycle'].includes(pr))return k==='pass'?0:prio(id);
 return null;
}

function toolboxScore(state,d,a,p,q){
 const id=a.card,u=a.target,cid=top(u),k=a.kind,pr=d.prompt,f=field(p),behind=p.prizes.length>q.prizes.length;
 const attackers=['PAF/12','EVS/120','ASR/85','PGO/20','ASR/96','SVI/57','SVI/29'];
 const zor=f.filter(v=>['EVS/102','EVS/103'].includes(top(v))).length,ralts=f.filter(v=>['ASR/60','SIT/68','ASR/62'].includes(top(v))).length;
 const hp=q.active?remainingHp(state,q.active):0;
 const haveVMAX=field(q).some(v=>cardOf(v).name.endsWith(' VMAX'));
 function raw(x,i,target=q.active){
  if(x==='PAF/12')return i===0?0:240;
  if(x==='EVS/120')return i===0?50*field(q).filter(v=>cardOf(v).ability).length:80+(cardOf(target).name.match(/ V(?:STAR|MAX)?$/)?80:0);
  if(x==='ASR/85')return i===0?10+30*benched(q).length:150;
  if(x==='ASR/96')return 160;
  if(x==='SVI/29')return i===0?20:180;
  return 0;
 }
 const costFor=x=>({'EVS/103':'CC','PAF/12':'RRC','EVS/120':'C','ASR/85':'CC','PGO/20':'CC','ASR/96':'CCC','SVI/57':'CCC','SVI/29':'GCC','ASR/62':'PCC'}[x]??'CC');
 function transformValue(x,unit=p.active,target=q.active,entry=false){
  if(!target||!unit)return 0;
  const fake={...unit,stack:[x],energy:[],tool:null,damage:0,asleep:false,paralyzed:false,confused:false,turnEffects:[]};
  const freeEntry=unit===p.active||p.active&&!state.retreated&&!p.active.asleep&&!p.active.paralyzed&&!hasMiniTurnEffect(p.active,'retreatLock',state.turn)&&retreatPayments(p.active,state).length>0;
  const variants=[...(!entry||freeEntry?[fake]:[]),...(!state.attached?p.hand.filter(e=>energy(e)&&(!entry||freeEntry||e==='PAL/190')).map(e=>({...fake,energy:[e]})):[])];
  return Math.max(0,...variants.flatMap(v=>cardOf(v).attacks.map((at,i)=>value(v,i,at,target))));
 }
 const needEnergy=()=>!state.attached&&!p.hand.some(energy)&&f.some(v=>['EVS/102','EVS/103','ASR/60','SIT/68','ASR/62',...attackers].includes(top(v)));
 const prio=x=>x==='EVS/102'?zor<3?240:20:x==='EVS/103'?f.some(v=>top(v)==='EVS/102')&&!p.hand.includes(x)?260:50:x==='ASR/60'?ralts<2?200:35:x==='SIT/68'?f.some(v=>top(v)==='ASR/60')&&!p.hand.includes(x)?245:45:x==='ASR/62'?f.some(v=>top(v)==='SIT/68')?210:55:attackers.includes(x)?p.discard.includes(x)?15:100+Math.min(100,transformValue(x)*.25):energy(x)?160:x==='LOR/153'?180:x==='PAL/185'||x==='SVI/189'?needEnergy()?280:130:x==='BRS/138'||x==='EVS/164'?needEnergy()?230:95:45;
 function value(v,i,at,target=q.active){
  if(!v||!target||v.asleep||v.paralyzed||miniAttackLocked(v,i,state.turn)||gap(state,v,at.cost))return -1;
  const x=top(v);let n=at.damage;
  if(x==='PGO/20'&&i===1)return q.prizes.length===1?(p.prizes.length<=2?10000:remainingHp(state,v)<=120?80:200):-20;
  if(x==='SVI/57'&&i===1)return q.deck.length<=3?1600:q.deck.length<=6?800:q.deck.length<=9?350:25;
  if(attackers.includes(x)&&!['PGO/20','SVI/57'].includes(x))n=raw(x,i,target);
  if(x==='PAF/12'&&i===1&&!v.energy.some(e=>/[F*]/.test(energyUnits(v,e,state))))n=120;
  if(x==='SVI/29'&&i===1&&!v.energy.some(e=>/[R*]/.test(energyUnits(v,e,state))))n=90;
  const projected=target===q.active?state:{...state,players:state.players.map(pl=>pl===q?{...q,active:target,bench:benched(q).map(b=>b===target?q.active:b)}:pl)};
  const damage=damageAmount(projected,v,target,n);return damage>=remainingHp(state,target)?((cardOf(target).prizeValue??1)>=p.prizes.length?10000:1300):damage;
 }
 const power=(v,target=q.active)=>v?Math.max(0,...cardOf(v).attacks.map((at,i)=>value(v,i,at,target))):0,cur=power(p.active);
 const reachable=target=>{
  if(!p.active)return 0;
  const attacks=[power(p.active,target),...(!state.attached?p.hand.filter(energy).map(e=>power({...p.active,energy:[...p.active.energy,e]},target)):[])];
  if(top(p.active)==='EVS/103'&&p.active.usedTurn!==state.turn&&!historicalAbilityDisabled(state,p.active))attacks.push(...p.discard.filter(c=>attackers.includes(c)).map(c=>transformValue(c,p.active,target)));
  const best=Math.max(0,...attacks);return best>=1000?best+(cardOf(target).prizeValue??1)*100:best;
 };
 if(pr==='gust')return reachable(u);
 if(pr==='starter')return id==='EVS/102'?400:id==='ASR/60'?260:prio(id);
 if(pr==='openingBench')return k==='pass'?60:prio(id);
 if(pr==='action'){
  if(k==='end')return 0;
  if(k==='bench')return prio(id)>100?1200+prio(id):-20;
  if(k==='evolve')return 1950;
  if(k==='ability'){
   if(id==='SIT/68')return p.deck.length>3&&(p.deck.length>8||cur<100||needEnergy())?1700:-10;
   if(id==='ASR/62')return p.deck.length>3&&!state.supporter&&!p.hand.some(x=>['PAL/185','SVI/189','BRS/138','EVS/164'].includes(x))?1600:-10;
   if(id==='EVS/103'){
    const best=Math.max(0,...p.discard.filter(c=>attackers.includes(c)).map(c=>transformValue(c,u,q.active,true)));
    const canEnter=u===p.active||(!state.attached&&p.hand.includes('PAL/190'))||(!state.retreated&&!p.active.asleep&&!p.active.paralyzed&&!hasMiniTurnEffect(p.active,'retreatLock',state.turn)&&retreatPayments(p.active,state).length>0);
    return u===p.active&&best>Math.max(cur+20,cur<40?40:70)?1800:best>=1000&&canEnter&&u!==p.active&&cur<500?1000:-20;
   }
  }
  if(k==='attach'){
   const after={...u,energy:[...u.energy,id]};
   if(id==='PAL/192'&&!behind&&['ASR/60','SIT/68','ASR/62','EVS/102','EVS/103'].includes(cid)&&power(after)<=power(u))return -20;
   if(id==='PAL/190'&&u!==p.active&&cur>=1000&&power(after)<cur)return -20;
   if(['ASR/60','SIT/68'].includes(cid)&&power(after)<=power(u)&&f.some(v=>top(v)==='EVS/103'))return -20;
   // A second attack can require a different type even if the primary cost is met.
   if(cid!=='EVS/103'&&power(u)<1000&&power(after)>=1000&&(u===p.active||id==='PAL/190'&&cur<1000))return 1850;
   const gain=gap(state,u,costFor(cid))-gap(state,after,costFor(cid));
   if(cid!=='EVS/103'&&attackers.includes(cid)&&power(after)>power(u)+50&&(u===p.active||id==='PAL/190'))return 1250+Math.min(500,power(after)-power(u));
   if(cid==='EVS/103'&&u!==p.active&&id==='PAL/190'&&cur>=500)return -20;
   return gain>0?(cid==='EVS/103'&&p.discard.some(c=>attackers.includes(c)&&transformValue(c)>100)&&u===p.active?-20:850+gain*100+(u===p.active?200:0)):-20;
  }
  if(k==='retreat'){
   const transformed=top(u)==='EVS/103'&&u.usedTurn!==state.turn&&!historicalAbilityDisabled(state,u)?Math.max(0,...p.discard.filter(c=>attackers.includes(c)).map(c=>transformValue(c,u,q.active))):0;
   const next=Math.max(power(u),transformed);
   return next>cur+50?600+Math.min(700,next):-20;
  }
  if(k==='attack')return 100+value(p.active,a.attackIndex,a.attack);
  if(k==='stadium')return 500;
  if(k==='useStadium')return f.length<5?1500:-20;
  if(k==='play'){
   if(['FST/225','BST/129'].includes(id))return zor<3||ralts<2?1650:-20;
   if(id==='SVI/196')return zor<2||f.some(v=>top(v)==='EVS/102'||top(v)==='ASR/60')?1500:-20;
   if(id==='LOR/153')return p.deck.length>3&&(f.some(v=>top(v)==='EVS/102'&&!p.hand.includes('EVS/103')||top(v)==='ASR/60'&&!p.hand.includes('SIT/68')||top(v)==='SIT/68'&&!p.hand.includes('ASR/62'))||p.hand.length<3)?1800:-20;
   if(id==='SVI/189')return p.deck.length>7&&(p.hand.length<5||needEnergy()&&cur<100)?1300:-20;
   if(id==='PAL/185')return p.deck.length+p.hand.length-1>p.prizes.length&&(p.deck.length<=2?true:p.deck.length<=5?p.hand.length-1>p.prizes.length:p.hand.length<5||needEnergy()&&cur<100)?(p.deck.length<=2?3500:1300):-20;
   if(id==='BRS/138'){const draw=Math.max(0,(p.lastOpponentTurnKnockout===state.turn-1?8:5)-(p.hand.length-1));return draw>0&&p.deck.length>draw&&(p.hand.length<5||needEnergy()&&cur<100)?1300:-20;}
   if(id==='EVS/164')return p.deck.length>field(q).length&&(p.hand.length<5||needEnergy()&&cur<100)?1300:-20;
   if(id==='PAL/188')return p.deck.length<=2?3400:p.deck.length<8||p.discard.filter(x=>['EVS/102','EVS/103'].includes(x)).length>=3?1250:-20;
   if(['PAL/172','PAR/160'].includes(id))return benched(q).some(v=>reachable(v)>=1000&&((cardOf(v).prizeValue??1)>1||reachable(v)>=10000)&&reachable(v)>reachable(q.active)+100)?1850:-20;
   if(id==='LOR/167')return p.discard.includes('EVS/102')&&f.some(v=>top(v)==='ASR/60')&&zor<2?1050:-20;
  }
 }
 if(pr==='searchHand'&&d.source==='LOR/153'&&p.deck.length<=1)return k==='pass'?1000:-20;
 if(pr==='recover'&&d.source==='EVS/103')return transformValue(id,d.context?.target??p.active,q.active,true);
 if(pr==='discardAttached'&&top(p.active)==='PAF/12')return k==='pass'?0:100;
 if(pr==='recycle'&&d.source==='PAL/188')return k==='pass'?p.deck.length<=3?-20:20:attackers.includes(id)?p.deck.length<=3?30:-50:id==='EVS/102'||id==='EVS/103'?220:prio(id);
 if(pr==='discard'){
  if(energy(id)&&p.hand.filter(energy).length===1&&f.some(v=>top(v)==='EVS/103'||attackers.includes(top(v))&&gap(state,v,costFor(top(v)))>0))return -500;
  return attackers.includes(id)?350+transformValue(id)*.05:-prio(id);
 }
 if(pr==='thortonTarget')return cid==='EVS/102'?-20:100;
 if(['switch','promote','forcedSwitch'].includes(pr)){
  const transformed=cid==='EVS/103'&&!historicalAbilityDisabled(state,u)?Math.max(0,...p.discard.filter(c=>attackers.includes(c)).map(c=>transformValue(c,u,q.active))):0;
  return Math.max(power(u),transformed)+(cid==='EVS/103'?200:0)+prio(cid);
 }
 if(['searchHand','searchBench','recover','recycle'].includes(pr))return k==='pass'?0:prio(id);
 return null;
}

function controlScore(state,d,a,p,q){
 const id=a.card,u=a.target,cid=top(u),k=a.kind,pr=d.prompt,f=field(p),foes=field(q),active=top(p.active),behind=p.prizes.length>q.prizes.length;
 const switchStock=visibleSwitchStock(q);
 const snorlax=f.find(v=>top(v)==='PGO/55'),pidgeot=f.find(v=>top(v)==='OBF/164'),pidgey=f.find(v=>top(v)==='MEW/16');
 const threat=v=>v?Math.max(0,...cardOf(v).attacks.map((at,i)=>{
  if(v.asleep||v.paralyzed||miniAttackLocked(v,i,state.turn))return 0;
  const x=top(v);
  if(x==='LOR/50'&&q.lostZone.length>=4)return 110;
  if(gap(state,v,at.cost))return 0;
  if(x==='LOR/70')return q.lostZone.length>=10?120:0;
  if(x==='LOR/131'&&i===1)return q.lostZone.length>=10&&!q.vstarUsed?280:0;
  if(x==='FST/114'&&i===0)return Math.max(0,...benched(q).filter(w=>cardOf(w).fusionStrike).flatMap(w=>cardOf(w).attacks.filter(a=>a.name!=='Cross Fusion Strike').map(a=>a.name==='Melodious Echo'?70*field(q).reduce((n,z)=>n+z.energy.filter(e=>e==='FST/244').length,0):a.damage)))-20*v.energy.filter(e=>e==='BRS/151').length;
  if(x==='PAR/124'&&i===0)return 300;
  if(x==='PAL/97')return 70;
  if(x==='PAR/139')return q.hand.length>=2?150:50;
  if(x==='BRS/22')return 20+20*(benched(p).length+benched(q).length);
  if(x==='OBF/125')return 180+30*(6-p.prizes.length);
  if(x==='PAL/61')return 60*field(q).reduce((n,w)=>n+w.energy.filter(e=>e==='SVE/3').length,0);
  return at.damage;
 })) :0;
 const foeEnergy=Object.keys(HISTORICAL_TRAINING_DECKS.find(d=>d.id===q.deckId)?.cards??{}).filter(energy);
 const nextThreat=v=>v?Math.max(threat(v),...foeEnergy.map(e=>threat({...v,energy:[...v.energy,e]}))):0;
 const trap=v=>v?Math.max(0,retreatCost(v,state)*45+(!v.energy.length?150:0)-threat(v)*2-Math.min(160,nextThreat(v))-(top(v)==='LOR/79'&&q.lostZone.length<10?100:0)):0;
 const wall=v=>v&&top(v)==='PAL/97'&&q.active&&(/ V(?:MAX|STAR)?$| ex$/.test(cardOf(q.active).name))&&!historicalAbilityDisabled(state,v)
  &&!(['LOR/130','LOR/131','PAR/124','FST/114'].includes(top(q.active))&&threat(q.active)>=70)?240:0;
 const trapped=active==='PGO/55'&&q.active&&!historicalAbilityDisabled(state,p.active)&&threat(q.active)<60;
 const race=q.deck.length>=p.deck.length;
 const refill=p.deck.length+p.hand.length-1-p.prizes.length;
 const recoveryNeeded=p.deck.length<=5&&race;
 const gustPlan=snorlax&&!historicalAbilityDisabled(state,snorlax)&&p.hand.some(x=>x==='PAL/172'||x==='PAR/160'&&behind)&&benched(q).some(v=>trap(v)>trap(q.active)+75);
 const spiritombNeeded=foes.some(v=>cardOf(v).stage===0&&cardOf(v).name.endsWith(' V')&&cardOf(v).ability&&!historicalAbilityDisabled(state,v))&&!f.some(v=>top(v)==='PAL/89');
 const priority=x=>{
  if(x==='PAL/89')return spiritombNeeded?290:20;
  if(x==='PGO/55')return snorlax?30:300;
  if(x==='MEW/16')return pidgeot?25:pidgey?65:260;
  if(x==='OBF/164')return pidgeot?30:pidgey?270:60;
  if(x==='SVI/191')return pidgey&&!pidgeot?280:30;
  if(x==='LOR/58')return p.turns<=2&&!f.some(v=>top(v)===x)?220:20;
  if(x==='PAL/97')return f.some(v=>top(v)===x)?25:q.active&&/ V(?:MAX|STAR)?$| ex$/.test(cardOf(q.active).name)?230:100;
  if(x==='PAL/40'||x==='CRZ/20'||x==='ASR/50')return f.some(v=>top(v)===x)?20:110;
  if(x==='PAR/160'||x==='PAL/172')return snorlax&&benched(q).some(v=>trap(v)>trap(q.active)+50)?240:60;
  if(x==='PAL/173'||x==='PAR/162')return snorlax&&!snorlax.tool?190:60;
  if(x==='SVI/182')return p.deck.length<12?220:65;
  if(x==='FST/241')return trapped&&q.hand.length>=3?220:55;
  if(x==='SVI/183')return f.some(v=>cardOf(v).stage===0&&v.damage>=50)?250:55;
  if(x==='BST/123')return pidgeot?.damage>=80?250:30;
  if(x==='PAL/182')return foes.some(v=>v.energy.some(e=>energy(e)&&!basicEnergy(e)))?250:30;
  if(x==='CRE/145'||x==='ASR/138')return !snorlax&&p.discard.includes('PGO/55')?280:recoveryNeeded&&x==='ASR/138'?320:p.deck.length<6?220:65;
  if(x==='PAL/185'&&recoveryNeeded)return 310;
  if(x==='MEW/160')return !trapped&&active==='PGO/55'&&foes.length<6?190:40;
  if(x==='LOR/164')return q.deck.length>0&&trapped?170:40;
  if(x==='BRS/151'||x==='SVE/2')return p.hand.filter(energy).length<2?160:65;
  if(x==='SVI/181'||x==='FST/225'||x==='SVI/196')return !snorlax||!pidgey&&!pidgeot?200:30;
  return 45;
 };
 const attackValue=(v,at,i)=>{
  if(!v||!q.active||gap(state,v,at.cost)||v.asleep||v.paralyzed||miniAttackLocked(v,i,state.turn))return -1;
  if(top(v)==='PAL/40'&&i===0)return q.deck.length<=2?10000:q.deck.length<4?600:100;
  if(top(v)==='PAL/97')return lostCounterProtected(state,q,q.active)?0:remainingHp(state,q.active)<=70&&(cardOf(q.active).prizeValue??1)>=p.prizes.length?10000:70;
  if(top(v)==='LOR/71'&&i===0)return trap(q.active)>100?100:10;
  if(top(v)==='ASR/50'&&i===0)return q.hand.length>2?130:35;
  const n=damageAmount(state,v,q.active,at.damage);
  return n>=remainingHp(state,q.active)?((cardOf(q.active).prizeValue??1)>=p.prizes.length?10000:800):n;
 };
 const power=v=>v?Math.max(0,...cardOf(v).attacks.map((at,i)=>attackValue(v,at,i))):0;
 const promote=v=>!v?0:top(v)==='PGO/55'&&(trap(q.active)>70||gustPlan)?500:wall(v)+power(v)+(top(v)==='PGO/55'?55:0);
 if(pr==='starter')return id==='PGO/55'?500:id==='LOR/58'?300:id==='PAL/97'?250:priority(id);
 if(pr==='openingBench')return k==='pass'?85:priority(id);
 if(pr==='action'){
  if(k==='end')return 0;
  if(k==='bench')return priority(id)>85?1000+priority(id):-20;
  if(k==='evolve')return 1800;
  if(k==='ability'&&id==='OBF/164')return p.deck.length>2&&(!trapped&&p.deck.length>5||p.deck.length>8||recoveryNeeded&&!p.hand.some(x=>['SVI/182','ASR/138','PAL/185'].includes(x)))?1850:-20;
  if(k==='ability'&&id==='LOR/58')return p.turns<=3&&p.hand.length<6&&p.deck.length>5&&power(p.active)<100?200:-20;
  if(k==='ability'&&id==='SIT/156')return p.deck.length>2?1300:-20;
  if(k==='tool')return ['PAL/173','PAR/162'].includes(id)&&cid==='PGO/55'?1400:cid==='CRZ/20'&&id==='SVI/169'?1100:id==='SIT/156'?1250:-20;
  if(k==='attach'){if(!u)return -20;
   if(['PGO/55','PAL/97','MEW/16'].includes(cid))return u===p.active&&!trapped&&retreatCost(u,state)<=2?350:-20;
   const gain=Math.max(0,...cardOf(u).attacks.map(at=>gap(state,u,at.cost)-gap(state,{...u,energy:[...u.energy,id]},at.cost)));
   return gain?850+gain*100+(u===p.active?100:0):-20;
  }
  if(k==='retreat')return !trapped&&promote(u)>promote(p.active)+60?800+promote(u):-20;
  if(k==='attack'){const value=attackValue(p.active,a.attack,a.attackIndex);return value<10000&&trapped&&q.deck.length>2&&damageAmount(state,p.active,q.active,a.attack.damage)>=remainingHp(state,q.active)?-20:100+value;}
  if(k==='stadium')return id==='BRS/144'&&p.discard.includes('SVE/2')&&benched(p).some(v=>cardOf(v).type==='Fire'&&remainingHp(state,v)>20&&cardOf(v).attacks.some(at=>gap(state,v,at.cost)>0))?1350:id==='EVS/161'&&!f.some(v=>top(v)==='ASR/50')?850:id==='PAL/171'&&!snorlax?1000:state.stadium&&state.stadium.owner!==p.index?900:-20;
  if(k==='useStadium'){
   if(id==='BRS/144')return benched(p).some(v=>cardOf(v).type==='Fire'&&remainingHp(state,v)>20&&cardOf(v).attacks.some(at=>gap(state,v,at.cost)>gap(state,{...v,energy:[...v.energy,'SVE/2']},at.cost)))?1450:-20;
   return f.length<4&&p.deck.length>5?1400:-20;
  }
  if(k==='play'){
   if(id==='PAL/185'&&p.deck.length<=2&&refill>0&&q.deck.length>0)return 3800;
   if(id==='SVI/182'&&p.deck.length<=3)return 3600;
   if(id==='ASR/138'&&p.deck.length<=3)return 3500;
   if(['FST/225','SVI/181','SVI/196'].includes(id))return f.length<6&&(!snorlax&&!p.hand.includes('PGO/55')||!pidgey&&!pidgeot&&!p.hand.includes('MEW/16')||spiritombNeeded&&!p.hand.includes('PAL/89')||id==='SVI/196'&&pidgey&&!pidgeot&&!p.hand.includes('OBF/164'))?1700:-20;
   if(id==='SVI/191')return 1900;
   if(id==='OBF/186')return p.deck.length>4&&(!pidgeot||!snorlax?.tool)?1500:-20;
   if(['PAL/172','PAR/160'].includes(id))return active==='PGO/55'&&benched(q).some(v=>trap(v)>trap(q.active)+75)?1550:-20;
   if(id==='MEW/160')return active==='PGO/55'&&!trapped&&q.hand.length>3?1000:-20;
   if(id==='SVI/183')return f.some(v=>cardOf(v).stage===0&&v.damage>=50&&(v!==p.active||benched(p).some(w=>promote(w)>=100)))?1600:-20;
   if(id==='BST/123')return pidgeot?.damage>=80?1650:-20;
   if(id==='PAL/182')return foes.filter(v=>v.energy.some(e=>energy(e)&&!basicEnergy(e))).length>=2||q.active.energy.some(e=>energy(e)&&!basicEnergy(e))?1580:350;
   if(id==='LOR/164')return trapped&&q.deck.length>1?(switchStock===0?1450:1250):q.deck.length<=3?1550:-20;
   if(id==='FST/241')return trapped&&q.hand.length>=3?(switchStock===0?650:950):-20;
   if(id==='SVI/182')return p.deck.length<15||p.discard.filter(x=>['SVI/183','PAL/182','LOR/164'].includes(x)).length>=2?1500:-20;
   if(id==='CRE/145'||id==='ASR/138')return p.deck.length<8||p.discard.includes('PGO/55')?1400:-20;
   if(id==='CRE/149'||id==='ASR/146')return !snorlax&&p.prizes.length>0&&!p.hand.includes('PGO/55')?1300:-20;
   if(id==='SVI/186')return !pidgeot&&p.deck.length>4?1200:-20;
   if(id==='ASR/154')return !trapped&&benched(p).some(v=>promote(v)>promote(p.active)+60)?1550:-20;
   if(id==='PAL/185')return recoveryNeeded&&refill>p.deck.length&&q.deck.length+q.hand.length-q.prizes.length-refill<=q.deck.length-p.deck.length?1650:p.deck.length>5&&(p.hand.length<4||q.prizes.length<=2&&q.hand.length>=5&&q.deck.length>4&&!trapped)?1200:-20;
   if(id==='LOR/162')return state.stadium?.id==='CRE/148'&&pidgeot?1700:-20;
   return -20;
  }
 }
 if(pr==='accelerate'&&d.source==='BRS/144')return remainingHp(state,u)<=20?-1000:Math.max(0,...cardOf(u).attacks.map(at=>gap(state,u,at.cost)-gap(state,{...u,energy:[...u.energy,'SVE/2']},at.cost)))*250;
 if(pr==='gust')return trap(u);
 if(pr==='erikaTarget')return 200-(cardOf({stack:[id]}).attacks[0]?.damage??0)+cardOf({stack:[id]}).retreat*20;
 if(pr==='foeHand'||pr==='millItems')return k==='pass'?-10:switchOutCards.includes(id)?500:trapped&&energy(id)?400:['PAL/188','SVI/182'].includes(id)?300:['SVI/196','SVI/181','SVI/191'].includes(id)?200:100;
 if(pr==='returnUnit')return u===p.active&&!benched(p).some(v=>promote(v)>=100)?-1000:u.damage*2+(u===p.active&&!trapped?70:0)-(u===snorlax&&trapped&&!benched(p).some(v=>wall(v)>0)?100:0);
 if(pr==='discardAttached'&&d.source==='PAL/182'){if(!u)return -10;const after={...u,energy:u.energy.filter((_,i)=>i!==a.index)};return Math.max(0,...cardOf(u).attacks.map(at=>gap(state,after,at.cost)-gap(state,u,at.cost)))*100+energyUnits(u,id,state).length*10;}
 if(pr==='recover'&&d.source==='ASR/138'&&recoveryNeeded)return k==='pass'?-10:['SVI/182','PAL/185','LOR/164'].includes(id)?400:priority(id);
 if(pr==='recycle'&&d.source==='SVI/182'){
  if(recoveryNeeded&&id==='ASR/138')return 450;
  if(k==='pass')return p.deck.length>8?65:0;
  if(id==='CRE/145')return !snorlax&&p.discard.includes('PGO/55')?400:150;
  if(id==='LOR/164'||id==='FST/241')return trapped?300:120;
  if(id==='SVI/183')return f.some(v=>cardOf(v).stage===0&&v.damage>=50)?300:160;
  if(id==='PAL/172'||id==='PAL/185')return 130;
  return pidgeot&&id==='OBF/186'?30:priority(id);
 }
 if(pr==='peoniaPrize')return k==='pass'?-20:100;
 if(pr==='peoniaReturn'||pr==='discard')return -priority(id);
 if(pr==='promote'||pr==='switch'||pr==='forcedSwitch')return promote(u);
 if(['searchHand','searchBench','recover','recycle','heavyBall'].includes(pr))return k==='pass'?0:priority(id);
 return null;
}
