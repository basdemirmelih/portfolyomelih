/* eslint-disable no-restricted-globals */
// Şekil noktaları ayrı bir iş parçacığında hazırlanır: 3B model oluşturma ve binlerce noktanın
// örneklenmesi telefonda yüzlerce milisaniye sürebiliyor; ana iş parçacığında yapılınca kaydırma donuyordu.
// Gelen: { adet, isler: [sahnedeki sıra, ...] }
// Giden: her şekil için { i, konum, normal } (diziler kopyalanmadan aktarılır)
import { SEKILLER, ornekle } from '../../three/sekiller';

self.onmessage = ({ data }) => {
    const { adet, isler } = data;
    isler.forEach((i) => {
        const s = ornekle(SEKILLER[i], adet);
        self.postMessage({ i, konum: s.konum, normal: s.normal }, [s.konum.buffer, s.normal.buffer]);
    });
};
