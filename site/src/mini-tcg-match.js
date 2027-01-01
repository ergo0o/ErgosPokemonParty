import { STANDARD_TCG_DECKS } from './standard-tcg-decks.js';
import { MINI_DECK_CARDS, MINI_DECKS, MINI_STAGE_TWO_BASICS } from './mini-tcg-catalog.js';
import { MINI_TCG_SETUP } from './mini-tcg-setup.js';
import { applyMiniCondition, canAttackOrRetreat, checkMiniConditions, clearMiniConditions } from './mini-tcg-conditions.js';
import { abilities, attacks, evolutionTriggers, stadiums, trainers } from './mini-tcg-match-effects.js';
import { applyMiniTurnEffect, expireMiniTurnEffects, hasMiniTurnEffect, miniAttackLocked, miniTurnEffectAmount } from './mini-tcg-turn-effects.js';

import { HISTORICAL_TRAINING_DECKS } from './historical-training.js';
import { HISTORICAL_ENGINE_CARDS } from './bst-paf-engine-cards.js';
const cards = {...MINI_DECK_CARDS,...HISTORICAL_ENGINE_CARDS};
export const STANDARD_TCG_SETUP = Object.freeze({ openingHandSize: 7, prizeCount: 6, benchSlots: 5 });
const energySymbols = { Grass: 'G', Fire: 'R', Water: 'W', Lightning: 'L', Psychic: 'P', Fighting: 'F', Darkness: 'D', Metal: 'M', Colorless: 'C' };
export const pokemon = id => cards[id]?.kind === 'pokemon';
export const basic = id => pokemon(id) && cards[id].stage === 0;
export const energy = id => ['Basic Energy', 'Special Energy'].includes(cards[id]?.kind);
export const basicEnergy = id => cards[id]?.kind === 'Basic Energy';
export const fullName = id => cards[id]?.rule ?? cards[id]?.species;
export const cardOf = unit => cards[unit.stack.at(-1)];
const pokemonV=unit=>/ V(?:MAX|STAR)?$/.test(cardOf(unit).name);
export function historicalAbilityDisabled(state,unit) {
  if(unit.cologneTurn===state.turn)return true;
  if(state.stadium?.id==='CRE/148'&&cardOf(unit).ruleBox)return true;
  if(cardOf(unit).stage===0&&cardOf(unit).prizeValue===2&&cardOf(unit).name.endsWith(' V')){
    return state.players.some(p=>field(p).some(u=>u.stack.at(-1)==='PAL/89'&&(p.index===unit.owner||!unit.energy.includes('FST/244'))));
  }
  return false;
}
export const benched = player => player.bench.filter(Boolean);
export const field = player => [player.active, ...(player.bench??[])].filter(Boolean);
export const count = (array, test) => array.filter(test).length;

export function energyUnits(unit, cardId, state) {
  if (state && cards[cardId].kind === 'Basic Energy' && cards[cardId].type === 'Grass' &&
      field(state.players[unit.owner]).some(u => u.stack.at(-1) === 'MEG/10')) return 'GG';
  switch (cardId) {
    case 'BRS/151': return 'CC';
    case 'BST/140': return cardOf(unit).rapidStrike?'~~':'';
    case 'PAL/192': return state&&cardOf(unit).stage>0&&!cardOf(unit).ruleBox&&state.players[unit.owner].prizes.length>state.players[1-unit.owner].prizes.length?'***':'C';
    case 'FST/244': return cardOf(unit).fusionStrike ? '*' : '';
    case 'WHT/86': return cardOf(unit).stage ? 'CCC' : 'C';
    case 'POR/88': return 'P';
    case 'TWM/167': return '*';
    case 'PAL/191': return unit.energy.filter(id => cards[id].kind === 'Special Energy').length > 1 ? 'C' : '*';
    default: return energySymbols[cards[cardId].type];
  }
}

export const providesMiniEnergy = (unit, id, symbol) => [...energyUnits(unit, id)].some(type => type === symbol || type === '*' || (type==='~'&&'WF'.includes(symbol)));

export function missingEnergy(unit, cost, state, toolAttack=false) {
  if(!toolAttack&&state&&unit.stack.at(-1)==='LOR/118'&&!historicalAbilityDisabled(state,unit))for(const foe of field(state.players[1-unit.owner]))if(cardOf(foe).fusionStrike||cardOf(foe).singleStrike||cardOf(foe).rapidStrike)cost=cost.replace('C','');
  if(!toolAttack&&state&&unit.stack.at(-1)==='ASR/96'&&!historicalAbilityDisabled(state,unit)&&field(state.players[1-unit.owner]).some(u=>cardOf(u).name.endsWith(' VMAX')))cost=cost.replace(/C/g,'');
  if(!toolAttack&&state&&unit.stack.at(-1)==='CRZ/20'&&!historicalAbilityDisabled(state,unit))for(let i=0;i<6-state.players[1-unit.owner].prizes.length;i++)cost=cost.replace('C','');
  if(!toolAttack&&state&&unit.stack.at(-1)==='TWM/141'&&state.stadium?.id!=='DRI/180'&&!historicalAbilityDisabled(state,unit))for(let i=0;i<(state.setup?.prizeCount??6)-state.players[1-unit.owner].prizes.length;i++)cost=cost.replace('C','');
  const symbols = unit.energy.flatMap(id => [...energyUnits(unit, id, state)]);
  let missing = 0;
  for (const symbol of cost.replace(/C/g, '')) {
    let index = symbols.indexOf(symbol);
    if (index < 0 && 'WF'.includes(symbol)) index = symbols.indexOf('~');
    if (index < 0) index = symbols.indexOf('*');
    if (index < 0) missing++;
    else symbols.splice(index, 1);
  }
  return Math.max(0, missing + Math.max(0, count([...cost], x => x === 'C') - symbols.length) - Number(Boolean(!toolAttack && unit.tool==='SCR/142' && state?.stadium?.id!=='TWM/153' && cardOf(unit).tera)));
}

export const maxHp = (state, unit) => cardOf(unit).hp + (unit.tool==='TEF/152'&&state.stadium?.id!=='TWM/153'?100:0) + (cardOf(unit).type==='Grass'?20*unit.energy.filter(id=>id==='POR/86').length:0) + (unit.tool==='PAL/173'&&cardOf(unit).stage===0&&state.stadium?.id!=='TWM/153'?50:0) + (['TEF/140','PAR/159'].includes(unit.tool)&&cardOf(unit).ancient&&state.stadium?.id!=='TWM/153'?60:0) - (state.stadium?.id === 'SSP/177' && cardOf(unit).stage === 2 ? 30 : 0);
export const remainingHp = (state, unit) => maxHp(state, unit) - unit.damage;
export const active = (state, unit) => state.players[unit.owner].active === unit;

export const hideSneakProtected = (state,target) => Boolean(target?.stack && cardOf(target)?.hideSneak && !historicalAbilityDisabled(state,target));
export const hideSneakCount = player => player.discard.filter(id=>cards[id]?.hideSneak).length;

export function blocksAttackEffect(state, target, attackerOwner = state.current) {
  return Boolean(state.resolvingAttack && target?.owner !== attackerOwner && target?.stack &&
    (hideSneakProtected(state,target) || (target.stack.at(-1)==='PAF/8'&&!historicalAbilityDisabled(state,target)) || hasMiniTurnEffect(target, 'attackProtection', state.turn) ||
     target.energy?.includes('TEF/161') ||
     (cardOf(target).type === 'Fighting' && target.energy?.includes('POR/87'))));
}

export function attackDamage(state, attacker, target, base, { ignoreWeakness = false, ignoreResistance = false, ignoreTargetEffects = false } = {}) {
  const result = { base, bonus: 0, weakness: 1, resistance: 0, after: 0, total: base };
  if (!base) return result;
  if(!ignoreTargetEffects&&attacker.owner!==target.owner&&hasMiniTurnEffect(target,'crownOpal',state.turn)&&cardOf(attacker).stage===0&&cardOf(attacker).type!=='Colorless'){result.total=0;return result;}
  if(!ignoreTargetEffects&&attacker.owner!==target.owner&&target.stack.at(-1)==='DRI/12'&&!historicalAbilityDisabled(state,target)&&/[- ]ex$/i.test(cardOf(attacker).name)){result.total=0;return result;}
  if(!ignoreTargetEffects&&attacker.owner!==target.owner&&target.stack.at(-1)==='PAL/97'&&!historicalAbilityDisabled(state,target)&&(pokemonV(attacker)||cardOf(attacker).name.endsWith(' ex'))){result.total=0;return result;}
  const vest=(!ignoreTargetEffects&&attacker.owner!==target.owner&&target.tool==='PAR/162'&&state.stadium?.id!=='TWM/153'&&state.players[target.owner].prizes.length>state.players[attacker.owner].prizes.length)?40:0;
  if (!ignoreTargetEffects && attacker.owner !== target.owner && hasMiniTurnEffect(target, 'attackProtection', state.turn)) { result.total = 0; return result; }
  if (!active(state, target)) {
    // Double Turbo Energy reduces damage to benched Pokémon as well.
    result.bonus=-20*attacker.energy.filter(id=>id==='BRS/151').length;
    result.total=Math.max(0,base+result.bonus-vest-(!ignoreTargetEffects&&attacker.owner!==target.owner&&pokemonV(attacker)&&target.energy.includes('SIT/169')?30:0));
    if (cardOf(target).tera || (!ignoreTargetEffects && attacker.owner!==target.owner && field(state.players[target.owner]).some(u=>u.stack.at(-1)==='BRS/41'&&!historicalAbilityDisabled(state,u))) || (!ignoreTargetEffects && target.stack.at(-1)==='CRZ/111' && !historicalAbilityDisabled(state,target)) || (!ignoreTargetEffects && attacker.owner !== target.owner && !cardOf(target).ruleBox && [state.players[target.owner]?.active,...(state.players[target.owner]?.bench??[])].some(u => u?.stack.at(-1) === 'DRI/10'))) result.total = 0;
    return result;
  }

  const from = cardOf(attacker);
  const to = cardOf(target);
  if (!ignoreTargetEffects && target.stack.at(-1) === 'TWM/112' && from.ability && !(from.type === 'Colorless' && state.stadium?.id === 'DRI/180') && attacker.owner !== target.owner) { result.total = 0; return result; }

  if (from.type === 'Fighting') result.bonus = miniTurnEffectAmount(state.players[attacker.owner], 'fightingDamageBonus', state.turn);
  if(from.stage===0&&from.type==='Lightning'&&from.species!=='Zapdos')result.bonus+=10*field(state.players[attacker.owner]).filter(u=>u.stack.at(-1)==='PGO/29'&&!historicalAbilityDisabled(state,u)).length;
  if(attacker.tool==='TEF/149'&&from.future&&state.stadium?.id!=='TWM/153')result.bonus+=20;
  if(attacker.tool==='SVI/197'&&state.stadium?.id!=='TWM/153')result.bonus+=10;
  if(attacker.tool==='CRE/143'&&to.type==='Darkness'&&state.stadium?.id!=='TWM/153')result.bonus+=30;
  if(attacker.tool==='SVI/169'&&attacker.owner!==target.owner&&state.stadium?.id!=='TWM/153'&&state.players[attacker.owner].prizes.length>state.players[target.owner].prizes.length)result.bonus+=30;
  if(attacker.tool==='PAL/176'&&pokemonV(target))result.bonus+=30;
  if (from.fusionStrike) result.bonus += miniTurnEffectAmount(state.players[attacker.owner], 'powerTablet', state.turn);
  result.bonus -= 20 * attacker.energy.filter(id=>id==='BRS/151').length;
  const clefairyWeakness = from.type === 'Psychic' && to.type === 'Dragon' &&
    field(state.players[attacker.owner]).some(unit => unit.stack.at(-1) === 'JTG/56');
  if (state.stadium?.id !== 'TWM/153' && attacker.poison && attacker.tool === 'PRE/95') result.bonus += 40;
  if (state.players[attacker.owner].blackBeltTurn === state.turn && to.ruleBox && to.prizeValue >= 2) result.bonus += 40;
  if (!ignoreWeakness && (from.type === to.weakness || clefairyWeakness)) result.weakness = attacker.tool==='ASR/152'&&state.stadium?.id!=='TWM/153'?3:2;
  if (!ignoreResistance && from.type === to.resistance) result.resistance = 30;
  result.after = ignoreTargetEffects ? 0 : -vest + miniTurnEffectAmount(target, 'attackDamageTaken', state.turn) - (attacker.owner!==target.owner&&pokemonV(attacker)&&target.energy.includes('SIT/169')?30:0);
  result.total = Math.max(0, (base + result.bonus) * result.weakness - result.resistance + result.after);
  if(!ignoreTargetEffects&&attacker.owner!==target.owner&&target.stack.at(-1)==='SSP/57'&&target.damage===0&&!historicalAbilityDisabled(state,target)&&result.total>=maxHp(state,target)){const capped=maxHp(state,target)-10;result.after-=result.total-capped;result.total=capped;}
  return result;
}

export function damageAmount(state, attacker, target, base, options) {
  return attackDamage(state, attacker, target, base, options).total;
}

function shuffle(state, items, record = true) {
  const owner = state.players.find(player => player.deck === items);
  if (owner) {
    owner.knownBottom = []; owner.knownTop = [];
    if (record) state.motion?.push({ kind: 'shuffleDeck', player: owner.index });
  }
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(state.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
}

function takeDeckCards(player, count, fromBottom = false) {
  const size = Math.min(count, player.deck.length);
  if (!size) return [];
  const start = fromBottom ? player.deck.length - size : 0;
  const result = player.deck.splice(start, size);
  if(player.knownTop) { if(!fromBottom) player.knownTop.splice(0,size); else player.knownTop.splice(player.deck.length); }
  if (fromBottom) player.knownBottom.splice(Math.max(0, player.knownBottom.length - size));
  else player.knownBottom.splice(0, Math.max(0, player.knownBottom.length - player.deck.length));
  return result;
}

function draw(state, player, number, record = true) {
  const drawn = takeDeckCards(player, Math.max(0, number));
  player.hand.push(...drawn);
  if (record && drawn.length) state.motion?.push({ kind: 'draw', player: player.index, count: drawn.length });
}

function shuffleHandIntoDeck(state, player, silent = false) {
  const returned = player.hand.splice(0);
  player.deck.push(...returned);
  if (!silent) state.motion?.push({ kind: 'shuffleHand', player: player.index, count: returned.length });
  shuffle(state, player.deck, silent); // shuffleHand already records the audible shuffle.
}

function newUnit(state, owner, id) {
  return { id: state.nextId++, owner, stack: [id], energy: [], tool: null, damage: 0, putOnTurn: state.turn, evolvedTurn: -1, movedTurn: -1 };
}

function openBenchSlots(player) {
  return player.bench.flatMap((unit, index) => unit === null ? [index] : []);
}

function bench(state, player, id, index = player.bench.indexOf(null)) {
  if (player.bench[index] !== null) throw new Error('Bench position is unavailable');
  const unit = newUnit(state, player.index, id);
  player.bench[index] = unit;
  state.motion?.push({ kind: 'cardPlaced', player: player.index });
  if (state.turn > 0 && state.current === player.index && state.stadium?.id === 'MEG/127' && basic(id) && cards[id].type !== 'Darkness') {
    unit.damage += 20;
    state.motion?.push({kind:'conditionDamage',condition:'stadium',damage:20,unit:unit.id,name:cards[id].name});
  }
  return unit;
}

function resetActiveEffects(unit) {
  clearMiniConditions(unit);
  delete unit.turnEffects;
}

function switchActive(state, player, target) {
  const index = player.bench.indexOf(target);
  if (index < 0) throw new Error('Switch target is unavailable');
  state.motion?.push({ kind: 'switch', player: player.index, active: player.active?.id, target: target.id,
    name: cardOf(target).name });
  if (player.active) resetActiveEffects(player.active);
  player.bench[index] = player.active;
  player.active = target;
  target.movedTurn = state.turn;
  if(state.turn>0&&state.current===player.index&&!state.inCheckup&&!state.resolvingAttack&&target.stack.at(-1)==='PAR/89'&&target.tachyonTurn!==state.turn&&!historicalAbilityDisabled(state,target)){
    (state.tachyonQueue??=[]).push(target);
  }
}

function removeFromField(player, unit) {
  if (player.active === unit) player.active = null;
  else player.bench[player.bench.indexOf(unit)] = null;
  return [...unit.stack, ...unit.energy, ...(unit.tool ? [unit.tool] : [])];
}

const remove = (array, index) => array.splice(index, 1)[0];
const unitChoice = (unit, kind = 'target') => ({ kind, target: unit });
const cardChoice = (card, index, zone) => ({ kind: 'card', card, index, zone });
const pass = { kind: 'pass' };

function* choose(player, prompt, options, { optional = false, source = null, showEmpty = false, view = null, force = false, context } = {}) {
  if (!options.length && !showEmpty) return null;
  const choices = optional ? [...options, pass] : options;
  if (choices.length === 1 && !showEmpty && !force && !['action', 'starter', 'prize', 'promote'].includes(prompt)) return choices[0];
  const index = yield { player: player.index, prompt, options: choices, optional, source, view, ...(context ? { context } : {}) };
  if (!Number.isInteger(index) || !choices[index]) throw new RangeError('Invalid decision');
  return choices[index] === pass ? null : choices[index];
}

function oldEnough(state, player, unit) {
  return unit.putOnTurn < state.turn && unit.evolvedTurn !== state.turn && player.turns > 1;
}

function canNormallyEvolve(state, player, unit, id) {
  const target = cards[id];
  const current = cardOf(unit);
  const eevee = current.species === 'Eevee' && player.active === unit && state.stadium?.id !== 'DRI/180';
  const forest = state.stadium?.id === 'MEG/117' && player.turns > 1 &&
    current.type === 'Grass' && target.type === 'Grass';
  return target.evolvesFrom === current.species && (eevee || forest || oldEnough(state, player, unit));
}

function canUseCandy(state, player, unit, id) {
  return basic(unit.stack.at(-1)) && (['SVI/86','CRE/61'].includes(id)?'Ralts':id==='OBF/125'?'Charmander':id==='OBF/164'?'Pidgey':id==='PAL/60'?'Frigibax':MINI_STAGE_TWO_BASICS.get(cards[id].species)) === cardOf(unit).species && oldEnough(state, player, unit);
}

function evolutionLocked(state, player, unit) {
  return [player, unit].some(subject => hasMiniTurnEffect(subject, 'evolutionLock', state.turn));
}

export function miniHandRestriction(state, player, id) {
  const card = cards[id];
  const itemsLocked = hasMiniTurnEffect(player, 'itemLock', state.turn);
  if (card.kind === 'Item' && itemsLocked) return 'itemLock';
  if (card.kind !== 'pokemon' || !card.stage) return null;
  if (hasMiniTurnEffect(player, 'evolutionLock', state.turn)) return 'evolutionLock';
  const canTryCandy = card.stage === 2 && !itemsLocked && player.hand.some(id => cards[id].rule === 'Rare Candy');
  const candidates = field(player).filter(unit => canNormallyEvolve(state, player, unit, id) ||
    (canTryCandy && canUseCandy(state, player, unit, id)));
  return candidates.length && candidates.every(unit => evolutionLocked(state, player, unit)) ? 'evolutionLock' : null;
}

export function miniRetreatLocked(state, unit) {
  const blocker=state.players[1-unit.owner]?.active;
  if(active(state,unit)&&blocker?.stack.at(-1)==='PGO/55'&&!historicalAbilityDisabled(state,blocker))return true;
  return [unit, state.players[unit.owner]].some(subject => hasMiniTurnEffect(subject, 'retreatLock', state.turn));
}

function* evolve(r, target, id, fromHand) {
  target.stack.push(id);
  target.evolvedTurn = r.state.turn;
  // A newly evolved Pokémon has its own ability, even if the earlier stage used one.
  if (!r.state.legacyRules) delete target.usedTurn;
  resetActiveEffects(target);
  r.state.motion?.push({ kind: 'evolve', unit: target.id });
  const trigger = fromHand && evolutionTriggers[id];
  if (trigger) {
    const previousSource = r.source;
    r.source = id;
    yield* trigger(r, target);
    r.source = previousSource;
  }
}

function combinations(array, total) {
  const result = [];
  function visit(from, indices) {
    if (indices.length === total) {
      result.push(indices);
    } else {
      for (let i = from; i <= array.length - (total - indices.length); i++) visit(i + 1, [...indices, i]);
    }
  }
  visit(0, []);
  return result;
}

export function retreatCost(unit, state) {
  if(unit.tool==='TEF/149'&&cardOf(unit).future&&state?.stadium?.id!=='TWM/153')return 0;
  if(unit.stack.at(-1)==='PAR/121'&&!unit.energy.length&&(!state||!historicalAbilityDisabled(state,unit)))return 0;
  if (state?.stadium?.id === 'JTG/152' && cardOf(unit).species.startsWith("N's ")) return 0;
  if (state && cardOf(unit).stage === 0 && field(state.players[unit.owner]).some(u => u.stack.at(-1) === 'SSP/76')) return 0;
  const increase = state ? miniTurnEffectAmount(unit, 'retreatCostIncrease', state.turn) : 0;
  return Math.max(0, cardOf(unit).retreat + increase - (state?.stadium?.id==='BST/138'&&cardOf(unit).rapidStrike?2:0) + (state?.stadium?.id==='PAL/175'&&cardOf(unit).stage===0&&cardOf(unit).type!=='Fighting'?1:0) - (state?.stadium?.id==='SVI/167'&&cardOf(unit).stage===0?1:0) - (state?.stadium?.id !== 'TWM/153' && ['BLK/79','ASC/181'].includes(unit.tool) ? 2 : 0));
}

export function retreatPayments(unit, state) {
  return energyPayments(unit, retreatCost(unit, state), state);
}

// Energy is counted in units supplied, not number of attached cards.
function energyPayments(unit, cost, state) {
  if (!cost) return [[]];
  return Array.from({ length: Math.min(cost, unit.energy.length) }, (_, i) => i + 1)
    .flatMap(n => combinations(unit.energy, n))
    .filter(indices => {
      const values = indices.map(i => energyUnits(unit, unit.energy[i], state).length);
      const sum = values.reduce((a, b) => a + b, 0);
      return sum >= cost && sum - Math.min(...values) < cost;
    });
}

function rulesFor(state) {
  const p = state.players[state.current];
  const q = state.players[1 - state.current];
  const blocked = target => blocksAttackEffect(state,target,p.index) || Boolean(target?.owner!==p.index && pokemon(r.source) && hideSneakProtected(state,target));
  const r = {
    state, p, q, cards, conditionProtected: u=>state.stadium?.id==='TWM/149'&&u.energy.length>0 || ['TEF/140','PAR/159'].includes(u.tool)&&cardOf(u).ancient&&state.stadium?.id!=='TWM/153',
    countersLocked:()=>state.stadium?.id!=='DRI/180'&&state.players.some(player=>field(player).some(u=>u.stack.at(-1)==='CRI/70'&&!historicalAbilityDisabled(state,u))), blocked, hideSneakCount, field, benched, pokemon, basic, energy, basicEnergy, fullName, cardOf, remainingHp:u=>remainingHp(state,u),clearConditions:clearMiniConditions, source: null, retreatCost:u=>retreatCost(u,state),
    space: player => openBenchSlots(player).length, shuffle: items => shuffle(state, items),
    shuffleHand: player => shuffleHandIntoDeck(state, player),
    discardHand(player) {
      const discarded = player.hand.splice(0);
      if (discarded.length) state.motion?.push({ kind: 'discardHand', player: player.index, cards: discarded });
      player.discard.push(...discarded);
    },
    discardAttached(target, discarded) {
      const player = state.players[target.owner];
      if (discarded.length) state.motion?.push({ kind: 'discardAttached', player: target.owner, unit: target.id, cards: discarded });
      player.discard.push(...discarded);
      if (state.resolvingAttack && target === state.attackUser) {
        for (const id of discarded) if (id === 'TWM/166') state.boomerangReturns.push({target, id});
      }
    },
    coin: (reason = 'attack', unit = p.active) => {
      const heads = state.random() < 0.5;
      state.event = { kind: 'coin', heads };
      state.motion?.push({ kind: 'coin', heads, reason, name: cardOf(unit).name });
      return heads;
    }, draw: (player, n) => draw(state, player, n), remove,
    takeDeckCards,
    takeDeckCard(player, index) {
      if(player.knownTop && index<player.knownTop.length)player.knownTop.splice(index,1);
      const knownIndex = index - (player.deck.length - player.knownBottom.length);
      if (knownIndex >= 0) player.knownBottom.splice(knownIndex, 1);
      return remove(player.deck, index);
    },
    putBottom(player, id) {
      player.deck.push(id);
      player.knownBottom.push(id);
    },
    *reveal(player, shown, { zone = 'deck', destinations, label = 'search' } = {}) {
      if (!shown.length || !state.motion) return;
      yield {
        player: 0, prompt: 'publicReveal', source: r.source,
        shownBy: player.index, zone, label, revealed: shown.slice(), destinations,
        options: [{ kind: 'confirm' }],
      };
    },
    switch: (player, target) => { if (!blocked(player.active)) switchActive(state, player, target); },
    bench: (player, id) => bench(state, player, id),
    evolve: (target, id, fromHand = false) => evolve(r, target, id, fromHand),
    transformUnit(player,unit,id){
      const replacement=newUnit(state,player.index,id);
      const slot=player.bench.indexOf(unit);
      if(player.active===unit)player.active=replacement;
      else if(slot>=0)player.bench[slot]=replacement;
      else throw Error('Transformation target not in play');
      player.discard.push(...unit.stack,...unit.energy,...(unit.tool?[unit.tool]:[]));
      return replacement;
    },
    returnUnit(player, unit, zone) {
      if (blocked(unit)) return false;
      const departing = removeFromField(player, unit);
      player[zone].push(...departing);
      state.motion?.push({ kind: 'returnUnit', player: player.index, unit: unit.id, cards: departing, zone });
      return true;
    },
    providesEnergy: (unit, id, symbol) => [...energyUnits(unit, id, state)].some(type => type === symbol || type === '*' || (type==='~'&&'WF'.includes(symbol))),
    energyCount: (unit, symbol) => unit.energy.reduce((sum, id) => sum + [...energyUnits(unit, id, state)].filter(type => symbol === '*' || type === symbol || type === '*' || (type==='~'&&'WF'.includes(symbol))).length, 0),
    energyPayments: (unit, cost) => energyPayments(unit, cost, state),
    deal(attacker, target, base, options) {
      const report = attackDamage(state, attacker, target, base, options);
      const fullHp=target.damage===0;
      target.damage += report.total;
      // Retaliation applies only to real attack damage on the Active, including lethal damage.
      if(state.resolvingAttack&&attacker.owner!==target.owner&&active(state,target)&&report.total>0){
        const retaliation=20*target.energy.filter(id=>id==='JTG/159').length;
        if(retaliation){attacker.damage+=retaliation;state.motion?.push({kind:'damageCounters',unit:attacker.id,player:attacker.owner,damage:retaliation});}
      }
      if(state.resolvingAttack&&attacker.owner!==target.owner&&active(state,target)&&report.total>0&&target.tool==='TWM/158'&&state.stadium?.id!=='TWM/153'){
        state.luckyHelmetTriggers.push(target.owner);
      }
      if(state.resolvingAttack&&attacker.owner!==target.owner&&target.tool==='LOR/154'&&pokemonV(target)&&fullHp&&report.total>0&&remainingHp(state,target)<=0)state.boxDisasterTriggers.push(attacker);
      if (state.resolvingAttack && state.handheldFanTriggers && report.total > 0 &&
          attacker.owner !== target.owner && active(state, target) && target.tool === 'TWM/150' &&
          state.stadium?.id !== 'TWM/153') {
        state.handheldFanTriggers.push({attacker, target});
      }
      if (state.resolvingAttack && report.total > 0 && target.stack.at(-1)==='PBL/41' && remainingHp(state,target)<=0 && r.coin('durableBody',target)) {
        target.damage=maxHp(state,target)-10;
      }
      if (state.resolvingAttack && attacker.owner !== target.owner && report.total > 0 && remainingHp(state, target) <= 0) target.attackDamageKnockoutTurn = state.turn;
      state.attackResult = { ...report, target: cardOf(target).name };
    },
    inflict(target, condition) {
      if (!active(state, target)) return;
      if(r.conditionProtected(target))return;
      if (blocked(target)) return;
      applyMiniCondition(target, condition, state.turn);
      state.motion?.push({ kind: 'condition', condition, unit: target.id, name: cardOf(target).name });
    },
    affect(subject, kind, { turn = state.turn + 1, amount, stack, attackIndex } = {}) {
      if (blocked(subject)) return;
      applyMiniTurnEffect(subject, kind, turn, { source: r.source, amount, stack, attackIndex });
      if (kind === 'attackLock' && state.motion) {
        const card = cardOf(subject);
        state.motion.push({ kind: 'attackLock', unit: subject.id, player: subject.owner,
          name: card.name, attack: card.attacks[attackIndex]?.name });
      }
    },
    *lockAttack(target) {
      const options = cardOf(target).attacks.map((attack, attackIndex) => ({ kind: 'attackChoice', target, attack, attackIndex }));
      const picked = yield* choose(p, 'lockAttack', options, { source: r.source });
      if (picked) r.affect(target, 'attackLock', { attackIndex: picked.attackIndex });
    },
    knockoutByEffect(target) {
      if (blocked(target)) return false;
      target.damage=Math.max(target.damage,maxHp(state,target));return true;
    },
    placeCounters(target, points) {
      if (target.owner !== p.index && (blocked(target) ||
          (state.stadium?.id === 'PFL/85' && !active(state, target)) || (!active(state,target)&&state.resolvingAttack&&cardOf(p.active).stage===0&&field(state.players[target.owner]).some(u=>u.stack.at(-1)==='PAR/126'&&!historicalAbilityDisabled(state,u))))) return false;
      target.damage += points;
      state.attackResult = { counters: points / 10, target: cardOf(target).name };
      state.motion?.push({kind:'damageCounters',unit:target.id,player:target.owner,damage:points});
      return true;
    },
    attach(target, id, source) {
      if(id==='BST/140'&&!cardOf(target).rapidStrike){state.players[target.owner].discard.push(id);return;}
      if (source!=null) state.motion?.push({ kind: 'attach', player: target.owner, unit: target.id, card: id, source });
      else state.motion?.push({kind:'energyAttach',player:target.owner,unit:target.id});
      target.energy.push(id);
      if(state.stadium?.id==='TWM/149')clearMiniConditions(target);
    },
    oldEnough: target => oldEnough(state, p, target),
    evolutionLocked: target => evolutionLocked(state, p, target),
    candy: (target, id) => canUseCandy(state, p, target, id) && !evolutionLocked(state, p, target),
    pickUnits: (player, prompt, units, optional = false, context) => choose(player, prompt, units.map(unit => unitChoice(unit)), {
      optional, context, source: r.source, force: Boolean(state.motion && (state.online || player.index === 0)),
    }),
    pickCards(player, prompt, zone, filter, optional = false, context) {
      const pool = player[zone];
      const options = pool.flatMap((id, index) => filter(id, index) ? [cardChoice(id, index, zone)] : []);
      if (prompt === 'recoverEnergy' && !optional && options.length && options.every(a => a.card === options[0].card)) {
        return choose(player, prompt, options.slice(0, 1));
      }
      const view = state.motion && (state.online || player.index === 0) ? { kind: 'grid', zone, cards: pool.slice() } : null;
      return choose(player, prompt, options, {
        optional, context, source: r.source, view, force: Boolean(view && options.length && (zone === 'deck'||(!state.online&&player.index===0&&context?.batchKind==='baxcalibur'))),
        showEmpty: Boolean(view && optional && pool.length && zone === 'deck'),
      });
    },
    pickLookedAtCards(player, prompt, pool, filter, { optional = false, showEmpty = false } = {}) {
      const options = pool.flatMap((id, index) => filter(id, index) ? [cardChoice(id, index, 'peek')] : []);
      const view = state.motion && (state.online || player.index === 0) ? { kind: 'peek', zone: 'deck', cards: pool.slice() } : null;
      return choose(player, prompt, options, {
        optional, source: r.source, view, force: Boolean(view), showEmpty: Boolean(view && showEmpty),
      });
    },
    choose: (player, prompt, options, settings) => choose(player, prompt, options, { ...settings, source: r.source }),
  };
  return r;
}

export function benchCapacity(state, player) {
  if(state.stadium?.id==='BRS/137')return Math.min(4,state.setup.benchSlots);
  return state.format === 'standard' &&
    cards[state.stadium?.id]?.rule === 'Area Zero Underdepths' &&
    field(player).some(unit => cardOf(unit).tera === true)
    ? 8 : state.setup.benchSlots;
}

function* reconcileBenches(state, first = state.current) {
  for (const index of [first, 1 - first]) {
    const player = state.players[index];
    while (benched(player).length > benchCapacity(state, player)) {
      const choice = yield* choose(player, 'benchReduction', benched(player).map(unit => unitChoice(unit)));
      state.motion?.push({ kind: 'benchDiscard', player: index, unit: choice.target.id, card: choice.target.stack.at(-1) });
      player.discard.push(...removeFromField(player, choice.target));
    }
    const capacity = benchCapacity(state, player);
    if (player.bench.length !== capacity) {
      const remaining = benched(player);
      player.bench = [...remaining, ...Array(capacity - remaining.length).fill(null)];
    }
  }
}

function* settleKnockouts(state) {
  const losses = state.players.map(player => field(player).filter(unit => remainingHp(state, unit) <= 0));
  for (const player of state.players) {
    for (const unit of losses[player.index]) {
      if(unit===player.active&&unit.attackDamageKnockoutTurn===state.turn&&!state.inCheckup&&state.stadium?.id!=='TWM/153'){
        for(const receiver of benched(player).filter(u=>u.tool==='SVI/174'&&!losses[player.index].includes(u))){
          const options=unit.energy.flatMap((card,index)=>basicEnergy(card)?[{kind:'card',card,index,zone:'attached'}]:[]);
          if(!options.length)break;
          const pick=yield* choose(player,'recoverEnergy',options,{optional:true});
          if(pick)receiver.energy.push(remove(unit.energy,pick.index));
        }
      }
      if(unit.energy.includes('LOR/171')&&unit.attackDamageKnockoutTurn===state.turn&&!state.inCheckup)draw(state,player,Math.max(0,7-player.hand.length));
      if (state.turn > 0 && state.current !== player.index && !state.inCheckup) {player.lastOpponentTurnKnockout = state.turn;if(unit.attackDamageKnockoutTurn===state.turn)player.lastOpponentAttackKnockout=state.turn;}
      state.motion?.push({ kind: 'knockout', player: player.index, unit: unit.id, card: unit.stack.at(-1) });
      const departing=removeFromField(player,unit);
      if(state.stadium?.id==='LOR/161'){player.lostZone.push(...unit.stack);player.discard.push(...departing.slice(unit.stack.length));}
      else player.discard.push(...departing);
    }
  }
  yield* reconcileBenches(state);
  for (const player of state.players) {
    const defeated=state.players[1-player.index];
    const prizes=losses[defeated.index].reduce((sum,unit)=>{
      if(state.format!=='standard')return sum+1;
      const attackKO=unit.attackDamageKnockoutTurn===state.turn&&!state.inCheckup;
      const legacy=attackKO&&unit.energy.includes('TWM/167')&&!defeated.legacyEnergyUsed;
      if(legacy)defeated.legacyEnergyUsed=true;
      return sum+Math.max(0,(cardOf(unit).prizeValue??1)+Number(unit.extraPrizeTurn===state.turn&&!state.inCheckup)
        -Number(state.stadium?.id!=='TWM/153'&&unit.tool==='JTG/151'&&cardOf(unit).species.startsWith("Lillie's ")&&attackKO)-Number(legacy));
    },0);
    for (let i = 0; i < prizes && player.prizes.length; i++) {
      const choice = yield* choose(player, 'prize', player.prizes.map((_, index) => ({ kind: 'prize', index })), {context:{finalPrize:prizes-i>=player.prizes.length}});
      player.hand.push(remove(player.prizes, choice.index));
      state.motion?.push({ kind: 'prize', player: player.index, index: choice.index });
    }
  }
  const goals = state.players.map(p => Number(!p.prizes.length) + Number(!field(state.players[1 - p.index]).length));
  if (goals[0] || goals[1]) {
    state.result = { winner: goals[0] === goals[1] ? null : Number(goals[1] > goals[0]), reason: 'knockout' };
    return;
  }
  if (state.tiebreaker && state.players[0].prizes.length !== state.players[1].prizes.length) {
    state.result = { winner: Number(state.players[1].prizes.length < state.players[0].prizes.length), reason: 'tiebreaker' };
    return;
  }
  for (const index of [1 - state.current, state.current]) {
    const player = state.players[index];
    if (!player.active) {
      const choice = yield* choose(player, 'promote', benched(player).map(unit => unitChoice(unit)));
      switchActive(state, player, choice.target);
    }
  }
}

function legalActions(r) {
  const { state, p, q } = r;
  const actions = [{ kind: 'end' }];
  for (const [index, id] of p.hand.entries()) {
    const card = cards[id];
    const action = { kind: 'play', card: id, index };
    const talonflameEntry = id === 'DLR/88' && field(p).some(u => cardOf(u).type === 'Colorless' && cardOf(u).prizeValue === 3);
    if (basic(id) || talonflameEntry) {
      for (const slot of openBenchSlots(p)) actions.push({ ...action, kind: 'bench', slot });
    }
    if (card.kind === 'pokemon' && card.stage) {
      for (const target of field(p).filter(unit => canNormallyEvolve(state, p, unit, id) && !evolutionLocked(state, p, unit))) {
        actions.push({ ...action, kind: 'evolve', target });
      }
    }
    if (energy(id) && !state.attached && !(card.aceSpec && field(q).some(u => u.stack.at(-1) === 'SFA/40' && u.tool && !historicalAbilityDisabled(state,u)))) {
      for (const target of field(p).filter(u=>(id!=='FST/244'||cardOf(u).fusionStrike)&&(id!=='BST/140'||cardOf(u).rapidStrike))) actions.push({ ...action, kind: 'attach', target });
    }
    const aceLocked = card.aceSpec && field(q).some(u => u.stack.at(-1) === 'SFA/40' && u.tool && !historicalAbilityDisabled(state,u));
    if (card.kind === 'Tool' && !aceLocked) {
      for (const target of field(p).filter(unit => !unit.tool)) actions.push({ ...action, kind: 'tool', target });
    }
    if (card.kind === 'Stadium' && !aceLocked && !state.playedStadium && cards[state.stadium?.id]?.rule !== card.rule) actions.push({ ...action, kind: 'stadium' });
    const trainer = trainers[card.rule];
    const trainerWindow = (card.kind === 'Item' && !hasMiniTurnEffect(p, 'itemLock', state.turn)) ||
      (card.kind === 'Supporter' && !state.supporter && state.turn !== 1);
    if (trainer && trainerWindow && !aceLocked && trainer.legal(r)) actions.push(action);
  }
  for (const target of field(p)) {
    const id = target.stack.at(-1);
    const ability = abilities[id];
    if(target.tool==='SIT/156'&&pokemonV(target)&&!p.vstarUsed&&p.deck.length)actions.push({kind:'ability',card:'SIT/156',target});
    if (!(state.stadium?.id === 'DRI/180' && cardOf(target).type === 'Colorless') && !historicalAbilityDisabled(state,target) && ability && !ability.onPlay && (ability.repeatable || target.usedTurn !== state.turn) && ability.legal(r, target)) actions.push({ kind: 'ability', card: id, target });
  }
  const stadium = stadiums[state.stadium?.id];
  if (stadium && !state.usedStadium.has(state.stadium.id) && stadium.legal(r)) actions.push({ kind: 'useStadium', card: state.stadium.id });
  if (!state.retreated && canAttackOrRetreat(p.active) && !miniRetreatLocked(state, p.active) && benched(p).length) {
    for (const payment of retreatPayments(p.active, state)) {
      for (const target of benched(p)) actions.push({ kind: 'retreat', target, payment });
    }
  }
  if ((state.turn !== 1 || p.active.stack.at(-1)==='BRS/45') && canAttackOrRetreat(p.active)) {
    if(state.turn!==1&&p.active.tool==='PAR/178'&&!miniAttackLocked(p.active,99,state.turn)&&!missingEnergy(p.active,'C',state,true))
      actions.push({kind:'attack',card:'PAR/178',copyCard:'PAR/178',attackIndex:0,attack:cards['PAR/178'].attacks[0],target:q.active});
    if(state.turn!==1&&p.active.tool==='PAR/177'&&!miniAttackLocked(p.active,99,state.turn)&&!missingEnergy(p.active,'C',state,true))
      actions.push({kind:'attack',card:'PAR/177',copyCard:'PAR/177',attackIndex:0,attack:cards['PAR/177'].attacks[0],target:q.active});
    if(state.turn!==1&&p.active.tool==='PAF/90'&&q.prizes.length===1&&!miniAttackLocked(p.active,99,state.turn)&&!missingEnergy(p.active,'CCC',state,true))
      actions.push({kind:'attack',card:'PAF/90',copyCard:'PAF/90',attackIndex:0,attack:cards['PAF/90'].attacks[0],target:q.active});
    const id = p.active.stack.at(-1);
    for (const [attackIndex, attack] of cards[id].attacks.entries()) {
      if(id==='SCR/128'&&attackIndex===0&&state.turn===2)continue;
      if(state.turn===1&&!(id==='BRS/45'&&attackIndex===0))continue;
      if (!(id==='PGO/20'&&attackIndex===1&&q.prizes.length!==1) && !(id==='EVS/83'&&attackIndex===0&&p.yogaLoopTurn===p.turns-1) && !miniAttackLocked(p.active, attackIndex, state.turn) && (id === 'LOR/50' && p.lostZone.length >= 4 || !missingEnergy(p.active, attack.cost, state)) && (id !== 'FST/114' || attackIndex !== 0 || benched(p).some(u=>cardOf(u).fusionStrike&&cardOf(u).attacks.some(at=>at.name!=='Cross Fusion Strike'))) && (id !== 'LOR/70' || p.lostZone.length >= 10) && (id !== 'LOR/131' || attackIndex !== 1 || (p.lostZone.length >= 10 && !p.vstarUsed))) {
        actions.push({ kind: 'attack', card: id, attackIndex, attack, target: q.active });
      }
      if (id === '30C/66') {
        for (const unit of benched(p).filter(u => u.stack.at(-1) !== '30C/66')) {
          const copyCard = unit.stack.at(-1);
          for (const [attackIndex, attack] of cards[copyCard].attacks.entries()) {
            if (!miniAttackLocked(p.active, attackIndex, state.turn) && !missingEnergy(p.active, attack.cost, state)) {
              actions.push({ kind: 'attack', card: id, copyCard, attackIndex, attack, target: q.active });
            }
          }
        }
      }
    }
  }
  return actions;
}

function* apply(r, action) {
  const { state, p, q } = r;
  const { kind, card, index, target } = action;
  r.source = card ?? null;
  switch (kind) {
    case 'bench': {
      const placed = bench(state, p, remove(p.hand, index), action.slot);
      if(card==='SSP/56' && state.stadium){
        const use=yield* r.choose(p,'entryAbility',[{kind:'confirm'}],{optional:true});
        if(use){
          state.motion?.push({kind:'abilityUsed',player:placed.owner,unit:placed.id});
          const previous=state.stadium;
          state.players[previous.owner].discard.push(previous.id);
          state.stadium=null;
          yield* reconcileBenches(state,previous.owner);
        }
      }
      const entry = abilities[card];
      if (!(state.stadium?.id === 'DRI/180' && cards[card].type === 'Colorless') && !historicalAbilityDisabled(state,placed) && entry?.onPlay && entry.legal(r, placed)) {
        const use = yield* r.choose(p, 'entryAbility', [{ kind: 'confirm' }], { optional: true });
        if (use) {state.motion?.push({kind:'abilityUsed',player:placed.owner,unit:placed.id});yield* entry.run(r, placed);}
      }
      if (card === 'BRS/126' && state.stadium?.id !== 'DRI/180' && benched(q).length) {
        const use = yield* r.choose(p, 'cyclone', [{ kind: 'confirm' }], { optional: true });
        if (use) {
          state.motion?.push({kind:'abilityUsed',player:placed.owner,unit:placed.id});
          const pick = yield* r.pickUnits(q, 'forcedSwitch', benched(q));
          r.switch(q, pick.target);
        }
      }
      break;
    }
    case 'evolve': yield* evolve(r, target, remove(p.hand, index), true); break;
    case 'attach':
      state.attached = true;
      r.attach(target, remove(p.hand, index));
      if (card === 'PAL/190' && target!==p.active) r.switch(p,target);
      if (card === 'SSP/191') r.draw(p, 4);
      if (card === 'POR/88' && cardOf(target).type === 'Psychic') {
        for (let i = 0; i < 2 && r.space(p); i++) {
          const pick = yield* r.pickCards(p, 'searchBench', 'deck', id => basic(id) && cards[id].type === 'Psychic', true);
          if (!pick) break;
          r.bench(p, remove(p.deck, pick.index));
        }
        r.shuffle(p.deck);
      }
      break;
    case 'tool': target.tool = remove(p.hand, index);state.motion?.push({kind:'cardPlaced',player:p.index});if(['TEF/140','PAR/159'].includes(target.tool)&&cardOf(target).ancient&&state.stadium?.id!=='TWM/153')clearMiniConditions(target);break;
    case 'stadium': {
      const previous = state.stadium;
      if (previous) state.players[previous.owner].discard.push(previous.id);
      state.stadium = { id: remove(p.hand, index), owner: p.index };
      state.motion?.push({kind:'cardPlaced',player:p.index});
      state.playedStadium = true;
      if(state.stadium.id==='TWM/149')for(const player of state.players)for(const unit of field(player))if(unit.energy.length)clearMiniConditions(unit);
      yield* reconcileBenches(state, cards[previous?.id]?.rule === 'Area Zero Underdepths' ? previous.owner : p.index);
      break;
    }
    case 'play':
      remove(p.hand, index);
      state.motion?.push({kind:'cardPlaced',player:p.index});
      if (cards[card].kind === 'Supporter') state.supporter = cards[card].rule;
      r.skipTrainerDiscard=false;
      yield* trainers[cards[card].rule].run(r);
      if (/^boss.s orders$/i.test(cards[card].rule)) state.motion?.push({kind:'specialEffect',effect:'bossOrders',player:q.index,unit:q.active?.id});
      if(!r.skipTrainerDiscard)p.discard.push(card);
      break;
    case 'ability':
      state.motion?.push({kind:'abilityUsed',player:target.owner,unit:target.id});
      if(card!=='SIT/156'&&!abilities[card].repeatable)target.usedTurn = state.turn;
      yield* abilities[card].run(r, target);
      break;
    case 'useStadium':
      state.usedStadium.add(card);
      yield* stadiums[card].run(r);
      break;
    case 'retreat':
      state.retreated = true;
      for (const i of action.payment.slice().reverse()) p.discard.push(remove(p.active.energy, i));
      r.switch(p, target);
      break;
    case 'attack':
      state.attackResult = null;
      if (p.active.confused && !r.coin('confusion', p.active)) r.placeCounters(p.active, 30);
      else {
        const run = attacks[action.copyCard ?? card]?.[action.attackIndex];
        const visualEffect=({'ASC/160:1':'phantomDive','TWM/130:1':'phantomDive','LOR/70:0':'lostMine','LOR/131:1':'starRequiem','ASC/16:0':'itchyPollen'})[(action.copyCard ?? card)+':'+action.attackIndex];
        if(visualEffect) state.motion?.push({kind:'specialEffect',effect:visualEffect,player:p.index,unit:p.active.id});
        state.resolvingAttack = true;
        state.attackUser = p.active;
        state.boomerangReturns = [];
        state.handheldFanTriggers = [];
        state.boxDisasterTriggers = [];
        state.luckyHelmetTriggers = [];
        try {
          if (run) yield* run(r, p.active, target, action.attack.damage);
          else r.deal(p.active, target, action.attack.damage);
          if (action.attack.lockAttack) yield* r.lockAttack(target);
          for(const owner of state.luckyHelmetTriggers)r.draw(state.players[owner],2);
          for(const attacker of state.boxDisasterTriggers)if(field(p).includes(attacker))attacker.damage+=80;
          for (const {target: unit, id} of state.boomerangReturns) {
            if (!field(p).includes(unit)) continue;
            const index = p.discard.lastIndexOf(id);
            if (index >= 0) r.attach(unit, remove(p.discard, index), 'discard');
          }
          for (const {attacker, target: holder} of state.handheldFanTriggers) {
            const owner = state.players[holder.owner];
            const opponent = state.players[attacker.owner];
            if (!field(opponent).includes(attacker) || !attacker.energy.length || !benched(opponent).length) continue;
            const picked = yield* choose(owner, 'transferAttached', attacker.energy.map((card,index)=>({kind:'card',card,index,zone:'attached'})), {source:'TWM/150',from:attacker});
            if (!picked) continue;
            const destination = yield* choose(owner, 'accelerate', benched(opponent).map(unit=>unitChoice(unit)), {source:'TWM/150',from:attacker,index:picked.index,energy:attacker.energy[picked.index]});
            if (destination) r.attach(destination.target, remove(attacker.energy,picked.index), attacker.id);
          }
        } finally {
          state.resolvingAttack = false;
          delete state.attackUser;
          delete state.boomerangReturns;
          delete state.handheldFanTriggers;
          delete state.boxDisasterTriggers;
          delete state.luckyHelmetTriggers;
        }
      }
      break;
  }
}

function* opening(state, openingHands) {
  const { openingHandSize: handSize, prizeCount: prizeSize, benchSlots: benchSize } = state.setup;
  const starting = state.players[state.current];
  const second = state.players[1 - state.current];
  for (const player of [starting, second]) {
    shuffle(state, player.deck);
    const prepared = openingHands?.[player.index];
    if (prepared) {
      if (prepared.length !== handSize || !prepared.some(basic)) throw new Error('Invalid opening hand');
      for (const id of prepared) {
        const index = player.deck.indexOf(id);
        if (index < 0) throw new Error('Opening card missing from deck');
        player.hand.push(remove(player.deck, index));
      }
      state.motion?.push({ kind: 'draw', player: player.index, count: handSize });
    } else draw(state, player, handSize);
  }
  // Resolve shared mulligans together, before either player chooses a starter.
  const order = [starting, second];
  function* reveal(player) {
    if (state.motion && !state.online) {
      yield { player: 0, prompt: 'mulliganReveal', shownBy: player.index,
        revealed: player.hand.slice(), options: [{ kind: 'confirm' }] };
    }
  }
  function redraw(player) {
    player.mulligans++;
    shuffleHandIntoDeck(state, player);
    draw(state, player, handSize);
  }
  function* commitStarter(player) {
    const target = yield* choose(player, 'starter', player.hand.flatMap((id, i) => basic(id) ? [cardChoice(id, i, 'hand')] : []));
    player.active = newUnit(state, player.index, remove(player.hand, target.index));
    state.motion?.push({kind:'cardPlaced',player:player.index});
  }
  while (order.every(player => !player.hand.some(basic))) {
    for (const player of order) yield* reveal(player);
    for (const player of order) redraw(player);
  }
  // A valid starter must be locked before the other hand is revealed.
  const invalid = order.find(player => !player.hand.some(basic));
  if (invalid) {
    const valid = state.players[1 - invalid.index];
    yield* commitStarter(valid);
    while (!invalid.hand.some(basic)) {
      yield* reveal(invalid);
      redraw(invalid);
    }
    yield* commitStarter(invalid);
  } else {
    // Collect both choices before placing either active Pokémon.
    const choices = [];
    for (const player of order) {
      const target = yield* choose(player, 'starter', player.hand.flatMap((id, i) => basic(id) ? [cardChoice(id, i, 'hand')] : []));
      choices.push(target);
    }
    for (let i = 0; i < order.length; i++) {
      const player = order[i];
      player.active = newUnit(state, player.index, remove(player.hand, choices[i].index));
      state.motion?.push({kind:'cardPlaced',player:player.index});
    }
  }
  for (const player of order) {
    while (benched(player).length < benchSize) {
      const options = player.hand.flatMap((id, i) => basic(id)
        ? openBenchSlots(player).map(slot => ({ ...cardChoice(id, i, 'hand'), slot }))
        : []);
      const choice = yield* choose(player, 'openingBench', options, { optional: true });
      if (!choice) break;
      bench(state, player, remove(player.hand, choice.index), choice.slot);
    }
    player.prizes.push(...player.deck.splice(0, prizeSize));
  }
  for (const player of [starting, second]) {
    const n = state.players[1 - player.index].mulligans - player.mulligans;
    if (n > 0) {
      const choices = Array.from({ length: Math.min(n, player.deck.length) + 1 }, (_, number) => ({ kind: 'draw', number }));
      const action = yield* choose(player, 'mulliganDraw', choices);
      draw(state, player, action.number);
    }
  }
}

// Public progress only: ignore hand/deck cycling and mere switching.
function progressKey(state) {
  return JSON.stringify(state.players.map(p=>[p.prizes.length,
    field(p).map(u=>[u.id,u.stack,u.energy.slice().sort(),u.tool,u.damage]).sort((a,b)=>a[0]-b[0])]));
}
function* playMatch(state, openingHands, prepared = false) {
  if (!prepared) yield* opening(state, openingHands);
  let previousProgress = progressKey(state);
  state.lastProgressTurn = state.turn;
  const markProgress = () => { const key = progressKey(state); if(key !== previousProgress){state.lastProgressTurn=state.turn;previousProgress=key;} };
  while (!state.result) {
    const p = state.players[state.current];
    state.turn++;
    p.turns++;
    for (const player of state.players) {
      expireMiniTurnEffects(player, state.turn);
      for (const unit of field(player)) expireMiniTurnEffects(unit, state.turn);
    }
    Object.assign(state, { attached: false, supporter: null, playedStadium: false, usedStadium: new Set(), retreated: false, lunarUsed: false, abilityEndsTurn:false,tachyonQueue:[] });
    if (!p.deck.length) {
      state.result = { winner: 1 - p.index, reason: 'deck' };
      break;
    }
    draw(state, p, 1);
    const r = rulesFor(state);
    let action;
    do {
      action = yield* choose(p, 'action', legalActions(r));
      state.event = null;
      yield* apply(r, action);
      do {
        while(state.tachyonQueue?.length&&!state.result){
          const u=state.tachyonQueue.shift();
          if(!field(p).includes(u)||u!==p.active||u.tachyonTurn===state.turn||historicalAbilityDisabled(state,u))continue;
          const picked=yield* choose(p,'tachyon',field(r.q).map(target=>unitChoice(target)),{source:'PAR/89',optional:true,force:true});
          if(picked){u.tachyonTurn=state.turn;r.placeCounters(picked.target,20);}
        }
        yield* settleKnockouts(state);
      }while(state.tachyonQueue?.length&&!state.result);
      markProgress();
    } while (!state.result && !state.abilityEndsTurn && !['attack', 'end'].includes(action.kind));
    if (state.result) break;
    if (state.stadium?.id !== 'TWM/153' && p.active?.tool === 'SFA/63') {
      const pick = yield* r.pickCards(p, 'recoverEnergy', 'discard', id => r.basicEnergy(id), true);
      if (pick) r.attach(p.active, remove(p.discard, pick.index), 'discard');
    }
    for (const unit of field(p)) {
      const ignition = unit.energy.filter(id => id === 'WHT/86');
      r.discardAttached(unit, ignition);
      unit.energy = unit.energy.filter(id => id !== 'WHT/86');
    }
    for(const u of field(p))if(['PAR/177','PAR/178','PAF/90'].includes(u.tool)){p.discard.push(u.tool);u.tool=null;}
    for(const player of state.players)for(const u of field(player))if(u.tool==='SIT/155'&&state.stadium?.id!=='TWM/153'&&u.damage>0&&remainingHp(state,u)>0&&remainingHp(state,u)<=30){u.damage=Math.max(0,u.damage-120);player.discard.push(u.tool);u.tool=null;}
    if(state.extraYogaTurn){
      state.extraYogaTurn=false;
      // The next personal turn is now immediate; the opponent's next turn
      // is postponed. Preserve effects scheduled for those two turns.
      for(const subject of state.players.flatMap(player=>[player,...field(player)])){
        for(const e of subject.turnEffects??[]){
          if(e.turn===state.turn+1)e.turn++;
          else if(e.turn===state.turn+2)e.turn--;
        }
      }
      markProgress();continue;
    }
    state.inCheckup = true;
    checkMiniConditions(state.players.map(player => player.active).filter(Boolean), state.turn, state.current, r.coin,
      (condition, damage, unit) => state.motion?.push({ kind: 'conditionDamage', condition, damage, unit: unit.id, name: cardOf(unit).name }),
      unit=>10+20*Number(field(state.players[1-unit.owner]).some(u=>u.stack.at(-1)==='LOR/123'&&!historicalAbilityDisabled(state,u)))+50*Number(state.players[1-unit.owner].active?.stack.at(-1)==='PR-SV/149'&&!historicalAbilityDisabled(state,state.players[1-unit.owner].active)));
    yield* settleKnockouts(state);
    state.inCheckup = false;
    markProgress();
    state.current = 1 - state.current;
  }
  return state.result;
}

// Only ordinary knockout prize awards with no remaining choice are automatic.
export function automaticFinalPrizeIndex(decision) {
  return decision?.prompt==='prize'&&decision.context?.finalPrize===true&&decision.options.length&&decision.options.every(a=>a.kind==='prize')
    ? decision.options.length-1 : -1;
}

export function createMiniTcgMatch(deckIds, { random = Math.random, first = 0, tiebreaker = false, captureMotion = false, openingHands, online = false, deckLists, format = 'mini', tutorialScenario = null, historical = false, legacyRules = false } = {}) {
  if (!['mini', 'standard'].includes(format)) throw new Error('Unknown TCG format');
  const normalSetup = format === 'standard' ? STANDARD_TCG_SETUP : MINI_TCG_SETUP;
  const setup = normalSetup;
  const benchSize = setup.benchSlots;
  if(historical&&(format!=='standard'||online||tutorialScenario||deckLists||tiebreaker))throw new Error('Historical training is local only');
  const pool = historical ? HISTORICAL_TRAINING_DECKS : format === 'standard' ? STANDARD_TCG_DECKS : MINI_DECKS;
  const decks = deckIds.map(id => pool.find(deck => deck.id === id));
  if (decks.length !== 2 || decks.some(d => !d) || ![0, 1].includes(first)) throw new Error('Choose two supported decks and a starting player');
  if (format === 'standard' && !deckLists) deckLists = decks.map(deck => Object.entries(deck.cards).flatMap(([id,n]) => Array(n).fill(id)));
  if (format === 'standard' && (!Array.isArray(deckLists) || deckLists.length !== 2 || deckLists.some(list => !Array.isArray(list) || list.length !== 60 || list.some(id => !cards[id]) || !list.some(basic)))) throw new Error('Standard TCG requires two supported 60-card deck lists');
  const state = {
    turn: 0, nextId: 1, current: first, random, tiebreaker, online, result: null, stadium: null, format, setup,
    legacyRules, motion: captureMotion ? [] : null, ...(historical?{historical:true}:{}),
    players: decks.map((deck, index) => ({
      index, deckId: deck.id, active: null, bench: Array(benchSize).fill(null), hand: [], discard: [], lostZone: [], prizes: [],
      deck: deckLists ? deckLists[index].slice() : Object.entries(deck.cards).flatMap(([id, n]) => Array(n).fill(id)),
      turns: 0, mulligans: 0, knownBottom: [], knownTop: [],
    })),
  };
  if (tutorialScenario) {
    if (online || format !== 'standard' || tiebreaker || openingHands) throw new Error('Tutorial scenarios are local Standard matches only');
    const scenario = tutorialScenario;
    if (!Number.isInteger(scenario.turn) || scenario.turn < 0 || !Array.isArray(scenario.players) || scenario.players.length !== 2) throw new Error('Invalid tutorial scenario');
    state.turn = scenario.turn;
    state.stadium = scenario.stadium ? {...scenario.stadium} : null;
    if (state.stadium && (cards[state.stadium.id]?.kind !== 'Stadium' || ![0,1].includes(state.stadium.owner))) throw new Error('Invalid tutorial stadium');
    for (const p of state.players) {
      const input = scenario.players[p.index];
      const validate = (ids, predicate = id => Boolean(cards[id])) => {
        if (!Array.isArray(ids) || ids.some(id => !predicate(id))) throw new Error('Invalid tutorial cards');
        return ids.slice();
      };
      const unit = spec => {
        if (!spec) return null;
        const stack = validate(spec.stack, id => cards[id]?.kind === 'pokemon');
        if (!stack.length || !Number.isInteger(spec.damage ?? 0) || (spec.damage ?? 0)<0) throw new Error('Invalid tutorial Pokémon');
        const u = newUnit(state,p.index,stack[0]);
        u.stack=stack;u.energy=validate(spec.energy??[],energy);u.damage=spec.damage??0;
        if(spec.tool){if(cards[spec.tool]?.kind!=='Tool')throw new Error('Invalid tutorial tool');u.tool=spec.tool;}
        for(const condition of spec.conditions??[])applyMiniCondition(u,condition,state.turn);
        u.putOnTurn=0;
        return u;
      };
      p.active=unit(input.active);
      if(!p.active || !Array.isArray(input.bench??[]) || (input.bench??[]).length>benchSize) throw new Error('Invalid tutorial field');
      (input.bench??[]).forEach((spec,i)=>{p.bench[i]=unit(spec);});
      for(const zone of ['hand','discard','deck','prizes','lostZone'])p[zone]=validate(input[zone]??[]);
      if(!p.deck.length||!p.prizes.length||p.prizes.length>setup.prizeCount)throw new Error('Invalid tutorial deck or prizes');
      p.turns=Math.floor(state.turn/2);
    }
  }
  const flow = playMatch(state, openingHands, Boolean(tutorialScenario));
  let step = flow.next();
  return {
    state,
    takeMotion() { return state.motion?.splice(0) ?? []; },
    get decision() { return step.done ? null : step.value; },
    dispatch(index) {
      if (step.done) throw new Error('Match is finished');
      if (!Number.isInteger(index) || !step.value.options[index]) throw new RangeError('Invalid decision');
      step = flow.next(index);
      return this.decision;
    },
  };
}
