# Share to Telegram

[English](README.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md) · [Português (Brasil)](README.pt-BR.md) · **中文（简体）** · [日本語](README.ja.md) · [한국어](README.ko.md) · [Polski](README.pl.md)

[![CI](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml/badge.svg)](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml)
[![Install](https://img.shields.io/badge/install-userscript-2ea44f)](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.13.2-blue)](CHANGELOG.md)

一个用户脚本，为 X (Twitter)、Reddit、VK、LinkedIn、Facebook、Instagram、YouTube、TikTok、Threads、Bluesky、Mastodon、Pinterest、Habr 和 Medium 的帖子添加 Telegram 分享按钮。一键即可发送带预览文字的链接、复制帖子文字，或把 PNG 截图——或帖子自带的图片——放入剪贴板，随时粘贴到任意 Telegram 聊天。

> **状态：** 早期版本（`0.1.0`）。选择器已根据保存的页面标记进行核对；部分网站的实时验证仍记录在 [TODO.md](TODO.md) 中，将在首次公开发布前完成。

## 截图

截图计划在首次公开发布时提供。拍摄清单见 [docs/screenshots/README.md](docs/screenshots/README.md)。

## 安装

1. 安装一个用户脚本管理器：[Tampermonkey](https://www.tampermonkey.net/)、[Violentmonkey](https://violentmonkey.github.io/) 或 [ScriptCat](https://scriptcat.org/)。Greasemonkey 为尽力支持。
2. 打开安装链接并在管理器中确认安装：

```text
https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js
```

3. 打开任意受支持的网站。每个帖子的操作控件旁会出现一个 Telegram 按钮；如果没有出现，请通过管理器中该脚本的菜单命令打开设置。

自动更新使用脚本的 `@updateURL` 和 `@downloadURL`，两者都指向 `main` 分支上的原始文件。

### 手动安装

1. 下载 [`socials-share-tg.user.js`](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js)。
2. 打开用户脚本管理器的控制面板并新建脚本。
3. 用下载的文件替换编辑器内容，保存并启用脚本。

## 支持的网站

脚本为每个主机解析一个适配器。只有当站点的适配器识别出页面时才会处理该站点；未匹配的主机不会被改动。

| 站点 | 主机 | 备注 |
|------|------|------|
| X (Twitter) | `x.com`、`twitter.com` | 帖子是 `article`；引用帖仍归属于外层帖子 |
| Reddit | `reddit.com` 及其子域 | 当前 `shreddit-post` 界面（开放的 shadow root）和旧版 Reddit |
| VK | `vk.com`、`vk.ru` 及其子域 | 桌面端的墙帖和动态流帖子，以及移动端标记 |
| LinkedIn | `linkedin.com` 及其子域 | 动态更新；“查看更多”的截断按显示状态截取 |
| Facebook | `facebook.com` 及其子域 | `role="article"` 帖子；类名经常变化 |
| Instagram | `instagram.com` 及其子域 | 动态帖子、永久链接和 reels |
| YouTube | `youtube.com` 及其子域 | 观看页和动态流卡片 |
| TikTok | `tiktok.com` 及其子域 | 视频页和动态流卡片；封面帧就是图片 |
| Threads | `threads.com`、`threads.net` | 帖子为 `article`；嵌套回复会被排除 |
| Bluesky | `bsky.app` | 动态流条目和帖子页 |
| Mastodon | 任意联邦实例 | 通过 `/@用户名` 页面、客户端外壳或 `generator` meta 标签检测；没有固定主机列表 |
| Pinterest | `pinterest.com` 及其子域 | Pin 卡片 |
| Habr | `habr.com` 及其子域 | 列表摘要和文章页 |
| Medium | `medium.com` 及其子域 | 0.1.0 仅支持 `medium.com`；暂不支持自定义发布域名 |
| Generic（可选） | 任意站点 | 启发式后备方案；默认关闭，可能把按钮放在错误位置 |

## 菜单功能

点击 Telegram 按钮会打开一个可用键盘操作的菜单。不适用于当前帖子的条目会被省略，任何操作都可以在设置中关闭。

| 序号 | 操作 | 可用条件 | 结果 |
|------|------|----------|------|
| 1 | 发送链接和文字 | 始终 | 用帖子 URL 和由分享模板生成的预览文字打开 Telegram |
| 2 | 仅发送链接 | 始终 | 用帖子 URL 打开 Telegram |
| 3 | 发送截图 | 始终 | 将帖子截取为 PNG 并写入剪贴板 |
| 4 | 发送图片 | 帖子至少有一张图片 | 获取第一张图片，转换为 PNG 并写入剪贴板 |
| 5 | 复制链接 | 始终 | 复制帖子 URL |
| 6 | 复制文字 | 帖子有文字 | 复制帖子文字，并裁剪到配置的长度 |

操作下方还有“设置”和“关于脚本”。四个发送操作（链接和文字、仅链接、截图和图片）右侧各有一个小眼睛按钮，仅在悬停或聚焦该行时显示：**“预览”** 提示和对话框会显示将要发送的确切内容——Telegram 中的消息与链接卡片，或准备好的图片——而不会发送或复制任何内容。

每个操作行还带有 1–9 的数字；菜单打开时按下数字即可立即执行该操作。键盘快捷键可以为屏幕中央附近的帖子打开同一个菜单（默认关闭，按键为 `Ctrl+S`，可在“设置 → 通用”中更改）：页面其余部分变暗，菜单在帖子旁边打开（页面只有一个帖子时居中打开）。

### “发送截图”是什么意思

帖子在浏览器本地通过 [`modern-screenshot`](https://github.com/qq15725/modern-screenshot) 进行栅格化。截图所需的所有图片都通过用户脚本管理器的请求 API 获取，以免 canvas 被“污染”。任何内容都不会被上传。

截图会被复制到剪贴板；Telegram **不会**自动打开。随后通知中会提供 **打开 Telegram** 按钮，由你自己把图片粘贴到聊天中。如果浏览器无法把图片写入剪贴板（管理器不支持、页面不安全或权限被拒绝），则会打开预览对话框，提供 **复制** 和 **下载** 按钮。

## 设置

设置由用户脚本管理器存储在 `sst_settings_v1` 下，并以 `localStorage` 作为后备。可通过管理器中该脚本的菜单命令，或分享菜单中的 **设置** / **关于脚本** 项打开面板。面板从右侧打开并推开页面，因此在对照页面查看设置时页面仍可使用；拖动其左边缘可调整宽度（默认 720 px，380–1200 px），面板使用界面设置中选择的主题：“自动”（默认）跟随设备系统，“浅色”和“深色”则固定主题。标签页按“常规”“发送”“系统”标题分组，每个页面以简短说明开头，“发送”标签页会预览发送到 Telegram 的消息，并可隐藏或重新排列分享菜单的每个项目（箭头或拖动）。面板编辑的是草稿；只有 **保存** 会写入更改并关闭面板；**取消**、关闭按钮或 Esc 会丢弃草稿。「网站」标签页为每个网站提供主页链接，可在不关闭面板的情况下在新标签页中打开。

| 键 | 默认值 | 说明 |
|----|--------|------|
| `language` | `auto` | `auto` 或 `en`、`ru`、`de`、`es`、`fr`、`pt-BR`、`zh-CN`、`ja`、`ko`、`pl` 之一 |
| `theme` | `auto` | `auto` 跟随操作系统；`light` 和 `dark` 固定界面主题 |
| `enabled` | `true` | 整个脚本的总开关 |
| `logging.enabled` | `false` | 诊断日志（`SST-####` 代码）；默认关闭 |
| `toasts.enabled` | `true` | 操作后显示简短通知 |
| `toasts.position` | `bottom-right` | `bottom-right`、`bottom-left`、`top-right` 或 `top-left` |
| `toasts.duration` | `4000` | 毫秒；`0` 表示通知保留到手动关闭（最多 120000） |
| `button.style` | `brand` | `brand`（Telegram 蓝）、`mono`（跟随站点文字颜色）或 `custom`（自定义颜色） |
| `button.customColor` | `#229ED9` | `custom` 样式使用的十六进制颜色 |
| `button.showTooltip` | `true` | 悬停和聚焦时显示提示 |
| `panel.width` | `720` | 所选面板宽度（CSS 像素，380–1200）；实际显示宽度上限为窗口的 65 % |
| `hotkey.enabled` | `false` | 用快捷键打开分享菜单 |
| `hotkey.combo` | `ctrl+s` | 记录的组合键；必须包含 Ctrl、Alt 或 Meta |
| `share.target` | `web` | `web` 打开 Telegram Web；`desktop` 打开 Telegram 桌面应用 |
| `share.textTemplate` | `{text}` | 令牌：`{text}`、`{title}`、`{author}`、`{handle}`、`{site}`；最多 500 个字符 |
| `share.textTrim` | `1000` | 帖子文字长度限制（字符，0–2000） |
| `share.actions.linkText` | `true` | 在菜单中显示“发送链接和文字” |
| `share.actions.linkOnly` | `true` | 在菜单中显示“仅发送链接” |
| `share.actions.screenshot` | `true` | 在菜单中显示“发送截图” |
| `share.actions.image` | `true` | 在菜单中显示“发送图片” |
| `share.actions.copyLink` | `true` | 在菜单中显示“复制链接” |
| `share.actions.copyText` | `true` | 在菜单中显示“复制文字” |
| `share.actions.settings` | `true` | 在菜单中显示“设置” |
| `share.actions.about` | `true` | 在菜单中显示“关于脚本” |
| `share.showHints` | `true` | 在菜单项下方显示简短说明 |
| `share.actionOrder` | 八个 id 加一个分隔线 | 菜单项顺序（含分隔线）；`separator` 项是可以添加、移动或删除的分隔线；未知 id 会被丢弃，缺失的菜单项追加到末尾 |
| `share.itemOptions` | `{}` | 按菜单项 id 或分隔线 id 保存的单项覆盖：`{ title, hint, showHint }`。缺少的键表示使用内置标题和描述；分隔线只接受标题，未知键会被丢弃 |
| `screenshot.scale` | `2` | 像素密度：`1` 或 `2`；输出宽度上限为 2160 px |
| `screenshot.maxHeight` | `4000` | 最大截取高度（像素，500–8000）；更高的帖子会按比例缩小以适应 |
| `screenshot.waitForImagesMs` | `3000` | 截图前等待帖子图片加载的时间（毫秒，0–10000） |
| `screenshot.sourceCaption` | `false` | 在截图下方绘制站点名称和帖子 URL |
| `screenshot.hideSiteChrome` | `true` | 截图期间隐藏导航、侧边栏和其他页面元素 |
| `sites.twitter` … `sites.medium` | `true` | 每个站点适配器一个开关 |
| `sites.generic` | `false` | 在脚本支持的站点内启用启发式后备方案 |

“备份”标签页会把同一条记录导出为 JSON、导入之前保存的文件（未知值回退到默认值），并在确认后重置所有内容。

## 隐私与权限

- **没有后端、没有遥测、没有账户。** 脚本没有服务器，不收集分析数据、标识符或浏览历史。
- **设置保留在本地。** 设置存放在用户脚本管理器的存储中（`GM_getValue` / `GM_setValue`），并以 `localStorage` 作为后备。脚本不会同步任何内容。
- **网络访问仅用于图片。** 唯一的请求是通过 `GM_xmlhttpRequest` 获取正在截取的帖子的图片，以及跳转到 Telegram 深链接。获取的图片会在内存中转换为 data URL，绝不会被上传。
- **需要 `@connect *`，因为帖子图片来自任意 CDN。** 代理只接受在所点击帖子中发现的绝对 `http:`/`https:` 图片 URL。它从不读取页面文字、Cookie、令牌、密码或站点存储，也从不执行获取的内容。
- **只有明确的菜单操作才会写入剪贴板。** 脚本不会读取剪贴板。
- **`@match` 列出支持的站点。** 脚本仅在带适配器的 14 个站点运行，另外还有 Mastodon（联邦式：通过 `/@用户名` 页面匹配，并用客户端外壳或 `meta[name="generator"]` 标签识别）。其他域名不会加载脚本。排除 `telegram.org`、`web.telegram.org` 以及脚本自身的 raw 地址。
- **注入的界面只显示标签和一个按钮。** 它不能被用来读取或窃取页面数据。

完整的数据处理说明和漏洞报告流程见 [SECURITY.md](SECURITY.md)。

## 免责声明

这是一个独立项目，**与 Telegram** 或任何受支持的网站**均无关联**。它不会自动发送消息：链接在 Telegram 中打开，图片被放入剪贴板供你自行粘贴。Telegram 和各网站名称是其各自所有者的商标。

## 开发

前置要求、在用户脚本管理器中的本地测试、逐站点 QA 矩阵和发布步骤见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。架构和适配器契约见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)；贡献规则见 [CONTRIBUTING.md](CONTRIBUTING.md)；产品设计见 [DESIGN.md](DESIGN.md)。

```bash
npm ci
npm test
npm run ci
```

要求：Node.js 22 或更高版本。

## 许可证

MIT — 见 [LICENSE](LICENSE)。第三方声明见 [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES)。
