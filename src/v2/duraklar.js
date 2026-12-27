import { kaydirici } from '../lib/anim';

// Telefonda Hakkımda: bir parmak hareketi = bir durak. Sahne parmağı birebir izler, bırakınca gidilen
// yöndeki durağa yumuşakça süzülür; ne kadar hızlı kaydırılırsa kaydırılsın durak atlanmaz.
// (Tarayıcının scroll-snap özelliği hızlı kaydırmada durağı geçip geri dönüyordu.)
// sahne: ekrana yapışan öğe. duraklar: bölümün başından sahne boyu cinsinden; ilki üstteki sayfanın
// sonu, sonuncusu alttaki sayfanın başı. Bölümün dışında kaydırma tamamen tarayıcınındır.
export function duraklariKur(bolum, sahne, duraklar) {
    const ILK = duraklar[0]; const SON = duraklar[duraklar.length - 1];
    let boy = 1; let bas = 0;
    const olc = () => { boy = sahne.offsetHeight || 1; bas = bolum.getBoundingClientRect().top + window.scrollY; };
    const yer = () => (window.scrollY - bas) / boy;
    const git = (v) => window.scrollTo({ top: bas + v * boy, behavior: 'instant' });
    const sonraki = (v, yon) => (yon > 0
        ? duraklar.find((d) => d > v + 0.01) ?? SON
        : [...duraklar].reverse().find((d) => d < v - 0.01) ?? ILK);
    const durakta = (v) => duraklar.find((d) => Math.abs(d - v) < 0.02);

    let raf = 0; let hedef = null;
    const dur = () => { cancelAnimationFrame(raf); raf = 0; hedef = null; };
    // Kritik sönümlü yay: parmağın hızıyla başlar, hedefi aşmadan yavaşlayarak oturur
    const suzul = (h, hiz0) => {
        dur(); hedef = h;
        const w = 5.6;
        let x = yer() - h; let v = hiz0; let t0 = 0;
        // Hız hedefi aştırmasın
        const sinir = w * Math.abs(x);
        v = Math.max(-sinir, Math.min(sinir, v));
        const kare = (t) => {
            const dt = t0 ? Math.min(0.05, (t - t0) / 1000) : 1 / 60; t0 = t;
            const e = Math.exp(-w * dt); const c = v + w * x;
            const yx = (x + c * dt) * e; v = (v - w * c * dt) * e; x = yx;
            if (Math.abs(x) * boy < 0.6) { git(h); dur(); return; }
            git(h + x);
            raf = requestAnimationFrame(kare);
        };
        raf = requestAnimationFrame(kare);
    };

    let d = null; // süren dokunuş: { x0, y0, konum0, kok, sahip, iz }
    const basla = (e) => {
        if (e.touches.length > 1 || kaydirici.programli || e.target.closest?.('header')) { d = null; return; }
        olc();
        const v = yer();
        const p = e.touches[0];
        const suzuluyordu = hedef;
        dur();
        d = { x0: p.clientX, y0: p.clientY, konum0: v, sahip: null, iz: [[e.timeStamp, p.clientY]], suzuluyordu };
    };
    const oynat = (e) => {
        if (!d) return;
        if (e.touches.length > 1) { d = null; return; }
        const p = e.touches[0]; const dy = d.y0 - p.clientY;
        if (d.sahip === null) {
            const dx = Math.abs(p.clientX - d.x0);
            if (Math.max(dx, Math.abs(dy)) < 3) { if (d.suzuluyordu !== null && e.cancelable) e.preventDefault(); return; }
            const icinde = d.konum0 > ILK + 0.02 && d.konum0 < SON - 0.02;
            d.sahip = icinde && e.cancelable && Math.abs(dy) >= dx;
            d.y0 = p.clientY; // eşik kadar zıplama olmasın
            if (d.sahip) {
                // Bir harekette en çok komşu durağa kadar
                const v = d.konum0; const k = durakta(v) ?? v;
                d.kok = k; d.alt = sonraki(k, -1); d.ust = sonraki(k, 1);
                e.preventDefault();
            }
            return;
        }
        if (!d.sahip) return;
        if (e.cancelable) e.preventDefault();
        d.iz.push([e.timeStamp, p.clientY]); if (d.iz.length > 6) d.iz.shift();
        git(Math.max(d.alt, Math.min(d.ust, d.konum0 + (d.y0 - p.clientY) / boy)));
    };
    const birak = (e) => {
        if (e.touches.length) return;
        const s = d; d = null;
        if (!s) return;
        if (!s.sahip) {
            if (s.sahip === null && s.suzuluyordu !== null) suzul(s.suzuluyordu, 0); // süzülürken yalnızca dokunuldu
            // Dışarıdan parmakla girilip arada bırakıldı: gidilen yöndeki durağa otur
            const v = yer(); const yol = v - s.konum0;
            if (s.sahip === false && Math.abs(yol) > 0.02 && v > ILK + 0.06 && v < SON - 0.06 && durakta(v) === undefined) suzul(sonraki(v, Math.sign(yol)), 0);
            return;
        }
        const [ta, ya] = s.iz[0]; const [tb, yb] = s.iz[s.iz.length - 1];
        const ms = Math.max(1, tb - ta);
        const hiz = e.timeStamp - tb > 80 ? 0 : (ya - yb) / ms; // px/ms, aşağı artı
        const v = yer(); const yol = v - s.kok;
        const yon = Math.abs(hiz) > 0.2 ? Math.sign(hiz) : Math.abs(yol) > 0.07 ? Math.sign(yol) : 0;
        let h;
        if (yon) {
            // Vazgeçip geri iten parmak, çıktığı durağa döner
            h = yol && Math.sign(yol) !== yon && durakta(s.kok) !== undefined ? s.kok : yon > 0 ? s.ust : s.alt;
        } else h = durakta(s.kok) !== undefined ? s.kok : (s.suzuluyordu ?? s.ust);
        suzul(h, (hiz * 1000) / boy);
    };

    // Dışarıdan ataletle gelen kaydırma ilk durakta karşılanır (yukarıdan: ilk başlık, aşağıdan: kısa bilgiler)
    let onceki = null;
    const kaydi = () => {
        if (!boy || boy === 1) olc();
        const v = yer(); const o = onceki; onceki = v;
        dinle(v > ILK - 0.6 && v < SON + 0.6);
        if (o === null || hedef !== null || d || kaydirici.programli || Math.abs(v - o) > 1.5) return;
        if (v <= ILK + 0.02 || v >= SON - 0.02 || durakta(v) !== undefined) return;
        const hiz = Math.max(-3, Math.min(3, (v - o) * 60));
        if (v > o && v > ILK + 0.06 && o < duraklar[1]) suzul(duraklar[1], hiz);
        else if (v < o && v < SON - 0.06 && o > duraklar[duraklar.length - 2]) suzul(duraklar[duraklar.length - 2], hiz);
    };

    // Parmak dinleyicisi yalnızca bu bölümün çevresinde takılıdır: sayfanın kalanında kaydırmayı yavaşlatmaz
    let takili = false;
    const dinle = (ac) => {
        if (ac === takili) return;
        takili = ac;
        const f = ac ? 'addEventListener' : 'removeEventListener';
        window[f]('touchstart', basla, { passive: true });
        window[f]('touchmove', oynat, { passive: false });
        window[f]('touchend', birak, { passive: true });
        window[f]('touchcancel', birak, { passive: true });
        if (!ac) d = null;
    };
    olc();
    window.addEventListener('scroll', kaydi, { passive: true });
    window.addEventListener('resize', olc);
    return () => {
        dur(); dinle(false);
        window.removeEventListener('scroll', kaydi);
        window.removeEventListener('resize', olc);
    };
}
