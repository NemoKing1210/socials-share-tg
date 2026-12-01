/**
 * Entry point.
 *
 * The stylesheet is imported here so the bundler injects it; every bootable
 * step lives in `app.js`, which stays free of CSS so Node tests can import it.
 */
import './styles/tokens.css';
import './styles/app.css';
import { init } from './app.js';

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
