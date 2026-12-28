#!/usr/bin/env python3
"""모아툴 OG 이미지(1200x630)와 앱 아이콘을 생성합니다.

사용법:
    python3 scripts/make_og_images.py

필요 패키지: Pillow (pip install pillow)
한국어 폰트: Noto Sans CJK KR (경로가 다르면 FONT_CANDIDATES에 추가하세요)
"""
from __future__ import annotations

import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "img" / "og"
IMG_DIR = ROOT / "assets" / "img"

FONT_CANDIDATES = [
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc",
    "/System/Library/Fonts/AppleSDGothicNeo.ttc",
    "C:/Windows/Fonts/malgun.ttf",
]

W, H = 1200, 630


def find_font() -> str:
    for p in FONT_CANDIDATES:
        if os.path.exists(p):
            return p
    raise SystemExit("한국어 폰트(Noto Sans CJK KR 등)를 찾지 못했습니다. FONT_CANDIDATES를 확인하세요.")


FONT_PATH = find_font()


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_PATH, size)


def lerp(a: int, b: int, t: float) -> int:
    return int(round(a + (b - a) * t))


def gradient_bg() -> Image.Image:
    # 왼쪽 위 진한 남색 → 가운데 파랑 → 오른쪽 아래 청록
    c0 = (24, 42, 120)
    c1 = (43, 87, 232)
    c2 = (14, 159, 138)
    img = Image.new("RGB", (W, H))
    px = img.load()
    for y in range(H):
        for x in range(W):
            t = (x / W * 0.72) + (y / H * 0.28)
            t = max(0.0, min(1.0, t))
            if t < 0.55:
                k = t / 0.55
                col = (lerp(c0[0], c1[0], k), lerp(c0[1], c1[1], k), lerp(c0[2], c1[2], k))
            else:
                k = (t - 0.55) / 0.45
                col = (lerp(c1[0], c2[0], k), lerp(c1[1], c2[1], k), lerp(c1[2], c2[2], k))
            px[x, y] = col
    return img


def add_circles(img: Image.Image) -> None:
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    d.ellipse([W - 330, -170, W + 170, 330], fill=(255, 255, 255, 22))
    d.ellipse([W - 190, 420, W + 150, 760], fill=(255, 255, 255, 16))
    d.ellipse([-160, H - 200, 180, H + 140], fill=(255, 255, 255, 12))
    img.paste(Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB"), (0, 0))


def draw_brand_mark(draw: ImageDraw.ImageDraw, x: int, y: int, size: int) -> None:
    r = int(size * 0.28)
    draw.rounded_rectangle([x, y, x + size, y + size], radius=r, fill=(255, 255, 255))
    pad = int(size * 0.22)
    gap = int(size * 0.08)
    cell = (size - pad * 2 - gap) // 2
    colors = {
        (0, 0): (43, 87, 232),
        (1, 0): (157, 183, 255),
        (0, 1): (157, 183, 255),
        (1, 1): (43, 87, 232),
    }
    for (cx, cy), col in colors.items():
        x0 = x + pad + cx * (cell + gap)
        y0 = y + pad + cy * (cell + gap)
        draw.rounded_rectangle([x0, y0, x0 + cell, y0 + cell], radius=int(cell * 0.25), fill=col)


def fit_lines(draw: ImageDraw.ImageDraw, text: str, fnt: ImageFont.FreeTypeFont, max_w: int) -> list[str]:
    """공백 기준 줄바꿈. \n 은 그대로 유지."""
    lines: list[str] = []
    for para in text.split("\n"):
        words = para.split(" ")
        cur = ""
        for w in words:
            trial = (cur + " " + w).strip()
            if draw.textlength(trial, font=fnt) <= max_w or not cur:
                cur = trial
            else:
                lines.append(cur)
                cur = w
        lines.append(cur)
    return lines


def make_og(filename: str, title: str, subtitle: str, tag: str) -> None:
    img = gradient_bg()
    add_circles(img)
    draw = ImageDraw.Draw(img)

    # 상단 브랜드
    draw_brand_mark(draw, 72, 58, 60)
    draw.text((150, 64), "모아툴", font=font(36), fill=(255, 255, 255), stroke_width=1, stroke_fill=(255, 255, 255))
    tw = draw.textlength("모아툴", font=font(36))
    draw.text((150 + tw + 14, 74), "MoaTool", font=font(24), fill=(210, 224, 255))

    # 태그(작은 알약)
    tag_font = font(24)
    tag_w = int(draw.textlength(tag, font=tag_font)) + 44
    draw.rounded_rectangle([W - 72 - tag_w, 66, W - 72, 112], radius=23, outline=(255, 255, 255), width=2)
    draw.text((W - 72 - tag_w + 22, 73), tag, font=tag_font, fill=(255, 255, 255))

    # 제목
    title_font = font(76)
    lines = fit_lines(draw, title, title_font, W - 144)
    y = 186
    for line in lines:
        draw.text((72, y), line, font=title_font, fill=(255, 255, 255), stroke_width=2, stroke_fill=(255, 255, 255))
        y += 94

    # 구분선
    y += 14
    draw.rounded_rectangle([72, y, 148, y + 6], radius=3, fill=(255, 255, 255))
    y += 30

    # 부제
    sub_font = font(30)
    for line in fit_lines(draw, subtitle, sub_font, W - 144):
        draw.text((72, y), line, font=sub_font, fill=(224, 234, 255))
        y += 44

    # 하단
    foot_font = font(22)
    draw.text((72, H - 62), "무료 · 회원가입 없음 · 브라우저에서 바로", font=foot_font, fill=(206, 224, 255))

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out = OUT_DIR / filename
    img.save(out, "PNG", optimize=True)
    print("saved", out.relative_to(ROOT))


def make_icon(size: int, out_path: Path) -> None:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = int(size * 0.28)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=(43, 87, 232, 255))
    pad = int(size * 0.24)
    gap = int(size * 0.07)
    cell = (size - pad * 2 - gap) // 2
    colors = {
        (0, 0): (255, 255, 255, 255),
        (1, 0): (157, 183, 255, 255),
        (0, 1): (157, 183, 255, 255),
        (1, 1): (255, 255, 255, 255),
    }
    for (cx, cy), col in colors.items():
        x0 = pad + cx * (cell + gap)
        y0 = pad + cy * (cell + gap)
        d.rounded_rectangle([x0, y0, x0 + cell, y0 + cell], radius=int(cell * 0.24), fill=col)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path, "PNG", optimize=True)
    print("saved", out_path.relative_to(ROOT))


def main() -> None:
    make_og(
        "og-home.png",
        "계산과 변환,\n한곳에 모아툴",
        "관부가세 · 수수료 · 부가세 · 연봉 · 퇴직금 · 실업급여 · 연차수당 · 연말정산 · 주휴수당 · 물타기 · 프리랜서 3.3% · 카드 할부 · 자동차 취득세 · 전월세 전환 · 예적금 · 평수·단위변환 · 만나이·디데이 · BMI\n회원가입 없이 바로 쓰는 무료 웹툴 25종",
        "무료 웹툴",
    )
    make_og(
        "og-customs.png",
        "해외직구\n관부가세 계산기",
        "면세 한도 $150 · 미국 발송 $200\n관세 · 부가세 · 총 결제 예상액",
        "계산기",
    )
    make_og(
        "og-fee.png",
        "마켓 판매 수수료\n순수익 계산기",
        "스마트스토어 · 번개장터 · 크림 · 쿠팡 · eBay\n수수료 · 정산금 · 마진율 · 목표 판매가",
        "계산기",
    )
    make_og(
        "og-charcounter.png",
        "글자수 세기·\n바이트 계산기",
        "공백 포함·제외 · 한글 2바이트 · UTF-8\n자기소개서 · 스마트스토어 상품명 · SNS 제한",
        "계산기",
    )
    make_og(
        "og-image.png",
        "이미지 용량 줄이기\n포맷 변환기",
        "JPG · PNG · WebP · 크기 조정 · ZIP 다운로드\n서버 업로드 없이 브라우저에서",
        "변환기",
    )
    make_og(
        "og-percent.png",
        "퍼센트·할인율\n계산기",
        "할인가 · 전체의 X% · 증감률 · 비율 역산\n목표 마진 판매가까지 한 화면에서",
        "계산기",
    )
    make_og(
        "og-vat.png",
        "부가세 계산기",
        "공급가액 · 부가세 10% · 포함가 역산\n일반과세 · 간이과세 신고 납부세액",
        "계산기",
    )
    make_og(
        "og-loan.png",
        "대출 이자\n계산기",
        "원리금균등 · 원금균등 · 만기일시\n월 상환액 · 총 이자 · 상환 스케줄",
        "계산기",
    )
    make_og(
        "og-salary.png",
        "연봉·월급\n실수령액 계산기",
        "국민연금 · 건강보험 · 소득세 공제 후 월 실수령액\n2026년 요율 · 연봉 구간별 실수령액 표",
        "계산기",
    )
    make_og(
        "og-shipping.png",
        "배대지 부피무게\n해외배송비 계산기",
        "가로×세로×높이 ÷5000 · ÷6000 동시 비교\n실무게·부피무게 적용 판정 · lb↔kg 변환",
        "계산기",
    )
    make_og(
        "og-realestate.png",
        "부동산 중개보수\n취득세 계산기",
        "매매·전세·월세 복비 법정 상한요율\n취득세 1~3% · 지방교육세 · 농어촌특별세",
        "계산기",
    )
    make_og(
        "og-bmi.png",
        "BMI·기초대사량\n칼로리 계산기",
        "아시아-태평양 기준 BMI 판정 · Mifflin-St Jeor\nTDEE · 감량·증량 목표 · 단백질·탄수·지방",
        "계산기",
    )
    make_og(
        "og-datecalc.png",
        "D-Day·날짜·\n만 나이 계산기",
        "디데이 · 100일 · 1주년 · 전역일 · 결혼기념일\n두 날짜 사이 일수·영업일 · 만 나이·띠·다음 생일",
        "계산기",
    )
    make_og(
        "og-savings.png",
        "예금·적금\n만기 이자 계산기",
        "세전 이자 · 이자소득세 · 세후 만기 실수령액\n단리·복리 · 일반과세 15.4% · 세금우대 9.5% · 비과세",
        "계산기",
    )
    make_og(
        "og-unitconverter.png",
        "평수·단위\n변환기",
        "평 ↔ ㎡ · 59㎡·84㎡·114㎡ 국민평형 빠른 변환\nkg↔lb↔g↔oz · cm↔inch↔m↔ft · ℃↔℉",
        "변환기",
    )
    make_og(
        "og-severance.png",
        "퇴직금 계산기",
        "입사일·퇴사일 · 최근 3개월 급여 · 상여금 · 연차수당\n1일 평균임금 · 세전 퇴직금 · 퇴직소득세 · 실수령액",
        "계산기",
    )
    make_og(
        "og-unemployment.png",
        "실업급여\n구직급여 계산기",
        "2026년 1일 상한 68,100원 · 하한 66,048원\n만 나이·가입기간별 소정급여일수 120~270일 · 총 수령액",
        "계산기",
    )
    make_og(
        "og-freelancer.png",
        "프리랜서 3.3%\n원천징수 계산기",
        "계약 금액 → 소득세 3% · 지방소득세 0.3% · 실수령액\n연간 총수입·단순경비율로 종합소득세 예상 환급/추가 납부",
        "계산기",
    )
    make_og(
        "og-installment.png",
        "신용카드 할부\n수수료 계산기",
        "결제 금액 · 할부 2~36개월 · 연 수수료율 · 무이자 할부\n월 납부액 · 총 할부 수수료 · 총 상환액 · 회차별 납부표",
        "계산기",
    )
    make_og(
        "og-rentconversion.png",
        "전월세 전환율\n계산기",
        "전세 ↔ 월세 환산 · 법정 상한 5.25%(기준금리 3.25%+2%)\n적정 월세 · 적정 전세금 · 전세대출 이자 비교",
        "계산기",
    )
    make_og(
        "og-cartax.png",
        "자동차 취득세\n부대비용 계산기",
        "승용 7% · 경차 4% · 전기차 140만원 · 다자녀 3자녀/2자녀 감면\n공채 매입·할인 부담 · 등록 실비 · 총 예상 구매 비용",
        "계산기",
    )
    make_og(
        "og-stockreturn.png",
        "주식·코인 물타기\n평단가·수익률 계산기",
        "평단 70,000원 100주 + 50,000원 100주 → 최종 평단가 60,000원\n목표가 수익률 · 매매 수수료 · 증권거래세 0.20% · 실수령 순수익 · 본전 매도가",
        "계산기",
    )
    make_og(
        "og-annualleave.png",
        "연차 개수·\n미사용 연차수당 계산기",
        "1년 미만 월 1일(최대 11일) · 1년 이상 15일 + 매 2년 1일 가산(최대 25일)\n1일 통상임금 = 월 통상임금 ÷ 209 × 8 · 잔여 연차 · 연차수당",
        "계산기",
    )
    make_og(
        "og-yearendtax.png",
        "2026 연말정산\n예상 환급액 계산기",
        "총급여·부양가족·신용카드·월세·연금저축·IRP·기납부세액\n예상 환급액(13월의 월급) · 공제 한도 달성률",
        "계산기",
    )
    make_og(
        "og-parttimepay.png",
        "2026 최저시급·주휴수당\n알바 월급 계산기",
        "2026 최저시급 10,320원 · 월 환산 2,156,880원\n주휴수당 · 주급 · 4대보험·3.3% 공제 후 실수령액",
        "계산기",
    )
    make_og(
        "og-ddayage.png",
        "만나이·디데이·기념일\n계산기",
        "만 나이 · 띠 · 다음 생일 D-Day · 살아온 날\nD-Day · 100일·1000일 · 1~10주년",
        "계산기",
    )
    make_og(
        "og-guide-customs.png",
        "관부가세 면세한도\n$150 vs $200",
        "미국발 목록통관 $200 · 그 외 $150\n과세가격 · 관세 · 부가세 계산식",
        "가이드",
    )
    make_og(
        "og-guide-smartstore.png",
        "스마트스토어\n상품명 50자 SEO",
        "네이버 쇼핑 검색 SEO 가이드 기준\n키워드 배치 · 좋은 예 · 주의 표현",
        "가이드",
    )
    make_og(
        "og-guide-fee.png",
        "판매 채널 수수료\n비교 (2026)",
        "크림 · 번개장터 · 스마트스토어 · 쿠팡\neBay 수수료율과 10만 원 정산금",
        "가이드",
    )
    make_og(
        "og-guide-resume.png",
        "자소서·SNS\n글자수·바이트 기준",
        "공백 포함·제외 · 한글 2바이트 · UTF-8\n플랫폼별 글자수 제한 총정리",
        "가이드",
    )
    make_og(
        "og-guide-salary.png",
        "연봉 실수령액\n4대보험·식대 절세",
        "국민연금 4.75% · 건강보험 3.595% · 소득세 공제\n비과세 식대 20만 원 절세 효과와 연봉별 실수령액",
        "가이드",
    )
    make_og(
        "og-guide-realestate.png",
        "부동산 복비·\n생애최초 취득세",
        "매매·전세·월세 법정 중개보수 상한요율\n월세 거래금액 환산 · 생애최초 감면 체크리스트",
        "가이드",
    )
    make_og(
        "og-guide-shipping.png",
        "배대지 부피무게\n5000 vs 6000",
        "가로×세로×높이 ÷5000 · ÷6000 비교\n실무게·부피무게 적용과 배송비 아끼는 법",
        "가이드",
    )
    make_og(
        "og-guide-savings.png",
        "예금 vs 적금\n이자·세금 절세",
        "이자소득세 15.4% · 세금우대 9.5% · 비과세 0%\n세후 만기 수령액 계산과 ISA·비과세종합저축 절세 순서",
        "가이드",
    )
    make_og(
        "og-guide-bmi.png",
        "한국인 BMI\n정상 범위와 감량 칼로리",
        "BMI 18.5~23 정상 · 25 이상 비만 1단계\nMifflin-St Jeor BMR · TDEE · 하루 500 kcal 감량",
        "가이드",
    )
    make_og(
        "og-guide-pyeong.png",
        "59㎡·84㎡\n평수 환산표",
        "전용면적·공급면적·계약면적 차이\n84㎡ = 25.41평 · 1평 = 3.305785㎡",
        "가이드",
    )
    make_og(
        "og-guide-severance.png",
        "퇴직금 공식과\n퇴직소득세 절세",
        "평균임금 × 30일 × 재직일수 ÷ 365 · 근속연수공제·환산급여공제\nIRP 과세이연 · 연금 수령 70%·60%·50% 감면",
        "가이드",
    )
    make_og(
        "og-guide-unemployment.png",
        "실업급여 수급 조건\n자진퇴사 예외·신청 절차",
        "18개월 중 피보험단위기간 180일 · 비자발적 이직\n2026년 상한 68,100원 · 하한 66,048원 · 고용24 신청 절차",
        "가이드",
    )
    make_icon(180, IMG_DIR / "apple-touch-icon.png")
    make_icon(32, IMG_DIR / "favicon-32.png")


if __name__ == "__main__":
    main()
