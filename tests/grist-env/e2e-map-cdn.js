#!/usr/bin/env node
// Leaflet chez jsDelivr, politique de sécurité APPLIQUÉE, contre un VRAI Grist (consigne GFS 041, point 3.d : « avec la carte
// allumée dans un essai, l'image du marqueur s'affiche et la console ne signale aucune politique de sécurité du contenu bloquée »).
//
// Le parcours : « Partir de zéro » -> « Construire le formulaire d'abord » -> une question changée en « Lieu sur carte »
// (grisée tant que `window.FORMPLUS_ENABLE_MAP` n'est pas posé : l'essai le pose, avant le widget, comme le ferait une
// plateforme qui autorise la carte) -> l'aperçu : Leaflet se charge, la carte s'affiche, un clic pose le marqueur.
//
// Vérifie :
//   1. la politique de `poc/widget.html` est bien celle du dépôt (aucun `bypassCSP`) : une image d'`unpkg.com` y est REFUSÉE
//      (témoin : sans lui, « aucune erreur de politique » ne prouverait rien) ;
//   2. le script, la feuille de style et le marqueur arrivent de `cdn.jsdelivr.net` (adresses exactes), aucune requête vers `unpkg.com` ;
//   3. les empreintes SRI de `kinds.js` sont bonnes pour les octets servis (le navigateur les contrôle : `window.L` existe, version 1.9.4) ;
//   4. l'image du marqueur est réellement chargée (`naturalWidth` > 0) après un clic sur la carte ;
//   5. la console ne signale AUCUNE violation de politique de sécurité du contenu, et aucune erreur de page.
//
// Ce que ce banc ne peut pas faire : joindre `cdn.jsdelivr.net` (le réseau de la session refuse l'hôte, 403 du proxy sortant) et
// `tile.openstreetmap.org`. Les trois fichiers de Leaflet sont donc servis par l'essai sous leur adresse jsDelivr, **à partir des
// octets du paquet npm `leaflet@1.9.4`** (`npm pack`) : GFS a mesuré (faits vérifiés 167) que jsDelivr rend exactement ces octets.
// La politique, elle, juge l'adresse demandée, avant tout réseau : ce que l'essai mesure est bien la politique et les empreintes.
// Les tuiles OpenStreetMap sont remplacées par une image d'un pixel.
//
// Usage : node tests/grist-env/serveur-csp.js 8010 8484   (la politique du dépôt, à la place de `python3 -m http.server`)
//         NODE_PATH=$(npm root -g) node tests/grist-env/e2e-map-cdn.js [dossier_captures]
// Variables : GRIST_PORT (8484), GRIST_TEST_STATE_DIR (~/.formplus-grist-test), LEAFLET_DIST (dossier `dist/` d'un `leaflet@1.9.4` déjà dépaqueté).
// Sort avec un code non nul au premier contrôle qui échoue.
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { execSync } = require('child_process');

const GRIST_PORT = process.env.GRIST_PORT || '8484';
const STATE_DIR = process.env.GRIST_TEST_STATE_DIR || path.join(os.homedir(), '.formplus-grist-test');
const SHOTS = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'formplus-e2e-map-'));
const info = JSON.parse(fs.readFileSync(path.join(STATE_DIR, 'grist-test-doc.json'), 'utf8'));
const GRIST = `http://localhost:${GRIST_PORT}`;
const DOC_URL = `${GRIST}/o/${info.org}/${info.docId}`;
const JSD = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/';
fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const check = (name, cond, detail) => {
  console.log(`${cond ? '✓' : '✗'} ${name}${!cond && detail ? ` — ${detail}` : ''}`);
  if (!cond) failed++;
};
const apiKey = () => fs.readFileSync(path.join(STATE_DIR, 'apikey.txt'), 'utf8').trim();
const request = (method, url, body) => new Promise((resolve, reject) => {
  const data = body ? JSON.stringify(body) : null;
  const req = http.request(url, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey()}` } }, (r) => {
    let b = ''; r.on('data', (c) => { b += c; });
    r.on('end', () => { let j = {}; try { j = JSON.parse(b || '{}'); } catch (e) { j = { raw: b }; } resolve(j); });
  });
  req.on('error', reject); if (data) req.write(data); req.end();
});
const api = (method, route, body) => request(method, `${GRIST}/o/${info.org}/api/docs/${info.docId}${route}`, body);
const get = (url) => new Promise((resolve, reject) => http.get(url, (r) => { let b = ''; r.on('data', (c) => { b += c; }); r.on('end', () => resolve(b)); }).on('error', reject));

// Les octets de Leaflet 1.9.4 : le dossier donné, sinon le paquet npm (npm pack).
const leafletDist = () => {
  if (process.env.LEAFLET_DIST) return process.env.LEAFLET_DIST;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'formplus-leaflet-'));
  execSync('npm pack leaflet@1.9.4 --silent', { cwd: dir, stdio: 'ignore' });
  execSync('tar xzf leaflet-1.9.4.tgz', { cwd: dir });
  return path.join(dir, 'package', 'dist');
};
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

(async () => {
  const dist = leafletDist();
  const pluginApi = await get(`${GRIST}/grist-plugin-api.js`);
  const have = new Set(((await api('GET', '/tables/_grist_Tables/records')).records || []).map((r) => r.fields.tableId));
  if (!have.has('FormPlus_Formulaires')) {
    await api('POST', '/apply', [['AddTable', 'FormPlus_Formulaires', [['Nom', 'Text'], ['TypeFormulaire', 'Text'], ['DateModif', 'DateTime'], ['ModifiePar', 'Text'], ['Definition', 'Text'], ['IdSectionWidget', 'Numeric']].map(([id, type]) => ({ id, type }))]]);
  }

  const browser = await chromium.launch();
  // Pas de `bypassCSP` : c'est la politique du dépôt qui juge, pour de bon.
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'fr-FR' });
  await ctx.addInitScript(() => { window.FORMPLUS_ENABLE_MAP = true; }); // « la plateforme autorise la carte »
  await ctx.route('https://docs.getgrist.com/grist-plugin-api.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: `eval(${JSON.stringify(pluginApi)});` }));
  const served = [];
  await ctx.route(`${JSD}**`, (route) => {
    const rel = new URL(route.request().url()).pathname.replace('/npm/leaflet@1.9.4/dist/', '');
    const file = path.join(dist, rel);
    if (!rel || !fs.existsSync(file)) { served.push(`404 ${rel}`); return route.fulfill({ status: 404, body: 'absent' }); }
    served.push(rel);
    const type = /\.js$/.test(rel) ? 'application/javascript' : /\.css$/.test(rel) ? 'text/css' : 'image/png';
    return route.fulfill({ status: 200, contentType: type, headers: { 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(file) });
  });
  await ctx.route(/^https:\/\/[abc]\.tile\.openstreetmap\.org\//, (route) => route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }));
  const requested = [];
  const refused = [];
  const consoleLines = [];
  const pageErrors = [];
  ctx.on('request', (r) => { if (/jsdelivr|unpkg/.test(r.url())) requested.push(r.url()); });
  ctx.on('requestfailed', (r) => { if (/jsdelivr|unpkg/.test(r.url())) refused.push(`${r.url()} ${(r.failure() || {}).errorText}`); });
  ctx.on('page', (p) => {
    p.on('console', (m) => consoleLines.push(`${m.type()}: ${m.text()}`));
    p.on('pageerror', (e) => pageErrors.push(e.message));
  });

  const page = await ctx.newPage();
  await page.goto(`${GRIST}/test/login?username=test@formplus.local&name=Test%20FormPlus&next=${encodeURIComponent(GRIST + '/o/' + info.org)}`);
  await page.goto(DOC_URL);
  await page.getByText('FormPlus', { exact: true }).first().click();
  const widget = async () => {
    for (let i = 0; i < 80; i++) {
      const f = page.frames().find((fr) => fr.url().includes('widget.html'));
      if (f) return f;
      await page.waitForTimeout(250);
    }
    throw new Error('cadre du widget introuvable');
  };
  let w = await widget();
  await w.locator('#start-choices:visible, #editor:visible, #start-panel-guide:visible').first().waitFor({ timeout: 25000 });
  await page.waitForTimeout(2500);
  if (!(await w.locator('#start-choices:visible').count())) {
    // Le document de test garde un formulaire d'un essai d'avant : on repart d'une table vide, comme un premier usage.
    const rows = (await api('GET', '/tables/FormPlus_Formulaires/records')).records || [];
    if (rows.length) await api('POST', '/apply', [['BulkRemoveRecord', 'FormPlus_Formulaires', rows.map((r) => r.id)]]);
    await page.reload();
    await page.getByText('FormPlus', { exact: true }).first().click();
    w = await widget();
    await w.locator('#start-choices:visible').waitFor({ timeout: 25000 });
  }

  // 1. Témoin : la politique est appliquée, et unpkg.com n'y est plus.
  const csp = await w.evaluate(() => (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || '');
  check('la politique de widget.html nomme jsDelivr et plus unpkg.com', /cdn\.jsdelivr\.net\/npm\/leaflet@1\.9\.4\/dist\/leaflet\.js/.test(csp) && !/unpkg\.com/.test(csp), csp);
  const blocked = await w.evaluate(() => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve('chargée');
    img.onerror = () => resolve('refusée');
    img.src = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png';
    setTimeout(() => resolve('sans réponse'), 4000);
  }));
  check('témoin : une image d\'unpkg.com est REFUSÉE par la politique appliquée', blocked === 'refusée', blocked);
  const witnessLines = consoleLines.filter((l) => /Content Security Policy|Refused to load/i.test(l));
  check('…et la console le dit (la détection d\'une violation fonctionne)', witnessLines.length >= 1, JSON.stringify(consoleLines.slice(-4)));
  check('…le navigateur dit pourquoi : requête refusée par la politique (« csp »)', refused.some((l) => /unpkg\.com\S* (net::ERR_BLOCKED_BY_CSP|csp)$/i.test(l)), JSON.stringify(refused));
  consoleLines.length = 0; // le témoin est lu ; la suite doit rester muette
  requested.length = 0;
  refused.length = 0;

  // Le formulaire : une question changée en « Lieu sur carte ».
  await w.click('[data-startgo="scratch"]');
  await w.fill('#scratchTable', `Carte${Date.now().toString(36)}`);
  await w.click('#scratchCreate');
  await w.locator('#start-panel-guide:visible').waitFor({ timeout: 25000 });
  await w.click('#guide-build');
  await w.locator('#editor:visible').waitFor({ timeout: 30000 });
  await w.click('#qadd');
  await w.locator('.qf-label').first().fill('Où ?');
  await w.locator('.qf-label').first().blur();
  await w.locator('.qcard .qtype-pill').first().click(); // la liste des types s'ouvre
  const mapBtn = w.locator('.qcard .qtype-opt[data-kind="map"]').first();
  check('le type « Lieu sur carte » est proposé (carte allumée)', (await mapBtn.count()) === 1 && !(await mapBtn.isDisabled()));
  await mapBtn.click();
  await w.click('[data-etab="settings"]'); // quitter la carte l'enregistre
  await page.waitForTimeout(2000);
  const rows = (await api('GET', '/tables/FormPlus_Formulaires/records')).records || [];
  const def = rows.length ? JSON.parse(rows[rows.length - 1].fields.Definition || '{}') : {};
  check('la question est enregistrée avec le type map', (def.questions || []).some((q) => q.kind === 'map'), JSON.stringify(def.questions));

  // L'aperçu : Leaflet se charge, la carte s'affiche, un clic pose le marqueur.
  await w.click('#done');
  await w.locator('#fill-card .leaflet-container').waitFor({ timeout: 30000 }).catch(async (e) => {
    await w.locator('body').screenshot({ path: path.join(SHOTS, 'ECHEC-carte.png') });
    throw new Error(`${e.message.split('\n')[0]} (carte : ${JSON.stringify((await w.locator('#fill-card').innerText().catch(() => '?')).slice(0, 300))} ; servis : ${JSON.stringify(served)} ; console : ${JSON.stringify(consoleLines.slice(-5))})`);
  });
  check('Leaflet est chargé (window.L, version 1.9.4) : ses empreintes SRI sont bonnes', await w.evaluate(() => !!window.L && window.L.version === '1.9.4'));
  await w.locator('#fill-card .leaflet-container').click({ position: { x: 150, y: 120 } });
  await w.locator('#fill-card img.leaflet-marker-icon').waitFor({ timeout: 10000 });
  await page.waitForTimeout(1500);
  const marker = await w.evaluate(() => { const i = document.querySelector('#fill-card img.leaflet-marker-icon'); return i ? { src: i.currentSrc || i.src, w: i.naturalWidth } : null; });
  check('le marqueur est posé par un clic', !!marker);
  check('l\'image du marqueur vient de jsDelivr, adresse exacte', !!marker && marker.src === `${JSD}images/marker-icon.png`, marker && marker.src);
  check('…et elle est réellement chargée (naturalWidth > 0)', !!marker && marker.w > 0, JSON.stringify(marker));
  await w.locator('body').screenshot({ path: path.join(SHOTS, 'carte-marqueur.png') });

  // 2. Qui a été demandé.
  const wanted = [`${JSD}leaflet.js`, `${JSD}leaflet.css`, `${JSD}images/marker-icon.png`];
  check('le script, la feuille de style et le marqueur ont été demandés à jsDelivr', wanted.every((u) => requested.includes(u)), JSON.stringify(requested));
  check('aucune requête vers unpkg.com depuis le témoin (le chargement de la carte ne la demande jamais)', !requested.some((u) => /unpkg\.com/.test(u)), JSON.stringify(requested.filter((u) => /unpkg/.test(u))));
  check('aucune requête vers jsDelivr n\'a été refusée', !refused.some((l) => /jsdelivr/.test(l)), JSON.stringify(refused));
  check('l\'essai a servi ces fichiers à partir des octets du paquet npm (aucun 404)', served.length >= 3 && !served.some((s) => s.startsWith('404')), JSON.stringify(served));

  // 5. Aucune violation, aucune erreur de page.
  const violations = consoleLines.filter((l) => /Content Security Policy|Refused to (load|apply|connect|execute)|violat/i.test(l));
  check('la console ne signale aucune violation de la politique (de l\'ouverture de la carte au marqueur)', violations.length === 0, JSON.stringify(violations));
  const nonIntegrity = consoleLines.filter((l) => /integrity|SRI/i.test(l));
  check('…ni échec d\'empreinte (SRI)', nonIntegrity.length === 0, JSON.stringify(nonIntegrity));
  check('aucune erreur de page', pageErrors.length === 0, JSON.stringify(pageErrors));

  await browser.close();
  console.log(failed ? `\n${failed} contrôle(s) en échec` : '\nTout est vert');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('ESSAI EN ÉCHEC', e); process.exit(1); });
