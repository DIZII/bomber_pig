"""Builds the pixel font of the game from the letters drawn below.

Needs nothing but Python: python tools/make_font.py
One em is 8 pixels, so sizes of 16, 24 and 32 px give whole pixels on the screen.
"""
import os
import struct

# Rows go from top to bottom. "_" marks the baseline when rows hang below it.
UPPER = """
А .###. #...# #...# ##### #...# #...# #...#
Б ##### #.... #.... ####. #...# #...# ####.
В ####. #...# #...# ####. #...# #...# ####.
Г ##### #.... #.... #.... #.... #.... #....
Д ..##. .#.#. .#.#. .#.#. .#.#. .#.#. ##### _ #...#
Е ##### #.... #.... ####. #.... #.... #####
Ё .#.#. ..... ##### #.... #.... ####. #.... #.... #####
Ж #.#.# #.#.# #.#.# .###. #.#.# #.#.# #.#.#
З .###. #...# ....# ..##. ....# #...# .###.
И #...# #...# #..## #.#.# ##..# #...# #...#
Й .#.#. ..#.. #...# #...# #..## #.#.# ##..# #...# #...#
К #...# #..#. #.#.. ##... #.#.. #..#. #...#
Л ..### .#..# .#..# .#..# .#..# .#..# #...#
М #...# ##.## #.#.# #.#.# #...# #...# #...#
Н #...# #...# #...# ##### #...# #...# #...#
О .###. #...# #...# #...# #...# #...# .###.
П ##### #...# #...# #...# #...# #...# #...#
Р ####. #...# #...# ####. #.... #.... #....
С .###. #...# #.... #.... #.... #...# .###.
Т ##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..
У #...# #...# #...# .#### ....# #...# .###.
Ф ..#.. .###. #.#.# #.#.# #.#.# .###. ..#..
Х #...# #...# .#.#. ..#.. .#.#. #...# #...#
Ц #..#. #..#. #..#. #..#. #..#. #..#. ##### _ ....#
Ч #...# #...# #...# .#### ....# ....# ....#
Ш #.#.# #.#.# #.#.# #.#.# #.#.# #.#.# #####
Щ #.#.#. #.#.#. #.#.#. #.#.#. #.#.#. #.#.#. ###### _ .....#
Ъ ##.... .#.... .#.... .###.. .#..#. .#..#. .###..
Ы #....# #....# #....# ###..# #..#.# #..#.# ###..#
Ь #.... #.... #.... ####. #...# #...# ####.
Э .###. #...# ....# ..### ....# #...# .###.
Ю #..##. #.#..# #.#..# ###..# #.#..# #.#..# #..##.
Я .#### #...# #...# .#### ..#.# .#..# #...#
D ####. #...# #...# #...# #...# #...# ####.
F ##### #.... #.... ####. #.... #.... #....
G .###. #...# #.... #.### #...# #...# .###.
I ### .#. .#. .#. .#. .#. ###
J ..### ...#. ...#. ...#. ...#. #..#. .##..
L #.... #.... #.... #.... #.... #.... #####
N #...# ##..# #.#.# #..## #...# #...# #...#
Q .###. #...# #...# #...# #.#.# #..#. .##.#
R ####. #...# #...# ####. #.#.. #..#. #...#
S .#### #.... #.... .###. ....# ....# ####.
U #...# #...# #...# #...# #...# #...# .###.
V #...# #...# #...# #...# #...# .#.#. ..#..
W #...# #...# #...# #.#.# #.#.# ##.## #...#
Y #...# #...# .#.#. ..#.. ..#.. ..#.. ..#..
Z ##### ....# ...#. ..#.. .#... #.... #####
"""
LOWER = """
а .###. ....# .#### #...# .####
б ..### .#... #.... ####. #...# #...# .###.
в ###. #..# ###. #..# ###.
г #### #... #... #... #...
д ..##. .#.#. .#.#. .#.#. ##### _ #...#
е .###. #...# ##### #.... .###.
ё .#.#. ..... .###. #...# ##### #.... .###.
ж #.#.# #.#.# .###. #.#.# #.#.#
з ###. ...# .##. ...# ###.
и #...# #..## #.#.# ##..# #...#
й .#.#. ..#.. #...# #..## #.#.# ##..# #...#
к #..# #.#. ##.. #.#. #..#
л ..## .#.# .#.# .#.# #..#
м #...# ##.## #.#.# #...# #...#
н #..# #..# #### #..# #..#
о .##. #..# #..# #..# .##.
п #### #..# #..# #..# #..#
р ###. #..# #..# ###. #... _ #...
с .### #... #... #... .###
т ##### ..#.. ..#.. ..#.. ..#..
у #..# #..# #..# .### ...# _ .##.
ф ..#.. .###. #.#.# #.#.# .###. ..#.. _ ..#..
х #...# .#.#. ..#.. .#.#. #...#
ц #..#. #..#. #..#. #..#. ##### _ ....#
ч #..# #..# .### ...# ...#
ш #.#.# #.#.# #.#.# #.#.# #####
щ #.#.#. #.#.#. #.#.#. #.#.#. ###### _ .....#
ъ ##... .#... .###. .#..# .###.
ы #...# #...# ##..# #.#.# ##..#
ь #... #... ###. #..# ###.
э ###. ...# .### ...# ###.
ю #..#. #.#.# ###.# #.#.# #..#.
я .### #..# .### .#.# #..#
"""
SIGNS = """
0 .###. #...# #..## #.#.# ##..# #...# .###.
1 ..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.
2 .###. #...# ....# ..##. .#... #.... #####
3 .###. #...# ....# ..##. ....# #...# .###.
4 ...#. ..##. .#.#. #..#. ##### ...#. ...#.
5 ##### #.... ####. ....# ....# #...# .###.
6 .###. #.... #.... ####. #...# #...# .###.
7 ##### ....# ...#. ..#.. .#... .#... .#...
8 .###. #...# #...# .###. #...# #...# .###.
9 .###. #...# #...# .#### ....# ....# .###.
. ## ##
, ## ## _ #
: ## ## .. ## ##
! ## ## ## ## .. ## ##
? .###. #...# ....# ..##. ..#.. ..... ..#..
- #### .... ....
– ##### ..... .....
— ###### ...... ......
+ ..#.. ..#.. ##### ..#.. ..#.. .....
· ## ## .. .. ..
/ ....# ...#. ...#. ..#.. .#... .#... #....
( .# #. #. #. #. #. .#
) #. .# .# .# .# .# #.
« ..#..# .#..#. #..#.. .#..#. ..#..#
» #..#.. .#..#. ..#..# .#..#. #..#..
№ #..#... ##.#.#. ##.##.# #.##.#. #.##... #..#.## #..#...
"""
# Letters that look the same in both alphabets are drawn once.
TWINS = dict(zip("ABEKMHOPCTX", "АВЕКМНОРСТХ"))

EM, PIXEL = 1024, 128
ASCENT, DESCENT = 9 * PIXEL, 2 * PIXEL


def read(text):
    glyphs = {}
    for line in text.strip().splitlines():
        char, *rows = line.split()
        below = 0
        if "_" in rows:
            below = len(rows) - rows.index("_") - 1
            rows.remove("_")
        width = max(map(len, rows))
        glyphs[char] = {(x, len(rows) - 1 - y - below) for y, row in enumerate(rows) for x, mark in enumerate(row) if mark == "#"}, width
    return glyphs


def contours(cells):
    """Traces the border of the filled pixels, keeping them on the right hand."""
    edges = {}
    for x, y in cells:
        for inside, start, end in (
            ((x, y + 1), (x, y + 1), (x + 1, y + 1)),
            ((x + 1, y), (x + 1, y + 1), (x + 1, y)),
            ((x, y - 1), (x + 1, y), (x, y)),
            ((x - 1, y), (x, y), (x, y + 1)),
        ):
            if inside not in cells:
                edges.setdefault(start, []).append(end)
    result = []
    while edges:
        first = point = min(edges)
        path, way = [], None
        while True:
            ends = edges[point]
            # Where two pixels touch by a corner, turn right and stay on the same pixel.
            right = way and (point[0] + way[1], point[1] - way[0])
            end = right if right in ends else ends[0]
            ends.remove(end)
            if not ends:
                del edges[point]
            step = (end[0] - point[0], end[1] - point[1])
            if step != way:
                path.append(point)
            point, way = end, step
            if point == first:
                break
        result.append(path)
    return result


def outline(cells):
    if not cells:
        return b"", (0, 0, 0, 0), 0, 0
    paths = [[(x * PIXEL, y * PIXEL) for x, y in path] for path in contours(cells)]
    points = [point for path in paths for point in path]
    xs, ys = zip(*points)
    box = (min(xs), min(ys), max(xs), max(ys))
    data = struct.pack(">h4h", len(paths), *box)
    end = -1
    for path in paths:
        end += len(path)
        data += struct.pack(">H", end)
    data += struct.pack(">H", 0) + b"\x01" * len(points)
    for axis in (0, 1):
        last = 0
        for point in points:
            data += struct.pack(">h", point[axis] - last)
            last = point[axis]
    return data + b"\0" * (-len(data) % 4), box, len(points), len(paths)


def names(entries):
    records, text = b"", b""
    for number, value in entries:
        raw = value.encode("utf-16-be")
        records += struct.pack(">6H", 3, 1, 0x409, number, len(raw), len(text))
        text += raw
    return struct.pack(">3H", 0, len(entries), 6 + len(records)) + records + text


def character_map(codes):
    runs = []
    for code, glyph in sorted(codes.items()):
        if runs and code == runs[-1][1] + 1 and glyph - code == runs[-1][2]:
            runs[-1][1] = code
        else:
            runs.append([code, code, glyph - code])
    runs.append([0xFFFF, 0xFFFF, 1])
    count = len(runs)
    power = 2
    while power * 2 <= count * 2:
        power *= 2
    selector = struct.pack(">4H", count * 2, power, (power // 2).bit_length() - 1, count * 2 - power)
    body = selector + b"".join(struct.pack(">H", run[1]) for run in runs) + b"\0\0"
    body += b"".join(struct.pack(">H", run[0]) for run in runs)
    body += b"".join(struct.pack(">H", run[2] & 0xFFFF) for run in runs) + b"\0\0" * count
    table = struct.pack(">3H", 4, len(body) + 6, 0) + body
    return struct.pack(">4HL", 0, 1, 3, 1, 12) + table


def checksum(data):
    data += b"\0" * (-len(data) % 4)
    return sum(struct.unpack(f">{len(data) // 4}L", data)) & 0xFFFFFFFF


def build():
    drawn = {**read(UPPER), **read(LOWER), **read(SIGNS)}
    drawn.update({latin: drawn[twin] for latin, twin in TWINS.items()})
    box = {(x, y) for x in range(5) for y in range(7) if x in (0, 4) or y in (0, 6)}
    glyphs = [(box, 5), (set(), 2)] + [drawn[char] for char in sorted(drawn)]
    codes = {ord(char): index + 2 for index, char in enumerate(sorted(drawn))}
    codes.update({0x20: 1, 0xA0: 1})

    glyf, loca, hmtx = b"", [0], b""
    boxes, most_points, most_paths = [], 0, 0
    for cells, width in glyphs:
        data, bounds, points, paths = outline(cells)
        glyf += data
        loca.append(len(glyf))
        hmtx += struct.pack(">Hh", (width + 1) * PIXEL, bounds[0])
        boxes.append(bounds)
        most_points, most_paths = max(most_points, points), max(most_paths, paths)
    bounds = [min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)]
    widest = max(width + 1 for _, width in glyphs) * PIXEL
    count = len(glyphs)
    date = 3870000000

    tables = {
        b"OS/2": struct.pack(
            ">HhHHH11h10s4L4s3H3hHH2L2h3H", 4, 6 * PIXEL, 400, 5, 0,
            512, 512, 0, 128, 512, 512, 0, 384, 128, 384, 0, b"\0" * 10,
            0x201, 0, 0, 0, b"PIG ", 0x40, 0x20, max(codes),
            ASCENT, -DESCENT, 0, ASCENT, DESCENT, 5, 0, 5 * PIXEL, 7 * PIXEL, 0, 0x20, 1),
        b"cmap": character_map(codes),
        b"glyf": glyf,
        b"head": struct.pack(">4L2H2Q4h2H3h", 0x10000, 0x10000, 0, 0x5F0F3CF5, 3, EM, date, date, *bounds, 0, 8, 2, 1, 0),
        b"hhea": struct.pack(">L3hH11hH", 0x10000, ASCENT, -DESCENT, 0, widest, 0, 0, bounds[2], 1, 0, 0, 0, 0, 0, 0, 0, count),
        b"hmtx": hmtx,
        b"loca": struct.pack(f">{count + 1}L", *loca),
        b"maxp": struct.pack(">L14H", 0x10000, count, most_points, most_paths, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0),
        b"name": names([(1, "Bomber Pixel"), (2, "Regular"), (3, "Bomber Pixel 1.0"), (4, "Bomber Pixel"), (5, "Version 1.0"), (6, "BomberPixel")]),
        b"post": struct.pack(">2L2h5L", 0x30000, 0, -PIXEL, PIXEL, 0, 0, 0, 0, 0),
    }

    power = 1
    while power * 2 <= len(tables):
        power *= 2
    header = struct.pack(">L4H", 0x10000, len(tables), power * 16, power.bit_length() - 1, (len(tables) - power) * 16)
    offset = len(header) + 16 * len(tables)
    directory, body = b"", b""
    for tag, data in sorted(tables.items()):
        if tag == b"head":
            head_at = offset + len(body)
        directory += struct.pack(">4s3L", tag, checksum(data), offset + len(body), len(data))
        body += data + b"\0" * (-len(data) % 4)
    font = bytearray(header + directory + body)
    struct.pack_into(">L", font, head_at + 8, (0xB1B0AFBA - checksum(bytes(font))) & 0xFFFFFFFF)
    return bytes(font)


if __name__ == "__main__":
    path = os.path.join(os.path.dirname(__file__), "..", "assets", "fonts", "bomber-pixel.ttf")
    font = build()
    with open(path, "wb") as file:
        file.write(font)
    print(len(font), "bytes")
