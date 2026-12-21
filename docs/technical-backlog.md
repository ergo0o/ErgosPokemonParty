# Technische To-do-Liste

Stand: 21.12.2026. Die geschützten Spielregeln, KI-Strategien, Originaldecklisten,
die TEF–DLR-Spielmechanik und die Schulversion bleiben unverändert; reine Animationen sind formatübergreifend erlaubt.

## UI-Korrekturen im historischen Offline-Training

- [x] Starter-Auswahl: lokale Vorschau auf dem aktiven Feld, solange die
  unveränderte Spiellogik noch auf die zweite Auswahl wartet. Die gewählte
  Handkarte wird in dieser Zeit rein visuell ausgeblendet. Gegnerische Karten
  bleiben verdeckt.
- [x] Drag-and-drop: fehlendes Handgesten-Modul in Offline-Einstieg und
  Service-Worker-Cache aufgenommen; Pointer-Abbruch räumt die Vorschau auf.
- [x] Regressionen für Starter-Zwischenzustand und Feedback-Differenzen;
  Browser-Test für Touch-Start, Abbruch und Drop im Offline-Modus ergänzt.
- [x] Browser-CI und Produktionsrevision 388f4a3 bestätigt.
- [ ] Physisches Android-Gerät separat testen.

## Eigene Effektanimationen

- [x] Optionales Feedback im historischen Offline-Training; die Einstellung
  ist lokal gespeichert und respektiert reduzierte Bewegung des Systems.
- [x] Kurze goldgrüne Partikel an der aktiven Effektanzeige bei neuer
  Item-Sperre (z.B. Itchy Pollen); bestehender Status bleibt sichtbar.
- [x] Violetter Wechselrahmen mit Richtungspfeil bei Austausch aktiver
  Positionen (auch erzwungene Wechsel).
- [x] Goldener Impuls bei Verbrauch des einmaligen Fähigkeitsmarkers.
- [x] Numerische Schadens- und Heilungsänderung für verbleibende sichtbare
  Einheiten; dezente Hand-/Ablagestapel-Rückmeldung anhand öffentlicher Zähler.
- [x] Zusätzliche Entwicklungs-, Spezialzustands- und Knockout-Rückmeldung.
  Gleichzeitige Effekte nutzen unterschiedliche visuelle Ebenen; nur explizite
  Knockout-Ereignisse werden als solche angezeigt.
- [ ] Visuelle Feinarbeit und Geräteprüfung; keine neuen Bilder/Sounds,
  keine Änderungen an Regeln, KI oder Decklisten.

## Nächste technische Prüfungen

- [ ] Offline-App auf einem echten Android-Gerät prüfen (Pointer/Touch, Updates,
  Download bei beschränktem Speicher, Flugmodus).
- [x] Parallele Offline-Downloads: gemeinsame Bildanfragen pro URL, global
  maximal vier Transfers, keine doppelten Downloads in Tests.
- [x] Speicherverlust: fehlende Bilder erneut laden; verzögerte Dekodierfehler
  invalidieren nur identische Byte-Versionen; Zeitüberschreitungen löschen
  keine Bilder. Status beim Wiederöffnen/Verbindungswechsel neu prüfen.
- [x] Wiederverbindung während eines Schreibzugriffs: zusammengefasste
  Leseanfrage anschliessend, niemals automatische Wiederholung der Aktion.
- [ ] Neue Browser-CI und Live-Revision prüfen (siehe zugehörige Actions-Läufe).
- [ ] Langzeit- und Mehrgeräte-Tests für Sitzungswechsel und Archiv.

## Formatübergreifende Effekte und Langzeitstabilität

- [x] Zusatzanimationen als reine Darstellung für BST–PAF und TEF–DLR der
  privaten App, lokal und bei aufeinanderfolgenden öffentlichen Online-Zuständen.
  Schalter während der Partie, alte Offline-Einstellung bleibt kompatibel.
  Keine Wiederholung historischer Effekte nach Rejoin oder Sequenzsprung.
- [x] Energie-Anlagen, tatsächliche Preisnahmen und Lost-Zone-Zuwachs als
  zusätzliche kurze Effekte; keine verdeckten Kartenidentitäten.
- [x] Leere Match-Antwort lädt unmittelbar die Lobby neu; 30 aufeinanderfolgende
  Wiederverbindungen mit veralteten Geräte-Callbacks getestet.
- [x] Offline-Bildprüfung: ein Scan gleichzeitig, URL-Deduplizierung,
  maximal acht Cache-Prüfungen gleichzeitig; Textkarten-LRU auf 32 Einträge
  und 2 Millionen Zeichen beschränkt. Tests: 500 Mutationsanforderungen,
  250 Bildelemente, 2000 Cache-Zugriffe.
- [x] Wiederaufnahme nach Worker-Prozessneustart und Teil-Download getestet;
  Statusprüfungen melden Fortschritt und erhalten den gültigen Cache.
- [ ] Langzeitmessung auf echten Mobilgeräten (Speicher, Energie, Eingabelatenz)
  und parallele authentifizierte Geräte über längere Zeit.
- [ ] Übernahme der Zusatzanimationen in die Schulversion erst in einem
  separaten, ausdrücklich beauftragten Schritt. Spielregeln, KI, Decklisten und
  Schulversion bleiben von der aktuellen Änderung unberührt.
- [x] Update-Rennen: HTTP-Shell bei unkontrollierter Navigation revalidieren;
  Browser-Regression wartet auf den vollständig aktivierten Service Worker
  statt nur auf das Löschen des alten Caches und lädt anschliessend offline neu.

## Nächste Ausbaustufe – gemeinsame Darstellung und längere Sitzungen

- [x] Stadionwechsel, Tool-Wechsel, bestätigter Energieverlust, gezogene Karten
  und aufgehobener Spezialzustand als zusätzliche Präsentationseffekte.
- [x] Ein Effekt-Batch pro Board: maximal 32 visuelle Knoten und ein
  Aufräumtimer; bei Neurendern, Verlassen, Deaktivierung und Hintergrundwechsel
  sofort aufräumen. 5000 schnelle Renderwechsel synthetisch geprüft.
- [x] Lokale Effektpräferenz auch in anderen Tabs derselben Browser-Installation
  aktualisieren; bei Speicherkontingentfehlern den gewählten Zustand behalten.
- [x] Spielarchiv hängt nur neue Einträge an und erhält geöffnete Details.
  Deduplizierung über eine sitzungslokale Menge. Zwei isolierte Sitzungen mit
  jeweils 120 Seiten/1200 eindeutigen Einträgen und Kontowechsel geprüft.
- [x] Übernahmeplan für die Schulversion dokumentiert, siehe
  [school-animation-rollout.md](school-animation-rollout.md).
- [ ] Visuelle Abnahme auf echten Geräten, insbesondere viele parallele Effekte,
  Bewegungsreduktion, Android/iOS, Akku und Speicher über längere Partien.
- [ ] Mehrgeräte-Dauertest mit echten unabhängigen authentifizierten Clients,
  ergänzt um störende Verbindungswechsel und Archivzugriffe.

## Situationen, kompakte Effektkanäle und Wiederverbindung

- [x] Bestätigte Attacken-, Rückzugs- und Entwicklungssperren sowie
  Rückkehr auf Hand/Deck und Bankreduktion als zusätzliche visuelle Hinweise.
  Zukünftige Sperren werden erst bei bestätigter Zustandsänderung gezeigt
  und beim Eintreten ihres Gültigkeitszugs nicht doppelt animiert.
- [x] Pro Ziel vier getrennte Effektkanäle (Status, Schaden/Heilung, Ressourcen,
  Rahmen), deduplizierte Texte, maximal 24 Overlay-Knoten, begrenzte
  Partikelanzahl und ein Aufräumtimer pro Board. Mobile Browser-Geometrie
  im Offline-Test prüfen, keine Eingabesperre.
- [x] Nach einem Online-Sequenzsprung oder Perspektivwechsel keine alten
  Bewegungen neu abspielen; verspätete ältere Revisionen ignorieren.
- [x] Beim Verschwinden einer Partie zwischen Lobby- und Match-Abfrage
  alte Bedienelemente entfernen, einmal sofort neu abfragen, danach
  begrenzt weiterpolling. Zwei unabhängige simulierte Sitzungen geprüft.
- [x] Regressionen: 5000 Renderwechsel, Duplikate und mehrere gleichzeitige
  Effektkanäle, öffentliche Sperren und explizite Kartenabgänge,
  Sequenzsprünge sowie parallele Wiederverbindungen.
- [ ] Physische Android-/iOS-Geräte zur Beurteilung der Lesbarkeit und
  Laufzeitmessungen sowie authentifizierte Langzeit-Mehrgerätepartien.
- [ ] Spätere Schulübernahme weiterhin ausschliesslich auf ausdrücklichen Auftrag.

## Mehrziel-Feedback und revisionssichere Bedienung

- [x] Öffentliche Aktivierung einmal pro neuem Fähigkeitsmarker; bestätigte
  Gift-, Verbrennungs- und Stadionschäden unterscheiden, ohne versteckte
  Kartenidentitäten oder unbestätigte Schadensmengen zu übernehmen.
- [x] Effekte nach tatsächlichem DOM-Ziel statt Selektor gruppieren; alle
  betroffenen Ziele vor zusätzlichen Kanälen priorisieren (24 Knoten).
- [x] Nach Aktualisierung veraltete Aktionen derselben Partie lokal verwerfen
  und den aktuellen Zustand lesen; keine automatische Wiederholung von Writes.
- [x] Regressionen für 18 gleichzeitige Ziele, überlappende Zielselektoren,
  beide Formate und 60 Revisionswechsel zweier unabhängiger Clients.
- [ ] Physische Geräte und längere authentifizierte Live-Partien separat prüfen;
  Schulversion weiterhin unangetastet.
- [x] Offline-Browser-Update zusätzlich gegen alte HTTP-Cache-Antworten
  absichern: CacheStorage bleibt massgeblich, HTML-Navigation und
  Shell-Installationen verwenden no-store. Regression für Cache-Header.

## Lesbare, deckbezogene Spielfläche und öffentliche Effektspuren

- [x] Beide grossen TCG-Formate: kontrastreiche Spieler-/Preisbereiche,
  getrennte Namen und Decknamen, klare Zuganzeige, stärkere Status-,
  Schadens- und Energieanzeigen; Kartengrafiken bleiben sichtbar.
- [x] Eigene Deckpalette und Farbe des sichtbaren gegnerischen aktiven
  Pokémon; keine Ableitung versteckter Gegnerkarten. Kurzer optionaler
  Arena-Puls bei bestätigten Ereignissen, ohne dauerhaft animierte Flächen.
- [x] Bestätigte Energiequellen (Deck, Ablage, Hand, Spielfeld mit
  tatsächlicher Quell-ID), Schadensmarken und aktivierte Fähigkeiten
  inklusive wiederholbarer Nutzung. Nur Präsentationsdaten ergänzt.
- [x] Unabhängige Energieflüge in Gruppen von maximal drei; keine
  dauerhaften grossen Zustandssymbole über den Karten.
- [x] Nach Wiederverbindung ältere Revision derselben Partie im Lobby-Client
  verwerfen; regulären Polling-Abstand beibehalten.
- [x] Regressionen für Farbwahl ohne verdeckte Informationen, reale
  Energieübertragung, Effektdifferenzierung, Revisionsrücklauf und
  mobile Arena-Geometrie.
- [ ] Visuelle Abnahme auf physischen Android-/iOS-Geräten und
  längere authentifizierte Live-Partien; schulische Übernahme weiterhin separat.
- [x] Versionsabgleich von Offline-HTML und aktivem Service Worker vor dem
  Start des Trainings; bei einem veralteten HTML-Dokument einmalige
  versionsbezogene Navigation. Produktionsbuild stempelt beide Dateien.
- [x] 48 deterministische Vorher-nachher-Partien beider Formate mit 6469
  identischen Entscheidungs- und Zustandsübergängen (nur Motion-Daten abweichend).

## Arena-Darstellung für beide TCG-Formate (BST–PAF und TEF–DLR)

- [x] Unabhängige Wahl von Deck/Matchup-Farben, eigener Deckfarbe oder
  neutraler Arena; Einstellung ohne Änderung des Spiels möglich.
- [x] Originale abstrakte Flächeneffekte je Pokémon-Typ, ausschliesslich
  auf bestätigte Effekte und betroffene Spielfeldhälften begrenzt.
- [x] Zusätzlicher dezenter Modus ohne Flächenpulse; bisheriger
  Effekt-Hauptschalter und Systempräferenz für reduzierte Bewegung bleiben.
- [x] Namen auf Bank/Aktivplatz sowie kompakte Darstellungseinstellungen,
  in der Offline-App vor der Partie und in beiden TCG-Formaten verfügbar.
- [x] Regressionen für unabhängige Speicherung, fehlerhafte Werte,
  Speicherfehler, verborgenes Gegnerdeck sowie Browser-Synchronisierung
  und verschiedene Bildschirmgrössen ergänzt.
- [ ] Weitere manuelle Abnahme auf physischen Geräten, mit langen Namen,
  realen Touchgesten und längeren Live-Partien.
- [ ] Nächster Ausbau: typbezogene Trefferanimationen von Flächenpulsen
  unterscheiden, Auswahlmenüs gegen Überdeckung absichern und weitere
  Effekte pro Format prüfen. Schulversion unverändert.
