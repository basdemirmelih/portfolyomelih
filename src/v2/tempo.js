import { araDurum } from './gecitCizer';

// Hakkımda'nın temposu. Konum "durak" birimiyle ölçülür: -1 Yetenekler, 0 araç duvarı, 1-3 başlıklar,
// 4 kısa bilgiler, 5 Çalışmalar. İki durak arası her zaman 1'dir.

// Durakların bölüm başından uzaklığı, sahne boyu cinsinden
const DURAKLAR = [0, 1, 2.52, 3.8, 4.8, 6];

export const durakKonumu = (v) => { // sahne boyu -> durak birimi
    if (v <= 0) return v;
    if (v >= 6) return v - 1;
    const i = DURAKLAR.findIndex((d) => v < d);
    return i - 1 + (v - DURAKLAR[i - 1]) / (DURAKLAR[i] - DURAKLAR[i - 1]);
};
export const sahneKonumu = (x) => { // durak birimi -> sahne boyu
    if (x <= 0) return x;
    if (x >= 5) return x + 1;
    const i = Math.floor(x);
    return DURAKLAR[i] + (x - i) * (DURAKLAR[i + 1] - DURAKLAR[i]);
};

// Hareket eşit aralıkla ilerlerse sarmal gözde bir hızlanıp bir yavaşlar: açıklık büyürken aynı fark ekranda
// çok daha fazla yer kaplar. Bu sayılar ekrandaki hareketin ölçümünden seçildi: her satır (iki durak arası)
// eşit adımlara bölünür ve her adımda göze görünen hareket aynıdır.
// İlk ve son satır film karesidir, ortadakiler halkanın açılma oranıdır (gecitCizer.js: araDurum).
const ADIMLAR = [
    [0, 2.6, 4.1, 5.6, 7, 8.6, 10.3, 12.1, 13.9, 15.9, 18, 20.2, 22.7, 25.3, 27.9, 30.7, 33.7, 36.7, 40, 43.7, 48],
    [0, 0.012, 0.0242, 0.0369, 0.0503, 0.0647, 0.0804, 0.0975, 0.1165, 0.1377, 0.162, 0.1908, 0.2259, 0.2708, 0.331, 0.4118, 0.5481, 0.683, 0.7996, 0.9042, 1],
    [0, 0.011, 0.0223, 0.0341, 0.0466, 0.0601, 0.0748, 0.0912, 0.1094, 0.1301, 0.1539, 0.1821, 0.2171, 0.2624, 0.326, 0.4302, 0.583, 0.7073, 0.8148, 0.9112, 1],
    [0, 0.0284, 0.0588, 0.092, 0.1279, 0.1665, 0.2077, 0.2512, 0.2972, 0.3452, 0.3956, 0.4478, 0.5025, 0.5586, 0.6176, 0.6776, 0.7402, 0.8042, 0.8684, 0.934, 1],
    [166, 172.9, 177.7, 181.6, 184.9, 187.7, 190.2, 192.4, 194.4, 196.3, 198.1, 199.7, 205],
];
// Adımların arası kırıksız eğriyle doldurulur (tekdüze kübik): hız basamak basamak değişmez
const EGIMLER = ADIMLAR.map((t) => t.map((_, i) => {
    const a = i > 0 ? t[i] - t[i - 1] : t[1] - t[0];
    const b = i < t.length - 1 ? t[i + 1] - t[i] : a;
    return (2 * a * b) / (a + b);
}));
export const durakKaresi = (x) => {
    const s = Math.max(0, Math.min(5, x));
    const k = Math.min(4, Math.floor(s));
    const t = ADIMLAR[k]; const m = EGIMLER[k];
    const q = (s - k) * (t.length - 1); const i = Math.min(t.length - 2, Math.floor(q)); const u = q - i;
    const deger = t[i] * (1 + 2 * u) * (1 - u) ** 2 + m[i] * u * (1 - u) ** 2
        + t[i + 1] * u * u * (3 - 2 * u) + m[i + 1] * u * u * (u - 1);
    return k === 0 || k === 4 ? deger : araDurum(k - 1, deger);
};

// Hangi metin ekranda: 0,1,2 perdeler, 3 kısa bilgiler, buçuklar aradaki geçiş (yazı yok, yalnızca sarmal)
const SINIR = [[0.8, -1], [1.2, 0], [1.66, 0.5], [2.2, 1], [2.66, 1.5], [3.2, 2], [3.62, 2.5], [4.45, 3], [Infinity, 3.5]];
export const durakMetni = (x) => SINIR.find(([s]) => x < s)[1];

// Bir kaydırma = bir durak: telefonda parmak, bilgisayarda tekerlek, dokunmatik yüzey ve klavye (duraklar.js)
export const fareVar = () => window.matchMedia('(pointer: fine)').matches;
// Telefonda Çalışmalar ekrana yapışır ve aşağı kaydırma önce kartları yana kaydırır (aynı koşul v2.css'te)
export const telefon = () => window.matchMedia('(pointer: coarse) and (min-height: 541px)').matches;
export const duraklaIlerler = () => fareVar() || telefon();
