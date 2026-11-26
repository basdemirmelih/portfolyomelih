import React, { useEffect, useRef } from 'react';

// Karlı dağ arka planı (igloo.inc'in tekniği incelenerek kuruldu):
// - Dağlar: gerçek bir 3B arazi, ışın yürütmesiyle çizilir: aşınmış gürültü yüzeyi, yandan güneş,
//   yumuşak gölge, düz yüzlerde kar, mesafe ve vadi sisi. Ağır olduğu için yalnızca boyut değişince,
//   düşük çözünürlükte bir kez dokuya çizilir; her karede yalnızca o doku basılır.
// - Rüzgâr: igloo'daki gibi tanecik değil, üç farklı yönde akan gürültünün çarpımı. Çarpım çoğu yerde
//   sıfıra yakın, ara ara yükselir: sırtların üzerinden savrulan ince kar perdeleri böyle oluşur.
//   Vadilerde ayrıca ağır ağır akan sis.
// - Kar: küçük, yassı taneler kendi ekseninde döner (dönerken incelip kalınlaşır), sürtünmeyle sabit
//   bir hıza oturmuş gibi süzülür; rüzgâr sertleştikçe yatay savrulur. Yakındakiler iri ve flu.
// "Hareketi azalt" açıksa tek kare çizilir. Bölüm ekranda değilken hiçbir şey çalışmaz.

const GURULTU = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
    float s = 0.0; float a = 0.5;
    for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; }
    return s;
}
`;

const TAM_EKRAN_VERTEX = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const DAG_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 uBoy; uniform float uOlcek; uniform float uP; uniform float uU;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// Türevli değer gürültüsü
vec3 noised(vec2 x) {
    vec2 p = floor(x); vec2 f = fract(x);
    vec2 u = f * f * (3.0 - 2.0 * f); vec2 du = 6.0 * f * (1.0 - f);
    float a = hash(p); float b = hash(p + vec2(1.0, 0.0)); float c = hash(p + vec2(0.0, 1.0)); float d = hash(p + vec2(1.0, 1.0));
    return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y,
                du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
}
const mat2 m2 = mat2(0.8, -0.6, 0.6, 0.8);
// Türev ağırlıklı fbm: dik yamaçlarda ayrıntı söner, sırtlar ve dereler aşınmış gibi durur
float arazi(vec2 x, int okt) {
    vec2 p = x * 0.055; float a = 0.0; float b = 1.0; vec2 d = vec2(0.0);
    for (int i = 0; i < 11; i++) {
        if (i >= okt) break;
        vec3 n = noised(p); d += n.yz;
        a += b * n.x / (1.0 + dot(d, d));
        b *= 0.5; p = m2 * p * 2.0;
    }
    return a * 11.0;
}
vec3 normal(vec2 p, float t) {
    float e = max(0.003 * t, 0.01);
    return normalize(vec3(arazi(p - vec2(e, 0.0), 11) - arazi(p + vec2(e, 0.0), 11), 2.0 * e,
                          arazi(p - vec2(0.0, e), 11) - arazi(p + vec2(0.0, e), 11)));
}
float golge(vec3 ro, vec3 rd) {
    float res = 1.0; float t = 0.3;
    for (int i = 0; i < 36; i++) {
        vec3 p = ro + rd * t;
        float h = p.y - arazi(p.xz, 6);
        res = min(res, 8.0 * h / t);
        t += clamp(h, 0.3, 3.0);
        if (res < 0.0 || t > 40.0) break;
    }
    return clamp(res, 0.0, 1.0);
}
void main() {
    vec2 px = gl_FragCoord.xy / uOlcek - uP;
    float yUst = uBoy.y - px.y;
    vec2 uv = vec2(px.x - uBoy.x * 0.5, uBoy.y * 0.6 - yUst) / uU;
    vec3 ro = vec3(2.0, 0.0, -6.0);
    ro.y = arazi(ro.xz, 7) + 4.5;
    vec3 ileri = normalize(vec3(0.12, -0.07, 1.0));
    vec3 sag = normalize(cross(vec3(0.0, 1.0, 0.0), ileri));
    vec3 yuk = cross(ileri, sag);
    vec3 rd = normalize(ileri * 1.5 + sag * uv.x + yuk * uv.y);
    float t = 0.5; float h = 1.0;
    for (int i = 0; i < 180; i++) {
        vec3 q = ro + rd * t;
        h = q.y - arazi(q.xz, 7);
        if (h < 0.002 * t || t > 160.0) break;
        t += 0.5 * h;
    }
    if (h >= 0.002 * t) { gl_FragColor = vec4(0.0); return; }
    vec3 p = ro + rd * t;
    vec3 n = normal(p.xz, t);
    vec3 gunes = normalize(vec3(-0.8, 0.5, 0.3));
    float dif = clamp(dot(n, gunes), 0.0, 1.0);
    float sh = dif > 0.0 ? golge(p + n * 0.05, gunes) : 0.0;
    float amb = 0.55 + 0.45 * n.y;
    // Kar düz ve yukarı bakan yüzlere tutunur; kenarı gürültüyle dağınık
    float kar = smoothstep(0.6, 0.8, n.y + (noised(p.xz * 1.9).x - 0.5) * 0.35);
    vec3 alb = mix(vec3(0.33, 0.34, 0.37), vec3(0.95, 0.96, 0.97), kar);
    vec3 renk = alb * (dif * sh * 1.0 + amb * 0.5);
    // Sis: mesafeyle ve vadilerde (alçakta) artar; rengi bölüm zemininin rengi
    float sis = 0.27 + 0.73 * (1.0 - exp(-t * 0.028));
    sis += (1.0 - sis) * clamp(exp(-(p.y - ro.y + 3.0) * 0.6), 0.0, 1.0) * 0.55 * (1.0 - exp(-t * 0.06));
    sis = clamp(sis, 0.0, 1.0);
    renk = mix(renk, vec3(0.725, 0.745, 0.773), sis);
    float a = 0.92 * (1.0 - smoothstep(0.75, 0.97, sis));
    gl_FragColor = vec4(renk * a, a);
}
`;

// Hazır dağ dokusunu ekrana kaydırarak basar; bölümün altına doğru söner
const DOKU_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uDoku; uniform vec2 uDokuBoy; uniform vec2 uKayma; uniform vec2 uRes;
uniform float uDpr; uniform float uP;
void main() {
    vec2 px = gl_FragCoord.xy / uDpr;
    vec4 c = texture2D(uDoku, (px + uP + uKayma) / uDokuBoy);
    float yUst = uRes.y - px.y;
    gl_FragColor = c * (1.0 - smoothstep(uRes.y * 0.84, uRes.y, yUst));
}
`;

// uMod 0: vadilerde akan sis, 1: sırtlardan savrulan kar perdeleri
const HAVA_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 uRes; uniform float uDpr; uniform float uU; uniform float uT; uniform float uMod;
${GURULTU}
void main() {
    vec2 px = gl_FragCoord.xy / uDpr;
    float y = 1.0 - px.y / uRes.y;
    vec2 q = vec2(px.x, uRes.y - px.y) / uU;
    float a;
    if (uMod < 0.5) {
        float m = fbm(q * vec2(1.3, 4.2) + vec2(-uT * 0.3, uT * 0.04));
        float bant = smoothstep(0.5, 0.72, y) * (1.0 - smoothstep(0.82, 1.0, y));
        a = smoothstep(0.42, 0.78, m) * bant * 0.3;
    } else {
        // Üç akışın çarpımı: çoğu yerde boş, ara ara ince uzun perdeler
        vec2 uv = q * vec2(1.6, 5.5);
        float w = fbm(uv + vec2(-uT, uT * 0.4));
        w *= fbm(uv * 1.25 + vec2(-uT * 1.15, 0.75));
        w *= fbm(uv * 0.5 + vec2(-uT * 0.85, -uT * 0.35));
        w = smoothstep(0.05, 0.2, w);
        float bant = smoothstep(0.48, 0.7, y) * (1.0 - smoothstep(0.86, 1.0, y));
        a = w * bant * 0.34;
    }
    a += (hash(gl_FragCoord.xy + fract(uT) * 91.0) - 0.5) * (1.5 / 255.0); // bantlaşmayı kırar
    a = clamp(a, 0.0, 1.0);
    gl_FragColor = vec4(vec3(0.94, 0.95, 0.97) * a, a);
}
`;

const KAR_VERTEX = /* glsl */ `
attribute vec3 aKonum; // x, y (0..1), derinlik
attribute vec4 aRnd;
uniform vec2 uRes; uniform float uDpr; uniform float uT; uniform float uRuzgar; uniform float uDusus; uniform float uKayma;
varying float vAci; varying float vYassi; varying float vAlfa; varying float vZ;
const float PAY = 40.0;
void main() {
    float z = aKonum.z;
    vec2 alan = uRes + 2.0 * PAY;
    float hiz = mix(0.35, 1.0, z);
    float x = aKonum.x * alan.x + uRuzgar * hiz * mix(0.8, 1.2, aRnd.y) + sin(uT * 0.2 + aRnd.x * 15.65) * 26.0 * z;
    float y = aKonum.y * alan.y + uDusus * hiz * mix(0.6, 1.0, aRnd.z) - uKayma * z;
    x = mod(x, alan.x) - PAY;
    y = mod(y, alan.y) - PAY;
    gl_Position = vec4(x / uRes.x * 2.0 - 1.0, 1.0 - y / uRes.y * 2.0, 0.0, 1.0);
    float boy = mix(1.3, 4.0, z * z);
    if (aRnd.w > 0.95) boy *= 2.6; // birkaç tane çok yakında, flu
    gl_PointSize = boy * 2.4 * uDpr;
    vAci = uT * mix(0.75, 1.25, aRnd.z) + aRnd.z * 6.283;
    vYassi = max(0.22, abs(cos(uT * mix(0.6, 1.4, aRnd.x) + aRnd.y * 6.283)));
    float nabiz = sin(uT * 0.8 + aRnd.w * 40.0) * 0.5 + 0.5;
    vAlfa = mix(0.3, 0.85, z) * mix(0.55, 1.0, nabiz) * (aRnd.w > 0.95 ? 0.3 : 1.0);
    vAlfa *= 1.0 - smoothstep(0.86, 1.0, y / uRes.y);
    vZ = z;
}
`;

const KAR_FRAGMENT = /* glsl */ `
precision highp float;
varying float vAci; varying float vYassi; varying float vAlfa; varying float vZ;
void main() {
    vec2 p = gl_PointCoord - 0.5;
    float c = cos(vAci); float s = sin(vAci);
    p = mat2(c, s, -s, c) * p;
    p.x /= vYassi; // kendi ekseninde dönen yassı tane: yan dönünce incelir
    float d = length(p) * 2.0 * 2.4;
    float sekil = clamp(1.0 - d, 0.0, 1.0);
    float a = sekil * vAlfa;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vec3(mix(0.86, 1.0, vZ)) * a, a);
}
`;

const PAY = 60; // dokunun kaydırma payı (px)

// Tekrarlanabilir 1B değer gürültüsü (rüzgâr şiddeti için)
function gurultu1(tohum) {
    let s = tohum;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const d = Array.from({ length: 256 }, r);
    return (x) => {
        const i = Math.floor(x);
        const f = x - i;
        const u = f * f * (3 - 2 * f);
        return d[i & 255] * (1 - u) + d[(i + 1) & 255] * u;
    };
}

// Kurulum: three.js yüklendikten sonra çağrılır, temizleme işlevi döndürür
function kur(THREE, tuval, bolum, azalt) {
    let ciz;
    try {
        ciz = new THREE.WebGLRenderer({ canvas: tuval, alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
    } catch (e) {
        return () => {}; // WebGL yoksa arka plan sade kalır
    }
    const mobil = window.matchMedia('(pointer: coarse)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, mobil ? 1 : 1.5);
    const DAG_OLCEK = mobil ? 0.5 : 0.8; // dağ dokusunun çözünürlüğü (CSS pikseline oran)
    ciz.setPixelRatio(dpr);
    ciz.setClearColor(0x000000, 0);
    ciz.autoClear = false;

    const kamera = new THREE.Camera();
    const duz = new THREE.PlaneGeometry(2, 2);
    const sahne = new THREE.Scene();
    const dagSahne = new THREE.Scene();

    const dagMalzeme = new THREE.ShaderMaterial({
        vertexShader: TAM_EKRAN_VERTEX,
        fragmentShader: DAG_FRAGMENT,
        uniforms: {
            uBoy: { value: new THREE.Vector2(1, 1) }, uOlcek: { value: DAG_OLCEK },
            uP: { value: PAY }, uU: { value: 1 },
        },
        blending: THREE.NoBlending,
        depthTest: false,
        depthWrite: false,
    });
    dagSahne.add(new THREE.Mesh(duz, dagMalzeme));

    const ortak = { uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: dpr }, uU: { value: 1 }, uT: { value: 0 } };
    const katmanMalz = (fragmentShader, ek) => new THREE.ShaderMaterial({
        vertexShader: TAM_EKRAN_VERTEX,
        fragmentShader,
        uniforms: { ...ortak, ...ek },
        transparent: true,
        premultipliedAlpha: true,
        depthTest: false,
        depthWrite: false,
    });

    const doku = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    const dokuMalz = katmanMalz(DOKU_FRAGMENT, {
        uDoku: { value: doku.texture }, uDokuBoy: { value: new THREE.Vector2(1, 1) },
        uKayma: { value: new THREE.Vector2() }, uP: { value: PAY },
    });
    const sisMalz = katmanMalz(HAVA_FRAGMENT, { uMod: { value: 0 } });
    const perdeMalz = katmanMalz(HAVA_FRAGMENT, { uMod: { value: 1 } });
    // Çizim sırası: dağlar, vadi sisi, kar perdeleri, kar
    // Sis ve kar perdeleri yalnızca bölümün alt yarısında görünür: o pasların dörtgeni de yalnızca
    // orayı kaplar (üst yarının her karede boşuna gölgelendirilmesi önlenir; ekran kartı yükü yarıya iner).
    const altYari = new THREE.PlaneGeometry(2, 1.1).translate(0, -0.45, 0);
    [dokuMalz, sisMalz, perdeMalz].forEach((m, i) => {
        const mesh = new THREE.Mesh(i === 0 ? duz : altYari, m);
        mesh.renderOrder = i;
        mesh.frustumCulled = false;
        sahne.add(mesh);
    });

    const ADET = mobil ? 260 : 650;
    const kGeo = new THREE.BufferGeometry();
    const konum = new Float32Array(ADET * 3);
    const rnd = new Float32Array(ADET * 4);
    for (let i = 0; i < ADET; i += 1) {
        konum[i * 3] = Math.random();
        konum[i * 3 + 1] = Math.random();
        konum[i * 3 + 2] = Math.pow(Math.random(), 1.4); // uzak taneler daha çok
        for (let j = 0; j < 4; j += 1) rnd[i * 4 + j] = Math.random();
    }
    kGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ADET * 3), 3));
    kGeo.setAttribute('aKonum', new THREE.BufferAttribute(konum, 3));
    kGeo.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 4));
    const karMalz = new THREE.ShaderMaterial({
        vertexShader: KAR_VERTEX,
        fragmentShader: KAR_FRAGMENT,
        uniforms: {
            ...ortak,
            uRuzgar: { value: 0 }, uDusus: { value: 0 }, uKayma: { value: 0 },
        },
        transparent: true,
        premultipliedAlpha: true,
        depthTest: false,
        depthWrite: false,
    });
    const kar = new THREE.Points(kGeo, karMalz);
    kar.frustumCulled = false;
    kar.renderOrder = 10;
    sahne.add(kar);

    let W = 1;
    let H = 1;
    const boyutla = () => {
        W = Math.max(1, bolum.clientWidth);
        H = Math.max(1, bolum.clientHeight);
        ciz.setSize(W, H, false);
        const U = Math.min(H, Math.max(W, 640));
        ortak.uRes.value.set(W, H);
        ortak.uU.value = U;
        const dw = W + PAY * 2;
        const dh = H + PAY * 2;
        doku.setSize(Math.round(dw * DAG_OLCEK), Math.round(dh * DAG_OLCEK));
        dagMalzeme.uniforms.uBoy.value.set(W, H);
        dagMalzeme.uniforms.uU.value = U;
        ciz.setRenderTarget(doku);
        ciz.setClearColor(0x000000, 0);
        ciz.clear();
        ciz.render(dagSahne, kamera);
        ciz.setRenderTarget(null);
        dokuMalz.uniforms.uDokuBoy.value.set(dw, dh);
    };

    // Rüzgâr: gürültüyle esip duran şiddet; fare hareketi kısa bir itiş ekler
    const siddetG = gurultu1(9);
    let zaman = 0;
    let ruzgar = 0;
    let dusus = 0;
    let perde = 0;
    let itis = 0;
    let fareX = 0;
    let fareHedef = 0;
    let sonFareX = null;
    const fareHareket = (e) => {
        fareHedef = e.clientX / window.innerWidth - 0.5;
        if (sonFareX !== null) itis += (e.clientX - sonFareX) * 0.6;
        sonFareX = e.clientX;
        itis = Math.max(-260, Math.min(260, itis));
    };

    const kare = (dt) => {
        zaman += dt;
        const g = siddetG(zaman * 0.09);
        const siddet = 0.4 + 1.25 * g * g;
        itis *= Math.exp(-dt * 1.6);
        const U = ortak.uU.value / 1000;
        ruzgar += (62 * siddet * U + itis) * dt;
        dusus += 24 * U * (1 + 0.15 * siddet) * dt;
        perde += 0.05 * siddet * dt + itis * 0.0002 * dt;
        fareX += (fareHedef - fareX) * Math.min(1, dt * 3);

        const r = bolum.getBoundingClientRect();
        const ilerleme = Math.max(-1, Math.min(1, (window.innerHeight / 2 - (r.top + r.height / 2)) / (window.innerHeight / 2 + r.height / 2)));
        dokuMalz.uniforms.uKayma.value.set(fareX * 12, -ilerleme * 26);
        ortak.uT.value = zaman;
        sisMalz.uniforms.uT.value = perde * 0.5 + zaman * 0.004;
        perdeMalz.uniforms.uT.value = perde;
        karMalz.uniforms.uRuzgar.value = ruzgar;
        karMalz.uniforms.uDusus.value = dusus;
        karMalz.uniforms.uKayma.value = ilerleme * 60;

        ciz.setRenderTarget(null);
        ciz.setClearColor(0x000000, 0);
        ciz.clear();
        ciz.render(sahne, kamera);
    };

    let raf = 0;
    let gorunur = false;
    let son = performance.now();
    const dongu = (simdi) => {
        const dt = Math.min(0.05, (simdi - son) / 1000);
        son = simdi;
        kare(dt);
        if (gorunur) raf = requestAnimationFrame(dongu);
    };

    boyutla();
    zaman = 20; // ilk karede taneler ve perdeler dağılmış olsun
    kare(0);
    const gozcu = new IntersectionObserver(([g]) => {
        gorunur = g.isIntersecting;
        cancelAnimationFrame(raf);
        if (gorunur && !azalt) { son = performance.now(); raf = requestAnimationFrame(dongu); }
    });
    gozcu.observe(bolum);
    const yeniden = () => { boyutla(); kare(0); };
    if (!azalt) window.addEventListener('pointermove', fareHareket, { passive: true });
    // Bölümün yüksekliği yazı tipleri yüklenince değişebilir
    const boyutGozcu = new ResizeObserver(() => {
        if (Math.abs(bolum.clientHeight - H) > 2 || Math.abs(bolum.clientWidth - W) > 2) yeniden();
    });
    boyutGozcu.observe(bolum);

    return () => {
        cancelAnimationFrame(raf);
        gozcu.disconnect();
        boyutGozcu.disconnect();
        window.removeEventListener('pointermove', fareHareket);
        doku.dispose();
        [dagMalzeme, dokuMalz, sisMalz, perdeMalz, karMalz].forEach((m) => m.dispose());
        duz.dispose();
        altYari.dispose();
        kGeo.dispose();
        ciz.dispose();
    };
}

// three.js ana pakete girmesin diye bölüm ekrana yaklaşınca yüklenir (parçacık sahnesiyle aynı parça);
// böylece sayfanın ilk açılışı ve giriş ekranı bundan hiç etkilenmez.
const KarliDag = ({ azalt }) => {
    const tuvalRef = useRef(null);

    useEffect(() => {
        const tuval = tuvalRef.current;
        const bolum = tuval?.parentElement;
        if (!tuval || !bolum) return undefined;
        let temizle = null;
        let bitti = false;
        const yaklasti = new IntersectionObserver(([g]) => {
            if (!g.isIntersecting) return;
            yaklasti.disconnect();
            import('three').then((THREE) => {
                if (!bitti) temizle = kur(THREE, tuval, bolum, azalt);
            }).catch(() => {});
        }, { rootMargin: '120% 0px' });
        yaklasti.observe(bolum);
        return () => {
            bitti = true;
            yaklasti.disconnect();
            if (temizle) temizle();
        };
    }, [azalt]);

    return <canvas className="karli-dag" ref={tuvalRef} aria-hidden="true" />;
};

export default KarliDag;
