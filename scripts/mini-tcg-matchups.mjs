import { MINI_DECKS } from '../site/src/mini-tcg-catalog.js';
import { createMiniTcgMatch, field } from '../site/src/mini-tcg-match.js';
import { chooseMiniTcgAction } from '../site/src/mini-tcg-opponent.js';

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function verifyConservation(state) {
  for (const player of state.players) {
    const total = player.deck.length + player.prizes.length + player.hand.length + player.discard.length
      + field(player).reduce((n, unit) => n + unit.stack.length + unit.energy.length + Number(Boolean(unit.tool)), 0)
      + Number(state.stadium?.owner === player.index);
    if (total !== 30) throw new Error(player.deckId + ' has ' + total + ' cards in normal play');
    if (player.prizes.length > 3 || player.bench.length !== 3) throw new Error('Unexpected board size');
  }
}

function play(ids, first, seed, strategy, coverage, coverageByProfile) {
  const match = createMiniTcgMatch(ids, { first, random: seededRandom(seed) });
  for (let n = 0; match.decision; n++) {
    const d = match.decision;
    if (n === 2500) throw new Error('Match did not finish for seed ' + seed);
    if (d.prompt === 'action') verifyConservation(match.state);
    const action = chooseMiniTcgAction(match.state, d, strategy[d.player]);
    const a = d.options[action];
    if (d.prompt === 'action') {
      const key = a.kind + '/' + (a.card ?? '') + (a.attackIndex !== undefined ? '/' + a.attackIndex : '');
      coverage[key] = (coverage[key] ?? 0) + 1;
      const profile = coverageByProfile[strategy[d.player]];
      profile[key] = (profile[key] ?? 0) + 1;
    }
    match.dispatch(action);
  }
  verifyConservation(match.state);
  return match.state.result;
}

const profiles = (process.argv[3] ?? 'easy,normal,pro').split(',');
const cycle = 2 * profiles.length ** 2;
const perPair = Number(process.argv[2] ?? cycle * 10);
if (!Number.isInteger(perPair) || perPair < cycle || perPair % cycle !== 0) {
  throw new Error('The number of matches must be a multiple of ' + cycle);
}
const decks = MINI_DECKS.map(d => d.id);
const coverage = {};
const coverageByProfile = Object.fromEntries(profiles.map(profile => [profile, {}]));
const rows = [];
const mirrors = [];
for (const [i, a] of decks.entries()) {
  for (const [j, b] of decks.entries()) {
    if (i > j) continue;
    const row = {
      decks: [a, b],
      wins: [0, 0], ties: 0, firstWins: 0,
      profiles: Array.from({ length: 2 }, () => profiles.map(() => ({ wins: 0, games: 0 }))),
      reasons: {},
    };
    for (let n = 0; n < perPair; n++) {
      const pair = Math.floor((n % cycle) / 2);
      const number = [pair % profiles.length, Math.floor(pair / profiles.length)];
      const first = n % 2;
      const seed = (0x5eeda11 + Math.imul(i * 8 + j + 1, 0x9e3779b1) + Math.imul(Math.floor(n / cycle) + 1, 0x85ebca6b)) >>> 0;
      const { winner, reason } = play([a, b], first, seed, number.map(k => profiles[k]), coverage, coverageByProfile);
      row.profiles[0][number[0]].games++;
      row.profiles[1][number[1]].games++;
      row.reasons[reason] = (row.reasons[reason] ?? 0) + 1;
      if (winner === null) row.ties++;
      else {
        row.wins[winner]++;
        row.profiles[winner][number[winner]].wins++;
        if (winner === first) row.firstWins++;
      }
    }
    (i === j ? mirrors : rows).push(row);
  }
}
console.log(JSON.stringify({ perPair, profiles, rows, mirrors, coverage, coverageByProfile }, null, 2));
