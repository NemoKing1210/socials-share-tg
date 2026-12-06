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
const DESCRIPTION_DE =
  'Sende Beiträge aus sozialen Netzwerken an Telegram: Link, Text, Bild oder Screenshot';
const DESCRIPTION_ES =
  'Envía publicaciones de redes sociales a Telegram: enlace, texto, imagen o captura de pantalla';
const DESCRIPTION_FR =
  "Envoyez des publications de réseaux sociaux vers Telegram : lien, texte, image ou capture d'écran";
const DESCRIPTION_PT_BR =
  'Envie publicações de redes sociais para o Telegram: link, texto, imagem ou captura de tela';
const DESCRIPTION_ZH_CN =
  '将社交媒体帖子发送到 Telegram：链接、文字、图片或截图';
const DESCRIPTION_JA =
  'ソーシャルメディアの投稿を Telegram に送信：リンク、テキスト、画像、スクリーンショット';
const DESCRIPTION_KO =
  '소셜 네트워크의 게시물을 Telegram으로 보내기: 링크, 텍스트, 이미지 또는 스크린샷';
const DESCRIPTION_PL =
  'Wysyłaj posty z sieci społecznościowych do Telegrama: link, tekst, obraz lub zrzut ekranu';

const LICENSE_BANNER =
  '/*! modern-screenshot v4.7.0 — MIT © 2021-present wxm — https://github.com/qq15725/modern-screenshot */';

/**
 * Insert the bundled library's MIT notice after the userscript metadata block
 * so it sits at the top of the script body. Rollup's own `output.banner` lands
 * inside the IIFE wrapper that vite-plugin-monkey indents, and renderChunk
 * output is indented with it.
 *
 * The build fails loudly when the target chunk or the metadata terminator is
 * missing: publishing the userscript without the required notice is worse than
 * a failed build. A second generate pass leaves an already-inserted banner
 * alone.
 */
function licenseBannerPlugin() {
  return {
    name: 'license-banner',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const target = 'socials-share-tg.user.js';
        const marker = '// ==/UserScript==';
        let inserted = false;

        for (const output of Object.values(bundle)) {
          if (output.type !== 'chunk' || output.fileName !== target) continue;

          const at = output.code.indexOf(marker);
          if (at === -1) {
            throw new Error(
              `license-banner: "${target}" has no "${marker}" terminator; `
              + 'refusing to insert the MIT notice before the metadata block',
            );
          }

          const cutoff = at + marker.length;
          const rest = output.code.slice(cutoff);
          if (rest.startsWith(`\n\n${LICENSE_BANNER}`)) {
            inserted = true;
            break;
          }

          output.code = `${output.code.slice(0, cutoff)}\n\n${LICENSE_BANNER}${rest}`;
          inserted = true;
          break;
        }

        if (!inserted) {
          throw new Error(
            `license-banner: no "${target}" chunk in the bundle; `
            + 'the MIT notice cannot be inserted',
          );
        }
      },
    },
  };
}

export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    minify: 'terser',
    terserOptions: {
      compress: { passes: 2 },
      mangle: true,
      format: { comments: 'some' },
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
          de: DESCRIPTION_DE,
          es: DESCRIPTION_ES,
          fr: DESCRIPTION_FR,
          'pt-BR': DESCRIPTION_PT_BR,
          'zh-CN': DESCRIPTION_ZH_CN,
          ja: DESCRIPTION_JA,
          ko: DESCRIPTION_KO,
          pl: DESCRIPTION_PL,
        },
        author: 'NemoKing1210',
        tag: ['telegram', 'share', 'social'],
        homepageURL: REPO_URL,
        supportURL: `${REPO_URL}/issues`,
        updateURL: `${RAW_BASE}/socials-share-tg.user.js`,
        downloadURL: `${RAW_BASE}/socials-share-tg.user.js`,
        license: 'MIT',
        // Only the sites this script implements an adapter for. The list is
        // the union of every adapter's `hosts` array in `src/sites/`, with
        // `www.` and `m.` variants because adapters match by host suffix.
        // Mastodon is federated: it has no fixed host, and `mastodon.js`
        // recognises an instance by `meta[name="generator"]`. Its pages are
        // covered by the `*/@*` paths every Mastodon-compatible server uses
        // for profiles and statuses. Turning on the opt-in generic adapter
        // does not run on other sites, because the match is this list.
        match: [
          '*://*.x.com/*',
          '*://*.twitter.com/*',
          '*://*.reddit.com/*',
          '*://*.vk.com/*',
          '*://*.vk.ru/*',
          '*://*.linkedin.com/*',
          '*://*.facebook.com/*',
          '*://*.instagram.com/*',
          '*://*.youtube.com/*',
          '*://*.tiktok.com/*',
          '*://*.threads.com/*',
          '*://*.threads.net/*',
          '*://*.bsky.app/*',
          '*://*.pinterest.com/*',
          '*://*.habr.com/*',
          '*://*.medium.com/*',
          '*://*/@*',
        ],
        exclude: [
          '*://web.telegram.org/*',
          '*://*.telegram.org/*',
          '*://raw.githubusercontent.com/NemoKing1210/socials-share-tg/*',
        ],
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
    licenseBannerPlugin(),
  ],
});
