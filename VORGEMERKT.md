# Vorgemerkt – juten Tach!

Ideen und nächste Schritte, noch **nicht** umgesetzt. Erledigtes abhaken oder löschen.
Stand: 29.11.2026

---

## 1. Manager (Einstellungen am Rechner ohne Code)
Wie der „jardrobe Manager“ beim Shop: eine Seite am Rechner, die per Formular die Konfiguration ändert und Dateien erzeugt.
- [ ] Startwerte bearbeiten: Event-Kategorien, Podcast-Vorschläge, Beispiel-Projekte, Partyreihen → erzeugt `tagesblatt/js/config.js`
- [ ] Verlauf-Editor: Farben (`FARBEN`) und Muster (`MUSTER`) pro Look per Farbwähler, mit Live-Vorschau wie `vorschau.html` → erzeugt `themes/<look>/gradient.js`
- [ ] Ausgabe: Dateien herunterladen oder direkt als Upload-ZIP
- [ ] Offen: Den alten **jardrobe Manager** (Shop) mal ins Repo laden. Vielleicht lässt sich darauf aufbauen oder beides zusammenführen.
- Später vielleicht: Sync-/Geräte-Übersicht (verbundene Geräte, Code erneuern, alte Stände wiederherstellen) und Inhalts-Übersicht (Suche, Export).

## 2. Verläufe überarbeiten / erweitern
- [ ] Die **echten Verläufe von ausjestellt.de** (liegen am Rechner, hinter dem Login) als Grundlage einpflegen
- [ ] Mehr Muster (z. B. mehrere schwarze Bänder, diagonal, harte Kanten statt weicher Übergänge, Körnung)
- [ ] Optional: Bezug zum Tag, z. B. Wochenende kräftiger, Jahreszeiten-Paletten, besondere Tage (Geburtstage, Feiertage, Party-Tage) mit eigenem Verlauf
- [ ] Ziffer **9** in der Janz-Schrift prüfen (sieht im Kalender ungewöhnlich aus). Falls nötig, Ziffern aus Comic nehmen.
- Danach: `npm test` prüft weiterhin Lesbarkeit und dass jeder Tag anders ist.

## 3. Kalender: mehrere Kalender + Uni (LSF)
**Geht schon:** mehrere Kalender-Abos (iCloud, Google, Outlook) per ICS-Link + `ics-proxy.php`.

Fehlt noch:
- [ ] **Pro Kalender eine Farbe** und ein/aus-Schalter im Tagesplan und in der Monatsansicht (Privat / Arbeit / Uni auseinanderhalten)
- [ ] **Uni-Termine aus LSF** (HIS-LSF-Stundenplan):
  - LSF bietet meist „Stundenplan → iCal-Export“. Das ist oft nur eine **Datei zum Herunterladen**, kein Abo-Link. → Funktion „**.ics-Datei importieren**“ bauen (einmalig oder bei Semesterwechsel erneut).
  - Falls deine Uni einen **Abo-Link** anbietet: die Uni-Domain in `ics-proxy.php` → `$ERLAUBT` eintragen.
  - Offen: **Welche Uni?** Und dort einmal nachsehen, wie der Export im LSF heißt und ob es einen Abo-Link gibt.
- [ ] Uni-Termine als eigene Kategorie, z. B. mit „Vorlesung / Übung / Prüfung“ erkennen und Prüfungen hervorheben
- [ ] Apple-Kalender: Bleibt beim Weg „iCloud → Öffentlicher Kalender → Link“. Direkter Zugriff (auch auf Erinnerungen) geht erst mit einer App-Store-Version.

---
Allgemein nach jeder Umsetzung: Tests laufen lassen (`npm test`, `npm run test:browser`, bei Sync `npm run test:sync`) und `VERSION` in `tagesblatt/sw.js` hochzählen.
