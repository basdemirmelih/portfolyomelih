import { kaydirici } from '../lib/anim';
import { durakKonumu, sahneKonumu } from './tempo';

// Telefonda Hakkımda: bir parmak hareketi = bir durak; ne kadar hızlı kaydırılırsa kaydırılsın durak atlanmaz.
// (Tarayıcının scroll-snap özelliği hızlı kaydırmada durağı geçip geri dönüyordu.)
//
// Parmak yalnızca hedefi gösterir, sayfayı tek bir hareket taşır: yavaş kaydırmada parmağa yapışık gider, hızlı
// kaydırmada seyir hızını aşmaz. Parmak kalkınca aynı hareket sürer, bu yüzden ne sıçrar ne duraksar.
// Bölümün dışında kaydırma tamamen tarayıcınındır. Konumlar durak birimiyledir (tempo.js), hızlar durak/saniye.
const SEYIR = 1.55; // en yüksek hız
const SAKIN = 0.85; // parmak yavaşken bırakılınca: birden hızlanmaz
const YAVASLAMA = 0.5; // durağa bu kadar kala hız düşmeye başlar
const SON = 5;
// Parmağın bir ekran boyu kaç durak eder. Uçlarda sayfa da kaydığı için parmakla aynı hızda gider.
const kazanc = (x) => (x < 1 ? 1 : x > 4 ? 0.83 : 1.35);

const sikistir = (v, a, b) => Math.max(a, Math.min(b, v));

export function duraklariKur(bolum, sahne) {
    let boy = 1; let bas = 0;
    const olc = () => { boy = sahne.offsetHeight || 1; bas = bolum.getBoundingClientRect().top + window.scrollY; };
    const yer = () => durakKonumu((window.scrollY - bas) / boy);
    const git = (x) => window.scrollTo({ top: bas + sahneKonumu(x) * boy, behavior: 'instant' });
    const durakta = (x) => Math.abs(x - Math.round(x)) < 0.02;

    // Hareket: x konum, v hız. hedef: gidilen durak ya da parmağın gösterdiği yer.
    let raf = 0; let hedef = null; let x = 0; let v = 0; let t0 = 0; let seyir = SEYIR;
    let basilan = null; // ekrandaki parmak
    let d = null; // parmak sahneyi sürüyorsa: { kok, alt, ust, y0, x0, iz }
    const dur = () => { cancelAnimationFrame(raf); raf = 0; hedef = null; v = 0; };
    const kare = (t) => {
        if (kaydirici.programli) { dur(); return; } // menüden bir yere gidiliyor
        const dt = sikistir((t - t0) / 1000, 0.004, 0.034); t0 = t;
        const kalan = hedef - x; const uzak = Math.abs(kalan);
        const istenen = d
            ? sikistir(kalan * 20, -SEYIR, SEYIR)
            : Math.sign(kalan) * seyir * Math.min(1, (uzak / YAVASLAMA) ** 0.6);
        const ivme = (d ? 30 : 4 + (11 - 4) * ((seyir - SAKIN) / (SEYIR - SAKIN))) * dt;
        v += sikistir(istenen - v, -ivme, ivme);
        const adim = v * dt;
        if (!d && (uzak < 0.0015 || (adim * kalan > 0 && Math.abs(adim) >= uzak))) { git(hedef); dur(); return; }
        x += adim;
        git(x);
        raf = requestAnimationFrame(kare);
    };
    const yonel = (h) => {
        hedef = h;
        if (raf) return;
        x = yer(); t0 = performance.now() - 16;
        raf = requestAnimationFrame(kare);
    };

    const basla = (e) => {
        if (e.touches.length > 1 || kaydirici.programli || e.target.closest?.('header')) { d = null; basilan = null; return; }
        const suzulen = hedef;
        if (suzulen === null) { olc(); x = yer(); }
        const p = e.touches[0];
        // Süzülürken dokunmak hareketi kesmez: parmak kıpırdamazsa aynı durağa, kaydırırsa bir sonrakine gider
        const kok = suzulen === null ? x : suzulen;
        d = null;
        basilan = { px: p.clientX, py: p.clientY, kok, suzulen };
    };
    const oynat = (e) => {
        if (!basilan) return;
        if (e.touches.length > 1) { basilan = null; d = null; if (hedef !== null) yonel(Math.round(hedef)); return; }
        const p = e.touches[0];
        if (!d) {
            if (basilan.dis) return;
            const dx = Math.abs(p.clientX - basilan.px); const dy = basilan.py - p.clientY;
            if (Math.max(dx, Math.abs(dy)) < 3) { if (basilan.suzulen > 0 && basilan.suzulen < SON && e.cancelable) e.preventDefault(); return; }
            const { kok, suzulen } = basilan;
            // Bölümün eşiğinde de içeri doğru kaydırma buradan yönetilir: tarayıcının ataleti ilk durağı aşmasın
            const icinde = dy > 0 ? kok > -0.15 && kok < SON - 0.02 : kok > 0.02 && kok < SON + 0.15;
            if (!icinde || !e.cancelable) { basilan.dis = true; dur(); return; } // bölümden çıkıyor: tarayıcı sürer
            if (dx > Math.abs(dy)) { basilan.dis = true; return; }
            const k = durakta(kok) ? Math.round(kok) : kok;
            const alt = sikistir(Math.ceil(k) - 1, kok > SON ? SON - 1 : 0, SON - 1);
            const ust = sikistir(Math.floor(k) + 1, 1, SON);
            // Süzülürken aynı yöne kaydırmak seyri bozmaz; ters yöne kaydırmak bulunulan yerden geri çeker
            const ters = suzulen !== null && Math.sign(dy) !== Math.sign(suzulen - x);
            d = { kok: k, alt: Math.min(alt, kok), ust: Math.max(ust, kok), y0: p.clientY, x0: ters ? x : kok, iz: [] };
        }
        if (e.cancelable) e.preventDefault();
        d.iz.push([e.timeStamp, p.clientY]); if (d.iz.length > 6) d.iz.shift();
        yonel(sikistir(d.x0 + ((d.y0 - p.clientY) / boy) * kazanc(d.x0 + (d.y0 > p.clientY ? 0.01 : -0.01)), d.alt, d.ust));
    };
    const birak = (e) => {
        if (e.touches.length) return;
        const b = basilan; const s = d; basilan = null; d = null;
        if (!b) return;
        if (!s) { if (b.dis && hedef === null) disaridan(b.kok); return; }
        const [ta, ya] = s.iz[0]; const [tb, yb] = s.iz[s.iz.length - 1];
        const hiz = e.timeStamp - tb > 80 ? 0 : (ya - yb) / Math.max(1, tb - ta); // px/ms, aşağı artı
        const yol = hedef - s.kok; const cekilen = (s.y0 - yb) / boy;
        const yon = Math.abs(hiz) > 0.2 ? Math.sign(hiz) : Math.abs(cekilen) > 0.07 ? Math.sign(cekilen) : 0;
        const kokDurak = Number.isInteger(s.kok);
        let h;
        if (!yon) h = kokDurak ? s.kok : b.suzulen;
        // Vazgeçip geri iten parmak, çıktığı durağa döner
        else if (kokDurak && b.suzulen === null && Math.abs(yol) > 0.02 && Math.sign(yol) !== yon) h = s.kok;
        else h = yon > 0 ? s.ust : s.alt;
        if (h === null) h = hedef > 0.06 && hedef < SON - 0.06 ? Math.round(hedef) : hedef; // eşikteyse olduğu yerde kalsın
        seyir = sikistir(Math.max(Math.abs(v), (Math.abs(hiz) * 1000) / boy), SAKIN, SEYIR);
        yonel(h);
    };
    // Dışarıdan parmakla girilip arada bırakıldı: gidilen yöndeki durağa otur
    let disHiz = 0; let disAn = 0; // tarayıcının kaydırma hızı
    const karsila = (h) => { v = sikistir(disHiz, -SEYIR, SEYIR); seyir = Math.max(SAKIN, Math.abs(v)); yonel(h); };
    const disaridan = (once) => {
        const s = yer();
        if (Math.abs(s - once) < 0.02 || s < 0.06 || s > SON - 0.06 || durakta(s)) return;
        karsila(s > once ? Math.ceil(s) : Math.floor(s));
    };

    // Dışarıdan ataletle gelen kaydırma ilk durakta karşılanır (yukarıdan: ilk başlık, aşağıdan: kısa bilgiler)
    let onceki = null;
    const kaydi = () => {
        if (boy === 1) olc();
        const s = yer(); const o = onceki; onceki = s;
        const an = performance.now();
        if (o !== null) disHiz = ((s - o) * 1000) / sikistir(an - disAn, 8, 200);
        disAn = an;
        dinle(s > -0.6 && s < SON + 0.6);
        if (o === null || hedef !== null || basilan || kaydirici.programli || Math.abs(s - o) > 1.5) return;
        if (s <= 0.02 || s >= SON - 0.02 || durakta(s)) return;
        if (s > o && s > 0.06 && o < 1) karsila(1);
        else if (s < o && s < SON - 0.06 && o > SON - 1) karsila(SON - 1);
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
        if (!ac) { d = null; basilan = null; }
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
