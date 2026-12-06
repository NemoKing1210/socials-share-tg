/**
 * Brazilian Portuguese translations (machine-translated first pass).
 * Keys mirror `en.js`.
 */
export default Object.freeze({
  // Menu de compartilhamento
  'menu.share': 'Enviar para o Telegram',
  'menu.linkText': 'Enviar link e texto',
  'menu.linkOnly': 'Enviar apenas o link',
  'menu.screenshot': 'Enviar captura',
  'menu.image': 'Enviar imagem',
  'menu.copyLink': 'Copiar link',
  'menu.copyText': 'Copiar texto',
  'menu.settings': 'Configurações',
  'menu.about': 'Sobre',
  'menu.screenshotHint': 'A publicação é salva como imagem',
  'menu.imageHint': 'Escolha uma das imagens da publicação para enviar',

  // Notificações
  'toast.copied': '{what} copiado',
  'toast.screenshotCopied': 'Captura copiada',
  'toast.imageCopied': 'Imagem {index} de {total} copiada',
  'toast.shareBlocked': 'O navegador bloqueou o compartilhamento — copie o link em vez disso',
  'toast.openTelegram': 'Abra o Telegram para concluir o envio',
  'toast.saved': 'Configurações salvas',
  'toast.imported': 'Configurações importadas',
  'toast.importFailed': 'Não foi possível importar as configurações',
  'toast.resetDone': 'Configurações redefinidas para o padrão',
  'toast.captureFailed': 'Não foi possível capturar a publicação',
  'toast.captureFailedHint': 'Role até a publicação e tente novamente',
  'toast.imageFailed': 'Não foi possível carregar a imagem',
  'toast.noMedia': 'Nenhuma imagem encontrada nesta publicação',

  // Botão de compartilhar
  'button.label': 'Compartilhar',
  'button.tooltip': 'Enviar para o Telegram',

  // Janela de configurações
  'settings.title': 'Configurações',
  'settings.save': 'Salvar',
  'settings.cancel': 'Cancelar',
  'settings.reset': 'Redefinir',
  'settings.search': 'Pesquisar configurações',
  'settings.close': "Fechar",
  'settings.width': 'Largura do painel (px)',
  'settings.widthHint': 'Arraste a borda esquerda do painel ou informe um valor entre {min} e {max}',
  'settings.resize': 'Redimensionar o painel de configurações',
  'settings.searchEmpty': 'Nada encontrado',
  'settings.saved': 'Salvo',
  'settings.confirmReset': 'Redefinir todas as configurações?',
  'settings.confirmResetDesc':
    'Todas as opções voltam ao valor padrão. Esta ação não pode ser desfeita.',

  // Grupos de abas
  'group.main': 'Geral',
  'group.publishing': 'Publicação',
  'group.system': 'Sistema',

  // Abas de configurações
  'tab.general': 'Geral',
  'tab.general.desc': 'Ativar a extensão e escolher o idioma',
  'tab.sites': 'Sites',
  'tab.sites.desc': 'Em quais sites o botão de compartilhar aparece',
  'tab.sharing': 'Compartilhamento',
  'tab.sharing.desc': 'Para onde e como as publicações são enviadas',
  'tab.screenshot': 'Captura',
  'tab.screenshot.desc': 'Como a captura é feita',
  'tab.backup': 'Backup',
  'tab.backup.desc': 'Exportar, importar ou redefinir as configurações',
  'tab.about': 'Sobre',
  'tab.about.desc': 'Versão, links e licença',

  // Configurações gerais
  'general.enabled': 'Ativar a extensão',
  'general.enabledDesc': 'Mostrar o botão de compartilhar nos sites compatíveis',
  'general.language': 'Idioma',
  'general.languageDesc': 'Idioma da interface. “Auto” segue o navegador.',
  'general.logging': 'Registro de diagnóstico',
  'general.loggingDesc': 'Registrar códigos de diagnóstico (SST-####) para relatórios de erros',
  'general.toasts': 'Notificações',
  'general.toastsDesc': 'Mostrar mensagens curtas após uma ação',
  'general.toastPosition': 'Posição das notificações',
  'general.toastDuration': 'Duração da notificação (ms)',
  'general.buttonStyle': 'Estilo do botão',
  'general.buttonStyleBrand': 'Marca',
  'general.buttonStyleMono': 'Monocromático',

  // Sites
  'sites.desc': 'Sites onde o botão de compartilhar é exibido',
  'sites.generic': 'Modo genérico',
  'sites.genericDesc': 'Mostrar o botão em todos os sites, mesmo sem um adaptador específico',
  'sites.genericWarning': 'O modo genérico pode posicionar o botão incorretamente.',
  'sites.diagnose': 'Diagnóstico',
  'sites.diagnoseDesc': 'Verificar se o adaptador do site funciona nesta página',
  'sites.diagnosed': 'Site: {site}; publicações encontradas: {posts}; montado: {mounted}',
  'sites.noAdapter': 'Não há adaptador para este site',

  // Compartilhamento
  'share.target': 'Destino do Telegram',
  'share.targetDesc': 'Onde o link de compartilhamento é aberto',
  'share.targetWeb': 'Telegram Web',
  'share.targetDesktop': 'Aplicativo de desktop',
  'share.template': 'Modelo de texto',
  'share.templateDesc': 'Texto enviado ao Telegram. {text} é substituído pelo texto da publicação.',
  'share.templateHint': 'Disponível: {text}, {title}, {author}, {handle}, {site}',
  'share.preview': 'Pré-visualização',
  'share.previewChat': 'Pré-visualização no Telegram',
  'share.previewSample': 'É assim que a mensagem vai aparecer no Telegram.',
  'share.trim': 'Limite de texto (caracteres)',
  'share.trimDesc': 'Textos mais longos são cortados neste comprimento',
  'share.actions': 'Ações do menu',
  'share.actionsDesc': 'Quais itens aparecem no menu de compartilhar',
  'share.action.linkText': 'Link e texto',
  'share.action.linkOnly': 'Apenas link',
  'share.action.screenshot': 'Captura',
  'share.action.image': 'Imagem',
  'share.action.copyLink': 'Copiar link',
  'share.action.copyText': 'Copiar texto',

  // Captura
  'screenshot.scale': 'Escala',
  'screenshot.scaleDesc': 'Densidade de pixels da imagem capturada',
  'screenshot.maxHeight': 'Altura máxima (px)',
  'screenshot.maxHeightDesc': 'Publicações mais altas são cortadas',
  'screenshot.waitImages': 'Aguardar imagens (ms)',
  'screenshot.waitImagesDesc': 'Tempo de espera pelo carregamento das imagens antes da captura',
  'screenshot.sourceCaption': 'Legenda de origem',
  'screenshot.sourceCaptionDesc': 'Mostrar o nome do site e a URL abaixo da captura',
  'screenshot.captionText': '{site} — {url}',
  'screenshot.hideChrome': 'Ocultar elementos do site',
  'screenshot.hideChromeDesc': 'Ocultar navegação, barras laterais e outros elementos durante a captura',
  'screenshot.notes': 'A captura é feita na escala escolhida e limitada à altura máxima.',

  // Backup
  'backup.export': 'Exportar configurações',
  'backup.exportDesc': 'Salvar as configurações atuais em um arquivo JSON',
  'backup.import': 'Importar configurações',
  'backup.importDesc': 'Restaurar as configurações de um arquivo JSON',
  'backup.importFailed': 'O arquivo não é um backup de configurações válido',
  'backup.reset': 'Redefinir todas as configurações',

  // Sobre
  'about.version': 'Versão',
  'about.links': 'Links',
  'about.license': 'Licença',
  'about.thirdParty': 'Software de terceiros',
  'about.disclaimer': 'Não é afiliado ao Telegram nem aos sites compatíveis.',

  // Posições das notificações
  'toastPos.bottom-right': 'Inferior direita',
  'toastPos.bottom-left': 'Inferior esquerda',
  'toastPos.top-right': 'Superior direita',
  'toastPos.top-left': 'Superior esquerda',

  // Palavras comuns
  'common.auto': 'Auto',
  'common.on': 'Ativado',
  'common.off': 'Desativado',
  'common.copy': 'Copiar',
  'common.download': 'Baixar',
  'common.close': 'Fechar',
});
