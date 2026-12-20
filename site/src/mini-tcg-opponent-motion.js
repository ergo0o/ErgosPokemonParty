import { MINI_DECK_CARDS } from './mini-tcg-catalog.js';
import { HISTORICAL_ENGINE_CARDS } from './bst-paf-engine-cards.js';
const cards={...MINI_DECK_CARDS,...HISTORICAL_ENGINE_CARDS};
import { cardOf } from './mini-tcg-match.js';

const thinkMs = 950;
const flyMs = 950;
const settleMs = 260;
const visibleDecisions = new Set(['action', 'starter', 'openingBench', 'rareCandy', 'searchBench', 'searchEvolution']);
const enemySlot = slot => '[data-seat="1"][data-slot="' + slot + '"]';

function presentation(player, decision, action) {
  const { prompt } = decision;
  const { card, kind, target } = action;
  if (!card) return null;
  const fromDeck = prompt === 'searchBench' || prompt === 'searchEvolution';
  const hidden = prompt === 'starter' || prompt === 'openingBench';
  let destination;
  let announcement = 'Computer spielt ' + cards[card].name + '.';
  if (prompt === 'starter' || prompt === 'searchEvolution') destination = enemySlot(-1);
  else if (kind === 'bench' || prompt === 'openingBench') destination = enemySlot(action.slot);
  else if (prompt === 'searchBench') destination = enemySlot(player.bench.indexOf(null));
  else if (kind === 'stadium') destination = '.miniStadiumSpot';
  else if (kind === 'play') destination = '.miniTrainerSpot';
  else if (kind === 'attach' || kind === 'evolve' || kind === 'tool') {
    destination = enemySlot(target === player.active ? -1 : player.bench.indexOf(target));
    if (kind === 'evolve') announcement = 'Computer entwickelt ' + cardOf(target).name + ' zu ' + cards[card].name + '.';
    else announcement = 'Computer legt ' + cards[card].name + ' an ' + cardOf(target).name + '.';
  }
  if (!destination) return null;
  if (hidden) announcement = 'Computer stellt ein Pokémon auf.';
  const origin = fromDeck ? '.miniOpponentDeck .miniPileFace' : '.miniOpponentHand img:last-child';
  return { card, origin, destination, hidden, announcement };
}

export function queueMiniOpponent(root, match, choose, submit, backImage) {
  const decision = match.decision;
  let wait;
  let flight;
  let ghost;
  let highlighted;
  let hiddenOrigin;
  let cancelled = false;

  function clearVisuals() {
    flight?.cancel();
    ghost?.remove();
    highlighted?.classList.remove('miniComputerTarget');
    if (hiddenOrigin) hiddenOrigin.style.visibility = '';
  }

  function run() {
    const index = choose(match.state, decision);
    const details = presentation(match.state.players[1], decision, decision.options[index]);
    if (!details) {
      submit(index);
      return;
    }

    const origin = root.querySelector(details.origin);
    const destination = root.querySelector(details.destination);
    if (!origin || !destination) {
      submit(index, details.announcement);
      return;
    }
    highlighted = destination;
    destination.classList.add('miniComputerTarget');
    root.querySelector('.miniNote').textContent = details.announcement;
    const start = origin.getBoundingClientRect();
    const finish = (destination.querySelector('.miniSlotCard, .miniEmpty, .miniStadiumCard, .miniEmptyPile') ?? destination).getBoundingClientRect();
    const width = Math.min(110, Math.max(72, finish.width * 0.8));
    const height = width * (640 / 460);
    const x = start.left + (start.width - width) / 2;
    const y = start.top + (start.height - height) / 2;
    const dx = finish.left + (finish.width - width) / 2 - x;
    const dy = finish.top + (finish.height - height) / 2 - y;
    ghost = document.createElement('img');
    ghost.className = 'miniComputerFly';
    ghost.alt = '';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.src = details.hidden ? backImage : cards[details.card].image;
    Object.assign(ghost.style, { width: width + 'px', height: height + 'px', left: x + 'px', top: y + 'px' });
    document.body.append(ghost);
    if (origin.matches('.miniOpponentHand img')) {
      hiddenOrigin = origin;
      origin.style.visibility = 'hidden';
    }

    function landed() {
      clearVisuals();
      submit(index, details.announcement);
    }
    const end = 'translate(' + dx + 'px,' + dy + 'px)';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ghost.style.transform = end;
      wait = setTimeout(landed, flyMs + settleMs);
      return;
    }
    flight = ghost.animate([
      { transform: 'scale(.55) rotate(8deg)', opacity: 0.85 },
      { transform: 'translate(' + dx * 0.48 + 'px,' + dy * 0.48 + 'px) scale(1.06) rotate(-7deg)', opacity: 1, offset: 0.48 },
      { transform: end, opacity: 1 },
    ], { duration: flyMs, easing: 'ease-in-out', fill: 'forwards' });
    flight.finished.then(() => {
      if (!cancelled) wait = setTimeout(landed, settleMs);
    }, () => {});
  }

  wait = setTimeout(run, visibleDecisions.has(decision.prompt) ? thinkMs : settleMs);
  return () => {
    cancelled = true;
    clearTimeout(wait);
    clearVisuals();
  };
}

