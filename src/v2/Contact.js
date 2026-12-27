import React, { useEffect, useRef, useState } from 'react';
import { kisi, baglantilar } from '../data';
import { gsap, hareketAzalt, git } from '../lib/anim';
import { useBelir } from '../lib/belir';
import Izgara from './Izgara';

// Mektuptaki "… için yazıyorum" boşluğu
const KONULAR = ['Bir iş', 'Bir staj', 'Bir proje', 'Tanışmak'];
const NOT = 'Eklemek istediğiniz bir şey var mı?';

// Yazı kadar yer kaplayan boşluk: gizli eşi (::after) genişliği belirler
const Bosluk = ({ deger, ipucu, children }) => (
    <span className={`bosluk ${deger ? 'bosluk--dolu' : ''}`} data-deger={deger || ipucu}>{children}</span>
);

const Contact = () => {
    const kok = useRef(null);
    const [ad, setAd] = useState('');
    const [mesaj, setMesaj] = useState('');
    const [gonderen, setGonderen] = useState('');
    const [tuzak, setTuzak] = useState(''); // botlar için gizli alan; insanlar boş bırakır
    const [durum, setDurum] = useState('bos'); // bos | gonderiliyor | gonderildi | onay | hata
    const [kopyalandi, setKopyalandi] = useState(false);
    const [konu, setKonu] = useState(KONULAR[0]);
    const [giden, setGiden] = useState(''); // gönderenin adı: teşekkürde kullanılır

    // "BANA ULAŞABİLİRSİNİZ" satırı tam genişliğe otursun (uzun olduğu için kendiliğinden küçülür).
    useEffect(() => {
        const baslik = kok.current.querySelector('.iletisim-dev');
        const ic = baslik.querySelector('.iletisim-dev-ic');
        const ayarla = () => {
            baslik.style.setProperty('--dev-boyut', '100px');
            const w = ic.getBoundingClientRect().width;
            const hedef = baslik.getBoundingClientRect().width;
            if (w > 0) baslik.style.setProperty('--dev-boyut', `${(hedef / w) * 100 * 0.995}px`);
        };
        ayarla();
        document.fonts?.ready.then(ayarla);
        window.addEventListener('resize', ayarla);
        return () => window.removeEventListener('resize', ayarla);
    }, []);

    // Harfler maskeden yükselir, sütunlar satır satır gelir (v2.css, "Beliriş").
    useBelir(kok);

    // Başlık imlece tepki verir: yakındaki harfler taban çizgisinden yukarı uzar, uzaklaşınca yayla iner.
    // Harfler durulunca hesap da durur; dokunmatikte hiç kurulmaz.
    useEffect(() => {
        if (hareketAzalt() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
        const baslik = kok.current.querySelector('.iletisim-dev');
        const harfler = [...baslik.querySelectorAll('.harf')].map((el) => ({ el, x: 0, boy: 1, hiz: 0, hedef: 1 }));
        let calisiyor = false;
        const tik = (_t, dtMs) => {
            const dt = Math.min(dtMs / 1000, 1 / 40);
            let hareketli = false;
            harfler.forEach((h) => {
                h.hiz += (170 * (h.hedef - h.boy) - 15 * h.hiz) * dt;
                h.boy += h.hiz * dt;
                if (Math.abs(h.hedef - h.boy) + Math.abs(h.hiz) * 0.1 > 0.0015) hareketli = true;
                else { h.boy = h.hedef; h.hiz = 0; }
                h.el.style.transform = h.boy === 1 ? '' : `scaleY(${h.boy.toFixed(4)})`;
            });
            if (!hareketli) { gsap.ticker.remove(tik); calisiyor = false; }
        };
        const uyan = () => { if (!calisiyor) { calisiyor = true; gsap.ticker.add(tik); } };
        const gir = () => harfler.forEach((h) => {
            const r = h.el.getBoundingClientRect();
            h.x = r.left + r.width / 2;
        });
        const hareket = (e) => {
            const yaricap = window.innerWidth * 0.13;
            harfler.forEach((h) => {
                const u = Math.min(1, Math.abs(e.clientX - h.x) / yaricap);
                h.hedef = 1 + 0.3 * (0.5 + 0.5 * Math.cos(Math.PI * u));
            });
            uyan();
        };
        const cik = () => { harfler.forEach((h) => { h.hedef = 1; }); uyan(); };
        baslik.addEventListener('pointerenter', gir);
        baslik.addEventListener('pointermove', hareket, { passive: true });
        baslik.addEventListener('pointerleave', cik);
        return () => {
            gsap.ticker.remove(tik);
            baslik.removeEventListener('pointerenter', gir);
            baslik.removeEventListener('pointermove', hareket);
            baslik.removeEventListener('pointerleave', cik);
        };
    }, []);

    const kopyala = async () => {
        try {
            await navigator.clipboard.writeText(kisi.eposta);
            setKopyalandi(true);
            setTimeout(() => setKopyalandi(false), 2200);
        } catch (e) {
            window.location.href = `mailto:${kisi.eposta}`;
        }
    };

    // Mesaj FormSubmit üzerinden doğrudan e-posta kutusuna gönderilir (hesap gerektirmez).
    // İlk gönderimde FormSubmit, adrese bir kez "Activate" onay e-postası yollar; onaylandıktan
    // sonra bütün mesajlar doğrudan gelir. Servis yanıt vermezse e-posta uygulamasıyla açılır.
    const gonder = async (e) => {
        e.preventDefault();
        if (durum === 'gonderiliyor') return;
        setDurum('gonderiliyor');
        // Servis 15 saniyede yanıt vermezse istek iptal edilir; ziyaretçi sonsuza kadar beklemez.
        const iptal = new AbortController();
        const zamanAsimi = setTimeout(() => iptal.abort(), 15000);
        try {
            const yanit = await fetch(`https://formsubmit.co/ajax/${kisi.eposta}`, {
                method: 'POST',
                signal: iptal.signal,
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    ad,
                    konu: `${konu} için`,
                    eposta: gonderen,
                    mesaj: mesaj || '(ek mesaj yok)',
                    _subject: `Portfolyo: ${ad}, ${konu.toLocaleLowerCase('tr')} için yazdı`,
                    _replyto: gonderen,
                    _template: 'table',
                    _honey: tuzak,
                }),
            });
            const veri = await yanit.json().catch(() => ({}));
            const basarisiz = !yanit.ok || veri.success === 'false' || veri.success === false;
            // Form henüz onaylanmamışsa FormSubmit "Activation" yanıtı döner: mesaj iletilmez.
            if (basarisiz && /activat/i.test(veri.message || '')) { setDurum('onay'); return; }
            if (basarisiz) throw new Error(veri.message || 'gönderilemedi');
            setGiden(ad.trim().split(/\s+/)[0]);
            setDurum('gonderildi');
            setAd('');
            setGonderen('');
            setMesaj('');
        } catch (hata) {
            setDurum('hata');
        } finally {
            clearTimeout(zamanAsimi);
        }
    };

    const epostaUygulamasi = () => {
        const baslik = encodeURIComponent(`Portfolyo: ${ad}, ${konu.toLocaleLowerCase('tr')} için`);
        const govde = encodeURIComponent(`Merhaba, ben ${ad}. ${konu} için size yazıyorum.\n\n${mesaj}\n\n${ad}${gonderen ? ` (${gonderen})` : ''}`);
        window.location.href = `mailto:${kisi.eposta}?subject=${baslik}&body=${govde}`;
    };

    const kanallar = [
        { ad: 'CV’mi indir', href: '/cv/Melih_Basdemir_CV.pdf', indir: true },
        { ad: 'Telefon', href: kisi.telefonHref },
        ...baglantilar.map((b) => ({ ad: b.ad, href: b.href, dis: true })),
    ];

    return (
        <footer className="iletisim" id="iletisim" ref={kok} data-renk="gece" aria-labelledby="iletisim-baslik">
            <Izgara />
            <h2 id="iletisim-baslik" className="iletisim-dev" data-belir aria-label="Bana ulaşabilirsiniz">
                <span className="iletisim-dev-ic" aria-hidden="true">
                    {'BANA ULAŞABİLİRSİNİZ'.split('').map((h, i) => (
                        <span className="harf-kap" key={i} style={{ '--s': i }}>
                            {h === 'İ'
                                ? <span className="harf harf--i">I</span>
                                : <span className="harf">{h === ' ' ? ' ' : h}</span>}
                        </span>
                    ))}
                </span>
            </h2>

            {/* Form, yarısı yazılmış bir mektuptur: ziyaretçi yalnızca boşlukları doldurur */}
            <div className="iletisim-izgara" data-belir>
                {durum === 'gonderildi' ? (
                    <div className="mektup mektup--gitti" role="status">
                        <p className="mektup-metin">Mesajınız ulaştı{giden && `, ${giden}`}. Teşekkür ederim, genelde bir gün içinde dönerim.</p>
                        <button type="button" className="metin-dugme" onClick={() => setDurum('bos')}>Yeni mesaj yazın</button>
                    </div>
                ) : (
                    <form className="mektup sirali" onSubmit={gonder}>
                        <p className="durum"><span className="durum-nokta" aria-hidden="true" />İş, staj ve proje tekliflerine açığım</p>
                        <p className="mektup-metin">
                            Merhaba, ben{' '}
                            <span className="bitisik"><Bosluk deger={ad} ipucu="adınız soyadınız">
                                <input value={ad} onChange={(e) => setAd(e.target.value)} placeholder="adınız soyadınız" aria-label="Adınız soyadınız" required autoComplete="name" />
                            </Bosluk>.</span>{' '}
                            <Bosluk deger={konu}>
                                <select value={konu} onChange={(e) => setKonu(e.target.value)} aria-label="Ne için yazıyorsunuz">
                                    {KONULAR.map((k) => <option key={k}>{k}</option>)}
                                </select>
                            </Bosluk>{' '}
                            için size yazıyorum. Bana{' '}
                            <Bosluk deger={gonderen} ipucu="e-posta adresiniz">
                                <input type="email" value={gonderen} onChange={(e) => setGonderen(e.target.value)} placeholder="e-posta adresiniz" aria-label="E-posta adresiniz" required autoComplete="email" />
                            </Bosluk>{' '}
                            adresinden ulaşabilirsiniz.
                        </p>
                        <div className="bosluk bosluk--not" data-deger={mesaj ? `${mesaj} ` : NOT}>
                            <textarea value={mesaj} onChange={(e) => setMesaj(e.target.value)} placeholder={NOT} aria-label="Mesajınız (isteğe bağlı)" rows={1} />
                        </div>
                        <input
                            className="tuzak" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true"
                            value={tuzak} onChange={(e) => setTuzak(e.target.value)}
                        />
                        <div className="mektup-alt">
                            <button className="gonder" type="submit" disabled={durum === 'gonderiliyor'}>
                                {durum === 'gonderiliyor' ? 'Gönderiliyor…' : 'Gönder'}
                            </button>
                            <p className={`form-not form-not--${durum}`} role="status" aria-live="polite">
                                {(durum === 'hata' || durum === 'onay') ? (
                                    <>
                                        {durum === 'onay'
                                            ? 'Mesaj kutum şu an kurulum aşamasında, mesajınız iletilemedi.'
                                            : 'Mesaj şu an gönderilemedi.'}{' '}
                                        <button type="button" className="metin-dugme" onClick={epostaUygulamasi}>E-posta uygulamanızla gönderin</button>
                                    </>
                                ) : 'Genelde bir gün içinde dönerim.'}
                            </p>
                        </div>
                    </form>
                )}

                <div className="dogrudan sirali">
                    <h3 className="dogrudan-baslik">Doğrudan iletişim</h3>
                    <div className="eposta-kutu">
                        <a className="eposta" href={`mailto:${kisi.eposta}`}>{kisi.eposta}</a>
                        <button type="button" className="kopyala" onClick={kopyala} aria-live="polite">
                            {kopyalandi ? 'Kopyalandı' : 'Kopyala'}
                        </button>
                    </div>
                    <ul className="kanallar">
                        {kanallar.map((k) => (
                            <li key={k.ad}>
                                <a className="kanal" href={k.href} {...(k.dis ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...(k.indir ? { download: true } : {})}>
                                    {k.ad}
                                    <svg className={`kanal-ok ${k.indir ? 'kanal-ok--indir' : ''}`} viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                                        <path d="M6 18L18 6M9 6h9v9" fill="none" stroke="currentColor" strokeWidth="1.5" />
                                    </svg>
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>

            <div className="alt-satir">
                <p>© {new Date().getFullYear()} Melih Başdemir</p>
                <a href="https://github.com/basdemirmelih/portfolyomelih" target="_blank" rel="noopener noreferrer">Kaynak kodu</a>
                <button type="button" onClick={() => git('#basa')}>Başa dön ↑</button>
            </div>
        </footer>
    );
};

export default Contact;
