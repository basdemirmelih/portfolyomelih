import React, { useEffect, useRef, useState } from 'react';
import { hareketAzalt } from '../lib/anim';
import { desifre } from '../lib/belir';
import KarliDag from './KarliDag';

const azaltildi = hareketAzalt();

// Üç perde, cümledeki üç eylem. Kelimeler bilerek dokuzar harf: aynı boyda, aynı yere doğarlar.
const PERDELER = [
    {
        kelime: 'KURUYORUM',
        cumle: 'Sistemleri kuruyor,',
        metin: 'Balıkesir Üniversitesi’nde 4. sınıf bilgisayar mühendisliği öğrencisiyim. Yazılımla başladım: masaüstü uygulamaları, mobil uygulamalar ve web arayüzleri geliştirdim, Unity ile oyunlar yaptım.',
        kunye: [
            ['Eğitim', 'Balıkesir Üniversitesi, Bilgisayar Mühendisliği (2023–2027)'],
            ['Yazılım', 'C#, Python, Java, SQL'],
            ['Mobil ve web', 'Flutter, React, JavaScript, HTML, CSS'],
        ],
    },
    {
        kelime: 'ÇÖZÜYORUM',
        cumle: 'nasıl kırıldıklarını anlıyor',
        metin: 'Bu altyapıyı bugün siber güvenlikle birleştiriyorum. Odağım siber tehdit istihbaratı: tehdit aktörü analizi, OSINT, ağ güvenliği ve zafiyet analizi.',
        kunye: [
            ['Güvenlik', 'OSINT, MITRE ATT&CK, Nmap, Wireshark, Metasploit, Kali Linux'],
            ['Laboratuvar', 'Keşiften yetki yükseltmeye zafiyet analizi'],
            ['Yarışma', 'Siber Vatan, CTF Türkiye finalisti'],
        ],
    },
    {
        kelime: 'KORUYORUM',
        cumle: 've onları daha sağlam hale getirmeye çalışıyorum.',
        metin: 'CoreSynapseAI’deki stajımda gerçek tehdit verilerini araştırıp analiz ettim ve raporladım. Bir saldırının nasıl işlediğini bilmek, savunmayı doğru yere kurmanın ilk adımı.',
        kunye: [
            ['Deneyim', 'CoreSynapseAI, CTI stajyeri (Temmuz–Eylül 2026)'],
            ['Yöntem', 'OSINT, IOC analizi, MITRE ATT&CK, raporlama'],
            ['Diller', 'Türkçe (ana dil), İngilizce (A2)'],
        ],
    },
];

const sinif = (i, aktif) => (i === aktif ? 'perde--aktif' : i < aktif ? 'perde--gecti' : '');

// Bölüm üç ekran boyudur; içindeki sahne ekrana yapışır (CSS sticky). Kaydırdıkça kamera dağa girer,
// her perdede dev kelime sırtların arkasına batar ve yenisi doğar. Kelimeler dağ tuvalinin altındadır.
// Geçişler zamanla oynar: kaydırma nerede durursa dursun yarım kalan bir görüntü olmaz.
const About = () => {
    const kok = useRef(null);
    const ilerleme = useRef(0);
    const [aktif, setAktif] = useState(azaltildi ? 0 : -1);

    useEffect(() => {
        if (azaltildi) return undefined;
        let raf = 0;
        const olc = () => {
            raf = 0;
            const r = kok.current.getBoundingClientRect();
            const vh = window.innerHeight;
            const p = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - vh)));
            ilerleme.current = p;
            // İlk perde, sahne ekranın yarısını geçince açılır
            const yeni = r.top > vh * 0.5 ? -1 : Math.min(2, Math.floor(p * 3));
            setAktif((a) => (a === yeni ? a : yeni));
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

    const basladi = aktif >= 0;
    useEffect(() => {
        if (basladi) desifre(kok.current.querySelector('.bolum-etiket').lastElementChild);
    }, [basladi]);

    return (
        <section className="hakkimda" id="hakkimda" ref={kok} data-renk="kar" aria-labelledby="hakkimda-baslik">
            <div className={`hak-sahne ${basladi ? 'hak-sahne--acik' : ''}`}>
                <div className="hak-dev" aria-hidden="true">
                    {PERDELER.map((p, i) => (
                        <span className={`hak-kelime ${sinif(i, aktif)}`} key={p.kelime}>
                            {[...p.kelime].map((h, j) => <span key={j} style={{ '--s': j }}>{h}</span>)}
                        </span>
                    ))}
                </div>
                <KarliDag azalt={azaltildi} ilerleme={ilerleme} />
                <div className="hak-ic">
                    <h2 id="hakkimda-baslik" className="bolum-etiket"><span aria-hidden="true">M.B./ </span><span>Hakkımda</span></h2>
                    <p className="hak-cumle">
                        {PERDELER.map((p, i) => (
                            <React.Fragment key={p.cumle}>
                                <span className={i === aktif ? 'hak-cumle--aktif' : ''}>{p.cumle}</span>{' '}
                            </React.Fragment>
                        ))}
                    </p>
                    <div className="hak-perdeler">
                        {PERDELER.map((p, i) => (
                            <article className={`hak-perde ${sinif(i, aktif)}`} key={p.kelime}>
                                <h3>{p.kelime}</h3>
                                <p>{p.metin}</p>
                                <dl className="kunye">
                                    {p.kunye.map(([ad, deger], j) => (
                                        <div key={ad} style={{ '--s': j }}><dt>{ad}</dt><dd>{deger}</dd></div>
                                    ))}
                                </dl>
                            </article>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
};

export default About;
