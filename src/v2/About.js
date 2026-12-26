import React, { useEffect, useRef, useState } from 'react';
import { hareketAzalt } from '../lib/anim';
import { desifre } from '../lib/belir';
import GecitFilmi from './GecitFilmi';

const azaltildi = hareketAzalt();

const PERDELER = [
    {
        baslik: 'Yazılım.',
        metin: 'Balıkesir Üniversitesi’nde 4. sınıf bilgisayar mühendisliği öğrencisiyim. Masaüstü ve mobil uygulamalar, web arayüzleri ve Unity ile oyunlar geliştirdim.',
    },
    {
        baslik: 'Güvenlik.',
        metin: 'Laboratuvarda keşiften yetki yükseltmeye zafiyet analizi yapıyorum. Siber Vatan’da CTF Türkiye finalisti oldum.',
    },
    {
        baslik: 'İstihbarat.',
        metin: 'Odağım siber tehdit istihbaratı. CoreSynapseAI’deki stajımda gerçek tehdit verilerini araştırdım, analiz ettim ve raporladım.',
    },
];

const KUNYE = [
    ['Eğitim', 'Balıkesir Üniversitesi, Bilgisayar Mühendisliği', '2023–2027'],
    ['Deneyim', 'CoreSynapseAI, CTI stajyeri', 'Temmuz–Eylül 2026'],
    ['Yarışma', 'Siber Vatan, CTF Türkiye finalisti'],
    ['Diller', 'Türkçe (ana dil), İngilizce (A2)'],
];

// Kaydırma (0..1) -> film karesi. Metin okunurken film neredeyse durur, aralarda halka açılır.
// Son bir ekran boyunca çıkış oynar: Çalışmalar açıklığın içinden yükselir (v2.css: .hakkimda + .calismalar).
const CIKIS = 1 - 1 / 5;
const YOL = [[0, 0], [0.13, 8], [0.31, 44], [0.45, 52], [0.63, 88], [0.77, 96], [0.9, 117], [1, 117]]
    .map(([x, y]) => [x * CIKIS, y]).concat([[1, 141]]);
const kareBul = (p) => {
    const i = Math.max(1, YOL.findIndex(([x]) => p <= x));
    const [x0, y0] = YOL[i - 1]; const [x1, y1] = YOL[i];
    return y0 + ((y1 - y0) * (p - x0)) / (x1 - x0);
};
// Hangi metin ekranda: 0,1,2 perdeler, 3 kısa bilgiler, buçuklar aradaki geçiş (yazı yok, yalnızca film)
const SINIR = [[0.15, 0], [0.27, 0.5], [0.47, 1], [0.59, 1.5], [0.79, 2], [0.865, 2.5], [1.015, 3], [Infinity, 3.5]]
    .map(([x, y]) => [x * CIKIS, y]);
const durumBul = (p) => SINIR.find(([x]) => p < x)[1];

const sinif = (i, durum) => (i === durum ? 'perde--aktif' : i < durum ? 'perde--gecti' : '');

// Hakkımda: iç içe üç halka siyah bıçak. Her halkanın önünde hikâyenin bir parçası okunur; kaydırdıkça
// halka dönerek açılır ve kamera içinden geçer. Son açıklıkta kısa bilgiler durur.
const About = () => {
    const kok = useRef(null);
    const tuval = useRef(null);
    const kare = useRef(0);
    const [durum, setDurum] = useState(azaltildi ? 0 : -1);

    useEffect(() => {
        if (azaltildi) return undefined;
        let raf = 0;
        let sonOp = '';
        const olc = () => {
            raf = 0;
            const r = kok.current.getBoundingClientRect();
            const vh = window.innerHeight;
            const p = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - vh)));
            kare.current = kareBul(p);
            // Film, sayfa karardıkça karanlıktan belirir
            const giris = Math.max(0, Math.min(1, 1.1 - r.top / (vh * 0.62)));
            const op = (giris * giris).toFixed(3);
            if (op !== sonOp) { sonOp = op; tuval.current.style.opacity = op; }
            const yeni = r.top > vh * 0.3 ? -1 : durumBul(p);
            setDurum((d) => (d === yeni ? d : yeni));
        };
        const kaydir = () => { if (!raf) raf = requestAnimationFrame(olc); };
        olc();
        window.addEventListener('scroll', kaydir, { passive: true });
        window.addEventListener('resize', kaydir);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('scroll', kaydir);
            window.removeEventListener('resize', kaydir);
        };
    }, []);

    const basladi = durum >= 0;
    useEffect(() => {
        if (basladi) desifre(kok.current.querySelector('.bolum-etiket').lastElementChild);
    }, [basladi]);

    return (
        <section className="hakkimda" id="hakkimda" ref={kok} data-renk="gece" aria-labelledby="hakkimda-baslik">
            <div className="hak-sahne" style={{ '--ilk-kare': 'url(/gecit/d/000.webp)' }}>
                {!azaltildi && <GecitFilmi kare={kare} tuvalRef={tuval} />}
                <h2 id="hakkimda-baslik" className={`bolum-etiket hak-etiket ${basladi && durum < 3.5 ? 'hak-etiket--acik' : ''}`}>
                    <span aria-hidden="true">M.B./ </span><span>Hakkımda</span>
                </h2>
                {PERDELER.map((p, i) => (
                    <article className={`hak-perde ${sinif(i, durum)}`} key={p.baslik}>
                        <h3 aria-label={p.baslik}>
                            <span className="hak-satir" aria-hidden="true">
                                {[...p.baslik].map((h, j) => <span key={j} style={{ '--s': j }}>{h}</span>)}
                            </span>
                        </h3>
                        <p>{p.metin}</p>
                    </article>
                ))}
                <dl className={`hak-kunye ${sinif(3, durum)}`}>
                    {KUNYE.map(([ad, deger, ek], j) => (
                        <div key={ad} style={{ '--s': j }}>
                            <dt>{ad}</dt>
                            <dd>{deger}{ek && <span> {ek}</span>}</dd>
                        </div>
                    ))}
                </dl>
            </div>
        </section>
    );
};

export default About;
