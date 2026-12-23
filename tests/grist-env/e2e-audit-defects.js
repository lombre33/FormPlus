#!/usr/bin/env node
// Les huit défauts de fonctionnement relevés par l'audit d'interface du 23 déc 2026, contre un VRAI Grist (celui de
// start-grist-test.sh) avec la vraie app. Chaque section rejoue le geste tel que la personne le fait, constate le défaut
// (le script a été écrit AVANT les corrections : tous ces contrôles étaient rouges), puis garde la correction :
//   1. « Changer de formulaire source » : le champ du lien repart vide (un collage ne s'ajoute plus à l'ancien lien) ;
//      deux liens collés l'un à l'autre sont refusés AVEC un message, jamais acceptés en silence ;
//   2. coller le lien d'un formulaire que Form+ gère déjà ne réécrit plus la configuration sans le dire : le lien de la
//      copie du formulaire courant garde ses questions, un formulaire déjà géré par un autre n'est pas dupliqué ;
//   3. « Voir le formulaire » puis « Configuration » : une réponse commencée n'est plus effacée sans la question de sortie ;
//   4. supprimer une question demande confirmation (et « Annuler » ne supprime rien) ;
//   5. formulaire à plusieurs pages, lien public : le visiteur arrive sur le titre, pas 187 px dessous ;
//   6. Échap ferme la liste des tables ;
//   7. dans GFS, « Nouveau > Formulaire » alors qu'un panneau de modèle est ouvert ramène aux choix de départ ;
//   8. « Failed to fetch » et « HTTP 404 » ne sortent plus bruts : une phrase qui dit quoi faire.
// Et l'hypothèse de l'audit : une seconde ligne de FormPlus_Forms pour le même widget ferait rouvrir l'ancien formulaire (voir H).
//
// Usage : tests/grist-env/start-grist-test.sh   (une fois, démarre Grist et sert le widget)
//         NODE_PATH=$(npm root -g) node tests/grist-env/e2e-audit-defects.js [dossier_captures]
// Variables : GRIST_PORT (8484), WIDGET_PORT (8010), GRIST_TEST_STATE_DIR (~/.formplus-grist-test).
// Sort avec un code non nul au premier contrôle qui échoue. Laisse dans le document de test des copies de formulaires :
// `start-grist-test.sh` le recrée à neuf.
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { execFileSync } = require('child_process');

const GRIST_PORT = process.env.GRIST_PORT || '8484';
const WIDGET_PORT = process.env.WIDGET_PORT || '8010';
const STATE_DIR = process.env.GRIST_TEST_STATE_DIR || path.join(os.homedir(), '.formplus-grist-test');
const SHOTS = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'formplus-e2e-audit-'));
const info = JSON.parse(fs.readFileSync(path.join(STATE_DIR, 'grist-test-doc.json'), 'utf8'));
const GRIST = `http://localhost:${GRIST_PORT}`;
const DOC_URL = `${GRIST}/o/${info.org}/${info.docId}`;
// Les adresses de grist-test-doc.json portent le linkId du partage, que ce Grist refuse (404 « Share not known », README, « Écart constaté ») :
// la vraie clé est lue dans home.sqlite3 du conteneur, comme probe-share-key.js.
const realKeys = () => {
  const tmp = path.join(os.tmpdir(), `formplus-home-${process.pid}.sqlite3`);
  execFileSync('docker', ['cp', 'grist-formplus-test:/persist/home.sqlite3', tmp]);
  const out = execFileSync('python3', ['-I', '-c', `import sqlite3,json,sys;print(json.dumps(dict(sqlite3.connect(sys.argv[1]).execute('select link_id,key from shares').fetchall())))`, tmp]);
  fs.rmSync(tmp, { force: true });
  return JSON.parse(out.toString());
};
const KEYS = realKeys();
const L1 = info.formUrlReponses.replace(info.shareKey, KEYS[info.shareKey]);                   // un formulaire natif publié
const L2 = info.formUrlFormulaires.replace(info.shareKeyIsolation, KEYS[info.shareKeyIsolation]); // un autre, sous une autre clé
fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
let debugPage = null; // la page de Grist, pour la capture d'une panne imprévue
const check = (name, cond, detail) => {
  console.log(`${cond ? '✓' : '✗'} ${name}${!cond && detail ? ` — ${detail}` : ''}`);
  if (!cond) failed++;
};
const apiKey = () => fs.readFileSync(path.join(STATE_DIR, 'apikey.txt'), 'utf8').trim();
const request = (method, url, body) => new Promise((resolve, reject) => {
  const data = body ? JSON.stringify(body) : null;
  const req = http.request(url, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey()}` } }, (r) => { let b = ''; r.on('data', (c) => { b += c; }); r.on('end', () => { let j = {}; try { j = JSON.parse(b || '{}'); } catch (e) { j = { raw: b }; } resolve(j); }); });
  req.on('error', reject); if (data) req.write(data); req.end();
});
const api = (method, route, body) => request(method, `${GRIST}/o/${info.org}/api/docs/${info.docId}${route}`, body);
const get = (url) => new Promise((resolve, reject) => http.get(url, (r) => { let b = ''; r.on('data', (c) => { b += c; }); r.on('end', () => resolve(b)); }).on('error', reject));
const records = async (table) => ((await api('GET', `/tables/${table}/records`)).records || []).map((r) => ({ id: r.id, ...r.fields }));
const rows = async () => (await records('FormPlus_Forms')).map((r) => ({ id: r.id, def: JSON.parse(r.Definition || '{}') }));
const sectionIds = async () => (await records('_grist_Views_section')).map((r) => r.id);

(async () => {
  const pluginApi = await get(`${GRIST}/grist-plugin-api.js`);
  const browser = await chromium.launch();
  // bypassCSP : ce Grist de test est en HTTP nu, le `connect-src 'self' https:` du widget bloquerait ses appels vers lui (README, point 5).
  const newContext = (opts = {}) => browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'fr-FR', permissions: ['clipboard-read', 'clipboard-write'], bypassCSP: !process.env.FORMPLUS_CSP, ...opts });
  const routePlugin = (c) => c.route('https://docs.getgrist.com/grist-plugin-api.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'Cache-Control': 'no-store' }, body: `eval(${JSON.stringify(pluginApi)});` }));
  const ctx = await newContext();
  await routePlugin(ctx);
  const problems = [];
  ctx.on('page', (p) => p.on('pageerror', (e) => problems.push(`PAGEERROR ${e.message}`)));

  // Partir d'un widget sans formulaire gardé (comme un premier usage).
  const old = await records('FormPlus_Forms').catch(() => []);
  if (old.length) await api('POST', '/apply', [['BulkRemoveRecord', 'FormPlus_Forms', old.map((r) => r.id)]]);

  const page = await ctx.newPage();
  debugPage = page;
  await page.goto(`${GRIST}/test/login?username=test@formplus.local&name=Test%20FormPlus&next=${encodeURIComponent(GRIST + '/o/' + info.org)}`);
  const widget = async (p = page) => {
    for (let i = 0; i < 120; i++) {
      const f = p.frames().find((fr) => fr.url().includes('widget.html'));
      if (f) return f;
      await p.waitForTimeout(250);
    }
    throw new Error('cadre du widget introuvable');
  };
  const openWidget = async () => {
    await page.goto(DOC_URL);
    await page.getByText('FormPlus', { exact: true }).first().click();
    const f = await widget();
    await f.locator('#start-choices:visible, #editor:visible, #start-panel-guide:visible, #fill:visible').first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(1500);
    return f;
  };
  // Les fenêtres d'accord du kit (créer FormPlus_Forms, rendre la copie publique) : les seuls clics de ce côté de Grist.
  // Rend ce qui est apparu en premier : l'éditeur, ou un message d'erreur du champ de collage.
  let seenDialogs = []; // les textes des fenêtres rencontrées par settle()
  const settle = async (w, { timeout = 60000 } = {}) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const ok = w.locator('#pp-dialog-modal:visible .pp-modal-primary');
      if (await ok.count()) {
        seenDialogs.push(await w.locator('#pp-dialog-modal').innerText().catch(() => ''));
        await ok.first().click({ timeout: 5000 }).catch(() => {});
        continue;
      }
      if (await w.locator('#editor:visible').count()) { await page.waitForTimeout(700); return (await w.locator('#pp-dialog-modal:visible').count()) ? 'editor+notice' : 'editor'; }
      if (await w.locator('#cfg-msg .err:visible').count()) return 'error';
      await page.waitForTimeout(300);
    }
    return 'timeout';
  };
  // Atteint le champ de collage depuis n'importe quel écran (éditeur ou départ), comme la personne : Paramètres > « Changer de formulaire source » > « Vous avez déjà un lien ».
  const goToLinkPanel = async (w) => {
    if (await w.locator('#editor:visible').count()) {
      await w.click('[data-etab="settings"]');
      await w.click('#change-source-btn');
    }
    await w.locator('#start-choices:visible, #start-panel-link:visible, #start-panel-scratch:visible, #start-panel-model:visible, #start-panel-existing:visible').first().waitFor({ timeout: 10000 });
    if (!(await w.locator('#start-panel-link:visible').count())) {
      if (!(await w.locator('#start-choices:visible').count())) await w.locator('.start-back:visible').first().click();
      await w.click('[data-startgo="link"]');
    }
  };
  const closeNotice = async (w) => { if (await dialogOpen(w)) await w.locator('#pp-dialog-modal button:visible').first().click(); await page.waitForTimeout(300); };
  const pasteLink = async (w, link) => {
    await w.locator('#start-panel-link:visible').waitFor({ timeout: 10000 });
    await page.evaluate((t) => navigator.clipboard.writeText(t), link);
    await w.locator('#link').focus();
    await page.keyboard.press('Control+V');
  };
  const nQuestions = async () => ((await rows())[0]?.def.questions || []).length;
  // Ajoute une question et attend qu'elle soit dans le document (jamais un délai fixe : l'écriture suit la vitesse de Grist).
  // La liste est repliée, une ligne par question (lot 1 de l'interface) : la carte vierge s'ouvre sur « Ajouter une question », la replier la crée.
  const addQuestion = async (w, label, { kind = null } = {}) => {
    const before = await nQuestions();
    const blank = w.locator('#qlist > .qcard[data-id="__new__"]');
    if (!(await blank.count())) await w.click('#qadd');
    await blank.waitFor({ timeout: 10000 });
    if (kind) await blank.locator(`.qtype-opt[data-kind="${kind}"]`).evaluate((el) => el.click());
    await blank.locator('.qf-label').fill(label);
    await blank.locator('.qcard-toggle').click();
    for (let i = 0; i < 40 && (await nQuestions()) <= before; i++) await page.waitForTimeout(500);
  };
  // Ouvre la ligne de la dernière question créée (la carte se construit à l'ouverture) : seule une carte ouverte porte la corbeille.
  const openLastQuestion = async (w) => {
    await w.locator('#qlist > .qcard:not(.qcard-native):not([data-id="__new__"])').last().locator('.qcard-toggle').click();
    await w.locator('.qcard.open [data-del]').waitFor({ timeout: 10000 });
  };
  const dialogOpen = (w) => w.locator('#pp-dialog-modal:visible').count().then((n) => n > 0);

  // ───────────────────────── Mise en place : un formulaire à deux pages, construit d'après le lien L1 ─────────────────────────
  let w = await openWidget();
  await w.click('[data-startgo="link"]');
  await pasteLink(w, L1);
  check('mise en place : le lien L1 collé au clavier est dans le champ', (await w.inputValue('#link')) === L1, await w.inputValue('#link'));
  await w.click('#generate');
  check('mise en place : le formulaire est préparé (éditeur affiché)', (await settle(w)) === 'editor');
  await addQuestion(w, 'Votre nom');
  await addQuestion(w, 'Page 2', { kind: 'page' });
  await addQuestion(w, 'Votre avis');
  const row1 = (await rows())[0];
  check('mise en place : trois questions enregistrées', (row1?.def.questions || []).length === 3, JSON.stringify((row1?.def.questions || []).map((q) => q.label)));
  const C1 = row1.def.vsId, A1 = row1.def.sourceVsId;
  check('mise en place : la copie gérée est une autre section que le formulaire natif', C1 != null && A1 != null && C1 !== A1, `${C1} / ${A1}`);

  // ───────────────────────── 4. Supprimer une question ─────────────────────────
  const del = w.locator('.qcard.open [data-del]');
  await openLastQuestion(w);
  await del.last().click(); // un vrai clic : la corbeille prend le focus, comme pour la personne
  await page.waitForTimeout(1200);
  const askedDelete = await dialogOpen(w);
  check('4. supprimer une question pose une question de confirmation', askedDelete);
  if (askedDelete) {
    check('4. …sa phrase dit ce qu’il advient des réponses déjà reçues', /réponses/i.test(await w.locator('#pp-dialog-modal').innerText()));
    await w.locator('#pp-dialog-modal button:visible:not(.pp-modal-primary)').first().click();
    await page.waitForTimeout(1200);
    check('4. « Annuler » ne supprime rien', (await nQuestions()) === 3, String(await nQuestions()));
    if (!(await del.count())) await openLastQuestion(w);
    await del.last().click();
    await w.locator('#pp-dialog-modal:visible .pp-modal-primary').click();
    await page.waitForTimeout(3000); // le temps qu'un enregistrement tardif la ressuscite, s'il y en avait un
    check('4. confirmer supprime la question', (await nQuestions()) === 2, String(await nQuestions()));
    check('4. …et elle ne revient pas dans le document', !((await rows())[0].def.questions || []).some((q) => q.label === 'Votre avis'), JSON.stringify(((await rows())[0].def.questions || []).map((q) => q.label)));
  } else {
    check('4. (sans confirmation, la question a disparu aussitôt)', (await nQuestions()) === 2, String(await nQuestions()));
  }
  await addQuestion(w, 'Votre avis'); // la question retirée (ou son équivalent) revient pour la suite
  check('mise en place : de nouveau trois questions', (await nQuestions()) === 3, String(await nQuestions()));

  // ───────────────────────── 3. « Voir le formulaire », une réponse commencée, « Configuration » ─────────────────────────
  await w.click('[data-etab="settings"]');
  await w.click('#done');
  await w.locator('#fill-card form').waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  await w.locator('#fill-card input[type="text"]').first().fill('Réponse à garder');
  await w.click('#edit');
  await page.waitForTimeout(1200);
  const askedLeave = await dialogOpen(w);
  check('3. « Configuration » avec une réponse commencée pose la question de sortie', askedLeave, `écran visible : ${await w.locator('#config:visible').count() ? 'configuration' : 'formulaire'}`);
  if (askedLeave) {
    await w.locator('#pp-dialog-modal button:visible:not(.pp-modal-primary)').first().click();
    await page.waitForTimeout(800);
    check('3. « Rester » garde le formulaire et la réponse', (await w.locator('#fill:visible').count()) === 1 && (await w.locator('#fill-card input[type="text"]').first().inputValue()) === 'Réponse à garder');
    await w.click('#edit');
    await w.locator('#pp-dialog-modal:visible .pp-modal-primary').click();
    await w.locator('#editor:visible').waitFor({ timeout: 15000 });
    check('3. « Quitter » ramène à la configuration', (await w.locator('#fill:visible').count()) === 0);
  } else {
    await w.locator('#editor:visible').waitFor({ timeout: 15000 });
  }
  await w.click('[data-etab="settings"]');
  await w.click('#done');
  await w.locator('#fill-card form').waitFor({ timeout: 30000 });
  await w.click('#edit'); // formulaire vierge : rien à perdre, aucune question
  await w.locator('#editor:visible').waitFor({ timeout: 15000 });
  check('3. sans réponse commencée, « Configuration » part tout de suite (aucune fenêtre)', !(await dialogOpen(w)));

  // ───────────────────────── 5. Le visiteur d'un formulaire à plusieurs pages arrive sur le titre ─────────────────────────
  const publicUrl = (await rows())[0].def.publicUrl;
  const visitorCtx = await newContext({ viewport: { width: 700, height: 400 } });
  const visitor = await visitorCtx.newPage();
  await visitor.goto(publicUrl);
  await visitor.locator('#fill-card form').waitFor({ timeout: 30000 });
  await visitor.waitForTimeout(2500); // le défilement doux a fini
  const seen = await visitor.evaluate(() => {
    const t = document.querySelector('#fill-card h1');
    const r = t ? t.getBoundingClientRect() : null;
    return { scrollY: Math.round(window.scrollY), titleTop: r ? Math.round(r.top) : null, titleText: t ? t.textContent.trim() : null };
  });
  check('5. formulaire à pages : le visiteur n’a pas défilé à l’arrivée', seen.scrollY === 0, JSON.stringify(seen));
  check('5. …le titre est à l’écran', seen.titleTop != null && seen.titleTop >= 0, JSON.stringify(seen));
  await visitor.locator('#pv-next').click();
  await visitor.waitForTimeout(1500);
  check('5. « Suivant » passe bien à la page 2 (la navigation défile toujours)', /2\s*\/\s*2/.test(await visitor.locator('#pv-page-indicator').innerText()));
  await visitor.screenshot({ path: path.join(SHOTS, '5-visiteur-page-2.png') });
  await visitorCtx.close();

  // ───────────────────────── 1. « Changer de formulaire source » : un collage remplace, deux liens ne passent pas ─────────────────────────
  const link = (vsId, key = KEYS[info.shareKey]) => `${GRIST}/o/${info.org}/forms/${key}/${vsId}`;
  await goToLinkPanel(w);
  check('1. après « Changer de formulaire source », le champ du lien est vide', (await w.inputValue('#link')) === '', JSON.stringify(await w.inputValue('#link')));
  await pasteLink(w, L2);
  check('1. un collage (Ctrl+V) REMPLACE : le champ ne porte que le nouveau lien', (await w.inputValue('#link')) === L2, JSON.stringify((await w.inputValue('#link')).slice(0, 200)));
  const secBefore1 = (await sectionIds()).length;
  await w.fill('#link', `${L1}${L2}`); // deux liens collés l'un à l'autre (ce que donnait l'ancien collage au bout du lien gardé)
  await w.click('#generate');
  let r = await settle(w, { timeout: 12000 });
  check('1. deux liens collés l’un à l’autre : refusés avec un message', r === 'error', r);
  check('1. …le message dit qu’il ne faut coller qu’un seul lien', /un seul lien/i.test(await w.locator('#cfg-msg').innerText().catch(() => '')), JSON.stringify(await w.locator('#cfg-msg').innerText().catch(() => '')));
  await goToLinkPanel(w);
  await w.fill('#link', `${L1} ${L2}`);
  await w.click('#generate');
  r = await settle(w, { timeout: 12000 });
  check('1. …ni séparés par une espace', r === 'error', r);
  check('1. …rien n’a été créé ni changé', (await sectionIds()).length === secBefore1 && (await rows())[0].def.vsId === C1 && (await nQuestions()) === 3);

  // ───────────────────────── 6. Échap ferme la liste des tables ─────────────────────────
  await goToLinkPanel(w);
  await w.click('.start-back:visible'); // retour aux choix de départ
  await w.click('[data-startgo="scratch"]');
  await w.click('[data-scratchmode="existing"]');
  const combo = w.locator('#scratch-existing-fields .combo-input');
  await combo.click();
  await w.locator('#scratch-existing-fields .combo-list:not(.hidden)').waitFor({ timeout: 10000 });
  check('6. la liste des tables s’ouvre au clic', (await w.locator('#scratch-existing-fields .combo-opt').count()) > 0);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  check('6. Échap ferme la liste des tables', (await w.locator('#scratch-existing-fields .combo-list:not(.hidden)').count()) === 0);
  check('6. …et le focus reste dans le champ', await combo.evaluate((el) => el === document.activeElement));
  await combo.click();
  check('6. un nouveau clic la rouvre', (await w.locator('#scratch-existing-fields .combo-list:not(.hidden)').count()) === 1);
  await page.keyboard.press('Escape');

  // ───────────────────────── 2. Coller le lien d'un formulaire que Form+ gère déjà ─────────────────────────
  await w.click('.start-back:visible');
  await w.click('[data-startgo="link"]');
  const secBefore2 = (await sectionIds()).length;
  seenDialogs = [];
  await pasteLink(w, link(C1)); // le lien de la COPIE que Form+ gère déjà pour ce formulaire (même clé : elle ouvre aussi la copie)
  await w.click('#generate');
  r = await settle(w, { timeout: 30000 });
  await closeNotice(w);
  const rowAfter2 = (await rows())[0];
  check('2. le lien de la copie gérée ne crée AUCUNE copie de plus', (await sectionIds()).length === secBefore2, `${secBefore2} -> ${(await sectionIds()).length}`);
  check('2. …les trois questions sont gardées', (rowAfter2.def.questions || []).length === 3, `${(rowAfter2.def.questions || []).length} question(s)`);
  check('2. …le formulaire géré reste le même', rowAfter2.def.vsId === C1 && rowAfter2.def.sourceVsId === A1, `${rowAfter2.def.vsId}/${rowAfter2.def.sourceVsId} au lieu de ${C1}/${A1}`);
  check('2. …et la personne en est prévenue', seenDialogs.some((t) => /déjà géré/i.test(t)) || r === 'editor+notice', `${r} ${JSON.stringify(seenDialogs).slice(0, 160)}`);

  // Le lien d'une copie que Form+ gère pour UN AUTRE formulaire (ligne fabriquée) : jamais dupliqué.
  const fake = await api('POST', '/tables/FormPlus_Forms/records', { records: [{ fields: { Name: 'Autre formulaire géré', Definition: JSON.stringify({ vsId: info.sectionFormulaires, formTitle: 'Autre formulaire géré' }), WidgetSectionId: 999999 } }] });
  await goToLinkPanel(w);
  const secBefore2b = (await sectionIds()).length;
  seenDialogs = [];
  await pasteLink(w, link(info.sectionFormulaires, KEYS[info.shareKeyIsolation]));
  await w.click('#generate');
  r = await settle(w, { timeout: 15000 });
  check('2. le lien d’un formulaire que Form+ gère pour un autre est refusé avec un message', r === 'error' && /déjà géré/i.test(await w.locator('#cfg-msg').innerText()), `${r} ${JSON.stringify(await w.locator('#cfg-msg').innerText().catch(() => ''))}`);
  check('2. …rien n’est dupliqué', (await sectionIds()).length === secBefore2b, `${secBefore2b} -> ${(await sectionIds()).length}`);
  check('2. …et ce formulaire est toujours celui de ce widget', (await rows())[0].def.vsId === C1);
  for (const f of (fake.records || [])) await api('POST', '/apply', [['RemoveRecord', 'FormPlus_Forms', f.id]]);

  // ───────────────────────── H. L'hypothèse de l'audit : une seconde ligne pour le même widget ─────────────────────────
  await goToLinkPanel(w);
  await w.fill('#link', L2); // un VRAI changement de source : un autre formulaire natif, sous une autre clé
  await w.click('#generate');
  r = await settle(w, { timeout: 60000 });
  check('H. le changement de source vers L2 aboutit (éditeur affiché)', r.startsWith('editor'), r);
  const rowsH = await rows();
  check('H. le formulaire d’avant garde sa ligne, avec ses 3 questions (rien n’est écrasé)', rowsH.length === 2 && rowsH[0].def.vsId === C1 && (rowsH[0].def.questions || []).length === 3, JSON.stringify(rowsH.map((x) => [x.id, x.def.vsId, (x.def.questions || []).length])));
  console.log(`  (H : ${rowsH.length} ligne(s) dans FormPlus_Forms : ${JSON.stringify(rowsH.map((x) => [x.id, x.def.vsId, (x.def.questions || []).length]))})`);
  const second = await newContext();
  await routePlugin(second);
  const otherPage = await second.newPage();
  await otherPage.goto(`${GRIST}/test/login?username=test@formplus.local&name=Test%20FormPlus&next=${encodeURIComponent(GRIST + '/o/' + info.org)}`);
  await otherPage.goto(DOC_URL);
  await otherPage.getByText('FormPlus', { exact: true }).first().click();
  const w2 = await widget(otherPage);
  await w2.locator('#editor:visible').waitFor({ timeout: 30000 });
  await otherPage.waitForTimeout(1500);
  await w2.click('[data-etab="settings"]');
  const shownUrl = await w2.locator('#public-url').innerText();
  const latest = rowsH[rowsH.length - 1];
  check('H. un autre navigateur rouvre le formulaire CHANGÉ en dernier, pas l’ancien', shownUrl === latest.def.publicUrl, `${rowsH.length} ligne(s) ; affiché ${shownUrl.slice(-60)} ; attendu ${String(latest.def.publicUrl).slice(-60)}`);
  await second.close();

  // ───────────────────────── 7. Dans GFS, « Nouveau > Formulaire » alors qu'un panneau est ouvert ─────────────────────────
  // GFS est simulé par la page de Grist (comme e2e-model.js) : le cadre porte gfs=1, la page répond à `contexte` puis envoie `ouvrir`.
  const gfsCtx = await newContext();
  await routePlugin(gfsCtx);
  await gfsCtx.route(new RegExp(`^http://localhost:${WIDGET_PORT}/poc/widget\\.html`), (route) => {
    const u = new URL(route.request().url());
    if (u.searchParams.has('gfs')) return route.continue();
    u.searchParams.set('gfs', '1'); u.searchParams.set('language', 'fr');
    return route.fulfill({ status: 302, headers: { Location: u.toString(), 'Cache-Control': 'no-store' } });
  });
  await gfsCtx.addInitScript(() => { window.__gfs = []; window.addEventListener('message', (e) => { if (e.data && typeof e.data === 'object' && 'gfs' in e.data) window.__gfs.push(e.data); }); });
  const gp = await gfsCtx.newPage();
  await gp.goto(`${GRIST}/test/login?username=test@formplus.local&name=Test%20FormPlus&next=${encodeURIComponent(GRIST + '/o/' + info.org)}`);
  await gp.goto(DOC_URL);
  await gp.getByText('FormPlus', { exact: true }).first().click();
  const gw = await widget(gp);
  let callId = null;
  for (let i = 0; i < 100 && callId === null; i++) {
    callId = await gp.evaluate(() => { const c = window.__gfs.find((m) => m.type === 'appel' && m.nom === 'contexte'); return c ? c.id : null; });
    if (callId === null) await gp.waitForTimeout(100);
  }
  if (callId === null) throw new Error('le widget n’a pas appelé `contexte`');
  await gp.evaluate(({ id, data }) => {
    const fr = [...document.querySelectorAll('iframe')].find((i) => i.src.includes('widget.html'));
    fr.contentWindow.postMessage({ gfs: 1, type: 'reponse', id, data }, '*');
  }, { id: callId, data: { langue: 'fr', ouverture: { fichier: null, type: 'formulaire', dossier: '', raison: 'modele', modele: { id: 'inscription-evenement' } } } });
  await gp.waitForTimeout(2500);
  const callOpen = async (args) => {
    const id = 9000 + Math.floor(Math.random() * 900);
    await gp.evaluate(({ id, args }) => {
      const fr = [...document.querySelectorAll('iframe')].find((i) => i.src.includes('widget.html'));
      fr.contentWindow.postMessage({ gfs: 1, type: 'appel', id, nom: 'ouvrir', args }, '*');
    }, { id, args });
    for (let i = 0; i < 100; i++) {
      const rep = await gp.evaluate((id) => window.__gfs.find((m) => m.type === 'reponse' && m.id === id) || null, id);
      if (rep) return rep.data;
      await gp.waitForTimeout(100);
    }
    return null;
  };
  const NOUVEAU = { fichier: null, type: 'formulaire', dossier: '', raison: 'nouveau' };
  check('7. (départ) le panneau du modèle est ouvert', (await gw.locator('#start-panel-model:visible').count()) === 1);
  let answer = await callOpen(NOUVEAU);
  await gp.waitForTimeout(1200);
  check('7. « Nouveau > Formulaire » avec le panneau d’un modèle ouvert ramène aux choix de départ', (await gw.locator('#start-choices:visible').count()) === 1 && (await gw.locator('#start-panel-model:visible').count()) === 0, `réponse ${JSON.stringify(answer)}`);
  await gw.click('[data-startgo="link"]');
  check('7. (départ) le champ de collage est ouvert', (await gw.locator('#start-panel-link:visible').count()) === 1);
  answer = await callOpen(NOUVEAU);
  await gp.waitForTimeout(1200);
  check('7. …de même avec le champ de collage ouvert', (await gw.locator('#start-choices:visible').count()) === 1 && (await gw.locator('#start-panel-link:visible').count()) === 0, `réponse ${JSON.stringify(answer)}`);
  answer = await callOpen(NOUVEAU);
  check('7. sur les choix de départ, « Nouveau » ne change rien et répond oui', (await gw.locator('#start-choices:visible').count()) === 1 && !!answer && answer.ouvert !== false, JSON.stringify(answer));
  await gfsCtx.close();

  // ───────────────────────── 8. Les erreurs de réseau en mots ─────────────────────────
  const errCtx = await newContext({ viewport: { width: 700, height: 400 } });
  const ep = await errCtx.newPage();
  const widgetUrl = `http://localhost:${WIDGET_PORT}/poc/widget.html`;
  const unavailable = async (formLink) => {
    await ep.goto(`${widgetUrl}#form=${encodeURIComponent(formLink)}`);
    await ep.reload();
    await ep.locator('#fill-card h1').filter({ hasText: /indisponible/i }).waitFor({ timeout: 30000 });
    return ep.locator('#fill-card').innerText();
  };
  let text = await unavailable(link(info.sectionReponses, 'cleInconnue123'));
  check('8. un lien refusé (404) ne montre pas « HTTP 404 »', !/HTTP\s*\d{3}/.test(text), JSON.stringify(text));
  check('8. …il dit que le formulaire est introuvable', /introuvable|n’existe|n'existe/i.test(text), JSON.stringify(text));
  text = await unavailable('http://localhost:9/o/x/forms/abc/1');
  check('8. un Grist injoignable ne montre pas « Failed to fetch »', !/Failed to fetch|NetworkError|Load failed/i.test(text), JSON.stringify(text));
  check('8. …il dit qu’on ne peut pas joindre Grist', /joindre|connexion/i.test(text), JSON.stringify(text));
  await errCtx.close();

  await browser.close();
  console.log(problems.length ? `Erreurs de page :\n${problems.join('\n')}` : '');
  console.log(failed ? `\n${failed} contrôle(s) en échec.` : '\nTout est vert.');
  process.exit(failed ? 1 : 0);
})().catch(async (e) => {
  console.error(e);
  if (debugPage) await debugPage.screenshot({ path: path.join(SHOTS, 'ECHEC-imprevu.png') }).catch(() => {});
  process.exit(2);
});
