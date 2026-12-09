# Share to Telegram

[English](README.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md) · **Português (Brasil)** · [中文（简体）](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Polski](README.pl.md)

[![CI](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml/badge.svg)](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml)
[![Install](https://img.shields.io/badge/install-userscript-2ea44f)](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.13.2-blue)](CHANGELOG.md)

Um userscript que adiciona um botão de compartilhamento no Telegram às publicações de X (Twitter), Reddit, VK, LinkedIn, Facebook, Instagram, YouTube, TikTok, Threads, Bluesky, Mastodon, Pinterest, Habr e Medium. Um clique envia um link com texto de prévia, copia o texto da publicação ou coloca na área de transferência uma captura PNG — ou a própria imagem da publicação — pronta para colar em qualquer conversa do Telegram.

> **Status:** versão inicial (`0.1.0`). Os seletores são verificados com marcação salva; a verificação ao vivo em alguns sites ainda está registrada em [TODO.md](TODO.md) antes do primeiro lançamento público.

## Capturas de tela

As capturas estão planejadas para o primeiro lançamento público. A lista de captura está em [docs/screenshots/README.md](docs/screenshots/README.md).

## Instalação

1. Instale um gerenciador de userscripts: [Tampermonkey](https://www.tampermonkey.net/), [Violentmonkey](https://violentmonkey.github.io/) ou [ScriptCat](https://scriptcat.org/). O Greasemonkey é suportado na medida do possível.
2. Abra a URL de instalação e confirme a instalação no gerenciador:

```text
https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js
```

3. Abra qualquer site compatível. Um botão do Telegram aparece ao lado dos controles de ação de cada publicação; se não aparecer, abra as configurações pelo comando de menu do script no gerenciador.

As atualizações automáticas usam `@updateURL` e `@downloadURL` do script, ambos apontando para o arquivo bruto em `main`.

### Instalação manual

1. Baixe [`socials-share-tg.user.js`](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js).
2. Abra o painel do gerenciador de userscripts e crie um novo script.
3. Substitua o conteúdo do editor pelo arquivo baixado, salve e ative o script.

## Sites compatíveis

O script resolve um adaptador por host. Um site só é tratado quando seu adaptador reconhece a página; hosts sem correspondência não são tocados.

| Site | Hosts | Observações |
|------|-------|-------------|
| X (Twitter) | `x.com`, `twitter.com` | As publicações são `article`; as citações permanecem ligadas à publicação externa |
| Reddit | `reddit.com` e subdomínios | Interface atual `shreddit-post` (shadow roots abertos) e Reddit antigo |
| VK | `vk.com`, `vk.ru` e subdomínios | Publicações do mural e do feed no desktop, além da marcação móvel |
| LinkedIn | `linkedin.com` e subdomínios | Atualizações do feed; o corte de “ver mais” é capturado como exibido |
| Facebook | `facebook.com` e subdomínios | Publicações com `role="article"`; os nomes de classe mudam com frequência |
| Instagram | `instagram.com` e subdomínios | Publicações do feed, links permanentes e reels |
| YouTube | `youtube.com` e subdomínios | Páginas de reprodução e cartões do feed |
| TikTok | `tiktok.com` e subdomínios | Páginas de vídeo e cartões do feed; o quadro de capa é a imagem |
| Threads | `threads.com`, `threads.net` | Publicações como `article`; respostas aninhadas são excluídas |
| Bluesky | `bsky.app` | Itens do feed e páginas de publicação |
| Mastodon | qualquer instância federada | Detectado pelas páginas `/@usuário` e pelo shell do cliente ou pela meta tag `generator`; não há lista fixa de hosts |
| Pinterest | `pinterest.com` e subdomínios | Cartões de pins |
| Habr | `habr.com` e subdomínios | Trechos de listas e a página do artigo |
| Medium | `medium.com` e subdomínios | Apenas `medium.com` em 0.1.0; domínios de publicações personalizadas ainda não são compatíveis |
| Generic (opcional) | qualquer site | Alternativa heurística; desativada por padrão e pode posicionar o botão no lugar errado |

## O que o menu faz

Clicar no botão do Telegram abre um menu navegável pelo teclado. Itens que não se aplicam à publicação atual são omitidos, e qualquer ação pode ser desativada nas configurações.

| Nº | Ação | Disponível quando | Resultado |
|----|------|-------------------|-----------|
| 1 | Enviar link e texto | Sempre | Abre o Telegram com a URL da publicação e um texto de prévia gerado pelo modelo |
| 2 | Enviar apenas o link | Sempre | Abre o Telegram com a URL da publicação |
| 3 | Enviar captura | Sempre | Captura a publicação como PNG e a grava na área de transferência |
| 4 | Enviar imagem | A publicação tem pelo menos uma imagem | Baixa a primeira imagem, converte-a em PNG e a grava na área de transferência |
| 5 | Copiar link | Sempre | Copia a URL da publicação |
| 6 | Copiar texto | A publicação tem texto | Copia o texto da publicação, cortado no limite configurado |

Abaixo das ações ficam Configurações e Sobre o script. As quatro ações de envio (link e texto, somente link, captura e imagem) têm um pequeno botão de olho à direita da linha que aparece ao passar o mouse ou focar a linha: sua dica **Pré-visualizar** e a janela mostram exatamente o que será enviado — a mensagem com o cartão do link no Telegram ou a imagem preparada — sem enviar nem copiar nada.

Cada linha de ação também mostra um número de 1 a 9; pressioná-lo com o menu aberto executa a ação na hora. Um atalho de teclado pode abrir esse mesmo menu para a publicação mais próxima do centro da tela (desativado por padrão, `Ctrl+S`, alterável em Configurações → Geral): o resto da página escurece e o menu abre ao lado da publicação (centralizado se a página tiver uma única publicação).

### O que significa “Enviar captura”

A publicação é rasterizada localmente no navegador com [`modern-screenshot`](https://github.com/qq15725/modern-screenshot). Todas as imagens necessárias para a captura são buscadas pela API de requisições do gerenciador de userscripts para que o canvas não fique “contaminado”. Nada é enviado para lugar algum.

A captura é copiada para a área de transferência; o Telegram **não** é aberto automaticamente. Depois, um aviso oferece o botão **Abrir Telegram**, e você cola a imagem na conversa. Se o navegador não puder gravar imagens na área de transferência (gerenciador não compatível, página insegura ou permissão negada), abre-se um diálogo de prévia com os botões **Copiar** e **Baixar**.

## Configurações

O gerenciador de userscripts armazena as configurações em `sst_settings_v1`, com `localStorage` como alternativa. O painel abre pelo comando de menu do script no gerenciador ou pelos itens **Configurações** / **Sobre o script** no menu de compartilhamento. Ele abre à direita e empurra a página, que continua utilizável enquanto você compara as configurações com ela; arraste a borda esquerda para redimensionar (720 px por padrão, 380–1200 px) e ele segue o tema escolhido nas configurações de interface: “Auto” (padrão) segue o sistema do dispositivo, enquanto “Claro” e “Escuro” o fixam. As abas são agrupadas sob Geral, Publicação e Sistema, cada página começa com uma breve descrição e a aba Publicação mostra uma prévia da mensagem que será enviada ao Telegram e permite ocultar ou reordenar cada item do menu de compartilhamento (setas ou arrastar). O painel edita um rascunho; somente **Salvar** grava as alterações e fecha o painel, enquanto **Cancelar**, o botão de fechar ou Esc descartam o rascunho. A aba Sites tem um link para a página inicial de cada site, que abre em uma nova aba sem sair do painel.

| Chave | Padrão | Observações |
|-------|--------|-------------|
| `language` | `auto` | `auto` ou um de `en`, `ru`, `de`, `es`, `fr`, `pt-BR`, `zh-CN`, `ja`, `ko`, `pl` |
| `theme` | `auto` | `auto` segue o sistema operacional; `light` e `dark` fixam o tema da interface |
| `enabled` | `true` | Interruptor geral de todo o script |
| `logging.enabled` | `false` | Log de diagnóstico (códigos `SST-####`); desativado por padrão |
| `toasts.enabled` | `true` | Mostrar avisos curtos após uma ação |
| `toasts.position` | `bottom-right` | `bottom-right`, `bottom-left`, `top-right` ou `top-left` |
| `toasts.duration` | `4000` | Milissegundos; `0` mantém o aviso até ser fechado (máximo 120000) |
| `button.style` | `brand` | `brand` (azul do Telegram), `mono` (cor do texto do site) ou `custom` (sua cor) |
| `button.customColor` | `#229ED9` | Cor hexadecimal usada pelo estilo `custom` |
| `button.showTooltip` | `true` | Dica ao passar o mouse e ao focar |
| `panel.width` | `720` | Largura escolhida do painel em pixels CSS (380–1200); a largura exibida é limitada a 65 % da janela |
| `hotkey.enabled` | `false` | Abrir o menu de compartilhamento com um atalho |
| `hotkey.combo` | `ctrl+s` | A combinação gravada; deve incluir Ctrl, Alt ou Meta |
| `share.target` | `web` | `web` abre o Telegram Web; `desktop` abre o aplicativo de desktop do Telegram |
| `share.textTemplate` | `{text}` | Tokens: `{text}`, `{title}`, `{author}`, `{handle}`, `{site}`; no máximo 500 caracteres |
| `share.textTrim` | `1000` | Limite do texto da publicação em caracteres (0–2000) |
| `share.actions.linkText` | `true` | Mostrar “Enviar link e texto” no menu |
| `share.actions.linkOnly` | `true` | Mostrar “Enviar apenas o link” no menu |
| `share.actions.screenshot` | `true` | Mostrar “Enviar captura” no menu |
| `share.actions.image` | `true` | Mostrar “Enviar imagem” no menu |
| `share.actions.copyLink` | `true` | Mostrar “Copiar link” no menu |
| `share.actions.copyText` | `true` | Mostrar “Copiar texto” no menu |
| `share.actions.settings` | `true` | Mostrar “Configurações” no menu |
| `share.actions.about` | `true` | Mostrar “Sobre o script” no menu |
| `share.showHints` | `true` | Mostrar descrições curtas sob os itens do menu |
| `share.actionOrder` | os oito ids com um separador | Ordem dos itens do menu, separadores incluídos; uma entrada `separator` é uma linha divisória que pode ser adicionada, movida ou removida; ids desconhecidos são descartados e os ausentes acrescentados ao final |
| `share.itemOptions` | `{}` | Substituições por item, com a id da ação ou do separador como chave: `{ title, hint, showHint }`. Uma chave ausente significa o título e a descrição padrão; separadores aceitam apenas título e chaves desconhecidas são descartadas |
| `screenshot.scale` | `2` | Densidade de pixels: `1` ou `2`; a largura de saída é limitada a 2160 px |
| `screenshot.maxHeight` | `4000` | Altura máxima capturada em pixels (500–8000); publicações mais altas são reduzidas para caber |
| `screenshot.waitForImagesMs` | `3000` | Espera pelas imagens da publicação antes da captura, em milissegundos (0–10000) |
| `screenshot.sourceCaption` | `false` | Desenhar o nome do site e a URL da publicação abaixo da captura |
| `screenshot.hideSiteChrome` | `true` | Ocultar navegação, barras laterais e outros elementos da página durante a captura |
| `sites.twitter` … `sites.medium` | `true` | Um interruptor por adaptador de site |
| `sites.generic` | `false` | Ativar a alternativa heurística nos sites suportados |

A aba Backup exporta esse mesmo registro como JSON, importa um arquivo salvo antes (valores desconhecidos voltam aos padrões) e redefine tudo após uma confirmação.

## Privacidade e permissões

- **Sem backend, sem telemetria, sem conta.** O script não tem servidor e não coleta análises, identificadores ou histórico de navegação.
- **As configurações ficam locais.** São guardadas no armazenamento do gerenciador de userscripts (`GM_getValue` / `GM_setValue`), com `localStorage` como alternativa. O script não sincroniza nada.
- **O acesso à rede se limita a imagens.** As únicas requisições são downloads de imagens da publicação capturada via `GM_xmlhttpRequest`, além da navegação para um deep link do Telegram. As imagens baixadas são convertidas em data URLs na memória e nunca são enviadas.
- **`@connect *` é necessário porque as imagens das publicações vêm de CDNs arbitrárias.** O proxy aceita apenas URLs de imagem absolutas `http:`/`https:` encontradas na publicação clicada. Nunca lê texto da página, cookies, tokens, senhas ou o armazenamento do site, e nunca executa o conteúdo baixado.
- **Gravações na área de transferência só acontecem por uma ação explícita do menu.** O script não lê a área de transferência.
- **`@match` lista os sites suportados.** O script só roda nos 14 sites com adaptador e no Mastodon (federado: reconhecido pelas páginas `/@usuário` e pelo shell do cliente ou pela tag `meta[name="generator"]`). Em qualquer outro host ele nem é carregado. Ficam de fora `telegram.org`, `web.telegram.org` e a própria URL raw do script.
- **A interface injetada mostra apenas rótulos e um botão.** Ela não pode ser usada para ler ou exfiltrar dados da página.

A declaração completa de tratamento de dados e o processo de relato de vulnerabilidades estão em [SECURITY.md](SECURITY.md).

## Aviso legal

Este é um projeto independente. **Não é afiliado ao Telegram** nem a nenhum dos sites compatíveis. Ele não envia mensagens automaticamente: os links são abertos no Telegram e as imagens são colocadas na área de transferência para você colar. Telegram e os nomes dos sites são marcas de seus respectivos proprietários.

## Desenvolvimento

Pré-requisitos, testes locais em gerenciadores de userscripts, a matriz de QA por site e as etapas de lançamento estão em [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). A arquitetura e o contrato de adaptador estão em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md); as regras de contribuição em [CONTRIBUTING.md](CONTRIBUTING.md); o design do produto em [DESIGN.md](DESIGN.md).

```bash
npm ci
npm test
npm run ci
```

Requisito: Node.js 22 ou mais recente.

## Licença

MIT — consulte [LICENSE](LICENSE). Os avisos de terceiros estão em [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES).
