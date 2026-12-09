# Share to Telegram

[English](README.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · **Français** · [Português (Brasil)](README.pt-BR.md) · [中文（简体）](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Polski](README.pl.md)

[![CI](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml/badge.svg)](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml)
[![Install](https://img.shields.io/badge/install-userscript-2ea44f)](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.13.2-blue)](CHANGELOG.md)

Un userscript qui ajoute un bouton de partage Telegram aux publications de X (Twitter), Reddit, VK, LinkedIn, Facebook, Instagram, YouTube, TikTok, Threads, Bluesky, Mastodon, Pinterest, Habr et Medium. Un clic envoie un lien avec un texte d’aperçu, copie le texte de la publication ou place dans le presse-papiers une capture PNG — ou l’image de la publication — prête à être collée dans n’importe quelle discussion Telegram.

> **État :** version précoce (`0.1.0`). Les sélecteurs sont vérifiés sur du balisage enregistré ; la vérification en direct sur certains sites reste consignée dans [TODO.md](TODO.md) avant la première publication publique.

## Captures d’écran

Les captures sont prévues pour la première publication publique. La liste des captures à réaliser se trouve dans [docs/screenshots/README.md](docs/screenshots/README.md).

## Installation

1. Installez un gestionnaire de userscripts : [Tampermonkey](https://www.tampermonkey.net/), [Violentmonkey](https://violentmonkey.github.io/) ou [ScriptCat](https://scriptcat.org/). Greasemonkey est pris en charge au mieux.
2. Ouvrez l’URL d’installation et confirmez l’installation dans le gestionnaire :

```text
https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js
```

3. Ouvrez un site pris en charge. Un bouton Telegram apparaît à côté des contrôles d’action de chaque publication ; sinon, ouvrez les paramètres via la commande de menu du script dans le gestionnaire.

Les mises à jour automatiques utilisent `@updateURL` et `@downloadURL` du script, qui pointent vers le fichier brut sur `main`.

### Installation manuelle

1. Téléchargez [`socials-share-tg.user.js`](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js).
2. Ouvrez le tableau de bord du gestionnaire de userscripts et créez un nouveau script.
3. Remplacez le contenu de l’éditeur par le fichier téléchargé, enregistrez et activez le script.

## Sites pris en charge

Le script résout un adaptateur par hôte. Un site n’est traité que lorsque son adaptateur reconnaît la page ; les hôtes non reconnus ne sont pas touchés.

| Site | Hôtes | Remarques |
|------|-------|-----------|
| X (Twitter) | `x.com`, `twitter.com` | Les publications sont des `article` ; les publications citées restent rattachées à la publication externe |
| Reddit | `reddit.com` et sous-domaines | Interface actuelle `shreddit-post` (shadow roots ouverts) et ancien Reddit |
| VK | `vk.com`, `vk.ru` et sous-domaines | Publications du mur et du fil sur ordinateur, ainsi que le balisage mobile |
| LinkedIn | `linkedin.com` et sous-domaines | Mises à jour du fil ; la troncature « voir plus » est capturée telle qu’affichée |
| Facebook | `facebook.com` et sous-domaines | Publications `role="article"` ; les noms de classe changent souvent |
| Instagram | `instagram.com` et sous-domaines | Publications du fil, permaliens et reels |
| YouTube | `youtube.com` et sous-domaines | Pages de lecture et cartes du fil |
| TikTok | `tiktok.com` et sous-domaines | Pages vidéo et cartes du fil ; l’image de couverture sert d’image |
| Threads | `threads.com`, `threads.net` | Publications en `article` ; les réponses imbriquées sont exclues |
| Bluesky | `bsky.app` | Éléments du fil et pages de publication |
| Mastodon | toute instance fédérée | Détecté via ses pages `/@utilisateur` et la coque du client ou la balise meta `generator` ; pas de liste d’hôtes fixe |
| Pinterest | `pinterest.com` et sous-domaines | Cartes d’épingles |
| Habr | `habr.com` et sous-domaines | Extraits de listes et page de l’article |
| Medium | `medium.com` et sous-domaines | Uniquement `medium.com` en 0.1.0 ; les domaines de publications personnalisées ne sont pas encore pris en charge |
| Generic (optionnel) | tout site | Solution heuristique de secours ; désactivée par défaut et peut placer le bouton au mauvais endroit |

## Ce que fait le menu

Un clic sur le bouton Telegram ouvre un menu utilisable au clavier. Les éléments qui ne s’appliquent pas à la publication en cours sont omis, et chaque action peut être désactivée dans les paramètres.

| N° | Action | Disponible quand | Résultat |
|----|--------|------------------|----------|
| 1 | Envoyer le lien et le texte | Toujours | Ouvre Telegram avec l’URL de la publication et un texte d’aperçu construit à partir du modèle |
| 2 | Envoyer le lien seul | Toujours | Ouvre Telegram avec l’URL de la publication |
| 3 | Envoyer une capture | Toujours | Capture la publication en PNG et l’écrit dans le presse-papiers |
| 4 | Envoyer une image | La publication contient au moins une image | Télécharge la première image, la convertit en PNG et l’écrit dans le presse-papiers |
| 5 | Copier le lien | Toujours | Copie l’URL de la publication |
| 6 | Copier le texte | La publication contient du texte | Copie le texte de la publication, tronqué à la limite configurée |

Paramètres et À propos du script se trouvent sous les actions. Les quatre actions d’envoi (lien et texte, lien seul, capture et image) portent un petit bouton en forme d’œil à droite de leur ligne, qui apparaît au survol ou au focus de la ligne : son infobulle **Aperçu** et sa fenêtre montrent exactement ce qui sera envoyé — le message avec la carte du lien dans Telegram ou l’image préparée — sans rien envoyer ni copier.

Chaque ligne d’action affiche aussi un chiffre de 1 à 9 ; appuyer dessus lorsque le menu est ouvert exécute l’action immédiatement. Un raccourci clavier peut ouvrir ce même menu pour la publication la plus proche du centre de l’écran (désactivé par défaut, `Ctrl+S`, modifiable dans Réglages → Général) : le reste de la page s’assombrit et le menu s’ouvre à côté de la publication (au centre si la page ne contient qu’une seule publication).

### Ce que signifie « Envoyer une capture »

La publication est rastérisée localement dans le navigateur avec [`modern-screenshot`](https://github.com/qq15725/modern-screenshot). Toutes les images nécessaires à la capture sont récupérées via l’API de requêtes du gestionnaire de userscripts afin que le canvas ne soit pas « contaminé ». Rien n’est envoyé nulle part.

La capture est copiée dans le presse-papiers ; Telegram n’est **pas** ouvert automatiquement. Une notification propose ensuite le bouton **Ouvrir Telegram**, et vous collez l’image dans la discussion vous-même. Si le navigateur ne peut pas écrire d’images dans le presse-papiers (gestionnaire non pris en charge, page non sécurisée ou permission refusée), une fenêtre d’aperçu s’ouvre avec les boutons **Copier** et **Télécharger**.

## Paramètres

Les paramètres sont stockés par le gestionnaire de userscripts sous `sst_settings_v1`, avec `localStorage` en secours. Le panneau s’ouvre depuis la commande de menu du script dans le gestionnaire, ou depuis les éléments **Paramètres** / **À propos du script** du menu de partage. Il s’ouvre à droite et décale la page, qui reste utilisable pendant que vous comparez les réglages ; faites glisser son bord gauche pour le redimensionner (720 px par défaut, 380–1200 px), et il suit le thème choisi dans les réglages d’interface : « Auto » (par défaut) suit le système de l’appareil, tandis que « Clair » et « Sombre » le fixent. Les onglets sont groupés sous Général, Publication et Système, chaque page s’ouvre sur une brève description, et l’onglet Publication montre un aperçu du message qui sera envoyé à Telegram et permet de masquer ou de réordonner chaque élément du menu de partage (flèches ou glisser-déposer). Le panneau modifie un brouillon ; seul **Enregistrer** écrit les changements et le ferme, tandis qu’**Annuler**, le bouton de fermeture ou Échap abandonnent le brouillon. L’onglet Sites relie chaque site à sa page d’accueil, qui s’ouvre dans un nouvel onglet sans quitter le panneau.

| Clé | Valeur par défaut | Remarques |
|-----|-------------------|-----------|
| `language` | `auto` | `auto` ou l’un de `en`, `ru`, `de`, `es`, `fr`, `pt-BR`, `zh-CN`, `ja`, `ko`, `pl` |
| `theme` | `auto` | `auto` suit le système d’exploitation ; `light` et `dark` fixent le thème de l’interface |
| `enabled` | `true` | Interrupteur principal de tout le script |
| `logging.enabled` | `false` | Journal de diagnostic (codes `SST-####`) ; désactivé par défaut |
| `toasts.enabled` | `true` | Afficher de courtes notifications après une action |
| `toasts.position` | `bottom-right` | `bottom-right`, `bottom-left`, `top-right` ou `top-left` |
| `toasts.duration` | `4000` | Millisecondes ; `0` garde la notification jusqu’à sa fermeture (maximum 120000) |
| `button.style` | `brand` | `brand` (bleu Telegram), `mono` (couleur du texte du site) ou `custom` (votre couleur) |
| `button.customColor` | `#229ED9` | Couleur hexadécimale du style `custom` |
| `button.showTooltip` | `true` | Infobulle au survol et au focus |
| `panel.width` | `720` | Largeur choisie du panneau en pixels CSS (380–1200) ; la largeur affichée est plafonnée à 65 % de la fenêtre |
| `hotkey.enabled` | `false` | Ouvrir le menu de partage avec un raccourci |
| `hotkey.combo` | `ctrl+s` | La combinaison enregistrée ; doit inclure Ctrl, Alt ou Méta |
| `share.target` | `web` | `web` ouvre Telegram Web ; `desktop` ouvre l’application de bureau Telegram |
| `share.textTemplate` | `{text}` | Jetons : `{text}`, `{title}`, `{author}`, `{handle}`, `{site}` ; 500 caractères maximum |
| `share.textTrim` | `1000` | Limite du texte de la publication en caractères (0–2000) |
| `share.actions.linkText` | `true` | Afficher « Envoyer le lien et le texte » dans le menu |
| `share.actions.linkOnly` | `true` | Afficher « Envoyer le lien seul » dans le menu |
| `share.actions.screenshot` | `true` | Afficher « Envoyer une capture » dans le menu |
| `share.actions.image` | `true` | Afficher « Envoyer une image » dans le menu |
| `share.actions.copyLink` | `true` | Afficher « Copier le lien » dans le menu |
| `share.actions.copyText` | `true` | Afficher « Copier le texte » dans le menu |
| `share.actions.settings` | `true` | Afficher « Paramètres » dans le menu |
| `share.actions.about` | `true` | Afficher « À propos du script » dans le menu |
| `share.showHints` | `true` | Afficher de courtes descriptions sous les éléments du menu |
| `share.actionOrder` | les huit ids avec un séparateur | Ordre des éléments du menu, séparateurs compris ; une entrée `separator` est une ligne de séparation à ajouter, déplacer ou supprimer ; les ids inconnus sont ignorés, les manquants ajoutés à la fin |
| `share.itemOptions` | `{}` | Surcharges par entrée, indexées par l'id de l'action ou du séparateur : `{ title, hint, showHint }`. Une clé absente signifie le titre et la description d'origine ; les séparateurs n'acceptent qu'un titre et les clés inconnues sont ignorées |
| `screenshot.scale` | `2` | Densité de pixels : `1` ou `2` ; la largeur de sortie est plafonnée à 2160 px |
| `screenshot.maxHeight` | `4000` | Hauteur capturée maximale en pixels (500–8000) ; les publications plus hautes sont réduites pour tenir |
| `screenshot.waitForImagesMs` | `3000` | Attente des images de la publication avant la capture, en millisecondes (0–10000) |
| `screenshot.sourceCaption` | `false` | Dessiner le nom du site et l’URL de la publication sous la capture |
| `screenshot.hideSiteChrome` | `true` | Masquer la navigation, les barres latérales et les autres éléments de la page pendant la capture |
| `sites.twitter` … `sites.medium` | `true` | Un interrupteur par adaptateur de site |
| `sites.generic` | `false` | Activer la solution heuristique sur les sites pris en charge |

L’onglet Sauvegarde exporte cet enregistrement en JSON, importe un fichier enregistré auparavant (les valeurs inconnues reviennent aux valeurs par défaut) et réinitialise tout après confirmation.

## Confidentialité et autorisations

- **Aucun serveur, aucune télémétrie, aucun compte.** Le script n’a pas de backend et ne collecte ni statistiques, ni identifiants, ni historique de navigation.
- **Les paramètres restent en local.** Ils sont conservés dans le stockage du gestionnaire de userscripts (`GM_getValue` / `GM_setValue`), avec `localStorage` en secours. Le script ne synchronise rien.
- **L’accès réseau se limite aux images.** Les seules requêtes sont la récupération d’images de la publication capturée via `GM_xmlhttpRequest`, plus la navigation vers un lien profond Telegram. Les images récupérées sont converties en data URLs en mémoire et ne sont jamais envoyées.
- **`@connect *` est nécessaire car les images des publications proviennent de CDN arbitraires.** Le proxy n’accepte que des URL d’image absolues `http:`/`https:` découvertes dans la publication cliquée. Il ne lit jamais le texte de la page, les cookies, les jetons, les mots de passe ni le stockage du site, et n’exécute jamais le contenu récupéré.
- **Les écritures dans le presse-papiers n’ont lieu que sur une action explicite du menu.** Le script ne lit pas le presse-papiers.
- **`@match` énumère les sites pris en charge.** Le script ne s'exécute que sur les 14 sites dotés d'un adaptateur, plus Mastodon (fédéré : détecté par ses pages `/@utilisateur` et la coque du client ou sa balise `meta[name="generator"]`). Sur tout autre hôte, il n'est pas chargé. Sont exclus `telegram.org`, `web.telegram.org` et l'URL raw du script lui-même.
- **L’interface injectée n’affiche que des libellés et un bouton.** Elle ne peut pas servir à lire ou à exfiltrer les données de la page.

La déclaration complète sur le traitement des données et la procédure de signalement des vulnérabilités se trouvent dans [SECURITY.md](SECURITY.md).

## Avertissement

Ce projet est indépendant. Il **n’est pas affilié à Telegram** ni à aucun des sites pris en charge. Il n’envoie pas de messages automatiquement : les liens s’ouvrent dans Telegram et les images sont placées dans le presse-papiers pour que vous les colliez. Telegram et les noms des sites sont des marques de leurs propriétaires respectifs.

## Développement

Les prérequis, les tests locaux dans les gestionnaires de userscripts, la matrice de QA par site et les étapes de publication se trouvent dans [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). L’architecture et le contrat d’adaptateur sont dans [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) ; les règles de contribution dans [CONTRIBUTING.md](CONTRIBUTING.md) ; la conception produit dans [DESIGN.md](DESIGN.md).

```bash
npm ci
npm test
npm run ci
```

Prérequis : Node.js 22 ou plus récent.

## Licence

MIT — voir [LICENSE](LICENSE). Les mentions des composants tiers se trouvent dans [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES).
