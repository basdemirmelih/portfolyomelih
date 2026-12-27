import React, { useEffect, useRef } from 'react';
import { acilisBitti } from './acilis';

// Hangi kar dokusu kullanılsın: 'kar' (önceki doku + Igloo'daki gibi büyük kar tepeleri),
// 'igloo' (üç katmanlı deneme) ya da
// 'eski' (bir önceki tek katmanlı rölyef). Geri dönmek için yalnızca bunu değiştirmek yeterli.
export const DOKU = 'kar';

// Arka plan katmanları (hepsi sabit ve içeriğin altında):
// kar-zemin: açık bölümlerde kar dokusu, kar-sis: üstte uzak sis.

// Dokular hazır dosyadır (araclar/kar-dokusu.js üretir). Her yenilemede hesaplanırken giriş animasyonu takılıyordu.
const DOKULAR = { '--kar-tepe': '/images/kar-tepe.webp', '--kar-rolyef': '/images/kar-rolyef.webp', '--kar-tane': '/images/kar-tane.webp' };

const Zemin = () => {
    const zemin = useRef(null);

    useEffect(() => {
        if (DOKU !== 'kar') return undefined;
        let iptal = false;
        // Yalnızca açık bölümlerde görünürler: açılıştan sonra sırayla inip çözülürler
        acilisBitti.then(async () => {
            for (const [ad, yol] of Object.entries(DOKULAR)) {
                const img = new Image();
                img.src = yol;
                try { await img.decode(); } catch (e) { continue; } // inmezse zemin sade kalır
                if (iptal || !zemin.current) return;
                zemin.current.style.setProperty(ad, `url(${yol})`);
            }
        });
        return () => { iptal = true; };
    }, []);

    return (
        <>
            <div className="kar-zemin" ref={zemin} data-doku={DOKU} aria-hidden="true" />
            <div className="kar-sis" aria-hidden="true" />
        </>
    );
};

export default Zemin;
