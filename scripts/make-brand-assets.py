"""새 플레이온 로고 이미지 → 브랜드 자산(마크/풀 로고/앱 아이콘) 생성."""
from PIL import Image, ImageDraw
from collections import deque
import os

SRC = "/workspace/attachments/2026-12-12/1951-b8096590f65d4171a1557e5c84a264a8.jpg"
OUTDIR = "/workspace/younggo-academy/public"
ASSETS = "/workspace/younggo-academy/src/assets/brand"
os.makedirs(ASSETS, exist_ok=True)

img = Image.open(SRC).convert("RGB")
W, H = img.size
print("src", img.size)

px = img.load()

def is_bg(p, tol=26):
    r, g, b = p
    return r > 255 - tol and g > 255 - tol and b > 255 - tol and max(r, g, b) - min(r, g, b) < 12

# 1) 배경(흰색) 투명 처리: 테두리에서 시작하는 플러드필
alpha = Image.new("L", (W, H), 255)
ap = alpha.load()
seen = bytearray(W * H)
q = deque()
for x in range(W):
    for y in (0, H - 1):
        q.append((x, y))
for y in range(H):
    for x in (0, W - 1):
        q.append((x, y))
while q:
    x, y = q.popleft()
    i = y * W + x
    if seen[i]:
        continue
    seen[i] = 1
    if not is_bg(px[x, y]):
        continue
    ap[x, y] = 0
    if x > 0: q.append((x - 1, y))
    if x < W - 1: q.append((x + 1, y))
    if y > 0: q.append((x, y - 1))
    if y < H - 1: q.append((x, y + 1))

rgba = img.convert("RGBA")
rgba.putalpha(alpha)

# 2) 내용 경계(마크/워드마크 분리)
def rows_with_content(im, a, x0=0, x1=None, y0=0, y1=None):
    x1 = x1 or im.width
    y1 = y1 or im.height
    ap = a.load()
    rows = []
    for y in range(y0, y1):
        cnt = 0
        for x in range(x0, x1, 2):
            if ap[x, y] > 8:
                cnt += 1
        rows.append(cnt)
    return rows

rows = rows_with_content(rgba, alpha)
# 큰 여백(연속 12행 이상 내용 0)으로 마크와 워드마크를 나눈다
gaps = []
start = None
for y, c in enumerate(rows):
    if c == 0:
        if start is None:
            start = y
    else:
        if start is not None and y - start >= 12:
            gaps.append((start, y))
        start = None
print("gaps", gaps[:6])
mark_bottom = gaps[1][0] if len(gaps) > 1 else int(H * 0.6)
print("mark_bottom", mark_bottom)

def bbox(a, y0, y1):
    ap = a.load()
    minx, miny, maxx, maxy = a.width, a.height, 0, 0
    for y in range(y0, y1):
        for x in range(a.width):
            if ap[x, y] > 8:
                if x < minx: minx = x
                if x > maxx: maxx = x
                if y < miny: miny = y
                if y > maxy: maxy = y
    return (minx, miny, maxx, maxy)

mb = bbox(alpha, 0, mark_bottom)
print("mark bbox", mb)
fb = bbox(alpha, 0, H)
print("full bbox", fb)

# 3) 마크 자산 (정사각, 투명)
mark = rgba.crop((mb[0], mb[1], mb[2] + 1, mb[3] + 1))
mw, mh = mark.size
side = max(mw, mh)
pad = int(side * 0.06)
canvas = Image.new("RGBA", (side + pad * 2, side + pad * 2), (0, 0, 0, 0))
canvas.paste(mark, ((canvas.width - mw) // 2, (canvas.height - mh) // 2), mark)
mark_sq = canvas

def save_square(im, path, size):
    im.resize((size, size), Image.LANCZOS).save(path, optimize=True)
    print("wrote", path, size)

save_square(mark_sq, os.path.join(OUTDIR, "playon-mark.png"), 512)
save_square(mark_sq, os.path.join(ASSETS, "playon-mark.png"), 512)
save_square(mark_sq, os.path.join(OUTDIR, "playon-mark-96.png"), 96)

# 4) 풀 로고 (마크 + 워드마크 세로 조합, 투명)
full = rgba.crop((fb[0], fb[1], fb[2] + 1, fb[3] + 1))
fw, fh = full.size
pad_f = int(fw * 0.05)
fc = Image.new("RGBA", (fw + pad_f * 2, fh + pad_f * 2), (0, 0, 0, 0))
fc.paste(full, (pad_f, pad_f), full)
target_h = 1000
fc = fc.resize((round(fc.width * target_h / fc.height), target_h), Image.LANCZOS)
fc.save(os.path.join(ASSETS, "playon-logo.png"), optimize=True)
print("wrote full logo", fc.size)

# 5) 앱 아이콘 (PWA): 흰 배경 라운드 타일에 마크
def app_icon(size, radius_ratio=0.22, pad_ratio=0.12, bg=(255, 255, 255, 255)):
    tile = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(tile)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * radius_ratio), fill=bg)
    inner = int(size * (1 - pad_ratio * 2))
    m = mark_sq.resize((inner, inner), Image.LANCZOS)
    tile.paste(m, ((size - inner) // 2, (size - inner) // 2), m)
    return tile

app_icon(192).save(os.path.join(OUTDIR, "playon-icon-192.png"), optimize=True)
app_icon(512).save(os.path.join(OUTDIR, "playon-icon-512.png"), optimize=True)
# maskable: 안전 영역(가운데 80%) 안에만 마크, 배경은 꽉 채움
def maskable(size):
    tile = Image.new("RGBA", (size, size), (255, 255, 255, 255))
    inner = int(size * 0.62)
    m = mark_sq.resize((inner, inner), Image.LANCZOS)
    tile.paste(m, ((size - inner) // 2, (size - inner) // 2), m)
    return tile
maskable(512).save(os.path.join(OUTDIR, "playon-icon-maskable-512.png"), optimize=True)
app_icon(180, radius_ratio=0.0).save(os.path.join(OUTDIR, "playon-apple-touch.png"), optimize=True)
print("icons done")
