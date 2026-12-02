/* Smoke-Test Buchvorschläge (Standalone, läuft über file:// ohne Server)
   Start: npm run test:buch */
const { chromium, devices } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const { execFileSync } = require('child_process');

const ORDNER = path.join(__dirname, '../buchvorschlaege');
const URL_ = 'file://' + path.join(ORDNER, 'index.html');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'buch-'));

// Testdaten mit allen Hörstatus-Arten (nur für den Test, nicht ausgeliefert)
const testDaten = {
  schema: 1, erzeugt: '2026-12-01', demo: false, kategorien: ['Ökonomie'],
  sources: [{ id: 'q1', name: 'Quelle 1', enabled: true }, { id: 'q2', name: 'Quelle 2', enabled: false }],
  buecher: [
    { id: 'album', title: 'Album Buch', authors: ['A'], year: 2020, summary: 's', categories: ['Ökonomie'], recommendations: [{ source_id: 'q1', person: 'P1', type: 'erwähnt' }], listen: { de: [{ platform: 'spotify', status: 'spotify_album', hours: 9 }] } },
    { id: 'kurz', title: 'Kurzes Hörbuch', authors: ['B'], year: 2021, summary: 's', categories: ['Ökonomie'], recommendations: [{ source_id: 'q1', person: 'P2', type: 'salon' }], listen: { de: [{ platform: 'spotify', status: 'spotify_hoerbuch', hours: 6 }] } },
    { id: 'lang', title: 'Langes Hörbuch', authors: ['C'], year: 2022, summary: 's', categories: ['Ökonomie'], recommendations: [{ source_id: 'q1', person: 'P2', type: 'erwähnt' }], listen: { en: [{ platform: 'spotify', status: 'spotify_hoerbuch', hours: 10 }] } },
    { id: 'frei', title: 'Freies Buch', authors: ['D'], year: 1867, summary: 's', categories: ['Ökonomie'], recommendations: [{ source_id: 'q1', person: 'P3' }], listen: { de: [{ platform: 'librivox', status: 'kostenlos', hours: 30 }] } },
    { id: 'kauf', title: 'Kaufbuch', authors: ['E'], year: 2023, summary: 's', categories: ['Ökonomie'], recommendations: [{ source_id: 'q2', person: 'P4' }], listen: { de: [{ platform: 'spotify', status: 'spotify_kauf', hours: 5 }] } },
  ],
};
fs.writeFileSync(path.join(tmp, 'test-books.json'), JSON.stringify(testDaten));

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], acceptDownloads: true });
  const p = await ctx.newPage();
  const fehler = [];
  p.on('pageerror', (e) => fehler.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') fehler.push('console: ' + m.text()); });
  p.on('dialog', (d) => d.accept(d.type() === 'prompt' ? 'Meine Liste' : undefined));
  const step = async (n, fn) => { try { await fn(); console.log('✓', n); } catch (e) { console.log('✗', n, '-', e.message.split('\n')[0]); fehler.push(n); } };
  // echte Touch-Ereignisse wie am Handy; oben auf der Karte (Knöpfe nehmen Wischen absichtlich nicht an)
  let cdp, wisch;
  const geh = async (r) => { await p.evaluate((h) => { location.hash = h; }, r); await p.waitForTimeout(150); };

  await p.goto(URL_); await p.waitForSelector('.karte');
  await step('Startet offline per file:// mit Vorschlag und Demo-Hinweis', async () => {
    if (!(await p.isVisible('[data-demo]'))) throw new Error('Demo-Hinweis fehlt');
    if ((await p.$$('.karte')).length !== 1) throw new Error('nicht genau 1 Karte');
    const wo = await p.textContent('.navi .wo');
    if (!wo.startsWith('7 / 7')) throw new Error('Erststart sollte 7 Tage Rückstand haben: ' + wo);
  });
  await step('Rückstand: verpasste Tage werden nachgeholt', async () => {
    await p.evaluate(() => {
      const z = JSON.parse(localStorage.getItem('buchvorschlaege_v1'));
      const d = new Date(); d.setDate(d.getDate() - 4);
      const k = `T:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      z.verlauf = [{ periode: k, ids: [z.verlauf[0].ids[0]] }]; localStorage.setItem('buchvorschlaege_v1', JSON.stringify(z));
    });
    await p.reload(); await p.waitForSelector('.karte');
    const wo = await p.textContent('.navi .wo');
    if (!wo.startsWith('5 / 5')) throw new Error(wo);
  });
  await step('Archiv: Pfeiltasten und Wischen', async () => {
    const t0 = await p.textContent('.titel');
    await p.keyboard.press('ArrowLeft'); const t1 = await p.textContent('.titel');
    if (t0 === t1 || !(await p.textContent('.navi .wo')).startsWith('4 / 5')) throw new Error('Pfeil links');
    cdp = await ctx.newCDPSession(p);
    wisch = async (von, bis) => {
      const box = await p.locator('.karte').boundingBox(), y = box.y + 30;
      const t = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      await t('touchStart', box.x + von); for (let i = 1; i <= 8; i++) await t('touchMove', box.x + von + ((bis - von) * i) / 8); await t('touchEnd');
      await p.waitForTimeout(150);
    };
    await wisch(40, 280);
    if (!(await p.textContent('.navi .wo')).startsWith('3 / 5')) throw new Error('Wischen nach rechts = älter');
    await wisch(300, 40);
    if (!(await p.textContent('.navi .wo')).startsWith('4 / 5')) throw new Error('Wischen nach links = neuer');
  });
  await step('Am neuesten Vorschlag: Weiterwischen zieht den nächsten vor', async () => {
    await p.keyboard.press('ArrowRight'); // zurück zum neuesten (5/5)
    if (!(await p.textContent('.navi .wo')).startsWith('5 / 5')) throw new Error('nicht am Ende');
    await wisch(300, 40);
    if (!(await p.textContent('.navi .wo')).startsWith('6 / 6')) throw new Error('Wischen am Ende zieht nicht vor');
    await p.click('[data-akt="vor"]');
    if (!(await p.textContent('.navi .wo')).startsWith('7 / 7')) throw new Error('Knopf noch einer');
  });
  await step('Anzahl pro Tag erhöhen füllt heute auf', async () => {
    await geh('einstellungen'); await p.fill('[data-set="anzahl"]', '3'); await p.press('[data-set="anzahl"]', 'Tab');
    await p.fill('[data-set="anzahl"]', '4'); await p.press('[data-set="anzahl"]', 'Tab');
    await geh('vorschlag'); const wo = await p.textContent('.navi .wo');
    if (!wo.startsWith('8 / 8')) throw new Error('heute 3 -> 4 erwartet 8 gesamt: ' + wo);
  });
  let titel = '';
  await step('Karte: vormerken, gelesen, in neue Liste', async () => {
    titel = await p.textContent('.titel');
    await p.click('[data-akt="vormerken"]'); await p.waitForSelector('[data-akt="vormerken"].an');
    await p.click('[data-akt="status"][data-wert="gelesen"]'); await p.waitForSelector('.status-band >> text=gelesen');
    await p.selectOption('[data-akt-liste]', '__neu'); await p.waitForSelector('.toast.an >> text=Meine Liste');
  });
  await step('Listen: Fortschritt, Statistik, Umsortieren (Pfeile + Drag & Drop)', async () => {
    await p.keyboard.press('ArrowLeft');
    await p.click('[data-akt="vormerken"]'); await p.keyboard.press('ArrowLeft'); await p.click('[data-akt="vormerken"]');
    await geh('listen');
    const vm = p.locator('[data-liste="vorgemerkt"]');
    if ((await vm.locator('.eintrag').count()) !== 3) throw new Error('3 vorgemerkt erwartet');
    if (!(await vm.locator('.klein').first().textContent()).includes('1 durch · 2 offen')) throw new Error('Fortschritt');
    const erst = await vm.locator('.eintrag b').first().textContent();
    await vm.locator('[data-akt="runter"]').first().click();
    if ((await vm.locator('.eintrag b').nth(1).textContent()) !== erst) throw new Error('Pfeil runter');
    await vm.locator('.eintrag').nth(2).dragTo(vm.locator('.eintrag').nth(0));
    const neu = await vm.locator('.eintrag b').allTextContents();
    if (neu[1] !== erst && neu[2] !== erst) throw new Error('Drag & Drop: ' + neu.join(' | '));
    if (!(await p.isVisible('[data-liste] h3 >> text=Meine Liste'))) throw new Error('neue Liste fehlt');
  });
  await step('Übersicht: Suche, Kategorie, Status, Sortierung, Detail', async () => {
    await geh('uebersicht');
    await p.fill('[data-filter="suche"]', 'graeber');
    await p.waitForFunction(() => document.querySelector('[data-treffer]').textContent.startsWith('2 von'));
    await p.fill('[data-filter="suche"]', '');
    await p.click('.mehr summary');
    await p.selectOption('[data-filter="kat"]', 'Klima');
    const n = +(await p.textContent('[data-treffer]')).split(' ')[0];
    if (n < 2 || n > 6) throw new Error('Klima: ' + n);
    await p.click('[data-akt="filterReset"]');
    await p.click('.mehr summary');
    await p.selectOption('[data-filter="status"]', 'gelesen');
    if (!(await p.textContent('[data-treffer]')).startsWith('1 von')) throw new Error('Status gelesen');
    await p.click('.zeile'); await p.waitForSelector('.karte');
    if ((await p.textContent('.karte .titel')) !== titel) throw new Error('Detail zeigt falsches Buch');
    await p.click('[data-akt="filterReset"]');
  });
  let exportDatei = '';
  await step('Export → Zurücksetzen → Import (nichts geht verloren, fremde Felder bleiben)', async () => {
    await geh('einstellungen');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-akt="export"]')]);
    exportDatei = path.join(tmp, 'stand.json'); await dl.saveAs(exportDatei);
    const obj = JSON.parse(fs.readFileSync(exportDatei, 'utf8')); obj.zustand.zukunftsfeld = { bleibt: true };
    fs.writeFileSync(exportDatei, JSON.stringify(obj));
    await p.click('[data-akt="reset"]');
    await geh('listen'); if ((await p.locator('[data-liste="vorgemerkt"] .eintrag').count()) !== 0) throw new Error('Reset');
    await geh('einstellungen'); await p.setInputFiles('[data-datei="zustand"]', exportDatei);
    await p.waitForSelector('.toast.an >> text=importiert');
    await geh('listen'); if ((await p.locator('[data-liste="vorgemerkt"] .eintrag').count()) !== 3) throw new Error('Import');
    const z = await p.evaluate(() => JSON.parse(localStorage.getItem('buchvorschlaege_v1')));
    if (!z.zukunftsfeld || !z.zukunftsfeld.bleibt) throw new Error('unbekanntes Feld gelöscht');
  });
  await step('Hörstatus & Abo-Regeln (books.json laden)', async () => {
    await geh('einstellungen'); await p.setInputFiles('[data-datei="buecher"]', path.join(tmp, 'test-books.json'));
    await p.waitForSelector('.toast.an >> text=5 Bücher');
    await geh('uebersicht'); await p.click('.mehr summary'); await p.check('[data-filter="gratis"]');
    let t = await p.textContent('[data-treffer]');
    if (!t.startsWith('4 von')) throw new Error('Premium, 12 h frei: album+kurz(6h)+lang(10h)+frei erwartet, war ' + t); // kauf (Quelle q2) ist aus
    await geh('einstellungen'); await p.fill('[data-set="genutzt"]', '5'); await p.press('[data-set="genutzt"]', 'Tab');
    await geh('uebersicht'); t = await p.textContent('[data-treffer]');
    if (!t.startsWith('3 von')) throw new Error('nach 5h: lang (10h) passt nicht mehr, kurz (6h) schon; war ' + t);
    await geh('einstellungen'); await p.selectOption('[data-set="abo"]', 'student');
    await geh('uebersicht'); t = await p.textContent('[data-treffer]');
    if (!t.startsWith('2 von')) throw new Error('Student: nur album+frei, war ' + t);
    const r = await p.evaluate(() => [window.__buch.fuerMich({ status: 'unklar' }).gratis, window.__buch.fuerMich({ status: 'spotify_kauf' }).gratis]);
    if (r[0] !== false || r[1] !== false) throw new Error('unklar/kauf dürfen nie gratis sein');
  });
  await step('Quellen an/aus wirkt sofort', async () => {
    await geh('einstellungen'); await p.check('[data-quelle="q2"]');
    await geh('uebersicht'); await p.uncheck('[data-filter="gratis"]');
    if (!(await p.textContent('[data-treffer]')).startsWith('5 von')) throw new Error('q2 an');
    await geh('einstellungen'); await p.uncheck('[data-quelle="q1"]');
    await geh('uebersicht'); if (!(await p.textContent('[data-treffer]')).startsWith('1 von')) throw new Error('q1 aus');
  });
  await step('Kein horizontales Scrollen (Handy)', async () => {
    for (const r of ['vorschlag', 'uebersicht', 'listen', 'einstellungen']) {
      await geh(r); const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (w > 1) throw new Error(`${r}: ${w}px`);
    }
  });
  await step('Einzeldatei-Version funktioniert', async () => {
    const ziel = path.join(tmp, 'einzeln.html');
    execFileSync('node', [path.join(__dirname, '../tools/buch-einzeldatei.mjs'), ziel]);
    const q = await b.newPage(); const err = [];
    q.on('pageerror', (e) => err.push(e.message)); q.on('requestfailed', (r) => err.push('Anfrage: ' + r.url()));
    await q.goto('file://' + ziel); await q.waitForSelector('.karte');
    const fonts = await q.evaluate(async () => { await document.fonts.ready; return ['Janz', 'Space Mono'].map((f) => document.fonts.check(`16px "${f}"`)); });
    if (err.length) throw new Error(err.join('; '));
    if (fonts.includes(false)) throw new Error('Schriften nicht geladen');
    await q.close();
  });
  console.log(fehler.length ? 'FEHLER: ' + JSON.stringify(fehler, null, 1) : 'BUCH: KEINE FEHLER');
  await b.close(); fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(fehler.length ? 1 : 0);
})();
