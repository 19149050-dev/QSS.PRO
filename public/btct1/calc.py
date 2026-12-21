# -*- coding: utf-8 -*-
"""Tinh toan Do an BTCT 1 - mat bang dang 1: 5 nhip L2 x 3 nhip 3L1.
Don vi: kN, m (tai trong, noi luc); mm, MPa (tiet dien)."""
import math
import numpy as np
import inp
from inp import LoiNhap
from chon_thep import area, mesh, mesh_min, khe, hop_le_khe, chon_bo, ceil50

CANH_BAO = []

# ---------------- SO LIEU ----------------
L1, L2 = float(inp.get("L1", 2.7)), float(inp.get("L2", 6.2))
ptc = float(inp.get("ptc", 1000)) / 100      # daN/m2 -> kN/m2
n_p = float(inp.get("n", 1.2))
L1m, L2m = round(L1 * 1000), round(L2 * 1000)
if not (1.5 <= L1 <= 3.5 and 4 <= L2 <= 8 and 2 <= ptc <= 25):
    raise LoiNhap("Số liệu ngoài phạm vi: L1 từ 1,5 đến 3,5 m; L2 từ 4 đến 8 m; Ptc từ 200 đến 2500 daN/m².")
if L2 / L1 <= 2:
    CANH_BAO.append(f"L2/L1 = {L2 / L1:.2f} ≤ 2. Đề yêu cầu bản dầm nên vẫn tính bản làm việc một phương.".replace(".", ",", 1))
t_wall = 0.20
bc = 0.40           # cot 400x400
g_gach, g_vua, g_bt = 22.0, 18.0, 25.0

# Vat lieu (TCVN 5574:2018)
Rb0, Rbt0, gb1 = 14.5, 1.05, 0.9
Rb, Rbt = gb1 * Rb0, gb1 * Rbt0       # 13.05 ; 0.945
Eb = 30000.0
Rs = 260.0          # CB300-T (san), CB300-V (thep doc dam)
Rsc = 260.0
Rsw = 210.0         # CB300-T lam dai
Es = 200000.0
xi_R = 0.8 / (1 + Rs / (Es * 0.0035))
alpha_R = xi_R * (1 - 0.5 * xi_R)
alpha_pl, xi_pl = 0.300, 0.370   # Rb <= 15 MPa (so do deo)

# ---------------- KICH THUOC ----------------
hb = int(inp.get("hb", max(80, math.ceil(1.1 / 30 * L1m / 10 - 1e-9) * 10)))
bdp, hdp = int(inp.get("bdp")), int(inp.get("hdp"))       # main.py tu chon neu de trong
bdc, hdc = int(inp.get("bdc")), int(inp.get("hdc"))
if hb < 60 or hdp < hb + 150 or hdc < hdp + 100 or bdp < 200 or bdc < bdp:
    raise LoiNhap("Kích thước tiết diện không hợp lý (dầm chính phải cao hơn dầm phụ ít nhất 100 mm, bdp ≥ 200, bdc ≥ bdp).")

# ---------------- I. BAN SAN ----------------
layers = [  # ten, h(m), gamma, gamma_f
    ("Gạch lót", 0.010, g_gach, 1.2),
    ("Vữa lót", 0.015, g_vua, 1.3),
    ("Bản BTCT", hb / 1000, g_bt, 1.1),
    ("Vữa trát", 0.010, g_vua, 1.3),
]
lay_rows = []
gs = 0.0
gs_tc = 0.0
for nm, h, gam, gf in layers:
    tc = h * gam
    tt = tc * gf
    gs += tt
    gs_tc += tc
    lay_rows.append((nm, h, gam, tc, gf, tt))
ps = n_p * ptc
qs = gs + ps        # kN/m (dai 1 m)

Cb = 0.12           # doan ban ke len tuong
l_ob = L1 - bdp / 2000 - t_wall / 2 + Cb / 2
l_o = L1 - bdp / 1000
M_s1 = qs * l_ob ** 2 / 11
M_sB = qs * max(l_ob, l_o) ** 2 / 11
M_s2 = qs * l_o ** 2 / 16


def rect(M, b, h0, Rs_=Rs):
    """Tra ve am, xi, As (mm2) cho M (kNm), b, h0 (mm)."""
    am = abs(M) * 1e6 / (Rb * b * h0 ** 2)
    xi = 1 - math.sqrt(1 - 2 * am)
    As = xi * Rb * b * h0 / Rs_
    return am, xi, As


def cap(As, b, h0, Rs_=Rs):
    """Kha nang chiu uon [M] (kNm) cua tiet dien chu nhat b x h0 chi co thep keo."""
    xi = Rs_ * As / (Rb * b * h0)
    am = xi * (1 - 0.5 * xi)
    return xi, am, am * Rb * b * h0 ** 2 / 1e6


a_s = 20
h0_s = hb - a_s
slab_sec = []
for nm, M in [("Nhịp biên (M1)", M_s1), ("Gối thứ 2 (MB)", M_sB), ("Nhịp giữa, gối giữa (M2, MC)", M_s2)]:
    am, xi, As = rect(M, 1000, h0_s)
    slab_sec.append(dict(name=nm, M=M, am=am, xi=xi, As=As, mu=As / (1000 * h0_s) * 100))


m1 = inp.chon("san", "s1") or mesh(max(slab_sec[0]["As"], slab_sec[1]["As"]), hb)
m2 = inp.chon("san", "s2") or mesh(slab_sec[2]["As"], hb)
if not m1 or not m2:
    raise LoiNhap("Bản sàn quá mỏng so với tải trọng, hãy tăng hb.")
slab_choice = [tuple(m1), tuple(m1), tuple(m2)]
for sec, (d, s) in zip(slab_sec, slab_choice):
    sec['d'], sec['s'] = d, s
    sec['Asc'] = area(d) * 1000 / s
    sec['muc'] = sec['Asc'] / (1000 * h0_s) * 100
    sec['dAs'] = (sec['Asc'] - sec['As']) / sec['As'] * 100
    if sec['Asc'] < sec['As']:
        raise LoiNhap(f"Thép sàn {sec['name']}: Ø{d}a{s} không đủ (cần {sec['As']:.0f} mm²/m).")

mu_max_s = xi_pl * Rb / Rs * 100
# Thep phan bo
pc_pb = 10 if L2 / L1 >= 3 else 20
As_pb_req = pc_pb / 100 * slab_sec[0]['As']
pb = mesh_min(As_pb_req, 6, (250, 200, 150, 120, 100))
As_pb = area(pb[0]) * 1000 / pb[1]
# Thep cau tao chiu M am vuong goc dam chinh & tren tuong
As_ct_req = max(area(6) * 1000 / 200, 0.5 * slab_sec[2]['Asc'])
ct = mesh_min(As_ct_req, 8, (200, 180, 160, 150, 140, 120, 100))
As_ct = area(ct[0]) * 1000 / ct[1]
# Doan thep mu tai goi
ratio_pg_s = ps / gs
nu = 0.25 if ratio_pg_s <= 3 else 0.30
L_mu = nu * l_o
L_ct = l_o / 4
lv_mu, lv_ct, lv_tg = ceil50(L_mu * 1000), ceil50(L_ct * 1000), ceil50(l_o * 1000 / 7 + 1)   # doan vuon (mm)

# ---------------- II. DAM PHU ----------------
Cdp = 0.20
l_ob_dp = L2 - bdc / 2000 - t_wall / 2 + Cdp / 2
l_o_dp = L2 - bdc / 1000
g_bt_dp = 1.1 * g_bt * bdp / 1000 * (hdp - hb) / 1000
gdp = gs * L1 + g_bt_dp
pdp = ps * L1
qdp = gdp + pdp
r_pg = pdp / gdp

# Bang he so beta (Vo Ba Tam) - phan am theo p/g
BETA_TAB = {  # p/g: (k, b6, b7, b8, b9, b11, b12)
    0.5: (0.166, +0.010, +0.022, +0.024, -0.004, -0.003, +0.028),
    1.0: (0.200, -0.020, +0.016, +0.009, -0.014, -0.013, +0.013),
    1.5: (0.228, -0.026, -0.003, 0.000, -0.020, -0.019, +0.004),
    2.0: (0.250, -0.030, -0.009, -0.006, -0.024, -0.023, -0.003),
    2.5: (0.270, -0.033, -0.012, -0.009, -0.027, -0.025, -0.006),
    3.0: (0.285, -0.035, -0.016, -0.014, -0.029, -0.028, -0.010),
    3.5: (0.304, -0.037, -0.019, -0.017, -0.031, -0.029, -0.013),
    4.0: (0.314, -0.038, -0.021, -0.018, -0.032, -0.030, -0.015),
    4.5: (0.324, -0.039, -0.022, -0.020, -0.033, -0.032, -0.016),
    5.0: (0.333, -0.040, -0.024, -0.021, -0.034, -0.033, -0.018),
}
keys = sorted(BETA_TAB)
if not 0.5 <= r_pg <= 5:
    raise LoiNhap(f'Tỉ số p/g của dầm phụ = {r_pg:.2f} nằm ngoài bảng tra (0,5 đến 5).')
lo_k = max(k for k in keys if k <= r_pg)
hi_k = min(k for k in keys if k >= r_pg)
if hi_k == lo_k:
    beta_int = BETA_TAB[lo_k]
else:
    t = (r_pg - lo_k) / (hi_k - lo_k)
    beta_int = tuple(a + (b - a) * t for a, b in zip(BETA_TAB[lo_k], BETA_TAB[hi_k]))
k_dp = beta_int[0]
b6, b7, b8, b9, b11, b12 = beta_int[1:]

# Diem tiet dien (x tu goi trai cua nhip), beta max/min
dp_rows = []  # (nhip, tiet dien, x_local, l, bmax, bmin)
lb, lm = l_ob_dp, l_o_dp
dp_rows += [("Biên", "0", 0.0, lb, 0.0, None),
            ("Biên", "1", 0.2 * lb, lb, 0.065, None),
            ("Biên", "2", 0.4 * lb, lb, 0.090, None),
            ("Biên", "0,425l", 0.425 * lb, lb, 0.091, None),
            ("Biên", "3", 0.6 * lb, lb, 0.075, None),
            ("Biên", "4", 0.8 * lb, lb, 0.020, None),
            ("Biên", "5", 1.0 * lb, lb, None, -0.0715)]
dp_rows += [("Thứ 2", "6", 0.2 * lm, lm, 0.018, b6),
            ("Thứ 2", "7", 0.4 * lm, lm, 0.058, b7),
            ("Thứ 2", "0,5l", 0.5 * lm, lm, 0.0625, None),
            ("Thứ 2", "8", 0.6 * lm, lm, 0.058, b8),
            ("Thứ 2", "9", 0.8 * lm, lm, 0.018, b9),
            ("Thứ 2", "10", 1.0 * lm, lm, None, -0.0625)]
dp_rows += [("Giữa", "11", 0.2 * lm, lm, 0.018, b11),
            ("Giữa", "12", 0.4 * lm, lm, 0.058, b12),
            ("Giữa", "0,5l", 0.5 * lm, lm, 0.0625, None)]
dp_tab = []
for sp, sec, x, l, bmax, bmin in dp_rows:
    # momen goi B dung nhip lon hon (l_ob)
    ll = max(lb, lm) if sec == "5" else l
    q_l2 = qdp * ll ** 2
    Mmax = None if bmax is None else bmax * q_l2
    Mmin = None if bmin is None else bmin * q_l2
    dp_tab.append(dict(span=sp, sec=sec, x=x, l=l, ql2=q_l2, bmax=bmax, bmin=bmin, Mmax=Mmax, Mmin=Mmin))

M_dp_nb = 0.091 * qdp * lb ** 2
M_dp_B = 0.0715 * qdp * max(lb, lm) ** 2
M_dp_ng = 0.0625 * qdp * lm ** 2
M_dp_C = 0.0625 * qdp * lm ** 2
Q_A = 0.4 * qdp * lb
Q_Bt = 0.6 * qdp * lb
Q_Bp = 0.5 * qdp * lm
Q_C = 0.5 * qdp * lm

# Canh chu T
hf = hb
Sf_dp = min(lm / 6 * 1000, 0.5 * (L1 * 1000 - bdp), 6 * hf)
bf_dp = bdp + 2 * Sf_dp
a_dp_gt = 45
h0_dp = hdp - a_dp_gt
Mf_dp = Rb * bf_dp * hf * (h0_dp - 0.5 * hf) / 1e6

cover_dp = 25
dst_dp = 8     # dai d8


def bars_area(bars):
    return sum(n * area(d) for n, d in bars)


def bars_str(bars):
    if len({d for _, d in bars}) == 1:
        return f"{sum(n for n, _ in bars)}Ø{bars[0][1]}"
    return " + ".join(f"{n}Ø{d}" for n, d in bars)


def a_single_layer(bars, cover, dst):
    """Tat ca thanh mot lop: a = cover + dai + d/2 (lay trong tam)."""
    A = bars_area(bars)
    return sum(n * area(d) * (cover + dst + d / 2) for n, d in bars) / A


DS_DP = (14, 16, 18, 20, 22, 25)


def thu_dp(M, b, n2s, As):
    def ok(d1, n2, d2):
        bars = [(2, d1), (n2, d2)]
        Mu = cap(bars_area(bars), b, hdp - a_single_layer(bars, cover_dp, dst_dp))[2]
        return hop_le_khe(bdp, cover_dp, dst_dp, bars) and Mu >= M
    return chon_bo(As, DS_DP, 2, n2s, ok)


dp_design = []
for k_, nm_, M_, b_ in (("nb", "Nhịp biên", M_dp_nb, bf_dp), ("gb", "Gối B", M_dp_B, bdp),
                        ("ng", "Nhịp giữa", M_dp_ng, bf_dp), ("gc", "Gối C", M_dp_C, bdp)):
    am_ = M_ * 1e6 / (Rb * b_ * h0_dp ** 2)
    if am_ > inp.get("_am_dp", alpha_pl):
        raise LoiNhap(f"Dầm phụ {bdp}×{hdp} không đủ tại {nm_}: αm = {am_:.3f} vượt giới hạn 0,30. Hãy tăng tiết diện.")
    c_ = inp.chon("dp", k_) or thu_dp(M_, b_, (1, 2), rect(M_, b_, h0_dp)[2])
    if not c_:
        raise LoiNhap(f"Dầm phụ {bdp}×{hdp}: không bố trí được thép một lớp tại {nm_}. Hãy tăng tiết diện.")
    d1_, n2_, d2_ = (int(v) for v in c_)
    dp_design.append(dict(key=k_, name=nm_, M=M_, b=b_, d1=d1_, n2=n2_, d2=d2_, bars=[(2, d1_), (n2_, d2_)], cut=[(n2_, d2_)]))
DP = {D['key']: D for D in dp_design}

for D in dp_design:
    am, xi, As = rect(D['M'], D['b'], h0_dp)
    D.update(am=am, xi=xi, As=As, mu=As / (bdp * h0_dp) * 100)
    D['Asc'] = bars_area(D['bars'])
    D['a'] = a_single_layer(D['bars'], cover_dp, dst_dp)
    D['h0'] = hdp - D['a']
    D['xi_c'], D['am_c'], D['Mu'] = cap(D['Asc'], D['b'], D['h0'])
    D['dM'] = (D['Mu'] - D['M']) / D['M'] * 100
    rem = [D['bars'][0]]
    D['rem'] = rem
    D['Asr'] = bars_area(rem)
    D['ar'] = a_single_layer(rem, cover_dp, dst_dp)
    D['h0r'] = hdp - D['ar']
    D['xi_r'], D['am_r'], D['Mur'] = cap(D['Asr'], D['b'], D['h0r'])
    D['mu_c'] = D['Asc'] / (bdp * D['h0']) * 100
    if D['Asc'] < D['As'] or D['Mu'] < D['M']:
        raise LoiNhap(f"Dầm phụ, {D['name']}: {bars_str(D['bars'])} không đủ (cần {D['As']:.0f} mm²).")
    if not hop_le_khe(bdp, cover_dp, dst_dp, D['bars']):
        CANH_BAO.append(f"Dầm phụ, {D['name']}: khoảng hở giữa các thanh {bars_str(D['bars'])} nhỏ hơn quy định.")
    if D['Mur'] >= D['M']:
        raise LoiNhap(f"Dầm phụ, {D['name']}: hai thanh góc đã đủ chịu lực, không còn điểm cắt. Hãy giảm đường kính thanh góc.")

# Cot dai dam phu
n_dp_st, d_dp_st = 2, 8
Asw_dp = n_dp_st * area(d_dp_st)


def stirrup(Q, b, h0, Asw, s_choose, q1=0.0):
    """TCVN 5574:2018 muc 8.1.3.3 - Q (kN) tai goi, q1 (kN/m = N/mm) tai phan bo tren tiet dien nghieng.
    Xet c tu h0 den 3h0; Qb = 1,5 Rbt b h0^2/c (0,5..2,5 Rbt b h0); Qsw = 0,75 qsw c0, c0 = min(c, 2h0)."""
    Qb_min = 0.5 * Rbt * b * h0 / 1e3
    Qstrut = 0.3 * Rb * b * h0 / 1e3
    s_max = Rbt * b * h0 ** 2 / (Q * 1e3)
    cs = np.linspace(h0, 3 * h0, 801)

    def Qb_(c):
        return min(max(1.5 * Rbt * b * h0 ** 2 / c, 0.5 * Rbt * b * h0), 2.5 * Rbt * b * h0)
    # qsw yeu cau
    qsw_req = 0.0
    c_req = h0
    for c in cs:
        Qc = Q * 1e3 - q1 * c
        need = (Qc - Qb_(c)) / (0.75 * min(c, 2 * h0))
        if need > qsw_req:
            qsw_req, c_req = need, c
    qsw_req = max(qsw_req, 0.25 * Rbt * b) if qsw_req > 0 else 0.0
    s_tt = Rsw * Asw / qsw_req if qsw_req > 0 else float('inf')
    qsw = Rsw * Asw / s_choose
    worst = None
    for c in cs:
        Qc = Q * 1e3 - q1 * c
        cap_ = Qb_(c) + 0.75 * qsw * min(c, 2 * h0)
        r = Qc / cap_
        if worst is None or r > worst[0]:
            worst = (r, c, Qc / 1e3, Qb_(c) / 1e3, 0.75 * qsw * min(c, 2 * h0) / 1e3)
    return dict(Qb_min=Qb_min, Qstrut=Qstrut, s_max=s_max, qsw_req=qsw_req, c_req=c_req, s_tt=s_tt,
                qsw=qsw, ok_qsw=qsw >= 0.25 * Rbt * b, s=s_choose, ratio=worst[0], c=worst[1],
                Qc=worst[2], Qb=worst[3], Qsw=worst[4], Q=Q, q1=q1)


Q_dp_max = Q_Bt
q1_dp = gdp + pdp / 2
sct_goi_dp = min(h0_dp / 2, 300)          # TCVN 5574-2018 10.3.3.2 (h0/2, 300)
sct_nhip_dp = min(0.75 * h0_dp, 500)


def chon_dai(ten, Q, b, h0, Asw, q1, ss, sct, tay):
    """Chon buoc dai lon nhat dat yeu cau."""
    for s in ([int(tay)] if tay else ss):
        r = stirrup(Q, b, h0, Asw, s, q1)
        if s <= min(sct, r['s_max'], r['s_tt']) + 1e-6 and r['ratio'] <= 1 and (r['ok_qsw'] or Q <= r['Qb_min']):
            return r
    raise LoiNhap(f"{ten}: " + (f"bước đai {tay} mm không đạt." if tay else "cốt đai không đủ chịu cắt, hãy tăng tiết diện."))


if Q_dp_max > 0.3 * Rb * bdp * h0_dp / 1e3:
    raise LoiNhap("Dầm phụ không đủ chịu nén giữa các vết nứt xiên, hãy tăng tiết diện.")
st_dp_goi = chon_dai("Đai dầm phụ gần gối", Q_dp_max, bdp, h0_dp, Asw_dp, q1_dp, (150, 120, 100, 80), sct_goi_dp, inp.chon("dp", "s1"))
Q_dp_L4 = Q_Bt - qdp * lb / 4
st_dp_nhip = chon_dai("Đai dầm phụ giữa nhịp", Q_dp_L4, bdp, h0_dp, Asw_dp, q1_dp, (250, 200, 150, 120, 100, 80), sct_nhip_dp, inp.chon("dp", "s2"))

# ---------------- III. DAM CHINH ----------------
Ldc = 3 * L1
G0 = 1.1 * g_bt * bdc / 1000 * (hdc - hb) / 1000 * L1
G1 = gdp * L2
G = G0 + G1
P = pdp * L2

# Phan tich dam lien tuc 3 nhip - phuong phap do cung
EI = 1.0
nodes = [i * L1 for i in range(10)]   # 10 nut, buoc L1
nN = len(nodes)
sup = [0, 3, 6, 9]


def solve(loads):
    """loads: dict node->F (kN, huong xuong). Tra ve M (kNm, duong keo duoi) tai nut, Q tren tung doan."""
    ndof = 2 * nN
    K = np.zeros((ndof, ndof))
    F = np.zeros(ndof)
    for e in range(nN - 1):
        L = nodes[e + 1] - nodes[e]
        k = EI / L ** 3 * np.array([[12, 6 * L, -12, 6 * L], [6 * L, 4 * L * L, -6 * L, 2 * L * L],
                                    [-12, -6 * L, 12, -6 * L], [6 * L, 2 * L * L, -6 * L, 4 * L * L]])
        idx = [2 * e, 2 * e + 1, 2 * e + 2, 2 * e + 3]
        for i in range(4):
            for j in range(4):
                K[idx[i], idx[j]] += k[i, j]
    for nd, f in loads.items():
        F[2 * nd] -= f
    fixed = [2 * s for s in sup]
    free = [i for i in range(ndof) if i not in fixed]
    u = np.zeros(ndof)
    u[free] = np.linalg.solve(K[np.ix_(free, free)], F[free])
    M = np.zeros(nN)
    Q = np.zeros(nN - 1)
    for e in range(nN - 1):
        L = nodes[e + 1] - nodes[e]
        k = EI / L ** 3 * np.array([[12, 6 * L, -12, 6 * L], [6 * L, 4 * L * L, -6 * L, 2 * L * L],
                                    [-12, -6 * L, 12, -6 * L], [6 * L, 2 * L * L, -6 * L, 4 * L * L]])
        fe = k @ u[[2 * e, 2 * e + 1, 2 * e + 2, 2 * e + 3]]
        # fe: [V1, M1, V2, M2] (luc nut tac dung len phan tu, nguoc chieu kim dong ho duong)
        Q[e] = fe[0]
        M[e] = -fe[1]
        M[e + 1] = fe[3]
    return M, Q


span_nodes = {1: [1, 2], 2: [4, 5], 3: [7, 8]}


def load_case(spans, F):
    return {nd: F for s in spans for nd in span_nodes[s]}


cases = {
    "G": load_case([1, 2, 3], G),
    "P1": load_case([1, 3], P),
    "P2": load_case([2], P),
    "P3": load_case([1, 2], P),
    "P4": load_case([2, 3], P),
    "P5": load_case([1], P),
    "P6": load_case([3], P),
}
case_desc = {
    "G": "Tĩnh tải G trên cả 3 nhịp",
    "P1": "Hoạt tải P trên nhịp 1 và nhịp 3",
    "P2": "Hoạt tải P trên nhịp 2",
    "P3": "Hoạt tải P trên nhịp 1 và nhịp 2",
    "P4": "Hoạt tải P trên nhịp 2 và nhịp 3",
    "P5": "Hoạt tải P trên nhịp 1",
    "P6": "Hoạt tải P trên nhịp 3",
}
res = {k: solve(v) for k, v in cases.items()}
MG, QG = res["G"]
combos = {}
for k in ["P1", "P2", "P3", "P4", "P5", "P6"]:
    combos["G+" + k] = (MG + res[k][0], QG + res[k][1])
Mmax_dc = np.max([c[0] for c in combos.values()], axis=0)
Mmin_dc = np.min([c[0] for c in combos.values()], axis=0)
Qmax_dc = np.max([c[1] for c in combos.values()], axis=0)
Qmin_dc = np.min([c[1] for c in combos.values()], axis=0)

# he so alpha (M = alpha*F*L) de doi chieu bang tra
alpha_G = MG / (G * Ldc)

# Momen mep goi (cot 400): goi B, C
def face_moment(Mgoi, Mtai, side_len=L1, half=bc / 2):
    return Mgoi - (Mgoi - Mtai) * half / side_len


MB_goi = Mmin_dc[3]
# dung to hop gay Mmin tai B
kB = min(combos, key=lambda k: combos[k][0][3])
Mc = combos[kB][0]
MB_mg_tr = face_moment(Mc[3], Mc[2])
MB_mg_ph = face_moment(Mc[3], Mc[4])
MB_mg = min(MB_mg_tr, MB_mg_ph)   # (gia tri am lon hon)
kC = min(combos, key=lambda k: combos[k][0][6])
McC = combos[kC][0]
MC_mg = min(face_moment(McC[6], McC[5]), face_moment(McC[6], McC[7]))

Sf_dc = min(Ldc / 6 * 1000, 0.5 * (L2 * 1000 - bdc), 6 * hf)
bf_dc = bdc + 2 * Sf_dc
d_dp_tren = max(DP["gb"]["d1"], DP["gb"]["d2"], DP["gc"]["d1"], DP["gc"]["d2"])
cover_dc_t = 25 + math.ceil(d_dp_tren / 5) * 5      # thep tren dam chinh nam duoi thep tren dam phu
a_dc_nhip, a_dc_goi = 70, 50 + cover_dc_t
h0_dc_n = hdc - a_dc_nhip
h0_dc_ng = hdc - 50      # nhip giua: thep mot lop
h0_dc_g = hdc - a_dc_goi
Mmax_span1 = max(Mmax_dc[1], Mmax_dc[2])
Mmax_span2 = max(Mmax_dc[4], Mmax_dc[5])
Mf_dc = Rb * bf_dc * hf * (h0_dc_n - 0.5 * hf) / 1e6

cover_dc = 25
dst_dc = 10


def a_layers(layers_, cover, dst, gap=30):
    """layers_: list cac lop, moi lop la list (n,d). Lop 1 sat mep."""
    tot = 0
    A = 0
    y = cover + dst
    prev_d = 0
    for i, lay in enumerate(layers_):
        dmax = max(d for n, d in lay)
        if i == 0:
            yc = y + dmax / 2
        else:
            y += prev_d + gap
            yc = y + dmax / 2
        prev_d = dmax
        for n, d in lay:
            tot += n * area(d) * yc
            A += n * area(d)
    return tot / A


DS_DC = (16, 18, 20, 22, 25, 28)
d_gia_dc = 16
MC_dc = {"nb": ("Nhịp biên", Mmax_span1, bf_dc, h0_dc_n, cover_dc), "g": ("Gối B, C", abs(MB_mg), bdc, h0_dc_g, cover_dc_t),
         "ng": ("Nhịp giữa", Mmax_span2, bf_dc, h0_dc_ng, cover_dc)}
M_neg_span2 = max(0.0, -min(Mmin_dc[4], Mmin_dc[5]))


def lop_dc(k, d1, n2, d2):
    return [[(2, d1), (n2, d2)]] if k == "ng" else [[(4, d1)], [(n2, d2)]]


def thu_dc(k, As):
    nm, M, b, h0g, cv = MC_dc[k]

    def ok(d1, n2, d2):
        L = lop_dc(k, d1, n2, d2)
        A = sum(bars_area(x) for x in L)
        if not all(hop_le_khe(bdc, cover_dc, dst_dc, x) for x in L):
            return False
        if cap(A, b, hdc - a_layers(L, cv, dst_dc))[2] < M or cap(bars_area(L[0][:1]), b, hdc - a_layers([L[0][:1]], cv, dst_dc))[2] >= M:
            return False
        # 2 thanh goc tren chay suot nhip giua phai chiu duoc M am
        return k != "g" or cap(2 * area(d1), bdc, hdc - (cover_dc_t + dst_dc + d1 / 2))[2] >= M_neg_span2
    return chon_bo(As, DS_DC, 2 if k == "ng" else 4, (1, 2) if k == "ng" else (2, 3, 4), ok)


dc_design = []
for k_, (nm_, M_, b_, h0_, cv_) in MC_dc.items():
    am_ = M_ * 1e6 / (Rb * b_ * h0_ ** 2)
    if am_ > inp.get("_am_dc", alpha_R):
        raise LoiNhap(f"Dầm chính {bdc}×{hdc} không đủ tại {nm_}: αm = {am_:.3f} > αR = {alpha_R:.3f}. Hãy tăng tiết diện.")
    c_ = inp.chon("dc", k_) or thu_dc(k_, rect(M_, b_, h0_)[2])
    if not c_:
        raise LoiNhap(f"Dầm chính {bdc}×{hdc}: không bố trí đủ thép tại {nm_}. Hãy tăng tiết diện.")
    d1_, n2_, d2_ = (int(v) for v in c_)
    L_ = lop_dc(k_, d1_, n2_, d2_)
    dc_design.append(dict(key=k_, name=nm_, M=M_, b=b_, h0g=h0_, d1=d1_, n2=n2_, d2=d2_, layers=L_, cut_layers=[L_[0][:1]],
                          cutbars=f"{n2_}Ø{d2_}" + ("" if k_ == "ng" else " (lớp 2)")))
DC = {D['key']: D for D in dc_design}
for D in dc_design:
    am, xi, As = rect(D['M'], D['b'], D['h0g'])
    D.update(am=am, xi=xi, As=As, mu=As / (bdc * D['h0g']) * 100)
    bars = [b for lay in D['layers'] for b in lay]
    D['bars'] = bars
    D['Asc'] = bars_area(bars)
    cv = cover_dc_t if 'Gối' in D['name'] else cover_dc
    D['cv'] = cv
    D['a'] = a_layers(D['layers'], cv, dst_dc)
    D['h0'] = hdc - D['a']
    D['xi_c'], D['am_c'], D['Mu'] = cap(D['Asc'], D['b'], D['h0'])
    D['dM'] = (D['Mu'] - D['M']) / D['M'] * 100
    rem = [b for lay in D['cut_layers'] for b in lay]
    D['rem'] = rem
    D['Asr'] = bars_area(rem)
    D['ar'] = a_layers(D['cut_layers'], cv, dst_dc)
    D['h0r'] = hdc - D['ar']
    D['xi_r'], D['am_r'], D['Mur'] = cap(D['Asr'], D['b'], D['h0r'])
    D['mu_c'] = D['Asc'] / (bdc * D['h0']) * 100
    if D['Asc'] < D['As'] or D['Mu'] < D['M']:
        raise LoiNhap(f"Dầm chính, {D['name']}: {bars_str(bars)} không đủ (cần {D['As']:.0f} mm²).")
    if not all(hop_le_khe(bdc, cover_dc, dst_dc, x) for x in D['layers']):
        CANH_BAO.append(f"Dầm chính, {D['name']}: khoảng hở giữa các thanh {bars_str(bars)} nhỏ hơn quy định.")
    if D['Mur'] >= D['M']:
        raise LoiNhap(f"Dầm chính, {D['name']}: phần thép giữ lại đã đủ chịu lực, không còn điểm cắt. Hãy giảm đường kính lớp 1.")

# Cot dai dam chinh
n_dc_st, d_dc_st = 2, 10
Asw_dc = n_dc_st * area(d_dc_st)
Q_dc_max = max(abs(Qmax_dc).max(), abs(Qmin_dc).max())
sct_goi_dc = min(h0_dc_g / 2, 300)
sct_nhip_dc = min(0.75 * h0_dc_n, 500)
if Q_dc_max > 0.3 * Rb * bdc * h0_dc_g / 1e3:
    raise LoiNhap("Dầm chính không đủ chịu nén giữa các vết nứt xiên, hãy tăng tiết diện.")
st_dc_goi = chon_dai("Đai dầm chính gần gối giữa", Q_dc_max, bdc, h0_dc_g, Asw_dc, 0, (150, 100, 80), sct_goi_dc, inp.chon("dc", "s1"))
Q_dc_A = max(abs(Qmax_dc[0]), abs(Qmin_dc[0]))
st_dc_A = chon_dai("Đai dầm chính gần gối biên", Q_dc_A, bdc, h0_dc_g, Asw_dc, 0, (150, 100, 80), sct_goi_dc, inp.chon("dc", "sA"))
Q_dc_mid = max(abs(Qmax_dc[[1, 4, 7]]).max(), abs(Qmin_dc[[1, 4, 7]]).max())
st_dc_nhip = chon_dai("Đai dầm chính giữa nhịp", Q_dc_mid, bdc, h0_dc_n, Asw_dc, 0, (200, 150, 100, 80), sct_nhip_dc, inp.chon("dc", "s2"))

# Cot treo
F_treo = G1 + P
hs_treo = (hdc - hdp)
As_treo = F_treo * 1e3 * (1 - hs_treo / h0_dc_g) / Rsw
m_treo = As_treo / Asw_dc
n_treo = max(2, math.ceil(m_treo / 2 - 1e-9))     # so dai moi ben dam phu, cach 50
if n_treo * 50 > min(hs_treo, (L1m - bdp) / 2 - 200):
    CANH_BAO.append('Cốt treo vượt phạm vi bố trí, nên tăng chiều cao dầm chính.')


# ---------------- CAT THEP, NEO ----------------
# Dam phu: duong bao (x tinh tu truc goi trai cua tung nhip)
def dp_env_pos(span):
    rows = [r for r in dp_tab if r['span'] == span and r['Mmax'] is not None]
    xs = [r['x'] for r in rows]
    Ms = [r['Mmax'] for r in rows]
    l = rows[0]['l']
    z = 0.15 * l      # M duong triet tieu cach mep goi 0,15 l
    if span == "Biên":
        xs += [l - z, l]; Ms += [0.0, 0.0]
    else:
        xs = [0.0, z] + xs; Ms = [0.0, 0.0] + Ms
        if span == "Giữa":
            xs2, Ms2 = list(xs), list(Ms)
            xs = xs2 + [l - x for x in reversed(xs2[:-1])]
            Ms = Ms2 + list(reversed(Ms2[:-1]))
        else:
            xs += [l - z, l]; Ms += [0.0, 0.0]
    order = np.argsort(xs)
    return np.array(xs)[order], np.array(Ms)[order]


def dp_env_neg(span):
    xs, Ms = _env_neg(span)
    return xs, np.minimum(Ms, 0.0)


def _env_neg(span):
    """M am (gia tri <0). Bien: tuyen tinh tu 0 tai (1-k)l den MB tai goi B."""
    if span == "Biên":
        l = lb
        MB = [r for r in dp_tab if r['sec'] == "5"][0]['Mmin']
        return np.array([0.0, (1 - k_dp) * l, l]), np.array([0.0, 0.0, MB])
    l = lm
    if span == "Thứ 2":
        MB = [r for r in dp_tab if r['sec'] == "5"][0]['Mmin']
        rows = [r for r in dp_tab if r['span'] == "Thứ 2" and r['bmin'] is not None]
        xs = [0.0] + [r['x'] for r in rows]
        Ms = [MB] + [r['Mmin'] for r in rows]
        return np.array(xs), np.array(Ms)
    rows = [r for r in dp_tab if r['span'] == "Giữa" and r['bmin'] is not None]
    MC = -0.0625 * qdp * lm ** 2
    xs = [0.0] + [r['x'] for r in rows]
    Ms = [MC] + [r['Mmin'] for r in rows]
    # doi xung
    xs2 = xs + [l - x for x in reversed(xs)]
    Ms2 = Ms + list(reversed(Ms))
    return np.array(xs2), np.array(Ms2)


def crossings(xs, Ms, level):
    """Tim cac x ma |M| = level (noi suy tuyen tinh)."""
    out = []
    A = np.abs(Ms)
    for i in range(len(xs) - 1):
        a, b = A[i] - level, A[i + 1] - level
        if a == 0:
            out.append(xs[i])
        elif a * b < 0:
            out.append(xs[i] + (xs[i + 1] - xs[i]) * (-a) / (b - a))
    return out


def dp_Q(span, x):
    if span == "Biên":
        return abs(0.4 * qdp * lb - qdp * x)
    return abs(0.5 * qdp * lm - qdp * x)


def W_len(Q, qsw, d):
    """W = 0,8Q/(2 qsw) + 5d >= 20d (mm); Q kN, qsw N/mm."""
    W = 0.8 * Q * 1e3 / (2 * qsw) + 5 * d
    return W, max(W, 20 * d)


qsw_dp_goi = st_dp_goi['qsw']
qsw_dp_nhip = st_dp_nhip['qsw']
dp_cuts = []


def them_dp(where, D, x, span, qsw, xr, ref):
    Q, d = dp_Q(span, x), D['d2']
    W, Wc = W_len(Q, qsw, d)
    dp_cuts.append(dict(where=where, bars=f"{D['n2']}Ø{d}", Mr=D['Mur'], x=xr * 1000, ref=ref, Q=Q, qsw=qsw, W=W, d=d, Wc=Wc))


def qsw_dp_at(x, l):
    return qsw_dp_goi if (x < l / 4 or x > 3 * l / 4) else qsw_dp_nhip


xc = crossings(*dp_env_pos("Biên"), DP['nb']['Mur'])
for side, x in zip(["trái", "phải"], [min(xc), max(xc)]):
    them_dp(f"Nhịp biên – {side}", DP['nb'], x, "Biên", qsw_dp_at(x, lb), x, "trục A")
x = crossings(*dp_env_neg("Biên"), DP['gb']['Mur'])[0]
them_dp("Gối B – trái", DP['gb'], x, "Biên", qsw_dp_at(x, lb), lb - x, "trục gối B")
x = crossings(*dp_env_neg("Thứ 2"), DP['gb']['Mur'])[0]
them_dp("Gối B – phải", DP['gb'], x, "Thứ 2", qsw_dp_at(x, lm), x, "trục gối B")
xc = crossings(*dp_env_pos("Thứ 2"), DP['ng']['Mur'])
for side, x in zip(["trái", "phải"], [min(xc), max(xc)]):
    them_dp(f"Nhịp thứ 2 – {side}", DP['ng'], x, "Thứ 2", qsw_dp_at(x, lm), x, "trục gối B")
x = crossings(*dp_env_neg("Thứ 2"), DP['gc']['Mur'])[-1]
them_dp("Gối C – trái", DP['gc'], x, "Thứ 2", qsw_dp_at(x, lm), lm - x, "trục gối C")
x = crossings(*dp_env_neg("Giữa"), DP['gc']['Mur'])[0]
them_dp("Gối C – phải", DP['gc'], x, "Giữa", qsw_dp_at(x, lm), x, "trục gối C")
# Thep tren nho hon trong hai cap thanh goc, noi chong giua nhip
d_noi_dp = min(DP['gb']['d1'], DP['gc']['d1'])
xi_, am_, Mu_top_mid = cap(2 * area(d_noi_dp), bdp, hdp - (cover_dp + dst_dp + d_noi_dp / 2))
M_neg_mid2 = abs(min(0.0, *[r['Mmin'] for r in dp_tab if r['sec'] in ('7', '8', '12')]))
if Mu_top_mid < M_neg_mid2:
    raise LoiNhap('Dầm phụ: hai thanh góc trên gối không đủ chịu mô men âm giữa nhịp, hãy tăng đường kính.')

# Dam chinh - duong bao chi tiet
xg = np.linspace(0, 3 * Ldc, 3 * 540 + 1)


def M_line(Mn):
    return np.interp(xg, nodes, Mn)


envP = np.max([M_line(c[0]) for c in combos.values()], axis=0)
envN = np.min([M_line(c[0]) for c in combos.values()], axis=0)


def Q_at(x):
    e = min(int(x // L1), 8)
    return max(abs(Qmax_dc[e]), abs(Qmin_dc[e]))


def qsw_dc_at(x):
    e = min(int(x // L1), 8)
    if e in (1, 4, 7):
        return st_dc_nhip['qsw']
    if e in (0, 8):
        return st_dc_A['qsw']
    return st_dc_goi['qsw']


def cross_grid(env, level, x0, x1):
    m = (xg >= x0) & (xg <= x1)
    X, Y = xg[m], np.abs(env[m]) - level
    out = []
    for i in range(len(X) - 1):
        if Y[i] == 0 or Y[i] * Y[i + 1] < 0:
            out.append(X[i] + (X[i + 1] - X[i]) * (-Y[i]) / (Y[i + 1] - Y[i]) if Y[i + 1] != Y[i] else X[i])
    return out


dc_cuts = []


def them_dc(where, bars, Mr, x, d):
    Q, qsw = Q_at(x), qsw_dc_at(x)
    W, Wc = W_len(Q, qsw, d)
    dc_cuts.append(dict(where=where, bars=bars, Mr=Mr, x=x * 1000, ref="trục 1", Q=Q, qsw=qsw, W=W, d=d, Wc=Wc))


D = DC['nb']
xc = cross_grid(np.maximum(envP, 0), D['Mur'], 0, Ldc)
for side, x in zip(["trái", "phải"], [min(xc), max(xc)]):
    them_dc(f"Nhịp biên – {side}", D['cutbars'], D['Mur'], x, D['d2'])
# Goi B: dot 1 cat lop 2, dot 2 cat 2 thanh giua lop 1, dot 3 hai thanh goc noi voi thep gia
D = DC['g']
Mr1 = D['Mur']
a_goc = cover_dc_t + dst_dc + D['d1'] / 2
xi2, am2, Mr2 = cap(2 * area(D['d1']), bdc, hdc - a_goc)
a_gia = cover_dc_t + dst_dc + d_gia_dc / 2
xi_g, am_g, Mr_gia = cap(2 * area(d_gia_dc), bdc, hdc - a_gia)
negB = np.minimum(envN, 0)
for stage, bars, Mr, d in [(1, D['cutbars'], Mr1, D['d2']), (2, f"2Ø{D['d1']} (lớp 1, giữa)", Mr2, D['d1'])]:
    xl = cross_grid(negB, Mr, 0, Ldc)
    xr = cross_grid(negB, Mr, Ldc, Ldc * 1.5)
    if not xl or not xr:
        raise LoiNhap("Dầm chính, gối B: không tìm được điểm cắt thép. Hãy đổi đường kính thép gối.")
    for side, x in (("trái", max(xl)), ("phải", min(xr))):
        them_dc(f"Gối B – {side} (đợt {stage})", bars, Mr, x, d)
them_dc("Gối B – trái (đợt 3)", f"2Ø{D['d1']} (góc, nối thép giá 2Ø{d_gia_dc})", Mr_gia, max(cross_grid(negB, Mr_gia, 0, Ldc)), D['d1'])
D = DC['ng']
xc = cross_grid(np.maximum(envP, 0), D['Mur'], Ldc, 2 * Ldc)
for side, x in zip(["trái", "phải"], [min(xc), max(xc)]):
    them_dc(f"Nhịp giữa – {side}", D['cutbars'], D['Mur'], x, D['d2'])

# Neo (TCVN 5574:2018 muc 10.3.5)
eta1, eta2 = 2.5, 1.0
Rbond = eta1 * eta2 * Rbt


def anchor(d, alpha, ratio=1.0):
    L0 = Rs * d / (4 * Rbond)
    Lan = max(alpha * L0 * ratio, 15 * d, 200)
    return L0, Lan


# Khoi luong be tong
n_dp_lines = 8      # tuyen dam phu (khong ke tren truc 1,4 la tuong)
n_dc_lines = 4      # truc B..E (dam truc A, F nam tren tuong)
L_tot_x = 5 * L2
L_tot_y = 3 * Ldc
V_san = L_tot_x * L_tot_y * hb / 1000
V_dp = n_dp_lines * L_tot_x * bdp / 1000 * (hdp - hb) / 1000
V_dc = n_dc_lines * L_tot_y * bdc / 1000 * (hdc - hb) / 1000
