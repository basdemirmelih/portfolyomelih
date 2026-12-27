import React, { useEffect, useRef } from 'react';
import { gsap, useGSAP, hareketAzalt, git } from '../lib/anim';
import { fenerKur } from './fener';

// İ harfi, I + yazı tipinin gövdesiyle aynı genişlikte, yatay ve daha alçak bir noktayla çizilir (v2.css .harf--i).
const harfler = (metin) => metin.split('').map((h, i) => (
    h === 'İ'
        ? <span className="harf harf--i" key={i} aria-hidden="true">I</span>
        : <span className="harf" key={i} aria-hidden="true">{h}</span>
));

// Giriş: yüz sağda. Bilgisayarda BAŞDEMİR başın arkasından, MELİH önden geçer; telefonda ad çenenin altında
// kazağın üstündedir. Hiçbir harf yüzün önüne gelmez.
// Sayfa karanlıktır, ışığı bir fener verir: bilgisayarda fare, telefonda parmak nereye giderse orayı aydınlatır.
// Kimse dokunmuyorsa fener yüzün üstünde kendi kendine gezer. Aşağı kaydırınca söner.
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
        const tuval = bolum.querySelector('.giris-isik');
        const cizim = bolum.querySelector('.giris-gorsel img');

        const isim = bolum.querySelector('.isim');
        const harfEl = [...isim.querySelectorAll('.harf')];
        const genis = window.matchMedia('(min-width: 861px) and (orientation: landscape)'); // ad başın arkasında mı
        const i = { guc: 0, cekil: 0, x: 0, y: 0, kx: 0, ky: 0 };
        const hedef = { x: 0, y: 0, kx: 0, ky: 0 };
        let isik = null; let kapandi = false; let sonCizim = 0; let t0 = 0;
        let elde = false; let birakti = 0; // fener kullanıcının elinde mi, en son ne zaman bıraktı
        let hazir = false; // açılış bitti
        let adYeri = [0, 0];

        const olc = () => {
            const b = bolum.getBoundingClientRect();
            const g = bolum.querySelector('.giris-gorsel').getBoundingClientRect();
            // Harfler de fenerle aydınlanır: her harf kendi yerini bilir (v2.css .isim--fener)
            const a = isim.getBoundingClientRect();
            adYeri = [a.left - b.left, a.top - b.top];
            harfEl.forEach((h) => {
                const k = h.getBoundingClientRect();
                h.style.setProperty('--lx', `${(k.left - a.left).toFixed(1)}px`);
                h.style.setProperty('--ly', `${(k.top - a.top).toFixed(1)}px`);
            });
            return { kutu: [g.left - b.left, g.top - b.top, g.width, g.height], alt: genis.matches ? [0.56, 0.73, 0.3] : [0.9, 1, 0.99], ortu: genis.matches ? 0.62 : 0 };
        };
        const kare = (t, dt) => {
            if (!isik || i.cekil >= 1) return;
            const [kx, ky, en, boy] = isik.kutu();
            const bosta = !elde && t - birakti > 1.2;
            if (bosta && hazir) {
                if (t - sonCizim < 0.03 && !i.kayiyor) return; // kendi gezerken saniyede 30 kare yeter
                if (!t0) t0 = t;
                const s = (t - t0) * 0.55;
                hedef.x = kx + en * (0.5 + 0.17 * Math.sin(s));
                hedef.y = ky + boy * (0.35 + 0.06 * Math.sin(s * 1.7 + 0.6));
            }
            const gecen = sonCizim ? Math.min(0.1, t - sonCizim) * 1000 : dt;
            sonCizim = t;
            const yaklas = 1 - Math.exp(-gecen / (elde ? 95 : 420));
            const agir = 1 - Math.exp(-gecen / 450);
            i.x += (hedef.x - i.x) * yaklas; i.y += (hedef.y - i.y) * yaklas;
            i.kx += (hedef.kx - i.kx) * agir; i.ky += (hedef.ky - i.ky) * agir;
            const r = en * (telefon ? 0.36 : 0.35);
            const guc = i.guc * (1 - i.cekil);
            isik.ciz(i.x, i.y, r, guc, i.kx, i.ky);
            if (genis.matches) {
                isim.style.setProperty('--fx', `${(i.x - adYeri[0]).toFixed(1)}px`);
                isim.style.setProperty('--fy', `${(i.y - adYeri[1]).toFixed(1)}px`);
                isim.style.setProperty('--fr', `${r.toFixed(0)}px`);
                isim.style.setProperty('--fg', `${(guc * 100).toFixed(0)}%`);
                isim.style.setProperty('--fl', `${(33 + 67 * i.cekil).toFixed(0)}%`); // kaydırırken ad tam rengine döner (parçacığa akar)
            }
        };

        const ac = contextSafe(() => {
            gsap.timeline()
                .fromTo('.isim .harf', { opacity: 0 }, { opacity: 1, duration: 0.8, stagger: 0.04, ease: 'power2.inOut', clearProps: 'opacity' }, 0.1)
                // fenerin düğmesi: iki kez kırpar, yanar
                .to(i, { guc: 0.7, duration: 0.05, ease: 'none' }, 0.75)
                .to(i, { guc: 0.08, duration: 0.09, ease: 'none' }, 0.82)
                .to(i, { guc: 1, duration: 0.16, ease: 'power2.out' }, 1.02)
                .call(() => { hazir = true; }, null, 1.25) // yandıktan sonra yüze döner
                .from('.giris-alt > *, .giris-dip > *', { y: 14, opacity: 0, duration: 0.8, stagger: 0.07, ease: 'power3.out' }, 1.5);
        });
        gsap.set('.isim .harf', { opacity: 0 });
        gsap.set(cizim, { opacity: 0 });
        fenerKur(tuval, cizim, olc).then((k) => {
            if (kapandi) { k.yokEt(); return; }
            isik = k;
            const [kx, ky, en, boy] = k.kutu();
            i.x = hedef.x = kx + en * 0.2; i.y = hedef.y = ky + boy * 0.5; // ilk anda omuz hizasında, solda
            k.ciz(i.x, i.y, 1, 0);
            isim.classList.add('isim--fener');
            document.fonts?.ready.then(() => { if (!kapandi) olc(); });
            tuval.addEventListener('webglcontextlost', () => {
                isik = null; tuval.style.display = 'none'; isim.classList.remove('isim--fener'); gsap.set(cizim, { opacity: 1 });
            });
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
        const katmanlar = [katman('.isim-satir--ust', -12), katman('.isim-satir--alt', -20)];
        const hareket = contextSafe((e) => {
            const b = bolum.getBoundingClientRect();
            elde = hazir;
            hedef.x = e.clientX - b.left; hedef.y = e.clientY - b.top;
            if (e.pointerType === 'touch') return;
            const nx = e.clientX / window.innerWidth - 0.5;
            const ny = e.clientY / window.innerHeight - 0.5;
            katmanlar.forEach((k) => { k.x(nx * k.kat); k.y(ny * k.kat * 0.5); });
            hedef.kx = nx * 12; hedef.ky = ny * 6;
        });
        const birak = () => { elde = false; birakti = gsap.ticker.time; };
        const olaylar = [['pointermove', hareket], ['pointerdown', hareket], ['pointerleave', birak], ['pointercancel', birak]];
        olaylar.forEach(([ad, is]) => bolum.addEventListener(ad, is, { passive: true }));

        // Aşağı kaydırırken ışık çekilir ve yan yazılar söner; ad parçacıklara dönüşmek üzere yerinde kalır.
        gsap.fromTo(i, { cekil: 0 }, {
            cekil: 1,
            ease: 'none',
            immediateRender: false,
            scrollTrigger: { trigger: kok.current, start: 'top top', end: '24% top', scrub: true, onUpdate: (s) => { i.kayiyor = s.progress > 0 && s.progress < 1; } },
        });
        gsap.fromTo('.giris-gorsel, .giris-isik', { opacity: 1 }, {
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
            olaylar.forEach(([ad, is]) => bolum.removeEventListener(ad, is));
        };
    }, { scope: kok });

    return (
        <section className="giris" id="basa" ref={kok} data-renk="komur">
            <div className="giris-gorsel">
                <img
                    src="/images/portre-1600.webp"
                    srcSet="/images/portre-900.webp 900w, /images/portre-1600.webp 1600w, /images/portre-2400.webp 2400w"
                    sizes="(max-width: 860px) 130vw, 109vh"
                    width="1600"
                    height="2002"
                    alt="Melih Başdemir’in portresi"
                    fetchpriority="high"
                />
            </div>
            <canvas className="giris-isik" aria-hidden="true" />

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
