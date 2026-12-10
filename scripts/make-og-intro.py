#!/usr/bin/env python3
"""
make-og-intro.py — 학원 관계자용 소개서(#/intro) 카톡·메일 미리보기 이미지 생성.

실행: python3 scripts/make-og-intro.py
결과: public/og-playon-intro.png (1200×630, index.html 의 og:image)
"""
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 1200, 630
OUT = os.path.join(ROOT, "public", "og-playon-intro.png")

FONT_KR = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"
FALLBACK = "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"


def font(size):
    path = FONT_KR if os.path.exists(FONT_KR) else FALLBACK
    return ImageFont.truetype(path, size)


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


# ── 배경: 대각선 그라데이션 ────────────────────────────────
yy, xx = np.mgrid[0:H, 0:W]
t = ((xx / W) * 0.65 + (yy / H) * 0.35).clip(0, 1)
c1, c2, c3 = (30, 27, 75), (49, 46, 129), (91, 33, 182)
base = np.zeros((H, W, 3), dtype=np.float64)
m1 = t < 0.5
tt = np.where(m1, t * 2, (t - 0.5) * 2)
for i in range(3):
    base[:, :, i] = np.where(m1, c1[i] + (c2[i] - c1[i]) * tt, c2[i] + (c3[i] - c2[i]) * tt)
img = Image.fromarray(base.clip(0, 255).astype(np.uint8), "RGB")

# ── 빛 번짐 ───────────────────────────────────────────────
glow = Image.new("RGB", (W, H), (0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse([W - 420, -320, W + 260, 360], fill=(120, 92, 220))
gd.ellipse([-260, H - 260, 300, H + 280], fill=(40, 120, 190))
glow = glow.filter(ImageFilter.GaussianBlur(120))
img = Image.fromarray(
    np.clip(np.asarray(img, dtype=np.float64) + np.asarray(glow, dtype=np.float64) * 0.55, 0, 255).astype(np.uint8),
    "RGB",
)

draw = ImageDraw.Draw(img)


def tw(s, size, bold=0):
    return draw.textlength(s, font=font(size)) + bold * 2


def text(x, y, s, size, fill, bold=0, anchor="la"):
    draw.text((x, y), s, font=font(size), fill=fill, anchor=anchor, stroke_width=bold, stroke_fill=fill)


def gradient_text(x, y, s, size, bold=0, c_from=(165, 180, 252), c_to=(251, 207, 232)):
    f = font(size)
    w = int(math.ceil(draw.textlength(s, font=f))) + bold * 2 + 6
    h = int(size * 1.4)
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).text((bold, 0), s, font=f, fill=255, stroke_width=bold, stroke_fill=255)
    grad = Image.new("RGB", (w, h), c_from)
    gd = ImageDraw.Draw(grad)
    for i in range(w):
        gd.line([(i, 0), (i, h)], fill=lerp(c_from, c_to, i / max(w - 1, 1)))
    img.paste(grad, (x, y), mask)


# ── 반투명 판(칩·배지)은 RGBA 오버레이로 합성 ──────────────
overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
od = ImageDraw.Draw(overlay)

# ── 브랜드 ────────────────────────────────────────────────
tile = 74
tile_img = Image.new("RGBA", (tile, tile), (0, 0, 0, 0))
ImageDraw.Draw(tile_img).rounded_rectangle([0, 0, tile - 1, tile - 1], radius=18, fill=(255, 255, 255, 255))
mark = Image.open(os.path.join(ROOT, "src", "assets", "brand", "playon-mark.png")).convert("RGB")
mw = tile - 16
mark = mark.resize((mw, int(mark.height * mw / mark.width)), Image.LANCZOS)
tile_img.paste(mark, ((tile - mw) // 2, (tile - mark.height) // 2))
img.paste(tile_img, (64, 48), tile_img)

# 상단 배지
pill = "영어 학습 · 출결 · 수납 올인원"
pw = tw(pill, 16, bold=1)
od.rounded_rectangle([W - 64 - pw - 34, 56, W - 64, 98], radius=21, fill=(255, 255, 255, 34), outline=(255, 255, 255, 80), width=1)

# ── 핵심 칩 ───────────────────────────────────────────────
chips = [
    "8종 게임 · 218문항",
    "결석 → 보강 미션 자동 발급",
    "학부모 알림 건당 0원",
    "3D AI 아바타 튜터",
    "10종 홈페이지 · 전용 앱",
]
cx, cy = 64, 432
for label in chips:
    cw = tw(label, 17, bold=1) + 34
    if cx + cw > W - 64:
        cx, cy = 64, cy + 50
    od.rounded_rectangle([cx, cy, cx + cw, cy + 42], radius=12, fill=(255, 255, 255, 30), outline=(255, 255, 255, 72), width=1)
    cx += cw + 10

img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
draw = ImageDraw.Draw(img)

text(158, 54, "PLAYON", 34, (255, 255, 255), bold=1)
text(160, 96, "학원 관계자용 소개서", 16, (199, 210, 254))
text(W - 64 - pw - 17, 77, pill, 16, (226, 232, 240), bold=1, anchor="lm")

# ── 헤드라인 ──────────────────────────────────────────────
text(64, 166, "외우기 싫어하는 학생도,", 56, (255, 255, 255), bold=2)
gradient_text(64, 240, "게임으로 바꾸면 스스로 합니다", 56, bold=2)

# ── 서브 문장 (강조 구간만 굵게) ───────────────────────────
seg1, seg2, seg3 = "우리 학원 전용 ", "학습 · 출결 · 수납 플랫폼", " — 학생은 게임으로, 원장님은 화면 하나로"
sx = 66
text(sx, 352, seg1, 22, (224, 231, 255))
sx += tw(seg1, 22)
text(sx, 352, seg2, 22, (255, 255, 255), bold=1)
sx += tw(seg2, 22, bold=1)
text(sx, 352, seg3, 22, (224, 231, 255))

# 칩 라벨 (오버레이 위에 다시 그림)
text(64, 0, "", 1, (255, 255, 255))  # noop: keep draw state simple
cy = 432
cx = 64
for label in chips:
    cw = tw(label, 17, bold=1) + 34
    if cx + cw > W - 64:
        cx, cy = 64, cy + 50
    text(cx + 17, cy + 21, label, 17, (238, 242, 255), bold=1, anchor="lm")
    cx += cw + 10

# ── 하단 ─────────────────────────────────────────────────
draw.line([(64, 548), (W - 64, 548)], fill=(255, 255, 255, 60), width=1)
text(64, 580, "henry88587113-tech.github.io/younggo-academy/#/intro", 17, (199, 210, 254), bold=1, anchor="lm")
live = "● Cloud Firestore 실서버 가동 중"
text(W - 64 - tw(live, 16, bold=1), 580, live, 16, (110, 231, 183), bold=1, anchor="lm")

img.save(OUT, optimize=True)
print("wrote", OUT, os.path.getsize(OUT), "bytes")
