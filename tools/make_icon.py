import os, sys, math
from PIL import Image, ImageDraw
OUT = sys.argv[1]; SS = 4
BG = (27, 94, 32, 255); FG = (255, 255, 255, 255); LF2 = (200, 230, 201, 255)
def lens(d, bx, by, ang, ln, wd, fill):
    pts = []; ca, sa = math.cos(ang), math.sin(ang)
    for i in range(0, 41):
        t = i / 40.0; w = math.sin(math.pi * t) ** 0.85 * wd / 2; x = t * ln
        pts.append((bx + x * ca - w * sa, by + x * sa + w * ca))
    for i in range(40, -1, -1):
        t = i / 40.0; w = math.sin(math.pi * t) ** 0.85 * wd / 2; x = t * ln
        pts.append((bx + x * ca + w * sa, by + x * sa - w * ca))
    d.polygon(pts, fill=fill)
def sprout(size, scale):
    S = size * SS; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    u = S * scale; cx = S / 2; top = S / 2 - u / 2; bot = S / 2 + u / 2
    sw = u * 0.075
    jy = bot - u * 0.42
    d.line([cx, bot, cx, jy], fill=FG, width=int(sw))
    d.ellipse([cx - sw / 2, bot - sw / 2, cx + sw / 2, bot + sw / 2], fill=FG)
    lens(d, cx, jy + sw * 0.2, math.radians(-148), u * 0.62, u * 0.34, FG)
    lens(d, cx, jy - u * 0.12, math.radians(-38), u * 0.7, u * 0.38, LF2)
    return im.resize((size, size), Image.LANCZOS)
def full(size, rnd):
    base = Image.new('RGBA', (size, size), BG); base.alpha_composite(sprout(size, 0.66))
    if rnd:
        m = Image.new('L', (size * SS, size * SS), 0); ImageDraw.Draw(m).ellipse([0, 0, size * SS - 1, size * SS - 1], fill=255)
        m = m.resize((size, size), Image.LANCZOS); o = Image.new('RGBA', (size, size), (0, 0, 0, 0)); o.paste(base, (0, 0), m); return o
    return base
L = {'mdpi': (48, 108), 'hdpi': (72, 162), 'xhdpi': (96, 216), 'xxhdpi': (144, 324), 'xxxhdpi': (192, 432)}
for k, (a, f) in L.items():
    p = os.path.join(OUT, 'mipmap-' + k); os.makedirs(p, exist_ok=True)
    full(a, False).save(os.path.join(p, 'ic_launcher.png')); full(a, True).save(os.path.join(p, 'ic_launcher_round.png'))
    sprout(f, 0.5).save(os.path.join(p, 'ic_launcher_foreground.png'))
