# Hakkımda'daki "geçit" filmini üretir (Blender'ın Python paketi: pip install bpy numpy).
#   python gecit.py <klasör> <genişlik> <yükseklik> <örnek> [ilk] [son] [adım]
# Üç halka bıçak vardır. Her halka önce kapalı bekler (metin okunur), sonra dönerek açılır ve kamera
# içinden geçip bir sonrakinin önüne varır. Var olan kareler atlanır; yarıda kalan üretim sürdürülebilir.
import bpy, sys, math, os
import numpy as np
from mathutils import Vector

KLASOR, W, H, ORNEK = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
GIRIS, BEKLE, AC, SON_AC, CIKIS = 24, 8, 36, 22, 24
KARE = GIRIS + 3 * BEKLE + 2 * AC + SON_AC + CIKIS
# Girişte ve son halkada açıklığın içi saydamdır: arkasından üstteki ve alttaki sayfa görünür
saydam = lambda f: f < GIRIS or f >= GIRIS + 96
ILK, SON, ADIM = (int(x) for x in (sys.argv[5:8] + [0, KARE - 1, 1][len(sys.argv[5:8]):]))
DIKEY = H > W
ARALIK = 6.5   # halkalar arası derinlik
BICAK = 14

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = ORNEK
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 3
sc.render.use_persistent_data = True
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.image_settings.file_format = 'PNG'
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (.0015, .0016, .002, 1)

# Saten metal, bıçak boyunca fırçalanmış. Rengi kare kare değişir (tonla)
def malzeme(renk, puruz, metal):
    m = bpy.data.materials.new('bicak'); m.use_nodes = True
    nt = m.node_tree; P = nt.nodes['Principled BSDF']
    P.inputs['Base Color'].default_value = (*renk, 1)
    P.inputs['Roughness'].default_value = puruz
    P.inputs['Metallic'].default_value = metal
    uv = nt.nodes.new('ShaderNodeUVMap'); mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (90, 2, 1)
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1; nz.inputs['Detail'].default_value = 4
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = .2; bm.inputs['Distance'].default_value = .01
    nt.links.new(uv.outputs[0], mp.inputs[0]); nt.links.new(mp.outputs[0], nz.inputs[0])
    nt.links.new(nz.outputs[0], bm.inputs['Height']); nt.links.new(bm.outputs[0], P.inputs['Normal'])
    return m
TONLAR = [malzeme((.5, .5, .5), .5, .2) for _ in range(3)]
def tonla(k, t):
    """t: 0 açık gri, 1 orta-koyu gri, 2 siyah; arası kesintisiz"""
    p = TONLAR[k].node_tree.nodes['Principled BSDF']; t = max(0., min(2., t))
    g = math.exp(np.interp(t, [0, 1, 2], [math.log(.52), math.log(.15), math.log(.045)]))
    p.inputs['Base Color'].default_value = (g * .98, g, g * 1.06, 1)
    p.inputs['Metallic'].default_value = np.interp(t, [0, 1, 2], [.15, .35, .5])
    p.inputs['Roughness'].default_value = np.interp(t, [0, 1, 2], [.5, .45, .42])
    DOLGU[k].energy = 620 * max(0., 1 - t / 1.5) ** 1.3

NU, NV = 22, 80
u, v = np.meshgrid(np.linspace(0, 1, NU), np.linspace(0, 1, NV))
YUZ = [(j * NU + i, j * NU + i + 1, (j + 1) * NU + i + 1, (j + 1) * NU + i) for j in range(NV - 1) for i in range(NU - 1)]

def nokta(aci, ri, z0, yon):
    ro = 10.
    r = ri * (1 + .10 * u) + (ro - ri) * v ** 1.5
    acik = min(1, (ri - .36) / 4)
    th = aci + u * (2 * math.pi / BICAK) * 1.75 - 1.5 * np.log(r / (ri + .5 * acik) + .25) * (1 - .3 * acik)
    z = z0 - .55 * u * (.35 + .65 * np.minimum(1, r / 5)) - .37 * np.exp(-(r - ri) / .55) + .05 * r
    return np.stack([(r * np.cos(th)).ravel() * yon, (r * np.sin(th)).ravel(), z.ravel()], 1)

halkalar = []
for k in range(3):
    yon = 1 if k % 2 == 0 else -1
    for i in range(BICAK):
        me = bpy.data.meshes.new('b'); me.from_pydata(nokta(0, .2, 0, yon).tolist(), [], YUZ)
        l = me.uv_layers.new(); U = np.stack([u.ravel() + i * .37 + k, v.ravel() + i], 1)
        ix = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', ix); l.data.foreach_set('uv', U[ix].ravel())
        me.shade_smooth(); me.materials.append(TONLAR[k])
        o = bpy.data.objects.new('b', me); sc.collection.objects.link(o)
        s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .022; s.offset = 0
        halkalar.append((k, i, yon, me, o))

HALKA = [bpy.data.collections.new(f'h{k}') for k in range(3)]
for n, o in enumerate(list(sc.collection.objects)): HALKA[n // BICAK].objects.link(o)
DOLGU = []
def isik(yer, hedef, boy, guc, boy2=None, yalniz=None):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = guc; l.size = boy
    if boy2: l.shape = 'RECTANGLE'; l.size_y = boy2
    o = bpy.data.objects.new('l', l); o.location = yer
    o.rotation_euler = (Vector(hedef) - Vector(yer)).to_track_quat('-Z', 'Y').to_euler()
    if yalniz: o.light_linking.receiver_collection = yalniz
    o.visible_camera = False; sc.collection.objects.link(o)
    return l
# Işık hep sağdan ve üstten gelir: sol alt köşe sakin kalır, başlık orada durur
def isiklar():
    for k in range(3):
        z = -k * ARALIK
        g = (.5, .8, 1.)[k]
        isik((-2.5, 6, z + 4.2), (.5, 1, z - .6), 1.6, 520 * g)      # üstten
        isik((6.5, .5, z + 2.6), (1.2, 0, z - .6), 1, 420 * g, 4)    # yandan sıyıran şerit
        isik((1.5, 1.2, z - 2.2), (0, 0, z), 1., 110)                # arkadan: açıklığın dudağına vurur
        # Açık tonlar gölgede kararmasın: önden geniş, yumuşak dolgu. Halka karardıkça söner (tonla)
        d = isik((-3, -1, z + 9.5), (0, 0, z), 7, 620, None, HALKA[k])
        d.use_shadow = k == 0
        DOLGU.append(d)
isiklar()

c = bpy.data.cameras.new('c'); kam = bpy.data.objects.new('c', c); sc.collection.objects.link(kam); sc.camera = kam
c.sensor_fit = 'HORIZONTAL'; c.clip_start = .02
c.lens = 40 if DIKEY else 30
if DIKEY: c.shift_y = -.22
else: c.shift_x, c.shift_y = -.09, -.035

yumusak = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
def durum(f):
    """kare -> (halka, bekleme 0..1, açılma 0..1)"""
    if f < GIRIS: return 0, 0., 0.
    f -= GIRIS
    for k in range(3):
        if f < BEKLE: return k, f / BEKLE, 0.
        f -= BEKLE
        n = AC if k < 2 else SON_AC
        if f < n: return k, 1., (f + 1) / n
        f -= n
    return 2, 1., 1. + (f + 1) / CIKIS  # çıkış: son halka tamamen açılır, kamera içinden geçer

os.makedirs(KLASOR, exist_ok=True)
for f in range(ILK, SON + 1, ADIM):
    yol = os.path.abspath(f'{KLASOR}/{f:03d}.png')
    if os.path.exists(yol): continue
    k, b, a = durum(f)
    x = max(0., a - 1); a = min(1., a); cx = .64 * x ** 1.6
    sc.render.film_transparent = saydam(f)
    sc.render.image_settings.color_mode = 'RGBA' if saydam(f) else 'RGB'
    son = k == 2
    # Ton filmle birlikte akar; arkadaki halka öndekinden yalnızca biraz koyudur
    ilerleme = k + (yumusak(min(1., a)) if not son else 0.)
    for h in range(3): tonla(h, .6 * ilerleme + .4 * h)
    # Giriş: üç halka da sonuna kadar açık başlar, sırayla sayfanın üstüne kapanır. Hesap, açıklığın
    # ekrandaki görünen boyuyla yapılır; arkadaki halkalar öndekinin ardından belirir.
    gx = f / GIRIS if f < GIRIS else 1.
    ge = .5 * gx + .5 * gx * gx * (3 - 2 * gx)
    gor = 1.12 * (.061 / 1.12) ** ge
    for (h, i, yon, me, o) in halkalar:
        if h < k: ac = 1.
        elif h > k: ac = 0.
        else: ac = yumusak(min(1, a * 1.25)) if not son else yumusak(a)
        # Beklerken bile bıçaklar çok yavaş döner; açılırken hızlanır
        bek = b if h == k else (1. if h < k else 0.)
        ri = .36 + .08 * bek + (4.3 if not (son and h == 2) else (1.12 if not DIKEY else 1.8)) * ac
        if h == 2: ri += 3.6 * cx
        o.hide_render = False
        if gx < 1:
            son_oran = (1., .476, .312)[h]; bas = (0., .3, .42)[h]
            oran = 1.12 + (son_oran - 1.12) * yumusak(min(1, max(0, (gx - bas) / (1 - bas)))) if h else 1.
            o.hide_render = h > 0 and oran >= 1
            ri = min(8., gor * oran * (5.9 + h * ARALIK))
        aci = 2 * math.pi * i / BICAK + h * .9 + .10 * bek + 1.15 * ac + (.8 * cx if h == 2 else 0) - 1.5 * (1 - ge)
        me.vertices.foreach_set('co', nokta(aci, ri, -h * ARALIK, yon).astype(np.float32).ravel()); me.update()
    ileri = 6.1 if not son else .8
    uzak = 5.9 - .3 * b - ileri * yumusak(a) - 4.2 * cx
    sap = 1 - yumusak(a) if son else 1.
    kam.location = (.25 * sap * math.sin(k * 2 + a * 3), -.2 * sap * math.cos(k * 2 + a * 3), -k * ARALIK + uzak)
    kam.rotation_euler = (.02 * math.sin(a * math.pi), 0, .10 * math.sin(a * math.pi) * (1 if k % 2 else -1))
    sc.render.filepath = yol
    bpy.ops.render.render(write_still=True)
