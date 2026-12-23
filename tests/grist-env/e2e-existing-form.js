#!/usr/bin/env node
// « Repartir d'un formulaire existant » et les Paramètres en parties repliées (audit d'interface du 23/12, lot 4) contre un VRAI Grist (celui de start-grist-test.sh).
//   A. on choisit un formulaire natif déjà publié : le champ pour coller son lien, « Coller » et « Générer l'adresse » arrivent sous le message, dans le même panneau (avant : « collez-le
//      ci-dessous », et rien dessous) ; un formulaire non publié montre le même champ ; le retour à « Vous avez déjà un lien » y ramène le champ ;
//   B. le lien collé dans ce panneau suffit : la fenêtre d'accord demande « Publier une copie de ce formulaire ? » et dit que toutes les colonnes s'ouvrent, puis l'éditeur s'ouvre ;
//   C. Paramètres : « Adresse à diffuser » ouverte, les trois autres parties repliées ; l'adresse tient sur une ligne et « Copier l'adresse » la copie entière ; chaque partie s'ouvre au clic
//      et au clavier ; ce qu'on y règle s'écrit dans le document ; sans question préremplissable, « Aller aux questions » y mène.
//
// Usage : tests/grist-env/start-grist-test.sh   (une fois, démarre Grist et sert le widget)
//         NODE_PATH=$(npm root -g) node tests/grist-env/e2e-existing-form.js [dossier_captures]
// Variables : GRIST_PORT (8484), WIDGET_PORT (8010), GRIST_TEST_STATE_DIR (~/.formplus-grist-test).
// Sort avec un code non nul au premier contrôle qui échoue (les captures déjà prises restent).
'use strict';
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

const GRIST_PORT = process.env.GRIST_PORT || '8484';
const STATE_DIR = process.env.GRIST_TEST_STATE_DIR || path.join(os.homedir(), '.formplus-grist-test');
const SHOTS = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'formplus-e2e-existing-'));
const info = JSON.parse(fs.readFileSync(path.join(STATE_DIR, 'grist-test-doc.json'), 'utf8'));
const GRIST = `http://localhost:${GRIST_PORT}`;
fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const check = (name, cond, detail) => {
  console.log(`${cond ? '✓' : '✗'} ${name}${!cond && detail ? ` — ${detail}` : ''}`);
  if (!cond) failed++;
};
const apiKey = () => fs.readFileSync(path.join(STATE_DIR, 'apikey.txt'), 'utf8').trim();
const api = (method, route, body) => new Promise((resolve, reject) => {
  const data = body ? JSON.stringify(body) : null;
  const req = http.request(`${GRIST}/o/${info.org}/api/docs/${info.docId}${route}`, { method, headers: { Authorization: `Bearer ${apiKey()}`, 'Content-Type': 'application/json' } }, (r) => { let b = ''; r.on('data', (c) => { b += c; }); r.on('end', () => resolve(JSON.parse(b || 'null'))); });
  req.on('error', reject); if (data) req.write(data); req.end();
});
const get = (url) => new Promise((resolve, reject) => http.get(url, (r) => { let b = ''; r.on('data', (c) => { b += c; }); r.on('end', () => resolve(b)); }).on('error', reject));
// La vraie clé de partage du serveur, pas le linkId : voir README.md, « Écart constaté ».
const realShareKey = (linkId) => execFileSync('python3', ['-c', 'import sqlite3,sys\nc=sqlite3.connect("file:"+sys.argv[1]+"?mode=ro",uri=True)\nr=c.execute("select key from shares where link_id=?",(sys.argv[2],)).fetchone()\nprint(r[0] if r else "")', path.join(STATE_DIR, 'grist-data', 'home.sqlite3'), linkId], { encoding: 'utf8' }).trim();

(async () => {
  const pluginApi = await get(`${GRIST}/grist-plugin-api.js`);
  const key = realShareKey(info.shareKey);
  if (!key) throw new Error(`clé de partage réelle introuvable pour le linkId ${info.shareKey}`);
  const link = info.formUrlReponses.replace(info.shareKey, key);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'fr-FR', permissions: ['clipboard-read', 'clipboard-write'], bypassCSP: !process.env.FORMPLUS_CSP });
  await ctx.route('https://docs.getgrist.com/grist-plugin-api.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: `eval(${JSON.stringify(pluginApi)});` }));
  const problems = [];
  ctx.on('page', (p) => p.on('pageerror', (e) => problems.push(e.message)));
  const page = await ctx.newPage();
  await page.goto(`${GRIST}/test/login?username=test@formplus.local&name=Test%20FormPlus&next=${encodeURIComponent(GRIST + '/o/' + info.org)}`);
  // Un widget neuf : on retire les formulaires gardés par les essais d'avant.
  const rows0 = await api('GET', '/tables/FormPlus_Forms/records');
  if (rows0.records && rows0.records.length) await api('POST', '/apply', [['BulkRemoveRecord', 'FormPlus_Forms', rows0.records.map((r) => r.id)]]);
  await page.goto(`${GRIST}/o/${info.org}/${info.docId}`);
  await page.getByText('FormPlus', { exact: true }).first().click();
  let w = null;
  for (let i = 0; i < 60 && !w; i++) { w = page.frames().find((fr) => fr.url().includes('widget.html')); if (!w) await page.waitForTimeout(250); }
  if (!w) throw new Error('cadre du widget introuvable');
  await w.locator('#start-choices:visible').waitFor({ timeout: 20000 });
  await page.waitForTimeout(2000); // le widget choisit son écran en plusieurs temps
  const shot = (name) => w.locator('body').screenshot({ path: path.join(SHOTS, `${name}.png`) });
  const below = () => w.evaluate(() => { const m = document.getElementById('formPicker-msg').getBoundingClientRect(), l = document.getElementById('link').getBoundingClientRect(); return l.height > 0 && l.top >= m.bottom - 1 && l.top - m.bottom < 60; });

  // ─── A. Le champ de collage suit le formulaire choisi ───
  await w.click('[data-startgo="existing"]');
  await w.locator('#formPicker option').nth(1).waitFor({ state: 'attached', timeout: 15000 });
  const options = await w.locator('#formPicker option').allInnerTexts();
  check('A. les formulaires natifs du document sont proposés', options.length >= 2, JSON.stringify(options));
  check('A. rien à coller tant qu’aucun formulaire n’est choisi', !(await w.locator('#link').isVisible()));
  await w.selectOption('#formPicker', String(info.sectionReponses));
  check('A. le message dit « collez-le ci-dessous »…', /ci-dessous/.test(await w.locator('#formPicker-msg').innerText()));
  check('A. …et le champ est juste dessous, avec « Coller » et « Générer l’adresse »', (await below()) && (await w.locator('#paste').isVisible()) && (await w.locator('#generate').isVisible()));
  await shot('1-existant-champ');
  const draft = options.findIndex((o) => /non publié/i.test(o));
  if (draft > 0) { await w.selectOption('#formPicker', { index: draft }); check('A. un formulaire non publié montre le même champ', await below()); await w.selectOption('#formPicker', String(info.sectionReponses)); }
  await w.click('#start-panel-existing [data-startgo="choices"]');
  await w.click('[data-startgo="link"]');
  check('A. « Vous avez déjà un lien » retrouve le champ', (await w.locator('#start-panel-link #link').isVisible()) && (await w.locator('#link').count()) === 1);
  await w.click('#start-panel-link [data-startgo="choices"]');
  await w.click('[data-startgo="existing"]');
  check('A. retour au formulaire choisi : le champ est de nouveau sous le message', await below());

  // ─── B. Coller, accepter, éditer ───
  await page.evaluate((l) => navigator.clipboard.writeText(l), link);
  // Grist n'ouvre pas la lecture du presse-papiers à un widget : « Coller » le dit sous le champ et y pose le curseur, la personne fait Ctrl+V.
  await w.click('#paste');
  await page.waitForTimeout(500);
  if (!(await w.locator('#link').inputValue())) {
    check('B. « Coller » refusé par le navigateur : la phrase dit quoi faire, sous le champ, et le curseur y est', /Ctrl\+V/.test(await w.locator('#picker-link #cfg-msg').innerText()) && await w.evaluate(() => document.activeElement.id === 'link'));
    await page.keyboard.press('Control+V');
    await w.click('#generate');
  }
  const modal = w.locator('#pp-dialog-modal:visible');
  let consent = '';
  for (let i = 0; i < 60 && !(await w.locator('#editor:visible').count()); i++) {
    if (await modal.count()) {
      const text = (await modal.innerText().catch(() => '')).replace(/\s+/g, ' ');
      if (/Publier une copie/.test(text) && !consent) { consent = text; await shot('2-accord'); }
      await modal.locator('.pp-modal-primary').first().click({ timeout: 3000 }).catch(() => {});
    }
    await page.waitForTimeout(400);
  }
  check('B. la fenêtre d’accord pose la question et dit ce qui s’ouvre', /Publier une copie de ce formulaire \?/.test(consent) && /toutes ses colonnes, même celles que le formulaire ne montre pas/.test(consent) && /sans rien lire/.test(consent), consent);
  check('B. l’éditeur s’ouvre, sans passer par une autre méthode', await w.locator('#editor').isVisible(), await w.locator('#cfg-msg').innerText().catch(() => ''));

  // ─── C. Les Paramètres, en parties repliées ───
  const def = async () => JSON.parse((await api('GET', '/tables/FormPlus_Forms/records')).records[0].fields.Definition);
  await w.click('[data-etab="settings"]');
  await page.waitForTimeout(800);
  await shot('3-parametres');
  const parts = () => w.locator('#tab-settings > details.set-part').evaluateAll((els) => els.map((e) => `${e.id}:${e.open}`));
  check('C. quatre parties, seule « Adresse à diffuser » est ouverte', (await parts()).join() === 'set-address:true,set-prefill:false,set-appearance:false,set-internal:false', (await parts()).join());
  const url = await w.locator('#public-url').evaluate((e) => ({ h: Math.round(e.getBoundingClientRect().height), text: e.textContent, title: e.title }));
  check('C. l’adresse tient sur une ligne, entière en infobulle', url.h > 0 && url.h <= 36 && url.title === url.text, JSON.stringify(url));
  await w.click('#copy');
  await page.waitForTimeout(300);
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  check('C. « Copier l’adresse » copie l’adresse entière', copied === (await def()).publicUrl && /#form=/.test(copied), copied);
  await w.click('#set-prefill > summary');
  await w.click('#prefill-questions');
  check('C. aucune question préremplissable : « Aller aux questions » y mène', await w.locator('#tab-questions').isVisible());
  await w.click('[data-etab="settings"]');
  await w.locator('#set-appearance > summary').focus();
  await page.keyboard.press('Enter');
  check('C. « Apparence » s’ouvre au clavier', await w.locator('#opt-title').isVisible());
  await w.fill('#opt-title', 'Titre réglé dans une partie dépliée');
  await w.locator('#opt-title').blur();
  await page.waitForTimeout(1500);
  check('C. ce qu’on y règle est écrit dans le document', (await def()).formTitle === 'Titre réglé dans une partie dépliée', JSON.stringify((await def()).formTitle));
  await w.click('#set-internal > summary');
  await w.click('#set-internal details.more > summary');
  check('C. « Mode interne » : la suite de l’explication s’ouvre d’un clic', /règles d'accès du document protègent/.test(await w.locator('#set-internal').innerText()));
  await shot('4-parametres-ouverts');

  check('aucune erreur dans la page', !problems.length, problems.join(' | '));
  await browser.close();
  console.log(failed ? `\n${failed} contrôle(s) en échec` : `\nTout est bon. Captures : ${SHOTS}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
