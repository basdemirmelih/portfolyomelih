#!/bin/sh
# Hakkımda sıradağını yeniden üretir. Gerekenler: g++, python3 + Pillow. Birkaç dakika sürer.
set -e
cd "$(dirname "$0")"
T=$(mktemp -d)
g++ -O3 -march=native -ffast-math -fopenmp -o "$T/dag" dag-uret.cpp
"$T/dag" "$T/l" 2400 1350 2
python3 - "$T" <<'P'
import sys
from PIL import Image
for k in range(3):
    im = Image.frombytes('RGBA', (2400, 1350), open(f'{sys.argv[1]}/l{k}.rgba', 'rb').read())
    im.save(f'../public/images/dag-{k}.webp', quality=80, method=6)
    im.resize((1200, 675), Image.LANCZOS).save(f'../public/images/dag-{k}-kucuk.webp', quality=78, method=6)
P
rm -r "$T"
