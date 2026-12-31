// Local training coach: advisory only. Never dispatches actions or uses a live
// hidden card identity / draw order to decide which action to recommend.
import { chooseMiniTcgAction, nextTurnDragapult, standardPublicThreat } from './mini-tcg-opponent.js';
import { MINI_DECKS } from './mini-tcg-catalog.js';
import { STANDARD_TCG_DECKS } from './standard-tcg-decks.js';
import { HISTORICAL_TRAINING_DECKS } from './historical-training.js';
import { STANDARD_GUIDES, STANDARD_CARD_ROLES } from './standard-tcg-library.js';
import { HISTORICAL_GUIDES } from './historical-deck-library.js';
import { displayCards as cards, displayCardOf as cardOf, displayActionAttack, displayDeckName } from './card-display-de.js';
import { field, missingEnergy, remainingHp, hideSneakCount } from './mini-tcg-match.js';

const decks = Object.fromEntries([...MINI_DECKS,...STANDARD_TCG_DECKS,...HISTORICAL_TRAINING_DECKS].map(d=>[d.id,d]));
const guides = {...STANDARD_GUIDES,...HISTORICAL_GUIDES};
const name = id => cards[id]?.name ?? 'Karte';
const top = u => u?.stack?.at(-1);
const deckName = id => displayDeckName(decks[id]) ?? 'gegnerisches Deck';
const shown = (state,p,fieldVisible=true) => [
  ...(p.discard??[]),...(p.lostZone??[]),
  ...(fieldVisible?field(p).flatMap(u=>[...u.stack,...u.energy,...(u.tool?[u.tool]:[])]):[]),
  ...(state.stadium?.owner===p.index?[state.stadium.id]:[])
];
function shuffled(ids,seed) {
  const copy=ids.slice();let n=seed>>>0;
  for(let i=copy.length-1;i>0;i--){
    n=(Math.imul(n,1664525)+1013904223)>>>0;
    const j=n%(i+1);[copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}
function remainingList(list, visible) {
  const left={...list};
  for(const id of visible)if(left[id]>0)left[id]--;
  return Object.entries(left).flatMap(([id,n])=>Array(n).fill(id));
}
function estimatedZones(state,p,decision,seed) {
  const own=p.index===0, fieldVisible=own||state.turn>0;
  const list=decks[p.deckId]?.cards??{};
  const n=p.deck.length, h=p.hand.length, prizes=p.prizes.length;
  // The player may inspect a full deck search, but never an unrevealed prize
  // or the hidden arrangement of either deck. Known top/bottom are earned by
  // actual effects in the game; only our own knowledge is available.
  const knownTop=own?(p.knownTop??[]).slice(0,n):[];
  const knownBottom=own?(p.knownBottom??[]).slice(-Math.max(0,n-knownTop.length)): [];
  if(knownTop.length===n)knownBottom.length=0;
  const fullSearch=own&&decision?.view?.kind==='grid'&&decision.view.zone==='deck'&&decision.view.cards.length===n;
  const visible=[...shown(state,p,fieldVisible),...(own?p.hand:[]),...knownTop,...knownBottom];
  const pool=shuffled(remainingList(list,visible),seed+97*p.index);
  const filler=Object.keys(list).find(id=>cards[id]?.kind==='Basic Energy')??Object.keys(list)[0]??'HS/116';
  const fill=(size)=>Array.from({length:size},()=>pool.shift()??filler);
  const hand=own?p.hand.slice():fill(h);
  const deck=fullSearch?decision.view.cards.slice().sort():[...knownTop,...fill(n-knownTop.length-knownBottom.length),...knownBottom];
  return {...p,active:fieldVisible?p.active:null,bench:fieldVisible?p.bench:p.bench.map(()=>null),
    hand,deck,prizes:Array(prizes).fill(null),knownTop,knownBottom};
}

// Preserve identity of legal targets and board units by cloning the public
// projection and decision together. No mutation, engine RNG or game advance.
export function coachProjection(state,decision,seed=421) {
  const projected={...state,players:state.players.map(p=>estimatedZones(state,p,decision,seed)),
    motion:null,random:undefined};
  const copy=structuredClone({state:projected,decision});
  return copy;
}
function location(state,u) {
  if(!u)return '';
  const p=state.players[u.owner];
  if(!p)return '';
  const slot=p.bench.findIndex(v=>v?.id===u.id);
  return p.active?.id===u.id?' (Aktiv)':slot>=0?' (Bank '+(slot+1)+')':'';
}
function unitName(state,u) { return name(top(u))+location(state,u); }
function titleFor(state,d,a) {
  const id=a.card, card=name(id), target=a.target&&unitName(state,a.target);
  if(a.kind==='pass')return d.prompt==='openingBench'?'Aufstellung bestätigen':'Auswahl abschliessen';
  if(a.kind==='end')return 'Zug beenden';
  if(['attack','attackChoice'].includes(a.kind))return '«'+(displayActionAttack(a)??'Attacke')+'»'+(a.copyCard?' von '+name(a.copyCard):'')+' '+(a.kind==='attack'?'einsetzen':'wählen');
  if(a.kind==='ability')return '«'+(cards[id]?.ability??card)+'» von '+target+' einsetzen';
  if(a.kind==='bench'||d.prompt==='openingBench'&&a.kind==='card')return card+' auf Bankplatz '+(Number(a.slot)+1)+' legen';
  if(a.kind==='attach'||a.kind==='tool')return card+' an '+target+' anlegen';
  if(a.kind==='evolve')return target+' zu '+card+' entwickeln';
  if(a.kind==='retreat')return 'Zu '+target+' zurückziehen';
  if(a.kind==='play'||a.kind==='stadium')return card+' spielen';
  if(a.kind==='useStadium')return card+' einsetzen';
  if(a.kind==='draw')return a.number===0?'Keine Zusatzkarten ziehen':a.number+' Karte'+(a.number===1?'':'n')+' ziehen';
  if(a.kind==='confirm')return a.mode==='gust'?'Gegnerisches Pokémon einwechseln':a.mode==='draw'?'Karten abwerfen und ziehen':'Effekt einsetzen';
  if(a.kind==='destination')return a.destination==='field'?'Energie anlegen':'Auf die Hand nehmen';
  if(a.kind==='count'||Number.isInteger(a.count))return String(a.count??a.number)+' auswählen';
  if(a.attack)return '«'+(displayActionAttack(a)??a.attack.name)+'» wählen';
  if(target&&id)return card+' bei '+target+' wählen';
  if(target)return target+' wählen';
  if(id)return (d.prompt==='discard'?'Abwerfen: ':d.prompt==='starter'?'Aktiv aufstellen: ':'Wählen: ')+card;
  if(Number.isInteger(a.number))return String(a.number)+' auswählen';
  return 'Diese Option wählen';
}
const abilityReasons={
 'TWM/25':'Lege Pflanzen-Energie an Ogerpon an und ziehe eine Karte. So baust du Energie und Hand gleichzeitig auf.',
 'MEG/74':'Lunastein legt eine Kampf-Energie ab und zieht drei Karten, wenn Sonnfel im Spiel ist. Die Ablage hilft später Aura-Hieb.',
 'TWM/129':'Phandra liefert eine weitere Handkarte für den Aufbau von Katapuldra und seinen nächsten Angriff.',
 'ASC/159':'Phandra liefert eine weitere Handkarte für den Aufbau von Katapuldra und seinen nächsten Angriff.',
 'TEF/129':'Dummimisel zieht Karten und mischt sich zurück ins Deck. Dadurch wird ein Bankplatz frei.',
 'JTG/24':'Lohgock bringt Energie aus der Ablage zurück ins Spiel. Damit kann ein weiterer Angreifer vorbereitet werden.',
 'JTG/98':'Zoroark tauscht eine Handkarte gegen neuen Nachschub; halte die passenden kopierbaren Angriffe bereit.',
 'SCR/14':'Hydrapfel beschleunigt Pflanzen-Energie und unterstützt die Heilung; mehr Energie stärkt den Angriff.',
 'MEG/104':'Mega-Kangama zieht Karten, solange es aktiv ist. Ziehe vor dem Wechsel, wenn du Nachschub brauchst.',
 'OBF/164':'Tauboss sucht die Karte, die deinem Zug noch fehlt. Nutze die Suche für eine konkrete Kombination.',
 'SIT/156':'Der Wald-Siegelstein sucht einmal pro Partie nach einer beliebigen Karte. Wähle gezielt eine wichtige fehlende Karte.',
 'BRS/123':'Sternengeburt sucht bis zu zwei beliebige Karten; sichere die aktuelle Kombination und den nächsten Angreifer.',
 'SIT/139':'Beschwörender Stern kann Aeropteryx ins Spiel bringen, um Spezial-Energien zu beschleunigen.',
 'LOR/79':'Die Fähigkeit füllt die Lost Zone und gibt dir eine neue Handkarte. Plane die Schwellen für Illusionsportal und Zobiris.',
 'PAL/60':'Espinodon kann Wasser-Energie aus der Hand versorgen; lade gezielt den nächsten Angreifer.',
 'SVI/86':'Guardevoir versorgt Psycho-Pokémon aus der Ablage. Beachte die dabei entstehenden Schadensmarken.',
 'SVI/81':'Tandem-Einheit bringt Elektro-Basis-Pokémon auf die Bank und baut den nächsten Angreifer auf.',
 'EVS/103':'Phantomtransformation tauscht Zoroark gegen eine passende Entwicklung aus der Ablage. Prüfe die benötigte Energie danach.'
};
const trainerReasons={
 "Boss's Orders":'Hole ein wichtiges gegnerisches Bank-Pokémon nach vorne, um einen K. o. oder eine günstige Position vorzubereiten.',
 'Counter Catcher':'Hole ein passendes Bankziel nach vorne und spare deinen Unterstützer für eine weitere Aktion.',
 'Judge':'Störe die gegnerische Hand und organisiere deinen eigenen Nachschub. Die neuen Handkarten sind noch unbekannt.',
 "Lillie's Determination":'Fülle deine Hand auf, um weitere Entwicklungen, Energien und Trainerkarten zu finden.',
 "Professor's Research":'Tausche die aktuelle Hand gegen neue Karten, wenn der Nachschub den Abwurf rechtfertigt.',
 'Rare Candy':'Überspringe eine Entwicklungsstufe, um schneller eine starke Fähigkeit oder Attacke zu nutzen.',
 'Ultra Ball':'Suche das Pokémon, das für deinen Spielaufbau fehlt. Wähle die Abwurfkosten sorgfältig.',
 'Buddy-Buddy Poffin':'Baue früh passende kleine Basis-Pokémon und eine Ersatzlinie auf.',
 'Poké Pad':'Suche ein passendes Pokémon ohne Regelbox für Aufbau oder Unterstützung.',
 'Fighting Gong':'Finde gezielt ein Kampf-Basis-Pokémon oder Kampf-Energie für den nächsten Angriff.',
 'Crispin':'Beschaffe verschiedene Energietypen und nutze die zusätzliche Anlegemöglichkeit für den nächsten Angriff.',
 'Switch':'Wechsle in einen günstigeren Angreifer, ohne die normalen Rückzugskosten zu bezahlen.',
 'Night Stretcher':'Hole eine wichtige Karte aus der Ablage zurück, statt sie durch Zufall neu ziehen zu müssen.',
 'Unfair Stamp':'Verkleinere die gegnerische Hand und verbessere deine eigene, solange der Effekt verfügbar ist.',
 'Premium Power Pro':'Erhöhe den Schaden deines Kampf-Pokémon für eine bessere K.-o.-Grenze in diesem Zug.'
};
function minGap(state,u) {
  const attacks=cardOf(u)?.attacks??[];
  return attacks.length?Math.min(...attacks.map(a=>missingEnergy(u,a.cost,state))):null;
}
function reasonFor(state,d,a) {
  const p=state.players[0],q=state.players[1],id=a.card,u=a.target,role=STANDARD_CARD_ROLES[p.deckId]?.[id];
  if(p.deckId==='ghost-arsenal'){
    const ghost=['PBL/5','PBL/6','PBL/33','PBL/34'].includes(id),n=hideSneakCount(p);
    const moruda=field(p).some(v=>top(v)==='PBL/39')||p.hand.includes('PBL/39');
    if(a.kind==='play'&&id==='POR/81'&&p.hand.includes('PBL/78')&&moruda&&!state.supporter&&(n<4||p.hand.length<=4))return 'Suche zuerst ein entbehrliches Versteckspiel-Pokémon. Wirf es danach mit Gwynn ab: Du ziehst neue Karten und bereitest die Angriffsschwellen vor.';
    if(d.prompt==='searchHand'&&d.source==='POR/81'&&ghost&&p.hand.includes('PBL/78')&&moruda)return 'Dieses Versteckspiel-Pokémon kann Gwynn als Abwurf dienen. Behalte wichtige Entwicklungs-Pokémon, wenn du sie für einen Angriff brauchst.';
    if(a.kind==='play'&&id==='PBL/78')return 'Wirf ein oder zwei Pokémon ohne Regelbox ab. Pro abgeworfenem Pokémon ziehst du drei Karten. Entbehrliche Versteckspiel-Pokémon bereiten zusätzlich Moruda, Fatalitcha und Kryppuk vor.';
    if(d.prompt==='discard'&&ghost){
      const goal=[4,6,13].find(v=>v>n);
      return 'Nach diesem Abwurf liegen '+(n+1)+' Versteckspiel-Pokémon im Ablagestapel. '+(goal?'Die nächste Angriffsschwelle liegt bei '+goal+'.':'Alle drei Angriffsschwellen sind bereits erreicht.')+' Bewahre einen Ersatzangreifer und genügend Energie auf.';
    }
    if(a.kind==='attack'&&id==='PBL/39')return 'Mit '+n+' Versteckspiel-Pokémon im Ablagestapel macht Moruda '+(n>=4?'170':'30')+' Grundschaden vor Schwäche, Resistenz und anderen Effekten. Plane den nächsten Angreifer für den Preiskartentausch.';
  }
  if(a.kind==='end')return 'Der Coach sieht momentan keinen besseren legalen Zug. Behalte Ressourcen für den nächsten Zug; du musst nicht alle Karten ausspielen.';
  if(a.kind==='pass')return 'Die weitere Auswahl ist freiwillig. Spare Ressourcen oder Bankplätze, wenn du sie später besser gebrauchen kannst.';
  if(a.kind==='ability')return abilityReasons[id]??role??'Nutze die verfügbare Fähigkeit vor dem Angriff, um deinen Spielplan weiter aufzubauen.';
  if(a.kind==='attach'&&u) {
    const before=minGap(state,u),after=minGap(state,{...u,energy:[...u.energy,id]});
    if(before>0&&after===0)return 'Diese Energie deckt die Kosten mindestens einer Attacke von '+name(top(u))+'. '+(u===p.active?'Damit wird ein Angriff vorbereitet.':'So steht ein weiterer Angreifer bereit.');
    if(before!=null&&after<before)return 'Damit fehlt '+name(top(u))+' weniger Energie für eine Attacke. '+(u===p.active?'Baue den aktiven Angreifer auf.':'Bereite den nächsten Angreifer auf der Bank vor.');
    return (role??'Plane die Energie für die Entwicklung oder einen späteren Angriff ein.')+' Das normale Anlegen aus der Hand ist nur einmal pro Zug möglich.';
  }
  if(a.kind==='attack') {
    const hp=q.active?remainingHp(state,q.active):null;
    const prizes=q.active?(state.format==='standard'?cardOf(q.active)?.prizeValue??1:1):0;
    const prefix=q.active?'Das gegnerische '+name(top(q.active))+' hat noch '+hp+' KP. '+(prizes>=p.prizes.length?'Ein K. o. könnte für den Sieg reichen. ':'Ein K. o. bringt normalerweise '+prizes+' Preis'+(prizes===1?'':'e')+'. '):'';
    const attackText={
      'ASC/16:0':'Die Item-Sperre kann dem Gegner einen Aufbauzug erschweren.',
      'TWM/130:1':'Verteile die zusätzlichen Schadensmarken so, dass später mehrere Preise möglich sind.',
      'ASC/160:1':'Verteile die zusätzlichen Schadensmarken so, dass später mehrere Preise möglich sind.',
      'MEG/77:0':'Aura-Hieb bereitet durch Energien aus der Ablage einen nächsten Angreifer vor.',
      'MEG/77:1':'Nutze die hohe Schadensgrenze; plane danach den Wechsel wegen der Angriffssperre.',
      'DRI/12:0':'Castellith kann auch gegen manche geschützten Ziele angreifen.',
      'JTG/24:0':'Lohgock nutzt Feuer-Schaden; plane seinen Wechsel für den nächsten Zug ein.',
      'PR-SV/149:0':'Nutze Gift und die Rückzugssperre, wenn das Ziel nicht leicht ausweichen kann.',
      'LOR/131:1':'Die VSTAR-Power kann ein grosses Ziel direkt ausschalten, sofern der Effekt nicht verhindert wird.'
    }[id+':'+a.attackIndex];
    return prefix+(attackText??role??'Nutze den vorbereiteten Angreifer, um Druck aufzubauen und deinen Preisplan voranzubringen.')+' Der Angriff beendet normalerweise den Zug.';
  }
  if(a.kind==='play')return trainerReasons[cards[id]?.rule]??role??'Spiele diese Karte, um den aktuellen Aufbau oder die nächste Aktion zu unterstützen.';
  if(a.kind==='bench'||d.prompt==='openingBench'||d.prompt==='searchBench')return role??'Stelle eine zusätzliche Entwicklungs- oder Angriffslinie bereit. Behalte Bankplätze für wichtige Pokémon frei.';
  if(a.kind==='evolve'||['rareCandy','rareCandyTarget','searchEvolution'].includes(d.prompt))return role??'Entwickle gezielt die Linie, die deine nächste Attacke oder Fähigkeit ermöglicht.';
  if(a.kind==='retreat'||['promote','switch','forcedSwitch'].includes(d.prompt))return 'Wechsle in eine günstigere aktive Position. Berücksichtige Energien, Angriffskosten und wie viele Preise das Pokémon abgibt.';
  if(a.kind==='tool'||a.kind==='stadium'||a.kind==='useStadium')return role??'Nutze den Effekt, um deine nächsten Aktionen zu unterstützen oder den gegnerischen Spielplan zu erschweren.';
  if(d.prompt==='gust'||d.prompt==='snipe'||d.prompt==='spreadCounter'||d.prompt==='returnBench')return 'Dieses sichtbare Ziel ist strategisch interessant: wichtige Unterstützung, möglicher K. o. oder günstiger Preiskartentausch.';
  if(d.prompt==='accelerate'||d.prompt==='energySwitchTo'||d.prompt==='searchEnergyAttach'||d.prompt==='attachEnergy'||d.prompt==='recoverEnergy')return role??'Wähle die Energie oder den Angreifer, der die nächste sinnvolle Attacke vorbereitet.';
  if(d.prompt==='discard'||d.prompt==='discardAttached'||d.prompt==='bottom'||d.prompt==='lostZoneHand')return 'Diese Karte wird im Moment voraussichtlich weniger gebraucht. Prüfe, welche Energien und Schlüsselressourcen du später noch benötigen wirst.';
  if(d.prompt==='recover'||d.prompt==='recycle'||d.prompt==='searchHand'||d.prompt==='recon'||d.prompt==='searchTop'||d.prompt==='topDeck')return role??'Hole oder suche die Karte, die deinen Spielplan in dieser Situation am besten ergänzt.';
  if(d.prompt==='heal'&&u)return name(top(u))+' hat '+u.damage+' Schaden. Heilung kann einen künftigen K. o. verhindern.';
  if(d.prompt==='starter')return role??'Dieses Basis-Pokémon ist ein sinnvoller Start für den Aufbau. Plane schon jetzt die erste Energie und deine Bank.';
  if(a.kind==='draw')return 'Nutze die erlaubten Zusatzkarten für einen stabileren Start, solange genügend Karten im Deck bleiben.';
  if(a.kind==='confirm')return 'Nutze den angebotenen Effekt, um deine aktuelle Position zu verbessern.';
  return role??'Diese Auswahl unterstützt nach Einschätzung der Profi-KI den aktuellen Spielplan.';
}
function tacticalAlert(state) {
  const [p,q]=state.players;
  if(p.deck.length<=3)return 'Deckrest: nur '+p.deck.length+' Karten. Spare Zieheffekte, wenn du sonst beim nächsten Zug nicht mehr ziehen kannst.';
  if(!state.turn||!q.active||!p.active)return '';
  if(top(q.active)==='DRI/12'&&cardOf(p.active)?.ruleBox&&/[- ]ex$/i.test(name(top(p.active))))
    return 'Castellith blockiert normalen Angriffsschaden durch Pokémon-ex. Nutze einen Nicht-ex-Angreifer, Schadensmarken oder einen Effekt, der den Schutz umgeht.';
  if(q.deckId==='pidgeot-control')return 'Kontrollmatchup: Behalte Wechselmöglichkeiten und deinen Deckrest im Auge; unnötiger Rückzug oder Kartenzug kann teuer werden.';
  if(q.deckId==='alakazam-clefairy'&&q.hand.length>=6)return 'Simsala profitiert von vielen gegnerischen Handkarten. Der Computer hat '+q.hand.length+' Karten; eine Handstörung kann sinnvoll sein.';
  if(nextTurnDragapult(state,q))return 'Katapuldra könnte im nächsten Zug angreifen. Schütze kleine Bank-Pokémon vor Schadensmarken und plane einen Ersatzangreifer.';
  if(state.format==='standard'&&standardPublicThreat(state,q,p.active)>=remainingHp(state,p.active))
    return 'Dein aktives Pokémon könnte im nächsten gegnerischen Zug kampfunfähig werden. Bereite einen Ersatz vor und beachte den Preiskartentausch.';
  return '';
}
function strategyFor(state) {
  const [p,q]=state.players,own=guides[p.deckId],foe=guides[q.deckId],opening=state.turn<=2;
  return {
    matchup:deckName(p.deckId)+' gegen '+deckName(q.deckId),
    plan:own?(opening?own.opening:own.plan):'Baue einen Angreifer und einen Ersatz auf. Plane Energien, Rückzug und Entwicklungen vor dem Angriff.',
    pair:own?.matchups?.[q.deckId]??(foe?'Darauf ist das gegnerische Deck ausgerichtet: '+foe.plan:'Beobachte gegnerische Angriffskosten, verbleibende KP und die angebotenen Preise.'),
    risk:own?.risk??'Achte darauf, nicht alle Ressourcen auf einen Angreifer zu konzentrieren.',
    opponentRisk:own?.matchups?.[q.deckId]?null:foe?.risk
  };
}
export function coachAdvice(state,decision,allowedIndices=null) {
  if(!state||state.online||state.result)return null;
  const strategy=strategyFor(state);
  if(!decision||decision.player!==0)return {...strategy,title:'Der Computer ist am Zug',reason:'Beobachte seinen Aufbau. Sobald du wieder eine eigene Entscheidung treffen kannst, erscheint der nächste Tipp.',index:null};
  if(decision.prompt==='prize')return {...strategy,title:'Wähle eine verdeckte Preiskarte',reason:'Du kennst den Inhalt der Preiskarten nicht. Jede unbekannte Position ist gleichwertig.',index:null};
  if(['publicReveal','mulliganReveal'].includes(decision.prompt))return {...strategy,title:'Schau dir die gezeigten Karten an',reason:'Bestätige danach die Anzeige. Diese Karten sind jetzt für deinen Spielplan bekannt.',index:null};
  const ids=(allowedIndices??decision.options.map((_,i)=>i)).filter(i=>Number.isInteger(i)&&decision.options[i]);
  if(!ids.length)return {...strategy,title:'Wähle die nächste Option',reason:'Für diesen Teil der Auswahl gibt es noch keinen sicheren Einzeltipp. Bestätige deine Auswahl, dann folgt die nächste Empfehlung.',index:null};
  const d={...decision,options:ids.map(i=>decision.options[i])};
  try {
    // Vote across three plausible allocations rather than letting a single
    // fictitious prize allocation determine an action. Deck searches already
    // show the full pool, and forced choices require no additional scoring.
    const votes=new Map();let projection;
    for(const seed of (d.options.length===1?[421]:[421,729,1139])){
      const view=coachProjection(state,d,seed);projection??=view;
      const index=d.options.length===1?0:chooseMiniTcgAction(view.state,view.decision,'pro');
      if(Number.isInteger(index)&&d.options[index])votes.set(index,(votes.get(index)??0)+1);
    }
    const choice=[...votes].sort((a,b)=>b[1]-a[1])[0]?.[0];
    if(choice==null)throw new Error('No legal recommendation');
    const a=d.options[choice];
    const reason=reasonFor(state,d,a);
    let alert='';try{alert=tacticalAlert(projection.state);}catch{}
    return {...strategy,title:titleFor(state,d,a),reason,alert,index:ids[choice]};
  }catch{
    return {...strategy,title:'Prüfe die aktuelle Auswahl',reason:'Für diese spezielle Situation kann der Coach keinen verlässlichen Einzeltipp berechnen. Nutze den Matchup-Plan und entscheide selbst.',index:null};
  }
}
