// Ortak parça: parçacığın "durması gereken" yeri (şekil dönüşümü + salınım + kıpırtı).
// Hem ekrana çizimde hem de simülasyonun taban geçişinde aynı kod kullanılır.
const ORTAK = /* glsl */ `
attribute vec3 aFrom;
attribute vec3 aTo;
attribute vec3 aNFrom;
attribute vec3 aNTo;
attribute float aRand;
attribute vec2 aRef;   // parçacığın simülasyon dokusundaki yeri

uniform float uProgress;
uniform float uTime;
uniform vec3 uFromOff;
uniform vec3 uToOff;
uniform float uFromRot;
uniform float uToRot;
uniform float uDonus;
uniform float uSacilma;

float ease(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 donY(vec3 v, float a) { v.xz = rot(a) * v.xz; return v; }

vec3 tabanKonum(out vec3 n, out float ucus) {
    // Taneler rastgele gecikmeyle kopar, girdap halinde dönüp yeni şekilde toplanır.
    // uSacilma: gecikme farkı (semboller arası 0.35; ad geçişinde daha az: taneler toplu oturur)
    float p = clamp((uProgress - aRand * uSacilma) / (1.0 - uSacilma), 0.0, 1.0);
    float e = ease(p);
    // Uçuş eğrisi: başta ve sonda yatay (sin²). Düz sinüs sona doğru en dik haliyle iniyordu; girdap son
    // anda hızla kapanıp taneler yerine çarpıyordu. Böylece taneler yerlerine süzülerek oturur.
    float s = sin(3.14159 * p);
    ucus = s * s;

    vec3 a = donY(aFrom, uDonus * uFromRot) + uFromOff;
    vec3 b = donY(aTo, uDonus * uToRot) + uToOff;
    vec3 na = donY(aNFrom, uDonus * uFromRot);
    vec3 nb = donY(aNTo, uDonus * uToRot);

    vec3 pos = mix(a, b, e);
    n = normalize(mix(na, nb, e) + 0.0001);

    // Girdap: uçuştaki parçacıklar şeklin merkezi etrafında döner ve açılır.
    vec3 merkez = mix(uFromOff, uToOff, e);
    vec3 r = pos - merkez;
    r.xz = rot(ucus * (1.8 + aRand * 3.2)) * r.xz;
    r *= 1.0 + ucus * (0.3 + aRand * 0.7);
    pos = merkez + r;
    pos.y += ucus * (aRand - 0.3) * 1.4;

    // Duran şekil tamamen sabittir; hareket yalnızca fareyle gelir
    return pos;
}
`;

// Ekrana çizim. Aynı kod iki kez çizilir: önce gölgeli kürecikler (opak), sonra PARLAMA tanımıyla
// enerjilenmiş parçacıkların ışığı (toplamalı karışım: üst üste bindikçe beyaza doyar).
export const VERTEX = ORTAK + /* glsl */ `
uniform float uSize;
uniform float uMaxSize;
uniform float uFogNear;
uniform float uFogFar;
uniform sampler2D tKonum;  // simülasyon: xyz tabandan sapma, w enerji
uniform float uSimVar;

varying float vLight;
varying float vFog;
varying float vAccent;
varying float vEnerji;
varying float vRnd;

void main() {
    vec3 n;
    float ucus;
    vec3 pos = tabanKonum(n, ucus);

    vec4 sim = texture2D(tKonum, aRef) * uSimVar;
    pos += sim.xyz;
    float enerji = clamp(sim.w, 0.0, 1.0);
    vEnerji = enerji;
    vRnd = fract(aRand * 17.13);

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    float boy = 0.65 + fract(aRand * 7.31) * 0.7;
#ifdef PARLAMA
    // Işık katmanı: yalnızca enerjili parçacıklar; enerjisizler hiç çizilmez
    gl_PointSize = enerji < 0.02 ? 0.0 : min(uSize * boy * 0.9 / -mv.z, uMaxSize);
#else
    // Uçan (fırtına) taneler kar gibi incelir
    gl_PointSize = min(uSize * boy * (1.0 - smoothstep(0.0, 0.6, enerji) * 0.5) / -mv.z, uMaxSize);
#endif

    vec3 nv = normalize(normalMatrix * n);
    float isik = clamp(dot(nv, normalize(vec3(-0.35, 0.55, 0.75))), 0.0, 1.0);
    vLight = 0.28 + isik * 0.78 + ucus * 0.45;
    vFog = smoothstep(uFogNear, uFogFar, -mv.z);
    vAccent = step(0.993, aRand);
}
`;

// İlk (GitHub) görünüm: düz, keskin kenarlı nokta; renk sayfanın paletinden, şeklin ışığına göre.
// Bu süreçte eklenenler: fırtınada buz beyazı, ad ucunda yazı rengi, yazıya şeffaflaşarak devretme.
export const FRAGMENT = /* glsl */ `
uniform vec3 uKoyu;
uniform vec3 uAcik;
uniform vec3 uVurgu;
uniform vec3 uZemin;
uniform float uOpaklik;
uniform float uIsimRengi;
uniform float uSoluk;
varying float vLight;
varying float vFog;
varying float vAccent;
varying float vEnerji;
varying float vRnd;

const vec3 ISIM_RENGI = vec3(0.93, 0.92, 0.89);

void main() {
    vec2 c = gl_PointCoord - 0.5;
    if (length(c) > 0.5) discard;
    vec3 renk = mix(uKoyu, uAcik, clamp(vLight, 0.0, 1.0));
    renk = mix(renk, uVurgu, vAccent * 0.85);
    float ee = smoothstep(0.02, 0.35, vEnerji);
    renk = mix(renk, vec3(0.95, 0.98, 1.0), ee);
    renk = mix(renk, ISIM_RENGI, uIsimRengi);
    renk = mix(renk, uZemin, vFog * (1.0 - ee));
    // Yazıya devretme: her tane kendi rastgele anında yumuşakça söner (toplu silinme değil,
    // yazının üzerinde tek tek eriyip gider). uSoluk 0 → 1 iken başlangıçlar 0..0.65 arasına yayılır.
    float sonme = smoothstep(0.0, 1.0, clamp((uSoluk - vRnd * 0.65) / 0.35, 0.0, 1.0));
    gl_FragColor = vec4(renk, uOpaklik * (1.0 - sonme));
}
`;

export const PARLAMA_FRAGMENT = /* glsl */ `
uniform vec3 uVurgu;
uniform float uOpaklik;
varying float vEnerji;
varying float vRnd;

void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    float r = length(c);
    if (r > 1.0) discard;
    // Keskin, küçük taneler; çok hafif hale. Yoğunluk arttıkça üst üste binip parlak görünür.
    float cekirdek = 1.0 - smoothstep(0.55, 0.85, r);
    float hale = exp(-r * r * 6.0) * 0.25;
    float I = smoothstep(0.04, 0.4, vEnerji) * (0.65 + vRnd * 0.5);
    // Buz mavisi-beyaz
    vec3 renk = mix(vec3(1.0), vec3(0.72, 0.87, 0.97), 0.35 + vRnd * 0.4);
    float a = (cekirdek + hale) * I * uOpaklik;
    gl_FragColor = vec4(renk * a * 0.35, a * 0.2);
}
`;

// Simülasyonun taban geçişi: her parçacık, dokudaki kendi pikseline durması gereken yeri yazar.
export const TABAN_VERTEX = ORTAK + /* glsl */ `
varying vec3 vTaban;
void main() {
    vec3 n;
    float ucus;
    vTaban = tabanKonum(n, ucus);
    gl_Position = vec4(aRef * 2.0 - 1.0, 0.0, 1.0);
    gl_PointSize = 1.0;
}
`;

export const TABAN_FRAGMENT = /* glsl */ `
varying vec3 vTaban;
void main() { gl_FragColor = vec4(vTaban, 1.0); }
`;

export const TAM_EKRAN_VERTEX = /* glsl */ `
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const SIM_ORTAK = /* glsl */ `
precision highp float;
uniform sampler2D tTaban;
uniform sampler2D tKonum;
uniform sampler2D tHiz;
uniform vec2 uBoyut;
uniform float uDt;
uniform float uZaman;
uniform vec3 uMerkez;    // şeklin merkezi (silindirin ekseni)
uniform float uOlcek;    // şeklin boyu (dünya birimi)

// Görünmez cam silindirin yarıçapı: taneler duvarına çarpıp yukarı kayar.
// Bir tanenin kendi durma yeri silindirin dışındaysa duvar onu içeri itmez.
float silindirR(vec3 B) { return max(uOlcek * 0.95, length((B - uMerkez).xz) + 0.03); }

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// Kıvrım (curl) gürültüsü: akışkan, girdaplı hareket
vec3 alanG(vec3 p) {
    return vec3(sin(p.y * 1.7 + cos(p.z * 1.3)) + sin(p.z * 2.3 + p.x),
                sin(p.z * 1.9 + cos(p.x * 1.1)) + sin(p.x * 2.1 + p.y),
                sin(p.x * 1.5 + cos(p.y * 1.7)) + sin(p.y * 2.7 + p.z));
}
vec3 kivrim(vec3 p) {
    const float h = 0.1;
    vec3 dx = (alanG(p + vec3(h, 0.0, 0.0)) - alanG(p - vec3(h, 0.0, 0.0))) / (2.0 * h);
    vec3 dy = (alanG(p + vec3(0.0, h, 0.0)) - alanG(p - vec3(0.0, h, 0.0))) / (2.0 * h);
    vec3 dz = (alanG(p + vec3(0.0, 0.0, h)) - alanG(p - vec3(0.0, 0.0, h))) / (2.0 * h);
    return vec3(dy.z - dz.y, dz.x - dx.z, dx.y - dy.x) * 0.25;
}
`;

// Hız (xyz) ve enerji (w).
// İmleç şeklin üzerinden hızla geçince değdiği parçacıklar enerjilenir: parlar, yükselir ve şeklin
// etrafında hortum gibi döner. İmleç durunca enerji söner; parçacıklar dönerek iner ve yerine toplanır.
export const HIZ_FRAGMENT = SIM_ORTAK + /* glsl */ `
uniform vec3 uIsinO;     // imleç ışınının başlangıcı (kamera)
uniform vec3 uIsinY;     // imleç ışınının yönü
uniform vec3 uFareHiz;   // imlecin şekil düzlemindeki hızı (dünya birimi / sn)
uniform float uFareGuc;
uniform float uYaricap;
uniform float uFirtina;  // sürekli fare hareketiyle biriken fırtına gücü (0..1)

void main() {
    vec2 uv = gl_FragCoord.xy / uBoyut;
    vec3 B = texture2D(tTaban, uv).xyz;
    vec4 K = texture2D(tKonum, uv);
    vec4 H = texture2D(tHiz, uv);
    vec3 D = K.xyz;
    vec3 V = H.xyz;
    float E = H.w;
    float rnd = hash(uv * 91.7);
    float rnd2 = hash(uv * 37.3 + 4.1);
    vec3 P = B + D;

    // İmleç ışınına uzaklık (3B): ışın şeklin içinden geçer, yüzeyden ve içeriden parçacık yakalar
    vec3 op = P - uIsinO;
    vec3 enYakin = uIsinO + uIsinY * dot(op, uIsinY);
    vec3 dv = P - enYakin;
    float d = length(dv);
    // Fırtına büyüdükçe imlecin etki alanı genişler
    float R = uYaricap * (0.6 + rnd * 0.7) * (1.0 + uFirtina * 1.8);
    float f = smoothstep(R, 0.0, d) * uFareGuc;
    vec3 dis = d > 1e-4 ? dv / d : vec3(0.0, 0.0, 1.0);
    float fh = min(length(uFareHiz), 10.0);

    // Enerji: yalnızca imleç hareket ederken yükselir (durup beklemek bir şey yapmaz)
    float tetik = smoothstep(0.4, 3.0, fh);
    // Kısa hareket: hafif parlama. Sürekli hareket: fırtına birikir, enerji çok daha hızlı yükselir
    E += f * tetik * uDt * (3.0 + uFirtina * 16.0);
    // Güçlü fırtınada şeklin geri kalanı da rastgele tutuşur: neredeyse tamamı havalanır
    E += step(rnd2, uFirtina * uFirtina * 0.75) * smoothstep(0.45, 1.0, uFirtina) * uDt * 2.0;
    // Doygunluğun üstünde biriken enerji, parçacığın fırtınada daha uzun kalmasını sağlar
    E = min(E, 1.2);
    E *= exp(-uDt * (1.3 + rnd * 0.7));
    if (E < 0.01) E = 0.0;
    float e = clamp(E, 0.0, 1.0);

    // İlk darbe: dışarı ve imlecin gidiş yönünde savrulma
    V += (dis * (1.0 + rnd * 1.6) + uFareHiz * (0.2 + rnd2 * 0.35)) * f * tetik * uDt * 10.0;

    // Hortum: şeklin dikey ekseni etrafında dönme + yükselme + türbülans
    vec3 eksen = P - uMerkez;
    vec2 yatay = eksen.xz;
    float yr = length(yatay) + 0.05;
    vec2 teget = vec2(-yatay.y, yatay.x) / yr;
    float donmeHiz = (2.2 + rnd * 2.5) * e;
    V.xz += teget * donmeHiz * uDt * 3.0;
    // Silindir duvarı: dışa doğru hız sönür, tane duvar boyunca kayar (yukarı akar)
    float Rc = silindirR(B);
    if (yr > Rc - 0.02) {
        vec2 dis2 = yatay / yr;
        float vr = dot(V.xz, dis2);
        if (vr > 0.0) { V.xz -= dis2 * vr; V.y += vr * 0.6; }
    }
    // Yükselme: aşağıdakiler daha hızlı kalkar; şeklin çok üstüne çıkınca yavaşlar
    float tepe = uMerkez.y + uOlcek * (0.55 + rnd * 0.75);
    V.y += e * (2.5 + rnd * 3.0) * uDt * 3.0 * smoothstep(tepe + 0.4, tepe - 0.6, P.y);
    // Tepeyi aşan aşağı döner (fırtına ekranın dışına taşmaz)
    V.y -= max(0.0, P.y - tepe) * uDt * 6.0;
    // Zemine yayılan kısım: bazı taneler aşağı süzülüp yere serilir
    if (rnd2 < 0.18) V.y -= e * 3.5 * uDt * 3.0;
    // Türbülans yalnızca enerjili parçacıklarda (durgun şekil kıpırdamaz)
    V += kivrim(P * 0.55 + vec3(0.0, -uZaman * 0.4, uZaman * 0.15)) * uDt * e * 10.0;

    // Yay: enerji söndükçe güçlenir; parçacık dönerek iner ve yerine oturur
    float m = length(D);
    float k = mix(16.0, 0.1, e * e) * (0.8 + rnd2 * 0.4);
    V -= D * k * uDt;
    // Enerjisi sönen parçacığın hızı da hızla söner: salınmadan yerine oturur
    V *= exp(-uDt * mix(7.0, 0.7, e));

    float vl = length(V);
    if (vl > 12.0) V *= 12.0 / vl;
    gl_FragColor = vec4(V, E);
}
`;

export const KONUM_FRAGMENT = SIM_ORTAK + /* glsl */ `
uniform float uSinir;
void main() {
    vec2 uv = gl_FragCoord.xy / uBoyut;
    vec4 H = texture2D(tHiz, uv);
    vec3 B = texture2D(tTaban, uv).xyz;
    vec3 D = texture2D(tKonum, uv).xyz + H.xyz * uDt;
    float m = length(D);
    if (m > uSinir) D *= uSinir / m;
    // Enerji söndükçe sapma doğrudan sıfıra çekilir: şekil her durumda kesin olarak yerine oturur
    float sakin = 1.0 - smoothstep(0.0, 0.35, H.w);
    D *= exp(-uDt * sakin * 3.5);
    if (H.w <= 0.0 && dot(D, D) < 1e-6) D = vec3(0.0);
    // Silindir ve zemin yalnızca fırtınadaki (enerjili) tanelere uygulanır. Durgun taneler ve
    // girişteki adın taneleri (şekilden uzakta, ekranın altında olabilir) bu sınırlara takılmaz.
    if (H.w > 0.01) {
        // Silindirin dışına çıkan tane duvara geri konur (keskin dikey kenar)
        vec3 P = B + D;
        vec2 yatay = (P - uMerkez).xz;
        float yr = length(yatay);
        float Rc = silindirR(B);
        if (yr > Rc) D.xz -= yatay / yr * (yr - Rc);
        // Zemin: aşağı süzülenler yere serilir (tanenin kendi yeri zeminin altındaysa ona dokunulmaz)
        float zemin = min(uMerkez.y - uOlcek * 1.05, B.y);
        if (B.y + D.y < zemin) D.y = zemin - B.y;
    }
    gl_FragColor = vec4(D, H.w);
}
`;
