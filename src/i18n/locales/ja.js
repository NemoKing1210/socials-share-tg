/**
 * Japanese translations (machine-translated first pass). Keys mirror `en.js`.
 */
export default Object.freeze({
  // 共有メニュー
  'menu.share': 'Telegram に送信',
  'menu.linkText': 'リンクとテキストを送信',
  'menu.linkOnly': 'リンクのみ送信',
  'menu.screenshot': 'スクリーンショットを送信',
  'menu.image': '画像を送信',
  'menu.copyLink': 'リンクをコピー',
  'menu.copyText': 'テキストをコピー',
  'menu.settings': '設定',
  'menu.about': 'このアプリについて',
  'menu.screenshotHint': '投稿は画像として保存されます',
  'menu.imageHint': '送信する投稿内の画像を 1 つ選択してください',

  // 通知
  'toast.copied': '{what}をコピーしました',
  'toast.screenshotCopied': 'スクリーンショットをコピーしました',
  'toast.imageCopied': '画像 {index}/{total} をコピーしました',
  'toast.shareBlocked': 'ブラウザが共有をブロックしました。代わりにリンクをコピーしてください',
  'toast.openTelegram': 'Telegram を開いて送信を完了してください',
  'toast.saved': '設定を保存しました',
  'toast.imported': '設定をインポートしました',
  'toast.importFailed': '設定をインポートできませんでした',
  'toast.resetDone': '設定を初期値に戻しました',
  'toast.captureFailed': '投稿をキャプチャできませんでした',
  'toast.captureFailedHint': '投稿を画面内にスクロールして再試行してください',
  'toast.imageFailed': '画像を読み込めませんでした',
  'toast.noMedia': 'この投稿に画像はありません',

  // 共有ボタン
  'button.label': '共有',
  'button.tooltip': 'Telegram に送信',

  // 設定ウィンドウ
  'settings.title': '設定',
  'settings.save': '保存',
  'settings.cancel': 'キャンセル',
  'settings.reset': 'リセット',
  'settings.search': '設定を検索',
  'settings.close': "閉じる",
  'settings.width': 'パネル幅（px）',
  'settings.widthHint': 'パネルの左端をドラッグするか、{min}〜{max} の値を入力してください',
  'settings.resize': '設定パネルの幅を変更',
  'settings.searchEmpty': '見つかりませんでした',
  'settings.saved': '保存しました',
  'settings.confirmReset': 'すべての設定をリセットしますか？',
  'settings.confirmResetDesc':
    'すべてのオプションが初期値に戻ります。この操作は元に戻せません。',

  // 設定タブのグループ
  'group.main': '一般',
  'group.publishing': '公開',
  'group.system': 'システム',

  // 設定タブ
  'tab.general': '一般',
  'tab.general.desc': '拡張機能の有効化と言語の選択',
  'tab.sites': 'サイト',
  'tab.sites.desc': '共有ボタンを表示するサイト',
  'tab.sharing': '共有',
  'tab.sharing.desc': '投稿の送信先と送信方法',
  'tab.screenshot': 'スクリーンショット',
  'tab.screenshot.desc': 'スクリーンショットの撮影方法',
  'tab.backup': 'バックアップ',
  'tab.backup.desc': '設定のエクスポート、インポート、リセット',
  'tab.about': 'このアプリについて',
  'tab.about.desc': 'バージョン、リンク、ライセンス',

  // 一般設定
  'general.enabled': '拡張機能を有効にする',
  'general.enabledDesc': '対応サイトで共有ボタンを表示する',
  'general.language': '言語',
  'general.languageDesc': 'インターフェースの言語。「自動」はブラウザに従います。',
  'general.logging': '診断ログ',
  'general.loggingDesc': 'バグ報告用に診断コード（SST-####）を記録します',
  'general.toasts': '通知',
  'general.toastsDesc': 'アクション後に短いメッセージを表示する',
  'general.toastPosition': '通知の位置',
  'general.toastDuration': '通知の表示時間（ミリ秒）',
  'general.buttonStyle': 'ボタンのスタイル',
  'general.buttonStyleBrand': 'ブランド',
  'general.buttonStyleMono': 'モノクロ',

  // サイト
  'sites.desc': '共有ボタンを表示するサイト',
  'sites.generic': '汎用モード',
  'sites.genericDesc': '専用アダプターがなくてもすべてのサイトでボタンを表示する',
  'sites.genericWarning': '汎用モードではボタンが誤った位置に表示される場合があります。',
  'sites.diagnose': '診断',
  'sites.diagnoseDesc': 'このページでサイトアダプターが動作するか確認する',
  'sites.diagnosed': 'サイト: {site}、検出された投稿: {posts}、マウント済み: {mounted}',
  'sites.noAdapter': 'このサイト用のアダプターはありません',

  // 共有
  'share.target': 'Telegram の送信先',
  'share.targetDesc': '共有リンクを開く場所',
  'share.targetWeb': 'Telegram Web',
  'share.targetDesktop': 'デスクトップアプリ',
  'share.template': 'テキストテンプレート',
  'share.templateDesc': 'Telegram に送信するテキスト。{text} は投稿のテキストに置き換えられます。',
  'share.templateHint': '使用可能: {text}、{title}、{author}、{handle}、{site}',
  'share.preview': 'プレビュー',
  'share.previewChat': 'Telegram のプレビュー',
  'share.previewSample': 'メッセージは Telegram でこのように表示されます。',
  'share.trim': '投稿テキストの上限（文字数）',
  'share.trimDesc': 'これより長いテキストはこの長さに切り詰められます',
  'share.actions': 'メニューの操作',
  'share.actionsDesc': '共有メニューに表示する項目',
  'share.action.linkText': 'リンクとテキスト',
  'share.action.linkOnly': 'リンクのみ',
  'share.action.screenshot': 'スクリーンショット',
  'share.action.image': '画像',
  'share.action.copyLink': 'リンクをコピー',
  'share.action.copyText': 'テキストをコピー',

  // スクリーンショット
  'screenshot.scale': '倍率',
  'screenshot.scaleDesc': 'キャプチャ画像のピクセル密度',
  'screenshot.maxHeight': '最大の高さ（px）',
  'screenshot.maxHeightDesc': 'これより高い投稿は切り取られます',
  'screenshot.waitImages': '画像を待つ（ミリ秒）',
  'screenshot.waitImagesDesc': 'キャプチャ前に投稿画像の読み込みを待つ時間',
  'screenshot.sourceCaption': '出典キャプション',
  'screenshot.sourceCaptionDesc': 'スクリーンショットの下にサイト名と URL を表示する',
  'screenshot.captionText': '{site} — {url}',
  'screenshot.hideChrome': 'サイトの要素を隠す',
  'screenshot.hideChromeDesc': 'キャプチャ中にナビゲーション、サイドバーなどのページ要素を隠す',
  'screenshot.notes': 'スクリーンショットは選択した倍率で撮影され、最大の高さに制限されます。',

  // バックアップ
  'backup.export': '設定をエクスポート',
  'backup.exportDesc': '現在の設定を JSON ファイルとして保存する',
  'backup.import': '設定をインポート',
  'backup.importDesc': 'JSON ファイルから設定を復元する',
  'backup.importFailed': 'このファイルは有効な設定バックアップではありません',
  'backup.reset': 'すべての設定をリセット',

  // このアプリについて
  'about.version': 'バージョン',
  'about.links': 'リンク',
  'about.license': 'ライセンス',
  'about.thirdParty': 'サードパーティ製ソフトウェア',
  'about.disclaimer': 'Telegram および対応サイトとは提携していません。',

  // 通知の位置
  'toastPos.bottom-right': '右下',
  'toastPos.bottom-left': '左下',
  'toastPos.top-right': '右上',
  'toastPos.top-left': '左上',

  // 一般的な単語
  'common.auto': '自動',
  'common.on': 'オン',
  'common.off': 'オフ',
  'common.copy': 'コピー',
  'common.download': 'ダウンロード',
  'common.close': '閉じる',
});
