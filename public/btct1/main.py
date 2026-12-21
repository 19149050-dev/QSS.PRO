# -*- coding: utf-8 -*-
"""Diem vao cua tab BTCT1: tinh(du_lieu) -> ket qua; ho_so(...) -> hinh + Word + DXF."""
import importlib
import json
import math
import sys

import inp

MODS = ('calc', 'thep', 'cadlib', 'cad_san', 'cad_dam', 'docw', 'tm')


def _xoa():
    for m in MODS:
        sys.modules.pop(m, None)


def _nap(d):
    _xoa()
    inp.INPUT = d
    C = importlib.import_module('calc')
    return C, importlib.import_module('thep')


def _f50(x): return math.floor(x / 50 + 1e-9) * 50


def _ung_vien(d):
    """Day tiet dien thu dan: dam phu theo L2/12, dam chinh tu 3L1/12 tro len."""
    L1, L2 = float(d['L1']) * 1000, float(d['L2']) * 1000
    b, h = d.get('bdp'), d.get('hdp')
    h0 = max(400, _f50(L2 / 12))
    dp = [(int(b or (200 if x <= 450 else 250 if x <= 600 else 300)), x) for x in ([int(h)] if h else range(h0, h0 + 401, 50))]
    b, h = d.get('bdc'), d.get('hdc')
    h0 = max(500, math.ceil(3 * L1 / 12 / 50) * 50)
    dc = [(int(b or max(250, round(x * .43 / 50) * 50)), x) for x in ([int(h)] if h else range(h0, h0 + 701, 50))]
    return dp, dc


def _tinh(d):
    for k in ('L1', 'L2', 'ptc'):
        if d.get(k) in (None, ''):
            raise inp.LoiNhap('Cần nhập đủ L1, L2 và Ptc.')
    if not (1.5 <= float(d['L1']) <= 3.5 and 4 <= float(d['L2']) <= 8):
        raise inp.LoiNhap('Số liệu ngoài phạm vi: L1 từ 1,5 đến 3,5 m; L2 từ 4 đến 8 m.')
    dp, dc = _ung_vien(d)
    i = j = 0
    loi = None
    while i < len(dp) and j < len(dc):
        x = dict(d, bdp=dp[i][0], hdp=dp[i][1], bdc=dc[j][0], hdc=dc[j][1])
        if len(dp) > 1:
            x['_am_dp'] = .27
        if len(dc) > 1:
            x['_am_dc'] = .32
            if x['hdc'] < x['hdp'] + 150 or x['bdc'] < x['bdp']:
                j += 1
                continue
        try:
            return _nap(x)
        except inp.LoiNhap as e:
            loi = e
            s = str(e).lower()
            if 'dầm chính' in s and len(dc) > 1:
                j += 1
            elif 'dầm phụ' in s and len(dp) > 1:
                i, j = i + 1, 0
            else:
                raise
    raise loi


def _kq(C, T):
    r = lambda v, n=2: round(float(v), n)
    kg = lambda rows: r(sum(v[1] for v in T.tong(rows).values()), 0)
    return dict(
        canh_bao=list(dict.fromkeys(C.CANH_BAO)),
        tiet_dien=dict(hb=C.hb, bdp=C.bdp, hdp=C.hdp, bdc=C.bdc, hdc=C.hdc),
        tai=dict(gs=r(C.gs, 3), ps=r(C.ps, 3), qs=r(C.qs, 3), gdp=r(C.gdp, 3), pdp=r(C.pdp, 3), qdp=r(C.qdp, 3), G=r(C.G), P=r(C.P)),
        san=[dict(ten=S['name'], M=r(S['M'], 3), As=r(S['As'], 0), chon=f"Ø{S['d']}a{S['s']}", Asc=r(S['Asc'], 0)) for S in C.slab_sec],
        dp=[dict(ten=D['name'], M=r(D['M']), As=r(D['As'], 0), chon=C.bars_str(D['bars']), Asc=r(D['Asc'], 0), Mu=r(D['Mu'])) for D in C.dp_design],
        dc=[dict(ten=D['name'], M=r(D['M'], 1), As=r(D['As'], 0), chon=C.bars_str(D['bars']), Asc=r(D['Asc'], 0), Mu=r(D['Mu'], 1)) for D in C.dc_design],
        dai=[dict(ten='Dầm phụ, gần gối', Q=r(C.Q_dp_max, 1), chon=f"Ø8a{T.s1p}", ti_so=r(C.st_dp_goi['ratio'])),
             dict(ten='Dầm phụ, giữa nhịp', Q=r(C.Q_dp_L4, 1), chon=f"Ø8a{T.s2p}", ti_so=r(C.st_dp_nhip['ratio'])),
             dict(ten='Dầm chính, gần gối B, C', Q=r(C.Q_dc_max, 1), chon=f"Ø10a{T.s1c}", ti_so=r(C.st_dc_goi['ratio'])),
             dict(ten='Dầm chính, gần gối biên', Q=r(C.Q_dc_A, 1), chon=f"Ø10a{T.sAc}", ti_so=r(C.st_dc_A['ratio'])),
             dict(ten='Dầm chính, giữa nhịp', Q=r(C.Q_dc_mid, 1), chon=f"Ø10a{T.s2c}", ti_so=r(C.st_dc_nhip['ratio'])),
             dict(ten='Cốt treo mỗi dầm phụ', Q=r(C.F_treo, 1), chon=f"{2 * C.n_treo}Ø10", ti_so=r(C.m_treo / 2 / C.n_treo))],
        chon=dict(san=dict(s1=list(C.slab_choice[0]), s2=list(C.slab_choice[2])),
                  dp=dict({D['key']: [D['d1'], D['n2'], D['d2']] for D in C.dp_design}, s1=T.s1p, s2=T.s2p),
                  dc=dict({D['key']: [D['d1'], D['n2'], D['d2']] for D in C.dc_design}, s1=T.s1c, sA=T.sAc, s2=T.s2c)),
        khoi_luong=[dict(ten='Bản sàn', bt=r(C.V_san), thep=kg(T.rows_san())), dict(ten='Dầm phụ', bt=r(C.V_dp), thep=kg(T.r_dp())),
                    dict(ten='Dầm chính', bt=r(C.V_dc), thep=kg(T.r_dc()))])


def tinh(s):
    """JSON vao -> JSON ra."""
    try:
        C, T = _tinh(json.loads(s))
        return json.dumps(dict(ok=True, **_kq(C, T)), ensure_ascii=False)
    except inp.LoiNhap as e:
        return json.dumps(dict(ok=False, loi=str(e)), ensure_ascii=False)


def hinh(s):
    """Ve toan bo hinh -> {ten: {svg, w, h}} (kich thuoc mm giay)."""
    _tinh(json.loads(s))
    importlib.import_module('cad_san').ve()
    importlib.import_module('cad_dam').ve()
    F = sys.modules['cadlib'].FIGS
    return json.dumps({k: f.svg() for k, f in F.items()}, ensure_ascii=False)


def dxf(s=None):
    """Ban ve DXF cua lan hinh() gan nhat."""
    import io
    b = io.StringIO()
    info = json.loads(s) if s is not None else None
    cad = sys.modules['cadlib']
    if info is None:
        cad.lam_dxf().write(b)
    else:
        dam = sys.modules['cad_dam']
        sheet_keys = ('17_vat_lieu_dam_phu', '31_vat_lieu_dam_chinh', '18_mat_cat_dam_phu', '32_mat_cat_dam_chinh', '07_mat_cat_2_2', '06_mat_cat_1_1', '29_cot_treo')
        originals = {key: cad.FIGS[key] for key in sheet_keys}
        try:
            # Tighten annotation spacing for the A1 sheet without scaling beam geometry.
            dam.dp_vat_lieu(20)
            dam.dc_vat_lieu(22)
            dam.dp_mat_cat(paper_notes=True)
            dam.dc_mat_cat(paper_notes=True)
            sys.modules['cad_san'].mc2(annotation_scale=15)
            sys.modules['cad_san'].mc1(annotation_scale=22)
            dam.cot_treo(paper_notes=True)
            cad.lam_dxf(info).write(b)
        finally:
            cad.FIGS.update(originals)
    return b.getvalue()


def word(png):
    """png: {ten: bytes} -> bytes docx."""
    import io
    W = importlib.import_module('docw')
    W.ANH.update({k: bytes(v) for k, v in png.items()})
    importlib.import_module('tm')
    b = io.BytesIO()
    W.doc.save(b)
    return b.getvalue()
