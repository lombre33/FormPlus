# Carte interactive (type de question « Lieu sur carte »)

## Pourquoi c'est la seule dépendance externe du widget

FormPlus est zéro-dépendance par architecture (voir `04-architecture.md`) : aucun build, aucun
script tiers, tout servi tel quel par GitHub Pages. Le type de question « Lieu sur carte », pour
afficher une vraie carte cliquable (fond OpenStreetMap), est la seule exception : il charge la
bibliothèque [Leaflet](https://leafletjs.com/) depuis un CDN (`cdn.jsdelivr.net`, le CDN de la suite depuis le 25/11/2026, consigne GFS 041), à la demande, et
seulement si une question de ce type existe dans le formulaire ouvert.

Comme on ne sait pas à l'avance si la plateforme qui héberge le widget autorise ce script tiers
(règles réseau, CSP…), la fonctionnalité est **grisée par défaut**.

## Comportement selon l'activation

- **Désactivée (par défaut, y compris sur la version autonome GitHub Pages)** : dans l'éditeur, le
  type « Lieu sur carte » reste visible dans le sélecteur de type mais ne peut pas être choisi pour
  une NOUVELLE question (bouton grisé, infobulle explicative). Une question déjà configurée avec ce
  type (par exemple créée sur une plateforme où la fonctionnalité est active) reste normalement
  éditable. Côté répondant, la question se dégrade en simple champ texte « latitude, longitude » :
  aucune requête vers le CDN, aucune carte chargée.
- **Activée** : l'éditeur propose le type normalement ; côté répondant, un vrai fond de carte
  OpenStreetMap s'affiche, cliquable pour poser un point (la valeur enregistrée est strictement la
  même chaîne `"latitude,longitude"` dans les deux cas — changer le réglage n'affecte jamais les
  données déjà collectées ni la colonne Grist de destination).

## Activer la carte interactive hors GFS (autonome)

Sur GitHub Pages ou toute plateforme qui n'est pas Grist Factory Suite (GFS), c'est à l'hébergeur de
l'autoriser lui-même :

1. **Poser le réglage AVANT le chargement du widget**, dans la page qui l'héberge (avant la balise
   `<script type="module" src=".../main.js">`) :
   ```html
   <script>window.FORMPLUS_ENABLE_MAP = true;</script>
   ```
2. **Autoriser en CSP** (ou équivalent liste blanche réseau) :
   - le script `https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js` et la feuille de style
     `https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css` (`script-src`/`style-src`) — ou héberger ces
     deux fichiers soi-même et changer `LEAFLET_CDN_URL`/`LEAFLET_CDN_CSS` dans `poc/js/kinds.js` ;
     **depuis la consigne GFS 037, `poc/widget.html` nomme déjà ces deux adresses exactes** (jamais
     `cdn.jsdelivr.net` entier, règle S4) et `loadLeaflet` les charge avec leur empreinte SRI
     (`LEAFLET_CDN_JS_INTEGRITY`/`LEAFLET_CDN_CSS_INTEGRITY`) : changer de version, c'est changer les
     adresses ET les deux empreintes (`npm pack leaflet@<version>`, puis `openssl dgst -sha256 -binary
     dist/leaflet.js | openssl base64 -A`, précédé de `sha256-`) ;
   - les tuiles `https://{a,b,c}.tile.openstreetmap.org` (`img-src` ; Leaflet les charge comme des
     images, pas par `fetch`) et les images de Leaflet sous `https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/images/`
     (marqueur) : **depuis le 23 nov 2026, `poc/widget.html` les nomme une à une** dans `img-src`
     (plus de `https:` : le logo n'est plus une adresse, voir `GFS-ETAT.md`, « Adresses que l'app
     appelle »). Un autre fournisseur de tuiles, c'est une autre adresse à ajouter à `img-src`.

   Attention au réglage de l'étape 1 sur `poc/widget.html` : sa CSP n'a ni `'unsafe-inline'` ni
   empreinte pour un script, donc une balise `<script>` en ligne y serait refusée. Il faut soit un
   petit fichier du dépôt chargé en classique avant `main.js` (comme `js/gfs-pending.js`), soit
   l'empreinte `'sha256-…'` de la balise ajoutée à `script-src`.

Rien d'autre à faire côté Grist : la colonne de destination reste une colonne Texte ordinaire,
comme pour tout autre type de question texte libre.

## Dans GFS : un mécanisme différent, pas encore actif

Le guide des apps de GFS (`consignes/form/001-guide-des-apps.md`, section 1.1, règle 9) range Leaflet
dans la bibliothèque d'une **extension** (non native : FormPlus marche très bien sans elle). Dans ce
cas, FormPlus ne doit **ni fixer lui-même l'adresse CDN, ni inventer sa propre CSP** : il se contente de
**demander** l'identifiant et la version exacte dans son `GFS-ETAT.md` (fait le 21/10/2026, section
« Demandes à GFS ») ; c'est GFS qui choisit l'adresse (CDN figé ou copie vendorisée pour un réseau
fermé), l'ajoute à son catalogue et répond par une consigne.

Tant que GFS n'a pas répondu (l'étape « liste des bibliothèques » du plan n'est pas commencée), le
mécanisme autonome ci-dessus (`window.FORMPLUS_ENABLE_MAP` + adresse jsDelivr câblée dans
`poc/js/kinds.js`) reste la version provisoire, valable **hors GFS**. Une fois la réponse reçue, cette
page et `LEAFLET_CDN_URL`/`LEAFLET_CDN_CSS` seront mis à jour avec l'adresse que GFS donnera, sans rien
changer côté répondant ni à la colonne Grist de destination.

## Où c'est implémenté

- `poc/js/kinds.js` : `mapFeatureEnabled()`, `LEAFLET_CDN_URL`, `LEAFLET_CDN_CSS`.
- `poc/js/config-editor.js` : bouton de type grisé quand désactivé (`wireKindSelector`).
- `poc/js/respond.js` : rendu (carte réelle ou repli texte) et chargement à la demande
  (`renderExtraQuestion`, `wireMaps`, `loadLeaflet`).
