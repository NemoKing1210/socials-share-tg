/**
 * English translations — the reference locale and the fallback for every
 * other locale. Keys are flat, dot-joined strings in display order.
 */
export default Object.freeze({
  // Share menu
  'menu.share': 'Send to Telegram',
  'menu.linkText': 'Send link and text',
  'menu.linkOnly': 'Send link only',
  'menu.screenshot': 'Send screenshot',
  'menu.image': 'Send image',
  'menu.copyLink': 'Copy link',
  'menu.copyText': 'Copy text',
  'menu.settings': 'Settings',
  'menu.about': 'About',
  'menu.screenshotHint': 'The post is captured as an image',
  'menu.imageHint': 'Choose one of the post images to send',

  // Toasts
  'toast.copied': '{what} copied',
  'toast.screenshotCopied': 'Screenshot copied',
  'toast.imageCopied': 'Image {index} of {total} copied',
  'toast.shareBlocked': 'The browser blocked sharing — copy the link instead',
  'toast.openTelegram': 'Open Telegram to finish sending',
  'toast.saved': 'Settings saved',
  'toast.imported': 'Settings imported',
  'toast.importFailed': 'Could not import settings',
  'toast.resetDone': 'Settings reset to defaults',
  'toast.captureFailed': 'Could not capture the post',
  'toast.captureFailedHint': 'Scroll the post into view and try again',
  'toast.imageFailed': 'Could not load the image',
  'toast.noMedia': 'No images found in this post',

  // Share button
  'button.label': 'Share',
  'button.tooltip': 'Send to Telegram',

  // Settings panel chrome
  'settings.title': 'Settings',
  'settings.save': 'Save',
  'settings.cancel': 'Cancel',
  'settings.reset': 'Reset',
  'settings.search': 'Search settings',
  'settings.close': "Close",
  'settings.width': 'Panel width (px)',
  'settings.widthHint': 'Drag the left edge of the panel or enter a value between {min} and {max}',
  'settings.resize': 'Resize settings panel',
  'settings.searchEmpty': 'Nothing found',
  'settings.saved': 'Saved',
  'settings.confirmReset': 'Reset all settings?',
  'settings.confirmResetDesc':
    'Every option returns to its default value. This cannot be undone.',

  // Settings nav groups
  'group.main': 'Main',
  'group.publishing': 'Publishing',
  'group.system': 'System',

  // Settings tabs
  'tab.general': 'General',
  'tab.general.desc': 'Enable the extension and choose its language',
  'tab.sites': 'Sites',
  'tab.sites.desc': 'Choose on which sites the share button appears',
  'tab.sharing': 'Sharing',
  'tab.sharing.desc': 'Where and how posts are sent',
  'tab.screenshot': 'Screenshot',
  'tab.screenshot.desc': 'How the screenshot is captured',
  'tab.backup': 'Backup',
  'tab.backup.desc': 'Export, import or reset settings',
  'tab.about': 'About',
  'tab.about.desc': 'Version, links and license',

  // General settings
  'general.enabled': 'Enable the extension',
  'general.enabledDesc': 'Show the share button on supported sites',
  'general.language': 'Language',
  'general.languageDesc': 'Interface language. “Auto” follows the browser.',
  'general.logging': 'Diagnostic log',
  'general.loggingDesc': 'Record diagnostic codes (SST-####) for bug reports',
  'general.toasts': 'Notifications',
  'general.toastsDesc': 'Show short messages after an action',
  'general.toastPosition': 'Notification position',
  'general.toastDuration': 'Notification duration (ms)',
  'general.buttonStyle': 'Button style',
  'general.buttonStyleBrand': 'Brand',
  'general.buttonStyleMono': 'Monochrome',

  // Sites
  'sites.desc': 'Sites where the share button is shown',
  'sites.generic': 'Generic mode',
  'sites.genericDesc': 'Show the button on every site, even without a dedicated adapter',
  'sites.genericWarning': 'Generic mode can place the button in a wrong position.',
  'sites.diagnose': 'Diagnose',
  'sites.diagnoseDesc': 'Check if a site adapter is working on this page',
  'sites.diagnosed': 'Site: {site}; posts found: {posts}; mounted: {mounted}',
  'sites.noAdapter': 'No adapter for this site',

  // Sharing
  'share.target': 'Telegram target',
  'share.targetDesc': 'Where the share link opens',
  'share.targetWeb': 'Telegram Web',
  'share.targetDesktop': 'Desktop app',
  'share.template': 'Text template',
  'share.templateDesc': 'Text sent to Telegram. {text} is replaced with the post text.',
  'share.templateHint': 'Available: {text}, {title}, {author}, {handle}, {site}',
  'share.preview': 'Preview',
  'share.previewChat': 'Telegram preview',
  'share.previewSample': 'This is how the message will look in Telegram.',
  'share.trim': 'Post text limit (characters)',
  'share.trimDesc': 'Longer text is trimmed to this length',
  'share.actions': 'Menu actions',
  'share.actionsDesc': 'Which items appear in the share menu',
  'share.action.linkText': 'Link and text',
  'share.action.linkOnly': 'Link only',
  'share.action.screenshot': 'Screenshot',
  'share.action.image': 'Image',
  'share.action.copyLink': 'Copy link',
  'share.action.copyText': 'Copy text',

  // Screenshot
  'screenshot.scale': 'Scale',
  'screenshot.scaleDesc': 'Pixel density of the captured image',
  'screenshot.maxHeight': 'Maximum height (px)',
  'screenshot.maxHeightDesc': 'Taller posts are cropped',
  'screenshot.waitImages': 'Wait for images (ms)',
  'screenshot.waitImagesDesc': 'Time to wait for post images to load before capture',
  'screenshot.sourceCaption': 'Source caption',
  'screenshot.sourceCaptionDesc': 'Draw the site name and URL under the screenshot',
  'screenshot.captionText': '{site} — {url}',
  'screenshot.hideChrome': 'Hide site chrome',
  'screenshot.hideChromeDesc': 'Hide navigation, sidebars and other page elements during capture',
  'screenshot.notes': 'The screenshot is captured at the selected scale and limited to the maximum height.',

  // Backup
  'backup.export': 'Export settings',
  'backup.exportDesc': 'Save the current settings as a JSON file',
  'backup.import': 'Import settings',
  'backup.importDesc': 'Restore settings from a JSON file',
  'backup.importFailed': 'The file is not a valid settings backup',
  'backup.reset': 'Reset all settings',

  // About
  'about.version': 'Version',
  'about.links': 'Links',
  'about.license': 'License',
  'about.thirdParty': 'Third-party software',
  'about.disclaimer': 'Not affiliated with Telegram or any of the supported sites.',

  // Toast positions
  'toastPos.bottom-right': 'Bottom right',
  'toastPos.bottom-left': 'Bottom left',
  'toastPos.top-right': 'Top right',
  'toastPos.top-left': 'Top left',

  // Common words
  'common.auto': 'Auto',
  'common.on': 'On',
  'common.off': 'Off',
  'common.copy': 'Copy',
  'common.download': 'Download',
  'common.close': 'Close',
});
