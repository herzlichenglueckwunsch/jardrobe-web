/* Packt die Standalone-App in EINE HTML-Datei (Schriften, CSS, Daten, JS eingebettet).
   Praktisch zum Verschicken/Öffnen ohne Ordner. Aufruf: node tools/buch-einzeldatei.mjs [ziel.html] */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const O = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../buchvorschlaege");
const ziel = process.argv[2] || path.join(O, "..", "buchvorschlaege-einzeldatei.html");
const lies = (f) => fs.readFileSync(path.join(O, f), "utf8");
let css = lies("style.css").replace(/url\("fonts\/([^"]+)"\)/g, (_, f) => `url("data:font/woff2;base64,${fs.readFileSync(path.join(O, "fonts", f)).toString("base64")}")`);
const sicher = (js) => js.replace(/<\/script/gi, "<\\/script");
let html = lies("index.html")
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}\n</style>`)
  .replace('<script src="daten.js"></script>', () => `<script>\n${sicher(lies("daten.js"))}\n</script>`)
  .replace('<script src="app.js"></script>', () => `<script>\n${sicher(lies("app.js"))}\n</script>`);
if (/src="(daten|app)\.js"|href="style\.css"/.test(html)) throw new Error("Einbetten fehlgeschlagen");
fs.writeFileSync(ziel, html);
console.log(`${ziel} (${Math.round(html.length / 1024)} KB)`);
