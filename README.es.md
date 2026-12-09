# Share to Telegram

[English](README.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · **Español** · [Français](README.fr.md) · [Português (Brasil)](README.pt-BR.md) · [中文（简体）](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Polski](README.pl.md)

[![CI](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml/badge.svg)](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml)
[![Install](https://img.shields.io/badge/install-userscript-2ea44f)](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.13.2-blue)](CHANGELOG.md)

Un userscript que añade un botón para compartir en Telegram a las publicaciones de X (Twitter), Reddit, VK, LinkedIn, Facebook, Instagram, YouTube, TikTok, Threads, Bluesky, Mastodon, Pinterest, Habr y Medium. Un clic envía un enlace con texto de vista previa, copia el texto de la publicación o pone en el portapapeles una captura PNG —o la propia imagen de la publicación— lista para pegar en cualquier chat de Telegram.

> **Estado:** versión temprana (`0.1.0`). Los selectores están comprobados con marcado guardado; la verificación en vivo en algunos sitios sigue anotada en [TODO.md](TODO.md) antes de la primera publicación pública.

## Capturas

Las capturas están previstas para la primera publicación pública. La lista de comprobación para tomarlas está en [docs/screenshots/README.md](docs/screenshots/README.md).

## Instalación

1. Instala un gestor de userscripts: [Tampermonkey](https://www.tampermonkey.net/), [Violentmonkey](https://violentmonkey.github.io/) o [ScriptCat](https://scriptcat.org/). Greasemonkey se admite en la medida de lo posible.
2. Abre la URL de instalación y confirma la instalación en el gestor:

```text
https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js
```

3. Abre cualquier sitio compatible. Aparecerá un botón de Telegram junto a los controles de acción de cada publicación; si no aparece, abre los ajustes con el comando de menú del script en el gestor.

Las actualizaciones automáticas usan `@updateURL` y `@downloadURL` del script, que apuntan al archivo raw en `main`.

### Instalación manual

1. Descarga [`socials-share-tg.user.js`](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js).
2. Abre el panel del gestor de userscripts y crea un script nuevo.
3. Sustituye el contenido del editor por el archivo descargado, guarda y activa el script.

## Sitios compatibles

El script resuelve un adaptador por host. Un sitio solo se trata cuando su adaptador reconoce la página; los hosts que no coinciden no se tocan.

| Sitio | Hosts | Notas |
|-------|-------|-------|
| X (Twitter) | `x.com`, `twitter.com` | Las publicaciones son `article`; las citadas siguen unidas a la publicación exterior |
| Reddit | `reddit.com` y subdominios | Interfaz actual `shreddit-post` (shadow roots abiertos) y Reddit antiguo |
| VK | `vk.com`, `vk.ru` y subdominios | Publicaciones del muro y del feed en escritorio, y marcado móvil |
| LinkedIn | `linkedin.com` y subdominios | Actualizaciones del feed; el recorte de «ver más» se captura tal como se muestra |
| Facebook | `facebook.com` y subdominios | Publicaciones con `role="article"`; los nombres de clase cambian a menudo |
| Instagram | `instagram.com` y subdominios | Publicaciones del feed, enlaces permanentes y reels |
| YouTube | `youtube.com` y subdominios | Páginas de reproducción y tarjetas del feed |
| TikTok | `tiktok.com` y subdominios | Páginas de vídeo y tarjetas del feed; el fotograma de portada es la imagen |
| Threads | `threads.com`, `threads.net` | Publicaciones como `article`; las respuestas anidadas se excluyen |
| Bluesky | `bsky.app` | Elementos del feed y páginas de publicación |
| Mastodon | cualquier instancia federada | Se detecta por sus páginas `/@usuario` y su shell de cliente o el metadato `generator`; no hay lista fija de hosts |
| Pinterest | `pinterest.com` y subdominios | Tarjetas de pines |
| Habr | `habr.com` y subdominios | Extractos de listas y la página del artículo |
| Medium | `medium.com` y subdominios | Solo `medium.com` en 0.1.0; los dominios de publicaciones personalizadas aún no son compatibles |
| Generic (opcional) | cualquier sitio | Alternativa heurística; desactivada por defecto y puede colocar el botón en el lugar equivocado |

## Qué hace el menú

Al hacer clic en el botón de Telegram se abre un menú navegable con el teclado. Los elementos que no se aplican a la publicación actual se omiten, y cualquier acción puede desactivarse en los ajustes.

| N.º | Acción | Disponible cuando | Resultado |
|-----|--------|-------------------|-----------|
| 1 | Enviar enlace y texto | Siempre | Abre Telegram con la URL de la publicación y un texto de vista previa generado con la plantilla |
| 2 | Enviar solo el enlace | Siempre | Abre Telegram con la URL de la publicación |
| 3 | Enviar captura | Siempre | Captura la publicación como PNG y la escribe en el portapapeles |
| 4 | Enviar imagen | La publicación tiene al menos una imagen | Descarga la primera imagen, la convierte a PNG y la escribe en el portapapeles |
| 5 | Copiar enlace | Siempre | Copia la URL de la publicación |
| 6 | Copiar texto | La publicación tiene texto | Copia el texto de la publicación, recortado al límite configurado |

Debajo de las acciones están Ajustes y Acerca del script. Las cuatro acciones de envío (enlace y texto, solo enlace, captura e imagen) llevan un pequeño botón de ojo a la derecha de su fila que aparece al pasar el cursor o enfocar la fila: su información **Vista previa** y su diálogo muestran exactamente lo que se enviará —el mensaje con la tarjeta del enlace en Telegram o la imagen preparada— sin enviar ni copiar nada.

Cada fila de acción muestra además un número del 1 al 9; al pulsarlo con el menú abierto se ejecuta la acción al instante. Un atajo de teclado puede abrir ese mismo menú para la publicación más cercana al centro de la pantalla (desactivado por defecto, `Ctrl+S`, modificable en Ajustes → General): el resto de la página se oscurece y el menú aparece junto a la publicación (centrado si la página tiene una sola publicación).

### Qué significa «Enviar captura»

La publicación se rasteriza localmente en el navegador con [`modern-screenshot`](https://github.com/qq15725/modern-screenshot). Todas las imágenes que necesita la captura se descargan mediante la API de peticiones del gestor de userscripts para que el canvas no quede «contaminado». No se sube nada a ningún sitio.

La captura se copia al portapapeles; Telegram **no** se abre automáticamente. Después, un aviso ofrece el botón **Abrir Telegram** y tú pegas la imagen en el chat. Si el navegador no puede escribir imágenes en el portapapeles (gestor no compatible, página insegura o permiso denegado), se abre un diálogo de vista previa con los botones **Copiar** y **Descargar**.

## Ajustes

El gestor de userscripts guarda los ajustes bajo `sst_settings_v1`, con `localStorage` como alternativa. El panel se abre desde el comando de menú del script en el gestor o desde los elementos **Ajustes** / **Acerca del script** del menú de compartir. Se abre a la derecha y desplaza la página, de modo que sigue siendo usable mientras comparas los ajustes con ella; arrastra su borde izquierdo para cambiar su ancho (720 px por defecto, 380–1200 px) y usa el tema elegido en los ajustes de interfaz: «Auto» (predeterminado) sigue el sistema del dispositivo, mientras que «Claro» y «Oscuro» lo fijan. Las pestañas se agrupan bajo General, Publicación y Sistema, cada página abre con una breve descripción y la pestaña Publicación muestra una vista previa del mensaje que se enviará a Telegram y permite ocultar o reordenar cada elemento del menú de compartir (flechas o arrastrar). El panel edita un borrador; solo **Guardar** escribe los cambios y lo cierra, mientras **Cancelar**, el botón de cerrar o Escape descartan el borrador. La pestaña «Sitios» enlaza cada sitio con su página de inicio, para abrirla en una pestaña nueva sin salir del panel.

| Clave | Valor predeterminado | Notas |
|-------|----------------------|-------|
| `language` | `auto` | `auto` o uno de `en`, `ru`, `de`, `es`, `fr`, `pt-BR`, `zh-CN`, `ja`, `ko`, `pl` |
| `theme` | `auto` | `auto` sigue el sistema operativo; `light` y `dark` fijan el tema de la interfaz |
| `enabled` | `true` | Interruptor general de todo el script |
| `logging.enabled` | `false` | Registro de diagnóstico (códigos `SST-####`); desactivado por defecto |
| `toasts.enabled` | `true` | Mostrar avisos breves después de una acción |
| `toasts.position` | `bottom-right` | `bottom-right`, `bottom-left`, `top-right` o `top-left` |
| `toasts.duration` | `4000` | Milisegundos; `0` mantiene el aviso hasta cerrarlo (máximo 120000) |
| `button.style` | `brand` | `brand` (azul de Telegram), `mono` (color del texto del sitio) o `custom` (tu color) |
| `button.customColor` | `#229ED9` | Color hex usado por el estilo `custom` |
| `button.showTooltip` | `true` | Información emergente al pasar el ratón y al enfocar |
| `panel.width` | `720` | Ancho elegido del panel en píxeles CSS (380–1200); el ancho mostrado se limita al 65 % de la ventana |
| `hotkey.enabled` | `false` | Abrir el menú de compartir con un atajo |
| `hotkey.combo` | `ctrl+s` | La combinación registrada; debe incluir Ctrl, Alt o Meta |
| `share.target` | `web` | `web` abre Telegram Web; `desktop` abre la aplicación de escritorio de Telegram |
| `share.textTemplate` | `{text}` | Tokens: `{text}`, `{title}`, `{author}`, `{handle}`, `{site}`; máximo 500 caracteres |
| `share.textTrim` | `1000` | Límite de texto de la publicación en caracteres (0–2000) |
| `share.actions.linkText` | `true` | Mostrar «Enviar enlace y texto» en el menú |
| `share.actions.linkOnly` | `true` | Mostrar «Enviar solo el enlace» en el menú |
| `share.actions.screenshot` | `true` | Mostrar «Enviar captura» en el menú |
| `share.actions.image` | `true` | Mostrar «Enviar imagen» en el menú |
| `share.actions.copyLink` | `true` | Mostrar «Copiar enlace» en el menú |
| `share.actions.copyText` | `true` | Mostrar «Copiar texto» en el menú |
| `share.actions.settings` | `true` | Mostrar «Ajustes» en el menú |
| `share.actions.about` | `true` | Mostrar «Acerca del script» en el menú |
| `share.showHints` | `true` | Mostrar descripciones breves bajo los elementos del menú |
| `share.actionOrder` | los ocho ids con un separador | Orden de los elementos del menú, separadores incluidos; una entrada `separator` es una línea divisoria que se puede añadir, mover o quitar; los ids desconocidos se descartan y los que faltan se añaden al final |
| `share.itemOptions` | `{}` | Ajustes por elemento, con la id de la acción o del separador como clave: `{ title, hint, showHint }`. Si falta una clave se usan el título y la descripción integrados; los separadores solo admiten título y las claves desconocidas se descartan |
| `screenshot.scale` | `2` | Densidad de píxeles: `1` o `2`; el ancho de salida se limita a 2160 px |
| `screenshot.maxHeight` | `4000` | Altura máxima capturada en píxeles (500–8000); las publicaciones más altas se reducen para ajustarse |
| `screenshot.waitForImagesMs` | `3000` | Espera a las imágenes de la publicación antes de capturar, en milisegundos (0–10000) |
| `screenshot.sourceCaption` | `false` | Dibujar el nombre del sitio y la URL de la publicación bajo la captura |
| `screenshot.hideSiteChrome` | `true` | Ocultar navegación, barras laterales y otros elementos de la página durante la captura |
| `sites.twitter` … `sites.medium` | `true` | Un interruptor por adaptador de sitio |
| `sites.generic` | `false` | Activar la alternativa heurística dentro de los sitios admitidos |

La pestaña Copia de seguridad exporta ese mismo registro como JSON, importa un archivo guardado antes (los valores desconocidos vuelven a los predeterminados) y restablece todo tras una confirmación.

## Privacidad y permisos

- **Sin backend, sin telemetría, sin cuenta.** El script no tiene servidor y no recopila analíticas, identificadores ni historial de navegación.
- **Los ajustes se quedan en local.** Se guardan en el almacenamiento del gestor de userscripts (`GM_getValue` / `GM_setValue`), con `localStorage` como alternativa. El script no sincroniza nada.
- **El acceso a la red se limita a las imágenes.** Las únicas peticiones son descargas de imágenes de la publicación que se captura mediante `GM_xmlhttpRequest`, más la navegación a un enlace profundo de Telegram. Las imágenes descargadas se convierten en data URLs en memoria y nunca se suben.
- **`@connect *` es necesario porque las imágenes de las publicaciones vienen de CDN arbitrarios.** El proxy solo acepta URL de imagen absolutas `http:`/`https:` encontradas en la publicación pulsada. Nunca lee texto de la página, cookies, tokens, contraseñas ni el almacenamiento del sitio, y nunca ejecuta el contenido descargado.
- **Las escrituras en el portapapeles solo ocurren por una acción explícita del menú.** El script no lee el portapapeles.
- **`@match` enumera los sitios admitidos.** El script solo se ejecuta en los 14 sitios con adaptador y en Mastodon (federado: se detecta por sus páginas `/@usuario` y su shell de cliente o su etiqueta `meta[name="generator"]`). En cualquier otro dominio no se carga. Se excluyen `telegram.org`, `web.telegram.org` y la URL raw del propio script.
- **La interfaz inyectada solo muestra etiquetas y un botón.** No puede usarse para leer ni exfiltrar datos de la página.

La declaración completa de tratamiento de datos y el proceso para informar de vulnerabilidades están en [SECURITY.md](SECURITY.md).

## Aviso legal

Este es un proyecto independiente. **No está afiliado a Telegram** ni a ninguno de los sitios compatibles. No envía mensajes automáticamente: los enlaces se abren en Telegram y las imágenes se ponen en el portapapeles para que las pegues tú. Telegram y los nombres de los sitios son marcas de sus respectivos propietarios.

## Desarrollo

Los requisitos, las pruebas locales en gestores de userscripts, la matriz de QA por sitio y los pasos de publicación están en [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). La arquitectura y el contrato de adaptador están en [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md); las reglas de contribución en [CONTRIBUTING.md](CONTRIBUTING.md); el diseño del producto en [DESIGN.md](DESIGN.md).

```bash
npm ci
npm test
npm run ci
```

Requisito: Node.js 22 o posterior.

## Licencia

MIT — consulta [LICENSE](LICENSE). Los avisos de terceros están en [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES).
