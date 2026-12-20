#!/usr/bin/env python3
"""Draws the InstaBan launcher icon at the sizes Sailfish OS uses: the
Android icon's parchment envelope and wax seal on a round plum badge.

    pip install cairocffi && python3 sailfish/tools/make_icons.py
"""
import math
import os

import cairocffi as cairo

SIZES = [86, 108, 128, 172, 256]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def rounded_rect(ctx, x, y, w, h, r):
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
    ctx.close_path()


def draw(ctx, s):
    # Work in the Android icon's 108-unit grid, scaled up so the envelope
    # fills the badge.
    k = s / 108.0
    c = s / 2
    grad = cairo.LinearGradient(0, 0, 0, s)
    grad.add_color_stop_rgb(0, 0.22, 0.17, 0.33)
    grad.add_color_stop_rgb(1, 0.12, 0.09, 0.19)
    ctx.arc(c, c, s * 0.48, 0, 2 * math.pi)
    ctx.set_source(grad)
    ctx.fill()

    ctx.save()
    ctx.translate(c, c)
    ctx.scale(k * 1.45, k * 1.45)
    ctx.translate(-54, -55)
    # Envelope body.
    rounded_rect(ctx, 27, 38, 54, 34, 3)
    ctx.set_source_rgb(0xF1 / 255, 0xE4 / 255, 0xC3 / 255)
    ctx.fill()
    # Flap.
    ctx.move_to(28, 40)
    ctx.line_to(54, 59)
    ctx.line_to(80, 40)
    ctx.close_path()
    ctx.set_source_rgb(0xE2 / 255, 0xD0 / 255, 0xA4 / 255)
    ctx.fill()
    # Fold lines.
    ctx.set_source_rgb(0xC9 / 255, 0xB2 / 255, 0x7C / 255)
    ctx.set_line_width(1.5)
    ctx.move_to(28, 70)
    ctx.line_to(48, 55)
    ctx.move_to(80, 70)
    ctx.line_to(60, 55)
    ctx.stroke()
    # Wax seal.
    ctx.arc(54, 52, 8, 0, 2 * math.pi)
    ctx.set_source_rgb(0xB3 / 255, 0x26 / 255, 0x1E / 255)
    ctx.fill()
    ctx.arc(54, 52, 4.5, 0, 2 * math.pi)
    ctx.set_source_rgb(0x8C / 255, 0x1D / 255, 0x18 / 255)
    ctx.fill()
    ctx.restore()


def main():
    for s in SIZES:
        surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, s, s)
        draw(cairo.Context(surface), s)
        out = os.path.join(ROOT, "icons", "%dx%d" % (s, s))
        os.makedirs(out, exist_ok=True)
        surface.write_to_png(os.path.join(out, "harbour-instaban.png"))
    print("icons written")


if __name__ == "__main__":
    main()
