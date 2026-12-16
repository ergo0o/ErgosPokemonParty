const fighting='HS/120';
export function auraJabMission(onFinish){
 return {
  decks:['mega-lucario','dragapult-hammers'],
  hint:'Mission: Setze Aura-Hieb ein und lege alle drei Basis-Kampf-Energien aus deinem Ablagestapel an Riolu an.',
  scenario:{turn:2,players:[
   {active:{stack:['MEG/76','MEG/77'],energy:[fighting]},bench:[{stack:['MEG/76']}],hand:[],discard:[fighting,fighting,fighting],deck:[fighting,fighting],prizes:[fighting,fighting,fighting,fighting,fighting,fighting]},
   {active:{stack:['ASC/158','ASC/159','ASC/160']},bench:[],hand:[],discard:[],deck:['ASC/158','ASC/158'],prizes:['ASC/158','ASC/158','ASC/158','ASC/158','ASC/158','ASC/158']}
  ]},
  goal:state=>state.players[1].active?.damage===130 && state.players[0].bench[0]?.energy.filter(id=>id===fighting).length===3 && state.players[0].discard.filter(id=>id===fighting).length===0,
  onFinish
 };
}

export function phantomDiveMission(onFinish){
 return {
  decks:['dragapult-hammers','mega-lucario'],
  hint:'Mission: Setze Phantomsturzflug ein. Lege vier Schadensmarken auf das erste Riolu und zwei auf das zweite Riolu.',
  scenario:{turn:2,players:[
   {active:{stack:['ASC/158','ASC/159','ASC/160'],energy:['HS/116','HS/119']},bench:[],hand:[],discard:[],deck:['HS/116','HS/119'],prizes:Array(6).fill('HS/116')},
   {active:{stack:['MEG/76','MEG/77']},bench:[{stack:['MEG/76']},{stack:['MEG/76']}],hand:[],discard:[],deck:[fighting,fighting],prizes:Array(6).fill(fighting)}
  ]},
  goal:state=>state.players[1].active?.damage===200 && state.players[1].bench[0]?.damage===40 && state.players[1].bench[1]?.damage===20,
  onFinish
 };
}
export function megaPrizeMission(onFinish){
 return {
  decks:['dragapult-hammers','mega-lucario'],
  hint:'Mission: Besiege das angeschlagene Mega-Lucario-ex mit Flinker Kopfnuss und nimm deine drei letzten Preiskarten.',
  scenario:{turn:2,players:[
   {active:{stack:['ASC/158','ASC/159','ASC/160'],energy:['HS/116']},bench:[],hand:[],discard:[],deck:['HS/116','HS/119'],prizes:Array(3).fill('HS/116')},
   {active:{stack:['MEG/76','MEG/77'],damage:280},bench:[{stack:['MEG/76']}],hand:[],discard:[],deck:[fighting,fighting],prizes:Array(6).fill(fighting)}
  ]},
  goal:state=>state.result?.winner===0 && state.players[0].prizes.length===0 && state.players[1].discard.includes('MEG/77'),
  onFinish
 };
}
export function ignitionMission(onFinish){
 return {
  decks:['mega-excadrill','mega-lucario'],
  hint:'Mission: Lege Zünd-Energie an Metang an. Nutze seine Attacke Strahl. Beobachte, wie die Spezial-Energie am Zugende abgelegt wird.',
  scenario:{turn:2,players:[
   {active:{stack:['TEF/113','TEF/114'],energy:['MEE/16']},bench:[{stack:['TEF/113']}],hand:['WHT/86'],discard:[],deck:['MEE/16','MEE/16'],prizes:Array(6).fill('MEE/16')},
   {active:{stack:['MEG/76','MEG/77']},bench:[],hand:[],discard:[],deck:[fighting,fighting],prizes:Array(6).fill(fighting)}
  ]},
  goal:state=>state.players[1].active?.damage===60 && state.players[0].discard.includes('WHT/86') && !state.players[0].active.energy.includes('WHT/86'),
  onFinish
 };
}
export function conditionMission(onFinish){
 return {
  decks:['mega-lucario','dragapult-hammers'],
  hint:'Mission: Dein Mega-Lucario-ex ist paralysiert und vergiftet. Spiele Tausch, hole Riolu nach vorne und setze Beschleunigter Stich ein.',
  scenario:{turn:2,players:[
   {active:{stack:['MEG/76','MEG/77'],energy:[fighting,fighting],conditions:['paralyzed','poison']},bench:[{stack:['MEG/76'],energy:[fighting]}],hand:['MEG/130'],discard:[],deck:[fighting,fighting],prizes:Array(6).fill(fighting)},
   {active:{stack:['ASC/158','ASC/159','ASC/160']},bench:[],hand:[],discard:[],deck:['HS/116','HS/119'],prizes:Array(6).fill('HS/116')}
  ]},
  goal:state=>{const [p,q]=state.players;return p.active?.stack.at(-1)==='MEG/76'&&p.bench[0]?.stack.at(-1)==='MEG/77'&&!p.bench[0].paralyzed&&!p.bench[0].poison&&p.discard.includes('MEG/130')&&q.active?.damage===30;},
  onFinish
 };
}
export function stadiumMission(onFinish){
 return {
  decks:['dragapult-hammers','basic-box'],
  hint:'Mission: Spiele den Störturm, um den gegnerischen Luftballon zu deaktivieren. Greife danach mit Flinker Kopfnuss an.',
  scenario:{turn:2,players:[
   {active:{stack:['ASC/158','ASC/159','ASC/160'],energy:['HS/116']},bench:[],hand:['TWM/153'],discard:[],deck:['HS/116','HS/119'],prizes:Array(6).fill('HS/116')},
   {active:{stack:['MEG/104'],tool:'ASC/181',energy:[fighting]},bench:[{stack:['MEG/104']}],hand:[],discard:[],deck:[fighting,fighting],prizes:Array(6).fill(fighting)}
  ]},
  goal:state=>state.stadium?.id==='TWM/153'&&state.players[1].active?.tool==='ASC/181'&&state.players[1].active?.damage===70,
  onFinish
 };
}
export function trainerExamMission(onFinish){
 return {
  decks:['dragapult-hammers','mega-lucario'],
  hint:'Trainerprüfung: Gewinne in diesem Zug. Prüfe deine Handkarten, dein aktives Pokémon und die verbleibenden KP des Gegners.',
  scenario:{turn:4,players:[
   {active:{stack:['ASC/158'],conditions:['paralyzed','poison']},bench:[{stack:['ASC/158','ASC/159','ASC/160'],energy:['HS/116']}],hand:['MEG/130','HS/119'],discard:[],deck:['HS/116','HS/119'],prizes:Array(4).fill('HS/116')},
   {active:{stack:['MEG/76','MEG/77'],damage:150},bench:[{stack:['MEG/76'],damage:30},{stack:['MEG/76']}],hand:[],discard:[],deck:[fighting,fighting],prizes:Array(6).fill(fighting)}
  ]},
  goal:state=>state.result?.winner===0&&state.players[0].prizes.length===0&&state.players[1].discard.includes('MEG/77'),
  onFinish
 };
}
export const STANDARD_PRACTICAL_MISSIONS={optional:auraJabMission,counters:phantomDiveMission,rulebox:megaPrizeMission,energy:ignitionMission,conditions:conditionMission,interaction:stadiumMission,exam:trainerExamMission};

const deckLesson=(deck,hint,own,goal,onFinish)=>({
 decks:[deck,deck==='dragapult-hammers'?'mega-lucario':'dragapult-hammers'],hint,
 scenario:{turn:4,players:[{bench:[],hand:[],discard:[],deck:Array(8).fill('MEG/119'),prizes:Array(6).fill('MEG/119'),...own},{active:{stack:['ASC/158','ASC/159','ASC/160']},bench:[],hand:[],discard:[],deck:Array(8).fill('MEE/5'),prizes:Array(6).fill('MEE/5')}]},
 goal,onFinish
});
export const STANDARD_DECK_MISSIONS={
 'dragapult-hammers':[
 {id:'evolve',title:'Phandra vorbereiten',create:done=>deckLesson('dragapult-hammers','Entwickle Grolldra zu Phandra.',{active:{stack:['ASC/158']},hand:['ASC/159']},s=>s.players[0].active.stack.at(-1)==='ASC/159',done)}],
 'alakazam-clefairy':[
 {id:'evolve',title:'Simsala und Psycho-Ziehen',create:done=>deckLesson('alakazam-clefairy','Entwickle Kadabra zu Simsala und ziehe drei Karten.',{active:{stack:['MEG/54','MEG/55']},hand:['MEG/56']},s=>s.players[0].active.stack.at(-1)==='MEG/56'&&s.players[0].hand.length>=3,done)}],
 'basic-box':[
 {id:'draw',title:'Mega-Kangamas Besorgung',create:done=>deckLesson('basic-box','Nutze Besorgung machen, um zwei Karten zu ziehen.',{active:{stack:['MEG/104']}},s=>s.players[0].hand.length>=2,done)}],
 'slowking':[
 {id:'evolve',title:'Laschoking vorbereiten',create:done=>deckLesson('slowking','Entwickle Flegmon zu Laschoking.',{active:{stack:['SCR/57']},hand:['SCR/58']},s=>s.players[0].active.stack.at(-1)==='SCR/58',done)}],
 'mega-excadrill':[
 {id:'metal',title:'Metallmacher',create:done=>deckLesson('mega-excadrill','Nutze Metallmacher und lege eine Metall-Energie an Rotomurf auf der Bank.',{active:{stack:['TEF/113','TEF/114']},bench:[{stack:['PBL/46']}],deck:['MEG/114','MEE/16','MEG/114','MEG/114','MEG/114','MEE/16']},s=>s.players[0].bench[0]?.energy.includes('MEE/16'),done)}],
 'ns-zoroark':[
 {id:'draw',title:'Ersetzen',create:done=>deckLesson('ns-zoroark','Nutze Ersetzen. Lege eine Karte ab und ziehe zwei neue.',{active:{stack:['JTG/97','JTG/98']},hand:['MEE/15']},s=>s.players[0].discard.includes('MEE/15')&&s.players[0].hand.length===3,done)}],
 'hydrapple':[
 {id:'dance',title:'Türkisgrüner Tanz',create:done=>deckLesson('hydrapple','Nutze Ogerpons Fähigkeit, um eine Pflanzen-Energie anzulegen und eine Karte zu ziehen.',{active:{stack:['TWM/25']},hand:['MEE/9']},s=>s.players[0].active.energy.includes('MEE/9')&&s.players[0].hand.length===2&&s.players[0].deck.length===6,done)}],
 'mega-lucario':[
 {id:'lunar',title:'Sonnfel und Lunastein',create:done=>deckLesson('mega-lucario','Nutze Lunarphase. Lege eine Kampf-Energie ab und ziehe drei Karten.',{active:{stack:['MEG/75']},bench:[{stack:['MEG/74']}],hand:['MEE/14']},s=>s.players[0].discard.includes('MEE/14')&&s.players[0].hand.length===4,done)}]
};

const addDeckMission=(deck,id,title,hint,own,goal,foe)=>STANDARD_DECK_MISSIONS[deck].push({id,title,create:done=>{
 const mission=deckLesson(deck,hint,own,goal,done);
 if(foe)Object.assign(mission.scenario.players[1],foe);
 return mission;
}});
STANDARD_DECK_MISSIONS['dragapult-hammers'].push({id:'spread',title:'Phantomsturzflug planen',create:phantomDiveMission});
addDeckMission('alakazam-clefairy','hand','Mächtige Hand','Greife mit Mächtige Hand an. Deine sechs Handkarten ergeben zwölf Schadensmarken, unabhängig von Schwäche.',{active:{stack:['MEG/54','MEG/55','MEG/56'],energy:['MEE/13']},hand:Array(5).fill('MEG/114')},s=>s.players[1].active?.damage===120);
addDeckMission('basic-box','lock','Rückzug verhindern','Setze Schluchzer mit Brunnenmaske-Ogerpon-ex ein, um das gegnerische Pokémon am Rückzug zu hindern.',{active:{stack:['TWM/64'],energy:['MEE/12']}},s=>s.players[1].active?.damage===20,{active:{stack:['MEG/104']},bench:[{stack:['ASC/158']}]});
addDeckMission('slowking','copy','Inspirationssuche','Spiele Akademie bei Nacht. Lege Metagross oben auf dein Deck und kopiere mit Inspirationssuche seine Attacke Zurückprallen.',{active:{stack:['SCR/57','SCR/58'],energy:['MEE/13','MEE/13']},hand:['SFA/54','CRI/61']},s=>s.players[0].discard.includes('CRI/61')&&s.players[1].active?.damage===60);
addDeckMission('mega-excadrill','drill','Maximalbohrer','Lege die fünfte Metall-Energie an Mega-Stalobor-ex an und greife mit Maximalbohrer an.',{active:{stack:['PBL/46','PBL/65'],energy:Array(4).fill('MEE/16')},hand:['MEE/16']},s=>s.players[0].active.energy.length===5&&s.players[1].discard.includes('MEG/104'),{active:{stack:['MEG/104']},bench:[{stack:['ASC/158']}]});
addDeckMission('ns-zoroark','copy','Nachtjoker','Kopiere mit Nachtjoker die Attacke Wütender Donner von Ns Zekrom auf deiner Bank.',{active:{stack:['JTG/97','JTG/98'],energy:['MEE/15','MEE/15']},bench:[{stack:['ASC/155']}]},s=>s.players[1].active?.damage===250);
addDeckMission('hydrapple','heal','Reifende Aufladung','Nutze Hydrapfels Fähigkeit, um eine Pflanzen-Energie an das verletzte Ogerpon anzulegen und es um 30 Schaden zu heilen.',{active:{stack:['TWM/17','TWM/18','SCR/14']},bench:[{stack:['TWM/25'],damage:60}],hand:['MEE/9']},s=>s.players[0].bench[0]?.damage===30&&s.players[0].bench[0]?.energy.includes('MEE/9'));
STANDARD_DECK_MISSIONS['mega-lucario'].push({id:'aura',title:'Aura-Hieb und Ersatzangreifer',create:auraJabMission});

const win=s=>s.result?.winner===0&&s.players[0].prizes.length===0;
STANDARD_DECK_MISSIONS['dragapult-hammers'].push({id:'exam',title:'Trainerprüfung: vier Preise',create:trainerExamMission});
addDeckMission('alakazam-clefairy','exam','Trainerprüfung: die richtige Hand','Gewinne in diesem Zug. Nutze deine Entwicklung und die zusätzlichen Handkarten.',{active:{stack:['MEG/54','MEG/55'],energy:['MEE/13']},hand:['MEG/56','MEG/114','MEG/114','MEG/114'],prizes:['MEE/13','MEE/13']},win,{active:{stack:['ASC/158','ASC/159','ASC/160'],damage:210},bench:[{stack:['ASC/158']}]});
addDeckMission('basic-box','exam','Trainerprüfung: den richtigen Gegner wählen','Gewinne in diesem Zug. Prüfe die gegnerische Bank und deine Hand.',{active:{stack:['SSP/76'],energy:['MEE/13','MEE/13','MEE/9']},hand:['MEG/114'],prizes:['MEE/13','MEE/13']},win,{active:{stack:['MEG/104']},bench:[{stack:['POR/62']}]});
addDeckMission('slowking','exam','Trainerprüfung: die passende Vorlage','Gewinne in diesem Zug. Bereite die Deckoberseite für Inspirationssuche vor.',{active:{stack:['SCR/57','SCR/58'],energy:['MEE/13','MEE/13']},hand:['SFA/54','CRI/61'],prizes:['MEE/13','MEE/13']},win,{active:{stack:['ASC/158','ASC/159','ASC/160'],damage:270},bench:[{stack:['ASC/158']}]});
addDeckMission('mega-excadrill','exam','Trainerprüfung: die Schadensgrenze','Gewinne in diesem Zug. Berechne den Schaden und prüfe deine Energie.',{active:{stack:['PBL/46','PBL/65'],energy:Array(4).fill('MEE/16')},hand:['MEE/16'],prizes:Array(3).fill('MEE/16')},win,{active:{stack:['MEG/104']},bench:[{stack:['ASC/158']}]});
addDeckMission('ns-zoroark','exam','Trainerprüfung: Nachtjoker','Gewinne in diesem Zug. Wähle die passende Attacke deines Bank-Pokémon.',{active:{stack:['JTG/97','JTG/98'],energy:['MEE/15','MEE/15']},bench:[{stack:['ASC/155']}],prizes:['MEE/15','MEE/15']},win,{active:{stack:['ASC/158','ASC/159','ASC/160'],damage:70},bench:[{stack:['ASC/158']}]});
addDeckMission('hydrapple','exam','Trainerprüfung: Wildes Wachstum','Gewinne in diesem Zug. Nutze die Energien auf deinem Feld und die Fähigkeit von Meganie.',{active:{stack:['TWM/17','TWM/18','SCR/14'],energy:['MEE/9']},bench:[{stack:['ASC/8','MEG/9','MEG/10'],energy:['MEE/9']},{stack:['TWM/25'],energy:['MEE/9']}],hand:['MEE/9'],prizes:['MEE/9','MEE/9']},win,{active:{stack:['POR/62']},bench:[{stack:['ASC/158']}]});
addDeckMission('mega-lucario','exam','Trainerprüfung: Mega-Mut','Gewinne in diesem Zug. Berechne den fehlenden Schaden und prüfe deine Trainerkarte.',{active:{stack:['MEG/76','MEG/77'],energy:['MEE/14','MEE/14']},hand:['MEG/124'],prizes:Array(3).fill('MEE/14')},win,{active:{stack:['MEG/104']},bench:[{stack:['ASC/158']}]});
