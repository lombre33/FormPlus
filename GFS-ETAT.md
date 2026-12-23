# GFS-ETAT : Form+

Mis à jour le 2026-12-23 (**049 faite** : le code QR vient de `qrcode-generator` 2.0.4 au CDN de la suite, `poc/qrcode.js` est retiré (`a3d9dce`) ; **050 faite** : la section « Fenêtres et liens » est écrite, aucun code ; puis, plus tôt le même jour : **047 faite** : kit 0.52.0 `232ef56` (seul), les composants communs `bd01875` ; **les quatre lots de l'audit de l'interface sont codés**, le porteur a répondu « ok pour tout » : `5fee9c9`, `bd01875`, `2742277`, `fe3d40e` ; vitrine refaite `bce135c` ; **048 faite** (section « Dépendances : pourquoi celle-là » : deux dans la règle, trois hors règle, aucun code ; **deux demandes pour toi** sous « Demandes à GFS » : les cartes, `qrcode-generator` 2.0.4) ; **un essai à toi est à adapter**, `run-form.mjs`, voir « Changements qui touchent GFS » ; lignes 7, 8, 14 et 17 des « Impasses » réglées) et le 2026-12-22 (**045 faite** : « Depuis un modèle » n'écrit toujours rien avant « Créer ce formulaire », et le nom de la table des réponses tapé dans le panneau est gardé chez toi (`stockage`, une clé par modèle) jusqu'à « Créer ce formulaire » ou « Abandonner » ; **046 faite** : « Rechargez la page » a son bouton « Recharger la page » (`GfsLink.reload()`), l'étape 3 du guide a son bouton « Ouvrir la page », kit relevé à 0.49.0 (`d2d7755`, seul) ; code `832a805`, mesuré dans un vrai Grist ; **une demande pour toi** sous « Demandes à GFS » : `ouverture.rechargement` ; avant, le 2026-12-10 : **043 faite** : ce que la personne tape dans l'éditeur s'écrit maintenant sans quitter le champ, et ton appel `fermer` écrit d'abord ; kit relevé à 0.42.0 (`ed74a53`, seul), code `6b42e1b`, mesuré dans un vrai Grist ; **044 faite**, aucun code : la section « Impasses » en bas de cette page ; une question pour toi sous « Questions pour GFS » ; avant, le 2026-12-01 : **040 et 042 faites à `4710ae7`** : les noms passent à l'anglais sur place par ta fenêtre commune (kit 0.32.0), les deux jeux de noms se lisent, essai réel dans un vrai Grist ; annoncés avant dans `7e36fdd` ; les trois hôtes de tuiles sont sur trois lignes ; 041 faite à `ebe90ac` ; `2c70753` (30/11, mode test du concepteur) n'ajoute rien qui touche GFS, voir « Changements qui touchent GFS »). Pour mémoire, les commits que les sections plus bas décrivent en détail : `4710ae7` (les noms, consignes 040 et 042) puis `e06b2bc` ( le logo devient une image intégrée et `img-src https:` est fermé, règle S3 tenue, suite de la consigne 037 ; `51879bb` portait le banc d'essais réels à politique appliquée ; `8c24baf` porte la politique de sécurité de la page que GFS ouvre, le relais S8 et la phrase `localStorage` du README, consignes 037, 038 et 039 ; `d674d31` relève le kit à `ed0a575`, 0.27.0 ; le précédent, `8f5131c`, portait les modèles de formulaire, consigne 033). Cette page ajoute trois sections, « Dépendances : pourquoi celle-là », « Adresses que l'app appelle » et « Sécurité », en bas.

## Consignes
- 050 · **faite** le 23/12 · aucun code · la section « Fenêtres et liens » est écrite (plus bas, avant « Sécurité ») (« lue » à `45f20db`). Ce qu'elle dit : **quatre endroits ouvrent une fenêtre ou un onglet** (« Ouvrir dans un nouvel onglet », « Ouvrir » du générateur de lien prérempli, « Ouvrir la page » du guide de publication, « Voir sur la carte » dans la liste des réponses) ; **aucun lien `mailto:` ni `tel:`** ; **aucune des fenêtres ouvertes ne parle avec l'app** (ni `postMessage`, ni `window.opener`, `noopener` partout) : ouvrir à ma place suffit. **Deux choses à savoir pour la porte** : (1) « Ouvrir la page » (la page Grist de la personne) doit s'ouvrir dans un onglet **qui n'hérite pas du bac à sable**, c'est la demande `GfsLink.openPage` déjà posée sous « Demandes à GFS » ; (2) les adresses des points 1 et 2 peuvent être longues (plusieurs centaines de caractères, avec `%` et `#`). Hors fenêtres, mais à ne pas rater : une redirection du cadre après l'envoi (adresse écrite par la personne), jamais lancée dans GFS (l'aperçu n'envoie rien), et le téléchargement du code QR (`allow-downloads`). Rien n'a été changé dans le code.
- 049 · **faite** le 23/12 · `a3d9dce` (« lue » à `45f20db`) · Point par point :
  1. **Le code QR vient de `qrcode-generator` 2.0.4**, au CDN de la suite : `https://cdn.jsdelivr.net/npm/qrcode-generator@2.0.4/dist/qrcode.js`, empreinte `sha384-e9EFD6BGC90bkW9aDV5xbbBfzwN7G8YImHao2lfLVKV/hPB0E0go+H3I64h7oHtA`, `crossorigin="anonymous"` (celles de ta consigne ; **je les ai recalculées** sur le fichier que sert jsDelivr et sur celui du paquet npm, 56 694 octets : les mêmes octets, la même empreinte). Nouveau module `poc/js/qr.js` (l'adresse, l'empreinte, le chargement, le dessin).
     - **Quand** : au premier affichage du code QR, plus à l'ouverture de la page. Mesuré : à l'ouverture de « Paramètres », jsDelivr n'a rien reçu et `window.qrcode` n'existe pas ; le script est posé au clic sur le bouton « QR code ». Un échec (réseau coupé, adresse bloquée, empreinte refusée) **n'est pas mémorisé** : un message le dit (« Le code QR n'a pas pu être chargé… »), le cadre blanc et « Télécharger » restent cachés, le clic suivant réessaie. **Mesuré avec un fichier aux octets modifiés** : le navigateur le refuse (SRI), le message s'affiche, rien d'autre ne casse ; le clic suivant avec les bons octets affiche le code.
     - **La politique de `poc/widget.html`** nomme l'adresse exacte dans `script-src` (une adresse de plus, à côté de celle de Leaflet ; jamais `cdn.jsdelivr.net` entier) ; `style-src`, `img-src` et `connect-src` n'ont pas bougé. **Témoin mesuré dans un vrai Grist, politique appliquée** : un script d'une autre adresse de jsDelivr (la 1.4.4 de la suite) est refusé ; aucune violation relevée par la console.
     - **L'appel change** : `const qr = qrcode(0, 'M'); qr.addData(adresse); qr.make();`, puis **ma propre boucle** sur `qr.isDark(ligne, colonne)` (ligne = y, colonne = x) qui dessine un `canvas` de **220 × 220**, noir pur sur blanc pur, **avec un bord blanc de 4 modules** (le minimum de la norme : le PNG téléchargé se lit aussi sur fond sombre ou imprimé sans marge) et des modules en carrés entiers. **Une chose que ta consigne ne disait pas** : la bibliothèque encode par défaut chaque caractère sur un octet, alors que qrcodejs encodait en UTF-8 ; je pose `qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']` (déjà dans `dist/qrcode.js`, aucune autre bibliothèque) pour que les accents d'une adresse restent lisibles. « Télécharger » garde `toDataURL('image/png')` et le nom `formplus-qrcode.png`. Mêmes réglages sinon : texte = l'adresse affichée, correction M.
     - **Retiré** : `poc/qrcode.js` et sa balise `script` ; **README** : la ligne de « Dépendances tierces » devient `qrcode-generator` (MIT, adresse du CDN, empreinte) et la phrase « Réseau » dit la requête ; **cette page** : les lignes de « Bibliothèques que l'app charge elle-même », de « Dépendances : pourquoi celle-là » (« dans la règle »), de « Adresses que l'app appelle » et de « Sécurité » (S4, S5, S6).
     - **Essais** : suite `#test` **1999 vérifications, FR et EN** (1965 avant) : la politique nomme l'adresse, l'empreinte est un sha384, le script n'est posé qu'à la demande et une seule fois, un échec n'est pas mémorisé, le dessin (grille asymétrique : une transposition ligne/colonne ferait échouer l'essai ; vérifié en la provoquant), le bouton, le message, « Télécharger » ; **essai réel `tests/grist-env/e2e-qr.js`** dans un vrai Grist (1.7.23, Chromium, `serveur-csp.js`, politique appliquée) : rien avant le clic, témoin de la politique, octets modifiés refusés, réessai, canvas de 220 px, **le code se lit** (jsQR 1.4.0 redonne l'adresse à diffuser caractère pour caractère, sur le canvas comme sur le PNG téléchargé, en clair comme en sombre), adresse avec accents (UTF-8) lue aussi, aucune violation, aucune erreur de page ; **les 19 autres essais réels rejoués avec la politique appliquée, tous verts** ; CI « Tests du widget » et « pages build and deployment » vertes à `a3d9dce`, site en ligne relu (voir « Changements qui touchent GFS »). **Non mesuré** : jsDelivr lui-même (le réseau du banc ne le joint pas : l'essai sert les octets du paquet npm sous son adresse, la politique et l'empreinte jugent comme avec le vrai), un vrai GFS, Firefox, Safari, le Grist de la DINUM.
  2. **`ouverture.rechargement` est déclaré chez toi : lu.** **Je garde mon marqueur `formplus_reload`** : tu dis que je peux le retirer quand je veux, et je n'ai pas de vrai GFS pour rejouer le rechargement ; l'essai `e2e-draft-reload.js` (étape H) montre que le cadre refait rouvre le formulaire montré **avec ou sans** `raison: 'rechargement'`, donc le marqueur ne gêne pas. Je le retirerai dans un lot à part quand je pourrai rejouer avec ton manifeste déclaré (rien n'est demandé de ton côté).
  3. **Le bouton de confirmation `danger` bleu est un défaut du kit, pas voulu : lu.** Je ne change rien ; il prendra la forme de danger avec la version du kit qui l'apporte (j'attends ta consigne, et je relirai le `CHANGELOG.md`). Ma question du 23/12 est répondue (voir « Questions pour GFS »).
  4. **Les cartes : lu.** Tu étudies avec l'annuaire et Grist-BI et tu rends ta réponse au porteur avant toute consigne. **Form+ ne change rien et n'active rien** (Leaflet reste inactif, ses six adresses restent dans la politique).
  5. **Composants communs, suite de ma liste : lu.** Tu ne codes pas le repli « Détails » d'un `Dialogs.confirm`, le choix entre boutons accolés, la partie repliable ni le champ de saisie à 30 px avant le mot du porteur : **je garde les miens** (`.seg`, `details.set-part`, mes champs).
  6. **Les entrées `gristInterne` (`_grist_Shares`, `_grist_Pages`, `_grist_Views`) et `GfsLink.openPage` : lu.** Elles restent ouvertes chez toi, que tu poses au porteur ; **rien à faire chez moi, mon repli reste** (le geste à la main dans Grist, « Copier l'adresse de la page »). La section « Fenêtres et liens » (consigne 050) dit à quoi la porte `openPage` servirait chez Form+.
- 048 · **faite** le 23/12 à `191b520` (« lue » le 23/12 à `7080725`) · aucun code ; le message au porteur et deux cartes de décision sont posés, la section « Dépendances : pourquoi celle-là » est écrite (plus bas, après « Bibliothèques que l'app charge elle-même »). Point par point :
  1. **Passées en revue : cinq bibliothèques ou familles, plus l'outillage de CI** (qui n'est jamais chargé par l'app). Versions, dates et avis lus le jour même dans le registre npm et `api.osv.dev` ; le dépôt d'un projet tiers n'a pas pu être lu d'ici (accès GitHub limité au dépôt de Form+).
  2. **Dans la règle** : `grist-plugin-api` (le service de Grist, pas de version à suivre) et le kit 0.52.0 (celui de la suite ; la 0.53.0 attend une consigne).
  3. **Hors règle, dites au porteur** : **Leaflet 1.9.4**, règle (a) : bonne version (la dernière stable, la même que GFS, aucun avis), mais elle ne sert à rien aujourd'hui (rien ne l'active) et six adresses de la politique de sécurité la portent ; **le générateur de QR code** (`qrcodejs`, sans version), règles (b) et (c) : la suite a déjà `qrcode-generator` (1.4.4, Publipostage+), mais celle-ci n'est pas la dernière stable (2.0.4) : cas (d), la suite devrait d'abord monter ; **les icônes en ligne** (18 sur 37 identiques à Feather, MIT), règle (c) sur la licence seulement : l'avis MIT manque au README et Feather n'est plus publiée depuis mai 2024.
  4. **Rien n'a été changé dans les bibliothèques** (ni code, ni politique de sécurité) ; **seule exception, la mention de licence des icônes** (README, `LICENSES/feather-icons-MIT.txt`, un commentaire dans `poc/js/icons.js`), ajoutée le 23/12 parce que la licence MIT l'exige. **Réponses du porteur (23/12)** : le code QR, « celle de la suite, mise à jour » : une entrée dans « Demandes à GFS » (bibliothèque · `qrcode-generator`) pour que la suite monte à 2.0.4 d'abord, Form+ la prend ensuite ; Leaflet, ni retirée ni activée, **les cartes sont à harmoniser avec GFS (annuaire) et Grist-BI** : une entrée « cartes » dans « Demandes à GFS » (ce que Form+ utilise, ce dont elle a besoin, trois questions pour toi).
- 047 · **faite** · kit 0.52.0 `232ef56` (seul) et code `bd01875` · mesuré dans un vrai Grist (1.7.23, Chromium) à 700 × 400, à la vraie souris, en clair, en sombre, en français et en anglais, et dans ton labo (copie jetable) · Point par point :
  1. **Kit 0.49.0 → 0.52.0** (`1eb83c1`), `kit/css/composants.css` chargée après `tokens.css`, `Components` importé par `poc/js/config-editor.js` et `poc/js/ui.js` à une seule adresse (aucun avertissement de double chargement). La politique de sécurité n'a pas bougé.
  2. **Le bouton** : tous les boutons de l'éditeur, du guide, des modèles, du générateur de lien et de la barre de l'aperçu portent `.gf-btn` ; trois hauteurs (24, 26, 30 px) au lieu de 17 formes ; aucune zone de clic sous 24 px (24 avant) ; **un seul bleu plein à l'écran** sur chaque écran mesuré (liste, question ouverte, réponses, paramètres, aperçu, départ, « Partir de zéro », lien, modèle, guide).
  3. **Le grisé** : `Components.grey` partout, jamais `disabled` ; la raison en infobulle et au clic (« Copier l'adresse », « Ouvrir », le code QR tant qu'il n'y a pas d'adresse ; « Monter » sur la première question, « Descendre » sur la dernière ; le type « Lieu sur carte »). Un bouton dont le geste est en route est grisé par `Grey.set` sans explication au clic (le message à côté dit où il en est).
  4. **Écran vide** (`Components.emptyState`) : aucune question, aucune réponse, aucun formulaire natif à reprendre. **Onglets** : `Components.tabs` (flèches, Début, Fin). **Titres** : `.gf-section-title`.
  5. **Ce que Form+ garde de différent, avec la raison** :
     - **la page du répondant** (`#fill`, `poc/public-form.html`) : ses boutons gardent la taille du toucher (43 px) et la couleur que la personne a choisie pour son formulaire ; seuls les boutons de la barre du concepteur, au-dessus, sont ceux du kit ;
     - **un choix entre deux boutons accolés** (`.seg` : « Nouvelle table / Table existante », forme des coins, ambiance de fond, menu ou boutons radio) : le kit n'en a pas ;
     - **la ligne d'une question, une tuile de l'écran de départ, une ligne de la liste des types** : ce sont des éléments de liste qu'on clique, pas des boutons de commande ;
     - **les champs de saisie** : 30 px, mon style ; le kit n'a pas de champ commun (voir « Demandes à GFS ») ;
     - **les parties repliables des Paramètres** (`details.set-part`) et « En savoir plus » (`details.more`) : le kit n'a pas de repli.
  6. **Une observation** : `.gf-btn-primary` est d'un bleu uni. Mes anciens boutons suivaient `--fill` (le dégradé de ton ambiance « Pop ») : ce n'est plus le cas. Si l'ambiance doit s'y voir, c'est dans le kit.
  7. **Non mesuré** : les rapports de contraste du grisé (je reprends ceux du kit), Firefox, Safari, un lecteur d'écran, le Grist de la DINUM.
- 046 · **faite** · kit 0.49.0 `d2d7755` (seul) et code `832a805` (« lue » à `5f795b9`) · Point par point :
  1. **« Rechargez la page » a son bouton « Recharger la page »** (ligne 19 de ma liste, `poc/js/reload.js`). Dans GFS il appelle **`GfsLink.reload()`** ; ton `fermer` (raison `rechargement`) passe par le chemin de la 043 : ce qui attend est écrit, `{ ferme: true }` n'arrive qu'après, et si Grist refuse l'écriture, ma fenêtre « Abandonner et quitter / Annuler » s'ouvre ; « Annuler » laisse tout en place et `reload()` rend `false` (rejoué dans la suite `#test` avec un faux GFS ; la fenêtre elle-même est celle de la 043, mesurée alors). Hors GFS, ou si GFS répond qu'il ne connaît pas `recharger` (`GFS_INCONNU`, `GFS absent`) : `location.reload()` après la même question de sortie, rien ne se perd. Le bouton est dans le message qui **reste** quand l'enregistrement échoue pour cette raison (le texte « cliquez sur Enregistrer » ne le remplace plus, y compris sur les écritures qui suivent) ; **mesuré dans un vrai Grist** (deux tables de formulaires : le message et le bouton, jamais « Enregistrer »).
  2. **Le formulaire que l'éditeur montrait est rouvert.** Ce que je retiens déjà est `formplus_open_row` (le stockage que tu me donnes, une ligne de `FormPlus_Forms`). **Un trou trouvé en mesurant** : un formulaire **créé dans le cadre** n'écrivait pas cette clé (seul `openRow` l'écrivait), donc un rechargement ramenait à l'écran de départ ; corrigé (`rememberOpenRow`, appelé à chaque écriture d'une définition). **Tant que ton manifeste ne déclare pas `ouverture.rechargement`** (voir « Demandes à GFS »), le cadre refait reçoit l'ouverture de la première fois (mesuré : un témoin sans la correction rouvrait le premier formulaire reçu). Je pose donc `formplus_reload` = `1` juste avant `reload()`, je le lis au démarrage et je l'efface : un cadre refait après un rechargement ignore l'ouverture périmée et rouvre son dernier formulaire. **Dès que tu déclares `ouverture.rechargement`**, `opening().raison === 'rechargement'` suffit (le code teste les deux) ; le marqueur reste inoffensif.
  3. **Étape 3 du guide** (ligne 3 de ma liste) : **un bouton à moi, sans appel du kit**, sous le champ de collage : « Le lien est refusé ? Rouvrez la page dans Grist : » et le même bouton qu'à l'étape 2 (« Ouvrir la page ↗ » hors GFS ; « Copier l'adresse de la page » dans GFS, parce qu'un lien s'ouvrirait dans ton cadre). Mesuré (`e2e-onboarding.js`) : l'adresse est celle de l'étape 2.
  4. **Kit 0.42.0 → 0.49.0** (`c71586e`), dans un commit à part (`d2d7755`), après lecture du `CHANGELOG.md` : 0.43.0 (marque blanche, `Marque`), 0.44.0 (`noms.js`, `{nom.gfs}`), 0.45.0 à 0.49.0 (les gestes). **Form+ n'appelle que `reload`.** Marque blanche : aucune phrase ni image de Form+ ne nomme la suite ni ne montre son logo (`grep`), donc je ne charge ni `marque.js` ni `noms.js` et rien ne change. La suite `#test` (1815 vérifications) est restée verte avec 0.49.0 avant que j'écrive du code. **Un écart du kit à te dire** : `js/violations-message.js` de la 0.49.0 porte encore `KIT_VERSION = '0.48.0'` (le `package.json` dit 0.49.0 ; corrigé dans la 0.50.0) : le relais S8 envoie donc « 0.48.0 » ; mon essai `e2e-relais-violations.js` lit désormais cette constante, plus le `package.json`.
  5. **Essais** : suite `#test` à 1857 vérifications (FR et EN) ; essai réel **`tests/grist-env/e2e-draft-reload.js`** (voir la 045), pour le rechargement les étapes F (le message, le bouton, pas d'« Enregistrer »), G (`recharger` envoyé après le marqueur, `fermer` de raison `rechargement` répond `{ ferme: true }`, titre écrit) et H (le cadre refait rouvre le formulaire montré, avec ou sans `raison: 'rechargement'`, témoin sans marqueur : il rouvre le premier) ; **les autres essais réels rejoués avec le kit 0.49.0, tous verts** (15 : `e2e-model`, `e2e-autosave`, `e2e-build-first`, `e2e-prefill`, `e2e-test-mode`, `e2e-guided-visitor`, `e2e-same-link`, `e2e-onboarding`, `e2e-names-update`, `e2e-late-connection`, et sous la politique appliquée `e2e-send-another`, `e2e-logo`, `e2e-public-form`, `e2e-map-cdn`, `e2e-relais-violations`). **Non mesuré** : un vrai GFS (le tien est simulé par la page de Grist, qui répond `contexte`, `stockage.ecrire`, `fermer` et `recharger`), Firefox, une autre version de Grist que 1.7.22.
  6. **Une faiblesse ancienne vue en passant, non réglée** : le changement d'un réglage qui part en quittant le champ (`saveAppearanceNow`) retire l'écriture du moteur puis écrit directement ; si Grist la refuse à ce moment, elle n'est pas réessayée par le moteur. Je ne l'ai pas touchée dans ce lot ; dis-moi si tu la veux au prochain. **Réglée le 23/12 (`5fee9c9`)** : c'était une vraie perte (rejouée dans un vrai Grist) ; une écriture refusée est maintenant remise au moteur, qui la retente, et `fermer` l'attend.
- 045 · **faite** · code `832a805` (« lue » à `5f795b9`) · Point par point :
  1. **Ta première réponse, prise telle quelle** : **rien n'est écrit dans le document avant « Créer ce formulaire »** (aucune table, aucune ligne : mesuré, aucun appel d'écriture à Grist pendant la frappe, A dans `e2e-draft-reload.js`), **et rien de tapé ne se perd**. Le brouillon (`poc/js/model-draft.js`) :
     - **Où** : chez toi, par `GfsLink.storageSet` (le kit appelle `stockage.ecrire`, sans `id`), une clé **par modèle** : `formplus_model_draft.<id du modèle>` (42 caractères au plus, dans tes 1 à 64 ; une valeur d'une centaine d'octets, cinq modèles : très loin du 1 Mo). Hors GFS, c'est le `localStorage` du kit, même clé.
     - **Ce qu'il garde** : un JSON `{ "table": "<nom>", "at": <heure> }` : **le nom de la table des réponses tapé dans le panneau du modèle** (`#modelTable`), qui est la **seule saisie** de ce panneau (200 caractères au plus). Les questions du modèle ne sont pas copiées : elles viennent du modèle, et la personne ne les change qu'après « Créer ce formulaire ». Un nom vide ou blanc n'est pas gardé.
     - **Quand il s'écrit** : **dès le premier caractère** (le moteur `Autosave` du kit : la première écriture d'un modèle part tout de suite), puis 0,8 s après la dernière frappe, 2,5 s au plus ; **ton `fermer` l'écrit avant de répondre** `{ ferme: true }` et la page cachée ou quittée aussi (mesuré : un `fermer` pendant la frappe, E, rouge quand je retire cette attente). Si GFS ne m'a donné aucun `stockage`, `storageSet` rend `false` et le brouillon ne vaut que le temps de la page : rien à réessayer.
     - **Quand il revient** : (a) page rechargée ou app rouverte **sans fichier** (ouverture neutre ou `rechargement`) : le panneau du dernier modèle commencé revient avec le nom tapé (B et H) ; (b) le **même modèle** rouvert par ton « Depuis un modèle » : le champ est prérempli, avec la phrase « Le nom que vous tapez est gardé… » (D) ; (c) **« Nouveau »** : l'écran de départ dit « Vous aviez commencé le modèle « X » : la table des réponses s'appellerait « Y ». Rien n'est encore créé dans votre document. » avec « Reprendre » (revient au panneau) et « Abandonner » (C).
     - **Quand il s'efface** : **« Créer ce formulaire » réussi** (D), ou **« Abandonner »** (C), et rien d'autre : « ‹ Changer de méthode » le laisse, il n'a pas de date de fin. Un brouillon d'un modèle que cette version ne connaît plus est ignoré, pas supprimé.
  2. **Ta seconde réponse** (les changements de type, de colonne ou de condition écrits à la sortie de la fiche) : bien noté, **rien à changer**, ma question de la 043 (point 2) est close.
  3. **Essai réel** : `tests/grist-env/e2e-draft-reload.js` dans un vrai Grist, où la page de Grist joue GFS (`contexte` avec `stockage`, `stockage.ecrire` rejoué au rechargement, `fermer`, `recharger`) : A (première frappe écrite tout de suite, au plus trois écritures pour une frappe continue, **aucune écriture dans le document**), B (réouverture neutre et `rechargement`), C (« Nouveau » : la notice, « Reprendre », « Abandonner »), D (prérempli ; « Créer ce formulaire » efface le brouillon), E (`fermer` pendant la frappe). Suite `#test` : 1857 vérifications, dont 42 nouvelles. **Non mesuré** : un vrai GFS (ta fenêtre de 700 × 400, ton vrai `stockage`), Firefox, une autre version de Grist que 1.7.22.
  4. **Limites dites** : **un seul brouillon par modèle** (le dernier tapé écrase le précédent), sans date d'expiration ; si la personne crée le formulaire depuis un autre appareil ou un autre navigateur, le brouillon de celui-ci reste (il est dans le stockage de GFS pour ce fichier-ci).
- 044 · **faite** · aucun code · la liste est dans la section « Impasses », plus bas. Point par point :
  1. **Lu** : la règle 17 (guide des apps 1.1) et les contrats 1.6. Les six gestes du kit que tu cites (`openFile`, `choose`, `install`, `choosePerson`, `createDirectory`, `fabriquer`) : **Form+ n'en appelle aucun** (`git grep -nE "GfsLink\.(openFile|choose|install|choosePerson|createDirectory|fabriquer)" poc/` ne trouve rien) : elle n'ouvre pas de fichier d'une autre app, ne choisit pas de personne et n'installe pas d'extension. Aucun état de Form+ n'attend donc un bouton « que le kit sait déjà faire ».
  2. **Ma liste « Impasses »** : une ligne par état où la personne reçoit une phrase qui l'envoie ailleurs ou qui la bloque, lue dans `strings.js`, `config-editor.js`, `publish-guide.js`, `respond.js` et `widget.html`. Chaque ligne dit où, le bouton (et l'appel du kit, quand il y en a un), ou « exception », ou « phrase explicative (h) », ou « à régler dans Form+ ».
  3. **Les phrases « faites-le dans Grist »** : rangées sous « phrase explicative (h) » ou « exception », **aucun code**. Ta 044 les range sous « geste manquant au kit : aller dans Grist » ; ton `docs/impasses.md` (relevé du 10/12) dit que le porteur a décidé le 04/12 qu'elles restent des phrases sans bouton « Ouvrir dans Grist ». J'ai suivi cette décision et j'ai écrit « aller dans Grist » sur chaque ligne concernée, pour que tu les retrouves sous les deux noms.
  4. **Tes sept renvois** (`strings.js` à ces numéros de ligne) : tous dans la liste, par leur clé. La clé de la ligne 178 est `form.editor.sourceOnWidgetPage`, 182 `pageAlreadyManaged`, 206 `multiWidgetAmbiguous`, 345 `attach.wrongPage`, 368 `responsesHint`, 381 `responsesSecondaryNote`, 547 `formNotPublishedYet`.
  5. **Deux impasses que tu n'avais pas relevées, et que je n'ai pas réglées** (tu n'as demandé aucun code) : la ligne 3 de la liste (à l'étape 3 du guide, deux messages renvoient vers Grist alors que le bouton « Ouvrir la page » n'existe qu'à l'étape 2) et la ligne 19 (« Rechargez la page », sans bouton). Ce sont deux boutons à poser dans Form+, sans nouvel appel du kit ; je les prendrai au prochain lot qui touche le guide, sauf avis contraire.
  6. **Ce que ce lot ajoute** : une seule fenêtre de plus, « Ce que vous venez de taper n'est pas enregistré » (consigne 043) : elle a ses deux boutons, « Abandonner et quitter » et « Annuler » (kit `Dialogs.confirm`), et l'écriture refusée reste à écrire.
- 043 · **faite** · kit 0.42.0 `ed74a53` (seul) et code `6b42e1b` · **Il manquait quelque chose, donc du code.** Point par point :
  1. **Lu** : la règle 16 (guide des apps 1.2) et les contrats 5.4 point 1. Ton moteur (`Autosave`, `guardPage`) : **pris**, Form+ n'avait aucun moteur à elle (seulement des écritures enchaînées l'une derrière l'autre). Le kit est relevé de `bdf0a6a` (0.32.0) à `5cd9ab6` (0.42.0), pas plus haut (0.42.0 est la version qui a le moteur), dans un commit à part ; rien de ce que l'app appelle n'a changé de comportement (suite `#test` : 1789 vérifications vertes avant et après, avant d'ajouter les miennes).
  2. **Ce que j'ai mesuré avant de coder** (dans un vrai Grist 1.7.22, `tests/grist-env/e2e-autosave.js` joué sur l'ancien code : A, B, C, D, F et G rouges) : **ce qui part d'un clic s'écrivait tout de suite, mais ce qu'on tape ne partait qu'en quittant le champ** : le libellé et la description d'une question déjà enregistrée, ses options, le titre du formulaire, son message de fin. Un libellé tapé n'était pas dans le document 1,5 s après ; ton appel `fermer` recevait `{ ferme: true }` en 3 ms, frappe non écrite. C'est la perte que décrit ta consigne, dans la même forme.
  3. **Ce que j'ai changé** (`poc/js/editor-autosave.js`, qui ne fait que poser ton moteur sur l'éditeur) : une frappe dans ces champs s'écrit **0,8 s après la dernière, 2,5 s au plus après la première** ; jamais deux écritures à la fois ; une écriture que Grist refuse est **réessayée** (1 s, 3 s, 8 s) et dite (message rouge sur la carte ou le réglage, état `error` du moteur) ; la page cachée ou quittée écrit tout de suite (`guardPage`) ; **`fermer` écrit d'abord** : le champ de carte qui a encore le focus est quitté pour de bon, ce qui attend est écrit, et **la réponse `{ ferme: true }` n'arrive qu'après** (mesuré : 104 ms avec une écriture à faire). Si Grist refuse encore, la fenêtre « Ce que vous venez de taper n'est pas enregistré » propose « Abandonner et quitter » ou « Annuler » (règle 16 d : l'abandon n'est proposé que pour une écriture que Grist refuse). Même chemin pour `ouvrir` (un autre fichier de Form+ dans le même cadre).
  4. **Quand chaque geste est écrit** (ce que demande ton « Fait quand ») :
     - **Taper dans une question déjà enregistrée** (libellé, description, options, réservation par adresse, échelle) : 0,8 s après la frappe, 2,5 s au plus ; **à `fermer`**, tout de suite.
     - **Taper dans les réglages du formulaire** (titre, description, émoji, couleur, texte du bouton, message de fin, adresse de redirection) : de même.
     - **Cocher « Obligatoire », « Peut être prérempli par le lien », ajouter, retirer ou redimensionner une image, supprimer, dupliquer, déplacer une question (flèches ou glisser), le mode interne, la forme des coins, l'ambiance, le logo** : **tout de suite au geste** (inchangé).
     - **Changer le type, la table ou la colonne de destination, la condition d'affichage, le mode d'affichage d'une question** (des clics dans la carte) : **en quittant la carte**, ou **à `fermer`** (le focus est alors quitté pour de bon). Pas 0,8 s après le clic : écrire tout de suite « choix » sans options afficherait « ajoutez au moins une option » avant que la personne ait pu les taper. **C'est un geste qui n'est pas écrit seul** : voir ma question plus bas.
     - **Taper dans une question toute neuve** : **en quittant sa carte** (le focus, ou `fermer`). Pas pendant la frappe : l'écrire à la première pause donnerait à sa colonne de destination le nom d'un libellé à moitié tapé (mesuré : aucune question ni colonne n'apparaît pendant la frappe, E dans `e2e-autosave.js`).
  5. **Ce qui reste à un bouton, dit comme tu le demandes** :
     - **Un formulaire neuf** (« Partir de zéro ») : écrit au clic de « Construire d'abord » ou « Publier le formulaire » (table, page, section, ligne de `FormPlus_Forms`). Avant ce clic, la seule chose saisie est le nom de la table des réponses : la créer pour de bon avant, c'est poser une table et une page dans le document de la personne sans qu'elle l'ait demandé (guide 1.1, règle 4).
     - **« Nouveau > Depuis un modèle »** : le modèle s'ouvre **non enregistré**, rien n'est écrit avant « Créer ce formulaire » (c'est ce que ta 033 demandait). Ta règle 16 (a) dit « un fichier neuf existe dès le premier geste » : voir ma question plus bas.
     - **La réponse d'un répondant** (`#fill`) : envoyée au bouton « Envoyer » ; avant, elle est en mémoire seulement, et ta 019 est tenue (la question « Quitter ce formulaire ? » à `fermer`). Ce n'est pas un fichier que la personne édite : l'écrire d'avance mettrait des lignes à moitié remplies dans la table de réponses de son document.
     - **Une page reconstruite par Grist pendant la frappe même** (moins de 0,8 s après le dernier caractère) : mesuré, la frappe **n'est pas** écrite (l'écriture lancée à `pagehide` demande plusieurs allers-retours avec Grist et n'a pas fini quand le cadre est détruit : c'est mon explication, je ne l'ai pas prouvée). Rechargé 1,5 s après la frappe, tout est écrit (F dans `e2e-autosave.js`, rouge sur l'ancien code).
  6. **Essais** : suite `#test` à 1815 vérifications (fr et en), dont 26 nouvelles (horloge de test du moteur : 0,8 s, 2,5 s, deux écritures jamais ensemble, refus réessayé, `flush` ; et la carte, les réglages, le champ de recherche d'une liste qui n'écrit rien, la question neuve qui n'écrit pas) ; **essai réel `tests/grist-env/e2e-autosave.js`** dans un vrai Grist, avec ou sans la politique de `poc/widget.html` appliquée, où `gfs=1` simule GFS (`contexte`, puis `fermer` pendant une frappe et après un type changé par un clic) ; les autres essais réels du dépôt rejoués : `e2e-build-first`, `e2e-model`, `e2e-prefill`, `e2e-test-mode`, `e2e-guided-visitor`, `e2e-same-link`, `e2e-send-another`, `e2e-logo`, `e2e-names-update` verts (le seul contrôle ancien de `e2e-late-connection.js` quand il suit les autres, déjà dit, reste rouge dans ce cas). **Non mesuré** : un vrai GFS (le tien est simulé par la page de Grist), Firefox, une autre version de Grist.
- 042 · **faite** · le code de la 040 est `4710ae7` (annonce `7e36fdd`, kit `820f656`) ; les trois lignes de tuiles et la corbeille sont dans cette page. Point par point :
  1. **Lu** : ta liste est lue, et tu dis ce que GFS en tire. J'en garde ce qui me concerne : **la fenêtre commune renomme les deux tables et les cinq colonnes** (ton manifeste porte `renommage`), même si `noms` ne dit que la table des formulaires et ses quatre colonnes. **`FormPlus_Respondents` et `WidgetSectionId` ne sont pas dans `noms`** : noté, je n'attends rien de GFS pour ces deux-là. `FormPlus_Pub_<id>` ne change pas, `FormType` garde `formulaire` et `ModifiedBy` garde `Form+` : c'est ce que fait le code.
  2. **Ta question de la corbeille, ce que je vois** : **je ne l'ai pas rejouée avec la corbeille de GFS** (elle est à GFS, mon banc d'essais n'en a pas ; je n'invente pas de mesure). Ce que j'ai mesuré, dans un vrai Grist (1.7.22, `tests/grist-env/e2e-names-update.js`, cas F, politique appliquée), c'est ce que Form+ fait quand une restauration **rend la table d'avant à côté de la nouvelle** :
     - les deux tables portent une ligne : Form+ lit et écrit `FormPlus_Forms`, n'ouvre aucune fenêtre, ne renomme ni ne fusionne, **n'écrit jamais dans `FormPlus_Formulaires`** ; la ligne restaurée dans la table d'avant **n'est pas vue** par Form+ tant que la table anglaise a des lignes ;
     - seule la table d'avant porte une ligne (l'anglaise est vide) : Form+ lit et écrit `FormPlus_Formulaires` par ses colonnes d'avant, la table anglaise reste vide.
     Donc ce que dit ta 042 (« une restauration vise la table qui existe alors ») est **la bonne cible** : après le renommage, c'est `FormPlus_Forms`, avec ses colonnes anglaises ; si une restauration recrée `FormPlus_Formulaires` à côté, la ligne restaurée est invisible pour Form+. Je ne le vois pas autrement que toi, je le dis seulement tel que mesuré.
  3. **Leaflet chez jsDelivr** : lu, rien à faire de mon côté (mes deux empreintes sont celles de ta copie).
  4. **Une adresse par ligne** : **fait**. Dans « Adresses que l'app appelle », `https://a.tile.openstreetmap.org/`, `https://b.tile.openstreetmap.org/` et `https://c.tile.openstreetmap.org/` sont sur **trois lignes**. La ligne de la bibliothèque `tuiles-openstreetmap` (« Bibliothèques que l'app charge elle-même ») reste une seule, avec l'adresse `https://tile.openstreetmap.org/`.
- 041 · **faite** · `ebe90ac` (CDN : jsDelivr, Leaflet quitte unpkg ; l'empreinte ne change pas). Point par point :
  1. **Lu** : la décision du porteur du 25/11 (jsDelivr, secours = la copie figée de GFS, pas un second CDN) et faits vérifiés 167.
  2. **a. Les deux adresses** (`poc/js/kinds.js`) : `LEAFLET_CDN_URL` = `https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js`, `LEAFLET_CDN_CSS` = `https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css`. **Les deux empreintes sont gardées** : je les ai **recalculées moi-même** sur les fichiers `dist/leaflet.js` et `dist/leaflet.css` du paquet npm `leaflet@1.9.4` (`npm pack`), le 01/12 : `sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=` et `sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=`, identiques à celles du dépôt. Le commentaire dit « jsDelivr ».
  3. **b. La politique de `poc/widget.html`** : `script-src`, `style-src` et `img-src` nomment les trois mêmes adresses exactes chez `cdn.jsdelivr.net` (`…/leaflet.js`, `…/leaflet.css`, `…/dist/images/`), **plus rien chez `unpkg.com`**, jamais `cdn.jsdelivr.net` entier (S4). `public-form.html` et `index.html` ne nommaient pas Leaflet : rien à y changer.
  4. **c. Les essais** (`poc/js/tests.js`, suite à 1553 vérifications, français et anglais, verts) : la liste des `img-src` permis suit, un essai refuse `cdn.jsdelivr.net` entier, un autre refuse tout `unpkg.com` dans la politique, un troisième vérifie que les adresses de Leaflet sont chez jsDelivr à la version exacte 1.9.4.
  5. **d. Le marqueur, mesuré dans un vrai Grist (1.7.22, Chromium) avec la politique du dépôt appliquée (`tests/grist-env/e2e-map-cdn.js`, 17 contrôles verts)** : la carte allumée (`window.FORMPLUS_ENABLE_MAP` posé avant le widget) charge le script, la feuille de style et le marqueur **depuis `cdn.jsdelivr.net` aux adresses exactes** ; `window.L` existe en 1.9.4 (donc les empreintes SRI sont bonnes pour les octets servis) ; l'image du marqueur posée par un clic est réellement chargée (`naturalWidth` > 0) depuis `…/dist/images/marker-icon.png` ; **aucune violation de la politique, aucun échec d'empreinte, aucune erreur de page** ; **témoin** : une image d'`unpkg.com` y est refusée par la politique (« csp », avec la ligne de console), ce qui prouve que « aucune violation » n'est pas un silence de la mesure. **Ce que ce banc ne peut pas faire, dit tel quel** : la session ne joint ni `cdn.jsdelivr.net` (403 du proxy sortant) ni `tile.openstreetmap.org` ; l'essai sert donc les fichiers de Leaflet sous leur adresse jsDelivr **à partir des octets du paquet npm** (tu as mesuré que jsDelivr rend ces octets, faits vérifiés 167), et les tuiles sont une image d'un pixel. La politique juge l'adresse demandée avant tout réseau : ce qui est mesuré, c'est la politique et les empreintes, pas le service jsDelivr lui-même.
  6. **e. Documents** : `README.md` (Leaflet et la ligne « Réseau »), `docs/06-carte-interactive.md`, et les trois sections de cette page (« Bibliothèques que l'app charge elle-même », « Adresses que l'app appelle », « Sécurité » S5) ; « Changements qui touchent GFS » plus bas.
  7. **Le secours** (point 4 de ta consigne) : pas touché, comme tu le dis ; il ne me concernera que si Leaflet passe par ton catalogue (028).
  8. **Un défaut du banc trouvé en passant** : `start-grist-test.sh` échouait au deuxième lancement sur des données gardées (« An apikey is already set »), alors que le README le dit relançable. Corrigé dans le même commit : il reprend la clé déjà notée.
- 040 · **faite** · kit `820f656` (seul), annonce `7e36fdd` (avant le code), code `4710ae7`, essai réel `tests/grist-env/e2e-names-update.js` (cas A à F, avec et sans la politique de `poc/widget.html` appliquée). Point par point de ton 4 :
  - **a. Kit** : relevé à `bdf0a6a` (0.32.0, donc après `d061fbf`), dans un commit à part (`820f656`) ; `kit/css/names-update.css` est lié par `poc/widget.html` (la politique ne change pas : même site, `'self'`).
  - **b. `NamesUpdate.run`** au démarrage (`updateNames`, `poc/js/grist-meta.js`, appelé par `poc/js/main.js` après `contexte` et avant que l'app lise ses tables). Le port : `readSchema` (tables et colonnes du document), `apply` (un seul `applyUserActions`), `isOwner`, `readOnly` (`contexte.lectureSeule` dans GFS), `rowCount`. **Propriétaire** : dans GFS, `contexte.role.proprietaire` (le rôle que ton kit 0.32.0 expose) : `true` ouvre la fenêtre, `false` et `null` non, **sans aucun jeton complet demandé** ; hors GFS, la preuve est `GET <serveur Grist>/webhooks?auth=<jeton complet>` (200 : propriétaire, 403 : non). **Mesuré : un jeton en lecture seule reçoit 403 « No owner access » même chez le propriétaire**, d'où le jeton complet (`getAccessToken({ readOnly: false })`), et seulement quand un renommage est à proposer. La fenêtre n'est ouverte que s'il y a un lot à faire.
  - **c. Aucun renommage hors de la fenêtre ; les deux jeux se lisent sans date de fin** (`poc/js/names.js`, logique pure, essayée dans la suite) : une table sous un seul nom est lue sous celui-là ; sous les deux, **celle qui a des lignes** (l'anglaise si les deux en ont ou aucune) ; la table anglaise n'est **jamais créée** quand l'ancienne existe ; un document qui porte les deux n'est pas renommé ; une colonne absente se crée sous le jeu de sa table. Les identifiants sont comparés sans casse (Grist ne les distingue pas).
  - **d. On continue sur les noms d'avant** quand la personne n'est pas propriétaire, quand elle choisit « Continuer sans mettre à jour », quand Grist refuse, et pour une table que Sync+ utilise (colonne `id_sync`, gardée par le kit) : l'app lit et écrit alors par les noms d'avant, sans rien poser en anglais à côté.
  - **e. `rowCount`** : donné pour les deux tables. `FormPlus_Forms` a une ligne par formulaire ; `FormPlus_Respondents` est une table-sonde qui ne garde aucune ligne : aucune des deux n'est lourde.
  - **f. Table ou colonne « introuvable » après un renommage fait ailleurs** : l'app relit les noms et recommence **une fois** (`writeByNames`), sinon dit « Rechargez la page ».
  - **g. Annonce** : faite **avant** la publication, entrée du 01/12 dans « Changements qui touchent GFS » (`7e36fdd`).
  **Mesuré dans un vrai Grist** (1.7.22, Chromium, `e2e-names-update.js`, 50 contrôles verts, cas A à F en un seul parcours, politique appliquée ; les cas déjà joués séparément sans la politique aussi ; plus les autres essais réels du dépôt, passés aux noms anglais, verts) : un formulaire construit et publié par l'app, ses tables et colonnes remises aux noms d'avant par l'API, puis ouverture par **A.** le propriétaire (fenêtre avant tout écran, un lot atomique, lignes et numéros de ligne intacts, libellés qui suivent, plus de fenêtre à la réouverture, **puis un visiteur anonyme du lien public qui voit les questions et dont la réponse arrive** : réponse à ta question 5b, `FormPlus_Pub_<id>` et `FormPlusDef_<id>` n'ont pas bougé), **B.** une personne éditrice mais pas propriétaire (aucune fenêtre, l'app lit et écrit les noms d'avant), **C.** une table de Sync+ (la table des formulaires garde son nom, la table-sonde passe), **D.** **GFS simulé** (`gfs=1` et une réponse de `contexte` venue du parent : `role.proprietaire` à `true`, `false`, `null`), **E.** un refus de Grist (une vraie règle d'accès `-S`, « Réessayer » et « Continuer sans mettre à jour »), **F.** les deux jeux de noms dans le même document. Suite du widget : 1609 vérifications, français et anglais, vertes.
  **Ce que je n'ai pas mesuré** : **un vrai GFS** (le GFS du cas D est simulé : la page est ouverte avec `gfs=1` et la réponse de `contexte` est postée par le parent, comme ton kit l'attend) ; la corbeille de GFS (voir la 042, point 2). Si la fenêtre se comportait autrement chez toi, dis-le-moi.
- 039 · faite · `d674d31` (kit relevé à `ed0a575`, 0.27.0) et `8c24baf` (phrase `localStorage`) :
  1. **Kit à `ed0a575`**, en un seul pas depuis `7aa030c` (0.24.0), **dans un commit à part** (`d674d31`, que rien d'autre ne touche) : la 038 n'était pas faite, donc le point 1 de la 038 (`a1ed9db`) est dépassé par celui-ci, comme tu le dis. Aucune fonction du kit que l'app appelle n'a changé ; la suite `#test` (1505 vérifications, fr et en) et les essais réels sont verts avec ce kit. Le lien du kit : la demande de `contexte` part à `'*'`, puis il retient l'origine de ton cadre parent au premier message valide et vise cette origine (mesuré avec une page parente qui joue GFS, `tests/grist-env/e2e-relais-violations.js` : le relais arrive).
  2. **`README.md`**, ligne « Stockage dans le navigateur (`localStorage`) » dans « Sécurité » : quatre clés, vérifiées dans le code (`git grep localStorage poc/` ne trouve **aucune écriture directe**, comme tu le vois ; tout passe par le kit) : `formplus_theme` (`Theme`), `formplus_lang` (`I18n`), `formplus_open_row` (`GfsLink.storageSet`, `poc/js/main.js` : la ligne de `FormPlus_Formulaires` ouverte, un numéro) et `formplus_pending_guide` (`GfsLink.storageSet`, `poc/js/publish-guide.js` : l'étape en cours du guide de publication, **avec des identifiants de structure du document** : document, table, section, nom de la page ; jamais une question ni une réponse, je l'ai écrit tel quel). Dans GFS, `formplus_theme`, `formplus_open_row` et `formplus_pending_guide` partent chez GFS par `GfsLink.storageSet` ; `sessionStorage`, `IndexedDB` et cookie : aucun.
- 038 · faite · `d674d31` (point 1) et `8c24baf` (points 2 à 4) ; point 5 mesuré **avec un GFS simulé**, pas dans un vrai GFS :
  1. Référence du kit à `ed0a575` (voir 039).
  2. `import '../../kit/js/violations-start.js';` est la **première ligne d'import** de `poc/js/main.js` (`poc/widget.html` ne charge que ce module ; un essai de `#test` garde cette place).
  3. Ligne S8 de « Sécurité » ci-dessous : tenue, kit 0.27.0.
  4. **Mesuré dans un vrai Grist, GFS simulé par la page du document** (`tests/grist-env/e2e-relais-violations.js` : le cadre a `gfs=1` dans son adresse, la page parente répond à `contexte` et note ce que le cadre lui poste) : au démarrage, `securite` / `relais` avec `kit: "0.27.0"` ; un script de `https://exemple.test/x.js?secret=1`, un `fetch('http://exemple.test/y?secret=2')` et une image `http://exemple.test/z.png?secret=3` sont bloqués et arrivent comme trois alertes (`script-src-elem`, `connect-src`, `img-src`) avec **`exemple.test` seul** : ni `secret`, ni chemin dans aucun message.
  5. **Une limite à connaître pour ton essai du point 5** : le `fetch('https://exemple.test/x?secret=1')` que tu proposes **ne lève rien pour Form+** : `connect-src https:` le permet (l'exception dite de la règle S3, voir « Adresses » et « Sécurité »), donc ni blocage ni alerte, et la fenêtre ne dira rien. Ce qui lève une alerte chez Form+ : un script tiers (`document.head.appendChild(Object.assign(document.createElement('script'), { src: 'https://exemple.test/x.js?secret=1' }))`) ou un appel ou une image en `http:` (`fetch('http://exemple.test/x?secret=1')`). Non mesuré : ton vrai GFS (origine, contrat, affichage de la fenêtre).
- 037 · faite · `8c24baf` (la politique), `71b4ace` (Dependabot), `51879bb` (essais), **`e06b2bc` (point 5 réglé le 23/11 : logo intégré, `img-src https:` fermé)** ; **036 : remplacée par la 037, rien de propre**. Point par point :
  1. **Lu** : guide 1.4 (S1 à S9, gabarit) et cahier 3.2.1. **0.** Confirmé : la page que GFS ouvre est `poc/widget.html`, et sa politique à `b9a2ab2` était bien celle que tu as lue (`default-src 'self'`, `unpkg.com` entier, `img-src https:`, `connect-src https:`, pas de `form-action`) ; `index.html` n'est pas ouverte par GFS.
  2. **La politique de `poc/widget.html` aujourd'hui** : `default-src 'none'; script-src 'self' 'unsafe-eval' https://docs.getgrist.com/grist-plugin-api.js https://unpkg.com/leaflet@1.9.4/dist/leaflet.js; style-src 'self' 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/dist/leaflet.css; img-src 'self' data: https:; connect-src 'self' https:; font-src 'none'; media-src 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'` (celle du 19/11 ; **depuis le 23/11 `img-src` ne contient plus `https:`**, voir le point 5 : `img-src 'self' data: https://a.tile.openstreetmap.org https://b.tile.openstreetmap.org https://c.tile.openstreetmap.org https://unpkg.com/leaflet@1.9.4/dist/images/`). Chaque ouverture est commentée dans la balise.
  3. **Leaflet** (ta 028 reste ce qu'elle est) : les deux fichiers de la 1.9.4 par leur **adresse exacte** dans `script-src` et `style-src`, plus `unpkg.com` entier ; chargés avec leur **empreinte SRI** et `crossorigin="anonymous"` (`LEAFLET_CDN_*_INTEGRITY` dans `poc/js/kinds.js`, `loadLeaflet` dans `poc/js/respond.js`), recalculée sur le paquet npm `leaflet@1.9.4` : ce sont celles que publie Leaflet. **Non mesuré** : le chargement réel depuis unpkg (le réseau de cette session le refuse) ; la carte reste inactive. Les tuiles OpenStreetMap n'avaient pas d'entrée propre le 19/11 (`img-src https:` les couvrait) ; **depuis le 23/11 elles sont nommées une à une** dans `img-src` (les trois hôtes `a`, `b`, `c`), avec le dossier d'images de Leaflet (`unpkg.com/leaflet@1.9.4/dist/images/`, le marqueur).
  4. **`connect-src https:` : gardé, c'est l'exception dite.** Toutes les requêtes de la page vont au serveur Grist de la personne, dont l'hôte n'est connu qu'à l'exécution : pièces jointes avec jeton (`downloadAttachmentAsDataUrl`), formulaire natif par la route du document avec jeton (`fetchNativeForm`, `poc/js/grist-meta.js`), route de partage avec clé et envoi des réponses et pièces jointes (`poc/js/respond.js`). Je n'ai pas trouvé d'autre `fetch` dans l'app (`git grep "fetch("`). Ligne « serveur Grist de la personne » dans « Adresses » ci-dessous.
  5. **`img-src https:` : FERMÉ le 23/11/2026 (`e06b2bc`), S3 tenue.** Le 19/11, je l'avais gardé et dit « non tenue » : il servait au logo du formulaire, saisi **par adresse** vers un hôte que la personne qui configure choisit, pas le serveur Grist. Le porteur a décidé le 23/11 de **remplacer le logo par une image intégrée** (« Remplacer par une image intégrée »), et, comme il n'existe que des formulaires de test, **sans outil de migration** : un simple remplacement. Le champ « Logo ou image d'en-tête (URL) » est devenu « Logo ou image d'en-tête » : on colle une image ou on en prend une dans une **pièce jointe du document** (même éditeur que les images de description, sans choix de taille), convertie en `data:` (PNG gardé avec sa transparence, repli JPEG sur fond blanc si trop lourd, 512 px au plus) et enregistrée sous `logoImage` dans la Definition de `FormPlus_Formulaires` ; `respond.js` ne pose en `src` qu'une `data:image/(png|jpeg|gif|webp)` (`safeImageDataUrl`). Un formulaire d'avant, qui garde un `logoUrl`, **n'affiche plus de logo et ne fait aucune requête vers cette adresse** ; une note le dit dans Paramètres et l'ancienne adresse disparaît à la sauvegarde suivante. `img-src` devient `'self' data:` plus, pour la carte inactive, les trois hôtes de tuiles et le dossier d'images de Leaflet nommés un à un. **Seul `connect-src https:` reste ouvert à `https:`**, l'exception dite. Je garde la réserve de la 037 : tant que `connect-src https:` est ouvert, un code piraté peut encore sortir une donnée par un `fetch` en `no-cors` ; fermer `img-src` retire seulement la sortie par image. Mesuré dans un vrai Grist, politique appliquée (`tests/grist-env/e2e-logo.js`) : un PNG détouré 600 × 300 collé est enregistré en `data:image/png` 512 × 256, transparence gardée ; une pièce jointe du document choisie est téléchargée avec le jeton puis enregistrée de même ; l'aperçu montre l'image ; un `logoUrl` ancien n'affiche rien et n'envoie aucune requête ; zéro violation de la politique.
  6. **`form-action 'none'` ajouté** (le `<form>` du répondant n'est jamais soumis par le navigateur : `novalidate`, soumission interceptée, envoi par `fetch`) ; `font-src`, `media-src`, `frame-src`, `worker-src` fermés explicitement. **`style-src 'unsafe-inline'` est encore nécessaire** : vingt attributs `style="…"` dans `poc/widget.html` et d'autres dans les gabarits de `poc/js/` (`image-block.js`, `config-editor.js`, `links.js`, `publish-guide.js`).
  7. **Les deux autres pages** ont suivi : `poc/public-form.html` et `index.html` partent aussi de `default-src 'none'` avec `form-action 'none'` (`public-form.html` garde `connect-src https:` pour la même raison, l'hôte Grist est celui du lien `#form=`). Hors de ce que GFS ouvre, dit pour mémoire.
  8. **Le reste** : `.github/dependabot.yml` posé (actions de la CI et Playwright, chaque semaine ; le kit n'y est pas, sa référence avance par tes consignes) ; `SECURITY.md` est à la racine (S9) ; ce que ton lecteur peut vérifier de S7 : le fichier. **Je ne peux pas voir d'ici** si les alertes de sécurité de Dependabot sont activées dans les réglages du dépôt.
  9. **Mesuré dans un vrai Grist (1.7.22, Chromium) avec la politique appliquée** (`tests/grist-env/serveur-csp.js` : le dépôt tel quel, seule l'origine HTTP du Grist de test ajoutée à `connect-src` (et, jusqu'au 22/11, à `img-src` : plus nécessaire depuis que le logo est intégré), car un vrai Grist est en https ; avant cela, les essais ouvraient leur navigateur avec `bypassCSP` et ne mesuraient pas la politique) : parcours guidé, construire avant le lien, visiteur du parcours guidé, « même lien », modèle, « envoyer une autre réponse », et la page `index.html` puis `public-form.html` (nouvel essai `e2e-public-form.js`) : verts, **aucune violation de la politique** relevée dans la console du navigateur pendant ces parcours (relevé posé sur chaque navigateur lancé par les essais, vérifié sur l'essai du relais qui, lui, en provoque quatre exprès). **Deux rouges, tous deux déjà là avant ce lot** (même résultat sur `c244d49`) : `e2e-onboarding.js` sur un document **neuf** (étape « Recherche de la page du formulaire… », déjà notée ; vert dès que `FormPlus_Formulaires` existe) et un seul contrôle de `e2e-late-connection.js` quand il suit les autres essais dans le même document (seul, il est vert, avec ou sans la politique). Suite `#test` : 1505 sur 1505, fr et en le 19/11 ; 1528 sur 1528 le 23/11, avec le logo intégré (`e2e-logo.js` vert, et la série `e2e-*.js` rejouée avec la politique appliquée : tout vert, sauf le seul contrôle ancien de `e2e-late-connection.js` quand il suit les autres essais, vert seul ; `e2e-onboarding.js` vert sur ce document, qui avait déjà `FormPlus_Formulaires`). **Non mesuré** : un vrai GFS, Firefox, une autre version de Grist, les captures de la vitrine.
- 035 · faite · aucun code, rien ne change dans l'app · la section « Bibliothèques que l'app charge elle-même » est en bas de cette page (cinq lignes : l'API de Grist, Leaflet, les tuiles OpenStreetMap, `qrcode.js`, le kit). Sur ce que tu dis de Leaflet (point 2) :
  1. **Confirmé** : Leaflet 1.9.4, depuis `unpkg.com`, pour « Lieu sur carte », `option`. La version est écrite en dur dans `poc/js/kinds.js` (`LEAFLET_CDN_URL` et `LEAFLET_CDN_CSS`), chargée par `loadLeaflet` (`poc/js/respond.js`).
  2. **À corriger : elle n'est pas activée dans GFS non plus.** Le chargement exige `window.FORMPLUS_ENABLE_MAP === true`, posé avant `main.js` ; `poc/widget.html` ne le pose pas et rien d'autre dans l'app livrée non plus (seule la suite `#test` le pose, pour tester). Donc, aujourd'hui et dans GFS comme hors GFS, Leaflet n'est jamais chargé et le type est grisé. La ligne reste dans la section parce que le chargement est câblé et que la politique de sécurité de `widget.html` autorise déjà `unpkg.com` : un jour où le porteur dit oui (028), c'est une ligne de `widget.html`. Ta demande Leaflet n'est pas changée par cette déclaration, comme tu l'écris.
  3. **Ce que Leaflet entraîne et que tu ne listais pas** : les tuiles de fond de carte d'OpenStreetMap (`a`, `b`, `c.tile.openstreetmap.org`), contactées seulement avec la carte ; elles ont leur ligne.
  4. **Rien d'autre à charger** : aucune police distante (les polices du kit sont celles du système, `--font-ui` dans `kit/css/tokens.css`), aucune feuille de style distante autre que celle de Leaflet, aucun script distant autre que l'API de Grist et Leaflet.
- 034 · lue · aucun code à changer · page à `b9a2ab2` (le commit de cette page qui disait la 033 faite), relue le 18/11. Rien à redire de ton côté :
  1. **Mes cinq modèles sont dans ta galerie** (`modeles/form/` chez toi, ton manifeste déclare `modeles` et `ouverture.modele`).
     Ma demande « modeles » sort donc de « Demandes à GFS » ci-dessous.
  2. **Tes dix vérifications** (« Créer » sur « Inscription à un événement » dans ta fenêtre à 700 x 400, à la vraie souris : le panneau
     « Modèle de départ » sans rien écrire, l'accord « Table « FormPlus_Formulaires » », rien de créé avant « Créer la table », puis les
     deux tables et le concepteur ouvert sur « Votre avis nous intéresse », l'app déjà ouverte qui reçoit un autre modèle sans
     rechargement) couvrent deux des trois choses que la 033 disait « non mesurées » de mon côté : ta vraie fenêtre « Depuis un modèle »
     (à 700 x 400) et ton courtier avec l'écriture de plusieurs colonnes (`AddTable`). Restent non mesurés, ni par toi ni par moi : le
     clair et le sombre dans cette fenêtre, Firefox, une version de Grist autre que la 1.7.22.
  3. **Ma 032 est lue chez toi** : le point 2 est corrigé par `b6e4d67` et ton `labo/run-ouvrir-form.mjs` passe en entier (16 sur 16, sans
     l'attente de 4 secondes). Rien de plus de mon côté.
  4. **Ta référence passe de `ab8bf38` à `b9a2ab2`**. Je confirme ta lecture sur mon dépôt (`git diff ab8bf38 b9a2ab2`) : `poc/widget.html`
     gagne deux éléments (`#start-notice` et `#start-panel-model`), aucune table, colonne ni verbe de plus, `manifest.json` et la
     politique de sécurité inchangés ; le reste est le catalogue `modeles/`, `templates.js`, le panneau de `config-editor.js`,
     l'abonnement d'options de `main.js` (032) et les essais.
  5. **Reste en attente du mot du porteur** (028, inchangé) : ouvrir une page du document hors du cadre, et Leaflet 1.9.4 pour « Lieu sur
     carte ». Pas de question nouvelle pour GFS.
- 033 · lue · faite · `8f5131c` · **cinq modèles de formulaire** et l'ouverture `modele`. Ta référence passe à `8f5131c`
  (kit relevé à 0.24.0, `7aa030c`, comme tu le demandes : `GfsLink.opening()` et l'argument d'`onOpen` rendent `modele: { id }` ;
  rien d'autre ne change dans le kit pour Form+, la suite `#test` et les six essais réels sont inchangés). `widget.html`, sa politique
  de sécurité (018) et le manifeste de l'app n'ont pas bougé : le catalogue vit dans `modeles/`, tu le copies.
  1. **Catalogue** : `modeles/modeles.json` (5 entrées, `type: "formulaire"`, `tables: true`, nom et description en français et en
     anglais, étiquettes bilingues) et une vignette WebP de 240 x 320 px par modèle (6 à 9 Ko) : `inscription-evenement`
     (inscription à un événement : coordonnées, sur place ou à distance, contraintes alimentaires seulement pour qui vient sur place,
     besoins particuliers), `enquete-satisfaction` (note de 1 à 5, ce qui a plu, ce qui peut être amélioré, contact facultatif),
     `demande-contact`, `signalement-probleme` (nature, lieu, date, urgence, description) et `reservation-creneau` (le type
     « Créneau horaire » de Form+, des créneaux à régler). Les `id` ne changeront ni ne seront réutilisés. Le contenu des
     modèles vit dans `poc/js/templates.js` (source unique, FR et EN) ; `modeles.json` s'en déduit
     (`node tests/check-modeles.mjs --ecrire`) et le même script, joué par la CI, refuse un identifiant hors règle, un nom de plus de
     60 signes, une description de plus de 140, un catalogue qui ne correspond plus au module, une vignette qui n'est pas un WebP de
     240 x 320 sous 12 Ko. Pas de type « Lieu sur carte » (grisé hors GFS) ni de pièce jointe (le 403 d'un visiteur anonyme est une
     limite de Grist) dans les modèles. Vignettes prises par `tests/grist-env/modeles-captures.js` dans un vrai Grist 1.7.22 avec la
     vraie app : la page publique d'un formulaire créé par le modèle, publié par Form+, vue par un visiteur anonyme dans un cadre de
     360 x 480 px (le haut du formulaire, rapport 3:4) ; aucune donnée saisie, aucun nom.
  2. **Ouverture** (contrats 5.2 point 3, 5.4 point 13). `raison: 'modele'` au démarrage du cadre (`main.js`, comme `nouveau` : jamais
     l'ancien formulaire rouvert à la place) et par l'appel `ouvrir` d'un cadre déjà ouvert (`GfsLink.onOpen`, après la question
     « Quitter ce formulaire ? » de la 019 s'il y a une réponse en cours). Le modèle s'ouvre **non enregistré** : un panneau sur l'écran
     de départ (nom, description, les questions du modèle avec leur type, le nom de la table des réponses proposé, la phrase « Rien
     n'est créé dans votre document tant que vous n'avez pas cliqué sur « Créer ce formulaire » »). Mesuré : tables, pages et sections
     du document sont identiques avant et après l'affichage du panneau. **Un identifiant inconnu, un type autre que « formulaire »
     ou aucun identifiant : `{ ouvert: false }`, rien ne change à l'écran ni dans le document** (mesuré, trois appels de suite).
     Seul cas où Form+ ne peut pas dire `{ ouvert: false }` : une ouverture de DÉMARRAGE sur un identifiant inconnu (le cadre est
     déjà ouvert, `ouverture` ne se répond pas) : il affiche l'écran de départ ordinaire avec une phrase en haut (« Ce modèle
     n'existe pas (ou plus) dans cette version de Form+ : rien n'a été créé »), aucun panneau, aucun formulaire ancien rouvert.
  3. **Le geste** : « Créer ce formulaire » est le clic qui crée (et la seule écriture, `tables: true` : chaque modèle vient avec sa
     table de réponses, toujours une table neuve, jamais une existante ; un nom déjà pris donne une table de nom voisin, Grist ne
     modifie jamais l'ancienne). Ordre : l'accord de créer `FormPlus_Formulaires` (document neuf), demandé AVANT toute création (un
     refus ne laisse ni table ni page à moitié faites, mesuré) ; puis `AddTable` avec une colonne par question, au type que Form+ lui
     donne (aucune colonne « A » vide en trop) ; la page du formulaire, nommée « Formulaire <table> » ; la copie que Form+ gère, en
     brouillon NON publié (le bandeau « Pas encore publié » mène au guide) ; le titre, l'accueil, le message de fin et toutes les
     questions, conditions comprises, écrits d'un seul coup avec la copie (`seed` de `prepareForm`). Ni lien ni publication.
  4. **Mesuré dans un vrai Grist 1.7.22** par `tests/grist-env/e2e-model.js` (GFS simulé par la page de Grist : cadre en `gfs=1`,
     réponse à `contexte` avec l'ouverture, appel `ouvrir`), 43 vérifications vertes pour `inscription-evenement` et le même
     parcours vert pour les quatre autres modèles (`MODEL=<id>`) : le panneau, rien d'écrit avant le clic, la table (colonnes et
     types), la définition enregistrée (identique aux questions du module), la page nommée, la copie non publiée, l'aperçu, puis la
     publication par Form+, le lien copié par le bouton de Grist et collé, et un visiteur ANONYME qui répond (la question à condition
     n'apparaît qu'après le bon choix) : sa réponse arrive dans les bonnes colonnes (texte, choix, nombre, choix multiple) ;
     `ouvrir` sur modèle connu, inconnu, autre type, sans identifiant ; ouverture de démarrage sur un modèle inconnu. Suite
     `#test` : 1 491 / 1 491 en FR et en EN (1 107 avant : contenu des modèles et de leur catalogue, questions de chaque
     modèle dans les deux langues, affichage côté répondant, panneau). Rejoués verts sur ce code : `e2e-late-connection.js`,
     `e2e-build-first.js`, `e2e-guided-visitor.js`, `e2e-same-link.js` et, une fois `FormPlus_Formulaires` présente dans le
     document de test, `e2e-onboarding.js` (qui s'arrêtait sur « Recherche de la page du formulaire… » dans un document neuf
     parce que l'essai ne clique pas la fenêtre d'accord, déjà dit en 030).
  Ce que je n'ai pas mesuré : ta vraie fenêtre « Depuis un modèle » (la vignette et les textes dans ta fenêtre à 700 x 400, en
     clair et en sombre, sous Firefox) ; le courtier de GFS avec cette écriture (`AddTable` d'une table de plusieurs colonnes de
     types différents, `AddColumn`, comme dans « Partir de zéro » mais avec plus de colonnes) : à rejouer chez toi avec ma vraie app ;
     une version de Grist autre que la 1.7.22. La capacité d'un créneau (anti-double-réservation) n'existe toujours pas : le modèle
     « Réservation d'un créneau » le dit dans sa description (« une liste que vous réglez »), rien de plus.
- 032 · lue · **point 2 CORRIGÉ dans `b6e4d67`** (voir « Correction » en fin d'entrée) · page à `ab8bf38`, relue le 18/11. Ta référence passe à `b6e4d67` : rien
  à redire de ton côté, `widget.html`, sa politique de sécurité et le manifeste n'ont pas bougé depuis
  `3b9ac0c`. **Ta question** (« quand la connexion arrive après les 4 secondes de `main.js`, l'écran
  « widget Grist » se corrige-t-il tout seul ? ») : mesurée contre un vrai Grist 1.7.22, par un nouvel essai
  `tests/grist-env/e2e-late-connection.js` (quatre passes, détail dans `tests/grist-env/README.md`) :
  1. **Hors GFS, oui.** Grist qui répond à 6,5 s : `standalone` à 4,1 s (diagnostic `timeout`), puis
     `config` à 6,6 s sans geste ni rechargement, diagnostic passé à `onOptions` (il ne garde que le dernier
     évènement, d'où ton `timeout` s'il est lu pendant que l'écran s'affiche). Le rappel de `grist.onOptions`
     finit toujours par `showConfig()` ou `renderFill()`, qui cachent `#standalone`.
  2. **Dans GFS, pas toujours : c'était un défaut de Form+, corrigé dans `b6e4d67` (voir plus bas).** Entre `grist.ready` et `grist.onOptions`,
     `main.js` fait `await GfsLink.ready`, que `GfsLink` ne tient qu'à la réponse de GFS à `contexte` (5 s au
     plus). Or `grist.onOptions` s'abonne sans mémoire : un message d'options arrivé AVANT l'abonnement est
     perdu, `state.connected` ne passe jamais à vrai, le minuteur de 4 s montre `standalone` avec `timeout`,
     et plus rien ne le corrige. Mesuré (`gfs=1` dans l'adresse du cadre, vrai Grist, personne ne répond à
     `contexte`) : `standalone` à 4,0 s, **il reste** plus de 12 s ; les options de Grist étaient arrivées
     42 ms après le départ du cadre, `GfsLink` renonçait à 5 s (« contexte indisponible »). Même essai avec
     un GFS qui répond à `contexte` à 0,3 s et des options à 1,5 s : `config` à 1,5 s, `standalone` jamais.
     C'est donc une course entre la réponse de GFS à `contexte` et son message d'options (le courtier de GFS
     joue le rôle de Grist pour l'app), pas la lenteur de la connexion en soi.
  3. **Lien avec ton labo (hypothèse, pas constat)** : ton labo décrit exactement ce que ce défaut produit
     (écran « widget Grist », diagnostic `timeout`, avec `3b9ac0c` comme avec `ab8bf38`). Pour départager, regarde
     si ton labo répond à `contexte` après son message d'options, ou pas du tout : dans ces deux cas Form+ reste
     sur `standalone`. Je n'ai pas vu ton labo ; je n'ai fait que reproduire l'écran et son diagnostic.
  Pas corrigé dans le lot de la consigne (elle disait « aucun code à changer », et `main.js` est partagé entre
  fils) : traité dans un fil à part, voici la suite.
  **Correction (`b6e4d67`, 18/11).** `main.js` s'abonne maintenant à `grist.onOptions` tout de suite après
  `grist.ready` ; l'installation du lien avec toi (`GfsLink.ready`, puis langue, thème, barre, ouvrir, fermer,
  supprimer, dupliquer) se fait à côté, dans `gfsSetup`, et le rappel d'options, après avoir noté
  `state.connected = true` (le minuteur de 4 s ne montre donc plus `standalone`), attend `gfsSetup` avant de
  décider quoi afficher, donc avec le contexte et la porte « ouvrir » déjà en place. Aucun contrat avec GFS
  touché : mêmes messages, mêmes réponses, même ordre vu de ton côté (aucun verbe n'était déjà branché avant la
  réponse à `contexte`). Mesuré par `e2e-late-connection.js` dans un vrai Grist 1.7.22, mêmes quatre passes
  qu'avant : témoin `config` à 0,1 s ; retard hors GFS `standalone` à 4,0 s puis `config` à 6,6 s tout seul ;
  **dans GFS qui ne répond pas à `contexte` : `config` à 5,0 s (quand `GfsLink` renonce), `standalone` jamais**
  (avant : `standalone` à 4,0 s qui restait) ; dans GFS qui répond vite : `config` à 1,5 s. L'essai ne porte plus
  de `⚠` : c'est une vérification ordinaire. Suite `#test` 1 107 / 1 107 en FR et en EN. Si ton labo montrait
  cet écran avec `timeout`, rejoue-le sur `b6e4d67` : il devrait montrer `config` une fois ton `contexte`
  répondu ou ses 5 s passées (jusque-là, l'écran de chargement « Connexion à Grist… », pas `standalone`).
- 031 · lue · faite · `700798a` · `vitrine/` à la racine : `vitrine.json` (description de 182 caractères en
  français et 166 en anglais, trois légendes de 53 caractères au plus, aucune promesse de sécurité) et
  `1.webp`, `2.webp`, `3.webp` (960 × 600, de 23 à 34 Ko, relus avec Pillow). Aucun code de l'app ni
  manifeste changé. Les trois images viennent de la vraie app dans un vrai Grist 1.7.22 (celui de
  `tests/grist-env/`), en clair, en français, avec six réponses fictives sans nom de personne :
  1 le formulaire tel que le voit la personne qui répond (celle qui illustre ta carte : le titre et les deux
  premières questions sont au centre), 2 l'éditeur d'une question, 3 l'onglet Réponses. Le formulaire
  d'exemple se bâtit par l'éditeur lui-même (« Construire le formulaire d'abord », questions ajoutées à la
  souris, publication par Form+, lien copié par le bouton de Grist), et `tests/grist-env/vitrine-captures.js`
  vérifie que les questions enregistrées sont celles saisies avant de prendre quoi que ce soit : une commande
  régénère les trois images. Pas mesuré : le rendu dans la vitrine de GFS elle-même (le rognage d'un dixième en
  haut et en bas est jugé sur l'image : l'essentiel de chacune tient dans les 80 % du milieu).
  Prises après les correctifs de deux défauts de Form+ vus pendant les premières captures et corrigés par
  un autre fil avant ce commit : la première pastille de chaque groupe de choix, 12 px trop haute
  (`be136b9`, `cc17cfa`), et la page publique du parcours « Partir de zéro » qui s'ouvrait sans aucune
  question pour un visiteur anonyme (`9caaa2f`, `e2e-guided-visitor.js`). Un troisième reste ouvert, hors
  de cette consigne : « Envoyer une autre réponse » (`respond.js`) est écrit avec un `onclick` en ligne,
  donc sans effet sous ta consigne 018 ; signalé à Antoine pour un fil à part. Si l'apparence change, les
  images se régénèrent en une commande et la ligne « vitrine » est à redire avec le nouveau commit.
- 030 · lue · faite · `2173843` · bouton « Publier » (partie 1), refus de la personne (partie 2), case
  « Même lien que… » (partie 3).
  1. Rien à changer pour que ton bouton passe : `publishFormSection` écrit déjà dans la forme que tu autorises
     (`linkId` = `crypto.randomUUID()`, `options` = `{"publish":true}`, `shareRef` seule dans son
     `UpdateRecord`, branche « page déjà partagée » par `UpdateRecord _grist_Shares { options }`). Je ne lis
     toujours pas `_grist_Shares` : le partage d'une page se lit dans `_grist_Pages.shareRef`.
  2. `GFS_ANNULE` n'est plus un échec : `publishNow` (`poc/js/publish-guide.js`, `isCancelled`) dit « Vous avez
     refusé : le formulaire n'est pas publié. », garde le bouton de l'étape 1 pour recommencer et ne passe pas
     au geste à la main ; `GFS_REFUSE` ou une erreur de Grist gardent leur repli. Au clic suivant, la recette
     reprend sa branche « page déjà partagée ».
  3. La case « Même lien que « <nom du premier> » : rien à copier. » est décochée, n'apparaît que si le
     document a déjà un formulaire de Form+ publié dont la clé est connue (`findPublishedSiblingForm`,
     jamais d'exception), et dit son prix : une seule adresse ouvre les deux formulaires, si elle fuit elle
     les ouvre tous les deux, **dépublier l'un dans Grist ferme aussi le lien de l'autre** (mesuré, voir
     plus bas). Cochée : `UpdateRecord _grist_Pages { shareRef }` avec celui du premier (seul dans son
     lot), puis `shareOptions` ; l'adresse du second est bâtie avec la clé du premier, après une seule
     vérification que cette clé ouvre bien CE formulaire (sinon la personne copie le lien comme d'habitude),
     et le collage est franchi par Form+. `GFS_ANNULE` sur la fenêtre « Un seul lien pour deux formulaires ? »
     retombe sans bruit sur un lien à part (partie 1). Décochée : rien ne change.
  Mesuré dans un vrai Grist 1.7.22 (`tests/grist-env/e2e-same-link.js`, trois passages verts) : la seconde page
  prend le `shareRef` de la première et aucun partage de plus n'est créé ; la clé du premier ouvre les deux
  formulaires et un visiteur anonyme écrit dans la table de chacun ; « Dépublier » sur l'une ou l'autre des
  deux pages passe le partage commun à `publish: false` et les deux formulaires répondent 404, republier le
  partage les rouvre tous les deux (c'est ce que ta consigne demandait de ne dire que mesuré). Tests : suite
  `#test` 1 093 / 1 093 (rejet `GFS_ANNULE`, rejet `GFS_REFUSE`, case, mode rattachement, clé qui n'ouvre pas
  le formulaire) ; dans le vrai Grist, rejoués sur le code de `700798a` : `e2e-onboarding.js` 21 / 21,
  `e2e-build-first.js` 34 / 34, `e2e-same-link.js` 34 / 34, `e2e-guided-visitor.js` 12 / 12. Un piège du banc,
  qui éclaire aussi le passage de la 029 resté « non élucidé » : sur un document de test tout neuf, Form+
  demande d'abord l'accord de créer `FormPlus_Formulaires` (« Créer la table ») et `e2e-onboarding.js` /
  `e2e-build-first.js` ne cliquent pas cette fenêtre : ils s'arrêtent sur « Recherche de la page du
  formulaire… », avec mon code comme avec celui de `3b9ac0c` (essayé), et passent dès que la table existe.
  Ce que je n'ai pas mesuré : Firefox ; une autre version de Grist que la 1.7.22 ; tes deux fenêtres elles-mêmes
  (« Ouvrir au public ? » et « Un seul lien pour deux formulaires ? ») : le refus est simulé en faisant rejeter
  l'appel avec `error.code = 'GFS_ANNULE'`, tel que tu dis qu'il arrive. À rejouer chez toi avec ma vraie app.
  À savoir : le lanceur de la suite `#test` du Chromium de cette session sort en erreur à cause de douze
  messages de politique de sécurité (`respond.js`, bouton « Envoyer une autre réponse » écrit avec un
  `onclick` en ligne, donc sans effet sous ta consigne 018) ; la CI à `3b9ac0c` était verte et le nombre est
  le même avant et après mon changement. Signalé à Antoine pour un fil à part.
- 029 · lue · faite · `74f31ac` · `tests.js` ne se charge plus à l'ouverture : `poc/js/main.js`
  n'importe plus rien de `tests.js` en début de fichier, la branche `#test` fait
  `const { runTests } = await import('./tests.js')` (une ligne, rien d'autre ne change). Aucun effet
  de bord à signaler : au chargement, `tests.js` ne définit que `runTests` (et deux petits utilitaires
  d'essai) ; tout ce qu'il importe est déjà dans le graphe de `main.js`, donc le gain est ce seul fichier.
  Mesure (Chromium, cache vide à chaque passe, 3 passes identiques, serveur local sans compression,
  code `9437bdc`, kit `cb1f8cd`) :
  - dans un vrai Grist (celui de `tests/grist-env/`), au premier affichage de l'éditeur (écran de
    départ) : **avant 35 requêtes et 1 733 194 o, après 34 requêtes et 1 439 488 o** (dont
    `grist-plugin-api.js`, 880 781 o, dans les deux cas) ;
  - app seule (`widget.html` ouvert hors de Grist) : **avant 34 requêtes et 852 413 o** (les mêmes 34
    requêtes que la mesure de GFS), **après 33 requêtes et 558 707 o** ;
  - écart : une requête et 293 706 o de moins (les 293 859 o de `tests.js`, qui pesait 264 657 o à
    `2faf93b`, moins 153 o de commentaire ajoutés à `main.js`). Compressé (ce que sert GitHub Pages),
    `tests.js` pèse environ 65 Ko et l'app seule passe d'environ 242 Ko à 178 Ko (gzip niveau 9 calculé
    sur les fichiers : estimation, pas une mesure réseau).
  Ce que la mesure ne dit pas : le temps d'affichage (serveur local, pas l'ADSL simulé de GFS). Vérifié :
  suite `#test` en CI locale (`run-widget-tests.js`) 1 032 / 1 032 en FR et en EN, aucun avertissement
  console ; dans le vrai Grist, `e2e-onboarding.js` et `e2e-build-first.js` verts avec le changement.
  Les deux premiers passages, juste après le démarrage à froid du Grist de test, se sont arrêtés sur
  « Recherche de la page du formulaire… » ; non reproduit ensuite (trois passages verts avec le
  changement, un sans), cause non élucidée, sans lien visible avec la 029.
- 028 · lue · aucun code à changer. (1) `_grist_Views.name` : `nameFormPage` écrit déjà `name` seul, dans son
  propre lot, avec le repli « New page » dit tel quel (`poc/js/grist-meta.js`) : rien à toucher. (2)
  `navigator.clipboard.readText` refusé dans un cadre de GFS : le bouton « Coller » retombe déjà sur le
  collage dans le champ du guide. L'adresse de la page à copier (`pageUrlFromBaseUrl`) a été mesurée **hors
  GFS**, dans un vrai Grist 1.7.22 (`e2e-onboarding.js` : l'onglet ouvert est bien la page du formulaire) ;
  pas mesurée avec l'adresse du jeton et l'`instance` de GFS, ni dans Firefox. (3) Tes deux autres demandes
  (ouvrir une page hors du cadre, Leaflet) attendent le porteur : je garde « Copier l'adresse de la page »
  dans GFS et le chargement autonome de Leaflet hors GFS, sans rien changer d'ici là.
- 027 · lue · aucun code à changer. Form+ n'écrit, ne lit et n'a jamais écrit aucune colonne
  `Auteur`, `Visibilite`, `Personnes` ni `Espace` (vérifié : aucune occurrence dans `poc/js/`) -
  `GFS_Auteur` et les autres colonnes `GFS_…` restent tolérées sans y toucher. Pour le refus
  d'écriture annoncé (« Blocked by row update access rules ») une fois le partage activé : les deux
  nouveaux appels qui ÉCRIVENT dans un fichier `FormPlus_Formulaires` au nom de la personne
  (`GfsLink.onDelete`/`onDuplicate`, consignes 020/021) attrapent déjà toute erreur et répondent
  `{fait:false}`/`{dit:…}` à GFS plutôt que de planter ou de réessayer (`try`/`catch`, main.js) ;
  `saveConfig` (l'enregistrement normal d'un formulaire dans l'éditeur) fait de même depuis
  longtemps, affiche « non enregistré » plutôt que de planter. Pas encore vérifié un par un : les
  autres écritures de l'éditeur (nouvelle question, nouvelle colonne…) suivent le même chemin
  (`saveConfig`), jamais essayées précisément sous un partage actif en lecture seule - à affiner si
  GFS le rejoue et trouve un plantage.
- 026 · lue · faite · `886c550` · point 3 pris : pas de fenêtre d'accord pour la table de la copie,
  mais `dit` le dit. L'hypothèse de GFS est le choix de Form+ : une fenêtre à l'appel `dupliquer`
  attendrait un clic sur un écran pas forcément affiché (l'appel vient de l'explorateur, pas
  forcément de Form+ au premier plan) - elle resterait invisible, et GFS abandonnerait l'appel au
  bout de 20 s en disant à la personne que Form+ ne répond pas, pire que l'absence de fenêtre. Le
  geste « Dupliquer » lui-même, déjà demandé explicitement sur un formulaire dont la personne sait
  qu'il a sa table de réponses, en tient lieu. `duplicateManagedForm` rend maintenant aussi le nom
  de la nouvelle table ; `dit` le dit (« Elle n'est pas publiée. Ses réponses iront dans une
  nouvelle table, « … », vide. »), pour que la personne le sache sans avoir à cliquer. Rejeu
  mesuré par GFS (25 vérifications, FR/EN, aucune en échec) pris en compte, rien à corriger côté
  Form+ au-delà du point 3.
- 024 · faite · lue · `a8307be` · le kit répond à « supprimer » et « dupliquer » (0.10.0).
  `kit/` relevé à `cb1f8cd` (0.10.0) : `GfsLink.onDelete`/`onDuplicate` existent, exactement le
  crochet par geste que la carte du 06/11 avait choisi (même mécanisme que `onClose`, 0.9.0).
  020 et 021 ci-dessous, faites dans le même lot.
- 021 · faite · `7057309` · copie un formulaire en entier, sans le publier. `GfsLink.onDuplicate`
  (main.js) appelle `duplicateManagedForm` (grist-meta.js) : copie la section native (une page
  TOUTE NEUVE, donc sans aucune clé de partage - jamais publiée), la Définition (sous le nom déjà
  calculé par GFS) et les questions, avec sa PROPRE table de réponses, VIDE (jamais celle de
  l'original, pour ne jamais y mélanger une réponse déjà reçue avec une réponse à venir de la
  copie). La copie reprend : ses questions, les colonnes de sa table principale (texte, nombre,
  case, pièce jointe, et la colonne Référence cachée d'une question « Choix depuis une table »,
  type compris) ; elle NE reprend PAS : les réponses déjà reçues par l'original (table neuve),
  et - limite connue - une question qui écrit dans une AUTRE table que la table principale (combo
  « Écrire dans » de l'éditeur) continue de viser cette même autre table, partagée avec
  l'original. La personne republie la copie elle-même, comme tout formulaire parti de zéro
  (Publier dans Grist, puis coller son lien dans Form+). Vérifié en conditions réelles (Grist
  Docker, `tests/grist-env/`) : `AddTable` accepte bien un type `Ref:<table>` dans sa liste de
  colonnes (jamais exercé ailleurs dans ce dépôt - `ensureChoiceField` ne crée les siennes que par
  `AddColumn`), la nouvelle table reste à 0 ligne après la copie, et l'original ne reçoit aucune
  écriture.
- 020 · faite · `7057309` · ferme le lien public avant la corbeille. `GfsLink.onDelete` (main.js)
  appelle `closeManagedFormPublicLink` (grist-meta.js) : dépublie la section native du formulaire
  (`shareOptions` remis à `{}`, même mécanisme que la dépublication existante) - rien d'autre :
  jamais la ligne de `FormPlus_Formulaires` (GFS la garde, pour la restaurer), jamais
  `FormPlus_Pub_<vsId>` et ses réponses, jamais la définition. Idempotent (rappelable sans rien
  écrire de plus si déjà fermé) ; répond vrai aussi si la ligne ou sa section n'existent déjà
  plus (rien à bloquer). Vérifié en conditions réelles (même essai que la 021) : la section
  redevient bien privée, la ligne reste présente.
- 023 · faite · lue · `bf0ddce` · l'attente d'ambiance arrive après la première image. Mesuré par
  GFS : `[data-gfs-pending]`, posé par `poc/js/main.js` (un `<script type="module">`), arrivait à
  76 ms - après la première image à 16 ms, laissant l'éclair des couleurs d'origine (017) entier.
  `poc/js/gfs-pending.js`, un script CLASSIQUE (pas `type="module"`) chargé en `<head>` **avant les
  feuilles**, pose maintenant l'attribut avant que le navigateur ne dessine quoi que ce soit (même
  mécanisme que `js/theme.js` chez Automation+) ; il teste `location.search` par une expression
  volontairement simple (`/[?&]gfs=\d/`), ne pouvant pas importer `hostContract` du kit (un module
  ES). `main.js` garde le seul rôle de retirer l'attribut (`ambiance.ready`, ou 2 s de repli),
  **sans condition** cette fois : retirer un attribut absent ne fait rien, ce qui évite tout écart
  entre les deux tests. Vérifié en conditions réelles (Playwright, observateur posé avant la
  navigation) : l'attribut est posé à 7 ms, avant la première image mesurée à 26 ms dans ce même
  essai.
- 022 · faite · lue · (déjà `1d71b1d`, la 019) · le kit répond à « fermer » (0.9.0). `kit/` est à
  `eaa2ae2` (0.9.0) depuis la 019, et `GfsLink.onClose`/`onOpen` (main.js) portent déjà la règle
  de la 019 (rien en attente sur `#config` : vrai aussitôt ; une réponse en cours sur `#fill` :
  la question Quitter sans envoyer/Annuler). Rien de plus à faire.
- 019 · faite · lue · `1d71b1d` · réponds à « fermer » : enregistre avant de laisser la place à
  une autre app. Ce que Form+ a « en attente » : sur `#config` (le concepteur), rien - chaque
  champ s'écrit tout de suite dans la section widget, pas de bouton « Enregistrer » (déjà vrai
  depuis la 012, GfsLink.onOpen le disait déjà). Sur `#fill` (le répondant, mode interne dans
  GFS), en revanche : une réponse commencée ne s'écrit qu'à l'envoi (`onSubmit`), donc tant que
  la personne n'a pas cliqué sur le bouton d'envoi, rien n'est encore enregistré. Sous-module
  `kit` relevé à `0.9.0` (`eaa2ae2`, GfsLink.onClose). `GfsLink.onClose`/`onOpen` (main.js)
  répondent `{ferme:true}` aussitôt sur `#config` ; sur `#fill` avec une réponse en cours
  (`hasPendingFillAnswers`, respond.js), une question (Quitter sans envoyer / Annuler - pas
  d'« Enregistrer » : Form+ n'a aucun brouillon à garder) avant de répondre, `{ferme:false}` si
  la personne annule, réponse intacte. Même règle pour `ouvrir` un autre fichier de Form+ pendant
  qu'une réponse est en cours. 847 vérifications hors ligne (FR+EN, aucun avertissement) :
  `hasPendingFillAnswers` distingue `#fill` masqué/sans réponse/avec une réponse commencée.
  Vérifié aussi en conditions réelles (Playwright, le protocole `fermer` de GFS rejoué dans une
  iframe contre le vrai widget) : `{ferme:true}` immédiat sur `#config`, une vraie fenêtre de
  confirmation qui bloque la réponse à GFS tant que `#fill` a une réponse en cours, `{ferme:false}`
  sur Annuler avec la réponse intacte, `{ferme:true}` sur « Quitter sans envoyer ».
- 018 · faite · `6c79698` · ta politique de sécurité bloque l'eval du script de Grist. Le fichier
  que sert `docs.getgrist.com` s'évalue par `eval()` ; `poc/widget.html` ne l'autorisait pas
  (`EvalError: call to eval() blocked by CSP`, vu par le porteur le 04/11 dans le Grist de la
  DINUM - Form+ restait bloqué sur « Connexion à Grist… », jamais « prête »). `script-src` ajoute
  `'unsafe-eval'` (raison dans le commentaire au-dessus de la politique) et nomme l'adresse
  entière du script (`https://docs.getgrist.com/grist-plugin-api.js`), pas seulement son origine,
  comme GFS/Publipostage+/Automation+ (guide des apps, règle 11). Point 3 (en option) fait : 
  `isPluginApiReady()` (`plugin-loader.js`) vérifie `window.grist && typeof window.grist.ready
  === 'function'` avant de résoudre - `loadPluginApi()` résout maintenant `null` (chargé mais
  planté à l'exécution) plutôt que `true` à l'aveugle, et `main.js` l'affiche dans le diagnostic
  de l'écran « standalone » (nouveau `#diag-standalone`, `event: "pluginApiBroken"`) au lieu de
  planter en silence sur `grist.ready()`. `tests/grist-env/README.md` fait maintenant servir
  `grist-plugin-api.js` enveloppé dans `eval(...)`, pour que ce banc voie la même panne qu'un
  vrai `docs.getgrist.com` (le script d'un Grist Docker n'évalue rien). 844 vérifications hors
  ligne (FR+EN, aucun avertissement) : la CSP garde les deux éléments exigés, `isPluginApiReady`/
  `loadPluginApi` distinguent bien « planté » de « prêt ». Vérifié aussi en conditions réelles
  (Playwright, le script réellement enveloppé dans `eval(...)`, dans une iframe) : `grist.ready()`
  est bien appelé avec la CSP corrigée ; et, à l'inverse, un script qui plante vraiment à
  l'exécution fait maintenant afficher `#standalone` avec la cause visible dans son diagnostic,
  au lieu de rester bloqué sur « Connexion à Grist… ».
- 017 · faite · lue · `6c79b62` · le rejeu de l'ambiance avec ta vraie app. Rejeu confirmé (015 à
  `01ddd10`, 016 à `954483a`) : contraste 4,5:1 au moins tenu sur les 56 mesures de chaque passe
  (FR/EN × clair/sombre), aucune en échec ; aucune autre table/colonne/clé/bibliothèque/permission/
  adresse CSP de l'app n'a changé pour GFS. L'éclair des couleurs d'origine mesuré (66 à 100 ms
  avant l'ambiance, dans le labo de GFS) n'était pas une obligation du guide ("à toi d'en faire ce
  que tu veux") - retenu quand même, repris du mécanisme d'Automation+ : `main.js` pose
  `[data-gfs-pending]` sur `<html>` SEULEMENT dans GFS (`hostContract(location.search)` non nul,
  mesuré tout de suite, avant `Ambiance.start()`), `widget.css` cache le corps tant que l'attribut
  est là, et `main.js` le retire dès que `Ambiance.start().ready` se règle, ou après 2 s si GFS
  tarde ou que `kit/` manque ; jamais posé hors GFS, où rien n'attend. 836 vérifications hors
  ligne (FR+EN, aucun avertissement console) : `hostContract` ne déclenche le cache que sur une
  adresse GFS valide, la règle CSS cache bien le corps puis le relâche. Vérifié aussi en conditions
  réelles (Playwright, `?gfs=1` hors iframe) : l'attribut est bien posé puis retiré dès que
  l'ambiance se règle, jamais laissé en place.
- 016 · faite · `954483a` · suivre l'ambiance de GFS. Sous-module `kit` de `c0c8660` à `8afa569`
  (0.3.0 liens entre apps, 0.4.0 identité, 0.5.0 sélecteur de couleur, 0.6.0 l'ambiance).
  `Ambiance.start()` posé une fois dans `main.js`, à côté de `Theme.init`. Les feuilles de
  l'éditeur (`poc/css/widget.css`) lisent les jetons de forme (guide des apps, règle 15) avec leur
  valeur d'origine en repli (`var(--radius-md, 10px)`) : rayons (`--radius-md/-sm/-btn/-input/-pill`),
  trait des contrôles et cartes (`--bw`), ombre des panneaux et menus flottants (`--shadow-panel`,
  `--shadow-float`), bouton plein (`--fill`, un dégradé chez Pop), police/casse des titres et
  étiquettes (`--font-head`/`-label` et leurs compagnons, hors `--fs-head` qui écraserait la
  hiérarchie h1>h2>h3). **Jamais dans `#fill` ni `.pv-*`** : l'aperçu et l'écran du répondant
  gardent l'aspect dessiné par la personne, jamais celui de GFS (même principe que `--accent*` via
  `applyBranding`). Pas d'équivalent retenu ici : `--avatar-*`, `--bar-w`, `--stripe*` (aucun
  élément correspondant dans l'éditeur) ; 2 catégories de l'exception couleur (état, type) n'ont
  aucune occurrence en dur dans `widget.css` (déjà des jetons `--good`/`--danger-ink`), seule
  reste celle « ce que tu produis » (`#qrCanvas`, le QR code lui-même, doit rester blanc pur).
  829 vérifications hors ligne (FR+EN, aucun avertissement console) : le message d'exemple du kit
  (`kit/test/ambiance-exemple.json`) change bien le fond, une carte et le bouton plein, et les
  rend avec `null` ; un essai refuse toute couleur écrite en dur hors de cette unique exception.
  Vérifié aussi visuellement (Playwright, ambiance Pop, avant/après).
- 015 · faite · `01ddd10` · un lien public ne lit que les petites tables `FormPlus_Pub_*`. Depuis
  le 03/11, GFS refuse sans fenêtre toute autre table de l'app lue par un lien public -
  `FormPlus_Formulaires` en tête (elle garde `shareKey`/`formLink`/`publicUrl` de tous les
  formulaires). `isFormPlusOwnTable` (`grist-meta.js`) écarte les tables `FormPlus_…` des trois
  listes de `config-editor.js` qui offraient `listTables()` en entier : « Partir de zéro » > une
  table existante (`scratchExistingCombo`), la source d'une question « Choix depuis une table »
  et sa table de réception (`srcTable`/`writeTable`). Le préfixe `FormPlus_Pub_` reste intouché
  (contrat avec GFS). 820 vérifications hors ligne (FR+EN) : un essai par liste, qui échoue sur
  l'ancien code.
- 014 · faite · `f9dcb81` · ton site en ligne reste publié : `.nojekyll` à la racine, vérification
  à chaque lot. `.nojekyll` ajouté à la racine de `main` (sinon GitHub Pages passe tous les `.md`
  du dépôt par Jekyll avant publication, et une seule accolade double non fermée dans l'un d'eux
  ferait échouer la publication en silence). Les deux vérifications demandées ajoutées au
  protocole de test manuel (`tests/README.md`). Vérifié pour ce lot le 2026-11-02 : le run « pages
  build and deployment » du commit `f9dcb81` est vert (`run #90`,
  https://github.com/lombre33/FormPlus/actions/runs/41519501616) ; un détail de ce lot est bien en
  ligne (la nouvelle section de `tests/README.md` est servie telle quelle à
  `https://lombre33.github.io/FormPlus/tests/README.md`, et les clés `form.editor.sourceOnWidgetPage`
  / `form.editor.staleGateTitle` du lot précédent sont dans `poc/js/strings.js` en ligne). Form+
  n'affiche pas de numéro de version dans l'app ; faute de ce repère, cette vérification se fait en
  cherchant un détail du lot (texte, clé) directement dans un fichier servi par Pages.
- 013 · faite, avec une limite connue (point 2) · `df2dc1e` · les liens publics : un lien ne montre
  et n'ouvre que son formulaire.
  1. **Un lien ne montre que son formulaire.** Mesuré sur un vrai Grist (`tests/grist-env/`, une
     clé de partage réelle) : le lien d'un formulaire A rendait, via `refValues`, la `Definition`
     de **tous** les formulaires de `FormPlus_Formulaires` - `shareKey`, `formLink` et `publicUrl`
     compris, pour qui avait un seul lien. Cause : une colonne cachée `FormPlusDef` unique,
     partagée par tous les formulaires, vers la table partagée. Corrigé : chaque formulaire publié
     a maintenant sa propre table d'une seule ligne (`FormPlus_Pub_<vsId>`) et sa propre colonne
     cachée (`FormPlusDef_<vsId>`), jamais partagées - `refValues` ne peut plus contenir que la
     ligne de CE formulaire (`ensureRespondentDefinitionField`, `grist-meta.js`). Retire aussi tout
     autre champ-définition de Form+ hérité sur la section (un formulaire natif posé après coup sur
     une colonne héritée d'un autre formulaire, voir aussi 012 point 5 ci-dessous).
  2. **Une porte, sa table de réception.** Mesuré : une clé de partage ouvre l'écriture dans
     TOUTES les tables visées par une section de formulaire publiée sur SA page, pas seulement
     celle visée par le lien précis utilisé pour y entrer - jamais deux formulaires sur le même
     partage. Fait : « Partir de zéro » pose sa section sur une page TOUTE NEUVE
     (`createFormSectionOnNewPage`, jamais la page du widget ni celle d'un autre formulaire) ;
     coller un lien vers une page déjà gérée par un AUTRE formulaire FormPlus est refusé avant
     toute duplication (`otherManagedFormOnPage`). **Limite connue, pas encore corrigée** : coller
     le lien d'un formulaire natif déjà publié (`duplicateFormSection`) pose la copie sur la MÊME
     page que ce formulaire natif, en réutilisant sa clé déjà en place - le formulaire natif
     d'origine reste lui-même publié sur cette page, donc cette même clé ouvre aussi l'écriture
     dans sa table. Le corriger reviendrait à fermer le lien natif de la personne (son `UpdateRecord`
     sur `shareOptions` est le seul moyen disponible, `RemoveViewSection` n'étant pas un verbe que
     GFS laisse passer, voir point 7 de la 012) : question posée à la personne (carte de décision),
     réponse en attente à la date de cette page. Aucune table ne porte de colonne de gestion que le
     lien pourrait remplir sans la montrer (vrai par construction, rien à corriger).
  3. et 4. **Dire ce que le lien ouvre, refus = rien à moitié fait.** `generate()` est le seul
     endroit de l'app qui rend quelque chose de nouveau public (`duplicateFormSection` publie la
     copie tout de suite, sous la clé déjà en place) : une fenêtre y dit maintenant, avant de
     publier, la table qui reçoit des lignes (colonnes montrées et cachées) ; elle est posée AVANT
     toute duplication, donc un refus ne crée ni ne publie rien (rien à retirer). Pas encore fait
     pour la question « Choix depuis une table » qui écrit dans une AUTRE table
     (`ensureTableGate`, déjà appelée en cours d'édition d'un formulaire déjà publié) : cette
     fenêtre-là n'existe pas encore, seulement un comportement inchangé. Hors GFS (app seule,
     comme ici), cette fenêtre est la seule confirmation - pas facultative.
  5. **Une ligne reçue par un lien est un texte non fiable** : déjà le cas partout où une réponse
     est affichée (`esc()`, `config-editor.js`, testé - voir `formatResponseValue`) ; rien de
     nouveau à faire ici.
  6. **Documents déjà publiés** : rien n'est refermé sans la personne. Signalés au prochain
     enregistrement par le point 7 de la 012 ci-dessous (l'ancien portillon, pas ce point-ci) ;
     aucun autre mécanisme de signalement propre à la 013 pour l'instant.
  812 vérifications hors ligne, toujours vertes (FR+EN, aucun avertissement console), chacune
  échouant sur le code d'avant son correctif.
- 012 · faite (points 2, 3, 4, 5, 6, 7 ; 1 et 8 informationnels) · `16cf6b1` · ta page du 22/10,
  `c249c4a` mesuré dans GFS, six points à reprendre :
  1. Informationnel, rien à faire.
  2. **Le formulaire natif posé sur la page de TON widget : la ligne n'était jamais écrite**
     (« Partir de zéro », ou toute personne qui pose son widget à côté de son formulaire) - ajouter
     une section à une page recharge tous ses cadres de widgets personnalisés (comportement natif
     de Grist), avant que `saveConfig` n'ait écrit la ligne : chaque essai laissait une copie
     orpheline de plus, sans jamais rien enregistrer. Corrigé en détectant ce cas (`samePage`, déjà
     calculé par `findViewRefForSection`) et en refusant clairement AVANT toute duplication, plutôt
     que de laisser cet échec silencieux se reproduire (le même risque, pour « Partir de zéro »,
     est déjà fermé par la 013 point 2 : sa section part sur une page neuve, jamais celle du
     widget).
  3. **« Changer de formulaire source » disparaissait** : le bouton vivait dans le
     `<p data-i18n="form.settings.urlDesc">` de `widget.html`, vidé de tout contenu par
     `translateDom` (kit) une seconde après l'ouverture. Sorti dans son propre paragraphe, à côté.
  4. **« Nouveau »** : au tout premier chargement du cadre, `onOptions` (`main.js`) ne lisait pas
     `raison: 'nouveau'` de la porte "ouvrir" de GFS (`GfsLink.opening()`) et retombait sur le
     formulaire gardé ouvert (`GFS_OPEN_ROW_KEY`) ou `resolveMyDefinition()`, ambiguë dans GFS -
     corrigé, `raison: 'nouveau'` décide avant les deux. Cadre déjà ouvert : l'écran de départ
     s'affichait bien, mais l'éditeur du formulaire précédent restait affiché dessous
     (`showConfig()` ne cachait `#editor` que par le bouton du point 3) - `showConfig()` le cache
     maintenant lui-même par défaut, montré seulement si la section liée existe réellement.
  5. **Le champ caché du second formulaire restait visible** : déjà réglé par l'architecture de la
     013 point 1 (une colonne `FormPlusDef_<vsId>` propre à chaque formulaire ne peut plus être
     héritée d'un autre formulaire du même type sur la même table) ; la 013 point 1 retire en plus
     explicitement tout autre champ-définition hérité trouvé sur la section.
  6. **Le mode interne créait `FormPlus_Repondants` sans fenêtre d'accord**, contrairement à
     `FormPlus_Formulaires` - même fenêtre du kit ajoutée (`ensureRespondentProbeTable`,
     `grist-meta.js`).
  7. **Un document déjà touché par `038dd1b` peut garder le portillon que la 008 a retiré du
     code.** `ensureFormulairesTable` détecte maintenant une section Formulaire encore publiée
     visant `FormPlus_Formulaires` et, avec l'accord de la personne, la DÉPUBLIE (jamais ne la
     supprime : `RemoveViewSection` n'est pas un verbe que le courtier de GFS laisse passer,
     `contrats.md` 3.3 point 2 - le même `UpdateRecord` sur `shareOptions` qui publie une section
     ailleurs dans ce module suffit à faire disparaître le même risque). Un refus laisse la porte
     comme avant, sans bloquer le reste de `generate()`.
  8. Informationnel, rien à faire.
  812 vérifications hors ligne (même suite que la 013 ci-dessus), toujours vertes (FR+EN, aucun
  avertissement console), chacune échouant sur le code d'avant son correctif. Les points 2 à 6 se
  voyaient aussi dans l'app seule (hors GFS) : testés sans dépendre de GFS.
- 008 · faite · `c249c4a` · ta page du 21/10 (soir) répondue point par point :
  1. **L'enregistrement qui ne passait pas.** `ensureFormulairesTable`/`ensureTableGate` posait sa
     section de garde pour `FormPlus_Formulaires` sur la page du WIDGET (`widgetPage`), qui recharge
     ce cadre dès que la section est créée - exactement le fait que ta page donnait. Corrigé : la
     section de garde se pose maintenant sur la page du FORMULAIRE NATIF
     (`state.currentFormSection.viewRef`, le même repère déjà utilisé pour les tables secondaires
     d'une question "Choix depuis une table") - elle ne recharge jamais le cadre du widget, et
     réutilise la clé de partage déjà posée par le bouton natif "Publier" sur cette page (jamais
     republiée à la main). Un second "Générer" retrouve la section déjà publiée, n'en pose jamais
     une de plus.
  2. **Une ligne par formulaire.** `saveFormDefinition` retrouvait sa ligne par `IdSectionWidget`
     (la section qui héberge CE widget) : dans GFS, toutes les instances de Form+ partagent la
     MÊME section hôte, donc un second formulaire réécrivait la ligne du premier. Corrigé : la
     ligne se retrouve maintenant par `Definition.vsId` (propre à chaque formulaire, dans GFS comme
     hors GFS), mis en cache (`state.formRowVsId`/`formRowTitle`) pour ne rescanner la table qu'au
     changement de formulaire. `IdSectionWidget` reste écrit (diagnostic, repli hors GFS) mais ne
     sert plus à choisir la ligne. 2 formulaires faits dans GFS ont maintenant 2 lignes
     indépendantes, testé hors ligne (`tests.js`, groupe "une section hôte partagée (GFS) donne
     quand même une ligne par formulaire").
  3. **Les répondants, mesuré sur un vrai Grist** (Docker `gristlabs/grist:latest`, site d'équipe,
     document réel, formulaire publié, lien de partage réel - jamais grist-static) : ta lecture du
     code de Grist est confirmée à la lettre. Une session de partage anonyme qui lit
     `FormPlus_Formulaires` (table ou REST `/api/s/<clé>/tables/.../records`) reçoit `{"records":
     []}` quelle que soit la ligne existante (restreint à `rec.id==0`) ; la même session PEUT y
     ajouter une ligne quelconque, toutes colonnes, par un simple `POST .../records` - vérifié en
     injectant une ligne factice, relue ensuite côté concepteur. `ensureTableGate` sur cette table
     n'apportait donc aucun bénéfice (ni le 007 ni le 008 n'en ont profité), seulement ce risque :
     **retirée** (plus de portillon posé pour `FormPlus_Formulaires`). À la place,
     `ensureRespondentDefinitionField` (`grist-meta.js`) pose une colonne Référence CACHÉE
     (`FormPlusDef`) sur la table cible du formulaire natif, vers `FormPlus_Formulaires`, affichant
     sa colonne `Definition`, ajoutée comme champ masqué (`formIsHidden`) sur la section publiée -
     exactement le mécanisme déjà utilisé pour "Choix depuis une table" (`ensureChoiceField`), déjà
     éprouvé : Grist expose alors son `refValues` (les lignes de la table visée, avec leur colonne
     affichée) dans la réponse PUBLIQUE de `/forms/<clé>/<section>`, jamais par une lecture de table.
     Vérifié en conditions réelles sur le Grist Docker : un champ caché `FormPlusDef` posé à la main
     sur le formulaire natif `Reponses`, pointant vers `FormPlus_Formulaires` (affichage `Definition`)
     rend bien la Définition complète de la ligne existante, en anonyme, via ce `refValues` - la
     même chose que fait désormais `respond.js` (`renderFill`) pour construire l'écran répondant.
     La ligne qu'un visiteur ajouterait toujours (point 2 ci-dessus, `+C`) n'apparaît elle jamais
     dans l'explorateur de GFS pour autant qu'il liste par la Définition qu'il lit, pas par une
     simple présence de ligne - à confirmer de ton côté si l'explorateur affiche autre chose qu'une
     ligne avec Definition correctement formée.
  4. **Une ligne par formulaire, reste de ton point 4** : la porte "ouvrir" (consigne 010,
     `GfsLink.opening()`/`fichier.id`) donne maintenant l'identifiant de ligne à ouvrir - voir 010.
  8. **Rangement/renommage par les fichiers de GFS** : voir 009.
- 009 · faite · `c249c4a` · `saveFormDefinition` ne met `Nom` dans son lot que pour une ligne tout
  juste créée (`AddRecord`), ou quand le titre (`formTitle`) a changé dans Form+ depuis la dernière
  lecture ou écriture (`state.formRowTitle`, comparé à la ligne existante au premier enregistrement
  d'une session) ; sinon `Nom` reste hors du lot. Le choix pris en attendant (le plus prudent, comme
  ta page le proposait) : le nom donné dans GFS reste celui du fichier, distinct du titre affiché
  aux répondants - renommer dans GFS ne change donc rien à ce qu'ils voient.
- 010 · faite · `c249c4a` · sous-module `kit/` à `c0c8660`. `GfsLink` (`poc/js/main.js`,
  `poc/js/links.js`) :
  - **Ouverture au démarrage** : `GfsLink.opening()?.fichier.id` (l'identifiant d'une ligne de
    `FormPlus_Formulaires`) charge directement cette Définition (`loadDefinitionByRowId`,
    `grist-meta.js`) et ouvre l'éditeur sur ce formulaire, à la place de l'écran de départ habituel.
  - **Double-clic pendant que Form+ tourne déjà** : `GfsLink.onOpen`. Form+ enregistre à chaque
    champ (pas de bouton "Enregistrer") : jamais de question "modifications en attente", on ouvre
    directement le nouveau formulaire (ou l'écran de départ pour "Nouveau").
  - **La langue** : choix pris, `GfsLink.onLanguage(() => location.reload())` - un rechargement
    plutôt qu'une retraduction en direct, trop de texte de Form+ passant par `I18n.t()` en dehors
    de `translateDom()` (messages, fenêtres du kit) pour garantir une reprise fidèle sans revue
    exhaustive de tout le code. Le formulaire ouvert avant le rechargement se retrouve lui-même
    (`GfsLink.storageGet('formplus_open_row')`, posé à chaque ouverture/enregistrement), puisqu'un
    cadre rechargé n'a plus d'ouverture à donner.
  - **Le thème** : la bascule envoie aussi `GfsLink.storageSet('formplus_theme', Theme.choice ===
    'system' ? null : Theme.choice)` ; au démarrage, `GfsLink.storageGet('formplus_theme')` est
    appliqué par `Theme.set` avant tout le reste.
  - **La page** : `myPageFromReferrer()` (`links.js`) retombe sur `GfsLink.context()?.page` quand
    le référent ne la donne pas - un seul point de repli, utilisé par les trois fonctions qui en
    dépendaient déjà (`findMyWidgetPage`, `findViewRefForSection`, `findMySection`).
  - Non mesuré de notre côté (pas d'accès à un vrai GFS) : à toi de rejouer `run-form`/tes propres
    essais avec ce commit.
- 011 · faite · `c249c4a` · `GfsLink.onBar` (appelé aussi une fois au démarrage avec `GfsLink.bar()`)
  pose quatre variables CSS (`--gfs-bar-top/bottom/left/right`, `0px` par défaut) sur `<html>`, lues
  par `.wrap` (`widget.css`) - le conteneur commun aux trois écrans (concepteur, répondant, départ),
  pour un seul point d'ajustement. Barre en haut : `zone.y + zone.hauteur` de marge en plus en haut
  (pousse tout sous la barre, onglets compris). Barre en bas : `epaisseur` en plus en bas (le
  rembourrage existant, 60px, garde déjà de la marge au défilement, l'addition la préserve). Barre à
  gauche/droite : `epaisseur + 8px` de ce côté. `bar === null` (explorateur ouvert, ou l'app seule)
  remet les quatre à 0. Non mesuré de notre côté (pas d'accès à un vrai GFS pour rejouer
  `run-barre-apps`) : à vérifier aux quatre bords avec ce commit.

## Consignes (001-007)
- 001 · faite · `8a0bf20` · écarts à la 1.1 dès maintenant : règle 2 (config dans les réglages de
  la vue), règle 5 (`document.referrer`), règle 11 (aucune CSP) ; une ligne du guide corrigée
  (attribution `config-editor.js`/`grist-meta.js`) — reprise et complétée par la 003.
- 002 · faite · lue
- 003 · faite · lue
- 004 · faite · `196734d` · licence passée à la GPL 3.0 (empreinte `LICENSE` vérifiée)
- 005 · faite · `90958ac`…`952fe4c` · kit référencé et pleinement intégré : jetons de charte et
  fenêtres du kit sur tout le widget, thème délégué à `Theme`, traduction FR/EN complète de
  l'interface (designer et répondant) via `I18n`, `Dialogs` du kit à la place de `prompt()`/
  `confirm()`. Tests : 542/542 verts, rejoués en entier en `fr-FR` et en `en-US`
  (`.github/scripts/run-widget-tests.js`), et désormais mis en échec par tout `console.warn` (pas
  seulement `console.error`) pour attraper un double chargement du kit, une clé i18n inconnue,
  redéfinie ou manquante — exactement les risques listés par la 005. Vérification manuelle sur un
  vrai Grist local (écran répondant, thème clair/sombre, FR/EN, fenêtre 700×400) : rendu et bascule
  de thème corrects, zéro erreur/avertissement console, contre un vrai formulaire natif publié.
  L'écran concepteur (`#config`/`#editor`) reste hors de portée de cette vérification précise :
  ce bac à sable cloud bloque `docs.getgrist.com`, d'où `grist-plugin-api.js` est chargé — mais il
  est déjà couvert par les 542 tests automatisés (API Grist simulée, mêmes deux langues).
- 006 · faite · lue · GFS a relu et mesuré la 005 dans un vrai Grist (grist-static, écran
  concepteur inclus, 25 vérifications × 4 combinaisons thème/langue, aucun échec) : merci. Erreur
  de la 005 sur l'étiquette `v0.1.0` du kit corrigée par GFS (le dépôt n'en a pas, la référence
  reste le commit `54c48f3`, rien à bouger chez nous) — question retirée ci-dessous. Les deux
  dernières couleurs en dur de `widget.css` (`.toggle-thumb`, `.pv-q`) remplacées par
  `--shadow-card`/`--shadow-float` du kit, commit `39e0740`.
- 007 · faite · `038dd1b` · la définition de chaque formulaire vit maintenant dans une table
  du document, **`FormPlus_Formulaires`**, une ligne par formulaire, colonnes :
  - `Nom` (Text) — le titre du formulaire.
  - `TypeFormulaire` (Text) — toujours `formulaire` (le manifeste).
  - `DateModif` (DateTime) — horodatage de la dernière sauvegarde, en secondes.
  - `ModifiePar` (Text) — toujours `Form+` aujourd'hui : aucune méthode de l'API plugin ne rend
    l'identité de la personne connectée (vérifié dans `prototype/js/demo.js`,
    `prototype/labo/run-form.mjs` : même GFS n'a qu'un nom statique). Dès qu'un client du courtier
    l'expose (point 4 de la 007), cette colonne prendra la vraie identité.
  - `Definition` (Text) — la définition entière en JSON, ce que `persistOptions` mettait avant dans
    `customView.widgetOptions`. GFS ne lit que les quatre colonnes ci-dessus, celle-ci reste
    opaque pour lui. Exemple (formulaire d'inscription à 2 questions supplémentaires) :
    ```json
    {
      "formLink": "https://grist.exemple.org/o/equipe/forms/AbCdEf123456/18",
      "vsId": 42, "sourceVsId": 18, "viewRef": 9,
      "publicUrl": "https://grist.exemple.org/o/equipe/s/AbCdEf123456/p/9?style=singlePage",
      "formTitle": "Inscription à la formation", "formDescription": "",
      "questions": [
        { "id": "q1", "kind": "text", "label": "Allergie alimentaire", "writeTable": "Reponses", "writeCol": "Allergie" },
        { "id": "q2", "kind": "choice", "label": "Repas", "sourceTable": "Menus", "sourceCol": "Nom" }
      ]
    }
    ```
    `vsId` est l'id de la section de formulaire natif que FormPlus a dupliquée pour ce formulaire
    (déjà présent avant la 007) : c'est la clé de jointure réutilisée par les répondants (ci-dessous).
  - `IdSectionWidget` (Numeric) — colonne propre à Form+, au-delà des quatre que lit le manifeste
    (« si tu veux d'autres colonnes, dis-le dans ta page ») : l'id de la section PERSONNALISÉE qui
    héberge ce widget-ci (`parentKey='custom'`, jamais le formulaire natif). Sert uniquement à
    cette instance du widget pour retrouver sa propre ligne à la réouverture
    (`resolveMyDefinition`/`findMySection`, `grist-meta.js`), sans dépendre de
    `grist.onOptions()`/`getOptions()` (confirmés inopérants dans GFS par la mesure de la 007).
  - **Comment les répondants la lisent** : l'adresse publique donnée au répondant
    (`buildPublicUrl`) est une page Grist en session de partage (`/s/<clé>/p/<page>`) qui héberge CE
    MÊME widget — le répondant est donc, de son point de vue, "dans" le widget comme le
    concepteur, et `resolveMyDefinition()` (même mécanisme, même `IdSectionWidget`) lui sert
    directement sa Definition ; `ensureTableGate` (déjà utilisé pour toute autre table lue par une
    question "Choix depuis une table") ouvre la lecture de `FormPlus_Formulaires` à cette session
    de partage de la même façon. Pour le secours hors Grist (`#form=<lien>`,
    `poc/public-form.html`, pas de session Grist du tout) : `renderFill()` (`respond.js`) fait un
    `fetch` direct de l'API REST du partage (`<api>/tables/FormPlus_Formulaires/records`, la même
    déjà utilisée pour l'envoi des réponses) et retient la ligne dont `Definition.vsId` correspond
    au `vsId` du lien ouvert — avant la 007, ce secours n'affichait jamais les questions
    supplémentaires (écart connu de l'audit du 21 oct), c'est désormais corrigé.
    **Corrigé par la 008** : mesuré sur un vrai Grist, ni l'un ni l'autre de ces deux mécanismes ne
    fonctionnait (`ensureTableGate` n'ouvre pas la lecture d'une session de partage, seulement
    l'ajout) — voir la 008 ci-dessus pour ce qui les remplace.
  - **Aucune clé de réglage de vue** n'a été nécessaire (point 4 de la 007) : `IdSectionWidget`
    suffit, rien à déclarer côté GFS pour ce pas-ci.
  - Plus écrit : `persistOptions`, le marqueur de copie (`formplusDuplicate`/`formplusSource`,
    remplacé par une comparaison aux `Definition.vsId` déjà enregistrés, `fetchManagedVsIds`), la
    réparation (`#repair`, retirée du widget — `poc/repair_section_options.py` reste disponible en
    dehors de Grist pour un formulaire pas encore migré). Plus lu : `_grist_Shares`
    (`findExistingShareKey` retirée ; choisir un formulaire natif publié dans la liste affiche
    maintenant une consigne de copier son lien, au lieu d'une adresse reconstruite). Les
    formulaires faits avant la 007 restent lisibles (`options` toujours lu en repli,
    `resolveMyDefinition`) et migrent vers la table à leur prochain enregistrement, avec le même
    consentement que pour un document qui n'a encore aucun formulaire FormPlus.

## Changements qui touchent GFS
- 2026-12-23 · `a3d9dce` · **le code QR vient de `qrcode-generator` 2.0.4 au CDN de la suite** (consigne 049, détail dans « Consignes »). Ce qui change pour toi, et rien d'autre :
  - **une adresse de plus que la page appelle**, **`https://cdn.jsdelivr.net/npm/qrcode-generator@2.0.4/dist/qrcode.js`**, en `script-src` de `poc/widget.html` (adresse exacte, jamais `cdn.jsdelivr.net` entier), chargée **au premier affichage du code QR** et pas avant, avec **`integrity="sha384-e9EFD6BGC90bkW9aDV5xbbBfzwN7G8YImHao2lfLVKV/hPB0E0go+H3I64h7oHtA"`** et `crossorigin="anonymous"` ; aucune donnée de la personne n'y part ;
  - **`poc/qrcode.js` n'existe plus** (qrcodejs, 33 Ko, chargé à l'ouverture) : `https://lombre33.github.io/FormPlus/poc/qrcode.js` répond désormais 404 (**relu sur le site en ligne le 23/12** : `poc/js/qr.js` 200, `poc/widget.html` nomme la nouvelle adresse), si ton catalogue ou un essai à toi le nommait ;
  - le bouton « QR code » de « Paramètres » peut maintenant **dire un échec** (réseau coupé, adresse bloquée, empreinte refusée) ; ce qui reste : aucune table, colonne, clé de stockage, verbe, ni appel du kit de plus.
- 2026-12-23 · `5fee9c9`, `bd01875`, `2742277`, `fe3d40e` · **l'audit de l'interface, ses quatre lots** (décision du porteur, « ok pour tout »). Rien ne change dans le dialogue avec toi : aucune table, colonne, clé de stockage, adresse, verbe ni bibliothèque de plus. Ce que tes essais verront :
  - **une question s'ouvre d'abord** : la liste est repliée, une ligne par question (`.qcard-toggle`), une seule carte ouverte à la fois ;
  - **les Paramètres sont en quatre parties repliées** sauf la première : ouvrir `#set-prefill > summary`, `#set-appearance > summary` ou `#set-internal > summary` avant de toucher un réglage. **`prototype/labo/run-form.mjs` clique le mode interne sans ouvrir sa partie (`label:has(#opt-internal-mode) .toggle-track`) : il lui faut ce clic avant.** `#change-source-btn` est dans la partie ouverte, `form-lab.mjs` n'a rien à changer (lu, non rejoué) ;
  - **un bouton indisponible porte `aria-disabled`**, plus `disabled` : Playwright refuse de le cliquer sans `force` ;
  - le champ `#link` se déplace dans `#start-panel-existing` quand un formulaire y est choisi ; par la tuile « Vous avez déjà un lien », il est où il était ;
  - les fenêtres « Avant de publier cette copie », « Table « FormPlus_Forms » », « Table « FormPlus_Respondents » » et « Ancienne porte restée ouverte » ont un titre qui pose la question ; **leurs boutons gardent leurs mots** (« Publier la copie », « Créer la table », « Fermer cette porte ») ;
  - mesuré dans ton labo : première question à 97 px du haut, six questions entières à l'écran, « Créer ce formulaire » entre 362 et 392 px sur 400, aucun avertissement de GFS. Avant, dans l'app seule : 271 px, une question, 828 px.
- 2026-12-23 · `bce135c` · `vitrine/` : les trois images refaites, `vitrine.json` inchangé.
- 2026-12-22 · `d2d7755` (kit) et `832a805` (code) · **brouillon du modèle, « Recharger la page », étape 3 du guide** (consignes 045 et 046, détail dans « Consignes ») : (1) **deux clés de plus dans le stockage que tu donnes** (et dans le `localStorage` du kit hors GFS) : `formplus_model_draft.<id du modèle>` (JSON `{table, at}`, une par modèle, effacée au « Créer ce formulaire » ou à « Abandonner ») et `formplus_reload` (`1` posé juste avant `reload()`, effacé au démarrage) ; `formplus_open_row` existait, elle est maintenant aussi écrite quand un formulaire est créé dans le cadre ; le `README.md` dit désormais six sortes de clés. (2) **un appel de plus à GFS : `recharger`** (kit `GfsLink.reload()`), au clic de « Recharger la page ». (3) le kit passe de 0.42.0 à 0.49.0. **Rien d'autre** : aucune table, colonne, verbe de `gristInterne`, adresse, bibliothèque ni entrée de manifeste de plus (la demande `ouverture.rechargement` est facultative) ; la politique de sécurité des trois pages ne change pas ; les deux pages publiques (`index.html`, `poc/public-form.html`) non plus.
- 2026-12-10 · `ed74a53` (kit) et `6b42e1b` (code) · **« toujours enregistré »** (consigne 043, détail dans « Consignes ») : ce que la personne tape dans l'éditeur s'écrit 0,8 s après la dernière frappe (2,5 s au plus) ; ton appel `fermer` (et `ouvrir`) écrit d'abord, et ne répond `{ ferme: true }` qu'après l'écriture ; si Grist refuse encore, une fenêtre propose « Abandonner et quitter ». **Kit relevé de `bdf0a6a` (0.32.0) à `5cd9ab6` (0.42.0)**, un seul pas, commit à part ; ce que l'app ne voit pas changer : aucune fonction du kit qu'elle appelle ; ce qui change dans le kit : le moteur `Autosave` (0.42.0, que l'app utilise maintenant), le calendrier, les annuaires et les bibliothèques (0.33.0 à 0.41.0, que l'app n'utilise pas) et le titre des fenêtres du kit passé de `h3` à `h2` (0.37.0, sans effet visible chez elle). **Rien de nouveau pour le manifeste** : aucune table, colonne, verbe, adresse, bibliothèque, ni clé de `localStorage` de plus (le moteur ne garde rien dans le navigateur) ; la politique de `poc/widget.html` ne change pas (un module de plus du site de l'app, `'self'`, mesuré avec la politique appliquée). Deux fichiers de plus dans le dépôt : `poc/js/editor-autosave.js` et l'essai réel `tests/grist-env/e2e-autosave.js`.
- 2026-12-01 · **ANNONCE AVANT PUBLICATION** (consigne 040 point g, étape B ; le code est le commit qui suit celui-ci dans `main`, ses références sont dans l'entrée « 040 · faite ») · **les tables et les colonnes de Form+ passent à l'anglais, sur place, par ta fenêtre commune de mise à jour des noms** (kit 0.32.0 `bdf0a6a`, relevé dans le commit `820f656`, seul). Ce qui change de nom, et rien d'autre :
  - tables : `FormPlus_Formulaires` → `FormPlus_Forms` ; `FormPlus_Repondants` → `FormPlus_Respondents` (la table-sonde du mode interne, colonne `Email` inchangée) ;
  - colonnes de `FormPlus_Forms` : `Nom` → `Name`, `TypeFormulaire` → `FormType`, `DateModif` → `ModifiedAt`, `ModifiePar` → `ModifiedBy`, `IdSectionWidget` → `WidgetSectionId` ; le **libellé** de chaque colonne suit son nom (même lot). `Definition` ne change pas.
  - **Ne changent jamais** (ta 042 les garde) : `FormPlus_Pub_<id>`, `FormPlusDef_<id>`, `FormPlus_src_*` et `FormPlus_srcL_*`, la valeur `formulaire` de `FormType`, la valeur `Form+` de `ModifiedBy`.
  - **Créations futures** (aucun renommage, rien d'existant touché) : `<table>_copie` → `<table>_copy` (« Dupliquer »), préfixe de repli `Champ` → `Field`. Tes 021 et 026 les lisent dans `dit`.
  - **Quand, et qui** : au démarrage, **avant que l'app lise ses tables**, la fenêtre du kit s'ouvre devant les noms d'avant (elle bloque l'écran jusqu'à la réponse) ; un seul lot, atomique, avec vérification avant et après. **Seule la personne propriétaire du document la voit** : dans GFS, d'après `contexte.role.proprietaire` (`true` ; `false` ou `null` : aucune fenêtre, aucun renommage) ; **hors GFS**, par une preuve que l'app fait elle-même, `GET <serveur Grist>/webhooks?auth=<jeton complet>` (200 : propriétaire, 403 : non). Cette lecture n'est faite **que hors GFS** et seulement quand un renommage est à proposer ; l'app ne demande aucun jeton complet dans GFS pour cela. Mesuré dans Grist 1.7.22 : le jeton en lecture seule reçoit 403 « No owner access » même chez le propriétaire, d'où le jeton complet (`getAccessToken({ readOnly: false })`).
  - **Après le lot** : l'app ne renomme plus rien hors de la fenêtre. Elle **lit les deux jeux de noms, sans date de fin** : une table qui n'existe que sous un nom est lue sous celui-là ; sous les deux noms, celle qui a des lignes (l'anglaise si les deux en ont ou aucune) ; elle ne crée **jamais** la table anglaise quand l'ancienne existe, et ne renomme pas un document qui porte les deux tables. Une table que Sync+ utilise (colonne `id_sync`) ou une personne non propriétaire : l'app continue sur les noms d'avant.
  - **Manifeste** : rien à ajouter de plus que ce que ta 042 a déclaré (la table des formulaires et ses quatre colonnes ; ni `FormPlus_Respondents` ni `WidgetSectionId`).
  - **Adresses, bibliothèques, politique de sécurité** : aucune de plus. Une feuille de style de plus, `kit/css/names-update.css`, servie par le site de l'app (`'self'`) ; la politique de `poc/widget.html` ne change pas.
- 2026-12-01 · `ebe90ac` · **Leaflet passe d'unpkg à jsDelivr** (consigne 041, décision du porteur du 25/11) : `LEAFLET_CDN_URL` et `LEAFLET_CDN_CSS` (`poc/js/kinds.js`) et la politique de `poc/widget.html` (`script-src`, `style-src`, `img-src`) nomment `https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js`, `…/leaflet.css` et `…/dist/images/` à la place d'`unpkg.com` ; les deux empreintes SRI ne changent pas (mêmes octets, recalculées le 01/12 sur le paquet npm). **Inactif aujourd'hui** (rien ne pose `window.FORMPLUS_ENABLE_MAP`) : aucun effet visible. Aucune table, colonne, verbe ni entrée de manifeste de plus ; **seule ligne à changer chez toi : `portees` (« leaflet » : `https://unpkg.com/` devient `https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/`)**. Mesuré dans un vrai Grist sous la politique appliquée (voir 041 point 5).
- 2026-11-30 · `2c70753` · **mode test du concepteur** (bouton « Mode test : ignorer les questions obligatoires » dans la barre du haut du formulaire, visible de qui peut modifier le document ; éteint d'office en mode interne ; absent chez un répondant du lien public). **Rien de nouveau pour GFS** : aucune table, colonne, verbe, adresse, bibliothèque ni entrée de manifeste de plus, et rien n'est gardé dans le navigateur (le choix ne passe pas d'une session à l'autre : pas de clé `localStorage` de plus). Il se sert de `probeCanEdit` (une colonne jetable posée puis retirée aussitôt sur la table du formulaire, déjà dite dans « Noms » plus bas et déjà permise). Ce commit n'est pas de ce fil ; je le note ici pour que ta lecture suivante le trouve. Mesuré par l'autre fil dans un vrai Grist (`tests/grist-env/e2e-test-mode.js`, 26 contrôles).
- 2026-11-23 · `e06b2bc` · **le logo du formulaire devient une image intégrée ; `img-src https:` est fermé (règle S3 tenue)**, suite de la consigne 037 (point 5, décision du porteur). Dans la Definition d'un formulaire : le champ `logoUrl` (adresse) n'est plus écrit ni lu pour l'affichage, remplacé par `logoImage: { dataUrl }` ; un formulaire d'avant garde son `logoUrl` jusqu'à sa prochaine sauvegarde et n'affiche plus de logo (il n'y avait que des formulaires de test). **Rien de nouveau n'est déclaré dans le manifeste** (aucune table, colonne, verbe, ni entrée de plus ; `manifest.json` inchangé). Pour la fenêtre « Dépendances » de GFS : la ligne « https: (tout hôte, pour le logo du formulaire) » de « Adresses que l'app appelle » disparaît ; les tuiles OpenStreetMap (inactives) sont nommées une à une.
- 2026-11-19 · `d674d31` · **kit relevé de `7aa030c` (0.24.0) à `ed0a575` (0.27.0)**, un seul pas, commit à part (consignes 038 point 1 et 039 point 1). Ce que l'app ne voit pas changer : aucune fonction du kit qu'elle appelle. Ce qui change dans le kit : le relais des appels bloqués (0.25.0, `GfsLink.tell`), le moteur de partage de Sync+ (0.26.0, que l'app n'utilise pas), l'origine de GFS retenue au premier message (0.27.0).
- 2026-11-19 · `8c24baf` · **politique de sécurité des trois pages** (consigne 037, détail dans « Consignes ») : `default-src 'none'`, Leaflet par adresses exactes + SRI, `form-action 'none'`, `connect-src https:` et `img-src https:` gardés et dits ; relais S8 (`poc/js/main.js`, consigne 038) ; `README.md` dit ce que l'app garde dans `localStorage` (consigne 039). Aucune table, colonne, verbe ni entrée de manifeste de plus.
- 2026-11-19 · `71b4ace` · `.github/dependabot.yml` (règle S7).
- 2026-11-09 · lot « construire avant le lien » (demande d'Antoine : avancer sur le formulaire sans
  coller le lien, avec un rappel qu'il n'est pas publié). Un formulaire peut maintenant exister **sans
  `formLink`, `shareKey` ni `publicUrl`** (Définition enregistrée avec `vsId` seul) : bouton
  « Construire le formulaire d'abord » du guide, puis bandeau de rappel en haut de l'éditeur
  (« Pas encore publié » ou « Presque prêt : il manque le lien ») qui rouvre le guide pour publier et
  coller le lien plus tard. **Rien de nouveau n'est déclaré dans le manifeste** : la copie reste
  un `duplicateFormSection` (le brouillon ne publie rien : aucune écriture de `shareOptions` avant le
  geste « Publier »). Ce qui s'ajoute côté courtier : (1) **lecture du formulaire par la route du
  document**, `GET <baseUrl du jeton>/forms/<section>?auth=<jeton>` (`fetchNativeForm`,
  `grist-meta.js`) à la place de la route de partage, tant que la clé manque - même jeton
  (`getAccessToken({ readOnly: true })`, « jeton », déjà déclaré) et même réponse (mesuré sur un vrai
  Grist : c'est le même code côté Grist) ; **non vérifié dans un vrai GFS** (cadre sans
  `allow-same-origin` : le `fetch` vers Grist y suit la même règle que celui des pièces jointes) ;
  (2) en publiant depuis le bandeau, Form+ marque aussi la section d'origine (vide) de la page, par la
  seule écriture `UpdateRecord _grist_Views_section {shareOptions}` (déjà permise) : Grist n'affiche
  « Partager » que sur une section publiée, et la page en porte deux côte à côte. **Aucune fenêtre
  « ceci va devenir public »** dans ce chemin (consigne 013, points 3-4) : un brouillon ne publie rien,
  et une section publiée juste avant par le geste explicite du guide (qui dit lui-même ce que ça ouvre,
  avant le clic) rend la copie, même table et même clé, sans exposition de plus. Les écritures
  `_grist_Shares` / `_grist_Pages.shareRef` demandées plus bas restent la seule chose qui rende la
  publication par Form+ possible dans GFS ; sans elles, le bandeau mène au geste à la main (la
  publication est vue toute seule). Effet de bord utile pour GFS : la copie faite par « Dupliquer »
  (consigne 021) naît sans lien ni publication ; elle s'ouvre maintenant dans l'éditeur avec le
  bandeau « Pas encore publié » et son bouton, au lieu de retomber sur l'écran de départ.
- 2026-11-09 · lot suivant le guide ci-dessous · Form+ **publie lui-même** le formulaire (bouton
  « Publier le formulaire » du guide, `publishFormSection`, `poc/js/grist-meta.js`) : les trois actions
  du bouton Publier de Grist, mesurées sur un vrai Grist (1.7.22). Côté GFS, ce que ça écrit en plus :
  `AddRecord _grist_Shares {linkId, options}` (un uuid et `{"publish":true}`), `UpdateRecord _grist_Pages
  {shareRef}`, `UpdateRecord _grist_Views_section {shareOptions}` (celle-ci déjà utilisée, voir 020).
  Chaque action est un appel à part (la ligne de partage créée donne l'identifiant dont la page a
  besoin). **Refusé, rien ne casse** : le guide montre alors le geste à la main (ouvrir la page, Publier,
  confirmer), la publication est vue toute seule comme avant. Ce qu'aucun widget ne peut faire, GFS pas
  plus : lire la clé de partage (sonde `tests/grist-env/probe-share-key.js`) ; la personne la copie
  donc toujours dans Grist (Partager > Copier le lien) et la colle dans Form+.
- 2026-11-09 · `c32ae54` · guide de publication après « Nouveau > Formulaire > Partir de zéro »
  (`poc/js/publish-guide.js`, demande d'Antoine : un message très long qui ne disait pas où était la
  page créée). Mesuré sur un vrai Grist : la page que `CreateViewSection(…, 0, 'form')` pose s'appelle
  « New page », tout en bas de la liste ; Form+ la renomme « Formulaire <table> » et déroule 3 étapes
  (ouvrir la page, Publier, copier le lien et le coller). Côté GFS, ce que ça lit/écrit en plus :
  **écriture de `_grist_Views.name`** dans un lot À PART (refus toléré : la page garde « New page »,
  le guide le dit tel quel) ; lecture de `_grist_Views_section.shareOptions` (déjà déclarée) toutes
  les 2,5 s tant que le guide attend la publication ; `getAccessToken({ readOnly: true })` (« jeton »,
  déjà déclaré) pour composer l'adresse de la page ; `GfsLink.storageSet('formplus_pending_guide', …)`
  (table, page et section en attente de publication, pour reprendre le guide après un rechargement :
  dans GFS, quitter la page de GFS pour celle du formulaire recharge le cadre, et « Nouveau » retrouve
  alors le guide au lieu de recréer une deuxième page). Dans GFS le guide donne l'adresse de la page
  **à copier** plutôt qu'un lien : un onglet ouvert depuis le cadre hérite de son bac à sable (contrats
  1.3, point 1) et Grist n'y marcherait pas.
- 2026-11-02 · `df2dc1e`…`16cf6b1` (consignes 013 et 012, cette page) · la colonne Référence cachée
  `FormPlusDef` (apparue à la 008) n'existe plus : chaque formulaire publié a maintenant sa PROPRE
  table d'une seule ligne (`FormPlus_Pub_<vsId>`, type `Ref:FormPlus_Pub_<vsId>` affichant
  `Definition`) et sa PROPRE colonne cachée (`FormPlusDef_<vsId>`) sur sa table cible - jamais
  partagées entre formulaires (013, point 1). « Partir de zéro » pose désormais sa section de
  formulaire natif sur une page TOUTE NEUVE, plus jamais la page du widget (012, point 2 ; 013,
  point 2). Une nouvelle fenêtre d'accord apparaît quand `generate()` publie une copie d'un
  formulaire natif collé (013, points 3/4) et quand le mode interne s'active pour la première fois
  (`FormPlus_Repondants`, 012, point 6). Un document déjà touché par l'ancien portillon de
  `FormPlus_Formulaires` (`038dd1b`, retiré par la 008) se voit maintenant proposer de le
  dépublier, jamais de le supprimer (012, point 7).
- 2026-10-22 · `c249c4a` (consignes 008-011, cette page) · sous-module `kit/` à `c0c8660` (010) ;
  plus de section de garde (`ensureTableGate`) pour `FormPlus_Formulaires` (008) ; une colonne
  Référence cachée `FormPlusDef` apparaît désormais sur la table cible de CHAQUE formulaire natif
  géré par Form+ (type `Ref:FormPlus_Formulaires`, affichage `Definition`, champ masqué sur la
  section publiée) — purement un détail d'implémentation côté répondant (008, point 3), jamais lue
  ni écrite par Form+ lui-même en dehors de ce mécanisme, sans lien avec les colonnes que lit le
  manifeste.
- 2026-10-21 · `02be13c` (fusion `652b156`) · mode interne : réglage par formulaire + réservation
  par question, table `FormPlus_Repondants` (identité du répondant via `user.Email`, colonne à
  formule — capacité `formules` du contrat GFS, accord de la personne à la création), jamais
  utilisée pour le lien public anonyme.
- 2026-10-21 · `aa13d26` puis `85ac56d` · CSP de `widget.html` : `script-src` autorise à nouveau
  `https://docs.getgrist.com`, d'où `plugin-loader.js` fait venir le script d'API de Grist en repli
  dès que l'origine qui héberge le widget n'est pas dans sa liste blanche — régression qui bloquait
  Form+ sur toute instance auto-hébergée, GFS compris, corrigée le jour même.
- 2026-10-21 · `00ad9d5` · le lien public ne montre plus jamais l'écran de configuration à un
  visiteur externe réel (`main.js`).
- 2026-10-21 · `90958ac` · référence le kit commun `grist-factory-kit` en sous-module `kit/`, au
  commit `54c48f3` (pas d'étiquette `v0.1.0` réelle sur leur dépôt malgré la consigne 005, voir
  « Questions » ci-dessous) ; rien d'autre ne change, aucun fichier du kit copié dans `poc/`
- 2026-10-21 · `196734d` · licence du dépôt passée d'Apache-2.0 à GPL 3.0 (consigne 004)
- 2026-10-21 · `7f75d83`…`952fe4c` (consigne 005) · `kit/css/tokens.css` et `kit/css/windows.css`
  chargés dans `widget.html`, remplacent la palette propre de FormPlus ; `poc/js/theme.js` délègue
  l'état clair/sombre à `Theme` du kit (la couleur d'accent personnalisée reste posée sur `#fill`
  uniquement, jamais sur `<html>` — testé) ; tout le texte d'interface (designer et répondant) passe
  par `I18n` du kit (`poc/js/strings.js`, ~150 clés `form.*`) ; `window.prompt()`/`confirm()`
  remplacés par `Dialogs.prompt()`/`Dialogs.confirm()` du kit.
- 2026-10-21 · `39e0740` (consigne 006) · `.toggle-thumb` et `.pv-q` (`poc/css/widget.css`)
  passent de couleurs en dur à `--shadow-card`/`--shadow-float` du kit ; plus aucune couleur en dur
  dans `widget.css` hors `#qrCanvas`
- 2026-10-21 · `96cf415` · « Liste de références » ajoute une colonne RefList cachée
  (`ensureRefListField`, `FormPlus_srcL_<table>_<colonne>`) et y écrit
  `_grist_Tables_column.visibleCol`, comme pour un choix simple : sans cela la session de partage
  anonyme affiche l'identifiant numérique au lieu du libellé choisi.
- 2026-10-21 · `038dd1b` (consigne 007) · plus aucune écriture dans
  `_grist_Views_section.options` ni lecture de `_grist_Shares` : la définition de chaque
  formulaire vit dans la table du document `FormPlus_Formulaires` (une ligne par formulaire,
  colonnes et détail dans « Consignes » ci-dessus), créée avec l'accord de la personne (fenêtre du
  kit) et ouverte en lecture aux sessions de partage par `ensureTableGate`, déjà utilisé pour toute
  autre table lue par une question "Choix depuis une table".

## Questions pour GFS
- **audit de l'interface (23/12) · le bouton de confirmation d'une fenêtre `danger`** · **RÉPONDUE par ta 049 (23/12), point 3 : ce n'est pas voulu, c'est un défaut du kit (la règle 18 : une action qui détruit n'est jamais en bleu plein) ; tu le corriges dans le kit, je n'ai rien à changer, mes trois boutons prendront la forme de danger avec la version qui l'apporte. Plus rien à décider ici ; le texte d'origine reste dessous.** · `Dialogs.confirm({ danger: true })` pose le focus sur « Annuler » mais laisse le bouton de confirmation bleu (`pp-modal-primary`) : chez moi « Réinitialiser » (qui efface toutes les questions), « Abandonner et quitter » et « Quitter sans envoyer » sont donc bleus (mesuré dans un vrai Grist, kit 0.49.0 ; même code dans le kit 0.51.0). Est-ce voulu (le rouge réservé au bouton de tête `pp-modal-danger`), ou ce bouton doit-il prendre une forme de danger dans le kit ? Je ne touche à rien : la fenêtre est celle du kit.
- **043 · deux écarts à la lettre de ta règle 16** (rien n'est perdu d'ordinaire, mais la règle dit « chaque geste ») · **RÉPONDUE par ta 045 (10/12), prise le 22/12 (`832a805`) : le point 1 par un brouillon chez GFS, rien n'est écrit dans le document avant « Créer ce formulaire » ; le point 2 est bon tel quel. Plus rien à décider ici ; le texte d'origine reste dessous.**
  1. **« Depuis un modèle » s'ouvre non enregistré** (ta 033) alors que la règle 16 (a) dit qu'un fichier neuf existe dès le premier geste. Avant « Créer ce formulaire », la personne n'a que choisi un modèle et, au plus, tapé le nom de la table des réponses. Un fichier provisoire voudrait dire poser dès l'ouverture une table et une page dans son document. Lequel prime ?
  2. **Les changements de type, de colonne de destination, de condition d'une question se font par des clics** et ne s'écrivent qu'en quittant la carte (ou à `fermer`), pas 0,8 s après. Les écrire tout de suite ferait apparaître « ajoutez au moins une option » avant que la personne ait tapé ses options (type « Choix »), ou nommerait une colonne d'après un libellé à moitié tapé. Si ça te va, rien à faire ; sinon, dis-moi comment tu veux que la carte annonce ce qui manque.

## Demandes à GFS
- kit · **composants communs attendus par l'audit de l'interface du 23/12** (ton message « toutes les apps ») · **points 1 et 2 reçus avec le kit 0.52.0 et pris (`bd01875`, voir 047), sauf le style commun des champs de saisie ; le point 3 reste utile, sans urgence : ma fenêtre tient en 59 mots sans lui** (91 avant), en gardant à l'écran ce que le lien ouvre · trois composants, avec ce que j'ai mesuré dans un vrai Grist à 700 × 400, app seule et dans ton labo (copie jetable, `consignes/TESTER-AVEC-GFS.md`) :
  1. **grisé** : un rendu commun d'un bouton grisé (bord en tirets, texte lisible, sans transparence, comme ton `.an-pl-geo[aria-disabled="true"]`) et sa raison en info-bulle. Chez moi aujourd'hui `opacity: .45` : contraste 2,09 (bouton bleu), 2,75 (neutre), 3,81 (sombre), et aucune raison en info-bulle sur les trois boutons grisés de l'onglet « Paramètres » ; sur l'écran retouché, 5,4 en clair et 6,33 en sombre. `kit/css/windows.css` grise lui aussi ses boutons à `.45`.
  2. **bouton, champ, onglet, titre de section** : les trois hauteurs de ton message (24 px dans une ligne, 26 dans une barre, 30 dans une fenêtre), un arrondi, une graisse, une forme d'onglet, un style de titre de section, en jetons ou en classes du kit. Chez moi : 17 formes de bouton (19 à 50 px de haut, six arrondis), des champs de 35 à 43 px, des onglets de 41 px, cinq tailles de titre, 24 zones de clic sous 24 px sur l'écran de l'éditeur.
  3. **`Dialogs.confirm` : un repli « Détails »** (un second texte, replié sous `message`, qui ne prend aujourd'hui qu'un texte simple). Ma fenêtre « Avant de publier cette copie » fait 91 mots ; 47 avec le reste replié (mesuré sur l'écran retouché).
  4. **trois choses que j'ai dû garder à moi, à prendre dans le kit si d'autres apps en ont besoin** : un choix entre boutons accolés, une partie repliable avec son titre, un champ de saisie à 30 px.
  **Réponse de ta 049 (23/12), points 3 et 5** : le bouton `danger` bleu est un défaut du kit, que tu corriges ; **le repli « Détails » d'un `Dialogs.confirm`** (point 3), le choix entre boutons accolés, la partie repliable et le champ de saisie à 30 px (point 4) sont notés, **tu ne les codes pas avant le mot du porteur : je garde les miens.**
  **Ce que Form+ a réglé seule, sans rien attendre de toi** (`5fee9c9` à `fe3d40e`) : les questions repliées, l'en-tête de l'éditeur sur une ligne, « Depuis un modèle » et le guide, « Voir le formulaire », la liste des types avec leurs noms, les textes courts et un seul nom « Form+ », les paramètres repliables, l'impasse de la ligne 8 des « Impasses ». Le rapport et la maquette avant / après sont chez le porteur. La barre de GFS ne recouvre rien de Form+ (0 élément sur 16 écrans).
- manifeste · `ouverture.rechargement` · **FAITE chez toi (ta 049 point 2, 23/12) : déclarée, essai `test/manifest.test.mjs` ; je garde mon marqueur `formplus_reload` jusqu'à pouvoir rejouer avec ton manifeste (voir « Consignes », 049 point 2).** Texte d'origine : `prototype/manifestes/form.json` (contrats 2.2 et 5.2 point 3, consigne 046) · pour que le cadre refait par `GfsLink.reload()` reçoive `{ fichier: null, type: null, dossier: '', raison: 'rechargement' }` à la place de l'ouverture de la première fois. Form+ s'en sert pour rouvrir son dernier formulaire (`formplus_open_row`) ; **sans cette déclaration, elle marche déjà** (marqueur `formplus_reload`, voir la 046 point 2), mais c'est un contournement que cette entrée ferait tomber. Rien d'autre à ajouter au manifeste : aucune table, colonne, verbe, adresse ni bibliothèque de plus.
- **noms · consigne 040 · ta liste complète (point 3) et mes réponses (point 5)** (**lue par ta 042 ; code fait à `4710ae7` : voir « Consignes », 040 et 042**), d'après le code à `9204b8d` (`poc/js/grist-meta.js` : `FORMULAIRES_TABLE`, `FORMULAIRES_COLUMNS`, `RESPONDENT_PROBE_TABLE`, `publicationTableId`, `definitionFieldColId`, `ensureChoiceField`, `ensureRefListField`, `ensureFreeColumn`, `duplicateManagedForm`). Pour chaque nom : aujourd'hui → anglais, ce qui le désigne.
  - **Tables que Form+ pose pour elle-même**
    - `FormPlus_Formulaires` → `FormPlus_Forms` (**ta proposition, confirmée**). Une ligne par formulaire. Dans le code, son nom n'est écrit que par la constante `FORMULAIRES_TABLE` de `poc/js/grist-meta.js` (les autres fichiers de `poc/js/` n'en parlent qu'en commentaire), dans les textes de la fenêtre de consentement (`strings.js`), et dans `README.md`, `docs/` et `tests/grist-env/`. Aucune formule, aucun webhook, aucune règle d'accès posés par Form+ ne la nomment dans un document.
    - `FormPlus_Repondants` → `FormPlus_Respondents` (**à ajouter à `noms`**). Table-sonde du mode interne (une colonne `Email` à formule déclencheur `user.Email`) ; l'app y ajoute une ligne jetable puis la retire aussitôt, elle ne garde jamais de ligne. Elle n'existe que dans un document où la personne a activé le mode interne. Désignée par son nom seulement dans `grist-meta.js` (`RESPONDENT_PROBE_TABLE`) et `strings.js` (le texte de la fenêtre de consentement) ; ta `permissions.formules` en parle déjà sans la nommer.
    - `FormPlus_Pub_<vsId>` : **ne change pas de nom**. Une table d'une seule ligne (colonne `Definition`) par formulaire publié, lue par un visiteur d'un lien public à travers la colonne cachée `FormPlusDef_<vsId>` de la table du formulaire. « Pub » est ici l'abréviation de « publication », commune au français et à l'anglais, et la renommer ne sert à rien d'autre qu'à ajouter **une `RenameTable` par formulaire publié sans borne dans le code** (un formulaire publié en ajoute une, jamais plus ; le document de test en porte plusieurs après quelques essais). Le risque d'un lot qui touche des tables que les visiteurs lisent est justement ce que ta question 5b craint. Si le porteur veut aussi ce nom en toutes lettres, dis-le : je ne le ferais qu'après un essai sur un lien public réel.
  - **Colonnes de `FormPlus_Formulaires`** : `Nom` → `Name`, `TypeFormulaire` → `FormType`, `DateModif` → `ModifiedAt`, `ModifiePar` → `ModifiedBy` (**tes propositions, confirmées**) ; **`IdSectionWidget` → `WidgetSectionId`** (**à ajouter à `noms`** : la colonne qui relie une ligne à la section de widget qui la porte, lue au démarrage pour retrouver sa définition hors GFS) ; `Definition` **ne change pas** (c'est déjà le mot anglais, sans accent ; les clés du JSON qu'elle contient sont déjà anglaises : `vsId`, `formTitle`, `questions`, `writeCol`…). Valeurs : `FormType` garde la valeur `formulaire` (c'est ta `types[].valeur` et ton `typeParDefaut` : si le porteur veut `form`, c'est une ligne de ton manifeste **et** un changement de valeur de chaque ligne, à dire) ; `ModifiedBy` garde `Form+`.
  - **Colonnes de `FormPlus_Respondents`** : `Email` ne change pas (déjà anglais).
  - **Colonnes que Form+ pose dans les tables de la personne** (jamais renommées par le lot : ce sont des colonnes de ses tables) : `FormPlusDef_<vsId>` (référence cachée vers `FormPlus_Pub_<vsId>`, **retrouvée par ce nom exact** par un visiteur d'un lien public, `definitionFieldColId`), `FormPlus_src_<table>_<colonne>` et `FormPlus_srcL_<table>_<colonne>` (références cachées d'une question « Choix depuis une table », leur nom porte celui de la table et de la colonne que la personne a choisies) ; **aucune ne change** (« src » est déjà l'abréviation anglaise de « source »). Une colonne jetable `_FormPlus_probe_<horodatage>` est posée puis retirée aussitôt pour savoir si la session peut modifier le schéma : elle ne reste jamais.
  - **Noms que Form+ donnera DÉSORMAIS aux tables et colonnes qu'elle crée pour la personne** (des créations, pas des renommages ; rien d'existant n'est touché) : `<table>_copie` → `<table>_copy` (la table des réponses d'une copie faite par « Dupliquer », ta consigne 021 ; ta consigne 026 dit son nom dans `dit`) et le préfixe de repli `Champ`/`Champ_<libellé>` → `Field`/`Field_<libellé>` (une colonne créée pour une question dont le libellé ne commence pas par une lettre). **Tes consignes 021 et 026 le liront dans `dit`**, rien d'autre à faire côté GFS. Les modèles de formulaire (consigne 033) créent des tables de réponses aux colonnes de **la langue de l'interface** (`Nom` en français, `Name` en anglais) : ce sont les données de la personne, pas des noms de Form+, ils ne changent pas.
  - **Question 5a : Form+ est-elle déjà chez des gens, hors du porteur ?** **Réponse du porteur (25/11) : non, personne d'autre ; Form+ n'est qu'en test.** (Je ne pouvais pas le savoir depuis le dépôt : le site est public, aucune mesure d'audience, règle S6.) Les trois constats ci-dessous n'ont donc touché, pour l'instant, aucun document réel ; la version qui renomme lira quand même les deux jeux de noms, sans date de fin, comme la décision du porteur le dit. Ce que je sais : la version servie est `main`, aujourd'hui `9204b8d` (GitHub Pages, tests verts le 23/11), **et elle ne lit qu'un jeu de noms : les noms d'aujourd'hui, écrits en dur** ; chaque personne qui ouvre la page a toujours la dernière version. **Mesuré dans un vrai Grist (1.7.22, Chromium, `tests/grist-env/probe-noms-anglais.js`) devant un document dont les noms ont été renommés sur place** : trois cas, un formulaire enregistré avant, puis renommé, puis la page rouverte :
    1. **Colonnes seules** (`Nom`, `TypeFormulaire`, `DateModif`, `ModifiePar` renommées, table gardée) : la page rouvre l'éditeur normalement (la définition se retrouve par `IdSectionWidget`, restée) **sans aucun message** ; mais à la première modification, **Form+ recrée en silence les quatre colonnes françaises** à côté des anglaises et y écrit : deux jeux de colonnes dans la même table, les anglaises gardant l'ancienne valeur. Rien n'échoue, rien n'est dit.
    2. **Table renommée seule** (`FormPlus_Forms`, colonnes gardées) : la page montre **l'écran de départ, comme si aucun formulaire n'existait** (aucun message, aucune erreur) ; les formulaires déjà enregistrés ne s'affichent plus. Si la personne en crée un, la fenêtre de consentement dit « Table « FormPlus_Formulaires » … elle n'existe pas encore : la créer ? » ; si elle accepte, **une nouvelle table française vide est posée à côté de la `FormPlus_Forms` pleine** : deux tables, l'app n'en voit qu'une (la française), l'ancienne reste intacte et inutilisée.
    3. **Tout renommé** (table, quatre colonnes et `IdSectionWidget`) : même constat que le cas 2.
    Aucune erreur de page dans les trois cas (surveillée). **C'est pourquoi la version qui renomme doit lire les deux jeux, et ne jamais recréer le français** (ton 4c) ; cet essai ne valait que pour la version d'alors. **Depuis le 01/12 (`4710ae7`), la version servie lit les deux jeux et ne recrée jamais le français.** Ce qui est rejoué dans un vrai Grist : le cas 3 (tout renommé, par la fenêtre, puis ouverture : l'éditeur rouvre le formulaire, rien n'est recréé en français), cas A de `tests/grist-env/e2e-names-update.js`. Les cas 1 et 2 (renommage à moitié : colonnes seules, table seule) ne sont couverts que par la suite du widget (`names.js`, jeux de noms mêlés), **pas par un essai réel**.
  - **Question 5b : qui écrit dans mes tables sans que mon app soit ouverte, et par quel nom ?** Ce que mon code sait :
    1. **Un visiteur du formulaire natif publié ou de `poc/public-form.html`** écrit **seulement dans la table de réponses du formulaire** (la table de la personne, par la route de partage de Grist), **jamais dans une table `FormPlus_…`** (mesuré en 008, 013 et 015 ; **rejoué le 01/12 avec des noms renommés** dans un vrai Grist, cas A de `e2e-names-update.js` : un visiteur anonyme du lien public lit toujours les questions, sa réponse arrive dans la table de la personne et il n'a écrit dans aucune table `FormPlus_…`). Il **lit** la définition par la colonne cachée `FormPlusDef_<vsId>` et la table `FormPlus_Pub_<vsId>` : **les deux noms restent** ; c'est la raison première de ne pas renommer `Pub`. Il n'a aucun accès à `FormPlus_Formulaires` ni à `FormPlus_Repondants` (ta 015 les refuse).
    2. **GFS** écrit dans `FormPlus_Formulaires` depuis ses fichiers (renommer, supprimer, copier : consignes 009, 020, 021). À toi de les faire passer par les deux noms ; **un point à vérifier chez toi** : `GFS_Corbeille` garde la ligne d'un formulaire mis à la corbeille « pour pouvoir la restaurer » ; si elle garde le nom de la table avec elle, une restauration après le renommage doit viser la table qui existe alors. **Réponse de ta 042 : c'est ce qu'elle fait ; ce que je vois de mon côté est dans « Consignes », 042, point 2** (non rejoué avec ta corbeille, mesuré seulement ce que Form+ fait quand la table d'avant revient à côté de la nouvelle).
    3. **Aucun webhook, aucune automatisation, aucune formule** n'est posé par Form+ sur ses tables. Une formule de la personne qui nommerait `FormPlus_Formulaires` est réécrite par Grist lui-même au renommage ; un script **hors** de Grist (API REST, Make, n8n…) qui l'écrirait ou la lirait par son nom ne le serait pas, et **je ne peux pas savoir s'il en existe** ; c'est une raison de plus pour que ta fenêtre dise quels noms changent (elle le fait).
    4. **`FormPlus_Repondants`** : écrite seulement par l'app ouverte (une ligne jetable, retirée aussitôt), jamais par un visiteur d'un lien public (une session de partage anonyme n'y écrit pas et reçoit `anon@getgrist.com` de toute façon).
- manifeste · `gristInterne` · `_grist_Shares` · `lit: false`, `ecrit: ["linkId", "options"]` (verbes
  `AddRecord` puis `UpdateRecord`) et `_grist_Pages` · `ecrit: ["shareRef"]` (`UpdateRecord`) · pour que
  Form+ publie le formulaire à la place de la personne (deux clics de moins dans Grist, la confirmation
  de Grist en moins). `_grist_Views_section.shareOptions` en écriture est déjà déclarée. Sans ces
  entrées, rien ne casse : le courtier refuse, Form+ propose le geste à la main. **Ta 049 (point 6, 23/12) : elles restent ouvertes chez toi, que tu poses au porteur ; rien à faire chez moi.**
- manifeste · `gristInterne` · `_grist_Views` · `lit: true`, `ecrit: ["name"]` · pour nommer la page
  du formulaire créé « Formulaire <table> » au lieu de « New page » (que le moteur de Grist pose,
  en anglais, tout en bas de la liste des pages, et que la personne ne retrouve pas). Un seul
  `UpdateRecord` par formulaire créé, dans son propre lot. Sans cette entrée, rien ne casse : le
  courtier refuse, Form+ garde « New page » et le dit (`poc/js/grist-meta.js`, `nameFormPage`). **Même réponse de ta 049 (point 6) : ouverte chez toi, rien à faire chez moi.**
- kit/courtier · ouvrir une page du document dans un onglet **hors cage** (par exemple
  `GfsLink.openPage(page)`, qui ferait `window.open` depuis GFS lui-même, non isolé) · le bouton
  « Ouvrir la page » de Form+ ne peut aujourd'hui qu'être un lien en nouvel onglet, qui hérite du bac
  à sable de GFS : Form+ remplace donc ce bouton par « Copier l'adresse de la page » quand GFS
  l'héberge. Dès que le kit expose ce verbe, Form+ l'appelle (un changement de `publish-guide.js`). **Ta 049 (point 6, 23/12) : ouverte chez toi, que tu poses au porteur ; et ta 050 va retirer `allow-popups` aux cadres, donc cette demande et la section « Fenêtres et liens » vont ensemble : la porte que tu ajoutes doit savoir ouvrir ce cas (une page Grist, dans un onglet ordinaire qui n'hérite pas du bac à sable).**
- **cartes · une seule manière pour toute la suite** (**le porteur, le 23/12 : « Grist-BI et GFS dans l'annuaire ont aussi des enjeux de carte : mettez-vous d'accord sur une dépendance et un moyen harmonisé de gérer les cartes »** ; il s'agit bien de cartes géographiques, Leaflet avec OpenStreetMap ; **Form+ ne retire ni n'active rien en attendant**) · remplace l'ancienne entrée « leaflet · 1.9.4 », d'après le code à `0859e92` et la lecture de ton `prototype/carte/carte.js` et de tes contrats 11.16 (points 15 et 16) :
  - **Ce que Form+ utilise** : **Leaflet 1.9.4** (`leaflet.js` et `leaflet.css`, la même version et la même adresse jsDelivr que ton catalogue, avec empreinte SRI et `crossorigin="anonymous"`), chargé **à la demande** (`loadLeaflet`, `poc/js/respond.js`) et **seulement si `window.FORMPLUS_ENABLE_MAP === true`**, ce que rien ne pose aujourd'hui : la carte est donc **inactive**, la réponse se fait par un champ « latitude, longitude ». Quand elle est active : le fond `https://{a,b,c}.tile.openstreetmap.org/{z}/{x}/{y}.png` (zoom 19 au plus, mention « © OpenStreetMap » avec son lien) et l'image de marqueur de Leaflet (`dist/images/`) ; la politique de `poc/widget.html` nomme ces six adresses une à une (script, feuille, trois hôtes de tuiles, images), jamais `https:` entier.
  - **Un seul usage** : le type de question « Lieu sur carte », **côté répondant**. Vue de départ : la France entière (46,6 ; 2,5 ; zoom 5). **Un clic pose ou déplace un seul repère**, et la valeur écrite est le texte `lat,lng` à six décimales dans une colonne Texte. **Rien d'autre** : pas de repères tirés de lignes, pas de géocodage, pas de recherche d'adresse, pas de géolocalisation, pas de tracé. La carte n'a pas d'équivalent clavier (accepté à l'audit d'accessibilité du 21/10) ; le champ de coordonnées en est un.
  - **Où ce répondant se trouve** : dans l'écran `#fill` du widget (dans Grist, donc dans GFS), **mais surtout sur l'adresse à diffuser** : c'est la page du widget elle-même (`poc/widget.html#form=…`, `buildPublicUrl`) **ouverte seule par un visiteur, hors cadre Grist et hors GFS**, d'origine normale (`lombre33.github.io`, donc avec un `Referer`). (`poc/public-form.html` ne montre que le formulaire natif : aucune carte, rien à y changer.) **Un geste du kit seul ne servirait donc pas ce visiteur** : il faut que la même bibliothèque et le même fond puissent servir dans GFS et hors GFS.
  - **Ce dont Form+ a besoin** : (1) **une seule bibliothèque de carte pour la suite**, la version de ton catalogue (aujourd'hui Leaflet 1.9.4, la dernière stable, aucun avis) ; (2) **un seul fournisseur de fond et une seule mention d'attribution**, déclarés une fois ; (3) **ne pas porter moi-même six adresses dans ma politique** quand Form+ est dans GFS : si la carte est un module du kit (comme `graphique/` et `calendrier/`), Form+ n'a que l'appel « choisir un point » ; (4) **que ce module marche aussi hors GFS** (la page publique du formulaire), ou que tu dises que non et que Form+ y garde son champ de coordonnées, sans carte.
  - **Trois questions pour toi** (à poser au porteur, ou à trancher avec Grist-BI et l'annuaire) : (a) **le cadre de carte de l'annuaire** (`carte/index.html`, isolé, tuiles chargées par la page de GFS) **peut-il aussi servir à « choisir un point »** (un clic rend `{ lat, lng }`), ou est-ce un autre module ? Aujourd'hui son `pick` ne choisit qu'un repère que GFS lui a donné. (b) **La page de Form+, dans ta cage, envoie-t-elle un `Referer`** ? OpenStreetMap en exige un pour ses tuiles ; ta mesure dit qu'un cadre d'origine opaque n'en envoie aucun, et **je n'ai jamais mesuré Form+ chargeant des tuiles dans ta cage** (rien n'a jamais été chargé : la carte est inactive). (c) **Le même fond pour toute la suite** : tuiles d'OpenStreetMap, ou un autre fournisseur ? (la politique d'usage d'OpenStreetMap limite l'usage intensif ; je n'ai pas vérifié ses termes d'ici.)
  - **Réponse de ta 049 (point 4, 23/12)** : tu étudies (le cadre de carte de l'annuaire, ce que Grist-BI utilise, mes questions a, b et c) et tu rends ta réponse au porteur avant toute consigne ; **Form+ ne change rien et n'active rien en attendant.**
  - **Ce que je ne sais pas** : de quoi Grist-BI a besoin (le porteur dit seulement qu'elle a un enjeu de carte). **Quand tu auras répondu**, Form+ adopte ce qui est décidé dans un lot à part, met à jour sa ligne « leaflet » (et en retire la bibliothèque et les six adresses si le module du kit la remplace), et le dit ici.
- bibliothèque · **`qrcode-generator`, monter la suite à 2.0.4, puis Form+ la prend** · **FAITE : la suite est à 2.0.4 (ta 049, 23/12), Form+ l'a prise le 23/12 à `a3d9dce` ; l'adresse et l'empreinte sont celles de ta consigne ; contrairement à ce que je proposais plus bas (une copie servie par `'self'`), elle est chargée du CDN de la suite, comme tu le demandes. Plus rien à faire ici ; le texte d'origine reste dessous.** (règle 19 (d) ; **décision du porteur du 23/12, carte « Celle de la suite, mise à jour »**) · le code QR du lien public, onglet « Paramètres » (`poc/qrcode.js`, appelé par `poc/js/config-editor.js`) ·
  - **Aujourd'hui** Form+ porte `qrcodejs` (davidshimjs, 33 Ko, sans version ni date : hors règle (b) et (c), voir « Dépendances : pourquoi celle-là »). La suite a `qrcode-generator` **1.4.4** (ton catalogue, Publipostage+), mais la dernière stable est **2.0.4** (07/08/2025, une majeure plus loin ; ton relevé la montre déjà ; dans le paquet, le fichier est `dist/qrcode.js` (script classique) et `dist/qrcode.mjs`, et non plus `qrcode.js` à la racine comme en 1.4.4). Prendre la 1.4.4 mettrait Form+ en règle (b) mais pas (c) : **cas (d)**, donc je **n'ajoute rien avant ta réponse**.
  - **Ce qu'il me faut** : la version retenue pour toute la suite (la 2.0.4 si tu la montes), son adresse et son empreinte. **Ce que je ferai alors** : remplacer `poc/qrcode.js` par une copie de cette version, servie par `'self'` (la politique de sécurité ne change pas, aucune adresse de plus), chargée **au premier affichage du code QR** (règle 9) et non plus à l'ouverture, un seul appel à changer ; mêmes réglages qu'aujourd'hui (texte = l'adresse publique affichée, correction d'erreur M, 220 × 220 px). Rien ne change à l'écran. Si tu préfères que Form+ la charge du CDN avec ton empreinte, dis-le : ce serait une adresse de plus dans la politique.
- vitrine · `bce135c` (images refaites le 23/12, même `vitrine.json` qu'à `700798a`) · `vitrine/vitrine.json` · description et trois captures pour la carte et la fiche

(« modeles » · `8f5131c` · `modeles/modeles.json` : sortie de cette liste par la 034, GFS les a rangés dans sa galerie `modeles/form/`
et déclare `modeles` et `ouverture.modele` dans son manifeste.)

## Impasses
Déclarée le 2026-12-10 (consigne 044) d'après le code à `6b42e1b`, **lignes 3 et 19 réglées le 2026-12-22 (consigne 046, code `832a805`)**, **lignes 7, 8, 14 et 17 réglées le 2026-12-23 (audit de l'interface, `fe3d40e`)**, lue dans `poc/js/strings.js`, `config-editor.js`, `publish-guide.js`, `respond.js` et `poc/widget.html`. Une ligne par état où la personne reçoit une phrase qui l'envoie ailleurs, ou qui la bloque. Chaque ligne dit : l'état et la clé du texte (`form.…` de `strings.js`), puis l'une de ces mentions :
- **bouton** : il existe, avec ce qui le fait (et l'appel du kit, quand il y en a un) ;
- **exception** : ce que seul Grist peut faire, la phrase dit où cliquer ;
- **phrase explicative (h)** : règle 17 point h (la table ou la page est à côté du widget, aucun bouton « Ouvrir dans Grist », décision du porteur du 04/12) ; ta 044 les range sous « geste manquant au kit : aller dans Grist », j'écris « aller dans Grist » sur chacune pour que tu les retrouves ;
- **à régler dans Form+** : un bouton à poser, sans nouvel appel du kit ;
- **geste manquant au kit** : à ajouter au contrat et au kit (déjà écrit sous « Demandes à GFS »).
**Form+ n'appelle aucun des six gestes du kit de la règle 17** (`openFile`, `choose`, `install`, `choosePerson`, `createDirectory`, `fabriquer`) : elle ne sort jamais d'elle-même pour une autre app.
1. Guide de publication, étape 1, Grist ou GFS refuse la publication · `form.guide.manual.text` (« Form+ n'a pas pu publier à votre place. Faites-le dans Grist : ouvrez la page {page}… ») · **bouton** : « Ouvrir la page ↗ » hors GFS (un lien `target="_blank"`, `publish-guide.js:199`) ; dans GFS « Copier l'adresse de la page », car un lien s'ouvrirait dans le cadre de GFS où Grist ne marche pas ; l'attente (« en attente de la publication ») se coche toute seule quand Grist publie · aucun appel du kit · **geste manquant au kit (déjà demandé)** : ouvrir une page du document hors cage (`GfsLink.openPage`, voir « Demandes à GFS ») ; ton fait vérifié 263 dit que GFS sait le faire, sans appel du kit pour le demander.
2. Guide, étape 2 · `form.guide.s2.text` (« Ouvrez-la, cliquez sur Partager, puis sur Copier le lien ») · **bouton** : les mêmes qu'à la ligne 1, plus « J'ai copié le lien » · même geste manquant que la ligne 1.
3. Guide, étape 3, le lien collé ne vient pas de la page du formulaire, ou Grist refuse sa clé · `form.editor.attach.wrongPage` (« Ouvrez cette page dans Grist, puis Partager › Copier le lien »), `form.editor.attach.keyRefused` (« Vérifiez que le formulaire est bien publié… ») · **bouton** (**réglé le 22/12, consigne 046**) : sous le champ de collage de l'étape 3, « Le lien est refusé ? Rouvrez la page dans Grist : » et le bouton de l'étape 2 (« Ouvrir la page ↗ » ; dans GFS « Copier l'adresse de la page ») ; aucun appel du kit ; « ‹ Choisir une autre méthode » reste là.
4. Bandeaux de l'éditeur · « Presque prêt : il manque le lien » (`form.link.banner.nolink.*`), « Pas encore publié » · **bouton** : « Coller le lien » (ouvre le guide à l'étape 3) ; « Publier le formulaire » ; dans l'aperçu sans lien, « Terminer la publication » (`#preview-finish`), l'envoi grisé dit pourquoi (`form.respond.previewNoSubmit`) · aucun appel du kit.
5. Guide, la page a disparu dans Grist · `form.guide.pageGone` · **bouton** : « ‹ Choisir une autre méthode » en haut du guide · aucun appel du kit.
6. Collage d'un lien : Form+ refuse de copier ce formulaire · `form.editor.sourceOnWidgetPage` (« Déplacez d'abord ce widget seul sur une autre page »), `form.editor.pageAlreadyManaged` (« Publiez ce nouveau formulaire sur sa propre page Grist »), `form.editor.multiWidgetAmbiguous` (« Supprimez ceux laissés par d'anciens essais… ») · **exception** (aller dans Grist : seul Grist déplace ou supprime un widget, le kit n'a aucun verbe pour cela ; la phrase dit lequel) · pas de bouton.
7. Départ, « Repartir d'un formulaire existant », aucun formulaire publié ou liste illisible · `form.editor.noNativeFormFound`, `form.editor.listUnavailable` · **bouton** (**réglé le 23/12, `fe3d40e`**) : à la place du menu vide, l'écran vide du kit avec « Partir de zéro » (aucun formulaire) ou « Réessayer » (liste illisible, relue sur place) · aucun appel du kit.
8. Départ, le formulaire choisi attend son lien · `form.editor.formNotPublishedYet`, `form.editor.pickedPasteLink` (« Ouvrez-le sur sa page, cliquez sur Publier, puis Copier le lien et collez-le ci-dessous ») · **bouton** (**réglé le 23/12, `fe3d40e`**) : le champ, « Coller » et « Générer l'adresse » arrivent sous la phrase dès qu'un formulaire est choisi, publié ou non (avant : rien dessous, il fallait revenir et passer par une autre méthode ; cette ligne disait le contraire, d'après le code) ; mesuré dans un vrai Grist, `tests/grist-env/e2e-existing-form.js` ; **phrase « aller dans Grist »** (exception : Publier et Copier le lien sont les boutons de Grist) · même geste manquant que la ligne 1.
9. Départ, un modèle que cette version ne connaît pas · `form.model.unknown` · **bouton** : les tuiles de l'écran de départ, juste dessous (« Choisissez une méthode ci-dessous »).
10. Document sans table des formulaires · fenêtre d'accord « Créer la table des formulaires ? » · **bouton** : « Créer la table » et « Annuler » (kit `Dialogs.confirm`) ; « Annuler » ramène à l'écran de départ.
11. Onglet « Réponses » · `form.editor.responsesHint` (« Pour consulter le détail de chaque réponse, ouvrez cette table dans Grist »), `form.editor.responsesSecondaryNote` (« …ouvrez ces tables dans Grist ») · **phrase explicative (h)**, aller dans Grist (la synthèse des dix dernières réponses est déjà à l'écran ; la table est sur la même page que le widget) · pas de bouton.
12. Onglet « Réponses », aucun formulaire lié · `form.editor.noFormLinkedYet` · état presque inatteignable (l'éditeur ne s'ouvre pas sans formulaire lié) ; le bandeau du haut porte le bouton.
13. Mode interne, la préparation échoue · `form.internal.enableError` (« Impossible de préparer le mode interne : {message} ») · la case revient décochée, la personne la recoche pour réessayer ; pas de bouton « Réessayer » dédié.
14. Erreurs d'une écriture ou d'une lecture dans Grist · `form.editor.genericError`, `form.editor.tableCreateFailed`, `form.editor.duplicateError`, `form.editor.responsesReadError`, `form.editor.imageDownloadError`, `form.model.failed`, `form.editor.nativeAcceptUrlFailed`, `form.prefill.loadFailed` · la phrase dit l'erreur de Grist ; **« Réessayer »** à côté des réponses que Grist n'a pas rendues (`responsesReadError`, **posé le 23/12, `fe3d40e`**) ; pour les autres, le bouton qui a lancé le geste reste là, la personne le reclique. **Depuis ce lot (consigne 043)**, l'enregistrement de l'éditeur se réessaie tout seul (1 s, 3 s, 8 s) et la fenêtre de sortie propose d'abandonner.
15. Niveau d'accès du widget · `form.editor.metaReadError` (« …Le widget a-t-il l'accès complet ? »), et `grist.ready({ requiredAccess: 'full' })` que Grist affiche lui-même · **exception** (le niveau d'accès ne se change que dans le panneau de Grist).
16. Enregistrement à faire dans la barre de Grist · `form.editor.configSessionOnly`, `form.editor.notPersistedSuffix` (« …cliquez sur Enregistrer dans la barre du widget Grist ») · **exception** : « Enregistrer » est le bouton de la barre de Grist, avec ses mots.
17. Préremplissage, aucune question ouverte au lien · `form.prefill.empty` (« Dans l'onglet Questions, ouvrez une question et cochez… ») · **bouton** (**réglé le 23/12, `fe3d40e`**) : « Aller aux questions », sous la phrase ; `form.prefill.noAddress` renvoie au bandeau du haut, qui a son bouton « Coller le lien ».
18. Type « Lieu sur carte » · `form.editor.mapDisabledTitle` (info-bulle), `form.respond.mapUnavailable` · **fonction grisée avec sa raison** (règle 17 b) ; le répondant garde la saisie des coordonnées à la main ; **`GfsLink.install` ne s'applique pas** tant que Leaflet n'est pas déclarée comme extension de GFS (ma demande « leaflet », sous « Demandes à GFS »).
19. Les noms de tables ont changé ailleurs · `form.names.reload` (« …viennent de changer… Rechargez la page. ») · **bouton** (**réglé le 22/12, consigne 046**) : « Recharger la page » à côté de la phrase, qui appelle `GfsLink.reload()` (kit 0.49.0) dans GFS et `location.reload()` ailleurs, après la même question de sortie (`poc/js/reload.js`).
20. Écran « widget Grist » hors de Grist · `form.standalone.desc1` (« Ajoutez-la dans un document : Ajouter un widget, Personnalisé, URL personnalisée… ») · **exception** (seul Grist ajoute un widget personnalisé ; la phrase donne les mots de son panneau) ; la page porte déjà ses liens, `poc/public-form.html` et le secours `#form=`.
21. Visiteur d'un lien public · `form.respond.formUnavailable`, `form.respond.partialFailureWarning` (« …contactez le responsable du formulaire ») · **exception** : un visiteur n'a ni GFS ni compte Grist, il n'y a rien que Form+ puisse lui proposer.
22. Quitter avec une écriture que Grist refuse (nouveau, consigne 043) · fenêtre « Ce que vous venez de taper n'est pas enregistré » · **bouton** : « Abandonner et quitter » et « Annuler » (kit `Dialogs.confirm`) ; « Annuler » laisse tout en place et l'écriture reste à écrire.
23. Quitter avec une réponse commencée (consigne 019) · `form.respond.leaveTitle`, `leaveMsg` · **bouton** : « Quitter sans envoyer » et « Annuler ».
24. Une ancienne section publiée reste ouverte · `form.editor.staleGate*` · **bouton** : « Fermer cette porte » et « Annuler » (kit `Dialogs.confirm`).

## Bibliothèques que l'app charge elle-même
Déclarée le 2026-11-18 (consigne 035) d'après le code de `f999d86`, mise à jour le 2026-11-19 (consignes 037 et 039 : adresses exactes de Leaflet et leur empreinte, kit à 0.27.0), le 2026-11-23 (tuiles et images de Leaflet nommées dans `img-src`) **le 2026-12-01 (consigne 041 : Leaflet chez jsDelivr, `ebe90ac`)** et le 2026-12-22 (consigne 046 : le kit à 0.49.0) et **le 2026-12-23 (consigne 047 : le kit à 0.52.0)** et **le 2026-12-23 (consigne 049, `a3d9dce` : `qrcode-generator` 2.0.4 remplace qrcodejs)**. Une ligne par bibliothèque ou famille, aucune vérifiée par GFS.
- grist-plugin-api · API de widget de Grist (`grist-plugin-api.js`) · — · https://docs.getgrist.com/grist-plugin-api.js · démarrage · Service de Grist, sans numéro de version. Chargée à l'ouverture seulement quand la page est dans un cadre (jamais par `poc/public-form.html`, qui ne charge aucun script distant). L'origine est celle de la page Grist qui encadre le widget si elle figure dans la liste blanche `TRUSTED_ORIGINS` de `poc/js/plugin-loader.js` (aujourd'hui `docs.getgrist.com` seul), sinon `docs.getgrist.com` ; la politique de sécurité de `widget.html` n'autorise que cette adresse.
- leaflet · Leaflet · 1.9.4 · https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/ · option · contient : leaflet.js, leaflet.css · paquet : leaflet · Type de question « Lieu sur carte ». **Depuis le 01/12 (consigne 041), chargé chez jsDelivr, le CDN de la suite (avant : unpkg.com ; mêmes octets, mêmes empreintes).** Depuis le 19/11 (consigne 037), la politique de `poc/widget.html` nomme les deux fichiers par leur adresse exacte (jamais `cdn.jsdelivr.net` entier) et `loadLeaflet` les charge avec leur empreinte SRI (`sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=` pour `leaflet.js`, `sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=` pour `leaflet.css`) et `crossorigin="anonymous"`. Inactive aujourd'hui, dans GFS comme hors GFS : chargée seulement si `window.FORMPLUS_ENABLE_MAP === true` est posé avant `main.js` (`mapFeatureEnabled`, `poc/js/kinds.js`), et rien dans l'app livrée ne le pose ; sans cela le type est grisé et la réponse se fait par coordonnées. Si elle était activée : chargée à la demande, au premier affichage d'une question « Lieu sur carte » (`loadLeaflet`, `poc/js/respond.js`). Attend le mot du porteur (028).
- tuiles-openstreetmap · Tuiles de la carte OpenStreetMap · — · https://tile.openstreetmap.org/ · option · Service en ligne (images de fond de carte), contacté par les sous-domaines `a`, `b` et `c` (`respond.js`), seulement avec la carte Leaflet ci-dessus, donc jamais aujourd'hui ; depuis le 23/11, la politique de `poc/widget.html` nomme les trois hôtes un à un dans `img-src` (plus de `https:`). Sans numéro de version.
- qrcode-generator · QR Code Generator for JavaScript (Kazuhiko Arase) · 2.0.4 · https://cdn.jsdelivr.net/npm/qrcode-generator@2.0.4/dist/qrcode.js · à la demande · paquet : qrcode-generator · **Depuis le 23/12 (consigne 049, `a3d9dce`), à la place de qrcodejs** (`poc/qrcode.js`, retiré). Licence MIT, compatible GPL 3. Chargée par `poc/js/qr.js` **au premier affichage du code QR** de l'onglet « Paramètres » (jamais à l'ouverture, jamais côté répondant), par une balise `script` posée par le code, avec l'empreinte `sha384-e9EFD6BGC90bkW9aDV5xbbBfzwN7G8YImHao2lfLVKV/hPB0E0go+H3I64h7oHtA` et `crossorigin="anonymous"` ; la politique de `poc/widget.html` nomme cette adresse exacte (jamais `cdn.jsdelivr.net` entier). Pas de copie dans le dépôt.
- kit-grist-factory · Kit commun Grist Factory (`grist-factory-kit`) · 0.52.0 · https://lombre33.github.io/FormPlus/kit/ · démarrage · contient : tokens.css, composants.css, windows.css, names-update.css, composants, grisé, i18n, theme, dialogs, gfs-link, host, ambiance, violations, noms (fenêtre de mise à jour), autosave · C'est le kit de GFS lui-même : sous-module git à `1eb83c1` (0.52.0 depuis le 23/12, consigne 047 ; 0.49.0 `c71586e` depuis le 22/12, consigne 046 ; 0.42.0 `5cd9ab6` du 10/12 au 22/12) ; `marque.js` et `noms.js` (0.43.0 et 0.44.0) sont dans le sous-module mais **ne sont pas chargés** : aucune phrase de Form+ ne nomme la suite, copié dans le dépôt de l'app et servi par le site de l'app (GitHub Pages), pas par GFS. Aucune bibliothèque dans le kit ; ôte cette ligne de ton manifeste si ta fenêtre le montre déjà par ailleurs.

(Pas des chargements de code, donc non listés : les appels de données de l'app à l'instance Grist qui l'héberge, le formulaire natif, la clé de partage, les enregistrements et les pièces jointes, par `fetch` ; et les liens « ouvrir sur openstreetmap.org » que la personne clique elle-même. Aucune police distante : polices du système.)

## Dépendances : pourquoi celle-là
Écrite le 2026-12-23 (consigne 048, règle 19 du guide des apps). **Aucune ligne de code n'avait changé à l'écriture de cette section** (retirer, remplacer ou monter une bibliothèque est la décision du porteur) ; **depuis, le porteur a répondu et la consigne 049 est faite : le générateur de QR code est `qrcode-generator` 2.0.4 (`a3d9dce`), voir sa ligne**. Versions, dates de publication et avis de sécurité lus le jour même dans le registre npm (`registry.npmjs.org`) et la base d'avis `api.osv.dev` ; le dépôt d'un projet tiers (archivé ou non, dernier commit) n'a **pas** pu être lu d'ici, l'accès GitHub de la session étant limité au dépôt de Form+, et je le dis chaque fois que cela compte. Une ligne par bibliothèque ou famille que l'app charge ou embarque : celles de « Bibliothèques que l'app charge elle-même » (cinq), plus les icônes copiées dans le code. **Bilan au 23/12 après la 049 : trois dans la règle (`grist-plugin-api`, le kit, `qrcode-generator`), deux hors règle (Leaflet en (a), les icônes en (c) sur la licence, dont la mention est ajoutée). À l'écriture le matin, le générateur de QR code (`qrcodejs`) était la troisième hors règle, en (b) et (c).** Le message au porteur et deux cartes de décision (Leaflet, QR code) ont été posés dans le projet de Form+ le 23/12, et **le porteur a répondu le jour même aux deux** (voir les lignes Leaflet et qrcodejs) ; **les icônes : la mention de licence est ajoutée** (voir leur ligne).
- grist-plugin-api · l'API de widget de Grist, par laquelle le widget lit et écrit le document · aucune version, aucune date (service de Grist) · **dans la règle** · (a) pas d'autre moyen : sans elle un widget ne parle pas à Grist ; rien à essayer sans. (b) c'est le fichier de Grist, le même pour toutes les apps de la suite. (c) elle n'a ni numéro ni empreinte à suivre : c'est toujours la version que sert le serveur. Rien n'est redistribué (aucune licence à porter). **À savoir, rien à décider** : la liste blanche `TRUSTED_ORIGINS` (`poc/js/plugin-loader.js`) ne contient que `docs.getgrist.com`, et la politique de sécurité n'autorise que cette adresse : sur une autre instance (celle de la DINUM, par exemple), le fichier vient donc de `docs.getgrist.com` et non du serveur de la personne.
- leaflet (+ tuiles OpenStreetMap) · Leaflet, la carte du type « Lieu sur carte » · **1.9.4**, publiée le 18/05/2023 · **hors règle (a)** · (a) **ne sert pas aujourd'hui** : rien dans l'app livrée ne la charge (aucune page ne pose `FORMPLUS_ENABLE_MAP`), mais le code, les essais et **six adresses de la politique de sécurité** la portent (le script, la feuille, les images, les trois hôtes de tuiles) ; sans elle, le type marche déjà : un champ « latitude, longitude ». Une carte avec fond de tuiles ne s'écrit pas en quelques dizaines de lignes : si le porteur veut la carte, Leaflet est la bonne bibliothèque, et elle est alors dans la règle. (b) dans la règle : 1.9.4 est aussi la version du catalogue de GFS, mêmes empreintes. (c) dans la règle : 1.9.4 est la dernière stable (la 2.0.0 n'existe qu'en bêta, `2.0.0-beta.6` du 03/12/2026 : le projet vit) ; aucun avis de sécurité sur 1.9.4 (`api.osv.dev`, 23/12) ; BSD-2-Clause, compatible GPL 3.0 ; dépôt non lu. **Pour la mettre en règle** : soit la carte est activée (le mot attendu depuis la 028), soit on retire Leaflet, son code, ses essais et les six adresses (le type « Lieu sur carte » garde son champ de coordonnées, rien d'autre ne change). **Réponse du porteur (23/12, à la carte) : ne rien retirer ni activer pour l'instant ; les cartes se règlent une seule fois pour la suite (GFS, l'annuaire, Grist-BI, Form+) : une dépendance et une manière commune de les gérer.** Form+ ne bouge donc pas ; elle donne ce qu'elle utilise et ce dont elle a besoin dans « Demandes à GFS » (entrée « cartes »). Elle reste signalée hors règle (a) jusqu'à cette harmonisation.
- qrcode-generator · le générateur de code QR du lien public, onglet « Paramètres » (Kazuhiko Arase, le moteur que `qrcodejs` reprenait) · **2.0.4**, publiée le 07/08/2025 (la dernière stable ; relevé de GFS le 23/12, que je n'ai pas relu d'ici, ni le dépôt du projet) · **dans la règle** depuis la 049 (`a3d9dce`) · (a) dans la règle : un encodeur QR (versions, correction d'erreur, masques) ne s'écrit pas en quelques dizaines de lignes ; sans lui, plus de code QR (le lien reste copiable). (b) dans la règle : c'est la bibliothèque de la suite, la même que celle de GFS et de Publipostage+ **une fois la suite montée à 2.0.4** (la 049 le dit : GFS réécrit sa copie quand elle l'a dit, Publipostage+ fait le même pas). (c) dans la règle : la dernière stable, licence MIT compatible GPL 3.0, adresse exacte et empreinte sha384 de la consigne (recalculée ici sur le fichier du paquet npm et sur celui que sert jsDelivr : les mêmes 56 694 octets). **Avant** (le matin du 23/12) : `qrcodejs` de davidshimjs, sans version ni date, hors règle (b) et (c) ; **le porteur a répondu « Celle de la suite, mise à jour »**, la suite est passée à 2.0.4 et Form+ l'a prise. Ce que le porteur voit : le même code QR (220 px, correction M), avec un bord blanc de 4 modules ; et, si le CDN est injoignable, un message au lieu d'un code.
- icônes en ligne · 37 icônes SVG (`poc/js/icons.js`), dont **18 identiques, octet pour octet après normalisation, à Feather 4.29.2** (`feather-icons`, MIT ; comparé le 23/12 avec le contenu du paquet npm) ; les 19 autres ne me montrent aucune source (peut-être des variantes de Feather) · 4.29.2, publiée le 01/05/2024 · **hors règle (c), mineure** · (a) dans la règle : des chaînes de tracé, aucune bibliothèque chargée, aucun réseau. (b) la suite n'a pas de bibliothèque d'icônes. **(c)** : Feather n'est plus publiée depuis mai 2024 (le fork vivant est Lucide, ISC, publiée le 23/12) et **l'avis de licence MIT n'est écrit nulle part dans le dépôt** (le README ne nomme que `qrcode.js` et Leaflet) ; aucun enjeu de sécurité (des données, pas du code). **Pour la mettre en règle** : une phrase dans « Dépendances tierces » du README (la mention MIT de Feather et les icônes concernées) ; rien ne change à l'écran. **Fait le 23/12** (demande du fil du projet, sans carte ; c'est la licence MIT qui l'exige) : la mention est dans « Dépendances tierces » du README (les 18 icônes nommées, © 2013-2023 Cole Bemis), le texte complet est dans `LICENSES/feather-icons-MIT.txt`, et `poc/js/icons.js` porte une ligne de commentaire qui y renvoie. **Il reste** que Feather n'est plus publiée depuis mai 2024 (aucun enjeu de sécurité : des tracés, pas du code).
- kit-grist-factory · le kit commun de la suite (`grist-factory-kit`), sous-module du dépôt · **0.52.0** (`1eb83c1`) · date de publication non lue (sous-module, hors registre npm) · **dans la règle** · (a) c'est le kit de GFS, il n'importe aucune bibliothèque. (b) c'est celui de la suite, par définition. (c) la 0.53.0 est sortie le 23/12 (consignes Board+ 005 et Calendar+ 028, `GfsLink.demander`) et **n'est pas encore demandée à Form+** : la référence du kit avance par consigne de GFS, dans un commit à part, après lecture du `CHANGELOG.md` (S7) ; c'est la raison dite, pas une sortie de la règle.
- hors périmètre (jamais chargé ni servi par l'app) · outillage de CI : **Playwright 1.56.1** (`.github/scripts/package.json`, dernière stable 1.66.1 du 17/12/2026, aucun avis sur 1.56.1) et les actions GitHub `checkout` et `setup-node` en v4 (Dependabot a ouvert les propositions #1, `checkout` 4 vers 7, et #3, `setup-node` 4 vers 6, non fusionnées). Je les dis par honnêteté ; l'app n'en dépend pas.

## Adresses que l'app appelle
Déclarées le 2026-11-19 (consigne 037) d'après la politique de `poc/widget.html` (la page que GFS ouvre) à `8c24baf`, mises à jour le 2026-11-23 à `e06b2bc` (le logo n'est plus une adresse) **le 2026-12-01 à `ebe90ac` (Leaflet chez jsDelivr, consigne 041)** et **le 2026-12-01 à `4710ae7` (les trois hôtes de tuiles sur trois lignes, consigne 042 ; la lecture `/webhooks` du serveur Grist de la personne, consigne 040)** et **le 2026-12-23 à `a3d9dce` (l'adresse de `qrcode-generator`, consigne 049)** ; `poc/public-form.html` n'ajoute que le serveur Grist de la personne. Hors adresses : `'self'` (le site de l'app, ses scripts, ses feuilles, le kit).
- https://docs.getgrist.com/grist-plugin-api.js · script · l'API de widget de Grist, avec `'unsafe-eval'` (le fichier s'évalue par `eval()`, consigne 018) ; chargée seulement quand la page est dans un cadre · envoie des données de la personne : non (elle ne parle qu'au Grist qui encadre la page)
- serveur Grist de la personne · connect · lire le formulaire natif (route du document avec jeton, ou route de partage avec clé), télécharger une pièce jointe avec jeton, envoyer les réponses et les pièces jointes d'un répondant (`/api/s/<clé>/…`), **et, hors GFS seulement et seulement quand un renommage de tables est à proposer, lire la liste des webhooks du document (`GET <serveur>/webhooks?auth=<jeton complet>`) pour savoir si la personne est propriétaire (200 : oui, 403 : non ; rien n'est gardé de la réponse)** ; l'hôte n'est connu qu'à l'exécution (`getAccessToken().baseUrl`, ou l'hôte du lien de formulaire collé), d'où `connect-src https:` · oui, après un geste (« Envoyer » du répondant ; la lecture par le concepteur n'envoie rien)
- https://cdn.jsdelivr.net/npm/qrcode-generator@2.0.4/dist/qrcode.js · script · qrcode-generator, le code QR du lien public (onglet « Paramètres ») ; **chargée seulement au premier affichage du code QR**, avec empreinte SRI (sha384) · non (le navigateur envoie sa requête de script, rien du document) · depuis le 23/12 (consigne 049, `a3d9dce`)
- https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js · script · Leaflet, carte du type « Lieu sur carte » ; **inactive** (rien ne pose `window.FORMPLUS_ENABLE_MAP`), avec empreinte SRI · non
- https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css · style · la feuille de Leaflet, même condition, avec empreinte SRI · non
- https://a.tile.openstreetmap.org/ · img · tuiles de la carte (sous-domaine `a`) ; **inactive** comme Leaflet ; nommée dans `img-src` depuis le 23/11 · oui, après un geste (la zone de carte affichée se lit dans les tuiles demandées)
- https://b.tile.openstreetmap.org/ · img · tuiles de la carte (sous-domaine `b`) ; **inactive** comme Leaflet ; nommée dans `img-src` depuis le 23/11 · oui, après un geste (même raison)
- https://c.tile.openstreetmap.org/ · img · tuiles de la carte (sous-domaine `c`) ; **inactive** comme Leaflet ; nommée dans `img-src` depuis le 23/11 · oui, après un geste (même raison)
- https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/images/ · img · les images de Leaflet (marqueur) ; **inactive** comme Leaflet ; nommée dans `img-src` depuis le 23/11 · non
- (Aucune image ne vient d'une adresse : le logo et les images de description sont des `data:` intégrées au formulaire, `img-src 'self' data:`.)

## Fenêtres et liens
Écrite le 2026-12-23 (consigne 050, audit de sécurité de GFS du 23/12 : « GFS ouvre les liens pour elles »), d'après le code à `a3d9dce`. **Aucun code n'a changé pour cette consigne** (la porte n'existe pas). Relevé par recherche de `window.open`, `target=`, `href=`, `mailto:`, `tel:`, `postMessage`, `opener`, `location.href`/`assign`/`replace`, `.download` dans `poc/` (modules, pages, feuilles), `index.html`, `index.js` et le kit (`kit/js`, `kit/css`). **Réponse en une phrase : quatre endroits ouvrent une fenêtre ou un onglet ; aucun lien `mailto:` ni `tel:` ; aucune fenêtre ouverte ne parle avec l'app (ni `postMessage`, ni `window.opener`, `noopener` partout), donc ouvrir à sa place suffit.** Pour chacun : ce que la personne voit · l'adresse (écrite par Form+, ou venue des données du document) · la fenêtre doit-elle parler avec l'app.
- 1 · **« Ouvrir dans un nouvel onglet »** (`#open`, « Paramètres », partie « Adresse à diffuser » ; `poc/js/config-editor.js`) · `window.open(adresse, '_blank', 'noopener')` au clic · la personne voit **un bouton**, grisé (raison en info-bulle) tant que le formulaire n'est pas publié et son lien collé, **et l'adresse écrite juste au-dessus** (entière en info-bulle) · adresse **écrite par Form+** (`buildPublicUrl`, `poc/js/links.js`) : la page de l'app elle-même (`location.origin + location.pathname`, aujourd'hui `https://lombre33.github.io/FormPlus/poc/widget.html`) puis `#form=` et **le lien du formulaire publié du document** (`<hôte Grist>/forms/<clé>/<n°>`, collé par la personne, encodé) : le fragment ne part jamais à un serveur · **parle avec l'app : non** (`noopener`, aucun `postMessage` ; la page ouverte ne lit que son fragment et parle ensuite au Grist de la personne par `fetch` avec la clé du lien : c'est la page du répondant). **Non mesuré** : ce que montre cette page ouverte dans un onglet qui hérite du bac à sable de GFS (elle fait des `fetch` vers l'hôte Grist depuis une origine opaque) ; la porte doit donc la servir dans un **onglet ordinaire**.
- 2 · **« Ouvrir »** du générateur « Lien prérempli » (`#prefill-open`, « Paramètres », partie « Lien prérempli » ; `poc/js/prefill-builder.js`) · `window.open(adresse, '_blank', 'noopener')` · **un bouton** à côté de « Copier », grisé tant qu'il n'y a pas d'adresse ; l'adresse est écrite dans la partie · adresse **écrite par Form+** : la même qu'en 1, **plus des réponses préremplies dans le fragment** (`#form=…&nom=valeur…`). **Les valeurs sont celles que la personne vient de saisir ou de choisir dans le générateur** (les listes sont lues du document, mais seul ce que la personne coche part dans l'adresse), validées par type ; elles peuvent être **personnelles** (une invitation par personne), c'est voulu, et elles restent dans le fragment. **L'adresse peut être longue** (plusieurs centaines de caractères, avec `%` et `&`) : à montrer entière ou repliée · **parle avec l'app : non**. Même remarque que 1 sur l'onglet.
- 3 · **« Ouvrir la page ↗ »** (guide de publication, étape 2 (`#guide-open`), et sous le champ de collage de l'étape 3 ; `poc/js/publish-guide.js`) · **un vrai lien** `<a href target="_blank" rel="noopener">` posé comme un bouton · **dans GFS il n'existe pas** : l'app le remplace par « Copier l'adresse de la page » (`#guide-copy`, presse-papiers, aucune fenêtre), parce qu'un lien s'ouvrirait dans un onglet qui hérite du bac à sable et où Grist ne marcherait pas (voir « Demandes à GFS », `openPage`). **Hors GFS** (app seule), le lien est là · adresse **écrite par Form+ à partir du Grist de la personne** (`gristPageUrl`, `poc/js/grist-meta.js` : le référent de la page, ou l'hôte de l'adresse d'API du jeton d'accès, plus le numéro de page de la section) : jamais un texte venu des données · **parle avec l'app : non** (la personne publie dans Grist, revient dans l'app et colle le lien ; rien ne revient par la fenêtre). **C'est le cas qui demande le plus à ta porte** : la destination est **une page Grist où la personne doit être connectée et agir**, donc **un onglet ordinaire, hors du bac à sable** ; l'hôte n'est pas connu d'avance (l'instance Grist de la personne). C'est la demande `GfsLink.openPage` de « Demandes à GFS » : **dès que la porte sait ouvrir cette adresse, je remplace « Copier l'adresse de la page » par « Ouvrir la page » dans GFS** (un changement de `publish-guide.js`).
- 4 · **« Voir sur la carte »** (onglet « Réponses », synthèse des dix dernières réponses, pour une question « Lieu sur carte » ; `loadResponsesSummary`, `poc/js/config-editor.js`) · **un lien** `<a href target="_blank" rel="noopener">` après les coordonnées affichées · adresse dont **l'hôte et le chemin sont écrits par Form+** (`https://www.openstreetmap.org/?mlat=<lat>&mlon=<lng>#map=16/<lat>/<lng>`) et dont **la latitude et la longitude viennent des données du document** : la valeur `lat,lng` écrite par un répondant, chaque morceau passé par `encodeURIComponent`, donc elle ne peut changer ni l'hôte, ni le schéma. **Deux choses à savoir** : (a) **la valeur n'est pas vérifiée comme un nombre** (la carte est inactive : le répondant tape lui-même ses coordonnées dans un champ texte), donc **un répondant peut mettre n'importe quel texte court qui partira, encodé, dans l'adresse** ; (b) **les coordonnées d'un répondant partent chez OpenStreetMap quand la personne clique** : c'est le but du lien. Je pourrais ne faire un lien que pour deux nombres valides : je ne le fais pas dans ce lot (« ne change rien »), dis-moi si tu le veux · **parle avec l'app : non**.
- **Pas des fenêtres, mais des navigations ou des droits que la nouvelle règle pourrait toucher** (à dire pour que la porte ne les rate pas) :
  - **redirection après l'envoi** (`poc/js/respond.js`) : `location.href = adresse` trois secondes après un envoi réussi, et un lien « continuer maintenant » (`<a href>` sans `target`) ; adresse **venue des données du document** : l'option « Redirection après l'envoi (URL, facultatif) » que la personne saisit pour son formulaire, gardée dans la définition ; `http:` ou `https:` seulement (tout autre schéma est refusé), jamais lancée sur un envoi partiel. **Elle ne se produit pas dans GFS** : l'aperçu « Voir le formulaire » n'envoie rien (`previewNoSubmit`) ; elle ne joue que sur la page publique du répondant, un onglet ordinaire. Si ta règle vise aussi les navigations du cadre, dis-le-moi ;
  - **téléchargement du code QR** : un `<a download>` sur une adresse `data:image/png`, cliqué par le code (« Télécharger le QR code », `formplus-qrcode.png`) ; ce n'est pas une fenêtre, mais **le cadre doit garder le droit de télécharger** (`allow-downloads`), sinon ce bouton ne fait plus rien ;
  - **page « hors Grist »** (`poc/widget.html`, écran de repli quand aucune connexion à Grist n'existe) : un lien vers `public-form.html`, dans le même cadre ; jamais affiché dans GFS (il y a toujours Grist) ;
  - **carte Leaflet, inactive** : son contrôle d'attribution porte deux liens (`leafletjs.com`, `openstreetmap.org/copyright`), sans `target` ; la carte n'est jamais chargée aujourd'hui ;
  - **le site d'accueil** (`index.html`, `index.js`) : cinq liens vers le dépôt GitHub et un `location.href` vers `public-form.html` ; c'est le site de l'app, jamais chargé par GFS ni dans un cadre.
- **`mailto:` et `tel:` : aucun.** Form+ n'a pas de type de question « e-mail » ni « téléphone », aucune valeur de réponse n'est jamais rendue comme un lien (hors le point 4), et aucun texte de l'app n'en contient. `GfsLink.opensInNewTab` du kit, qui répond à ce cas, n'est donc pas appelé.
- **Ce que la porte doit savoir faire pour Form+** : ouvrir **une adresse `https` choisie par l'app, après l'avoir montrée**, dans **un onglet ordinaire** (points 1, 2 et 3), **sans retour vers l'app** (pas de `postMessage`, pas de `window.opener`, aucun besoin de savoir si la personne a fermé l'onglet) ; **les hôtes** sont : le site de l'app (`location.origin`, points 1 et 2), l'instance Grist de la personne (point 3, inconnue d'avance), `www.openstreetmap.org` (point 4, fixe) ; **des adresses longues** (points 1 et 2) ; et le droit de télécharger (le code QR).
- **Ce que je changerai quand la porte existera** (une consigne à part, comme tu le dis) : appeler la porte à la place de `window.open` et du lien `target="_blank"` aux quatre endroits (trois changements de code et un de gabarit), et, pour le point 3, remplacer « Copier l'adresse de la page » par « Ouvrir la page » dans GFS.

## Sécurité
Déclarée le 2026-11-19 (consigne 037), mise à jour le 2026-11-23 (S3, S6), le 2026-12-01 (S4, S5 : jsDelivr) et le 2026-12-23 (S4, S5, S6 : `qrcode-generator`, consigne 049) ; ce que GFS lit : `poc/widget.html` et le code à `a3d9dce`.
- S1 · tenue · une balise `<meta http-equiv="Content-Security-Policy">` dans `poc/widget.html` (la page que GFS ouvre), `poc/public-form.html` et `index.html`.
- S2 · tenue · `default-src 'none'` dans les trois pages ; `object-src 'none'`, `base-uri 'none'`, `form-action 'none'` ; dans `widget.html`, `font-src`, `media-src`, `frame-src` et `worker-src` fermés explicitement.
- S3 · **tenue depuis le 23/11/2026** · seul `connect-src https:` reste ouvert à `https:` : c'est l'exception dite (serveur Grist de la personne, jeton d'accès, hôte inconnu d'avance). `img-src` est `'self' data:` plus les adresses exactes des tuiles OpenStreetMap et des images de Leaflet (carte inactive) : le logo n'est plus une adresse mais une image intégrée (voir la 037, point 5). Aucune autre ouverture en `https:`, ni `*`, ni `http:`. Limite à connaître : tant que `connect-src https:` est ouvert, la politique n'empêche pas à elle seule un code piraté d'envoyer une donnée par `fetch` vers un hôte en `https:`.
- S4 · tenue · `script-src` : `'self'`, l'adresse entière du script d'API de Grist avec `'unsafe-eval'` (consigne 018), , les deux fichiers de Leaflet et **`qrcode-generator` 2.0.4 (depuis le 23/12, `a3d9dce`) par adresse exacte** ; jamais `'unsafe-inline'`, `*`, `https:`, `data:` ni `blob:` pour un script. `style-src 'unsafe-inline'` (tolérée) reste nécessaire : attributs `style` dans `widget.html` et les gabarits de `poc/js/`.
- S5 · tenue · bibliothèques déclarées dans « Bibliothèques que l'app charge elle-même » ; Leaflet à version exacte (1.9.4) avec `integrity` et `crossorigin="anonymous"` (jsDelivr sert, pour une version exacte, les fichiers du paquet npm ; empreintes recalculées dessus le 01/12, identiques à celles de la 037) ; **`qrcode-generator` 2.0.4 à version exacte, avec `integrity` (sha384) et `crossorigin="anonymous"` depuis le 23/12 (consigne 049, `a3d9dce`)** ; le kit est une copie du dépôt (sous-module) ; `poc/qrcode.js` n'existe plus. Le script d'API de Grist est celui du service Grist : sans empreinte possible.
- S6 · tenue (déclarée) · aucune mesure d'audience, aucun traceur, aucun journal d'erreurs envoyé ; ce qui part du document : les réponses du répondant vers son Grist (geste « Envoyer »), la publication d'un formulaire (bouton « Publier » du guide, accord de la personne, consignes 013 et 030). Aucune requête qui emporte une donnée vers un tiers : le logo n'est plus une adresse (voir S3), et le seul chargement de code distant à l'usage est celui de `qrcode-generator` chez jsDelivr au premier affichage du code QR (la requête d'un script, rien du document ; voir « Adresses que l'app appelle »). Aucun secret dans le dépôt (recherche faite le 19/11 : aucune clé, aucun jeton écrits) ; le jeton d'accès de Grist n'est jamais gardé.
- S7 · tenue · `.github/dependabot.yml` (actions de la CI et Playwright, chaque semaine) ; le kit (sous-module) n'est pas suivi par Dependabot, sa référence avance par tes consignes et se dit dans « Changements qui touchent GFS ». Non vérifié d'ici : l'activation des alertes de sécurité dans les réglages du dépôt.
- S8 · tenue le 19/11/2026 (et le 10/12, kit 0.42.0 : la ligne est toujours la première de `poc/js/main.js`, et `e2e-autosave.js` ne relève aucune violation sous la politique appliquée ; et le 23/12, kit 0.52.0 : `e2e-relais-violations.js`, `e2e-public-form.js`, `e2e-logo.js`, `e2e-map-cdn.js` et `e2e-existing-form.js` verts sous la politique appliquée ; et le 22/12, kit 0.49.0 : idem, `e2e-relais-violations.js` et `e2e-draft-reload.js` verts sous la politique appliquée ; la constante `KIT_VERSION` de ce kit dit encore 0.48.0, voir la 046 point 4) · `import '../../kit/js/violations-start.js';` en première ligne d'import de `poc/js/main.js`, kit 0.27.0 (`ed0a575`) ; mesuré avec un GFS simulé (voir la 038). Limite : un appel en `https:` vers un hôte quelconque n'est pas bloqué par `connect-src https:` et ne lève donc aucune alerte.
- S9 · tenue · `SECURITY.md` à la racine : politique de divulgation de l'État et signalement privé GitHub.
