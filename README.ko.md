# Share to Telegram

[English](README.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md) · [Português (Brasil)](README.pt-BR.md) · [中文（简体）](README.zh-CN.md) · [日本語](README.ja.md) · **한국어** · [Polski](README.pl.md)

[![CI](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml/badge.svg)](https://github.com/NemoKing1210/socials-share-tg/actions/workflows/ci.yml)
[![Install](https://img.shields.io/badge/install-userscript-2ea44f)](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.13.2-blue)](CHANGELOG.md)

X (Twitter), Reddit, VK, LinkedIn, Facebook, Instagram, YouTube, TikTok, Threads, Bluesky, Mastodon, Pinterest, Habr, Medium의 게시물에 Telegram 공유 버튼을 추가하는 유저스크립트입니다. 한 번의 클릭으로 미리보기 텍스트가 포함된 링크를 보내거나, 게시물 텍스트를 복사하거나, PNG 스크린샷 — 또는 게시물의 이미지 — 을 클립보드에 넣어 원하는 Telegram 채팅에 붙여넣을 수 있습니다.

> **상태:** 초기 버전(`0.1.0`). 선택자는 저장된 마크업으로 확인했습니다. 일부 사이트의 실시간 검증은 첫 공개 릴리스 전까지 [TODO.md](TODO.md)에 남아 있습니다.

## 스크린샷

스크린샷은 첫 공개 릴리스에 제공될 예정입니다. 촬영 체크리스트는 [docs/screenshots/README.md](docs/screenshots/README.md)에 있습니다.

## 설치

1. 유저스크립트 관리자를 설치합니다: [Tampermonkey](https://www.tampermonkey.net/), [Violentmonkey](https://violentmonkey.github.io/) 또는 [ScriptCat](https://scriptcat.org/). Greasemonkey는 가능한 범위에서 지원합니다.
2. 설치 URL을 열고 관리자에서 설치를 확인합니다:

```text
https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js
```

3. 지원되는 사이트를 엽니다. 각 게시물의 작업 컨트롤 옆에 Telegram 버튼이 나타납니다. 나타나지 않으면 관리자의 스크립트 메뉴 명령으로 설정을 여세요.

자동 업데이트는 스크립트의 `@updateURL`과 `@downloadURL`을 사용하며, 둘 다 `main` 브랜치의 원본 파일을 가리킵니다.

### 수동 설치

1. [`socials-share-tg.user.js`](https://raw.githubusercontent.com/NemoKing1210/socials-share-tg/main/socials-share-tg.user.js)를 다운로드합니다.
2. 유저스크립트 관리자 대시보드를 열고 새 스크립트를 만듭니다.
3. 편집기 내용을 다운로드한 파일로 바꾸고 저장한 뒤 스크립트를 활성화합니다.

## 지원 사이트

스크립트는 호스트마다 어댑터 하나를 해석합니다. 사이트는 해당 어댑터가 페이지를 인식할 때만 처리되며, 일치하지 않는 호스트는 건드리지 않습니다.

| 사이트 | 호스트 | 비고 |
|--------|--------|------|
| X (Twitter) | `x.com`, `twitter.com` | 게시물은 `article`입니다. 인용 게시물은 바깥 게시물에 그대로 속합니다 |
| Reddit | `reddit.com` 및 하위 도메인 | 현재 `shreddit-post` UI(열린 shadow root)와 구 Reddit |
| VK | `vk.com`, `vk.ru` 및 하위 도메인 | 데스크톱 담벼락/피드 게시물과 모바일 마크업 |
| LinkedIn | `linkedin.com` 및 하위 도메인 | 피드 업데이트. "더 보기" 잘림은 표시된 그대로 캡처합니다 |
| Facebook | `facebook.com` 및 하위 도메인 | `role="article"` 게시물. 클래스 이름이 자주 바뀝니다 |
| Instagram | `instagram.com` 및 하위 도메인 | 피드 게시물, 고유 링크, 릴스 |
| YouTube | `youtube.com` 및 하위 도메인 | 시청 페이지와 피드 카드 |
| TikTok | `tiktok.com` 및 하위 도메인 | 동영상 페이지와 피드 카드. 포스터 프레임이 이미지입니다 |
| Threads | `threads.com`, `threads.net` | 게시물은 `article`입니다. 중첩된 답글은 제외됩니다 |
| Bluesky | `bsky.app` | 피드 항목과 게시물 페이지 |
| Mastodon | 모든 연합 인스턴스 | `/@사용자명` 페이지와 클라이언트 셸 또는 `generator` 메타 태그로 감지합니다. 고정 호스트 목록은 없습니다 |
| Pinterest | `pinterest.com` 및 하위 도메인 | 핀 카드 |
| Habr | `habr.com` 및 하위 도메인 | 목록 요약과 문서 페이지 |
| Medium | `medium.com` 및 하위 도메인 | 0.1.0에서는 `medium.com`만 지원합니다. 사용자 지정 발행 도메인은 아직 지원하지 않습니다 |
| Generic(선택) | 모든 사이트 | 휴리스틱 대체 수단입니다. 기본적으로 꺼져 있으며 버튼이 잘못된 위치에 놓일 수 있습니다 |

## 메뉴가 하는 일

Telegram 버튼을 클릭하면 키보드로 조작할 수 있는 메뉴가 열립니다. 현재 게시물에 적용할 수 없는 항목은 생략되며, 모든 작업은 설정에서 끌 수 있습니다.

| # | 작업 | 사용 가능 조건 | 결과 |
|---|------|----------------|------|
| 1 | 링크와 텍스트 보내기 | 항상 | 게시물 URL과 공유 템플릿으로 만든 미리보기 텍스트로 Telegram을 엽니다 |
| 2 | 링크만 보내기 | 항상 | 게시물 URL로 Telegram을 엽니다 |
| 3 | 스크린샷 보내기 | 항상 | 게시물을 PNG로 캡처해 클립보드에 씁니다 |
| 4 | 이미지 보내기 | 게시물에 이미지가 하나 이상 있음 | 첫 번째 이미지를 가져와 PNG로 변환해 클립보드에 씁니다 |
| 5 | 링크 복사 | 항상 | 게시물 URL을 복사합니다 |
| 6 | 텍스트 복사 | 게시물에 텍스트가 있음 | 게시물 텍스트를 설정된 한도까지 잘라 복사합니다 |

작업 아래에는 설정과 스크립트 정보가 있습니다. 네 가지 전송 작업(링크와 텍스트, 링크만, 스크린샷, 이미지)의 행 오른쪽에는 행에 마우스를 올리거나 포커스할 때 나타나는 작은 눈 모양 버튼이 있습니다. **“미리보기”** 툴팁과 대화상자에서 전송될 내용 그대로 — Telegram 메시지와 링크 카드 또는 준비된 이미지 — 를 확인할 수 있으며, 아무것도 보내거나 복사하지 않습니다.

각 작업 행에는 1–9 숫자가 표시되며, 메뉴가 열린 상태에서 숫자를 누르면 해당 작업이 바로 실행됩니다. 키보드 단축키로 화면 중앙에 가장 가까운 게시물의 같은 메뉴를 열 수 있습니다(기본적으로 꺼짐, `Ctrl+S`, 설정 → 일반에서 변경 가능). 페이지의 나머지 부분이 어두워지고 메뉴는 게시물 옆에 열립니다(페이지에 게시물이 하나뿐이면 화면 중앙에 열립니다).

### "스크린샷 보내기"의 의미

게시물은 브라우저 안에서 로컬로 [`modern-screenshot`](https://github.com/qq15725/modern-screenshot)을 사용해 래스터화됩니다. 캡처에 필요한 모든 이미지는 canvas가 "오염"되지 않도록 유저스크립트 관리자의 요청 API를 통해 가져옵니다. 어디에도 업로드되지 않습니다.

스크린샷은 클립보드에 복사됩니다. Telegram은 자동으로 열리지 **않습니다**. 이후 알림에서 **Telegram 열기** 버튼을 제공하며, 사용자가 직접 이미지를 채팅에 붙여넣습니다. 브라우저가 이미지를 클립보드에 쓸 수 없으면(지원되지 않는 관리자, 안전하지 않은 페이지 또는 권한 거부) 대신 **복사** 와 **다운로드** 버튼이 있는 미리보기 대화상자가 열립니다.

## 설정

설정은 유저스크립트 관리자가 `sst_settings_v1` 아래에 저장하며 `localStorage`를 대체 수단으로 사용합니다. 패널은 관리자의 스크립트 메뉴 명령 또는 공유 메뉴의 **설정** / **스크립트 정보** 항목에서 엽니다. 오른쪽에서 열려 페이지를 밀어내므로 설정과 페이지를 비교하면서 페이지를 계속 사용할 수 있습니다. 왼쪽 가장자리를 끌어 너비를 조절하며(기본 720 px, 380–1200 px), 인터페이스 설정에서 선택한 테마를 따릅니다. “자동”(기본)은 기기 시스템을 따르고, “라이트”와 “다크”는 테마를 고정합니다. 탭은 일반, 게시, 시스템 제목 아래로 묶여 있고, 각 페이지는 짧은 설명으로 시작하며, 게시 탭은 Telegram으로 보낼 메시지를 미리 보여 주고 공유 메뉴의 모든 항목을 숨기거나 순서를 바꿀 수 있습니다(화살표 또는 드래그). 패널은 초안을 편집하며, **저장** 만 변경 사항을 기록하고 패널을 닫습니다. **취소**, 닫기 버튼 또는 Esc 를 누르면 초안이 버려집니다. 사이트 탭의 각 사이트에는 홈페이지 링크가 있어 패널을 닫지 않고 새 탭에서 열 수 있습니다.

| 키 | 기본값 | 비고 |
|----|--------|------|
| `language` | `auto` | `auto` 또는 `en`, `ru`, `de`, `es`, `fr`, `pt-BR`, `zh-CN`, `ja`, `ko`, `pl` 중 하나 |
| `theme` | `auto` | `auto`는 운영 체제를 따르고, `light`와 `dark`는 인터페이스 테마를 고정합니다 |
| `enabled` | `true` | 전체 스크립트의 마스터 스위치 |
| `logging.enabled` | `false` | 진단 로그(`SST-####` 코드). 기본적으로 꺼짐 |
| `toasts.enabled` | `true` | 작업 후 짧은 알림 표시 |
| `toasts.position` | `bottom-right` | `bottom-right`, `bottom-left`, `top-right` 또는 `top-left` |
| `toasts.duration` | `4000` | 밀리초. `0`은 닫을 때까지 알림 유지(최대 120000) |
| `button.style` | `brand` | `brand`(Telegram 파란색), `mono`(사이트 글자색) 또는 `custom`(선택한 색) |
| `button.customColor` | `#229ED9` | `custom` 스타일에서 쓰는 16진수 색 |
| `button.showTooltip` | `true` | 호버 및 포커스 시 툴팁 |
| `panel.width` | `720` | CSS 픽셀 단위의 선택한 패널 너비(380–1200). 표시 너비는 창의 65 %로 제한됩니다 |
| `hotkey.enabled` | `false` | 단축키로 공유 메뉴 열기 |
| `hotkey.combo` | `ctrl+s` | 기록된 조합. Ctrl, Alt 또는 Meta가 포함되어야 합니다 |
| `share.target` | `web` | `web`은 Telegram Web을 엽니다. `desktop`은 Telegram 데스크톱 앱을 엽니다 |
| `share.textTemplate` | `{text}` | 토큰: `{text}`, `{title}`, `{author}`, `{handle}`, `{site}`. 최대 500자 |
| `share.textTrim` | `1000` | 게시물 텍스트 한도(문자, 0–2000) |
| `share.actions.linkText` | `true` | 메뉴에 "링크와 텍스트 보내기" 표시 |
| `share.actions.linkOnly` | `true` | 메뉴에 "링크만 보내기" 표시 |
| `share.actions.screenshot` | `true` | 메뉴에 "스크린샷 보내기" 표시 |
| `share.actions.image` | `true` | 메뉴에 "이미지 보내기" 표시 |
| `share.actions.copyLink` | `true` | 메뉴에 "링크 복사" 표시 |
| `share.actions.copyText` | `true` | 메뉴에 "텍스트 복사" 표시 |
| `share.actions.settings` | `true` | 메뉴에 "설정" 표시 |
| `share.actions.about` | `true` | 메뉴에 "스크립트 정보" 표시 |
| `share.showHints` | `true` | 메뉴 항목 아래에 짧은 설명 표시 |
| `share.actionOrder` | 여덟 개 id와 구분선 하나 | 구분선을 포함한 메뉴 항목 순서. `separator` 항목은 추가·이동·삭제할 수 있는 구분선입니다. 알 수 없는 id는 버려지고 누락된 항목은 끝에 추가됩니다 |
| `share.itemOptions` | `{}` | 액션 id 또는 구분선 id를 키로 하는 항목별 재정의: `{ title, hint, showHint }`. 키가 없으면 기본 제목과 설명을 사용하고, 구분선은 제목만 허용하며 알 수 없는 키는 버려집니다 |
| `screenshot.scale` | `2` | 픽셀 밀도: `1` 또는 `2`. 출력 너비는 2160 px로 제한 |
| `screenshot.maxHeight` | `4000` | 최대 캡처 높이(픽셀, 500–8000). 더 높은 게시물은 맞게 축소됨 |
| `screenshot.waitForImagesMs` | `3000` | 캡처 전 게시물 이미지를 기다리는 시간(밀리초, 0–10000) |
| `screenshot.sourceCaption` | `false` | 스크린샷 아래에 사이트 이름과 게시물 URL을 그리기 |
| `screenshot.hideSiteChrome` | `true` | 캡처 중 탐색, 사이드바 및 기타 페이지 요소 숨기기 |
| `sites.twitter` … `sites.medium` | `true` | 사이트 어댑터마다 하나의 스위치 |
| `sites.generic` | `false` | 스크립트가 동작하는 사이트 내에서 휴리스틱 대체 수단 활성화 |

"백업" 탭은 같은 레코드를 JSON으로 내보내고, 이전에 저장한 파일을 가져오며(알 수 없는 값은 기본값으로 대체), 확인 후 모든 것을 재설정합니다.

## 개인스크립트 정보 보호 및 권한

- **백엔드, 원격 측정, 계정이 없습니다.** 스크립트에는 서버가 없으며 분석, 식별자 또는 탐색 기록을 수집하지 않습니다.
- **설정은 로컬에 남습니다.** 유저스크립트 관리자의 저장소(`GM_getValue` / `GM_setValue`)에 보관되고 `localStorage`가 대체 수단입니다. 스크립트는 아무것도 동기화하지 않습니다.
- **네트워크 접근은 이미지로 제한됩니다.** 유일한 요청은 캡처하는 게시물의 이미지를 `GM_xmlhttpRequest`로 가져오는 것과 Telegram 딥 링크로 이동하는 것입니다. 가져온 이미지는 메모리에서 data URL로 변환되며 절대 업로드되지 않습니다.
- **`@connect *`가 필요한 이유는 게시물 이미지가 임의의 CDN에서 오기 때문입니다.** 프록시는 클릭한 게시물에서 발견된 절대 `http:`/`https:` 이미지 URL만 허용합니다. 페이지 텍스트, 쿠키, 토큰, 비밀번호 또는 사이트 저장소를 읽지 않으며 가져온 콘텐츠를 실행하지도 않습니다.
- **클립보드 쓰기는 명시적인 메뉴 작업에서만 발생합니다.** 스크립트는 클립보드를 읽지 않습니다.
- **`@match` 는 지원 사이트를 나열합니다.** 스크립트는 어댑터가 있는 14개 사이트와 Mastodon(연합형: `/@사용자명` 페이지로 일치하고 클라이언트 셸 또는 `meta[name="generator"]` 태그로 판별)에서만 실행됩니다. 그 외 호스트에서는 로드되지 않습니다. `telegram.org`, `web.telegram.org`, 스크립트 자체의 raw URL은 제외됩니다.
- **주입된 UI는 라벨과 버튼만 표시합니다.** 페이지 데이터를 읽거나 유출하는 데 사용할 수 없습니다.

전체 데이터 처리 설명과 취약점 보고 절차는 [SECURITY.md](SECURITY.md)에 있습니다.

## 면책 고지

이 프로젝트는 독립적입니다. **Telegram** 또는 지원되는 어떤 사이트와도**제휴하지 않습니다**. 메시지를 자동으로 보내지 않습니다. 링크는 Telegram에서 열리고 이미지는 사용자가 붙여넣도록 클립보드에 놓입니다. Telegram과 각 사이트 이름은 해당 소유자의 상표입니다.

## 개발

사전 요구 사항, 유저스크립트 관리자에서의 로컬 테스트, 사이트별 QA 매트릭스 및 릴리스 단계는 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)에 있습니다. 아키텍처와 어댑터 계약은 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), 기여 규칙은 [CONTRIBUTING.md](CONTRIBUTING.md), 제품 설계는 [DESIGN.md](DESIGN.md)에 있습니다.

```bash
npm ci
npm test
npm run ci
```

요구 사항: Node.js 22 이상.

## 라이선스

MIT — [LICENSE](LICENSE)를 참고하세요. 타사 고지는 [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES)에 있습니다.
