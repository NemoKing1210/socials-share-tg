/**
 * Spanish translations (machine-translated first pass). Keys mirror `en.js`.
 */
export default Object.freeze({
  // Menú de compartir
  'menu.share': 'Enviar a Telegram',
  'menu.linkText': 'Enviar enlace y texto',
  'menu.linkOnly': 'Enviar solo el enlace',
  'menu.screenshot': 'Enviar captura',
  'menu.image': 'Enviar imagen',
  'menu.copyLink': 'Copiar enlace',
  'menu.copyText': 'Copiar texto',
  'menu.settings': 'Ajustes',
  'menu.about': 'Acerca de',
  'menu.screenshotHint': 'La publicación se guarda como imagen',
  'menu.imageHint': 'Elige una de las imágenes de la publicación para enviarla',

  // Notificaciones
  'toast.copied': '{what} copiado',
  'toast.screenshotCopied': 'Captura copiada',
  'toast.imageCopied': 'Imagen {index} de {total} copiada',
  'toast.shareBlocked': 'El navegador bloqueó el uso compartido; copia el enlace en su lugar',
  'toast.openTelegram': 'Abre Telegram para terminar el envío',
  'toast.saved': 'Ajustes guardados',
  'toast.imported': 'Ajustes importados',
  'toast.importFailed': 'No se pudieron importar los ajustes',
  'toast.resetDone': 'Ajustes restablecidos a los valores predeterminados',
  'toast.captureFailed': 'No se pudo capturar la publicación',
  'toast.captureFailedHint': 'Desplaza la publicación a la vista e inténtalo de nuevo',
  'toast.imageFailed': 'No se pudo cargar la imagen',
  'toast.noMedia': 'No se encontraron imágenes en esta publicación',

  // Botón de compartir
  'button.label': 'Compartir',
  'button.tooltip': 'Enviar a Telegram',

  // Ventana de ajustes
  'settings.title': 'Ajustes',
  'settings.save': 'Guardar',
  'settings.cancel': 'Cancelar',
  'settings.reset': 'Restablecer',
  'settings.search': 'Buscar en los ajustes',
  'settings.close': "Cerrar",
  'settings.width': 'Ancho del panel (px)',
  'settings.widthHint': 'Arrastra el borde izquierdo del panel o introduce un valor entre {min} y {max}',
  'settings.resize': 'Cambiar el ancho del panel de ajustes',
  'settings.searchEmpty': 'No se encontró nada',
  'settings.saved': 'Guardado',
  'settings.confirmReset': '¿Restablecer todos los ajustes?',
  'settings.confirmResetDesc':
    'Todas las opciones vuelven a su valor predeterminado. Esta acción no se puede deshacer.',

  // Grupos de pestañas
  'group.main': 'General',
  'group.publishing': 'Publicación',
  'group.system': 'Sistema',

  // Pestañas de ajustes
  'tab.general': 'General',
  'tab.general.desc': 'Activar la extensión y elegir el idioma',
  'tab.sites': 'Sitios',
  'tab.sites.desc': 'En qué sitios aparece el botón de compartir',
  'tab.sharing': 'Compartir',
  'tab.sharing.desc': 'Adónde y cómo se envían las publicaciones',
  'tab.screenshot': 'Captura',
  'tab.screenshot.desc': 'Cómo se realiza la captura',
  'tab.backup': 'Copia de seguridad',
  'tab.backup.desc': 'Exportar, importar o restablecer los ajustes',
  'tab.about': 'Acerca de',
  'tab.about.desc': 'Versión, enlaces y licencia',

  // Ajustes generales
  'general.enabled': 'Activar la extensión',
  'general.enabledDesc': 'Mostrar el botón de compartir en los sitios compatibles',
  'general.language': 'Idioma',
  'general.languageDesc': 'Idioma de la interfaz. «Auto» sigue el idioma del navegador.',
  'general.logging': 'Registro de diagnóstico',
  'general.loggingDesc': 'Registrar códigos de diagnóstico (SST-####) para informes de errores',
  'general.toasts': 'Notificaciones',
  'general.toastsDesc': 'Mostrar mensajes breves después de una acción',
  'general.toastPosition': 'Posición de las notificaciones',
  'general.toastDuration': 'Duración de la notificación (ms)',
  'general.buttonStyle': 'Estilo del botón',
  'general.buttonStyleBrand': 'Marca',
  'general.buttonStyleMono': 'Monocromo',

  // Sitios
  'sites.desc': 'Sitios donde se muestra el botón de compartir',
  'sites.generic': 'Modo genérico',
  'sites.genericDesc': 'Mostrar el botón en todos los sitios, incluso sin un adaptador específico',
  'sites.genericWarning': 'El modo genérico puede colocar el botón en una posición incorrecta.',
  'sites.diagnose': 'Diagnóstico',
  'sites.diagnoseDesc': 'Comprobar si el adaptador del sitio funciona en esta página',
  'sites.diagnosed': 'Sitio: {site}; publicaciones encontradas: {posts}; montado: {mounted}',
  'sites.noAdapter': 'No hay adaptador para este sitio',

  // Compartir
  'share.target': 'Destino de Telegram',
  'share.targetDesc': 'Dónde se abre el enlace para compartir',
  'share.targetWeb': 'Telegram Web',
  'share.targetDesktop': 'Aplicación de escritorio',
  'share.template': 'Plantilla de texto',
  'share.templateDesc': 'Texto enviado a Telegram. {text} se sustituye por el texto de la publicación.',
  'share.templateHint': 'Disponible: {text}, {title}, {author}, {handle}, {site}',
  'share.preview': 'Vista previa',
  'share.previewChat': 'Vista previa en Telegram',
  'share.previewSample': 'Así se verá el mensaje en Telegram.',
  'share.trim': 'Límite de texto (caracteres)',
  'share.trimDesc': 'El texto más largo se recorta a esta longitud',
  'share.actions': 'Acciones del menú',
  'share.actionsDesc': 'Qué elementos aparecen en el menú de compartir',
  'share.action.linkText': 'Enlace y texto',
  'share.action.linkOnly': 'Solo enlace',
  'share.action.screenshot': 'Captura',
  'share.action.image': 'Imagen',
  'share.action.copyLink': 'Copiar enlace',
  'share.action.copyText': 'Copiar texto',

  // Captura
  'screenshot.scale': 'Escala',
  'screenshot.scaleDesc': 'Densidad de píxeles de la imagen capturada',
  'screenshot.maxHeight': 'Altura máxima (px)',
  'screenshot.maxHeightDesc': 'Las publicaciones más altas se recortan',
  'screenshot.waitImages': 'Esperar imágenes (ms)',
  'screenshot.waitImagesDesc': 'Tiempo de espera para que se carguen las imágenes antes de la captura',
  'screenshot.sourceCaption': 'Leyenda de origen',
  'screenshot.sourceCaptionDesc': 'Mostrar el nombre del sitio y la URL bajo la captura',
  'screenshot.captionText': '{site} — {url}',
  'screenshot.hideChrome': 'Ocultar elementos del sitio',
  'screenshot.hideChromeDesc': 'Ocultar la navegación, las barras laterales y otros elementos durante la captura',
  'screenshot.notes': 'La captura se realiza con la escala elegida y se limita a la altura máxima.',

  // Copia de seguridad
  'backup.export': 'Exportar ajustes',
  'backup.exportDesc': 'Guardar los ajustes actuales en un archivo JSON',
  'backup.import': 'Importar ajustes',
  'backup.importDesc': 'Restaurar los ajustes desde un archivo JSON',
  'backup.importFailed': 'El archivo no es una copia de seguridad válida',
  'backup.reset': 'Restablecer todos los ajustes',

  // Acerca de
  'about.version': 'Versión',
  'about.links': 'Enlaces',
  'about.license': 'Licencia',
  'about.thirdParty': 'Software de terceros',
  'about.disclaimer': 'No está afiliado a Telegram ni a los sitios compatibles.',

  // Posiciones de las notificaciones
  'toastPos.bottom-right': 'Abajo a la derecha',
  'toastPos.bottom-left': 'Abajo a la izquierda',
  'toastPos.top-right': 'Arriba a la derecha',
  'toastPos.top-left': 'Arriba a la izquierda',

  // Palabras comunes
  'common.auto': 'Auto',
  'common.on': 'Activado',
  'common.off': 'Desactivado',
  'common.copy': 'Copiar',
  'common.download': 'Descargar',
  'common.close': 'Cerrar',
});
