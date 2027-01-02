"""Builds bible/*.js from the World English Bible, which is in the public domain.

Source: https://github.com/seven1m/open-bibles (eng-web.usfx.xml)
Usage:  python3 tools/build_bible.py eng-web.usfx.xml
"""
import json
import pathlib
import re
import sys
import xml.etree.ElementTree as ET

OUT = pathlib.Path(__file__).parent.parent / "bible"
ORDER = """GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM
EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI
2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV""".split()
SKIP = {"f", "x", "id", "ide", "h", "toc", "cl", "cp", "rem"}  # footnotes, cross references, page furniture
HEADINGS = {"mt", "mte", "ms", "is", "ip", "s", "sp"}
space = lambda s: re.sub(r"\s+", " ", s)


def read(book):
    """Chapters, each a list of blocks: [kind, verse, text, verse, text...]. Kind is p, q1, q2 or d."""
    chapters, block, verse = [], None, None

    def add(text):
        nonlocal block
        if not text.strip() and not (block and len(block) > 1):
            return
        if block is None:
            block = ["p"]
            chapters[-1].append(block)
        if len(block) > 1 and block[-2] == verse:
            block[-1] = space(block[-1] + text)
        elif text.strip():
            block += [verse, space(text)]

    def walk(node):
        nonlocal block, verse
        tag = node.tag
        if tag in SKIP or (tag == "p" and node.get("sfm") in HEADINGS):
            return
        if tag == "c":
            chapters.append([])
            verse, block = 0, None
            return
        if tag == "v":
            verse = int(re.match(r"\d+", node.get("id"))[0])
            return
        if tag in ("p", "q", "d") and chapters:
            block = [{"p": "p", "d": "d"}.get(tag) or ("q2" if node.get("level") == "2" else "q1")]
            chapters[-1].append(block)
        if node.text and chapters:
            add(node.text)
        for child in node:
            walk(child)
            if child.tail and chapters:
                add(child.tail)
        if tag in ("p", "q", "d"):
            block = None

    for child in book:
        walk(child)
        if child.tail and chapters:
            add(child.tail)
    clean = []
    for chapter in chapters:
        rows = []
        for b in chapter:
            pairs = [(b[i], b[i + 1].strip()) for i in range(1, len(b), 2)]
            flat = [x for v, t in pairs if t for x in (v, t)]
            if flat:
                rows.append([b[0]] + flat)
        clean.append(rows)
    return clean


books = {b.get("id"): b for b in ET.parse(sys.argv[1]).getroot().iter("book")}
index = []
OUT.mkdir(exist_ok=True)
for code in ORDER:
    chapters = read(books[code])
    name = books[code].find("h").text.strip()
    counts = [max(v for row in ch for v in row[1::2]) for ch in chapters]
    index.append([code, name, counts])
    body = ",\n".join(json.dumps(ch, ensure_ascii=False, separators=(",", ":")) for ch in chapters)
    (OUT / f"{code}.js").write_text(f"BIBLE.{'B' + code} = [\n{body}\n];\n", encoding="utf-8")
rows = ",\n".join("  " + json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in index)
(OUT / "index.js").write_text(
    "// World English Bible, public domain. Made by tools/build_bible.py.\n"
    "// Each book: its file, its name, and the number of verses in each chapter.\n"
    "(function (root) {\n  root.BIBLE = {};\n  root.BIBLE_BOOKS = [\n" + rows + "\n];\n})(typeof self !== 'undefined' ? self : globalThis);\n",
    encoding="utf-8",
)
print(len(index), "books,", sum(len(c) for _, _, c in index), "chapters,", sum(sum(c) for _, _, c in index), "verses")
