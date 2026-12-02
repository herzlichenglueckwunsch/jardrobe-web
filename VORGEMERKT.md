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
  - Uni: **HTW Berlin** (LSF). Offen: dort einmal im eigenen Stundenplan nachsehen, wie der iCal-Export heißt und ob es einen Abo-Link gibt (dann Domain in `$ERLAUBT`).
  - **Auch für andere Unis:** nicht HTW-spezifisch bauen, sondern allgemein:
    - Abo-Link (ICS/webcal) → klappt mit jeder Uni, die einen anbietet (HIS-LSF, HISinOne, Moodle-Kalender, Stud.IP …)
    - .ics-Datei importieren → klappt mit jedem System, das exportieren kann
    - Uni-Domains im Proxy nicht hart einbauen, sondern in einer kleinen Liste in `ics-proxy.php` pflegen (oder Endungen wie `.hs-*.de`/`htw-*.de` gezielt freigeben)
- [ ] Uni-Termine als eigene Kategorie, z. B. mit „Vorlesung / Übung / Prüfung“ erkennen und Prüfungen hervorheben
- [ ] Apple-Kalender: Bleibt beim Weg „iCloud → Öffentlicher Kalender → Link“. Direkter Zugriff (auch auf Erinnerungen) geht erst mit einer App-Store-Version.

## 4. Zahlungserinnerungen: Raten & offene Verbindlichkeiten
Ziel: auf einen Blick, was wann fällig ist (Ratenzahlungen, offene Rechnungen, Schulden/Leihen), mit Erinnerung rechtzeitig vorher.
- [ ] Neuer Bereich „Zahlungen“: Posten mit Betrag, Empfänger, Fälligkeit, Zahlungsweg (PayPal / Revolut / Klarna / Überweisung / bar)
- [ ] **Ratenpläne:** Gesamtbetrag + Anzahl Raten + Rhythmus → alle Termine automatisch; Restbetrag und Fortschritt anzeigen; Rate abhaken
- [ ] Fällige Zahlungen im **Tagesplan** und in der Monatsansicht (eigenes Symbol), Warnung X Tage vorher
- [ ] **Erinnerung aufs Handy:** Web-Apps können auf dem iPhone nicht zuverlässig im Hintergrund erinnern → Fälligkeiten als **.ics in den Apple-Kalender** übernehmen (mit Alarm) bzw. später Push über die App-Store-Version
- [ ] Schnell-Links „jetzt bezahlen“ (PayPal-, Revolut-, Klarna-App/Website öffnen)
- [ ] Sync: läuft automatisch mit (Ende-zu-Ende-verschlüsselt). Trotzdem keine Kontonummern/Passwörter speichern, nur Beträge und Termine.

**Ehrliche Einschätzung „verknüpfen“ (vor dem Bauen nochmal prüfen, Stand kann sich ändern):**
- **Klarna, PayPal (Ratenzahlung „Später bezahlen“):** keine öffentliche Schnittstelle für Privatkonten, um eigene Raten auszulesen → eintragen von Hand oder per **E-Mail-/PDF-Bestätigung** (z. B. Text einfügen → Betrag und Termine werden erkannt)
- **PayPal / Revolut Kontobewegungen:** nur über **Open Banking (PSD2)**. Dafür braucht man einen lizenzierten Anbieter als Zwischenstelle (Kontoinformationsdienst) und einen Server, nicht machbar als reine Web-App auf Shared Hosting ohne Weiteres. Einfacher Zwischenschritt: **CSV-Export** aus PayPal/Revolut importieren.
- Fazit: Erst die manuelle Version + Ratenpläne + Kalender-Erinnerung bauen. Automatisches Verknüpfen nur, wenn sich ein vertrauenswürdiger, bezahlbarer Weg findet.

---
Allgemein nach jeder Umsetzung: Tests laufen lassen (`npm test`, `npm run test:browser`, bei Sync `npm run test:sync`) und `VERSION` in `tagesblatt/sw.js` hochzählen.
