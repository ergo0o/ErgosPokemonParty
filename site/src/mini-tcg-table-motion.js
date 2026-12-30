import {miniSoundCue, playMiniSound} from './mini-tcg-sound.js';
import {displayCards as cards,displayTerm} from './card-display-de.js';

const endEase = 'cubic-bezier(.22,.72,.32,1)';
const seatSlot = (player, slot) => '[data-seat="' + player + '"][data-slot="' + slot + '"]';
const reduceMotion = root => window.matchMedia('(prefers-reduced-motion: reduce)').matches || Boolean(root?.matches?.('[data-arena-motion="calm"]') || root?.querySelector?.('[data-arena-motion="calm"]'));

function center(element) {
  if (Array.isArray(element)) return element;
  const box = element.getBoundingClientRect();
  return [box.left + box.width / 2, box.top + box.height / 2];
}

async function move(element, frames, options, signal) {
  if (signal.aborted) return;
  const motion = element.animate(frames, options);
  const cancel = () => motion.cancel();
  signal.addEventListener('abort', cancel, { once: true });
  try {
    await motion.finished;
  } catch {
    // Removing the table cancels any in-flight animation.
  } finally {
    signal.removeEventListener('abort', cancel);
  }
}

function cardFace(src, cls) {
  const img = new Image();
  img.className = cls;
  img.src = src;
  img.alt = '';
  return img;
}

async function fly(from, to, src, { width, delay = 0, duration, flipTo }, signal) {
  if (!from || !to || signal.aborted) return;
  const [x, y] = center(from);
  const [targetX, targetY] = center(to);
  const dx = targetX - x;
  const dy = targetY - y;
  const ghost = document.createElement('span');
  ghost.className = 'miniTableFly';
  ghost.setAttribute('aria-hidden', 'true');
  const card = document.createElement('span');
  card.className = 'miniTableFlyCard';
  card.append(cardFace(src, 'miniFlightFront'));
  if (flipTo) card.append(cardFace(flipTo, 'miniFlightBack'));
  ghost.append(card);
  Object.assign(ghost.style, { width: width + 'px', left: x - width / 2 + 'px', top: y - width * (640 / 920) + 'px' });
  document.body.append(ghost);
  try {
    const options = { duration, delay, easing: endEase, fill: 'both' };
    const travel = move(ghost, [
      { transform: 'translate(0,0) scale(.88)', opacity: .93 },
      { transform: 'translate(' + dx * .56 + 'px,' + (dy * .56 - 9) + 'px) scale(1) rotate(-4deg)', opacity: 1, offset: .58 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.76)', opacity: .1 },
    ], options, signal);
    const flip = flipTo ? move(card, [
      { transform: 'rotateY(0deg)', offset: 0 },
      { transform: 'rotateY(0deg)', offset: .24 },
      { transform: 'rotateY(180deg)', offset: .68 },
      { transform: 'rotateY(180deg)', offset: 1 },
    ], options, signal) : null;
    await Promise.all([travel, flip]);
  } finally {
    ghost.remove();
  }
}

function discardPile(root, owner) {
  return root.querySelector((owner ? '.miniOpponentDiscard' : '.miniYourDiscard') + ' .miniPileFace');
}

function deckAndHand(root, owner) {
  return {
    deck: root.querySelector((owner ? '.miniOpponentDeck' : '.miniYourDeck') + ' .miniPileFace'),
    hand: root.querySelector(owner ? '.miniFoeHandCards' : '.miniOwnHandCards'),
  };
}

export function animateMiniPeek(root, decision, back, signal) {
  if (reduceMotion(root)) return null;
  const publicReveal = decision.prompt === 'publicReveal';
  if (!publicReveal && (decision.view?.kind !== 'peek' || decision.player !== 0)) return null;
  const owner = publicReveal ? decision.shownBy : decision.player;
  const origin = decision.zone === 'discard' ? discardPile(root, owner) : deckAndHand(root, owner).deck;
  const line = root.querySelector('.miniFieldLine');
  if (!line) return null;
  const [x, y] = center(line);
  const pool = publicReveal ? decision.revealed : decision.view.cards;
  return Promise.all(pool.map((_, i) =>
    fly(origin, [x + (i - (pool.length - 1) / 2) * 57, y], back, { width: 51, delay: i * 48, duration: 305 }, signal)));
}

function shuffleCards(deck, signal) {
  if (!deck) return null;
  return move(deck, [
    { transform: 'translateX(0)' }, { transform: 'translateX(-4px) rotate(-4deg)' },
    { transform: 'translateX(4px) rotate(4deg)' }, { transform: 'translateX(0)' },
  ], { duration: 290, easing: 'ease-in-out' }, signal);
}

export function animateMiniPublicReveal(root, decision, choice, back, signal) {
  if (decision.prompt !== 'publicReveal' || choice.kind !== 'confirm' || reduceMotion(root)) return null;
  const { deck, hand } = deckAndHand(root, decision.shownBy);
  const discard = discardPile(root, decision.shownBy);
  const rows = [...root.querySelectorAll('[data-mini-revealed]')].map(center);
  root.querySelector('.miniEffectDialog')?.close();
  return (async () => {
    for (const zone of ['discard', 'hand', 'deck']) {
      const indices = decision.destinations?.flatMap((dest, i) => dest === zone ? [i] : []) ?? [];
      if (!indices.length) continue;
      const destination = { deck, discard, hand }[zone];
      await Promise.all(indices.map((index, order) => fly(rows[index], destination, cards[decision.revealed[index]].image,
        { width: 65, delay: order * 85, duration: 485, flipTo: zone === 'deck' ? back : null }, signal)));
      if (zone === 'deck') await shuffleCards(deck, signal);
    }
  })();
}

export function animateMiniRecon(root, decision, choice, back, signal) {
  if (decision.prompt !== 'recon' || reduceMotion(root)) return null;
  const { deck, hand } = deckAndHand(root, decision.player);
  if (decision.player !== 0) return (async()=>{
    const line=root.querySelector('.miniFieldLine');if(!line)return;
    const [x,y]=center(line),count=decision.options.length;
    const points=Array.from({length:count},(_,i)=>[x+(i-(count-1)/2)*45,y]);
    await Promise.all(points.map((point,i)=>fly(deck,point,back,{width:42,delay:i*70,duration:300},signal)));
    await Promise.all(points.map((point,i)=>fly(point,decision.options[i].index===choice.index?hand:deck,back,{width:42,delay:i*60,duration:350},signal)));
  })();
  const other = decision.options.find(card => card.index !== choice.index);
  const from = root.querySelector('[data-recon-index="' + choice.index + '"]');
  const remaining = other && root.querySelector('[data-recon-index="' + other.index + '"]');
  const start = from && center(from);
  const returnFrom = remaining && center(remaining);
  root.querySelector('.miniEffectDialog')?.close();
  const selected = fly(start, hand, cards[choice.card].image, { width: 58, duration: 340 }, signal);
  const deckBox = deck?.getBoundingClientRect();
  const belowDeck = deckBox && [deckBox.left + deckBox.width / 2, deckBox.bottom - 3];
  const returned = other && fly(returnFrom, belowDeck, cards[other.card].image,
    { width: 58, delay: 115, duration: 420, flipTo: back }, signal);
  return Promise.all([selected, returned]);
}

export function animateMiniSelection(root, decision, action, back, signal) {
  if (decision.view?.kind !== 'grid' || action.kind !== 'card' || reduceMotion(root)) return null;
  if (!['searchBench', 'discard', 'bottom'].includes(decision.prompt)) return null;
  const source = root.querySelector('[data-mini-pool-index="' + action.index + '"]');
  if (!source) return null;
  const { deck } = deckAndHand(root, decision.player);
  const vacant = [...root.querySelectorAll('[data-seat="0"] .miniEmpty')].find(el => el.parentElement.dataset.slot !== '-1');
  const destination = { searchBench: vacant, discard: discardPile(root, decision.player), bottom: deck }[decision.prompt];
  if (!destination) return null;
  const point = center(source);
  root.querySelector('.miniEffectDialog')?.close();
  return fly(point, destination, cards[action.card].image, { width: 53, duration: 315,
    flipTo: decision.prompt === 'bottom' ? back : null }, signal);
}

export function animateMiniAction(root, state, decision, action, signal) {
  if (decision.prompt !== 'action' || signal.aborted) return null;
  if (action.kind === 'attack') playMiniSound('attack',signal);
  if (reduceMotion(root) || !['attack', 'retreat'].includes(action.kind)) return null;
  const owner = decision.player;
  const active = root.querySelector(seatSlot(owner, -1) + ' .miniSlotCard');
  if (!active) return null;
  if (action.kind === 'attack') {
    const defender = root.querySelector(seatSlot(1 - owner, -1) + ' .miniSlotCard');
    if (!defender) return null;
    const dy = center(defender)[1] - center(active)[1];
    const forward = Math.sign(dy) * Math.min(54, Math.abs(dy) * .36);
    return move(active, [
      { transform: 'translateY(0)' },
      { transform: 'translateY(' + -forward * .14 + 'px)', offset: .18 },
      { transform: 'translateY(' + forward + 'px) scale(1.05)', offset: .55 },
      { transform: 'translateY(0)' },
    ], { duration: 420, easing: 'ease-in-out' }, signal);
  }

  if (!action.payment?.length) return null;
  const energy = state.players[owner].active.energy;
  const from = active.parentElement.querySelector('.miniEnergyCounts') ?? active;
  const discard = discardPile(root, owner);
  return Promise.all(action.payment.map((index, i) =>
    fly(from, discard, cards[energy[index]].image, { width: 44, delay: i * 80, duration: 320 }, signal)));
}

const coinText = {
  start: ['Spielbeginn', '', ''],
  durableBody: ['Durchhalten', 'Das Pokémon überlebt mit 10 KP.', 'Das Pokémon wird kampfunfähig.'],
  attack: ['Münzwurf für die Attacke', '', ''],
  confusion: ['Münzwurf wegen Verwirrung', 'Die Attacke gelingt.', 'Die Attacke scheitert. Das Pokémon erhält 3 Schadensmarken.'],
  burn: ['Münzwurf wegen Verbrennung', 'Die Verbrennung endet.', 'Das Pokémon bleibt verbrannt.'],
  sleep: ['Münzwurf wegen Schlaf', 'Das Pokémon wacht auf.', 'Das Pokémon schläft weiter.'],
};

function waitForMotion(ms, signal) {
  if (signal.aborted) return Promise.resolve();
  return new Promise(resolve => {
    const cancel = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      resolve();
    }, ms);
    signal.addEventListener('abort', cancel, { once: true });
  });
}

export async function animateMiniCoin(root, event, signal) {
  if (signal.aborted) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'miniEffectDialog miniCoinDialog';
  dialog.setAttribute('aria-labelledby', 'miniCoinTitle');
  dialog.innerHTML = '<div class="coinIntro"><h2 id="miniCoinTitle"></h2><div class="coinStage">' +
    '<div class="coin"><div class="coinFace heads"></div><div class="coinFace tails"></div></div></div>' +
    '<p class="coinResult" role="status"></p></div>';
  const [title, heads, tails] = coinText[event.reason] ?? coinText.attack;
  dialog.querySelector('h2').textContent = title + ' · ' + (event.reason==='start'?event.name:displayTerm(event.name));
  dialog.addEventListener('cancel', e => e.preventDefault());
  const coin = dialog.querySelector('.coin');
  const reduced = reduceMotion(root);
  root.append(dialog);
  dialog.showModal();
  try {
    if (!reduced) {
      coin.style.setProperty('--end', event.heads ? '1440deg' : '1620deg');
      coin.classList.add('flipping');
      await waitForMotion(2600, signal);
    }
    if (signal.aborted) return;
    coin.classList.remove('flipping');
    coin.dataset.result = event.heads ? 'heads' : 'tails';
    dialog.querySelector('.coinResult').textContent = (event.heads ? 'Kopf! ' + heads : 'Zahl! ' + tails).trim();
    await waitForMotion(1100, signal);
  } finally {
    dialog.remove();
  }
}

export function animateMiniTransfers(root, events, back, signal, played) {
  const reduced = reduceMotion(root);
  const visual = event => event.kind === 'coin' || ['condition', 'conditionDamage', 'attackLock'].includes(event.kind) ||
    (!reduced && (['prize', 'attach', 'switch', 'discardHand', 'discardAttached', 'knockout', 'returnUnit','lostPeek','lostRoute'].includes(event.kind) || (['draw', 'shuffleHand'].includes(event.kind) && event.count)));
  const moves = events.filter(event => visual(event) || miniSoundCue(event));
  if (!moves.length) return null;

  return (async () => {
    for (let i=0;i<moves.length;i++) {
      const event=moves[i];
      if (signal.aborted) return;
      playMiniSound(miniSoundCue(event),signal);
      if (!visual(event)) continue;
      const owner = event.player;
      const { deck, hand } = deckAndHand(root, owner);
      const note = root.querySelector('.miniNote');
      if(event.kind==='lostPeek'){
        if(owner===0)continue; // the player's peek dialog already animates its draw
        const line=root.querySelector('.miniFieldLine');if(!line)continue;
        const [x,y]=center(line);
        await Promise.all(Array.from({length:event.count},(_,i)=>fly(deck,[x+(i-(event.count-1)/2)*45,y],back,{width:43,delay:i*60,duration:320},signal)));
      } else if(event.kind==='lostRoute'){
        const line=root.querySelector('.miniFieldLine');if(!line)continue;
        const [x,y]=center(line),zone=root.querySelector('[data-lost-zone="'+owner+'"]');
        const destination=event.destination==='lostZone'?zone:hand;
        await Promise.all(event.cards.map((id,i)=>fly([x+(i-(event.cards.length-1)/2)*50,y],destination,owner?back:cards[id].image,{width:owner?43:55,delay:i*80,duration:420},signal)));
        if(event.destination==='lostZone'&&zone)await move(zone,[{filter:'brightness(1)'},{filter:'brightness(1.7)'},{filter:'brightness(1)'}],{duration:450},signal);
      } else if (event.kind === 'coin') {
        await animateMiniCoin(root, event, signal);
      } else if (event.kind === 'attackLock') {
        const card = root.querySelector('[data-unit="' + event.unit + '"] .miniSlotCard');
        note.textContent = displayTerm(event.name) + ' · ' + (event.attack ? displayTerm(event.attack) + ' gesperrt.' : 'Attacken gesperrt.');
        if (!reduced && card) await move(card, [
          { filter: 'none' }, { filter: 'drop-shadow(0 0 13px #ff524d) brightness(1.3)' }, { filter: 'none' },
        ], { duration: 700, easing: 'ease-out' }, signal);
      } else if (event.kind === 'condition' || event.kind === 'conditionDamage') {
        const card = root.querySelector('[data-unit="' + event.unit + '"] .miniSlotCard');
        const cause = { poison: 'Gift', burn: 'Verbrennung', confused: 'Verwirrung', paralyzed: 'Paralyse', asleep: 'Schlaf' }[event.condition] ?? event.condition;
        note.textContent = event.kind === 'conditionDamage' ? displayTerm(event.name) + ' erhält ' + event.damage + ' Schaden durch ' + cause + '.' :
          displayTerm(event.name) + ' erhält den Zustand «' + cause + '».';
        if (!reduced && card) await move(card, [{ filter: 'brightness(1)' }, { filter: event.condition === 'poison' ?
          'drop-shadow(0 0 13px #9bd050)' : 'drop-shadow(0 0 13px #c896ff)' }, { filter: 'brightness(1)' }], { duration: 450 }, signal);
        await waitForMotion(event.kind === 'conditionDamage' ? 850 : 550, signal);
      } else if (event.kind === 'discardHand' || event.kind === 'discardAttached' || event.kind === 'knockout') {
        const discard = discardPile(root, owner);
        const source = root.querySelector('[data-unit="' + event.unit + '"] .miniSlotCard');
        const departing = event.cards ?? [event.card];
        const cardsInHand = event.kind === 'discardHand' && owner === 0 ? [...root.querySelectorAll('[data-mini-hand]')]
          .filter(btn => played?.kind !== 'play' || Number(btn.dataset.miniHand) !== played.index) : [];
        if (event.kind === 'knockout') note.textContent = cards[event.card].name + ' ist kampfunfähig.';
        await Promise.all(departing.map((id, i) => fly(cardsInHand[i] ?? source ?? hand, discard, cards[id].image,
          { width: 48, delay: i * 65, duration: 380 }, signal)));
      } else if (event.kind === 'returnUnit') {
        const source = root.querySelector('[data-unit="' + event.unit + '"] .miniSlotCard');
        const destination = event.zone === 'hand' ? hand : deck;
        await Promise.all(event.cards.slice().reverse().map((id, i) => fly(source, destination, cards[id].image,
          { width: 50, delay: i * 60, duration: 440, flipTo: event.zone === 'deck' || owner ? back : null }, signal)));
        if (event.zone === 'deck') await shuffleCards(deck, signal);
      } else if (event.kind === 'attach') {
        const batch=[event],targets=new Set([event.unit]);
        while(batch.length<3&&moves[i+1]?.kind==='attach'&&!targets.has(moves[i+1].unit)){
          const next=moves[++i];batch.push(next);targets.add(next.unit);
        }
        await Promise.all(batch.map(e=>{
          const {deck,hand}=deckAndHand(root,e.player);
          const slot=root.querySelector('[data-unit="' + e.unit + '"] .miniSlotCard');
          const from=e.source==='discard'?discardPile(root,e.player):e.source==='deck'?deck:e.source==='hand'?hand:
            Number.isSafeInteger(e.source)?root.querySelector('[data-unit="'+e.source+'"] .miniEnergyCounts'):null;
          return fly(from,slot,cards[e.card].image,{width:53,duration:420},signal);
        }));
      } else if (event.kind === 'switch') {
        const next = root.querySelector('[data-unit="' + event.target + '"] .miniSlotCard');
        const previous = root.querySelector('[data-unit="' + event.active + '"] .miniSlotCard');
        const active = root.querySelector(seatSlot(owner, -1));
        if (next && active) {
          const [x, y] = center(next);
          const [toX, toY] = center(previous ?? active);
          const travel = (node, dx, dy) => node && move(node, [
            { transform: 'translate(0,0)', opacity: 1 },
            { transform: 'translate(' + dx + 'px,' + dy + 'px)', opacity: .85 },
          ], { duration: 375, easing: endEase, fill: 'forwards' }, signal);
          await Promise.all([travel(next, toX - x, toY - y), travel(previous, x - toX, y - toY)]);
        }
      } else if (event.kind === 'prize') {
        note.textContent = owner ? 'Der Computer nimmt eine Preiskarte.' : 'Du nimmst eine Preiskarte.';
        const position = root.querySelector((owner ? '.miniOpponentPrices' : '.miniYourPrices') +
          ' [data-prize-index="' + event.index + '"]');
        await fly(position, hand, back, { width: 47, duration: 360 }, signal);
      } else if (event.kind === 'draw') {
        const amount = event.count === 1 ? 'eine Karte' : event.count + ' Karten';
        note.textContent = owner ? 'Der Computer zieht ' + amount + '.' : 'Du ziehst ' + amount + '.';
        await Promise.all(Array.from({ length: Math.min(event.count, 8) }, (_, i) =>
          fly(deck, hand, back, { width: owner ? 35 : 48, delay: i * 65, duration: 310 }, signal)));
      } else {
        note.textContent = owner ? 'Der Computer mischt seine Hand ins Deck.' : 'Du mischst deine Hand ins Deck.';
        const cardsInHand = owner ? [] : [...root.querySelectorAll('[data-mini-hand]')].filter(btn =>
          played?.player !== 0 || played.kind !== 'play' || Number(btn.dataset.miniHand) !== played.index);
        await Promise.all(Array.from({ length: Math.min(event.count, 8) }, (_, i) => {
          const card = cardsInHand[i];
          const src = card?.querySelector('img').src ?? back;
          return fly(card ?? hand, deck, src, { width: owner ? 35 : 47, delay: i * 58, duration: 350, flipTo: card ? back : null }, signal);
        }));
        await shuffleCards(deck, signal);
      }
    }
  })();
}

