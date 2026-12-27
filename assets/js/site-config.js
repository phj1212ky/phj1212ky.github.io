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
  adsEnabled: false
};
