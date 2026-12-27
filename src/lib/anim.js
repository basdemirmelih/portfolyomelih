import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);
// Telefonda adres çubuğu açılıp kapanınca ekran yüksekliği değişir. Bunu yeniden boyutlanma sayıp
// her şeyi yeniden hesaplamak sabitlenen bölümü zıplatıyordu; yalnızca gerçek boyut değişimleri sayılır.
ScrollTrigger.config({ ignoreMobileResize: true });

// Lenis örneği App içinde kurulur; menü ve "başa dön" buradan erişir.
// programli: menü bağlantısıyla yapılan kaydırma sürerken true (kaydırma kilidi bunu yakalamaz).
// sahne: Yetenekler'in durakları (ParticleStage kurar, duraklar.js kullanır).
// kilitli(): bilgisayarda Yetenekler'in kilidi bir alana gidiyor mu. sarmal: sayfayı şu an duraklar.js sürüyor.
export const kaydirici = { lenis: null, programli: false, sahne: null, kilitli: () => false, sarmal: false };

export const hareketAzalt = () =>
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Menüyle varılan yerde sayfa sabit kalsın. Lenis'in kilidi yol bitince açılıyor; o sırada hâlâ gelen
// tekerlek/trackpad ataleti sayfayı hedeften uzağa itiyordu ("yarım kalıyor"). Yol boyunca ve ardından
// atalet bitene kadar tekerlek olayları yutulur. Atalet hep küçülür: olaylar kesilince ya da yeniden
// güçlenince ziyaretçi bilerek kaydırıyor demektir ve kaydırma hemen geri verilir.
let varis = 0; // 0: kapalı, Infinity: yolda, sayı: varış anı
let sonTeker = 0;
let sonGuc = 0;
if (typeof window !== 'undefined') {
    window.addEventListener('wheel', (e) => {
        if (!varis) return;
        const t = performance.now();
        const guc = Math.abs(e.deltaY);
        const yeniHareket = t - sonTeker > 180 || guc > sonGuc * 1.4 + 4;
        sonTeker = t;
        sonGuc = guc;
        const gecen = t - varis; // yoldayken eksi sonsuz
        if ((gecen > 350 && yeniHareket) || gecen > 2500) { varis = 0; return; }
        e.preventDefault();
        e.stopImmediatePropagation();
    }, { passive: false, capture: true });
}

export function git(hedef) {
    let el = typeof hedef === 'string' ? document.querySelector(hedef) : hedef;
    // Ekrana sabitlenmiş bölüm "zaten buradasın" der; başı, yerini tutan sarmalayıcıdır
    el = el?.closest?.('.pin-spacer') || el;
    if (kaydirici.lenis) {
        kaydirici.programli = true;
        varis = Infinity;
        // lock: yolda gelen tekerlek/dokunmatik yüzey hareketi (ör. önceki kaydırmanın ataleti) menü
        // kaydırmasını yarıda kesmesin. force: sembol sahnesinin kaydırma kilidi sürerken de çalışsın.
        clearTimeout(kaydirici.bayrakZaman);
        kaydirici.lenis.scrollTo(el ?? 0, {
            duration: 1.4,
            lock: true,
            force: true,
            onComplete: () => { kaydirici.programli = false; varis = performance.now(); },
        });
        // Bir aksilik olursa bayrak takılı kalmasın (süreden belirgin uzun: yol bitmeden düşmesin)
        kaydirici.bayrakZaman = setTimeout(() => {
            kaydirici.programli = false;
            if (varis === Infinity) varis = 0;
        }, 2400);
    }
    else if (el) el.scrollIntoView({ behavior: hareketAzalt() ? 'auto' : 'smooth' });
    else window.scrollTo(0, 0);
}

export { gsap, ScrollTrigger, useGSAP };
