// Consigne GFS 043 (règle 16 du guide des apps, « toujours enregistré ») : ce que la personne TAPE dans l'éditeur est écrit dans le
// document sans qu'elle ait rien d'autre à faire, un instant après sa dernière frappe (800 ms) et au plus tard 2,5 s après la
// première frappe pas encore écrite. Avant, un texte tapé dans le titre d'une question déjà enregistrée, ou dans un réglage du
// formulaire, ne partait qu'en QUITTANT le champ : une page reconstruite par Grist (ou le cadre détruit par GFS) entre-temps perdait
// la frappe en silence.
//
// Le moteur est celui du kit (`Autosave`, kit/js/autosave.js, 0.42.0) : jamais deux écritures à la fois, un geste fait pendant
// une écriture en programme une autre, une écriture refusée se réessaie (1 s, 3 s, 8 s) et l'état dit `error`, `flush()` écrit tout
// de suite ce qui attend (la réponse de l'app à l'appel `fermer` de GFS), `guardPage` écrit quand la page est cachée ou quittée.
//
// Ce que Form+ ajoute au moteur : QUOI écrire. Chaque source de frappe (« settings » : les réglages du formulaire ; « card:<id> » : une
// question déjà enregistrée) pose une fonction qui écrit ce qui lui est propre ; le moteur les appelle l'une après l'autre. Une
// fonction rend `false` (ou lève) quand Grist a refusé : elle reste alors à écrire. Une source déjà écrite par ailleurs (la
// question qu'on vient de quitter écrit déjà par son « focusout ») s'oublie avec `forget`.
//
// Ce que ce module ne fait PAS : créer une question toute neuve pendant qu'on la tape. Une question neuve s'écrit encore quand on
// quitte sa carte (config-editor.js, wireCardFooter) : l'écrire à la première pause donnerait à sa colonne de destination un nom
// tiré d'un libellé à moitié tapé. C'est dit dans GFS-ETAT.md (consigne 043).
import { Autosave, guardPage } from '../../kit/js/autosave.js';

// `clock`, `delay`, `maxWait` et `retry` ne servent qu'aux essais (une horloge de test, des délais courts).
export function createEditorAutosave({ clock, delay, maxWait, retry } = {}) {
  const writers = new Map(); // clé -> () => Promise<boolean> (vrai quand c'est écrit)
  const options = { exists: () => true };
  if (clock) options.clock = clock;
  if (delay !== undefined) options.delay = delay;
  if (maxWait !== undefined) options.maxWait = maxWait;
  if (retry !== undefined) options.retry = retry;
  const autosave = new Autosave({
    ...options,
    write: async () => {
      let refused = false;
      for (const [key, writer] of [...writers]) {
        writers.delete(key); // une frappe pendant l'écriture repose sa propre fonction, qui part ensuite
        let written = false;
        try { written = (await writer()) !== false; } catch (e) { written = false; }
        if (!written) {
          refused = true;
          if (!writers.has(key)) writers.set(key, writer);
        }
      }
      if (refused) throw new Error('Grist a refusé l’enregistrement');
    },
  });
  // Les écritures de « quitter une carte » qui partent par un autre chemin que le moteur (le focusout d'une carte écrit tout de suite) : flush les attend.
  const inflight = new Set();
  return {
    // La personne vient de taper dans `key` : `writer` écrira ce qui est propre à cette source.
    touch(key, writer) {
      writers.set(key, writer);
      autosave.touch();
    },
    // Une écriture déjà partie par un autre chemin : `flush` attend qu'elle finisse (appel « fermer » de GFS) avant de dire que tout est écrit.
    track(promise) {
      inflight.add(promise);
      promise.then(() => inflight.delete(promise), () => inflight.delete(promise));
      return promise;
    },
    // Cette source vient d'être écrite par un autre chemin (quitter le champ, supprimer la question) : rien de plus à écrire pour elle.
    forget(key) { writers.delete(key); },
    // Écrit tout de suite ce qui attend ; vrai quand tout est écrit, faux quand Grist refuse encore (l'appelant propose alors d'abandonner).
    flush: async () => {
      await Promise.allSettled([...inflight]);
      return autosave.flush();
    },
    get dirty() { return autosave.dirty; },
    get state() { return autosave.state; },
    get pendingKeys() { return [...writers.keys()]; },
    onState: (fn) => autosave.onState(fn),
    // Page cachée ou quittée : ce qui attend part tout de suite.
    guard: (target) => guardPage(autosave, target),
    stop: () => autosave.stop(),
  };
}

// L'éditeur de la page : un seul moteur, comme il n'y a qu'un formulaire ouvert à la fois dans un cadre.
export const editorAutosave = createEditorAutosave();
