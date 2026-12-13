#!/usr/bin/env python3
"""Debian 13(trixie) 패키지 목록에서 정확한 버전의 .deb 를 받아 root 없이 풀어 놓는다.
   Playwright chromium 이 요구하는 시스템 라이브러리용. (LD_LIBRARY_PATH 로 사용)"""
import gzip
import io
import os
import subprocess
import sys
import urllib.request

INDEX_URL = "http://deb.debian.org/debian/dists/trixie/main/binary-amd64/Packages.gz"
MIRROR = "http://deb.debian.org/debian"
OUT = "/workspace/tmp/deblibs"
ROOT = os.path.join(OUT, "root")
DEBS = os.path.join(OUT, "debs")

WANT = [
    "libnspr4", "libnss3",
    "libasound2t64", "libasound2-data",
    "libatk1.0-0t64", "libatk-bridge2.0-0t64", "libatspi2.0-0t64",
    "libdbus-1-3", "libxkbcommon0",
    "libxcomposite1", "libxdamage1", "libxfixes3", "libxrandr2",
    "libxext6", "libxrender1", "libxi6", "libxtst6",
    "libxcb1", "libxau6", "libxdmcp6", "libbsd0", "libxres1",
]


def load_index():
    print("패키지 목록 내려받는 중…")
    raw = urllib.request.urlopen(INDEX_URL, timeout=90).read()
    text = gzip.decompress(raw).decode("utf-8", "ignore")
    idx = {}
    for block in text.split("\n\n"):
        if not block.strip():
            continue
        fields = {}
        for line in block.splitlines():
            if line.startswith(" ") or ":" not in line:
                continue
            k, v = line.split(":", 1)
            fields[k.strip()] = v.strip()
        name = fields.get("Package")
        if name and name not in idx:
            idx[name] = fields
    print(f"  {len(idx)}개 패키지")
    return idx


def main():
    os.makedirs(DEBS, exist_ok=True)
    os.makedirs(ROOT, exist_ok=True)
    idx = load_index()
    ok = 0
    for name in WANT:
        f = idx.get(name)
        if not f:
            print(f"  ! {name}: 목록에 없음")
            continue
        filename = f.get("Filename")
        dest = os.path.join(DEBS, os.path.basename(filename))
        if not os.path.exists(dest):
            urllib.request.urlretrieve(f"{MIRROR}/{filename}", dest)
        subprocess.run(["dpkg-deb", "-x", dest, ROOT], check=True)
        ok += 1
        print(f"  + {name} {f.get('Version')}")
    print(f"\n{ok}/{len(WANT)} 준비")


if __name__ == "__main__":
    main()
