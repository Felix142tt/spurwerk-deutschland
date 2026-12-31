# Spurwerk Deutschland

Eine Transport- und Wirtschaftssimulation in 3D auf einer Deutschlandkarte. Du baust Schienen, Straßen, Straßenbahnen, Bahnhöfe, Häfen und Flughäfen, richtest Linien ein und versorgst Städte und Werke.

Spurwerk ist ein eigenständiges Spiel mit eigenem Code und eigener Grafik. Alle 3D-Modelle, Baumbilder und Oberflächen (Fassaden, Dachziegel, Felder) entstehen beim Start im Browser; es gibt keine fremden Bilddateien.

## Starten

Das Spiel braucht keine Installation und keinen Build-Schritt. Lade das Projekt herunter und öffne `index.html` in einem aktuellen Browser mit WebGL. Beim Start ist eine Internetverbindung nötig, weil three.js und die Schriften aus dem Netz geladen werden.

Mit GitHub Pages läuft es auch direkt online: Settings → Pages → Branch `main`, Ordner `/ (root)`.

## Steuerung

| Aktion | Eingabe |
| --- | --- |
| Karte verschieben | Ziehen oder WASD |
| Drehen und neigen | Rechts ziehen oder Q, E |
| Zoomen | Mausrad |
| Werkzeug wählen | 1 bis 9 und 0 |
| Abreißen | X |
| Abbrechen | Esc |
| Musik an oder aus | M |
| Pause | Leertaste |

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `data.js` | Karte, Städte, Werke, Güter, Fahrzeuge |
| `world.js` | Gelände, Flüsse, Hilfen für die Wegsuche |
| `sim.js` | Bau, Linien, Fahrzeuge, Wirtschaft, Konkurrenz, Speichern |
| `render.js` | 3D-Darstellung |
| `music.js` | Hintergrundmusik: drei eigene Stücke, live im Browser erzeugt |
| `ui.js` | Bedienung und Spielschleife |

Spielstände liegen im lokalen Speicher des Browsers.

## Verwendete Bibliothek und Schriften

- [three.js](https://threejs.org) r128 (MIT-Lizenz)
- Barlow und Barlow Condensed über Google Fonts (SIL Open Font License)

Grenzen, Flüsse und Höhen sind von Hand vereinfacht und nicht maßstabsgetreu.

## Daten

Die Einwohnerzahlen sind der amtliche Stand vom 31.12.2025 laut [Wikipedia](https://de.wikipedia.org/wiki/Liste_der_Gro%C3%9F-_und_Mittelst%C3%A4dte_in_Deutschland). Sie gelten beim Spielstart, egal in welchem Jahr.
