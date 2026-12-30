import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MINI_DECKS, MINI_DECK_CARDS } from '../site/src/mini-tcg-catalog.js';
import { chooseMiniTcgAction } from '../site/src/mini-tcg-opponent.js';
import { resolveMiniDecks } from '../site/src/mini-tcg-play-options.js';
import { attackDamage, createMiniTcgMatch, damageAmount, energyUnits, maxHp, miniHandRestriction, missingEnergy, retreatCost, retreatPayments } from '../site/src/mini-tcg-match.js';
import { attacks, stadiums, trainers } from '../site/src/mini-tcg-match-effects.js';
import { miniCardActionAreas, miniStadiumEffectArea } from '../site/src/mini-tcg-card-areas.js';
import { applyMiniCondition, canAttackOrRetreat, checkMiniConditions, clearMiniConditions } from '../site/src/mini-tcg-conditions.js';
import { applyMiniTurnEffect, hasMiniTurnEffect, miniTurnEffects } from '../site/src/mini-tcg-turn-effects.js';

function complete(flow) {
  for (const _ of flow) { /* These effects do not require a choice. */ }
}
const unit = (id, owner, energy = []) => ({ owner, stack: [id], energy, damage: 0 });
const makeRules = (p, q, shuffled = []) => ({
  p, q, cards: MINI_DECK_CARDS,
  pokemon: id => MINI_DECK_CARDS[id].kind === 'pokemon',
  *reveal() {},
  takeDeckCards(player, count, fromBottom) { return player.deck.splice(fromBottom ? -count : 0, count); },
  shuffle(cards) { shuffled.push([...cards]); cards.reverse(); },
  shuffleHand(player) { player.deck.push(...player.hand.splice(0)); this.shuffle(player.deck); },
  draw(player, count) { player.hand.push(...player.deck.splice(0, count)); },
  deal(source, target, amount, options) { target.damage += amount; target.options = options; },
  benched: player => player.bench,
  cardOf: u => MINI_DECK_CARDS[u.stack.at(-1)],
});

test('all eight approved lists have 30 cards, exact German card images, and the correct Solrock', () => {
  assert.equal(MINI_DECKS.length, 8);
  assert.equal(new Set(MINI_DECKS.flatMap(deck => Object.keys(deck.cards))).size, 93);
  const bugClub = MINI_DECKS.find(deck => deck.id === 'bug-out');
  assert.equal(bugClub.cards['DRI/168'], 1);
  assert.equal(bugClub.cards['WHT/86'], undefined);
  for (const deck of MINI_DECKS) {
    assert.equal(Object.values(deck.cards).reduce((n, count) => n + count, 0), 30);
    for (const id of Object.keys(deck.cards)) {
      assert.match(MINI_DECK_CARDS[id].image, /_DE_LG\.png$/);
      assert.match(MINI_DECK_CARDS[id].source, /\/cards\/de\//);
    }
  }
  assert.equal(MINI_DECKS.find(d => d.id === 'solrock').cards['MEG/75'], 2);
  assert.ok(!Object.hasOwn(MINI_DECKS.find(d => d.id === 'darkness').cards, 'BRS/147'));
  assert.equal(MINI_DECK_CARDS['DLR/75'].evolvesFrom, 'Hakamo-o');
});

test('Lilly always shuffles as the last card, draws six at three prizes, and stops at the end of the deck', () => {
  for (const size of [3, 9]) {
    const shuffled = [];
    const p = { hand: [], deck: Array.from({ length: size }, (_, i) => i), prizes: [0, 1, 2] };
    complete(trainers["Lillie's Determination"].run(makeRules(p, {}, shuffled)));
    assert.equal(shuffled.length, 1);
    assert.equal(p.hand.length, Math.min(size, 6));
    assert.equal(p.hand[0], size - 1);
  }
});

test('Copycat can shuffle the hand and draw zero, Kofu needs two other cards, Ultra Ball needs a deck', () => {
  const p = { hand: ['HS/120', 'HS/120'], deck: ['MEG/75'] };
  const r = makeRules(p, { hand: [] });
  complete(trainers.Copycat.run(r));
  assert.equal(p.deck.length, 3);
  assert.equal(p.hand.length, 0);
  assert.equal(trainers.Kofu.legal({ p: { hand: ['SCR/138', 'HS/115'] } }), false);
  assert.equal(trainers.Kofu.legal({ p: { hand: ['SCR/138', 'HS/115', 'DLR/6'] } }), true);
  assert.equal(trainers['Ultra Ball'].legal({ p: { deck: [], hand: ['BRS/150', 'DLR/6', 'HS/115'] } }), false);
});

test('Bug Out damages for matching attacks but returns every revealed Pokémon, including nonmatching Pokémon', () => {
  const p = { deck: ['ASC/198', 'DLR/27', 'DLR/3', 'DLR/58', 'DLR/28', 'DLR/6', 'HS/115', 'JTG/146'], discard: [] };
  const attacker = unit('DLR/3', 0);
  const defender = unit('MEG/75', 1);
  const shuffled = [];
  complete(attacks['DLR/3'][1](makeRules(p, {}, shuffled), attacker, defender));
  assert.equal(defender.damage, 150);
  assert.deepEqual(p.discard, ['HS/115', 'JTG/146']);
  assert.equal(shuffled.length, 1);
  assert.ok(p.deck.includes('DLR/27') && p.deck.includes('DLR/28'));
});

test('Solrock needs a benched Lunatone and ignores weakness and resistance', () => {
  const attacker = unit('MEG/75', 0);
  const defender = unit('BRS/126', 1);
  const p = { active: attacker, bench: [] };
  const r = makeRules(p, {});
  complete(attacks['MEG/75'][0](r, attacker, defender, 70));
  assert.equal(defender.damage, 0);
  p.bench.push(unit('MEG/74', 0));
  complete(attacks['MEG/75'][0](r, attacker, defender, 70));
  assert.equal(defender.damage, 70);
  assert.deepEqual(defender.options, { ignoreWeakness: true, ignoreResistance: true });
});

test('one Luminous Energy cannot pay two symbols, and Ignition only triples on an evolution', () => {
  const dragon = unit('DLR/75', 0, ['PAL/191', 'HS/120']);
  assert.equal(missingEnergy(dragon, 'LFC'), 1);
  assert.equal(missingEnergy(dragon, 'LF'), 0);
  dragon.energy.push('PAL/191');
  assert.equal(missingEnergy(dragon, 'LF'), 1);
  assert.equal(energyUnits(dragon, 'WHT/86'), 'CCC');
  assert.equal(energyUnits(unit('DLR/6', 0), 'WHT/86'), 'C');
});

test('Gravity Mountain reduces phase two HP, and weakness only applies in the Active Spot', () => {
  const attacker = unit('MEG/72', 0);
  const defender = unit('BRS/120', 1);
  const state = { stadium: { id: 'SSP/177' }, players: [{ active: attacker }, { active: defender }], turn: 2 };
  applyMiniTurnEffect(state.players[0], 'fightingDamageBonus', 2, { amount: 30 });
  assert.equal(maxHp(state, unit('BRS/8', 0)), 160);
  assert.equal(maxHp(state, unit('BRS/7', 0)), 100);
  assert.equal(damageAmount(state, attacker, defender, 10), 80);
  state.players[1].active = null;
  assert.equal(damageAmount(state, attacker, defender, 10), 10);
});

test('first turn rules advance through complete openings and apply equally to any deck pair', () => {
  const match = createMiniTcgMatch(['fire', 'dragon']);
  for (let i = 0; i < 30 && match.decision?.prompt !== 'action'; i++) match.dispatch(0);
  const { state, decision } = match;
  assert.equal(state.turn, 1);
  assert.deepEqual(state.players.map(p => p.prizes.length), [3, 3]);
  assert.deepEqual(state.players.map(p => p.bench.length), [3, 3]);
  assert.ok(decision.options.every(a => a.kind !== 'attack' && MINI_DECK_CARDS[a.card]?.kind !== 'Supporter'));
});

test('Screech applies on the next own turn, and Fade Out returns the full stack and attachments', () => {
  const miniras = unit('30C/110', 0);
  const wadribie = unit('DLR/6', 0, ['HS/115']);
  const defender = unit('MEG/75', 1);
  const p = { active: miniras, hand: [] };
  const r = makeRules(p, {});
  r.state = { turn: 4 };
  r.affect = (subject, kind, { turn, amount }) => applyMiniTurnEffect(subject, kind, turn, { amount });
  complete(attacks['30C/110'][0](r, miniras, defender));
  assert.deepEqual(miniTurnEffects(defender, 6).map(({ kind, amount }) => [kind, amount]), [['attackDamageTaken', 30]]);
  p.active = wadribie;
  r.returnUnit = (player, attacker, zone) => {
    player.active = null;
    player[zone].push(...attacker.stack, ...attacker.energy);
  };
  complete(attacks['DLR/6'][0](r, wadribie, defender, 10));
  assert.equal(defender.damage, 10);
  assert.deepEqual(p.hand, ['DLR/6', 'HS/115']);
  assert.equal(p.active, null);
});

test('the Bug Club cannot pay off-type costs, while Leucht-Energie can power Skelabra', () => {
  const bugOut = Object.keys(MINI_DECKS.find(d => d.id === 'bug-out').cards).filter(id => MINI_DECK_CARDS[id].kind.includes('Energy'));
  const psychic = MINI_DECKS.find(d => d.id === 'psychic').cards;
  assert.equal(psychic['HS/119'], 3);
  assert.equal(psychic['PAL/191'], 2);
  assert.equal(psychic['POR/88'], 2);
  assert.ok(missingEnergy(unit('DLR/28', 0, bugOut), 'WCC') > 0);
  assert.ok(missingEnergy(unit('DLR/58', 0, bugOut), 'D') > 0);
  assert.ok(missingEnergy(unit('PBL/9', 0, bugOut), 'R') > 0);
  assert.equal(missingEnergy(unit('TWM/38', 0, ['PAL/191']), 'R'), 0);
  assert.equal(missingEnergy(unit('TWM/38', 0, ['PAL/191', 'POR/88']), 'R'), 1);
});

function controlledTurn(configure, tiebreaker = false, captureMotion = false) {
  let seed = 21843;
  const match = createMiniTcgMatch(['fire', 'solrock'], {
    first: 1, tiebreaker, captureMotion, random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
  });
  while (match.state.turn === 0) {
    const pass = match.decision.options.findIndex(o => o.kind === 'pass');
    match.dispatch(Math.max(0, pass));
  }
  assert.equal(match.decision.player, 1);
  configure(...match.state.players);
  pickAction(match, a => a.kind === 'end');
  assert.equal(match.decision.player, 0);
  return match;
}

function pickAction(match, predicate) {
  const choice = match.decision.options.findIndex(predicate);
  assert.ok(choice >= 0, 'Expected a legal action');
  match.dispatch(choice);
}

test('damage records the attacker bonus, weakness or resistance, then the defending bonus in that order', () => {
  const attacker = unit('MEG/72', 0);
  const defender = unit('BRS/120', 1);
  const state = { players: [{ active: attacker }, { active: defender }], turn: 4 };
  applyMiniTurnEffect(state.players[0], 'fightingDamageBonus', 4, { amount: 30 });
  applyMiniTurnEffect(defender, 'attackDamageTaken', 4, { amount: 30 });
  assert.deepEqual(attackDamage(state, attacker, defender, 40),
    { base: 40, bonus: 30, weakness: 2, resistance: 0, after: 30, total: 170 });
  defender.stack = ['BRS/126'];
  assert.equal(attackDamage(state, attacker, defender, 40).total, 70);
  assert.equal(attackDamage(state, attacker, defender, 40, { ignoreResistance: true }).total, 100);
  assert.equal(attackDamage(state, attacker, defender, 0).total, 0);
  state.players[1].active = null;
  assert.equal(attackDamage(state, attacker, defender, 40).total, 40);
});

test('a retreat pays the chosen energy from the Active Pokémon and consumes the one retreat for the turn', () => {
  const match = controlledTurn(p => {
    p.active = unit('BRS/21', 0, ['HS/116', 'HS/116']);
    p.active.confused = true;
    p.bench = [unit('BRS/126', 0, ['HS/116']), null, null];
  });
  const p = match.state.players[0];
  const previous = p.active;
  const next = p.bench[0];
  const before = p.discard.length;
  pickAction(match, a => a.kind === 'retreat' && a.target === next && a.payment[0] === 1);
  assert.equal(p.active, next);
  assert.equal(p.bench[0], previous);
  assert.equal(previous.energy.length, 1);
  assert.equal(previous.confused, undefined);
  assert.equal(p.discard.length, before + 1);
  assert.ok(match.decision.options.every(a => a.kind !== 'retreat'));

  const ignition = unit('DLR/75', 0, ['WHT/86', 'HS/120']);
  assert.equal(retreatCost(ignition), 2);
  assert.deepEqual(retreatPayments(ignition), [[0]]);
  ignition.tool = 'BLK/79';
  assert.equal(retreatCost(ignition), 0);
  assert.deepEqual(retreatPayments(ignition), [[]]);
});

test('legal cards reflect the Supporter limit, Energy attachment and the age of eligible Pokémon', () => {
  const match = controlledTurn(p => {
    p.turns = 1;
    p.active = { ...unit('BRS/24', 0), putOnTurn: 0, evolvedTurn: -1 };
    p.bench = [unit('BRS/21', 0), null, null];
    p.hand = ['BRS/24', 'BRS/25', 'HS/116', 'HS/116', 'BRS/130', 'BRS/145'];
    p.discard = [];
  });
  const p = match.state.players[0];
  const playable = (kind, id) => match.decision.options.filter(a => a.kind === kind && a.card === id);
  assert.equal(playable('play', 'BRS/145').length, 0);
  assert.equal(playable('play', 'BRS/130').length, 1);
  pickAction(match, a => a.kind === 'bench' && a.card === 'BRS/24');
  assert.deepEqual(playable('evolve', 'BRS/25').map(a => a.target), [p.active]);
  pickAction(match, a => a.kind === 'attach' && a.card === 'HS/116' && a.target === p.active);
  assert.equal(playable('attach', 'HS/116').length, 0);
  p.discard.push('HS/116');
  pickAction(match, a => a.kind === 'play' && a.card === 'BRS/130');
  assert.equal(playable('play', 'BRS/145').length, 0);
});

test('Boreos offers the owner a genuine yes/no choice, then the opponent must select the replacement', () => {
  function setup() {
    return controlledTurn((p, q) => {
      p.hand = ['BRS/126'];
      p.bench = [null, null, null];
      q.active = unit('MEG/75', 1);
      q.bench = [unit('MEG/73', 1), unit('MEG/74', 1), null];
    });
  }
  const skip = setup();
  pickAction(skip, a => a.kind === 'bench' && a.card === 'BRS/126');
  assert.equal(skip.decision.prompt, 'cyclone');
  assert.equal(skip.decision.source, 'BRS/126');
  assert.equal(skip.decision.optional, true);
  pickAction(skip, a => a.kind === 'pass');
  assert.equal(skip.state.players[1].active.stack.at(-1), 'MEG/75');

  const use = setup();
  pickAction(use, a => a.kind === 'bench' && a.card === 'BRS/126');
  pickAction(use, a => a.kind === 'confirm');
  assert.equal(use.decision.player, 1);
  assert.equal(use.decision.prompt, 'forcedSwitch');
  assert.equal(use.decision.source, 'BRS/126');
  assert.equal(use.decision.optional, false);
  assert.ok(use.decision.options.every(a => a.kind === 'target'));
  pickAction(use, a => a.target.stack.at(-1) === 'MEG/74');
  assert.equal(use.state.players[1].active.stack.at(-1), 'MEG/74');
});

test('Resladero can attach zero with an attack but a Trainer recovery must take a first visible card', () => {
  const match = controlledTurn(p => {
    p.active = unit('BRS/127', 0, ['HS/120']);
    p.bench = [unit('BRS/78', 0), null, null];
    p.discard = ['HS/120', 'HS/120'];
  });
  pickAction(match, a => a.kind === 'attack' && a.attackIndex === 0);
  assert.equal(match.decision.prompt, 'accelerate');
  assert.equal(match.decision.optional, true);
  pickAction(match, a => a.kind === 'pass');
  assert.equal(match.state.players[0].discard.length, 2);
  assert.equal(match.state.players[0].bench[0].energy.length, 0);

  const recycle = controlledTurn(p => {
    p.hand = ['BST/124'];
    p.discard = ['HS/120', 'HS/120'];
  });
  pickAction(recycle, a => a.kind === 'play' && a.card === 'BST/124');
  assert.equal(recycle.decision.prompt, 'recycle');
  assert.equal(recycle.decision.optional, false);
  pickAction(recycle, a => a.kind === 'card');
  assert.equal(recycle.decision.optional, true);
  pickAction(recycle, a => a.kind === 'pass');
  assert.ok(recycle.state.players[0].deck.includes('HS/120'));
});

test('a Mini TCG tiebreaker starts with three prizes and ends once a player takes the lead', () => {
  const match = controlledTurn((p, q) => {
    p.active = unit('BRS/126', 0, ['HS/116', 'HS/116', 'HS/116']);
    q.active = unit('MEG/72', 1);
    q.bench = [unit('MEG/74', 1), null, null];
  }, true);
  assert.deepEqual(match.state.players.map(p => p.prizes.length), [3, 3]);
  pickAction(match, a => a.kind === 'attack');
  pickAction(match, a => a.kind === 'prize');
  assert.deepEqual(match.state.result, { winner: 0, reason: 'tiebreaker' });
});

test('a Basic Pokémon goes to the selected Bench space and fills that space only', () => {
  const match = controlledTurn(p => {
    p.active = unit('BRS/21', 0);
    p.bench = [null, null, null];
    p.hand = ['BRS/24', 'HS/116'];
  });
  const options = match.decision.options.filter(a => a.kind === 'bench' && a.card === 'BRS/24');
  assert.deepEqual(options.map(a => a.slot), [0, 1, 2]);
  pickAction(match, a => a.kind === 'bench' && a.card === 'BRS/24' && a.slot === 2);
  const p = match.state.players[0];
  assert.equal(p.bench[0], null);
  assert.equal(p.bench[1], null);
  const target = p.bench[2];
  pickAction(match, a => a.kind === 'attach' && a.card === 'HS/116' && a.target === target);
  assert.deepEqual(target.energy, ['HS/116']);
  assert.deepEqual(p.active.energy, []);
});

test('every supported Pokémon print defines complete, separate card action rectangles', () => {
  for (const [id, card] of Object.entries(MINI_DECK_CARDS)) {
    if (card.kind !== 'pokemon') continue;
    const layout = miniCardActionAreas(id);
    assert.ok(layout, 'Missing printed areas for ' + id);
    assert.equal(layout.attacks.length, card.attacks.length, id);
    assert.equal(Boolean(layout.ability), Boolean(card.ability), id);
    const areas = [...(layout.ability ? [layout.ability] : []), ...layout.attacks, layout.retreat];
    let bottom = 0;
    for (const [x, y, right, nextBottom] of areas) {
      assert.ok(x >= 0 && right <= 100 && x < right && y >= bottom && nextBottom > y && nextBottom <= 100, id);
      bottom = nextBottom;
    }
  }
});

test('conditions use separate poison and burn markers, shared rotation, and the correct recovery windows', () => {
  const p = unit('BRS/21', 0);
  applyMiniCondition(p, 'poison', 4);
  applyMiniCondition(p, 'burn', 4);
  applyMiniCondition(p, 'confused', 4);
  applyMiniCondition(p, 'paralyzed', 4);
  assert.equal(p.confused, undefined);
  assert.equal(canAttackOrRetreat(p), false);
  checkMiniConditions(p, 4, 1, () => true);
  assert.equal(p.damage, 30);
  assert.equal(p.burn, undefined);
  assert.equal(p.paralyzed, true);
  checkMiniConditions(p, 5, 0, () => false);
  assert.equal(p.damage, 40);
  assert.equal(canAttackOrRetreat(p), true);
  applyMiniCondition(p, 'asleep', 6);
  checkMiniConditions(p, 6, 1, () => false);
  assert.equal(canAttackOrRetreat(p), false);
  clearMiniConditions(p);
  assert.ok(!p.asleep && !p.poison);
});

test('Phandra exposes only the top two cards and puts the unchosen card under the deck', () => {
  const match = controlledTurn(p => {
    p.active = unit('TWM/129', 0);
    p.deck = ['HS/118', 'BRS/21', 'HS/116', 'PAL/191'];
  }, false, true);
  pickAction(match, a => a.kind === 'ability' && a.card === 'TWM/129');
  assert.equal(match.decision.prompt, 'recon');
  assert.deepEqual(match.decision.view.cards, ['BRS/21', 'HS/116']);
  pickAction(match, a => a.card === 'HS/116');
  assert.equal(match.state.players[0].hand.at(-1), 'HS/116');
  assert.equal(match.state.players[0].deck.at(-1), 'BRS/21');
});

test('Grandiras presents the complete looked-at batch and only makes Basic Energy selectable', () => {
  const cards = ['BRS/21', 'HS/118', 'SVI/191', 'PAL/191', 'HS/120', 'TWM/128'];
  const match = controlledTurn(p => {
    p.active = unit('DLR/75', 0);
    p.bench = [unit('ASC/153', 0), null, null];
    p.deck = ['HS/116', ...cards, 'BRS/24'];
  }, false, true);
  const p = match.state.players[0];
  pickAction(match, a => a.kind === 'ability' && a.card === 'DLR/75');
  assert.deepEqual(match.decision.view.cards, cards);
  assert.deepEqual(match.decision.options.filter(a => a.kind === 'card').map(a => a.card), ['HS/118', 'HS/120']);
  pickAction(match, a => a.card === 'HS/120');
  pickAction(match, a => a.target === p.bench[0]);
  pickAction(match, a => a.kind === 'pass');
  assert.deepEqual(p.bench[0].energy, ['HS/120']);
  assert.ok(cards.filter(id => id !== 'HS/120').every(id => p.deck.includes(id)));
});

test('Rocko shows the complete search deck and exposes only Basic Pokémon after selecting a Basic', () => {
  const match = controlledTurn(p => {
    p.active = unit('MEG/75', 0);
    p.hand = ['JTG/146'];
    p.deck = ['HS/120', 'BRS/21', 'HS/116', 'BRS/24', 'BRS/25'];
  }, false, true);
  pickAction(match, a => a.kind === 'play' && a.card === 'JTG/146');
  assert.deepEqual(match.decision.view.cards, ['BRS/21', 'HS/116', 'BRS/24', 'BRS/25']);
  assert.deepEqual(match.decision.options.filter(a => a.kind === 'card').map(a => a.card), ['BRS/21', 'BRS/24', 'BRS/25']);
  pickAction(match, a => a.card === 'BRS/21');
  assert.deepEqual(match.decision.view.cards, ['HS/116', 'BRS/24', 'BRS/25']);
  assert.deepEqual(match.decision.options.filter(a => a.kind === 'card').map(a => a.card), ['BRS/24']);
  pickAction(match, a => a.card === 'BRS/24');
  assert.equal(match.decision.prompt, 'publicReveal');
  assert.deepEqual(match.decision.revealed, ['BRS/21', 'BRS/24']);
  assert.deepEqual(match.decision.destinations, ['hand', 'hand']);
  match.dispatch(0);
  assert.ok(match.state.players[0].hand.includes('BRS/24'));
});

test('the drawn prize identifies the actual position and hand refresh plays in sequence', () => {
  const m = controlledTurn((p, q) => {
    p.active = unit('BRS/126', 0, ['HS/116', 'HS/116', 'HS/116']);
    q.active = unit('MEG/72', 1);
    q.bench = [unit('MEG/74', 1), null, null];
  }, false, true);
  m.takeMotion();
  pickAction(m, a => a.kind === 'attack');
  pickAction(m, a => a.kind === 'prize' && a.index === 1);
  assert.deepEqual(m.takeMotion().find(event => event.kind === 'prize'), {kind:'prize', player:0, index:1});

  const fresh = controlledTurn(p => {
    p.hand = ['MEG/119', 'HS/120'];
    p.deck = Array(10).fill('MEG/75');
  }, false, true);
  fresh.takeMotion();
  pickAction(fresh, a => a.kind === 'play' && a.card === 'MEG/119');
  assert.deepEqual(fresh.takeMotion(), [
    { kind: 'cardPlaced', player: 0 },
    { kind: 'shuffleHand', player: 0, count: 2 },
    { kind: 'draw', player: 0, count: 6 },
  ]);
});

test('an opponent mulligan reveals only the rejected hand before mixing and drawing', () => {
  let match;
  for (let initial = 1; initial < 100; initial++) {
    let seed = initial;
    const trial = createMiniTcgMatch(['fire', 'solrock'], {
      first: 1, captureMotion: true, random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      },
    });
    if (trial.decision.prompt === 'starter' && trial.decision.player === 0) trial.dispatch(0);
    if (trial.decision.prompt === 'mulliganReveal' && trial.decision.shownBy === 1 && trial.state.players[0].active) { match = trial; break; }
  }
  assert.ok(match);
  assert.equal(match.decision.player, 0);
  assert.equal(match.decision.shownBy, 1);
  assert.ok(match.state.players[0].active, 'Own starter must be locked before opponent reveal');
  assert.equal(match.decision.revealed.length, 4);
  assert.ok(match.decision.revealed.every(id => MINI_DECK_CARDS[id].stage !== 0));
  match.takeMotion();
  match.dispatch(0);
  assert.deepEqual(match.takeMotion().slice(0, 2), [
    { kind: 'shuffleHand', player: 1, count: 4 },
    { kind: 'draw', player: 1, count: 4 },
  ]);
});

test('Panferno pauses before damage and exposes the exact top five and their destinations for either player', () => {
  for (const owner of [0, 1]) {
    const shown = ['BRS/24', 'HS/116', 'BRS/144', 'HS/116', 'BRS/150'];
    const rest = ['BRS/25', 'HS/116'];
    const match = controlledTurn((p, q) => {
      const striker = owner ? q : p;
      const defender = owner ? p : q;
      striker.active = unit('BRS/26', owner, ['HS/116']);
      striker.deck = ['BRS/130', ...shown, ...rest];
      striker.discard = [];
      defender.active = unit('BRS/8', 1 - owner);
      defender.bench = [unit('BRS/6', 1 - owner), null, null];
    }, false, true);
    if (owner) {
      pickAction(match, a => a.kind === 'end');
      assert.equal(match.decision.player, 1);
    }
    const striker = match.state.players[owner];
    const defender = match.state.players[1 - owner].active;
    pickAction(match, a => a.kind === 'attack' && a.attackIndex === 0);
    assert.equal(match.decision.player, 0);
    assert.equal(match.decision.shownBy, owner);
    assert.equal(match.decision.prompt, 'publicReveal');
    assert.deepEqual(match.decision.revealed, shown);
    assert.deepEqual(match.decision.destinations, ['deck', 'discard', 'deck', 'discard', 'deck']);
    assert.equal(defender.damage, 0);
    assert.deepEqual(striker.discard, []);
    match.dispatch(0);
    assert.equal(defender.damage, 320);
    assert.deepEqual(striker.discard, ['HS/116', 'HS/116']);
    assert.deepEqual([...striker.deck].sort(), [...rest, 'BRS/24', 'BRS/144', 'BRS/150'].sort());
  }
});

test('Magma Basin highlights distinct benched Fire Pokémon even when the art is identical', () => {
  const match = controlledTurn(p => {
    p.active = unit('BRS/21', 0);
    p.bench = [unit('BRS/21', 0, ['HS/116']), null, unit('BRS/21', 0)];
    p.discard = ['HS/116', 'HS/116', 'HS/120'];
    p.hand = ['BRS/144'];
  }, false, true);
  const p = match.state.players[0];
  pickAction(match, a => a.kind === 'stadium');
  pickAction(match, a => a.kind === 'useStadium');
  assert.equal(match.decision.prompt, 'accelerate');
  assert.deepEqual(match.decision.options.map(a => a.target), [p.bench[0], p.bench[2]]);
  assert.notEqual(match.decision.options[0].target, match.decision.options[1].target);
  pickAction(match, a => a.target === p.bench[2]);
  assert.deepEqual(p.bench[0].energy, ['HS/116']);
  assert.deepEqual(p.bench[2].energy, ['HS/116']);
  assert.equal(p.bench[2].damage, 20);
  assert.deepEqual(p.discard, ['HS/116', 'HS/120']);
  assert.equal(match.decision.prompt, 'action');
  assert.ok(!match.decision.options.some(a => a.kind === 'useStadium'));
});

test('Rare Candy always asks which eligible Pokémon to evolve and keeps the attached cards', () => {
  for (const evolution of [false, true]) {
    const match = controlledTurn(p => {
      p.active = { ...unit('BRS/24', 0, ['HS/116']), putOnTurn: 0 };
      p.bench = [unit('BRS/24', 0), unit('BRS/6', 0), null];
      p.bench[0].putOnTurn = 2;
      p.hand = ['SSH/180', ...(evolution ? ['BRS/26'] : [])];
      p.deck = ['BRS/130', 'HS/116', 'BRS/25'];
    }, false, true);
    const p = match.state.players[0];
    p.turns = 2;
    // Build the action list again after setting up the second own turn.
    pickAction(match, a => a.kind === 'end');
    pickAction(match, a => a.kind === 'end');
    const candy = match.decision.options.findIndex(a => a.kind === 'play' && a.card === 'SSH/180');
    if (!evolution) {
      assert.equal(candy, -1);
      continue;
    }
    p.bench[0].putOnTurn = match.state.turn;
    match.dispatch(candy);
    assert.equal(match.decision.prompt, 'rareCandyTarget');
    assert.deepEqual(match.decision.options.map(a => a.target), [p.active]);
    assert.equal(p.active.stack.at(-1), 'BRS/24');
    match.dispatch(0);
    assert.deepEqual(p.active.stack, ['BRS/24', 'BRS/26']);
    assert.deepEqual(p.active.energy, ['HS/116']);
  }
});

test('Webarak inflicts poison and Feelinara causes a real heads/tails check on the next attack', () => {
  const poison = controlledTurn((p, q) => {
    p.active = unit('DLR/58', 0, ['HS/121']);
    q.active = unit('BRS/8', 1);
  }, false, true);
  poison.takeMotion();
  pickAction(poison, a => a.kind === 'attack' && a.attackIndex === 0);
  assert.equal(poison.state.players[1].active.poison, true);
  assert.equal(poison.state.players[1].active.damage, 10);
  assert.deepEqual(poison.takeMotion().filter(event => event.condition === 'poison').map(event => [event.kind, event.damage]),
    [['condition', undefined], ['conditionDamage', 10]]);
  pickAction(poison, a => a.kind === 'end');
  assert.equal(poison.state.players[1].active.damage, 20);

  for (const heads of [true, false]) {
    const confuse = controlledTurn((p, q) => {
      p.active = unit('SFA/22', 0, ['HS/119', 'HS/119', 'HS/119']);
      q.active = unit('BRS/8', 1, ['HS/115', 'HS/115']);
    }, false, true);
    confuse.takeMotion();
    const [p, q] = confuse.state.players;
    pickAction(confuse, a => a.kind === 'attack' && a.attackIndex === 1);
    assert.equal(q.active.confused, true);
    confuse.state.random = () => heads ? .1 : .9;
    confuse.takeMotion();
    pickAction(confuse, a => a.kind === 'attack' && a.attackIndex === 0);
    const coin = confuse.takeMotion().find(event => event.kind === 'coin');
    assert.equal(coin.reason, 'confusion');
    assert.equal(coin.heads, heads);
    assert.equal(q.active.damage, heads ? 90 : 120);
    assert.equal(p.active.damage, heads ? 50 : 0);
  }
});

test('every usable Stadium defines a printed effect region, with passive Stadium effects staying automatic', () => {
  for (const id of Object.keys(stadiums)) {
    const [left, top, right, bottom] = miniStadiumEffectArea(id);
    assert.ok(left > 0 && right < 100 && top >= 56 && bottom < 86 && right > left && bottom > top);
  }
  assert.equal(miniStadiumEffectArea('SSP/177'), undefined);
});

test('Bug Out shows the bottom seven to both sides before moving Pokémon and other cards to their destinations', () => {
  const bottom = ['ASC/198', 'DLR/27', 'DLR/6', 'DLR/58', 'PBL/9', 'HS/115', 'JTG/146'];
  const match = controlledTurn((p, q) => {
    p.active = unit('DLR/3', 0, ['HS/115']);
    p.deck = ['BRS/130', 'HS/118', ...bottom];
    p.discard = [];
    q.active = unit('BRS/8', 1);
    q.bench = [unit('BRS/120', 1), null, null];
  }, false, true);
  pickAction(match, a => a.kind === 'attack' && a.attackIndex === 1);
  assert.equal(match.decision.prompt, 'publicReveal');
  assert.equal(match.decision.label, 'bottom');
  assert.deepEqual(match.decision.revealed, bottom);
  assert.deepEqual(match.decision.destinations, ['discard', 'deck', 'deck', 'deck', 'deck', 'discard', 'discard']);
  match.dispatch(0);
  const p = match.state.players[0];
  assert.deepEqual(p.discard, ['ASC/198', 'HS/115', 'JTG/146']);
  assert.deepEqual(p.deck.slice().sort(), ['HS/118', 'DLR/27', 'DLR/6', 'DLR/58', 'PBL/9'].sort());
});

test('a retreat lock blocks manual payments and ends on the Bench while an Item can still switch Pokémon', () => {
  const match = controlledTurn(p => {
    p.active = unit('BRS/21', 0, ['HS/116']);
    p.bench = [unit('BRS/126', 0), null, null];
    p.hand = ['SVI/194'];
    applyMiniTurnEffect(p.active, 'retreatLock', 2);
  });
  const p = match.state.players[0];
  const locked = p.active;
  assert.ok(!match.decision.options.some(a => a.kind === 'retreat'));
  pickAction(match, a => a.kind === 'play' && a.card === 'SVI/194');
  assert.equal(p.bench[0], locked);
  assert.equal(locked.turnEffects, undefined);
  assert.equal(p.bench[0].energy.length, 1);
});

test('Item and hand evolution locks affect only their player and expire without excluding other kinds of cards', () => {
  const match = controlledTurn((p, q) => {
    p.turns = 1;
    p.active = { ...unit('BRS/24', 0), putOnTurn: 0 };
    p.bench = [unit('BRS/21', 0), null, null];
    p.hand = ['BRS/150', 'BRS/25', 'BRS/26', 'SSH/180', 'BRS/130', 'BLK/79', 'HS/116', 'BRS/126'];
    p.deck = ['HS/116', 'HS/116', 'HS/116'];
    q.deck = ['HS/120', 'HS/120', 'HS/120'];
    applyMiniTurnEffect(p, 'itemLock', 2);
    applyMiniTurnEffect(p, 'evolutionLock', 2);
  });
  const [p, q] = match.state.players;
  assert.ok(match.decision.options.some(a => a.kind === 'tool'));
  assert.ok(match.decision.options.some(a => a.kind === 'bench'));
  assert.ok(match.decision.options.some(a => a.kind === 'attach'));
  assert.ok(match.decision.options.some(a => a.card === 'BRS/130'));
  assert.ok(!match.decision.options.some(a => ['BRS/150', 'BRS/25', 'SSH/180'].includes(a.card)));
  assert.equal(miniHandRestriction(match.state, p, 'SSH/180'), 'itemLock');
  assert.equal(miniHandRestriction(match.state, p, 'BRS/25'), 'evolutionLock');
  assert.equal(miniHandRestriction(match.state, p, 'BLK/79'), null);
  assert.equal(miniHandRestriction(match.state, q, 'BRS/150'), null);
  pickAction(match, a => a.kind === 'end');
  pickAction(match, a => a.kind === 'end');
  assert.ok(match.decision.options.some(a => a.card === 'BRS/150'));
  assert.ok(match.decision.options.some(a => a.card === 'BRS/25'));
  assert.ok(match.decision.options.some(a => a.card === 'SSH/180'));
});

test('a lock on one Pokémon leaves another eligible evolution target playable', () => {
  for (const targetedBoth of [false, true]) {
    const match = controlledTurn(p => {
      p.turns = 1;
      p.active = { ...unit('BRS/24', 0), putOnTurn: 0 };
      p.bench = [{ ...unit('BRS/24', 0), putOnTurn: 0 }, null, null];
      p.hand = ['BRS/25', 'BRS/26', 'SSH/180'];
      applyMiniTurnEffect(p.active, 'evolutionLock', 2);
      if (targetedBoth) applyMiniTurnEffect(p.bench[0], 'evolutionLock', 2);
    });
    const p = match.state.players[0];
    assert.equal(miniHandRestriction(match.state, p, 'BRS/25'), targetedBoth ? 'evolutionLock' : null);
    assert.equal(miniHandRestriction(match.state, p, 'BRS/26'), targetedBoth ? 'evolutionLock' : null);
    assert.deepEqual(match.decision.options.filter(a => a.kind === 'evolve').map(a => a.target), targetedBoth ? [] : [p.bench[0]]);
    if (targetedBoth) assert.ok(!match.decision.options.some(a => a.card === 'SSH/180'));
    else {
      pickAction(match, a => a.card === 'SSH/180');
      assert.deepEqual(p.bench[0].stack, ['BRS/24', 'BRS/26']);
    }
  }
});

test('extra retreat costs change the actual payment and public damage boosts belong to their owner and stack', () => {
  const match = controlledTurn((p, q) => {
    p.active = unit('BRS/78', 0, ['HS/120', 'HS/120', 'HS/120']);
    p.bench = [unit('BRS/21', 0), null, null];
    p.hand = ['MEG/124', 'MEG/124'];
    q.active = unit('BRS/8', 1);
    applyMiniTurnEffect(p.active, 'retreatCostIncrease', 2, { amount: 2 });
  });
  const [p, q] = match.state.players;
  assert.equal(retreatCost(p.active, match.state), 3);
  assert.ok(match.decision.options.filter(a => a.kind === 'retreat').every(a => a.payment.length === 3));
  pickAction(match, a => a.card === 'MEG/124');
  pickAction(match, a => a.card === 'MEG/124');
  assert.equal(attackDamage(match.state, p.active, q.active, 50).bonus, 60);
  assert.equal(hasMiniTurnEffect(q, 'fightingDamageBonus', 2), false);
  pickAction(match, a => a.kind === 'end');
  assert.equal(hasMiniTurnEffect(p, 'fightingDamageBonus', 3), false);
});

test('an attack can choose a specific opposing attack and that choice leaves the other attack usable', () => {
  const attack = MINI_DECK_CARDS['BRS/6'].attacks[0];
  const match = controlledTurn((p, q) => {
    p.active = unit('BRS/6', 0, ['HS/115']);
    q.active = unit('BRS/26', 1, ['HS/116', 'HS/116']);
  }, false, true);
  attack.lockAttack = true;
  try {
    pickAction(match, a => a.kind === 'attack' && a.attackIndex === 0);
    assert.equal(match.decision.prompt, 'lockAttack');
    assert.deepEqual(match.decision.options.map(a => a.attack.name), ['Infernalischer Wirbel', 'Brennender Schuss']);
    pickAction(match, a => a.attackIndex === 0);
  } finally {
    delete attack.lockAttack;
  }
  assert.equal(match.decision.player, 1);
  assert.deepEqual(match.decision.options.filter(a => a.kind === 'attack').map(a => a.attack.name), ['Brennender Schuss']);
  assert.equal(match.takeMotion().find(e => e.kind === 'attackLock').attack, 'Infernalischer Wirbel');
  const defender = match.state.players[1].active;
  assert.equal(miniTurnEffects(defender, match.state.turn).find(effect => effect.kind === 'attackLock').attackIndex, 0);
  pickAction(match, a => a.kind === 'end');
  assert.equal(miniTurnEffects(defender, match.state.turn).length, 0);
});

test('the first practice match deals its prepared hand while normal deck conservation still holds', () => {
  const hand = ['BRS/24', 'BRS/21', 'HS/116', 'BRS/130'];
  const match = createMiniTcgMatch(['fire', 'grass'], { openingHands: [hand] });
  assert.deepEqual(match.state.players[0].hand, hand);
  assert.equal(match.state.players[0].deck.length, 26);
  assert.equal(match.decision.prompt, 'starter');
});

test('each seat resolves a random Mini-TCG deck independently', () => {
  const rolls = [0.99, 0.01];
  assert.deepEqual(resolveMiniDecks(['random', 'random'], () => rolls.shift()), [MINI_DECKS.at(-1).id, MINI_DECKS[0].id]);
  assert.deepEqual(resolveMiniDecks(['dragon', 'random'], () => 0.51), ['dragon', MINI_DECKS[4].id]);
});

test('Sacred Ash reveals eligible Pokémon only, takes at least one and never takes a sixth', () => {
  const match = controlledTurn(p => {
    p.hand = ['DRI/168'];
    p.deck = ['HS/115', 'HS/115'];
    p.discard = ['BRS/130', 'HS/115'];
  }, false, true);
  const p = match.state.players[0];
  assert.ok(!match.decision.options.some(a => a.card === 'DRI/168'));
  pickAction(match, a => a.kind === 'end');
  p.discard.push('DLR/2', 'DLR/3', 'DLR/27', 'DLR/28', 'DLR/58', 'PBL/9');
  pickAction(match, a => a.kind === 'end');
  pickAction(match, a => a.kind === 'play' && a.card === 'DRI/168');
  assert.deepEqual(match.decision.view.cards.slice(0, 2), ['BRS/130', 'HS/115']);
  assert.ok(!match.decision.options.some(a => a.kind === 'pass'));
  for (const id of ['DLR/2', 'DLR/3', 'DLR/27', 'DLR/28', 'DLR/58']) pickAction(match, a => a.card === id);
  assert.equal(match.decision.prompt, 'publicReveal');
  assert.equal(match.decision.revealed.length, 5);
  match.dispatch(0);
  assert.deepEqual(p.discard, ['BRS/130', 'HS/115', 'PBL/9', 'DRI/168']);
});

test('the Bug Club Pro keeps Webarak and Thermopod in hand unless the active Pokémon risks the last knockout', () => {
  for (const inDanger of [false, true]) {
    const match = controlledTurn((p, q) => {
      p.deckId = 'bug-out';
      p.active = unit('DLR/2', 0, ['HS/115']);
      p.bench = [null, null, null];
      p.hand = ['DLR/58', 'PBL/9'];
      p.deck = ['JTG/146', 'HS/115'];
      q.active = unit(inDanger ? 'BRS/26' : 'MEG/72', 1, inDanger ? ['HS/116', 'HS/116'] : []);
    });
    const decision = match.decision;
    const choice = decision.options[chooseMiniTcgAction(match.state, decision, 'pro')];
    assert.equal(choice.kind === 'bench', inDanger);
    if (inDanger) assert.ok(['DLR/58', 'PBL/9'].includes(choice.card));
  }
});

test('one missing type beats extra energy when the Pro powers up Grandiras', () => {
  const match = controlledTurn((p, q) => {
    p.deckId = 'dragon';
    p.active = unit('DLR/75', 0, ['HS/118', 'HS/116']);
    p.bench = [unit('ASC/153', 0), null, null];
    p.hand = ['HS/116', 'HS/120'];
    p.deck = ['30C/111', 'WHT/81', 'HS/118'];
    q.active = unit('MEG/72', 1);
  });
  const actions = match.decision.options.filter(a => a.kind === 'attach');
  const decision = { ...match.decision, options: actions };
  const chosen = actions[chooseMiniTcgAction(match.state, decision, 'pro')];
  assert.equal(chosen.card, 'HS/120');
  assert.equal(chosen.target, match.state.players[0].active);
});
