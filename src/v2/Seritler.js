import React, { useEffect, useRef } from 'react';
import { hareketAzalt } from '../lib/anim';
import { YAZILAR } from './aracYazilari';
import { PALET } from './renk';

// Araç duvarı: ekranı kaplayan, ters yönlerde akan satırlar. Dolu satırlar yazılım, çizgili satırlar güvenlik.
// Hakkımda'nın bıçakları bu duvarın üstüne kapanır: duvar o sırada ekranda sabit durur (sticky) ve açıklığın
// içinde hafifçe uzaklaşır.
// Duvar tek bir tuvaldir. (Satırlar ayrı ayrı kayan uzun öğelerken iPhone onları parça parça belleğe alıyor,
// parçalar yetişmeyince yazı parlayıp kayboluyordu.) Her satır bir kez küçük bir tuvale çizilir, sonra yalnızca kaydırılır.
const DAR = [
    ['C#', 'Python', 'Java'], ['OSINT', 'MITRE ATT&CK'], ['Flutter', 'React'], ['Nmap', 'Wireshark'],
    ['JavaScript', 'HTML', 'CSS'], ['Metasploit', 'Kali Linux'], ['SQL', 'Unity'], ['IOC analizi', 'Linux'],
];
const GENIS = [
    ['C#', 'Python', 'Java'], ['OSINT', 'MITRE ATT&CK'], ['Flutter', 'React', 'SQL'],
    ['Nmap', 'Wireshark'], ['JavaScript', 'HTML', 'CSS', 'Unity'], ['Kali Linux', 'IOC analizi', 'Linux', 'Metasploit'],
];
const dar = typeof window !== 'undefined' && window.innerWidth < window.innerHeight;
const SATIRLAR = dar ? DAR : GENIS;
const HIZ = dar ? 34 : 60; // px/sn
const BOSLUK = 380; // yazı ile / işareti arası (1 em = 1000)
const EN_COK_PIKSEL = 3.2e6;

const yazi = (ad) => YAZILAR[ad === 'IOC analizi' ? 'IOC ANALİZİ' : ad.toUpperCase()];

// Satırın bir kopyasını kendi tuvaline çizer; olcek: 1 birimin piksel karşılığı
function satirCiz(ogeler, cizgili, olcek, cizgi) {
    const ara = YAZILAR['/'];
    const en = ogeler.reduce((t, o) => t + yazi(o)[0] + BOSLUK * 2 + ara[0], 0);
    const c = document.createElement('canvas');
    c.width = Math.round(en * olcek); c.height = Math.ceil(1180 * olcek); // İ noktası ve & kuyruğu sığar
    const g = c.getContext('2d');
    g.setTransform(c.width / en, 0, 0, olcek, 0, 940 * olcek);
    let x = 0;
    ogeler.forEach((o) => {
        const [w, d] = yazi(o);
        g.save(); g.translate(x, 0);
        const p = new Path2D(d);
        if (cizgili) { g.strokeStyle = PALET.sis.yazi; g.globalAlpha = 0.75; g.lineWidth = cizgi / olcek; g.lineJoin = 'round'; g.stroke(p); }
        else { g.fillStyle = PALET.sis.yazi; g.fill(p); }
        g.globalAlpha = 1; g.translate(w + BOSLUK, 0); g.fillStyle = PALET.sis.soluk; g.fill(new Path2D(ara[1]));
        g.restore();
        x += w + BOSLUK * 2 + ara[0];
    });
    return c;
}

function duvarKur(tuval, bolum) {
    const g = tuval.getContext('2d');
    if (!g || typeof Path2D === 'undefined') return undefined;
    const sabit = hareketAzalt();
    const fare = window.matchMedia('(pointer: fine)').matches;
    let W = 0; let H = 0; let dpr = 1; let satirlar = []; let boy = 0;
    let raf = 0; let t0 = 0; let yol = 0; let hiz = 1; let gorunur = false; let sonY = window.scrollY;

    const ciz = () => {
        // p: bıçaklar kapanırken 0..1, duvar o sırada uzaklaşır
        const p = sabit ? 0 : Math.max(0, Math.min(1, -bolum.getBoundingClientRect().top / Math.max(1, H / dpr)));
        const k = 1 - 0.3 * p;
        const mx = W * (dar ? 0.5 : 0.59); const my = H * (dar ? 0.3 : 0.36); // bıçakların ortası
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);
        const sol = mx - mx / k; const sag = mx + (W - mx) / k;
        satirlar.forEach((c, i) => {
            const y = i * boy; const yon = i % 2 ? 1 : -1;
            const egim = i % 2 ? hiz - 1 : 1 - hiz; // hızlandıkça yazı akış yönüne yatar
            g.setTransform(k, 0, k * Math.tan(egim * 0.035), k, mx * (1 - k) - k * Math.tan(egim * 0.035) * (y + c.height / 2), my * (1 - k));
            let x = (((yon * yol * dpr) % c.width) + c.width) % c.width - c.width;
            while (x + c.width < sol - c.height) x += c.width;
            while (x > sol - c.height) x -= c.width;
            for (; x < sag + c.height; x += c.width) g.drawImage(c, x, y);
        });
    };
    const boyutla = () => {
        const w = tuval.clientWidth; const h = tuval.clientHeight;
        if (!w || !h) return;
        dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(EN_COK_PIKSEL / (w * h)));
        const yW = Math.round(w * dpr); const yH = Math.round(h * dpr);
        if (yW === W && yH === H) return;
        W = yW; H = yH; tuval.width = W; tuval.height = H;
        const n = SATIRLAR.length;
        // Yazı boyu genişliğe göre, ama satırlar duvarın boyuna sığacak kadar
        const em = Math.min(W * (dar ? 0.156 : 0.094), H / n / 1.1);
        satirlar = SATIRLAR.map((o, i) => satirCiz(o, i % 2 === 1, em / 1000, 1.2 * dpr));
        boy = (H - satirlar[0].height) / (n - 1);
        ciz();
    };
    const dongu = (t) => {
        const dt = Math.min(0.05, (t - t0) / 1000); t0 = t;
        const y = window.scrollY;
        // Bilgisayarda kaydırma akışı hızlandırır; telefonda akış hep aynı hızdadır
        const hedef = fare ? 1 + Math.min(3, Math.abs(y - sonY) / Math.max(dt, 0.008) / 420) : 1;
        sonY = y;
        hiz += (hedef - hiz) * (1 - Math.exp(-dt * (hedef > hiz ? 7 : 2.5)));
        yol += HIZ * hiz * dt;
        // Sarmal ekranı tamamen örttüyse çizilmez
        if (!document.documentElement.classList.contains('film-kapali')) ciz();
        raf = gorunur ? requestAnimationFrame(dongu) : 0;
    };
    const ro = new ResizeObserver(boyutla);
    ro.observe(tuval);
    boyutla();
    const io = new IntersectionObserver(([e]) => {
        gorunur = e.isIntersecting && !sabit;
        if (gorunur && !raf) { t0 = performance.now(); sonY = window.scrollY; raf = requestAnimationFrame(dongu); }
    });
    io.observe(tuval);
    return () => { ro.disconnect(); io.disconnect(); cancelAnimationFrame(raf); };
}

const Seritler = () => {
    const kok = useRef(null);
    const tuval = useRef(null);
    useEffect(() => duvarKur(tuval.current, kok.current), []);

    return (
        <section className="seritler" ref={kok} data-renk="sis" aria-labelledby="araclar-baslik">
            <div className="seritler-sahne">
                <h2 id="araclar-baslik" className="bolum-etiket seritler-etiket">
                    <span aria-hidden="true">M.B./ </span><span>Araçlar</span>
                </h2>
                <div className="duvar" aria-hidden="true"><canvas ref={tuval} /></div>
                <p className="sr-only">Kullandığım araçlar: {SATIRLAR.flat().join(', ')}.</p>
            </div>
        </section>
    );
};

export default Seritler;
