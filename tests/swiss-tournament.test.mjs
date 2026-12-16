import assert from 'node:assert/strict';
import test from 'node:test';
import { swissPairRound, swissRoundCount, swissStandings } from '../lib/swiss-tournament.js';

const players = (...ids) => ids.map(id => ({ id }));
const draw = (a, b) => ({ a, b, outcome: 'draw' });
const bye = a => ({ a, b: null, outcome: 'bye' });

test('uses ceil(log2(n)) and requires at least two participants', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 16, 17, 32, 33].map(swissRoundCount),
    [0, 0, 1, 2, 2, 3, 4, 5, 5, 6]);
  assert.throws(() => swissRoundCount(-1), RangeError);
});

test('scores wins, draws, losses and byes and allows a shared first place', () => {
  const results = [{ a: 'A', b: 'B', outcome: 'a' }, bye('C'), draw('B', 'D'),
    { a: 'A', b: 'D', outcome: 'pending' }];
  const table = swissStandings(players('A', 'B', 'C', 'D'), results);
  assert.deepEqual(table.map(({ id, points, rank, wins, draws, losses, byes }) =>
    [id, points, rank, wins, draws, losses, byes]), [
    ['A', 3, 1, 1, 0, 0, 0],
    ['C', 3, 1, 0, 0, 0, 1],
    ['B', 1, 3, 0, 1, 1, 0],
    ['D', 1, 3, 0, 1, 0, 0]
  ]);
});

test('prefers a close score and reshuffles earlier pairs to avoid a rematch', () => {
  const roster = players('A', 'B', 'C', 'D');
  assert.deepEqual(swissPairRound(roster, [bye('A'), bye('C')]), [
    { a: 'A', b: 'C' }, { a: 'B', b: 'D' }
  ]);
  const results = [bye('A'), bye('B'), ...Array.from({ length: 3 }, () => draw('C', 'D'))];
  assert.deepEqual(swissPairRound(roster, results), [{ a: 'A', b: 'C' }, { a: 'B', b: 'D' }]);
  assert.deepEqual(swissPairRound(players('A', 'B'), [draw('A', 'B')]), [{ a: 'A', b: 'B' }]);
});

test('assigns a bye to the lowest eligible player and avoids a second bye', () => {
  const roster = players('A', 'B', 'C', 'D', 'E');
  assert.deepEqual(swissPairRound(roster, []).at(-1), { a: 'E', b: null });
  const next = swissPairRound(roster, [draw('A', 'B'), { a: 'C', b: 'D', outcome: 'a' }, bye('E')]);
  assert.deepEqual(next.at(-1), { a: 'D', b: null });
});

test('keeps a withdrawn player in the standings and excludes them from future pairs', () => {
  const roster = [...players('A', 'B', 'C'), { id: 'D', withdrawn: true }];
  const results = [{ a: 'A', b: 'D', outcome: 'b' }];
  assert.equal(swissStandings(roster, results)[0].id, 'D');
  assert.deepEqual(swissPairRound(roster, results), [{ a: 'A', b: 'B' }, { a: 'C', b: null }]);
  assert.deepEqual(swissPairRound(roster.filter(({ id }) => id === 'A' || id === 'D'), results), []);
});
