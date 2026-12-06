/**
 * Backup settings tab: export the current settings as JSON, import a backup
 * and reset the draft to defaults.
 *
 * Export/import round-trip is self-contained: the file carries an application
 * marker, the script version and the full settings record. Import accepts both
 * that envelope and a bare settings object, because users hand-edit backups.
 */
import { getDefaults } from '../../../core/constants.js';
import { Codes, createLogger } from '../../../core/logger/index.js';
import { normalizeImportedSettings } from '../../../core/settings.js';
import { t } from '../../../i18n/index.js';
import { showToast } from '../../../ui/toast.js';
import { el } from '../../../utils/dom.js';
import { downloadText } from '../../../utils/download.js';
import { confirmDialog } from '../confirm.js';
import {
  createButton,
  createRow,
  createSection,
} from '../controls.js';
import {
  applyDockWidth,
  applyImportedSettings,
  getDraft,
  getScriptVersion,
} from '../panel.js';

const log = createLogger('settings-backup');

/** Marker written into every exported file. */
export const BACKUP_APP = 'share-to-telegram';
/** File name offered to the browser. */
export const BACKUP_FILENAME = 'share-to-telegram-settings.json';

/** Top-level keys that mark a bare object as a settings record. */
const SETTINGS_KEYS = [
  'language',
  'enabled',
  'logging',
  'toasts',
  'button',
  'panel',
  'share',
  'screenshot',
  'sites',
];

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Whether an object carries an application marker and, when it does, whether
 * the marker names this script.
 *
 * @param {Record<string, unknown>} value
 * @returns {boolean}
 */
function hasValidAppMarker(value) {
  if (!Object.prototype.hasOwnProperty.call(value, 'app')) return true;
  return value.app === BACKUP_APP;
}

/**
 * Whether a bare object looks like a settings record: at least one recognised
 * top-level settings key must be present.
 *
 * @param {Record<string, unknown>} value
 * @returns {boolean}
 */
function hasSettingsShape(value) {
  return SETTINGS_KEYS.some((key) => Object.prototype.hasOwnProperty.call(value, key));
}

/**
 * Validate the object an import would be applied from. An `app` marker must
 * name this script, and the object must always look like settings; the marker
 * alone is not enough.
 *
 * @param {Record<string, unknown>} value
 * @returns {boolean}
 */
function isValidImportSource(value) {
  if (!isPlainObject(value)) return false;
  if (!hasValidAppMarker(value)) return false;
  return hasSettingsShape(value);
}

/**
 * The backup envelope for a draft.
 *
 * @param {object} [draft]
 * @returns {{ app: string, version: string, settings: object }}
 */
export function buildBackup(draft = getDraft()) {
  return {
    app: BACKUP_APP,
    version: getScriptVersion(),
    settings: draft,
  };
}

/**
 * Serialise a backup to the text written into the downloaded file.
 *
 * @param {object} [draft]
 * @returns {string}
 */
export function serializeBackup(draft = getDraft()) {
  return JSON.stringify(buildBackup(draft), null, 2);
}

/**
 * Download the current draft as a settings backup.
 *
 * @param {object} [draft]
 * @returns {boolean} whether the download was triggered
 */
export function exportBackup(draft = getDraft()) {
  return downloadText(serializeBackup(draft), BACKUP_FILENAME);
}

/**
 * Read a `File` as text, preferring `Blob.text` and falling back to
 * `FileReader` for browsers (and older jsdom) that lack it.
 *
 * @param {Blob|{ text?: () => Promise<string> }} file
 * @returns {Promise<string>}
 */
export async function readFileText(file) {
  try {
    if (file && typeof file.text === 'function') {
      const text = await file.text();
      if (typeof text === 'string') return text;
    }
  } catch {
    /* fall through to FileReader */
  }

  return new Promise((resolve) => {
    try {
      const Reader = globalThis.FileReader || globalThis.window?.FileReader;
      if (typeof Reader !== 'function') {
        resolve('');
        return;
      }
      const reader = new Reader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsText(file);
    } catch {
      resolve('');
    }
  });
}

/**
 * Parse backup text and normalise it. Returns `null` when the text is not JSON
 * or does not describe this script's settings, including a valid JSON object
 * that merely happens to be an object (for example a `package.json`).
 *
 * @param {unknown} text
 * @returns {object|null}
 */
export function importSettingsText(text) {
  let parsed;
  try {
    parsed = JSON.parse(String(text));
  } catch (error) {
    log.warn(Codes.PANEL_IMPORT, 'backup file is not valid JSON', error);
    return null;
  }
  if (!isPlainObject(parsed)) {
    log.warn(Codes.PANEL_IMPORT, 'backup file is not a settings object');
    return null;
  }
  if (!hasValidAppMarker(parsed)) {
    log.warn(Codes.PANEL_IMPORT, 'backup file belongs to another application');
    return null;
  }
  const isWrapped = parsed.settings !== undefined;
  if (isWrapped && !isPlainObject(parsed.settings)) {
    log.warn(Codes.PANEL_IMPORT, 'backup settings must be a JSON object');
    return null;
  }
  const source = isWrapped ? parsed.settings : parsed;
  if (!isValidImportSource(source)) {
    log.warn(Codes.PANEL_IMPORT, 'backup file is not a settings backup');
    return null;
  }
  return normalizeImportedSettings(source);
}

/**
 * Import one file: read, validate, persist and report. A successful import
 * closes the panel through `applyImportedSettings`.
 *
 * @param {Blob|{ text?: () => Promise<string> }} file
 * @returns {Promise<boolean>}
 */
export async function importBackupFile(file) {
  const text = await readFileText(file);
  const settings = importSettingsText(text);
  if (!settings) {
    showToast({
      type: 'error',
      title: t('toast.importFailed'),
      message: t('backup.importFailed'),
    });
    return false;
  }
  applyImportedSettings(settings);
  showToast({ type: 'success', title: t('toast.imported') });
  return true;
}

/**
 * Replace the draft's contents with defaults in place, so the panel's
 * reference to the same object sees the reset when another tab renders.
 *
 * @param {object} draft
 */
export function resetDraft(draft) {
  const defaults = getDefaults();
  for (const key of Object.keys(draft)) delete draft[key];
  Object.assign(draft, defaults);
  return draft;
}

/**
 * @param {HTMLElement} container
 * @param {object} [draft]
 */
export function renderBackup(container, draft = getDraft()) {
  const section = createSection({});
  container.appendChild(section);

  section.appendChild(createRow({
    label: t('backup.export'),
    hint: t('backup.exportDesc'),
    control: createButton({
      label: t('backup.export'),
      onClick: () => {
        exportBackup(draft);
      },
    }),
  }));

  const fileInput = el('input', 'sst-backup__file');
  fileInput.type = 'file';
  fileInput.accept = 'application/json,.json';
  fileInput.hidden = true;
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    await importBackupFile(file);
    try {
      fileInput.value = '';
    } catch {
      /* clearing a file input is best-effort */
    }
  });

  section.appendChild(createRow({
    label: t('backup.import'),
    hint: t('backup.importDesc'),
    control: createButton({
      label: t('backup.import'),
      onClick: () => {
        try {
          fileInput.click();
        } catch {
          /* opening the picker is best-effort */
        }
      },
    }),
  }));
  section.appendChild(fileInput);

  const resetSection = createSection({});
  resetSection.appendChild(createRow({
    label: t('backup.reset'),
    control: createButton({
      label: t('backup.reset'),
      tone: 'danger',
      onClick: async () => {
        const confirmed = await confirmDialog({
          title: t('settings.confirmReset'),
          message: t('settings.confirmResetDesc'),
          confirmLabel: t('settings.reset'),
        });
        if (!confirmed) return;
        resetDraft(draft);
        applyDockWidth(draft.panel.width);
        showToast({ type: 'success', title: t('toast.resetDone') });
      },
    }),
  }));
  container.appendChild(resetSection);
}
