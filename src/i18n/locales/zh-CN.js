/**
 * Simplified Chinese translations (machine-translated first pass).
 * Keys mirror `en.js`.
 */
export default Object.freeze({
  // 分享菜单
  'menu.share': '发送到 Telegram',
  'menu.linkText': '发送链接和文字',
  'menu.linkOnly': '仅发送链接',
  'menu.screenshot': '发送截图',
  'menu.image': '发送图片',
  'menu.copyLink': '复制链接',
  'menu.copyText': '复制文字',
  'menu.settings': '设置',
  'menu.about': '关于',
  'menu.screenshotHint': '帖子将保存为图片',
  'menu.imageHint': '选择帖子中的一张图片发送',

  // 通知
  'toast.copied': '{what}已复制',
  'toast.screenshotCopied': '截图已复制',
  'toast.imageCopied': '图片 {index}/{total} 已复制',
  'toast.shareBlocked': '浏览器阻止了分享 — 请改为复制链接',
  'toast.openTelegram': '打开 Telegram 以完成发送',
  'toast.saved': '设置已保存',
  'toast.imported': '设置已导入',
  'toast.importFailed': '无法导入设置',
  'toast.resetDone': '设置已恢复默认值',
  'toast.captureFailed': '无法截取帖子',
  'toast.captureFailedHint': '请将帖子滚动到可见区域后重试',
  'toast.imageFailed': '无法加载图片',
  'toast.noMedia': '此帖子中没有图片',

  // 分享按钮
  'button.label': '分享',
  'button.tooltip': '发送到 Telegram',

  // 设置窗口
  'settings.title': '设置',
  'settings.save': '保存',
  'settings.cancel': '取消',
  'settings.reset': '重置',
  'settings.search': '搜索设置',
  'settings.close': "关闭",
  'settings.width': '面板宽度（px）',
  'settings.widthHint': '拖动面板左边缘，或输入 {min} 到 {max} 之间的值',
  'settings.resize': '调整设置面板宽度',
  'settings.searchEmpty': '未找到任何内容',
  'settings.saved': '已保存',
  'settings.confirmReset': '重置所有设置？',
  'settings.confirmResetDesc': '所有选项将恢复默认值。此操作无法撤销。',

  // 设置标签组
  'group.main': '常规',
  'group.publishing': '发送',
  'group.system': '系统',

  // 设置标签页
  'tab.general': '常规',
  'tab.general.desc': '启用扩展并选择语言',
  'tab.sites': '网站',
  'tab.sites.desc': '在哪些网站显示分享按钮',
  'tab.sharing': '分享',
  'tab.sharing.desc': '帖子发送到哪里以及如何发送',
  'tab.screenshot': '截图',
  'tab.screenshot.desc': '截图的拍摄方式',
  'tab.backup': '备份',
  'tab.backup.desc': '导出、导入或重置设置',
  'tab.about': '关于',
  'tab.about.desc': '版本、链接和许可证',

  // 常规设置
  'general.enabled': '启用扩展',
  'general.enabledDesc': '在支持的网站上显示分享按钮',
  'general.language': '语言',
  'general.languageDesc': '界面语言。“自动”跟随浏览器。',
  'general.logging': '诊断日志',
  'general.loggingDesc': '记录诊断代码（SST-####）以供问题反馈',
  'general.toasts': '通知',
  'general.toastsDesc': '操作后显示简短消息',
  'general.toastPosition': '通知位置',
  'general.toastDuration': '通知持续时间（毫秒）',
  'general.buttonStyle': '按钮样式',
  'general.buttonStyleBrand': '品牌色',
  'general.buttonStyleMono': '单色',

  // 网站
  'sites.desc': '显示分享按钮的网站',
  'sites.generic': '通用模式',
  'sites.genericDesc': '在所有网站显示按钮，即使没有专用适配器',
  'sites.genericWarning': '通用模式可能会将按钮放在错误的位置。',
  'sites.diagnose': '诊断',
  'sites.diagnoseDesc': '检查网站适配器在此页面上是否正常工作',
  'sites.diagnosed': '网站：{site}；找到帖子：{posts}；已挂载：{mounted}',
  'sites.noAdapter': '此网站没有适配器',

  // 分享
  'share.target': 'Telegram 目标',
  'share.targetDesc': '分享链接的打开位置',
  'share.targetWeb': 'Telegram Web',
  'share.targetDesktop': '桌面应用',
  'share.template': '文字模板',
  'share.templateDesc': '发送到 Telegram 的文字。{text} 会替换为帖子文字。',
  'share.templateHint': '可用：{text}、{title}、{author}、{handle}、{site}',
  'share.preview': '预览',
  'share.previewChat': 'Telegram 预览',
  'share.previewSample': '消息在 Telegram 中将显示成这样。',
  'share.trim': '帖子文字上限（字符）',
  'share.trimDesc': '更长的文字会被裁剪到此长度',
  'share.actions': '菜单操作',
  'share.actionsDesc': '分享菜单中显示哪些项目',
  'share.action.linkText': '链接和文字',
  'share.action.linkOnly': '仅链接',
  'share.action.screenshot': '截图',
  'share.action.image': '图片',
  'share.action.copyLink': '复制链接',
  'share.action.copyText': '复制文字',

  // 截图
  'screenshot.scale': '缩放',
  'screenshot.scaleDesc': '截图的像素密度',
  'screenshot.maxHeight': '最大高度（像素）',
  'screenshot.maxHeightDesc': '更高的帖子会被裁剪',
  'screenshot.waitImages': '等待图片（毫秒）',
  'screenshot.waitImagesDesc': '截图前等待帖子图片加载的时间',
  'screenshot.sourceCaption': '来源说明',
  'screenshot.sourceCaptionDesc': '在截图下方显示网站名称和 URL',
  'screenshot.captionText': '{site} — {url}',
  'screenshot.hideChrome': '隐藏网站元素',
  'screenshot.hideChromeDesc': '截图时隐藏导航栏、侧边栏和其他页面元素',
  'screenshot.notes': '截图按所选缩放比例拍摄，并限制为最大高度。',

  // 备份
  'backup.export': '导出设置',
  'backup.exportDesc': '将当前设置保存为 JSON 文件',
  'backup.import': '导入设置',
  'backup.importDesc': '从 JSON 文件恢复设置',
  'backup.importFailed': '该文件不是有效的设置备份',
  'backup.reset': '重置所有设置',

  // 关于
  'about.version': '版本',
  'about.links': '链接',
  'about.license': '许可证',
  'about.thirdParty': '第三方软件',
  'about.disclaimer': '与 Telegram 及所支持的网站无关联。',

  // 通知位置
  'toastPos.bottom-right': '右下',
  'toastPos.bottom-left': '左下',
  'toastPos.top-right': '右上',
  'toastPos.top-left': '左上',

  // 常用词语
  'common.auto': '自动',
  'common.on': '开启',
  'common.off': '关闭',
  'common.copy': '复制',
  'common.download': '下载',
  'common.close': '关闭',
});
