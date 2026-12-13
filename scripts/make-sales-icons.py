#!/usr/bin/env python3
"""영고 통합 영업센터 PWA 아이콘 생성
   → public/sales/icon-192.png, icon-512.png, icon-maskable-512.png

- 네이비 배경(#0f172a 계열) + 에메랄드/골드 'YG' 모노그램
- 본사 로고(YG 민트 그라데이션 마크)와 같은 결로 맞춘다.
"""
import os

from PIL import Image, ImageDraw, ImageFont, ImageFilter

FONT = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"

NAVY_TOP = (22, 51, 79)      # #16334f
NAVY_MID = (15, 23, 42)      # #0f172a
NAVY_BOT = (8, 17, 31)       # #08111f
EMERALD_A = (74, 240, 190)
EMERALD_B = (0, 168, 132)
GOLD_A = (255, 209, 92)
GOLD_B = (222, 152, 0)


def lerp(c1, c2, t):
    return tuple(round(a + (b - a) * t) for a, b in zip(c1, c2))


def vertical_bg(size):
    img = Image.new("RGB", (size, size), NAVY_MID)
    d = ImageDraw.Draw(img)
    for y in range(size):
        t = y / (size - 1)
        c = lerp(NAVY_TOP, NAVY_MID, t / 0.55) if t < 0.55 else lerp(NAVY_MID, NAVY_BOT, (t - 0.55) / 0.45)
        d.line([(0, y), (size, y)], fill=c)
    glow = Image.new("L", (size, size), 0)
    gd = ImageDraw.Draw(glow)
    gd.ellipse([-size * 0.45, -size * 0.55, size * 0.62, size * 0.52], fill=70)
    glow = glow.filter(ImageFilter.GaussianBlur(size * 0.16))
    tint = Image.new("RGB", (size, size), (0, 200, 150))
    return Image.composite(Image.blend(img, tint, 0.35), img, glow)


def gradient(size, c1, c2, diag=True):
    grad = Image.new("RGB", (size, size))
    gd = ImageDraw.Draw(grad)
    if diag:
        for i in range(size * 2):
            gd.line([(i, 0), (0, i)], fill=lerp(c1, c2, i / (size * 2 - 1)))
    else:
        for y in range(size):
            gd.line([(0, y), (size, y)], fill=lerp(c1, c2, y / (size - 1)))
    return grad.convert("RGBA")


def paint(mask, c1, c2, size, diag=True):
    out = gradient(size, c1, c2, diag)
    out.putalpha(mask)
    return out


def shift(img, dx, dy):
    out = Image.new(img.mode, img.size, 0)
    out.paste(img, (dx, dy))
    return out


def render(size=512, padding=0.17, kern=0.02):
    """padding: 캔버스 한 변 대비 여백 비율(마스커블은 크게). kern: 글자 커닝(캡높이 대비)."""
    box = size * (1 - padding * 2)
    texts = ["Y", "G"]

    probe = ImageDraw.Draw(Image.new("L", (1, 1)))
    ref = 100
    ref_font = ImageFont.truetype(FONT, ref)
    ref_boxes = [probe.textbbox((0, 0), t, font=ref_font) for t in texts]
    ref_w = sum(b[2] - b[0] for b in ref_boxes) + kern * ref * (len(texts) - 1)
    ref_cap = max(b[3] - b[1] for b in ref_boxes)
    font_px = int(box / max(ref_w / ref, ref_cap / ref))
    font = ImageFont.truetype(FONT, font_px)

    boxes = [probe.textbbox((0, 0), t, font=font) for t in texts]
    widths = [b[2] - b[0] for b in boxes]
    gaps = int(font_px * kern)
    total_w = sum(widths) + gaps * (len(texts) - 1)
    cap_top = min(b[1] for b in boxes)
    cap_bottom = max(b[3] for b in boxes)
    cap_h = cap_bottom - cap_top

    x = (size - total_w) // 2 - cap_top  # textbbox 좌측 오프셋 보정은 아래에서
    # 각 글자를 자기 bbox 기준으로 정확히 배치
    x = (size - total_w) // 2
    y_top = (size - cap_h) // 2 - cap_top
    y_top -= int(size * 0.035)  # 액센트 바 자리만큼 글자를 살짝 위로

    y_mask = Image.new("L", (size, size), 0)
    g_mask = Image.new("L", (size, size), 0)
    yd = ImageDraw.Draw(y_mask)
    gd = ImageDraw.Draw(g_mask)

    yd.text((x - boxes[0][0], y_top), "Y", font=font, fill=255)
    xg = x + widths[0] + gaps
    gd.text((xg - boxes[1][0], y_top), "G", font=font, fill=255)

    # 아래 액센트 바 (에메랄드 → 골드)
    bar_w = int(total_w * 0.46)
    bar_h = max(4, int(size * 0.024))
    bar_x = (size - bar_w) // 2
    bar_y = y_top + cap_bottom + int(size * 0.055)
    bar_mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(bar_mask).rounded_rectangle(
        [bar_x, bar_y, bar_x + bar_w, bar_y + bar_h], radius=bar_h // 2, fill=255
    )

    # 전체 잉크를 캔버스 정중앙에 맞춘다
    union = Image.new("L", (size, size), 0)
    for m in (y_mask, g_mask, bar_mask):
        union.paste(m, (0, 0), m)
    l, t, r, b = union.getbbox()
    dx = round(size / 2 - (l + r) / 2)
    dy = round(size / 2 - (t + b) / 2)
    y_mask, g_mask, bar_mask = shift(y_mask, dx, dy), shift(g_mask, dx, dy), shift(bar_mask, dx, dy)

    img = vertical_bg(size).convert("RGBA")

    # 글자 그림자
    shadow_mask = Image.new("L", (size, size), 0)
    shadow_mask.paste(y_mask, (0, 0), y_mask)
    shadow_mask.paste(g_mask, (0, 0), g_mask)
    shadow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    shadow.putalpha(shadow_mask.point(lambda v: int(v * 0.5)))
    shadow = shadow.filter(ImageFilter.GaussianBlur(size * 0.016))
    img.alpha_composite(shadow, (0, int(size * 0.012)))

    img.alpha_composite(paint(y_mask, EMERALD_A, EMERALD_B, size))
    img.alpha_composite(paint(g_mask, GOLD_A, GOLD_B, size))
    img.alpha_composite(paint(bar_mask, EMERALD_A, GOLD_A, size, diag=False))
    return img


def save(img, path, size):
    img.resize((size, size), Image.LANCZOS).save(path, "PNG", optimize=True)
    print("wrote", path)


if __name__ == "__main__":
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "sales")
    os.makedirs(out, exist_ok=True)
    base = render(512, padding=0.17)
    save(base, os.path.join(out, "icon-512.png"), 512)
    save(base, os.path.join(out, "icon-192.png"), 192)
    # 안드로이드 적응형(마스커블)용: 안전 영역 안쪽으로 더 줄인다.
    save(render(512, padding=0.26), os.path.join(out, "icon-maskable-512.png"), 512)
