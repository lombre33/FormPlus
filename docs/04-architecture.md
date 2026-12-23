# Architecture du widget (état réel du code, 18 septembre 2026)

Ce document décrit ce que fait `poc/widget.html` et les modules sous `poc/js/`, pas ce qui était
envisagé. La feuille de route (`03-roadmap-priorites.md`) avait annoncé TypeScript, Vite et une
table `FormBuilder_Forms` : rien de tout cela n'existe. Le widget est un ensemble de modules
JavaScript natifs (ES modules), sans build, sans dépendance à installer, servis tels quels par
GitHub Pages. Ce document remplace cette annonce par ce qui est réellement en place.

## Pourquoi pas de build

Le widget est chargé par Grist comme URL personnalisée : un lien statique, sans étape de
compilation possible côté hébergeur (GitHub Pages sert des fichiers, rien de plus). Ajouter Vite
ou TypeScript demanderait une étape de build avant chaque déploiement, un risque de complexité
sans bénéfice mesurable pour un widget qui reste sous 3000 lignes au total. Les modules ES
natifs (`<script type="module">`, `import`/`export`) offrent déjà l'organisation en fichiers
sans cette étape : c'est le compromis retenu ici.

## Un fichier, deux écrans

`poc/widget.html` est le point d'entrée unique, chargé deux fois par Grist selon le contexte :

- **Écran de configuration** (concepteur, accès complet) : coller le lien du formulaire natif
  publié, régler les questions supplémentaires, l'apparence, obtenir l'adresse à diffuser.
- **Écran répondant** (`renderFill`) : lit `/forms/<clé>/<section>` via l'API REST anonyme,
  affiche les champs natifs puis les questions supplémentaires, valide et envoie.

Le mode dépend de la Definition déjà enregistrée (`formLink` présent ou non, voir plus bas « Où vit
la configuration ») ; un formulaire sans `formLink` mais avec `vsId` est un formulaire **construit avant son lien** :
éditeur ouvert, bandeau de rappel, aperçu par la route du document (`fetchNativeForm`), adresse à diffuser éteinte jusqu'au collage et du fragment d'URL : `#test` (suite de tests), `#form=` (secours hors
iframe). Voir `poc/README-poc.md` pour le détail de chaque mode.

## Modules (`poc/js/`)

Un rôle par fichier, chargé depuis `main.js` (le seul `<script type="module">` de la page) :

| Module | Rôle |
|---|---|
| `dom.js` | `$`, `esc`, `uid`, `show`, `cssEsc` — utilitaires DOM sans état |
| `icons.js` | Icônes SVG en ligne, aucune dépendance externe |
| `kinds.js` | Types de question (`KINDS`), ensembles `LAYOUT_KINDS`/`SINGLE_CHOICE_KINDS` |
| `theme.js` | Thème clair/sombre du répondant, couleur d'accent personnalisée |
| `links.js` | Analyse du lien de formulaire (`parseFormLink`, `countLinks` : un seul lien à la fois), décodage des options stockées, migration de l'ancien format |
| `errors.js` | Les erreurs en mots (audit du 23 déc 2026) : `httpError(status, detail)` garde le code HTTP dans l'erreur, `plainError(e)` le traduit (introuvable, refusé, serveur, réseau) au lieu de « HTTP 404 » ou « Failed to fetch » ; le détail brut part dans `diag()` |
| `diag.js` | Journal de diagnostic affiché dans les écrans (`#diag`, `#diag-fill`) |
| `state.js` | État mutable partagé entre l'écran de configuration et le rendu répondant (un seul objet, voir plus bas) |
| `grist-meta.js` | Lecture des métadonnées du document (`_grist_Views_section`…), table `FormPlus_Forms` (`ensureFormulairesTable`, `saveFormDefinition`, `resolveMyDefinition` (la ligne la plus récente du widget, `newestRowIndex`), `fetchManagedVsIds`), la mise à jour des noms au démarrage (`updateNames`, `refreshNames`, `writeByNames`), `ensureTableGate`, `ensureChoiceField`, `probeCanEdit` |
| `config-editor.js` | Tout l'écran de configuration : questions, apparence, import des champs natifs |
| `publish-guide.js` | Guide de publication en 3 étapes affiché après « Créer le formulaire » : (1) un bouton qui publie à la place de la personne (`publishFormSection`, `grist-meta.js` : les actions du bouton Publier de Grist ; refusé, il laisse le geste à la main, détecté toute seule par `shareOptions` de la section) ; (2) copier le lien dans Grist (page renommée et ouverte par un lien direct, ou adresse à copier dans GFS) ; (3) collage du lien, qui lance `generate()`. Seule la clé de partage est hors de portée d'un widget (`tests/grist-env/probe-share-key.js`). Noté dans `GfsLink.storage` pour survivre à un rechargement. **« Construire le formulaire d'abord »** (`buildNow` → `buildWithoutLink`, `config-editor.js`) en sort sans lien : la copie gérée existe, publiée ou non, l'éditeur s'ouvre avec son bandeau de rappel (`refreshLinkBanner`). **Mode rattachement** (`startAttachGuide`) : le bandeau rouvre ce guide sur la copie existante pour publier (la copie ET la section d'origine de la page, sinon Grist y montre « Publier » au lieu de « Partager ») puis coller le lien (`attachLink` : même page, clé essayée avant d'être enregistrée) |
| `templates.js` | Les modèles de formulaire (consigne GFS 033) : titre, accueil, message de fin et questions de chacun, en français et en anglais, sans aucune importation (se charge aussi sous Node). C'est la SEULE source : `modeles/modeles.json` (le catalogue que GFS copie, avec les vignettes `modeles/*.webp`) s'en déduit (`node tests/check-modeles.mjs --ecrire`). « Nouveau > Depuis un modèle » de GFS ouvre Form+ sur un modèle (`raison: 'modele'`, `main.js`) : `showModelPanel` (`config-editor.js`) le montre sans rien écrire, `createFormFromModel` crée la table des réponses, le formulaire natif et la copie gérée, avec les questions du modèle, en un seul enregistrement (`seed` de `prepareForm`) |
| `respond.js` | Tout le rendu répondant : champs natifs et questions supplémentaires, soumission |
| `prefill.js` | Préremplissage par l'adresse, sans DOM ni écriture HTML : lecture de la requête et du fragment (`readPrefillParams`), paramètres réservés à l'hôte, validation par type (`coerceNumber`, `coerceDate`, `coerceBool`, `matchOption`…), valeur de départ d'un champ natif (`nativePrefill`) ou d'une question FormPlus (`questionPrefill`), noms de paramètre (`uniqueParamName`), adresse préremplie (`buildPrefilledUrl`). `respond.js` la pose par `value`/`checked`/`selected` (`renderNativeField`, `applyExtraPrefill`), jamais en HTML |
| `prefill-builder.js` | Le générateur « Lien prérempli » de l'onglet Paramètres : liste les champs ouverts au lien (natifs lus dans le formulaire, questions FormPlus), un contrôle adapté au type pour chacun, l'adresse se complète à la saisie |
| `editor-autosave.js` | « Toujours enregistré » (consigne GFS 043, règle 16) : ce que la personne tape dans l'éditeur (réglages du formulaire, texte d'une question déjà enregistrée) s'écrit 0,8 s après la dernière frappe (2,5 s au plus), sans quitter le champ ; moteur `Autosave` du kit (0.42.0) : jamais deux écritures à la fois, refus réessayé (1 s, 3 s, 8 s), `flush()` à l'appel `fermer` de GFS (qui écrit d'abord, et ne propose d'abandonner que si Grist refuse), `guardPage` à la page cachée ou quittée. Une question toute neuve n'est écrite qu'en quittant sa carte |
| `model-draft.js` | Le brouillon du panneau « Depuis un modèle » (consigne GFS 045, règles 4 et 16) : « Depuis un modèle » n'écrit rien dans le document avant « Créer ce formulaire », mais le nom de table que la personne y tape est gardé chez GFS (`GfsLink.storageSet`, une clé par modèle `formplus_model_draft.<modèle>`), dès le premier caractère puis 0,8 s après la dernière frappe (le moteur `Autosave` du kit). Il revient à la réouverture (le panneau se rouvre, ou l'écran de départ propose « Reprendre » / « Abandonner ») et ne s'efface que par la création du formulaire ou « Abandonner » |
| `reload.js` | Le bouton « Recharger la page » (consigne GFS 046, règle 17) à côté de « Rechargez la page » : `GfsLink.reload()` dans GFS (GFS appelle `fermer`, raison `rechargement`, puis refait le cadre ; repère `formplus_reload` pour que le cadre refait rouvre le formulaire montré), `location.reload()` ailleurs ou avec un GFS d'avant, la même question de départ dans les deux cas |
| `qr.js` | Le code QR de l'adresse publique (consigne GFS 049, règle 19) : charge `qrcode-generator` 2.0.4 chez jsDelivr au premier affichage (adresse exacte, empreinte SRI, un échec n'est pas mémorisé) et dessine le code sur un `canvas` de 220 px (correction M, bord blanc de 4 modules, noir sur blanc) ; remplace `poc/qrcode.js` (qrcodejs), retiré |
| `plugin-loader.js` | Charge `grist-plugin-api.js` depuis l'origine qui héberge le widget |
| `tests.js` | Suite de non-régression (`#test`), voir plus bas |
| `main.js` | Icônes des boutons statiques, thème initial, démarrage (`grist.ready`, choix de l'écran) |

`config-editor.js` importe `renderFill` de `respond.js` (pour le bouton « Voir le formulaire ») ;
la dépendance ne va jamais dans l'autre sens, le rendu répondant n'a pas besoin de l'éditeur.

### L'état partagé (`state.js`)

Le fichier d'origine gardait tout dans des variables `let` au niveau du script : `options`,
`cfgQuestions`, `currentLink`, etc., lues et modifiées par des dizaines de fonctions. Séparer ces
fonctions en modules sans réécrire leur logique interne demandait un point d'ancrage commun :
`state.js` exporte un seul objet mutable (`state.options`, `state.cfgQuestions`, …), importé par
tout module qui en a besoin. Un module JS ne peut pas exporter une variable primitive qu'un autre
modifierait et verrait changer ; un objet partagé, si.

### Où vit la configuration

Depuis l'entrée dans GFS (consigne 007, voir `GFS-ETAT.md`), la définition de chaque formulaire
(lien du formulaire, questions, apparence) est une ligne de la table du document
`FormPlus_Forms` — colonne `Definition`, la définition entière en JSON. Chaque instance du
widget retrouve sa propre ligne via `WidgetSectionId` (l'id de la section qui héberge le widget
lui-même, auto-découverte par `findMySection`/référent, voir `resolveMyDefinition`) ; un répondant
anonyme la lit via l'API REST du partage (`ensureTableGate` ouvre l'accès en lecture à cette
table), en comparant `Definition.vsId` (l'id du formulaire natif) à celui de son lien.

Avant la 007, la définition était sérialisée dans
`_grist_Views_section.options.customView.widgetOptions` — les options de la section qui porte LE
WIDGET LUI-MÊME. GFS a mesuré que son courtier refuse toute écriture de `options` (une app ne
maîtrise jamais l'adresse/l'accès d'un widget hébergé) ; c'est resté lisible pour les formulaires
pas encore migrés (migration à leur premier enregistrement, voir `resolveMyDefinition`). Un
formulaire mal sérialisé à cet endroit cassait le chargement de toute la page Grist qui porte le
widget ; `poc/repair_section_options.py` (outil externe, hors app) reste disponible pour ces
documents encore sur l'ancien format.

### Deux jeux de noms, et le passage à l'anglais (consigne GFS 040)

Depuis le 1er déc. 2026 Form+ écrit tout en anglais dans le document de la personne : `FormPlus_Forms`
(colonnes `Name`, `FormType`, `ModifiedAt`, `ModifiedBy`, `Definition`, `WidgetSectionId`) et
`FormPlus_Respondents` (colonne `Email`). Un document fait avant porte encore `FormPlus_Formulaires`
(`Nom`, `TypeFormulaire`, `DateModif`, `ModifiePar`, `Definition`, `IdSectionWidget`) et
`FormPlus_Repondants`. **L'app lit les deux jeux, sans date de fin** (`poc/js/names.js` : `chooseNames`
juge un schéma, `formsTable()`, `formsColumn(clé)` et `respondentsTable()` disent les noms que le
document a ; `refreshNames()` de `grist-meta.js` les relit) et **ne crée jamais l'anglais à côté du
français** (`ensureFormulairesTable`, `ensureRespondentProbeTable` relisent les noms avant de créer).
Ce qui ne change jamais de nom : `FormPlus_Pub_<vsId>` et `FormPlusDef_<vsId>` (un visiteur d'un lien
public les retrouve par ce nom exact), `FormPlus_src_*`, la colonne `Definition`, `Email`.

Le renommage lui-même ne se fait **jamais en silence** : au démarrage (`updateNames`, appelé par
`main.js` avant toute lecture d'une table par son nom), s'il reste des noms d'avant, la fenêtre
commune du kit (`kit/js/names-update`, `NamesUpdate.run`) s'ouvre, bloquante, **seulement pour qui est
propriétaire** (`proveOwner` : dans GFS `contexte.role.proprietaire` et rien d'autre ; seule, un `GET
/webhooks` avec le jeton complet, que Grist réserve aux propriétaires), dit que les données ne changent
pas et les noms qui changent, puis envoie UN lot (`RenameTable`, `RenameColumn`, `ModifyColumn` du
libellé, calculé par `renamePlan` d'après les noms que le document a maintenant) et le vérifie. Une
table qui porte la colonne `id_sync` (Sync+) garde son nom d'avant (le kit la retire du lot) ; un
document qui porte déjà les deux tables n'est pas renommé (le nom d'arrivée est pris) : l'app lit celle
qui a des lignes, l'anglaise si les deux en ont ou aucune. Un autre rôle, un refus ou une panne : l'app
continue sur les noms que le document a. Une écriture qui répond « introuvable » juste après un
renommage venu d'ailleurs relit les noms et recommence une fois (`writeByNames`), puis dit « Rechargez
la page ». Essais : `poc/js/tests.js` (deux jeux de noms, fenêtre du kit pilotée) et
`tests/grist-env/e2e-names-update.js` (un vrai Grist : propriétaire, éditeur, Sync+, GFS simulé, refus,
visiteur public après renommage).

## Pourquoi `poc/` et `widget.html` gardent leur nom et leur emplacement

Le dossier `poc/` et le fichier `widget.html` ne sont plus une preuve de concept au sens propre,
mais leur adresse (`https://lombre33.github.io/FormPlus/poc/widget.html`) est déjà collée en URL
personnalisée dans des documents Grist existants, et `myPageFromReferrer` (dans `links.js`)
détecte la page du widget à partir de cette même adresse. Un renommage casserait ces widgets sans
avertissement pour leurs concepteurs. Le nom reste pour cette raison, pas par oubli.

## Suite de tests (`poc/js/tests.js`)

Suite hors ligne, sans document Grist réel : `grist.docApi` et `fetch()` sont simulés à
l'intérieur même du test, jamais de vraie requête réseau. Ouvrir `widget.html#test` (ou lancer
`.github/workflows/tests.yml`, voir plus bas) exécute environ 336 vérifications couvrant les
fonctions pures, chaque type de question, les conditions d'affichage combinées en ET/OU et
ouvertes depuis le 29 septembre 2026 à tous les types de question source (pas seulement Choix/Choix
depuis une table), l'import des champs natifs, la réinitialisation, la création d'un formulaire
vide, une question « Choix depuis une table » écrivant dans une autre table, et la construction des
champs envoyés à l'API à la soumission (y compris l'envoi de pièces jointes).

Le fichier exécute les fonctions des autres modules directement (imports ES), plutôt que de
compter sur une portée de script partagée comme dans l'ancien fichier unique : chaque fonction
testée est donc explicitement exportée par son module, ce qui rend aussi la surface publique de
chaque module explicite.

## Intégration continue

`.github/workflows/tests.yml` relance cette suite (Playwright + Chromium headless) à chaque push
et pull request, et échoue si un test régresse — voir ce fichier pour le détail.
