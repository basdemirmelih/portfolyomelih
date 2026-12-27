// Telefonda Hakkımda'nın temposu. Konum "durak" birimiyle ölçülür: 0 üstteki sayfa, 1-3 başlıklar,
// 4 kısa bilgiler, 5 Çalışmalar. İki durak arası her zaman 1'dir.

// Durakların bölüm başından uzaklığı, sahne boyu cinsinden
export const DURAKLAR = [0, 1, 2.52, 3.8, 4.8, 6];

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

// Film kareleri eşit aralıkla ilerlerse sarmal gözde bir hızlanıp bir yavaşlar: açıklık büyürken aynı kare
// farkı ekranda çok daha fazla yer kaplar. Bu kareler, ekrandaki hareketin ölçümünden seçildi: her satır
// (iki durak arası) eşit adımlara bölünür ve her adımda göze görünen hareket aynıdır.
const KARELER = [
    [0, 3.3, 5.1, 7.1, 9.3, 11.6, 14, 16.7, 19.6, 22.8, 26.3, 29.9, 33.7, 37.7, 42.2, 47.6, 52],
    [52, 55.3, 58.7, 60.2, 61.5, 62.6, 63.8, 65, 66.4, 68, 70.1, 73, 77.4, 81.7, 87.1, 92.6, 96],
    [96, 99.6, 102.9, 104.4, 105.6, 106.8, 107.9, 109, 110.4, 112, 114.2, 118, 122.2, 126.2, 131.2, 136.6, 140],
    [140, 143.4, 146.6, 148.1, 149.3, 150.4, 151.4, 152.4, 153.4, 154.4, 155.4, 156.4, 157.4, 158.5, 159.8, 161.4, 165],
    [165, 172.9, 177.7, 181.6, 184.9, 187.7, 190.2, 192.4, 194.4, 196.3, 198.1, 199.7, 205],
];
export const durakKaresi = (x) => {
    const s = Math.max(0, Math.min(5, x));
    const k = Math.min(4, Math.floor(s));
    const t = KARELER[k]; const q = (s - k) * (t.length - 1); const i = Math.min(t.length - 2, Math.floor(q));
    return t[i] + (t[i + 1] - t[i]) * (q - i);
};

// Hangi metin ekranda: 0,1,2 perdeler, 3 kısa bilgiler, buçuklar aradaki geçiş (yazı yok, yalnızca sarmal)
const SINIR = [[0.8, -1], [1.2, 0], [1.66, 0.5], [2.2, 1], [2.66, 1.5], [3.2, 2], [3.62, 2.5], [4.45, 3], [Infinity, 3.5]];
export const durakMetni = (x) => SINIR.find(([s]) => x < s)[1];

export const dokunmatikDuraklar = () => window.matchMedia('(pointer: coarse) and (min-height: 541px)').matches;
