# Spätere Übernahme der optionalen TCG-Effekte in die Schulversion

Status: Vorbereitung in ErgosPokemonParty. Kein Zugriff auf die Schul-Repository,
keine Änderung und kein Deployment der Schulversion.

## Abgrenzung
- Nur zusätzliche visuelle Rückmeldung auf Grundlage bereits sichtbarer Zustände
  und bestätigter Spielereignisse; keine Änderung an Spielregeln, Entscheidungen,
  KI, Decklisten, Konto-/Statistiksystem, Kartenbildern oder Multiplayer-Protokoll.
- Keine Übernahme der privaten Offline-Download-Infrastruktur, privater
  Account-Daten oder historischer Decks in die Schule.
- Die Unterstützung eines Formats hängt von dessen bereits vorhandenen
  öffentlichen Zuständen und Ereignissen ab; niemals fehlende Regeln nachbauen.

## Technische Schnittstelle
1. Feedback-Präferenz, Zustandsdifferenzen und Aufräumlogik aus
   `site/src/historical-ui-feedback.js` separat prüfen. Die beiden Starter-
   Vorschau-Helfer sind historisch-spezifisch und nicht Teil des Portierungsumfangs.
2. Nur die Regeln für `.standardTcgField .historicalFeedback*` und deren
   Keyframes aus `site/src/historical-zone.css` übertragen. Keine Lost-Zone-
   Portal-/VSTAR-Marker-Gestaltung ungeprüft übernehmen.
3. Die bestehenden Render-/Verlassen-Stellen der Schulversion ermitteln;
   direkt vor Neurendern und nach Ende einer Partie `clearFeedback(root)`
   verwenden. Effekte erst nach angewandter Aktion anzeigen.
4. Lokal: Zustand vor und nach Aktion, bei Online: nur unmittelbar folgende
   öffentliche Sequenzen desselben Spiels. Keine alten Effekte nach Rejoin.
   Fehlt eine öffentliche Information, den betreffenden Effekt weglassen.
5. Einen Schalter mit `aria-pressed` anbieten. Bewegungsreduktion und
   Statuswechsel respektieren, keine Tonwiedergabe und keine Eingabesperre.
   Für die Schule vorschlagen, die Zusatzanimationen standardmässig auszuschalten;
   diese Einstellung vor dem späteren Rollout ausdrücklich absprechen.

## Abnahme vor einer zukünftigen Freigabe
- Erst expliziten Auftrag für Schul-Repository einholen; separaten Branch
  erstellen, Unterschiede zur privaten App prüfen und die vorhandenen
  Schnittstellen der Schule verwenden.
- Vorher-nachher-Diff: keine Engine-, KI-, Originaldecklisten- oder
  serverseitigen Änderungen. Top-Down-Test: Start, Zug, Spezialzustand,
  Kartenbewegung, erzwungener Wechsel, KO, Ende, Rejoin und Zurücknavigation.
- Tests für ausgeschaltete Effekte, reduzierte Bewegung, touchfähige Geräte,
  Speicherfehler und 5000 Renderwechsel. Zusätzlich physische Tablets/Handys
  und Beameransicht prüfen. Bestehende Bedienabläufe müssen unverändert bleiben.
- Erst Schul-Testsystem, anschliessend ausdrückliche Freigabe für Produktion;
  bei Problemen Schalter deaktivieren oder reine UI-Commits zurücknehmen.
