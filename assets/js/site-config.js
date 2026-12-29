/*
 * 모아툴 사이트 설정
 *
 * 배포·AdSense 연결 시 이 파일과 HTML의 사이트 주소를 바꿉니다.
 *  - siteUrl        : 사이트의 공개 주소(끝에 슬래시 없이). 예) "https://example.com"
 *  - adsenseClient  : AdSense 승인 후 받는 게시자 ID. 예) "ca-pub-1234567890123456"
 *  - adsenseSlots   : 광고 단위별 data-ad-slot 숫자 ID. 비워 두면 해당 자리는 표시되지 않습니다.
 *  - adsEnabled     : true 로 바꾸면 페이지의 광고 자리(.ad-slot)에 AdSense 광고가 붙습니다.
 *
 * 팁: `python3 scripts/configure.py --site-url https://example.com --adsense ca-pub-...`
 *     명령으로 사이트 주소와 게시자 ID를 한 번에 반영할 수 있습니다.
 */
window.SITE_CONFIG = {
  siteUrl: "https://phj1212ky.github.io",
  adsenseClient: "ca-pub-4272237842586103",
  adsenseSlots: {
    top: "",
    mid: "",
    bottom: ""
  },
  adsEnabled: false,
  // ---- 후원·제휴 설정 (monetization) ----
  // support.enabled: true 로 바꾸고 support.url 에 후원 링크를 넣으면
  //   도구 결과 화면 아래와 홈 하단에 후원 배너가 표시됩니다.
  //   예) Ko-fi: https://ko-fi.com/아이디 , Buy Me a Coffee: https://buymeacoffee.com/아이디
  //   카카오페이 송금코드 링크(국내·임시): https://qr.kakaopay.com/XXXX
  support: {
    enabled: false,
    url: "",
    label: "커피 한 잔 후원하기",
    note: "후원은 자발적인 응원이며, 도구 이용이나 광고와는 무관합니다."
  },
  // partners: 제휴(어필리에이트) 카드. 기본은 빈 배열(표시 안 됨).
  //   항목 예) { slot: "customs-calculator", title: "...", desc: "...", cta: "보러 가기",
  //             url: "https://...(제휴 링크)", badge: "", disclosure: "" }
  //   slot: 도구 폴더 이름("customs-calculator" | "fee-calculator" | "image-converter" | "char-counter" …)
  //         | "tools"(홈) | "*"(모든 자리)
  //         도구 25종 모두와 가이드 폴더 이름을 쓸 수 있고, "guides" 는 모든 가이드입니다.
  //   광고 표시("[광고] 이 링크로 구매하면 …")는 카드 위에 항상 붙습니다.
  //   disclosure 는 제휴사가 따로 요구하는 문구가 있을 때만 넣으면 그 아래에 추가됩니다.
  partnerTitle: "관련 상품 광고",
  partners: []
};
