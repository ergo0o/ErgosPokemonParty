import {cardOf,field,benched,remainingHp,missingEnergy,damageAmount,basicEnergy,energy} from './mini-tcg-match.js';
const top=u=>u?.stack.at(-1);
const isTina=u=>['LOR/130','LOR/131'].includes(top(u));
const gap=(state,u,cost)=>missingEnergy(u,cost,state);
const lz=p=>p.lostZone.length;
function attackScore(state,p,q,u,attack,index){
 if(!u||!q.active||u.asleep||u.paralyzed)return 0;
 const id=top(u);
 if(id==='LOR/70'&&lz(p)<10||id==='LOR/131'&&index===1&&(lz(p)<10||p.vstarUsed))return 0;
 if(!(id==='LOR/50'&&lz(p)>=4)&&gap(state,u,attack.cost))return 0;
 const hp=remainingHp(state,q.active),prizes=cardOf(q.active).prizeValue??1;
 let damage=attack.damage;
 if(id==='LOR/130'&&index===0)return lz(p)<7&&p.deck.length>5?190:35;
 if(id==='LOR/131'&&index===1)return hp>280?480+prizes*120:hp>160?350+prizes*120:160;
 if(id==='LOR/70')return 230+field(q).filter(v=>remainingHp(state,v)<=120).length*55;
 if(id==='ASR/46')return 150+field(q).filter(v=>remainingHp(state,v)<=90).length*95;
 damage=damageAmount(state,u,q.active,damage,id==='LOR/50'?{ignoreWeakness:true}:id==='LOR/130'?{ignoreTargetEffects:true}:{});
 return damage>=hp?(prizes>=p.prizes.length?10000:400+prizes*120):damage-(id==='LOR/131'?70:0);
}
const best=(s,p,q,u)=>Math.max(0,...(u?cardOf(u).attacks.map((a,i)=>attackScore(s,p,q,u,a,i)):[]));
function cardPriority(p,id){
 if(id==='LOR/79')return field(p).filter(u=>top(u)==='LOR/79').length<2?160:25;
 if(id==='LOR/130')return field(p).some(isTina)?45:145;
 if(id==='LOR/131')return field(p).some(u=>top(u)==='LOR/130')&&!p.hand.includes(id)?140:40;
 if(id==='LOR/155')return lz(p)<10?150:60;
 if(id==='LOR/163')return lz(p)>=5?130:70;
 if(['PAL/190','ASR/154','SVI/194'].includes(id))return 90;
 if(['FST/225','SVI/181'].includes(id))return p.turns===1?150:40;
 if(['SVE/1','SVE/5','SVE/3'].includes(id))return p.hand.filter(basicEnergy).length<2?100:46;
 if(id==='LOR/50')return lz(p)<7?100:30;
 if(id==='LOR/70')return lz(p)>=7?100:30;
 if(id==='ASR/46')return field(p).some(u=>top(u)==='ASR/46')?10:65;
 return 20;
}
// Overrides only the released historical deck, never TEF–DLR or online AI.
// Decision scoring uses legal actions and visible board, not opponent hidden cards.
export function historicalDecisionScore(state,decision,a){
 const p=state.players[decision.player],q=state.players[1-decision.player],id=a.card,u=a.target,cid=top(u),prompt=decision.prompt;
 if(!state.historical||p.deckId!=='giratina-lost-zone')return null;
 const act=best(state,p,q,p.active);
 if(prompt==='starter')return id==='LOR/79'?500:id==='LOR/130'?200:id==='LOR/50'?120:70;
 if(prompt==='openingBench')return a.kind==='pass'?20:cardPriority(p,id);
 if(prompt==='action'){
  if(a.kind==='end')return 0;
  if(a.kind==='ability'&&id==='LOR/79')return p.deck.length>2?1250:-10;
  if(a.kind==='ability'&&id==='ASR/46')return p.deck.length>3&&p.hand.filter(energy).length>1?700:-20;
  if(a.kind==='bench')return cardPriority(p,id)>60?550+cardPriority(p,id):-5;
  if(a.kind==='evolve')return 900;
  if(a.kind==='attack')return 100+attackScore(state,p,q,p.active,a.attack,a.attackIndex);
  if(a.kind==='attach'){
   const targetCost=isTina(u)?'GPC':cid==='LOR/70'?'P':cid==='ASR/46'?'WWC':'C';
   const before=gap(state,u,targetCost),after=gap(state,{...u,energy:[...u.energy,id]},targetCost);
   if(id==='PAL/190'&&cid==='LOR/79'&&u!==p.active&&u.usedTurn!==state.turn&&lz(p)<10&&act<400)return 980;
   if(before<=after)return -20;
   return 330+(before-after)*100+(isTina(u)?120:cid==='LOR/70'&&lz(p)>=8?90:0)+(u===p.active?25:0);
  }
  if(a.kind==='retreat'){
   if(cid==='LOR/79'&&u.usedTurn!==state.turn&&p.deck.length>2&&lz(p)<10&&act<400)return 820-a.payment.length*50;
   const power=best(state,p,q,u);
   return power>act+60?180+power-a.payment.length*40:-20;
  }
  if(a.kind==='stadium')return state.stadium?.id==='CRE/148'?-20:field(q).some(v=>cardOf(v).ruleBox&&cardOf(v).ability)&&!field(p).some(v=>top(v)==='ASR/46')?520:-10;
  if(a.kind==='play'){
   if(id==='LOR/155')return p.deck.length>6?(lz(p)<10?1100:550):-10;
   if(id==='LOR/163')return field(p).some(v=>(isTina(v)||top(v)==='ASR/46'||top(v)==='LOR/70')&&gap(state,v,isTina(v)?'GPC':top(v)==='LOR/70'?'P':'WWC'))?850:-10;
   if(['FST/225','SVI/181'].includes(id))return field(p).length<4?1000:-15;
   if(['SVI/194','ASR/154'].includes(id)){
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
 if(prompt==='spreadCounter'||prompt==='snipe'){
  const hp=remainingHp(state,u);return hp<=0?-100:(hp<=(prompt==='snipe'?90:10)?600+(cardOf(u).prizeValue??1)*100:200-hp);
 }
 if(prompt==='accelerate'){
  const cost=isTina(u)?'GPC':cid==='LOR/70'?'P':cid==='ASR/46'?'WWC':'C';
  const e=decision.context?.energy;
  return (e?gap(state,u,cost)-gap(state,{...u,energy:[...u.energy,e]},cost):Math.min(1,gap(state,u,cost)))*200+(isTina(u)?80:0)+(u===p.active?15:0);
 }
 if(prompt==='discardAttached')return a.target&&isTina(a.target)?-100:30;
 if(prompt==='discard')return -cardPriority(p,id);
 if(['searchHand','searchBench','recover','recycle','pokegear'].includes(prompt))return a.kind==='pass'?-5:cardPriority(p,id);
 if(prompt==='searchEnergyAttach'){
  if(a.kind==='pass')return -5;
  return Math.max(...field(p).map(v=>{const cost=isTina(v)?'GPC':top(v)==='LOR/70'?'P':top(v)==='ASR/46'?'WWC':'C';return (gap(state,v,cost)-gap(state,{...v,energy:[...v.energy,id]},cost))*100+(isTina(v)?30:0);}));
 }
 return null;
}
