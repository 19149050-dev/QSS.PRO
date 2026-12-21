# -*- coding: utf-8 -*-
"""Hinh phan DAM PHU va DAM CHINH."""
import numpy as np
import calc as C
import thep as T
from cad_san import new, vn, bang
from cadlib import rong

L1, L2, hb, hp, wc = T.L1, T.L2, C.hb, T.hp, T.wc
bp, hdp, bc, hc = C.bdp, C.hdp, C.bdc, C.hdc

# ================= DUNG CHUNG =================


def chu_T(name, b, h, bf):
    f = new(name, max((bf + 1100 + b) / 130, h / 55))
    s, o = f.s, (bf - b) / 2
    p = [(0, h), (bf, h), (bf, h - hb), (o + b, h - hb), (o + b, 0), (o, 0), (o, h - hb), (0, h - hb)]
    f.solid(p)
    f.pl(p, close=True)
    f.dims([0, o, o + b, bf], -6 * s, -2 * s)
    f.dim((0, 0), (bf, 0), (0, -10.5 * s))
    f.dimsy([h - hb, h], bf + 6 * s, bf)
    f.dim((bf, 0), (bf, h), (bf + 11 * s, 0), 90)
    q = bf + 900
    f.solid([(q, 0), (q + b, 0), (q + b, h), (q, h)])
    f.rect(q, 0, q + b, h)
    f.dims([q, q + b], -6 * s, -2 * s)
    f.dimsy([0, h], q + b + 6 * s, q + b)
    f.text('Tại nhịp (M dương)', bf / 2, -16 * s, 2.4)
    f.text('Tại gối (M âm)', q + b / 2, -16 * s, 2.4)


def tiet_dien(f, x, y, b, h, bot, top, ct, cb, ds, name, dai, side=None, clear_notes=False, paper_notes=False):
    """bot/top: danh sach lop; moi lop = ([(nhan, vi tri t)], [(d, t), ...]), t = 0..1 theo be rong."""
    s = f.s
    f.pl([(x - 5 * s, y + h), (x + b + 5 * s, y + h)])
    f.pl([(x - 5 * s, y + h - hb), (x, y + h - hb), (x, y), (x + b, y), (x + b, y + h - hb), (x + b + 5 * s, y + h - hb)])
    for e in (x - 5 * s, x + b + 5 * s):
        f.line((e, y + h + 1.2 * s), (e, y + h - hb - 1.2 * s))
    f.rect(x + 25, y + cb, x + b - 25, y + h - ct, 'DAI')

    def lop(L, up):
        pr, k = 0, 0
        yy = h - ct - ds if up else cb + ds
        sg = -1 if up else 1
        for i, (lb, bars) in enumerate(L):
            dm = max(d for d, _ in bars)
            if i:
                yy += sg * (pr + 30)
            pr = dm
            for d, t in bars:
                f.dot(x + 25 + ds + d / 2 + t * (b - 50 - 2 * ds - d), y + yy + sg * d / 2, max(d / 2, .45 * s))
            for tx, t in lb:
                yl = y + h + 4.5 * s if up and k == 0 else y + h - hb - (3.6 + 3.6 * (k - 1)) * s if up else y + (-1.2 + (5.4 if clear_notes else 3.8) * k) * s
                px = x + 25 + ds + dm / 2 + t * (b - 50 - 2 * ds - dm)
                if paper_notes:
                    yl = y + h + 4.5 * s - k * 6 * s if up else y + (3 + 6 * k) * s
                    f.line((px, y + yy + sg * dm / 2), (x - 7 * s, yl))
                    f.line((x - 7 * s, yl), (x - 18 * s, yl))
                    f.text(tx, x - 7.5 * s, yl + 1.8 * s, 2.0, 'MR')
                    k += 1
                    continue
                f.line((px, y + yy + sg * dm / 2), (x - 2 * s, yl))
                f.line((x - 2 * s, yl), (x - 9 * s, yl))
                f.text(tx, x - 5.5 * s, yl + .35 * s, 2.0, 'BC')
                k += 1
    lop(bot, False)
    lop(top, True)
    if side:
        for t in (25 + ds + 6, b - 25 - ds - 6):
            f.dot(x + t, y + h / 2, .45 * s)
        yl = y + h / 2 - 1.5 * s
        f.line((x + 25 + ds + 6, y + h / 2), (x - 2 * s, yl))
        f.line((x - 2 * s, yl), (x - 9 * s, yl))
        if paper_notes:
            f.line((x - 2 * s, yl), (x - 18 * s, yl))
            f.text(side, x - 7.5 * s, yl + 1.8 * s, 2.0, 'MR')
        else:
            f.text(side, x - 5.5 * s, yl + .35 * s, 2.0, 'BC')
    if paper_notes:
        yd = y + .52 * h
        f.line((x + b - 25, yd), (x + b + 4 * s, yd))
        f.line((x + b + 4 * s, yd), (x + b + 12 * s, yd))
        f.text(dai, x + b + 4 * s, yd + .5 * s, 1.9, 'BL')
    elif clear_notes:
        yd = y + .40 * h
        f.line((x + b - 25, yd - 1.8 * s), (x + .78 * b, yd))
        f.text(dai, x + b / 2, yd + .4 * s, 1.9, 'BC')
    else:
        f.lead((x + b - 25, y + h * .35), (x + b + 1.5 * s, y + h * .35 + 1.5 * s), dai, 1, h=1.9)
    f.dims([x, x + b], y - 5 * s, y - 1.5 * s)
    f.dimsy([y, y + h - hb, y + h], x + b + (33 if paper_notes else 18) * s, x + b + (21 if paper_notes else 5) * s)
    f.text(name, x + b / 2, y - 9.5 * s, 2.6, bold=True)


def lop_thep(d1, n1, d2=0, n2=0):
    """Mot lop: n1 thanh d1 (2 thanh o goc) + n2 thanh d2 nam giua."""
    if n1 == 2 and not n2:
        return hang([(f'2Ø{d1}', 0)], [(d1, 0), (d1, 1)])
    if n1 == 2 and n2:
        g = [.5] if n2 == 1 else [1 / 3, 2 / 3]
        b = [(d1, 0)] + [(d2, x) for x in g] + [(d1, 1)]
        return hang([(f'{2 + n2}Ø{d1}', 0)] if d1 == d2 else [(f'2Ø{d1}', 0), (f'{n2}Ø{d2}', g[0])], b)
    return hang([(f'{n1}Ø{d1}', 0)], [(d1, i / (n1 - 1)) for i in range(n1)])


def dai_tai(vung, x, d):
    """Nhan dai tai toa do x."""
    for a, b, s in vung:
        if a - 60 <= x <= b + 60:
            return f'Ø{d}a{s}'
    return f'Ø{d}a{min(vung, key=lambda v: min(abs(v[0] - x), abs(v[1] - x)))[2]}'


def co(bars, x, pos, lv):
    return next((b for b in reversed(bars) if b.pos == pos and b.lv == lv and b.x0 <= x <= b.x1), None)


def cat_dp(x):
    """Cot thep dam phu tai mat cat x: (duoi, tren, dai)."""
    r = []
    for pos in 'dt':
        a, b = co(T.dp, x, pos, 0), co(T.dp, x, pos, 1)
        r.append([lop_thep(a.d, 2, b.d, b.n) if b else lop_thep(a.d, 2)])
    return r[0], r[1], dai_tai(T.dp_vung, x, C.d_dp_st)


def cat_dc(x):
    D, B = C.DC, {b.no: b for b in T.dc}

    def co_(n):
        return B[n].x0 <= x <= B[n].x1
    if x < 3 * L1:
        bot = [lop_thep(D['nb']['d1'], 4)] + ([lop_thep(D['nb']['d2'], D['nb']['n2'])] if co_(2) else [])
    else:
        bot = [lop_thep(D['ng']['d1'], 2, D['ng']['d2'], D['ng']['n2']) if co_(9) else lop_thep(D['ng']['d1'], 2)]
    g = D['g']
    if x < B[6].x0:
        top = [lop_thep(C.d_gia_dc, 2)]
    else:
        top = [lop_thep(g['d1'], 4 if co_(5) else 2)] + ([lop_thep(g['d2'], g['n2'])] if co_(4) else [])
    return bot, top, dai_tai(T.dc_vung, x, C.d_dc_st)


def day_mat_cat(f, ds, b, h, cat, ct, dst, y=0, side=None, paper_notes=False):
    for i, (x, nm) in enumerate(ds):
        bot, top, dai = cat(x)
        tiet_dien(f, i * (b + ((72 if f.name == "18_mat_cat_dam_phu" else 64) if paper_notes else 34) * f.s), y, b, h, bot, top, ct, 25, dst, nm, dai, side, clear_notes=f.name == "32_mat_cat_dam_chinh", paper_notes=paper_notes)


def diem_cat(name, pts, M, xc, txt):
    """Minh hoa noi suy diem cat ly thuyet tren bieu do bao, pts = (x, M) tu goi ra giua nhip."""
    k = next(i for i in range(1, len(pts)) if pts[i - 1][0] - 1e-6 <= xc <= pts[i][0] + 1e-6)
    pts = pts[:k + 1]
    x1, m1 = pts[-1]
    L = x1 * 1.3
    f = new(name, L / 100)
    s = f.s
    sc = 42 * s / m1
    f.line((0, 0), (L, 0))
    f.poly(pts, 0, sc, step=x1 / 25)
    f.line((0, -M * sc), (xc, -M * sc), 'VAT_LIEU')
    f.line((xc, 4 * s), (xc, -M * sc), 'KHUAT')
    f.text(f'[M] = {vn(M, 2)}', 1 * s, -M * sc - 2 * s, 2.4, 'ML')
    f.text(vn(m1, 2), x1 + 2 * s, -m1 * sc / 2, 2.4, rot=90)
    for x, m in pts[1:-1]:
        f.line((x, 0), (x, -m * sc))
        f.text(vn(m, 2), x + 2 * s, -m * sc / 2, 2.2, rot=90)
    f.dims([x for x, _ in pts], -50 * s, -44 * s)
    f.dim((0, 0), (xc, 0), (0, 5 * s), text=f'x = {xc:.0f}')
    f.text(txt, x1 / 2, 11 * s, 2.5)


def duong_cat(f, x, y0, y1, n):
    s = f.s
    for y in (y0, y1):
        f.line((x, y - 1.2 * s), (x, y + 1.2 * s), 'NET_DAM')
        f.text(str(n), x + 1.6 * s, y, 2.2, bold=True)


def trai(f, bars, y, E, rows, step=5.4, annotation_scale=None):
    """Khai trien thanh thep theo hang."""
    s = f.s
    spacing = max(step * s, 6 * annotation_scale) if annotation_scale else step * s
    for b in bars:
        if b.no not in rows:
            continue
        yy, x1, up = y - rows[b.no] * spacing, min(b.x1, E), (-1 if b.pos == 't' else 1)
        p = [(b.x0, yy), (x1, yy)]
        if b.hL:
            p = [(b.x0, yy + up * 1.8 * s)] + p
        f.pl(p, 'THEP')
        if not b.hL:
            f.line((b.x0, yy), (b.x0 + .9 * s, yy + 1.1 * s), 'THEP')
        if b.x1 <= E:
            f.line((b.x1, yy), (b.x1 - .9 * s, yy + 1.1 * s), 'THEP')
        m = (max(b.x0, 0) + x1) / 2
        text = f'{b.txt}  L={b.L}'
        if annotation_scale:
            text_h = 2.5 * annotation_scale
            radius = 1.85 * annotation_scale
            cy = yy + 2.05 * annotation_scale
            tag_x = m - rong(text, 2.5 * max(annotation_scale, 40)) / 2 - radius - 1.5 * annotation_scale
            f.circ(tag_x, cy, radius)
            f.text(str(b.no), tag_x, cy, text_h / s)
            f.text(text, m, cy, text_h / s)
        else:
            f.tag(b.no, m - 10.5 * s, yy + 2.3 * s)
            f.text(text, m + 1.5 * s, yy + 1.8 * s, 1.9)



def W_dim(f, x, k, w, y, yd):
    a, b = sorted((x, x + k * w))
    f.dim((a, y), (b, y), (a, yd), text=f'W={w}')


def bac(D, *p):
    """Duong bac thang [M]."""
    return list(p)


# ================= DAM PHU =================
lb, lm = round(C.lb * 1000), round(C.lm * 1000)
B1, B2, C1, C2 = T.B1, T.B2, T.C1, T.C2
DX = {'Biên': 0, 'Thứ 2': B2, 'Giữa': C2}
LX = {'Biên': lb, 'Thứ 2': lm, 'Giữa': lm}
EP = 5 * L2 // 2
kp = L2 / 6200
Mdp = max(D['M'] for D in C.dp_design)


def env_dp(sp, neg):
    xs, ms = (C.dp_env_neg if neg else C.dp_env_pos)(sp)
    p = [(x * 1000 + DX[sp], m) for x, m in zip(xs, ms)]
    if sp == 'Giữa':
        e = float(np.interp(EP, *zip(*p)))
        p = [q for q in p if q[0] < EP - 1] + [(EP, e)]
    if sp == 'Biên' and neg:
        p = p[1:]
    return p


def truc_dp(f, yt, ya):
    for x, t in ((0, 'A'), (L2, 'B'), (2 * L2, 'C')):
        f.line((x, ya), (x, yt), 'TRUC')
        f.axis(x, ya - 3 * f.s, t)


def ve_bao_dp(f, y0, sc, hatch, notes=None):
    s = f.s
    for sp in DX:
        a, l = DX[sp], LX[sp]
        f.line((a, y0), (min(a + l, EP), y0))
        for neg in (0, 1):
            p = env_dp(sp, neg)
            f.poly(p, y0, sc, step=hatch)
            for x, m in p:
                if abs(m) < 1 or (neg and x == EP):
                    continue
                o = 0
                if sp == 'Biên' and abs(x - a - .4 * l) < 2:
                    o = -max(1.3 * s, 45)
                if sp == 'Biên' and abs(x - a - .425 * l) < 2:
                    o = max(1.5 * s, 45)
                if x == a or x == a + l:
                    o = (1.4 if x == a else -1.4) * s
                if x == EP:
                    o = -1.4 * s
                ym = y0 - m * sc
                if notes is not None:
                    notes.append((vn(abs(m)), x, ym))
                    continue
                if abs(m) * sc > 9 * s:
                    f.text(vn(abs(m)), x + (o if o else -1.2 * s), (y0 + ym) / 2, 1.8, rot=90)
                else:
                    f.text(vn(abs(m)), x + o, ym + (3.4 * s if neg else -3.4 * s), 1.8, rot=90)


def dp_so_do():
    f = new('10_so_do_dam_phu', 98 * kp)
    s, E = f.s, EP
    f.line((0, 0), (E, 0), 'NET_DAM')
    f.line((E, -3 * s), (E, 12 * s), 'TRUC')
    for i, x in enumerate((0, L2, 2 * L2)):
        f.pin(x, 0, i > 0)
    for i in range(int(E / (5 * s)) + 1):
        f.arrow(i * 5 * s, 7 * s, .3 * s)
    f.line((0, 7 * s), (E, 7 * s))
    f.text(f'g = {vn(C.gdp, 3)} kN/m;   p = {vn(C.pdp, 3)} kN/m;   q = {vn(C.qdp, 3)} kN/m', E / 2, 10 * s, 2.4)
    f.dim((0, 0), (B1, 0), (0, -8 * s))
    f.dim((B2, 0), (C1, 0), (B2, -8 * s))
    f.dims([0, L2, 2 * L2], -12.5 * s, -9 * s)
    truc_dp(f, 0, -16 * s)
    f.text('trục đối xứng', E + 2 * s, 4 * s, 1.9, rot=90)


def dp_M():
    f = new('11_bao_M_dam_phu', 98 * kp)
    s = f.s
    ve_bao_dp(f, 0, 24.5 * s / Mdp, 1.2 * s)
    b = -36 * s
    for sp in DX:
        a, l = DX[sp], LX[sp]
        f.dims([a + l * i / 5 for i in range(6 if sp != 'Giữa' else 3)], b, -32 * s)
        if sp != 'Giữa':
            f.dim((a, -33 * s), (a + l, -33 * s), (a, b - 4.5 * s))
    z = T.zB
    f.dim((z, 0), (B1, 0), (z, 23 * s))
    for x0, x1 in ((B1 * .85, B1), (B2, B2 + .15 * lm), (C1 - .15 * lm, C1), (C2, C2 + .15 * lm)):
        f.dim((x0, 0), (x1, 0), (x0, -9 * s))
    truc_dp(f, 24 * s, b - 9 * s)
    f.line((EP, b), (EP, 24 * s), 'TRUC')
    f.text('(kNm)', -2 * s, 0, 2.1, 'MR')


def dp_Q():
    f = new('12_bao_Q_dam_phu', 98 * kp)
    s = f.s
    sc = 19.5 * s / C.Q_Bt
    for a, l, q0, q1 in ((0, B1, C.Q_A, -C.Q_Bt), (B2, lm, C.Q_Bp, -C.Q_Bp), (C2, EP - C2, C.Q_C, 0)):
        f.line((a, 0), (a + l, 0))
        f.poly([(a, q0), (a + l, q1)], 0, -sc, step=1.5 * s)
        f.text(vn(q0), a + 4 * s, q0 * sc + 1 * s, 2.1)
        if q1:
            f.text(vn(-q1), a + l - 4.5 * s, q1 * sc - .5 * s, 2.1)
            f.dim((a, -22 * s), (a + l, -22 * s), (a, -26 * s))
    z = C.Q_A / C.qdp * 1000
    f.dim((0, 0), (z, 0), (0, -6 * s))
    truc_dp(f, 18 * s, -30 * s)
    f.line((EP, -26 * s), (EP, 18 * s), 'TRUC')
    f.text('(kN)', -2 * s, 0, 2.1, 'MR')


def hang(nh, bars):
    return (nh, bars)


# vi tri cac mat cat dam phu (x tu truc A)
XDP = [.43 * lb, B1 - 175, T.dp[4].x1 + 400, B2 + lm / 2, C1 - 175, 350]
TDP = list(zip(XDP, ['1-1', '2-2', '3-3', '4-4', '5-5', '6-6']))


def dp_tiet_dien():
    f = new('14_tiet_dien_dam_phu', max(bp / 20, hdp / 42))
    s = f.s
    ds = [(XDP[0], 'Nhịp biên'), (XDP[1], 'Gối B'), (XDP[3], 'Nhịp giữa'), (XDP[4], 'Gối C')]
    f.title('BỐ TRÍ THÉP DẦM PHỤ', (3 * (bp + 34 * s) + bp) / 2, hdp + 14 * s)
    day_mat_cat(f, ds, bp, hdp, cat_dp, 25, C.d_dp_st)


def dp_mat_cat(paper_notes=False):
    f = new('18_mat_cat_dam_phu', max(bp / 24, hdp / 52, 15 if paper_notes else 0))
    for j in (0, 1):
        day_mat_cat(f, TDP[3 * j:3 * j + 3], bp, hdp, cat_dp, 25, C.d_dp_st, -j * (hdp + (36 if paper_notes else 26) * f.s), paper_notes=paper_notes)


def nhan_M(f, v, x, y, al='MC', xp=None, xq=None):
    """Nhan [M]=..; bo qua khi bac thang qua ngan."""
    t = f'[M]={vn(v)}'
    if xp is None or xq - xp > 13 * f.s:
        f.text(t, x, y, 1.9, al)


def material_edge(polygons, sc, left, right, sign):
    levels = [0]
    for polygon in polygons:
        for (x1, m1), (x2, m2) in zip(polygon, polygon[1:]):
            start, finish = max(left, min(x1, x2)), min(right, max(x1, x2))
            if start > finish:
                continue
            if x1 == x2:
                levels.extend((-m1*sc, -m2*sc))
            else:
                levels.extend(-sc*(m1+(x-x1)*(m2-m1)/(x2-x1)) for x in (start, finish))
    return max(levels) if sign > 0 else min(levels)


def outside_graph_notes(f, notes, polygons, sc, end):
    """Place horizontal moment labels clear of the adjacent material envelope."""
    text_height, clearance = 100, 55
    occupied = []
    for e in f.e:
        if e[0] == 'dim' and e[-1].startswith('W='):
            _, p1, p2, base, _, text = e
            mid = (p1[0]+p2[0])/2
            half = rong(text, text_height)/2 + 20
            occupied.append((min(p1[0], mid-half), base[1]-10,
                             max(p2[0], mid+half), base[1]+text_height+20))

    def overlaps(box, other):
        return (box[0] < other[2]+25 and box[2]+25 > other[0] and
                box[1] < other[3]+20 and box[3]+20 > other[1])

    lowest = min((-m*sc for polygon in polygons for _, m in polygon), default=0)
    for text, x, anchor in sorted(dict.fromkeys(notes), key=lambda item: (item[1], item[2], item[0])):
        half = rong(text, text_height)/2
        sign = 1 if anchor >= 0 else -1
        choices = []
        for shift in (0, -half*.65, half*.65, -half, half):
            cx = min(max(x+shift, half+10), end-half-10)
            outer = material_edge(polygons, sc, cx-half, cx+half, sign)
            outer = max(outer, anchor) if sign > 0 else min(outer, anchor)
            for row in range(8):
                cy = outer+sign*(text_height/2+clearance+row*(text_height+40))
                box = (cx-half, cy-text_height/2, cx+half, cy+text_height/2)
                if not any(overlaps(box, other) for other in occupied):
                    choices.append((row*160+abs(cx-x), cx, cy, box))
                    break
        if not choices:
            cx = min(max(x, half+10), end-half-10)
            outer = max(b[3] for b in occupied) if sign > 0 else min(b[1] for b in occupied)
            cy = outer+sign*(clearance+text_height/2)
            box = (cx-half, cy-text_height/2, cx+half, cy+text_height/2)
        else:
            _, cx, cy, box = min(choices, key=lambda option: option[0])
        occupied.append(box)
        f.text(text, cx, cy, 2.5*30/f.s)
        if sign < 0:
            lowest = min(lowest, cy)
    return lowest



def dp_vat_lieu(paper_scale=None):
    f = new('17_vat_lieu_dam_phu', paper_scale or 63 * kp)
    s, E = f.s, EP
    w_below = max(4.2 * s, 160) if paper_scale else 4.2 * s
    w_above = max(1.6 * s, 80) if paper_scale else 1.6 * s
    sc = 23.4 * s / max(D['Mu'] for D in C.dp_design)
    notes = [] if paper_scale else None
    ve_bao_dp(f, 0, sc, None, notes)

    def capacity(value, x, anchor, offset, alignment='MC'):
        if notes is not None:
            notes.append((f'[M]={vn(value)}', x, anchor))
        else:
            nhan_M(f, value, x, anchor+offset, alignment)
    D = C.dp_design
    Q, xn = T.q, T.xn
    a, b = Q('Nhịp biên – trái')['x'], Q('Nhịp biên – phải')['x']
    c, d = B2 + Q('Nhịp thứ 2 – trái')['x'], B2 + Q('Nhịp thứ 2 – phải')['x']
    Bl, Br = B1 - Q('Gối B – trái')['x'], B2 + Q('Gối B – phải')['x']
    Cl, Cr = C1 - Q('Gối C – trái')['x'], C2 + Q('Gối C – phải')['x']
    z = T.zB
    Mg = C.cap(2 * C.area(T.d_gia), bp, hdp - 33 - T.d_gia / 2)[2]
    u, v = [x['Mu'] for x in D], [x['Mur'] for x in D]
    P = [[(0, v[0]), (a, v[0]), (a, u[0]), (b, u[0]), (b, v[0]), (B1, v[0])],
         [(B2, v[2]), (c, v[2]), (c, u[2]), (d, u[2]), (d, v[2]), (C1, v[2])],
         [(C2, v[2]), (c + L2, v[2]), (c + L2, u[2]), (E, u[2])],
         [(0, -Mg), (z, -Mg), (z, -v[1]), (Bl, -v[1]), (Bl, -u[1]), (B1, -u[1])],
         [(B2, -u[1]), (Br, -u[1]), (Br, -v[1]), (xn, -v[1]), (xn, -v[3]), (Cl, -v[3]), (Cl, -u[3]), (C1, -u[3])],
         [(C2, -u[3]), (Cr, -u[3]), (Cr, -v[3]), (E, -v[3])]]
    for p in P:
        f.poly(p, 0, sc, 'VAT_LIEU', step=1.75 * s)
    for t, x0, x1 in ((v[0], 0, a), (u[0], a, b), (v[2], B2, c), (u[2], c, d), (v[0], b, B1), (v[2], d, C1), (v[2], C2, c + L2)):
        capacity(t, (x0+x1)/2, -t*sc, -1.7*s)
    for t, x0, x1 in ((Mg, 0, z), (v[1], Br, xn), (v[3], xn, Cl), (v[3], Cr, E)):
        capacity(t, (x0+x1)/2, t*sc, 1.7*s)
    # Center the label on the free part of the step before the W dimension.
    label_x = Bl-s
    if notes is not None:
        free_end = max(z, Bl-Q('Gối B – trái')['Wr'])
        label_x = (z+free_end)/2
    capacity(v[1], label_x, v[1]*sc, 1.7*s, 'MR')
    capacity(u[1], L2, u[1]*sc, 7*s)
    capacity(u[3], 2*L2, u[3]*sc, 7*s)
    for x, k, w, m in ((a, -1, 'Nhịp biên – trái', u[0]), (b, 1, 'Nhịp biên – phải', u[0]), (c, -1, 'Nhịp thứ 2 – trái', u[2]), (d, 1, 'Nhịp thứ 2 – phải', u[2])):
        W_dim(f, x, k, Q(w)['Wr'], -m * sc, -m * sc - w_below)
    for x, k, w, m in ((Bl, -1, 'Gối B – trái', u[1]), (Br, 1, 'Gối B – phải', u[1]), (Cl, -1, 'Gối C – trái', u[3]), (Cr, 1, 'Gối C – phải', u[3])):
        W_dim(f, x, k, Q(w)['Wr'], m * sc, m * sc + w_above)
    graph_dim = -32*s
    if notes is not None:
        lowest = outside_graph_notes(f, notes, P, sc, E)
        graph_dim = min(graph_dim, lowest-180)
    dim_origin = graph_dim+65 if paper_scale else -28*s
    f.dims([0, a, b, B1], graph_dim, dim_origin)
    f.dims([B2, c, d, C1], graph_dim, dim_origin)
    f.text('BIỂU ĐỒ BAO MÔ MEN – BIỂU ĐỒ VẬT LIỆU (kNm)', E / 2, 36 * s, 2.8, bold=True)
    # mat dung
    y, h = graph_dim - 18 * s - hdp, hdp
    f.pl([(E, y + h), (-100, y + h), (-100, y), (B1, y), (B1, y - 4.5 * s), (B2, y - 4.5 * s), (B2, y), (C1, y), (C1, y - 4.5 * s),
          (C2, y - 4.5 * s), (C2, y), (E, y)])
    f.rect(-100, y - 4.5 * s, 100, y, 'NET_MANH')
    f.patt([(-100, y - 4.5 * s), (100, y)], .7)
    f.line((-100, y + h - hb), (E, y + h - hb), 'KHUAT')
    for x in T.dp_dai:
        if x <= E:
            f.line((x, y + 25), (x, y + h - 25), 'DAI')
    for b_ in T.dp:
        if b_.x0 < E:
            yy = y + ((45 + 35 * b_.lv) if b_.pos == 'd' else (h - 45 - 35 * b_.lv))
            f.line((b_.x0, yy), (min(b_.x1, E), yy), 'THEP')
    for x0, x1, t in T.dp_vung:
        if x0 < E - 100:
            f.dim((x0, y + h), (min(x1, E), y + h), (x0, y + h + 3.2 * s), text=f'Ø{C.d_dp_st}a{t}')
    first_dim = y - (max(9*s, 200) if paper_scale else 9*s)
    second_dim = first_dim - (max(4.5*s, 160) if paper_scale else 4.5*s)
    axis_line = second_dim - (max(3.5*s, 90) if paper_scale else 3.5*s)
    yt = axis_line - (max(11*s, 225) if paper_scale else 11*s)
    f.dims([-100, 100, B1, B2, C1, C2], first_dim, y - 5.5 * s)
    f.dims([0, L2, 2 * L2], second_dim, first_dim)
    if paper_scale:
        for x, name in ((0, 'A'), (L2, 'B'), (2*L2, 'C')):
            f.line((x, axis_line), (x, material_edge(P, sc, x, x, 1)), 'TRUC')
            f.axis(x, axis_line-3*s, name)
    else:
        truc_dp(f, 33*s, axis_line)
    end_top = material_edge(P, sc, E, E, 1) if paper_scale else 33*s
    f.line((E, min(y - 59*s, yt - 5*150 - 2*s) if paper_scale else y-59*s), (E, end_top), 'TRUC')
    for n, x in enumerate(XDP, 1):
        duong_cat(f, x, y + h + 8.5 * s, y - 2.5 * s, n)
    trai(f, T.dp, yt, E, {3: 0, 4: 0, 8: 1, 5: 2, 9: 2, 2: 3, 7: 3, 1: 4, 6: 5}, annotation_scale=25 if paper_scale else None)
    for k, r in ((5, 4), (6, 3)):                                        # thanh 6, 7 cua nhip thu ba
        b_ = T.dp[k]
        trai(f, [T.Bar(b_.no, b_.txt, b_.n, b_.d, b_.x0 + L2, b_.x1 + L2, 'd')], yt, E, {b_.no: r}, annotation_scale=25 if paper_scale else None)


# ================= DAM CHINH =================
LN = 3 * L1
LC = 3 * LN
DN = [L1 * i for i in range(10)]
kc = L1 / 2700
Mdc = max(abs(x) for x in list(C.Mmin_dc) + list(C.Mmax_dc))
Qdc = C.Q_dc_max


def dam0(f, y):
    f.line((0, y), (LC, y), 'NET_DAM')
    for i in range(4):
        f.pin(LN * i, y, i > 0)


def truc_dc(f, ydim, yaxis, yd0):
    for i in range(4):
        f.line((LN * i, yaxis), (LN * i, 0), 'TRUC')
        f.axis(LN * i, yaxis - 3 * f.s, str(i + 1))
    f.dims([LN * i for i in range(4)], ydim, yd0)


def dc_so_do():
    f = new('19_so_do_dam_chinh', 155 * kc)
    s = f.s
    dam0(f, 0)
    for i in (1, 2, 4, 5, 7, 8):
        f.arrow(DN[i], 9 * s, .3 * s)
        f.text('G + P', DN[i], 11 * s, 2.3)
    f.text(f'G = {vn(C.G, 2)} kN;   P = {vn(C.P, 2)} kN', LC / 2, 16 * s, 2.5)
    f.dims(DN, -8 * s, -4.5 * s)
    truc_dc(f, -13 * s, -17 * s, -9 * s)


def dc_truong_hop():
    f = new('20_truong_hop_tai', 165 * kc)
    s = f.s
    for i, (k, ld) in enumerate(C.cases.items()):
        y = -i * 17 * s
        dam0(f, y)
        f.text('abcdefg'[i] + ') ' + k, -5 * s, y, 2.8, 'MR', bold=True)
        for n in ld:
            f.arrow(DN[n], y + 7.5 * s, y + .3 * s)
            f.text('G' if k == 'G' else 'P', DN[n] + 2.2 * s, y + 6 * s, 2.5)
    f.dims([LN * i for i in range(4)], -110 * s, -106 * s)


def nhom(name, data, kind, gap, sc):
    f = new(name, 165 * kc)
    s = f.s
    for i, (k, v) in enumerate(data):
        y = -i * gap * s
        f.text(k, -5 * s, y, 2.6, 'MR', bold=True)
        dam0(f, y)
        if kind == 'M':
            f.poly(list(zip(DN, v)), y, sc * s, step=1.65 * s)
            for x, m in zip(DN, v):
                if abs(m) > 1:
                    f.text(vn(abs(m)), x, y - m * sc * s + (1.8 * s if m < 0 else -1.8 * s), 2.1)
        else:
            for e in range(9):
                q = v[e]
                f.poly([(DN[e], q), (DN[e + 1], q)], y, -sc * s, step=1.65 * s)
                if abs(q) > .05:
                    f.text(vn(q), (DN[e] + DN[e + 1]) / 2, y + q * sc * s + (1.8 * s if q > 0 else -1.8 * s), 2.1)
    yb = -(len(data) - 1) * gap * s - gap * .56 * s
    f.dims([LN * i for i in range(4)], yb - 3 * s, yb)


def goc(env, gx):
    n = len(gx)
    return [(gx[0], env[0])] + [(gx[i], env[i]) for i in range(1, n - 1) if abs(env[i + 1] - 2 * env[i] + env[i - 1]) > 1e-6] + [(gx[-1], env[n - 1])]


def dc_M():
    f = new('23_bao_M_dam_chinh', 158 * kc)
    s = f.s
    sc = 30 * s / Mdc
    dam0(f, 0)
    gx = [x * 1000 for x in C.xg]
    for env, neg in ((C.envP, 0), (C.envN, 1)):
        f.poly(goc(env, gx), 0, sc, step=1.3 * s)
        for i, x in enumerate(DN):
            m = (C.Mmin_dc if neg else C.Mmax_dc)[i]
            if abs(m) < 1:
                continue
            if (i in (3, 6) and not neg) or (i in (1, 8) and neg):
                f.text(vn(abs(m)), x + 5 * s, -m * sc - 1.2 * s, 1.9)
                continue
            f.text(vn(abs(m)), x, -m * sc + (1.8 * s if neg else -1.8 * s), 2.1)
    f.dims(DN, -35 * s, -32 * s)
    truc_dc(f, -39.5 * s, -43 * s, -36 * s)
    f.text('(kNm)', -4 * s, 0, 2.1, 'MR')


def dc_mep_goi():
    f = new('24_mo_men_mep_goi', 42 * kc)
    s = f.s
    Mc = C.combos[C.kB][0]
    sc = 32 * s / Mdc
    a, b, c = Mc[2], Mc[3], Mc[4]
    f.line((0, 0), (2 * L1, 0))
    f.poly([(0, a), (L1, b), (2 * L1, c)], 0, sc, step=3.5 * s)
    f.text(vn(abs(a)), -3 * s, -a * sc / 2, 2.3, rot=90)
    f.text(vn(abs(c)), 2 * L1 + 3 * s, -c * sc / 2, 2.3, rot=90)
    f.text(vn(abs(b)), L1, -b * sc + 2 * s, 2.3)
    for x, m, k in ((L1 - 200, C.MB_mg_tr, -1), (L1 + 200, C.MB_mg_ph, 1)):
        f.line((x, 0), (x, -m * sc), 'NET_DAM')
        f.line((x, -m * sc), (x + k * 500, -m * sc))
        f.text(vn(abs(m)), x + k * 760, -m * sc, 2.3)
    f.dims([0, L1 - 200, L1 + 200, 2 * L1], -22 * s, -18 * s)
    f.dims([0, L1, 2 * L1], -27 * s, -23 * s)
    f.line((L1, -30 * s), (L1, -s), 'TRUC')
    f.axis(L1, -33 * s, '2')


def dc_Q():
    f = new('26_bao_Q_dam_chinh', 158 * kc)
    s = f.s
    sc = 23.8 * s / Qdc
    dam0(f, 0)
    for v in (C.Qmax_dc, C.Qmin_dc):
        pts = []
        for e in range(9):
            pts += [(DN[e], v[e]), (DN[e + 1], v[e])]
        f.poly(pts, 0, -sc)
        for e in range(9):
            q = v[e]
            if abs(q) >= max(abs(C.Qmax_dc[e]), abs(C.Qmin_dc[e])) - .01:
                for i in range(1, 12):
                    x = DN[e] + L1 / 12 * i
                    f.line((x, 0), (x, q * sc), 'TO')
            f.text(vn(q), (DN[e] + DN[e + 1]) / 2, q * sc + (1.9 * s if q > 0 else -1.9 * s), 2.1)
    f.dims(DN, -33 * s, -29 * s)
    truc_dc(f, -37.5 * s, -41 * s, -34 * s)
    f.text('(kN)', -4 * s, 0, 2.1, 'MR')


# vi tri cac mat cat dam chinh (x tu truc 1)
XDC = [1.45 * L1, 500, LN - 350, LN + 350, min((T.dc[3].x1 + T.dc[4].x1) / 2, LN + L1 - hp - 250), LN + 1.35 * L1]
TDC = list(zip(XDC, ['1-1', '2-2', '3-3', '4-4', '5-5', '6-6']))
SIDE = '2Ø12' if T.co_gia_giua else None


def dc_tiet_dien():
    f = new('28_tiet_dien_dam_chinh', max(bc / 22, hc / 52))
    s = f.s
    f.title('BỐ TRÍ THÉP DẦM CHÍNH', (2 * (bc + 34 * s) + bc) / 2, hc + 14 * s)
    day_mat_cat(f, [(XDC[0], 'Nhịp biên'), (XDC[2], 'Gối B, C'), (XDC[5], 'Nhịp giữa')], bc, hc, cat_dc, C.cover_dc_t, C.d_dc_st, 0, SIDE)


def dc_mat_cat(paper_notes=False):
    f = new('32_mat_cat_dam_chinh', max(bc / 24, hc / 55, 15 if paper_notes else 0))
    if paper_notes:
        bot, top, ties = cat_dc(XDC[1])
        f.cage = (bc, hc, C.cover_dc_t, C.d_dc_st, bot, top, int(ties.split('a')[-1]), SIDE)
        day_mat_cat(f, TDC, bc, hc, cat_dc, C.cover_dc_t, C.d_dc_st, side=SIDE, paper_notes=True)
        return
    for j in (0, 1):
        day_mat_cat(f, TDC[3 * j:3 * j + 3], bc, hc, cat_dc, C.cover_dc_t, C.d_dc_st, -j * (hc + 26 * f.s), SIDE)


def cot_treo(paper_notes=False):
    hs, n = hc - hdp, C.n_treo
    E = hp + hs + 475
    f = new('29_cot_treo', max(E / 82, hc / 75, 15 if paper_notes else 0))
    s, p, k2 = f.s, 50 * n, hp + hs
    f.line((-E, hc), (E, hc), 'NET_DAM')
    f.line((-E, 0), (E, 0), 'NET_DAM')
    for x0, x1 in ((-E, -hp), (hp, E)):
        f.line((x0, hc - hb), (x1, hc - hb), 'KHUAT')
    for x in (-E, E):
        f.brk(x, 0, hc)
    f.rect(-hp, hs, hp, hc)
    f.patt([(-hp, hs), (hp, hc)], 2)
    yt = hc - C.cover_dc_t
    for k in (-1, 1):
        f.line((k * hp, hs), (k * k2, 0), 'KHUAT')
        for i in range(1, n + 1):
            f.line((k * (hp + 50 * i), 25), (k * (hp + 50 * i), yt), 'THEP')
        st = T.s1c if k < 0 else T.s2c
        x = hp + p + st
        while x < E - 30:
            f.line((k * x, 25), (k * x, yt), 'DAI')
            x += st
        g = hp + 50 * (n // 2 + 1)
        f.line((k * g, yt), (k * (g + 175), hc + 7 * s))
        f.line((k * (g + 175), hc + 7 * s), (k * (g + 415), hc + 7 * s))
        f.text(f'{n}Ø{C.d_dc_st}a50', k * (g + 295), hc + 7.6 * s, 2.4, 'BC')
    f.line((-E, 49), (E, 49), 'THEP')
    f.line((-E, yt - 24), (E, yt - 24), 'THEP')
    first_dim = -(7 if paper_notes else 4.5) * s
    second_dim = -(15 if paper_notes else 9.5) * s
    f.dim((-hp - p, 0), (-hp, 0), (-hp - p, first_dim), text=f'{n}x50')
    f.dim((hp, 0), (hp + p, 0), (hp, first_dim), text=f'{n}x50')
    f.dims([-k2, -hp, hp, k2], second_dim, first_dim)
    f.dimsy([0, hs, hc], E + 8 * s, E + 2 * s)


def dc_vat_lieu(paper_scale=None):
    f = new('31_vat_lieu_dam_chinh', paper_scale or 50 * kc)
    s, E = f.s, 3 * LN // 2
    w_below = max(4.2 * s, 160) if paper_scale else 4.2 * s
    w_above = max(1.6 * s, 80) if paper_scale else 1.6 * s
    sc = 22.8 * s / Mdc
    notes = [] if paper_scale else None

    def capacity(value, x, anchor, offset, alignment='MC'):
        if notes is not None:
            notes.append((f'[M]={vn(value)}', x, anchor))
        else:
            nhan_M(f, value, x, anchor+offset, alignment)
    n = sum(1 for x in C.xg if x * 1000 <= E + 1)
    gx = [x * 1000 for x in C.xg[:n]]
    f.line((0, 0), (E, 0))
    for env, neg in ((C.envP, 0), (C.envN, 1)):
        f.poly(goc(env[:n], gx), 0, sc)
        for i in range(5):
            m = (C.Mmin_dc if neg else C.Mmax_dc)[i]
            if abs(m) * sc > 8 * s and not (i == 1 and neg) and not (i == 3 and not neg):
                if notes is not None:
                    notes.append((vn(abs(m)), DN[i], -m*sc))
                else:
                    f.text(vn(abs(m)), DN[i]+1.4*s, -m*sc*.45, 1.9, rot=90)
    D, q = C.dc_design, T.q
    a, b, e = C.dc_cuts[0], C.dc_cuts[1], q('Nhịp giữa – trái')
    l1, l2, l3 = (q(f'Gối B – trái (đợt {i})') for i in (1, 2, 3))
    r1, r2 = (q(f'Gối B – phải (đợt {i})') for i in (1, 2))
    u, v = [x['Mu'] for x in D], [x['Mur'] for x in D]
    P = [[(0, v[0]), (a['x'], v[0]), (a['x'], u[0]), (b['x'], u[0]), (b['x'], v[0]), (LN, v[0])],
         [(LN, v[2]), (e['x'], v[2]), (e['x'], u[2]), (E, u[2])],
         [(0, -l3['Mr']), (l3['x'], -l3['Mr']), (l3['x'], -l2['Mr']), (l2['x'], -l2['Mr']), (l2['x'], -l1['Mr']), (l1['x'], -l1['Mr']), (l1['x'], -u[1]),
          (r1['x'], -u[1]), (r1['x'], -r1['Mr']), (r2['x'], -r1['Mr']), (r2['x'], -r2['Mr']), (E, -r2['Mr'])]]
    for p in P:
        f.poly(p, 0, sc, 'VAT_LIEU', step=1.8 * s)
    for t, x0, x1 in ((v[0], 0, a['x']), (u[0], a['x'], b['x']), (v[0], b['x'], LN), (v[2], LN, e['x']), (u[2], e['x'], E)):
        capacity(t, (x0+x1)/2, -t*sc, -1.8*s)
    for t, x0, x1 in ((l3['Mr'], 0, l3['x']), (r2['Mr'], r2['x'], E)):
        capacity(t, (x0+x1)/2, t*sc, 1.8*s)
    capacity(l2['Mr'], l3['x']-l3['Wr']-s, l2['Mr']*sc, 1.6*s, 'MR')
    capacity(l1['Mr'], l2['x']-l2['Wr']-s, l1['Mr']*sc, 1.6*s, 'MR')
    capacity(r1['Mr'], r2['x']+r2['Wr']+s, r1['Mr']*sc, 1.6*s, 'ML')
    capacity(u[1], LN, u[1]*sc, 7.5*s if paper_scale else (max(u[1], abs(C.Mmin_dc[3]))-u[1])*sc+7.5*s)
    for c, k, m in ((a, -1, u[0]), (b, 1, u[0]), (e, -1, u[2])):
        W_dim(f, c['x'], k, c['Wr'], -m * sc, -m * sc - w_below)
    for c, k, m in ((l3, -1, l2['Mr']), (l2, -1, l1['Mr']), (l1, -1, u[1]), (r1, 1, u[1]), (r2, 1, r1['Mr'])):
        W_dim(f, c['x'], k, c['Wr'], m * sc, m * sc + w_above)
    graph_dim = -31*s
    if notes is not None:
        lowest = outside_graph_notes(f, notes, P, sc, E)
        graph_dim = min(graph_dim, lowest-180)
    dim_origin = graph_dim+65 if paper_scale else -27*s
    f.dims([0, a['x'], b['x'], LN, e['x'], E], graph_dim, dim_origin)
    f.text('BIỂU ĐỒ BAO MÔ MEN – BIỂU ĐỒ VẬT LIỆU (kNm)', E / 2, 35 * s, 2.8, bold=True)
    # mat dung
    y, h = graph_dim - 15*s - hc, hc
    f.pl([(E, y + h), (-100, y + h), (-100, y), (LN - 200, y), (LN - 200, y - 4.5 * s), (LN + 200, y - 4.5 * s), (LN + 200, y), (E, y)])
    f.rect(-100, y - 4.5 * s, 100, y, 'NET_MANH')
    f.patt([(-100, y - 4.5 * s), (100, y)], .7)
    f.line((-100, y + h - hb), (E, y + h - hb), 'KHUAT')
    XP = (L1, 2 * L1, 4 * L1)
    for x in XP:
        f.rect(x - hp, y + h - hdp, x + hp, y + h, 'KHUAT')
    ct = C.cover_dc_t
    for xs, la in ((T.dc_dai, 'DAI'), (T.dc_treo, 'THEP')):
        for x in xs:
            if x <= E:
                f.line((x, y + 25), (x, y + h - ct), la)
    for b_ in T.dc:
        if b_.x0 < E:
            yy = {'d': y + 49 + (58 if b_.no == 2 else 0), 't': y + h - ct - 24 - (58 if b_.no == 4 else 0), 's': y + h / 2}[b_.pos]
            f.line((b_.x0, yy), (min(b_.x1, E), yy), 'THEP')
    for x0, x1, t in T.dc_vung:
        if x0 < E - 200:
            f.dim((x0, y + h), (min(x1, E), y + h), (x0, y + h + 3.2 * s), text=f'Ø{C.d_dc_st}a{t}')
    for x in XP:
        f.text(f'2x{C.n_treo}Ø{C.d_dc_st}a50', x, y + h + 1.5 * s, 1.6)
    first_dim = y - (max(9*s, 200) if paper_scale else 9*s)
    second_dim = first_dim - (max(4.5*s, 160) if paper_scale else 4.5*s)
    axis_line = second_dim - (max(3.5*s, 90) if paper_scale else 3.5*s)
    yt = axis_line - (max(11*s, 225) if paper_scale else 11*s)
    f.dims([0, L1, 2*L1, LN-200, LN+200, 4*L1], first_dim, y - 5.5*s)
    f.dims([0, LN], second_dim, first_dim)
    for x, t in ((0, '1'), (LN, '2')):
        guide_top = material_edge(P, sc, x, x, 1) if paper_scale else 32*s
        f.line((x, axis_line), (x, guide_top), 'TRUC')
        f.axis(x, axis_line-3*s, t)
    end_top = material_edge(P, sc, E, E, 1) if paper_scale else 32*s
    f.line((E, min(y - 76*s, yt - (8 if T.co_gia_giua else 7)*150 - 2*s) if paper_scale else y - 76*s), (E, end_top), 'TRUC')
    for n_, x in enumerate(XDC, 1):
        duong_cat(f, x, y + h + 8.5 * s, y - 2.5 * s, n_)
    trai(f, T.dc, yt, E, {3: 0, 6: 0, 7: 1, 5: 2, 4: 3, 10: 4, 2: 5, 9: 5, 1: 6, 8: 7}, annotation_scale=25 if paper_scale else None)
    if T.co_gia_giua:
        trai(f, [T.Bar(10, '2Ø12', 2, 12, LN - 145, 2 * LN + 145, 's')], yt, E, {10: 8}, annotation_scale=25 if paper_scale else None)


def ve():
    dp_so_do()
    dp_M()
    dp_Q()
    chu_T('13_chu_T_dam_phu', bp, hdp, round(C.bf_dp))
    dp_tiet_dien()
    c = C.dp_cuts[0]
    diem_cat('16_diem_cat_dam_phu', env_dp('Biên', 0), c['Mr'], c['x'], 'Nhịp biên dầm phụ – phía trái (kNm)')
    dp_vat_lieu()
    dp_mat_cat()
    bang('33_thong_ke_dam_phu', 'BẢNG THỐNG KÊ CỐT THÉP DẦM PHỤ (8 DẦM)', T.r_dp())
    dc_so_do()
    dc_truong_hop()
    cs, cb = list(C.res.items()), list(C.combos.items())
    km, kq = 18.5 / Mdc, 15.4 / Qdc
    nhom('21a_M_truong_hop', [(k, v[0]) for k, v in cs[:4]], 'M', 34, km)
    nhom('21b_M_truong_hop', [(k, v[0]) for k, v in cs[4:]], 'M', 34, km)
    nhom('22a_M_to_hop', [(k, v[0]) for k, v in cb[:3]], 'M', 46, km)
    nhom('22b_M_to_hop', [(k, v[0]) for k, v in cb[3:]], 'M', 46, km)
    dc_M()
    dc_mep_goi()
    nhom('25a_Q_to_hop', [(k, v[1]) for k, v in cb[:3]], 'Q', 44, kq)
    nhom('25b_Q_to_hop', [(k, v[1]) for k, v in cb[3:]], 'Q', 44, kq)
    dc_Q()
    chu_T('27_chu_T_dam_chinh', bc, hc, round(C.bf_dc))
    dc_tiet_dien()
    cot_treo()
    c = C.dc_cuts[0]
    diem_cat('30_diem_cat_dam_chinh', goc(C.envP, [x * 1000 for x in C.xg]), c['Mr'], c['x'], 'Nhịp biên dầm chính – phía trái (kNm)')
    dc_vat_lieu()
    dc_mat_cat()
    bang('34_thong_ke_dam_chinh', 'BẢNG THỐNG KÊ CỐT THÉP DẦM CHÍNH (4 DẦM)', T.r_dc())
