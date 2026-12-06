/**
 * Polish translations (machine-translated first pass). Keys mirror `en.js`.
 */
export default Object.freeze({
  // Menu udostępniania
  'menu.share': 'Wyślij do Telegrama',
  'menu.linkText': 'Wyślij link i tekst',
  'menu.linkOnly': 'Wyślij tylko link',
  'menu.screenshot': 'Wyślij zrzut ekranu',
  'menu.image': 'Wyślij obraz',
  'menu.copyLink': 'Kopiuj link',
  'menu.copyText': 'Kopiuj tekst',
  'menu.settings': 'Ustawienia',
  'menu.about': 'O programie',
  'menu.screenshotHint': 'Wpis zostanie zapisany jako obraz',
  'menu.imageHint': 'Wybierz jeden z obrazów wpisu do wysłania',

  // Powiadomienia
  'toast.copied': 'Skopiowano: {what}',
  'toast.screenshotCopied': 'Skopiowano zrzut ekranu',
  'toast.imageCopied': 'Skopiowano obraz {index} z {total}',
  'toast.shareBlocked': 'Przeglądarka zablokowała udostępnianie — skopiuj link',
  'toast.openTelegram': 'Otwórz Telegram, aby dokończyć wysyłanie',
  'toast.saved': 'Ustawienia zapisane',
  'toast.imported': 'Ustawienia zaimportowane',
  'toast.importFailed': 'Nie udało się zaimportować ustawień',
  'toast.resetDone': 'Ustawienia przywrócone do domyślnych',
  'toast.captureFailed': 'Nie udało się przechwycić wpisu',
  'toast.captureFailedHint': 'Przewiń wpis do widocznego obszaru i spróbuj ponownie',
  'toast.imageFailed': 'Nie udało się wczytać obrazu',
  'toast.noMedia': 'W tym wpisie nie ma obrazów',

  // Przycisk udostępniania
  'button.label': 'Udostępnij',
  'button.tooltip': 'Wyślij do Telegrama',

  // Okno ustawień
  'settings.title': 'Ustawienia',
  'settings.save': 'Zapisz',
  'settings.cancel': 'Anuluj',
  'settings.reset': 'Resetuj',
  'settings.search': 'Szukaj w ustawieniach',
  'settings.close': "Zamknij",
  'settings.width': 'Szerokość panelu (px)',
  'settings.widthHint': 'Przeciągnij lewą krawędź panelu lub wpisz wartość od {min} do {max}',
  'settings.resize': 'Zmień szerokość panelu ustawień',
  'settings.searchEmpty': 'Nic nie znaleziono',
  'settings.saved': 'Zapisano',
  'settings.confirmReset': 'Zresetować wszystkie ustawienia?',
  'settings.confirmResetDesc':
    'Wszystkie opcje wrócą do wartości domyślnych. Tej operacji nie można cofnąć.',

  // Grupy kart ustawień
  'group.main': 'Ogólne',
  'group.publishing': 'Publikowanie',
  'group.system': 'System',

  // Karty ustawień
  'tab.general': 'Ogólne',
  'tab.general.desc': 'Włącz rozszerzenie i wybierz język',
  'tab.sites': 'Witryny',
  'tab.sites.desc': 'Na których witrynach pojawia się przycisk udostępniania',
  'tab.sharing': 'Udostępnianie',
  'tab.sharing.desc': 'Dokąd i jak wysyłane są wpisy',
  'tab.screenshot': 'Zrzut ekranu',
  'tab.screenshot.desc': 'Jak wykonywany jest zrzut ekranu',
  'tab.backup': 'Kopia zapasowa',
  'tab.backup.desc': 'Eksportuj, importuj lub resetuj ustawienia',
  'tab.about': 'O programie',
  'tab.about.desc': 'Wersja, linki i licencja',

  // Ustawienia ogólne
  'general.enabled': 'Włącz rozszerzenie',
  'general.enabledDesc': 'Pokazuj przycisk udostępniania w obsługiwanych witrynach',
  'general.language': 'Język',
  'general.languageDesc': 'Język interfejsu. „Auto” podąża za przeglądarką.',
  'general.logging': 'Dziennik diagnostyczny',
  'general.loggingDesc': 'Zapisuj kody diagnostyczne (SST-####) do zgłoszeń błędów',
  'general.toasts': 'Powiadomienia',
  'general.toastsDesc': 'Pokazuj krótkie komunikaty po wykonaniu czynności',
  'general.toastPosition': 'Pozycja powiadomień',
  'general.toastDuration': 'Czas trwania powiadomienia (ms)',
  'general.buttonStyle': 'Styl przycisku',
  'general.buttonStyleBrand': 'Markowy',
  'general.buttonStyleMono': 'Monochromatyczny',

  // Witryny
  'sites.desc': 'Witryny, w których wyświetlany jest przycisk udostępniania',
  'sites.generic': 'Tryb ogólny',
  'sites.genericDesc': 'Pokazuj przycisk na każdej witrynie, nawet bez dedykowanego adaptera',
  'sites.genericWarning': 'Tryb ogólny może umieścić przycisk w niewłaściwym miejscu.',
  'sites.diagnose': 'Diagnostyka',
  'sites.diagnoseDesc': 'Sprawdź, czy adapter witryny działa na tej stronie',
  'sites.diagnosed': 'Witryna: {site}; znalezione wpisy: {posts}; zamontowano: {mounted}',
  'sites.noAdapter': 'Brak adaptera dla tej witryny',

  // Udostępnianie
  'share.target': 'Cel Telegrama',
  'share.targetDesc': 'Gdzie otwiera się link udostępniania',
  'share.targetWeb': 'Telegram Web',
  'share.targetDesktop': 'Aplikacja desktopowa',
  'share.template': 'Szablon tekstu',
  'share.templateDesc': 'Tekst wysyłany do Telegrama. {text} zostanie zastąpione tekstem wpisu.',
  'share.templateHint': 'Dostępne: {text}, {title}, {author}, {handle}, {site}',
  'share.preview': 'Podgląd',
  'share.previewChat': 'Podgląd w Telegramie',
  'share.previewSample': 'Tak będzie wyglądać wiadomość w Telegramie.',
  'share.trim': 'Limit tekstu wpisu (znaki)',
  'share.trimDesc': 'Dłuższy tekst zostanie skrócony do tej długości',
  'share.actions': 'Akcje menu',
  'share.actionsDesc': 'Które pozycje pojawiają się w menu udostępniania',
  'share.action.linkText': 'Link i tekst',
  'share.action.linkOnly': 'Tylko link',
  'share.action.screenshot': 'Zrzut ekranu',
  'share.action.image': 'Obraz',
  'share.action.copyLink': 'Kopiuj link',
  'share.action.copyText': 'Kopiuj tekst',

  // Zrzut ekranu
  'screenshot.scale': 'Skala',
  'screenshot.scaleDesc': 'Gęstość pikseli przechwyconego obrazu',
  'screenshot.maxHeight': 'Maksymalna wysokość (px)',
  'screenshot.maxHeightDesc': 'Wyższe wpisy są przycinane',
  'screenshot.waitImages': 'Oczekiwanie na obrazy (ms)',
  'screenshot.waitImagesDesc': 'Czas oczekiwania na wczytanie obrazów wpisu przed przechwyceniem',
  'screenshot.sourceCaption': 'Podpis źródła',
  'screenshot.sourceCaptionDesc': 'Pokaż nazwę witryny i adres URL pod zrzutem ekranu',
  'screenshot.captionText': '{site} — {url}',
  'screenshot.hideChrome': 'Ukryj elementy witryny',
  'screenshot.hideChromeDesc': 'Ukryj nawigację, panele boczne i inne elementy strony podczas przechwytywania',
  'screenshot.notes': 'Zrzut ekranu jest wykonywany w wybranej skali i ograniczony do maksymalnej wysokości.',

  // Kopia zapasowa
  'backup.export': 'Eksportuj ustawienia',
  'backup.exportDesc': 'Zapisz bieżące ustawienia w pliku JSON',
  'backup.import': 'Importuj ustawienia',
  'backup.importDesc': 'Przywróć ustawienia z pliku JSON',
  'backup.importFailed': 'Ten plik nie jest prawidłową kopią zapasową ustawień',
  'backup.reset': 'Resetuj wszystkie ustawienia',

  // O programie
  'about.version': 'Wersja',
  'about.links': 'Linki',
  'about.license': 'Licencja',
  'about.thirdParty': 'Oprogramowanie innych firm',
  'about.disclaimer': 'Brak powiązań z Telegramem ani obsługiwanymi witrynami.',

  // Pozycje powiadomień
  'toastPos.bottom-right': 'Prawy dolny',
  'toastPos.bottom-left': 'Lewy dolny',
  'toastPos.top-right': 'Prawy górny',
  'toastPos.top-left': 'Lewy górny',

  // Popularne słowa
  'common.auto': 'Auto',
  'common.on': 'Włączone',
  'common.off': 'Wyłączone',
  'common.copy': 'Kopiuj',
  'common.download': 'Pobierz',
  'common.close': 'Zamknij',
});
