// Textes de l'interface de FormPlus, français et anglais côte à côte (kit, js/i18n.js). Préfixe
// `form.` ; ce que la personne écrit dans un formulaire (questions, aides) n'est jamais ici, il
// reste tel qu'elle l'a écrit. Une section par fichier qui s'en sert, pour s'y retrouver.
import { I18n } from '../../kit/js/i18n.js';

export const STRINGS = {
  // ───────────────────────── Générique, partagé entre plusieurs écrans ─────────────────────────
  'form.loadingGeneric': { fr: 'Chargement…', en: 'Loading…' },
  'form.connecting': { fr: 'Connexion à Grist…', en: 'Connecting to Grist…' },
  'form.diagLabel': { fr: 'Diagnostic', en: 'Diagnostics' },
  'form.themeToggleTitle': { fr: 'Changer de thème', en: 'Switch theme' },

  // ───────────────────────── widget.html : étape 1, démarrage ─────────────────────────
  'form.start.question': { fr: 'Comment voulez-vous démarrer ?', en: 'How do you want to start?' },
  'form.start.existingTitle': { fr: "Repartir d'un formulaire existant", en: 'Start from an existing form' },
  'form.start.existingDesc': {
    fr: 'Utiliser un formulaire natif déjà publié dans ce document. Form+ en crée une copie dédiée, sans jamais modifier l\'original.',
    en: 'Use a native form already published in this document. Form+ creates a dedicated copy of it, without ever changing the original.',
  },
  'form.start.scratchTitle': { fr: 'Partir de zéro', en: 'Start from scratch' },
  'form.start.scratchDesc': {
    fr: "Créer un formulaire natif vide, juste pour obtenir son adresse de partage.",
    en: 'Create an empty native form, just to get its share address.',
  },
  'form.start.haveLink': { fr: 'Vous avez déjà un lien de formulaire ?', en: 'Already have a form link?' },
  'form.start.back': { fr: '‹ Changer de méthode', en: '‹ Change method' },
  'form.start.noFormText': {
    fr: 'Form+ peut créer le formulaire et sa table pour vous.',
    en: 'Form+ can create the form and its table for you.',
  },
  'form.start.listUnavailableText': { fr: "La liste des formulaires n'a pas pu être lue dans Grist.", en: 'The list of forms could not be read from Grist.' },
  'form.start.pickLabel': { fr: 'Formulaire natif trouvé dans ce document', en: 'Native form found in this document' },

  // ───────────────────────── widget.html : « Partir de zéro » ─────────────────────────
  'form.scratch.tableLabel': { fr: 'Table qui recevra les réponses', en: 'Table that will receive the answers' },
  'form.scratch.newTableOpt': { fr: 'Nouvelle table (vide)', en: 'New table (empty)' },
  'form.scratch.existingTableOpt': { fr: 'Table existante', en: 'Existing table' },
  'form.scratch.newNameLabel': { fr: 'Nom de la nouvelle table, réponses par défaut', en: 'Name of the new table, defaults to responses' },
  'form.scratch.defaultTableName': { fr: 'Réponses', en: 'Responses' },
  'form.scratch.newNameHint': {
    fr: 'Si une table de ce nom existe déjà, elle est réutilisée ; sinon Form+ la crée pour vous.',
    en: 'If a table with this name already exists, it is reused; otherwise Form+ creates it for you.',
  },
  'form.scratch.pickExistingLabel': { fr: 'Table à utiliser', en: 'Table to use' },
  'form.scratch.existingHint': {
    fr: 'Form+ ajoute à Grist une nouvelle page avec un formulaire vide, relié à cette table existante.',
    en: 'Form+ adds a new page to Grist with an empty form, linked to this existing table.',
  },
  'form.scratch.createBtn': { fr: 'Créer le formulaire', en: 'Create the form' },

  // ───────────────────────── widget.html : lien d'un formulaire existant ─────────────────────────
  'form.link.label': { fr: "Lien du formulaire (bouton « Copier le lien » du formulaire)", en: 'Form link (the form\'s "Copy link" button)' },
  'form.link.pasteBtn': { fr: 'Coller', en: 'Paste' },
  'form.link.pasteTitle': { fr: 'Lire le presse-papiers', en: 'Read the clipboard' },
  'form.link.generateBtn': { fr: "Générer l'adresse", en: 'Generate the address' },

  // ───────────────────────── widget.html : onglets de l'éditeur ─────────────────────────
  'form.tabs.questions': { fr: 'Questions', en: 'Questions' },
  'form.tabs.responses': { fr: 'Réponses', en: 'Responses' },
  'form.tabs.settings': { fr: 'Paramètres', en: 'Settings' },
  'form.tabs.label': { fr: 'Parties du formulaire', en: 'Form sections' },
  'form.questions.emptyTitle': { fr: 'Aucune question pour le moment', en: 'No question yet' },
  'form.questions.emptyText': { fr: 'Ajoutez la première avec le bouton ci-dessous.', en: 'Add the first one with the button below.' },
  'form.responses.emptyTitle': { fr: 'Aucune réponse pour le moment', en: 'No response yet' },
  'form.responses.emptyText': { fr: 'Elles arriveront dans la table « {table} ».', en: 'They will arrive in the “{table}” table.' },
  'form.responses.emptyBtn': { fr: 'Voir l’adresse à diffuser', en: 'See the address to share' },
  // Un bouton grisé dit pourquoi (consigne GFS 047) : en infobulle, et au clic.
  // Le repli des longues explications (ui.js moreHtml, widget.html) : la phrase utile reste, le reste s'ouvre d'un clic. Clé « …More » = la suite, mot pour mot.
  'form.more': { fr: 'En savoir plus', en: 'Learn more' },
  'form.retry': { fr: 'Réessayer', en: 'Try again' },
  'form.busy': { fr: 'En cours…', en: 'In progress…' },
  'form.settings.needPublished': { fr: 'Disponible une fois le formulaire publié et son lien collé.', en: 'Available once the form is published and its link pasted.' },
  'form.editor.alreadyFirst': { fr: 'Cette question est déjà la première.', en: 'This question is already the first one.' },
  'form.editor.alreadyLast': { fr: 'Cette question est déjà la dernière.', en: 'This question is already the last one.' },
  'form.editor.typeListAria': { fr: 'Type de la question', en: 'Question type' },

  // ───────────────────────── widget.html : Paramètres, adresse ─────────────────────────
  'form.settings.urlHeading': { fr: 'Adresse à diffuser', en: 'Address to share' },
  'form.settings.urlDesc': {
    fr: 'Sur le domaine Grist, sans compte, sans règle d\'accès. Le répondant ne peut lire aucune réponse.',
    en: "On the Grist domain, no account, no access rule. The respondent cannot read any answer.",
  },
  'form.settings.changeSourceBtn': { fr: 'Changer de formulaire source', en: 'Change source form' },
  'form.settings.copyBtn': { fr: "Copier l'adresse", en: 'Copy the address' },
  'form.settings.copiedBtn': { fr: 'Copiée', en: 'Copied' },
  'form.settings.openBtn': { fr: 'Ouvrir dans un nouvel onglet', en: 'Open in a new tab' },
  'form.settings.doneBtn': { fr: 'Voir le formulaire', en: 'View the form' },
  'form.settings.qrTitle': { fr: 'QR code', en: 'QR code' },
  'form.settings.qrLoadError': { fr: 'Le code QR n’a pas pu être chargé (réseau coupé ou adresse bloquée). Cliquez de nouveau sur le bouton pour réessayer, ou copiez l’adresse.', en: 'The QR code could not be loaded (network down or address blocked). Click the button again to retry, or copy the address.' },
  'form.settings.qrDownloadBtn': { fr: 'Télécharger le QR code', en: 'Download the QR code' },

  // ───────────────────────── widget.html : Apparence et personnalisation ─────────────────────────
  'form.appearance.heading': { fr: 'Apparence et personnalisation', en: 'Appearance and customization' },
  'form.appearance.desc': {
    fr: 'Facultatif. Sans réglage, le formulaire garde le titre du formulaire natif et le thème sobre par défaut.',
    en: "Optional. Without any setting, the form keeps the native form's title and the plain default theme.",
  },
  'form.appearance.titleLabel': { fr: 'Titre du formulaire', en: 'Form title' },
  'form.appearance.titlePlaceholder': { fr: 'Repris du formulaire natif si laissé vide', en: "Taken from the native form if left empty" },
  'form.appearance.descLabel': { fr: 'Description', en: 'Description' },
  'form.appearance.descPlaceholder': { fr: 'Facultatif', en: 'Optional' },
  'form.appearance.logoLabel': { fr: "Logo ou image d'en-tête", en: 'Logo or header image' },
  'form.appearance.logoLegacyNote': {
    fr: 'L\'ancien logo, saisi par adresse, n\'est plus affiché : les images sont maintenant dans le formulaire. Collez une image ou prenez une pièce jointe du document pour le remplacer.',
    en: 'The former logo, entered as a web address, is no longer shown: images are now stored inside the form. Paste an image or pick an attachment from the document to replace it.',
  },
  'form.appearance.emojiLabel': { fr: "Icône d'en-tête (emoji, facultatif, remplace le logo)", en: 'Header icon (emoji, optional, replaces the logo)' },
  'form.appearance.accentLabel': { fr: "Couleur d'accent", en: 'Accent color' },
  'form.appearance.resetColorBtn': { fr: 'Réinitialiser la couleur', en: 'Reset the color' },
  'form.appearance.cornerLabel': { fr: 'Forme des coins (page du répondant)', en: 'Corner shape (respondent page)' },
  'form.appearance.cornerSoft': { fr: 'Arrondi doux', en: 'Soft rounding' },
  'form.appearance.cornerBold': { fr: 'Arrondi prononcé', en: 'Bold rounding' },
  'form.appearance.moodLabel': { fr: 'Ambiance de fond (page du répondant)', en: 'Background mood (respondent page)' },
  'form.appearance.moodFlat': { fr: 'Neutre', en: 'Flat' },
  'form.appearance.moodTinted': { fr: 'Bandeau teinté', en: 'Tinted band' },
  'form.appearance.progressLabel': { fr: 'Afficher une barre de progression', en: 'Show a progress bar' },
  'form.appearance.submitLabel': { fr: "Texte du bouton d'envoi", en: 'Submit button text' },
  'form.appearance.submitPlaceholder': { fr: 'Envoyer', en: 'Submit' },
  'form.appearance.endMsgLabel': { fr: "Message affiché après l'envoi", en: 'Message shown after submission' },
  'form.appearance.endMsgPlaceholder': { fr: 'Merci, votre réponse a bien été enregistrée.', en: 'Thank you, your answer has been recorded.' },
  'form.appearance.redirectLabel': { fr: "Redirection après l'envoi (URL, facultatif)", en: 'Redirect after submission (URL, optional)' },

  // ───────────────────────── widget.html : Mode interne ─────────────────────────
  'form.internal.heading': { fr: 'Mode interne', en: 'Internal mode' },
  'form.internal.desc': {
    fr: 'Pour un formulaire ouvert directement sur une page de ce document Grist (pas via le lien public), par des personnes qui ont déjà un compte et un accès au document.',
    en: 'For a form opened directly on a page of this Grist document (not via the public link), by people who already have an account and access to the document.',
  },
  'form.internal.descMore': {
    fr: 'Permet de réserver certaines questions à certaines adresses. Donnez d\'abord à ces personnes un accès en écriture au document (règle d\'accès ou rôle Éditeur) : sans ça, le mode interne ne peut pas fonctionner pour elles. Confort d\'affichage, pas une protection : seules les règles d\'accès du document protègent vraiment une donnée sensible.',
    en: 'Lets you reserve some questions to specific addresses. First give these people write access to the document (an access rule or Editor role): without that, internal mode cannot work for them. A display convenience, not real protection: only the document\'s access rules truly protect sensitive data.',
  },
  'form.internal.toggleLabel': { fr: 'Activer le mode interne', en: 'Enable internal mode' },
  'form.internal.enabling': { fr: 'Préparation du mode interne…', en: 'Setting up internal mode…' },
  'form.internal.enabled': { fr: 'Mode interne activé.', en: 'Internal mode enabled.' },
  'form.internal.enableError': { fr: "Impossible de préparer le mode interne : {message}", en: 'Could not set up internal mode: {message}' },

  // ───────────────────────── widget.html : répondant, secours ─────────────────────────
  'form.respond.configBtn': { fr: 'Configuration', en: 'Configuration' },
  'form.standalone.desc1': {
    fr: 'Cette page est un widget Grist. Dans un document : Ajouter un widget, Personnalisé, URL personnalisée, puis collez l\'adresse de cette page. Niveau d\'accès : accès complet, pour gérer les questions.',
    en: 'This page is a Grist widget. In a document: Add widget, Custom, Custom URL, then paste this page\'s address. Access level: full access, to manage the questions.',
  },
  'form.standalone.publicFormA': {
    fr: 'Pour répondre à un formulaire hors de Grist (sans passer par une page Grist), utilisez',
    en: 'To answer a form outside of Grist (without going through a Grist page), use',
  },
  'form.standalone.publicFormB': {
    fr: 'avec le lien du formulaire après',
    en: "with the form's link after",
  },
  'form.standalone.publicFormC': {
    fr: ', ne rend que les champs natifs, pas les questions supplémentaires.',
    en: ', it only renders the native fields, not the extra questions.',
  },
  'form.standalone.fallbackA': {
    fr: "Secours : l'URL du widget peut elle-même contenir le lien du formulaire,",
    en: "Fallback: the widget's own URL can itself contain the form's link,",
  },
  'form.standalone.fallbackB': {
    fr: '. Le mode répondant fonctionne alors même sans options enregistrées.',
    en: '. The respondent mode then works even without saved options.',
  },

  // ───────────────────────── main.js : boutons posés en JS au démarrage ─────────────────────────
  'form.main.addQuestionBtn': { fr: 'Ajouter une question', en: 'Add a question' },
  'form.main.resetBtn': { fr: 'Réinitialiser les questions', en: 'Reset the questions' },
  'form.main.themeToLight': { fr: 'Passer en thème clair', en: 'Switch to light theme' },
  'form.main.themeToDark': { fr: 'Passer en thème sombre', en: 'Switch to dark theme' },

  // ───────────────────────── config-editor.js : messages génériques ─────────────────────────
  'form.editor.notPersistedSuffix': {
    fr: ' Non persisté : cliquez sur <strong>Enregistrer</strong> dans la barre du widget Grist pour conserver ce changement.',
    en: ' Not saved yet: click <strong>Save</strong> in the Grist widget bar to keep this change.',
  },
  'form.editor.savedGeneric': { fr: 'Enregistré.', en: 'Saved.' },
  'form.editor.colorReset': { fr: 'Couleur réinitialisée.', en: 'Color reset.' },
  'form.editor.questionsReset': { fr: 'Questions réinitialisées.', en: 'Questions reset.' },
  'form.editor.genericError': { fr: 'Erreur : {message}', en: 'Error: {message}' },

  // generate() : lien collé
  'form.editor.linkNotRecognized': {
    fr: 'Lien non reconnu. Il doit contenir <code>/forms/&lt;clé&gt;/&lt;numéro&gt;</code>.',
    en: 'Link not recognized. It must contain <code>/forms/&lt;key&gt;/&lt;number&gt;</code>.',
  },
  'form.editor.severalLinks': {
    fr: 'Il y a plus d’un lien dans ce champ. Collez un seul lien de formulaire à la fois.',
    en: 'There is more than one link in this field. Paste one form link at a time.',
  },
  // Audit du 23 déc 2026 : coller le lien d'un formulaire que Form+ gère déjà.
  'form.editor.alreadyManagedTitle': { fr: 'Formulaire déjà géré par Form+', en: 'Form already managed by Form+' },
  'form.editor.alreadyManagedMsg': {
    fr: 'Ce lien est celui du formulaire que Form+ gère déjà ici. Rien n’a été recréé : vos questions et vos réglages sont conservés, seul le lien est mis à jour.',
    en: 'This link is the form Form+ already manages here. Nothing was recreated: your questions and settings are kept, only the link is updated.',
  },
  'form.editor.alreadyManagedOther': {
    fr: 'Ce formulaire est déjà géré par Form+ (c’est la copie d’un autre formulaire de ce document). Collez le lien du formulaire d’origine, pas celui de sa copie.',
    en: 'This form is already managed by Form+ (it is the copy of another form in this document). Paste the link of the original form, not of its copy.',
  },
  'form.editor.searchingPage': { fr: 'Recherche de la page du formulaire…', en: "Looking up the form's page…" },
  'form.editor.metaReadError': {
    fr: "Impossible de lire les métadonnées du document ({message}). Le widget a-t-il l'accès complet ?",
    en: "Could not read the document's metadata ({message}). Does the widget have full access?",
  },
  'form.editor.sectionMissing': {
    fr: "Cette section de formulaire n'existe pas dans ce document. Le lien vient-il bien d'ici ?",
    en: "This form section doesn't exist in this document. Does the link really come from here?",
  },
  // Consigne GFS 012, point 2 : ajouter une section à une page recharge tous ses cadres de
  // widgets personnalisés (comportement natif de Grist, mesuré avec et sans GFS) - si ce widget
  // est sur la même page que le formulaire natif collé, dupliquer ce formulaire recharge CE
  // cadre avant que la configuration n'ait pu être enregistrée : aucune ligne écrite, et chaque
  // nouvel essai ajoute une copie orpheline de plus.
  'form.editor.sourceOnWidgetPage': {
    fr: 'Rien n\'a été créé : ce widget est sur la même page que ce formulaire, et la copie le rechargerait avant l\'enregistrement. Déplacez ce widget seul sur une autre page, puis collez à nouveau ce lien.',
    en: 'Nothing was created: this widget is on the same page as this form, and the copy would reload it before saving. Move this widget alone to another page, then paste this link again.',
  },
  'form.editor.pageAlreadyManaged': {
    fr: 'Cette page porte déjà un autre formulaire géré par Form+ (n° {vsId}) : un même lien public ouvrirait les deux. Publiez ce nouveau formulaire sur sa propre page Grist, puis collez son lien ici.',
    en: 'This page already hosts another form managed by Form+ (no. {vsId}): a single public link would open both. Publish this new form on its own Grist page, then paste its link here.',
  },
  'form.editor.duplicating': { fr: "Duplication du formulaire (le vôtre n'est jamais modifié)…", en: 'Duplicating the form (yours is never modified)…' },
  'form.editor.duplicateError': { fr: 'Impossible de dupliquer ce formulaire ({message}).', en: 'Could not duplicate this form ({message}).' },
  'form.editor.dupNote': {
    fr: 'Copie du formulaire créée pour Form+, le vôtre est inchangé. ',
    en: 'A copy of the form was created for Form+, yours is unchanged. ',
  },
  // Consigne GFS 013, points 3 et 4 : avant de rendre quoi que ce soit public, dire en mots
  // simples ce que le lien va ouvrir, et n'écrire qu'après un geste explicite de la personne.
  'form.editor.publishDisclosureTitle': {
    fr: 'Publier une copie de ce formulaire ?',
    en: 'Publish a copy of this form?',
  },
  'form.editor.publishDisclosureMsg': {
    fr: 'Form+ copie ce formulaire et publie la copie tout de suite. Toute personne qui a le lien pourra ajouter une ligne à la table « {table} », dans toutes ses colonnes, même celles que le formulaire ne montre pas, sans rien lire, modifier ni supprimer. Votre formulaire d\'origine ne change pas.',
    en: 'Form+ copies this form and publishes the copy right away. Anyone with the link will be able to add a row to the table "{table}", in all its columns, even ones the form does not show, but never read, change or delete one. Your original form does not change.',
  },
  'form.editor.publishDisclosureConfirmBtn': { fr: 'Publier la copie', en: 'Publish the copy' },
  'form.editor.publishDeclined': {
    fr: 'Publication annulée : rien n\'a été créé, ce formulaire reste privé.',
    en: 'Publication cancelled: nothing was created, this form stays private.',
  },
  'form.editor.configSavedDoc': { fr: 'Configuration enregistrée dans le document.', en: 'Configuration saved in the document.' },
  'form.editor.configSessionOnly': {
    fr: 'Configuration posée dans cette session seulement : cliquez sur <strong>Enregistrer</strong> dans la barre du widget pour la conserver.',
    en: 'Configuration set for this session only: click <strong>Save</strong> in the widget bar to keep it.',
  },
  'form.editor.multiWidgetAmbiguous': {
    fr: 'Plusieurs widgets Form+ sont sur la page {page} : impossible de savoir lequel enregistrer. Supprimez ceux laissés par d\'anciens essais, gardez celui-ci, puis cliquez de nouveau sur Générer l\'adresse.',
    en: 'Several Form+ widgets are on page {page}: impossible to know which one to save to. Remove those left by earlier attempts, keep this one, then click Generate the address again.',
  },
  'form.editor.pageUnreadable': {
    fr: 'Impossible de lire l\'adresse de la page Grist de ce widget. L\'adresse à diffuser mène donc à la page du formulaire natif (page {page}), qui se verra aussi.',
    en: 'Could not read the address of this widget\'s Grist page. The address to share therefore leads to the native form\'s page (page {page}), which will show too.',
  },
  'form.editor.samePageExtra': { fr: ', avec {n} widgets personnalisés dessus', en: ', with {n} custom widgets on it' },
  'form.editor.samePageWarning': {
    fr: 'Le widget est sur la même page ({page}) que le formulaire natif{extra} : l\'adresse fonctionnera, mais le montrera aussi. Pour l\'éviter, déplacez ce widget seul sur une autre page : la clé reste valable.',
    en: 'The widget is on the same page ({page}) as the native form{extra}: the address will work, but will show it too. To avoid this, move this widget alone to another page: the key stays valid.',
  },
  'form.editor.cleanPage': {
    fr: 'Le widget est seul sur la page {widgetPage}, le formulaire natif est sur la page {formPage} : l\'adresse ne montrera que ce widget.',
    en: 'The widget is alone on page {widgetPage}, the native form is on page {formPage}: the address will only show this widget.',
  },
  'form.editor.clipboardReadDenied': { fr: 'Lecture du presse-papiers refusée : collez le lien dans le champ avec Ctrl+V.', en: 'Clipboard read denied: paste the link into the field with Ctrl+V.' },
  'form.editor.copyFallbackMsg': { fr: 'Copiez cette adresse :', en: 'Copy this address:' },

  // createEmptyForm()
  'form.editor.pickTable': { fr: 'Choisissez une table.', en: 'Choose a table.' },
  'form.editor.creating': { fr: 'Création en cours…', en: 'Creating…' },
  'form.editor.giveTableName': { fr: 'Indiquez un nom de table.', en: 'Enter a table name.' },
  'form.editor.tableCreateFailed': { fr: "La table n'a pas pu être créée.", en: 'The table could not be created.' },

  // ───────────────────────── publish-guide.js : guide de publication (après « Créer le formulaire ») ─────────────────────────
  // Les noms de boutons (Publier, Partager, Copier le lien, Aperçu) sont ceux de Grist dans la langue du
  // widget, qui suit celle de Grist : mesurés sur un vrai Grist en français (9 nov 2026).
  'form.guide.pageName': { fr: 'Formulaire {table}', en: 'Form {table}' },
  'form.guide.cancel': { fr: '‹ Choisir une autre méthode', en: '‹ Choose another method' },
  'form.guide.title': { fr: 'Publiez votre formulaire dans Grist', en: 'Publish your form in Grist' },
  'form.guide.stepOf': { fr: 'Étape {n} sur 3', en: 'Step {n} of 3' },
  'form.guide.intro': {
    fr: 'La table « {table} » est prête. Trois étapes, puis vous ajoutez vos questions.',
    en: 'Table "{table}" is ready. Three steps, then you add your questions.',
  },
  // Étape 1 : Form+ publie lui-même (ou, si c'est refusé, la personne à la main : form.guide.manual.*)
  'form.guide.s1.title': { fr: 'Publiez le formulaire', en: 'Publish the form' },
  'form.guide.s1.titleDone': { fr: 'Formulaire publié', en: 'Form published' },
  'form.guide.s1.text': {
    fr: 'Form+ publie le formulaire de la table « {table} » pour qu\'il puisse recevoir des réponses. Le lien reste secret tant que vous ne le partagez pas.',
    en: 'Form+ publishes the form of table "{table}" so it can receive answers. The link stays secret until you share it.',
  },
  'form.guide.s1.access': {
    fr: 'Une fois publié, toute personne qui a le lien pourra envoyer des réponses dans « {table} » (dans toutes ses colonnes, même celles que le formulaire ne montre pas), sans rien lire, modifier ni supprimer.',
    en: 'Once published, anyone with the link will be able to send answers into "{table}" (in all its columns, even ones the form does not show), but never read, change or delete any.',
  },
  'form.guide.s1.accessWrites': {
    fr: 'Les questions que vous avez ajoutées écrivent aussi dans {tables} : ces tables s\'ouvrent de la même façon (envoi seul, jamais de lecture).',
    en: 'The questions you added also write into {tables}: those tables open the same way (sending only, never reading).',
  },
  'form.guide.s1.accessReads': {
    fr: 'Les listes de choix lues dans {tables} seront visibles de toute personne qui aura le lien (la colonne choisie, rien d\'autre).',
    en: 'The choice lists read from {tables} will be visible to anyone with the link (the chosen column, nothing else).',
  },
  'form.guide.s1.btn': { fr: 'Publier le formulaire', en: 'Publish the form' },
  'form.guide.s1.working': { fr: 'Publication…', en: 'Publishing…' },
  // Refus de la personne dans la fenêtre d'accord de GFS (GFS_ANNULE) : ce n'est pas une panne.
  'form.guide.s1.declined': { fr: 'Vous avez refusé : le formulaire n\'est pas publié.', en: 'You declined: the form is not published.' },
  // « Même lien que… » : seulement quand un autre formulaire de Form+ est déjà publié (clé connue).
  'form.guide.same.label': { fr: 'Même lien que « {name} » : rien à copier.', en: 'Same link as "{name}": nothing to copy.' },
  'form.guide.same.cost': {
    fr: 'Une seule adresse ouvre alors les deux formulaires (chacun reçoit des lignes dans sa propre table) : si elle fuit, elle ouvre les deux. Dépublier l\'un dans Grist ferme aussi le lien de l\'autre.',
    en: 'A single address then opens both forms (each one receives rows in its own table): if it leaks, it opens both. Unpublishing one in Grist also closes the other\'s link.',
  },
  'form.guide.same.notOpen': {
    fr: 'Le lien du premier formulaire n\'ouvre pas encore celui-ci. Copiez son lien dans Grist, comme d\'habitude.',
    en: 'The first form\'s link does not open this one yet. Copy its link in Grist, as usual.',
  },
  'form.guide.manual.text': {
    fr: 'Form+ n\'a pas pu publier à votre place. Faites-le dans Grist : ouvrez la page <strong>{page}</strong> (tout en bas de la liste des pages), cliquez sur <strong>Publier</strong> en bas à droite, puis confirmez.',
    en: 'Form+ could not publish for you. Do it in Grist: open the page <strong>{page}</strong> (at the very bottom of the page list), click <strong>Publish</strong> at the bottom right, then confirm.',
  },
  'form.guide.manual.waiting': { fr: "J'attends la publication : cette étape se coche toute seule.", en: 'Waiting for the publication: this step ticks itself.' },
  // Étape 2 : copier le lien dans Grist
  'form.guide.s2.title': { fr: 'Copiez son lien dans Grist', en: 'Copy its link in Grist' },
  'form.guide.s2.titleDone': { fr: 'Lien copié', en: 'Link copied' },
  'form.guide.s2.text': {
    fr: 'Form+ a ajouté la page <strong>{page}</strong> à la fin de la liste des pages de Grist. Ouvrez-la, cliquez sur <strong>Partager</strong>, puis sur <strong>Copier le lien</strong>.',
    en: 'Form+ added the page <strong>{page}</strong> at the end of the Grist page list. Open it, click <strong>Share</strong>, then <strong>Copy link</strong>.',
  },
  'form.guide.s2.open': { fr: 'Ouvrir la page', en: 'Open the page' },
  'form.guide.s2.copy': { fr: "Copier l'adresse de la page", en: 'Copy the page address' },
  'form.guide.s2.copied': { fr: 'Adresse copiée', en: 'Address copied' },
  'form.guide.s2.pasteInTab': { fr: 'Collez-la dans un nouvel onglet de votre navigateur : cet onglet reste ouvert ici.', en: 'Paste it into a new browser tab: this tab stays open here.' },
  'form.guide.s2.noLink': { fr: 'Elle est tout en bas de la liste des pages, à gauche.', en: 'It is at the very bottom of the page list, on the left.' },
  'form.guide.s2.copiedBtn': { fr: "J'ai copié le lien", en: 'I copied the link' },
  'form.guide.s2.here': { fr: '← ici', en: '← here' },
  'form.guide.pageGone': {
    fr: 'La page « {page} » n\'existe plus dans Grist. Choisissez une autre méthode pour recommencer.',
    en: 'The page "{page}" no longer exists in Grist. Choose another method to start over.',
  },
  // Étape 3 : coller
  'form.guide.s3.title': { fr: 'Collez-le ici', en: 'Paste it here' },
  'form.guide.s3.text': {
    fr: 'Revenez ici et collez le lien avec Ctrl+V.',
    en: 'Come back here and paste the link with Ctrl+V.',
  },
  // Consigne GFS 046 (ligne 3 de la liste d'impasses) : la page à rouvrir reste proposée à l'étape 3, là où le lien refusé renvoie vers Grist.
  'form.guide.s3.reopen': { fr: 'Le lien est refusé ? Rouvrez la page dans Grist :', en: 'The link is refused? Open the page in Grist again:' },
  'form.guide.s3.placeholder': { fr: 'Collez le lien ici', en: 'Paste the link here' },
  'form.guide.s3.aria': { fr: 'Lien du formulaire', en: 'Form link' },
  'form.guide.s3.goBtn': { fr: 'Continuer', en: 'Continue' },
  'form.guide.s3.hint': {
    fr: 'Dès que le lien est collé et reconnu, Form+ prépare le formulaire.',
    en: 'As soon as the link is pasted and recognised, Form+ prepares the form.',
  },
  'form.guide.s3.working': { fr: 'Lien reconnu, préparation du formulaire…', en: 'Link recognised, preparing the form…' },
  'form.guide.btn.preview': { fr: 'Aperçu', en: 'Preview' },
  'form.guide.btn.publish': { fr: 'Publier', en: 'Publish' },
  'form.guide.btn.share': { fr: 'Partager', en: 'Share' },
  'form.guide.btn.copyLink': { fr: 'Copier le lien', en: 'Copy link' },

  // « Construire d'abord » : avancer sans attendre le lien, avec un rappel tant qu'il manque
  'form.guide.build.text': {
    fr: "Pas envie d'attendre ? Construisez le formulaire dès maintenant. Vous publierez et collerez le lien plus tard : Form+ vous le rappellera en haut de l'éditeur.",
    en: "Don't want to wait? Build the form right now. You can publish and paste the link later: Form+ will remind you at the top of the editor.",
  },
  'form.guide.build.btn': { fr: 'Construire le formulaire d’abord', en: 'Build the form first' },
  'form.guide.attach.back': { fr: '‹ Retour au formulaire', en: '‹ Back to the form' },
  'form.link.banner.draft.title': { fr: 'Pas encore publié.', en: 'Not published yet.' },
  'form.link.banner.draft.text': {
    fr: 'Vous pouvez construire le formulaire dès maintenant, mais personne ne peut y répondre tant qu’il n’est pas publié.',
    en: 'You can build the form right now, but nobody can answer it until it is published.',
  },
  'form.link.banner.draft.btn': { fr: 'Publier le formulaire', en: 'Publish the form' },
  'form.link.banner.nolink.title': { fr: 'Presque prêt : il manque le lien.', en: 'Almost ready: the link is missing.' },
  'form.link.banner.nolink.text': {
    fr: 'Le formulaire est publié dans Grist, mais Form+ ne peut pas encore vous donner l’adresse à diffuser. Copiez son lien dans Grist (Partager › Copier le lien) et collez-le ici.',
    en: 'The form is published in Grist, but Form+ cannot give you the address to share yet. Copy its link in Grist (Share › Copy link) and paste it here.',
  },
  'form.link.banner.nolink.btn': { fr: 'Coller le lien', en: 'Paste the link' },
  'form.link.banner.linked': {
    fr: 'Lien enregistré : le formulaire est prêt à être diffusé. L’adresse est dans l’onglet Paramètres.',
    en: 'Link saved: the form is ready to be shared. The address is in the Settings tab.',
  },
  'form.settings.urlPending': {
    fr: 'L’adresse à diffuser apparaîtra ici dès que le lien du formulaire publié sera collé (voir le bandeau en haut).',
    en: 'The address to share will appear here as soon as the published form’s link is pasted (see the banner at the top).',
  },
  'form.editor.attach.wrongPage': {
    fr: 'Ce lien ne vient pas de la page de ce formulaire. Ouvrez cette page dans Grist, puis Partager › Copier le lien.',
    en: 'This link does not come from this form’s page. Open that page in Grist, then Share › Copy link.',
  },
  'form.editor.attach.keyRefused': {
    fr: 'Grist n’a pas accepté ce lien ({message}). Vérifiez que le formulaire est bien publié, puis copiez-le à nouveau.',
    en: 'Grist did not accept this link ({message}). Check that the form is published, then copy it again.',
  },
  'form.respond.previewNote': {
    fr: 'Aperçu : le lien n’est pas encore collé, personne ne peut répondre pour l’instant.',
    en: 'Preview: the link is not pasted yet, nobody can answer for now.',
  },
  'form.respond.previewFinishBtn': { fr: 'Terminer la publication', en: 'Finish publishing' },
  'form.respond.previewNoSubmit': {
    fr: 'Aperçu : l’envoi est désactivé tant que le lien n’est pas collé.',
    en: 'Preview: sending is disabled until the link is pasted.',
  },

  // Onglet Réponses
  'form.editor.noFormLinkedYet': { fr: "Aucun formulaire lié pour l'instant.", en: 'No form linked yet.' },
  'form.editor.responsesCount': {
    fr: '{n} {n|réponse enregistrée|réponses enregistrées} dans la table « {table} ».',
    en: '{n} {n|response recorded|responses recorded} in table "{table}".',
  },
  'form.editor.responsesHint': { fr: 'Pour consulter le détail de chaque réponse, ouvrez cette table dans Grist.', en: 'To see each response in detail, open this table in Grist.' },
  'form.editor.responsesReadError': { fr: 'Impossible de lire les réponses ({message}).', en: 'Could not read the responses ({message}).' },
  'form.editor.responseCardTitle': { fr: 'Réponse n°{n}', en: 'Response #{n}' },
  'form.editor.responseEmptyValue': { fr: '—', en: '—' },
  'form.editor.responseNo': { fr: 'Non', en: 'No' },
  'form.editor.responseRefDeleted': { fr: '(réponse supprimée depuis)', en: '(deleted since)' },
  'form.editor.responseAttachmentsCount': { fr: '{n} {n|pièce jointe|pièces jointes}', en: '{n} {n|attachment|attachments}' },
  'form.editor.responseMapLink': { fr: 'Voir sur la carte', en: 'View on map' },
  'form.editor.responsesMoreNotShown': {
    fr: '… et {n} {n|réponse supplémentaire|réponses supplémentaires} — voir la table pour tout consulter.',
    en: '… and {n} more {n|response|responses} — see the table to view them all.',
  },
  'form.editor.responsesSecondaryNote': {
    fr: 'Les questions écrivant dans une autre table ({tables}) ne sont pas reprises ici : ouvrez ces tables dans Grist pour les consulter.',
    en: 'Questions writing to another table ({tables}) are not included here: open those tables in Grist to see them.',
  },

  // Types de question (pastille + popover)
  'form.editor.kind.text': { fr: 'Texte', en: 'Text' },
  'form.editor.kind.longtext': { fr: 'Texte long', en: 'Long text' },
  'form.editor.kind.number': { fr: 'Nombre', en: 'Number' },
  'form.editor.kind.date': { fr: 'Date', en: 'Date' },
  'form.editor.kind.datetime': { fr: 'Date et heure', en: 'Date and time' },
  'form.editor.kind.bool': { fr: 'Oui / non', en: 'Yes / No' },
  'form.editor.kind.select': { fr: 'Choix (liste fixe)', en: 'Choice (fixed list)' },
  'form.editor.kind.multiselect': { fr: 'Choix multiples (liste fixe)', en: 'Multiple choice (fixed list)' },
  'form.editor.kind.timeslot': { fr: 'Créneau horaire', en: 'Time slot' },
  'form.editor.kind.choice': { fr: 'Choix depuis une table', en: 'Choice from a table' },
  'form.editor.kind.reflist': { fr: 'Liste de références', en: 'Reference list' },
  'form.editor.kind.scale': { fr: 'Échelle', en: 'Scale' },
  'form.editor.kind.ranking': { fr: 'Classement', en: 'Ranking' },
  'form.editor.kind.signature': { fr: 'Signature / dessin', en: 'Signature / drawing' },
  'form.editor.kind.map': { fr: 'Lieu sur carte', en: 'Location on map' },
  'form.editor.kind.attachments': { fr: 'Pièces jointes', en: 'Attachments' },
  'form.editor.kind.section': { fr: 'Titre de section', en: 'Section title' },
  'form.editor.kind.info': { fr: "Bloc d'info repliable", en: 'Collapsible info block' },
  'form.editor.kind.page': { fr: 'Nouvelle page', en: 'New page' },
  'form.editor.mapDisabledTitle': {
    fr: 'Carte interactive désactivée sur cette version (nécessite une dépendance externe, voir le README)',
    en: 'Interactive map disabled on this version (requires an external dependency, see the README)',
  },

  // Combobox de recherche
  'form.editor.searchPlaceholder': { fr: 'Rechercher…', en: 'Search…' },
  'form.editor.pickTablePlaceholder': { fr: 'Choisir une table…', en: 'Choose a table…' },
  'form.editor.noResults': { fr: 'Aucun résultat', en: 'No results' },

  // Carte de question : poignée, ordre, nouvelle question
  'form.editor.dragToReorder': { fr: 'Glisser pour réordonner', en: 'Drag to reorder' },
  'form.editor.moveUp': { fr: 'Monter', en: 'Move up' },
  'form.editor.moveDown': { fr: 'Descendre', en: 'Move down' },
  'form.editor.newQuestionFlag': { fr: 'Nouvelle question', en: 'New question' },
  'form.editor.foldCard': { fr: 'Replier', en: 'Collapse' },
  'form.editor.requiredFlag': { fr: 'Obligatoire', en: 'Required' },
  'form.editor.conditionFlag': { fr: 'Affichée sous condition', en: 'Shown on a condition' },
  'form.editor.incompleteFlag': { fr: 'À compléter', en: 'Incomplete' },
  'form.editor.notSavedFlag': { fr: 'Pas enregistrée', en: 'Not saved' },

  // Corps de carte : champs
  'form.editor.labelFieldSr': { fr: 'Intitulé', en: 'Label' },
  'form.editor.untitledQuestion': { fr: 'Question sans titre', en: 'Untitled question' },
  'form.editor.makeRequiredTitle': { fr: 'Rendre obligatoire', en: 'Make required' },
  'form.editor.descriptionFieldSr': { fr: 'Description', en: 'Description' },
  'form.editor.descriptionOptionalPlaceholder': { fr: 'Description (facultatif)', en: 'Description (optional)' },
  'form.editor.blockContentLabel': { fr: 'Contenu du bloc', en: 'Block content' },
  'form.editor.blockContentPlaceholder': { fr: 'Texte affiché une fois le bloc déplié', en: 'Text shown once the block is expanded' },

  // Image de description (coller, ou choisir une pièce jointe Grist) — voir image-block.js
  'form.editor.imagePasteBtn': { fr: 'Coller une image', en: 'Paste an image' },
  'form.editor.imagePickBtn': { fr: 'Depuis une pièce jointe Grist', en: 'From a Grist attachment' },
  'form.editor.imageRemoveTitle': { fr: "Retirer l'image", en: 'Remove the image' },
  'form.editor.imageProcessing': { fr: "Traitement de l'image…", en: 'Processing image…' },
  'form.editor.imageTooLarge': {
    fr: 'Image trop lourde même une fois réduite : essayez une image plus simple.',
    en: 'Image too large even after resizing: try a simpler image.',
  },
  'form.editor.imageNoneInClipboard': { fr: 'Aucune image dans le presse-papiers.', en: 'No image in the clipboard.' },
  'form.editor.imagePasteDenied': {
    fr: 'Lecture du presse-papiers refusée : cliquez ici puis collez avec Ctrl+V (Cmd+V sur Mac).',
    en: 'Clipboard read denied: click here, then paste with Ctrl+V (Cmd+V on Mac).',
  },
  'form.editor.imageSize.25': { fr: 'Petite', en: 'Small' },
  'form.editor.imageSize.50': { fr: 'Moyenne', en: 'Medium' },
  'form.editor.imageSize.100': { fr: 'Grande', en: 'Large' },
  'form.editor.imagePickTableLabel': { fr: 'Table', en: 'Table' },
  'form.editor.imagePickColLabel': { fr: 'Colonne de pièces jointes', en: 'Attachment column' },
  'form.editor.imagePickNoFiles': { fr: 'Aucune pièce jointe dans cette colonne.', en: 'No attachment in this column.' },
  'form.editor.imagePickRowPrefix': { fr: 'Ligne {n}', en: 'Row {n}' },
  'form.editor.imageDownloadError': {
    fr: 'Impossible de récupérer cette pièce jointe : {message}',
    en: 'Could not fetch this attachment: {message}',
  },

  'form.editor.sourceTableLabel': { fr: 'Table source', en: 'Source table' },
  'form.editor.displayedColumnLabel': { fr: 'Colonne affichée (libellé)', en: 'Displayed column (label)' },
  'form.editor.optionsFieldLabel': { fr: 'Options (une par ligne)', en: 'Options (one per line)' },
  'form.editor.optionsPlaceholder': { fr: 'Option 1&#10;Option 2', en: 'Option 1&#10;Option 2' },
  'form.editor.allowOtherOption': { fr: 'Permettre une réponse libre en plus (« Autre »)', en: 'Also allow a free-text answer ("Other")' },
  'form.editor.displayDropdown': { fr: 'Menu déroulant', en: 'Dropdown menu' },
  'form.editor.displayRadio': { fr: 'Boutons radio', en: 'Radio buttons' },
  'form.editor.valuesLabel': { fr: 'Valeurs', en: 'Values' },
  'form.editor.minimumAria': { fr: 'Minimum', en: 'Minimum' },
  'form.editor.maximumAria': { fr: 'Maximum', en: 'Maximum' },
  'form.editor.toSeparator': { fr: 'à', en: 'to' },
  'form.editor.endpointLabelsLabel': { fr: 'Libellés aux extrémités (facultatif)', en: 'Endpoint labels (optional)' },
  'form.editor.scaleLowPlaceholder': { fr: 'Ex. Pas du tout', en: 'E.g. Not at all' },
  'form.editor.scaleHighPlaceholder': { fr: 'Ex. Tout à fait', en: 'E.g. Totally' },
  'form.editor.destColumnLabel': { fr: 'Colonne de destination', en: 'Destination column' },
  'form.editor.destColumnPlaceholder': {
    fr: 'Colonne existante, ou nom pour en créer une',
    en: 'Existing column, or type a name to create one',
  },
  'form.editor.writeToOtherTable': { fr: 'Écrire dans une autre table', en: 'Write to another table' },
  'form.editor.destTableLabel': { fr: 'Table de destination', en: 'Destination table' },
  'form.editor.choiceTableHint': {
    fr: 'Ce type de question crée sa propre colonne (référence cachée) dans la table choisie : rien à régler pour la colonne, seulement la table.',
    en: 'This question type creates its own column (hidden reference) in the chosen table: nothing to set for the column, only the table.',
  },
  'form.editor.allowCaptureOption': { fr: 'Proposer la prise de photo directement (mobile)', en: 'Offer to take a photo directly (mobile)' },
  'form.editor.attachmentsHint': {
    fr: '⚠️ Sur certaines instances Grist, l\'envoi de pièces jointes par un répondant échoue encore : testez-le sur la vôtre avant de compter sur cette question.',
    en: '⚠️ On some Grist instances, a respondent\'s attachment upload still fails: test it on yours before relying on this question.',
  },
  'form.editor.attachmentsHintMore': {
    fr: 'C\'est une limitation connue de Grist pour les fichiers envoyés de façon anonyme, pas un réglage de ce widget.',
    en: 'This is a known Grist limitation for anonymously-sent files, not a setting of this widget.',
  },
  'form.editor.signatureHint': {
    fr: 'La signature est envoyée comme une image, dans une colonne « Pièces jointes » : testez l\'envoi sur votre instance Grist avant de compter sur cette question.',
    en: 'The signature is sent as an image, in an "Attachments" column: test sending on your Grist instance before relying on this question.',
  },
  'form.editor.signatureHintMore': {
    fr: 'Sur certaines instances, Grist refuse encore les fichiers envoyés de façon anonyme. C\'est une limitation connue de Grist, pas un réglage de ce widget.',
    en: 'On some instances, Grist still refuses anonymously-sent files. This is a known Grist limitation, not a setting of this widget.',
  },
  'form.editor.mapHint': {
    fr: 'Le point posé sur la carte est enregistré comme texte « latitude,longitude » dans une colonne Texte. Sans la carte, le répondant tape les coordonnées.',
    en: 'The point placed on the map is saved as "latitude,longitude" text in a Text column. Without the map, the respondent types the coordinates.',
  },
  'form.editor.mapHintMore': {
    fr: 'Carte OpenStreetMap, affichée par la bibliothèque Leaflet chargée depuis un CDN : la seule question de ce widget à charger un script externe, grisée par défaut sur cette version (voir le README).',
    en: 'OpenStreetMap map, shown by the Leaflet library loaded from a CDN: the only question in this widget that loads an external script, greyed out by default on this version (see the README).',
  },
  'form.editor.reservedButton': { fr: 'Réserver à certaines personnes', en: 'Reserve to specific people' },
  'form.editor.reservedLabel': { fr: 'Adresses autorisées (une par ligne)', en: 'Allowed addresses (one per line)' },
  'form.editor.reservedPlaceholder': { fr: 'nom@domaine.fr', en: 'name@domain.com' },
  'form.editor.reservedHint': {
    fr: 'Vide = tout le monde. Comparée à l\'adresse Grist réelle du répondant (mode interne) : sans effet pour quelqu\'un dont l\'identité ne peut pas être vérifiée.',
    en: "Empty = everyone. Compared against the respondent's real Grist address (internal mode): has no effect for someone whose identity cannot be verified.",
  },
  'form.editor.conditionButton': { fr: "Condition d'affichage", en: 'Display condition' },
  'form.editor.condModeAll': { fr: 'Toutes vraies (ET)', en: 'All true (AND)' },
  'form.editor.condModeAny': { fr: 'Au moins une vraie (OU)', en: 'At least one true (OR)' },
  'form.editor.showIfLabel': { fr: 'Afficher si', en: 'Show if' },
  'form.editor.removeCondition': { fr: 'Retirer cette condition', en: 'Remove this condition' },
  'form.editor.pickQuestionOption': { fr: '— choisir une question —', en: '— choose a question —' },
  'form.editor.equalsLabel': { fr: 'égale', en: 'equals' },
  'form.editor.addCondition': { fr: 'Ajouter une condition', en: 'Add a condition' },
  'form.editor.duplicateTitle': { fr: 'Dupliquer', en: 'Duplicate' },
  'form.editor.deleteTitle': { fr: 'Supprimer', en: 'Delete' },
  // Audit du 23 déc 2026 : supprimer une question demande confirmation (la question seule part, jamais les réponses déjà reçues).
  'form.editor.deleteConfirmTitle': { fr: 'Supprimer cette question ?', en: 'Delete this question?' },
  'form.editor.deleteConfirmMsg': {
    fr: '« {label} » disparaît du formulaire, avec les conditions qui en dépendent. Les réponses déjà reçues restent dans la table.',
    en: '“{label}” is removed from the form, along with any conditions that depend on it. Responses already received stay in the table.',
  },
  'form.editor.deleteConfirmBtn': { fr: 'Supprimer', en: 'Delete' },

  // Enregistrement d'une question (saveQuestionFromCard)
  'form.editor.defaultLabelChoice': { fr: 'Votre choix', en: 'Your choice' },
  'form.editor.defaultLabelSection': { fr: 'Section', en: 'Section' },
  'form.editor.defaultLabelInfo': { fr: "Bloc d'info", en: 'Info block' },
  'form.editor.defaultLabelPage': { fr: 'Nouvelle page', en: 'New page' },
  'form.editor.defaultLabelAnswer': { fr: 'Réponse', en: 'Answer' },
  'form.editor.saving': { fr: 'Enregistrement…', en: 'Saving…' },
  'form.editor.scaleMaxError': { fr: 'Le maximum doit être supérieur au minimum.', en: 'The maximum must be greater than the minimum.' },
  'form.editor.pickSourceTableCol': { fr: 'Choisissez une table source et sa colonne affichée.', en: 'Choose a source table and its displayed column.' },
  'form.editor.addAtLeastOneOption': { fr: 'Ajoutez au moins une option (une par ligne).', en: 'Add at least one option (one per line).' },
  'form.editor.pickDestColumn': { fr: 'Choisissez la colonne où enregistrer la réponse.', en: 'Choose the column to save the answer in.' },
  'form.editor.destColumnTypeChangedTitle': { fr: 'Colonne de destination changée', en: 'Destination column changed' },
  'form.editor.destColumnTypeChangedMsg': {
    fr: 'La colonne « {oldCol} » ({oldType}) ne convient plus à ce type de question. Les prochaines réponses iront dans une nouvelle colonne, « {newCol} ». Celles déjà reçues restent intactes dans « {oldCol} ».',
    en: 'The column "{oldCol}" ({oldType}) no longer suits this question type. Future answers will go into a new column, "{newCol}". Those already received stay untouched in "{oldCol}".',
  },

  // Personnalisation d'un champ natif (fusion visuelle, jalon J2) / réinitialisation
  'form.editor.nativeFieldTag': { fr: 'Champ natif', en: 'Native field' },
  'form.editor.nativeFieldHint': {
    fr: 'Ce champ vient du formulaire de Grist. « Personnaliser ce champ » permet de le régler comme une question.',
    en: 'This field comes from the Grist form. "Customize this field" lets you configure it like a question.',
  },
  'form.editor.customizeNativeFieldBtn': { fr: 'Personnaliser ce champ', en: 'Customize this field' },
  'form.editor.skipRefNotFound': { fr: 'Référence (introuvable)', en: 'Reference (not found)' },
  'form.editor.skipRefTableNotFound': { fr: 'Référence (table introuvable)', en: 'Reference (table not found)' },
  'form.editor.importedCount': { fr: '{n} champ(s) importé(s).', en: '{n} field(s) imported.' },
  'form.editor.resetConfirmMsg': {
    fr: 'Retirer toutes les questions supplémentaires de ce widget ? Les champs natifs importés redeviendront visibles dans le formulaire natif. Les réponses déjà enregistrées ne sont pas touchées.',
    en: "Remove all of this widget's extra questions? Imported native fields will become visible again in the native form. Already recorded answers are not affected.",
  },
  'form.editor.resetConfirmBtn': { fr: 'Réinitialiser', en: 'Reset' },

  // Sélecteur de formulaire natif existant
  'form.editor.notPublishedSuffix': { fr: ' (non publié)', en: ' (not published)' },
  'form.editor.pickGeneric': { fr: '— choisir —', en: '— choose —' },
  'form.editor.noNativeFormFound': { fr: 'Aucun formulaire natif trouvé dans ce document', en: 'No native form found in this document' },
  'form.editor.listUnavailable': { fr: 'Liste indisponible', en: 'List unavailable' },
  'form.editor.formNotPublishedYet': {
    fr: "Ce formulaire n'est pas encore publié. Ouvrez-le sur sa page, cliquez sur <strong>Publier</strong>, puis <strong>Copier le lien</strong> et collez-le ci-dessous.",
    en: 'This form is not published yet. Open it on its page, click <strong>Publish</strong>, then <strong>Copy link</strong> and paste it below.',
  },
  'form.editor.pickedPasteLink': {
    fr: 'Ouvrez ce formulaire, cliquez sur <strong>Publier</strong> puis <strong>Copier le lien</strong>, et collez-le ci-dessous.',
    en: 'Open this form, click <strong>Publish</strong> then <strong>Copy link</strong>, and paste it below.',
  },
  'form.editor.formulairesTableTitle': {
    fr: 'Créer la table des formulaires ?',
    en: 'Create the forms table?',
  },
  'form.editor.formulairesTableMsg': {
    fr: 'Form+ enregistre la définition de chaque formulaire (questions, apparence…) dans une table de ce document, « FormPlus_Forms », une ligne par formulaire. Elle n\'existe pas encore.',
    en: 'Form+ saves each form\'s definition (questions, appearance…) in a table of this document, "FormPlus_Forms", one row per form. It does not exist yet.',
  },
  'form.editor.formulairesTableConfirm': { fr: 'Créer la table', en: 'Create the table' },
  'form.editor.formulairesTableDeclined': { fr: 'Table « FormPlus_Forms » refusée : rien n\'a été enregistré.', en: '"FormPlus_Forms" table declined: nothing was saved.' },
  // Consigne GFS 012, point 7 : un document touché par une version de FormPlus d'avant la
  // consigne 008 peut encore porter le portillon publié que celle-ci a retiré du code (n'importe
  // quel visiteur d'un lien sur cette page pouvait y ajouter une ligne quelconque).
  'form.editor.staleGateTitle': {
    fr: 'Fermer une ancienne porte restée ouverte ?',
    en: 'Close an old door left open?',
  },
  'form.editor.staleGateMsg': {
    fr: 'Une ancienne version de Form+ a laissé « {table} » ouverte : toute personne qui a un lien sur sa page peut encore y ajouter une ligne. Cela ne sert plus à rien, et la fermer ne change rien d\'autre.',
    en: 'An older version of Form+ left "{table}" open: anyone with a link on its page can still add a row to it. This no longer serves any purpose, and closing it changes nothing else.',
  },
  'form.editor.staleGateConfirm': { fr: 'Fermer cette porte', en: 'Close this door' },
  // Consigne GFS 012, point 6 : même fenêtre d'accord que pour FormPlus_Forms, cette table
  // ne doit pas non plus naître sans que la personne le sache.
  'form.editor.repondantsTableTitle': {
    fr: 'Créer la table des répondants ?',
    en: 'Create the respondents table?',
  },
  'form.editor.repondantsTableMsg': {
    fr: 'Le mode interne a besoin d\'une table technique partagée, « FormPlus_Respondents », pour retrouver l\'adresse de qui répond (jamais pour le lien public). Elle n\'existe pas encore.',
    en: 'Internal mode needs a shared technical table, "FormPlus_Respondents", to find out who is answering (never for the public link). It does not exist yet.',
  },
  'form.editor.repondantsTableConfirm': { fr: 'Créer la table', en: 'Create the table' },
  'form.editor.repondantsTableDeclined': { fr: 'Table « FormPlus_Respondents » refusée : mode interne non activé.', en: '"FormPlus_Respondents" table declined: internal mode not enabled.' },
  // Consigne GFS 040 f : une écriture a répondu « introuvable » juste après un renommage venu d'un autre onglet ou d'une autre personne, et la nouvelle tentative (noms relus) a échoué aussi.
  'form.names.reload': {
    fr: 'Les noms des tables de ce document viennent de changer (un autre onglet ou une autre personne les a mis à jour). Rechargez la page.',
    en: 'The names of this document\'s tables have just changed (another tab or another person updated them). Reload the page.',
  },
  // Consigne GFS 046 : le bouton à côté de la phrase ci-dessus (reload.js : GfsLink.reload() dans GFS, location.reload() ailleurs).
  'form.names.reloadBtn': { fr: 'Recharger la page', en: 'Reload the page' },
  'form.editor.defaultFormulaireName': { fr: 'Formulaire sans titre', en: 'Untitled form' },

  // ───────────────────────── respond.js : écran du répondant ─────────────────────────
  'form.respond.yes': { fr: 'Oui', en: 'Yes' },
  'form.respond.choosePlaceholder': { fr: 'Choisir…', en: 'Choose…' },
  'form.respond.fieldRequired': { fr: 'Ce champ est obligatoire.', en: 'This field is required.' },
  'form.respond.specifyPlaceholder': { fr: 'Précisez…', en: 'Please specify…' },
  'form.respond.specifyAria': { fr: 'Précisez votre réponse', en: 'Specify your answer' },
  'form.respond.otherLabel': { fr: 'Autre', en: 'Other' },
  'form.respond.otherOptionText': { fr: 'Autre…', en: 'Other…' },
  'form.respond.clearSignature': { fr: 'Effacer', en: 'Clear' },
  'form.respond.mapClickHint': { fr: 'Cliquez sur la carte pour poser un point.', en: 'Click the map to place a point.' },
  'form.respond.mapCoordsPlaceholder': { fr: 'latitude, longitude (ex. 48.8566, 2.3522)', en: 'latitude, longitude (e.g. 48.8566, 2.3522)' },
  'form.respond.mapUnavailable': {
    fr: 'Carte interactive non disponible sur cette version : indiquez les coordonnées directement.',
    en: 'Interactive map not available on this version: enter the coordinates directly.',
  },
  'form.respond.mapPointSet': { fr: 'Point posé : {lat}, {lng}', en: 'Point set: {lat}, {lng}' },
  'form.respond.rankUp': { fr: 'Monter {choice}', en: 'Move up {choice}' },
  'form.respond.rankDown': { fr: 'Descendre {choice}', en: 'Move down {choice}' },
  'form.respond.progressCount': { fr: '{done} / {total} {total|question|questions}', en: '{done} / {total} {total|question|questions}' },
  'form.respond.pageIndicator': { fr: 'Page {rank} / {count}', en: 'Page {rank} / {count}' },
  'form.respond.prevBtn': { fr: 'Précédent', en: 'Previous' },
  'form.respond.nextBtn': { fr: 'Suivant', en: 'Next' },
  'form.respond.formUnavailable': { fr: 'Formulaire indisponible', en: 'Form unavailable' },
  // Les erreurs d'un appel réseau, en mots (errors.js, audit du 23 déc 2026) : jamais « Failed to fetch » ni « HTTP 404 » bruts.
  'form.err.network': { fr: 'Form+ n’arrive pas à joindre Grist. Vérifiez votre connexion, puis réessayez.', en: 'Form+ can’t reach Grist. Check your connection, then try again.' },
  'form.err.notFound': { fr: 'Ce formulaire est introuvable : son lien a peut-être été retiré, ou il est mal copié.', en: 'This form can’t be found: its link may have been removed, or copied incorrectly.' },
  'form.err.denied': { fr: 'Grist refuse l’accès : ce formulaire n’est plus ouvert au public.', en: 'Grist denies access: this form is no longer open to the public.' },
  'form.err.server': { fr: 'Grist ne répond pas pour le moment. Réessayez dans un instant.', en: 'Grist isn’t responding right now. Try again in a moment.' },
  'form.err.other': { fr: 'Grist a refusé cette demande (code {status}). Réessayez, ou recopiez le lien du formulaire.', en: 'Grist refused this request (code {status}). Try again, or copy the form link again.' },
  'form.respond.untitledForm': { fr: 'Formulaire sans titre', en: 'Untitled form' },
  'form.respond.linkUnreadable': { fr: 'Lien de formulaire illisible.', en: 'Unreadable form link.' },
  'form.respond.requiredFieldsNote': { fr: 'Les champs marqués * sont obligatoires.', en: 'Fields marked * are required.' },
  'form.respond.testSkipRequired': { fr: 'Mode test : ignorer les questions obligatoires', en: 'Test mode: skip required questions' },
  'form.respond.testSkipRequiredHint': {
    fr: 'Réservé à vous qui concevez le formulaire : vous pouvez passer les pages et envoyer sans remplir les questions obligatoires. Les personnes qui répondent via le lien public ne sont pas concernées.',
    en: 'For you, the form’s designer only: you can move on and send without filling the required questions. People answering through the public link are not affected.',
  },
  'form.respond.testSkipRequiredNote': { fr: 'Mode test : non exigés pour vous.', en: 'Test mode: not enforced for you.' },
  'form.respond.honeypotLabel': { fr: 'Ne pas remplir', en: 'Leave this blank' },
  'form.respond.sending': { fr: 'Envoi…', en: 'Sending…' },
  'form.respond.warningTables': { fr: '{n|table|tables} : {list}', en: '{n|table|tables}: {list}' },
  'form.respond.warningAttachments': { fr: '{n|pièce jointe|pièces jointes} : {list}', en: '{n|attachment|attachments}: {list}' },
  'form.respond.partialFailureWarning': {
    fr: "Une partie de la réponse n'a pas pu être enregistrée ({parts}). Le reste a bien été pris en compte ; contactez le responsable du formulaire pour signaler ce message.",
    en: "Part of the response could not be saved ({parts}). The rest was recorded; contact the form's owner to report this message.",
  },
  'form.respond.recordId': { fr: 'Identifiant : {id}', en: 'ID: {id}' },
  'form.respond.redirectPrefix': { fr: 'Redirection dans ', en: 'Redirecting in ' },
  'form.respond.redirectSuffix': { fr: ' s… ', en: ' sec… ' },
  'form.respond.continueNowLink': { fr: 'continuer maintenant', en: 'continue now' },
  'form.respond.sendAnotherBtn': { fr: 'Envoyer une autre réponse', en: 'Submit another response' },
  'form.respond.attachmentsErrorPrefix': { fr: 'Pièces jointes : {message}', en: 'Attachments: {message}' },
  'form.respond.unavailable': { fr: '(indisponible)', en: '(unavailable)' },
  // Consigne GFS 019 : GFS veut remplacer cette app par une autre pendant que la personne remplit
  // ce formulaire (mode interne) - rien n'étant écrit avant l'envoi, partir perdrait sa réponse en
  // cours sans cette question. Pas d'option "Enregistrer" : FormPlus n'a aucun brouillon à garder,
  // seulement envoyer (ce que la personne n'a pas fini de faire) ou abandonner.
  'form.editor.leaveUnsavedTitle': { fr: 'Ce que vous venez de taper n’est pas enregistré', en: 'What you just typed isn’t saved' },
  'form.editor.leaveUnsavedMsg': { fr: 'Grist a refusé l’enregistrement de votre dernière modification. Si vous partez maintenant, elle sera perdue.', en: 'Grist refused to save your last change. If you leave now, it will be lost.' },
  'form.editor.leaveUnsavedBtn': { fr: 'Abandonner et quitter', en: 'Discard and leave' },
  'form.respond.leaveTitle': { fr: 'Quitter ce formulaire ?', en: 'Leave this form?' },
  'form.respond.leaveMsg': { fr: 'Votre réponse n’a pas encore été envoyée. Si vous partez maintenant, elle sera perdue.', en: 'Your response hasn’t been submitted yet. If you leave now, it will be lost.' },
  'form.respond.leaveConfirmBtn': { fr: 'Quitter sans envoyer', en: 'Leave without submitting' },

  // Consignes GFS 020/021 : les phrases « dit » que Form+ rend à GfsLink.onDelete/onDuplicate -
  // GFS les ajoute à la sienne, dans l'explorateur, pour dire à la personne ce que Form+ a fait de
  // plus qu'une ligne retirée ou copiée (200 signes au plus, une seule ligne, jamais de HTML).
  'form.gfs.deleteClosedLink': { fr: 'Son lien public est fermé.', en: 'Its public link is closed.' },
  'form.gfs.deleteFailed': { fr: 'Impossible de fermer son lien public.', en: 'Could not close its public link.' },
  'form.gfs.duplicateNotFound': { fr: 'Formulaire introuvable.', en: 'Form not found.' },
  'form.gfs.duplicateNotPublished': { fr: 'Elle n’est pas publiée. Ses réponses iront dans une nouvelle table, « {table} », vide.', en: 'It isn’t published. Its answers will go to a new, empty table, “{table}”.' },
  'form.gfs.duplicateFailed': { fr: 'Impossible de copier ce formulaire.', en: 'Could not duplicate this form.' },

  // Consigne GFS 033 : « Nouveau > Depuis un modèle » de GFS ouvre Form+ sur un modèle de départ
  // (poc/js/templates.js). Le panneau le montre, ne crée rien tant que la personne n'a pas cliqué.
  'form.model.badge': { fr: 'Modèle de départ', en: 'Starting template' },
  'form.model.intro': {
    fr: 'Form+ crée une nouvelle table pour les réponses et un formulaire sur une nouvelle page de ce document, puis y met les questions ci-dessous. Vous pourrez tout modifier ensuite.',
    en: 'Form+ creates a new table for the answers and a form on a new page of this document, then adds the questions below. You can change everything afterwards.',
  },
  'form.model.questionsTitle': { fr: '{n} {n|question|questions} dans ce modèle', en: '{n} {n|question|questions} in this template' },
  'form.model.tableLabel': { fr: 'Nom de la table qui recevra les réponses', en: 'Name of the table that will receive the answers' },
  'form.model.tableHint': {
    fr: 'Une nouvelle table est toujours créée : une table du même nom déjà présente n’est jamais modifiée.',
    en: 'A new table is always created: an existing table with the same name is never changed.',
  },
  'form.model.nothingYet': {
    fr: 'Rien n’est créé dans votre document tant que vous n’avez pas cliqué sur « Créer ce formulaire ».',
    en: 'Nothing is created in your document until you click “Create this form”.',
  },
  // Consigne GFS 045 : le nom de table tapé dans le panneau d'un modèle est gardé chez GFS (model-draft.js), rien n'est écrit dans le document.
  'form.model.draftKept': {
    fr: 'Le nom que vous tapez est gardé : vous le retrouverez si vous quittez la page ou y revenez plus tard.',
    en: 'The name you type is kept: you will find it again if you leave the page or come back later.',
  },
  'form.model.draftNotice': {
    fr: 'Vous aviez commencé le modèle « {name} » : la table des réponses s’appellerait « {table} ». Rien n’est encore créé dans votre document.',
    en: 'You had started the “{name}” template: the answers table would be called “{table}”. Nothing has been created in your document yet.',
  },
  'form.model.draftResume': { fr: 'Reprendre', en: 'Resume' },
  'form.model.draftDiscard': { fr: 'Abandonner', en: 'Discard' },
  'form.model.createBtn': { fr: 'Créer ce formulaire', en: 'Create this form' },
  'form.model.creating': { fr: 'Création du formulaire…', en: 'Creating the form…' },
  'form.model.needTable': { fr: 'Donnez un nom à la table des réponses.', en: 'Give the answers table a name.' },
  'form.model.failed': { fr: 'Le formulaire n’a pas pu être créé d’après ce modèle : {message}', en: 'The form could not be created from this template: {message}' },
  'form.model.created': {
    fr: 'Formulaire créé d’après le modèle « {name} » : {n} {n|question|questions}, réponses dans la table « {table} ». Il n’est pas encore publié (bandeau ci-dessus).',
    en: 'Form created from the “{name}” template: {n} {n|question|questions}, answers in the “{table}” table. It is not published yet (banner above).',
  },
  'form.model.unknown': {
    fr: 'Ce modèle n’existe pas (ou plus) dans cette version de Form+ : rien n’a été créé. Choisissez une méthode ci-dessous.',
    en: 'This template does not exist (any more) in this version of Form+: nothing was created. Pick a method below.',
  },

  // ───────────────────────── Préremplissage par le lien ─────────────────────────
  'form.respond.prefillNote': {
    fr: 'Certaines réponses ont été préremplies à partir du lien. Vérifiez-les avant d’envoyer.',
    en: 'Some answers were prefilled from the link. Please check them before sending.',
  },
  'form.editor.acceptUrlOption': { fr: 'Peut être prérempli par le lien', en: 'Can be prefilled from the link' },
  'form.editor.urlParamLabel': { fr: 'Nom dans le lien', en: 'Name in the link' },
  'form.editor.urlParamPlaceholder': { fr: 'ville', en: 'city' },
  'form.editor.urlHiddenOption': { fr: 'Masquer cette question : la valeur vient du lien', en: 'Hide this question: the value comes from the link' },
  'form.editor.urlParamHint': {
    fr: 'Dans l’adresse : …&nom=valeur. Changer ce nom invalide les liens préremplis déjà diffusés.',
    en: 'In the address: …&name=value. Changing this name breaks the prefilled links already shared.',
  },
  'form.editor.nativeAcceptUrlTitle': {
    fr: 'Nom dans le lien : {name}',
    en: 'Name in the link: {name}',
  },
  'form.editor.nativeAcceptUrlFailed': {
    fr: 'Le réglage « prérempli par le lien » n’a pas pu être enregistré : {message}',
    en: 'The “prefilled from the link” setting could not be saved: {message}',
  },
  'form.prefill.heading': { fr: 'Lien prérempli', en: 'Prefilled link' },
  'form.prefill.desc': {
    fr: 'Préparez une adresse dont certaines réponses sont déjà remplies : une invitation par personne, le suivi d’une campagne…',
    en: 'Prepare an address with some answers already filled in: one invitation per person, tracking a campaign…',
  },
  'form.prefill.descMore': {
    fr: 'Seules les questions marquées « Peut être prérempli par le lien » apparaissent ici. Les valeurs sont écrites dans l’adresse, jamais enregistrées dans le formulaire.',
    en: 'Only questions marked “Can be prefilled from the link” appear here. The values are written in the address, never saved in the form.',
  },
  'form.prefill.empty': {
    fr: 'Aucune question n’accepte encore une valeur depuis le lien. Dans l’onglet Questions, ouvrez une question et cochez « Peut être prérempli par le lien ».',
    en: 'No question accepts a value from the link yet. In the Questions tab, open a question and tick “Can be prefilled from the link”.',
  },
  'form.prefill.emptyBtn': { fr: 'Aller aux questions', en: 'Go to the questions' },
  'form.prefill.noAddress': {
    fr: 'L’adresse à diffuser n’existe pas encore : collez d’abord le lien du formulaire publié (voir le bandeau en haut).',
    en: 'The address to share does not exist yet: paste the published form’s link first (see the banner at the top).',
  },
  'form.prefill.blank': { fr: '(vide)', en: '(empty)' },
  'form.prefill.yes': { fr: 'Oui', en: 'Yes' },
  'form.prefill.no': { fr: 'Non', en: 'No' },
  'form.prefill.hiddenTag': { fr: 'masquée pour le répondant', en: 'hidden from the respondent' },
  'form.prefill.copyBtn': { fr: 'Copier le lien prérempli', en: 'Copy the prefilled link' },
  'form.prefill.copiedBtn': { fr: 'Lien copié', en: 'Link copied' },
  'form.prefill.openBtn': { fr: 'Ouvrir', en: 'Open' },
  'form.prefill.loadFailed': { fr: 'Les options de « {label} » n’ont pas pu être lues : saisissez le libellé exact.', en: 'The options for “{label}” could not be read: type the exact label.' },
  'form.prefill.syntax': {
    fr: 'À la main, ou depuis une formule Grist : ajoutez &nom=valeur à la fin de l’adresse.',
    en: 'By hand, or from a Grist formula: add &name=value at the end of the address.',
  },
  'form.prefill.syntaxMore': {
    fr: 'Encodez les espaces et les caractères spéciaux (%20, %26…) ; dates au format AAAA-MM-JJ ; pour une liste de choix, répétez le nom (&choix=a&choix=b). Une valeur qui ne correspond à rien est ignorée.',
    en: 'Encode spaces and special characters (%20, %26…); dates as YYYY-MM-DD; for a list of choices, repeat the name (&choice=a&choice=b). A value that matches nothing is ignored.',
  },
};

// Enregistrée dès que ce module est importé (pas seulement depuis main.js) : config-editor.js
// construit certains éléments (ex. scratchExistingCombo) dès l'évaluation du module, avant que
// le corps de main.js n'ait eu la main pour appeler I18n.add lui-même. add() ignore un doublon
// identique (kit/js/i18n.js), donc le second appel depuis main.js reste sans effet ni avertissement.
I18n.add(STRINGS);
