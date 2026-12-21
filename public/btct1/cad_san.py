# -*- coding: utf-8 -*-
"""Hinh phan BAN SAN + bang thong ke."""
import math
import numpy as np
import bo_tri
import calc as C
import inp
import thep as T
from cadlib import Fig, rong

_slot = [0]


def new(name, s):
    f = Fig(name, s, _slot[0])
    _slot[0] += 1
    return f


def vn(x, n=1):
    x = 0.0 if round(x, n) == 0 else x
    return f'{x:.{n}f}'.replace('.', ',')


L1, L2, hb, hp, wc = T.L1, T.L2, C.hb, T.hp, T.wc          # hp, wc: nua be rong dam phu, dam chinh
kx, ky = L2 / 6200, L1 / 2700                             # ti le hinh so voi bo so lieu goc
lm, lt, lv = T.lm, T.lt, T.lv                             # doan vuon thep mu
hsd = C.hdp - hb
X = [L2 * i for i in range(6)]
Y = [L1 * j for j in range(10)]
DC_, DP_ = f'{C.bdc}x{C.hdc}', f'{C.bdp}x{C.hdp}'
W, H = X[-1], Y[-1]


def luoi(f):
    s = f.s
    for i, x in enumerate(X):
        f.line((x, -11 * s), (x, H + 3 * s), 'TRUC')
        f.axis(x, -14 * s, 'ABCDEF'[i])
    for j in (0, 3, 6, 9):
        f.line((-3 * s, Y[j]), (W + 17 * s, Y[j]), 'TRUC')
        f.axis(W + 20 * s, Y[j], str(j // 3 + 1))
    f.rect(-100, -100, W + 100, H + 100)
    f.rect(100, 100, W - 100, H - 100)
    for j in range(1, 9):
        for i in range(5):
            a = 100 if i == 0 else X[i] + wc
            b = W - 100 if i == 4 else X[i + 1] - wc
            for d in (-hp, hp):
                f.line((a, Y[j] + d), (b, Y[j] + d), 'KHUAT')
    for x in X[1:-1]:
        for d in (-wc, wc):
            f.line((x + d, 100), (x + d, H - 100), 'KHUAT')
        for y in (Y[3], Y[6]):
            f.solid([(x - 200, y - 200), (x + 200, y - 200), (x + 200, y + 200), (x - 200, y + 200)], 7)
    f.dims(X, -4.5 * s, -100)
    f.dim((0, -100), (W, -100), (0, -8.5 * s))
    f.dimsy(Y, W + 7 * s, W + 100)
    f.dimsy([0, 3 * L1, 6 * L1, 9 * L1], W + 12 * s, W + 100)


def mat_bang():
    f = new('01_mat_bang', 245 * kx)
    s = f.s
    luoi(f)
    f.title('MẶT BẰNG KẾT CẤU DẦM SÀN', W / 2, H + 10 * s)
    f.text('TƯỜNG BAO DÀY 200', W / 2, H + 100 + 2 * s)
    f.text('TƯỜNG BAO DÀY 200', -100 - 2 * s, H / 2, rot=90)
    f.lead((X[1] + wc, Y[7] + .48 * L1), (X[1] + 4 * s, Y[7] + .67 * L1), f'DẦM CHÍNH {DC_}')
    f.lead((X[3] + 900, Y[5] + hp), (X[3] + 1300, Y[5] + .37 * L1), f'DẦM PHỤ {DP_}')
    f.lead((X[2] + 200, Y[3] + 200), (X[2] + 900, Y[3] + .37 * L1), 'CỘT 400x400')
    f.text('Ô BẢN', (X[1] + X[2]) / 2, Y[1] + L1 / 2 + 1.5 * s)
    f.text(f'{L1}x{L2}', (X[1] + X[2]) / 2, Y[1] + L1 / 2 - 1.5 * s)


def cau_tao():
    f = new('02_cau_tao_san', 4.2)
    L = 560
    ys = [0, 30, 230, 265, 290]
    for y in ys:
        f.line((0, y), (L, y), 'NET_DAM')
    f.patt([(0, 30), (L, 230)], 4)
    f.patt([(0, 0), (L, 30)], 1)
    f.patt([(0, 230), (L, 265)], 1)
    f.patt([(0, 265), (L, 290)], 2)
    for x in (0, L):
        f.brk(x, 0, 290)
    x = 170
    f.line((x, 15), (x, 425))
    for y in (15, 130, 248, 278):
        f.dot(x, y, 3)
    for i, t in enumerate(['1. Lớp gạch lót, 10 mm', '2. Lớp vữa lót, 15 mm', f'3. Lớp BTCT, {hb} mm', '4. Lớp vữa trát, 10 mm']):
        y = 425 - i * 27
        f.line((x, y - 9), (x + 260, y - 9))
        f.text(t, x + 8, y + 2, 2.4, 'ML')


def nhip_ban():
    f = new('03_nhip_ban', 52 * ky)
    s, h, E = f.s, hb, 2 * L1 + 1600
    f.rect(-100, -500, 100, 0)
    f.patt([(-100, -500), (100, 0)], 1.2)
    f.pl([(E, h), (-20, h), (-20, 0), (L1 - hp, 0), (L1 - hp, -hsd), (L1 + hp, -hsd), (L1 + hp, 0), (2 * L1 - hp, 0), (2 * L1 - hp, -hsd),
          (2 * L1 + hp, -hsd), (2 * L1 + hp, 0), (E, 0)])
    f.brk(E, 0, h)
    for k in range(3):
        f.line((L1 * k, -13 * s - 500), (L1 * k, h + 6 * s), 'TRUC')
    f.axis(0, -16 * s - 500, '1')
    for k, t in enumerate(['Trục tường', 'Dầm phụ', 'Dầm phụ']):
        f.text(t, L1 * k, h + 8 * s)
    y = -500 - 5 * s
    f.dim((40, 0), (L1 - hp, 0), (40, y), text=f'Nhịp biên {C.l_ob * 1000:.0f}')
    f.dim((L1 + hp, 0), (2 * L1 - hp, 0), (L1 + hp, y), text=f'Nhịp giữa {C.l_o * 1000:.0f}')
    f.dims([0, L1, 2 * L1], y - 5 * s, y - s)
    f.dim((-20, h), (100, h), (-20, h + 3 * s), text='120')
    f.dim((L1 - hp, -hsd), (L1 + hp, -hsd), (L1 - hp, -hsd - 3.4 * s))
    f.dim((E, 0), (E, h), (E + 4 * s, 0), 90)


def momen_ban():
    f = new('04_mo_men_ban', 58 * ky)
    s = f.s
    lb_, lo_ = round(C.l_ob * 1000), round(C.l_o * 1000)
    xs = [0, lb_, lb_ + lo_, lb_ + 2 * lo_]
    end = xs[3] + lo_ // 2
    f.line((0, 0), (end, 0), 'NET_DAM')
    for i, x in enumerate(xs):
        f.pin(x, 0, i > 0)
    for i in range(int(end / (6 * s)) + 1):
        f.arrow(i * 6 * s, 7 * s, .3 * s)
    f.line((0, 7 * s), (end, 7 * s))
    f.text(f'q = {vn(C.qs, 3)} kN/m', end / 2, 9.5 * s, 2.4)
    f.dims(xs, -8 * s, -4 * s)
    f.text('. . .', end + 3 * s, 0, 3)
    y0, sc = -25 * s, 10 * s / C.M_s1
    f.line((0, y0), (end, y0))
    ms = [0, -C.M_sB, -C.M_s2, -C.M_s2, -C.M_s2]
    mid = [C.M_s1] + [C.M_s2] * 3
    pts = []
    for i in range(4):
        l = lb_ if i == 0 else lo_
        for k in range((50 if i < 3 else 25) + 1):
            t = k / 50
            pts.append((xs[i] + l * t, ms[i] * (1 - t) + ms[i + 1] * t + 4 * (mid[i] - (ms[i] + ms[i + 1]) / 2) * t * (1 - t)))
    f.poly(pts, y0, sc, step=2 * s)
    f.text(f'M1 = {vn(C.M_s1, 3)}', .45 * lb_, y0 - C.M_s1 * sc - 2.5 * s)
    f.text(f'MB = {vn(C.M_sB, 3)}', xs[1], y0 + C.M_sB * sc + 1.8 * s)
    for x in xs[2:]:
        f.text(f'MC = {vn(C.M_s2, 3)}', x, y0 + C.M_s2 * sc + 1.8 * s)
    for a in xs[1:3]:
        f.text(f'M2 = {vn(C.M_s2, 3)}', a + lo_ / 2, y0 - C.M_s2 * sc - 2.2 * s)
    f.text('(kNm)', end + 1.5 * s, y0, 2.1, 'ML')


def thep_mat_bang():
    f = new('05_thep_san_mat_bang', 245 * kx)
    s, hk, N = f.s, 180, T.nhan
    luoi(f)
    f.title('MẶT BẰNG BỐ TRÍ CỐT THÉP SÀN', W / 2, H + 10 * s)
    B = bo_tri.lay(inp.get('bo_tri'))
    V, M = B['V'], B['M']
    xb = [X[c] + (.3 if c == 4 else .395) * L2 for c in V]
    xt = [X[c] + (.6 if c == 4 else .718) * L2 for c in M]

    def nhan_doc(n, x, y, ds, k):
        """Chu doc thanh; o ke tren/duoi cung cot thi thu chu cho khoi cham nhau."""
        sat = any(0 <= q < len(ds) and ds[q] == ds[k] for q in (k - 1, k + 1))
        f.text(N(n), x, y, min(1.9, .85 * L1 / s / rong(N(n), 1)) if sat else 1.9, rot=90)
    for k in range(9):
        n, x = 1 if k in (0, 8) else 2, xb[k]
        a, b = Y[k] + 60, Y[k + 1] - 60
        f.pl([(x - hk, a + hk), (x - hk, a), (x, a), (x, b), (x - hk, b), (x - hk, b - hk)], 'THEP')
        f.tag(n, x - 2.6 * s, Y[k] + L1 / 2)
        nhan_doc(n, x + 1.6 * s, Y[k] + L1 / 2, V, k)
    e = lm + hp
    for k in range(1, 9):
        n, x = 3 if k in (1, 8) else 4, xt[k]
        f.pl([(x + hk, Y[k] - e), (x, Y[k] - e), (x, Y[k] + e), (x + hk, Y[k] + e)], 'THEP')
        f.tag(n, x - 2.2 * s, Y[k] + .7 * e)
        nhan_doc(n, x + 2.2 * s, Y[k], M[1:9], k - 1)
    v = 100 + lv
    for a, b, yt, x in ((0, v, v + 120, xt[0]), (H - v, H, H - v - 120, xt[9])):
        f.pl([(x + hk, a), (x, a), (x, b), (x + hk, b)], 'THEP')
        f.tag(5, x - 2.2 * s, yt)
    e = lt + wc
    for i, (r, k) in B['H6'].items():
        x, yl = X[i], Y[r] + .24 * L1
        f.pl([(x - e, yl - hk), (x - e, yl), (x + e, yl), (x + e, yl - hk)], 'THEP')
        f.tag(6, x + (e + 2 * s) * k, yl)
        f.text(N(6), x + (e + 4.3 * s) * k, yl, 1.8, 'ML' if k > 0 else 'MR')
    for a, b, xx, r in ((0, v, v + 2.2 * s, B['H5'][0]), (W - v, W, W - v - 2.2 * s, B['H5'][1])):
        yl = Y[r] + .24 * L1
        f.pl([(a, yl - hk), (a, yl), (b, yl), (b, yl - hk)], 'THEP')
        f.tag(5, xx, yl)
    for i, r in enumerate(B['H7']):
        if r is None:
            continue
        chung = any(q == r and n in (i, i + 1) for n, (q, _) in B['H6'].items()) or (i, r) in ((0, B['H5'][0]), (4, B['H5'][1]))
        yb = Y[r] + (.53 if chung else .4) * L1          # o con trong thi dat giua o cho chu khoi cham net dam
        a, b = X[i] + 150, X[i + 1] - 150
        f.pl([(a + hk, yb + hk), (a, yb + hk), (a, yb), (b, yb), (b, yb + hk), (b - hk, yb + hk)], 'THEP')
        f.tag(7, X[i] + .32 * L2, yb + 2 * s)
        f.text(N(7), X[i] + .32 * L2 + 7.5 * s, yb + 1.5 * s, 1.9)
    x = X[4] + .21 * L2
    for y in (-2.6 * s, H + 2.6 * s):
        f.line((x, y - 1.5 * s), (x, y + 1.5 * s), 'NET_DAM')
        f.text('1', x + 2 * s, y, 2.8, bold=True)
    y = .41 * L1
    for x in (-3.5 * s, W + 2.6 * s):
        f.line((x - 1.5 * s, y), (x + 1.5 * s, y), 'NET_DAM')
        f.text('2', x, y + 2.3 * s, 2.8, bold=True)


def mc1(annotation_scale=None):
    f = new('06_mat_cat_1_1', annotation_scale or 40 * ky)
    s, h, E, r, N = f.s, hb, 2 * L1 + 1150, 8, T.nhan
    f.slab_top = h
    g1, g2 = L1, 2 * L1
    u, e, sp, t_ = h - 16, lm + hp, T.spb, h - 30
    f.title('MẶT CẮT 1-1 (PHƯƠNG CẠNH NGẮN)', E / 2, 24 * s)
    f.rect(-100, -500, 100, 0)
    f.patt([(-100, -500), (100, 0)], 1.4)
    f.pl([(E, h), (-100, h), (-100, 0), (g1 - hp, 0), (g1 - hp, -hsd), (g1 + hp, -hsd), (g1 + hp, 0), (g2 - hp, 0), (g2 - hp, -hsd), (g2 + hp, -hsd), (g2 + hp, 0), (E, 0)])
    f.brk(E, 0, h)
    for p in ([(-85, 55), (-85, 20), (g1 - 10, 20), (g1 - 10, 55)], [(g1 + 10, 55), (g1 + 10, 20), (g2 - 10, 20), (g2 - 10, 55)], [(g2 + 10, 55), (g2 + 10, 20), (E, 20)]):
        f.pl(p, 'THEP')
    for x in (g1, g2):
        f.pl([(x - e, 15), (x - e, u), (x + e, u), (x + e, 15)], 'THEP')
    f.pl([(-85, 15), (-85, u), (100 + lv, u), (100 + lv, 15)], 'THEP')
    for a, b in ((100, g1 - hp), (g1 + hp, g2 - hp), (g2 + hp, E)):
        x = a + 50
        while x < b - 20:
            f.dot(x, 34, r)
            x += sp
    for x in (g1, g2):
        for i in range(T.ben(lm)):
            f.dot(x - hp - 50 - sp * i, t_, r)
            f.dot(x + hp + 50 + sp * i, t_, r)
    for i in range(T.ben(lv)):
        f.dot(150 + sp * i, t_, r)
    f.lead((330, u), (500, h + 8 * s), N(5), 1, 5)
    f.lead((g1 + 200, u), (g1 + 450, h + 8 * s), N(3), 1, 3)
    f.lead((g2 + 160, u), (g2 + 400, h + 8 * s), N(4), 1, 4)
    q = 50 + sp * (T.ben(lm) // 2)
    for x in (g1, g2):
        f.lead((x - hp - q, t_), (x - hp - q - 190, h + 12.5 * s), N(8), -1, 8)
    f.lead((700, 20), (900, -8.2 * s), N(1), 1, 1)
    f.lead((g1 + 700, 20), (g1 + 900, -8.2 * s), N(2), 1, 2)
    i = round((.6 * L1 - 150) / sp)
    for a in (150, g1 + hp + 50):
        f.lead((a + sp * i, 34), (a + sp * i + 120, -4.2 * s), N(7), 1, 7)
    f.dims([100, 100 + lv], 4.3 * s, h)
    for x in (g1, g2):
        f.dims([x - e, x - hp, x + hp, x + e], 4.3 * s, h)
    y = -500 - 1.5 * s
    f.dim((100, 0), (g1 - hp, 0), (100, y))
    f.dim((g1 + hp, 0), (g2 - hp, 0), (g1 + hp, y))
    f.dims([0, g1, g2], y - 4.5 * s, y + s)
    f.dimsy([-hsd, 0, h], -10.5 * s, -110)
    f.line((0, y - 8.5 * s), (0, h + 50), 'TRUC')
    f.axis(0, y - 11.5 * s, '1')
    for x in (g1, g2):
        f.line((x, y - 6 * s), (x, h + 50), 'TRUC')

    def bar(x0, x1, y, up, n):
        f.pl([(x0, y - 70), (x0, y), (x1, y), (x1, y - 70)] if up else [(x0 + 45, y + 45), (x0, y + 45), (x0, y), (x1, y), (x1, y + 45), (x1 - 45, y + 45)], 'THEP')
        m = (x0 + x1) / 2
        f.tag(n, m - 13 * s, y + 2.4 * s)
        f.text(dai(n), m + 1.5 * s, y + 2 * s, 2.0)

    def dai(n):
        _, _, L, m, *_ = T.SAN[n]
        return f'{N(n)}  L={L + 2 * m}'
    y = y - 20 * s
    f.text('KHAI TRIỂN CỐT THÉP', E / 2, y + 1.5 * s, 2.4, bold=True)
    f.pl([(-85, y - 270), (-85, y - 200), (100 + lv, y - 200), (100 + lv, y - 270)], 'THEP')
    f.tag(5, 100, y - 80)
    f.text(dai(5), 100 + 13.5 * s, y - 90, 2.0)
    bar(g1 - e, g1 + e, y - 200, True, 3)
    bar(g2 - e, g2 + e, y - 200, True, 4)
    bar(-85, g1 - 10, y - 200 - 6.2 * s, False, 1)
    bar(g1 + 10, g2 - 10, y - 200 - 6.2 * s, False, 2)


def mc2(annotation_scale=27):
    f = new('07_mat_cat_2_2', annotation_scale)
    s, h, N, u, e = f.s, hb, T.nhan, hb - 16, lt + wc
    f.slab_top = h
    paper_scale = 20 if annotation_scale != 27 else None
    y7 = -5.5 * s if paper_scale else -4 * s
    y1 = -11 * s if paper_scale else -8.5 * s
    o = 500 + 600 + 600 + e + 375 - (625 if paper_scale else 0)
    n_, D = 375, C.hdc - h
    f.title('MẶT CẮT 2-2 (PHƯƠNG CẠNH DÀI)', (o + e) / 2, h + 17 * s)
    f.rect(-100, -500, 100, 0)
    f.patt([(-100, -500), (100, 0)], 1.4)
    f.pl([(1100, 0), (-100, 0), (-100, h), (1100, h)])
    f.pl([(-85, 55), (-85, 28), (1100, 28)], 'THEP')
    f.pl([(-85, 15), (-85, u), (100 + lv, u), (100 + lv, 15)], 'THEP')
    E = e + n_
    f.line((o - E, h), (o + E, h), 'NET_DAM')
    f.pl([(o - E, 0), (o - wc, 0), (o - wc, -D), (o + wc, -D), (o + wc, 0), (o + E, 0)])
    f.line((o - E, 28), (o + E, 28), 'THEP')
    f.pl([(o - e, 15), (o - e, u), (o + e, u), (o + e, 15)], 'THEP')
    for a, b in ((130, 1080), (o - E + 50, o - wc - 5), (o + wc + 45, o + E - 20)):
        x = a
        while x < b:
            f.dot(x, 18, 6)
            x += T.s1s
    for x in [150 + T.spb * i for i in range(T.ben(lv))] + [o + k * (wc + 50 + T.spb * i) for i in range(T.ben(lt)) for k in (-1, 1)]:
        f.dot(x, h - 28, 5)
    for x in (1100, o - E, o + E):
        f.brk(x, 0, h)
    f.lead((300, u), (420, h + 8 * s), N(5), 1, 5, paper_scale=paper_scale)
    f.lead((o + wc + 125, u), (o + wc + 245, h + 8 * s), N(6), 1, 6, paper_scale=paper_scale)
    x = o - wc - 50 - T.spb * (T.ben(lt) // 2)
    f.lead((x, h - 28), (x - 85, h + 8 * s), N(9), -1, 9, paper_scale=paper_scale)
    f.lead((480, 28), (560, y7), N(7), 1, 7, paper_scale=paper_scale)
    f.lead((130 + 3 * T.s1s, 18), (480, y1), N(1), 1, 1, paper_scale=paper_scale)
    f.lead((o + wc + 225, 28), (o + wc + 305, y7), N(7), 1, 7, paper_scale=paper_scale)
    f.lead((o + wc + 45 + T.s1s, 18), (o + wc + 205, y1), N(1), 1, 1, paper_scale=paper_scale)
    f.dims([100, 100 + lv], h + 4 * s, h)
    f.dims([o - e, o - wc, o + wc, o + e], -D - 3 * s, -D)
    f.dim((o + wc, -D), (o + E, 0), (o + E + 5 * s, 0), 90)
    f.dim((o + E, 0), (o + E, h), (o + E + 5 * s, 0), 90)
    f.dims([-100, 100], -500 - 3 * s, -500)
    for x, t in ((0, 'A'), (o, 'B')):
        f.line((x, -D - 8.5 * s), (x, h + 60), 'TRUC')
        f.axis(x, -D - 11.5 * s, t)

    # Match the development rows of section 1-1 on the sheet.
    base = min(-500 - 21.5 * 22, -D - 15 * s - 80)
    center = (o + E - 100) / 2
    f.text('KHAI TRIỂN CỐT THÉP', center, base + 33, 2.4, bold=True)

    def detail(n, x, y, width):
        _, _, length, hook, kind, *_ = T.SAN[n]
        mid = x + width / 2
        f.tag(n, mid - 230, y + 85)
        f.text(f'{N(n)}  L={length + 2 * hook}', mid + 85, y + 80, 2.0)
        if kind == 'top':
            f.pl([(x, y-hook), (x, y), (x+width, y), (x+width, y-hook)], 'THEP')
        else:
            for end, sign in ((x, 1), (x+width, -1)):
                f.pl([(end+sign*hook, y+hook), (end, y+hook), (end, y),
                      (mid-sign*30, y), (mid+sign*10, y+30*sign)], 'THEP')

    detail(5, -85, base-150, T.SAN[5][2])
    detail(6, o-e, base-150, T.SAN[6][2])
    detail(7, -85, base-336, center+15)
    detail(9, center+70, base-336, o+E-center-70)


def moc():
    f = new('08_uon_moc', 3.4)
    r = 12
    f.pl([(32, 24), (12, 24)] + [(12 + r * math.cos(a), 12 + r * math.sin(a)) for a in np.linspace(math.pi / 2, 3 * math.pi / 2, 20)] + [(170, 0)], 'THEP')
    f.dim((0, 0), (60, 0), (0, -18), text='7,5d')
    f.text('Móc tròn đầu thép trơn', 85, -36, 2.4)
    f.text(';  '.join(f'Ø{d}: {T.mh(d)} mm' for d in sorted({T.d1s, T.d2s, T.dpb}, reverse=True)), 85, -48, 2.4)
    o = 270
    f.pl([(o, 0), (o, 70), (o + 150, 70)], 'THEP')
    f.dim((o, 0), (o, 70), (o - 14, 0), 90)
    f.text('Móc vuông thép mũ', o + 75, -36, 2.4)
    f.text(f'{hb} - 2x15 = {T.hk} mm', o + 75, -48, 2.4)


def bang(name, title, rows):
    f = new(name, 1.22)
    cw = [13, 62, 13, 21, 19, 20, 22, 24]
    hd = [['SỐ', 'HIỆU'], ['HÌNH DẠNG - KÍCH THƯỚC', '(mm)'], ['Ø', '(mm)'], ['DÀI 1', 'THANH (mm)'], ['SỐ LƯỢNG', '1 C.KIỆN'], ['SỐ LƯỢNG', 'TOÀN BỘ'],
          ['TỔNG', 'DÀI (m)'], ['KHỐI', 'LƯỢNG (kg)']]
    xs = [0]
    for w in cw:
        xs.append(xs[-1] + w)
    R = xs[-1]
    f.text(title, R / 2, 8, 3.2, bold=True)
    f.line((0, 0), (R, 0))
    f.line((0, -12), (R, -12))
    for i, ls in enumerate(hd):
        for k, l in enumerate(ls):
            f.text(l, (xs[i] + xs[i + 1]) / 2, -4 - k * 4, 1.8, bold=True)
    y, rh = -12, 11.5
    for no, d, L, m, k, Lt, n1, n2, tg in rows:
        c = y - rh / 2
        f.tag(no, 6.5, c)
        a, b = xs[1] + 11, xs[2] - 11
        mid = (a + b) / 2
        if k == 'dai':
            f.rect(mid - 11, c - 3.6, mid + 11, c + 3.6, 'DAI')
            f.text(str(L[0]), mid, c + .2, 1.8)
            f.text(str(L[1]), mid + 15, c, 1.8)
        else:
            hl, hr = m if isinstance(m, tuple) else (m, m)
            up = -1 if k in ('top', 't') else 1
            yy = c - 1.8 if up > 0 else c + .2
            p = [(a, yy), (b, yy)]
            if hl:
                p = [(a, yy + up * 4)] + p
                f.text(str(hl), a - 5, c, 1.7)
            if hr:
                p = p + [(b, yy + up * 4)]
                f.text(str(hr), b + 5, c, 1.7)
            f.pl(p, 'THEP')
            f.text(str(L), mid, yy + 2.2, 1.8)
        for i, v in enumerate([d, Lt, n1, n2, vn(tg, 1), vn(tg * T.kg(d), 1)]):
            f.text(str(v), (xs[i + 2] + xs[i + 3]) / 2, c, 1.9)
        y -= rh
        f.line((0, y), (R, y))
    for x in xs:
        f.line((x, 0), (x, y))
    tg = T.tong(rows)
    f.text('Khối lượng:  ' + ';  '.join(f'Ø{d}: {vn(v[1], 0)} kg' for d, v in tg.items()) + f'.  Tổng cộng: {vn(sum(v[1] for v in tg.values()), 0)} kg',
           0, y - 5, 2.0, 'ML')


def ve():
    mat_bang()
    cau_tao()
    nhip_ban()
    momen_ban()
    thep_mat_bang()
    mc1()
    mc2()
    moc()
    bang('09_thong_ke_san', 'BẢNG THỐNG KÊ CỐT THÉP SÀN', T.rows_san())
