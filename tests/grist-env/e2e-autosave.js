#!/usr/bin/env node
// « Toujours enregistré » (consigne GFS 043, règle 16 du guide des apps) contre un VRAI Grist (celui de start-grist-test.sh).
// Ce que la personne TAPE dans l'éditeur doit être écrit dans le document sans qu'elle quitte le champ : avant ce lot, un texte tapé
// dans le titre d'une question déjà enregistrée, ou dans un réglage du formulaire, ne partait qu'en quittant le champ.
// Le parcours, mesuré dans le document (table FormPlus_Forms, colonne Definition, relue par l'API de Grist) :
//   1. « Partir de zéro », « Construire d'abord » : un formulaire et une question ;
//   2. A. le libellé d'une question DÉJÀ enregistrée est tapé SANS quitter le champ (le focus y reste) : il est dans le document moins de 1,5 s après ;
//      B. sa description, de même ; C. une frappe CONTINUE (un caractère toutes les 300 ms, 3 s) est écrite en cours de route, avant la fin ;
//      D. le titre du formulaire et le message de fin (onglet Paramètres), tapés sans quitter le champ ;
//   3. E. une question TOUTE NEUVE n'est PAS écrite pendant la frappe (sa colonne prendrait le nom d'un libellé à moitié tapé) : elle l'est en quittant la carte ;
//   4. F. le cadre est rechargé (Grist reconstruit la page) 1,5 s après une frappe : rien n'est perdu ; rechargé AU MOMENT de la frappe (moins de 0,8 s) : mesuré, pas promis ;
//   5. G. dans un GFS simulé par la page de Grist (`gfs=1`, réponse à `contexte`) : GFS appelle `fermer` pendant qu'une frappe n'est pas écrite -> la réponse
//      `{ ferme: true }` n'arrive qu'APRÈS l'écriture ; I. de même pour un geste fait d'un clic (changer le type d'une question) ; H. si Grist refuse l'écriture, la fenêtre « Ce que vous venez de taper n'est pas enregistré » propose
//      d'abandonner (annuler : `{ ferme: false }`, abandonner : `{ ferme: true }`).
//
// Usage : tests/grist-env/start-grist-test.sh   (une fois, démarre Grist et sert le widget)
//         NODE_PATH=$(npm root -g) node tests/grist-env/e2e-autosave.js [dossier_captures]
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
const SHOTS = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'formplus-e2e-autosave-'));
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
// La définition du formulaire telle que Grist la garde (la vérité du côté du document, jamais l'écran).
const definition = async () => {
  const r = await api('GET', '/tables/FormPlus_Forms/records');
  const rec = (r.records || [])[0];
  return rec ? { rowId: rec.id, ...JSON.parse(rec.fields.Definition || '{}') } : null;
};
const questionColumns = async (tableId) => {
  const tables = (await api('GET', '/tables/_grist_Tables/records')).records || [];
  const tref = (tables.find((t) => t.fields.tableId === tableId) || {}).id;
  const cols = (await api('GET', '/tables/_grist_Tables_column/records')).records || [];
  return cols.filter((c) => c.fields.parentId === tref).map((c) => c.fields.colId);
};

(async () => {
  const pluginApi = await get(`${GRIST}/grist-plugin-api.js`);
  const browser = await chromium.launch();
  // bypassCSP : ce Grist de test est en HTTP nu, le `connect-src 'self' https:` du widget bloquerait ses appels vers lui (README, point 5).
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'fr-FR', bypassCSP: !process.env.FORMPLUS_CSP });
  await ctx.route('https://docs.getgrist.com/grist-plugin-api.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'Cache-Control': 'no-store' }, body: `eval(${JSON.stringify(pluginApi)});` }));
  // Dans GFS, l'adresse du cadre porte `gfs=<n>` et la langue : une redirection les ajoute (un simple `route.continue({ url })` laisserait la page voir l'adresse d'origine).
  let hosted = false;
  await ctx.route(new RegExp(`^http://localhost:${WIDGET_PORT}/poc/widget\\.html`), (route) => {
    const u = new URL(route.request().url());
    if (!hosted || u.searchParams.has('gfs')) return route.continue();
    u.searchParams.set('gfs', '1'); u.searchParams.set('language', 'fr');
    return route.fulfill({ status: 302, headers: { Location: u.toString(), 'Cache-Control': 'no-store' } });
  });
  const problems = [];
  ctx.on('page', (p) => p.on('pageerror', (e) => problems.push(`PAGEERROR ${e.message}`)));
  // Avec FORMPLUS_CSP=1, la politique de sécurité des pages est appliquée pour de bon : une violation (le moteur du kit, la fenêtre, un import) se verrait ici.
  const violations = [];
  ctx.on('page', (p) => p.on('console', (m) => { if (/Content.Security.Policy|violates the following/i.test(m.text())) violations.push(m.text().slice(0, 200)); }));
  // Le parent note tout ce que le cadre lui envoie (appels à GFS, réponses à ses appels).
  await ctx.addInitScript(() => { window.__gfs = []; window.addEventListener('message', (e) => { if (e.data && typeof e.data === 'object' && 'gfs' in e.data) window.__gfs.push(e.data); }); });

  const page = await ctx.newPage();
  await page.goto(`${GRIST}/test/login?username=test@formplus.local&name=Test%20FormPlus&next=${encodeURIComponent(GRIST + '/o/' + info.org)}`);

  const widget = async () => {
    for (let i = 0; i < 120; i++) {
      const f = page.frames().find((fr) => fr.url().includes('widget.html'));
      if (f) return f;
      await page.waitForTimeout(250);
    }
    throw new Error('cadre du widget introuvable');
  };
  const openWidget = async ({ opening = null } = {}) => {
    await page.goto(DOC_URL);
    await page.getByText('FormPlus', { exact: true }).first().click();
    const f = await widget();
    if (hosted) {
      let callId = null;
      for (let i = 0; i < 100 && callId === null; i++) {
        callId = await page.evaluate(() => { const c = window.__gfs.find((m) => m.type === 'appel' && m.nom === 'contexte'); return c ? c.id : null; });
        if (callId === null) await page.waitForTimeout(100);
      }
      if (callId === null) throw new Error('le widget n’a pas appelé `contexte`');
      await page.evaluate(({ id, data }) => {
        const fr = [...document.querySelectorAll('iframe')].find((i) => i.src.includes('widget.html'));
        fr.contentWindow.postMessage({ gfs: 1, type: 'reponse', id, data }, '*');
      }, { id: callId, data: { langue: 'fr', ...(opening ? { ouverture: opening } : {}) } });
    }
    await f.locator('#start-choices:visible, #editor:visible, #start-panel-guide:visible').first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(2500); // le widget choisit son écran en plusieurs temps : attendre qu'il ait fini
    return f;
  };
  // GFS appelle `nom` sur le cadre ouvert ; rend la réponse du widget (ou null) et le temps qu'elle a mis.
  const callFrame = async (nom, args = {}, timeoutMs = 15000) => {
    const id = 9000 + Math.floor(Math.random() * 900);
    const t0 = Date.now();
    await page.evaluate(({ id, nom, args }) => {
      const fr = [...document.querySelectorAll('iframe')].find((i) => i.src.includes('widget.html'));
      fr.contentWindow.postMessage({ gfs: 1, type: 'appel', id, nom, args }, '*');
    }, { id, nom, args });
    for (let i = 0; i < timeoutMs / 100; i++) {
      const r = await page.evaluate((id) => window.__gfs.find((m) => m.type === 'reponse' && m.id === id) || null, id);
      if (r) return { data: r.data, ms: Date.now() - t0 };
      await page.waitForTimeout(100);
    }
    return { data: null, ms: Date.now() - t0 };
  };

  // ───────────────────────── 1. Un formulaire et une question ─────────────────────────
  const rows0 = await api('GET', '/tables/FormPlus_Forms/records');
  if (rows0.records && rows0.records.length) await api('POST', '/apply', [['BulkRemoveRecord', 'FormPlus_Forms', rows0.records.map((r) => r.id)]]);
  let w = await openWidget();
  await w.locator('#start-choices:visible').waitFor({ timeout: 20000 });
  const table = `Autosave${Date.now().toString(36)}`;
  await w.click('[data-startgo="scratch"]');
  await w.fill('#scratchTable', table);
  await w.click('#scratchCreate');
  await w.locator('#start-panel-guide:visible').waitFor({ timeout: 20000 });
  await w.click('#guide-build');
  // Sur un document neuf, la fenêtre d'accord « Créer la table FormPlus_Forms » s'ouvre : on l'accepte, comme la personne.
  for (let i = 0; i < 40 && !(await w.locator('#editor:visible').count()); i++) {
    const ok = w.locator('#pp-dialog-modal:visible .pp-modal-primary');
    if (await ok.count()) await ok.first().click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(500);
  }
  await w.locator('#editor:visible').waitFor({ timeout: 30000 }).catch(async (e) => {
    await page.screenshot({ path: path.join(SHOTS, 'ECHEC-construire.png') });
    throw new Error(`${e.message.split('\n')[0]} (message du guide : ${JSON.stringify(await w.locator('#guide-msg').innerText().catch(() => '(absent)'))} ; fenêtre : ${JSON.stringify(await w.locator('#pp-dialog-modal:visible').innerText().catch(() => '(aucune)'))})`);
  });
  await w.click('#qadd');
  await w.locator('.qf-label').first().fill('Votre prénom');
  await w.locator('.qf-label').first().blur();
  await w.click('[data-etab="settings"]'); // quitter la carte l'enregistre (la question est neuve : c'est son seul chemin)
  await page.waitForTimeout(1500);
  await w.click('[data-etab="questions"]');
  let def = await definition();
  check('1. le formulaire et sa question sont enregistrés (point de départ)', !!def && (def.questions || []).some((q) => q.label === 'Votre prénom'), JSON.stringify(def && def.questions));
  const colsBefore = await questionColumns(table);

  // ───────────────────────── 2. Ce qu'on tape s'écrit sans quitter le champ ─────────────────────────
  const label = w.locator('.qcard[data-id] .qf-label').first();
  await label.click();
  await label.fill('Votre prénom usuel');
  const focusStays = await w.evaluate(() => document.activeElement && document.activeElement.classList.contains('qf-label'));
  check('A. le focus est toujours dans le champ (rien n’a « quitté » la carte)', focusStays);
  await page.waitForTimeout(1500);
  def = await definition();
  check('A. le libellé tapé, sans quitter le champ, est dans le document moins de 1,5 s après', def && def.questions[0].label === 'Votre prénom usuel', JSON.stringify(def && def.questions.map((q) => q.label)));
  check('A. …et la question garde sa colonne de destination (rien n’a été recréé)', def && def.questions[0].writeCol && JSON.stringify(await questionColumns(table)) === JSON.stringify(colsBefore), JSON.stringify([def && def.questions[0].writeCol, await questionColumns(table)]));

  const desc = w.locator('.qcard[data-id] .qf-desc').first();
  await desc.click();
  await desc.fill('En lettres capitales');
  await page.waitForTimeout(1500);
  def = await definition();
  check('B. la description tapée, sans quitter le champ, est dans le document', def && def.questions[0].description === 'En lettres capitales', JSON.stringify(def && def.questions[0].description));

  await label.click();
  await label.press('End');
  const typing = label.pressSequentially('ABCDEFGHIJK', { delay: 300 }); // 11 caractères, 3,3 s
  await page.waitForTimeout(2900);
  def = await definition();
  const midLabel = def && def.questions[0].label;
  check('C. une frappe continue est écrite EN COURS de route (avant la fin des 3,3 s)', midLabel && midLabel.length > 'Votre prénom usuel'.length && midLabel.length < 'Votre prénom usuelABCDEFGHIJK'.length, JSON.stringify(midLabel));
  await typing;
  await page.waitForTimeout(1500);
  def = await definition();
  check('C. …et la fin de la frappe est écrite à son tour', def && def.questions[0].label === 'Votre prénom usuelABCDEFGHIJK', JSON.stringify(def && def.questions[0].label));

  await w.click('[data-etab="settings"]');
  await page.waitForTimeout(800);
  await openPart(w, 'set-appearance');
  const title = w.locator('#opt-title');
  await title.click();
  await title.fill('Titre tapé sans quitter');
  await page.waitForTimeout(1500);
  def = await definition();
  check('D. le titre du formulaire, tapé sans quitter le champ, est dans le document', def && def.formTitle === 'Titre tapé sans quitter', JSON.stringify(def && def.formTitle));
  const endmsg = w.locator('#opt-endmsg');
  await endmsg.click();
  await endmsg.fill('Merci, à bientôt');
  await page.waitForTimeout(1500);
  def = await definition();
  check('D. le message de fin, de même', def && def.endMessage === 'Merci, à bientôt', JSON.stringify(def && def.endMessage));
  await w.locator('body').screenshot({ path: path.join(SHOTS, 'reglages-ecrits-sans-quitter-le-champ.png') });

  // ───────────────────────── 3. Une question toute neuve n'est pas écrite pendant la frappe ─────────────────────────
  await w.click('[data-etab="questions"]');
  const countBefore = (def.questions || []).length;
  await w.click('#qadd');
  const fresh = w.locator('.qcard[data-id="__new__"] .qf-label');
  await fresh.waitFor({ timeout: 10000 });
  await fresh.fill('Adresse électronique');
  await page.waitForTimeout(2000);
  def = await definition();
  check('E. une question neuve tapée n’est pas écrite pendant la frappe (aucune question de plus)', (def.questions || []).length === countBefore, String((def.questions || []).length));
  check('E. …et aucune colonne n’a été créée dans la table avec un libellé à moitié tapé', JSON.stringify(await questionColumns(table)) === JSON.stringify(colsBefore), JSON.stringify(await questionColumns(table)));
  await fresh.blur();
  await w.click('[data-etab="settings"]');
  await page.waitForTimeout(2000);
  def = await definition();
  check('E. quitter la carte l’écrit (la question existe alors, comme avant)', (def.questions || []).some((q) => q.label === 'Adresse électronique'), JSON.stringify((def.questions || []).map((q) => q.label)));

  // ───────────────────────── 4. Le cadre est rechargé juste après une frappe ─────────────────────────
  await w.click('[data-etab="settings"]');
  await openPart(w, 'set-appearance');
  const submit = w.locator('#opt-submit');
  await submit.click();
  await submit.fill('Valider');
  await page.reload(); // Grist reconstruit la page : le cadre est détruit, `pagehide` part avant
  await page.waitForTimeout(3000);
  def = await definition();
  const survived = !!def && def.submitLabel === 'Valider';
  note(`F. cadre rechargé aussitôt après une frappe : ${survived ? 'la frappe est dans le document' : 'la frappe n’y est PAS (écriture de dernière minute non terminée)'}`, JSON.stringify(def && def.submitLabel));
  w = await openWidget();
  // …et si la page est rechargée une seconde et demie après la frappe (cas ordinaire : on a fait une pause), rien n'est perdu.
  await w.click('[data-etab="settings"]');
  await openPart(w, 'set-appearance');
  await w.locator('#opt-submit').click();
  await w.locator('#opt-submit').fill('Valider la réponse');
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForTimeout(3000);
  def = await definition();
  check('F. cadre rechargé 1,5 s après la frappe : elle est dans le document (avant ce lot, elle était perdue)', def && def.submitLabel === 'Valider la réponse', JSON.stringify(def && def.submitLabel));
  w = await openWidget();

  // ───────────────────────── 5. Dans un GFS simulé : « fermer » écrit d'abord ─────────────────────────
  hosted = true;
  const rowId = (await definition()).rowId;
  w = await openWidget({ opening: { fichier: { id: String(rowId), type: 'formulaire' }, type: 'formulaire', dossier: '', raison: 'fichier' } });
  await w.locator('#editor:visible').waitFor({ timeout: 20000 });
  await w.click('[data-etab="questions"]');
  await w.locator('.qcard[data-id] .qcard-toggle').first().click(); // les questions s'ouvrent repliées
  const lab2 = w.locator('.qcard[data-id] .qf-label').first();
  await lab2.click();
  await lab2.fill('Écrit avant de fermer');
  // Aucune attente : GFS appelle `fermer` pendant que la frappe n'est pas encore écrite (moins de 800 ms après).
  const closed = await callFrame('fermer', { raison: 'autre' });
  def = await definition();
  check('G. GFS appelle « fermer » pendant la frappe : le cadre répond { ferme: true }', closed.data && closed.data.ferme === true, JSON.stringify(closed));
  check('G. …et la frappe est déjà dans le document quand la réponse arrive', def && def.questions[0].label === 'Écrit avant de fermer', JSON.stringify(def && def.questions[0].label));
  note('G. temps de réponse de « fermer » avec une écriture à faire', `${closed.ms} ms`);

  // I. Un geste fait d'un CLIC dans une carte (changer son type) n'est écrit, d'ordinaire, qu'en quittant la carte : GFS qui appelle « fermer » la fait quitter.
  const kindBefore = def && def.questions[0].kind;
  await w.locator('.qcard[data-id] [data-role="type-toggle"]').first().click();
  await w.locator('.qtype-popover:not(.hidden) .qtype-opt[data-kind="longtext"]').first().evaluate((el) => el.click());
  const closed2 = await callFrame('fermer', { raison: 'autre' });
  def = await definition();
  check('I. un type choisi par clic, puis « fermer » : le cadre répond { ferme: true }', closed2.data && closed2.data.ferme === true, JSON.stringify(closed2));
  check('I. …et le nouveau type est dans le document quand la réponse arrive', def && kindBefore !== 'longtext' && def.questions[0].kind === 'longtext', JSON.stringify([kindBefore, def && def.questions[0].kind]));

  // H. Grist refuse l'écriture : la fenêtre propose d'abandonner. On pose, dans le cadre, une écriture que le moteur ne réussit pas.
  await w.evaluate(async () => {
    const m = await import('/poc/js/editor-autosave.js');
    window.__refuse = m.editorAutosave;
    m.editorAutosave.touch('refus-simule', async () => false);
  });
  const pending = w.evaluate(() => null); // (garde l'ordre : l'appel part pendant que la fenêtre s'ouvre)
  await pending;
  const closeP = callFrame('fermer', { raison: 'autre' }, 20000);
  await w.locator('#pp-dialog-modal:visible').waitFor({ timeout: 15000 }).catch(() => {});
  const dialogTitle = await w.locator('#pp-dialog-title').innerText().catch(() => '');
  check('H. Grist refuse encore : la fenêtre « Ce que vous venez de taper n’est pas enregistré » s’ouvre', /pas enregistré/.test(dialogTitle), dialogTitle);
  await w.locator('#pp-dialog-modal .pp-modal-actions button:not(.pp-modal-primary)').first().click();
  const cancelled = await closeP;
  check('H. « Annuler » : le cadre répond { ferme: false } (la personne reste, rien n’est perdu)', cancelled.data && cancelled.data.ferme === false, JSON.stringify(cancelled));
  const stillPending = await w.evaluate(() => window.__refuse.pendingKeys);
  check('H. …l’écriture refusée reste à écrire', stillPending.includes('refus-simule'), JSON.stringify(stillPending));
  const closeP2 = callFrame('fermer', { raison: 'autre' }, 20000);
  await w.locator('#pp-dialog-modal:visible').waitFor({ timeout: 15000 }).catch(() => {});
  await w.locator('#pp-dialog-modal .pp-modal-primary').first().click();
  const abandoned = await closeP2;
  check('H. « Abandonner et quitter » : le cadre répond { ferme: true }', abandoned.data && abandoned.data.ferme === true, JSON.stringify(abandoned));
  await w.evaluate(() => window.__refuse.forget('refus-simule'));
  await w.locator('body').screenshot({ path: path.join(SHOTS, 'apres-fermer.png') });

  check('aucune erreur de page pendant tout le parcours', problems.length === 0, problems.join(' | '));
  check(process.env.FORMPLUS_CSP ? 'aucune violation de la politique de sécurité (appliquée pour de bon)' : 'aucune violation de la politique de sécurité relevée (non appliquée ici : FORMPLUS_CSP=1 pour la mesurer)', violations.length === 0, violations.join(' | '));
  await browser.close();
  console.log(failed ? `\n${failed} contrôle(s) en échec (captures : ${SHOTS})` : `\nTout est vert (captures : ${SHOTS})`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
