import React, { useEffect, useRef, useState } from 'react';
import { hareketAzalt, kaydirici, git } from '../lib/anim';
import { desifre } from '../lib/belir';
import { renk } from './renk';
import { acilisBitti } from './acilis';

// Sıra sekiller.js'teki SEKILLER ile aynıdır: kalkan, nişangâh, </>, oyun kolu.
const ALANLAR = [
    {
        kod: 'CTI',
        ad: 'Tehdit istihbaratı',
        metin: 'OSINT, açık kaynaklar ve dark web üzerinden tehdit aktörlerini ve veri sızıntılarını araştırıyor; IOC’leri MITRE ATT&CK ve Cyber Kill Chain ile analiz edip rapora döküyorum.',
        etiketler: ['OSINT', 'MITRE ATT&CK', 'IOC analizi', 'Kill Chain'],
    },
    {
        kod: 'VULN',
        ad: 'Zafiyet analizi',
        metin: 'Laboratuvar ortamlarında aktif ve pasif bilgi toplama, güvenlik taraması ve temel sızma testi çalışıyorum; Wireshark ile ağ trafiğini paket düzeyinde inceliyorum.',
        etiketler: ['Nmap', 'Metasploit', 'Wireshark', 'Kali Linux'],
    },
    {
        kod: 'DEV',
        ad: 'Yazılım geliştirme',
        metin: 'C#, Java ve Python ile nesne yönelimli yazılım geliştiriyorum. Flutter ile mobil uygulamalar; HTML, CSS, JavaScript ve React ile web arayüzleri kuruyor, veri tarafını SQL ile yönetiyorum.',
        etiketler: ['C#', 'Python', 'Java', 'Flutter', 'React', 'JavaScript', 'SQL'],
    },
    {
        kod: 'GAME',
        ad: 'Oyun geliştirme',
        metin: 'Unity ve C# ile 3D oyunlar yapıyorum. Balıkesir Teknokent GameJam’inde ekibimle geliştirdiğimiz yarış oyunu üçüncü oldu.',
        etiketler: ['Unity', 'C#', 'GameJam 3.’lüğü'],
    },
];

// motor.js'teki aktifSekil ile aynı hesap: hangi şekil hedefse onun başlığı görünür.
// (motor.js'i buraya almıyoruz; Three.js ana pakete girmesin.)
const SON = ALANLAR.length - 1;
const aktifAlan = (q) => Math.max(0, Math.min(SON, Math.round(q * SON)));

// Telefon kararı dokunmatik ekrana göre (ya da çok dar ekrana): dar bir bilgisayar penceresi telefon moduna
// (az parçacık) düşmesin.
const telefon = () => window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 700;

const ParticleStage = ({ fontlarHazir }) => {
    const sarmal = useRef(null);
    const bolum = useRef(null);
    const tuval = useRef(null);
    const motor = useRef(null);
    const sahne = useRef(null); // sahnenin sayfadaki yeri ve gidilen alan
    const [aktif, setAktif] = useState(0);
    const azalt = hareketAzalt();

    // Sahne CSS ile ekrana yapışır (v2.css: position sticky); burada yalnızca yeri ölçülür. Kaydırmayı duraklar.js sürer.
    useEffect(() => {
        if (azalt) return undefined;
        // Telefonda son sembol, sabit sahnenin bitiminden önce gelir: oyun koluna da diğerleri kadar yer kalır.
        const sonDurak = telefon() ? 0.84 : 1;
        const s = {
            bas: 0, yol: 1, hedef: null, // hedef: gidilen alan (-1: ad); null: konuma göre
            ilerleme: (y) => Math.max(0, Math.min(1, (y - s.bas) / s.yol / sonDurak)),
            durak: (i) => s.bas + (s.yol * sonDurak * i) / SON,
        };
        sahne.current = s;
        const olc = () => {
            s.bas = Math.round(sarmal.current.getBoundingClientRect().top + window.scrollY);
            s.yol = Math.max(1, sarmal.current.offsetHeight - bolum.current.offsetHeight);
        };
        const sec = () => { if (s.hedef === null) setAktif(aktifAlan(s.ilerleme(window.scrollY))); };
        kaydirici.sahne = {
            yerler: () => { olc(); return [0, 1, 2].map(s.durak); },
            // Alan hareketin başında seçilir, sayfanın oraya varması beklenmez
            hedefle: (i) => { s.hedef = i; if (i === null) sec(); else if (i >= 0) setAktif(i); },
        };
        olc();
        window.addEventListener('resize', olc);
        window.addEventListener('scroll', sec, { passive: true });
        return () => {
            kaydirici.sahne = null; sahne.current = null;
            window.removeEventListener('resize', olc);
            window.removeEventListener('scroll', sec);
        };
    }, [azalt]);

    useEffect(() => {
        if (!fontlarHazir || azalt) return undefined;
        const mobil = telefon();
        const giris = document.getElementById('basa');
        // Ad, parçacıklara dönüşürken satır satır söner. Opaklık her satıra ayrı yazılır: satırlar kendi
        // katmanındadır (v2.css), böylece sönme ekran kartında olur ve büyük degrade yazı yeniden boyanmaz.
        const isimSatirlari = [...document.querySelectorAll('.isim .isim-satir')];
        let sonIsimOpaklik = -1;

        // Giriş bölümünün yüksekliği her karede ölçülmez (her ölçüm, renk geçişi sırasında tarayıcıyı
        // sayfa düzenini yeniden hesaplamaya zorluyordu); yalnızca boyut değişince güncellenir.
        let girisYuk = giris ? giris.offsetHeight : window.innerHeight;
        const girisOlc = () => { girisYuk = giris ? giris.offsetHeight : window.innerHeight; };
        window.addEventListener('resize', girisOlc);

        const kaydirma = () => {
            const y = window.scrollY;
            const s = sahne.current;
            return {
                scrollY: y,
                hedef: s.hedef, // bir durağa gidilirken hedef sembol (yoksa null)
                giris: Math.min(1, y / girisYuk),
                sahne: y >= s.bas ? Math.max(s.ilerleme(y), 0.0001) : 0,
                sonrasi: Math.max(0, y - s.bas - s.yol),
                isimOpaklik: (o) => {
                    if (!isimSatirlari.length) return;
                    // Uç değerler (0 ve 1) her zaman yazılır: yazı yarım saydam ya da bulanık takılı kalmasın
                    const uc = o <= 0 || o >= 1;
                    if (o === sonIsimOpaklik || (!uc && Math.abs(o - sonIsimOpaklik) < 0.01)) return;
                    sonIsimOpaklik = o;
                    const v = String(o);
                    // Odak çekme: yazı parçacıkların içinden bulanıktan nete belirir (tersinde bulanıklaşıp söner)
                    const bulanik = o >= 1 || o <= 0 ? '' : `blur(${((1 - o) * 7).toFixed(2)}px)`;
                    isimSatirlari.forEach((el) => { el.style.opacity = v; el.style.filter = bulanik; });
                },
            };
        };

        let iptal = false;
        // Dosya hemen iner, kurulum (ekran kartı hazırlığı) açılış animasyonunu bekler
        Promise.all([import('./particles/motor'), acilisBitti]).then(([{ motorKur }]) => {
            if (iptal || !tuval.current) return;
            motor.current = motorKur(tuval.current, { renk, kaydirma, mobil });
        });

        return () => {
            iptal = true;
            motor.current?.yokEt();
            motor.current = null;
            window.removeEventListener('resize', girisOlc);
            isimSatirlari.forEach((el) => { el.style.opacity = ''; el.style.filter = ''; });
        };
    }, [fontlarHazir, azalt]);

    // Alan değişince kodu şifresi çözülür gibi yazılır
    useEffect(() => {
        desifre(bolum.current.querySelectorAll('.sahne-kod')[aktif]);
    }, [aktif]);

    // İlerleme çizgisindeki dört parça, ilgili alana götürür
    const alanaGit = (i) => {
        if (sahne.current) git(sahne.current.durak(i));
    };

    return (
        <>
            <div className="parcacik-tuval" ref={tuval} aria-hidden="true" />
            {/* Sarmalayıcı kaydırma yolunu verir, sahne onun içinde ekrana yapışır (sticky) */}
            <div className="sahne-sarmal" id="yetkinlikler" ref={sarmal} data-renk="sis">
            <section className="sahne" ref={bolum} aria-labelledby="sahne-baslik">
                <div className="sahne-ic">
                    <div className="sahne-yazi">
                        <h2 id="sahne-baslik" className="sahne-ust">Neler yapıyorum</h2>
                        <p className="sahne-sayac" aria-hidden="true">
                            <span>{String(aktif + 1).padStart(2, '0')}</span> / {String(ALANLAR.length).padStart(2, '0')}
                        </p>
                        <div className="sahne-alanlar">
                            {ALANLAR.map((a, i) => (
                                <article
                                    key={a.ad}
                                    className={`sahne-alan ${i === aktif || azalt ? 'sahne-alan--aktif' : ''} ${i < aktif ? 'sahne-alan--gecti' : ''}`}
                                    aria-hidden={!azalt && i !== aktif}
                                >
                                    <p className="sahne-kod">{`[${a.kod}]`}</p>
                                    <h3>
                                        {a.ad.split(' ').map((k, j) => (
                                            <React.Fragment key={k}>
                                                {j > 0 && ' '}
                                                <span className="sahne-kelime"><span style={{ '--s': j }}>{k}</span></span>
                                            </React.Fragment>
                                        ))}
                                    </h3>
                                    <p>{a.metin}</p>
                                    <ul>{a.etiketler.map((e) => <li key={e}>{e}</li>)}</ul>
                                </article>
                            ))}
                        </div>
                        <div className="sahne-ilerleme">
                            {ALANLAR.map((a, i) => (
                                <button
                                    key={a.kod}
                                    type="button"
                                    className={i <= aktif ? 'dolu' : ''}
                                    aria-label={`${a.ad} alanına git`}
                                    aria-current={i === aktif ? 'step' : undefined}
                                    onClick={() => alanaGit(i)}
                                >
                                    <span />
                                </button>
                            ))}
                        </div>
                    </div>
                    <p className="sahne-ipucu" aria-hidden="true">Fareyi parçacıkların üzerinde gezdir</p>
                </div>
            </section>
            </div>
        </>
    );
};

export default ParticleStage;
