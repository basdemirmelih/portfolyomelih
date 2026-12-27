// Girişteki fener. Sayfa karanlıktır; ışık hüzmesi nereye gelirse çizimin aydınlık hali orada görünür.
// Çizim (portre-*.webp) aydınlık haldir. portre-isik.webp yan yana üç karodur: karanlık çizimin ve sağdan
// aydınlatılmış çizimin buna oranı (2'ye bölünmüş), yumuşatılmış siluet. Yani yüzdeki bütün ışık ve gölge
// boyanmıştır; burada yalnızca hüzmenin yeri, duvardaki aydınlık ve başın duvara düşen gölgesi hesaplanır.

const TEPE = 'attribute vec2 a; varying vec2 v; void main() { v = a * vec2(.5, -.5) + .5; gl_Position = vec4(a, 0., 1.); }';

const PARCA = `
precision highp float;
varying vec2 v;
uniform sampler2D uCizim; uniform sampler2D uHarita;
uniform vec2 uBoyut;  // tuval (css pikseli)
uniform vec4 uKutu;   // çizimin yeri: x, y, en, boy
uniform vec4 uFener;  // x, y, yarıçap, güç
uniform float uOrtu;  // gölgenin arkadaki harflerdeki koyuluğu
uniform vec3 uAlt;    // çizimin altta sönmesi: başlangıç, bitiş, kalan
const float E = 6. / 255.;
vec3 karo(vec2 p, float k) { return texture2D(uHarita, vec2((clamp(p.x, .003, .997) + k) / 3., clamp(p.y, .002, .998))).rgb; }
float kum(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
    vec2 q = v * uBoyut;
    vec2 p = (q - uKutu.xy) / uKutu.zw;
    float d = distance(q, uFener.xy) / uFener.z;
    // hüzme: sınırı belli bir daire, ortası daha parlak, çevresine çok az ışık sızar
    float f = (smoothstep(1., .74, d) * (.7 + .3 * exp(-d * d * 3.)) + .13 * exp(-d * d * .8)) * uFener.w;

    // duvar: siluetin fenerden bakınca arkada kalan yeri gölgededir. Fener elde tutulur: hüzmenin
    // ortasından biraz aşağıda ve solda; gölge bu yüzden başın çevresini sarmaz, yukarı ve yana düşer.
    vec2 el = uFener.xy + uKutu.zw * vec2(-.24, .34);
    vec2 g = (el + (q - el) * .9 - uKutu.xy) / uKutu.zw;
    float golge = smoothstep(.12, .88, karo(g, 2.).g) * step(g.y, 1.);
    vec3 duvar = vec3(.118, .120, .127) * (.8 + .5 * exp(-d * d * 4.)) * f * (1. - golge);
    float ortu = golge * uOrtu * min(f, 1.); // arkadaki harfleri karartır

    vec4 c = vec4(0.);
    if (p.x > 0. && p.x < 1. && p.y > 0. && p.y < 1.) c = texture2D(uCizim, p);
    c.a *= mix(1., uAlt.z, smoothstep(uAlt.x, uAlt.y, p.y));
    vec3 r = vec3(0.);
    if (c.a > .003) {
        vec3 kara = karo(p, 0.) * 2.; vec3 sag = karo(p, 1.) * 2.;
        float yan = (uFener.x - uKutu.x - uKutu.z * .52) / (uKutu.z * .205); // -1 sol kulak, 1 sağ kulak
        float sol = smoothstep(-.3, -1.3, yan); float sagda = smoothstep(-.1, 1.1, yan);
        vec3 aydin = mix(vec3(1.), max(kara, vec3(1.)), sol); aydin = mix(aydin, sag, sagda);
        // fenerin dışı: karanlık çizim; kenar çizgisi yalnız fenerin geldiği yanda parlar
        vec3 dis = min(kara, vec3(.62)) * .74 + (max(kara - .8, 0.) * sol * .55 + max(sag - 1.05, 0.) * sagda * .4) * uFener.w;
        r = max((c.rgb + E) * mix(dis, aydin * (1. + .1 * exp(-d * d * 4.)), min(f, 1.)) - E, vec3(0.));
        r = max(r, vec3(.062, .066, .075) * (1. - f)); // en koyu yer sayfanın zemini
    }
    vec3 o = r * c.a + duvar * (1. - c.a);
    gl_FragColor = vec4(max(o + (kum(gl_FragCoord.xy) - .5) / 255., 0.), c.a + ortu * (1. - c.a));
}`;

const yukle = (img) => (img.complete && img.naturalWidth
    ? Promise.resolve(img)
    : new Promise((ol, olmaz) => { img.addEventListener('load', () => ol(img), { once: true }); img.addEventListener('error', olmaz, { once: true }); }));

// tuval: girişin tamamını kaplayan canvas, img: çizimin <img> hali (doku ondan alınır, ikinci kez inmez),
// olc: çizimin tuvaldeki yerini ve alttaki sönmeyi veren işlev → { kutu: [x, y, en, boy], alt: [a, b, c], ortu }
export async function fenerKur(tuval, img, olc) {
    const harita = new Image();
    harita.src = `${process.env.PUBLIC_URL || ''}/images/portre-isik.webp`;
    await Promise.all([yukle(img), yukle(harita)]);
    // srcset'li <img> boyunu ekran yoğunluğuna bölünmüş söyler; gerçek pikseller için aynı dosya (önbellekten) düz açılır
    const cizim = new Image();
    cizim.src = img.currentSrc || img.src;
    await yukle(cizim);
    const gl = tuval.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) throw new Error('webgl yok');

    const golgelendirici = (tur, kod) => {
        const g = gl.createShader(tur);
        gl.shaderSource(g, kod); gl.compileShader(g);
        if (!gl.getShaderParameter(g, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(g));
        return g;
    };
    const p = gl.createProgram();
    gl.attachShader(p, golgelendirici(gl.VERTEX_SHADER, TEPE));
    gl.attachShader(p, golgelendirici(gl.FRAGMENT_SHADER, PARCA));
    gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const yer = gl.getAttribLocation(p, 'a');
    gl.enableVertexAttribArray(yer); gl.vertexAttribPointer(yer, 2, gl.FLOAT, false, 0, 0);
    const u = (ad) => gl.getUniformLocation(p, ad);
    const [uBoyut, uKutu, uFener, uAlt, uOrtu] = ['uBoyut', 'uKutu', 'uFener', 'uAlt', 'uOrtu'].map(u);

    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    [[cizim, 'uCizim'], [harita, 'uHarita']].forEach(([g, ad], i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, g);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.uniform1i(u(ad), i);
    });

    let son = '';
    let kutu = [0, 0, 1, 1];
    const boyutla = () => {
        const w = tuval.clientWidth; const h = tuval.clientHeight;
        if (!w || !h) return;
        const o = olc();
        kutu = o.kutu;
        const yogunluk = Math.min(window.devicePixelRatio || 1, 3, Math.max(1, cizim.naturalWidth / kutu[2])); // çizimin piksellerinden fazlası netlik katmaz
        const [en, boy] = [Math.round(w * yogunluk), Math.round(h * yogunluk)];
        if (tuval.width !== en || tuval.height !== boy) {
            tuval.width = en; tuval.height = boy;
            gl.viewport(0, 0, en, boy);
        }
        gl.uniform2f(uBoyut, w, h);
        gl.uniform3f(uAlt, ...o.alt);
        gl.uniform1f(uOrtu, o.ortu);
        son = '';
    };
    boyutla();
    window.addEventListener('resize', boyutla);

    return {
        kutu: () => kutu,
        // x, y, yaricap: css pikseli; guc: 0-1; kx, ky: çizimin kayması. Aynı kare ikinci kez çizilmez.
        ciz(x, y, yaricap, guc, kx = 0, ky = 0) {
            const k = [x, y, yaricap, guc * 200, kx * 4, ky * 4].map((s) => Math.round(s * 4)).join();
            if (k === son || gl.isContextLost()) return;
            son = k;
            gl.uniform4f(uKutu, kutu[0] + kx, kutu[1] + ky, kutu[2], kutu[3]);
            gl.uniform4f(uFener, x, y, yaricap, guc);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        yokEt() { window.removeEventListener('resize', boyutla); },
    };
}
