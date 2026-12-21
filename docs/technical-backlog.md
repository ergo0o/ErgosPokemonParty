# Technische To-do-Liste

Stand: 21.12.2026. Die geschützten Spielregeln, KI-Strategien, Originaldecklisten,
TEF–DLR und die Schulversion bleiben unverändert.

## Neu gemeldete UI-Probleme (noch nicht reproduziert)

- [ ] **Aktives Feld in der Vorbereitung erscheint leer.** Nach der Auswahl
  des Starter-Pokémon soll das eigene aktive Feld sofort die getroffene
  Auswahl anzeigen, anstatt erst bei Spielbeginn. Prüfen: Offline-App,
  erneute Auswahl falls möglich, Seitenwechsel, bestehende Informationsgrenzen
  für gegnerische verdeckte Informationen. Keine Regeländerung.
- [ ] **Drag-and-drop in der installierten App funktioniert nicht.** Zunächst
  auf Android/Chrome-PWA und Desktop reproduzieren. Pointer-/Touch-Ereignisse,
  Scrollkonflikte, Pointer-Capture, Abbruch und Drop-Ziel prüfen; parallele
  Bedienmöglichkeiten zur Barrierefreiheit erwägen. Keine Regellogik ändern.

## Eigene Effektanimationen (Designideen, noch nicht implementiert)

Alle Animationen als eigenständige, abstrahierte UI-Effekte ohne kopierte
Grafiken, Sounds oder Animationen. Optional reduzierte Bewegungen, keine
Spielverzögerung, keine verdeckten Karten oder Informationen offenlegen.

- [ ] Status-/Partikeleffekt (z.B. Itchy Pollen): kleine goldgrüne Punkte
  ziehen kurz um das betroffene Feld; ein dezentes Symbol bleibt sichtbar,
  solange der Status in der bestehenden Anzeige aktiv ist.
- [ ] Erzwungener Wechsel (z.B. Boss's Orders): kurzer violetter Zielrahmen,
  zwei klare Richtungspfeile und ein sichtbarer Übergang der betroffenen
  Positionen. Keine zusätzliche Aktion oder Bestätigung.
- [ ] Einmalige Fähigkeit (z.B. VSTAR Ability Used): ein goldener Lichtimpuls
  am Fähigkeitsmarker, anschliessend dauerhafter verbrauchter Zustand; keine
  Wiederholung bei Reconnect oder Refresh.
- [ ] Schaden/Heilung: kurze numerische Änderungsanzeige am tatsächlichen
  Ziel, mit getrenntem Symbol/Farbton und ohne hektisches Blinken.
- [ ] Kartenbewegungen: kurze, dezente visuelle Rückmeldung beim Ziehen,
  Verschieben und Ablegen; private Karten bleiben verdeckt.

## Nächste technische Prüfungen

- [ ] Offline-App auf einem echten Android-Gerät prüfen (Pointer/Touch, Updates,
  Download bei beschränktem Speicher, Flugmodus).
- [ ] Gleichzeitige Offline-Downloads aus mehreren Tabs sowie Browser-Eviction.
- [ ] Langzeit- und Mehrgeräte-Tests für Sitzungswechsel und Archiv.
