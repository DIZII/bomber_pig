"""Builds the browser tab icons from the pig drawn in src/art/pixel/icons.js.

Needs nothing but Python: python tools/make_icons.py
"""
import os
import re
import struct
import zlib

ROOT = os.path.join(os.path.dirname(__file__), "..")
SKY = "#8fd6f2"


def source(path):
    with open(os.path.join(ROOT, path), encoding="utf-8") as file:
        return file.read()


def pig():
    """The head with its dark contour, as {(x, y): colour} on a 14 x 14 grid."""
    palette = dict(re.findall(r"\b(\w): \"(#\w{6})\"", source("src/art/pixel/sprites.js")))
    rows = re.search(r"pig: mirrored\(\[(.*?)\]\)", source("src/art/pixel/icons.js"), re.S).group(1)
    cells = {}
    for y, row in enumerate(re.findall(r"\"([^\"]+)\"", rows)):
        for x, letter in enumerate(row + row[::-1]):
            if letter != ".":
                cells[x + 1, y + 1] = palette[letter]
    inside = set(cells)
    for x, y in inside:
        for spot in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            cells.setdefault(spot, palette["k"])
    return cells


def png(cells, size, scale, background=None):
    margin = (size - 14 * scale) // 2
    solid = lambda color: bytes.fromhex(color[1:]) + b"\xff"
    empty = solid(background) if background else b"\0\0\0\0"
    lines = b""
    for y in range(size):
        lines += b"\0" + b"".join(
            solid(cells[spot]) if (spot := ((x - margin) // scale, (y - margin) // scale)) in cells else empty
            for x in range(size))
    chunk = lambda kind, data: struct.pack(">L", len(data)) + kind + data + struct.pack(">L", zlib.crc32(kind + data))
    header = struct.pack(">2L5B", size, size, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(lines, 9)) + chunk(b"IEND", b"")


def svg(cells):
    squares = "".join(f'<path fill="{color}" d="M{x} {y}h1v1h-1z"/>' for (x, y), color in sorted(cells.items()))
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" shape-rendering="crispEdges">{squares}</svg>\n'.encode()


if __name__ == "__main__":
    head = pig()
    files = {"pig.svg": svg(head), "pig-32.png": png(head, 32, 2), "pig-180.png": png(head, 180, 11, SKY)}
    for name, data in files.items():
        with open(os.path.join(ROOT, "assets", "icons", name), "wb") as file:
            file.write(data)
        print(name, len(data), "bytes")
