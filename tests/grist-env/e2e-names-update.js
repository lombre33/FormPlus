#!/usr/bin/env node
// Consigne GFS 040, étape B : le passage des noms en anglais, contre un VRAI Grist (celui de start-grist-test.sh), de bout en bout.
// Un document « d'avant » : un formulaire construit et publié par l'app, puis ses tables et colonnes remises à leurs noms français par l'API
// (FormPlus_Formulaires, Nom, TypeFormulaire, DateModif, ModifiePar, IdSectionWidget, FormPlus_Repondants) : c'est l'état d'un document fait avant la 040.
// FormPlus_Pub_<id> et FormPlusDef_<id> ne changent pas (un visiteur d'un lien public les lit par ce nom exact).
//
// Ce que le test vérifie, chaque cas dans un navigateur neuf :
//   A. PROPRIÉTAIRE, app seule : la fenêtre commune du kit s'ouvre AVANT que l'app lise ses tables, dit « Form+ » et les noms qui changent ;
//      un clic, et la mise à jour passe en UN lot : tables et colonnes anglaises, libellés qui suivent, lignes et Definition intactes, aucune table
//      française recréée ; l'éditeur rouvre le formulaire, une modification s'écrit dans FormPlus_Forms ; rouvert, plus de fenêtre ;
//      puis un VISITEUR ANONYME du lien public voit toujours les questions et sa réponse arrive (FormPlus_Pub_<id> et FormPlusDef_<id> n'ont pas bougé).
//   B. PAS PROPRIÉTAIRE (éditeur du document) : aucune fenêtre, rien n'est renommé, l'éditeur de formulaire s'ouvre sur les noms d'avant et une modification
//      s'écrit dans les colonnes d'avant ; aucune table ni colonne anglaise n'est posée à côté.
//   C. TABLE QUE SYNC+ UTILISE (colonne id_sync) : la fenêtre le dit, la table des formulaires garde son nom et ses colonnes d'avant, la table-sonde passe.
//   D. DANS GFS (simulé : adresse avec gfs=1, la réponse de `contexte` vient du parent) : `role.proprietaire: true` ouvre la fenêtre sans preuve de l'app ;
//      `false` ou `null` (alors que la personne est bien propriétaire) : aucune fenêtre, rien n'est renommé, et l'app ne demande aucun jeton complet.
//   E. REFUS : Grist refuse le lot (règle d'accès sur le schéma) : le refus est dit, « Continuer sans mettre à jour » laisse l'app sur les noms d'avant.
//   F. DEUX JEUX DE NOMS dans le même document (ce que fait une restauration qui recrée l'ancienne table) : l'app lit celle qui a des lignes (l'anglaise si les deux en ont), aucune
//      fenêtre, rien de renommé ni de fusionné, l'autre table n'est jamais écrite.
//   Aucune erreur de page pendant tout le parcours. En fin de parcours le document repart avec FormPlus_Forms et FormPlus_Respondents, vides : les autres essais réels (e2e-*.js)
//   ne tombent pas sur des tables d'avant, devant lesquelles la fenêtre du kit s'ouvre et bloque l'écran.
//
// Usage : tests/grist-env/start-grist-test.sh   (une fois, démarre Grist et sert le widget)
//         NODE_PATH=$(npm root -g) node tests/grist-env/e2e-names-update.js [dossier_captures]
// Variables : GRIST_PORT (8484), WIDGET_PORT (8010), GRIST_TEST_STATE_DIR (~/.formplus-grist-test), CASES (A,B,C,D,E,F), FORMPLUS_CSP=1 (politique de sécurité appliquée).
// Sort avec un code non nul au premier contrôle qui échoue (les captures déjà prises restent). Change le document de test.
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

const GRIST_PORT = process.env.GRIST_PORT || '8484';
const WIDGET_PORT = process.env.WIDGET_PORT || '8010';
const STATE_DIR = process.env.GRIST_TEST_STATE_DIR || path.join(os.homedir(), '.formplus-grist-test');
const SHOTS = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'formplus-e2e-names-'));
const CASES = (process.env.CASES || 'A,B,C,D,E,F').split(',');
const info = JSON.parse(fs.readFileSync(path.join(STATE_DIR, 'grist-test-doc.json'), 'utf8'));
const GRIST = `http://localhost:${GRIST_PORT}`;
const DOC_URL = `${GRIST}/o/${info.org}/${info.docId}`;
const EDITOR = 'editeur@formplus.local';
fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const check = (name, cond, detail) => {
  console.log(`${cond ? '✓' : '✗'} ${name}${!cond && detail ? ` — ${detail}` : ''}`);
  if (!cond) failed++;
};
const apiKey = () => fs.readFileSync(path.join(STATE_DIR, 'apikey.txt'), 'utf8').trim();
const request = (method, url, body) => new Promise((resolve, reject) => {
  const data = body ? JSON.stringify(body) : null;
  const req = http.request(url, { method, headers: { Authorization: `Bearer ${apiKey()}`, 'Content-Type': 'application/json' } }, (r) => {
    let b = ''; r.on('data', (c) => { b += c; });
    r.on('end', () => { let j = {}; try { j = JSON.parse(b || '{}'); } catch (e) { j = { raw: b }; } resolve(j); });
  });
  req.on('error', reject); if (data) req.write(data); req.end();
});
const api = (method, route, body) => request(method, `${GRIST}/o/${info.org}/api/docs/${info.docId}${route}`, body);
const get = (url) => new Promise((resolve, reject) => http.get(url, (r) => { let b = ''; r.on('data', (c) => { b += c; }); r.on('end', () => resolve(b)); }).on('error', reject));
const apply = (actions) => api('POST', '/apply', actions);

const FR = { table: 'FormPlus_Formulaires', respondents: 'FormPlus_Repondants', columns: { Name: 'Nom', FormType: 'TypeFormulaire', ModifiedAt: 'DateModif', ModifiedBy: 'ModifiePar', WidgetSectionId: 'IdSectionWidget' } };
const EN = { table: 'FormPlus_Forms', respondents: 'FormPlus_Respondents' };
const FOREIGN = /^FormPlus_(Formulaires|Forms|Repondants|Respondents)$/;

// Tout ce que Form+ a posé dans le document, tel que Grist le garde : tables de Form+ avec leurs colonnes, libellés et nombre de lignes.
const snapshot = async () => {
  const tables = (await api('GET', '/tables/_grist_Tables/records')).records.map((r) => ({ ref: r.id, id: r.fields.tableId }));
  const cols = (await api('GET', '/tables/_grist_Tables_column/records')).records.map((r) => ({ parent: r.fields.parentId, id: r.fields.colId, label: r.fields.label }));
  const out = {};
  for (const t of tables.filter((x) => FOREIGN.test(x.id))) {
    const rows = (await api('GET', `/tables/${t.id}/records`)).records || [];
    const mine = cols.filter((c) => c.parent === t.ref && !/^gristHelper_|^manualSort$/.test(c.id));
    out[t.id] = { colonnes: mine.map((c) => c.id), libelles: Object.fromEntries(mine.map((c) => [c.id, c.label])), lignes: rows.length, rows };
  }
  return out;
};
const names = (s) => Object.keys(s).sort();

// Remet les noms d'un document de l'app aux noms d'AVANT la 040, en place, comme l'aurait fait une ancienne version : un seul lot.
const toLegacy = async ({ sync = false, withRespondents = true } = {}) => {
  const have = new Set((await api('GET', '/tables/_grist_Tables/records')).records.map((r) => r.fields.tableId));
  const actions = [];
  if (have.has(EN.table)) {
    actions.push(['RenameTable', EN.table, FR.table]);
    for (const [en, fr] of Object.entries(FR.columns)) actions.push(['RenameColumn', FR.table, en, fr], ['ModifyColumn', FR.table, fr, { label: fr }]);
  }
  if (have.has(EN.respondents)) actions.push(['RenameTable', EN.respondents, FR.respondents]);
  else if (withRespondents && !have.has(FR.respondents)) actions.push(['AddTable', FR.respondents, [{ id: 'Email', type: 'Text' }]]);
  if (sync) actions.push(['AddColumn', FR.table, 'id_sync', { type: 'Text' }]);
  const res = await apply(actions);
  if (res.error) throw new Error(`remise aux noms d'avant impossible : ${res.error}`);
};
const dropOwn = async () => {
  const have = new Set((await api('GET', '/tables/_grist_Tables/records')).records.map((r) => r.fields.tableId));
  const drop = [...have].filter((t) => FOREIGN.test(t));
  if (drop.length) await apply(drop.map((t) => ['RemoveTable', t]));
};
// En fin de parcours : le document repart avec les tables d'aujourd'hui, vides (celles que l'app crée à la première ouverture), pour que les autres essais réels
// (e2e-*.js) ne tombent pas sur une table d'avant, devant laquelle la fenêtre de mise à jour du kit s'ouvre et bloque l'écran.
const leaveEnglish = async () => {
  await dropOwn();
  await apply([
    ['AddTable', EN.table, [['Name', 'Text'], ['FormType', 'Text'], ['ModifiedAt', 'DateTime'], ['ModifiedBy', 'Text'], ['Definition', 'Text'], ['WidgetSectionId', 'Numeric']].map(([id, type]) => ({ id, type }))],
    ['AddTable', EN.respondents, [{ id: 'Email', type: 'Text' }]],
  ]);
};

(async () => {
  const pluginApi = await get(`${GRIST}/grist-plugin-api.js`);
  const browser = await chromium.launch();
  const problems = [];
  let phase = 'démarrage';
  let hosted = false;

  // Un navigateur neuf par session (l'état que l'app garde dans le navigateur, le guide en cours, la ligne ouverte, ne passe jamais d'un cas au suivant).
  const newSession = async (user = { name: 'test@formplus.local', label: 'Test FormPlus' }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'fr-FR', permissions: ['clipboard-read', 'clipboard-write'], bypassCSP: !process.env.FORMPLUS_CSP });
    await ctx.route('https://docs.getgrist.com/grist-plugin-api.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'Cache-Control': 'no-store' }, body: `eval(${JSON.stringify(pluginApi)});` }));
    // Dans GFS, l'adresse du cadre porte `gfs=<n>` : une redirection l'ajoute à l'adresse que Grist charge.
    await ctx.route(new RegExp(`^http://localhost:${WIDGET_PORT}/poc/widget\\.html`), (route) => {
      const u = new URL(route.request().url());
      if (!hosted || u.searchParams.has('gfs')) return route.continue();
      u.searchParams.set('gfs', '1');
      return route.fulfill({ status: 302, headers: { Location: u.toString(), 'Cache-Control': 'no-store' } });
    });
    ctx.on('page', (p) => p.on('pageerror', (e) => problems.push(`${phase} : ${e.message}`)));
    const page = await ctx.newPage();
    await page.goto(`${GRIST}/test/login?username=${user.name}&name=${encodeURIComponent(user.label)}&next=${encodeURIComponent(GRIST + '/o/' + info.org)}`);
    return { ctx, page };
  };
  const widgetFrame = async (page) => {
    for (let i = 0; i < 100; i++) {
      const f = page.frames().find((fr) => fr.url().includes('widget.html'));
      if (f) return f;
      await page.waitForTimeout(250);
    }
    throw new Error('cadre du widget introuvable');
  };
  const openWidgetPage = async (page, { replyContext = null } = {}) => {
    await page.goto(DOC_URL);
    await page.getByText('FormPlus', { exact: true }).first().click();
    const f = await widgetFrame(page);
    if (replyContext) {
      // Un GFS qui répond à `contexte` (appel n° 1) : la réponse part du parent, comme celle de GFS.
      await page.waitForTimeout(800);
      await page.evaluate((data) => { const fr = [...document.querySelectorAll('iframe')].find((i) => i.src.includes('widget.html')); fr.contentWindow.postMessage({ gfs: 1, type: 'reponse', id: 1, data }, '*'); }, replyContext);
    }
    return f;
  };
  // La fenêtre commune du kit (overlay #nu-modal, bloquante) : ouverte ou non, son texte, ses boutons.
  const windowOf = (f) => f.evaluate(() => {
    const o = document.getElementById('nu-modal');
    if (!o || getComputedStyle(o).display === 'none') return null;
    return { texte: o.textContent.replace(/\s+/g, ' '), boutons: [...o.querySelectorAll('.pp-modal-actions button')].filter((b) => !b.hidden).map((b) => b.textContent.trim()) };
  }).catch(() => null);
  const waitWindow = async (f, ms = 25000) => { for (let t = 0; t < ms; t += 250) { const w = await windowOf(f); if (w) return w; await f.page().waitForTimeout(250); } return null; };
  const screenOf = (f) => f.evaluate(() => {
    const vis = (id) => { const e = document.getElementById(id); return !!e && !!e.offsetParent; };
    return ['start-choices', 'start-panel-guide', 'editor', 'standalone', 'fill'].filter(vis);
  }).catch(() => []);

  // ─── Préparation : un formulaire construit ET publié par l'app (parcours guidé), pour avoir FormPlus_Pub_<id> et une adresse publique.
  phase = 'préparation';
  await dropOwn();
  let publicUrl = null; let tableName = null; let vsId = null;
  {
    const { ctx, page } = await newSession();
    const w = await openWidgetPage(page);
    await w.locator('#start-choices:visible, #editor:visible, #start-panel-guide:visible').first().waitFor({ timeout: 25000 });
    await page.waitForTimeout(2500);
    tableName = `Noms${Date.now().toString(36)}`;
    await w.click('[data-startgo="scratch"]');
    await w.fill('#scratchTable', tableName);
    await w.click('#scratchCreate');
    await w.locator('#start-panel-guide:visible').waitFor({ timeout: 25000 });
    await w.click('#guide-publish');
    await w.locator('[aria-current="step"] .guide-num').filter({ hasText: '2' }).waitFor({ timeout: 25000 });
    const [grist2] = await Promise.all([ctx.waitForEvent('page'), w.click('#guide-open')]);
    await grist2.waitForLoadState();
    await grist2.getByText('Partager', { exact: true }).first().waitFor({ timeout: 30000 });
    await grist2.getByText('Partager', { exact: true }).first().click();
    await grist2.getByText('Copier le lien', { exact: true }).click();
    const link = await grist2.evaluate(() => navigator.clipboard.readText());
    await grist2.close();
    await page.bringToFront();
    await w.locator('#guide-link').focus();
    await page.keyboard.press('Control+V');
    for (let i = 0; i < 80 && !(await w.locator('#editor:visible').count()); i++) {
      const ok = w.locator('#pp-dialog-modal:visible .pp-modal-primary');
      if (await ok.count()) await ok.first().click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(500);
    }
    await w.locator('#editor:visible').waitFor({ timeout: 30000 });
    await w.click('#qadd');
    await w.locator('.qf-label').first().fill('Votre prénom');
    await w.locator('.qf-label').first().blur();
    await w.click('[data-etab="settings"]');
    await page.waitForTimeout(2500);
    const snap = await snapshot();
    check('préparation : le formulaire est enregistré par l’app sous les noms anglais, aucune table française', names(snap).includes(EN.table) && !names(snap).includes(FR.table), JSON.stringify(names(snap)));
    const def = JSON.parse(snap[EN.table].rows[0].fields.Definition);
    publicUrl = def.publicUrl; vsId = def.vsId;
    check('préparation : une adresse publique et sa table FormPlus_Pub_<id>', !!publicUrl && (await api('GET', `/tables/FormPlus_Pub_${vsId}/records`)).records?.length === 1, publicUrl);
    await ctx.close();
  }
  const rowsBefore = async () => (await snapshot())[EN.table] || (await snapshot())[FR.table];

  // ─── A. Propriétaire, app seule ───
  if (CASES.includes('A')) {
    phase = 'A / avant';
    console.log('\n── A. propriétaire, app seule ──');
    await toLegacy();
    const before = await snapshot();
    check('A. le document est bien « d’avant » : tables et colonnes françaises', names(before).join() === [FR.table, FR.respondents].sort().join() && before[FR.table].colonnes.includes('IdSectionWidget') && before[FR.table].colonnes.includes('Nom'), JSON.stringify(names(before)));
    const rowsN = before[FR.table].lignes;
    const definitionBefore = before[FR.table].rows[0].fields.Definition;

    const { ctx, page } = await newSession();
    phase = 'A / réouverture';
    const w = await openWidgetPage(page);
    const win = await waitWindow(w);
    const screensBehind = await screenOf(w);
    check('A. la fenêtre commune s’ouvre, bloquante, AVANT tout écran de l’app (ni éditeur ni écran de départ derrière)', !!win && !screensBehind.includes('editor') && !screensBehind.includes('start-choices'), JSON.stringify({ win: !!win, screensBehind }));
    check('A. elle nomme l’app, dit que les données ne changent pas et les noms qui changent', !!win && /Form\+/.test(win.texte) && /FormPlus_Formulaires/.test(win.texte) && /FormPlus_Forms/.test(win.texte) && /données|data/i.test(win.texte), win && win.texte);
    check('A. rien n’est encore renommé tant que la personne n’a pas cliqué', names(await snapshot()).join() === names(before).join());
    await page.screenshot({ path: path.join(SHOTS, 'A-1-fenetre.png') });
    await w.locator('#nu-modal .pp-modal-primary').click();
    await w.locator('#nu-modal .nu-ok').waitFor({ timeout: 30000 });
    const result = await windowOf(w);
    await page.screenshot({ path: path.join(SHOTS, 'A-2-termine.png') });
    check('A. elle dit « terminé » avec le nombre de lignes vérifiées', !!result && /(Terminé|Done)/.test(result.texte) && new RegExp(`${rowsN}`).test(result.texte), result && result.texte);
    await w.locator('#nu-modal .pp-modal-primary').click();
    await page.waitForTimeout(3000);
    const after = await snapshot();
    check('A. tables anglaises, aucune table française', names(after).join() === [EN.table, EN.respondents].sort().join(), JSON.stringify(names(after)));
    check('A. colonnes anglaises (Name, FormType, ModifiedAt, ModifiedBy, Definition, WidgetSectionId)', ['Name', 'FormType', 'ModifiedAt', 'ModifiedBy', 'Definition', 'WidgetSectionId'].every((c) => after[EN.table].colonnes.includes(c)) && !after[EN.table].colonnes.includes('Nom'), JSON.stringify(after[EN.table] && after[EN.table].colonnes));
    check('A. les libellés suivent les noms', ['Name', 'FormType', 'ModifiedAt', 'ModifiedBy', 'WidgetSectionId'].every((c) => after[EN.table].libelles[c] === c), JSON.stringify(after[EN.table] && after[EN.table].libelles));
    check('A. le même nombre de lignes, les mêmes numéros de ligne (ce que GFS garde comme `fichier.id`), la même Definition', after[EN.table].lignes === rowsN && after[EN.table].rows[0].fields.Definition === definitionBefore && JSON.stringify(after[EN.table].rows.map((r) => r.id)) === JSON.stringify(before[FR.table].rows.map((r) => r.id)), JSON.stringify(after[EN.table].rows.map((r) => r.id)));
    check('A. la section du widget est restée liée à sa ligne (WidgetSectionId)', Number(after[EN.table].rows[0].fields.WidgetSectionId) > 0, String(after[EN.table].rows[0].fields.WidgetSectionId));
    const stillOpen = await windowOf(w);
    check('A. la fenêtre est refermée, l’app a la main', !stillOpen);
    await w.locator('#editor:visible, #start-choices:visible').first().waitFor({ timeout: 30000 });
    check('A. l’éditeur ouvre le formulaire d’avant sous les noms anglais (pas l’écran de départ)', (await screenOf(w)).includes('editor'), JSON.stringify(await screenOf(w)));
    // Une modification : elle s'écrit dans FormPlus_Forms, jamais dans une table française recréée.
    await w.click('#qadd');
    await w.locator('.qf-label').last().fill('Après la mise à jour');
    await w.locator('.qf-label').last().blur();
    await w.click('[data-etab="settings"]');
    await page.waitForTimeout(2500);
    const edited = await snapshot();
    check('A. la modification est dans FormPlus_Forms, aucune table ni colonne française recréée', names(edited).join() === names(after).join() && edited[EN.table].rows[0].fields.Definition.includes('Après la mise à jour') && !edited[EN.table].colonnes.includes('Nom'), JSON.stringify(names(edited)));
    await ctx.close();

    // Rouvert : plus de fenêtre.
    phase = 'A / rouvert';
    const second = await newSession();
    const w2 = await openWidgetPage(second.page);
    await w2.locator('#editor:visible, #start-choices:visible').first().waitFor({ timeout: 30000 });
    await second.page.waitForTimeout(1500);
    check('A. rouvert : plus de fenêtre, le formulaire est là', !(await windowOf(w2)) && (await screenOf(w2)).includes('editor'));
    await second.ctx.close();

    // Un visiteur anonyme du lien public, après le renommage.
    phase = 'A / visiteur';
    const anon = await browser.newContext({ viewport: { width: 900, height: 900 }, locale: 'fr-FR', bypassCSP: !process.env.FORMPLUS_CSP });
    await anon.route('https://docs.getgrist.com/grist-plugin-api.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: `eval(${JSON.stringify(pluginApi)});` }));
    const v = await anon.newPage();
    v.on('pageerror', (e) => problems.push(`visiteur : ${e.message}`));
    await v.goto(publicUrl.replace(/^https?:\/\/[^/]+/, `http://localhost:${WIDGET_PORT}`));
    await v.locator('#fill-card form').waitFor({ timeout: 30000 });
    const text = await v.locator('#fill-card').innerText();
    await v.screenshot({ path: path.join(SHOTS, 'A-3-visiteur.png'), fullPage: true });
    check('A. le visiteur anonyme voit les questions de la Definition après le renommage', text.includes('Votre prénom') && text.includes('Après la mise à jour'), JSON.stringify(text.slice(0, 200)));
    await v.locator('#f input[type=text]:not([name="_website"])').first().fill('Camille');
    await v.locator('#pv-submit-btn').click();
    await v.waitForTimeout(3000);
    const recs = (await api('GET', `/tables/${tableName}/records`)).records || [];
    check('A. sa réponse arrive dans la table de la personne', recs.some((r) => Object.values(r.fields).includes('Camille')), JSON.stringify(recs.map((r) => r.fields)));
    const noOwnWrite = (await snapshot());
    check('A. il n’a écrit dans aucune table FormPlus_… (ni Forms, ni Respondents)', noOwnWrite[EN.table].lignes === rowsN && noOwnWrite[EN.respondents].lignes === 0);
    await anon.close();
  }

  // ─── F. Un document qui porte les deux jeux de noms ───
  // Ce que fait une restauration qui recrée l'ancienne table (la corbeille de GFS garde le nom de la table « tel que le manifeste le dit », consigne 042) : l'app lit UNE
  // des deux (celle qui a des lignes, l'anglaise si les deux en ont), n'ouvre aucune fenêtre, ne renomme rien, ne fusionne rien, n'écrit pas dans l'autre.
  if (CASES.includes('F')) {
    console.log('\n── F. les deux jeux de noms dans le même document ──');
    phase = 'F / préparation';
    const base = (await snapshot())[EN.table];
    check('F. départ : la table anglaise porte le formulaire construit plus haut', !!base && base.lignes === 1, JSON.stringify(base && base.lignes));
    const mine = base.rows[0].fields;
    const legacyDef = JSON.stringify({ ...JSON.parse(mine.Definition), formTitle: 'Restauré par la corbeille' });
    await apply([['AddTable', FR.table, [['Nom', 'Text'], ['TypeFormulaire', 'Text'], ['DateModif', 'DateTime'], ['ModifiePar', 'Text'], ['Definition', 'Text'], ['IdSectionWidget', 'Numeric']].map(([id, type]) => ({ id, type }))]]);
    await apply([['AddRecord', FR.table, null, { Nom: 'Restauré par la corbeille', TypeFormulaire: 'formulaire', ModifiePar: 'Form+', Definition: legacyDef, IdSectionWidget: mine.WidgetSectionId }]]);
    const edit = async (session, label) => {
      const { ctx, page } = session;
      const w = await openWidgetPage(page);
      await w.locator('#editor:visible, #start-choices:visible').first().waitFor({ timeout: 30000 });
      await page.waitForTimeout(3500);
      const win = await windowOf(w);
      const screens = await screenOf(w);
      if (screens.includes('editor')) {
        await w.click('#qadd');
        await w.locator('.qf-label').last().fill(label);
        await w.locator('.qf-label').last().blur();
        await w.click('[data-etab="settings"]');
        await page.waitForTimeout(2500);
      }
      return { win, screens, page, ctx };
    };
    const has = (snap, table, text) => !!snap[table] && snap[table].rows.some((r) => String(r.fields.Definition).includes(text));
    // F1 : les deux ont une ligne : l'anglaise l'emporte.
    phase = 'F1';
    const f1 = await edit(await newSession(), 'Écrit avec les deux tables pleines');
    await f1.page.screenshot({ path: path.join(SHOTS, 'F-1-deux-jeux.png') });
    const s1 = await snapshot();
    check('F1. les deux tables portent une ligne : aucune fenêtre de mise à jour (rien à renommer)', !f1.win, f1.win && f1.win.texte);
    check('F1. l’éditeur du formulaire s’ouvre', f1.screens.includes('editor'), JSON.stringify(f1.screens));
    check('F1. la modification s’écrit dans FormPlus_Forms (l’anglaise l’emporte quand les deux ont des lignes)', has(s1, EN.table, 'Écrit avec les deux tables pleines'));
    check('F1. …et rien n’est écrit dans la table d’avant, ni renommé, ni fusionné', !has(s1, FR.table, 'Écrit avec') && s1[FR.table].lignes === 1 && s1[FR.table].colonnes.includes('Nom') && s1[EN.table].lignes === 1, JSON.stringify(names(s1)));
    await f1.ctx.close();
    // F2 : seule l'ancienne a des lignes (l'anglaise est vidée) : l'app lit l'ancienne, par ses colonnes d'avant.
    phase = 'F2';
    await apply([['RemoveRecord', EN.table, s1[EN.table].rows[0].id]]);
    const f2 = await edit(await newSession(), 'Écrit avec la table d’avant seule pleine');
    await f2.page.screenshot({ path: path.join(SHOTS, 'F-2-ancienne-seule-pleine.png') });
    const s2 = await snapshot();
    check('F2. seule la table d’avant a une ligne : aucune fenêtre, l’éditeur s’ouvre', !f2.win && f2.screens.includes('editor'), JSON.stringify({ win: f2.win && f2.win.texte, screens: f2.screens }));
    check('F2. la modification s’écrit dans FormPlus_Formulaires, par les colonnes d’avant', has(s2, FR.table, 'Écrit avec la table d’avant seule pleine'));
    check('F2. …la table anglaise reste vide, aucune colonne ni table de plus', s2[EN.table].lignes === 0 && names(s2).join() === names(s1).join() && s2[FR.table].lignes === 1, JSON.stringify(names(s2)));
    await f2.ctx.close();
    // Retour à l'état d'avant le cas : la table d'avant retirée, la ligne anglaise rendue (la suite part d'un document à noms anglais).
    await apply([['RemoveTable', FR.table], ['AddRecord', EN.table, null, { ...mine, Definition: JSON.stringify(JSON.parse(mine.Definition)) }]]);
  }

  // ─── B. Pas propriétaire ───
  if (CASES.includes('B')) {
    console.log('\n── B. éditeur du document, pas propriétaire ──');
    phase = 'B / préparation';
    await toLegacy();
    const accessBefore = await api('GET', '/access');
    const grant = await api('PATCH', '/access', { delta: { users: { [EDITOR]: 'editors' } } });
    check('B. une seconde identité est éditrice du document', !(grant && grant.error), JSON.stringify(grant));
    const before = await snapshot();
    const { ctx, page } = await newSession({ name: EDITOR, label: 'Éditeur' });
    phase = 'B / ouverture';
    await page.goto(DOC_URL);
    await page.getByText('FormPlus', { exact: true }).first().click({ timeout: 30000 });
    const w = await widgetFrame(page);
    await w.locator('#editor:visible, #start-choices:visible, #fill:visible').first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(4000);
    check('B. aucune fenêtre de mise à jour pour qui n’est pas propriétaire', !(await windowOf(w)));
    await page.screenshot({ path: path.join(SHOTS, 'B-1-editeur.png') });
    const screens = await screenOf(w);
    check('B. l’app lit les noms d’avant : l’éditeur du formulaire existant s’ouvre (pas l’écran de départ)', screens.includes('editor'), JSON.stringify(screens));
    check('B. rien n’est renommé', names(await snapshot()).join() === names(before).join() && (await snapshot())[FR.table].colonnes.includes('IdSectionWidget'));
    await w.click('#qadd');
    await w.locator('.qf-label').last().fill('Écrit par un éditeur');
    await w.locator('.qf-label').last().blur();
    await w.click('[data-etab="settings"]');
    await page.waitForTimeout(2500);
    const after = await snapshot();
    check('B. sa modification s’écrit dans FormPlus_Formulaires, colonnes d’avant', !!after[FR.table] && after[FR.table].rows[0].fields.Definition.includes('Écrit par un éditeur'), JSON.stringify(Object.keys(after)));
    check('B. aucune table ni colonne anglaise posée à côté', names(after).join() === names(before).join() && !after[FR.table].colonnes.includes('Name'), JSON.stringify(names(after)));
    await ctx.close();
    await api('PATCH', '/access', { delta: { users: { [EDITOR]: null } } });
    void accessBefore;
  }

  // ─── C. Table que Sync+ utilise ───
  if (CASES.includes('C')) {
    console.log('\n── C. une table de Sync+ (colonne id_sync) ──');
    phase = 'C / préparation';
    const have = new Set((await api('GET', '/tables/_grist_Tables/records')).records.map((r) => r.fields.tableId));
    if (have.has(EN.table)) await toLegacy({ sync: true }); else { const cols = (await snapshot())[FR.table]; if (!cols.colonnes.includes('id_sync')) await apply([['AddColumn', FR.table, 'id_sync', { type: 'Text' }]]); }
    const before = await snapshot();
    check('C. le document est d’avant, avec une table de Sync+', before[FR.table] && before[FR.table].colonnes.includes('id_sync') && !!before[FR.respondents], JSON.stringify(names(before)));
    const { ctx, page } = await newSession();
    phase = 'C / ouverture';
    const w = await openWidgetPage(page);
    const win = await waitWindow(w);
    check('C. la fenêtre s’ouvre et dit qu’une table garde son ancien nom (Sync+)', !!win && /Sync\+/.test(win.texte) && /FormPlus_Formulaires/.test(win.texte), win && win.texte);
    await page.screenshot({ path: path.join(SHOTS, 'C-1-fenetre-sync.png') });
    await w.locator('#nu-modal .pp-modal-primary').click();
    await w.locator('#nu-modal .nu-ok').waitFor({ timeout: 30000 });
    await w.locator('#nu-modal .pp-modal-primary').click();
    await page.waitForTimeout(3000);
    const after = await snapshot();
    check('C. la table des formulaires garde son nom ET ses colonnes d’avant', !!after[FR.table] && after[FR.table].colonnes.includes('Nom') && !after[FR.table].colonnes.includes('Name') && !names(after).includes(EN.table), JSON.stringify(names(after)));
    check('C. la table-sonde, elle, est renommée', names(after).includes(EN.respondents) && !names(after).includes(FR.respondents), JSON.stringify(names(after)));
    await w.locator('#editor:visible, #start-choices:visible').first().waitFor({ timeout: 30000 });
    check('C. l’app lit la table gardée par ses noms d’avant : l’éditeur du formulaire s’ouvre', (await screenOf(w)).includes('editor'), JSON.stringify(await screenOf(w)));
    await ctx.close();
  }

  // ─── D. Dans GFS (simulé) ───
  if (CASES.includes('D')) {
    console.log('\n── D. dans GFS (simulé : gfs=1, contexte.role) ──');
    for (const proprietaire of [true, false, null]) {
      phase = `D / role.proprietaire=${proprietaire}`;
      await dropOwn();
      await apply([['AddTable', FR.table, [['Nom', 'Text'], ['TypeFormulaire', 'Text'], ['DateModif', 'DateTime'], ['ModifiePar', 'Text'], ['Definition', 'Text'], ['IdSectionWidget', 'Numeric']].map(([id, type]) => ({ id, type }))],
        ['AddTable', FR.respondents, [{ id: 'Email', type: 'Text' }]]]);
      await apply([['AddRecord', FR.table, null, { Nom: 'Un formulaire d’avant', TypeFormulaire: 'formulaire', ModifiePar: 'Form+', Definition: JSON.stringify({ vsId: 9999, formTitle: 'Un formulaire d’avant', questions: [] }) }]]);
      hosted = true;
      const { ctx, page } = await newSession();
      const w = await openWidgetPage(page, { replyContext: { role: { proprietaire, responsableDe: [] } } });
      if (proprietaire) {
        const win = await waitWindow(w, 20000);
        check('D. role.proprietaire: true : la fenêtre s’ouvre, sans preuve de l’app', !!win && /Form\+/.test(win.texte), win && win.texte);
        await w.locator('#nu-modal .pp-modal-primary').click();
        await w.locator('#nu-modal .nu-ok').waitFor({ timeout: 30000 });
        await w.locator('#nu-modal .pp-modal-primary').click();
        await page.waitForTimeout(2500);
        check('D. les noms passent en anglais dans GFS aussi', names(await snapshot()).join() === [EN.table, EN.respondents].sort().join(), JSON.stringify(names(await snapshot())));
      } else {
        await page.waitForTimeout(7000);
        check(`D. role.proprietaire: ${proprietaire} (alors que la personne est propriétaire) : aucune fenêtre, la parole de GFS fait foi`, !(await windowOf(w)));
        check(`D. …et rien n’est renommé (${proprietaire})`, names(await snapshot()).join() === [FR.table, FR.respondents].sort().join(), JSON.stringify(names(await snapshot())));
      }
      hosted = false;
      await ctx.close();
    }
  }

  // ─── E. Refus de Grist ───
  if (CASES.includes('E')) {
    console.log('\n── E. Grist refuse le lot ──');
    phase = 'E';
    await dropOwn();
    await apply([['AddTable', FR.table, [['Nom', 'Text'], ['TypeFormulaire', 'Text'], ['DateModif', 'DateTime'], ['ModifiePar', 'Text'], ['Definition', 'Text'], ['IdSectionWidget', 'Numeric']].map(([id, type]) => ({ id, type }))]]);
    await apply([['AddRecord', FR.table, null, { Nom: 'Un formulaire d’avant', TypeFormulaire: 'formulaire', ModifiePar: 'Form+', Definition: JSON.stringify({ vsId: 9999, formTitle: 'Un formulaire d’avant', questions: [] }) }]]);
    const { ctx, page } = await newSession();
    // Le refus : une vraie règle d'accès de Grist qui interdit à tout le monde de modifier le schéma (« Blocked by table structure access rules »), posée par l'API puis retirée en fin de cas.
    const ruleSet = await apply([['AddRecord', '_grist_ACLResources', -1, { tableId: '*', colIds: '*' }], ['AddRecord', '_grist_ACLRules', null, { resource: -1, aclFormula: 'True', permissionsText: '-S', rulePos: 1 }]]);
    check('E. une règle d’accès interdit de modifier le schéma', !ruleSet.error, JSON.stringify(ruleSet).slice(0, 200));
    const w = await openWidgetPage(page);
    const win = await waitWindow(w);
    check('E. la fenêtre s’ouvre', !!win);
    await w.locator('#nu-modal .pp-modal-primary').click();
    await page.waitForTimeout(4000);
    const refused = await windowOf(w);
    await page.screenshot({ path: path.join(SHOTS, 'E-1-refus.png') });
    check('E. le refus est dit, avec « Réessayer » et « Continuer sans mettre à jour »', !!refused && refused.boutons.length === 2, JSON.stringify(refused));
    check('E. rien n’a changé dans le document', names(await snapshot()).join() === [FR.table].join());
    // Continuer sans mettre à jour : l'app reste sur les noms d'avant.
    const skip = (refused && refused.boutons.find((b) => /Continuer|Continue/.test(b))) || 'Continuer sans mettre à jour';
    await w.locator('#nu-modal .pp-modal-actions button', { hasText: skip }).click();
    await w.locator('#editor:visible, #start-choices:visible').first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(1500);
    check('E. après « Continuer sans mettre à jour », l’app ouvre le formulaire d’avant, sur les noms d’avant', !(await windowOf(w)) && names(await snapshot()).join() === [FR.table].join(), JSON.stringify(names(await snapshot())));
    await ctx.close();
    const rules = (await api('GET', '/tables/_grist_ACLRules/records')).records.filter((r) => r.fields.permissionsText === '-S' && r.fields.aclFormula === 'True');
    const resources = (await api('GET', '/tables/_grist_ACLResources/records')).records.filter((r) => r.fields.tableId === '*' && r.fields.colIds === '*');
    await apply([...rules.map((r) => ['RemoveRecord', '_grist_ACLRules', r.id]), ...resources.map((r) => ['RemoveRecord', '_grist_ACLResources', r.id])]);
  }

  phase = 'remise en état';
  await leaveEnglish();
  check('aucune erreur de page pendant tout le parcours', problems.length === 0, problems.join(' | '));
  await browser.close();
  console.log(`\nCaptures : ${SHOTS}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('✗ exception :', e.message); process.exit(1); });
