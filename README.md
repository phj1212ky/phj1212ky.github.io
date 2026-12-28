# 모아툴 (MoaTool) — 무료 계산·변환 웹툴 허브

검색 유입(SEO)과 Google AdSense 수익화를 노리는 **순수 정적 HTML/CSS/JS** 웹툴 허브입니다.
빌드 도구·서버·외부 유료 API·CDN 없이 폴더째 GitHub Pages 또는 Cloudflare Pages에 올리면 바로 동작합니다.

- 상태: 도구 20종·가이드 12편 (2026-12-28 갱신), 자동 검증 **PASS 2375 / FAIL 0**
- 사이트 주소: `https://moatool.example` (예시 도메인 — **배포 전 `scripts/configure.py`로 바꿔야 합니다**)

---

## 1. 들어 있는 도구 (20종)

| 도구 | 주소 | 핵심 기능 | 기준 확인 |
|---|---|---|---|
| 해외직구 관부가세 계산기 | `/tools/customs-calculator/` | 면세 한도 판정(그 외 국가 $150 · 미국 발송 목록통관 $200), 관세·부가세, 총 결제 예상액, 품목별 관세율 프리셋 13종, 한미 FTA(관세 0%), 목록통관 불가 품목 $150 기준 | 관세청 안내 (2026-12) |
| 마켓 판매 수수료·순수익 계산기 | `/tools/fee-calculator/` | 판매 수수료·정산금·순이익·마진율, 목표 마진 달성 판매가·손익분기 판매가 역산, 프리셋 16종(스마트스토어 4·번개장터 4·크림 2·쿠팡 2·당근·eBay 2·직접 입력) | 플랫폼 공개 요율 (2026-12) |
| 퍼센트·할인율 계산기 | `/tools/percent-calculator/` | 할인가 계산(정가·할인율·추가 할인 → 할인액·최종가·실질 할인율), 전체의 X%, 증감률(이전→이후), 비율 역산(부분·비율→전체), 목표 마진 판매가(원가·마진율→판매가) 5가지 모드 | 표시된 계산식 (2026-12) |
| 부가세 계산기 | `/tools/vat-calculator/` | 공급가액 → 부가세 10%·합계, 부가세 포함 금액 → 공급가액·부가세 역산, 부가세액 → 공급가액·합계, 일반과세자 신고 납부세액(매출세액−매입세액), 간이과세자 납부세액(공급대가 × 업종별 부가가치율 15~40% × 10% − 매입 공급대가 × 0.5%, 4,800만 원 미만 납부의무 면제) | 국세청 부가가치세 신고 안내·부가가치세법 제30·61·63·69조, 시행령 제111조 (2026-12) |
| 대출 이자 계산기 | `/tools/loan-calculator/` | 원리금균등·원금균등·만기일시 상환의 월 상환액(첫 달·마지막 달), 총 이자, 총 상환액, 회차별 상환 스케줄(원금·이자·남은 원금), 기간 년/개월 선택 | 표준 상환 공식 (2026-12) |
| 예금·적금 만기 이자 계산기 | `/tools/savings-calculator/` | 예금/적금 전환, 예치금·월 납입액, 기간(1~120개월), 연 이자율, 단리·복리(월 복리), 과세 유형(일반과세 15.4%·세금우대 9.5%·비과세 0%) → 세전 이자, 이자소득세, 세후 이자, 세후 만기 실수령액, 세전 만기금액 | 소득세법 제129조(이자소득세 14%·지방소득세 1.4%), 조세특례제한법(비과세종합저축·ISA), 금융감독원 금융상품한눈에 (2026-12) |
| 연봉·월급 실수령액 계산기 | `/tools/salary-calculator/` | 연봉/월급 입력, 월 비과세액(식대 20만 원), 공제대상 가족 수(1~11명)·20세 이하 자녀 수, 국민연금 4.75%·건강보험 3.595%·장기요양 13.14%·고용보험 0.9%·근로소득세(간이세액표 근사)·지방소득세 10% 항목별 공제액과 월 실수령액 즉시 계산, 주요 연봉 구간표(3,000만~1억 2,000만 원) | 국민연금공단·건강보험공단·4대보험 정보연계센터·국세청, 소득세법 (2026-12, 2026년 요율) |
| 퇴직금 계산기 | `/tools/severance-calculator/` | 입사일·퇴사일로 재직일수(양끝 포함)·평균임금 산정기간(퇴직일 이전 3개월, 달력 일수) 자동 계산, 1년(365일) 미만 지급 대상 아님 안내, 최근 3개월 급여 총액·연간 상여금·연차수당(각 3/12) → 1일 평균임금, 세전 퇴직금(평균임금 × 30일 × 재직일수 ÷ 365), 퇴직소득세(간이: 근속연수공제·환산급여공제·기본세율)·지방소득세 10%·실수령액 | 근로기준법 제2조·시행령 제2조, 근로자퇴직급여 보장법 제4·8·9조, 소득세법 제48조·제55조 (2026-12) |
| 실업급여(구직급여) 계산기 | `/tools/unemployment-calculator/` | 만 나이(50세 이상/미만)·고용보험 가입기간(1년 미만~10년 이상)·퇴직 전 3개월 월평균 세전 급여 → 2026년 기준 1일 상한액 68,100원(기초일액 113,500원 × 60%)·하한액 66,048원(최저임금 10,320원 × 8시간 × 80%) 적용 1일 구직급여액, 소정급여일수 120~270일, 예상 총 수령액·30일 환산 | 고용보험법 제45조·제46조·제50조·별표 1, 시행령 제68조, 2026년 최저임금 고시 (2026-12) |
| 프리랜서 3.3% 원천징수 계산기 | `/tools/freelancer-tax-calculator/` | 계약 금액(세전) 또는 실수령액 역산(÷0.967)으로 소득세 3%·지방소득세 0.3% 원천징수 후 실수령액 계산, 연간 총수입·단순경비율(0~100%)·부양가족 수(본인 포함)·국민연금·건강보험료로 필요경비·사업소득금액·종합소득공제·과세표준·산출세액(기본세율 6~45%)·표준세액공제 7만 원·결정세액·지방소득세·기납부세액(연 3.3%)을 계산해 예상 환급/추가 납부 시뮬레이션 | 소득세법 제55조·제59조의4, 지방세법, 국세청 원천징수·종합소득세 안내 (2026-12) |
| 신용카드 할부·수수료 계산기 | `/tools/installment-calculator/` | 결제 금액, 할부 개월 수(2~36개월, 3·6·12·24·36개월 빠른 버튼), 연 수수료율(0~100%) 또는 무이자 여부 → 원금 균등 분할 + 매월 초 잔여원금 × 월수수료율(연 ÷ 12)로 첫 회차·월 평균·마지막 회차 월 납부액, 총 할부 수수료, 총 상환액, 회차별 납부표(잔여원금·원금·수수료·월 납부액·납부 후 잔여) | 카드사 할부 수수료 고지 방식(원금 균등 분할 + 잔여원금 월수수료율) (2026-12) |
| 전월세 전환율 계산기 (전세 ↔ 월세) | `/tools/rent-conversion-calculator/` | 전세→월세: 전세금·월세 보증금·전환율(%)로 적정 월세 = (전세금 − 보증금) × 전환율 ÷ 12, 월세→전세: 월세 보증금 + 월세 × 12 ÷ 전환율 = 적정 전세금. 법정 상한 전환율 min(연 10%, 한국은행 기준금리 3.25% + 2% = 5.25%, 2026-11-26 기준)과 비교·초과 경고, 전세자금대출 금리(%)로 월 이자·연 이자와 월세 차이 비교, 전환율 빠른 버튼(5.25%·5%·6%) | 주택임대차보호법 제7조의2·시행령 제9조, 한국은행 기준금리 3.25% (2026-11-26) |
| 자동차 취득세·부대비용 계산기 | `/tools/car-tax-calculator/` | 차량 가액(부가세 포함 출고가) ÷ 1.1 = 과세표준, 차종별 취득세율(비영업용 승용 7%·경차 4%·승합·화물 5%·영업용 4%)과 감면(경차 75만 원, 전기차·수소차 140만 원, 다자녀 3자녀 140만 원 한도·2자녀 50% 경감/70만 원 공제, 하이브리드 감면 없음), 지역·배기량 구간별 공채 매입률(서울 12/20%·경기 8/12%·인천·부산·대구·그 외 지방)과 즉시매도 할인 부담, 등록 실비, 부대비용 합계·총 예상 구매 비용 | 지방세법 제12조 제1항 제2호, 지방세특례제한법 제22조의2·제66조·제67조, 도시철도법 시행령 별표 2·지자체 조례 (2026-12) |
| 배대지 부피무게·해외배송비 계산기 | `/tools/shipping-weight-calculator/` | 가로×세로×높이(cm)·실무게(kg)로 부피무게 ÷5000·÷6000 두 기준 동시 비교, 적용 무게(max)·판정, 올림 단위별 청구 무게·예상 해외배송비(기본료+청구 무게×kg당 단가), cm·inch/kg·lb 입력 단위와 lb↔kg·inch↔cm 변환 패널 | 국제상용파운드·국제인치 정의, 특송·배대지 부피계수 안내 (2026-12) |
| 글자수 세기·바이트 계산기 | `/tools/char-counter/` | 공백 포함·제외 글자수, 한글 2바이트(EUC-KR 추정)·UTF-8 바이트, 단어·줄·문장 수, 200자 원고지 매수, 예상 읽기 시간, X(트위터) 가중치, 자주 쓴 단어, 제한 프리셋 21종(자소서 500~2,000자·1,000/2,000바이트·문자 SMS/LMS·스마트스토어 상품명 50자·유튜브·인스타·X·Threads·링크드인·핀터레스트·직접 입력) + 남은 글자·초과 판정 | 네이버 쇼핑 SEO 가이드·X·YouTube·Meta 공개 문서 (2026-12) |
| 이미지 용량 줄이기·포맷 변환기 | `/tools/image-converter/` | JPG·PNG·WebP 변환, 최대 가로/세로 조정(비율 유지), 품질 조절, JPG 배경색 합성, 여러 장 일괄 변환, 개별 다운로드, ZIP 전체 다운로드 — **100% 브라우저 Canvas 처리, 서버 업로드 없음** | 브라우저 표준 기능 |
| 부동산 중개보수(복비)·취득세 계산기 | `/tools/real-estate-calculator/` | 주택·오피스텔·그 외 물건의 매매·전세·월세 법정 중개보수 상한요율·한도액(월세는 보증금+월세×100, 5천만 원 미만은 ×70), 부가세 별도·포함 금액, 주택 매매 취득세(1~3% 누진·다주택 중과 8%·12%)·지방교육세·농어촌특별세(85㎡ 초과)·생애최초 감면(200만 원 한도), 오피스텔·상가 4.6% | 공인중개사법 시행규칙 제20조·별표 1·2 (2021.10 시행), 지방세법 제11조·제13조의2·제151조, 농어촌특별세법 제5조, 지방세특례제한법 제36조의3 (2026-12) |
| BMI·기초대사량·일일 권장 칼로리 계산기 | `/tools/bmi-calorie-calculator/` | 성별·나이·키·몸무게·활동량(5단계)으로 아시아-태평양 기준 BMI·비만도 판정(저체중·정상·과체중·비만 1~3단계), 정상 체중 범위, Mifflin-St Jeor 기초대사량(BMR), 활동 계수(1.2~1.9) TDEE, 감량(−500)·유지·증량(+500) 칼로리, 목표별 단백질·탄수·지방 그램 | WHO 아시아-태평양 기준·대한비만학회 2021, Mifflin-St Jeor 공식 (2026-12) |
| D-Day·날짜·만 나이 계산기 | `/tools/date-age-calculator/` | ① 기준일·목표일 D-Day와 100일·200일·1,000일·1주년·2주년·10주년·전역일(18/21개월) 날짜, N일·N개월·N주년 빠른 계산 ② 두 날짜 사이 일수(시작일 포함)·차이·주수·영업일(월~금)·주말·공휴일 제외 영업일 ③ 생년월일로 만 나이(세·개월·일)·연 나이·띠(12지)·다음 생일 D-Day·태어난 날부터 일수 | 그레고리력 윤년·월별 일수 규칙, 소득세법상 만 나이 기준 (2026-12) |
| 평수·단위 변환기 | `/tools/unit-converter/` | ① 평 ↔ ㎡(제곱미터) 즉시 변환 — 1평 = 400/121㎡(약 3.305785㎡), 1㎡ = 0.3025평, 59㎡·84㎡·114㎡·1평·10평·25평·34평 빠른 버튼 ② 무게 kg ↔ lb ↔ g ↔ oz ③ 길이 cm ↔ inch ↔ m ↔ ft ④ 온도 ℃ ↔ ℉ — 선택 종류의 모든 단위를 한 화면에 표시 | 1평 = 400/121㎡ · 국제상용파운드 1 lb = 0.45359237 kg · 1 oz = 28.349523125 g · 1 inch = 2.54 cm · 1 ft = 30.48 cm (2026-12) |

정보성 가이드 12편도 함께 들어 있습니다: `/guides/customs-duty-150-vs-200/`(관부가세 $150 vs $200),
`/guides/smartstore-product-name/`(스마트스토어 상품명 50자 SEO), `/guides/resell-fee-comparison/`(판매 채널 수수료 비교 2026),
`/guides/resume-char-count/`(자소서·SNS 글자수·바이트 기준), `/guides/salary-tax-deduction/`(2026 연봉 실수령액·4대보험·식대 절세),
`/guides/real-estate-fee-tax/`(부동산 복비 상한요율·생애최초 취득세 감면), `/guides/shipping-volume-weight/`(배대지 부피무게 5000 vs 6000),
`/guides/savings-deposit-tax/`(예금 vs 적금 이자·세금우대·비과세 절세), `/guides/bmi-calorie-diet/`(한국인 BMI 정상 범위·기초대사량·감량 칼로리),
`/guides/pyeong-sqm-guide/`(아파트 전용면적·공급면적과 59㎡·84㎡ 평수 환산표),
`/guides/severance-pay-tax/`(퇴직금 계산 공식·퇴직소득세 절세·IRP 과세이연), `/guides/unemployment-benefit-guide/`(실업급여 수급 조건·자진퇴사 예외·신청 절차).
각 가이드는 관련 도구 CTA·표·FAQ·JSON-LD(`Article`+`FAQPage`+`BreadcrumbList`)를 포함합니다.

그 밖에 홈(`/`), 소개(`/about/`), 개인정보처리방침(`/privacy/`), 이용약관(`/terms/`), 404(`/404.html`),
`sitemap.xml`, `robots.txt`, `ads.txt.example`, OG 이미지(1200×630), favicon이 포함되어 있습니다.

## 2. SEO·수익화 요소

- 페이지마다: `<title>`, meta description, canonical, Open Graph·Twitter 카드, `theme-color`, favicon, `lang="ko"`
- JSON-LD: 홈 `WebSite`+`ItemList`+`FAQPage` / 도구 20종 `SoftwareApplication`+`FAQPage`+`BreadcrumbList` / 가이드 12편 `Article`+`FAQPage`+`BreadcrumbList` / 소개 `AboutPage` / 방침·약관 `WebPage`+`BreadcrumbList`
- **탐색 UX (v3)**: 헤더는 7개 항목(홈 · 세금·금융 · 직장·커리어 · 쇼핑·직구 · 생활·부동산 드롭다운 · 가이드 · 소개)으로 정리하고, 홈 히어로 아래 **스티키 검색창 + 카테고리 필터 칩**(전체 20 · 💰 세금·금융 6 · 💼 직장·커리어 3 · 📦 쇼핑·직구 3 · 🏠 생활·부동산 8, 모바일 가로 스와이프)과 **인기/NEW 배지**, `?cat=` 필터 진입을 지원합니다. 푸터에는 도구 20종·가이드 12편 링크를 모두 둡니다.
- **순환 UX (next-step)**: 모든 도구 결과 카드 직후에 **"이 계산 다음으로 많이 찾는 도구" 2개 추천 카드**(+ 해당 가이드 CTA)를 정적 마크업으로 두어 세션당 페이지뷰를 늘립니다. `assets/js/nextstep.js`가 **결과 링크 복사**(입력값↔주소 쿼리스트링 동기화·복원, 초기화 시 쿼리 제거)와 **최근 계산한 도구**(localStorage, 홈 `#recent-tools`에 최대 5개)를 담당하며 외부 요청은 없습니다.
- 각 도구 페이지에 사용 방법, 계산식·원리, 표, FAQ(6~8문항), 관련 도구, 면책 안내를 넣어 AdSense 콘텐츠 요건을 충족하도록 작성
- AdSense 자리: 홈 `mid`, 도구 페이지 `top` (`.ad-slot[data-ad-slot]`). 승인 전에는 점선 안내 박스만 보이고 **광고 스크립트·외부 요청은 0건**
- `assets/js/ads.js` + `assets/js/site-config.js`: `adsEnabled: true` 와 게시자 ID·슬롯 ID를 넣으면 해당 자리에 `<ins class="adsbygoogle">`가 자동 삽입
- 반응형(모바일 메뉴 토글), 키보드 접근성(`skip-link`, label 연결, `aria-*`), 인쇄 시 광고·헤더 숨김

## 3. 폴더 구조

```
webtool-hub/
├─ index.html                       # 허브 홈
├─ 404.html                         # 404 (자체 CSS, noindex)
├─ about/ privacy/ terms/           # 소개 · 개인정보처리방침 · 이용약관 (index.html)
├─ tools/
│  ├─ customs-calculator/index.html
│  ├─ fee-calculator/index.html
│  ├─ percent-calculator/index.html
│  ├─ vat-calculator/index.html
│  ├─ loan-calculator/index.html
│  ├─ savings-calculator/index.html
│  ├─ salary-calculator/index.html
│  ├─ shipping-weight-calculator/index.html
│  ├─ char-counter/index.html
│  ├─ image-converter/index.html
│  ├─ real-estate-calculator/index.html
│  ├─ bmi-calorie-calculator/index.html
│  ├─ date-age-calculator/index.html
│  ├─ unit-converter/index.html
│  ├─ severance-calculator/index.html
│  ├─ unemployment-calculator/index.html
│  ├─ freelancer-tax-calculator/index.html
│  ├─ installment-calculator/index.html
│  ├─ rent-conversion-calculator/index.html
│  └─ car-tax-calculator/index.html
├─ guides/                          # 정보성 가이드 12편 (각 index.html)
│  ├─ customs-duty-150-vs-200/
│  ├─ smartstore-product-name/
│  ├─ resell-fee-comparison/
│  ├─ resume-char-count/
│  ├─ salary-tax-deduction/
│  ├─ real-estate-fee-tax/
│  ├─ shipping-volume-weight/
│  ├─ savings-deposit-tax/
│  ├─ bmi-calorie-diet/
│  ├─ pyeong-sqm-guide/
│  ├─ severance-pay-tax/
│  └─ unemployment-benefit-guide/
├─ assets/
│  ├─ css/style.css                 # 공통 스타일 (외부 폰트·프레임워크 없음)
│  ├─ js/
│  │  ├─ site-config.js             # 사이트 주소·AdSense 설정 (여기만 고치면 됨)
│  │  ├─ ads.js                     # 광고 자리 로더
│  │  ├─ common.js                  # 모바일 메뉴·헤더 카테고리 드롭다운·연도
│  │  ├─ customs.js                 # 관부가세 계산 로직 + 화면
│  │  ├─ fee.js                     # 수수료 계산 로직 + 프리셋 + 화면
│  │  ├─ percent.js                 # 퍼센트·할인율 5가지 모드 계산 로직 + 화면
│  │  ├─ vat.js                     # 부가세(10%)·신고 납부세액·간이과세 계산 로직 + 화면
│  │  ├─ loan.js                    # 대출 상환(원리금균등·원금균등·만기일시) 계산·스케줄 + 화면
│  │  ├─ salary.js                  # 연봉·월급 실수령액(4대보험·근로소득세) 계산 + 화면
│  │  ├─ shippingweight.js          # 배대지 부피무게(÷5000·÷6000)·해외배송비·단위 변환 + 화면
│  │  ├─ charcounter.js             # 글자수·바이트 로직 + 제한 프리셋 + 화면
│  │  ├─ image.js                   # 이미지 변환·ZIP 생성 + 화면
│  │  ├─ realestate.js              # 중개보수 상한요율·취득세·지방교육세·농특세·생애최초 + 화면
│  │  ├─ bmi.js                     # BMI 판정·Mifflin-St Jeor BMR·TDEE·목표 칼로리·매크로 + 화면
│  │  ├─ datecalc.js                # D-Day·기념일·날짜 차이·영업일·만 나이·띠·다음 생일 + 화면
│  │  ├─ savings.js                 # 예금·적금 단리·복리·과세 유형별 세후 만기 수령액 + 화면
│  │  ├─ unitconverter.js           # 평↔㎡·무게·길이·온도 단위 변환 + 화면
│  ├─ severance.js               # 퇴직금(평균임금·퇴직소득세 간이) 계산 + 화면
│  ├─ unemployment.js            # 실업급여(2026년 상·하한·소정급여일수) 계산 + 화면
│  ├─ freelancertax.js           # 프리랜서 3.3% 원천징수·실수령액 역산·단순경비율 종합소득세 환급 + 화면
│  ├─ installment.js             # 신용카드 할부(원금 균등 + 잔여원금 월수수료율)·무이자·회차별 납부표 + 화면
│  ├─ rentconversion.js          # 전월세 전환율(전세↔월세 환산·법정 상한 5.25%·전세대출 이자 비교) + 화면
│  ├─ cartax.js                  # 자동차 취득세(7%·감면)·공채 매입·할인·등록 실비·총 예상 구매 비용 + 화면
│  │  └─ home.js                    # 홈 도구 검색·카테고리 필터·?cat= 진입
│  └─ img/                          # apple-touch-icon.png, favicon-32.png, og/*.png
├─ favicon.svg
├─ robots.txt · sitemap.xml · ads.txt.example · .nojekyll
├─ scripts/
│  ├─ configure.py                  # 도메인·AdSense·연락처 일괄 반영 + ads.txt 생성
│  └─ make_og_images.py             # OG 이미지·아이콘 재생성 (Pillow)
├─ tests/verify_site.py             # 헤드리스 자동 검증 (Playwright + Chromium)
└─ README.md
```

## 4. 로컬 미리보기

```bash
cd work/side-hustle/webtool-hub
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/
```

(디렉터리 URL `/tools/customs-calculator/` 이 `index.html`을 찾도록 로컬 서버로 여는 것을 권장합니다. `file://`로 열면 디렉터리 링크가 목록으로 보입니다.)

## 5. 배포 전 1회 설정 — 사이트 주소·문의 이메일

모든 HTML·sitemap·robots의 예시 주소 `https://moatool.example`과 연락처 `contact@moatool.example`을 한 번에 바꿉니다.

```bash
python3 scripts/configure.py --site-url https://내도메인.com --contact-email hello@내도메인.com
```

- `--dry-run` 으로 바뀔 파일 수만 확인할 수 있습니다.
- 다시 실행하면 이전 주소를 읽어 새 주소로 다시 치환하므로 도메인을 바꿔도 안전합니다.
- 도메인이 아직 없다면:
  - Cloudflare Pages 기본 주소: `https://<프로젝트이름>.pages.dev`
  - GitHub Pages: `https://<아이디>.github.io/<저장소이름>` (프로젝트 하위 경로 배포 가능 — 상대경로로 작성되어 있음)
  - 다만 AdSense는 소유한 루트 도메인(예: `moatool.kr`, 연 1~2만 원대)에 붙이는 편이 승인·관리에 유리합니다. `pages.dev`·`github.io` 주소로도 신청은 가능하지만 소유 도메인보다 제약이 있습니다.

## 6. 배포하기 (둘 중 하나)

### A. Cloudflare Pages (추천: 무료, 빠름, 커스텀 도메인 붙이기 쉬움)
1. <https://dash.cloudflare.com> 로그인 → **Workers & Pages → Create → Pages → Upload assets** (또는 Git 저장소 연결)
2. 프로젝트 이름 입력 → `webtool-hub` 폴더를 통째로 드래그(빌드 명령 없음, 출력 디렉터리 `/`)
3. 배포 후 **Custom domains → Set up a custom domain** 으로 도메인 연결(Cloudflare에 도메인이 있으면 자동, 없으면 안내에 따라 네임서버 변경)
4. `https://` 인증서 자동 발급 확인

### B. GitHub Pages
1. GitHub에 새 저장소 생성(Public) → `webtool-hub` **안의 내용물**을 루트에 업로드
   ```bash
   cd work/side-hustle/webtool-hub
   git init && git add . && git commit -m "MoaTool MVP"
   git branch -M main
   git remote add origin https://github.com/<아이디>/<저장소>.git
   git push -u origin main
   ```
2. 저장소 **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: main / (root)** → Save
3. 1~2분 뒤 `https://<아이디>.github.io/<저장소>/` 접속 확인
4. 커스텀 도메인은 같은 화면 **Custom domain** 에 입력 후 DNS(CNAME) 설정, **Enforce HTTPS** 체크

### 배포 후 확인
- `/sitemap.xml`, `/robots.txt`, `/404.html` 접속 확인
- Google Search Console(<https://search.google.com/search-console>) + 네이버 서치어드바이저에 사이트 등록 → `sitemap.xml` 제출
- (선택) `https://pages.dev` 대신 커스텀 도메인이라면 404 페이지 링크(루트 기준 `/tools/...`)가 정상인지 확인

## 7. AdSense 연동 절차

> 선행: 사이트가 공개 도메인에 배포되고, 홈·도구·가이드·소개·방침·약관이 모두 열려 있어야 합니다.

1. **신청**: <https://adsense.google.com> → 사이트 추가 → 사이트 URL 입력 → 소유권 확인
   - 소유권 확인은 `ads.txt` 방식이 간단합니다. AdSense가 보여 주는 게시자 ID(`pub-…`)를 받으면 아래 명령으로 `ads.txt`와 사이트 설정을 함께 반영할 수 있습니다.
   ```bash
   python3 scripts/configure.py --site-url https://내도메인.com --adsense ca-pub-1234567890123456
   ```
   - 승인 전에는 광고 자리가 비어 있어도 됩니다(이 상태에서 `adsEnabled: true`가 되어도 `<head>`에 AdSense 스크립트만 로드되고, 슬롯 ID가 없으면 광고 자리는 그대로 안내 박스입니다).
   - 검토 기간은 보통 며칠~수 주, 사이트 품질·트래픽에 따라 수개월(샌드박스) 걸릴 수 있습니다.
2. **승인 후**: AdSense → 광고 → **광고 단위별**로 디스플레이 광고 단위 3개를 만듭니다(예: `top` 도구 상단, `mid` 홈 중간, `bottom` 도구 하단). 각 단위의 숫자 ID를 확인하세요.
3. **슬롯 연결**:
   ```bash
   python3 scripts/configure.py --site-url https://내도메인.com \
     --adsense ca-pub-1234567890123456 \
     --slots top=1111111111,mid=2222222222,bottom=3333333333
   ```
   → `assets/js/site-config.js`의 `adsEnabled: true`, `adsenseClient`, `adsenseSlots`가 갱신되고 `ads.txt`가 생성됩니다.
4. 배포 다시 올리기 → AdSense 관리 화면에서 `https://내도메인.com/ads.txt` 인식 확인 → 광고 게재 상태 점검.
5. (선택) `ads.txt.example`은 안내용 예시 파일이므로 그대로 두어도 됩니다.

### 광고 자리 위치
- 홈: 도구 카드 아래 (`data-ad-slot="mid"`)
- 도구·가이드: 계산기/변환기·본문 아래 (`data-ad-slot="top"`·`bottom`)
- 소개·방침·약관·404: 광고 없음 (정책 페이지)

## 8. 요율·기준이 바뀌면 고칠 곳

| 내용 | 파일 | 위치 |
|---|---|---|
| 관세율 프리셋·면세 한도·부가세율 | `assets/js/customs.js` | `CATEGORIES`, `THRESHOLD_STANDARD`(150), `THRESHOLD_US`(200), `VAT_RATE`(10) |
| 관부가세 페이지 표·FAQ·JSON-LD | `tools/customs-calculator/index.html` | “품목별 대표 관세율”, FAQ 영역, `application/ld+json` |
| 마켓 수수료 프리셋 | `assets/js/fee.js` | `PRESETS` 배열(상품 수수료율·배송비 수수료율·고정 수수료·안내 문구) |
| 수수료 페이지의 `<select>` 옵션 | `tools/fee-calculator/index.html` | `<select id="channel">` (id와 표시 이름을 `PRESETS`와 일치시킬 것) |
| 수수료 페이지 표·FAQ·JSON-LD | `tools/fee-calculator/index.html` | “주요 채널 수수료 요약”, FAQ, JSON-LD |
| 퍼센트 계산 모드·문구 | `assets/js/percent.js` · `tools/percent-calculator/index.html` | `percentOf`·`discount`·`change`·`reverse`·`margin` / 각 모드 FAQ·JSON-LD |
| 부가세율·간이과세 부가가치율·면제 기준 | `assets/js/vat.js` | `VAT_RATE`(10)·`VALUE_RATES`(15~40)·`SIMPLIFIED_EXEMPTION`(48,000,000)·`SIMPLIFIED_PURCHASE_RATE`(0.5) |
| 부가세 신고 일정·기준 표·FAQ·JSON-LD | `tools/vat-calculator/index.html` | '부가세 기준 요약' 표, FAQ, `application/ld+json` |
| 대출 계산식·상환 방식 | `assets/js/loan.js` · `tools/loan-calculator/index.html` | `equalPayment`·`equalPrincipal`·`bullet`·`schedule` / 계산식 표·FAQ·JSON-LD |
| 실수령액 요율·세액공제·기준표 | `assets/js/salary.js` · `tools/salary-calculator/index.html` | `RATES`(4.75·3.595·13.14·0.9), `PENSION_MIN`·`PENSION_MAX`, `BRACKETS`, `earnedCreditLimit`, `childMonthlyCredit` / 연봉 구간표·FAQ·JSON-LD |
| 부피계수·단위 환산 | `assets/js/shippingweight.js` · `tools/shipping-weight-calculator/index.html` | `DIVISOR_5000`·`DIVISOR_6000`, `LB_TO_KG`, `INCH_TO_CM`, `compute` / 계산식 표·FAQ·JSON-LD |
| 중개보수 상한요율·취득세율 | `assets/js/realestate.js` · `tools/real-estate-calculator/index.html` | `BROKERAGE`(주택 매매·임대차 구간별 요율·한도, 오피스텔 0.5/0.4, 그 외 0.9), `ACQ`(6억·9억·12억, 생애최초 200만), `standardHouseRate` / 상한요율 표·취득세 표·FAQ·JSON-LD |
| BMI 경계·활동 계수·매크로 | `assets/js/bmi.js` · `tools/bmi-calorie-calculator/index.html` | `ACTIVITY`(1.2~1.9), `bmiBand`(18.5·23·25·30·35), `bmrMifflin`, `PROTEIN_PER_KG`(1.5), `FAT_CALORIE_RATIO`(0.25), `LOSE_DEFICIT`·`GAIN_SURPLUS`(500), `MIN_CALORIES` / BMI 판정표·계산식 표·FAQ·JSON-LD |
| 날짜 계산·띠 기준 | `assets/js/datecalc.js` · `tools/date-age-calculator/index.html` | `ZODIAC`(12지), `addMonths`/`addYears`(말일 보정), `countWeekdaysInclusive`, `computeDday`/`computeDiff`/`computeAge` / 계산식 표·기념일 표·FAQ·JSON-LD |
| 예적금 세율·과세 유형 | `assets/js/savings.js` · `tools/savings-calculator/index.html` | `TAX_TYPES`(일반 15.4%·세금우대 9.5%·비과세 0%), `INTEREST_TYPES`(단리·복리), `MAX_MONTHS`(120), `compute` / 세금 표·계산식 표·FAQ·JSON-LD |
| 퇴직금 공식·퇴직소득세 공제/세율 | `assets/js/severance.js` · `tools/severance-calculator/index.html` | `SERVICE_DEDUCTION`(근속연수공제), `CONVERTED_DEDUCTION`(환산급여공제), `TAX_BRACKETS`(기본세율), `LOCAL_TAX_RATE`(10%), `MIN_WORK_DAYS`(365), `compute` / 계산식·예시 표·FAQ·JSON-LD |
| 실업급여 상·하한·소정급여일수 | `assets/js/unemployment.js` · `tools/unemployment-calculator/index.html` | `MIN_WAGE_HOURLY`(10,320), `BASE_DAILY_CAP`(113,500), `FLOOR_RATE`(0.8), `RATE`(0.6), `AVG_DAYS_3M`(91.25), `DURATION_TABLE`, `compute` / 상·하한 표·소정급여일수 표·FAQ·JSON-LD |
| 프리랜서 원천징수율·기본공제·표준세액공제·기본세율 | `assets/js/freelancertax.js` · `tools/freelancer-tax-calculator/index.html` | `INCOME_TAX_RATE`(0.03), `LOCAL_TAX_RATE`(0.003), `BASIC_DEDUCTION_PER_PERSON`(1,500,000), `STANDARD_TAX_CREDIT`(70,000), `TAX_BRACKETS`(기본세율 6~45%), `compute` / 계산식·예시 표·FAQ·JSON-LD |
| 할부 개월 범위·월수수료율 방식 | `assets/js/installment.js` · `tools/installment-calculator/index.html` | `MIN_MONTHS`(2), `MAX_MONTHS`(36), `compute`(원금 균등 분할 + 회차 시작 잔여원금 × 월수수료율, 무이자 지원) / 계산식·예시 표·FAQ·JSON-LD |
| 전월세 법정 전환율(기준금리·가산이율) | `assets/js/rentconversion.js` · `tools/rent-conversion-calculator/index.html` | `BASE_RATE`(3.25), `STATUTORY_ADD`(2.0), `STATUTORY_CAP`(10) → `LEGAL_MAX`(5.25), `compute` / 계산식·법정 상한 표·FAQ·JSON-LD |
| 자동차 취득세율·감면·공채 매입률 | `assets/js/cartax.js` · `tools/car-tax-calculator/index.html` | `TYPES`(7%·4%·5%, 경차 75만·전기·수소·다자녀 140만·2자녀 50%/70만), `BONDS`(서울 12/20·경기 8/12·인천 0/5·부산 0·대구 0/5·그 외 4/5), `compute` / 계산식·감면 표·공채 표·FAQ·JSON-LD |
| 단위 환산 기준 | `assets/js/unitconverter.js` · `tools/unit-converter/index.html` | `CATEGORIES`(면적·무게·길이·온도), `PYEONG_TO_SQM`(400/121), `KG_PER_LB`(0.45359237), `KG_PER_OZ`(0.028349523125), `CM_PER_INCH`(2.54), `CM_PER_FT`(30.48), `QUICK_AREA`(59·84·114㎡ 등), `compute` / 환산표·FAQ·JSON-LD |
| 가이드의 기준·표 | `guides/*/index.html` | 본문 표와 FAQ·JSON-LD (도구 페이지 기준과 함께 갱신) |
| 글자수 제한 프리셋 | `assets/js/charcounter.js` | `PRESETS` 배열(제한 값·세는 기준·안내 문구), `LIMIT_MODES` |
| 글자수 페이지의 `<select>` 옵션 | `tools/char-counter/index.html` | `<select id="limit-preset">` (id와 표시 이름을 `PRESETS`와 일치시킬 것) |
| 글자수 페이지 표·FAQ·JSON-LD | `tools/char-counter/index.html` | “주요 글자수·바이트 제한”, FAQ, JSON-LD |
| 이미지 변환기 문구·표 | `tools/image-converter/index.html` | 본문 |
| 사이트 주소·연락처·AdSense | `scripts/configure.py` 또는 `assets/js/site-config.js` | — |
| OG 이미지·아이콘 | `scripts/make_og_images.py` | `python3 scripts/make_og_images.py` |

**기준 확인일 표기(2026년 12월)를 바꾸는 것도 잊지 마세요.** 요율의 근거 자료:

- 관세청 해외직구물품 예상세액 조회 — <https://customs.go.kr/kcs/ad/tax/BuyTaxCalculation.do?mi=808> (목록통관 $150·미국 $200, 과세가격·관세·부가세 식)
- KREAM FAQ — 판매자 등급 및 수수료 기준(2026.12.2 적용) <https://kream.co.kr/faq/>
- 번개장터 판매자센터 수수료 안내 <https://seller.bunjang.co.kr/board/guide/proshop/fee> · 공지 1000(2025-09-17 개편)
- 스마트스토어 고객센터 FAQ 15759(2025-06-02 수수료 개편) <https://help.sell.smartstore.naver.com/faq/content.help?faqId=15759>
- 쿠팡 마켓플레이스 수수료 안내 <https://marketplace.coupang.com/guide-blog/guide-news6>
- eBay 판매 수수료·국제수수료 <https://www.ebay.com/help/selling/fees-credits-invoices/selling-fees?id=5224>
- 네이버 쇼핑 안전거래센터 — 쇼핑 상품검색 SEO 가이드(상품명 50자 이내 권장) <https://safety.shopping.naver.com/operation/usage/store/seoguide>
- X 개발자 문서(twitter-text 가중치: 한글 2·링크 23, 280 한도) · YouTube 고객센터(제목 100자·설명 5,000자) · Meta 개발자 문서(인스타그램 캡션 2,200자)
- 인크루트 글자수세기 안내(EUC-KR 한글 2바이트 기준) <https://lab.incruit.com/tools/text>
- 국민연금공단 4대보험 안내(2026년 국민연금 9.5%·근로자 4.75%, 기준소득월액 41만~659만 원) <https://www.nps.or.kr/pnsinfo/ntpsklg/getOHAF0097M0.do?menuId=MN24001131>
- 국민건강보험공단 2026년도 보험료율 인상 안내(건강보험 7.19%·근로자 3.595%, 장기요양 0.9448%) <https://www.nhis.or.kr/nhis/etc/20251204_banner_pop01.do> · 4대사회보험 정보연계센터 모의계산 <https://www.4insure.or.kr/pbiz/ntcn/inscSmlCalcView.do>
- 국세청 2026년 연말정산 신고안내(근로소득세액공제 55%·30%, 한도 74·66·50·20만 원, 자녀세액공제 25·55·95만 원) · 소득세법 제12조·제47조·제50조·제55조·제59조·제59조의2, 시행령 별표2
- 국제상용파운드 1 lb = 0.45359237 kg · 국제인치 1 inch = 2.54 cm 정의
- 공인중개사법 시행규칙 제20조·별표 1(주택 중개보수 상한요율, 2021.10.19 시행)·별표 2(오피스텔 0.5%·0.4%, 그 외 0.9% 이내 협의) <https://www.law.go.kr/>
- 지방세법 제11조(주택 유상취득 1~3% 누진)·제13조의2(다주택 중과 8%·12%)·제151조(지방교육세) · 농어촌특별세법 제5조(85㎡ 초과 0.2%·0.6%·1.0%) · 지방세특례제한법 제36조의3(생애최초 감면, 2028-12-31까지) · 행정안전부 위택스·지방세 안내 (2026-12)
- WHO 서태평양지부 아시아-태평양 BMI 기준(18.5·23·25·30) · 대한비만학회 2021 비만 진료지침(25~30 1단계·30~35 2단계·35 이상 3단계) · Mifflin-St Jeor(1990) 기초대사량 공식
- 그레고리력 윤년 규칙(4의 배수, 100의 배수 제외, 400의 배수 포함) · 1년 = 365/366일 · 월별 일수(2월 28/29일 등) · 12지 순환(양력 출생 연도 기준)
- 소득세법 제129조(이자소득세 14%·지방소득세 1.4% = 15.4%) · 조세특례제한법 제88조의2(비과세종합저축 원금 5,000만 원, 2026-01-01부터 65세 이상은 기초연금 수급 대상자) · 제91조의18(ISA 순이익 200만·서민형 400만 원 비과세, 초과분 9.9% 분리과세, 연 2,000만·총 1억 원, 의무가입 3년) · 금융감독원 금융상품한눈에 절세금융상품 안내 (2026-12)
- 1평 = 400/121㎡ = 3.305785㎡ · 1㎡ = 0.3025평 · 1평 = 6자×6자(척관법) · 국제상용파운드 1 lb = 0.45359237 kg · 1 oz = 28.349523125 g · 1 inch = 2.54 cm · 1 ft = 30.48 cm · ℉ = ℃ × 9/5 + 32
- 근로기준법 제2조(평균임금)·시행령 제2조(제외 기간·임금), 근로자퇴직급여 보장법 제4조(1년·15시간)·제8조(30일분)·제9조(14일 내 지급) · 고용노동부 퇴직금 및 평균임금 산정공식 FAQ <https://moel.go.kr/faq/faqView.do?seqRepeat=89> (2026-12)
- 소득세법 제48조(퇴직소득공제: 근속연수공제·환산급여공제), 제55조(기본세율), 제146조 제2항(연금계좌 과세이연), 지방세법 제103조의13(지방소득세 10%) · 국세청 퇴직소득 안내 <https://nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7880&mi=6600> · 연금소득 원천징수(2026-01-01 이후 연금수령분 연차 기준 70%·60%·50%) (2026-12)
- 고용보험법 제45조(기초일액)·제46조(구직급여일액)·제50조·별표 1(소정급여일수), 시행령 제68조(기초일액 상한 113,500원, 2026-01-01 이후 이직자), 시행규칙 별표 2(정당한 이직 사유) · 2026년 최저임금 시간급 10,320원(고용노동부고시 제2025-47호) · 고용노동부「고용보험 안내」(2026년) — 2026년 1일 상한 68,100원·하한 66,048원(8시간) (2026-12)

## 9. 자동 검증

```bash
pip install playwright pillow numpy html5lib
python -m playwright install chromium
python3 tests/verify_site.py
```

검증 항목(총 2375개 체크):

1. **정적 페이지 36개**(홈·도구 20·가이드 12·소개·방침·약관·404) — 200 응답, title·description·canonical·OG·Twitter·JSON-LD(파싱 + 타입), h1 1개, 중복 id·label 연결, 이미지 로드, 내부 링크 전부 유효, 콘솔·JS 오류 0, 4xx 요청 0, **외부 네트워크 요청 0**
2. **관부가세 계산기** — 문서 예시(250+20, 1400원, 13% → 91,854원 / 469,854원), $150·$200 경계(면세/과세), 미국 $200.01, 목록통관 불가($150 기준), 건강기능식품 자동 기준, 한미 FTA(관세 0%·부가세 42,000원), 서적(부가세 면제), IT 0%, 직접 입력 20%(448,000원), 200만원 초과 경고, 오류 처리, 초기화, 순수 함수 288케이스 독립 구현 대조
3. **판매 수수료 계산기** — 기본 프리셋(수수료 6,630·정산 93,370·순이익 30,370·마진 30.4%·목표가 85,900), 배송비 포함, 번개장터 일반 6%, 크림 Level 1 20만원 → 정산 184,050원, eBay 14.7%, 직접 수정→‘직접 입력’ 전환, 목표 마진 95% 계산 불가, 음수 마진, 오류, 초기화, 프리셋·옵션 일치, 순수 함수 360케이스 대조
4. **퍼센트·할인율 계산기** — 기본 할인가(59,000원 30% → 41,300원), 추가 할인, X%·증감률·비율 역산·목표 마진 판매가 5모드 전환, 오류 처리, 예시 넣기·초기화, 모드 옵션 일치, 순수 함수 124케이스 독립 구현 대조
4-1. **부가세 계산기** — 공급가액 1,000,000원 → 부가세 100,000원·합계 1,100,000원, 합계 33,000원 → 공급가액 30,000원, 일반과세자 납부세액 1,800,000원·환급세액 전환, 간이과세자(소매업 15%) 850,000원·부가가치율 40% 전환·공급대가 4,000만 원 면제, 오류·예시·초기화·옵션 일치, 순수 함수 187케이스 독립 구현 대조
4-2. **대출 이자 계산기** — 1억 원·연 4.5%·30년 원리금균등 월 506,685원·총 이자 82,406,712원, 원금균등(첫 달 652,778원·총 이자 67,687,500원), 만기일시(월 375,000원·총 이자 135,000,000원), 상환 스케줄 360회차·전체 보기 토글, 금리 0%·기간 단위(년/개월), 오류·예시·초기화, 순수 함수 135케이스 대조·스케줄 정합성(원금·이자 합계, 마지막 잔액 0)
4-3. **연봉·월급 실수령액 계산기** — 연봉 4,000만 원·식대 20만 원·가족 1명 → 월 실수령액 2,884,982원(국민연금 148,830원·건강보험 112,640원·장기요양 14,800원·고용보험 28,200원·근로소득세 130,801원·지방소득세 13,080원), 월급 모드 330만 원, 비과세 0·가족 3·자녀 2, 가족 수 < 자녀 수 오류, 오류 5종, 예시·초기화, 연봉 구간표 일치, 순수 함수 10케이스 독립 구현 대조
4-4. **배대지 부피무게·해외배송비 계산기** — 40×30×20 cm·1.2 kg → ÷5000 4.8 kg(청구 5 kg·75,000원)·÷6000 4.0 kg(청구 4 kg·60,000원), 실무게 우세(5 kg), 단가·기본료·올림 단위, inch·lb 입력(20×10×8 inch·5 lb), 오류 6종, lb↔kg·inch↔cm 변환 패널, 순수 함수 7케이스 독립 구현 대조
4-5. **부동산 중개보수(복비)·취득세 계산기** — 주택 매매 6억 원 0.4% = 2,400,000원(부가세 포함 2,640,000원), 4,900만 원 한도 25만 원, 구간 경계(2억·9억·15억), 전세 8,500만 원 한도 30만 원, 월세 거래금액 환산(500만·35만 → 2,950만 ×70 → 147,500원 / 1,000만·50만 → 6,000만 ×100 → 240,000원), 오피스텔(0.4%·0.5%·취득세 4.6%)·주택 외 0.9% 협의, 다주택 중과(조정 2주택 8% 8억 → 72,000,000원·12% 1.0% 농특세), 누진세율(7억 1.6667% → 11,666,900원), 생애최초 감면(5억 → 3,500,000원·1.5억 전액 면제·7억 85㎡ 초과 농특세 40만 추가·13억 감면 없음), 오류·예시·초기화, 순수 함수 중개보수 90케이스·취득세 208케이스 독립 구현 대조
4-6. **BMI·기초대사량·일일 권장 칼로리 계산기** — 남 30세 170cm·65kg 보통 활동 → BMI 22.5(정상)·BMR 1,568 kcal·TDEE 2,430 kcal·감량 1,930·증량 2,930 kcal·단백질 98g·탄수 357g·지방 68g, BMI 경계(18.5·23·25·30·35) 판정, 여성 BMR 1,402 kcal, 활동 계수 5단계(1.2~1.9), 여성 감량 하한 1,200 kcal, 오류 4종, 예시·초기화, 순수 함수 1,296케이스 독립 구현 대조
4-7. **D-Day·날짜·만 나이 계산기** — 2026-01-01 → 2027-01-01 D-365·52주 1일, 100일 후 2026-04-11(토)·1주년 2027-01-01(금)·전역일 18개월 2027-07-01(목), D-DAY·D+N·과거 날짜, 두 날짜 사이 365일(시작일 포함)·영업일 261일·주말 104일·공휴일 14일 제외 247일, 반대 순서 날짜 자동 교정, 생년월일로 만 나이(2000-01-01생 2026-12-28 기준 만 26세 11개월 27일)·연 나이·용띠·다음 생일 D-4, 2월 29일생 평년 2월 28일 처리, 오류·예시·초기화·오늘 버튼, 순수 함수 126케이스 독립 구현 대조
4-8. **가이드 3편 추가** — 연봉 실수령액·4대보험·식대 절세, 부동산 복비·생애최초 취득세 감면, 배대지 부피무게 5000 vs 6000 (정적 페이지 점검·JSON-LD·상호 링크·HTML5 파싱)
4-8-1. **예금·적금 만기 이자 계산기** — 1,000만 원·연 3.5%·12개월 단리 → 세전 350,000원·세금 53,900원·세후 296,100원·만기 10,296,100원, 세금우대 9.5%(10,316,750원)·비과세(10,350,000원), 복리, 적금 월 50만 원 × 12개월(6,096,233원), 오류·예시·초기화, 순수 함수 대조
4-8-2. **홈 검색·카테고리 필터·헤더 내비게이션** — 20종 카드·배지·인기 4·NEW 2, 헤더 항목 7개·카테고리 드롭다운 4개(클릭 열림·Escape/바깥 클릭 닫힘), 스티키 검색·필터 바, 필터 칩 5개(전체 20 / 세금·금융 6 / 직장·커리어 3 / 쇼핑·직구 3 / 생활·부동산 8), 검색 '적금'·'평수'·'84㎡'·'퇴직금'·'실업급여'·'3.3%'·'할부'·'전환율'·'자동차', `?cat=career`·`?cat=finance` 진입, 빈 결과 안내
4-10. **평수·단위 변환기** — 84㎡ → 25.41평·59㎡ → 17.85평·114㎡ → 34.49평·34평 → 112.4㎡, 빠른 버튼 7개, kg↔lb↔g↔oz(1 kg → 2.205 lb, 150 lb → 68.039 kg, 8 oz → 226.796 g), cm↔inch↔m↔ft(170 cm → 66.9291 inch, 6 ft → 1.8288 m), ℃↔℉(36.5℃ → 97.7℉, 100℃ → 212℉, −40℃ → −40℉, −5℉ → −20.6℃), 오류 처리, 예시·초기화, 순수 함수 288케이스 독립 구현 대조
4-11. **가이드 3편 추가** — 예금 vs 적금 이자·세금우대·비과세 절세, 한국인 BMI 정상 범위·기초대사량·감량 칼로리, 아파트 전용면적·공급면적과 59㎡·84㎡ 평수 환산표 (정적 페이지 점검·JSON-LD·상호 링크·HTML5 파싱)
4-12. **퇴직금 계산기** — 입사 2021-01-01·퇴사 2026-09-30·3개월 급여 13,800,000원·상여금 7,360,000원·연차수당 3,680,000원 → 재직 2,099일·1일 평균임금 180,000원·세전 퇴직금 31,053,699원·퇴직소득세 573,222원·지방소득세 57,322원·실수령액 30,423,155원, 상여금·연차수당 0원, 1년 미만(181일 → 0원·지급 대상 아님), 오류 6종, 초기화·예시, 순수 함수 1,665케이스 독립 구현 대조(환산급여공제 5구간·기본세율 8구간·근속연수 올림 포함)
4-13. **실업급여(구직급여) 계산기** — 만 34세·3~5년·월 340만 원 → 1일 67,068원·180일·총 12,072,240원, 상한(월 500만 원 → 68,100원·270일·18,387,000원), 하한(월 300만 원 → 66,048원), 49세/50세 경계(150일/180일), 1년 미만 120일, 오류 처리, 초기화·예시, 순수 함수 300케이스 독립 구현 대조(경계값 3,348,265원·3,452,292원·3,452,300원 포함)
4-14. **가이드 2편 추가** — 퇴직금 계산 공식·퇴직소득세 절세(IRP 이연), 실업급여 수급 조건·자진퇴사 예외·신청 절차 (정적 페이지 점검·JSON-LD·상호 링크·HTML5 파싱)
4-15. **프리랜서 3.3% 원천징수 계산기** — 계약 3,000,000원 → 소득세 90,000원·지방소득세 9,000원·실수령액 2,901,000원, 실수령액 1,000,000원 역산 → 계약 1,034,126원·소득세 31,024원·지방소득세 3,102원, 연간 30,000,000원·단순경비율 60%·부양가족 1명 → 과세표준 10,500,000원·산출세액 630,000원·결정세액 560,000원·환급 374,000원, 연간 1억 → 추가 납부 1,589,500원, 부양가족 3명·보험료 1,200,000원 → 과세표준 34,300,000원·추가 납부 896,500원, 오류 7종, 초기화·쿼리 복원, 순수 함수 9케이스 독립 구현 대조
4-16. **신용카드 할부·수수료 계산기** — 1,200,000원·12개월·연 12% → 첫 회차 112,000원·월 평균 106,500원·마지막 101,000원·총 수수료 78,000원·총 상환액 1,278,000원·납부표 12행, 6개월(42,000원)·24개월(150,000원)·36개월 빠른 버튼, 1,000,000원·12개월(총 수수료 65,000원·마지막 회차 원금 83,337원), 무이자(수수료 0원·월 100,000원), 오류 6종, 초기화·쿼리 복원, 순수 함수 10케이스 독립 구현 대조
4-17. **전월세 전환율 계산기** — 전세 3억·보증금 1억·전환율 5.25%·대출금리 5.0% → 적정 월세 875,000원·전환 대상 2억·연 월세 10,500,000원·전세대출 월 이자 833,333원·차이 +41,667원, 전환율 6% → 1,000,000원·법정 상한 초과 경고, 빠른 버튼 5.25%, 월세→전세(보증금 1억·월세 50만·5.25% → 214,285,714원 / 보증금 1,000만·월세 50만·5% → 130,000,000원), 오류 8종, 초기화·쿼리 복원, 순수 함수 10케이스 독립 구현 대조
4-18. **자동차 취득세·부대비용 계산기** — 출고가 3,000만 원 승용(서울·중형) → 과세표준 27,272,727원·취득세 1,909,090원·공채 3,272,727원·할인 212,727원·부대비용 2,151,817원·총 32,151,817원, 전기차 5,000만 원(140만 원 감면·서울 공채 250만 원 면제 → 1,781,810원), 경차 1,500만 원(전액 면제·공채 0원)·2,500만 원(159,090원), 다자녀 3자녀(1,145,450원)·2자녀(636,360원·1,845,450원), 하이브리드(감면 없음·공채 140만 원 면제), 승합·화물 5%, 경기·부산·대구 공채, 오류 6종, 초기화·쿼리 복원, 순수 함수 16케이스 독립 구현 대조
5. **글자수·바이트 계산기** — 문서 예시(25자/21자/39B/53B), 프리셋 전환(스마트스토어 50자 → 60자 초과 배지·진행 막대), 직접 입력 전환·세는 기준 변경, 1,000바이트·X 가중치 프리셋, 예시 넣기·초기화, 자주 쓴 단어, 줄바꿈·공백 처리, 제한 값 오류, 프리셋·옵션 일치, 순수 함수 24케이스 + 제한 평가 25케이스 독립 구현 대조
6. **이미지 변환기** — PNG(투명) 1200×800·JPG 2000×1500 업로드 → WebP 70%·가로 1000px 변환(1000×667 / 1000×750, 용량 감소), 개별 다운로드 파일을 Pillow로 다시 열어 형식·크기 확인, ZIP 다운로드(무결성·파일명·내용), JPG 전환 시 투명 영역 배경색(#ff0000) 합성·원본 크기 복원, PNG 전환(품질 슬라이더 비활성), ZIP 중복 파일명 `(2)` 처리, 비이미지 파일 오류 표시, 개별 제거·목록 비우기, `buildZip`·`targetSize` 단위 확인
7. **모바일(390px)** — 메뉴 버튼 표시/토글/Escape 닫기, 가로 스크롤 없음
8. **HTML5 파싱** — html5lib 파싱 오류 0 (가이드 12편 포함)

> `adsEnabled: true`(AdSense 승인 후) 상태에서 검증 스크립트를 돌리면 외부 광고 스크립트 요청이 발생해 “외부 요청 0건” 검사는 결과가 달라집니다. 구조 검증은 승인 전 상태(기본값)에서 돌리는 것을 기준으로 했습니다.

## 10. 주의사항

- 모든 계산 결과는 **참고용 추정치**이며 법적·세무·통관 자문이 아닙니다. 페이지마다 면책 안내가 들어 있습니다.
- 세율·면세 한도·마켓 수수료율·프로모션·플랫폼 글자수 제한은 수시로 바뀝니다. 배포 후에도 분기별로 최소 1회 근거 자료와 대조해 갱신하세요.
- 글자수·바이트 계산기의 X 가중치와 인코딩 추정값은 공개 규칙을 바탕으로 한 근사치입니다. 페이지마다 실제 서비스 입력 창의 숫자가 우선이라고 안내합니다.
- 이미지 변환기는 파일당 60MB까지, 브라우저 메모리 한도 안에서 동작합니다. HEIC 등 브라우저가 열지 못하는 형식은 오류로 표시됩니다.
- `404.html`은 루트 기준 링크(`/tools/...`)를 씁니다. 프로젝트 하위 경로(`/저장소이름/`)에 배포하면서 404를 쓰려면 커스텀 도메인을 붙이거나 링크 앞에 저장소 이름을 넣으세요.
- 문의 이메일 기본값 `contact@moatool.example` 은 예시입니다. 실제 운영 전 `--contact-email` 로 바꾸세요.
