# -*- coding: utf-8 -*-
"""Danh sach thanh thep (toa do mm) va so lieu bang thong ke."""
import math
import calc as C


def up10(v): return math.ceil(v / 10 - 1e-9) * 10
def lo5(v): return math.floor(v / 5) * 5
def hi5(v): return math.ceil(v / 5) * 5


for c in C.dp_cuts + C.dc_cuts:
    c['Wr'] = up10(c['Wc'])


def q(w): return next(c for c in C.dp_cuts + C.dc_cuts if c['where'] == w)


class Bar:
    def __init__(s, no, txt, n, d, x0, x1, pos, hL=0, mult=2, lv=0):
        s.no, s.txt, s.n, s.d, s.x0, s.x1, s.pos, s.hL, s.mult, s.lv = no, txt, n, d, x0, x1, pos, hL, mult, lv

    @property
    def L(s): return s.x1 - s.x0 + s.hL


# ---------- DAM PHU (x tu truc A) ----------
L1, L2 = C.L1m, C.L2m
LT = 5 * L2
wc = C.bdc // 2 if C.bdc % 2 == 0 else C.bdc / 2        # nua be rong dam chinh
B1, B2, C1, C2 = L2 - wc, L2 + wc, 2 * L2 - wc, 2 * L2 + wc      # mep goi B, C
DP, DCC = C.DP, C.DC
d_gia = 12                                                # thep gia nhip bien dam phu


def noi(d):
    """Doan noi chong 1,2 L0,an, lam tron len 50."""
    return C.ceil50(1.2 * C.Rs * d / (4 * C.Rbond))


zB = B1 - C.k_dp * C.lb * 1000
dB, dC, dN, dG = DP['gb']['d1'], DP['gc']['d1'], DP['nb']['d1'], DP['ng']['d1']
t20 = lo5(zB - 20 * dB)
noi_gia = max(350, noi(d_gia) if d_gia > 12 else 350)
noi_dp = noi(min(dB, dC))
xn = L2 * 3 // 2                                          # diem noi giua nhip thu hai


def ex(w, o, k):
    """Diem cat thuc te = diem ly thuyet +- W."""
    v = o + k * (q(w)['x'] + 0) if 'Gối' in w else o + q(w)['x']
    v += k * q(w)['Wr']
    return lo5(v) if k < 0 else hi5(v)


def tt(n, d):
    return f'{n}Ø{d}'


def cot(D):
    return tt(D['n2'], D['d2']), D['n2'], D['d2']


dp = [
    Bar(1, tt(2, dN), 2, dN, -75, B1 + 15 * dN, 'd', 10 * dN),
    Bar(2, *cot(DP['nb']), ex('Nhịp biên – trái', 0, -1), ex('Nhịp biên – phải', 0, 1), 'd', lv=1),
    Bar(3, tt(2, d_gia), 2, d_gia, -75, t20 + noi_gia, 't'),
    Bar(4, tt(2, dB), 2, dB, t20, xn + noi_dp // 2, 't'),
    Bar(5, *cot(DP['gb']), ex('Gối B – trái', B1, -1), ex('Gối B – phải', B2, 1), 't', lv=1),
    Bar(6, tt(2, dG), 2, dG, B2 - 15 * dG, C1 + 15 * dG, 'd', mult=3),
    Bar(7, *cot(DP['ng']), ex('Nhịp thứ 2 – trái', B2, -1), ex('Nhịp thứ 2 – phải', B2, 1), 'd', mult=3, lv=1),
    Bar(8, tt(2, dC), 2, dC, xn - noi_dp // 2, xn + L2 + noi(dC) // 2, 't'),
    Bar(9, *cot(DP['gc']), ex('Gối C – trái', C1, -1), ex('Gối C – phải', C2, 1), 't', lv=1),
]
for b in dp:
    b.x0, b.x1 = round(b.x0), round(b.x1)


def fill(a, b, s):
    n = max(1, math.ceil((b - a) / s - 1e-9))
    return [a + (b - a) * i / n for i in range(1, n)]


s1p, s2p = int(C.st_dp_goi['s']), int(C.st_dp_nhip['s'])
n1p = math.ceil((C.lb * 1000 / 4 - 50) / s1p) + 1         # so dai moi doan gan goi
dp_dai, dp_vung = [], []
for k in range(5):
    f0 = 100 if k == 0 else L2 * k + wc
    f1 = LT - 100 if k == 4 else L2 * (k + 1) - wc
    z1 = [f0 + 50 + s1p * i for i in range(n1p)]
    z2 = [f0 + f1 - x for x in reversed(z1)]
    dp_dai += z1 + fill(z1[-1], z2[0], s2p) + z2
    dp_vung += [(z1[0], z1[-1], s1p), (z1[-1], z2[0], s2p), (z2[0], z2[-1], s1p)]
dp_dai_L = 2 * (C.bdp - 50 + C.hdp - 50) + 20 * C.d_dp_st

# ---------- DAM CHINH (x tu truc 1) ----------
LN = 3 * L1


def qd(w, k):
    v = q(w)['x'] + k * q(w)['Wr']
    return lo5(v) if k < 0 else hi5(v)


t28 = qd('Gối B – trái (đợt 3)', -1)
cb_l, cb_r = C.dc_cuts[0], C.dc_cuts[1]     # nhip bien trung ten voi dam phu -> lay truc tiep
cm_l, cm_r = q('Nhịp giữa – trái'), q('Nhịp giữa – phải')
dG1, dN1, dM1 = DCC['g']['d1'], DCC['nb']['d1'], DCC['ng']['d1']
noi_dc, noi_gia_dc = noi(dG1), noi(C.d_gia_dc)
xg = LN * 3 // 2
e_ = noi_dc // 2 + 100
co_gia_giua = C.hdc >= 700                  # cot cau tao giua chieu cao dam
dc = [
    Bar(1, tt(4, dN1), 4, dN1, -75, LN - 200 + 15 * dN1, 'd', 10 * dN1),
    Bar(2, *cot(DCC['nb']), lo5(cb_l['x'] - cb_l['Wr']), hi5(cb_r['x'] + cb_r['Wr']), 'd', lv=1),
    Bar(3, tt(2, C.d_gia_dc), 2, C.d_gia_dc, -75, t28 + noi_gia_dc, 't', 15 * C.d_gia_dc),
    Bar(4, *cot(DCC['g']), qd('Gối B – trái (đợt 1)', -1), qd('Gối B – phải (đợt 1)', 1), 't', lv=2),
    Bar(5, tt(2, dG1), 2, dG1, qd('Gối B – trái (đợt 2)', -1), qd('Gối B – phải (đợt 2)', 1), 't', lv=1),
    Bar(6, tt(1, dG1), 1, dG1, t28, xg + e_ + noi_dc, 't'),
    Bar(7, tt(1, dG1), 1, dG1, t28, xg - e_, 't'),
    Bar(8, tt(2, dM1), 2, dM1, LN + 200 - 15 * dM1, 2 * LN - 200 + 15 * dM1, 'd', mult=1),
    Bar(9, *cot(DCC['ng']), qd('Nhịp giữa – trái', -1), qd('Nhịp giữa – phải', 1), 'd', mult=1, lv=1),
]
if co_gia_giua:
    dc.append(Bar(10, '2Ø12', 2, 12, -75, LN + 215, 's', mult=3))
for b in dc:
    b.x0, b.x1 = round(b.x0), round(b.x1)
for nm_, bs_ in (('Dầm phụ', dp), ('Dầm chính', dc)):
    for b in bs_:
        if b.L > 11700:
            C.CANH_BAO.append(f'{nm_}: thanh số {b.no} dài {b.L} mm, vượt cây thép 11,7 m nên phải nối.')

s1c, sAc, s2c = int(C.st_dc_goi['s']), int(C.st_dc_A['s']), int(C.st_dc_nhip['s'])
nt = C.n_treo
hp = C.bdp / 2


def span_dai(f0, f1, s, treo0, treo1):
    a = f0 + (50 * nt + s if treo0 else 50)
    b = f1 - (50 * nt + s if treo1 else 50)
    dc_vung.append((a, b, s))
    return [a] + fill(a, b, s) + [b]


dc_dai, dc_treo, dc_vung = [], [], []
for k in range(3):
    o = LN * k
    f0, f1 = o + (100 if k == 0 else 200), o + LN - (100 if k == 2 else 200)
    d1, d2 = o + L1, o + 2 * L1
    dc_dai += span_dai(f0, d1 - hp, sAc if k == 0 else s1c, 0, 1) + span_dai(d1 + hp, d2 - hp, s2c, 1, 1) \
        + span_dai(d2 + hp, f1, sAc if k == 2 else s1c, 1, 0)
    for d in (d1, d2):
        dc_treo += [d - hp - 50 * i for i in range(nt, 0, -1)] + [d + hp + 50 * i for i in range(1, nt + 1)]
dc_dai_L = 2 * (C.bdc - 50 + C.hdc - 25 - C.cover_dc_t) + 20 * C.d_dc_st

# ---------- SAN ----------


def cnt(L, s): return int((L - 100) // s) + 1


clr_x = [L2 - 100 - wc] + [L2 - 2 * wc] * 3 + [L2 - 100 - wc]
clr_y = [L1 - 100 - hp] + [L1 - C.bdp] * 7 + [L1 - 100 - hp]
clr_x, clr_y = [round(x) for x in clr_x], [round(y) for y in clr_y]
def nx(s): return sum(cnt(l, s) for l in clr_x)
def ny(s): return sum(cnt(l, s) for l in clr_y)


(d1s, s1s), (d2s, s2s), (dct, sct), (dpb, spb) = C.slab_choice[0], C.slab_choice[2], C.ct, C.pb
lm, lt, lv = C.lv_mu, C.lv_ct, C.lv_tg
hk = C.hb - 30                                  # moc vuong thep mu


def mh(d): return round(7.5 * d)                # moc tron thep tron


def ben(v): return int((v - 50) // spb) + 1     # so thanh giu thep mu moi ben goi


san = [  # so hieu, d, doan thang, moc moi dau, loai, so luong, ghi chu
    (1, d1s, L1 + 85, mh(d1s), 'bot', 2 * nx(s1s), 'lớp dưới, nhịp biên'),
    (2, d2s, L1, mh(d2s), 'bot', 7 * nx(s2s), 'lớp dưới, nhịp giữa'),
    (3, d1s, 2 * lm + C.bdp, hk, 'top', 2 * nx(s1s), 'mũ trên dầm phụ thứ nhất'),
    (4, d2s, 2 * lm + C.bdp, hk, 'top', 6 * nx(s2s), 'mũ trên các dầm phụ giữa'),
    (5, dct, lv + 185, hk, 'top', 2 * nx(sct) + 2 * ny(sct), 'mũ tại tường biên'),
    (6, dct, 2 * lt + C.bdc, hk, 'top', 4 * ny(sct), 'mũ trên dầm chính'),
    (7, dpb, L2 + 85, mh(dpb), 'bot', sum(cnt(y, spb) for y in clr_y) * 5, 'phân bố lớp dưới'),
    (8, dpb, L2, mh(dpb), 'bot', (8 * 2 * ben(lm) + 2 * ben(lv)) * 5, 'giữ thép mũ 3, 4, 5'),
    (9, dpb, L1, mh(dpb), 'bot', (4 * 2 * ben(lt) + 2 * ben(lv)) * 9, 'giữ thép mũ 5, 6'),
]
SAN = {r[0]: r for r in san}


def nhan(n):
    """Nhan Ø..a.. cua thanh san."""
    return {1: f'Ø{d1s}a{s1s}', 2: f'Ø{d2s}a{s2s}', 3: f'Ø{d1s}a{s1s}', 4: f'Ø{d2s}a{s2s}', 5: f'Ø{dct}a{sct}', 6: f'Ø{dct}a{sct}'}.get(n, f'Ø{dpb}a{spb}')


def kg(d): return math.pi * d * d / 4 * 7850 / 1e6


def rows_san():
    return [(n, d, L, m, k, L + 2 * m, sl, sl, sl * (L + 2 * m) / 1000) for n, d, L, m, k, sl, _ in san]


def rows_beam(bars, nb, d, w, h, L, n):
    r = [(b.no, b.d, b.x1 - b.x0, (b.hL, 0), b.pos, b.L, b.n * b.mult, b.n * b.mult * nb, b.n * b.mult * nb * b.L / 1000) for b in bars]
    r.append((len(bars) + 1, d, (w, h), None, 'dai', L, n, n * nb, n * nb * L / 1000))
    return r


def r_dp(): return rows_beam(dp, 8, C.d_dp_st, C.bdp - 50, C.hdp - 50, dp_dai_L, len(dp_dai))
def r_dc(): return rows_beam(dc, 4, C.d_dc_st, C.bdc - 50, C.hdc - 25 - C.cover_dc_t, dc_dai_L, len(dc_dai) + len(dc_treo))


def tong(rows):
    t = {}
    for r in rows:
        t[r[1]] = t.get(r[1], 0) + r[-1]
    return {d: (l, l * kg(d)) for d, l in sorted(t.items())}
