import { useEffect } from 'react';
import { hareketAzalt } from './anim';

// Bölüm içeriği ekrana girince belirir. JS yalnızca .belirdi sınıfını ekler; hareketin kendisi CSS
// geçişidir (v2.css, "Beliriş"). ScrollTrigger yerine IntersectionObserver: üstteki sabitlenen bölüm
// sonradan uzadığı için ScrollTrigger konumları açılışta yanlış olabiliyor ve animasyon erken oynuyordu.
export function useBelir(kok, acildi) {
    useEffect(() => {
        const gozlemci = new IntersectionObserver((girdiler) => {
            girdiler.forEach((g) => {
                // Menüyle üzerinden atlanan öğeler de açılır; geri dönünce boş kalmazlar.
                const gecildi = g.boundingClientRect.bottom < 0;
                if (!g.isIntersecting && !gecildi) return;
                g.target.classList.add('belirdi');
                gozlemci.unobserve(g.target);
                if (g.isIntersecting) acildi?.(g.target);
            });
        }, { rootMargin: '0px 0px -8% 0px' });
        kok.current.querySelectorAll('[data-belir]').forEach((el) => gozlemci.observe(el));
        return () => gozlemci.disconnect();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
}

// Küçük mono etiketler şifresi çözülür gibi soldan sağa yerine oturur.
const HARFLER = 'ABCDEF0123456789#/<>*+';
const suren = new WeakMap();
export function desifre(el, sure = 650) {
    const dugum = el?.firstChild;
    if (!dugum || dugum.nodeType !== 3 || hareketAzalt()) return;
    const onceki = suren.get(el);
    if (onceki) cancelAnimationFrame(onceki.raf);
    const kayit = { metin: onceki ? onceki.metin : dugum.nodeValue, raf: 0 };
    suren.set(el, kayit);
    const { metin } = kayit;
    const bas = performance.now();
    let son = 0;
    const kare = (t) => {
        const p = Math.min(1, Math.max(0, (t - bas) / sure));
        if (p >= 1) { dugum.nodeValue = metin; suren.delete(el); return; }
        if (t - son > 38) {
            son = t;
            const acik = Math.floor(p * metin.length);
            dugum.nodeValue = [...metin].map((h, i) => (
                i < acik || h === ' ' ? h : HARFLER[(Math.random() * HARFLER.length) | 0]
            )).join('');
        }
        kayit.raf = requestAnimationFrame(kare);
    };
    kayit.raf = requestAnimationFrame(kare);
}
