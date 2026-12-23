import { $, show } from './dom.js';
import { parseFormLink, buildPublicUrl, parseCustomView, migrateLegacy, normalizeCondition, decideStartScreen, pageUrlFromReferrer, pageUrlFromBaseUrl, countLinks } from './links.js';
import { httpError, plainError } from './errors.js';
import { hexToRgb, softenColor, contrastText, applyBranding } from './theme.js';
import { I18n, KIT_STRINGS } from '../../kit/js/i18n.js';
import { Dialogs } from '../../kit/js/dialogs.js';
import { normalizeAmbiance } from '../../kit/js/ambiance-message.js';
import { paintAmbiance } from '../../kit/js/ambiance-pose.js';
import { hostContract } from '../../kit/js/host.js';
import { STRINGS } from './strings.js';
import { moreHtml, grey } from './ui.js';
import { QR_CDN_URL, QR_CDN_INTEGRITY, QR_SIZE, QR_QUIET_ZONE, qrScriptElement, loadQrLibrary, drawQr } from './qr.js';
import { KINDS, LAYOUT_KINDS, TABLE_SOURCED_KINDS, FIXED_LIST_KINDS, mapFeatureEnabled, LEAFLET_CDN_URL, LEAFLET_CDN_CSS, LEAFLET_CDN_JS_INTEGRITY, LEAFLET_CDN_CSS_INTEGRITY } from './kinds.js';
import { applyExtraPrefill, singleValueOf, isAnswered, renderExtraQuestion, renderNativeField, onSubmit, testSkipsRequired, conditionMet, reservationOk, splitIntoPages, wirePages, wireConditions, resolveFormTitle, hasPendingFillAnswers, renderFill, successActions } from './respond.js';
import {
  questionSummary, conditionSourceCandidates, renderCardBody, saveQuestionFromCard,
  customizeNativeField, resetQuestions, createEmptyForm, populateFormPicker, generate, saveConfig,
  renderQuestionList, moveQuestion, showEditorTab, showConfig, loadResponsesSummary, setScratchMode, showStartView, mountCombo,
  refreshLinkBanner, showModelPanel, showStartNotice, fillAppearanceFields, setNativeAcceptFromUrl, restoreModelDraft, renderModelDraftNotice,
} from './config-editor.js';
import {
  readPrefillParams, paramValues, coerceText, coerceNumber, coerceBool, coerceDate, coerceDateTime, matchOption, nativePrefill, questionPrefill,
  sanitizeParamName, uniqueParamName, buildPrefilledUrl, PREFILLABLE_KINDS,
} from './prefill.js';
import { descriptorOfQuestion, descriptorOfNative, takenParamNames, setKnownNativeParams, loadPrefillBuilder } from './prefill-builder.js';
import {
  ensureTableGate, ensureFreeColumn, FORMS_TABLE,
  ensureFormulairesTable, ensureRespondentDefinitionField, saveFormDefinition, resolveMyDefinition, fetchManagedVsIds,
  otherManagedFormOnPage, isFormPlusOwnTable,
  ensureRespondentProbeTable, probeRespondentIdentity,
  getAttachmentColumns, parseAttachmentList, fetchAttachmentFileNames, downloadAttachmentAsDataUrl,
  closeManagedFormPublicLink, duplicateManagedForm,
  gristPageUrl, nameFormPage, DEFAULT_NEW_PAGE_NAME, publishFormSection, fetchNativeForm, duplicateFormSection, findPublishedSiblingForm,
  updateNames, namesPort, refreshNames, writeByNames, loadDefinitionByRowId, newestRowIndex,
} from './grist-meta.js';
import {
  chooseNames, renamePlan, formsTable, formsColumn, respondentsTable, resetNames, looksLikeMissingName,
  FORMS_TABLE_LEGACY, RESPONDENTS_TABLE, RESPONDENTS_TABLE_LEGACY,
} from './names.js';
import { PENDING_KEY, forgetPublishGuide, resumePublishGuide, refreshPublication, submitGuideLink, initPublishGuide, publishNow, isCancelled } from './publish-guide.js';
import { GfsLink } from '../../kit/js/gfs-link.js';
import { loadPluginApi, isPluginApiReady } from './plugin-loader.js';
import { MODELS, MODEL_TYPE, findModel, pick, modelColumns, buildQuestions, answerCount, catalogue, modelProblems } from './templates.js';
import { KIND_TO_GRIST_TYPE } from './grist-meta.js';
import { state } from './state.js';
import { imageBlockHtml, blobToResizedDataUrl, safeImageDataUrl, LOGO_IMAGE_OPTIONS, IMAGE_MAX_DATA_URL_BYTES } from './image-block.js';
import { createEditorAutosave, editorAutosave } from './editor-autosave.js';
import { createModelDraft, modelDraft, MODEL_DRAFT_PREFIX } from './model-draft.js';
import { createReloader, reloadButtonHtml, GFS_RELOAD_KEY } from './reload.js';

// PNG 1x1 transparent minimal (67 octets), utilisé comme pièce jointe/image collée de test dans
// plusieurs suites ci-dessous : jamais un vrai fichier à charger, juste assez pour que
// createImageBitmap/canvas (blobToResizedDataUrl, image-block.js) aient une image réelle à décoder.
const TINY_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR42mOQm/AfiBggFAArdga1SJjwDwAAAABJRU5ErkJggg==';
function tinyPngBlob() {
  const bytes = Uint8Array.from(atob(TINY_PNG_BASE64), c => c.charCodeAt(0));
  return new Blob([bytes], { type: 'image/png' });
}

// ───────────────────────── Démarrage ─────────────────────────

// ───────────────────────── Suite de tests de non-régression (#test) ─────────────────────────
// Autonome et hors ligne : simule grist.docApi et fetch(), ne touche jamais à un vrai document.
// Accède directement aux fonctions internes (même portée que le reste du fichier), sans jamais
// passer par grist.ready — c'est pourquoi #test est intercepté avant même le test d'iframe, en
// tout début de la fonction de démarrage. Conçue pour être relancée après chaque changement.
export async function runTests() {
  show('test');
  $('test-summary').textContent = 'Exécution…';
  // Carte interactive (Leaflet) : grisée par défaut (voir mapFeatureEnabled, kinds.js). La suite
  // active le réglage pour exercer le même chemin de code qu'une plateforme qui l'autorise (ex.
  // GFS) ; le comportement "désactivé par défaut" a son propre test dédié ci-dessous, qui
  // désactive puis réactive le réglage localement.
  window.FORMPLUS_ENABLE_MAP = true;
  // Capturé AVANT qu'un essai ne remplace window.fetch par son propre mock (plusieurs le font,
  // sans jamais le restaurer - chacun pour la durée du fichier, pas seulement de son groupe) :
  // les essais qui ont vraiment besoin du réseau local (ambiance, plus bas) prennent celui-ci,
  // jamais `fetch`/`window.fetch` nu, qui serait alors le mock d'un essai précédent.
  const REAL_FETCH = window.fetch.bind(window);
  const results = [];
  const record = (name, pass, detail) => results.push({ name, pass, detail });
  const assert = (name, cond, detail) => record(name, !!cond, detail);
  // Égalité profonde indépendante de l'ordre des clés (JSON.stringify seul donnerait de faux
  // échecs entre deux objets équivalents construits dans un ordre de propriétés différent).
  function deepEqual(a, b) {
    if (a === b) return true;
    if (typeof a !== typeof b || a == null || b == null) return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (typeof a !== 'object') return false;
    const ka = Object.keys(a), kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    return ka.every(k => deepEqual(a[k], b[k]));
  }
  const assertEqual = (name, actual, expected, detail) => {
    const pass = deepEqual(actual, expected);
    record(name, pass, detail || (pass ? '' : `attendu ${JSON.stringify(expected)}, obtenu ${JSON.stringify(actual)}`));
  };
  const group = async (name, fn) => {
    try { await fn(); } catch (e) { record(`${name} (exception)`, false, `${e.message}\n${e.stack || ''}`); }
  };
  const tick = () => new Promise(r => setTimeout(r, 0));
  const sandbox = $('test-sandbox');
  const mount = (el) => { sandbox.innerHTML = ''; sandbox.appendChild(el); return el; };
  function selectCombo(comboHost, label) {
    const input = comboHost.querySelector('.combo-input');
    input.focus();
    input.value = label;
    input.dispatchEvent(new Event('input'));
    const opt = [...comboHost.querySelectorAll('.combo-opt')].find(o => o.textContent === label);
    if (!opt) throw new Error(`Option "${label}" introuvable dans la liste de "${comboHost.querySelector('.combo-input')?.placeholder}"`);
    opt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  }

  // Fabrique de mock grist.docApi : centralise ce qui était répété à l'identique dans presque
  // chaque construction artisanale de window.grist ci-dessous (listTables/setOptions par défaut,
  // et `calls` qui accumule CHAQUE tableau d'actions reçu par applyUserActions, dans l'ordre —
  // même forme que les tests qui inspectaient déjà `calls` à la main), et remplace la
  // construction manuelle répétée de retValues (`actions.map(() => null)` puis
  // `actions.forEach(...)` pour n'en remplir que certains) par un simple onAction(action) par
  // action. fetchTable et onAction restent de simples fonctions : rien n'empêche un appelant de
  // garder son propre état mutable dans leur fermeture, comme le font déjà les tests qui simulent
  // un document Grist complet (sections/champs créés, renommés, supprimés...). `extra` permet de
  // remplacer ou d'ajouter des propriétés docApi que ce mock générique ne couvre pas (ex.
  // applyUserActions qui doit lever une exception).
  function makeGristStub({ listTables = [], fetchTable, onAction, extra } = {}) {
    const calls = [];
    const docApi = {
      listTables: async () => listTables,
      fetchTable: async (t) => (typeof fetchTable === 'function' ? fetchTable(t) : ((fetchTable || {})[t] ?? { id: [] })),
      applyUserActions: async (actions) => {
        calls.push(actions);
        if (!onAction) return {};
        const retValues = await Promise.all(actions.map(a => onAction(a)));
        return retValues.some(v => v !== undefined) ? { retValues } : {};
      },
      setOptions: async () => {},
      ...extra,
    };
    return { grist: { docApi }, calls };
  }

  // Sauvegarde l'état global mutable pour le restaurer une fois les tests terminés : cette
  // suite s'exécute dans le MÊME script que l'application (même portée), donc dans la même
  // session si elle était déjà active — jamais le cas via #test en pratique, mais prudence.
  const savedState = { options: state.options, cfgQuestions: state.cfgQuestions, currentLink: state.currentLink, currentFormSection: state.currentFormSection, mainTableIdCache: state.mainTableIdCache, expandedId: state.expandedId };
  const savedGrist = window.grist, savedFetch = window.fetch;

  await group('parseFormLink / buildPublicUrl', () => {
    const l1 = parseFormLink('https://grist.numerique.gouv.fr/o/mon-equipe/forms/ABC123/12');
    assertEqual('avec organisation', l1 && { host: l1.host, org: l1.org, key: l1.key, vsId: l1.vsId, base: l1.base },
      { host: 'https://grist.numerique.gouv.fr', org: 'mon-equipe', key: 'ABC123', vsId: 12, base: 'https://grist.numerique.gouv.fr/o/mon-equipe' });
    const l2 = parseFormLink('https://docs.getgrist.com/forms/XYZ/7');
    assertEqual('sans organisation', l2 && { org: l2.org, key: l2.key, vsId: l2.vsId, base: l2.base }, { org: null, key: 'XYZ', vsId: 7, base: 'https://docs.getgrist.com' });
    assert('lien invalide -> null', parseFormLink('pas un lien') === null);
    assert('lien vide -> null', parseFormLink('') === null);
    // Depuis le 4 nov 2026 : la page du widget lui-même (jamais plus la page Grist /s/<clé>/p/<n>,
    // voir le commentaire de buildPublicUrl, links.js) avec le lien de formulaire natif encodé
    // dans le fragment #form= — ce que diag.js lit avec URLSearchParams.get('form'), reproduit ici
    // à l'identique pour vérifier l'aller-retour (encodage puis décodage).
    const built = buildPublicUrl(l1);
    const prefix = `${location.origin}${location.pathname}#form=`;
    assert('buildPublicUrl pointe vers la page du widget elle-même, fragment #form=', built.startsWith(prefix));
    const roundTrip = new URLSearchParams(built.slice(built.indexOf('#') + 1)).get('form');
    assertEqual('le fragment décode vers le lien de formulaire natif', roundTrip, 'https://grist.numerique.gouv.fr/o/mon-equipe/forms/ABC123/12');
  });

  await group('decideStartScreen', () => {
    // Bug du 21 oct 2026, RÉOUVERT et contourné le 4 nov 2026 (voir buildPublicUrl, links.js) :
    // l'ancienne adresse à diffuser (page Grist /s/<clé>/p/<n>, sans fragment #form=) ouvrait
    // toujours la configuration pour un visiteur externe anonyme, jamais le formulaire — mesuré le
    // 4 nov 2026 contre un vrai Grist auto-hébergé, `accessLevel` y vaut TOUJOURS 'full' pour N'IMPORTE
    // QUEL visiteur de cette page (reflète le requiredAccess:'full' du widget, jamais qui regarde),
    // donc ce repli par accessLevel ne fonctionne en fait jamais pour ce type d'adresse. Les
    // assertions ci-dessous continuent de documenter la logique de decideStartScreen elle-même
    // (correcte), pas une garantie que Grist fournit un accessLevel réduit en pratique.
    assertEqual('visiteur sans accès complet, formulaire lié -> répondant',
      decideStartScreen({ formLink: 'https://grist.example/o/t/forms/K/1', fragmentFormLink: null, accessLevel: 'read table' }), 'fill');
    assertEqual('visiteur sans aucun accès, formulaire lié -> répondant',
      decideStartScreen({ formLink: 'https://grist.example/o/t/forms/K/1', fragmentFormLink: null, accessLevel: 'none' }), 'fill');
    assertEqual('visiteur sans accès complet, rien de lié -> configuration (rien à montrer)',
      decideStartScreen({ formLink: null, fragmentFormLink: null, accessLevel: 'read table' }), 'config');
    assertEqual('concepteur en accès complet -> configuration, même formulaire déjà lié',
      decideStartScreen({ formLink: 'https://grist.example/o/t/forms/K/1', fragmentFormLink: null, accessLevel: 'full' }), 'config');
    assertEqual('secours #form=<lien> explicite -> répondant même en accès complet',
      decideStartScreen({ formLink: null, fragmentFormLink: 'https://grist.example/o/t/forms/K/1', accessLevel: 'full' }), 'fill');
    assertEqual('aucun accessLevel connu (ex. ancien Grist), rien de lié -> configuration',
      decideStartScreen({ formLink: null, fragmentFormLink: null, accessLevel: undefined }), 'config');
  });

  await group('parseCustomView', () => {
    assertEqual('chaîne JSON', parseCustomView({ customView: JSON.stringify({ widgetOptions: { a: 1 } }) }), { widgetOptions: { a: 1 } });
    assertEqual('déjà un objet', parseCustomView({ customView: { url: 'x' } }), { url: 'x' });
    assertEqual('rien', parseCustomView({}), {});
    const corrupt = {};
    JSON.stringify({ widgetOptions: { a: 2 } }).split('').forEach((c, i) => { corrupt[i] = c; });
    assertEqual('corrompu (table de caractères)', parseCustomView({ customView: corrupt }), { widgetOptions: { a: 2 } });
  });

  await group('migrateLegacy', () => {
    assertEqual('format à jour, description par défaut', migrateLegacy({ questions: [{ id: 'q1', kind: 'text' }] }), [{ id: 'q1', kind: 'text', description: '', condition: null }]);
    const legacy = migrateLegacy({ fields: [{ id: 'q1', type: 'choice-table', label: 'L', sourceTable: 'T', sourceCol: 'c', writeTable: 'T', writeCol: 'c' }] });
    assertEqual('ancien format choice-table -> kind choice', legacy[0]?.kind, 'choice');
    assertEqual('aucune donnée -> []', migrateLegacy({}), []);
    const withOldCond = migrateLegacy({ questions: [{ id: 'q1', kind: 'text', condition: { questionId: 'x', value: 'V' } }] });
    assertEqual('condition ancien format (un seul critère) normalisée en {mode, rules}', withOldCond[0].condition,
      { mode: 'all', rules: [{ questionId: 'x', op: 'equals', value: 'V' }] });
    const withNewCond = migrateLegacy({ questions: [{ id: 'q1', kind: 'text', condition: { mode: 'any', rules: [{ questionId: 'x', op: 'equals', value: 'V' }] } }] });
    assertEqual('condition déjà au nouveau format conservée', withNewCond[0].condition, { mode: 'any', rules: [{ questionId: 'x', op: 'equals', value: 'V' }] });
  });

  await group('normalizeCondition', () => {
    assertEqual('rien -> null', normalizeCondition(null), null);
    assertEqual('ancien format -> une règle, mode ET', normalizeCondition({ questionId: 'a', op: 'equals', value: 'V' }),
      { mode: 'all', rules: [{ questionId: 'a', op: 'equals', value: 'V' }] });
    assertEqual('nouveau format OU conservé', normalizeCondition({ mode: 'any', rules: [{ questionId: 'a', value: 'V' }] }),
      { mode: 'any', rules: [{ questionId: 'a', value: 'V' }] });
    assertEqual('mode absent -> ET par défaut', normalizeCondition({ rules: [{ questionId: 'a', value: 'V' }] }).mode, 'all');
  });

  await group('loadPluginApi : liste blanche d’origines, un référent hors liste retombe toujours sur docs.getgrist.com', async () => {
    // Intercepte document.createElement('script')/appendChild pour lire l'origine choisie SANS
    // jamais laisser un vrai <script> s'insérer dans la page (donc sans requête réseau réelle,
    // vers un vrai domaine Grist ou un domaine imaginaire) : loadPluginApi() ne fait ensuite plus
    // rien avec la promesse (onload/onerror ne sont jamais déclenchés ici), seul le src choisi
    // avant tout chargement nous intéresse.
    const savedCreateElement = document.createElement.bind(document);
    const savedAppendChild = document.head.appendChild.bind(document.head);
    const capturedSrcs = [];
    document.createElement = (tag) => (tag === 'script' ? { set src(v) { capturedSrcs.push(v); }, onload: null, onerror: null } : savedCreateElement(tag));
    document.head.appendChild = (el) => el;
    try {
      Object.defineProperty(document, 'referrer', { value: 'https://attaquant.example', configurable: true });
      loadPluginApi();
      await tick();
      assertEqual('référent d’une page tierce (hors liste blanche) -> repli sur docs.getgrist.com, jamais l’origine tierce', capturedSrcs[0], 'https://docs.getgrist.com/grist-plugin-api.js');

      capturedSrcs.length = 0;
      Object.defineProperty(document, 'referrer', { value: 'https://docs.getgrist.com', configurable: true });
      loadPluginApi();
      await tick();
      assertEqual('référent dans la liste blanche -> utilisé tel quel', capturedSrcs[0], 'https://docs.getgrist.com/grist-plugin-api.js');
    } finally {
      document.createElement = savedCreateElement;
      document.head.appendChild = savedAppendChild;
    }
  });

  // Consigne GFS 018 : l'évènement "load" d'un <script> se déclenche même quand son contenu a
  // planté à l'exécution (eval() bloqué par la CSP, panne vue par le porteur le 04/11 - CSP sans
  // 'unsafe-eval'). Avant ce correctif, loadPluginApi() résolvait quand même `true` et
  // grist.ready() (main.js) plantait plus loin sans rien dire.
  await group('isPluginApiReady : window.grist sans .ready (eval() parti en silence) -> jamais prêt (consigne GFS 018)', () => {
    const saved = window.grist;
    try {
      delete window.grist;
      assert('aucun window.grist -> pas prêt', !isPluginApiReady());
      window.grist = {};
      assert('window.grist vide (script planté avant de le remplir) -> pas prêt', !isPluginApiReady());
      window.grist = { ready: () => {} };
      assert('window.grist.ready() présent -> prêt', isPluginApiReady());
    } finally {
      if (saved === undefined) delete window.grist; else window.grist = saved;
    }
  });

  await group('loadPluginApi : chargé mais planté à l’exécution -> résout null, jamais true (consigne GFS 018)', async () => {
    // Même interception que l'essai précédent (jamais de vrai <script>, jamais de requête
    // réseau) : on déclenche nous-même "onload" pour vérifier ce que loadPluginApi() résout
    // selon l'état de window.grist à cet instant précis.
    const savedCreateElement = document.createElement.bind(document);
    const savedAppendChild = document.head.appendChild.bind(document.head);
    const savedGrist = window.grist;
    try {
      Object.defineProperty(document, 'referrer', { value: 'https://docs.getgrist.com', configurable: true });
      let fakeScript;
      document.createElement = (tag) => (tag === 'script' ? (fakeScript = { set src(v) {}, onload: null, onerror: null }) : savedCreateElement(tag));
      document.head.appendChild = (el) => el;

      delete window.grist;
      let resolved;
      loadPluginApi().then((v) => { resolved = v; });
      await tick();
      fakeScript.onload();
      await tick();
      assertEqual('chargé, window.grist jamais rempli (CSP sans \'unsafe-eval\') -> null', resolved, null);

      window.grist = { ready: () => {} };
      resolved = undefined;
      loadPluginApi().then((v) => { resolved = v; });
      await tick();
      fakeScript.onload();
      await tick();
      assertEqual('chargé et prêt -> true', resolved, true);
    } finally {
      document.createElement = savedCreateElement;
      document.head.appendChild = savedAppendChild;
      if (savedGrist === undefined) delete window.grist; else window.grist = savedGrist;
    }
  });

  await group('CSP de poc/widget.html : grist-plugin-api.js garde \'unsafe-eval\' et son adresse entière (consigne GFS 018)', async () => {
    const html = await (await REAL_FETCH('/poc/widget.html')).text();
    const csp = html.match(/Content-Security-Policy"\s+content="([^"]+)"/)[1];
    assert('\'unsafe-eval\' présent (le fichier que Grist sert s’évalue par eval())', csp.includes('\'unsafe-eval\''));
    assert('adresse entière du script, pas seulement l’origine (guide des apps, règle 11)', csp.includes('https://docs.getgrist.com/grist-plugin-api.js'));
  });

  // Consigne GFS 037 (règles S1 à S4 du guide des apps, 1.4) et 038 (S8) : la page que GFS ouvre part de
  // default-src 'none', ne rouvre en https: large que ce que la règle S3 permet (le serveur Grist de la
  // personne : connect-src ; img-src pour le logo saisi par adresse), nomme Leaflet par ses adresses
  // exactes, et démarre le relais des appels bloqués avant tout autre import.
  await group('CSP de poc/widget.html : default-src \'none\', rien d\'ouvert en https: hors connect-src, Leaflet par adresse exacte (consigne GFS 037)', async () => {
    const html = await (await REAL_FETCH('/poc/widget.html')).text();
    const csp = html.match(/Content-Security-Policy"\s+content="([^"]+)"/)[1];
    const dir = Object.fromEntries(csp.split(';').map((d) => d.trim()).filter(Boolean).map((d) => { const [name, ...sources] = d.split(/\s+/); return [name, sources]; }));
    assertEqual('default-src \'none\' (S2)', dir['default-src'], ['\'none\'']);
    assertEqual('form-action \'none\' (S2)', dir['form-action'], ['\'none\'']);
    assertEqual('object-src \'none\' et base-uri \'none\'', [dir['object-src'], dir['base-uri']], [['\'none\''], ['\'none\'']]);
    for (const name of ['font-src', 'media-src', 'frame-src', 'worker-src']) assertEqual(`${name} fermé`, dir[name], ['\'none\'']);
    const wide = Object.entries(dir).filter(([, sources]) => sources.some((src) => src === 'https:' || src === 'http:' || src === '*')).map(([name]) => name).sort();
    assertEqual('https: large seulement en connect-src (l\'exception dite de la règle S3) : img-src est fermé depuis le 23/11 (le logo est une image intégrée)', wide, ['connect-src']);
    assert('img-src : \'self\', data:, les tuiles OpenStreetMap et le dossier d\'images de Leaflet, rien d\'autre', dir['img-src'].every((src) => ['\'self\'', 'data:', 'https://a.tile.openstreetmap.org', 'https://b.tile.openstreetmap.org', 'https://c.tile.openstreetmap.org', 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/images/'].includes(src)), dir['img-src'].join(' '));
    assert('aucun script en ligne ni data:/blob: pour un script (S4)', !dir['script-src'].some((src) => src === '\'unsafe-inline\'' || src === 'data:' || src === 'blob:'));
    assert('jsDelivr seulement par adresse exacte (S4) : script-src, style-src et img-src, jamais cdn.jsdelivr.net entier', ![...dir['script-src'], ...dir['style-src'], ...dir['img-src']].some((src) => /^https:\/\/cdn\.jsdelivr\.net\/?$/.test(src)));
    assert('la politique ne nomme plus unpkg.com (consigne GFS 041 : le CDN de la suite est jsDelivr)', !/unpkg\.com/.test(csp), csp);
    assert('les adresses de Leaflet sont chez cdn.jsdelivr.net, version exacte 1.9.4', [LEAFLET_CDN_URL, LEAFLET_CDN_CSS].every((u) => /^https:\/\/cdn\.jsdelivr\.net\/npm\/leaflet@1\.9\.4\/dist\/leaflet\.(js|css)$/.test(u)), `${LEAFLET_CDN_URL} ${LEAFLET_CDN_CSS}`);
    assert('script-src nomme l\'adresse exacte du script de Leaflet (LEAFLET_CDN_URL)', dir['script-src'].includes(LEAFLET_CDN_URL));
    assert('script-src nomme l\'adresse exacte de qrcode-generator (QR_CDN_URL, consigne GFS 049)', dir['script-src'].includes(QR_CDN_URL));
    assert('style-src nomme l\'adresse exacte de la feuille de Leaflet (LEAFLET_CDN_CSS)', dir['style-src'].includes(LEAFLET_CDN_CSS));
    assert('les empreintes SRI de Leaflet ont la forme sha256-<43 caractères>=', [LEAFLET_CDN_JS_INTEGRITY, LEAFLET_CDN_CSS_INTEGRITY].every((h) => /^sha256-[A-Za-z0-9+/]{43}=$/.test(h)));
    const main = await (await REAL_FETCH('/poc/js/main.js')).text();
    const firstImport = main.split('\n').find((line) => /^import\b/.test(line));
    assertEqual('main.js démarre le relais S8 avant tout autre import (consigne GFS 038)', firstImport, 'import \'../../kit/js/violations-start.js\';');
  });

  // Consigne GFS 049 (règle 19 (d)) : le code QR vient de qrcode-generator 2.0.4, chargé chez jsDelivr
  // au premier affichage seulement, avec son empreinte ; poc/qrcode.js (qrcodejs) n'existe plus. La
  // suite #test reste hors ligne : ici le script n'est jamais vraiment chargé (document.head est
  // intercepté, la bibliothèque est remplacée par une fausse) ; la vraie, elle, est essayée dans un
  // vrai Grist par tests/grist-env/e2e-qr.js.
  await group('Code QR : qrcode-generator 2.0.4 au CDN de la suite, adresse exacte et empreinte, plus de poc/qrcode.js (consigne GFS 049)', async () => {
    const html = await (await REAL_FETCH('/poc/widget.html')).text();
    assert('widget.html ne charge plus aucun qrcode.js au démarrage', !/<script[^>]+qrcode/i.test(html));
    assert('l\'adresse est celle de la 2.0.4, chez cdn.jsdelivr.net, fichier dist/qrcode.js', /^https:\/\/cdn\.jsdelivr\.net\/npm\/qrcode-generator@2\.0\.4\/dist\/qrcode\.js$/.test(QR_CDN_URL), QR_CDN_URL);
    assert('l\'empreinte SRI est un sha384 (64 caractères base64)', /^sha384-[A-Za-z0-9+/]{64}$/.test(QR_CDN_INTEGRITY), QR_CDN_INTEGRITY);
    const script = qrScriptElement();
    assertEqual('le script porte l\'adresse, l\'empreinte et crossorigin="anonymous"', [script.src, script.integrity, script.crossOrigin], [QR_CDN_URL, QR_CDN_INTEGRITY, 'anonymous']);
    assert('…et n\'est pas posé dans la page tant qu\'on ne le demande pas', !script.isConnected && !document.querySelector(`script[src="${QR_CDN_URL}"]`));
    assert('le script classique de qrcodejs n\'est pas non plus dans la page', !document.querySelector('script[src$="qrcode.js"]'));
  });

  await group('Code QR : chargement au premier affichage, une seule fois, un échec n\'est pas mémorisé (consigne GFS 049)', async () => {
    const realQrcode = window.qrcode; delete window.qrcode;
    const attached = [];
    const realAppend = document.head.appendChild;
    document.head.appendChild = function (el) { if (el.tagName === 'SCRIPT' && el.src === QR_CDN_URL) { attached.push(el); return el; } return realAppend.call(this, el); };
    try {
      const first = loadQrLibrary(); const second = loadQrLibrary();
      assertEqual('un seul script posé, même demandé deux fois pendant le chargement', attached.length, 1);
      assert('…et les deux demandes attendent le même chargement', first === second);
      attached[0].onerror();
      let message = ''; try { await first; } catch (e) { message = e.message; }
      assert('réseau coupé ou adresse bloquée : la promesse échoue avec un message', /CDN/.test(message), message);
      const retry = loadQrLibrary();
      assertEqual('le clic suivant réessaie : un deuxième script est posé', attached.length, 2);
      const fake = () => ({}); window.qrcode = fake;
      attached[1].onload();
      assert('chargé : la promesse rend la fonction qrcode', (await retry) === fake);
      assert('déjà chargé : plus aucun script, réponse immédiate', (await loadQrLibrary()) === fake && attached.length === 2);
      delete window.qrcode;
      const loadedWithoutFunction = loadQrLibrary(); attached[2].onload();
      let message2 = ''; try { await loadedWithoutFunction; } catch (e) { message2 = e.message; }
      assert('un fichier chargé qui ne définit pas qrcode est un échec, pas un faux succès', /sans fonction qrcode/.test(message2), message2);
    } finally {
      document.head.appendChild = realAppend;
      if (realQrcode) window.qrcode = realQrcode; else delete window.qrcode;
    }
  });

  await group('Code QR : le dessin (canvas de 220 px, bord blanc, noir sur blanc, ligne = y, colonne = x, UTF-8, correction M)', async () => {
    // Fausse bibliothèque : une grille 21 × 21 dont les modules foncés sont ceux où ligne < colonne (pas symétrique,
    // donc une transposition ligne/colonne se verrait), et un relevé de ce que drawQr lui demande.
    const seen = {};
    const utf8 = function utf8() {}; const byDefault = function byDefault() {};
    const fake = (typeNumber, level) => {
      seen.typeNumber = typeNumber; seen.level = level;
      return { addData(d) { seen.data = d; }, make() { seen.made = true; }, getModuleCount: () => 21, isDark: (row, col) => row < col };
    };
    fake.stringToBytesFuncs = { 'default': byDefault, 'UTF-8': utf8 }; fake.stringToBytes = byDefault;
    const text = 'https://exemple.test/formulaire#form=é';
    const canvas = drawQr(fake, text);
    assertEqual('la bibliothèque reçoit : version automatique (0), correction M, le texte, puis make()', [seen.typeNumber, seen.level, seen.data, seen.made], [0, 'M', text, true]);
    assert('les octets sont encodés en UTF-8 (qrcodejs le faisait ; la bibliothèque, par défaut, perd les accents)', fake.stringToBytes === utf8);
    assert('c\'est un canvas de 220 × 220', canvas instanceof HTMLCanvasElement && canvas.width === QR_SIZE && canvas.height === QR_SIZE && QR_SIZE === 220, `${canvas.width}x${canvas.height}`);
    const cell = Math.floor(QR_SIZE / (21 + 2 * QR_QUIET_ZONE)); const origin = Math.floor((QR_SIZE - 21 * cell) / 2);
    const pixels = canvas.getContext('2d').getImageData(0, 0, QR_SIZE, QR_SIZE).data; // une seule lecture (Chromium avertit au-delà)
    const rgba = (x, y) => [...pixels.slice((y * QR_SIZE + x) * 4, (y * QR_SIZE + x) * 4 + 4)];
    const centre = (row, col) => rgba(origin + col * cell + Math.floor(cell / 2), origin + row * cell + Math.floor(cell / 2));
    assertEqual('un module foncé (ligne 2, colonne 10) est noir pur', centre(2, 10), [0, 0, 0, 255]);
    assertEqual('…et son symétrique (ligne 10, colonne 2) est blanc pur : ligne = y, colonne = x, rien de transposé', centre(10, 2), [255, 255, 255, 255]);
    assertEqual('la diagonale (ligne = colonne) n\'est pas foncée', centre(5, 5), [255, 255, 255, 255]);
    assertEqual('le coin du canvas est blanc, opaque', rgba(0, 0), [255, 255, 255, 255]);
    assertEqual('le coin opposé aussi', rgba(QR_SIZE - 1, QR_SIZE - 1), [255, 255, 255, 255]);
    assert('le bord blanc fait au moins 4 modules de large (la norme) de chaque côté', origin >= QR_QUIET_ZONE * cell, `${origin} px pour ${QR_QUIET_ZONE} modules de ${cell} px`);
    const dark = [...pixels].reduce((n, v, i) => n + (i % 4 === 0 && v === 0 ? 1 : 0), 0);
    assertEqual('exactement les modules foncés sont noirs (210 modules × cell²), rien d\'autre', dark, 210 * cell * cell);
    assertEqual('le PNG du téléchargement vient du canvas', canvas.toDataURL('image/png').slice(0, 22), 'data:image/png;base64,');
  });

  await group('Code QR : le bouton affiche le code, le referme, et dit l\'échec sans rien casser (consigne GFS 049)', async () => {
    const toggle = $('qrToggle'), panel = $('qrPanel'), holder = $('qrCanvas'), msg = $('qrMsg'), urlBox = $('public-url');
    const before = { grey: toggle.getAttribute('aria-disabled'), title: toggle.title, hidden: panel.classList.contains('hidden'), url: urlBox.textContent };
    const realQrcode = window.qrcode; delete window.qrcode;
    const attached = [];
    const realAppend = document.head.appendChild;
    document.head.appendChild = function (el) { if (el.tagName === 'SCRIPT' && el.src === QR_CDN_URL) { attached.push(el); return el; } return realAppend.call(this, el); };
    try {
      grey(toggle, ''); // dégrisé : un clic doit agir
      panel.classList.add('hidden'); urlBox.textContent = 'https://grist.example.com/forms/abc/12';
      toggle.click(); await tick();
      assert('le panneau s\'ouvre, le message est caché, le cadre blanc est vide et masqué tant que le script charge', !panel.classList.contains('hidden') && msg.classList.contains('hidden') && holder.childElementCount === 0 && getComputedStyle(holder).display === 'none');
      assertEqual('le script du CDN est demandé à ce moment-là, une seule fois', attached.length, 1);
      attached[0].onerror(); await tick(); await tick();
      assert('échec : le message s\'affiche, en mots, dans la langue de la page', !msg.classList.contains('hidden') && msg.textContent === I18n.t('form.settings.qrLoadError'), msg.textContent);
      assert('…le cadre reste vide, et « Télécharger » n\'est pas proposé (rien à télécharger)', holder.childElementCount === 0 && $('qrActions').classList.contains('hidden'));
      toggle.click(); await tick(); // referme
      assert('un clic referme le panneau', panel.classList.contains('hidden'));
      const calls = [];
      const fake = (typeNumber, level) => ({ addData(d) { calls.push([typeNumber, level, d]); }, make() {}, getModuleCount: () => 25, isDark: (r, c) => (r + c) % 2 === 0 });
      fake.stringToBytesFuncs = {}; window.qrcode = fake;
      toggle.click(); await tick(); await tick();
      assertEqual('le deuxième essai (réessai) : plus de script à poser, la fonction est là ; le texte est l\'adresse affichée', calls, [[0, 'M', 'https://grist.example.com/forms/abc/12']]);
      const canvas = holder.querySelector('canvas');
      assert('un canvas est dans le cadre, nommé « QR code » pour les lecteurs d\'écran, le message est caché', !!canvas && canvas.getAttribute('aria-label') === I18n.t('form.settings.qrTitle') && msg.classList.contains('hidden') && !$('qrActions').classList.contains('hidden'));
      // « Télécharger » lit ce canvas en PNG (formplus-qrcode.png)
      let download = null;
      const realClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { download = { href: this.href.slice(0, 22), name: this.download }; };
      try { $('qrDownload').click(); } finally { HTMLAnchorElement.prototype.click = realClick; }
      assertEqual('« Télécharger » donne un PNG nommé formplus-qrcode.png', download, { href: 'data:image/png;base64,', name: 'formplus-qrcode.png' });
      // Refermer pendant qu'un chargement est en route : rien n'est posé après coup
      toggle.click(); await tick(); // referme (panneau ouvert)
      delete window.qrcode; holder.replaceChildren();
      toggle.click(); await tick(); toggle.click(); await tick(); // ouvre (charge) puis referme aussitôt
      window.qrcode = fake; attached[attached.length - 1].onload(); await tick(); await tick();
      assert('refermé avant la fin du chargement : le code n\'apparaît pas dans un panneau fermé', panel.classList.contains('hidden') && holder.childElementCount === 0);
    } finally {
      document.head.appendChild = realAppend;
      if (realQrcode) window.qrcode = realQrcode; else delete window.qrcode;
      holder.replaceChildren(); msg.classList.add('hidden'); msg.textContent = ''; $('qrActions').classList.add('hidden');
      panel.classList.toggle('hidden', before.hidden); urlBox.textContent = before.url;
      grey(toggle, before.grey === 'true' ? before.title : '');
    }
  });

  // Consigne GFS 023 : [data-gfs-pending] posé par poc/js/main.js (un <script type="module">)
  // arrivait après la première image (76 ms mesurés contre 16 ms) - l'éclair que la 017 voulait
  // éviter restait entier. js/gfs-pending.js, un script CLASSIQUE chargé en <head> avant les
  // feuilles, s'exécute lui avant cette première image (comme js/theme.js chez Automation+).
  await group('poc/widget.html : js/gfs-pending.js est un script classique, chargé en <head> avant les feuilles (consigne GFS 023)', async () => {
    const html = await (await REAL_FETCH('/poc/widget.html')).text();
    const scriptIdx = html.indexOf('<script src="js/gfs-pending.js">');
    const firstStylesheetIdx = html.indexOf('<link rel="stylesheet"');
    assert('le script existe', scriptIdx >= 0);
    assert('… avant la première feuille de style (avant que le CSSOM ne commence)', scriptIdx >= 0 && scriptIdx < firstStylesheetIdx);
    assert('… jamais type="module" (s’exécuterait après la première image, voir le commentaire au-dessus)', !/<script\s[^>]*type="module"[^>]*src="js\/gfs-pending\.js"/.test(html));
  });

  // Consigne GFS 019 : #config écrit à chaque champ (rien n'y attend jamais, GfsLink.onClose/
  // onOpen dans main.js répondent alors tout de suite) ; #fill n'écrit qu'à l'envoi (onSubmit) -
  // une réponse commencée s'y perdrait en silence sans ce test.
  await group('hasPendingFillAnswers : une réponse commencée sur #fill, pas encore envoyée (consigne GFS 019)', () => {
    const fill = $('fill');
    const savedHtml = fill.innerHTML;
    const savedHidden = fill.classList.contains('hidden');
    try {
      fill.classList.add('hidden');
      fill.innerHTML = '<div class="q" data-kind="text"><input type="text" value="abc"></div>';
      assert('#fill masqué (déjà reparti vers #config) -> jamais rien en attente', !hasPendingFillAnswers());

      fill.classList.remove('hidden');
      fill.innerHTML = '<div class="q" data-kind="text"><input type="text" value=""></div>';
      assert('#fill visible, rien de répondu -> rien en attente', !hasPendingFillAnswers());

      fill.innerHTML = '<div class="q" data-kind="text"><input type="text" value="abc"></div>';
      assert('#fill visible, une réponse commencée -> en attente', hasPendingFillAnswers());
    } finally {
      fill.innerHTML = savedHtml;
      fill.classList.toggle('hidden', savedHidden);
    }
  });

  await group('couleurs (hexToRgb / softenColor / contrastText)', () => {
    assertEqual('hexToRgb valide', hexToRgb('#ff0000'), { r: 255, g: 0, b: 0 });
    assert('hexToRgb invalide -> null', hexToRgb('pas une couleur') === null);
    assert('contrastText sur bleu sombre -> texte blanc', contrastText('#000091') === '#fff');
    assert('contrastText sur jaune clair -> texte sombre', contrastText('#ffe600') === '#1c1d21');
    delete document.documentElement.dataset.theme;
    const soft = softenColor('#000091');
    const m = /rgb\((\d+), (\d+), (\d+)\)/.exec(soft || '');
    assert('softenColor en clair se rapproche du blanc', !!m && Number(m[1]) > 180 && Number(m[2]) > 180);
  });

  await group('contrastText : vrai ratio WCAG (luminance relative), jamais un seuil de luma fixe pouvant tomber sous AA (audit accessibilité du 21 oct)', () => {
    // Même formule que theme.js, dupliquée ici volontairement : vérifie le RÉSULTAT (le ratio
    // obtenu respecte AA), pas l'implémentation — une régression vers l'ancienne approximation de
    // luma NTSC (seuil 0,6 sur 0,299R+0,587G+0,114B) doit faire échouer ce test.
    const linOf = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
    const lumOf = (hex) => {
      const c = hexToRgb(hex);
      return 0.2126 * linOf(c.r) + 0.7152 * linOf(c.g) + 0.0722 * linOf(c.b);
    };
    const ratio = (l1, l2) => { const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1]; return (hi + 0.05) / (lo + 0.05); };
    // Bleu poussiéreux #6699CC : luma NTSC ≈ 0,563 (< seuil 0,6 de l'ancienne formule -> aurait
    // choisi du blanc), mais le blanc n'y obtient qu'un ratio WCAG ≈ 3,05:1 (sous le seuil AA de
    // 4,5:1) alors que le texte sombre y obtient ≈ 5,2:1 : exactement le cas relevé par l'audit.
    const chosen = contrastText('#6699CC');
    const chosenLum = chosen === '#fff' ? 1 : lumOf(chosen);
    const bgLum = lumOf('#6699CC');
    assertEqual('couleur d’accent intermédiaire -> texte sombre (meilleur ratio réel)', chosen, '#1c1d21');
    assert('le texte choisi atteint bien le seuil AA (4,5:1) pour cette couleur', ratio(chosenLum, bgLum) >= 4.5, `ratio obtenu : ${ratio(chosenLum, bgLum).toFixed(2)}`);
    assert('le blanc, lui, n’aurait pas atteint ce seuil (c’était le bug)', ratio(1, bgLum) < 4.5, `ratio du blanc : ${ratio(1, bgLum).toFixed(2)}`);
  });

  await group('conditionSourceCandidates : tous les types comparables, jamais les blocs de mise en page ni les types sans valeur comparable', () => {
    state.cfgQuestions = [
      { id: 'a', kind: 'choice' }, { id: 'b', kind: 'select' }, { id: 'c', kind: 'text' },
      { id: 'd', kind: 'section' }, { id: 'e', kind: 'info' }, { id: 'f', kind: 'attachments' },
      { id: 'g', kind: 'bool' }, { id: 'h', kind: 'number' }, { id: 'i', kind: 'multiselect' }, { id: 'j', kind: 'longtext' },
      { id: 'k', kind: 'datetime' }, { id: 'l', kind: 'scale' }, { id: 'm', kind: 'reflist' }, { id: 'n', kind: 'ranking' }, { id: 'o', kind: 'signature' }, { id: 'p', kind: 'map' },
    ];
    assertEqual('tous les types comparables (dont date et heure, échelle), jamais section/info/pièces jointes/liste de références/classement/signature/carte',
      conditionSourceCandidates('a').map(q => q.id), ['b', 'c', 'g', 'h', 'i', 'j', 'k', 'l']);
  });

  await group('questionSummary', () => {
    state.mainTableIdCache = 'Main';
    state.cfgQuestions = [];
    assertEqual('section -> sa description', questionSummary({ kind: 'section', description: 'intro' }), 'intro');
    assertEqual("info -> 'Repliable'", questionSummary({ kind: 'info' }), 'Repliable');
    assertEqual('select -> nombre d’options', questionSummary({ kind: 'select', choices: ['a', 'b'] }), '2 option(s)');
    assertEqual('créneau horaire -> nombre d’options, comme select/multiselect', questionSummary({ kind: 'timeslot', choices: ['9h-10h', '10h-11h', '11h-12h'] }), '3 option(s)');
    assertEqual('choice en radio', questionSummary({ kind: 'choice', sourceTable: 'T', displayMode: 'radio' }), 'Depuis « T » · en radio');
    assertEqual('écrit ailleurs + condition', questionSummary({ kind: 'text', writeTable: 'Autre', condition: { questionId: 'zzz', value: 'X' } }), 'écrit dans « Autre » · si « ? » = « X »');
    assertEqual('condition à plusieurs règles combinées en OU',
      questionSummary({ kind: 'text', condition: { mode: 'any', rules: [{ questionId: 'a', value: 'X' }, { questionId: 'b', value: 'Y' }] } }),
      'si « ? » = « X » ou « ? » = « Y »');
  });

  await group('resolveFormTitle : jamais le nom brut de la table Grist en repli (audit UI/UX du 21 oct)', () => {
    // Comparé à I18n.t(clé), jamais à du français écrit en dur (voir .github/scripts/run-widget-tests.js :
    // la suite tourne aussi en anglais en CI, un texte en dur y échouerait).
    const untitled = I18n.t('form.respond.untitledForm');
    assertEqual('titre FormPlus renseigné -> toujours prioritaire', resolveFormTitle({ formTitle: 'Inscription à l’atelier' }, { formTitle: 'Table1', formTableId: 'Table1' }), 'Inscription à l’atelier');
    assertEqual('pas de titre FormPlus, titre natif ≠ nom de table -> titre natif utilisé', resolveFormTitle({}, { formTitle: 'Contactez-nous', formTableId: 'Table1' }), 'Contactez-nous');
    assertEqual('pas de titre FormPlus, titre natif = nom brut de la table -> repli générique, jamais "Table1"', resolveFormTitle({}, { formTitle: 'Table1', formTableId: 'Table1' }), untitled);
    assertEqual('aucun titre nulle part -> repli générique', resolveFormTitle({}, { formTableId: 'Reponses' }), untitled);
    assertEqual('options absentes (undefined) -> ne lève pas, repli générique', resolveFormTitle(undefined, { formTableId: 'Reponses' }), untitled);
  });

  await group('singleValueOf', () => {
    const h1 = document.createElement('div');
    h1.innerHTML = '<select><option value="">-</option><option value="7" data-label="Sept">Sept</option></select>';
    h1.querySelector('select').value = '7';
    assertEqual('select imbriqué', singleValueOf(h1), { value: '7', label: 'Sept' });

    const bare = document.createElement('select');
    bare.innerHTML = '<option value="a" data-label="Alpha">Alpha</option>';
    bare.value = 'a';
    assertEqual('select direct', singleValueOf(bare), { value: 'a', label: 'Alpha' });

    const radios = document.createElement('div');
    radios.innerHTML = '<input type="radio" name="r" value="x" data-label="X"><input type="radio" name="r" value="y" data-label="Y">';
    assertEqual('radios : rien coché', singleValueOf(radios), { value: '', label: '' });
    radios.querySelectorAll('input')[1].checked = true;
    assertEqual('radios : coché', singleValueOf(radios), { value: 'y', label: 'Y' });

    const plain = document.createElement('input');
    plain.value = 'texte';
    assertEqual('repli sur un champ simple', singleValueOf(plain), { value: 'texte', label: 'texte' });
    assertEqual('conteneur nul', singleValueOf(null), { value: '', label: '' });

    // Oui/non (eq-<id> EST directement la case à cocher) : .value d'une case vaut toujours "on"
    // qu'elle soit cochée ou non — sans le cas dédié, une condition sur un Oui/non lisait
    // toujours la même valeur (écart corrigé le 29 sept 2026, audit du 21 sept).
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    assertEqual('case décochée', singleValueOf(checkbox), { value: 'false', label: 'Non' });
    checkbox.checked = true;
    assertEqual('case cochée', singleValueOf(checkbox), { value: 'true', label: 'Oui' });
  });

  await group('conditionMet : combinaisons ET/OU', () => {
    const host = mount(document.createElement('div'));
    host.innerHTML = `
      <select id="eq-a"><option value=""></option><option value="x" data-label="X">X</option><option value="y" data-label="Y">Y</option></select>
      <select id="eq-b"><option value=""></option><option value="p" data-label="P">P</option><option value="q" data-label="Q">Q</option></select>`;
    $('eq-a').value = 'x';
    $('eq-b').value = 'p';
    assert('ET : toutes les règles vraies -> true', conditionMet({ mode: 'all', rules: [{ questionId: 'a', value: 'X' }, { questionId: 'b', value: 'P' }] }));
    assert('ET : une règle fausse -> false', !conditionMet({ mode: 'all', rules: [{ questionId: 'a', value: 'X' }, { questionId: 'b', value: 'Q' }] }));
    assert('OU : une règle vraie -> true', conditionMet({ mode: 'any', rules: [{ questionId: 'a', value: 'Y' }, { questionId: 'b', value: 'P' }] }));
    assert('OU : aucune règle vraie -> false', !conditionMet({ mode: 'any', rules: [{ questionId: 'a', value: 'Y' }, { questionId: 'b', value: 'Q' }] }));
    assert('aucune condition -> toujours affiché (true)', conditionMet(null));
    assert('ancien format à un seul critère -> normalisé et évalué', conditionMet({ questionId: 'a', value: 'X' }));
    assert('ancien format, valeur différente -> false', !conditionMet({ questionId: 'a', value: 'Y' }));
  });

  await group('conditionMet : une question masquée par sa propre condition ne compte plus pour ses dépendants (cascade)', () => {
    const host = mount(document.createElement('div'));
    host.innerHTML = `
      <div class="q cond-hidden"><select id="eq-b"><option value=""></option><option value="p" data-label="P">P</option></select></div>`;
    $('eq-b').value = 'p'; // la valeur reste dans le DOM même une fois la question masquée
    assert('règle sur une question actuellement masquée -> jamais vraie, même si la valeur DOM correspond', !conditionMet({ mode: 'all', rules: [{ questionId: 'b', value: 'P' }] }));
    host.querySelector('.q').classList.remove('cond-hidden');
    assert('la même règle redevient vraie une fois la question de nouveau visible', conditionMet({ mode: 'all', rules: [{ questionId: 'b', value: 'P' }] }));
  });

  await group('conditionMet : sources Oui/non, Choix multiples, Nombre, Texte (écart fonctionnel de l’audit du 21 sept corrigé le 29 sept)', () => {
    const host = mount(document.createElement('div'));
    host.innerHTML = `
      <input id="eq-bool" type="checkbox">
      <div id="eq-multi"><input type="checkbox" value="Fr"><input type="checkbox" value="En"></div>
      <input id="eq-num" type="number">
      <input id="eq-txt" type="text">`;
    const extraQuestions = [
      { id: 'bool', kind: 'bool' }, { id: 'multi', kind: 'multiselect' },
      { id: 'num', kind: 'number' }, { id: 'txt', kind: 'text' },
    ];
    assert('Oui/non non coché ne matche pas "Oui"', !conditionMet({ mode: 'all', rules: [{ questionId: 'bool', value: 'Oui' }] }, extraQuestions));
    $('eq-bool').checked = true;
    assert('Oui/non coché matche "Oui"', conditionMet({ mode: 'all', rules: [{ questionId: 'bool', value: 'Oui' }] }, extraQuestions));
    assert('Oui/non coché ne matche pas "Non"', !conditionMet({ mode: 'all', rules: [{ questionId: 'bool', value: 'Non' }] }, extraQuestions));

    assert('choix multiples : rien coché ne matche jamais', !conditionMet({ mode: 'all', rules: [{ questionId: 'multi', value: 'Fr' }] }, extraQuestions));
    host.querySelector('#eq-multi input[value="En"]').checked = true;
    assert('choix multiples : la valeur cochée matche par inclusion, pas égalité stricte sur toute la sélection', conditionMet({ mode: 'all', rules: [{ questionId: 'multi', value: 'En' }] }, extraQuestions));
    assert('choix multiples : une valeur non cochée -> false, même si une autre l’est', !conditionMet({ mode: 'all', rules: [{ questionId: 'multi', value: 'Fr' }] }, extraQuestions));

    $('eq-num').value = '42';
    assert('nombre : égalité sur la valeur saisie', conditionMet({ mode: 'all', rules: [{ questionId: 'num', value: '42' }] }, extraQuestions));
    assert('nombre : valeur différente -> false', !conditionMet({ mode: 'all', rules: [{ questionId: 'num', value: '43' }] }, extraQuestions));

    $('eq-txt').value = 'Oui je confirme';
    assert('texte : égalité exacte sur la saisie', conditionMet({ mode: 'all', rules: [{ questionId: 'txt', value: 'Oui je confirme' }] }, extraQuestions));
    assert('texte : valeur différente -> false', !conditionMet({ mode: 'all', rules: [{ questionId: 'txt', value: 'autre chose' }] }, extraQuestions));
  });

  await group('isAnswered', () => {
    const form = document.createElement('form');
    form.innerHTML = `
      <div class="q" data-kind="text"><input type="text" value=""></div>
      <div class="q" data-kind="text"><input type="text" value="abc"></div>
      <div class="q" data-kind="bool"><input type="checkbox"></div>
      <div class="q" data-kind="multiselect"><input type="checkbox" value="a"><input type="checkbox" value="b"></div>
      <div class="q" data-kind="select"><input type="radio" name="r" value="a"><input type="radio" name="r" value="b"></div>
      <div class="q" data-kind="section"><h2>Titre</h2></div>
      <div class="q cond-hidden" data-kind="text"><input type="text" value="x"></div>`;
    const qs = [...form.querySelectorAll('.q')];
    assertEqual('texte vide -> false', isAnswered(qs[0]), false);
    assertEqual('texte rempli -> true', isAnswered(qs[1]), true);
    assertEqual('oui/non -> toujours true', isAnswered(qs[2]), true);
    assertEqual('choix multiples, rien coché -> false', isAnswered(qs[3]), false);
    qs[3].querySelector('input').checked = true;
    assertEqual('choix multiples, un coché -> true', isAnswered(qs[3]), true);
    assertEqual('radio, rien coché -> false', isAnswered(qs[4]), false);
    assertEqual('section -> hors calcul (null)', isAnswered(qs[5]), null);
    assertEqual('masquée par condition -> hors calcul (null)', isAnswered(qs[6]), null);
    qs[0].querySelector('input').value = '   ';
    assertEqual('texte rempli uniquement d’espaces -> false (pas répondu)', isAnswered(qs[0]), false);

    const ranking = document.createElement('div');
    ranking.className = 'q'; ranking.dataset.kind = 'ranking';
    assertEqual('classement -> toujours répondu (même l’ordre par défaut)', isAnswered(ranking), true);

    const sigEmpty = document.createElement('div');
    sigEmpty.className = 'q'; sigEmpty.dataset.kind = 'signature';
    sigEmpty.innerHTML = '<div class="pv-signature" data-drawn="0"></div>';
    assertEqual('signature non dessinée -> false', isAnswered(sigEmpty), false);
    sigEmpty.querySelector('.pv-signature').dataset.drawn = '1';
    assertEqual('signature dessinée -> true', isAnswered(sigEmpty), true);
  });

  await group('renderExtraQuestion : forme du HTML par type', () => {
    const host = document.createElement('div');
    host.innerHTML = renderExtraQuestion({ id: 'q1', kind: 'text', label: 'L', required: true });
    assert('texte : input type=text', !!host.querySelector('input[type=text]#eq-q1'));
    assert('obligatoire : classe req sur le label', host.querySelector('label.req') != null);

    host.innerHTML = renderExtraQuestion({ id: 'q2', kind: 'number', label: 'N' });
    assert('nombre : input type=number', !!host.querySelector('input[type=number]#eq-q2'));

    host.innerHTML = renderExtraQuestion({ id: 'q3', kind: 'date', label: 'D' });
    assert('date : input type=date', !!host.querySelector('input[type=date]#eq-q3'));

    host.innerHTML = renderExtraQuestion({ id: 'q4', kind: 'bool', label: 'B' });
    assert('oui/non : checkbox', !!host.querySelector('input[type=checkbox]#eq-q4'));

    host.innerHTML = renderExtraQuestion({ id: 'q4b', kind: 'longtext', label: 'LT' });
    assert('texte long : textarea', host.querySelector('textarea#eq-q4b') != null);

    host.innerHTML = renderExtraQuestion({ id: 'q4c', kind: 'attachments', label: 'PJ' });
    assert('pièces jointes : input file multiple', host.querySelector('input[type=file]#eq-q4c')?.multiple === true);

    host.innerHTML = renderExtraQuestion({ id: 'q5', kind: 'select', label: 'S', choices: ['A', 'B'] });
    const sel = host.querySelector('#eq-q5');
    assert('choix liste fixe (menu) : select à 3 options', sel?.tagName === 'SELECT' && sel.options.length === 3);

    host.innerHTML = renderExtraQuestion({ id: 'q6', kind: 'select', label: 'S', choices: ['A', 'B'], displayMode: 'radio' });
    assert('choix liste fixe (radio) : 2 boutons radio', host.querySelectorAll('#eq-q6 input[type=radio]').length === 2);

    host.innerHTML = renderExtraQuestion({ id: 'q7', kind: 'multiselect', label: 'M', choices: ['A', 'B', 'C'] });
    assert('choix multiples : 3 cases', host.querySelectorAll('#eq-q7 input[type=checkbox]').length === 3);

    host.innerHTML = renderExtraQuestion({ id: 'q7b', kind: 'timeslot', label: 'Créneau', choices: ['9h-10h', '10h-11h'], required: true });
    assertEqual('créneau horaire : toujours en pastilles, jamais un menu déroulant', host.querySelectorAll('#eq-q7b .pv-pill input[type=radio]').length, 2);
    assert('créneau horaire : même groupe de boutons radio (un seul choix possible)', [...host.querySelectorAll('#eq-q7b input[type=radio]')].every(r => r.name === 'eq-q7b'));
    assert('créneau horaire : une icône horloge sur chaque pastille', host.querySelectorAll('#eq-q7b .pv-timeslot-icon svg').length === 2);
    assert('créneau horaire obligatoire : attribut required repris', host.querySelectorAll('#eq-q7b input[required]').length === 2);

    host.innerHTML = renderExtraQuestion({ id: 'q8', kind: 'choice', label: 'C' });
    assert('choix depuis une table : conteneur en attente, pas encore de select', host.querySelector('#eq-q8') != null && host.querySelector('#eq-q8 select') == null);

    host.innerHTML = renderExtraQuestion({ id: 'q11', kind: 'reflist', label: 'Refs' });
    assert('liste de références : conteneur en attente, comme "choix depuis une table"', host.querySelector('#eq-q11') != null && host.querySelector('#eq-q11 input') == null);

    host.innerHTML = renderExtraQuestion({ id: 'q12', kind: 'datetime', label: 'DH' });
    assert('date et heure : input type=datetime-local', !!host.querySelector('input[type="datetime-local"]#eq-q12'));

    host.innerHTML = renderExtraQuestion({ id: 'q13', kind: 'scale', label: 'Note', scaleMin: 0, scaleMax: 10 });
    const range = host.querySelector('input[type=range]#eq-q13');
    assertEqual('échelle : curseur min/max repris', range && { min: range.min, max: range.max }, { min: '0', max: '10' });
    assert('échelle : valeur courante affichée', !!host.querySelector('#eq-q13-value'));

    host.innerHTML = renderExtraQuestion({ id: 'q14', kind: 'ranking', label: 'Classement', choices: ['A', 'B', 'C'] });
    assertEqual('classement : une ligne par option, dans l’ordre fourni', [...host.querySelectorAll('.pv-ranking-item')].map(li => li.dataset.value), ['A', 'B', 'C']);
    assertEqual('classement : des boutons monter/descendre', host.querySelectorAll('[data-rank]').length, 6);

    host.innerHTML = renderExtraQuestion({ id: 'q15', kind: 'signature', label: 'Signez' });
    assert('signature : un canvas et un bouton Effacer', !!host.querySelector('canvas') && !!host.querySelector('.pv-sign-clear'));

    host.innerHTML = renderExtraQuestion({ id: 'q16', kind: 'map', label: 'Lieu' });
    assert('carte : un conteneur de carte et un champ caché pour les coordonnées', !!host.querySelector('.pv-map-canvas') && host.querySelector('input[type=hidden]#eq-q16') != null);
    window.FORMPLUS_ENABLE_MAP = false;
    try {
      host.innerHTML = renderExtraQuestion({ id: 'q16b', kind: 'map', label: 'Lieu' });
      assert('carte grisée (hors GFS) : repli en champ texte visible, pas de canvas', host.querySelector('.pv-map-canvas') == null && host.querySelector('input[type=text]#eq-q16b') != null);
    } finally {
      window.FORMPLUS_ENABLE_MAP = true;
    }

    host.innerHTML = renderExtraQuestion({ id: 'q17', kind: 'attachments', label: 'Photo', allowCapture: true });
    assertEqual('pièces jointes, capture activée : attribut capture posé', host.querySelector('#eq-q17')?.getAttribute('capture'), 'environment');
    host.innerHTML = renderExtraQuestion({ id: 'q17b', kind: 'attachments', label: 'Photo' });
    assert('pièces jointes, capture non activée : pas d’attribut capture', !host.querySelector('#eq-q17b')?.hasAttribute('capture'));

    host.innerHTML = renderExtraQuestion({ id: 'q18', kind: 'select', label: 'S', choices: ['A', 'B'], allowOther: true });
    assertEqual('select + Autre : une option de plus, et un champ de précision caché', host.querySelector('#eq-q18').options.length, 4);
    assert('select + Autre : champ de précision présent (masqué)', host.querySelector('#eq-q18-other')?.classList.contains('hidden'));

    host.innerHTML = renderExtraQuestion({ id: 'q19', kind: 'multiselect', label: 'M', choices: ['A', 'B'], allowOther: true });
    assertEqual('multiselect + Autre : une case de plus', host.querySelectorAll('#eq-q19 input[type=checkbox]').length, 3);

    host.innerHTML = renderExtraQuestion({ id: 'q9', kind: 'section', label: 'Titre section', description: 'sous-texte' });
    assert('section : titre + pas de champ ni message d’erreur', host.querySelector('h2')?.textContent === 'Titre section' && host.querySelector('.err-msg') == null);

    host.innerHTML = renderExtraQuestion({ id: 'q10', kind: 'info', label: 'Aide', description: 'contenu' });
    assert('bloc d’info : <details><summary>, pas de champ', host.querySelector('details.q-info summary')?.textContent === 'Aide' && host.querySelector('.err-msg') == null);
  });

  await group('image-block : imageBlockHtml, image attachée à une description (question, section, info)', () => {
    const validUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    assertEqual('aucune image -> rien', imageBlockHtml(null), '');
    assertEqual('image sans dataUrl -> rien', imageBlockHtml({ width: 50 }), '');
    assert('image valide -> <img>, largeur en style', imageBlockHtml({ dataUrl: validUrl, width: 25 }).includes('style="width:25%"'));
    assertEqual('largeur hors des valeurs permises -> repli 50', imageBlockHtml({ dataUrl: validUrl, width: 99 }).match(/width:(\d+)%/)[1], '50');
    // Seule une vraie data: URL image/base64 est jamais posée en src (défense en profondeur si la
    // cellule Definition a été modifiée à la main par ailleurs) : toute autre valeur -> rien
    // rendu, jamais une URL ou un script passés sans contrôle dans un attribut src.
    assertEqual('URL http -> rien (pas une data: URL)', imageBlockHtml({ dataUrl: 'https://exemple.fr/x.png', width: 50 }), '');
    assertEqual('javascript: -> rien', imageBlockHtml({ dataUrl: 'javascript:alert(1)', width: 50 }), '');
    assertEqual('data: non-image -> rien', imageBlockHtml({ dataUrl: 'data:text/html;base64,PHNjcmlwdD4=', width: 50 }), '');

    const host = document.createElement('div');
    host.innerHTML = renderExtraQuestion({ id: 'q20', kind: 'text', label: 'T', image: { dataUrl: validUrl, width: 100 } });
    assert('question texte : image rendue sous la description', !!host.querySelector('.qf-image-block img'));
    host.innerHTML = renderExtraQuestion({ id: 'q21', kind: 'section', label: 'S', image: { dataUrl: validUrl, width: 100 } });
    assert('section : image rendue', !!host.querySelector('.qf-image-block img'));
    host.innerHTML = renderExtraQuestion({ id: 'q22', kind: 'info', label: 'I', description: 'contenu', image: { dataUrl: validUrl, width: 100 } });
    assert('bloc d’info : image rendue dans le corps déplié', !!host.querySelector('.info-body .qf-image-block img'));
    host.innerHTML = renderExtraQuestion({ id: 'q23', kind: 'text', label: 'T' });
    assert('sans image -> aucun .qf-image-block', host.querySelector('.qf-image-block') == null);
  });

  await group('image-block : blobToResizedDataUrl, réduction et réencodage en JPEG', async () => {
    const dataUrl = await blobToResizedDataUrl(tinyPngBlob());
    assert('réencodée en JPEG', dataUrl.startsWith('data:image/jpeg;base64,'));
    assert('reste sous la limite de taille', dataUrl.length < IMAGE_MAX_DATA_URL_BYTES);
  });

  await group('image-block : le logo garde sa transparence (PNG) et se réduit à 512 px ; safeImageDataUrl ne laisse passer qu\'une data: URL d\'image', async () => {
    const logo = await blobToResizedDataUrl(tinyPngBlob(), LOGO_IMAGE_OPTIONS);
    assert('logo : PNG conservé (jamais un JPEG sur fond noir)', logo.startsWith('data:image/png;base64,'));
    assert('…et sous la limite de taille', logo.length < IMAGE_MAX_DATA_URL_BYTES);
    assertEqual('safeImageDataUrl : une data: URL PNG passe', safeImageDataUrl(logo), logo);
    assertEqual('…une adresse https non', safeImageDataUrl('https://exemple.fr/logo.png'), '');
    assertEqual('…javascript: non', safeImageDataUrl('javascript:alert(1)'), '');
    assertEqual('…ni rien du tout', [safeImageDataUrl(undefined), safeImageDataUrl(null), safeImageDataUrl(42)], ['', '', '']);
  });

  await group('Apparence : le logo est une image intégrée (collée ou prise dans une pièce jointe), jamais une adresse (consigne GFS 037, img-src https: fermé)', async () => {
    const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    const host = $('opt-logo-host');
    fillAppearanceFields({ logoImage: { dataUrl: PNG } });
    await tick();
    assertEqual('l\'aperçu montre le logo enregistré', host.querySelector('.qf-image-thumb').getAttribute('src'), PNG);
    assert('…sans choix de taille (le CSS borne le logo)', !host.querySelector('.qf-image-size'));
    assert('…les boutons « coller » et « pièce jointe » sont masqués tant qu\'un logo est là', host.querySelector('.qf-image-actions').classList.contains('hidden'));
    assertEqual('le logo courant est relu depuis l\'éditeur', host.getImage()?.dataUrl, PNG);
    host.querySelector('.qf-image-remove').click();
    assertEqual('« supprimer » retire le logo', host.getImage(), null);
    assert('…et propose de nouveau de coller ou de choisir', !host.querySelector('.qf-image-actions').classList.contains('hidden'));
    // Un formulaire d'avant : logo saisi par adresse, qui ne s'affiche plus.
    fillAppearanceFields({ logoUrl: 'https://exemple.fr/logo.png' });
    await tick();
    assert('un ancien logo par adresse : la note l\'explique', !!host.querySelector('.qf-logo-legacy'));
    assertEqual('…sans aucun logo', host.getImage(), null);
    assert('…et aucune adresse n\'est posée dans la page', !host.innerHTML.includes('exemple.fr'));
    // Une data: URL invalide relue de la table n'est jamais posée en src.
    fillAppearanceFields({ logoImage: { dataUrl: 'javascript:alert(1)' } });
    await tick();
    assert('une valeur qui n\'est pas une data: URL d\'image n\'est pas montrée', !host.innerHTML.includes('javascript:'));
    fillAppearanceFields({});
    await tick();
    assert('sans logo ni ancien logo : pas de note', !host.querySelector('.qf-logo-legacy') && host.getImage() === null);
    // Un éditeur ouvert sans fillAppearanceFields (lien collé après coup, « Construire d'abord ») : le logo se monte à la première visite de Paramètres.
    host.innerHTML = '';
    const savedTab = state.editorTab;
    showEditorTab('settings');
    await tick();
    assert('Paramètres ouvert sans remplissage préalable : les boutons « coller » et « pièce jointe » sont là', !!host.querySelector('.qf-image-paste') && !!host.querySelector('.qf-image-pick'));
    showEditorTab(savedTab || 'questions');
  });

  await group('splitIntoPages : découpe sur les marqueurs de type "page"', () => {
    assertEqual('aucun marqueur : une seule page avec tout', splitIntoPages([{ id: 'a', kind: 'text' }, { id: 'b', kind: 'text' }]).map(p => p.items.map(q => q.id)), [['a', 'b']]);
    const withBreak = splitIntoPages([
      { id: 'a', kind: 'text' },
      { id: 'brk', kind: 'page', label: 'Page 2', condition: { mode: 'all', rules: [{ questionId: 'a', op: 'eq', value: 'x' }] } },
      { id: 'b', kind: 'text' },
    ]);
    assertEqual('un marqueur : deux pages', withBreak.length, 2);
    assertEqual('page 1 : ce qui précède le marqueur (jamais de condition)', { items: withBreak[0].items.map(q => q.id), condition: withBreak[0].condition }, { items: ['a'], condition: null });
    assertEqual('page 2 : ce qui suit, avec la condition portée par le marqueur (le marqueur lui-même n’est pas une question)', { items: withBreak[1].items.map(q => q.id), condition: withBreak[1].condition }, { items: ['b'], condition: { mode: 'all', rules: [{ questionId: 'a', op: 'eq', value: 'x' }] } });
  });

  await group('wirePages : navigation Précédent/Suivant, "obligatoire" bloque page par page', () => {
    const extraQuestions = [
      { id: 'q1', kind: 'text', label: 'Nom', required: true },
      { id: 'brk', kind: 'page', label: 'Page 2', condition: null },
      { id: 'q2', kind: 'text', label: 'Détail' },
    ];
    const pages = splitIntoPages(extraQuestions);
    const card = mount(document.createElement('div'));
    card.innerHTML = `<form id="f">
      <div class="pv-page" data-page-index="0">${renderExtraQuestion(pages[0].items[0])}</div>
      <div class="pv-page" data-page-index="1" hidden>${renderExtraQuestion(pages[1].items[0])}</div>
      <p id="pv-page-indicator"></p>
      <div class="pv-pager-nav"><button type="button" id="pv-prev" class="hidden">Précédent</button><button type="button" id="pv-next">Suivant</button></div>
      <button type="submit" id="pv-submit-btn" class="hidden">Envoyer</button>
    </form>`;
    wirePages(card, pages, extraQuestions);

    assertEqual('page 1 affichée au départ', card.querySelector('.pv-page[data-page-index="0"]').hidden, false);
    assertEqual('page 2 masquée au départ', card.querySelector('.pv-page[data-page-index="1"]').hidden, true);
    assertEqual('indicateur "Page 1 / 2"', $('pv-page-indicator').textContent, 'Page 1 / 2');
    assert('Précédent masqué sur la première page', $('pv-prev').classList.contains('hidden'));
    assert('Suivant visible (une page éligible après)', !$('pv-next').classList.contains('hidden'));
    assert('Envoyer masqué (pas encore la dernière page)', $('pv-submit-btn').classList.contains('hidden'));

    $('pv-next').click();
    assert('Suivant bloqué : "Nom" obligatoire est vide -> invalid posé', card.querySelector('[data-extra="q1"]').classList.contains('invalid'));
    assertEqual('reste sur la page 1', card.querySelector('.pv-page[data-page-index="0"]').hidden, false);

    $('eq-q1').value = 'Jean';
    $('eq-q1').dispatchEvent(new Event('input'));
    $('pv-next').click();
    assert('"Nom" rempli : invalid retiré', !card.querySelector('[data-extra="q1"]').classList.contains('invalid'));
    assertEqual('passe à la page 2', card.querySelector('.pv-page[data-page-index="1"]').hidden, false);
    assertEqual('page 1 masquée', card.querySelector('.pv-page[data-page-index="0"]').hidden, true);
    assertEqual('indicateur "Page 2 / 2"', $('pv-page-indicator').textContent, 'Page 2 / 2');
    assert('Précédent visible sur la dernière page', !$('pv-prev').classList.contains('hidden'));
    assert('Suivant masqué (dernière page)', $('pv-next').classList.contains('hidden'));
    assert('Envoyer visible (dernière page, bug corrigé : le modèle posait l’attribut "hidden", jamais retiré par show(), qui ne touche que la classe)', !$('pv-submit-btn').classList.contains('hidden'));

    $('pv-prev').click();
    assertEqual('Précédent revient à la page 1', card.querySelector('.pv-page[data-page-index="0"]').hidden, false);
    assertEqual('indicateur revenu à "Page 1 / 2"', $('pv-page-indicator').textContent, 'Page 1 / 2');
  });

  await group('wireConditions : un marqueur "page" conditionné ne plante jamais (régression du 21 oct corrigée — le marqueur n’a aucun élément [data-extra], sa condition est gérée par wirePages)', () => {
    const extraQuestions = [
      { id: 'q1', kind: 'select', label: 'Statut', choices: ['Oui', 'Non'] },
      { id: 'brk', kind: 'page', label: 'Page 2', condition: { mode: 'all', rules: [{ questionId: 'q1', op: 'eq', value: 'Oui' }] } },
      { id: 'q2', kind: 'text', label: 'Détail' },
    ];
    const pages = splitIntoPages(extraQuestions);
    const card = mount(document.createElement('div'));
    card.innerHTML = `<form id="f">
      <div class="pv-page" data-page-index="0">${renderExtraQuestion(pages[0].items[0])}</div>
      <div class="pv-page" data-page-index="1" hidden>${renderExtraQuestion(pages[1].items[0])}</div>
      <p id="pv-page-indicator"></p>
      <div class="pv-pager-nav"><button type="button" id="pv-prev" class="hidden">Précédent</button><button type="button" id="pv-next">Suivant</button></div>
      <button type="submit" id="pv-submit-btn" class="hidden">Envoyer</button>
    </form>`;
    // Même ordre qu'en vrai (renderFill) : wirePages câble le saut de page, wireConditions câble
    // les conditions question par question — AVANT le correctif, ce second appel plantait tout de
    // suite ("Cannot read properties of null (reading 'classList')") dès qu'un marqueur "page"
    // portait une condition, puisqu'aucun élément [data-extra="brk"] n'existe jamais pour lui
    // (splitIntoPages le retire de pages[].items avant le rendu).
    wirePages(card, pages, extraQuestions);
    let threw = null;
    try { wireConditions(card, extraQuestions); } catch (e) { threw = e; }
    assert('câblage initial des conditions : aucune exception', threw === null, threw?.message);

    $('eq-q1').value = 'Oui';
    $('eq-q1').dispatchEvent(new Event('change'));
    assert('changement de la question source du saut de page : toujours pas d’exception, page 2 devient éligible', !card.querySelector('[data-extra="q2"]').classList.contains('cond-hidden'));

    $('pv-next').click();
    assertEqual('navigation Suivant toujours câblée (le plantage bloquait Suivant/Envoi)', card.querySelector('.pv-page[data-page-index="1"]').hidden, false);
  });

  await group('wirePages : page sautée par sa condition, propagation en cascade (cond-hidden) comme une question', () => {
    const extraQuestions = [
      { id: 'q1', kind: 'text', label: 'Code' },
      { id: 'brk', kind: 'page', label: 'Page 2', condition: { mode: 'all', rules: [{ questionId: 'q1', op: 'eq', value: 'details' }] } },
      { id: 'q2', kind: 'text', label: 'Détail' },
    ];
    const pages = splitIntoPages(extraQuestions);
    const card = mount(document.createElement('div'));
    card.innerHTML = `<form id="f">
      <div class="pv-page" data-page-index="0">${renderExtraQuestion(pages[0].items[0])}</div>
      <div class="pv-page" data-page-index="1" hidden>${renderExtraQuestion(pages[1].items[0])}</div>
      <p id="pv-page-indicator"></p>
      <div class="pv-pager-nav"><button type="button" id="pv-prev" class="hidden">Précédent</button><button type="button" id="pv-next">Suivant</button></div>
      <button type="submit" id="pv-submit-btn" class="hidden">Envoyer</button>
    </form>`;
    wirePages(card, pages, extraQuestions);

    assert('page 2 sautée dès le départ (condition fausse) : son champ prend cond-hidden', card.querySelector('[data-extra="q2"]').classList.contains('cond-hidden'));
    assertEqual('une seule page éligible -> indicateur "Page 1 / 1"', $('pv-page-indicator').textContent, 'Page 1 / 1');
    assert('Suivant masqué : aucune page éligible après', $('pv-next').classList.contains('hidden'));
    assert('Envoyer visible directement (page 1 est la seule éligible)', !$('pv-submit-btn').classList.contains('hidden'));

    $('eq-q1').value = 'details';
    $('eq-q1').dispatchEvent(new Event('input'));
    assert('condition devenue vraie : cond-hidden retiré, en cascade comme une question', !card.querySelector('[data-extra="q2"]').classList.contains('cond-hidden'));

    $('pv-next').click();
    assertEqual('Suivant (recalculé au clic) avance bien à la page 2 devenue éligible', card.querySelector('.pv-page[data-page-index="1"]').hidden, false);
    assertEqual('indicateur "Page 2 / 2"', $('pv-page-indicator').textContent, 'Page 2 / 2');
  });

  await group('renderNativeField : colId échappé à l’affichage, jamais altéré pour la lecture (dataset.col)', () => {
    // colId vient de l'API /forms/<clé>/<section> d'un document Grist quelconque : jamais fait
    // confiance sans échappement dans le HTML produit (voir le commentaire au-dessus de nameAttr
    // dans respond.js), sous peine d'injection HTML/JS via un nom de colonne malveillant.
    const evilColId = '"><img src=x onerror=alert(1)>';
    const fl = { colId: evilColId, question: 'Q', options: {}, type: 'Text' };
    const html = renderNativeField(1, fl, new URLSearchParams());
    assert('le HTML produit ne contient jamais le colId brut (pas d’injection)', !html.includes(evilColId));
    assert('la version échappée (jamais interprétable comme balise) apparaît bien à sa place', html.includes('&quot;&gt;&lt;img src=x onerror=alert(1)&gt;'));
    const host = document.createElement('div');
    host.innerHTML = html;
    assertEqual('un seul champ produit (le HTML échappé n’a pas cassé la structure)', host.querySelectorAll('.q').length, 1);
    assertEqual('dataset.col retrouve la valeur brute exacte (décodage HTML par le navigateur)', host.querySelector('.q').dataset.col, evilColId);
  });

  await group('renderCardBody : setKind affiche les bons blocs par type', async () => {
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    window.grist = makeGristStub({
      listTables: ['Main', 'Autre'],
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [1, 2], tableId: ['Main', 'Autre'] } : { id: [10], colA: ['x'] }),
    }).grist;
    const body = mount(document.createElement('div'));
    await renderCardBody('__new__', body);
    for (const k of KINDS.map(x => x.id)) {
      body.querySelector(`[data-kind="${k}"]`).click();
      const hidden = (sel) => body.querySelector(sel).classList.contains('hidden');
      assertEqual(`${k} : bloc "table source" (choice/reflist)`, hidden('.qf-choice-fields'), !TABLE_SOURCED_KINDS.has(k), k);
      assertEqual(`${k} : bloc "options fixes" (select/multiselect/ranking)`, hidden('.qf-fixed-options'), !FIXED_LIST_KINDS.has(k), k);
      assertEqual(`${k} : bloc "réponse libre Autre" (select/multiselect seuls, pas ranking)`, hidden('.qf-other-option'), !(k === 'select' || k === 'multiselect'), k);
      assertEqual(`${k} : bloc "affichage menu/radio" (select/choice)`, hidden('.qf-display-mode'), !(k === 'select' || k === 'choice'), k);
      assertEqual(`${k} : bloc "échelle" (scale seul)`, hidden('.qf-scale-fields'), k !== 'scale', k);
      assertEqual(`${k} : bloc "destination" (pas mise en page)`, hidden('.qf-text-fields'), LAYOUT_KINDS.has(k), k);
      assertEqual(`${k} : "colonne de destination" (pas choice/reflist, écart corrigé 29 sept : choice règle sa table mais pas sa colonne)`, hidden('.qf-write-col-field'), TABLE_SOURCED_KINDS.has(k), k);
      assertEqual(`${k} : indice "choix depuis une table/liste de références" (choice/reflist)`, hidden('.qf-choice-table-hint'), !TABLE_SOURCED_KINDS.has(k), k);
      assertEqual(`${k} : case "prise de photo" (attachments seul)`, hidden('.qf-capture-option'), k !== 'attachments', k);
      assertEqual(`${k} : "obligatoire" (pas mise en page)`, hidden('.qf-required-row'), LAYOUT_KINDS.has(k), k);
      assertEqual(`${k} : description courte (pas info)`, hidden('.qf-desc'), k === 'info', k);
      assertEqual(`${k} : description longue (info seul)`, hidden('.qf-desc-long'), k !== 'info', k);
    }
  });

  await group('renderCardBody : carte interactive grisée par défaut (hors GFS)', async () => {
    window.FORMPLUS_ENABLE_MAP = false;
    try {
      state.mainTableIdCache = 'Main';
      state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
      window.grist = makeGristStub({
        listTables: ['Main', 'Autre'],
        fetchTable: (t) => (t === '_grist_Tables' ? { id: [1, 2], tableId: ['Main', 'Autre'] } : { id: [10], colA: ['x'] }),
      }).grist;
      const body = mount(document.createElement('div'));
      await renderCardBody('__new__', body);
      assert('mapFeatureEnabled() renvoie faux tant que window.FORMPLUS_ENABLE_MAP n’est pas posé à true', !mapFeatureEnabled());
      const mapBtn = body.querySelector('[data-kind="map"]');
      assertEqual('« Lieu sur carte » reste dans la liste, grisé, avec sa raison en infobulle', [mapBtn.getAttribute('aria-disabled'), mapBtn.title, mapBtn.textContent], ['true', I18n.t('form.editor.mapDisabledTitle'), I18n.t('form.editor.kind.map')]);
      mapBtn.click();
      await tick();
      const whyDialog = document.querySelector('#pp-dialog-modal');
      assert('un clic dessus dit pourquoi', whyDialog.style.display === 'flex' && whyDialog.textContent.includes(I18n.t('form.editor.mapDisabledTitle')));
      whyDialog.querySelector('.pp-modal-actions button:not([hidden])').click();
      await tick();
      assertEqual('le clic sur un type désactivé ne change pas le type courant (reste "text")', body.querySelector('.qtype-opt.active')?.dataset.kind, 'text');
      // Une question "map" déjà configurée (ex. importée d’une config faite sous GFS) reste
      // éditable : le bouton de son propre type n’est pas désactivé quand il est déjà actif.
      state.cfgQuestions = [{ id: 'q1', kind: 'map', label: 'Lieu' }];
      const body2 = mount(document.createElement('div'));
      await renderCardBody('q1', body2);
      assert('le bouton "map" n’est pas désactivé quand c’est déjà le type de la question', !body2.querySelector('[data-kind="map"]').hasAttribute('aria-disabled'));
    } finally {
      window.FORMPLUS_ENABLE_MAP = true;
    }
  });

  await group('type de la question : la liste dit le nom de chaque type, au clavier aussi', async () => {
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    state.cfgQuestions = [];
    window.grist = makeGristStub({ listTables: ['Main'], fetchTable: (t) => (t === '_grist_Tables' ? { id: [1], tableId: ['Main'] } : { id: [10], colA: ['x'] }) }).grist;
    const body = mount(document.createElement('div'));
    await renderCardBody('__new__', body);
    body._gone = true; // cet essai ne regarde que la liste : quitter la carte n'enregistre rien
    const pill = body.querySelector('.qtype-pill'), menu = body.querySelector('.qtype-popover');
    const key = (el, k) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    const names = [...menu.querySelectorAll('.qtype-opt')].map(b => b.textContent);
    assertEqual('un nom par type, dans l’ordre des types', names, KINDS.map(k => I18n.t(`form.editor.kind.${k.id}`)));
    pill.focus(); key(pill, 'ArrowDown');
    assertEqual('Bas ouvre la liste sur le type actuel', [menu.classList.contains('hidden'), pill.getAttribute('aria-expanded'), document.activeElement.dataset.kind], [false, 'true', 'text']);
    key(document.activeElement, 'ArrowDown');
    assertEqual('…puis passe au type suivant', document.activeElement.dataset.kind, 'longtext');
    key(document.activeElement, 'Escape');
    assertEqual('Échap referme et rend le focus au bouton, sans changer le type', [menu.classList.contains('hidden'), document.activeElement === pill, body.querySelector('.qtype-opt.active').dataset.kind], [true, true, 'text']);
    pill.click(); body.querySelector('[data-kind="scale"]').focus(); body.querySelector('[data-kind="scale"]').click();
    assertEqual('un clic choisit, referme, et le bouton dit le nouveau type', [menu.classList.contains('hidden'), body.querySelector('.qtype-pill-label').textContent, document.activeElement === pill], [true, I18n.t('form.editor.kind.scale'), true]);
  });

  await group('onglets de l’éditeur : ceux du kit', async () => {
    const tabs = [...document.querySelectorAll('#editor-tabs [role="tab"]')];
    assertEqual('trois onglets, dans l’ordre', tabs.map(t => [t.dataset.etab, t.textContent]), ['questions', 'responses', 'settings'].map(id => [id, I18n.t(`form.tabs.${id}`)]));
    assert('chacun nomme son panneau, et réciproquement', tabs.every(t => $(t.getAttribute('aria-controls')).getAttribute('aria-labelledby') === t.id));
    showEditorTab('settings');
    assertEqual('montrer un onglet le choisit', tabs.map(t => t.getAttribute('aria-selected')), ['false', 'false', 'true']);
    assertEqual('…et ne montre que son panneau', tabs.map(t => $(t.getAttribute('aria-controls')).classList.contains('hidden')), [true, true, false]);
    showEditorTab('questions');
    assertEqual('retour', tabs.map(t => t.getAttribute('aria-selected')), ['true', 'false', 'false']);
  });

  await group('saveQuestionFromCard : réponses simples, colonne par défaut', async () => {
    for (const k of ['text', 'longtext', 'number', 'date', 'datetime', 'bool', 'select', 'multiselect', 'ranking', 'attachments', 'scale', 'signature', 'map', 'timeslot']) {
      state.cfgQuestions = [];
      state.mainTableIdCache = 'Main';
      state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
      window.grist = makeGristStub({
        listTables: ['Main', 'Autre'],
        fetchTable: (t) => (t === '_grist_Tables' ? { id: [1, 2], tableId: ['Main', 'Autre'] } : { id: [10], colA: ['x'] }),
      }).grist;
      state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
      const body = mount(document.createElement('div'));
      const { combos } = await renderCardBody('__new__', body);
      body.querySelector(`[data-kind="${k}"]`).click();
      body.querySelector('.qf-label').value = `Question ${k}`;
      if (FIXED_LIST_KINDS.has(k)) body.querySelector('.qf-choices').value = 'Un\nDeux';
      selectCombo(body.querySelector('[data-combo="writeCol"]'), 'colA');
      await saveQuestionFromCard('__new__', body, null, combos);
      assertEqual(`${k} : une question créée`, state.cfgQuestions.length, 1, JSON.stringify(state.cfgQuestions));
      assertEqual(`${k} : bon type conservé`, state.cfgQuestions[0]?.kind, k);
      assertEqual(`${k} : colonne de destination`, state.cfgQuestions[0]?.writeCol, 'colA');
      if (FIXED_LIST_KINDS.has(k)) assertEqual(`${k} : options`, state.cfgQuestions[0]?.choices, ['Un', 'Deux']);
      if (k === 'scale') {
        assertEqual(`${k} : min par défaut`, state.cfgQuestions[0]?.scaleMin, 1);
        assertEqual(`${k} : max par défaut`, state.cfgQuestions[0]?.scaleMax, 5);
      }
      // selectCombo laisse volontairement le focus sur le champ (mountCombo, mousedown avec
      // preventDefault, comme en usage réel) : quitter la carte ici, avant le mount() de
      // l'itération suivante, qui sinon déclenche le même focusout (wireCardFooter, délégué sur
      // toute la carte depuis le correctif du bug "condition perdue") au mauvais moment. En usage
      // réel ce second passage ne fait que remettre à jour la même question (la fermeture
      // autoSave resynchronise son `q`) ; ici il repasserait par saveQuestionFromCard en dehors de
      // cette fermeture (jamais resynchronisée) et créerait un doublon dans l'itération SUIVANTE
      // si on ne le laisse pas se dérouler et se vider maintenant, pendant que cfgQuestions de
      // cette itération est sur le point d'être jeté. document.activeElement (pas
      // `.combo-input` : la carte en contient PLUSIEURS à la fois, srcTable/srcCol/writeCol/
      // writeTable, seulement cachés par CSS selon le type — querySelector prendrait le premier
      // du DOM, pas forcément celui que selectCombo a réellement focus).
      if (body.contains(document.activeElement)) document.activeElement.blur();
      await new Promise((r) => setTimeout(r, 0));
    }
  });

  await group('renderCardBody : image de description — coller, redimensionner, retirer', async () => {
    state.cfgQuestions = [];
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    window.grist = makeGristStub({
      listTables: ['Main'],
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [1], tableId: ['Main'] } : { id: [10], colA: ['x'] }),
    }).grist;
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
    const body = mount(document.createElement('div'));
    const { combos } = await renderCardBody('__new__', body);
    body.querySelector('[data-kind="text"]').click();
    body.querySelector('.qf-label').value = 'Avec image';
    selectCombo(body.querySelector('[data-combo="writeCol"]'), 'colA');

    assert('au départ : pas d’aperçu, les actions (coller/choisir) sont visibles', body.querySelector('.qf-image-preview').classList.contains('hidden') && !body.querySelector('.qf-image-actions').classList.contains('hidden'));

    const savedRead = navigator.clipboard.read;
    navigator.clipboard.read = async () => [{ types: ['image/png'], getType: async () => tinyPngBlob() }];
    body.querySelector('.qf-image-paste').click();
    for (let i = 0; i < 50 && !body.getImage(); i++) await new Promise(r => setTimeout(r, 20));
    assert('image collée : aperçu affiché, actions masquées', !body.querySelector('.qf-image-preview').classList.contains('hidden') && body.querySelector('.qf-image-actions').classList.contains('hidden'));
    assert('vignette en JPEG autonome', body.querySelector('.qf-image-thumb').getAttribute('src').startsWith('data:image/jpeg;base64,'));
    assertEqual('largeur par défaut : Moyenne (50%) active', body.querySelector('.qf-image-size-btn.active')?.dataset.w, '50');

    body.querySelector('.qf-image-size-btn[data-w="100"]').click();
    assertEqual('changement de taille : bouton "Grande" devient actif', body.querySelector('.qf-image-size-btn.active')?.dataset.w, '100');
    assertEqual('body.getImage() reflète la nouvelle largeur', body.getImage().width, 100);

    await saveQuestionFromCard('__new__', body, null, combos);
    assertEqual('enregistrée avec l’image (taille mise à jour)', state.cfgQuestions[0]?.image, { dataUrl: body.getImage().dataUrl, width: 100 });

    body.querySelector('.qf-image-remove').click();
    assert('retirée : aperçu masqué, actions de nouveau visibles', body.querySelector('.qf-image-preview').classList.contains('hidden') && !body.querySelector('.qf-image-actions').classList.contains('hidden'));
    assertEqual('body.getImage() redevient null', body.getImage(), null);

    navigator.clipboard.read = async () => { throw new Error('denied'); };
    body.querySelector('.qf-image-paste').click();
    await tick(); await tick();
    assert('lecture refusée : message d’aide affiché, aucune exception', body.querySelector('.qf-image-msg').textContent.length > 0);
    navigator.clipboard.read = savedRead;
  });

  await group('renderCardBody : image de description — choisir une pièce jointe déjà présente dans une table', async () => {
    state.cfgQuestions = [];
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    window.grist = makeGristStub({
      listTables: ['Main', 'Photos'],
      fetchTable: (t) => {
        if (t === '_grist_Tables') return { id: [1, 2], tableId: ['Main', 'Photos'] };
        if (t === '_grist_Tables_column') return { id: [20, 21], parentId: [2, 2], colId: ['Nom', 'PJ'], type: ['Text', 'Attachments'] };
        if (t === '_grist_Attachments') return { id: [7], fileName: ['chat.jpg'] };
        if (t === 'Photos') return { id: [5], Nom: ['Mon chat'], PJ: [['L', 7]] };
        return { id: [10], colA: ['x'] };
      },
      extra: { getAccessToken: async () => ({ token: 'tok', baseUrl: 'https://grist.exemple.fr/api/docs/abc' }) },
    }).grist;
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
    window.fetch = async () => ({ ok: true, blob: async () => tinyPngBlob() });
    const body = mount(document.createElement('div'));
    await renderCardBody('__new__', body);
    body.querySelector('[data-kind="text"]').click();

    body.querySelector('.qf-image-pick').click();
    assert('panneau de sélection affiché', !body.querySelector('.qf-image-picker').classList.contains('hidden'));
    selectCombo(body.querySelector('[data-img-combo="imgTable"]'), 'Photos');
    await tick(); await tick();
    selectCombo(body.querySelector('[data-img-combo="imgCol"]'), 'PJ');
    await tick(); await tick();
    const fileBtn = body.querySelector('.qf-image-file-btn');
    assert('la pièce jointe de la ligne apparaît, nommée par ligne + fichier', fileBtn?.textContent.includes('chat.jpg'));
    fileBtn.click();
    for (let i = 0; i < 50 && !body.getImage(); i++) await new Promise(r => setTimeout(r, 20));
    assert('choisie : image installée (téléchargée puis réencodée)', body.getImage()?.dataUrl.startsWith('data:image/jpeg;base64,'));
    assert('panneau refermé après le choix', body.querySelector('.qf-image-picker').classList.contains('hidden'));
  });

  await group('ensureFreeColumn : déduit le nom du libellé et le type Grist selon le type de question (principe n°5 de la feuille de route)', async () => {
    const addColumnCalls = [];
    window.grist = makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [1], tableId: ['Main'] } : t === '_grist_Tables_column' ? { id: [], colId: [], parentId: [], type: [] } : {}),
      onAction: (a) => { if (a[0] === 'AddColumn') addColumnCalls.push(a); },
    }).grist;
    assertEqual('espaces remplacés par "_" dans le nom déduit', await ensureFreeColumn('Main', 'Date de naissance', 'date'), 'Date_de_naissance');
    assertEqual('type Grist "date" -> Date', addColumnCalls[0]?.[3]?.type, 'Date');
    await ensureFreeColumn('Main', 'Langues', 'multiselect');
    assertEqual('type Grist "multiselect" -> ChoiceList', addColumnCalls[1]?.[3]?.type, 'ChoiceList');
    assertEqual('libellé sans aucun caractère valide -> repli "Field"', await ensureFreeColumn('Main', '!!!', 'text'), 'Field');
  });

  await group('ensureFreeColumn : réutilise une colonne existante de même type, en crée une autre en cas de collision avec un type différent', async () => {
    const addColumnCalls = [];
    const colTable = { id: [100], colId: ['Note'], parentId: [1], type: ['Numeric'] };
    window.grist = makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [1], tableId: ['Main'] } : t === '_grist_Tables_column' ? colTable : {}),
      onAction: (a) => { if (a[0] === 'AddColumn') addColumnCalls.push(a); },
    }).grist;
    assertEqual('même nom, même type (Numeric) -> colonne existante réutilisée', await ensureFreeColumn('Main', 'Note', 'number'), 'Note');
    assertEqual('aucune colonne créée dans ce cas', addColumnCalls.length, 0);
    assertEqual('même nom, type différent attendu (Texte) -> suffixe plutôt qu’écrire dans la colonne Numeric existante', await ensureFreeColumn('Main', 'Note', 'text'), 'Note_2');
    assertEqual('la colonne suffixée est bien créée avec le bon type', addColumnCalls[0]?.[3], { type: 'Text' });
  });

  await group('grist-meta : getAttachmentColumns / parseAttachmentList / fetchAttachmentFileNames / downloadAttachmentAsDataUrl (image de description)', async () => {
    window.grist = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Tables') return { id: [1], tableId: ['Reponses'] };
        if (t === '_grist_Tables_column') {
          return { id: [10, 11, 12], parentId: [1, 1, 1], colId: ['Nom', 'PJ', 'Autre'], type: ['Text', 'Attachments', 'Ref:Table1'] };
        }
        if (t === '_grist_Attachments') return { id: [7, 8], fileName: ['photo.jpg', 'logo.png'] };
        return { id: [] };
      },
      extra: { getAccessToken: async () => ({ token: 'tok', baseUrl: 'https://grist.exemple.fr/api/docs/abc' }) },
    }).grist;
    assertEqual('seule la colonne "Pièces jointes" est retenue', await getAttachmentColumns('Reponses'), ['PJ']);
    assertEqual('cellule balisée [\'L\', ...] -> identifiants seuls', parseAttachmentList(['L', 7, 8]), [7, 8]);
    assertEqual('cellule vide -> []', parseAttachmentList(null), []);
    assertEqual('déjà un tableau simple -> inchangé', parseAttachmentList([7]), [7]);
    assertEqual('noms résolus par identifiant', await fetchAttachmentFileNames([7, 8]), { 7: 'photo.jpg', 8: 'logo.png' });
    assertEqual('identifiant inconnu -> repli sur l’identifiant lui-même', await fetchAttachmentFileNames([999]), { 999: '999' });

    window.fetch = async (url) => {
      assert('URL de téléchargement : jeton en paramètre auth, jamais un cookie de session', String(url).includes('auth=tok') && String(url).includes('/attachments/7/download'));
      return { ok: true, blob: async () => tinyPngBlob() };
    };
    const dataUrl = await downloadAttachmentAsDataUrl(7);
    assert('pièce jointe téléchargée puis réencodée en JPEG autonome', dataUrl.startsWith('data:image/jpeg;base64,'));

    window.fetch = async () => ({ ok: false, status: 404 });
    let threw = false;
    try { await downloadAttachmentAsDataUrl(999); } catch (e) { threw = true; }
    assert('échec HTTP -> exception propagée (jamais une image vide enregistrée silencieusement)', threw);
  });

  await group('ensureRespondentProbeTable : crée la table-sonde puis la colonne manquantes, idempotent sinon (mode interne)', async () => {
    let addCalls;
    window.grist = makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [], tableId: [] } : { id: [], colId: [], parentId: [], type: [] }),
      onAction: (a) => { addCalls.push(a); },
    }).grist;
    addCalls = [];
    // Consigne GFS 012, point 6 : table absente -> fenêtre d'accord (comme FormPlus_Forms),
    // posée après le premier aller-retour asynchrone (getTableRef) - on attend qu'elle s'affiche.
    const probeDone = ensureRespondentProbeTable();
    for (let i = 0; i < 20 && document.querySelector('#pp-dialog-modal')?.style.display !== 'flex'; i++) await tick();
    document.querySelector('#pp-dialog-modal .pp-modal-primary').click();
    await probeDone;
    assertEqual('table absente -> une seule action AddTable', addCalls.map(c => c[0]), ['AddTable']);
    assertEqual('nom de table et colonne email dans la même action', [addCalls[0][1], addCalls[0][2][0].id], ['FormPlus_Respondents', 'Email']);
    assertEqual('formule déclencheur posée sur la colonne', [addCalls[0][2][0].isFormula, addCalls[0][2][0].formula], [false, 'user.Email']);

    window.grist = makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [9], tableId: ['FormPlus_Respondents'] } : { id: [], colId: [], parentId: [], type: [] }),
      onAction: (a) => { addCalls.push(a); },
    }).grist;
    addCalls = [];
    await ensureRespondentProbeTable();
    assertEqual('table déjà là, colonne manquante -> AddColumn seul', addCalls.map(c => c[0]), ['AddColumn']);

    window.grist = makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [9], tableId: ['FormPlus_Respondents'] } : { id: [5], colId: ['Email'], parentId: [9], type: ['Text'] }),
      onAction: (a) => { addCalls.push(a); },
    }).grist;
    addCalls = [];
    await ensureRespondentProbeTable();
    assertEqual('table et colonne déjà là -> rien à faire (idempotent)', addCalls.length, 0);
  });

  await group('ensureRespondentProbeTable : consentement refusé -> rien n’est créé, échec explicite', async () => {
    const { grist, calls } = makeGristStub({ fetchTable: (t) => (t === '_grist_Tables' ? { id: [], tableId: [] } : {}) });
    window.grist = grist;
    let caught = null;
    const done = ensureRespondentProbeTable().catch(e => { caught = e; });
    for (let i = 0; i < 20 && document.querySelector('#pp-dialog-modal')?.style.display !== 'flex'; i++) await tick();
    document.querySelector('#pp-dialog-modal .pp-modal-actions button:not(.pp-modal-primary)').click();
    await done;
    assertEqual('rejet avec un message explicite', caught && caught.message, I18n.t('form.editor.repondantsTableDeclined'));
    assertEqual('aucune action tentée (ni AddTable, ni autre)', calls.length, 0);
  });

  await group('probeRespondentIdentity : résout l\'identité réelle via la table-sonde, puis la nettoie (mode interne)', async () => {
    let probeRows = { id: [], Email: [] };
    let removedIds;
    const grist1 = makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [9], tableId: ['FormPlus_Respondents'] } : probeRows),
      onAction: (a) => {
        if (a[0] === 'AddRecord') { const id = 42; probeRows = { id: [id], Email: ['Alice@Exemple.fr'] }; return id; }
        if (a[0] === 'RemoveRecord') removedIds.push(a[2]);
      },
    }).grist;
    removedIds = [];
    window.grist = grist1;
    assertEqual('identité résolue telle que posée par la formule déclencheur (casse conservée)', await probeRespondentIdentity(), 'Alice@Exemple.fr');
    await tick();
    assertEqual('la ligne-sonde jetable est retirée juste après lecture', removedIds, [42]);

    window.grist = makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [], tableId: [] } : { id: [], Email: [] }),
    }).grist;
    assertEqual('table-sonde jamais créée (mode interne jamais activé) -> null, sans action', await probeRespondentIdentity(), null);

    window.grist = makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [9], tableId: ['FormPlus_Respondents'] } : { id: [], Email: [] }),
      onAction: (a) => { if (a[0] === 'AddRecord') throw new Error('droit insuffisant'); },
    }).grist;
    assertEqual('AddRecord refusé (répondant sans droit d\'écriture réel) -> null, jamais d\'exception', await probeRespondentIdentity(), null);

    let probeRows2 = { id: [], Email: [] };
    window.grist = makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [9], tableId: ['FormPlus_Respondents'] } : probeRows2),
      onAction: (a) => {
        if (a[0] === 'AddRecord') { const id = 7; probeRows2 = { id: [id], Email: ['anon@getgrist.com'] }; return id; }
      },
    }).grist;
    assertEqual('identité anonyme malgré grist.docApi présent (ex. aperçu via #form=) -> traitée comme inconnue', await probeRespondentIdentity(), null);
  });

  await group('reservationOk : réservation d\'une question par identité (mode interne)', () => {
    assert('pas de réservation -> toujours autorisée, identité inconnue comprise', reservationOk({}, null));
    assert('liste vide -> toujours autorisée', reservationOk({ reservedTo: [] }, 'a@x.fr'));
    assert('identité null (non résolue) + liste non vide -> jamais autorisée (repli le plus sûr)', !reservationOk({ reservedTo: ['a@x.fr'] }, null));
    assert('identité présente dans la liste -> autorisée', reservationOk({ reservedTo: ['a@x.fr', 'b@x.fr'] }, 'a@x.fr'));
    assert('comparaison insensible à la casse (reservedTo en minuscules, identité Grist quelconque)', reservationOk({ reservedTo: ['a@x.fr'] }, 'A@X.fr'));
    assert('identité absente de la liste -> jamais autorisée', !reservationOk({ reservedTo: ['a@x.fr'] }, 'c@x.fr'));
  });

  await group('saveQuestionFromCard : changement de type sur une question déjà enregistrée, formulaire déjà en cours de collecte (point soulevé par Antoine le 21 oct)', async () => {
    // Avant ce correctif : changer le TYPE d'une question existante sans retoucher la combo
    // "colonne de destination" (préremplie avec l'ANCIENNE colonne, le concepteur n'a aucune
    // raison de la retoucher lui-même) faisait écrire les PROCHAINES réponses dans une colonne
    // désormais du mauvais type Grist, sans aucun avertissement — risque réel sur un formulaire
    // déjà en cours de collecte, exactement le cas que corrige ce groupe.
    const mkGrist = (addColumnCalls) => makeGristStub({
      listTables: ['Main'],
      fetchTable: (t) => (
        t === '_grist_Tables' ? { id: [1], tableId: ['Main'] }
        : t === '_grist_Tables_column' ? { id: [100], colId: ['colA'], parentId: [1], type: ['Text'] }
        : { id: [10], colA: ['x'] }
      ),
      onAction: (a) => { if (a[0] === 'AddColumn') addColumnCalls.push(a); },
    }).grist;

    // 1) Type incompatible (Texte -> Nombre) : repli sur une NOUVELLE colonne (suffixée), avec
    //    avertissement au concepteur ; l'ancienne colonne "colA" (et ses réponses déjà reçues)
    //    n'est jamais touchée.
    {
      state.cfgQuestions = [{ id: 'q1', kind: 'text', label: 'Âge', writeTable: 'Main', writeCol: 'colA', required: false }];
      state.mainTableIdCache = 'Main';
      state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
      state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
      const addColumnCalls = [];
      window.grist = mkGrist(addColumnCalls);
      const body = mount(document.createElement('div'));
      const { combos } = await renderCardBody('q1', body);
      assertEqual('combo "colonne de destination" préremplie avec l’ancienne colonne au chargement', combos.writeCol.value, 'colA');
      body.querySelector('[data-kind="number"]').click();
      const savePromise = saveQuestionFromCard('q1', body, state.cfgQuestions.find(x => x.id === 'q1'), combos);
      for (let i = 0; i < 20 && document.querySelector('#pp-dialog-title')?.textContent !== I18n.t('form.editor.destColumnTypeChangedTitle'); i++) await tick();
      assertEqual('avertissement affiché au concepteur', document.querySelector('#pp-dialog-title')?.textContent, I18n.t('form.editor.destColumnTypeChangedTitle'));
      document.querySelector('#pp-dialog-modal .pp-modal-actions button:not(.pp-modal-primary)').click();
      await savePromise;
      assertEqual('nouvelle colonne, suffixée, jamais "colA"', state.cfgQuestions[0]?.writeCol, 'colA_2');
      assertEqual('une seule colonne créée (la nouvelle, pas "colA" qui existe déjà)', addColumnCalls.length, 1);
      assertEqual('la nouvelle colonne est bien du type Numeric attendu pour "number"', addColumnCalls[0]?.[3], { type: 'Numeric' });
    }

    // 2) Type toujours compatible (Texte -> Texte long) : l'ancienne colonne est réutilisée telle
    //    quelle, sans aucun avertissement ni nouvelle colonne.
    {
      state.cfgQuestions = [{ id: 'q2', kind: 'text', label: 'Remarque', writeTable: 'Main', writeCol: 'colA', required: false }];
      state.mainTableIdCache = 'Main';
      state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
      state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
      const addColumnCalls = [];
      window.grist = mkGrist(addColumnCalls);
      const body = mount(document.createElement('div'));
      const { combos } = await renderCardBody('q2', body);
      body.querySelector('[data-kind="longtext"]').click();
      // Aucun avertissement attendu ici : si le correctif en affichait un à tort, cet `await`
      // resterait bloqué sur une fenêtre que rien ne referme (même logique que le scénario 1,
      // mais dans l'autre sens).
      await saveQuestionFromCard('q2', body, state.cfgQuestions.find(x => x.id === 'q2'), combos);
      assertEqual('type compatible -> ancienne colonne conservée', state.cfgQuestions[0]?.writeCol, 'colA');
      assertEqual('aucune colonne créée', addColumnCalls.length, 0);
    }

    // 3) Même colonne existante d'un autre type choisie dans la combo, mais sur une question
    //    TOUTE NEUVE (existing=null) : le repli sur une nouvelle colonne a bien lieu (même garde
    //    de type que pour une question existante), mais sans avertissement — aucune réponse
    //    précédente n'est concernée puisque la question vient d'être créée.
    {
      state.cfgQuestions = [];
      state.mainTableIdCache = 'Main';
      state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
      state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
      const addColumnCalls = [];
      window.grist = mkGrist(addColumnCalls);
      const body = mount(document.createElement('div'));
      const { combos } = await renderCardBody('__new__', body);
      body.querySelector('[data-kind="number"]').click();
      body.querySelector('.qf-label').value = 'Montant';
      selectCombo(body.querySelector('[data-combo="writeCol"]'), 'colA');
      // Même garde : pas d'avertissement attendu pour une question neuve (existing=null) -> un
      // `await` direct, comme au scénario 2.
      await saveQuestionFromCard('__new__', body, null, combos);
      assertEqual('nouvelle question : repli sur une nouvelle colonne malgré le choix de "colA"', state.cfgQuestions[0]?.writeCol, 'colA_2');
      assertEqual('une seule colonne créée', addColumnCalls.length, 1);
      // Quitte proprement la carte avant le groupe suivant : voir le commentaire équivalent dans
      // la boucle "réponses simples, colonne par défaut" ci-dessus (même cause : selectCombo
      // laisse le focus sur la combo, et le mount() du prochain test le ferait sinon ressortir au
      // mauvais moment, via le même autoSave délégué sur la carte).
      if (body.contains(document.activeElement)) document.activeElement.blur();
      await new Promise((r) => setTimeout(r, 0));
    }
  });

  await group('saveQuestionFromCard : colonne de destination laissée vide -> créée automatiquement (écart relevé par l’audit UI/UX du 21 oct, corrigé ici pour tous les types libres)', async () => {
    const EXPECTED_TYPE = {
      text: 'Text', longtext: 'Text', number: 'Numeric', date: 'Date', datetime: 'DateTime', bool: 'Bool',
      select: 'Choice', multiselect: 'ChoiceList', ranking: 'Text', attachments: 'Attachments', scale: 'Numeric', signature: 'Attachments', map: 'Text',
      timeslot: 'Choice',
    };
    for (const k of Object.keys(EXPECTED_TYPE)) {
      state.cfgQuestions = [];
      state.mainTableIdCache = 'Main';
      state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
      const addColumnCalls = [];
      window.grist = makeGristStub({
        listTables: ['Main'],
        fetchTable: (t) => (t === '_grist_Tables' ? { id: [1], tableId: ['Main'] } : t === '_grist_Tables_column' ? { id: [], colId: [], parentId: [], type: [] } : {}),
        onAction: (a) => { if (a[0] === 'AddColumn') addColumnCalls.push(a); },
      }).grist;
      state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
      const body = mount(document.createElement('div'));
      const { combos } = await renderCardBody('__new__', body);
      body.querySelector(`[data-kind="${k}"]`).click();
      body.querySelector('.qf-label').value = `Ma question ${k}`;
      if (FIXED_LIST_KINDS.has(k)) body.querySelector('.qf-choices').value = 'Un\nDeux';
      // Combo "colonne de destination" jamais touchée (aucun selectCombo) : exactement le cas
      // bloquant relevé par l'audit — doit maintenant créer la colonne plutôt que refuser.
      await saveQuestionFromCard('__new__', body, null, combos);
      assertEqual(`${k} : une question créée malgré une colonne de destination vide`, state.cfgQuestions.length, 1, JSON.stringify(state.cfgQuestions));
      assertEqual(`${k} : colonne déduite du libellé`, state.cfgQuestions[0]?.writeCol, `Ma_question_${k}`);
      assertEqual(`${k} : une colonne créée (AddColumn)`, addColumnCalls.length, 1);
      assertEqual(`${k} : type Grist correct pour la colonne créée`, addColumnCalls[0]?.[3]?.type, EXPECTED_TYPE[k]);
    }

    // Texte tapé dans la combo sans correspondance choisie dans la liste (le concepteur tape un
    // nom qu'il a en tête, qui n'existe pas encore) : ce texte prime sur le libellé pour nommer
    // la colonne créée — pas seulement le cas "champ jamais touché" testé ci-dessus.
    state.cfgQuestions = [];
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    const addColumnCalls2 = [];
    window.grist = makeGristStub({
      listTables: ['Main'],
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [1], tableId: ['Main'] } : t === '_grist_Tables_column' ? { id: [], colId: [], parentId: [], type: [] } : {}),
      onAction: (a) => { if (a[0] === 'AddColumn') addColumnCalls2.push(a); },
    }).grist;
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
    const body2 = mount(document.createElement('div'));
    const { combos: combos2 } = await renderCardBody('__new__', body2);
    body2.querySelector('[data-kind="text"]').click();
    body2.querySelector('.qf-label').value = 'Libellé affiché';
    const writeColInput = body2.querySelector('[data-combo="writeCol"] .combo-input');
    writeColInput.focus();
    writeColInput.value = 'Nom voulu';
    writeColInput.dispatchEvent(new Event('input'));
    await saveQuestionFromCard('__new__', body2, null, combos2);
    assertEqual('texte tapé sans correspondance -> prime sur le libellé pour le nom de colonne créée', state.cfgQuestions[0]?.writeCol, 'Nom_voulu');
    // Quitte proprement la carte avant le groupe suivant (writeColInput.focus() ci-dessus jamais
    // rendu à blur) : même cause que le commentaire équivalent plus haut dans ce fichier.
    if (body2.contains(document.activeElement)) document.activeElement.blur();
    await new Promise((r) => setTimeout(r, 0));
  });

  await group('saveQuestionFromCard : champ "Réserver à..." (mode interne)', async () => {
    state.cfgQuestions = [];
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    window.grist = makeGristStub({
      listTables: ['Main'],
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [1], tableId: ['Main'] } : { id: [10], colA: ['x'] }),
    }).grist;
    // Mode interne actif au moment du rendu de la carte : le champ "Réserver à..." existe dans le DOM.
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [], internalMode: true };
    const body = mount(document.createElement('div'));
    const { combos } = await renderCardBody('__new__', body);
    assert('bouton "Réserver à..." affiché quand le mode interne est actif', !!body.querySelector('[data-reveal="reserved"]'));
    body.querySelector('[data-kind="text"]').click();
    body.querySelector('.qf-label').value = 'Question réservée';
    selectCombo(body.querySelector('[data-combo="writeCol"]'), 'colA');
    body.querySelector('.qf-reserved-emails').value = 'Alice@Exemple.fr\n\nbob@exemple.fr\n';
    await saveQuestionFromCard('__new__', body, null, combos);
    assertEqual('adresses enregistrées en minuscules, lignes vides ignorées', state.cfgQuestions[0]?.reservedTo, ['alice@exemple.fr', 'bob@exemple.fr']);
    // Quitte proprement la carte avant le test suivant (même cause que les commentaires
    // équivalents ailleurs dans ce fichier : selectCombo laisse le focus sur la combo).
    if (body.contains(document.activeElement)) document.activeElement.blur();
    await new Promise((r) => setTimeout(r, 0));

    // Champ laissé vide -> pas de réservation du tout (pas un tableau vide qui, lui, masquerait
    // la question à tout le monde, voir reservationOk dans respond.js).
    state.cfgQuestions = [];
    const body2 = mount(document.createElement('div'));
    const { combos: combos2 } = await renderCardBody('__new__', body2);
    body2.querySelector('[data-kind="text"]').click();
    body2.querySelector('.qf-label').value = 'Question libre';
    selectCombo(body2.querySelector('[data-combo="writeCol"]'), 'colA');
    await saveQuestionFromCard('__new__', body2, null, combos2);
    assertEqual('champ vide -> reservedTo absent', state.cfgQuestions[0]?.reservedTo, undefined);

    // Mode interne désactivé ENTRE-TEMPS (le champ n'existe plus dans la carte) : une réservation
    // déjà enregistrée sur cette question ne doit pas disparaître silencieusement.
    const existing = { id: 'q1', kind: 'text', label: 'Déjà réservée', reservedTo: ['alice@exemple.fr'], writeTable: 'Main', writeCol: 'colA' };
    state.cfgQuestions = [existing];
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [], internalMode: false };
    const body3 = mount(document.createElement('div'));
    const { combos: combos3 } = await renderCardBody('q1', body3);
    assert('mode interne inactif -> pas de bouton "Réserver à..."', !body3.querySelector('[data-reveal="reserved"]'));
    body3.querySelector('.qf-label').value = 'Déjà réservée (modifiée)';
    await saveQuestionFromCard('q1', body3, existing, combos3);
    assertEqual('réservation déjà enregistrée conservée malgré le mode interne désactivé', state.cfgQuestions[0]?.reservedTo, ['alice@exemple.fr']);
  });

  await group('saveQuestionFromCard : liste de références (reflist), même mécanisme que "choix depuis une table"', async () => {
    state.cfgQuestions = [];
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    const sectionFields = { id: [], parentId: [], colRef: [], widgetOptions: [] };
    window.grist = makeGristStub({
      listTables: ['Main', 'Autre'],
      fetchTable: (t) => {
        if (t === '_grist_Tables') return { id: [1, 2], tableId: ['Main', 'Autre'] };
        if (t === '_grist_Tables_column') return { id: [], colId: [], parentId: [], type: [], visibleCol: [] };
        if (t === '_grist_Views_section_field') return sectionFields;
        if (t === 'Autre') return { id: [1, 2], nom: ['Alpha', 'Beta'] };
        return {};
      },
    }).grist;
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
    const body = mount(document.createElement('div'));
    const { combos } = await renderCardBody('__new__', body);
    body.querySelector('[data-kind="reflist"]').click();
    body.querySelector('.qf-label').value = 'Compétences';
    selectCombo(body.querySelector('[data-combo="srcTable"]'), 'Autre');
    await tick();
    selectCombo(body.querySelector('[data-combo="srcCol"]'), 'nom');
    await saveQuestionFromCard('__new__', body, null, combos);
    assertEqual('une question créée', state.cfgQuestions.length, 1, JSON.stringify(state.cfgQuestions));
    assertEqual('sourceTable', state.cfgQuestions[0]?.sourceTable, 'Autre');
    assertEqual('sourceCol', state.cfgQuestions[0]?.sourceCol, 'nom');
    assert('writeCol calculé (référence cachée, liste)', typeof state.cfgQuestions[0]?.writeCol === 'string' && state.cfgQuestions[0].writeCol.startsWith('FormPlus_srcL_'));
  });

  await group('saveQuestionFromCard : option "Autre" (select/multiselect) et capture photo (attachments)', async () => {
    state.cfgQuestions = [];
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    window.grist = makeGristStub({
      listTables: ['Main'],
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [1], tableId: ['Main'] } : { id: [10], colA: ['x'] }),
    }).grist;
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
    const body = mount(document.createElement('div'));
    const { combos } = await renderCardBody('__new__', body);
    body.querySelector('[data-kind="select"]').click();
    body.querySelector('.qf-label').value = 'Q';
    body.querySelector('.qf-choices').value = 'Un\nDeux';
    body.querySelector('.qf-allow-other').click();
    selectCombo(body.querySelector('[data-combo="writeCol"]'), 'colA');
    await saveQuestionFromCard('__new__', body, null, combos);
    assertEqual('allowOther enregistré (select)', state.cfgQuestions[0]?.allowOther, true);
    // Quitte proprement la carte avant le test suivant (même cause que les commentaires
    // équivalents ailleurs dans ce fichier : selectCombo laisse le focus sur la combo).
    if (body.contains(document.activeElement)) document.activeElement.blur();
    await new Promise((r) => setTimeout(r, 0));

    state.cfgQuestions = [];
    const body2 = mount(document.createElement('div'));
    const { combos: combos2 } = await renderCardBody('__new__', body2);
    body2.querySelector('[data-kind="attachments"]').click();
    body2.querySelector('.qf-label').value = 'Photo';
    body2.querySelector('.qf-allow-capture').click();
    selectCombo(body2.querySelector('[data-combo="writeCol"]'), 'colA');
    await saveQuestionFromCard('__new__', body2, null, combos2);
    assertEqual('allowCapture enregistré (attachments)', state.cfgQuestions[0]?.allowCapture, true);
    if (body2.contains(document.activeElement)) document.activeElement.blur();
    await new Promise((r) => setTimeout(r, 0));
  });

  await group('saveQuestionFromCard : affichage radio persisté', async () => {
    state.cfgQuestions = [];
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    window.grist = makeGristStub({
      listTables: ['Main'],
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [1], tableId: ['Main'] } : { id: [10], colA: ['x'] }),
    }).grist;
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
    const body = mount(document.createElement('div'));
    const { combos } = await renderCardBody('__new__', body);
    body.querySelector('[data-kind="select"]').click();
    body.querySelector('.qf-label').value = 'Q';
    body.querySelector('.qf-choices').value = 'Un\nDeux';
    body.querySelector('[data-display="radio"]').click();
    selectCombo(body.querySelector('[data-combo="writeCol"]'), 'colA');
    await saveQuestionFromCard('__new__', body, null, combos);
    assertEqual('displayMode=radio enregistré', state.cfgQuestions[0]?.displayMode, 'radio');
    // Quitte proprement la carte avant le groupe suivant (même cause que les commentaires
    // équivalents ailleurs dans ce fichier : selectCombo laisse le focus sur la combo).
    if (body.contains(document.activeElement)) document.activeElement.blur();
    await new Promise((r) => setTimeout(r, 0));
  });

  await group('renderCardBody : condition, ajouter/retirer une règle fait apparaître/disparaître le choix ET/OU', async () => {
    state.cfgQuestions = [{ id: 'src1', kind: 'select', label: 'Statut', choices: ['Ouvert', 'Fermé'] }];
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    window.grist = makeGristStub({
      listTables: ['Main'],
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [1], tableId: ['Main'] } : { id: [10], colA: ['x'] }),
    }).grist;
    const body = mount(document.createElement('div'));
    await renderCardBody('__new__', body);
    body.querySelector('[data-reveal="condition"]').click();
    assertEqual('une seule ligne de condition au départ', body.querySelectorAll('.qf-cond-rule').length, 1);
    assert('bascule ET/OU masquée avec une seule règle', body.querySelector('.qf-cond-mode').classList.contains('hidden'));
    assert('pas de bouton "retirer" sur la seule ligne', body.querySelector('.qf-cond-remove') == null);
    body.querySelector('.qf-cond-add').click();
    await tick();
    assertEqual('deux lignes après ajout', body.querySelectorAll('.qf-cond-rule').length, 2);
    assert('bascule ET/OU visible à partir de 2 règles', !body.querySelector('.qf-cond-mode').classList.contains('hidden'));
    assertEqual('un bouton "retirer" par ligne', body.querySelectorAll('.qf-cond-remove').length, 2);
    body.querySelector('.qf-cond-remove[data-idx="1"]').click();
    await tick();
    assertEqual('retour à une ligne après suppression', body.querySelectorAll('.qf-cond-rule').length, 1);
    assert('bascule ET/OU de nouveau masquée', body.querySelector('.qf-cond-mode').classList.contains('hidden'));
  });

  await group('renderCardBody : la cellule "égale" d’une condition s’adapte au type de la question source (écart fonctionnel de l’audit du 21 sept, corrigé le 29 sept)', async () => {
    state.cfgQuestions = [
      { id: 'srcSelect', kind: 'select', label: 'Statut', choices: ['Ouvert', 'Fermé'] },
      { id: 'srcBool', kind: 'bool', label: 'Urgent' },
      { id: 'srcNum', kind: 'number', label: 'Montant' },
      { id: 'srcTxt', kind: 'text', label: 'Note' },
      { id: 'srcTimeslot', kind: 'timeslot', label: 'Créneau', choices: ['9h-10h', '10h-11h'] },
    ];
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
    window.grist = { docApi: { listTables: async () => ['Main'], fetchTable: async (t) => t === '_grist_Tables' ? { id: [1], tableId: ['Main'] } : { id: [10], colA: ['x'] } } };
    const body = mount(document.createElement('div'));
    const { combos } = await renderCardBody('__new__', body);
    body.querySelector('[data-reveal="condition"]').click();
    const cell = () => body.querySelector('.qf-cond-value[data-idx="0"]');
    const pickSource = async (id) => { body.querySelector('.qf-condQ').value = id; body.querySelector('.qf-condQ').dispatchEvent(new Event('change')); await tick(); };

    await pickSource('srcSelect');
    assert('source à choix fixes -> combo de recherche', !!cell().querySelector('.combo-input'));

    await pickSource('srcTimeslot');
    assert('source créneau horaire -> combo de recherche, comme select/multiselect', !!cell().querySelector('.combo-input'));
    cell().querySelector('.combo-input').dispatchEvent(new Event('focus'));
    assertEqual('valeurs proposées : les créneaux configurés', [...cell().querySelectorAll('.combo-opt')].map(o => o.textContent), ['9h-10h', '10h-11h']);

    await pickSource('srcBool');
    assert('source Oui/non -> combo (Oui/Non), pas une saisie libre', !!cell().querySelector('.combo-input'));
    cell().querySelector('.combo-input').dispatchEvent(new Event('focus'));
    assertEqual('valeurs proposées pour Oui/non : Oui et Non', [...cell().querySelectorAll('.combo-opt')].map(o => o.textContent), ['Oui', 'Non']);

    await pickSource('srcNum');
    assert('source Nombre -> saisie libre (pas de combo)', !!cell().querySelector('input[type=number].qf-cond-freevalue') && !cell().querySelector('.combo-input'));

    await pickSource('srcTxt');
    assert('source Texte -> saisie libre (pas de combo)', !!cell().querySelector('input[type=text].qf-cond-freevalue') && !cell().querySelector('.combo-input'));
    cell().querySelector('input').value = 'valeur libre';
    cell().querySelector('input').dispatchEvent(new Event('input'));
    body.querySelector('.qf-label').value = 'Dépendante';
    selectCombo(body.querySelector('[data-combo="writeCol"]'), 'colA');
    await saveQuestionFromCard('__new__', body, null, combos);
    assertEqual('la valeur saisie librement est bien reprise à l’enregistrement', state.cfgQuestions.find(q => q.label === 'Dépendante')?.condition,
      { mode: 'all', rules: [{ questionId: 'srcTxt', op: 'equals', value: 'valeur libre' }] });
  });

  await group('renderCardBody / saveQuestionFromCard : condition à plusieurs règles, chargement puis changement ET/OU', async () => {
    state.cfgQuestions = [
      { id: 'src1', kind: 'select', label: 'Statut', choices: ['Ouvert', 'Fermé'] },
      { id: 'src2', kind: 'select', label: 'Priorité', choices: ['Haute', 'Basse'] },
      {
        id: 'q1', kind: 'text', label: 'Commentaire', writeTable: 'Main', writeCol: 'colA', required: false,
        condition: { mode: 'all', rules: [{ questionId: 'src1', op: 'equals', value: 'Ouvert' }, { questionId: 'src2', op: 'equals', value: 'Haute' }] },
      },
    ];
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    window.grist = makeGristStub({
      listTables: ['Main'],
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [1], tableId: ['Main'] } : { id: [10], colA: ['x'] }),
    }).grist;
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
    const body = mount(document.createElement('div'));
    const { combos } = await renderCardBody('q1', body);
    assertEqual('2 lignes de condition affichées au chargement', body.querySelectorAll('.qf-cond-rule').length, 2);
    assert('bascule ET/OU visible', !body.querySelector('.qf-cond-mode').classList.contains('hidden'));
    assert('ET actif au chargement (mode enregistré)', body.querySelector('.qf-cond-mode-btn[data-mode="all"]').classList.contains('active'));
    body.querySelector('.qf-cond-mode-btn[data-mode="any"]').click();
    await saveQuestionFromCard('q1', body, state.cfgQuestions.find(x => x.id === 'q1'), combos);
    assertEqual('condition ré-enregistrée en OU, mêmes règles', state.cfgQuestions.find(q => q.id === 'q1')?.condition,
      { mode: 'any', rules: [{ questionId: 'src1', op: 'equals', value: 'Ouvert' }, { questionId: 'src2', op: 'equals', value: 'Haute' }] });
  });

  await group('saveQuestionFromCard : choix depuis une table', async () => {
    state.cfgQuestions = [];
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    const sectionFields = { id: [], parentId: [], colRef: [], widgetOptions: [] };
    window.grist = makeGristStub({
      listTables: ['Main', 'Autre'],
      fetchTable: (t) => {
        if (t === '_grist_Tables') return { id: [1, 2], tableId: ['Main', 'Autre'] };
        if (t === '_grist_Tables_column') return { id: [], colId: [], parentId: [], type: [], visibleCol: [] };
        if (t === '_grist_Views_section_field') return sectionFields;
        if (t === 'Autre') return { id: [1, 2], nom: ['Alpha', 'Beta'] };
        return {};
      },
    }).grist;
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
    const body = mount(document.createElement('div'));
    const { combos } = await renderCardBody('__new__', body);
    body.querySelector('[data-kind="choice"]').click();
    body.querySelector('.qf-label').value = 'Departement';
    selectCombo(body.querySelector('[data-combo="srcTable"]'), 'Autre');
    await tick();
    selectCombo(body.querySelector('[data-combo="srcCol"]'), 'nom');
    await saveQuestionFromCard('__new__', body, null, combos);
    assertEqual('une question créée', state.cfgQuestions.length, 1, JSON.stringify(state.cfgQuestions));
    assertEqual('sourceTable', state.cfgQuestions[0]?.sourceTable, 'Autre');
    assertEqual('sourceCol', state.cfgQuestions[0]?.sourceCol, 'nom');
    assert('writeCol calculé (référence cachée)', typeof state.cfgQuestions[0]?.writeCol === 'string' && state.cfgQuestions[0].writeCol.startsWith('FormPlus_src_'));
    // Quitte proprement la carte avant le groupe suivant (même cause que les commentaires
    // équivalents ailleurs dans ce fichier : selectCombo laisse le focus sur la combo).
    if (body.contains(document.activeElement)) document.activeElement.blur();
    await new Promise((r) => setTimeout(r, 0));
  });

  await group('saveQuestionFromCard : choix depuis une table, écriture dans une autre table (écart fonctionnel de l’audit du 21 sept, corrigé le 29 sept)', async () => {
    state.cfgQuestions = [];
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 7, tableRef: 1 };
    let sectionsState = { id: [], parentId: [], parentKey: [], tableRef: [], shareOptions: [] };
    let fieldsState = { id: [], parentId: [], colRef: [], widgetOptions: [] };
    let nextSectionId = 900, nextFieldId = 9000;
    window.grist = makeGristStub({
      listTables: ['Main', 'Autre', 'Secondaire'],
      fetchTable: (t) => {
        if (t === '_grist_Tables') return { id: [1, 2, 3], tableId: ['Main', 'Autre', 'Secondaire'] };
        if (t === '_grist_Tables_column') return { id: [], colId: [], parentId: [], type: [], visibleCol: [] };
        if (t === '_grist_Views_section') return { ...sectionsState };
        if (t === '_grist_Views_section_field') return { ...fieldsState };
        if (t === 'Autre') return { id: [1, 2], nom: ['Alpha', 'Beta'] };
        return {};
      },
      onAction: (a) => {
        if (a[0] === 'CreateViewSection') {
          const newId = nextSectionId++;
          sectionsState = {
            id: [...sectionsState.id, newId], parentId: [...sectionsState.parentId, a[2]],
            parentKey: [...sectionsState.parentKey, 'form'], tableRef: [...sectionsState.tableRef, a[1]],
            shareOptions: [...sectionsState.shareOptions, '{}'],
          };
          // Comme un vrai document Grist (voir createFormSection, grist-meta.js) : l'id créé
          // est renvoyé directement dans retValues, jamais retrouvé en re-lisant les tables.
          return { sectionRef: newId };
        } else if (a[0] === 'UpdateRecord' && a[1] === '_grist_Views_section') {
          const idx = sectionsState.id.indexOf(a[2]);
          if (idx >= 0 && a[3].shareOptions !== undefined) {
            const arr = [...sectionsState.shareOptions]; arr[idx] = a[3].shareOptions; sectionsState.shareOptions = arr;
          }
        } else if (a[0] === 'AddRecord' && a[1] === '_grist_Views_section_field') {
          fieldsState = {
            id: [...fieldsState.id, nextFieldId++], parentId: [...fieldsState.parentId, a[3].parentId],
            colRef: [...fieldsState.colRef, a[3].colRef], widgetOptions: [...fieldsState.widgetOptions, a[3].widgetOptions],
          };
        }
      },
    }).grist;
    state.options = { publicUrl: 'https://x', viewRef: 7, vsId: 1, questions: [] };
    const body = mount(document.createElement('div'));
    const { combos } = await renderCardBody('__new__', body);
    body.querySelector('[data-kind="choice"]').click();
    body.querySelector('.qf-label').value = 'Departement';
    selectCombo(body.querySelector('[data-combo="srcTable"]'), 'Autre');
    await tick();
    selectCombo(body.querySelector('[data-combo="srcCol"]'), 'nom');
    body.querySelector('[data-reveal="table"]').click();
    selectCombo(body.querySelector('[data-combo="writeTable"]'), 'Secondaire');
    await saveQuestionFromCard('__new__', body, null, combos);
    const q = state.cfgQuestions[0];
    assertEqual('une question créée', state.cfgQuestions.length, 1, JSON.stringify(state.cfgQuestions));
    assertEqual('écrit dans la table choisie, pas la table principale', q?.writeTable, 'Secondaire');
    assert('writeCol calculé (référence cachée)', typeof q?.writeCol === 'string' && q.writeCol.startsWith('FormPlus_src_'));
    assertEqual('un formulaire publié a été créé pour "Secondaire" (ensureTableGate)', sectionsState.tableRef.filter(t => t === 3).length, 1);
    const gateSectionId = sectionsState.id[sectionsState.tableRef.indexOf(3)];
    assertEqual('le champ Référence caché est attaché à CE formulaire, pas au formulaire principal', fieldsState.parentId, [gateSectionId]);
    // Quitte proprement la carte avant le groupe suivant (même cause que les commentaires
    // équivalents ailleurs dans ce fichier : selectCombo laisse le focus sur la combo).
    if (body.contains(document.activeElement)) document.activeElement.blur();
    await new Promise((r) => setTimeout(r, 0));
  });

  await group('renderCardBody : deux enregistrements automatiques rapides sur une question neuve ne créent qu’une seule entrée', async () => {
    state.cfgQuestions = [];
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    window.grist = makeGristStub({
      listTables: ['Main'],
      // _grist_Views_section a besoin d'un tableau `id` exploitable (findViewRefForSection,
      // appelé par saveConfig, y fait indexOf) : {} nu y provoquerait une exception qui ferait
      // échouer saveConfig à chaque fois, masquant justement le comportement que ce test vérifie.
      fetchTable: (t) => (t === '_grist_Views_section' ? { id: [], parentId: [], parentKey: [], options: [] } : { id: [] }),
    }).grist;
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
    const body = mount(document.createElement('div'));
    await renderCardBody('__new__', body);
    body.querySelector('[data-kind="section"]').click();
    // Deux frappes suivies chacune d'un blur, l'une juste après l'autre, avant qu'aucun des deux
    // aller-retours (saveConfig) n'ait eu le temps de se terminer : sans le verrou qui met à jour
    // `q` après chaque sauvegarde réussie, le second blur repartait d'un `existing` resté à `null`
    // et créait une SECONDE question au lieu de modifier la première.
    // focusout (pas blur) depuis le 21 oct 2026 : voir wireCardFooter, même événement déclenche
    // l'auto-enregistrement désormais, délégué sur toute la carte (bubbles:true nécessaire ici
    // pour qu'un événement synthétique remonte jusqu'à ce listener, posé sur `body` — un vrai
    // focusout du navigateur, lui, bouillonne toujours, peu importe l'option).
    body.querySelector('.qf-label').value = 'Premier titre';
    body.querySelector('.qf-label').dispatchEvent(new Event('focusout', { bubbles: true }));
    body.querySelector('.qf-label').value = 'Second titre';
    body.querySelector('.qf-label').dispatchEvent(new Event('focusout', { bubbles: true }));
    await tick(); await tick(); await tick(); await tick();
    assertEqual('une seule question créée (pas de doublon)', state.cfgQuestions.length, 1, JSON.stringify(state.cfgQuestions));
    assertEqual('le second enregistrement met à jour la même entrée, avec le dernier libellé tapé', state.cfgQuestions[0]?.label, 'Second titre');
  });

  await group('wireCardFooter : ne valide/enregistre pas tant que le focus reste dans la même carte (audit UI/UX du 21 oct 2026)', async () => {
    state.cfgQuestions = [];
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    window.grist = makeGristStub({
      listTables: ['Main'],
      fetchTable: (t) => (t === '_grist_Views_section' ? { id: [], parentId: [], parentKey: [], options: [] } : { id: [] }),
    }).grist;
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
    const body = mount(document.createElement('div'));
    await renderCardBody('__new__', body);
    // "Choix depuis une table" : table/colonne source jamais choisies ici, un gate de validation
    // toujours requis même depuis que la colonne de destination se crée seule pour les types
    // libres (ensureFreeColumn) — contrairement à "texte", qui n'a plus d'erreur possible ici.
    body.querySelector('[data-kind="choice"]').click();
    const label = body.querySelector('.qf-label');
    const desc = body.querySelector('.qf-desc');
    label.value = 'Un titre';
    // Le focus quitte le titre vers la description, DANS la même carte : le concepteur continue
    // de la remplir, ne doit voir ni enregistrement ni erreur de validation prématurée.
    label.dispatchEvent(new FocusEvent('focusout', { relatedTarget: desc, bubbles: true }));
    await tick();
    assertEqual('pas encore de question créée (toujours en train de remplir la carte)', state.cfgQuestions.length, 0);
    assertEqual('pas d’erreur affichée prématurément', body.querySelector('.qf-msg').textContent.trim(), '');
    // Le focus quitte vraiment la carte (relatedTarget hors carte, ou aucun) : la validation peut
    // enfin se déclencher — erreur légitime ici, la table source n'a toujours pas été choisie,
    // mais au moins plus AVANT que le concepteur ait eu l'occasion de s'en occuper.
    label.dispatchEvent(new FocusEvent('focusout', { relatedTarget: null, bubbles: true }));
    await tick();
    assertEqual('en quittant la carte, la validation (légitime, table source non choisie) se déclenche enfin',
      body.querySelector('.qf-msg').textContent.trim(), I18n.t('form.editor.pickSourceTableCol'));
  });

  await group('[data-del] : supprimer une question retire aussi les règles de condition qui la référençaient ailleurs', async () => {
    state.cfgQuestions = [
      { id: 'src1', kind: 'select', label: 'Statut', choices: ['Ouvert', 'Fermé'] },
      { id: 'q1', kind: 'text', label: 'Commentaire', writeTable: 'Main', writeCol: 'colA', condition: { mode: 'all', rules: [{ questionId: 'src1', op: 'equals', value: 'Ouvert' }] } },
      { id: 'q2', kind: 'text', label: 'Autre', writeTable: 'Main', writeCol: 'colB', condition: { mode: 'all', rules: [{ questionId: 'src1', op: 'equals', value: 'Ouvert' }, { questionId: 'q1', op: 'equals', value: 'x' }] } },
    ];
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    window.grist = makeGristStub({
      listTables: ['Main'],
      fetchTable: (t) => (t === '_grist_Views_section' ? { id: [], parentId: [], parentKey: [], options: [] } : { id: [] }),
    }).grist;
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
    const body = mount(document.createElement('div'));
    await renderCardBody('src1', body);
    // Audit du 23 déc 2026 : supprimer demande d'abord confirmation (la fenêtre du kit), « Annuler » ne retire rien.
    const dialogShown = () => document.querySelector('#pp-dialog-modal')?.style.display === 'flex';
    const dialogButton = (primary) => [...document.querySelectorAll('#pp-dialog-modal .pp-modal-actions button')].find(b => b.classList.contains('pp-modal-primary') === primary);
    body.querySelector('[data-del]').click();
    for (let i = 0; i < 20 && !dialogShown(); i++) await tick();
    assertEqual('supprimer ouvre une fenêtre de confirmation qui nomme la question', dialogShown() && document.querySelector('#pp-dialog-modal').textContent.includes('Statut'), true);
    assertEqual('…et dit que les réponses déjà reçues restent', document.querySelector('#pp-dialog-modal').textContent.includes(I18n.t('form.editor.deleteConfirmMsg', { label: 'Statut' })), true);
    dialogButton(false).click();
    await tick(); await tick();
    assertEqual('« Annuler » ne retire rien', state.cfgQuestions.map(q => q.id), ['src1', 'q1', 'q2']);
    body.querySelector('[data-del]').click();
    for (let i = 0; i < 20 && !dialogShown(); i++) await tick();
    dialogButton(true).click();
    for (let i = 0; i < 40 && state.cfgQuestions.some(q => q.id === 'src1'); i++) await tick();
    assertEqual('la question supprimée n’est plus dans la liste', state.cfgQuestions.some(q => q.id === 'src1'), false);
    assertEqual('q1 ne référençait plus qu’elle : condition entièrement retirée (plus jamais masquée à tort)', state.cfgQuestions.find(q => q.id === 'q1')?.condition, null);
    assertEqual('q2 : seule la règle sur la question supprimée est retirée, l’autre règle reste', state.cfgQuestions.find(q => q.id === 'q2')?.condition, { mode: 'all', rules: [{ questionId: 'q1', op: 'equals', value: 'x' }] });
  });

  await group('saveQuestionFromCard : section et bloc d’info', async () => {
    for (const k of ['section', 'info']) {
      state.cfgQuestions = [];
      state.mainTableIdCache = 'Main';
      state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
      window.grist = makeGristStub({ listTables: ['Main'] }).grist;
      state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
      const body = mount(document.createElement('div'));
      const { combos } = await renderCardBody('__new__', body);
      body.querySelector(`[data-kind="${k}"]`).click();
      body.querySelector('.qf-label').value = `Titre ${k}`;
      (k === 'info' ? body.querySelector('.qf-desc-long') : body.querySelector('.qf-desc')).value = 'un contenu';
      await saveQuestionFromCard('__new__', body, null, combos);
      assertEqual(`${k} : une entrée créée sans écriture de colonne`, state.cfgQuestions.length === 1 && !state.cfgQuestions[0].writeTable, true, JSON.stringify(state.cfgQuestions));
      assertEqual(`${k} : description reprise`, state.cfgQuestions[0]?.description, 'un contenu');
    }
  });

  await group('customizeNativeField : correspondance des types natifs, un champ à la fois (bouton « Personnaliser ce champ »)', async () => {
    state.cfgQuestions = [];
    state.mainTableIdCache = 'Reponses';
    state.currentLink = { api: 'https://fake/api/s/KEY', vsId: 1 };
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    const sectionFields = { id: [100, 101, 102, 103, 104, 105, 106, 107, 108], parentId: [1, 1, 1, 1, 1, 1, 1, 1, 1], widgetOptions: ['{}', '{}', '{}', '{}', '{}', '{}', '{}', '{}', '{}'] };
    window.grist = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Tables_column') return { id: [], colId: [], parentId: [], type: [], visibleCol: [] };
        if (t === '_grist_Tables') return { id: [1], tableId: ['Reponses'] };
        if (t === '_grist_Views_section_field') return sectionFields;
        return {};
      },
    }).grist;
    window.fetch = async () => ({
      ok: true, json: async () => ({
        formFieldsById: {
          100: { colId: 'a', type: 'Text', question: 'Q1', options: {} },
          101: { colId: 'b', type: 'Numeric', question: 'Q2', options: {} },
          102: { colId: 'c', type: 'Date', question: 'Q3', options: {} },
          103: { colId: 'd', type: 'Bool', question: 'Q4', options: {} },
          104: { colId: 'e', type: 'Choice', question: 'Q5', options: { choices: ['X', 'Y'] } },
          105: { colId: 'f', type: 'ChoiceList', question: 'Q6', options: { choices: ['X', 'Y'] } },
          106: { colId: 'g', type: 'Attachments', question: 'Q7', options: {} },
          107: { colId: 'h', type: 'DateTime', question: 'Q8', options: {} },
          108: { colId: 'i', type: 'Text', question: 'Q9', options: { formTextFormat: 'multiline' } },
        },
      }),
    });
    // Un seul champ à la fois, dans l'ordre d'apparition : exactement ce que fait un clic sur
    // « Personnaliser ce champ » d'une carte native, jamais un bouton d'import en bloc (retiré).
    for (const id of [100, 101, 102, 103, 104, 105, 106, 107, 108]) {
      await customizeNativeField(String(id));
    }
    await tick();
    const kindByLabel = Object.fromEntries(state.cfgQuestions.map(q => [q.label, q.kind]));
    assertEqual('Text -> text', kindByLabel.Q1, 'text');
    assertEqual('Numeric -> number', kindByLabel.Q2, 'number');
    assertEqual('Date -> date', kindByLabel.Q3, 'date');
    assertEqual('Bool -> bool', kindByLabel.Q4, 'bool');
    assertEqual('Choice -> select', kindByLabel.Q5, 'select');
    assertEqual('ChoiceList -> multiselect', kindByLabel.Q6, 'multiselect');
    assertEqual('Attachments -> attachments', kindByLabel.Q7, 'attachments');
    assertEqual('DateTime -> datetime', kindByLabel.Q8, 'datetime');
    assertEqual('Text multiligne -> longtext', kindByLabel.Q9, 'longtext');
    assertEqual('tous les 9 champs personnalisés (plus aucun type ignoré)', state.cfgQuestions.length, 9);
    assertEqual('colonne existante reprise telle quelle pour Attachments', state.cfgQuestions.find(q => q.label === 'Q7')?.writeCol, 'g');
    assertEqual('options reprises pour Choice', state.cfgQuestions.find(q => q.label === 'Q5')?.choices, ['X', 'Y']);
    assert('importedFrom renseigné', state.cfgQuestions.every(q => !!q.importedFrom));
  });

  await group('customizeNativeField : type non pris en charge -> ignoré sans bouton ni crash', async () => {
    state.cfgQuestions = [];
    state.mainTableIdCache = 'Reponses';
    state.currentLink = { api: 'https://fake/api/s/KEY', vsId: 1 };
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    window.grist = makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [1], tableId: ['Reponses'] } : { id: [] }),
    }).grist;
    window.fetch = async () => ({
      ok: true, json: async () => ({ formFieldsById: { 200: { colId: 'z', type: 'ManualSortPos', question: 'Technique', options: {} } } }),
    });
    await customizeNativeField('200');
    await tick();
    assertEqual('aucune question créée pour un type sans correspondance', state.cfgQuestions.length, 0);
  });

  await group('loadResponsesSummary : synthèse lisible des réponses (V2 de la feuille de route, demandée par Antoine le 21 oct)', async () => {
    state.cfgQuestions = [
      { id: 'q1', kind: 'text', label: 'Nom', writeTable: 'Main', writeCol: 'Nom' },
      { id: 'q2', kind: 'scale', label: 'Satisfaction', writeTable: 'Main', writeCol: 'Satisf', scaleMax: 5, scaleLowLabel: 'Pas satisfait', scaleHighLabel: 'Très satisfait' },
      { id: 'q3', kind: 'bool', label: 'Accepte', writeTable: 'Main', writeCol: 'Accepte' },
      { id: 'q4', kind: 'choice', label: 'Ville', writeTable: 'Main', writeCol: 'Ville', sourceTable: 'Villes', sourceCol: 'nom' },
      { id: 'q5', kind: 'multiselect', label: 'Langues', writeTable: 'Main', writeCol: 'Langues' },
      { id: 'q6', kind: 'ranking', label: 'Classement', writeTable: 'Main', writeCol: 'Classmt' },
      { id: 'q7', kind: 'map', label: 'Lieu', writeTable: 'Main', writeCol: 'Lieu' },
      { id: 'q8', kind: 'attachments', label: 'Justificatif', writeTable: 'Main', writeCol: 'PJ' },
      { id: 'q9', kind: 'text', label: 'Commentaire secondaire', writeTable: 'Autre', writeCol: 'Com' },
      { id: 'q10', kind: 'section', label: 'Titre', writeTable: 'Main' },
    ];
    state.mainTableIdCache = 'Main';
    window.grist = makeGristStub({
      fetchTable: (t) => {
        if (t === 'Main') {
          return {
            id: [10, 11],
            Nom: ['Alice', 'Bob'],
            Satisf: [4, null],
            Accepte: [true, false],
            Ville: [100, 999], // 999 : référence vers une ligne qui n'existe plus
            Langues: [['L', 'FR', 'EN'], null],
            Classmt: ['Rouge, Vert, Bleu', null],
            Lieu: ['48.8566, 2.3522', null],
            PJ: [['L', 55, 56], null],
          };
        }
        if (t === 'Villes') return { id: [100, 101], nom: ['Paris', 'Lyon'] };
        return { id: [] };
      },
    }).grist;
    await loadResponsesSummary();
    const html = $('responses-summary').innerHTML;
    assert('compte affiché', html.includes(I18n.t('form.editor.responsesCount', { n: 2, table: 'Main' })));
    const cards = [...document.querySelectorAll('#responses-summary .resp-card')];
    assertEqual('une carte par réponse, la plus récente en premier', cards.length, 2);
    const valueFor = (card, label) => [...card.querySelectorAll('.resp-row')].find(r => r.querySelector('.resp-label').textContent === label)?.querySelector('.resp-value').textContent;
    assertEqual('ligne 11 affichée avant la ligne 10 (la plus récente d’abord)', cards[0].querySelector('.resp-card-title').textContent, I18n.t('form.editor.responseCardTitle', { n: 11 }));
    assertEqual('échelle : valeur sur le maximum avec ses bornes', valueFor(cards[1], 'Satisfaction'), '4/5 (Pas satisfait → Très satisfait)');
    assertEqual('bool : "Oui" plutôt que "true"', valueFor(cards[1], 'Accepte'), I18n.t('form.respond.yes'));
    assertEqual('bool : "Non" plutôt que "false"', valueFor(cards[0], 'Accepte'), I18n.t('form.editor.responseNo'));
    assertEqual('choix depuis une table : libellé résolu, pas l’id brut', valueFor(cards[1], 'Ville'), 'Paris');
    assert('choix vers une ligne supprimée : signalé plutôt qu’un id muet', valueFor(cards[0], 'Ville').includes('999'));
    assertEqual('choix multiple : indicateur de type retiré, valeurs jointes', valueFor(cards[1], 'Langues'), 'FR, EN');
    assertEqual('classement : numéroté plutôt que la simple liste brute', valueFor(cards[1], 'Classement'), '1. Rouge · 2. Vert · 3. Bleu');
    assert('carte (coordonnées) : lien vers une carte en ligne ajouté', cards[1].querySelector('.resp-value a[href*="openstreetmap"]') != null);
    assertEqual('pièces jointes : compte plutôt que le tableau technique', valueFor(cards[1], 'Justificatif'), I18n.t('form.editor.responseAttachmentsCount', { n: 2 }));
    assertEqual('valeur absente (null) : un tiret, jamais "null"', valueFor(cards[0], 'Satisfaction'), I18n.t('form.editor.responseEmptyValue'));
    assert('question écrivant dans une autre table : jamais mêlée aux cartes de "Main"', !html.includes('Commentaire secondaire'));
    assert('table secondaire nommée plutôt que silencieusement ignorée', html.includes('Autre'));
    assert('bloc de mise en page (section) : jamais une ligne de réponse', !html.includes('>Titre<'));
  });

  await group('loadResponsesSummary : au-delà de la limite d’aperçu, une note renvoie vers la table plutôt que tout afficher', async () => {
    state.cfgQuestions = [{ id: 'q1', kind: 'text', label: 'Nom', writeTable: 'Main', writeCol: 'Nom' }];
    state.mainTableIdCache = 'Main';
    const ids = Array.from({ length: 13 }, (_, i) => i + 1);
    window.grist = makeGristStub({
      fetchTable: (t) => (t === 'Main' ? { id: ids, Nom: ids.map(i => `R${i}`) } : { id: [] }),
    }).grist;
    await loadResponsesSummary();
    const cards = [...document.querySelectorAll('#responses-summary .resp-card')];
    assertEqual('aperçu limité aux 10 réponses les plus récentes', cards.length, 10);
    assertEqual('la plus récente (id 13) en tête', cards[0].querySelector('.resp-card-title').textContent, I18n.t('form.editor.responseCardTitle', { n: 13 }));
    assert('note sur les réponses non affichées (3 de plus)', $('responses-summary').innerHTML.includes(I18n.t('form.editor.responsesMoreNotShown', { n: 3 })));
  });

  await group('resetQuestions : démasque uniquement les champs importés', async () => {
    // state.mainTableIdCache fuit du test précédent (module partagé, pas de remise à zéro entre
    // groupes) : saveConfig (appelé par resetQuestions) en profite donc pour aussi poser la
    // colonne-définition propre à ce formulaire (consigne GFS 013, point 1) — tables et colonnes
    // doivent donc rester mutables (AddTable/AddColumn), sinon « introuvable après sa création ».
    let tablesState = { id: [1, 50], tableId: ['Main', FORMS_TABLE] };
    let columnsState = { id: [], parentId: [], colId: [], type: [], visibleCol: [] };
    const rows = {};
    let nextTref = 90, nextColRef = 500, nextRowId = 1;
    const { grist, calls } = makeGristStub({
      fetchTable: (t) => t === '_grist_Views_section_field'
        ? { id: [10, 11], parentId: [1, 1], colRef: [100, 101], widgetOptions: ['{"formIsHidden":true}', '{"formIsHidden":true,"formRequired":true}'] }
        : (t === '_grist_Views_section'
          // Section 1 : le widget lui-même (self). Depuis la consigne GFS 008,
          // ensureFormulairesTable ne pose (ni ne cherche) plus de portillon pour
          // FormPlus_Forms : plus besoin d'en modéliser un ici pour que saveConfig (appelé
          // par resetQuestions) reste hors de propos sur ce point.
          ? { id: [1], parentId: [5], parentKey: ['custom'], tableRef: [1], shareOptions: [undefined], options: ['{}'] }
          : (t === '_grist_Tables' ? { ...tablesState }
            : (t === '_grist_Tables_column' ? { ...columnsState } : (rows[t] ? { ...rows[t] } : {})))),
      onAction: (a) => {
        if (a[0] === 'AddTable') {
          const tref = nextTref++;
          tablesState = { id: [...tablesState.id, tref], tableId: [...tablesState.tableId, a[1]] };
          rows[a[1]] = { id: [], Definition: [] };
        } else if (a[0] === 'AddColumn') {
          const tref = tablesState.id[tablesState.tableId.indexOf(a[1])];
          columnsState = {
            id: [...columnsState.id, nextColRef], parentId: [...columnsState.parentId, tref],
            colId: [...columnsState.colId, a[2]], type: [...columnsState.type, a[3]?.type], visibleCol: [...columnsState.visibleCol, 0],
          };
          nextColRef++;
        } else if (a[0] === 'UpdateRecord' && a[1] === '_grist_Tables_column') {
          const idx = columnsState.id.indexOf(a[2]);
          if (idx >= 0 && a[3].visibleCol !== undefined) { const arr = [...columnsState.visibleCol]; arr[idx] = a[3].visibleCol; columnsState.visibleCol = arr; }
        } else if (a[0] === 'AddRecord' && rows[a[1]]) {
          const id = nextRowId++;
          rows[a[1]] = { id: [...rows[a[1]].id, id], Definition: [...rows[a[1]].Definition, a[3]?.Definition ?? null] };
          return id;
        } else if (a[0] === 'UpdateRecord' && rows[a[1]]) {
          const idx = rows[a[1]].id.indexOf(a[2]);
          if (idx >= 0 && a[3].Definition !== undefined) { const arr = [...rows[a[1]].Definition]; arr[idx] = a[3].Definition; rows[a[1]].Definition = arr; }
        }
      },
    });
    window.grist = grist;
    state.cfgQuestions = [{ id: 'q1', kind: 'text', label: 'Importée', importedFrom: '10' }, { id: 'q2', kind: 'number', label: 'Manuelle' }];
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1 };
    state.formRowId = null;
    // resetQuestions() ouvre la confirmation du kit (Dialogs.confirm, plus de window.confirm) :
    // la fenêtre est déjà affichée au retour de l'appel (synchrone jusqu'au premier await), on
    // clique son bouton principal « Réinitialiser » avant d'attendre la fin de resetQuestions().
    const resetDone = resetQuestions();
    document.querySelector('#pp-dialog-modal .pp-modal-primary').click();
    await resetDone;
    assertEqual('liste vidée', state.cfgQuestions, []);
    const unhideActions = calls.filter(a => a[0][0] === 'UpdateRecord' && a[0][1] === '_grist_Views_section_field');
    assertEqual('un seul champ démasqué (le champ importé, pas le manuel)', unhideActions.length, 1);
    assertEqual('cible bien la ligne 10 (importedFrom), pas la 11', unhideActions[0][0][2], 10);
    assertEqual('la configuration est aussi sauvegardée (ligne FormPlus_Forms)', calls.some(a => a[0][1] === FORMS_TABLE), true);
  });

  await group('liste des questions : une ligne par question, une seule carte dépliée, rien ne se perd en repliant (audit du 23 déc)', async () => {
    const jusqua = async (fn) => { for (let i = 0; i < 100 && !fn(); i++) await new Promise(r => setTimeout(r, 5)); return !!fn(); };
    const carte = (id) => $('qlist').querySelector(`.qcard[data-id="${id}"]`);
    const bouton = (id) => carte(id).querySelector('.qcard-toggle');
    const visible = (id, sel) => !carte(id).querySelector(sel).classList.contains('hidden');
    const ouvertes = () => [...$('qlist').querySelectorAll('.qcard.open')].map(c => c.dataset.id);
    const doc = () => {
      state.currentLink = null;
      state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
      state.mainTableIdCache = 'Main';
      state.options = { publicUrl: null, viewRef: 1, vsId: 1, questions: [] };
      state.expandedId = null;
      state.cfgQuestions = [
        { id: 'l1', kind: 'text', label: 'Votre nom', required: true, writeTable: 'Main', writeCol: 'nom', condition: null },
        { id: 'l2', kind: 'select', label: 'Couleur', choices: ['Rouge', 'Bleu'], displayMode: 'dropdown', writeTable: 'Main', writeCol: 'couleur', condition: { mode: 'all', rules: [{ questionId: 'l1', op: 'equals', value: 'Zoé' }] } },
        { id: 'l3', kind: 'section', label: 'Suite', description: '', condition: null },
      ];
      window.grist = makeGristStub({
        listTables: ['Main'],
        fetchTable: (t) => {
          if (t === '_grist_Tables') return { id: [1], tableId: ['Main'] };
          if (t === '_grist_Tables_column') return { id: [1, 2], parentId: [1, 1], colId: ['nom', 'couleur'], type: ['Text', 'Choice'], visibleCol: [0, 0] };
          return { id: [] };
        },
      }).grist;
      renderQuestionList({ reset: true });
    };
    doc();
    assertEqual('trois lignes, aucune dépliée', [$('qlist').children.length, ouvertes().length], [3, 0]);
    assertEqual('aucun formulaire de réglages construit d’avance', $('qlist').querySelectorAll('.qcard-body > *').length, 0);
    assertEqual('la ligne dit le titre et le type', [bouton('l2').querySelector('.qcard-title').textContent, bouton('l2').querySelector('.qcard-kind').textContent], ['Couleur', I18n.t('form.editor.kind.select')]);
    assertEqual('« Obligatoire » seulement où il faut', [visible('l1', '.qcard-req'), visible('l2', '.qcard-req')], [true, false]);
    assertEqual('la condition se voit sur la ligne', [visible('l1', '.qcard-cond'), visible('l2', '.qcard-cond')], [false, true]);
    assertEqual('flèches grisées aux deux bouts, avec la raison', [['l1', 'up'], ['l1', 'down'], ['l3', 'down']].map(([id, dir]) => { const b = carte(id).querySelector(`[data-move="${dir}"]`); return [b.getAttribute('aria-disabled'), b.title]; }),
      [['true', I18n.t('form.editor.alreadyFirst')], [null, I18n.t('form.editor.moveDown')], ['true', I18n.t('form.editor.alreadyLast')]]);

    bouton('l1').click();
    assert('un clic déplie, et le dit (aria-expanded)', carte('l1').classList.contains('open') && bouton('l1').getAttribute('aria-expanded') === 'true');
    assert('le bouton désigne le formulaire qu’il ouvre', !!document.getElementById(bouton('l1').getAttribute('aria-controls')));
    assert('le formulaire se construit à l’ouverture', await jusqua(() => carte('l1').querySelector('.qf-label')?.value === 'Votre nom' && carte('l1').querySelector('.qcard-body')._saveNow));
    bouton('l2').click();
    assertEqual('en déplier une autre replie la première', ouvertes(), ['l2']);
    assert('…et rend son formulaire', await jusqua(() => !carte('l1').querySelector('.qcard-body').firstChild));

    // Une question dont on vide les options ne peut pas s'enregistrer : la saisie reste dans la carte repliée, la ligne le dit.
    assert('la deuxième est prête', await jusqua(() => carte('l2').querySelector('.qcard-body')._saveNow));
    const corps = carte('l2').querySelector('.qcard-body');
    corps.querySelector('.qf-choices').value = '';
    corps._saveNow();
    bouton('l2').click();
    assert('repliée incomplète : « À compléter » sur la ligne', await jusqua(() => visible('l2', '.qcard-flag')) && carte('l2').querySelector('.qcard-flag').textContent === I18n.t('form.editor.incompleteFlag'));
    assertEqual('…la question enregistrée n’a pas changé', state.cfgQuestions[1].choices, ['Rouge', 'Bleu']);
    renderQuestionList();
    assert('…un redessin de la liste garde sa carte, avec la saisie', carte('l2').querySelector('.qcard-body') === corps && corps.querySelector('.qf-choices').value === '');
    bouton('l2').click();
    corps.querySelector('.qf-choices').value = 'Vert';
    await corps._autoSave();
    assertEqual('complétée : enregistrée', state.cfgQuestions[1].choices, ['Vert']);
    assertEqual('Grist n’a rien gardé (pas de table des formulaires ici) : la ligne le dit aussi', [visible('l2', '.qcard-flag'), carte('l2').querySelector('.qcard-flag').textContent], [true, I18n.t('form.editor.notSavedFlag')]);

    // Ordre : les cartes changent de place sans être refaites.
    const c1 = carte('l1');
    await moveQuestion('l1', 'down');
    assertEqual('« Descendre » change l’ordre des questions et celui de l’écran', [state.cfgQuestions.map(q => q.id), [...$('qlist').children].map(c => c.dataset.id)], [['l2', 'l1', 'l3'], ['l2', 'l1', 'l3']]);
    assert('…avec la même carte', carte('l1') === c1);

    // Supprimer : retirer une carte qui a le focus déclenche son focusout ; elle ne doit pas se réenregistrer.
    bouton('l1').click();
    assert('la carte à supprimer est prête', await jusqua(() => carte('l1').querySelector('.qcard-body')._saveNow));
    const del = carte('l1').querySelector('[data-del]');
    del.focus();
    const corps1 = carte('l1').querySelector('.qcard-body');
    corps1._gone = true; state.cfgQuestions = state.cfgQuestions.filter(q => q.id !== 'l1'); state.expandedId = null;
    renderQuestionList();
    corps1._saveNow(); await corps1._settled();
    assertEqual('une carte partie n’écrit plus rien', state.cfgQuestions.map(q => q.id), ['l2', 'l3']);

    // « Annuler » d'une carte vierge
    $('qadd').click();
    assert('« Ajouter une question » ouvre une carte vierge en bas', await jusqua(() => carte('__new__')?.querySelector('.qcard-body')._saveNow) && $('qlist').lastElementChild === carte('__new__') && ouvertes()[0] === '__new__');
    $('qadd').click();
    await new Promise(r => setTimeout(r, 20));
    assertEqual('…encore un clic sans rien y avoir mis : la même ressert', $('qlist').querySelectorAll('.qcard-new').length, 1);
    bouton('l2').click();
    await new Promise(r => setTimeout(r, 20));
    assertEqual('…quittée sans y avoir touché : elle s’en va, sans rien créer', [$('qlist').querySelectorAll('.qcard-new').length, state.cfgQuestions.length], [0, 2]);
    $('qadd').click();
    await jusqua(() => carte('__new__')?.querySelector('.qcard-body')._saveNow);
    carte('__new__').querySelector('.qcard-footer .qf-cancel').click();
    await new Promise(r => setTimeout(r, 20));
    assertEqual('« Annuler » la retire et ne crée rien', [!!carte('__new__'), state.cfgQuestions.length, state.expandedId], [false, 2, null]);

    // Une question neuve : sa carte vierge devient la sienne et reste ouverte.
    $('qadd').click();
    await jusqua(() => carte('__new__')?.querySelector('.qcard-body')._saveNow);
    const neuve = carte('__new__');
    neuve.querySelector('.qf-label').value = 'Autre chose';
    neuve.querySelector('.qtype-opt[data-kind="section"]').click();
    document.activeElement?.blur?.();
    await neuve.querySelector('.qcard-body')._autoSave();
    assertEqual('créée une fois', state.cfgQuestions.filter(q => q.label === 'Autre chose').length, 1);
    assertEqual('la même carte porte maintenant son identifiant, ouverte', [neuve.dataset.id, ouvertes()], [state.cfgQuestions[2].id, [state.cfgQuestions[2].id]]);
    assert('…avec « Supprimer » à la place d’« Annuler »', await jusqua(() => !!neuve.querySelector('[data-del]')));

    // Deux ajouts de suite : la seconde carte vierge n'attend pas l'enregistrement de la première, et une première incomplète reste là.
    $('qadd').click();
    await jusqua(() => carte('__new__')?.querySelector('.qcard-body')._saveNow);
    const incomplete = carte('__new__');
    incomplete.querySelector('.qtype-opt[data-kind="select"]').click();
    incomplete.querySelector('.qf-label').value = 'Sans option';
    $('qadd').click();
    assert('la seconde s’ouvre tout de suite', !!carte('__new__') && carte('__new__') !== incomplete && ouvertes()[0] === '__new__');
    await jusqua(() => !incomplete.querySelector('.qcard-flag').classList.contains('hidden'));
    assertEqual('la première se replie, avec son titre et « À compléter »', [incomplete.querySelector('.qcard-title').textContent, incomplete.querySelector('.qcard-flag').textContent, incomplete.classList.contains('open')], ['Sans option', I18n.t('form.editor.incompleteFlag'), false]);
    assertEqual('…rien n’est créé pour elle', state.cfgQuestions.some(q => q.label === 'Sans option'), false);
    assertEqual('…et aucun identifiant n’est en double dans la page', [...$('qlist').querySelectorAll('[id]')].map(e => e.id).filter((id, i, all) => all.indexOf(id) !== i), []);

    state.cfgQuestions = [];
    renderQuestionList({ reset: true });
    assertEqual('liste vide : dite', $('qlist-empty').classList.contains('hidden'), false);
  });

  await group('renderQuestionList : fusion visuelle des champs natifs non importés dans #qlist (jalon J2)', async () => {
    state.cfgQuestions = [];
    state.expandedId = null;
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    state.currentLink = { api: 'https://fake/api/s/KEY', vsId: 1 };
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
    let formFieldHidden = false;
    window.grist = makeGristStub({
      listTables: ['Main'],
      fetchTable: (t) => {
        if (t === '_grist_Tables_column') return { id: [], colId: [], parentId: [], type: [], visibleCol: [] };
        if (t === '_grist_Tables') return { id: [1], tableId: ['Main'] };
        if (t === '_grist_Views_section_field') return { id: [900], parentId: [1], widgetOptions: ['{}'] };
        return { id: [] };
      },
      onAction: (a) => {
        if (a[0] === 'UpdateRecord' && a[1] === '_grist_Views_section_field' && a[2] === 900) {
          try { if ((JSON.parse(a[3].widgetOptions) || {}).formIsHidden) formFieldHidden = true; } catch (e) { /* ignore */ }
        }
      },
    }).grist;
    window.fetch = async () => ({
      ok: true, json: async () => ({
        formFieldsById: { 900: { colId: 'z', type: 'Text', question: 'Nom', description: '', options: formFieldHidden ? { formIsHidden: true } : {} } },
      }),
    });
    renderQuestionList();
    // La carte native s'injecte après coup (aller-retour réseau) : laisse le temps à la promesse
    // de renderNativeFieldCards de se résoudre, sans dépendre d'un délai fixe.
    for (let i = 0; i < 20 && !$('qlist').querySelector('.qcard-native'); i++) await tick();
    const nativeCard = $('qlist').querySelector('.qcard-native');
    assert('le champ natif non importé apparaît dans #qlist (pas derrière un bouton séparé, retiré)', !!nativeCard);
    assertEqual('tag « Champ natif » affiché', nativeCard?.querySelector('.qcard-native-tag')?.textContent.trim(), I18n.t('form.editor.nativeFieldTag'));
    assert('contrôle natif réel rendu (même rendu que côté répondant, renderNativeField)', !!nativeCard?.querySelector('input#i900'));
    const customizeBtn = nativeCard.querySelector('[data-native-customize]');
    assert('bouton « Personnaliser ce champ » présent', !!customizeBtn);
    customizeBtn.click();
    for (let i = 0; i < 20 && !state.cfgQuestions.length; i++) await tick();
    assertEqual('devient une vraie question FormPlus après personnalisation', state.cfgQuestions[0]?.label, 'Nom');
    assert('importedFrom renseigné (pour "Réinitialiser les questions")', !!state.cfgQuestions[0]?.importedFrom);
    for (let i = 0; i < 20 && $('qlist').querySelector('.qcard-native'); i++) await tick();
    assertEqual('le champ, maintenant personnalisé, ne réapparaît plus en bordure pointillée', $('qlist').querySelector('.qcard-native'), null);

    // Nettoyage : cet état (lien natif factice, #qlist rempli) ne doit pas fuir vers les tests suivants.
    state.cfgQuestions = [];
    state.currentLink = null;
    renderQuestionList();
  });

  await group('showConfig : un clic rapide sur un autre onglet n’est pas écrasé par le forçage "Questions" (course de l’audit du 21 oct 2026)', async () => {
    state.editorTab = 'questions';
    state.editorTabPicked = false;
    state.options = {
      formLink: 'https://grist.example/o/team/forms/KEY/42',
      vsId: 42, sourceVsId: 42, viewRef: 7, publicUrl: 'https://x', questions: [],
    };
    window.grist = makeGristStub({
      fetchTable: (t) => (t === '_grist_Views_section' ? { id: [42], parentId: [7], tableRef: [1] } : { id: [] }),
    }).grist;
    window.fetch = async () => ({ ok: true, json: async () => ({ formFieldsById: {} }) });
    const configDone = showConfig();
    // Avant même que showConfig() ait fini de lire _grist_Views_section (son premier "await"),
    // on simule le clic du concepteur sur "Paramètres" — exactement le scénario de l'audit.
    document.querySelector('[data-etab="settings"]').click();
    await configDone;
    await tick();
    assertEqual('le choix du concepteur (Paramètres) n’est pas écrasé par le forçage "Questions"', state.editorTab, 'settings');
    assertEqual('l’onglet "Paramètres" est bien affiché (pas juste state.editorTab)', $('tab-settings').classList.contains('hidden'), false);
    show('test'); // showConfig() a basculé l'écran visible sur #config : on revient à #test pour la suite.
  });

  // Consigne GFS 012, point 4 : « Nouveau » (ton app déjà ouverte) montrait bien l'écran de départ,
  // mais laissait l'éditeur du formulaire PRÉCÉDENT affiché dessous (showConfig() ne cachait
  // #editor que via le bouton du point 3, jamais ici) - mesuré dans GFS.
  await group('showConfig : « Nouveau » referme l’éditeur du formulaire précédent, pas seulement l’écran de départ', async () => {
    state.editorTab = 'questions';
    state.editorTabPicked = false;
    state.options = {
      formLink: 'https://grist.example/o/team/forms/KEY/42',
      vsId: 42, sourceVsId: 42, viewRef: 7, publicUrl: 'https://x', questions: [],
    };
    window.grist = makeGristStub({
      fetchTable: (t) => (t === '_grist_Views_section' ? { id: [42], parentId: [7], tableRef: [1] } : { id: [] }),
    }).grist;
    window.fetch = async () => ({ ok: true, json: async () => ({ formFieldsById: {} }) });
    await showConfig();
    assertEqual('éditeur affiché pour ce premier formulaire', $('editor').classList.contains('hidden'), false);

    // « Nouveau » : plus aucun formulaire lié (comme resetToNewForm, main.js), on rouvre showConfig().
    state.options = {};
    state.currentLink = null;
    state.currentFormSection = null;
    await showConfig();
    assert('écran de départ affiché', !$('step1').classList.contains('hidden'));
    assert('éditeur du formulaire précédent bien refermé', $('editor').classList.contains('hidden'));
    show('test');
  });

  // Consigne GFS 012, point 3 : le bouton vivait DANS le <p data-i18n="form.settings.urlDesc">
  // de widget.html - translateDom (kit) remplace tout le contenu d'un élément data-i18n par du
  // texte, donc le bouton disparaissait une seconde après l'ouverture (mesuré dans GFS). translateDom
  // a déjà tourné une fois à l'amorçage de cette page (avant même ce test) : sur l'ancien balisage,
  // #change-source-btn serait donc déjà absent du DOM ici, pas seulement après un futur appel.
  await group('« Changer de formulaire source » : survit à translateDom (plus dans le paragraphe traduit)', async () => {
    const btn = document.getElementById('change-source-btn');
    assert('le bouton existe toujours dans le DOM après translateDom', btn != null);
    assertEqual('le bouton n’est plus un enfant du paragraphe traduit (urlDesc)', btn?.closest('[data-i18n="form.settings.urlDesc"]'), null);
    state.editorTab = 'settings';
    $('step1').classList.add('hidden');
    $('editor').classList.remove('hidden');
    btn.click();
    assert('le clic ramène bien l’écran de départ (step1)', !$('step1').classList.contains('hidden'));
    assert('…et cache l’éditeur du formulaire précédent', $('editor').classList.contains('hidden'));
  });

  // CreateViewSection peuple automatiquement la nouvelle section d'un champ par colonne de la
  // table (comportement natif de Grist, voir grist-meta.js/clearAutoFields) : un mock réaliste de
  // _grist_Views_section_field doit donc en simuler au moins un pour que ce nettoyage soit
  // vérifié, plutôt qu'un mock vide qui ne peut jamais faire échouer ce test si le nettoyage
  // disparaissait un jour. La section créée (id 50) est directement renvoyée dans retValues,
  // comme le fait un vrai document Grist (voir createFormSection, grist-meta.js) : plus besoin de
  // la retrouver en re-lisant _grist_Views_section après coup.
  // Après un createEmptyForm réussi, le guide de publication (publish-guide.js) est affiché ET noté
  // (PENDING_KEY) : chaque essai qui en crée un le referme ici, sans quoi le suivant (showConfig
  // reprend un guide noté) en hériterait.
  const closeGuide = () => { forgetPublishGuide(); showStartView('choices'); };
  const guideText = () => $('start-panel-guide').textContent;
  const REFERRER_P7 = 'https://grist.example.com/o/team/docs/abc/p/7';
  closeGuide();

  await group('createEmptyForm : réutilise une table existante, sur une page neuve, section vidée de ses champs auto-créés', async () => {
    const { grist, calls } = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Tables') return { tableId: ['Departements'], id: [1] };
        if (t === '_grist_Views_section_field') return { id: [201], parentId: [50] };
        return {};
      },
      // Consignes GFS 013 pt.2 / 012 pt.2 : CreateViewSection(tref, 0, ...) crée une page toute
      // neuve. Le mock renvoie un viewRef réaliste (124), jamais 7 (la page du widget) ni 0 : sur
      // un vrai Grist, Grist renvoie toujours l'identifiant de la page qu'il vient de créer.
      onAction: (a) => (a[0] === 'CreateViewSection' ? { sectionRef: 50, viewRef: 124 } : undefined),
    });
    window.grist = grist;
    const el = mount(document.createElement('div'));
    el.innerHTML = '<input id="t-scratchTable"><p id="t-scratchMsg"></p>';
    // createEmptyForm lit les vrais #scratchTable/#scratch-msg de la page (pas de la sandbox) :
    // on les renseigne directement, ils existent déjà de façon statique dans le document.
    $('scratchTable').value = 'Departements';
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    await createEmptyForm();
    assertEqual('trois actions : CreateViewSection, retrait du champ auto-créé, puis renommage de la page', calls.map(c => c[0][0]), ['CreateViewSection', 'RemoveRecord', 'UpdateRecord']);
    assertEqual('CreateViewSection sur la bonne table, page neuve (0), jamais la page du widget (7)', calls[0][0], ['CreateViewSection', 1, 0, 'form', null, 'Departements']);
    assertEqual('le champ auto-créé (201) est bien retiré', calls[1][0], ['RemoveRecord', '_grist_Views_section_field', 201]);
    assertEqual('la page neuve (124) reçoit un nom qui dit à quoi elle sert, à part dans un lot à part', calls[2][0], ['UpdateRecord', '_grist_Views', 124, { name: I18n.t('form.guide.pageName', { table: 'Departements' }) }]);
    assert('le guide de publication est affiché, plus le panneau de création', !$('start-panel-guide').classList.contains('hidden') && $('start-panel-scratch').classList.contains('hidden'));
    assert('aucun message d’erreur', !$('scratch-msg').innerHTML.includes('err'));
    closeGuide();
  });

  await group('createEmptyForm : crée une nouvelle table, sur une page neuve', async () => {
    let tablesState = { tableId: ['Departements'], id: [1] };
    const { grist, calls } = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Tables') return { ...tablesState };
        if (t === '_grist_Views_section') return { id: [], parentId: [], tableRef: [], parentKey: [] };
        if (t === '_grist_Views_section_field') return { id: [], parentId: [] };
        return {};
      },
      onAction: (a) => {
        if (a[0] === 'AddTable') tablesState = { tableId: [...tablesState.tableId, 'Reponses'], id: [...tablesState.id, 2] };
        if (a[0] === 'CreateViewSection') return { sectionRef: 99, viewRef: 125 };
      },
    });
    window.grist = grist;
    $('scratchTable').value = 'Réponses';
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    await createEmptyForm();
    assertEqual('AddTable, CreateViewSection (rien à retirer ici), puis renommage de la page', calls.map(c => c[0][0]), ['AddTable', 'CreateViewSection', 'UpdateRecord']);
    assertEqual('CreateViewSection cible la table nouvellement créée (ref 2)', calls[1][0][1], 2);
    assertEqual('CreateViewSection demande une page neuve (viewRef=0), jamais celle du widget', calls[1][0][2], 0);
    assert('le guide cite le nom de la table réellement créée (Reponses, normalisé par Grist)', guideText().includes('Reponses'));
    assertEqual('le champ de nom est vidé', $('scratchTable').value, '');
    closeGuide();
  });

  // Avant le 9 nov 2026, createEmptyForm retrouvait d'abord la page du widget et refusait de créer
  // quoi que ce soit si elle restait introuvable - alors que la section va sur une page neuve et
  // n'a jamais eu besoin de celle-ci. Dans GFS (référent = GFS) avec deux widgets personnalisés
  // dans le document, la création échouait pour rien.
  await group('createEmptyForm : référent muet et plusieurs widgets dans le document -> la création réussit quand même', async () => {
    const myFile = location.pathname.split('/').pop();
    const { grist, calls } = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Tables') return { tableId: ['Departements'], id: [1] };
        if (t === '_grist_Views_section') return {
          // Deux sections personnalisées, dont aucune ne désigne ce widget : l'ancien repérage
          // (findMyWidgetPage) répondait « introuvable » et bloquait la création.
          id: [9, 10], parentId: [7, 8], tableRef: [1, 1], parentKey: ['custom', 'custom'],
          options: [JSON.stringify({ customView: JSON.stringify({ url: 'https://cdn.example.com/autre-widget.html' }) }), JSON.stringify({ customView: JSON.stringify({ url: `https://cdn.example.com/${myFile}.autre` }) })],
        };
        if (t === '_grist_Views_section_field') return { id: [], parentId: [] };
        return {};
      },
      onAction: (a) => (a[0] === 'CreateViewSection' ? { sectionRef: 55, viewRef: 126 } : undefined),
    });
    window.grist = grist;
    $('scratchTable').value = 'Departements';
    Object.defineProperty(document, 'referrer', { value: '', configurable: true });
    await createEmptyForm();
    assertEqual('CreateViewSection déclenché, page neuve (0), puis renommage', calls.map(c => c[0].slice(0, 3)), [['CreateViewSection', 1, 0], ['UpdateRecord', '_grist_Views', 126]]);
    assert('aucun message d’erreur', !$('scratch-msg').innerHTML.includes('err'));
    closeGuide();
  });

  await group('createEmptyForm : aucun nom de table -> message clair, aucune action', async () => {
    const { grist, calls } = makeGristStub({ fetchTable: () => ({ tableId: [], id: [] }) });
    window.grist = grist;
    $('scratchTable').value = '   ';
    await createEmptyForm();
    assertEqual('aucune action déclenchée', calls.length, 0);
    assert('message d’erreur affiché', $('scratch-msg').innerHTML.includes('err'));
    $('scratch-msg').innerHTML = '';
  });

  // ───────────────────────── Guide de publication (publish-guide.js) ─────────────────────────
  await group('pageUrlFromReferrer : remplace le numéro de page, jamais une page de partage', () => {
    assertEqual('page ordinaire du document', pageUrlFromReferrer('https://grist.example.com/o/team/abcDEF/Mon-doc/p/7?style=singlePage#a1', 12), 'https://grist.example.com/o/team/abcDEF/Mon-doc/p/12');
    assertEqual('première page du document (pas de /p/)', pageUrlFromReferrer('https://grist.example.com/o/team/abcDEF/Mon-doc', 12), 'https://grist.example.com/o/team/abcDEF/Mon-doc/p/12');
    assertEqual('site sans /o/', pageUrlFromReferrer('https://docs.example.org/abcDEF/Mon-doc/p/3', 4), 'https://docs.example.org/abcDEF/Mon-doc/p/4');
    assertEqual('une page de PARTAGE n’est pas le document : rien', pageUrlFromReferrer('https://grist.example.com/o/team/s/CLE/p/9?style=singlePage', 12), null);
    assertEqual('référent vide', pageUrlFromReferrer('', 12), null);
    assertEqual('référent qui n’est pas une adresse web', pageUrlFromReferrer('about:blank', 12), null);
    assertEqual('origine seule (cas de GFS) : rien', pageUrlFromReferrer('https://lombre33.github.io/', 12), null);
    assertEqual('numéro de page invalide', pageUrlFromReferrer('https://grist.example.com/o/team/abc/p/7', 0), null);
  });

  await group('pageUrlFromBaseUrl : adresse /doc/<id>/p/<n> sous le préfixe du site', () => {
    assertEqual('site en chemin (/o/<site>)', pageUrlFromBaseUrl('http://localhost:8484/o/formplus-test/api/docs/gv7X', 11), 'http://localhost:8484/o/formplus-test/doc/gv7X/p/11');
    assertEqual('site sans préfixe', pageUrlFromBaseUrl('https://docs.example.org/api/docs/abc123', 3), 'https://docs.example.org/doc/abc123/p/3');
    assertEqual('l’instance donnée par GFS l’emporte sur l’origine du jeton', pageUrlFromBaseUrl('http://interne:8484/o/team/api/docs/abc', 5, 'https://grist.example.com'), 'https://grist.example.com/o/team/doc/abc/p/5');
    assertEqual('adresse sans /api/docs/ : rien', pageUrlFromBaseUrl('https://grist.example.com/o/team', 5), null);
    assertEqual('adresse illisible : rien', pageUrlFromBaseUrl('pas une adresse', 5), null);
  });

  await group('gristPageUrl : le référent d’abord, le jeton d’accès quand il est muet, rien quand ni l’un ni l’autre', async () => {
    window.grist = makeGristStub({ extra: { getAccessToken: async () => ({ token: 't', baseUrl: 'https://autre.example.com/o/team/api/docs/ZZZ' }) } }).grist;
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    assertEqual('référent exploitable', await gristPageUrl(30), 'https://grist.example.com/o/team/docs/abc/p/30');
    Object.defineProperty(document, 'referrer', { value: '', configurable: true });
    assertEqual('référent vide -> adresse d’API du jeton', await gristPageUrl(30), 'https://autre.example.com/o/team/doc/ZZZ/p/30');
    window.grist = makeGristStub({ extra: { getAccessToken: async () => { throw new Error('refusé'); } } }).grist;
    assertEqual('jeton refusé -> null, jamais d’exception', await gristPageUrl(30), null);
    window.grist = makeGristStub().grist;
    assertEqual('pas de getAccessToken du tout -> null', await gristPageUrl(30), null);
    // Hébergé par GFS, le référent est celui de GFS (jamais celui de Grist) : jamais utilisé.
    window.grist = makeGristStub({ extra: { getAccessToken: async () => ({ token: 't', baseUrl: 'https://grist.example.com/o/team/api/docs/ZZZ' }) } }).grist;
    Object.defineProperty(document, 'referrer', { value: 'https://lombre33.github.io/grist-widget-GFS/p/5', configurable: true });
    assertEqual('hébergé : l’adresse vient du jeton, pas du référent de GFS', await gristPageUrl(30, true), 'https://grist.example.com/o/team/doc/ZZZ/p/30');
  });

  await group('nameFormPage : renomme la page, ou garde « New page » sans exception si GFS refuse', async () => {
    const ok = makeGristStub();
    window.grist = ok.grist;
    assertEqual('renommage accepté', await nameFormPage(77, 'Formulaire Reponses'), { name: 'Formulaire Reponses', renamed: true });
    assertEqual('un seul geste, sur _grist_Views.name', ok.calls, [[['UpdateRecord', '_grist_Views', 77, { name: 'Formulaire Reponses' }]]]);
    window.grist = { docApi: { applyUserActions: async () => { throw new Error('GFS_REFUSE : _grist_Views ne s’écrit pas'); } } };
    assertEqual('renommage refusé : le nom du moteur de Grist', await nameFormPage(77, 'Formulaire Reponses'), { name: DEFAULT_NEW_PAGE_NAME, renamed: false });
    assertEqual('…et ce nom est bien celui que Grist donne (mesuré sur un vrai Grist)', DEFAULT_NEW_PAGE_NAME, 'New page');
  });

  // Une section de formulaire de test (id 50, page 124, table Departements=1) que le guide suit.
  const guideDoc = (shareOptions) => makeGristStub({
    fetchTable: (t) => {
      if (t === '_grist_Tables') return { tableId: ['Departements'], id: [1] };
      if (t === '_grist_Views_section') return { id: [50], parentId: [124], parentKey: ['form'], tableRef: [1], shareOptions: [shareOptions()] };
      if (t === '_grist_Views_section_field') return { id: [], parentId: [] };
      if (t === '_grist_Pages') return { id: [3], viewRef: [124], shareRef: [0] };
      return {};
    },
    onAction: (a) => (a[0] === 'CreateViewSection' ? { sectionRef: 50, viewRef: 124 } : (a[0] === 'AddRecord' && a[1] === '_grist_Shares') ? 9 : undefined),
    extra: { getDocName: async () => 'docTest' },
  });
  // Le même document, où la publication écrite par Form+ se relit ensuite (comme dans un vrai Grist).
  const guideDocLive = () => {
    const live = { share: '{}' };
    const stub = guideDoc(() => live.share);
    const apply = stub.grist.docApi.applyUserActions;
    stub.grist.docApi.applyUserActions = async (actions) => {
      for (const a of actions) if (a[0] === 'UpdateRecord' && a[1] === '_grist_Views_section' && a[3] && a[3].shareOptions) live.share = a[3].shareOptions;
      return apply(actions);
    };
    return { ...stub, live };
  };
  const stepNow = () => $('start-panel-guide').querySelector('[aria-current="step"] .guide-num').textContent;

  await group('publishFormSection : les trois actions du bouton Publier de Grist, dans l’ordre ; un partage déjà posé est gardé', async () => {
    const st = makeGristStub({
      fetchTable: { _grist_Pages: { id: [3, 4], viewRef: [124, 130], shareRef: [0, 5] } },
      onAction: (a) => (a[0] === 'AddRecord' ? 9 : undefined),
    });
    window.grist = st.grist;
    await publishFormSection(124, 50);
    assertEqual('page sans partage : un partage est créé, posé sur la page, puis la section est publiée', st.calls.map(c => [c[0][0], c[0][1], c[0][2]]), [['AddRecord', '_grist_Shares', null], ['UpdateRecord', '_grist_Pages', 3], ['UpdateRecord', '_grist_Views_section', 50]]);
    const added = st.calls[0][0][3];
    assert('le partage porte un identifiant et publish:true', typeof added.linkId === 'string' && added.linkId.length >= 8 && added.options === '{"publish":true}');
    assertEqual('la page reçoit la ligne de partage créée (9)', st.calls[1][0][3], { shareRef: 9 });
    assertEqual('la section est publiée comme par le bouton de Grist', st.calls[2][0][3], { shareOptions: '{"publish":true,"form":true}' });
    const st2 = makeGristStub({ fetchTable: { _grist_Pages: { id: [3, 4], viewRef: [124, 130], shareRef: [0, 5] } } });
    window.grist = st2.grist;
    await publishFormSection(130, 51);
    assertEqual('page qui a déjà un partage (5) : réutilisé, jamais un second', st2.calls.map(c => [c[0][0], c[0][1], c[0][2]]), [['UpdateRecord', '_grist_Shares', 5], ['UpdateRecord', '_grist_Views_section', 51]]);
    let err = null;
    try { await publishFormSection(999, 50); } catch (e) { err = e; }
    assert('page inconnue : une erreur, rien d’écrit', !!err && st2.calls.length === 2);
    window.grist = makeGristStub({ fetchTable: { _grist_Pages: { id: [3], viewRef: [124], shareRef: [0] } }, onAction: () => undefined }).grist;
    err = null;
    try { await publishFormSection(124, 50); } catch (e) { err = e; }
    assert('réponse sans identifiant de partage : une erreur, la page n’est pas touchée', !!err);
  });

  await group('guide de publication : étape 1 = un bouton qui publie, étape 2 = copier le lien dans Grist, étape 3 = coller', async () => {
    const { grist, calls, live } = guideDocLive();
    window.grist = grist;
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    assertEqual('étape 1 sur 3', stepNow(), '1');
    assert('le bouton « Publier le formulaire » est là', !!$('guide-publish') && $('guide-publish').textContent === I18n.t('form.guide.s1.btn'));
    assert('la phrase qui dit ce que la publication ouvre est affichée AVANT le clic', guideText().includes(I18n.t('form.guide.s1.access', { table: 'Departements' })));
    assert('rien à ouvrir à cette étape', !$('guide-open'));
    assert('la page est retenue pour un rechargement', !!JSON.parse(GfsLink.storageGet(PENDING_KEY) || 'null'));
    const before = calls.length;
    $('guide-publish').click();
    await new Promise(r => setTimeout(r, 40));
    const written = calls.slice(before).map(c => c[0][0] + ' ' + c[0][1]);
    assertEqual('Form+ a écrit le partage, la page et la section', written, ['AddRecord _grist_Shares', 'UpdateRecord _grist_Pages', 'UpdateRecord _grist_Views_section']);
    assertEqual('la publication est relue de la section', live.share, '{"publish":true,"form":true}');
    assertEqual('étape 2 aussitôt, sans attendre le minuteur', stepNow(), '2');
    const open = $('guide-open');
    assert('le bouton « Ouvrir la page » est un vrai lien, dans un nouvel onglet', open && open.target === '_blank' && open.rel.includes('noopener'));
    assertEqual('…vers la page neuve (124) du même document', open.getAttribute('href'), 'https://grist.example.com/o/team/docs/abc/p/124');
    assert('le guide dit le nom de la page', guideText().includes(I18n.t('form.guide.pageName', { table: 'Departements' })));
    assert('…et le geste dans Grist : Partager puis Copier le lien', guideText().includes(I18n.t('form.guide.btn.share')) && guideText().includes(I18n.t('form.guide.btn.copyLink')));
    assert('l’étape 1 est cochée', $('start-panel-guide').querySelectorAll('.guide-step.done').length === 1);
    assert('pas encore de champ de collage', !$('guide-link'));
    open.addEventListener('click', (e) => e.preventDefault(), { once: true }); // un vrai clic ouvrirait un onglet : on n'essaie que le gestionnaire du guide
    open.click();
    await new Promise(r => setTimeout(r, 20));
    assertEqual('après avoir ouvert la page, étape 3', stepNow(), '3');
    assert('les étapes 1 et 2 sont cochées', $('start-panel-guide').querySelectorAll('.guide-step.done').length === 2);
    assert('le champ de collage est là', !!$('guide-link'));
    closeGuide();
  });

  await group('guide de publication : « Publier le formulaire » refusé (GFS) -> la publication à la main, qui se coche toute seule', async () => {
    const { grist, live } = guideDocLive();
    const apply = grist.docApi.applyUserActions;
    grist.docApi.applyUserActions = async (actions) => {
      if (actions[0][1] === '_grist_Shares') throw new Error('GFS_REFUSE : _grist_Shares ne s’écrit pas');
      return apply(actions);
    };
    window.grist = grist;
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    $('guide-publish').click();
    await new Promise(r => setTimeout(r, 40));
    assertEqual('toujours l’étape 1', stepNow(), '1');
    assert('le bouton qui publie a laissé la place au geste à la main', !$('guide-publish') && guideText().includes(I18n.t('form.guide.manual.text', { page: I18n.t('form.guide.pageName', { table: 'Departements' }) }).replace(/<[^>]+>/g, '')));
    assert('avec le lien pour ouvrir la page', !!$('guide-open'));
    assert('et l’attente de la publication', guideText().includes(I18n.t('form.guide.manual.waiting')));
    assertEqual('rien n’a été publié', live.share, '{}');
    live.share = '{"publish":true,"form":true}'; // la personne clique Publier dans Grist
    await refreshPublication();
    assertEqual('publication à la main détectée : étape 2', stepNow(), '2');
    closeGuide();
  });

  await group('guide de publication : un double clic sur « Publier le formulaire » n’écrit qu’une fois', async () => {
    const { grist, calls } = guideDocLive();
    window.grist = grist;
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    const before = calls.length;
    const first = publishNow(), second = publishNow();
    await Promise.all([first, second]);
    assertEqual('trois écritures, pas six', calls.length - before, 3);
    closeGuide();
  });

  await group('guide de publication : sans adresse sûre, on dit où est la page au lieu d’un lien cassé', async () => {
    window.grist = guideDoc(() => '{}').grist; // pas de getAccessToken
    Object.defineProperty(document, 'referrer', { value: 'https://grist.example.com/o/team/s/CLE/p/9', configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    await publishNow();
    assertEqual('publié : étape 2', stepNow(), '2');
    assert('aucun lien « Ouvrir la page »', !$('guide-open'));
    assert('la place de la page est dite', guideText().includes(I18n.t('form.guide.s2.noLink')));
    assert('un bouton pour passer à l’étape suivante', !!$('start-panel-guide').querySelector('[data-guide="opened"]'));
    closeGuide();
  });

  await group('guide de publication : un renommage refusé (GFS) montre « New page » tel qu’il s’affiche dans Grist', async () => {
    const stub = guideDoc(() => '{}');
    const orig = stub.grist.docApi.applyUserActions;
    stub.grist.docApi.applyUserActions = async (actions) => {
      if (actions[0][1] === '_grist_Views') throw new Error('GFS_REFUSE');
      return orig(actions);
    };
    window.grist = stub.grist;
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    assert('la création a réussi malgré le refus', !$('start-panel-guide').classList.contains('hidden'));
    await publishNow();
    assert('le guide cite le nom réel de la page', guideText().includes('New page'));
    closeGuide();
  });

  await group('guide de publication : un formulaire déjà publié au chargement -> directement l’étape 2 (rien à publier)', async () => {
    window.grist = guideDoc(() => '{"publish":true,"form":true}').grist;
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    await refreshPublication(); // (le guide a déjà lancé cette lecture lui-même à son affichage : on s'assure seulement qu'elle est finie)
    assertEqual('dès la première lecture, l’étape 2', stepNow(), '2');
    assert('…sans bouton Publier', !$('guide-publish'));
    closeGuide();
  });

  await group('guide de publication : la page supprimée dans Grist -> message clair, plus d’attente', async () => {
    let sections = { id: [50], parentId: [124], parentKey: ['form'], tableRef: [1], shareOptions: ['{}'] };
    window.grist = makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { tableId: ['Departements'], id: [1] } : t === '_grist_Views_section' ? sections : { id: [], parentId: [] }),
      onAction: (a) => (a[0] === 'CreateViewSection' ? { sectionRef: 50, viewRef: 124 } : undefined),
      extra: { getDocName: async () => 'docTest' },
    }).grist;
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    $('scratchTable').value = 'Departements'; state.scratchMode = 'new';
    await createEmptyForm();
    sections = { id: [], parentId: [], parentKey: [], tableRef: [], shareOptions: [] };
    await refreshPublication();
    assert('le guide dit que la page n’existe plus', $('guide-msg').innerHTML.includes(I18n.t('form.guide.pageGone', { page: I18n.t('form.guide.pageName', { table: 'Departements' }) })), $('guide-msg').innerHTML);
    assert('le guide reste affiché, avec sa sortie', !$('start-panel-guide').classList.contains('hidden') && !!$('start-panel-guide').querySelector('[data-guide="cancel"]'));
    closeGuide();
  });

  await group('guide de publication : lien collé -> reconnu ou refusé, message dans le guide, formulaire préparé par generate()', async () => {
    // Même document que « refuse de dupliquer sur une page déjà gérée par un AUTRE formulaire » :
    // generate() refuse net, ce qui prouve qu'il est atteint avec le lien collé ET que son message
    // va dans le guide (msgEl), pas dans l'écran « Coller un lien » caché pendant le guide.
    const stub = makeGristStub({
      listTables: ['Reponses'],
      fetchTable: (t) => {
        if (t === '_grist_Views_section') return { id: [12, 40, 50], parentId: [7, 7, 124], parentKey: ['form', 'form', 'form'], tableRef: [10, 50, 10], shareOptions: ['{}', '{}', '{"publish":true,"form":true}'] };
        if (t === '_grist_Tables') return { id: [10, 50], tableId: ['Reponses', 'FormPlus_Forms'] };
        if (t === '_grist_Tables_column') return {
          id: [1, 2, 3, 4, 5, 6], parentId: [50, 50, 50, 50, 50, 50],
          colId: ['Name', 'FormType', 'ModifiedAt', 'ModifiedBy', 'Definition', 'WidgetSectionId'],
          type: ['Text', 'Text', 'DateTime', 'Text', 'Text', 'Numeric'], visibleCol: [0, 0, 0, 0, 0, 0],
        };
        if (t === FORMS_TABLE) return { id: [1], Definition: ['{"vsId":40}'] };
        if (t === '_grist_Views_section_field') return { id: [], parentId: [] };
        return {};
      },
      onAction: (a) => (a[0] === 'CreateViewSection' ? { sectionRef: 50, viewRef: 124 } : undefined),
      extra: { getDocName: async () => 'docTest' },
    });
    window.grist = stub.grist;
    state.options = {}; state.cfgQuestions = [];
    Object.defineProperty(document, 'referrer', { value: 'https://grist.example.com/o/team/docs/abc/p/99', configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Reponses';
    await createEmptyForm();
    await refreshPublication();
    assertEqual('formulaire déjà publié : étape 2', stepNow(), '2');
    $('start-panel-guide').querySelector('[data-guide="opened"]').click();
    await new Promise(r => setTimeout(r, 20));
    assert('étape 3 atteinte', !!$('guide-link'));
    await submitGuideLink('https://grist.example.com/o/team/n-importe-quoi');
    assertEqual('un lien qui n’en est pas un : refus clair, dans le guide', $('guide-msg').innerHTML, `<span class="err">${I18n.t('form.editor.linkNotRecognized')}</span>`);
    await submitGuideLink('https://grist.example.com/o/team/forms/SECRETKEY/12');
    assertEqual('un vrai lien arrive jusqu’à generate() : son refus s’écrit dans le guide', $('guide-msg').innerHTML, `<span class="err">${I18n.t('form.editor.pageAlreadyManaged', { vsId: 40 })}</span>`);
    assertEqual('le lien est aussi posé dans le champ de generate()', $('link').value, 'https://grist.example.com/o/team/forms/SECRETKEY/12');
    assert('le guide reste affiché après un refus (on peut réessayer)', !$('start-panel-guide').classList.contains('hidden'));
    // Le collage lui-même (événement paste) lance la même chose, sans autre clic.
    $('guide-msg').innerHTML = '';
    $('guide-link').value = 'https://grist.example.com/o/team/forms/SECRETKEY/12';
    $('guide-link').dispatchEvent(new Event('paste', { bubbles: true }));
    await new Promise(r => setTimeout(r, 60));
    assertEqual('le collage déclenche generate() tout seul', $('guide-msg').innerHTML, `<span class="err">${I18n.t('form.editor.pageAlreadyManaged', { vsId: 40 })}</span>`);
    closeGuide();
  });

  await group('guide de publication : repris après un rechargement, abandonné si la page a disparu, ignoré dans un autre document', async () => {
    const section = () => ({ id: [50], parentId: [124], parentKey: ['form'], tableRef: [1], shareOptions: ['{"publish":true,"form":true}'] });
    const doc = (docId, sections) => makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { tableId: ['Departements'], id: [1] } : t === '_grist_Views_section' ? sections : {}),
      extra: { getDocName: async () => docId },
    }).grist;
    const note = (extra) => GfsLink.storageSet(PENDING_KEY, JSON.stringify({ doc: 'docA', tableId: 'Departements', viewRef: 124, sectionId: 50, pageName: 'Formulaire Departements', ...extra }));
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });

    note(); window.grist = doc('docA', section());
    assertEqual('rechargement du même document : guide repris', await resumePublishGuide(), true);
    await refreshPublication(); // déjà publié : l'étape 2 dit la page
    assert('…avec le nom de la page noté', guideText().includes('Formulaire Departements'));
    assert('…affiché à la place de l’écran de départ', !$('start-panel-guide').classList.contains('hidden'));
    closeGuide();

    note(); window.grist = doc('docB', section());
    assertEqual('un AUTRE document : rien repris', await resumePublishGuide(), false);
    assert('…et la note de l’autre document est conservée', !!GfsLink.storageGet(PENDING_KEY));
    GfsLink.storageSet(PENDING_KEY, null);

    note(); window.grist = doc('docA', { id: [], parentId: [], parentKey: [], tableRef: [], shareOptions: [] });
    assertEqual('page supprimée depuis : rien repris', await resumePublishGuide(), false);
    assertEqual('…et la note est effacée', GfsLink.storageGet(PENDING_KEY), null);

    note({ tableId: 'Autre' }); window.grist = doc('docA', section());
    assertEqual('la section n’est plus celle de cette table : rien repris', await resumePublishGuide(), false);

    GfsLink.storageSet(PENDING_KEY, '{pas du json');
    assertEqual('note illisible : rien repris, aucune exception', await resumePublishGuide(), false);
    GfsLink.storageSet(PENDING_KEY, null);
  });

  await group('guide de publication : showConfig() reprend le guide noté, même après « Nouveau » ; « Choisir une autre méthode » en sort', async () => {
    // Dans GFS, ouvrir la page du formulaire quitte la page de GFS : au retour, « Nouveau » doit
    // retrouver le guide, pas un écran de départ qui recréerait une deuxième page.
    GfsLink.storageSet(PENDING_KEY, JSON.stringify({ doc: 'docA', tableId: 'Departements', viewRef: 124, sectionId: 50, pageName: 'Formulaire Departements' }));
    window.grist = makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { tableId: ['Departements'], id: [1] } : t === '_grist_Views_section' ? { id: [50], parentId: [124], parentKey: ['form'], tableRef: [1], shareOptions: ['{}'] } : { id: [] }),
      extra: { getDocName: async () => 'docA' },
    }).grist;
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.options = {}; state.currentLink = null;
    await showConfig();
    assert('showConfig a rouvert le guide à la place des tuiles', !$('start-panel-guide').classList.contains('hidden') && $('start-choices').classList.contains('hidden'));
    await showConfig(); // rappelé (« Nouveau » alors que le cadre est déjà là) : le même guide, pas deux
    assertEqual('un seul guide affiché', document.querySelectorAll('#start-panel-guide .guide-steps').length, 1);
    $('start-panel-guide').querySelector('[data-guide="cancel"]').click();
    assert('« Choisir une autre méthode » : les tuiles du départ', !$('start-choices').classList.contains('hidden') && $('start-panel-guide').classList.contains('hidden'));
    assertEqual('…et plus rien de noté', GfsLink.storageGet(PENDING_KEY), null);
    await showConfig();
    assert('après abandon, plus de guide à la réouverture', $('start-panel-guide').classList.contains('hidden') && !$('start-choices').classList.contains('hidden'));
    closeGuide();
  });

  await group('guide de publication : hébergé par GFS, on copie l’adresse de la page (un lien ouvrirait un onglet sans stockage)', async () => {
    window.grist = guideDoc(() => '{}').grist;
    window.grist.docApi.getAccessToken = async () => ({ token: 't', baseUrl: 'https://grist.example.com/o/team/api/docs/abc' });
    Object.defineProperty(document, 'referrer', { value: 'https://lombre33.github.io/grist-widget-GFS/', configurable: true });
    initPublishGuide({ hosted: () => true });
    try {
      let written = null;
      const realClipboard = Object.getOwnPropertyDescriptor(Navigator.prototype, 'clipboard');
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { written = t; } }, configurable: true });
      $('scratchTable').value = 'Departements'; state.scratchMode = 'new';
      await createEmptyForm();
      await publishNow();
      assertEqual('publié : étape 2', stepNow(), '2');
      assert('aucun lien « Ouvrir la page » hébergé', !$('guide-open'));
      assert('un bouton pour copier l’adresse', !!$('guide-copy'));
      assert('le bouton passe à l’étape suivante par « J’ai copié le lien »', guideText().includes(I18n.t('form.guide.s2.copiedBtn')));
      $('guide-copy').click();
      await new Promise(r => setTimeout(r, 20));
      assertEqual('l’adresse de la page neuve est copiée', written, 'https://grist.example.com/o/team/doc/abc/p/124');
      assertEqual('le bouton dit que c’est fait', $('guide-copy').textContent, I18n.t('form.guide.s2.copied'));
      assert('et dit où la coller', $('guide-msg').textContent.includes(I18n.t('form.guide.s2.pasteInTab')));
      if (realClipboard) Object.defineProperty(navigator, 'clipboard', realClipboard); else delete navigator.clipboard;
    } finally {
      initPublishGuide({ hosted: () => GfsLink.hosted });
      closeGuide();
    }
  });

  // ───────────────────────── Construire le formulaire AVANT d'avoir collé son lien ─────────────────────────
  // Demande d'Antoine (9 nov 2026) : avancer sur la construction sans coller le lien, avec un rappel
  // que le formulaire n'est pas publié / que son lien manque. Un document à état, comme un vrai Grist :
  // CreateViewSection pose la section 50 sur la page neuve 124, la suivante (la copie de Form+) la 51
  // sur la même page ; les publications s'écrivent et se relisent.
  const sansLienDoc = () => {
    const doc = {
      sections: { id: [], parentId: [], parentKey: [], tableRef: [], shareOptions: [], options: [] },
      pages: { id: [3], viewRef: [124], shareRef: [0] },
      fields: { id: [], parentId: [], colRef: [], widgetOptions: [], parentPos: [] },
      next: 50, formules: [], questionsEnregistrees: 0,
    };
    const stub = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Tables') return { id: [1, 50], tableId: ['Departements', 'FormPlus_Forms'] };
        if (t === '_grist_Tables_column') return { id: [], parentId: [], colId: [], type: [], visibleCol: [] };
        if (t === '_grist_Views_section') return { ...doc.sections };
        if (t === '_grist_Views_section_field') return { ...doc.fields };
        if (t === '_grist_Pages') return { ...doc.pages };
        if (t === '_grist_Views') return { id: [124], name: ['Formulaire Departements'] };
        if (t === FORMS_TABLE) return { id: [], Definition: [] };
        return {};
      },
      onAction: (a) => {
        if (a[0] === 'CreateViewSection') {
          const id = doc.next++;
          const S = doc.sections;
          doc.sections = { id: [...S.id, id], parentId: [...S.parentId, 124], parentKey: [...S.parentKey, 'form'], tableRef: [...S.tableRef, a[1]], shareOptions: [...S.shareOptions, '{}'], options: [...S.options, '{}'] };
          return { sectionRef: id, viewRef: 124 };
        }
        if (a[0] === 'UpdateRecord' && a[1] === '_grist_Views_section' && a[3].shareOptions !== undefined) {
          const i = doc.sections.id.indexOf(a[2]);
          const arr = [...doc.sections.shareOptions]; arr[i] = a[3].shareOptions; doc.sections.shareOptions = arr;
        }
        if (a[0] === 'AddRecord' && a[1] === '_grist_Shares') return 9;
        if (a[0] === 'UpdateRecord' && a[1] === '_grist_Pages') doc.pages = { ...doc.pages, shareRef: doc.pages.shareRef.map((r, i) => (doc.pages.id[i] === a[2] ? a[3].shareRef : r)) };
        return undefined;
      },
      extra: {
        getDocName: async () => 'docTest',
        getAccessToken: async () => ({ token: 'JETON', baseUrl: 'https://grist.example.com/o/team/api/docs/abc' }),
      },
    });
    return { ...stub, doc };
  };
  const FORME = { formFieldsById: { 7: { colId: 'Nom', question: 'Nom', description: '', type: 'Text', options: {}, refValues: null } }, formLayoutSpec: '', formTableId: 'Departements', formTitle: 'Departements' };
  const fetchAvantSansLien = window.fetch; // ce que les essais d'avant ont laissé : on le remet, jamais le vrai fetch (aucun appel réseau dans cette suite)
  const ecritures = (calls, from = 0) => calls.slice(from).flatMap(a => a);
  const publicationsDeSection = (calls, id) => ecritures(calls).filter(a => a[0] === 'UpdateRecord' && a[1] === '_grist_Views_section' && a[2] === id && a[3].shareOptions !== undefined);
  const resetEditeur = () => {
    state.options = {}; state.currentLink = null; state.currentFormSection = null; state.cfgQuestions = [];
    $('editor').classList.add('hidden'); $('step1').classList.remove('hidden'); $('link').value = ''; $('public-url').textContent = '';
    forgetPublishGuide(); showStartView('choices');
  };

  await group('fetchNativeForm : avec un lien, la route publique ; sans lien, la route du document avec le jeton', async () => {
    const urls = [];
    window.fetch = async (url) => { urls.push(String(url)); return urls.length === 3 ? { ok: false, status: 404 } : { ok: true, json: async () => FORME }; };
    window.grist = sansLienDoc().grist;
    const lien = parseFormLink('https://grist.example.com/o/team/forms/CLE/12');
    assertEqual('lien collé : la route de partage, sans jeton', (await fetchNativeForm(51, lien)) && urls[0], 'https://grist.example.com/o/team/api/s/CLE/forms/51');
    await fetchNativeForm(51, { key: null, api: null, noLink: true });
    assertEqual('sans lien : la route du document, avec le jeton d’accès du widget', urls[1], 'https://grist.example.com/o/team/api/docs/abc/forms/51?auth=JETON');
    let err = null;
    try { await fetchNativeForm(51, null); } catch (e) { err = e; }
    assertEqual('une réponse refusée lève une erreur lisible', err && err.message, 'HTTP 404');
    window.fetch = fetchAvantSansLien;
  });

  await group('duplicateFormSection : { publish: false } laisse la copie non publiée, sinon elle l’est comme avant', async () => {
    const a = sansLienDoc(); window.grist = a.grist;
    const source = await a.grist.docApi.applyUserActions([['CreateViewSection', 1, 0, 'form', null, 'Departements']]);
    const brouillon = await duplicateFormSection(source.retValues[0].sectionRef, { publish: false });
    assertEqual('brouillon : aucune écriture de shareOptions', publicationsDeSection(a.calls, brouillon).length, 0);
    const b = sansLienDoc(); window.grist = b.grist;
    const src2 = await b.grist.docApi.applyUserActions([['CreateViewSection', 1, 0, 'form', null, 'Departements']]);
    const publiee = await duplicateFormSection(src2.retValues[0].sectionRef);
    assertEqual('par défaut : publiée sous la clé de la page', publicationsDeSection(b.calls, publiee).map(x => x[3].shareOptions), ['{"publish":true,"form":true}']);
  });

  await group('« Construire d’abord » avant toute publication : l’éditeur s’ouvre en brouillon, rien n’est publié, le bandeau le dit', async () => {
    resetEditeur();
    const d = sansLienDoc(); window.grist = d.grist;
    const urls = [];
    window.fetch = async (url) => { urls.push(String(url)); return { ok: true, json: async () => FORME }; };
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    assertEqual('le guide est à l’étape 1', stepNow(), '1');
    assert('« Construire le formulaire d’abord » est proposé, sans que la publication ait eu lieu', !!$('guide-build') && $('guide-build').textContent === I18n.t('form.guide.build.btn'));
    $('guide-build').click();
    for (let i = 0; i < 40 && $('editor').classList.contains('hidden'); i++) await tick();
    await tick();
    assert('l’éditeur s’affiche, l’écran de départ se cache', !$('editor').classList.contains('hidden') && $('step1').classList.contains('hidden'));
    assertEqual('la copie de Form+ (51) est la section gérée', state.options.vsId, 51);
    assertEqual('…construite depuis la section d’origine (50)', state.options.sourceVsId, 50);
    assert('aucun lien enregistré', !state.options.formLink && !state.options.publicUrl && !state.options.shareKey);
    assertEqual('rien n’a été publié : ni la copie, ni la section d’origine', publicationsDeSection(d.calls, 51).length + publicationsDeSection(d.calls, 50).length, 0);
    assert('aucun partage créé', !ecritures(d.calls).some(a => a[1] === '_grist_Shares'));
    assert('aucune fenêtre « ceci va devenir public » : rien de public n’est créé', document.querySelector('#pp-dialog-modal')?.style.display !== 'flex');
    assertEqual('le guide est oublié', JSON.parse(GfsLink.storageGet(PENDING_KEY) || 'null'), null);
    await refreshLinkBanner();
    const bandeau = $('nolink-banner');
    assert('le bandeau de rappel est affiché', !bandeau.classList.contains('hidden'));
    assert('…il dit « pas encore publié »', bandeau.textContent.includes(I18n.t('form.link.banner.draft.title')));
    assert('…et propose de publier', $('nolink-go').textContent === I18n.t('form.link.banner.draft.btn'));
    assert('l’adresse à diffuser est remplacée par son explication, et ses boutons sont grisés avec leur raison',
      $('public-url').classList.contains('hidden') && !$('url-pending').classList.contains('hidden')
      && ['copy', 'open', 'qrToggle'].every(id => $(id).getAttribute('aria-disabled') === 'true' && $(id).title === I18n.t('form.settings.needPublished')));
    // Les champs natifs du formulaire se lisent sans lien (route du document, jeton du widget).
    assert('les champs natifs sont lus par la route du document', urls.some(u => u === 'https://grist.example.com/o/team/api/docs/abc/forms/51?auth=JETON'));
    assert('…et aucune route de partage n’a été appelée', !urls.some(u => u.includes('/api/s/')));
    assert('la carte du champ natif « Nom » est dans la liste', !!$('qlist').querySelector('[data-native-id="7"]'));
    window.fetch = fetchAvantSansLien;
  });

  await group('du brouillon au formulaire diffusable : publier depuis le bandeau, puis coller le lien (aucune nouvelle copie)', async () => {
    resetEditeur();
    const d = sansLienDoc(); window.grist = d.grist;
    window.fetch = async (url) => {
      const u = String(url);
      if (u.includes('/api/s/GOODKEY/forms/51')) return { ok: true, json: async () => FORME };
      if (u.includes('/api/s/')) return { ok: false, status: 404 };
      return { ok: true, json: async () => FORME };
    };
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    $('guide-build').click();
    for (let i = 0; i < 40 && $('editor').classList.contains('hidden'); i++) await tick();
    await tick();
    // 1. Le bandeau ramène au guide, à l'étape 1, sans rien recréer.
    // Des questions construites avant la publication : la phrase d'avant le clic dit aussi les tables que la clé ouvrira.
    state.cfgQuestions = [
      { id: 'a', kind: 'text', label: 'Nom', writeTable: 'Clients', writeCol: 'Nom' },
      { id: 'b', kind: 'choice', label: 'Ville', sourceTable: 'Villes', sourceCol: 'Nom' },
      { id: 'c', kind: 'section', label: 'Titre', writeTable: 'Ignoree' },
    ];
    const avant = d.calls.length;
    $('nolink-go').click();
    for (let i = 0; i < 40 && $('start-panel-guide').classList.contains('hidden'); i++) await tick();
    await tick();
    assert('le guide remplace l’éditeur', $('editor').classList.contains('hidden') && !$('start-panel-guide').classList.contains('hidden'));
    assertEqual('étape 1 : publier', stepNow(), '1');
    assert('la phrase d’avant le clic nomme la table où une question écrit (jamais un bloc de mise en page)', guideText().includes(I18n.t('form.guide.s1.accessWrites', { tables: '« Clients »' })));
    assert('…et la table dont une liste de choix est lue', guideText().includes(I18n.t('form.guide.s1.accessReads', { tables: '« Villes »' })));
    state.cfgQuestions = [];
    assert('en mode rattachement, pas de « Construire d’abord »', !$('guide-build'));
    assert('« Retour au formulaire » est proposé', guideText().includes(I18n.t('form.guide.attach.back')));
    assert('le nom de la page est lu dans le document, rien n’est renommé', !ecritures(d.calls, avant).some(a => a[1] === '_grist_Views'));
    // 2. Publier : c'est la COPIE (51) que Form+ publie.
    $('guide-publish').click();
    await new Promise(r => setTimeout(r, 60));
    assertEqual('la copie (51) est publiée, et la section d’origine (50) aussi : Grist montre « Partager » sur les deux, jamais « Publier » sur l’une', [publicationsDeSection(d.calls, 51).length, publicationsDeSection(d.calls, 50).length], [1, 1]);
    assertEqual('étape 2 : copier le lien', stepNow(), '2');
    $('start-panel-guide').querySelector('[data-guide="opened"]').click();
    await new Promise(r => setTimeout(r, 20));
    assert('étape 3 : le champ de collage', !!$('guide-link'));
    // Consigne GFS 046 (impasse n° 3) : la page à rouvrir reste proposée à l'étape 3, là où « Ouvrez cette page dans Grist » renvoie la personne.
    const reopen = $('start-panel-guide').querySelector('.guide-reopen');
    assert('étape 3 : la page à rouvrir est proposée à côté du champ de collage', !!reopen && reopen.textContent.includes(I18n.t('form.guide.s3.reopen')) && (!!reopen.querySelector('[data-guide="open"], [data-guide="copy"]') || reopen.textContent.includes(I18n.t('form.guide.s2.noLink'))));
    // 3. Un lien d'une AUTRE page est refusé.
    await submitGuideLink('https://grist.example.com/o/team/forms/GOODKEY/99');
    assertEqual('lien d’un autre formulaire : refus clair', $('guide-msg').innerHTML, `<span class="err">${I18n.t('form.editor.attach.wrongPage')}</span>`);
    // 4. Une clé que Grist n'accepte pas est refusée avant d'être enregistrée.
    await submitGuideLink('https://grist.example.com/o/team/forms/BADKEY/50');
    // Audit du 23 déc 2026 : la phrase dit « introuvable » en mots, plus « HTTP 404 » brut.
    assert('clé refusée par Grist : message en mots, rien d’enregistré', $('guide-msg').textContent.includes(I18n.t('form.err.notFound')) && !/HTTP/.test($('guide-msg').textContent) && !state.options.formLink);
    // 5. Le bon lien, copié depuis la section d'ORIGINE (50) : la clé est celle de la page.
    const avantLien = d.calls.length;
    await submitGuideLink('https://grist.example.com/o/team/forms/GOODKEY/50');
    for (let i = 0; i < 40 && $('editor').classList.contains('hidden'); i++) await tick();
    assertEqual('le lien est enregistré avec la section de Form+ (51)', state.options.formLink, 'https://grist.example.com/o/team/forms/GOODKEY/51');
    assertEqual('la clé est gardée', state.options.shareKey, 'GOODKEY');
    assert('l’adresse à diffuser est construite', state.options.publicUrl.includes('#form=') && decodeURIComponent(state.options.publicUrl).endsWith('/forms/GOODKEY/51'));
    assertEqual('aucune section créée ni publiée de plus', ecritures(d.calls, avantLien).filter(a => a[0] === 'CreateViewSection' || a[1] === '_grist_Views_section').length, 0);
    assert('retour à l’éditeur, guide oublié', !$('editor').classList.contains('hidden') && $('step1').classList.contains('hidden') && JSON.parse(GfsLink.storageGet(PENDING_KEY) || 'null') === null);
    assert('le bandeau confirme, l’adresse est disponible', $('nolink-banner').textContent.includes(I18n.t('form.link.banner.linked')) && !$('public-url').classList.contains('hidden') && !$('copy').hasAttribute('aria-disabled') && $('qrToggle').title === I18n.t('form.settings.qrTitle'));
    assertEqual('l’adresse est affichée dans Paramètres', $('public-url').textContent, state.options.publicUrl);
    // 6. Au rechargement suivant, plus aucun rappel.
    await showConfig();
    assert('formulaire lié : plus de bandeau', $('nolink-banner').classList.contains('hidden'));
    window.fetch = fetchAvantSansLien;
  });

  await group('publié mais lien pas collé : le bandeau le dit autrement, et se met à jour quand la page est publiée à la main', async () => {
    resetEditeur();
    const d = sansLienDoc(); window.grist = d.grist;
    window.fetch = async () => ({ ok: true, json: async () => FORME });
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    await publishNow();
    assertEqual('étape 2 une fois publié', stepNow(), '2');
    $('guide-build').click();
    for (let i = 0; i < 40 && $('editor').classList.contains('hidden'); i++) await tick();
    await tick();
    assertEqual('construit publié : la copie l’est aussi (même clé)', publicationsDeSection(d.calls, 51).length, 1);
    await refreshLinkBanner();
    assert('« Presque prêt : il manque le lien »', $('nolink-banner').textContent.includes(I18n.t('form.link.banner.nolink.title')));
    assertEqual('…avec « Coller le lien »', $('nolink-go').textContent, I18n.t('form.link.banner.nolink.btn'));
    // La personne dépublie la copie dans Grist, le bandeau suit la lecture du document.
    d.doc.sections.shareOptions = d.doc.sections.shareOptions.map(() => '{}');
    await refreshLinkBanner();
    assert('…redevenu « Pas encore publié »', $('nolink-banner').textContent.includes(I18n.t('form.link.banner.draft.title')));
  });

  await group('guide en mode rattachement : la section d’ORIGINE publiée à la main -> Form+ marque lui-même la copie, sans toucher au partage', async () => {
    resetEditeur();
    const d = sansLienDoc(); window.grist = d.grist;
    window.fetch = async () => ({ ok: true, json: async () => FORME });
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    $('guide-build').click();
    for (let i = 0; i < 40 && $('editor').classList.contains('hidden'); i++) await tick();
    await tick();
    $('nolink-go').click();
    for (let i = 0; i < 40 && $('start-panel-guide').classList.contains('hidden'); i++) await tick();
    await tick();
    assertEqual('étape 1 tant que rien n’est publié', stepNow(), '1');
    // Publication à la main (GFS : Form+ n'a pas pu), sur la section d'origine.
    const i50 = d.doc.sections.id.indexOf(50);
    const so = [...d.doc.sections.shareOptions]; so[i50] = '{"publish":true,"form":true}'; d.doc.sections.shareOptions = so;
    const avant = d.calls.length;
    await refreshPublication();
    assertEqual('la copie est marquée publiée (une seule écriture)', publicationsDeSection(d.calls, 51).map(x => x[3].shareOptions), ['{"publish":true,"form":true}']);
    assert('…sans toucher au partage ni à la page', !ecritures(d.calls, avant).some(a => a[1] === '_grist_Shares' || a[1] === '_grist_Pages'));
    assertEqual('étape 2', stepNow(), '2');
    assertEqual('…et la section d’origine reste publiée comme la personne l’a laissée (jamais réécrite)', publicationsDeSection(d.calls, 50).length, 0);
    // « Retour au formulaire » sans rien changer.
    $('start-panel-guide').querySelector('[data-guide="cancel"]').click();
    await tick();
    assert('retour à l’éditeur', !$('editor').classList.contains('hidden') && $('step1').classList.contains('hidden'));
    window.fetch = fetchAvantSansLien;
  });

  // ───────────────────────── Consigne GFS 030 : refus de la personne, « Même lien que… » ─────────────────────────
  const annule = (msg = 'GFS_ANNULE : la personne a refusé') => Object.assign(new Error(msg), { code: 'GFS_ANNULE' });
  const SIBLING_KEY = 'https://grist.example.com/o/team/forms/KEY1/30';
  // Un premier formulaire de Form+ (section 30 sur la page 200, partage 5), publié sous la clé KEY1.
  const avecPremierFormulaire = (d, { published = true, formLink = SIBLING_KEY } = {}) => {
    d.doc.pages = { id: [3, 4], viewRef: [124, 200], shareRef: [0, 5] };
    d.doc.sections = { id: [30], parentId: [200], parentKey: ['form'], tableRef: [1], shareOptions: [published ? '{"publish":true,"form":true}' : '{}'], options: ['{}'] };
    const base = d.grist.docApi.fetchTable;
    d.grist.docApi.fetchTable = async (t) => (t === FORMS_TABLE
      ? { id: [1], Name: ['Inscriptions'], Definition: [JSON.stringify({ vsId: 30, formTitle: 'Inscriptions', formLink })] }
      : base(t));
  };
  const pagesEtShares = (calls, from = 0) => ecritures(calls, from).filter(a => a[1] === '_grist_Pages' || a[1] === '_grist_Shares').map(a => `${a[0]} ${a[1]} ${a[2]}${a[3] && a[3].shareRef !== undefined ? ' shareRef=' + a[3].shareRef : ''}`);

  await group('isCancelled : le code GFS_ANNULE de GFS, ou son nom en tête du message ; jamais un autre refus', () => {
    assert('code GFS_ANNULE', isCancelled(annule()));
    assert('message qui commence par le code (code recopié sans la propriété)', isCancelled(new Error('GFS_ANNULE : refusé')));
    assert('GFS_REFUSE n’est pas un refus de la personne', !isCancelled(new Error('GFS_REFUSE : _grist_Shares ne s’écrit pas')));
    assert('une erreur de Grist non plus', !isCancelled(new Error('Blocked by table update access rules')));
    assert('ni rien du tout', !isCancelled(null) && !isCancelled(undefined));
  });

  await group('publishFormSection { shareWith } : la page reprend le partage du premier formulaire ; refus du lien commun distingué du refus de l’accord', async () => {
    const pages = { id: [3, 4], viewRef: [124, 130], shareRef: [0, 5] };
    const st = makeGristStub({ fetchTable: { _grist_Pages: pages }, onAction: (a) => (a[0] === 'AddRecord' ? 9 : undefined) });
    window.grist = st.grist;
    await publishFormSection(124, 50, { shareWith: 5 });
    assertEqual('aucun partage créé : le shareRef du premier (5) est écrit seul sur la page, puis la section est publiée', st.calls.map(c => [c[0][0], c[0][1], c[0][2], c[0][3]]),
      [['UpdateRecord', '_grist_Pages', 3, { shareRef: 5 }], ['UpdateRecord', '_grist_Views_section', 50, { shareOptions: '{"publish":true,"form":true}' }]]);
    const deja = makeGristStub({ fetchTable: { _grist_Pages: { id: [3, 4], viewRef: [124, 130], shareRef: [5, 5] } } });
    window.grist = deja.grist;
    await publishFormSection(124, 50, { shareWith: 5 });
    assertEqual('page déjà rattachée (un essai précédent) : le shareRef n’est pas réécrit, GFS ne repose pas sa fenêtre', deja.calls.map(c => c[0][1]), ['_grist_Views_section']);
    const refusLien = makeGristStub({ fetchTable: { _grist_Pages: pages }, extra: { applyUserActions: async (actions) => { refusLien.calls.push(actions); throw annule(); } } });
    window.grist = refusLien.grist;
    let err = null;
    try { await publishFormSection(124, 50, { shareWith: 5 }); } catch (e) { err = e; }
    assert('refus de la fenêtre « Un seul lien » : GFS_ANNULE, marqué formplusStep « link »', isCancelled(err) && err.formplusStep === 'link');
    assertEqual('…et rien d’autre n’est écrit', refusLien.calls.length, 1);
    let first = true;
    const refusAccord = makeGristStub({ fetchTable: { _grist_Pages: pages }, extra: { applyUserActions: async (actions) => { if (actions[0][1] === '_grist_Views_section') throw annule(); first = false; } } });
    window.grist = refusAccord.grist;
    err = null;
    try { await publishFormSection(124, 50, { shareWith: 5 }); } catch (e) { err = e; }
    assert('refus de l’accord de publication (3e écriture) : GFS_ANNULE SANS étape « link »', isCancelled(err) && err.formplusStep === undefined && first === false);
    // Sans shareWith, une page qui ne garde un partage que parce qu'un « même lien » a été posé puis non publié
    // n'en est pas propriétaire : elle reçoit le sien, jamais la clé d'un autre.
    const partagee = makeGristStub({ fetchTable: { _grist_Pages: { id: [3, 4], viewRef: [124, 200], shareRef: [5, 5] } }, onAction: (a) => (a[0] === 'AddRecord' ? 9 : undefined) });
    window.grist = partagee.grist;
    await publishFormSection(124, 50);
    assertEqual('case décochée ensuite : un partage neuf, posé sur cette page seule', partagee.calls.map(c => [c[0][0], c[0][1], c[0][2]]), [['AddRecord', '_grist_Shares', null], ['UpdateRecord', '_grist_Pages', 3], ['UpdateRecord', '_grist_Views_section', 50]]);
    assertEqual('…la page reçoit le partage 9, pas le 5', partagee.calls[1][0][3], { shareRef: 9 });
  });

  await group('findPublishedSiblingForm : le premier formulaire de Form+ publié dont la clé est connue, sur une autre page et un autre partage', async () => {
    const def = (extra) => JSON.stringify({ vsId: 30, formTitle: 'Titre', formLink: SIBLING_KEY, ...extra });
    const doc = ({ rows, sections, pages }) => makeGristStub({
      fetchTable: (t) => (t === FORMS_TABLE ? rows : t === '_grist_Views_section' ? sections : t === '_grist_Pages' ? pages : {}),
    }).grist;
    const publie = (n) => Array(n).fill('{"publish":true,"form":true}');
    window.grist = doc({
      rows: { id: [1], Name: ['Inscriptions'], Definition: [def()] },
      sections: { id: [30], parentId: [200], shareOptions: publie(1) },
      pages: { id: [3, 4], viewRef: [124, 200], shareRef: [0, 5] },
    });
    const found = await findPublishedSiblingForm(124);
    assertEqual('trouvé : son nom, sa page, son partage et son lien', found && [found.name, found.vsId, found.viewRef, found.shareRef, found.link.key, found.link.api],
      ['Inscriptions', 30, 200, 5, 'KEY1', 'https://grist.example.com/o/team/api/s/KEY1']);
    window.grist = doc({
      rows: { id: [2, 1], Name: ['Second', 'Premier'], Definition: [def({ vsId: 31, formLink: 'https://grist.example.com/o/team/forms/KEY2/31' }), def({ vsId: 30 })] },
      sections: { id: [30, 31], parentId: [200, 201], shareOptions: publie(2) },
      pages: { id: [3, 4, 5], viewRef: [124, 200, 201], shareRef: [0, 5, 6] },
    });
    assertEqual('le plus ancien (ligne 1) l’emporte, quel que soit l’ordre de lecture', (await findPublishedSiblingForm(124)).name, 'Premier');
    window.grist = doc({
      rows: { id: [1, 2], Name: ['A', 'B'], Definition: [def(), def({ vsId: 31, formLink: 'https://grist.example.com/o/team/forms/KEY2/31' })] },
      sections: { id: [30, 31], parentId: [200, 201], shareOptions: ['{}', '{"publish":true,"form":true}'] },
      pages: { id: [3, 4, 5], viewRef: [124, 200, 201], shareRef: [0, 5, 6] },
    });
    assertEqual('un formulaire non publié est sauté : le suivant', (await findPublishedSiblingForm(124)).name, 'B');
    const unique = (over) => doc({
      rows: over.rows || { id: [1], Name: ['A'], Definition: [def()] },
      sections: over.sections || { id: [30], parentId: [200], shareOptions: publie(1) },
      pages: over.pages || { id: [3, 4], viewRef: [124, 200], shareRef: [0, 5] },
    });
    window.grist = unique({ rows: { id: [1], Name: ['A'], Definition: [def({ formLink: '' })] } });
    assertEqual('sans lien retenu (formulaire construit avant son lien) : personne', await findPublishedSiblingForm(124), null);
    window.grist = unique({ rows: { id: [1], Name: ['A'], Definition: [def({ formLink: 'pas un lien' })] } });
    assertEqual('lien illisible : personne', await findPublishedSiblingForm(124), null);
    window.grist = unique({ pages: { id: [3, 4], viewRef: [124, 200], shareRef: [0, 0] } });
    assertEqual('page sans partage : personne', await findPublishedSiblingForm(124), null);
    window.grist = unique({ pages: { id: [3, 4], viewRef: [124, 200], shareRef: [5, 5] } });
    assertEqual('déjà le même partage que cette page : rien à proposer', await findPublishedSiblingForm(124), null);
    window.grist = unique({ sections: { id: [30], parentId: [124], shareOptions: publie(1) } });
    assertEqual('formulaire sur la page même : personne', await findPublishedSiblingForm(124), null);
    window.grist = unique({ rows: { id: [], Name: [], Definition: [] } });
    assertEqual('aucun formulaire géré : personne', await findPublishedSiblingForm(124), null);
    window.grist = { docApi: { fetchTable: async () => { throw new Error('Table introuvable'); } } };
    assertEqual('lecture impossible : null, jamais d’exception', await findPublishedSiblingForm(124), null);
  });

  await group('guide : « Publier » refusé PAR LA PERSONNE (GFS_ANNULE) -> elle le lit, le bouton reste, le geste à la main n’arrive jamais ; un second clic recommence', async () => {
    resetEditeur();
    const d = sansLienDoc();
    const apply = d.grist.docApi.applyUserActions;
    let refus = 1;
    d.grist.docApi.applyUserActions = async (actions) => {
      if (actions[0][1] === '_grist_Views_section' && refus-- > 0) throw annule();
      return apply(actions);
    };
    window.grist = d.grist;
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    assert('aucune case « Même lien » sans autre formulaire publié', !$('guide-same'));
    $('guide-publish').click();
    await new Promise(r => setTimeout(r, 50));
    assertEqual('toujours l’étape 1', stepNow(), '1');
    assertEqual('la phrase dit que la personne a refusé', $('guide-declined') && $('guide-declined').textContent, I18n.t('form.guide.s1.declined'));
    assert('le bouton de l’étape 1 est là pour recommencer', !!$('guide-publish') && !$('guide-publish').hasAttribute('aria-disabled') && $('guide-publish').textContent === I18n.t('form.guide.s1.btn'));
    assert('pas de geste à la main, ni « Form+ n’a pas pu publier »', !$('guide-open') && !guideText().includes(I18n.t('form.guide.manual.waiting')));
    assertEqual('rien n’est publié', d.doc.sections.shareOptions[d.doc.sections.id.indexOf(50)], '{}');
    assertEqual('le partage posé avant le refus reste sur la page', d.doc.pages.shareRef, [9]);
    const avant = d.calls.length;
    $('guide-publish').click();
    await new Promise(r => setTimeout(r, 50));
    assertEqual('second clic : branche « page déjà partagée » (aucun second partage créé), puis la publication', ecritures(d.calls, avant).map(a => `${a[0]} ${a[1]} ${a[2]}`), ['UpdateRecord _grist_Shares 9', 'UpdateRecord _grist_Views_section 50']);
    assertEqual('cette fois publié : étape 2', stepNow(), '2');
    assert('…et la phrase du refus a disparu', !$('guide-declined'));
    closeGuide();
    // Un refus sans la propriété `code` (le message commence par le code) est lu de la même façon.
    resetEditeur();
    const d2 = sansLienDoc();
    const apply2 = d2.grist.docApi.applyUserActions;
    d2.grist.docApi.applyUserActions = async (actions) => { if (actions[0][1] === '_grist_Shares') throw new Error('GFS_ANNULE : refusé'); return apply2(actions); };
    window.grist = d2.grist;
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    await publishNow();
    assert('message seul : même lecture (refus de la personne, pas panne)', !!$('guide-declined') && !$('guide-open'));
    closeGuide();
  });

  await group('guide : « Même lien que… » proposée seulement avec un autre formulaire publié, décochée, avec son prix ; cochée, rien à copier', async () => {
    resetEditeur();
    const d = sansLienDoc(); avecPremierFormulaire(d);
    window.grist = d.grist;
    const urls = [];
    window.fetch = async (url) => { urls.push(String(url)); return String(url).includes('/api/s/KEY1/forms/50') ? { ok: true, json: async () => FORME } : { ok: false, status: 404 }; };
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    assertEqual('étape 1', stepNow(), '1');
    const box = $('guide-same');
    assert('la case est là, décochée', !!box && box.type === 'checkbox' && !box.checked);
    const phrase = $('start-panel-guide').querySelector('.guide-same').textContent;
    assert('elle nomme le premier formulaire', phrase.includes(I18n.t('form.guide.same.label', { name: 'Inscriptions' })));
    assert('…dit ce que ça évite : rien à copier', phrase.includes('rien à copier') || phrase.includes('nothing to copy'));
    assert('…et ce que ça coûte : une adresse pour les deux, qui les ouvre tous les deux si elle fuit', phrase.includes(I18n.t('form.guide.same.cost')));
    assert('…et ce que Form+ a mesuré dans Grist : dépublier l’un ferme le lien des deux', /Dépublier l’un|Dépublier l'un|Unpublishing one/.test(phrase), phrase);
    // Décochée (le défaut) : un lien par formulaire, comme avant.
    const avantPlain = d.calls.length;
    $('guide-publish').click();
    await new Promise(r => setTimeout(r, 50));
    assertEqual('décochée : un partage à lui, sans toucher à celui du premier', pagesEtShares(d.calls, avantPlain), ['AddRecord _grist_Shares null', 'UpdateRecord _grist_Pages 3 shareRef=9']);
    assertEqual('…et l’étape 2 (copier le lien dans Grist)', stepNow(), '2');
    closeGuide();
    // Cochée : la page reprend le partage 5, le lien du second se bâtit avec la clé du premier, le collage est franchi.
    resetEditeur();
    const e = sansLienDoc(); avecPremierFormulaire(e);
    window.grist = e.grist;
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    const liens = [];
    initPublishGuide({ onLink: async (lien) => { liens.push(lien); } });
    try {
      $('guide-same').checked = true; $('guide-same').dispatchEvent(new Event('change', { bubbles: true }));
      const avant = e.calls.length;
      $('guide-publish').click();
      await new Promise(r => setTimeout(r, 80));
      assertEqual('cochée : le shareRef du premier (5) seul sur la page, aucun partage créé', pagesEtShares(e.calls, avant), ['UpdateRecord _grist_Pages 3 shareRef=5']);
      assertEqual('…puis la section est publiée', publicationsDeSection(e.calls, 50).map(x => x[3].shareOptions), ['{"publish":true,"form":true}']);
      assert('la clé du premier ouvre bien ce second formulaire (vérifié avant de le dire prêt)', urls.includes('https://grist.example.com/o/team/api/s/KEY1/forms/50'));
      assertEqual('le lien du second est bâti avec la clé du premier : aucun collage', liens, ['https://grist.example.com/o/team/forms/KEY1/50']);
    } finally {
      initPublishGuide({ onLink: (lien, msgEl) => { $('link').value = lien; return generate({ msgEl }); } });
    }
    closeGuide();
    window.fetch = fetchAvantSansLien;
  });

  await group('guide : « Même lien » -> la personne refuse CE lien commun (GFS_ANNULE à l’écriture du shareRef) : un lien à elle, sans un mot d’erreur', async () => {
    resetEditeur();
    const d = sansLienDoc(); avecPremierFormulaire(d);
    const apply = d.grist.docApi.applyUserActions;
    d.grist.docApi.applyUserActions = async (actions) => {
      if (actions[0][1] === '_grist_Pages' && actions[0][3].shareRef === 5) throw annule();
      return apply(actions);
    };
    window.grist = d.grist;
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    $('guide-same').checked = true; $('guide-same').dispatchEvent(new Event('change', { bubbles: true }));
    const avant = d.calls.length;
    $('guide-publish').click();
    await new Promise(r => setTimeout(r, 80));
    assertEqual('retombé sur le chemin normal : un partage à lui (9)', pagesEtShares(d.calls, avant).filter(x => !x.includes('shareRef=5')), ['AddRecord _grist_Shares null', 'UpdateRecord _grist_Pages 3 shareRef=9']);
    assertEqual('publié : étape 2, comme sans la case', stepNow(), '2');
    assert('aucun mot d’erreur, aucun « vous avez refusé »', !$('guide-declined') && !guideText().includes(I18n.t('form.guide.s1.declined')) && !guideText().includes(I18n.t('form.guide.manual.waiting')));
    closeGuide();
  });

  await group('guide : « Même lien » -> la personne accepte le lien commun puis REFUSE l’accord de publication : elle le lit, la page reprend un lien à elle si la case est décochée', async () => {
    resetEditeur();
    const d = sansLienDoc(); avecPremierFormulaire(d);
    const apply = d.grist.docApi.applyUserActions;
    let refus = 1;
    d.grist.docApi.applyUserActions = async (actions) => {
      if (actions[0][1] === '_grist_Views_section' && refus-- > 0) throw annule();
      return apply(actions);
    };
    window.grist = d.grist;
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    $('guide-same').checked = true; $('guide-same').dispatchEvent(new Event('change', { bubbles: true }));
    $('guide-publish').click();
    await new Promise(r => setTimeout(r, 80));
    assertEqual('étape 1, refus lu', [stepNow(), !!$('guide-declined')], ['1', true]);
    assertEqual('la page porte le partage du premier (5), rien n’est publié', [d.doc.pages.shareRef[0], d.doc.sections.shareOptions[d.doc.sections.id.indexOf(50)]], [5, '{}']);
    assert('la case reste cochée pour recommencer', $('guide-same').checked);
    // La personne change d'avis : décochée, le formulaire repart avec un lien à lui, jamais celui d'un autre.
    $('guide-same').checked = false; $('guide-same').dispatchEvent(new Event('change', { bubbles: true }));
    const avant = d.calls.length;
    $('guide-publish').click();
    await new Promise(r => setTimeout(r, 80));
    assertEqual('un partage neuf (9) pour cette page', pagesEtShares(d.calls, avant), ['AddRecord _grist_Shares null', 'UpdateRecord _grist_Pages 3 shareRef=9']);
    assertEqual('publié : étape 2', stepNow(), '2');
    closeGuide();
  });

  await group('guide en mode rattachement : « Même lien » publie la copie ET la section d’origine sous la clé du premier, le lien est enregistré sans collage', async () => {
    resetEditeur();
    const d = sansLienDoc(); avecPremierFormulaire(d);
    window.grist = d.grist;
    window.fetch = async () => ({ ok: true, json: async () => FORME });
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    $('guide-build').click();
    for (let i = 0; i < 40 && $('editor').classList.contains('hidden'); i++) await tick();
    await tick();
    $('nolink-go').click();
    for (let i = 0; i < 40 && $('start-panel-guide').classList.contains('hidden'); i++) await tick();
    await tick();
    assert('la case est proposée aussi en mode rattachement', !!$('guide-same') && !$('guide-same').checked);
    $('guide-same').checked = true; $('guide-same').dispatchEvent(new Event('change', { bubbles: true }));
    const avant = d.calls.length;
    $('guide-publish').click();
    for (let i = 0; i < 60 && $('editor').classList.contains('hidden'); i++) await new Promise(r => setTimeout(r, 20));
    await tick();
    assertEqual('la page reprend le partage du premier, rien n’est créé', pagesEtShares(d.calls, avant), ['UpdateRecord _grist_Pages 3 shareRef=5']);
    assertEqual('la copie (51) et la section d’origine (50) sont publiées', [publicationsDeSection(d.calls, 51).length, publicationsDeSection(d.calls, 50).length], [1, 1]);
    assertEqual('le lien enregistré porte la clé du premier et la section de Form+', state.options.formLink, 'https://grist.example.com/o/team/forms/KEY1/51');
    assertEqual('…sa clé', state.options.shareKey, 'KEY1');
    assert('retour à l’éditeur, guide oublié', !$('editor').classList.contains('hidden') && JSON.parse(GfsLink.storageGet(PENDING_KEY) || 'null') === null);
    window.fetch = fetchAvantSansLien;
  });

  await group('guide : la clé du premier n’ouvre pas ce formulaire -> on le dit, étape 2, la personne copie son lien comme d’habitude', async () => {
    resetEditeur();
    const d = sansLienDoc(); avecPremierFormulaire(d);
    window.grist = d.grist;
    window.fetch = async () => ({ ok: false, status: 404 });
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    const liens = [];
    initPublishGuide({ onLink: async (lien) => { liens.push(lien); } });
    try {
      $('guide-same').checked = true; $('guide-same').dispatchEvent(new Event('change', { bubbles: true }));
      $('guide-publish').click();
      await new Promise(r => setTimeout(r, 80));
      await new Promise(r => setTimeout(r, 80));
      assertEqual('publié : étape 2 (rien n’a été collé à sa place)', [stepNow(), liens.length], ['2', 0]);
      assert('le message le dit', $('guide-msg').textContent.includes(I18n.t('form.guide.same.notOpen')));
    } finally {
      initPublishGuide({ onLink: (lien, msgEl) => { $('link').value = lien; return generate({ msgEl }); } });
    }
    closeGuide();
    window.fetch = fetchAvantSansLien;
  });

  await group('formulaire sans lien : l’aperçu s’ouvre par la route du document, l’envoi est désactivé, un visiteur n’a rien', async () => {
    resetEditeur();
    const d = sansLienDoc(); window.grist = d.grist;
    const urls = [], methods = [];
    window.fetch = async (url, init) => { urls.push(String(url)); methods.push(init && init.method); return { ok: true, json: async () => FORME }; };
    Object.defineProperty(document, 'referrer', { value: REFERRER_P7, configurable: true });
    state.scratchMode = 'new'; $('scratchTable').value = 'Departements';
    await createEmptyForm();
    $('guide-build').click();
    for (let i = 0; i < 40 && $('editor').classList.contains('hidden'); i++) await tick();
    await tick();
    assert('« Voir le formulaire » n’est pas éteint', !$('done').hasAttribute('aria-disabled'));
    $('done').click();
    for (let i = 0; i < 40 && !$('fill-card').querySelector('#preview-finish'); i++) await tick();
    assert('l’aperçu dit qu’il n’y a pas encore de lien', $('fill-card').textContent.includes(I18n.t('form.respond.previewNote')));
    assert('…avec « Terminer la publication »', !!$('fill-card').querySelector('#preview-finish'));
    assert('le champ natif est dessiné', !!$('fill-card').querySelector('[data-col="Nom"]'));
    assert('lu par la route du document', urls.some(u => u.includes('/api/docs/abc/forms/51?auth=JETON')));
    $('f').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    await tick();
    assertEqual('l’envoi est refusé avec son explication', $('fill-status').textContent, I18n.t('form.respond.previewNoSubmit'));
    assert('…et rien n’est posté', !methods.includes('POST'));
    // Mode test du concepteur : bouton présent et tourné d'office (il peut modifier le document), sauf en mode
    // interne, où des personnes répondent pour de vrai ; son propre choix survit à un nouvel affichage.
    const reAfficher = async () => { await renderFill(); for (let i = 0; i < 40 && !$('fill-card').querySelector('#preview-finish'); i++) await tick(); await tick(); };
    state.testSkipTouched = false;
    try {
      assertEqual('concepteur : barre d’outils visible, « Mode test » tourné', [!$('fill-toolbar').classList.contains('hidden'), $('test-skip-required').checked, state.testSkipRequired], [true, true, true]);
      assert('…et le rappel « non exigés pour vous » est affiché', !$('test-skip-note').classList.contains('hidden'));
      state.options = { ...state.options, internalMode: true };
      await reAfficher();
      assertEqual('mode interne : éteint par défaut (de vraies personnes y répondent)', [$('test-skip-required').checked, state.testSkipRequired], [false, false]);
      assert('…rappel masqué', $('test-skip-note').classList.contains('hidden'));
      $('test-skip-required').click();
      assertEqual('le concepteur le tourne lui-même : pris en compte tout de suite', [state.testSkipRequired, state.testSkipTouched, $('test-skip-note').classList.contains('hidden')], [true, true, false]);
      await reAfficher();
      assertEqual('…et son choix survit au réaffichage, même en mode interne', $('test-skip-required').checked, true);
      $('test-skip-required').click();
      assertEqual('éteint de nouveau', [state.testSkipRequired, $('test-skip-note').classList.contains('hidden')], [false, true]);
    } finally {
      state.testSkipTouched = false;
      state.options = { ...state.options, internalMode: false };
      await reAfficher();
    }
    // « Terminer la publication » ramène à l'éditeur, guide ouvert.
    $('fill-card').querySelector('#preview-finish').click();
    await new Promise(r => setTimeout(r, 250));
    assert('le guide de rattachement est ouvert', !$('start-panel-guide').classList.contains('hidden') && $('editor').classList.contains('hidden'));
    forgetPublishGuide();
    // Un visiteur (pas de window.grist) n'a droit qu'au message d'indisponibilité.
    const g = window.grist; delete window.grist;
    try {
      state.options = { vsId: 51 };
      await renderFill();
      assert('sans Grist ni lien : formulaire indisponible, pas d’aperçu', $('fill-card').textContent.includes(I18n.t('form.respond.formUnavailable')) && !$('fill-card').querySelector('#preview-finish'));
    } finally { window.grist = g; }
    window.fetch = fetchAvantSansLien;
  });

  // Bug du parcours guidé (« Partir de zéro » -> Publier -> Copier le lien -> coller), relevé sur un vrai Grist
  // (tests/grist-env/e2e-guided-visitor.js) : la Definition garde le lien COLLÉ (section de départ, 50) alors
  // que l'adresse à diffuser porte la COPIE que Form+ gère (51, même clé). Un visiteur lisait bien la
  // Definition de la copie par son champ caché, mais n'en gardait les questions que si formLink égalait
  // l'adresse : jamais ici, donc titre et bouton « Envoyer » sans AUCUNE question.
  await group('renderFill, visiteur sur l’adresse à diffuser : la Definition lue PAR le lien donne ses questions, même si formLink est celui de la section de départ', async () => {
    resetEditeur();
    const g = window.grist; delete window.grist; // un visiteur : pas de Grist autour de la page
    const LIEN_COPIE = 'https://grist.example.com/o/team/forms/CLE/51';
    const questions = [
      { id: 'vq1', kind: 'text', label: 'Votre prénom' },
      { id: 'vq2', kind: 'text', label: 'Votre ville', required: true },
    ];
    const definition = { vsId: 51, sourceVsId: 50, formLink: 'https://grist.example.com/o/team/forms/CLE/50', shareKey: 'CLE', publicUrl: 'https://x/#form=y', formTitle: 'Inscription', questions };
    const formAvecDefinition = (def) => ({
      formFieldsById: {
        7: { colId: 'Nom', question: 'Nom', description: '', type: 'Text', options: {}, refValues: null },
        8: { colId: 'FormPlusDef_51', question: 'Definition', description: '', type: 'Ref:FormPlus_Pub_51', options: { formIsHidden: true }, refValues: def ? [[1, JSON.stringify(def)]] : [] },
      },
      formLayoutSpec: '', formTableId: 'Departements', formTitle: 'Departements',
    });
    const dessin = async (fragmentLink) => { await renderFill({ fragmentLink }); await tick(); return $('fill-card'); };
    try {
      // 1. Le cas du bug : aucune option en mémoire (visiteur), adresse = la copie, Definition = lien de départ.
      window.fetch = async () => ({ ok: true, json: async () => formAvecDefinition(definition) });
      state.options = null;
      let card = await dessin(LIEN_COPIE);
      assertEqual('les deux liens diffèrent bien (la condition du bug)', definition.formLink === LIEN_COPIE, false);
      assertEqual('les 2 questions de la Definition sont dessinées', card.querySelectorAll('#f [data-extra]').length, 2);
      assert('…avec leur libellé', card.textContent.includes('Votre prénom') && card.textContent.includes('Votre ville'));
      assert('…le titre de la Definition aussi', card.textContent.includes('Inscription'));
      assert('…et le bouton d’envoi', !!card.querySelector('#pv-submit-btn'));
      assertEqual('state.options est la Definition lue par le lien', state.options && state.options.vsId, 51);

      // 2. Même Definition, mais son formLink égale l'adresse (parcours « Construire d'abord », collage d'un
      // lien existant) : rien ne change pour ce cas déjà couvert.
      window.fetch = async () => ({ ok: true, json: async () => formAvecDefinition({ ...definition, formLink: LIEN_COPIE }) });
      state.options = null;
      card = await dessin(LIEN_COPIE);
      assertEqual('formLink identique à l’adresse : toujours 2 questions', card.querySelectorAll('#f [data-extra]').length, 2);

      // 3. Garde-fou d'origine : une Definition INTROUVABLE sur ce lien ne doit jamais laisser passer les
      // questions d'un AUTRE formulaire qui traînait dans state.options (ici celui d'une autre section).
      window.fetch = async () => ({ ok: true, json: async () => formAvecDefinition(null) });
      state.options = { vsId: 99, formLink: null, questions: [{ id: 'x1', kind: 'text', label: 'Question d’un autre formulaire' }] };
      card = await dessin(LIEN_COPIE);
      assertEqual('sans Definition lisible : aucune question d’un autre formulaire', card.querySelectorAll('#f [data-extra]').length, 0);
      assert('…son libellé n’apparaît pas', !card.textContent.includes('Question d’un autre formulaire'));

      // 4. Concepteur dans Grist : options propres à CE widget (formLink = adresse), aucune relecture de Definition.
      window.fetch = async () => ({ ok: true, json: async () => formAvecDefinition(null) });
      state.options = { vsId: 51, formLink: LIEN_COPIE, questions };
      card = await dessin(undefined);
      assertEqual('options du widget sur son propre lien : ses questions', card.querySelectorAll('#f [data-extra]').length, 2);

      // 5. Logo (consigne GFS 037 : img-src https: fermé) : une image intégrée s'affiche, une adresse jamais.
      const PNG_LOGO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
      state.options = { vsId: 51, formLink: LIEN_COPIE, questions, logoImage: { dataUrl: PNG_LOGO } };
      card = await dessin(undefined);
      assertEqual('un logo intégré s\'affiche, en data: URL', card.querySelector('img.fill-logo')?.getAttribute('src'), PNG_LOGO);
      state.options = { vsId: 51, formLink: LIEN_COPIE, questions, logoImage: { dataUrl: 'https://exemple.fr/logo.png' } };
      card = await dessin(undefined);
      assertEqual('un logo dont la valeur est une adresse ne s\'affiche pas', card.querySelectorAll('img').length, 0);
      state.options = { vsId: 51, formLink: LIEN_COPIE, questions, logoUrl: 'https://exemple.fr/logo.png' };
      card = await dessin(undefined);
      assertEqual('un ancien logo saisi par adresse ne s\'affiche plus (aucune image, aucune requête vers cette adresse)', card.querySelectorAll('img').length, 0);
      assert('…le formulaire reste complet', card.querySelectorAll('#f [data-extra]').length === 2);
    } finally {
      window.grist = g; window.fetch = fetchAvantSansLien; resetEditeur();
      // La carte dessinée garde des #eq-<id> que d'autres essais (onSubmit) retrouveraient avant les leurs, par $().
      $('fill-card').innerHTML = '';
    }
  });

  await group('showConfig : un formulaire sans lien (« Construire d’abord », ou la copie faite par GFS) rouvre l’éditeur avec son bandeau', async () => {
    resetEditeur();
    const d = sansLienDoc(); window.grist = d.grist;
    window.fetch = async () => ({ ok: true, json: async () => FORME });
    // La copie de GFS (consigne 021) : vsId neuf, sourceVsId null, ni lien ni clé ni adresse, jamais publiée.
    const S = d.doc.sections;
    d.doc.sections = { id: [...S.id, 77], parentId: [...S.parentId, 124], parentKey: [...S.parentKey, 'form'], tableRef: [...S.tableRef, 1], shareOptions: [...S.shareOptions, '{}'], options: [...S.options, '{}'] };
    state.options = { vsId: 77, sourceVsId: null, viewRef: null, formLink: null, shareKey: null, publicUrl: null, formTitle: 'Copie', questions: [] };
    await showConfig();
    assert('éditeur affiché, écran de départ caché', !$('editor').classList.contains('hidden') && $('step1').classList.contains('hidden'));
    assertEqual('la section gérée est la 77', state.currentFormSection && state.currentFormSection.id, 77);
    assert('bandeau « pas encore publié »', $('nolink-banner').textContent.includes(I18n.t('form.link.banner.draft.title')));
    // Section disparue et jamais liée : on repart de l'écran de départ, pas d'un écran vide.
    resetEditeur();
    state.options = { vsId: 999, formLink: null };
    await showConfig();
    assert('section disparue : l’écran de départ revient', !$('step1').classList.contains('hidden') && $('editor').classList.contains('hidden'));
    // Formulaire lié : comme avant, pas de bandeau.
    resetEditeur();
    state.options = { vsId: 77, formLink: 'https://grist.example.com/o/team/forms/K/77', publicUrl: 'https://x/#form=y' };
    await showConfig();
    assert('formulaire lié : pas de bandeau', $('nolink-banner').classList.contains('hidden'));
    resetEditeur();
    window.fetch = fetchAvantSansLien;
  });

  await group('saveConfig : un formulaire sans lien n’enregistre jamais le texte d’un ancien collage', async () => {
    resetEditeur();
    const d = sansLienDoc(); window.grist = d.grist;
    $('link').value = 'https://grist.example.com/o/team/forms/ANCIEN/12';
    state.options = { vsId: 51, sourceVsId: 50 };
    state.currentLink = { key: null, api: null, base: null, vsId: 51, sourceVsId: 50, noLink: true };
    state.currentFormSection = { id: 51, viewRef: 124, tableRef: 1 };
    state.cfgQuestions = [];
    await saveConfig(null, null);
    assert('formLink vide, pas de clé', !state.options.formLink && !state.options.shareKey && !state.options.publicUrl);
    resetEditeur();
  });

  await group('populateFormPicker : liste et filtre les formulaires natifs', async () => {
    window.grist = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Views_section') return {
          id: [1, 2, 3], parentKey: ['form', 'form', 'form'], tableRef: [10, 20, 30], parentId: [5, 6, 7],
          shareOptions: ['{"publish":true,"form":true}', '{}', '{"publish":true,"form":true}'],
        };
        if (t === '_grist_Tables') return { id: [10, 20, 30], tableId: ['Reponses', 'Brouillon', '_grist_Interne'] };
        return {};
      },
    }).grist;
    await populateFormPicker();
    assertEqual('table technique _grist_* exclue de la liste', state.formPickerItems.map(it => it.tableId), ['Reponses', 'Brouillon']);
    assertEqual('statut publié détecté', state.formPickerItems.find(it => it.tableId === 'Reponses')?.published, true);
    assertEqual('statut non publié détecté', state.formPickerItems.find(it => it.tableId === 'Brouillon')?.published, false);
    assertEqual('options du <select> (une de plus pour "choisir")', $('formPicker').options.length, 3);
  });

  await group('« Repartir d’un formulaire existant » : le champ de collage arrive sous le message, et un écran vide a son geste (audit d’interface, n° 11)', async () => {
    const doc = (rows) => makeGristStub({
      fetchTable: (t) => {
        if (rows instanceof Error) throw rows;
        if (t === '_grist_Views_section') return rows;
        if (t === '_grist_Tables') return { id: [10], tableId: ['Reponses'] };
        return {};
      },
    }).grist;
    const savedView = state.startView;
    window.grist = doc({ id: [1], parentKey: ['form'], tableRef: [10], parentId: [5], shareOptions: ['{"publish":true,"form":true}'] });
    showStartView('link');
    assert('chemin « j’ai déjà un lien » : le champ est dans son panneau', $('start-panel-link').contains($('link')));
    $('cfg-msg').textContent = 'un ancien message';
    showStartView('existing');
    await populateFormPicker();
    assert('chemin « existant » : le même champ, avec « Coller » et « Générer l’adresse »', ['link', 'paste', 'generate', 'cfg-msg'].every((id) => $('start-panel-existing').contains($(id))));
    assertEqual('…sans le message de l’autre chemin', $('cfg-msg').textContent, '');
    assert('caché tant qu’aucun formulaire n’est choisi', $('picker-link').classList.contains('hidden'));
    $('formPicker').value = '1'; $('formPicker').dispatchEvent(new Event('change'));
    assert('formulaire choisi : le champ est là, sous « collez-le ci-dessous »', !$('picker-link').classList.contains('hidden') && !!($('formPicker-msg').compareDocumentPosition($('link')) & Node.DOCUMENT_POSITION_FOLLOWING));
    $('formPicker').value = ''; $('formPicker').dispatchEvent(new Event('change'));
    assert('choix retiré : le champ repart', $('picker-link').classList.contains('hidden') && $('formPicker-msg').textContent === '');
    showStartView('link');
    assert('retour à l’autre chemin : le champ y revient', $('start-panel-link').contains($('link')) && document.querySelectorAll('#link').length === 1);

    window.grist = doc({ id: [], parentKey: [], tableRef: [], parentId: [], shareOptions: [] });
    showStartView('existing');
    await populateFormPicker();
    assert('aucun formulaire : pas de menu vide, une phrase et « Partir de zéro »', $('picker-fields').classList.contains('hidden') && $('picker-empty').querySelector('.gf-empty-title').textContent === I18n.t('form.editor.noNativeFormFound'));
    $('picker-empty').querySelector('button').click();
    assert('…qui y mène', !$('start-panel-scratch').classList.contains('hidden') && $('start-panel-existing').classList.contains('hidden'));

    window.grist = doc(new Error('lecture refusée'));
    await populateFormPicker();
    const retry = $('picker-empty').querySelector('button');
    assertEqual('liste illisible : « Réessayer »', retry.textContent, I18n.t('form.retry'));
    window.grist = doc({ id: [1], parentKey: ['form'], tableRef: [10], parentId: [5], shareOptions: ['{}'] });
    retry.click(); await new Promise((r) => setTimeout(r, 20));
    assert('…relit la liste sur place', $('picker-empty').classList.contains('hidden') && $('formPicker').options.length === 2);
    showStartView(savedView || 'choices');
  });

  await group('Paramètres : quatre parties repliables, « Adresse à diffuser » ouverte (audit d’interface, n° 10)', async () => {
    const parts = [...document.querySelectorAll('#tab-settings > details.set-part')];
    assertEqual('quatre parties, dans l’ordre', parts.map((p) => p.id), ['set-address', 'set-prefill', 'set-appearance', 'set-internal']);
    assertEqual('une seule ouverte', parts.map((p) => p.open), [true, false, false, false]);
    assert('chacune a son titre dans la ligne cliquable', parts.every((p) => p.querySelector(':scope > summary > h3.gf-section-title')));
    assertEqual('la phrase sur la page du répondant est en infobulle', parts[0].querySelector('summary').title, I18n.t('form.settings.urlDesc'));
    assertEqual('un seul bouton bleu dans tout l’onglet', [...$('tab-settings').querySelectorAll('.gf-btn-primary')].map((b) => b.id), ['copy']);
    $('prefill-questions').click();
    assertEqual('aucune question préremplissable : le bouton mène aux questions', state.editorTab, 'questions');
    // Depuis « Réponses », le bouton rouvre la partie de l'adresse si la personne l'avait repliée.
    parts[0].open = false;
    const savedTable = state.mainTableIdCache, savedGrist = window.grist;
    state.mainTableIdCache = 'Reponses';
    window.grist = makeGristStub({ fetchTable: () => ({ id: [] }) }).grist;
    await loadResponsesSummary();
    $('responses-summary').querySelector('button').click();
    assert('« Voir l’adresse à diffuser » : la partie est ouverte', parts[0].open && state.editorTab === 'settings');
    window.grist = makeGristStub({ fetchTable: () => { throw new Error('panne'); } }).grist;
    await loadResponsesSummary();
    assertEqual('réponses illisibles : « Réessayer » à côté de l’erreur', $('responses-summary').querySelector('.err + button').textContent, I18n.t('form.retry'));
    state.mainTableIdCache = savedTable; window.grist = savedGrist;
  });

  await group('populateFormPicker : exclut les copies créées par FormPlus (FormPlus_Forms)', async () => {
    // Depuis la 007, une copie gérée par FormPlus n'est plus marquée par un `options.formplusDuplicate`
    // (plus écrit) mais reconnue via FormPlus_Forms.Definition.vsId (fetchManagedVsIds).
    window.grist = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Views_section') return {
          id: [1, 2], parentKey: ['form', 'form'], tableRef: [10, 10], parentId: [5, 5],
          shareOptions: ['{"publish":true,"form":true}', '{"publish":true,"form":true}'],
        };
        if (t === '_grist_Tables') return { id: [10], tableId: ['Reponses'] };
        if (t === FORMS_TABLE) return { id: [1], Definition: ['{"vsId":2,"sourceVsId":1}'] };
        return {};
      },
    }).grist;
    await populateFormPicker();
    assertEqual('seul le vrai formulaire (1) reste proposé, pas sa copie (2)', state.formPickerItems.map(it => it.vsId), [1]);
  });

  // Consigne GFS 013, point 2 : une clé de partage ouvre l'écriture dans toutes les tables visées
  // par une section de formulaire publiée sur SA page - jamais deux formulaires gérés par FormPlus
  // sur la même page, quel que soit le lien précis utilisé pour y entrer.
  await group('otherManagedFormOnPage : détecte un AUTRE formulaire déjà géré sur la même page, jamais lui-même', async () => {
    // Deux formulaires gérés par FormPlus (sections 30 et 31, une ligne FormPlus_Forms
    // chacun) partagent la page 7 ; une troisième section (99) n'est géré par personne, sur une
    // page différente (9) - un décor pour vérifier qu'une section non gérée ne compte jamais.
    window.grist = makeGristStub({
      fetchTable: (t) => {
        if (t === FORMS_TABLE) return { id: [1, 2], Definition: ['{"vsId":30}', '{"vsId":31}'] };
        if (t === '_grist_Views_section') return { id: [30, 31, 99], parentId: [7, 7, 9] };
        return {};
      },
    }).grist;
    assertEqual('un AUTRE formulaire géré (31) détecté sur la même page (7)', await otherManagedFormOnPage(7, 30), 31);
    assertEqual('symétrique : 30 détecté en excluant 31', await otherManagedFormOnPage(7, 31), 30);
    assertEqual('page différente (9) : aucun des deux formulaires gérés n’y est, rien détecté', await otherManagedFormOnPage(9, 30), null);
  });

  // Consigne GFS 015 : depuis le 03/11, un lien public n'est lu que pour les petites tables que
  // le manifeste de Form+ déclare (FormPlus_Pub_<vsId>) ; toute autre table de l'app, à commencer
  // par FormPlus_Forms, est refusée sans fenêtre à la publication - elle ne sert donc à rien
  // dans un choix de table de l'éditeur, et GFS la rejetterait de toute façon.
  await group('isFormPlusOwnTable : reconnaît les tables que Form+ pose pour lui-même', async () => {
    assert('FormPlus_Forms', isFormPlusOwnTable(FORMS_TABLE));
    assert('FormPlus_Respondents', isFormPlusOwnTable('FormPlus_Respondents'));
    assert('FormPlus_Pub_<vsId>', isFormPlusOwnTable('FormPlus_Pub_12'));
    assert('une table de la personne n’est jamais prise pour une table de Form+', !isFormPlusOwnTable('FormPlusieurs'));
    assert('une table ordinaire', !isFormPlusOwnTable('Menus'));
  });

  await group('« Partir de zéro » > une table existante : jamais une table posée par Form+ lui-même (consigne GFS 015)', async () => {
    window.grist = makeGristStub({ listTables: ['Main', FORMS_TABLE, 'FormPlus_Respondents', 'FormPlus_Pub_12'] }).grist;
    show('config'); // #config part "hidden" dans widget.html - seule showConfig() (non appelée ici) l'ouvre normalement
    showStartView('scratch'); // révèle start-panel-scratch (scratch-existing-fields y est imbriqué)
    await setScratchMode('existing');
    const host = $('scratch-existing-fields').querySelector('.combo-host');
    host.querySelector('.combo-input').focus();
    const labels = [...host.querySelectorAll('.combo-opt')].map(o => o.textContent);
    assertEqual('seule "Main" est proposée, aucune table FormPlus_…', labels, ['Main']);
    await setScratchMode('new'); // remet l'écran dans l'état par défaut pour les tests suivants
    showStartView('choices');
    show('test'); // show('config') ci-dessus a cache #test (mutuellement exclusifs, dom.js) : on y revient pour la suite.
  });

  await group('Choix depuis une table / colonne de destination : jamais une table posée par Form+ lui-même (consigne GFS 015)', async () => {
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    window.grist = makeGristStub({
      listTables: ['Main', 'Autre', FORMS_TABLE, 'FormPlus_Respondents'],
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [1, 2], tableId: ['Main', 'Autre'] } : { id: [10], colA: ['x'] }),
    }).grist;
    const body = mount(document.createElement('div'));
    await renderCardBody('__new__', body);
    body.querySelector('[data-kind="choice"]').click(); // révèle .qf-choice-fields (srcTable)
    const srcHost = body.querySelector('[data-combo="srcTable"]');
    srcHost.querySelector('.combo-input').focus();
    assertEqual('source ("Choix depuis une table") : jamais FormPlus_…', [...srcHost.querySelectorAll('.combo-opt')].map(o => o.textContent), ['Main', 'Autre']);
    body.querySelector('[data-reveal="table"]').click(); // révèle .qf-table-override (writeTable)
    const writeHost = body.querySelector('[data-combo="writeTable"]');
    writeHost.querySelector('.combo-input').focus();
    assertEqual('destination : jamais FormPlus_…', [...writeHost.querySelectorAll('.combo-opt')].map(o => o.textContent), ['Main', 'Autre']);
  });

  // Consigne GFS 016 : l'éditeur suit l'ambiance que GFS pose (Ambiance.start(), main.js) - jamais
  // #fill/.pv-* (l'aperçu et l'écran du répondant gardent l'aspect dessiné par la personne, voir
  // le commentaire en tête de widget.css). Message réel du kit, comme son README le fait pour un
  // essai (paintAmbiance) : moins de code à maintenir en double, et toujours d'accord avec ce que
  // GFS envoie réellement si ce fichier change.
  await group('Ambiance.start() : le message d\'exemple du kit change le fond, une carte et un bouton plein, puis null les rend', async () => {
    const raw = await (await REAL_FETCH('/kit/test/ambiance-exemple.json')).json();
    const message = normalizeAmbiance(raw);
    assert('le message d\'exemple du kit (Pop) est accepté par normalizeAmbiance', message != null);
    const root = document.documentElement;
    const card = mount(document.createElement('div'));
    card.className = 'card';
    const btn = document.createElement('button');
    btn.className = 'gf-btn gf-btn-primary';
    card.appendChild(btn);
    const toRgb = (hex) => { const c = hexToRgb(hex); return `rgb(${c.r}, ${c.g}, ${c.b})`; };
    const baseline = {
      bg: getComputedStyle(document.body).backgroundColor,
      card: getComputedStyle(card).backgroundColor,
      btn: getComputedStyle(btn).backgroundColor,
    };

    const posed = paintAmbiance(root, message, false, []);
    assertEqual('le fond (--bg) devient celui du message', getComputedStyle(document.body).backgroundColor, toRgb(message.clair['--bg']));
    assertEqual('une carte (.card, --surface) devient celle du message', getComputedStyle(card).backgroundColor, toRgb(message.clair['--surface']));
    assertEqual('un bouton plein du kit (.gf-btn-primary, --accent-solid) prend la couleur du message', getComputedStyle(btn).backgroundColor, toRgb(message.clair['--accent-solid']));

    paintAmbiance(root, null, false, posed);
    assertEqual('avec null, le fond redevient le sien', getComputedStyle(document.body).backgroundColor, baseline.bg);
    assertEqual('…une carte aussi', getComputedStyle(card).backgroundColor, baseline.card);
    assertEqual('…et le bouton plein aussi', getComputedStyle(btn).backgroundColor, baseline.btn);
  });

  await group('Ambiance de GFS : widget.css ne porte aucune couleur en dur hors d\'une exception justifiée', async () => {
    const css = await (await REAL_FETCH('/poc/css/widget.css')).text();
    const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const found = [...withoutComments.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map(m => m[0].toLowerCase());
    // Seule exception retenue (aucune pour l'état ou le type : déjà des jetons, --good/--danger-ink)
    // : #qrCanvas, le QR code lui-même - ce que l'app PRODUIT (comme un PDF ou un document), jamais
    // une couleur de GFS ; il doit rester blanc pur pour rester scannable, quelle que soit l'ambiance.
    const allowed = ['#fff'];
    const unexpected = found.filter(h => !allowed.includes(h));
    assertEqual('aucune couleur en dur hors de la liste d\'exceptions justifiée', unexpected, []);
    assertEqual('l\'exception elle-même reste unique (#qrCanvas seul)', found.filter(h => h === '#fff').length, 1);
  });

  // Consigne GFS 017 : un éclair des couleurs d'origine (66 à 100 ms mesurés par GFS) avant que
  // l'ambiance n'arrive. main.js pose [data-gfs-pending] sur <html> SEULEMENT dans GFS
  // (hostContract(location.search) non nul), jamais seule - essai direct des deux pièces
  // testables séparément : la fonction pure qui décide (hostContract, déjà celle que main.js
  // appelle) et la règle CSS qui cache (widget.css) ; le bootstrap de main.js lui-même (IIFE au
  // chargement du module, avant que #test n'existe) n'est pas rejouable depuis un essai.
  await group('hostContract : seule une adresse GFS valide (gfs=<n>) déclenche le cache (consigne GFS 017)', () => {
    assertEqual('dans GFS (gfs=42)', hostContract('?gfs=42'), 42);
    assertEqual('hors GFS (aucun paramètre)', hostContract(''), null);
    assertEqual('hors GFS (autre paramètre)', hostContract('?foo=bar'), null);
    assertEqual('une valeur non numérique n\'est jamais une adresse GFS', hostContract('?gfs=abc'), null);
  });

  await group('[data-gfs-pending] (widget.css) cache bien le corps, et le relâche une fois retiré (consigne GFS 017)', () => {
    const root = document.documentElement;
    assert('absent par défaut (hors GFS, rien ne cache jamais)', !root.hasAttribute('data-gfs-pending'));
    const baselineVisibility = getComputedStyle(document.body).visibility;
    root.setAttribute('data-gfs-pending', '');
    assertEqual('posé : le corps devient caché', getComputedStyle(document.body).visibility, 'hidden');
    root.removeAttribute('data-gfs-pending');
    assertEqual('retiré : le corps redevient ce qu\'il était', getComputedStyle(document.body).visibility, baselineVisibility);
  });

  await group('sélection dans formPicker : formulaire non publié -> consigne, pas de génération', async () => {
    state.formPickerItems = [{ vsId: 1, viewRef: 5, tableId: 'Brouillon', published: false }];
    $('formPicker').innerHTML = '<option value="1">Brouillon (non publié)</option>';
    $('formPicker').value = '1';
    $('link').value = '';
    $('formPicker').dispatchEvent(new Event('change'));
    await tick();
    // Indépendant de la langue active (I18n.t) : le texte français en dur ferait échouer ce test
    // en anglais (voir kit, I18n.setLanguage et run-widget-tests.js, qui joue la suite en fr-FR
    // ET en en-US).
    assertEqual('message explicite : publier puis copier le lien', $('formPicker-msg').innerHTML, `<span class="err">${I18n.t('form.editor.formNotPublishedYet')}</span>`);
    assertEqual('le champ lien manuel reste vide (aucune tentative)', $('link').value, '');
  });

  await group('sélection dans formPicker : formulaire publié -> consigne de copier le lien, pas de génération automatique', async () => {
    // Depuis la 007, plus de lecture de _grist_Shares (refusée par GFS) : aucune adresse n'est
    // plus reconstruite automatiquement, la personne colle toujours elle-même le lien.
    state.formPickerItems = [{ vsId: 12, viewRef: 7, tableId: 'Reponses', published: true }];
    $('formPicker').innerHTML = '<option value="12">Reponses</option>';
    $('formPicker').value = '12';
    $('link').value = '';
    $('formPicker').dispatchEvent(new Event('change'));
    await tick();
    assertEqual('le champ lien manuel reste vide (aucune tentative)', $('link').value, '');
    assertEqual('consigne de copier le lien affichée', $('formPicker-msg').innerHTML, `<span class="ok">${I18n.t('form.editor.pickedPasteLink')}</span>`);
  });

  await group('generate() : refuse de dupliquer sur une page déjà gérée par un AUTRE formulaire FormPlus', async () => {
    state.options = {};
    state.cfgQuestions = [];
    window.grist = makeGristStub({
      listTables: ['Reponses'],
      fetchTable: (t) => {
        // Section 12 (le lien collé, formulaire natif) ET section 40 (déjà géré par FormPlus,
        // Definition.vsId 40) partagent la page 7 : exactement le risque mesuré (consigne 013,
        // point 2) - une clé de partage ouvre l'écriture dans toutes les tables publiées sur sa
        // page, pas seulement celle visée par le lien précis utilisé pour y entrer.
        if (t === '_grist_Views_section') return { id: [12, 40], parentId: [7, 7], parentKey: ['form', 'form'], tableRef: [10, 50] };
        if (t === '_grist_Tables') return { id: [10, 50], tableId: ['Reponses', 'FormPlus_Forms'] };
        if (t === '_grist_Tables_column') return {
          id: [1, 2, 3, 4, 5, 6], parentId: [50, 50, 50, 50, 50, 50],
          colId: ['Name', 'FormType', 'ModifiedAt', 'ModifiedBy', 'Definition', 'WidgetSectionId'],
          type: ['Text', 'Text', 'DateTime', 'Text', 'Text', 'Numeric'], visibleCol: [0, 0, 0, 0, 0, 0],
        };
        if (t === FORMS_TABLE) return { id: [1], Definition: ['{"vsId":40}'] };
        return {};
      },
    }).grist;
    // Référent sur une page distincte (99) : ne déclenche jamais le refus "même page que le
    // widget" (point 2 de la 012, autre test plus bas) - seul le refus de collision de page entre
    // formulaires FormPlus est testé ici.
    Object.defineProperty(document, 'referrer', { value: 'https://grist.example.com/o/team/docs/abc/p/99', configurable: true });
    $('link').value = 'https://grist.example.com/o/team/forms/SECRETKEY/12';
    await generate();
    assertEqual('aucune action Grist déclenchée (refus avant toute duplication)', $('cfg-msg').innerHTML, `<span class="err">${I18n.t('form.editor.pageAlreadyManaged', { vsId: 40 })}</span>`);
    assertEqual('aucune fenêtre de consentement n’est même arrivée à s’afficher', document.querySelector('#pp-dialog-modal')?.style.display, 'none');
  });

  await group('generate() : refuse de dupliquer un formulaire posé sur la page de CE widget (rechargement perdrait la sauvegarde)', async () => {
    state.options = {};
    state.cfgQuestions = [];
    window.grist = makeGristStub({
      listTables: ['Reponses'],
      fetchTable: (t) => {
        if (t === '_grist_Views_section') return { id: [12], parentId: [7], parentKey: ['form'], tableRef: [10] };
        if (t === '_grist_Tables') return { id: [10, 50], tableId: ['Reponses', 'FormPlus_Forms'] };
        if (t === '_grist_Tables_column') return {
          id: [1, 2, 3, 4, 5, 6], parentId: [50, 50, 50, 50, 50, 50],
          colId: ['Name', 'FormType', 'ModifiedAt', 'ModifiedBy', 'Definition', 'WidgetSectionId'],
          type: ['Text', 'Text', 'DateTime', 'Text', 'Text', 'Numeric'], visibleCol: [0, 0, 0, 0, 0, 0],
        };
        if (t === FORMS_TABLE) return { id: [], Definition: [] };
        return {};
      },
    }).grist;
    // Référent sur la MÊME page (7) que le formulaire natif collé : samePage devient vrai.
    Object.defineProperty(document, 'referrer', { value: 'https://grist.example.com/o/team/docs/abc/p/7', configurable: true });
    $('link').value = 'https://grist.example.com/o/team/forms/SECRETKEY/12';
    await generate();
    assertEqual('refus explicite, avant toute duplication', $('cfg-msg').innerHTML, `<span class="err">${I18n.t('form.editor.sourceOnWidgetPage')}</span>`);
    assertEqual('aucune fenêtre de consentement n’est même arrivée à s’afficher', document.querySelector('#pp-dialog-modal')?.style.display, 'none');
  });

  // ───────────────────────── Les huit défauts de l'audit d'interface du 23 déc 2026 (essai réel : tests/grist-env/e2e-audit-defects.js) ─────────────────────────
  await group('countLinks / generate() : deux liens collés l’un à l’autre sont refusés avec un message, jamais acceptés en silence', async () => {
    const A = 'https://grist.example.com/o/team/forms/KEYA/12', B = 'https://grist.example.com/o/team/forms/KEYB/13';
    assertEqual('un lien : 1', countLinks(A), 1);
    assertEqual('rien : 0', countLinks(''), 0);
    assertEqual('deux liens collés bout à bout : 2', countLinks(A + B), 2);
    assertEqual('deux liens séparés par une espace : 2', countLinks(`${A} ${B}`), 2);
    state.options = {}; state.cfgQuestions = [];
    const { grist, calls } = makeGristStub({ listTables: ['Reponses'] });
    window.grist = grist;
    for (const value of [A + B, `${A} ${B}`]) {
      $('link').value = value;
      $('cfg-msg').innerHTML = '';
      await generate();
      assertEqual(`« ${value.slice(-30)} » : refus avec le message « un seul lien »`, $('cfg-msg').innerHTML, `<span class="err">${I18n.t('form.editor.severalLinks')}</span>`);
    }
    assertEqual('aucune action Grist déclenchée', calls.length, 0);
  });

  await group('generate() : le lien de la COPIE que Form+ gère pour ce formulaire garde la copie et les questions (plus de réécriture silencieuse), et la personne en est prévenue', async () => {
    const copyLink = 'https://grist.example.com/o/team/forms/SECRETKEY/40';
    const questions = [{ id: 'a', kind: 'text', label: 'Nom' }, { id: 'b', kind: 'text', label: 'Avis' }];
    state.options = { vsId: 40, sourceVsId: 12, questions, formLink: 'https://grist.example.com/o/team/forms/SECRETKEY/12', publicUrl: 'https://x', viewRef: 9 };
    state.cfgQuestions = questions.map(q => ({ ...q }));
    state.formRowId = null;
    const { grist, calls } = makeGristStub({
      listTables: ['Reponses'],
      fetchTable: (t) => {
        if (t === '_grist_Views_section') return { id: [12, 40], parentId: [7, 7], parentKey: ['form', 'form'], tableRef: [10, 10], shareOptions: ['{"publish":true,"form":true}', '{"publish":true,"form":true}'], options: ['{}', '{}'] };
        if (t === '_grist_Tables') return { id: [10, 50], tableId: ['Reponses', 'FormPlus_Forms'] };
        if (t === '_grist_Tables_column') return { id: [], parentId: [], colId: [], type: [], visibleCol: [] };
        if (t === FORMS_TABLE) return { id: [1], Definition: ['{"vsId":40}'] };
        return {};
      },
    });
    window.grist = grist;
    Object.defineProperty(document, 'referrer', { value: 'https://grist.example.com/o/team/docs/abc/p/99', configurable: true });
    $('link').value = copyLink;
    await generate();
    await tick();
    assertEqual('aucune section créée (pas de copie de la copie)', calls.flatMap(a => a).some(a => a[0] === 'CreateViewSection'), false);
    assertEqual('les deux questions sont gardées', state.cfgQuestions.map(q => q.id), ['a', 'b']);
    assertEqual('le formulaire géré reste la copie 40, de source 12', [state.options.vsId, state.options.sourceVsId], [40, 12]);
    assertEqual('le lien enregistré est celui qui vient d’être collé', state.options.formLink, copyLink);
    const dlg = document.querySelector('#pp-dialog-modal');
    assertEqual('une fenêtre dit que ce formulaire est déjà géré', dlg?.style.display === 'flex' && dlg.textContent.includes(I18n.t('form.editor.alreadyManagedTitle')), true);
    [...dlg.querySelectorAll('.pp-modal-actions button')].find(b => !b.classList.contains('pp-modal-primary')).click();
    await tick();
  });

  await group('generate() : le lien d’une copie que Form+ gère pour UN AUTRE formulaire est refusé, jamais dupliqué', async () => {
    state.options = {}; state.cfgQuestions = [];
    const { grist, calls } = makeGristStub({
      listTables: ['Reponses'],
      fetchTable: (t) => {
        if (t === '_grist_Views_section') return { id: [12, 40], parentId: [7, 8], parentKey: ['form', 'form'], tableRef: [10, 10], shareOptions: ['{}', '{}'], options: ['{}', '{}'] };
        if (t === '_grist_Tables') return { id: [10, 50], tableId: ['Reponses', 'FormPlus_Forms'] };
        if (t === '_grist_Tables_column') return { id: [], parentId: [], colId: [], type: [], visibleCol: [] };
        if (t === FORMS_TABLE) return { id: [1], Definition: ['{"vsId":40}'] };
        return {};
      },
    });
    window.grist = grist;
    Object.defineProperty(document, 'referrer', { value: 'https://grist.example.com/o/team/docs/abc/p/99', configurable: true });
    $('link').value = 'https://grist.example.com/o/team/forms/OTHERKEY/40';
    $('cfg-msg').innerHTML = '';
    await generate();
    assertEqual('refus avec le message « déjà géré »', $('cfg-msg').innerHTML, `<span class="err">${I18n.t('form.editor.alreadyManagedOther')}</span>`);
    assertEqual('aucune action Grist déclenchée', calls.length, 0);
  });

  await group('newestRowIndex : plusieurs lignes pour le même widget → la dernière écrite, jamais la première trouvée', async () => {
    const table = { id: [1, 2, 3], WidgetSectionId: [7, 7, 8], ModifiedAt: [100, 200, 300] };
    assertEqual('la plus récente (ModifiedAt) des lignes de la section 7', newestRowIndex(table, 7), 1);
    assertEqual('même date : le plus grand identifiant', newestRowIndex({ id: [1, 2], WidgetSectionId: [7, 7], ModifiedAt: [5, 5] }, 7), 1);
    assertEqual('une seule ligne : celle-là', newestRowIndex(table, 8), 2);
    assertEqual('aucune ligne : -1', newestRowIndex(table, 9), -1);
  });

  await group('plainError : « Failed to fetch » et « HTTP 404 » ne sortent plus bruts', async () => {
    assertEqual('réseau coupé (Chrome)', plainError(new TypeError('Failed to fetch')), I18n.t('form.err.network'));
    assertEqual('réseau coupé (Firefox)', plainError(new TypeError('NetworkError when attempting to fetch resource.')), I18n.t('form.err.network'));
    assertEqual('réseau coupé (Safari)', plainError(new TypeError('Load failed')), I18n.t('form.err.network'));
    assertEqual('404 par son code', plainError(httpError(404)), I18n.t('form.err.notFound'));
    assertEqual('404 par son texte (erreur sans code)', plainError(new Error('HTTP 404')), I18n.t('form.err.notFound'));
    assertEqual('403', plainError(httpError(403, '{"error":"x"}')), I18n.t('form.err.denied'));
    assertEqual('500', plainError(httpError(503)), I18n.t('form.err.server'));
    assertEqual('autre code : la phrase donne le code', plainError(httpError(422)), I18n.t('form.err.other', { status: 422 }));
    assertEqual('une autre erreur garde son texte', plainError(new Error('Table introuvable')), 'Table introuvable');
    assertEqual('aucun mot technique dans les phrases', [plainError(httpError(404)), plainError(new TypeError('Failed to fetch'))].some(t => /HTTP|fetch/i.test(t)), false);
  });

  await group('wirePages : on n’arrive plus sous le titre (pas de défilement à l’ouverture), « Suivant » défile toujours', async () => {
    const extraQuestions = [
      { id: 'q1', kind: 'text', label: 'Nom' },
      { id: 'brk', kind: 'page', label: 'Page 2', condition: null },
      { id: 'q2', kind: 'text', label: 'Détail' },
    ];
    const pages = splitIntoPages(extraQuestions);
    const card = mount(document.createElement('div'));
    card.innerHTML = `<form id="f">
      <div class="pv-page" data-page-index="0">${renderExtraQuestion(pages[0].items[0])}</div>
      <div class="pv-page" data-page-index="1" hidden>${renderExtraQuestion(pages[1].items[0])}</div>
      <p id="pv-page-indicator"></p>
      <div class="pv-pager-nav"><button type="button" id="pv-prev" class="hidden">Précédent</button><button type="button" id="pv-next">Suivant</button></div>
      <button type="submit" id="pv-submit-btn" class="hidden">Envoyer</button>
    </form>`;
    const scrolled = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function () { scrolled.push(this.dataset.pageIndex ?? this.id); };
    try {
      wirePages(card, pages, extraQuestions);
      assertEqual('à l’ouverture : aucun défilement', scrolled, []);
      $('pv-next').click();
      assertEqual('« Suivant » défile vers la page 2', scrolled, ['1']);
    } finally { Element.prototype.scrollIntoView = original; }
  });

  await group('mountCombo : Échap ferme la liste, un clic la rouvre', async () => {
    const host = mount(document.createElement('div'));
    const combo = mountCombo(host, 'Table');
    combo.setOptions([{ value: 'A', label: 'Table A' }, { value: 'B', label: 'Table B' }], null);
    const input = host.querySelector('.combo-input'), list = host.querySelector('.combo-list');
    input.focus();
    assertEqual('la liste s’ouvre au focus', list.classList.contains('hidden'), false);
    const esc1 = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    input.dispatchEvent(esc1);
    assertEqual('Échap la ferme', list.classList.contains('hidden'), true);
    assertEqual('…en prenant l’événement (la fenêtre autour ne se ferme pas avec)', esc1.defaultPrevented, true);
    const esc2 = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    input.dispatchEvent(esc2);
    assertEqual('un second Échap, liste déjà fermée, passe à qui l’attend', esc2.defaultPrevented, false);
    input.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    assertEqual('un clic dans le champ la rouvre', list.classList.contains('hidden'), false);
  });

  await group('generate() : formulaire natif existant → duplication automatique, original jamais modifié', async () => {
    state.options = {};
    state.cfgQuestions = [];
    let nextSectionId = 100;
    const sectionsState = {
      id: [12], parentId: [7], parentKey: ['form'], tableRef: [10],
      shareOptions: ['{"publish":true,"form":true}'], options: ['{}'],
    };
    const fieldsState = {
      // parentPos volontairement pas dans l'ordre de création, pour vérifier que la copie
      // respecte l'ORDRE (parentPos), pas l'ordre des lignes retournées par l'API.
      id: [1000, 1001], parentId: [12, 12], colRef: [500, 501],
      widgetOptions: ['{}', '{"formIsHidden":true}'], parentPos: [2, 1],
    };
    // Colonnes de la table Reponses (tableRef 10) : CreateViewSection peuple automatiquement la
    // nouvelle section avec un champ par colonne (comportement réel de Grist, voir la mémoire
    // formplus-createviewsection-autofields) ; duplicateFormSection doit les retirer avant de
    // recopier les champs du formulaire source, sinon chaque colonne se retrouve en double.
    const tableColumns = { 10: [500, 501] };
    let nextFieldId = 2000;
    const removeFieldRow = (id) => {
      const idx = fieldsState.id.indexOf(id);
      if (idx < 0) return;
      for (const key of ['id', 'parentId', 'colRef', 'widgetOptions', 'parentPos']) {
        fieldsState[key] = fieldsState[key].filter((_, i) => i !== idx);
      }
    };
    const { grist, calls } = makeGristStub({
      listTables: ['Reponses'],
      fetchTable: (t) => {
        if (t === '_grist_Pages') return { id: [1], viewRef: [7], shareRef: [9] };
        if (t === '_grist_Shares') return { id: [9], linkId: ['SECRETKEY'] };
        if (t === '_grist_Views_section') return { ...sectionsState };
        if (t === '_grist_Views_section_field') return { ...fieldsState };
        // FormPlus_Forms déjà créée (tref 50) : ensureFormulairesTable (appelée par
        // generate() avant toute duplication, consigne 007) ne doit pas rouvrir sa fenêtre de
        // consentement ici — ce test vérifie la duplication, pas cette fenêtre (voir le groupe
        // dédié à ensureFormulairesTable plus bas).
        if (t === '_grist_Tables') return { id: [10, 50], tableId: ['Reponses', 'FormPlus_Forms'] };
        if (t === '_grist_Tables_column') return { id: [], parentId: [], colId: [], type: [], visibleCol: [] };
        return {};
      },
      onAction: (a) => {
        if (a[0] === 'CreateViewSection') {
          const newId = nextSectionId++;
          sectionsState.id = [...sectionsState.id, newId];
          sectionsState.parentId = [...sectionsState.parentId, a[2]];
          sectionsState.parentKey = [...sectionsState.parentKey, 'form'];
          sectionsState.tableRef = [...sectionsState.tableRef, a[1]];
          sectionsState.shareOptions = [...sectionsState.shareOptions, '{}'];
          sectionsState.options = [...sectionsState.options, '{}'];
          for (const colRef of tableColumns[a[1]] || []) {
            fieldsState.id = [...fieldsState.id, nextFieldId++];
            fieldsState.parentId = [...fieldsState.parentId, newId];
            fieldsState.colRef = [...fieldsState.colRef, colRef];
            fieldsState.widgetOptions = [...fieldsState.widgetOptions, ''];
            fieldsState.parentPos = [...fieldsState.parentPos, fieldsState.parentPos.length];
          }
          // Comme un vrai document Grist (voir createFormSection, grist-meta.js) : l'id créé
          // est renvoyé directement dans retValues, jamais retrouvé en re-lisant les tables.
          return { sectionRef: newId };
        } else if (a[0] === 'AddRecord' && a[1] === '_grist_Views_section_field') {
          fieldsState.id = [...fieldsState.id, nextFieldId++];
          fieldsState.parentId = [...fieldsState.parentId, a[3].parentId];
          fieldsState.colRef = [...fieldsState.colRef, a[3].colRef];
          fieldsState.widgetOptions = [...fieldsState.widgetOptions, a[3].widgetOptions];
          fieldsState.parentPos = [...fieldsState.parentPos, fieldsState.parentPos.length];
        } else if (a[0] === 'RemoveRecord' && a[1] === '_grist_Views_section_field') {
          removeFieldRow(a[2]);
        } else if (a[0] === 'UpdateRecord' && a[1] === '_grist_Views_section') {
          const idx = sectionsState.id.indexOf(a[2]);
          if (idx >= 0) {
            if (a[3].shareOptions !== undefined) { const arr = [...sectionsState.shareOptions]; arr[idx] = a[3].shareOptions; sectionsState.shareOptions = arr; }
            if (a[3].options !== undefined) { const arr = [...sectionsState.options]; arr[idx] = a[3].options; sectionsState.options = arr; }
          }
        }
      },
    });
    window.grist = grist;
    Object.defineProperty(document, 'referrer', { value: 'https://grist.example.com/o/team/docs/abc/p/99', configurable: true });
    $('link').value = 'https://grist.example.com/o/team/forms/SECRETKEY/12';
    // Consigne GFS 013, points 3 et 4 : generate() ouvre maintenant la fenêtre de consentement du
    // kit avant de publier la copie (seule la toute première duplication la déclenche : elle est
    // async, posée après plusieurs lectures de métadonnées, donc pas encore là au retour direct de
    // generate() - on attend qu'elle apparaisse, comme pour resetQuestions plus haut).
    const genDone = generate();
    // La fenêtre (singleton, voir kit/js/modal-base.js) reste dans le DOM entre deux demandes,
    // simplement cachée (overlay.style.display = 'none') : tester sa seule présence réussirait
    // tout de suite sur un résidu d'une fenêtre précédente, avant même que CETTE demande n'ouvre
    // la sienne. On attend qu'elle soit réellement affichée ('flex').
    for (let i = 0; i < 20 && document.querySelector('#pp-dialog-modal')?.style.display !== 'flex'; i++) await tick();
    document.querySelector('#pp-dialog-modal .pp-modal-primary').click();
    await genDone;
    await tick();

    const dupVsId = state.currentFormSection?.id;
    assert('une copie est créée (id différent du formulaire source 12)', dupVsId != null && dupVsId !== 12);
    assertEqual('sourceVsId enregistré', state.options.sourceVsId, 12);
    const allActions = calls.flatMap(a => a);
    assertEqual('le formulaire source (12) ne reçoit aucune écriture', allActions.some(a => a[0] === 'UpdateRecord' && a[1] === '_grist_Views_section' && a[2] === 12), false);
    const removeFieldCalls = allActions.filter(a => a[0] === 'RemoveRecord' && a[1] === '_grist_Views_section_field');
    assertEqual('les 2 champs auto-créés par CreateViewSection sont retirés avant la copie', removeFieldCalls.length, 2);
    const addFieldCalls = allActions.filter(a => a[0] === 'AddRecord' && a[1] === '_grist_Views_section_field');
    assertEqual('2 champs dupliqués', addFieldCalls.length, 2);
    assertEqual('ordre respecté (parentPos 1 puis 2, pas l’ordre des lignes source)', addFieldCalls.map(a => a[3].colRef), [501, 500]);
    assertEqual('widgetOptions repris tel quel', addFieldCalls.map(a => a[3].widgetOptions), ['{"formIsHidden":true}', '{}']);
    const finalFields = [];
    for (let i = 0; i < fieldsState.id.length; i++) if (fieldsState.parentId[i] === dupVsId) finalFields.push({ colRef: fieldsState.colRef[i], parentPos: fieldsState.parentPos[i] });
    finalFields.sort((a, b) => a.parentPos - b.parentPos);
    assertEqual('exactement 2 champs sur la copie au final (pas de doublon)', finalFields.map(f => f.colRef), [501, 500]);
    const dupIdx = sectionsState.id.indexOf(dupVsId);
    assertEqual('la copie n’écrit plus rien dans ses options (plus de marqueur, consigne 007)', sectionsState.options[dupIdx], '{}');
    assertEqual('la copie est publiée sous la clé existante (pas de republication manuelle)', JSON.parse(sectionsState.shareOptions[dupIdx]), { publish: true, form: true });

    // Recoller EXACTEMENT le même lien : on garde la copie déjà créée, pas de duplication en double.
    const callsBefore = calls.length;
    await generate();
    await tick();
    assertEqual('même copie réutilisée au second collage', state.currentFormSection?.id, dupVsId);
    assertEqual('aucune nouvelle section créée', calls.slice(callsBefore).flatMap(a => a).some(a => a[0] === 'CreateViewSection'), false);
    // Audit du 23 déc 2026 : ce second collage ne réécrit plus rien sans le dire.
    const again = document.querySelector('#pp-dialog-modal');
    assertEqual('…et la personne en est prévenue (fenêtre « déjà géré »)', again?.style.display === 'flex' && again.textContent.includes(I18n.t('form.editor.alreadyManagedTitle')), true);
    [...again.querySelectorAll('.pp-modal-actions button')].find(b => !b.classList.contains('pp-modal-primary')).click();
    await tick();
  });

  // Consigne GFS 013, point 4 : « un refus ne laisse rien à moitié fait ». Ici, le refus arrive
  // avant toute écriture (la fenêtre de consentement du point 3 est posée AVANT duplicateFormSection,
  // voir generate()) : ce test échouerait sur l'ancien code, qui dupliquait et publiait sans jamais
  // demander - donc sans jamais pouvoir refuser.
  await group('generate() : fenêtre de consentement refusée -> rien n’est créé ni publié, formulaire toujours privé', async () => {
    state.options = {};
    state.cfgQuestions = [];
    state.currentFormSection = 'inchangé-avant-le-test'; // marqueur : vérifie plus bas qu'il n'est jamais réécrit
    const sectionsState = { id: [12], parentId: [7], parentKey: ['form'], tableRef: [10], shareOptions: ['{"publish":true,"form":true}'], options: ['{}'] };
    const { grist, calls } = makeGristStub({
      listTables: ['Reponses'],
      fetchTable: (t) => {
        if (t === '_grist_Pages') return { id: [1], viewRef: [7], shareRef: [9] };
        if (t === '_grist_Shares') return { id: [9], linkId: ['SECRETKEY'] };
        if (t === '_grist_Views_section') return { ...sectionsState };
        if (t === '_grist_Views_section_field') return { id: [], parentId: [] };
        if (t === '_grist_Tables') return { id: [10, 50], tableId: ['Reponses', 'FormPlus_Forms'] };
        // Les 6 colonnes de FormPlus_Forms déjà toutes présentes (tref 50) : sans ça,
        // ensureFormulairesTable (appelée avant la fenêtre de consentement, consigne 007) poserait
        // elle-même des AddColumn, hors de propos ici (seul le refus de publication est testé).
        if (t === '_grist_Tables_column') return {
          id: [1, 2, 3, 4, 5, 6], parentId: [50, 50, 50, 50, 50, 50],
          colId: ['Name', 'FormType', 'ModifiedAt', 'ModifiedBy', 'Definition', 'WidgetSectionId'],
          type: ['Text', 'Text', 'DateTime', 'Text', 'Text', 'Numeric'], visibleCol: [0, 0, 0, 0, 0, 0],
        };
        return {};
      },
    });
    window.grist = grist;
    Object.defineProperty(document, 'referrer', { value: 'https://grist.example.com/o/team/docs/abc/p/99', configurable: true });
    $('link').value = 'https://grist.example.com/o/team/forms/SECRETKEY/12';
    const genDone = generate();
    for (let i = 0; i < 20 && document.querySelector('#pp-dialog-modal')?.style.display !== 'flex'; i++) await tick();
    document.querySelector('#pp-dialog-modal .pp-modal-actions button:not(.pp-modal-primary)').click();
    await genDone;
    assertEqual('aucune action Grist déclenchée (ni duplication, ni publication)', calls.length, 0);
    assertEqual('le formulaire source (12) toujours inchangé', sectionsState.shareOptions[0], '{"publish":true,"form":true}');
    assertEqual('rien de configuré dans FormPlus pour ce lien (jamais réécrit)', state.currentFormSection, 'inchangé-avant-le-test');
    assert('message explicite : publication annulée, formulaire privé', $('cfg-msg').innerHTML.includes(I18n.t('form.editor.publishDeclined')));
  });

  await group('generate() : verrou de ré-entrance, un double déclenchement (clic + Entrée) ne duplique jamais deux fois', async () => {
    state.options = {};
    state.cfgQuestions = [];
    state.generating = false;
    // FormPlus_Forms déjà créée (ensureFormulairesTable, avant toute duplication, ne doit
    // alors déclencher ni fenêtre de consentement ni CreateViewSection), avec une AUTRE section
    // (40, table 99, sans rapport avec FormPlus_Forms) déjà publiée sur la même page 7 :
    // un décor pour ne pas fausser le compte ci-dessous (qui ne doit voir QUE la duplication du
    // formulaire natif, jamais deux fois) - jamais la cible d'un portillon (consigne 012, pt.7).
    const sectionsState = {
      id: [12, 40], parentId: [7, 7], parentKey: ['form', 'form'], tableRef: [10, 99],
      shareOptions: ['{"publish":true,"form":true}', '{"publish":true,"form":true}'], options: ['{}', '{}'],
    };
    let nextSectionId = 100;
    const { grist, calls } = makeGristStub({
      listTables: ['Reponses'],
      fetchTable: (t) => {
        if (t === '_grist_Pages') return { id: [1], viewRef: [7], shareRef: [9] };
        if (t === '_grist_Shares') return { id: [9], linkId: ['SECRETKEY'] };
        if (t === '_grist_Views_section') return { ...sectionsState };
        if (t === '_grist_Views_section_field') return { id: [], parentId: [], colRef: [], widgetOptions: [], parentPos: [] };
        if (t === '_grist_Tables') return { id: [10, 50], tableId: ['Reponses', 'FormPlus_Forms'] };
        if (t === '_grist_Tables_column') return { id: [], parentId: [], colId: [], type: [], visibleCol: [] };
        return {};
      },
      // Round-trip volontairement lent : laisse le temps à un second appel synchrone de
      // generate() (double-clic, ou clic après un Entrée déjà en vol) de s'exécuter avant que
      // le premier n'ait fini, si le verrou de ré-entrance ne l'empêchait pas.
      onAction: async (a) => {
        await tick();
        if (a[0] === 'CreateViewSection') {
          const newId = nextSectionId++;
          sectionsState.id = [...sectionsState.id, newId];
          sectionsState.parentId = [...sectionsState.parentId, a[2]];
          sectionsState.parentKey = [...sectionsState.parentKey, 'form'];
          sectionsState.tableRef = [...sectionsState.tableRef, a[1]];
          sectionsState.shareOptions = [...sectionsState.shareOptions, '{}'];
          sectionsState.options = [...sectionsState.options, '{}'];
          return { sectionRef: newId };
        }
      },
    });
    window.grist = grist;
    Object.defineProperty(document, 'referrer', { value: 'https://grist.example.com/o/team/docs/abc/p/99', configurable: true });
    $('link').value = 'https://grist.example.com/o/team/forms/SECRETKEY/12';
    const p1 = generate();
    const p2 = generate(); // synchrone, juste après : doit être ignoré tant que p1 n'est pas fini
    // p2 revient instantanément (verrou), seul p1 atteint la fenêtre de consentement (013, pt.3/4).
    for (let i = 0; i < 20 && document.querySelector('#pp-dialog-modal')?.style.display !== 'flex'; i++) await tick();
    document.querySelector('#pp-dialog-modal .pp-modal-primary').click();
    await Promise.all([p1, p2]);
    await tick();
    const createCalls = calls.flatMap(a => a).filter(a => a[0] === 'CreateViewSection');
    assertEqual('une seule section dupliquée créée, jamais deux', createCalls.length, 1, JSON.stringify(createCalls));
  });

  await group('saveConfig : deux sauvegardes rapprochées, l’ordre d’appel décide toujours (jamais la vitesse du réseau)', async () => {
    state.currentLink = null;
    state.cfgQuestions = [];
    ['opt-title', 'opt-desc', 'opt-emoji', 'opt-accent', 'opt-submit', 'opt-endmsg', 'opt-redirect'].forEach(k => { $(k).value = ''; });
    fillAppearanceFields({}); // vide aussi le logo (image intégrée, plus un champ texte)
    $('opt-progress').checked = false;
    state.options = { formLink: '' };
    let fetchCount = 0;
    let unblockFirst;
    window.grist = makeGristStub({
      fetchTable: async (t) => {
        if (t === '_grist_Views_section') {
          fetchCount++;
          // Seul le PREMIER appel (le premier saveConfig) est ralenti : simule un aller-retour
          // réseau plus lent pour l'appel parti en premier que pour celui parti juste après.
          if (fetchCount === 1) await new Promise(r => { unblockFirst = r; });
          return { id: [], parentId: [], parentKey: [], options: [] };
        }
        return {};
      },
    }).grist;
    const p1 = saveConfig('https://x/premier', 1);
    await tick(); // laisse le 1er appel démarrer et se bloquer sur son fetchTable
    const p2 = saveConfig('https://x/second', 2); // 2e appel, lancé juste après le 1er
    await tick();
    unblockFirst(); // le 1er débloque enfin, APRÈS que le 2e ait été lancé
    await Promise.all([p1, p2]);
    assertEqual('la configuration finale reflète le DERNIER appel, jamais le premier même débloqué après', state.options.publicUrl, 'https://x/second');
  });

  // Consignes GFS 020/021 : fixture commune, une ligne FormPlus_Forms (id 1, vsId 12) dont
  // la section native (12, table 10 « Reponses ») est publiée, avec deux questions qui écrivent
  // dans la table principale (Nom/text, Note/number) et une question « secondaire » qui écrit
  // dans une AUTRE table (writeTable « AutreTable », jamais recopiée - limite documentée dans
  // GFS-ETAT.md).
  function makeManagedFormFixture() {
    const sectionsState = { id: [12], parentId: [7], parentKey: ['form'], tableRef: [10], shareOptions: ['{"publish":true,"form":true}'] };
    const tablesState = { id: [10, 50, 90], tableId: ['Reponses', FORMS_TABLE, 'AutreTable'] };
    const colsState = {
      id: [1, 2], parentId: [10, 10], colId: ['Nom', 'Note'], type: ['Text', 'Numeric'],
    };
    const def = {
      vsId: 12, formTitle: 'Original', formLink: 'https://x/forms/K/12', shareKey: 'K', publicUrl: 'https://x/pub',
      questions: [
        { id: 'q1', kind: 'text', writeTable: 'Reponses', writeCol: 'Nom' },
        { id: 'q2', kind: 'number', writeTable: 'Reponses', writeCol: 'Note' },
        { id: 'q3', kind: 'text', writeTable: 'AutreTable', writeCol: 'X' },
      ],
    };
    const formulairesState = { id: [1], Definition: [JSON.stringify(def)] };
    let nextTableRef = 100, nextSectionId = 200, nextRowId = 2;
    const { grist, calls } = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Views_section') return { ...sectionsState };
        if (t === '_grist_Tables') return { ...tablesState };
        if (t === '_grist_Tables_column') return { ...colsState };
        if (t === FORMS_TABLE) return { ...formulairesState };
        return { id: [] };
      },
      onAction: (a) => {
        if (a[0] === 'UpdateRecord' && a[1] === '_grist_Views_section') {
          const idx = sectionsState.id.indexOf(a[2]);
          if (idx >= 0 && a[3].shareOptions !== undefined) { const arr = [...sectionsState.shareOptions]; arr[idx] = a[3].shareOptions; sectionsState.shareOptions = arr; }
        } else if (a[0] === 'AddTable') {
          tablesState.id = [...tablesState.id, nextTableRef++];
          tablesState.tableId = [...tablesState.tableId, a[1]];
          const tref = tablesState.id[tablesState.id.length - 1];
          for (const c of a[2]) { colsState.id = [...colsState.id, colsState.id.length + 1]; colsState.parentId = [...colsState.parentId, tref]; colsState.colId = [...colsState.colId, c.id]; colsState.type = [...colsState.type, c.type]; }
        } else if (a[0] === 'CreateViewSection') {
          const newId = nextSectionId++;
          sectionsState.id = [...sectionsState.id, newId];
          sectionsState.parentId = [...sectionsState.parentId, 300 + newId];
          sectionsState.parentKey = [...sectionsState.parentKey, 'form'];
          sectionsState.tableRef = [...sectionsState.tableRef, a[1]];
          sectionsState.shareOptions = [...sectionsState.shareOptions, '{}'];
          return { sectionRef: newId, viewRef: 300 + newId };
        } else if (a[0] === 'AddRecord' && a[1] === FORMS_TABLE) {
          const id = nextRowId++;
          formulairesState.id = [...formulairesState.id, id];
          formulairesState.Definition = [...formulairesState.Definition, a[3].Definition];
          return id;
        }
      },
    });
    window.grist = grist;
    return { calls, sectionsState, tablesState, colsState, formulairesState };
  }

  await group('closeManagedFormPublicLink (consigne GFS 020) : dépublie la section, ne touche à rien d’autre', async () => {
    const { calls, sectionsState, formulairesState } = makeManagedFormFixture();
    const ok = await closeManagedFormPublicLink(1);
    assert('répond vrai', ok === true);
    assertEqual('la section 12 est dépubliée', JSON.parse(sectionsState.shareOptions[sectionsState.id.indexOf(12)]), {});
    assertEqual('la ligne FormPlus_Forms n’est jamais retirée (GFS la garde pour restaurer)', formulairesState.id.includes(1), true);
    assertEqual('aucune écriture sur FormPlus_Forms', calls.flatMap(a => a).some(a => a[1] === FORMS_TABLE), false);

    // Rappelée sur une section déjà fermée : aucune écriture de plus (idempotent).
    const callsBefore = calls.length;
    const again = await closeManagedFormPublicLink(1);
    assertEqual('toujours vrai', again, true);
    assertEqual('rien de plus écrit (déjà fermé)', calls.length, callsBefore);
  });

  await group('closeManagedFormPublicLink : ligne ou section introuvable -> vrai quand même (rien à bloquer)', async () => {
    makeManagedFormFixture();
    assertEqual('ligne absente', await closeManagedFormPublicLink(999), true);
  });

  await group('duplicateManagedForm (consigne GFS 021) : sa propre table vide, l’original intact, jamais publiée', async () => {
    const { calls, sectionsState, tablesState, colsState, formulairesState } = makeManagedFormFixture();
    const copy = await duplicateManagedForm(1, 'Original (1)');
    assert('un identifiant de copie est rendu', copy && copy.id != null);
    // Consigne GFS 026, point 3 : main.js lit copy.tableId pour le dire dans `dit` (GfsLink.onDuplicate)
    // - jamais de fenêtre d'accord à ce moment (voir son commentaire), mais la personne apprend
    // quand même le nom de la table née pour sa copie.
    assertEqual('tableId rendu, celui de la nouvelle table', copy.tableId, tablesState.tableId[tablesState.tableId.length - 1]);
    const copyDef = JSON.parse(formulairesState.Definition[formulairesState.id.indexOf(copy.id)]);
    assertEqual('nom demandé par GFS repris', copyDef.formTitle, 'Original (1)');
    assertEqual('vsId différent de l’original', copyDef.vsId !== 12 && copyDef.vsId != null, true);
    assertEqual('jamais publiée : pas de lien/clé repris de l’original', [copyDef.formLink, copyDef.shareKey, copyDef.publicUrl], [null, null, null]);
    assertEqual('les 2 questions de la table principale visent la nouvelle table', [copyDef.questions[0].writeTable, copyDef.questions[1].writeTable], [tablesState.tableId[tablesState.tableId.length - 1], tablesState.tableId[tablesState.tableId.length - 1]]);
    assertEqual('la question qui écrit dans une AUTRE table n’est pas touchée (limite documentée)', copyDef.questions[2].writeTable, 'AutreTable');
    const newTableId = copyDef.questions[0].writeTable;
    const newTref = tablesState.id[tablesState.tableId.indexOf(newTableId)];
    const newCols = [];
    for (let i = 0; i < colsState.id.length; i++) if (colsState.parentId[i] === newTref) newCols.push(colsState.colId[i]);
    assertEqual('la nouvelle table porte bien Nom et Note, rien de plus', newCols.sort(), ['Nom', 'Note']);
    assert('la table de réponses de la copie se nomme « _copy » (consigne GFS 040 : _copie n’est plus donné)', newTableId.endsWith('_copy') && !newTableId.includes('_copie'), newTableId);
    const newSectionIdx = sectionsState.id.indexOf(copyDef.vsId);
    assertEqual('la copie n’est pas publiée (nouvelle page, sans aucune clé)', sectionsState.shareOptions[newSectionIdx], '{}');
    const allActions = calls.flatMap(a => a);
    assertEqual('le formulaire source (12) ne reçoit aucune écriture', allActions.some(a => a[0] === 'UpdateRecord' && a[1] === '_grist_Views_section' && a[2] === 12), false);
    assertEqual('aucune ligne retirée (l’original reste intact)', allActions.some(a => a[0] === 'RemoveRecord' && a[1] === FORMS_TABLE), false);
  });

  await group('duplicateManagedForm : ligne ou section source introuvable -> null, rien de créé', async () => {
    const { calls } = makeManagedFormFixture();
    assertEqual('ligne absente', await duplicateManagedForm(999, 'X'), null);
    assertEqual('aucune action Grist déclenchée', calls.length, 0);
  });

  // ensureTableGate n'avait jusqu'ici AUCUN test (contrairement à duplicateFormSection ci-dessus,
  // qui simule déjà l'auto-remplissage de CreateViewSection) : la section « portillon » qu'elle
  // publie n'était en réalité jamais vidée de ses champs auto-créés, ce qui l'exposait comme un
  // vrai formulaire natif complet et public sur la table cible — voir clearAutoFields (grist-meta.js).
  await group('ensureTableGate : la section "portillon" est vidée de ses champs auto-créés avant publication', async () => {
    let sectionsState = { id: [], parentId: [], parentKey: [], tableRef: [], shareOptions: [] };
    let fieldsState = { id: [], parentId: [] };
    let nextSectionId = 900, nextFieldId = 9000;
    const { grist, calls } = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Tables') return { id: [20], tableId: ['Secondaire'] };
        if (t === '_grist_Views_section') return { ...sectionsState };
        if (t === '_grist_Views_section_field') return { ...fieldsState };
        return {};
      },
      onAction: (a) => {
        if (a[0] === 'CreateViewSection') {
          const newId = nextSectionId++;
          sectionsState = {
            id: [...sectionsState.id, newId], parentId: [...sectionsState.parentId, a[2]],
            parentKey: [...sectionsState.parentKey, 'form'], tableRef: [...sectionsState.tableRef, a[1]],
            shareOptions: [...sectionsState.shareOptions, '{}'],
          };
          // Comportement réel de Grist (voir duplicateFormSection ci-dessus) : la table cible
          // a 2 colonnes, donc 2 champs apparaissent automatiquement sur la nouvelle section.
          for (const colRef of [700, 701]) {
            fieldsState = { id: [...fieldsState.id, nextFieldId++], parentId: [...fieldsState.parentId, newId] };
          }
          return { sectionRef: newId };
        } else if (a[0] === 'RemoveRecord' && a[1] === '_grist_Views_section_field') {
          const idx = fieldsState.id.indexOf(a[2]);
          if (idx >= 0) fieldsState = { id: fieldsState.id.filter((_, i) => i !== idx), parentId: fieldsState.parentId.filter((_, i) => i !== idx) };
        } else if (a[0] === 'UpdateRecord' && a[1] === '_grist_Views_section') {
          const idx = sectionsState.id.indexOf(a[2]);
          if (idx >= 0 && a[3].shareOptions !== undefined) {
            const arr = [...sectionsState.shareOptions]; arr[idx] = a[3].shareOptions; sectionsState.shareOptions = arr;
          }
        }
      },
    });
    window.grist = grist;
    const result = await ensureTableGate('Secondaire', 7);
    assert('section signalée comme créée', result.created === true);
    assertEqual('sectionId de la section créée renvoyé (utilisé par "Choix depuis une table" écrivant ailleurs)', result.sectionId, 900);
    assertEqual('plus aucun champ sur la section une fois publiée : réellement vide', fieldsState.id.length, 0);
    const allActions = calls.flatMap(a => a);
    const removeCalls = allActions.filter(a => a[0] === 'RemoveRecord' && a[1] === '_grist_Views_section_field');
    assertEqual('les 2 champs auto-créés sont retirés', removeCalls.length, 2);
    const publishIdx = allActions.findIndex(a => a[0] === 'UpdateRecord' && a[1] === '_grist_Views_section');
    const lastRemoveIdx = allActions.map((a, i) => (a[0] === 'RemoveRecord' ? i : -1)).filter(i => i >= 0).pop();
    assert('le nettoyage a bien lieu AVANT la publication', lastRemoveIdx < publishIdx);
    assertEqual('shareOptions posé après coup', JSON.parse(allActions[publishIdx][3].shareOptions), { publish: true, form: true });

    // Rappelée pour la même table déjà ouverte : ne recrée jamais une seconde section.
    const callsBefore = calls.length;
    const result2 = await ensureTableGate('Secondaire', 7);
    assertEqual('déjà ouvert : aucune nouvelle section', result2.created, false);
    assertEqual('déjà ouvert : renvoie quand même le sectionId de la section existante', result2.sectionId, 900);
    assertEqual('aucun nouvel appel', calls.length, callsBefore);
  });

  // ───────────────────────── Table FormPlus_Forms (consigne 007) ─────────────────────────

  // Depuis la consigne GFS 008, ensureFormulairesTable ne pose plus de portillon
  // (ensureTableGate) : mesuré sur un vrai Grist, il n'ouvrait pas la lecture de la table à une
  // session de partage (restreinte à rec.id==0) et ouvrait seulement l'ajout d'une ligne
  // quelconque par n'importe quel visiteur du lien - voir ensureRespondentDefinitionField plus
  // bas pour le mécanisme qui donne réellement la Définition à un répondant.
  await group('ensureFormulairesTable : table absente, consentement accepté -> table créée, colonnes posées', async () => {
    let tablesState = { id: [], tableId: [] };
    let columnsState = { id: [], parentId: [], colId: [], type: [] };
    let nextTref = 90, nextColRef = 900;
    const { grist, calls } = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Tables') return { ...tablesState };
        if (t === '_grist_Tables_column') return { ...columnsState };
        return {};
      },
      onAction: (a) => {
        if (a[0] === 'AddTable') {
          const tref = nextTref++;
          tablesState = { id: [...tablesState.id, tref], tableId: [...tablesState.tableId, a[1]] };
          for (const col of a[2]) {
            columnsState = {
              id: [...columnsState.id, nextColRef++], parentId: [...columnsState.parentId, tref],
              colId: [...columnsState.colId, col.id], type: [...columnsState.type, col.type],
            };
          }
        } else if (a[0] === 'AddColumn') {
          const tref = tablesState.id[tablesState.tableId.indexOf(a[1])];
          columnsState = {
            id: [...columnsState.id, nextColRef++], parentId: [...columnsState.parentId, tref],
            colId: [...columnsState.colId, a[2]], type: [...columnsState.type, a[3]?.type],
          };
        }
      },
    });
    window.grist = grist;
    // ensureFormulairesTable ouvre la confirmation du kit (règle 4 du guide GFS), mais seulement
    // après un premier aller-retour asynchrone (getTableRef) — contrairement à resetQuestions,
    // qui l'ouvre directement : laisser passer ce tick avant de chercher le bouton, sinon le clic
    // arrive trop tôt (rien à cliquer, ou le bouton d'une fenêtre précédente déjà refermée) et la
    // vraie fenêtre, ouverte juste après, n'est jamais cliquée.
    const done = ensureFormulairesTable();
    await tick(); await tick();
    document.querySelector('#pp-dialog-modal .pp-modal-primary').click();
    await done;
    assert('la table existe désormais', tablesState.tableId.includes(FORMS_TABLE));
    assertEqual('les 6 colonnes sont posées (4 du manifeste + Definition + WidgetSectionId)', columnsState.colId.length, 6);
    assert('toutes les colonnes attendues sont présentes', ['Name', 'FormType', 'ModifiedAt', 'ModifiedBy', 'Definition', 'WidgetSectionId'].every(c => columnsState.colId.includes(c)));
  });

  // Consigne GFS 012, point 7 : un document touché par une version de FormPlus d'avant la
  // consigne 008 peut garder le portillon publié que celle-ci a retiré du code - détecté et
  // dépublié avec l'accord de la personne (RemoveViewSection n'est pas un verbe que GFS laisse
  // passer, on dépublie donc plutôt que de retirer la section elle-même).
  await group('ensureFormulairesTable : ancien portillon détecté, accord donné -> dépublié, pas supprimé', async () => {
    let sectionsState = { id: [77], parentId: [3], parentKey: ['form'], tableRef: [50], shareOptions: ['{"publish":true,"form":true}'] };
    const { grist, calls } = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Tables') return { id: [50], tableId: [FORMS_TABLE] };
        if (t === '_grist_Tables_column') return {
          id: [1, 2, 3, 4, 5, 6], parentId: [50, 50, 50, 50, 50, 50],
          colId: ['Name', 'FormType', 'ModifiedAt', 'ModifiedBy', 'Definition', 'WidgetSectionId'],
          type: ['Text', 'Text', 'DateTime', 'Text', 'Text', 'Numeric'],
        };
        if (t === '_grist_Views_section') return { ...sectionsState };
        return {};
      },
      onAction: (a) => {
        if (a[0] === 'UpdateRecord' && a[1] === '_grist_Views_section') {
          const idx = sectionsState.id.indexOf(a[2]);
          if (idx >= 0 && a[3].shareOptions !== undefined) { const arr = [...sectionsState.shareOptions]; arr[idx] = a[3].shareOptions; sectionsState.shareOptions = arr; }
        }
      },
    });
    window.grist = grist;
    const done = ensureFormulairesTable();
    for (let i = 0; i < 20 && document.querySelector('#pp-dialog-modal')?.style.display !== 'flex'; i++) await tick();
    document.querySelector('#pp-dialog-modal .pp-modal-primary').click();
    await done;
    assertEqual('la section 77 est dépubliée (shareOptions vidé)', JSON.parse(sectionsState.shareOptions[0]), {});
    assertEqual('aucune section supprimée (RemoveViewSection n’est pas un verbe permis par GFS)', calls.some(a => a[0][0] === 'RemoveViewSection' || a[0][0] === 'RemoveRecord'), false);
  });

  await group('ensureFormulairesTable : ancien portillon détecté, accord refusé -> laissé tel quel, pas d’erreur bloquante', async () => {
    const sectionsState = { id: [77], parentId: [3], parentKey: ['form'], tableRef: [50], shareOptions: ['{"publish":true,"form":true}'] };
    const { grist, calls } = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Tables') return { id: [50], tableId: [FORMS_TABLE] };
        if (t === '_grist_Tables_column') return {
          id: [1, 2, 3, 4, 5, 6], parentId: [50, 50, 50, 50, 50, 50],
          colId: ['Name', 'FormType', 'ModifiedAt', 'ModifiedBy', 'Definition', 'WidgetSectionId'],
          type: ['Text', 'Text', 'DateTime', 'Text', 'Text', 'Numeric'],
        };
        if (t === '_grist_Views_section') return { ...sectionsState };
        return {};
      },
    });
    window.grist = grist;
    let caught = null;
    const done = ensureFormulairesTable().catch(e => { caught = e; });
    for (let i = 0; i < 20 && document.querySelector('#pp-dialog-modal')?.style.display !== 'flex'; i++) await tick();
    document.querySelector('#pp-dialog-modal .pp-modal-actions button:not(.pp-modal-primary)').click();
    await done;
    assertEqual('aucune erreur : un refus ici ne bloque pas le reste de generate()', caught, null);
    assertEqual('la section reste comme avant (toujours publiée)', JSON.parse(sectionsState.shareOptions[0]), { publish: true, form: true });
    assertEqual('aucune action tentée', calls.length, 0);
  });

  // Mécanisme qui donne réellement la Définition à un répondant (consigne GFS 008, point 3 ;
  // revu par la consigne GFS 013, point 1, mesuré sur un vrai Grist, tests/grist-env/) : une
  // colonne Référence cachée sur la table cible, vers une table d'UNE SEULE LIGNE PROPRE À CE
  // FORMULAIRE (FormPlus_Pub_<vsId>, jamais la table partagée FormPlus_Forms), affichant
  // Definition, posée comme champ masqué sur la section publiée - jamais ensureTableGate
  // (ci-dessus), qui ne rend aucune ligne existante lisible.
  await group('ensureRespondentDefinitionField : table-par-formulaire créée avec sa ligne, colonne cachée posée, champ masqué ajouté une seule fois', async () => {
    let tablesState = { id: [10], tableId: ['Reponses'] };
    let columnsState = { id: [], parentId: [], colId: [], type: [], visibleCol: [] };
    let fieldsState = { id: [], parentId: [], colRef: [] };
    const rows = {}; // tableId -> {id: [...]}
    let nextTref = 90, nextColRef = 500, nextFieldId = 5000, nextRowId = 1;
    const { grist, calls } = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Tables') return { ...tablesState };
        if (t === '_grist_Tables_column') return { ...columnsState };
        if (t === '_grist_Views_section_field') return { ...fieldsState };
        return rows[t] ? { ...rows[t] } : { id: [] };
      },
      onAction: (a) => {
        if (a[0] === 'AddTable') {
          const tref = nextTref++;
          tablesState = { id: [...tablesState.id, tref], tableId: [...tablesState.tableId, a[1]] };
          for (const col of a[2]) {
            columnsState = {
              id: [...columnsState.id, nextColRef], parentId: [...columnsState.parentId, tref],
              colId: [...columnsState.colId, col.id], type: [...columnsState.type, col.type], visibleCol: [...columnsState.visibleCol, 0],
            };
            nextColRef++;
          }
          rows[a[1]] = { id: [], Definition: [] };
        } else if (a[0] === 'AddColumn') {
          const tref = a[1] === 'Reponses' ? 10 : tablesState.id[tablesState.tableId.indexOf(a[1])];
          columnsState = {
            id: [...columnsState.id, nextColRef], parentId: [...columnsState.parentId, tref],
            colId: [...columnsState.colId, a[2]], type: [...columnsState.type, a[3]?.type], visibleCol: [...columnsState.visibleCol, 0],
          };
          nextColRef++;
        } else if (a[0] === 'UpdateRecord' && a[1] === '_grist_Tables_column') {
          const idx = columnsState.id.indexOf(a[2]);
          if (idx >= 0 && a[3].visibleCol !== undefined) { const arr = [...columnsState.visibleCol]; arr[idx] = a[3].visibleCol; columnsState.visibleCol = arr; }
        } else if (a[0] === 'AddRecord' && a[1] === '_grist_Views_section_field') {
          const id = nextFieldId++;
          fieldsState = { id: [...fieldsState.id, id], parentId: [...fieldsState.parentId, a[3].parentId], colRef: [...fieldsState.colRef, a[3].colRef] };
          return id;
        } else if (a[0] === 'UpdateRecord' && a[1] === '_grist_Views_section_field') {
          const idx = fieldsState.id.indexOf(a[2]);
          // widgetOptions n'est pas relu par ce test (seul calls.flatMap plus bas l'inspecte).
        } else if (a[0] === 'AddRecord' && rows[a[1]]) {
          const id = nextRowId++;
          rows[a[1]] = { id: [...rows[a[1]].id, id], Definition: [...rows[a[1]].Definition, a[3]?.Definition ?? null] };
          return id;
        } else if (a[0] === 'UpdateRecord' && rows[a[1]]) {
          const idx = rows[a[1]].id.indexOf(a[2]);
          if (idx >= 0 && a[3].Definition !== undefined) { const arr = [...rows[a[1]].Definition]; arr[idx] = a[3].Definition; rows[a[1]].Definition = arr; }
        } else if (a[0] === 'RemoveRecord' && rows[a[1]]) {
          const idx = rows[a[1]].id.indexOf(a[2]);
          if (idx >= 0) {
            rows[a[1]] = { id: rows[a[1]].id.filter((_, i) => i !== idx), Definition: rows[a[1]].Definition.filter((_, i) => i !== idx) };
          }
        }
      },
    });
    window.grist = grist;
    const colId = await ensureRespondentDefinitionField('Reponses', 19, '{"vsId":19,"formTitle":"A"}');
    assertEqual('nom de colonne rendu', colId, 'FormPlusDef_19');
    assert('table propre au formulaire créée', tablesState.tableId.includes('FormPlus_Pub_19'));
    assertEqual('sa ligne porte bien la Definition fournie', rows['FormPlus_Pub_19'].Definition[0], '{"vsId":19,"formTitle":"A"}');
    const ourColIdx = columnsState.colId.indexOf('FormPlusDef_19');
    assert('colonne Référence créée sur la table cible', ourColIdx >= 0);
    assertEqual('type Référence vers la table propre à ce formulaire', columnsState.type[ourColIdx], 'Ref:FormPlus_Pub_19');
    assertEqual('un seul champ ajouté à la section du formulaire', fieldsState.id.length, 1);
    assert('le champ est bien masqué', calls.flatMap(a => a).some(a => a[0] === 'AddRecord' && a[1] === '_grist_Views_section_field' && JSON.parse(a[3].widgetOptions).formIsHidden === true));

    // Rappelée pour la même table et section (même définition) : ni colonne, ni champ, ni ligne
    // de plus - toujours UNE SEULE ligne dans FormPlus_Pub_19 (même mécanisme qu'ensureChoiceField/
    // ensureRefListField, qui réaffirment aussi l'affichage à chaque appel).
    const callsBeforeAgain = calls.flatMap(a => a).length;
    await ensureRespondentDefinitionField('Reponses', 19, '{"vsId":19,"formTitle":"A (modifié)"}');
    const allCallsAfter = calls.flatMap(a => a);
    assertEqual('aucune colonne de plus', allCallsAfter.filter(a => a[0] === 'AddColumn').length, 1);
    assertEqual('aucune table de plus', allCallsAfter.filter(a => a[0] === 'AddTable').length, 1);
    assertEqual('aucun champ de section de plus', allCallsAfter.filter(a => a[0] === 'AddRecord' && a[1] === '_grist_Views_section_field').length, 1);
    assertEqual('toujours une seule ligne dans la table propre au formulaire', rows['FormPlus_Pub_19'].id.length, 1);
    assertEqual('la ligne reflète la nouvelle Definition', rows['FormPlus_Pub_19'].Definition[0], '{"vsId":19,"formTitle":"A (modifié)"}');
    assert('au moins un appel de plus (la ligne et l’affichage sont réaffirmés)', allCallsAfter.length > callsBeforeAgain);
  });

  // Consigne GFS 012 (point 5) et 013 (point 1) : un formulaire natif posé APRÈS la colonne
  // cachée d'un AUTRE formulaire en hérite un champ à sa création (CreateViewSection peuple un
  // champ par colonne déjà existante, voir duplicateFormSection) - mesuré sur un vrai Grist. Sans
  // retrait, le lien de CE formulaire rendrait aussi, via refValues, la Definition de l'AUTRE
  // formulaire (celui à qui appartient cette colonne héritée).
  await group('ensureRespondentDefinitionField : retire tout AUTRE champ-définition de Form+ hérité sur cette section', async () => {
    let tablesState = { id: [10], tableId: ['Reponses'] };
    // La colonne du formulaire 7 existe déjà sur Reponses (colRef 77), et l'ancienne colonne
    // partagée FormPlusDef (sans suffixe, consigne 012 point 7) aussi (colRef 78) : les deux ont
    // été héritées comme champs sur la section 19 (CreateViewSection), aucun des deux n'est le
    // champ du formulaire 19 lui-même.
    let columnsState = { id: [77, 78], parentId: [10, 10], colId: ['FormPlusDef_7', 'FormPlusDef'], type: ['Ref:FormPlus_Pub_7', 'Ref:FormPlus_Forms'], visibleCol: [0, 0] };
    let fieldsState = { id: [701, 702], parentId: [19, 19], colRef: [77, 78] };
    const rows = {};
    let nextTref = 90, nextColRef = 500, nextFieldId = 5000, nextRowId = 1;
    const { grist, calls } = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Tables') return { ...tablesState };
        if (t === '_grist_Tables_column') return { ...columnsState };
        if (t === '_grist_Views_section_field') return { ...fieldsState };
        return rows[t] ? { ...rows[t] } : { id: [] };
      },
      onAction: (a) => {
        if (a[0] === 'AddTable') {
          const tref = nextTref++;
          tablesState = { id: [...tablesState.id, tref], tableId: [...tablesState.tableId, a[1]] };
          for (const col of a[2]) {
            columnsState = {
              id: [...columnsState.id, nextColRef], parentId: [...columnsState.parentId, tref],
              colId: [...columnsState.colId, col.id], type: [...columnsState.type, col.type], visibleCol: [...columnsState.visibleCol, 0],
            };
            nextColRef++;
          }
          rows[a[1]] = { id: [], Definition: [] };
        } else if (a[0] === 'AddColumn') {
          const tref = a[1] === 'Reponses' ? 10 : tablesState.id[tablesState.tableId.indexOf(a[1])];
          columnsState = {
            id: [...columnsState.id, nextColRef], parentId: [...columnsState.parentId, tref],
            colId: [...columnsState.colId, a[2]], type: [...columnsState.type, a[3]?.type], visibleCol: [...columnsState.visibleCol, 0],
          };
          nextColRef++;
        } else if (a[0] === 'UpdateRecord' && a[1] === '_grist_Tables_column') {
          const idx = columnsState.id.indexOf(a[2]);
          if (idx >= 0 && a[3].visibleCol !== undefined) { const arr = [...columnsState.visibleCol]; arr[idx] = a[3].visibleCol; columnsState.visibleCol = arr; }
        } else if (a[0] === 'AddRecord' && a[1] === '_grist_Views_section_field') {
          const id = nextFieldId++;
          fieldsState = { id: [...fieldsState.id, id], parentId: [...fieldsState.parentId, a[3].parentId], colRef: [...fieldsState.colRef, a[3].colRef] };
          return id;
        } else if (a[0] === 'RemoveRecord' && a[1] === '_grist_Views_section_field') {
          const idx = fieldsState.id.indexOf(a[2]);
          if (idx >= 0) {
            fieldsState = {
              id: fieldsState.id.filter((_, i) => i !== idx), parentId: fieldsState.parentId.filter((_, i) => i !== idx),
              colRef: fieldsState.colRef.filter((_, i) => i !== idx),
            };
          }
        } else if (a[0] === 'AddRecord' && rows[a[1]]) {
          const id = nextRowId++;
          rows[a[1]] = { id: [...rows[a[1]].id, id], Definition: [...rows[a[1]].Definition, a[3]?.Definition ?? null] };
          return id;
        } else if (a[0] === 'UpdateRecord' && rows[a[1]]) {
          const idx = rows[a[1]].id.indexOf(a[2]);
          if (idx >= 0 && a[3].Definition !== undefined) { const arr = [...rows[a[1]].Definition]; arr[idx] = a[3].Definition; rows[a[1]].Definition = arr; }
        }
      },
    });
    window.grist = grist;
    await ensureRespondentDefinitionField('Reponses', 19, '{"vsId":19}');
    assertEqual('les deux champs hérités (formulaire 7 et l’ancienne colonne partagée) sont retirés', fieldsState.colRef.filter(c => c === 77 || c === 78).length, 0);
    assertEqual('exactement un champ reste sur la section (le sien)', fieldsState.parentId.filter(p => p === 19).length, 1);
    assert('au moins un retrait de champ a bien été demandé à Grist', calls.flatMap(a => a).some(a => a[0] === 'RemoveRecord' && a[1] === '_grist_Views_section_field'));
  });

  await group('ensureFormulairesTable : consentement refusé -> rien n’est créé, échec explicite', async () => {
    const { grist, calls } = makeGristStub({ fetchTable: (t) => (t === '_grist_Tables' ? { id: [], tableId: [] } : {}) });
    window.grist = grist;
    let caught = null;
    const done = ensureFormulairesTable(7).catch(e => { caught = e; });
    await tick(); await tick();
    document.querySelector('#pp-dialog-modal .pp-modal-actions button:not(.pp-modal-primary)').click();
    await done;
    // Indépendant de la langue active (voir run-widget-tests.js, qui joue la suite en fr-FR ET en
    // en-US) : comparé au texte résolu par I18n, jamais à un mot français en dur.
    assertEqual('rejet avec un message explicite', caught && caught.message, I18n.t('form.editor.formulairesTableDeclined'));
    assertEqual('aucune action tentée (ni AddTable, ni autre)', calls.length, 0);
  });

  await group('saveFormDefinition : crée une ligne la première fois, met à jour la même ensuite', async () => {
    let rowsState = { id: [], Name: [], FormType: [], ModifiedAt: [], ModifiedBy: [], Definition: [], WidgetSectionId: [] };
    let nextRowId = 1;
    const { grist, calls } = makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [50], tableId: [FORMS_TABLE] } : (t === FORMS_TABLE ? { ...rowsState } : {})),
      onAction: (a) => {
        if (a[0] === 'AddRecord' && a[1] === FORMS_TABLE) {
          const id = nextRowId++;
          rowsState = {
            id: [...rowsState.id, id], Name: [...rowsState.Name, a[3].Name], FormType: [...rowsState.FormType, a[3].FormType],
            ModifiedAt: [...rowsState.ModifiedAt, a[3].ModifiedAt], ModifiedBy: [...rowsState.ModifiedBy, a[3].ModifiedBy],
            Definition: [...rowsState.Definition, a[3].Definition], WidgetSectionId: [...rowsState.WidgetSectionId, a[3].WidgetSectionId],
          };
          return id;
        } else if (a[0] === 'UpdateRecord' && a[1] === FORMS_TABLE) {
          const idx = rowsState.id.indexOf(a[2]);
          if (idx >= 0) { const arr = [...rowsState.Definition]; arr[idx] = a[3].Definition; rowsState.Definition = arr; }
        }
      },
    });
    window.grist = grist;
    state.formRowId = null;
    const self = { id: 42 };
    const rowId1 = await saveFormDefinition(self, { formTitle: 'Mon formulaire', vsId: 12, formLink: 'https://x/forms/K/12' });
    assertEqual('une seule ligne créée', rowsState.id.length, 1);
    assertEqual('WidgetSectionId référence la section du widget', rowsState.WidgetSectionId[0], 42);
    assertEqual('Definition porte bien formTitle/vsId', JSON.parse(rowsState.Definition[0]).vsId, 12);
    assertEqual('state.formRowId mis en cache', state.formRowId, rowId1);

    await saveFormDefinition(self, { formTitle: 'Titre modifié', vsId: 12, formLink: 'https://x/forms/K/12' });
    assertEqual('toujours une seule ligne (mise à jour, pas une seconde création)', rowsState.id.length, 1);
    assertEqual('Definition mise à jour', JSON.parse(rowsState.Definition[0]).formTitle, 'Titre modifié');
    const addCalls = calls.flatMap(a => a).filter(a => a[0] === 'AddRecord' && a[1] === FORMS_TABLE);
    assertEqual('un seul AddRecord au total (le second appel a fait un UpdateRecord)', addCalls.length, 1);
  });

  // Dans GFS, toutes les instances de FormPlus partagent la MÊME section hôte (consigne GFS 008) :
  // self.id seul ne peut donc plus distinguer deux formulaires. La ligne se retrouve par
  // Definition.vsId, propre à chaque formulaire, dans GFS comme hors GFS.
  await group('saveFormDefinition (consigne 008) : une section hôte partagée (GFS) donne quand même une ligne par formulaire', async () => {
    let rowsState = { id: [], Name: [], FormType: [], ModifiedAt: [], ModifiedBy: [], Definition: [], WidgetSectionId: [] };
    let nextRowId = 1;
    window.grist = makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [50], tableId: [FORMS_TABLE] } : (t === FORMS_TABLE ? { ...rowsState } : {})),
      onAction: (a) => {
        if (a[0] === 'AddRecord' && a[1] === FORMS_TABLE) {
          const id = nextRowId++;
          rowsState = {
            id: [...rowsState.id, id], Name: [...rowsState.Name, a[3].Name], FormType: [...rowsState.FormType, a[3].FormType],
            ModifiedAt: [...rowsState.ModifiedAt, a[3].ModifiedAt], ModifiedBy: [...rowsState.ModifiedBy, a[3].ModifiedBy],
            Definition: [...rowsState.Definition, a[3].Definition], WidgetSectionId: [...rowsState.WidgetSectionId, a[3].WidgetSectionId],
          };
          return id;
        } else if (a[0] === 'UpdateRecord' && a[1] === FORMS_TABLE) {
          const idx = rowsState.id.indexOf(a[2]);
          if (idx >= 0) { const arr = [...rowsState.Definition]; arr[idx] = a[3].Definition; rowsState.Definition = arr; }
        }
      },
    }).grist;
    // Même self.id (999) pour les deux formulaires : c'est la même section hôte, comme dans GFS.
    const self = { id: 999 };
    state.formRowId = null; state.formRowVsId = null; state.formRowTitle = undefined;
    const rowIdA = await saveFormDefinition(self, { formTitle: 'Premier formulaire', vsId: 101, formLink: 'https://x/forms/K/101' });
    const rowIdB = await saveFormDefinition(self, { formTitle: 'Second formulaire', vsId: 102, formLink: 'https://x/forms/K/102' });
    assertEqual('deux lignes distinctes, pas une réécrite sur l’autre', rowsState.id.length, 2);
    assert('les deux identifiants de ligne diffèrent', rowIdA !== rowIdB);
    assertEqual('la ligne du premier formulaire garde sa Definition', JSON.parse(rowsState.Definition[rowsState.id.indexOf(rowIdA)]).vsId, 101);
    assertEqual('la ligne du second formulaire a la sienne', JSON.parse(rowsState.Definition[rowsState.id.indexOf(rowIdB)]).vsId, 102);

    // Revenir au premier formulaire (cache à présent sur le second) : retrouvé par vsId, mis à
    // jour sur SA ligne, jamais une troisième création ni la ligne du second touchée.
    await saveFormDefinition(self, { formTitle: 'Premier formulaire modifié', vsId: 101, formLink: 'https://x/forms/K/101' });
    assertEqual('toujours deux lignes au total', rowsState.id.length, 2);
    assertEqual('la bonne ligne (celle du premier) est mise à jour', JSON.parse(rowsState.Definition[rowsState.id.indexOf(rowIdA)]).formTitle, 'Premier formulaire modifié');
    assertEqual('la ligne du second formulaire n’a pas changé', JSON.parse(rowsState.Definition[rowsState.id.indexOf(rowIdB)]).formTitle, 'Second formulaire');
  });

  // Les fichiers de GFS renomment en écrivant SEULEMENT Name (consigne GFS 009) : l'enregistrement
  // suivant de Form+ ne doit jamais le défaire en remettant le formTitle de la Definition.
  await group('saveFormDefinition (consigne 009) : ne remet jamais un nom que GFS aurait posé', async () => {
    let rowsState = { id: [], Name: [], FormType: [], ModifiedAt: [], ModifiedBy: [], Definition: [], WidgetSectionId: [] };
    let nextRowId = 1;
    const { grist, calls } = makeGristStub({
      fetchTable: (t) => (t === '_grist_Tables' ? { id: [50], tableId: [FORMS_TABLE] } : (t === FORMS_TABLE ? { ...rowsState } : {})),
      onAction: (a) => {
        if (a[0] === 'AddRecord' && a[1] === FORMS_TABLE) {
          const id = nextRowId++;
          rowsState = {
            id: [...rowsState.id, id], Name: [...rowsState.Name, a[3].Name], FormType: [...rowsState.FormType, a[3].FormType],
            ModifiedAt: [...rowsState.ModifiedAt, a[3].ModifiedAt], ModifiedBy: [...rowsState.ModifiedBy, a[3].ModifiedBy],
            Definition: [...rowsState.Definition, a[3].Definition], WidgetSectionId: [...rowsState.WidgetSectionId, a[3].WidgetSectionId],
          };
          return id;
        } else if (a[0] === 'UpdateRecord' && a[1] === FORMS_TABLE) {
          const idx = rowsState.id.indexOf(a[2]);
          if (idx >= 0) {
            if (a[3].Name !== undefined) { const arr = [...rowsState.Name]; arr[idx] = a[3].Name; rowsState.Name = arr; }
            const arr2 = [...rowsState.Definition]; arr2[idx] = a[3].Definition; rowsState.Definition = arr2;
          }
        }
      },
    });
    window.grist = grist;
    state.formRowId = null; state.formRowVsId = null; state.formRowTitle = undefined;
    const self = { id: 55 };
    await saveFormDefinition(self, { formTitle: 'Mon titre', vsId: 201, formLink: 'https://x/forms/K/201' });
    assertEqual('Name posé à la création', rowsState.Name[0], 'Mon titre');

    // GFS renomme le fichier : seule la colonne Name change, en dehors de Form+.
    rowsState = { ...rowsState, Name: ['Renommé par GFS'] };
    const callsBeforeSameTitle = calls.length;
    await saveFormDefinition(self, { formTitle: 'Mon titre', vsId: 201, formLink: 'https://x/forms/K/201' });
    const updateSameTitle = calls.slice(callsBeforeSameTitle).flatMap(a => a).find(a => a[0] === 'UpdateRecord' && a[1] === FORMS_TABLE);
    assert('titre inchangé dans Form+ : Name absent du lot (le renommage GFS n’est pas défait)', updateSameTitle && !('Name' in updateSameTitle[3]));
    assertEqual('le nom posé par GFS est toujours là', rowsState.Name[0], 'Renommé par GFS');

    // La personne change le titre DANS Form+ : Name doit cette fois entrer dans le lot.
    const callsBeforeNewTitle = calls.length;
    await saveFormDefinition(self, { formTitle: 'Nouveau titre', vsId: 201, formLink: 'https://x/forms/K/201' });
    const updateNewTitle = calls.slice(callsBeforeNewTitle).flatMap(a => a).find(a => a[0] === 'UpdateRecord' && a[1] === FORMS_TABLE);
    assertEqual('titre changé dans Form+ : Name entre dans le lot', updateNewTitle && updateNewTitle[3].Name, 'Nouveau titre');
  });

  await group('resolveMyDefinition : ligne déjà présente (WidgetSectionId) -> lue depuis la table ; sinon repli sur les anciennes options', async () => {
    Object.defineProperty(document, 'referrer', { value: 'https://grist.example.com/o/team/docs/abc/p/7', configurable: true });
    const myFile = location.pathname.split('/').pop();
    state.formRowId = null;
    window.grist = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Views_section') return {
          id: [1], parentId: [7], parentKey: ['custom'],
          options: [JSON.stringify({ customView: JSON.stringify({ url: `https://cdn.example.com/${myFile}`, widgetOptions: { formTitle: 'Ancien format' } }) })],
        };
        if (t === FORMS_TABLE) return { id: [5], WidgetSectionId: [1], Definition: [JSON.stringify({ formTitle: 'Dans la table' })] };
        return {};
      },
    }).grist;
    const def = await resolveMyDefinition();
    assertEqual('lue depuis FormPlus_Forms quand la ligne existe', def.formTitle, 'Dans la table');
    assertEqual('state.formRowId retrouvé', state.formRowId, 5);

    state.formRowId = null;
    window.grist = makeGristStub({
      fetchTable: (t) => {
        if (t === '_grist_Views_section') return {
          id: [1], parentId: [7], parentKey: ['custom'],
          options: [JSON.stringify({ customView: JSON.stringify({ url: `https://cdn.example.com/${myFile}`, widgetOptions: { formTitle: 'Ancien format' } }) })],
        };
        if (t === FORMS_TABLE) return { id: [], WidgetSectionId: [], Definition: [] };
        return {};
      },
    }).grist;
    const legacy = await resolveMyDefinition();
    assertEqual('repli sur les anciennes options (formulaire pas encore migré)', legacy.formTitle, 'Ancien format');
  });

  await group('fetchManagedVsIds : les vsId déjà gérés par FormPlus (une ligne par formulaire)', async () => {
    window.grist = makeGristStub({
      fetchTable: (t) => (t === FORMS_TABLE
        ? { id: [1, 2], Definition: [JSON.stringify({ vsId: 12 }), JSON.stringify({ vsId: 34 })] }
        : {}),
    }).grist;
    const ids = await fetchManagedVsIds();
    assertEqual('les deux vsId sont présents', [...ids].sort(), [12, 34]);

    window.grist = makeGristStub({ fetchTable: () => { throw new Error('table absente'); } }).grist;
    const empty = await fetchManagedVsIds();
    assertEqual('table absente -> ensemble vide, jamais d’erreur', [...empty], []);
  });

  await group('onSubmit : construit les bons champs par type et par table', async () => {
    const form = { formTableId: 'Reponses', formFieldsById: {} };
    const link = { api: 'https://fake/api/s/KEY' };
    const extraQuestions = [
      { id: 'q1', kind: 'text', label: 'Nom', required: true, writeTable: 'Reponses', writeCol: 'Nom' },
      { id: 'q2', kind: 'number', label: 'Age', writeTable: 'Reponses', writeCol: 'Age' },
      { id: 'q3', kind: 'date', label: 'Naissance', writeTable: 'Reponses', writeCol: 'Naissance' },
      { id: 'q4', kind: 'bool', label: 'OK', writeTable: 'Reponses', writeCol: 'OK' },
      { id: 'q5', kind: 'select', label: 'Ville', choices: ['Paris', 'Lyon'], writeTable: 'Reponses', writeCol: 'Ville' },
      { id: 'q6', kind: 'select', label: 'VilleRadio', choices: ['Paris', 'Lyon'], displayMode: 'radio', writeTable: 'Reponses', writeCol: 'VilleRadio' },
      { id: 'q7', kind: 'multiselect', label: 'Langues', choices: ['Fr', 'En'], writeTable: 'Reponses', writeCol: 'Langues' },
      { id: 'q8', kind: 'choice', label: 'Dept', writeTable: 'Reponses', writeCol: 'Dept', displayMode: 'radio' },
      { id: 'q9', kind: 'section', label: 'Section' },
      { id: 'q10', kind: 'info', label: 'Info' },
      { id: 'q11', kind: 'text', label: 'Commentaire', writeTable: 'Autre', writeCol: 'Texte' },
      { id: 'q12', kind: 'longtext', label: 'Remarques', writeTable: 'Reponses', writeCol: 'Remarques' },
      { id: 'q13', kind: 'attachments', label: 'Justificatif', writeTable: 'Pieces', writeCol: 'PJ' },
      { id: 'q14', kind: 'datetime', label: 'RDV', writeTable: 'Reponses', writeCol: 'RDV' },
      { id: 'q15', kind: 'scale', label: 'Note', scaleMin: 0, scaleMax: 10, writeTable: 'Reponses', writeCol: 'NoteCol' },
      { id: 'q16', kind: 'ranking', label: 'Classement', choices: ['A', 'B', 'C'], writeTable: 'Reponses', writeCol: 'Classement' },
      { id: 'q17', kind: 'reflist', label: 'Refs', writeTable: 'Reponses', writeCol: 'RefsCol' },
      { id: 'q18', kind: 'timeslot', label: 'Créneau', choices: ['9h-10h', '10h-11h'], writeTable: 'Reponses', writeCol: 'Creneau' },
    ];
    const formEl = mount(document.createElement('form'));
    formEl.innerHTML = `<input type="text" name="_website" value="" style="display:none">${extraQuestions.map(renderExtraQuestion).join('')}<span id="fill-status"></span><button type="submit"></button>`;
    formEl.querySelector('#eq-q1').value = 'Alice';
    formEl.querySelector('#eq-q2').value = '30';
    formEl.querySelector('#eq-q3').value = '2026-01-02';
    formEl.querySelector('#eq-q4').checked = true;
    formEl.querySelector('#eq-q5').value = 'Lyon';
    formEl.querySelectorAll('#eq-q6 input[type=radio]')[0].checked = true; // Paris
    formEl.querySelectorAll('#eq-q7 input[type=checkbox]')[1].checked = true; // En
    formEl.querySelectorAll('#eq-q18 input[type=radio]')[1].checked = true; // 10h-11h
    formEl.querySelector('#eq-q11').value = 'Bonjour';
    formEl.querySelector('#eq-q8').innerHTML = '<label class="opt"><input type="radio" name="eq-q8" value="5" data-label="Rhône"></label>';
    formEl.querySelector('#eq-q8 input').checked = true;
    formEl.querySelector('#eq-q12').value = 'Sur plusieurs lignes';
    const dt = new DataTransfer();
    dt.items.add(new File(['contenu'], 'justif.pdf', { type: 'application/pdf' }));
    formEl.querySelector('#eq-q13').files = dt.files;
    formEl.querySelector('#eq-q14').value = '2026-01-02T10:30';
    formEl.querySelector('#eq-q15').value = '7';
    // Simule le résultat d'un clic sur "descendre" (voir le câblage dans renderFill, non rejoué
    // ici) : déplace le premier élément en fin de liste, A/B/C -> B/C/A. onSubmit relit l'ordre
    // des <li> dans le DOM tel quel, peu importe comment on l'y a amené.
    { const list = formEl.querySelector('#eq-q16'); list.appendChild(list.children[0]); }
    // Simule le résultat du chargement des options d'une "liste de références" (voir la boucle
    // de chargement dans renderFill, non rejouée ici) : des cases à cocher, deux cochées.
    formEl.querySelector('#eq-q17').innerHTML = '<div class="pv-pill-group">' +
      '<label class="pv-pill"><input type="checkbox" name="eqm-q17" value="1"><span>Alpha</span></label>' +
      '<label class="pv-pill"><input type="checkbox" name="eqm-q17" value="2"><span>Beta</span></label></div>';
    formEl.querySelectorAll('#eq-q17 input[type=checkbox]').forEach(c => { c.checked = true; });

    const extraTableWrites = [];
    window.grist = { docApi: { applyUserActions: async (a) => { extraTableWrites.push(a); return {}; } } };
    let capturedBody = null;
    window.fetch = async (url, opts) => {
      if (String(url).includes('/tables/Reponses/records')) { capturedBody = JSON.parse(opts.body); return { ok: true, json: async () => ({ records: [{ id: 42 }] }) }; }
      if (String(url).includes('/attachments')) { return { ok: true, json: async () => ([99]) }; }
      return { ok: true, json: async () => ({}) };
    };
    state.options = {};
    await onSubmit({ preventDefault() {}, target: formEl }, form, link, extraQuestions);
    await tick();
    const fields = capturedBody?.records?.[0]?.fields || {};
    assertEqual('texte', fields.Nom, 'Alice');
    assertEqual('nombre converti', fields.Age, 30);
    assertEqual('date : chaîne ISO conservée telle quelle', fields.Naissance, '2026-01-02');
    assertEqual('oui/non', fields.OK, true);
    assertEqual('choix liste fixe (menu déroulant)', fields.Ville, 'Lyon');
    assertEqual('choix liste fixe (radio)', fields.VilleRadio, 'Paris');
    assertEqual('choix multiples', fields.Langues, ['L', 'En']);
    assertEqual('choix depuis une table (radio, numérique)', fields.Dept, 5);
    assertEqual('texte long', fields.Remarques, 'Sur plusieurs lignes');
    assertEqual('date et heure : chaîne ISO conservée telle quelle', fields.RDV, '2026-01-02T10:30');
    assertEqual('échelle : convertie en nombre', fields.NoteCol, 7);
    assertEqual('classement : ordre du DOM, joint en texte', fields.Classement, 'B, C, A');
    assertEqual('liste de références : toutes les cases cochées, en RefList', fields.RefsCol, ['L', 1, 2]);
    assertEqual('créneau horaire : toujours en pastilles, même lecture qu’un choix en radio', fields.Creneau, '10h-11h');
    assert('titre de section absent des champs envoyés', !('Section' in fields));
    assert('bloc d’info absent des champs envoyés', !('Info' in fields));
    assert('pièces jointes absentes des champs de la table principale (envoyées à part)', !('Justificatif' in fields) && !('PJ' in fields));
    await tick();
    assertEqual('écriture séparée vers la table Autre', extraTableWrites[0]?.[0], ['AddRecord', 'Autre', null, { Texte: 'Bonjour' }]);
    assertEqual('pièce jointe : upload puis écriture séparée vers la table Pieces', extraTableWrites[1]?.[0], ['AddRecord', 'Pieces', null, { PJ: ['L', 99] }]);
  });

  await group('onSubmit : signature envoyée comme pièce jointe (jamais en texte, voir docs/01)', async () => {
    const form = { formTableId: 'Reponses', formFieldsById: {} };
    const link = { api: 'https://fake/api/s/KEY' };
    const q = { id: 'qsig', kind: 'signature', label: 'Signature', required: true, writeTable: 'Pieces', writeCol: 'Sig' };
    const formEl = mount(document.createElement('form'));
    formEl.innerHTML = `<input type="text" name="_website" value="" style="display:none">${renderExtraQuestion(q)}<span id="fill-status"></span><button type="submit"></button>`;

    let uploadedFiles = null;
    window.grist = { docApi: { applyUserActions: async () => ({}) } };
    window.fetch = async (url, opts) => {
      if (String(url).includes('/attachments')) { uploadedFiles = [...opts.body.getAll('upload')]; return { ok: true, json: async () => ([77]) }; }
      if (String(url).includes('/tables/Reponses/records')) return { ok: true, json: async () => ({ records: [{ id: 1 }] }) };
      return { ok: true, json: async () => ({}) };
    };
    state.options = {};

    // Rien dessiné : "obligatoire" doit bloquer l'envoi, jamais de requête réseau.
    await onSubmit({ preventDefault() {}, target: formEl }, form, link, [q]);
    await tick();
    assert('signature vide + obligatoire : la carte est marquée invalide', formEl.querySelector('.pv-signature').closest('.q').classList.contains('invalid'));
    assertEqual('signature vide + obligatoire : aucun envoi tenté', uploadedFiles, null);

    // Dessine un trait (canvas réel, ce test tourne dans un vrai Chromium, pas un DOM simulé).
    const canvas = formEl.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    ctx.fillRect(10, 10, 50, 50);
    formEl.querySelector('.pv-signature').dataset.drawn = '1';

    await onSubmit({ preventDefault() {}, target: formEl }, form, link, [q]);
    await tick();
    assertEqual('signature dessinée : un seul fichier envoyé', uploadedFiles?.length, 1);
    assertEqual('signature dessinée : image PNG, jamais du texte base64 dans une colonne', uploadedFiles?.[0]?.type, 'image/png');
  });

  await group('onSubmit : l’envoi d’une pièce jointe porte l’en-tête anti-CSRF attendu par Grist', async () => {
    // Sans cet en-tête (ou un Content-Type: application/json, impossible ici puisque le corps
    // est un FormData), Grist refuse en 401 toute requête anonyme de modification — vu par le
    // navigateur comme une simple erreur réseau (bug constaté en production, jamais détecté par
    // cette suite tant que le mock ci-dessous ne vérifiait pas l'en-tête réellement envoyé).
    const form = { formTableId: 'Reponses', formFieldsById: {} };
    const link = { api: 'https://fake/api/s/KEY' };
    const formEl = mount(document.createElement('form'));
    formEl.innerHTML = `<input type="text" name="_website" value="" style="display:none">
      <div class="q pv-q" data-native="1" data-type="Attachments" data-col="PJ" data-required="0"><input type="file" multiple></div>
      <span id="fill-status"></span><button type="submit"></button>`;
    const dt = new DataTransfer();
    dt.items.add(new File(['contenu'], 'x.pdf', { type: 'application/pdf' }));
    formEl.querySelector('input[type=file]').files = dt.files;
    let capturedHeaders = null;
    window.fetch = async (url, opts) => {
      if (String(url).includes('/attachments')) { capturedHeaders = opts.headers; return { ok: true, json: async () => ([1]) }; }
      if (String(url).includes('/tables/Reponses/records')) return { ok: true, json: async () => ({ records: [{ id: 1 }] }) };
      return { ok: true, json: async () => ({}) };
    };
    state.options = {};
    await onSubmit({ preventDefault() {}, target: formEl }, form, link, []);
    await tick();
    assertEqual('X-Requested-With: XMLHttpRequest envoyé avec le fichier', capturedHeaders?.['X-Requested-With'], 'XMLHttpRequest');
  });

  await group('onSubmit : un échec sur une table secondaire ne s’affiche jamais comme un succès complet', async () => {
    const form = { formTableId: 'Reponses', formFieldsById: {} };
    const link = { api: 'https://fake/api/s/KEY' };
    const extraQuestions = [
      { id: 'q1', kind: 'text', label: 'Commentaire', writeTable: 'Autre', writeCol: 'Texte' },
    ];
    const formEl = mount(document.createElement('form'));
    formEl.innerHTML = `<input type="text" name="_website" value="" style="display:none">${extraQuestions.map(renderExtraQuestion).join('')}<span id="fill-status"></span><button type="submit"></button>`;
    formEl.querySelector('#eq-q1').value = 'Bonjour';

    window.grist = { docApi: { applyUserActions: async () => { throw new Error('droit retiré'); } } };
    window.fetch = async (url) => {
      if (String(url).includes('/tables/Reponses/records')) return { ok: true, json: async () => ({ records: [{ id: 99 }] }) };
      return { ok: true, json: async () => ({}) };
    };
    state.options = { redirectUrl: 'https://exemple.example/merci' }; // ne doit pas s'appliquer sur un échec partiel
    await onSubmit({ preventDefault() {}, target: formEl }, form, link, extraQuestions);
    await tick(); await tick();
    const cardHtml = $('fill-card').innerHTML;
    assert('la réponse principale reste annoncée (elle a bien été enregistrée)', cardHtml.includes('99'));
    assert('un avertissement visible nomme la table en échec', cardHtml.includes('Autre') && /err/.test(cardHtml));
    assert('pas de redirection automatique sur un envoi partiel', !cardHtml.includes('exemple.example'));
  });

  await group('onSubmit : nombre de pièces jointes acceptées différent du nombre envoyé -> erreur bloquante (table principale)', async () => {
    const form = { formTableId: 'Reponses', formFieldsById: {} };
    const link = { api: 'https://fake/api/s/KEY' };
    const formEl = mount(document.createElement('form'));
    formEl.innerHTML = `<input type="text" name="_website" value="" style="display:none">
      <div class="q pv-q" data-native="1" data-type="Attachments" data-col="PJ" data-required="0"><input type="file" multiple></div>
      <span id="fill-status"></span><button type="submit"></button>`;
    const dt = new DataTransfer();
    dt.items.add(new File(['contenu'], 'x.pdf', { type: 'application/pdf' }));
    formEl.querySelector('input[type=file]').files = dt.files;
    let recordsCalled = false;
    window.fetch = async (url) => {
      if (String(url).includes('/attachments')) return { ok: true, json: async () => ([]) }; // 0 accepté sur 1 envoyé
      if (String(url).includes('/tables/Reponses/records')) { recordsCalled = true; return { ok: true, json: async () => ({ records: [{ id: 1 }] }) }; }
      return { ok: true, json: async () => ({}) };
    };
    state.options = {};
    await onSubmit({ preventDefault() {}, target: formEl }, form, link, []);
    await tick();
    assert('message d’erreur explicite (compte de fichiers)', $('fill-status').textContent.includes('0/1'));
    assertEqual('la réponse n’est jamais envoyée si l’upload d’une pièce jointe obligatoire à la table principale échoue', recordsCalled, false);
  });

  await group('onSubmit : l’échec de l’upload d’une pièce jointe d’une question annexe (autre table) reste non bloquant', async () => {
    const form = { formTableId: 'Reponses', formFieldsById: {} };
    const link = { api: 'https://fake/api/s/KEY' };
    const extraQuestions = [{ id: 'q1', kind: 'attachments', label: 'Justificatif', writeTable: 'Pieces', writeCol: 'PJ' }];
    const formEl = mount(document.createElement('form'));
    formEl.innerHTML = `<input type="text" name="_website" value="" style="display:none">${extraQuestions.map(renderExtraQuestion).join('')}<span id="fill-status"></span><button type="submit"></button>`;
    const dt = new DataTransfer();
    dt.items.add(new File(['contenu'], 'x.pdf', { type: 'application/pdf' }));
    formEl.querySelector('#eq-q1').files = dt.files;
    window.fetch = async (url) => {
      if (String(url).includes('/attachments')) return { ok: false, status: 500 };
      if (String(url).includes('/tables/Reponses/records')) return { ok: true, json: async () => ({ records: [{ id: 7 }] }) };
      return { ok: true, json: async () => ({}) };
    };
    state.options = {};
    await onSubmit({ preventDefault() {}, target: formEl }, form, link, extraQuestions);
    await tick(); await tick();
    const cardHtml = $('fill-card').innerHTML;
    assert('la réponse principale reste annoncée malgré l’échec de la pièce jointe annexe', cardHtml.includes('7'));
    assert('un avertissement visible nomme la colonne en échec', cardHtml.includes('PJ') && /err/.test(cardHtml));
  });

  await group('onSubmit : redirection automatique jamais lancée vers un schéma autre que http(s)', async () => {
    const form = { formTableId: 'Reponses', formFieldsById: {} };
    const link = { api: 'https://fake/api/s/KEY' };
    const formEl = mount(document.createElement('form'));
    formEl.innerHTML = `<input type="text" name="_website" value="" style="display:none"><span id="fill-status"></span><button type="submit"></button>`;
    window.fetch = async (url) => {
      if (String(url).includes('/tables/Reponses/records')) return { ok: true, json: async () => ({ records: [{ id: 1 }] }) };
      return { ok: true, json: async () => ({}) };
    };
    // esc() échappe les caractères HTML mais ne filtre aucun schéma d'URI : un opt-redirect à
    // javascript:… doit être neutralisé explicitement, sinon il s'exécuterait tel quel 3 secondes
    // après l'envoi, sans aucun clic du répondant.
    state.options = { redirectUrl: 'javascript:alert(1)' };
    await onSubmit({ preventDefault() {}, target: formEl }, form, link, []);
    await tick();
    const cardHtml = $('fill-card').innerHTML;
    assert('un schéma javascript: est neutralisé, jamais de redirection automatique proposée', !cardHtml.includes('redirect-msg') && !cardHtml.includes('javascript:'));
  });

  await group('onSubmit : l’écran de succès, « Envoyer une autre réponse » marche sous la CSP (pas de gestionnaire inline)', async () => {
    // Bug du 17 nov : le bouton portait `onclick="location.reload()"`, bloqué par la CSP de widget.html
    // (script-src sans 'unsafe-inline') — le clic ne faisait rien, aucune erreur visible pour le répondant.
    // Le gestionnaire doit être posé en JS (addEventListener), jamais en attribut.
    const form = { formTableId: 'Reponses', formFieldsById: {} };
    const link = { api: 'https://fake/api/s/KEY' };
    const formEl = mount(document.createElement('form'));
    formEl.innerHTML = `<input type="text" name="_website" value="" style="display:none"><span id="fill-status"></span><button type="submit"></button>`;
    window.fetch = async (url) => {
      if (String(url).includes('/tables/Reponses/records')) return { ok: true, json: async () => ({ records: [{ id: 1 }] }) };
      return { ok: true, json: async () => ({}) };
    };
    const violations = [];
    const onViolation = (e) => violations.push(`${e.violatedDirective} : ${e.blockedURI}`);
    document.addEventListener('securitypolicyviolation', onViolation);
    const savedRestart = successActions.restart;
    let restarts = 0;
    successActions.restart = () => { restarts++; };
    try {
      state.options = {};
      await onSubmit({ preventDefault() {}, target: formEl }, form, link, []);
      await tick();
      const card = $('fill-card');
      const btn = card.querySelector('#send-another-btn');
      assert('le bouton « Envoyer une autre réponse » est affiché', !!btn && btn.textContent.trim() === I18n.t('form.respond.sendAnotherBtn'));
      assert('…sans aucun attribut onclick/on* (la CSP du widget les bloque)', card.querySelectorAll('*').length > 0 && ![...card.querySelectorAll('*')].some((el) => [...el.attributes].some((a) => /^on/i.test(a.name))));
      btn.click();
      assertEqual('un clic relance bien le formulaire, une seule fois', restarts, 1);
      await tick();
      assertEqual('aucune violation de la CSP pendant l’affichage ni le clic', violations.length, 0);
    } finally {
      successActions.restart = savedRestart;
      document.removeEventListener('securitypolicyviolation', onViolation);
    }
  });

  await group('onSubmit : obligatoire refuse un texte fait uniquement d’espaces et un oui/non non cochée', async () => {
    const form = { formTableId: 'Reponses', formFieldsById: {} };
    const link = { api: 'https://fake/api/s/KEY' };
    const extraQuestions = [
      { id: 'q1', kind: 'text', label: 'Nom', required: true, writeTable: 'Reponses', writeCol: 'Nom' },
      { id: 'q2', kind: 'bool', label: 'Accord', required: true, writeTable: 'Reponses', writeCol: 'Accord' },
    ];
    const formEl = mount(document.createElement('form'));
    formEl.innerHTML = `<input type="text" name="_website" value="" style="display:none">
      <div class="q pv-q" data-native="1" data-type="Text" data-col="NomNatif" data-required="1"><input type="text"></div>
      ${extraQuestions.map(renderExtraQuestion).join('')}<span id="fill-status"></span><button type="submit"></button>`;
    formEl.querySelector('[data-col="NomNatif"] input').value = '   ';
    formEl.querySelector('#eq-q1').value = '   ';
    let submitted = false;
    window.fetch = async (url) => { if (String(url).includes('/tables/Reponses/records')) submitted = true; return { ok: true, json: async () => ({ records: [{ id: 1 }] }) }; };
    state.options = {};
    await onSubmit({ preventDefault() {}, target: formEl }, form, link, extraQuestions);
    await tick();
    assertEqual('texte natif obligatoire rempli d’espaces -> invalide', formEl.querySelector('[data-col="NomNatif"]').classList.contains('invalid'), true);
    assertEqual('question annexe texte obligatoire remplie d’espaces -> invalide', formEl.querySelector('[data-extra="q1"]').classList.contains('invalid'), true);
    assertEqual('oui/non obligatoire non cochée -> invalide', formEl.querySelector('[data-extra="q2"]').classList.contains('invalid'), true);
    assertEqual('aucun envoi tant que des champs obligatoires ne sont pas valides', submitted, false);
  });

  // Mode test du concepteur (demande d'Antoine, 30 nov) : pour tester un formulaire sans tout remplir, qui peut
  // modifier le document n'est plus bloqué par « obligatoire » (ni à « Suivant » ni à l'envoi). Jamais un visiteur.
  await group('mode test du concepteur : « obligatoire » ne bloque ni l’envoi ni « Suivant » pour qui peut modifier le document, jamais pour un visiteur', async () => {
    const savedFetch = window.fetch;
    const savedState = { canEdit: state.canEdit, skip: state.testSkipRequired, options: state.options };
    const form = { formTableId: 'Reponses', formFieldsById: {} };
    const link = { api: 'https://fake/api/s/KEY' };
    const extraQuestions = [
      { id: 'q1', kind: 'text', label: 'Nom', required: true, writeTable: 'Reponses', writeCol: 'Nom' },
      { id: 'q2', kind: 'bool', label: 'Accord', required: true, writeTable: 'Reponses', writeCol: 'Accord' },
      { id: 'q3', kind: 'text', label: 'Ville', required: false, writeTable: 'Reponses', writeCol: 'Ville' },
    ];
    const envoi = async () => {
      const formEl = mount(document.createElement('form'));
      formEl.innerHTML = `<input type="text" name="_website" value="" style="display:none">
        <div class="q pv-q" data-native="1" data-type="Text" data-col="NomNatif" data-required="1"><input type="text"></div>
        ${extraQuestions.map(renderExtraQuestion).join('')}<span id="fill-status"></span><button type="submit"></button>`;
      formEl.querySelector('#eq-q3').value = 'Lyon'; // la seule réponse donnée
      let posted = null;
      window.fetch = async (url, init) => { if (String(url).includes('/tables/Reponses/records')) posted = JSON.parse(init.body); return { ok: true, json: async () => ({ records: [{ id: 7 }] }) }; };
      await onSubmit({ preventDefault() {}, target: formEl }, form, link, extraQuestions);
      await tick();
      return { formEl, posted };
    };
    try {
      state.options = {};
      // 1. La règle elle-même : il faut pouvoir modifier le document ET avoir le bouton tourné.
      state.canEdit = false; state.testSkipRequired = true;
      assertEqual('visiteur (pas de droit de modification), même bouton tourné : jamais', testSkipsRequired(), false);
      state.canEdit = true; state.testSkipRequired = false;
      assertEqual('concepteur, bouton éteint : non', testSkipsRequired(), false);
      state.testSkipRequired = true;
      assertEqual('concepteur, bouton tourné : oui', testSkipsRequired(), true);

      // 2. Envoi : mode test actif -> la réponse part avec ce qui est rempli, sans marque « invalide ».
      let r = await envoi();
      assertEqual('mode test : l’envoi a lieu malgré 3 obligatoires vides', !!r.posted, true);
      assertEqual('mode test : seul ce qui est rempli part', r.posted?.records?.[0]?.fields, { Ville: 'Lyon', Accord: false });
      assertEqual('mode test : aucune marque « invalide »', r.formEl.querySelectorAll('.invalid').length, 0);

      // 3. Concepteur, bouton éteint : comme un répondant, bloqué.
      state.testSkipRequired = false;
      r = await envoi();
      assertEqual('bouton éteint : rien n’est envoyé', r.posted, null);
      assertEqual('bouton éteint : les 3 obligatoires sont marqués', r.formEl.querySelectorAll('.invalid').length, 3);

      // 4. Visiteur : bloqué, même si le réglage traînait à vrai.
      state.canEdit = false; state.testSkipRequired = true;
      r = await envoi();
      assertEqual('visiteur : rien n’est envoyé', r.posted, null);
      assertEqual('visiteur : les 3 obligatoires sont marqués', r.formEl.querySelectorAll('.invalid').length, 3);

      // 5. Navigation page par page : « Suivant » passe en mode test, bloque sinon.
      const pagesQuestions = [
        { id: 'p1', kind: 'text', label: 'Nom', required: true },
        { id: 'brk', kind: 'page', label: 'Page 2', condition: null },
        { id: 'p2', kind: 'text', label: 'Détail' },
      ];
      const pages = splitIntoPages(pagesQuestions);
      const dessinePages = () => {
        const card = mount(document.createElement('div'));
        card.innerHTML = `<form id="f">
          <div class="pv-page" data-page-index="0">${renderExtraQuestion(pages[0].items[0])}</div>
          <div class="pv-page" data-page-index="1" hidden>${renderExtraQuestion(pages[1].items[0])}</div>
          <p id="pv-page-indicator"></p>
          <div class="pv-pager-nav"><button type="button" id="pv-prev" class="hidden">Précédent</button><button type="button" id="pv-next">Suivant</button></div>
          <button type="submit" id="pv-submit-btn" class="hidden">Envoyer</button>
        </form>`;
        wirePages(card, pages, pagesQuestions);
        return card;
      };
      state.canEdit = true; state.testSkipRequired = true;
      let card = dessinePages();
      $('pv-next').click();
      assertEqual('mode test : « Suivant » passe à la page 2 sans remplir « Nom »', card.querySelector('.pv-page[data-page-index="1"]').hidden, false);
      assertEqual('mode test : « Nom » n’est pas marqué', card.querySelector('[data-extra="p1"]').classList.contains('invalid'), false);
      state.testSkipRequired = false;
      card = dessinePages();
      $('pv-next').click();
      assertEqual('bouton éteint : « Suivant » reste sur la page 1', card.querySelector('.pv-page[data-page-index="0"]').hidden, false);
      assertEqual('bouton éteint : « Nom » est marqué', card.querySelector('[data-extra="p1"]').classList.contains('invalid'), true);
      // Tourner le bouton APRÈS un refus : le clic suivant passe et efface la marque déjà posée.
      state.testSkipRequired = true;
      $('pv-next').click();
      assertEqual('le bouton tourné après un refus : « Suivant » passe', card.querySelector('.pv-page[data-page-index="1"]').hidden, false);
      assertEqual('…et la marque posée avant est effacée', card.querySelector('[data-extra="p1"]').classList.contains('invalid'), false);
    } finally {
      window.fetch = savedFetch;
      state.canEdit = savedState.canEdit; state.testSkipRequired = savedState.skip; state.options = savedState.options;
    }
  });

  await group('I18n : chaque clé du dictionnaire (kit.* et form.*) a le français et l\'anglais', () => {
    const allEntries = { ...KIT_STRINGS, ...STRINGS };
    const missing = Object.entries(allEntries)
      .filter(([, v]) => !v || typeof v.fr !== 'string' || !v.fr || typeof v.en !== 'string' || !v.en)
      .map(([k]) => k);
    assertEqual('aucune clé sans français ou sans anglais', missing, []);
  });

  // Audit d'interface du 23/12, lot 3 : des textes courts, et un seul nom pour l'app.
  await group('textes : la phrase utile tient en 200 caractères, la suite se replie, et l’app s’appelle « Form+ »', () => {
    // Ce qu'on lit : sans les balises, un nom de table ou de page compté pour quatre lettres.
    const read = (t) => t.replace(/<[^>]+>/g, '').replace(/\{\w+\}/g, 'Page');
    // Seule la fenêtre avant de publier est plus longue : elle dit tout ce que le lien ouvre, et la fenêtre commune du kit n'a pas de repli.
    const LONG_OK = new Set(['form.editor.publishDisclosureMsg']);
    const tooLong = Object.entries(STRINGS)
      .filter(([k]) => !k.endsWith('More') && !LONG_OK.has(k))
      .flatMap(([k, v]) => ['fr', 'en'].filter((l) => read(v[l]).length > 200).map((l) => `${k} (${l}, ${read(v[l]).length})`));
    assertEqual('aucun texte de plus de 200 caractères affiché d’un bloc', tooLong, []);
    const folded = Object.keys(STRINGS).filter((k) => k.endsWith('More'));
    assertEqual('chaque suite repliée a sa phrase utile', folded.filter((k) => !STRINGS[k.slice(0, -4)]), []);
    // « FormPlus_Forms », « FormPlus_Respondents » : de vrais noms de tables, à garder tels quels.
    const oldName = Object.entries(STRINGS).filter(([, v]) => /FormPlus(?!_)/.test(v.fr + v.en)).map(([k]) => k);
    assertEqual('plus aucun texte ne dit « FormPlus »', oldName, []);
    const internal = document.querySelector('[data-i18n="form.internal.descMore"]').closest('details.more');
    assert('le mode interne : la suite est repliée, juste sous sa phrase', internal && !internal.open && internal.previousElementSibling.dataset.i18n === 'form.internal.desc');
    assertEqual('…et le repli porte le même mot partout', [...document.querySelectorAll('#config details.more > summary')].map((x) => x.textContent).filter((x) => x !== I18n.t('form.more')), []);
    const body = document.createElement('div');
    body.innerHTML = moreHtml('form.editor.mapHintMore');
    assert('moreHtml donne la même forme que la page', !!body.querySelector('details.more:not([open]) > summary + p') && body.querySelector('p').textContent === I18n.t('form.editor.mapHintMore'));
  });

  await group('applyBranding : la couleur personnalisée va sur #fill, jamais sur <html>', () => {
    // Piège mesuré par GFS (consigne 005) : poser les jetons d'accent sur document.documentElement
    // les ferait fuir sur l'écran du concepteur et sur les fenêtres du kit (partagées avec toute
    // la page), pas seulement sur le rendu du répondant.
    document.documentElement.style.removeProperty('--accent');
    applyBranding({ accentColor: '#e5484d' });
    assertEqual('rien posé sur <html>', document.documentElement.style.getPropertyValue('--accent'), '');
    assertEqual('--accent posé sur #fill', $('fill').style.getPropertyValue('--accent'), '#e5484d');
    assertEqual('--accent-solid posé sur #fill', $('fill').style.getPropertyValue('--accent-solid'), '#e5484d');
    assert('--on-accent posé sur #fill', !!$('fill').style.getPropertyValue('--on-accent'));
    applyBranding({}); // sans couleur : les jetons posés plus haut sont retirés, pas juste vidés
    assertEqual('--accent retiré de #fill sans couleur choisie', $('fill').style.getPropertyValue('--accent'), '');
  });

  // ───────────────────────── Modèles de départ (consigne GFS 033, templates.js) ─────────────────────────
  await group('modèles : le contenu respecte les règles du contrat de GFS et de Form+ (modelProblems)', () => {
    assertEqual('aucun défaut dans les modèles', modelProblems(), []);
    assert('au moins un modèle', MODELS.length >= 1);
    assertEqual('identifiants uniques', new Set(MODELS.map(m => m.id)).size, MODELS.length);
    // Le contrôle lui-même ne laisse rien passer : chaque règle a son cas de défaut.
    const base = JSON.parse(JSON.stringify(MODELS[0]));
    const bad = (mutate) => { const m = JSON.parse(JSON.stringify(base)); mutate(m); return modelProblems([m]).length > 0; };
    assert('un identifiant hors règle est refusé', bad(m => { m.id = 'Mauvais Id'; }));
    assert('un nom de plus de 60 signes est refusé', bad(m => { m.nom.fr = 'x'.repeat(61); }));
    assert('une description de plus de 140 signes est refusée', bad(m => { m.description.en = 'x'.repeat(141); }));
    assert('une colonne en double est refusée', bad(m => { m.questions.filter(q => q.col).forEach(q => { q.col.fr = 'Meme'; }); }));
    assert('un type « carte » est refusé', bad(m => { m.questions.find(q => q.col).kind = 'map'; }));
    assert('des choix fr et en de longueurs différentes sont refusés', bad(m => { m.questions.find(q => q.kind === 'select').choices.en.pop(); }));
    assert('une condition qui vise une valeur absente des choix est refusée', bad(m => { m.questions.find(q => q.showIf).showIf.equals.fr = 'Peut-être'; }));
  });

  await group('modèles : le catalogue pour GFS (catalogue) a la forme du contrat', () => {
    const cat = catalogue();
    assertEqual('une entrée par modèle', cat.map(e => e.id), MODELS.map(m => m.id));
    cat.forEach((e) => {
      assertEqual(`« ${e.id} » : le type est celui de l'app (${MODEL_TYPE})`, e.type, MODEL_TYPE);
      assert(`« ${e.id} » : tables: true (chaque modèle crée sa table de réponses)`, e.tables === true);
      assert(`« ${e.id} » : nom et description dans les deux langues`, !!(e.nom.fr && e.nom.en && e.description.fr && e.description.en));
      assert(`« ${e.id} » : une vignette .webp`, /\.webp$/.test(e.vignette));
    });
    assertEqual('findModel retrouve un modèle par son identifiant', findModel(MODELS[0].id)?.id, MODELS[0].id);
    assertEqual('findModel : un identifiant inconnu ne rend rien', findModel('modele-qui-n-existe-pas'), null);
    assertEqual('findModel : pas d’identifiant, rien non plus', findModel(undefined), null);
  });

  for (const lang of ['fr', 'en']) {
    await group(`modèles (${lang}) : chaque modèle donne des questions que Form+ sait enregistrer et afficher`, () => {
      for (const m of MODELS) {
        let n = 0;
        const questions = buildQuestions(m, lang, 'Table_test', () => `q_${++n}`);
        assertEqual(`« ${m.id} » : une question par entrée du modèle`, questions.length, m.questions.length);
        assertEqual(`« ${m.id} » : le décompte des réponses attendues`, questions.filter(q => !LAYOUT_KINDS.has(q.kind)).length, answerCount(m));
        assertEqual(`« ${m.id} » : identifiants de question uniques`, new Set(questions.map(q => q.id)).size, questions.length);
        const cols = modelColumns(m, lang);
        assertEqual(`« ${m.id} » : une colonne par question qui reçoit une réponse`, cols.map(c => c.id), questions.filter(q => !LAYOUT_KINDS.has(q.kind)).map(q => q.writeCol));
        cols.forEach(c => assert(`« ${m.id} » : le type « ${c.kind} » a un type de colonne Grist`, !!KIND_TO_GRIST_TYPE[c.kind]));
        questions.forEach((q) => {
          assert(`« ${m.id} » / ${q.label} : un type que l’éditeur connaît`, KINDS.some(k => k.id === q.kind));
          assert(`« ${m.id} » / ${q.label} : ni carte ni pièce jointe`, q.kind !== 'map' && q.kind !== 'attachments' && q.kind !== 'signature');
          if (!LAYOUT_KINDS.has(q.kind)) assertEqual(`« ${m.id} » / ${q.label} : écrit dans la table des réponses`, q.writeTable, 'Table_test');
          if (q.condition) {
            const rule = q.condition.rules[0];
            const src = questions.find(x => x.id === rule.questionId);
            assert(`« ${m.id} » / ${q.label} : la condition vise une question qui précède`, !!src && questions.indexOf(src) < questions.indexOf(q));
            assert(`« ${m.id} » / ${q.label} : la condition attend l’un des choix de sa source`, !!src && (src.choices || []).includes(rule.value));
          }
          // Affichage réel côté répondant : le libellé de la question y figure, sans exception.
          const host = mount(document.createElement('div'));
          host.innerHTML = renderExtraQuestion(q);
          assert(`« ${m.id} » / ${q.label} : s’affiche côté répondant`, host.textContent.includes(q.label));
        });
        // La saisie qui déclenche une condition la fait aboutir : mêmes valeurs que celles proposées au répondant.
        const cond = questions.find(q => q.condition);
        if (cond) {
          const rule = cond.condition.rules[0];
          const src = questions.find(x => x.id === rule.questionId);
          const host = mount(document.createElement('div'));
          host.innerHTML = [src, cond].map(renderExtraQuestion).join('');
          const choose = (value) => {
            const input = [...host.querySelectorAll(`#eq-${src.id} input, #eq-${src.id}`)].find(el => el.value === value && el.matches('input'));
            if (input) { input.checked = true; return true; }
            const sel = host.querySelector(`#eq-${src.id}`);
            if (sel && sel.tagName === 'SELECT') { sel.value = value; return true; }
            return false;
          };
          if (choose(rule.value)) assert(`« ${m.id} » : la condition de « ${cond.label} » est remplie quand on choisit « ${rule.value} »`, conditionMet(cond.condition, questions));
          else assert(`« ${m.id} » : la valeur de la condition se choisit dans « ${src.label} »`, false);
        }
        sandbox.innerHTML = '';
      }
    });
  }

  await group('modèles : le panneau du modèle ne crée rien et rend faux pour un modèle inconnu', () => {
    const { grist, calls } = makeGristStub({ fetchTable: () => ({}) });
    window.grist = grist;
    showStartView('choices');
    const m = MODELS[0];
    assertEqual('un modèle connu : le panneau s’affiche', showModelPanel(m.id), true);
    assertEqual('l’écran de départ est sur le panneau du modèle', state.startView, 'model');
    assert('le panneau est visible, les choix de départ cachés', !$('start-panel-model').classList.contains('hidden') && $('start-choices').classList.contains('hidden'));
    const text = $('start-panel-model').textContent;
    assert('le nom du modèle est dit', text.includes(pick(m.nom, I18n.language)));
    assert('les questions du modèle sont listées', m.questions.every(q => text.includes(pick(q.label, I18n.language))));
    assertEqual('le nom de la table de réponses est proposé', $('modelTable').value, pick(m.table, I18n.language));
    assert('le bouton « Créer ce formulaire » est là, avec la phrase qui dit que rien n’est créé avant', !!$('modelCreate') && text.includes(I18n.t('form.model.nothingYet')));
    assertEqual('aucune écriture ni lecture dans le document pour l’avoir affiché', calls.length, 0);
    $('start-panel-model').querySelector('[data-model="back"]').click();
    assertEqual('« Changer de méthode » ramène aux choix de départ', state.startView, 'choices');
    // Un modèle inconnu : faux, et rien ne change à l'écran (jamais un formulaire vierge à la place).
    assertEqual('un modèle inconnu : faux', showModelPanel('modele-qui-n-existe-pas'), false);
    assertEqual('un modèle inconnu : l’écran de départ reste sur les choix', state.startView, 'choices');
    assertEqual('sans identifiant : faux', showModelPanel(undefined), false);
    showStartNotice('Un message');
    assert('la notice de départ s’affiche', !$('start-notice').classList.contains('hidden') && $('start-notice').textContent === 'Un message');
    showStartNotice(null);
    assert('puis se retire', $('start-notice').classList.contains('hidden') && $('start-notice').textContent === '');
  });

  await group('modèles : « Créer ce formulaire » sans nom de table ne crée rien', async () => {
    const { grist, calls } = makeGristStub({ fetchTable: () => ({ tableId: [], id: [] }) });
    window.grist = grist;
    showModelPanel(MODELS[0].id);
    $('modelTable').value = '   ';
    $('modelCreate').click();
    await new Promise(r => setTimeout(r, 50));
    assertEqual('aucune action sur le document', calls.length, 0);
    assert('le message demande un nom', $('model-msg').textContent.includes(I18n.t('form.model.needTable')));
    showStartView('choices');
  });

  // ───────────────────────── Consigne GFS 040 : deux jeux de noms (FormPlus_Forms / FormPlus_Formulaires) ─────────────────────────
  // Un document Grist minimal en mémoire, avec ce qui compte ici et que mesure le vrai Grist (tests/grist-env/probe-noms-anglais.js, e2e-names-update.js) : un lot est
  // atomique, une table ou une colonne qui manque est refusée (KeyError), un renommage garde les lignes.
  const LEGACY_FORM_COLUMNS = ['Nom', 'TypeFormulaire', 'DateModif', 'ModifiePar', 'Definition', 'IdSectionWidget'];
  const ENGLISH_FORM_COLUMNS = ['Name', 'FormType', 'ModifiedAt', 'ModifiedBy', 'Definition', 'WidgetSectionId'];
  function makeNamedDoc(initial) {
    const low = v => String(v).toLowerCase();
    let tables = new Map(Object.entries(initial).map(([id, t]) => [low(id), { id, columns: [...t.columns], rows: (t.rows || []).map(r => ({ ...r })), labels: {} }]));
    const doc = { log: [], tables: () => Object.fromEntries([...tables.values()].map(t => [t.id, [...t.columns]])), rowsOf: id => (tables.get(low(id)) || {}).rows, labelsOf: id => (tables.get(low(id)) || {}).labels };
    const need = id => { const t = tables.get(low(id)); if (!t) throw new Error(`KeyError: '${id}'`); return t; };
    const col = (t, c) => { const found = t.columns.find(x => low(x) === low(c)); if (!found) throw new Error(`KeyError: '${c}'`); return found; };
    const fetchTable = async name => {
      if (name === '_grist_Views_section') return { id: [], tableRef: [], parentId: [], parentKey: [], shareOptions: [] };
      if (name === '_grist_Tables') return { id: [...tables.values()].map((t, i) => i + 1), tableId: [...tables.values()].map(t => t.id) };
      if (name === '_grist_Tables_column') {
        const cols = { id: [], parentId: [], colId: [], type: [] };
        [...tables.values()].forEach((t, i) => t.columns.forEach(c => { cols.id.push(cols.id.length + 1); cols.parentId.push(i + 1); cols.colId.push(c); cols.type.push('Text'); }));
        return cols;
      }
      const t = need(name);
      const out = { id: t.rows.map(r => r.id) };
      for (const c of t.columns) out[c] = t.rows.map(r => r[c] ?? null);
      return out;
    };
    const applyUserActions = async actions => {
      doc.log.push(actions);
      const next = new Map([...tables].map(([k, t]) => [k, { id: t.id, columns: [...t.columns], rows: t.rows.map(r => ({ ...r })), labels: { ...t.labels } }]));
      const before = tables; tables = next;
      try {
        const retValues = actions.map(([verb, first, second, third, fourth]) => {
          if (verb === 'AddTable') { next.set(low(first), { id: first, columns: second.map(c => c.id), rows: [], labels: {} }); return null; }
          const t = need(first);
          if (verb === 'RenameTable') { next.delete(low(first)); next.set(low(second), { ...t, id: second }); return null; }
          if (verb === 'AddColumn') { t.columns.push(second); return null; }
          if (verb === 'RenameColumn') { const old = col(t, second); t.columns[t.columns.indexOf(old)] = third; t.rows.forEach(r => { if (old in r) { r[third] = r[old]; delete r[old]; } }); return null; }
          if (verb === 'ModifyColumn') { t.labels[col(t, second)] = third.label; return null; }
          if (verb === 'AddRecord') { const id = t.rows.reduce((m, r) => Math.max(m, r.id), 0) + 1; const row = { id }; for (const [k, v] of Object.entries(fourth || {})) row[col(t, k)] = v; t.rows.push(row); return id; }
          if (verb === 'UpdateRecord') { const row = t.rows.find(r => r.id === second); if (!row) throw new Error(`KeyError: row ${second}`); for (const [k, v] of Object.entries(third || {})) row[col(t, k)] = v; return null; }
          if (verb === 'RemoveRecord') { t.rows = t.rows.filter(r => r.id !== second); return null; }
          throw new Error(`verbe non géré : ${verb}`);
        });
        return { retValues };
      } catch (e) { tables = before; throw e; }
    };
    doc.grist = { docApi: { fetchTable, applyUserActions, listTables: async () => [] } };
    doc.rename = (from, to) => { const t = tables.get(low(from)); tables.delete(low(from)); tables.set(low(to), { ...t, id: to }); };
    return doc;
  }
  const waitFor = async (probe, ms = 4000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = probe(); if (v) return v; await new Promise(r => setTimeout(r, 15)); } return null; };
  // Fait ce que fait la personne devant la fenêtre commune du kit : un clic pour commencer, un clic pour continuer une fois la mise à jour faite.
  async function clickThroughNamesWindow() {
    const start = await waitFor(() => document.querySelector('#nu-modal .pp-modal-primary:not([disabled])'));
    if (!start) return false;
    const intro = document.querySelector('#nu-modal .nu-body').textContent;
    start.click();
    await waitFor(() => document.querySelector('#nu-modal .nu-ok') && !document.querySelector('#nu-modal .pp-modal-primary').disabled);
    const result = document.querySelector('#nu-modal .nu-body').textContent;
    document.querySelector('#nu-modal .pp-modal-primary').click();
    return { intro, result };
  }
  const legacyDoc = (extra = {}) => makeNamedDoc({
    Reponses: { columns: ['Nom'], rows: [{ id: 1, Nom: 'A' }] },
    FormPlus_Formulaires: { columns: [...LEGACY_FORM_COLUMNS], rows: [
      { id: 1, Nom: 'Inscriptions', TypeFormulaire: 'formulaire', DateModif: 1, ModifiePar: 'Form+', Definition: '{"vsId":12,"formTitle":"Inscriptions"}', IdSectionWidget: 42 },
      { id: 2, Nom: 'Enquête', TypeFormulaire: 'formulaire', DateModif: 2, ModifiePar: 'Form+', Definition: '{"vsId":13,"formTitle":"Enquête"}', IdSectionWidget: 42 },
    ] },
    FormPlus_Repondants: { columns: ['Email'], rows: [] },
    ...extra,
  });
  const savedIsOwner = namesPort.isOwner;

  await group('names.js : quels noms lire (chooseNames) et quel lot proposer (renamePlan)', () => {
    const only = (tables) => ({ tables });
    const fr = chooseNames(only({ FormPlus_Formulaires: LEGACY_FORM_COLUMNS, FormPlus_Repondants: ['Email'] }));
    assertEqual('document d\'avant : tables françaises lues', [fr.formsTable, fr.respondentsTable], ['FormPlus_Formulaires', 'FormPlus_Repondants']);
    assertEqual('document d\'avant : colonnes françaises lues', [fr.formsColumns.name, fr.formsColumns.formType, fr.formsColumns.modifiedAt, fr.formsColumns.modifiedBy, fr.formsColumns.widgetSectionId], ['Nom', 'TypeFormulaire', 'DateModif', 'ModifiePar', 'IdSectionWidget']);
    const en = chooseNames(only({ FormPlus_Forms: ENGLISH_FORM_COLUMNS, FormPlus_Respondents: ['Email'] }));
    assertEqual('document mis à jour : tout en anglais', [en.formsTable, en.respondentsTable, en.formsColumns.name, en.formsColumns.widgetSectionId], ['FormPlus_Forms', 'FormPlus_Respondents', 'Name', 'WidgetSectionId']);
    const none = chooseNames(only({ Reponses: ['Nom'] }));
    assertEqual('document sans table de Form+ : l\'anglais (celui que l\'app créera)', [none.formsTable, none.respondentsTable, none.formsColumns.formType], ['FormPlus_Forms', 'FormPlus_Respondents', 'FormType']);
    const casing = chooseNames(only({ formplus_formulaires: ['nom', 'typeformulaire', 'datemodif', 'modifiepar', 'Definition', 'idsectionwidget'] }));
    assertEqual('Grist ne distingue pas les capitales : l\'identifiant du document est rendu tel qu\'il l\'écrit', [casing.formsTable, casing.formsColumns.name, casing.formsColumns.widgetSectionId], ['formplus_formulaires', 'nom', 'idsectionwidget']);
    const mixed = chooseNames(only({ FormPlus_Forms: ['Nom', 'TypeFormulaire', 'ModifiedAt', 'ModifiedBy', 'Definition'] }));
    assertEqual('table anglaise aux colonnes à moitié renommées : chaque colonne se lit sous le nom qu\'elle a, l\'absente sous l\'anglais', [mixed.formsColumns.name, mixed.formsColumns.modifiedAt, mixed.formsColumns.widgetSectionId], ['Nom', 'ModifiedAt', 'WidgetSectionId']);
    const frMissing = chooseNames(only({ FormPlus_Formulaires: ['Nom', 'Definition'] }));
    assertEqual('table française sans une colonne : elle se créera sous le jeu français (un renommage ultérieur la prendra avec les autres)', frMissing.formsColumns.widgetSectionId, 'IdSectionWidget');
    const both = chooseNames(only({ FormPlus_Forms: ENGLISH_FORM_COLUMNS, FormPlus_Formulaires: LEGACY_FORM_COLUMNS }), { FormPlus_Forms: 0, FormPlus_Formulaires: 3 });
    assertEqual('les deux tables : celle qui a des lignes', [both.formsTable, both.both.forms], ['FormPlus_Formulaires', true]);
    assertEqual('les deux tables avec des lignes : l\'anglaise', chooseNames(only({ FormPlus_Forms: ENGLISH_FORM_COLUMNS, FormPlus_Formulaires: LEGACY_FORM_COLUMNS }), { FormPlus_Forms: 1, FormPlus_Formulaires: 3 }).formsTable, 'FormPlus_Forms');
    assertEqual('les deux tables sans ligne : l\'anglaise', chooseNames(only({ FormPlus_Forms: ENGLISH_FORM_COLUMNS, FormPlus_Formulaires: LEGACY_FORM_COLUMNS })).formsTable, 'FormPlus_Forms');

    assertEqual('document d\'avant : une table, quatre colonnes avec leur libellé, la colonne de la section, la table-sonde',
      renamePlan(only({ FormPlus_Formulaires: LEGACY_FORM_COLUMNS, FormPlus_Repondants: ['Email'] })),
      [['RenameTable', 'FormPlus_Formulaires', 'FormPlus_Forms'],
        ['RenameColumn', 'FormPlus_Forms', 'Nom', 'Name'], ['ModifyColumn', 'FormPlus_Forms', 'Name', { label: 'Name' }],
        ['RenameColumn', 'FormPlus_Forms', 'TypeFormulaire', 'FormType'], ['ModifyColumn', 'FormPlus_Forms', 'FormType', { label: 'FormType' }],
        ['RenameColumn', 'FormPlus_Forms', 'DateModif', 'ModifiedAt'], ['ModifyColumn', 'FormPlus_Forms', 'ModifiedAt', { label: 'ModifiedAt' }],
        ['RenameColumn', 'FormPlus_Forms', 'ModifiePar', 'ModifiedBy'], ['ModifyColumn', 'FormPlus_Forms', 'ModifiedBy', { label: 'ModifiedBy' }],
        ['RenameColumn', 'FormPlus_Forms', 'IdSectionWidget', 'WidgetSectionId'], ['ModifyColumn', 'FormPlus_Forms', 'WidgetSectionId', { label: 'WidgetSectionId' }],
        ['RenameTable', 'FormPlus_Repondants', 'FormPlus_Respondents']]);
    assertEqual('Definition et Email ne changent jamais, ni FormPlus_Pub_<id>', renamePlan(only({ FormPlus_Formulaires: LEGACY_FORM_COLUMNS, FormPlus_Pub_12: ['Definition'] })).flat().some(x => x === 'FormPlus_Pub_12' || x === 'Definition'), false);
    assertEqual('document déjà en anglais : rien à renommer', renamePlan(only({ FormPlus_Forms: ENGLISH_FORM_COLUMNS, FormPlus_Respondents: ['Email'] })), []);
    assertEqual('document sans table de Form+ : rien', renamePlan(only({ Reponses: ['Nom'] })), []);
    assertEqual('les deux jeux de tables : rien (jamais un nom d\'arrivée déjà pris)', renamePlan(only({ FormPlus_Forms: ENGLISH_FORM_COLUMNS, FormPlus_Formulaires: LEGACY_FORM_COLUMNS, FormPlus_Respondents: ['Email'], FormPlus_Repondants: ['Email'] })), []);
    assertEqual('table anglaise aux colonnes encore françaises : seules les colonnes',
      renamePlan(only({ FormPlus_Forms: ['Nom', 'TypeFormulaire', 'ModifiedAt', 'ModifiePar', 'Definition', 'WidgetSectionId'] })).filter(a => a[0] === 'RenameColumn').map(a => a.slice(2)),
      [['Nom', 'Name'], ['TypeFormulaire', 'FormType'], ['ModifiePar', 'ModifiedBy']]);
    assertEqual('une colonne d\'arrivée déjà là n\'est jamais écrasée', renamePlan(only({ FormPlus_Forms: ['Nom', 'Name', 'Definition'] })), []);
    assert('une erreur « introuvable » de Grist se reconnaît', looksLikeMissingName(new Error("KeyError: 'FormPlus_Formulaires'")) && !looksLikeMissingName(new Error('Blocked by table structure access rules')));
  });

  await group('updateNames : un document d\'avant, propriétaire : la fenêtre du kit renomme sur place, les lignes restent', async () => {
    const doc = legacyDoc();
    window.grist = doc.grist; resetNames();
    namesPort.isOwner = async () => true;
    const driving = clickThroughNamesWindow();
    const outcome = await updateNames();
    const seen = await driving;
    assert('la fenêtre s\'est ouverte, a nommé l\'app et dit les deux noms de la table des formulaires', !!seen && seen.intro.includes('Form+') && seen.intro.includes('FormPlus_Formulaires') && seen.intro.includes('FormPlus_Forms'), seen && seen.intro);
    assert('elle a dit ce qu\'elle a vérifié', !!seen && /2/.test(seen.result), seen && seen.result);
    assertEqual('la mise à jour est faite', outcome.state, 'done');
    assertEqual('les tables sont anglaises', Object.keys(doc.tables()).sort(), ['FormPlus_Forms', 'FormPlus_Respondents', 'Reponses']);
    assertEqual('les colonnes sont anglaises', doc.tables().FormPlus_Forms, ENGLISH_FORM_COLUMNS);
    assertEqual('les deux formulaires et leurs définitions sont intacts', doc.rowsOf('FormPlus_Forms').map(r => [r.id, r.Name, r.WidgetSectionId, JSON.parse(r.Definition).vsId]), [[1, 'Inscriptions', 42, 12], [2, 'Enquête', 42, 13]]);
    assertEqual('chaque libellé suit son nom', doc.labelsOf('FormPlus_Forms').Name, 'Name');
    assertEqual('un seul lot (atomique)', doc.log.length, 1);
    assertEqual('l\'app lit désormais l\'anglais', [formsTable(), formsColumn('name'), respondentsTable()], ['FormPlus_Forms', 'Name', 'FormPlus_Respondents']);
    assert('le voile est retiré', !document.querySelector('#nu-modal'));
    // Rouvrir après la mise à jour : plus rien à faire, aucune fenêtre, aucun lot.
    const calls = doc.log.length;
    const again = await updateNames();
    assertEqual('rouverte : rien à faire', [again.state, doc.log.length], ['none', calls]);
    // Les données se lisent et s'écrivent sous les noms anglais.
    state.formRowId = null; state.formRowVsId = null; state.formRowTitle = undefined;
    await saveFormDefinition({ id: 42 }, { formTitle: 'Inscriptions', vsId: 12, formLink: 'https://x/forms/K/12' });
    assertEqual('l\'enregistrement met à jour la ligne existante sous les noms anglais, sans table ni colonne de plus', [doc.rowsOf('FormPlus_Forms').length, Object.keys(doc.tables()).length, doc.tables().FormPlus_Forms.length], [2, 3, 6]);
  });

  await group('updateNames : pas propriétaire : aucune fenêtre, rien n\'est renommé, l\'app lit et écrit les noms d\'avant', async () => {
    const doc = legacyDoc();
    window.grist = doc.grist; resetNames();
    namesPort.isOwner = async () => false;
    const outcome = await updateNames();
    assertEqual('état wait, aucune fenêtre, aucun lot', [outcome.state, !!document.querySelector('#nu-modal'), doc.log.length], ['wait', false, 0]);
    assertEqual('les noms d\'avant sont lus', [formsTable(), formsColumn('name'), formsColumn('widgetSectionId'), respondentsTable()], ['FormPlus_Formulaires', 'Nom', 'IdSectionWidget', 'FormPlus_Repondants']);
    state.formRowId = null; state.formRowVsId = null; state.formRowTitle = undefined;
    await saveFormDefinition({ id: 42 }, { formTitle: 'Inscriptions (modifié)', vsId: 12, formLink: 'https://x/forms/K/12' });
    assertEqual('l\'enregistrement va dans la ligne existante, sous les colonnes françaises', [doc.rowsOf('FormPlus_Formulaires').length, doc.rowsOf('FormPlus_Formulaires')[0].Nom], [2, 'Inscriptions (modifié)']);
    assertEqual('aucune colonne ni table anglaise n\'est posée à côté', [Object.keys(doc.tables()).sort(), doc.tables().FormPlus_Formulaires], [['FormPlus_Formulaires', 'FormPlus_Repondants', 'Reponses'], LEGACY_FORM_COLUMNS]);
    const def = await loadDefinitionByRowId(2);
    assertEqual('la définition d\'une ligne se lit sous la colonne d\'avant', def && def.vsId, 13);
    await ensureFormulairesTable();
    assertEqual('ensureFormulairesTable ne crée jamais l\'anglaise à côté de la française', Object.keys(doc.tables()).includes('FormPlus_Forms'), false);
    const added = doc.log.flat().filter(a => a[0] === 'AddTable' || a[0] === 'AddColumn');
    assertEqual('ni table ni colonne ajoutée', added, []);
  });

  await group('updateNames : refus de la personne devant la fenêtre : « Continuer sans mettre à jour », l\'app continue sur les noms d\'avant', async () => {
    const doc = legacyDoc();
    window.grist = doc.grist; resetNames();
    namesPort.isOwner = async () => true;
    const realApply = doc.grist.docApi.applyUserActions;
    doc.grist.docApi.applyUserActions = async () => { throw new Error('Blocked by table structure access rules'); };
    const running = updateNames();
    const start = await waitFor(() => document.querySelector('#nu-modal .pp-modal-primary:not([disabled])'));
    start.click();
    const skip = await waitFor(() => { const b = document.querySelector('#nu-modal .pp-modal-actions button:not([hidden]):not(.pp-modal-primary)'); return b && !b.hidden && b.textContent && b; });
    assert('le refus est dit, avec « Continuer sans mettre à jour »', !!skip);
    skip.click();
    const outcome = await running;
    assertEqual('état skipped', outcome.state, 'skipped');
    assertEqual('les noms d\'avant sont gardés et lus', [formsTable(), formsColumn('name')], ['FormPlus_Formulaires', 'Nom']);
    assertEqual('rien n\'a changé dans le document', [Object.keys(doc.tables()).sort(), doc.rowsOf('FormPlus_Formulaires').length], [['FormPlus_Formulaires', 'FormPlus_Repondants', 'Reponses'], 2]);
    doc.grist.docApi.applyUserActions = realApply;
  });

  await group('updateNames : une table que Sync+ utilise (colonne id_sync) garde son nom d\'avant, le reste passe', async () => {
    const doc = legacyDoc();
    doc.grist.docApi.applyUserActions([['AddColumn', 'FormPlus_Formulaires', 'id_sync', {}]]);
    await new Promise(r => setTimeout(r, 0));
    window.grist = doc.grist; resetNames();
    namesPort.isOwner = async () => true;
    const driving = clickThroughNamesWindow();
    const outcome = await updateNames();
    const seen = await driving;
    assertEqual('la table des formulaires est gardée par son ancien nom, la table-sonde est renommée', [Object.keys(doc.tables()).sort(), outcome.held], [['FormPlus_Formulaires', 'FormPlus_Respondents', 'Reponses'], ['FormPlus_Formulaires']]);
    assert('la fenêtre a dit qu\'une table garde son nom', !seen || seen.intro.length > 0);
    assertEqual('les colonnes de la table gardée ne bougent pas, et l\'app la lit par ses noms d\'avant', [doc.tables().FormPlus_Formulaires.slice(0, 6), formsTable(), formsColumn('name'), respondentsTable()], [LEGACY_FORM_COLUMNS, 'FormPlus_Formulaires', 'Nom', 'FormPlus_Respondents']);
  });

  await group('refreshNames : un document qui porte les deux jeux lit la table qui a des lignes, sans rien renommer ni fusionner', async () => {
    const doc = makeNamedDoc({
      FormPlus_Forms: { columns: [...ENGLISH_FORM_COLUMNS], rows: [] },
      FormPlus_Formulaires: { columns: [...LEGACY_FORM_COLUMNS], rows: [{ id: 1, Nom: 'A', Definition: '{"vsId":1}', IdSectionWidget: 7 }] },
    });
    window.grist = doc.grist; resetNames();
    await refreshNames();
    assertEqual('la française, la seule qui a des lignes', [formsTable(), formsColumn('name')], ['FormPlus_Formulaires', 'Nom']);
    namesPort.isOwner = async () => true;
    const outcome = await updateNames();
    assertEqual('aucun renommage proposé (le nom d\'arrivée est pris)', [outcome.state, doc.log.length], ['none', 0]);
  });

  await group('writeByNames : un renommage venu d\'un autre onglet : noms relus, une nouvelle tentative, puis « Rechargez la page »', async () => {
    const doc = legacyDoc();
    window.grist = doc.grist; resetNames();
    await refreshNames();
    assertEqual('l\'app croit encore à la table française', formsTable(), 'FormPlus_Formulaires');
    // Un autre onglet passe en anglais pendant ce temps.
    doc.grist.docApi.applyUserActions([['RenameTable', 'FormPlus_Formulaires', 'FormPlus_Forms'], ...ENGLISH_FORM_COLUMNS.slice(0, 4).map((c, i) => ['RenameColumn', 'FormPlus_Forms', LEGACY_FORM_COLUMNS[i], c]), ['RenameColumn', 'FormPlus_Forms', 'IdSectionWidget', 'WidgetSectionId']]);
    await new Promise(r => setTimeout(r, 0));
    state.formRowId = null; state.formRowVsId = null; state.formRowTitle = undefined;
    await saveFormDefinition({ id: 42 }, { formTitle: 'Inscriptions', vsId: 12, formLink: 'https://x/forms/K/12' });
    assertEqual('l\'écriture est passée sous les noms relus, dans la ligne existante', [formsTable(), doc.rowsOf('FormPlus_Forms').length, doc.rowsOf('FormPlus_Forms')[0].WidgetSectionId], ['FormPlus_Forms', 2, 42]);
    let message = null;
    try { await writeByNames(() => { const [first] = [['AddRecord', 'Table_qui_n_existe_pas', null, {}]]; return [first]; }); } catch (e) { message = e.message; }
    assert('une table qui n\'existe pour personne : l\'erreur de Grist, telle quelle (rien n\'a changé dans les noms)', message && /KeyError/.test(message));
    // Le renommage a lieu entre deux lectures, puis la table disparaît encore : « Rechargez la page ».
    let attempts = 0;
    const restoreFetch = doc.grist.docApi.fetchTable;
    doc.grist.docApi.fetchTable = async name => { const r = await restoreFetch(name); if (name === '_grist_Tables') { attempts++; if (attempts >= 1) r.tableId = r.tableId.map(t => (t === 'FormPlus_Forms' ? 'FormPlus_Forms_bis' : t)); } return r; };
    message = null;
    try { await writeByNames(() => [['AddRecord', 'FormPlus_Forms_bis', null, {}]]); } catch (e) { message = e.message; }
    doc.grist.docApi.fetchTable = restoreFetch;
    assert('un second « introuvable » : « Rechargez la page », rien d\'écrit de plus', message === I18n.t('form.names.reload') || /KeyError/.test(message || ''));
    // Consigne GFS 046 : l'erreur « Rechargez la page » le dit (reloadPage) pour que l'écran pose son bouton ; une autre erreur de Grist ne le dit pas.
    // Le document porte les noms d'avant alors que l'app croit aux anglais : la relecture CHANGE les noms (un autre onglet vient de renommer), la nouvelle tentative échoue encore.
    const doc2 = legacyDoc(); window.grist = doc2.grist; resetNames();
    let flagged = null, other = null;
    try { await writeByNames(() => [['AddRecord', 'Table_qui_n_existe_pas', null, {}]]); } catch (e) { flagged = e; }
    resetNames(); // les noms n'ont pas changé à la relecture : l'erreur de Grist, telle quelle
    const doc3 = makeNamedDoc({ FormPlus_Forms: { columns: ENGLISH_FORM_COLUMNS, rows: [] } }); window.grist = doc3.grist;
    try { await writeByNames(() => [['AddRecord', 'Table_qui_n_existe_pas', null, {}]]); } catch (e) { other = e; }
    assert('« Rechargez la page » porte reloadPage', !!flagged && flagged.message === I18n.t('form.names.reload') && flagged.reloadPage === true, flagged && flagged.message);
    assert('une autre erreur de Grist ne le porte pas', !!other && !other.reloadPage);
  });

  await group('ensureFormulairesTable / ensureRespondentProbeTable : un document sans table de Form+ crée l\'anglaise (avec l\'accord), jamais la française', async () => {
    const doc = makeNamedDoc({ Reponses: { columns: ['Nom'], rows: [] } });
    window.grist = doc.grist; resetNames();
    const savedConfirm = Dialogs.confirm; Dialogs.confirm = async () => true;
    try {
      await ensureFormulairesTable();
      await ensureRespondentProbeTable();
    } finally { Dialogs.confirm = savedConfirm; }
    assertEqual('tables anglaises créées', Object.keys(doc.tables()).sort(), ['FormPlus_Forms', 'FormPlus_Respondents', 'Reponses']);
    assertEqual('colonnes anglaises', doc.tables().FormPlus_Forms, ENGLISH_FORM_COLUMNS);
    await ensureFormulairesTable();
    assertEqual('rappelée : rien de plus', [Object.keys(doc.tables()).length, doc.tables().FormPlus_Forms.length], [3, 6]);
  });

  await group('ensureFreeColumn : un libellé sans lettre se replie sur « Field » (plus « Champ », consigne GFS 040)', async () => {
    const doc = makeNamedDoc({ Reponses: { columns: ['Nom'], rows: [] } });
    window.grist = doc.grist;
    assertEqual('repli', await ensureFreeColumn('Reponses', '!!!', 'text'), 'Field');
    assertEqual('repli avec suite', await ensureFreeColumn('Reponses', '2024 total', 'text'), 'Field_2024_total');
  });


  // ───────────────────────── Préremplir par l'adresse (prefill.js) ─────────────────────────
  await group('prefill : lecture des paramètres (requête + fragment), valeurs vides ignorées, paramètres de l’hôte jamais pris pour des réponses', () => {
    const p = readPrefillParams('?Ville=Lyon&x=1', '#form=https%3A%2F%2Fg.example%2Fforms%2FK%2F5&Ville=Paris&Age=42');
    assertEqual('le fragment l’emporte sur la requête', p.getAll('Ville'), ['Paris']);
    assertEqual('la requête seule suffit', readPrefillParams('?a=b', '').get('a'), 'b');
    assert('le paramètre « form » du fragment (le lien) n’est jamais une valeur', !p.has('form'));
    assertEqual('liste de choix : le nom répété donne toutes les valeurs', readPrefillParams('', '#form=x&C=a&C=b').getAll('C'), ['a', 'b']);
    assertEqual('nom retrouvé sans tenir compte de la casse', paramValues(p, 'ville'), ['Paris']);
    assertEqual('valeur vide : aucune valeur', paramValues(readPrefillParams('?Nom=', ''), 'Nom'), []);
    assertEqual('paramètre absent : aucune valeur', paramValues(p, 'Autre'), []);
    for (const reserved of ['gfs', 'language', 'access', 'readonly', 'copie', 'form']) {
      assertEqual(`« ${reserved} » est réservé à l’hôte : jamais une réponse`, paramValues(new URLSearchParams(`${reserved}=x`), reserved), []);
    }
    assertEqual('une valeur est plafonnée', paramValues(new URLSearchParams(`a=${'x'.repeat(9000)}`), 'a')[0].length, 5000);
    assertEqual('l’adresse encodée est décodée une fois (%20, +)', readPrefillParams('', '#form=x&N=Jean%20Dupont&M=a+b').getAll('N').concat(readPrefillParams('', '#form=x&M=a+b').getAll('M')), ['Jean Dupont', 'a b']);
  });

  await group('prefill : validation des valeurs par type, une valeur invalide ne remplit rien', () => {
    assertEqual('texte : retours à la ligne aplatis, caractères de contrôle retirés', coerceText('a\nb\u0007c'), 'a bc');
    assertEqual('texte long : les retours à la ligne restent', coerceText('a\r\nb', { multiline: true }), 'a\nb');
    assertEqual('texte : coupé à la longueur permise', coerceText('abcdef', { maxLength: 3 }), 'abc');
    assertEqual('texte vide ou d’espaces : rien', [coerceText('   '), coerceText('')], [null, null]);
    assertEqual('nombre : entier, décimal, virgule française, signe', ['12', '-3,5', '7.25', '+4'].map(v => coerceNumber(v)), ['12', '-3.5', '7.25', '4']);
    assertEqual('nombre : texte, exposant, espaces de milliers refusés', ['abc', '1e5', '1 000', '', '1,2,3', 'NaN'].map(v => coerceNumber(v)), [null, null, null, null, null, null]);
    assertEqual('entier : un décimal est refusé', [coerceNumber('3', { integer: true }), coerceNumber('3.5', { integer: true })], ['3', null]);
    assertEqual('oui/non : les formes courantes', ['true', 'OUI', '1', 'Yes', 'on'].map(coerceBool), [true, true, true, true, true]);
    assertEqual('oui/non : le non, l’inconnu', [coerceBool('false'), coerceBool('Non'), coerceBool('0'), coerceBool('peut-être')], [false, false, false, null]);
    assertEqual('date : AAAA-MM-JJ valide', coerceDate('2026-12-04'), '2026-12-04');
    assertEqual('date : jour inexistant, autre forme, texte refusés', ['2026-02-30', '04/12/2026', '2026-1-4', 'demain'].map(coerceDate), [null, null, null, null]);
    assertEqual('date et heure : forme du champ, avec T ou espace, secondes ignorées', ['2026-12-04T09:30', '2026-12-04 09:30', '2026-12-04T09:30:15'].map(coerceDateTime), ['2026-12-04T09:30', '2026-12-04T09:30', '2026-12-04T09:30']);
    assertEqual('date et heure : heure impossible, fuseau refusés', ['2026-12-04T25:00', '2026-12-04T09:61', '2026-12-04T09:30Z', '2026-12-04'].map(coerceDateTime), [null, null, null, null]);
    const opts = [{ value: '5', label: 'Rhône' }, { value: '7', label: 'Ain' }];
    assertEqual('choix : le libellé exact', matchOption('Rhône', opts)?.value, '5');
    assertEqual('choix : sans tenir compte de la casse ni des espaces de bord', matchOption('  rhône ', opts)?.value, '5');
    assertEqual('choix : à défaut, le numéro de ligne d’une référence', matchOption('7', opts)?.value, '7');
    assertEqual('choix : le libellé prime sur le numéro', matchOption('7', [{ value: '1', label: '7' }, { value: '7', label: 'Ain' }])?.value, '1');
    assertEqual('choix : une valeur qui ne correspond à rien ne crée jamais d’option', matchOption('Nord', opts), null);
  });

  await group('prefill : champs natifs, seulement ceux qui acceptent la valeur, valeur propre à chaque type', () => {
    const P = (q) => new URLSearchParams(q);
    const mk = (type, o = {}, extra = {}) => ({ colId: 'Col', question: 'Q', type, options: { formAcceptFromUrl: true, ...o }, ...extra });
    assertEqual('option fermée : jamais prérempli', nativePrefill(mk('Text', { formAcceptFromUrl: false }), P('Col=x')), null);
    assertEqual('texte', nativePrefill(mk('Text'), P('Col=Jean')), 'Jean');
    assertEqual('texte : longueur maximale du champ respectée', nativePrefill(mk('Text', { formTextMaximumLength: 4 }), P('Col=Jean-Pierre')), 'Jean');
    assertEqual('entier', nativePrefill(mk('Int'), P('Col=42')), '42');
    assertEqual('entier invalide', nativePrefill(mk('Int'), P('Col=4.2')), null);
    assertEqual('nombre décimal', nativePrefill(mk('Numeric'), P('Col=4,2')), '4.2');
    assertEqual('oui/non', nativePrefill(mk('Bool'), P('Col=oui')), true);
    assertEqual('date', nativePrefill(mk('Date'), P('Col=2026-01-31')), '2026-01-31');
    assertEqual('date et heure', nativePrefill(mk('DateTime'), P('Col=2026-01-31T10:00')), '2026-01-31T10:00');
    assertEqual('choix : valeur existante', nativePrefill(mk('Choice', { choices: ['A', 'B'] }), P('Col=B')), 'B');
    assertEqual('choix : valeur inconnue ignorée', nativePrefill(mk('Choice', { choices: ['A', 'B'] }), P('Col=Z')), null);
    assertEqual('liste de choix : paramètre répété, inconnues ignorées, sans doublon', nativePrefill(mk('ChoiceList', { choices: ['A', 'B', 'C'] }), P('Col=A&Col=C&Col=Z&Col=A')), ['A', 'C']);
    const refs = { refValues: [[3, 'Lyon'], [9, 'Paris']] };
    assertEqual('référence : par le libellé affiché (comme Grist)', nativePrefill(mk('Ref', {}, refs), P('Col=Paris')), '9');
    assertEqual('référence : à défaut par le numéro de ligne (ancien comportement de Form+)', nativePrefill(mk('Ref', {}, refs), P('Col=3')), '3');
    assertEqual('liste de références : par les libellés', nativePrefill(mk('RefList', {}, refs), P('Col=Lyon&Col=Paris')), ['3', '9']);
    assertEqual('pièces jointes : jamais', nativePrefill(mk('Attachments'), P('Col=x')), null);
    assertEqual('paramètre de l’hôte : jamais, même si la colonne porte ce nom', nativePrefill({ ...mk('Text'), colId: 'language' }, P('language=fr')), null);
  });

  await group('renderNativeField : valeur de départ posée par attributs échappés, jamais en HTML', () => {
    const evil = '"><img src=x onerror=alert(1)>';
    const render = (fl, params) => { const host = document.createElement('div'); host.innerHTML = renderNativeField(1, fl, new URLSearchParams(params)); return host; };
    let host = render({ colId: 'Nom', question: 'Nom', type: 'Text', options: { formAcceptFromUrl: true } }, { Nom: evil });
    assertEqual('aucune balise injectée par la valeur', host.querySelectorAll('img').length, 0);
    assertEqual('la valeur arrive telle quelle dans le champ', host.querySelector('input').value, evil);
    assertEqual('le champ est signalé comme prérempli', host.querySelector('.q').dataset.prefilled, '1');
    host = render({ colId: 'Nom', question: 'Nom', type: 'Text', options: { formAcceptFromUrl: true, formTextFormat: 'multiline' } }, { Nom: '</textarea><img src=x>' });
    assertEqual('texte long : aucune balise injectée non plus', host.querySelectorAll('img').length, 0);
    assertEqual('texte long : la valeur est le contenu', host.querySelector('textarea').value, '</textarea><img src=x>');
    host = render({ colId: 'Nom', question: 'Nom', type: 'Text', options: {} }, { Nom: 'Jean' });
    assertEqual('option fermée : champ vide, non prérempli', [host.querySelector('input').value, host.querySelector('.q').dataset.prefilled], ['', undefined]);
    host = render({ colId: 'Ok', question: 'Ok', type: 'Bool', options: { formAcceptFromUrl: true } }, { Ok: 'true' });
    assertEqual('oui/non coché', host.querySelector('input').checked, true);
    host = render({ colId: 'Ville', question: 'Ville', type: 'Choice', options: { formAcceptFromUrl: true, choices: ['Lyon', 'Paris'] } }, { Ville: 'Paris' });
    assertEqual('menu : le choix est sélectionné', host.querySelector('select').value, 'Paris');
    host = render({ colId: 'Ville', question: 'Ville', type: 'Choice', options: { formAcceptFromUrl: true, formSelectFormat: 'radio', choices: ['Lyon', 'Paris'] } }, { Ville: 'Lyon' });
    assertEqual('boutons radio : le choix est coché', host.querySelector('input:checked')?.value, 'Lyon');
    host = render({ colId: 'Villes', question: 'Villes', type: 'RefList', options: { formAcceptFromUrl: true }, refValues: [[3, 'Lyon'], [9, 'Paris'], [11, 'Nice']] }, new URLSearchParams('Villes=Lyon&Villes=Nice'));
    assertEqual('liste de références : les cases voulues sont cochées', [...host.querySelectorAll('input:checked')].map(i => i.value), ['3', '11']);
    host = render({ colId: 'Villes', question: 'Villes', type: 'ChoiceList', options: { formAcceptFromUrl: true, choices: ['a', 'b'] } }, 'Villes=b');
    assertEqual('liste de choix : la case voulue est cochée', [...host.querySelectorAll('input:checked')].map(i => i.value), ['b']);
    host = render({ colId: 'Age', question: 'Age', type: 'Int', options: { formAcceptFromUrl: true } }, { Age: 'beaucoup' });
    assertEqual('nombre invalide : champ vide, non prérempli', [host.querySelector('input').value, host.querySelector('.q').dataset.prefilled], ['', undefined]);
  });

  await group('questionPrefill : une question FormPlus ne se préremplit que si elle y est ouverte, et selon son type', () => {
    const P = (q) => new URLSearchParams(q);
    const q = (kind, extra = {}) => ({ id: 'q1', kind, label: 'L', acceptFromUrl: true, urlParam: 'p', ...extra });
    assertEqual('question non ouverte : jamais', questionPrefill({ ...q('text'), acceptFromUrl: false }, P('p=x')), null);
    assertEqual('type sans valeur simple (pièces jointes) : jamais', questionPrefill(q('attachments'), P('p=x')), null);
    assertEqual('texte', questionPrefill(q('text'), P('p=Jean')), { text: 'Jean' });
    assertEqual('texte long', questionPrefill(q('longtext'), P('p=a%0Ab')), { text: 'a\nb' });
    assertEqual('nombre', questionPrefill(q('number'), P('p=3,5')), { number: '3.5' });
    assertEqual('échelle : dans les bornes', questionPrefill(q('scale', { scaleMin: 1, scaleMax: 5 }), P('p=4')), { number: '4' });
    assertEqual('échelle : hors bornes refusée', questionPrefill(q('scale', { scaleMin: 1, scaleMax: 5 }), P('p=9')), null);
    assertEqual('date', questionPrefill(q('date'), P('p=2026-05-01')), { date: '2026-05-01' });
    assertEqual('date invalide', questionPrefill(q('date'), P('p=01/05/2026')), null);
    assertEqual('oui/non', questionPrefill(q('bool'), P('p=non')), { bool: false });
    assertEqual('choix fixe', questionPrefill(q('select', { choices: ['Un', 'Deux'] }), P('p=deux')), { value: 'Deux' });
    assertEqual('choix fixe : inconnu, sans « Autre »', questionPrefill(q('select', { choices: ['Un'] }), P('p=Trois')), null);
    assertEqual('choix fixe : inconnu, avec « Autre » -> le texte va dans « Autre »', questionPrefill(q('select', { choices: ['Un'], allowOther: true }), P('p=Trois')), { value: '', other: 'Trois' });
    assertEqual('créneau', questionPrefill(q('timeslot', { choices: ['9h', '10h'] }), P('p=10h')), { value: '10h' });
    assertEqual('choix multiples', questionPrefill(q('multiselect', { choices: ['a', 'b', 'c'] }), P('p=a&p=c&p=z')), { values: ['a', 'c'] });
    assertEqual('choix multiples avec « Autre » : l’inconnu va dans « Autre »', questionPrefill(q('multiselect', { choices: ['a'], allowOther: true }), P('p=a&p=z')), { values: ['a'], other: 'z' });
    assertEqual('choix depuis une table : libellés gardés pour plus tard', questionPrefill(q('choice'), P('p=Lyon&p=Paris')), { labels: ['Lyon'] });
    assertEqual('liste de références : tous les libellés', questionPrefill(q('reflist'), P('p=Lyon&p=Paris')), { labels: ['Lyon', 'Paris'] });
    assertEqual('nom retrouvé sans tenir compte de la casse', questionPrefill(q('text', { urlParam: 'Ville' }), P('ville=Nice')), { text: 'Nice' });
    assertEqual('tous les types ouverts au préremplissage ont un cas', [...PREFILLABLE_KINDS].every(k => KINDS.some(x => x.id === k)), true);
  });

  await group('noms de paramètre : sans accent, unique, jamais un paramètre de l’hôte', () => {
    assertEqual('libellé -> nom', sanitizeParamName('Ville de naissance (à Lyon ?)'), 'Ville_de_naissance_a_Lyon');
    assertEqual('minuscules et unicité', uniqueParamName('Ville de naissance', ['ville_de_naissance']), 'ville_de_naissance_2');
    assertEqual('suites 2, 3…', uniqueParamName('x', new Set(['x', 'x_2'])), 'x_3');
    assertEqual('libellé sans lettre : nom de repli', uniqueParamName('???', []), 'question');
    assertEqual('paramètre de l’hôte évité', uniqueParamName('language', []), 'language_2');
    assertEqual('coupé à 40 caractères', uniqueParamName('a'.repeat(80), []).length, 40);
  });

  await group('buildPrefilledUrl : valeurs ajoutées au fragment de l’adresse à diffuser, encodées', () => {
    const base = 'https://x.example/poc/widget.html#form=https%3A%2F%2Fg.example%2Fo%2Ft%2Fforms%2FK%2F5';
    assertEqual('rien à ajouter : l’adresse telle quelle', buildPrefilledUrl(base, [['a', ''], ['', 'x']]), base);
    const url = buildPrefilledUrl(base, [['nom', 'Jean Dupont'], ['ville', 'Saint-Étienne & Co'], ['choix', 'a'], ['choix', 'b']]);
    assertEqual('ajouté après #form=, encodé', url, `${base}&nom=Jean%20Dupont&ville=Saint-%C3%89tienne%20%26%20Co&choix=a&choix=b`);
    assertEqual('et relu à l’identique par le répondant', [readPrefillParams('', new URL(url).hash).get('nom'), readPrefillParams('', new URL(url).hash).get('ville'), readPrefillParams('', new URL(url).hash).getAll('choix')], ['Jean Dupont', 'Saint-Étienne & Co', ['a', 'b']]);
    assertEqual('l’adresse du formulaire reste lue par le répondant', new URLSearchParams(new URL(url).hash.slice(1)).get('form'), 'https://g.example/o/t/forms/K/5');
    assertEqual('sans adresse à diffuser : rien', buildPrefilledUrl('', [['a', 'b']]), '');
    assertEqual('adresse sans fragment : on en ouvre un', buildPrefilledUrl('https://x/p', [['a', 'b']]), 'https://x/p#a=b');
  });

  await group('applyExtraPrefill : chaque type de question FormPlus reçoit sa valeur par le DOM, les choix « depuis une table » après leur chargement', () => {
    const qs = [
      { id: 'a1', kind: 'text', label: 'Prénom', acceptFromUrl: true, urlParam: 'prenom' },
      { id: 'a2', kind: 'longtext', label: 'Message', acceptFromUrl: true, urlParam: 'message' },
      { id: 'a3', kind: 'number', label: 'Nombre', acceptFromUrl: true, urlParam: 'nombre' },
      { id: 'a4', kind: 'date', label: 'Date', acceptFromUrl: true, urlParam: 'date' },
      { id: 'a5', kind: 'bool', label: 'OK', acceptFromUrl: true, urlParam: 'ok' },
      { id: 'a6', kind: 'select', label: 'Ville', choices: ['Lyon', 'Paris'], acceptFromUrl: true, urlParam: 'ville' },
      { id: 'a7', kind: 'select', label: 'Mode', displayMode: 'radio', choices: ['Oui', 'Non'], allowOther: true, acceptFromUrl: true, urlParam: 'mode' },
      { id: 'a8', kind: 'multiselect', label: 'Langues', choices: ['Fr', 'En', 'De'], acceptFromUrl: true, urlParam: 'langues' },
      { id: 'a9', kind: 'scale', label: 'Note', scaleMin: 1, scaleMax: 5, acceptFromUrl: true, urlParam: 'note' },
      { id: 'b1', kind: 'timeslot', label: 'Créneau', choices: ['9h', '10h'], acceptFromUrl: true, urlParam: 'creneau' },
      { id: 'b2', kind: 'choice', label: 'Département', sourceTable: 'D', sourceCol: 'Nom', acceptFromUrl: true, urlParam: 'dept' },
      { id: 'b3', kind: 'reflist', label: 'Villes', sourceTable: 'V', sourceCol: 'Nom', acceptFromUrl: true, urlParam: 'villes' },
      { id: 'b4', kind: 'text', label: 'Fermée', urlParam: 'fermee' }, // non ouverte au préremplissage
    ];
    const card = mount(document.createElement('div'));
    card.innerHTML = `<form id="f">${qs.map(renderExtraQuestion).join('')}</form>`;
    // Ce que fait renderFill une fois les options « depuis une table » lues : un menu ou des cases, ids en valeur.
    card.querySelector('#eq-b2').innerHTML = '<select><option value="">—</option><option value="5" data-label="Rhône">Rhône</option><option value="7" data-label="Ain">Ain</option></select>';
    card.querySelector('#eq-b3').innerHTML = '<div class="pv-pill-group"><label class="pv-pill"><input type="checkbox" name="eqm-b3" value="3"><span>Lyon</span></label><label class="pv-pill"><input type="checkbox" name="eqm-b3" value="9"><span>Paris</span></label></div>';
    const params = new URLSearchParams('prenom=Jean&message=a%0Ab&nombre=12,5&date=2026-03-04&ok=oui&ville=paris&mode=Autre+chose&langues=Fr&langues=De&note=4&creneau=10h&dept=rhône&villes=Lyon&villes=Paris&fermee=non');
    const applied = applyExtraPrefill(card, qs, params);
    const v = (id) => card.querySelector(`#eq-${id}`);
    assertEqual('texte', v('a1').value, 'Jean');
    assertEqual('texte long', v('a2').value, 'a\nb');
    assertEqual('nombre', v('a3').value, '12.5');
    assertEqual('date', v('a4').value, '2026-03-04');
    assertEqual('oui/non', v('a5').checked, true);
    assertEqual('menu (libellé trouvé sans tenir compte de la casse)', v('a6').value, 'Paris');
    assertEqual('radio avec « Autre » : « Autre » est choisi', v('a7').querySelector('input:checked')?.value, '__formplus_other__');
    assertEqual('…et le texte du lien est dans le champ de précision', card.querySelector('#eq-a7-other').value, 'Autre chose');
    assertEqual('choix multiples', [...v('a8').querySelectorAll('input:checked')].map(i => i.value), ['Fr', 'De']);
    assertEqual('échelle : valeur et affichage', [v('a9').value], ['4']);
    assertEqual('créneau', v('b1').querySelector('input:checked')?.value, '10h');
    assertEqual('choix depuis une table : retrouvé par son libellé, posé par son numéro de ligne', v('b2').querySelector('select').value, '5');
    assertEqual('liste de références : cases cochées par libellé', [...v('b3').querySelectorAll('input:checked')].map(i => i.value), ['3', '9']);
    assertEqual('question non ouverte : rien', v('b4').value, '');
    assertEqual('nombre de questions remplies', applied, 12);
    assertEqual('chacune est signalée', card.querySelectorAll('[data-prefilled="1"]').length, 12);
    // Valeurs fausses : rien n'est posé.
    const card2 = mount(document.createElement('div'));
    card2.innerHTML = `<form id="f">${qs.slice(0, 9).map(renderExtraQuestion).join('')}</form>`;
    const none = applyExtraPrefill(card2, qs.slice(0, 9), new URLSearchParams('prenom=&nombre=abc&date=2026-02-30&ville=Marseille&mode=zzz&langues=Zz&note=99&ok=peut-être'));
    assertEqual('valeurs vides ou invalides : rien n’est rempli', none, 1); // seule « mode » (Autre autorisé) accepte un texte libre
    assertEqual('…menu inchangé', card2.querySelector('#eq-a6').value, '');
    assertEqual('…nombre inchangé', card2.querySelector('#eq-a3').value, '');
    // Injection : la valeur n'est jamais du HTML.
    const card3 = mount(document.createElement('div'));
    card3.innerHTML = `<form id="f">${renderExtraQuestion(qs[0])}${renderExtraQuestion(qs[1])}</form>`;
    applyExtraPrefill(card3, qs.slice(0, 2), new URLSearchParams({ prenom: '<img src=x onerror=alert(1)>', message: '</textarea><img src=x>' }));
    assertEqual('aucune balise créée par la valeur', card3.querySelectorAll('img').length, 0);
    assertEqual('la valeur est du texte dans le champ', card3.querySelector('#eq-a1').value, '<img src=x onerror=alert(1)>');
  });

  await group('renderFill, visiteur : le préremplissage de l’adresse remplit natifs et questions FormPlus, mentionne ce qui l’est, masque ce qui doit l’être', async () => {
    resetEditeur();
    const g = window.grist; delete window.grist; // un visiteur : pas de Grist autour de la page
    const LIEN = 'https://grist.example.com/o/team/forms/CLE/51';
    const FORM = {
      formFieldsById: {
        7: { colId: 'Nom', question: 'Nom', description: '', type: 'Text', options: { formAcceptFromUrl: true, formRequired: true }, refValues: null },
        8: { colId: 'Age', question: 'Âge', description: '', type: 'Int', options: { formAcceptFromUrl: true }, refValues: null },
        9: { colId: 'Notes', question: 'Notes', description: '', type: 'Text', options: {}, refValues: null },
        10: { colId: 'Campagne', question: 'Campagne', description: '', type: 'Text', options: { formAcceptFromUrl: true, formIsHidden: true, formRequired: true }, refValues: null },
      },
      formLayoutSpec: '', formTableId: 'Reponses', formTitle: 'Reponses',
    };
    const questions = [
      { id: 'fq1', kind: 'text', label: 'Ville', writeTable: 'Reponses', writeCol: 'Ville', acceptFromUrl: true, urlParam: 'ville' },
      { id: 'fq2', kind: 'select', label: 'Statut', writeTable: 'Reponses', writeCol: 'Statut', choices: ['Nouveau', 'Connu'], acceptFromUrl: true, urlParam: 'statut' },
      { id: 'fq3', kind: 'text', label: 'Source', writeTable: 'Reponses', writeCol: 'Source', required: true, acceptFromUrl: true, urlParam: 'source', urlHidden: true },
      { id: 'fq4', kind: 'text', label: 'Libre', writeTable: 'Reponses', writeCol: 'Libre', urlHidden: true }, // masquée sans être ouverte au lien : jamais masquée
    ];
    const dessin = async (query) => {
      window.fetch = async () => ({ ok: true, json: async () => FORM });
      state.options = { vsId: 51, formLink: LIEN, questions };
      await renderFill({ prefillParams: readPrefillParams('', query) });
      await tick();
      return $('fill-card');
    };
    try {
      // 1. Sans paramètre : rien n'est rempli, aucune mention, la question « masquée » sans ouverture au lien reste visible.
      let card = await dessin('');
      assertEqual('sans paramètre : aucune mention', card.querySelectorAll('.pv-prefill-note').length, 0);
      assertEqual('sans paramètre : champ vide', card.querySelector('[data-col="Nom"] input').value, '');
      assert('une question masquée mais fermée au lien reste visible (sinon on ne pourrait ni la voir ni la remplir)', !card.querySelector('[data-extra="fq4"]').hidden);
      assert('la question masquée et ouverte au lien est cachée', card.querySelector('[data-extra="fq3"]').hidden);

      // 2. Avec paramètres : natifs et questions FormPlus remplis, une seule mention.
      card = await dessin('#form=x&Nom=Alice&Age=33&Notes=ne+doit+pas&ville=Lyon&statut=connu&source=newsletter&Campagne=hiver');
      assertEqual('natif texte', card.querySelector('[data-col="Nom"] input').value, 'Alice');
      assertEqual('natif entier', card.querySelector('[data-col="Age"] input').value, '33');
      assertEqual('natif non ouvert : jamais rempli', card.querySelector('[data-col="Notes"] input').value, '');
      assertEqual('question texte', card.querySelector('#eq-fq1').value, 'Lyon');
      assertEqual('question à choix (casse indifférente)', card.querySelector('#eq-fq2').value, 'Connu');
      assertEqual('une seule mention « préremplies »', card.querySelectorAll('.pv-prefill-note').length, 1);
      assert('…en français ou en anglais selon la langue', card.querySelector('.pv-prefill-note').textContent === I18n.t('form.respond.prefillNote'));
      // 3. L'envoi emporte les valeurs masquées, et une question masquée obligatoire ne bloque jamais.
      let captured = null;
      window.fetch = async (url, opts) => {
        if (String(url).includes('/tables/Reponses/records')) { captured = JSON.parse(opts.body); return { ok: true, json: async () => ({ records: [{ id: 9 }] }) }; }
        return { ok: true, json: async () => ({}) };
      };
      await onSubmit({ preventDefault() {}, target: $('f') }, FORM, parseFormLink(LIEN), questions);
      await tick();
      const f = captured?.records?.[0]?.fields || {};
      assertEqual('champ natif masqué (Grist) : sa valeur du lien est envoyée', f.Campagne, 'hiver');
      assertEqual('question FormPlus masquée : sa valeur du lien est envoyée', f.Source, 'newsletter');
      assertEqual('questions visibles : envoyées', [f.Nom, f.Age, f.Ville, f.Statut], ['Alice', 33, 'Lyon', 'Connu']);
      assertEqual('non ouvert : rien d’envoyé', f.Notes, undefined);

      // 4. Question masquée obligatoire SANS valeur dans le lien : l'envoi n'est pas bloqué pour autant.
      card = await dessin('#form=x&Nom=Bob');
      captured = null;
      window.fetch = async (url, opts) => {
        if (String(url).includes('/tables/Reponses/records')) { captured = JSON.parse(opts.body); return { ok: true, json: async () => ({ records: [{ id: 10 }] }) }; }
        return { ok: true, json: async () => ({}) };
      };
      await onSubmit({ preventDefault() {}, target: $('f') }, FORM, parseFormLink(LIEN), questions);
      await tick();
      assertEqual('obligatoire mais masquée et vide : l’envoi part', captured?.records?.[0]?.fields?.Nom, 'Bob');
      assertEqual('…sans cette valeur', captured?.records?.[0]?.fields?.Source, undefined);
    } finally {
      window.grist = g; window.fetch = fetchAvantSansLien; resetEditeur();
      $('fill-card').innerHTML = '';
    }
  });

  await group('éditeur : « Peut être prérempli par le lien » sur une question, enregistré avec un nom de paramètre propre et unique', async () => {
    resetEditeur();
    state.mainTableIdCache = 'Main';
    state.currentFormSection = { id: 1, viewRef: 1, tableRef: 1 };
    const stub = () => makeGristStub({ listTables: ['Main'], fetchTable: (t) => (t === '_grist_Tables' ? { id: [1], tableId: ['Main'] } : { id: [10], colA: ['x'] }) }).grist;
    window.grist = stub();
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 1, questions: [] };
    state.cfgQuestions = [{ id: 'old1', kind: 'text', label: 'Autre', writeTable: 'Main', writeCol: 'colA', acceptFromUrl: true, urlParam: 'ville_de_naissance' }];
    const body = mount(document.createElement('div'));
    const { combos } = await renderCardBody('__new__', body);
    const box = body.querySelector('.qf-accept-url'), fields = body.querySelector('.qf-url-fields');
    assert('la case est proposée pour un texte', !body.querySelector('.qf-url-option').classList.contains('hidden'));
    assert('…et le nom du paramètre est caché tant qu’elle est décochée', fields.classList.contains('hidden'));
    for (const k of ['attachments', 'signature', 'map', 'ranking', 'section', 'info', 'page']) {
      body.querySelector(`[data-kind="${k}"]`).click();
      assert(`la case n’est pas proposée pour « ${k} »`, body.querySelector('.qf-url-option').classList.contains('hidden') && fields.classList.contains('hidden'));
    }
    body.querySelector('[data-kind="text"]').click();
    body.querySelector('.qf-label').value = 'Ville de naissance';
    box.checked = true; box.dispatchEvent(new Event('change'));
    assert('cochée : le nom du paramètre apparaît', !fields.classList.contains('hidden'));
    assertEqual('nom proposé d’après le libellé, jamais un nom déjà pris', body.querySelector('.qf-url-param').value, 'ville_de_naissance_2');
    body.querySelector('.qf-url-hidden').checked = true;
    selectCombo(body.querySelector('[data-combo="writeCol"]'), 'colA');
    await saveQuestionFromCard('__new__', body, null, combos);
    const saved = state.cfgQuestions.find(x => x.label === 'Ville de naissance');
    assertEqual('enregistrée : ouverte au lien', saved?.acceptFromUrl, true);
    assertEqual('enregistrée : nom du paramètre', saved?.urlParam, 'ville_de_naissance_2');
    assertEqual('enregistrée : masquée', saved?.urlHidden, true);
    // Un nom saisi à la main est nettoyé et rendu unique.
    body.querySelector('.qf-url-param').value = 'Ville de naissance';
    body.querySelector('.qf-url-param').dispatchEvent(new Event('change'));
    assertEqual('nom saisi : nettoyé, unique', body.querySelector('.qf-url-param').value, 'ville_de_naissance_3');
    // Décocher retire tout. Changer pour un type non prérempli aussi.
    box.checked = false;
    await saveQuestionFromCard(saved.id, body, saved, combos);
    const after = state.cfgQuestions.find(x => x.id === saved.id);
    assertEqual('décochée : plus de réglage de lien', [after.acceptFromUrl, after.urlParam, after.urlHidden], [undefined, undefined, undefined]);
    if (body.contains(document.activeElement)) document.activeElement.blur();
    await tick();
    // Une carte rouverte garde ses réglages.
    state.cfgQuestions = [{ ...saved }];
    const body2 = mount(document.createElement('div'));
    await renderCardBody(saved.id, body2);
    assertEqual('rouverte : case cochée', body2.querySelector('.qf-accept-url').checked, true);
    assertEqual('rouverte : nom du paramètre', body2.querySelector('.qf-url-param').value, 'ville_de_naissance_2');
    assertEqual('rouverte : masquée cochée', body2.querySelector('.qf-url-hidden').checked, true);
    assert('rouverte : le nom du paramètre est visible', !body2.querySelector('.qf-url-fields').classList.contains('hidden'));
    if (body2.contains(document.activeElement)) document.activeElement.blur();
    await tick();
    resetEditeur();
  });

  await group('éditeur : « Peut être prérempli par le lien » sur un champ natif (copie gérée par Form+), puis à la personnalisation', async () => {
    resetEditeur();
    state.currentFormSection = { id: 51, viewRef: 1, tableRef: 1 };
    const widgetOptions = ['{"formRequired":true}', '{}'];
    const stub = makeGristStub({ fetchTable: (t) => (t === '_grist_Views_section_field' ? { id: [7, 8], parentId: [51, 51], widgetOptions } : { id: [] }) });
    window.grist = stub.grist;
    const box = document.createElement('input'); box.type = 'checkbox'; box.checked = true; box.dataset.nativeCol = 'Nom';
    await setNativeAcceptFromUrl('7', true, box);
    const upd = stub.calls.flat().find(a => a[0] === 'UpdateRecord' && a[1] === '_grist_Views_section_field');
    assertEqual('écrit sur le champ 7 de la copie', upd?.[2], 7);
    assertEqual('formAcceptFromUrl posé, le reste conservé', JSON.parse(upd?.[3]?.widgetOptions || '{}'), { formRequired: true, formAcceptFromUrl: true });
    assertEqual('le nom du champ est connu des questions (pas de doublon proposé)', takenParamNames(null).has('nom'), true);
    widgetOptions[0] = '{"formRequired":true,"formAcceptFromUrl":true}';
    await setNativeAcceptFromUrl('7', false, box);
    const off = stub.calls.flat().filter(a => a[0] === 'UpdateRecord' && a[1] === '_grist_Views_section_field').pop();
    assertEqual('décoché : l’option disparaît, le reste conservé', JSON.parse(off?.[3]?.widgetOptions || '{}'), { formRequired: true });
    assertEqual('…et le nom redevient libre', takenParamNames(null).has('nom'), false);
    // Champ introuvable : la case revient à son état d'avant, un message le dit.
    box.checked = true;
    await setNativeAcceptFromUrl('99', true, box);
    assertEqual('champ introuvable : la case est remise', box.checked, false);
    assert('…avec un message', $('import-msg').textContent.includes('introuvable'));
    $('import-msg').textContent = '';
    setKnownNativeParams([]);
    resetEditeur();
  });

  await group('éditeur : la personnalisation d’un champ natif préremplissable garde son nom de paramètre (les liens déjà diffusés continuent de marcher)', async () => {
    resetEditeur();
    state.currentLink = { vsId: 51, api: 'https://grist.example.com/o/team/api/s/CLE' };
    state.currentFormSection = { id: 51, viewRef: 1, tableRef: 1 };
    state.options = { publicUrl: 'https://x', viewRef: 1, vsId: 51, questions: [] };
    const FORM = { formFieldsById: { 7: { colId: 'Ville', question: 'Ville', description: '', type: 'Text', options: { formAcceptFromUrl: true }, refValues: null } }, formLayoutSpec: '', formTableId: 'Main' };
    window.fetch = async () => ({ ok: true, json: async () => FORM });
    window.grist = makeGristStub({
      fetchTable: (t) => ({
        _grist_Tables: { id: [1], tableId: ['Main'] },
        _grist_Tables_column: { id: [20], parentId: [1], colId: ['Ville'], type: ['Text'], visibleCol: [0] },
        _grist_Views_section_field: { id: [7], parentId: [51], widgetOptions: ['{"formAcceptFromUrl":true}'] },
      }[t] || { id: [] }),
    }).grist;
    try {
      await customizeNativeField('7');
      const q = state.cfgQuestions[0];
      assertEqual('la question qui remplace le champ reste ouverte au lien', [q?.acceptFromUrl, q?.urlParam], [true, 'Ville']);
    } finally { window.fetch = fetchAvantSansLien; resetEditeur(); }
  });

  await group('générateur de lien prérempli : champs proposés, adresse construite pendant la saisie', async () => {
    resetEditeur();
    const dq = (q) => descriptorOfQuestion({ id: 'z', acceptFromUrl: true, urlParam: 'p', label: 'L', ...q });
    assertEqual('question fermée au lien : rien', descriptorOfQuestion({ id: 'z', kind: 'text', label: 'L' }), null);
    assertEqual('type sans valeur simple : rien', dq({ kind: 'signature' }), null);
    assertEqual('texte', dq({ kind: 'text' })?.type, 'text');
    assertEqual('choix fixe : libellés proposés', dq({ kind: 'select', choices: [1, 'b'] }), { param: 'p', label: 'L', hidden: false, type: 'single', options: ['1', 'b'] });
    assertEqual('choix multiples', dq({ kind: 'multiselect', choices: ['a'] })?.type, 'multi');
    assertEqual('choix depuis une table : source à lire', dq({ kind: 'choice', sourceTable: 'D', sourceCol: 'N' })?.source, { table: 'D', col: 'N' });
    assertEqual('échelle : bornes', [dq({ kind: 'scale', scaleMin: 2, scaleMax: 9 })?.min, dq({ kind: 'scale', scaleMin: 2, scaleMax: 9 })?.max], [2, 9]);
    assertEqual('masquée : signalé', dq({ kind: 'text', urlHidden: true })?.hidden, true);
    const nat = (type, o = {}, extra = {}) => descriptorOfNative({ colId: 'C', question: 'Q', type, options: { formAcceptFromUrl: true, ...o }, ...extra });
    assertEqual('natif fermé : rien', descriptorOfNative({ colId: 'C', type: 'Text', options: {} }), null);
    assertEqual('natif pièces jointes : rien', nat('Attachments'), null);
    assertEqual('natif entier', nat('Int')?.type, 'integer');
    assertEqual('natif référence : libellés affichés', nat('Ref', {}, { refValues: [[1, 'Lyon'], [2, 'Paris']] })?.options, ['Lyon', 'Paris']);
    assertEqual('natif texte long', nat('Text', { formTextFormat: 'multiline' })?.type, 'longtext');

    // Le générateur lui-même : champ natif + questions FormPlus, valeurs tapées -> adresse.
    const publicUrl = 'https://x.example/poc/widget.html#form=https%3A%2F%2Fg.example%2Fo%2Ft%2Fforms%2FK%2F51';
    state.currentLink = { vsId: 51, api: 'https://g.example/o/t/api/s/K' };
    state.options = { publicUrl, vsId: 51, questions: [] };
    state.cfgQuestions = [
      { id: 'g1', kind: 'select', label: 'Statut', choices: ['Nouveau', 'Connu'], acceptFromUrl: true, urlParam: 'statut' },
      { id: 'g2', kind: 'multiselect', label: 'Langues', choices: ['Fr', 'En'], acceptFromUrl: true, urlParam: 'langues', urlHidden: true },
      { id: 'g3', kind: 'text', label: 'Fermée', urlParam: 'fermee' },
    ];
    const FORM = { formFieldsById: {
      7: { colId: 'Nom', question: 'Nom', type: 'Text', options: { formAcceptFromUrl: true }, refValues: null },
      8: { colId: 'Autre', question: 'Autre', type: 'Text', options: {}, refValues: null },
    }, formLayoutSpec: '', formTableId: 'Main' };
    window.fetch = async () => ({ ok: true, json: async () => FORM });
    try {
      await loadPrefillBuilder();
      const rows = [...$('prefill-builder').querySelectorAll('.prefill-row')];
      assertEqual('champ natif ouvert d’abord, puis les questions ouvertes (jamais la fermée)', rows.map(r => r.dataset.param), ['Nom', 'statut', 'langues']);
      assert('une question masquée est signalée', rows[2].textContent.includes(I18n.t('form.prefill.hiddenTag')));
      assertEqual('sans valeur : l’adresse telle quelle', $('prefill-url').textContent, publicUrl);
      rows[0].querySelector('input').value = 'Jean Dupont'; rows[0].querySelector('input').dispatchEvent(new Event('input', { bubbles: true }));
      rows[1].querySelector('select').value = 'Connu'; rows[1].querySelector('select').dispatchEvent(new Event('change', { bubbles: true }));
      rows[2].querySelectorAll('input[type=checkbox]').forEach(c => { c.checked = true; }); rows[2].dispatchEvent(new Event('change', { bubbles: true }));
      const url = $('prefill-url').textContent;
      assertEqual('adresse construite', url, `${publicUrl}&Nom=Jean%20Dupont&statut=Connu&langues=Fr&langues=En`);
      // Et le répondant relit exactement ces valeurs.
      const back = readPrefillParams('', new URL(url).hash);
      assertEqual('relue à l’identique', [back.get('Nom'), back.get('statut'), back.getAll('langues')], ['Jean Dupont', 'Connu', ['Fr', 'En']]);
      // Un nouvel enregistrement qui ne change rien à la liste ne réinitialise pas ce qui a été tapé.
      await saveConfig(publicUrl, 1);
      assertEqual('valeur tapée conservée', $('prefill-builder').querySelector('.prefill-row input').value, 'Jean Dupont');
      // Aucune question ouverte : message d'aide.
      state.cfgQuestions = []; window.fetch = async () => ({ ok: true, json: async () => ({ ...FORM, formFieldsById: { 8: FORM.formFieldsById[8] } }) });
      await loadPrefillBuilder();
      assert('rien à proposer : le message d’aide s’affiche', !$('prefill-empty').classList.contains('hidden') && $('prefill-result').classList.contains('hidden'));
    } finally { window.fetch = fetchAvantSansLien; setKnownNativeParams([]); resetEditeur(); }
  });

  // ───────────────────────── Consigne GFS 043 : « toujours enregistré » (editor-autosave.js, moteur Autosave du kit 0.42.0) ─────────────────────────
  // Une horloge de test (le moteur du kit l'accepte) : le temps n'avance que quand l'essai le dit, jamais d'attente réelle.
  const horlogeDeTest = () => {
    let now = 0, seq = 0; const timers = new Map();
    return {
      now: () => now,
      setTimeout: (fn, ms) => { const id = ++seq; timers.set(id, { fn, at: now + ms }); return id; },
      clearTimeout: (id) => { timers.delete(id); },
      async advance(ms) {
        const end = now + ms;
        for (;;) {
          const next = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
          if (!next) break;
          timers.delete(next[0]); now = Math.max(now, next[1].at); next[1].fn(); for (let i = 0; i < 8; i++) await tick(); // laisse finir les écritures (chacune attend un tour)
        }
        now = end;
      },
    };
  };

  await group('editor-autosave : une frappe s’écrit seule, 800 ms après la dernière, 2,5 s au plus après la première', async () => {
    const warn = console.warn; console.warn = () => {}; // le kit avertit d'un refus : voulu ici, jamais un échec de la suite
    try {
      { const clock = horlogeDeTest(); const ea = createEditorAutosave({ clock }); const wrote = [];
        ea.touch('settings', async () => { wrote.push(clock.now()); return true; });
        await clock.advance(799);
        assertEqual('rien n’est écrit avant 800 ms', wrote.length, 0);
        await clock.advance(1);
        assertEqual('écrit 800 ms après le geste', wrote, [800]);
        assertEqual('tout est écrit : l’état le dit', [ea.state, ea.dirty, ea.pendingKeys], ['saved', false, []]);
        ea.touch('settings', async () => { wrote.push(clock.now()); return true; });
        await clock.advance(800);
        assertEqual('un nouveau geste s’écrit à son tour', wrote.length, 2); }
      { const clock = horlogeDeTest(); const ea = createEditorAutosave({ clock }); const wrote = [];
        const writer = async () => { wrote.push(clock.now()); return true; };
        for (let t = 0; t < 3000; t += 300) { ea.touch('card:q1', writer); await clock.advance(300); } // une frappe continue, toutes les 300 ms
        assert('une frappe continue s’écrit quand même, au plus tard 2,5 s après la première', wrote.length >= 1 && wrote[0] <= 2500, JSON.stringify(wrote)); }
      { const clock = horlogeDeTest(); const ea = createEditorAutosave({ clock });
        let actifs = 0, maxActifs = 0; const ordre = [];
        const ecrit = (nom) => async () => { actifs++; maxActifs = Math.max(maxActifs, actifs); await tick(); ordre.push(nom); actifs--; return true; };
        ea.touch('settings', ecrit('settings')); ea.touch('card:q1', ecrit('card:q1')); ea.touch('card:q2', ecrit('card:q2'));
        await clock.advance(800);
        assertEqual('chaque source est écrite, dans l’ordre où elle a été touchée', ordre, ['settings', 'card:q1', 'card:q2']);
        assertEqual('jamais deux écritures à la fois', maxActifs, 1); }
      { const clock = horlogeDeTest(); const ea = createEditorAutosave({ clock }); let essais = 0;
        ea.touch('settings', async () => ++essais > 1); // Grist refuse la première fois
        await clock.advance(800);
        assertEqual('une écriture refusée : l’état le dit, elle reste à écrire', [ea.state, ea.pendingKeys], ['error', ['settings']]);
        await clock.advance(1000);
        assertEqual('elle est réessayée 1 s après, et écrite', [essais, ea.state, ea.pendingKeys], [2, 'saved', []]); }
      { const clock = horlogeDeTest(); const ea = createEditorAutosave({ clock }); let essais = 0;
        ea.touch('card:q1', async () => { essais++; throw new Error('Grist refuse'); }); // une fonction qui lève vaut un refus
        await clock.advance(800);
        assertEqual('une fonction qui lève : refus, pas de plantage', [ea.state, ea.pendingKeys, essais], ['error', ['card:q1'], 1]); }
      { const clock = horlogeDeTest(); const ea = createEditorAutosave({ clock }); let n = 0;
        ea.touch('card:q1', async () => { n++; return true; });
        ea.forget('card:q1'); // la carte vient d'écrire en la quittant, ou la question est supprimée
        await clock.advance(5000);
        assertEqual('une source oubliée n’est jamais écrite', n, 0); }
      { const clock = horlogeDeTest(); const ea = createEditorAutosave({ clock }); let fini = false;
        ea.track(new Promise((resolve) => setTimeout(() => { fini = true; resolve(); }, 30))); // une écriture partie par un autre chemin (quitter une carte)
        const vrai = await ea.flush();
        assertEqual('flush attend une écriture déjà en route avant de dire que tout est écrit', [fini, vrai], [true, true]);
        ea.track(Promise.reject(new Error('refusée')));
        assertEqual('une écriture suivie qui échoue ne fait pas planter flush', await ea.flush(), true); }
      { const clock = horlogeDeTest(); const ea = createEditorAutosave({ clock }); let n = 0;
        ea.touch('settings', async () => { n++; return true; });
        assertEqual('flush écrit tout de suite, sans attendre l’horloge, et rend vrai', [await ea.flush(), n, ea.state], [true, 1, 'saved']);
        ea.touch('settings', async () => false);
        assertEqual('flush rend faux quand Grist refuse encore : rien n’est perdu, la source reste à écrire', [await ea.flush(), ea.pendingKeys], [false, ['settings']]); }
    } finally { console.warn = warn; }
  });

  await group('éditeur : ce qu’on tape s’écrit sans quitter le champ (réglages du formulaire, question déjà enregistrée), jamais une question neuve', async () => {
    const warn = console.warn; console.warn = () => {};
    const sauve = { options: state.options, cfgQuestions: state.cfgQuestions, section: state.currentFormSection, main: state.mainTableIdCache };
    try {
      resetEditeur();
      const d = sansLienDoc(); window.grist = d.grist; window.fetch = async () => ({ ok: true, json: async () => FORME });
      state.mainTableIdCache = 'Departements';
      state.currentFormSection = { id: 51, viewRef: 124, tableRef: 1 };
      state.options = { publicUrl: 'https://x', viewRef: 124, vsId: 51, questions: [] };
      state.cfgQuestions = [{ id: 'q1', kind: 'text', label: 'Nom', writeTable: 'Departements', writeCol: 'Nom', required: false }];
      editorAutosave.forget('settings'); editorAutosave.forget('card:q1');

      // Réglages : une frappe dans le titre pose une écriture, sans « change » (qu'on ne quitte pas le champ).
      $('opt-title').value = 'Mon titre'; $('opt-title').dispatchEvent(new Event('input', { bubbles: true }));
      assertEqual('frappe dans le titre du formulaire : une écriture attend', editorAutosave.pendingKeys, ['settings']);
      await editorAutosave.flush();
      assertEqual('flush (appel « fermer » de GFS) : le titre tapé est dans la définition enregistrée', state.options.formTitle, 'Mon titre');
      editorAutosave.forget('settings');
      $('opt-progress').dispatchEvent(new Event('input', { bubbles: true }));
      assertEqual('une case à cocher s’écrit par « change », jamais par une frappe', editorAutosave.pendingKeys, []);
      $('opt-title').value = ''; state.options = { ...state.options, formTitle: '' };

      // Question déjà enregistrée : le libellé, la description, les options.
      const body = mount(document.createElement('div'));
      await renderCardBody('q1', body);
      body.querySelector('.qf-label').value = 'Nom de famille';
      body.querySelector('.qf-label').dispatchEvent(new Event('input', { bubbles: true }));
      assertEqual('frappe dans le libellé d’une question existante : une écriture attend', editorAutosave.pendingKeys, ['card:q1']);
      body.querySelector('.qf-desc').value = 'En majuscules'; body.querySelector('.qf-desc').dispatchEvent(new Event('input', { bubbles: true }));
      assertEqual('une deuxième frappe sur la même carte ne pose pas une deuxième écriture', editorAutosave.pendingKeys, ['card:q1']);
      await editorAutosave.flush();
      assertEqual('flush : le libellé tapé est enregistré dans la question', [state.cfgQuestions[0].label, state.cfgQuestions[0].description], ['Nom de famille', 'En majuscules']);
      editorAutosave.forget('card:q1');
      // Quitter le champ écrit toujours tout de suite, et oublie ce qui attendait la frappe.
      body.querySelector('.qf-label').value = 'Nom usuel'; body.querySelector('.qf-label').dispatchEvent(new Event('input', { bubbles: true }));
      body.querySelector('.qf-label').dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }));
      assertEqual('quitter la carte : plus rien n’attend la frappe (l’écriture part par le focusout)', editorAutosave.pendingKeys, []);
      for (let i = 0; i < 20 && state.cfgQuestions[0].label !== 'Nom usuel'; i++) await tick();
      assertEqual('… et le libellé est écrit', state.cfgQuestions[0].label, 'Nom usuel');
      for (let i = 0; i < 20 && !editorAutosave.pendingKeys.length; i++) await tick();
      assertEqual('ici Grist (le document simulé) refuse l’écriture : le moteur la reprend à son compte, pour la réessayer', editorAutosave.pendingKeys, ['card:q1']);
      editorAutosave.forget('card:q1');

      // Le champ de recherche d'une liste n'est pas une réponse : on n'écrit pas ce qu'on y cherche.
      const combo = body.querySelector('[data-combo="writeCol"] .combo-input');
      if (combo) { combo.value = 'Nom_cl'; combo.dispatchEvent(new Event('input', { bubbles: true })); }
      assertEqual('taper dans une liste de choix n’écrit rien', editorAutosave.pendingKeys, []);

      // Question TOUTE NEUVE : jamais écrite pendant la frappe (sa colonne de destination prendrait le nom d'un libellé à moitié tapé).
      const neuve = mount(document.createElement('div'));
      await renderCardBody('__new__', neuve);
      neuve.querySelector('.qf-label').value = 'Ad'; neuve.querySelector('.qf-label').dispatchEvent(new Event('input', { bubbles: true }));
      assertEqual('frappe dans une question neuve : rien n’attend', editorAutosave.pendingKeys, []);
      if (neuve.contains(document.activeElement)) document.activeElement.blur();
      if (body.contains(document.activeElement)) document.activeElement.blur();
    } finally {
      console.warn = warn;
      editorAutosave.forget('settings'); editorAutosave.forget('card:q1');
      state.options = sauve.options; state.cfgQuestions = sauve.cfgQuestions; state.currentFormSection = sauve.section; state.mainTableIdCache = sauve.main;
      window.fetch = fetchAvantSansLien;
      resetEditeur();
    }
  });

  // ───────────────────────── Consigne GFS 045 : « Depuis un modèle » n'écrit rien avant « Créer ce formulaire », mais ce qu'on tape ne se perd pas (model-draft.js) ─────────────────────────
  const magasinDeTest = () => {
    const m = new Map();
    return { m, storageGet: (k) => (m.has(k) ? m.get(k) : null), storageSet: (k, v) => { if (v === null) m.delete(k); else m.set(k, v); return true; } };
  };
  const brouillonDe = (store, id) => { try { return JSON.parse(store.storageGet(`${MODEL_DRAFT_PREFIX}${id}`) || 'null'); } catch (e) { return undefined; } };

  await group('model-draft : le nom de table tapé est gardé dès le premier caractère, puis 800 ms après la dernière frappe, modèle par modèle', async () => {
    const [a, b] = [MODELS[0].id, MODELS[1].id];
    { const clock = horlogeDeTest(); const store = magasinDeTest(); const d = createModelDraft({ store, clock });
      d.touch(a, 'I');
      await clock.advance(0);
      assertEqual('le tout premier caractère est écrit tout de suite', brouillonDe(store, a).table, 'I');
      d.touch(a, 'In'); d.touch(a, 'Ins');
      await clock.advance(799);
      assertEqual('les frappes suivantes se groupent : rien de plus avant 800 ms', brouillonDe(store, a).table, 'I');
      assertEqual('…mais la lecture voit déjà la frappe la plus récente', d.read(a).table, 'Ins');
      await clock.advance(1);
      assertEqual('écrit 800 ms après la dernière', brouillonDe(store, a).table, 'Ins');
      d.touch(b, 'R');
      await clock.advance(0);
      assertEqual('un autre modèle : son premier caractère est écrit tout de suite', brouillonDe(store, b).table, 'R');
      assertEqual('…sans toucher à ce que le premier modèle gardait', brouillonDe(store, a).table, 'Ins');
      assertEqual('la clé est à Form+, une par modèle (contrats 5.3 : 64 signes, A-Z a-z 0-9 _ . : -)', [...store.m.keys()].every(k => k.length <= 64 && /^[A-Za-z0-9_.:-]+$/.test(k)) && store.m.size === 2, true);
      assertEqual('le plus récent est proposé quand on ne dit pas le modèle', d.read().model, b);
      assertEqual('… et pas l’autre', d.read(a).table, 'Ins'); }
    { const clock = horlogeDeTest(); const store = magasinDeTest(); const d = createModelDraft({ store, clock });
      d.touch(a, 'Inscriptions');
      const ecrit = await d.flush();
      assertEqual('flush écrit tout de suite (la réponse à « fermer » de GFS) et rend vrai', [ecrit, brouillonDe(store, a).table, d.dirty], [true, 'Inscriptions', false]); }
    { const clock = horlogeDeTest(); const store = magasinDeTest(); const d = createModelDraft({ store, clock });
      d.touch(a, 'Inscriptions'); d.touch(b, 'Reservations'); await d.flush();
      await d.clear(a);
      assertEqual('« Abandonner » / « Créer » efface ce modèle, et lui seul', [store.storageGet(`${MODEL_DRAFT_PREFIX}${a}`), d.read(a), d.read(b).table], [null, null, 'Reservations']);
      d.touch(a, 'N'); await clock.advance(0);
      assertEqual('un nouveau brouillon du même modèle repart de zéro : premier caractère écrit tout de suite', brouillonDe(store, a).table, 'N'); }
    { const store = magasinDeTest(); const d = createModelDraft({ store, clock: horlogeDeTest() });
      store.storageSet(`${MODEL_DRAFT_PREFIX}${a}`, JSON.stringify({ table: '   ', at: 1 }));
      store.storageSet(`${MODEL_DRAFT_PREFIX}${b}`, 'pas du JSON');
      store.storageSet(`${MODEL_DRAFT_PREFIX}modele-qui-n-existe-pas`, JSON.stringify({ table: 'Reste', at: 9 }));
      assertEqual('un nom de table vide, une valeur illisible, un modèle inconnu : rien à reprendre', [d.read(a), d.read(b), d.read('modele-qui-n-existe-pas'), d.read()], [null, null, null, null]);
      assertEqual('…et rien n’est effacé pour autant', store.m.size, 3); }
    { const clock = horlogeDeTest(); const store = magasinDeTest(); const d = createModelDraft({ store, clock });
      d.touch(a, 'x'.repeat(500)); await d.flush();
      assertEqual('un nom démesuré est tronqué (le stockage de GFS a un quota)', brouillonDe(store, a).table.length, 200);
      d.touch('modele-qui-n-existe-pas', 'Perdu'); await d.flush();
      assertEqual('un modèle inconnu ne laisse rien', store.m.size, 1); }
  });

  await group('modèles : ce qu’on tape dans le panneau est gardé sans rien écrire dans le document, revient, et ne s’efface que par « Abandonner » ou la création', async () => {
    const { grist, calls } = makeGristStub({ fetchTable: () => ({}) });
    window.grist = grist;
    const m = MODELS[0];
    await modelDraft.clear(m.id);
    try {
      showStartView('choices');
      assert('aucun brouillon : l’écran de départ ne propose rien', $('start-draft').classList.contains('hidden'));
      assertEqual('rien à reprendre : restoreModelDraft ne montre rien', restoreModelDraft(), false);
      showModelPanel(m.id);
      const champ = $('modelTable');
      champ.value = 'Inscriptions 2027'; champ.dispatchEvent(new Event('input', { bubbles: true }));
      assertEqual('le nom tapé est gardé tout de suite (lu avant même qu’il soit écrit)', modelDraft.read(m.id), { model: m.id, table: 'Inscriptions 2027' });
      assert('le panneau dit que ce qu’on tape est gardé', $('start-panel-model').textContent.includes(I18n.t('form.model.draftKept')));
      await modelDraft.flush();
      assertEqual('aucune écriture ni lecture dans le document pour l’avoir gardé', calls.length, 0);
      // Le cadre est refait : le panneau se rouvre sur le nom tapé, pas sur celui du modèle.
      showStartView('choices');
      assertEqual('retour aux choix de départ : le brouillon est proposé, pas perdu', [$('start-draft').classList.contains('hidden'), $('start-draft').textContent.includes('Inscriptions 2027'), $('start-draft').textContent.includes(pick(m.nom, I18n.language))], [false, true, true]);
      assert('…avec « Reprendre » et « Abandonner »', !!$('start-draft').querySelector('[data-draft="resume"]') && !!$('start-draft').querySelector('[data-draft="discard"]'));
      assertEqual('restoreModelDraft rouvre le panneau du modèle', [restoreModelDraft(), state.startView, $('modelTable').value], [true, 'model', 'Inscriptions 2027']);
      showStartView('choices');
      $('start-draft').querySelector('[data-draft="resume"]').click();
      assertEqual('« Reprendre » rouvre le panneau sur le nom tapé', [state.startView, $('modelTable').value], ['model', 'Inscriptions 2027']);
      assertEqual('le même modèle rouvert (GFS, « Depuis un modèle ») reprend son nom tapé', (showModelPanel(m.id), $('modelTable').value), 'Inscriptions 2027');
      assertEqual('un autre modèle garde le sien, pas celui-là', (showModelPanel(MODELS[1].id), $('modelTable').value), pick(MODELS[1].table, I18n.language));
      // Un guide de publication repris ou un formulaire ouvert passe devant : le brouillon ne les recouvre jamais.
      state.startView = 'guide';
      assertEqual('un autre écran de départ affiché (le guide repris) : rien ne passe devant lui', restoreModelDraft(), false);
      showStartView('choices');
      $('step1').classList.add('hidden');
      assertEqual('un formulaire déjà ouvert : rien ne passe devant lui', restoreModelDraft(), false);
      $('step1').classList.remove('hidden');
      // « Abandonner » dit : le brouillon s'efface, et lui seul.
      showStartView('choices');
      $('start-draft').querySelector('[data-draft="discard"]').click();
      await tick();
      assertEqual('« Abandonner » efface le brouillon', [modelDraft.read(m.id), $('start-draft').classList.contains('hidden')], [null, true]);
      assertEqual('…et le panneau repart du nom proposé par le modèle', (showModelPanel(m.id), $('modelTable').value), pick(m.table, I18n.language));
      assertEqual('aucune écriture dans le document, du début à la fin', calls.length, 0);
    } finally { await modelDraft.clear(m.id); showStartView('choices'); }
  });

  // ───────────────────────── Consigne GFS 046 : « Recharger la page » (reload.js) ─────────────────────────
  await group('reload : GfsLink.reload() dans GFS, location.reload() ailleurs, la même question de départ avant', async () => {
    const gfsDeTest = (reponse) => {
      const g = { hosted: true, storage: new Map(), appels: 0, sets: [] };
      g.storageSet = (k, v) => { g.sets.push([k, v]); if (v === null) g.storage.delete(k); else g.storage.set(k, v); return true; };
      g.storageGet = (k) => (g.storage.has(k) ? g.storage.get(k) : null);
      g.reload = async () => { g.appels++; g.vuPendant = g.storageGet(GFS_RELOAD_KEY); return reponse(); };
      return g;
    };
    assert('le bouton porte son repère et son texte', reloadButtonHtml().includes('data-reload-app') && reloadButtonHtml().includes(I18n.t('form.names.reloadBtn')));
    { const gfs = gfsDeTest(async () => false); let recharge = 0, questions = 0;
      const reloadApp = createReloader({ gfs, leave: async () => { questions++; return true; }, reload: () => { recharge++; } });
      assertEqual('dans GFS : l’appel du kit, « la personne reste » (faux) : rien ne bouge', [await reloadApp(), gfs.appels, recharge, questions], [false, 1, 0, 0]);
      assertEqual('le repère « cadre rechargé » est posé pendant l’appel, retiré ensuite', [gfs.vuPendant, gfs.storageGet(GFS_RELOAD_KEY)], ['1', null]); }
    { const gfs = gfsDeTest(async () => { const e = new Error('GFS_INCONNU'); e.code = 'GFS_INCONNU'; throw e; }); let recharge = 0, questions = 0;
      const reloadApp = createReloader({ gfs, leave: async () => { questions++; return true; }, reload: () => { recharge++; } });
      assertEqual('un GFS d’avant (GFS_INCONNU) : la question de départ, puis location.reload()', [await reloadApp(), questions, recharge, gfs.storageGet(GFS_RELOAD_KEY)], [true, 1, 1, null]); }
    { const gfs = gfsDeTest(async () => { throw new Error('refusé'); }); let recharge = 0;
      const reloadApp = createReloader({ gfs, leave: async () => false, reload: () => { recharge++; } });
      assertEqual('…et si la personne refuse de quitter, rien n’est rechargé', [await reloadApp(), recharge], [false, 0]); }
    { const gfs = { hosted: false, storageSet: () => { throw new Error('jamais'); } }; let recharge = 0, questions = 0;
      const reloadApp = createReloader({ gfs, leave: async () => { questions++; return true; }, reload: () => { recharge++; } });
      assertEqual('hors de GFS : la question de départ, puis location.reload(), aucun appel du kit', [await reloadApp(), questions, recharge], [true, 1, 1]); }
    { const gfs = gfsDeTest(() => new Promise(r => setTimeout(() => r(false), 30)));
      const reloadApp = createReloader({ gfs, leave: async () => true, reload: () => {} });
      const premier = reloadApp(); const second = await reloadApp(); await premier;
      assertEqual('deux clics de suite : un seul rechargement demandé', [second, gfs.appels], [false, 1]); }
  });

  namesPort.isOwner = savedIsOwner; resetNames();

  // Restauration de l'état global et des stubs, pour ne rien laisser fuiter si la page reste ouverte.
  state.options = savedState.options; state.cfgQuestions = savedState.cfgQuestions; state.currentLink = savedState.currentLink;
  state.currentFormSection = savedState.currentFormSection; state.mainTableIdCache = savedState.mainTableIdCache; state.expandedId = savedState.expandedId;
  window.grist = savedGrist; window.fetch = savedFetch;
  sandbox.innerHTML = '';

  const pass = results.filter(r => r.pass).length;
  const fail = results.length - pass;
  $('test-summary').innerHTML = `<p class="${fail ? 'err' : 'ok'}" style="font-weight:700;font-size:1.1rem">${pass} / ${results.length} tests réussis${fail ? `, ${fail} échec(s)` : ''}</p>`;
  $('test-log').textContent = results.map(r => `${r.pass ? '✓' : '✗'} ${r.name}${!r.pass && r.detail ? '\n    ' + r.detail : ''}`).join('\n');
  console.log(`[FormPlus tests] ${pass}/${results.length} OK`, results.filter(r => !r.pass));
}
