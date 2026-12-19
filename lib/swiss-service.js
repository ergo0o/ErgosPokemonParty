import * as Catch from './catch-online.js';
import * as MES from './mes-online.js';
import * as Mini from './mini-tcg-online.js';
import { swissPairRound, swissRoundCount, swissStandings } from './swiss-tournament.js';
import { isPlayableFormat, acceptsFormat } from './multiplayer-formats.js';
import { readJsonObject } from './request-input.js';

const INTERMISSION_MS = 30_000;

const pauseGuard = " AND COALESCE((SELECT revision FROM tcg_profiles WHERE account_key='__tcg_pause_clock__'),-1)=?";
const tournamentColumns = 'id,name,mode,variant,status,flamingo_plays,created_at,round_count,finished_at,revision';
const pairingColumns = 'round_number,table_number,player_a,player_b,outcome,game_id,finished_at';
const engine = mode => mode === 'tcg' ? Mini : mode === 'mes' ? MES : Catch;
const needsDeck=t=>t.mode==='mes'||t.mode==='tcg';
const variantOf=t=>t.variant.replace(/-untimed$/,'');
const timed=t=>!t.variant.endsWith('-untimed');
const validDeck=(t,id)=>!needsDeck(t)||engine(t.mode).isDeck(id,variantOf(t));
const active = db => db.prepare(`SELECT ${tournamentColumns} FROM tcg_tournaments WHERE status IN ('open','running')`).first();
const byId = (db, id) => db.prepare(`SELECT ${tournamentColumns} FROM tcg_tournaments WHERE id=?`).bind(id).first();
const roster = (db, id) => db.prepare('SELECT account_key,account_name,deck_key,withdrawn_at,joined_at FROM tcg_tournament_players WHERE tournament_id=? ORDER BY joined_at,account_key').bind(id).all().then(result => result.results);
const pairings = (db, id) => db.prepare(`SELECT ${pairingColumns} FROM tcg_tournament_pairings WHERE tournament_id=? ORDER BY round_number,table_number`).bind(id).all().then(result => result.results);
const toPlayers = players => players.map(p => ({ id:p.account_key, withdrawn:p.withdrawn_at !== null }));
const toResults = rounds => rounds.map(p => ({ a:p.player_a, b:p.player_b, outcome:p.outcome }));
const latestRound = rounds => rounds.at(-1)?.round_number ?? 0;
const summarize = t => ({
  id:t.id, name:t.name, mode:t.mode, variant:variantOf(t), timed:timed(t), status:t.status,
  createdAt:t.created_at, rounds:t.round_count, finishedAt:t.finished_at
});

export async function openNotice(db) {
  try {
    const t = await active(db);
    return t?.status === 'open' ? summarize(t) : null;
  } catch (error) {
    if (/no such table: (?:main\.)?tcg_tournaments\b/i.test(String(error))) return null;
    throw error;
  }
}

async function saveGame(db, row, state, clock, recordResult, fromPlayer = false) {
  const finished = state.phase === 'finished';
  const outcome = finished ? (state.winner === 0 ? 'a' : state.winner === 1 ? 'b' : 'draw') : 'pending';
  // An explicit withdrawal takes precedence over a stale client move.
  const enrolled = fromPlayer ? ' AND NOT EXISTS (SELECT 1 FROM tcg_tournament_players u WHERE u.tournament_id=tcg_tournament_pairings.tournament_id AND u.account_key IN (player_a,player_b) AND u.withdrawn_at IS NOT NULL)' : '';
  const update = db.prepare(`UPDATE tcg_tournament_pairings
    SET state=?,revision=revision+1,outcome=?,finished_at=?
    WHERE game_id=? AND revision=? AND outcome='pending'
    AND EXISTS (SELECT 1 FROM tcg_tournaments t WHERE t.id=tournament_id AND t.status='running')${pauseGuard}${enrolled}`)
    .bind(JSON.stringify(state),outcome,finished ? clock.now : null,row.game_id,row.revision,clock.revision);
  if (!finished) return (await update.run()).meta.changes === 1;
  const [result] = await db.batch([update,recordResult(db,row,state,clock.now,row.revision+1,true)]);
  return result.meta.changes === 1;
}

const gameSelect = `SELECT p.*, a.account_name AS host_name, b.account_name AS guest_name,
  p.player_a AS host_key, p.player_b AS guest_key, a.withdrawn_at AS first_withdrawn,
  b.withdrawn_at AS second_withdrawn, t.mode, t.variant, t.status AS tournament_status, t.flamingo_plays
  FROM tcg_tournament_pairings p
  JOIN tcg_tournaments t ON t.id=p.tournament_id
  JOIN tcg_tournament_players a ON a.tournament_id=p.tournament_id AND a.account_key=p.player_a
  JOIN tcg_tournament_players b ON b.tournament_id=p.tournament_id AND b.account_key=p.player_b`;

async function settleOverdueGames(db, t, clock, recordResult) {
  const due = await db.prepare(gameSelect+`
    WHERE p.tournament_id=? AND p.outcome='pending'
    AND (a.withdrawn_at IS NOT NULL OR b.withdrawn_at IS NOT NULL
      OR CASE WHEN json_extract(p.state,'$.phase') IN ('coin','startChoice') THEN json_extract(p.state,'$.coinDeadline') ELSE json_extract(p.state,'$.endAt') END<=?)`)
    .bind(t.id,clock.now).all();
  for (const row of due.results) {
    const state = JSON.parse(row.state);
    const firstLeft = row.first_withdrawn !== null, secondLeft = row.second_withdrawn !== null;
    if (firstLeft || secondLeft) {
      state.phase = 'finished';
      state.winner = firstLeft && secondLeft ? 'draw' : firstLeft ? 1 : 0;
      state.endReason = 'withdrawal';
    } else if (!engine(row.mode).advance(state,clock.now)) continue;
    await saveGame(db,row,state,clock,recordResult);
  }
}

async function launchRound(db, t, players, history, round, count, startAt, clock) {
  const fixtures = swissPairRound(toPlayers(players),toResults(history));
  if (!fixtures.length) return false;
  const people = new Map(players.map(p => [p.account_key,p]));
  const operation = crypto.randomUUID();
  const expectedStatus = round === 1 ? 'open' : 'running';
  const update = db.prepare(`UPDATE tcg_tournaments
    SET status='running',round_count=?,revision=revision+1,operation_id=?
    WHERE id=? AND revision=? AND status=?${pauseGuard}
    AND (SELECT COUNT(*) FROM tcg_tournament_players p WHERE p.tournament_id=tcg_tournaments.id)=?
    AND NOT EXISTS (SELECT 1 FROM json_each(?) expected WHERE NOT EXISTS (
      SELECT 1 FROM tcg_tournament_players p WHERE p.tournament_id=tcg_tournaments.id
      AND p.account_key=json_extract(expected.value,'$.account_key')
      AND p.account_name IS json_extract(expected.value,'$.account_name')
      AND p.deck_key IS json_extract(expected.value,'$.deck_key')
      AND p.withdrawn_at IS json_extract(expected.value,'$.withdrawn_at')
      AND p.joined_at IS json_extract(expected.value,'$.joined_at')
    ))`)
    .bind(count,operation,t.id,t.revision,expectedStatus,clock.revision,players.length,JSON.stringify(players));
  const writeRound = db.prepare(`INSERT INTO tcg_tournament_rounds(tournament_id,round_number,starts_at)
    SELECT id,?,? FROM tcg_tournaments WHERE id=? AND operation_id=?`).bind(round,startAt,t.id,operation);
  const inserts = fixtures.map(({a,b},i) => {
    const state = b === null ? null : t.mode === 'tcg' ? Mini.create([people.get(a).deck_key,people.get(b).deck_key],clock.now,undefined,variantOf(t),timed(t)) : t.mode === 'mes'
      ? MES.create([people.get(a).deck_key,people.get(b).deck_key],clock.now,timed(t))
      : Catch.create(variantOf(t),clock.now,[],timed(t));
    return db.prepare(`INSERT INTO tcg_tournament_pairings
      (tournament_id,round_number,table_number,player_a,player_b,outcome,game_id,state,finished_at)
      SELECT id,?,?,?,?,?,?,?,? FROM tcg_tournaments WHERE id=? AND operation_id=?`)
      .bind(round,i+1,a,b,state ? 'pending' : 'bye',state?.id ?? null,state ? JSON.stringify(state) : null,state ? null : clock.now,t.id,operation);
  });
  const [result] = await db.batch([update,writeRound,...inserts]);
  return result.meta.changes === 1;
}

function roundEnd(history, round) {
  const fixtures = history.filter(p => p.round_number === round);
  if (!fixtures.length || fixtures.some(p => p.outcome === 'pending')) return null;
  return Math.max(...fixtures.map(p => p.finished_at));
}

async function advanceTournament(db, t, clock, recordResult) {
  if (t.status !== 'running' || clock.paused) return;
  await settleOverdueGames(db,t,clock,recordResult);
  const history = await pairings(db,t.id);
  const round = latestRound(history);
  const endedAt = roundEnd(history,round);
  if (endedAt === null) return;
  const players = await roster(db,t.id);
  if (round >= t.round_count || players.filter(p => p.withdrawn_at === null).length < 2) {
    await db.prepare(`UPDATE tcg_tournaments SET status='finished',finished_at=?,revision=revision+1
      WHERE id=? AND revision=? AND status='running'${pauseGuard}`)
      .bind(clock.real,t.id,t.revision,clock.revision).run();
  } else if (clock.now >= endedAt+INTERMISSION_MS) {
    // Polls can overlap. The tournament revision and the round's primary key
    // ensure the same round is created only once.
    await launchRound(db,t,players,history,round+1,t.round_count,endedAt+INTERMISSION_MS,clock);
  }
}

function ownPairing(fixtures, key) {
  return fixtures.find(pair => pair.player_a === key || pair.player_b === key);
}
function mayWatch(player, own, adminHosting) {
  return adminHosting || Boolean(player && own && own.outcome !== 'pending');
}

async function snapshot(db, t, person, clock) {
  const [players,history] = await Promise.all([roster(db,t.id),pairings(db,t.id)]);
  const names = new Map(players.map(p => [p.account_key,p.account_name]));
  const me = players.find(player => player.account_key === person.key);
  const round = latestRound(history);
  const fixtures = history.filter(p => p.round_number === round);
  const own = ownPairing(fixtures,person.key);
  const canWatch = mayWatch(me,own,person.role === 'admin' && !t.flamingo_plays);
  function viewPairing(p) {
    return {
      game:p.game_id, table:p.table_number, round:p.round_number,
      first:names.get(p.player_a), second:names.get(p.player_b) ?? null,
      outcome:p.outcome, own:p===own
    };
  }
  const ended = roundEnd(history,round);
  const nextAt = t.status === 'running' && ended !== null && round < t.round_count ? ended+INTERMISSION_MS : null;
  return {
    ...summarize(t), round, nextAt, paused:clock.paused, serverNow:clock.now,
    members:players.filter(p => p.withdrawn_at === null).length,
    flamingoPlays:Boolean(t.flamingo_plays),
    ready:players.filter(p => p.withdrawn_at === null && validDeck(t,p.deck_key)).length,
    viewer:{ joined:Boolean(me), withdrawn:Boolean(me && me.withdrawn_at !== null), deck:me?.deck_key ?? null,
      game:own?.game_id ?? null, outcome:own?.outcome ?? null, canWatch },
    standings:swissStandings(toPlayers(players),toResults(history)).map(({id,...scores}) => ({name:names.get(id),...scores})),
    matches:fixtures.map(viewPairing),
    ...(t.status==='finished'?{results:history.map(viewPairing)}:{})
  };
}

async function matchRoute(db, route, method, request, person, clock, response, recordResult) {
  if (!(method === 'GET' && route === 'tournaments/match/current') &&
      !(method === 'POST' && ['tournaments/match/coin','tournaments/match/first','tournaments/match/play','tournaments/match/forfeit'].includes(route))) {
    return response({error:'Nicht gefunden.'},404);
  }
  const body = method === 'POST' ? await readJsonObject(request) : {};
  const id = method === 'GET' ? new URL(request.url).searchParams.get('id') : body.id;
  if (typeof id !== 'string' || !id || id.length > 64) return response({error:'Ungültige Partie.'},400);
  const row = await db.prepare(gameSelect+' WHERE p.game_id=?').bind(id).first();
  if (!row || row.tournament_status === 'cancelled') return response({error:'Partie nicht verfügbar.'},404);
  const you = row.player_a === person.key ? 0 : row.player_b === person.key ? 1 : -1;
  if (you < 0) {
    if (method !== 'GET') return response({error:'Zuschauer dürfen keine Spielaktionen ausführen.'},403);
    const own = await db.prepare(`SELECT outcome FROM tcg_tournament_pairings
      WHERE tournament_id=? AND round_number=? AND (player_a=? OR player_b=?)`)
      .bind(row.tournament_id,row.round_number,person.key,person.key).first();
    if (!mayWatch(Boolean(own),own,person.role==='admin'&&!row.flamingo_plays)) {
      return response({error:'Zuschauen ist nach deiner eigenen Partie oder bei einem Freilos möglich.'},403);
    }
  } else if (method === 'POST' && (row.first_withdrawn !== null || row.second_withdrawn !== null)) {
    return response({error:'Diese Partie ist wegen eines Rückzugs beendet.'},409);
  }

  const state = JSON.parse(row.state);
  const game = engine(row.mode);
  let changed = false;
  if (!clock.paused && row.outcome === 'pending') {
    if (row.first_withdrawn !== null || row.second_withdrawn !== null) {
      state.phase = 'finished';
      state.winner = row.first_withdrawn !== null && row.second_withdrawn !== null ? 'draw' : row.first_withdrawn !== null ? 1 : 0;
      state.endReason = 'withdrawal';
      changed = true;
    } else {
      changed = game.advance(state,clock.now);
    }
  }
  if (!changed && method === 'POST') {
    if (clock.paused) return response({error:'Ho-Oh hat alle Multiplayer-Spiele pausiert.',paused:true},423);
    if (row.outcome !== 'pending' || (body.revision !== row.revision && !(row.mode==='tcg'&&route.endsWith('/play')&&Mini.canConfirm(state,body.sequence)))) {
      return response({error:'Spielstand geändert. Bitte aktualisieren.'},409);
    }
    if (route.endsWith('/coin') && you === 0) changed = game.coin(state,body.choice,clock.now);
    if (route.endsWith('/first')&&row.mode==='tcg') changed=Mini.chooseFirst(state,you,body.first,clock.now);
    if (route.endsWith('/play')) changed = row.mode==='tcg'?Mini.play(state,you,body.index,clock.now):row.mode === 'mes' ?
      MES.play(state,you,body.action,clock.now) : Catch.play(state,you,body.idCard,body.slot,clock.now);
    if (route.endsWith('/forfeit')) {
      state.phase = 'finished'; state.winner = 1-you; state.endReason = 'forfeit'; changed = true;
    }
    if (!changed) return response({error:'Aktion nicht möglich.'},409);
  }
  if (changed) {
    if (!await saveGame(db,row,state,clock,recordResult,method==='POST')) {
      return response({error:'Spielstand geändert. Bitte aktualisieren.'},409);
    }
    row.revision++;
  }
  if (state.phase === 'finished' && row.tournament_status === 'running') {
    // A finished match screen also polls, so the next round can begin while
    // players are still looking at their results.
    const tournament = await db.prepare(`SELECT ${tournamentColumns} FROM tcg_tournaments
      WHERE id=? AND status='running' AND NOT EXISTS (
        SELECT 1 FROM tcg_tournament_rounds r WHERE r.tournament_id=tcg_tournaments.id AND r.round_number>?
      )`).bind(row.tournament_id,row.round_number).first();
    if (tournament) await advanceTournament(db,tournament,clock,recordResult);
  }
  return response({match:{...game.publicState(state,Math.max(0,you),you<0),spectator:you<0,
    names:[row.host_name,row.guest_name],paused:clock.paused,serverNow:clock.now,revision:row.revision}});
}

export async function handleTournament(request, route, person, db, clock, response, recordResult) {
  const method = request.method;
  try {
    if (route.startsWith('tournaments/match/')) return await matchRoute(db,route,method,request,person,clock,response,recordResult);
    if (method === 'GET' && route === 'tournaments/archive') {
      const requested = new URL(request.url).searchParams.get('id');
      if (requested) {
        const tournament = await byId(db,requested);
        if (tournament?.status !== 'finished') return response({error:'Turnier nicht gefunden.'},404);
        return response({tournament:await snapshot(db,tournament,person,clock)});
      }
      const raw = new URL(request.url).searchParams.get('page') ?? '0';
      const page = Number(raw);
      if (!Number.isSafeInteger(page) || page<0 || page>1000) return response({error:'Ungültige Archivseite.'},400);
      const list = await db.prepare(`SELECT ${tournamentColumns} FROM tcg_tournaments
        WHERE status='finished' ORDER BY created_at DESC,id DESC LIMIT 21 OFFSET ?`).bind(page*20).all();
      return response({archive:list.results.slice(0,20).map(summarize),hasMore:list.results.length>20});
    }

    let t = await active(db);
    if (method === 'GET' && route === 'tournaments/current') {
      if (t) {
        await advanceTournament(db,t,clock,recordResult);
        t = await active(db);
      }
      return response({tournament:t ? await snapshot(db,t,person,clock) : null,paused:clock.paused});
    }
    if (method !== 'POST') return response({error:'Nicht gefunden.'},404);
    const allowed = ['tournaments/create','tournaments/start','tournaments/join','tournaments/withdraw','tournaments/cancel'];
    if (!allowed.includes(route)) return response({error:'Nicht gefunden.'},404);
    const adminCommand = ['tournaments/create','tournaments/start','tournaments/cancel'].includes(route);
    if (adminCommand && person.role !== 'admin') return response({error:'Nur Ho-Oh darf Turniere verwalten.'},403);
    if (clock.paused) return response({error:'Ho-Oh hat alle Multiplayer-Spiele pausiert.',paused:true},423);
    const body = await readJsonObject(request);

    if (route === 'tournaments/create') {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name || name.length>80 || (!['catch','mes'].includes(body.mode)&&!(body.mode==='tcg'&&body.variant==='standard')) || !isPlayableFormat(body.mode,body.variant) || !acceptsFormat(body.mode,body.variant,body.format) || typeof body.flamingoPlays !== 'boolean') {
        return response({error:'Bitte Turniername und Spielmodus prüfen.'},400);
      }
      const id = crypto.randomUUID();
      const result = await db.prepare(`INSERT OR IGNORE INTO tcg_tournaments
        (id,name,mode,variant,flamingo_plays,created_at)
        SELECT ?,?,?,?,?,? WHERE 1=1${pauseGuard}`)
        .bind(id,name,body.mode,body.variant+(body.timed===false?'-untimed':''),Number(body.flamingoPlays),clock.real,clock.revision).run();
      if (!result.meta.changes) return response({error:'Es ist bereits ein Turnier offen oder aktiv.'},409);
      return response({tournament:await snapshot(db,await byId(db,id),person,clock)},201);
    }

    if (!t || t.id !== body.tournament) return response({error:'Dieses Turnier ist nicht mehr aktiv.'},409);
    if (route === 'tournaments/join') {
      if (t.status !== 'open') return response({error:'Die Anmeldung ist geschlossen.'},409);
      if (person.role==='admin'&&!t.flamingo_plays) return response({error:'Ho-Oh leitet dieses Turnier.'},403);
      if (!validDeck(t,body.deck)) return response({error:'Wähle ein Starterdeck.'},400);
      const joined = await db.prepare(`INSERT INTO tcg_tournament_players
        (tournament_id,account_key,account_name,deck_key,joined_at)
        SELECT id,?,?,?,? FROM tcg_tournaments WHERE id=? AND status='open'${pauseGuard}
        ON CONFLICT(tournament_id,account_key) DO UPDATE SET deck_key=excluded.deck_key`)
        .bind(person.key,person.username,needsDeck(t)?body.deck:null,clock.real,t.id,clock.revision).run();
      if (!joined.meta.changes) return response({error:'Die Anmeldung ist geschlossen oder pausiert.'},409);
    } else if (route === 'tournaments/withdraw') {
      const changed = t.status==='open' ?
        await db.prepare(`DELETE FROM tcg_tournament_players WHERE tournament_id=? AND account_key=?
          AND EXISTS (SELECT 1 FROM tcg_tournaments t WHERE t.id=tournament_id AND t.status='open')${pauseGuard}`)
          .bind(t.id,person.key,clock.revision).run() :
        await db.prepare(`UPDATE tcg_tournament_players SET withdrawn_at=? WHERE tournament_id=? AND account_key=?
          AND withdrawn_at IS NULL AND EXISTS (SELECT 1 FROM tcg_tournaments t WHERE t.id=tournament_id AND t.status='running')${pauseGuard}`)
          .bind(clock.real,t.id,person.key,clock.revision).run();
      if (!changed.meta.changes) return response({error:'Der Turnierstatus hat sich geändert.'},409);
      const updated = await byId(db,t.id);
      await advanceTournament(db,updated,clock,recordResult);
    } else if (route === 'tournaments/start') {
      if (t.status !== 'open') return response({error:'Das Turnier läuft bereits.'},409);
      const players = await roster(db,t.id);
      if (players.length<2 || (t.flamingo_plays && !players.some(p=>p.account_key===person.key)) ||
          players.some(p=>!validDeck(t,p.deck_key))) {
        return response({error:'Mindestens zwei angemeldete Personen müssen bereit sein.'},409);
      }
      if (!await launchRound(db,t,players,[],1,swissRoundCount(players.length),clock.now,clock)) {
        return response({error:'Die Teilnehmerliste hat sich geändert. Bitte erneut starten.'},409);
      }
    } else if (route === 'tournaments/cancel') {
      const stopped = await db.prepare(`UPDATE tcg_tournaments SET status='cancelled',finished_at=?,revision=revision+1
        WHERE id=? AND revision=? AND status IN ('open','running')${pauseGuard}`)
        .bind(clock.real,t.id,t.revision,clock.revision).run();
      if (!stopped.meta.changes) return response({error:'Der Turnierstatus hat sich geändert.'},409);
      return response({tournament:null});
    }
    t = await byId(db,t.id);
    return response({tournament:await snapshot(db,t,person,clock)});
  } catch (error) {
    if (/no such table: (?:main\.)?tcg_tournaments\b/i.test(String(error))) {
      return response({error:'Turniere sind noch nicht eingerichtet.'},503);
    }
    throw error;
  }
}

