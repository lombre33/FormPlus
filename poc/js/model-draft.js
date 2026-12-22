// Consigne GFS 045 (guide des apps 1.1, règles 4 et 16) : « Depuis un modèle » n'écrit RIEN dans le document avant « Créer ce formulaire »
// (aucune table, aucune page, aucune ligne : la règle 4 veut l'accord de la personne), mais ce qu'elle TAPE dans le panneau du modèle ne se perd
// pas (la règle 16, « aucun texte tapé ne se perd »). Ce qu'elle tape se réduit à une chose : le nom de la table qui recevra les réponses
// (`#modelTable`, config-editor.js). Ce module le garde, modèle par modèle, dans le stockage que GFS donne à l'app (`GfsLink.storageSet`,
// contrats 5.3 : une ligne du rangement de la personne dans le document, JAMAIS une table de Form+, une page ni le formulaire) :
//   - il est écrit dès le premier caractère, puis 0,8 s après la dernière frappe (le moteur `Autosave` du kit, comme l'éditeur : editor-autosave.js) ;
//   - il revient si la fenêtre se ferme, si la page se recharge ou si l'app est rouverte (main.js, config-editor.js : le panneau se rouvre sur le
//     nom tapé, ou l'écran de départ propose de le reprendre) ;
//   - il ne s'efface que par « Créer ce formulaire » (quand le formulaire est créé) ou par « Abandonner » (le bouton de l'écran de départ).
// Une clé par modèle (`formplus_model_draft.<modèle>`) : taper dans un autre modèle ne remplace jamais le nom tapé dans le premier.
// Hors de GFS, `GfsLink.storage*` écrit dans le navigateur (le panneau d'un modèle ne s'ouvre de toute façon que depuis GFS).
import { Autosave, guardPage } from '../../kit/js/autosave.js';
import { GfsLink } from '../../kit/js/gfs-link.js';
import { findModel, MODELS } from './templates.js';

// Les clés sont à Form+ (contrats 5.3, point 2 : 1 à 64 signes parmi A-Z a-z 0-9 _ . : -). Dites dans le README (« Stockage dans le navigateur »).
export const MODEL_DRAFT_PREFIX = 'formplus_model_draft.';
const keyOf = (modelId) => `${MODEL_DRAFT_PREFIX}${modelId}`;
const TABLE_MAX = 200; // un nom de table n'est jamais aussi long ; le stockage de GFS a un quota d'un Mo pour toute l'app

// `store` (storageGet, storageSet), `models`, `now`, `clock`, `delay`, `maxWait` et `retry` ne servent qu'aux essais.
export function createModelDraft({ store = GfsLink, models = MODELS, now = () => Date.now(), clock, delay, maxWait, retry } = {}) {
  const pending = new Map(); // modèle -> { table, at } à écrire, ou null à effacer
  const stored = new Set(); // les modèles dont une valeur est déjà dans le stockage : leurs frappes suivantes se groupent (le moteur écrit tout de suite la toute première)
  let current = null; // le modèle de la dernière frappe
  const options = { exists: () => stored.has(current) };
  if (clock) options.clock = clock;
  if (delay !== undefined) options.delay = delay;
  if (maxWait !== undefined) options.maxWait = maxWait;
  if (retry !== undefined) options.retry = retry;
  const autosave = new Autosave({
    ...options,
    write: async () => {
      // `storageSet` rend faux quand GFS n'a rendu aucun espace à l'app ou que le navigateur refuse : l'app marche sans (contrats 5.3, point 7),
      // il n'y a rien à réessayer ; le brouillon ne vaut alors que pour la page.
      for (const [model, value] of [...pending]) {
        pending.delete(model);
        store.storageSet(keyOf(model), value ? JSON.stringify(value) : null);
        if (value) stored.add(model); else stored.delete(model);
      }
    },
  });

  // Ce que le modèle `model` garde : { table, at }, ou null. Ce qui attend d'être écrit passe devant ce que le stockage porte (la frappe est plus récente).
  function entry(model) {
    let raw;
    if (pending.has(model)) raw = pending.get(model);
    else { try { raw = JSON.parse(store.storageGet(keyOf(model)) || 'null'); } catch (e) { return null; } }
    if (!raw || typeof raw !== 'object' || typeof raw.table !== 'string' || !raw.table.trim()) return null; // rien de tapé : rien à garder
    return { table: raw.table.slice(0, TABLE_MAX), at: Number.isFinite(raw.at) ? raw.at : 0 };
  }

  return {
    // Le brouillon du modèle `model` : { model, table }, ou null.
    // Sans argument : le plus récent, tous modèles confondus (le panneau qu'on rouvre, la proposition de l'écran de départ). Un modèle que cette version de
    // Form+ ne connaît plus, une valeur illisible, un nom de table vide : rien (et rien n'est effacé).
    read(model) {
      if (model !== undefined) {
        const found = findModel(model) && entry(model);
        return found ? { model, table: found.table } : null;
      }
      let best = null;
      for (const m of models) {
        const found = entry(m.id);
        if (found && (!best || found.at > best.at)) best = { model: m.id, table: found.table, at: found.at };
      }
      return best && { model: best.model, table: best.table };
    },
    // La personne vient de taper `table` dans le panneau du modèle `model`.
    touch(model, table) {
      if (!findModel(model)) return;
      current = model;
      pending.set(model, { table: String(table == null ? '' : table).slice(0, TABLE_MAX), at: now() });
      autosave.touch();
    },
    // Le formulaire est créé d'après ce modèle, ou la personne abandonne : son brouillon s'efface.
    clear(model) {
      if (!findModel(model)) return Promise.resolve(true);
      current = model;
      pending.set(model, null);
      autosave.touch();
      return autosave.flush();
    },
    // Écrit tout de suite ce qui attend (la réponse à l'appel `fermer` de GFS, main.js). Vrai quand tout est écrit.
    flush: () => autosave.flush(),
    get dirty() { return autosave.dirty; },
    // Page cachée ou quittée : ce qui attend part tout de suite.
    guard: (target) => guardPage(autosave, target),
    stop: () => autosave.stop(),
  };
}

export const modelDraft = createModelDraft();
