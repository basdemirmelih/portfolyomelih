import React, { useEffect, useState } from 'react';
import Header from './Header';
import Hero from './Hero';
import ParticleStage from './ParticleStage';
import Seritler from './Seritler';
import About from './About';
import Calismalar from './Calismalar';
import Contact from './Contact';
import Zemin from './Zemin';
import { gsap, ScrollTrigger, kaydirici, hareketAzalt } from '../lib/anim';
import { renkYolculugu } from './renk';
import { yazilarHazir } from './acilis';
import { fareVar } from './tempo';

function App() {
    const azalt = hareketAzalt();
    const [fontlar, setFontlar] = useState(false);

    // Tekerleğin akıcı kaydırması; GSAP ile aynı saatte çalışır. Telefonda kurulmaz: orada işe yaramaz, üstelik
    // dokunma dinleyicileri tarayıcıyı her parmak hareketinde betiği beklemeye zorlar ve kaydırma takılır.
    useEffect(() => {
        if (azalt || !fareVar()) return undefined;
        let iptal = false; let lenis = null;
        const tik = (t) => lenis.raf(t * 1000);
        import('lenis').then(({ default: Lenis }) => {
            if (iptal) return;
            lenis = new Lenis({ lerp: 0.12, smoothWheel: true });
            kaydirici.lenis = lenis;
            gsap.ticker.add(tik);
            gsap.ticker.lagSmoothing(0);
        });
        return () => {
            iptal = true;
            gsap.ticker.remove(tik);
            lenis?.destroy();
            kaydirici.lenis = null;
        };
    }, [azalt]);

    // Yazı tipleri yüklenmeden ölçüm yapılmasın (isim parçacıkları yazının şeklinden örneklenir).
    useEffect(() => {
        const bitti = () => { setFontlar(true); ScrollTrigger.refresh(); };
        yazilarHazir.then(bitti);
        document.fonts?.ready.then(() => ScrollTrigger.refresh()); // yazı tipi çok geç geldiyse
    }, []);

    // Renk geçişleri kurulur ve tüm tetikleyiciler sayfa sırasına göre yeniden hesaplanır.
    useEffect(() => {
        if (!fontlar) return undefined;
        const temizle = renkYolculugu();
        ScrollTrigger.sort();
        ScrollTrigger.refresh();
        return temizle;
    }, [fontlar]);

    return (
        <>
            <Zemin />
            <div className="atmosfer" aria-hidden="true" />
            <div className="doku" aria-hidden="true" />
            <a className="atla" href="#yetkinlikler">İçeriğe geç</a>
            <Header />
            <main>
                <Hero />
                <ParticleStage fontlarHazir={fontlar} />
                <Seritler />
                <About />
                <Calismalar />
            </main>
            <Contact />
        </>
    );
}

export default App;
