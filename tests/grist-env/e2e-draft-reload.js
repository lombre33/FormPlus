#!/usr/bin/env node
// Consignes GFS 045 et 046, contre un VRAI Grist (celui de start-grist-test.sh) avec la vraie app. GFS est simulé par la page de Grist
// elle-même (le parent du cadre du widget : `gfs=1`, réponse à `contexte` AVEC un espace de stockage, `stockage.ecrire` relevé, `fermer`
// et `recharger` rejoués) : exactement les messages que GFS envoie et reçoit (contrats de GFS 5.2, 5.3 et 5.4).
//
//   045 · « Depuis un modèle » n'écrit rien avant « Créer ce formulaire », mais rien de tapé ne se perd :
//   A. le panneau d'un modèle est ouvert, la personne tape le nom de la table : le tout premier caractère part chez GFS tout de suite, la
//      suite 0,8 s après (peu d'écritures, pas une par touche), et RIEN n'est écrit dans le document (ni table, ni page, ni section) ;
//   B. le cadre est refait (GFS le ferme, la page se recharge, l'app est rouverte sans consigne, ou avec la raison `rechargement`) : le
//      panneau revient, sur le nom tapé ;
//   C. un « Nouveau » demandé : les choix de départ proposent « Reprendre » ou « Abandonner » ; reprendre rouvre le panneau ; abandonner
//      efface le brouillon chez GFS, et lui seul ;
//   D. le même modèle rouvert (« Depuis un modèle ») reprend le nom tapé ; « Créer ce formulaire » crée la table et efface le brouillon ;
//   E. GFS appelle `fermer` pendant la frappe : le nom tapé est chez GFS AVANT la réponse `{ ferme: true }` ;
//   046 · « Rechargez la page » a son bouton :
//   F. les noms des tables changent ailleurs pendant un enregistrement (deux fois de suite) : le message dit « Rechargez la page » avec
//      « Recharger la page » (et non « cliquez sur Enregistrer dans la barre de Grist ») ;
//   G. le clic appelle `recharger` chez GFS, qui appelle `fermer` (raison `rechargement`) : ce qui attend est écrit, `{ ferme: true }` ;
//   H. le cadre refait rouvre le formulaire que l'éditeur montrait, jamais celui de la toute première ouverture (repère posé avant
//      l'appel) ; de même avec la raison `rechargement` (le manifeste de l'app la déclare) ; sans l'un ni l'autre, l'ouverture du premier
//      clic revient (le témoin : c'est ce que le repère évite) ; le repère s'efface une fois lu.
//
// Usage : tests/grist-env/start-grist-test.sh   (une fois, démarre Grist et sert le widget)
//         NODE_PATH=$(npm root -g) node tests/grist-env/e2e-draft-reload.js [dossier_captures]
//         (avec la politique de sécurité appliquée : voir serveur-csp.js, puis FORMPLUS_CSP=1)
// Variables : GRIST_PORT (8484), WIDGET_PORT (8010), GRIST_TEST_STATE_DIR (~/.formplus-grist-test).
// Sort avec un code non nul si un contrôle échoue.
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

const GRIST_PORT = process.env.GRIST_PORT || '8484';
const WIDGET_PORT = process.env.WIDGET_PORT || '8010';
const STATE_DIR = process.env.GRIST_TEST_STATE_DIR || path.join(os.homedir(), '.formplus-grist-test');
const SHOTS = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'formplus-e2e-draft-reload-'));
const info = JSON.parse(fs.readFileSync(path.join(STATE_DIR, 'grist-test-doc.json'), 'utf8'));
const GRIST = `http://localhost:${GRIST_PORT}`;
const DOC_URL = `${GRIST}/o/${info.org}/${info.docId}`;
const MODEL_A = 'inscription-evenement';
const MODEL_B = 'enquete-satisfaction';
const KEY = (id) => `formplus_model_draft.${id}`;
fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
// Les Paramètres sont en parties repliées (audit d'interface, lot 4) : ouvrir celle qu'on va toucher, comme la personne.
const openPart = async (w, id) => { if (!(await w.locator(`#${id}[open]`).count())) await w.click(`#${id} > summary`); };
const check = (name, cond, detail) => {
  console.log(`${cond ? '✓' : '✗'} ${name}${!cond && detail ? ` — ${detail}` : ''}`);
  if (!cond) failed++;
};
const note = (name, detail) => console.log(`· ${name}${detail ? ` — ${detail}` : ''}`);
const apiKey = () => fs.readFileSync(path.join(STATE_DIR, 'apikey.txt'), 'utf8').trim();
const api = (method, route, body) => new Promise((resolve, reject) => {
  const data = body ? JSON.stringify(body) : null;
  const req = http.request(`${GRIST}/o/${info.org}/api/docs/${info.docId}${route}`, { method, headers: { Authorization: `Bearer ${apiKey()}`, 'Content-Type': 'application/json' } }, (r) => {
    let b = ''; r.on('data', (c) => { b += c; }); r.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch (e) { resolve({ raw: b }); } });
  });
  req.on('error', reject); if (data) req.write(data); req.end();
});
const get = (url) => new Promise((resolve, reject) => http.get(url, (r) => { let b = ''; r.on('data', (c) => { b += c; }); r.on('end', () => resolve(b)); }).on('error', reject));
const records = async (table) => ((await api('GET', `/tables/${table}/records`)).records || []).map((r) => ({ id: r.id, ...r.fields }));
const tableIds = async () => ((await api('GET', '/tables')).tables || []).map((t) => t.id);
// L'état du document que le panneau ne doit jamais changer : tables, pages, sections.
const docShape = async () => JSON.stringify({ tables: (await tableIds()).sort(), pages: (await records('_grist_Pages')).length, sections: (await records('_grist_Views_section')).length });
const NAMES = [['Name', 'Nom'], ['FormType', 'TypeFormulaire'], ['ModifiedAt', 'DateModif'], ['ModifiedBy', 'ModifiePar'], ['WidgetSectionId', 'IdSectionWidget']];
const renameForms = (toLegacy) => api('POST', '/apply', [
  ['RenameTable', toLegacy ? 'FormPlus_Forms' : 'FormPlus_Formulaires', toLegacy ? 'FormPlus_Formulaires' : 'FormPlus_Forms'],
  ...NAMES.map(([en, fr]) => ['RenameColumn', toLegacy ? 'FormPlus_Formulaires' : 'FormPlus_Forms', toLegacy ? en : fr, toLegacy ? fr : en]),
]);

(async () => {
  const mod = await import(new URL('../../poc/js/templates.js', `file://${__filename}`).href);
  const modelA = mod.findModel(MODEL_A);
  const modelB = mod.findModel(MODEL_B);
  const T = (v) => mod.pick(v, 'fr');
  const pluginApi = await get(`${GRIST}/grist-plugin-api.js`);
  const browser = await chromium.launch();
  // bypassCSP : ce Grist de test est en HTTP nu, le `connect-src 'self' https:` du widget bloquerait ses appels vers lui (README, point 5).
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'fr-FR', permissions: ['clipboard-read', 'clipboard-write'], bypassCSP: !process.env.FORMPLUS_CSP });
  await ctx.route('https://docs.getgrist.com/grist-plugin-api.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'Cache-Control': 'no-store' }, body: `eval(${JSON.stringify(pluginApi)});` }));
  await ctx.route(new RegExp(`^http://localhost:${WIDGET_PORT}/poc/widget\\.html`), (route) => {
    const u = new URL(route.request().url());
    if (u.searchParams.has('gfs')) return route.continue();
    u.searchParams.set('gfs', '1'); u.searchParams.set('language', 'fr');
    return route.fulfill({ status: 302, headers: { Location: u.toString(), 'Cache-Control': 'no-store' } });
  });
  const problems = [];
  ctx.on('page', (p) => p.on('pageerror', (e) => problems.push(`PAGEERROR ${e.message}`)));
  // Le parent note tout ce que le cadre lui envoie (appels à GFS, réponses à ses appels), dans l'ordre, avec l'heure d'arrivée.
  await ctx.addInitScript(() => { window.__gfs = []; window.addEventListener('message', (e) => { if (e.data && typeof e.data === 'object' && 'gfs' in e.data) window.__gfs.push({ ...e.data, __at: Date.now() }); }); });

  const page = await ctx.newPage();
  await page.goto(`${GRIST}/test/login?username=test@formplus.local&name=Test%20FormPlus&next=${encodeURIComponent(GRIST + '/o/' + info.org)}`);
  await exposeRename(page);

  // L'espace de stockage que « GFS » garde pour l'app : ce que le cadre écrit (`stockage.ecrire`), rendu au `contexte` suivant (contrats 5.3).
  let baseStore = new Map();
  let store = new Map();
  const sync = async () => {
    const calls = await page.evaluate(() => window.__gfs.filter((m) => m.type === 'appel' && m.nom === 'stockage.ecrire').map((m) => m.args)).catch(() => []);
    store = new Map(baseStore);
    for (const { cle, valeur } of calls) { if (valeur === null) store.delete(cle); else store.set(cle, valeur); }
    return store;
  };
  const writes = (key) => page.evaluate((k) => window.__gfs.filter((m) => m.type === 'appel' && m.nom === 'stockage.ecrire' && m.args.cle === k).map((m) => ({ valeur: m.args.valeur, at: m.__at })), key);
  const draftOf = (key) => { try { return JSON.parse(store.get(key) || 'null'); } catch (e) { return undefined; } };

  const widget = async () => {
    for (let i = 0; i < 120; i++) {
      const f = page.frames().find((fr) => fr.url().includes('widget.html'));
      if (f) return f;
      await page.waitForTimeout(250);
    }
    throw new Error('cadre du widget introuvable');
  };
  // Ouvre la page du widget et fait ce que fait GFS : répond à `contexte` avec l'ouverture donnée et l'espace de stockage.
  const openWidget = async ({ opening = null, storage = null } = {}) => {
    await sync();
    baseStore = new Map(storage || store);
    await page.goto(DOC_URL);
    await page.getByText('FormPlus', { exact: true }).first().click();
    const f = await widget();
    let callId = null;
    for (let i = 0; i < 100 && callId === null; i++) {
      callId = await page.evaluate(() => { const c = window.__gfs.find((m) => m.type === 'appel' && m.nom === 'contexte'); return c ? c.id : null; });
      if (callId === null) await page.waitForTimeout(100);
    }
    if (callId === null) throw new Error('le widget n’a pas appelé `contexte`');
    await page.evaluate(({ id, data }) => {
      const fr = [...document.querySelectorAll('iframe')].find((i) => i.src.includes('widget.html'));
      fr.contentWindow.postMessage({ gfs: 1, type: 'reponse', id, data }, '*');
    }, { id: callId, data: { langue: 'fr', stockage: Object.fromEntries(baseStore), ...(opening ? { ouverture: opening } : {}) } });
    await f.locator('#start-choices:visible, #start-panel-model:visible, #editor:visible, #start-panel-guide:visible').first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(2000); // le widget choisit son écran en plusieurs temps : attendre qu'il ait fini
    return f;
  };
  // GFS appelle `nom` sur le cadre ouvert ; rend la réponse du widget (ou null), son temps et le rang de la réponse parmi les messages reçus.
  const callFrame = async (nom, args = {}, timeoutMs = 15000) => {
    const id = 9000 + Math.floor(Math.random() * 900);
    const t0 = Date.now();
    await page.evaluate(({ id, nom, args }) => {
      const fr = [...document.querySelectorAll('iframe')].find((i) => i.src.includes('widget.html'));
      fr.contentWindow.postMessage({ gfs: 1, type: 'appel', id, nom, args }, '*');
    }, { id, nom, args });
    for (let i = 0; i < timeoutMs / 100; i++) {
      const r = await page.evaluate((id) => { const k = window.__gfs.findIndex((m) => m.type === 'reponse' && m.id === id); return k >= 0 ? { data: window.__gfs[k].data, rank: k } : null; }, id);
      if (r) return { ...r, ms: Date.now() - t0 };
      await page.waitForTimeout(100);
    }
    return { data: null, rank: -1, ms: Date.now() - t0 };
  };
  const opening = (kind, extra = {}) => ({ fichier: null, type: kind === 'modele' ? 'formulaire' : null, dossier: '', raison: kind, ...extra });
  const visible = (f, sel) => f.locator(`${sel}:visible`).count().then((n) => n > 0);
  // Crée le formulaire du modèle affiché (en acceptant la fenêtre d'accord de Form+ si le document n'a pas encore sa table).
  const createFromPanel = async (w, tableName) => {
    await w.fill('#modelTable', tableName);
    await w.click('#modelCreate');
    for (let i = 0; i < 160; i++) {
      if (await w.locator('#editor:visible').count()) break;
      if (await w.locator('#pp-dialog-modal:visible').count()) await w.locator('#pp-dialog-modal .pp-modal-primary').first().click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(250);
    }
    await w.locator('#editor:visible').waitFor({ timeout: 30000 });
  };
  const titleOfOpenForm = async (w) => { await w.click('[data-etab="settings"]'); const v = await w.inputValue('#opt-title'); await w.click('[data-etab="questions"]'); return v; };

  // Un document propre : les formulaires gardés par les essais d'avant sont retirés, comme un premier usage.
  const old = await records('FormPlus_Forms').catch(() => []);
  if (old.length) await api('POST', '/apply', [['BulkRemoveRecord', 'FormPlus_Forms', old.map((r) => r.id)]]);
  const TYPED = 'Inscriptions 2027';
  const suffix = Date.now().toString(36).slice(-3);

  // ───────────────────────── A. Taper dans le panneau d'un modèle : gardé chez GFS, rien dans le document ─────────────────────────
  const shapeBefore = await docShape();
  let w = await openWidget({ opening: opening('modele', { modele: { id: MODEL_A } }), storage: new Map() });
  check('A. le panneau du modèle s’affiche', await visible(w, '#start-panel-model'));
  check('A. …il dit que le nom tapé est gardé', /nom que vous tapez est gardé/i.test(await w.locator('#start-panel-model').innerText()));
  const t0 = Date.now();
  await w.fill('#modelTable', 'I'); // le premier caractère
  let first = [];
  for (let i = 0; i < 12 && !first.length; i++) { first = await writes(KEY(MODEL_A)); if (!first.length) await page.waitForTimeout(50); }
  check('A. le tout premier caractère part chez GFS tout de suite (avant les 0,8 s de la frappe groupée)', first.length === 1 && JSON.parse(first[0].valeur).table === 'I' && first[0].at - t0 < 700, JSON.stringify(first.map((x) => [x.valeur, x.at - t0])));
  await w.locator('#modelTable').pressSequentially(TYPED.slice(1), { delay: 40 }); // le reste, vite
  await page.waitForTimeout(1500);
  const all = await writes(KEY(MODEL_A));
  check('A. …puis le nom entier, 0,8 s après la dernière frappe', all.length >= 2 && JSON.parse(all[all.length - 1].valeur).table === TYPED, JSON.stringify(all.map((x) => x.valeur)));
  check('A. …en peu d’écritures (la frappe est groupée, pas une par touche)', all.length <= 3, String(all.length));
  await sync();
  check('A. la clé est à Form+, une par modèle, et la valeur dit le modèle… et le nom tapé', draftOf(KEY(MODEL_A)) && draftOf(KEY(MODEL_A)).table === TYPED, JSON.stringify([...store.entries()]));
  check('A. RIEN n’est écrit dans le document (ni table, ni page, ni section)', (await docShape()) === shapeBefore);
  await w.locator('body').screenshot({ path: path.join(SHOTS, 'A-panneau-nom-tape.png') });

  // ───────────────────────── B. Le cadre est refait : le panneau revient sur le nom tapé ─────────────────────────
  w = await openWidget({ opening: null });
  check('B. rouvert sans consigne : le panneau du modèle revient', await visible(w, '#start-panel-model'));
  check('B. …sur le nom tapé, pas sur celui du modèle', (await w.inputValue('#modelTable')) === TYPED, await w.inputValue('#modelTable').catch(() => '?'));
  w = await openWidget({ opening: opening('rechargement') });
  check('B. rouvert avec la raison `rechargement` : même retour', (await visible(w, '#start-panel-model')) && (await w.inputValue('#modelTable')) === TYPED);
  check('B. rien n’a été écrit dans le document pour autant', (await docShape()) === shapeBefore);

  // ───────────────────────── C. Un « Nouveau » demandé : reprendre ou abandonner ─────────────────────────
  w = await openWidget({ opening: opening('nouveau') });
  check('C. « Nouveau » : les choix de départ s’affichent (pas le panneau)', (await visible(w, '#start-choices')) && !(await visible(w, '#start-panel-model')));
  const notice = await w.locator('#start-draft').innerText().catch(() => '');
  check('C. …et proposent de reprendre le brouillon, avec son nom et celui du modèle', (await visible(w, '#start-draft')) && notice.includes(TYPED) && notice.includes(T(modelA.nom)) && /Reprendre/.test(notice) && /Abandonner/.test(notice), notice);
  await w.locator('#start-draft').screenshot({ path: path.join(SHOTS, 'C-brouillon-propose.png') });
  await w.click('#start-draft [data-draft="resume"]');
  check('C. « Reprendre » rouvre le panneau sur le nom tapé', (await visible(w, '#start-panel-model')) && (await w.inputValue('#modelTable')) === TYPED);
  await w.click('#start-panel-model [data-model="back"]');
  check('C. « Changer de méthode » ramène aux choix, le brouillon y reste proposé', (await visible(w, '#start-choices')) && (await visible(w, '#start-draft')));
  await w.click('#start-draft [data-draft="discard"]');
  await page.waitForTimeout(1500);
  await sync();
  check('C. « Abandonner » : le brouillon disparaît de l’écran…', !(await visible(w, '#start-draft')));
  check('C. …et chez GFS (la valeur est retirée de l’espace de l’app)', !store.has(KEY(MODEL_A)), JSON.stringify([...store.keys()]));
  check('C. …sans rien écrire dans le document', (await docShape()) === shapeBefore);

  // ───────────────────────── D. Le même modèle rouvert reprend le nom ; « Créer ce formulaire » efface le brouillon ─────────────────────────
  w = await openWidget({ opening: opening('modele', { modele: { id: MODEL_A } }) });
  check('D. un modèle sans brouillon propose le nom du modèle', (await w.inputValue('#modelTable')) === T(modelA.table), await w.inputValue('#modelTable'));
  await w.fill('#modelTable', `Reprise${suffix}`);
  await page.waitForTimeout(1500);
  w = await openWidget({ opening: opening('modele', { modele: { id: MODEL_A } }) });
  check('D. le même modèle rouvert par GFS (« Depuis un modèle ») reprend le nom tapé', (await w.inputValue('#modelTable')) === `Reprise${suffix}`, await w.inputValue('#modelTable'));
  w = await openWidget({ opening: opening('modele', { modele: { id: MODEL_B } }) });
  check('D. un autre modèle a le sien, pas celui du premier', (await w.inputValue('#modelTable')) === T(modelB.table), await w.inputValue('#modelTable'));
  w = await openWidget({ opening: opening('modele', { modele: { id: MODEL_A } }) });
  await createFromPanel(w, `Reprise${suffix}`);
  await page.waitForTimeout(1500);
  await sync();
  check('D. « Créer ce formulaire » crée la table des réponses…', (await tableIds()).some((t) => t.startsWith(`Reprise${suffix}`)));
  check('D. …et efface le brouillon chez GFS', !store.has(KEY(MODEL_A)), JSON.stringify([...store.keys()]));
  const openRowKey = 'formplus_open_row';
  check('D. …et GFS garde la ligne du formulaire ouvert (de quoi le rouvrir)', store.has(openRowKey), JSON.stringify([...store.keys()]));
  const rowA = store.get(openRowKey);
  const titleA = await titleOfOpenForm(w);

  // ───────────────────────── E. « fermer » pendant la frappe : le nom tapé arrive AVANT la réponse ─────────────────────────
  w = await openWidget({ opening: opening('modele', { modele: { id: MODEL_B } }) });
  await w.locator('#modelTable').fill('');
  await w.locator('#modelTable').pressSequentially('Abc', { delay: 0 });
  const closed = await callFrame('fermer', { raison: 'autre' });
  const e = await page.evaluate((k) => window.__gfs.map((m, rank) => ({ rank, w: m.type === 'appel' && m.nom === 'stockage.ecrire' && m.args.cle === k ? m.args.valeur : null })).filter((x) => x.w), KEY(MODEL_B));
  check('E. « fermer » pendant la frappe : le cadre répond { ferme: true }', closed.data && closed.data.ferme === true, JSON.stringify(closed));
  check('E. …et le nom tapé est déjà chez GFS quand la réponse arrive', e.some((x) => x.rank < closed.rank && JSON.parse(x.w).table === 'Abc'), JSON.stringify({ e, closed }));
  note('E. temps de réponse de « fermer » avec une écriture à faire', `${closed.ms} ms`);
  await sync();
  // Le brouillon de B est abandonné ici pour la suite (rien ne doit traîner dans l'espace de l'app).
  w = await openWidget({ opening: opening('nouveau') });
  await w.click('#start-draft [data-draft="discard"]');
  await page.waitForTimeout(1200);

  // ───────────────────────── F. Les noms changent ailleurs : « Rechargez la page » et son bouton ─────────────────────────
  w = await openWidget({ opening: opening('modele', { modele: { id: MODEL_B } }) });
  await createFromPanel(w, `Enquete${suffix}`);
  await page.waitForTimeout(1500);
  await sync();
  const rowB = store.get(openRowKey);
  const titleB = await titleOfOpenForm(w);
  check('F. deux formulaires, deux lignes : le deuxième est celui que l’éditeur montre', !!rowA && !!rowB && rowA !== rowB && titleA !== titleB, JSON.stringify({ rowA, rowB, titleA, titleB }));
  // Un autre onglet renomme les tables PENDANT l'enregistrement, puis une deuxième fois : la nouvelle tentative échoue encore, et tant que `__release` n'est pas posé,
  // Grist refuse tout ce qui touche une table de Form+ (de quoi garder le message à l'écran le temps de le lire et de cliquer).
  await w.evaluate(() => {
    const docApi = grist.docApi;
    const real = docApi.applyUserActions.bind(docApi);
    window.__tries = 0; window.__release = false;
    docApi.applyUserActions = async (actions) => {
      if (!window.__release && JSON.stringify(actions).includes('FormPlus_')) {
        window.__tries++;
        if (window.__tries === 1) await window.renameFormsToLegacy();
        throw new Error("[Sandbox] KeyError 'FormPlus_Forms'");
      }
      return real(actions);
    };
  });
  await w.click('[data-etab="settings"]');
  await openPart(w, 'set-appearance');
  await w.fill('#opt-title', `${titleB} (modifié)`); // la frappe reste dans le champ : c'est le moteur « toujours enregistré » qui écrit, 0,8 s plus tard
  await w.locator('#appearance-msg [data-reload-app]').waitFor({ timeout: 20000 }).catch(() => {});
  const msgText = await w.locator('#appearance-msg').innerText().catch(() => '');
  check('F. le message dit « Rechargez la page »', /Rechargez la page/.test(msgText), msgText);
  check('F. …avec le bouton « Recharger la page » à côté', await visible(w, '#appearance-msg [data-reload-app]'));
  check('F. …et non « cliquez sur Enregistrer dans la barre du widget » (qui ne réglerait rien)', !/Enregistrer/.test(msgText), msgText);
  await w.locator('#appearance-msg').screenshot({ path: path.join(SHOTS, 'F-bouton-recharger.png') });

  // ───────────────────────── G. Le clic : `recharger` chez GFS, qui appelle `fermer` (raison `rechargement`) ─────────────────────────
  await w.click('#appearance-msg [data-reload-app]');
  let reloadCall = null;
  for (let i = 0; i < 100 && !reloadCall; i++) {
    reloadCall = await page.evaluate(() => window.__gfs.find((m) => m.type === 'appel' && m.nom === 'recharger') || null);
    if (!reloadCall) await page.waitForTimeout(100);
  }
  check('G. le clic appelle `recharger` chez GFS (GfsLink.reload())', !!reloadCall);
  const marker = await page.evaluate(() => { const k = window.__gfs.findIndex((m) => m.type === 'appel' && m.nom === 'stockage.ecrire' && m.args.cle === 'formplus_reload'); const r = window.__gfs.findIndex((m) => m.type === 'appel' && m.nom === 'recharger'); return { marker: k, reload: r, value: k >= 0 ? window.__gfs[k].args.valeur : null }; });
  check('G. …après avoir posé le repère « cadre rechargé » chez GFS', marker.marker >= 0 && marker.marker < marker.reload && marker.value === '1', JSON.stringify(marker));
  await w.evaluate(() => { window.__release = true; }); // Grist accepte de nouveau les écritures : ce qui attend peut partir
  const closeForReload = await callFrame('fermer', { raison: 'rechargement' });
  check('G. GFS appelle `fermer` (raison `rechargement`) : le cadre répond { ferme: true }', closeForReload.data && closeForReload.data.ferme === true, JSON.stringify(closeForReload));
  await page.waitForTimeout(800);
  const rowsNow = await records('FormPlus_Formulaires').catch(() => []);
  const defB = rowsNow.find((r) => String(r.id) === String(rowB));
  check('G. ce qui attendait est écrit avant que GFS ne refasse le cadre (le titre modifié, sous les noms que le document a alors)', !!defB && JSON.parse(defB.Definition).formTitle === `${titleB} (modifié)`, JSON.stringify(defB && JSON.parse(defB.Definition).formTitle));
  await renameForms(false); // l'autre onglet avait passé le document aux noms d'avant : on le remet, le cadre refait part d'un document en anglais
  await sync();

  // ───────────────────────── H. Le cadre refait rouvre le formulaire que l'éditeur montrait ─────────────────────────
  const stale = { fichier: { id: rowA, type: 'formulaire' }, type: 'formulaire', dossier: '', raison: 'fichier' }; // l'ouverture du tout premier clic
  check('H. le repère est chez GFS au moment où le cadre est refait', store.get('formplus_reload') === '1', JSON.stringify([...store.entries()]));
  w = await openWidget({ opening: stale });
  check('H. GFS rend l’ouverture du premier clic (le manifeste ne déclare pas encore `rechargement`) : l’éditeur rouvre pourtant le formulaire montré', (await visible(w, '#editor')) && (await titleOfOpenForm(w)) === `${titleB} (modifié)`, await titleOfOpenForm(w).catch(() => '?'));
  await page.waitForTimeout(800);
  await sync();
  check('H. le repère est effacé une fois lu', !store.has('formplus_reload'), JSON.stringify([...store.keys()]));
  w = await openWidget({ opening: opening('rechargement') });
  check('H. avec `ouverture.rechargement` déclaré (la raison `rechargement`, sans fichier) : le même formulaire', (await visible(w, '#editor')) && (await titleOfOpenForm(w)) === `${titleB} (modifié)`);
  w = await openWidget({ opening: stale });
  const temoin = await visible(w, '#editor') ? await titleOfOpenForm(w) : '(pas d’éditeur)';
  check('H. TÉMOIN : sans repère ni déclaration, l’ouverture du premier clic revient (c’est ce que le repère évite)', temoin === titleA, temoin);
  await w.locator('body').screenshot({ path: path.join(SHOTS, 'H-formulaire-rouvert.png') });

  check('aucune erreur de page', problems.length === 0, problems.join(' | '));
  await browser.close();
  console.log(failed ? `\n${failed} contrôle(s) en échec (captures : ${SHOTS})` : `\nTout est vert (captures : ${SHOTS})`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });

// `window.renameFormsToLegacy()` : le cadre demande, au bon moment de son enregistrement, qu'un « autre onglet » renomme les tables (via l'API REST de Grist).
async function exposeRename(page) {
  await page.exposeFunction('renameFormsToLegacy', async () => { await renameForms(true); });
}
