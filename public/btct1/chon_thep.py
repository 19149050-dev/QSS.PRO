# -*- coding: utf-8 -*-
"""Tu dong chon duong kinh thanh, khoang cach dai."""
import math


def area(d):
    return math.pi * d * d / 4


def ceil50(x):
    return math.ceil(x / 50 - 1e-9) * 50


def mesh(As, hb):
    """(d, s) thep chiu luc ban; du it nhat 2%."""
    need = As * 1.02
    for d, lo in ((8, 100), (10, 100), (8, 70), (10, 70)):
        if d > hb / 10 + 1e-9:
            continue
        for s in range(200, lo - 1, -10):
            if area(d) * 1000 / s >= need:
                return d, s
    return None


def mesh_min(As, d, ss):
    for s in ss:
        if area(d) * 1000 / s >= As:
            return d, s
    return d, ss[-1]


def khe(b, cover, dst, bars):
    """Khoang ho giua cac thanh trong mot lop."""
    n = sum(k for k, _ in bars)
    return (b - 2 * (cover + dst) - sum(k * d for k, d in bars)) / (n - 1)


def hop_le_khe(b, cover, dst, bars):
    return khe(b, cover, dst, bars) >= max(25, max(d for _, d in bars)) - 1e-9


def _diem(A, d1, d2, n2):
    return A * (1 + .05 * (n2 == 1)) * (1 + .01 * (d1 - d2))


def chon_bo(As, ds, n1, n2s, ok, dmin1=0):
    """Chon (d1, n2, d2): n1 thanh d1 + n2 thanh d2, d2 <= d1, dien tich du va dat kiem tra ok()."""
    best = None
    for d1 in ds:
        if d1 < dmin1:
            continue
        for d2 in ds:
            if d2 > d1 or d1 - d2 > 6:
                continue
            for n2 in n2s:
                A = n1 * area(d1) + n2 * area(d2)
                if A < As:
                    continue
                sc = _diem(A, d1, d2, n2)
                if (best is None or sc < best[0]) and ok(d1, n2, d2):
                    best = (sc, [d1, n2, d2])
    return best and best[1]
