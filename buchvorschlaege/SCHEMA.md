# Datenschema `books.json` (Schema 1)

**Entscheidung:** *eine* Datei `books.json` mit eingebetteten Quellen (`sources`). Personen stehen direkt in jeder Empfehlung (`recommendations[].person`), ein eigenes `people.json` lohnt sich erst, wenn Personen eigene Daten bekommen (Bio, Links). Dann kommt `people.json` als Schema 2 dazu, mit Migration.

`daten.js` ist nur eine Kopie von `books.json` als Skript (`node tools/buecher-daten.mjs`), damit die Seite auch per Doppelklick ohne Server läuft.

## Oben
| Feld | Typ | Bedeutung |
|---|---|---|
| `schema` | Zahl | Schema-Version (jetzt 1). Bei Änderungen hochzählen + Migration. |
| `erzeugt` | Datum | Wann die Pipeline die Datei geschrieben hat |
| `demo` | bool | `true` = Startliste/Beispieldaten, nicht aus der Pipeline |
| `hinweis` | Text | wird in der App oben angezeigt |
| `kategorien` | Liste | fester, erweiterbarer Katalog |
| `sources[]` | Liste | Quellen, siehe unten |
| `buecher[]` | Liste | Bücher, siehe unten |

## `sources[]`
`id` (stabil), `name`, `type` (`podcast` / `liste` / `eigener_vorschlag`), `enabled` (Vorgabe; die App merkt sich deine Auswahl separat), `url`, `notiz`.

## `buecher[]`
| Feld | Bedeutung |
|---|---|
| `id` | stabil, aus Autor + Titel, ändert sich nie |
| `title`, `title_de`, `original_title` | Titel (englisch/Hauptausgabe), deutscher Titel (oder `null`), Originaltitel |
| `authors[]`, `year`, `year_de`, `isbn[]`, `cover` | Metadaten; `cover` = URL oder `null` |
| `summary` | **eigene** Kurzbeschreibung (2–3 Sätze), kein Klappentext |
| `context` | Einordnung: „zentral für …“ |
| `categories[]`, `tags[]` | Kategorien aus `kategorien`, freie Tags |
| `recommendations[]` | `source_id`, `type` (`erwähnt` / `salon` / `bestseller` / `liste` / `eigener_vorschlag`), `person`, `episode_title`, `episode_url`, `date`. Jede Empfehlung muss zur Quelle zurückführbar sein. |
| `listen.de[]`, `listen.en[]` | Hörfassungen: `platform`, `status`, `url`, `hours`, `checked` (Prüfdatum) |
| `confidence` | 0–1, wie sicher Auflösung/Zuordnung sind |

### `listen[].status`
`spotify_album` · `spotify_hoerbuch` · `spotify_kauf` · `kostenlos` · `bibliothek` · `kauf` · `unklar` (nie raten → im Zweifel `unklar`)

## Zustand der App (localStorage `buchvorschlaege_v1`, Export/Import)
`schema`, `abo`, `kontingent {monat, genutzt}`, `rhythmus {einheit: tag|woche|monat, anzahl}`, `quellen {id: bool}`, `status {buch_id: gelesen|kein_interesse|spaeter}`, `listen [{id, name, ids[]}]`, `verlauf [{periode, ids[]}]`, `zeiger`, `filter`.
**Regel:** Beim Laden werden fehlende Felder ergänzt, unbekannte Felder **nie** gelöscht (getestet).
