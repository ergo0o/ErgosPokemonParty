import { createMiniTcgMatch } from './mini-tcg-match.js';

export function seeded([a, b, c, d]) {
  return () => {
    const word = (a + b + d) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = ((c << 21) | (c >>> 11)) + word | 0;
    d = (d + 1) | 0;
    return (word >>> 0) / 4294967296;
  };
}

export function restoreMiniLog(log) {
  const game = newMiniLog(log);
  game.takeMotion();
  for (const event of log.events) {
    game.dispatch(event[0]);
    game.takeMotion();
  }
  return game;
}

export function newMiniLog(log) {
  return createMiniTcgMatch(log.decks, {
    format: log.variant==='standard'?'standard':'mini', random: seeded(log.seed), first: log.first, captureMotion: true, online: true, deckLists: log.deckLists, tiebreaker: log.tiebreaker === true, legacyRules: log.rulesVersion !== 2,
  });
}

export function miniVisibleGame(state, seat, spectator = false) {
  const setup = state.turn === 0;
  return {
    format: state.format, turn: state.turn, current: state.current, event: state.event, stadium: state.stadium,
    tiebreaker: state.tiebreaker === true,
    attackResult: state.attackResult,
    players: state.players.map(p => {
      const own = !spectator && p.index === seat;
      const seeField = own || !setup;
      return {
        index: p.index, deckId: seeField ? p.deckId : null, turns: p.turns,
        active: seeField ? p.active : null,
        bench: seeField ? p.bench : p.bench.map(() => null),
        discard: p.discard, turnEffects: p.turnEffects,
        hand: own ? p.hand : [], handCount: p.hand.length,
        deckCount: p.deck.length, prizeCount: seeField ? p.prizes.length : 0,
      };
    }),
  };
}


export function projectMiniOnline(snapshot) {
  const side = seat => seat ^ snapshot.you;
  const unit = value => value && { ...value, owner: side(value.owner) };
  const players = [snapshot.you, 1 - snapshot.you].map((seat, index) => {
    const p = snapshot.game.players[seat];
    return {
      ...p, index, active: unit(p.active), bench: p.bench.map(unit),
      deck: Array(p.deckCount).fill(null), prizes: Array(p.prizeCount).fill(null),
      hand: index || snapshot.spectator ? Array(p.handCount).fill(null) : p.hand,
    };
  });
  const byId = new Map(players.flatMap(p => [p.active, ...p.bench].filter(Boolean)).map(p => [p.id, p]));
  const d = snapshot.decision;
  return {
    state: {
      ...snapshot.game, players,
      current: side(snapshot.game.current),
      stadium: snapshot.game.stadium && { ...snapshot.game.stadium, owner: side(snapshot.game.stadium.owner) },
      result: snapshot.phase !== 'finished' ? null : {
        winner: snapshot.winner === 'draw' ? null : side(snapshot.winner), reason: snapshot.endReason,
      },
    },
    decision: d && {
      ...d, player: 0,
      ...(d.shownBy === undefined ? {} : { shownBy: side(d.shownBy) }),
      options: d.options.map(action => action.target === undefined ? action : { ...action, target: byId.get(action.target) }),
    },
  };
}
