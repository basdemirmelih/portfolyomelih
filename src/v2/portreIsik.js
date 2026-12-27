// Girişteki portrenin ışığı. Çizimin yanında bir ışık haritası iner (portre-isik.webp, 3x2 gri karo):
// yüzeyin yönü (x, y), soldan bakınca önünü kesen yükseklik, çizimdeki ışığın kendisi, siluetin sağ kenarı,
// yumuşatılmış siluet. Işık bu haritayla her karede yeniden hesaplanır: önden gelen ışık yüzü soldan süpürür,
// arkadan gelen ince ışık saçın ve omzun kenarını çizer, baş arkasındaki harflere gölge düşürür.

const TEPE = 'attribute vec2 a; varying vec2 v; void main() { v = a * vec2(.5, -.5) + .5; gl_Position = vec4(a, 0., 1.); }';

const PARCA = `
precision highp float;
varying vec2 v;
uniform sampler2D uCizim; uniform sampler2D uHarita;
uniform vec3 uYon;     // ışığın geldiği yön
uniform float uGuc;    // ön ışığın gücü
uniform float uKenar;  // arkadan gelen ışığın gücü
uniform vec3 uDusen;   // başın harflere düşen gölgesi: kayma x, kayma y, koyuluk
float karo(vec2 p, vec2 k) { return texture2D(uHarita, (clamp(p, .002, .998) + k) / vec2(3., 2.)).g; }
float kum(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
const vec3 PAY = vec3(.3, .59, .11);
void main() {
    vec4 c = texture2D(uCizim, v);
    float dusen = 0.;
    if (uDusen.z > .001 && c.a < .996) dusen = uDusen.z * smoothstep(.18, .82, karo(v - uDusen.xy, vec2(2., 1.)));
    if (c.a < .004) { gl_FragColor = vec4(0., 0., 0., dusen); return; }

    vec3 r = pow(c.rgb, vec3(2.2));
    vec3 n = vec3(karo(v, vec2(0.)), karo(v, vec2(1., 0.)), 0.) * 2. - 1.;
    n.z = sqrt(max(.02, 1. - dot(n.xy, n.xy)));
    float acik = asin(uYon.z) / 1.5708 - karo(v, vec2(2., 0.));
    float k = smoothstep(-.02, .68, dot(n, uYon)) * smoothstep(-.09, .09, acik);

    // çizimin kendi ışığı ayıklanır, geriye tenin ve kumaşın rengi kalır
    r /= .42 + .58 * karo(v, vec2(0., 1.));
    float p = max(dot(r, PAY), 1e-4);
    vec3 renk = r / p;
    float ten = smoothstep(.10, .30, p) * smoothstep(.94, 1.04, renk.r);
    p = min(p, .42 + (p - .42) * .35);
    float isik = .016 + 1.14 * k * uGuc;
    float g = pow(min(isik, 1.), .75);
    renk = mix(mix(renk, vec3(1.55, .86, .42), ten * .7), mix(renk, vec3(1.34, .92, .62), ten * .26), g); // gölgeye giren ten ısınır
    r = p * renk * isik;

    float doku = dot(c.rgb, PAY);
    r += vec3(1., .94, .87) * uKenar * karo(v, vec2(1., 1.)) * (.004 + 2.1 * pow(doku, 1.35));

    r /= 1. + max(r - .7, 0.);
    r = max(r, vec3(.0029, .0033, .0046) * .9); // en koyu yer sayfanın zemini
    r = pow(r, vec3(1. / 2.2)) + (kum(gl_FragCoord.xy) - .5) / 255.;
    gl_FragColor = vec4(r * c.a, c.a + dusen * (1. - c.a));
}`;

const yukle = (img) => (img.complete && img.naturalWidth
    ? Promise.resolve(img)
    : new Promise((ol, olmaz) => { img.addEventListener('load', () => ol(img), { once: true }); img.addEventListener('error', olmaz, { once: true }); }));

// tuval: çizimin üstündeki canvas, img: aynı çizimin <img> hali (doku ondan alınır, ikinci kez inmez)
export async function portreIsikKur(tuval, img) {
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
    const [uYon, uGuc, uKenar, uDusen] = [u('uYon'), u('uGuc'), u('uKenar'), u('uDusen')];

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
    const boyutla = () => {
        const w = tuval.clientWidth; const h = tuval.clientHeight;
        if (!w || !h) return;
        // Çizimin kendi piksellerinden fazlası netlik katmaz
        const o = Math.min(window.devicePixelRatio || 1, 3, cizim.naturalWidth / w);
        const [en, boy] = [Math.round(w * o), Math.round(h * o)];
        if (tuval.width === en && tuval.height === boy) return; // adres çubuğu oynadı, boy aynı
        tuval.width = en; tuval.height = boy;
        gl.viewport(0, 0, tuval.width, tuval.height);
        son = '';
    };
    boyutla();
    window.addEventListener('resize', boyutla);

    return {
        // yon: derece, 0 tam karşıdan, -90 tam soldan. yukseklik: derece. dusen: harflere gölge düşsün mü (0-1).
        // Aynı ışık ikinci kez çizilmez.
        ciz(yon, yukseklik, guc, kenar, dusen) {
            const k = [yon.toFixed(2), yukseklik.toFixed(2), guc.toFixed(3), kenar.toFixed(3), dusen].join();
            if (k === son || gl.isContextLost()) return;
            son = k;
            const [a, b] = [yon * Math.PI / 180, yukseklik * Math.PI / 180];
            gl.uniform3f(uYon, Math.sin(a) * Math.cos(b), -Math.sin(b), Math.cos(a) * Math.cos(b));
            gl.uniform1f(uGuc, guc);
            gl.uniform1f(uKenar, kenar);
            // ışık yana gittikçe gölge uzar; ışık yokken gölge de yok
            gl.uniform3f(uDusen, 0.018 - Math.sin(a) * 0.075, 0.004 + Math.sin(b) * 0.05, dusen * Math.min(guc, 1) * 0.58);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        yokEt() { window.removeEventListener('resize', boyutla); },
    };
}
