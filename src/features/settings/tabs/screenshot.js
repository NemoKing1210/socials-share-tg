/**
 * Screenshot settings tab: output scale, size and wait limits, plus the two
 * capture-detail switches.
 */
import { t } from '../../../i18n/index.js';
import { el } from '../../../utils/dom.js';
import {
  createNumberInput,
  createRow,
  createSection,
  createSelect,
  createSwitchRow,
} from '../controls.js';
import { getDraft } from '../panel.js';

/**
 * @param {HTMLElement} container
 * @param {object} [draft]
 */
export function renderScreenshot(container, draft = getDraft()) {
  const section = createSection({});
  container.appendChild(section);

  section.appendChild(createRow({
    label: t('screenshot.scale'),
    hint: t('screenshot.scaleDesc'),
    control: createSelect({
      options: [
        { value: '1', label: '1×' },
        { value: '2', label: '2×' },
      ],
      value: draft.screenshot.scale,
      label: t('screenshot.scale'),
      onChange: (value) => {
        draft.screenshot.scale = Number(value);
      },
    }),
  }));

  section.appendChild(createRow({
    label: t('screenshot.maxHeight'),
    hint: t('screenshot.maxHeightDesc'),
    control: createNumberInput({
      value: draft.screenshot.maxHeight,
      min: 500,
      max: 8000,
      label: t('screenshot.maxHeight'),
      onChange: (value) => {
        draft.screenshot.maxHeight = value;
      },
    }),
  }));

  section.appendChild(createRow({
    label: t('screenshot.waitImages'),
    hint: t('screenshot.waitImagesDesc'),
    control: createNumberInput({
      value: draft.screenshot.waitForImagesMs,
      min: 0,
      max: 10000,
      label: t('screenshot.waitImages'),
      onChange: (value) => {
        draft.screenshot.waitForImagesMs = value;
      },
    }),
  }));

  section.appendChild(createSwitchRow({
    checked: draft.screenshot.sourceCaption,
    label: t('screenshot.sourceCaption'),
    hint: t('screenshot.sourceCaptionDesc'),
    onChange: (value) => {
      draft.screenshot.sourceCaption = value;
    },
  }));

  section.appendChild(createSwitchRow({
    checked: draft.screenshot.hideSiteChrome,
    label: t('screenshot.hideChrome'),
    hint: t('screenshot.hideChromeDesc'),
    onChange: (value) => {
      draft.screenshot.hideSiteChrome = value;
    },
  }));

  const notes = createSection({});
  notes.appendChild(el('p', 'sst-hint sst-callout', t('screenshot.notes')));
  container.appendChild(notes);
}
