import * as THREE from 'three';
import { TABAN_VERTEX, TABAN_FRAGMENT, TAM_EKRAN_VERTEX, HIZ_FRAGMENT, KONUM_FRAGMENT } from './shaders';

// GPU parçacık simülasyonu: her parçacığın tabandan sapması (konum) ve hızı iki dokuda tutulur.
// Her karede: 1) taban geçişi parçacıkların durması gereken yerini yazar, 2) hız güncellenir
// (imleç itmesi, akış, yay), 3) sapma hızla ilerletilir. Çizim, tabana bu sapmayı ekler.
export function simKur(renderer, { geo, u, adet, mobil }) {
    const ext = renderer.extensions;
    let type;
    if (ext.has('EXT_color_buffer_float')) type = THREE.FloatType;
    else if (ext.has('EXT_color_buffer_half_float')) type = THREE.HalfFloatType;
    else return null;

    const TW = 256;
    const TH = Math.ceil(adet / TW);
    const ref = new Float32Array(adet * 2);
    for (let i = 0; i < adet; i += 1) {
        ref[i * 2] = ((i % TW) + 0.5) / TW;
        ref[i * 2 + 1] = (Math.floor(i / TW) + 0.5) / TH;
    }
    geo.setAttribute('aRef', new THREE.BufferAttribute(ref, 2));

    const ayar = {
        type, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
        depthBuffer: false, stencilBuffer: false,
    };
    const yeni = () => new THREE.WebGLRenderTarget(TW, TH, ayar);
    const taban = yeni();
    const konum = [yeni(), yeni()];
    const hiz = [yeni(), yeni()];
    let s = 0;

    const kamera = new THREE.Camera();
    const tabanSahne = new THREE.Scene();
    const tabanMalz = new THREE.ShaderMaterial({
        vertexShader: TABAN_VERTEX, fragmentShader: TABAN_FRAGMENT, uniforms: u, depthTest: false, depthWrite: false,
    });
    const tabanNokta = new THREE.Points(geo, tabanMalz);
    tabanNokta.frustumCulled = false;
    tabanSahne.add(tabanNokta);

    const su = {
        tTaban: { value: taban.texture },
        tKonum: { value: null },
        tHiz: { value: null },
        uBoyut: { value: new THREE.Vector2(TW, TH) },
        uDt: { value: 0.016 },
        uZaman: { value: 0 },
        uIsinO: { value: new THREE.Vector3() },
        uIsinY: { value: new THREE.Vector3(0, 0, -1) },
        uFareHiz: { value: new THREE.Vector3() },
        uFareGuc: { value: 0 },
        uYaricap: { value: mobil ? 1.0 : 0.85 },
        uFirtina: { value: 0 },
        uMerkez: { value: new THREE.Vector3() },
        uOlcek: { value: 2 },
        uSinir: { value: 6 },
    };
    const ortak = { vertexShader: TAM_EKRAN_VERTEX, uniforms: su, depthTest: false, depthWrite: false };
    const hizMalz = new THREE.ShaderMaterial({ ...ortak, fragmentShader: HIZ_FRAGMENT });
    const konumMalz = new THREE.ShaderMaterial({ ...ortak, fragmentShader: KONUM_FRAGMENT });
    const dortgen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), hizMalz);
    dortgen.frustumCulled = false;
    const simSahne = new THREE.Scene();
    simSahne.add(dortgen);

    const temizle = () => {
        const eski = renderer.getRenderTarget();
        const eskiRenk = new THREE.Color();
        renderer.getClearColor(eskiRenk);
        const eskiAlfa = renderer.getClearAlpha();
        renderer.setClearColor(0x000000, 0);
        [...konum, ...hiz].forEach((h) => { renderer.setRenderTarget(h); renderer.clear(); });
        renderer.setClearColor(eskiRenk, eskiAlfa);
        renderer.setRenderTarget(eski);
    };
    temizle();

    return {
        adim({ dt, zaman, isin, fareHiz, guc, merkez, olcek, firtina }) {
            su.uFirtina.value = firtina;
            su.uMerkez.value.copy(merkez);
            su.uOlcek.value = olcek;
            su.uSinir.value = olcek * 3;
            const eski = renderer.getRenderTarget();
            renderer.setRenderTarget(taban);
            renderer.render(tabanSahne, kamera);

            su.uDt.value = Math.min(0.033, Math.max(0.001, dt));
            su.uZaman.value = zaman;
            su.uIsinO.value.copy(isin.origin);
            su.uIsinY.value.copy(isin.direction);
            su.uFareHiz.value.copy(fareHiz);
            su.uFareGuc.value = guc;

            su.tKonum.value = konum[s].texture;
            su.tHiz.value = hiz[s].texture;
            dortgen.material = hizMalz;
            renderer.setRenderTarget(hiz[1 - s]);
            renderer.render(simSahne, kamera);

            su.tHiz.value = hiz[1 - s].texture;
            dortgen.material = konumMalz;
            renderer.setRenderTarget(konum[1 - s]);
            renderer.render(simSahne, kamera);

            s = 1 - s;
            renderer.setRenderTarget(eski);
            return konum[s].texture;
        },
        yokEt() {
            [taban, ...konum, ...hiz].forEach((h) => h.dispose());
            tabanMalz.dispose();
            hizMalz.dispose();
            konumMalz.dispose();
            dortgen.geometry.dispose();
        },
    };
}
