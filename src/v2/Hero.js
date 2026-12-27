import React, { useEffect, useRef } from 'react';
import { gsap, useGSAP, hareketAzalt, git } from '../lib/anim';
import { portreIsikKur } from './portreIsik';

// İ harfi, I + yazı tipinin gövdesiyle aynı genişlikte, yatay ve daha alçak bir noktayla çizilir (v2.css .harf--i).
const harfler = (metin) => metin.split('').map((h, i) => (
    h === 'İ'
        ? <span className="harf harf--i" key={i} aria-hidden="true">I</span>
        : <span className="harf" key={i} aria-hidden="true">{h}</span>
));

// Giriş: yüz sağda. Bilgisayarda BAŞDEMİR başın arkasından, MELİH önden geçer; telefonda ad çenenin altında
// kazağın üstündedir. Hiçbir harf yüzün önüne gelmez.
// Sayfa karanlık açılır, ışık soldan gelip yüzü ve harfleri sırayla ortaya çıkarır. Bilgisayarda gölge
// fareyle derinleşip açılır, telefonda kendiliğinden çok yavaş. Aşağı kaydırınca ışık çekilir.
const Hero = () => {
    const kok = useRef(null);

    // En uzun satır ("BAŞDEMİR", üstte) tam genişliğe otursun diye yazı boyutu ölçülerek ayarlanır.
    useEffect(() => {
        const isim = kok.current.querySelector('.isim');
        const alt = kok.current.querySelector('.isim-satir--ust .isim-ic');
        const ayarla = () => {
            isim.style.setProperty('--isim-boyut', '100px');
            const genislik = alt.getBoundingClientRect().width;
            const hedef = isim.getBoundingClientRect().width;
            // Ad fazla büyümesin: yatay ekranda yüksekliğe göre de sınırlanır
            const yatay = window.innerWidth > window.innerHeight;
            const tavan = yatay ? window.innerHeight * (window.innerHeight < 520 ? 0.15 : 0.262) : Infinity;
            if (genislik > 0) isim.style.setProperty('--isim-boyut', `${Math.min((hedef / genislik) * 100 * 0.995, tavan)}px`);
        };
        ayarla();
        document.fonts?.ready.then(ayarla);
        document.fonts?.addEventListener?.('loadingdone', ayarla); // yazı tipi geç inerse yeniden ölç
        window.addEventListener('resize', ayarla);
        return () => {
            window.removeEventListener('resize', ayarla);
            document.fonts?.removeEventListener?.('loadingdone', ayarla);
        };
    }, []);

    useGSAP((_, contextSafe) => {
        if (hareketAzalt()) return undefined;

        const telefon = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 700;
        const bolum = kok.current;
        const tuval = bolum.querySelector('.giris-gorsel canvas');
        const cizim = bolum.querySelector('.giris-gorsel img');

        // acilis: 0 karanlık, 1 yerinde. cekil: kaydırdıkça 0'dan 1'e. golge: 0 çizimin kendisi, büyüdükçe derin.
        const DURUS = 0.5;
        const i = { acilis: 0, cekil: 0, golge: DURUS };
        let hedef = DURUS;
        let isik = null; let kapandi = false; let sonCizim = 0; let t0 = 0;
        const kare = (t, dt) => {
            if (!isik || i.cekil >= 1) return;
            if (telefon && i.acilis >= 1) {
                if (t - sonCizim < 0.03 && !i.kayiyor) return; // durgunken saniyede 30 kare yeter
                if (!t0) t0 = t;
                hedef = DURUS + 1.1 * (1 - Math.cos((t - t0) * 0.5)); // gölge yavaşça derinleşip açılır
            }
            sonCizim = t;
            i.golge += (hedef - i.golge) * (1 - Math.exp(-dt / 260));
            const kapali = Math.max((1 - i.acilis) * (1 - i.acilis), i.cekil); // karanlıkta gölge en derin
            isik.ciz(i.golge + (6 - i.golge) * kapali, i.acilis * (1 - i.cekil) ** 1.5);
        };

        const ac = contextSafe(() => {
            gsap.timeline()
                .to(i, { acilis: 1, duration: 2.1, ease: 'power2.out' }, 0.1)
                .fromTo('.isim .harf', { opacity: 0 }, { opacity: 1, duration: 0.9, stagger: 0.05, ease: 'power2.inOut', clearProps: 'opacity' }, 0.45)
                .from('.giris-alt > *, .giris-dip > *', { y: 14, opacity: 0, duration: 0.8, stagger: 0.07, ease: 'power3.out' }, 1.15);
        });
        gsap.set('.isim .harf', { opacity: 0 });
        gsap.set(cizim, { opacity: 0 });
        portreIsikKur(tuval, cizim).then((k) => {
            if (kapandi) { k.yokEt(); return; }
            isik = k; k.ciz(6, 0);
            tuval.addEventListener('webglcontextlost', () => { isik = null; tuval.style.display = 'none'; gsap.set(cizim, { opacity: 1 }); });
            gsap.ticker.add(kare);
            ac();
        }).catch(contextSafe(() => {
            if (kapandi) return;
            tuval.style.display = 'none';
            gsap.to(cizim, { opacity: 1, duration: 1.2 });
            ac();
        }));

        const katman = (sec, kat) => {
            const el = bolum.querySelector(sec);
            return {
                x: gsap.quickTo(el, 'x', { duration: 1.4, ease: 'power3.out' }),
                y: gsap.quickTo(el, 'y', { duration: 1.4, ease: 'power3.out' }),
                kat,
            };
        };
        const katmanlar = [katman('.giris-gorsel-ic', 12), katman('.isim-satir--ust', -12), katman('.isim-satir--alt', -20)];
        const hareket = contextSafe((e) => {
            if (e.pointerType === 'touch') return;
            const nx = e.clientX / window.innerWidth - 0.5;
            const ny = e.clientY / window.innerHeight - 0.5;
            katmanlar.forEach((k) => { k.x(nx * k.kat); k.y(ny * k.kat * 0.5); });
            hedef = 3.3 - 3.5 * (e.clientX / window.innerWidth); // fare solda: gölge derin, sağda: yüz açılır
        });
        const birak = () => { hedef = DURUS; };
        bolum.addEventListener('pointermove', hareket);
        bolum.addEventListener('pointerleave', birak);

        // Aşağı kaydırırken ışık çekilir ve yan yazılar söner; ad parçacıklara dönüşmek üzere yerinde kalır.
        gsap.fromTo(i, { cekil: 0 }, {
            cekil: 1,
            ease: 'none',
            immediateRender: false,
            scrollTrigger: { trigger: kok.current, start: 'top top', end: '24% top', scrub: true, onUpdate: (s) => { i.kayiyor = s.progress > 0 && s.progress < 1; } },
        });
        gsap.fromTo('.giris-gorsel', { opacity: 1 }, {
            opacity: 0,
            ease: 'none',
            immediateRender: false,
            scrollTrigger: { trigger: kok.current, start: '3% top', end: '21% top', scrub: true },
        });
        gsap.fromTo('.giris-alt, .giris-dip', { opacity: 1 }, {
            opacity: 0,
            y: -24,
            ease: 'none',
            immediateRender: false,
            scrollTrigger: { trigger: kok.current, start: '3% top', end: '30% top', scrub: true },
        });

        // Telefon: ad parçacığa dönüşmez; sayfayla yukarı kayarken, zemin açık renge dönmeden yumuşakça söner
        // (satırlar kendi katmanında: yalnızca saydamlık değişir).
        if (telefon) {
            gsap.fromTo('.isim .isim-satir', { opacity: 1 }, {
                opacity: 0,
                ease: 'power1.in',
                immediateRender: false,
                scrollTrigger: { trigger: kok.current, start: '12% top', end: '50% top', scrub: true },
            });
        }

        return () => {
            kapandi = true;
            gsap.ticker.remove(kare);
            isik?.yokEt();
            bolum.removeEventListener('pointermove', hareket);
            bolum.removeEventListener('pointerleave', birak);
        };
    }, { scope: kok });

    return (
        <section className="giris" id="basa" ref={kok} data-renk="komur">
            <div className="giris-gorsel">
                <div className="giris-gorsel-ic">
                    <img
                        src="/images/portre-1080.webp"
                        srcSet="/images/portre-720.webp 720w, /images/portre-1080.webp 1080w, /images/portre-1500.webp 1500w"
                        sizes="(max-width: 860px) 130vw, 94vh"
                        width="1080"
                        height="1351"
                        alt="Melih Başdemir’in portresi"
                        fetchpriority="high"
                    />
                    <canvas aria-hidden="true" />
                </div>
            </div>

            {/* Ad ve altındaki yazılar tek bir akışta: hiçbir ekran boyunda üst üste binmez. */}
            <div className="giris-icerik">
                <h1 className="isim" aria-label="Melih Başdemir">
                    <span className="isim-satir isim-satir--ust"><span className="isim-ic">{harfler('BAŞDEMİR')}</span></span>
                    <span className="isim-satir isim-satir--alt"><span className="isim-ic">{harfler('MELİH')}</span></span>
                </h1>
                <div className="giris-alt">
                    <p className="giris-cumle">
                        Kodun iki tarafındayım:<br />yazan da, kıran da.
                    </p>
                    <div className="giris-baglantilar">
                        <a className="kare-link" href="#iletisim" onClick={(e) => { e.preventDefault(); git('#iletisim'); }}>
                            Bana ulaşın <span aria-hidden="true" />
                        </a>
                        <a className="kare-link kare-link--ince" href="/cv/Melih_Basdemir_CV.pdf" download>
                            CV’mi indir <span aria-hidden="true" />
                        </a>
                    </div>
                </div>
            </div>

            <div className="giris-dip">
                <p>Balıkesir Üniversitesi, Bilgisayar Mühendisliği</p>
                <p className="kaydir-ipucu" aria-hidden="true">Kaydır <span className="kaydir-cizgi" /></p>
            </div>
        </section>
    );
};

export default Hero;
