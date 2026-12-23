import { esc } from './dom.js';
import { parseCustomView, myPageFromReferrer, pageUrlFromReferrer, pageUrlFromBaseUrl, parseFormLink } from './links.js';
import { GfsLink } from '../../kit/js/gfs-link.js';
import { NamesUpdate } from '../../kit/js/names-update/index.js';
import { diag } from './diag.js';
import { httpError } from './errors.js';
import { I18n } from '../../kit/js/i18n.js';
import { Dialogs } from '../../kit/js/dialogs.js';
import './strings.js'; // enregistre form.* avant tout usage de I18n.t() au chargement de ce module (voir strings.js)
import { state } from './state.js';
import { blobToResizedDataUrl } from './image-block.js';
import { FORMS_COLUMNS, FORMS_TABLE_LEGACY, FORMS_TABLE, RESPONDENTS_TABLE, RESPONDENTS_TABLE_LEGACY, RESPONDENT_EMAIL_COL,
  formsTable, formsColumn, respondentsTable, resolveNames, renamePlan, looksLikeMissingName, currentNames, adoptEnglishForms, adoptEnglishRespondents } from './names.js';

export async function fetchMeta(tableId) { return grist.docApi.fetchTable(tableId); }
export async function getTableRef(tableId) {
  const t = await fetchMeta('_grist_Tables');
  const i = t.tableId.indexOf(tableId);
  return i >= 0 ? t.id[i] : null;
}
export async function tableIdOfRef(tableRef) {
  const t = await fetchMeta('_grist_Tables');
  const i = t.id.indexOf(tableRef);
  return i >= 0 ? t.tableId[i] : null;
}
export async function getColRef(tableId, colId) {
  const tref = await getTableRef(tableId);
  const c = await fetchMeta('_grist_Tables_column');
  for (let i = 0; i < c.id.length; i++) if (c.parentId[i] === tref && c.colId[i] === colId) return c.id[i];
  return null;
}
export async function colExists(tableId, colId) { return (await getColRef(tableId, colId)) !== null; }
export function columnOptions(tableData) {
  return Object.keys(tableData).filter(k => k !== 'id' && !k.startsWith('gristHelper') && k !== 'manualSort');
}

// Colonnes de type "Pièces jointes" d'une table (image de description, voir image-block.js) :
// une lecture de _grist_Tables_column, comme getColumnType ci-dessous, mais pour toutes les
// colonnes de la table à la fois plutôt qu'une seule déjà connue par son nom.
export async function getAttachmentColumns(tableId) {
  const tref = await getTableRef(tableId);
  const cols = await fetchMeta('_grist_Tables_column');
  const result = [];
  for (let i = 0; i < (cols.id || []).length; i++) {
    if (cols.parentId?.[i] === tref && (cols.type?.[i] || '').split(':')[0] === 'Attachments') result.push(cols.colId[i]);
  }
  return result;
}

// La cellule d'une colonne "Pièces jointes" lue via docApi.fetchTable revient balisée comme une
// Liste Grist (['L', id1, id2, ...], vérifié contre un vrai document — voir docs/05, le même
// balisage que celui posé à l'écriture par applyUserActions) plutôt qu'un simple tableau
// d'identifiants : jamais supposé sans ce retrait du marqueur, sous peine de prendre 'L' pour un
// vrai identifiant de pièce jointe.
export function parseAttachmentList(cellValue) {
  if (!Array.isArray(cellValue)) return [];
  return cellValue[0] === 'L' ? cellValue.slice(1) : cellValue;
}

// Nom de fichier de chaque pièce jointe d'une liste d'identifiants, pour les proposer au
// concepteur dans le sélecteur d'image (config-editor.js) — jamais pour les données du
// répondant, qui n'a pas accès à ce sélecteur.
export async function fetchAttachmentFileNames(attIds) {
  const data = await fetchMeta('_grist_Attachments');
  const names = {};
  for (const id of attIds) {
    const i = (data.id || []).indexOf(id);
    names[id] = i >= 0 ? data.fileName[i] : String(id);
  }
  return names;
}

// Télécharge une pièce jointe déjà présente dans le document (choisie par le concepteur dans le
// sélecteur d'image) et la renvoie réduite en data: URL autonome, prête à être stockée dans la
// Definition du formulaire. Jamais une URL vivante vers Grist : le jeton d'accès n'est valable que
// quelques minutes (ttlMsecs, voir getAccessToken) et le répondant d'un lien public n'a de toute
// façon aucune session Grist pour en demander un — l'image doit donc être autonome une fois
// choisie, comme une image collée depuis le presse-papiers. Le jeton passe en paramètre `auth`
// plutôt qu'en cookie de session : seul chemin qui fonctionne depuis l'origine du widget, jamais
// la même que celle du document Grist (voir docs/05-etude-synchro-inter-grist.md, § pièces
// jointes — Grist refuse tout cookie cross-origine, mais sert ce jeton sans condition d'origine).
export async function downloadAttachmentAsDataUrl(attId, imageOptions) {
  const { token, baseUrl } = await grist.docApi.getAccessToken({ readOnly: true });
  const res = await fetch(`${baseUrl}/attachments/${attId}/download?auth=${token}`);
  if (!res.ok) throw httpError(res.status);
  return blobToResizedDataUrl(await res.blob(), imageOptions);
}
export function fillSelect(sel, values, labels, selected) {
  sel.innerHTML = values.map((v, i) => `<option value="${esc(v)}" ${selected != null && String(v) === String(selected) ? 'selected' : ''}>${esc(labels ? labels[i] : v)}</option>`).join('');
}
export async function getFormTableId(vsId) {
  const sections = await fetchMeta('_grist_Views_section');
  const idx = sections.id.indexOf(vsId);
  if (idx < 0) return null;
  return tableIdOfRef(sections.tableRef[idx]);
}
// Crée une section Formulaire et renvoie directement son id, sans jamais avoir à le deviner :
// applyUserActions renvoie déjà l'id créé dans retValues[0].sectionRef (vérifié contre un vrai
// document Grist par tests/grist-env/grist_test_doc.py, qui l'utilise déjà côté harness Python).
// Avant ce correctif (audit du 21 sept 2026), duplicateFormSection et ensureTableGate retrouvaient
// la section créée en comparant deux photographies de _grist_Views_section avant/après, ou en
// prenant l'id le plus grand correspondant à (page, table) : fragile dès qu'une AUTRE section est
// créée n'importe où dans le document pendant cette fenêtre (un autre designer, un autre onglet).
export async function createFormSection(tref, viewRef, tableId) {
  const res = await grist.docApi.applyUserActions([['CreateViewSection', tref, viewRef, 'form', null, tableId]]);
  const sectionId = res.retValues?.[0]?.sectionRef;
  if (sectionId == null) throw new Error('CreateViewSection : identifiant de section absent de la réponse.');
  return sectionId;
}

// Même action, viewRef=0 : Grist crée alors une page TOUTE NEUVE pour cette section, plutôt que
// de poser la section sur une page déjà existante (consigne GFS 013, point 2 - "jamais deux
// formulaires sur le même partage", et consigne GFS 012, point 2, même cause : une section posée
// sur la page du WIDGET lui-même fait recharger ce cadre). Mesuré sur un vrai Grist
// (tests/grist-env/) : CreateViewSection(tref, 0, 'form', null, tableId) renvoie bien un viewRef
// tout nouveau (le compte de _grist_Views augmente de un), jamais une page déjà utilisée par autre
// chose. Cette page neuve n'a encore AUCUN partage : il reste à la personne de cliquer "Publier"
// dessus elle-même (aucune méthode de l'API plugin n'expose la clé que ce bouton génère, voir
// createEmptyForm) avant de coller son lien dans Form+.
export async function createFormSectionOnNewPage(tref, tableId) {
  const res = await grist.docApi.applyUserActions([['CreateViewSection', tref, 0, 'form', null, tableId]]);
  const sectionId = res.retValues?.[0]?.sectionRef;
  const viewRef = res.retValues?.[0]?.viewRef;
  if (sectionId == null || viewRef == null) throw new Error('CreateViewSection : identifiant de section ou de page absent de la réponse.');
  return { sectionId, viewRef };
}

// Nom de la page qu'un CreateViewSection(…, viewRef=0) vient de créer. Le moteur de Grist l'appelle
// « New page » (mesuré, useractions.py), en anglais quelle que soit la langue de l'interface, et
// la range tout en bas de la liste : sans autre repère, la personne ne la retrouve pas (retour
// d'Antoine, 9 nov 2026). On la renomme donc d'après la table. Un geste à part, jamais dans le même
// lot que la création : dans GFS, le manifeste de Form+ ne déclare pas encore l'écriture de
// _grist_Views.name (voir GFS-ETAT.md), le courtier refuserait alors tout le lot. Un refus n'est
// jamais une erreur : on rend le nom que la page garde (celui du moteur), pour que le guide
// le dise tel qu'il s'affiche dans Grist.
export const DEFAULT_NEW_PAGE_NAME = 'New page';
export async function nameFormPage(viewRef, wantedName) {
  try {
    await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Views', viewRef, { name: wantedName }]]);
    return { name: wantedName, renamed: true };
  } catch (e) {
    diag({ event: 'renameFormPageRefused', message: e && e.message });
    return { name: DEFAULT_NEW_PAGE_NAME, renamed: false };
  }
}

// Adresse directe de la page `viewRef` de CE document, ou null quand elle n'est pas sûre. Seule,
// le référent (la page Grist qui encadre le widget) la donne ; dans GFS il porte l'adresse de GFS,
// jamais celle de Grist, donc on passe directement à l'adresse d'API du jeton d'accès (déclarée
// par le manifeste de Form+, rubrique « jeton »), avec l'instance que GFS donne dans son contexte.
export async function gristPageUrl(viewRef, hosted = GfsLink.hosted) {
  if (!hosted) {
    const fromReferrer = pageUrlFromReferrer(document.referrer, viewRef);
    if (fromReferrer) return fromReferrer;
  }
  try {
    const { baseUrl } = await grist.docApi.getAccessToken({ readOnly: true });
    return pageUrlFromBaseUrl(baseUrl, viewRef, GfsLink.context()?.instance);
  } catch (e) {
    return null;
  }
}

// Le formulaire natif `vsId` est-il publié (le geste « Publier » de Grist écrit publish/form dans
// shareOptions de sa section, lisible par Form+ y compris dans GFS) ? null quand la section n'existe
// plus : le guide de publication s'arrête alors de l'attendre.
export async function isSectionPublished(vsId) {
  const sections = await fetchMeta('_grist_Views_section');
  const idx = sections.id.indexOf(vsId);
  if (idx < 0) return null;
  let opt = {};
  try { opt = JSON.parse(sections.shareOptions?.[idx] || '{}') || {}; } catch (e) { /* illisible : non publié */ }
  return !!(opt.publish && opt.form);
}

// Publie le formulaire natif `sectionId` de la page `viewRef` à la place de la personne : les mêmes
// actions que le bouton Publier de Grist (FormView._handleClickPublish, Grist 1.7). Mesuré sur un
// vrai Grist (tests/grist-env/probe-share-key.js, 9 nov 2026) : le serveur tire alors la clé de
// partage au hasard, le formulaire répond en anonyme tout de suite et l'interface de Grist le montre
// publié (Partager, plus de Publier). Seule la CLÉ reste hors de portée d'un widget : il faut que la
// personne la copie dans Grist (« Copier le lien »). Les actions se font l'une après l'autre : la
// ligne de partage créée donne l'identifiant dont la page a besoin. Une page qui a déjà un partage le
// garde (un seul par page : c'est lui qui donne la clé de toutes ses sections publiées, voir
// otherManagedFormOnPage). Lève une erreur au premier refus (GFS tant que son manifeste ne déclare
// pas ces écritures) : l'appelant retombe alors sur le geste à la main.
//
// `shareWith` (consigne GFS 030, point 3) : le `shareRef` d'une AUTRE page déjà publiée, que cette page
// reprend au lieu de créer le sien (« même lien que… ») : deux pages qui portent le même shareRef ouvrent
// leurs deux formulaires avec la même clé (mesuré par GFS, faits vérifiés 91 et 95), donc rien à copier
// pour le second. GFS ouvre alors sa fenêtre « Un seul lien pour deux formulaires ? » à l'écriture du
// shareRef : sa réponse « Refuser » lève GFS_ANNULE avec `formplusStep = 'link'` (le refus du lien commun,
// qui laisse la page sans partage), à distinguer du refus de l'accord de publication qui suit
// (`formplusStep` absent : le partage commun est posé, la section n'est pas publiée).
export async function publishFormSection(viewRef, sectionId, { shareWith = 0 } = {}) {
  const pages = await fetchMeta('_grist_Pages');
  const pi = (pages.viewRef || []).indexOf(viewRef);
  if (pi < 0) throw new Error('page du formulaire introuvable');
  const pageRef = pages.id[pi];
  let shareRef = pages.shareRef ? pages.shareRef[pi] : 0;
  if (shareWith) {
    // Déjà rattachée (un essai précédent a posé le lien commun, l'accord de publication a été refusé) :
    // on ne le réécrit pas, GFS poserait sa fenêtre une seconde fois pour rien.
    if (shareRef !== shareWith) {
      try { await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Pages', pageRef, { shareRef: shareWith }]]); }
      catch (e) { try { e.formplusStep = 'link'; } catch (x) { /* erreur figée : l'étape reste inconnue */ } throw e; }
    }
  } else {
    // Un partage que cette page ne garde que parce qu'un « même lien » a été posé puis non publié (accord
    // refusé, case décochée ensuite) n'est pas le sien : un formulaire qui demande son propre lien ne
    // repart jamais avec la clé d'un autre.
    if (shareRef && (pages.shareRef || []).some((r, i) => i !== pi && r === shareRef)) shareRef = 0;
    if (!shareRef) {
      const linkId = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `fp-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const res = await grist.docApi.applyUserActions([['AddRecord', '_grist_Shares', null, { linkId, options: JSON.stringify({ publish: true }) }]]);
      shareRef = res.retValues?.[0];
      if (!Number.isInteger(shareRef)) throw new Error('AddRecord _grist_Shares : identifiant du partage absent de la réponse');
      await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Pages', pageRef, { shareRef }]]);
    } else {
      await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Shares', shareRef, { options: JSON.stringify({ publish: true }) }]]);
    }
  }
  await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Views_section', sectionId, { shareOptions: JSON.stringify({ publish: true, form: true }) }]]);
}

// Le premier formulaire géré par Form+ qui est publié et dont on connaît la clé, sur une AUTRE page que
// `viewRef` et sous un autre partage : celui dont un nouveau formulaire peut reprendre le lien (consigne
// GFS 030, point 3). La clé est celle que Form+ a retenue en enregistrant ce formulaire (formLink de sa
// Definition) : aucun widget ne peut la lire dans Grist (probe-share-key.js), donc sans elle, pas de lien
// commun. Rend { name, vsId, viewRef, shareRef, link } (link : parseFormLink du lien retenu) ou null.
// Ne lève jamais : une lecture impossible (table absente, GFS qui la refuse) donne simplement null.
export async function findPublishedSiblingForm(viewRef) {
  try {
    const rows = await fetchMeta(formsTable());
    if (!rows || !(rows.id || []).length) return null;
    const sections = await fetchMeta('_grist_Views_section');
    const pages = await fetchMeta('_grist_Pages');
    const mine = (pages.viewRef || []).indexOf(viewRef);
    const myShareRef = mine >= 0 && pages.shareRef ? pages.shareRef[mine] : 0;
    const order = rows.id.map((id, i) => i).sort((a, b) => rows.id[a] - rows.id[b]); // le plus ancien d'abord : « le premier »
    for (const i of order) {
      let def = null; try { def = JSON.parse(rows.Definition?.[i] || 'null'); } catch (e) { continue; }
      if (!def || def.vsId == null || !def.formLink) continue;
      const link = parseFormLink(def.formLink);
      if (!link) continue;
      const si = sections.id.indexOf(def.vsId);
      if (si < 0) continue;
      let opt = {}; try { opt = JSON.parse(sections.shareOptions?.[si] || '{}') || {}; } catch (e) { /* illisible : non publié */ }
      if (!(opt.publish && opt.form)) continue;
      const theirPage = sections.parentId[si];
      if (theirPage === viewRef) continue;
      const pi = (pages.viewRef || []).indexOf(theirPage);
      const shareRef = pi >= 0 && pages.shareRef ? pages.shareRef[pi] : 0;
      if (!shareRef || shareRef === myShareRef) continue;
      return { name: String(rows[formsColumn('name')]?.[i] || def.formTitle || ''), vsId: def.vsId, viewRef: theirPage, shareRef, link };
    }
  } catch (e) { diag({ event: 'siblingFormLookupFailed', message: e && e.message }); }
  return null;
}

// Publie la section `sectionId` sur une page qui a DÉJÀ un partage publié (une autre section de cette
// page l'a été : à la main dans Grist, par exemple la section d'origine d'un formulaire construit avant
// son lien) : seule la section est à marquer, le partage de la page existe et sa clé aussi. Une seule
// écriture, sur _grist_Views_section.shareOptions, que GFS laisse déjà passer (duplicateFormSection,
// ensureTableGate l'utilisent) - contrairement à publishFormSection qui touche aussi au partage.
export async function completeSectionPublication(sectionId) {
  await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Views_section', sectionId, { shareOptions: JSON.stringify({ publish: true, form: true }) }]]);
}

// Lit le formulaire natif `vsId` (champs, listes de choix, mise en page) tel que /forms/ le sert.
// Avec un lien collé (link.api = <hôte>/api/s/<clé>), par la route PUBLIQUE de partage : c'est ce que
// verra le répondant. SANS lien, par la route du DOCUMENT (<hôte>/api/docs/<doc>/forms/<section>) avec
// le jeton d'accès du widget - la voie prévue pour qu'un widget lise le document de la personne qui
// l'utilise (même jeton que le téléchargement des pièces jointes, plus haut). Même réponse : c'est le
// même code côté Grist (DocApi, `/api/docs/:docId/forms/:vsId`), seul l'accès diffère. Ce qui s'en
// passe : construire et prévisualiser le formulaire avant d'avoir copié son lien. Ce qui ne s'en
// passe pas : l'adresse à diffuser et l'envoi d'une réponse par un visiteur (il faut la clé).
export async function fetchNativeForm(vsId, link) {
  let url;
  if (link && link.api) {
    url = `${link.api}/forms/${vsId}`;
  } else {
    const { token, baseUrl } = await grist.docApi.getAccessToken({ readOnly: true });
    url = `${baseUrl}/forms/${vsId}?auth=${encodeURIComponent(token)}`;
  }
  const r = await fetch(url);
  if (!r.ok) throw httpError(r.status);
  return r.json();
}

// CreateViewSection peuple automatiquement la nouvelle section avec un champ par colonne de la
// table (comportement natif de Grist, vérifié sur un vrai document, voir duplicateFormSection
// plus bas) : retire ces champs auto-créés pour qu'une section censée rester vide (portillon
// d'accès, formulaire "vide" créé depuis zéro) le soit réellement.
export async function clearAutoFields(vsId) {
  const fields = await fetchMeta('_grist_Views_section_field');
  const autoFieldIds = [];
  for (let i = 0; i < fields.id.length; i++) if (fields.parentId[i] === vsId) autoFieldIds.push(fields.id[i]);
  if (autoFieldIds.length) {
    await grist.docApi.applyUserActions(autoFieldIds.map(id => ['RemoveRecord', '_grist_Views_section_field', id]));
  }
  return autoFieldIds.length;
}

// Ouvre l'écriture sur une table pour la clé de partage, sans intervention manuelle : crée une
// section Formulaire VIDE sur la page du formulaire principal, et la publie. Seule la présence +
// shareOptions.publish/form comptent pour la règle d'accès (ACLRulesReader._addRulesForShare) —
// le contenu du formulaire n'a aucune importance pour ce droit. Mais CreateViewSection remplit
// la nouvelle section d'un champ par colonne de la table (voir clearAutoFields ci-dessus) : sans
// nettoyage, cette section publiée exposerait un vrai formulaire natif complet sur cette table,
// atteignable par quiconque connaît/devine l'adresse /forms/<clé>/<id-section>, alors que le
// concepteur n'a jamais choisi de publier cette table. Réutilise le partage déjà en place sur
// cette page, n'en crée jamais un nouveau.
export async function ensureTableGate(tableId, viewRef) {
  const tref = await getTableRef(tableId);
  if (!tref) throw new Error(`Table « ${tableId} » introuvable.`);
  // sectionId du formulaire déjà publié pour CETTE table sur cette page, s'il existe : les
  // appelants qui n'ont besoin que d'ouvrir le droit d'écriture (texte/nombre/... écrits
  // ailleurs) l'ignorent, mais une question "Choix depuis une table" écrivant ailleurs en a
  // besoin pour y attacher son champ Référence caché (ensureChoiceField, config-editor.js).
  const sections = await fetchMeta('_grist_Views_section');
  for (let i = 0; i < sections.id.length; i++) {
    if (sections.parentId[i] !== viewRef || sections.tableRef[i] !== tref || sections.parentKey[i] !== 'form') continue;
    let opt = {}; try { opt = JSON.parse(sections.shareOptions[i] || '{}') || {}; } catch (e) { /* ignore */ }
    if (opt.publish && opt.form) return { created: false, sectionId: sections.id[i] };
  }
  const sectionId = await createFormSection(tref, viewRef, tableId);
  await clearAutoFields(sectionId);
  await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Views_section', sectionId, { shareOptions: JSON.stringify({ publish: true, form: true }) }]]);
  return { created: true, sectionId };
}

// Ouvre la lecture d'une table pour une question à choix : colonne Référence cachée sur la
// table du formulaire, attachée au formulaire publié, avec sa "colonne affichée" (visibleCol)
// fixée explicitement — sans elle, ACLRulesReader._shareTableReferencesForForm retombe sur
// l'identifiant numérique de la ligne (colId="id") au lieu du libellé choisi, pour une session
// de partage. Un nom déterministe par (table, colonne) permet de réutiliser le même champ si
// deux questions lisent la même source. Idempotent : peut être rappelé sans risque.
export async function ensureChoiceField(mainTableId, formSectionId, sourceTable, sourceCol) {
  const hiddenColId = `FormPlus_src_${sourceTable}_${sourceCol}`.replace(/[^A-Za-z0-9_]/g, '_');
  if (!(await colExists(mainTableId, hiddenColId))) {
    await grist.docApi.applyUserActions([['AddColumn', mainTableId, hiddenColId, { type: `Ref:${sourceTable}` }]]);
  }
  const colRef = await getColRef(mainTableId, hiddenColId);
  const srcColRef = await getColRef(sourceTable, sourceCol);
  if (srcColRef) {
    await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Tables_column', colRef, { visibleCol: srcColRef }]]);
  }
  const fields = await fetchMeta('_grist_Views_section_field');
  let already = false;
  for (let i = 0; i < fields.id.length; i++) if (fields.parentId[i] === formSectionId && fields.colRef[i] === colRef) already = true;
  if (!already) {
    await grist.docApi.applyUserActions([['AddRecord', '_grist_Views_section_field', null, {
      parentId: formSectionId, colRef, widgetOptions: JSON.stringify({ formIsHidden: true }),
    }]]);
  }
  return hiddenColId;
}

// Même mécanisme qu'ensureChoiceField ci-dessus, pour une question "Liste de références" :
// colonne RefList cachée (plusieurs lignes choisies, pas une seule), même convention de nom
// déterministe par (table, colonne), même fixation de la colonne affichée (visibleCol) pour que
// la session de partage anonyme lise le libellé plutôt que l'identifiant numérique.
export async function ensureRefListField(mainTableId, formSectionId, sourceTable, sourceCol) {
  const hiddenColId = `FormPlus_srcL_${sourceTable}_${sourceCol}`.replace(/[^A-Za-z0-9_]/g, '_');
  if (!(await colExists(mainTableId, hiddenColId))) {
    await grist.docApi.applyUserActions([['AddColumn', mainTableId, hiddenColId, { type: `RefList:${sourceTable}` }]]);
  }
  const colRef = await getColRef(mainTableId, hiddenColId);
  const srcColRef = await getColRef(sourceTable, sourceCol);
  if (srcColRef) {
    await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Tables_column', colRef, { visibleCol: srcColRef }]]);
  }
  const fields = await fetchMeta('_grist_Views_section_field');
  let already = false;
  for (let i = 0; i < fields.id.length; i++) if (fields.parentId[i] === formSectionId && fields.colRef[i] === colRef) already = true;
  if (!already) {
    await grist.docApi.applyUserActions([['AddRecord', '_grist_Views_section_field', null, {
      parentId: formSectionId, colRef, widgetOptions: JSON.stringify({ formIsHidden: true }),
    }]]);
  }
  return hiddenColId;
}

// Type de colonne Grist à créer pour chaque type de question à destination "libre" (toutes sauf
// 'choice'/'reflist', qui gèrent leur propre colonne Référence cachée via ensureChoiceField/
// ensureRefListField ci-dessus) — même correspondance que la lecture inverse utilisée par
// importNativeFields (config-editor.js, SIMPLE_MAP) pour qu'une colonne créée ici soit reconnue
// plus tard comme champ natif compatible si elle est un jour importée dans un autre formulaire.
// 'ranking' et 'map' n'ont pas de type Grist dédié pour ce qu'ils stockent (un ordre, des
// coordonnées) : Texte simple, comme le fait déjà respond.js en écriture.
export const KIND_TO_GRIST_TYPE = {
  text: 'Text', longtext: 'Text', number: 'Numeric', scale: 'Numeric', date: 'Date',
  datetime: 'DateTime', bool: 'Bool', select: 'Choice', multiselect: 'ChoiceList',
  ranking: 'Text', map: 'Text', attachments: 'Attachments', signature: 'Attachments',
  timeslot: 'Choice', // une seule valeur prise dans une liste fixe, comme 'select'
};

// Type Grist réel d'une colonne déjà existante (sans le ":Table" d'un Ref/RefList), ou null si
// elle n'existe pas encore. Partagé par ensureFreeColumn (suffixe numérique en cas de collision
// de type) et saveQuestionFromCard (config-editor.js, détecte un changement de type de QUESTION
// qui rendrait incompatible une colonne de destination choisie avant ce changement — voir son
// commentaire, même principe que ci-dessous : jamais d'écriture silencieuse au mauvais type).
export async function getColumnType(tableId, colId) {
  const cols = await fetchMeta('_grist_Tables_column');
  const tref = await getTableRef(tableId);
  const count = (cols.id || []).length;
  for (let i = 0; i < count; i++) {
    if (cols.parentId?.[i] === tref && cols.colId?.[i] === colId) return (cols.type?.[i] || '').split(':')[0];
  }
  return null;
}

// Comme ensureChoiceField/ensureRefListField : crée la colonne de destination si elle manque
// encore, plutôt que de bloquer l'enregistrement en attendant que le concepteur en choisisse une
// à la main (principe n°5 de la feuille de route, docs/03-roadmap-priorites.md : « les colonnes
// manquantes sont créées »). Nom déduit du libellé de la question (même sanitisation que pour les
// colonnes techniques ci-dessus), avec suffixe numérique en cas de collision avec une colonne
// existante d'un autre type — jamais d'écriture silencieuse dans la colonne de quelqu'un d'autre.
// Idempotent : si la colonne déduite existe déjà avec le type attendu, elle est réutilisée telle
// quelle (même résultat que si le concepteur l'avait choisie à la main).
export async function ensureFreeColumn(tableId, desiredLabel, kind) {
  const type = KIND_TO_GRIST_TYPE[kind] || 'Text';
  let base = String(desiredLabel || '').trim().replace(/[^A-Za-z0-9_]/g, '_').replace(/^_+/, '');
  if (!/^[A-Za-z]/.test(base)) base = (`Field_${base}`).replace(/_+$/, '') || 'Field'; // consigne GFS 040 : Champ devient Field pour les colonnes à venir
  let colId = base;
  let n = 2;
  let existingType = await getColumnType(tableId, colId);
  while (existingType != null && existingType !== type) {
    colId = `${base}_${n++}`;
    existingType = await getColumnType(tableId, colId);
  }
  if (existingType == null) {
    await grist.docApi.applyUserActions([['AddColumn', tableId, colId, { type }]]);
  }
  return colId;
}

// Duplique un formulaire natif déjà publié en une nouvelle section, sur la MÊME page : une clé
// de partage porte sur la PAGE (_grist_Pages.shareRef), jamais sur une section précise (voir
// docs/01-etude-comparative.md, "toutes les sections d'une même page appartiennent au même
// partage"). Poser shareOptions.publish/form sur la nouvelle section suffit donc à la rendre
// utilisable tout de suite sous la clé déjà existante : ni republication, ni nouvelle clé,
// exactement le mécanisme déjà utilisé par ensureTableGate pour ouvrir une AUTRE table. Mêmes
// colonnes, même ordre (parentPos) : les réponses continuent d'atterrir exactement là où le
// concepteur les attendait déjà. Le formulaire source n'est JAMAIS modifié : uniquement des
// lectures dessus, toute écriture vise la section nouvellement créée.
//
// `publish: false` (formulaire pas encore publié, construit avant son lien : voir buildWithoutLink,
// config-editor.js) laisse la copie NON publiée : poser shareOptions sur une page qui n'a pas encore de
// partage laisserait l'interface de Grist dans un état incohérent (copie « publiée » sans clé). La
// copie sera publiée plus tard, par publishFormSection, comme n'importe quel formulaire.
export async function duplicateFormSection(sourceVsId, { publish = true } = {}) {
  const sections = await fetchMeta('_grist_Views_section');
  const srcIdx = sections.id.indexOf(sourceVsId);
  if (srcIdx < 0) throw new Error('Formulaire source introuvable dans ce document.');
  const viewRef = sections.parentId[srcIdx];
  const tableRef = sections.tableRef[srcIdx];
  const tableId = await tableIdOfRef(tableRef);
  if (!tableId) throw new Error('Table du formulaire source introuvable.');

  const newVsId = await createFormSection(tableRef, viewRef, tableId);

  // CreateViewSection peuple automatiquement la nouvelle section avec un champ par colonne de la
  // table (comportement natif de Grist, vérifié sur un vrai document, jamais documenté par
  // ailleurs dans ce dépôt) : on la vide d'abord, sinon chaque colonne se retrouve en double une
  // fois les champs du formulaire source recopiés ci-dessous.
  const fields = await fetchMeta('_grist_Views_section_field');
  const autoFieldIds = [];
  const srcFields = [];
  for (let i = 0; i < fields.id.length; i++) {
    if (fields.parentId[i] === newVsId) autoFieldIds.push(fields.id[i]);
    if (fields.parentId[i] === sourceVsId) {
      srcFields.push({ colRef: fields.colRef[i], widgetOptions: fields.widgetOptions[i], parentPos: fields.parentPos ? fields.parentPos[i] : 0 });
    }
  }
  if (autoFieldIds.length) {
    await grist.docApi.applyUserActions(autoFieldIds.map(id => ['RemoveRecord', '_grist_Views_section_field', id]));
  }
  srcFields.sort((a, b) => (a.parentPos || 0) - (b.parentPos || 0));
  if (srcFields.length) {
    await grist.docApi.applyUserActions(srcFields.map(f => (
      ['AddRecord', '_grist_Views_section_field', null, { parentId: newVsId, colRef: f.colRef, widgetOptions: f.widgetOptions }]
    )));
  }

  // Rend la copie utilisable tout de suite, sous la clé déjà existante. Avant la consigne 007,
  // un marqueur (formplusDuplicate/formplusSource) était aussi écrit ici, dans `options` — plus
  // possible (table FormPlus_Formulaires, voir plus bas) : populateFormPicker reconnaît maintenant
  // une copie gérée par FormPlus en comparant son id aux Definition.vsId déjà enregistrés, et
  // Definition.sourceVsId (saveFormDefinition) garde la même information que formplusSource.
  if (publish) {
    await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Views_section', newVsId, {
      shareOptions: JSON.stringify({ publish: true, form: true }),
    }]]);
  }

  return newVsId;
}

// Détermine la page Grist qui héberge CE widget, sans connaître de vsId de formulaire (utile
// avant même la première génération, ex. pour poser une nouvelle section vide sur la bonne
// page) : d'abord le référent (myPageFromReferrer, fiable dans le cas courant), puis, s'il est
// absent ou ne contient pas de numéro de page (référent bloqué par le navigateur, embed=true…),
// un repli sur les métadonnées, en cherchant l'unique section personnalisée dont l'URL
// correspond à ce widget — même repli que celui déjà utilisé par findViewRefForSection ci-
// dessous, mais utilisable sans lien de formulaire déjà connu.
export async function findMyWidgetPage() {
  const myPage = myPageFromReferrer();
  if (myPage != null) return myPage;
  const sections = await fetchMeta('_grist_Views_section');
  const myFile = location.pathname.split('/').pop();
  const candidates = [];
  for (let i = 0; i < sections.id.length; i++) {
    if (sections.parentKey[i] !== 'custom') continue;
    let o = {}; try { o = JSON.parse(sections.options[i] || '{}') || {}; } catch (e) { /* ignore */ }
    const cv = parseCustomView(o);
    candidates.push({ parentId: sections.parentId[i], url: cv.url || '' });
  }
  const matches = candidates.filter(s => s.url.includes(myFile));
  if (matches.length === 1) return matches[0].parentId;
  if (candidates.length === 1) return candidates[0].parentId;
  return null;
}

export async function findViewRefForSection(vsId) {
  // La clé accordée par le formulaire natif porte sur sa TABLE, pas sur sa page : elle vaut
  // pour tout le document (voir ACLRulesReader._shareTableForForm, aclFormula ne référence que
  // user.ShareRef). Le widget peut donc être sur une page distincte du formulaire natif — page
  // que l'on préfère pour l'adresse finale, puisqu'elle n'affiche pas le formulaire natif.
  const sections = await fetchMeta('_grist_Views_section');
  const idx = sections.id.indexOf(vsId);
  if (idx < 0) return { formPage: null, widgetPage: null, self: null, samePage: null };
  const formPage = sections.parentId[idx];
  const myFile = location.pathname.split('/').pop();
  const candidates = [];
  let onFormPage = 0;
  for (let i = 0; i < sections.id.length; i++) {
    if (sections.parentKey[i] !== 'custom') continue;
    let o = {};
    try { o = JSON.parse(sections.options[i] || '{}') || {}; } catch (e) { /* ignore */ }
    const cv = parseCustomView(o);
    const rec = { id: sections.id[i], parentId: sections.parentId[i], url: cv.url || '', options: o, customView: cv };
    candidates.push(rec);
    if (rec.parentId === formPage) onFormPage++;
  }
  const myPage = myPageFromReferrer();
  let self = null;
  if (myPage != null) {
    const onMyPage = candidates.filter(s => s.parentId === myPage);
    const named = onMyPage.filter(s => s.url.includes(myFile));
    self = named.length === 1 ? named[0] : (onMyPage.length === 1 ? onMyPage[0] : null);
  }
  if (!self) {
    // Repli si le référent est absent ou ne contient pas de numéro de page (ex. embed=true).
    const matches = candidates.filter(s => s.url.includes(myFile));
    self = matches.length === 1 ? matches[0] : (candidates.length === 1 ? candidates[0] : null);
  }
  const widgetPage = myPage ?? (self ? self.parentId : formPage);
  return { formPage, widgetPage, self, samePage: widgetPage === formPage, onFormPage, ambiguous: myPage != null && !self };
}

// ───────────────────────── Définition du formulaire : table FormPlus_Forms (consigne 007) ─────────────────────────
// Avant la 007, la définition (questions, apparence…) vivait dans _grist_Views_section.options
// (persistOptions, repli grist.setOptions) : hébergée dans GFS, cette colonne n'est jamais
// écrite par une app (le courtier refuse), et grist.setOptions/getOptions n'y déclarent aucune
// clé Form+ (silencieux, inopérant). La définition vit donc maintenant dans une table normale du
// document — une ligne par formulaire, lisible et inscriptible comme n'importe quelle autre
// table (manifeste GFS : lit/ecrit "*").
//
// Noms (consigne GFS 040, tout en anglais) : FormPlus_Forms et ses colonnes Name, FormType, ModifiedAt,
// ModifiedBy, Definition, WidgetSectionId pour un document neuf ou mis à jour ; FormPlus_Formulaires et
// Nom, TypeFormulaire, DateModif, ModifiePar, Definition, IdSectionWidget dans un document fait avant, tant
// que la personne n'a pas laissé la fenêtre commune du kit les renommer. L'app lit les deux jeux, sans date
// de fin, et ne crée jamais l'anglais à côté du français (poc/js/names.js : `formsTable()` et `formsColumn()`
// disent ceux du document, `refreshNames()` les relit).
export { FORMS_TABLE, FORMS_TABLE_LEGACY, RESPONDENTS_TABLE, RESPONDENTS_TABLE_LEGACY };

// Consigne GFS 015 : une table que Form+ pose pour elle-même (FormPlus_Forms,
// FormPlus_Respondents, FormPlus_Pub_<vsId>…) ne sert à rien dans un choix de table de l'éditeur
// (source, destination, « table existante ») - un lien public la refuse de toute façon depuis le
// 03/11 (manifeste GFS, permissions.lienPublic), et la table des formulaires en particulier rendrait
// la Definition de tous les formulaires, clés de partage comprises. Le préfixe est le même pour les
// deux jeux de noms.
export function isFormPlusOwnTable(tableId) { return tableId.startsWith('FormPlus_'); }

// Le schéma du document tel que le kit l'attend : { tables: { '<table>': ['<colonne>', …] } }.
export async function readSchema() {
  const tables = await fetchMeta('_grist_Tables');
  const columns = await fetchMeta('_grist_Tables_column');
  const nameByRef = new Map((tables.id || []).map((id, i) => [id, tables.tableId[i]]));
  const schema = { tables: {} };
  for (const name of nameByRef.values()) schema.tables[name] = [];
  for (let i = 0; i < (columns.id || []).length; i++) {
    const owner = nameByRef.get(columns.parentId?.[i]);
    if (owner) schema.tables[owner].push(columns.colId[i]);
  }
  return schema;
}

// Relit les noms que le document a et les pose comme ceux que l'app lit et écrit (names.js). Un document qui porte une table sous
// les DEUX noms : celle qui a des lignes est lue (l'anglaise quand les deux en ont, ou aucune) ; rien n'est renommé ni fusionné.
export async function refreshNames() {
  const schema = await readSchema();
  let chosen = resolveNames(schema);
  if (chosen.both.forms || chosen.both.respondents) {
    const rows = {};
    for (const id of Object.keys(schema.tables)) {
      if (![FORMS_TABLE, FORMS_TABLE_LEGACY, RESPONDENTS_TABLE, RESPONDENTS_TABLE_LEGACY].some(name => name.toLowerCase() === id.toLowerCase())) continue;
      try { rows[id] = ((await fetchMeta(id)).id || []).length; } catch (e) { /* illisible : compte pour zéro */ }
    }
    chosen = resolveNames(schema, rows);
    diag({ event: 'namesBothSets', both: chosen.both, rows });
  }
  return { schema, chosen };
}

// La preuve que cette personne est propriétaire du document (seul un propriétaire a la fenêtre de mise à jour des noms). Dans GFS : ce que GFS en sait, `contexte.role.proprietaire`
// (contrats 5.2 point 8), et rien d'autre (null : « non », jamais une preuve de l'app à la place : GFS n'a déclaré de ce côté que le jeton en lecture seule). Seule : la preuve du
// moteur de partage du kit, GET /webhooks, que Grist réserve aux propriétaires (200 : oui, 403 : non). Tout autre résultat, ou une panne : null (le kit le traite comme « non »).
export async function proveOwner() {
  if (GfsLink.hosted) {
    const role = GfsLink.context() ? GfsLink.context().role : null;
    return role && typeof role.proprietaire === 'boolean' ? role.proprietaire : null;
  }
  try {
    // Mesuré dans un vrai Grist (1.7.22) : avec un jeton en LECTURE SEULE, la route répond 403 « No owner access » même au propriétaire ; il faut le jeton complet. Il ne sert qu'à cette
    // lecture (la liste des webhooks, que l'app ignore) : jamais gardé, jamais envoyé ailleurs qu'au serveur Grist du document.
    const { token, baseUrl } = await grist.docApi.getAccessToken({ readOnly: false });
    const response = await fetch(`${baseUrl}/webhooks?auth=${encodeURIComponent(token)}`);
    if (response.status === 200) return true;
    if (response.status === 403) return false;
    return null;
  } catch (e) { return null; }
}

// Ce que la fenêtre commune du kit demande à l'app (kit/js/names-update/run.js). Un seul lot (`apply`) : une promesse rejetée veut dire que rien n'est passé.
// `rowCount` : les lignes de la table des formulaires et de la table-sonde, comptées avant et après (« N lignes vérifiées »). Ni l'une ni l'autre n'est lourde : la
// première est déjà lue en entier à chaque ouverture, la seconde ne garde jamais de ligne (la consigne GFS 040, point e, demande de ne pas le donner pour une table
// qui peut le devenir ; celle-ci n'est pas celle des réponses, voir GFS-ETAT.md).
export const namesPort = {
  readSchema,
  isOwner: proveOwner,
  readOnly: () => GfsLink.hosted && GfsLink.context() && GfsLink.context().lectureSeule === true,
  apply: actions => grist.docApi.applyUserActions(actions),
  rowCount: async table => ((await fetchMeta(table)).id || []).length,
};

// Au démarrage, avant de lire une table par son nom : relire les noms du document ; s'il y a des noms d'avant à passer en anglais, la fenêtre commune du kit
// (bloquante, seulement pour qui peut le faire, qui dit que les données ne changent pas) ; relire les noms. Jamais un renommage hors de cette fenêtre. Un état
// `wait`, `blocked` ou `skipped`, ou une panne : l'app continue sur les noms que le document a (elle les lit déjà). Ne lève jamais.
export async function updateNames() {
  try {
    const { schema } = await refreshNames();
    if (!renamePlan(schema).length) { diag({ event: 'namesUpdate', state: 'none', names: currentNames() }); return { state: 'none' }; }
  } catch (e) {
    diag({ event: 'namesUpdateUnreadable', message: e && e.message });
    return { state: 'wait' };
  }
  let outcome = { state: 'wait' };
  try {
    outcome = await NamesUpdate.run({ port: namesPort, plan: renamePlan, appName: 'Form+' });
  } catch (e) { diag({ event: 'namesUpdateFailed', message: e && e.message }); }
  try { await refreshNames(); } catch (e) { diag({ event: 'namesUpdateUnreadable', message: e && e.message }); }
  diag({ event: 'namesUpdate', state: outcome.state, held: outcome.held || [], names: currentNames() });
  return outcome;
}

// Une écriture dans une table de Form+ nommée d'après names.js : si Grist répond « introuvable » (un autre onglet ou une autre personne vient de renommer), on relit les
// noms et on recommence UNE fois, avec les noms relus (`build` les relit à chaque appel) ; si cela échoue encore, « Rechargez la page » sans rien écrire de plus (guide des
// apps 1.1, point 15, consigne GFS 040 f). Une erreur d'une autre sorte, ou des noms qui n'ont pas changé : telle quelle.
export async function writeByNames(build) {
  try {
    return await grist.docApi.applyUserActions(build());
  } catch (error) {
    if (!looksLikeMissingName(error)) throw error;
    const before = JSON.stringify(currentNames());
    try { await refreshNames(); } catch (e) { throw error; }
    if (JSON.stringify(currentNames()) === before) throw error;
    try {
      return await grist.docApi.applyUserActions(build());
    } catch (again) {
      // `reloadPage` : l'écran qui montre cette phrase pose le bouton « Recharger la page » à côté (reload.js, consigne GFS 046).
      if (looksLikeMissingName(again)) throw Object.assign(new Error(I18n.t('form.names.reload')), { reloadPage: true });
      throw again;
    }
  }
}

// Repère la section personnalisée (parentKey='custom') qui EST ce widget lui-même — même
// mécanisme de repérage (référent puis nom de fichier) que findMyWidgetPage/findViewRefForSection
// ci-dessus, mais renvoie l'enregistrement de section complet (pas seulement sa page) : c'est
// cette section, pas le formulaire natif qu'elle gère, que IdSectionWidget référence.
async function findMySection() {
  const sections = await fetchMeta('_grist_Views_section');
  const myPage = myPageFromReferrer();
  const myFile = location.pathname.split('/').pop();
  const candidates = [];
  for (let i = 0; i < sections.id.length; i++) {
    if (sections.parentKey[i] !== 'custom') continue;
    let o = {}; try { o = JSON.parse(sections.options[i] || '{}') || {}; } catch (e) { /* ignore */ }
    candidates.push({ id: sections.id[i], parentId: sections.parentId[i], url: parseCustomView(o).url || '', options: o });
  }
  if (myPage != null) {
    const onMyPage = candidates.filter(s => s.parentId === myPage);
    const named = onMyPage.filter(s => s.url.includes(myFile));
    if (named.length === 1) return named[0];
    if (onMyPage.length === 1) return onMyPage[0];
  }
  const matches = candidates.filter(s => s.url.includes(myFile));
  if (matches.length === 1) return matches[0];
  if (candidates.length === 1) return candidates[0];
  return null;
}

// L'index de la ligne la plus récente (ModifiedAt, puis le plus grand identifiant) parmi celles dont WidgetSectionId vaut `sectionId` ; -1 s'il n'y en a aucune.
export function newestRowIndex(table, sectionId) {
  const sections = table[formsColumn('widgetSectionId')] || [];
  const stamps = table[formsColumn('modifiedAt')] || [];
  let best = -1;
  for (let i = 0; i < sections.length; i++) {
    if (sections[i] !== sectionId) continue;
    if (best < 0) { best = i; continue; }
    const a = Number(stamps[i]) || 0, b = Number(stamps[best]) || 0;
    if (a > b || (a === b && table.id[i] > table.id[best])) best = i;
  }
  return best;
}

// Résout la Définition de CETTE instance de widget au démarrage, sans jamais dépendre de
// grist.onOptions()/getOptions() au-delà du simple signal « prêt » (opts n'est plus lu) :
// repère sa propre section (ci-dessus), cherche sa ligne dans la table des formulaires
// (WidgetSectionId, ou IdSectionWidget avant le renommage) si elle existe déjà, et ne retombe sur l'ancien
// _grist_Views_section.options.customView.widgetOptions (lecture directe, toujours permise,
// jamais via grist.onOptions) que si aucune ligne n'a encore été créée — formulaires faits avant
// la 007, migrés vers la table dès le premier enregistrement (saveFormDefinition plus bas).
export async function resolveMyDefinition() {
  let self;
  try { self = await findMySection(); } catch (e) { diag({ event: 'resolveMyDefinition-self-failed', message: e.message }); return {}; }
  if (!self) return {};
  try {
    const table = await fetchMeta(formsTable());
    // Plusieurs lignes pour ce même widget (un changement de source en créait une seconde avant le 23 déc 2026, et les documents faits depuis en gardent la trace) :
    // la dernière écrite, celle de la personne qui a changé de source en dernier, jamais la première trouvée (l'ancien formulaire).
    const idx = newestRowIndex(table, self.id);
    if (idx >= 0) {
      let def = {}; try { def = JSON.parse(table.Definition[idx] || '{}') || {}; } catch (e) { /* ignore */ }
      // Mis en cache pour que le premier saveFormDefinition() ne réécrive jamais Nom ni ne
      // rescanne la table (consigne GFS 009 : comparer au formTitle lu ou écrit en dernier).
      // Hors GFS, self.id identifie bien CE formulaire ; dans GFS, self est la section partagée
      // de l'hôte, et cette ligne peut être celle d'un AUTRE formulaire ouvert avant lui - une
      // ambiguïté que seule la porte "ouvrir" de la consigne 010 lèvera.
      state.formRowId = table.id[idx];
      state.formRowVsId = def.vsId ?? null;
      state.formRowTitle = def.formTitle;
      return def;
    }
  } catch (e) { diag({ event: 'resolveMyDefinition-table-failed', message: e.message }); }
  // Repli : formulaire pas encore migré (ou table pas encore créée).
  const cv = parseCustomView(self.options);
  return (cv && typeof cv.widgetOptions === 'object' && cv.widgetOptions) ? cv.widgetOptions : {};
}

// Résout la Définition d'UNE ligne précise de la table des formulaires, par son identifiant - jamais
// par self.id (consigne GFS 010, point 2) : c'est ce que donne la porte "ouvrir" de GFS
// (GfsLink.opening()/onOpen, fichier.id), et c'est la seule façon fiable d'ouvrir UN formulaire
// précis dans GFS, où resolveMyDefinition() ci-dessus reste ambiguë (section hôte partagée,
// consigne 008). Rend null si la ligne n'existe plus (jamais une Définition vide à la place).
export async function loadDefinitionByRowId(rowId) {
  const id = Number(rowId);
  if (!Number.isFinite(id)) return null;
  const table = await fetchMeta(formsTable());
  const idx = (table.id || []).indexOf(id);
  if (idx < 0) return null;
  let def = null; try { def = JSON.parse(table.Definition?.[idx] || 'null'); } catch (e) { /* ignore */ }
  if (!def) return null;
  state.formRowId = table.id[idx];
  state.formRowVsId = def.vsId ?? null;
  state.formRowTitle = def.formTitle;
  return def;
}

// Crée la table des formulaires (FormPlus_Forms) avec l'accord de la personne (une fenêtre du kit, règle 4 du guide
// GFS) si elle n'existe pas encore sous AUCUN des deux noms (jamais l'anglaise à côté de la française, consigne GFS
// 040 c) ; sinon, s'assure que ses colonnes sont toutes présentes, sous le jeu de noms qu'a le document
// (idempotent, jamais d'écriture dans une colonne absente ailleurs dans ce module). Ne pose plus
// de portillon (ensureTableGate) depuis la consigne GFS 008 : mesuré sur un vrai Grist, il
// n'ouvre PAS la lecture de la table à une session de partage (restreinte à rec.id==0, donc à
// aucune ligne réelle), et laisse en revanche n'importe quel visiteur du lien y AJOUTER une
// ligne quelconque - un risque sans aucun bénéfice. Voir ensureRespondentDefinitionField plus bas
// pour comment un répondant reçoit malgré tout la Définition. Jamais appelée depuis
// saveFormDefinition lui-même : un seul point d'entrée, generate() (voir config-editor.js), pour
// qu'une frappe dans les champs d'apparence ne déclenche jamais cette fenêtre de consentement à
// chaque sauvegarde automatique.
export async function ensureFormulairesTable() {
  // Les noms du document, relus ici : un document dont la table s'appelle encore FormPlus_Formulaires ne doit jamais en voir naître une anglaise.
  try { await refreshNames(); } catch (e) { diag({ event: 'ensureFormulairesTable-names-failed', message: e && e.message }); }
  let tref = await getTableRef(formsTable());
  if (!tref) {
    const ok = await Dialogs.confirm({
      title: I18n.t('form.editor.formulairesTableTitle'),
      message: I18n.t('form.editor.formulairesTableMsg'),
      confirmLabel: I18n.t('form.editor.formulairesTableConfirm'),
    });
    if (!ok) throw new Error(I18n.t('form.editor.formulairesTableDeclined'));
    await grist.docApi.applyUserActions([['AddTable', FORMS_TABLE, FORMS_COLUMNS.map(({ id, type }) => ({ id, type }))]]);
    adoptEnglishForms();
    // Jamais supposé : l'identifiant réel de la table nouvellement créée est relu, pas déduit.
    tref = await getTableRef(formsTable());
    if (!tref) throw new Error(I18n.t('form.editor.tableCreateFailed'));
  } else {
    // Consigne GFS 012, point 7 : une table déjà là peut dater d'avant la 008, quand
    // ensureFormulairesTable posait encore un portillon (ensureTableGate) pour elle - jamais sur
    // une table qu'on vient de créer à l'instant ci-dessus, qui ne peut pas encore en porter un.
    await removeStaleFormulairesGate(tref);
  }
  // Une colonne manquante se crée sous le jeu de noms de sa table (formsColumn) : le français dans une table encore française, pour qu'un renommage ultérieur la prenne avec les autres.
  for (const { key, type } of FORMS_COLUMNS) {
    const colId = formsColumn(key);
    if (!(await colExists(formsTable(), colId))) {
      await grist.docApi.applyUserActions([['AddColumn', formsTable(), colId, { type }]]);
    }
  }
}

// Repère un portillon publié hérité de l'ancien ensureTableGate (avant la consigne GFS 008,
// commit 038dd1b) : une section Formulaire visant la table des formulaires, encore publiée
// (shareOptions.publish et .form). RemoveViewSection n'est pas un verbe que GFS laisse passer
// (contrats.md, 3.3 point 2) : on ne retire pas la section elle-même, on la dépublie (même
// mécanisme d'UpdateRecord que celui qui la publie ailleurs dans ce module) - le risque mesuré
// (n'importe quel visiteur d'un lien sur cette page y ajoute une ligne) disparaît tout autant.
// Avec l'accord de la personne (guide 1.1, point 4) ; un refus laisse la porte comme avant, sans
// bloquer le reste de generate().
async function removeStaleFormulairesGate(tref) {
  const sections = await fetchMeta('_grist_Views_section');
  for (let i = 0; i < sections.id.length; i++) {
    if (sections.tableRef[i] !== tref || sections.parentKey[i] !== 'form') continue;
    let opt = {}; try { opt = JSON.parse(sections.shareOptions[i] || '{}') || {}; } catch (e) { /* ignore */ }
    if (!opt.publish || !opt.form) continue;
    const ok = await Dialogs.confirm({
      title: I18n.t('form.editor.staleGateTitle'),
      message: I18n.t('form.editor.staleGateMsg', { table: formsTable() }),
      confirmLabel: I18n.t('form.editor.staleGateConfirm'),
    });
    if (ok) await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Views_section', sections.id[i], { shareOptions: '{}' }]]);
    return; // une seule porte possible par construction (ensureTableGate ne publiait qu'une fois)
  }
}

// Donne à un répondant la Définition de CE formulaire (consigne GFS 008, point 3 ; revu par la
// consigne GFS 013, point 1), par le seul mécanisme qui marche réellement en session de partage
// anonyme - mesuré sur un vrai Grist (tests/grist-env/), le même déjà utilisé par
// ensureChoiceField/ensureRefListField ci-dessus pour "Choix depuis une table" : une colonne
// Référence CACHÉE sur la table cible du formulaire natif, affichant la colonne "Definition" de
// la table visée, posée comme champ masqué sur la section publiée. Le script d'API de Grist
// expose alors son "refValues" (les lignes de la table visée, avec leur colonne affichée) dans la
// réponse PUBLIQUE de /forms/<clé>/<section>.
//
// Avant la 013, cette colonne visait FormPlus_Formulaires, aujourd'hui FormPlus_Forms (une table PARTAGÉE par tous les
// formulaires du document) : refValues rendait alors TOUTES ses lignes, pas seulement celle de ce
// formulaire - mesuré sur un vrai Grist (tests/grist-env/) : le lien d'un formulaire A rendait la
// Definition de TOUS les autres formulaires B, C... du document, clé de partage et adresse
// publique comprises (celles que la personne garde privées). Corrigé : chaque formulaire publié a
// maintenant sa PROPRE table d'une seule ligne (FormPlus_Pub_<vsId>, ci-dessous) et sa PROPRE
// colonne cachée (FormPlusDef_<vsId>) - refValues ne peut alors plus rendre qu'UNE ligne, celle de
// CE formulaire. Testé sur un vrai Grist : refValues ne contient plus que la Definition du
// formulaire demandé, jamais celle d'un autre (voir GFS-ETAT.md, consigne 013).
export function publicationTableId(vsId) { return `FormPlus_Pub_${vsId}`; }
export function definitionFieldColId(vsId) { return `FormPlusDef_${vsId}`; }

// Crée (si besoin) la petite table d'UN SEUL formulaire et y maintient SA SEULE ligne - jamais une
// deuxième : idempotent, rappelable à chaque enregistrement (saveConfig). Couverte par le même
// accord que la table des formulaires (une table technique par formulaire publié, voir le message de
// consentement d'ensureFormulairesTable) : pas de nouvelle fenêtre à chaque formulaire.
async function ensurePublicationRow(vsId, definitionJson) {
  const tableId = publicationTableId(vsId);
  let tref = await getTableRef(tableId);
  if (!tref) {
    await grist.docApi.applyUserActions([['AddTable', tableId, [{ id: 'Definition', type: 'Text' }]]]);
    tref = await getTableRef(tableId);
    if (!tref) throw new Error(`Table « ${tableId} » introuvable après sa création.`);
  }
  const table = await fetchMeta(tableId);
  const ids = table.id || [];
  if (ids.length === 0) {
    await grist.docApi.applyUserActions([['AddRecord', tableId, null, { Definition: definitionJson }]]);
  } else {
    await grist.docApi.applyUserActions([['UpdateRecord', tableId, ids[0], { Definition: definitionJson }]]);
    // Ne devrait jamais arriver (une seule ligne y est jamais écrite ci-dessus) : retrait des
    // lignes en trop plutôt que de laisser une ancienne Definition lisible en même temps.
    for (let i = 1; i < ids.length; i++) {
      await grist.docApi.applyUserActions([['RemoveRecord', tableId, ids[i]]]);
    }
  }
  return tableId;
}

export async function ensureRespondentDefinitionField(mainTableId, formSectionId, definitionJson) {
  const vsId = formSectionId;
  const pubTableId = await ensurePublicationRow(vsId, definitionJson);
  const hiddenColId = definitionFieldColId(vsId);
  if (!(await colExists(mainTableId, hiddenColId))) {
    await grist.docApi.applyUserActions([['AddColumn', mainTableId, hiddenColId, { type: `Ref:${pubTableId}` }]]);
  }
  const colRef = await getColRef(mainTableId, hiddenColId);
  const defColRef = await getColRef(pubTableId, 'Definition');
  if (defColRef) {
    await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Tables_column', colRef, { visibleCol: defColRef }]]);
  }
  const fields = await fetchMeta('_grist_Views_section_field');
  const cols = await fetchMeta('_grist_Tables_column');
  const colIdByRef = {};
  for (let i = 0; i < (cols.id || []).length; i++) colIdByRef[cols.id[i]] = cols.colId[i];
  const otherDefCol = /^FormPlusDef(_\d+)?$/;
  const removals = [];
  let myFieldId = null;
  let alreadyHidden = false;
  for (let i = 0; i < fields.id.length; i++) {
    if (fields.parentId[i] !== formSectionId) continue;
    if (fields.colRef[i] === colRef) {
      myFieldId = fields.id[i];
      let opt = {}; try { opt = JSON.parse(fields.widgetOptions[i] || '{}') || {}; } catch (e) { /* ignore */ }
      alreadyHidden = opt.formIsHidden === true;
      continue;
    }
    // Retire tout AUTRE champ-définition de Form+ présent sur CETTE section : un formulaire
    // natif posé APRÈS la colonne cachée d'un AUTRE formulaire en hérite automatiquement un champ
    // à sa création (CreateViewSection peuple un champ par colonne déjà existante, voir
    // duplicateFormSection) - mesuré (consigne GFS 012, point 5, et 013, point 1) : sans ce
    // retrait, le lien de CE formulaire rendrait aussi, via refValues, la Definition du formulaire
    // auquel appartient cette colonne. "FormPlusDef" (sans suffixe) est l'ancien nom, partagé
    // avant la 013 : également retiré ici, pour les documents déjà touchés par une version
    // antérieure (consigne GFS 012, point 7, et 013, "documents déjà publiés").
    const colId = colIdByRef[fields.colRef[i]];
    if (colId && otherDefCol.test(colId) && colId !== hiddenColId) removals.push(fields.id[i]);
  }
  if (removals.length) {
    await grist.docApi.applyUserActions(removals.map(id => ['RemoveRecord', '_grist_Views_section_field', id]));
  }
  if (myFieldId == null) {
    await grist.docApi.applyUserActions([['AddRecord', '_grist_Views_section_field', null, {
      parentId: formSectionId, colRef, widgetOptions: JSON.stringify({ formIsHidden: true }),
    }]]);
  } else if (!alreadyHidden) {
    await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Views_section_field', myFieldId, {
      widgetOptions: JSON.stringify({ formIsHidden: true }),
    }]]);
  }
  return hiddenColId;
}

// Écrit la Définition de self (la section de CE widget) dans sa ligne de la table des formulaires,
// la crée si c'est la première fois. Suppose la table déjà créée (ensureFormulairesTable,
// appelée une seule fois par generate()) : si elle manque encore (jamais générée, ou fenêtre de
// consentement refusée), échoue simplement — à l'appelant (saveConfig) de retomber sur "non
// enregistré", jamais de nouvelle tentative de création ici.
// Retrouve, dans une table déjà lue par fetchMeta, l'index de la ligne dont la Definition porte
// ce vsId - jamais par IdSectionWidget (self.id) : dans GFS, toutes les instances de FormPlus
// partagent la MÊME section hôte (consigne GFS 008), qui ne distingue donc pas un formulaire
// d'un autre. vsId, lui, est propre à chaque formulaire, dans GFS comme hors GFS.
function findRowIndexByVsId(table, vsId) {
  const ids = table.id || [];
  for (let i = 0; i < ids.length; i++) {
    let def; try { def = JSON.parse(table.Definition?.[i] || 'null'); } catch (e) { continue; }
    if (def && def.vsId === vsId) return i;
  }
  return -1;
}

export async function saveFormDefinition(self, saved) {
  let tref = await getTableRef(formsTable());
  if (!tref) {
    // Un renommage venu d'un autre onglet ou d'une autre personne : on relit les noms et on recommence une fois (consigne GFS 040 f).
    try { await refreshNames(); } catch (e) { /* la table manque vraiment : l'erreur ci-dessous le dit */ }
    tref = await getTableRef(formsTable());
  }
  if (!tref) throw new Error(`Table « ${formsTable()} » introuvable.`);
  let rowId = null;
  let knownTitle; // formTitle déjà lu ou écrit pour ce vsId, pour ne jamais remettre un nom que GFS aurait posé (consigne 009)
  if (state.formRowVsId === saved.vsId) {
    rowId = state.formRowId;
    knownTitle = state.formRowTitle;
  } else {
    const table = await fetchMeta(formsTable());
    const idx = findRowIndexByVsId(table, saved.vsId);
    if (idx >= 0) {
      rowId = table.id[idx];
      let def = {}; try { def = JSON.parse(table.Definition[idx] || '{}') || {}; } catch (e) { /* ignore */ }
      knownTitle = def.formTitle;
    }
  }
  // Les colonnes se nomment d'après le document (formsColumn) : relu à chaque appel, pour qu'une nouvelle tentative après un renommage venu d'ailleurs (writeByNames) écrive sous les noms relus.
  const withName = rowId == null || knownTitle !== saved.formTitle;
  const fieldsNow = () => {
    const fields = {
      [formsColumn('formType')]: 'formulaire',
      [formsColumn('modifiedAt')]: Math.floor(Date.now() / 1000),
      [formsColumn('modifiedBy')]: 'Form+',
      Definition: JSON.stringify(saved),
      // Diagnostic / repli hors GFS seulement : ne sert plus à retrouver la ligne (voir ci-dessus).
      [formsColumn('widgetSectionId')]: self.id,
    };
    // Name entre dans le lot seulement à la création, ou quand la personne a changé le titre dans
    // Form+ depuis la dernière lecture/écriture : un nom posé par GFS (son explorateur renomme en
    // écrivant Name seul, consigne 009) ne doit jamais être défait par l'enregistrement suivant.
    if (withName) fields[formsColumn('name')] = saved.formTitle || I18n.t('form.editor.defaultFormulaireName');
    return fields;
  };
  if (rowId != null) {
    await writeByNames(() => [['UpdateRecord', formsTable(), rowId, fieldsNow()]]);
  } else {
    // À la création, Name est déjà dans les champs (rowId est encore null ci-dessus) : pas besoin de
    // le rajouter ici.
    const res = await writeByNames(() => [['AddRecord', formsTable(), null, fieldsNow()]]);
    rowId = res.retValues?.[0];
    if (rowId == null) {
      // Jamais supposé, comme pour AddTable ci-dessus : relecture explicite si la création n'a
      // pas renvoyé l'id directement.
      const table = await fetchMeta(formsTable());
      const idx = findRowIndexByVsId(table, saved.vsId);
      rowId = idx >= 0 ? table.id[idx] : null;
    }
  }
  state.formRowId = rowId;
  state.formRowVsId = saved.vsId;
  state.formRowTitle = saved.formTitle;
  rememberOpenRow(rowId);
  return rowId;
}

// La ligne de FormPlus_Forms que l'éditeur montre, gardée chez GFS (consigne GFS 010, point 4) : un cadre refait (changement de langue, « Recharger la page », consigne 046) n'a plus
// d'ouverture à donner, ou donne celle du tout premier clic ; c'est cette ligne qui le fait rouvrir CE formulaire (main.js). Posée quand un formulaire est ouvert (openRow) ET quand il
// vient d'être écrit pour la première fois dans ce cadre (construit d'après un lien, « Construire d'abord », un modèle, une copie) : sans cela, un formulaire créé ici ne se rouvrirait pas.
export const GFS_OPEN_ROW_KEY = 'formplus_open_row';
export function rememberOpenRow(rowId) {
  if (GfsLink.hosted && rowId != null) GfsLink.storageSet(GFS_OPEN_ROW_KEY, String(rowId));
}

// Les vsId déjà gérés par FormPlus (copies créées par duplicateFormSection) : un ensemble des
// Definition.vsId de chaque ligne déjà enregistrée, pour que populateFormPicker (config-editor.js)
// les exclue de la liste des formulaires natifs proposés — remplace l'ancien marqueur
// formplusDuplicate (_grist_Views_section.options, plus écrit depuis la 007).
export async function fetchManagedVsIds() {
  try {
    const table = await fetchMeta(formsTable());
    const vsIds = new Set();
    (table.Definition || []).forEach((d) => {
      try { const def = JSON.parse(d || '{}') || {}; if (def.vsId != null) vsIds.add(def.vsId); } catch (e) { /* ignore */ }
    });
    return vsIds;
  } catch (e) {
    return new Set();
  }
}

// Consigne GFS 013, point 2 : "un formulaire a sa page et ne remplit que les tables qu'il remplit
// vraiment : jamais deux formulaires sur le même partage" - mesuré sur un vrai Grist
// (tests/grist-env/) qu'une clé de partage ouvre l'écriture dans TOUTES les tables visées par une
// section de formulaire publiée sur SA page, quel que soit le lien précis utilisé pour y entrer :
// le lien d'un formulaire A donne donc aussi, de fait, l'écriture dans la table d'un formulaire B
// géré par FormPlus si A et B partagent leur page. Avant de dupliquer un nouveau lien sur la page
// d'un formulaire déjà pasté, on vérifie ici qu'AUCUN AUTRE formulaire déjà géré par FormPlus (une
// ligne de la table des formulaires, vsId différent de celui qu'on s'apprête à dupliquer) n'a sa
// propre section sur cette même page - pour refuser plutôt que de créer silencieusement ce risque.
export async function otherManagedFormOnPage(page, excludeVsId) {
  const managed = await fetchManagedVsIds();
  managed.delete(excludeVsId);
  if (managed.size === 0) return null;
  const sections = await fetchMeta('_grist_Views_section');
  for (let i = 0; i < sections.id.length; i++) {
    if (sections.parentId[i] === page && managed.has(sections.id[i])) return sections.id[i];
  }
  return null;
}

// ───────────────────────── Réponses aux appels de GFS « supprimer »/« dupliquer » (consignes 020/021) ─────────────────────────
// Lit une ligne de la table des formulaires par son identifiant, SANS jamais toucher au cache
// state.formRowId/-VsId/-Title (contrairement à loadDefinitionByRowId, fait pour la porte "ouvrir"
// de GFS, où la ligne lue EST ensuite la ligne affichée par ce widget) : « supprimer » et
// « dupliquer » agissent sur un fichier qui n'est pas forcément celui déjà ouvert dans cette
// instance - un enregistrement automatique qui suivrait écrirait sinon dans la ligne du mauvais
// formulaire.
async function readFormRow(rowId) {
  const id = Number(rowId);
  if (!Number.isFinite(id)) return null;
  const table = await fetchMeta(formsTable());
  const idx = (table.id || []).indexOf(id);
  if (idx < 0) return null;
  let def = null; try { def = JSON.parse(table.Definition?.[idx] || 'null'); } catch (e) { /* ignore */ }
  return def ? { rowId: table.id[idx], def } : null;
}

// Consigne GFS 020 : ferme le lien public d'un formulaire avant que GFS ne retire sa ligne de
// la table des formulaires (il la garde lui-même, dans GFS_Corbeille, pour pouvoir la restaurer) -
// Form+ ne touche à rien d'autre : ni la ligne, ni FormPlus_Pub_<vsId> et ses réponses, ni la
// définition. Rend true si le lien est fermé (ou l'était déjà, ou la ligne/sa section n'existent
// déjà plus - rien à fermer n'est pas une erreur) ; lève une erreur seulement si la fermeture
// elle-même échoue (écriture refusée).
export async function closeManagedFormPublicLink(rowId) {
  const row = await readFormRow(rowId);
  if (!row || row.def.vsId == null) return true;
  const sections = await fetchMeta('_grist_Views_section');
  const idx = sections.id.indexOf(row.def.vsId);
  if (idx < 0) return true;
  let opt = {}; try { opt = JSON.parse(sections.shareOptions[idx] || '{}') || {}; } catch (e) { /* ignore */ }
  if (opt.publish || opt.form) {
    await grist.docApi.applyUserActions([['UpdateRecord', '_grist_Views_section', row.def.vsId, { shareOptions: '{}' }]]);
  }
  return true;
}

// Consigne GFS 021 : copie un formulaire géré par Form+ en entier (sa section native, sa
// définition, ses questions) sous le nom donné par GFS (le premier nom libre, déjà calculé par
// lui), avec sa PROPRE table de réponses, vide - jamais celle du formulaire source, pour ne jamais
// y mélanger les réponses déjà reçues par l'original avec celles, à venir, de la copie. Jamais
// publiée : nouvelle page (createFormSectionOnNewPage), donc sans aucune clé de partage, comme un
// formulaire créé de zéro (createEmptyForm) - la personne republie elle-même, à sa façon, quand
// elle le veut.
// Limite connue, documentée dans GFS-ETAT.md : seules les colonnes des questions qui écrivent dans
// LA TABLE PRINCIPALE du formulaire source sont dupliquées ; une question qui écrit dans une AUTRE
// table (combo « Écrire dans » de l'éditeur) continue de viser cette même autre table, partagée
// avec l'original - recopier aussi cette autre table est hors de portée de cette consigne.
// Rend null si la ligne source ou sa section n'existent plus (rien à copier, pas une erreur).
export async function duplicateManagedForm(rowId, nom) {
  const row = await readFormRow(rowId);
  if (!row || row.def.vsId == null) return null;
  const def = row.def;
  const srcTableId = await getFormTableId(def.vsId);
  if (!srcTableId) return null;

  const questions = def.questions || [];
  const mainColIds = [...new Set(questions.filter(q => q.writeCol && (q.writeTable || srcTableId) === srcTableId).map(q => q.writeCol))];
  const colDefs = [];
  if (mainColIds.length) {
    const cols = await fetchMeta('_grist_Tables_column');
    const tref = await getTableRef(srcTableId);
    const typeByColId = {};
    for (let i = 0; i < (cols.id || []).length; i++) if (cols.parentId[i] === tref) typeByColId[cols.colId[i]] = cols.type[i];
    for (const colId of mainColIds) colDefs.push({ id: colId, type: typeByColId[colId] || 'Text' });
  }

  let newTableId = null;
  {
    const base = `${srcTableId}_copy`; // consigne GFS 040 : _copie devient _copy pour les copies à venir (rien d'existant n'est renommé)
    let name = base;
    let n = 1;
    while (await getTableRef(name)) { name = `${base}_${++n}`; }
    await grist.docApi.applyUserActions([['AddTable', name, colDefs.length ? colDefs : [{ id: 'A', type: 'Text' }]]]);
    if (await getTableRef(name)) newTableId = name;
  }
  if (!newTableId) throw new Error('Table de réponses introuvable après sa création.');
  const newTref = await getTableRef(newTableId);
  const { sectionId: newVsId, viewRef: newViewRef } = await createFormSectionOnNewPage(newTref, newTableId);
  await clearAutoFields(newVsId);

  const newQuestions = questions.map(q => (
    (q.writeCol && (q.writeTable || srcTableId) === srcTableId) ? { ...q, writeTable: newTableId } : { ...q }
  ));
  const clone = {
    ...def, vsId: newVsId, viewRef: null, sourceVsId: null, formLink: null, shareKey: null, publicUrl: null,
    formTitle: nom, questions: newQuestions,
  };
  const res = await writeByNames(() => [['AddRecord', formsTable(), null, {
    [formsColumn('name')]: nom, [formsColumn('formType')]: 'formulaire', [formsColumn('modifiedAt')]: Math.floor(Date.now() / 1000),
    [formsColumn('modifiedBy')]: 'Form+', Definition: JSON.stringify(clone),
  }]]);
  const newRowId = res.retValues?.[0];
  if (newRowId == null) throw new Error('Copie créée, mais identifiant de ligne introuvable.');
  // Consigne GFS 026, point 3 : la copie crée une table (newTableId, la table de réponses du
  // formulaire copié) sans fenêtre d'accord - choix délibéré, jamais un oubli (voir le commentaire
  // au-dessus de l'appel à GfsLink.onDuplicate, main.js) : rendu ici pour que main.js le dise dans
  // `dit`, à la personne qui a cliqué « Dupliquer ».
  return { id: newRowId, tableId: newTableId };
}

// ───────────────────────── Mode interne : identité réelle du répondant ─────────────────────────
// Mécanisme documenté par la communauté Grist, pas une API officielle (voir
// formplus-identite-mode-interne.md, mémoire projet) : une colonne "formule déclencheur" (colonne
// de données, pas une formule classique, mais calculée côté serveur une seule fois, à la création
// de la ligne) peut lire `user.Email`, qui vaut la vraie adresse de qui exécute l'action — MAIS
// seulement pour une session réellement authentifiée dans le document. Une session de partage
// anonyme (le mode public habituel de FormPlus) reçoit toujours `anon@getgrist.com`, quelle que
// soit la formule. C'est pour ça que le mode interne n'a de sens que pour un widget ouvert
// directement sur une page Grist (grist.docApi disponible), jamais pour le lien public.
//
// Non vérifié en direct sur un vrai document Grist depuis cet environnement (pas d'accès réseau,
// voir formplus-sandbox-network-limits, mémoire projet) : isFormula:false + formula posée +
// recalcWhen:0 est la convention documentée pour "Appliquer aux nouveaux enregistrements" côté
// serveur Grist. À confirmer par Antoine sur un document réel avant de s'y fier en production — le
// mode interne reste de toute façon "confort, pas sécurité" (docs/01-etude-comparative.md, section
// 6.5) : seules les règles d'accès du document protègent vraiment une donnée sensible, la
// réservation de question n'est qu'un affichage adapté, jamais un contrôle d'accès réel.
// La table-sonde se nomme FormPlus_Respondents (FormPlus_Repondants dans un document fait avant la consigne GFS 040, tant qu'elle n'a pas été renommée) : respondentsTable(),
// relue par refreshNames(). La colonne Email ne change pas (RESPONDENT_EMAIL_COL).

// Crée, si elle manque encore, une table technique partagée par TOUS les formulaires du document
// (pas une par formulaire : la même sonde d'identité sert à tous). Idempotent, rappelable sans
// risque à chaque activation du mode interne dans l'éditeur. Consigne GFS 012, point 6 : la table
// naissait jusqu'ici sans fenêtre d'accord (contrairement à la table des formulaires) - guide 1.1,
// point 4, une table ne se crée qu'avec l'accord de la personne.
export async function ensureRespondentProbeTable() {
  const colInfo = { type: 'Text', isFormula: false, formula: 'user.Email', recalcWhen: 0 };
  // Jamais FormPlus_Respondents à côté d'une FormPlus_Repondants déjà là (consigne GFS 040 c) : les noms du document sont relus ici.
  try { await refreshNames(); } catch (e) { diag({ event: 'ensureRespondentProbeTable-names-failed', message: e && e.message }); }
  if (!(await getTableRef(respondentsTable()))) {
    const ok = await Dialogs.confirm({
      title: I18n.t('form.editor.repondantsTableTitle'),
      message: I18n.t('form.editor.repondantsTableMsg'),
      confirmLabel: I18n.t('form.editor.repondantsTableConfirm'),
    });
    if (!ok) throw new Error(I18n.t('form.editor.repondantsTableDeclined'));
    await grist.docApi.applyUserActions([['AddTable', RESPONDENTS_TABLE, [{ id: RESPONDENT_EMAIL_COL, ...colInfo }]]]);
    adoptEnglishRespondents();
    return RESPONDENTS_TABLE;
  }
  if (!(await colExists(respondentsTable(), RESPONDENT_EMAIL_COL))) {
    await grist.docApi.applyUserActions([['AddColumn', respondentsTable(), RESPONDENT_EMAIL_COL, colInfo]]);
  }
  return respondentsTable();
}

// Résout l'identité réelle de qui consulte CE widget EN CE MOMENT (jamais celle, figée, d'une
// réponse déjà enregistrée) : pose une ligne jetable dans la table-sonde ci-dessus, relit la
// valeur que Grist vient de calculer côté serveur pour CETTE ligne, puis la retire — aucune ligne
// ne s'accumule au fil des consultations. Renvoie null si le mode interne n'a encore jamais été
// activé (table absente), si l'écriture est refusée (répondant sans droit d'écriture réel sur ce
// document, malgré un `window.grist` présent), ou si l'identité résolue est celle d'une session de
// partage anonyme (`anon@getgrist.com`, ex. widget ouvert via #form= en aperçu) : dans tous ces
// cas, traité comme une identité inconnue par l'appelant (respond.js), jamais comme une erreur
// bloquante pour le reste du formulaire.
export async function probeRespondentIdentity() {
  const tref = await getTableRef(respondentsTable());
  if (!tref) return null;
  let rowId;
  try {
    const res = await writeByNames(() => [['AddRecord', respondentsTable(), null, {}]]);
    rowId = res.retValues?.[0];
    if (rowId == null) return null;
  } catch (e) {
    diag({ event: 'probeRespondentIdentity-addrecord-failed', message: e.message });
    return null;
  }
  let email = null;
  try {
    const data = await fetchMeta(respondentsTable());
    const idx = (data.id || []).indexOf(rowId);
    email = idx >= 0 ? (data[RESPONDENT_EMAIL_COL]?.[idx] || null) : null;
  } catch (e) {
    diag({ event: 'probeRespondentIdentity-reread-failed', message: e.message });
  }
  grist.docApi.applyUserActions([['RemoveRecord', respondentsTable(), rowId]])
    .catch(e => diag({ event: 'probeRespondentIdentity-cleanup-failed', message: e.message }));
  if (email === 'anon@getgrist.com') return null;
  return email;
}

// Deux pistes écartées, chacune pour une raison précise et vérifiée :
// - le paramètre "readonly" transmis à l'iframe reflète le mode du DOCUMENT, pas les droits
//   réels de la session (une session de partage reçoit access=full, readonly=false, comme le
//   concepteur) ;
// - un jeton d'accès (getAccessToken) ne couvre QUE le contenu d'un document, tables et
//   cellules, jamais ses métadonnées (qui a accès, propriétaires...) — documenté explicitement
//   dans GristAPI.ts. Un appel à un point d'API réservé aux propriétaires (usersForViewAs) y
//   échoue donc systématiquement par 403, même pour le vrai propriétaire.
//
// Piste retenue : grist.docApi.applyUserActions() passe par la session complète du widget, pas
// par un jeton à portée réduite. On y teste une action de SCHÉMA (ajouter puis aussitôt retirer
// une colonne technique jetable, en un seul lot, un unique geste annulable) sur la table du
// formulaire. La modification du schéma est explicitement et sans exception interdite à toute
// session de partage par ACLRulesReader._addDefaultShareRules ("-S" générique sur "*"), à la
// différence de l'écriture dans une table _grist_* qui n'est, elle, pas couverte. Réussite =
// droits d'édition réels sur le document (concepteur) ; échec = session de partage anonyme.
export async function probeCanEdit(vsId) {
  let tableId;
  try {
    tableId = await getFormTableId(vsId);
  } catch (e) {
    diag({ event: 'probeCanEdit-lookup-failed', message: e.message, vsId });
    return false;
  }
  if (!tableId) { diag({ event: 'probeCanEdit-no-table', vsId }); return false; }
  const probeCol = '_FormPlus_probe_' + Date.now();
  try {
    // Seul l'ajout fait foi (refusé sans exception à une session de partage) : un souci sur le
    // nettoyage qui suit ne doit pas, à tort, faire conclure à une session anonyme.
    await grist.docApi.applyUserActions([['AddColumn', tableId, probeCol, { type: 'Text' }]]);
  } catch (e) {
    diag({ event: 'probeCanEdit-addcolumn-failed', message: e.message, tableId, probeCol });
    return false;
  }
  grist.docApi.applyUserActions([['RemoveColumn', tableId, probeCol]])
    .catch(e => diag({ event: 'probeCanEdit-cleanup-failed', message: e.message, tableId, probeCol }));
  return true;
}

