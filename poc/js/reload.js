// Consigne GFS 046 (règle 17 du guide des apps, « jamais d'impasse ») : la phrase « Rechargez la page » (form.names.reload : les noms des tables viennent de changer
// ailleurs, grist-meta.js writeByNames) a son bouton « Recharger la page ».
//   - Dans GFS : `GfsLink.reload()` (kit 0.49.0, contrats 5.4 point 27). GFS demande à l'app de se fermer (`onClose`, raison `rechargement` : main.js, le même chemin que tout
//     départ, donc ce qui attend est écrit d'abord et, si Grist refuse encore, la fenêtre « Abandonner et quitter / Annuler » s'ouvre), puis refait le cadre. « Annuler » laisse tout
//     en place : `reload()` rend alors faux. GFS rouvre le formulaire que l'éditeur montrait (main.js : la ligne gardée sous GFS_OPEN_ROW_KEY ; GFS donne, quand le manifeste de
//     l'app déclare `ouverture.rechargement`, l'ouverture `{ fichier: null, raison: 'rechargement' }` à la place de celle du premier clic).
//   - Un GFS d'avant (qui rejette l'appel par `GFS_INCONNU`) ou qui le refuse : le repli est celui d'avant la consigne, `location.reload()`, après la même question de départ.
//   - Hors de GFS : `location.reload()`, après la même question de départ (une réponse commencée, ce que l'éditeur n'a pas fini d'écrire).
import { GfsLink } from '../../kit/js/gfs-link.js';
import { I18n } from '../../kit/js/i18n.js';
import './strings.js'; // enregistre form.* avant tout usage de I18n.t() au chargement de ce module (voir strings.js)
import { diag } from './diag.js';
import { busy } from './ui.js';

// Posée juste avant `GfsLink.reload()` (chez GFS, `GfsLink.storageSet`) et lue au démarrage du cadre refait : « ce cadre vient d'un rechargement demandé par la personne » -
// il rouvre alors le formulaire que l'éditeur montrait (GFS_OPEN_ROW_KEY), jamais celui de la toute première ouverture que GFS rendrait à une app qui ne déclare pas
// `ouverture.rechargement`. Effacée dès qu'elle est lue, ou quand la personne reste (`reload()` rend faux).
export const GFS_RELOAD_KEY = 'formplus_reload';

export function reloadButtonHtml() {
  return `<button type="button" class="gf-btn gf-btn-sm" data-reload-app>${I18n.t('form.names.reloadBtn')}</button>`;
}

// `gfs`, `leave` et `reload` ne servent qu'aux essais (la vraie page ne peut pas se recharger sous la suite d'essais).
// `leave()` rend vrai quand la page peut partir (ce qui attend est écrit, ou la personne abandonne).
export function createReloader({ gfs = GfsLink, leave = async () => true, reload = () => location.reload() } = {}) {
  let busy = false;
  return async function reloadApp() {
    if (busy) return false; // un seul rechargement à la fois (deux clics)
    busy = true;
    try {
      if (gfs.hosted) {
        gfs.storageSet(GFS_RELOAD_KEY, '1');
        try {
          await gfs.reload(); // ne revient pas quand le cadre est refait
          gfs.storageSet(GFS_RELOAD_KEY, null);
          return false; // la personne reste : tout est en place
        } catch (e) {
          gfs.storageSet(GFS_RELOAD_KEY, null);
          diag({ event: 'gfsReloadFailed', code: e && e.code, message: e && e.message });
        }
      }
      if (!(await leave())) return false;
      reload();
      return true;
    } finally { busy = false; }
  };
}

let leaveGuard = async () => true;
// Posé par main.js : la question de départ (confirmLeaveIfPending).
export function setReloadGuard(fn) { leaveGuard = fn; }
export const reloadApp = createReloader({ leave: () => leaveGuard() });

// Un seul écouteur pour tous les boutons « Recharger la page » (ils sont écrits dans des messages d'erreur redessinés).
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const button = e.target && e.target.closest && e.target.closest('[data-reload-app]');
    if (!button) return;
    busy(button, I18n.t('form.busy'));
    reloadApp().finally(() => { if (button.isConnected) busy(button, ''); });
  });
}
