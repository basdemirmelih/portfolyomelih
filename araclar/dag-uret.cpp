// Hakkımda bölümünün sıradağını üretir (siteye dahil değildir; çıktısı public/images/dag-*.webp).
// 1) sırtlı gürültüyle kaba arazi  2) su damlası erozyonu  3) güneş + gökyüzü ışığı, gölge, sis ile çizim
// Derleme ve kullanım: araclar/dag-uret.sh
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <random>
#include <algorithm>
#include <string>
using namespace std;
typedef float F;
struct V { F x, y, z; };
static V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static V operator*(V a, F s) { return {a.x * s, a.y * s, a.z * s}; }
static F dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static V norm(V a) { return a * (1 / sqrtf(dot(a, a))); }
static V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static F sat(F v) { return min(1.f, max(0.f, v)); }
static F ss(F a, F b, F v) { v = sat((v - a) / (b - a)); return v * v * (3 - 2 * v); }
static F mix(F a, F b, F t) { return a + (b - a) * t; }

static unsigned hsh(int x, int y) { unsigned h = x * 374761393u + y * 668265263u; h = (h ^ (h >> 13)) * 1274126177u; return h ^ (h >> 16); }
static F gn(F x, F y) { // gradyan gürültüsü, -1..1
    int i = (int)floorf(x), j = (int)floorf(y); F fx = x - i, fy = y - j;
    auto g = [&](int a, int b) { F t = (hsh(i + a, j + b) & 0xffff) * (6.2831853f / 65536); return cosf(t) * (fx - a) + sinf(t) * (fy - b); };
    F u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    return 1.5f * mix(mix(g(0, 0), g(1, 0), u), mix(g(0, 1), g(1, 1), u), v);
}
static F fbm(F x, F y, int o) { F s = 0, a = .5; while (o--) { s += a * gn(x, y); F t = x * 1.6f - y * 1.2f + 3.1f; y = x * 1.2f + y * 1.6f + 7.7f; x = t; a *= .5f; } return s; }
static F sirt(F x, F y, int o) { // sırtlı çoklu fraktal, 0..~1
    F s = 0, a = .55f, w = 1;
    while (o--) { F n = 1 - fabsf(gn(x, y)); n *= n; n *= w; w = sat(n * 1.7f); s += n * a; F t = x * 1.6f - y * 1.2f + 1.7f; y = x * 1.2f + y * 1.6f + 9.2f; x = t; a *= .46f; }
    return s;
}

const int N = 3600; const F BOY = 44; const F HC = BOY / N; // km
static vector<F> H;
static inline F &at(int x, int z) { return H[z * N + x]; }
static F yuk(F x, F z) { // dünya -> yükseklik
    F gx = (x + BOY / 2) / HC, gz = (z + 2) / HC;
    gx = min(max(gx, 1.f), N - 3.f); gz = min(max(gz, 1.f), N - 3.f);
    int i = (int)gx, j = (int)gz; F u = gx - i, v = gz - j;
    return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
}
static F tepe(F x, F z, F cx, F cz, F r, F h) { F d = hypotf(x - cx, z - cz) / r; return h * expf(-d * 1.35f) ; }

static void araziKur() {
    H.resize(N * N);
#pragma omp parallel for
    for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) {
        F x = i * HC - BOY / 2, z = j * HC - 2;
        F wx = x + 1.1f * fbm(x * .16f + 5, z * .16f, 4), wz = z + 1.1f * fbm(x * .16f - 9, z * .16f + 4, 4);
        F r = sirt(wx * .23f + 2.3f, wz * .23f + 1.1f, 9);
        // Kompozisyon: önde alçak sırtlar, ortada ana kütle (kelime arkasında), geride uzak sıradağ
        F ana = tepe(wx, wz, -5.2f, 13.0f, 4.4f, 1.55f) + tepe(wx, wz, 4.4f, 14.0f, 4.4f, 2.7f) + tepe(wx, wz, -.8f, 16.5f, 3.4f, 1.6f)
              + tepe(wx, wz, 9.8f, 15.5f, 4.2f, 2.0f) + tepe(wx, wz, -11.f, 16.f, 4.4f, 2.1f) + tepe(wx, wz, 15.5f, 18.f, 4.f, 2.0f);
        F uzak = 2.6f * ss(23, 33, z);
        F on = tepe(wx, wz, -4.3f, 6.4f, 1.7f, 1.7f) + tepe(wx, wz, 4.9f, 7.0f, 1.8f, 1.6f) + tepe(wx, wz, .9f, 9.2f, 1.5f, .8f);
        F genlik = .30f + .62f * ana + .75f * uzak + .62f * on;
        at(i, j) = genlik * (.22f + 1.45f * r) + .16f * ana;
    }
}
static void erozyon(int adet) { // damlacık erozyonu (hücre biriminde çalışır)
    F k = 1 / HC; for (F &h : H) h *= k;
    const int R = 3; vector<pair<int, F>> firca; F tw = 0;
    for (int b = -R; b <= R; b++) for (int a = -R; a <= R; a++) { F w = R - hypotf(a, b); if (w > 0) { firca.push_back({b * N + a, w}); tw += w; } }
    for (auto &p : firca) p.second /= tw;
    int dilim = 64;
#pragma omp parallel for schedule(dynamic)
    for (int d = 0; d < dilim; d++) {
        mt19937 g(d * 7 + 1); uniform_real_distribution<F> U(R + 2, N - R - 3);
        for (int n = 0; n < adet / dilim; n++) {
            F x = U(g), y = U(g), dx = 0, dy = 0, v = 1, su = 1, yk = 0;
            for (int s = 0; s < 72; s++) {
                int i = (int)x, j = (int)y; F u = x - i, w = y - j; F *p = &at(i, j);
                F a = p[0], b = p[1], c = p[N], e = p[N + 1];
                F gx = (b - a) * (1 - w) + (e - c) * w, gy = (c - a) * (1 - u) + (e - b) * u, h = mix(mix(a, b, u), mix(c, e, u), w);
                dx = dx * .08f - gx * .92f; dy = dy * .08f - gy * .92f; F l = hypotf(dx, dy); if (l < 1e-6f) break; dx /= l; dy /= l;
                x += dx; y += dy; if (x < R + 2 || y < R + 2 || x > N - R - 3 || y > N - R - 3) break;
                int i2 = (int)x, j2 = (int)y; F u2 = x - i2, w2 = y - j2; F *q = &at(i2, j2);
                F dh = mix(mix(q[0], q[1], u2), mix(q[N], q[N + 1], u2), w2) - h;
                F kap = max(-dh * v * su * 3.2f, .01f);
                if (yk > kap || dh > 0) { F m = dh > 0 ? min(dh, yk) : (yk - kap) * .25f; yk -= m; p[0] += m * (1 - u) * (1 - w); p[1] += m * u * (1 - w); p[N] += m * (1 - u) * w; p[N + 1] += m * u * w; }
                else { F m = min((kap - yk) * .28f, -dh); for (auto &f : firca) p[f.first] -= m * f.second; yk += m; }
                v = sqrtf(max(0.f, v * v - dh * 1.2f)); su *= .985f;
            }
        }
    }
    for (F &h : H) h *= HC;
}
static void incelt() { // erozyonun ölçeğinden küçük kaya yapısı: yalnızca dik yüzlerde
    vector<F> K = H;
#pragma omp parallel for
    for (int j = 4; j < N - 4; j++) for (int i = 4; i < N - 4; i++) {
        F x = i * HC - BOY / 2, z = j * HC - 2;
        F gx = (K[j * N + i + 3] - K[j * N + i - 3]) / (6 * HC), gz = (K[(j + 3) * N + i] - K[(j - 3) * N + i]) / (6 * HC);
        F dik = ss(.55f, 1.3f, hypotf(gx, gz));
        F wx = x + .10f * fbm(x * 3, z * 3, 3), wz = z + .10f * fbm(x * 3 + 7, z * 3, 3);
        at(i, j) += dik * (.17f * (sirt(wx * 2.6f, wz * 2.6f, 6) - .45f) + .05f * (sirt(wx * 9, wz * 9, 4) - .45f)) + (1 - dik) * .006f * fbm(x * 7, z * 7, 4);
    }
}
static V normal(F x, F z, F e) { return norm({yuk(x - e, z) - yuk(x + e, z), 2 * e, yuk(x, z - e) - yuk(x, z + e)}); }

int main(int ac, char **av) {
    string cikti = av[1]; int W = atoi(av[2]), Y = atoi(av[3]), SS = atoi(av[4]);
    const char *onb = "/tmp/dag-arazi.bin"; FILE *fb = ac > 5 ? fopen(onb, "rb") : 0;
    if (fb) { H.resize(N * N); if (fread(H.data(), 4, N * N, fb)) {} fclose(fb); }
    else { araziKur(); erozyon(9000000); incelt(); fb = fopen(onb, "wb"); fwrite(H.data(), 4, N * N, fb); fclose(fb); }
    F oH = 0; for (int i = 0; i < 40; i++) oH = max(oH, yuk((i - 20) * .05f, .3f));
    V ro = {0, max(oH + .35f, 1.75f), 0};
    V ile = norm({0, -.045f, 1}), sag = norm(cross({0, 1, 0}, ile)), yu = cross(ile, sag);
    V gunes = norm({-.80f, .40f, -.30f});
    const F UFUK = .5f; // görüntüde ufkun üstten oranı
    F aralik[3][3] = {{18.5f, 60, 60}, {5.2f, 21, 23.5f}, {.05f, 6.7f, 7.6f}};
    for (int k = 0; k < 3; k++) {
        vector<unsigned char> im(W * Y * 4);
#pragma omp parallel for schedule(dynamic, 4)
        for (int py = 0; py < Y; py++) for (int px = 0; px < W; px++) {
            F R = 0, G = 0, B = 0, A = 0;
            for (int s = 0; s < SS * SS; s++) {
                F u = (px + (s % SS + .5f) / SS - W * .5f) / Y, v = (Y * UFUK - (py + (s / SS + .5f) / SS)) / Y;
                V rd = norm(ile * 1.62f + sag * u + yu * v);
                F t = aralik[k][0], h = 0; bool ic = true, vur = false; F oncekiT = t;
                for (int n = 0; n < 900 && t < aralik[k][2]; n++) {
                    V q = ro + rd * t; if (q.y > 5.5f && rd.y > 0) break;
                    h = q.y - yuk(q.x, q.z);
                    if (ic) { if (h < 0) { t += .03f; continue; } ic = false; }
                    if (h < .0006f * t) { vur = true; break; }
                    oncekiT = t; t += max(.35f * h, .0012f * t);
                }
                if (!vur) continue;
                for (int n = 0; n < 6; n++) { F m = (oncekiT + t) / 2; V q = ro + rd * m; (q.y < yuk(q.x, q.z) ? t : oncekiT) = m; }
                V p = ro + rd * t; F e = max(HC * .8f, t * .0011f);
                V nk = normal(p.x, p.z, HC * 3.5f), n0 = normal(p.x, p.z, e);
                // Kar: yatık ve çukur yerlerde birikir; dik yüzler ve rüzgârın süpürdüğü sırtlar kayadır
                F cuk = (yuk(p.x + .12f, p.z) + yuk(p.x - .12f, p.z) + yuk(p.x, p.z + .12f) + yuk(p.x, p.z - .12f)) / 4 - p.y;
                F gur = fbm(p.x * 5, p.z * 5, 4) * .16f + fbm(p.x * 30, p.z * 30 + p.y * 22, 4) * .30f;
                F kar = ss(.58f, .72f, n0.y * .72f + nk.y * .28f + gur + cuk * 2.4f);
                // İnce yüzey: kayada katman ve çatlak, karda rüzgâr dalgası
                F f = 34, d = .012f;
                auto ince = [&](F x, F z) { F yy = p.y * 60 + 3 * fbm(x * 4, z * 4, 2); return mix(.019f * fbm(x * f, z * f + yy * .12f, 5) + .0014f * sinf(yy), .0011f * fbm(x * 22 + z * 9, z * 46, 3), kar); };
                F yak = expf(-t * .03f), i0 = ince(p.x, p.z);
                V n = norm({n0.x - (ince(p.x + d, p.z) - i0) / d * yak, n0.y, n0.z - (ince(p.x, p.z + d) - i0) / d * yak});
                F ndl = dot(n, gunes), gol = 1;
                if (dot(n0, gunes) > -.1f) for (F l = .02f; l < 9; ) { V q = p + n0 * .006f + gunes * l; F hh = q.y - yuk(q.x, q.z); gol = min(gol, sat(.5f + hh / (l * .045f))); if (gol <= 0 || q.y > 5.5f) break; l += max(.012f + l * .03f, hh * .4f); } else gol = 0;
                gol = gol * gol * (3 - 2 * gol);
                F ao = 0; for (int a = 0; a < 10; a++) { F th = a * .628f + .3f, ca = cosf(th), sa = sinf(th), mx = 0; for (F l = .03f; l < 2.6f; l *= 1.75f) mx = max(mx, (yuk(p.x + ca * l, p.z + sa * l) - p.y) / l); ao += 1 - mx / sqrtf(1 + mx * mx); }
                ao /= 10; ao = ao * ao;
                F kt = .085f + .05f * fbm(p.x * 9, p.y * 22, 3) + .03f * fbm(p.x * 60, p.z * 60, 2);
                V alb = {mix(kt, .86f, kar), mix(kt * 1.01f, .875f, kar), mix(kt * 1.07f, .90f, kar)};
                F gd = mix(sat(ndl), sat(ndl * .88f + .12f), kar) * gol;
                F gok = ao * (.55f + .45f * n.y), sek = .06f * (1 - n.y * .5f) * ao;
                V c = {alb.x * (gd * 1.75f + gok * .24f + sek), alb.y * (gd * 1.70f + gok * .265f + sek), alb.z * (gd * 1.61f + gok * .31f + sek)};
                // Hava: uzaklıkla açılan pus + vadiyi dolduran alçak sis (yoğunluk yükseklikle üstel azalır)
                F sis = 1 - expf(-powf(t * .021f, 1.6f));
                F b = 3.4f, y0 = .70f, dy = rd.y; F yol = fabsf(dy * b * t) < 1e-3f ? expf(-(ro.y - y0) * b) * t : expf(-(ro.y - y0) * b) * (1 - expf(-dy * b * t)) / (dy * b);
                F vadi = 1 - expf(-yol * (.34f + .2f * fbm(p.x * .7f, p.z * .7f, 3)));
                F top = 1 - (1 - sis) * (1 - vadi);
                V sr = {.64f, .675f, .72f};
                c = c * (1 - top) + sr * top;
                auto ton = [](F v) { v *= .98f; v = v * (1 + v * .22f) / (1 + v * .52f); v = powf(sat(v), 1 / 2.2f); return mix(v, v * v * (3 - 2 * v), .45f); };
                F a = 1 - ss(aralik[k][1], aralik[k][2], t); if (k == 0) a = 1 - ss(38, 60, t);
                a *= 1 - ss(.90f, .995f, top);
                R += ton(c.x) * a; G += ton(c.y) * a; B += ton(c.z) * a; A += a;
            }
            unsigned char *o = &im[(py * W + px) * 4]; F say = SS * SS;
            if (A > 0) { o[0] = R / A * 255 + .5f; o[1] = G / A * 255 + .5f; o[2] = B / A * 255 + .5f; } o[3] = A / say * 255 + .5f;
        }
        FILE *f = fopen((cikti + to_string(k) + ".rgba").c_str(), "wb"); fwrite(im.data(), 1, im.size(), f); fclose(f);
    }
}
