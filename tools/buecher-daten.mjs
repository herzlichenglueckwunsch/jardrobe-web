/* books.json -> daten.js (damit die Standalone-HTML auch per Doppelklick, ohne Server, läuft)
   Aufruf: node tools/buecher-daten.mjs [pfad/zu/books.json]   (Standard: buchvorschlaege/books.json) */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ORDNER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../buchvorschlaege");
const quelle = process.argv[2] || path.join(ORDNER, "books.json");
const daten = JSON.parse(fs.readFileSync(quelle, "utf8"));
if (!Array.isArray(daten.buecher)) throw new Error("books.json: Feld 'buecher' fehlt");
const ids = new Set();
for (const b of daten.buecher) {
  if (!b.id || ids.has(b.id)) throw new Error("Doppelte oder fehlende id: " + b.id);
  ids.add(b.id);
}
fs.writeFileSync(path.join(ORDNER, "daten.js"), `/* Automatisch erzeugt aus books.json – nicht von Hand bearbeiten (node tools/buecher-daten.mjs) */\nwindow.BUCHDATEN = ${JSON.stringify(daten)};\n`);
console.log(`daten.js geschrieben: ${daten.buecher.length} Bücher, ${daten.sources.length} Quellen`);
