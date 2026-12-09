# Share to Telegram

[English](README.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md) · [Português (Brasil)](README.pt-BR.md) · [中文（简体）](README.zh-CN.md) · **日本語** · [한국어](README.ko.md) · [Polski](README.pl.md)

[![CI](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml/badge.svg)](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml)
[![Install](https://img.shields.io/badge/install-userscript-2ea44f)](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.13.2-blue)](CHANGELOG.md)

X (Twitter)、Reddit、VK、LinkedIn、Facebook、Instagram、YouTube、TikTok、Threads、Bluesky、Mastodon、Pinterest、Habr、Medium の投稿に Telegram 共有ボタンを追加するユーザースクリプトです。ワンクリックでプレビューテキスト付きのリンクを送信したり、投稿テキストをコピーしたり、PNG スクリーンショット — または投稿の画像 — をクリップボードに入れて、任意の Telegram チャットに貼り付けられます。

> **状態:** 早期バージョン（`0.1.0`）。セレクターは保存されたマークアップで確認済みです。一部サイトのライブ検証は初回公開リリース前に [TODO.md](TODO.md) で追跡されています。

## スクリーンショット

スクリーンショットは初回公開リリースで提供予定です。撮影チェックリストは [docs/screenshots/README.md](docs/screenshots/README.md) にあります。

## インストール

1. ユーザースクリプトマネージャーをインストールします: [Tampermonkey](https://www.tampermonkey.net/)、[Violentmonkey](https://violentmonkey.github.io/)、[ScriptCat](https://scriptcat.org/)。Greasemonkey は可能な範囲で対応します。
2. インストール URL を開き、マネージャーでインストールを確認します:

```text
https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js
```

3. 対応サイトを開きます。各投稿のアクションコントロールの隣に Telegram ボタンが表示されます。表示されない場合は、マネージャーのスクリプトメニューコマンドから設定を開いてください。

自動更新はスクリプトの `@updateURL` と `@downloadURL` を使用し、どちらも `main` ブランチの raw ファイルを指します。

### 手動インストール

1. [`socials-share-tg.user.js`](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js) をダウンロードします。
2. ユーザースクリプトマネージャーのダッシュボードを開き、新しいスクリプトを作成します。
3. エディターの内容をダウンロードしたファイルで置き換え、保存してスクリプトを有効にします。

## 対応サイト

スクリプトはホストごとに 1 つのアダプターを解決します。サイトはそのアダプターがページを認識した場合にのみ処理され、一致しないホストは変更されません。

| サイト | ホスト | 備考 |
|--------|--------|------|
| X (Twitter) | `x.com`、`twitter.com` | 投稿は `article`。引用投稿は外側の投稿に属したまま |
| Reddit | `reddit.com` とそのサブドメイン | 現在の `shreddit-post` UI（オープンな shadow root）と旧 Reddit |
| VK | `vk.com`、`vk.ru` とそのサブドメイン | デスクトップのウォール投稿・フィード投稿、およびモバイル用マークアップ |
| LinkedIn | `linkedin.com` とそのサブドメイン | フィードの更新。「もっと見る」の切り詰めは表示どおりに撮影 |
| Facebook | `facebook.com` とそのサブドメイン | `role="article"` の投稿。クラス名の変更が多い |
| Instagram | `instagram.com` とそのサブドメイン | フィード投稿、パーマリンク、リール |
| YouTube | `youtube.com` とそのサブドメイン | 視聴ページとフィードカード |
| TikTok | `tiktok.com` とそのサブドメイン | 動画ページとフィードカード。ポスター画像を画像として使用 |
| Threads | `threads.com`、`threads.net` | 投稿は `article`。ネストした返信は除外 |
| Bluesky | `bsky.app` | フィード項目と投稿ページ |
| Mastodon | 任意の連合インスタンス | `/@ユーザー名` ページとクライアントシェル、または `generator` meta タグで検出。固定ホスト一覧なし |
| Pinterest | `pinterest.com` とそのサブドメイン | ピンカード |
| Habr | `habr.com` とそのサブドメイン | 一覧の抜粋と記事ページ |
| Medium | `medium.com` とそのサブドメイン | 0.1.0 では `medium.com` のみ。カスタム公開ドメインは未対応 |
| Generic（任意） | 任意のサイト | ヒューリスティックなフォールバック。既定でオフ、ボタン位置がずれる場合あり |

## メニューの動作

Telegram ボタンをクリックすると、キーボード操作可能なメニューが開きます。現在の投稿に該当しない項目は省略され、各アクションは設定でオフにできます。

| # | アクション | 利用可能な条件 | 結果 |
|---|------------|----------------|------|
| 1 | リンクとテキストを送信 | 常に | 投稿 URL と共有テンプレートから作ったプレビューテキストで Telegram を開く |
| 2 | リンクのみ送信 | 常に | 投稿 URL で Telegram を開く |
| 3 | スクリーンショットを送信 | 常に | 投稿を PNG として撮影し、クリップボードに書き込む |
| 4 | 画像を送信 | 投稿に画像が 1 枚以上ある | 最初の画像を取得して PNG に変換し、クリップボードに書き込む |
| 5 | リンクをコピー | 常に | 投稿 URL をコピーする |
| 6 | テキストをコピー | 投稿にテキストがある | 投稿テキストを設定された上限まで切り詰めてコピーする |

アクションの下には「設定」と「スクリプトについて」があります。4 つの送信アクション（リンクとテキスト、リンクのみ、スクリーンショット、画像）の行の右側には、行にカーソルを合わせるかフォーカスすると表示される小さな目のボタンがあります。**「プレビュー」** のツールチップとダイアログで、送信される内容そのもの（Telegram のメッセージとリンクカード、または準備された画像）を確認できます。何も送信・コピーされません。

各アクション行には 1～9 の数字も表示され、メニューを開いているときにその数字を押すとすぐに実行できます。キーボードショートカットを使うと、画面中央に最も近い投稿の同じメニューを開けます（既定ではオフ、`Ctrl+S`、設定 → 一般で変更可能）。ページの他の部分は暗くなり、メニューは投稿の横に表示されます（ページに投稿が 1 つだけの場合は画面中央に表示されます）。

### 「スクリーンショットを送信」の意味

投稿はブラウザー内でローカルに [`modern-screenshot`](https://github.com/qq15725/modern-screenshot) でラスタライズされます。撮影に必要なすべての画像は、canvas が「汚染」されないよう、ユーザースクリプトマネージャーのリクエスト API 経由で取得されます。どこにもアップロードされません。

スクリーンショットはクリップボードにコピーされます。Telegram は自動では開きません。その後、通知に **Telegram を開く** ボタンが表示されるので、自分で画像をチャットに貼り付けます。ブラウザーが画像をクリップボードに書き込めない場合（マネージャー非対応、安全でないページ、権限拒否）、代わりに **コピー** と **ダウンロード** ボタンを備えたプレビューダイアログが開きます。

## 設定

設定はユーザースクリプトマネージャーによって `sst_settings_v1` に保存され、`localStorage` がフォールバックです。パネルはマネージャーのスクリプトメニューコマンド、または共有メニューの **設定** / **スクリプトについて** から開きます。右側に開いてページを押しのけるため、設定とページを見比べながらページを使えます。左端をドラッグして幅を変えられ（既定 720 px、380〜1200 px）、インターフェース設定で選んだテーマに従います。「自動」（既定）はデバイスのシステムに合わせ、「ライト」「ダーク」は固定します。タブは「一般」「公開」「システム」の見出しでグループ化され、各ページは短い説明から始まり、「公開」タブでは Telegram に送られるメッセージのプレビューを表示し、共有メニューの各項目を非表示にしたり並べ替えたりできます（矢印またはドラッグ）。パネルは下書きを編集し、**保存** だけが変更を書き込んでパネルを閉じます。**キャンセル**、閉じるボタン、または Esc で下書きは破棄されます。「サイト」タブでは各サイトのホームページへのリンクがあり、パネルを閉じずに新しいタブで開けます。

| キー | 既定値 | 備考 |
|------|--------|------|
| `language` | `auto` | `auto` または `en`、`ru`、`de`、`es`、`fr`、`pt-BR`、`zh-CN`、`ja`、`ko`、`pl` のいずれか |
| `theme` | `auto` | `auto` は OS に従い、`light` と `dark` はインターフェースのテーマを固定します |
| `enabled` | `true` | スクリプト全体のマスタースイッチ |
| `logging.enabled` | `false` | 診断ログ（`SST-####` コード）。既定でオフ |
| `toasts.enabled` | `true` | アクション後に短い通知を表示する |
| `toasts.position` | `bottom-right` | `bottom-right`、`bottom-left`、`top-right`、`top-left` |
| `toasts.duration` | `4000` | ミリ秒。`0` は閉じるまで通知を残す（最大 120000） |
| `button.style` | `brand` | `brand`（Telegram ブルー）、`mono`（サイトの文字色）、`custom`（選択した色） |
| `button.customColor` | `#229ED9` | `custom` スタイルで使う 16 進カラー |
| `button.showTooltip` | `true` | ホバーとフォーカス時のツールチップ |
| `panel.width` | `720` | CSS ピクセル単位の選択したパネル幅（380〜1200）。表示幅はウィンドウの 65 % で上限されます |
| `hotkey.enabled` | `false` | 共有メニューをショートカットで開く |
| `hotkey.combo` | `ctrl+s` | 記録した組み合わせ。Ctrl、Alt、Meta のいずれかを含む必要があります |
| `share.target` | `web` | `web` は Telegram Web を開く。`desktop` は Telegram デスクトップアプリを開く |
| `share.textTemplate` | `{text}` | トークン: `{text}`、`{title}`、`{author}`、`{handle}`、`{site}`。最大 500 文字 |
| `share.textTrim` | `1000` | 投稿テキストの文字数上限（0–2000） |
| `share.actions.linkText` | `true` | メニューに「リンクとテキストを送信」を表示 |
| `share.actions.linkOnly` | `true` | メニューに「リンクのみ送信」を表示 |
| `share.actions.screenshot` | `true` | メニューに「スクリーンショットを送信」を表示 |
| `share.actions.image` | `true` | メニューに「画像を送信」を表示 |
| `share.actions.copyLink` | `true` | メニューに「リンクをコピー」を表示 |
| `share.actions.copyText` | `true` | メニューに「テキストをコピー」を表示 |
| `share.actions.settings` | `true` | メニューに「設定」を表示 |
| `share.actions.about` | `true` | メニューに「スクリプトについて」を表示 |
| `share.showHints` | `true` | メニュー項目の下に短い説明を表示 |
| `share.actionOrder` | 八つの id と区切り線一つ | メニュー項目の順序（区切り線を含む）。`separator` は追加・移動・削除できる区切り線です。不明な id は破棄され、不足分は末尾に追加されます |
| `share.itemOptions` | `{}` | アクション id または区切り線 id をキーにした項目ごとの上書き：`{ title, hint, showHint }`。キーがない項目は組み込みのタイトルと説明を使い、区切り線はタイトルのみ、不明なキーは破棄されます |
| `screenshot.scale` | `2` | ピクセル密度: `1` または `2`。出力幅は 2160 px に制限 |
| `screenshot.maxHeight` | `4000` | 最大撮影高さ（ピクセル、500–8000）。より高い投稿は縮小して収める |
| `screenshot.waitForImagesMs` | `3000` | 撮影前に投稿画像を待つ時間（ミリ秒、0–10000） |
| `screenshot.sourceCaption` | `false` | スクリーンショットの下にサイト名と投稿 URL を描画する |
| `screenshot.hideSiteChrome` | `true` | 撮影中にナビゲーション、サイドバー、その他のページ要素を隠す |
| `sites.twitter` … `sites.medium` | `true` | サイトアダプターごとに 1 つのスイッチ |
| `sites.generic` | `false` | スクリプトが動作するサイト内でヒューリスティックなフォールバックを有効にする |

「バックアップ」タブは同じレコードを JSON としてエクスポートし、以前保存したファイルをインポートし（不明な値は既定値にフォールバック）、確認後にすべてをリセットします。

## プライバシーと権限

- **バックエンド、テレメトリー、アカウントはありません。** スクリプトにサーバーはなく、分析データ、識別子、閲覧履歴を収集しません。
- **設定はローカルに残ります。** ユーザースクリプトマネージャーのストレージ（`GM_getValue` / `GM_setValue`）に保存され、`localStorage` がフォールバックです。スクリプトは何も同期しません。
- **ネットワークアクセスは画像に限定されます。** 唯一のリクエストは、撮影する投稿の画像を `GM_xmlhttpRequest` で取得することと、Telegram ディープリンクへの遷移です。取得した画像はメモリ内で data URL に変換され、決してアップロードされません。
- **`@connect *` が必要な理由は、投稿画像が任意の CDN から来るためです。** プロキシは、クリックした投稿で見つかった絶対 `http:`/`https:` 画像 URL のみを受け入れます。ページのテキスト、Cookie、トークン、パスワード、サイトストレージを読むことはなく、取得した内容を実行することもありません。
- **クリップボードへの書き込みは、明示的なメニュー操作のときだけ行われます。** スクリプトはクリップボードを読みません。
- **`@match` は対応サイトを列挙します。** スクリプトはアダプターのある 14 サイトと Mastodon（連合型：`/@ユーザー名` ページで一致し、クライアントシェルまたは `meta[name="generator"]` タグで判定）でのみ動作します。それ以外のホストでは読み込まれません。`telegram.org`、`web.telegram.org`、スクリプト自身の raw URL は除外します。
- **注入される UI はラベルとボタンだけを表示します。** ページデータの読み取りや持ち出しには使えません。

データ処理の完全な説明と脆弱性の報告手順は [SECURITY.md](SECURITY.md) にあります。

## 免責事項

これは独立したプロジェクトです。**Telegram** や対応サイトのいずれとも**提携していません**。メッセージを自動送信することはありません。リンクは Telegram で開かれ、画像はあなたが貼り付けるためにクリップボードへ置かれます。Telegram および各サイト名は、それぞれの所有者の商標です。

## 開発

前提条件、ユーザースクリプトマネージャーでのローカルテスト、サイト別 QA マトリックス、リリース手順は [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) にあります。アーキテクチャとアダプター契約は [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)、貢献ルールは [CONTRIBUTING.md](CONTRIBUTING.md)、製品設計は [DESIGN.md](DESIGN.md) にあります。

```bash
npm ci
npm test
npm run ci
```

要件: Node.js 22 以上。

## ライセンス

MIT — [LICENSE](LICENSE) を参照してください。第三者に関する通知は [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES) にあります。
