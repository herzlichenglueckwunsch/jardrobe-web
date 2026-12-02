/* =====================================================================
   BUCHVORSCHLÄGE – Standalone (läuft offline, auch per Doppelklick)
   Daten: daten.js (window.BUCHDATEN, erzeugt aus books.json)
   Zustand: localStorage "buchvorschlaege_v1" + Export/Import als JSON
   ===================================================================== */
(function () {
  "use strict";

  /* ---------- Spotify-Abo-Regeln: ZENTRAL hier pflegen ----------
     Stand: laut deiner Angabe (Dez. 2026), von mir NICHT geprüft – Spotify ändert das öfter.
     album:            Hörbücher, die als normales Album hochgeladen sind
                       true = unbegrenzt | "eingeschraenkt" = mit Werbung/Zufallswiedergabe | false
     hoerbuchStunden:  monatliches Kontingent im Spotify-Hörbuchkatalog (0 = keins, null = unbekannt) */
  const ABO_REGELN = {
    free:               { label: "Spotify Free",                         album: "eingeschraenkt", hoerbuchStunden: 0 },
    premium_individual: { label: "Premium Individual",                   album: true,  hoerbuchStunden: 12 },
    duo_family_haupt:   { label: "Premium Duo/Family (Hauptnutzer:in)",  album: true,  hoerbuchStunden: 12 },
    student:            { label: "Premium Student",                      album: true,  hoerbuchStunden: 0 },
    plus_addon:         { label: "Premium + Hörbücher+ (Add-on)",         album: true,  hoerbuchStunden: null },
  };
  const STATUS_TEXT = {
    spotify_album: "Spotify (Album)", spotify_hoerbuch: "Spotify-Hörbuch", spotify_kauf: "Spotify (Kauf)",
    kostenlos: "kostenlos", bibliothek: "Bibliothek", kauf: "nur Kauf", unklar: "ungeprüft",
  };
  const BUCH_STATUS = { gelesen: "gelesen/gehört", kein_interesse: "kein Interesse", spaeter: "später" };
  const KEY = "buchvorschlaege_v1";

  /* ---------- Daten ---------- */
  let DATEN = normDaten(window.BUCHDATEN || { buecher: [], sources: [], kategorien: [] });
  function normDaten(d) {
    if (!d || !Array.isArray(d.buecher)) throw new Error("Keine gültige books.json (Feld „buecher“ fehlt)");
    return { schema: d.schema || 1, demo: !!d.demo, hinweis: d.hinweis || "", erzeugt: d.erzeugt || "", kategorien: d.kategorien || [], sources: d.sources || [], buecher: d.buecher };
  }
  const buchById = () => new Map(DATEN.buecher.map((b) => [b.id, b]));
  let INDEX = buchById();

  /* ---------- Zustand ---------- */
  function standard() {
    return {
      schema: 1,
      abo: "premium_individual",
      kontingent: { monat: monatKey(new Date()), genutzt: 0 },
      rhythmus: { einheit: "tag", anzahl: 1 },
      quellen: {},              // { source_id: true/false } – fehlt = Vorgabe aus books.json
      status: {},               // { buch_id: "gelesen" | "kein_interesse" | "spaeter" }
      listen: [{ id: "vorgemerkt", name: "Vorgemerkt", ids: [] }],
      verlauf: [],              // [{ periode, ids: [] }]
      zeiger: null,             // Position im Archiv
      filter: {},
    };
  }
  function lade() {
    try {
      const roh = localStorage.getItem(KEY);
      return roh ? migriere(JSON.parse(roh)) : standard();
    } catch (e) { return standard(); }
  }
  /** Fehlende Felder ergänzen, unbekannte Felder NIE löschen (Kompatibilität) */
  function migriere(z) {
    const s = standard();
    for (const k of Object.keys(s)) if (z[k] === undefined) z[k] = s[k];
    if (!z.listen.some((l) => l.id === "vorgemerkt")) z.listen.unshift({ id: "vorgemerkt", name: "Vorgemerkt", ids: [] });
    return z;
  }
  let Z = lade();
  function speichere() {
    try { localStorage.setItem(KEY, JSON.stringify(Z)); }
    catch (e) { if (!speichere.gewarnt) { speichere.gewarnt = true; toast("Speichern im Browser hier nicht möglich – Stand mit Export sichern", 4000); } }
  }

  /* ---------- Helfer ---------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ""; } catch (e) { return ""; } };
  function pad(n) { return String(n).padStart(2, "0"); }
  function tagKey(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function monatKey(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
  function wochenStart(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
  function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function toast(t, ms = 2400) { const el = $("[data-toast]"); el.textContent = t; el.classList.add("an"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("an"), ms); }
  function download(name, text) {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type: "application/json" })), download: name });
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- Tagesverlauf (wie juutentach / ausjestellt) ---------- */
  const FARBEN = ["#e30613", "#82368c", "#dedc00", "#3aaa35", "#e6007e", "#009fe3", "#f39200", "#00a19a", "#312783", "#95c11f", "#a3195b", "#36a9e1"];
  function verlauf() {
    const d = new Date(), idx = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
    const A = FARBEN[(idx * 5) % 12], B = FARBEN[(hash("b" + idx) % 11 + 1 + (idx * 5) % 12) % 12];
    const r = document.documentElement.style;
    r.setProperty("--grad", `linear-gradient(180deg, ${A} 0%, #000 ${38 + hash("p" + idx) % 10}%, ${B} ${72 + hash("q" + idx) % 10}%, #3b3a3d 100%)`);
    r.setProperty("--rahmen", `linear-gradient(90deg, ${A}, #000, ${B})`);
    r.setProperty("--akzent", mischeHell(A));
    r.setProperty("--leiste-a", mischeDunkel(A)); r.setProperty("--leiste-b", mischeDunkel(B));
  }
  function lum(hex) { const n = parseInt(hex.slice(1), 16); return [16, 8, 0].map((s) => { let v = ((n >> s) & 255) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0); }
  function mix(a, b, t) { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); return "#" + [16, 8, 0].map((s) => Math.round(((pa >> s) & 255) + ((((pb >> s) & 255) - ((pa >> s) & 255)) * t)).toString(16).padStart(2, "0")).join(""); }
  function mischeHell(c) { let f = c; for (let t = .05; (lum(f) + .05) / .05 < 4.5 && t <= 1; t += .05) f = mix(c, "#ffffff", t); return f; }
  function mischeDunkel(c) { let f = c; for (let t = .05; (lum("#f6f6f6") + .05) / (lum(f) + .05) < 3 && t <= 1; t += .05) f = mix(c, "#000000", t); return f; }

  /* ---------- Quellen & Hörbarkeit ---------- */
  const quelleAn = (id) => (Z.quellen[id] !== undefined ? Z.quellen[id] : (DATEN.sources.find((s) => s.id === id) || { enabled: true }).enabled !== false);
  const buchAktiv = (b) => (b.recommendations || []).some((r) => quelleAn(r.source_id));
  const abo = () => ABO_REGELN[Z.abo] || ABO_REGELN.premium_individual;

  function kontingentRest() {
    const a = abo();
    if (a.hoerbuchStunden == null) return null;
    if (Z.kontingent.monat !== monatKey(new Date())) { Z.kontingent = { monat: monatKey(new Date()), genutzt: 0 }; speichere(); }
    return Math.max(0, a.hoerbuchStunden - (+Z.kontingent.genutzt || 0));
  }
  /** Bewertet einen Hör-Eintrag für mein Abo: { gratis: true/false/"vielleicht", grund } */
  function fuerMich(e) {
    const a = abo();
    switch (e.status) {
      case "kostenlos": return { gratis: true, grund: "frei verfügbar" };
      case "bibliothek": return { gratis: true, grund: "mit Bibliotheksausweis" };
      case "spotify_album":
        return a.album === true ? { gratis: true, grund: "im Abo, ohne Limit" } : a.album ? { gratis: "vielleicht", grund: "mit Einschränkungen" } : { gratis: false, grund: "nicht im Abo" };
      case "spotify_hoerbuch": {
        if (a.hoerbuchStunden === 0) return { gratis: false, grund: "dein Abo hat kein Hörbuch-Kontingent" };
        const rest = kontingentRest();
        if (rest == null) return { gratis: "vielleicht", grund: "Kontingent unbekannt" };
        if (e.hours == null) return { gratis: "vielleicht", grund: `Laufzeit unbekannt, noch ${rest} h frei` };
        return e.hours <= rest ? { gratis: true, grund: `passt ins Kontingent (${e.hours} von ${rest} h frei)` } : { gratis: false, grund: `zu lang fürs Restkontingent (${e.hours} h, frei: ${rest} h)` };
      }
      default: return { gratis: false, grund: e.status === "unklar" ? "noch nicht geprüft" : "kostenpflichtig" };
    }
  }
  const hoerEintraege = (b) => ["de", "en"].flatMap((sp) => ((b.listen || {})[sp] || []).map((e) => ({ ...e, sprache: sp })));
  const gratisFuerMich = (b) => hoerEintraege(b).some((e) => fuerMich(e).gratis === true);
  const stunden = (b) => { const h = hoerEintraege(b).map((e) => e.hours).filter((x) => x != null); return h.length ? Math.min(...h) : null; };

  /* ---------- Vorschlags-Rhythmus & Archiv ---------- */
  function periodeVon(d, einheit) {
    if (einheit === "woche") return "W:" + tagKey(wochenStart(d));
    if (einheit === "monat") return "M:" + monatKey(d);
    return "T:" + tagKey(d);
  }
  function vorherigePerioden(einheit, bis, anzahl) {
    const out = [], d = new Date();
    for (let i = 0; i < anzahl; i++) {
      const x = new Date(d.getFullYear(), d.getMonth() + (einheit === "monat" ? -i : 0), d.getDate() - (einheit === "tag" ? i : einheit === "woche" ? 7 * i : 0));
      const p = periodeVon(x, einheit);
      if (p === bis) break;
      out.unshift(p);
    }
    return out;
  }
  let zieheFuerHeute = () => false;
  /** Fehlende Perioden bis heute auffüllen (Rückstand bis max. 30 Perioden), stabil & reproduzierbar */
  function fuelleVerlauf() {
    const { einheit, anzahl } = Z.rhythmus;
    const jetzt = periodeVon(new Date(), einheit);
    const soll = Math.max(1, +anzahl || 1);
    const letzterEintrag = Z.verlauf[Z.verlauf.length - 1];
    const letzte = letzterEintrag ? letzterEintrag.periode : null;
    // gleiche Periode: nur auffüllen, falls die Anzahl erhöht wurde
    const nichtsZuTun = letzte === jetzt && letzterEintrag.ids.length >= soll;
    // Erststart: kleiner Rückstand zum Reinkommen, sonst nur verpasste Perioden nachholen
    const START = { tag: 7, woche: 4, monat: 3 }[einheit] || 7;
    const neu = letzte === jetzt ? [] : letzte && letzte[0] === jetzt[0] ? vorherigePerioden(einheit, letzte, 30) : !letzte ? vorherigePerioden(einheit, null, START) : [jetzt];
    const gezeigt = new Set(Z.verlauf.flatMap((v) => v.ids));
    const zeigerVorher = Z.zeiger;
    for (const id of Object.keys(Z.status)) if (Z.status[id] === "spaeter") gezeigt.delete(id);
    const ziehe = (p, n) => {
      const pool = DATEN.buecher.filter((b) => buchAktiv(b) && !gezeigt.has(b.id) && !["gelesen", "kein_interesse"].includes(Z.status[b.id]));
      pool.sort((a, b) => hash(a.id + p) - hash(b.id + p));
      const ids = pool.slice(0, n).map((b) => b.id);
      ids.forEach((id) => { gezeigt.add(id); if (Z.status[id] === "spaeter") delete Z.status[id]; });
      return ids;
    };
    zieheFuerHeute = () => {
      const l = Z.verlauf[Z.verlauf.length - 1];
      const ids = ziehe(jetzt, 1);
      if (!ids.length) return false;
      if (l && l.periode === jetzt) l.ids.push(...ids); else Z.verlauf.push({ periode: jetzt, ids });
      return true;
    };
    if (letzte === jetzt) letzterEintrag.ids.push(...ziehe(jetzt, soll - letzterEintrag.ids.length));
    if (nichtsZuTun) { Z.zeiger = zeigerVorher; return false; }
    for (const p of neu) Z.verlauf.push({ periode: p, ids: ziehe(p, soll) });
    Z.zeiger = null;
    speichere();
    return true;
  }
  const archiv = () => Z.verlauf.flatMap((v) => v.ids.map((id) => ({ periode: v.periode, id }))).filter((x) => INDEX.has(x.id));
  function periodeText(p) {
    const [art, wert] = [p[0], p.slice(2)];
    const heute = periodeVon(new Date(), Z.rhythmus.einheit);
    if (p === heute) return art === "T" ? "Heute" : art === "W" ? "Diese Woche" : "Diesen Monat";
    const [y, m, d] = wert.split("-").map(Number);
    if (art === "M") return new Date(y, m - 1, 1).toLocaleDateString("de-DE", { month: "long", year: "numeric" });
    const dt = new Date(y, m - 1, d).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" });
    return art === "W" ? "Woche ab " + dt : dt;
  }

  /* ---------- Listen ---------- */
  const liste = (id) => Z.listen.find((l) => l.id === id);
  const inListe = (lid, bid) => !!(liste(lid) && liste(lid).ids.includes(bid));
  function zuListe(lid, bid, an) {
    const l = liste(lid); if (!l) return;
    const da = l.ids.includes(bid);
    if (an === undefined) an = !da;
    if (an && !da) l.ids.push(bid);
    if (!an && da) l.ids = l.ids.filter((x) => x !== bid);
  }

  /* ---------- Bausteine ---------- */
  function coverHTML(b) {
    const url = safeUrl(b.cover);
    return `<div class="cover">${url ? `<img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span>${esc((b.title_de || b.title).slice(0, 40))}</span>`}</div>`;
  }
  function hoerHTML(b) {
    const es = hoerEintraege(b);
    if (!es.length) return `<span class="klein">Keine Hörfassung erfasst.</span>`;
    return es.map((e) => {
      const f = fuerMich(e), url = safeUrl(e.url);
      const txt = `${e.sprache.toUpperCase()} · ${STATUS_TEXT[e.status] || e.status}${e.hours != null ? ` · ${e.hours} h` : ""}${f.gratis === true ? " · für dich gratis" : ""}`;
      const titel = `${f.grund}${e.checked ? ` · geprüft ${e.checked}` : ""}`;
      return url ? `<a class="st st-${esc(e.status)} ${f.gratis === true ? "gratis" : ""}" href="${esc(url)}" target="_blank" rel="noopener" title="${esc(titel)}">${esc(txt)} ↗</a>`
                 : `<span class="st st-${esc(e.status)} ${f.gratis === true ? "gratis" : ""}" title="${esc(titel)}">${esc(txt)}</span>`;
    }).join("");
  }
  function empfHTML(b) {
    return `<ul>${(b.recommendations || []).map((r) => {
      const q = DATEN.sources.find((s) => s.id === r.source_id);
      const url = safeUrl(r.episode_url);
      const folge = r.episode_title ? (url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(r.episode_title)}</a>` : esc(r.episode_title)) : "";
      return `<li>${esc(r.person || "unbekannt")} · <span class="klein">${esc(q ? q.name : r.source_id)}${r.type ? " · " + esc(r.type.replace("_", " ")) : ""}${r.date ? " · " + esc(r.date) : ""}</span>${folge ? `<br>↳ ${folge}` : ""}</li>`;
    }).join("")}</ul>`;
  }
  function karteHTML(b, periode) {
    const st = Z.status[b.id];
    const jahr = [b.year, b.year_de && b.year_de !== b.year ? `DE ${b.year_de}` : ""].filter(Boolean).join(" · ");
    return `<article class="karte" data-karte="${esc(b.id)}">
      <div class="karte-kopf">${coverHTML(b)}
        <div>
          ${periode ? `<div class="klein">${esc(periodeText(periode))}${st ? `<span class="status-band">${esc(BUCH_STATUS[st])}</span>` : ""}</div>` : ""}
          <h2 class="titel">${esc(b.title_de || b.title)}</h2>
          ${b.title_de && b.title_de !== b.title ? `<div class="titel-de">${esc(b.title)}</div>` : ""}
          <div class="meta">${esc((b.authors || []).join(", "))}${jahr ? " · " + esc(jahr) : ""}</div>
          <div class="chips">${(b.categories || []).map((c) => `<span class="chip">${esc(c)}</span>`).join("")}${(b.tags || []).map((t) => `<span class="chip">#${esc(t)}</span>`).join("")}</div>
        </div>
      </div>
      <div class="text"><p>${esc(b.summary)}</p>${b.context ? `<p><b>Einordnung</b>${esc(b.context)}</p>` : ""}</div>
      <div class="empf"><b class="hand">Empfohlen von</b>${empfHTML(b)}</div>
      <div class="hoeren">${hoerHTML(b)}</div>
      <div class="aktionen">
        <button class="bt ${inListe("vorgemerkt", b.id) ? "an" : ""}" data-akt="vormerken" data-id="${esc(b.id)}" aria-pressed="${inListe("vorgemerkt", b.id)}">vormerken</button>
        <select class="bt" data-akt-liste="${esc(b.id)}" aria-label="In Liste legen"><option value="">in Liste …</option>${Z.listen.map((l) => `<option value="${esc(l.id)}">${inListe(l.id, b.id) ? "✓ " : ""}${esc(l.name)}</option>`).join("")}<option value="__neu">+ neue Liste</option></select>
        ${Object.entries(BUCH_STATUS).map(([k, t]) => `<button class="bt ${st === k ? "an" : ""}" data-akt="status" data-wert="${k}" data-id="${esc(b.id)}" aria-pressed="${st === k}">${t}</button>`).join("")}
      </div>
    </article>`;
  }

  /* ---------- Ansicht: Vorschlag + Archiv ---------- */
  function viewVorschlag() {
    const a = archiv();
    if (!a.length) return `<div class="tafel"><p class="leer">Keine Bücher in den aktiven Quellen. Unter Einstellungen Quellen einschalten oder books.json laden.</p></div>`;
    if (Z.zeiger == null || Z.zeiger >= a.length) Z.zeiger = a.length - 1;
    const x = a[Z.zeiger], b = INDEX.get(x.id);
    const einheit = { tag: "Tag", woche: "Woche", monat: "Monat" }[Z.rhythmus.einheit];
    return `<h1 class="leiste">Dein Vorschlag</h1>
      <div class="navi">
        <button class="bt" data-akt="zurueck" ${Z.zeiger === 0 ? "disabled" : ""} aria-label="Älterer Vorschlag">‹ älter</button>
        <span class="wo">${Z.zeiger + 1} / ${a.length} · ${Z.rhythmus.anzahl} pro ${einheit}<br>wischen oder ← → </span>
        ${Z.zeiger === a.length - 1 ? `<button class="bt" data-akt="vor" aria-label="Nächsten Vorschlag vorziehen">noch einer ›</button>` : `<button class="bt" data-akt="vor" aria-label="Neuerer Vorschlag">neuer ›</button>`}
      </div>
      <div class="buehne" data-buehne>${karteHTML(b, x.periode)}</div>`;
  }

  /* ---------- Ansicht: Übersicht ---------- */
  function filterOptionen() {
    const personen = new Set(), quellen = new Set(), kat = new Set(DATEN.kategorien);
    DATEN.buecher.forEach((b) => { (b.recommendations || []).forEach((r) => { personen.add(r.person); quellen.add(r.source_id); }); (b.categories || []).forEach((c) => kat.add(c)); });
    return { personen: [...personen].filter(Boolean).sort(), quellen: [...quellen], kat: [...kat] };
  }
  function gefiltert() {
    const f = Z.filter, q = (f.suche || "").toLowerCase().trim();
    let l = DATEN.buecher.filter((b) => buchAktiv(b));
    if (q) l = l.filter((b) => [b.title, b.title_de, b.original_title, ...(b.authors || []), ...(b.tags || []), ...(b.categories || [])].join(" ").toLowerCase().includes(q));
    if (f.kat) l = l.filter((b) => (b.categories || []).includes(f.kat));
    if (f.quelle) l = l.filter((b) => (b.recommendations || []).some((r) => r.source_id === f.quelle));
    if (f.person) l = l.filter((b) => (b.recommendations || []).some((r) => r.person === f.person));
    if (f.sprache === "de") l = l.filter((b) => !!b.title_de || ((b.listen || {}).de || []).length);
    if (f.sprache === "en") l = l.filter((b) => ((b.listen || {}).en || []).length);
    if (f.jahrVon) l = l.filter((b) => (b.year || 0) >= +f.jahrVon);
    if (f.jahrBis) l = l.filter((b) => (b.year || 0) <= +f.jahrBis);
    if (f.gratis) l = l.filter(gratisFuerMich);
    if (f.maxStunden) l = l.filter((b) => { const h = stunden(b); return h != null && h <= +f.maxStunden; });
    if (f.status) l = l.filter((b) => (f.status === "offen" ? !Z.status[b.id] : Z.status[b.id] === f.status));
    const sort = f.sort || "titel";
    const titel = (b) => (b.title_de || b.title || "").toLowerCase();
    const letzte = (b) => Math.max(0, ...(b.recommendations || []).map((r) => Date.parse(r.date) || 0));
    l.sort(sort === "jahr" ? (a, b) => (b.year || 0) - (a.year || 0)
      : sort === "empf" ? (a, b) => (b.recommendations || []).length - (a.recommendations || []).length || titel(a).localeCompare(titel(b))
      : sort === "neu" ? (a, b) => letzte(b) - letzte(a)
      : (a, b) => titel(a).localeCompare(titel(b), "de"));
    return l;
  }
  function viewUebersicht() {
    const o = filterOptionen(), f = Z.filter;
    const sel = (name, label, opts) => `<label class="feld">${label}<select data-filter="${name}"><option value="">alle</option>${opts.map(([v, t]) => `<option value="${esc(v)}" ${f[name] === v ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
    const l = gefiltert();
    const detail = f.detail && INDEX.get(f.detail);
    return `<h1 class="leiste">Übersicht</h1>
      ${detail ? `<div class="tafel"><div class="reihe" style="justify-content:space-between"><b class="hand" style="font-size:22px">Details</b><button class="bt klein" data-akt="detailZu">schließen ×</button></div>${karteHTML(detail)}</div>` : ""}
      <div class="tafel">
        <label class="feld">Suche<input type="search" data-filter="suche" value="${esc(f.suche || "")}" placeholder="Titel, Autor:in, Thema"></label>
        <details class="mehr" ${Object.keys(f).some((k) => !["suche", "detail"].includes(k)) ? "open" : ""}><summary>Filter & Sortierung${Object.keys(f).filter((k) => !["suche", "detail"].includes(k)).length ? ` (${Object.keys(f).filter((k) => !["suche", "detail"].includes(k)).length} aktiv)` : ""}</summary>
        <div class="filter">
          ${sel("kat", "Kategorie", o.kat.map((k) => [k, k]))}
          ${sel("quelle", "Quelle", o.quellen.map((id) => [id, (DATEN.sources.find((s) => s.id === id) || {}).name || id]))}
          ${sel("person", "Person", o.personen.map((p) => [p, p]))}
          ${sel("sprache", "Sprache", [["de", "Deutsch"], ["en", "Englisch"]])}
          ${sel("status", "Status", [["offen", "offen"], ["gelesen", "gelesen/gehört"], ["spaeter", "später"], ["kein_interesse", "kein Interesse"]])}
          <label class="feld">Jahr von<input type="number" data-filter="jahrVon" value="${esc(f.jahrVon || "")}" inputmode="numeric"></label>
          <label class="feld">Jahr bis<input type="number" data-filter="jahrBis" value="${esc(f.jahrBis || "")}" inputmode="numeric"></label>
          <label class="feld">max. Laufzeit (h)<input type="number" data-filter="maxStunden" value="${esc(f.maxStunden || "")}" min="1"></label>
          ${sel("sort", "Sortierung", [["titel", "Titel A–Z"], ["jahr", "Jahr (neu zuerst)"], ["neu", "zuletzt empfohlen"], ["empf", "meiste Empfehlungen"]])}
          <label class="feld">Hörbar<span class="reihe" style="gap:6px;align-items:center"><input type="checkbox" data-filter="gratis" ${f.gratis ? "checked" : ""} style="width:auto"> für mich gratis</span></label>
        </div>
        <div class="reihe" style="margin-top:8px"><button class="bt klein" data-akt="filterReset">Filter zurücksetzen</button></div>
        </details>
      </div>
      <p class="treffer" data-treffer>${l.length} von ${DATEN.buecher.length} Büchern</p>
      <div class="gitter" data-gitter>${gitterHTML(l)}</div>`;
  }
  function gitterHTML(l) {
    if (!l.length) return `<p class="leer">Nichts gefunden.</p>`;
    return l.map((b) => {
      const st = Z.status[b.id];
      const gratis = gratisFuerMich(b);
      return `<button class="zeile ${st === "gelesen" ? "erledigt" : ""}" data-akt="detail" data-id="${esc(b.id)}">
        <b>${esc(b.title_de || b.title)}</b>${gratis ? `<span class="st st-spotify_album gratis">gratis</span>` : `<span class="st st-unklar">${esc(st ? BUCH_STATUS[st] : (b.categories || [])[0] || "")}</span>`}
        <small>${esc((b.authors || []).join(", "))} · ${esc(b.year || "")} · ${(b.recommendations || []).length} Empf.${inListe("vorgemerkt", b.id) ? " · ★" : ""}</small>
      </button>`;
    }).join("");
  }

  /* ---------- Ansicht: Listen ---------- */
  function viewListen() {
    const aktiv = DATEN.buecher.filter(buchAktiv);
    const offen = aktiv.filter((b) => !Z.status[b.id]).length;
    const gelesen = aktiv.filter((b) => Z.status[b.id] === "gelesen").length;
    return `<h1 class="leiste">Listen</h1>
      <div class="tafel"><div class="statistik">
        <div class="zahl"><b>${offen}</b>noch offen</div>
        <div class="zahl"><b>${gelesen}</b>gelesen/gehört</div>
        <div class="zahl"><b>${aktiv.filter((b) => Z.status[b.id] === "spaeter").length}</b>später</div>
        <div class="zahl"><b>${aktiv.filter((b) => Z.status[b.id] === "kein_interesse").length}</b>kein Interesse</div>
        <div class="zahl"><b>${archiv().length}</b>schon vorgeschlagen</div>
      </div></div>
      ${Z.listen.map((l) => {
        const bs = l.ids.map((id) => INDEX.get(id)).filter(Boolean);
        const durch = bs.filter((b) => Z.status[b.id] === "gelesen").length;
        const pct = bs.length ? Math.round((durch / bs.length) * 100) : 0;
        return `<section class="tafel liste" data-liste="${esc(l.id)}">
          <div class="liste-kopf"><h3>${esc(l.name)}</h3><span class="klein">${durch} durch · ${bs.length - durch} offen</span>
            ${l.id !== "vorgemerkt" ? `<span><button class="bt klein" data-akt="listeUmbenennen" data-id="${esc(l.id)}">umbenennen</button> <button class="bt klein" data-akt="listeLoeschen" data-id="${esc(l.id)}">löschen</button></span>` : ""}</div>
          <div class="balken" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Fortschritt ${esc(l.name)}"><i style="width:${pct}%"></i></div>
          <ol class="eintraege">${bs.map((b, i) => `<li class="eintrag ${Z.status[b.id] === "gelesen" ? "erledigt" : ""}" draggable="true" data-eintrag="${esc(b.id)}">
              <span class="griff" aria-hidden="true">⠿</span>
              <span><b>${esc(b.title_de || b.title)}</b><br><span class="klein" style="color:#333">${esc((b.authors || []).join(", "))}</span></span>
              <span class="reihe" style="gap:4px">
                <button class="bt klein" data-akt="hoch" data-liste="${esc(l.id)}" data-id="${esc(b.id)}" ${i === 0 ? "disabled" : ""} aria-label="nach oben">↑</button>
                <button class="bt klein" data-akt="runter" data-liste="${esc(l.id)}" data-id="${esc(b.id)}" ${i === bs.length - 1 ? "disabled" : ""} aria-label="nach unten">↓</button>
                <button class="bt klein" data-akt="raus" data-liste="${esc(l.id)}" data-id="${esc(b.id)}" aria-label="aus Liste entfernen">×</button>
              </span></li>`).join("") || `<li class="leer">Noch leer – im Vorschlag oder in der Übersicht Bücher hinzufügen.</li>`}</ol>
        </section>`;
      }).join("")}
      <form class="tafel reihe" data-form="neueListe"><label class="feld">Neue Liste<input type="text" name="name" required placeholder="z. B. Ökonomie-Grundlagen"></label><button class="bt">anlegen</button></form>`;
  }

  /* ---------- Ansicht: Einstellungen ---------- */
  function viewEinstellungen() {
    const rest = kontingentRest(), a = abo();
    return `<h1 class="leiste">Einstellungen</h1><div class="raster zwei">
      <section class="tafel"><h2>Spotify-Abo</h2>
        <label class="feld">Mein Abo<select data-set="abo">${Object.entries(ABO_REGELN).map(([k, v]) => `<option value="${k}" ${Z.abo === k ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select></label>
        <p class="klein" style="margin-top:8px">Albums: ${a.album === true ? "unbegrenzt" : a.album ? "eingeschränkt" : "nein"} · Hörbuch-Kontingent: ${a.hoerbuchStunden == null ? "unbekannt – in app.js → ABO_REGELN eintragen" : a.hoerbuchStunden + " h/Monat"}</p>
        ${a.hoerbuchStunden ? `<label class="feld" style="margin-top:8px">Diesen Monat schon gehört (h)<input type="number" min="0" step="0.5" data-set="genutzt" value="${esc(Z.kontingent.genutzt)}"></label><p class="klein">Noch frei: ${rest} h</p>` : ""}
        <p class="klein" style="margin-top:8px">Regeln laut deiner Angabe, nicht von mir geprüft. Spotify ändert sie öfter → zentral in <code>app.js</code> (ABO_REGELN).</p>
      </section>
      <section class="tafel"><h2>Rhythmus</h2>
        <div class="reihe">
          <label class="feld">Vorschlag pro<select data-set="einheit">${[["tag", "Tag"], ["woche", "Woche"], ["monat", "Monat"]].map(([v, t]) => `<option value="${v}" ${Z.rhythmus.einheit === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>
          <label class="feld">Anzahl<input type="number" min="1" max="10" data-set="anzahl" value="${esc(Z.rhythmus.anzahl)}"></label>
        </div>
        <p class="klein" style="margin-top:8px">Verpasste Tage/Wochen werden nachgeholt (bis zu 30), du kannst sie im Archiv durchwischen.</p>
      </section>
      <section class="tafel"><h2>Quellen</h2>
        ${DATEN.sources.map((s) => {
          const n = DATEN.buecher.filter((b) => (b.recommendations || []).some((r) => r.source_id === s.id)).length;
          return `<label class="reihe" style="gap:8px;align-items:center;margin:6px 0"><input type="checkbox" data-quelle="${esc(s.id)}" ${quelleAn(s.id) ? "checked" : ""}> <span>${esc(s.name)} <span class="klein">· ${n} Bücher${s.notiz ? " · " + esc(s.notiz) : ""}</span></span></label>`;
        }).join("")}
      </section>
      <section class="tafel"><h2>Daten</h2>
        <p class="klein">Bücher: ${DATEN.buecher.length} · erzeugt ${esc(DATEN.erzeugt || "?")}${DATEN.demo ? " · Startliste/Demo" : ""}</p>
        <div class="reihe" style="margin-top:8px">
          <label class="bt">books.json laden<input type="file" accept=".json,application/json" data-datei="buecher" hidden></label>
        </div>
        <p class="klein" style="margin:12px 0 4px">Dein Stand (Listen, Status, Verlauf):</p>
        <div class="reihe">
          <button class="bt" data-akt="export">exportieren</button>
          <label class="bt">importieren<input type="file" accept=".json,application/json" data-datei="zustand" hidden></label>
          <button class="bt" data-akt="reset">zurücksetzen</button>
        </div>
      </section>
    </div>`;
  }

  /* ---------- Router & Rendern ---------- */
  let ansicht = "vorschlag";
  function rendern() {
    ansicht = (location.hash.slice(1) || "vorschlag");
    if (!["vorschlag", "uebersicht", "listen", "einstellungen"].includes(ansicht)) ansicht = "vorschlag";
    $$(".nav a").forEach((a) => a.classList.toggle("aktiv", a.dataset.r === ansicht));
    const demo = $("[data-demo]");
    demo.hidden = !DATEN.demo; demo.textContent = DATEN.demo ? DATEN.hinweis : "";
    $("[data-view]").innerHTML = { vorschlag: viewVorschlag, uebersicht: viewUebersicht, listen: viewListen, einstellungen: viewEinstellungen }[ansicht]();
    speichere();
  }
  function nurGitter() {
    const l = gefiltert();
    $("[data-gitter]").innerHTML = gitterHTML(l);
    $("[data-treffer]").textContent = `${l.length} von ${DATEN.buecher.length} Büchern`;
  }
  function blaettern(richtung) {
    const n = archiv().length, jetzt = Z.zeiger ?? n - 1;
    if (richtung > 0 && jetzt >= n - 1) {           // am neuesten: nächsten Vorschlag vorziehen
      if (zieheFuerHeute()) { Z.zeiger = archiv().length - 1; rendern(); toast("Nächster Vorschlag vorgezogen"); }
      else toast("Alle Bücher sind durch – neue kommen mit der nächsten books.json");
      return;
    }
    const ziel = Math.min(n - 1, Math.max(0, jetzt + richtung));
    if (ziel === Z.zeiger) return;
    Z.zeiger = ziel; rendern();
  }

  /* ---------- Aktionen ---------- */
  const AKT = {
    zurueck: () => blaettern(-1),
    vor: () => blaettern(1),
    vormerken: (el) => { zuListe("vorgemerkt", el.dataset.id); toast(inListe("vorgemerkt", el.dataset.id) ? "Vorgemerkt ★" : "Nicht mehr vorgemerkt"); rendern(); },
    status: (el) => {
      const id = el.dataset.id, w = el.dataset.wert;
      if (Z.status[id] === w) delete Z.status[id]; else Z.status[id] = w;
      if (Z.status[id] === "gelesen") toast("Stark – als gelesen/gehört markiert");
      rendern();
    },
    detail: (el) => { Z.filter.detail = el.dataset.id; rendern(); window.scrollTo(0, 0); },
    detailZu: () => { delete Z.filter.detail; rendern(); },
    filterReset: () => { Z.filter = {}; rendern(); },
    hoch: (el) => verschiebe(el.dataset.liste, el.dataset.id, -1),
    runter: (el) => verschiebe(el.dataset.liste, el.dataset.id, 1),
    raus: (el) => { zuListe(el.dataset.liste, el.dataset.id, false); rendern(); },
    listeUmbenennen: (el) => { const l = liste(el.dataset.id); const n = prompt("Neuer Name", l.name); if (n && n.trim()) { l.name = n.trim(); rendern(); } },
    listeLoeschen: (el) => { if (confirm("Liste löschen? (Bücher bleiben erhalten)")) { Z.listen = Z.listen.filter((l) => l.id !== el.dataset.id); rendern(); } },
    export: () => download(`buchvorschlaege-stand-${tagKey(new Date())}.json`, JSON.stringify({ app: "buchvorschlaege", exportiert: new Date().toISOString(), zustand: Z }, null, 2)),
    reset: () => { if (confirm("Listen, Status und Verlauf wirklich löschen?")) { Z = standard(); fuelleVerlauf(); rendern(); toast("Zurückgesetzt"); } },
  };
  function verschiebe(lid, bid, d) {
    const l = liste(lid), i = l.ids.indexOf(bid), j = i + d;
    if (i < 0 || j < 0 || j >= l.ids.length) return;
    [l.ids[i], l.ids[j]] = [l.ids[j], l.ids[i]];
    rendern();
    const k = $(`[data-liste="${CSS.escape(lid)}"] [data-akt="${d < 0 ? "hoch" : "runter"}"][data-id="${CSS.escape(bid)}"]`);
    if (k && !k.disabled) k.focus();
  }

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-akt]");
    if (el && AKT[el.dataset.akt]) { e.preventDefault(); AKT[el.dataset.akt](el); }
  });
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.matches("[data-akt-liste]")) {
      let lid = t.value; const bid = t.dataset.aktListe;
      if (!lid) return;
      if (lid === "__neu") { const n = prompt("Name der neuen Liste"); if (!n || !n.trim()) { t.value = ""; return; } lid = uid(); Z.listen.push({ id: lid, name: n.trim(), ids: [] }); }
      zuListe(lid, bid); toast(inListe(lid, bid) ? `In „${liste(lid).name}“` : `Aus „${liste(lid).name}“ entfernt`); rendern(); return;
    }
    if (t.matches("[data-filter]")) {
      const k = t.dataset.filter;
      if (t.type === "checkbox") { if (t.checked) Z.filter[k] = true; else delete Z.filter[k]; }
      else if (t.value) Z.filter[k] = t.value; else delete Z.filter[k];
      speichere(); nurGitter(); return;
    }
    if (t.matches("[data-quelle]")) { Z.quellen[t.dataset.quelle] = t.checked; fuelleVerlauf(); rendern(); toast(t.checked ? "Quelle an" : "Quelle aus"); return; }
    if (t.matches("[data-set]")) {
      const k = t.dataset.set;
      if (k === "abo") Z.abo = t.value;
      if (k === "genutzt") Z.kontingent = { monat: monatKey(new Date()), genutzt: Math.max(0, +t.value || 0) };
      if (k === "einheit") Z.rhythmus.einheit = t.value;
      if (k === "anzahl") Z.rhythmus.anzahl = Math.min(10, Math.max(1, +t.value || 1));
      if (k === "einheit" || k === "anzahl") fuelleVerlauf();
      rendern(); return;
    }
    if (t.matches("[data-datei]") && t.files[0]) {
      const art = t.dataset.datei;
      t.files[0].text().then((txt) => {
        const obj = JSON.parse(txt);
        if (art === "buecher") { DATEN = normDaten(obj); INDEX = buchById(); fuelleVerlauf(); toast(`${DATEN.buecher.length} Bücher geladen`); }
        else {
          if (!obj || obj.app !== "buchvorschlaege" || !obj.zustand) throw new Error("keine Buchvorschläge-Sicherung");
          Z = migriere(obj.zustand); toast("Stand importiert");
        }
        rendern();
      }).catch((err) => toast("Fehler: " + err.message, 4000));
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.matches('[data-filter="suche"]')) { const v = e.target.value; if (v) Z.filter.suche = v; else delete Z.filter.suche; speichere(); nurGitter(); }
  });
  document.addEventListener("submit", (e) => {
    const f = e.target.closest('[data-form="neueListe"]');
    if (!f) return;
    e.preventDefault();
    const n = new FormData(f).get("name").trim();
    if (n) { Z.listen.push({ id: uid(), name: n, ids: [] }); rendern(); toast("Liste angelegt"); }
  });
  document.addEventListener("keydown", (e) => {
    if (ansicht !== "vorschlag" || e.target.matches("input, select, textarea")) return;
    if (e.key === "ArrowLeft") blaettern(-1);
    if (e.key === "ArrowRight") blaettern(1);
  });

  /* Wischen (Touch/Maus): links = neuer, rechts = älter */
  let start = null;
  document.addEventListener("pointerdown", (e) => {
    const k = e.target.closest(".buehne .karte");
    if (!k || e.target.closest("button, select, a, input")) return;
    start = { x: e.clientX, y: e.clientY, k };
    k.classList.add("zieht");
  });
  document.addEventListener("pointermove", (e) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > Math.abs(e.clientY - start.y)) start.k.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`;
  });
  const ende = (e) => {
    if (!start) return;
    const dx = e.clientX - start.x, k = start.k;
    start = null;
    k.classList.remove("zieht"); k.style.transform = "";
    if (Math.abs(dx) > 60) blaettern(dx < 0 ? 1 : -1);
  };
  document.addEventListener("pointerup", ende);
  document.addEventListener("pointercancel", ende);

  /* Drag & Drop in Listen */
  let zieh = null;
  document.addEventListener("dragstart", (e) => {
    const li = e.target.closest("[data-eintrag]"); if (!li) return;
    zieh = { id: li.dataset.eintrag, liste: li.closest("[data-liste]").dataset.liste };
    li.classList.add("zieh"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", zieh.id);
  });
  document.addEventListener("dragover", (e) => {
    const li = e.target.closest("[data-eintrag]");
    if (!zieh || !li || li.closest("[data-liste]").dataset.liste !== zieh.liste) return;
    e.preventDefault(); $$(".eintrag.ueber").forEach((x) => x.classList.remove("ueber")); li.classList.add("ueber");
  });
  document.addEventListener("drop", (e) => {
    const li = e.target.closest("[data-eintrag]");
    if (!zieh || !li) return;
    e.preventDefault();
    const l = liste(zieh.liste), von = l.ids.indexOf(zieh.id), nach = l.ids.indexOf(li.dataset.eintrag);
    if (von >= 0 && nach >= 0 && von !== nach) { l.ids.splice(von, 1); l.ids.splice(nach, 0, zieh.id); }
    zieh = null; rendern();
  });
  document.addEventListener("dragend", () => { zieh = null; $$(".zieh, .ueber").forEach((x) => x.classList.remove("zieh", "ueber")); });

  /* ---------- Start ---------- */
  verlauf();
  fuelleVerlauf();
  window.addEventListener("hashchange", () => { rendern(); window.scrollTo(0, 0); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && fuelleVerlauf()) rendern(); });
  rendern();
  // Für Tests: Abo-Regeln und Helfer von außen prüfbar
  window.__buch = { ABO_REGELN, fuerMich, gratisFuerMich, zustand: () => Z, daten: () => DATEN };
})();
