/**
 * German translations (machine-translated first pass). Keys mirror `en.js`.
 */
export default Object.freeze({
  // Teilen-Menü
  'menu.share': 'An Telegram senden',
  'menu.linkText': 'Link und Text senden',
  'menu.linkOnly': 'Nur Link senden',
  'menu.screenshot': 'Screenshot senden',
  'menu.image': 'Bild senden',
  'menu.copyLink': 'Link kopieren',
  'menu.copyText': 'Text kopieren',
  'menu.settings': 'Einstellungen',
  'menu.about': 'Über',
  'menu.screenshotHint': 'Der Beitrag wird als Bild gespeichert',
  'menu.imageHint': 'Wählen Sie eines der Bilder des Beitrags zum Senden',

  // Benachrichtigungen
  'toast.copied': '{what} kopiert',
  'toast.screenshotCopied': 'Screenshot kopiert',
  'toast.imageCopied': 'Bild {index} von {total} kopiert',
  'toast.shareBlocked': 'Der Browser hat das Teilen blockiert – kopieren Sie stattdessen den Link',
  'toast.openTelegram': 'Öffnen Sie Telegram, um das Senden abzuschließen',
  'toast.saved': 'Einstellungen gespeichert',
  'toast.imported': 'Einstellungen importiert',
  'toast.importFailed': 'Einstellungen konnten nicht importiert werden',
  'toast.resetDone': 'Einstellungen auf Standardwerte zurückgesetzt',
  'toast.captureFailed': 'Der Beitrag konnte nicht aufgenommen werden',
  'toast.captureFailedHint': 'Scrollen Sie den Beitrag ins Bild und versuchen Sie es erneut',
  'toast.imageFailed': 'Das Bild konnte nicht geladen werden',
  'toast.noMedia': 'In diesem Beitrag wurden keine Bilder gefunden',

  // Teilen-Schaltfläche
  'button.label': 'Teilen',
  'button.tooltip': 'An Telegram senden',

  // Einstellungsfenster
  'settings.title': 'Einstellungen',
  'settings.save': 'Speichern',
  'settings.cancel': 'Abbrechen',
  'settings.reset': 'Zurücksetzen',
  'settings.search': 'Einstellungen durchsuchen',
  'settings.close': "Schließen",
  'settings.width': 'Panelbreite (px)',
  'settings.widthHint': 'Ziehen Sie die linke Kante des Panels oder geben Sie einen Wert zwischen {min} und {max} ein',
  'settings.resize': 'Breite des Einstellungsfensters ändern',
  'settings.searchEmpty': 'Nichts gefunden',
  'settings.saved': 'Gespeichert',
  'settings.confirmReset': 'Alle Einstellungen zurücksetzen?',
  'settings.confirmResetDesc':
    'Alle Optionen werden auf ihre Standardwerte zurückgesetzt. Dies kann nicht rückgängig gemacht werden.',

  // Gruppen der Einstellungs-Tabs
  'group.main': 'Allgemein',
  'group.publishing': 'Veröffentlichen',
  'group.system': 'System',

  // Einstellungsregister
  'tab.general': 'Allgemein',
  'tab.general.desc': 'Erweiterung aktivieren und Sprache wählen',
  'tab.sites': 'Websites',
  'tab.sites.desc': 'Auf welchen Websites die Teilen-Schaltfläche erscheint',
  'tab.sharing': 'Teilen',
  'tab.sharing.desc': 'Wohin und wie Beiträge gesendet werden',
  'tab.screenshot': 'Screenshot',
  'tab.screenshot.desc': 'Wie der Screenshot aufgenommen wird',
  'tab.backup': 'Sicherung',
  'tab.backup.desc': 'Einstellungen exportieren, importieren oder zurücksetzen',
  'tab.about': 'Über',
  'tab.about.desc': 'Version, Links und Lizenz',

  // Allgemeine Einstellungen
  'general.enabled': 'Erweiterung aktivieren',
  'general.enabledDesc': 'Die Teilen-Schaltfläche auf unterstützten Websites anzeigen',
  'general.language': 'Sprache',
  'general.languageDesc': 'Sprache der Oberfläche. „Auto“ folgt dem Browser.',
  'general.logging': 'Diagnoseprotokoll',
  'general.loggingDesc': 'Diagnosecodes (SST-####) für Fehlerberichte aufzeichnen',
  'general.toasts': 'Benachrichtigungen',
  'general.toastsDesc': 'Kurze Meldungen nach einer Aktion anzeigen',
  'general.toastPosition': 'Position der Benachrichtigungen',
  'general.toastDuration': 'Dauer der Benachrichtigung (ms)',
  'general.buttonStyle': 'Schaltflächenstil',
  'general.buttonStyleBrand': 'Markenfarben',
  'general.buttonStyleMono': 'Monochrom',

  // Websites
  'sites.desc': 'Websites, auf denen die Teilen-Schaltfläche angezeigt wird',
  'sites.generic': 'Generischer Modus',
  'sites.genericDesc': 'Die Schaltfläche auf jeder Website anzeigen, auch ohne eigenen Adapter',
  'sites.genericWarning': 'Im generischen Modus kann die Schaltfläche an der falschen Stelle erscheinen.',
  'sites.diagnose': 'Diagnose',
  'sites.diagnoseDesc': 'Prüfen, ob der Website-Adapter auf dieser Seite funktioniert',
  'sites.diagnosed': 'Website: {site}; Beiträge gefunden: {posts}; eingebunden: {mounted}',
  'sites.noAdapter': 'Für diese Website gibt es keinen Adapter',

  // Teilen
  'share.target': 'Telegram-Ziel',
  'share.targetDesc': 'Wo der Teilen-Link geöffnet wird',
  'share.targetWeb': 'Telegram Web',
  'share.targetDesktop': 'Desktop-App',
  'share.template': 'Textvorlage',
  'share.templateDesc': 'An Telegram gesendeter Text. {text} wird durch den Beitragstext ersetzt.',
  'share.templateHint': 'Verfügbar: {text}, {title}, {author}, {handle}, {site}',
  'share.preview': 'Vorschau',
  'share.previewChat': 'Telegram-Vorschau',
  'share.previewSample': 'So wird die Nachricht in Telegram aussehen.',
  'share.trim': 'Textlimit für Beiträge (Zeichen)',
  'share.trimDesc': 'Längerer Text wird auf diese Länge gekürzt',
  'share.actions': 'Menüeinträge',
  'share.actionsDesc': 'Welche Einträge im Teilen-Menü erscheinen',
  'share.action.linkText': 'Link und Text',
  'share.action.linkOnly': 'Nur Link',
  'share.action.screenshot': 'Screenshot',
  'share.action.image': 'Bild',
  'share.action.copyLink': 'Link kopieren',
  'share.action.copyText': 'Text kopieren',

  // Screenshot
  'screenshot.scale': 'Skalierung',
  'screenshot.scaleDesc': 'Pixeldichte des aufgenommenen Bildes',
  'screenshot.maxHeight': 'Maximale Höhe (px)',
  'screenshot.maxHeightDesc': 'Höhere Beiträge werden zugeschnitten',
  'screenshot.waitImages': 'Auf Bilder warten (ms)',
  'screenshot.waitImagesDesc': 'Wartezeit für das Laden der Beitragsbilder vor der Aufnahme',
  'screenshot.sourceCaption': 'Quellenangabe',
  'screenshot.sourceCaptionDesc': 'Website-Name und URL unter dem Screenshot einblenden',
  'screenshot.captionText': '{site} — {url}',
  'screenshot.hideChrome': 'Website-Elemente ausblenden',
  'screenshot.hideChromeDesc': 'Navigation, Seitenleisten und andere Seitenelemente während der Aufnahme ausblenden',
  'screenshot.notes': 'Der Screenshot wird in der gewählten Skalierung aufgenommen und auf die maximale Höhe begrenzt.',

  // Sicherung
  'backup.export': 'Einstellungen exportieren',
  'backup.exportDesc': 'Die aktuellen Einstellungen als JSON-Datei speichern',
  'backup.import': 'Einstellungen importieren',
  'backup.importDesc': 'Einstellungen aus einer JSON-Datei wiederherstellen',
  'backup.importFailed': 'Die Datei ist keine gültige Einstellungssicherung',
  'backup.reset': 'Alle Einstellungen zurücksetzen',

  // Über
  'about.version': 'Version',
  'about.links': 'Links',
  'about.license': 'Lizenz',
  'about.thirdParty': 'Drittanbieter-Software',
  'about.disclaimer': 'Nicht mit Telegram oder den unterstützten Websites verbunden.',

  // Positionen der Benachrichtigungen
  'toastPos.bottom-right': 'Unten rechts',
  'toastPos.bottom-left': 'Unten links',
  'toastPos.top-right': 'Oben rechts',
  'toastPos.top-left': 'Oben links',

  // Allgemeine Wörter
  'common.auto': 'Auto',
  'common.on': 'Ein',
  'common.off': 'Aus',
  'common.copy': 'Kopieren',
  'common.download': 'Herunterladen',
  'common.close': 'Schließen',
});
