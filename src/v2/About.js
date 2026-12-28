import React, { useEffect, useRef, useState } from 'react';
import { hareketAzalt, kaydirici } from '../lib/anim';
import { desifre } from '../lib/belir';
import Gecit from './Gecit';
import { duraklariKur } from './duraklar';
import { duraklaIlerler, durakKaresi, durakKonumu, durakMetni, telefon } from './tempo';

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
];

// Bölümün kaydırma yolu, ekran boyu cinsinden: 1 giriş + 4 hikâye + 1 çıkış.
// Girişte bıçaklar üstteki sayfanın üstüne kapanır, çıkışta açılıp Çalışmalar'ı gösterir.
const EKRAN = 6;
const oran = ([x, y]) => [(1 + x * 4) / EKRAN, y];
// Kaydırma -> film karesi. Metin okunurken film neredeyse durur, aralarda halka açılır.
const YOL = [[0, 0], ...[[0, 48], [0.13, 56], [0.31, 92], [0.45, 100], [0.63, 136], [0.77, 144], [0.9, 165], [1, 165]].map(oran), [1, 205]];
const kareBul = (p) => {
    const i = Math.max(1, YOL.findIndex(([x]) => p <= x));
    const [x0, y0] = YOL[i - 1]; const [x1, y1] = YOL[i];
    return y0 + ((y1 - y0) * (p - x0)) / (x1 - x0);
};
// Hangi metin ekranda: 0,1,2 perdeler, 3 kısa bilgiler, buçuklar aradaki geçiş (yazı yok, yalnızca film)
const SINIR = [[-0.045, -1], [0.15, 0], [0.27, 0.5], [0.47, 1], [0.59, 1.5], [0.79, 2], [0.865, 2.5], [1.1, 3], [9, 3.5]].map(oran);
const durumBul = (p) => SINIR.find(([x]) => p < x)[1];

// Sarmalın konumu "durak" birimiyle izlenir ve her durak arası eşit tempoda oynar (tempo.js).
const durakli = !azaltildi && duraklaIlerler();
const kareSec = durakli ? durakKaresi : (f) => f;

// Telefonda Çalışmalar sarmalın arkasında hazır bekler: kısa bilgiler okunurken görünmez, onlar gidince belirir
let calismalar = null; let sonBelirme = '';
const arkayiBelirt = (x) => {
    if (!telefon()) return;
    calismalar = calismalar?.isConnected ? calismalar : document.querySelector('.cal-sahne');
    const t = Math.max(0, Math.min(1, (x - 4.42) / 0.42));
    const op = (t * t * (3 - 2 * t)).toFixed(3);
    if (op === sonBelirme || !calismalar) return;
    sonBelirme = op; calismalar.style.setProperty('--belirme', op);
};

const sinif = (i, durum) => (i === durum ? 'perde--aktif' : i < durum ? 'perde--gecti' : '');

// Hakkımda: iç içe üç halka bıçak; açık gri, koyu gri, siyah. Her halkanın önünde hikâyenin bir parçası okunur; kaydırdıkça
// halka dönerek açılır ve kamera içinden geçer. Son açıklıkta kısa bilgiler durur.
const About = () => {
    const kok = useRef(null);
    const kare = useRef(0);
    const suruluyor = useRef(false); // konumu kaydırma hareketi veriyor (duraklar.js), sayfanın yeri değil
    const [durum, setDurum] = useState(azaltildi ? 0 : -1);

    useEffect(() => {
        if (azaltildi) return undefined;
        let raf = 0;
        const olc = () => {
            raf = 0;
            if (suruluyor.current) return;
            const r = kok.current.getBoundingClientRect();
            const vh = kok.current.querySelector('.hak-sahne').offsetHeight;
            const p = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - vh)));
            let x = durakKonumu(p * EKRAN);
            if (Math.abs(x - Math.round(x)) < 0.004) x = Math.round(x); // piksel yuvarlaması durakta oynatmasın
            kare.current = durakli ? x : kareBul(p);
            arkayiBelirt(x);
            // Kartlar ya baştadır ya sonda; arası duraklar.js'in. Yalnızca menüyle geçerken sayfayla birlikte akar.
            const kart = Math.max(0, Math.min(1, -r.top / vh - EKRAN));
            kaydirici.kartlar?.(kaydirici.programli ? kart : Math.round(kart));
            const yeni = durakli ? durakMetni(x) : durumBul(p);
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

    useEffect(() => {
        if (!durakli) return undefined;
        return duraklariKur(kok.current, kok.current.querySelector('.hak-sahne'), (x) => {
            suruluyor.current = x !== null;
            if (x === null) return;
            kare.current = Math.max(0, Math.min(5, x));
            arkayiBelirt(x);
            kaydirici.kartlar?.(Math.max(0, Math.min(1, x - 5)));
            const yeni = durakMetni(x);
            setDurum((d) => (d === yeni ? d : yeni));
        });
    }, []);

    const basladi = durum >= 0;
    useEffect(() => {
        if (basladi) desifre(kok.current.querySelector('.bolum-etiket').lastElementChild);
    }, [basladi]);

    return (
        <section className="hakkimda" ref={kok} aria-labelledby="hakkimda-baslik">
            {/* Menü, giriş geçişinin bittiği yere götürür; sayfa rengi açık halkadan koyusuna geçerken döner */}
            <div className="hak-hedef" id="hakkimda" />
            <div className="hak-renk" data-renk="gece" />
            <div className="hak-sahne" style={{ '--ilk-kare': 'url(/images/gecit.webp)' }}>
                {!azaltildi && <Gecit kare={kare} kareSec={kareSec} durakli={durakli} />}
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
