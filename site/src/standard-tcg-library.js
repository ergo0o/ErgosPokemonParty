import { STANDARD_TCG_DECKS } from './standard-tcg-decks.js';
import { MINI_DECK_CARDS as cards } from './mini-tcg-catalog.js';

export const STANDARD_GUIDES = {
 'tera-box':{title:'Tera-Box / Noctuh',lead:'JTG/56',opening:'Wirbel-Rotom im ersten eigenen Zug einsetzen, zwei Hoothoot und passende Noctuh suchen. Mit Poké-Pad oder Knursp früh Rotom und Hoothoot finden; Terakristall-Orb und Hyperball sichern mindestens ein Terakristall-Ogerpon. Türkisgrünes Ogerpon lädt Pflanzen-Energie und zieht Karten; Latias ermöglicht kostenlose Rückzüge von Basis-Pokémon.',plan:'Noctuh bei vorhandenem Tera-Pokémon aus der Hand entwickeln und je bis zu zwei Trainer für die konkrete Situation suchen. Höhlensystem Null vergrössert die Bank auf acht. Gegen Drachen Lillys Piepi-ex mit zwei Energien und ausreichend Bank-Pokémon vorbereiten; Lillys Perle verbessert den Preistausch. Crispin, zwei Energie-Umschalter und Wunderpflaster ermöglichen einen neuen Angreifer in einem Zug. Cyano sucht Mega-Kangama-ex, Fiaro-ex und weitere benötigte ex. Fiaro direkt aus der Hand auf die Bank legen, solange Mega-Kangama-ex im Spiel ist; zwei beliebige Energien ermöglichen 150 Schaden und die verdeckte Suche nach bis zu zwei beliebigen Karten. Gegen kleine Ziele und zum Wiederaufbau einsetzen, nicht statt eines möglichen Piepi-K.o. gegen Drachen. Brunnenmaske kann kleine Bankziele zusätzlich treffen. Genesect mit Luftballon oder Glückshelm sperrt gegnerische ACE SPEC; Beatori und Ogerpon helfen nach Handstörung.',risk:'Höhlensystem Null kann durch andere Stadien ersetzt werden; Bankplätze müssen dann reduziert werden. Tera-Schutz verhindert keinen Schaden durch Schadensmarken. Genesect benötigt ein Tool; die Perle schützt nur beim K.o. durch Angriffsschaden. Ohne Tera löst Noctuhs Fähigkeit nicht aus. Vermeide unnötige kleine Ein-Preis-Ziele und einen überfüllten Aufbau.',matchups:{'dragapult-hammers':'Nach Knospi zuerst Trainer/Supporter über Noctuh suchen; Items spielen, solange möglich. Zwei Piepi vorbereiten und Perle an das voraussichtlich angegriffene Piepi. Mit zusammen sieben Bank-Pokémon erreicht Vollmondrondo 320 gegen Drachen. Genesect früh mit Tool ausstatten; nach Handstörung Noctuh, Ogerpon, Beatori oder Lilly nutzen. Energien über verschiedene Angreifer verteilen, Riskante Ruinen durch Höhlensystem Null ersetzen.','dragapult-blaziken':'Piepi gegen Katapuldra, Brunnenmaske gegen die kleinen Entwicklungslinien; Lohgock kann Pflanzen-Ogerpon treffen. Rückzugssperren und Gift beachten.','crustle':'Castellith blockiert die ex-Angreifer. Noctuh und Wirbel-Rotom sind Ein-Preis-Antworten; Boss auf andere Ziele.','mega-lucario':'Piepis Psycho-Schaden gegen Lucario ist wertvoll; Kangamas Kampfschwäche vermeiden.','alakazam-clefairy':'Nachziehen und Handstörung abstimmen; Schadensmarken umgehen die Tera-Bankregel.','basic-box':'Typen, Energiekosten, Bankgrösse und Preise abwägen; Brunnenmaske für kleine Ziele und Locks.','ns-zoroark':'Kopierte Attacken und Energielinien beachten; Brunnenmaske gegen kleine Bankziele.','hydrapple':'Ogerpon mit vielen Energien aufbauen und Energie investierende Gegner angreifen; Boss auf Meganie.','slowking':'Entwicklungslinien mit Brunnenmaske stören; keine unnötigen Bankziele anbieten.','mega-excadrill':'Metall-Schwäche von Piepi beachten; Ogerpon und Kangama als alternative Angreifer.'}},

 'crustle':{title:'Castellith Control',lead:'DRI/12',opening:'Mega-Kangama-ex zieht Karten in der Aktiven Position. Lithomith aufstellen; bei einem Start als Zweiter kann Azurill ohne Energie eine beliebige Spezial-Energie an die Bank anlegen oder Lithomith sich mit Aufstieg sofort entwickeln.',plan:'Castellith gegen Pokémon-ex nach vorne stellen. Pflanzen-Energie liefert Angriffskosten und zusätzliche KP, Nebelschleier-Energie schützt gegen Angriffseffekte, Stachel-Energie bestraft tatsächlichen Angriffsschaden. Kangama greift gezielt gegen Ein-Preis-Angreifer an. Rioba und Xerosis Handstörung erschweren Auswege. Heilung bei Bedarf, nicht automatisch verbrauchen.',risk:'Castellith verhindert nur Angriffsschaden durch Pokémon-ex: Schadensmarken, Gift, Fähigkeiten, Angriffe von Nicht-ex und Angriffe, die Effekte ignorieren, können es durchbrechen. Drei Preise für Mega-Kangama; keine unnötigen auf der Bank. Spezial-Energien sind begrenzt und nicht recycelbar.',matchups:{'tera-box':'Castellith gegen ex nach vorne. Noctuh und Wirbel-Rotom können als Ein-Preis-Angreifer Schaden verursachen. Kangama vermeiden, wenn es drei einfache Preise anbietet.','dragapult-hammers':'Nebel-Energie gegen Phantomsturzflug auf der Bank; Angriffe durch Phandra und Benesaru sowie Störturm beachten.','dragapult-blaziken':'Festplatz gegen Gift/Verwirrung; Kangama nicht als einfache drei Preise oder Retreat-Lock-Ziel anbieten.','basic-box':'Viele ex-Angreifer sind blockiert; insbesondere Angriffe, die Effekte ignorieren, und Nicht-ex identifizieren.','alakazam-clefairy':'Simsalas Schadensmarken umgehen den Schutz; Kangama und Handstörung gezielt einsetzen.','slowking':'Kopierte Attacken und Schadensmarken bedrohen die Wand.','mega-excadrill':'Castellith schützt gegen Mega-ex, aber kleine Metall-Angreifer und Deckverlust beachten.','ns-zoroark':'Zekroms effektignorierende Attacke und Benesaru beachten.','hydrapple':'Kangama gegen Nicht-ex einsetzen, Castellith gegen ex; gegnerische Meganie kann angreifen.','mega-lucario':'Kangamas Kampfschwäche vermeiden; Castellith gegen Lucario; Sonnfel und besonders Hariyama als Ein-Preis-Antworten beachten. Luftballon-Genesect kann die Heldenkappe vor dem Ausspielen sperren.'}},
 'dragapult-blaziken':{title:'Katapuldra / Lohgock / Infamomo',lead:'TWM/130',opening:'Zuerst zwei Grolldra und Phandra als Ziehmaschine aufbauen; Flemmli für Lohgock vorbereiten. Knospi kann Zeit kaufen, aber nicht blind gegen ein stärker vorbereitetes Feld. Crispin ermöglicht schnelle Angriffe auch ohne Lohgock.',plan:'Phantomsturzflug verteilt Schadensmarken für spätere Mehrfach-K.o. Lohgock lädt aus dem Ablagestapel, greift auch selbst an und wechselt danach. Infamomo mit Finsternis + einer beliebigen Energie, Boss und Düsterglocke gegen unbewegliche Ziele: Gift bei Checkup nimmt Preise, ohne Unfairen Stempel/Beatoris Ziehfähigkeit durch einen K.o. im gegnerischen Zug auszulösen. Nagelotz sperrt beidseitig Schadensmarken-Verschiebungen; Wachturm schaltet die Sperre ab. Benesaru und Infamomo je nach Matchup handhaben.',risk:'Nur acht Energien, zwei pro Angriff. Benesaru und Infamomo brauchen Finsternis-Energie. Bankraum für Angreifer und gezielte Techs freihalten; Festplatz bzw. Nebelschleier-Energie können die Gift-Falle neutralisieren. Lohgock kann nach seiner Attacke im nächsten eigenen Zug nicht erneut angreifen, solange es in der Aktiven Position bleibt.',matchups:{'tera-box':'Noctuh-Linien früh stören. Piepis Psycho-Schwäche für Drachen und Lillys Perle im Preistausch beachten. Lohgock kann Pflanzen-Ogerpon treffen.','dragapult-hammers':'Phandra aufbauen. Infamomo auf Mauzi, Beatori oder einzelne Unterstützer locken, wenn gewöhnlicher Spielplan zurückliegt. Nagelotz vor gegnerischem Benesaru setzen; Nebel und Wechselmöglichkeiten prüfen.','basic-box':'Boss + Infamomo auf Mauzi/Latias/Beatori; Stempel und Wachturm für eine starke Unterbrechung kombinieren.','crustle':'Kangama früh unter Druck, Castellith mit Phandra/Benesaru/Jungglut angreifen. Düsterglocke nur wenn Festplatz nicht schützt; Nebelschleier unterbindet die Gift-Falle als Angriffseffekt.','ns-zoroark':'Phantomsturzflug auf andere Ziele und Schadensmarken über Zoroarks verteilen. Infamomo als Antwort auf selbst vergiftete Angreifer; Nagelotz verhindert Benesaru.','mega-excadrill':'Lohgocks Feuer-Attacke kann Schwäche nutzen; Düsterglocke auf Stalobor, falls ein Wechsel unwahrscheinlich.','hydrapple':'Lohgock nutzt Feuerschwäche; Meganie als mögliches Lock-Ziel, falls es nicht direkt ausweichen kann.','slowking':'Früh angreifen, Ersatzlinien aufstellen; Gift-Lock gegen anfällige Unterstützer.','alakazam-clefairy':'Gift gegen Simsala und Unterstützer, falls kein Wechsel; Katapuldra kann mehrere kleine Bankziele vorbereiten.','mega-lucario':'Infamomo gegen Lunastein/Sonnfel/Hariyama, ansonsten Schadensmarken und regulärer Angriff.'}},

 'dragapult-hammers': {title:'Katapuldra Hammers', lead:'ASC/160', opening:'Grolldra früh aufstellen und Knospi nutzen, um Zeit zu gewinnen. Phandra und seine Ziehfähigkeit vorbereiten; ohne Sonderbonbon braucht Katapuldra-ex beide Entwicklungszüge.', plan:'Schadensmarken auf der Bank so verteilen, dass spätere Angriffe mehrere Preise ermöglichen. Crushing Hammer kann dem Gegner einen wichtigen Zug kosten.', risk:'Zu wenige vorbereitete Angreifer; Schadensmarken-Schutz beachten. Benesaru braucht eigenen Schaden, den es verschieben kann. Gegen direkte K. o. ist es weniger nützlich; Riskante Ruinen können eigenen Schaden erzeugen.', matchups:{'tera-box':'Hoothoot vor der Entwicklung durch frühe K.o. oder Schadensmarken unter Druck setzen; Riskante Ruinen ersetzen Höhlensystem Null. Piepis Energie mit Hammer entfernen und bei Gelegenheit Genesect ohne Unterstützung herausziehen. Lillys Perle schützt gegen Angriffsschaden, nicht Schadensmarken.','alakazam-clefairy':'Kleine Pokémon gezielt unter Druck setzen. Piepi ist selbst ein gefährlicher Angreifer gegen Drachen; Simsala legt Schadensmarken, die keine Schwäche auslösen.','basic-box':'Energie der nächsten Angreifer stören und Preise effizient planen.','slowking':'Flegmon und Laschoking früh unter Druck setzen.'}},
 'alakazam-clefairy':{title:'Simsala / Dummimisel / Piepi',lead:'MEG/56',opening:'Abra und Dummisel aufstellen, Entwicklung und Kartenziehen vorbereiten. Dummimisel zieht bis zu drei Karten, auch wenn nur noch eine oder zwei im Deck liegen.',plan:'Die Hand für Simsala aufbauen. Dummimisel zum Nachziehen nutzen, ohne das Deck unnötig zu leeren.',risk:'Handkartenstörung und Schadensmarken auf kleinen Bank-Pokémon.',matchups:{'tera-box':'Handkarten aufbauen und Piepi-Energie beachten. Schadensmarken umgehen Tera-Bankschutz; Genesect sperrt gegnerische ACE SPEC, solange ein Tool aktiv ist.','dragapult-hammers':'Piepi als eigenständigen Angreifer gegen Drachen vorbereiten, auch gegen Nebel-Energie. Wunderpflaster ermöglicht einen schnellen Ersatzangreifer. Simsala profitiert bei Schadensmarken nicht von Schwäche.','ns-zoroark':'Schwäche und Preisverhältnis beachten, Ersatzangreifer vorbereiten.'}},
 'basic-box':{title:'Basic Box',lead:'MEG/104',opening:'Einen passenden Basis-Angreifer und Mauzi-ex als Unterstützungsoption vorbereiten.',plan:'Je nach gegnerischem Feld zwischen Angreifern wechseln, Energietypen für Crispin und die nächsten Attacken planen.',risk:'Viele Pokémon mit mehreren Preisen; unpassende Energien und überfüllte Bank. Mit Brunnenmaske gegnerische Unterstützungs-Pokémon im aktiven Feld festhalten, wenn ein Rückzug schwierig ist.',matchups:{'tera-box':'Noctuh-Linien und Energie-Ogerpon früh unter Druck setzen. Ein-Preis-Rotom kann kleine Basis-Pokémon treffen; effiziente Preise gegen Piepi und Kangama suchen.','dragapult-hammers':'Einen passenden Angreifer mit Energie versorgen und einen Ersatz vorbereiten. Wichtige Items vor einer möglichen Item-Sperre durch Knospi spielen.','mega-lucario':'Kampfschwäche berücksichtigen und einen alternativen Angreifer vorbereiten.'}},
 'slowking':{title:'Laschoking',lead:'SCR/58',opening:'Kangama als möglichen Starter einsetzen, Flegmon aufstellen und Laschoking samt Energie vorbereiten.',plan:'Akademie bei Nacht und Ciphermaniac zum Vorbereiten geeigneter kopierbarer Attacken einsetzen. Wichtige Handkarten bei drohender Handstörung sichern.',risk:'Abhängigkeit von der Deckoberseite. Bei Spielfeldvorteil nicht bloss defensiv Karten zurücklegen.',matchups:{'tera-box':'Noctuh und Hoothoot möglichst früh stören, bevor die Trainer-Suche greift; günstige kopierte Mehrzielattacken nutzen.','dragapult-hammers':'Ersatz-Flegmon vorbereiten und Bank-Schadensmarken berücksichtigen.','basic-box':'Kopierte Attacken passend zum gegnerischen Angreifer und Preisverhältnis wählen.'}},
 'mega-excadrill':{title:'Mega-Stalobor',lead:'PBL/65',opening:'Metang und die Entwicklungsreihe des Hauptangreifers vorbereiten.',plan:'Metang zur Metall-Energiebeschleunigung nutzen, einen Ersatzangreifer laden und mit Schwerkraftberg relevante K.-o.-Grenzen prüfen.',risk:'Der Verlust eines Mega-ex kann drei Preise kosten. Energie nicht ohne Plan auf ein einziges Pokémon konzentrieren.',matchups:{'tera-box':'Piepis Metall-Schwäche ausnutzen; Ogerpon und Genesect früh stören. Rückzug und Preisverhältnis nach grossen Angriffen beachten.','hydrapple':'Schaden und mögliche Schwäche vor dem Angriff berechnen.','dragapult-hammers':'Metang vor Bank-Schadensmarken schützen und Ersatz aufbauen.'}},
 'ns-zoroark':{title:'Ns Zoroark',lead:'JTG/98',opening:'Ns Zorua und passende Ns Pokémon auf die Bank bringen.',plan:'Ziehfähigkeit und kopierbare Attacken der eigenen Ns Pokémon nutzen. Zekrom, PP Up und Bindungsmöchi gezielt einsetzen; Energiebeschleunigung und Wechselmöglichkeiten vorbereiten.',risk:'Fehlende kopierbare Angriffe oder zu wenig Energie. Bankplätze sinnvoll belegen.',matchups:{'tera-box':'Noctuh und Hoothoot gezielt herausziehen. Wechselnde Angreifer und Lillys Perle bei der Preisplanung beachten.','alakazam-clefairy':'Schwäche nutzen, aber den nächsten Angreifer vorbereiten.','dragapult-hammers':'Die kopierbaren Angriffsoptionen gegen Schadensmarken absichern.'}},
 'hydrapple':{title:'Hydrapfel / Ogerpon / Meganie',lead:'SCR/14',opening:'Ogerpon-ex als Energie- und Ziehoption nutzen; Endivie und die Apfel-Entwicklungsreihe parallel vorbereiten.',plan:'Pflanzen-Energien aufbauen, Meganie zur Energieverdoppelung nutzen und Hydrapfel-ex als skalierenden Angreifer vorbereiten.',risk:'Verlust von Meganie oder zu vielen Energien kann die Attackenkosten und den Schaden verändern.',matchups:{'tera-box':'Meganie und Energie-Ogerpon gleichzeitig aufbauen. Brunnenmaske gefährdet kleine Entwicklungs-Pokémon; bei grosser gegnerischer Bank Piepi-Schaden beachten.','mega-excadrill':'Energieversorgung und Ersatzangreifer sichern.','dragapult-hammers':'Kleine Entwicklungs-Pokémon vor Schadensmarken schützen.'}},
 'mega-lucario':{title:'Mega-Lucario / Hariyama',lead:'MEG/77',opening:'Möglichst zuerst beginnen. Zwei Riolu sowie Sonnfel und Lunastein vorbereiten; Makuhita als spätere kostenlose Boss-Option. Kampfgong und Poké-Pad gezielt für das fehlende Pokémon nutzen. Lunastein legt Kampf-Energie für Aura-Hieb ab.',plan:'Mit Aura-Hieb 130 Schaden und bis zu drei Kampf-Energien aus der Ablage auf die Bank verteilen. Mega-Mut (270) nur bei sinnvoller K.-o.-Grenze einsetzen; Luftballon und ein zweiter Angreifer umgehen die Angriffssperre. Hariyama entwickelt sich aus der Hand, zieht bei Bedarf ein Bankziel nach vorne und greift für 210 mit 70 Rückstoss an. Premium Power Pro stapeln, Schwerkraftberg gegen Phase 2 einsetzen. Genesect mit Luftballon sperrt gegnerische ACE SPEC, Shaymin schützt kleine Bank-Pokémon vor Angriffsschaden.',risk:'Mega-Lucario gibt drei Preise ab und ist psycho-schwach. Kein Energierückhol-Item: Energie für Aura-Hieb und Hariyama planen. Shaymin verhindert keine Schadensmarken. Hariyamas Rückstoss und den Wechsel nach Mega-Mut einrechnen. Nicht alle Techs gleichzeitig auf die Bank stellen.',matchups:{
 'dragapult-hammers':'Phandra vor der Entwicklung herausziehen; Judge und Genesect gegen gegnerischen Neuaufbau. Schwerkraftberg plus Mega-Mut und ein Power Pro erreicht 300. Shaymin verhindert Phantomsturzflugs Schadensmarken nicht.',
 'dragapult-blaziken':'Phandra und Lohgock gezielt herausziehen; Schwerkraftberg senkt Phase-2-KP. Wechsel für Gift-/Rückzugssperren bewahren. Shaymin schützt nicht vor Schadensmarken oder Gift.',
 'crustle':'Castellith blockiert Lucarios Angriffsschaden. Hariyama und Sonnfel mit Power Pro aufbauen; Aura-Hieb darf weiterhin Energie beschleunigen. Genesect vor der Heldenkappe mit Luftballon aktivieren. Kangamas Kampfschwäche mit gezieltem Gust ausnutzen.',
 'basic-box':'Kangamas Kampfschwäche nutzen, möglichst für drei Preise. Hariyama ermöglicht Gust ohne Unterstützer; Shaymin kann direkten Bankschaden durch Brunnenmaske verhindern. Wechsel für Rückzugssperren behalten.',
 'alakazam-clefairy':'Judge vor Simsala, Hand klein halten. Mit Sonnfel und Hariyama Ein-Preis-Tausch suchen; Schwerkraftberg senkt Simsala-KP. Lucarios Psycho-Schwäche und Schadensmarken berücksichtigen.',
 'slowking':'Flegmon/Laschoking früh angreifen. Shaymin kann direkten Bankschaden durch kopierte Kyurem-Attacken verhindern, nicht Schadensmarken. Nicht alle Riolu ungeschützt anbieten.',
 'mega-excadrill':'K.-o.-Grenzen mit Power Pro berechnen; Mega-Stalobor hat Feuer-, nicht Kampfschwäche. Metang früh mittels Hariyama oder Boss herausziehen; Beatoris Kampfschwäche nutzen. Ersatzangreifer laden und Drei-Preis-Tausch planen.',
 'ns-zoroark':'Kampfschwäche von Zoroark für Zwei-Preis-K.o. nutzen; gegen Ein-Preis-Angreifer Sonnfel oder Hariyama einsetzen. Gegners nächste Energien und Zekrom berücksichtigen.',
 'hydrapple':'Meganie oder Energie-Ogerpon herausziehen, bevor die Energieengine wächst. Schwerkraftberg senkt Hydrapfels KP; Power Pro für entscheidende K.-o. sparen. Auf die Pflanzen-Schwäche von Sonnfel und Lunastein achten.',
 'tera-box':'Piepis Psycho-Attacke und volle Bänke gefährden Mega-Lucario; früh Noctuh-Linien oder Ogerpon herausziehen. Hariyama und Sonnfel als Ein-Preis-Angreifer einsetzen; Kangamas Kampfschwäche ausnutzen. Genesect mit Tool vor gegnerischem Stempel aktivieren.'
 }}
};
export const STANDARD_CARD_ROLES = {
  'tera-box':{
    'SCR/114':'Hoothoot ist die Basis für Noctuh; 70 KP überstehen sechs Schadensmarken ohne Vorschaden.',
    'SCR/115':'Beim Entwickeln aus der Hand mit Tera im Spiel bis zu zwei Trainer suchen; gezielt Supporter, Energiehilfe, Stadium oder Tool auswählen.',
    'SCR/118':'Im ersten eigenen Zug bis zu drei farblose Pokémon bis 100 KP suchen; Fähigkeit nur einmal insgesamt. Mit Stadion 70 Angriffsschaden.',
    'JTG/56':'Hauptangreifer gegen Drachen: Feenzone gibt ihnen Psycho-Schwäche; Vollmondrondo skaliert mit beiden Bänken. Perle spart einen Preis.',
    'TWM/25':'Tera-Basis für Juwelenjäger; Pflanzen-Energie anlegen und ziehen. Angriff skaliert mit Energien beider aktiven Pokémon.',
    'TWM/64':'Flexibler Tera-Angreifer, Rückzug verhindern oder mit Sintflutpumpe direkt plus auf der Bank Schaden zufügen.',
    'SSP/76':'Kostenlose Rückzüge der eigenen Basis-Pokémon, auch nach Energieverlust durch Hammer; 200 Schaden als Notfallangreifer.',
    'MEG/104':'Robuster Starter mit Ziehfähigkeit in aktiver Position; ermöglicht Fiaro-ex, gibt aber drei Preise ab.',
    'DLR/88':'Mit einem farblosen Mega-ex im Spiel direkt aus der Hand auf die Bank. 280 KP, kostenloser Rückzug, 150 Schaden für zwei beliebige Energien und bis zu zwei verdeckt gesuchte Karten; Vorsicht vor Handstörung nach dem Angriff.',
    'SFA/40':'Mit angelegtem Tool gegnerische ACE SPEC sperren, insbesondere Unfair Stamp; vor dem gegnerischen K.o. vorbereiten.',
    'POR/62':'Beim Ausspielen von der Hand auf die Bank einen Unterstützer suchen; Crispin oder Lilly nach Handstörung.',
    'ASC/142':'Nach gegnerischem K.o. drei Karten ziehen, auch nach Unfair Stamp; einen Bankplatz freihalten.',
    'SCR/133':'Zwei verschiedene Basis-Energietypen suchen, einen anlegen; zusammen mit manueller Energie einen neuen Piepi laden.',
    'MEG/114':'Gegnerische Phandra oder andere lohnende Bankziele für effiziente Preise herausziehen.',
    'MEG/119':'Hand neu aufbauen; bei sechs eigenen Preisen acht Karten, danach sechs.',
    'SSP/170':'Bis zu drei Pokémon-ex suchen; bei Bedarf Mega-Kangama und Fiaro zusammen, Tera-Ogerpon und Piepi sichern.',
    'TEF/144':'Zwei Basis-Pokémon bis 70 KP direkt auf die Bank: früh Wirbel-Rotom und Hoothoot suchen.',
    'SSP/189':'Tera-Pokémon ohne Abwurf finden, damit Noctuh im nächsten Zug Trainer suchen kann.',
    'POR/81':'Noctuh-Linie, Wirbel-Rotom oder Genesect suchen.',
    'MEG/131':'Jedes Pokémon suchen, insbesondere Tera, Piepi und Latias; Abwurf für Wunderpflaster nutzen.',
    'ASC/196':'Pokémon oder Basis-Energie aus der Ablage zurückholen; Ersatzangreifer oder Noctuh sichern.',
    'MEG/115':'Eine vorhandene Basis-Energie von Ogerpon auf Piepi, Fiaro oder einen anderen Angreifer umlegen. Verlorene Energien werden dadurch nicht zurückgeholt.',
    'SCR/131':'Mit Tera bis zu acht Bankplätze; erhöht Piepis Schaden und ersetzt Riskante Ruinen.',
    'ASC/181':'Rückzugskosten um zwei verringern und Genesect aktivieren.',
    'TWM/158':'Nach gegnerischem Angriffsschaden auf das aktive Pokémon zwei Karten ziehen, auch bei K.o.; alternativ Genesect aktivieren.',
    'JTG/151':'Wenn Lillys Piepi-ex durch gegnerischen Angriffsschaden K.o. geht, nimmt der Gegner einen Preis weniger.',
    'TWM/165':'ACE SPEC: nach gegnerischem K.o. eigene Hand auf fünf, gegnerische auf zwei Karten erneuern; Genesect des Gegners beachten.',
    'MEE/9':'Ogerpons Ziehfähigkeit und Pflanzen-Attacke; weitere Angreifer über Energie-Umschalter versorgen.',
    'MEE/13':'Piepis Psycho-Angriffskosten, Crispin und Wunderpflaster.',
    'MEE/11':'Brunnenmaske und unterschiedliche Energietypen für Crispin; auch farblose Angriffskosten.',
    'PFL/94':'Eine Basis-Psycho-Energie aus der Ablage an ein Psycho-Pokémon auf der Bank anlegen; Piepi nach Hammer oder K.o. neu aufbauen.'
  },

  "mega-lucario": {
    "MEG/76": "Basis für Mega-Lucario; möglichst zwei Linien vorbereiten, Energie für Entwicklung sichern.",
    "MEG/77": "Hauptangreifer: Aura-Hieb 130 und bis zu drei Basis-Kampf-Energien auf die Bank; Mega-Mut 270, danach rotieren.",
    "MEG/72": "Basis für Hariyama; auf der Bank vorbereiten und Zeitpunkt der Entwicklung bewusst wählen.",
    "MEG/73": "Beim Entwickeln aus der Hand optional ein gegnerisches Bank-Pokémon nach vorne holen; Ein-Preis-Angriff 210 mit 70 Rückstoss, besonders gegen Castellith.",
    "MEG/75": "Ein-Preis-Angreifer für eine Kampf-Energie; 70 Schaden mit Lunastein auf der Bank, ohne Schwäche/Resistenz.",
    "MEG/74": "Einmal pro Zug eine Basis-Kampf-Energie ablegen und drei Karten ziehen; bereitet Aura-Hieb vor.",
    "SFA/40": "Mit angelegtem Tool gegnerische ACE-SPEC-Karten aus der Hand sperren; idealerweise Luftballon vor deren Einsatz. Nicht bereits angelegte Tools entfernen.",
    "DRI/10": "Kleine Bank-Pokémon ohne Regelbox vor gegnerischem Angriffsschaden schützen; keine Wirkung gegen Schadensmarken.",
    "POR/62": "Beim Ausspielen von der Hand auf die Bank einen Unterstützer suchen; nur bei Bedarf, da zwei Preise.",
    "MEG/119": "Hand erneuern: acht Karten bei sechs übrigen Preisen, sonst sechs; Aufbau und Energie finden.",
    "POR/76": "Beide Hände auf vier Karten reduzieren; insbesondere Simsala und grosse gegnerische Hände stören.",
    "MEG/114": "Gezielt Bankziele für effiziente K.o. auswählen; mit Hariyamas Fähigkeit kombinieren.",
    "MEG/132": "Ein beschädigtes Mega-Lucario vollständig heilen, alle angelegten Energien auf die Hand zurücknehmen; nächsten Angriff sicherstellen.",
    "MEG/116": "Ein Kampf-Basis-Pokémon oder eine Basis-Kampf-Energie suchen; flexible Start- und Energieoption.",
    "POR/81": "Pokémon ohne Regelbox suchen: Riolu, Makuhita, Hariyama, Sonnfel, Lunastein oder Techs.",
    "MEG/131": "Beliebiges Pokémon suchen, insbesondere Mega-Lucario; zwei entbehrliche Karten oder Energie für Aura-Hieb ablegen.",
    "MEG/124": "Pro Kopie 30 zusätzlicher Angriffsschaden durch Kampf-Pokémon gegen das aktive Pokémon, vor Schwäche/Resistenz; gezielt stapeln.",
    "MEG/130": "Aus Angriffssperren, ungünstigen aktiven Pokémon und Rückzugssperren ausweichen; Ersatzangreifer bereitstellen.",
    "TWM/163": "ACE SPEC: drei Karten ablegen, je bis zu ein Item, Tool, Unterstützer und Stadion suchen; Energie gezielt in die Ablage bringen.",
    "ASC/181": "Rückzugskosten um zwei senken; Genesect-Fähigkeit aktivieren und Lucario nach Mega-Mut rotieren.",
    "SSP/177": "Maximale KP aller Phase-2-Pokémon um 30 senken, um entscheidende K.o. zu erreichen; kein direkter Schaden.",
    "MEE/14": "Elf Basis-Kampf-Energien für manuelles Anlegen, Lunasteins Ziehfähigkeit und Lucarios Beschleunigung; Hariyama braucht drei."
  },
  "crustle": {
    "MEG/104": "Aktive Ziehmaschine und kräftiger Angreifer gegen Nicht-ex; drei Preise schützen.",
    "DRI/11": "Frühe Basis; Aufstieg ermöglicht die Entwicklung direkt über den Angriff.",
    "DRI/12": "Ein-Preis-Wand gegen ex; 120 Schaden ignoriert gegnerische Aktiveffekte.",
    "DLR/80": "Kostenloser Aufbau auf der Bank; Spezial-Energie aus dem Deck beschleunigen.",
    "MEG/119": "Hand auffrischen; früh acht Karten, später sechs.",
    "DRI/176": "Sucht passende Trainer, etwa Rioba, Heilung, Knursp oder Stadion.",
    "MEG/114": "Gegnerische Ein-Preis-Antworten oder verwundbare Bankziele herausziehen.",
    "WHT/84": "Castellith und jede Spezial-Energie gezielt suchen.",
    "TEF/146": "Bis zu zwei gegnerische Items abwerfen; Wechsel- und Antwortkarten entfernen.",
    "SFA/64": "Gegner muss seine Hand auf drei Karten reduzieren; gegen grosse Hände.",
    "PFL/91": "80 Heilung auf dem aktiven Pokémon mit mindestens drei Energien.",
    "DLR/101": "Aktive Heilung wächst mit jedem Reisball im Ablagestapel.",
    "SVI/186": "Findet Unterstützer für Aufbau, Heilungssuche oder Handstörung.",
    "TEF/144": "Findet Lithomith und/oder Azurill; keine unnötigen Bankplätze belegen.",
    "MEG/131": "Sucht Kangama oder Castellith; zwei entbehrliche Handkarten bezahlen.",
    "MEG/130": "Kangama aus dem Aktiven befreien oder eine castellithbasierte Wand vorschieben.",
    "ASC/181": "Verringert Rückzugskosten; ermöglicht Wechsel mit wenig Energie.",
    "TEF/152": "100 zusätzliche KP für die zentrale Wand; ACE SPEC.",
    "CRI/80": "Ersetzt gegnerische Stadien und verwandelt zwei entbehrliche Handkarten in eine neue Karte.",
    "TWM/149": "Schutz vor Gift und Verwirrung für Pokémon mit Energie.",
    "POR/77": "Notaufbau: Basis auf die Bank, beendet den eigenen Zug.",
    "TEF/161": "Farblose Energie und Schutz gegen gegnerische Angriffseffekte, nicht direkten Schaden.",
    "JTG/159": "Farblose Energie; 20 Gegenschaden als Marken bei tatsächlichem Angriffsschaden im Aktiven.",
    "POR/86": "Pflanzenkosten für Castellith und je +20 KP auf Pflanzen-Pokémon."
  },
  "dragapult-blaziken": {
    "TWM/128": "Basis für zwei bis drei Phandra; früh priorisieren.",
    "TWM/129": "Ziehengine und Ein-Preis-Angreifer gegen Castellith; erst Fähigkeit verwenden, dann entwickeln.",
    "TWM/130": "Hauptangreifer: 200 aktiver Schaden plus sechs gezielte Schadensmarken.",
    "DRI/40": "Basis für Lohgock und gelegentlich Not-Kartenzug.",
    "DRI/41": "Normale Entwicklung statt Sonderbonbon; Ein-Preis-Angriff gegen Knospi/Castellith.",
    "JTG/24": "Energie aus Ablage an beliebiges eigenes Pokémon; 200 Feuer-Schaden, danach rotieren.",
    "PR-SV/149": "Ein-Preis-Angreifer: Gift und Rückzugssperre, 60 Gift-Schaden pro Checkup in der Aktiven Position.",
    "TWM/95": "Mit Finsternis-Energie bis zu drei Schadensmarken verschieben; Nagelotz kann dies blockieren.",
    "POR/62": "Beim Ausspielen von Hand einen Unterstützer suchen; nur bei Bedarf wegen zwei Preisen.",
    "ASC/16": "Kostenloser Angriff mit Item-Sperre, Zeitgewinn, freier Rückzug.",
    "ASC/142": "Nach Verlust im gegnerischen Zug drei Karten ziehen; bei Bedarf Bankziel angreifen.",
    "CRI/70": "Schadensmarken-Verschiebungen für beide Spieler verhindern; über Wachturm deaktivierbar.",
    "MEG/119": "Hand nachfüllen, Entwicklungslinien und Energien finden.",
    "MEG/114": "Giftfalle oder gezielter Phantomsturzflug gegen Bankziele.",
    "SCR/133": "Zwei verschiedene Basis-Energietypen; eine anlegen, andere auf Hand.",
    "POR/81": "Sucht Ein-Preis-Pokémon, insbesondere Phandra, Flemmli, Jungglut oder Techs.",
    "TEF/144": "Grolldra und Flemmli finden; Knospi und Nagelotz bei Bedarf.",
    "MEG/131": "Sucht ex-Entwicklungen; Basis-Energien ggf. bewusst für Lohgock ablegen.",
    "MEG/125": "Beschleunigt beide Phase-2-Linien; je nach Matchup und vorhandener Energie.",
    "PBL/75": "Verwirrt beide aktiven Nicht-Finsternis-Pokémon; Infamomo bleibt unberührt.",
    "ASC/196": "Energie oder relevantes Pokémon aus Ablage auf Hand zurückholen.",
    "TWM/165": "Gegnerische Hand auf zwei Karten und eigene auf fünf; besonders stark zusammen mit einer Falle.",
    "DRI/180": "Farblose Fähigkeiten abschalten, z. B. Nagelotz oder gegnerisches Kangama/Mauzi.",
    "SCR/131": "Mit Tera-Katapuldra bis acht Bankplätze, gezielt Techs und Ersatzangreifer bereitstellen.",
    "MEE/13": "Psycho-Anteil Phantomsturzflug, alternativ farblose Kosten für Infamomo/Lohgock.",
    "MEE/10": "Feuer-Anteil Phantomsturzflug und Lohgock; sparsam auf andere Pokémon legen.",
    "MEE/15": "Für Infamomo und Benesaru reservieren; nur im Notfall als farblose Energie."
  }
};
const esc = s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const picture = id=>'<img loading="lazy" decoding="async" src="'+esc(cards[id].image)+'" alt="'+esc(cards[id].name)+'">';
function category(id){const k=cards[id].kind;return k==='pokemon'?'Pokémon':k.endsWith('Energy')?'Energien':'Trainerkarten';}
export function mountStandardDeckLibrary(mount){
 const names=Object.fromEntries(STANDARD_TCG_DECKS.map(d=>[d.id,d.name]));
 mount.innerHTML='<p>'+STANDARD_TCG_DECKS.length+' Turnierdecklisten · 60 Karten pro Deck. Die Tipps sind vorläufige strategische Empfehlungen, keine gemessenen Matchup-Quoten.</p><div class="miniDecks">'+STANDARD_TCG_DECKS.map(d=>{
 const g=STANDARD_GUIDES[d.id];
 return '<details style="margin:1em 0"><summary><strong>'+esc(d.name)+'</strong>'+'</summary><div class="miniDeckPreview">'+picture(g.lead)+'</div><h3>Spielaufbau</h3><p>'+esc(g.opening)+'</p><h3>Spielplan</h3><p>'+esc(g.plan)+'</p><h3>Darauf achten</h3><p>'+esc(g.risk)+'</p><h3>Gegnerische Decks</h3>'+Object.entries(g.matchups).map(([id,tip])=>'<p><b>'+esc(names[id])+':</b> '+esc(tip)+'</p>').join('')+['Pokémon','Trainerkarten','Energien'].map(type=>{
 const entries=Object.entries(d.cards).filter(([id])=>category(id)===type);
 return '<h3>'+type+' ('+entries.reduce((n,[,v])=>n+v,0)+')</h3><div class="deckLibraryGrid">'+entries.map(([id,n])=>'<button type="button" class="deckLibraryCard" data-standard-card="'+esc(id)+'" aria-label="'+esc(cards[id].name+' · '+n+' Karten')+'">'+picture(id)+'<span class="deckLibraryQuantity" aria-hidden="true">'+n+'</span><span class="deckLibraryCardName">'+esc(cards[id].name)+'</span></button>').join('')+'</div>';
 }).join('')+(STANDARD_CARD_ROLES[d.id]?'<h3>Aufgaben jeder Karte</h3><ul>'+Object.entries(STANDARD_CARD_ROLES[d.id]).map(([id,role])=>'<li><b>'+esc(cards[id].name)+':</b> '+esc(role)+'</li>').join('')+'</ul>':'')+'</details>';
 }).join('')+'</div>';
 mount.onclick=event=>{const id=event.target.closest('[data-standard-card]')?.dataset.standardCard;if(id&&cards[id])info('<div class="deckLibraryDetail"><h2>'+esc(cards[id].name)+'</h2>'+picture(id)+'</div>','deckLibraryDialog');};
}
