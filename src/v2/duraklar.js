import { kaydirici } from '../lib/anim';
import { durakKonumu, fareVar, sahneKonumu } from './tempo';

// Sayfanın başından Çalışmalar'ın başına kadar bir kaydırma = bir durak. Telefonda ve bilgisayarda bu aralığı
// yalnızca burası sürer; sonrası tamamen tarayıcınındır. Konumlar durak birimiyledir (tempo.js), hızlar durak/saniye.
//
// - Hiçbir durak atlanmaz, hiçbir kaydırma da boşa gitmez: yoldayken aynı yöne yapılanlar sıraya girer, sıra
//   uzadıkça sayfa hızlanır ve duraklarda daha kısa bekler.
// - Ters yöne kaydırmak sırayı siler ve hareketi hemen döndürür.
// - Parmak sayfayı bire bir çeker; bırakınca hareket parmağın hızıyla sürer.
// - Bir dokunuşun sahibi parmak değdiği anda bellidir ve değişmez: duraklarda (html.durakli) burası, dışında tarayıcı.
// Sarmal konumunu buradan ondalıklı alır: Safari kaydırmayı tam piksele yuvarlar. Başlıklar arasında (1-4) sahne ekrana
// yapışık olduğu için sayfa hiç kaydırılmaz, konumu bir kez hedef durağa alınır. Telefonda Çalışmalar da yapışıktır (1-6).
// - iPhone'da parmağın ataleti betikle durdurulamaz: durdurmaya çalışınca sayfa titrer. Bu yüzden telefonda onunla
//   çekişilmez. Görüntü durakta tutulur (tutulan), atalet arkada, yapışık alanda görünmeden söner; sonra sayfanın yeri
//   durağa eşitlenir. Atalet sürerken değen parmağı iPhone sayfaya hiç bildirmez (dokunma olayı gelmez): o kaydırmalar
//   sayfanın hızındaki yeni itişten tanınır (ataletiIzle). Yapışık alanda görüntü sayfanın yerine değil yalnızca x'e bağlı olduğundan bu fark edilmez.
const SEYIR = 1.5; // tek kaydırmanın hızı
const HIZLANMA = 0.8; // sırada bekleyen her kaydırma için eklenen hız
const EN_HIZLI = 3.5;
const YAVASLAMA = 0.6; // durağa bu kadar kala hız düşmeye başlar
const OTURMA = 12; // son yaklaşma: hız, kalan yolun bu katını aşmaz (sert durmaz)
const EN_COK_SIRA = 3;
const DURMA = 240; // ms; sırada kaydırma varken bir durakta kalınan süre
const DURMA_KISA = 130; // birden çok kaydırma sıradayken
// -5: ad, -4..-1: Yetenekler'in dört alanı, 0: araç duvarı, 1-3: başlıklar, 4: kısa bilgiler, 5: Çalışmalar,
// 6: Çalışmalar'ın son kartları (yalnızca telefonda; 5-6 arasında kartlar yana kayar, sayfanın yeri 5 ile aynıdır)
const ILK = -5;
const SESSIZ = 160; // ms; bu kadar süre kaydırma olayı gelmezse atalet bitmiştir
// Parmağın bir ekran boyu kaç durak eder. Uçlarda sayfa da kaydığı için parmakla aynı hızda gider.
const kazanc = (x) => (x < 1 ? 1 : x > 4 ? 0.83 : 1.35);
const YAY = 10; // kartların yayı (1/sn): bırakılan hızdan kesintisiz sürer, taşmadan ~0,6 sn'de oturur

const sikistir = (v, a, b) => Math.max(a, Math.min(b, v));
const durakta = (x) => Math.abs(x - Math.round(x)) < 0.02;

// goster(x): hareket sürerken her karede konum; hareket bitince goster(null)
export function duraklariKur(bolum, sahne, goster) {
    const kok = document.documentElement;
    const fare = fareVar();
    const SON = fare ? 5 : 6;
    const kisa = window.matchMedia('(max-height: 540px)'); // basık pencerede ve yatay telefonda sarmal yok, düz sayfa (v2.css)
    const piksel = window.devicePixelRatio || 1;
    const yapisik = fare ? 4 : SON; // 1 ile burası arasında sayfanın yeri görüntüyü değiştirmez

    // Durakların sayfadaki yeri. Yalnızca sayfanın boyu değişince ölçülür, kaydırırken değil.
    let boy = 1; let bas = 0; let alanlar = [0, 1, 2, 3, 4];
    const olc = () => {
        boy = sahne.offsetHeight || 1;
        bas = bolum.getBoundingClientRect().top + window.scrollY;
        alanlar = [0, ...kaydirici.sahne.yerler(), bas - boy];
    };
    const konumu = (y) => { // sayfadaki yer -> durak birimi
        let s;
        if (y >= alanlar[4]) {
            const u = (y - bas) / boy;
            s = durakKonumu(u);
            if (!fare && u > 6.004) return s + 1;
            if (!fare && sonKart && u > 5.99) return SON;
        }
        else {
            const i = Math.max(0, alanlar.findIndex((a) => y < a) - 1);
            s = ILK + i + (y - alanlar[i]) / (alanlar[i + 1] - alanlar[i]);
        }
        return Math.abs(s - Math.round(s)) < 0.004 ? Math.round(s) : s; // About.js ile aynı: piksel yuvarlaması
    };
    const yeri = (s) => { // tersi
        let y;
        if (s >= -1) y = bas + sahneKonumu(fare || s <= 5 ? s : Math.max(5, s - 1)) * boy;
        else {
            const i = sikistir(Math.floor(s - ILK), 0, 3);
            y = alanlar[i] + (s - ILK - i) * (alanlar[i + 1] - alanlar[i]);
        }
        return Number.isInteger(s) ? Math.round(y) : Math.round(y * piksel) / piksel;
    };
    let sonKart = false; // kartlar sonda mı: 5 ile 6'yı sayfanın yeri ayırmaz
    const kartAl = (son) => { sonKart = son; kaydirici.kartOrani = son ? 1 : 0; kaydirici.kartlar?.(kaydirici.kartOrani); };
    let tutulan = null; let tutZaman = 0; // telefonda atalet sönerken görüntünün tutulduğu durak
    const yer = () => tutulan ?? konumu(window.scrollY);
    // Çalışmalar sarmalın arkasında beklerken kartlarına dokunulmaz
    const kartKutusu = document.querySelector('.cal-sahne');
    const kartlar = (s) => {
        kartKutusu?.classList.toggle('cal-sahne--acik', s > 4.98);
        // Son durakta aşağı kaydırma tarayıcınındır (v2.css: pan-y), yukarısı buranın
        kok.classList.toggle('son-durak', !fare && s > SON - 0.02);
    };

    // Yetenekler'de şekil ve yazı, hareketin başında gidilen alana döner (-1: ad, null: hareket bitti)
    let sonAlan = null;
    const alanaDon = (durak) => {
        const i = durak === null || durak > 0 ? null : sikistir(Math.round(durak) + 4, -1, 3);
        if (i === sonAlan) return;
        sonAlan = i; kaydirici.sahne?.hedefle(i);
    };

    // ---------- Hareket: x konum, v hız ----------
    let raf = 0; let t0 = 0; let x = 0; let v = 0;
    let hedef = null; // gidilen durak; null: duruyor
    let cek = null; // parmak sahneyi çekiyorsa: { y0, x0, alt, ust, hx, iz, uc: en çok çekilen }
    let sonY = null;
    let sira = 0; let siraZaman = 0; // bekleyen kaydırmalar (işareti yönü)
    let yigin = 0; // sıranın bu akıştaki en uzun hali: sıra erirken sayfa yavaşlamaz
    let varisYonu = 0; let varis = -1e9; // son durağa hangi yönden, ne zaman gelindi
    let tut = null; // { y, bitis }: tarayıcının ataleti sönene kadar sayfa durakta tutulur

    // ---------- Tarayıcının sürdüğü hareket (telefon) ----------
    // iz: son yerler [an, y]. Buranın yaptığı kaydırmalar ize eklenmez (ote), kalan hareket parmağın ya da ataletindir.
    const atalet = { iz: [], son: null, an: -1e9, yon: 0, tepe: 0, dip: 0, indi: true, vurus: -1e9 };
    // Telefon bir an donarsa sayfanın yeri toplu güncellenir ve hız önce düşmüş, sonra fırlamış görünür. Kareler
    // sayılarak ayırt edilir: parmak durunca kareler akmayı sürdürür, donunca kesilir.
    let nabiz = 0; let nabizAn = 0; let donma = -1e9;
    const nabizTut = (t) => {
        if (nabizAn && performance.now() - nabizAn > 90) donma = performance.now();
        nabizAn = performance.now();
        nabiz = t - atalet.an < 1500 ? requestAnimationFrame(nabizTut) : 0;
        if (!nabiz) nabizAn = 0;
    };
    const ataletVar = () => !fare && performance.now() - atalet.an < 100;
    const ote = (y) => {
        const once = window.scrollY;
        window.scrollTo({ top: y, behavior: 'instant' });
        const d = window.scrollY - once;
        atalet.iz.forEach((k) => { k[1] += d; }); // eslint-disable-line no-param-reassign
        if (atalet.son !== null) atalet.son += d;
    };
    // Yeni itiş beklenmeye baslar. suruyor: şu anki hız eski kaydırmanındır
    const ataletKur = (yon, suruyor) => Object.assign(atalet, { yon, tepe: 0, dip: suruyor ? 1e9 : 0, indi: !suruyor, vurus: suruyor ? performance.now() : -1e9 });
    // Yeni bir kaydırma başladıysa yönünü döner (yoksa 0). Atalet hep yavaşlar: hız düşüp yeniden arttıysa ya da yön
    // döndüyse parmak yeniden itmiştir. Takılıp geç gelen olaylar hızı değiştirmez, çünkü yol zamana bölünür.
    const ataletiIzle = () => {
        const t = performance.now(); const y = window.scrollY;
        if (nabizAn && t - nabizAn > 90) { donma = t; nabizAn = t; }
        if (t - donma < 70) atalet.iz = []; // donmanın ardından toplu gelen yol hız sayılmaz
        if (!nabiz) { nabizAn = 0; nabiz = requestAnimationFrame(nabizTut); }
        const { iz } = atalet;
        if (atalet.son !== null && Math.abs(y - atalet.son) > 0.6) atalet.an = t;
        atalet.son = y; iz.push([t, y]);
        while (iz.length > 2 && t - iz[1][0] > 50) iz.shift();
        if (t - iz[0][0] < 40) return 0; // hız için yeterince uzun bir iz gerekir
        const h = (y - iz[0][1]) / (t - iz[0][0]); // px/ms
        const a = Math.abs(h); const yon = Math.sign(h);
        const dondu = yon !== atalet.yon && a > 0.25;
        if (!atalet.indi) { atalet.tepe = Math.max(atalet.tepe, a); if (a < atalet.tepe * 0.6) { atalet.indi = true; atalet.dip = a; } }
        else atalet.dip = Math.min(atalet.dip, a);
        if (t - atalet.vurus < 280 || !(dondu || (atalet.indi && a > atalet.dip * 1.8 + 0.35))) return 0;
        ataletKur(yon, true); atalet.tepe = a;
        return yon;
    };
    // Görüntü x'e bağlıyken sayfa yapışık alandan çıkmasın: uçlara yaklaşınca, görüntü aynı kalırken ortaya alınır
    const yapisikTut = (s) => {
        const o = (window.scrollY - bas) / boy;
        if (o < 0.5) ote(bas + 6 * boy);
        else if (s < SON && o > 6.003) ote(bas + 5.5 * boy);
    };

    const kaydir = (y) => { if (y !== sonY) { sonY = y; ote(y); } };
    const uygula = () => {
        goster(x);
        // Telefonda yapışık alanda sayfa hareket sırasında hiç kaydırılmaz: bir ekranlık sıçrama iPhone'u iki kare
        // donduruyordu. Yeri, durulduktan sonra eşitlenir (tutBitir).
        if (!fare && x >= 1) { sonY = null; if (ataletVar()) yapisikTut(Math.min(x, hedef ?? x)); return; }
        if (x > 1 && x < yapisik) {
            if (cek) { if (sonY === null) kaydir(yeri(Math.round(x))); } else kaydir(yeri(sikistir(Math.round(hedef), 1, yapisik)));
        } else kaydir(yeri(x));
    };
    const dur = () => {
        cancelAnimationFrame(raf); raf = 0; hedef = null; cek = null; v = 0; sonY = null; kaydirici.suruluyor = false;
        goster(null); alanaDon(null);
    };
    let sonTut = null; // az önce bırakılan durak: cihaz bir an donduysa atalet aslında sürüyor olabilir
    let tutKare = 0;
    const tutBirak = () => { clearTimeout(tutZaman); cancelAnimationFrame(tutKare); tutulan = null; };
    // Telefon donduysa süre dolmuş ama atalet bitmemiş olabilir: iki kare daha beklenir, kaydırma gelirse sayaç yenilenir (kaydi)
    const tutBitir = () => { tutKare = requestAnimationFrame(() => { tutKare = requestAnimationFrame(tutSon); }); };
    const tutSon = () => {
        if (tutulan === null) return;
        if (basilan || ataletVar()) { clearTimeout(tutZaman); cancelAnimationFrame(tutKare); tutZaman = setTimeout(tutBitir, SESSIZ); return; }
        const s = tutulan; tutBirak();
        if (Math.abs(window.scrollY - yeri(s)) > 0.6) ote(yeri(s));
        goster(null); onceki = s; sonTut = { s, an: performance.now() };
    };
    const tutKur = (s) => {
        tutulan = s; sonKart = s === SON; goster(s); kartlar(s);
        clearTimeout(tutZaman); cancelAnimationFrame(tutKare); tutZaman = setTimeout(tutBitir, SESSIZ);
    };
    const hiziSec = () => {
        // Addan kalkana: ad, taneleri yola çıkarken yerinden fırlamasın (yalnızca bilgisayarda tanelere dönüşür)
        const taban = fare && Math.min(x, hedef) < -4 ? 1.15 : SEYIR;
        return Math.min(EN_HIZLI, taban + HIZLANMA * yigin);
    };
    const vardi = (t, yon) => {
        x = hedef; uygula();
        if (varis < 0) varis = t;
        varisYonu = yon || varisYonu;
        if (tut) tut.y = yeri(x);
        const s = x; dur();
        if (!fare && s >= 1) tutKur(s); else kartlar(s);
        sirayiIsle();
    };
    const kare = (t) => {
        if (kaydirici.programli) { sira = 0; if (x > 5) kartAl(x > 5.5); dur(); return; } // menüden bir yere gidiliyor
        // Safari kare zamanını tam milisaniyeye yuvarlar (16, 17, 17): adımlar titremesin diye gerçek kare süresine oturtulur
        const ham = t - t0; const tam = Math.round(ham / (1000 / 120)) * (1000 / 120);
        const dt = sikistir((tam && Math.abs(ham - tam) < 1.5 ? tam : ham) / 1000, 0.001, 0.05); t0 = t;
        if (cek) {
            const once = x;
            x += (cek.hx - x) * (1 - Math.exp(-dt * 32));
            v = (x - once) / dt;
        } else if (!fare && x >= 5 && hedef >= 5) {
            // Kartlar: kritik sönümlü yay. Parmağın hızı aynen sürer, hız hiçbir anda sıçramaz.
            const w = YAY * (yigin > 1 ? 1.5 : 1); const c = x - hedef;
            const e = Math.exp(-w * dt); const b = (v + w * c) * dt;
            x = hedef + (c + b) * e; v = (v - w * b) * e;
            if (Math.abs(x - hedef) < 0.03 && varis < 0) varis = t;
            if (Math.abs(x - hedef) < 0.0012 || (x - hedef) * c < 0) { vardi(t, Math.sign(-c)); return; }
        } else {
            const kalan = hedef - x; const uzak = Math.abs(kalan);
            const istenen = Math.sign(kalan) * Math.min(hiziSec() * Math.min(1, Math.sqrt(uzak / YAVASLAMA)), uzak * OTURMA);
            const ivme = v * istenen < 0 ? 70 : Math.abs(istenen) < Math.abs(v) ? 28 : 13;
            v += sikistir(istenen - v, -ivme * dt, ivme * dt);
            const adim = v * dt;
            if (uzak < 0.03 && varis < 0) varis = t; // göze varmış görünür: bekleme buradan sayılır
            if (uzak < 0.002 || (adim * kalan > 0 && Math.abs(adim) >= uzak)) {
                vardi(t, Math.sign(kalan)); return;
            }
            x += adim;
        }
        uygula();
        raf = requestAnimationFrame(kare);
    };
    const baslat = () => {
        if (raf) return;
        // Lenis hâlâ kayıyorsa bırakır: sayfayı iki hareket birden çekmesin
        const { lenis } = kaydirici;
        if (lenis?.isScrolling === 'smooth') lenis.scrollTo(window.scrollY, { immediate: true, force: true });
        cancelAnimationFrame(serbest); serbest = 0;
        x = yer(); t0 = performance.now() - 16;
        tutBirak(); kaydirici.suruluyor = true;
        raf = requestAnimationFrame(kare);
    };
    const gidilsin = (h) => { hedef = sikistir(h, ILK, SON); varis = -1; alanaDon(hedef); baslat(); };

    const sirayaKoy = (yon) => {
        sira = sikistir((Math.sign(sira) === yon ? sira : 0) + yon, -EN_COK_SIRA, EN_COK_SIRA);
        yigin = Math.max(yigin, Math.abs(sira));
        if (hedef === null) sirayiIsle();
    };
    const sirayiIsle = () => {
        clearTimeout(siraZaman);
        if (!sira) { yigin = 0; return; }
        const bekle = yigin > 1 ? DURMA_KISA : DURMA;
        siraZaman = setTimeout(() => {
            if (hedef !== null || cek || !sira) return;
            const yon = Math.sign(sira); const s = yer();
            sira -= yon;
            if (kaydirici.programli) { sira = 0; return; }
            if (yon > 0 ? s > SON - 0.5 : s < ILK + 0.5) { // son durağın ötesi: sayfa akar
                sira = 0; if (yon > 0) { if (ataletVar()) asagiBirak(); else kay(1.5); }
                return;
            }
            if (erken(s, yon)) return;
            gidilsin(ilerisi(s, yon));
        }, Math.max(0, varis + bekle - performance.now()));
    };
    // O yöndeki ilk durak (durağa oturmuşken bir sonraki, aradayken en yakın)
    const ilerisi = (s, yon) => { const k = durakta(s) ? Math.round(s) : s; return yon > 0 ? Math.floor(k) + 1 : Math.ceil(k) - 1; };
    // Birinci başlığın üstünde görüntü sayfanın yerine bağlıdır, süren atalet ile betik orada çekişir. Atalet varken
    // birinci başlıktan yukarı çıkılıyorsa sayfa, durağın yerinden tarayıcıya bırakılır. (Ataletin sönmesi beklenirse
    // art arda kaydıran biri orada kilitli kalır: her itiş ataleti yeniler.)
    const erken = (s, yon) => {
        if (!ataletVar() || ilerisi(s, yon) >= 1) return false;
        if (durakta(s) && s > 0.5) { yukariBirak(); return true; }
        sira = yon; clearTimeout(siraZaman); siraZaman = setTimeout(sirayiIsle, 60);
        return true;
    };
    // Son kartlardan aşağı: sayfa durağın yerine alınır, süren hareket oradan devam eder
    const asagiBirak = () => { tutBirak(); goster(null); ote(yeri(SON) + 1); };
    const yukariBirak = () => {
        sira = 0; yigin = 0; clearTimeout(siraZaman);
        tutBirak(); sonTut = null; onceki = 1; goster(null); ote(yeri(1));
    };
    // Hareket sürerken ya da durağa yeni varılmışken gidilen yön (yoksa 0)
    const yolYonu = () => (hedef !== null ? Math.sign(hedef - x) || varisYonu : performance.now() - varis < DURMA ? varisYonu : 0);

    // ---------- Parmak ----------
    let basilan = null; // { px, py, dis, yatay, gec }
    let serbest = 0; // sıradaki kaydırma son durağın ötesine geçince sayfanın akışı (rAF)
    const menuAcik = () => !!document.querySelector('header [aria-expanded="true"]');
    const izle = (iz, e, y) => { iz.push([e.timeStamp, y]); while (iz.length > 2 && e.timeStamp - iz[0][0] > 90) iz.shift(); };
    const izHizi = (iz, e) => { // px/ms, aşağı artı
        const [ta, ya] = iz[0]; const [tb, yb] = iz[iz.length - 1];
        return e.timeStamp - tb > 80 || tb === ta ? 0 : (ya - yb) / (tb - ta);
    };

    const basla = (e) => {
        tut = null; sonTut = null;
        if (e.touches.length === 1) basilan = null; // bitişi bildirilmemiş eski dokunuş
        cancelAnimationFrame(serbest); serbest = 0;
        // Değen parmak ataleti durdurdu. Aşağısını tarayıcı süreceği için yer yalnızca son durakta hemen eşitlenir.
        if (tutulan === SON && Math.abs(window.scrollY - yeri(SON)) > 1) ote(yeri(SON));
        if (basilan || e.touches.length > 1 || kisa.matches || kaydirici.programli || menuAcik()) {
            if (cek) { const h = Math.round(cek.hx); cek = null; gidilsin(h); }
            basilan = null; return;
        }
        const p = e.touches[0];
        basilan = {
            px: p.clientX, py: p.clientY, gec: 0,
            dis: !kok.classList.contains('durakli'),
            yatay: !!e.target.closest?.('.askilar'),
        };
        if (basilan.dis && hedef !== null) { sira = 0; dur(); } // tarayıcı sürecek
    };
    const kz = (s) => (s > 5 && kaydirici.kartYolu ? boy / kaydirici.kartYolu : kazanc(s)); // kartlar parmakla bire bir
    const cekmeyeBasla = (y, x0, alt, ust) => {
        sira = 0; yigin = 0; clearTimeout(siraZaman);
        cek = { y0: y, x0, alt: Math.max(ILK, alt), ust: Math.min(SON, ust), hx: x0, uc: 0, iz: [] };
        hedef = null; v = 0;
        baslat();
    };
    const oynat = (e) => {
        if (!basilan || basilan.dis) return;
        const p = e.touches[0]; const y = basilan.yan ? p.clientX : p.clientY;
        if (!cek) {
            const dy = basilan.py - y;
            // Son kartlardan aşağısı: sayfayı tarayıcı kaydırır, betik karışmaz
            if (dy > 0 && dy >= Math.abs(p.clientX - basilan.px) && hedef === null && yer() >= SON - 0.02) {
                if (tutulan !== null) { tutBirak(); goster(null); }
                sira = 0; yigin = 0; clearTimeout(siraZaman);
                basilan.dis = true; return;
            }
            if (e.cancelable) e.preventDefault();
            // Kartlar yana da çekilebilir: aynı 5-6 yolu, parmakla bire bir
            if (basilan.yatay && Math.abs(p.clientX - basilan.px) > Math.max(5, Math.abs(dy))) {
                const s = hedef !== null ? x : yer();
                if (s < 5 || !kaydirici.kartYolu) return;
                basilan.yan = true;
                cekmeyeBasla(p.clientX, s, 5, 6);
                return;
            }
            if (Math.abs(dy) < 5) return;
            const yon = Math.sign(dy); const yol = yolYonu();
            if (yol && yon === yol) { basilan.gec = Math.abs(dy) > 12 ? yon : 0; return; } // bırakınca sıraya girer (birak)
            basilan.gec = 0;
            const s = hedef !== null ? x : yer();
            if (yon < 0 && s <= ILK + 0.02) { basilan.py = y; return; }
            if (durakta(s)) cekmeyeBasla(y, s, Math.round(s) - 1, Math.round(s) + 1);
            else cekmeyeBasla(y, s, Math.floor(s), Math.ceil(s));
        }
        if (e.cancelable) e.preventDefault();
        izle(cek.iz, e, y);
        const cekilen = (cek.y0 - y) / boy;
        if (Math.abs(cekilen) > Math.abs(cek.uc)) cek.uc = cekilen;
        cek.hx = sikistir(cek.x0 + cekilen * kz(cek.x0 + Math.sign(cekilen) * 0.03), cek.alt, cek.ust);
        alanaDon(Math.abs(cekilen) < 0.03 ? cek.x0 : cekilen > 0 ? cek.ust : cek.alt);
    };
    const kay = (hiz) => { // hiz: px/ms; tarayıcının kendi yavaşlamasına yakın, en çok bir ekran gider: kartlar atlanmaz
        let h = sikistir(hiz, 0, (boy * 0.9) / 500); let y = window.scrollY; let once = performance.now();
        const adim = (t) => {
            if (Math.abs(window.scrollY - y) > 40) { serbest = 0; return; } // sayfayı başka bir şey kaydırdı
            const dt = sikistir(t - once, 1, 50); once = t;
            h *= Math.exp(-dt / 500); y += h * dt;
            ote(y);
            serbest = h > 0.015 && !kaydirici.programli ? requestAnimationFrame(adim) : 0;
        };
        if (h > 0.05) serbest = requestAnimationFrame(adim);
    };
    const birak = (e) => {
        if (e.touches.length) return;
        const b = basilan; const c = cek;
        basilan = null; cek = null;
        const iptal = e.type === 'touchcancel';
        ataletKur(atalet.yon, !iptal); // iptal: tarayıcı dokunuşu devraldı, itiş sayfanın hareketinden tanınacak
        if (!b) { otur(); return; }
        if (c) {
            const hiz = iptal || !c.iz.length ? 0 : izHizi(c.iz, e);
            const cekilen = iptal || !c.iz.length ? 0 : (c.y0 - c.iz[c.iz.length - 1][1]) / boy;
            const yon = Math.abs(hiz) > 0.12 ? Math.sign(hiz) : Math.abs(cekilen) > 0.04 ? Math.sign(cekilen) : 0;
            // Vazgeçip geri iten parmak çıktığı durağa döner
            const vazgecti = durakta(c.x0) && Math.abs(c.uc) > 0.04 && Math.sign(c.uc) !== yon && cekilen * Math.sign(c.uc) > -0.04;
            const h = !yon || vazgecti ? Math.round(vazgecti ? c.x0 : c.hx) : sikistir(yon > 0 ? Math.floor(c.hx + 0.02) + 1 : Math.ceil(c.hx - 0.02) - 1, c.alt, c.ust);
            const kart = !fare && x >= 5 && h >= 5;
            const sinir = kart ? Math.abs(h - x) * YAY : Math.min(EN_HIZLI, Math.max(0.3, Math.abs(h - x) * OTURMA));
            v = sikistir(((hiz * 1000) / boy) * kz(x), -sinir, sinir);
            gidilsin(h);
            return;
        }
        if (b.dis) { clearTimeout(bekle); bekle = setTimeout(otur, SESSIZ); return; } // atalet sürüyorsa bitince (kaydi)
        if (b.gec && !iptal) sirayaKoy(b.gec);
        else { sira = 0; otur(); } // dokunup bırakmak sıradakileri siler
    };

    // ---------- Tarayıcının kendi kaydırması (son duraktan aşağısı, menü, ekran okuyucu) ----------
    let menuY = null;
    let asagida = false; // sayfa son durağın altındaydı
    let onceki = null; let disHiz = 0; let disAn = 0; let bekle = 0;
    // Duraklarda tarayıcının kaydırması kapalıdır (v2.css) ve parmak dinlenir. Dışında touchmove hiç dinlenmez:
    // dinlenseydi tarayıcı her parmak hareketinde bu betiği bekler, sayfa takılırdı.
    let icinde = false;
    const sinifla = (s) => {
        const ic = !kisa.matches && s < SON + 0.05;
        if (ic === icinde || (basilan && !basilan.dis)) return; // parmak sürerken sahibi değişmez
        icinde = ic;
        kok.classList.toggle('durakli', ic);
        window[ic ? 'addEventListener' : 'removeEventListener']('touchmove', oynat, { passive: false });
    };
    // Sayfa iki durak arasında asılı kalmasın: en yakın durağa oturur
    const otur = () => {
        clearTimeout(bekle);
        const s = yer();
        if (kisa.matches || hedef !== null || cek || basilan || serbest || kaydirici.programli || s > SON - 0.02 || durakta(s)) return;
        gidilsin(Math.round(s));
    };
    if (!fare) {
        kaydirici.menuBitti = () => {
            menuY = null;
            const u = (window.scrollY - bas) / boy;
            if (kisa.matches || !sonKart || Math.abs(u - 6) > 0.01) { kartAl(u > 6.01); return; }
            asagida = false; tutKur(SON); gidilsin(5); // Çalışmalar'a gelindi: kartlar başa döner
        };
    }
    const kaydi = () => {
        if (!fare && kaydirici.programli) { // menüyle geçiliyor: kartlar ekran dışındayken gidilen yöne göre hazırlanır
            const y = window.scrollY;
            if (y > bas + 7 * boy && menuY !== null && y !== menuY) kartAl(y > menuY);
            menuY = y;
        }
        if (!fare && !kisa.matches && !kaydirici.programli) {
            const yon = ataletiIzle();
            const s = tutulan ?? (hedef !== null ? x : 0);
            if (s >= 1 && !cek) {
                if (yon && !basilan) {
                    if (yon > 0 && tutulan === SON) asagiBirak();
                    else if (yolYonu() === yon) sirayaKoy(yon);
                    else { sira = 0; yigin = 0; clearTimeout(siraZaman); if (!erken(s, yon)) gidilsin(ilerisi(s, yon)); }
                }
                if (ataletVar() && !(tutulan === SON && window.scrollY > yeri(SON))) yapisikTut(tutulan ?? Math.min(x, hedef ?? x));
            }
        }
        if (hedef !== null || cek) return; // sayfayı burası sürüyor
        if (tut) {
            const an = performance.now(); const fark = Math.abs(window.scrollY - tut.y);
            if (kaydirici.programli || an > tut.bitis || fark > boy * 0.5) tut = null;
            else if (fark > 0.6) { tut.bitis = Math.max(tut.bitis, an + 200); window.scrollTo({ top: tut.y, behavior: 'instant' }); return; }
        }
        if (!fare && !kisa.matches) {
            const ham = konumu(window.scrollY);
            if (ham > SON) { asagida = true; if (!sonKart && !kaydirici.programli) kartAl(true); } else if (kaydirici.programli) asagida = false;
            if (tutulan !== null) {
                if (!kaydirici.programli && !(tutulan === SON && ham > SON + 0.01)) {
                    clearTimeout(tutZaman); cancelAnimationFrame(tutKare); tutZaman = setTimeout(tutBitir, SESSIZ);
                    return;
                }
                tutBirak(); goster(null);
            } else if (asagida && ham <= SON) { // aşağıdan geliniyor (son durağa tam denk gelse de)
                asagida = false; onceki = SON; tutKur(SON); sinifla(SON); ataletKur(-1, true);
                return;
            } else if (sonTut && !kaydirici.programli && performance.now() - sonTut.an < 1500 && ham !== sonTut.s && ham < SON) {
                tutKur(sonTut.s);
                return;
            } else if (!basilan && !kaydirici.programli && onceki !== null && onceki < 1 && ham >= 1 && ham < SON && ataletVar()) {
                // Ataletle yukarıdan birinci başlığa girildi: burada durulur, sonraki itişler duraktan durağa gider
                onceki = 1; tutKur(1); sinifla(1); ataletKur(1, true);
                return;
            }
        }
        const s = yer(); const o = onceki; onceki = s;
        kartlar(s);
        const an = performance.now();
        disHiz = o === null ? 0 : ((s - o) * 1000) / sikistir(an - disAn, 8, 200); disAn = an;
        sinifla(s);
        clearTimeout(bekle); bekle = setTimeout(otur, fare ? 260 : SESSIZ);
        if (!fare || o === null || kisa.matches || basilan || serbest || kaydirici.programli) return;
        // Aşağıdan ataletle geliniyor: Çalışmalar'ın başını geçmeden karşılanır ve aynı hızla süzülüp orada durur.
        // Geçmesi beklenseydi sayfa önce taşar, sonra geri sekerdi.
        if (s < o && o > SON && s > SON - 1.2 && s - SON < -disHiz * 0.12) {
            const hiz = disHiz;
            akis.harcandi = true;
            sinifla(SON);
            tut = { y: yeri(SON), bitis: an + 900 };
            gidilsin(SON);
            const sinir = Math.min(EN_HIZLI, Math.abs(SON - x) * OTURMA);
            v = sikistir(hiz, -sinir, sinir);
        }
    };

    // ---------- Tekerlek, dokunmatik yüzey, klavye ----------
    // Yüzeyin ataleti saniyelerce olay gönderir: aynı akış tek kaydırma sayılır (harcandi). Yeni kaydırma: olaylar kesilip
    // yeniden başladı, yön döndü ya da hız yeniden arttı. Zaman, olayın kendi zamanıdır ve güç zamana bölünür: sayfa
    // takılıp olaylar birikse de atalet yeni kaydırma sanılmaz.
    let akis = { an: -1e9, bas: -1e9, guc: 0, yon: 0, toplam: 0, gucler: [], hizlar: [], harcandi: false };
    const iste = (yon) => {
        const yol = yolYonu();
        if (yol === yon) { sirayaKoy(yon); return; }
        sira = 0; yigin = 0; clearTimeout(siraZaman);
        gidilsin(ilerisi(hedef !== null ? x : yer(), yon));
    };
    const disinda = (s, yon) => s > SON + 0.02 || (yon < 0 ? s <= ILK + 0.02 : s >= SON - 0.02);
    const teker = (e) => {
        const dy = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? boy : 1);
        if (kisa.matches || e.ctrlKey || !dy || Math.abs(e.deltaX) > Math.abs(dy)) return;
        const an = e.timeStamp; const guc = Math.abs(dy); const yon = Math.sign(dy);
        const ara = an - akis.an;
        const kesildi = ara > 140 || yon !== akis.yon;
        const hiz = guc / sikistir(ara, 8, 140); // px/ms
        const suren = an - akis.bas; // bu kaydırma ne zamandır sürüyor
        const artti = !kesildi && suren > 300 && guc > Math.max(12, akis.guc) && hiz > Math.max(...akis.hizlar) * 1.8 + 0.5;
        // Fare tekerleği hiç durmadan çevriliyorsa (güç sönmüyor) duraklar art arda geçilir
        const surekli = !kesildi && suren > 550 && Math.min(guc, ...akis.gucler) >= 80;
        const yeni = kesildi || artti || surekli;
        akis = {
            an, guc, yon,
            bas: yeni ? an : akis.bas,
            gucler: kesildi ? [guc] : [...akis.gucler.slice(-3), guc],
            toplam: yeni ? guc : akis.toplam + guc,
            hizlar: kesildi ? [hiz] : [...akis.hizlar.slice(-3), hiz],
            harcandi: akis.harcandi && !yeni,
        };
        if (kaydirici.programli || menuAcik()) return;
        const yut = () => { e.preventDefault(); e.stopImmediatePropagation(); };
        cancelAnimationFrame(serbest); serbest = 0; // sayfayı iki hareket birden çekmesin
        if (yon > 0) {
            tut = null;
            if (hedef !== null && x > SON) { sira = 0; dur(); } // aşağıdan gelirken geri dönüldü: sayfa yine tarayıcının
        }
        if (hedef === null) {
            const s = yer();
            if (disinda(s, yon)) { if (akis.harcandi && s < SON + 0.02) yut(); return; }
        }
        yut();
        if (akis.harcandi || akis.toplam < 10) return; // bitmiş kaydırmanın kuyruğu ya da ufak titreme
        akis.harcandi = true; tut = null;
        iste(yon);
    };
    const tus = (e) => {
        const yon = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 }[e.key];
        if (!yon || kisa.matches || e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented || kaydirici.programli || menuAcik()) return;
        if (e.target.closest?.('input, textarea, select, [contenteditable]') || (e.key === ' ' && e.target.closest?.('button, a, [role="button"]'))) return;
        if (hedef === null && disinda(yer(), yon)) return;
        e.preventDefault();
        if (!e.repeat || hedef === null) iste(yon);
    };

    olc();
    if (!fare) kartAl(window.scrollY > bas + 6.01 * boy);
    kaydi();
    const yenile = () => { olc(); if (hedef === null && !cek) { onceki = null; kaydi(); } };
    const ro = new ResizeObserver(yenile);
    ro.observe(document.body);
    window.addEventListener('resize', yenile);
    window.addEventListener('scroll', kaydi, { passive: true });
    window.addEventListener('touchstart', basla, { passive: true });
    window.addEventListener('touchend', birak, { passive: true });
    window.addEventListener('touchcancel', birak, { passive: true });
    if (fare) {
        window.addEventListener('wheel', teker, { passive: false, capture: true });
        window.addEventListener('keydown', tus);
    }
    return () => {
        dur(); cancelAnimationFrame(nabiz); cancelAnimationFrame(serbest); clearTimeout(bekle); clearTimeout(siraZaman); ro.disconnect();
        tutBirak(); kaydirici.menuBitti = null; kartKutusu?.classList.remove('cal-sahne--acik'); kok.classList.remove('durakli', 'son-durak');
        window.removeEventListener('resize', yenile);
        window.removeEventListener('scroll', kaydi);
        window.removeEventListener('touchstart', basla);
        window.removeEventListener('touchmove', oynat);
        window.removeEventListener('touchend', birak);
        window.removeEventListener('touchcancel', birak);
        window.removeEventListener('wheel', teker, { capture: true });
        window.removeEventListener('keydown', tus);
    };
}
