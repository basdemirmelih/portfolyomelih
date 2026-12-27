// Girişteki portrenin ışığı. Çizimin yanında küçük bir gölge görseli iner (portre-golge.webp): aynı pozun
// aydınlık ve gölgeli iki çiziminin farkı, yani elle boyanmış gölgenin kendisi. Işık hep soldan gelir;
// gölge bu biçimde derinleşir ya da açılır. golge 0 iken görüntü çizimin kendisidir.

const TEPE = 'attribute vec2 a; varying vec2 v; void main() { v = a * vec2(.5, -.5) + .5; gl_Position = vec4(a, 0., 1.); }';

const PARCA = `
precision highp float;
varying vec2 v;
uniform sampler2D uCizim; uniform sampler2D uGolgeli;
uniform float uGolge; // gölgenin derinliği
uniform float uGuc;   // ışığın gücü
float kum(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
    vec4 c = texture2D(uCizim, v);
    if (c.a < .004) { gl_FragColor = vec4(0.); return; }
    vec3 r = pow(c.rgb, vec3(2.2));
    float p = dot(r, vec3(.3, .59, .11));
    r *= 1. - .16 * smoothstep(.35, .85, p); // cila parlaklığı alınır
    float f = pow(max(texture2D(uGolgeli, v).g, .02), uGolge);
    r = max(vec3(0.), mix(vec3(p), r, 1. + .25 * (1. - min(f, 1.)))) * f * uGuc; // gölgedeki ten grileşmesin
    r += vec3(.0029, .0033, .0046) * (1. - min(f * uGuc, 1.)); // en koyu yer sayfanın zemini
    r = pow(r, vec3(1. / 2.2)) + (kum(gl_FragCoord.xy) - .5) / 255.;
    gl_FragColor = vec4(r * c.a, c.a);
}`;

const yukle = (img) => (img.complete && img.naturalWidth
    ? Promise.resolve(img)
    : new Promise((ol, olmaz) => { img.addEventListener('load', () => ol(img), { once: true }); img.addEventListener('error', olmaz, { once: true }); }));

// tuval: çizimin üstündeki canvas, img: aynı çizimin <img> hali (doku ondan alınır, ikinci kez inmez)
export async function portreIsikKur(tuval, img) {
    const golgeli = new Image();
    golgeli.src = `${process.env.PUBLIC_URL || ''}/images/portre-golge.webp`;
    await Promise.all([yukle(img), yukle(golgeli)]);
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
    const [uGolge, uGuc] = [u('uGolge'), u('uGuc')];

    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    [[cizim, 'uCizim'], [golgeli, 'uGolgeli']].forEach(([g, ad], i) => {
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
        const o = Math.min(window.devicePixelRatio || 1, 2, cizim.naturalWidth / w);
        const [en, boy] = [Math.round(w * o), Math.round(h * o)];
        if (tuval.width === en && tuval.height === boy) return; // adres çubuğu oynadı, boy aynı
        tuval.width = en; tuval.height = boy;
        gl.viewport(0, 0, tuval.width, tuval.height);
        son = '';
    };
    boyutla();
    window.addEventListener('resize', boyutla);

    return {
        // aynı ışık ikinci kez çizilmez
        ciz(golge, guc) {
            const k = `${golge.toFixed(3)},${guc.toFixed(3)}`;
            if (k === son || gl.isContextLost()) return;
            son = k;
            gl.uniform1f(uGolge, golge);
            gl.uniform1f(uGuc, guc);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        yokEt() { window.removeEventListener('resize', boyutla); },
    };
}
