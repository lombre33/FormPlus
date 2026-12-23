// Ce que Form+ ajoute aux composants communs du kit (kit/js/composants.js, consigne GFS 047) : trois gestes répétés dans l'éditeur, rien qui dessine. Le bouton, le grisé, l'onglet,
// l'écran vide et le titre viennent du kit ; ne rien en recopier ici.
import { Components } from '../../kit/js/composants.js';
import { Grey } from '../../kit/js/grey.js';

// Grise un bouton qui ne peut pas servir tout de suite (la raison en infobulle, et au clic) ; raison vide : il redevient normal.
export const grey = (el, reason) => Components.grey(el, reason);
export const isGrey = (el) => Grey.is(el);

// Un bouton dont le geste est en route : grisé lui aussi, mais un clic de plus n'ouvre rien (le message à côté dit déjà où en est le geste). `reason` vide : c'est fini.
export function busy(el, reason) {
  Grey.set(el, reason, {});
  if (reason) el.setAttribute('aria-busy', 'true'); else el.removeAttribute('aria-busy');
}

// Un choix entre deux ou trois boutons côte à côte (`.seg`, css/widget.css ; le kit n'a pas de composant pour cela) : celui qui vaut est marqué à l'écran et dit aux lecteurs d'écran.
export function markChoice(buttons, isChosen) {
  buttons.forEach((b) => {
    const chosen = !!isChosen(b);
    b.classList.toggle('active', chosen);
    b.setAttribute('aria-pressed', String(chosen));
  });
}

// Une icône de icons.js (du texte, jamais une donnée du document) en nœud, pour Components.emptyState.
export function iconNode(svg) {
  const tpl = document.createElement('template');
  tpl.innerHTML = svg;
  return tpl.content.firstElementChild;
}
