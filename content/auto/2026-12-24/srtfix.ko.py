#!/usr/bin/env python3
"""srtfix.py - 싱크가 안 맞는 자막(.srt) 고치기. 일정하게 밀린 자막도, 갈수록 더 어긋나는 자막도 돼요.

사용법:
  python3 srtfix.py film.srt --shift -2.5
      모든 자막을 2.5초 빨리 (늦추려면 양수)
  python3 srtfix.py film.srt --sync 1:10=1:12.5 --sync 1:30:00=1:30:08
      "1:10에 뜨는 자막의 실제 대사는 1:12.5, 1:30:00에 뜨는 자막의 실제 대사는 1:30:08"

원본 옆에 film.fixed.srt를 새로 만들어요. 원본은 절대 바꾸지 않아요.
표준 라이브러리만 써요 (Python 3.8 이상).
"""
import argparse, os, re, sys

FALLBACK = "cp949"  # UTF-8이 아닐 때 시도할 인코딩. --encoding으로 바꿀 수 있어요
TIME = r"(\d+:\d{1,2}:\d{1,2}[,.]\d{1,3})"
LINE = re.compile(r"^[ \t]*" + TIME + r"[ \t]*-->[ \t]*" + TIME + r"(.*)$", re.M)

def to_ms(text):
    """'75', '1:15', '0:01:15,500' -> 밀리초"""
    parts = text.strip().replace(",", ".").split(":")
    if len(parts) > 3 or not all(re.fullmatch(r"\d+(\.\d*)?", p) for p in parts):
        raise argparse.ArgumentTypeError(f"시간을 읽을 수 없어요: '{text}'")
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
        raise argparse.ArgumentTypeError("자막시각=대사시각 꼴로 적어 주세요. 예: 1:10=1:12.5")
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
    sys.exit(f"{', '.join(tries)}(으)로 읽을 수 없어요. --encoding을 지정해 보세요.")

def main():
    ap = argparse.ArgumentParser(description=".srt 자막의 싱크를 맞춰요.")
    ap.add_argument("file")
    how = ap.add_mutually_exclusive_group(required=True)
    how.add_argument("--shift", type=float, metavar="초", help="음수 = 빨리, 양수 = 늦게")
    how.add_argument("--sync", type=pair, action="append", metavar="자막시각=대사시각", help="한 번 또는 두 번")
    ap.add_argument("--encoding", help="원본의 인코딩. 예: cp949, cp1252, shift_jis")
    ap.add_argument("--out", help="저장할 파일 (기본: 이름.fixed.srt)")
    ap.add_argument("--force", action="store_true", help="전에 만든 결과 파일 덮어쓰기")
    a = ap.parse_args()

    rate, offset = 1.0, (a.shift or 0) * 1000
    if a.sync:
        if len(a.sync) > 2:
            ap.error("--sync는 두 번까지만 쓸 수 있어요")
        (s1, h1), (s2, h2) = a.sync[0], a.sync[-1]
        if len(a.sync) == 2:
            if s1 == s2:
                ap.error("두 --sync의 자막 시각이 서로 달라야 해요")
            rate = (h2 - h1) / (s2 - s1)
            if not 0.8 < rate < 1.25:
                ap.error(f"속도가 {rate:.2f}배로 바뀌어요. --sync 시각을 확인해 주세요")
        offset = h1 - s1 * rate

    out = a.out or os.path.splitext(a.file)[0] + ".fixed.srt"
    if os.path.exists(out) and (not a.force or os.path.samefile(out, a.file)):
        sys.exit(f"{out} 파일이 이미 있어요. --force(원본에는 안 돼요)나 --out을 써 주세요.")
    with open(a.file, "rb") as f:
        text, enc = decode(f.read(), a.encoding)
    text = text.replace("\r\n", "\n").replace("\r", "\n")

    cues = []  # [시작, 끝, 시간 줄의 나머지, 자막 글]
    for block in re.split(r"\n[ \t]*\n", text):
        m = LINE.search(block)
        if m:
            start, end = to_ms(m[1]), to_ms(m[2])
            cues.append([start, end, m[3], block[m.end():].strip("\n")])
        elif cues and block.strip():
            cues[-1][3] += "\n" + block.strip("\n")  # 자막 안에 빈 줄이 끼어 있던 경우
    if not cues:
        sys.exit("자막 시간을 찾지 못했어요. .srt 파일이 맞나요?")

    kept = []
    for start, end, rest, body in cues:
        new_start, new_end = (round(t * rate + offset) for t in (start, end))
        if new_end > 0:  # 0:00보다 앞으로 밀려난 자막은 빼요
            kept.append((start, max(0, new_start), new_end, rest, body))
    if not kept:
        sys.exit("모든 자막이 0:00보다 앞으로 가요. 숫자를 확인해 주세요.")
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        for n, (_, start, end, rest, body) in enumerate(kept, 1):
            f.write(f"{n}\n{to_srt(start)} --> {to_srt(end)}{rest}\n{body}\n\n")

    print(f"{enc}(으)로 읽음: 자막 {len(cues)}개, 0:00 앞이라 뺀 것 {len(cues) - len(kept)}개")
    print(f"속도 {rate:.5f}배, 이동 {offset / 1000:+.3f}초")
    for old, new, _, _, body in (kept[0], kept[len(kept) // 2], kept[-1]):
        print(f"  {to_srt(old)} -> {to_srt(new)}  {' / '.join(body.splitlines())[:50]}")
    print(f"저장: {out}")

if __name__ == "__main__":
    main()
