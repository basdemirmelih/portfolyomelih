import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);
// Telefonda adres çubuğu açılıp kapanınca ekran yüksekliği değişir. Bunu yeniden boyutlanma sayıp
// her şeyi yeniden hesaplamak sabitlenen bölümü zıplatıyordu; yalnızca gerçek boyut değişimleri sayılır.
ScrollTrigger.config({ ignoreMobileResize: true });

// lenis: tekerleğin akıcı kaydırması, yalnızca bilgisayarda (App.js kurar); telefonda hep null.
// programli: menü bağlantısıyla yapılan kaydırma sürerken true.
// sahne: Yetenekler'in durakları (ParticleStage kurar, duraklar.js kullanır).
// kartlar(0..1): telefonda Çalışmalar'ın kartlarını yana kaydırır, kartYolu: en çok kaç piksel (Calismalar.js kurar).
// menuBitti: menü hareketi bitince çağrılır (duraklar.js).
// suruluyor: duraklar.js bir hareket yürütüyor; süs çizimleri o sırada bekler.
export const kaydirici = { lenis: null, programli: false, sahne: null, menuBitti: null, kartlar: null, kartOrani: 0, kartYolu: 0, suruluyor: false };

export const hareketAzalt = () =>
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Menüyle varılan yerde sayfa sabit kalsın: yol boyunca hâlâ gelen tekerlek/trackpad ataleti sayfayı hedeften
// uzağa itiyordu ("yarım kalıyor"). Yol boyunca ve ardından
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

// Menü bağlantıları: hedefe tek, akıcı bir hareketle gider. Telefonda parmak değince olduğu yerde bırakır.
const GIT_SURE = 1300; // ms
let gitRaf = 0;
const gitBitir = (sonVaris) => {
    cancelAnimationFrame(gitRaf); gitRaf = 0;
    kaydirici.programli = false; varis = sonVaris;
    kaydirici.menuBitti?.();
};
if (typeof window !== 'undefined') window.addEventListener('touchstart', () => { if (gitRaf) gitBitir(0); }, { passive: true, capture: true });

export function git(hedef) {
    const el = typeof hedef === 'string' ? document.querySelector(hedef) : hedef;
    const yer = () => Math.min(
        Math.round(typeof el === 'number' ? el : (el?.getBoundingClientRect().top ?? 0) + window.scrollY),
        document.documentElement.scrollHeight - window.innerHeight,
    );
    const kaydir = (y) => window.scrollTo({ top: y, behavior: 'instant' });
    if (hareketAzalt()) { kaydir(yer()); return; }
    cancelAnimationFrame(gitRaf);
    const { lenis } = kaydirici;
    if (lenis?.isScrolling === 'smooth') lenis.scrollTo(window.scrollY, { immediate: true, force: true });
    kaydirici.programli = true; varis = Infinity;
    const y0 = window.scrollY; const y1 = yer();
    let bas = 0;
    const kare = (t) => {
        bas = bas || t;
        const p = Math.min(1, (t - bas) / GIT_SURE);
        if (p >= 1) { kaydir(yer()); gitBitir(performance.now()); return; }
        kaydir(y0 + (y1 - y0) * (p < 0.5 ? 8 * p ** 4 : 1 - ((2 - 2 * p) ** 4) / 2));
        gitRaf = requestAnimationFrame(kare);
    };
    gitRaf = requestAnimationFrame(kare);
}

export { gsap, ScrollTrigger, useGSAP };
