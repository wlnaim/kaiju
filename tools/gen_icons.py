"""Genera icons/icon-192.png e icon-512.png (Bombo low-poly sobre pradera). Uso: python tools/gen_icons.py"""
import os
from PIL import Image, ImageDraw, ImageFont

S = 1024


def build():
    im = Image.new("RGB", (S, S), "#B6DEF3")
    d = ImageDraw.Draw(im)
    for y in range(S):  # cielo en degradado
        t = y / S
        c = (int(182 + 38 * t), int(222 + 17 * t), int(243 + 5 * t))
        d.line([(0, y), (S, y)], fill=c)
    d.rectangle([0, 620, S, S], fill="#8BD448")
    d.rectangle([0, 560, S, 620], fill="#E8C65A")
    d.rectangle([0, 596, S, 620], fill="#B7C85A")
    # Bombo de perfil en la zona segura (80 % central)
    u = 270
    cx, gy = 520, 790

    def P(pts):
        return [(cx + x * u, gy - y * u) for x, y in pts]

    ink = "#4B6140"
    d.ellipse([cx - 1.25 * u, gy - 0.1 * u, cx + 1.3 * u, gy + 0.32 * u], fill="#6FA83B")
    d.polygon(P([(-0.62, 0.52), (-1.05, 0.38), (-1.3, 0.2), (-1.14, 0.12), (-0.8, 0.18), (-0.5, 0.24)]), fill="#98AF8A", outline=ink)
    d.polygon(P([(-1.3, 0.2), (-1.44, 0.31), (-1.52, 0.18), (-1.4, 0.08), (-1.2, 0.12)]), fill="#52C9C4", outline="#1E7F7C")
    for x in (-0.26, 0.52):
        d.polygon(P([(x, 0.34), (x + 0.17, 0.34), (x + 0.17, 0.0), (x, 0.0)]), fill="#7F9873", outline=ink)
    d.polygon(P([(-0.72, 0.4), (0.74, 0.4), (0.66, 0.22), (0.1, 0.16), (-0.5, 0.2)]), fill="#8CA57F", outline=ink)
    d.polygon(P([(-0.72, 0.4), (-0.66, 0.62), (-0.35, 0.8), (0.1, 0.86), (0.5, 0.8), (0.72, 0.62), (0.74, 0.4)]), fill="#A9BD9A", outline=ink)
    d.polygon(P([(0.0, 0.86), (0.5, 0.8), (0.74, 0.62), (0.74, 0.4), (0.2, 0.4)]), fill="#93AA85")
    d.polygon(P([(-0.4, 0.27), (0.5, 0.27), (0.44, 0.17), (-0.3, 0.17)]), fill="#D4DFBD")
    for px, py, r in [(-0.44, 0.8, 0.17), (-0.2, 0.86, 0.19), (0.04, 0.89, 0.2), (0.3, 0.85, 0.16)]:
        d.polygon(P([(px - r, py), (px - r / 2, py + r * 0.8), (px + r / 2, py + r * 0.8), (px + r, py), (px + r / 2, py - r * 0.8), (px - r / 2, py - r * 0.8)]), fill="#7FA05C", outline="#3F6A2A")
    for x in (0.0, 0.5):
        d.polygon(P([(x - 0.0 + 0.0, 0.34), (x + 0.17, 0.34), (x + 0.17, 0.0), (x, 0.0)]), fill="#A3B994", outline=ink)
    d.polygon(P([(0.62, 0.62), (0.72, 0.88), (0.95, 0.97), (1.12, 0.89), (1.16, 0.7), (1.1, 0.52), (0.8, 0.48)]), fill="#A9BD9A", outline=ink)
    d.polygon(P([(1.0, 0.78), (1.36, 0.76), (1.42, 0.6), (1.34, 0.46), (1.0, 0.46)]), fill="#9DB490", outline=ink)
    d.line(P([(1.04, 0.55), (1.4, 0.62)]), fill="#223322", width=8)
    ex, ey = cx + 0.96 * u, gy - 0.84 * u
    d.ellipse([ex - 24, ey - 24, ex + 24, ey + 24], fill="white", outline="#223322", width=4)
    d.ellipse([ex - 4, ey - 12, ex + 14, ey + 10], fill="#111111")
    for cxp, cyp, r in [(0.56, 0.98, 0.09), (0.44, 0.95, 0.07), (0.66, 1.06, 0.07)]:
        d.polygon(P([(cxp, cyp + r * 1.6), (cxp + r, cyp), (cxp, cyp - r * 1.3), (cxp - r, cyp)]), fill="#6FD0CE", outline="#1E7F7C")
    # cinta roja
    d.polygon([(130, 160), (894, 130), (902, 270), (138, 300)], fill="#E53935")
    try:
        f = ImageFont.truetype("C:/Windows/Fonts/consolab.ttf", 118)
    except OSError:
        f = ImageFont.load_default()
    txt = "KAIJU"
    w = d.textlength(txt, font=f)
    d.text((516 - w / 2, 148), txt, font=f, fill="white")
    return im


if __name__ == "__main__":
    os.makedirs("icons", exist_ok=True)
    big = build()
    for n in (512, 192):
        out = os.path.join("icons", f"icon-{n}.png")
        big.resize((n, n), Image.LANCZOS).save(out, optimize=True)
        print(out, os.path.getsize(out))
