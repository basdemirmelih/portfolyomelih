# Render edilen PNG kareleri siteye koyar: python gecit-paketle.py <png klasörü> <hedef klasör> <kalite>
import sys, glob, os
from PIL import Image
kaynak, hedef, q = sys.argv[1], sys.argv[2], int(sys.argv[3])
os.makedirs(hedef, exist_ok=True)
t = 0
for y in sorted(glob.glob(kaynak + '/*.png')):
    c = f'{hedef}/{os.path.basename(y)[:-4]}.webp'
    g = Image.open(y)  # çıkış kareleri saydamdır (RGBA)
    g.convert('RGBA' if g.mode == 'RGBA' else 'RGB').save(c, quality=q, method=6)
    t += os.path.getsize(c)
print(f'{len(os.listdir(hedef))} kare, {t/1e6:.2f} MB')
