import React, { useEffect, useRef, useState } from 'react';
import { ScrollTrigger, gsap, hareketAzalt, kaydirici } from '../lib/anim';
import { useBelir } from '../lib/belir';
import Izgara from './Izgara';
import { telefon } from './tempo';

// İlk üçü çalışma (açık renkli geçiş kartı), son üçü başarı (koyu kart).
// Arka yüz kartın boyuna göre yazıldı: kısa bir cümle, en fazla üç etiket, bir bağlantı.
const KARTLAR = [
    {
        id: 'CTI', tur: 'calisma', ust: 'Staj', buyuk: '40', buyukAlt: 'iş günü',
        baslik: 'CoreSynapseAI', rol: 'Cyber Threat Intelligence stajyeri', tarih: 'Tem–Eyl 2026',
        metin: 'OSINT ve dark web kaynaklarından tehdit aktörlerini araştırdım; IOC’leri MITRE ATT&CK ile analiz edip raporladım.',
        etiketler: ['OSINT', 'IOC', 'ATT&CK'],
    },
    {
        id: 'CTF', tur: 'basari', ust: 'Yarışma', buyuk: 'Final', buyukAlt: '',
        baslik: 'Siber Vatan', rol: 'CTF Türkiye finalisti', tarih: 'Eğitim ve yarışma',
        metin: 'Siber Vatan programında CTF yarı finalini geçip Türkiye finaline kaldım.',
        etiketler: ['CTF'],
    },
    {
        id: 'OYUN', tur: 'calisma', ust: 'GameJam', buyuk: '3.', buyukAlt: 'derece',
        baslik: '3D yarış oyunu', rol: 'Balıkesir Teknokent GameJam', tarih: 'Unity, C#',
        metin: 'Kısıtlı sürede ekiple geliştirdiğimiz, üçüncülük alan 3D araba oyunu.',
        etiketler: ['Unity', 'C#', 'Takım'],
    },
    {
        id: 'LAB', tur: 'calisma', ust: 'Laboratuvar', buyuk: 'LAB', buyukAlt: '',
        baslik: 'Siber güvenlik laboratuvarı', rol: 'Zafiyet analizi ve sızma testi', tarih: 'Sürüyor',
        metin: 'Laboratuvar makinelerinde keşiften yetki yükseltmeye uçtan uca zafiyet analizi.',
        etiketler: ['Nmap', 'Wireshark', 'Metasploit'],
    },
    {
        id: 'HACK', tur: 'basari', ust: 'Hackathon', buyuk: '1.', buyukAlt: 'derece',
        baslik: 'TREX × Uludağ Üni.', rol: 'Yapay Zekâ Hackathonu', tarih: 'Takım çalışması',
        metin: 'TREX ve Uludağ Üniversitesi’nin hackathonunda ekibimle birinci olduk.',
        etiketler: ['Yapay zekâ', 'Takım'],
    },
    {
        id: 'EGT', tur: 'basari', ust: 'Eğitim', buyuk: 'Belge', buyukAlt: '',
        baslik: 'Siber güvenlik', rol: 'Balıkesir Büyükşehir Belediyesi', tarih: 'Tamamlandı',
        metin: 'Teknoloji Eğitim Merkezi’ndeki siber güvenlik eğitimini tamamladım.',
        etiketler: ['Sertifika'],
    },
];

// Sağ üst köşe: kartın çevrilebildiğini gösterir
const Cevir = () => (
    <svg className="rozet-cevir" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 11a8 8 0 0 0-14.5-3.5L4 9" /><path d="M4 4.5V9h4.5" />
        <path d="M4 13a8 8 0 0 0 14.5 3.5L20 15" /><path d="M20 19.5V15h-4.5" />
    </svg>
);

const Rozet = ({ k, cevrik, olaylar }) => (
    <div
        className={`rozet rozet--${k.tur} ${cevrik ? 'rozet--cevrik' : ''}`}
        role="button"
        tabIndex={0}
        aria-pressed={cevrik}
        aria-label={`${k.baslik}, ${k.rol}. Ayrıntılar için çevir.`}
        {...olaylar}
    >
        <div className="rozet-ic">
            <div className="rozet-yuz rozet-on" aria-hidden={cevrik}>
                <span className="rozet-yuva" />
                <p className="rozet-ust"><span>{k.ust}</span><Cevir /></p>
                <p className="rozet-buyuk">{k.buyuk}{k.buyukAlt && <small>{k.buyukAlt}</small>}</p>
                <p className="rozet-baslik">{k.baslik}</p>
                <p className="rozet-rol">{k.rol}</p>
                <span className="rozet-holo" />
                <div className="rozet-dip">
                    <em>{k.tarih}</em>
                </div>
            </div>
            <div className="rozet-yuz rozet-arka" aria-hidden={!cevrik}>
                <span className="rozet-yuva" />
                <p className="rozet-ust"><span>{k.ust}</span><Cevir /></p>
                <p className="rozet-arka-baslik">{k.baslik}</p>
                <p className="rozet-metin">{k.metin}</p>
                <div className="rozet-arka-dip">
                    <ul className="rozet-etiketler">{k.etiketler.map((e) => <li key={e}>{e}</li>)}</ul>
                    {k.link && (
                        <a
                            className="rozet-link"
                            href={k.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            tabIndex={cevrik ? 0 : -1}
                            onClick={(e) => e.stopPropagation()}
                        >
                            {k.linkMetni} ↗
                        </a>
                    )}
                </div>
            </div>
        </div>
    </div>
);

// Kartlar bir raya iple asılı. Hepsi tek bir sarkaç/yay fiziğine uyar:
// iniş (sırayla, soldan sağa), kaydırma hızıyla aynı yöne sallanma, imlece doğru hafif eğilme.
// Fareyle üzerine gelince kart kendiliğinden döner; dokunmatikte dokununca döner.
const Calismalar = () => {
    const kok = useRef(null);
    const askilar = useRef([]);
    const durum = useRef(KARTLAR.map(() => ({ aci: 0, w: 0, hedefAci: 0, y: -900, vy: 0, indi: false })));
    const [cevrik, setCevrik] = useState(() => KARTLAR.map(() => false));
    const azalt = hareketAzalt();
    useBelir(kok);

    useEffect(() => {
        const d0 = durum.current;
        // Telefonda (dokunmatik/dar ekran) kartlar düşmez ve sallanmaz: yerlerinde sabit asılı durur.
        // Kaydırma sırasında her karede dönüşüm yazmak hem kasma yapıyordu hem de yana kaydırmayı bozuyordu.
        const sabit = azalt || window.matchMedia('(pointer: coarse), (max-width: 860px)').matches;
        if (sabit) {
            d0.forEach((d, i) => {
                d.y = 0; d.indi = true;
                const el = askilar.current[i];
                if (el) { el.style.transform = ''; el.style.opacity = '1'; }
            });
            return undefined;
        }

        let gorunur = false;
        const gozlemci = new IntersectionObserver(([g]) => { gorunur = g.isIntersecting; }, { rootMargin: '200px' });
        gozlemci.observe(kok.current);

        const st = azalt ? null : ScrollTrigger.create({
            trigger: kok.current.querySelector('.askilar'),
            start: 'top 75%',
            once: true,
            onEnter: () => {
                d0.forEach((d, i) => {
                    gsap.delayedCall(0.1 + i * 0.11, () => { d.indi = true; d.w = 26; });
                });
            },
        });

        // Hepsi durulunca karede hiçbir şey yazılmaz (gereksiz stil güncellemesi olmaz).
        const son = d0.map(() => '');
        const tik = (_t, dtMs) => {
            if (!gorunur) return;
            const dt = Math.min(dtMs / 1000, 1 / 30);
            const hiz = kaydirici.lenis ? kaydirici.lenis.velocity : 0;
            d0.forEach((d, i) => {
                const el = askilar.current[i];
                if (!el) return;
                if (!azalt) {
                    // Sarkaç: hedef açıya yayla çekilir, sönümlenir; kaydırma hızı aynı yönde, sınırlı tork verir.
                    const itme = Math.max(-45, Math.min(45, hiz)) * 9;
                    const tork = -95 * (d.aci - d.hedefAci) - 5.5 * d.w + itme;
                    d.w += tork * dt;
                    d.aci += d.w * dt;
                    if (Math.abs(d.aci) > 14) { d.aci = Math.sign(d.aci) * 14; d.w *= -0.3; }
                    // İniş: yukarıdan yayla gelip hafifçe esneyerek oturur.
                    const hedefY = d.indi ? 0 : -900;
                    d.vy += (150 * (hedefY - d.y) - 13 * d.vy) * dt;
                    d.y += d.vy * dt;
                }
                const tr = `translate3d(0, ${d.y.toFixed(1)}px, 0) rotate(${d.aci.toFixed(2)}deg)`;
                if (tr !== son[i]) {
                    el.style.transform = tr;
                    el.style.opacity = d.indi ? '1' : '0';
                    son[i] = tr;
                }
            });
        };
        gsap.ticker.add(tik);

        return () => {
            gsap.ticker.remove(tik);
            gozlemci.disconnect();
            st?.kill();
        };
    }, [azalt]);

    // Telefonda bölüm ekrana yapışıktır: aşağı kaydırdıkça iki sıra birlikte yana kayar, son kartlardan sonra sayfa
    // devam eder. Yana kaydırmak da aynı yolu yürütür (v2.css: "Telefon: kart yolu"). İki sıra ekrana sığmıyorsa
    // içerik kayarken taşan kadar yukarı çıkar, alttaki kartlar da tam görünür.
    useEffect(() => {
        if (azalt || !telefon()) return undefined;
        const hedef = kok.current.querySelector('.cal-hedef');
        const serit = kok.current.querySelector('.askilar');
        const icerik = serit.parentElement; const sahne = icerik.parentElement;
        let yan = 0; let tasma = 0; let yol = 0; let son = -1; // yan: kartların kaydığı, yol: bunun için kaydırılan
        const kaydir = () => {
            const p = telefon() ? Math.max(0, Math.min(yol, -hedef.getBoundingClientRect().top)) : 0;
            if (p === son) return;
            son = p;
            const t = yol ? p / yol : 0;
            serit.style.transform = t ? `translate3d(${-yan * t}px, 0, 0)` : '';
            icerik.style.transform = t ? `translate3d(0, ${-tasma * t}px, 0)` : '';
        };
        const olc = () => {
            const dolgu = parseFloat(getComputedStyle(sahne).paddingBottom) || 0;
            yan = Math.max(0, serit.offsetWidth - icerik.clientWidth);
            tasma = Math.max(0, icerik.offsetTop + icerik.offsetHeight + dolgu - sahne.clientHeight);
            yol = Math.round(Math.max(yan, tasma) * 1.5);
            kaydirici.kartYolu = yol;
            kok.current.style.setProperty('--kart-yolu', `${yol}px`);
            son = -1; kaydir();
        };

        let d = null; let raf = 0;
        const git = (y) => { // yalnızca kartların yolu içinde
            const bas = hedef.getBoundingClientRect().top + window.scrollY;
            window.scrollTo({ top: Math.max(bas, Math.min(bas + yol, y)), behavior: 'instant' });
        };
        const dur = () => { cancelAnimationFrame(raf); raf = 0; };
        const basla = (e) => {
            const p = e.touches[0];
            d = e.touches.length > 1 || !telefon() ? null : { x: p.clientX, y: p.clientY, bas: window.scrollY, yatay: null, iz: [] };
        };
        const oynat = (e) => {
            if (!d) return;
            const p = e.touches[0]; const dx = p.clientX - d.x; const dy = p.clientY - d.y;
            if (d.yatay === null) {
                if (Math.max(Math.abs(dx), Math.abs(dy)) <= 5) return;
                d.yatay = Math.abs(dx) > Math.abs(dy);
                d.x = p.clientX; d.bas = window.scrollY;
            }
            if (!d.yatay) { d = null; return; }
            d.iz.push([e.timeStamp, p.clientX]);
            while (d.iz.length > 2 && e.timeStamp - d.iz[0][0] > 90) d.iz.shift();
            if (yan) git(d.bas - (p.clientX - d.x) * (yol / yan));
        };
        const birak = (e) => {
            const b = d; d = null;
            if (!b?.yatay || !yan || b.iz.length < 2) return;
            const [ta, xa] = b.iz[0]; const [tb, xb] = b.iz[b.iz.length - 1];
            let hiz = e.timeStamp - tb > 80 || tb === ta ? 0 : Math.max(-3, Math.min(3, (xa - xb) / (tb - ta))) * (yol / yan);
            let y = window.scrollY; let once = performance.now();
            const adim = (t) => {
                const dt = Math.max(1, Math.min(50, t - once)); once = t;
                hiz *= Math.exp(-dt / 325); y += hiz * dt; git(y);
                raf = Math.abs(hiz) > 0.02 ? requestAnimationFrame(adim) : 0;
            };
            if (Math.abs(hiz) > 0.05) raf = requestAnimationFrame(adim);
        };
        const ro = new ResizeObserver(olc);
        ro.observe(serit); ro.observe(icerik); ro.observe(sahne);
        olc();
        window.addEventListener('scroll', kaydir, { passive: true });
        window.addEventListener('touchstart', dur, { passive: true });
        serit.addEventListener('touchstart', basla, { passive: true });
        serit.addEventListener('touchmove', oynat, { passive: true });
        serit.addEventListener('touchend', birak, { passive: true });
        serit.addEventListener('touchcancel', birak, { passive: true });
        return () => {
            dur(); ro.disconnect(); serit.style.transform = ''; icerik.style.transform = ''; kaydirici.kartYolu = 0;
            window.removeEventListener('scroll', kaydir);
            window.removeEventListener('touchstart', dur);
            serit.removeEventListener('touchstart', basla);
            serit.removeEventListener('touchmove', oynat);
            serit.removeEventListener('touchend', birak);
            serit.removeEventListener('touchcancel', birak);
        };
    }, [azalt]);

    const ayarla = (i, deger) => setCevrik((c) => (c[i] === deger ? c : c.map((v, j) => (j === i ? deger : v))));

    // Her kart yalnızca kendi imleç olaylarını dinler (tüm kartları her harekette ölçmek gerekmez).
    // Olaylar dönmeyen askı kutusunda dinlenir: kart dönerken bir an incelir ve imleç
    // "karttan çıkmış" sayılırsa geri dönüp titrerdi.
    const rozetEl = (e) => e.currentTarget.querySelector('.rozet');
    // Fareyle üzerine gelme yalnızca gerçekten fare kullanılan cihazlarda; dokunmatikte kart yalnızca
    // dokununca döner. (Bazı telefon tarayıcıları dokunuşu "fare" olarak bildirdiği için olay türüne
    // değil, cihazın kendisine bakılır.)
    const fareli = typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const askiOlaylari = (i) => ({
        onPointerEnter: () => { if (fareli) ayarla(i, true); },
        onPointerLeave: (e) => {
            const r = rozetEl(e);
            durum.current[i].hedefAci = 0;
            r.style.setProperty('--ry', '0deg');
            r.style.setProperty('--rx', '0deg');
            r.classList.remove('rozet--egik');
            if (fareli) ayarla(i, false);
        },
        onPointerMove: (e) => {
            if (!fareli || azalt) return;
            const el = rozetEl(e);
            const r = e.currentTarget.getBoundingClientRect();
            const px = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
            const py = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
            durum.current[i].hedefAci = (px - 0.5) * -7;
            el.style.setProperty('--ry', `${((px - 0.5) * 14).toFixed(2)}deg`);
            el.style.setProperty('--rx', `${((0.5 - py) * 8).toFixed(2)}deg`);
            el.style.setProperty('--hx', `${(px * 100).toFixed(1)}%`);
            el.classList.add('rozet--egik');
        },
    });
    const rozetOlaylari = (i) => ({
        // Dokunmatik ve klavye: dokununca / Enter ile çevrilir
        onClick: () => { if (!fareli) setCevrik((c) => c.map((v, j) => (j === i ? !v : v))); },
        onKeyDown: (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setCevrik((c) => c.map((v, j) => (j === i ? !v : v)));
            }
        },
    });

    const sira = (bas, son) => (
        <div className="askilar-sira">
            <span className="ray" aria-hidden="true" data-belir />
            <ul>
                {KARTLAR.slice(bas, son).map((k, j) => {
                    const i = bas + j;
                    return (
                        <li className="aski" key={k.id} ref={(el) => { askilar.current[i] = el; }} {...askiOlaylari(i)}>
                            <span className="aski-ip" aria-hidden="true" />
                            <span className="aski-klips" aria-hidden="true" />
                            <Rozet k={k} cevrik={cevrik[i]} olaylar={rozetOlaylari(i)} />
                        </li>
                    );
                })}
            </ul>
        </div>
    );

    return (
        <section className="calismalar" ref={kok} data-renk="gece" aria-labelledby="calismalar-baslik">
            <div className="cal-hedef" id="calismalar" />
            <div className="cal-sahne">
                <Izgara />
                <div className="cal-ic">
                    <div className="calismalar-ust">
                        <h2 id="calismalar-baslik" className="genis-baslik" data-belir>
                            <span className="baslik-satir"><span>Çalışmalar</span></span>
                            <span className="baslik-satir genis-baslik-ince"><span>ve başarılar</span></span>
                        </h2>
                        <p className="calismalar-giris belir" data-belir>
                            Staj, laboratuvar ve yarışmalardan kanıtlar. Ayrıntısını görmek için bir kartın üzerine gelin ya da dokunun.
                        </p>
                    </div>
                    <div className="askilar">
                        {sira(0, 3)}
                        {sira(3, 6)}
                    </div>
                </div>
            </div>
        </section>
    );
};

export default Calismalar;
