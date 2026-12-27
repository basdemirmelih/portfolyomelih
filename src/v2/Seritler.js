import React, { useRef } from 'react';
import { gsap, useGSAP, ScrollTrigger, hareketAzalt } from '../lib/anim';

// Araç duvarı: ekranı kaplayan, ters yönlerde akan satırlar. Dolu satırlar yazılım, çizgili satırlar güvenlik.
// Hakkımda'nın bıçakları bu duvarın üstüne kapanır: duvar o sırada ekranda sabit durur (sticky) ve açıklığın
// içinde hafifçe uzaklaşır.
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
const KOPYA = dar ? 2 : 3; // satır, bir kopya boyu kayınca başa döner; kalan kopyalar ekranı doldurur
const HIZ = dar ? 34 : 60; // px/sn

const Seritler = () => {
    const kok = useRef(null);

    useGSAP(() => {
        if (hareketAzalt()) return undefined;
        const duvar = kok.current.querySelector('.duvar');
        const satirlar = gsap.utils.toArray('.serit');
        const son = -100 / KOPYA;
        const sureler = gsap.utils.toArray('.serit-ic').map((el) => Math.max(8, el.offsetWidth / KOPYA / HIZ));

        // Telefon: akışı tarayıcının kendi animasyonu yürütür (ekran kartında, sayfanın işinden bağımsız). Her karede
        // betik çalışmaz; hızlanma, yatma ve uzaklaşma yoktur, bunlar sekiz satırı her karede yeniden işletiyordu.
        if (window.matchMedia('(pointer: coarse)').matches && Element.prototype.animate) {
            const uclar = ['translate3d(0, 0, 0)', `translate3d(${son}%, 0, 0)`];
            const akan = gsap.utils.toArray('.serit-ic').map((el, i) => el.animate(
                { transform: i % 2 ? [...uclar].reverse() : uclar },
                { duration: sureler[i] * 1000, iterations: Infinity },
            ));
            akan.forEach((a) => a.pause());
            const io = new IntersectionObserver(([g]) => akan.forEach((a) => (g.isIntersecting ? a.play() : a.pause())));
            io.observe(kok.current.querySelector('.seritler-sahne'));
            return () => { io.disconnect(); akan.forEach((a) => a.cancel()); };
        }

        const akislar = gsap.utils.toArray('.serit-ic').map((el, i) => {
            return gsap.fromTo(el, { xPercent: i % 2 ? son : 0 }, { xPercent: i % 2 ? 0 : son, duration: sureler[i], ease: 'none', repeat: -1, paused: true });
        });
        // Kaydırma hızı tek bir hedef değere yazılır; her karede yumuşakça ona yaklaşılır.
        let yon = 1; let hedef = 1; let simdiki = 1;
        let gorunur = false; let sonEgim = 0;
        const st = ScrollTrigger.create({
            trigger: kok.current,
            start: 'top bottom',
            end: 'bottom bottom', // bıçaklar kapandı: duvar görünmüyor, satırlar durur
            onToggle: (self) => { gorunur = self.isActive; akislar.forEach((a) => a.paused(!gorunur)); },
            onUpdate: (self) => {
                yon = self.direction;
                hedef = (1 + Math.min(Math.abs(self.getVelocity()) / 420, 3)) * yon;
                // İlk yarı: duvar ekrana gelir. İkinci yarı: bıçaklar kapanırken uzaklaşır.
                const p = Math.max(0, self.progress * 2 - 1);
                duvar.style.transform = p > 0 ? `scale(${(1 - 0.3 * p).toFixed(4)})` : '';
            },
        });
        const tik = () => {
            if (!gorunur) return;
            hedef += (yon - hedef) * 0.04; // hız zamanla normale döner
            simdiki += (hedef - simdiki) * 0.1;
            akislar.forEach((a) => a.timeScale(simdiki));
            // Hız arttıkça yazı akış yönüne yatar, yavaşlayınca doğrulur
            const egim = Math.round((simdiki - yon) * -20) / 10;
            if (egim !== sonEgim) {
                sonEgim = egim;
                satirlar.forEach((el, i) => { el.style.transform = egim ? `skewX(${i % 2 ? -egim : egim}deg)` : ''; });
            }
        };
        gsap.ticker.add(tik);
        return () => { st.kill(); gsap.ticker.remove(tik); };
    }, { scope: kok });

    return (
        <section className="seritler" ref={kok} data-renk="sis" aria-labelledby="araclar-baslik">
            <div className="seritler-sahne">
                <h2 id="araclar-baslik" className="bolum-etiket seritler-etiket">
                    <span aria-hidden="true">M.B./ </span><span>Araçlar</span>
                </h2>
                <div className="duvar" aria-hidden="true">
                    {SATIRLAR.map((ogeler, i) => (
                        <div className={`serit ${i % 2 ? 'serit--cizgili' : ''}`} key={ogeler[0]}>
                            <div className="serit-ic">
                                {Array.from({ length: KOPYA }, (_, k) => (
                                    <span className="serit-grup" key={k}>
                                        {ogeler.map((o) => <span key={o}>{o}<i>/</i></span>)}
                                    </span>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
                <p className="sr-only">Kullandığım araçlar: {SATIRLAR.flat().join(', ')}.</p>
            </div>
        </section>
    );
};

export default Seritler;
