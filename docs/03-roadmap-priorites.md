# Feuille de route : UI d'abord, fonctionnalités par valeur

Priorités fixées le 16 septembre 2026 : 1. POC du lien public, 2. socle avec une interface simple, 3. fonctionnalités par ordre de valeur ajoutée.

## 0. Bilan de la validation (16 septembre 2026)

Le POC (jalon J1) est allé plus loin que prévu : il a aussi validé une bonne partie de ce qui était classé V1 ou V2. Concrètement, `poc/widget.html` prouve aujourd'hui, sur l'instance DINUM :

- **Transport** : lien sur le domaine Grist, un seul document, aucune règle d'accès, page dédiée sans habillage du formulaire natif (la clé de partage porte sur la table, pas sur la page).
- **Sécurité** : réponses anonymisées et invisibles au répondant, distinction fiable concepteur / répondant (test réel de droit de schéma, pas un indicateur déclaratif).
- **Multi-tables en lecture** : liste de choix lue depuis une table quelconque, avec le vrai libellé (colonne affichée fixée explicitement, sinon Grist retombe sur l'identifiant numérique — piège identifié et corrigé).
- **Multi-tables en écriture** : réponse conditionnelle écrite dans une table différente, ouverture du droit d'écriture automatisée en un clic (`ensureTableGate`, plus besoin d'aller publier un formulaire à la main sur une autre table).
- **Champs natifs complets** : tous les types de colonnes Grist (texte, nombre, date, booléen, choix, référence, listes, pièces jointes), validation, requis, pré-remplissage par URL, hérités du rendu natif.
- **Robustesse** : détection de page fiable même avec plusieurs widgets, diagnostic visible sans outils de développeur, réparation en cas de configuration corrompue.

**Mise à jour du même jour : le constructeur à N questions est fait, puis l'interface a été reprise en profondeur.** `widget.html` propose une liste de questions extensible (« Questions supplémentaires »), chaque question de type « Choix depuis une table » ou « Texte », avec description, obligatoire, condition référençant n'importe quelle question à choix précédente, et destination d'écriture (table du formulaire par défaut ou une autre, ouverte automatiquement). L'interface est devenue des cartes repliées avec icône par type, une seule dépliée à la fois, options avancées masquées jusqu'au clic ; listes de tables et colonnes recherchables en tapant ; import à sens unique des champs natifs compatibles (Texte, Référence) vers des questions FormPlus éditables, qui masque le champ côté formulaire natif. Corrigé au passage : la colonne réellement créée pour une question à choix (`ensureChoiceField`) n'était jamais utilisée comme destination, un vrai bug de fond. Reste non fait : fusionner visuellement les champs natifs NON importés et les questions supplémentaires en une seule liste homogène (ils restent deux blocs distincts pour les champs non importés), le glisser-déposer pour réordonner.

**Mise à jour du 16 septembre 2026 (suite) : types de questions étendus, réinitialisation, démarrage à vide.** Les questions supplémentaires et l'import des champs natifs couvrent désormais 7 types : texte, nombre, date, oui/non, choix (liste fixe saisie à la main), choix multiples (liste fixe), choix depuis une table. Le sélecteur de type dans la carte d'édition est passé de 2 boutons à une grille de 7 icônes. L'import gère maintenant Nombre, Date, Oui/non, Choix et Choix multiples (précédemment ignorés faute de type de question équivalent côté FormPlus) ; restent hors périmètre DateTime, Liste de références et Pièces jointes, faute de « kind » dédié. Chaque question importée porte désormais un `importedFrom` (identifiant du champ natif d'origine), ce qui permet un bouton « Réinitialiser les questions » : il vide la liste ET démasque précisément les champs natifs que l'import avait masqués, sans toucher aux champs masqués à la main dans Grist. Nouveau aussi : un bouton « Créer un formulaire natif vide », visible avant même de coller un lien, qui crée (ou réutilise) une table et y ajoute une section Formulaire native vide sur la page du widget (`CreateViewSection`, même mécanisme qu'`ensureTableGate`). Il ne reste alors au concepteur qu'à cliquer Publier puis Copier le lien : aucune méthode de l'API plugin n'expose la clé de partage secrète que « Publier » génère, cette dernière étape reste donc manuelle par nature, pas par paresse.

**Mise à jour du 16 septembre 2026 (encore) : personnalisation, sections/blocs d'info, glisser-déposer, choix de formulaire dans une liste.** Nouveaux types de bloc dans la même liste de questions, sans collecter de réponse : « Titre de section » et « Bloc d'info repliable » (fermé par défaut), tous deux réordonnables et conditionnables comme une question normale. Glisser-déposer sur une poignée dédiée pour réordonner, en plus des flèches (gardées pour le clavier). Les questions « choix » (liste fixe ou depuis une table) peuvent s'afficher en menu déroulant ou en boutons radio, réglage repris automatiquement à l'import si le formulaire natif l'utilisait déjà. Nouvelle carte « Apparence et personnalisation » : titre et description du formulaire (sinon repris du natif), logo ou image d'en-tête, couleur d'accent (recalcule un fond adouci et un texte de bouton lisible automatiquement, jamais appliquée à l'écran de configuration lui-même), texte du bouton d'envoi, message de fin personnalisé, redirection différée après l'envoi, barre de progression optionnelle. Thème clair/sombre au choix du répondant (bouton dédié, mémorisé par navigateur via `localStorage`, jamais écrit dans le document — indépendant du réglage du concepteur). Étape 1 enrichie d'une liste déroulante des formulaires natifs déjà présents dans le document : un formulaire déjà publié voit sa clé de partage retrouvée automatiquement (`_grist_Pages.shareRef` → `_grist_Shares.linkId`, terrain non exposé par l'API plugin mais lisible comme n'importe quelle métadonnée) et son adresse générée sans copier-coller ; un formulaire non publié affiche une consigne précise (Publier, puis Copier le lien) plutôt qu'une tentative de publication automatique, qui resterait hors de portée pour la même raison que le point précédent. Le champ de collage manuel reste toujours disponible en repli. Couverte par une suite de 181 tests hors ligne (`widget.html#test`, voir `poc/README-poc.md`).

**Nettoyage du 18 septembre 2026, avant reprise des fonctionnalités.** `widget.html` (alors un
seul fichier de 2437 lignes) a été découpé en modules ES sous `poc/js/` et sa feuille de style
sous `poc/css/`, sans changement de comportement (suite de tests intégrale, désormais 184
vérifications, toujours au vert et rejouée automatiquement par une intégration continue GitHub
Actions). `poc/multi-table-test.html`, fusionné dans `widget.html` le 16 septembre mais jamais
retiré, a été supprimé. Une licence Apache-2.0 a été ajoutée (`LICENSE`), condition posée par ce
même document pour une inscription dans la galerie de widgets. Un bug de fond corrigé au passage :
un envoi dont l'écriture dans une table secondaire échouait s'affichait comme un succès complet
au répondant, sans aucun indice visible. Détails dans `docs/04-architecture.md`, qui décrit
l'architecture réelle du code et remplace la section 2 ci-dessous sur ce point (TypeScript/Vite/
`FormBuilder_Forms` n'ont jamais été mis en œuvre).

**Note du 21 octobre 2026** : cette licence Apache-2.0 est passée à la GPL 3.0 (décision du porteur
de Grist Factory Suite pour tous ses dépôts, consigne 004 de GFS) ; voir `GFS-ETAT.md`.

**Mise à jour du 18 septembre 2026 (suite) : conditions combinées ET/OU, pièces jointes et texte
long.** Les deux points fonctionnels laissés à ce fil de priorisation après la refonte UI (voir
section 3) sont faits. Une condition d'affichage peut désormais combiner plusieurs critères, en
ET (toutes vraies) ou en OU (au moins une), au lieu d'un seul critère d'égalité ; éditeur et rendu
répondant lisent un même format normalisé (`normalizeCondition`, `links.js`), l'ancien format à un
seul critère continue de fonctionner sans migration à faire à la main. Deux types de question
supplémentaires : « Texte long » (zone multi-lignes) et « Pièces jointes » (upload vers
`/attachments`, comme un champ natif Attachments, y compris quand la question écrit dans une table
différente de la principale). L'import des champs natifs suit : un champ Texte natif marqué
multiligne devient une question « Texte long », un champ Attachments natif devient une question
« Pièces jointes » ; seuls DateTime et Liste de références restent hors périmètre côté types de
question. Suite de tests étendue à 238 vérifications (`poc/js/tests.js`), toutes au vert.

**Mise à jour du 29 septembre 2026 : conditions ouvertes à tous les types de question, « Choix
depuis une table » peut écrire ailleurs, secours `#form=` réparé.** Trois écarts relevés par
l'audit du 21 septembre 2026 (`audit-formplus-2026-09-21.md`), non corrigés sur le moment faute de
feu vert, développés ce jour avec le feu vert d'Antoine : 1) une condition d'affichage peut
désormais prendre pour source n'importe quel type de question qui collecte une réponse comparable
(Oui/non, Nombre, Texte, Texte long, Choix multiples — plus seulement Choix/Choix depuis une
table), avec une saisie adaptée à chaque type (liste pour les valeurs connues d'avance, champ libre
pour Nombre/Texte/Texte long, comparaison par inclusion plutôt qu'égalité stricte pour Choix
multiples) ; 2) une question « Choix depuis une table » peut désormais écrire dans une autre table
que la principale, comme tous les autres types (`ensureTableGate` retourne maintenant l'id de la
section ouverte, pour y attacher la colonne Référence cachée à la bonne table) ; 3) le secours
`widget.html#form=<lien>` annoncé sur l'écran standalone, qui ne fonctionnait en fait jamais (le
code sortait avant de lire ce fragment hors iframe), fonctionne réellement. Reste explicitement
HORS de ce correctif : un champ natif Grist non importé ne peut toujours ni déclencher ni recevoir
une condition — pas un oubli, un report volontaire (voir note sous la fusion native/questions
ci-dessous). Suite de tests étendue en conséquence, toutes au vert.

## 1. Principes d'interface

Le différenciateur n'est pas technique, c'est la simplicité. Référence : Google Forms.

1. **Le formulaire est l'éditeur.** Une colonne, une question par carte, édition en place. Pas de canvas, pas de grille, pas de panneau latéral permanent.
2. **Trois onglets, pas plus** : Questions, Réponses, Paramètres. Paramètres regroupe la table cible, le lien de partage, le message de fin, le thème.
3. **Les options vivent dans la carte sélectionnée** : type, obligatoire, description, « Afficher si ». Tout le reste derrière un « Plus ».
4. **Zéro jargon Grist pour le répondant, minimum pour le concepteur.** On parle de questions et de réponses ; la colonne Grist est déduite ou créée automatiquement.
5. **Défauts intelligents.** Le type de question découle du type de colonne. Les colonnes manquantes sont créées. « Publier » tient en un clic et s'occupe du formulaire natif sous-jacent.
6. **Sobre et accessible.** Typographie système, une couleur d'accent personnalisable sur palette libre (jamais la charte DSFR, réservée aux services de l'État — FormPlus n'y a pas droit), mode sombre, mobile d'abord, RGAA dès la conception, aucun élément décoratif.
7. **L'aperçu est le vrai rendu.** Le même moteur affiche l'aperçu du concepteur, le widget interne et la page publique.

## 2. Décisions d'architecture

*Section d'intention, écrite avant le code. L'architecture réellement en place — modules ES sous
`poc/js/`, définition stockée dans les options de la section du widget, aucune dépendance
d'exécution — est décrite dans `docs/04-architecture.md`, à lire en priorité sur les points où
les deux divergent (stockage de la définition, TypeScript/Vite jamais introduits).*

- **Un moteur de rendu unique** : définition JSON vers DOM, avec évaluation des conditions. Testé unitairement.
- **Définition JSON versionnée**, stockée dans une table `FormBuilder_Forms` du document, sans secret. Le formulaire natif publié sert de contrat de données et de clé pour le lien public.
- **Transports interchangeables** : interne via l'API plugin pour les agents connectés ; public via la clé de partage native ; plus tard, relais serveur sur le VPS pour les cas avancés.
- **Stack légère** : TypeScript et Vite, pas de framework lourd, CSS en variables, une seule dépendance d'exécution (`grist-plugin-api`). Pas d'`eval`, CSP stricte, échappement systématique.
- **Hébergement statique** (GitHub Pages ou VPS), dépôt public prêt pour une revue par les équipes DINUM/ANCT et une inscription dans `gristgouv/widgets-config`.
- **Hors périmètre** : mise en page A4 et impression. Ce n'est pas notre différenciateur.

## 3. Backlog priorisé

**Revue du 2 novembre 2026** : six idées relevées par Antoine sur le forum communautaire Grist
(forum.grist.libre.sh) ont été confrontées au code actuel et classées ci-dessous, chacune avec sa
source et sa priorité (qualité V1, V2 ou V3). Aucune ne touche Grist Factory Suite (GFS), qui n'a
rien demandé ici.

### V1, le socle : indispensable et à forte valeur

~~**Fusion visuelle des champs natifs et des questions supplémentaires**~~ faite le 21 octobre 2026 (fil « Champs natifs et questions ») : un champ natif Grist non encore personnalisé apparaît désormais dans la MÊME liste `#qlist` que les questions FormPlus, avec son contrôle natif réel (réutilise `renderNativeField`, respond.js), une bordure en pointillés, un tag « Champ natif » et un bouton « Personnaliser ce champ ». Le bouton séparé « Importer les champs natifs » a disparu (`importNativeFields` remplacé par `customizeNativeField`, un champ à la fois). C'était le seul point qui restait à faire pour fermer J2 : le reste du socle fonctionnel de V1 était déjà fait (conditions ET/OU et types de question compris, voir « Déjà fait » ci-dessous).
**Précision par rapport à une hypothèse qui figurait ici avant le 21 octobre 2026** : la fusion ne referme PAS automatiquement l'écart sur les conditions d'affichage. Un champ natif reste un simple aperçu (pas une question à part entière, pas de condition possible) tant qu'il n'a pas été personnalisé via ce bouton — exactement comme avec l'ancien import en bloc. Une fois personnalisé, il devient une vraie question FormPlus et hérite alors de la même mécanique de condition que les autres (source ou cible). Le gain de cette fusion est de rendre ce geste visible et immédiat (plus besoin de deviner qu'un bouton « Importer » séparé existe), pas de supprimer le geste lui-même.

**Explicitement hors de portée : toute charte DSFR.** Antoine l'a rappelé le 18 septembre 2026 : FormPlus n'a pas le droit d'utiliser la charte graphique DSFR, réservée aux services de l'État — ce n'est pas un ministère. Le principe n°6 ci-dessus et la personnalisation de couleur restent sur une palette libre, jamais une présélection DSFR.

**Déjà fait — corrections apportées à cette feuille de route le 18 septembre 2026, après relecture du code (elle donnait encore ces points comme ouverts, à tort) :**
- ~~Constructeur à N questions~~ fait le 16 septembre 2026.
- ~~Glisser-déposer pour réordonner~~ fait le 16 septembre 2026, flèches gardées en complément (clavier, lecteurs d'écran).
- ~~Titre et description du formulaire éditables depuis l'interface~~ fait le 16 septembre 2026 (carte « Apparence et personnalisation », champs `opt-title`/`opt-desc`).
- ~~Types de questions étendus~~ : texte, nombre, date, oui/non, choix (liste fixe), choix multiples (liste fixe), choix depuis une table (référence).
- ~~Obligatoire, condition (un seul critère), texte d'aide (champ description sous chaque question), sections avec titre, blocs d'information repliables~~ faits le 16 septembre 2026 (types `section` et `info` de `kinds.js`).
- ~~Ouverture automatique des accès multi-tables~~ faite et généralisée à toute question (`ensureTableGate`, `ensureChoiceField`), plus liée aux étapes fixes.
- ~~Thème clair/sombre côté répondant, couleur d'accent personnalisable~~ faits.
- ~~Message de fin personnalisé, redirection après envoi, réinitialisation des questions~~ faits le 16 septembre 2026.
- ~~Assistant « Publier »~~ **fait le 9 novembre 2026** (guide en 3 étapes, `poc/js/publish-guide.js` : page du formulaire renommée et ouverte par un lien direct, publication détectée sans clic, collage du lien qui prépare tout ; mesuré de bout en bout contre un vrai Grist, `tests/grist-env/e2e-onboarding.js`). **Le même jour, sur le choix d'Antoine, Form+ publie lui-même** (bouton « Publier le formulaire » du guide) : il ne reste dans Grist que Partager > Copier le lien, puis le collage ici. Version du 16 septembre 2026, remplacée : bouton « Créer un formulaire natif vide » qui prépare la table et la section Formulaire, ne laissant plus que Publier + Copier le lien à la charge du concepteur (écrit alors que « Publier » ne l'est pas : mesuré le 9 novembre 2026, un widget peut publier lui-même par `AddRecord _grist_Shares` + `shareRef` + `shareOptions` ; seule la clé de partage, donc « Copier le lien », est hors de portée de tout widget, voir `tests/grist-env/README.md`, « Peut-on se passer de faire copier le lien »).
- ~~**Mode test du concepteur : « obligatoire » ne bloque plus son essai**~~ **fait le 30 novembre 2026**, demandé par Antoine. Jusque-là, « Voir le formulaire » (le formulaire dans Grist, vu par qui peut le modifier) refusait « Suivant » et l'envoi tant que les questions obligatoires n'étaient pas remplies : tester un formulaire long demandait de tout remplir. Un bouton « Mode test : ignorer les questions obligatoires » apparaît maintenant dans la barre du haut, **tourné d'office pour le concepteur** (rappel « non exigés pour vous » sous la note des champs obligatoires) ; éteint, il se comporte comme un répondant. Il n'existe que pour qui a le droit de modifier le document (`probeCanEdit`) : le répondant du lien public n'a ni le bouton ni la dispense. En mode interne il est éteint d'office (voir `docs/09-mode-interne.md`). Le choix n'est pas gardé d'une session à l'autre (aucune clé `localStorage` de plus). Mesuré contre un vrai Grist : `tests/grist-env/e2e-test-mode.js`.
- ~~Construire le formulaire sans avoir collé son lien~~ **fait le 9 novembre 2026** (demande d'Antoine : « avancer sans coller le lien, avec un rappel qu'il n'est pas publié »). « Construire le formulaire d'abord » dans le guide ; l'éditeur s'ouvre en brouillon avec un bandeau (« Pas encore publié » / « Presque prêt : il manque le lien ») qui rouvre le guide pour publier et coller le lien plus tard ; aperçu et champs natifs lus par la route du document (jeton du widget, `fetchNativeForm`) ; adresse à diffuser, QR code et envoi par un visiteur restent éteints jusqu'au collage (ils ont besoin de la clé). Mesuré de bout en bout contre un vrai Grist, y compris la réponse d'un visiteur anonyme (`tests/grist-env/e2e-build-first.js`). Piste écartée avec Antoine le même jour : lire la clé depuis le widget (voir `tests/grist-env/probe-share-key.js`), la clé se copie dans Grist, point.
- ~~Un second formulaire sans copier son lien (« Même lien que… »), refus de la personne distingué d'une panne~~ **fait le 17 novembre 2026** (consigne GFS 030). Dans le guide, case décochée « Même lien que « <premier formulaire> » » (seulement si un autre formulaire de Form+ est publié et sa clé connue) : cochée, la page reprend le partage du premier (`publishFormSection { shareWith }`, `findPublishedSiblingForm`, `grist-meta.js`) et le lien du second se bâtit avec la clé du premier, sans collage. Mesuré dans un vrai Grist 1.7.22 (`tests/grist-env/e2e-same-link.js`) : la clé ouvre les deux formulaires, et « Dépublier » l'un ferme le lien des deux (le guide le dit). Le refus de la personne dans la fenêtre d'accord de GFS (`GFS_ANNULE`) n'est plus pris pour une panne : le guide le dit et garde le bouton.
- ~~Conditions combinées en ET/OU~~ et ~~types de question « Texte long » et « Pièces jointes »~~ faits le 18 septembre 2026 (voir bilan ci-dessus) : ne restent hors périmètre, côté types de question, que date+heure et liste de références.
- ~~Conditions d'affichage ouvertes à tous les types de question~~, ~~« Choix depuis une table » écrivant dans une autre table~~ et ~~secours `#form=` réparé~~ faits le 29 septembre 2026 (écarts relevés par l'audit du 21 septembre, voir bilan ci-dessus) : reste hors périmètre un champ natif Grist non personnalisé comme source/cible de condition (voir la précision sous la fusion native/questions ci-dessus — se règle au cas par cas en cliquant « Personnaliser ce champ »).

**Qualité, à ne pas laisser de côté avant de considérer V1 vraiment fini :**
- ~~Vérification d'accessibilité réelle~~ faite le 21 octobre 2026 : audit axe-core (pas à l'œil) sur la vue répondant, plusieurs correctifs ARIA/labels poussés sur `main`. Détail dans `docs/07-checklist-catalogue-gristgouv.md` n'en parle pas (sans rapport) — voir l'historique Git du 21 oct pour le détail des correctifs.
- **Inscription au catalogue `gristgouv/widgets-config` : abandonnée le 21 octobre 2026.** Checklist et brouillon de PR préparés (`docs/07-checklist-catalogue-gristgouv.md`), puis Antoine a fait remarquer que ce catalogue ne sert que les instances **LaSuite et ANCT** (lu tel quel dans le README du dépôt), pas l'instance **DINUM** qu'il utilise réellement — y être listé ne l'aurait donc pas rendu visible là où ça compte. Ne pas retenter cette piste sans d'abord vérifier si DINUM a son propre catalogue équivalent.
- **Dire clairement où atterrit chaque question** (idée relevée sur le forum Grist, fil sans solution au 6 octobre 2026 : forum.grist.libre.sh/t/4432), évaluée le 2 novembre 2026 : **partiellement fait**. L'onglet Réponses nomme déjà la table principale et les tables secondaires (`loadResponsesSummary`, `config-editor.js`) ; mais le résumé replié d'une question dans l'onglet Questions (`questionSummary`) n'affiche la table que si elle diffère de la principale, jamais la colonne précise (`writeCol`), visible seulement en dépliant la question. Petit chantier de clarté (afficher table + colonne dans le résumé replié), pas un nouveau mécanisme à construire.
- **Vigilance avant de publier un lien public : colonne Référence/Liste de références à double sens sur la table cible.** Un fil du forum Grist, résolu le 11 octobre 2026 (forum.grist.libre.sh/t/4473), décrit un formulaire natif publié tombé en 403 « Blocked by table update access rules » à l'envoi, du jour au lendemain ; cause trouvée dans ce fil : une colonne de référence configurée en double sens, qui fait écrire automatiquement par Grist une mise à jour (`UpdateRecord`) sur la ligne liée de l'AUTRE table — une action que la session de partage anonyme ne peut jamais faire, elle n'a que `+C` sur la table du formulaire et `+R` sur les colonnes affichées des tables référencées (voir `docs/01-etude-comparative.md`, section 4). Ce risque est générique à toute table Grist publiée, donc à TOUTE table cible d'un formulaire FormPlus (champ natif ou question « Choix depuis une table »), pas seulement au cas du fil. Pas encore vérifié de notre côté si une colonne à double sens se détecte depuis les métadonnées (`_grist_Tables_column`), comme `visibleCol` l'est déjà pour l'affichage (`ensureChoiceField`, `ensureRefListField`, `grist-meta.js`) — à investiguer avant d'ajouter un avertissement dans l'éditeur, sur le modèle de celui déjà posé pour les pièces jointes (`.qf-attachments-hint`, `config-editor.js`).

### V2, forte valeur, plus technique

- Multi-pages avec progression, pages conditionnelles.
- Listes en cascade à plusieurs niveaux filtrées par une réponse précédente (aujourd'hui un seul niveau validé). **Besoin confirmé par le forum Grist communautaire** (fil de 21 messages, le plus actif des six idées relues le 2 novembre 2026 pour cette feuille de route : forum.grist.libre.sh/t/3612) : un besoin qui revient souvent, à garder en tête de ce lot V2.
- **Un seul envoi par personne** (idée relevée sur le forum Grist, à propos des doublons de réponses : forum.grist.libre.sh/t/4301), évaluée le 2 novembre 2026 : faisable **seulement en mode interne** (accès authentifié au document), en étendant la résolution d'identité déjà en place (`probeRespondentIdentity`, voir `docs/09-mode-interne.md`) pour refuser un second envoi de la même adresse — une brique existante à étendre, pas un chantier neuf. **Hors de portée pour le lien public anonyme**, pour la même raison de fond qu'ailleurs dans ce document (aucune identité réelle côté serveur en session de partage) : ce cas-là reste lié au relais serveur de la section V3 ci-dessous.
- **Formulaire pré-rempli sur une ligne existante, avec certains champs en lecture seule** (idée relevée sur le forum Grist, fil sans solution au 19 octobre 2026 : forum.grist.libre.sh/t/4528), évaluée le 2 novembre 2026 : n'existe pas aujourd'hui. Le pré-remplissage actuel ne lit que des paramètres d'URL (`formAcceptFromUrl`, `respond.js`), jamais une ligne Grist existante, et le répondant n'envoie toujours qu'une création (`AddRecord`), jamais une mise à jour. À ne pas confondre avec « Modification de sa propre réponse » (V3 ci-dessous, LinkKey/jeton) : ici, c'est le CONCEPTEUR qui choisirait la ligne à rouvrir pour un répondant (un geste proche de l'ouverture par ligne déjà en place côté GFS pour une DÉFINITION de formulaire, `loadDefinitionByRowId`, mais appliqué à une DONNÉE), avec certains champs verrouillés — un usage interne encadré (mise à jour d'un dossier existant), pas le lien public anonyme.
- **Un même formulaire en deux langues pour le répondant** (idée relevée sur le forum Grist, fil sans solution au 21 octobre 2026 : forum.grist.libre.sh/t/4534), évaluée le 2 novembre 2026 : n'existe pas. `I18n`/`strings.js` ne couvrent que l'interface du widget (déjà FR/EN) ; le texte saisi par le concepteur (`label`/`description` d'une question) reste une chaîne unique (`config-editor.js`). Une version allégée (une paire FR/EN par question, bascule au choix du répondant) se situe à ce niveau de priorité ; une internationalisation complète (autres langues, détection navigateur) reste l'ambition V3 déjà notée plus bas.
- Champs masqués et valeurs par défaut pour les questions enrichies (déjà natif pour les champs du formulaire Grist).
- Brouillon local et reprise de saisie.
- Modèles et duplication de formulaire, import/export JSON.
- ~~Visualisation des réponses directement dans FormPlus, sans repasser par la grille Grist.~~ Fait le 21 octobre 2026 (soir), feu vert donné par Antoine : onglet « Réponses » de l'éditeur, les 10 dernières réponses de la table principale reconstituées en clair (échelle, classement, choix/référence résolus, pièces jointes comptées, carte avec lien). Détail dans `docs/01-etude-comparative.md`, section 6.5.
- **Créneau horaire** (type de question « Créneau horaire », en pastilles cliquables avec une icône horloge) ajouté le 21 octobre 2026 (soir), demandé par Antoine en vue d'un usage futur pour « planningPlus » (projet séparé, pas encore connu en détail ici). Fait, en version simple seulement, par décision explicite d'Antoine (« en 2 temps ») : une liste de créneaux prédéfinis par le concepteur, un seul choisi par le répondant, sans limite de place. **Reste hors périmètre, sciemment** : la capacité par créneau (nombre de places, affichage « complet », anti-double-réservation entre répondants anonymes simultanés) — un vrai système de réservation, à reprendre seulement si le besoin de planningPlus se confirme.
- **Réservation de questions selon l'identité du répondant** (« mode interne »), demandé par Antoine le 21 octobre 2026 en citant le widget communautaire « Intra Form ». Fait le même soir, décision explicite d'Antoine (« Développer maintenant ») : réglage « Mode interne » pour un formulaire ouvert directement sur une page du document Grist (pas le lien public), champ « Réserver à certaines personnes » par question. Confort d'affichage, pas un contrôle d'accès réel. Détail dans `docs/09-mode-interne.md` — **non vérifié en direct sur un document Grist réel**, à tester en premier par Antoine.
- Synchronisation à sens unique entre deux documents Grist (idée du 14 octobre 2026, étude dans `05-etude-synchro-inter-grist.md`) : faisable sans serveur avec le webhook natif de la source pointé sur la clé d'un formulaire dédié de la cible (`?flat=1`), un journal et une table miroir calculée par formules ; FormPlus y serait l'assistant de configuration, pas le moteur. Prérequis DINUM (`ALLOWED_WEBHOOK_DOMAINS` autorisant l'instance elle-même) vérifié en réel le 14 octobre 2026 : la chaîne fonctionne. Suite prévue dans un projet séparé « Synchro Grist », pour ne pas mélanger ce chantier avec FormPlus.
- Automatiser aussi la publication initiale du formulaire natif (étape 1), pas seulement l'ouverture des tables suivantes — plus délicat, touche `_grist_Shares`/`_grist_Pages`, à traiter avec la même prudence qu'`ensureTableGate`. Partiellement contourné le 16 septembre 2026 : la clé d'un formulaire DÉJÀ publié est retrouvée automatiquement (lecture seule de `_grist_Shares.linkId`) depuis la liste déroulante de l'étape 1, ce qui ne reste manuel que pour la toute première publication.

### V3, niche ou nécessitant une infrastructure

- Modification de sa propre réponse (LinkKey ou jeton via relais) — **même dépendance de fond** que l'anti-doublon pour le lien public anonyme (idée du forum Grist ajoutée en V2 ci-dessus, déjà faisable en mode interne) : les deux attendent le même renfort de transport (2 ou 3), pas le moteur de formulaire.
- Notifications email, anti-spam avancé (honeypot déjà en place, captcha à voir), fermeture programmée et quotas.
- Champs calculés, signature, QR code, export PDF de la réponse.
- Questions répétables, logique de saut avancée.
- Relais serveur (transport 3), **internationalisation complète** (au-delà de la paire FR/EN par question proposée en V2 ci-dessus : détection navigateur, autres langues).
- **Texte riche (gras, puces) dans une réponse « Texte long »** (idée relevée sur le forum Grist ; Grist natif ne le permet pas non plus : forum.grist.libre.sh/t/4425), évaluée le 2 novembre 2026 : n'existe pas (`kinds.js`/`respond.js` : une `<textarea>` brute ; la synthèse des réponses échappe tout systématiquement en texte, `esc()`, `config-editor.js`). Un sous-ensemble markdown sûr (gras/italique/puces) serait faisable, mais fait porter à FormPlus un risque d'échappement nouveau — rendu d'un texte saisi par un répondant anonyme — à traiter avec la même rigueur que le reste du widget (CSP stricte, zéro `eval`, voir `SECURITY.md`). Classé ici plutôt qu'en V2 pour cette raison, pas par manque d'intérêt.
- CSS globale proposée à la DINUM pour effacer le bandeau de page résiduel sur `/s/<clé>` (hors du contrôle du widget).

## 4. Jalons

| Jalon | Contenu | Condition de sortie | Statut |
|---|---|---|---|
| J1 | POC transport 1 sur DINUM | Les 8 points de `02-poc-transport1-resultats.md`, plus multi-tables et condition | **Atteint**, 16 septembre 2026 |
| J2 | Socle V1 en usage interne | Un agent crée et remplit un formulaire sans lire de doc, via une vraie interface | **Atteint**, 21 octobre 2026 (fusion visuelle champs natifs/questions, dernier point ouvert) |
| J3 | Lien public | Un répondant sans compte soumet depuis mobile, pièces jointes incluses | Techniquement prouvé, reste l'interface |
| J4 | V2 | Multi-tables et cascades en production chez un premier client | À faire |
