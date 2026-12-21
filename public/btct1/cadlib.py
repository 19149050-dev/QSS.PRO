# -*- coding: utf-8 -*-
"""Lop ve: ghi lai net ve, xuat SVG (xem tren web, dua vao Word) va DXF (mo bang AutoCAD)."""
import math
from html import escape

# ten lop: mau CAD, be day net CAD (1/100 mm), kieu net, be day SVG (mm giay), net dut SVG
LOP = {'NET_MANH': (8, 15, 'CONTINUOUS', .10, ''), 'NET_DAM': (7, 40, 'CONTINUOUS', .25, ''), 'THEP': (1, 50, 'CONTINUOUS', .34, ''),
       'DAI': (3, 25, 'CONTINUOUS', .17, ''), 'TRUC': (8, 15, 'CENTER', .10, '4 .8 .9 .8'), 'KHUAT': (8, 20, 'DASHED', .13, '1.4 .7'),
       'DIM': (4, 13, 'CONTINUOUS', .09, ''), 'CHU': (7, 18, 'CONTINUOUS', .1, ''), 'NOI_LUC': (5, 40, 'CONTINUOUS', .25, ''),
       'VAT_LIEU': (6, 50, 'CONTINUOUS', .34, ''), 'TO': (9, 13, 'CONTINUOUS', .07, '')}
FIGS = {}
_RONG = {**dict.fromkeys("iIlj.,:;'|()[] ", .3), **dict.fromkeys('mwMWƯỮỪỨỬỰ%', .86), **dict.fromkeys('0123456789', .556)}


def rong(t, h):
    """Be rong chu Arial, h = chieu cao chu hoa."""
    return sum(_RONG.get(c, .68 if c.isupper() else .55) for c in t) * h / .716


def _noi(x, X, Y):
    for i in range(len(X) - 1):
        if X[i] <= x <= X[i + 1] and X[i + 1] > X[i]:
            return Y[i] + (Y[i + 1] - Y[i]) * (x - X[i]) / (X[i + 1] - X[i])
    return Y[-1]


class Fig:
    """Mot hinh: toa do la mm that; s = so mm ban ve ung voi 1 mm giay."""

    def __init__(f, name, s, slot):
        f.name, f.s, f.slot, f.e = name, s, slot, []
        f.title_entities = set()
        FIGS[name] = f

    def line(f, a, b, la='NET_MANH'):
        f.e.append(('pl', [a, b], la, False))

    def pl(f, pts, la='NET_DAM', close=False):
        f.e.append(('pl', list(pts), la, close))

    def rect(f, x0, y0, x1, y1, la='NET_DAM'):
        f.pl([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], la, True)

    def circ(f, x, y, r, la='NET_DAM'):
        f.e.append(('circ', x, y, r, la))

    def solid(f, pts, color=254):
        f.e.append(('solid', list(pts), color))

    def patt(f, pts, sc=1.0, ang=45):
        """Gạch chéo bằng nét thật (không phụ thuộc mẫu hatch). Vùng chữ nhật."""
        x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts)
        y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
        st = sc * f.s * 1.6
        c = x0 - (y1 - y0)
        while c < x1:
            a, b = (c, y0), (c + y1 - y0, y1)
            if a[0] < x0:
                a = (x0, y0 + x0 - c)
            if b[0] > x1:
                b = (x1, y0 + x1 - c)
            f.line(a, b, 'TO')
            c += st

    def dot(f, x, y, r):
        f.e.append(('dot', x, y, r))

    def text(f, t, x, y, h=2.2, al='MC', rot=0, bold=False):
        f.e.append(('text', str(t), x, y, h * f.s, al, rot, bold))

    def dim(f, p1, p2, base, ang=0, text='<>'):
        f.e.append(('dim', p1, p2, base, ang, text))

    def dims(f, xs, y, yo=None):
        yo = y + 3 * f.s if yo is None else yo
        for a, b in zip(xs, xs[1:]):
            f.dim((a, yo), (b, yo), (a, y))

    def dimsy(f, ys, x, xo):
        for a, b in zip(ys, ys[1:]):
            f.dim((xo, a), (xo, b), (x, a), 90)

    def axis(f, x, y, t, r=3.0):
        f.circ(x, y, r * f.s, 'NET_MANH')
        f.text(t, x, y, 2.6, bold=True)

    def tag(f, n, x, y):
        f.circ(x, y, 1.7 * f.s, 'NET_MANH')
        f.text(str(n), x, y, 1.8)

    def arrow(f, x, y0, y1):
        s = f.s
        f.line((x, y0), (x, y1))
        d = 1 if y1 < y0 else -1
        f.solid([(x, y1), (x - .6 * s, y1 + d * 2 * s), (x + .6 * s, y1 + d * 2 * s)], 7)

    def title(f, t, x, y):
        f.title_entities.update((len(f.e), len(f.e) + 1))
        f.text(t, x, y, 3.2, bold=True)
        w = len(t) * 1.25 * f.s
        f.line((x - w, y - 2.6 * f.s), (x + w, y - 2.6 * f.s), 'NET_DAM')

    def pin(f, x, y, roll=False):
        s = f.s
        f.pl([(x, y), (x - 1.6 * s, y - 2.6 * s), (x + 1.6 * s, y - 2.6 * s)], 'NET_MANH', True)
        q = y - 2.6 * s - (0.8 * s if roll else 0)
        f.line((x - 2.4 * s, q), (x + 2.4 * s, q))

    def poly(f, pts, y0, sc, la='NOI_LUC', step=None):
        """Biểu đồ: pts = (x, M); giá trị dương vẽ xuống dưới."""
        q = [(x, y0 - m * sc) for x, m in pts]
        f.pl(q, la)
        for (x, y) in (q[0], q[-1]):
            if abs(y - y0) > 1e-6:
                f.line((x, y0), (x, y), la)
        if step:
            X, Y = [p[0] for p in pts], [p[1] for p in pts]
            n = int((X[-1] - X[0]) / step)
            for i in range(1, n):
                x = X[0] + (X[-1] - X[0]) * i / n
                m = _noi(x, X, Y)
                if abs(m * sc) > .3 * f.s:
                    f.line((x, y0), (x, y0 - m * sc), 'TO')

    def brk(f, x, y0, y1):
        """Nét cắt lìa."""
        s, m = f.s, (y0 + y1) / 2
        f.pl([(x, y0 - 1.5 * s), (x, m - .8 * s), (x - .8 * s, m - .4 * s), (x + .8 * s, m + .4 * s), (x, m + .8 * s), (x, y1 + 1.5 * s)], 'NET_MANH')

    def lead(f, p, q, t, d=1, n=None, h=2.1, paper_scale=None):
        """Đường dẫn chú thích p -> q, chữ t, số hiệu n."""
        s = f.s
        w = (len(t) * 1.6 + 1.5) * s * h / 2.1
        if paper_scale:
            h = 2.5 * paper_scale / s
            w = max(w, rong(t, h * s) + 2 * paper_scale)
        f.line(p, q)
        f.line(q, (q[0] + d * w, q[1]))
        f.text(t, q[0] + d * w / 2, q[1] + .4 * s, h, 'BC')
        if n is not None:
            if paper_scale:
                radius = 1.8 * paper_scale
                x = q[0] + d * (w + radius + .5 * paper_scale)
                f.circ(x, q[1], radius)
                f.text(str(n), x, q[1], h)
            else:
                f.tag(n, q[0] + d * (w + 1.7 * s), q[1])

    # ---------------- SVG ----------------
    def _net(f):
        """Tach kich thuoc thanh net va chu."""
        s = f.s
        for e in f.e:
            if e[0] != 'dim':
                yield e
                continue
            _, p1, p2, base, ang, t = e
            k = 1 if ang == 90 else 0
            q = [(base[0], p[1]) if k else (p[0], base[1]) for p in (p1, p2)]
            for p, r in zip((p1, p2), q):
                v = r[1 - k] - p[1 - k]
                if abs(v) > 1.0 * s:
                    g = math.copysign(1, v)
                    a = (p[0] + g * s, p[1]) if k else (p[0], p[1] + g * s)
                    b = (r[0] + g * .9 * s, r[1]) if k else (r[0], r[1] + g * .9 * s)
                    yield ('pl', [a, b], 'DIM', False)
                yield ('pl', [(r[0] - .65 * s, r[1] - .65 * s), (r[0] + .65 * s, r[1] + .65 * s)], 'NET_MANH', False)
            q.sort(key=lambda p: p[k])
            yield ('pl', [(q[0][0] - (0 if k else .7 * s), q[0][1] - (.7 * s if k else 0)), (q[1][0] + (0 if k else .7 * s), q[1][1] + (.7 * s if k else 0))], 'DIM', False)
            d = abs(q[1][k] - q[0][k])
            t = t.replace('<>', f'{d:.0f}')
            mx, my = (q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2
            h = 2.0 * s
            w = rong(t, h)
            if w > d * .97:                       # nhip hep: thu chu, toi da con 70%
                h *= max(.7, d * .97 / w)
            o = .5 * s + h / 2
            yield ('text', t, mx - (o if k else 0), my + (0 if k else o), h, 'MC', 90 if k else 0, False)

    def svg(f):
        s, net = f.s, list(f._net())
        bx, by = [], []
        for e in net:
            if e[0] in ('pl', 'solid'):
                bx += [p[0] for p in e[1]]
                by += [p[1] for p in e[1]]
            elif e[0] in ('circ', 'dot'):
                bx += [e[1] - e[3], e[1] + e[3]]
                by += [e[2] - e[3], e[2] + e[3]]
            else:
                _, t, x, y, h, al, rot, bold = e
                w = rong(t, h) * (1.06 if bold else 1)
                x0 = {'C': -w / 2, 'L': 0, 'R': -w}[al[1]]
                y0 = -h / 2 if al[0] == 'M' else 0
                c, n = math.cos(math.radians(rot)), math.sin(math.radians(rot))
                for u in (x0, x0 + w):
                    for v in (y0 - .3 * h, y0 + 1.25 * h):
                        bx.append(x + u * c - v * n)
                        by.append(y + u * n + v * c)
        X0, X1, Y0, Y1 = min(bx) - s, max(bx) + s, min(by) - s, max(by) + s
        W, H = (X1 - X0) / s, (Y1 - Y0) / s

        def P(x, y):
            return f'{(x - X0) / s:.2f} {(Y1 - y) / s:.2f}'
        nen, duong, cham, chu = [], {}, [], []
        for e in net:
            if e[0] == 'pl':
                duong.setdefault(e[2], []).append('M' + 'L'.join(P(*p) for p in e[1]) + ('Z' if e[3] else ''))
            elif e[0] == 'solid':
                (nen if e[2] != 7 else cham).append(f'<path d="M{"L".join(P(*p) for p in e[1])}Z" fill="{"#000" if e[2] == 7 else "#dadada"}"/>')
            elif e[0] in ('circ', 'dot'):
                a, b = P(e[1], e[2]).split()
                st = f'fill="#fff" stroke="#000" stroke-width="{LOP[e[4]][3]}"' if e[0] == 'circ' else 'fill="#000"'
                cham.append(f'<circle cx="{a}" cy="{b}" r="{e[3] / s:.2f}" {st}/>')
            else:
                _, t, x, y, h, al, rot, bold = e
                a, b = P(x, y).split()
                dy = h / 2 / s if al[0] == 'M' else -.12 * h / s
                an = {'C': 'middle', 'L': 'start', 'R': 'end'}[al[1]]
                chu.append(f'<text transform="translate({a} {b}) rotate({-rot})" y="{dy:.2f}" font-size="{h / s / .716:.2f}" text-anchor="{an}"'
                           + (' font-weight="700"' if bold else '') + f'>{escape(t)}</text>')
        net_ = ''.join(f'<path d="{"".join(d)}" stroke="{"#777" if la == "TO" else "#000"}" stroke-width="{LOP[la][3]}"'
                       + (f' stroke-dasharray="{LOP[la][4]}"' if LOP[la][4] else '') + '/>' for la, d in duong.items())
        return dict(w=round(W, 2), h=round(H, 2), svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.2f} {H:.2f}" width="{W:.2f}mm" height="{H:.2f}mm" '
                    f'font-family="Arial, Liberation Sans, Helvetica, sans-serif"><rect width="100%" height="100%" fill="#fff"/>{"".join(nen)}'
                    f'<g fill="none" stroke-linejoin="round">{net_}</g>{"".join(cham)}{"".join(chu)}</svg>')


# ---------------- DXF ----------------
def lam_dxf(info=None):
    import ezdxf
    from ezdxf.enums import TextEntityAlignment as TA
    from ezdxf import bbox
    AL = {'MC': TA.MIDDLE_CENTER, 'ML': TA.MIDDLE_LEFT, 'MR': TA.MIDDLE_RIGHT, 'BC': TA.BOTTOM_CENTER, 'BL': TA.BOTTOM_LEFT}
    doc = ezdxf.new('R2018', setup=['linetypes'])
    doc.header['$INSUNITS'] = 4
    doc.linetypes.add('SAN_KHUAT', pattern=[4.5, 3, -1.5])
    doc.styles.add('VN', font='arial.ttf')
    doc.styles.add('VNB', font='arialbd.ttf')
    for n, (c, lw, lt, _, _) in LOP.items():
        doc.layers.add(n, color=c, lineweight=lw, linetype=lt)
    msp = doc.modelspace()
    zones = {}
    sheet_entities = {}
    for f in FIGS.values():
        first = len(msp)
        ox, oy, s = (f.slot % 6) * 60000, -(f.slot // 6) * 70000, f.s

        def P(p):
            return ox + p[0], oy + p[1]
        ds = f'TL{s:.2f}'.replace('.', '_')
        if ds not in doc.dimstyles:
            d = doc.dimstyles.new(ds)
            for k, v in dict(dimscale=s, dimtxt=2.0, dimtsz=0.9, dimasz=0.9, dimexe=0.9, dimexo=1.0, dimgap=.5, dimtad=1,
                             dimdec=0, dimtih=0, dimtoh=0, dimdle=0.7, dimtxsty='VN', dimclrt=7, dimzin=8, dimtix=1).items():
                d.set_dxf_attrib(k, v)
        in_sheet = info is not None and f.name in SHEET_STYLE
        for idx, e in enumerate(f.e):
            if in_sheet and (idx in f.title_entities or (
                e[0] == 'text' and e[1].startswith(('BIỂU ĐỒ BAO MÔ MEN – BIỂU ĐỒ VẬT LIỆU', 'BẢNG THỐNG KÊ CỐT THÉP'))
            )):
                continue
            if e[0] == 'pl':
                at = dict(layer=e[2], ltscale=s * .35)
                if f.name == '05_thep_san_mat_bang' and e[2] == 'KHUAT' and e[1][0][1] == e[1][-1][1]:
                    at.update(linetype='SAN_KHUAT', ltscale=1)
                if len(e[1]) == 2:
                    msp.add_line(P(e[1][0]), P(e[1][1]), at)
                else:
                    msp.add_lwpolyline([P(p) for p in e[1]], close=e[3], dxfattribs=at)
            elif e[0] == 'circ':
                msp.add_circle(P(e[1:3]), e[3], dict(layer=e[4]))
            elif e[0] == 'solid':
                h = msp.add_hatch(color=e[2], dxfattribs=dict(layer='TO'))
                if e[2] != 7:
                    h.rgb = (218, 218, 218)
                h.paths.add_polyline_path([P(p) for p in e[1]], is_closed=True)
            elif e[0] == 'dot':
                h = msp.add_hatch(color=7, dxfattribs=dict(layer='THEP'))
                h.paths.add_edge_path().add_arc(P(e[1:3]), e[3], 0, 360)
            elif e[0] == 'text':
                _, t, x, y, h, al, rot, bold = e
                msp.add_text(t, height=h, rotation=rot, dxfattribs=dict(layer='CHU', style='VNB' if bold else 'VN')).set_placement(P((x, y)), align=AL[al])
            else:
                _, p1, p2, base, ang, t = e
                msp.add_linear_dim(base=P(base), p1=P(p1), p2=P(p2), angle=ang, dimstyle=ds, text=t, dxfattribs=dict(layer='DIM')).render()
        if in_sheet:
            sheet_entities[f.name] = list(msp)[first:]
            zones[f.name] = bbox.extents(sheet_entities[f.name])
    if info is not None:
        # Layout decides the true viewport scales; use those to get 2.5 mm
        # printed glyph height, independently of the drawing's model units.
        ready = {}
        for _ in range(8):
            plan = gan_layout_a1(doc, zones, info, preview=True)
            target = {k: spec[2] for k, spec in plan.items() if k not in TABLES}
            if target == ready:
                break
            for key, scale in target.items():
                if ready.get(key) == scale:
                    continue
                for entity in sheet_entities[key]:
                    if entity.dxftype() == 'TEXT':
                        entity.dxf.height = 2.5 * scale
                    elif entity.dxftype() == 'DIMENSION':
                        dim = entity.override()
                        source_scale = doc.dimstyles.get(entity.dxf.dimstyle).dxf.dimscale or 1
                        dim['dimtxt'] = 2.5 * scale / source_scale
                        old_block = entity.dxf.geometry
                        dim.render()
                        if old_block and old_block != entity.dxf.geometry:
                            doc.blocks.delete_block(old_block, safe=False)
                zones[key] = bbox.extents(sheet_entities[key])
            ready = target
        else:
            raise ValueError('QSS_SCALE_FIT: Chưa cân được chữ 2,5 mm và tỷ lệ trên một tờ A1. Hãy tăng mẫu số tỷ lệ rồi xuất lại.')
        gan_layout_a1(doc, zones, info)
    return doc


# Only the drawing groups present on the reference sheet are printed on A1.
# The other calculated drawings are still available in Model / Hình vẽ.
SHEET_STYLE = {
    '05_thep_san_mat_bang': ('SƠ ĐỒ MẶT BẰNG SÀN', 100),
    '06_mat_cat_1_1': ('MẶT CẮT 1-1', 20),
    '07_mat_cat_2_2': ('MẶT CẮT 2-2', 20),
    '17_vat_lieu_dam_phu': ('BIỂU ĐỒ BAO VẬT LIỆU DẦM PHỤ', 25),
    '14_tiet_dien_dam_phu': ('BỐ TRÍ THÉP DẦM PHỤ', 15),
    '18_mat_cat_dam_phu': ('MẶT CẮT DẦM PHỤ', 20),
    '31_vat_lieu_dam_chinh': ('BIỂU ĐỒ BAO VẬT LIỆU DẦM CHÍNH', 25),
    '09_thong_ke_san': ('BẢNG THỐNG KÊ CỐT THÉP SÀN', None),
    '33_thong_ke_dam_phu': ('BẢNG THỐNG KÊ CỐT THÉP DẦM PHỤ', None),
    '34_thong_ke_dam_chinh': ('BẢNG THỐNG KÊ CỐT THÉP DẦM CHÍNH', None),
    '28_tiet_dien_dam_chinh': ('BỐ TRÍ THÉP DẦM CHÍNH', 15),
    '32_mat_cat_dam_chinh': ('MẶT CẮT DẦM CHÍNH', 20),
    '29_cot_treo': ('BỐ TRÍ CỐT TREO', 20),
}
TABLES = ('09_thong_ke_san', '33_thong_ke_dam_phu', '34_thong_ke_dam_chinh')


def _layout_denominator(info, key, default):
    raw = str(info.get(key) or default).strip()
    if not (raw.isascii() and raw.isdecimal() and len(raw) <= 3 and 5 <= int(raw) <= 250):
        raise ValueError('QSS_SCALE_FIT: Nhập mẫu số tỷ lệ là số nguyên từ 5 đến 250.')
    return int(raw)


def gan_layout_a1(doc, zones, info, preview=False):
    if not info.get('cad_auto_layout', True):
        return _gan_layout_a1_fixed(doc, zones, info, preview)

    from itertools import product

    fields = ('cad_tl_mb', 'cad_tl_bp', 'cad_tl_bc', 'cad_tl_dam',
              'cad_tl_mc_dc', 'cad_tl_treo', 'cad_tl_san')
    defaults = (100, 25, 25, 20, 20, 20, 15)
    values = tuple(_layout_denominator(info, k, default) for k, default in zip(fields, defaults))
    table_pct = _layout_denominator(info, 'cad_co_bang', 100)
    if not 50 <= table_pct <= 100:
        raise ValueError('QSS_SCALE_FIT: Cỡ bảng thống kê phải từ 50% đến 100%.')
    standard = (10, 15, 20, 25, 30, 35, 40, 50, 60, 75, 80, 100, 125, 150, 200, 250)
    weights = (3, 6, 7, 8, 8, 9, 25)

    def candidates(value, count):
        return (value, *[n for n in standard if n > value][:count])

    combinations = product(*(candidates(v, n) for v, n in zip(values, (0, 0, 0, 2, 2, 1, 2))))
    def penalty(candidate):
        return sum(weight * (new / old - 1) for weight, old, new in zip(weights, values, candidate))

    # Reuse the selection on later passes after the text extents are normalized.
    previous = info.get('_cad_layout_choice')
    ranked = sorted(combinations, key=penalty)
    # Try the larger-scale fallbacks on every slab level while retaining the
    # three detail scales whenever possible.
    choices = set(ranked[:180])
    choices.update(c for c in ranked if c[3:6] == values[3:6])
    for slab_ratio in candidates(values[-1], 2):
        choices.update([c for c in ranked if c[-1] == slab_ratio][:90])
    choices = sorted(choices, key=penalty)
    # Wider fallback for unusual dimensions or very small preferred denominators.
    for target in ((150, 35, 35, 25, 25, 25, 20), (200, 40, 40, 30, 30, 25, 25),
                   (250, 50, 50, 35, 35, 30, 30)):
        choices.append((*values[:3], *[max(v, t) for v, t in zip(values[3:], target[3:])]))
    if previous is not None and tuple(previous[:3]) == values[:3]:
        choices.insert(0, tuple(previous))
    tried = set()
    for choice in choices:
        if choice in tried:
            continue
        tried.add(choice)
        selected = {**info, **dict(zip(fields, choice))}
        # Reject impossible area/width combinations without invoking packing.
        ratios = {key: choice[i] for key, i in (
            ('05_thep_san_mat_bang', 0), ('17_vat_lieu_dam_phu', 1),
            ('31_vat_lieu_dam_chinh', 2), ('18_mat_cat_dam_phu', 3),
            ('32_mat_cat_dam_chinh', 4), ('29_cot_treo', 5),
            ('06_mat_cat_1_1', 6), ('07_mat_cat_2_2', 6))}
        if any(zones[k].size.x * 1.025 / scale + 4 > 809 for k, scale in ratios.items()):
            continue
        try:
            layout = _gan_layout_a1_fixed(doc, zones, selected, preview=True, fast=True)
        except ValueError as error:
            if not str(error).startswith('QSS_SCALE_FIT:'):
                raise
            continue
        info['_cad_layout_choice'] = choice
        if preview:
            return layout
        return _gan_layout_a1_fixed(doc, zones, selected, preview=False, fast=True)

    raise ValueError('QSS_SCALE_FIT: Khổ A1 không đủ chỗ cho bản vẽ.')


def _gan_layout_a1_fixed(doc, zones, info, preview=False, fast=False):
    from ezdxf.enums import TextEntityAlignment as TA


    def box(x, y, w, h, layer='A1_KHUNG'):
        p.add_lwpolyline([(x,y),(x+w,y),(x+w,y+h),(x,y+h)], close=True,
                         dxfattribs={'layer': layer})

    def label(t, x, y, size=3, bold=False, width=None, center=False, title_block=False):
        if not t:
            return
        # Fit editable single-line text in its cell without spilling across borders.
        expected = max(1, rong(t, size) * (1.12 if bold else 1.07))
        p.add_text(t, dxfattribs={
            'layer': 'A1_KHUNG_TEN' if title_block else 'A1_CHU',
            'style': 'VNB' if bold else 'VN', 'height': size,
            'width': min(1.0, width / expected) if width is not None else 1.0,
        }).set_placement((x, y), align=TA.MIDDLE_CENTER if center else TA.MIDDLE_LEFT)

    def field(key, default=''):
        t = ''.join(c if c.isprintable() and c != chr(92) else ' ' for c in str(info.get(key) or ''))
        return ' '.join(t.split())[:76] or default

    def denominator(key, default):
        return _layout_denominator(info, key, default)

    slab = denominator('cad_tl_san', 15)
    beam = denominator('cad_tl_dam', 20)
    main_section = denominator('cad_tl_mc_dc', 20)
    hanging = denominator('cad_tl_treo', 20)
    table_pct = denominator('cad_co_bang', 100)
    if not 50 <= table_pct <= 100:
        raise ValueError('QSS_SCALE_FIT: Cỡ bảng thống kê phải từ 50% đến 100%.')

    plan, mc1, mc2 = '05_thep_san_mat_bang', '06_mat_cat_1_1', '07_mat_cat_2_2'
    dp, dc = '17_vat_lieu_dam_phu', '31_vat_lieu_dam_chinh'
    dp_cat, dc_cat, treo = '18_mat_cat_dam_phu', '32_mat_cat_dam_chinh', '29_cot_treo'
    scales = {
        plan: denominator('cad_tl_mb', 100),
        dp: denominator('cad_tl_bp', 25), dc: denominator('cad_tl_bc', 25),
        mc1: slab, mc2: slab, dp_cat: beam, dc_cat: main_section, treo: hanging,
    }
    sizes = {k: (zones[k].size.x * 1.025, zones[k].size.y * 1.025)
             for k in SHEET_STYLE}
    table_scale = max(max(sizes[k][0] / 68, sizes[k][1] / 47) for k in TABLES) * 100 / table_pct
    scales.update({k: table_scale for k in TABLES})
    gap = 2 if fast else 4
    bounds = (12, 13, 825, 582) if fast else (12, 19, 825, 581)
    occupied = {'title': (657, 12, 825, 81)}
    dims = {k: (sizes[k][0] / scale + 4,
                sizes[k][1] / scale + (10 if k in TABLES else 15))
            for k, scale in scales.items()}
    surface_offset = {}
    for k in (mc1, mc2):
        f = FIGS[k]
        surface_y = f.slab_top - (f.slot // 6) * 70000
        surface_offset[k] = (zones[k].center.y - surface_y + sizes[k][1] / 2) / scales[k]
    table_group = 'schedules'
    anchor = {dp_cat: dp, dc_cat: dc, treo: dc, mc1: plan, mc2: plan}

    def intersects(a, b):
        return (a[0] < b[2] + gap - .001 and a[2] + gap > b[0] + .001 and
                a[1] < b[3] + gap - .001 and a[3] + gap > b[1] + .001)

    def distance(a, b):
        return (max(a[0]-b[2], b[0]-a[2], 0) +
                max(a[1]-b[3], b[1]-a[3], 0))

    def candidates(key):
        w, h = dims[key]
        l, bottom, r, top = bounds
        xs, ys = {l, r-w}, {bottom, top-h}
        for x0, y0, x1, y1 in occupied.values():
            xs.update((x0, x1-w, x0-w-gap, x1+gap))
            ys.update((y0, y1-h, y0-h-gap, y1+gap))
        if key in (mc1, mc2):
            other = mc2 if key == mc1 else mc1
            if other in occupied:
                ys = {occupied[other][3] - surface_offset[other] + surface_offset[key] - h}
        options = [(x, y, x+w, y+h) for x in xs for y in ys
                   if l-.001 <= x <= r-w+.001 and bottom-.001 <= y <= top-h+.001]
        options = [rect for rect in options if not any(intersects(rect, other) for other in occupied.values())]
        if key == TABLES[0]:
            other = occupied.get(TABLES[1])
            score = lambda rect: (r-rect[2], distance(rect, other), -rect[3]) if other else (r-rect[2], -rect[3])
        elif key == TABLES[1]:
            other = occupied.get(dp_cat, occupied.get(dp))
            score = lambda rect: (r-rect[2], distance(rect, other), -rect[3]) if other else (r-rect[2], -rect[3])
        elif key == TABLES[2]:
            score = lambda rect: (r-rect[2], abs(rect[1]-85))
        elif key == table_group:
            options = [rect for rect in options if rect[3] <= 155]
            score = lambda rect: (abs(rect[1]-bottom), abs(rect[2] - 653), -rect[0])
        elif key == treo:
            options = [rect for rect in options if rect[3] <= 250]
            score = lambda rect: (abs(rect[2]-r), abs(rect[1]-85))
        elif key in anchor and anchor[key] in occupied:
            other = occupied[anchor[key]]
            if key in (dp_cat, dc_cat):
                options = [rect for rect in options if distance(rect, other) <= (24 if fast else 12)]
            score = lambda rect: (distance(rect, other), abs((rect[0]+rect[2]-other[0]-other[2])/2), -rect[3])
        elif key == plan:
            score = lambda rect: (-rect[3], rect[0])
        elif key == dc:
            score = lambda rect: (-rect[3], -rect[2])
        else:
            score = lambda rect: (-rect[3], rect[0])
        return sorted(options, key=score)

    attempts = 0

    def pack(keys):
        nonlocal attempts
        attempts += 1
        if attempts > (800 if fast else 8000):
            return False
        if not keys:
            return True
        key, *rest = keys
        for rect in candidates(key):
            occupied[key] = rect
            if pack(rest):
                return True
            occupied.pop(key)
        return False

    def arrange_marked():
        l, bottom, r, top = bounds

        def rect(key, x, y):
            w, h = dims[key]
            return (x, y-h, x+w, y)

        drawing = {
            plan: rect(plan, l, top),
            dc: rect(dc, r-dims[dc][0], top),
        }
        below_main = drawing[dc][1] - gap
        dc_left = max(drawing[plan][2]+gap, min(drawing[dc][0], r-dims[dc_cat][0]))
        drawing[dc_cat] = rect(dc_cat, dc_left, below_main)
        below_plan = min(drawing[plan][1], drawing[dc_cat][1]) - gap
        drawing[dp] = rect(dp, l, below_plan)
        drawing[dp_cat] = rect(dp_cat, drawing[dp][2]+gap, drawing[dp][3])
        slab_top = bottom + dims[mc1][1] - surface_offset[mc1]
        slab_top = max(slab_top, bottom + dims[mc2][1] - surface_offset[mc2])
        drawing[mc1] = rect(mc1, l, slab_top + surface_offset[mc1])
        drawing[mc2] = rect(mc2, drawing[mc1][2]+gap, slab_top + surface_offset[mc2])
        # Use the free lower-right strip for the hanger and three schedules.
        table_x = drawing[mc2][2] + gap
        table_bottom = bottom + 5
        for k in TABLES[:2]:
            drawing[k] = rect(k, table_x, table_bottom+dims[k][1])
            table_bottom = drawing[k][3] + gap
        main_table = TABLES[2]
        drawing[main_table] = rect(main_table, r-dims[main_table][0],
                                    occupied['title'][3]+gap+dims[main_table][1])
        drawing[treo] = rect(treo, max(drawing[dp_cat][0], table_x+max(dims[k][0] for k in TABLES[:2])+gap),
                              occupied['title'][3]+gap+dims[treo][1])
        checked = list(occupied.values())
        for box in drawing.values():
            if (box[0] < l-.001 or box[1] < bottom-.001 or box[2] > r+.001 or box[3] > top+.001
                    or any(intersects(box, other) for other in checked)):
                return False
            checked.append(box)
        occupied.update(drawing)
        return True

    def arrange_adaptive():
        l, bottom, r, top = bounds

        def rect(key, x, y):
            w, h = dims[key]
            return (x, y-h, x+w, y)

        drawing = {plan: rect(plan, l, top), dc: rect(dc, r-dims[dc][0], top)}
        main_x = max(drawing[plan][2]+gap, min(drawing[dc][0], r-dims[dc_cat][0]))
        drawing[dc_cat] = rect(dc_cat, main_x, drawing[dc][1]-gap)
        dp_top = min(drawing[plan][1], drawing[dc_cat][1])-gap
        drawing[dp] = rect(dp, l, dp_top)
        slab_top = max(bottom+dims[k][1]-surface_offset[k] for k in (mc1, mc2))
        mc2_x = l+dims[mc1][0]+gap
        if mc2_x+dims[mc2][0] > occupied['title'][0]-gap:
            slab_top = max(slab_top, occupied['title'][3]+gap+dims[mc2][1]-surface_offset[mc2])
        drawing[mc1] = rect(mc1, l, slab_top+surface_offset[mc1])
        drawing[mc2] = rect(mc2, mc2_x, slab_top+surface_offset[mc2])
        checked = list(occupied.values())
        for box in drawing.values():
            if (box[0] < l-.001 or box[1] < bottom-.001 or box[2] > r+.001 or box[3] > top+.001
                    or any(intersects(box, other) for other in checked)):
                return False
            checked.append(box)
        occupied.update(drawing)
        if fast:
            section = rect(dp_cat, drawing[dp][2]+gap, drawing[dp][3])
            hanger = rect(treo, r-dims[treo][0], occupied['title'][3]+gap+dims[treo][1])
            stack_top = min(drawing[dp][3], drawing[dc_cat][1]-gap)
            stack_bottom = hanger[3]+gap
            available = stack_top-stack_bottom-2*gap-3*10
            if available > 0:
                compact_scale = max(table_scale, sum(sizes[k][1] for k in TABLES)/available)
                if compact_scale <= table_scale*1.23:
                    table_dims = {k: dims[k] for k in TABLES}
                    for k in TABLES:
                        dims[k] = (sizes[k][0]/compact_scale+4, sizes[k][1]/compact_scale+10)
                    # Center the secondary sections in the free strip before the schedules.
                    section_left = drawing[dp][2]+gap
                    section_right = r-max(dims[k][0] for k in TABLES)-gap
                    section_x = section_left+max(0, (section_right-section_left-dims[dp_cat][0])/2)
                    section = rect(dp_cat, section_x, drawing[dp][3])
                    arranged = {dp_cat: section, treo: hanger}
                    y = stack_top
                    for k in (TABLES[1], TABLES[0], TABLES[2]):
                        arranged[k] = rect(k, r-dims[k][0], y)
                        y = arranged[k][1] - gap
                    checked = list(occupied.values())
                    valid = True
                    for box in arranged.values():
                        if (box[0] < l-.001 or box[1] < bottom-.001 or box[2] > r+.001 or box[3] > top+.001
                                or any(intersects(box, other) for other in checked)):
                            valid = False
                            break
                        checked.append(box)
                    if valid:
                        occupied.update(arranged)
                        scales.update({k: compact_scale for k in TABLES})
                        return True
                    dims.update(table_dims)
        if pack([dp_cat, treo, TABLES[2], TABLES[1], TABLES[0]]):
            return True
        for k in drawing:
            occupied.pop(k)
        return False

    # Keep both beam section groups alongside their own envelope. The schedules
    # occupy a single compact strip against a sheet edge.
    keys = [plan, dc, dc_cat, dp, dp_cat, treo, table_group, mc1, mc2]
    for horizontal in (True, False):
        if horizontal:
            dims[table_group] = (sum(dims[k][0] for k in TABLES) + gap*2,
                                 max(dims[k][1] for k in TABLES))
        else:
            dims[table_group] = (max(dims[k][0] for k in TABLES),
                                 sum(dims[k][1] for k in TABLES) + gap*2)
        attempts = 0
        if horizontal and ((arrange_adaptive() or arrange_marked()) if fast else (arrange_marked() or arrange_adaptive())):
            break
        if not fast and pack(keys):
            break
    else:
        raise ValueError('QSS_SCALE_FIT: Khổ A1 không đủ chỗ cho tỷ lệ đã nhập. Hãy tăng mẫu số tỷ lệ.')

    if table_group in occupied:
        x, y, _, top = occupied.pop(table_group)
        for k in TABLES:
            w, h = dims[k]
            occupied[k] = (x, top-h, x+w, top)
            if horizontal:
                x += w + gap
            else:
                top -= h + gap
    # Use the open space between section 2-2 and the title block.
    left = occupied[mc2][2] + gap
    right = occupied['title'][0] - gap
    w, h = dims[treo]
    if right - left >= w:
        x = (left + right - w) / 2
        y = (bounds[1] + occupied[dp][1] - h) / 2
        box_treo = (x, y, x+w, y+h)
        if y >= bounds[1] and not any(intersects(box_treo, b) for k, b in occupied.items() if k != treo):
            occupied[treo] = box_treo

    # Align the main beam schedule under the slab schedule once the hanger has moved.
    key = TABLES[2]
    x0, y0, x1, y1 = occupied[key]
    edge = occupied[TABLES[0]][2]
    aligned = (edge-(x1-x0), y0, edge, y1)
    if edge > x1 and not any(intersects(aligned, b) for k, b in occupied.items() if k != key):
        occupied[key] = aligned

    view = {k: ((rect[0]+rect[2])/2, rect[3], scales[k], rect[2]-rect[0])
            for k, rect in occupied.items() if k in scales}

    if preview:
        return view

    p = doc.layouts.new('BTCT1-A1')
    p.page_setup(size=(841, 594), margins=(0, 0, 0, 0), scale=(1, 1),
                 name='ISO_full_bleed_A1_(841.00_x_594.00_MM)')
    p.dxf.current_style_sheet = 'monochrome.ctb'
    p.dxf.plot_layout_flags |= 32
    doc.layers.add('A1_VIEWPORT', color=7, plot=0)
    doc.layers.add('A1_KHUNG', color=7, lineweight=18)
    doc.layers.add('A1_CHU', color=7, lineweight=18)
    doc.layers.add('A1_KHUNG_TEN', color=7, lineweight=18)

    box(5, 5, 831, 584)
    box(10, 10, 821, 574)
    # Orthographic detail in the vacant schedule cell, in paper millimetres.
    cage = getattr(FIGS[dc_cat], 'cage', None)
    left, low, right, _ = occupied[TABLES[1]]
    bottom = occupied['title'][3]+gap
    cell3d = (left, bottom, right, low-gap)
    if cage and low-gap-bottom >= 48 and right-left >= 60 and not any(
            intersects(cell3d, other) for other in occupied.values()):
        import math
        b,h,ct,ds,bot,top,pitch,side = cage
        length = 9*pitch
        def project(x,y,z):
            return (.766*x-.643*y, .321*x+.383*y+.866*z)
        width = .766*length+.643*b
        height = .321*length+.383*b+.866*h
        scale = min((right-left-4)/width, (low-gap-bottom-12)/height)
        mid = (left+right)/2
        def pt(x,y,z):
            u,v = project(x-length/2,y-b/2,z-h/2)
            return mid+scale*u, (bottom+low-gap+8)/2+scale*v
        doc.layers.add('A1_LONG_THEP', color=7, lineweight=18)
        def stroke(points,d,closed=False):
            p.add_lwpolyline(points, close=closed, dxfattribs={'layer':'A1_LONG_THEP','const_width':scale*d})
        rods = []
        for layers,z,sg in ((bot,25+ds,1),(top,h-ct-ds,-1)):
            for _,bars in layers:
                for d,t in bars:
                    y = 25+ds+d/2+t*(b-50-2*ds-d)
                    rods.append((y,z+sg*d/2,d))
                z += sg*(max(d for d,_ in bars)+30)
        if side:
            rods.extend((y,h/2,12) for y in (31+ds,b-31-ds))
        radius = 2*ds
        for j in range(9):
            x = pitch*(j+.5)
            loop = []
            for k,(y,z) in enumerate(((b-25-radius,h-ct-radius),(25+radius,h-ct-radius),
                                       (25+radius,25+radius),(b-25-radius,25+radius))):
                for i in range(7):
                    angle = (k+i/6)*math.pi/2
                    loop.append(pt(x,y+radius*math.cos(angle),z+radius*math.sin(angle)))
            stroke(loop,ds,True)
        for y,z,d in rods:
            stroke([pt(0,y,z),pt(length,y,z)],d)
            for x in (0,length):
                p.add_circle(pt(x,y,z),scale*d*.44,dxfattribs={'layer':'A1_LONG_THEP'})
        label('3D CỐT THÉP MINH HỌA',mid,bottom+5.8,3.2,True,right-left-3,True)

    colors = {k: doc.layers.get(k).get_vp_overrides() for k in ('THEP', 'DAI', 'DIM', 'NOI_LUC', 'VAT_LIEU')}
    for key in SHEET_STYLE:
        # Keep the established packing; hide only the two crossed-out views.
        if key in ('14_tiet_dien_dam_phu', '28_tiet_dien_dam_chinh'):
            continue
        cx, top, scale, w = view[key]
        bounds = zones[key]
        vw, vh = (v / scale for v in sizes[key])
        footprint_bottom = top - vh
        vp = p.add_viewport((cx, footprint_bottom + vh/2), (vw, vh), (bounds.center.x, bounds.center.y),
                            vh * scale, status=len(p.viewports()) + 1, dxfattribs={'layer':'A1_VIEWPORT'})
        heading, nominal = SHEET_STYLE[key]
        label(heading, cx, footprint_bottom - 4.5, 5.0, True, w - 4, True)
        # Print the true horizontal viewport scale; the Y axis of a moment graph is not length.
        basis = 'TỶ LỆ NGANG' if key in ('17_vat_lieu_dam_phu', '31_vat_lieu_dam_chinh') else 'TỶ LỆ'
        if nominal is not None:
            label(f'{basis} 1:{scale}', cx, footprint_bottom - 11.5, 3.5, False, w - 4, True)
        vp.dxf.flags |= 16384
        for layer in colors:
            colors[layer].set_color(vp.dxf.handle, 7)

    for overrides in colors.values():
        overrides.commit()


    def cell(x, y, w, h, value='', size=2.6, bold=False):
        box(x, y, w, h, 'A1_KHUNG_TEN')
        label(value, x + w/2, y + h/2, size, bold, w - 4, True, True)

    lx, rx = 661, 727
    box(lx, 42, 66, 35, 'A1_KHUNG_TEN')
    label(field('cad_truong'), lx + 33, 68, 2.65, True, 62, True, True)
    label(field('cad_khoa'), lx + 33, 59, 2.45, False, 62, True, True)
    label(field('cad_bo_mon'), lx + 33, 50, 2.45, False, 62, True, True)
    cell(rx, 68, 98, 9, 'ĐỒ ÁN BÊ TÔNG CỐT THÉP 1', 2.7, True)
    box(rx, 42, 98, 26, 'A1_KHUNG_TEN')
    ten = field('cad_ten')
    label(ten or 'SÀN SƯỜN TOÀN KHỐI', rx + 49, 59 if not ten else 55, 5.0, True, 93, True, True)
    if not ten:
        label('LOẠI BẢN DẦM', rx + 49, 49, 5.0, True, 93, True, True)
    for y, k, v in [(32, 'GVHD', 'gvhd'), (22, 'SVTH', 'sv'), (12, 'MSSV', 'mssv')]:
        cell(lx, y, 17, 10, k, 2.4, True)
        cell(lx + 17, y, 49, 10, field(v))
    for y, k, v, k2, v2 in [
        (32, 'NHÓM', field('cad_nhom'), 'MÃ ĐỀ', field('ma_de')),
        (22, 'STT', field('stt'), 'NGÀY NHẬN', field('cad_nhan')),
        (12, 'TỜ', '01/01', 'HOÀN THÀNH', field('cad_xong', field('ngay'))),
    ]:
        cell(rx, y, 15, 10, k, 2.2, True)
        cell(rx + 15, y, 15, 10, v)
        cell(rx + 30, y, 23, 10, k2, 2.2, True)
        cell(rx + 53, y, 45, 10, v2)
    if 'Layout1' in doc.layouts.names():
        doc.layouts.delete('Layout1')
    doc.layouts.set_active_layout(p.name)
    doc.header['$TILEMODE']=0

