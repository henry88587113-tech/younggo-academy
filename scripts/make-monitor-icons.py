#!/usr/bin/env python3
"""배움누리 통합 관제탑 아이콘 생성

  · 512·192 (일반) + 512 maskable(안전영역 여유) + icon.svg
  · 신호등 3색(빨강·노랑·초록)을 세로로 세운 '관제 신호' 모양
"""
from PIL import Image, ImageDraw, ImageFilter
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', 'public', 'monitor'))
os.makedirs(OUT, exist_ok=True)

NAVY_TOP = (16, 32, 56)
NAVY_BOT = (7, 16, 30)
GREEN = (18, 217, 152)
RED = (240, 62, 92)
AMBER = (247, 176, 40)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def make(size, content=0.78, rounded=True):
    S = size * 4  # 4배로 그린 뒤 줄여서 부드럽게
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # 배경 (둥근 사각형 + 위→아래 그라데이션)
    grad = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for y in range(S):
        gd.line([(0, y), (S, y)], fill=lerp(NAVY_TOP, NAVY_BOT, y / S) + (255,))
    if rounded:
        mask = Image.new('L', (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.235), fill=255)
    else:
        mask = Image.new('L', (S, S), 255)
    img.paste(grad, (0, 0), mask)

    # 안쪽 신호등 본체
    bw = int(S * 0.40 * content / 0.78)
    bh = int(S * 0.62 * content / 0.78)
    bx = (S - bw) // 2
    by = (S - bh) // 2
    body = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    bd = ImageDraw.Draw(body)
    bd.rounded_rectangle([bx, by, bx + bw, by + bh], radius=int(bw * 0.36), fill=(9, 20, 36, 255))
    bd.rounded_rectangle([bx, by, bx + bw, by + bh], radius=int(bw * 0.36), outline=(38, 64, 96, 255), width=max(2, S // 150))
    img.alpha_composite(body)

    # 신호 3개: 빨강(흐림) · 노랑(흐림) · 초록(켜짐)
    r = int(bw * 0.265)
    cx = S // 2
    ys = [by + int(bh * 0.20), by + int(bh * 0.50), by + int(bh * 0.80)]
    colors = [(RED, 0.34), (AMBER, 0.34), (GREEN, 1.0)]
    for (col, alpha), cy in zip(colors, ys):
        if alpha >= 1.0:
            glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
            ImageDraw.Draw(glow).ellipse([cx - int(r * 2.05), cy - int(r * 2.05), cx + int(r * 2.05), cy + int(r * 2.05)],
                                         fill=col + (70,))
            glow = glow.filter(ImageFilter.GaussianBlur(S * 0.018))
            img.alpha_composite(glow)
        layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(layer).ellipse([cx - r, cy - r, cx + r, cy + r],
                                      fill=col + (int(255 * max(alpha, 0.30)),))
        img.alpha_composite(layer)

    return img.resize((size, size), Image.LANCZOS)


for size, name, content, rounded in [
    (512, 'icon-512.png', 0.78, True),
    (192, 'icon-192.png', 0.78, True),
    (512, 'icon-maskable-512.png', 0.60, False),
    (96, 'icon-96.png', 0.80, True),
]:
    make(size, content=content, rounded=rounded).save(os.path.join(OUT, name))
    print('saved', name, size)

svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="배움누리 통합 관제탑">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#102038"/><stop offset="1" stop-color="#07101e"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#12d998" stop-opacity=".55"/><stop offset="1" stop-color="#12d998" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="120" fill="url(#bg)"/>
  <rect x="154" y="99" width="204" height="314" rx="74" fill="#091424" stroke="#264060" stroke-width="6"/>
  <circle cx="256" cy="161" r="30" fill="#f03e5c" fill-opacity=".34"/>
  <circle cx="256" cy="256" r="30" fill="#f7b028" fill-opacity=".34"/>
  <circle cx="256" cy="351" r="64" fill="url(#glow)"/>
  <circle cx="256" cy="351" r="32" fill="#12d998"/>
</svg>
'''
with open(os.path.join(OUT, 'icon.svg'), 'w', encoding='utf-8') as f:
    f.write(svg)
print('saved icon.svg')
