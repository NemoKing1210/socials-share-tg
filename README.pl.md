# Share to Telegram

[English](README.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md) · [Português (Brasil)](README.pt-BR.md) · [中文（简体）](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **Polski**

[![CI](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml/badge.svg)](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml)
[![Install](https://img.shields.io/badge/install-userscript-2ea44f)](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.13.2-blue)](CHANGELOG.md)

Userscript dodający przycisk udostępniania w Telegramie do wpisów w X (Twitter), Reddit, VK, LinkedIn, Facebook, Instagram, YouTube, TikTok, Threads, Bluesky, Mastodon, Pinterest, Habr i Medium. Jedno kliknięcie wysyła link z tekstem podglądu, kopiuje tekst wpisu albo umieszcza w schowku zrzut PNG — lub obraz z wpisu — gotowy do wklejenia w dowolnym czacie Telegrama.

> **Status:** wczesna wersja (`0.1.0`). Selektory są sprawdzone na zapisanym znaczniku; weryfikacja na żywo w niektórych witrynach jest jeszcze odnotowana w [TODO.md](TODO.md) przed pierwszym publicznym wydaniem.

## Zrzuty ekranu

Zrzuty ekranu są planowane na pierwsze publiczne wydanie. Lista kontrolna ich wykonania znajduje się w [docs/screenshots/README.md](docs/screenshots/README.md).

## Instalacja

1. Zainstaluj menedżer userscriptów: [Tampermonkey](https://www.tampermonkey.net/), [Violentmonkey](https://violentmonkey.github.io/) lub [ScriptCat](https://scriptcat.org/). Greasemonkey jest obsługiwany w miarę możliwości.
2. Otwórz adres instalacji i potwierdź instalację w menedżerze:

```text
https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js
```

3. Otwórz dowolną obsługiwaną witrynę. Obok elementów akcji każdego wpisu pojawi się przycisk Telegrama; jeśli go nie ma, otwórz ustawienia za pomocą polecenia menu skryptu w menedżerze.

Automatyczne aktualizacje korzystają z `@updateURL` i `@downloadURL` skryptu, wskazujących na plik źródłowy w gałęzi `main`.

### Instalacja ręczna

1. Pobierz [`socials-share-tg.user.js`](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js).
2. Otwórz panel menedżera userscriptów i utwórz nowy skrypt.
3. Zastąp zawartość edytora pobranym plikiem, zapisz i włącz skrypt.

## Obsługiwane witryny

Skrypt wybiera jeden adapter na host. Witryna jest obsługiwana tylko wtedy, gdy jej adapter rozpozna stronę; niepasujące hosty pozostają nietknięte.

| Witryna | Hosty | Uwagi |
|---------|-------|-------|
| X (Twitter) | `x.com`, `twitter.com` | Wpisy to `article`; cytowane wpisy pozostają częścią zewnętrznego wpisu |
| Reddit | `reddit.com` i subdomeny | Obecny interfejs `shreddit-post` (otwarte shadow roots) i stary Reddit |
| VK | `vk.com`, `vk.ru` i subdomeny | Wpisy ściany i kanału na komputerze oraz znacznik mobilny |
| LinkedIn | `linkedin.com` i subdomeny | Aktualizacje kanału; obcięcie „zobacz więcej” jest przechwytywane tak, jak jest wyświetlane |
| Facebook | `facebook.com` i subdomeny | Wpisy `role="article"`; nazwy klas często się zmieniają |
| Instagram | `instagram.com` i subdomeny | Wpisy kanału, stałe linki i reels |
| YouTube | `youtube.com` i subdomeny | Strony odtwarzania i karty kanału |
| TikTok | `tiktok.com` i subdomeny | Strony wideo i karty kanału; obrazem jest klatka okładki |
| Threads | `threads.com`, `threads.net` | Wpisy jako `article`; zagnieżdżone odpowiedzi są wykluczane |
| Bluesky | `bsky.app` | Elementy kanału i strony wpisów |
| Mastodon | dowolna instancja federacyjna | Wykrywana po stronach `/@użytkownik` oraz powłoce klienta lub meta tagu `generator`; brak stałej listy hostów |
| Pinterest | `pinterest.com` i subdomeny | Karty pinów |
| Habr | `habr.com` i subdomeny | Skróty z list i strona artykułu |
| Medium | `medium.com` i subdomeny | W 0.1.0 tylko `medium.com`; własne domeny publikacji nie są jeszcze obsługiwane |
| Generic (opcjonalnie) | dowolna witryna | Heurystyczne rozwiązanie zapasowe; domyślnie wyłączone i może umieścić przycisk w złym miejscu |

## Co robi menu

Kliknięcie przycisku Telegrama otwiera menu obsługiwane klawiaturą. Pozycje, które nie dotyczą bieżącego wpisu, są pomijane, a każdą akcję można wyłączyć w ustawieniach.

| Nr | Akcja | Dostępna, gdy | Wynik |
|----|-------|---------------|-------|
| 1 | Wyślij link i tekst | Zawsze | Otwiera Telegram z adresem wpisu i tekstem podglądu z szablonu |
| 2 | Wyślij tylko link | Zawsze | Otwiera Telegram z adresem wpisu |
| 3 | Wyślij zrzut ekranu | Zawsze | Przechwytuje wpis jako PNG i zapisuje go w schowku |
| 4 | Wyślij obraz | Wpis ma co najmniej jeden obraz | Pobiera pierwszy obraz, konwertuje go na PNG i zapisuje w schowku |
| 5 | Kopiuj link | Zawsze | Kopiuje adres wpisu |
| 6 | Kopiuj tekst | Wpis zawiera tekst | Kopiuje tekst wpisu przycięty do skonfigurowanego limitu |

Pod akcjami znajdują się Ustawienia i O skrypcie. Cztery akcje wysyłania (link i tekst, tylko link, zrzut ekranu i obraz) mają po prawej stronie wiersza mały przycisk oka, który pojawia się po najechaniu lub ustawieniu fokusu na wierszu: podpowiedź **„Podgląd”** i okno pokazują dokładnie to, co zostanie wysłane — wiadomość z kartą linku w Telegramie albo przygotowany obraz — bez wysyłania i kopiowania czegokolwiek.

Każdy wiersz akcji pokazuje też cyfrę 1–9; naciśnięcie jej przy otwartym menu od razu uruchamia akcję. Skrót klawiszowy może otworzyć to samo menu dla wpisu najbliższego środkowi ekranu (domyślnie wyłączony, `Ctrl+S`, zmieniany w Ustawienia → Ogólne): reszta strony zostaje przyciemniona, a menu pojawia się obok wpisu (na środku, jeśli na stronie jest tylko jeden wpis).

### Co oznacza „Wyślij zrzut ekranu”

Wpis jest rasteryzowany lokalnie w przeglądarce za pomocą [`modern-screenshot`](https://github.com/qq15725/modern-screenshot). Wszystkie obrazy potrzebne do zrzutu są pobierane przez API żądań menedżera userscriptów, aby canvas nie został „skażony”. Nic nie jest nigdzie wysyłane.

Zrzut jest kopiowany do schowka; Telegram **nie** otwiera się automatycznie. Następnie powiadomienie oferuje przycisk **Otwórz Telegram**, a obraz wklejasz do czatu samodzielnie. Jeśli przeglądarka nie może zapisać obrazu w schowku (nieobsługiwany menedżer, niezabezpieczona strona lub odmowa uprawnienia), zamiast tego otwiera się okno podglądu z przyciskami **Kopiuj** i **Pobierz**.

## Ustawienia

Ustawienia są przechowywane przez menedżer userscriptów pod `sst_settings_v1`, z `localStorage` jako rozwiązaniem zapasowym. Panel otwiera się z polecenia menu skryptu w menedżerze albo przez pozycje **Ustawienia** / **O skrypcie** w menu udostępniania. Otwiera się po prawej i odsuwa stronę, więc można z niej korzystać, porównując ustawienia; przeciągnij jego lewą krawędź, aby zmienić szerokość (domyślnie 720 px, 380–1200 px), a używa motywu wybranego w ustawieniach interfejsu: „Auto” (domyślnie) podąża za systemem urządzenia, a „Jasny” i „Ciemny” go ustalają. Karty są pogrupowane pod nagłówkami Ogólne, Publikowanie i System, każda strona zaczyna się od krótkiego opisu, a karta Publikowanie pokazuje podgląd wiadomości wysyłanej do Telegrama i pozwala ukryć lub zmienić kolejność każdej pozycji menu udostępniania (strzałki lub przeciąganie). Panel edytuje wersję roboczą; tylko **Zapisz** zapisuje zmiany i zamyka panel, a **Anuluj**, przycisk zamknięcia lub Esc odrzucają wersję roboczą. Karta Witryny zawiera link do strony głównej każdego serwisu, którą można otworzyć w nowej karcie bez zamykania panelu.

| Klucz | Domyślnie | Uwagi |
|-------|-----------|-------|
| `language` | `auto` | `auto` lub jeden z `en`, `ru`, `de`, `es`, `fr`, `pt-BR`, `zh-CN`, `ja`, `ko`, `pl` |
| `theme` | `auto` | `auto` podąża za systemem operacyjnym; `light` i `dark` ustalają motyw interfejsu |
| `enabled` | `true` | Główny wyłącznik całego skryptu |
| `logging.enabled` | `false` | Dziennik diagnostyczny (kody `SST-####`); domyślnie wyłączony |
| `toasts.enabled` | `true` | Pokazuj krótkie powiadomienia po akcji |
| `toasts.position` | `bottom-right` | `bottom-right`, `bottom-left`, `top-right` lub `top-left` |
| `toasts.duration` | `4000` | Milisekundy; `0` pozostawia powiadomienie do zamknięcia (maksymalnie 120000) |
| `button.style` | `brand` | `brand` (niebieski Telegrama), `mono` (kolor tekstu strony) lub `custom` (własny kolor) |
| `button.customColor` | `#229ED9` | Kolor hex używany przez styl `custom` |
| `button.showTooltip` | `true` | Podpowiedź po najechaniu i przy fokusie |
| `panel.width` | `720` | Wybrana szerokość panelu w pikselach CSS (380–1200); wyświetlana szerokość jest ograniczona do 65 % okna |
| `hotkey.enabled` | `false` | Otwieraj menu udostępniania skrótem |
| `hotkey.combo` | `ctrl+s` | Zapisana kombinacja; musi zawierać Ctrl, Alt lub Meta |
| `share.target` | `web` | `web` otwiera Telegram Web; `desktop` otwiera aplikację Telegram na komputer |
| `share.textTemplate` | `{text}` | Tokeny: `{text}`, `{title}`, `{author}`, `{handle}`, `{site}`; maksymalnie 500 znaków |
| `share.textTrim` | `1000` | Limit tekstu wpisu w znakach (0–2000) |
| `share.actions.linkText` | `true` | Pokazuj „Wyślij link i tekst” w menu |
| `share.actions.linkOnly` | `true` | Pokazuj „Wyślij tylko link” w menu |
| `share.actions.screenshot` | `true` | Pokazuj „Wyślij zrzut ekranu” w menu |
| `share.actions.image` | `true` | Pokazuj „Wyślij obraz” w menu |
| `share.actions.copyLink` | `true` | Pokazuj „Kopiuj link” w menu |
| `share.actions.copyText` | `true` | Pokazuj „Kopiuj tekst” w menu |
| `share.actions.settings` | `true` | Pokazuj „Ustawienia” w menu |
| `share.actions.about` | `true` | Pokazuj „O skrypcie” w menu |
| `share.showHints` | `true` | Pokazuj krótkie opisy pod pozycjami menu |
| `share.actionOrder` | wszystkie osiem id i jeden separator | Kolejność pozycji menu wraz z separatorami; wpis `separator` to linia, którą można dodać, przenieść lub usunąć; nieznane id są odrzucane, a brakujące pozycje dopisywane na końcu |
| `share.itemOptions` | `{}` | Nadpisania pojedynczych pozycji według id akcji lub separatora: `{ title, hint, showHint }`. Brak klucza oznacza wbudowany tytuł i opis; separatory przyjmują tylko tytuł, a nieznane klucze są odrzucane |
| `screenshot.scale` | `2` | Gęstość pikseli: `1` lub `2`; szerokość wyniku jest ograniczona do 2160 px |
| `screenshot.maxHeight` | `4000` | Maksymalna wysokość zrzutu w pikselach (500–8000); wyższe wpisy są zmniejszane |
| `screenshot.waitForImagesMs` | `3000` | Czas oczekiwania na obrazy wpisu przed zrzutem w milisekundach (0–10000) |
| `screenshot.sourceCaption` | `false` | Rysuj nazwę witryny i adres wpisu pod zrzutem |
| `screenshot.hideSiteChrome` | `true` | Ukrywaj nawigację, paski boczne i inne elementy strony podczas zrzutu |
| `sites.twitter` … `sites.medium` | `true` | Jeden przełącznik na adapter witryny |
| `sites.generic` | `false` | Włącz heurystyczne rozwiązanie zapasowe w witrynach obsługiwanych przez skrypt |

Karta „Kopia zapasowa” eksportuje ten sam rekord jako JSON, importuje wcześniej zapisany plik (nieznane wartości wracają do domyślnych) i po potwierdzeniu resetuje wszystko.

## Prywatność i uprawnienia

- **Brak backendu, telemetrii i konta.** Skrypt nie ma serwera i nie zbiera analityki, identyfikatorów ani historii przeglądania.
- **Ustawienia pozostają lokalne.** Są przechowywane w pamięci menedżera userscriptów (`GM_getValue` / `GM_setValue`), z `localStorage` jako rozwiązaniem zapasowym. Skrypt niczego nie synchronizuje.
- **Dostęp sieciowy ogranicza się do obrazów.** Jedyne żądania to pobieranie obrazów przechwytywanego wpisu przez `GM_xmlhttpRequest` oraz przejście do deep linku Telegrama. Pobrane obrazy są konwertowane na data URL w pamięci i nigdy nie są wysyłane.
- **`@connect *` jest wymagane, ponieważ obrazy wpisów pochodzą z dowolnych CDN.** Proxy akceptuje tylko bezwzględne adresy obrazów `http:`/`https:` znalezione w klikniętym wpisie. Nigdy nie czyta tekstu strony, plików cookie, tokenów, haseł ani pamięci witryny i nigdy nie wykonuje pobranej treści.
- **Zapis do schowka następuje wyłącznie w wyniku jawnej akcji w menu.** Skrypt nie czyta schowka.
- **`@match` wylicza obsługiwane witryny.** Skrypt działa tylko na 14 witrynach z adapterem oraz na Mastodon (federacyjny: dopasowany po stronach `/@użytkownik` i rozpoznawany po powłoce klienta lub tagu `meta[name="generator"]`). Na innych hostach w ogóle się nie ładuje. Wykluczone są `telegram.org`, `web.telegram.org` oraz własny adres raw skryptu.
- **Wstrzyknięty interfejs pokazuje tylko etykiety i przycisk.** Nie można go użyć do odczytu ani wycieku danych strony.

Pełne oświadczenie o przetwarzaniu danych i procedura zgłaszania luk bezpieczeństwa znajdują się w [SECURITY.md](SECURITY.md).

## Zastrzeżenie

To niezależny projekt. **Nie jest powiązany z Telegramem** ani z żadną z obsługiwanych witryn. Nie wysyła wiadomości automatycznie: linki są otwierane w Telegramie, a obrazy trafiają do schowka, abyś wkleił je samodzielnie. Telegram i nazwy witryn są znakami towarowymi ich właścicieli.

## Rozwój

Wymagania wstępne, testowanie lokalne w menedżerach userscriptów, macierz QA dla witryn i kroki wydania znajdują się w [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). Architektura i kontrakt adaptera są w [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md); zasady współtworzenia w [CONTRIBUTING.md](CONTRIBUTING.md); projekt produktu w [DESIGN.md](DESIGN.md).

```bash
npm ci
npm test
npm run ci
```

Wymagania: Node.js 22 lub nowszy.

## Licencja

MIT — zobacz [LICENSE](LICENSE). Informacje o komponentach zewnętrznych znajdują się w [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES).
