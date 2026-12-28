#!/usr/bin/env python3
"""Generate Open Graph images (1200x630) for the MoaTool English pages (/en/).

Usage:
    python3 scripts/make_og_images_en.py
Requires Pillow. Uses the same gradient/brand style as make_og_images.py.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT_DIR = ROOT / "assets" / "img" / "og"

FONT_CANDIDATES = [
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/System/Library/Fonts/AppleSDGothicNeo.ttc",
    "C:/Windows/Fonts/arialbd.ttf",
]

W, H = 1200, 630


def find_font() -> str:
    for p in FONT_CANDIDATES:
        if os.path.exists(p):
            return p
    raise SystemExit("No suitable font found. Add one to FONT_CANDIDATES.")


FONT_PATH = find_font()


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_PATH, size)


def lerp(a: int, b: int, t: float) -> int:
    return int(round(a + (b - a) * t))


def gradient_bg() -> Image.Image:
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


def pick_size(draw, text: str, max_w: int, start: int, floor: int) -> int:
    size = start
    while size > floor and draw.textlength(text, font=font(size)) > max_w:
        size -= 4
    return size


def make_og(filename: str, title: str, subtitle: str, tag: str) -> None:
    img = gradient_bg()
    add_circles(img)
    draw = ImageDraw.Draw(img)

    draw_brand_mark(draw, 72, 58, 60)
    draw.text((150, 64), "MoaTool", font=font(40), fill=(255, 255, 255), stroke_width=1, stroke_fill=(255, 255, 255))
    tw = draw.textlength("MoaTool", font=font(40))
    draw.text((150 + tw + 16, 76), "English", font=font(24), fill=(210, 224, 255))

    tag_font = font(24)
    tag_w = int(draw.textlength(tag, font=tag_font)) + 44
    draw.rounded_rectangle([W - 72 - tag_w, 66, W - 72, 112], radius=23, outline=(255, 255, 255), width=2)
    draw.text((W - 72 - tag_w + 22, 73), tag, font=tag_font, fill=(255, 255, 255))

    lines = title.split("\n")
    longest = max(lines, key=len) if lines else title
    title_size = pick_size(draw, longest, W - 144, 78, 44)
    title_font = font(title_size)
    y = 190
    for line in lines:
        draw.text((72, y), line, font=title_font, fill=(255, 255, 255), stroke_width=2, stroke_fill=(255, 255, 255))
        y += int(title_size * 1.2)

    y += 12
    draw.rounded_rectangle([72, y, 148, y + 6], radius=3, fill=(255, 255, 255))
    y += 30

    sub_font = font(30)
    for line in fit_lines(draw, subtitle, sub_font, W - 144):
        draw.text((72, y), line, font=sub_font, fill=(224, 234, 255))
        y += 44

    foot_font = font(22)
    draw.text((72, H - 62), "Free · No sign-up · Runs in your browser", font=foot_font, fill=(206, 224, 255))

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out = OUT_DIR / filename
    img.save(out, "PNG", optimize=True)
    print("saved", out.relative_to(ROOT))


def main() -> None:
    make_og(
        "og-en-home.png",
        "Everyday math,\nin one place",
        "Percentage · Loan & mortgage · Compound interest · BMI & calories · Unit converter · Age & birthday · Password & picker\nFree, instant and private — no sign-up, nothing uploaded",
        "Free tools",
    )
    make_og(
        "og-en-percentage.png",
        "Percentage &\nDiscount Calculator",
        "Discount price · Percent of a number · Percentage change\nReverse percentage · Target margin price",
        "Calculator",
    )
    make_og(
        "og-en-loan.png",
        "Loan & Mortgage\nPayment Calculator",
        "Equal payment · Equal principal · Interest-only\nMonthly payment · Total interest · Amortization schedule",
        "Calculator",
    )
    make_og(
        "og-en-compound.png",
        "Compound Interest &\nSavings Calculator",
        "Starting amount + monthly contributions · Monthly · Quarterly · Annual\nFuture balance · APY · Total interest · Year-by-year growth table",
        "Calculator",
    )
    make_og(
        "og-en-bmi.png",
        "BMI & Calorie\nCalculator",
        "WHO BMI · BMR (Mifflin-St Jeor) · TDEE\nLose · Maintain · Gain calories · Protein, carbs & fat targets",
        "Health",
    )
    make_og(
        "og-en-units.png",
        "Unit Converter",
        "Length · Weight · Area · Temperature\ncm ↔ ft · kg ↔ lb · ft² ↔ m² · °C ↔ °F ↔ K",
        "Converter",
    )
    make_og(
        "og-en-age.png",
        "Age & Birthday\nCountdown Calculator",
        "Exact age · Days lived · Next birthday countdown\nWeekday born · Zodiac signs · 10,000-day mark",
        "Everyday",
    )
    make_og(
        "og-en-password.png",
        "Strong Password Generator\n& Random Picker",
        "Length 6–64 · Entropy rating · Exclude ambiguous\nPick from a list · Random number · Coin flip",
        "Security",
    )


if __name__ == "__main__":
    main()
