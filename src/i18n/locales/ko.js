/**
 * Korean translations (machine-translated first pass). Keys mirror `en.js`.
 */
export default Object.freeze({
  // 공유 메뉴
  'menu.share': 'Telegram으로 보내기',
  'menu.linkText': '링크와 텍스트 보내기',
  'menu.linkOnly': '링크만 보내기',
  'menu.screenshot': '스크린샷 보내기',
  'menu.image': '이미지 보내기',
  'menu.copyLink': '링크 복사',
  'menu.copyText': '텍스트 복사',
  'menu.settings': '설정',
  'menu.about': '정보',
  'menu.screenshotHint': '게시물이 이미지로 저장됩니다',
  'menu.imageHint': '보낼 게시물 이미지를 하나 선택하세요',

  // 알림
  'toast.copied': '{what} 복사됨',
  'toast.screenshotCopied': '스크린샷 복사됨',
  'toast.imageCopied': '이미지 {index}/{total} 복사됨',
  'toast.shareBlocked': '브라우저가 공유를 차단했습니다 — 대신 링크를 복사하세요',
  'toast.openTelegram': '전송을 완료하려면 Telegram을 여세요',
  'toast.saved': '설정이 저장되었습니다',
  'toast.imported': '설정을 가져왔습니다',
  'toast.importFailed': '설정을 가져올 수 없습니다',
  'toast.resetDone': '설정이 기본값으로 초기화되었습니다',
  'toast.captureFailed': '게시물을 캡처할 수 없습니다',
  'toast.captureFailedHint': '게시물이 보이도록 스크롤한 후 다시 시도하세요',
  'toast.imageFailed': '이미지를 불러올 수 없습니다',
  'toast.noMedia': '이 게시물에는 이미지가 없습니다',

  // 공유 버튼
  'button.label': '공유',
  'button.tooltip': 'Telegram으로 보내기',

  // 설정 창
  'settings.title': '설정',
  'settings.save': '저장',
  'settings.cancel': '취소',
  'settings.reset': '초기화',
  'settings.search': '설정 검색',
  'settings.close': "닫기",
  'settings.width': '패널 너비(px)',
  'settings.widthHint': '패널 왼쪽 가장자리를 끌거나 {min}에서 {max} 사이의 값을 입력하세요',
  'settings.resize': '설정 패널 너비 조정',
  'settings.searchEmpty': '결과 없음',
  'settings.saved': '저장됨',
  'settings.confirmReset': '모든 설정을 초기화할까요?',
  'settings.confirmResetDesc': '모든 옵션이 기본값으로 돌아갑니다. 이 작업은 되돌릴 수 없습니다.',

  // 설정 탭 그룹
  'group.main': '일반',
  'group.publishing': '게시',
  'group.system': '시스템',

  // 설정 탭
  'tab.general': '일반',
  'tab.general.desc': '확장 프로그램 활성화 및 언어 선택',
  'tab.sites': '사이트',
  'tab.sites.desc': '공유 버튼이 표시되는 사이트',
  'tab.sharing': '공유',
  'tab.sharing.desc': '게시물을 어디로 어떻게 보낼지',
  'tab.screenshot': '스크린샷',
  'tab.screenshot.desc': '스크린샷 촬영 방식',
  'tab.backup': '백업',
  'tab.backup.desc': '설정 내보내기, 가져오기 또는 초기화',
  'tab.about': '정보',
  'tab.about.desc': '버전, 링크 및 라이선스',

  // 일반 설정
  'general.enabled': '확장 프로그램 활성화',
  'general.enabledDesc': '지원되는 사이트에 공유 버튼 표시',
  'general.language': '언어',
  'general.languageDesc': '인터페이스 언어입니다. “자동”은 브라우저를 따릅니다.',
  'general.logging': '진단 로그',
  'general.loggingDesc': '버그 보고용 진단 코드(SST-####)를 기록합니다',
  'general.toasts': '알림',
  'general.toastsDesc': '작업 후 짧은 메시지 표시',
  'general.toastPosition': '알림 위치',
  'general.toastDuration': '알림 지속 시간(ms)',
  'general.buttonStyle': '버튼 스타일',
  'general.buttonStyleBrand': '브랜드',
  'general.buttonStyleMono': '모노크롬',

  // 사이트
  'sites.desc': '공유 버튼이 표시되는 사이트',
  'sites.generic': '일반 모드',
  'sites.genericDesc': '전용 어댑터 없이도 모든 사이트에 버튼 표시',
  'sites.genericWarning': '일반 모드에서는 버튼이 잘못된 위치에 나타날 수 있습니다.',
  'sites.diagnose': '진단',
  'sites.diagnoseDesc': '이 페이지에서 사이트 어댑터가 작동하는지 확인',
  'sites.diagnosed': '사이트: {site}; 발견된 게시물: {posts}; 마운트됨: {mounted}',
  'sites.noAdapter': '이 사이트에 대한 어댑터가 없습니다',

  // 공유
  'share.target': 'Telegram 대상',
  'share.targetDesc': '공유 링크가 열리는 위치',
  'share.targetWeb': 'Telegram Web',
  'share.targetDesktop': '데스크톱 앱',
  'share.template': '텍스트 템플릿',
  'share.templateDesc': 'Telegram으로 보낼 텍스트입니다. {text}는 게시물 텍스트로 바뀝니다.',
  'share.templateHint': '사용 가능: {text}, {title}, {author}, {handle}, {site}',
  'share.preview': '미리보기',
  'share.previewChat': 'Telegram 미리보기',
  'share.previewSample': '메시지가 Telegram에서 이렇게 표시됩니다.',
  'share.trim': '게시물 텍스트 제한(문자)',
  'share.trimDesc': '더 긴 텍스트는 이 길이로 잘립니다',
  'share.actions': '메뉴 작업',
  'share.actionsDesc': '공유 메뉴에 표시할 항목',
  'share.action.linkText': '링크와 텍스트',
  'share.action.linkOnly': '링크만',
  'share.action.screenshot': '스크린샷',
  'share.action.image': '이미지',
  'share.action.copyLink': '링크 복사',
  'share.action.copyText': '텍스트 복사',

  // 스크린샷
  'screenshot.scale': '배율',
  'screenshot.scaleDesc': '캡처 이미지의 픽셀 밀도',
  'screenshot.maxHeight': '최대 높이(px)',
  'screenshot.maxHeightDesc': '더 높은 게시물은 잘립니다',
  'screenshot.waitImages': '이미지 대기(ms)',
  'screenshot.waitImagesDesc': '캡처 전 게시물 이미지 로딩을 기다리는 시간',
  'screenshot.sourceCaption': '출처 캡션',
  'screenshot.sourceCaptionDesc': '스크린샷 아래에 사이트 이름과 URL 표시',
  'screenshot.captionText': '{site} — {url}',
  'screenshot.hideChrome': '사이트 요소 숨기기',
  'screenshot.hideChromeDesc': '캡처 중 탐색, 사이드바 및 기타 페이지 요소 숨기기',
  'screenshot.notes': '스크린샷은 선택한 배율로 촬영되며 최대 높이로 제한됩니다.',

  // 백업
  'backup.export': '설정 내보내기',
  'backup.exportDesc': '현재 설정을 JSON 파일로 저장',
  'backup.import': '설정 가져오기',
  'backup.importDesc': 'JSON 파일에서 설정 복원',
  'backup.importFailed': '이 파일은 올바른 설정 백업이 아닙니다',
  'backup.reset': '모든 설정 초기화',

  // 정보
  'about.version': '버전',
  'about.links': '링크',
  'about.license': '라이선스',
  'about.thirdParty': '타사 소프트웨어',
  'about.disclaimer': 'Telegram 및 지원되는 사이트와 제휴하지 않습니다.',

  // 알림 위치
  'toastPos.bottom-right': '오른쪽 아래',
  'toastPos.bottom-left': '왼쪽 아래',
  'toastPos.top-right': '오른쪽 위',
  'toastPos.top-left': '왼쪽 위',

  // 일반 단어
  'common.auto': '자동',
  'common.on': '켜기',
  'common.off': '끄기',
  'common.copy': '복사',
  'common.download': '다운로드',
  'common.close': '닫기',
});
