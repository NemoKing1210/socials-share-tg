/**
 * Russian translations (author-quality). Keys mirror `en.js` one to one.
 */
export default Object.freeze({
  // Меню отправки
  'menu.share': 'Отправить в Telegram',
  'menu.linkText': 'Отправить ссылку и текст',
  'menu.linkOnly': 'Только ссылку',
  'menu.screenshot': 'Отправить скриншот',
  'menu.image': 'Отправить картинку',
  'menu.copyLink': 'Копировать ссылку',
  'menu.copyText': 'Копировать текст',
  'menu.settings': 'Настройки',
  'menu.about': 'О расширении',
  'menu.screenshotHint': 'Пост сохраняется как изображение',
  'menu.imageHint': 'Выберите одну из картинок поста для отправки',

  // Уведомления
  'toast.copied': 'Скопировано: {what}',
  'toast.screenshotCopied': 'Скриншот скопирован',
  'toast.imageCopied': 'Картинка {index} из {total} скопирована',
  'toast.shareBlocked': 'Браузер заблокировал отправку — скопируйте ссылку вручную',
  'toast.openTelegram': 'Откройте Telegram, чтобы завершить отправку',
  'toast.saved': 'Настройки сохранены',
  'toast.imported': 'Настройки импортированы',
  'toast.importFailed': 'Не удалось импортировать настройки',
  'toast.resetDone': 'Настройки сброшены к значениям по умолчанию',
  'toast.captureFailed': 'Не удалось сделать скриншот поста',
  'toast.captureFailedHint': 'Прокрутите пост в видимую область и попробуйте снова',
  'toast.imageFailed': 'Не удалось загрузить картинку',
  'toast.noMedia': 'В этом посте нет картинок',

  // Кнопка отправки
  'button.label': 'Поделиться',
  'button.tooltip': 'Отправить в Telegram',

  // Окно настроек
  'settings.title': 'Настройки',
  'settings.save': 'Сохранить',
  'settings.cancel': 'Отмена',
  'settings.reset': 'Сбросить',
  'settings.search': 'Поиск по настройкам',
  'settings.close': "Закрыть",
  'settings.width': 'Ширина панели (px)',
  'settings.widthHint': 'Перетащите левый край панели или введите значение от {min} до {max}',
  'settings.resize': 'Изменить ширину панели настроек',
  'settings.searchEmpty': 'Ничего не найдено',
  'settings.saved': 'Сохранено',
  'settings.confirmReset': 'Сбросить все настройки?',
  'settings.confirmResetDesc':
    'Все параметры вернутся к значениям по умолчанию. Это действие необратимо.',

  // Группы вкладок настроек
  'group.main': 'Основные',
  'group.publishing': 'Публикация',
  'group.system': 'Система',

  // Вкладки настроек
  'tab.general': 'Общие',
  'tab.general.desc': 'Включение расширения и язык интерфейса',
  'tab.sites': 'Сайты',
  'tab.sites.desc': 'На каких сайтах показывать кнопку',
  'tab.sharing': 'Отправка',
  'tab.sharing.desc': 'Куда и как отправляются посты',
  'tab.screenshot': 'Скриншот',
  'tab.screenshot.desc': 'Как снимается скриншот',
  'tab.backup': 'Резервная копия',
  'tab.backup.desc': 'Экспорт, импорт и сброс настроек',
  'tab.about': 'О расширении',
  'tab.about.desc': 'Версия, ссылки и лицензия',

  // Общие настройки
  'general.enabled': 'Включить расширение',
  'general.enabledDesc': 'Показывать кнопку отправки на поддерживаемых сайтах',
  'general.language': 'Язык',
  'general.languageDesc': 'Язык интерфейса. «Авто» — по языку браузера.',
  'general.logging': 'Диагностический журнал',
  'general.loggingDesc': 'Записывать диагностические коды (SST-####) для сообщений об ошибках',
  'general.toasts': 'Уведомления',
  'general.toastsDesc': 'Показывать короткие сообщения после действий',
  'general.toastPosition': 'Положение уведомлений',
  'general.toastDuration': 'Длительность уведомления (мс)',
  'general.buttonStyle': 'Стиль кнопки',
  'general.buttonStyleBrand': 'Фирменный',
  'general.buttonStyleMono': 'Монохромный',

  // Сайты
  'sites.desc': 'Сайты, на которых показывается кнопка отправки',
  'sites.generic': 'Универсальный режим',
  'sites.genericDesc': 'Показывать кнопку на любом сайте, даже без отдельного адаптера',
  'sites.genericWarning': 'В универсальном режиме кнопка может оказаться не на своём месте.',
  'sites.diagnose': 'Диагностика',
  'sites.diagnoseDesc': 'Проверить, работает ли адаптер сайта на этой странице',
  'sites.diagnosed': 'Сайт: {site}; найдено постов: {posts}; установлено: {mounted}',
  'sites.noAdapter': 'Для этого сайта нет адаптера',

  // Отправка
  'share.target': 'Куда отправлять в Telegram',
  'share.targetDesc': 'Где открывается ссылка отправки',
  'share.targetWeb': 'Telegram Web',
  'share.targetDesktop': 'Приложение',
  'share.template': 'Шаблон текста',
  'share.templateDesc': 'Текст, отправляемый в Telegram. {text} заменяется текстом поста.',
  'share.templateHint': 'Доступно: {text}, {title}, {author}, {handle}, {site}',
  'share.preview': 'Предпросмотр',
  'share.previewChat': 'Предпросмотр в Telegram',
  'share.previewSample': 'Так сообщение будет выглядеть в Telegram.',
  'share.trim': 'Лимит текста поста (символов)',
  'share.trimDesc': 'Более длинный текст обрезается до этой длины',
  'share.actions': 'Пункты меню',
  'share.actionsDesc': 'Какие пункты показывать в меню отправки',
  'share.action.linkText': 'Ссылка и текст',
  'share.action.linkOnly': 'Только ссылка',
  'share.action.screenshot': 'Скриншот',
  'share.action.image': 'Картинка',
  'share.action.copyLink': 'Копировать ссылку',
  'share.action.copyText': 'Копировать текст',

  // Скриншот
  'screenshot.scale': 'Масштаб',
  'screenshot.scaleDesc': 'Плотность пикселей снимка',
  'screenshot.maxHeight': 'Максимальная высота (px)',
  'screenshot.maxHeightDesc': 'Более высокие посты обрезаются',
  'screenshot.waitImages': 'Ожидание картинок (мс)',
  'screenshot.waitImagesDesc': 'Сколько ждать загрузки картинок поста перед снимком',
  'screenshot.sourceCaption': 'Подпись источника',
  'screenshot.sourceCaptionDesc': 'Добавлять название сайта и URL под скриншотом',
  'screenshot.captionText': '{site} — {url}',
  'screenshot.hideChrome': 'Скрывать элементы сайта',
  'screenshot.hideChromeDesc': 'Скрывать навигацию, панели и другие элементы страницы во время съёмки',
  'screenshot.notes': 'Скриншот делается в выбранном масштабе и ограничивается максимальной высотой.',

  // Резервная копия
  'backup.export': 'Экспорт настроек',
  'backup.exportDesc': 'Сохранить текущие настройки в JSON-файл',
  'backup.import': 'Импорт настроек',
  'backup.importDesc': 'Восстановить настройки из JSON-файла',
  'backup.importFailed': 'Файл не является корректной резервной копией настроек',
  'backup.reset': 'Сбросить все настройки',

  // О расширении
  'about.version': 'Версия',
  'about.links': 'Ссылки',
  'about.license': 'Лицензия',
  'about.thirdParty': 'Сторонние компоненты',
  'about.disclaimer': 'Проект не связан с Telegram и сайтами, для которых предназначен.',

  // Положения уведомлений
  'toastPos.bottom-right': 'Снизу справа',
  'toastPos.bottom-left': 'Снизу слева',
  'toastPos.top-right': 'Сверху справа',
  'toastPos.top-left': 'Сверху слева',

  // Общие слова
  'common.auto': 'Авто',
  'common.on': 'Вкл.',
  'common.off': 'Выкл.',
  'common.copy': 'Копировать',
  'common.download': 'Скачать',
  'common.close': 'Закрыть',
});
