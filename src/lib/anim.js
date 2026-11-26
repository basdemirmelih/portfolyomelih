import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);
// Telefonda adres çubuğu açılıp kapanınca ekran yüksekliği değişir. Bunu yeniden boyutlanma sayıp
// her şeyi yeniden hesaplamak sabitlenen bölümü zıplatıyordu; yalnızca gerçek boyut değişimleri sayılır.
ScrollTrigger.config({ ignoreMobileResize: true });

// Lenis örneği App içinde kurulur; menü ve "başa dön" buradan erişir.
// programli: menü bağlantısıyla yapılan kaydırma sürerken true (kaydırma kilidi bunu yakalamaz).
export const kaydirici = { lenis: null, programli: false };

export const hareketAzalt = () =>
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function git(hedef) {
    const el = typeof hedef === 'string' ? document.querySelector(hedef) : hedef;
    if (kaydirici.lenis) {
        kaydirici.programli = true;
        // lock: yolda gelen tekerlek/dokunmatik yüzey hareketi (ör. önceki kaydırmanın ataleti) menü
        // kaydırmasını yarıda kesmesin. force: sembol sahnesinin kaydırma kilidi sürerken de çalışsın.
        clearTimeout(kaydirici.bayrakZaman);
        kaydirici.lenis.scrollTo(el ?? 0, {
            duration: 1.4,
            lock: true,
            force: true,
            onComplete: () => { kaydirici.programli = false; },
        });
        // Bir aksilik olursa bayrak takılı kalmasın (süreden belirgin uzun: yol bitmeden düşmesin)
        kaydirici.bayrakZaman = setTimeout(() => { kaydirici.programli = false; }, 2400);
    }
    else if (el) el.scrollIntoView({ behavior: hareketAzalt() ? 'auto' : 'smooth' });
    else window.scrollTo(0, 0);
}

export { gsap, ScrollTrigger, useGSAP };
