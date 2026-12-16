import { MINI_DECK_CARDS as cards } from './mini-tcg-catalog.js';

const card = (id, caption, note) => ({ id, caption, note });
const facedown = caption => card(null, caption);
const illustration = (name, items) => ({ name, items });
const examples = {
  prize: illustration('prize', [facedown('Preiskarte'), card('BRS/130', 'Deine Hand')]),
  setup: illustration('setup', [card('BRS/24', 'Aktiv'), card('BRS/21', 'Bank'), facedown('Deck')]),
  draw: illustration('draw', [facedown('Deck'), card('HS/116', 'Deine Hand')]),
  energy: illustration('energy', [card('HS/116', 'Feuer-Energie'), card('BRS/21', 'Lavados')]),
  evolve: illustration('evolve', [card('BRS/24', 'Panflam'), card('BRS/25', 'Panpyro')]),
  attack: illustration('attack', [card('BRS/21', 'Angreifer'), card('BRS/120', 'Verteidiger')]),
  retreat: illustration('retreat', [card('BRS/24', 'Aktiv'), card('BRS/21', 'Bank')]),
  trainer: illustration('trainer', [card('DRI/168', 'Item'), card('BRS/130', 'Unterstützer'), card('BRS/144', 'Stadion'), card('BLK/79', 'Ausrüstung')]),
};

const rules = [
  {
    title: 'So gewinnst du',
    text: 'Wird ein gegnerisches Pokémon kampfunfähig, darfst du eine deiner verdeckten Preiskarten auf die Hand nehmen. Nimmst du deine dritte Preiskarte, gewinnst du. Du gewinnst auch, wenn der Gegner kein Pokémon mehr im Spiel hat oder am Anfang seines Zuges keine Karte ziehen kann.',
    example: examples.prize,
  },
  {
    title: 'So liegt das Spielfeld',
    text: 'Dein Deck hat 30 Karten. Du beginnst mit 4 Handkarten. Wähle 1 Basis-Pokémon als aktives Pokémon und lege bis zu 3 weitere auf die Bank. Hast du kein Basis-Pokémon, mischst du neu und ziehst nochmals 4. Danach legst du 3 Preiskarten verdeckt links hin. Dein Deck und dein Ablagestapel liegen rechts.',
    details: 'Wenn du öfter neu ziehen musst als dein Gegner, darf er für jeden zusätzlichen Neustart eine Bonuskarte ziehen.',
    example: examples.setup,
  },
  {
    title: 'So läuft dein Zug ab',
    text: 'Ziehe zuerst 1 Karte. Danach darfst du Basis-Pokémon auf die Bank legen, vorhandene Pokémon entwickeln und Trainer oder Fähigkeiten nutzen. Lege pro Zug höchstens 1 Energie aus deiner Hand an. Wenn du angreifst, endet dein Zug. Wer die Partie beginnt, darf in seinem ersten Zug weder angreifen noch einen Unterstützer spielen.',
    example: examples.draw,
  },
  {
    title: 'Energie und Attacken',
    text: 'Nur dein aktives Pokémon greift an. Die Symbole links neben der Attacke zeigen, welche Energie sie braucht. Für ein farbloses Sternsymbol reicht eine beliebige Energie. Öffne das aktive Pokémon und tippe auf die markierte Attacke. Die angelegte Energie bleibt am Pokémon, ausser ein Effekt legt sie ab.',
    example: examples.energy,
  },
  {
    title: 'Pokémon entwickeln',
    text: 'Lege die passende Entwicklung auf das Pokémon. Normalerweise geht das erst ab deinem zweiten Zug und nur, wenn das Pokémon schon zu Beginn dieses Zuges im Spiel war. Dasselbe Pokémon kann normalerweise nur einmal pro Zug entwickelt werden. Schaden, Energien und Ausrüstung bleiben. Spezielle Zustände enden.',
    example: examples.evolve,
  },
  {
    title: 'Trainer und Fähigkeiten',
    text: 'Du darfst pro Zug höchstens einen Unterstützer und ein Stadion ausspielen. Items darfst du mehrmals spielen, wenn ihr Effekt möglich ist. Pro Pokémon darf eine Ausrüstung angelegt sein. Ein Stadion liegt in der Mitte und gilt für beide Seiten. Auf der Karte steht, wann du einen Effekt oder eine Fähigkeit einsetzen darfst.',
    example: examples.trainer,
  },
  {
    title: 'Schaden, Schwäche und Resistenz',
    text: 'Bestimme zuerst den Angriffsschaden samt Bonus des Angreifers. Beim aktiven Ziel wird dann die Schwäche und danach die Resistenz berücksichtigt. Anschliessend gelten noch Effekte auf dem verteidigenden Pokémon. Ist der Schaden mindestens so gross wie die KP, ist es kampfunfähig. Direkt gelegte Schadensmarken werden durch Schwäche und Resistenz nicht verändert.',
    example: examples.attack,
  },
  {
    title: 'Rückzug und spezielle Zustände',
    text: 'Beim manuellen Rückzug legst du so viele Energien ab, wie unten rechts auf der Karte stehen, und wählst ein Bank-Pokémon. Das geht einmal pro Zug. Schlaf und Paralyse blockieren Angriff und Rückzug. Bei Verwirrung entscheidest du per Münzwurf, ob die Attacke gelingt. Bei Zahl erhält dein Pokémon 3 Schadensmarken.',
    details: 'Zwischen den Zügen macht das Spiel den Pokémon-Check. Gift gibt 1 Schadensmarke. Verbrennung gibt 2, dann kann sie mit Kopf enden. Bei Kopf wacht ein schlafendes Pokémon auf. Paralyse endet nach dem nächsten Zug des betroffenen Spielers. Auf der Bank und nach der Entwicklung enden diese Zustände.',
    example: examples.retreat,
  },
];

const lessons = [
  {
    title: 'Wähle ein Basis-Pokémon',
    text: 'Am Anfang brauchst du ein Basis-Pokémon in der aktiven Position. Oben links auf der Karte steht «Basis».',
    items: [card('BRS/25', 'Panpyro', 'Phase 1'), card('BRS/24', 'Panflam', 'Basis')],
    correct: [1], success: 'Panflam kann sofort ins Spiel. Panpyro braucht zuerst Panflam.', retry: 'Schau oben links nach. Welche Karte ist ein Basis-Pokémon?',
  },
  {
    title: 'Lege die passende Energie an',
    text: 'Lavados braucht für seine Attacke eine Feuer-Energie. Wähle die passende Energie aus der Hand.',
    items: [card('HS/119', 'Psycho-Energie'), card('HS/116', 'Feuer-Energie')],
    context: card('BRS/21', 'Dein aktives Pokémon'),
    correct: [1], success: 'Mit der Feuer-Energie kann Lavados angreifen, sobald Angreifen erlaubt ist.', retry: 'Suche das Feuer-Symbol, das links neben der Attacke steht.',
  },
  {
    title: 'Entwickle ein Pokémon',
    text: 'Du hast Panpyro auf der Hand. Wähle das Panflam, das schon bei Zugbeginn im Spiel war.',
    items: [card('BRS/24', 'Panflam', 'Heute auf die Bank gelegt'), card('BRS/24', 'Panflam', 'Seit dem letzten Zug auf der Bank')],
    context: card('BRS/25', 'Deine Entwicklung'),
    correct: [1], success: 'Dieses Panflam darf sich entwickeln. Seine Energie und sein Schaden bleiben.', retry: 'Ein Pokémon, das erst in diesem Zug aufs Feld kam, muss warten.',
  },
  {
    title: 'Spiele einen Trainer',
    text: 'Du hast in diesem Zug schon einen Unterstützer gespielt. Auf deinem Ablagestapel liegt ein Pokémon. Welche Karte kannst du jetzt spielen?',
    items: [card('DRI/168', 'Zauberasche', 'Item'), card('BRS/130', 'Barry', 'Unterstützer')],
    correct: [0], success: 'Zauberasche ist ein Item. Du kannst damit Pokémon zurück ins Deck mischen.', retry: 'Du darfst pro Zug nur einen Unterstützer spielen. Schau nach einem Item.',
  },
  {
    title: 'Greife mit deinem aktiven Pokémon an',
    text: 'Lavados ist aktiv, hat eine Feuer-Energie und 20 Schaden. Sein Angriff macht deshalb 90 Schaden. Was tust du gegen Bidiza mit 70 KP?',
    items: [card('BRS/21', 'Lavados angreifen lassen'), card('BRS/25', 'Mit Panpyro auf der Bank angreifen')],
    context: card('BRS/120', 'Das gegnerische Bidiza'),
    correct: [0], success: 'Lavados macht Bidiza kampfunfähig. Dein Zug endet und du darfst einen Preis nehmen.', retry: 'Nur das Pokémon in der aktiven Position kann angreifen.',
  },
  {
    title: 'Nimm eine Preiskarte',
    text: 'Bidiza ist kampfunfähig. Klicke eine deiner drei verdeckten Preiskarten an.',
    items: [facedown('Preiskarte 1'), facedown('Preiskarte 2'), facedown('Preiskarte 3')],
    correct: [0, 1, 2], success: 'Die gewählte Preiskarte kommt auf deine Hand. Noch zwei Preise bis zum Sieg.',
  },
  {
    title: 'Wechsle bei Paralyse',
    text: 'Dein Lavados ist paralysiert. Du hast ein Pokémon auf der Bank. Wie kannst du Lavados jetzt wechseln?',
    items: [card('BRS/21', 'Manueller Rückzug'), card('SVI/194', 'Tausch spielen')],
    correct: [1], success: 'Mit Tausch darfst du das Bank-Pokémon nach vorne holen. Auf der Bank endet die Paralyse.', retry: 'Paralyse sperrt den manuellen Rückzug. Ein Karteneffekt kann trotzdem wechseln.',
  },
];

function art(id, alt = '') {
  const src = id ? cards[id].image : path('cards/back.webp');
  return '<img src="' + src + '" width="460" height="640" alt="' + alt + '" draggable="false">';
}

function cardFace(example) {
  return art(example.id) + '<strong>' + example.caption + '</strong>' + (example.note ? '<small>' + example.note + '</small>' : '');
}

function scene({ name, items }) {
  return '<figure class="miniLearnFigure"><div class="miniLearnScene" data-mini-example="' + name + '">' +
    items.map(item => '<div class="miniLearnCard">' + cardFace(item) + '</div>').join('') +
    '</div><button type="button" data-mini-demo>Ablauf zeigen</button></figure>';
}

function playExample(board) {
  const [first, second] = board.querySelectorAll('.miniLearnCard');
  for (const animation of board.getAnimations({ subtree: true })) animation.cancel();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = reduced ? 110 : 660;
  const name = board.dataset.miniExample;
  if (['prize', 'draw', 'energy', 'evolve', 'attack', 'retreat'].includes(name)) {
    const dx = reduced ? 0 : (second.getBoundingClientRect().left - first.getBoundingClientRect().left) * .59;
    const moving = name === 'evolve' ? second : first;
    moving.querySelector('img').animate([{ transform: 'translateX(0)' }, { transform: 'translateX(' + (name === 'evolve' ? -dx : dx) + 'px) scale(1.07)' },
      { transform: 'translateX(0)' }], { duration, easing: 'ease-in-out' });
    second.animate([{ outlineColor: '#f4d98000' }, { outlineColor: '#f4d980' }, { outlineColor: '#f4d98000' }],
      { duration, easing: 'ease-in-out' });
  } else {
    Array.from(board.children).forEach((item, index) => item.animate([
      { outlineColor: '#f4d98000' }, { outlineColor: '#f4d980' }, { outlineColor: '#f4d98000' },
    ], { duration, delay: reduced ? 0 : 130 * index }));
  }
}

const standardRules = [
  ...rules.map(rule => rule.title==='So gewinnst du' ? {...rule,text:'Wird ein gegnerisches Pokémon kampfunfähig, nimmst du normalerweise eine Preiskarte auf die Hand. Pokémon-ex geben normalerweise zwei, Mega-Pokémon-ex drei Preise. Wer alle sechs Preise nimmt, gewinnt. Du gewinnst auch, wenn der Gegner kein Pokémon mehr im Spiel hat oder zu Beginn seines Zuges keine Karte ziehen kann.'} : rule.title==='So liegt das Spielfeld' ? {...rule,text:'Dein Deck enthält 60 Karten. Ziehe sieben Handkarten. Wähle ein Basis-Pokémon als aktives Pokémon und lege bis zu fünf weitere Basis-Pokémon auf die Bank. Hast du kein Basis-Pokémon, zeigst du deine Hand, mischst sie zurück und ziehst erneut sieben Karten. Lege sechs verdeckte Preiskarten aus.'} : rule),
  {title:'Deckbau und Regelboxen',text:'Ein Deck enthält genau 60 Karten. Ausser Basis-Energien darfst du höchstens vier Karten mit demselben Namen verwenden. ASS-KLASSE: insgesamt höchstens eine Karte. Pokémon-ex geben normalerweise zwei Preise, Mega-Pokémon-ex drei. Beachte das jeweils gültige Standardformat.',example:illustration('trainer',[card('SSP/191','ASS-KLASSE'),card('MEG/77','Mega-Pokémon-ex')])},
  {title:'Spezial-Energien und Kartentexte',text:'Spezial-Energien können mehrere Energien liefern oder zusätzliche Bedingungen haben. Kartentexte können allgemeine Regeln verändern. Unterscheide Angriffsschaden und direkt gelegte Schadensmarken. Lies auch die Effekte der gegnerischen Karten.',example:illustration('energy',[card('POR/87','Spezial-Energie'),card('ASC/160','Schadensmarken')])},
  {title:'Auswahl und Bedienung',text:'Ziehe Handkarten auf das Spielfeld. Tippe eine Karte an, um sie genauer anzusehen. Bei Suchaktionen kannst du Karten in die beschrifteten Auswahlfelder legen und wieder zurücklegen. Bestätige mit «Auswählen». Freiwillige Felder dürfen leer bleiben. Schadensmarken kannst du auf das Ziel ziehen oder das Ziel antippen.',example:illustration('attack',[card('ASC/160','Katapuldra-ex'),card('TWM/95','Benesaru')])}
];
export function mountMiniLearning(root, mode, { resume = false, onPractice, format = 'mini' } = {}) {
  if (mode === 'rules') {
    root.innerHTML = '<ol class="miniRuleList">' + (format==='standard'?standardRules:rules).map(rule => '<li><article><div><h2>' + rule.title + '</h2><p>' +
      rule.text + '</p>' + (rule.details ? '<p>' + rule.details + '</p>' : '') + '</div>' + scene(rule.example) + '</article></li>').join('') + '</ol>' +
      '<p class="miniLearnReference"><a href="https://www.pokemon.com/static-assets/content-assets/cms2-de-de/pdf/trading-card-game/rulebook/tef_rulebook_de.pdf" target="_blank" rel="noopener">Offizielles Pokémon-Regelbuch</a></p>';
    root.querySelectorAll('[data-mini-demo]').forEach(button => {
      button.onclick = () => playExample(button.parentElement.querySelector('.miniLearnScene'));
    });
    return;
  }

  let index = resume ? lessons.length : 0;
  const solved = new Set(resume ? lessons.map((_, i) => i) : []);
  function render(focus = false) {
    const step = lessons[index];
    if (!step) {
      root.innerHTML = '<article class="miniLesson"><h2 tabindex="-1">Mein erstes Spiel</h2><p>Spiele eine echte Partie mit der Magma-Meute gegen die Baum-Bande. Der Computer spielt auf «Einfach». Hinweise auf dem Spielfeld helfen dir bei den ersten Zügen.</p>' +
        '<div class="miniLearnScene miniPracticeDecks">' + [card('BRS/26', 'Deine Magma-Meute'), card('BRS/8', 'Baum-Bande des Computers')]
          .map(item => '<div class="miniLearnCard">' + cardFace(item) + '</div>').join('') + '</div>' +
        '<div class="miniLessonNav"><button type="button" data-mini-prev>Zurück</button><button type="button" class="primary" data-mini-practice>Meine erste Partie starten</button></div></article>';
      const start = root.querySelector('[data-mini-practice]');
      start.onclick = async () => {
        start.disabled = true;
        try { await onPractice(); }
        catch { start.disabled = false; }
      };
    } else {
      const done = solved.has(index);
      root.innerHTML = '<article class="miniLesson"><p class="miniLessonProgress">Übung ' + (index + 1) + ' von ' + lessons.length +
        '</p><h2 tabindex="-1">' + step.title + '</h2><p>' + step.text + '</p><div class="miniLessonBoard">' +
        (step.context ? '<div class="miniLearnCard miniLessonContext">' + cardFace(step.context) + '</div>' : '') +
        '<div class="miniLearnScene">' + step.items.map((item, number) =>
          '<button type="button" class="miniLearnCard" data-mini-lesson-option="' + number + '"' + (done ? ' disabled' : '') + '>' + cardFace(item) + '</button>').join('') +
        '</div></div><p class="miniLessonFeedback" role="status">' + (done ? step.success : '') + '</p>' +
        '<div class="miniLessonNav"><button type="button" data-mini-prev' + (index ? '' : ' disabled') + '>Zurück</button>' +
        '<button type="button" class="primary" data-mini-next' + (done ? '' : ' disabled') + '>Weiter</button></div></article>';
      const next = root.querySelector('[data-mini-next]');
      const feedback = root.querySelector('.miniLessonFeedback');
      const options = [...root.querySelectorAll('[data-mini-lesson-option]')];
      options.forEach((option, number) => {
        option.onclick = () => {
          if (!step.correct.includes(number)) {
            feedback.textContent = step.retry;
            return;
          }
          solved.add(index);
          option.classList.add('miniLessonCorrect');
          options.forEach(item => { item.disabled = true; });
          feedback.textContent = step.success;
          next.disabled = false;
          next.focus();
        };
      });
      next.onclick = () => { index++; render(true); };
    }
    root.querySelector('[data-mini-prev]').onclick = () => { index--; render(true); };
    if (focus) root.querySelector('h2').focus();
  }
  render();
}
