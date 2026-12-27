import React, { useEffect, useRef } from 'react';

// Önceden üretilmiş film (araclar/gecit.py), kaydırmaya bağlı oynar. Ekran kartında sahne hesabı yoktur;
// her karede yalnızca bir görsel çizilir, bu yüzden telefonda da hafiftir.
const KARE = 208;
const KLASOR = { yatay: '/gecit/d', dikey: '/gecit/m' };
const ORAN = { yatay: 1440 / 810, dikey: 576 / 1024 };
// Son karedeki açıklığın merkezi ve yarıçapı (görselin genişliğine/yüksekliğine oranla)
const MERCEK = { yatay: { x: 0.59, y: 0.435, r: 0.255 }, dikey: { x: 0.5, y: 0.376, r: 0.49 } };

// Bu kareler arasında film ekranın her noktasını örter (saydam yeri kalmaz)
const ORTULU = [49, 146];

const dosya = (tur, i) => `${KLASOR[tur]}/${String(i).padStart(3, '0')}.webp`;

// Önce seyrek kareler iner (film hemen oynatılabilir), sonra araları dolar.
const inisSirasi = () => {
    const sira = [];
    const var_ = new Set();
    [16, 8, 4, 2, 1].forEach((adim) => {
        for (let i = 0; i < KARE; i += adim) if (!var_.has(i)) { var_.add(i); sira.push(i); }
    });
    return sira;
};

function kur(tuval, bolum, kare) {
    const ctx = tuval.getContext('2d');
    if (!ctx) return undefined;
    const iptal = new AbortController();
    const fare = window.matchMedia('(pointer: fine)').matches;
    let tur = '';
    let veri = [];          // sıkıştırılmış kareler (toplam birkaç MB)
    let acik = new Map();   // çözülmüş kareler: yalnızca bulunulan yerin çevresi bellekte tutulur
    let cozulen = new Set();
    let W = 0; let H = 0; let olcek = 1;
    let simdi = kare.current;
    let sonHedef = simdi; let yon = 1;
    let fx = 0; let fy = 0; let hx = 0; let hy = 0;
    let sonCizim = ''; let ortulu = false;
    let raf = 0; let gorunur = false; let t0 = 0;
    // Açık (çözülmüş) tutulan kare sayısı: bir duraktan sonrakine kadar bütün kareler, ziyaretçi
    // metni okurken hazırlanır; geçiş başlayınca çözme beklenmez.
    const azBellek = (navigator.deviceMemory || 8) < 4;
    const SAKLA = azBellek ? 16 : fare ? 40 : 32;
    const ILERI = azBellek ? 10 : fare ? 30 : 24;
    const GERI = azBellek ? 3 : fare ? 8 : 6;

    const bosalt = () => { acik.forEach((b) => b.close?.()); acik = new Map(); cozulen = new Set(); };

    const indir = async (benim) => {
        const sira = inisSirasi();
        const isci = async () => {
            while (sira.length && tur === benim && !iptal.signal.aborted) {
                // Önce bulunulan kare (menüyle doğrudan gelinmiş olabilir), sonra sıradaki
                const burasi = sira.indexOf(Math.round(kare.current));
                const [i] = sira.splice(Math.max(0, burasi), 1);
                try {
                    // eslint-disable-next-line no-await-in-loop
                    const r = await fetch(dosya(benim, i), { signal: iptal.signal });
                    // eslint-disable-next-line no-await-in-loop
                    const b = r.ok ? await r.blob() : null;
                    if (b && tur === benim) veri[i] = b;
                } catch (e) { /* eksik kare yerine en yakın kare gösterilir */ }
            }
        };
        await Promise.all([isci(), isci(), isci(), isci(), isci(), isci()]);
    };

    const coz = (i) => {
        if (!veri[i] || acik.has(i) || cozulen.has(i) || cozulen.size >= 4) return;
        const benim = tur;
        cozulen.add(i);
        createImageBitmap(veri[i]).then((b) => {
            if (tur !== benim || iptal.signal.aborted) { b.close?.(); return; }
            cozulen.delete(i);
            acik.set(i, b);
        }).catch(() => cozulen.delete(i));
    };

    const boyutla = () => {
        const w = tuval.clientWidth; const h = tuval.clientHeight;
        if (!w || !h) return;
        const yeni = w / h < 1 ? 'dikey' : 'yatay';
        if (yeni !== tur) {
            tur = yeni; veri = []; bosalt(); indir(tur);
        }
        const g = tur === 'yatay' ? 1440 : 576;
        // Tuval, filmden daha ince olmasın: fazladan piksel yalnızca yük olur
        const dpr = Math.min(window.devicePixelRatio || 1, Math.max(1, (g * 1.35) / w));
        W = Math.round(w * dpr); H = Math.round(h * dpr);
        tuval.width = W; tuval.height = H;
        ctx.imageSmoothingQuality = 'high';
        olcek = Math.max(W / (H * ORAN[tur]), 1); // "cover"
        sonCizim = '';
        // Son açıklığın ekrandaki yeri: kısa bilgiler içine oturur
        const gh = h * olcek; const gw = gh * ORAN[tur]; const m = MERCEK[tur];
        bolum.style.setProperty('--mx', `${(w - gw) / 2 + gw * m.x}px`);
        bolum.style.setProperty('--my', `${(h - gh) / 2 + gh * m.y}px`);
        bolum.style.setProperty('--mr', `${gw * m.r}px`);
    };

    const enYakin = (f) => {
        let iyi = -1; let fark = 1e9;
        acik.forEach((_, i) => { const d = Math.abs(i - f); if (d < fark) { fark = d; iyi = i; } });
        return iyi;
    };

    const ciz = () => {
        // Kareler harmanlanmaz: üst üste binen bıçak kenarları bulanık görünür
        const o = Math.round(simdi);
        const a = acik.has(o) ? o : enYakin(simdi);
        if (a < 0) return;
        // Film ekranı tamamen kapladığında arkadaki zemin ve dokular hiç çizilmez
        const kapali = a >= ORTULU[0] && a <= ORTULU[1] && bolum.getBoundingClientRect().top <= 0;
        if (kapali !== ortulu) { ortulu = kapali; document.documentElement.classList.toggle('film-kapali', kapali); }
        const im = `${a}|${fx.toFixed(4)}|${fy.toFixed(4)}`;
        if (im === sonCizim) return;
        sonCizim = im;
        // Fareyle çok hafif kayma: derinlik hissi
        const pay = fare ? 1.03 : 1;
        const gh = H * olcek * pay; const gw = gh * ORAN[tur];
        const x = (W - gw) / 2 - fx * gw * 0.012; const y = (H - gh) / 2 - fy * gh * 0.012;
        ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, W, H); // son karelerde açıklığın içi saydam
        ctx.drawImage(acik.get(a), x, y, gw, gh);
        // Saydam karelerde açıklığın içi: girişin sonunda sayfa karanlığa gömülür, son halkada geri gelir
        const karanlik = a < 48 ? Math.max(0, (a - 30) / 18) : Math.min(1, Math.max(0, (165 - a) / 18));
        if (karanlik > 0 && (a < 49 || a >= 143)) {
            ctx.globalAlpha = karanlik;
            ctx.globalCompositeOperation = 'destination-over';
            ctx.fillStyle = '#000';
            ctx.fillRect(0, 0, W, H);
            ctx.globalCompositeOperation = 'source-over';
        }
    };

    const dongu = (t) => {
        raf = 0;
        const dt = Math.min(0.05, (t - t0) / 1000 || 0.016); t0 = t;
        const h = kare.current;
        if (Math.abs(h - sonHedef) > 0.001) { yon = h > sonHedef ? 1 : -1; sonHedef = h; }
        const fark = h - simdi;
        simdi = Math.abs(fark) < 0.004 ? h : simdi + fark * (1 - Math.exp(-dt * 12));
        fx += (hx - fx) * Math.min(1, dt * 3); fy += (hy - fy) * Math.min(1, dt * 3);

        const o = Math.round(simdi);
        coz(o); // önce görünen kare, sonra gidilen yön
        // Hızlı kaydırmada ara kareler zaten görülmez: atlanır ki çözme geride kalmasın
        const adim = Math.abs(fark) > 14 ? 3 : Math.abs(fark) > 7 ? 2 : 1;
        for (let n = adim; n <= ILERI && cozulen.size < 4; n += adim) {
            const i = o + n * yon;
            if (i >= 0 && i < KARE) coz(i);
        }
        for (let n = 1; n <= GERI && cozulen.size < 4; n += 1) {
            const i = o - n * yon;
            if (i >= 0 && i < KARE) coz(i);
        }
        if (acik.size > SAKLA) {
            // Geride kalan kareler önce bırakılır
            const uzaklik = (i) => { const d = (i - o) * yon; return d < 0 ? -d * (ILERI / GERI) : d; };
            const uzak = [...acik.keys()].sort((a, b) => uzaklik(b) - uzaklik(a));
            uzak.slice(0, acik.size - SAKLA).forEach((i) => { acik.get(i).close?.(); acik.delete(i); });
        }
        ciz();
        if (gorunur) raf = requestAnimationFrame(dongu);
    };

    const fareOynadi = (e) => { hx = e.clientX / window.innerWidth - 0.5; hy = e.clientY / window.innerHeight - 0.5; };
    if (fare) window.addEventListener('pointermove', fareOynadi, { passive: true });
    const ro = new ResizeObserver(boyutla);
    ro.observe(tuval);
    boyutla();
    const io = new IntersectionObserver(([g]) => {
        gorunur = g.isIntersecting;
        if (gorunur && !raf) { t0 = performance.now(); raf = requestAnimationFrame(dongu); }
        if (!gorunur) {
            cancelAnimationFrame(raf); raf = 0; ortulu = false;
            document.documentElement.classList.remove('film-kapali');
        }
    }, { rootMargin: '30% 0px' });
    io.observe(bolum);

    return () => {
        document.documentElement.classList.remove('film-kapali');
        iptal.abort(); ro.disconnect(); io.disconnect(); cancelAnimationFrame(raf); bosalt();
        window.removeEventListener('pointermove', fareOynadi);
    };
}

const GecitFilmi = ({ kare }) => {
    const ref = useRef(null);
    useEffect(() => {
        const tuval = ref.current;
        const bolum = tuval.closest('section');
        if (typeof createImageBitmap === 'undefined') return undefined;
        let temizle;
        // Film, bölüme bir buçuk ekran kala inmeye başlar; ilk açılışı ağırlaştırmaz
        const yaklasti = new IntersectionObserver(([g]) => {
            if (!g.isIntersecting) return;
            yaklasti.disconnect();
            temizle = kur(tuval, bolum, kare);
        }, { rootMargin: '150% 0px' });
        yaklasti.observe(bolum);
        return () => { yaklasti.disconnect(); temizle?.(); };
    }, [kare]);
    return <canvas className="gecit" ref={ref} aria-hidden="true" />;
};

export default GecitFilmi;
