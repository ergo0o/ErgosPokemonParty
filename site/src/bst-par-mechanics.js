// Pure historical mechanics; engine integration is deliberately separate.
export function resolveLostSelection(deck,chosenIndices,revealCount,keepCount){if(!Array.isArray(deck)||!Number.isInteger(revealCount)||revealCount<0||!Number.isInteger(keepCount)||keepCount<0||keepCount>revealCount)throw Error('Invalid selection');const shown=deck.slice(0,revealCount);if(!Array.isArray(chosenIndices)||chosenIndices.length!==Math.min(keepCount,shown.length)||new Set(chosenIndices).size!==chosenIndices.length||chosenIndices.some(i=>!Number.isInteger(i)||i<0||i>=shown.length))throw Error('Invalid selection');const chosen=new Set(chosenIndices);return {hand:chosenIndices.map(i=>shown[i]),lost:shown.filter((_,i)=>!chosen.has(i)),deck:deck.slice(shown.length)};}
export const lostRequirements=Object.freeze({cramorant:4,mirageGate:7,sableye:10,starRequiem:10});
export function lostThreshold(count,effect){return Number.isInteger(count)&&count>=0&&Object.hasOwn(lostRequirements,effect)&&count>=lostRequirements[effect];}
export function burningDarkness(prizesTaken){if(!Number.isInteger(prizesTaken)||prizesTaken<0||prizesTaken>6)throw Error('Invalid prize count');return 180+30*prizesTaken;}
export function canPsychicEmbrace({type,hp,damage}){return type==='psychic'&&Number.isFinite(hp)&&Number.isFinite(damage)&&damage>=0&&damage+20<hp;}

export function ancientBooster({ancient=false,toolDisabled=false}={}){return ancient&&!toolDisabled?{hpBonus:60,preventsSpecialConditions:true}:{hpBonus:0,preventsSpecialConditions:false};}
export function futureBooster({future=false,toolDisabled=false,targetActive=false,retreatCost=0}={}){return future&&!toolDisabled?{retreatCost:0,damageBonus:targetActive?20:0}:{retreatCost,damageBonus:0};}
export function crisisPunchAvailable(opponentPrizes){return opponentPrizes===1;}
export function powerTabletBonus(tablets,fusionStrike,targetActive){if(!Number.isInteger(tablets)||tablets<0)throw Error('Invalid tablet count');return fusionStrike&&targetActive?30*tablets:0;}
export function doubleTurboDamage(damage,attachedCount){if(!Number.isFinite(damage)||damage<0||!Number.isInteger(attachedCount)||attachedCount<0)throw Error('Invalid damage or energy count');return Math.max(0,damage-20*attachedCount);}
