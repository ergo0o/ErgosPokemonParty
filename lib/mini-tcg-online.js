import { automaticFinalPrizeIndex } from '../site/src/mini-tcg-match.js';
import { MINI_DECKS } from '../site/src/mini-tcg-catalog.js';
import { miniVisibleGame, newMiniLog, restoreMiniLog } from '../site/src/mini-tcg-replay-core.js';
import { STANDARD_TCG_DECKS } from '../site/src/standard-tcg-decks.js';
import { MINI_TCG_SETUP } from '../site/src/mini-tcg-setup.js';
import { deckFitsFormat, multiplayerFormat } from './multiplayer-formats.js';

const poolFor=variant=>variant==='standard'?STANDARD_TCG_DECKS:MINI_DECKS;
const actionTime = 30_000;
const coinAnimation = 4_000;
const deckLists = new Map([...MINI_DECKS,...STANDARD_TCG_DECKS].map(deck =>
  [deck.id, Object.entries(deck.cards).flatMap(([id, count]) => Array(count).fill(id))]));
const games = new WeakMap();
const shared = decision => ['publicReveal', 'mulliganReveal'].includes(decision.prompt);
const randomWords = () => [...crypto.getRandomValues(new Uint32Array(4))];
const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;

export function isDeck(id, variant='mini') {
  return Boolean(multiplayerFormat('tcg',variant)) && (id === 'random' || (poolFor(variant).some(d=>d.id===id)&&deckFitsFormat('tcg', variant, deckLists.get(id))));
}

// Each log stores its original shuffles, card lists and decisions. All hidden
// information stays on the server until a player is entitled to see it.
function gameFor(s) {
  if (!games.has(s)) games.set(s, restoreMiniLog(s.replay));
  return games.get(s);
}

export function create(decks, now, seed = randomWords(), variant='mini', timed=true) {
  if (decks.length !== 2 || !decks.every(id=>isDeck(id,variant))) throw Error('Invalid TCG deck');
  const pool=poolFor(variant);
  const chosen = decks.map(id=>id==='random'?pool[Math.floor(random()*pool.length)].id:id);
  return {
    id: crypto.randomUUID(), mode: 'tcg', variant, timed, phase: 'coin',
    goal: variant==='standard'?6:MINI_TCG_SETUP.prizeCount, turn: 0, score: [0, 0], winner: null,
    coinDeadline: now + actionTime, coin: null, startAt: null, endAt: null, actionAt: null,
    replay: { version: 1, rulesVersion: 2, mode: 'tcg', variant, first: 0, seed, decks: chosen,
      deckLists: chosen.map(id => deckLists.get(id)), events: [] },
  };
}

export function coin(s, choice, now) {
  if (s.phase !== 'coin' || !['heads', 'tails'].includes(choice)) return false;
  const result = random() < 0.5 ? 'heads' : 'tails';
  s.coin = { choice, result };
  const winner=choice===result?0:1;
  if(s.variant==='standard'){
    s.phase='startChoice';
    s.turn=winner;
    s.choiceAt=now+coinAnimation;
    s.coinDeadline=s.choiceAt+actionTime;
    return true;
  }
  return begin(s,winner,now);
}

function begin(s,first,now){
  s.replay.first = s.turn = first;
  s.phase = 'play';
  s.startAt = now + coinAnimation;
  s.endAt = s.timed===false?null:s.startAt + multiplayerFormat('tcg',s.variant).durationMs;
  s.actionAt = s.timed===false?null:s.startAt + actionTime;
  const game = newMiniLog(s.replay);
  games.set(s, game);
  s.motion = game.takeMotion();
  return true;
}

export function chooseFirst(s,seat,first,now){
  if(s.phase!=='startChoice'||seat!==s.turn||![0,1].includes(first)||now<s.choiceAt||now>=s.coinDeadline)return false;
  return begin(s,first,now);
}

export function points(s, seat) {
  return s.score[seat];
}

function finish(s, winner, reason, now) {
  if (s.variant==='mini' && winner === null && (reason === 'knockout' || reason === 'time')) {
    const previous = s.replay;
    s.completedDurationMs = (s.completedDurationMs ?? 0) + Math.max(0, Math.min(now, s.endAt ?? now) - (s.startAt ?? now));
    const rounds = [...(previous.rounds ?? []), { ...previous, rounds: undefined, end: { winner: 'draw', reason, score: [...s.score] } }];
    s.sequenceBase = (s.sequenceBase ?? 0) + previous.events.length + 1;
    s.replay = { version: previous.version, rulesVersion: previous.rulesVersion, mode: previous.mode, variant: previous.variant, first: 0, seed: randomWords(), decks: previous.decks, deckLists: previous.deckLists, events: [], tiebreaker: true, rounds };
    Object.assign(s, { phase: 'coin', winner: null, endReason: null, turn: 0, score: [0,0], coin: null, coinDeadline: now + actionTime, startAt: null, endAt: null, actionAt: null, motion: [], last: null, acknowledged: [] });
    games.delete(s);
    return;
  }
  s.phase = 'finished';
  s.winner = winner ?? 'draw';
  s.endReason = reason;
}

function commitOne(s, game, index, now, automatic) {
  const { player, prompt, options } = game.decision;
  const a = options[index];
  const setup = game.state.turn === 0;
  s.acknowledged = [];
  s.last = !setup && ['attack', 'retreat', 'ability', 'play', 'useStadium', 'tool', 'stadium', 'bench', 'evolve', 'attach'].includes(a.kind)
    ? { kind: a.kind, player, card: a.card, attackIndex: a.attackIndex, index: a.index, target: a.target?.id, payment: a.payment }
    : null;
  if (prompt === 'starter' || prompt === 'openingBench') s.last = null;
  game.dispatch(index);
  s.replay.events.push([index, now - s.startAt, automatic]);
  s.motion = game.takeMotion();
  s.turn = game.decision?.player ?? game.state.current;
  s.score = game.state.turn > 0
    ? game.state.players.map(p => s.goal - p.prizes.length)
    : [0, 0];
  if (game.state.result) finish(s, game.state.result.winner, game.state.result.reason, now);
  else s.actionAt = s.timed===false?null:now + actionTime;
  return true;
}

// Record every automatic choice as an ordinary replay event. Existing logs
// replay unchanged, and the complete award is atomic for both clients.
function commit(s,game,index,now,automatic){
  commitOne(s,game,index,now,automatic);
  const last=s.last,motion=[...s.motion];
  let next;
  while(s.phase==='play'&&(next=automaticFinalPrizeIndex(game.decision))>=0){
    commitOne(s,game,next,now,true);
    motion.push(...s.motion);
  }
  if(s.phase!=='coin'){s.last=last;s.motion=motion;}
  return true;
}

export function canConfirm(s, sequence) {
  return s.phase === 'play' && sequence === (s.sequenceBase ?? 0) + s.replay.events.length && s.acknowledged?.length === 1 &&
    shared(gameFor(s).decision);
}

export function play(s, seat, index, now) {
  if (s.phase !== 'play' || now < s.startAt || (s.timed!==false&&now >= Math.min(s.actionAt, s.endAt))) return false;
  const game = gameFor(s);
  const decision = game.decision;
  if (!Number.isInteger(index) || !decision.options[index]) return false;
  if (!shared(decision)) return seat === decision.player && commit(s, game, index, now, false);
  if (s.acknowledged?.includes(seat)) return false;
  s.acknowledged ??= [];
  s.acknowledged.push(seat);
  if (s.acknowledged.length === 2) return commit(s, game, index, now, false);
  return true;
}

export function advance(s, now) {
  if (s.phase === 'coin') return now >= s.coinDeadline && coin(s, 'heads', now);
  if(s.phase==='startChoice')return now>=s.coinDeadline&&begin(s,s.turn,now);
  if (s.phase !== 'play') return false;
  if(s.timed===false)return false;
  if (now >= s.endAt) {
    const [a, b] = s.score;
    finish(s, a === b ? null : Number(b > a), 'time', now);
    return true;
  }
  if (now < s.actionAt) return false;
  const game = gameFor(s);
  const initial=game.decision, source=initial.source, player=initial.player;
  const isTrainer=source&&game.state.turn>0&&initial.prompt!=='action';
  const motion=[];
  for(let i=0;i<256;i++){
    const d=game.decision;if(!d||s.phase!=='play')break;
    const candidates=d.options.flatMap((a,index)=>a.kind!=='pass'&&a.kind!=='end'?[index]:[]);
    const pass=d.options.findIndex(a=>a.kind==='end'||a.kind==='pass');
    const index=isTrainer&&candidates.length?candidates[Math.floor(random()*candidates.length)]:Math.max(0,pass);
    commit(s,game,index,now,true);motion.push(...s.motion);
    if(!isTrainer||s.phase!=='play'||!game.decision||game.decision.prompt==='action'||game.decision.player!==player||game.decision.source!==source)break;
  }
  s.motion=motion;return true;
}

function decisionFor(s, decision, seat, spectator) {
  if (s.phase !== 'play' || !decision) return null;
  if (shared(decision)) {
    if (spectator || s.acknowledged?.includes(seat)) return null;
  } else if (spectator || seat !== decision.player) return null;
  const { options, ...prompt } = decision;
  return { ...prompt, player: seat,
    options: options.map(a => a.target ? { ...a, target: a.target.id } : a) };
}

export function publicState(s, seat, spectator = false) {
  const { id, mode, variant, phase, winner, endReason, goal, score, coin: toss, coinDeadline,
    startAt, endAt, actionAt, turn, last } = s;
  const game = toss && s.phase!=='startChoice' && s.startAt!==null ? gameFor(s) : null;
  return {
    id, mode, variant, timed:s.timed!==false, phase, winner, endReason, goal, score, coin: toss, coinDeadline,
    startAt, endAt, actionAt, turn, you: seat, spectator, choiceAt:s.choiceAt,
    game: game ? miniVisibleGame(game.state, seat, spectator) : null,
    decision: game ? decisionFor(s, game.decision, seat, spectator) : null,
    sequence: (s.sequenceBase ?? 0) + s.replay.events.length,
    tiebreaker: s.replay.tiebreaker === true,
    motion: s.motion ?? [], last: last && (seat === last.player && !spectator ? last : { ...last, index: undefined }),
  };
}

