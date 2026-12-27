import * as THREE from 'three';
import { VERTEX, FRAGMENT, PARLAMA_FRAGMENT } from './shaders';
import { isimOrnekle } from './isimOrnekle';
import { simKur } from './alan';
import { SEKILLER, ornekle } from '../../three/sekiller';

const egri = (t) => t * t * (3 - 2 * t);
const sinirla = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const SON = SEKILLER.length - 1;

// Sabit sahnedeki ilerleme (0..1) hangi şeklin hedef olduğunu verir (her şeklin kendi durağı var:
// 0, 1/3, 2/3, 1). ParticleStage.js başlıkları aynı hesapla seçer.
const aktifSekil = (q) => Math.max(0, Math.min(SON, Math.round(q * SON)));
// Bir geçişin süresi (sn): dağılma, girdap ve toplanma
const GECIS_SURE = 1.15;
// Ad ↔ kalkan geçişinin süresi (sn): ad dağılır, girdapla kalkana akar
const GIRIS_SURE = 1.5;
// Taneler ada varınca yazının belirme ve tanelerin içinde eriyip gitme süresi (sn)
const YAZI_SURE = 0.9;
// Fare/dokunuş bittikten sonra simülasyonun çalışmaya devam ettiği süre (sn): fırtına bu sürede söner
const SIM_BEKLEME = 5;

function renkOku(hedef, deger) {
    // Renk değişmediyse her karede yeniden ayrıştırılmaz
    if (hedef.userData === deger) return;
    hedef.userData = deger;
    // GSAP renkleri "rgba(r, g, b, a)" ya da "#rrggbb" olarak verir.
    if (deger[0] === '#') { hedef.set(deger); return; }
    const s = deger.match(/[\d.]+/g);
    if (s) hedef.setRGB(s[0] / 255, s[1] / 255, s[2] / 255, THREE.SRGBColorSpace);
}


// Parçacık motoru: sabit tam ekran tuval. Hangi şekilden hangisine, ne kadar geçildiğini
// her karede kaydırma konumundan hesaplar; böylece geri kaydırınca da doğru çalışır.
export function motorKur(kap, { renk, kaydirma, mobil }) {
    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
        return null;
    }
    // Telefonda daha az parçacık ve düşük piksel yoğunluğu: şekil aynı, işlemci yükü daha az.
    // Zayıf telefonlarda (az çekirdek ya da az bellek) daha da az parçacık; parçacıklar biraz iri çizilir,
    // şekil aynı görünür. Güçlü telefonlar etkilenmez.
    const zayif = mobil && ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3);
    const ADET = mobil ? (zayif ? 8000 : 12000) : 30000;
    // Nokta bulutunda 1.5 üstü çözünürlük gözle fark edilmez ama GPU yükünü ikiye katlar.
    let dpr = Math.min(window.devicePixelRatio || 1, mobil ? 1 : 1.5);
    renderer.setPixelRatio(dpr);
    kap.appendChild(renderer.domElement);

    const sahne = new THREE.Scene();
    const kamera = new THREE.PerspectiveCamera(35, 1, 0.1, 80);
    const gorunur = { w: 1, h: 1 };

    // Şekil noktaları: ilk şekil (kalkan) hemen hazırlanır; diğerleri ayrı bir iş parçacığında
    // (sekil.worker.js). Bir şekil henüz hazır değilse bekleyip kaydırmayı dondurmak yerine bir önceki
    // şekil ekranda kalır; hazır olunca geçiş sürer. Hiçbir şekil kaydırma sırasında hazırlanmaz.
    const onbellek = {};
    const sekil = (anahtar) => onbellek[anahtar] || null;
    onbellek[0] = ornekle(SEKILLER[0], ADET);
    // requestIdleCallback olmayan tarayıcılarda (iOS Safari) hazırlık, kaydırma durunca yapılır;
    // aksi halde şekil hazırlanırken kaydırma takılırdı.
    let sonKaydirma = 0;
    const kaydirildi = () => { sonKaydirma = performance.now(); uyandir(); };
    window.addEventListener('scroll', kaydirildi, { passive: true });
    const bosta = window.requestIdleCallback
        ? (f) => window.requestIdleCallback(f, { timeout: 1500 })
        : (f) => {
            const dene = () => (performance.now() - sonKaydirma < 250 ? setTimeout(dene, 200) : f());
            setTimeout(dene, 250);
        };
    let iptal = false;
    // Yedek yol (iş parçacığı açılamazsa): kalan şekiller sırayla, tarayıcı boştayken hazırlanır.
    const sonrakiniHazirla = (i) => {
        if (i > SON) return;
        bosta(() => {
            if (iptal) return;
            if (!onbellek[i]) onbellek[i] = ornekle(SEKILLER[i], ADET);
            sonrakiniHazirla(i + 1);
        });
    };
    let isci = null;
    try {
        isci = new Worker(new URL('./sekil.worker.js', import.meta.url));
        isci.onmessage = ({ data }) => { onbellek[data.i] = { konum: data.konum, normal: data.normal }; };
        isci.onerror = () => { isci?.terminate(); isci = null; sonrakiniHazirla(1); };
        isci.postMessage({ adet: ADET, isler: SEKILLER.map((_, i) => i).slice(1) });
    } catch (e) {
        isci = null;
        sonrakiniHazirla(1);
    }

    const geo = new THREE.BufferGeometry();
    const ilk = sekil(0);
    const yap = (dizi) => new THREE.BufferAttribute(new Float32Array(dizi), 3);
    const from = yap(ilk.konum);
    const to = yap(ilk.konum);
    const nFrom = yap(ilk.normal);
    const nTo = yap(ilk.normal);
    const rand = new Float32Array(ADET);
    for (let i = 0; i < ADET; i += 1) rand[i] = Math.random();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ADET * 3), 3));
    geo.setAttribute('aFrom', from);
    geo.setAttribute('aTo', to);
    geo.setAttribute('aNFrom', nFrom);
    geo.setAttribute('aNTo', nTo);
    geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50);

    const u = {
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uSize: { value: 30 },
        uMaxSize: { value: 9 * dpr },
        uFromOff: { value: new THREE.Vector3() },
        uToOff: { value: new THREE.Vector3() },
        uFromRot: { value: 1 },
        uToRot: { value: 1 },
        uDonus: { value: 0 },
        tKonum: { value: null },
        uSimVar: { value: 0 },
        uFogNear: { value: 9 },
        uFogFar: { value: 20 },
        uKoyu: { value: new THREE.Color() },
        uAcik: { value: new THREE.Color() },
        uVurgu: { value: new THREE.Color() },
        uZemin: { value: new THREE.Color() },
        uOpaklik: { value: 1 },
    };
    u.uIsimRengi = { value: 0 };
    // Geçişte tanelerin kalkış gecikmesi farkı (semboller arası: 0.35; ad geçişi daha toplu)
    u.uSacilma = { value: 0.35 };
    u.uSoluk = { value: 0 };
    // Parçacıklar (nokta). Ad geçişinde yazıya şeffaflaşarak devrettikleri için karışımla çizilir;
    // derinlik yazılır ki şeklin arka yüzündeki taneler ön yüzden görünüp şekli bulandırmasın.
    const malzeme = new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: u,
        transparent: true,
        depthWrite: true,
    });
    const kar = new THREE.Points(geo, malzeme);
    kar.frustumCulled = false;
    kar.renderOrder = 1;
    sahne.add(kar);
    // Işık katmanı: enerjilenen parçacıklar toplamalı karışımla çizilir; üst üste bindikçe beyaza doyar
    const parlamaMalz = new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: PARLAMA_FRAGMENT,
        uniforms: u,
        defines: { PARLAMA: 1 },
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneFactor,
    });
    const parlama = new THREE.Points(geo, parlamaMalz);
    parlama.renderOrder = 2;
    parlama.frustumCulled = false;
    parlama.visible = false;
    sahne.add(parlama);
    // GPU simülasyonu (imlecin kopardığı parçacıklar). Desteklenmezse parçacıklar sadece durgun kalır.
    let sim = null;
    // Dokunmatikte kurulmaz: parmakla kaydırırken taneler dağılmaz, ekran kartı da boşa çalışmaz.
    const dokunmatik = window.matchMedia('(pointer: coarse)').matches;
    if (!dokunmatik) {
        try { sim = simKur(renderer, { geo, u, adet: ADET, mobil }); } catch (e) { sim = null; }
    }
    if (sim) { u.uSimVar.value = 1; parlama.visible = true; }
    else geo.setAttribute('aRef', new THREE.BufferAttribute(new Float32Array(ADET * 2), 2));
    const isin = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const duzlem = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const fareNokta = new THREE.Vector3();
    const fareOnceki = new THREE.Vector3();
    const fareHiz = new THREE.Vector3();
    const anlikHiz = new THREE.Vector3();

    let W = 1;
    let H = 1;
    let sekilKaydir = new THREE.Vector3();
    let kaymaPx = 0; // telefonda görüntü kamerayla yukarı kaydırılır (şekil eğilmeden)
    let dar = false;
    let isimGecersiz = true;

    const boyutla = () => {
        W = kap.clientWidth;
        H = kap.clientHeight;
        renderer.setSize(W, H, false);
        kamera.aspect = W / H;
        const yarimTan = Math.tan(THREE.MathUtils.degToRad(kamera.fov / 2));
        // Dar ve dikey ekran: şekil üstte. Yatay telefon masaüstü gibi davranır (yazı solda, şekil sağda).
        dar = W < 900 && H > W * 0.75;
        // Telefonda şekiller biraz daha uzakta: ekranın kenarlarına taşmaz.
        const z = Math.max(10, (dar ? 2.7 : 2.6) / (yarimTan * kamera.aspect));
        kamera.position.set(0, 0, z);
        kamera.lookAt(0, 0, 0);
        // Telefonda şekil üst yarıda durur. Şekli yukarı taşımak onu alttan görünür ve eğik yapıyordu;
        // bunun yerine kameranın görüntüsü kaydırılır, şekil tam karşıdan görünür.
        // Şekil, menü ile alttaki yazı bloğunun arasındaki boşluğun ortasına gelir (yazı bloğu ~350px).
        kaymaPx = dar ? Math.min(H * 0.3, 150) : 0;
        if (kaymaPx) kamera.setViewOffset(W, H, 0, kaymaPx, W, H); else kamera.clearViewOffset();
        kamera.updateProjectionMatrix();
        gorunur.h = 2 * z * yarimTan;
        gorunur.w = gorunur.h * kamera.aspect;
        // Masaüstünde şekil sağa yaslanır (solda yazılar var), telefonda üst yarıya çıkar.
        sekilKaydir = dar ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(gorunur.w * (kamera.aspect > 1.9 ? 0.24 : kamera.aspect < 1.6 ? 0.185 : 0.16), -0.1, 0); // çok geniş ekranda (yatay telefon) ve dar masaüstünde daha sağa (yazıya yer)
        u.uFogNear.value = z - 1.6;
        u.uFogFar.value = z + 9;
        const pikselBirim = (H * dpr) / (2 * yarimTan);
        u.uSize.value = (dar ? (zayif ? 0.046 : 0.041) : 0.031) * pikselBirim; // telefonda daha az ama biraz daha iri parçacık
        isimGecersiz = true;
    };
    boyutla();
    // Ad, kaydırma başlamadan (boştayken) örneklenir: ilk kaydırmada tuvali okumak telefonda takılıyordu.
    const isimHazirla = () => bosta(() => {
        if (iptal || !isimGecersiz) return;
        const o = isimOrnekle(ADET, gorunur);
        if (o) {
            onbellek.isim = o; isimGecersiz = false; ciftAnahtar = '';
            // Isınma: ilk şekil çifti şimdi GPU'ya yüklenir ve bir kez (görünmez) çizilir;
            // böylece ilk kaydırmada bu yükleme yüzünden bir kare takılmaz.
            if (window.scrollY < 5 && ciftYukle('isim', 0)) renderer.render(sahne, kamera);
        }
    });
    // Motor açılış animasyonundan sonra kurulur (acilis.js): harfler yerindedir
    const isimZamanlayici = mobil ? 0 : setTimeout(isimHazirla, 300);
    // Adres çubuğu yüzünden yalnızca yükseklik biraz değiştiyse (telefon) yeniden kurulmaz; şekiller zıplamaz.
    const yenidenBoyutla = () => {
        const yeniW = kap.clientWidth;
        const yeniH = kap.clientHeight;
        if (mobil && yeniW === W && Math.abs(yeniH - H) < 180) return;
        boyutla();
        isimHazirla();
    };
    window.addEventListener('resize', yenidenBoyutla);

    // Fare dünya koordinatına çevrilir; sayfadan çıkınca etki söner.
    const fare = { x: 999, y: 999, icinde: 0 };
    const fareHareket = (e) => {
        if (e.pointerType === 'touch') return;
        fare.x = e.clientX / W;
        fare.y = 1 - e.clientY / H;
        fare.icinde = 1;
    };
    const fareCik = () => { fare.icinde = 0; };
    // İmlecin simülasyona etkisi yumuşakça açılıp kapanır
    const imlec = { ilk: true, guc: 0 };
    let firtina = 0;
    let sonEtkilesim = -Infinity; // en son fare/dokunuş anı (sn)
    window.addEventListener('pointermove', fareHareket, { passive: true });
    document.documentElement.addEventListener('pointerleave', fareCik);
    window.addEventListener('blur', fareCik);

    // Hangi çift yüklü? Değişince diziler kopyalanır.
    let ciftAnahtar = '';
    const ciftYukle = (a, b) => {
        const anahtar = `${a}>${b}`;
        if (anahtar === ciftAnahtar) return true;
        const sa = a === 'isim' ? onbellek.isim : sekil(a);
        const sb = sekil(b);
        if (!sa || !sb) return false;
        from.array.set(sa.konum); nFrom.array.set(sa.normal);
        to.array.set(sb.konum); nTo.array.set(sb.normal);
        [from, to, nFrom, nTo].forEach((x) => { x.needsUpdate = true; });
        ciftAnahtar = anahtar;
        return true;
    };

    const saat = new THREE.Clock();
    // Simge dönüşümü kaydırmayı yumuşak bir takiple izler: kaydırma (özellikle telefonda) kesik adımlarla
    // gelse de dönüşüm akıcı ilerler. Şekil çifti değişince takip baştan başlar.
    // Ekrandaki şekil geçişi: a'dan b'ye, p (0..1) zamanla ilerler
    const gecis = { a: 0, b: 0, p: 1, hedef: 0 };
    let girisP = 0; // ad (0) → kalkan (1) geçişinin ilerlemesi
    let yaziGorunur = 1; // giriş adı yazısının görünürlüğü (kristallerle yer değiştirirken)
    let adaIniyor = false; // ad ↔ kalkan geçişinin yönü
    let oncekiT = 0;
    let raf = 0;
    let gorunurlukSon = -1;
    let bekleyen = 0; let donuk = false; let cizilenFazla = 0; // son görüntünün donuk kaydırılması (telefon)

    // Yavaş ekran kartı: parçacıklar çizilirken kareler sürekli gecikiyorsa çözünürlük kademe kademe iner
    // (hareket ve parçacık sayısı aynı kalır). Yetişen bilgisayarlarda hiçbir şey değişmez.
    let olcum = []; let olcumT = 0;
    const yukuOlc = (simdiT) => {
        if (mobil || dpr <= 0.8) return;
        const ara = simdiT - olcumT; olcumT = simdiT;
        if (ara <= 0 || ara > 200) return; // sekme değişimi, sahneye yeni giriş
        olcum.push(ara);
        if (olcum.length < 40) return;
        const orta = olcum.sort((a, b) => a - b)[20];
        olcum = [];
        if (orta < 24) return;
        const eski = dpr;
        dpr = dpr > 1 ? 1 : 0.8;
        renderer.setPixelRatio(dpr);
        u.uSize.value *= dpr / eski;
        u.uMaxSize.value = 9 * dpr;
    };

    // Sahne ekrandan çıkınca döngü durur, sonraki kaydırmada yeniden başlar
    const uyu = () => { cancelAnimationFrame(raf); raf = 0; };
    const uyandir = () => { if (!raf && !iptal) raf = requestAnimationFrame(kare); };
    const kare = (simdiT = 0) => {
        raf = requestAnimationFrame(kare);
        const k = kaydirma();
        const t = saat.getElapsedTime() - bekleyen;
        // Telefonda sahne bitince son görüntü yeniden çizilmez, olduğu gibi yukarı kaydırılır ve söner: sonraki
        // bölüm gelirken ekran kartı boş kalır. Şeklin saati de durur, geri dönülünce kaldığı yerden sürer.
        if (mobil && k.sahne >= 1 && k.sonrasi > 0 && (donuk || (gecis.hedef === SON && gecis.p >= 1 && gorunurlukSon > 0))) {
            bekleyen += t - oncekiT;
            donuk = true;
            const o = 1 - sinirla(k.sonrasi / (H * 0.45));
            if (o === gorunurlukSon) { if (o === 0) uyu(); return; }
            gorunurlukSon = o;
            kap.style.opacity = String(o);
            kap.style.transform = `translate3d(0, ${cizilenFazla - k.sonrasi}px, 0)`;
            return;
        }
        if (donuk) { donuk = false; kap.style.transform = ''; gorunurlukSon = -1; }
        // Sahne bitti ve şekil tamamen söndü: bu karede yapılacak iş yok
        if (k.sahne >= 1 && k.sonrasi > H * 0.6) {
            if (gorunurlukSon !== 0) { kap.style.opacity = '0'; gorunurlukSon = 0; }
            if (!mobil) k.isimOpaklik(0);
            Object.assign(gecis, { a: SON, b: SON, p: 1, hedef: SON });
            oncekiT = t;
            uyu();
            return;
        }
        const wpp = gorunur.h / H; // bir pikselin dünya birimi

        // Renkler sayfanın renk yolculuğunu izler
        renkOku(u.uKoyu.value, renk.pk);
        renkOku(u.uAcik.value, renk.pa);
        renkOku(u.uVurgu.value, renk.vurgu);
        renkOku(u.uZemin.value, renk.zemin);

        let opaklik = 1;
        let ilerleme = 0;
        u.uFromOff.value.copy(sekilKaydir);
        u.uToOff.value.copy(sekilKaydir);
        u.uFromRot.value = 1;
        u.uToRot.value = 1;
        u.uIsimRengi.value = 0;
        u.uSacilma.value = 0.35;
        u.uSoluk.value = 0;
        let isimOpaklik = 1;
        if (k.sahne <= 0) Object.assign(gecis, { a: 0, b: 0, p: 1, hedef: 0 });

        // Ad ↔ kalkan geçişi. Bir durağa gidilirken (k.hedef: -1 = ad, 0.. = semboller) ve durakta dururken
        // geçiş kendi süresinde sabit hızla baştan sona oynar; yarıda kalmaz. Arada (menüyle atlama vb.)
        // kaydırma konumunu yumuşakça izler.
        const kareSn = Math.min(0.1, Math.max(0, t - oncekiT));
        const oncekiGirisP = girisP;
        const yerinde = k.sahne > 0 ? 1 : egri(sinirla((k.giris - 0.06) / 0.86));
        if (k.hedef !== null || yerinde === 0 || yerinde === 1) {
            const h = k.hedef !== null ? (k.hedef >= 0 ? 1 : 0) : yerinde;
            const adim = kareSn / GIRIS_SURE;
            girisP += Math.max(-adim, Math.min(adim, h - girisP));
        } else {
            girisP += (yerinde - girisP) * (1 - Math.exp(-kareSn * 6));
        }
        // Geçişin yönü: ada mı iniliyor (girisP azalıyor) yoksa addan mı kalkılıyor
        if (girisP < oncekiGirisP - 1e-6) adaIniyor = true;
        else if (girisP > oncekiGirisP + 1e-6) adaIniyor = false;
        if (Math.abs(girisP - Math.round(girisP)) < 0.0005) girisP = Math.round(girisP);
        const girisSuruyor = k.sahne > 0 && k.sahne < 1 && gecis.a === 0 && gecis.b === 0 && girisP < 1;

        if (k.sahne <= 0 && mobil) {
            // A-telefon) Ad parçacığa dönüşmez. Yetenekler bölümü ekrana girerken kalkan, sabitleneceği yerde
            // yavaşça belirir: giriş ile yetenekler arasında boşluk kalmaz. Kalkan zaten sabit durduğu için
            // sayfanın kaymasıyla senkron derdi yoktur.
            if (ciftYukle(0, 0)) {
                ilerleme = 0;
                opaklik = egri(sinirla((k.giris - 0.42) / 0.5));
            } else opaklik = 0;
        } else if (!mobil && (k.sahne <= 0 || girisSuruyor)) {
            // A) Giriş: isim dağılıp kalkana akar. İsim sayfayla birlikte yukarı kayar.
            if ((k.giris > 0.005 || girisP > 0) && (isimGecersiz || !onbellek.isim)) {
                const o = isimOrnekle(ADET, gorunur);
                if (o) { onbellek.isim = o; isimGecersiz = false; ciftAnahtar = ''; }
            }
            const hazir = onbellek.isim && ciftYukle('isim', 0);
            if (!hazir) {
                opaklik = 0;
            } else {
                // Ad ekrandaki yerinde kalsın: telefondaki görüntü kaydırması geri alınır.
                u.uFromOff.value.set(0, (k.scrollY - kaymaPx) * wpp, 0);
                u.uFromRot.value = 0;
                // Geçişin genel hızı da iki uçta yumuşar: taneler ada hep birlikte süzülerek oturur
                // (sabit hızla gelip tek tek "konmaz"). Her tane ayrıca kendi içinde yavaşlar.
                ilerleme = egri(girisP);
                // Ad geçişinde gecikme farkı az: taneler ada toplu oturur (uzun kuyruk yok)
                u.uSacilma.value = 0.18;
                // Ada yaklaştıkça taneler adın yazı rengine döner
                u.uIsimRengi.value = 1 - egri(sinirla(ilerleme / 0.25));
                // Taneler ada neredeyse oturunca (ilerleme 0.05'in altı) yazı belirir; taneler küçülmeden,
                // yazının hemen ardından şeffaflaşarak ona devreder (karıncalı ara görüntü yok).
                // Addan kalkarken yazı söner, taneler aynı anda görünür olup yola çıkar.
                const yaziHedef = adaIniyor ? (ilerleme <= 0.05 ? 1 : 0) : (girisP > 0 ? 0 : 1);
                const yaziAdim = kareSn / YAZI_SURE;
                yaziGorunur += Math.max(-yaziAdim, Math.min(yaziAdim, yaziHedef - yaziGorunur));
                // Önce yazı netleşerek belirir (sürenin ilk yarısı); taneler onun üzerinde tek tek erir
                isimOpaklik = egri(sinirla(yaziGorunur / 0.45));
                u.uSoluk.value = sinirla((yaziGorunur - 0.3) / 0.7);
                opaklik = yaziGorunur >= 1 ? 0 : 1;
            }
        } else {
            // B) Sabit sahne: kaydırma yalnızca hangi şeklin hedef olduğunu belirler. Hedef değişince
            // geçiş kaydırmayı beklemeden kendi süresinde baştan sona oynar; sonunda şekil tam oluşur.
            // Bir durağa gidilirken hedef hemen bellidir: geçiş kayma ile aynı anda başlar
            const hedef = Math.max(0, k.hedef ?? aktifSekil(k.sahne));
            const dt = Math.min(0.1, Math.max(0, t - oncekiT));
            gecis.hedef = hedef;
            if (gecis.p <= 0) gecis.b = gecis.a; // geri dönüş tamamlandı
            if (gecis.a === gecis.b) gecis.p = 1;
            if (gecis.p >= 1 && hedef !== gecis.b) { gecis.a = gecis.b; gecis.b = hedef; gecis.p = 0; }
            if (ciftYukle(gecis.a, gecis.b)) {
                // Yoldayken geri dönülürse geçiş geriye oynar. Başka bir şekle gidiliyorsa taneler yön değiştirip
                // sıçramasın diye önce bu geçiş hızla biter, sonraki onun bittiği yerden başlar.
                const yon = hedef === gecis.b ? 1 : hedef === gecis.a ? -1 : 2.6;
                gecis.p = sinirla(gecis.p + (yon * dt) / GECIS_SURE);
                ilerleme = gecis.p;
            }
            // Sonraki şekil henüz hazır değilse mevcut şekil sabit kalır, hazır olunca geçiş başlar
            else if (ciftYukle(gecis.a, gecis.a)) ilerleme = 0;
            // Sahne bitince şekil sayfayla yukarı kayar ve söner. Son şekle (oyun kolu) geçiş o anda sürüyorsa
            // kesilmez, diğerleri gibi kendi süresinde tamamlanır.
            const fazla = k.sonrasi;
            u.uFromOff.value.y += fazla * wpp;
            u.uToOff.value.y += fazla * wpp;
            opaklik = 1 - sinirla(fazla / (H * 0.55));
            isimOpaklik = 0;
        }

        const kareDt = Math.min(0.05, Math.max(0.001, t - oncekiT));
        oncekiT = t;
        u.uProgress.value = ilerleme;
        u.uOpaklik.value = 1;
        u.uTime.value = t;
        // Telefonda salınım daha az: dar ekranda büyük açılar şekli yamultuyordu.
        // Masaüstünde şekil ekranın sağında durduğu için kamera onu hafif yandan görür (sağa dönük gibi);
        // şekil kameraya çevrilir ve bu tam karşıdan bakışın etrafında yavaşça sağa sola salınır.
        const bakis = Math.atan2(-sekilKaydir.x, kamera.position.z);
        // Salınım ölçülü (~10°): büyük salınım "sallanan oyuncak" hissi veriyordu
        u.uDonus.value = bakis + Math.sin(t * 0.32) * (dar ? 0.12 : 0.18);
        // Simülasyon yalnızca fare/dokunuş varken ve fırtına sönene kadar çalışır; boştayken 3 çizim
        // geçişi atlanır (telefonda pil ve ısınma için). Son doku kalır; sapmalar zaten sıfıra inmiştir.
        if (fare.icinde) sonEtkilesim = t;
        if (sim && opaklik > 0.001 && t - sonEtkilesim < SIM_BEKLEME) {
            // İmleç 3B ışına çevrilir: kameradan imlecin altından şeklin içine uzanır
            imlec.guc += ((fare.icinde ? 1 : 0) - imlec.guc) * 0.12;
            kamera.updateMatrixWorld();
            ndc.set(fare.x * 2 - 1, fare.y * 2 - 1);
            isin.setFromCamera(ndc, kamera);
            if (fare.icinde && isin.ray.intersectPlane(duzlem, fareNokta)) {
                // İmlecin şekil düzlemindeki hızı (dünya birimi/sn), yumuşatılarak
                if (imlec.ilk) { fareOnceki.copy(fareNokta); imlec.ilk = false; }
                anlikHiz.subVectors(fareNokta, fareOnceki).divideScalar(kareDt);
                fareOnceki.copy(fareNokta);
            } else {
                imlec.ilk = true;
                anlikHiz.set(0, 0, 0);
            }
            fareHiz.lerp(anlikHiz, 0.35);
            const merkez = ilerleme > 0.5 ? u.uToOff.value : u.uFromOff.value;
            const olcek = 1.6; // şekiller 3.6 x 3.0 birimlik kutuya sığdırılır (sekiller.js)
            // Fırtına: imleç şeklin üzerinde hareket ettikçe birikir, durunca söner
            const yakin = fare.icinde && Math.hypot(fareNokta.x - merkez.x, fareNokta.y - merkez.y) < olcek * 1.4;
            const hiz = Math.min(10, fareHiz.length() / olcek);
            firtina += (yakin ? hiz * 0.11 : 0) * kareDt;
            firtina *= Math.exp(-kareDt * 2.0);
            firtina = Math.min(1, firtina);
            u.tKonum.value = sim.adim({
                dt: kareDt, zaman: t, isin: isin.ray, fareHiz, guc: imlec.guc,
                merkez, olcek, firtina,
            });
        }

        if (!mobil) k.isimOpaklik(isimOpaklik);
        if (opaklik !== gorunurlukSon) {
            kap.style.opacity = String(opaklik);
            gorunurlukSon = opaklik;
        }
        if (opaklik > 0.001) { renderer.render(sahne, kamera); cizilenFazla = k.sonrasi; yukuOlc(simdiT); }
    };
    kare();
    // Telefonda ilk çizimin hazırlığı (gölgelendirici derleme, veri yükleme) görünmezken, boştayken yapılır;
    // ilk kaydırmaya kalınca o kaydırma takılıyordu.
    if (mobil) bosta(() => { if (!iptal && gorunurlukSon <= 0) renderer.render(sahne, kamera); });

    return {
        yokEt: () => {
            iptal = true;
            isci?.terminate();
            clearTimeout(isimZamanlayici);
            cancelAnimationFrame(raf);
            window.removeEventListener('resize', yenidenBoyutla);
            window.removeEventListener('scroll', kaydirildi);
            window.removeEventListener('pointermove', fareHareket);
            document.documentElement.removeEventListener('pointerleave', fareCik);
            window.removeEventListener('blur', fareCik);
            geo.dispose();
            malzeme.dispose();
            parlamaMalz.dispose();
            sim?.yokEt();
            renderer.dispose();
            renderer.domElement.remove();
        },
    };
}
