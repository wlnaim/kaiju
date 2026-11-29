"""Recorta la ilustracion de las escenas 1-8 (sin el panel inferior de narracion)
y la guarda como WebP reducido en assets/scenes/. Uso: python tools/prep_scenes.py"""
import os
from PIL import Image

SRC = os.path.join("..", "GameDesign", "sketches", "escenas")
DST = os.path.join("assets", "scenes")
os.makedirs(DST, exist_ok=True)
for i in range(1, 9):
    im = Image.open(os.path.join(SRC, f"esc{i:02d}.png")).convert("RGB")
    im = im.crop((0, 0, 1080, 1558)).resize((720, 1039), Image.LANCZOS)
    out = os.path.join(DST, f"esc{i:02d}.webp")
    im.save(out, "WEBP", quality=78, method=6)
    print(out, os.path.getsize(out))
