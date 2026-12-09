# Share to Telegram

[English](README.md) · [Русский](README.ru.md) · **Deutsch** · [Español](README.es.md) · [Français](README.fr.md) · [Português (Brasil)](README.pt-BR.md) · [中文（简体）](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Polski](README.pl.md)

[![CI](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml/badge.svg)](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml)
[![Install](https://img.shields.io/badge/install-userscript-2ea44f)](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.13.2-blue)](CHANGELOG.md)

Ein Userscript, das eine Telegram-Schaltfläche an Beiträge in X (Twitter), Reddit, VK, LinkedIn, Facebook, Instagram, YouTube, TikTok, Threads, Bluesky, Mastodon, Pinterest, Habr und Medium anfügt. Ein Klick sendet einen Link mit Vorschautext, kopiert den Beitragstext oder legt einen PNG-Screenshot — oder das Bild des Beitrags — in die Zwischenablage, bereit zum Einfügen in einen beliebigen Telegram-Chat.

> **Status:** frühe Version (`0.1.0`). Die Selektoren sind gegen gespeichertes Markup geprüft; die Live-Prüfung auf einigen Websites ist vor der ersten öffentlichen Veröffentlichung noch in [TODO.md](TODO.md) erfasst.

## Screenshots

Screenshots sind für die erste öffentliche Veröffentlichung geplant. Die Checkliste zum Aufnehmen steht in [docs/screenshots/README.md](docs/screenshots/README.md).

## Installation

1. Installieren Sie einen Userscript-Manager: [Tampermonkey](https://www.tampermonkey.net/), [Violentmonkey](https://violentmonkey.github.io/) oder [ScriptCat](https://scriptcat.org/). Greasemonkey wird nach bestem Bemühen unterstützt.
2. Öffnen Sie die Installations-URL und bestätigen Sie die Installation im Manager:

```text
https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js
```

3. Öffnen Sie eine unterstützte Website. Neben den Aktionsschaltflächen jedes Beitrags erscheint eine Telegram-Schaltfläche; falls nicht, öffnen Sie die Einstellungen über den Menübefehl des Skripts im Manager.

Automatische Updates nutzen `@updateURL` und `@downloadURL` des Skripts, die beide auf die Raw-Datei im Branch `main` zeigen.

### Manuelle Installation

1. Laden Sie [`socials-share-tg.user.js`](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js) herunter.
2. Öffnen Sie das Dashboard des Userscript-Managers und erstellen Sie ein neues Skript.
3. Ersetzen Sie den Editorinhalt durch die heruntergeladene Datei, speichern Sie und aktivieren Sie das Skript.

## Unterstützte Websites

Das Skript löst pro Host genau einen Adapter auf. Eine Website wird nur behandelt, wenn ihr Adapter die Seite erkennt; nicht passende Hosts bleiben unberührt.

| Website | Hosts | Hinweise |
|---------|-------|----------|
| X (Twitter) | `x.com`, `twitter.com` | Beiträge sind `article`-Elemente; zitierte Beiträge bleiben am äußeren Beitrag |
| Reddit | `reddit.com` und Subdomains | Aktuelle `shreddit-post`-Oberfläche (offene Shadow Roots) und altes Reddit |
| VK | `vk.com`, `vk.ru` und Subdomains | Wand- und Feed-Beiträge am Desktop sowie mobile Auszeichnung |
| LinkedIn | `linkedin.com` und Subdomains | Feed-Updates; „Mehr anzeigen“-Kürzung wird wie dargestellt erfasst |
| Facebook | `facebook.com` und Subdomains | Beiträge mit `role="article"`; Klassennamen ändern sich häufig |
| Instagram | `instagram.com` und Subdomains | Feed-Beiträge, Permalinks und Reels |
| YouTube | `youtube.com` und Subdomains | Wiedergabeseiten und Feed-Karten |
| TikTok | `tiktok.com` und Subdomains | Videoseiten und Feed-Karten; das Standbild ist das Bild |
| Threads | `threads.com`, `threads.net` | Beiträge als `article`; verschachtelte Antworten werden ausgeschlossen |
| Bluesky | `bsky.app` | Feed-Einträge und Beitragsseiten |
| Mastodon | jede föderierte Instanz | Wird über die `/@username`-Seiten und die Client-Hülle oder das `generator`-Meta-Tag erkannt; keine feste Hostliste |
| Pinterest | `pinterest.com` und Subdomains | Pin-Karten |
| Habr | `habr.com` und Subdomains | Listenausschnitte und die Artikelseite |
| Medium | `medium.com` und Subdomains | In 0.1.0 nur `medium.com`; eigene Publikationsdomains werden noch nicht unterstützt |
| Generic (optional) | jede Website | Heuristischer Ersatz; standardmäßig aus und kann die Schaltfläche an der falschen Stelle platzieren |

## Was das Menü tut

Ein Klick auf die Telegram-Schaltfläche öffnet ein per Tastatur bedienbares Menü. Einträge, die auf den aktuellen Beitrag nicht zutreffen, werden weggelassen, und jede Aktion kann in den Einstellungen abgeschaltet werden.

| Nr. | Aktion | Verfügbar, wenn | Ergebnis |
|-----|--------|-----------------|----------|
| 1 | Link und Text senden | Immer | Öffnet Telegram mit der Beitrags-URL und einem Vorschautext aus der Teilen-Vorlage |
| 2 | Nur Link senden | Immer | Öffnet Telegram mit der Beitrags-URL |
| 3 | Screenshot senden | Immer | Erfasst den Beitrag als PNG und schreibt ihn in die Zwischenablage |
| 4 | Bild senden | Der Beitrag enthält mindestens ein Bild | Lädt das erste Bild, wandelt es in PNG um und schreibt es in die Zwischenablage |
| 5 | Link kopieren | Immer | Kopiert die Beitrags-URL |
| 6 | Text kopieren | Der Beitrag enthält Text | Kopiert den Beitragstext, gekürzt auf das eingestellte Limit |

Unter den Aktionen stehen Einstellungen und Über das Skript. Die vier Sendeaktionen (Link und Text, Nur Link, Screenshot und Bild) haben rechts in ihrer Zeile eine kleine Augenschaltfläche, die beim Überfahren oder Fokussieren der Zeile erscheint: Der Tooltip **Vorschau** und der Dialog zeigen genau, was gesendet wird — die Telegram-Nachricht mit Linkkarte oder das vorbereitete Bild —, ohne etwas zu senden oder zu kopieren.

Jede Aktionszeile zeigt außerdem eine Ziffer 1–9; ein Druck auf die Ziffer führt die Aktion bei geöffnetem Menü sofort aus. Ein Tastenkürzel kann dasselbe Menü für den Beitrag öffnen, der der Bildschirmmitte am nächsten liegt (standardmäßig aus, `Strg+S`, änderbar unter Einstellungen → Allgemein): Der Rest der Seite wird abgedunkelt, und das Menü erscheint neben dem Beitrag (mittig, wenn die Seite nur einen Beitrag enthält).

### Was „Screenshot senden“ bedeutet

Der Beitrag wird lokal im Browser mit [`modern-screenshot`](https://github.com/qq15725/modern-screenshot) gerastert. Alle für die Aufnahme benötigten Bilder werden über die Anfrage-API des Userscript-Managers geladen, damit das Canvas nicht „verschmutzt“ wird. Es wird nichts irgendwohin hochgeladen.

Der Screenshot wird in die Zwischenablage kopiert; Telegram wird **nicht** automatisch geöffnet. Eine Benachrichtigung bietet danach die Schaltfläche **Telegram öffnen**, und Sie fügen das Bild selbst in den Chat ein. Wenn der Browser keine Bilder in die Zwischenablage schreiben kann (nicht unterstützter Manager, unsichere Seite oder verweigerte Berechtigung), öffnet sich stattdessen ein Vorschaufenster mit den Schaltflächen **Kopieren** und **Herunterladen**.

## Einstellungen

Die Einstellungen werden vom Userscript-Manager unter `sst_settings_v1` gespeichert, mit `localStorage` als Ausweichlösung. Das Panel öffnen Sie über den Skript-Menübefehl im Manager oder über **Einstellungen** / **Über das Skript** im Teilen-Menü. Es öffnet sich rechts und schiebt die Seite beiseite, sodass die Seite nutzbar bleibt, während Sie Einstellungen mit ihr vergleichen; ziehen Sie die linke Kante, um es zu verbreitern (standardmäßig 720 px, 380–1200 px), und es folgt dem in den Einstellungen gewählten Interface-Thema: „Auto“ (Standard) folgt dem System des Geräts, „Hell“ und „Dunkel“ legen es fest. Die Tabs sind unter den Überschriften Allgemein, Veröffentlichen und System gruppiert, jede Seite beginnt mit einer kurzen Beschreibung, und der Tab Veröffentlichen zeigt eine Vorschau der Nachricht, die an Telegram geht, und lässt Sie jeden Eintrag des Teilen-Menüs ausblenden oder umordnen (Pfeiltasten oder Ziehen). Das Panel bearbeitet einen Entwurf; nur **Speichern** schreibt die Änderungen und schließt es, während **Abbrechen**, die Schließen-Schaltfläche oder Escape den Entwurf verwerfen. Der Tab „Websites“ verlinkt jede Seite mit ihrer Startseite, sodass sie sich in einem neuen Tab öffnen lässt, ohne das Panel zu verlassen.

| Schlüssel | Standard | Hinweise |
|-----------|----------|----------|
| `language` | `auto` | `auto` oder eines von `en`, `ru`, `de`, `es`, `fr`, `pt-BR`, `zh-CN`, `ja`, `ko`, `pl` |
| `theme` | `auto` | `auto` folgt dem Betriebssystem; `light` und `dark` legen das Interface-Thema fest |
| `enabled` | `true` | Hauptschalter für das gesamte Skript |
| `logging.enabled` | `false` | Diagnoseprotokoll (Codes `SST-####`); standardmäßig aus |
| `toasts.enabled` | `true` | Kurze Benachrichtigungen nach einer Aktion anzeigen |
| `toasts.position` | `bottom-right` | `bottom-right`, `bottom-left`, `top-right` oder `top-left` |
| `toasts.duration` | `4000` | Millisekunden; `0` lässt die Benachrichtigung bis zum Schließen stehen (maximal 120000) |
| `button.style` | `brand` | `brand` (Telegram-Blau), `mono` (Textfarbe der Seite) oder `custom` (eigene Farbe) |
| `button.customColor` | `#229ED9` | Hex-Farbe für den Stil `custom` |
| `button.showTooltip` | `true` | Tooltip bei Hover und Fokus |
| `panel.width` | `720` | Gewählte Breite des Panels in CSS-Pixeln (380–1200); die angezeigte Breite ist auf 65 % des Fensters begrenzt |
| `hotkey.enabled` | `false` | Teilen-Menü per Tastenkürzel öffnen |
| `hotkey.combo` | `ctrl+s` | Das aufgezeichnete Kürzel; muss Strg, Alt oder Meta enthalten |
| `share.target` | `web` | `web` öffnet Telegram Web; `desktop` öffnet die Telegram-Desktop-App |
| `share.textTemplate` | `{text}` | Token: `{text}`, `{title}`, `{author}`, `{handle}`, `{site}`; höchstens 500 Zeichen |
| `share.textTrim` | `1000` | Zeichenlimit für den Beitragstext (0–2000) |
| `share.actions.linkText` | `true` | „Link und Text senden“ im Menü anzeigen |
| `share.actions.linkOnly` | `true` | „Nur Link senden“ im Menü anzeigen |
| `share.actions.screenshot` | `true` | „Screenshot senden“ im Menü anzeigen |
| `share.actions.image` | `true` | „Bild senden“ im Menü anzeigen |
| `share.actions.copyLink` | `true` | „Link kopieren“ im Menü anzeigen |
| `share.actions.copyText` | `true` | „Text kopieren“ im Menü anzeigen |
| `share.actions.settings` | `true` | „Einstellungen“ im Menü anzeigen |
| `share.actions.about` | `true` | „Über das Skript“ im Menü anzeigen |
| `share.showHints` | `true` | Kurze Beschreibungen unter den Menüeinträgen anzeigen |
| `share.actionOrder` | alle acht ids mit einem Trenner | Reihenfolge der Menüeinträge samt Trennern; ein `separator`-Eintrag ist eine Trennlinie, die hinzugefügt, verschoben oder gelöscht werden kann; unbekannte ids werden verworfen, fehlende Punkte angehängt |
| `share.itemOptions` | `{}` | Überschreibungen je Eintrag, nach Aktions- oder Trenner-id: `{ title, hint, showHint }`. Fehlt ein Schlüssel, gelten der eingebaute Titel und die Beschreibung; Trenner erlauben nur einen Titel, unbekannte Schlüssel werden verworfen |
| `screenshot.scale` | `2` | Pixeldichte: `1` oder `2`; die Ausgabebreite ist auf 2160 px begrenzt |
| `screenshot.maxHeight` | `4000` | Maximale Aufnahmehöhe in Pixeln (500–8000); höhere Beiträge werden verkleinert, um zu passen |
| `screenshot.waitForImagesMs` | `3000` | Wartezeit auf Beitragsbilder vor der Aufnahme in Millisekunden (0–10000) |
| `screenshot.sourceCaption` | `false` | Websitename und Beitrags-URL unter dem Screenshot zeichnen |
| `screenshot.hideSiteChrome` | `true` | Navigation, Seitenleisten und andere Seitenelemente während der Aufnahme ausblenden |
| `sites.twitter` … `sites.medium` | `true` | Ein Schalter pro Website-Adapter |
| `sites.generic` | `false` | Den heuristischen Ersatz innerhalb der unterstützten Websites aktivieren |

Der Tab „Sicherung“ exportiert denselben Datensatz als JSON, importiert eine zuvor gespeicherte Datei (unbekannte Werte fallen auf die Standardwerte zurück) und setzt nach einer Bestätigung alles zurück.

## Datenschutz und Berechtigungen

- **Kein Backend, keine Telemetrie, kein Konto.** Das Skript hat keinen Server und sammelt keine Analysen, Kennungen oder Browserverläufe.
- **Einstellungen bleiben lokal.** Sie liegen im Speicher des Userscript-Managers (`GM_getValue` / `GM_setValue`) mit `localStorage` als Ausweichlösung. Das Skript synchronisiert nichts.
- **Netzwerkzugriff beschränkt sich auf Bilder.** Die einzigen Anfragen sind Bildabrufe für den aufgenommenen Beitrag über `GM_xmlhttpRequest` sowie die Navigation zu einem Telegram-Deep-Link. Abgerufene Bilder werden im Arbeitsspeicher in Data-URLs umgewandelt und niemals hochgeladen.
- **`@connect *` ist nötig, weil Beitragsbilder von beliebigen CDNs stammen.** Der Proxy akzeptiert nur absolute `http:`/`https:`-Bild-URLs, die im angeklickten Beitrag gefunden wurden. Er liest keine Seitentexte, Cookies, Tokens, Passwörter oder Website-Speicher und führt abgerufene Inhalte nicht aus.
- **Schreibzugriffe auf die Zwischenablage erfolgen nur durch eine ausdrückliche Menüaktion.** Das Skript liest die Zwischenablage nicht.
- **`@match` listet die unterstützten Websites.** Das Skript läuft nur auf den 14 Websites mit eigenem Adapter sowie auf Mastodon (föderiert: erkannt über die `/@username`-Seiten und die Client-Hülle oder das `meta[name="generator"]`-Tag). Auf anderen Hosts wird es gar nicht geladen. Ausgenommen sind `telegram.org`, `web.telegram.org` und die eigene Raw-URL des Skripts.
- **Eingeblendete Oberfläche zeigt nur Beschriftungen und eine Schaltfläche.** Sie kann nicht zum Lesen oder Ausleiten von Seitendaten verwendet werden.

Die vollständige Erklärung zur Datenverarbeitung und der Prozess zur Meldung von Sicherheitslücken stehen in [SECURITY.md](SECURITY.md).

## Haftungsausschluss

Dies ist ein unabhängiges Projekt. Es ist **nicht mit Telegram** oder einer der unterstützten Websites verbunden. Es sendet keine Nachrichten automatisch: Links werden in Telegram geöffnet, und Bilder werden für das Einfügen durch Sie in die Zwischenablage gelegt. Telegram und die Websitenamen sind Marken ihrer jeweiligen Inhaber.

## Entwicklung

Voraussetzungen, lokales Testen in Userscript-Managern, die QA-Matrix pro Website und Release-Schritte stehen in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). Architektur und Adaptervertrag stehen in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md); die Beitragsregeln in [CONTRIBUTING.md](CONTRIBUTING.md); das Produktdesign in [DESIGN.md](DESIGN.md).

```bash
npm ci
npm test
npm run ci
```

Voraussetzung: Node.js 22 oder neuer.

## Lizenz

MIT — siehe [LICENSE](LICENSE). Hinweise zu Drittanbieterkomponenten stehen in [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES).
