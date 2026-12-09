// ==UserScript==
// @name               Share to Telegram
// @name:ru            Share to Telegram
// @name:de            Share to Telegram
// @name:es            Share to Telegram
// @name:fr            Share to Telegram
// @name:pt-BR         Share to Telegram
// @name:zh-CN         Share to Telegram
// @name:ja            Share to Telegram
// @name:ko            Share to Telegram
// @name:pl            Share to Telegram
// @namespace          https://github.com/NemoKing1210/socials-share-tg
// @version            0.13.2
// @author             NemoKing1210
// @description        Send posts from social networks to Telegram: link, text, image or screenshot
// @description:ru     Отправляйте посты из соцсетей в Telegram: ссылка, текст, картинка или скриншот
// @description:de     Sende Beiträge aus sozialen Netzwerken an Telegram: Link, Text, Bild oder Screenshot
// @description:es     Envía publicaciones de redes sociales a Telegram: enlace, texto, imagen o captura de pantalla
// @description:fr     Envoyez des publications de réseaux sociaux vers Telegram : lien, texte, image ou capture d'écran
// @description:pt-BR  Envie publicações de redes sociais para o Telegram: link, texto, imagem ou captura de tela
// @description:zh-CN  将社交媒体帖子发送到 Telegram：链接、文字、图片或截图
// @description:ja     ソーシャルメディアの投稿を Telegram に送信：リンク、テキスト、画像、スクリーンショット
// @description:ko     소셜 네트워크의 게시물을 Telegram으로 보내기: 링크, 텍스트, 이미지 또는 스크린샷
// @description:pl     Wysyłaj posty z sieci społecznościowych do Telegrama: link, tekst, obraz lub zrzut ekranu
// @license            MIT
// @homepage           https://github.com/NemoKing1210/socials-share-tg
// @homepageURL        https://github.com/NemoKing1210/socials-share-tg
// @source             https://github.com/NemoKing1210/socials-share-tg.git
// @supportURL         https://github.com/NemoKing1210/socials-share-tg/issues
// @downloadURL        https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js
// @updateURL          https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js
// @match              *://*.x.com/*
// @match              *://*.twitter.com/*
// @match              *://*.reddit.com/*
// @match              *://*.vk.com/*
// @match              *://*.vk.ru/*
// @match              *://*.linkedin.com/*
// @match              *://*.facebook.com/*
// @match              *://*.instagram.com/*
// @match              *://*.youtube.com/*
// @match              *://*.tiktok.com/*
// @match              *://*.threads.com/*
// @match              *://*.threads.net/*
// @match              *://*.bsky.app/*
// @match              *://*.pinterest.com/*
// @match              *://*.habr.com/*
// @match              *://*.medium.com/*
// @match              *://*/@*
// @exclude            *://web.telegram.org/*
// @exclude            *://*.telegram.org/*
// @exclude            *://raw.githubusercontent.com/NemoKing1210/socials-share-tg/*
// @tag                telegram
// @tag                share
// @tag                social
// @connect            *
// @grant              GM_addStyle
// @grant              GM_getValue
// @grant              GM_info
// @grant              GM_registerMenuCommand
// @grant              GM_setValue
// @grant              GM_xmlhttpRequest
// @run-at             document-idle
// @noframes
// ==/UserScript==