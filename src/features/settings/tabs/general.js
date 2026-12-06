/**
 * General settings tab: extension switch, language, notifications and the
 * share-button style. Every control mutates the supplied draft only; the panel
 * shell owns persistence.
 */
import {
  PANEL_WIDTH_MAX,
  PANEL_WIDTH_MIN,
  SUPPORTED_LANGUAGES,
  TOAST_MAX_DURATION_MS,
} from '../../../core/constants.js';
import { t } from '../../../i18n/index.js';
import { LOCALE_NATIVE_NAMES } from '../../../i18n/meta.js';
import {
  createNumberInput,
  createRow,
  createSection,
  createSelect,
  createSwitchRow,
} from '../controls.js';
import { applyDockWidth, getDraft } from '../panel.js';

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

  interfaceSection.appendChild(createRow({
    label: t('general.buttonStyle'),
    control: createSelect({
      options: [
        { value: 'brand', label: t('general.buttonStyleBrand') },
        { value: 'mono', label: t('general.buttonStyleMono') },
      ],
      value: draft.button.style,
      label: t('general.buttonStyle'),
      onChange: (value) => {
        draft.button.style = value;
      },
    }),
  }));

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
}
