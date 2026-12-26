import React, { useEffect, useRef } from 'react';

// Karlı dağ arka planı (kar ve rüzgâr için igloo.inc'in tekniği incelendi):
// - Dağlar: erozyon simülasyonuyla üretilmiş, önceden ışıklandırılmış bir sıradağ (araclar/dag-uret.cpp).
//   Uzak, orta ve yakın olarak üç saydam görseldir. Kaydırdıkça her katman ufuk noktasından kendi
//   hızında büyür: dağın içine gerçek derinlikle girilir. Tarayıcıda arazi hesabı yapılmaz.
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

// Üç dağ katmanını ve havayı (sis + kar perdeleri) tek geçişte birleştirir. Önden arkaya gidilir:
// öndeki katmanın tamamen örttüğü yerde arkadakiler hiç okunmaz. Bölümün altına doğru söner.
const DAG_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uYakinDoku; uniform sampler2D uOrtaDoku; uniform sampler2D uUzakDoku; uniform sampler2D uHava;
uniform vec2 uGorsel; uniform vec2 uRes; uniform vec2 uUfuk; uniform float uDpr; uniform float uTepe;
uniform vec3 uBuyume; uniform vec3 uKayma; uniform vec3 uGuc; // yakın, orta, uzak
vec4 oku(sampler2D doku, vec2 px, float buyume, float kayma, float guc) {
    vec2 uv = (px - uUfuk + vec2(kayma, 0.0)) / (uGorsel * buyume) + 0.5; // görselin ortası ufuk noktasıdır
    vec2 k = step(vec2(0.0), uv) * step(uv, vec2(1.0));
    return texture2D(doku, uv) * (guc * k.x * k.y);
}
void main() {
    vec2 px = gl_FragCoord.xy / uDpr;
    if (px.y > uTepe) { gl_FragColor = vec4(0.0); return; } // zirvelerin üstü gökyüzü: hesap yok
    vec4 c = oku(uYakinDoku, px, uBuyume.x, uKayma.x, uGuc.x);
    if (c.a < 0.995) c += (1.0 - c.a) * oku(uOrtaDoku, px, uBuyume.y, uKayma.y, uGuc.y);
    if (c.a < 0.995) c += (1.0 - c.a) * oku(uUzakDoku, px, uBuyume.z, uKayma.z, uGuc.z);
    c *= smoothstep(0.0, uRes.y * 0.18, px.y);
    float h = texture2D(uHava, px / uRes).a;
    gl_FragColor = vec4(0.94, 0.95, 0.97, 1.0) * h + c * (1.0 - h);
}
`;

// Vadilerde akan sis ve sırtlardan savrulan kar perdeleri. Yumuşak oldukları için ekranın üçte biri
// çözünürlükte çizilir (piksel işi dokuzda bir); yalnızca yoğunluk (a) yazılır.
const HAVA_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 uRes; uniform float uDpr; uniform float uU; uniform float uSisT; uniform float uPerdeT;
${GURULTU}
void main() {
    vec2 px = gl_FragCoord.xy / uDpr;
    float y = 1.0 - px.y / uRes.y;
    vec2 q = vec2(px.x, uRes.y - px.y) / uU;
    if (y < 0.48) { gl_FragColor = vec4(0.0); return; }
    float m = fbm(q * vec2(1.3, 4.2) + vec2(-uSisT * 0.3, uSisT * 0.04));
    float sis = smoothstep(0.42, 0.78, m) * smoothstep(0.5, 0.72, y) * (1.0 - smoothstep(0.82, 1.0, y)) * 0.3;
    // Perdeler: üç akışın çarpımı. Çoğu yerde boş, ara ara ince uzun
    vec2 uv = q * vec2(1.6, 5.5);
    float w = fbm(uv + vec2(-uPerdeT, uPerdeT * 0.4));
    w *= fbm(uv * 1.25 + vec2(-uPerdeT * 1.15, 0.75));
    w *= fbm(uv * 0.5 + vec2(-uPerdeT * 0.85, -uPerdeT * 0.35));
    float perde = smoothstep(0.05, 0.2, w) * smoothstep(0.48, 0.7, y) * (1.0 - smoothstep(0.86, 1.0, y)) * 0.34;
    gl_FragColor = vec4(1.0 - (1.0 - sis) * (1.0 - perde));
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
function kur(THREE, tuval, bolum, azalt, yol) {
    let ciz;
    try {
        ciz = new THREE.WebGLRenderer({ canvas: tuval, alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
    } catch (e) {
        return () => {}; // WebGL yoksa arka plan sade kalır
    }
    const mobil = window.matchMedia('(pointer: coarse)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, mobil ? 1 : 1.5);
    ciz.setPixelRatio(dpr);
    ciz.setClearColor(0x000000, 0);
    ciz.autoClear = false;

    const kamera = new THREE.Camera();
    const duz = new THREE.PlaneGeometry(2, 2);
    const sahne = new THREE.Scene();
    let gorunur = false;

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

    // buyume: yolun sonundaki büyütme, kayma: fareyle yana kayma (px)
    // Ekranda kaplayacağı piksele yakın boydaki görsel seçilir; mipmap gerekmez, okuma ucuzdur
    const kucuk = mobil || Math.max(window.innerWidth, (window.innerHeight * 16) / 9) * dpr < 1500 ? '-kucuk' : '';
    const yukleyici = new THREE.TextureLoader();
    const katmanlar = [
        { dosya: 2, eksen: 'x', buyume: 1.1, kayma: 34 }, // yakın
        { dosya: 1, eksen: 'y', buyume: 0.36, kayma: 14 }, // orta
        { dosya: 0, eksen: 'z', buyume: 0.1, kayma: 5 }, // uzak
    ].map((k) => {
        const katman = { ...k, hazir: false };
        katman.doku = yukleyici.load(`/images/dag-${k.dosya}${kucuk}.webp`, (doku) => {
            ciz.initTexture(doku); // ekran kartına şimdi yüklenir, kaydırma sırasında değil
            katman.hazir = true;
            if (!gorunur) kare(0);
        });
        katman.doku.premultiplyAlpha = true;
        katman.doku.generateMipmaps = false;
        katman.doku.minFilter = THREE.LinearFilter;
        return katman;
    });
    const hava = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    const HAVA_OLCEK = 1 / 3;
    const havaSahne = new THREE.Scene();
    const havaMalz = new THREE.ShaderMaterial({
        vertexShader: TAM_EKRAN_VERTEX,
        fragmentShader: HAVA_FRAGMENT,
        uniforms: { uRes: ortak.uRes, uU: ortak.uU, uDpr: { value: HAVA_OLCEK }, uSisT: { value: 0 }, uPerdeT: { value: 0 } },
        blending: THREE.NoBlending,
        depthTest: false,
        depthWrite: false,
    });
    const havaMesh = new THREE.Mesh(duz, havaMalz);
    havaMesh.frustumCulled = false;
    havaSahne.add(havaMesh);
    const dagMalz = katmanMalz(DAG_FRAGMENT, {
        uYakinDoku: { value: katmanlar[0].doku }, uOrtaDoku: { value: katmanlar[1].doku }, uUzakDoku: { value: katmanlar[2].doku },
        uHava: { value: hava.texture }, uGorsel: { value: new THREE.Vector2(1, 1) }, uUfuk: { value: new THREE.Vector2() }, uTepe: { value: 0 },
        uBuyume: { value: new THREE.Vector3(1, 1, 1) }, uKayma: { value: new THREE.Vector3() }, uGuc: { value: new THREE.Vector3() },
    });
    const dagMesh = new THREE.Mesh(duz, dagMalz);
    dagMesh.frustumCulled = false;
    sahne.add(dagMesh);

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
    let sirtY = 0; // en yüksek zirvenin ekrandaki yeri (üstten px)
    const ZIRVE = 0.2; // zirvenin görselde ufkun üstündeki payı (dag-1.webp)
    const kelime = bolum.querySelector('.hak-dev');
    const boyutla = () => {
        W = Math.max(1, bolum.clientWidth);
        H = Math.max(1, bolum.clientHeight);
        ciz.setSize(W, H, false);
        const U = Math.min(H, Math.max(W, 640));
        ortak.uRes.value.set(W, H);
        ortak.uU.value = U;
        // Görsel ekranı kaplar (16:9). Dik telefonda biraz küçültülür ki zirveler kadraja sığsın.
        const olcek = Math.max((W * 1.05) / 2400, (H / 1350) * (H > W ? 0.8 : 1));
        dagMalz.uniforms.uGorsel.value.set(2400 * olcek, 1350 * olcek);
        // Zirveler dev kelimenin yalnızca alt ucuna değer; harfler her ekranda okunur
        const punto = kelime ? parseFloat(getComputedStyle(kelime).fontSize) : 0;
        sirtY = punto && kelime.offsetHeight ? kelime.offsetTop + punto * 0.88 : H * 0.42;
        hava.setSize(Math.ceil(W * HAVA_OLCEK), Math.ceil(H * HAVA_OLCEK));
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
    let yolda = yol?.current || 0; // yumuşatılmış kaydırma ilerlemesi (0..1)
    const fareHareket = (e) => {
        fareHedef = e.clientX / window.innerWidth - 0.5;
        if (sonFareX !== null) itis += (e.clientX - sonFareX) * 0.6;
        sonFareX = e.clientX;
        itis = Math.max(-260, Math.min(260, itis));
    };

    let kareNo = 0;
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
        yolda += ((yol?.current || 0) - yolda) * Math.min(1, dt * 5);
        const u = dagMalz.uniforms;
        // Dağ yaklaşırken ufuk alçalır: sırtın tepesi hep aynı yükseklikte, kelimenin alt ucunda kalır.
        // Bölüm ekrana girerken dağ biraz aşağıdan yükselir.
        const ortaBuyume = Math.exp(Math.log(1 + katmanlar[1].buyume) * yolda);
        u.uUfuk.value.set(W / 2, H - sirtY - ZIRVE * u.uGorsel.value.y * ortaBuyume - Math.max(0, r.top) * 0.12);
        katmanlar.forEach((k) => {
            u.uKayma.value[k.eksen] = fareX * k.kayma;
            u.uBuyume.value[k.eksen] = Math.exp(Math.log(1 + k.buyume) * yolda);
            u.uGuc.value[k.eksen] += ((k.hazir ? 1 : 0) - u.uGuc.value[k.eksen]) * (azalt ? 1 : Math.min(1, dt * 4));
        });
        u.uTepe.value = H - sirtY + H * 0.06;
        ortak.uT.value = zaman;
        havaMalz.uniforms.uSisT.value = perde * 0.5 + zaman * 0.004;
        havaMalz.uniforms.uPerdeT.value = perde;
        karMalz.uniforms.uRuzgar.value = ruzgar;
        karMalz.uniforms.uDusus.value = dusus;
        karMalz.uniforms.uKayma.value = ilerleme * 60 + yolda * 420;

        // Hava ağır aktığı için iki karede bir yenilenir
        if (kareNo % 2 === 0) { ciz.setRenderTarget(hava); ciz.render(havaSahne, kamera); }
        kareNo += 1;
        ciz.setRenderTarget(null);
        ciz.setClearColor(0x000000, 0);
        ciz.clear();
        ciz.render(sahne, kamera);
    };

    let raf = 0;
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
        katmanlar.forEach((k) => k.doku.dispose());
        hava.dispose();
        [dagMalz, havaMalz, karMalz].forEach((m) => m.dispose());
        duz.dispose();
        kGeo.dispose();
        ciz.dispose();
    };
}

// three.js ana pakete girmesin diye bölüm ekrana yaklaşınca yüklenir (parçacık sahnesiyle aynı parça);
// böylece sayfanın ilk açılışı ve giriş ekranı bundan hiç etkilenmez.
const KarliDag = ({ azalt, ilerleme }) => {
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
                if (!bitti) temizle = kur(THREE, tuval, bolum, azalt, ilerleme);
            }).catch(() => {});
        }, { rootMargin: '120% 0px' });
        yaklasti.observe(bolum);
        return () => {
            bitti = true;
            yaklasti.disconnect();
            if (temizle) temizle();
        };
    }, [azalt, ilerleme]);

    return <canvas className="karli-dag" ref={tuvalRef} aria-hidden="true" />;
};

export default KarliDag;
