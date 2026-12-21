# -*- coding: utf-8 -*-
"""Chon o ban de the hien tung loai thep tren mat bang san (chi doi cach ve, khong doi so thep).

Mat bang co 5 cot o (A-B .. E-F, so 0..4) va 9 hang o (tu duoi len, so 0..8).
  V[k]  : cot dat thep lop duoi (1), (2) cua hang k
  M[j]  : cot dat thep mu (3), (4), (5) tai duong dam j (0..9; 0 va 9 la tuong)
  H7[i] : hang dat thep (7) cua cot i (None = khong ve)
  H6[i] : (hang, phia ghi chu) cua thep mu (6) tai dam chinh i (1..4); phia -1 trai, 1 phai
  H5    : hang dat thep mu (5) o tuong trai, tuong phai
"""
import random

KIEU = ('gom', 'bac', 'sole', 'tudo')


def _gom(m):
    c = (3, 1, 2, 0, 4)[m % 5]
    r = (4, 5, 3, 6, 2, 7, 1)[m // 5 % 7]
    return dict(V=[c] * 9, M=[c] * 10, H7=[None if i == c else r for i in range(5)],
                H6={i: (r, -1 if i <= c else 1) for i in range(1, 5)}, H5=(r, r))


def _doc(kieu, R):
    """Cot dat thep phuong canh ngan."""
    if kieu == 'bac':
        a, d, n, lech = R.randrange(5), R.choice((1, -1)), R.choice((1, 2)), R.choice((1, 2, 3, 4))
        V = [(a + d * (k // n)) % 5 for k in range(9)]
        return V, [(V[min(j, 8)] + lech) % 5 for j in range(10)]
    if kieu == 'sole':
        a, b = R.sample(range(5), 2)
        c, d = R.sample(range(5), 2)
        n = R.choice((2, 3))
        return [(a, b)[k % 2] for k in range(9)], [(c, d)[j // n % 2] for j in range(10)]
    V, M = [], []
    for ds, n in ((V, 9), (M, 10)):
        while len(ds) < n:
            ds.append(R.choice([c for c in range(5) if c not in ds[-2:]]))
    return V, M


def _ngang(V, M, R):
    """Hang dat thep phuong canh dai, chi dung o chua co thep dung. None neu khong du cho."""
    trong = {(i, r) for i in range(5) for r in range(9) if i not in (V[r], M[r], M[r + 1])}
    H7 = []
    for i in range(5):
        ds = [r for r in range(9) if (i, r) in trong and r not in H7[-1:]]
        if not ds:
            return None
        H7.append(R.choice(ds))
    H5 = []
    for i in (0, 4):
        ds = [r for r in range(9) if (i, r) in trong]
        H5.append(R.choice(ds))
    dung, H6 = {(0, H5[0]), (4, H5[1])}, {}
    for i in range(1, 5):
        ds = [(r, p) for r in range(9) for p, c in ((-1, i - 1), (1, i)) if (c, r) in trong and (c, r) not in dung]
        if not ds:
            return None
        r, p = R.choice(ds)
        H6[i] = (r, p)
        dung.add((i - 1 if p < 0 else i, r))
    return dict(V=V, M=M, H7=H7, H6=H6, H5=tuple(H5))


def lay(d):
    """d = {kieu, mau}; cung kieu va mau luon ra cung mot cach rai."""
    d = d or {}
    kieu = d.get('kieu') if d.get('kieu') in KIEU else 'gom'
    try:
        m = max(1, int(d.get('mau') or 1)) - 1
    except (TypeError, ValueError):
        m = 0
    if kieu == 'gom':
        return _gom(m)
    R = random.Random(f'{kieu}-{m}')
    for _ in range(500):
        B = _ngang(*_doc(kieu, R), R)
        if B:
            return B
    return _gom(m)
