import React, { useEffect, useRef, useState } from 'react';
import { ScrollTrigger, hareketAzalt, kaydirici, git } from '../lib/anim';
import { desifre } from '../lib/belir';
import { renk } from './renk';
import { acilisBitti } from './acilis';

// Sıra motor.js'teki SEKILLER ile aynıdır: kalkan, nişangâh, </>, oyun kolu.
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

const ParticleStage = ({ fontlarHazir }) => {
    const bolum = useRef(null);
    const tuval = useRef(null);
    const motor = useRef(null);
    const [aktif, setAktif] = useState(0);
    const tetikRef = useRef(null); // alan sırası -> sayfadaki kaydırma konumu
    const azalt = hareketAzalt();

    useEffect(() => {
        if (!fontlarHazir) return undefined;
        // Telefon kararı dokunmatik ekrana göre (ya da çok dar ekrana): dar bir bilgisayar penceresi
        // telefon moduna (az parçacık) düşmesin.
        const mobil = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 700;

        // Telefonda son sembol, sabit sahnenin bitiminden önce gelir: oyun koluna da diğerleri kadar yer kalır.
        const sonDurak = mobil ? 0.84 : 1;
        const sahneYolu = (p) => Math.min(1, p / sonDurak);

        let kilitHedef = null; // kaydırma kilidinin gittiği durak (kayma sürerken); aşağıda kullanılır
        const tetik = azalt ? null : ScrollTrigger.create({
            trigger: bolum.current,
            start: 'top top',
            // Telefonda dört alan arasında daha az kaydırma (ekranın 3,4 katı); masaüstünde 3,6 katı
            end: () => `+=${window.innerHeight * (mobil ? 3.4 : 3.6)}`,
            pin: true,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
                // Kilit bir sonraki durağa giderken başlık hedefe göre seçilir (kaymanın ortasını beklemez)
                const yeni = kilitHedef !== null && kilitHedef >= 0 ? kilitHedef : aktifAlan(sahneYolu(self.progress));
                setAktif((a) => (a === yeni ? a : yeni));
            },
        });

        // Telefonda duraklar.js bu sahneyi de sürer (bir parmak hareketi = bir alan): ilk üç alanın sayfadaki yeri ve
        // parmağın gösterdiği alan. Alan hareketin başında seçilir, sayfanın oraya varması beklenmez.
        if (tetik && mobil) {
            kaydirici.sahne = {
                yerler: () => [0, 1, 2].map((i) => tetik.start + (tetik.end - tetik.start) * sonDurak * (i / SON) + (i ? 0 : 1)),
                hedefle: (i) => { kilitHedef = i; if (i !== null) setAktif(i); },
            };
        }

        tetikRef.current = tetik && ((i) => tetik.start + (tetik.end - tetik.start) * sonDurak * (i / SON) + (i === 0 ? 1 : 0));

        // Kaydırma kilidi (fareli bilgisayarlar): sayfanın başından sahnenin sonuna kadar her kaydırma
        // hareketi sayfayı bir sonraki (ya da önceki) durağa oturtur. Duraklar: -1 = sayfa başı (ad),
        // 0..SON = semboller. Geçiş, kayma başlar başlamaz kendi süresinde baştan sona oynar.
        // Lenis ile birlikte çalışır (GSAP'in hazır snap'i Lenis'in akıcı kaydırmasıyla çakışıyordu).
        let durak = window.scrollY < 5 ? -1 : null; // en son oturulan durak; bilinmiyorsa null
        let cikiyor = false;     // sahnenin sonundan dışarı serbest kaydırma
        let oncekiY = window.scrollY;
        let lenisKapat = null;
        let baglaZaman = 0;
        const durakY = (i) => (i < 0 ? 0 : tetik.start + (tetik.end - tetik.start) * (i / SON));
        const kilitle = (lenis, hedef) => {
            kilitHedef = hedef;
            if (hedef >= 0) setAktif(hedef);
            lenis.scrollTo(durakY(hedef), {
                // Ada dönüşte sayfa kristallerden önce yerine oturur (kristaller duran ada iner, adla
                // birlikte havada kaymaz); addan kalkana giderken mesafe uzun, biraz daha uzun sürer.
                duration: hedef < 0 ? 0.85 : (durak < 0 ? 1.3 : 1.1),
                lock: true,
                force: true,
                easing: (x) => 1 - (1 - x) ** 3,
                onComplete: () => {
                    durak = hedef;
                    // Dokunmatik yüzeyin ataletiyle gelen ek kaydırmalar bir sonraki durağı tetiklemesin
                    setTimeout(() => { kilitHedef = null; oncekiY = lenis.scroll; }, 380);
                },
            });
        };
        const kaydirmaKilidi = (lenis) => {
            if (!tetik) return;
            const y = lenis.scroll;
            const yon = Math.sign(y - oncekiY);
            oncekiY = y;
            // Sarmaldan geliniyor (duraklar.js): son alana varınca orada durulur
            if (kaydirici.sarmal) { durak = y < tetik.end + 3 ? SON : null; cikiyor = false; return; }
            // Menü bağlantısıyla yapılan kaydırma kilide takılmaz. Kilit o sırada bir durağa gidiyorsa
            // menü kaydırması onu geçersiz kılar: kilidin bitişi hiç gelmeyeceği için burada bırakılır.
            if (kaydirici.programli) { durak = null; kilitHedef = null; return; }
            if (kilitHedef !== null || !yon) return;
            if (y > tetik.end + 1) { durak = null; cikiyor = false; return; }
            if (cikiyor) return;
            let hedef;
            if (durak === null) {
                // Durak bilinmiyor (aşağıdan geri gelindi, menüyle atlandı): hareket yönündeki ilk durak
                const duraklar = [];
                for (let i = -1; i <= SON; i += 1) duraklar.push(i);
                hedef = yon > 0
                    ? duraklar.find((i) => durakY(i) > y + 3)
                    : [...duraklar].reverse().find((i) => durakY(i) < y - 3);
                if (hedef === undefined) return;
            } else {
                if (Math.abs(y - durakY(durak)) < 3) return;
                hedef = durak + yon;
                if (hedef < -1) return;
                if (hedef > SON) { cikiyor = true; durak = null; return; } // sondan serbest çıkış
            }
            kilitle(lenis, hedef);
        };
        const bagla = () => {
            if (!kaydirici.lenis) { baglaZaman = setTimeout(bagla, 200); return; }
            lenisKapat = kaydirici.lenis.on('scroll', kaydirmaKilidi);
        };
        if (tetik && !mobil) { bagla(); kaydirici.kilitli = () => kilitHedef !== null; }

        const giris = document.getElementById('basa');
        // Ad, parçacıklara dönüşürken satır satır söner. Opaklık her satıra ayrı yazılır: satırlar kendi
        // katmanındadır (v2.css), böylece sönme ekran kartında olur ve büyük degrade yazı yeniden boyanmaz.
        const isimSatirlari = [...document.querySelectorAll('.isim .isim-satir')];
        let sonIsimOpaklik = -1;

        // Giriş bölümünün yüksekliği her karede ölçülmez (her ölçüm, renk geçişi sırasında tarayıcıyı
        // sayfa düzenini yeniden hesaplamaya zorluyordu); yalnızca boyut değişince güncellenir.
        let girisYuk = giris ? giris.offsetHeight : window.innerHeight;
        const girisOlc = () => { girisYuk = giris ? giris.offsetHeight : window.innerHeight; };
        ScrollTrigger.addEventListener('refresh', girisOlc);

        const kaydirma = () => {
            const y = window.scrollY;
            const sahne = tetik ? sahneYolu(tetik.progress) : 0;
            const sonrasi = tetik ? Math.max(0, y - tetik.end) : 0;
            return {
                scrollY: y,
                hedef: kilitHedef, // kilit bir durağa giderken hedef sembol (yoksa null)
                giris: Math.min(1, y / girisYuk),
                sahne: tetik && y >= tetik.start ? Math.max(sahne, 0.0001) : 0,
                sonrasi,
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
        if (!azalt) {
            // Dosya hemen iner, kurulum (ekran kartı hazırlığı) açılış animasyonunu bekler
            Promise.all([import('./particles/motor'), acilisBitti]).then(([{ motorKur }]) => {
                if (iptal) return;
                if (!tuval.current) return;
                motor.current = motorKur(tuval.current, { renk, kaydirma, mobil, hareketAzalt: azalt });
            });
        }

        return () => {
            iptal = true;
            kaydirici.sahne = null;
            kaydirici.kilitli = () => false;
            clearTimeout(baglaZaman);
            if (typeof lenisKapat === 'function') lenisKapat();
            motor.current?.yokEt();
            motor.current = null;
            ScrollTrigger.removeEventListener('refresh', girisOlc);
            tetikRef.current = null;
            tetik?.kill(true); // sabitlemeyi geri al: bölüm DOM'daki yerine döner
            isimSatirlari.forEach((el) => { el.style.opacity = ''; el.style.filter = ''; });
        };
    }, [fontlarHazir, azalt]);

    // Alan değişince kodu şifresi çözülür gibi yazılır
    useEffect(() => {
        desifre(bolum.current.querySelectorAll('.sahne-kod')[aktif]);
    }, [aktif]);

    // İlerleme çizgisindeki dört parça, ilgili alana götürür
    const alanaGit = (i) => {
        if (tetikRef.current) git(tetikRef.current(i));
    };

    return (
        <>
            <div className="parcacik-tuval" ref={tuval} aria-hidden="true" />
            {/* ScrollTrigger sabitlerken bölümü bir "pin-spacer" içine taşır. Sarmalayıcı sayesinde React
                kaldırma sırasında hep kendi bildiği düğümü kaldırır (yoksa removeChild hatası). */}
            <div className="sahne-sarmal">
            <section className="sahne" id="yetkinlikler" ref={bolum} data-renk="sis" aria-labelledby="sahne-baslik">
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
