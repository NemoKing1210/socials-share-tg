import { defineConfig } from 'vite';
import monkey from 'vite-plugin-monkey';
import pkg from './package.json' with { type: 'json' };

const REPO_URL = 'https://github.com/NemoKing1210/socials-share-tg';
const RAW_BASE =
  'https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main';

const NAME = 'Share to Telegram';
const DESCRIPTION_EN =
  'Send posts from social networks to Telegram: link, text, image or screenshot';
const DESCRIPTION_RU =
  'Отправляйте посты из соцсетей в Telegram: ссылка, текст, картинка или скриншот';

export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    minify: 'terser',
    terserOptions: {
      compress: { passes: 2 },
      mangle: true,
      format: { comments: false },
    },
    target: 'es2018',
  },
  plugins: [
    monkey({
      entry: 'src/main.js',
      userscript: {
        name: {
          '': NAME,
          ru: NAME,
          de: NAME,
          es: NAME,
          fr: NAME,
          'pt-BR': NAME,
          'zh-CN': NAME,
          ja: NAME,
          ko: NAME,
          pl: NAME,
        },
        namespace: REPO_URL,
        version: pkg.version,
        description: {
          '': DESCRIPTION_EN,
          ru: DESCRIPTION_RU,
          de: DESCRIPTION_EN,
          es: DESCRIPTION_EN,
          fr: DESCRIPTION_EN,
          'pt-BR': DESCRIPTION_EN,
          'zh-CN': DESCRIPTION_EN,
          ja: DESCRIPTION_EN,
          ko: DESCRIPTION_EN,
          pl: DESCRIPTION_EN,
        },
        author: 'NemoKing1210',
        tag: ['telegram', 'share', 'social'],
        homepageURL: REPO_URL,
        supportURL: `${REPO_URL}/issues`,
        updateURL: `${RAW_BASE}/socials-share-tg.user.js`,
        downloadURL: `${RAW_BASE}/socials-share-tg.user.js`,
        license: 'MIT',
        match: ['*://*/*'],
        exclude: ['*://web.telegram.org/*', '*://*.telegram.org/*'],
        grant: [
          'GM_addStyle',
          'GM_getValue',
          'GM_setValue',
          'GM_registerMenuCommand',
          'GM_xmlhttpRequest',
          'GM_info',
        ],
        connect: ['*'],
        'run-at': 'document-idle',
        noframes: true,
      },
      build: {
        fileName: 'socials-share-tg.user.js',
        metaFileName: true,
      },
    }),
  ],
});
