// Les noms que Form+ pose dans le document de la personne : deux jeux, l'anglais (celui que l'app écrit désormais, consigne
// GFS 040) et le français (celui des documents faits avant). Ce module ne touche ni au document ni à la page : il juge un
// schéma que l'app lui donne et dit quels noms lire, quel lot de renommage proposer. Aucun renommage ne part d'ici : seule la
// fenêtre commune du kit (kit/js/names-update, appelée par grist-meta.js) renomme, avec l'accord de la personne.
//
// Ce qui change de nom (liste donnée à GFS dans GFS-ETAT.md, « Demandes à GFS », lue par sa consigne 042) :
//   FormPlus_Formulaires → FormPlus_Forms     Nom → Name · TypeFormulaire → FormType · DateModif → ModifiedAt · ModifiePar → ModifiedBy · IdSectionWidget → WidgetSectionId
//   FormPlus_Repondants  → FormPlus_Respondents (sa colonne Email ne change pas)
// Ce qui ne change JAMAIS : FormPlus_Pub_<vsId> et FormPlusDef_<vsId> (un visiteur d'un lien public les retrouve par ce nom exact),
// FormPlus_src_*, la colonne Definition, Email, les valeurs `formulaire` (FormType) et `Form+` (ModifiedBy).

export const FORMS_TABLE = 'FormPlus_Forms';
export const FORMS_TABLE_LEGACY = 'FormPlus_Formulaires';
export const RESPONDENTS_TABLE = 'FormPlus_Respondents';
export const RESPONDENTS_TABLE_LEGACY = 'FormPlus_Repondants';
export const RESPONDENT_EMAIL_COL = 'Email';

// Les colonnes de la table des formulaires : clé de l'app, nom anglais, nom français d'avant (null : le même mot), type à la création.
export const FORMS_COLUMNS = [
  { key: 'name', id: 'Name', legacy: 'Nom', type: 'Text' },
  { key: 'formType', id: 'FormType', legacy: 'TypeFormulaire', type: 'Text' },
  { key: 'modifiedAt', id: 'ModifiedAt', legacy: 'DateModif', type: 'DateTime' },
  { key: 'modifiedBy', id: 'ModifiedBy', legacy: 'ModifiePar', type: 'Text' },
  { key: 'definition', id: 'Definition', legacy: null, type: 'Text' },
  // Colonne propre à Form+, au-delà des quatre que GFS lit (son manifeste, « colonnes ») : relie une ligne à SA section de widget.
  { key: 'widgetSectionId', id: 'WidgetSectionId', legacy: 'IdSectionWidget', type: 'Numeric' },
];

const lower = value => String(value ?? '').toLowerCase();

// Les noms que l'app lit et écrit maintenant : l'anglais tant que rien d'autre n'a été vu dans le document (`resolveNames`).
const live = {
  formsTable: FORMS_TABLE,
  formsColumns: Object.fromEntries(FORMS_COLUMNS.map(column => [column.key, column.id])),
  respondentsTable: RESPONDENTS_TABLE,
};

export const formsTable = () => live.formsTable;
export const formsColumn = key => live.formsColumns[key];
export const respondentsTable = () => live.respondentsTable;
export const currentNames = () => JSON.parse(JSON.stringify(live));

// Les identifiants du document sont insensibles à la casse (Grist ne distingue pas `nom` de `Nom`) : on cherche sans casse et on rend l'identifiant tel que le document l'écrit.
function findKey(map, wanted) {
  const target = lower(wanted);
  return Object.keys(map || {}).find(key => lower(key) === target) || null;
}
const findColumn = (columns, wanted) => (columns || []).find(column => lower(column) === lower(wanted)) || null;

// Quels noms lire, d'après le schéma du document `{ tables: { '<table>': ['<colonne>', …] } }`.
//   • une table qui n'existe que sous un jeu de noms : celui-là ; sous les deux : celle qui a des lignes, l'anglaise quand les deux en ont ou aucune (`rows`: { '<table>': n }, facultatif) ;
//   • une table sous aucun nom : l'anglais (c'est celui que l'app créera) ;
//   • chaque colonne se lit sous le nom qui existe dans la table choisie, l'anglais quand les deux existent ; une colonne absente se créera sous le jeu de sa table (français dans une table
//     encore française, pour qu'un renommage ultérieur la prenne avec les autres, anglais ailleurs).
// `both` dit les tables que le document porte sous les deux noms (l'app lit l'une, ne renomme pas, ne fusionne pas).
export function chooseNames(schema, rows = {}) {
  const tables = (schema && schema.tables) || {};
  const pick = (english, legacy) => {
    const en = findKey(tables, english);
    const fr = findKey(tables, legacy);
    if (en && fr) return { id: (rows[fr] || 0) > 0 && !((rows[en] || 0) > 0) ? fr : en, both: true };
    if (en || fr) return { id: en || fr, both: false };
    return { id: english, both: false };
  };
  const forms = pick(FORMS_TABLE, FORMS_TABLE_LEGACY);
  const respondents = pick(RESPONDENTS_TABLE, RESPONDENTS_TABLE_LEGACY);
  const formsIsLegacy = lower(forms.id) === lower(FORMS_TABLE_LEGACY);
  const present = (tables[findKey(tables, forms.id)] || []);
  const columns = {};
  for (const column of FORMS_COLUMNS) {
    columns[column.key] = findColumn(present, column.id) || (column.legacy && findColumn(present, column.legacy)) || (formsIsLegacy && column.legacy) || column.id;
  }
  return { formsTable: forms.id, formsColumns: columns, respondentsTable: respondents.id, both: { forms: forms.both, respondents: respondents.both } };
}

// Pose les noms jugés ci-dessus comme ceux que l'app lit et écrit. Rend ce qui a changé (pour le journal).
export function applyNames(chosen) {
  const before = JSON.stringify(live);
  live.formsTable = chosen.formsTable;
  live.formsColumns = { ...chosen.formsColumns };
  live.respondentsTable = chosen.respondentsTable;
  return before !== JSON.stringify(live);
}
export const resolveNames = (schema, rows) => { const chosen = chooseNames(schema, rows); applyNames(chosen); return chosen; };
const englishColumns = () => Object.fromEntries(FORMS_COLUMNS.map(column => [column.key, column.id]));
export function resetNames() {
  applyNames({ formsTable: FORMS_TABLE, formsColumns: englishColumns(), respondentsTable: RESPONDENTS_TABLE });
}
// L'app vient de créer la table anglaise (aucune des deux n'existait) : c'est elle qu'on lit désormais, sans toucher aux noms de l'autre table.
export const adoptEnglishForms = () => applyNames({ ...currentNames(), formsTable: FORMS_TABLE, formsColumns: englishColumns() });
export const adoptEnglishRespondents = () => applyNames({ ...currentNames(), respondentsTable: RESPONDENTS_TABLE });

// Le lot de renommage de l'app, d'après les noms que le document a MAINTENANT (le kit le recalcule juste avant de l'envoyer : un autre onglet a pu passer avant). Rien quand
// le document n'a que l'anglais ; jamais un nom d'arrivée déjà pris (document aux deux jeux : rien, c'est à la personne de les réunir). Le libellé de chaque colonne suit son nom.
export function renamePlan(schema) {
  const tables = (schema && schema.tables) || {};
  const actions = [];
  const english = findKey(tables, FORMS_TABLE);
  const legacy = findKey(tables, FORMS_TABLE_LEGACY);
  // Les deux tables existent (ou aucune) : rien à renommer. Seule la française : elle devient l'anglaise, colonnes comprises. Seule l'anglaise : ses colonnes encore françaises (un
  // renommage fait à moitié, par une version plus ancienne ou à la main) sont renommées.
  if (legacy && !english) actions.push(['RenameTable', legacy, FORMS_TABLE]);
  const formsId = legacy && !english ? FORMS_TABLE : (!legacy && english ? english : null);
  if (formsId) {
    const columns = tables[legacy || english] || [];
    for (const column of FORMS_COLUMNS) {
      if (!column.legacy) continue;
      const old = findColumn(columns, column.legacy);
      if (!old || findColumn(columns, column.id)) continue; // absente, ou le nom d'arrivée existe déjà : on n'y touche pas
      actions.push(['RenameColumn', formsId, old, column.id], ['ModifyColumn', formsId, column.id, { label: column.id }]);
    }
  }
  const respondentsLegacy = findKey(tables, RESPONDENTS_TABLE_LEGACY);
  if (respondentsLegacy && !findKey(tables, RESPONDENTS_TABLE)) actions.push(['RenameTable', respondentsLegacy, RESPONDENTS_TABLE]);
  return actions;
}

// Une erreur de Grist qui dit qu'une table ou une colonne n'existe pas (le renommage vient d'un autre onglet ou d'une autre personne) : on relit les noms et on recommence une fois.
export const looksLikeMissingName = error => /KeyError|not found|introuvable|no such|unknown|invalid (table|column)|does not exist/i.test(String((error && error.message) || error || ''));
