#!/usr/bin/env node
// Préremplir des champs par l'adresse (demande d'Antoine, 4 déc) contre un VRAI Grist (celui de start-grist-test.sh).
// Le parcours, de la case cochée dans l'éditeur à la réponse d'un visiteur anonyme :
//   1. parcours guidé complet (Publier, Copier le lien, coller), comme e2e-test-mode.js ;
//   2. dans l'éditeur : un champ natif de la copie gérée par Form+ reçoit « Peut être prérempli par le lien » (option Grist
//      formAcceptFromUrl, relue dans _grist_Views_section_field) ; trois questions FormPlus sont ajoutées, ouvertes au lien
//      (un texte, un choix, un texte masqué) ;
//   3. onglet Paramètres, « Lien prérempli » : on tape les valeurs, l'adresse se construit (dans le fragment, jamais dans
//      la requête envoyée au serveur) ;
//   4. un visiteur ANONYME ouvre cette adresse : champs remplis, mention « préremplies », question masquée cachée, et sa
//      réponse part avec TOUTES les valeurs, la masquée comprise ;
//   5. la forme de Grist (?Colonne=valeur avant le #) marche aussi ; une valeur invalide ne remplit rien ; un champ natif
//      non ouvert au lien ne se remplit jamais, quoi que dise l'adresse ; une valeur n'est jamais interprétée comme du HTML.
//
// Usage : tests/grist-env/start-grist-test.sh   (une fois, démarre Grist et sert le widget)
//         NODE_PATH=$(npm root -g) node tests/grist-env/e2e-prefill.js [dossier_captures]
//         (avec la politique de sécurité appliquée : voir serveur-csp.js, puis FORMPLUS_CSP=1)
// Variables : GRIST_PORT (8484), WIDGET_PORT (8010), GRIST_TEST_STATE_DIR (~/.formplus-grist-test).
// Sort avec un code non nul au premier contrôle qui échoue (les captures déjà prises restent).
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

const GRIST_PORT = process.env.GRIST_PORT || '8484';
const WIDGET_PORT = process.env.WIDGET_PORT || '8010';
const STATE_DIR = process.env.GRIST_TEST_STATE_DIR || path.join(os.homedir(), '.formplus-grist-test');
const SHOTS = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'formplus-e2e-prefill-'));
const info = JSON.parse(fs.readFileSync(path.join(STATE_DIR, 'grist-test-doc.json'), 'utf8'));
const GRIST = `http://localhost:${GRIST_PORT}`;
const DOC_URL = `${GRIST}/o/${info.org}/${info.docId}`;
fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
// Les Paramètres sont en parties repliées (audit d'interface, lot 4) : ouvrir celle qu'on va toucher, comme la personne.
const openPart = async (w, id) => { if (!(await w.locator(`#${id}[open]`).count())) await w.click(`#${id} > summary`); };
const check = (name, cond, detail) => {
  console.log(`${cond ? '✓' : '✗'} ${name}${!cond && detail ? ` — ${detail}` : ''}`);
  if (!cond) failed++;
};
const apiKey = () => fs.readFileSync(path.join(STATE_DIR, 'apikey.txt'), 'utf8').trim();
const api = (method, route, body) => new Promise((resolve, reject) => {
  const data = body ? JSON.stringify(body) : null;
  const req = http.request(`${GRIST}/o/${info.org}/api/docs/${info.docId}${route}`, { method, headers: { Authorization: `Bearer ${apiKey()}`, 'Content-Type': 'application/json' } }, (r) => { let b = ''; r.on('data', (c) => { b += c; }); r.on('end', () => { let j = {}; try { j = JSON.parse(b || '{}'); } catch (e) { j = { raw: b }; } resolve(j); }); });
  req.on('error', reject); if (data) req.write(data); req.end();
});
const get = (url) => new Promise((resolve, reject) => http.get(url, (r) => { let b = ''; r.on('data', (c) => { b += c; }); r.on('end', () => resolve(b)); }).on('error', reject));

(async () => {
  const pluginApi = await get(`${GRIST}/grist-plugin-api.js`);
  const browser = await chromium.launch();
  // bypassCSP : ce Grist de test est en HTTP nu, le `connect-src 'self' https:` du widget bloquerait ses appels vers lui (voir tests/grist-env/README.md, point 5).
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'fr-FR', permissions: ['clipboard-read', 'clipboard-write'], bypassCSP: !process.env.FORMPLUS_CSP });
  const routePlugin = (c) => c.route('https://docs.getgrist.com/grist-plugin-api.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: `eval(${JSON.stringify(pluginApi)});` }));
  await routePlugin(ctx);
  const problems = [];
  ctx.on('page', (p) => p.on('pageerror', (e) => problems.push(`PAGEERROR ${e.message}`)));

  const page = await ctx.newPage();
  await page.goto(`${GRIST}/test/login?username=test@formplus.local&name=Test%20FormPlus&next=${encodeURIComponent(GRIST + '/o/' + info.org)}`);

  const widget = async () => {
    for (let i = 0; i < 60; i++) {
      const f = page.frames().find((fr) => fr.url().includes('widget.html'));
      if (f) return f;
      await page.waitForTimeout(250);
    }
    throw new Error('cadre du widget introuvable');
  };
  // Un widget neuf : on retire les formulaires gardés par les essais d'avant, comme un premier usage.
  const rows0 = await api('GET', '/tables/FormPlus_Forms/records');
  if (rows0.records && rows0.records.length) await api('POST', '/apply', [['BulkRemoveRecord', 'FormPlus_Forms', rows0.records.map((r) => r.id)]]);
  await page.goto(DOC_URL);
  await page.getByText('FormPlus', { exact: true }).first().click();
  let w = await widget();
  await w.locator('#start-choices:visible, #editor:visible, #start-panel-guide:visible').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(2500); // le widget choisit son écran en plusieurs temps : attendre qu'il ait fini
  await w.locator('#start-choices:visible').waitFor({ timeout: 10000 });

  // ─── 1. Le parcours guidé, de bout en bout ───
  const table = `Prerempli${Date.now().toString(36)}`;
  await w.click('[data-startgo="scratch"]');
  await w.fill('#scratchTable', table);
  await w.click('#scratchCreate');
  await w.locator('#start-panel-guide:visible').waitFor({ timeout: 20000 });
  await w.click('#guide-publish'); // Form+ publie lui-même la section qu'il vient de créer
  await w.locator('[aria-current="step"] .guide-num').filter({ hasText: '2' }).waitFor({ timeout: 20000 });
  const [grist2] = await Promise.all([ctx.waitForEvent('page'), w.click('#guide-open')]);
  await grist2.waitForLoadState();
  await grist2.getByText('Partager', { exact: true }).first().waitFor({ timeout: 30000 });
  await grist2.getByText('Partager', { exact: true }).first().click();
  await grist2.getByText('Copier le lien', { exact: true }).click();
  const link = await grist2.evaluate(() => navigator.clipboard.readText());
  check('Grist a copié un lien de formulaire', /\/forms\/[^/]+\/\d+$/.test(link), link);
  await grist2.close();
  await page.bringToFront();
  await w.locator('#guide-link').focus();
  await page.keyboard.press('Control+V');
  for (let i = 0; i < 60 && !(await w.locator('#editor:visible').count()); i++) {
    const ok = w.locator('#pp-dialog-modal:visible .pp-modal-primary');
    if (await ok.count()) await ok.first().click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(500);
  }
  await w.locator('#editor:visible').waitFor({ timeout: 30000 }).catch(async (e) => {
    await w.locator('body').screenshot({ path: path.join(SHOTS, 'ECHEC-apres-collage.png') });
    throw new Error(`${e.message.split('\n')[0]} (message du guide : ${JSON.stringify(await w.locator('#guide-msg').innerText().catch(() => '(absent)'))})`);
  });
  check('le collage a suffi : l’éditeur de questions est affiché', true);

  // ─── 2. Le champ natif de la copie : « Peut être prérempli par le lien » ───
  // Le formulaire que crée « Partir de zéro » est vide (aucun champ natif) : on y pose le champ « A » de la table, par la
  // même action que le glisser-déposer d'une colonne dans un formulaire Grist, sur la copie que Form+ gère.
  const def0 = JSON.parse((await api('GET', '/tables/FormPlus_Forms/records')).records[0].fields.Definition);
  const tables = (await api('GET', '/tables/_grist_Tables/records')).records || [];
  const tref = (tables.find((t) => t.fields.tableId === table) || {}).id;
  const cols = (await api('GET', '/tables/_grist_Tables_column/records')).records || [];
  const colA = cols.find((c) => c.fields.parentId === tref && c.fields.colId === 'A');
  check('la copie gérée et la colonne A sont retrouvées dans Grist', !!def0.vsId && !!colA, JSON.stringify({ vsId: def0.vsId, tref, colA: colA && colA.id }));
  await api('POST', '/apply', [['AddRecord', '_grist_Views_section_field', null, { parentId: def0.vsId, colRef: colA.id, parentPos: 1 }]]);
  await page.reload();
  const wr = await widget();
  await wr.locator('#editor:visible').waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  await wr.locator('.qcard-native .qcard-toggle').first().click({ timeout: 20000 }); // les champs natifs, comme les questions, s'ouvrent repliés
  await wr.locator('.qcard-native [data-native-accept]').first().waitFor({ timeout: 20000 });
  w = wr;
  const nativeBoxes = w.locator('.qcard-native [data-native-accept]');
  const nativeCount = await nativeBoxes.count();
  check('les champs natifs de la copie proposent la case', nativeCount >= 1, String(nativeCount));
  const nativeCol = await nativeBoxes.first().getAttribute('data-native-col');
  const nativeFieldId = Number(await nativeBoxes.first().getAttribute('data-native-accept'));
  check('chaque case porte le nom de la colonne', !!nativeCol, nativeCol);
  check('au départ, la case est décochée (Grist : option fermée)', !(await nativeBoxes.first().isChecked()));
  await w.locator('body').screenshot({ path: path.join(SHOTS, '1-champ-natif-case.png') });
  await nativeBoxes.first().check();
  await page.waitForTimeout(1500);
  const fieldOpts = async () => {
    const f = await api('GET', '/tables/_grist_Views_section_field/records');
    const rec = (f.records || []).find((r) => r.id === nativeFieldId);
    return rec ? JSON.parse(rec.fields.widgetOptions || '{}') : null;
  };
  check('Grist a bien enregistré formAcceptFromUrl sur le champ de la copie', (await fieldOpts())?.formAcceptFromUrl === true, JSON.stringify(await fieldOpts()));

  // ─── 2. Trois questions FormPlus ouvertes au lien ───
  const addQuestion = async (label, { kind = null, choices = null, hidden = false } = {}) => {
    await w.click('#qadd');
    if (kind) {
      await w.locator('[data-role="type-toggle"]:visible').last().click();
      await w.locator(`.qtype-popover:not(.hidden) .qtype-opt[data-kind="${kind}"]`).evaluate((el) => el.click());
    }
    await w.locator('.qf-label').last().fill(label);
    if (choices) await w.locator('.qf-choices:visible').last().fill(choices);
    await w.locator('.qf-accept-url:visible').last().check();
    if (hidden) await w.locator('.qf-url-hidden:visible').last().check();
    await w.locator('.qf-label').last().blur();
    await w.locator('#qadd').focus(); // quitter la carte l'enregistre
    await page.waitForTimeout(1200);
  };
  await addQuestion('Votre ville');
  await addQuestion('Statut', { kind: 'select', choices: 'Nouveau\nConnu' });
  await addQuestion('Source', { hidden: true });
  const saved0 = ((await api('GET', '/tables/FormPlus_Forms/records')).records || [])[0];
  const paramNames = JSON.parse(saved0.fields.Definition).questions.map((q) => q.urlParam); // une seule carte ouverte à la fois : les noms se lisent dans le document
  check('chaque question a reçu un nom de paramètre d’après son libellé', JSON.stringify(paramNames) === JSON.stringify(['votre_ville', 'statut', 'source']), JSON.stringify(paramNames));
  await w.locator('body').screenshot({ path: path.join(SHOTS, '2-questions-ouvertes-au-lien.png'), fullPage: true });
  await w.click('[data-etab="settings"]');
  await page.waitForTimeout(1500);
  const defRows = await api('GET', '/tables/FormPlus_Forms/records');
  const def = JSON.parse(defRows.records[0].fields.Definition);
  const qByLabel = (l) => (def.questions || []).find((q) => q.label === l);
  check('la Definition garde les réglages de lien',
    qByLabel('Votre ville')?.acceptFromUrl === true && qByLabel('Votre ville')?.urlParam === 'votre_ville'
    && qByLabel('Statut')?.urlParam === 'statut' && qByLabel('Source')?.urlHidden === true && !qByLabel('Votre ville')?.urlHidden,
    JSON.stringify(def.questions));

  // ─── 3. Onglet Paramètres : le générateur de lien prérempli ───
  await openPart(w, 'set-prefill');
  await w.locator('#prefill-builder .prefill-row').first().waitFor({ timeout: 15000 });
  const params = await w.locator('#prefill-builder .prefill-row').evaluateAll((els) => els.map((e) => e.dataset.param));
  check('le générateur propose le champ natif ouvert puis les trois questions', JSON.stringify(params) === JSON.stringify([nativeCol, 'votre_ville', 'statut', 'source']), JSON.stringify(params));
  const base = (await w.locator('#prefill-url').innerText()).trim();
  check('sans valeur : l’adresse à diffuser, telle quelle', base === def.publicUrl, base);
  const row = (p) => w.locator(`#prefill-builder .prefill-row[data-param="${p}"]`);
  const VILLE = 'Saint-Étienne & Co';
  await row(nativeCol).locator('input, textarea, select').first().fill('Jean Dupont');
  await row('votre_ville').locator('input').fill(VILLE);
  await row('statut').locator('select').selectOption('Connu');
  await row('source').locator('input').fill('newsletter');
  const prefilledUrl = (await w.locator('#prefill-url').innerText()).trim();
  check('l’adresse se construit dans le fragment, après le lien du formulaire', prefilledUrl.startsWith(`${def.publicUrl}&`) && !prefilledUrl.includes('?'), prefilledUrl);
  check('…avec les quatre valeurs, encodées', prefilledUrl.includes(`${encodeURIComponent(nativeCol)}=Jean%20Dupont`) && prefilledUrl.includes('votre_ville=Saint-%C3%89tienne%20%26%20Co') && prefilledUrl.includes('statut=Connu') && prefilledUrl.includes('source=newsletter'), prefilledUrl);
  await w.locator('body').screenshot({ path: path.join(SHOTS, '3-generateur-lien-prerempli.png'), fullPage: true });
  await w.click('[data-etab="questions"]');
  await w.click('[data-etab="settings"]');
  check('revenir sur Paramètres garde ce qui a été tapé', (await row('votre_ville').locator('input').inputValue()) === VILLE);

  // ─── 4. Un visiteur ANONYME ouvre l'adresse préremplie ───
  const toLocal = (u) => u.replace(/^https?:\/\/[^/]+/, `http://localhost:${WIDGET_PORT}`);
  const anon = await browser.newContext({ viewport: { width: 900, height: 1100 }, locale: 'fr-FR', bypassCSP: !process.env.FORMPLUS_CSP });
  await routePlugin(anon);
  const visit = async (url, tag) => {
    const v = await anon.newPage();
    v.on('pageerror', (e) => problems.push(`${tag} PAGEERROR ${e.message}`));
    v.on('console', (m) => { if (process.env.FORMPLUS_CSP && (m.type() === 'error' || m.type() === 'warning')) problems.push(`${tag} CONSOLE ${m.type()} ${m.text().slice(0, 200)}`); });
    await v.goto(toLocal(url));
    await v.locator('#fill-card form').waitFor({ timeout: 30000 }).catch(async (e) => {
      await v.screenshot({ path: path.join(SHOTS, `ECHEC-${tag}.png`) });
      throw new Error(`${e.message.split('\n')[0]} (page : ${JSON.stringify((await v.locator('#fill-card').innerText().catch(() => '?')).slice(0, 200))})`);
    });
    await v.waitForTimeout(800);
    return v;
  };
  const qid = (l) => qByLabel(l).id;
  let v = await visit(prefilledUrl, 'visiteur');
  check('natif ouvert au lien : rempli', (await v.locator(`[data-col="${nativeCol}"] input, [data-col="${nativeCol}"] textarea`).first().inputValue()) === 'Jean Dupont');
  check('question texte : remplie (caractères spéciaux intacts)', (await v.locator(`#eq-${qid('Votre ville')}`).inputValue()) === VILLE);
  check('question à choix : le choix est sélectionné', (await v.locator(`#eq-${qid('Statut')}`).inputValue()) === 'Connu');
  check('question masquée : cachée au visiteur', !(await v.locator(`[data-extra="${qid('Source')}"]`).isVisible()) && (await v.locator(`#eq-${qid('Source')}`).inputValue()) === 'newsletter');
  check('une mention dit que des réponses sont préremplies', (await v.locator('.pv-prefill-note').count()) === 1 && /préremplies/.test(await v.locator('.pv-prefill-note').innerText()));
  await v.screenshot({ path: path.join(SHOTS, '4-visiteur-prerempli.png'), fullPage: true });
  await v.locator('#pv-submit-btn').click();
  await v.waitForTimeout(2500);
  check('le visiteur envoie', (await v.locator('#send-another-btn').count()) === 1, (await v.locator('#fill-card').innerText()).slice(0, 200));
  const answers = ((await api('GET', `/tables/${table}/records`)).records || []).map((r) => Object.values(r.fields).map(String));
  const mine = answers.find((vals) => vals.includes('Jean Dupont'));
  check('la réponse part avec toutes les valeurs, la question masquée comprise', !!mine && mine.includes(VILLE) && mine.includes('Connu') && mine.includes('newsletter'), JSON.stringify(answers));
  await v.close();

  // ─── 5. Autres formes et cas limites ───
  // 5a. La forme de Grist : ?Colonne=valeur avant le #.
  v = await visit(`${def.publicUrl.replace('#', `?${encodeURIComponent(nativeCol)}=Bob#`)}`, 'requete');
  check('forme de Grist (?Colonne=valeur) : le natif est rempli', (await v.locator(`[data-col="${nativeCol}"] input, [data-col="${nativeCol}"] textarea`).first().inputValue()) === 'Bob');
  await v.close();
  // 5b. Valeurs invalides, nom retrouvé sans tenir compte de la casse, paramètre de l'hôte jamais pris pour une réponse.
  v = await visit(`${def.publicUrl}&STATUT=Inconnu&Votre_Ville=Nice&language=fr&gfs=1`, 'invalides');
  check('choix inconnu : rien n’est sélectionné', (await v.locator(`#eq-${qid('Statut')}`).inputValue()) === '');
  check('nom retrouvé sans tenir compte de la casse', (await v.locator(`#eq-${qid('Votre ville')}`).inputValue()) === 'Nice');
  check('sans valeur pour le natif : champ vide', (await v.locator(`[data-col="${nativeCol}"] input, [data-col="${nativeCol}"] textarea`).first().inputValue()) === '');
  await v.close();
  // 5c. Une valeur n'est jamais du HTML.
  const evil = '"><img src=x onerror=window.__pwned=1>';
  v = await visit(`${def.publicUrl}&votre_ville=${encodeURIComponent(evil)}&${encodeURIComponent(nativeCol)}=${encodeURIComponent(evil)}`, 'html');
  check('aucune balise créée par une valeur d’adresse', (await v.locator('#fill-card img').count()) === 0 && !(await v.evaluate(() => window.__pwned)));
  check('…la valeur est du texte dans le champ', (await v.locator(`#eq-${qid('Votre ville')}`).inputValue()) === evil);
  await v.close();
  // 5d. Sans paramètre : formulaire vierge, aucune mention.
  v = await visit(def.publicUrl, 'vierge');
  check('sans paramètre : champs vides et aucune mention', (await v.locator(`#eq-${qid('Votre ville')}`).inputValue()) === '' && (await v.locator('.pv-prefill-note').count()) === 0);
  await v.close();
  // 5e. Un champ natif dont la case est décochée ne se remplit plus, même si l'adresse le demande.
  await w.click('[data-etab="questions"]');
  await w.locator('.qcard-native .qcard-toggle').first().click();
  await w.locator('.qcard-native [data-native-accept]').first().uncheck();
  await page.waitForTimeout(1500);
  check('décocher retire l’option du champ de la copie', !(await fieldOpts())?.formAcceptFromUrl, JSON.stringify(await fieldOpts()));
  v = await visit(prefilledUrl, 'natif-ferme');
  check('natif fermé : jamais rempli, quoi que dise l’adresse', (await v.locator(`[data-col="${nativeCol}"] input, [data-col="${nativeCol}"] textarea`).first().inputValue()) === '');
  check('…les questions FormPlus ouvertes le restent', (await v.locator(`#eq-${qid('Votre ville')}`).inputValue()) === VILLE);
  await v.close();
  await anon.close();

  check('aucune erreur de page pendant tout le parcours', problems.length === 0, problems.join(' | '));
  await browser.close();
  console.log(`\nCaptures : ${SHOTS}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('✗ exception :', e.message); process.exit(1); });
