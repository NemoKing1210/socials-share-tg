/**
 * General settings tab: extension switch, language, notifications and the
 * share-button style. Every control mutates the supplied draft only; the panel
 * shell owns persistence.
 */
import {
  BUTTON_CUSTOM_COLOR_DEFAULT,
  BUTTON_STYLES,
  DEFAULT_HOTKEY_COMBO,
  PANEL_WIDTH_MAX,
  PANEL_WIDTH_MIN,
  SUPPORTED_LANGUAGES,
  THEME_MODES,
  TOAST_MAX_DURATION_MS,
} from '../../../core/constants.js';
import { t } from '../../../i18n/index.js';
import { LOCALE_NATIVE_NAMES } from '../../../i18n/meta.js';
import { telegramIcon } from '../../../ui/icons.js';
import {
  createColorInput,
  createHotkeyInput,
  createNumberInput,
  createRow,
  createSection,
  createSelect,
  createSwitchRow,
} from '../controls.js';
import { applyDockWidth, CONDITIONAL_ROW_ATTR, getDraft, refreshSettingsSearch, refreshSettingsTheme } from '../panel.js';
import { normalizeHexColor } from '../../../utils/color.js';
import { el } from '../../../utils/dom.js';
import { PREVIEW_CLASS, paintButtonPreview } from '../../shareButton/inject.js';

/**
 * @param {Record<string, string>} draft
 * @returns {Array<{ value: string, label: string }>}
 */
function languageOptions(draft) {
  return SUPPORTED_LANGUAGES.map((value) => ({
    value,
    label: value === 'auto'
      ? t('common.auto')
      : (LOCALE_NATIVE_NAMES[value] || value),
  }));
}

/** i18n label key for each style; the ids themselves are not translated. */
const STYLE_LABEL_KEYS = {
  brand: 'general.buttonStyleBrand',
  mono: 'general.buttonStyleMono',
  custom: 'general.buttonStyleCustom',
};

/**
 * @returns {Array<{ value: string, label: string }>}
 */
function buttonStyleOptions() {
  return BUTTON_STYLES.map((value) => ({
    value,
    label: t(STYLE_LABEL_KEYS[value] || 'general.buttonStyleBrand'),
  }));
}

/** i18n label key for each theme mode; the ids themselves are not translated. */
const THEME_LABEL_KEYS = {
  auto: 'themeMode.auto',
  light: 'themeMode.light',
  dark: 'themeMode.dark',
};

/**
 * @returns {Array<{ value: string, label: string }>}
 */
function themeOptions() {
  return THEME_MODES.map((value) => ({
    value,
    label: t(THEME_LABEL_KEYS[value] || 'themeMode.auto'),
  }));
}

/**
 * @param {HTMLElement} container
 * @param {object} [draft]
 */
export function renderGeneral(container, draft = getDraft()) {
  const section = createSection({});
  container.appendChild(section);

  section.appendChild(createSwitchRow({
    checked: draft.enabled,
    label: t('general.enabled'),
    hint: t('general.enabledDesc'),
    onChange: (value) => {
      draft.enabled = value;
    },
  }));

  section.appendChild(createRow({
    label: t('general.language'),
    hint: t('general.languageDesc'),
    control: createSelect({
      options: languageOptions(draft),
      value: draft.language,
      label: t('general.language'),
      onChange: (value) => {
        draft.language = value;
      },
    }),
  }));

  section.appendChild(createSwitchRow({
    checked: draft.logging.enabled,
    label: t('general.logging'),
    hint: t('general.loggingDesc'),
    onChange: (value) => {
      draft.logging.enabled = value;
    },
  }));

  const interfaceSection = createSection({});
  container.appendChild(interfaceSection);
  interfaceSection.appendChild(createRow({
    label: t('general.theme'),
    hint: t('general.themeDesc'),
    control: createSelect({
      options: themeOptions(),
      value: draft.theme,
      label: t('general.theme'),
      onChange: (value) => {
        draft.theme = value;
        // Preview the choice on the open dock before Save.
        refreshSettingsTheme();
      },
    }),
  }));

  interfaceSection.appendChild(createSwitchRow({
    checked: draft.toasts.enabled,
    label: t('general.toasts'),
    hint: t('general.toastsDesc'),
    onChange: (value) => {
      draft.toasts.enabled = value;
    },
  }));

  interfaceSection.appendChild(createRow({
    label: t('general.toastPosition'),
    control: createSelect({
      options: [
        { value: 'bottom-right', label: t('toastPos.bottom-right') },
        { value: 'bottom-left', label: t('toastPos.bottom-left') },
        { value: 'top-right', label: t('toastPos.top-right') },
        { value: 'top-left', label: t('toastPos.top-left') },
      ],
      value: draft.toasts.position,
      label: t('general.toastPosition'),
      onChange: (value) => {
        draft.toasts.position = value;
      },
    }),
  }));

  interfaceSection.appendChild(createRow({
    label: t('general.toastDuration'),
    control: createNumberInput({
      value: draft.toasts.duration,
      min: 0,
      max: TOAST_MAX_DURATION_MS,
      label: t('general.toastDuration'),
      onChange: (value) => {
        draft.toasts.duration = value;
      },
    }),
  }));

  // A live sample of the button sits beside the style picker, so the effect of
  // a style or colour is visible without saving and closing the panel.
  const preview = el('span', `sst-share-btn ${PREVIEW_CLASS}`);
  preview.setAttribute('aria-hidden', 'true');
  preview.appendChild(telegramIcon());

  const styleSelect = createSelect({
    options: buttonStyleOptions(),
    value: draft.button.style,
    label: t('general.buttonStyle'),
    onChange: (value) => {
      draft.button.style = value;
      syncColorRow();
      syncPreview();
    },
  });

  const styleControl = el('div', 'sst-button-style');
  styleControl.append(preview, styleSelect);

  function syncPreview() {
    paintButtonPreview(preview, draft.button);
  }

  interfaceSection.appendChild(createRow({
    label: t('general.buttonStyle'),
    hint: t('general.buttonStyleDesc'),
    control: styleControl,
  }));

  // The colour only matters for the custom style, so its row appears and
  // disappears with the choice instead of sitting there as a dead control.
  // Visibility is expressed with an attribute, not `hidden`: the search filter
  // owns `hidden` on every row, and the toggle asks it to run again so a query
  // that hides the row (or a stale `hidden` from an earlier query) is honoured.
  const colorRow = createRow({
    label: t('general.buttonColor'),
    hint: t('general.buttonColorDesc'),
    control: createColorInput({
      value: normalizeHexColor(draft.button.customColor, BUTTON_CUSTOM_COLOR_DEFAULT),
      label: t('general.buttonColor'),
      onChange: (value) => {
        draft.button.customColor = value;
        syncPreview();
      },
    }),
  });
  colorRow.setAttribute(CONDITIONAL_ROW_ATTR, '');

  function syncColorRow() {
    if (draft.button.style === 'custom') {
      colorRow.removeAttribute(CONDITIONAL_ROW_ATTR);
      // Drop a `hidden` an earlier search may have left behind, then let the
      // search re-evaluate the row against the current query.
      colorRow.hidden = false;
    } else {
      colorRow.setAttribute(CONDITIONAL_ROW_ATTR, '');
    }
    refreshSettingsSearch();
  }

  interfaceSection.appendChild(colorRow);
  syncColorRow();
  syncPreview();

  const widthInput = createNumberInput({
    value: draft.panel.width,
    min: PANEL_WIDTH_MIN,
    max: PANEL_WIDTH_MAX,
    label: t('settings.width'),
    onChange: (value) => {
      draft.panel.width = value;
      applyDockWidth(value);
    },
  });
  widthInput.dataset.sstPanelWidth = 'true';

  interfaceSection.appendChild(createRow({
    label: t('settings.width'),
    hint: t('settings.widthHint', { min: PANEL_WIDTH_MIN, max: PANEL_WIDTH_MAX }),
    control: widthInput,
  }));

  // The keyboard shortcut is its own section: it changes how the whole feature
  // is opened, not the look of the button or the panel.
  if (!draft.hotkey || typeof draft.hotkey !== 'object') {
    draft.hotkey = { enabled: false, combo: DEFAULT_HOTKEY_COMBO };
  }
  const shortcutSection = createSection({
    title: t('hotkey.section'),
    hint: t('hotkey.sectionHint'),
  });
  container.appendChild(shortcutSection);

  shortcutSection.appendChild(createSwitchRow({
    checked: draft.hotkey.enabled,
    label: t('hotkey.enabled'),
    hint: t('hotkey.enabledDesc'),
    onChange: (value) => {
      draft.hotkey.enabled = value;
    },
  }));

  shortcutSection.appendChild(createRow({
    label: t('hotkey.combo'),
    hint: t('hotkey.comboDesc'),
    control: createHotkeyInput({
      value: draft.hotkey.combo,
      defaultValue: DEFAULT_HOTKEY_COMBO,
      label: t('hotkey.combo'),
      onChange: (value) => {
        draft.hotkey.combo = value;
      },
    }),
  }));
}
