/**
 * Sharing settings tab.
 *
 * Telegram target, the text template with a live preview, the post-text limit
 * and the per-action menu switches. `applyTemplate` comes from `utils/text.js`
 * so this tab never imports the share feature.
 */
import { SHARE_TEXT_TRIM_MAX } from '../../../core/constants.js';
import { t } from '../../../i18n/index.js';
import { applyTemplate } from '../../../utils/text.js';
import { el } from '../../../utils/dom.js';
import {
  createField,
  createNumberInput,
  createRow,
  createSection,
  createSelect,
  createSwitchRow,
  createTextArea,
} from '../controls.js';
import { getDraft } from '../panel.js';

/** Representative post used by the template preview. */
export const SAMPLE_VARS = Object.freeze({
  text: 'Hello world',
  title: 'Title',
  author: 'Ann',
  handle: '@ann',
  site: 'X (Twitter)',
});

/**
 * @param {HTMLElement} container
 * @param {object} [draft]
 */
export function renderSharing(container, draft = getDraft()) {
  const section = createSection({
    title: t('tab.sharing'),
    hint: t('tab.sharing.desc'),
  });
  container.appendChild(section);

  section.appendChild(createRow({
    label: t('share.target'),
    hint: t('share.targetDesc'),
    control: createSelect({
      options: [
        { value: 'web', label: t('share.targetWeb') },
        { value: 'desktop', label: t('share.targetDesktop') },
      ],
      value: draft.share.target,
      label: t('share.target'),
      onChange: (value) => {
        draft.share.target = value;
      },
    }),
  }));

  const preview = el('div', 'sst-share-preview');
  preview.dataset.sstSettingsOnly = 'true';
  preview.setAttribute('aria-live', 'polite');
  preview.textContent = applyTemplate(draft.share.textTemplate, SAMPLE_VARS);

  section.appendChild(createField({
    label: t('share.template'),
    hint: `${t('share.templateDesc')} ${t('share.templateHint')}`,
    control: createTextArea({
      value: draft.share.textTemplate,
      label: t('share.template'),
      onChange: (value) => {
        draft.share.textTemplate = value;
        preview.textContent = applyTemplate(value, SAMPLE_VARS);
      },
    }),
  }));

  section.appendChild(createField({
    label: t('share.preview'),
    control: preview,
  }));

  section.appendChild(createRow({
    label: t('share.trim'),
    hint: t('share.trimDesc'),
    control: createNumberInput({
      value: draft.share.textTrim,
      min: 0,
      max: SHARE_TEXT_TRIM_MAX,
      label: t('share.trim'),
      onChange: (value) => {
        draft.share.textTrim = value;
      },
    }),
  }));

  const actions = createSection({
    title: t('share.actions'),
    hint: t('share.actionsDesc'),
  });
  section.appendChild(actions);

  for (const key of Object.keys(draft.share.actions)) {
    actions.appendChild(createSwitchRow({
      checked: draft.share.actions[key] !== false,
      label: t(`share.action.${key}`),
      onChange: (value) => {
        draft.share.actions[key] = value;
      },
    }));
  }
}
