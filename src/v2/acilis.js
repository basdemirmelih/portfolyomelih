// Açılış: girişin animasyonunu ekran kartı oynatır (v2.css .giris--acilis); ağır hazırlıklar (parçacıklar, sarmal,
// kar dokuları) o bitene kadar bekler. Ziyaretçi daha önce kaydırır ya da dokunursa beklemeden başlarlar.
let coz;
export const acilisBitti = new Promise((r) => { coz = r; });
export const acilisiBitir = () => coz();

if (typeof window !== 'undefined') {
    ['wheel', 'touchstart', 'keydown'].forEach((ad) => window.addEventListener(ad, acilisiBitir, { once: true, passive: true }));
}

const enCok = (ms) => new Promise((r) => { setTimeout(r, ms); });

// Adın yazı tipi. Yalnızca fonts.ready yetmez: yazı daha hiç çizilmediyse beklenecek bir şey yok sayıp hemen döner.
const yazilar = typeof document !== 'undefined' && document.fonts?.load
    ? document.fonts.load('800 expanded 40px "Archivo"', 'BAŞDEMİR').then(() => document.fonts.ready).catch(() => {})
    : Promise.resolve();
export const yazilarHazir = Promise.race([yazilar, enCok(2500)]);

// Portre çözülmeden animasyon başlarsa ilk karesinde takılır
export const gorselHazir = (img) => Promise.race([img?.decode ? img.decode().catch(() => {}) : Promise.resolve(), enCok(2500)]);
