import { kaydirici } from '../lib/anim';
import { durakKonumu, fareVar, sahneKonumu } from './tempo';

// Telefonda sayfanın başından, bilgisayarda araç duvarından Hakkımda'nın sonuna: bir kaydırma = bir durak; ne kadar hızlı kaydırılırsa kaydırılsın durak atlanmaz.
// (Tarayıcının scroll-snap özelliği hızlı kaydırmada durağı geçip geri dönüyordu.)
//
// Parmak yalnızca hedefi gösterir, sayfayı tek bir hareket taşır: yavaş kaydırmada parmağa yapışık gider, hızlı
// kaydırmada seyir hızını aşmaz. Parmak kalkınca aynı hareket sürer, bu yüzden ne sıçrar ne duraksar.
// Sarmal konumunu buradan ondalıklı alır, sayfanın kaydırmasından değil: Safari kaydırmayı tam piksele yuvarlar ve
// durmaya yakın bu basamaklar görünür. Başlıklar arasında (1-4) sahne ekrana yapışıktır, sayfa hiç kaydırılmaz;
// kaydırma konumu parmak kalkınca bir kez hedef durağa alınır.
// Bir dokunuşun sahibi parmak değdiği anda bellidir ve değişmez: duraklarda (html.durakli) hep burası, sonrasında hep
// tarayıcı. Safari ile bir hareketi paylaşmak kaydırmaların boşa gitmesine yol açıyordu.
// Bilgisayarda aynı hareketi tekerlek, dokunmatik yüzey ve klavye başlatır; orada Yetenekler'i kendi kilidi sürer
// (ParticleStage.js), burası onun son alanından devralır.
// Bölümün dışında kaydırma tamamen tarayıcınındır. Konumlar durak birimiyledir (tempo.js), hızlar durak/saniye.
const SEYIR = 1.3; // en yüksek hız
const SAKIN = 0.8; // parmak yavaşken bırakılınca: birden hızlanmaz
const TEKER = 1.15; // tekerlekle gidilirken en yüksek hız
const DURMA = 400; // ms; peş peşe kaydırılsa da bir durakta en az bu kadar kalınır
const YAVASLAMA = 0.6; // durağa bu kadar kala hız düşmeye başlar
// -5: ad, -4..-1: Yetenekler'in dört alanı, 0: araç duvarı, 1-3: başlıklar, 4: kısa bilgiler, 5: Çalışmalar
const SON = 5;
// Parmağın bir ekran boyu kaç durak eder. Uçlarda sayfa da kaydığı için parmakla aynı hızda gider.
const kazanc = (x) => (x < 1 ? 1 : x > 4 ? 0.83 : 1.35);

const sikistir = (v, a, b) => Math.max(a, Math.min(b, v));

// goster(x): hareket sürerken her karede konum; hareket bitince goster(null)
export function duraklariKur(bolum, sahne, goster) {
    const fare = fareVar();
    const kisa = window.matchMedia('(max-height: 540px)'); // basık pencerede sarmal yok, düz sayfa (v2.css)
    let boy = 1; let bas = 0;
    let ILK = -1; let alanlar = null; // -5..-1 duraklarının sayfadaki yeri; sahne kurulmadıysa null
    const olc = () => {
        boy = sahne.offsetHeight || 1; bas = bolum.getBoundingClientRect().top + window.scrollY;
        const y = kaydirici.sahne?.yerler();
        alanlar = y ? [0, ...y, bas - boy] : null;
        ILK = alanlar ? -5 : -1;
    };
    const konumu = (y) => { // sayfadaki yer -> durak birimi
        if (!alanlar || y >= alanlar[4]) return durakKonumu((y - bas) / boy);
        if (y < alanlar[0]) return ILK + (y - alanlar[0]) / boy;
        const i = alanlar.findIndex((a) => y < a) - 1;
        return ILK + i + (y - alanlar[i]) / (alanlar[i + 1] - alanlar[i]);
    };
    const yeri = (s) => { // tersi
        if (!alanlar || s >= -1) return Math.round(bas + sahneKonumu(s) * boy);
        if (s < ILK) return Math.round(alanlar[0] + (s - ILK) * boy);
        const i = Math.min(3, Math.floor(s - ILK));
        return Math.round(alanlar[i] + (s - ILK - i) * (alanlar[i + 1] - alanlar[i]));
    };
    // Yetenekler'de şekil ve yazı, hareketin başında gidilen alana döner (durak: null = hareket bitti)
    let sonAlan = null;
    const alanaDon = (durak) => {
        const i = durak === null || !alanlar || durak > 0 ? null : sikistir(Math.round(durak) + 4, 0, 3);
        if (i === sonAlan) return;
        sonAlan = i; kaydirici.sahne?.hedefle(i);
    };
    // Her okumada yeniden ölçülür: yazı tipleri ve görseller geldikçe bölümün sayfadaki yeri değişir
    const yer = () => {
        olc();
        const s = konumu(window.scrollY);
        return Math.abs(s - Math.round(s)) < 0.004 ? Math.round(s) : s; // About.js ile aynı: piksel yuvarlaması
    };
    const durakta = (x) => Math.abs(x - Math.round(x)) < 0.02;

    // Hareket: x konum, v hız. hedef: gidilen durak ya da parmağın gösterdiği yer.
    let raf = 0; let hedef = null; let x = 0; let v = 0; let t0 = 0; let seyir = SEYIR;
    let basilan = null; // ekrandaki parmak
    let d = null; // parmak sahneyi sürüyorsa: { kok, alt, ust, y0, x0, iz }
    let sonY = null;
    let serbest = 0; // son duraktan aşağı bırakılan parmağın ataleti (rAF)
    // Dışarıdan ataletle gelindiyse tarayıcının kayması varıştan sonra da sürebilir: sayfa bitene kadar durakta tutulur
    let atalet = false; let tut = null; // { y, bitis }
    let bitti = 0; // son hareketin bittiği an
    const git = () => {
        goster(x);
        let s = x;
        if (x > 1 && x < 4) {
            if (d && sonY !== null) return;
            s = d ? Math.round(x) : sikistir(Math.round(hedef), 1, 4);
        }
        const y = yeri(s);
        if (y !== sonY) { sonY = y; window.scrollTo({ top: y, behavior: 'instant' }); }
    };
    const dur = () => { cancelAnimationFrame(raf); raf = 0; hedef = null; v = 0; sonY = null; atalet = false; bitti = performance.now(); kaydirici.sarmal = false; goster(null); alanaDon(null); };
    const kare = (t) => {
        if (kaydirici.programli) { dur(); return; } // menüden bir yere gidiliyor
        const dt = sikistir((t - t0) / 1000, 0.004, 0.034); t0 = t;
        const kalan = hedef - x; const uzak = Math.abs(kalan);
        const istenen = d
            ? sikistir(kalan * 20, -SEYIR, SEYIR)
            : Math.sign(kalan) * seyir * Math.min(1, Math.sqrt(uzak / YAVASLAMA));
        const ivme = (d ? 30 : 4 + (7 - 4) * ((seyir - SAKIN) / (SEYIR - SAKIN))) * dt;
        v += sikistir(istenen - v, -ivme, ivme);
        const adim = v * dt;
        if (!d && (uzak < 0.0015 || (adim * kalan > 0 && Math.abs(adim) >= uzak))) {
            x = hedef; git();
            if (atalet) tut = { y: yeri(x), bitis: t + 900 };
            sonVaris = Math.sign(kalan); dur(); sirayiIsle(); return;
        }
        x += adim;
        git();
        raf = requestAnimationFrame(kare);
    };
    // Yoldayken yapılan kaydırma: durağa varılıp yazı göründükten sonra uygulanır. En çok bir tane bekler.
    let bekleyen = 0; let sonVaris = 0; let sirada = 0;
    const sirayiIsle = () => {
        clearTimeout(sirada);
        if (!bekleyen) return;
        sirada = setTimeout(() => {
            const yon = bekleyen; bekleyen = 0;
            if (hedef !== null || basilan || kaydirici.programli) return;
            const s = yer();
            if (!durakta(s) || (yon > 0 ? s > SON - 0.5 : s < ILK + 0.5)) return;
            seyir = SEYIR; yonel(Math.round(s) + yon);
        }, Math.max(0, bitti + DURMA - performance.now()));
    };
    const yonel = (h) => {
        hedef = h;
        if (!d) alanaDon(h);
        if (raf) return;
        // Lenis hâlâ kayıyorsa bırakır: sayfayı iki hareket birden çekmesin
        const { lenis } = kaydirici;
        if (lenis?.isScrolling === 'smooth') lenis.scrollTo(window.scrollY, { immediate: true, force: true });
        kaydirici.sarmal = true;
        x = yer(); t0 = performance.now() - 16;
        raf = requestAnimationFrame(kare);
    };

    const menuAcik = () => !!document.querySelector('header [aria-expanded="true"]');
    const basla = (e) => {
        tut = null; atalet = false;
        clearTimeout(sirada); bekleyen = 0;
        cancelAnimationFrame(serbest); serbest = 0;
        if (e.touches.length > 1 || kaydirici.programli || menuAcik()) { d = null; basilan = null; return; }
        const suzulen = hedef;
        if (suzulen === null) x = yer();
        const p = e.touches[0];
        // Süzülürken dokunmak hareketi kesmez: önce o durağa varılır, kaydırma varınca uygulanır
        const kok = suzulen === null ? x : suzulen;
        d = null;
        const bizim = document.documentElement.classList.contains('durakli');
        basilan = { px: p.clientX, py: p.clientY, kok, suzulen, dis: !bizim, yatay: !!e.target.closest?.('.askilar-sira > ul') };
        if (!bizim && suzulen !== null) dur(); // tarayıcı sürecek
    };
    const oynat = (e) => {
        if (!basilan || basilan.dis) return;
        if (e.touches.length > 1) { basilan = null; d = null; if (hedef !== null) yonel(Math.round(hedef)); return; }
        const p = e.touches[0];
        if (!d) {
            const dy = basilan.py - p.clientY; const dx = Math.abs(p.clientX - basilan.px);
            const { kok, suzulen } = basilan;
            // Kart sırasında yana kaydırma tarayıcınındır (v2.css: pan-x)
            if (basilan.yatay) {
                if (Math.max(dx, Math.abs(dy)) < 5) return;
                if (dx > Math.abs(dy)) { basilan.dis = true; return; }
            }
            if (e.cancelable) e.preventDefault();
            // Yoldayken (ya da durağa henüz varmışken) aynı yöne kaydırmak durağı geçirmez: sayfa önce oraya varır, yazısı
            // görünür; kaydırma parmak kalkınca sıraya girer (birak)
            const yon = Math.sign(dy);
            const yolYonu = hedef !== null ? Math.sign(hedef - x) : performance.now() - bitti < DURMA ? sonVaris : 0;
            basilan.sirada = yon && yon === yolYonu && Math.abs(dy) > 12 ? yon : 0;
            if (yon && yon === yolYonu) return;
            // Gidilecek yer olmayan yöne kıpırtı hareketi bitirmez; parmak döndüğü yerden sayılır
            if (dy === 0) return;
            if (dy < 0 && kok <= ILK + 0.02) { basilan.py = p.clientY; return; }
            if (dy > 0 && kok >= SON - 0.02) {
                // Son duraktan aşağısı: sayfa parmağı bire bir izler, bırakınca kayarak durur
                if (hedef !== null) { basilan.py = p.clientY; return; } // önce oraya varsın, sayfa atlamasın
                d = { serbest: true, y0: p.clientY, s0: window.scrollY, iz: [] };
            } else {
                const k = durakta(kok) ? Math.round(kok) : kok;
                const alt = sikistir(Math.ceil(k) - 1, ILK, SON - 1);
                const ust = sikistir(Math.floor(k) + 1, ILK, SON);
                // Süzülürken ters yöne kaydırmak bulunulan yerden geri çeker
                const ters = suzulen !== null && Math.sign(dy) !== Math.sign(suzulen - x);
                d = { kok: k, alt: Math.min(alt, kok), ust: Math.max(ust, kok), y0: p.clientY, x0: ters ? x : kok, iz: [] };
            }
        }
        if (e.cancelable) e.preventDefault();
        d.iz.push([e.timeStamp, p.clientY]); if (d.iz.length > 6) d.iz.shift();
        if (d.serbest) {
            const y = d.s0 + d.y0 - p.clientY; const son = yeri(SON);
            window.scrollTo({ top: Math.max(son, y), behavior: 'instant' });
            // Parmak yukarı döndü ve sayfa son durağa geri geldi: aynı hareket önceki durağa sürer
            if (y < son) { d = null; x = SON; basilan.kok = SON; basilan.suzulen = null; basilan.yatay = false; basilan.py = p.clientY - (son - y); }
            return;
        }
        const cekilen = (d.y0 - p.clientY) / boy;
        alanaDon(Math.abs(cekilen) < 0.03 ? d.kok : cekilen > 0 ? d.ust : d.alt);
        yonel(sikistir(d.x0 + cekilen * kazanc(d.x0 + (cekilen > 0 ? 0.01 : -0.01)), d.alt, d.ust));
    };
    const kay = (hiz) => { // hiz: px/ms; tarayıcının kendi yavaşlamasına yakın
        let h = sikistir(hiz, 0, 4); let y = window.scrollY; let once = performance.now();
        const adim = (t) => {
            if (Math.abs(window.scrollY - y) > 40) { serbest = 0; return; } // sayfayı başka bir şey kaydırdı
            const dt = sikistir(t - once, 4, 34); once = t;
            h *= Math.exp(-dt / 420); y += h * dt;
            window.scrollTo({ top: y, behavior: 'instant' });
            serbest = h > 0.02 && !kaydirici.programli ? requestAnimationFrame(adim) : 0;
        };
        if (h > 0.05) serbest = requestAnimationFrame(adim);
    };
    const birak = (e) => {
        if (e.touches.length) return;
        const b = basilan; const s = d; basilan = null; d = null;
        if (!b) return;
        if (!s) {
            if (b.dis && hedef === null) disaridan(b.kok);
            else if (b.sirada) { bekleyen = b.sirada; if (hedef === null) sirayiIsle(); }
            return;
        }
        const [ta, ya] = s.iz[0]; const [tb, yb] = s.iz[s.iz.length - 1];
        const hiz = e.timeStamp - tb > 80 ? 0 : (ya - yb) / Math.max(1, tb - ta); // px/ms, aşağı artı
        if (s.serbest) { kay(hiz); return; }
        const yol = hedef - s.kok; const cekilen = (s.y0 - yb) / boy;
        const yon = Math.abs(hiz) > 0.12 ? Math.sign(hiz) : Math.abs(cekilen) > 0.04 ? Math.sign(cekilen) : 0;
        const kokDurak = Number.isInteger(s.kok);
        let h;
        if (!yon) h = kokDurak ? s.kok : b.suzulen;
        // Vazgeçip geri iten parmak, çıktığı durağa döner
        else if (kokDurak && b.suzulen === null && Math.abs(yol) > 0.02 && Math.sign(yol) !== yon) h = s.kok;
        else h = yon > 0 ? s.ust : s.alt;
        if (h === null) h = hedef > ILK + 0.06 && hedef < SON - 0.06 ? Math.round(hedef) : hedef; // eşikteyse olduğu yerde kalsın
        seyir = sikistir(Math.max(Math.abs(v), (Math.abs(hiz) * 1000) / boy), SAKIN, SEYIR);
        yonel(h);
    };
    // Dışarıdan parmakla girilip arada bırakıldı: gidilen yöndeki durağa otur
    let disHiz = 0; let disAn = 0; // tarayıcının kaydırma hızı
    const karsila = (h) => { v = sikistir(disHiz, -SEYIR, SEYIR); seyir = Math.max(SAKIN, Math.abs(v)); atalet = true; yonel(h); };
    // Tarayıcının savurması ne kadar uzun olursa olsun bir sonraki durağı aşamaz
    const asagi = (s, once) => Math.min(Math.ceil(s), Math.max(ILK, Math.floor(once + 0.02) + 1));
    const disaridan = (once) => {
        const s = yer();
        if (Math.abs(s - once) < 0.02 || s > SON - 0.06 || durakta(s)) return;
        karsila(s > once ? asagi(s, once) : Math.floor(s));
    };

    // Dışarıdan ataletle gelen kaydırma ilk durakta karşılanır (yukarıdan: araç duvarı, aşağıdan: kısa bilgiler)
    let onceki = null; let sonYon = 1; let bekle = 0;
    // Kaydırmayı yine de tarayıcı yaptıysa (telefon yoğunken, ekran okuyucu, klavye) sayfa iki durak arasında asılı kalmasın
    const otur = () => {
        if (fare && kisa.matches) return;
        const s = yer();
        if (hedef !== null || basilan || kaydirici.programli || s < ILK + 0.06 || s > SON - 0.06 || durakta(s)) return;
        disHiz = 0;
        // Ufak kayma (ör. telefon çevrilince) aynı durağa döner, fazlası gidilen yöndekine
        const yakin = Math.round(s);
        karsila(Math.abs(s - yakin) < 0.15 ? yakin : sonYon > 0 ? Math.ceil(s) : Math.floor(s));
    };
    const kaydi = () => {
        if (fare && kisa.matches) return;
        if (tut) {
            const fark = Math.abs(window.scrollY - tut.y);
            if (kaydirici.programli || performance.now() > tut.bitis || fark > boy * 0.4) tut = null;
            else if (fark > 0.6) { tut.bitis = Math.max(tut.bitis, performance.now() + 300); window.scrollTo({ top: tut.y, behavior: 'instant' }); return; }
        }
        const s = yer(); const o = onceki; onceki = s;
        const an = performance.now();
        if (o !== null) disHiz = ((s - o) * 1000) / sikistir(an - disAn, 8, 200);
        disAn = an;
        if (o !== null && s !== o) sonYon = Math.sign(s - o);
        clearTimeout(bekle); if (hedef === null) bekle = setTimeout(otur, fare ? 260 : 140);
        dinle(s > ILK - 1.2 && s < SON + 1.2);
        // Durakların arasında tarayıcının kendi kaydırması kapalıdır (v2.css): Safari parmağı devralamaz
        document.documentElement.classList.toggle('durakli', !!alanlar && s < SON + 0.05);
        if (o === null || hedef !== null || basilan || serbest || kaydirici.programli || Math.abs(s - o) > 1.5) return;
        if (s <= ILK + 0.02 || s >= SON - 0.02 || durakta(s)) return;
        if (s > o && s > ILK + 0.04 && o < ILK + 1) karsila(asagi(s, o));
        else if (s < o && s < SON - 0.06 && o > SON - 1) karsila(SON - 1);
    };

    // Tekerlek ve dokunmatik yüzey. Yüzeyin ataleti saniyelerce olay gönderir: aynı akış tek kaydırma sayılır ve
    // en çok bir durak ilerletir (harcandi). Ne kadar hızlı kaydırılırsa kaydırılsın her durağa varılır, hiçbiri atlanmaz.
    // Yeni kaydırma: olaylar kesilip yeniden başladı, yön döndü ya da hız yeniden arttı. Zaman, olayın kendi
    // zamanıdır ve güç zamana bölünür: sayfa takılıp olaylar birikse de atalet yeni kaydırma sanılmaz.
    let akis = { an: -1e9, guc: 0, yon: 0, toplam: 0, gucler: [], hizlar: [], harcandi: false };
    const adimla = (yon) => { // durağa oturmuşken ya da arada kalmışken: o yöndeki ilk durak
        clearTimeout(sirada); bekleyen = 0;
        const s = yer(); const k = durakta(s) ? Math.round(s) : s;
        seyir = TEKER;
        yonel(sikistir(yon > 0 ? Math.floor(k) + 1 : Math.ceil(k) - 1, ILK, SON));
    };
    const surerken = (yon) => { // hareket sürerken gelen yeni kaydırma
        bekleyen = 0;
        if (Math.sign(hedef - x) !== yon) { seyir = TEKER; yonel(yon > 0 ? Math.ceil(x) : Math.floor(x)); return; } // geri döner
        // Aynı yöne: durak geçilmez. Tam varırken geldiyse yazı göründükten sonra uygulanır
        if (Math.abs(hedef - x) < 0.1) bekleyen = yon;
    };
    const disinda = (s, yon) => s < ILK - 0.02 || s > SON + 0.02 || (yon < 0 && s <= ILK + 0.02) || (yon > 0 && s >= SON - 0.02);
    const teker = (e) => {
        const dy = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? boy : 1);
        if (kisa.matches || e.ctrlKey || !dy || Math.abs(e.deltaX) > Math.abs(dy)) return;
        const an = e.timeStamp; const guc = Math.abs(dy); const yon = Math.sign(dy);
        const ara = an - akis.an;
        const kesildi = ara > 160 || yon !== akis.yon;
        const hiz = guc / sikistir(ara, 8, 160); // px/ms
        const durgun = an - bitti; // durağa varalı ne kadar oldu
        const artti = !kesildi && durgun > 250 && guc > Math.max(12, akis.guc) && hiz > Math.max(...akis.hizlar) * 1.8 + 0.5;
        // Fare tekerleği hiç durmadan çevriliyorsa (güç sönmüyor) yazı görünecek kadar durup devam eder
        const surekli = durgun > 900 && Math.min(guc, ...akis.gucler) >= 80;
        const yeni = kesildi || artti || surekli;
        akis = {
            an, guc, yon,
            gucler: kesildi ? [guc] : [...akis.gucler.slice(-3), guc],
            toplam: yeni ? guc : akis.toplam + guc,
            hizlar: kesildi ? [hiz] : [...akis.hizlar.slice(-3), hiz],
            harcandi: akis.harcandi && !yeni,
        };
        if (kaydirici.programli || menuAcik()) return;
        const yut = () => { e.preventDefault(); e.stopImmediatePropagation(); };
        // Yetenekler bir alana gidiyor: bu akış orada harcandı, sonraki alana ya da araç duvarına taşmaz
        if (kaydirici.kilitli()) { akis.harcandi = true; bitti = an; yut(); return; }
        const s = hedef === null ? yer() : x;
        if (hedef === null && disinda(s, yon)) {
            if (durgun < 450 && yon < 0) akis.harcandi = true; // oyun koluna yeni varıldı: önce görünsün
            if (akis.harcandi && s < SON + 0.02) yut();
            return;
        }
        yut();
        if (akis.harcandi || akis.toplam < 10) return; // bitmiş kaydırmanın kuyruğu ya da ufak titreme
        akis.harcandi = true;
        if (hedef !== null) surerken(yon); else adimla(yon);
    };
    const tus = (e) => {
        const yon = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 }[e.key];
        if (!yon || kisa.matches || e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented || kaydirici.programli || menuAcik()) return;
        if (e.target.closest?.('input, textarea, select, [contenteditable]') || (e.key === ' ' && e.target.closest?.('button, a'))) return;
        if (hedef === null && (kaydirici.kilitli() || disinda(yer(), yon))) return;
        e.preventDefault();
        if (hedef !== null) { if (!e.repeat) surerken(yon); } else adimla(yon);
    };
    if (fare) {
        window.addEventListener('wheel', teker, { passive: false, capture: true });
        window.addEventListener('keydown', tus);
    }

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
    kaydi();
    const kuruldu = setInterval(() => { kaydi(); if (alanlar) clearInterval(kuruldu); }, 300); // Yetenekler sonradan kurulur
    window.addEventListener('scroll', kaydi, { passive: true });
    return () => {
        dur(); dinle(false); clearTimeout(bekle); clearTimeout(sirada); clearInterval(kuruldu); document.documentElement.classList.remove('durakli');
        window.removeEventListener('scroll', kaydi);
        window.removeEventListener('wheel', teker, { capture: true });
        window.removeEventListener('keydown', tus);
    };
}
