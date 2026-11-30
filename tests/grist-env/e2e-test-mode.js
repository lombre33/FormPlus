#!/usr/bin/env node
// Mode test du concepteur (demande d'Antoine, 30 nov) contre un VRAI Grist (celui de start-grist-test.sh) :
// dans Grist, qui peut modifier le document teste son formulaire sans remplir les questions obligatoires ;
// un visiteur anonyme (lien public) reste bloqué, comme avant.
//
// Ce que le test vérifie :
//   1. le parcours guidé complet, puis un formulaire à 2 pages avec une question obligatoire sur chacune ;
//   2. dans Grist (concepteur) : le bouton « Mode test » est là et tourné, « Suivant » passe sans remplir la
//      page 1, l'envoi part sans remplir la page 2, et la réponse arrive dans la table ;
//   3. bouton éteint (même concepteur) : « Suivant » est refusé, les obligatoires sont marquées ;
//   4. un visiteur ANONYME sur l'adresse à diffuser : pas de bouton, « Suivant » refusé, aucune réponse enregistrée ;
//   5. le concepteur connecté qui ouvre l'adresse à diffuser HORS de Grist (pas de droit de modification via
//      cette page : window.grist absent) est bloqué comme un visiteur.
//
// Usage : tests/grist-env/start-grist-test.sh   (une fois, démarre Grist et sert le widget)
//         NODE_PATH=$(npm root -g) node tests/grist-env/e2e-test-mode.js [dossier_captures]
// Variables : GRIST_PORT (8484), WIDGET_PORT (8010), GRIST_TEST_STATE_DIR (~/.formplus-grist-test).
// Sort avec un code non nul si un contrôle échoue (les captures déjà prises restent).
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

const GRIST_PORT = process.env.GRIST_PORT || '8484';
const WIDGET_PORT = process.env.WIDGET_PORT || '8010';
const STATE_DIR = process.env.GRIST_TEST_STATE_DIR || path.join(os.homedir(), '.formplus-grist-test');
const SHOTS = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'formplus-e2e-test-mode-'));
const info = JSON.parse(fs.readFileSync(path.join(STATE_DIR, 'grist-test-doc.json'), 'utf8'));
const GRIST = `http://localhost:${GRIST_PORT}`;
const DOC_URL = `${GRIST}/o/${info.org}/${info.docId}`;
fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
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
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'fr-FR', permissions: ['clipboard-read', 'clipboard-write'], bypassCSP: !process.env.FORMPLUS_CSP });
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
  const rows0 = await api('GET', '/tables/FormPlus_Formulaires/records');
  if (rows0.records && rows0.records.length) await api('POST', '/apply', [['BulkRemoveRecord', 'FormPlus_Formulaires', rows0.records.map((r) => r.id)]]);
  await page.goto(DOC_URL);
  await page.getByText('FormPlus', { exact: true }).first().click();
  const w = await widget();
  await w.locator('#start-choices:visible, #editor:visible, #start-panel-guide:visible').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(2500); // le widget choisit son écran en plusieurs temps : attendre qu'il ait fini
  await w.locator('#start-choices:visible').waitFor({ timeout: 10000 });

  // ─── 1. Le parcours guidé, de bout en bout ───
  const table = `Guide${Date.now().toString(36)}`;
  await w.click('[data-startgo="scratch"]');
  await w.fill('#scratchTable', table);
  await w.click('#scratchCreate');
  await w.locator('#start-panel-guide:visible').waitFor({ timeout: 20000 });
  await w.click('#guide-publish'); // Form+ publie lui-même la section qu'il vient de créer
  await w.locator('[aria-current="step"] .guide-num').filter({ hasText: '2' }).waitFor({ timeout: 20000 });
  const href = await w.getAttribute('#guide-open', 'href');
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
  // Le formulaire se prépare tout seul ; seules les fenêtres d'accord du kit (créer FormPlus_Formulaires, puis
  // rendre la copie publique, consigne GFS 013) attendent un clic - voulu, et les seuls de ce côté de Grist.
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

  // ─── 1. Un formulaire à 2 pages, une question obligatoire sur chacune ───
  const addQuestion = async (label, { required = false, kind = null } = {}) => {
    await w.click('#qadd');
    if (kind) {
      await w.locator('[data-role="type-toggle"]:visible').last().click();
      // La carte se redessine au choix du type : on clique par le DOM plutôt que d'attendre un élément stable.
      await w.locator(`.qtype-popover:not(.hidden) .qtype-opt[data-kind="${kind}"]`).evaluate((el) => el.click());
    }
    await w.locator('.qf-label').last().fill(label);
    if (required) await w.locator('.qf-required-row').last().click();
    await w.locator('.qf-label').last().blur();
  };
  await addQuestion('Votre nom', { required: true });
  await addQuestion('Page 2', { kind: 'page' });
  await addQuestion('Votre détail', { required: true });
  await w.click('[data-etab="settings"]'); // quitter la carte l'enregistre
  await page.waitForTimeout(2000);
  const defRows = await api('GET', '/tables/FormPlus_Formulaires/records');
  const def = JSON.parse(defRows.records[0].fields.Definition);
  const req = (def.questions || []).filter((q) => q.required).map((q) => q.label);
  check('la Definition a 2 obligatoires et un saut de page', req.length === 2 && def.questions.some((q) => q.kind === 'page'), JSON.stringify(def.questions.map((q) => [q.kind, q.label, q.required])));
  const count = async () => ((await api('GET', `/tables/${table}/records`)).records || []).length;

  // ─── 2. Le concepteur, dans Grist : « Voir le formulaire » ───
  await w.click('#done');
  await w.locator('#fill-card form').waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  check('concepteur : le bouton « Mode test » est visible et tourné', (await w.locator('#test-skip-required').isChecked()) && (await w.locator('#fill-toolbar:visible').count()) === 1);
  check('…avec son rappel dans le formulaire', (await w.locator('#test-skip-note:visible').count()) === 1);
  await w.locator('body').screenshot({ path: path.join(SHOTS, '1-concepteur-mode-test.png') });
  const n0 = await count();
  await w.click('#pv-next'); // page 1 : « Votre nom » obligatoire, vide
  await page.waitForTimeout(500);
  check('mode test : « Suivant » passe sans remplir la page 1', /2\s*\/\s*2/.test(await w.locator('#pv-page-indicator').innerText()), await w.locator('#pv-page-indicator').innerText());
  check('…aucune marque « invalide »', (await w.locator('#f .invalid').count()) === 0);
  await w.click('#pv-submit-btn'); // page 2 : « Votre détail » obligatoire, vide
  await page.waitForTimeout(3000);
  check('mode test : l’envoi part sans remplir la page 2 (écran de confirmation)', (await w.locator('#send-another-btn').count()) === 1, (await w.locator('#fill-card').innerText()).slice(0, 200));
  check('…et la réponse est dans la table de Grist', (await count()) === n0 + 1, `${n0} -> ${await count()}`);
  await w.locator('body').screenshot({ path: path.join(SHOTS, '2-concepteur-envoi.png') });

  // ─── 3. Bouton éteint : même concepteur, il est bloqué comme un répondant ───
  await page.reload();
  const w2 = await widget();
  await w2.locator('#editor:visible').waitFor({ timeout: 30000 }); // le concepteur rouvre l'éditeur, le formulaire se voit par « Voir le formulaire »
  await page.waitForTimeout(1500);
  await w2.click('[data-etab="settings"]');
  await w2.click('#done');
  await w2.locator('#fill-card form').waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  check('retour sur le formulaire : le bouton est de nouveau tourné d’office', await w2.locator('#test-skip-required').isChecked());
  await w2.locator('label.toolbar-toggle').click();
  check('le concepteur l’éteint : le rappel disparaît', (await w2.locator('#test-skip-note:visible').count()) === 0 && !(await w2.locator('#test-skip-required').isChecked()));
  const n1 = await count();
  await w2.click('#pv-next');
  await page.waitForTimeout(500);
  check('bouton éteint : « Suivant » reste sur la page 1', /1\s*\/\s*2/.test(await w2.locator('#pv-page-indicator').innerText()));
  check('…et « Votre nom » est marqué obligatoire', (await w2.locator('#f .invalid').count()) === 1);
  await w2.locator('body').screenshot({ path: path.join(SHOTS, '3-concepteur-bouton-eteint.png') });
  await w2.locator('label.toolbar-toggle').click(); // rallumé : la marque posée s'efface
  check('rallumé : la marque posée avant s’efface', (await w2.locator('#f .invalid').count()) === 0);
  check('…aucune réponse de plus n’a été enregistrée par ces essais bloqués', (await count()) === n1);

  // ─── 4. Un visiteur ANONYME sur l'adresse à diffuser ───
  const openAsVisitor = async (browserCtx, tag) => {
    const v = await browserCtx.newPage();
    v.on('pageerror', (e) => problems.push(`${tag} PAGEERROR ${e.message}`));
    await v.goto(def.publicUrl.replace(/^https?:\/\/[^/]+/, `http://localhost:${WIDGET_PORT}`));
    await v.locator('#fill-card form').waitFor({ timeout: 30000 }).catch(async (e) => {
      await v.screenshot({ path: path.join(SHOTS, `ECHEC-${tag}.png`) });
      throw new Error(`${e.message.split('\n')[0]} (page : ${JSON.stringify((await v.locator('#fill-card').innerText().catch(() => '?')).slice(0, 200))})`);
    });
    await v.waitForTimeout(1000);
    return v;
  };
  const blockedAs = async (v, tag) => {
    check(`${tag} : ni bouton « Mode test » ni rappel`, (await v.locator('#fill-toolbar:visible').count()) === 0 && (await v.locator('#test-skip-note:visible').count()) === 0);
    const before = await count();
    await v.click('#pv-next');
    await v.waitForTimeout(500);
    check(`${tag} : « Suivant » refusé sur la page 1`, /1\s*\/\s*2/.test(await v.locator('#pv-page-indicator').innerText()) && (await v.locator('#f .invalid').count()) === 1);
    await v.locator('.pv-page[data-page-index="0"] [data-extra] input[type=text]').first().fill('Camille'); // remplit « Votre nom » (page 1)
    await v.click('#pv-next');
    await v.waitForTimeout(500);
    check(`${tag} : page 1 remplie -> page 2`, /2\s*\/\s*2/.test(await v.locator('#pv-page-indicator').innerText()));
    await v.click('#pv-submit-btn'); // page 2 : « Votre détail » vide
    await v.waitForTimeout(1500);
    check(`${tag} : l’envoi est refusé tant que « Votre détail » est vide`, (await v.locator('#send-another-btn').count()) === 0 && (await v.locator('#f .invalid').count()) === 1);
    check(`${tag} : aucune réponse enregistrée`, (await count()) === before);
  };
  const anon = await browser.newContext({ viewport: { width: 900, height: 900 }, locale: 'fr-FR', bypassCSP: !process.env.FORMPLUS_CSP });
  await routePlugin(anon);
  const visitor = await openAsVisitor(anon, 'visiteur');
  await blockedAs(visitor, 'visiteur anonyme');
  await visitor.screenshot({ path: path.join(SHOTS, '4-visiteur-bloque.png'), fullPage: true });
  await anon.close();

  // ─── 5. Le concepteur connecté ouvre l'adresse à diffuser, hors de Grist ───
  const designer = await openAsVisitor(ctx, 'concepteur-hors-grist');
  await blockedAs(designer, 'concepteur hors de Grist (adresse publique)');
  await designer.close();

  check('aucune erreur de page pendant tout le parcours', problems.length === 0, problems.join(' | '));
  await browser.close();
  console.log(`\nCaptures : ${SHOTS}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('✗ exception :', e.message); process.exit(1); });
