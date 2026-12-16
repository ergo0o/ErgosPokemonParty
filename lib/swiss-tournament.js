const POINTS = { win: 3, draw: 1 };
const REMATCH_SEARCH_LIMIT = 20_000;

export function swissRoundCount(participantCount) {
  if (!Number.isSafeInteger(participantCount) || participantCount < 0) {
    throw new RangeError('Invalid participant count');
  }
  return participantCount < 2 ? 0 : Math.ceil(Math.log2(participantCount));
}

function scoreTable(participants, pairings) {
  const table = new Map(participants.map(({ id, withdrawn = false }) => [
    id,
    { id, withdrawn, points: 0, wins: 0, draws: 0, losses: 0, byes: 0, opponents: new Set() }
  ]));
  if (table.size !== participants.length) throw new Error('Duplicate participant');

  for (const { a, b, outcome } of pairings) {
    if (outcome === 'pending') continue;
    const first = table.get(a);
    if (!first) throw new Error('Unknown participant');

    if (outcome === 'bye' && b === null) {
      first.byes++;
      first.points += POINTS.win;
      continue;
    }

    const second = table.get(b);
    if (!second || a === b) throw new Error('Invalid opponent');
    first.opponents.add(b);
    second.opponents.add(a);

    if (outcome === 'draw') {
      first.draws++;
      second.draws++;
      first.points += POINTS.draw;
      second.points += POINTS.draw;
    } else if (outcome === 'a' || outcome === 'b') {
      const [winner, loser] = outcome === 'a' ? [first, second] : [second, first];
      winner.wins++;
      loser.losses++;
      winner.points += POINTS.win;
    } else {
      throw new Error('Invalid pairing outcome');
    }
  }

  return [...table.values()].sort((a, b) => b.points - a.points);
}

export function swissStandings(participants, pairings) {
  let rank = 0;
  let previousPoints = -1;
  return scoreTable(participants, pairings).map(({ opponents, ...row }, index) => {
    if (row.points !== previousPoints) rank = index + 1;
    previousPoints = row.points;
    return { ...row, rank };
  });
}

// Players arrive in points order. For each player, prefer the closest score
// among opponents they have not played.
function findPairs(players, rematchesLeft, budget) {
  if (!players.length) return [];
  if (budget.left-- <= 0) return null;
  const [first, ...others] = players;
  const candidates = others
    .map((player, index) => ({ player, index, repeat: Number(first.opponents.has(player.id)) }))
    .sort((a, b) => a.repeat - b.repeat || a.index - b.index);

  for (const { player, index, repeat } of candidates) {
    if (repeat > rematchesLeft) break;
    const rest = others.filter((_, i) => i !== index);
    const next = findPairs(rest, rematchesLeft - repeat, budget);
    if (next) return [{ a: first.id, b: player.id, repeat }, ...next];
    if (budget.left <= 0) break;
  }
  return null;
}

export function swissPairRound(participants, pairings) {
  const players = scoreTable(participants, pairings).filter(row => !row.withdrawn);
  if (players.length < 2) return [];

  // With equal bye counts, select the lowest-ranked eligible player.
  let bye;
  if (players.length % 2) {
    let index = players.length - 1;
    for (let i = index - 1; i >= 0; i--) {
      if (players[i].byes < players[index].byes) index = i;
    }
    [bye] = players.splice(index, 1);
  }

  // A full pairing is always possible when rematches are allowed. Use it as
  // a fallback while looking for a pairing with fewer rematches.
  let pairs = findPairs(players, Infinity, { left: Infinity });
  const initialRematches = pairs.reduce((count, pair) => count + pair.repeat, 0);
  const budget = { left: REMATCH_SEARCH_LIMIT };
  for (let limit = 0; limit < initialRematches && budget.left > 0; limit++) {
    const alternative = findPairs(players, limit, budget);
    if (alternative) {
      pairs = alternative;
      break;
    }
  }

  const result = pairs.map(({ a, b }) => ({ a, b }));
  if (bye) result.push({ a: bye.id, b: null });
  return result;
}
