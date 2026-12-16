import test from 'node:test';
import assert from 'node:assert/strict';
import { MINI_TCG_SETUP } from '../lib/mini-tcg-setup.js';
import { applyMiniTcgAction as act, createMiniTcgGame, miniTcgLegalActions as legal } from '../lib/mini-tcg-turns.js';

function readyGame(first=0) {
  const game=createMiniTcgGame(['glumanda','schiggy'],first,()=>0.999);
  assert.equal(act(game,1,legal(game,1)[0]),true);
  assert.equal(game.phase,'setup');
  assert.equal(act(game,0,legal(game,0)[0]),true);
  assert.equal(game.phase,'turn');
  assert.equal(game.turn,first);
  assert.equal(game.players[first].hand.length,4);
  assert.equal(game.players[1-first].hand.length,3);
  return game;
}

function putInHand(player,cardId) {
  const source=[player.deck,player.prizes].find(list=>list.some(card=>card.cardId===cardId));
  assert(source,cardId);
  const index=source.findIndex(card=>card.cardId===cardId);
  const [card]=source.splice(index,1);
  if (source===player.prizes) source.splice(index,0,player.deck.shift());
  player.hand.push(card);
  return card.id;
}

function attach(game,seat,cardId,slot=-1) {
  const card=putInHand(game.players[seat],cardId);
  assert.equal(act(game,seat,{kind:'attach',card,slot}),true);
}

function bench(game,seat,cardId,slot) {
  const card=putInHand(game.players[seat],cardId);
  assert.equal(act(game,seat,{kind:'bench',card,slot}),true);
}

function assertDeckConserved(player) {
  const field=[player.active,...player.bench].filter(Boolean).flatMap(slot=>[...slot.cards,...slot.energy]);
  const all=[...player.hand,...player.deck,...player.prizes,...player.discard,...field];
  assert.equal(all.length,30);
  assert.equal(new Set(all.map(card=>card.id)).size,30);
}

test('the new setup has four hand cards, three prizes and three bench slots', () => {
  assert.deepEqual(MINI_TCG_SETUP,{openingHandSize:4,prizeCount:3,benchSlots:3});
  for (const first of [0,1]) {
    const state=readyGame(first);
    for (const p of state.players) {
      assert.equal(p.bench.length,3);
      assert.equal(p.prizes.length,3);
      assertDeckConserved(p);
    }
  }
});

test('one attachment each turn, no attack by the opener, and delayed evolution', () => {
  const game=readyGame();
  const own=game.players[0], enemy=game.players[1];
  assert.deepEqual(legal(game,1),[]);
  attach(game,0,'HS116');
  const extra=putInHand(own,'HS116'), firstEvolution=putInHand(own,'Glutexo');
  const snapshot=structuredClone(game);
  assert.equal(act(game,0,{kind:'attach',card:extra,slot:-1}),false);
  assert.equal(act(game,0,{kind:'attack',index:0}),false);
  assert.equal(act(game,0,{kind:'evolve',card:firstEvolution,slot:-1}),false);
  assert.deepEqual(game,snapshot);
  assert.equal(act(game,0,{kind:'end'}),true);
  attach(game,1,'HS117');
  assert.equal(act(game,1,{kind:'attack',index:1}),false);
  assert.equal(act(game,1,{kind:'attack',index:0}),true);
  assert.equal(own.active.damage,10);
  assert.equal(enemy.active.energy.length,1);
  assert.equal(game.turn,0);
  assert.equal(act(game,0,{kind:'evolve',card:firstEvolution,slot:-1}),true);
  assert.equal(own.active.cards.at(-1).cardId,'Glutexo');
  assert.equal(own.active.damage,10);
  assert.equal(own.active.energy.length,1);
  bench(game,0,'Fukano',0);
  const secondEvolution=putInHand(own,'Arkani');
  assert.equal(act(game,0,{kind:'evolve',card:secondEvolution,slot:0}),false);
  assert.equal(act(game,0,{kind:'attach',card:extra,slot:0}),true);
  assert.equal(own.bench[0].energy.length,1);
  assertDeckConserved(own);
  assertDeckConserved(enemy);
});

test('a knockout discards the whole stack, prompts one prize, then brings up the replacement', () => {
  const game=readyGame();
  const own=game.players[0], enemy=game.players[1];
  attach(game,0,'HS116');
  assert.equal(act(game,0,{kind:'end'}),true);
  bench(game,1,'Quapsel',1);
  attach(game,1,'HS117');
  assert.equal(act(game,1,{kind:'end'}),true);
  enemy.active.damage=60;
  const knockedOutIds=[...enemy.active.cards,...enemy.active.energy].map(c=>c.id);
  assert.equal(act(game,0,{kind:'attack',index:0}),true);
  assert.equal(game.phase,'prize');
  assert.equal(game.lastAttack.knockout,true);
  assert.equal(enemy.active,null);
  assert.deepEqual(enemy.discard.map(c=>c.id),knockedOutIds);
  assert.deepEqual(legal(game,1),[]);
  assert.deepEqual(legal(game,0),[0,1,2].map(index=>({kind:'prize',index})));
  const selected=own.prizes[1];
  assert.equal(act(game,0,{kind:'prize',index:3}),false);
  assert.equal(act(game,0,{kind:'prize',index:1}),true);
  assert.equal(own.hand.at(-1).id,selected.id);
  assert.equal(own.prizes.length,2);
  assert.equal(game.phase,'promote');
  assert.equal(act(game,0,{kind:'prize',index:0}),false);
  const beforeDraw=enemy.hand.length;
  assert.equal(act(game,1,{kind:'promote',slot:0}),false);
  assert.equal(act(game,1,{kind:'promote',slot:1}),true);
  assert.equal(enemy.active.cards[0].cardId,'Quapsel');
  assert.equal(enemy.hand.length,beforeDraw+1);
  assert.equal(game.turn,1);
  assertDeckConserved(own);
  assertDeckConserved(enemy);
});

test('play ends at the third prize, with no replacement, or when the next drawing deck is empty', () => {
  for (const reason of ['prizes','no-pokemon']) {
    const game=readyGame();
    const own=game.players[0], enemy=game.players[1];
    attach(game,0,'HS116');
    assert.equal(act(game,0,{kind:'end'}),true);
    if (reason==='prizes') {
      own.hand.push(...own.prizes.splice(0,2));
      bench(game,1,'Quapsel',0);
    }
    assert.equal(act(game,1,{kind:'end'}),true);
    enemy.active.damage=60;
    assert(act(game,0,{kind:'attack',index:0}));
    assert(act(game,0,{kind:'prize',index:0}));
    assert.equal(game.winner,0);
    assert.equal(game.endReason,reason);
    assert.deepEqual(legal(game,0),[]);
    assert.deepEqual(legal(game,1),[]);
    assertDeckConserved(own);
    assertDeckConserved(enemy);
  }
  const exhausted=readyGame(), defender=exhausted.players[1];
  defender.discard.push(...defender.deck.splice(0));
  assert(act(exhausted,0,{kind:'end'}));
  assert.equal(exhausted.winner,0);
  assert.equal(exhausted.endReason,'empty-deck');
  assertDeckConserved(defender);
});

test('Trank heals and Tausch preserves the Pokémon stacks and attached energy', () => {
  const game=readyGame(), player=game.players[0];
  attach(game,0,'HS116');
  player.active.damage=17;
  const potion=putInHand(player,'Trank');
  assert(act(game,0,{kind:'potion',card:potion,slot:-1}));
  assert.equal(player.active.damage,0);
  bench(game,0,'Vulpix',2);
  const swap=putInHand(player,'Tausch');
  assert(act(game,0,{kind:'switch',card:swap,slot:2}));
  assert.equal(player.active.cards[0].cardId,'Vulpix');
  assert.equal(player.bench[2].energy.length,1);
  assert.deepEqual(player.discard.map(c=>c.cardId),['Trank','Tausch']);
  assertDeckConserved(player);
});

test('heads and tails for the existing Arkani and Garados attacks', () => {
  for (const heads of [true,false]) {
    for (const [seat, basic, evolution, energy, damage] of [
      [0,'Fukano','Arkani','HS116',heads?120:90],
      [1,'Karpador','Garados','HS117',heads?90:0]
    ]) {
      const game=readyGame(1-seat);
      assert(act(game,1-seat,{kind:'end'}));
      const player=game.players[seat];
      bench(game,seat,basic,0);
      const swap=putInHand(player,'Tausch');
      assert(act(game,seat,{kind:'switch',card:swap,slot:0}));
      attach(game,seat,energy);
      for(let round=0;round<2;round++){
        assert(act(game,seat,{kind:'end'}));
        assert(act(game,1-seat,{kind:'end'}));
        attach(game,seat,energy);
      }
      const next=putInHand(player,evolution);
      assert(act(game,seat,{kind:'evolve',card:next,slot:-1}));
      assert(act(game,seat,{kind:'attack',index:0},()=>heads?0:0.99));
      assert.deepEqual({damage:game.lastAttack.damage,heads:game.lastAttack.heads},{damage,heads});
      assertDeckConserved(player);
      assertDeckConserved(game.players[1-seat]);
    }
  }
});
