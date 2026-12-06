/**
 * French translations (machine-translated first pass). Keys mirror `en.js`.
 */
export default Object.freeze({
  // Menu de partage
  'menu.share': 'Envoyer vers Telegram',
  'menu.linkText': 'Envoyer le lien et le texte',
  'menu.linkOnly': 'Envoyer le lien seul',
  'menu.screenshot': 'Envoyer une capture',
  'menu.image': 'Envoyer une image',
  'menu.copyLink': 'Copier le lien',
  'menu.copyText': 'Copier le texte',
  'menu.settings': 'Paramètres',
  'menu.about': 'À propos',
  'menu.screenshotHint': 'La publication est enregistrée sous forme d’image',
  'menu.imageHint': 'Choisissez une des images de la publication à envoyer',

  // Notifications
  'toast.copied': '{what} copié',
  'toast.screenshotCopied': 'Capture copiée',
  'toast.imageCopied': 'Image {index} sur {total} copiée',
  'toast.shareBlocked': 'Le navigateur a bloqué le partage — copiez plutôt le lien',
  'toast.openTelegram': 'Ouvrez Telegram pour terminer l’envoi',
  'toast.saved': 'Paramètres enregistrés',
  'toast.imported': 'Paramètres importés',
  'toast.importFailed': 'Impossible d’importer les paramètres',
  'toast.resetDone': 'Paramètres réinitialisés aux valeurs par défaut',
  'toast.captureFailed': 'Impossible de capturer la publication',
  'toast.captureFailedHint': 'Faites défiler jusqu’à la publication et réessayez',
  'toast.imageFailed': 'Impossible de charger l’image',
  'toast.noMedia': 'Aucune image trouvée dans cette publication',

  // Bouton de partage
  'button.label': 'Partager',
  'button.tooltip': 'Envoyer vers Telegram',

  // Fenêtre des paramètres
  'settings.title': 'Paramètres',
  'settings.save': 'Enregistrer',
  'settings.cancel': 'Annuler',
  'settings.reset': 'Réinitialiser',
  'settings.search': 'Rechercher dans les paramètres',
  'settings.close': "Fermer",
  'settings.width': 'Largeur du panneau (px)',
  'settings.widthHint': 'Faites glisser le bord gauche du panneau ou saisissez une valeur entre {min} et {max}',
  'settings.resize': 'Redimensionner le panneau des paramètres',
  'settings.searchEmpty': 'Aucun résultat',
  'settings.saved': 'Enregistré',
  'settings.confirmReset': 'Réinitialiser tous les paramètres ?',
  'settings.confirmResetDesc':
    'Toutes les options reviennent à leur valeur par défaut. Cette action est irréversible.',

  // Groupes d’onglets
  'group.main': 'Général',
  'group.publishing': 'Publication',
  'group.system': 'Système',

  // Onglets des paramètres
  'tab.general': 'Général',
  'tab.general.desc': 'Activer l’extension et choisir la langue',
  'tab.sites': 'Sites',
  'tab.sites.desc': 'Sur quels sites le bouton de partage apparaît',
  'tab.sharing': 'Partage',
  'tab.sharing.desc': 'Où et comment les publications sont envoyées',
  'tab.screenshot': 'Capture',
  'tab.screenshot.desc': 'Comment la capture est réalisée',
  'tab.backup': 'Sauvegarde',
  'tab.backup.desc': 'Exporter, importer ou réinitialiser les paramètres',
  'tab.about': 'À propos',
  'tab.about.desc': 'Version, liens et licence',

  // Paramètres généraux
  'general.enabled': 'Activer l’extension',
  'general.enabledDesc': 'Afficher le bouton de partage sur les sites pris en charge',
  'general.language': 'Langue',
  'general.languageDesc': 'Langue de l’interface. « Auto » suit le navigateur.',
  'general.logging': 'Journal de diagnostic',
  'general.loggingDesc': 'Enregistrer les codes de diagnostic (SST-####) pour les rapports de bogues',
  'general.toasts': 'Notifications',
  'general.toastsDesc': 'Afficher de courts messages après une action',
  'general.toastPosition': 'Position des notifications',
  'general.toastDuration': 'Durée de la notification (ms)',
  'general.buttonStyle': 'Style du bouton',
  'general.buttonStyleBrand': 'Marque',
  'general.buttonStyleMono': 'Monochrome',

  // Sites
  'sites.desc': 'Sites où le bouton de partage est affiché',
  'sites.generic': 'Mode générique',
  'sites.genericDesc': 'Afficher le bouton sur tous les sites, même sans adaptateur dédié',
  'sites.genericWarning': 'Le mode générique peut placer le bouton au mauvais endroit.',
  'sites.diagnose': 'Diagnostic',
  'sites.diagnoseDesc': 'Vérifier si l’adaptateur du site fonctionne sur cette page',
  'sites.diagnosed': 'Site : {site} ; publications trouvées : {posts} ; monté : {mounted}',
  'sites.noAdapter': 'Aucun adaptateur pour ce site',

  // Partage
  'share.target': 'Destination Telegram',
  'share.targetDesc': 'Où s’ouvre le lien de partage',
  'share.targetWeb': 'Telegram Web',
  'share.targetDesktop': 'Application de bureau',
  'share.template': 'Modèle de texte',
  'share.templateDesc': 'Texte envoyé à Telegram. {text} est remplacé par le texte de la publication.',
  'share.templateHint': 'Disponible : {text}, {title}, {author}, {handle}, {site}',
  'share.preview': 'Aperçu',
  'share.previewChat': 'Aperçu Telegram',
  'share.previewSample': 'Voici à quoi ressemblera le message dans Telegram.',
  'share.trim': 'Limite de texte (caractères)',
  'share.trimDesc': 'Les textes plus longs sont coupés à cette longueur',
  'share.actions': 'Actions du menu',
  'share.actionsDesc': 'Quels éléments apparaissent dans le menu de partage',
  'share.action.linkText': 'Lien et texte',
  'share.action.linkOnly': 'Lien seul',
  'share.action.screenshot': 'Capture',
  'share.action.image': 'Image',
  'share.action.copyLink': 'Copier le lien',
  'share.action.copyText': 'Copier le texte',

  // Capture
  'screenshot.scale': 'Échelle',
  'screenshot.scaleDesc': 'Densité de pixels de l’image capturée',
  'screenshot.maxHeight': 'Hauteur maximale (px)',
  'screenshot.maxHeightDesc': 'Les publications plus hautes sont rognées',
  'screenshot.waitImages': 'Attente des images (ms)',
  'screenshot.waitImagesDesc': 'Délai d’attente du chargement des images avant la capture',
  'screenshot.sourceCaption': 'Légende source',
  'screenshot.sourceCaptionDesc': 'Afficher le nom du site et l’URL sous la capture',
  'screenshot.captionText': '{site} — {url}',
  'screenshot.hideChrome': 'Masquer les éléments du site',
  'screenshot.hideChromeDesc': 'Masquer la navigation, les barres latérales et les autres éléments pendant la capture',
  'screenshot.notes': 'La capture est réalisée à l’échelle choisie et limitée à la hauteur maximale.',

  // Sauvegarde
  'backup.export': 'Exporter les paramètres',
  'backup.exportDesc': 'Enregistrer les paramètres actuels dans un fichier JSON',
  'backup.import': 'Importer les paramètres',
  'backup.importDesc': 'Restaurer les paramètres depuis un fichier JSON',
  'backup.importFailed': 'Le fichier n’est pas une sauvegarde de paramètres valide',
  'backup.reset': 'Réinitialiser tous les paramètres',

  // À propos
  'about.version': 'Version',
  'about.links': 'Liens',
  'about.license': 'Licence',
  'about.thirdParty': 'Logiciels tiers',
  'about.disclaimer': 'Non affilié à Telegram ni aux sites pris en charge.',

  // Positions des notifications
  'toastPos.bottom-right': 'En bas à droite',
  'toastPos.bottom-left': 'En bas à gauche',
  'toastPos.top-right': 'En haut à droite',
  'toastPos.top-left': 'En haut à gauche',

  // Mots courants
  'common.auto': 'Auto',
  'common.on': 'Activé',
  'common.off': 'Désactivé',
  'common.copy': 'Copier',
  'common.download': 'Télécharger',
  'common.close': 'Fermer',
});
