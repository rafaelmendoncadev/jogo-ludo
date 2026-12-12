#!/usr/bin/env python3
"""Gera todos os icones multiplataforma (Web, Linux e Android) a partir de um conceito vetorial unificado."""

import os
import shutil
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent

# Paleta oficial do Jogo de Ludo
BG_DARK = (12, 26, 30, 255)        # #0C1A1E
BG_DARK_LIGHT = (20, 41, 48, 255)  # #142930
GOLD = (228, 168, 39, 255)         # #E4A827
IVORY = (246, 242, 232, 255)       # #F6F2E8
IVORY_BORDER = (216, 208, 190, 255)
RED = (214, 50, 60, 255)           # #D6323C
GREEN = (22, 152, 89, 255)         # #169859
YELLOW = (224, 159, 21, 255)       # #E09F15
BLUE = (30, 102, 208, 255)         # #1E66D0
WHITE = (255, 253, 248, 255)


def draw_ludo_emblem(size: int, with_outer_badge: bool = True, circle_mask: bool = False, padding_ratio: float = 0.0) -> Image.Image:
    """Desenha o emblema do Jogo de Ludo com supersampling 4x."""
    scale = 4
    S = size * scale
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0) if with_outer_badge or circle_mask else BG_DARK)
    draw = ImageDraw.Draw(img)

    pad = S * padding_ratio
    avail = S - 2 * pad

    def pt(v: float) -> float:
        return pad + (v / 512.0) * avail

    if with_outer_badge:
        # Moldura externa arredondada com filete dourado
        r_badge = avail * (108.0 / 512.0)
        draw.rounded_rectangle(
            [pt(16), pt(16), pt(496), pt(496)],
            radius=r_badge,
            fill=BG_DARK_LIGHT,
            outline=GOLD,
            width=max(2, round(avail * (14.0 / 512.0))),
        )

    # Tabuleiro marfim interno
    b0, b1 = pt(72), pt(440)
    r_board = avail * (42.0 / 512.0)
    draw.rounded_rectangle(
        [b0, b0, b1, b1],
        radius=r_board,
        fill=IVORY,
        outline=IVORY_BORDER,
        width=max(1, round(avail * (6.0 / 512.0))),
    )

    # Quatro bases coloridas
    r_yard = avail * (22.0 / 512.0)
    r_inner = avail * (16.0 / 512.0)
    yards = [
        (88, 88, 220, 220, RED, 154, 154),
        (292, 88, 424, 220, GREEN, 358, 154),
        (292, 292, 424, 424, YELLOW, 358, 358),
        (88, 292, 220, 424, BLUE, 154, 358),
    ]
    for x0, y0, x1, y1, color, cx, cy in yards:
        draw.rounded_rectangle([pt(x0), pt(y0), pt(x1), pt(y1)], radius=r_yard, fill=color)
        draw.rounded_rectangle(
            [pt(x0 + 22), pt(y0 + 22), pt(x1 - 22), pt(y1 - 22)],
            radius=r_inner,
            fill=WHITE,
        )
        # Peca esmaltada central na base
        pr = avail * (24.0 / 512.0)
        pw = max(1, round(avail * (6.0 / 512.0)))
        draw.ellipse(
            [pt(cx) - pr, pt(cy) - pr, pt(cx) + pr, pt(cy) + pr],
            fill=color,
            outline=(255, 255, 255, 255),
            width=pw,
        )

    # Retas finais
    r_strip = max(2, avail * (6.0 / 512.0))
    draw.rounded_rectangle([pt(102), pt(242), pt(212), pt(270)], radius=r_strip, fill=RED)
    draw.rounded_rectangle([pt(242), pt(102), pt(270), pt(212)], radius=r_strip, fill=GREEN)
    draw.rounded_rectangle([pt(300), pt(242), pt(410), pt(270)], radius=r_strip, fill=YELLOW)
    draw.rounded_rectangle([pt(242), pt(300), pt(270), pt(410)], radius=r_strip, fill=BLUE)

    # Centro de chegada com 4 triangulos
    c0, c1, mid = pt(212), pt(300), pt(256)
    draw.polygon([(c0, c0), (mid, mid), (c0, c1)], fill=RED)
    draw.polygon([(c0, c0), (c1, c0), (mid, mid)], fill=GREEN)
    draw.polygon([(c1, c0), (c1, c1), (mid, mid)], fill=YELLOW)
    draw.polygon([(c0, c1), (mid, mid), (c1, c1)], fill=BLUE)
    draw.rounded_rectangle(
        [c0, c0, c1, c1],
        radius=avail * (10.0 / 512.0),
        outline=BG_DARK,
        width=max(1, round(avail * (6.0 / 512.0))),
    )

    # Medalhao central dourado
    mr = avail * (18.0 / 512.0)
    ir = avail * (7.0 / 512.0)
    draw.ellipse(
        [mid - mr, mid - mr, mid + mr, mid + mr],
        fill=BG_DARK,
        outline=GOLD,
        width=max(1, round(avail * (5.0 / 512.0))),
    )
    draw.ellipse([mid - ir, mid - ir, mid + ir, mid + ir], fill=GOLD)

    if circle_mask:
        mask = Image.new("L", (S, S), 0)
        md = ImageDraw.Draw(mask)
        margin = S * 0.04
        md.ellipse([margin, margin, S - margin, S - margin], fill=255)
        result = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        result.paste(img, (0, 0), mask)
        img = result

    return img.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    # 1. Public Web assets
    public_dir = ROOT / "public"
    public_dir.mkdir(parents=True, exist_ok=True)
    draw_ludo_emblem(64, with_outer_badge=True).save(public_dir / "favicon.png")
    draw_ludo_emblem(512, with_outer_badge=True).save(public_dir / "icon-512.png")

    # 2. Linux hicolor icon set + SVG
    linux_icons_dir = ROOT / "linux" / "icons"
    linux_icons_dir.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ROOT / "assets" / "icons" / "jogo-ludo.svg", linux_icons_dir / "jogo-ludo.svg")
    for sz in (16, 32, 48, 64, 128, 256, 512):
        sz_dir = linux_icons_dir / f"{sz}x{sz}"
        sz_dir.mkdir(parents=True, exist_ok=True)
        draw_ludo_emblem(sz, with_outer_badge=True).save(sz_dir / "jogo-ludo.png")

    # 3. Android mipmap + adaptive icons + splash
    res_dir = ROOT / "android" / "app" / "src" / "main" / "res"
    densities = {
        "mipmap-mdpi": (48, 108),
        "mipmap-hdpi": (72, 162),
        "mipmap-xhdpi": (96, 216),
        "mipmap-xxhdpi": (144, 324),
        "mipmap-xxxhdpi": (192, 432),
    }

    for folder, (legacy_sz, fg_sz) in densities.items():
        d = res_dir / folder
        d.mkdir(parents=True, exist_ok=True)
        draw_ludo_emblem(legacy_sz, with_outer_badge=True).save(d / "ic_launcher.png")
        draw_ludo_emblem(legacy_sz, with_outer_badge=False, circle_mask=True, padding_ratio=0.04).save(d / "ic_launcher_round.png")
        # Foreground adaptive icon (safe zone 66/108 -> ~18% padding each side)
        draw_ludo_emblem(fg_sz, with_outer_badge=False, padding_ratio=0.19).save(d / "ic_launcher_foreground.png")

    anydpi = res_dir / "mipmap-anydpi-v26"
    anydpi.mkdir(parents=True, exist_ok=True)
    adaptive_xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
"""
    (anydpi / "ic_launcher.xml").write_text(adaptive_xml, encoding="utf-8")
    (anydpi / "ic_launcher_round.xml").write_text(adaptive_xml, encoding="utf-8")

    values_dir = res_dir / "values"
    values_dir.mkdir(parents=True, exist_ok=True)
    (values_dir / "ic_launcher_background.xml").write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0C1A1E</color>\n</resources>\n',
        encoding="utf-8",
    )

    drawable_dir = res_dir / "drawable"
    drawable_dir.mkdir(parents=True, exist_ok=True)
    draw_ludo_emblem(288, with_outer_badge=True).save(drawable_dir / "splash_icon.png")

    print("Icons generated successfully for Web, Linux, and Android.")


if __name__ == "__main__":
    main()
