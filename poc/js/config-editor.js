import { $, esc, uid, show } from './dom.js';
import { ICONS } from './icons.js';
import { I18n } from '../../kit/js/i18n.js';
import { Dialogs } from '../../kit/js/dialogs.js';
import { Components } from '../../kit/js/composants.js';
import './strings.js'; // enregistre form.* avant tout usage de I18n.t() au chargement de ce module (voir strings.js)
import {
  KINDS, LAYOUT_KINDS, SINGLE_CHOICE_KINDS, NON_COMPARABLE_KINDS, FREE_ENTRY_KINDS,
  TABLE_SOURCED_KINDS, FIXED_LIST_KINDS, mapFeatureEnabled,
} from './kinds.js';
import { parseFormLink, buildPublicUrl, migrateLegacy, normalizeCondition, countLinks } from './links.js';
import { diag } from './diag.js';
import { plainError } from './errors.js';
import {
  fetchMeta, getTableRef, tableIdOfRef, columnOptions,
  ensureTableGate, ensureChoiceField, ensureRefListField, ensureFreeColumn,
  findViewRefForSection, ensureFormulairesTable, ensureRespondentDefinitionField, saveFormDefinition, fetchManagedVsIds,
  duplicateFormSection, clearAutoFields, createFormSectionOnNewPage, otherManagedFormOnPage, getColumnType, KIND_TO_GRIST_TYPE,
  ensureRespondentProbeTable, isFormPlusOwnTable, fetchNativeForm, isSectionPublished, nameFormPage,
  getAttachmentColumns, parseAttachmentList, fetchAttachmentFileNames, downloadAttachmentAsDataUrl,
} from './grist-meta.js';
import { state } from './state.js';
import { startPublishGuide, startAttachGuide, resumePublishGuide, forgetPublishGuide, initPublishGuide } from './publish-guide.js';
import { renderFill, layoutOrder, renderNativeField } from './respond.js';
import { blobToResizedDataUrl, imageBlockHtml, IMAGE_WIDTH_PRESETS, IMAGE_DEFAULT_WIDTH, LOGO_IMAGE_OPTIONS, safeImageDataUrl } from './image-block.js';
import { findModel, pick, modelColumns, buildQuestions, answerCount } from './templates.js';
import { PREFILLABLE_KINDS, isNativePrefillable, uniqueParamName, sanitizeParamName } from './prefill.js';
import { takenParamNames, setKnownNativeParams, markNativeParam, loadPrefillBuilder, refreshPrefillBuilder } from './prefill-builder.js';
import { editorAutosave } from './editor-autosave.js';
import { modelDraft } from './model-draft.js';
import { reloadButtonHtml } from './reload.js';
import { renderQr } from './qr.js';
import { grey, isGrey, busy, markChoice, iconNode, moreHtml } from './ui.js';

// ───────────────────────── Configuration (concepteur) ─────────────────────────
// Exactement 2 façons de commencer, jamais plus :
// 1. « Créer un formulaire natif vide » (createEmptyForm, plus bas) : table + section vides,
//    pour un concepteur qui n'a encore rien.
// 2. Choisir dans la liste ou coller le lien d'un formulaire natif déjà publié (generate,
//    ci-dessous) : FormPlus en crée systématiquement une COPIE (duplicateFormSection, dans
//    grist-meta.js) et ne travaille plus que sur cette copie. Le formulaire natif du concepteur
//    n'est jamais modifié, qu'il soit tout juste créé (voie 1) ou déjà rempli depuis longtemps.
// Ces deux voies convergent donc sur le même état ensuite : state.currentFormSection pointe
// toujours vers une section que FormPlus a lui-même créée.

// Affiche un message de sauvegarde cohérent avec ce que saveConfig() a réellement pu faire :
// "err" (pas "ok") si la configuration n'a vécu que dans grist.setOptions (session du
// concepteur), pour ne jamais afficher "Enregistré" quand ce n'est pas vrai pour tout le monde.
function saveMsg(el, persisted, okText) {
  el.innerHTML = persisted
    ? `<span class="ok">${okText}</span>`
    : notSavedHtml(okText, 'form.editor.notPersistedSuffix');
}

// Consigne GFS 046 : quand l'écriture a échoué parce que les noms des tables du document ont changé ailleurs (grist-meta.js writeByNames : « Rechargez la page »), c'est CETTE
// phrase que la personne reçoit, avec son bouton - pas « cliquez sur Enregistrer dans la barre du widget », qui ne réglerait rien. Elle reste dite tant qu'aucun enregistrement n'a
// réussi (un échec suivant, d'une autre sorte, ne la remplace pas : la page à recharger est toujours la bonne réponse). Sinon, le message d'avant : `prefix` puis le texte de `fallbackKey`.
let saveNeedsReload = false;
function notSavedHtml(prefix, fallbackKey) {
  if (saveNeedsReload) return `<span class="err">${I18n.t('form.names.reload')} ${reloadButtonHtml()}</span>`;
  return `<span class="err">${prefix}${I18n.t(fallbackKey)}</span>`;
}

// Libellé affiché d'un type de question (voir kinds.js : KINDS ne garde que id/icon, le texte
// vient d'ici pour rester FR/EN comme le reste de l'interface).
function kindLabel(id) { return I18n.t(`form.editor.kind.${id}`); }

// Chaîne toutes les sauvegardes entre elles (FIFO) : sans ce verrou, deux appels lancés à
// quelques centaines de ms d'écart (ex. blur sur deux champs successifs avant que le premier
// aller-retour réseau ne soit terminé) peuvent se terminer dans le désordre, et celui qui finit
// EN DERNIER écrase state.options même s'il est parti avant l'autre. En chaînant sur cette même
// promesse, un appel ne démarre jamais avant que le précédent (y compris son affectation finale
// state.options = saved) ne soit complètement terminé : l'ordre de fin suit toujours l'ordre de
// départ, quelle que soit la latence relative des deux requêtes.
let saveChain = Promise.resolve();

export async function saveConfig(publicUrl, widgetPage) {
  const saved = {
    // Formulaire construit avant d'en avoir collé le lien (currentLink.noLink, voir buildWithoutLink) :
    // aucun lien à garder, et surtout pas le texte d'un ancien collage resté dans le champ.
    // Le lien gardé est celui que le formulaire a été préparé avec (currentLink.formLink), jamais ce que le champ de collage porte à cet instant :
    // « Changer de formulaire source » vide ce champ (audit du 23 déc 2026) sans que cela doive effacer le lien du formulaire en cours.
    formLink: state.currentLink ? (state.currentLink.noLink ? null : (state.currentLink.formLink ?? $('link').value.trim())) : state.options?.formLink,
    shareKey: state.currentLink?.key ?? state.options?.shareKey,
    vsId: state.currentLink?.vsId ?? state.options?.vsId,
    // Le formulaire natif réellement collé/choisi par le concepteur, avant duplication : sert à
    // reconnaître un nouveau collage du MÊME lien (on garde alors la copie déjà créée, voir
    // generate()) plutôt que d'en créer une de plus à chaque fois.
    sourceVsId: state.currentLink?.sourceVsId ?? state.options?.sourceVsId,
    viewRef: widgetPage,
    publicUrl,
    questions: state.cfgQuestions,
    // Apparence : toujours relue depuis les champs de l'écran de configuration, quel que soit
    // l'appelant (question, réordonnancement, réglage d'apparence…) pour ne jamais en perdre
    // une valeur déjà saisie entre deux sauvegardes.
    formTitle: $('opt-title').value.trim(),
    formDescription: $('opt-desc').value.trim(),
    // Logo : une image intégrée (data: URL), plus une adresse (consigne GFS 037 : img-src https: fermé).
    // Jamais de `logoUrl` ici : l'ancienne adresse d'un formulaire déjà enregistré disparaît à sa prochaine sauvegarde.
    logoImage: currentLogoImage(),
    headerEmoji: $('opt-emoji').value.trim(),
    accentColor: $('opt-accent').value || '',
    cornerStyle: state.cornerStyle === 'bold' ? 'bold' : 'soft',
    bgMood: state.bgMood === 'tinted' ? 'tinted' : 'flat',
    showProgress: $('opt-progress').checked,
    submitLabel: $('opt-submit').value.trim(),
    endMessage: $('opt-endmsg').value.trim(),
    redirectUrl: $('opt-redirect').value.trim(),
    internalMode: $('opt-internal-mode').checked,
  };
  const run = async () => {
    const { self } = await findViewRefForSection(saved.vsId);
    let persisted = false;
    // ensureFormulairesTable est déjà appelée par generate() (avant toute duplication, pour ne
    // jamais en créer une inutilement si la personne refuse) : ici, l'appel est idempotent et
    // silencieux dès que la table existe (un getTableRef de plus, rien d'autre), ce qui couvre
    // aussi le cas d'un formulaire fait AVANT la 007 — jamais passé par generate() depuis, donc
    // jamais vu cette fenêtre — et que la consigne 007 demande de migrer "au premier
    // enregistrement" : sa toute première sauvegarde après la 007 l'ouvre une fois, ici.
    if (self) {
      try {
        await ensureFormulairesTable();
        await saveFormDefinition(self, saved);
        // La Définition posée au répondant par un champ masqué (consigne GFS 008, point 3 ; table
        // propre à CE formulaire depuis la consigne GFS 013, point 1) : sur LA table et LA section
        // que FormPlus gère réellement (state.currentFormSection, jamais saved.viewRef/widgetPage,
        // hors de propos ici).
        if (state.mainTableIdCache && saved.vsId != null) {
          await ensureRespondentDefinitionField(state.mainTableIdCache, saved.vsId, JSON.stringify(saved));
        }
        persisted = true;
        saveNeedsReload = false;
      } catch (e) { if (e && e.reloadPage) saveNeedsReload = true; console.warn('[FormPlus] enregistrement refusé', e); }
    }
    state.options = saved;
    try { refreshPrefillBuilder(); } catch (e) { /* le générateur de lien n'est qu'un confort : jamais une raison de refuser un enregistrement */ }
    return persisted;
  };
  saveChain = saveChain.then(run, run);
  return saveChain;
}

// Verrou de ré-entrance commun à « Générer l'adresse » (generate) et à « Construire d'abord »
// (buildWithoutLink) : le bouton et la touche Entrée appellent tous les deux sans jamais s'attendre
// l'un l'autre. Sans ce verrou, un double-clic ou un Entrée suivi d'un clic sur un lien jamais encore
// configuré lance deux duplicateFormSection() en parallèle (isSameSource reste faux pour les deux tant
// qu'aucun des deux n'a fini), créant une seconde copie du formulaire natif, orpheline, jamais
// référencée par FormPlus.
async function withGenerating(fn) {
  if (state.generating) return;
  state.generating = true;
  busy($('generate'), I18n.t('form.busy'));
  try { return await fn(); }
  finally {
    state.generating = false;
    busy($('generate'), '');
  }
}

// `msgEl` : l'élément où écrire l'avancement et les refus. Par défaut celui de l'écran « Coller un
// lien » ; le guide de publication (publish-guide.js) passe le sien, puisque ce premier est caché
// pendant le guide. (Appelée par un clic, l'argument est un événement : sans msgEl, donc le défaut.)
export async function generate(opts) {
  const msg = (opts && opts.msgEl) || $('cfg-msg');
  return withGenerating(async () => {
    // Un seul lien à la fois (audit du 23 déc 2026) : deux liens l'un derrière l'autre ne sont plus acceptés en silence, le second ignoré.
    if (countLinks($('link').value) > 1) { msg.innerHTML = `<span class="err">${I18n.t('form.editor.severalLinks')}</span>`; return; }
    const pastedLink = parseFormLink($('link').value);
    if (!pastedLink) { msg.innerHTML = `<span class="err">${I18n.t('form.editor.linkNotRecognized')}</span>`; return; }
    pastedLink.formLink = $('link').value.trim();
    await prepareForm({ sourceVsId: pastedLink.vsId, pastedLink, msg });
  });
}

// « Construire d'abord » (guide de publication) : prépare le formulaire SANS lien, depuis la section
// que Form+ vient de créer (`sourceVsId`). Tout ce qu'il faut est dans le document (page, table,
// colonnes, publication) ; la clé de partage n'est nécessaire qu'à l'adresse à diffuser et à l'envoi
// d'une réponse par un visiteur, donc au moment de DIFFUSER, pas de construire. `published` : la
// section est-elle déjà publiée (Form+ l'a publiée, ou la personne) ? Sinon la copie reste un brouillon
// non publié, que le bandeau du haut propose de publier (refreshLinkBanner).
export async function buildWithoutLink({ sourceVsId, published, msgEl, seed }) {
  const msg = msgEl || $('guide-msg');
  return withGenerating(() => prepareForm({ sourceVsId, pastedLink: null, msg, published, seed }));
}

// Prépare le formulaire géré par FormPlus (une COPIE du natif, voir l'en-tête de ce fichier) puis
// montre l'éditeur. `pastedLink` : le lien collé, ou null pour un formulaire construit avant son lien.
// `seed` (facultatif, « Depuis un modèle », createFormFromModel) : appelée une fois la copie posée et AVANT le premier
// enregistrement, pour y mettre les questions et l'apparence d'un modèle - ainsi le formulaire n'existe jamais, même un
// instant, vide dans le document ni dans l'éditeur, et tout s'écrit d'un seul coup.
async function prepareForm({ sourceVsId, pastedLink, msg, published = true, seed }) {
  msg.textContent = I18n.t('form.editor.searchingPage');
  // Audit du 23 déc 2026 : coller le lien d'un formulaire que Form+ gère DÉJÀ réécrivait la configuration sans un mot. Deux cas, tous deux vus dans un vrai Grist :
  //  - le lien de la copie que Form+ gère pour CE formulaire (la même clé ouvre la copie comme l'original) : Form+ en faisait une copie de la copie et repartait de zéro,
  //    questions perdues. C'est le même formulaire : on garde sa copie et ses questions (sourceVsId redevient l'original), et on le dit (plus bas) ;
  //  - le lien d'une copie que Form+ gère pour UN AUTRE formulaire : jamais dupliquée (deux formulaires gérés sur la même page, ce que la consigne GFS 013 interdit).
  if (pastedLink) {
    const own = state.options?.vsId;
    if (own != null && sourceVsId === own) sourceVsId = state.options.sourceVsId ?? own;
    else if ((await fetchManagedVsIds()).has(sourceVsId)) {
      msg.innerHTML = `<span class="err">${I18n.t('form.editor.alreadyManagedOther')}</span>`;
      return;
    }
  }
  let formPage = null, widgetPage = null, self = null, samePage = null, onFormPage = 0, ambiguous = false;
  try { ({ formPage, widgetPage, self, samePage, onFormPage, ambiguous } = await findViewRefForSection(sourceVsId)); }
  catch (e) { msg.innerHTML = `<span class="err">${I18n.t('form.editor.metaReadError', { message: esc(e.message) })}</span>`; return; }
  if (!formPage) { msg.innerHTML = `<span class="err">${I18n.t('form.editor.sectionMissing')}</span>`; return; }

  // saveConfig (plus bas, via le dernier appel de cette fonction) s'en assure aussi, mais ICI,
  // AVANT toute duplication, la fenêtre de consentement du kit (si la table n'existe pas
  // encore) doit s'afficher avant de dupliquer, pour ne jamais créer une copie inutile si la
  // personne refuse.
  try { await ensureFormulairesTable(); }
  catch (e) { msg.innerHTML = `<span class="err">${esc(e.message)}</span>`; return; }

  // FormPlus ne travaille jamais directement sur un formulaire natif qu'il n'a pas lui-même
  // créé. Même lien déjà collé auparavant (sourceVsId inchangé) : on garde la copie déjà faite,
  // avec ses questions. Lien nouveau ou différent : on en duplique un exemplaire (même colonnes,
  // même page, donc même clé de partage, sans republication manuelle), et on repart d'une liste
  // de questions vide, comme pour tout changement de formulaire aujourd'hui. Les configurations
  // enregistrées avant cette fonctionnalité (sourceVsId absent) sont préservées telles quelles :
  // pas de duplication rétroactive tant que le même lien continue d'être utilisé.
  const knownSource = state.options?.sourceVsId ?? state.options?.vsId;
  const isSameSource = knownSource === sourceVsId;
  let vsId;
  if (isSameSource && state.options?.vsId) {
    vsId = state.options.vsId;
  } else {
    // Consigne GFS 013, point 2 : jamais deux formulaires gérés par FormPlus sur la même page
    // (donc sous la même clé de partage) - mesuré sur un vrai Grist, une clé ouvre l'écriture
    // dans TOUTES les tables publiées sur sa page, pas seulement celle visée par le lien utilisé
    // pour y entrer. On refuse ICI, avant toute duplication, plutôt que de créer silencieusement
    // ce risque.
    let collidingVsId = null;
    try { collidingVsId = await otherManagedFormOnPage(formPage, sourceVsId); }
    catch (e) { /* une lecture impossible ne doit pas bloquer : au pire le risque reste à vérifier à la main */ }
    if (collidingVsId != null) {
      msg.innerHTML = `<span class="err">${I18n.t('form.editor.pageAlreadyManaged', { vsId: collidingVsId })}</span>`;
      return;
    }
    // Consigne GFS 012, point 2 : poser la copie sur la page du formulaire source QUAND cette
    // page est aussi celle de CE widget fait recharger le cadre du widget (comportement natif de
    // Grist : ajouter une section à une page reconstruit tous ses cadres personnalisés), avant
    // que saveConfig (plus bas) n'ait écrit la ligne - mesuré avec et sans GFS : la fenêtre
    // d'accord et FormPlus_Forms passent, puis plus rien n'est enregistré, et chaque
    // nouvel essai ajoute une copie orpheline de plus. On refuse ICI, avant toute duplication,
    // plutôt que de laisser cet échec silencieux se reproduire.
    if (samePage) {
      msg.innerHTML = `<span class="err">${I18n.t('form.editor.sourceOnWidgetPage')}</span>`;
      return;
    }
    // Consigne GFS 013, points 3 et 4 : c'est ICI, et seulement ici dans toute cette fonction,
    // que FormPlus rend quelque chose de nouveau public (duplicateFormSection publie la copie
    // tout de suite, sous la clé déjà en place) - avant de le faire, dire ce que ça ouvre et
    // attendre un geste explicite. Rien n'est encore créé à ce stade : un refus ne laisse donc
    // rien à moitié fait, sans qu'aucun retrait ne soit nécessaire.
    // Formulaire construit avant son lien (pastedLink null) : rien de NOUVEAU n'est ouvert ici. Ou
    // bien la copie reste un brouillon (published faux : aucune publication), ou bien la section
    // d'origine vient d'être publiée par le geste explicite du guide (qui dit lui-même ce que ça
    // ouvre, avant le clic) et la copie, sur la même table, sous la même clé, n'ajoute aucune
    // exposition : une seconde confirmation ne dirait rien de plus.
    if (pastedLink) {
      const srcSections = await fetchMeta('_grist_Views_section');
      const srcIdx = srcSections.id.indexOf(sourceVsId);
      const srcTableId = srcIdx >= 0 ? await tableIdOfRef(srcSections.tableRef[srcIdx]) : '?';
      const okToPublish = await Dialogs.confirm({
        title: I18n.t('form.editor.publishDisclosureTitle'),
        message: I18n.t('form.editor.publishDisclosureMsg', { table: esc(srcTableId) }),
        confirmLabel: I18n.t('form.editor.publishDisclosureConfirmBtn'),
      });
      if (!okToPublish) { msg.innerHTML = `<span class="ok">${I18n.t('form.editor.publishDeclined')}</span>`; return; }
    }
    msg.textContent = I18n.t('form.editor.duplicating');
    try { vsId = await duplicateFormSection(sourceVsId, pastedLink ? undefined : { publish: !!published }); }
    catch (e) { msg.innerHTML = `<span class="err">${I18n.t('form.editor.duplicateError', { message: esc(e.message) })}</span>`; return; }
    // Un changement de source GARDE la ligne du formulaire précédent (ses questions et ses réglages n'existent que dans cette ligne, et sa copie publiée continue de recevoir des
    // réponses) : le nouveau formulaire a la sienne, saveFormDefinition la crée. Deux lignes pour le même widget : resolveMyDefinition rouvre la plus récente (newestRowIndex),
    // jamais la première trouvée, qui rouvrait l'ANCIEN formulaire dans un autre navigateur (mesuré le 23 déc 2026). Remplacer la ligne effaçait les questions du premier.
  }
  const link = pastedLink
    ? { ...pastedLink, vsId, sourceVsId }
    : { key: null, api: null, base: null, vsId, sourceVsId, noLink: true };
  state.currentLink = link;
  const sections = await fetchMeta('_grist_Views_section');
  const idx = sections.id.indexOf(vsId);
  state.currentFormSection = { id: vsId, viewRef: formPage, tableRef: sections.tableRef[idx] };
  state.mainTableIdCache = await tableIdOfRef(state.currentFormSection.tableRef);
  // On garde les questions déjà enregistrées si ce lien était déjà configuré.
  state.cfgQuestions = isSameSource ? migrateLegacy(state.options) : [];
  if (seed) await seed();
  state.stayOnConfig = true;
  const publicUrl = pastedLink ? buildPublicUrl(link) : null;
  if (!pastedLink) $('link').value = '';
  const persisted = await saveConfig(publicUrl, widgetPage);
  const dupNote = isSameSource ? '' : I18n.t('form.editor.dupNote');
  msg.innerHTML = persisted
    ? `<span class="ok">${dupNote}${I18n.t('form.editor.configSavedDoc')}</span>`
    : notSavedHtml(dupNote, 'form.editor.configSessionOnly');
  showPublicUrl(publicUrl);
  $('qrPanel').classList.add('hidden'); // évite d'afficher un QR code périmé après une nouvelle adresse
  if (!self && ambiguous) {
    $('page-check').innerHTML = `<span class="err">${I18n.t('form.editor.multiWidgetAmbiguous', { page: widgetPage })}</span>`;
  } else if (!self) {
    $('page-check').innerHTML = `<span class="err">${I18n.t('form.editor.pageUnreadable', { page: formPage })}</span>`;
  } else if (samePage) {
    const samePageExtra = onFormPage > 1 ? I18n.t('form.editor.samePageExtra', { n: onFormPage }) : '';
    $('page-check').innerHTML = `<span class="ok">${I18n.t('form.editor.samePageWarning', { page: formPage, extra: samePageExtra })}</span>`;
  } else {
    $('page-check').innerHTML = `<span class="ok">${I18n.t('form.editor.cleanPage', { widgetPage, formPage })}</span>`;
  }
  // Sans ce masquage, l'écran de démarrage (collage de lien) restait affiché juste au-dessus de
  // l'éditeur qu'on vient de montrer : les deux cohabitaient un instant, effet d'écran cassé
  // juste après l'action la plus importante du parcours (bug relevé le 4 nov 2026, audit UI/UX
  // de cette date). Même geste que showConfig()/« Changer de formulaire source » ci-dessous.
  $('step1').classList.add('hidden');
  forgetPublishGuide(); // le formulaire est lié : plus rien à attendre du guide de publication, ni à reprendre
  $('editor').classList.remove('hidden');
  state.expandedId = null;
  renderQuestionList({ reset: true });
  showEditorTab('questions');
  refreshLinkBanner();
  // Le lien collé est celui d'un formulaire que Form+ gère déjà ici : rien n'a été recréé, ni les questions ni les réglages ne bougent, seul le lien est remis. On le dit
  // (sans attendre la personne : l'éditeur est déjà là).
  if (pastedLink && isSameSource && !seed) {
    Dialogs.notice({ title: I18n.t('form.editor.alreadyManagedTitle'), message: I18n.t('form.editor.alreadyManagedMsg') });
  }
}

// ───────────────────────── Formulaire construit avant son lien : rappel, rattachement ─────────────────────────
// Un formulaire peut exister (vsId, questions, apparence) sans que Form+ en connaisse la clé de
// partage : la clé ne se lit pas depuis un widget (voir tests/grist-env/probe-share-key.js), elle se
// copie dans Grist. Tant qu'elle manque, tout se construit et se prévisualise (fetchNativeForm lit le
// document avec le jeton du widget), mais rien ne se diffuse : ni adresse, ni QR code, ni réponse d'un
// visiteur. Le bandeau en haut de l'éditeur le dit, tout le temps, et mène au guide pour finir.

// L'adresse à diffuser (Paramètres) n'existe pas tant que le lien manque : on le dit à sa place plutôt
// que d'afficher des boutons qui copieraient du vide.
// L'adresse tient sur une ligne : le reste est coupé à l'écran seulement, « Copier l'adresse » et l'infobulle donnent l'adresse entière.
function showPublicUrl(url) {
  $('public-url').textContent = url || '';
  $('public-url').title = url || '';
}
function setAddressAvailable(ok) {
  $('public-url').classList.toggle('hidden', !ok);
  $('url-pending').classList.toggle('hidden', ok);
  $('page-check').classList.toggle('hidden', !ok); // « l'adresse ne montrera que ce widget » : rien à en dire tant qu'il n'y a pas d'adresse
  ['copy', 'open', 'qrToggle'].forEach(id => grey($(id), ok ? '' : I18n.t('form.settings.needPublished')));
  if (!ok) $('qrPanel').classList.add('hidden');
}

// Le bandeau dit où en est la publication, d'après le document (shareOptions de la copie) et non d'un
// souvenir : publiée à la main entre-temps, il passe tout seul de « brouillon » à « il manque le lien ».
// `justLinked` : confirmation brève juste après le collage du lien.
export async function refreshLinkBanner({ justLinked = false } = {}) {
  const el = $('nolink-banner');
  const vsId = state.options?.vsId;
  if (justLinked) {
    el.className = 'nolink-banner ok';
    el.innerHTML = `<div><strong>${I18n.t('form.link.banner.linked')}</strong></div>`;
    setAddressAvailable(true);
    return;
  }
  if (vsId == null || !state.currentFormSection || state.options?.formLink) {
    el.classList.add('hidden');
    setAddressAvailable(true);
    return;
  }
  let published = false;
  try { published = !!(await isSectionPublished(vsId)); } catch (e) { /* lecture impossible : on suppose non publié */ }
  const k = published ? 'nolink' : 'draft';
  el.className = 'nolink-banner';
  // Une ligne : ce qui manque et le bouton qui le règle. L'explication entière reste en info-bulle, et lue par un lecteur d'écran.
  const text = I18n.t(`form.link.banner.${k}.text`);
  el.innerHTML = `<div class="nolink-text" title="${esc(text)}"><strong>${I18n.t(`form.link.banner.${k}.title`)}</strong> <span class="visually-hidden">${text}</span></div>
    <button type="button" class="gf-btn gf-btn-primary" id="nolink-go">${I18n.t(`form.link.banner.${k}.btn`)}</button>`;
  setAddressAvailable(false);
}

// Le guide (publish-guide.js) en mode « rattachement » : il remplace l'éditeur le temps de publier et
// de coller le lien, puis rend la main (« Retour au formulaire »). Aucune nouvelle copie n'est faite.
async function openAttachGuide() {
  if (state.options?.vsId == null || !state.currentFormSection) return;
  $('editor').classList.add('hidden');
  $('step1').classList.remove('hidden');
  await startAttachGuide({
    tableId: state.mainTableIdCache,
    viewRef: state.currentFormSection.viewRef,
    sectionId: state.options.vsId,
    sourceVsId: state.options.sourceVsId,
  });
}
$('nolink-banner').addEventListener('click', (e) => { if (e.target.closest('#nolink-go')) openAttachGuide(); });
// « Terminer la publication » depuis l'aperçu (respond.js, renderFill sans lien) : retour à l'éditeur, guide
// ouvert. Écouté sur le conteneur de l'application, pas sur la carte de réponse, que renderFill redessine.
$('app').addEventListener('click', async (e) => {
  if (!e.target.closest('#preview-finish')) return;
  await showConfig();
  await openAttachGuide();
});
// Retour sur l'onglet après avoir publié ou copié le lien dans Grist : le bandeau se met à jour seul.
window.addEventListener('focus', () => {
  if (!$('editor').classList.contains('hidden') && state.options?.vsId != null && !state.options?.formLink) refreshLinkBanner();
});

// Colle le lien d'un formulaire DÉJÀ construit (le bouton « Coller le lien » du guide en mode
// rattachement). La clé est celle de la PAGE : n'importe quelle section publiée de cette page la donne,
// mais le lien d'une autre page ne vaudrait rien ici. On l'essaie avant de l'enregistrer (la lecture
// publique du formulaire doit répondre), puis on l'écrit comme generate() l'écrit après un collage :
// lien, clé, adresse à diffuser. Rend vrai quand le lien est enregistré.
export async function attachLink(raw, msg) {
  if (countLinks(raw) > 1) { msg.innerHTML = `<span class="err">${I18n.t('form.editor.severalLinks')}</span>`; return false; }
  const pasted = parseFormLink(raw);
  if (!pasted) { msg.innerHTML = `<span class="err">${I18n.t('form.editor.linkNotRecognized')}</span>`; return false; }
  const vsId = state.options?.vsId;
  if (vsId == null || !state.currentFormSection) { msg.innerHTML = `<span class="err">${I18n.t('form.editor.sectionMissing')}</span>`; return false; }
  const sourceVsId = state.options.sourceVsId ?? vsId;
  let onThisPage = pasted.vsId === vsId || pasted.vsId === sourceVsId;
  if (!onThisPage) {
    try { onThisPage = (await findViewRefForSection(pasted.vsId)).formPage === state.currentFormSection.viewRef; }
    catch (e) { onThisPage = false; }
  }
  if (!onThisPage) { msg.innerHTML = `<span class="err">${I18n.t('form.editor.attach.wrongPage')}</span>`; return false; }
  // Le lien est écrit avec la section que Form+ gère (la copie), quelle que soit celle dont la personne
  // a copié le lien : la même clé les ouvre toutes, et c'est la copie qui contient les questions.
  const link = { ...pasted, vsId, sourceVsId };
  try { await fetchNativeForm(vsId, link); }
  catch (e) { diag({ event: 'attach-key-refused', message: e.message }); msg.innerHTML = `<span class="err">${I18n.t('form.editor.attach.keyRefused', { message: esc(plainError(e)) })}</span>`; return false; }
  $('link').value = `${pasted.base}/forms/${pasted.key}/${vsId}`;
  link.formLink = $('link').value;
  state.currentLink = link;
  const publicUrl = buildPublicUrl(link);
  const persisted = await saveConfig(publicUrl, state.options.viewRef);
  showPublicUrl(publicUrl);
  $('qrPanel').classList.add('hidden');
  msg.innerHTML = persisted
    ? `<span class="ok">${I18n.t('form.editor.configSavedDoc')}</span>`
    : notSavedHtml('', 'form.editor.configSessionOnly');
  return true;
}

$('generate').addEventListener('click', generate);
$('link').addEventListener('keydown', (e) => { if (e.key === 'Enter') generate(); });
// Coller dans ce champ REMPLACE son contenu : un lien n'a aucun sens collé au milieu ou au bout d'un autre (audit du 23 déc 2026, le collage s'ajoutait à l'ancien lien).
$('link').addEventListener('paste', (e) => {
  const text = (e.clipboardData && e.clipboardData.getData('text')) || '';
  if (!text.trim()) return;
  e.preventDefault();
  $('link').value = text.trim();
});

// ───────────────────────── Apparence et personnalisation ─────────────────────────
// Rend vrai quand c'est écrit (ou qu'il n'y a rien à écrire), faux quand Grist refuse : editorAutosave réessaie alors (consigne GFS 043).
async function autosaveAppearance() {
  if (!state.currentFormSection) return true; // rien à sauvegarder tant qu'aucun formulaire n'est lié
  const persisted = await saveConfig(state.options.publicUrl, state.options.viewRef);
  saveMsg($('appearance-msg'), persisted, I18n.t('form.editor.savedGeneric'));
  return persisted;
}
// Quitter le champ (ou cocher, ou choisir une couleur) écrit tout de suite ; ce qui attendait la frappe est alors écrit aussi. Une écriture que Grist refuse retourne au moteur, qui
// la réessaie et la dit « pas encore écrite » : sans cela, quitter le champ pendant un refus oubliait le réglage en silence, et `fermer` répondait à GFS que tout était écrit.
function saveAppearanceNow() {
  editorAutosave.forget('settings');
  return editorAutosave.track(autosaveAppearance().then((persisted) => {
    if (!persisted) editorAutosave.touch('settings', autosaveAppearance);
    return persisted;
  }));
}
['opt-title', 'opt-desc', 'opt-emoji', 'opt-accent', 'opt-progress', 'opt-submit', 'opt-endmsg', 'opt-redirect'].forEach(id => {
  $(id).addEventListener('change', saveAppearanceNow);
});
// Consigne GFS 043 (règle 16) : une frappe dans ces champs s'écrit d'elle-même un instant après (moteur du kit), sans attendre qu'on quitte le champ.
['opt-title', 'opt-desc', 'opt-emoji', 'opt-accent', 'opt-submit', 'opt-endmsg', 'opt-redirect'].forEach(id => {
  $(id).addEventListener('input', () => {
    if (state.currentFormSection) editorAutosave.touch('settings', autosaveAppearance);
  });
});

// Logo ou image d'en-tête : la même image intégrée que celles des descriptions (collée, ou prise dans
// une pièce jointe du document), sans choix de taille (le CSS borne le logo : .fill-logo). Consigne GFS
// 037 : plus d'adresse https, la politique de widget.html n'ouvre plus img-src au-delà de 'self' et data:.
// Un PNG garde sa transparence (LOGO_IMAGE_OPTIONS) et tient en 512 px au plus.
let logoMountToken = 0;
function currentLogoImage() {
  const host = $('opt-logo-host');
  return (host && host.getImage ? host.getImage() : state.options?.logoImage) || null;
}
async function mountLogoEditor(opts) {
  const host = $('opt-logo-host');
  const token = ++logoMountToken;
  const legacy = opts?.logoUrl && !opts?.logoImage; // formulaire d'avant : un logo par adresse, qui ne s'affiche plus
  host.innerHTML = `${legacy ? `<p class="muted qf-logo-legacy">${esc(I18n.t('form.appearance.logoLegacyNote'))}</p>` : ''}${imageEditorHtml(opts?.logoImage, { sizes: false })}`;
  host.getImage = () => opts?.logoImage || null; // jusqu'au câblage ci-dessous (qui le remplace)
  host._autoSave = saveAppearanceNow;
  let tables = [];
  try { tables = await grist.docApi.listTables(); } catch (e) { tables = []; }
  if (token !== logoMountToken) return; // un autre remplissage des champs a remplacé ce DOM entre-temps
  wireImageEditor(host, { image: opts?.logoImage || null }, tables.filter(t => !isFormPlusOwnTable(t)).map(t => ({ value: t, label: t })), { logo: true });
}
// Mode interne : à l'activation, prépare tout de suite la table-sonde partagée (ensureRespondentProbeTable,
// grist-meta.js) — un geste de SCHÉMA, qui a besoin des droits complets du concepteur, jamais de ceux d'un
// répondant. Sans cette préparation ici, le premier répondant en mode interne tomberait sur une table encore
// absente et resterait sans identité connue (voir probeRespondentIdentity, qui renvoie alors null sans
// bloquer le reste du formulaire, mais sans jamais afficher une question réservée).
$('opt-internal-mode').addEventListener('change', async () => {
  if (!state.currentFormSection) return;
  const msg = $('internal-mode-msg');
  const turnedOn = $('opt-internal-mode').checked;
  if (turnedOn) {
    msg.textContent = I18n.t('form.internal.enabling');
    try { await ensureRespondentProbeTable(); }
    catch (e) { msg.innerHTML = `<span class="err">${I18n.t('form.internal.enableError', { message: esc(e.message) })}</span>`; $('opt-internal-mode').checked = false; return; }
  }
  const open = state.expandedId ? cardByKey(state.expandedId) : null;
  if (open) await cardBodyOf(open)._settled?.(); // la carte ouverte va être refaite juste après : ce qu'elle portait part d'abord
  const persisted = await saveConfig(state.options.publicUrl, state.options.viewRef);
  saveMsg(msg, persisted, turnedOn ? I18n.t('form.internal.enabled') : I18n.t('form.editor.savedGeneric'));
  renderQuestionList(); // affiche/masque le bouton "Réserver à..." de chaque carte selon le nouvel état
});
$('opt-accent-reset').addEventListener('click', async () => {
  $('opt-accent').value = '#3452e1';
  if (!state.currentFormSection) return;
  const persisted = await saveConfig(state.options.publicUrl, state.options.viewRef);
  saveMsg($('appearance-msg'), persisted, I18n.t('form.editor.colorReset'));
});

// Forme des coins / ambiance de fond de la page répondant : dérivées uniquement de --accent
// (voir widget.css, "Page publique"), jamais une couleur figée séparée.
function setCornerStyle(v) {
  state.cornerStyle = v;
  markChoice($('editor').querySelectorAll('[data-corner]'), b => b.dataset.corner === v);
}
function setBgMood(v) {
  state.bgMood = v;
  markChoice($('editor').querySelectorAll('[data-mood]'), b => b.dataset.mood === v);
}
setCornerStyle('soft');
setBgMood('flat');
$('editor').addEventListener('click', async (e) => {
  const cornerBtn = e.target.closest('[data-corner]');
  const moodBtn = e.target.closest('[data-mood]');
  if (!cornerBtn && !moodBtn) return;
  if (cornerBtn) setCornerStyle(cornerBtn.dataset.corner);
  if (moodBtn) setBgMood(moodBtn.dataset.mood);
  if (!state.currentFormSection) return;
  const persisted = await saveConfig(state.options.publicUrl, state.options.viewRef);
  saveMsg($('appearance-msg'), persisted, I18n.t('form.editor.savedGeneric'));
});
$('paste').addEventListener('click', async () => {
  try { $('link').value = (await navigator.clipboard.readText()).trim(); generate(); }
  catch (e) { $('cfg-msg').textContent = I18n.t('form.editor.clipboardReadDenied'); $('link').focus(); }
});
$('copy').addEventListener('click', async () => {
  const url = $('public-url').textContent;
  try { await navigator.clipboard.writeText(url); $('copy').textContent = I18n.t('form.settings.copiedBtn'); setTimeout(() => $('copy').textContent = I18n.t('form.settings.copyBtn'), 1500); }
  catch (e) { await Dialogs.prompt({ title: I18n.t('form.settings.copyBtn'), message: I18n.t('form.editor.copyFallbackMsg'), value: url }); }
});
$('open').addEventListener('click', () => window.open($('public-url').textContent, '_blank', 'noopener'));
$('done').addEventListener('click', () => { state.stayOnConfig = false; if (state.options?.formLink || state.options?.vsId != null) renderFill(); });
$('qrToggle').addEventListener('click', async () => {
  const panel = $('qrPanel');
  const opening = panel.classList.contains('hidden');
  panel.classList.toggle('hidden');
  if (!opening) return;
  const url = $('public-url').textContent;
  $('qrCanvas').replaceChildren();
  $('qrMsg').classList.add('hidden');
  $('qrActions').classList.add('hidden'); // « Télécharger » n'a rien à lire tant que le code n'est pas là
  try {
    // qrcode-generator vient du CDN de la suite au premier affichage (qr.js, consigne GFS 049).
    const canvas = await renderQr(url);
    // Le panneau a pu être refermé, ou l'adresse changer, pendant le chargement.
    if (panel.classList.contains('hidden') || $('public-url').textContent !== url) return;
    canvas.setAttribute('aria-label', I18n.t('form.settings.qrTitle'));
    $('qrCanvas').replaceChildren(canvas);
    $('qrActions').classList.remove('hidden');
  } catch (e) {
    diag({ event: 'qr-load-failed', message: e && e.message });
    if (panel.classList.contains('hidden')) return;
    $('qrMsg').textContent = I18n.t('form.settings.qrLoadError');
    $('qrMsg').classList.remove('hidden');
  }
});
$('qrDownload').addEventListener('click', () => {
  const canvas = $('qrCanvas').querySelector('canvas');
  if (!canvas) return;
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = 'formplus-qrcode.png';
  a.click();
});
// « Configuration » (barre d'outils de « Voir le formulaire ») : son geste vit dans main.js, qui pose d'abord la question de sortie quand une réponse est commencée.

// ───────────────────────── Créer un formulaire natif vide depuis FormPlus ─────────────────────────
// Automatise la seule partie sans risque : la table (créée si besoin) et une section Formulaire
// native VIDE sur une page neuve, avec CreateViewSection (même action que ensureTableGate). Ce qui
// reste manuel, volontairement : Publier, Partager, Copier le lien - le guide de publication
// (publish-guide.js) le déroule en 3 étapes. Aucune méthode de l'API plugin n'expose la clé de
// partage secrète que "Publier" génère (_grist_Shares) ; il n'y a donc pas moyen d'automatiser
// cette dernière étape sans passer par un compte propriétaire en dehors du widget (voir
// docs/01-etude-comparative.md).
// ───────────────────────── Démarrage : tuiles + panneau déplié, un seul à la fois ─────────────────────────
const START_VIEWS = { choices: 'start-choices', existing: 'start-panel-existing', scratch: 'start-panel-scratch', link: 'start-panel-link', guide: 'start-panel-guide', model: 'start-panel-model' };
// Le champ où coller le lien, « Coller » et « Générer l'adresse » : un seul bloc, posé là où la personne en est. Avant (impasse n° 8 de GFS-ETAT.md), « Repartir d'un formulaire existant »
// disait « collez-le ci-dessous » sans rien dessous.
function placeLinkBlock(view) {
  const host = $(view === 'existing' ? 'picker-link' : 'start-panel-link');
  if ($('link-block').parentElement === host) return;
  $('cfg-msg').textContent = ''; // un message de l'autre chemin n'a plus de sens ici
  host.append($('link-block'));
}
export function showStartView(view) {
  state.startView = view;
  Object.entries(START_VIEWS).forEach(([v, id]) => $(id).classList.toggle('hidden', v !== view));
  if (view === 'existing' || view === 'link') placeLinkBlock(view);
  if (view === 'choices') renderModelDraftNotice();
}
$('step1').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-startgo]');
  if (btn) showStartView(btn.dataset.startgo);
});

// « Partir de zéro » : l'utilisateur choisit explicitement entre créer une table vide et
// repartir d'une table déjà présente dans le document (au lieu de le déduire d'un nom tapé
// à l'aveugle, qui peut ou non correspondre à une table existante).
const scratchExistingCombo = mountCombo($('scratch-existing-fields').querySelector('.combo-host'), I18n.t('form.editor.pickTablePlaceholder'));
export async function setScratchMode(mode) {
  state.scratchMode = mode;
  markChoice($('step1').querySelectorAll('[data-scratchmode]'), b => b.dataset.scratchmode === mode);
  $('scratch-new-fields').classList.toggle('hidden', mode !== 'new');
  $('scratch-existing-fields').classList.toggle('hidden', mode !== 'existing');
  if (mode === 'existing') {
    const tables = await grist.docApi.listTables();
    // Consigne GFS 015 : jamais une table posée par Form+ lui-même ici - un lien public la
    // refuserait de toute façon, et GFS la rejetterait sans fenêtre à la publication.
    scratchExistingCombo.setOptions(tables.filter(t => !isFormPlusOwnTable(t)).map(t => ({ value: t, label: t })));
  }
}
$('step1').addEventListener('click', (e) => {
  const b = e.target.closest('[data-scratchmode]');
  if (b) setScratchMode(b.dataset.scratchmode);
});
setScratchMode('new');
$('scratchCreate').addEventListener('click', createEmptyForm);

// Le guide de publication prend la suite (publish-guide.js) : il affiche ses vues par showStartView
// et prépare le formulaire par generate() quand le lien collé est reconnu.
initPublishGuide({
  show: showStartView,
  onLink: (link, msgEl) => { $('link').value = link; return generate({ msgEl }); },
  // Mode rattachement (formulaire déjà construit) : le lien complète le formulaire, il n'en recrée pas.
  onAttach: (link, msgEl) => attachLink(link, msgEl),
  onBuild: (args) => buildWithoutLink(args),
  // Ce que la publication ouvrira EN PLUS de la table du formulaire (questions construites avant la
  // publication) : les tables où elles écrivent, et celles dont elles lisent la liste de choix.
  onExtraTables: () => {
    const qs = state.cfgQuestions || [];
    const main = state.mainTableIdCache;
    const writes = [...new Set(qs.filter(q => !LAYOUT_KINDS.has(q.kind) && q.writeTable && q.writeTable !== main).map(q => q.writeTable))];
    const reads = [...new Set(qs.filter(q => TABLE_SOURCED_KINDS.has(q.kind) && q.sourceTable).map(q => q.sourceTable))];
    return { writes, reads };
  },
  // Retour à l'éditeur (guide quitté, ou lien enregistré : `linked`).
  onBack: ({ linked } = {}) => {
    $('step1').classList.add('hidden');
    $('editor').classList.remove('hidden');
    refreshLinkBanner({ justLinked: !!linked });
  },
});

export async function createEmptyForm() {
  const msg = $('scratch-msg');
  const useExisting = state.scratchMode === 'existing';
  const wanted = useExisting ? scratchExistingCombo.value : $('scratchTable').value.trim();
  if (!wanted) { msg.innerHTML = `<span class="err">${I18n.t(useExisting ? 'form.editor.pickTable' : 'form.editor.giveTableName')}</span>`; return; }
  msg.textContent = I18n.t('form.editor.creating');
  try {
    let tableId = wanted;
    if (!useExisting && !(await getTableRef(wanted))) {
      const before = await fetchMeta('_grist_Tables');
      await grist.docApi.applyUserActions([['AddTable', wanted, [{ id: 'A', type: 'Text' }]]]);
      const after = await fetchMeta('_grist_Tables');
      tableId = after.tableId.find(t => !before.tableId.includes(t));
      if (!tableId) throw new Error(I18n.t('form.editor.tableCreateFailed'));
    }
    const tref = await getTableRef(tableId);
    // Sur une page TOUTE NEUVE (jamais celle du widget, jamais celle d'un autre formulaire déjà
    // géré) : consigne GFS 013, point 2, et 012, point 2 (même cause - poser la section sur la page
    // du widget la rechargeait, voir createFormSectionOnNewPage, grist-meta.js). La page du widget
    // n'a donc plus à être retrouvée ici : avant le 9 nov 2026 elle l'était quand même, et un
    // document portant plusieurs widgets personnalisés faisait échouer toute la création (GFS
    // compris, où le référent est celui de GFS).
    const { sectionId, viewRef } = await createFormSectionOnNewPage(tref, tableId);
    // CreateViewSection remplit la nouvelle section d'un champ par colonne de la table : sans ce
    // nettoyage, une table déjà pourvue de colonnes donnerait un formulaire natif rempli de tous
    // ses champs, pas « vide » comme annoncé.
    await clearAutoFields(sectionId);
    msg.textContent = '';
    if (!useExisting) $('scratchTable').value = '';
    await startPublishGuide({ tableId, viewRef, sectionId });
  } catch (e) {
    msg.innerHTML = `<span class="err">${I18n.t('form.editor.genericError', { message: esc(e.message) })}</span>`;
  }
}

// ───────────────────────── Modèle de départ (consigne GFS 033) ─────────────────────────
// « Nouveau > Depuis un modèle » de GFS ouvre Form+ sur un modèle de templates.js (raison 'modele', main.js). Comme
// « Nouveau », cela n'écrit RIEN dans le document : le panneau ci-dessous montre ce que le modèle va créer, et c'est
// le clic sur « Créer ce formulaire » (createFormFromModel) qui crée la table des réponses, le formulaire natif et
// ses questions. Un modèle ne réutilise jamais une table existante : il crée la sienne.
let currentModelId = null;

// Un message tout en haut de l'écran de départ (sous son titre), ou plus rien quand `text` est vide.
export function showStartNotice(text) {
  const el = $('start-notice');
  el.textContent = text || '';
  el.classList.toggle('hidden', !text);
}

// Affiche le panneau du modèle `id` sur l'écran de départ. Faux quand ce modèle n'existe pas : rien n'est affiché
// (jamais un formulaire vierge à la place, contrats de GFS 5.4 point 13).
export function showModelPanel(id) {
  const model = findModel(id);
  if (!model) return false;
  currentModelId = model.id;
  const lang = I18n.language;
  const t = (k, v) => I18n.t(k, v);
  // Consigne GFS 045 : le nom de table que la personne avait déjà tapé pour ce modèle (gardé chez GFS, model-draft.js) revient à la place du nom proposé.
  const draft = modelDraft.read(model.id);
  const rows = model.questions.map((q) => {
    const label = esc(pick(q.label, lang));
    if (q.kind === 'section') return `<li class="model-section">${label}</li>`;
    const icon = (KINDS.find(k => k.id === q.kind) || {}).icon || '';
    return `<li><span class="model-q-icon" aria-hidden="true">${icon}</span><span class="model-q-label">${label}${q.required ? ' *' : ''}</span><span class="model-q-kind muted">${esc(kindLabel(q.kind))}</span></li>`;
  }).join('');
  $('start-panel-model').innerHTML = `<button type="button" class="gf-btn gf-btn-sm gf-btn-quiet start-back" data-model="back">${t('form.start.back')}</button>
    <span class="model-badge">${t('form.model.badge')}</span>
    <h2>${esc(pick(model.nom, lang))}</h2>
    <p class="muted">${esc(pick(model.description, lang))}</p>
    <p class="muted">${t('form.model.intro')}</p>
    <label for="modelTable">${t('form.model.tableLabel')}</label>
    <input id="modelTable" type="text" value="${esc(draft ? draft.table : pick(model.table, lang))}" autocomplete="off">
    <p class="muted" style="margin-top:4px">${t('form.model.tableHint')}</p>
    <p class="muted">${t('form.model.nothingYet')} ${t('form.model.draftKept')}</p>
    <details class="model-questions"><summary>${t('form.model.questionsTitle', { n: answerCount(model) })}</summary><ul class="model-list">${rows}</ul></details>
    <div class="sticky-bar"><button id="modelCreate" type="button" class="gf-btn gf-btn-lg gf-btn-primary" data-model="create">${t('form.model.createBtn')}</button><p id="model-msg" class="muted" role="status" aria-live="polite"></p></div>`;
  showStartView('model');
  return true;
}
$('start-panel-model').addEventListener('click', (e) => {
  const el = e.target.closest('[data-model]');
  if (!el) return;
  if (el.dataset.model === 'back') showStartView('choices');
  else if (el.dataset.model === 'create') createFormFromModel();
});
$('start-panel-model').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'modelTable') createFormFromModel();
});
// Consigne GFS 045 : ce que la personne tape (le nom de la table des réponses) est gardé dès le premier caractère, sans rien écrire dans le document.
$('start-panel-model').addEventListener('input', (e) => {
  if (e.target.id === 'modelTable' && currentModelId) modelDraft.touch(currentModelId, e.target.value);
});

// Un brouillon de modèle qu'on ne voit pas encore (la personne est revenue aux choix de départ, ou GFS ouvre un « Nouveau ») : l'écran de départ le dit et propose de le
// reprendre ou de l'abandonner (consigne GFS 045). Rien d'autre ne l'efface (model-draft.js).
export function renderModelDraftNotice() {
  const el = $('start-draft');
  const draft = modelDraft.read();
  const model = draft && findModel(draft.model);
  el.classList.toggle('hidden', !model);
  if (!model) { el.innerHTML = ''; return; }
  const t = (k, v) => I18n.t(k, v);
  el.innerHTML = `<span>${t('form.model.draftNotice', { name: esc(pick(model.nom, I18n.language)), table: esc(draft.table) })}</span>
    <span class="start-draft-actions"><button type="button" class="gf-btn gf-btn-sm" data-draft="resume">${t('form.model.draftResume')}</button>
    <button type="button" class="gf-btn gf-btn-sm gf-btn-quiet" data-draft="discard">${t('form.model.draftDiscard')}</button></span>`;
}
$('start-draft').addEventListener('click', (e) => {
  const el = e.target.closest('[data-draft]');
  const draft = el && modelDraft.read();
  if (!draft) return;
  if (el.dataset.draft === 'resume') showModelPanel(draft.model);
  else { modelDraft.clear(draft.model); renderModelDraftNotice(); }
});

// Rouvre le panneau du modèle que la personne avait commencé (cadre rechargé, app rouverte sans consigne : main.js). Faux quand il n'y a pas de brouillon, ou que
// l'écran de départ n'est pas celui qui s'affiche (un formulaire ouvert, le guide de publication repris : rien ne passe devant eux).
export function restoreModelDraft() {
  if (state.startView !== 'choices' || $('step1').classList.contains('hidden')) return false;
  const draft = modelDraft.read();
  return draft ? showModelPanel(draft.model) : false;
}

// Le geste : crée la table des réponses (une colonne par question, dans le type que Form+ lui donne), le formulaire
// natif sur une page neuve, puis construit le formulaire de Form+ dessus SANS lien (comme « Construire le formulaire
// d'abord » : brouillon non publié, bandeau de rappel) et y met le titre, l'accueil et les questions du modèle.
// L'accord de créer FormPlus_Forms (un document neuf) se demande AVANT toute création : un refus ne laisse
// donc ni table ni page à moitié faites.
export async function createFormFromModel() {
  const model = findModel(currentModelId);
  const msg = $('model-msg');
  const btn = $('modelCreate');
  if (!model || !msg || isGrey(btn) || state.generating) return; // un seul clic à la fois (le bouton et la touche Entrée viennent ici tous les deux)
  const wanted = $('modelTable').value.trim();
  if (!wanted) { msg.innerHTML = `<span class="err">${I18n.t('form.model.needTable')}</span>`; return; }
  const lang = I18n.language;
  busy(btn, I18n.t('form.model.creating'));
  msg.textContent = I18n.t('form.model.creating');
  try {
    await ensureFormulairesTable();
    const columns = modelColumns(model, lang).map(c => ({ id: c.id, type: KIND_TO_GRIST_TYPE[c.kind] || 'Text', label: c.id.replace(/_/g, ' ') }));
    const before = await fetchMeta('_grist_Tables');
    const res = await grist.docApi.applyUserActions([['AddTable', wanted, columns]]);
    let tableId = res?.retValues?.[0]?.table_id;
    if (!tableId) {
      const after = await fetchMeta('_grist_Tables');
      tableId = after.tableId.find(t => !before.tableId.includes(t));
    }
    if (!tableId) throw new Error(I18n.t('form.editor.tableCreateFailed'));
    const tref = await getTableRef(tableId);
    const { sectionId, viewRef } = await createFormSectionOnNewPage(tref, tableId);
    await clearAutoFields(sectionId);
    await nameFormPage(viewRef, I18n.t('form.guide.pageName', { table: tableId }));
    await buildWithoutLink({ sourceVsId: sectionId, published: false, msgEl: msg, seed: () => seedFromModel(model, tableId, lang) });
    if (state.options?.sourceVsId !== sectionId || state.currentFormSection?.id !== state.options?.vsId) return; // la préparation n'a pas abouti : elle a dit pourquoi dans `msg`
    state.expandedId = null; // l'éditeur est déjà affiché sur l'onglet Questions par prepareForm
    modelDraft.clear(model.id); // le formulaire existe : le nom tapé a servi (consigne GFS 045)
    saveMsg($('import-msg'), !msg.querySelector('.err'), I18n.t('form.model.created', { name: pick(model.nom, lang), n: answerCount(model), table: tableId }));
  } catch (e) {
    msg.innerHTML = `<span class="err">${I18n.t('form.model.failed', { message: esc(e.message) })}</span>`;
  } finally {
    busy(btn, '');
  }
}

// Met dans le formulaire que Form+ est en train de construire (voir `seed`, prepareForm) le titre, le texte d'accueil, le
// message de fin et les questions du modèle, dans la langue de l'interface. N'enregistre rien : prepareForm le fait juste
// après, d'un seul coup (saveConfig relit les champs d'apparence et state.cfgQuestions).
async function seedFromModel(model, tableId, lang) {
  const questions = buildQuestions(model, lang, tableId, uid);
  for (const q of questions) {
    // Les colonnes viennent d'être créées avec ce nom et ce type : l'appel les retrouve (il ne crée une colonne que si
    // Grist en a changé le nom).
    if (q.writeCol) q.writeCol = await ensureFreeColumn(tableId, q.writeCol, q.kind);
  }
  state.cfgQuestions = questions;
  $('opt-title').value = pick(model.form.title, lang);
  $('opt-desc').value = pick(model.form.description, lang);
  $('opt-endmsg').value = pick(model.form.endMessage, lang);
}

// ───────────────────────── Éditeur : onglets Questions / Réponses / Paramètres ─────────────────────────
const EDITOR_TABS = { questions: 'tab-questions', responses: 'tab-responses', settings: 'tab-settings' };
// Les onglets du kit (consigne GFS 047) : flèches, Début et Fin, un seul arrêt de Tab. `data-i18n` les fait suivre un changement de langue comme le reste de la page.
const editorTabs = Components.tabs({
  label: I18n.t('form.tabs.label'),
  active: 'questions',
  tabs: Object.entries(EDITOR_TABS).map(([id, panel]) => ({ id, label: I18n.t(`form.tabs.${id}`), domId: `etab-${id}`, panel })),
  onChoose: (tab) => { if (tab !== state.editorTab) pickEditorTab(tab); },
});
editorTabs.element.dataset.i18nAria = 'form.tabs.label';
Object.keys(EDITOR_TABS).forEach((id) => {
  const el = editorTabs.element.querySelector(`#etab-${id}`);
  el.dataset.etab = id;
  el.dataset.i18n = `form.tabs.${id}`;
});
$('editor-tabs').append(editorTabs.element);
// Une partie des Paramètres repliée (`.set-part`, widget.html) s'ouvre quand un bouton y mène.
function openSettingsPart(id) { $(id).open = true; }
$('prefill-questions').addEventListener('click', () => pickEditorTab('questions'));
// L'onglet que la PERSONNE choisit : showConfig() n'écrasera plus ce choix.
function pickEditorTab(tab) {
  state.editorTabPicked = true;
  showEditorTab(tab);
}
export function showEditorTab(tab) {
  state.editorTab = tab;
  editorTabs.choose(tab);
  Object.entries(EDITOR_TABS).forEach(([t, id]) => $(id).classList.toggle('hidden', t !== tab));
  if (tab === 'responses') loadResponsesSummary();
  // Le logo est un éditeur d'image, monté par fillAppearanceFields : les chemins qui ouvrent l'éditeur sans la remplir
  // (lien collé après coup, « Construire d'abord ») le laissaient vide. Monté ici, à la première visite de Paramètres.
  if (tab === 'settings' && !$('opt-logo-host').firstChild) mountLogoEditor(state.options);
  // Générateur de lien prérempli (prefill-builder.js) : relit les champs natifs ouverts au préremplissage à chaque visite.
  if (tab === 'settings') loadPrefillBuilder();
}
// Un clic sur l'onglet DÉJÀ choisi le relit (les réponses, le générateur de lien), et vaut comme un choix ; le kit n'appelle `onChoose` que quand l'onglet change.
editorTabs.element.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-etab]');
  if (btn) pickEditorTab(btn.dataset.etab);
}, true);

// Synthèse lisible des réponses (V2 de la feuille de route, demandée par Antoine le 21 oct) :
// jusqu'à ce nombre de réponses les plus récentes sont reconstituées en clair, le reste reste
// derrière "voir la table" (jamais de pagination complète à maintenir ici, la grille Grist le
// fait déjà très bien).
const RESPONSES_PREVIEW_LIMIT = 10;

// Reconstitue le SENS d'une valeur brute (celle écrite par onSubmit, respond.js), plutôt que la
// forme technique qu'affiche la grille Grist telle quelle : un id de référence seul (Choix depuis
// une table), un tableau préfixé par son indicateur de type (ChoiceList/RefList/Pièces jointes),
// une Date/DateTime en secondes depuis l'epoch, une Échelle sans ses bornes. Retourne du HTML déjà
// échappé (jamais de texte brut), ou null si rien à afficher pour cette réponse.
// Limite connue de cet environnement (sans accès réseau à un vrai Grist, voir docs/01 et la note
// correspondante) : la forme exacte renvoyée par fetchMeta pour ChoiceList/RefList (ici supposée
// alignée sur ce qu'écrit déjà onSubmit, un tableau dont le premier élément est un indicateur à
// retirer) n'a pas pu être vérifiée contre un document réel — à confirmer par Antoine.
function formatResponseValue(q, raw, refLabelMaps) {
  if (raw == null || raw === '') return null;
  const locale = I18n.language === 'fr' ? 'fr-FR' : 'en-US';
  switch (q.kind) {
    case 'bool':
      return raw === true ? esc(I18n.t('form.respond.yes')) : esc(I18n.t('form.editor.responseNo'));
    case 'scale': {
      const bounds = (q.scaleLowLabel || q.scaleHighLabel) ? ` (${esc(q.scaleLowLabel || '')} → ${esc(q.scaleHighLabel || '')})` : '';
      return `${esc(raw)}/${esc(q.scaleMax ?? 5)}${bounds}`;
    }
    case 'ranking': {
      const items = String(raw).split(', ').filter(Boolean);
      return items.length ? items.map((it, i) => `${i + 1}. ${esc(it)}`).join(' · ') : null;
    }
    case 'date':
      return esc(new Date(Number(raw) * 1000).toLocaleDateString(locale));
    case 'datetime':
      return esc(new Date(Number(raw) * 1000).toLocaleString(locale));
    case 'choice': {
      // Référence Grist vide = l'entier 0, jamais null/'' (Grist, pas une convention FormPlus) :
      // sans ce cas à part, une question jamais répondue affichait "#0 (deleted since)" au lieu
      // du "—" de toutes les autres questions vides de cet écran (bug relevé le 4 nov 2026, audit
      // UI/UX de cette date) — 0 n'est l'id d'aucune vraie ligne, donc jamais une suppression.
      if (raw === 0) return null;
      const label = refLabelMaps.get(`${q.sourceTable}:${q.sourceCol}`)?.get(raw);
      return label != null ? esc(label) : `#${esc(raw)} ${esc(I18n.t('form.editor.responseRefDeleted'))}`;
    }
    case 'reflist': {
      if (!Array.isArray(raw)) return null;
      const map = refLabelMaps.get(`${q.sourceTable}:${q.sourceCol}`);
      const ids = raw.slice(1);
      return ids.length ? ids.map(id => (map?.get(id) != null ? esc(map.get(id)) : `#${esc(id)} ${esc(I18n.t('form.editor.responseRefDeleted'))}`)).join(', ') : null;
    }
    case 'multiselect': {
      if (!Array.isArray(raw)) return null;
      const items = raw.slice(1);
      return items.length ? items.map(esc).join(', ') : null;
    }
    case 'attachments':
    case 'signature': {
      if (!Array.isArray(raw)) return null;
      const n = raw.length - 1;
      return n > 0 ? esc(I18n.t('form.editor.responseAttachmentsCount', { n })) : null;
    }
    case 'map': {
      const [lat, lng] = String(raw).split(',').map(s => s.trim());
      if (!lat || !lng) return esc(raw);
      const url = `https://www.openstreetmap.org/?mlat=${encodeURIComponent(lat)}&mlon=${encodeURIComponent(lng)}#map=16/${encodeURIComponent(lat)}/${encodeURIComponent(lng)}`;
      return `${esc(raw)} — <a href="${esc(url)}" target="_blank" rel="noopener">${esc(I18n.t('form.editor.responseMapLink'))}</a>`;
    }
    default:
      return esc(raw);
  }
}

// Compte réel des réponses déjà enregistrées (fetchMeta renvoie des tableaux parallèles ;
// data.id est la liste des id de ligne, sa longueur est donc le nombre de réponses), puis la
// synthèse lisible des RESPONSES_PREVIEW_LIMIT dernières (voir formatResponseValue ci-dessus).
// Jamais de contenu décoratif : si la table n'est pas encore connue, l'onglet le dit plutôt que
// d'afficher un faux chiffre. Seules les questions écrivant dans la table principale sont reprises
// ici (une question "écrire ailleurs" reste dans sa propre table, jamais jointe automatiquement) ;
// ces tables secondaires sont nommées plutôt que silencieusement ignorées.
// Une lecture que Grist a refusée se retente sur place.
const retryButton = (run) => Components.button({ label: I18n.t('form.retry'), onClick: () => { run(); } });
export async function loadResponsesSummary() {
  const el = $('responses-summary');
  const emptyResponses = (text, action) => el.replaceChildren(Components.emptyState({ icon: iconNode(ICONS.table), title: I18n.t('form.responses.emptyTitle'), text, action }));
  if (!state.mainTableIdCache) { emptyResponses(I18n.t('form.editor.noFormLinkedYet')); return; }
  el.classList.remove('muted');
  el.textContent = I18n.t('form.loadingGeneric');
  try {
    const data = await fetchMeta(state.mainTableIdCache);
    const ids = data.id || [];
    const count = ids.length;
    if (!count) {
      emptyResponses(I18n.t('form.responses.emptyText', { table: state.mainTableIdCache }),
        Components.button({ label: I18n.t('form.responses.emptyBtn'), size: 'lg', onClick: () => { openSettingsPart('set-address'); pickEditorTab('settings'); } }));
      return;
    }
    const mainQuestions = state.cfgQuestions.filter(q => !LAYOUT_KINDS.has(q.kind) && (q.writeTable || state.mainTableIdCache) === state.mainTableIdCache);
    const secondaryTables = [...new Set(state.cfgQuestions.filter(q => !LAYOUT_KINDS.has(q.kind) && q.writeTable && q.writeTable !== state.mainTableIdCache).map(q => q.writeTable))];

    const refLabelMaps = new Map();
    for (const q of mainQuestions) {
      if (!TABLE_SOURCED_KINDS.has(q.kind) || !q.sourceTable || !q.sourceCol) continue;
      const key = `${q.sourceTable}:${q.sourceCol}`;
      if (refLabelMaps.has(key)) continue;
      try {
        const srcData = await fetchMeta(q.sourceTable);
        const map = new Map();
        (srcData.id || []).forEach((id, i) => map.set(id, srcData[q.sourceCol]?.[i]));
        refLabelMaps.set(key, map);
      } catch (e) { refLabelMaps.set(key, new Map()); }
    }

    const previewIds = ids.slice(-RESPONSES_PREVIEW_LIMIT).reverse();
    const cardsHtml = previewIds.map(id => {
      const rowIndex = ids.indexOf(id);
      // Toujours une ligne par question (même sans réponse, un tiret) : la même liste de questions
      // d'une carte à l'autre, plus facile à parcourir que des cartes dont la forme change selon ce
      // qui a été répondu.
      const rows = mainQuestions.map(q => {
        const html = formatResponseValue(q, data[q.writeCol]?.[rowIndex], refLabelMaps) ?? esc(I18n.t('form.editor.responseEmptyValue'));
        return `<div class="resp-row"><div class="resp-label">${esc(q.label)}</div><div class="resp-value">${html}</div></div>`;
      }).join('');
      return `<div class="resp-card"><div class="resp-card-title">${esc(I18n.t('form.editor.responseCardTitle', { n: id }))}</div>${rows}</div>`;
    }).join('');
    const moreHtml = count > RESPONSES_PREVIEW_LIMIT
      ? `<p class="muted">${I18n.t('form.editor.responsesMoreNotShown', { n: count - RESPONSES_PREVIEW_LIMIT })}</p>` : '';
    const secondaryHtml = secondaryTables.length
      ? `<p class="muted">${I18n.t('form.editor.responsesSecondaryNote', { tables: secondaryTables.map(esc).join(', ') })}</p>` : '';

    el.innerHTML = `<p>${I18n.t('form.editor.responsesCount', { n: count, table: esc(state.mainTableIdCache) })}</p>
      ${cardsHtml}${moreHtml}${secondaryHtml}
      <p class="muted">${I18n.t('form.editor.responsesHint')}</p>`;
  } catch (e) {
    el.innerHTML = `<span class="err">${I18n.t('form.editor.responsesReadError', { message: esc(e.message) })}</span>`;
    el.append(retryButton(loadResponsesSummary));
  }
}

// ───────────────────────── Liste des questions : une ligne par question, une seule carte dépliée à la fois ─────────────────────────

export function questionSummary(q) {
  const parts = [];
  if (q.kind === 'section') return q.description || '';
  if (q.kind === 'info') return 'Repliable';
  if (q.kind === 'choice') parts.push(`Depuis « ${q.sourceTable} »`);
  if (q.kind === 'select' || q.kind === 'multiselect' || q.kind === 'timeslot') parts.push(`${(q.choices || []).length} option(s)`);
  if (SINGLE_CHOICE_KINDS.has(q.kind) && q.displayMode === 'radio') parts.push('en radio');
  if (q.writeTable && q.writeTable !== state.mainTableIdCache) parts.push(`écrit dans « ${q.writeTable} »`);
  if (q.reservedTo?.length) parts.push(`réservée à ${q.reservedTo.length} destinataire(s)`);
  const cond = normalizeCondition(q.condition);
  if (cond?.rules?.length) {
    const joiner = cond.mode === 'any' ? ' ou ' : ' et ';
    const desc = cond.rules.map(r => {
      const src = state.cfgQuestions.find(x => x.id === r.questionId);
      return `« ${src ? src.label : '?'} » = « ${r.value} »`;
    }).join(joiner);
    parts.push(`si ${desc}`);
  }
  return parts.join(' · ');
}

// Une question = une ligne (titre, obligatoire, type). Un clic la déplie : son formulaire de réglages (renderCardBody) n'est
// construit qu'à ce moment-là, et une seule carte est ouverte à la fois (`state.expandedId`). Avant, toutes les cartes étaient
// toujours ouvertes : à 700 x 400, une seule question tenait à l'écran et « Ajouter une question » était 11 000 px plus bas
// (audit d'interface du 23 déc 2026, changement 1). La carte ouverte reste éditée sur place, sans bouton Enregistrer.
//
// Ce qu'une carte ne perd jamais en se repliant : une saisie que Form+ n'a pas pu enregistrer (question incomplète, refus de
// Grist) garde son formulaire tel quel, caché, et la ligne le dit (« À compléter », « Pas enregistré ») ; voir `releaseBody`.
const NEW_CARD = '__new__'; // la carte vierge ; une précédente encore en attente (enregistrement en cours, ou incomplète) s'appelle `__new__1`, `__new__2`…
const isDraftCard = (card) => String(card.dataset.id || '').startsWith(NEW_CARD);
const cardKeyOf = (card) => (card.dataset.nativeId != null ? `native:${card.dataset.nativeId}` : card.dataset.id);
const cardByKey = (key) => [...$('qlist').children].find(c => cardKeyOf(c) === key) || null;
const cardBodyOf = (card) => card.querySelector('.qcard-body');
const isCardOpen = (card) => card.classList.contains('open');

// La ligne de titre d'une carte. Ses morceaux ne sont jamais reconstruits, seulement réécrits (paintCardHead) : un clic dont
// l'appui et le relâché encadrent un enregistrement serait perdu si l'élément visé avait été remplacé entre les deux.
function cardHeadToggleHtml(bodyId, extra = '') {
  return `<button type="button" class="qcard-toggle" aria-expanded="false" aria-controls="${bodyId}">
        <span class="qcard-ico" aria-hidden="true"></span>
        <span class="qcard-title"></span>
        <span class="qcard-req hidden" title="${esc(I18n.t('form.editor.requiredFlag'))}">${ICONS.star}<span class="visually-hidden">${I18n.t('form.editor.requiredFlag')}</span></span>
        <span class="qcard-flag hidden"></span>
        <span class="qcard-cond hidden" title="${esc(I18n.t('form.editor.conditionFlag'))}">${ICONS.branch}<span class="visually-hidden">${I18n.t('form.editor.conditionFlag')}</span></span>
        ${extra || '<span class="qcard-kind"></span>'}
        <span class="qcard-fold">${I18n.t('form.editor.foldCard')}</span>
        <span class="qcard-chevron" aria-hidden="true">${ICONS.chevronDown}</span>
      </button>`;
}

export function cardShell(q) {
  const id = q ? q.id : NEW_CARD;
  return `<div class="qcard${q ? '' : ' qcard-new'}" data-id="${id}" data-kind="${q ? q.kind : ''}">
    <div class="qcard-head">
      <span class="qgrip" draggable="true" title="${esc(I18n.t('form.editor.dragToReorder'))}">${ICONS.grip}</span>
      <span class="qcard-new-flag">${ICONS.plus}<span>${I18n.t('form.editor.newQuestionFlag')}</span></span>
      <div class="qcard-order">
        <button type="button" class="gf-btn gf-btn-sm gf-btn-quiet icon-btn" data-move="up" title="${esc(I18n.t('form.editor.moveUp'))}">${ICONS.arrowUp}</button>
        <button type="button" class="gf-btn gf-btn-sm gf-btn-quiet icon-btn" data-move="down" title="${esc(I18n.t('form.editor.moveDown'))}">${ICONS.arrowDown}</button>
      </div>
      ${cardHeadToggleHtml(`qcard-body-${id}`)}
    </div>
    <div class="qcard-body hidden" id="qcard-body-${id}"></div>
  </div>`;
}

function questionCard(q) {
  const tpl = document.createElement('template');
  tpl.innerHTML = cardShell(q);
  const card = tpl.content.firstElementChild;
  paintCardHead(card);
  return card;
}

// Écrit dans la ligne ce que la question vaut maintenant (dernier enregistrement), ou, pour une question pas encore créée, ce
// qui est tapé dans sa carte.
function paintCardHead(card) {
  if (card.dataset.nativeId != null) return;
  const body = cardBodyOf(card);
  const id = card.dataset.id;
  const draft = isDraftCard(card);
  const q = draft
    ? { label: body.querySelector('.qf-label')?.value.trim(), kind: body.querySelector('.qtype-opt.active')?.dataset.kind || 'text', required: !!body.querySelector('.qf-required')?.checked }
    : state.cfgQuestions.find(x => x.id === id);
  if (!q) return;
  const part = (sel) => card.querySelector(`.qcard-head ${sel}`);
  const label = q.label || I18n.t(draft ? 'form.editor.newQuestionFlag' : 'form.editor.untitledQuestion');
  if (card.dataset.kind !== q.kind || !part('.qcard-ico').firstChild) part('.qcard-ico').innerHTML = (KINDS.find(k => k.id === q.kind) || KINDS[0]).icon;
  card.dataset.kind = q.kind;
  part('.qcard-title').textContent = label;
  part('.qcard-title').title = label;
  part('.qcard-kind').textContent = kindLabel(q.kind);
  part('.qcard-req').classList.toggle('hidden', !q.required || LAYOUT_KINDS.has(q.kind));
  part('.qcard-cond').classList.toggle('hidden', !normalizeCondition(q.condition)?.rules?.length);
  part('.qcard-flag').classList.toggle('hidden', !body._issue);
  part('.qcard-flag').textContent = body._issue ? I18n.t(body._issue === 'refused' ? 'form.editor.notSavedFlag' : 'form.editor.incompleteFlag') : '';
}

// Une carte change d'identifiant (carte vierge mise de côté, ou devenue une vraie question) : ceux de la page qui en dérivent suivent.
function renameCard(card, id) {
  const old = card.dataset.id;
  for (const el of card.querySelectorAll('[id], [for], [aria-controls]')) {
    for (const attr of ['id', 'for', 'aria-controls']) {
      const v = el.getAttribute(attr);
      if (v && v.endsWith(old)) el.setAttribute(attr, v.slice(0, -old.length) + id);
    }
  }
  if (state.expandedId === old) state.expandedId = id;
  card.dataset.id = id;
}

function markCardOpen(card, open) {
  card.classList.toggle('open', open);
  card.querySelector('.qcard-toggle').setAttribute('aria-expanded', String(open));
  cardBodyOf(card).classList.toggle('hidden', !open);
}

// Construit le formulaire de réglages d'une carte, une seule fois. Un échec (environnement inhabituel) ne fait jamais planter la liste.
function fillCardBody(card) {
  const body = cardBodyOf(card);
  if (card.dataset.nativeId != null) return Promise.resolve();
  return body._filled || buildCardBody(card.dataset.id, body);
}

// Les champs s'affichent avant que la carte sache enregistrer (listes de tables et de colonnes lues dans Grist, parfois lentement) : ce qui
// est tapé puis quitté pendant ce temps s'enregistre dès qu'elle le sait, et `_settled` attend jusque-là - sinon replier la carte le perdait.
function buildCardBody(id, body) {
  const waiting = async () => { await body._filled; if (body._settled !== waiting) await body._settled(); };
  body._settled = waiting;
  // `_touched` : la personne y a fait quelque chose (une carte vierge à laquelle personne n'a touché ne crée jamais de question, ni de colonne).
  // `_dirty` : elle y a fait quelque chose depuis le dernier enregistrement ; replier la carte l'écrit même si aucun champ n'avait le focus.
  body._touched = false;
  const mark = (sel) => (e) => { if (!sel || e.target.closest(sel)) { body._touched = true; body._dirty = true; } };
  ['input', 'change'].forEach(evt => body.addEventListener(evt, mark()));
  body.addEventListener('click', mark('.qtype-opt, .qf-display-btn, .qf-cond-remove, .qf-cond-mode-btn'));
  body.addEventListener('mousedown', mark('.combo-opt'));
  body._filled = renderCardBody(id, body).catch(() => {}).then(() => {
    if (body._dirty && body._saveNow && !body.contains(document.activeElement)) body._saveNow();
  });
  return body._filled;
}

function openCard(card) {
  const key = cardKeyOf(card);
  const other = state.expandedId && state.expandedId !== key ? cardByKey(state.expandedId) : null;
  state.expandedId = key;
  if (other) foldCard(other);
  markCardOpen(card, true);
  return fillCardBody(card);
}

async function foldCard(card) {
  const body = cardBodyOf(card);
  if (state.expandedId === cardKeyOf(card)) state.expandedId = null;
  markCardOpen(card, false);
  if (card.dataset.nativeId != null) return;
  if (isDraftCard(card) && !body._touched) { // restée vierge : rien à garder
    body._gone = true;
    const focused = card.contains(document.activeElement);
    card.remove();
    syncCardOrder();
    if (focused) $('qadd').focus({ preventScroll: true });
    return;
  }
  await body._settled?.(); // quitter la carte vient de lancer son enregistrement (wireCardFooter)
  releaseBody(card, body);
}

// Une carte repliée rend son formulaire (il se reconstruira depuis la question enregistrée, conditions des autres questions
// comprises), sauf s'il porte encore une saisie que rien d'autre ne garde.
function releaseBody(card, body) {
  paintCardHead(card);
  if (isCardOpen(card) || cardBodyOf(card) !== body || body._issue) return;
  body.replaceWith(body.cloneNode(false)); // sans contenu, ni écouteurs, ni rien de ce que la carte y avait posé
}

// Déplie ou replie depuis la ligne elle-même : la ligne cliquée reste sous le pointeur, même quand la carte ouverte juste
// au-dessus se replie en même temps ; puis ce qui s'ouvre se montre en entier s'il tient à l'écran.
function toggleCard(card) {
  const top = card.getBoundingClientRect().top;
  const opened = isCardOpen(card) ? foldCard(card) && null : openCard(card);
  const shift = card.getBoundingClientRect().top - top;
  if (shift) window.scrollBy(0, shift);
  opened?.then(() => { if (isCardOpen(card)) card.scrollIntoView({ block: 'nearest' }); });
}

// Remet les cartes dans l'ordre des questions (les cartes pas encore créées restent en bas), avec leurs flèches (éteintes aux
// deux bouts) et le texte de la liste vide.
function syncCardOrder() {
  const list = $('qlist');
  const total = state.cfgQuestions.length;
  let next = list.querySelector('.qcard:not(.qcard-native)');
  state.cfgQuestions.forEach((q, i) => {
    const card = cardByKey(q.id);
    if (!card) return;
    while (next && next !== card && isDraftCard(next) && !next.contains(document.activeElement)) {
      const draft = next;
      next = next.nextElementSibling;
      list.append(draft);
    }
    if (next === card) next = card.nextElementSibling; else list.insertBefore(card, next);
    grey(card.querySelector('[data-move="up"]'), i === 0 ? I18n.t('form.editor.alreadyFirst') : '');
    grey(card.querySelector('[data-move="down"]'), i === total - 1 ? I18n.t('form.editor.alreadyLast') : '');
  });
  showEmptyList();
}

// Aucune ligne du tout (ni question, ni champ natif) : l'écran vide du kit, au-dessus d'« Ajouter une question » qui est son bouton.
function showEmptyList() {
  const el = $('qlist-empty');
  const empty = !$('qlist').querySelector('.qcard');
  el.classList.toggle('hidden', !empty);
  if (empty) el.replaceChildren(Components.emptyState({ icon: iconNode(ICONS.list), title: I18n.t('form.questions.emptyTitle'), text: I18n.t('form.questions.emptyText') }));
}

// Redessine toute la liste depuis `state.cfgQuestions`. Une carte qui porte une saisie pas enregistrée (y compris une question
// neuve restée incomplète) est gardée telle quelle, sauf `reset` : un autre formulaire s'ouvre, ou celui-ci est relu.
export function renderQuestionList({ reset = false } = {}) {
  const list = $('qlist');
  if (reset) {
    list.querySelectorAll('.qcard-body').forEach(b => { b._gone = true; }); // ce qui attendait est déjà écrit (saveEditorBeforeLeaving) ; ces cartes ne sont plus celles du formulaire affiché
  }
  const cards = state.cfgQuestions.map(q => {
    const old = reset ? null : cardByKey(q.id);
    const card = old && cardBodyOf(old)._issue ? old : questionCard(q);
    paintCardHead(card);
    return card;
  });
  if (!reset) cards.push(...[...list.children].filter(isDraftCard));
  // Les champs natifs se relisent dans Grist (renderNativeFieldCards) : ceux du même formulaire restent affichés en attendant,
  // sinon la liste entière sautait de leur hauteur à chaque redessin.
  const natives = !reset && state.currentLink?.vsId != null && list.dataset.nativeOf === String(state.currentLink.vsId)
    ? [...list.querySelectorAll('.qcard-native')] : [];
  list.replaceChildren(...natives, ...cards);
  syncCardOrder();
  const open = state.expandedId ? cardByKey(state.expandedId) : null;
  if (open) openCard(open);
  else if (state.expandedId && !String(state.expandedId).startsWith('native:')) state.expandedId = null; // question d'un autre formulaire, ou supprimée
  renderNativeFieldCards(list);
}

$('qlist').addEventListener('click', (e) => {
  const card = e.target.closest('.qcard');
  if (!card) return;
  const moveEl = e.target.closest('[data-move]');
  if (moveEl) { e.stopPropagation(); moveQuestion(card.dataset.id, moveEl.dataset.move); return; }
  if (e.target.closest('.qcard-toggle')) toggleCard(card);
});

// Glisser-déposer pour réordonner, en plus des flèches (gardées pour le clavier et les lecteurs
// d'écran, jamais retirées : le glisser-déposer seul n'est pas accessible à tout le monde).
$('qlist').addEventListener('dragstart', (e) => {
  const grip = e.target.closest('.qgrip');
  if (!grip) { e.preventDefault(); return; }
  state.dragQId = grip.closest('.qcard').dataset.id;
  e.dataTransfer.effectAllowed = 'move';
});
$('qlist').addEventListener('dragover', (e) => {
  if (!state.dragQId) return;
  e.preventDefault();
  const card = e.target.closest('.qcard');
  if (!card || card.dataset.id === state.dragQId) return;
  $('qlist').querySelectorAll('.qcard.drag-over').forEach(c => c.classList.remove('drag-over'));
  card.classList.add('drag-over');
});
$('qlist').addEventListener('dragleave', (e) => { e.target.closest('.qcard')?.classList.remove('drag-over'); });
$('qlist').addEventListener('dragend', () => { state.dragQId = null; $('qlist').querySelectorAll('.qcard.drag-over').forEach(c => c.classList.remove('drag-over')); });
$('qlist').addEventListener('drop', async (e) => {
  e.preventDefault();
  const card = e.target.closest('.qcard');
  $('qlist').querySelectorAll('.qcard.drag-over').forEach(c => c.classList.remove('drag-over'));
  const fromId = state.dragQId; state.dragQId = null;
  if (!card || !fromId || card.dataset.id === fromId) return;
  const fromIdx = state.cfgQuestions.findIndex(q => q.id === fromId);
  const toIdx = state.cfgQuestions.findIndex(q => q.id === card.dataset.id);
  if (fromIdx < 0 || toIdx < 0) return;
  const [moved] = state.cfgQuestions.splice(fromIdx, 1);
  state.cfgQuestions.splice(toIdx, 0, moved);
  // Les cartes changent de place, elles ne sont pas refaites : celle qui est ouverte garde ce qu'on y tape.
  const dragged = cardByKey(fromId);
  if (dragged) card[fromIdx < toIdx ? 'after' : 'before'](dragged);
  syncCardOrder();
  await saveConfig(state.options.publicUrl, state.options.viewRef);
});

// « Ajouter une question » : la carte vierge s'ouvre tout de suite, sans attendre l'enregistrement de la précédente (que quitter
// cette carte vient de lancer). Celle-ci suit son cours : elle devient une question, ou se replie avec « À compléter ». Une carte
// vierge à laquelle personne n'a touché ressert.
let draftCount = 0;
$('qadd').addEventListener('click', () => {
  let card = cardByKey(NEW_CARD);
  if (card && cardBodyOf(card)._touched) { renameCard(card, `${NEW_CARD}${++draftCount}`); card = null; }
  if (!card) {
    card = questionCard(null);
    $('qlist').append(card);
    $('qlist-empty').classList.add('hidden');
  }
  openCard(card);
  card.scrollIntoView({ block: 'nearest' });
  // Le corps de la carte se peuple de façon asynchrone (renderCardBody) : le champ titre n'existe
  // pas encore au moment de ce clic, d'où cette attente courte avant de lui donner le focus —
  // pouvoir taper le titre tout de suite est le principal geste attendu juste après "Ajouter une
  // question" en édition directe.
  let tries = 0;
  const tryFocus = () => {
    const label = card.querySelector('.qf-label');
    if (label) { if (isCardOpen(card)) { label.focus({ preventScroll: true }); card.scrollIntoView({ block: 'nearest' }); } return; }
    if (++tries < 20) setTimeout(tryFocus, 50);
  };
  tryFocus();
});
$('qreset').addEventListener('click', resetQuestions);

export async function moveQuestion(id, dir) {
  const i = state.cfgQuestions.findIndex(q => q.id === id);
  const j = dir === 'up' ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= state.cfgQuestions.length) return;
  const neighbour = cardByKey(state.cfgQuestions[j].id);
  [state.cfgQuestions[i], state.cfgQuestions[j]] = [state.cfgQuestions[j], state.cfgQuestions[i]];
  const card = cardByKey(id);
  if (card && neighbour) {
    // C'est la voisine qui passe de l'autre côté : la carte déplacée garde le focus (clavier) et ce qu'on y tape, et la page
    // défile d'autant pour que la flèche reste sous le pointeur, prête pour un autre clic.
    const top = card.getBoundingClientRect().top;
    card[dir === 'up' ? 'after' : 'before'](neighbour);
    syncCardOrder();
    window.scrollBy(0, card.getBoundingClientRect().top - top);
    const arrow = card.querySelector(`[data-move="${dir}"]`);
    if (isGrey(arrow)) card.querySelector(`[data-move="${dir === 'up' ? 'down' : 'up'}"]`).focus({ preventScroll: true });
  }
  await saveConfig(state.options.publicUrl, state.options.viewRef);
}

// Questions utilisables comme SOURCE d'une condition d'affichage : tous les types qui
// collectent une réponse comparable (pas les blocs de mise en page, pas les pièces jointes —
// un fichier n'a pas de valeur à comparer). Longtemps limité à choice/select seulement (écart
// fonctionnel relevé par l'audit du 21 sept 2026) : Oui/non, Nombre, Texte, Texte long et Choix
// multiples peuvent désormais aussi déclencher une condition — voir refreshRuleValue plus bas
// pour la façon dont chaque type propose ses valeurs, et conditionMet (respond.js) pour la
// comparaison à l'affichage (singleValueOf gère Oui/non, Choix multiples se compare par
// inclusion plutôt que par égalité stricte).
export function conditionSourceCandidates(excludeId) {
  return state.cfgQuestions.filter(q => !LAYOUT_KINDS.has(q.kind) && !NON_COMPARABLE_KINDS.has(q.kind) && q.id !== excludeId);
}

// Combobox de recherche, remplace un <select> pour les listes de tables/colonnes qui peuvent
// être longues. Filtre en tapant, ferme au clic extérieur, aucune dépendance externe.
export function mountCombo(host, placeholder) {
  host.innerHTML = `<div class="combo"><input type="text" class="combo-input" placeholder="${esc(placeholder || I18n.t('form.editor.searchPlaceholder'))}" autocomplete="off"><div class="combo-list hidden"></div></div>`;
  const input = host.querySelector('.combo-input');
  const listEl = host.querySelector('.combo-list');
  let items = [];
  let value = '';
  let onChangeCb = null;
  function renderOptions(filter) {
    const f = (filter || '').toLowerCase();
    const filtered = items.filter(it => it.label.toLowerCase().includes(f));
    listEl.innerHTML = filtered.length
      ? filtered.map(it => `<div class="combo-opt" data-value="${esc(it.value)}">${esc(it.label)}</div>`).join('')
      : `<div class="combo-empty">${I18n.t('form.editor.noResults')}</div>`;
  }
  input.addEventListener('focus', () => { renderOptions(''); listEl.classList.remove('hidden'); });
  input.addEventListener('input', () => { renderOptions(input.value); listEl.classList.remove('hidden'); });
  input.addEventListener('blur', () => setTimeout(() => listEl.classList.add('hidden'), 150));
  // Échap ferme la liste (audit du 23 déc 2026 : elle restait ouverte), le focus reste dans le champ ; un clic dans le champ déjà actif la rouvre
  // (le focus ne change pas, donc 'focus' ne se redéclenche pas). Seul le premier Échap est pris : s'il n'y a plus de liste ouverte, il passe à qui l'attend.
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || listEl.classList.contains('hidden')) return;
    e.preventDefault(); e.stopPropagation();
    listEl.classList.add('hidden');
  });
  input.addEventListener('click', () => { if (listEl.classList.contains('hidden')) { renderOptions(''); listEl.classList.remove('hidden'); } });
  listEl.addEventListener('mousedown', (e) => {
    const opt = e.target.closest('.combo-opt');
    if (!opt) return;
    e.preventDefault();
    value = opt.dataset.value;
    const found = items.find(it => String(it.value) === value);
    input.value = found ? found.label : value;
    listEl.classList.add('hidden');
    if (onChangeCb) onChangeCb(value);
  });
  return {
    setOptions(newItems, selected) {
      items = newItems;
      if (selected != null && items.find(it => String(it.value) === String(selected))) {
        value = String(selected);
        input.value = items.find(it => String(it.value) === value).label;
      } else {
        value = ''; input.value = '';
      }
    },
    get value() { return value; },
    // Texte tapé sans correspondance choisie dans la liste (value reste vide dans ce cas, voir
    // mousedown ci-dessus) : utilisé par la colonne de destination pour nommer une colonne à
    // créer automatiquement plutôt que de bloquer l'enregistrement (ensureFreeColumn).
    get rawText() { return input.value.trim(); },
    onChange(cb) { onChangeCb = cb; },
  };
}

// Image attachée à la description d'une question (ou d'un bloc section/info) : un bloc à part,
// jamais incrustée dans le texte (voir image-block.js). Deux sources, l'édition directe
// (collage/presse-papiers) et une pièce jointe déjà présente dans une table du document — jamais
// les deux formes à la fois, l'une masque l'autre selon qu'une image est déjà choisie ou non.
function imageEditorHtml(image, { sizes = true } = {}) {
  const hasImage = !!safeImageDataUrl(image?.dataUrl); // jamais autre chose qu'une data: URL d'image en src, même relue de la table
  return `
    <div class="qf-image-editor">
      <div class="qf-image-preview ${hasImage ? '' : 'hidden'}">
        <img class="qf-image-thumb" src="${hasImage ? image.dataUrl : ''}" alt="">
        ${sizes ? `<div class="seg qf-image-size">
          ${IMAGE_WIDTH_PRESETS.map(w => `<button type="button" class="seg-btn qf-image-size-btn${(image?.width || IMAGE_DEFAULT_WIDTH) === w ? ' active' : ''}" data-w="${w}">${I18n.t(`form.editor.imageSize.${w}`)}</button>`).join('')}
        </div>` : ''}
        <button type="button" class="gf-btn gf-btn-sm gf-btn-quiet icon-btn danger qf-image-remove" title="${esc(I18n.t('form.editor.imageRemoveTitle'))}">${ICONS.trash}</button>
      </div>
      <div class="qf-image-actions ${hasImage ? 'hidden' : ''}">
        <button type="button" class="gf-btn gf-btn-sm gf-btn-quiet qf-image-paste">${ICONS.image}<span>${I18n.t('form.editor.imagePasteBtn')}</span></button>
        <button type="button" class="gf-btn gf-btn-sm gf-btn-quiet qf-image-pick">${ICONS.paperclip}<span>${I18n.t('form.editor.imagePickBtn')}</span></button>
      </div>
      <p class="qf-image-msg muted"></p>
      <div class="qf-image-picker hidden">
        <div class="qf-image-picker-row"><label class="qf-field-label">${I18n.t('form.editor.imagePickTableLabel')}</label><div class="combo-host" data-img-combo="imgTable"></div></div>
        <div class="qf-image-picker-row"><label class="qf-field-label">${I18n.t('form.editor.imagePickColLabel')}</label><div class="combo-host" data-img-combo="imgCol"></div></div>
        <div class="qf-image-picker-files"></div>
        <button type="button" class="gf-btn gf-btn-sm qf-cancel qf-image-picker-cancel">${I18n.t('kit.cancel')}</button>
      </div>
    </div>`;
}

// Câblée après wireCardFooter (body._autoSave y est posé) : une image ajoutée/retirée/redimen-
// sionnée s'enregistre tout de suite, comme les autres actions explicites de la carte (bascule de
// type, obligatoire) — jamais au focusout, qui n'a aucun sens pour des boutons.
function wireImageEditor(body, q, tableItems, { logo = false } = {}) {
  let image = q?.image || null;
  // Le logo ne porte que sa data: URL (pas de largeur), et se réduit autrement (512 px, PNG gardé).
  const convert = logo ? LOGO_IMAGE_OPTIONS : undefined;
  const newImage = (dataUrl) => (logo ? { dataUrl } : { dataUrl, width: IMAGE_DEFAULT_WIDTH });
  body.getImage = () => image;
  const msg = body.querySelector('.qf-image-msg');
  const preview = body.querySelector('.qf-image-preview');
  const actions = body.querySelector('.qf-image-actions');
  const thumb = body.querySelector('.qf-image-thumb');
  const picker = body.querySelector('.qf-image-picker');

  const setImage = (next) => {
    image = next;
    msg.textContent = '';
    preview.classList.toggle('hidden', !image);
    actions.classList.toggle('hidden', !!image);
    if (image) {
      thumb.src = image.dataUrl;
      markChoice(body.querySelectorAll('.qf-image-size-btn'), b => Number(b.dataset.w) === image.width);
    }
    body._autoSave?.();
  };

  body.querySelectorAll('.qf-image-size-btn').forEach(b => b.addEventListener('click', () => {
    if (!image) return;
    setImage({ ...image, width: Number(b.dataset.w) });
  }));
  body.querySelector('.qf-image-remove').addEventListener('click', () => setImage(null));

  const pasteBtn = body.querySelector('.qf-image-paste');
  async function handleImageBlob(blob) {
    msg.textContent = I18n.t('form.editor.imageProcessing');
    try {
      setImage(newImage(await blobToResizedDataUrl(blob, convert)));
    } catch (e) {
      msg.innerHTML = `<span class="err">${I18n.t('form.editor.imageTooLarge')}</span>`;
    }
  }
  pasteBtn.addEventListener('click', async () => {
    try {
      const items = await navigator.clipboard.read();
      const item = items.find(it => it.types.some(t => t.startsWith('image/')));
      if (!item) { msg.textContent = I18n.t('form.editor.imageNoneInClipboard'); return; }
      await handleImageBlob(await item.getType(item.types.find(t => t.startsWith('image/'))));
    } catch (e) {
      msg.textContent = I18n.t('form.editor.imagePasteDenied');
      pasteBtn.focus();
    }
  });
  pasteBtn.addEventListener('paste', (e) => {
    const item = [...(e.clipboardData?.items || [])].find(it => it.type.startsWith('image/'));
    if (item) { e.preventDefault(); handleImageBlob(item.getAsFile()); }
  });

  // Choisir une pièce jointe déjà présente dans une table du document : table -> colonne (filtrée
  // aux colonnes "Pièces jointes") -> liste à plat de chaque pièce jointe trouvée (une ligne peut
  // en contenir plusieurs), plutôt qu'un 3e combo "ligne" puis un choix dans la ligne — un clic de
  // moins pour le cas courant (une seule pièce jointe par ligne).
  const pickBtn = body.querySelector('.qf-image-pick');
  const filesHost = body.querySelector('.qf-image-picker-files');
  const pickerCombos = {};
  body.querySelectorAll('.qf-image-picker [data-img-combo]').forEach(host => { pickerCombos[host.dataset.imgCombo] = mountCombo(host); });

  async function refreshImgCols() {
    filesHost.innerHTML = '';
    if (!pickerCombos.imgTable.value) { pickerCombos.imgCol.setOptions([]); return; }
    const cols = await getAttachmentColumns(pickerCombos.imgTable.value);
    pickerCombos.imgCol.setOptions(cols.map(c => ({ value: c, label: c })));
  }
  async function refreshImgFiles() {
    filesHost.innerHTML = '';
    if (!pickerCombos.imgTable.value || !pickerCombos.imgCol.value) return;
    const data = await fetchMeta(pickerCombos.imgTable.value);
    const col = pickerCombos.imgCol.value;
    const pairs = [];
    (data.id || []).forEach((rowId, i) => parseAttachmentList(data[col]?.[i]).forEach(attId => pairs.push({ rowId, attId })));
    if (!pairs.length) { filesHost.innerHTML = `<p class="muted">${I18n.t('form.editor.imagePickNoFiles')}</p>`; return; }
    const names = await fetchAttachmentFileNames(pairs.map(p => p.attId));
    filesHost.innerHTML = pairs.map(p => `<button type="button" class="combo-opt qf-image-file-btn" data-att="${p.attId}">${esc(I18n.t('form.editor.imagePickRowPrefix', { n: p.rowId }))} — ${esc(names[p.attId])}</button>`).join('');
    filesHost.querySelectorAll('.qf-image-file-btn').forEach(b => b.addEventListener('click', async () => {
      msg.textContent = I18n.t('form.editor.imageProcessing');
      picker.classList.add('hidden');
      try {
        setImage(newImage(await downloadAttachmentAsDataUrl(Number(b.dataset.att), convert)));
      } catch (e) {
        msg.innerHTML = `<span class="err">${esc(I18n.t('form.editor.imageDownloadError', { message: e.message }))}</span>`;
      }
    }));
  }
  pickerCombos.imgTable.setOptions(tableItems);
  pickerCombos.imgTable.onChange(async () => { await refreshImgCols(); await refreshImgFiles(); });
  pickerCombos.imgCol.onChange(refreshImgFiles);

  pickBtn.addEventListener('click', () => picker.classList.toggle('hidden'));
  body.querySelector('.qf-image-picker-cancel').addEventListener('click', () => picker.classList.add('hidden'));
}

// Bascule de type (pastille + popover d'icônes) et mode d'affichage radio/dropdown des questions
// à choix : les deux se recoupent (SINGLE_CHOICE_KINDS) et ne dépendent que du DOM de la carte,
// jamais de `q` après leur mise en place initiale — aucune valeur à faire remonter à l'appelant.
function wireKindSelector(body, kind, displayMode) {
  const setKind = (k) => {
    const layout = LAYOUT_KINDS.has(k);
    const kindDef = KINDS.find(x => x.id === k) || KINDS[0];
    body.querySelector('.qtype-pill-icon').innerHTML = kindDef.icon;
    body.querySelector('.qtype-pill-label').textContent = kindLabel(kindDef.id);
    markChoice(body.querySelectorAll('.qtype-opt'), b => b.dataset.kind === k);
    body.querySelector('.qf-choice-fields').classList.toggle('hidden', !TABLE_SOURCED_KINDS.has(k));
    body.querySelector('.qf-fixed-options').classList.toggle('hidden', !FIXED_LIST_KINDS.has(k));
    body.querySelector('.qf-other-option').classList.toggle('hidden', k !== 'select' && k !== 'multiselect');
    body.querySelector('.qf-display-mode').classList.toggle('hidden', !SINGLE_CHOICE_KINDS.has(k));
    body.querySelector('.qf-scale-fields').classList.toggle('hidden', k !== 'scale');
    // "Choix depuis une table"/"Liste de références" gèrent leur propre colonne (référence
    // cachée, voir ensureChoiceField/ensureRefListField) : pas de "colonne de destination" à
    // choisir, mais la table de destination reste réglable (écart fonctionnel corrigé le 29 sept
    // 2026 : ce type ne pouvait jamais écrire ailleurs que la table principale, sans que
    // l'interface ne le signale).
    body.querySelector('.qf-text-fields').classList.toggle('hidden', layout);
    body.querySelector('.qf-write-col-field').classList.toggle('hidden', TABLE_SOURCED_KINDS.has(k));
    body.querySelector('.qf-choice-table-hint').classList.toggle('hidden', !TABLE_SOURCED_KINDS.has(k));
    body.querySelector('.qf-attachments-hint').classList.toggle('hidden', k !== 'attachments');
    body.querySelector('.qf-capture-option').classList.toggle('hidden', k !== 'attachments');
    body.querySelector('.qf-signature-hint').classList.toggle('hidden', k !== 'signature');
    body.querySelector('.qf-map-hint').classList.toggle('hidden', k !== 'map');
    // Préremplissage par le lien : seulement pour les types qui ont une valeur simple à écrire dans une adresse (prefill.js).
    const urlOk = PREFILLABLE_KINDS.has(k);
    body.querySelector('.qf-url-option')?.classList.toggle('hidden', !urlOk);
    body.querySelector('.qf-url-fields')?.classList.toggle('hidden', !urlOk || !body.querySelector('.qf-accept-url')?.checked);
    body.querySelector('.qf-required-row').classList.toggle('hidden', layout);
    body.querySelector('.qf-desc-label-short').classList.toggle('hidden', k === 'info');
    body.querySelector('.qf-desc').classList.toggle('hidden', k === 'info');
    body.querySelector('.qf-desc-label-long').classList.toggle('hidden', k !== 'info');
    body.querySelector('.qf-desc-long').classList.toggle('hidden', k !== 'info');
  };
  setKind(kind);

  // Le type de la question : un bouton (icône et nom du type actuel) ouvre la liste des types, chacun avec son nom (audit du 23 déc 2026 : les icônes seules se
  // devinaient mal). Elle reste dans le DOM, juste masquée : les tests hors-ligne cliquent directement sur [data-kind], qu'elle soit ouverte ou non.
  const typePillWrap = body.querySelector('.qtype-pill-wrap');
  const typePopover = body.querySelector('.qtype-popover');
  const typePill = body.querySelector('.qtype-pill');
  const typeOpts = [...body.querySelectorAll('.qtype-opt')];
  if (!mapFeatureEnabled() && kind !== 'map') grey(typeOpts.find(b => b.dataset.kind === 'map'), I18n.t('form.editor.mapDisabledTitle'));
  const openTypes = (open) => {
    typePopover.classList.toggle('hidden', !open);
    typePill.setAttribute('aria-expanded', String(open));
    if (open) typePopover.scrollIntoView({ block: 'nearest' }); // ouverte en bas de l'écran, la liste passerait dessous
  };
  typePill.addEventListener('click', () => openTypes(typePopover.classList.contains('hidden')));
  typePillWrap.addEventListener('focusout', (e) => {
    if (!typePillWrap.contains(e.relatedTarget)) openTypes(false);
  });
  typePillWrap.addEventListener('keydown', (e) => {
    if (typePopover.classList.contains('hidden')) {
      if (e.key !== 'ArrowDown') return;
      openTypes(true);
      typeOpts.find(b => b.classList.contains('active')).focus();
    } else if (e.key === 'Escape') {
      openTypes(false);
      typePill.focus();
    } else {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      const at = typeOpts.indexOf(document.activeElement);
      const next = at < 0 ? typeOpts.findIndex(b => b.classList.contains('active')) : (at + step + typeOpts.length) % typeOpts.length;
      typeOpts[next].focus();
    }
    e.preventDefault();
  });
  typeOpts.forEach(b => b.addEventListener('click', () => {
    setKind(b.dataset.kind);
    const hadFocus = typePopover.contains(document.activeElement);
    openTypes(false);
    if (hadFocus) typePill.focus({ preventScroll: true }); // le bouton cliqué vient de disparaître : le clavier reprend là où la liste s'est ouverte
  }));

  const setDisplay = (d) => markChoice(body.querySelectorAll('.qf-display-btn'), b => b.dataset.display === d);
  setDisplay(displayMode);
  body.querySelectorAll('.qf-display-btn').forEach(b => b.addEventListener('click', () => setDisplay(b.dataset.display)));
}

// Comboboxes table/colonne source (question "choix") et table/colonne de destination (tous les
// autres types, sauf mise en page) : même forme des deux côtés (setOptions puis un refresh async
// rebranché sur onChange), jamais d'autre état à faire remonter à l'appelant que le DOM des combos
// eux-mêmes (relu directement par saveQuestionFromCard via `combos`).
async function wireSourceAndWriteCombos(body, q, tableItems, combos) {
  combos.srcTable.setOptions(tableItems, q?.sourceTable);
  async function refreshSrcCol() {
    if (!combos.srcTable.value) { combos.srcCol.setOptions([]); return; }
    const data = await fetchMeta(combos.srcTable.value);
    combos.srcCol.setOptions(columnOptions(data).map(c => ({ value: c, label: c })), q?.sourceCol);
  }
  combos.srcTable.onChange(refreshSrcCol);
  await refreshSrcCol();

  // La colonne de destination "texte" suit toujours la table active (celle qu'on a choisi
  // d'écrire ailleurs, sinon la table principale) : jamais besoin d'ouvrir "Écrire dans une
  // autre table" juste pour voir où la réponse ira, seulement pour CHANGER la table.
  combos.writeTable.setOptions(tableItems, q?.writeTable ?? state.mainTableIdCache);
  async function refreshWriteCol() {
    if (!combos.writeTable.value) { combos.writeCol.setOptions([]); return; }
    const data = await fetchMeta(combos.writeTable.value);
    combos.writeCol.setOptions(columnOptions(data).map(c => ({ value: c, label: c })), q?.writeCol);
  }
  combos.writeTable.onChange(refreshWriteCol);
  await refreshWriteCol();
}

// Éditeur de condition d'affichage : N critères (question source = valeur), combinés en ET/OU —
// voir normalizeCondition (links.js) pour les deux formats acceptés. condRules est la donnée de
// travail de cette carte ; body.getCondition (posé ici) la relit à l'enregistrement, seul accès
// de saveQuestionFromCard à cet état puisqu'il vit entièrement dans cette fermeture.
async function wireConditionEditor(body, q, condCandidates) {
  const condNorm = normalizeCondition(q?.condition);
  const condRules = (condNorm?.rules?.length ? condNorm.rules : [{ questionId: '', value: '' }])
    .map(r => ({ questionId: r.questionId, value: r.value }));
  let condMode = condNorm?.mode === 'any' ? 'any' : 'all';
  const condModeEl = body.querySelector('.qf-cond-mode');
  const condRulesEl = body.querySelector('.qf-cond-rules');

  function setCondMode(m) {
    condMode = m;
    markChoice(condModeEl.querySelectorAll('.qf-cond-mode-btn'), b => b.dataset.mode === m);
  }

  // Reconstruit la cellule "égale" de la règle i selon le TYPE de la question source choisie :
  // combo de recherche pour Choix/Choix multiples/Choix depuis une table/Oui-non (valeurs
  // connues d'avance), saisie libre pour Nombre/Texte/Texte long/Échelle/Date et heure (voir
  // FREE_ENTRY_KINDS, kinds.js). Rebâtir plutôt que muter : le type de widget change avec la
  // source, bien plus simple que de faire cohabiter les deux formes dans le même élément.
  const FREE_ENTRY_INPUT_TYPE = { number: 'number', scale: 'number', datetime: 'datetime-local' };
  async function refreshRuleValue(i) {
    const srcId = condRules[i].questionId;
    const cell = condRulesEl.querySelector(`.qf-cond-value[data-idx="${i}"]`);
    if (!cell) return;
    const src = state.cfgQuestions.find(x => x.id === srcId);
    if (srcId && FREE_ENTRY_KINDS.has(src?.kind)) {
      cell.innerHTML = `<input type="${FREE_ENTRY_INPUT_TYPE[src.kind] || 'text'}" class="qf-cond-freevalue" value="${esc(condRules[i].value ?? '')}">`;
      cell.querySelector('input').addEventListener('input', (e) => { condRules[i].value = e.target.value; });
      return;
    }
    cell.innerHTML = '';
    const combo = mountCombo(cell);
    combo.onChange((v) => { condRules[i].value = v; });
    if (!srcId) { combo.setOptions([]); return; }
    if (src?.kind === 'select' || src?.kind === 'multiselect' || src?.kind === 'timeslot') {
      combo.setOptions((src.choices || []).map(v => ({ value: v, label: v })), condRules[i].value);
    } else if (src?.kind === 'choice') {
      const data = await fetchMeta(src.sourceTable);
      combo.setOptions((data[src.sourceCol] || []).map(v => ({ value: v, label: v })), condRules[i].value);
    } else if (src?.kind === 'bool') {
      // value === label ici à dessein (comme pour select/choice juste au-dessus) : conditionMet
      // (respond.js) compare toujours au LABEL lu sur la source (singleValueOf), jamais à une
      // valeur technique séparée — un value 'true'/'false' ne matcherait jamais le label 'Oui'/'Non'.
      combo.setOptions([{ value: 'Oui', label: 'Oui' }, { value: 'Non', label: 'Non' }], condRules[i].value);
    } else {
      combo.setOptions([]);
    }
  }

  async function renderCondRules() {
    condModeEl.classList.toggle('hidden', condRules.length < 2);
    setCondMode(condMode);
    condRulesEl.innerHTML = condRules.map((r, i) => `
      <div class="qf-cond-rule" data-idx="${i}">
        <div class="qf-cond-rule-head">
          <label>${I18n.t('form.editor.showIfLabel')}</label>
          ${condRules.length > 1 ? `<button type="button" class="gf-btn gf-btn-sm gf-btn-quiet icon-btn danger qf-cond-remove" data-idx="${i}" title="${esc(I18n.t('form.editor.removeCondition'))}">${ICONS.trash}</button>` : ''}
        </div>
        <select class="qf-condQ" data-idx="${i}"><option value="">${I18n.t('form.editor.pickQuestionOption')}</option>${condCandidates.map(c => `<option value="${c.id}" ${c.id === r.questionId ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}</select>
        <label>${I18n.t('form.editor.equalsLabel')}</label><div class="qf-cond-value" data-idx="${i}"></div>
      </div>`).join('');
    const rows = [...condRulesEl.querySelectorAll('.qf-cond-rule')];
    rows.forEach((row, i) => {
      row.querySelector('.qf-condQ').addEventListener('change', (e) => {
        condRules[i].questionId = e.target.value;
        condRules[i].value = '';
        refreshRuleValue(i);
      });
      row.querySelector('.qf-cond-remove')?.addEventListener('click', () => { condRules.splice(i, 1); renderCondRules(); });
    });
    await Promise.all(rows.map((_, i) => refreshRuleValue(i)));
  }
  await renderCondRules();
  body.querySelector('.qf-cond-add').addEventListener('click', () => { condRules.push({ questionId: '', value: '' }); renderCondRules(); });
  condModeEl.querySelectorAll('.qf-cond-mode-btn').forEach(b => b.addEventListener('click', () => setCondMode(b.dataset.mode)));

  body.getCondition = () => {
    const rules = condRules
      .filter(r => r.questionId && r.value !== '' && r.value != null)
      .map(r => ({ questionId: r.questionId, op: 'equals', value: r.value }));
    return rules.length ? { mode: condMode, rules } : null;
  };
}

// Champs de carte dont la FRAPPE s'écrit d'elle-même (consigne GFS 043) : les textes seulement. Les champs de recherche des listes
// (`.combo-input`) n'en font pas partie : ce qu'on y tape cherche dans la liste, ce n'est pas encore une réponse de la personne.
const CARD_TYPED_FIELDS = '.qf-label, .qf-desc, .qf-desc-long, .qf-choices, .qf-reserved-emails, .qf-scale-low, .qf-scale-high';
const CARD_CHANGED_FIELDS = '.qf-scale-min, .qf-scale-max';

// Pied de carte : annuler, auto-enregistrement au blur, supprimer, dupliquer. `q` est possédé
// entièrement par cette fonction à partir d'ici (plus jamais lu par renderCardBody ensuite) :
// autoSave peut librement le réaffecter une fois la question créée/modifiée, pour que le SECOND
// blur d'une frappe rapide (avant que le premier round-trip réseau ne soit terminé) mette bien à
// jour l'entrée déjà créée au lieu d'en recréer une autre avec un id différent.
function wireCardFooter(id, body, q, combos, isNew) {
  // `.qcard-footer` compris : « Annuler » du choix d'une image (imageEditorHtml) porte la même classe et vient avant dans la carte.
  body.querySelector('.qcard-footer .qf-cancel').addEventListener('click', () => {
    editorAutosave.forget(cardKey);
    body._gone = true;
    const card = body.closest('.qcard');
    if (card && state.expandedId === cardKeyOf(card)) state.expandedId = null;
    card?.remove();
    syncCardOrder();
    $('qadd').focus({ preventScroll: true });
  });

  // Édition directe : quitter le titre, la description ou les options, ou cocher "Obligatoire",
  // enregistre tout seul (pas de bouton). rerender=isNew : une question qui existe déjà n'a pas
  // besoin de reconstruire toute la liste pour un simple changement de texte, seule une toute
  // nouvelle question a besoin de ce passage pour quitter l'emplacement "__new__". Les sélecteurs
  // de type/table/condition restent volontairement en dehors de cet auto-enregistrement : une
  // nouvelle question ne doit se créer qu'une fois qu'elle a un contenu, jamais au simple survol
  // des options du sélecteur de type.
  // Chaîne les appels entre eux (même principe que saveChain dans saveConfig) ET met à jour `q`
  // avec le résultat de chaque sauvegarde réussie : un second blur déclenché avant la fin du
  // premier aller-retour réseau attend que celui-ci se termine, puis repart de la question qu'il
  // vient de créer/modifier au lieu d'un `existing` resté figé sur `null` ou sur l'ancienne valeur.
  // `_gone` : la carte s'en va (« Annuler », « Supprimer », autre formulaire ouvert), plus rien ne s'écrit depuis elle. Retirer de la page une
  // carte qui a le focus déclenche son focusout (Chrome) : sans ce drapeau, la question supprimée se réenregistrait aussitôt, en dernière
  // position du document, et « Annuler » créait une question « Réponse » (mesuré le 23 déc 2026, tests/grist-env/e2e-question-list.js).
  let autoSaving = Promise.resolve();
  const autoSave = () => {
    if (body._gone) return autoSaving;
    body._dirty = false;
    body._inFlight = (body._inFlight || 0) + 1;
    autoSaving = autoSaving
      .then(() => saveQuestionFromCard(id, body, q, combos, { rerender: isNew }))
      .then((saved) => {
        body._inFlight--;
        if (saved) q = saved;
        const card = body.closest('.qcard');
        if (card) releaseBody(card, body); // la ligne suit ce qui vient d'être enregistré ; une carte repliée entre-temps rend son formulaire
      });
    return autoSaving;
  };
  // Exposée pour wireImageEditor (câblée après cette fonction) : une image ajoutée/retirée/
  // redimensionnée s'enregistre tout de suite, comme la bascule de type ou "Obligatoire"
  // ci-dessous, jamais au focusout (qui n'a aucun sens pour des boutons).
  body._autoSave = autoSave;
  // focusout (pas blur) + vérif de relatedTarget, délégué sur toute la carte (pas sur une liste de
  // champs) : tant que le focus reste DANS la même carte (titre -> description, sélecteur de
  // type, combobox…), le concepteur est encore en train de la remplir, pas question de
  // valider/enregistrer déjà — une carte texte toute neuve n'a par exemple pas encore de colonne
  // de destination choisie juste après la frappe du titre, et enregistrer à ce moment-là affichait
  // une erreur avant même que le concepteur ait pu s'en occuper (se résorbait seule au prochain
  // enregistrement réussi, mais restait confus). On n'enregistre donc qu'en quittant réellement la
  // carte — AVEC n'importe quel champ comme dernier point de focus, pas seulement titre/
  // description/choix : les combos table/colonne (wireSourceAndWriteCombos) et l'éditeur de
  // condition (wireConditionEditor, valeurs reconstruites dynamiquement par refreshRuleValue, donc
  // jamais les mêmes éléments DOM d'un rendu à l'autre) ne peuvent être couverts que par une
  // délégation sur `body`, pas par des écouteurs posés une fois sur des éléments précis — sans ça,
  // régler une condition puis quitter la carte sans retoucher le titre perdait ce changement sans
  // aucun message (bug confirmé le 4 nov 2026, voir l'audit UI/UX de cette date).
  // Consigne GFS 043 (règle 16, « toujours enregistré ») : le texte tapé dans une question DÉJÀ enregistrée s'écrit tout seul un instant
  // après la dernière frappe (moteur du kit, editor-autosave.js), sans attendre qu'on quitte la carte. Une question toute neuve (isNew)
  // reste écrite en quittant sa carte : l'écrire à la première pause donnerait à sa colonne de destination le nom d'un libellé à moitié tapé.
  const cardKey = `card:${isNew ? `${NEW_CARD}${uid()}` : id}`; // propre à cette carte, même quand deux cartes pas encore créées attendent
  const writeCard = async () => {
    if (!body.isConnected) return true; // la carte a été refermée ou redessinée entre-temps : ce qu'elle portait est déjà écrit
    await autoSave();
    return !body._saveRefused;
  };
  if (!isNew) {
    body.addEventListener('input', (e) => {
      if (e.target.matches(CARD_TYPED_FIELDS)) editorAutosave.touch(cardKey, writeCard);
    });
    body.addEventListener('change', (e) => {
      if (e.target.matches(CARD_CHANGED_FIELDS)) editorAutosave.touch(cardKey, writeCard);
    });
  }
  // Quitter la carte écrit tout de suite (jamais d'attente de 800 ms : la personne passe à autre chose). Si Grist refuse, le moteur reprend
  // l'écriture à son compte (réessai 1 s, 3 s, 8 s, état « error ») ; `track` fait attendre cette écriture-ci à l'appel « fermer » de GFS.
  const saveNow = () => {
    editorAutosave.forget(cardKey);
    if (body._gone || (isNew && body._touched === false)) return;
    editorAutosave.track(autoSave().then(() => { if (body._saveRefused) editorAutosave.touch(cardKey, writeCard); }));
  };
  body._saveNow = saveNow;
  // Tout ce qui est parti (ou attend de partir) depuis cette carte est écrit, ou refusé : foldCard, « Dupliquer » et « Ajouter une question » s'y fient.
  body._settled = () => { if (body._dirty || editorAutosave.pendingKeys.includes(cardKey)) saveNow(); return autoSaving; };
  body.addEventListener('focusout', (e) => {
    if (e.relatedTarget && body.contains(e.relatedTarget)) return;
    saveNow();
  });
  body.querySelector('.qf-required').addEventListener('change', saveNow);

  body.querySelector('[data-del]')?.addEventListener('click', async () => {
    // Audit du 23 déc 2026 : supprimer était immédiat, sans question ni retour. Les réponses déjà reçues ne sont pas touchées (elles sont dans la
    // table, jamais dans la définition du formulaire) ; la phrase le dit, avec ce qui part vraiment : la question et les conditions qui en dépendent.
    const current = state.cfgQuestions.find(x => x.id === id) || q;
    const ok = await Dialogs.confirm({
      title: I18n.t('form.editor.deleteConfirmTitle'),
      message: I18n.t('form.editor.deleteConfirmMsg', { label: (current?.label || '').trim() || I18n.t('form.editor.untitledQuestion') }),
      confirmLabel: I18n.t('form.editor.deleteConfirmBtn'),
      danger: true,
    });
    if (!ok) return;
    body._gone = true; // plus aucun enregistrement de cette carte, ni par le focus qu'elle perd en partant, ni par le moteur « toujours enregistré »
    await autoSaving.catch(() => {}); // un enregistrement déjà parti finit d'abord : il ne doit pas réécrire la question après son retrait
    editorAutosave.forget(`card:${id}`); // la question disparaît : plus rien à écrire pour elle
    // Retire aussi toute règle de condition qui référençait cette question ailleurs : sans ce
    // nettoyage, la question dépendante reste masquée pour toujours (sa condition ne peut plus
    // jamais être vraie), sans qu'aucun message ne le signale, et la règle cassée est réenregistrée
    // telle quelle au moindre autre changement.
    state.cfgQuestions = state.cfgQuestions
      .filter(x => x.id !== id)
      .map(x => {
        const cond = normalizeCondition(x.condition);
        if (!cond) return x;
        const rules = cond.rules.filter(r => r.questionId !== id);
        if (rules.length === cond.rules.length) return x;
        return { ...x, condition: rules.length ? { ...cond, rules } : null };
      });
    state.expandedId = null;
    await saveConfig(state.options.publicUrl, state.options.viewRef);
    renderQuestionList();
  });
  body.querySelector('[data-dup]')?.addEventListener('click', async () => {
    // Le dernier mot tapé part d'abord, puis la question se relit dans state.cfgQuestions plutôt que dans `q` : la copie porte
    // ce que la carte affiche. La carte ouverte n'est pas refaite ; la copie s'ajoute en bas, repliée comme les autres.
    await body._settled();
    const current = state.cfgQuestions.find(x => x.id === id) || q;
    const copy = { ...current, id: uid(), label: (current.label || '') + ' (copie)' };
    delete copy.importedFrom; // la copie n'est plus liée au champ natif d'origine
    state.cfgQuestions = [...state.cfgQuestions, copy];
    const card = questionCard(copy);
    $('qlist').append(card);
    syncCardOrder();
    await saveConfig(state.options.publicUrl, state.options.viewRef);
  });
}

// Construit le contenu dépliable d'une carte : formulaire de réglages. La colonne de
// destination d'une question "texte" est toujours visible (chaque réponse doit bien être
// rangée quelque part) ; seul le choix d'une AUTRE table reste derrière un lien. Une question
// "choix" n'a jamais de destination à régler : elle est entièrement automatique (colonne
// Référence cachée créée et gérée par ensureChoiceField). Le corps de chaque bloc (sélecteur de
// type, comboboxes, éditeur de condition, pied de carte) est délégué aux fonctions ci-dessus :
// cette fonction ne garde que la construction du HTML et l'orchestration des `await`.
// Case « Peut être prérempli par le lien » d'une question (voir prefill.js) : la cocher propose un nom de paramètre tiré du
// libellé (sans accents, en minuscules, jamais un nom déjà pris ni un paramètre de l'hôte), et enregistre tout de suite une
// question qui existe déjà ; une toute nouvelle question s'enregistre, comme pour ses autres réglages, en quittant la carte.
function wireUrlOption(body, id) {
  const accept = body.querySelector('.qf-accept-url');
  const fields = body.querySelector('.qf-url-fields');
  const param = body.querySelector('.qf-url-param');
  if (!accept || !fields || !param) return;
  const own = id === '__new__' ? null : id;
  accept.addEventListener('change', () => {
    fields.classList.toggle('hidden', !accept.checked);
    if (accept.checked && !param.value.trim()) param.value = uniqueParamName(body.querySelector('.qf-label').value, takenParamNames(own));
    if (own) body._autoSave?.();
  });
  // Un nom saisi à la main est nettoyé (lettres, chiffres, « _ ») et rendu unique à la sortie du champ.
  param.addEventListener('change', () => { param.value = uniqueParamName(param.value, takenParamNames(own)); });
}

export async function renderCardBody(id, body) {
  const isNew = id === '__new__';
  // `let`, pas `const` : autoSave (plus bas) réaffecte cette variable une fois la question créée,
  // pour que le SECOND blur d'une frappe rapide (avant que le premier round-trip réseau ne soit
  // terminé) mette bien à jour l'entrée déjà créée au lieu d'en recréer une autre avec un id
  // différent, à partir d'un `existing` resté figé sur sa valeur du tout premier rendu de la carte.
  let q = isNew ? null : state.cfgQuestions.find(x => x.id === id);
  let tables = [];
  try { tables = await grist.docApi.listTables(); } catch (e) { tables = []; }
  // Consigne GFS 015 : « Choix depuis une table » (srcTable) et la table de réception (writeTable)
  // n'offrent jamais une table posée par Form+ lui-même - voir scratchExistingCombo plus haut.
  const tableItems = tables.filter(t => !isFormPlusOwnTable(t)).map(t => ({ value: t, label: t }));
  const condCandidates = conditionSourceCandidates(isNew ? null : id);
  const tableOverrideOpen = !!(q && q.writeTable && q.writeTable !== state.mainTableIdCache);
  const conditionOpen = !!q?.condition;
  const kind = q?.kind || 'text';
  const currentKind = KINDS.find(k => k.id === kind) || KINDS[0];

  const displayMode = q?.displayMode || 'dropdown';
  body.innerHTML = `
    <div class="qtitle-row">
      <label for="qf-label-${id}" class="visually-hidden">${I18n.t('form.editor.labelFieldSr')}</label>
      <input id="qf-label-${id}" class="qf-label" type="text" placeholder="${esc(I18n.t('form.editor.untitledQuestion'))}" value="${esc(q?.label || '')}">
      <label class="qf-required-row" title="${esc(I18n.t('form.editor.makeRequiredTitle'))}">
        <input type="checkbox" class="qf-required visually-hidden" ${q?.required ? 'checked' : ''}>
        <span class="req-star" aria-hidden="true">${ICONS.star}</span>
      </label>
    </div>
    <label for="qf-desc-${id}" class="qf-desc-label-short visually-hidden">${I18n.t('form.editor.descriptionFieldSr')}</label>
    <input id="qf-desc-${id}" class="qf-desc" type="text" placeholder="${esc(I18n.t('form.editor.descriptionOptionalPlaceholder'))}" value="${esc(q?.description || '')}">
    <label for="qf-desc-long-${id}" class="qf-desc-label-long hidden visually-hidden">${I18n.t('form.editor.blockContentLabel')}</label>
    <textarea id="qf-desc-long-${id}" class="qf-desc-long hidden" rows="4" placeholder="${esc(I18n.t('form.editor.blockContentPlaceholder'))}">${esc(q?.description || '')}</textarea>
    ${imageEditorHtml(q?.image)}
    <div class="qtype-pill-wrap">
      <button type="button" class="gf-btn gf-btn-sm qtype-pill" data-role="type-toggle" aria-haspopup="true" aria-expanded="false">
        <span class="qtype-pill-icon">${currentKind.icon}</span>
        <span class="qtype-pill-label">${esc(kindLabel(currentKind.id))}</span>
        ${ICONS.chevronDown}
      </button>
      <div class="qtype-popover hidden" role="group" aria-label="${esc(I18n.t('form.editor.typeListAria'))}">
        ${KINDS.map(k => `<button type="button" class="qtype-opt${k.id === kind ? ' active' : ''}" data-kind="${k.id}" aria-pressed="${k.id === kind}">${k.icon}<span>${esc(kindLabel(k.id))}</span></button>`).join('')}
      </div>
    </div>
    <div class="qf-choice-fields hidden">
      <label class="qf-field-label">${I18n.t('form.editor.sourceTableLabel')}</label><div class="combo-host" data-combo="srcTable"></div>
      <label class="qf-field-label">${I18n.t('form.editor.displayedColumnLabel')}</label><div class="combo-host" data-combo="srcCol"></div>
    </div>
    <div class="qf-fixed-options hidden">
      <label for="qf-choices-${id}" class="qf-field-label">${I18n.t('form.editor.optionsFieldLabel')}</label>
      <textarea id="qf-choices-${id}" class="qf-choices" rows="4" placeholder="${I18n.t('form.editor.optionsPlaceholder')}">${esc((q?.choices || []).join('\n'))}</textarea>
      <label class="qf-other-option hidden checkbox-row">
        <input type="checkbox" class="qf-allow-other" ${q?.allowOther ? 'checked' : ''}>
        <span>${I18n.t('form.editor.allowOtherOption')}</span>
      </label>
    </div>
    <div class="seg qf-display-mode hidden">
      <button type="button" class="seg-btn qf-display-btn" data-display="dropdown" title="${esc(I18n.t('form.editor.displayDropdown'))}">${ICONS.list}</button>
      <button type="button" class="seg-btn qf-display-btn" data-display="radio" title="${esc(I18n.t('form.editor.displayRadio'))}">${ICONS.radio}</button>
    </div>
    <div class="qf-scale-fields hidden">
      <label class="qf-field-label">${I18n.t('form.editor.valuesLabel')}</label>
      <div class="qf-scale-minmax">
        <input type="number" class="qf-scale-min" value="${esc(q?.scaleMin ?? 1)}" aria-label="${esc(I18n.t('form.editor.minimumAria'))}">
        <span>${I18n.t('form.editor.toSeparator')}</span>
        <input type="number" class="qf-scale-max" value="${esc(q?.scaleMax ?? 5)}" aria-label="${esc(I18n.t('form.editor.maximumAria'))}">
      </div>
      <label class="qf-field-label">${I18n.t('form.editor.endpointLabelsLabel')}</label>
      <div class="qf-scale-minmax">
        <input type="text" class="qf-scale-low" placeholder="${esc(I18n.t('form.editor.scaleLowPlaceholder'))}" value="${esc(q?.scaleLowLabel || '')}">
        <input type="text" class="qf-scale-high" placeholder="${esc(I18n.t('form.editor.scaleHighPlaceholder'))}" value="${esc(q?.scaleHighLabel || '')}">
      </div>
    </div>
    <div class="qf-text-fields hidden">
      <div class="qf-write-col-field">
        <label class="qf-field-label">${I18n.t('form.editor.destColumnLabel')}</label><div class="combo-host" data-combo="writeCol"></div>
      </div>
      <button type="button" class="gf-btn gf-btn-sm gf-btn-quiet" data-reveal="table">${ICONS.settings}<span>${I18n.t('form.editor.writeToOtherTable')}</span></button>
      <div class="qf-table-override ${tableOverrideOpen ? '' : 'hidden'}">
        <label class="qf-field-label">${I18n.t('form.editor.destTableLabel')}</label><div class="combo-host" data-combo="writeTable"></div>
        <p class="qf-choice-table-hint muted hidden">${I18n.t('form.editor.choiceTableHint')}</p>
      </div>
    </div>
    <label class="qf-capture-option hidden checkbox-row">
      <input type="checkbox" class="qf-allow-capture" ${q?.allowCapture ? 'checked' : ''}>
      <span>${I18n.t('form.editor.allowCaptureOption')}</span>
    </label>
    <div class="qf-attachments-hint muted hidden"><p>${I18n.t('form.editor.attachmentsHint')}</p>${moreHtml('form.editor.attachmentsHintMore')}</div>
    <div class="qf-signature-hint muted hidden"><p>${I18n.t('form.editor.signatureHint')}</p>${moreHtml('form.editor.signatureHintMore')}</div>
    <div class="qf-map-hint muted hidden"><p>${I18n.t('form.editor.mapHint')}</p>${moreHtml('form.editor.mapHintMore')}</div>
    <button type="button" class="gf-btn gf-btn-sm gf-btn-quiet" data-reveal="condition">${ICONS.branch}<span>${I18n.t('form.editor.conditionButton')}</span></button>
    <div class="qf-condition ${conditionOpen ? '' : 'hidden'}">
      <div class="seg qf-cond-mode hidden">
        <button type="button" class="seg-btn qf-cond-mode-btn" data-mode="all">${I18n.t('form.editor.condModeAll')}</button>
        <button type="button" class="seg-btn qf-cond-mode-btn" data-mode="any">${I18n.t('form.editor.condModeAny')}</button>
      </div>
      <div class="qf-cond-rules"></div>
      <button type="button" class="gf-btn gf-btn-sm gf-btn-quiet qf-cond-add">${ICONS.plus}<span>${I18n.t('form.editor.addCondition')}</span></button>
    </div>
    ${state.options?.internalMode ? `
    <button type="button" class="gf-btn gf-btn-sm gf-btn-quiet" data-reveal="reserved">${ICONS.lock}<span>${I18n.t('form.editor.reservedButton')}</span></button>
    <div class="qf-reserved ${q?.reservedTo?.length ? '' : 'hidden'}">
      <label for="qf-reserved-${id}" class="qf-field-label">${I18n.t('form.editor.reservedLabel')}</label>
      <textarea id="qf-reserved-${id}" class="qf-reserved-emails" rows="3" placeholder="${esc(I18n.t('form.editor.reservedPlaceholder'))}">${esc((q?.reservedTo || []).join('\n'))}</textarea>
      <p class="muted qf-reserved-hint">${I18n.t('form.editor.reservedHint')}</p>
    </div>` : ''}
    <label class="qf-url-option checkbox-row hidden">
      <input type="checkbox" class="qf-accept-url" ${q?.acceptFromUrl ? 'checked' : ''}>
      <span>${I18n.t('form.editor.acceptUrlOption')}</span>
    </label>
    <div class="qf-url-fields ${q?.acceptFromUrl ? '' : 'hidden'}">
      <label for="qf-url-param-${id}" class="qf-field-label">${I18n.t('form.editor.urlParamLabel')}</label>
      <input id="qf-url-param-${id}" class="qf-url-param" type="text" maxlength="40" autocomplete="off" spellcheck="false" placeholder="${esc(I18n.t('form.editor.urlParamPlaceholder'))}" value="${esc(q?.urlParam || '')}">
      <label class="qf-url-hidden-row checkbox-row">
        <input type="checkbox" class="qf-url-hidden" ${q?.urlHidden ? 'checked' : ''}>
        <span>${I18n.t('form.editor.urlHiddenOption')}</span>
      </label>
      <p class="muted qf-url-hint">${I18n.t('form.editor.urlParamHint')}</p>
    </div>
    <p class="qf-msg muted"></p>
    <div class="qcard-footer">
      <div class="qcard-footer-left">
        ${!isNew ? `<button type="button" class="gf-btn gf-btn-sm gf-btn-quiet icon-btn" data-dup title="${esc(I18n.t('form.editor.duplicateTitle'))}">${ICONS.copy}</button><button type="button" class="gf-btn gf-btn-sm gf-btn-quiet icon-btn danger" data-del title="${esc(I18n.t('form.editor.deleteTitle'))}">${ICONS.trash}</button>` : ''}
      </div>
      <div class="qcard-footer-right ${isNew ? '' : 'hidden'}">
        <button type="button" class="gf-btn gf-btn-sm qf-cancel">${I18n.t('kit.cancel')}</button>
      </div>
    </div>`;

  const combos = {};
  body.querySelectorAll('[data-combo]').forEach(host => {
    const placeholder = host.dataset.combo === 'writeCol' ? I18n.t('form.editor.destColumnPlaceholder') : undefined;
    combos[host.dataset.combo] = mountCombo(host, placeholder);
  });

  wireKindSelector(body, kind, displayMode);
  wireUrlOption(body, id);

  body.querySelectorAll('[data-reveal]').forEach(b => b.addEventListener('click', () => {
    const sel = b.dataset.reveal === 'table' ? '.qf-table-override' : b.dataset.reveal === 'reserved' ? '.qf-reserved' : '.qf-condition';
    body.querySelector(sel).classList.toggle('hidden');
  }));

  await wireSourceAndWriteCombos(body, q, tableItems, combos);
  await wireConditionEditor(body, q, condCandidates);
  wireCardFooter(id, body, q, combos, isNew);
  wireImageEditor(body, q, tableItems);
  // `combos` n'est lisible nulle part ailleurs (fermeture propre à ce rendu) : renvoyé pour que
  // la suite de tests (#test) puisse appeler saveQuestionFromCard directement avec les bonnes
  // comboboxes, sans bouton Enregistrer à cliquer (voir saveQuestionFromCard ci-dessous).
  return { combos };
}

// Remplace l'entrée existante EN PLACE (même position dans la liste) plutôt que de la retirer
// et de la rajouter à la fin : indispensable maintenant que l'enregistrement se déclenche tout
// seul (au moindre blur) plutôt qu'une seule fois via un bouton — sinon chaque frappe déplacerait
// la question en cours d'édition à la fin de la liste.
function upsertQuestion(q) {
  const idx = state.cfgQuestions.findIndex(x => x.id === q.id);
  state.cfgQuestions = idx >= 0
    ? state.cfgQuestions.map(x => (x.id === q.id ? q : x))
    : [...state.cfgQuestions, q];
}

// Une question neuve vient d'être créée : sa carte vierge devient la sienne, sur place (la même ligne, avec sa poignée et ses
// flèches), et reste ouverte si elle l'était. Son formulaire est refait à part puis échangé d'un coup : celui de la carte vierge
// a encore « Annuler », pas « Dupliquer » ni « Supprimer ». Si la personne y est déjà revenue, l'échange attend son prochain départ.
async function questionCreated(body, q, persisted) {
  const card = body.closest('.qcard');
  if (!card || card.parentElement !== $('qlist')) {
    // Déjà échangé (un second enregistrement parti de la même carte vierge vient de finir) : la question a sa carte, rien à refaire.
    if (body._filled) { const own = cardByKey(q.id); if (own) paintCardHead(own); return; }
    state.expandedId = null; renderQuestionList(); return;
  }
  if (isDraftCard(card)) {
    if (cardByKey(q.id)) { // la liste a été redessinée pendant l'enregistrement : la question y a déjà sa carte
      body._gone = true;
      if (state.expandedId === card.dataset.id) state.expandedId = null;
      card.remove();
      return;
    }
    renameCard(card, q.id);
    card.classList.remove('qcard-new');
    syncCardOrder();
  }
  if (!isCardOpen(card) && persisted) return; // repliée : releaseBody (juste après, wireCardFooter) lui rend un corps vide
  if (body.contains(document.activeElement)) return;
  const fresh = body.cloneNode(false);
  await buildCardBody(q.id, fresh);
  // `_inFlight` : un autre enregistrement de cette même carte est parti entre-temps, il refera l'échange avec ce qu'il porte.
  if (cardBodyOf(card) !== body || body.contains(document.activeElement) || body._inFlight) return;
  fresh.classList.toggle('hidden', !isCardOpen(card));
  body.replaceWith(fresh);
  if (!persisted) fresh._saveNow?.(); // Grist a refusé : la carte définitive reprend l'écriture à son compte, avec ses réessais
}

// Édition directe : chaque champ s'enregistre tout seul (voir les écouteurs "blur"/"change" dans
// renderCardBody), sans bouton Enregistrer. rerender=false (le cas courant, une question déjà
// existante) évite de reconstruire toute la liste à chaque frappe — la carte affiche déjà ce que
// l'utilisateur vient de taper, inutile de la redessiner. rerender=true (question tout juste créée)
// fait de la carte vierge celle de la question (questionCreated). Exportée aussi pour la suite de tests (#test), qui l'appelle directement
// plutôt que de cliquer un bouton Enregistrer que le répondant ne voit jamais (voir renderCardBody).
export async function saveQuestionFromCard(id, body, existing, combos, { rerender = true } = {}) {
  const msg = body.querySelector('.qf-msg');
  const kind = body.querySelector('.qtype-opt.active')?.dataset.kind || 'text';
  const label = body.querySelector('.qf-label').value.trim() ||
    (kind === 'choice' ? I18n.t('form.editor.defaultLabelChoice')
      : kind === 'section' ? I18n.t('form.editor.defaultLabelSection')
      : kind === 'info' ? I18n.t('form.editor.defaultLabelInfo')
      : kind === 'page' ? I18n.t('form.editor.defaultLabelPage')
      : I18n.t('form.editor.defaultLabelAnswer'));
  const description = (kind === 'info' ? body.querySelector('.qf-desc-long') : body.querySelector('.qf-desc')).value.trim();
  const condition = body.getCondition ? body.getCondition() : null;

  // Vrai quand Grist a refusé l'écriture (pas quand la carte est incomplète : « ajoutez une option », rien à réessayer) : editor-autosave.js
  // réessaie alors (consigne GFS 043, règle 16 c).
  body._saveRefused = false;
  // `_issue` : ce que la ligne repliée doit dire de cette carte (paintCardHead), et la raison de garder son formulaire (releaseBody).
  const incomplete = (key) => { body._issue = 'incomplete'; msg.innerHTML = `<span class="err">${I18n.t(key)}</span>`; };
  const done = (persisted, q) => {
    body._saveRefused = !persisted;
    body._issue = persisted ? null : 'refused';
    if (rerender) { questionCreated(body, q, persisted); return; }
    saveMsg(msg, persisted, I18n.t('form.editor.savedGeneric'));
    if (persisted) setTimeout(() => { if (msg.isConnected) msg.textContent = ''; }, 1500);
  };

  try {
    msg.textContent = I18n.t('form.editor.saving');
    const q = { id: existing?.id || uid(), kind, label, description, condition };
    // Image de description (voir image-block.js, wireImageEditor) : body.getImage() n'existe que
    // pour une carte réellement rendue par renderCardBody ; les tests qui construisent `body` à la
    // main pour saveQuestionFromCard (sans passer par le rendu complet) gardent donc l'image déjà
    // enregistrée plutôt que de la perdre silencieusement.
    const img = body.getImage ? body.getImage() : (existing?.image || null);
    if (img) q.image = img;
    if (existing?.importedFrom) q.importedFrom = existing.importedFrom;
    // Réservation par identité (mode interne) : lue seulement si le champ existe réellement dans
    // cette carte (state.options.internalMode au moment du rendu, voir renderCardBody) — sinon le
    // réglage déjà enregistré est conservé tel quel, jamais effacé silencieusement par le simple
    // fait que le mode interne soit décoché au moment où CETTE question est enregistrée.
    const reservedField = body.querySelector('.qf-reserved-emails');
    if (reservedField) {
      const list = reservedField.value.split('\n').map(s => s.trim().toLowerCase()).filter(Boolean);
      if (list.length) q.reservedTo = list;
    } else if (existing?.reservedTo?.length) {
      q.reservedTo = existing.reservedTo;
    }

    if (LAYOUT_KINDS.has(kind)) {
      // Titre de section / bloc d'info : ne collecte rien, pas de destination ni d'obligatoire.
      if (body._gone) return;
      upsertQuestion(q);
      const persisted = await saveConfig(state.options.publicUrl, state.options.viewRef);
      done(persisted, q);
      return q;
    }

    q.required = body.querySelector('.qf-required').checked;
    // Préremplissage par le lien (prefill.js) : lu seulement si la carte porte la case (une carte construite à la main par
    // les tests garde le réglage déjà enregistré, comme reservedTo plus haut). Un nom déjà enregistré qui ne change que de
    // casse reste tel quel : les liens déjà diffusés continuent de s'y retrouver.
    const acceptBox = body.querySelector('.qf-accept-url');
    if (PREFILLABLE_KINDS.has(kind) && (acceptBox ? acceptBox.checked : existing?.acceptFromUrl)) {
      const typed = acceptBox ? body.querySelector('.qf-url-param').value.trim() : (existing?.urlParam || '');
      q.acceptFromUrl = true;
      q.urlParam = existing?.urlParam && typed.toLowerCase() === existing.urlParam.toLowerCase()
        ? existing.urlParam
        : uniqueParamName(typed || label, takenParamNames(existing?.id));
      if (acceptBox ? body.querySelector('.qf-url-hidden').checked : existing?.urlHidden) q.urlHidden = true;
    }
    if (SINGLE_CHOICE_KINDS.has(kind)) q.displayMode = body.querySelector('.qf-display-btn.active')?.dataset.display || 'dropdown';
    if (kind === 'select' || kind === 'multiselect') q.allowOther = body.querySelector('.qf-allow-other').checked;
    if (kind === 'attachments') q.allowCapture = body.querySelector('.qf-allow-capture').checked;
    if (kind === 'scale') {
      q.scaleMin = Number(body.querySelector('.qf-scale-min').value) || 1;
      q.scaleMax = Number(body.querySelector('.qf-scale-max').value) || 5;
      if (q.scaleMax <= q.scaleMin) { incomplete('form.editor.scaleMaxError'); return; }
      q.scaleLowLabel = body.querySelector('.qf-scale-low').value.trim();
      q.scaleHighLabel = body.querySelector('.qf-scale-high').value.trim();
    }
    const mainTableId = await tableIdOfRef(state.currentFormSection.tableRef);
    if (TABLE_SOURCED_KINDS.has(kind)) {
      q.sourceTable = combos.srcTable.value;
      q.sourceCol = combos.srcCol.value;
      if (!q.sourceTable || !q.sourceCol) { incomplete('form.editor.pickSourceTableCol'); return; }
      // La colonne de destination est TOUJOURS la référence cachée que crée/retrouve
      // ensureChoiceField/ensureRefListField, jamais un choix libre : c'est ce qui garantit que
      // la lecture fonctionne aussi pour la session anonyme (voir docs/01, "piège visibleCol").
      // La TABLE de destination, elle, reste réglable comme pour les autres types (écart corrigé
      // le 29 sept 2026 : ce type ne pouvait jamais écrire ailleurs que la table principale) : si
      // elle diffère de la table principale, ensureTableGate lui ouvre d'abord son propre
      // formulaire publié (même mécanisme que pour du texte/nombre écrit ailleurs), et c'est CE
      // formulaire-là qui reçoit le champ caché — la référence doit vivre dans une section qui
      // affiche déjà sa propre table, jamais la section du formulaire principal.
      q.writeTable = combos.writeTable.value || mainTableId;
      const targetSectionId = q.writeTable === mainTableId
        ? state.currentFormSection.id
        : (await ensureTableGate(q.writeTable, state.currentFormSection.viewRef)).sectionId;
      q.writeCol = kind === 'reflist'
        ? await ensureRefListField(q.writeTable, targetSectionId, q.sourceTable, q.sourceCol)
        : await ensureChoiceField(q.writeTable, targetSectionId, q.sourceTable, q.sourceCol);
    } else {
      if (FIXED_LIST_KINDS.has(kind)) {
        q.choices = body.querySelector('.qf-choices').value.split('\n').map(s => s.trim()).filter(Boolean);
        if (!q.choices.length) { incomplete('form.editor.addAtLeastOneOption'); return; }
      }
      q.writeTable = combos.writeTable.value || mainTableId;
      if (!q.writeTable) { incomplete('form.editor.pickDestColumn'); return; }
      // Colonne existante choisie dans la liste : réutilisée SEULEMENT si son type Grist réel
      // correspond encore au type attendu pour ce type de question. Sans cette vérification, une
      // question déjà enregistrée dont on change le TYPE (ex. Texte -> Nombre) sur un formulaire
      // déjà en cours de collecte garderait silencieusement l'ANCIENNE colonne dans le combo (son
      // champ n'a aucune raison d'être retouché par le concepteur), désormais du mauvais type
      // Grist : les prochaines réponses y écriraient une valeur incompatible avec son type réel
      // (cas extrême : Pièces jointes/Signature dans une colonne Texte). Un type qui ne correspond
      // plus se comporte donc comme si rien n'avait été choisi : repli sur ensureFreeColumn, qui
      // retrouve une colonne déjà du bon type ou en crée une nouvelle (nom déduit du nom tapé ou,
      // à défaut, du libellé de la question — principe n°5 de la feuille de route,
      // docs/03-roadmap-priorites.md, étendu ici à tous les types au lieu du seul "Choix").
      // Dans tous les cas l'ancienne colonne n'est JAMAIS modifiée ni effacée : les réponses déjà
      // reçues y restent intactes, seules les PROCHAINES réponses visent la nouvelle colonne — le
      // concepteur en est averti (Dialogs.notice) pour ne pas la découvrir par surprise plus tard.
      const chosenCol = combos.writeCol.value;
      const desiredType = KIND_TO_GRIST_TYPE[kind] || 'Text';
      const chosenColType = chosenCol ? await getColumnType(q.writeTable, chosenCol) : null;
      const colTypeMismatch = chosenCol && chosenColType != null && chosenColType !== desiredType;
      q.writeCol = (chosenCol && !colTypeMismatch) ? chosenCol
        : await ensureFreeColumn(q.writeTable, combos.writeCol.rawText || label, kind);
      if (existing && colTypeMismatch && q.writeCol !== chosenCol) {
        await Dialogs.notice({
          title: I18n.t('form.editor.destColumnTypeChangedTitle'),
          message: I18n.t('form.editor.destColumnTypeChangedMsg', { oldCol: chosenCol, oldType: chosenColType, newCol: q.writeCol }),
        });
      }
      if (q.writeTable !== mainTableId) await ensureTableGate(q.writeTable, state.currentFormSection.viewRef);
    }
    if (body._gone) return; // supprimée pendant cette écriture : elle ne doit pas revenir
    upsertQuestion(q);
    const persisted = await saveConfig(state.options.publicUrl, state.options.viewRef);
    done(persisted, q);
    return q;
  } catch (e) {
    body._saveRefused = true;
    body._issue = 'refused';
    msg.innerHTML = `<span class="err">${I18n.t('form.editor.genericError', { message: esc(e.message) })}</span>`;
  }
}

// ───────────────────────── Fusion visuelle : champs natifs non importés (jalon J2) ─────────────────────────
// Les champs du formulaire natif pas encore personnalisés apparaissent dans la MÊME liste (#qlist)
// que les questions FormPlus, pas derrière un bouton « Importer » séparé : contrôle natif réel
// (renderNativeField, réutilisé tel quel depuis respond.js — exactement ce que verra le
// répondant), bordure en pointillés (.qcard-native, widget.css), tag « Champ natif », et un bouton
// « Personnaliser ce champ » qui bascule CE SEUL champ en question FormPlus éditable. Même
// mécanisme à sens unique que l'ancien import en bloc qu'il remplace : masque le champ natif
// d'origine (formIsHidden) sur la copie du formulaire (state.currentFormSection, jamais
// l'original du concepteur), pose importedFrom pour que « Réinitialiser les questions » sache le
// redémasquer précisément.

// Correspondance type de colonne Grist → type de question FormPlus. Renvoie null pour un type
// sans équivalent (ex. colonnes techniques) : ce champ s'affiche quand même ici (le concepteur
// voit TOUT champ natif visible), simplement sans bouton « Personnaliser ».
const NATIVE_SIMPLE_KIND = { Date: 'date', DateTime: 'datetime', Numeric: 'number', Int: 'number', Bool: 'bool' };
const NATIVE_REF_TYPE_RE = { choice: /^Ref:(.+)$/, reflist: /^RefList:(.+)$/ };
function nativeFieldKind(fl) {
  const o = fl.options || {};
  if (fl.type === 'Text' || fl.type === 'Any') return o.formTextFormat === 'multiline' ? 'longtext' : 'text';
  if (fl.type === 'Attachments') return 'attachments';
  if (fl.type === 'Ref') return 'choice';
  if (fl.type === 'RefList') return 'reflist';
  if (fl.type === 'Choice') return 'select';
  if (fl.type === 'ChoiceList') return 'multiselect';
  return NATIVE_SIMPLE_KIND[fl.type] || null;
}

const NATIVE_PREVIEW_PARAMS = new URLSearchParams(); // pas de préremplissage : simple aperçu, jamais soumis

function nativeFieldCardHtml(fieldId, fl) {
  const kind = nativeFieldKind(fl);
  // Case « Peut être prérempli par le lien » : l'option Grist « Accepter la valeur depuis l'URL » (formAcceptFromUrl) de ce
  // champ, posée sur la copie de FormPlus comme formIsHidden (voir setNativeAcceptFromUrl). Pas pour les pièces jointes.
  const acceptable = isNativePrefillable(fl);
  const acceptBox = acceptable
    ? `<label class="checkbox-row qf-native-accept" title="${esc(I18n.t('form.editor.nativeAcceptUrlTitle', { name: fl.colId }))}"><input type="checkbox" data-native-accept="${fieldId}" data-native-col="${esc(fl.colId)}" ${(fl.options || {}).formAcceptFromUrl ? 'checked' : ''}><span>${I18n.t('form.editor.acceptUrlOption')}</span> <code>${esc(fl.colId)}</code></label>`
    : '';
  const tag = `<span class="qcard-native-tag" title="${esc(I18n.t('form.editor.nativeFieldHint'))}">${ICONS.lock}<span>${I18n.t('form.editor.nativeFieldTag')}</span></span>`;
  return `<div class="qcard qcard-native" data-native-id="${fieldId}">
    <div class="qcard-head">
      ${cardHeadToggleHtml(`qcard-body-native-${fieldId}`, tag)}
    </div>
    <div class="qcard-body hidden" id="qcard-body-native-${fieldId}">
      ${kind ? `<p class="muted qcard-native-hint">${I18n.t('form.editor.nativeFieldHint')}</p>` : ''}
      ${renderNativeField(fieldId, fl, NATIVE_PREVIEW_PARAMS)}
      ${kind || acceptable ? `<div class="qcard-footer">
        <div class="qcard-footer-left">${acceptBox}</div>
        <div class="qcard-footer-right">
          ${kind ? `<button type="button" class="gf-btn gf-btn-sm" data-native-customize="${fieldId}">${ICONS.settings}<span>${I18n.t('form.editor.customizeNativeFieldBtn')}</span></button>` : ''}
        </div>
      </div>` : ''}
    </div>
  </div>`;
}

// Écrit des options dans le champ natif `fieldId` de LA COPIE que FormPlus gère (jamais le formulaire d'origine du
// concepteur) : même geste que le masquage d'un champ personnalisé (customizeNativeField). Faux si le champ n'existe plus.
async function patchNativeFieldOptions(fieldId, patch) {
  const sectionFields = await fetchMeta('_grist_Views_section_field');
  const i = sectionFields.id.findIndex((rowId, k) => sectionFields.parentId[k] === state.currentFormSection.id && String(rowId) === String(fieldId));
  if (i < 0) return false;
  let existingOpts = {};
  try { existingOpts = JSON.parse(sectionFields.widgetOptions[i] || '{}') || {}; } catch (e) { /* ignore */ }
  const next = { ...existingOpts, ...patch };
  for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
  await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Views_section_field', sectionFields.id[i], { widgetOptions: JSON.stringify(next) }]]);
  return true;
}

// Coche/décoche « Peut être prérempli par le lien » sur un champ natif. Remet la case dans son état d'avant si Grist refuse.
export async function setNativeAcceptFromUrl(fieldId, on, box) {
  try {
    const found = await patchNativeFieldOptions(fieldId, { formAcceptFromUrl: on ? true : undefined });
    if (!found) throw new Error('champ introuvable');
    if (box?.dataset.nativeCol) markNativeParam(box.dataset.nativeCol, on);
  } catch (e) {
    if (box) box.checked = !on;
    $('import-msg').innerHTML = `<span class="err">${I18n.t('form.editor.nativeAcceptUrlFailed', { message: esc(e.message) })}</span>`;
  }
}

// Asynchrone et volontairement posé APRÈS le rendu synchrone des questions (renderQuestionList) :
// une section sans formulaire natif lié, ou un aller-retour réseau lent, ne doit jamais retarder
// ni casser l'affichage des questions elles-mêmes (même tolérance que chaque carte individuelle).
let nativeRun = 0;
async function renderNativeFieldCards(list) {
  const run = ++nativeRun;
  const clear = () => list.querySelectorAll('.qcard-native').forEach(c => c.remove());
  if (state.currentLink?.vsId == null) { clear(); return; }
  const vsId = state.currentLink.vsId;
  let fields = [];
  try {
    const form = await fetchNativeForm(state.currentLink.vsId, state.currentLink);
    setKnownNativeParams(Object.values(form.formFieldsById || {}).filter(fl => fl && (fl.options || {}).formAcceptFromUrl && isNativePrefillable(fl)).map(fl => fl.colId));
    fields = layoutOrder(form)
      .map(id => [id, form.formFieldsById[id]])
      .filter(([, fl]) => fl && !(fl.options || {}).formIsHidden);
  } catch (e) {
    diag({ event: 'nativeFieldsPreview-failed', message: e.message });
    if (run === nativeRun) clear();
    return;
  }
  // La liste a pu être redessinée pendant cet aller-retour réseau : seule la dernière lecture demandée s'affiche (les champs
  // natifs ne sont jamais posés deux fois, ni ceux d'un autre formulaire).
  if (run !== nativeRun) return;
  clear();
  list.dataset.nativeOf = String(vsId);
  list.insertAdjacentHTML('afterbegin', fields.map(([id, fl]) => nativeFieldCardHtml(id, fl)).join(''));
  fields.forEach(([id, fl]) => {
    const card = cardByKey(`native:${id}`);
    const label = fl.question || fl.colId;
    card.querySelector('.qcard-ico').innerHTML = (KINDS.find(k => k.id === nativeFieldKind(fl)) || KINDS[0]).icon;
    card.querySelector('.qcard-title').textContent = label;
    card.querySelector('.qcard-title').title = label;
    card.querySelector('.qcard-req').classList.toggle('hidden', !(fl.options || {}).formRequired);
  });
  if (String(state.expandedId).startsWith('native:')) {
    const open = cardByKey(state.expandedId);
    if (open) markCardOpen(open, true); else state.expandedId = null;
  }
  showEmptyList();
  list.querySelectorAll('[data-native-customize]').forEach(btn => {
    btn.addEventListener('click', () => customizeNativeField(btn.dataset.nativeCustomize));
  });
  list.querySelectorAll('[data-native-accept]').forEach(box => {
    box.addEventListener('change', () => setNativeAcceptFromUrl(box.dataset.nativeAccept, box.checked, box));
  });
}

export async function customizeNativeField(fieldId) {
  const msg = $('import-msg');
  try {
    const form = await fetchNativeForm(state.currentLink.vsId, state.currentLink);
    const fl = form.formFieldsById[fieldId];
    if (!fl) return; // aperçu périmé (champ déjà traité entre-temps ailleurs) : rien à faire
    const kind = nativeFieldKind(fl);
    if (!kind) return; // pas de bouton affiché pour ce cas ; filet de sécurité seulement
    const o = fl.options || {};

    const mainTableId = await tableIdOfRef(state.currentFormSection.tableRef);
    const cols = await fetchMeta('_grist_Tables_column');
    const tables = await fetchMeta('_grist_Tables');
    const mainTableRef = tables.id[tables.tableId.indexOf(mainTableId)];
    const sectionFields = await fetchMeta('_grist_Views_section_field');

    // importedFrom (id du champ natif) permet à « Réinitialiser » de retrouver précisément et de
    // démasquer le bon champ, sans toucher aux champs masqués manuellement dans Grist.
    const q = { id: uid(), label: fl.question, description: fl.description || '', required: !!o.formRequired, condition: null, importedFrom: fieldId };
    // Le champ natif d'origine se préremplissait par le lien (« Accepter la valeur depuis l'URL ») : la question qui le remplace
    // garde le même nom de paramètre, pour que les liens déjà diffusés continuent de fonctionner.
    if (o.formAcceptFromUrl && PREFILLABLE_KINDS.has(kind)) { q.acceptFromUrl = true; q.urlParam = fl.colId; }
    if (kind === 'choice' || kind === 'select') q.displayMode = o.formSelectFormat === 'radio' ? 'radio' : 'dropdown';
    if (TABLE_SOURCED_KINDS.has(kind)) {
      const colIdx = cols.colId.findIndex((c, i) => c === fl.colId && cols.parentId[i] === mainTableRef);
      if (colIdx < 0) { msg.innerHTML = `<span class="err">${I18n.t('form.editor.skipRefNotFound')}</span>`; return; }
      const m = NATIVE_REF_TYPE_RE[kind].exec(cols.type[colIdx] || '');
      const sourceTable = m ? m[1] : null;
      const visibleColRef = cols.visibleCol[colIdx];
      const visIdx = visibleColRef ? cols.id.indexOf(visibleColRef) : -1;
      const sourceCol = visIdx >= 0 ? cols.colId[visIdx] : 'id';
      if (!sourceTable) { msg.innerHTML = `<span class="err">${I18n.t('form.editor.skipRefTableNotFound')}</span>`; return; }
      q.kind = kind;
      q.sourceTable = sourceTable;
      q.sourceCol = sourceCol;
      q.writeTable = mainTableId;
      q.writeCol = kind === 'reflist'
        ? await ensureRefListField(mainTableId, state.currentFormSection.id, sourceTable, sourceCol)
        : await ensureChoiceField(mainTableId, state.currentFormSection.id, sourceTable, sourceCol);
    } else if (kind === 'select' || kind === 'multiselect') {
      q.kind = kind;
      q.choices = o.choices || [];
      q.writeTable = mainTableId;
      q.writeCol = fl.colId; // colonne déjà existante : aucune nouvelle colonne créée
    } else {
      q.kind = kind;
      q.writeTable = mainTableId;
      q.writeCol = fl.colId; // colonne déjà existante : aucune nouvelle colonne créée
    }

    // Masque le champ natif d'origine pour que FormPlus en devienne le seul affichage.
    const fieldRowIdx = sectionFields.id.findIndex((rowId, i) =>
      sectionFields.parentId[i] === state.currentFormSection.id && String(rowId) === String(fieldId));
    if (fieldRowIdx >= 0) {
      let existingOpts = {};
      try { existingOpts = JSON.parse(sectionFields.widgetOptions[fieldRowIdx] || '{}') || {}; } catch (e) { /* ignore */ }
      await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Views_section_field', sectionFields.id[fieldRowIdx],
        { widgetOptions: JSON.stringify({ ...existingOpts, formIsHidden: true }) }]]);
    }

    state.cfgQuestions = [...state.cfgQuestions, q];
    const persisted = await saveConfig(state.options.publicUrl, state.options.viewRef);
    // « Personnaliser » ouvre la question qui remplace ce champ : elle est en bas de la liste, la personne vient de demander à la régler.
    state.expandedId = q.id;
    renderQuestionList();
    cardByKey(q.id)?.scrollIntoView({ block: 'nearest' });
    saveMsg(msg, persisted, I18n.t('form.editor.importedCount', { n: 1 }));
    if (persisted) setTimeout(() => { if (msg.isConnected) msg.textContent = ''; }, 1500);
  } catch (e) {
    msg.innerHTML = `<span class="err">${I18n.t('form.editor.genericError', { message: esc(e.message) })}</span>`;
  }
}

// Vide la liste de questions de CE widget. Les champs natifs importés redeviennent visibles
// dans le formulaire natif (démasqués via leur importedFrom, jamais un champ masqué à la main
// dans Grist). La configuration vit entièrement dans les options de la section widget
// (_grist_Views_section.options.customView.widgetOptions, visible uniquement via l'API ou la
// "Vue du code" de Grist, jamais dans une colonne d'une table) : aucune donnée déjà répondue
// n'est touchée, seule la définition des questions l'est.
export async function resetQuestions() {
  if (!state.cfgQuestions.length) return;
  const ok = await Dialogs.confirm({
    title: I18n.t('form.main.resetBtn'),
    message: I18n.t('form.editor.resetConfirmMsg'),
    confirmLabel: I18n.t('form.editor.resetConfirmBtn'),
    danger: true,
  });
  if (!ok) return;
  const msg = $('import-msg');
  try {
    const toUnhide = state.cfgQuestions.filter(q => q.importedFrom);
    if (toUnhide.length) {
      const sectionFields = await fetchMeta('_grist_Views_section_field');
      const actions = [];
      for (const q of toUnhide) {
        const idx = sectionFields.id.findIndex((rowId, i) =>
          sectionFields.parentId[i] === state.currentFormSection.id && String(rowId) === String(q.importedFrom));
        if (idx < 0) continue;
        let opts = {};
        try { opts = JSON.parse(sectionFields.widgetOptions[idx] || '{}') || {}; } catch (e) { /* ignore */ }
        delete opts.formIsHidden;
        actions.push(['UpdateRecord', '_grist_Views_section_field', sectionFields.id[idx], { widgetOptions: JSON.stringify(opts) }]);
      }
      if (actions.length) await grist.docApi.applyUserActions(actions);
    }
    state.cfgQuestions = [];
    state.expandedId = null;
    const persisted = await saveConfig(state.options.publicUrl, state.options.viewRef);
    renderQuestionList({ reset: true });
    saveMsg(msg, persisted, I18n.t('form.editor.questionsReset'));
  } catch (e) {
    msg.innerHTML = `<span class="err">${I18n.t('form.editor.genericError', { message: esc(e.message) })}</span>`;
  }
}

export function fillAppearanceFields(opts) {
  $('opt-title').value = opts?.formTitle || '';
  $('opt-desc').value = opts?.formDescription || '';
  mountLogoEditor(opts);
  $('opt-emoji').value = opts?.headerEmoji || '';
  $('opt-accent').value = opts?.accentColor || '#3452e1';
  setCornerStyle(opts?.cornerStyle === 'bold' ? 'bold' : 'soft');
  setBgMood(opts?.bgMood === 'tinted' ? 'tinted' : 'flat');
  $('opt-progress').checked = !!opts?.showProgress;
  $('opt-submit').value = opts?.submitLabel || '';
  $('opt-endmsg').value = opts?.endMessage || '';
  $('opt-redirect').value = opts?.redirectUrl || '';
  $('opt-internal-mode').checked = !!opts?.internalMode;
}

// Une fois un formulaire lié, l'écran de démarrage (tuiles + panneaux) n'a plus rien à faire à
// l'écran en même temps que l'adresse/les questions/l'apparence : il se cache, remplacé par ces
// trois cartes. « Changer de formulaire source » le fait réapparaître (rien n'est modifié tant
// qu'un nouveau formulaire n'a pas été choisi via generate()/createEmptyForm()).
$('change-source-btn').addEventListener('click', () => {
  // Le champ du lien repart VIDE (audit du 23 déc 2026) : il gardait l'ancien lien, un collage s'y ajoutait au bout, et le formulaire restait celui d'avant sans un mot.
  // Le lien en cours reste gardé par currentLink.formLink (saveConfig), il ne dépend pas de ce champ.
  $('link').value = '';
  $('cfg-msg').textContent = '';
  $('step1').classList.remove('hidden');
  showStartView('choices');
  $('editor').classList.add('hidden');
});

export async function showConfig() {
  show('config');
  showStartView('choices');
  showStartNotice(null);
  setScratchMode('new');
  populateFormPicker();
  // Course corrigée le 21 oct 2026 : showConfig() reste async jusqu'à la ligne forçant l'onglet
  // "Questions" plus bas (fetchMeta en chemin). Un clic sur un autre onglet pendant cette attente
  // y bascule déjà via le gestionnaire ci-dessus, qui pose ce drapeau — sans lui, le forçage final
  // écrasait silencieusement ce choix en revenant sur "Questions".
  state.editorTabPicked = false;
  // Configuré = un lien collé, OU un formulaire construit avant son lien (vsId sans formLink : celui
  // d'« Construire d'abord », ou la copie faite par GFS, consigne 021, qui naît sans lien ni publication).
  const linked = !!state.options?.formLink;
  const configured = linked || state.options?.vsId != null;
  $('step1').classList.toggle('hidden', configured);
  // Consigne GFS 012, point 4 : repart caché à chaque appel - sans ça, « Nouveau » (configured
  // devenu faux) laissait l'éditeur du formulaire précédent affiché SOUS l'écran de départ qu'on
  // vient pourtant de montrer ci-dessus (mesuré dans GFS). Montré plus bas seulement si la section
  // réellement liée à ce lien existe encore dans le document.
  $('editor').classList.add('hidden');
  if (configured) {
    $('link').value = linked ? state.options.formLink : '';
    // state.options.vsId est la section que FormPlus gère réellement (sa copie, voir generate()
    // dans grist-meta.js) : jamais ré-déduite du lien collé, qui pointe vers le formulaire
    // d'origine du concepteur et peut différer du vsId depuis l'ajout de la duplication.
    const parsed = linked ? parseFormLink(state.options.formLink) : null;
    const sourceVsId = state.options.sourceVsId ?? state.options.vsId;
    state.currentLink = parsed ? { ...parsed, vsId: state.options.vsId, sourceVsId, formLink: state.options.formLink }
      : (linked ? null : { key: null, api: null, base: null, vsId: state.options.vsId, sourceVsId, noLink: true });
    state.cfgQuestions = migrateLegacy(state.options);
    fillAppearanceFields(state.options);
    showPublicUrl(state.options.publicUrl);
    if (state.currentLink?.vsId != null) {
      const sections = await fetchMeta('_grist_Views_section');
      const idx = sections.id.indexOf(state.currentLink.vsId);
      if (idx >= 0) {
        state.currentFormSection = { id: state.currentLink.vsId, viewRef: sections.parentId[idx], tableRef: sections.tableRef[idx] };
        state.mainTableIdCache = await tableIdOfRef(state.currentFormSection.tableRef);
        $('editor').classList.remove('hidden');
        renderQuestionList({ reset: true });
        if (!state.editorTabPicked) showEditorTab('questions');
        if (state.expandedId) cardByKey(state.expandedId)?.scrollIntoView({ block: 'nearest' }); // retour de l'aperçu : la question qu'on réglait
        refreshLinkBanner();
      } else if (!linked) {
        $('step1').classList.remove('hidden'); // section disparue, jamais liée : on repart de l'écran de départ, pas d'un écran vide
      }
    }
  } else {
    // Un formulaire créé juste avant un rechargement (la page ouverte par la barre latérale de Grist
    // au lieu du bouton du guide) : on reprend le guide là où il en était, pas l'écran de départ.
    try { await resumePublishGuide(); } catch (e) { diag({ event: 'resumePublishGuideFailed', message: e && e.message }); }
  }
}

// ───────────────────────── Choisir un formulaire natif déjà présent dans le document ─────────────────────────
// Le champ où coller le lien s'affiche sous la liste dès qu'un formulaire est choisi (placeLinkBlock). Depuis la consigne 007, plus de lecture de _grist_Shares (refusée par GFS) :
// choisir un formulaire dans la liste ne construit plus son adresse automatiquement, la personne
// colle toujours elle-même le lien (« Copier le lien » sur le formulaire publié) ci-dessous.
// Rien à choisir (aucun formulaire natif, ou la liste ne se lit pas) : un écran vide avec le geste d'après, à la place d'un menu qui ne propose rien.
function showPickerEmpty(content) {
  $('picker-fields').classList.toggle('hidden', !!content);
  $('picker-empty').classList.toggle('hidden', !content);
  $('picker-empty').replaceChildren(...(content ? [Components.emptyState(content)] : []));
}
export async function populateFormPicker() {
  const sel = $('formPicker');
  sel.innerHTML = `<option value="">${I18n.t('form.loadingGeneric')}</option>`;
  $('formPicker-msg').textContent = '';
  $('picker-link').classList.add('hidden');
  showPickerEmpty(null);
  try {
    const sections = await fetchMeta('_grist_Views_section');
    const tables = await fetchMeta('_grist_Tables');
    const tableIdByRef = {};
    tables.id.forEach((id, i) => { tableIdByRef[id] = tables.tableId[i]; });
    // Jamais nos propres copies (duplicateFormSection) : ce sont des formulaires GÉRÉS par
    // FormPlus, jamais une source à dupliquer à nouveau. Avant la 007, un marqueur
    // (formplusDuplicate, _grist_Views_section.options) les signalait ; depuis, c'est une
    // comparaison aux Definition.vsId déjà enregistrés dans FormPlus_Forms.
    const managedVsIds = await fetchManagedVsIds();
    const items = [];
    for (let i = 0; i < sections.id.length; i++) {
      if (sections.parentKey[i] !== 'form') continue;
      if (managedVsIds.has(sections.id[i])) continue;
      const tableId = tableIdByRef[sections.tableRef[i]];
      if (!tableId || tableId.startsWith('_grist_')) continue;
      let opt = {}; try { opt = JSON.parse(sections.shareOptions[i] || '{}') || {}; } catch (e) { /* ignore */ }
      items.push({ vsId: sections.id[i], viewRef: sections.parentId[i], tableId, published: !!(opt.publish && opt.form) });
    }
    state.formPickerItems = items;
    sel.innerHTML = items.length
      ? `<option value="">${I18n.t('form.editor.pickGeneric')}</option>` + items.map(it => `<option value="${it.vsId}">${esc(it.tableId)}${it.published ? '' : I18n.t('form.editor.notPublishedSuffix')}</option>`).join('')
      : `<option value="">${I18n.t('form.editor.noNativeFormFound')}</option>`;
    if (!items.length) {
      showPickerEmpty({ icon: iconNode(ICONS.table), title: I18n.t('form.editor.noNativeFormFound'), text: I18n.t('form.start.noFormText'),
        action: Components.button({ label: I18n.t('form.start.scratchTitle'), size: 'lg', variant: 'primary', onClick: () => showStartView('scratch') }) });
    }
  } catch (e) {
    sel.innerHTML = `<option value="">${I18n.t('form.editor.listUnavailable')}</option>`;
    showPickerEmpty({ title: I18n.t('form.editor.listUnavailable'), text: I18n.t('form.start.listUnavailableText'), action: retryButton(populateFormPicker) });
    diag({ event: 'populateFormPicker-failed', message: e.message });
  }
}
$('formPicker').addEventListener('change', async () => {
  const vsId = Number($('formPicker').value);
  const msg = $('formPicker-msg');
  const item = state.formPickerItems.find(it => it.vsId === vsId);
  $('picker-link').classList.toggle('hidden', !item);
  if (!vsId) { msg.textContent = ''; return; }
  if (!item) return;
  if (!item.published) {
    msg.innerHTML = `<span class="err">${I18n.t('form.editor.formNotPublishedYet')}</span>`;
    return;
  }
  msg.innerHTML = `<span class="ok">${I18n.t('form.editor.pickedPasteLink')}</span>`;
});

