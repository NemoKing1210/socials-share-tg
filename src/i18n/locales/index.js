/**
 * Locale registry: every translation table keyed by locale id, in the same
 * order as `SUPPORTED_LOCALES`.
 */
import en from './en.js';
import ru from './ru.js';
import de from './de.js';
import es from './es.js';
import fr from './fr.js';
import ptBR from './pt-BR.js';
import zhCN from './zh-CN.js';
import ja from './ja.js';
import ko from './ko.js';
import pl from './pl.js';

export const TRANSLATIONS = Object.freeze({
  en,
  ru,
  de,
  es,
  fr,
  'pt-BR': ptBR,
  'zh-CN': zhCN,
  ja,
  ko,
  pl,
});
