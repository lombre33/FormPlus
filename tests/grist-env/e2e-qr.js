#!/usr/bin/env node
// Le code QR de l'adresse publique : qrcode-generator 2.0.4 chez jsDelivr, politique de sécurité APPLIQUÉE, contre un VRAI Grist
// (consigne GFS 049 : « le code QR vient de qrcode-generator 2.0.4 au CDN avec son empreinte, poc/qrcode.js est retiré, ta politique
// de sécurité nomme l'adresse exacte »).
//
// Le parcours : « Repartir d'un formulaire existant » -> lien collé -> accord -> éditeur -> Paramètres -> bouton « QR code ».
//
// Vérifie :
//   1. à l'ouverture des Paramètres, rien n'a été demandé à jsDelivr et `window.qrcode` n'existe pas (règle 9 : au premier affichage,
//      jamais au chargement) ; aucune requête vers `poc/qrcode.js` ;
//   2. témoin de la politique : un script d'une AUTRE adresse de jsDelivr (la 1.4.4 de la suite) est REFUSÉ par la politique appliquée ;
//   3. empreinte : un fichier dont les octets ne sont pas ceux du paquet est refusé par le navigateur (SRI) : le message « n'a pas pu être
//      chargé » s'affiche, le cadre reste vide, rien d'autre ne casse ;
//   4. le clic suivant réessaie (le CDN répond bien, cette fois) : le code s'affiche, dans un canvas de 220 px ; l'adresse de la requête est
//      exactement celle de la politique et de `poc/js/qr.js` ;
//   5. **le code se lit** : décodé par jsQR (paquet `jsqr@1.4.0`), il redonne l'adresse à diffuser, caractère pour caractère ; il en est de même
//      du PNG téléchargé (« Télécharger le QR code », `formplus-qrcode.png`), noir pur sur blanc pur, bord blanc de 4 modules, en thème sombre aussi ;
//   6. une adresse avec des accents (UTF-8, ce que qrcodejs faisait) se décode aussi ;
//   7. la console ne signale AUCUNE violation de politique de sécurité du contenu (hors le témoin du point 2), aucune erreur de page.
//
// Ce que ce banc ne peut pas faire : joindre `cdn.jsdelivr.net` depuis le navigateur du banc. Le fichier est donc servi par l'essai sous son adresse
// jsDelivr, **à partir des octets du paquet npm `qrcode-generator@2.0.4`** (`npm pack`) ; GFS a calculé l'empreinte sur ces mêmes octets (consigne 049),
// et l'essai vérifie qu'ils la donnent (sha384). La politique juge l'adresse demandée avant tout réseau, et le navigateur contrôle l'empreinte :
// ce que l'essai mesure est bien la politique, l'empreinte et le code.
//
// Usage : node tests/grist-env/serveur-csp.js 8010 8484   (la politique du dépôt ; arrêter d'abord le `python3 -m http.server` du port 8010)
//         FORMPLUS_CSP=1 NODE_PATH=$(npm root -g) node tests/grist-env/e2e-qr.js [dossier_captures]
// Variables : GRIST_PORT (8484), GRIST_TEST_STATE_DIR (~/.formplus-grist-test), QR_DIST (dossier `dist/` d'un `qrcode-generator@2.0.4` dépaqueté),
// JSQR_DIST (dossier `dist/` d'un `jsqr@1.4.0` dépaqueté). Sans elles, l'essai fait un `npm pack` de chacun.
// Sort avec un code non nul au premier contrôle qui échoue.
'use strict';
const { chromium } = require('playwright');
const { execFileSync, execSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

if (!process.env.FORMPLUS_CSP) { console.error('Cet essai mesure la politique de sécurité appliquée : lancer serveur-csp.js puis FORMPLUS_CSP=1 (voir l\'en-tête).'); process.exit(2); }

const GRIST_PORT = process.env.GRIST_PORT || '8484';
const STATE_DIR = process.env.GRIST_TEST_STATE_DIR || path.join(os.homedir(), '.formplus-grist-test');
const SHOTS = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'formplus-e2e-qr-'));
const info = JSON.parse(fs.readFileSync(path.join(STATE_DIR, 'grist-test-doc.json'), 'utf8'));
const GRIST = `http://localhost:${GRIST_PORT}`;
const QR_URL = 'https://cdn.jsdelivr.net/npm/qrcode-generator@2.0.4/dist/qrcode.js';
const QR_SRI = 'sha384-e9EFD6BGC90bkW9aDV5xbbBfzwN7G8YImHao2lfLVKV/hPB0E0go+H3I64h7oHtA';
const OTHER_URL = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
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
// La vraie clé de partage du serveur, pas le linkId : voir README.md, « Écart constaté ».
const realShareKey = (linkId) => execFileSync('python3', ['-c', 'import sqlite3,sys\nc=sqlite3.connect("file:"+sys.argv[1]+"?mode=ro",uri=True)\nr=c.execute("select key from shares where link_id=?",(sys.argv[2],)).fetchone()\nprint(r[0] if r else "")', path.join(STATE_DIR, 'grist-data', 'home.sqlite3'), linkId]).toString().trim();
// Les octets d'un paquet npm : le dossier donné, sinon `npm pack` puis dépaquetage.
const npmDist = (envVar, spec) => {
  if (process.env[envVar]) return process.env[envVar];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'formplus-npm-'));
  execSync(`npm pack ${spec} --silent`, { cwd: dir, stdio: 'ignore' });
  execSync('tar xzf *.tgz', { cwd: dir, shell: '/bin/bash' });
  return path.join(dir, 'package', 'dist');
};

(async () => {
  const qrBytes = fs.readFileSync(path.join(npmDist('QR_DIST', 'qrcode-generator@2.0.4'), 'qrcode.js'));
  const jsqr = fs.readFileSync(path.join(npmDist('JSQR_DIST', 'jsqr@1.4.0'), 'jsQR.js'), 'utf8');
  check('les octets du paquet npm donnent l\'empreinte que GFS a calculée (sha384, 56 694 octets)', `sha384-${crypto.createHash('sha384').update(qrBytes).digest('base64')}` === QR_SRI && qrBytes.length === 56694, `${qrBytes.length} octets`);
  const pluginApi = await get(`${GRIST}/grist-plugin-api.js`);
  const key = realShareKey(info.shareKey);
  if (!key) throw new Error(`clé de partage réelle introuvable pour le linkId ${info.shareKey}`);
  const link = info.formUrlReponses.replace(info.shareKey, key);

  const browser = await chromium.launch();
  // Pas de `bypassCSP` : c'est la politique du dépôt qui juge, pour de bon.
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'fr-FR', permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true });
  await ctx.route('https://docs.getgrist.com/grist-plugin-api.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: `eval(${JSON.stringify(pluginApi)});` }));
  let cdnMode = 'good'; // 'good' : les octets du paquet ; 'tampered' : un octet de plus (l'empreinte ne tient plus)
  const asked = [];
  await ctx.route(/^https:\/\/cdn\.jsdelivr\.net\//, (route) => {
    const url = route.request().url();
    asked.push(url);
    if (url !== QR_URL) return route.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'window.__autre_script_charge = true;' });
    const body = cdnMode === 'good' ? qrBytes : Buffer.concat([qrBytes, Buffer.from('\n// octet de trop\n')]);
    return route.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body });
  });
  const localAsked = [];
  ctx.on('request', (r) => { if (/qrcode/.test(r.url()) && !/jsdelivr/.test(r.url())) localAsked.push(r.url()); });
  const consoleLines = [];
  const pageErrors = [];
  ctx.on('page', (p) => {
    p.on('console', (m) => consoleLines.push(`${m.type()}: ${m.text()}`));
    p.on('pageerror', (e) => pageErrors.push(e.message));
  });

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
  await page.waitForTimeout(2000);
  const shot = (name) => w.locator('body').screenshot({ path: path.join(SHOTS, `${name}.png`) });

  // Le formulaire existant, publié, avec son lien : on arrive aux Paramètres.
  await w.click('[data-startgo="existing"]');
  await w.locator('#formPicker option').nth(1).waitFor({ state: 'attached', timeout: 15000 });
  await w.selectOption('#formPicker', String(info.sectionReponses));
  await page.evaluate((l) => navigator.clipboard.writeText(l), link);
  await w.click('#paste');
  await page.waitForTimeout(500);
  if (!(await w.locator('#link').inputValue())) { await page.keyboard.press('Control+V'); await w.click('#generate'); }
  const modal = w.locator('#pp-dialog-modal:visible');
  for (let i = 0; i < 60 && !(await w.locator('#editor:visible').count()); i++) {
    if (await modal.count()) await modal.locator('.pp-modal-primary').first().click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  await w.locator('#editor:visible').waitFor({ timeout: 20000 });
  await w.click('[data-etab="settings"]');
  await w.locator('#public-url').waitFor({ state: 'visible', timeout: 10000 });
  const publicUrl = (await w.locator('#public-url').innerText()).trim();
  check('l\'adresse à diffuser est affichée', /#form=/.test(publicUrl), publicUrl);

  // ─── 1. Rien avant le premier affichage ───
  check('1. à l\'ouverture des Paramètres, jsDelivr n\'a rien reçu', asked.length === 0, asked.join(' '));
  check('1. window.qrcode n\'existe pas encore, et aucun script qrcode n\'est dans la page', await w.evaluate(() => typeof window.qrcode === 'undefined' && !document.querySelector('script[src*="qrcode"]')));
  check('1. aucune requête vers un qrcode.js du site (poc/qrcode.js est retiré)', localAsked.length === 0, localAsked.join(' '));
  check('1. le panneau du code QR est fermé', await w.locator('#qrPanel').evaluate((e) => e.classList.contains('hidden')));

  // ─── 2. Témoin : la politique refuse une autre adresse de jsDelivr ───
  const csp = await w.evaluate(() => (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || '');
  check('2. la politique de widget.html nomme l\'adresse exacte du code QR, jamais jsDelivr entier', csp.replace(/;/g, ' ').split(/\s+/).includes(QR_URL) && !/https:\/\/cdn\.jsdelivr\.net[\s;]/.test(csp + ' '), csp);
  const other = await w.evaluate((src) => new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve('chargé');
    s.onerror = () => { s.remove(); resolve('refusé'); }; // le témoin ne reste pas dans la page
    document.head.appendChild(s);
    setTimeout(() => resolve('sans réponse'), 4000);
  }), OTHER_URL);
  check('2. témoin : un script d\'une autre adresse de jsDelivr (qrcode-generator 1.4.4) est REFUSÉ par la politique appliquée', other === 'refusé' && !(await w.evaluate(() => window.__autre_script_charge)) && !asked.includes(OTHER_URL), `${other} ${asked.join(' ')}`);
  const witnessViolations = consoleLines.filter((l) => /Content Security Policy|Refused to load/i.test(l)).length;
  check('2. …et la console l\'a bien signalé (le témoin mesure quelque chose)', witnessViolations >= 1, consoleLines.join(' | ').slice(0, 300));
  consoleLines.length = 0;

  // ─── 3. Empreinte : des octets qui ne sont pas ceux du paquet ───
  cdnMode = 'tampered';
  await w.click('#qrToggle');
  await w.locator('#qrMsg:visible').waitFor({ timeout: 10000 });
  const failText = await w.locator('#qrMsg').innerText();
  check('3. des octets modifiés sont refusés par le navigateur (SRI) : window.qrcode n\'existe toujours pas', await w.evaluate(() => typeof window.qrcode === 'undefined'));
  check('3. le message « n\'a pas pu être chargé » s\'affiche, en mots', /n’a pas pu être chargé/.test(failText) && /réessayer/.test(failText), failText);
  check('3. « Télécharger le QR code » n\'est pas proposé tant qu\'il n\'y a pas de code', !(await w.locator('#qrDownload').isVisible()));
  check('3. le cadre blanc reste vide et caché, le script raté n\'est pas resté dans la page', await w.evaluate(() => { const c = document.getElementById('qrCanvas'); return c.childElementCount === 0 && getComputedStyle(c).display === 'none' && !document.querySelector('script[src*="qrcode-generator"]'); }));
  check('3. la console dit la raison (empreinte), pas une exception de page', consoleLines.some((l) => /integrity/i.test(l)) && !pageErrors.length, consoleLines.join(' | ').slice(0, 300));
  await shot('1-echec-empreinte');
  consoleLines.length = 0;

  // ─── 4. Le clic suivant réessaie ───
  await w.click('#qrToggle'); // referme
  check('4. un clic referme le panneau', await w.locator('#qrPanel').evaluate((e) => e.classList.contains('hidden')));
  cdnMode = 'good';
  const askedBefore = asked.filter((u) => u === QR_URL).length;
  await w.click('#qrToggle');
  await w.locator('#qrCanvas canvas').waitFor({ timeout: 15000 });
  check('4. le réessai fait une nouvelle requête, à l\'adresse exacte de la politique', asked.filter((u) => u === QR_URL).length === askedBefore + 1);
  check('4. le message d\'échec a disparu', await w.locator('#qrMsg').evaluate((e) => e.classList.contains('hidden')));
  const lib = await w.evaluate(() => ({ type: typeof window.qrcode, scripts: [...document.querySelectorAll('script[src*="qrcode-generator"]')].map((s) => [s.src, s.integrity, s.crossOrigin]) }));
  check('4. window.qrcode est une fonction ; le script posé porte l\'adresse, l\'empreinte et crossorigin', lib.type === 'function' && JSON.stringify(lib.scripts) === JSON.stringify([[QR_URL, QR_SRI, 'anonymous']]), JSON.stringify(lib));
  const size = await w.locator('#qrCanvas canvas').evaluate((c) => [c.width, c.height, c.getAttribute('aria-label'), Math.round(c.getBoundingClientRect().width)]);
  check('4. un canvas de 220 × 220, nommé « QR code »', size[0] === 220 && size[1] === 220 && size[2] === 'QR code' && size[3] === 220, JSON.stringify(size));
  check('4. « Télécharger le QR code » est proposé', await w.locator('#qrDownload').isVisible());
  await shot('2-code-qr');

  // ─── 5. Le code se lit ───
  // jsQR dans une page à part (aucune politique ici) : il reçoit les pixels du canvas, ou du PNG téléchargé.
  const reader = await ctx.newPage();
  await reader.goto('about:blank');
  await reader.addScriptTag({ content: jsqr });
  const decode = (dataUrl) => reader.evaluate((url) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height);
      const r = window.jsQR(d.data, d.width, d.height);
      // Les pixels : seulement noir pur et blanc pur ; le coin est blanc
      const colours = new Set(); for (let i = 0; i < d.data.length; i += 4) colours.add(`${d.data[i]},${d.data[i + 1]},${d.data[i + 2]},${d.data[i + 3]}`);
      resolve({ text: r ? r.data : null, width: img.width, height: img.height, colours: [...colours].sort(), corner: [...d.data.slice(0, 4)] });
    };
    img.src = url;
  }), dataUrl);
  const canvasUrl = await w.locator('#qrCanvas canvas').evaluate((c) => c.toDataURL('image/png'));
  const fromCanvas = await decode(canvasUrl);
  check('5. le code affiché SE LIT : jsQR redonne l\'adresse à diffuser, caractère pour caractère', fromCanvas.text === publicUrl, `lu : ${fromCanvas.text} / attendu : ${publicUrl}`);
  check('5. noir pur et blanc pur, rien d\'autre ; le coin est blanc, opaque', JSON.stringify(fromCanvas.colours) === JSON.stringify(['0,0,0,255', '255,255,255,255']) && fromCanvas.corner.join() === '255,255,255,255', JSON.stringify(fromCanvas.colours));
  const [download] = await Promise.all([page.waitForEvent('download'), w.click('#qrDownload')]);
  check('5. « Télécharger le QR code » : le fichier s\'appelle formplus-qrcode.png', download.suggestedFilename() === 'formplus-qrcode.png', download.suggestedFilename());
  const pngPath = path.join(SHOTS, 'formplus-qrcode.png');
  await download.saveAs(pngPath);
  const png = fs.readFileSync(pngPath);
  check('5. …c\'est un vrai PNG', png.slice(0, 8).toString('hex') === '89504e470d0a1a0a', png.slice(0, 8).toString('hex'));
  const fromPng = await decode(`data:image/png;base64,${png.toString('base64')}`);
  check('5. …et il se lit aussi, même adresse', fromPng.text === publicUrl && fromPng.width === 220 && fromPng.height === 220, `${fromPng.text} ${fromPng.width}x${fromPng.height}`);
  // Thème sombre : l'ambiance ne touche pas le code (noir sur blanc quoi qu'il arrive)
  await w.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark'); });
  await w.click('#qrToggle'); await w.click('#qrToggle'); // referme puis rouvre : le code est redessiné
  await w.locator('#qrCanvas canvas').waitFor({ timeout: 10000 });
  const dark = await decode(await w.locator('#qrCanvas canvas').evaluate((c) => c.toDataURL('image/png')));
  check('5. en thème sombre le code est le même et se lit', dark.text === publicUrl && JSON.stringify(dark.colours) === JSON.stringify(['0,0,0,255', '255,255,255,255']), JSON.stringify(dark.colours));
  await shot('3-code-qr-sombre');
  await w.evaluate(() => { document.documentElement.removeAttribute('data-theme'); });

  // ─── 6. Une adresse avec des accents, en UTF-8 ───
  const accents = 'https://exemple.test/été/formulaire?nom=Élodie#form=àéîõü';
  const utf8 = await w.evaluate(async (text) => {
    const { drawQr } = await import('./js/qr.js');
    return drawQr(window.qrcode, text).toDataURL('image/png');
  }, accents);
  const accented = await decode(utf8);
  check('6. une adresse avec des accents se lit aussi, accents compris (UTF-8, comme qrcodejs)', accented.text === accents, `lu : ${accented.text}`);

  // ─── 7. Aucune violation, aucune erreur ───
  const violations = consoleLines.filter((l) => /Content Security Policy|Refused to (load|execute|connect)/i.test(l));
  check('7. aucune violation de la politique de sécurité depuis le témoin (appliquée pour de bon)', violations.length === 0, violations.join(' | '));
  const errors = consoleLines.filter((l) => /^error:/.test(l) && !/integrity/i.test(l));
  check('7. aucune autre erreur dans la console', errors.length === 0, errors.join(' | '));
  check('7. aucune erreur de page', pageErrors.length === 0, pageErrors.join(' | '));

  await browser.close();
  console.log(failed ? `\n${failed} contrôle(s) en échec` : '\nTous les contrôles sont verts');
  console.log(`Captures et PNG téléchargé : ${SHOTS}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
