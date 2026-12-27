import React, { useEffect, useRef } from 'react';
import { gecitCizer } from './gecitCizer';

// Son karedeki açıklığın merkezi ve yarıçapı (görüntünün genişliğine/yüksekliğine oranla): kısa bilgiler oraya oturur
const MERCEK = { yatay: { x: 0.59, y: 0.435, r: 0.255, oran: 16 / 9 }, dikey: { x: 0.5, y: 0.376, r: 0.49, oran: 9 / 16 } };
// Bu kareler arasında sarmal ekranın her noktasını örter (saydam yeri kalmaz)
const ORTULU = [48.5, 146.5];
const EN_COK_PIKSEL = 3.2e6;

// Sarmalın telefonda en yüksek hızı (durak/saniye): sayfa birden sıçrasa da bıçaklar sıçramaz
const EN_HIZLI = 2.2;

// kare: gidilecek konum. kareSec: konumu film karesine çevirir.
function kur(tuval, bolum, kare, kareSec, durakli) {
    const cizer = gecitCizer(tuval);
    if (!cizer) { bolum.classList.add('hakkimda--sade'); return undefined; }
    const kok = document.documentElement;
    const fare = window.matchMedia('(pointer: fine)').matches;
    let W = 0; let H = 0;
    let kalite = 1;
    let simdi = kare.current;
    let fx = 0; let fy = 0; let hx = 0; let hy = 0;
    let sonCizim = ''; let ortulu = false;
    let raf = 0; let gorunur = false; let t0 = 0;

    const boyutla = () => {
        const w = tuval.clientWidth; const h = tuval.clientHeight;
        if (!w || !h) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(EN_COK_PIKSEL / (w * h))) * kalite;
        const yW = Math.round(w * dpr); const yH = Math.round(h * dpr);
        if (yW !== W || yH !== H) { W = yW; H = yH; tuval.width = W; tuval.height = H; sonCizim = ''; }
        const m = w < h ? MERCEK.dikey : MERCEK.yatay;
        const gh = h * Math.max(w / (h * m.oran), 1); const gw = gh * m.oran; // "cover"
        bolum.style.setProperty('--mx', `${(w - gw) / 2 + gw * m.x}px`);
        bolum.style.setProperty('--my', `${(h - gh) / 2 + gh * m.y}px`);
        bolum.style.setProperty('--mr', `${gw * m.r}px`);
    };

    // Yetişemeyen ekran kartında çözünürlük kademe kademe iner. İndirmek işe yaramıyorsa (ör. telefonun
    // düşük güç kipi ekranı zaten 30 kareye sabitler) geri alınır ve bir daha denenmez.
    let olcum = []; let oncekiOrta = 0; let ayarBitti = false;
    let boyutBekliyor = false; // tuval yalnızca sarmal dururken yeniden boyutlanır, hareketin ortasında takılmaz
    const yukuOlc = (ara) => {
        if (ayarBitti || boyutBekliyor || ara > 200) return;
        olcum.push(ara);
        if (olcum.length < 30) return;
        const orta = olcum.sort((a, b) => a - b)[15];
        olcum = [];
        if (oncekiOrta && orta > oncekiOrta * 0.9) { kalite /= 0.78; ayarBitti = true; boyutBekliyor = true; return; }
        if (orta < 22) { oncekiOrta = 0; return; }
        if (kalite < 0.5) { ayarBitti = true; return; }
        oncekiOrta = orta; kalite *= 0.78; boyutBekliyor = true;
    };

    const ortuluYap = (v) => {
        if (v === ortulu) return;
        ortulu = v;
        kok.classList.toggle('film-kapali', v); // arkadaki sabit katmanlar hiç çizilmez
    };

    const dongu = (t) => {
        raf = 0;
        const gecen = t - t0; t0 = t;
        const dt = Math.min(0.05, gecen / 1000 || 0.016);
        const fark = kare.current - simdi;
        let adim = fark * (1 - Math.exp(-dt * (durakli ? 22 : 14)));
        if (durakli) { const sinir = Math.max(EN_HIZLI, Math.abs(fark) * 3) * dt; adim = Math.max(-sinir, Math.min(sinir, adim)); }
        simdi = Math.abs(fark) < (durakli ? 0.0002 : 0.004) ? kare.current : simdi + adim;
        const f = kareSec(simdi);
        fx += (hx - fx) * Math.min(1, dt * 3); fy += (hy - fy) * Math.min(1, dt * 3);
        const im = `${f.toFixed(3)}|${fx.toFixed(4)}|${fy.toFixed(4)}`;
        if (im !== sonCizim && W) {
            cizer.ciz(f, W, H, fx, fy);
            if (sonCizim) yukuOlc(gecen);
            sonCizim = im;
        } else if (boyutBekliyor) { boyutBekliyor = false; boyutla(); }
        ortuluYap(f >= ORTULU[0] && f <= ORTULU[1]);
        if (gorunur) raf = requestAnimationFrame(dongu);
    };

    const fareOynadi = (e) => { hx = e.clientX / window.innerWidth - 0.5; hy = e.clientY / window.innerHeight - 0.5; };
    if (fare) window.addEventListener('pointermove', fareOynadi, { passive: true });
    // Tarayıcı ekran kartı bağlamını geri alırsa (arka planda uzun kalma) sahne yeniden kurulur
    const kayip = (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; W = 0; };
    const geri = () => { if (cizer.hazirla()) { boyutla(); if (gorunur && !raf) raf = requestAnimationFrame(dongu); } };
    tuval.addEventListener('webglcontextlost', kayip);
    tuval.addEventListener('webglcontextrestored', geri);

    const ro = new ResizeObserver(boyutla);
    ro.observe(tuval);
    boyutla();
    if (W) cizer.ciz(kareSec(simdi), W, H); // ilk çizimin hazırlığı şimdi yapılır, kaydırırken takılmaz
    const io = new IntersectionObserver(([g]) => {
        gorunur = g.isIntersecting;
        if (gorunur && !raf) { t0 = performance.now(); raf = requestAnimationFrame(dongu); }
        if (!gorunur) { cancelAnimationFrame(raf); raf = 0; ortuluYap(false); }
    }, { rootMargin: '10% 0px' });
    io.observe(bolum);

    return () => {
        ortuluYap(false); ro.disconnect(); io.disconnect(); cancelAnimationFrame(raf);
        window.removeEventListener('pointermove', fareOynadi);
        tuval.removeEventListener('webglcontextlost', kayip);
        tuval.removeEventListener('webglcontextrestored', geri);
    };
}

const Gecit = ({ kare, kareSec, durakli }) => {
    const ref = useRef(null);
    useEffect(() => {
        const tuval = ref.current;
        const bolum = tuval.closest('section');
        let temizle; let kuruldu = false;
        const baslat = () => {
            if (kuruldu) return;
            kuruldu = true;
            yaklasti.disconnect(); clearTimeout(zaman);
            temizle = kur(tuval, bolum, kare, kareSec, durakli);
        };
        // Sahne, açılış animasyonu bittikten sonra boştayken hazırlanır; ziyaretçi daha önce gelirse hemen
        const yaklasti = new IntersectionObserver(([g]) => { if (g.isIntersecting) baslat(); }, { rootMargin: '150% 0px' });
        const zaman = setTimeout(() => {
            if (window.requestIdleCallback) window.requestIdleCallback(baslat, { timeout: 2000 }); else baslat();
        }, 4500);
        yaklasti.observe(bolum);
        return () => { kuruldu = true; clearTimeout(zaman); yaklasti.disconnect(); temizle?.(); };
    }, [kare, kareSec, durakli]);
    return <canvas className="gecit" ref={ref} aria-hidden="true" />;
};

export default Gecit;
