import { chooseMiniTcgStarter, dealMiniTcgOpeningHand, isBasicMiniPokemon } from './mini-tcg-setup.js';

const { cards } = globalThis.MESEngine;
const energyTypes = { HS116: 'fire', HS117: 'water' };
const ACTIVE = -1;

function stack(card, changedOn = 0) {
  return { cards: [card], energy: [], damage: 0, changedOn };
}

function top(target) {
  return cards[target.cards.at(-1).cardId];
}

function at(player, slot) {
  return slot === ACTIVE ? player.active : player.bench[slot];
}

function playFromHand(player, id) {
  const index = player.hand.findIndex(card => card.id === id);
  return player.hand.splice(index, 1)[0];
}

function finish(state, winner, reason) {
  state.phase = 'finished';
  state.winner = winner;
  state.endReason = reason;
}

function startTurn(state, seat) {
  state.phase = 'turn';
  state.turn = seat;
  state.turnNumber++;
  state.energyAttached = false;
  const player = state.players[seat];
  if (player.deck.length === 0) {
    finish(state, 1 - seat, 'empty-deck');
    return;
  }
  player.hand.push(player.deck.shift());
}

export function createMiniTcgGame(deckIds, first = 0, random = Math.random) {
  if (!Array.isArray(deckIds) || deckIds.length !== 2 || (first !== 0 && first !== 1)) {
    throw new RangeError('Two Mini-TCG decks and a valid first player are required');
  }
  return {
    first,
    turn: first,
    phase: 'setup',
    turnNumber: 0,
    energyAttached: false,
    players: deckIds.map(deckId => dealMiniTcgOpeningHand(deckId,random)),
    lastAttack: null,
    winner: null,
    endReason: null
  };
}

function playActions(state, player) {
  const occupied = [[ACTIVE, player.active], ...player.bench.map((target,slot) => [slot,target])]
    .filter(([,target]) => target !== null);
  const empty = player.bench.flatMap((target,slot) => target === null ? [slot] : []);
  const out = [];
  for (const card of player.hand) {
    const definition = cards[card.cardId];
    if (isBasicMiniPokemon(card)) {
      for (const slot of empty) out.push({ kind:'bench', card:card.id, slot });
    }
    for (const [slot,target] of occupied) {
      if (!state.energyAttached && Object.hasOwn(energyTypes,card.cardId)) {
        out.push({ kind:'attach', card:card.id, slot });
      }
      if (state.turnNumber >= 3 && target.changedOn < state.turnNumber &&
          definition?.from === target.cards.at(-1).cardId) {
        out.push({ kind:'evolve', card:card.id, slot });
      }
      if (card.cardId === 'Trank' && target.damage > 0) {
        out.push({ kind:'potion', card:card.id, slot });
      }
      if (card.cardId === 'Tausch' && slot !== ACTIVE) {
        out.push({ kind:'switch', card:card.id, slot });
      }
    }
  }
  if (state.turnNumber > 1) {
    const attacker = top(player.active);
    const available = player.active.energy.filter(card => energyTypes[card.cardId] === attacker.type).length;
    attacker.attacks.forEach((attack,index) => {
      if (available >= attack.cost) out.push({ kind:'attack', index });
    });
  }
  out.push({ kind:'end' });
  return out;
}

export function miniTcgLegalActions(state, seat) {
  if ((seat !== 0 && seat !== 1) || state.phase === 'finished') return [];
  const player = state.players[seat];
  if (state.phase === 'setup') {
    if (!player.starterChoices) return [];
    return player.starterChoices.length
      ? player.starterChoices.map(card => ({ kind:'starter', card }))
      : [{ kind:'redraw' }];
  }
  if (state.phase === 'promote') {
    return seat === 1 - state.turn
      ? player.bench.flatMap((target,slot) => target ? [{ kind:'promote', slot }] : [])
      : [];
  }
  if (seat !== state.turn) return [];
  if (state.phase === 'prize') return player.prizes.map((_,index) => ({ kind:'prize', index }));
  return playActions(state,player);
}

function attackWith(state, seat, index, random) {
  const attacker = state.players[seat].active;
  const opponent = state.players[1 - seat];
  const defender = opponent.active;
  const attack = top(attacker).attacks[index];
  const coinEffect = attack.effect === 'coinBonus' || attack.effect === 'coinFail';
  const heads = coinEffect ? random() < 0.5 : null;
  let damage = attack.damage;
  if (attack.effect === 'coinBonus' && heads) damage += attack.value;
  if (attack.effect === 'coinFail' && !heads) damage = 0;
  defender.damage += damage;
  const knockout = defender.damage >= top(defender).hp;
  state.lastAttack = { seat, name:attack.name, damage, heads, knockout };
  if (knockout) {
    opponent.discard.push(...defender.cards,...defender.energy);
    opponent.active = null;
    state.phase = 'prize';
  } else {
    startTurn(state,1 - seat);
  }
}

export function applyMiniTcgAction(state, seat, request, random = Math.random) {
  if (!request || typeof request !== 'object') return false;
  const action = miniTcgLegalActions(state,seat)
    .find(legal => Object.keys(legal).every(key => legal[key] === request[key]));
  if (!action) return false;
  const player = state.players[seat];
  switch (action.kind) {
    case 'redraw':
      state.players[seat] = dealMiniTcgOpeningHand(player.deckId,random);
      break;
    case 'starter': {
      const ready = chooseMiniTcgStarter(player,action.card);
      state.players[seat] = { ...ready, active:stack(ready.active) };
      if (state.players.every(p => p.active)) startTurn(state,state.first);
      break;
    }
    case 'bench':
      player.bench[action.slot] = stack(playFromHand(player,action.card),state.turnNumber);
      break;
    case 'attach':
      at(player,action.slot).energy.push(playFromHand(player,action.card));
      state.energyAttached = true;
      break;
    case 'evolve': {
      const target = at(player,action.slot);
      target.cards.push(playFromHand(player,action.card));
      target.changedOn = state.turnNumber;
      break;
    }
    case 'potion': {
      const target = at(player,action.slot);
      target.damage = Math.max(0,target.damage - 30);
      player.discard.push(playFromHand(player,action.card));
      break;
    }
    case 'switch':
      [player.active,player.bench[action.slot]] = [player.bench[action.slot],player.active];
      player.discard.push(playFromHand(player,action.card));
      break;
    case 'attack':
      attackWith(state,seat,action.index,random);
      break;
    case 'prize':
      player.hand.push(player.prizes.splice(action.index,1)[0]);
      if (!player.prizes.length) finish(state,seat,'prizes');
      else if (!state.players[1 - seat].bench.some(Boolean)) finish(state,seat,'no-pokemon');
      else state.phase = 'promote';
      break;
    case 'promote':
      player.active = player.bench[action.slot];
      player.bench[action.slot] = null;
      startTurn(state,seat);
      break;
    case 'end':
      startTurn(state,1 - seat);
      break;
  }
  return true;
}
