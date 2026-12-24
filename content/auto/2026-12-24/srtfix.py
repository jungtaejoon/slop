#!/usr/bin/env python3
"""srtfix.py - fix subtitles (.srt) that are early, late, or drift further off as the film goes on.

Usage:
  python3 srtfix.py film.srt --shift -2.5
      show every line 2.5 seconds earlier (use a positive number for later)
  python3 srtfix.py film.srt --sync 1:10=1:12.5 --sync 1:30:00=1:30:08
      "the line shown at 1:10 is spoken at 1:12.5, the one at 1:30:00 is spoken at 1:30:08"

Writes film.fixed.srt next to the original and never changes the original.
Standard library only (Python 3.8+).
"""
import argparse, os, re, sys

FALLBACK = "cp1252"  # tried when the file is not UTF-8; use --encoding to override
TIME = r"(\d+:\d{1,2}:\d{1,2}[,.]\d{1,3})"
LINE = re.compile(r"^[ \t]*" + TIME + r"[ \t]*-->[ \t]*" + TIME + r"(.*)$", re.M)

def to_ms(text):
    """'75', '1:15', '0:01:15,500' -> milliseconds"""
    parts = text.strip().replace(",", ".").split(":")
    if len(parts) > 3 or not all(re.fullmatch(r"\d+(\.\d*)?", p) for p in parts):
        raise argparse.ArgumentTypeError(f"cannot read the time '{text}'")
    total = 0.0
    for p in parts:
        total = total * 60 + float(p)
    return round(total * 1000)

def to_srt(ms):
    s, ms = divmod(ms, 1000)
    return f"{s // 3600:02}:{s // 60 % 60:02}:{s % 60:02},{ms:03}"

def pair(text):
    shown, eq, spoken = text.partition("=")
    if not eq:
        raise argparse.ArgumentTypeError("write it as SHOWN=SPOKEN, e.g. 1:10=1:12.5")
    return to_ms(shown), to_ms(spoken)

def decode(raw, encoding):
    if encoding:
        tries = [encoding]
    elif raw[:2] in (b"\xff\xfe", b"\xfe\xff"):
        tries = ["utf-16"]
    else:
        tries = ["utf-8-sig", FALLBACK]
    for enc in tries:
        try:
            return raw.decode(enc), enc
        except (UnicodeDecodeError, LookupError):
            pass
    sys.exit(f"Could not read the text as {' or '.join(tries)}. Try --encoding.")

def main():
    ap = argparse.ArgumentParser(description="Shift or re-sync an .srt subtitle file.")
    ap.add_argument("file")
    how = ap.add_mutually_exclusive_group(required=True)
    how.add_argument("--shift", type=float, metavar="SECONDS", help="minus = earlier, plus = later")
    how.add_argument("--sync", type=pair, action="append", metavar="SHOWN=SPOKEN", help="give once or twice")
    ap.add_argument("--encoding", help="encoding of the original, e.g. cp949, cp1252, shift_jis")
    ap.add_argument("--out", help="output file (default: NAME.fixed.srt)")
    ap.add_argument("--force", action="store_true", help="overwrite an earlier output file")
    a = ap.parse_args()

    rate, offset = 1.0, (a.shift or 0) * 1000
    if a.sync:
        if len(a.sync) > 2:
            ap.error("--sync can be given at most twice")
        (s1, h1), (s2, h2) = a.sync[0], a.sync[-1]
        if len(a.sync) == 2:
            if s1 == s2:
                ap.error("the two --sync lines need different times")
            rate = (h2 - h1) / (s2 - s1)
            if not 0.8 < rate < 1.25:
                ap.error(f"that would change the speed x{rate:.2f}; check the --sync times")
        offset = h1 - s1 * rate

    out = a.out or os.path.splitext(a.file)[0] + ".fixed.srt"
    if os.path.exists(out) and (not a.force or os.path.samefile(out, a.file)):
        sys.exit(f"{out} already exists. Use --force (never works on the original) or --out.")
    with open(a.file, "rb") as f:
        text, enc = decode(f.read(), a.encoding)
    text = text.replace("\r\n", "\n").replace("\r", "\n")

    cues = []  # [start, end, rest of the timing line, subtitle text]
    for block in re.split(r"\n[ \t]*\n", text):
        m = LINE.search(block)
        if m:
            start, end = to_ms(m[1]), to_ms(m[2])
            cues.append([start, end, m[3], block[m.end():].strip("\n")])
        elif cues and block.strip():
            cues[-1][3] += "\n" + block.strip("\n")  # stray blank line inside a subtitle
    if not cues:
        sys.exit("No subtitle times found. Is this really an .srt file?")

    kept = []
    for start, end, rest, body in cues:
        new_start, new_end = (round(t * rate + offset) for t in (start, end))
        if new_end > 0:  # lines pushed before 0:00 are dropped
            kept.append((start, max(0, new_start), new_end, rest, body))
    if not kept:
        sys.exit("Every line would end up before 0:00. Check the numbers.")
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        for n, (_, start, end, rest, body) in enumerate(kept, 1):
            f.write(f"{n}\n{to_srt(start)} --> {to_srt(end)}{rest}\n{body}\n\n")

    print(f"Read as {enc}: {len(cues)} lines, {len(cues) - len(kept)} dropped before 0:00")
    print(f"Speed x{rate:.5f}, offset {offset / 1000:+.3f} s")
    for old, new, _, _, body in (kept[0], kept[len(kept) // 2], kept[-1]):
        print(f"  {to_srt(old)} -> {to_srt(new)}  {' / '.join(body.splitlines())[:50]}")
    print(f"Saved: {out}")

if __name__ == "__main__":
    main()
