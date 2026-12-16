import { MINI_DECK_CARDS as cards } from './mini-tcg-catalog.js';

// Stable mission IDs are stored in the existing account profile.
export const STANDARD_MISSIONS = [
 {id:'setup',title:'Das grosse Spielfeld',question:'Wie viele Karten gehören in dein Deck, deine Starthand und deine Preiszone?',options:['30 · 4 · 3','60 · 7 · 6','60 · 6 · 7'],correct:1,feedback:'60 Deckkarten, 7 Starthandkarten, 6 Preiskarten und normalerweise 5 Bankplätze.'},
 {id:'turn',title:'Dein Spielzug',question:'Was machst du zuerst, wenn dein Zug beginnt?',options:['Eine Karte ziehen','Eine Energie anlegen','Angreifen'],correct:0,feedback:'Zuerst ziehst du eine Karte. Danach folgen deine Aktionen. Ein Angriff beendet deinen Zug.'},
 {id:'evolution',title:'Pokémon entwickeln',card:'ASC/160',question:'Wann darfst du ein gerade auf die Bank gelegtes Grolldra normalerweise entwickeln?',options:['Sofort','Frühestens in deinem nächsten Zug','Nur nach einem Angriff'],correct:1,feedback:'Ein Pokémon muss normalerweise bereits zu Beginn deines Zuges im Spiel sein. Auch im ersten eigenen Zug darfst du normalerweise nicht entwickeln.'},
 {id:'trainers',title:'Trainerkarten einsetzen',question:'Du hast bereits einen Unterstützer gespielt. Welche Trainerkarte darfst du zusätzlich spielen, wenn ihr Effekt möglich ist?',options:['Einen weiteren Unterstützer','Ein Item','Keine Trainerkarte mehr'],correct:1,feedback:'Pro Zug ist normalerweise ein Unterstützer erlaubt. Items darfst du mehrfach spielen.'},
 {id:'retreat',title:'Energie und Rückzug',question:'Du hast bereits eine Energie aus deiner Hand angelegt. Darfst du eine zweite mit einer Fähigkeit anlegen, die das ausdrücklich erlaubt?',options:['Ja','Nein'],correct:0,feedback:'Die normale Energie aus der Hand ist auf eine pro Zug begrenzt. Zusätzliche Karteneffekte können weitere Energien anlegen. Auch ein manueller Rückzug ist normalerweise einmal pro Zug möglich.'},
 {id:'starter',title:'Erster oder zweiter?',question:'Du möchtest im ersten eigenen Zug einen Unterstützer spielen und angreifen. Welche Position wählst du?',options:['Als Erster','Als Zweiter'],correct:1,feedback:'Der zweite Spieler darf bereits im ersten eigenen Zug einen Unterstützer spielen und angreifen, sofern die Kosten erfüllt sind.'},
 {id:'rulebox',title:'Pokémon mit Regelbox',card:'MEG/77',question:'Du machst dieses Mega-Pokémon-ex kampfunfähig. Wie viele Preise erhältst du normalerweise?',options:['1','2','3'],correct:2,feedback:'Mega-Pokémon-ex geben normalerweise 3 Preise, Pokémon-ex 2 und Pokémon ohne Regelbox meistens 1.'},
 {id:'energy',title:'Spezial-Energien',card:'POR/87',question:'Was musst du zusätzlich zum Energiesymbol beachten?',options:['Den Kartentext','Nur die Farbe','Nichts'],correct:0,feedback:'Spezial-Energien haben eigene Bedingungen und zusätzliche Effekte.'},
 {id:'ace',title:'ASS-KLASSE',card:'SSP/191',question:'Wie viele ASS-KLASSE-Karten darfst du insgesamt in dein Deck legen?',options:['Eine','Eine pro Kartenname','Vier'],correct:0,feedback:'Nur eine einzige ASS-KLASSE-Karte ist pro Deck erlaubt.'},
 {id:'conditions',title:'Spezielle Zustände',question:'Dein aktives Pokémon ist vergiftet und paralysiert. Kann es beide Zustände gleichzeitig haben?',options:['Ja','Nein'],correct:0,feedback:'Gift und Verbrennung können mit Schlaf, Paralyse oder Verwirrung kombiniert werden.'},
 {id:'counters',title:'Schadensmarken und Schutz',card:'ASC/160',question:'Du legst 6 Schadensmarken direkt auf ein Pokémon. Was bewirkt eine passende Schwäche?',options:['12 Schadensmarken','Weiterhin 6 Schadensmarken'],correct:1,feedback:'Direkt gelegte Schadensmarken werden nicht durch Schwäche oder Resistenz verändert.'},
 {id:'optional',title:'Freiwillige Effekte',card:'MEG/77',question:'Aura-Hieb erlaubt bis zu 3 Basis-Kampf-Energien anzulegen. Darfst du auch keine anlegen?',options:['Ja','Nein'],correct:0,feedback:'Bei dieser Attacke kannst du 0, 1, 2 oder 3 passende Energien anlegen.'},
 {id:'interaction',title:'Zusammenspiel der Karten',card:'TWM/153',question:'Das Stadion unterdrückt die Effekte von Pokémon-Ausrüstungen. Was passiert mit angelegten Ausrüstungen?',options:['Sie bleiben angelegt, ihr Effekt ist unterdrückt','Sie werden sofort abgelegt'],correct:0,feedback:'Die Ausrüstung bleibt am Pokémon. Nach Entfernen des Stadions kann ihr Effekt wieder gelten.'},
 {id:'exam',title:'Trainerprüfung',question:'Du hast noch 3 Preiskarten. Dein Angriff macht ein gegnerisches Mega-Pokémon-ex kampfunfähig. Was passiert normalerweise?',options:['Du nimmst 2 Preise und spielst weiter','Du nimmst 3 Preise und gewinnst'],correct:1,feedback:'Du gewinnst, wenn du deine letzte Preiskarte genommen hast.'}
];
export function mountStandardLearning(root,{load=()=>[],save=()=>{},onPractice=null,practicalIds=['optional']}={}){
 const solved=new Set(load().filter(id=>STANDARD_MISSIONS.some(m=>m.id===id)));
 let selected=null;
 function render(){
  if(!selected){
   root.innerHTML='<h2>Deine Missionen</h2><p>'+solved.size+' / '+STANDARD_MISSIONS.length+' abgeschlossen</p><div class="menuGrid">'+STANDARD_MISSIONS.map((m,i)=>'<button class="menuTile" data-standard-mission="'+m.id+'"><b>'+(i+1)+'. '+m.title+'</b><small>'+(solved.has(m.id)?'✓ Abgeschlossen':'Mission starten')+'</small></button>').join('')+'</div>';
   root.querySelectorAll('[data-standard-mission]').forEach(b=>b.onclick=()=>{selected=STANDARD_MISSIONS.find(m=>m.id===b.dataset.standardMission);render();});return;
  }
  const m=selected;
  root.innerHTML='<article class="miniLesson"><h2>'+m.title+'</h2><p>'+m.question+'</p>'+(m.card?'<div class="miniLearnScene"><div class="miniLearnCard"><img src="'+cards[m.card].image+'" alt="'+cards[m.card].name+'"></div></div>':'')+'<div class="miniLessonNav">'+m.options.map((o,i)=>'<button type="button" data-standard-answer="'+i+'">'+o+'</button>').join('')+'</div><p role="status" class="miniLessonFeedback"></p><button data-standard-back>Zurück zu den Missionen</button></article>';
  root.querySelector('[data-standard-back]').onclick=()=>{selected=null;render();};
  const feedback=root.querySelector('[role=status]');
  root.querySelectorAll('[data-standard-answer]').forEach(b=>b.onclick=()=>{
   if(Number(b.dataset.standardAnswer)!==m.correct){feedback.textContent='Versuche es nochmals.';return;}
   if(practicalIds.includes(m.id)&&onPractice){
    feedback.textContent=m.feedback;
    const practice=document.createElement('button');practice.type='button';practice.className='primary';practice.textContent='Jetzt auf dem Spielfeld üben';
    feedback.after(practice);
    practice.onclick=async()=>{practice.disabled=true;try{await onPractice(success=>{if(success){solved.add(m.id);save([...solved]);}selected=m;render();root.querySelector('.miniLessonFeedback').textContent=success?'Mission geschafft!':'Versuche die Mission erneut.';},m.id);}catch(error){practice.disabled=false;feedback.textContent=error.message;}};
   }else{solved.add(m.id);save([...solved]);feedback.textContent=m.feedback;}
   root.querySelectorAll('[data-standard-answer]').forEach(x=>x.disabled=true);
   b.classList.add('miniLessonCorrect');
  });
 }
 render();
}

export function mountStandardDeckLearning(root,{load=()=>[],save=()=>{},onPractice}={}){
 const solved=new Set(load());
 let selected=null;
 Promise.all([import('./standard-tcg-decks.js'),import('./standard-tcg-scenarios.js')]).then(([{STANDARD_TCG_DECKS},{STANDARD_DECK_MISSIONS}])=>{
  if(!root.isConnected)return;
  const key=(deck,mission)=>deck+':'+mission.id;
  function render(message=''){
   if(!root.isConnected)return;
   if(!selected){
    root.innerHTML='<h2>Decktraining</h2><p>Wähle ein Deck. Trainiere zuerst den Aufbau, dann die Kernstrategie und zuletzt die Trainerprüfung.</p><div class="menuGrid">'+STANDARD_TCG_DECKS.map(d=>'<button class="menuTile" data-deck-training="'+d.id+'"><b>'+d.name+'</b><small>'+STANDARD_DECK_MISSIONS[d.id].filter(m=>solved.has(key(d.id,m))).length+' / 3 Missionen</small></button>').join('')+'</div>';
    root.querySelectorAll('[data-deck-training]').forEach(b=>b.onclick=()=>{selected=b.dataset.deckTraining;render();});
    return;
   }
   const missions=STANDARD_DECK_MISSIONS[selected];
   root.innerHTML='<button data-deck-training-back>← Alle Decks</button><h2>'+STANDARD_TCG_DECKS.find(d=>d.id===selected).name+'</h2><p role="status"></p><div class="menuGrid">'+missions.map((m,i)=>'<button class="menuTile" data-deck-mission="'+i+'"><b>'+(i+1)+'. '+m.title+'</b><small>'+ (solved.has(key(selected,m))?'✓ Abgeschlossen · erneut üben':'Mission starten')+'</small></button>').join('')+'</div>';
   root.querySelector('[role=status]').textContent=message;
   root.querySelector('[data-deck-training-back]').onclick=()=>{selected=null;render();};
   root.querySelectorAll('[data-deck-mission]').forEach(b=>b.onclick=async()=>{
    const deck=selected,m=missions[Number(b.dataset.deckMission)];
    root.querySelectorAll('[data-deck-mission]').forEach(x=>x.disabled=true);
    try{
     await onPractice(m.create(success=>{
      if(success){solved.add(key(deck,m));save([...solved]);}
      selected=deck;render(success?'Mission geschafft!':'Versuche die Mission erneut.');
     }),()=>{selected=deck;render();});
    }catch(error){render(error.message);}
   });
  }
  render();
 }).catch(error=>{if(root.isConnected)root.textContent=error.message;});
}
