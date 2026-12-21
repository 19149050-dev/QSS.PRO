# -*- coding: utf-8 -*-
"""Cong cu dung Word: van ban, cong thuc OMML (Equation that), bang, hinh, muc luc."""
import io
import re
from docx import Document
from docx.enum.section import WD_ORIENT, WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.image.image import Image
from docx.shared import Cm, Pt, RGBColor

ANH = {}          # ten hinh -> bytes PNG
FONT = 'Times New Roman'
MNS = 'http://schemas.openxmlformats.org/officeDocument/2006/math'


def vn(x, n=2):
    if x is None:
        return ''
    if round(x, n) == 0:
        x = 0.0
    return f'{x:,.{n}f}'.replace(',', 'X').replace('.', ',').replace('X', '')


def v0(x):
    return vn(x, 0)


doc = Document()
_uf = OxmlElement('w:updateFields')          # Word tu cap nhat muc luc khi mo file
_uf.set(qn('w:val'), 'true')
doc.settings.element.append(_uf)
doc.core_properties.author = doc.core_properties.comments = ''
s0 = doc.sections[0]
s0.page_height, s0.page_width = Cm(29.7), Cm(21.0)
s0.left_margin, s0.right_margin, s0.top_margin, s0.bottom_margin = Cm(3), Cm(2), Cm(2), Cm(2)


def fix_font(style, size, bold=None, italic=None):
    style.font.name, style.font.size = FONT, Pt(size)
    if bold is not None:
        style.font.bold = bold
    if italic is not None:
        style.font.italic = italic
    style.font.color.rgb = RGBColor(0, 0, 0)
    rf = style.element.get_or_add_rPr().find(qn('w:rFonts'))
    for a in list(rf.attrib):
        if 'Theme' in a:
            del rf.attrib[a]
    for a in ('w:ascii', 'w:hAnsi', 'w:eastAsia', 'w:cs'):
        rf.set(qn(a), FONT)


fix_font(doc.styles['Normal'], 13)
doc.styles['Normal'].paragraph_format.space_after = Pt(3)
doc.styles['Normal'].paragraph_format.line_spacing = 1.12
for lv, sz in ((1, 16), (2, 14), (3, 13)):
    h = doc.styles[f'Heading {lv}']
    fix_font(h, sz, True, lv == 3)
    h.paragraph_format.space_before, h.paragraph_format.space_after = Pt(12 if lv == 1 else 8), Pt(5)
    h.paragraph_format.keep_with_next = True
fix_font(doc.styles['Caption'], 12, False, True)

# ------------------- CHU THUONG -------------------
TOK = re.compile(r'(_\{[^}]*\}|\^\{[^}]*\}|_[A-Za-z0-9]+|\^[0-9]+)')


def rich(p, text, bold=False, italic=False, size=None):
    for part in TOK.split(text):
        if not part:
            continue
        sub, sup = part[0] == '_' and len(part) > 1, part[0] == '^' and len(part) > 1
        if sub or sup:
            part = part[1:].strip('{}')
        r = p.add_run(part)
        r.bold, r.italic, r.font.subscript, r.font.superscript = bold, italic, sub, sup
        if size:
            r.font.size = Pt(size)
    return p


def para(text='', bold=False, italic=False, align=None, indent=True, size=None, after=None, keep=False):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER if align == 'c' else WD_ALIGN_PARAGRAPH.JUSTIFY
    if indent and align != 'c':
        p.paragraph_format.first_line_indent = Cm(1)
    if after is not None:
        p.paragraph_format.space_after = Pt(after)
    p.paragraph_format.keep_with_next = keep
    return rich(p, text, bold, italic, size)


def bullet(text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.left_indent, p.paragraph_format.first_line_indent = Cm(1.2), Cm(-0.5)
    return rich(p, '–  ' + text)


def H(text, lv):
    return doc.add_heading(text, level=lv)


# ------------------- CONG THUC -------------------
def M(tag, *kids):
    e = OxmlElement('m:' + tag) if False else _m(tag)
    for k in kids:
        if isinstance(k, list):
            for q in k:
                e.append(q)
        else:
            e.append(k)
    return e


def _m(tag):
    from lxml import etree
    return etree.Element(f'{{{MNS}}}{tag}', nsmap={'m': MNS})


def run(t, plain=False):
    r = _m('r')
    if plain:
        pr, sty = _m('rPr'), _m('sty')
        sty.set(f'{{{MNS}}}val', 'p')
        pr.append(sty)
        r.append(pr)
    w = OxmlElement('w:rPr')
    f = OxmlElement('w:rFonts')
    for a in ('w:ascii', 'w:hAnsi'):
        f.set(qn(a), 'Cambria Math')
    w.append(f)
    r.append(w)
    x = _m('t')
    x.text = t
    x.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
    r.append(x)
    return r


def parse(s):
    """Cu phap nho: \\frac{a}{b}, \\sqrt{a}, \\t{chu dung}, X_{..}, X_abc, X^2, X^{..}."""
    out, i = [], 0

    def group(j):
        d, k = 0, j
        while True:
            d += {'{': 1, '}': -1}.get(s[k], 0)
            k += 1
            if d == 0:
                return s[j + 1:k - 1], k

    def script(j):
        if s[j] == '{':
            return group(j)
        k = j
        while k < len(s) and (s[k].isalnum()):
            k += 1
        return s[j:k], k
    buf = ''

    def flush():
        nonlocal buf
        if buf:
            out.append(run(buf))
            buf = ''
    while i < len(s):
        c = s[i]
        if s.startswith('\\frac', i):
            flush()
            a, j = group(i + 5)
            b, i = group(j)
            out.append(M('f', M('num', parse(a)), M('den', parse(b))))
        elif s.startswith('\\sqrt', i):
            flush()
            a, i = group(i + 5)
            pr, dh = _m('radPr'), _m('degHide')
            dh.set(f'{{{MNS}}}val', '1')
            pr.append(dh)
            out.append(M('rad', pr, M('deg'), M('e', parse(a))))
        elif s.startswith('\\t', i):
            flush()
            a, i = group(i + 2)
            out.append(run(a, True))
        elif c in '_^':
            if buf:
                g = re.search(r"([0-9]+(?:,[0-9]+)?|.)$", buf).group(1) if c == '^' else buf[-1]
                buf = buf[:len(buf) - len(g)]
                flush()
                base = [run(g)]
            else:
                base = [out.pop()]
            a, i = script(i + 1)
            if c == '_' and i < len(s) and s[i] == '^':
                b, i = script(i + 1)
                out.append(M('sSubSup', M('e', base), M('sub', parse(a)), M('sup', parse(b))))
            else:
                out.append(M('sSub' if c == '_' else 'sSup', M('e', base), M('sub' if c == '_' else 'sup', parse(a))))
        else:
            buf += c
            i += 1
    flush()
    return out


def est(s):
    """Uoc luong be rong cong thuc (so ky tu)."""
    n, i = 0, 0

    def grp(j):
        d, k = 0, j
        while True:
            d += {'{': 1, '}': -1}.get(s[k], 0)
            k += 1
            if d == 0:
                return s[j + 1:k - 1], k
    while i < len(s):
        if s.startswith('\\frac', i):
            a, j = grp(i + 5)
            b, i = grp(j)
            n += max(est(a), est(b))
        elif s.startswith('\\sqrt', i):
            a, i = grp(i + 5)
            n += 1 + est(a)
        elif s.startswith('\\t{', i):
            a, i = grp(i + 2)
            n += len(a)
        elif s[i] in '_^{}':
            i += 1
        else:
            n += 3 if s[i] in '=<>≤≥→' else 1
            i += 1
    return n


def eq(s, keep=False):
    if ';   ' in s and est(s) > 64:
        parts = s.split(';   ')
        for q in parts[:-1]:
            eq(q, True)
        return eq(parts[-1], keep)
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(1)
    p.paragraph_format.space_before, p.paragraph_format.space_after = Pt(1), Pt(2)
    p.paragraph_format.keep_with_next = keep
    op, pr, jc = _m('oMathPara'), _m('oMathParaPr'), _m('jc')
    jc.set(f'{{{MNS}}}val', 'left')
    pr.append(jc)
    op.append(pr)
    op.append(M('oMath', parse(s)))
    p._p.append(op)
    return p


def fr(a, b):
    return '\\frac{%s}{%s}' % (a, b)


def sq(a):
    return '\\sqrt{%s}' % a


def u(t):
    """Don vi / chu dung trong cong thuc."""
    return '\\t{ %s}' % t


# ------------------- TRUONG, CHU THICH -------------------
def field(p, instr, shown=''):
    def fc(t):
        r = p.add_run()
        e = OxmlElement('w:fldChar')
        e.set(qn('w:fldCharType'), t)
        r._r.append(e)
    fc('begin')
    r = p.add_run()
    e = OxmlElement('w:instrText')
    e.set(qn('xml:space'), 'preserve')
    e.text = instr
    r._r.append(e)
    fc('separate')
    p.add_run(shown)
    fc('end')


NO = {'Hinh': 0, 'Bang': 0}
ORDER, USED = [], []


def num(key):
    """So thu tu hinh theo danh sach ORDER."""
    return ORDER.index(key) + 1


def caption(kind, label, text, keep=False):
    NO[kind] += 1
    c = doc.add_paragraph(style='Caption')
    c.alignment = WD_ALIGN_PARAGRAPH.CENTER
    c.paragraph_format.keep_with_next = keep
    c.paragraph_format.space_after = Pt(8 if kind == 'Hinh' else 3)
    c.add_run(label + ' ')
    field(c, f'SEQ {kind} \\* ARABIC', str(NO[kind]))
    rich(c, ': ' + text, italic=True)


def fig(key, text, width=15.5, hmax=22.0):
    assert ORDER[len(USED)] == key, (key, ORDER[len(USED)])
    USED.append(key)
    im = Image.from_blob(ANH[key])
    W, Hh = im.px_width, im.px_height
    width = min(width, hmax * W / Hh)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.keep_with_next = True
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.line_spacing = 1.0
    p.add_run().add_picture(io.BytesIO(ANH[key]), width=Cm(width))
    caption('Hinh', 'Hình', text)


def table(head, rows, widths, cap=None, size=11, left=()):
    if cap:
        caption('Bang', 'Bảng', cap, keep=True)
    t = doc.add_table(rows=1 + len(rows), cols=len(head))
    t.style, t.alignment, t.autofit = 'Table Grid', WD_TABLE_ALIGNMENT.CENTER, False
    for i, r in enumerate([head] + rows):
        for j, v in enumerate(r):
            c = t.rows[i].cells[j]
            c.width, c.vertical_alignment = Cm(widths[j]), WD_CELL_VERTICAL_ALIGNMENT.CENTER
            p = c.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT if i and j in left else WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_after = p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.line_spacing = 1.0
            p.paragraph_format.keep_with_next = len(rows) <= 12 and i < len(rows)
            rich(p, str(v), bold=(i == 0), size=size)
            if i == 0:
                sh = OxmlElement('w:shd')
                for a, b in (('val', 'clear'), ('color', 'auto'), ('fill', 'E7E6E6')):
                    sh.set(qn('w:' + a), b)
                c._tc.get_or_add_tcPr().append(sh)
        e = OxmlElement('w:cantSplit')
        t.rows[i]._tr.get_or_add_trPr().append(e)
    e = OxmlElement('w:tblHeader')
    t.rows[0]._tr.get_or_add_trPr().append(e)
    q = doc.add_paragraph()
    q.paragraph_format.space_after = Pt(2)
    q.paragraph_format.line_spacing = 0.7
    return t


def section(land=False):
    s = doc.add_section(WD_SECTION.NEW_PAGE)
    s.orientation = WD_ORIENT.LANDSCAPE if land else WD_ORIENT.PORTRAIT
    s.page_width, s.page_height = (Cm(29.7), Cm(21)) if land else (Cm(21), Cm(29.7))
    s.left_margin, s.right_margin = (Cm(2), Cm(2)) if land else (Cm(3), Cm(2))
    s.top_margin = s.bottom_margin = Cm(1.8 if land else 2)
    return s


def newpage():
    doc.paragraphs[-1].paragraph_format.space_after = Pt(0)
    return lambda h: setattr(h.paragraph_format, 'page_break_before', True)


def H1(text):
    h = H(text, 1)
    h.paragraph_format.page_break_before = True
    return h
