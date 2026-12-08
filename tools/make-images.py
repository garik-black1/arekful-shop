"""Генерация OG-обложки и apple-touch-icon для Arekful_shop.

Запуск:
  python tools/make-images.py
Требуется Pillow (входит в bundled Python).
"""
from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT / "assets" / "img"
IMG.mkdir(parents=True, exist_ok=True)

PAPER = (7, 8, 9)
INK = (244, 241, 234)
ACID = (201, 247, 63)
CLAY = (255, 107, 61)
MUTED = (154, 148, 138)

FONTS = Path("C:/Windows/Fonts")


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    path = FONTS / name
    if path.exists():
        return ImageFont.truetype(str(path), size)
    return ImageFont.load_default(size=size)


def radial_orb(size: int) -> Image.Image:
    """Мягкий градиентный шар без numpy."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = img.load()
    cx = cy = size / 2
    radius = size / 2
    for y in range(size):
        for x in range(size):
            dx, dy = x - cx, y - cy
            dist = math.hypot(dx, dy) / radius
            if dist > 1:
                continue
            # свет сверху-слева, тень снизу
            light = max(0.0, 1.0 - math.hypot(dx + size * 0.16, dy + size * 0.2) / (size * 0.72))
            t = max(0.0, 1.0 - dist)
            r = int(18 + 190 * light * t + 30 * t)
            g = int(20 + 235 * light * t + 90 * t)
            b = int(16 + 70 * light * t + 20 * t)
            a = int(255 * (1.0 - dist) ** 0.55)
            px[x, y] = (min(r, 255), min(g, 255), min(b, 255), a)
    return img


def make_og() -> None:
    w, h = 1200, 630
    img = Image.new("RGB", (w, h), PAPER)
    d = ImageDraw.Draw(img)

    # тонкая рамка
    d.rectangle([22, 22, w - 22, h - 22], outline=(34, 38, 34), width=1)

    f_label = font("consola.ttf", 17)
    f_brand = font("georgia.ttf", 88)
    f_head = font("georgia.ttf", 44)
    f_head_it = font("georgiai.ttf", 44)
    f_body = font("arial.ttf", 20)
    f_mono = font("consola.ttf", 16)

    d.text((72, 64), "IT-СТУДИЯ ДЛЯ МАЛОГО БИЗНЕСА · РОССИЯ", font=f_label, fill=MUTED)

    # бренд
    x = 70
    y = 108
    for part, color in (("arekful", INK), ("_", CLAY), ("shop", INK)):
        d.text((x, y), part, font=f_brand, fill=color)
        x += d.textlength(part, font=f_brand)

    # заголовок
    d.text((72, 248), "Цифровые продукты", font=f_head, fill=INK)
    d.text((72, 306), "для малого", font=f_head_it, fill=ACID)
    tw = d.textlength("для малого ", font=f_head_it)
    d.text((72 + tw, 306), "бизнеса", font=f_head, fill=INK)

    # список услуг
    d.text((72, 412), "TELEGRAM-БОТЫ · MINI APPS · САЙТЫ", font=f_mono, fill=MUTED)
    d.text((72, 440), "АВТОМАТИЗАЦИЯ · CRM · AI", font=f_mono, fill=MUTED)

    # нижняя строка
    d.line([(72, 500), (760, 500)], fill=(42, 46, 40), width=1)
    d.text((72, 522), "от 6 000 ₽ · запуск от 3 дней", font=f_body, fill=INK)
    d.text((72, 556), "arekful.shop", font=f_mono, fill=MUTED)

    # орб справа
    orb = radial_orb(360)
    img.paste(orb, (780, 120), orb)
    ring = ImageDraw.Draw(img)
    ring.ellipse([(760, 100), (1160, 500)], outline=(40, 46, 40), width=1)
    ring.ellipse([(750, 90), (1170, 510)], outline=(40, 46, 40), width=1)

    # подпись поверх орба
    d = ImageDraw.Draw(img)
    d.text((890, 404), "DIGITAL", font=f_mono, fill=INK)
    d.text((890, 424), "PRODUCTS", font=f_mono, fill=INK)

    img.save(IMG / "og-cover.png", "PNG", optimize=True)
    print("ok og-cover.png", (IMG / "og-cover.png").stat().st_size)


def make_icon() -> None:
    size = 180
    img = Image.new("RGB", (size, size), INK)
    d = ImageDraw.Draw(img)

    cx = cy = size / 2
    points = []
    for i in range(8):
        angle = math.pi / 4 * i - math.pi / 2
        r = 64 if i % 2 == 0 else 18
        points.append((cx + r * math.cos(angle), cy + r * math.sin(angle)))
    d.polygon(points, fill=ACID)
    d.rectangle([54, 138, 126, 144], fill=CLAY)

    img.save(IMG / "apple-touch-icon.png", "PNG", optimize=True)
    print("ok apple-touch-icon.png", (IMG / "apple-touch-icon.png").stat().st_size)


if __name__ == "__main__":
    make_og()
    make_icon()
