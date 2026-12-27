// Hakkımda'daki sarmalı ekran kartında canlı çizer (WebGL). Bıçakların şekli, ışıkların yeri ve gücü,
// kamera ve renk eğrisi araclar/gecit.py'deki Blender sahnesiyle aynıdır; burada gölgeler hesaplanmaz,
// komşu bıçağın kenarından formülle bulunur. Görsel inmez, her ekranda kendi çözünürlüğünde keskindir.

const BICAK = 14;
const ARALIK = 6.5; // halkalar arası derinlik
const GIRIS = 48; const BEKLE = 8; const AC = 36; const SON_AC = 22; const CIKIS = 48;
const ORAN = { yatay: 16 / 9, dikey: 9 / 16 };
export const KARE = GIRIS + 3 * BEKLE + 2 * AC + SON_AC + CIKIS;

const TEPE = `
precision highp float;
attribute vec4 a; // u, v, bıçak sırası, 0: ön yüz / 1: kalınlığın arka kenarı
uniform vec4 uHalka; // açıklık yarıçapı, açı, derinlik, yön
uniform mat4 uKamera;
varying vec3 vP; varying vec3 vN; varying vec3 vG; varying vec3 vT; varying vec4 vU;
vec3 nokta(float u, float v) {
    float ri = uHalka.x;
    float r = ri * (1. + .1 * u) + (10. - ri) * pow(max(v, 0.), 1.5) * sign(v);
    float acik = min(1., (ri - .36) / 4.);
    float th = uHalka.y + a.z * ${(2 * Math.PI / BICAK).toFixed(6)} + u * ${(2 * Math.PI / BICAK * 1.75).toFixed(6)}
        - 1.5 * log(r / (ri + .5 * acik) + .25) * (1. - .3 * acik);
    float z = uHalka.z - .55 * u * (.35 + .65 * min(1., r / 5.)) - .37 * exp(-(r - ri) / .55) + .05 * r;
    return vec3(r * cos(th) * uHalka.w, r * sin(th), z);
}
void main() {
    float u = a.x; float v = a.y;
    vec3 p = nokta(u, v);
    vec3 du = (nokta(u + .01, v) - nokta(u - .01, v)) / .02;
    float v0 = max(v, .004);
    vec3 dv = normalize(nokta(u, v0 + .004) - nokta(u, v0 - .003));
    vec3 g = normalize(cross(du, dv)); if (g.z < 0.) g = -g;
    vec3 t = du - dv * dot(du, dv); // bıçağın eni yönünde
    vec3 n = a.w > .5 ? -g : g;
    // Kenarlar hafif yuvarlak görünür
    n = normalize(mix(n, normalize(n - normalize(t)), max(0., 1. - u / .0476)));
    if (v < .001) n += -normalize(cross(t, g) * sign(dot(cross(t, g), dv)));
    p += g * (a.w > .5 ? -.011 : .011);
    vP = p; vN = normalize(n); vG = g; vT = t; vU = vec4(u, v, a.z, a.w);
    gl_Position = uKamera * vec4(p, 1.);
}`;

const PARCA = `
precision highp float;
varying vec3 vP; varying vec3 vN; varying vec3 vG; varying vec3 vT; varying vec4 vU;
uniform vec3 uGoz;
uniform vec4 uMalzeme; // renk, metal, pürüz, dolgu ışığı gücü
uniform vec4 uOn;      // öndeki halka: açıklık yarıçapı, derinliği, var mı, bu halkanın derinliği
uniform float uIsik;   // bu halkanın ışık gücü
uniform float uIsikOn;
uniform float uPiksel; // bir pikselin birim uzaklıktaki boyu
uniform float uDolguGolge;

float kr(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
float gurultu(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(kr(i), kr(i + vec2(1., 0.)), f.x), mix(kr(i + vec2(0., 1.)), kr(i + vec2(1.)), f.x), f.y) - .5;
}

vec3 N; vec3 V; float NV; float kenarD; float kenarH; float ortu; vec3 Tn; float alfa;
vec3 F0; vec3 renk;

// Üstteki komşu bıçağın kenarı ışığı keser: kenarın ışına uzaklığı, ışığın boyuna göre yumuşatılır
float golge(vec3 L, float acisal) {
    float ln = dot(L, vG); float lw = dot(L, Tn);
    float s = kenarD * ln - kenarH * lw;
    float p = acisal * sqrt(kenarD * kenarD + kenarH * kenarH) + .004;
    return smoothstep(-p, p, s);
}

vec3 alan(vec3 yer, vec3 hedef, float guc, vec2 boy, float gol) {
    vec3 yon = normalize(hedef - yer);
    vec3 Y = normalize(vec3(0., 0., 1.) - yon * yon.z);
    vec3 X = cross(Y, -yon);
    vec3 D = yer - vP; float d2 = dot(D, D); float d = sqrt(d2); vec3 L = D / d;
    float yayim = max(0., dot(-L, yon));
    float E = guc / 3.14159 * yayim / d2;
    float acisal = .5 * min(boy.x, boy.y) / d;
    float g = mix(1., golge(L, acisal), gol);
    vec3 c = renk * (1. - uMalzeme.y) / 3.14159 * max(0., dot(N, L));
    // Yansıma: dikdörtgen ışığın yansıma yönüne en yakın noktası
    vec3 R = reflect(-V, N);
    float pay = dot(yer - vP, yon); float payda = dot(R, yon);
    vec3 q = payda * pay > 0. ? vP + R * (pay / payda) - yer : R * 50.;
    vec2 k = vec2(dot(q, X), dot(q, Y)) / (boy * .5); // ışığın kenarında yumuşak dönüş: parlama basamak yapmaz
    k = k / sqrt(1. + k * k) * boy * .5;
    vec3 Ls = normalize(yer + X * k.x + Y * k.y - vP);
    vec3 H = normalize(Ls + V);
    float NL = max(0., dot(N, Ls)); float NH = max(0., dot(N, H));
    float a2 = alfa * alfa;
    float gen = min(1., alfa + .2 * sqrt(boy.x * boy.y) / d);
    float q2 = NH * NH * (a2 - 1.) + 1.;
    float Dg = a2 / (3.14159 * q2 * q2) * a2 / (gen * gen);
    float kk = alfa * .5;
    float Vis = 1. / (4. * (NL * (1. - kk) + kk) * (NV * (1. - kk) + kk));
    vec3 F = F0 + (1. - F0) * pow(1. - max(0., dot(H, V)), 5.);
    c += F * Dg * Vis * NL;
    return c * E * g;
}

// Öndeki halkanın ışıkları, onun açıklığından geçebildiği kadar gelir
float gecer(vec3 yer) {
    float t = (uOn.y - vP.z) / (yer.z - vP.z);
    float r = length(mix(vP.xy, yer.xy, t));
    return uOn.z * smoothstep(uOn.x * 1.08, uOn.x * .92, r);
}

float ton(float x) { // Blender AgX - Medium High Contrast
    float t = clamp((log2(max(x, 1e-6)) + 10.5) / 14.5, 0., 1.);
    return clamp(((((((((((-505.1500) * t + (1895.69946)) * t + (-2848.09109)) * t + (2202.86397)) * t + (-948.91192)) * t + (229.22181)) * t + (-25.91619)) * t + (1.24637)) * t + (0.00152)) * t + (-0.00033)), 0., 1.);
}

void main() {
    float z0 = uOn.w;
    V = normalize(uGoz - vP);
    N = normalize(vN);
    float en = length(vT); Tn = vT / en;
    // Fırçalanmış yüzey: bıçak boyunca ince çizgiler; pikselden inceyse söner (titreşmesin)
    float iz = uPiksel * length(uGoz - vP) / en * 90.;
    float g1 = smoothstep(1.1, .3, iz);
    if (g1 > 0.) {
        vec2 p = vec2((vU.x + vU.z * .37) * 90., (vU.y + vU.z) * 6.);
        float b = gurultu(p) + .6 * gurultu(p * vec2(2.1, 2.)) * smoothstep(.55, .15, iz);
        N = normalize(N + Tn * b * .05 * g1);
    }
    NV = max(.02, dot(N, V));
    renk = uMalzeme.x * vec3(.98, 1., 1.06);
    F0 = mix(vec3(.04), renk, uMalzeme.y);
    alfa = uMalzeme.z * uMalzeme.z;

    float r = length(vP.xy);
    float h = .55 * .5714 * (.35 + .65 * min(1., r / 5.)) + .011;
    kenarD = (.5714 - vU.x) * en + h * Tn.z;
    kenarH = h * vG.z;
    float yuz = 1. - vU.w;
    float gol = yuz;
    // Kenarın altına yalnızca yandan gelen ışık girer; içeri doğru söner
    ortu = mix(1., smoothstep(-2.6, .4, kenarD / kenarH), yuz);

    vec3 c = alan(vec3(-2.5, 6., z0 + 4.2), vec3(.5, 1., z0 - .6), 520. * uIsik, vec2(1.6), gol);
    c += alan(vec3(6.5, .5, z0 + 2.6), vec3(1.2, 0., z0 - .6), 420. * uIsik, vec2(1., 4.), gol);
    if (uOn.z > 0.) {
        float zo = uOn.y;
        vec3 y1 = vec3(-2.5, 6., zo + 4.2); vec3 y2 = vec3(6.5, .5, zo + 2.6);
        float g2 = gecer(y1); float g3 = gecer(y2);
        if (g2 > 0.) c += g2 * alan(y1, vec3(.5, 1., zo - .6), 520. * uIsikOn, vec2(1.6), gol);
        if (g3 > 0.) c += g3 * alan(y2, vec3(1.2, 0., zo - .6), 420. * uIsikOn, vec2(1., 4.), gol);
    }
    if (uMalzeme.w > 0.) c += alan(vec3(-3., -1., z0 + 9.5), vec3(0., 0., z0), uMalzeme.w, vec2(7.), gol * uDolguGolge);
    // Arkadaki ışık yalnızca açıklığın dudağına vurur
    c += alan(vec3(1.5, 1.2, z0 - 2.2), vec3(0., 0., z0), 110., vec2(1.), 0.) * smoothstep(.02, 0., vU.y);

    // Bıçaklar arasında yansıyan ışık
    float ao = .5 + .5 * kenarD / sqrt(kenarD * kenarD + kenarH * kenarH + 1e-5);
    c += renk * renk * .15 * ao * ao * (1. + uMalzeme.w / 620.) * uIsik;
    ortu = max(ortu, .3 * min(1., uMalzeme.w / 620.)); // açık bıçaklarda gölgenin içi de ışık alır
    c *= ortu * mix(1., .55, vU.w);
    float tane = (kr(gl_FragCoord.xy) - .5) / 255.; // koyu geçişlerde renk basamağı görünmesin
    gl_FragColor = vec4(vec3(ton(c.r), ton(c.g), ton(c.b)) + tane, 1.);
}`;

const yumusak = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const sik = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ara = (t, d) => { const i = t >= 1 ? 1 : 0; return d[i] + (d[i + 1] - d[i]) * (t - i); };

// kare -> [halka, bekleme 0..1, açılma 0..1 (çıkışta 1..2)]
const durum = (f0) => {
    let f = f0;
    if (f < GIRIS) return [0, 0, 0];
    f -= GIRIS;
    for (let k = 0; k < 3; k += 1) {
        if (f < BEKLE) return [k, f / BEKLE, 0];
        f -= BEKLE;
        const n = k < 2 ? AC : SON_AC;
        if (f < n) return [k, 1, f / n];
        f -= n;
    }
    return [2, 1, 1 + Math.min(1, f / CIKIS)];
};

// Telefonda iki başlık arası (k: hangi halka, e: 0..1). Filmde halka önce açılıp durur, sonra bekleme hareketi
// başlar; duraktan durağa giderken bu iki ayrı duruş gibi görünür. Burada bütün hareketler e ile birlikte
// başlar ve birlikte biter: tek hareket, tek duruş.
export const araDurum = (k, e) => {
    let alt = 0; let ust = 1;
    for (let i = 0; i < 26; i += 1) { const o = (alt + ust) / 2; if (yumusak(o) < e) alt = o; else ust = o; }
    const a = e <= 0 ? 0 : e >= 1 ? 1 : (alt + ust) / 2;
    const n = k < 2 ? AC : SON_AC;
    return { f: GIRIS + k * (BEKLE + AC) + BEKLE + a * n, durum: [k, e, a] };
};

// Bir karenin bütün sayıları: halkalar, malzemeler, kamera. an: film karesi ya da araDurum
export const sahne = (an, dikey) => {
    const f = an.f ?? an;
    const [k, b, a0] = an.durum ?? durum(f);
    const x = Math.max(0, a0 - 1); const a = Math.min(1, a0); const cx = 0.64 * x ** 1.6;
    const son = k === 2;
    const ilerleme = k + (son ? 0 : yumusak(a));
    const gx = f < GIRIS ? f / GIRIS : 1;
    const ge = 0.5 * gx + 0.5 * gx * gx * (3 - 2 * gx);
    const gor = 1.12 * (0.061 / 1.12) ** ge;
    const halkalar = [0, 1, 2].map((h) => {
        let ac = 0;
        if (h < k) ac = 1; else if (h === k) ac = son ? yumusak(a) : yumusak(Math.min(1, a * 1.25));
        const bek = h === k ? b : (h < k ? 1 : 0);
        let ri = 0.36 + 0.08 * bek + (son && h === 2 ? (dikey ? 1.8 : 1.12) : 4.3) * ac;
        if (h === 2) ri += 3.6 * cx;
        let gizli = h < k; let golgede = 1;
        if (gx < 1) {
            const bas = [0, 0.3, 0.42][h];
            const oran = h ? 1.12 + ([1, 0.476, 0.312][h] - 1.12) * yumusak(sik((gx - bas) / (1 - bas))) : 1;
            gizli = h > 0 && oran >= 1;
            // Arkadaki halka öndekinin gölgesinde belirir, öne geldikçe aydınlanır (yoksa kenarında kopuk parça gibi durur)
            golgede = 0.3 + 0.7 * yumusak(sik((1 - oran) / 0.42));
            ri = Math.min(8, gor * oran * (5.9 + h * ARALIK));
        }
        const t = sik(0.6 * ilerleme + 0.4 * h, 0, 2);
        return {
            ri, gizli, z: -h * ARALIK, yon: h % 2 ? -1 : 1,
            aci: h * 0.9 + 0.1 * bek + 1.15 * ac + (h === 2 ? 0.8 * cx : 0) - 1.5 * (1 - ge),
            renk: Math.exp(ara(t, [Math.log(0.52), Math.log(0.15), Math.log(0.045)])) * (h ? golgede : 1),
            metal: ara(t, [0.15, 0.35, 0.5]), puruz: ara(t, [0.5, 0.45, 0.42]),
            dolgu: 620 * Math.max(0, 1 - t / 1.5) ** 1.3,
        };
    });
    const e = yumusak(a);
    // 6.2 ve 2 * e: halka değişirken kamera bir öncekinin bittiği yerden sürer
    const uzak = 5.9 - 0.3 * b - (son ? 0.8 : 6.2) * e - 4.2 * cx;
    const sap = son ? 1 - e : 1;
    const s = Math.sin(e * Math.PI);
    return {
        halkalar,
        goz: [0.25 * sap * Math.sin(k * 2 + e * 2), -0.2 * sap * Math.cos(k * 2 + e * 2), -k * ARALIK + uzak],
        egim: 0.02 * s, donme: 0.1 * s * (k % 2 ? 1 : -1),
    };
};

// Blender kamerası + "cover": film hangi oranda çekildiyse ekranı öyle doldurur
const kameraMatrisi = (s, W, H, dikey, fx, fy) => {
    const oran = dikey ? ORAN.dikey : ORAN.yatay;
    const tan = 18 / (dikey ? 40 : 30);
    const sx = dikey ? 0 : -0.09; const sy = dikey ? -0.22 : -0.035;
    const gen = Math.max(1, (H * oran) / W) * 1.0; const yuk = Math.max(1, W / oran / H);
    const px = gen / tan; const py = (yuk * oran) / tan;
    const ox = -2 * sx * gen - fx * 0.024 * gen; const oy = -2 * sy * oran * yuk + fy * 0.024 * yuk;
    const [n, u] = [0.05, 40];
    const c = Math.cos(s.donme); const d = Math.sin(s.donme); const e = Math.cos(s.egim); const g = Math.sin(s.egim);
    // dünya -> kamera: dönmenin (Rz * Rx) devriği
    const R = [[c, d, 0], [-d * e, c * e, g], [d * g, -c * g, e]];
    const T = R.map((r) => -(r[0] * s.goz[0] + r[1] * s.goz[1] + r[2] * s.goz[2]));
    const sat = (i) => (i < 3 ? [...R[i], T[i]] : 0);
    const [X, Y, Z] = [sat(0), sat(1), sat(2)];
    const M = new Float32Array(16);
    for (let j = 0; j < 4; j += 1) {
        M[j * 4] = px * X[j] - ox * Z[j];
        M[j * 4 + 1] = py * Y[j] - oy * Z[j];
        M[j * 4 + 2] = -((u + n) / (u - n)) * Z[j] - (j === 3 ? (2 * u * n) / (u - n) : 0);
        M[j * 4 + 3] = -Z[j];
    }
    return { M, piksel: (2 * tan) / (W * gen) };
};

const ag = () => {
    const NU = 14; const NV = 72; // bıçağın görünen yarısı sık örneklenir
    const nok = []; const ucg = [];
    const us = [0, 0.02, 0.0476, ...Array.from({ length: NU - 3 }, (_, i) => 0.0476 + (0.68 - 0.0476) * ((i + 1) / (NU - 3)))];
    for (let b = 0; b < BICAK; b += 1) {
        const on = nok.length / 4;
        for (let j = 0; j < NV; j += 1) for (let i = 0; i < NU; i += 1) nok.push(us[i], j / (NV - 1), b, 0);
        const dort = (p, q, r, s) => ucg.push(p, q, r, p, r, s);
        for (let j = 0; j < NV - 1; j += 1) {
            for (let i = 0; i < NU - 1; i += 1) {
                const o = on + j * NU + i; dort(o, o + 1, o + NU + 1, o + NU);
            }
        }
        // Kalınlık: uzun kenar ve açıklığın dudağı
        const ku = nok.length / 4;
        for (let j = 0; j < NV; j += 1) nok.push(0, j / (NV - 1), b, 1);
        for (let j = 0; j < NV - 1; j += 1) dort(on + j * NU, on + (j + 1) * NU, ku + j + 1, ku + j);
        const kv = nok.length / 4;
        for (let i = 0; i < NU; i += 1) nok.push(us[i], 0, b, 1);
        for (let i = 0; i < NU - 1; i += 1) dort(on + i, on + i + 1, kv + i + 1, kv + i);
    }
    return { nok: new Float32Array(nok), ucg: new Uint16Array(ucg) };
};

// null döner: WebGL yok. ciz(f, W, H, fx, fy): kare numarası kesirli olabilir, hareket süreklidir.
export function gecitCizer(tuval) {
    const gl = tuval.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) return null;
    let P; let yer; let adet;
    const hazirla = () => {
        const golgelendir = (tur, kaynak) => {
            const s = gl.createShader(tur); gl.shaderSource(s, kaynak); gl.compileShader(s); gl.attachShader(P, s);
            return s;
        };
        P = gl.createProgram();
        const s1 = golgelendir(gl.VERTEX_SHADER, TEPE); const s2 = golgelendir(gl.FRAGMENT_SHADER, PARCA);
        gl.bindAttribLocation(P, 0, 'a'); gl.linkProgram(P);
        if (!gl.getProgramParameter(P, gl.LINK_STATUS)) {
            const hata = gl.getShaderInfoLog(s1) || gl.getShaderInfoLog(s2) || gl.getProgramInfoLog(P);
            if (!gl.isContextLost()) console.warn('gecit:', hata);
            return false;
        }
        gl.useProgram(P);
        yer = Object.fromEntries(['uHalka', 'uKamera', 'uGoz', 'uMalzeme', 'uOn', 'uIsik', 'uIsikOn', 'uPiksel', 'uDolguGolge']
            .map((ad) => [ad, gl.getUniformLocation(P, ad)]));
        const { nok, ucg } = ag(); adet = ucg.length;
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, nok, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ucg, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
        gl.enable(gl.DEPTH_TEST);
        return true;
    };
    if (!hazirla()) return null;

    return {
        gl,
        hazirla,
        ciz: (an, W, H, fx = 0, fy = 0) => {
            const dikey = W < H;
            const f = an.f ?? an;
            const s = sahne(an, dikey);
            const { M, piksel } = kameraMatrisi(s, W, H, dikey, fx, fy);
            // Açıklığın içi: girişte üstteki sayfa, çıkışta alttaki sayfa görünür; arada karanlık
            const karanlik = f < 48 ? sik((f - 30) / 18) : sik((165 - f) / 18);
            gl.viewport(0, 0, W, H);
            gl.clearColor(0, 0, 0, karanlik); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); // eslint-disable-line no-bitwise
            gl.uniformMatrix4fv(yer.uKamera, false, M);
            gl.uniform3fv(yer.uGoz, s.goz); gl.uniform1f(yer.uPiksel, piksel);
            s.halkalar.forEach((h, i) => {
                if (h.gizli) return;
                const on = s.halkalar[i - 1];
                const G = [0.5, 0.8, 1];
                gl.uniform4f(yer.uHalka, h.ri, h.aci, h.z, h.yon);
                gl.uniform4f(yer.uMalzeme, h.renk, h.metal, h.puruz, h.dolgu);
                gl.uniform4f(yer.uOn, on ? on.ri : 0, on ? on.z : 0, on ? 1 : 0, h.z);
                gl.uniform1f(yer.uIsik, G[i]); gl.uniform1f(yer.uIsikOn, on ? G[i - 1] : 0);
                gl.uniform1f(yer.uDolguGolge, i === 0 ? 1 : 0);
                gl.drawElements(gl.TRIANGLES, adet, gl.UNSIGNED_SHORT, 0);
            });
        },
    };
}
