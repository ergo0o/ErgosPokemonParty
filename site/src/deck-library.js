import { catchDeckLibrary, DECK_SECTIONS, ENERGY_NAMES, mesDeckLibrary, miniDeckLibrary } from './deck-library-data.js';
import { CATCH_TIPS, MES_TIPS, MINI_TIPS } from './deck-library-tips.js';

const h = value => escapeStat(String(value));
const imageSource = image => image.startsWith('https://') ? image : path(image);
const copyLabel = value => value === Infinity ? '∞' : String(value);
const quantityText = value => value === Infinity ? 'unbegrenzt' : value + (value === 1 ? ' Karte' : ' Karten');

function tile(card) {
  return '<button type="button" class="deckLibraryCard" data-deck-card="' + h(card.id) + '" aria-label="' +
    h(card.name + ' · ' + quantityText(card.quantity)) + '">' +
    '<img src="' + h(imageSource(card.image)) + '" loading="lazy" decoding="async" width="460" height="640" alt="">' +
    '<span class="deckLibraryQuantity" aria-hidden="true">' + copyLabel(card.quantity) + '</span><span class="deckLibraryCardName">' +
    h(card.name) + '</span></button>';
}

function inspectCard(card) {
  const start = card.startsAs === 'active' ? '<p>Eine Kopie startet als aktives Pokémon.</p>'
    : card.startsAs === 'energy' ? '<p>Eine Energie liegt beim Start bereit.</p>' : '';
  const cost = card.catchCosts?.map(cost => Object.entries(cost).map(([type, n]) => n + ' × ' + ENERGY_NAMES[type]).join(', ')).join(' oder ');
  const catchDetails = cost ? '<p>' + h(card.points + (card.points === 1 ? ' Fangpunkt' : ' Fangpunkte')) +
    ' · ' + h(cost) + '</p>' : '';
  return info('<div class="deckLibraryDetail"><h2>' + h(card.name) + '</h2>' + start + catchDetails +
    '<img src="' + h(imageSource(card.image)) + '" width="460" height="640" alt="' + h(card.name) + '"></div>', 'deckLibraryDialog');
}

function strategy({ plan, tips }) {
  return '<section class="deckLibraryStrategy"><h3>So spielst du</h3><p>' + h(plan) + '</p><ul>' +
    tips.map(tip => '<li>' + h(tip) + '</li>').join('') + '</ul></section>';
}

function section(title, category, lines) {
  return '<section class="deckLibraryCategory" aria-label="' + h(title) + '"><h3>' + h(title) + '</h3><div class="deckLibraryGrid">' +
    lines.map(line => category === 'pokemon' && line.length > 1
      ? '<div class="deckLibraryFamily" style="--family-size:' + line.length + '" aria-label="' +
        h('Entwicklungsreihe ' + line.map(card => card.name).join(', ')) + '">' + line.map(tile).join('') + '</div>'
      : line.map(tile).join('')).join('') + '</div></section>';
}

export function mountDeckLibrary(root, mode) {
  const decks = mode === 'catch' ? catchDeckLibrary(window.CARD_DATA)
    : mode === 'mes' ? mesDeckLibrary(window.MESEngine) : miniDeckLibrary();
  root.className = 'deckLibrary';
  root.innerHTML = (decks.length > 1 ? '<label class="deckLibrarySelect">Deck auswählen<select>' + decks.map(deck =>
    '<option value="' + h(deck.id) + '">' + h(deck.name) + '</option>').join('') + '</select></label>' : '') +
    '<div class="deckLibraryContent"></div>';
  const output = root.querySelector('.deckLibraryContent');

  function render(deck) {
    const guide = mode === 'catch' ? CATCH_TIPS : (mode === 'mes' ? MES_TIPS : MINI_TIPS)[deck.id];
    const cards = new Map(Object.values(deck.sections).flat(2).map(card => [card.id, card]));
    output.innerHTML = '<div class="deckLibraryHeading"><h2>' + h(deck.name) + '</h2><p>' + h(deck.countLabel) + '</p></div>' +
      strategy(guide) + DECK_SECTIONS.filter(([category]) => deck.sections[category].length)
        .map(([category, title]) => section(title, category, deck.sections[category])).join('');
    output.onclick = event => {
      const id = event.target.closest('[data-deck-card]')?.dataset.deckCard;
      if (id) inspectCard(cards.get(id));
    };
  }

  const select = root.querySelector('select');
  if (select) select.onchange = () => render(decks.find(deck => deck.id === select.value));
  render(decks[0]);
}
