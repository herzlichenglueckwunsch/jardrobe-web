# Buchvorschläge (Standalone)

Buchempfehlungen als täglicher/wöchentlicher/monatlicher Vorschlag, Archiv zum Durchwischen, Übersicht mit Filtern, eigene Listen, Lesestatus. Läuft komplett offline.

## Öffnen
- **Doppelklick auf `index.html`**, kein Server nötig.
- Oder als **eine einzige Datei**: `npm run buch:einzeldatei` erzeugt `buchvorschlaege-einzeldatei.html` (Schriften, Daten und Code eingebettet).

## Was drin ist
- **Vorschlag:** Karte mit Titel (DE/Original), Autor:in, Jahr, eigener Kurzbeschreibung, Einordnung, „Empfohlen von“ (mit Link zur Folge) und Hörstatus farbig. Aktionen: vormerken, in Liste, gelesen/gehört, kein Interesse, später.
- **Archiv:** wischen (Touch/Maus) oder ← →. Verpasste Tage/Wochen werden nachgeholt (bis 30).
- **Übersicht:** Suche, Filter (Kategorie, Quelle, Person, Sprache, Status, Jahr, Laufzeit, „für mich gratis hörbar“), Sortierung.
- **Listen:** anlegen, umbenennen, sortieren (Drag & Drop oder ↑↓), Fortschritt, Statistik.
- **Einstellungen:** Spotify-Abo (+ Kontingent-Zähler), Rhythmus, Quellen an/aus, `books.json` laden, Stand exportieren/importieren.

## Spotify-Regeln
Stehen **zentral** in `app.js` → `ABO_REGELN` (Album unbegrenzt/eingeschränkt, Hörbuch-Kontingent in Stunden). Stand: deine Angaben, nicht von Claude geprüft. Spotify ändert das öfter.

## Daten
`books.json` → Schema in [`SCHEMA.md`](SCHEMA.md). Nach jeder Änderung `node tools/buecher-daten.mjs` (erzeugt `daten.js`). Die aktuelle Datei ist eine **Startliste** ohne echte Podcast-Daten (siehe Hinweis in der App).

## Test
`npm run test:buch` (Swipe, Filter, Listen, Import/Export, Abo-Logik, Einzeldatei).
