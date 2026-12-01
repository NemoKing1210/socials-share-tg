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
// @version            0.1.0
// @author             NemoKing1210
// @description        Send posts from social networks to Telegram: link, text, image or screenshot
// @description:ru     Отправляйте посты из соцсетей в Telegram: ссылка, текст, картинка или скриншот
// @description:de     Send posts from social networks to Telegram: link, text, image or screenshot
// @description:es     Send posts from social networks to Telegram: link, text, image or screenshot
// @description:fr     Send posts from social networks to Telegram: link, text, image or screenshot
// @description:pt-BR  Send posts from social networks to Telegram: link, text, image or screenshot
// @description:zh-CN  Send posts from social networks to Telegram: link, text, image or screenshot
// @description:ja     Send posts from social networks to Telegram: link, text, image or screenshot
// @description:ko     Send posts from social networks to Telegram: link, text, image or screenshot
// @description:pl     Send posts from social networks to Telegram: link, text, image or screenshot
// @license            MIT
// @homepage           https://github.com/NemoKing1210/socials-share-tg
// @homepageURL        https://github.com/NemoKing1210/socials-share-tg
// @source             https://github.com/NemoKing1210/socials-share-tg.git
// @supportURL         https://github.com/NemoKing1210/socials-share-tg/issues
// @downloadURL        https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js
// @updateURL          https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js
// @match              *://*/*
// @exclude            *://web.telegram.org/*
// @exclude            *://*.telegram.org/*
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

(s=>{if(typeof GM_addStyle=="function"){GM_addStyle(s);return}const t=document.createElement("style");t.textContent=s,document.head.append(t)})(' :root{--sst-brand: #229ED9;--sst-brand-strong: #1a8bc4;--sst-surface: #ffffff;--sst-surface-raised: #f6f8fa;--sst-border: rgba(0, 0, 0, .14);--sst-text: #1f2328;--sst-text-muted: #656d76;--sst-shadow: 0 8px 24px rgba(0, 0, 0, .18);--sst-radius: 10px;--sst-font: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;--sst-z-menu: 2147483000;--sst-z-toast: 2147483001;--sst-z-modal: 2147483002}.sst-theme-dark{--sst-surface: #1c1f24;--sst-surface-raised: #262a31;--sst-border: rgba(255, 255, 255, .16);--sst-text: #e6edf3;--sst-text-muted: #9aa4b0;--sst-shadow: 0 8px 24px rgba(0, 0, 0, .5)} ');

(function () {
	'use strict';

	"loading"===document.readyState&&document.addEventListener("DOMContentLoaded",function(){});

})();