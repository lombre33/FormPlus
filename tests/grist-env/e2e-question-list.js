#!/usr/bin/env node
// La liste des questions (une ligne par question, une seule carte dépliée) contre un VRAI Grist (celui de start-grist-test.sh), dans un panneau de
// 700 x 400 : audit d'interface du 23 déc 2026, changements 1 et 2. Ce que mesure ce parcours, écran ET document (table FormPlus_Forms, colonne Definition) :
//   1. le guide : le bouton de l'étape est à l'écran ; l'éditeur : le bandeau tient sur une ligne, la première question commence haut ;
//   2. A. « Ajouter une question » deux fois de suite : la première est créée, la carte vierge suivante reste ouverte (avant, elle disparaissait) ;
//      B. une question neuve incomplète (liste sans option) se replie sans se perdre, la ligne dit « À compléter » ;
//      C. une seule carte ouverte, la ligne cliquée reste sous le pointeur ; D. replier juste après une frappe l'écrit ;
//      E. les flèches et le glisser-déposer changent l'ordre dans le document, le focus reste ; F. la condition se voit sur la ligne ;
//      G. « Dupliquer » prend la dernière frappe ; H. « Annuler » retire la carte vierge et ne crée rien ; K. une question supprimée l'est aussi dans le document ; L. la liste des types dit les 19 noms, un grisé dit sa raison ; I. clavier ; J. retour de l'aperçu sur la question ouverte.
//
// Usage : tests/grist-env/start-grist-test.sh   (une fois, démarre Grist et sert le widget)
//         NODE_PATH=$(npm root -g) node tests/grist-env/e2e-question-list.js [dossier_captures]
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
const SHOTS = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'formplus-e2e-liste-'));
const info = JSON.parse(fs.readFileSync(path.join(STATE_DIR, 'grist-test-doc.json'), 'utf8'));
const GRIST = `http://localhost:${GRIST_PORT}`;
const DOC_URL = `${GRIST}/o/${info.org}/${info.docId}`;
fs.mkdirSync(SHOTS, { recursive: true });

let failed = 0;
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

(async () => {
  const pluginApi = await get(`${GRIST}/grist-plugin-api.js`);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 }, locale: 'fr-FR', bypassCSP: !process.env.FORMPLUS_CSP });
  await ctx.route('https://docs.getgrist.com/grist-plugin-api.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'Cache-Control': 'no-store' }, body: `eval(${JSON.stringify(pluginApi)});` }));
  const problems = [];
  ctx.on('page', (p) => p.on('pageerror', (e) => problems.push(`PAGEERROR ${e.message}`)));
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
  // Le panneau du widget à 700 x 400, en changeant la taille de la fenêtre (Grist suit).
  const fit = async (W = 700, H = 400) => {
    for (let i = 0; i < 4; i++) {
      const box = await page.locator('iframe[src*="widget.html"], iframe.custom_view').first().boundingBox();
      const dw = Math.round(W - box.width), dh = Math.round(H - box.height);
      if (!dw && !dh) return;
      const vp = page.viewportSize();
      await page.setViewportSize({ width: vp.width + dw, height: vp.height + dh });
      await page.waitForTimeout(350);
    }
  };
  const openWidget = async () => {
    await page.goto(DOC_URL);
    await page.getByText('FormPlus', { exact: true }).first().click();
    const f = await widget();
    await f.locator('#start-choices:visible, #editor:visible, #start-panel-guide:visible').first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(2500);
    await fit();
    return widget();
  };
  const shot = (name) => page.locator('iframe[src*="widget.html"], iframe.custom_view').first().screenshot({ path: path.join(SHOTS, `${name}.png`) });
  const labels = async () => ((await definition()) || {}).questions?.map((q) => q.label) || [];
  const until = async (fn, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await page.waitForTimeout(150); } return false; };

  const rows0 = await api('GET', '/tables/FormPlus_Forms/records');
  if (rows0.records && rows0.records.length) await api('POST', '/apply', [['BulkRemoveRecord', 'FormPlus_Forms', rows0.records.map((r) => r.id)]]);
  const w = await openWidget();
  await w.locator('#start-choices:visible').waitFor({ timeout: 20000 });
  await w.click('[data-startgo="scratch"]');
  await w.fill('#scratchTable', `Liste${Date.now().toString(36)}`);
  await w.click('#scratchCreate');
  await w.locator('#start-panel-guide:visible').waitFor({ timeout: 20000 });
  await page.waitForTimeout(500);
  const place = (sel) => w.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), screen: innerHeight }; }, sel);
  const publish = await place('#guide-publish');
  check('1. guide, étape 1 : « Publier le formulaire » est à l’écran sans défiler', publish.bottom <= publish.screen, JSON.stringify(publish));
  await shot('01-guide');
  await w.click('#guide-build');
  for (let i = 0; i < 40 && !(await w.locator('#editor:visible').count()); i++) {
    const ok = w.locator('#pp-dialog-modal:visible .pp-modal-primary');
    if (await ok.count()) await ok.first().click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(500);
  }
  await w.locator('#editor:visible').waitFor({ timeout: 30000 });
  await w.locator('#nolink-banner:visible').waitFor({ timeout: 10000 });
  const banner = await place('#nolink-banner');
  check('1. éditeur : le bandeau « Pas encore publié » tient sur une ligne', banner.h <= 40, JSON.stringify(banner));
  check('1. …et garde son explication entière en info-bulle', ((await w.locator('#nolink-banner .nolink-text').getAttribute('title')) || '').length > 60);

  // ───────────────────────── A. Deux ajouts de suite ─────────────────────────
  const row = (label) => w.locator('#qlist > .qcard', { has: w.locator('.qcard-title', { hasText: new RegExp(`^${label}$`) }) });
  const blank = w.locator('#qlist > .qcard[data-id="__new__"]');
  await w.click('#qadd');
  await blank.locator('.qf-label').fill('Votre prénom');
  await w.click('#qadd'); // sans rien d'autre : quitter la carte l'enregistre, puis une carte vierge s'ouvre
  check('A. la première question est créée', await until(async () => (await labels()).includes('Votre prénom')), JSON.stringify(await labels()));
  await page.waitForTimeout(800);
  check('A. …la carte vierge suivante est toujours là, ouverte, le curseur dans son titre', (await blank.count()) === 1
    && (await w.evaluate(() => { const c = document.activeElement.closest('.qcard'); return !!c && c.dataset.id === '__new__' && c.classList.contains('open'); })));
  const first = await place('#qlist > .qcard');
  check('1. la première question commence à moins de 125 px du haut de la page', await w.evaluate(() => document.querySelector('#qlist > .qcard').getBoundingClientRect().top + scrollY) < 125, JSON.stringify(first));
  await blank.locator('.qf-label').fill('Votre ville');
  await w.click('#qadd');
  check('A. la deuxième aussi', await until(async () => (await labels()).length === 2), JSON.stringify(await labels()));

  // ───────────────────────── B. Une question neuve incomplète ─────────────────────────
  await blank.locator('.qf-label').fill('Votre couleur');
  await blank.locator('.qtype-opt[data-kind="select"]').evaluate((el) => el.click());
  await w.click('#qadd'); // la carte vierge suivante s'ouvre, celle-ci se replie
  const incomplete = row('Votre couleur');
  await incomplete.locator('.qcard-flag:visible').waitFor({ timeout: 6000 }).catch(() => {});
  check('B. repliée incomplète : la ligne garde son titre et dit « À compléter »', (await incomplete.locator('.qcard-flag').innerText().catch(() => '')) === 'À compléter');
  check('B. …rien n’est créé dans le document', (await labels()).length === 2, JSON.stringify(await labels()));
  await shot('02-a-completer');
  await incomplete.locator('.qcard-toggle').click();
  await page.waitForTimeout(500);
  check('B. rouverte : ce qui était tapé y est ; la carte vierge à laquelle personne n’a touché s’en va', (await blank.count()) === 0 && (await incomplete.locator('.qf-label').inputValue()) === 'Votre couleur' && await incomplete.locator('.qf-choices').isVisible());
  await incomplete.locator('.qf-choices').fill('Rouge\nBleu');
  await incomplete.locator('.qcard-toggle').click(); // « Replier »
  check('B. complétée puis repliée : elle est créée', await until(async () => (await labels()).includes('Votre couleur')), JSON.stringify(await labels()));
  await page.waitForTimeout(500);
  check('B. …la carte vierge est devenue la sienne, repliée, sans « À compléter »', (await blank.count()) === 0 && (await row('Votre couleur').locator('.qcard-flag:visible').count()) === 0 && (await w.locator('.qcard.open').count()) === 0);

  // ───────────────────────── C. Une seule carte ouverte, la ligne cliquée ne bouge pas ─────────────────────────
  for (const label of ['Votre âge', 'Votre métier', 'Vos remarques']) {
    await w.click('#qadd');
    await blank.locator('.qf-label').fill(label);
    await blank.locator('.qcard-toggle').click();
    await until(async () => (await labels()).includes(label));
    await blank.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  }
  check('C. six questions, toutes repliées', (await w.locator('#qlist > .qcard').count()) === 6 && (await w.locator('.qcard.open').count()) === 0, JSON.stringify(await labels()));
  await w.evaluate(() => window.scrollTo(0, 0));
  await shot('03-six-questions');
  await row('Votre prénom').locator('.qcard-toggle').click();
  await page.waitForTimeout(900);
  const target = row('Votre ville');
  await target.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const handle = await target.elementHandle();
  const y = () => handle.evaluate((e) => Math.round(e.getBoundingClientRect().top));
  const y0 = await y();
  await handle.evaluate((e) => { e.querySelector('.qcard-toggle').click(); });
  const y1 = await y();
  check('C. la ligne cliquée reste à sa place alors que la carte du dessus se replie', Math.abs(y1 - y0) <= 1 || (await w.evaluate(() => scrollY)) === 0, `${y0} -> ${y1}`);
  await page.waitForTimeout(900);
  check('C. une seule carte ouverte', (await w.locator('.qcard.open').count()) === 1 && await handle.evaluate((e) => e.classList.contains('open')));
  check('C. la carte ouverte montre son titre', await w.locator('.qcard.open .qf-label').isVisible());
  await shot('04-ouverte');

  // ───────────────────────── D. Replier juste après une frappe ─────────────────────────
  await w.locator('.qcard.open .qf-label').fill('Votre ville de naissance');
  await w.locator('.qcard.open .qf-required-row').click();
  await w.locator('.qcard.open .qcard-toggle').click();
  check('D. la frappe est dans le document', await until(async () => (await labels()).includes('Votre ville de naissance')), JSON.stringify(await labels()));
  await page.waitForTimeout(600);
  const folded = row('Votre ville de naissance');
  check('D. la ligne repliée dit le nouveau titre et « Obligatoire »', (await folded.count()) === 1 && await folded.locator('.qcard-req').isVisible());
  check('D. …son formulaire est rendu (rien de caché dans la page)', (await folded.locator('.qcard-body > *').count()) === 0);

  // ───────────────────────── E. Ordre ─────────────────────────
  await row('Votre âge').locator('.qcard-toggle').click();
  await page.waitForTimeout(700);
  await w.locator('.qcard.open .qf-desc').fill('En années');
  const up = w.locator('.qcard.open [data-move="up"]');
  const upY = (await up.boundingBox()).y;
  await up.click(); await up.click();
  check('E. deux fois « Monter » : deux places de gagnées dans le document', await until(async () => (await labels()).indexOf('Votre âge') === 1), JSON.stringify(await labels()));
  check('E. …la flèche est restée sous le pointeur et garde le focus', Math.abs((await up.boundingBox()).y - upY) <= 1 && await w.evaluate(() => document.activeElement.dataset.move === 'up'));
  await up.click();
  await page.waitForTimeout(600);
  check('E. en haut de la liste, la flèche s’éteint et le focus passe à l’autre', (await up.isDisabled()) && await w.evaluate(() => document.activeElement.dataset.move === 'down'));
  check('E. …la carte ouverte n’a pas été refaite, sa description est écrite', (await w.locator('.qcard.open .qf-desc').inputValue()) === 'En années' && await until(async () => ((await definition()).questions[0] || {}).description === 'En années'));
  await w.locator('.qcard.open .qcard-toggle').click();
  await page.waitForTimeout(500);
  await w.evaluate(() => window.scrollTo(0, 0));
  await row('Votre couleur').locator('.qgrip').dragTo(row('Votre âge'));
  check('E. glisser-déposer : la question lâchée sur la première prend sa place', await until(async () => (await labels())[0] === 'Votre couleur'), JSON.stringify(await labels()));
  const screenOrder = await w.locator('#qlist > .qcard .qcard-title').allInnerTexts();
  check('E. l’écran et le document ont le même ordre', JSON.stringify(screenOrder) === JSON.stringify(await labels()), JSON.stringify([screenOrder, await labels()]));

  // ───────────────────────── F. Condition ─────────────────────────
  await row('Votre métier').locator('.qcard-toggle').click();
  await page.waitForTimeout(700);
  await w.locator('.qcard.open [data-reveal="condition"]').click();
  await w.locator('.qcard.open .qf-cond-rules select').first().selectOption({ label: 'Votre couleur' });
  await page.waitForTimeout(400);
  await w.locator('.qcard.open .qf-cond-value .combo-input').click();
  await w.locator('.qcard.open .qf-cond-value .combo-opt', { hasText: 'Rouge' }).click();
  await w.locator('.qcard.open .qcard-toggle').click();
  await page.waitForTimeout(1200);
  check('F. la ligne montre qu’elle a une condition', await row('Votre métier').locator('.qcard-cond').isVisible());
  await w.evaluate(() => window.scrollTo(0, 0));
  await shot('05-condition');

  // ───────────────────────── G. Dupliquer ─────────────────────────
  await row('Vos remarques').locator('.qcard-toggle').click();
  await page.waitForTimeout(700);
  await w.locator('.qcard.open .qf-label').fill('Vos idées');
  await w.locator('.qcard.open [data-dup]').click();
  check('G. la copie porte le titre qui vient d’être tapé', await until(async () => (await labels()).includes('Vos idées (copie)')), JSON.stringify(await labels()));
  check('G. …l’original aussi, et reste ouvert', (await labels()).includes('Vos idées') && (await w.locator('.qcard.open .qf-label').inputValue()) === 'Vos idées');

  // ───────────────────────── H. Annuler ─────────────────────────
  const count = (await labels()).length;
  await w.click('#qadd');
  await blank.locator('.qf-label').waitFor();
  await page.waitForTimeout(500);
  await blank.locator('.qcard-footer .qf-cancel').click();
  await page.waitForTimeout(1000);
  check('H. « Annuler » retire la carte vierge et ne crée rien', (await blank.count()) === 0 && (await labels()).length === count, JSON.stringify(await labels()));

  // ───────────────────────── K. Supprimer ─────────────────────────
  await row(String.raw`Vos idées \(copie\)`).locator('.qcard-toggle').click();
  await page.waitForTimeout(700);
  await w.locator('.qcard.open [data-del]').click();
  const confirmDel = w.locator('#pp-dialog-modal:visible .pp-modal-primary');
  await page.waitForTimeout(500);
  if (await confirmDel.count()) await confirmDel.click();
  await page.waitForTimeout(1500);
  check('K. la question supprimée ne revient pas dans le document (Chrome : retirer une carte qui a le focus l’enregistrait à nouveau)', !(await labels()).includes('Vos idées (copie)') && (await labels()).length === count - 1, JSON.stringify(await labels()));

  // ───────────────────────── L. La liste des types, le grisé ─────────────────────────
  await row('Votre prénom').locator('.qcard-toggle').click();
  await page.waitForTimeout(700);
  await w.locator('.qcard.open .qtype-pill').click();
  await page.waitForTimeout(300);
  const types = await w.evaluate(() => {
    const bar = document.querySelector('.qadd-bar').getBoundingClientRect();
    return [...document.querySelectorAll('.qtype-popover:not(.hidden) .qtype-opt')].map((b) => { const r = b.getBoundingClientRect(); return { nom: b.innerText.trim(), vu: r.top >= 0 && r.bottom <= bar.top && b.scrollWidth <= b.clientWidth + 1, h: r.height }; });
  });
  check('L. les 19 types sont là, chacun avec son nom, tous à l’écran, 24 px au moins', types.length === 19 && types.every((t) => t.nom && t.vu && t.h >= 24), JSON.stringify(types.filter((t) => !t.vu || !t.nom || t.h < 24)));
  await page.keyboard.press('Escape');
  check('L. Échap referme la liste sans changer le type', (await w.locator('.qtype-popover:not(.hidden)').count()) === 0 && /Texte/.test(await w.locator('.qcard.open .qtype-pill').innerText()));
  await w.locator('#qlist > .qcard:not(.qcard-native) .qcard-toggle').first().click();
  await page.waitForTimeout(700);
  await w.locator('.qcard.open [data-move="up"]').click({ force: true }); // `force` : Playwright attend sinon qu'un bouton `aria-disabled` se libère
  await page.waitForTimeout(400);
  check('L. la première question ne monte pas : la flèche est grisée et le clic dit pourquoi', /déjà la première/.test(await w.locator('#pp-dialog-modal:visible').innerText().catch(() => '')));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await w.locator('.qcard.open .qcard-toggle').click();
  await page.waitForTimeout(500);

  // ───────────────────────── I. Clavier ─────────────────────────
  await row('Votre prénom').locator('.qcard-toggle').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);
  check('I. Entrée déplie la question, le bouton dit « développé » et garde le focus', await w.evaluate(() => { const b = document.activeElement; return b.classList.contains('qcard-toggle') && b.getAttribute('aria-expanded') === 'true' && b.closest('.qcard').classList.contains('open'); }));
  await page.keyboard.press('Tab');
  check('I. Tab entre dans la carte, sur son titre', await w.evaluate(() => document.activeElement.classList.contains('qf-label')), await w.evaluate(() => document.activeElement.outerHTML.slice(0, 120)));
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Space');
  await page.waitForTimeout(500);
  check('I. Espace la replie', (await w.locator('.qcard.open').count()) === 0);

  // ───────────────────────── J. Aperçu et retour ─────────────────────────
  await row('Votre métier').locator('.qcard-toggle').click();
  await page.waitForTimeout(700);
  await w.click('[data-etab="settings"]');
  await w.click('#done');
  await w.locator('#fill:visible').waitFor({ timeout: 20000 });
  await page.waitForTimeout(1500);
  const bar = await place('#fill-toolbar'), card = await place('#fill-card');
  check('J. l’aperçu : une seule rangée d’outils (le bouton du thème compris) au-dessus du formulaire', bar.h <= 34 && card.top - bar.bottom <= 8 && (await w.locator('#fill-toolbar #themeToggle').isVisible()), JSON.stringify([bar, card]));
  await shot('06-apercu');
  await w.click('#edit');
  await w.locator('#editor:visible').waitFor({ timeout: 20000 });
  await page.waitForTimeout(1500);
  check('J. « Configuration » rouvre la question qu’on réglait, à l’écran', (await w.locator('.qcard.open .qf-label').inputValue().catch(() => '')) === 'Votre métier'
    && await w.evaluate(() => { const r = document.querySelector('.qcard.open').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }));

  check('Aucune erreur de script', problems.length === 0, problems.join(' | '));
  console.log(failed ? `\n${failed} contrôle(s) en échec. Captures : ${SHOTS}` : `\nTout est vert. Captures : ${SHOTS}`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
