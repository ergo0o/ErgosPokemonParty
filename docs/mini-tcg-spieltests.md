# Kleines TCG · Deckstrategien und Spieltests

Die [acht Decklisten](../site/src/mini-tcg-catalog.js) verwenden je 30 Karten, vier Starthandkarten, drei verdeckte Preise und drei Bankplätze. Der Käfer-Klub verwendet **eine Zauberasche DRI 168**. Sie mischt ein bis fünf gewählte Pokémon aus dem Ablagestapel zurück. [Deutscher Kartendruck](https://limitlesstcg.com/cards/de/DRI/168) · [Pokémon-Errata](https://mcdn.pokemon.com/pokemon-prod/raw/upload/v1/live/static-assets/content-assets/cms2/pdf/trading-card-game/tcg_errata.pdf#page=1)

## Spielweise pro Deck

| Deck | Bewährter Spielplan | Wann sich ein anderer Zug lohnt |
| --- | --- | --- |
| Magma-Meute | Bank-Lavados mit Magmabecken aufladen. Die Schadensmarken schalten seinen Zusatzschaden frei. Panferno nimmt bei einer Energie den Wirbel und kann mit zwei Energien 160 Schaden fest einplanen. | Ist ein K. o. mit 160 bereits sicher, schützt der feste Angriff vor einer schwachen Aufdeckung. Liegen nur wenige Energien im Deck, sinkt der erwartete Wirbelschaden. |
| Schatten-Schurken | Bähmon bringt weitere Basis-Pokémon ins Spiel. Kleoparda zieht Karten und kann Unlicht-Energie für Finsterpflaster ablegen. Olangaar sucht mit seinem Zielangriff ein leichtes K. o. auf der gegnerischen Bank. | Wenig Energie breit zu verteilen schwächt Olangaar. Wichtige Entwicklungen rechtzeitig sichern, wenn der Gegner sie mit Befehl vom Boss nach vorne holen könnte. |
| Baum-Bande | Chelcarain sucht Pflanzen-Pokémon. Bidifas füllt eine kleine Hand auf. Eine zusätzliche Entwicklung im Spiel gibt Chelterrars günstiger Attacke 50 Schaden mehr. | Prüfe vor einer Entwicklung, ob sie einen K. o. ermöglicht oder die unteren KP vor einem drohenden Treffer schützt. Ein freier Bankplatz ist für den nächsten Entwicklungszweig wertvoll. |
| Aura-Asse | Mit Milza früh nach Maxax suchen. Lucario bündelt Kampf-Energie für einen grossen Treffer. Metall-Energie fürs Maxax aufheben und dessen Rückstoss mitrechnen. | Direkter Angriff war erfolgreich. Einen bereits ausreichenden Angriff zu verzögern oder Lucario durch eine unnötige Fähigkeit zu verwunden kostet Tempo. |
| Käfer-Klub | Gehweiher und Maskeregen aufbauen. Apoquallyp zieht und legt passende Käferkomplott-Pokémon nach unten. Webarak und Thermopod bleiben als Material auf der Hand. Sie kommen als Notreserve auf die Bank, wenn ein K. o. sonst die Partie beenden könnte. | Wenn ein gefährlicher Angriff droht, kann Furchterregendes Muster den Gegner bremsen. Nach dem Vorbereiten der Deckunterseite mit Suchen oder Zauberasche warten, sofern der geplante Treffer wichtiger ist. |
| Drachen-Donner | Phandra verbessert die Hand. Grandiras verteilt passende Basis-Energie. Für Einhämmern zuerst fehlende Blitz- und Kampf-Energie decken. Rayquaza kann nach dem Einwechseln schon mit seiner günstigeren Attacke Druck machen. | Eine dritte Energie an einem fertigen Angreifer hilft meist weniger als die richtige erste oder zweite Energie beim nächsten Angreifer. |
| Sonnen-Steine | Sonnfel mit Lunastein auf der Bank spielt einen günstigen Angriff. Lunastein zieht Karten, sobald Kampf-Energie entbehrlich ist. Hariyama holt ein erreichbares Ziel nach vorne. Premium Power Pro gezielt für ein K. o. einsetzen. | Ohne Lunastein auf der Bank verursacht Kosmischer Strahl keinen Schaden. Gegen wenige Phase-2-Pokémon hilft Schwerkraftberg seltener. |
| Gedanken-Gilde | Kadabra und Simsala bringen über Entwicklung neue Handkarten. Viele Handkarten machen Simsala stark. Feelinara verwirrt einen gefährlichen Angreifer, wenn ein schneller K. o. fehlt. | Eine grosse Hand kurz vor Simsala für geringen Ertrag umzubauen schwächt den Angriff. Verwirrung verliert Wirkung, sobald der Gegner wechseln kann. |

Der Profi schätzt Schaden und Energiekosten aus dem Spielfeld und dem bekannten Decktyp ab. Eine Entwicklung auf der Bank kann er zurückhalten, wenn sie aktuell keinen Vorteil bringt. Vor einer möglichen Aktivierung von Befehl vom Boss wägt er die zusätzlichen KP und die Schwäche ab. Für Käferkomplott kennt der Computer die Karten, die er selbst unter sein Deck gelegt hat. Beim Mischen endet dieses Wissen.

Sanfter Hieb von Apoquallyp, Giftstachel von Webarak, Brandrodung von Thermopod und Gedankenherrscher von Skelabra benötigen Energietypen ausserhalb ihrer jeweiligen Deckliste. Apoquallyp und Skelabra liefern vor allem Karten, Webarak und Thermopod zählen für Käferkomplott.

## Vergleichspartien

Die Browser-Engine spielte **10’080 Partien** über alle 28 Paarungen verschiedener Decks und **2’880 Partien** mit identischen Decks. Pro Paarung waren es 360 Partien mit ausgeglichenen Startseiten und denselben Startbedingungen je Profilkombination. Unentschieden sind im Nenner der Siegquoten enthalten. Reproduzierbar mit `node scripts/mini-tcg-matchups.mjs 360`.

| Deck | Siege | Gesamt | Einfach | Normal | Profi |
| --- | ---: | ---: | ---: | ---: | ---: |
| Drachen-Donner | 1718 / 2520 | 68,2 % | 62,4 % | 71,0 % | 71,2 % |
| Sonnen-Steine | 1574 / 2520 | 62,5 % | 58,2 % | 62,1 % | 67,0 % |
| Magma-Meute | 1573 / 2520 | 62,4 % | 62,1 % | 63,3 % | 61,8 % |
| Aura-Asse | 1351 / 2520 | 53,6 % | 55,8 % | 55,0 % | 50,0 % |
| Gedanken-Gilde | 1199 / 2520 | 47,6 % | 46,7 % | 44,6 % | 51,4 % |
| Käfer-Klub | 1141 / 2520 | 45,3 % | 41,9 % | 42,7 % | 51,2 % |
| Schatten-Schurken | 765 / 2520 | 30,4 % | 31,7 % | 29,9 % | 29,5 % |
| Baum-Bande | 744 / 2520 | 29,5 % | 28,3 % | 29,5 % | 30,7 % |

Über alle unterschiedlichen Paarungen lag Profi bei **51,6 %**, Normal bei 49,8 % und Einfach bei 48,4 %. Mit identischen Decks lag Normal bei 51,8 %, Profi bei 50,3 % und Einfach bei 47,5 %. Das günstigste Profil hängt vom Deck ab. Bei Aura-Assen war die direkte Spielweise von Einfach erfolgreicher, bei Käfer-Klub, Sonnen-Steinen und Gedanken-Gilde lag Profi vorn.

Bei gleich vielen Einsätzen pro Profil legte der Käfer-Klub Webarak und Thermopod auf Normal **744 Mal** auf die Bank und auf Profi **156 Mal**. Profi setzte Maskeregens Käferkomplott 1950 Mal ein, Normal 1521 Mal. Die drei Profile nutzten Zauberasche zusammen 665 Mal. Die Messung zeigt die Wirkung der Spielweisen mit diesen Startbedingungen. Sie misst keine menschlichen Spielentscheidungen.

### Alle Paarungen

Jede Zeile zeigt die Siegquote des Decks gegen die Decks in den Spalten. Bei Unentschieden ergeben die beiden Quoten zusammen weniger als 100 Prozent.

| Deck | Feuer | Unlicht | Pflanze | Aura | Käfer | Drache | Sonnfel | Psycho |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Magma-Meute | – | 79,4 % | 77,8 % | 62,2 % | 72,8 % | 45,0 % | 43,6 % | 56,1 % |
| Schatten-Schurken | 20,6 % | – | 53,3 % | 21,9 % | 37,5 % | 15,0 % | 18,1 % | 46,1 % |
| Baum-Bande | 22,2 % | 46,7 % | – | 22,5 % | 35,8 % | 13,6 % | 34,2 % | 31,7 % |
| Aura-Asse | 36,9 % | 78,1 % | 76,7 % | – | 53,1 % | 33,1 % | 41,1 % | 56,4 % |
| Käfer-Klub | 27,2 % | 62,5 % | 64,2 % | 46,9 % | – | 33,9 % | 45,3 % | 36,9 % |
| Drachen-Donner | 55,0 % | 85,0 % | 86,4 % | 66,9 % | 66,1 % | – | 48,9 % | 68,9 % |
| Sonnen-Steine | 55,0 % | 81,9 % | 65,8 % | 58,9 % | 54,2 % | 51,1 % | – | 70,3 % |
| Gedanken-Gilde | 43,9 % | 53,9 % | 68,3 % | 43,6 % | 63,1 % | 31,1 % | 29,2 % | – |

## Geprüfte Sonderregeln

- **Lillys Entschlossenheit** darf die letzte Handkarte sein. Danach wird das Deck gemischt. Es werden bis zu sechs Karten gezogen. Der gedruckte Bonus greift bei genau sechs verbleibenden Preisen und ist bei drei Startpreisen unerreichbar. [Compendium](https://compendium.pokegym.net/ruling/2420/) · [Offizielles Regelhandbuch, Seite 71](https://asia.pokemon-card.com/sg/wp-content/uploads/sites/6/2025/10/EN_advanced_manual-2025.pdf#page=71)
- **Nachahmerin** mischt auch ohne weitere eigene Handkarten. Hat der Gegner eine leere Hand, zieht man null. [Letzte eigene Handkarte](https://compendium.pokegym.net/ruling/969/) · [Leere gegnerische Hand](https://compendium.pokegym.net/ruling/970/)
- **Bug Out** zählt nur aufgedeckte Pokémon mit dieser Attacke für den Schaden. Jedes aufgedeckte Pokémon wird zurückgemischt. Andere aufgedeckte Karten gehen auf die Ablage. [Compendium](https://compendium.pokegym.net/ruling/2401/)
- **Kombu** braucht zwei weitere Karten auf der Hand, die in gewählter Reihenfolge unter das Deck kommen. **Hyperball** braucht zwei andere Handkarten für die Ablage und ein Deck, das durchsucht werden kann. [Kombu](https://limitlesstcg.com/cards/de/SCR/138) · [Hyperball bei leerem Deck](https://compendium.pokegym.net/ruling/1188/) · [Reihenfolge beim Ausspielen](https://compendium.pokegym.net/ruling/916/)
- **Sonderbonbon** setzt ein bereits liegendes Basis-Pokémon und die passende Phase 2 aus der Hand voraus. Es funktioniert ab dem zweiten eigenen Zug. **Milzas Attacke** und **Evolis Fähigkeit in der Aktiven Position** haben eigene Entwicklungsregeln. **Grandiras** entwickelt sich regulär aus Mediras. Limitless nennt in der Textansicht abweichend Miniras. [Sonderbonbon](https://compendium.pokegym.net/ruling/750/) · [Entwicklungsattacken](https://compendium.pokegym.net/ruling/801/) · [Evoli](https://compendium.pokegym.net/ruling/2327/) · [Grandiras](https://bulbapedia.bulbagarden.net/wiki/Kommo-o_(Delta_Reign_75))
- **Leucht-Energie** liefert eine Energieeinheit. Zusammen mit einer weiteren Spezial-Energie liefert sie nur Farblos-Energie. **Zünd-Energie** liefert an einem entwickelten Pokémon drei farblose Einheiten, an einem Basis-Pokémon eine. Sie geht am eigenen Zugende auf die Ablage. [Leucht-Energie](https://compendium.pokegym.net/ruling/2170/) · [Zündenergie](https://compendium.pokegym.net/ruling/2185/) · [Gedruckter Zünd-Energie-Effekt](https://limitlesstcg.com/cards/de/WHT/86)
- **Sonnfels Kosmischer Strahl** benötigt Lunastein auf der eigenen Bank. Der Schaden wird ohne Schwäche und Resistenz berechnet. **Lunasteins Ziehfähigkeit** benötigt Sonnfel irgendwo im eigenen Spiel, eine Basis-Kampf-Energie aus der Hand und ist insgesamt einmal pro Zug einsetzbar. [Sonnfel](https://limitlesstcg.com/cards/de/MEG/75) · [Lunastein](https://limitlesstcg.com/cards/de/MEG/74)
- **Nachttrage** holt ein Pokémon oder eine Basis-Energie aus dem Ablagestapel. Der Errata-Text von **Energieaufbereitung** erlaubt, bis zu fünf Basis-Energien zurückzumischen. [Nachttrage](https://limitlesstcg.com/cards/de/SFA/61) · [Energieaufbereitung](https://compendium.pokegym.net/ruling/1504/)
