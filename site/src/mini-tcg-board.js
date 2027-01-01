import {miniMusicKey, miniMusicEnabled, setMiniMusicEnabled, setMiniMusicActive} from './mini-tcg-music.js';
import {coachAdvice} from './mini-tcg-coach.js';
import {miniSoundKey, miniSoundEnabled, setMiniSoundEnabled} from './mini-tcg-sound.js';
import { standardPrefersFirst } from './standard-tcg-start.js';
import { STANDARD_TCG_DECKS } from './standard-tcg-decks.js';
import { MINI_DECKS } from './mini-tcg-catalog.js';
import { HISTORICAL_TRAINING_DECKS } from './historical-training.js';
import {displayCards as cards,displayCardOf as cardOf,displayActionAttack,displayDeckName} from './card-display-de.js';
import { automaticFinalPrizeIndex, createMiniTcgMatch, energyUnits, field, maxHp, miniHandRestriction, miniRetreatLocked, remainingHp, retreatCost } from './mini-tcg-match.js';
import { miniVisibleGame, newMiniLog, projectMiniOnline } from './mini-tcg-replay-core.js';
import { chooseMiniTcgAction } from './mini-tcg-opponent.js';
import { miniDifficulties, resolveMiniDecks } from './mini-tcg-play-options.js';
import { queueMiniOpponent } from './mini-tcg-opponent-motion.js?v=historical-training2';
import { miniCardActionAreas, miniStadiumEffectArea } from './mini-tcg-card-areas.js?v=historical-training4';
import { miniSpecialConditions } from './mini-tcg-conditions.js';
import { miniAttackLocked, miniTurnEffectAmount, miniTurnEffects } from './mini-tcg-turn-effects.js';
import { animateMiniAction, animateMiniCoin, animateMiniPeek, animateMiniPublicReveal, animateMiniRecon, animateMiniSelection, animateMiniTransfers } from './mini-tcg-table-motion.js?v=historical-zone2';

import {pendingStarter, visibleStarter, feedbackSnapshot, feedbackChanges, paintFeedback, clearFeedback, feedbackKey, feedbackEnabled, setFeedbackEnabled, onlineFeedbackChanges, consecutiveOnlineMotion, arenaAppearance, applyArenaAppearance, arenaPreferences, arenaPreferenceKey, setArenaPreference} from './historical-ui-feedback.js';

let starterPreview = null;
const localHistorical = () => !online && Boolean(match?.state.historical);

const starterPreviews = ['BRS/26', 'BRS/94', 'BRS/8', 'BRS/79', 'DLR/3', 'DLR/75', 'MEG/75', 'MEG/56'];
const deckLabel = deck => displayDeckName(deck) + (deck.type ? ' (' + deck.type + ')' : '');
const arenaDecks=[...MINI_DECKS,...STANDARD_TCG_DECKS,...HISTORICAL_TRAINING_DECKS];
const deckLabels = Object.fromEntries(arenaDecks.map(deck => [deck.id, deckLabel(deck)]));
const h = value => escapeStat(String(value));
const backImage = () => path('cards/back.webp');
const back = () => '<img draggable="false" src="' + h(backImage()) + '" alt="">';
const image = (id, cls = '', decorative = false) => '<img class="' + cls + '" draggable="false" decoding="async" src="' +
  h(cards[id].image) + '" alt="' + (decorative ? '' : h(cards[id].name)) + '">';

const prompts = {
  summon: 'Wähle bis zu zwei farblose Pokémon aus deinem Ablagestapel.',
  tachyon: 'Tachyonen-Teilchen: Wähle ein gegnerisches Pokémon für zwei Schadensmarken oder verzichte.',
  moveCountersFrom: 'Wähle ein Pokémon, von dem du Schadensmarken verschieben möchtest.',
  moveCountersTo: 'Wähle ein anderes Pokémon für die Schadensmarken.',
  foeHand: 'Wähle eine Karte aus der aufgedeckten gegnerischen Hand.',
  erikaTarget: 'Wähle ein gegnerisches Basis-Pokémon.',
  millItems: 'Wähle Items für den gegnerischen Ablagestapel.',
  peoniaPrize: 'Wähle bis zu drei verdeckte Preiskarten.',
  peoniaReturn: 'Lege eine Handkarte verdeckt zu den Preiskarten.',
  thortonTarget: 'Wähle das Basis-Pokémon, das du durch die Karte aus dem Ablagestapel ersetzen möchtest.',
  transferSource: 'Wähle ein Bank-Pokémon, von dem du Feuer-Energie verschieben möchtest.',
  selfDamage: 'Wähle eines deiner Pokémon für den Rückstoßschaden.',
  starter: 'Wähle dein aktives Basis-Pokémon.',
  openingBench: 'Wähle Basis-Pokémon für die Bank oder bestätige die Aufstellung.',
  mulliganDraw: 'Wähle, wie viele Zusatzkarten du für den gegnerischen Neustart ziehst.',
  prize: 'Wähle links eine deiner verdeckten Preiskarten.',
  promote: 'Wähle dein neues aktives Pokémon auf der Bank.',
  tmEvolutionTarget: 'Wähle bis zu zwei verschiedene Pokémon auf deiner Bank, die du mit der Technischen Maschine entwickeln möchtest.',
  rareCandyTarget: 'Wähle auf dem Spielfeld das Basis-Pokémon, das du mit Sonderbonbon entwickeln möchtest.',
  rareCandy: 'Wähle die Phase-2-Entwicklung aus deiner Hand.',
  searchBench: 'Wähle ein Basis-Pokémon für deine Bank.',
  searchHand: 'Wähle eine Karte für deine Hand.',
  searchEnergyAttach: 'Wähle eine Energie zum Anlegen.',
  searchEvolution: 'Wähle eine Entwicklung aus deinem Deck.',
  recon: 'Wähle eine der obersten Karten für deine Hand.',
  discard: 'Wähle eine Handkarte für deinen Ablagestapel.',
  heavyBall: 'Wähle ein Basis-Pokémon aus deinen Preiskarten oder schliesse die Auswahl ab.',
  lostZoneHand: 'Wähle eine Handkarte für deine Lost Zone.',
  lostVacuum: 'Wähle ein Stadion oder eine angehängte Pokémon-Ausrüstung für die Lost Zone.',
  bottom: 'Wähle eine Handkarte für die Unterseite des Decks.',
  recover: 'Wähle eine Karte aus deinem Ablagestapel.',
  recoverEnergy: 'Wähle eine Energie aus deinem Ablagestapel.',
  recycle: 'Wähle eine Karte zum Zurückmischen.',
  gust: 'Wähle ein gegnerisches Bank-Pokémon zum Einwechseln.',
  snipe: 'Wähle das Ziel der Attacke.',
  pumpBonus: 'Möchtest du drei Energien (oder alle, falls weniger angelegt sind) zurückmischen und zusätzlich 120 Schaden auf der Bank verursachen?',
  returnEnergy: 'Wähle eine angelegte Energie zum Zurückmischen oder Zurücknehmen.',
  lockAttack: 'Wähle die Attacke, die du sperren möchtest.',
  returnBench: 'Wähle ein gegnerisches Bank-Pokémon zum Zurückmischen.',
  switch: 'Wähle ein Pokémon zum Einwechseln.',
  forcedSwitch: 'Wähle das Bank-Pokémon, das du einwechselst.',
  accelerate: 'Wähle ein Pokémon für die Energie.',
  discardAttached: 'Wähle eine angelegte Energie für den Ablagestapel.',
  returnAttached: 'Wähle eine angelegte Energie für deine Hand oder verzichte.',
  transferAttached: 'Wähle eine angelegte Energie zum Verschieben.',
};

let root, match, stopOpponent, gameSettings, message, activeDrag;
let scene, pendingRetreat, pendingTarget, busy = false;
let rememberedSetup = { own: 'fire', opponent: 'solrock', difficulty: 'normal' };
const coachPreferenceKey='ergo-tcg-coach-v1';
function coachPreference(){try{return globalThis.localStorage?.getItem(coachPreferenceKey)==='on';}catch{return false;}}
function saveCoachPreference(value){try{globalThis.localStorage?.setItem(coachPreferenceKey,value?'on':'off');}catch{}}


export function mountMiniTcgSetup(container, onExit, format = 'mini', historical = false) {
  const pool = historical ? HISTORICAL_TRAINING_DECKS : format === 'standard' ? STANDARD_TCG_DECKS : MINI_DECKS;
  const previews = historical ? pool.map(d=>d.preview) : format === 'standard' ? ['ASC/160','MEG/56','MEG/104','SCR/58','PBL/65','JTG/98','SCR/14','MEG/77','DRI/12','TWM/130'] : starterPreviews;
  const options = '<option value="random">Zufälliges Deck</option>' + pool.map(d =>
    '<option value="' + d.id + '">' + h(deckLabel(d)) + '</option>').join('');
  const select = (key, label) => '<div><label>' + label + '<select name="' + key + '">' + options +
    '</select></label><div data-deck-preview="' + key + '" class="miniDeckPreview"></div></div>';
  const levels = miniDifficulties.map(({ id, label }) => '<option value="' + id + '">' + h(label) + '</option>').join('');
  container.innerHTML = (historical?'<p>Historisches Computertraining · getrennt vom aktuellen Format. Ergebnisse zählen noch nicht zur Rangliste.</p>':'')+'<form class="miniDecks miniPlaySetup"><div class="miniDeckSelect">' +
    select('own', 'Dein Deck') + select('opponent', 'Deck des Computers') + '</div><div class="miniPlaySettings">' +
    '<label>Schwierigkeit<select name="difficulty" aria-describedby="miniDifficultyDescription">' + levels + '</select></label>' +
    '<p id="miniDifficultyDescription"></p><label class="miniCoachSetup"><input type="checkbox" name="coach"'+(coachPreference()?' checked':'')+'> Coach aktivieren</label><small>Freiwillige Tipps der Profi-KI, ohne automatische Spielzüge.</small><button type="submit" class="primary">Partie starten</button></div></form>';
  const form = container.querySelector('form');
  for (const key of ['own', 'opponent', 'difficulty']) form.elements[key].value = key==='difficulty' || pool.some(d=>d.id===rememberedSetup[key]) ? rememberedSetup[key] : 'random';
  const update = () => {
    for (const key of ['own', 'opponent']) {
      const index = pool.findIndex(deck => deck.id === form.elements[key].value);
      form.querySelector('[data-deck-preview="' + key + '"]').innerHTML = index < 0
        ? '<span class="miniRandomPreview">' + back() + '<b aria-hidden="true">?</b></span>' : image(previews[index]);
    }
    container.querySelector('#miniDifficultyDescription').textContent =
      miniDifficulties.find(level => level.id === form.elements.difficulty.value).description;
  };
  update();
  form.onchange = update;
  form.onsubmit = event => {
    event.preventDefault();
    const { own, opponent, difficulty, coach } = Object.fromEntries(new FormData(form));
    saveCoachPreference(coach==='on');
    rememberedSetup = { own, opponent, difficulty };
    const decks = [own,opponent].map(id=>id==='random'?pool[Math.floor(Math.random()*pool.length)].id:id);
    start(decks, { difficulty, onExit, format, historical, coach:coach==='on' });
  };
}

export function startStandardTutorial(tutorial,onExit) {
  return start(tutorial.decks??['mega-lucario','dragapult-hammers'],{difficulty:'easy',format:'standard',tutorial,onExit});
}

export function startMiniTcgPractice(onExit) {
  start(['fire', 'grass'], { difficulty: 'easy', practice: true, onExit });
}


let online, onlineClock;
const seatLabel = seat => online ? online.snapshot.names[seat === 0 ? online.snapshot.you : 1 - online.snapshot.you]
  : seat ? 'Computer' : 'Du';
const tableSeconds = ms => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
};

function onlineTime(snapshot) {
  return snapshot.paused ? snapshot.serverNow : Date.now() + online.offset;
}

export function selectionSnapshotAllowed(s,now){
  if(s.paused||s.spectator)return false;
  if(s.phase==='coin')return s.you===0&&now<s.coinDeadline;
  if(s.phase==='startChoice')return s.you===s.turn&&now>=s.choiceAt&&now<s.coinDeadline;
  return s.phase==='play'&&Boolean(s.decision)&&now>=s.startAt&&(s.timed===false||now<Math.min(s.actionAt,s.endAt));
}
export function selectionSnapshotInvalidated(previous,snapshot){
  return Boolean(previous&&(previous.id!==snapshot.id||previous.you!==snapshot.you||previous.spectator!==snapshot.spectator||snapshot.revision>previous.revision+1||snapshot.paused));
}
function onlineAllowed() {
  if (!online || online.replay || online.requesting) return false;
  return selectionSnapshotAllowed(online.snapshot,onlineTime(online.snapshot));
}

function timerMarkup() {
  return '<div class="miniOnlineTimers"><strong class="actionClock" aria-label="Aktionszeit"></strong>' +
    '<small class="matchClock" aria-label="Partiezeit"></small></div>';
}

function updateOnlineClock() {
  if (!online) return;
  const s = online.snapshot, time = onlineTime(s);
  const action = root.querySelector('.actionClock'), clock = root.querySelector('.matchClock');
  if (!action || !clock) return;
  action.closest('.miniOnlineTimers').hidden=s.timed===false&&s.phase==='play';
  const remaining = ['coin','startChoice'].includes(s.phase) ? s.coinDeadline - time : s.phase === 'finished'
    ? 0 : Math.min(s.actionAt, s.endAt) - Math.max(time, s.startAt);
  action.textContent = tableSeconds(remaining);
  action.classList.toggle('urgent', !s.paused && remaining > 0 && remaining <= 10000);
  action.classList.toggle('expired', !s.paused && s.phase !== 'finished' && remaining <= 0);
  clock.textContent = s.phase === 'finished' ? 'Beendet' : s.endAt ? tableSeconds(s.endAt - Math.max(time, s.startAt)) : s.variant==='standard'?'30:00':'15:00';
  const allowed = onlineAllowed();
  root.classList.toggle('miniOnlineWaiting', !allowed);
  root.querySelectorAll('[data-mini-coin], [data-mini-first], .miniMessageActions [data-mini-choice]').forEach(button => {
    button.disabled = !allowed;
  });
}

async function sendOnline(kind, body = {}) {
  if (!online || online.requesting) return;
  const current = online;
  current.requesting = true;
  updateOnlineClock();
  try {
    await current.send(kind, { revision: current.snapshot.revision, ...body });
  } finally {
    if (current === online) {
      current.requesting = false;
      updateOnlineClock();
    }
  }
}

function onlineExit() {
  const { snapshot: s, replay } = online;
  if (replay || s.spectator || s.phase === 'finished') return sendOnline('leave');
  if (confirm('Möchtest du die Partie wirklich aufgeben?')) return sendOnline('forfeit');
}

function coinTable() {
  setMiniMusicActive(!online.snapshot.spectator);
  clearFeedback(root);
  const s = online.snapshot;
  if(s.phase==='startChoice'){
    root.innerHTML='<header class="miniHeader"><h1>Grosses TCG · Multiplayer</h1>'+timerMarkup()+'<button data-mini-leave>Verlassen</button></header><section class="miniOnlineCoin panel"><h2>Wer beginnt?</h2><p>'+s.names.map(n=>window.partyAccountBadge?.(n)??h(n)).join(' – ')+'</p><p>'+h((s.coin.result==='heads'?'Kopf':'Zahl')+' · '+s.names[s.turn]+' gewinnt den Münzwurf.')+'</p><p role="status">'+h(s.you===s.turn&&!s.spectator?'Du entscheidest, wer beginnt.':s.names[s.turn]+' entscheidet, wer beginnt.')+'</p><button class="primary" data-mini-first="'+s.you+'">Ich beginne</button> <button class="primary" data-mini-first="'+(1-s.you)+'">Gegner beginnt</button><p class="miniNote"></p></section>';
  root.querySelector('.miniHeader').insertAdjacentHTML('afterend','<div class="miniCoinAudio">'+audioSettingsMarkup()+'</div>');bindAudioSettings();
    root.querySelector('[data-mini-leave]').onclick=onlineExit;
    root.querySelectorAll('[data-mini-first]').forEach(b=>{b.hidden=s.spectator||s.you!==s.turn;b.onclick=()=>{if(onlineAllowed())sendOnline('first',{first:Number(b.dataset.miniFirst)});};});
    updateOnlineClock();
    return;
  }
  root.innerHTML = '<header class="miniHeader"><h1>'+(s.variant==='standard'?'Grosses TCG':'Kleines TCG')+' · ' + (s.tiebreaker ? 'Entscheidungsspiel' : 'Multiplayer') + '</h1>' + timerMarkup() +
    '<button type="button" data-mini-leave>' + (s.spectator ? 'Zuschauen beenden' : 'Verlassen') + '</button></header>' +
    '<section class="miniOnlineCoin panel">' + (s.tiebreaker ? '<h2>Gleichstand – Entscheidungsspiel</h2><p>Neue Starthand, drei Preiskarten. Wer nach einer vollständig ausgeführten Aktion weniger Preiskarten hat, gewinnt.</p>' : '') + '<h2>Kopf oder Zahl?</h2><p>'+s.names.map(n=>window.partyAccountBadge?.(n)??h(n)).join(' – ')+'</p><p role="status">' + h(s.you === 0 && !s.spectator
      ? (s.variant==='standard'?'Wähle eine Seite. Der Gewinner entscheidet, wer beginnt.':'Wähle eine Seite. Wer richtig tippt, beginnt.') : s.names[0] + (s.variant==='standard'?' wählt. Der Gewinner entscheidet, wer beginnt.':' wählt. Wer richtig tippt, beginnt.')) +
    '</p><button class="primary" data-mini-coin="heads">Kopf</button> <button class="primary" data-mini-coin="tails">Zahl</button>' +
    '<p class="miniNote" aria-live="polite"></p></section>';
  root.querySelector('.miniHeader').insertAdjacentHTML('afterend','<div class="miniCoinAudio">'+audioSettingsMarkup()+'</div>');bindAudioSettings();
  root.querySelector('[data-mini-leave]').onclick = onlineExit;
  root.querySelectorAll('[data-mini-coin]').forEach(button => {
    button.onclick = () => { if (onlineAllowed()) sendOnline('coin', { choice: button.dataset.miniCoin }); };
  });
  updateOnlineClock();
}

export function stopMiniTcgOnline() {
  if (!online) return;
  setMiniMusicActive(false);
  const close = online.onClose;
  clearInterval(onlineClock);
  online = null;
  TCGPauseOverlay.show(false);
  scene?.abort();
  clearDrag();
  clearFeedback(root);
  root?.remove();
  root = match = null;
  pendingRetreat = pendingTarget = null;
  busy = false;
  $('home').hidden = false;
  close?.();
}

export function miniTcgOnlineStatus(text) {
  const note = online && root?.querySelector('.miniNote');
  if (note) note.textContent = text;
}

export function renderMiniTcgOnline(snapshot, send) {
  const previous = online?.snapshot;
  // Ignore late responses for the same match, even across perspectives; never rewind a rendered board.
  const sameView=previous?.id===snapshot.id&&previous.you===snapshot.you&&previous.spectator===snapshot.spectator;
  if(previous?.id===snapshot.id&&Number.isSafeInteger(snapshot.revision)&&Number.isSafeInteger(previous.revision)&&snapshot.revision<previous.revision)return;
  if (snapshot.id !== previous?.id) {
    energyQueue=null;
    counterQueue=null;
    queuedSearch=null;
    stopMiniTcgOnline();
    online = { snapshot, send, offset: snapshot.serverNow - Date.now() };
    gameSettings = {background: typeof ownBackground === 'function' ? ownBackground() : null};
    scene = new AbortController();
    root = document.createElement('main');
    root.className = 'miniBoard';
    document.body.append(root);
    $('home').hidden = true;
    onlineClock = setInterval(updateOnlineClock, 250);
  }
  // Never replay a local draft across a changed perspective or skipped server revision.
  if(selectionSnapshotInvalidated(previous,snapshot)){energyQueue=null;counterQueue=null;queuedSearch=null;}
  online.send = send;
  online.offset = snapshot.serverNow - Date.now();
  online.snapshot = snapshot;
  TCGPauseOverlay.show(snapshot.paused);
  if (sameView && previous.revision === snapshot.revision) {
    updateOnlineClock();
    return;
  }
  pendingRetreat = pendingTarget = null;
  if (!snapshot.game) {
    if (previous?.game) {
      scene?.abort();
      scene = new AbortController();
      clearDrag();
      busy = false;
      match = null;
      message = '';
      root.classList.remove('miniResolving', 'miniDealing');
    }
    coinTable();
    return;
  }

  const wasPlaying = previous?.id === snapshot.id && previous.game;
  const before = match?.state;
  const local = projectMiniOnline(snapshot);
  const consecutive=consecutiveOnlineMotion(previous,snapshot);
  // Cancel visual work owned by the previous authoritative revision.
  if(wasPlaying&&(busy||!sameView)){scene?.abort();scene=new AbortController();clearDrag();busy=false;}
  const events = consecutive
    ? snapshot.motion.map(event => event.player === undefined ? event : { ...event, player: event.player ^ snapshot.you }) : [];
  const feedback = onlineFeedbackChanges(previous,snapshot,before,local.state,events);
  match = local;
  const last = consecutive && snapshot.last && { ...snapshot.last, player: snapshot.last.player ^ snapshot.you };
  const card = last && cards[last.card];
  message = card && ['attack', 'play', 'stadium', 'tool', 'bench', 'evolve', 'attach'].includes(last.kind) ?
    seatLabel(last.player) + ' · ' + (last.kind === 'attack' ? card.attacks[last.attackIndex].name : card.name) : '';
  const signal = scene.signal;
  const paint = () => {
    if (signal.aborted || online.snapshot.revision !== snapshot.revision) return;
    busy = false;
    render({ evolved: events.filter(event => event.kind === 'evolve').map(event => event.unit) });
    paintFeedback(root,feedback,feedbackEnabled(),window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  };
  if (!wasPlaying && previous?.phase === 'coin' && onlineTime(snapshot) < snapshot.startAt) {
    render({ showDialog: false });
    busy = true;
    const first = snapshot.coin.choice === snapshot.coin.result ? 0 : 1;
    animateMiniCoin(root, { reason: 'start', heads: snapshot.coin.result === 'heads', name: snapshot.names[first] + ' beginnt' }, signal)
      .then(() => animateMiniTransfers(root, snapshot.motion.map(event => ({ ...event, player: event.player ^ snapshot.you })), backImage(), signal))
      .catch(() => {}).finally(paint);
    return;
  }
  if (!events.length && !(['attack', 'retreat'].includes(last?.kind) && consecutive)) {
    paint();
    return;
  }

  busy = true;
  root.classList.add('miniResolving');
  root.querySelector('.miniEffectDialog[open]')?.close();
  const confusion = events.find(event => event.kind === 'coin' && event.reason === 'confusion');
  const animate = async () => {
    if (confusion) await animateMiniCoin(root, confusion, signal);
    if (signal.aborted) return;
    if (last && (!confusion || confusion.heads)) await animateMiniAction(root, before,
      { player: last.player, prompt: 'action' }, last, signal);
    if (signal.aborted) return;
    await animateMiniTransfers(root, events.filter(event => event !== confusion), backImage(), signal, last);
    if (signal.aborted) return;
    if (local.decision && (local.decision.prompt === 'publicReveal' || local.decision.view?.kind === 'peek')) {
      await animateMiniPeek(root, local.decision, backImage(), signal);
    }
  };
  animate().catch(() => {}).finally(paint);
}

// Local Standard start: the winner of the coin toss chooses the first player.
async function standardOpeningCoin(signal, format = 'standard') {
  const ownDeck = '<p class="miniCoinDeck"><strong>Dein Deck:</strong> ' + h(deckLabels[gameSettings.decks[0]] ?? gameSettings.decks[0]) + '</p>';
  root.innerHTML='<header class="miniHeader"><h1>'+ (format === 'standard' ? 'Grosses TCG' : 'Kleines TCG') +'</h1><button data-mini-leave>Verlassen</button></header><section class="miniOnlineCoin panel"><h2>Kopf oder Zahl?</h2>'+ownDeck+'<p>Wer richtig tippt, entscheidet, wer beginnt.</p><button class="primary" data-side="heads">Kopf</button> <button class="primary" data-side="tails">Zahl</button></section>';
  root.querySelector('.miniHeader').insertAdjacentHTML('afterend','<div class="miniCoinAudio">'+audioSettingsMarkup()+'</div>');bindAudioSettings();
  root.querySelector('[data-mini-leave]').onclick=()=>leave('back');
  const choose=(selector,automatic)=>new Promise(resolve=>{
    const controls=[...root.querySelectorAll(selector)];
    const label=document.createElement('p');
    label.className='miniCoinCountdown';
    label.setAttribute('aria-live','off');
    root.querySelector('.miniOnlineCoin').append(label);
    const deadline=Date.now()+30000;
    let interval,finished=false;
    const finish=value=>{
      if(finished)return;
      finished=true;clearInterval(interval);
      signal.removeEventListener('abort',abort);
      controls.forEach(x=>x.disabled=true);
      label.remove();
      resolve(value);
    };
    const abort=()=>finish(null);
    const tick=()=>{
      const seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000));
      label.textContent='Entscheidungszeit: '+seconds+' s';
      if(!seconds)finish(automatic());
    };
    signal.addEventListener('abort',abort,{once:true});
    controls.forEach(b=>b.onclick=()=>finish(b.dataset.side??b.dataset.first));
    label.remove();
    if(signal.aborted)abort();
  });
  const guess=await choose('[data-side]',()=>Math.random()<.5?'heads':'tails');
  if(signal.aborted||guess===null)return null;
  const heads=Math.random()<.5;
  const won=(guess==='heads')===heads;
  await animateMiniCoin(root,{reason:'start',heads,name:won?'Du entscheidest':'Der Computer entscheidet'},signal);
  if(signal.aborted)return null;
  if(!won){
    // Prefer going second in decks that benefit from first-turn attacks;
    // evolution-centric decks generally prefer the first turn.
    const first=format==='standard'?(standardPrefersFirst(gameSettings.decks[1],gameSettings.decks[0])?1:0):1;
    root.querySelector('.miniOnlineCoin').innerHTML='<h2>Der Computer hat gewonnen.</h2><p>'+(first?'Der Computer beginnt.':'Du beginnst.')+'</p>';
    await new Promise(resolve=>setTimeout(resolve,1200));
    return signal.aborted?null:first;
  }
  root.querySelector('.miniOnlineCoin').innerHTML='<h2>Du hast den Münzwurf gewonnen!</h2>'+ownDeck+'<p>Möchtest du anfangen oder als Zweiter spielen?</p><button class="primary" data-first="0">Ich beginne</button> <button class="primary" data-first="1">Computer beginnt</button>';
  if(gameSettings.coach){
    const prefersFirst=format!=='standard'||standardPrefersFirst(gameSettings.decks[0],gameSettings.decks[1]);
    const tip=document.createElement('p');tip.className='miniCoachCoin';
    tip.textContent='Coach: '+(prefersFirst?'Beginne selbst, um deinen Aufbau vorzubereiten.':'Lass den Computer beginnen. Dein Deck profitiert eher von einem frühen Unterstützer oder Angriff.');
    root.querySelector('.miniOnlineCoin').append(tip);
  }
  const first=await choose('[data-first]',()=>format!=='standard'||standardPrefersFirst(gameSettings.decks[0],gameSettings.decks[1])?'0':'1');
  return first===null?null:Number(first);
}

let standardClock=null,standardEndAt=0,standardActionAt=0,standardDecision=null;
function stopStandardClock(){clearInterval(standardClock);standardClock=null;standardDecision=null;}
function updateStandardClock(){
  if(!match||!root||online||match.state.format!=='standard')return;
  const now=Date.now(), d=match.decision;
  const finished=!!match.state.result;
  const action=root.querySelector('.actionClock'),clock=root.querySelector('.matchClock');
  if(!action||!clock)return;
  if(finished){action.textContent='–';clock.textContent='Beendet';stopStandardClock();return;}
  if(d!==standardDecision){standardDecision=d;standardActionAt=now+30000;}
  // Animation is not player decision time.
  if(busy)standardActionAt=Math.max(standardActionAt,now+30000);
  clock.textContent=tableSeconds(standardEndAt-now);
  action.textContent=d?.player===0?tableSeconds(standardActionAt-now):'–';
  action.classList.toggle('urgent',d?.player===0&&standardActionAt-now<=10000);
  if(busy)return;
  if(now>=standardEndAt){
    stopOpponent?.();stopOpponent=null;
    // Best of one: unfinished games are draws, not wins by prize lead.
    match.state.result={winner:null,reason:'time'};
    scene?.abort();
    pendingRetreat=pendingTarget=null;
    $('modal').close();
    render({scheduleOpponent:false,showDialog:false});
    return;
  }
  if(d?.player===0&&now>=standardActionAt){
    const index=chooseMiniTcgAction(match.state,d,gameSettings.difficulty??'normal');
    $('modal').close();
    standardActionAt=now+30000;
    play(index,'Aktionszeit abgelaufen · automatische Entscheidung');
  }
}

async function start(decks, { tiebreaker = false, difficulty, practice = false, onExit, format = 'mini', tutorial = null, historical = false, coach = false } = {}) {
  stopStandardClock();
  starterPreview = null;
  gameSettings = { decks, difficulty, practice, onExit, format, tutorial, historical, coach:Boolean(coach), account:window.TCGAccount?.name, recorded:false, background: typeof ownBackground === 'function' ? ownBackground() : null };
  clearDrag();
  stopOpponent?.();
  stopOpponent = null;
  scene?.abort();
  const signalSource = new AbortController();
  scene = signalSource;
  busy = false;
  pendingRetreat = pendingTarget = null;
  clearFeedback(root);
  root?.remove();
  root = document.createElement('main');
  root.className = 'miniBoard';
  document.body.append(root);
  $('home').hidden = true;
  setMiniMusicActive(true);
  const openingHands = practice && !tiebreaker ? [['BRS/24', 'BRS/21', 'HS/116', 'BRS/130'], ['BRS/6', 'BRS/120', 'HS/115', 'BRS/130']] : undefined;
  const first = tutorial ? 0 : (format==='standard'||tiebreaker) ? await standardOpeningCoin(signalSource.signal,format) : practice || Math.random()<0.5 ? 0 : 1;
  if(first===null||signalSource.signal.aborted)return;
  match = createMiniTcgMatch(decks, { first, tiebreaker, captureMotion: true, openingHands, format, historical, tutorialScenario: tutorial?.scenario });
  message = '';

  render({ scheduleOpponent: false, showDialog: false });
  const draw = animateMiniTransfers(root, match.takeMotion(), backImage(), signalSource.signal);
  if (draw) {
    busy = true;
    root.classList.add('miniResolving', 'miniDealing');
    await draw;
    if (signalSource.signal.aborted) return;
    busy = false;
    root.classList.remove('miniResolving', 'miniDealing');
  }
  render();
}

function leave(destination) {
  setMiniMusicActive(false);
  starterPreview = null;
  energyQueue=null;
  counterQueue=null;
  queuedSearch=null;
  stopStandardClock();
  const { onExit } = gameSettings;
  clearDrag();
  stopOpponent?.();
  stopOpponent = null;
  scene?.abort();
  match = null;
  pendingRetreat = pendingTarget = null;
  busy = false;
  clearFeedback(root);
  root.remove();
  root = null;
  $('home').hidden = false;
  onExit?.(destination);
}

function actionName(a, prompt) {
  const title = a.card && cards[a.card]?.name;
  const target = a.target && cardOf(a.target).name;
  switch (a.kind) {
    case 'prize': return 'Preiskarte '+(a.index+1);
    case 'attack':
    case 'attackChoice': return displayActionAttack(a);
    case 'ability': return cards[a.card].ability;
    case 'play':
    case 'stadium': return title + ' spielen';
    case 'useStadium': return 'Stadion einsetzen';
    case 'bench': return 'Auf Bankplatz ' + (a.slot + 1) + ' spielen';
    case 'evolve': return target + ' zu ' + title + ' entwickeln';
    case 'attach':
    case 'tool': return 'An ' + target + ' anlegen';
    case 'end': return 'Zug beenden';
    case 'pass':
      if (['cyclone', 'evolutionDraw', 'entryAbility'].includes(prompt)) return 'Nein, auslassen';
      if (prompt === 'openingBench') return 'Aufstellung bestätigen';
      return 'Auswahl abschliessen';
    case 'confirm': return a.mode==='draw'?'Karten abwerfen und ziehen':a.mode==='gust'?'Gegnerisches Pokémon V einwechseln':'Ja, einsetzen';
    case 'draw': return a.number ? a.number + (a.number === 1 ? ' Karte ziehen' : ' Karten ziehen') : 'Keine Karte ziehen';
    default:
      if (prompt === 'starter') return 'Als aktives Pokémon aufstellen';
      if (prompt === 'openingBench' && a.kind === 'card') return 'Auf Bankplatz ' + (a.slot + 1) + ' aufstellen';
      return title ?? target ?? (a.number != null ? String(a.number) : a.count != null ? String(a.count) : 'Auswählen');
  }
}

function actionsWhere(decision, predicate) {
  return (decision?.options ?? []).flatMap((option, index) => predicate(option) ? [[option, index]] : []);
}

function choosingUnits(decision) {
  return decision?.options.some(a => a.kind === 'target') &&
    decision.options.every(a => a.kind === 'target' || a.kind === 'pass');
}

function chooseHandTarget(choices) {
  $('modal').close();
  pendingTarget = choices;
  render();
}

function button(index, label, cls = '', body = '') {
  return '<button type="button" class="' + cls + '" data-mini-choice="' + index + '">' + body + h(label) + '</button>';
}

function bindChoices(container, close = false) {
  container.querySelectorAll('[data-mini-choice]').forEach(el => el.onclick = () => {
    if (close) $('modal').close();
    play(Number(el.dataset.miniChoice));
  });
}

function inspect(id, choices, prompt, restriction) {
  const targets = choices.length && choices.every(([action]) => ['attach', 'tool', 'evolve'].includes(action.kind));
  const buttons = targets ? '<button type="button" data-mini-pick-target class="primary">' +
    (choices[0][0].kind === 'evolve' ? 'Entwickeln' : 'Anlegen') + '</button>' :
    choices.map(([a, i]) => button(i, actionName(a, prompt))).join('');
  const view = restriction ? '<div class="miniPreviewImage">' + image(id, 'miniInspectCard') +
    lockedChains(restriction) + '</div><p class="miniRestrictionNote">' + h(miniEffectText[restriction]()) + '</p>' : image(id, 'miniInspectCard');
  const dialog = showCardDetails(view, buttons);
  if (targets) dialog.querySelector('[data-mini-pick-target]').onclick = () => chooseHandTarget(choices);
}

// Read-only preview: a separate top-layer dialog keeps the current draft,
// scroll position and exact legal option indices intact. No play() call.
const eyeIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
function readCardButton(id) {
  return '<button type="button" class="miniReadCard" data-mini-read-card="'+h(id)+'" aria-label="'+h(cards[id].name+' ansehen')+'">'+eyeIcon+'<span>Ansehen</span></button>';
}
function readCardTile(id,body){
  return '<div class="miniPoolTile">'+body+readCardButton(id)+'</div>';
}
function openReadOnlyCard(trigger, id) {
  const parent=trigger.closest('dialog');
  if(!parent?.open||!cards[id]||parent.querySelector('.miniReadDialog[open]'))return;
  const preview=document.createElement('dialog');
  preview.className='miniReadDialog';
  preview.setAttribute('aria-label',cards[id].name+' · Kartenansicht');
  preview.innerHTML='<header><h2>'+h(cards[id].name)+'</h2><button type="button" class="miniReadClose" autofocus>Zurück</button></header>'+
    '<div class="miniReadImage">'+image(id)+'</div>';
  const close=()=>{if(preview.open)preview.close();};
  const parentClosed=()=>close();
  preview.querySelector('.miniReadClose').onclick=close;
  // Escape closes only this preview; never cancels the underlying search.
  preview.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();close();});
  preview.addEventListener('close',()=>{
    parent.removeEventListener('close',parentClosed);
    preview.remove();
    if(trigger.isConnected&&parent.open)trigger.focus({preventScroll:true});
  },{once:true});
  parent.addEventListener('close',parentClosed,{once:true});
  parent.append(preview);
  preview.showModal();
}
function bindReadOnlyCards(container){
  container.querySelectorAll('[data-mini-read-card]').forEach(control=>{
    control.onclick=event=>{
      event.stopPropagation();
      openReadOnlyCard(control,control.dataset.miniReadCard);
    };
  });
}
function inspectPublicPile(player, zone){
  const discard=zone==='discard',title=discard?'Ablagestapel':'Lost Zone';
  const ids=(player[zone]??[]).slice();
  if(discard)ids.reverse();
  const content=ids.length?'<div class="gallery miniPileGallery">'+ids.map(id=>
    '<button type="button" data-mini-read-card="'+h(id)+'" aria-label="'+h(cards[id].name+' ansehen')+'">'+image(id,'',true)+'</button>').join('')+'</div>':
    '<p>'+(discard?'Der Ablagestapel ist leer.':'Die Lost Zone ist leer.')+'</p>';
  bindReadOnlyCards(info('<h2>'+h(title+' · '+seatLabel(player.index))+'</h2>'+content));
}

function inspectStadium(id, choices) {
  const area = miniStadiumEffectArea(id);
  const controls = area && choices.length ? cardHit(area, 'Stadioneffekt einsetzen',
    'data-mini-choice="' + choices[0][1] + '"', 'stadium') : '';
  const fallback = area && !['OBF/196','PGO/68','PAL/171','CRI/80','POR/77'].includes(id) ? '' : choices.map(([a,i])=>button(i,'Stadioneffekt einsetzen')).join('');
  const dialog = showCardDetails('<div class="miniPreviewImage miniStadiumInspect">' + image(id, 'miniInspectCard') + controls + '</div>', fallback);
  dialog.querySelector('.miniCardHit')?.focus();
}

function showCardDetails(cardView, buttons) {
  const d = info(cardView + '<div class="miniModalActions">' + buttons + '</div>');
  bindChoices(d, true);
  return d;
}

function hitStyle([left, top, right, bottom]) {
  return 'left:' + left + '%;top:' + top + '%;width:' + (right - left) + '%;height:' + (bottom - top) + '%';
}

function cardHit(area, label, attribute, kind) {
  return '<button type="button" class="miniCardHit miniHit-' + kind + '" ' + attribute +
    ' style="' + hitStyle(area) + '" aria-label="' + h(label) + '" title="' + h(label) + '"></button>';
}

function blockedAttacks(unit) {
  const { state } = match;
  if (state.players[unit.owner].active !== unit) return [];
  return cardOf(unit).attacks.flatMap((attack, index) => {
    const reason = unit.paralyzed ? 'Paralysiert' : unit.asleep ? 'Schläft' :
      miniAttackLocked(unit, index, state.turn) ? 'Gesperrt' : null;
    return reason ? [{ index, label: attack.name + ' · ' + reason }] : [];
  });
}

function unitControls(unit, choices, retreats, blocked) {
  const areas = miniCardActionAreas(unit.stack.at(-1));
  if (!areas || areas.provisional) return '';
  const controls = choices.map(([action, index]) => {
    if(action.copyCard || areas.provisional) return '';
    const area = action.kind === 'attack' ? areas.attacks[action.attackIndex] : areas.ability;
    return area ? cardHit(area, actionName(action), 'data-mini-choice="' + index + '"', action.kind) : '';
  });
  for (const { index, label } of blocked) {
    if (areas.attacks[index]) controls.push(cardHit(areas.attacks[index], label, 'disabled', 'attack-blocked'));
  }
  if (retreats.length) {
    controls.push(cardHit(areas.retreat, 'Rückzug · ' + retreatCost(unit, match.state) + ' Energie', 'data-mini-card-retreat', 'retreat'));
  }
  return controls.join('');
}

function bindUnitControls(container, unit, retreats) {
  bindChoices(container, true);
  container.querySelectorAll('[data-mini-card-retreat]').forEach(control => control.onclick = () => {
    $('modal').close();
    pendingRetreat = { active: unit, choices: retreats };
    render();
  });
}

function inspectUnit(unit, choices, retreats) {
  const ordered = [
    ...unit.stack.slice().reverse().map((id, index) => ({ id, description: index ? 'Vorentwicklung' : 'Pokémon im Spiel' })),
    ...unit.energy.map(id => ({ id, description: 'Angehängte Energie' })),
  ];
  if (unit.tool) ordered.push({ id: unit.tool, description: 'Angehängte Pokémon-Ausrüstung' });
  const blocked = blockedAttacks(unit);
  const overlay = unitControls(unit, choices, retreats, blocked);
  const layout = miniCardActionAreas(unit.stack.at(-1));
  const measured = layout && !layout.provisional;
  const fallbackChoices = choices.filter(([a])=>!measured || a.copyCard || !(a.kind==='attack' ? layout.attacks[a.attackIndex] : layout.ability));
  const extra = fallbackChoices.map(([a,i])=>button(i,actionName(a)+(a.copyCard?' · '+cards[a.copyCard].name:''))).join('');
  const fallback = measured ? extra : extra +
    blocked.map(({ label }) => '<button type="button" disabled>' + h(label) + '</button>').join('') +
    (retreats.length ? '<button type="button" data-mini-card-retreat>Rückzug</button>' : '');
  if (ordered.length === 1) {
    const d = info(pokemonPreview(unit, overlay) + (fallback ? '<div class="miniModalActions">' + fallback + '</div>' : ''), 'miniCardInspectModal');
    bindUnitControls(d, unit, retreats);
    return;
  }

  const d = info('<div class="miniStackCarousel">' +
    '<button type="button" data-mini-prev aria-label="Vorherige Karte">‹</button>' +
    '<div class="miniCarouselCard"></div>' +
    '<button type="button" data-mini-next aria-label="Nächste Karte">›</button>' +
    '<p class="miniCarouselCaption" aria-live="polite"></p></div><div class="miniModalActions"></div>', 'miniCardInspectModal');
  const prev = d.querySelector('[data-mini-prev]');
  const next = d.querySelector('[data-mini-next]');
  const content = d.querySelector('.miniCarouselCard');
  const caption = d.querySelector('.miniCarouselCaption');
  const actions = d.querySelector('.miniModalActions');
  let current = 0;

  function show(index) {
    if (index < 0 || index >= ordered.length) return;
    current = index;
    const previousFocus = document.activeElement;
    const { id, description } = ordered[index];
    content.innerHTML = index === 0 ? pokemonPreview(unit, overlay) : image(id, 'miniInspectCard');
    caption.textContent = cards[id].name + ' · ' + description + ' · ' + (index + 1) + ' von ' + ordered.length;
    prev.disabled = index === 0;
    next.disabled = index === ordered.length - 1;
    if (prev.disabled && previousFocus === prev) next.focus();
    if (next.disabled && previousFocus === next) prev.focus();
    actions.innerHTML = index === 0 ? fallback : '';
    bindUnitControls(d, unit, retreats);
  }

  prev.onclick = () => show(current - 1);
  next.onclick = () => show(current + 1);
  d.onkeydown = event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(current + (event.key === 'ArrowLeft' ? -1 : 1));
  };
  show(0);
  (d.querySelector('.miniCardHit:not(:disabled)') ?? next).focus();
}

function chooseRetreatTarget(target) {
  const { active, choices } = pendingRetreat;
  const payments = choices.filter(([a]) => a.target === target);
  if (payments.length === 1) {
    play(payments[0][1]);
    return;
  }
  const cost = retreatCost(active, match.state);
  const readableCost = cost + (cost === 1 ? ' Energie-Einheit ablegen.' : ' Energie-Einheiten ablegen.');
  const options = payments.map(([action, index]) => {
    const ids = action.payment.map(i => active.energy[i]);
    return button(index, ids.map(id => cards[id].name).join(' + '), '', '<span class="miniPaymentCards">' +
      ids.map(id => image(id, '', true)).join('') + '</span>');
  }).join('');
  const d = info('<h2>Energien für den Rückzug</h2><p>' + h(readableCost) +
    '</p><div class="miniChoices">' + options + '</div>');
  bindChoices(d, true);
}

async function play(index, announcement) {
  if (!match?.decision || busy || match.state.result) return;
  const decision = match.decision;
  if (online) {
    if (!onlineAllowed() || !decision.options[index]) return;
    const s = online.snapshot;
    const action = decision.options[index];
    const signal = scene.signal;
    const animation = animateMiniPublicReveal(root, decision, action, backImage(), signal) ??
      animateMiniRecon(root, decision, action, backImage(), signal) ??
      animateMiniSelection(root, decision, action, backImage(), signal);
    if (animation) {
      busy = true;
      await animation;
      if (signal.aborted) return;
      busy = false;
    }
    if (s.revision === online.snapshot.revision) await sendOnline('play', { index, sequence: s.sequence });
    if (!signal.aborted && s.revision === online.snapshot.revision) render();
    return;
  }
  const { options, player, prompt } = decision;
  const a = options[index];
  if (!a) return;
  const beforeFeedback = feedbackSnapshot(match.state);
  const selectedStarter = localHistorical() ? pendingStarter(match, decision, a) : null;
  const signal = scene.signal;
  pendingRetreat = pendingTarget = null;
  const animated = animateMiniPublicReveal(root, decision, a, backImage(), signal) ??
    animateMiniRecon(root, decision, a, backImage(), signal) ??
    animateMiniSelection(root, decision, a, backImage(), signal) ??
    (a.kind === 'retreat' && animateMiniAction(root, match.state, decision, a, signal));
  if (animated) {
    busy = true;
    root.classList.add('miniResolving');
    await animated;
    if (signal.aborted) return;
  }
  if (announcement) message = announcement;
  else if (prompt === 'lockAttack') message = displayActionAttack(a) + ' ist gesperrt.';
  else if (prompt === 'action') {
    if (a.kind === 'attack') message = (player ? 'Computer · ' : 'Du · ') + displayActionAttack(a);
    else if (a.kind === 'retreat') message = cardOf(a.target).name + ' rückt nach.';
    else message = '';
  }
  match.dispatch(index);
  // Keep the decisions in the engine/replay protocol, but no player click is
  // needed when the award takes every remaining prize. Take highest index
  // first so all transfer animations retain their original positions.
  for(let next; (next=automaticFinalPrizeIndex(match.decision))>=0;)match.dispatch(next);
  if (selectedStarter) starterPreview = selectedStarter;
  if (!visibleStarter(match, starterPreview)) starterPreview = null;
  const actions = match.takeMotion();
  if (actions.some(action => action.kind !== 'evolve')) root.querySelector('.miniEffectDialog[open]')?.close();
  if (a.kind === 'attack') {
    const confusion = actions.find(event => event.kind === 'coin' && event.reason === 'confusion');
    busy = true;
    root.classList.add('miniResolving');
    root.querySelector('.miniNote').textContent = message;
    if (confusion) await animateMiniCoin(root, confusion, signal);
    if (signal.aborted) return;
    if (!confusion || confusion.heads) await animateMiniAction(root, match.state, decision, a, signal);
    if (signal.aborted) return;
  }
  const transfers = animateMiniTransfers(root, actions.filter(event => event.kind !== 'coin' || event.reason !== 'confusion'), backImage(), signal,
    { player, kind: a.kind, index: a.index });
  if (transfers) {
    busy = true;
    root.classList.add('miniResolving');
    await transfers;
    if (signal.aborted) return;
  }
  if (gameSettings.tutorial && (match.state.result || match.state.current !== 0 || (match.decision?.prompt === 'action' && gameSettings.tutorial.goal(match.state)))) {
    const tutorial = gameSettings.tutorial;
    const success = tutorial.goal(match.state);
    busy = false;
    leave('tutorial');
    tutorial.onFinish(success);
    return;
  }
  const next = match.decision;
  if (next?.prompt === 'publicReveal' || (next?.view?.kind === 'peek' && decision.source !== next.source)) {
    const peek = animateMiniPeek(root, next, backImage(), signal);
    if (peek) {
      busy = true;
      root.classList.add('miniResolving');
      await peek;
      if (signal.aborted) return;
    }
  }
  busy = false;
  root.classList.remove('miniResolving');
  render({ evolved: actions.filter(action => action.kind === 'evolve').map(action => action.unit) });
  if (beforeFeedback) paintFeedback(root, feedbackChanges(beforeFeedback, feedbackSnapshot(match.state), actions),
    feedbackEnabled(), window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function promptText(decision) {
  const source = cards[decision.source];
  if (decision.prompt === 'cyclone' || decision.prompt === 'evolutionDraw' || decision.prompt === 'entryAbility') {
    return 'Möchtest du die Fähigkeit «' + source.ability + '» von ' + source.name + ' einsetzen?';
  }
  if (decision.prompt === 'pumpBonus' && decision.context?.energyCount) {
    const n=decision.context.energyCount;
    return 'Möchtest du ' + n + (n===1?' Energie':' Energien') + ' ins Deck zurückmischen und zusätzlich 120 Schaden auf der Bank verursachen?';
  }
  if (decision.prompt === 'returnEnergy' && decision.context?.pump) return 'Wähle die Energie zum Zurückmischen ins Deck.';
  if (decision.prompt === 'publicReveal') return 'Die aufgedeckten Karten sind für beide Spieler sichtbar.';
  if (decision.prompt === 'beatScalesCards') return 'Wähle eine Basis-Energie oder schliesse die Auswahl ab.';
  if (decision.prompt === 'mulliganReveal') return decision.shownBy
    ? (online ? seatLabel(1) : 'Der Computer') + ' hat kein Basis-Pokémon.' : 'Du hast kein Basis-Pokémon.';
  if (decision.prompt.startsWith('beatScales:')) {
    return 'Wähle das Drachen-Pokémon für ' + cards[decision.prompt.split(':')[1]].name + '.';
  }
  return prompts[decision.prompt] ?? 'Wähle eine Option.';
}

function status() {
  if (pendingRetreat) return 'Wähle auf deiner Bank das neue aktive Pokémon.';
  if (pendingTarget) return 'Wähle das markierte Pokémon auf dem Spielfeld.';
  const { result } = match.state;
  const d = match.decision;
  if (result) {
    if (online) {
      const win = result.winner === null ? 'Unentschieden.' : seatLabel(result.winner) + ' gewinnt.';
      const reason = { time: 'Die Spielzeit ist abgelaufen.', deck: 'Beim Nachziehen war das Deck leer.',
        forfeit: 'Die Partie wurde aufgegeben.', admin: 'Flamingo hat die Partie beendet.' }[result.reason];
      return [win, reason].filter(Boolean).join(' ');
    }
    if (result.winner === null) return (result.reason==='time'?'Die Spielzeit ist abgelaufen. ':'')+'Gleichstand. Ein Entscheidungsspiel bestimmt den Sieger.';
    const win = result.winner ? 'Der Computer gewinnt.' : 'Du hast gewonnen.';
    if (result.reason === 'deck') return win + ' Beim Nachziehen war das Deck leer.';
    if (result.reason === 'tiebreaker') return win + ' Der Preisvorsprung entscheidet.';
    return win;
  }
  if (online) {
    const s = online.snapshot;
    if (online.replay) return s.names[s.turn] + ' ist am Zug.';
    if (s.paused) return 'Flamingo hat die Partie pausiert.';
    if (!d) return s.spectator ? s.names[s.turn] + ' ist am Zug.' :
      s.you === s.turn || (s.last && s.last.player === s.you) ? 'Warte auf die andere Person.' : s.names[s.turn] + ' ist am Zug.';
  }
  if (d.player) return 'Der Computer ist am Zug.';
  return d.prompt === 'action' ? 'Du bist am Zug.' : promptText(d);
}

function flipCard(id) {
  return '<span class="miniFaceReveal"><span class="miniFaceRevealInner">' +
    '<span class="miniRevealBack">' + back() + '</span><span class="miniRevealFront">' +
    image(id, '', true) + '</span></span></span>';
}

function mulliganDialog(decision) {
  const cardsShown = decision.revealed.map((id, index) => '<button type="button" data-mini-mulligan="' + index +
    '" aria-label="' + h(cards[id].name) + '">' + flipCard(id) + '</button>').join('');
  return '<dialog class="miniEffectDialog miniCardSelection" aria-labelledby="miniEffectTitle"><h2 id="miniEffectTitle">' +
    h(promptText(decision)) + '</h2><p>' + (decision.shownBy
    ? (online ? 'Schau dir die Karten an. Danach wird die Hand ins Deck gemischt und neu gezogen.' :
      'Du kannst seine Handkarten anklicken und anschauen. Danach mischt der Computer sie ins Deck und zieht neu.')
    : 'Du kannst deine Handkarten anschauen. Danach mischst du sie ins Deck und ziehst neu.') +
    '</p><div class="miniMulliganCards">' + cardsShown + '</div><div class="miniMulliganPreview" hidden></div>' +
    '<div class="miniSelectionActions">' + button(0, decision.shownBy ? 'Weiter' : 'Neu ziehen', 'primary') + '</div></dialog>';
}

function publicRevealDialog(decision) {
  const { revealed, destinations, label, shownBy, source } = decision;
  const headings = {
    opponentHand: 'Gegnerische Handkarten für Poltergeist', inspect: 'Aufgedeckte Handkarten',
    top: 'Die obersten Karten werden aufgedeckt', bottom: 'Die untersten Karten werden aufgedeckt',
    mill: 'Karten kommen auf den Ablagestapel', fortune: 'Aufgedeckte Karten der Banditenschwestern', recover: 'Karten aus dem Ablagestapel', search: 'Diese Karten wurden im Deck gefunden',
  };
  const destinationNames = { discard: 'Ablagestapel', deck: 'Zurück ins Deck', hand: 'Auf die Hand' };
  const slots = revealed.map((id, index) => '<button type="button" data-mini-revealed="' + index + '" aria-label="' +
    h(cards[id].name + ' · ' + (destinationNames[destinations?.[index]] ?? '')) + '">' + flipCard(id) +
    '<small>' + h(cards[id].name) + '</small><span>' + h(destinationNames[destinations?.[index]] ?? '') + '</span></button>').join('');
  return '<dialog class="miniEffectDialog miniCardSelection miniPublicReveal" aria-labelledby="miniEffectTitle">' +
    '<p class="miniSelectionSource">' + h(seatLabel(shownBy) + (source ? ' · ' + cards[source].name : '')) +
    '</p><h2 id="miniEffectTitle">' + h(headings[label]??'Aufgedeckte Karten') + '</h2>' + (source==='ASR/50'&&label==='inspect'&&!revealed.some(id=>['Item','Tool','Supporter','Stadium'].includes(cards[id].kind))?'<p>Keine Trainerkarte auf der gegnerischen Hand.</p>':'') + '<div class="miniPublicCards">' + slots + '</div>' +
    '<div class="miniSelectionActions">' + button(0, 'Weiter', 'primary') + '</div></dialog>';
}

function cardSelection(decision) {
  const { view, source } = decision;
  const legal = new Map(actionsWhere(decision, a => a.kind === 'card').map(([a, i]) => [a.index, i]));
  const slots = view.cards.map((id, index) => {
    const title = cards[id].name;
    const tile = view.kind === 'peek' ? flipCard(id) : image(id, '', true);
    const choice = legal.get(index);
    const body = tile + '<small>' + h(title) + '</small>';
    if (choice === undefined) return '<div class="miniPoolUnavailable">' + body + '</div>';
    return '<button type="button" class="miniPoolEligible" data-mini-choice="' + choice + '"' +
      (decision.prompt === 'recon' ? ' data-recon-index="' + index + '"' : '') + ' data-mini-pool-index="' + index + '">' + body + '</button>';
  }).join('');
  const pass = decision.options.findIndex(a => a.kind === 'pass');
  const heading = decision.prompt === 'recon' ? 'Eine Karte auf die Hand nehmen' : promptText(decision);
  const detail = decision.prompt === 'recon' ? 'Die andere Karte kommt verdeckt unter dein Deck.'
    : source === 'JTG/146' ? 'Wähle bis zu zwei Basis-Pokémon oder ein Entwicklungs-Pokémon.'
    : view.kind === 'peek' ? 'Die markierten Karten kannst du auswählen.' : '';
  return '<dialog class="miniEffectDialog miniCardSelection" aria-labelledby="miniEffectTitle"><p class="miniSelectionSource">' +
    h(cards[source].name) + '</p><h2 id="miniEffectTitle">' + h(heading) + '</h2>' + (detail ? '<p>' + h(detail) + '</p>' : '') +
    '<p class="miniReadHint">Karte antippen zum Auswählen · Auge zum Ansehen</p><div class="miniCardPool' + (view.kind === 'peek' ? ' miniPeekPool' : '') + '">' + slots + '</div>' +
    (pass >= 0 ? '<div class="miniSelectionActions">' + button(pass, 'Auswahl abschliessen', 'primary') + '</div>' : '') +
    '</dialog>';
}

// A draft is committed through the existing legal sequential decisions, not by mutating the deck.
let queuedSearch=null;
function searchPlan(d) {
  const rule=cards[d.source]?.rule,c=d.context??{};
  const pokemon=id=>cards[id]?.kind==='pokemon';
  const stage=n=>id=>pokemon(id)&&cards[id].stage===n;
  const energy=id=>['Basic Energy','Special Energy'].includes(cards[id]?.kind);
  const kind=k=>id=>cards[id]?.kind===k;
  const legal=new Set(d.options.filter(a=>a.kind==='card').map(a=>a.index));
  const generic=(id,i)=>legal.has(i);
  if(d.prompt==='bugCatchingSet'&&d.view.kind==='peek'&&(c.selectionStep??0)===0)
    return {labels:['Pflanzen-Pokémon / Energie 1','Pflanzen-Pokémon / Energie 2'],filters:[generic,generic]};
  if(d.prompt==='discard'&&d.view.zone==='hand'&&c.selectionLimit>1&&(c.selectionStep??0)===0)return {labels:Array.from({length:c.selectionLimit},(_,i)=>'Abwerfen '+(i+1)),filters:Array(c.selectionLimit).fill(generic),required:true};
  if(d.context?.primalTurbo&&d.prompt==='searchEnergyAttach'&&c.selectionStep===0)return {labels:['Spezial-Energie 1','Spezial-Energie 2'],filters:[generic,generic]};
  if(['Energy Retrieval','Superior Energy Retrieval','Pal Pad'].includes(rule)&&['recover','recycle'].includes(d.prompt)&&d.view.zone==='discard'&&c.selectionStep===0&&c.selectionLimit>1){
    const count=Math.min(c.selectionLimit,legal.size),label=rule==='Pal Pad'?'Unterstützer ':'Basis-Energie ';
    return {labels:Array.from({length:count},(_,i)=>label+(i+1)),filters:Array(count).fill(generic),required:rule==='Superior Energy Retrieval'};
  }
  if(d.view.zone!=='deck'||d.view.kind==='peek')return null;
  if(rule==="Ciphermaniac's Codebreaking")return {labels:['Obere Karte','Untere Karte'].slice(0,d.view.cards.length),filters:[generic,generic],required:true};
  if(rule==='Dawn')return {labels:['Basis-Pokémon','Phase-1-Pokémon','Phase-2-Pokémon'],filters:[stage(0),stage(1),stage(2)],separate:true};
  if(rule==='Hilda')return {labels:['Entwicklungs-Pokémon','Energie'],filters:[id=>pokemon(id)&&cards[id].stage>0,energy],separate:true};
  if(rule==="Colress's Tenacity")return {labels:['Stadion','Energie'],filters:[kind('Stadium'),energy],separate:true};
  if(rule==='Arven'&&c.batchStep===0)return {labels:['Item','Pokémon-Ausrüstung'],filters:[kind('Item'),kind('Tool')],separate:true};
  if(rule==='Irida'&&(c.batchStep??0)===0)return {labels:['Wasser-Pokémon','Item'],filters:[id=>pokemon(id)&&cards[id].type==='Water',kind('Item')],separate:true};
  if(rule==='Secret Box'&&(c.batchStep??0)===0)return {labels:['Item','Pokémon-Ausrüstung','Unterstützer','Stadion'],filters:['Item','Tool','Supporter','Stadium'].map(kind),separate:true};
  if(rule==="Brock's Scouting")return {labels:['Pokémon','Weiteres Basis-Pokémon'],filters:[generic,stage(0)],brock:true};
  if(rule==='Crispin')return {labels:['Basis-Energie 1','Basis-Energie 2'],filters:[kind('Basic Energy'),kind('Basic Energy')],crispin:true};
  if(c.selectionLimit>1&&c.selectionStep===0)return {labels:Array.from({length:c.selectionLimit},(_,i)=>(d.prompt==='searchBench'?'Basis-Pokémon ':'Karte ')+(i+1)),filters:Array(c.selectionLimit).fill(generic)};
  return null;
}
function bindSelectionDraft(dialog, decision) {
  const pool=dialog.querySelector('.miniCardPool');if(!pool||!decision.view)return;
  const pass=decision.options.findIndex(a=>a.kind==='pass');
  const plan=searchPlan(decision);
  const labels=plan?.labels??[decision.prompt==='searchBench'?'Basis-Pokémon':'Karte'];
  const filters=plan?.filters??[(id,i)=>decision.options.some(a=>a.kind==='card'&&a.index===i)];
  const picked=labels.map(()=>null);
  let active=0;
  const panel=document.createElement('section');panel.className='miniDraftPanel';
  panel.innerHTML='<p>Vorläufige Auswahl · Antippen zum Zurücklegen</p><div class="miniDraftSlots"></div><button type="button" class="primary" data-draft-confirm>Auswählen</button>';
  if(pass>=0)panel.querySelector('p').textContent+=' · Felder dürfen leer bleiben';
  dialog.querySelector('.miniSelectionActions')?.remove();dialog.append(panel);
  // Build all cards, including those eligible only for later categories.
  const tiles=decision.view.cards.map((id,i)=>{
    const tile=document.createElement('button');tile.type='button';tile.className='miniPoolEligible';tile.dataset.coachPoolIndex=String(i);
    tile.innerHTML=image(id,'',true)+'<small>'+h(cards[id].name)+'</small>';
    tile.onclick=()=>{
      if(!eligible(i,active))return;
      picked[active]=i;
      if(plan?.brock&&active===0&&cards[id].stage!==0)picked[1]=null;
      const next=picked.findIndex((v,j)=>j>active&&v===null&&enabled(j));if(next>=0)active=next;
      paint();
    };
    const item=document.createElement('div');item.className='miniPoolTile';
    item.append(tile);item.insertAdjacentHTML('beforeend',readCardButton(id));
    return {item,tile};
  });
  pool.replaceChildren(...tiles.map(({item})=>item));
  bindReadOnlyCards(pool);
  function enabled(j){return !(plan?.brock&&j===1&&(picked[0]===null||cards[decision.view.cards[picked[0]]].stage!==0));}
  function eligible(i,j){
    const id=decision.view.cards[i];
    return enabled(j)&&filters[j](id,i)&&!picked.includes(i)&&
      !(plan?.crispin&&picked.some(v=>v!==null&&cards[decision.view.cards[v]].type===cards[id].type));
  }
  function paint(){
    tiles.forEach(({item,tile},i)=>{item.hidden=picked.includes(i);tile.disabled=!eligible(i,active);});
    const area=panel.querySelector('.miniDraftSlots');area.replaceChildren();
    labels.forEach((label,j)=>{
      const slot=document.createElement('button');slot.type='button';slot.className='miniDraftSlot';
      slot.classList.toggle('miniDraftActive',j===active);slot.textContent=label;slot.disabled=!enabled(j);
      if(picked[j]!==null)slot.insertAdjacentHTML('beforeend',image(decision.view.cards[picked[j]],'',true));
      slot.onclick=()=>{picked[j]=null;if(plan?.brock&&j===0)picked[1]=null;active=j;paint();};area.append(slot);
    });
    // Optional searches may be confirmed with zero cards, including every empty category.
    // Mandatory selections are determined by the engine's legal actions, not by the number of slots.
    panel.querySelector('[data-draft-confirm]').disabled=plan?.required?picked.some(v=>v===null):pass<0&&picked.every(v=>v===null);
    if(coachAvailable()){
      dialog.coachAllowed=picked[active]!==null?[]:decision.options.flatMap((a,i)=>(a.kind==='card'&&eligible(a.index,active)||a.kind==='pass'&&picked.every(v=>v===null))?[i]:[]);
      if(dialog.querySelector('[data-coach-inline]'))refreshCoach();
    }
  }
  panel.querySelector('[data-draft-confirm]').onclick=()=>{
    if(match?.decision!==decision||busy)return;
    if(!plan){const i=decision.options.findIndex(a=>a.kind==='card'&&a.index===picked[0]);play(i<0?pass:i);return;}
    // Convert visible draft positions to card IDs; resolve fresh legal indices after each removal.
    const ids=picked.map(i=>i===null?null:decision.view.cards[i]);
    const steps=plan.separate?ids:ids.filter(Boolean);
    if(!plan.separate&&!plan.required&&steps.length<labels.length)steps.push(null);
    queuedSearch={source:decision.source,prompt:decision.prompt,steps};
    continueSearch(decision);
  };paint();
}
// Queue only explicit legal choices; never mutate the match from the draft.
let energyQueue=null;
function continueEnergyQueue(d){
  const q=energyQueue;if(!q)return false;
  if(!d||d.player!==0||!q.steps.length){energyQueue=null;return false;}
  let step=q.steps[0];
  // The engine can auto-select the final eligible hand energy.
  if(step.prompt==='searchEnergyAttach'&&step.card&&d.prompt==='accelerate'&&d.source===q.source&&d.context?.energy===step.card&&q.steps[1]?.prompt==='accelerate'){q.steps.shift();step=q.steps[0];}
  if(d.prompt!==step.prompt||(step.prompt!=='action'&&d.source!==q.source)){energyQueue=null;return false;}
  if(online&&!online.requesting&&!onlineAllowed()){energyQueue=null;return false;}
  if(online?.requesting||busy){setTimeout(()=>{if(energyQueue===q&&match?.decision===d)continueEnergyQueue(d);},50);return true;}
  const index=d.options.findIndex(a=>step.prompt==='action'?a.kind==='ability'&&a.card===q.source&&a.target?.id===q.abilityUnit:step.prompt==='accelerate'?a.kind==='target'&&a.target?.id===step.unit:step.card===null?a.kind==='pass':a.kind==='card'&&a.card===step.card);
  if(index<0){energyQueue=null;return false;}
  q.steps.shift();if(!q.steps.length)energyQueue=null;
  queueMicrotask(()=>{if(match?.decision===d&&!busy)play(index);else energyQueue=null;});return true;
}
function bindEnergyDraft(dialog,d){
  const bax=d.source==='PAL/60',gate=cards[d.source]?.rule==='Mirage Gate';
  if(d.prompt!=='searchEnergyAttach'||(!bax&&!gate))return false;
  const available=d.options.filter(a=>a.kind==='card'),own=match.state.players[0],units=field(own);
  const eligibleCount=card=>available.filter(a=>a.card===card).length;
  const abilityUnit=bax?d.context?.abilityUnit:null;
  if(bax&&abilityUnit==null)return false;
  const picks=[],limit=bax?available.length:Math.min(2-(d.context?.batchStep??0),available.length);
  const panel=document.createElement('section');panel.className='miniAllocationRows';
  const status=document.createElement('b'),confirm=document.createElement('button');confirm.type='button';confirm.className='primary';confirm.textContent='Energien anlegen';
  dialog.querySelector('.miniCardPool')?.remove();dialog.querySelector('.miniSelectionActions')?.remove();
  const hint=dialog.querySelector('.miniReadHint');if(hint)hint.textContent='Energie mit + auswählen · Auge zum Ansehen';
  dialog.append(status,panel,confirm);
  function paint(){
    panel.replaceChildren();status.textContent=picks.length+' / '+limit+' Energien ausgewählt';
    for(const unit of units){
      const row=document.createElement('section'),name=document.createElement('b');name.textContent=cards[unit.stack.at(-1)].name;row.append(name);
      for(const card of new Set(available.map(a=>a.card))){
        const line=document.createElement('div'),label=document.createElement('span'),minus=document.createElement('button'),plus=document.createElement('button'),value=document.createElement('output');
        label.className='miniAllocationCardLabel';label.textContent=cards[card].name;label.insertAdjacentHTML('beforeend',readCardButton(card));minus.type=plus.type='button';minus.textContent='−';plus.textContent='+';minus.setAttribute('aria-label','Energie entfernen');plus.setAttribute('aria-label','Energie hinzufügen');
        const n=picks.filter(p=>p.card===card&&p.unit===unit.id).length;value.textContent=String(n);
        minus.disabled=!n;plus.disabled=picks.length>=limit||picks.filter(p=>p.card===card).length>=eligibleCount(card)||gate&&picks.some(p=>cards[p.card].type===cards[card].type);
        minus.onclick=()=>{const i=picks.findIndex(p=>p.card===card&&p.unit===unit.id);if(i>=0)picks.splice(i,1);paint();};
        plus.onclick=()=>{picks.push({card,unit:unit.id});paint();};line.append(label,minus,value,plus);row.append(line);
      }panel.append(row);
    }bindReadOnlyCards(panel);confirm.disabled=bax&&!picks.length;
    if(coachAvailable()){
      dialog.coachAllowed=picks.length?[]:null;
      if(dialog.querySelector('[data-coach-inline]'))refreshCoach();
    }
  }
  confirm.onclick=()=>{
    if(match?.decision!==d||busy)return;
    const steps=picks.flatMap((p,i)=>[...(bax&&i?[{prompt:'action'}]:[]),{prompt:'searchEnergyAttach',card:p.card},{prompt:'accelerate',unit:p.unit}]);
    if(gate&&picks.length<2-(d.context?.batchStep??0))steps.push({prompt:'searchEnergyAttach',card:null});
    energyQueue={source:d.source,abilityUnit,steps};continueEnergyQueue(d);
  };paint();return true;
}
function continueSearch(decision){
  if(!queuedSearch)return false;
  const q=queuedSearch;
  if(!decision||decision.player!==0||decision.source!==q.source||decision.prompt!==q.prompt||!q.steps.length){queuedSearch=null;return false;}
  if(online&&!online.requesting&&!onlineAllowed()){queuedSearch=null;return false;}
  // A snapshot may arrive before the preceding request's finally handler.
  if(online?.requesting){
    setTimeout(()=>{if(queuedSearch===q&&match?.decision===decision)continueSearch(decision);},50);
    return true;
  }
  const id=q.steps.shift();
  const index=decision.options.findIndex(a=>id===null?a.kind==='pass':a.kind==='card'&&a.card===id);
  if(index<0){queuedSearch=null;return false;}
  if(!q.steps.length)queuedSearch=null;
  queueMicrotask(()=>{if(match?.decision===decision&&!busy)play(index);else queuedSearch=null;});
  return true;
}
function attackLockDialog(decision) {
  const { options } = decision;
  const target = options[0].target;
  const layout = miniCardActionAreas(target.stack.at(-1));
  const areas = layout?.provisional ? null : layout?.attacks;
  const choices = options.map(({ attack, attackIndex }, index) => {
    const area = areas?.[attackIndex];
    return area ? cardHit(area, displayActionAttack({attack,target}), 'data-mini-choice="' + index + '"', 'attack') : '';
  }).join('');
  const replacements = options.flatMap(({ attack, attackIndex }, index) => areas?.[attackIndex] ? [] : [button(index, displayActionAttack({attack,target}))]).join('');
  return '<dialog class="miniEffectDialog miniAttackLockDialog" aria-labelledby="miniEffectTitle"><h2 id="miniEffectTitle">' +
    h(promptText(decision)) + '</h2>' + pokemonPreview(target, choices) +
    (replacements ? '<div class="miniModalActions">' + replacements + '</div>' : '') + '</dialog>';
}

// These decisions already carry the exact legal options. Do not rebuild them
// from the hand, card IDs or a draft: duplicates may have different owners.
function directCardChoices(decision) {
  const vacuum=decision.prompt==='lostVacuum';
  const options=decision.options.map((a,index)=>{
    if(a.kind==='pass')return '';
    const target=a.target;
    let label=cards[a.card].name,body=image(a.card,'',true);
    if(vacuum){
      if(target){
        const owner=match.state.players[target.owner];
        const position=owner.active?.id===target.id?'Aktiv':'Bankplatz '+(owner.bench.findIndex(u=>u?.id===target.id)+1);
        label+=' · '+(target.owner===0?'Eigenes Pokémon':'Gegnerisches Pokémon')+' · '+position+' · '+cardOf(target).name;
        body='<span class="miniVacuumPair">'+body+image(target.stack.at(-1),'',true)+'</span>';
      }else label+=' · Stadion';
    }
    return readCardTile(a.card,'<button type="button" class="miniPoolEligible" data-mini-choice="'+index+'" aria-label="'+h(label)+'">'+body+'<small>'+h(label)+'</small></button>');
  }).join('');
  const pass=decision.options.findIndex(a=>a.kind==='pass');
  return '<dialog class="miniEffectDialog miniCardSelection miniDirectSelection'+(vacuum?' miniVacuumSelection':'')+'" aria-labelledby="miniEffectTitle"><p class="miniSelectionSource">'+h(cards[decision.source].name)+'</p><h2 id="miniEffectTitle">'+h(promptText(decision))+'</h2>'+
    '<p class="miniReadHint">Karte antippen zum Auswählen · Auge zum Ansehen</p><div class="miniCardPool">'+options+'</div>'+
    (pass>=0?'<div class="miniSelectionActions">'+button(pass,'Auswahl abschliessen','primary')+'</div>':'')+'</dialog>';
}

function effectDialog(decision) {
  if(decision?.prompt==='moveCounterCount')return '';
  if (decision?.prompt === 'lockAttack') return attackLockDialog(decision);
  if (decision?.prompt === 'mulliganReveal') return mulliganDialog(decision);
  if (decision?.prompt === 'publicReveal') return publicRevealDialog(decision);
  if (['foeHand','lostVacuum'].includes(decision?.prompt)) return directCardChoices(decision);
  if (!decision?.source || choosingUnits(decision)) return '';
  if (decision.view) return cardSelection(decision);
  const id = decision.source;
  const layout = miniCardActionAreas(id);
  const ability = layout?.provisional ? null : layout?.ability;
  const confirmation = decision.options.findIndex(action => action.kind === 'confirm' ||
    (decision.prompt === 'evolutionDraw' && action.kind === 'draw'));
  const abilityHit = ability && confirmation >= 0 ? cardHit(ability, cards[id].ability, 'data-mini-choice="' + confirmation + '"', 'ability') : '';
  const actual = decision.options.map((a, index) => {
    const id = a.card ?? a.target?.stack.at(-1);
    return button(index, actionName(a, decision.prompt), a.kind === 'confirm' ? 'primary' : '',
      id ? '<span>' + image(id, '', true) + '</span>' : '');
  }).join('');
  return '<dialog class="miniEffectDialog" aria-labelledby="miniEffectTitle"><div class="miniEffectLayout">' +
    '<div class="miniEffectSource">' + image(id, 'miniEffectCard') + abilityHit +
    '</div><section><h2 id="miniEffectTitle">' + h(promptText(decision)) + '</h2>' +
    (decision.prompt === 'cyclone' ? '<p>Der Gegner wählt eines seiner Bank-Pokémon als neues aktives Pokémon.</p>' : '') +
    '<div class="miniChoices">' + actual + '</div></section></div></dialog>';
}

const energyBadge = {
  G: ['grass', 'Pflanze'], R: ['fire', 'Feuer'], W: ['water', 'Wasser'],
  L: ['lightning', 'Blitz'], P: ['psychic', 'Psycho'], F: ['fighting', 'Kampf'],
  D: ['darkness', 'Unlicht'], M: ['metal', 'Metall'], C: ['colorless', 'Farblos'],
  '*': ['any', 'beliebiger Typ'],
  '~': ['any', 'Wasser oder Kampf'],
};

function stackLayers(unit) {
  return '<div class="miniStackLayers" aria-hidden="true">' +
    unit.stack.slice(0, -1).map((id, i, all) =>
      '<span class="miniStackLayer miniEvolutionLayer" style="--layer:' + (all.length - i) + '">' +
      image(id, '', true) + '</span>').join('') + '</div>';
}

function energyBadges(unit) {
  const symbols = unit.energy.flatMap(id => [...energyUnits(unit, id, match.state)]);
  if (!symbols.length) return '';
  const compact = symbols.length > 3;
  const badges = [];
  if (compact) {
    const counts = new Map();
    for (const symbol of symbols) counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
    badges.push(...counts);
  } else {
    badges.push(...symbols.map(symbol => [symbol, 1]));
  }
  return '<div class="miniEnergyCounts" role="group" aria-label="Angehängte Energien">' +
    badges.map(([symbol, count]) => {
      const [type, label] = energyBadge[symbol];
      const name = count > 1 ? count + ' Energie-Einheiten · ' + label : '1 Energie-Einheit · ' + label;
      return '<span class="miniEnergyCount' + (count > 1 ? ' miniEnergyGrouped' : '') +
        '" role="img" aria-label="' + h(name) + '" title="' + h(name) + '">' +
        '<span class="orb official" data-type="' + type + '" aria-hidden="true"></span>' +
        (count > 1 ? '<b aria-hidden="true">' + count + '</b>' : '') + '</span>';
    }).join('') + '</div>';
}

const miniEffectText = {
  fightingDamageBonus: amount => 'Kampf-Attacken +' + amount + ' Schaden',
  attackDamageTaken: amount => '+' + amount + ' Schaden durch Attacken',
  retreatCostIncrease: amount => '+' + amount + (amount === 1 ? ' Rückzugsenergie' : ' Rückzugsenergien'),
  retreatLock: () => 'Rückzug gesperrt',
  itemLock: () => 'Keine Items spielen',
  evolutionLock: () => 'Entwicklungen aus der Hand gesperrt',
  attackLock: () => 'Attacken gesperrt',
  crownOpal: () => 'Schutz vor Schaden nichtfarbloser Basis-Pokémon',
};

function lockedChains(kind, label) {
  const links = '<i></i>'.repeat(8);
  const rail = '<span class="miniChainLinks">' + links + '</span>';
  return '<span class="miniChainLock" data-mini-lock="' + kind + '"' +
    (label ? ' role="img" aria-label="' + h(label) + '"' : ' aria-hidden="true"') + '>' +
    '<span class="miniChainRail">' + rail + '</span><span class="miniChainRail">' + rail + '</span></span>';
}

function activeEffects(player) {
  const { turn, stadium } = match.state;
  const effects = [];
  const add = (positive, text, source) => effects.push({ positive, text, source });
  const listTimed = (subject, label = '', attacks = []) => {
    for (const effect of miniTurnEffects(subject, turn)) {
      const name = attacks[effect.attackIndex]?.name;
      const text = name && effect.kind === 'attackLock' ? name + ' gesperrt' : miniEffectText[effect.kind]?.(effect.amount);
      if (text) add(['fightingDamageBonus','crownOpal'].includes(effect.kind), label + text, cards[effect.source]?.name);
    }
  };
  listTimed(player);
  for (const unit of field(player)) {
    const { name, retreat, attacks } = cardOf(unit);
    const label = name + ' · ';
    listTimed(unit, label, attacks);
    if (unit.tool === 'BLK/79') {
      const saved = retreat + miniTurnEffectAmount(unit, 'retreatCostIncrease', turn) - retreatCost(unit, match.state);
      if (saved) add(true, label + '−' + saved + (saved === 1 ? ' Rückzugsenergie' : ' Rückzugsenergien'), cards[unit.tool].name);
    }
    for (const condition of miniSpecialConditions) {
      if (unit[condition.key]) add(false, label + condition.name);
    }
  }
  if (stadium?.id === 'SSP/177') add(false, 'Phase 2 −30 KP', cards[stadium.id].name);
  if (!effects.length) return '';
  return '<ul class="miniEffectsList" aria-label="' + (player.index ? 'Aktive Effekte des Computers' : 'Deine aktiven Effekte') + '">' +
    effects.map(({ positive, text, source }) => '<li class="miniEffectEntry ' + (positive ? 'miniEffectPositive' : 'miniEffectNegative') +
      '"' + (source ? ' title="' + h(source) + '"' : '') + '><b aria-hidden="true"></b><span>' + h(text) + '</span></li>').join('') + '</ul>';
}

function conditionMarks(unit) {
  const conditions = miniSpecialConditions.filter(({ key }) => unit[key]);
  if (!conditions.length) return '';
  const visuals = { burn: '🔥', paralyzed: '⚡︎' };
  const overlays = conditions.map(({ key, symbol }) => {
    const mark = h(visuals[key] ?? symbol);
    return '<span class="miniConditionOverlay miniStatus-' + key + '"><i>' + mark + '</i><i>' + mark + '</i></span>';
  }).join('');
  const tokens = conditions.map(({ key, name, symbol }) => '<span class="miniConditionToken miniStatus-' + key +
    '" role="img" aria-label="' + h(name) + '" title="' + h(name) + '">' + h(symbol) + '</span>').join('');
  return '<div class="miniConditionWash" aria-hidden="true">' + overlays +
    '</div><div class="miniConditionTokens">' + tokens + '</div>';
}

function pokemonMarkers(unit) {
  const damage = unit.damage ? '<span class="miniDamageMarker" role="img" aria-label="' +
    unit.damage + ' Schaden">' + unit.damage + '</span>' : '';
  const tool = unit.tool ? '<span class="miniToolArt" role="img" aria-label="' +
    h(cards[unit.tool].name) + '">' + image(unit.tool, '', true) + '</span>' : '';
  const locked = match.state.players[unit.owner].active === unit && miniRetreatLocked(match.state, unit);
  return conditionMarks(unit) + (locked ? lockedChains('retreatLock', 'Rückzug gesperrt') : '') + damage + tool;
}

function pokemonDetails(unit) {
  const hp = Math.max(0, remainingHp(match.state, unit)) + ' von ' + maxHp(match.state, unit) + ' KP';
  const retreat = miniRetreatLocked(match.state, unit) ? 'Rückzug gesperrt' : 'Rückzug · ' + retreatCost(unit, match.state) + ' Energie';
  return [hp, unit.damage ? unit.damage + ' Schaden' : '', unit.tool ? cards[unit.tool].name : '', retreat,
    ...miniSpecialConditions.filter(({ key }) => unit[key]).map(({ name }) => name)]
    .filter(Boolean).join(' · ');
}

function pokemonPreview(unit, overlay = '') {
  return '<div class="miniPreviewPokemon"><div class="miniPreviewImage" title="' + h(pokemonDetails(unit)) + '">' +
    image(unit.stack.at(-1), 'miniInspectCard') + pokemonMarkers(unit) + overlay + '</div>' + energyBadges(unit) + '</div>';
}

// Only actual engine actions count: passive abilities, used abilities, and
// abilities with unmet conditions are never inferred from the card's text.
export function miniAbilityReady(decision, unit) {
  return Boolean(unit && decision?.player === 0 && decision.prompt === 'action' &&
    decision.options.some(action => action.kind === 'ability' && action.target === unit));
}

function slot(player, index, decision) {
  const unit = index === -1 ? player.active : player.bench[index];
  const label = index === -1 ? 'Aktiv' : 'Bank ' + (index + 1);
  const cls = 'miniSlot' + (index === -1 ? ' miniActive' : '');
  const attributes = ' data-seat="' + player.index + '" data-slot="' + index + '"' +
    (unit ? ' data-unit="' + unit.id + '"' : '');
  const preview = !unit && index === -1 && player.index === 0 && localHistorical() && visibleStarter(match, starterPreview);
  if (preview) return '<div class="' + cls + '"' + attributes + '><div class="miniSlotCard miniStarterPreview" aria-label="' + h(cards[preview.card].name + ' · ausgewählt') + '">' +
    '<div class="miniCardFace">' + image(preview.card) + '</div></div><small>Ausgewählt</small></div>';
  if (!unit) return '<div class="' + cls + '"' + attributes + '><div class="miniEmpty">' + label + '</div></div>';
  if (player.index === 1 && match.state.turn === 0) {
    return '<div class="' + cls + '"' + attributes + '><div class="miniCovered">' + back() + '</div><small>' + label + '</small></div>';
  }
  const id = unit.stack.at(-1);
  const effectTarget = choosingUnits(decision) ? actionsWhere(decision, a => a.target === unit)[0] : null;
  const pick = effectTarget ?? pendingTarget?.find(([action]) => action.target === unit);
  const totalCards = unit.stack.length + unit.energy.length + Number(Boolean(unit.tool));
  const abilityReady = player.index === 0 && !online?.replay && !online?.snapshot.spectator && miniAbilityReady(decision,unit);
  const stackLabel = label + ' · ' + cards[id].name + (totalCards > 1 ? ' · ' + totalCards + ' Karten im Stapel' : '') + (abilityReady?' · Fähigkeit verfügbar':'');
  const retreatTarget = player.index === 0 && pendingRetreat?.choices.some(([action]) => action.target === unit);
  return '<div class="' + cls + '"' + attributes + '><div class="miniSlotCard' + (abilityReady?' miniAbilityReady':'') + '">' + stackLayers(unit) +
    '<button type="button" class="miniCardFace' + (pick || retreatTarget ? ' miniTargetReady' : '') + '"' +
    (pick ? ' data-mini-choice="' + pick[1] + '"' :
      retreatTarget ? ' data-mini-retreat-target="' + index + '"' : ' data-inspect') +
    ' aria-label="' + h(stackLabel) + '" title="' + h(pokemonDetails(unit)) + '">' + image(id) + '</button>' +
    pokemonMarkers(unit) + (abilityReady?'<span class="miniAbilityHalo" aria-hidden="true"></span>':'') + '</div>' + (match.state.format==='standard'?'<span class="miniPokemonName" title="'+h(cards[id].name)+'">'+h(cards[id].name)+'</span>':'') + energyBadges(unit) + '</div>';
}

function benchRow(player, decision) {
  return '<div class="miniBench ' + (player.index ? 'miniOpponentBench' : 'miniYourBench') + (player.bench.length > 5 ? ' miniBenchExpanded' : player.bench.length > 3 ? ' miniBenchStandard' : '') + '" aria-label="' +
    (player.index ? 'Gegnerische Bank' : 'Deine Bank') + '">' + player.bench.map((_, i) => slot(player, i, decision)).join('') + '</div>';
}

function vstarMarker(player){
  const used=Boolean(player.vstarUsed);
  return '<div class="miniVstarMarker'+(used?' miniVstarUsed':'')+'" role="status" aria-label="'+h(seatLabel(player.index))+' · VSTAR '+(used?'verbraucht':'verfügbar')+'"><span aria-hidden="true">✦</span><b>VSTAR</b><small>'+(used?'Verbraucht':'Verfügbar')+'</small></div>';
}
function prizeArea(player, decision) {
  const accountName=online?seatLabel(player.index):(player.index?'Computer':gameSettings?.account||'Du');
  const owner = window.partyAccountBadge?.(accountName)??h(seatLabel(player.index));
  const prizes = player.prizes.map((_, i) => {
    const index = decision?.prompt === 'prize' && player.index === 0
      ? decision.options.findIndex(a => a.index === i) : -1;
    if (index >= 0) return '<button type="button" class="miniPrize" data-prize-index="' + i + '" data-mini-choice="' + index +
      '" aria-label="Preiskarte ' + (i + 1) + '">' + back() + '</button>';
    return '<span class="miniPrize" data-prize-index="' + i + '" aria-hidden="true">' + back() + '</span>';
  }).join('');
  const standard=match.state.format==='standard';
  const deckName=player.deckId&&deckLabels[player.deckId]?h(deckLabels[player.deckId]):'';
  const current=match.state.turn>0&&!match.state.result&&match.state.current===player.index;
  return '<section class="miniPrices ' + (player.index ? 'miniOpponentPrices' : 'miniYourPrices') + (standard&&current?' miniSeatCurrent':'') + '"><h2>' + owner +
    (standard?'':deckName?' · '+deckName:'') + '</h2>' + (standard?(deckName?'<small class="miniSeatDeck" title="'+deckName+'">'+deckName+'</small>':'')+(current?'<span class="miniSeatTurn">Am Zug</span>':''):'') + activeEffects(player) + (match?.state.historical?vstarMarker(player):'') + '<div class="miniPrizeRow">' + prizes + '</div><small class="miniPrizeSummary">' +
    (standard?'<b>'+player.prizes.length+'</b> Preise':player.prizes.length+' Preiskarten') + '</small></section>';
}


function lostZoneArea(player) {
  const count=player.lostZone?.length??0;
  const stack=player.lostZone?.slice(-3).map(id=>player.index?back():image(id,'',true)).join('')||'';
  return '<button type="button" class="miniLostZone miniLostZonePortal" data-lost-zone="'+player.index+'" aria-label="'+h(seatLabel(player.index))+' · Lost Zone ('+count+')"><span class="miniLostZoneAura" aria-hidden="true"></span><span class="miniLostZoneStack" aria-hidden="true">'+stack+'</span><span class="miniLostZoneCount">'+count+'</span><small>Lost Zone</small></button>';
}

function piles(player) {
  const label = h(seatLabel(player.index));
  const side = player.index ? 'miniOpponent' : 'miniYour';
  const deck = '<div class="miniPile ' + side + 'Deck" aria-label="' + label + ' · Deckstapel"><span class="miniPileFace">' +
    (player.deck.length ? back() : '<span class="miniEmptyPile"></span>') + '<b>' + player.deck.length + '</b></span><small>Deckstapel</small></div>';
  const top = player.discard.at(-1);
  const discard = '<button type="button" class="miniPile ' + side + 'Discard" data-discard="' + player.index +
    '" aria-label="' + label + ' · Ablagestapel (' + player.discard.length + ')"><span class="miniPileFace">' +
    (top ? image(top, '', true) : '<span class="miniEmptyPile"></span>') + '<b>' + player.discard.length +
    '</b></span><small>Ablagestapel</small></button>';
  return deck + discard + (!match?.state.historical&&player.lostZone?.length?'<button type="button" class="miniLostZone" data-lost-zone="'+player.index+'">Lost Zone ('+player.lostZone.length+')</button>':'');
}

// Crop the centre of the illustration from the existing card scan.
const stadiumTextureIds = new Set(['MEG/127','PFL/85','SCR/131','SFA/54','DRI/180','TWM/153','SSP/177','JTG/152','MEG/117']);
function stadiumTexture(id, full = false) {
  if (!stadiumTextureIds.has(id) || !cards[id]?.image) return '';
  const src = h(cards[id].image);
  // Normalised card coordinates: conservative interior crop, excluding title and rule text.
  return '<svg aria-hidden="true" focusable="false" viewBox="9 23 82 30" preserveAspectRatio="xMidYMid ' + (full ? 'meet' : 'slice') + '" style="position:absolute;inset:0;width:100%;height:100%;overflow:hidden;opacity:' + (full ? '.40' : '.35') + ';pointer-events:none"><image href="' + src + '" x="0" y="0" width="100" height="100" preserveAspectRatio="none"/></svg>';
}
function stadiumArea(state, decision) {
  if (!state.stadium) {
    return '<div class="miniStadiumSpot"><span class="miniEmptyPile"></span><small>Stadion</small></div>';
  }
  const { id } = state.stadium;
  const enabled = !pendingTarget && actionsWhere(decision, a => a.kind === 'useStadium').length > 0;
  return '<div class="miniStadiumSpot"><button type="button" data-mini-stadium class="miniStadiumCard' +
    (enabled ? ' miniTargetReady' : '') + '" aria-label="Stadion · ' + h(cards[id].name) + '">' +
    image(id) + '</button><small>Stadion</small></div>';
}

const handActions = (decision, id, index) => actionsWhere(decision,
  a => a.card === id && a.index === index && ['action', 'starter', 'openingBench'].includes(decision.prompt));

function dropTarget(a, prompt, player) {
  if (prompt === 'starter') return '[data-seat="0"][data-slot="-1"]';
  if (a.kind === 'bench' || prompt === 'openingBench') return '[data-seat="0"][data-slot="' + a.slot + '"]';
  if (a.kind === 'stadium') return '.miniStadiumSpot';
  if (a.kind === 'play') return '.miniTrainerField';
  if (['attach', 'evolve', 'tool'].includes(a.kind)) {
    const slot = player.active === a.target ? -1 : player.bench.indexOf(a.target);
    return '[data-seat="0"][data-slot="' + slot + '"]';
  }
  return '';
}

function onFreeTrainerSpace(element, x, y, hit) {
  if (!element || !hit) return false;
  const box = element.getBoundingClientRect();
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom &&
    !hit.closest('.miniSlotCard, .miniCovered, .miniPrize, .miniPile, .miniStadiumSpot, .miniHand');
}

function clearDrag() {
  if (!activeDrag) return;
  const { source, targets, ghost } = activeDrag;
  source.classList.remove('miniDragSource');
  for (const target of targets.keys()) target.classList.remove('miniDropTarget', 'miniDropReady');
  ghost?.remove();
  activeDrag = null;
}

function connectHandCard(control, id, choices, decision, restriction) {
  const targets = new Map();
  for (const [action, index] of choices) {
    const selector = dropTarget(action, decision.prompt, match.state.players[0]);
    if (selector) {
      const target = root.querySelector(selector);
      if (target) targets.set(target, index);
    }
  }

  const trainer = root.querySelector('.miniTrainerField');
  const stadium = choices.find(([a]) => a.kind === 'stadium');
  if (stadium) targets.set(trainer, stadium[1]);
  if (choices.some(([a]) => a.kind === 'tool')) targets.set(trainer, null);

  let ignoreClick = false;
  control.onclick = event => {
    if (ignoreClick && event.detail) {
      ignoreClick = false;
      return;
    }
    inspect(id, choices, decision?.prompt, restriction);
  };
  control.classList.add('miniDraggable');

  control.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    ignoreClick = false;
    clearDrag();
    activeDrag = { source: control, targets, x: event.clientX, y: event.clientY, pointer: event.pointerId, target: null, gesture: TCGHandGesture.begin(event.clientX,event.clientY,control.closest('.miniOwnHandCards')) };
    try { control.setPointerCapture(event.pointerId); } catch { clearDrag(); }
  };

  function updateTarget(event) {
    const drag = activeDrag;
    drag.ghost.style.left = event.clientX + 'px';
    drag.ghost.style.top = event.clientY + 'px';
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    const direct = hit?.closest('[data-slot], .miniStadiumSpot');
    const free = targets.has(trainer) && onFreeTrainerSpace(trainer, event.clientX, event.clientY, hit);
    const target = targets.has(direct) ? direct : free ? trainer : null;
    if (target !== drag.target) {
      drag.target?.classList.remove('miniDropReady');
      target?.classList.add('miniDropReady');
      drag.target = target;
    }
  }

  control.onpointermove = event => {
    const drag = activeDrag;
    if (drag?.source !== control || drag.pointer !== event.pointerId) return;
    const mode = TCGHandGesture.move(drag.gesture,event.clientX,event.clientY);
    if (!drag.ghost && mode === 'play' && targets.size && !busy) {
      drag.ghost = control.querySelector('img').cloneNode();
      drag.ghost.className = 'miniDragGhost';
      drag.ghost.alt = '';
      document.body.append(drag.ghost);
      control.classList.add('miniDragSource');
      for (const target of targets.keys()) target.classList.add('miniDropTarget');
    }
    if (drag.ghost) updateTarget(event);
  };
  control.onpointerup = event => {
    const drag = activeDrag;
    if (drag?.source !== control || drag.pointer !== event.pointerId) return;
    TCGHandGesture.move(drag.gesture,event.clientX,event.clientY);
    if (drag.ghost) updateTarget(event);
    const selected = targets.get(drag.target);
    ignoreClick = Boolean(drag.ghost || drag.gesture.mode);
    clearDrag();
    if (selected === null) chooseHandTarget(choices);
    else if (selected !== undefined) play(selected);
  };
  function cancel(event) {
    if (activeDrag?.source === control && activeDrag.pointer === event.pointerId) {
      ignoreClick = Boolean(activeDrag.ghost || activeDrag.gesture.mode);
      clearDrag();
    }
  }
  control.onpointercancel = cancel;
  control.onlostpointercapture = cancel;
}

function hand(player, decision) {
  return player.hand.map((id, index) => {
    if (player.index === 0 && localHistorical() && visibleStarter(match, starterPreview)?.index === index) return '';
    const chosen = handActions(decision, id, index);
    const restriction = miniHandRestriction(match.state, player, id);
    const label = cards[id].name + (chosen.length ? ' · spielbar' : restriction ? ' · ' + miniEffectText[restriction]() : '');
    return '<button type="button" data-mini-hand="' + index + '" ' + (chosen.length ? 'class="miniCanPlay" ' : '') +
      'aria-label="' + h(label) + '">' + image(id) + (restriction ? lockedChains(restriction) : '') + '</button>';
  }).join('');
}

// Draft physical counters locally; commit legal engine decisions only on confirmation.
let counterQueue=null;
function continueCounterQueue(d){
 const q=counterQueue;if(!q)return false;
 if(!d||d.prompt!=='spreadCounter'||d.source!==q.source||d.context?.batchKind!==q.kind||(d.context.batchLimit-d.context.batchStep)!==q.steps.length){counterQueue=null;return false;}
 if(online&&!online.requesting&&!onlineAllowed()){counterQueue=null;return false;}
 if(online?.requesting||busy){setTimeout(()=>{if(counterQueue===q&&match?.decision===d)continueCounterQueue(d);},50);return true;}
 const index=d.options.findIndex(a=>a.kind==='target'&&a.target?.id===q.steps[0]);
 if(index<0){counterQueue=null;return false;}
 q.steps.shift();if(!q.steps.length)counterQueue=null;
 queueMicrotask(()=>{if(match?.decision===d&&!busy)play(index);else counterQueue=null;});return true;
}
function bindCounterTray(d){
  if(!d||!['spreadCounter','moveCounterCount','moveCountersTo'].includes(d.prompt))return;
  if(continueCounterQueue(d))return;
  const context=d.context??{};
  // Munkidori first selects a recipient, then the number of counters.
  if(d.prompt==='moveCountersTo')return;
  const moving=d.prompt==='moveCounterCount',drafting=moving||['phantomDive','lostMine'].includes(context.batchKind);
  const allocations=[];
  const count=moving?Math.max(0,...d.options.map(a=>a.number??0)):
    drafting?(context.batchLimit-context.batchStep):Math.max(1,(context.counterDamage??10)/10);
  const tray=document.createElement('section');tray.className='miniCounterTray';
  const caption=document.createElement('b');caption.textContent=moving?'Wähle die Anzahl Schadensmarken zum Verschieben':'Verbleibende Schadensmarken';tray.append(caption);
  let amount=0;
  const tokens=[],allocationControls=[];
  const valid=()=>match?.decision===d&&!busy&&(!online||onlineAllowed());
  function targetChoice(node){
    const id=Number(node?.closest('[data-unit]')?.dataset.unit);
    return d.options.findIndex(a=>a.kind==='target'&&a.target?.id===id);
  }
  function apply(node){
    if(!valid())return;
    if(moving){
      const to=context.to?.id??context.to;
      if(Number(node?.closest('[data-unit]')?.dataset.unit)!==Number(to))return;
      amount=Math.min(count,amount+1);paint();return;
    }
    const index=targetChoice(node);if(index<0)return;
    if(!drafting){play(index);return;}
    if(allocations.length<count){allocations.push(d.options[index].target.id);paint();}
  }
  function paint(){
    const used=moving?amount:allocations.length;
    tokens.forEach((t,i)=>{t.style.opacity=i<used?'.25':'1';t.setAttribute('aria-pressed',String(i<used));});
    root.querySelectorAll('.miniCounterPreview').forEach(n=>n.remove());
    const ids=moving?Array(amount).fill(Number(context.to?.id??context.to)):allocations;
    for(const id of new Set(ids)){
      const card=root.querySelector('[data-unit="'+id+'"] .miniSlotCard');if(!card)continue;
      const overlay=document.createElement('div');overlay.className='miniCounterPreview';
      const n=ids.filter(x=>x===id).length;
      for(let i=0;i<n;i++){const marker=document.createElement('button');marker.type='button';marker.className='miniCounterToken miniPlacedCounter';marker.textContent='10';marker.setAttribute('aria-label','Schadensmarke zurücknehmen');marker.setAttribute('aria-label','Vorgemerkte Schadensmarke');marker.tabIndex=-1;marker.disabled=true;overlay.append(marker);}
      card.append(overlay);
    }
    if(confirm)confirm.disabled=moving?amount===0:allocations.length!==count;
    caption.textContent=drafting?used+' von '+count+' Schadensmarken ausgewählt':'Verbleibende Schadensmarken';
    if(undo)undo.disabled=!used;
    for(const {id,minus,plus,value} of allocationControls){const n=allocations.filter(x=>x===id).length;value.textContent=String(n);minus.disabled=!n;plus.disabled=used>=count;}
  }
  const confirm=drafting?document.createElement('button'):null;
  const undo=drafting?document.createElement('button'):null;
  if(undo){undo.type='button';undo.textContent='Letzte Marke zurücknehmen';undo.onclick=()=>{if(!valid())return;if(moving)amount=Math.max(0,amount-1);else allocations.pop();paint();};}
  for(let i=0;i<count;i++){
    const token=document.createElement('button');token.type='button';token.style.touchAction='none';token.className='miniCounterToken';token.textContent='10';token.setAttribute('aria-label','Schadensmarke '+(i+1));
    token.onclick=()=>{if(moving&&valid()){amount=amount===i+1?i:i+1;paint();}};
    token.onpointerdown=e=>{
      if(e.button!==0||!valid())return;
      e.preventDefault();token.setPointerCapture(e.pointerId);let ghost=null;
      const startX=e.clientX,startY=e.clientY;
      const clean=()=>{ghost?.remove();token.onpointermove=token.onpointerup=token.onpointercancel=token.onlostpointercapture=null;};
      token.onpointermove=v=>{
        if(!ghost&&Math.hypot(v.clientX-startX,v.clientY-startY)>6){ghost=token.cloneNode(true);ghost.classList.add('miniCounterGhost');document.body.append(ghost);}
        if(ghost){ghost.style.left=v.clientX+'px';ghost.style.top=v.clientY+'px';}
      };
      token.onpointerup=v=>{const dragged=!!ghost;const target=document.elementFromPoint(v.clientX,v.clientY);clean();if(token.hasPointerCapture(v.pointerId))token.releasePointerCapture(v.pointerId);if(dragged){v.preventDefault();token.onclick=null;apply(target);setTimeout(()=>{token.onclick=()=>{if(moving&&valid()){amount=amount===i+1?i:i+1;paint();}};},0);}};
      token.onpointercancel=token.onlostpointercapture=clean;
    };
    tokens.push(token);tray.append(token);
  }
  if(moving){
    const to=context.to?.id??context.to;
    const target=root.querySelector('[data-unit="'+Number(to)+'"] .miniCardFace');
    if(target){target.classList.add('miniTargetReady');target.style.touchAction='manipulation';target.onclick=()=>apply(target);target.onpointerup=e=>{if(e.pointerType==='touch'){e.preventDefault();apply(target);}};target.addEventListener('click',e=>{if(e.pointerType==='touch'){e.stopImmediatePropagation();}},true);target.oncontextmenu=e=>{e.preventDefault();const unit=match.state.players.flatMap(field).find(u=>u.id===Number(to));if(unit)inspectUnit(unit,[],[]);};}
    confirm.type='button';confirm.className='primary';confirm.style.touchAction='manipulation';confirm.textContent='Bestätigen';confirm.onclick=()=>{const index=d.options.findIndex(a=>a.number===amount);if(index>=0&&valid())play(index);};confirm.onpointerup=e=>{if(e.pointerType==='touch'){e.preventDefault();confirm.onclick();}};tray.append(confirm);
  }
  if(!moving&&drafting){
    const rows=document.createElement('div');rows.className='miniAllocationRows';
    for(const option of d.options.filter(a=>a.kind==='target')){
      const id=option.target.id,row=document.createElement('div'),name=document.createElement('span'),minus=document.createElement('button'),plus=document.createElement('button'),value=document.createElement('output');
      name.textContent=cards[option.target.stack.at(-1)].name;
      minus.type=plus.type='button';minus.textContent='−';plus.textContent='+';
      minus.setAttribute('aria-label',name.textContent+' Schadensmarke entfernen');plus.setAttribute('aria-label',name.textContent+' Schadensmarke hinzufügen');
      minus.onclick=()=>{if(!valid())return;const i=allocations.lastIndexOf(id);if(i>=0)allocations.splice(i,1);paint();};
      plus.onclick=()=>{if(valid()&&allocations.length<count){allocations.push(id);paint();}};
      row.append(name,minus,value,plus);rows.append(row);allocationControls.push({id,minus,plus,value});
    }
    tray.append(rows);
    root.querySelectorAll('[data-unit] .miniCardFace[data-mini-choice]').forEach(target=>{target.onclick=()=>apply(target);});
    confirm.type='button';confirm.className='primary';confirm.textContent='Bestätigen';confirm.onclick=()=>{if(!valid()||allocations.length!==count)return;counterQueue={steps:allocations.slice(),source:d.source,kind:context.batchKind};confirm.disabled=true;continueCounterQueue(d);};tray.append(confirm);
  }
  if(undo)tray.insertBefore(undo,confirm);
  root.querySelector('.miniMessage').after(tray);paint();
}
function arenaSettingsMarkup(){
  const p=arenaPreferences();
  const options=(values,selected)=>values.map(([value,label])=>'<option value="'+value+'"'+(value===selected?' selected':'')+'>'+label+'</option>').join('');
  return '<details class="miniArenaSettings"><summary>Darstellung</summary><div class="miniArenaOptions"><label>Arena-Farben<select data-arena-colour>'+options([['brand','Ergos · Rot & Gold'],['matchup','Deck & Matchup'],['deck','Eigenes Deck'],['neutral','Neutral']],p.colour)+'</select></label><label>Zusatzanimationen<select data-arena-motion>'+options([['full','Voll'],['calm','Dezent']],p.motion)+'</select></label></div></details>';
}
function syncArenaPreferences(){
  if(!root?.isConnected||match?.state?.format!=='standard')return;
  const p=arenaPreferences();
  clearFeedback(root);
  applyArenaAppearance(root,arenaAppearance(match.state,arenaDecks,cards,{spectator:Boolean(online?.snapshot.spectator)},p));
  const colour=root.querySelector('[data-arena-colour]'),motion=root.querySelector('[data-arena-motion]');
  if(colour)colour.value=p.colour;if(motion)motion.value=p.motion;
}
function syncFeedbackPreference(){
  if(!root?.isConnected)return;
  const enabled=feedbackEnabled(),toggle=root.querySelector('[data-feedback-toggle]');
  if(!toggle)return;
  toggle.setAttribute('aria-pressed',String(enabled));toggle.textContent=enabled?'Effekte: An':'Effekte: Aus';
  root.classList.toggle('miniFeedbackOff',!enabled);
  if(!enabled)clearFeedback(root);
}
function audioSettingsMarkup(){
  const soundOn=miniSoundEnabled(),musicOn=miniMusicEnabled();
  return '<button type="button" data-sound-toggle aria-pressed="'+soundOn+'">Ton: '+(soundOn?'An':'Aus')+'</button>'+
    '<button type="button" data-music-toggle aria-pressed="'+musicOn+'">Musik: '+(musicOn?'An':'Aus')+'</button>';
}
function bindAudioSettings(){
  const sound=root?.querySelector('[data-sound-toggle]'),music=root?.querySelector('[data-music-toggle]');
  if(sound)sound.onclick=()=>{setMiniSoundEnabled(!miniSoundEnabled());syncSoundPreference();};
  if(music)music.onclick=()=>{setMiniMusicEnabled(!miniMusicEnabled());syncMusicPreference();};
}
function syncMusicPreference(){
  const toggle=root?.querySelector('[data-music-toggle]');
  if(!toggle)return;
  const on=miniMusicEnabled();
  toggle.setAttribute('aria-pressed',String(on));toggle.textContent='Musik: '+(on?'An':'Aus');
}
function syncSoundPreference(){
  const toggle=root?.querySelector('[data-sound-toggle]');
  if(!toggle)return;
  const enabled=miniSoundEnabled();
  toggle.setAttribute('aria-pressed',String(enabled));
  toggle.textContent='Ton: '+(enabled?'An':'Aus');
}
globalThis.window?.addEventListener('storage',event=>{
  if(event.key===feedbackKey||event.key===null)syncFeedbackPreference();
  if(event.key===miniSoundKey||event.key===null)syncSoundPreference();
  if(event.key===miniMusicKey||event.key===null)syncMusicPreference();
  if(event.key===arenaPreferenceKey||event.key===null)syncArenaPreferences();
});
globalThis.document?.addEventListener('visibilitychange',()=>{if(document.hidden)clearFeedback(root);});
function coachAvailable(){return Boolean(match&&!online&&!match.state.online&&gameSettings?.decks);}
function coachButton(){return '<button type="button" data-coach-toggle aria-pressed="'+Boolean(gameSettings.coach)+'">'+(gameSettings.coach?'Coach: An':'Coach aktivieren')+'</button>';}
function getCoachAdvice(decision,allowed){
  const key=allowed===null||allowed===undefined?'all':allowed.join(',');
  if(!gameSettings.coachCached||gameSettings.coachCached.decision!==decision)gameSettings.coachCached={decision,entries:new Map()};
  const cache=gameSettings.coachCached.entries;
  if(!cache.has(key))cache.set(key,coachAdvice(match.state,decision,allowed));
  return cache.get(key);
}
function coachMarkup(advice,compact=false,expanded=false){
  if(!advice)return '';
  return '<div class="miniCoachAdvice" aria-live="polite" aria-atomic="true"><small class="miniCoachLabel">Coach · Empfehlung</small>'+
    '<strong>'+h(advice.title)+'</strong><p>'+h(advice.reason)+'</p>'+
    (advice.alert?'<p class="miniCoachAlert">'+h(advice.alert)+'</p>':'')+'</div>'+
    (!compact?'<details class="miniCoachStrategy"'+(expanded?' open':'')+'><summary>Matchup-Plan</summary><h3>'+h(advice.matchup)+'</h3><p><b>Dein Plan:</b> '+h(advice.plan)+'</p><p><b>Gegen dieses Deck:</b> '+h(advice.pair)+'</p>'+
      (advice.opponentRisk?'<p><b>Gegnerische Schwachstellen:</b> '+h(advice.opponentRisk)+'</p>':'')+'<p><b>Aufpassen:</b> '+h(advice.risk)+'</p><small>Empfehlungen anhand sichtbarer Karten und Decklisten; keine garantierten optimalen Züge.</small></details>':'');
}
function markCoachChoice(decision,advice,dialog){
  if(!Number.isInteger(advice?.index)||decision?.player!==0)return;
  const a=decision.options[advice.index];if(!a)return;
  const mark=el=>{if(el&&!el.disabled&&!el.closest('[hidden]'))el.classList.add('miniCoachSuggested');};
  if(dialog?.open){
    mark(dialog.querySelector('[data-mini-choice="'+advice.index+'"]'));
    if(a.kind==='card'&&Number.isInteger(a.index))mark(dialog.querySelector('[data-coach-pool-index="'+a.index+'"]'));
    return;
  }
  mark(root.querySelector('[data-mini-choice="'+advice.index+'"]'));
  if(a.kind==='ability'||a.kind==='retreat'||a.kind==='attach'||a.kind==='evolve'||a.kind==='tool'||a.kind==='target')
    if(a.target)mark(root.querySelector('[data-unit="'+a.target.id+'"] .miniCardFace'));
  if(a.kind==='attack')mark(root.querySelector('[data-seat="0"][data-slot="-1"] .miniCardFace'));
  if(a.kind==='useStadium')mark(root.querySelector('[data-mini-stadium]'));
  if(Number.isInteger(a.index)&&(a.zone==='hand'||['play','stadium','attach','tool','evolve','bench'].includes(a.kind)))
    mark(root.querySelector('[data-mini-hand="'+a.index+'"]'));
}
function refreshCoach(){
  if(!coachAvailable()||!root?.isConnected)return;
  const enabled=Boolean(gameSettings.coach)&&!match.state.result;
  root.classList.toggle('miniCoachOn',enabled);
  root.querySelectorAll('[data-coach-toggle]').forEach(button=>{
    button.textContent=gameSettings.coach?'Coach: An':'Coach aktivieren';button.setAttribute('aria-pressed',String(Boolean(gameSettings.coach)));
    button.disabled=Boolean(match.state.result);
    button.onclick=()=>{
      gameSettings.coach=!gameSettings.coach;
      if(!gameSettings.tutorial)saveCoachPreference(gameSettings.coach);
      refreshCoach();
    };
  });
  root.querySelectorAll('.miniCoachSuggested').forEach(el=>el.classList.remove('miniCoachSuggested'));
  const dock=root.querySelector('[data-coach-dock]'),dialog=root.querySelector('.miniEffectDialog'),inline=dialog?.querySelector('[data-coach-inline]');
  if(!dock)return;
  for(const panel of [dock,inline])if(panel)panel.hidden=!enabled;
  if(!enabled){dock.replaceChildren();inline?.replaceChildren();return;}
  const d=match.decision;
  let subset=null;
  if(pendingRetreat)subset=pendingRetreat.choices.map(([,i])=>i);
  else if(pendingTarget)subset=pendingTarget.map(([,i])=>i);
  const boardAdvice=getCoachAdvice(d,dialog?.open&&dialog.coachAllowed!=null?dialog.coachAllowed:subset);
  const expanded=gameSettings.coachPlanOpen??Boolean(dock.querySelector('details[open]'));
  dock.innerHTML=coachMarkup(boardAdvice,false,expanded);
  dock.querySelector('details')?.addEventListener('toggle',event=>{gameSettings.coachPlanOpen=event.currentTarget.open;});
  if(inline)inline.innerHTML=coachMarkup(getCoachAdvice(d,dialog.coachAllowed??null),true);
  markCoachChoice(d,boardAdvice,dialog);
}
function bind(decision) {
  bindAudioSettings();
  const toggle=root.querySelector('[data-feedback-toggle]');
  if(toggle)toggle.onclick=()=>{
    setFeedbackEnabled(!feedbackEnabled());syncFeedbackPreference();
  };
  for(const [selector,key] of [['[data-arena-colour]','colour'],['[data-arena-motion]','motion']]){
    const select=root.querySelector(selector);
    if(select)select.onchange=()=>{setArenaPreference(key,select.value);syncArenaPreferences();};
  }
  root.querySelector('[data-mini-leave]').onclick = online ? onlineExit : () => leave('back');
  const restart = root.querySelector('[data-mini-restart]');
  if (restart) restart.onclick = () => {
    if (gameSettings.practice) start(gameSettings.decks, gameSettings);
    else leave('restart');
  };
  const tiebreak = root.querySelector('[data-mini-tiebreak]');
  if (tiebreak) tiebreak.onclick = () => start(gameSettings.decks, { ...gameSettings, tiebreaker: true });
  bindChoices(root);
  for(const [selector,zone,key] of [['[data-discard]','discard','discard'],['[data-lost-zone]','lostZone','lostZone']]){
    root.querySelectorAll(selector).forEach(b=>b.onclick=()=>inspectPublicPile(match.state.players[Number(b.dataset[key])],zone));
  }
  root.querySelector('[data-mini-stadium]')?.addEventListener('click', () => {
    inspectStadium(match.state.stadium.id, actionsWhere(decision, a => a.kind === 'useStadium'));
  });
  const own = match.state.players[0];
  root.querySelector('[data-mini-target-cancel]')?.addEventListener('click', () => {
    pendingRetreat = pendingTarget = null;
    render();
  });
  root.querySelectorAll('[data-mini-retreat-target]').forEach(node => {
    node.onclick = () => chooseRetreatTarget(own.bench[Number(node.dataset.miniRetreatTarget)]);
  });
  root.querySelectorAll('[data-mini-hand]').forEach(control => {
    const index = Number(control.dataset.miniHand);
    const id = own.hand[index];
    connectHandCard(control, id, handActions(decision, id, index), decision, miniHandRestriction(match.state, own, id));
  });

  root.querySelectorAll('[data-slot] [data-inspect]').forEach(control => {
    const box = control.closest('[data-slot]');
    const seat = Number(box.dataset.seat);
    const index = Number(box.dataset.slot);
    const player = match.state.players[seat];
    const unit = index === -1 ? player.active : player.bench[index];
    control.onclick = () => {
      const relevant = actionsWhere(decision, a => (seat === 0 && index === -1 && a.kind === 'attack') ||
        (a.target === unit && a.kind === 'ability'));
      const retreats = seat === 0 && index === -1 ? actionsWhere(decision, a => a.kind === 'retreat') : [];
      inspectUnit(unit, relevant, retreats);
    };
  });

  if(!decision||decision.prompt!=='spreadCounter')counterQueue=null;
  if(continueEnergyQueue(decision))return;
  bindCounterTray(decision);
  const dialog = root.querySelector('.miniEffectDialog');
  if (dialog) {
    dialog.querySelectorAll('[data-mini-mulligan]').forEach(control => {
      control.onclick = () => {
        const id = decision.revealed[Number(control.dataset.miniMulligan)];
        const zoom = dialog.querySelector('.miniMulliganPreview');
        zoom.hidden = false;
        zoom.innerHTML = image(id, 'miniInspectCard');
      };
    });
    dialog.querySelectorAll('[data-mini-revealed]').forEach(control => {
      control.onclick = () => {
        const zoomed = control.classList.contains('miniRevealedZoom');
        const previous = dialog.querySelector('.miniRevealedZoom');
        previous?.classList.remove('miniRevealedZoom');
        previous?.setAttribute('aria-pressed', 'false');
        if (!zoomed) control.classList.add('miniRevealedZoom');
        control.setAttribute('aria-pressed', String(!zoomed));
      };
      control.setAttribute('aria-pressed', 'false');
    });
    if (decision.prompt === 'publicReveal' && ['top', 'bottom'].includes(decision.label)) {
      const next = dialog.querySelector('[data-mini-choice]');
      next.disabled = true;
      const unlock = setTimeout(() => { next.disabled = false; }, 2500);
      dialog.addEventListener('close', () => clearTimeout(unlock), { once: true });
    }
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      const pass = decision.options.findIndex(o => o.kind === 'pass');
      if (pass >= 0) play(pass);
    });
    if ($('modal').open) $('modal').close();
    if(continueSearch(decision))return;
    if(!bindEnergyDraft(dialog,decision))bindSelectionDraft(dialog, decision);
    bindReadOnlyCards(dialog);
    const tools=document.createElement('div');tools.className='miniSelectionActions';
    const view=document.createElement('button');view.type='button';view.textContent='Spielfeld ansehen';tools.append(view);dialog.prepend(tools);
    if(coachAvailable()){
      tools.insertAdjacentHTML('beforeend',coachButton());
      const panel=document.createElement('aside');panel.className='miniCoachInline';panel.dataset.coachInline='';panel.hidden=true;tools.after(panel);
    }
    view.onclick=()=>{dialog.close();const back=document.createElement('button');back.type='button';back.className='primary';back.textContent='Zur Auswahl zurück';root.querySelector('.miniMessageActions').append(back);back.onclick=()=>{if(match?.decision!==decision)return; if($('modal').open)$('modal').close();back.remove();dialog.showModal();refreshCoach();};refreshCoach();};
    dialog.showModal();
  }
}

function attackText(report) {
  if (!report) return '';
  if (report.counters !== undefined) return report.target + ' · ' + report.counters +
    (report.counters === 1 ? ' Schadensmarke' : ' Schadensmarken');
  let detail = String(report.base);
  if (report.bonus) detail = '(' + detail + ' + ' + report.bonus + ' Bonus)';
  if (report.weakness > 1) detail += ' × 2 Schwäche';
  if (report.resistance) detail += ' − ' + report.resistance + ' Resistenz';
  if (report.after) detail += ' + ' + report.after + ' Effekt';
  return report.target + ' · ' + report.total + ' Schaden' + (detail === String(report.base) ? '' : ' (' + detail + ')');
}

function practiceHint(decision) {
  if(gameSettings.tutorial)return '<p class="miniPracticeHint">'+h(gameSettings.tutorial.hint)+'</p>';
  if (!gameSettings.practice || !decision || decision.player !== 0 || decision.prompt !== 'action') return '';
  let hint = 'Lege eine passende Energie an oder spiele eine markierte Karte. Wenn du fertig bist, beende den Zug.';
  if (match.state.turn === 1) hint = 'Du darfst schon Energie anlegen und Basis-Pokémon auf die Bank legen. Klicke danach auf «Zug beenden».';
  else if (decision.options.some(a => a.kind === 'attack')) hint = 'Tippe dein aktives Pokémon an und wähle eine markierte Attacke. Damit endet dein Zug.';
  return '<p class="miniPracticeHint">' + h(hint) + '</p>';
}

function render({ scheduleOpponent = true, showDialog = true, evolved = [] } = {}) {
  setMiniMusicActive(Boolean(match&&!match.state.result&&!online?.replay&&!online?.snapshot?.spectator));
  root.querySelector('.miniReadDialog[open]')?.close();
  clearFeedback(root);
  clearDrag();
  stopOpponent?.();
  stopOpponent = null;
  const state = match.state;
  if(!online&&!state.historical&&!gameSettings.practice&&!gameSettings.tutorial&&!gameSettings.recorded&&state.result&&(state.format==='standard'||state.result.winner!==null)){
    gameSettings.recorded=true;
    if(window.TCGAccount?.name===gameSettings.account&&typeof read==='function'&&typeof recordResult==='function'){
      const profiles=read(),p=profiles[gameSettings.account]??={},format=state.format==='standard'?'standard':'mini',deck=state.players[0].deckId,result=state.result.winner===null?'draws':state.result.winner===0?'wins':'losses';
      recordResult(p,'tcg',gameSettings.difficulty,result,format);
      const stats=((p.tcgDecks??={})[format]??={})[deck]??={};
      const row=stats[gameSettings.difficulty]??={wins:0,losses:0,draws:0};row[result]++;
      TCGStore.setItem('tcg-v21-profiles',JSON.stringify(profiles));
    }
  }
  applyOwnBackground(root,state.format==='standard'&&state.stadium?null:gameSettings.background??null);
  const effectsOn=feedbackEnabled();
  root.classList.toggle('miniFeedbackOff',!effectsOn);
  const [own, foe] = state.players;
  root.classList.toggle('miniStandardArena',state.format==='standard');
  if(state.format==='standard'){
    applyArenaAppearance(root,arenaAppearance(state,arenaDecks,cards,{spectator:Boolean(online?.snapshot.spectator)}));
  }
  const d = state.result ? null : match.decision;
  const decision = d?.player === 0 && !pendingRetreat && !pendingTarget ? d : null;
  const basicButtons = actionsWhere(decision, a => a.kind === 'end' || decision.prompt === 'mulliganDraw' ||
    ((decision.prompt === 'openingBench' || choosingUnits(decision)) && a.kind === 'pass'));
  const event = state.event?.kind === 'coin' ? (state.event.heads ? 'Kopf' : 'Zahl') : '';
  const note = [message, event, attackText(state.attackResult)].filter(Boolean).join(' · ');
  const finish = !online && state.result ? (state.result.winner === null && state.format!=='standard'
    ? '<button type="button" class="primary" data-mini-tiebreak>Entscheidungsspiel starten</button>'
    : '<button type="button" class="primary" data-mini-restart>Neue Partie</button>') : '';
  const ownHandCount = own.hand.length - Number(Boolean(localHistorical() && visibleStarter(match, starterPreview)));
  const opponentCards = Array.from({ length: Math.min(6, foe.hand.length) }, back).join('');

  const title = state.historical ? 'Historisches TCG · BST–PAF' : state.format==='standard' ? (state.tiebreaker?'Grosses TCG · Entscheidungsspiel':'Grosses TCG') : online ? 'Kleines TCG · ' + (online.replay ? 'Spielwiederholung' : online.snapshot.spectator ? 'Zuschauen' : state.tiebreaker ? 'Entscheidungsspiel' : 'Multiplayer') : state.tiebreaker ? 'Kleines TCG · Entscheidungsspiel' : gameSettings.practice ? 'Kleines TCG · Mein erstes Spiel' : 'Kleines TCG';
  const level = miniDifficulties.find(entry => entry.id === gameSettings.difficulty);
  root.innerHTML = '<header class="miniHeader"><div><h1>' + title + '</h1>' + (level && !gameSettings.practice ?
    '<small class="miniGameLevel">Computer · ' + h(level.label) + '</small>' : '') +
    '</div>' + ((online && !online.replay) ? timerMarkup() : '') + '<button type="button" data-mini-leave>' +
    (online?.replay ? 'Schliessen' : online ? (online.snapshot.spectator ? 'Zuschauen beenden' : 'Verlassen') : (state.format==='standard'?'Zurück zum grossen TCG':'Zurück zum kleinen TCG')) + '</button></header>' +
    '<div class="miniMessage"><p role="status"><strong class="miniNotice">' + h(status()) + '</strong>' +
    '<span class="miniNote">' + h(note) + '</span></p><div class="miniMessageActions">' +
    (state.format==='standard'&&!online?.replay?'<button type="button" data-feedback-toggle aria-pressed="'+effectsOn+'">Effekte: '+(effectsOn?'An':'Aus')+'</button>'+arenaSettingsMarkup():'') +
    (!online?.replay?audioSettingsMarkup():'') +
    (coachAvailable()?coachButton():'') +
    basicButtons.map(([a, i]) => button(i, actionName(a, decision.prompt), 'primary')).join('') +
    (pendingRetreat || pendingTarget ? '<button type="button" data-mini-target-cancel>Abbrechen</button>' : '') + finish + '</div></div>' +
    practiceHint(decision) + (coachAvailable()?'<div class="miniCoachLayout"><aside class="miniCoachDock" data-coach-dock hidden aria-label="Spielcoach"></aside>':'')+'<div class="miniField miniFieldZones' + (state.format === 'standard' ? ' standardTcgField' : '') + (state.historical?' historicalTcgField':'') + '">' +
    (state.format === 'standard' ? '<div class="miniFullMat" aria-hidden="true">' + stadiumTexture(state.stadium?.id, true) + '<span class="miniArenaPattern miniArenaPatternFoe"></span><span class="miniArenaPattern miniArenaPatternOwn"></span></div>' :
    '<div class="miniZone miniZoneOpponent" aria-hidden="true"></div><div class="miniZone miniZoneShared" aria-hidden="true">' +
    stadiumTexture(state.stadium?.id) +
    '</div><div class="miniZone miniZoneOwn" aria-hidden="true"></div>') + prizeArea(foe, decision) + prizeArea(own, decision) +
    '<div class="miniOpponentHand" aria-label="Gegnerische Hand"><span class="miniFoeHandCards" aria-hidden="true">' + opponentCards +
    '</span><b class="miniHandCount" aria-label="' + foe.hand.length + ' gegnerische Handkarten">' + foe.hand.length + '</b></div>' +
    benchRow(foe, decision) + '<div class="miniOpponentActive" aria-label="Gegnerisches aktives Pokémon">' +
    slot(foe, -1, decision) + (state.historical?lostZoneArea(foe):'') + '</div><div class="miniFieldLine"></div>' + stadiumArea(state, decision) +
    '<div class="miniTrainerSpot" aria-hidden="true"></div><div class="miniTrainerField" aria-hidden="true"></div>' +
    '<div class="miniYourActive" aria-label="Dein aktives Pokémon">' + slot(own, -1, decision) + (state.historical?lostZoneArea(own):'') + '</div>' +
    benchRow(own, decision) + piles(foe) + piles(own) +
    '<section class="miniHand" aria-label="Deine Hand"><b class="miniHandCount" aria-label="' + ownHandCount +
    ' eigene Handkarten">' + ownHandCount + '</b><div class="miniOwnHandCards"><div>' + ((online?.snapshot.spectator ? own.hand.map(() => '<span class="miniHandCard">' + back() + '</span>').join('') : hand(own, decision)) ||
    '<small>Keine Karten auf der Hand.</small>') + '</div></div></section></div>' + (coachAvailable()?'</div>':'') + (showDialog ? effectDialog(decision) : '');
  bind(decision);
  root.classList.remove('miniResolving');
  refreshCoach();
  updateOnlineClock();
  updateStandardClock();
  for (const id of evolved) root.querySelector('[data-unit="' + id + '"] .miniSlotCard')?.classList.add('miniEvolutionFlash');
  if (!online && !gameSettings.tutorial && scheduleOpponent && d?.player === 1) {
    const choose = (state, decision) => chooseMiniTcgAction(state, decision, gameSettings.difficulty);
    stopOpponent = queueMiniOpponent(root, match, choose, play, backImage());
  }
}

export function openMiniTcgReplay(log) {
  if (log.version !== 1 || log.variant !== 'mini' || !Array.isArray(log.names) || log.names.length !== 2 ||
      !Array.isArray(log.events) || log.events.length > 2500 || !log.end || !Array.isArray(log.seed) || log.seed.length !== 4 ||
      !Array.isArray(log.deckLists) || log.deckLists.length !== 2 ||
      !log.deckLists.every(deck => deck.length === 30 && deck.every(id => Object.hasOwn(cards, id)))) {
    throw Error('Ungültiges Protokoll für Kleines TCG.');
  }
  const snapshots = [];
  if (log.rounds !== undefined && (!Array.isArray(log.rounds) || log.rounds.length > 100)) throw Error('Ungültige Teilpartien.');
  const rounds = [...(log.rounds ?? []), ...(log.unstarted ? [] : [log])];
  if (!rounds.length) throw Error('Keine gestartete Teilpartie im Protokoll.');
  for (const [roundIndex, round] of rounds.entries()) {
  if (round.version !== 1 || round.variant !== 'mini' || !Array.isArray(round.events) || round.events.length > 2500 || !Array.isArray(round.seed) || round.seed.length !== 4 || !round.end || !Array.isArray(round.end.score) || round.end.score.length !== 2 || !Array.isArray(round.deckLists) || round.deckLists.length !== 2 || !round.deckLists.every(deck => Array.isArray(deck) && deck.length === 30 && deck.every(id => Object.hasOwn(cards,id))) || ![0,1].includes(round.first)) throw Error('Ungültiges Protokoll einer Teilpartie.');
  const engine = newMiniLog(round);
  const roundLabel = roundIndex === 0 ? 'Hauptpartie' : 'Entscheidungsspiel ' + roundIndex;
  const mark = (text, end = false) => snapshots.push(structuredClone({
    text: roundLabel + ' · ' + text, names: log.names, you: 0, spectator: true, turn: engine.decision?.player ?? engine.state.current,
    game: miniVisibleGame(engine.state, 0, true), phase: end ? 'finished' : 'play',
    winner: round.end.winner, endReason: round.end.reason,
  }));
  mark(log.names[round.first] + ' beginnt.');
  for (const [index, , automatic] of round.events) {
    const d = engine.decision;
    const action = d?.options[index];
    if (!action) throw Error('Ungültiger Spielzug im Protokoll.');
    const description = {
      attack: displayActionAttack(action), play: cards[action.card]?.name, evolve: cards[action.card]?.name,
      attach: 'Energie anlegen', prize: 'Preiskarte ziehen', end: 'Zug beenden',
      retreat: 'Rückzug', promote: 'Neues aktives Pokémon', useStadium: 'Stadion einsetzen', ability: 'Fähigkeit einsetzen',
    }[action.kind] ?? 'Auswahl bestätigt';
    engine.dispatch(index);
    engine.takeMotion();
    mark(log.names[d.player] + ' · ' + description + (automatic ? ' (automatisch)' : ''));
  }
  if (engine.state.turn && round.end.score.some((score, seat) => score !== 3 - engine.state.players[seat].prizes.length)) {
    throw Error('Endpunktestand stimmt nicht mit dem Protokoll überein.');
  }
  mark(roundIndex < rounds.length - 1 ? 'Gleichstand – nächstes Entscheidungsspiel' : 'Partie beendet.', true);
  }
  if (log.unstarted) snapshots.push({ ...snapshots.at(-1), text: 'Entscheidungsspiel nicht gestartet · Partie beendet.', phase: 'finished', winner: log.end.winner, endReason: log.end.reason });
  $('modal').close();
  window.TCGLobby?.stop();
  gameSettings = {};
  scene = new AbortController();
  root = document.createElement('main');
  root.className = 'miniBoard';
  document.body.append(root);
  $('home').hidden = true;
  let index = 0, timer;
  online = { snapshot: snapshots[0], replay: true, send: stopMiniTcgOnline,
    onClose: () => { clearInterval(timer); openMatchArchive(); } };
  function paint(i) {
    index = Math.max(0, Math.min(snapshots.length - 1, i));
    online.snapshot = snapshots[index];
    match = projectMiniOnline(online.snapshot);
    message = online.snapshot.text;
    if (index === snapshots.length - 1) {
      clearInterval(timer);
      timer = null;
    }
    render();
    const controls = document.createElement('div');
    controls.className = 'miniReplayControls';
    controls.innerHTML = '<label>Schritt ' + index + ' von ' + (snapshots.length - 1) +
      '<input aria-label="Schritt" type="range" min="0" max="' + (snapshots.length - 1) +
      '" value="' + index + '"></label><button type="button" data-step="-1">Zurück</button>' +
      '<button type="button" data-replay-play>' + (timer ? 'Pause' : 'Abspielen') + '</button>' +
      '<button type="button" data-step="1">Weiter</button><button type="button" data-replay-save>Exportieren</button>';
    controls.querySelector('input').oninput = event => { clearInterval(timer); timer = null; paint(Number(event.target.value)); };
    controls.querySelectorAll('[data-step]').forEach(b => b.onclick = () => {
      clearInterval(timer);
      timer = null;
      paint(index + Number(b.dataset.step));
    });
    controls.querySelector('[data-replay-play]').onclick = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      } else timer = setInterval(() => paint(index + 1), 1400);
      paint(index === snapshots.length - 1 && timer ? 0 : index);
    };
    controls.querySelector('[data-replay-save]').onclick = () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(log)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'pokemon-kleines-tcg-replay.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    root.querySelector('.miniHeader').after(controls);
  }
  paint(0);
}

