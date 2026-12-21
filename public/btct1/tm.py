# -*- coding: utf-8 -*-
"""Dung thuyet minh Word theo so lieu nhap (cong thuc Equation, hinh tu cad_san, cad_dam)."""
import math
import inp
import calc as C
import thep as T
import docw as W
from docw import (doc, para, bullet, H, H1, eq, fr, sq, u, fig, table, field, section, num, vn, v0, rich,
                  Cm, Pt, WD_ALIGN_PARAGRAPH)

W.ORDER[:] = ['01_mat_bang', '03_nhip_ban', '02_cau_tao_san', '04_mo_men_ban', '05_thep_san_mat_bang', '06_mat_cat_1_1', '07_mat_cat_2_2',
              '08_uon_moc', '09_thong_ke_san', '10_so_do_dam_phu', '11_bao_M_dam_phu', '12_bao_Q_dam_phu', '13_chu_T_dam_phu',
              '14_tiet_dien_dam_phu', '16_diem_cat_dam_phu', '17_vat_lieu_dam_phu', '18_mat_cat_dam_phu', '33_thong_ke_dam_phu',
              '19_so_do_dam_chinh', '20_truong_hop_tai', '21a_M_truong_hop', '21b_M_truong_hop', '22a_M_to_hop', '22b_M_to_hop',
              '23_bao_M_dam_chinh', '24_mo_men_mep_goi', '25a_Q_to_hop', '25b_Q_to_hop', '26_bao_Q_dam_chinh', '27_chu_T_dam_chinh',
              '28_tiet_dien_dam_chinh', '29_cot_treo', '30_diem_cat_dam_chinh', '31_vat_lieu_dam_chinh', '32_mat_cat_dam_chinh',
              '34_thong_ke_dam_chinh']
MM, MM2, KN, KNM, KM = u('mm'), u('mm²'), u('kN'), u('kNm'), u('kN/m')
P6, P3 = '×10^6', '×10^3'
Rb, Rbt = vn(C.Rb, 2), vn(C.Rbt, 3)


def gn(x):
    """So gon: 2.7 -> 2,7; 6.0 -> 6,0; 2.25 -> 2,25."""
    s = vn(x, 3).rstrip('0')
    return s + '0' if s.endswith(',') else s


def gz(x):
    """Bo phan ,0: 49.0 -> 49; 127.5 -> 127,5."""
    return vn(x, 1).removesuffix(',0')


L1, L2, L1m, L2m = gn(C.L1), gn(C.L2), C.L1m, C.L2m
hb, bp, hp, bc, hc = C.hb, C.bdp, C.hdp, C.bdc, C.hdc
lobs, los = round(C.l_ob * 1000), round(C.l_o * 1000)            # nhip ban (mm)
lbp, lmp = round(C.lb * 1000), round(C.lm * 1000)                # nhip dam phu (mm)
lbm, lmm = vn(C.lb, 3), vn(C.lm, 3)
Ldc = 3 * L1m
LM, LV = 3 * C.L1, gn(3 * C.L1)                                  # nhip dam chinh (m)
h0p, h0s = C.h0_dp, C.h0_s
PTC = round(C.ptc * 100)
SV, MSSV, GV = (inp.get(k, '………………………') for k in ('sv', 'mssv', 'gvhd'))
STT, MA = inp.get('stt'), inp.get('ma_de')
NHAN_DE = ', '.join(x for x in (f'STT {STT}' if STT else '', f'mã đề {MA}' if MA else '') if x)
DAI_P, DAI_C = C.d_dp_st, C.d_dc_st


def ss(a, b, dung='>', sai='≤'):
    """Dau so sanh dung theo gia tri thuc."""
    return dung if a > b else sai



def neg(v, n):
    return f'({vn(v, n)})' if v < 0 else vn(v, n)


# ===================== BIA =====================
for t, b, sz, af in [('TRƯỜNG ĐẠI HỌC MỞ THÀNH PHỐ HỒ CHÍ MINH', True, 14, 0), ('KHOA XÂY DỰNG', True, 14, 70), ('ĐỒ ÁN MÔN HỌC', True, 16, 6),
                     ('KẾT CẤU BÊ TÔNG CỐT THÉP 1', True, 24, 34), ('THUYẾT MINH TÍNH TOÁN', True, 18, 6),
                     ('SÀN SƯỜN TOÀN KHỐI LOẠI BẢN DẦM', True, 16, 90)]:
    para(t, b, align='c', size=sz, after=af)
for k, v in [('GVHD', GV), ('SVTH', SV), ('MSSV', MSSV), ('STT – Mã đề', NHAN_DE or '………………………'),
             ('Số liệu', f'L_1 = {L1} m; L_2 = {L2} m; P^{{tc}} = {PTC} daN/m^2')]:
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(3)
    p.paragraph_format.tab_stops.add_tab_stop(Cm(7))
    rich(p, k + ':\t', True, size=14)
    rich(p, v, size=14)
para('', after=110)
para(inp.get('ngay', 'TP. Hồ Chí Minh, tháng … năm ……'), italic=True, align='c')

# ===================== MUC LUC =====================
s = section()
s.header.is_linked_to_previous = s.footer.is_linked_to_previous = False
p = s.footer.paragraphs[0]
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
field(p, 'PAGE', '1')
p = s.header.paragraphs[0]
p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
rich(p, 'Đồ án Kết cấu BTCT 1' + (f' – SVTH: {SV}' if inp.get('sv') else '') + (f' – {NHAN_DE}' if NHAN_DE else ''), italic=True, size=10)
para('MỤC LỤC CHƯƠNG', True, align='c', size=15)
field(doc.add_paragraph(), 'TOC \\o "1-2" \\h \\z \\u', '…')
p = para('MỤC LỤC HÌNH ẢNH', True, align='c', size=15)
p.paragraph_format.page_break_before = True
field(doc.add_paragraph(), 'TOC \\h \\z \\c "Hinh"', '…')
p = para('MỤC LỤC BẢNG', True, align='c', size=15)
p.paragraph_format.page_break_before = True
field(doc.add_paragraph(), 'TOC \\h \\z \\c "Bang"', '…')

# ===================== SO LIEU =====================
H1('SỐ LIỆU THIẾT KẾ')
H('1. Số liệu đề bài', 2)
para('Thiết kế sàn sườn toàn khối loại bản dầm theo mặt bằng của đề bài. Các kích thước mặt bằng lấy '
     'theo trục tường và trục dầm; biên là tường dày 200 mm, cột giữa tiết diện 400×400 mm.')
table(['Thông số', 'Ký hiệu', 'Giá trị', 'Đơn vị'], [
    ['Cạnh ngắn ô bản (khoảng cách dầm phụ)', 'L_1', L1, 'm'], ['Cạnh dài ô bản (khoảng cách dầm chính)', 'L_2', L2, 'm'],
    ['Hoạt tải tiêu chuẩn', 'p^{tc}', f'{PTC} daN/m^2 = {gn(C.ptc)}', 'kN/m^2'], ['Hệ số độ tin cậy của hoạt tải', 'n', gn(C.n_p), '–'],
    ['Trọng lượng riêng gạch lót', 'γ_g', '22', 'kN/m^3'], ['Trọng lượng riêng vữa', 'γ_v', '18', 'kN/m^3'],
    ['Trọng lượng riêng bê tông cốt thép', 'γ_{bt}', '25', 'kN/m^3'], ['Chiều dày tường biên', 't', '200', 'mm'],
    ['Tiết diện cột', 'b_c×h_c', '400×400', 'mm']], [7.6, 2.4, 3.8, 2.0], 'Số liệu đề bài', left=(0,))
H('2. Vật liệu sử dụng', 2)
table(['Vật liệu', 'Cường độ tính toán', 'Sử dụng cho'], [
    ['Bê tông B25', 'R_b = 14,5 MPa; R_{bt} = 1,05 MPa; E_b = 30000 MPa; γ_{b1} = 0,9', 'Bản, dầm phụ, dầm chính'],
    ['Thép CB300-T', 'R_s = 260 MPa; R_{sw} = 210 MPa', 'Thép bản ' + ', '.join(f'Ø{d}' for d in sorted({T.dpb, T.d1s, T.d2s, T.dct})) + f'; cốt đai Ø{DAI_P}, Ø{DAI_C}'],
    ['Thép CB300-V', 'R_s = R_{sc} = 260 MPa; E_s = 200000 MPa', f'Thép dọc dầm Ø12 ÷ Ø{max(b.d for b in T.dp + T.dc)}']], [3.2, 7.2, 5.4], 'Đặc trưng vật liệu')
para('Cường độ bê tông có kể hệ số điều kiện làm việc γ_{b1} = 0,9, dùng cho toàn bộ các phép tính bên dưới:', keep=True)
eq(f'R_b = 0,9×14,5 = {Rb}{u("MPa")};   R_bt = 0,9×1,05 = {Rbt}{u("MPa")}')
para('Chiều cao tương đối giới hạn của vùng bê tông chịu nén (TCVN 5574:2018):', keep=True)
eq(f'ξ_R = {fr("0,8", "1+" + fr("R_s", "E_s·ε_b2"))} = {fr("0,8", "1+" + fr("260", "200000×0,0035"))} = {vn(C.xi_R, 3)};   '
   f'α_R = ξ_R·(1−0,5ξ_R) = {vn(C.xi_R, 3)}×(1−0,5×{vn(C.xi_R, 3)}) = {vn(C.alpha_R, 3)}')
para('Bản và dầm phụ tính theo sơ đồ khớp dẻo nên khống chế chặt hơn: α_m ≤ α_{pl} = 0,30 và ξ ≤ ξ_{pl} = 0,37. Dầm chính tính theo sơ đồ đàn hồi: α_m ≤ α_R.')
para('Các mô men ghi theo kNm, lực cắt theo kN, kích thước tiết diện theo mm.', italic=True)

# ===================== I. BAN SAN =====================
H1('I. BẢN SÀN')
H('1. Sơ đồ tính', 2)
para('Xét tỉ số hai cạnh ô bản:', keep=True)
eq(f'{fr("L_2", "L_1")} = {fr(L2, L1)} = {vn(C.L2 / C.L1, 2)}' + (' > 2' if C.L2 / C.L1 > 2 else ''))
para(f'với L_1 = {L1} m là cạnh ngắn, L_2 = {L2} m là cạnh dài.')
fig('01_mat_bang', 'Mặt bằng kết cấu dầm sàn', 15.8)
para(('' if C.L2 / C.L1 > 2 else 'Tỉ số hai cạnh không lớn hơn 2 nhưng đề bài yêu cầu thiết kế sàn loại bản dầm. ') + 'Xem bản là loại bản dầm, làm việc theo một phương (phương cạnh ngắn) và tính theo sơ đồ khớp dẻo. Cắt theo phương cạnh ngắn một dải rộng b = 1 m, '
     'xem dải bản như một dầm liên tục nhiều nhịp, gối tựa là tường biên và các dầm phụ. Theo yêu cầu của đề, mép ngoài bản kê lên tường được giải phóng mô men.')
H('2. Tính toán sơ bộ kích thước cấu kiện', 2)
H('a) Bản sàn', 3)
eq(f'h_b = {fr("D", "m")}·L_1 = {fr("1,1", "30")}×{L1m} = {v0(1.1 / 30 * L1m)}{MM}')
para(f'Với m là hệ số phụ thuộc loại bản (bản một phương m = 30 ÷ 35; bản hai phương m = 40 ÷ 45), D = 0,8 ÷ 1,4 là hệ số phụ thuộc tải trọng. Chọn h_b = {hb} mm.')
H('b) Dầm phụ và dầm chính', 3)
para(f'Dầm phụ có nhịp {L2m} mm:', keep=True)
eq(f'h_dp = ({fr("1", "16")}÷{fr("1", "12")})·L_2 = ({fr("1", "16")}÷{fr("1", "12")})×{L2m} = {v0(L2m / 16)}÷{v0(L2m / 12)}{MM}  →  \\t{{chọn }}h_dp = {hp}{MM}')
eq(f'b_dp = ({fr("1", "4")}÷{fr("1", "2")})·h_dp = ({fr("1", "4")}÷{fr("1", "2")})×{hp} = {v0(hp / 4)}÷{v0(hp / 2)}{MM}  →  \\t{{chọn }}b_dp = {bp}{MM}')
para(f'Dầm chính có nhịp 3L_1 = {Ldc} mm:', keep=True)
eq(f'h_dc = ({fr("1", "12")}÷{fr("1", "8")})·3L_1 = ({fr("1", "12")}÷{fr("1", "8")})×{Ldc} = {v0(Ldc / 12)}÷{v0(Ldc / 8)}{MM}  →  \\t{{chọn }}h_dc = {hc}{MM}')
eq(f'b_dc = ({fr("1", "4")}÷{fr("1", "2")})·h_dc = ({fr("1", "4")}÷{fr("1", "2")})×{hc} = {v0(hc / 4)}÷{v0(hc / 2)}{MM}  →  \\t{{chọn }}b_dc = {bc}{MM}')
para(f'Vậy chọn kích thước dầm phụ {bp}×{hp} mm, dầm chính {bc}×{hc} mm.', bold=True)
H('3. Nhịp tính toán của bản', 2)
para('Bản kê lên tường một đoạn C_b = 120 mm. Theo sơ đồ khớp dẻo, nhịp tính toán lấy theo mép gối:')
eq(f'l_ob = L_1−{fr("b_dp", "2")}−{fr("t", "2")}+{fr("C_b", "2")} = {L1m}−{fr(str(bp), "2")}−{fr("200", "2")}+{fr("120", "2")} = {v0(C.l_ob * 1000)}{MM}')
eq(f'l_o = L_1−b_dp = {L1m}−{bp} = {v0(C.l_o * 1000)}{MM}')
para('Chênh lệch giữa hai nhịp:', keep=True)
eq(f'{fr(f"{lobs}−{los}", str(los))}×100% = {vn((C.l_ob - C.l_o) / C.l_o * 100, 1)}% < 10%')
para('nên dùng được công thức nội lực của dầm liên tục đều nhịp.')
fig('03_nhip_ban', 'Sơ đồ nhịp bản sàn', 15.8)
H('4. Tải trọng tính toán', 2)
fig('02_cau_tao_san', 'Cấu tạo các lớp sàn', 8.5)
table(['Tĩnh tải tính toán g_s (kN/m^2)', 'Hoạt tải tính toán p_s (kN/m^2)', 'Tải trọng tính toán q_s (kN/m)'],
      [['g_s = Σ(γ_i × h_i × γ_{f,i})', 'p_s = γ_{f,p} × p^{tc}', 'q_s = (g_s + p_s) × b']], [5.3, 5.3, 5.3], 'Công thức xác định tải trọng')
para('Trong đó: γ_i, h_i, γ_{f,i} là trọng lượng riêng, chiều dày và hệ số độ tin cậy của lớp thứ i; γ_{f,p} là hệ số độ tin cậy của hoạt tải. Tính từng lớp:', keep=True)
for nm, h, g, tc, gf, tt in C.lay_rows:
    eq(f'\\t{{{nm}: }}g = {v0(g)}×{vn(h, 3)}×{vn(gf, 1)} = {vn(tt, 3)}{u("kN/m²")}')
rows = [[i, nm, vn(h * 1000, 0), v0(g), vn(tc, 3), vn(gf, 1), vn(tt, 3)] for i, (nm, h, g, tc, gf, tt) in enumerate(C.lay_rows, 1)]
rows += [['', 'Tổng tĩnh tải g_s', '', '', vn(C.gs_tc, 3), '', vn(C.gs, 3)], ['', 'Hoạt tải p_s', '', '', vn(C.ptc, 3), gn(C.n_p), vn(C.ps, 3)],
         ['', 'Tổng tải trọng', '', '', vn(C.gs_tc + C.ptc, 3), '', vn(C.qs, 3)]]
table(['STT', 'Lớp cấu tạo', 'h_i (mm)', 'γ_i (kN/m^3)', 'Tiêu chuẩn (kN/m^2)', 'γ_{f,i}', 'Tính toán (kN/m^2)'], rows, [1.4, 4.0, 1.7, 2.1, 2.7, 1.4, 2.6],
      'Tải trọng tác dụng lên bản sàn', left=(1,))
eq(f'q_s = (g_s+p_s)·b = ({vn(C.gs, 3)}+{vn(C.ps, 3)})×1 = {vn(C.qs, 3)}{KM}')
H('5. Xác định nội lực', 2)
para('Bản tính theo sơ đồ khớp dẻo. Mép ngoài giải phóng mô men nên tại tường M = 0. Mô men tại nhịp biên và gối thứ hai:', keep=True)
eq(f'M_1 = M_B = {fr("q_s·l_ob^2", "11")} = {fr(vn(C.qs, 3) + "×" + vn(C.l_ob, 3) + "^2", "11")} = {vn(C.M_s1, 3)}{KNM}')
para('Mô men tại các nhịp giữa và các gối giữa:', keep=True)
eq(f'M_2 = M_C = {fr("q_s·l_o^2", "16")} = {fr(vn(C.qs, 3) + "×" + vn(C.l_o, 3) + "^2", "16")} = {vn(C.M_s2, 3)}{KNM}')
para('Mô men M_B lấy theo nhịp lớn hơn trong hai nhịp kề gối. Các ô bản giữa không giảm 20% mô men để thiên về an toàn.')
fig('04_mo_men_ban', 'Sơ đồ tính toán và biểu đồ mô men của bản', 15.8)
Qs = 0.6 * C.qs * C.l_ob
Qbs = 0.5 * C.Rbt * 1000 * C.h0_s / 1000
H('6. Tính cốt thép chịu mô men uốn', 2)
para(f'Tiết diện tính toán b×h = 1000×{hb} mm. Giả thiết a = 20 mm, chiều cao làm việc h_0 = {hb} − 20 = {C.h0_s} mm. Công thức tính:', keep=True)
eq(f'α_m = {fr("M", "R_b·b·h_0^2")} ≤ α_pl;   ξ = 1−{sq("1−2α_m")};   A_s = {fr("ξ·R_b·b·h_0", "R_s")}')
eq(f'μ_min = 0,1% ≤ μ = {fr("A_s", "b·h_0")} ≤ μ_max = ξ_pl·{fr("R_b", "R_s")} = 0,37×{fr(Rb, "260")} = {vn(C.mu_max_s, 2)}%')
for i, S in enumerate([C.slab_sec[0], C.slab_sec[2]]):
    H(['a) Nhịp biên và gối thứ hai (M1 = MB)', 'b) Nhịp giữa và gối giữa (M2 = MC)'][i], 3)
    eq(f'α_m = {fr(vn(S["M"], 3) + P6, f"{Rb}×1000×{h0s}^2")} = {vn(S["am"], 4)} < α_pl = 0,30')
    eq(f'ξ = 1−{sq("1−2×" + vn(S["am"], 4))} = {vn(S["xi"], 4)}')
    eq(f'A_s = {fr(vn(S["xi"], 4) + f"×{Rb}×1000×{h0s}", "260")} = {v0(S["As"])}{MM2}')
    eq(f'μ = {fr(v0(S["As"]), f"1000×{h0s}")}×100% = {vn(S["mu"], 2)}%\\t{{  → thỏa}}')
    para(f'Chọn Ø{S["d"]}a{S["s"]} có A_{{s,ch}} = {v0(S["Asc"])} mm^2/m.')
table(['Tiết diện', 'M (kNm)', 'α_m', 'ξ', 'A_s (mm^2)', 'μ (%)', 'Chọn thép', 'A_{s,ch} (mm^2)', 'ΔA_s (%)'],
      [[S['name'], vn(S['M'], 3), vn(S['am'], 4), vn(S['xi'], 4), v0(S['As']), vn(S['mu'], 2), f'Ø{S["d"]}a{S["s"]}', v0(S['Asc']), vn(S['dAs'], 1)] for S in C.slab_sec],
      [3.7, 1.6, 1.5, 1.5, 1.6, 1.3, 1.8, 1.7, 1.4], 'Kết quả tính cốt thép bản sàn', 10.5, left=(0,))
para('Kiểm tra khả năng chịu cắt của bản khi không đặt cốt đai, lực cắt lớn nhất ở bên trái gối thứ hai:', keep=True)
eq(f'Q_max = 0,6·q_s·l_ob = 0,6×{vn(C.qs, 3)}×{vn(C.l_ob, 3)} = {vn(Qs, 2)}{KN} < 0,5·R_bt·b·h_0 = 0,5×{Rbt}×1000×{h0s}×10^{{-3}} = {vn(Qbs, 2)}{KN}')
para('Bê tông đủ chịu cắt, bản không cần đặt cốt đai.')
H('7. Bố trí cốt thép và cấu tạo', 2)
H('a) Yêu cầu chung', 3)
bullet(f'Đường kính thép chịu lực d ≤ h_b/10 = {v0(hb / 10)} mm; khoảng cách thép chịu lực 70 mm ≤ s ≤ 200 mm.')
bullet('Lớp bê tông bảo vệ 15 mm (bản trong nhà).')
H('b) Cốt thép chịu mô men âm tại gối', 3)
eq(f'{fr("p_s", "g_s")} = {fr(vn(C.ps, 3), vn(C.gs, 3))} = {vn(C.ratio_pg_s, 2)} {ss(C.ratio_pg_s, 3)} 3  →  ν = {vn(C.nu, 2)}')
para('Đoạn vươn của thép mũ tính từ mép dầm phụ:', keep=True)
eq(f'ν·l_o = {vn(C.nu, 2)}×{los} = {v0(C.L_mu * 1000)}{MM}  →  \\t{{chọn }}{T.lm}{MM}')
para(f'Chiều dài đoạn thẳng của thanh mũ: {T.lm} + {bp} + {T.lm} = {2 * T.lm + bp} mm.')
H('c) Cốt thép cấu tạo chịu mô men âm', 3)
para('Dọc theo dầm chính và tường biên, bản bị ngàm một phần nhưng sơ đồ tính đã bỏ qua mô men này, nên phải đặt thép cấu tạo:', keep=True)
eq(f'A_{{s,ct}} ≥ \\t{{max}}(Ø6a200; 50%A_{{s,nhịp}}) = \\t{{max}}(141; 0,5×{v0(C.slab_sec[2]["Asc"])}) = {v0(C.As_ct_req)}{MM2}')
para(f'Chọn Ø{T.dct}a{T.sct} (A_s = {v0(C.As_ct)} mm^2/m). Đoạn vươn ra khỏi mép dầm chính:', keep=True)
eq(f'{fr("l_o", "4")} = {fr(str(los), "4")} = {v0(C.L_ct * 1000)}{MM}  →  \\t{{chọn }}{T.lt}{MM}')
para(f'Đoạn vươn ra khỏi mép tường biên l_o/7 = {v0(los / 7)} mm, chọn {T.lv} mm.')
H('d) Cốt thép phân bố', 3)
eq(f'{fr("L_2", "L_1")} = {vn(C.L2 / C.L1, 2)} {"<" if C.L2 / C.L1 < 3 else "≥"} 3  →  A_{{s,pb}} ≥ {C.pc_pb}%A_s = {vn(C.pc_pb / 100, 1)}×{v0(C.slab_sec[0]["As"])} = {v0(C.As_pb_req)}{MM2}')
para(f'Chọn Ø{T.dpb}a{T.spb} (A_s = {v0(C.As_pb)} mm^2/m), đặt vuông góc và nằm phía trên thép chịu lực lớp dưới. Thép giữ các thanh mũ cũng dùng Ø{T.dpb}a{T.spb}.')
H('e) Neo và uốn cốt thép', 3)
bullet(f'Thép lớp dưới neo vào gối không ít hơn 10d = {10 * T.d1s} mm; tại tường biên kéo ra đến mép ngoài tường, chừa lớp bảo vệ 15 mm, tại dầm phụ kéo đến trục dầm ({gz(bp / 2)} mm).')
bullet('Thép trơn CB300-T có móc tròn ở hai đầu, phần cộng thêm mỗi móc 7,5d: ' + ', '.join(f'Ø{d} là {T.mh(d)} mm' for d in sorted({T.d1s, T.d2s, T.dpb}, reverse=True)) + '.')
bullet(f'Thép mũ bẻ móc vuông dài {hb} − 2×15 = {T.hk} mm, chống lên ván khuôn để giữ đúng cao độ.')
fig('05_thep_san_mat_bang', 'Mặt bằng bố trí cốt thép sàn', 15.8)
fig('06_mat_cat_1_1', 'Bố trí cốt thép sàn theo mặt cắt 1-1 (phương cạnh ngắn) và khai triển cốt thép', 15.8)
fig('07_mat_cat_2_2', 'Bố trí cốt thép sàn theo mặt cắt 2-2 (phương cạnh dài)', 15.8)
fig('08_uon_moc', 'Chi tiết uốn móc cốt thép sàn', 12)
H('f) Thống kê cốt thép sàn', 3)
ca, cb = T.clr_x[0], T.clr_x[1]
para(f'Số lượng thanh tính theo khoảng cách giữa hai mép gối, mỗi đầu cách mép 50 mm. Ví dụ thanh số 1 ở ô bản biên, {T.nhan(1)}, phương dài có các đoạn thông thủy '
     f'{ca} và {cb} mm:', keep=True)
eq(f'n = {fr(f"{ca}−100", str(T.s1s))}+1 = {T.cnt(ca, T.s1s)}{u("thanh")};   n = {fr(f"{cb}−100", str(T.s1s))}+1 = {T.cnt(cb, T.s1s)}{u("thanh")}')
eq(f'N_1 = 2×(2×{T.cnt(ca, T.s1s)}+3×{T.cnt(cb, T.s1s)}) = {2 * T.nx(T.s1s)}{u("thanh (hai dải bản biên)")}')
fig('09_thong_ke_san', 'Bảng thống kê cốt thép sàn', 15.8)

# ===================== II. DAM PHU =====================
H1('II. DẦM PHỤ')
H('1. Sơ đồ tính', 2)
para('Dầm phụ là dầm liên tục 5 nhịp, gối tựa là tường biên (trục A, F) và các dầm chính (trục B, C, D, E), tính theo sơ đồ khớp dẻo. Đoạn dầm kê lên tường C_{dp} = 200 mm. Nhịp tính toán:', keep=True)
eq(f'l_ob = L_2−{fr("b_dc", "2")}−{fr("t", "2")}+{fr("C_dp", "2")} = {L2m}−{fr(str(bc), "2")}−{fr("200", "2")}+{fr("200", "2")} = {v0(C.lb * 1000)}{MM}')
eq(f'l_o = L_2−b_dc = {L2m}−{bc} = {v0(C.lm * 1000)}{MM}')
eq(f'{fr(f"{lbp}−{lmp}", str(lmp))}×100% = {vn((C.lb - C.lm) / C.lm * 100, 1)}% < 10%')
fig('10_so_do_dam_phu', 'Sơ đồ tính dầm phụ (một nửa dầm)', 15.8)
H('2. Xác định tải trọng', 2)
para(f'Dầm phụ nhận tải trọng từ dải bản rộng L_1 = {L1} m truyền vào.')
para('Tĩnh tải:', bold=True, keep=True)
eq(f'g_0 = n·γ_bt·b_dp·(h_dp−h_b) = 1,1×25×{gn(bp / 1000)}×({gn(hp / 1000)}−{gn(hb / 1000)}) = {vn(C.g_bt_dp, 3)}{KM}')
eq(f'g_dp = g_s·L_1+g_0 = {vn(C.gs, 3)}×{L1}+{vn(C.g_bt_dp, 3)} = {vn(C.gdp, 3)}{KM}')
para('Hoạt tải:', bold=True, keep=True)
eq(f'p_dp = p_s·L_1 = {vn(C.ps, 2)}×{L1} = {vn(C.pdp, 3)}{KM}')
para('Tổng tải trọng:', bold=True, keep=True)
eq(f'q_dp = g_dp+p_dp = {vn(C.gdp, 3)}+{vn(C.pdp, 3)} = {vn(C.qdp, 3)}{KM}')
H('3. Xác định nội lực', 2)
H('3.1. Biểu đồ bao mô men', 3)
para('Tung độ tại các tiết diện của biểu đồ bao mô men xác định theo công thức:', keep=True)
eq('M = β·q_dp·l_o^2')
para('với l_o lấy bằng l_{ob} đối với nhịp biên; β là hệ số tra theo tỉ số:', keep=True)
eq(f'{fr("p_dp", "g_dp")} = {fr(vn(C.pdp, 3), vn(C.gdp, 3))} = {vn(C.r_pg, 3)}')
tb = C.BETA_TAB
lo_, hi_ = C.lo_k, C.hi_k
if hi_ > lo_:
    para(f'Nội suy giữa p/g = {vn(lo_, 1)} và {vn(hi_, 1)}. Ví dụ hệ số k và β_6:', keep=True)
    for ten, i in (('k', 0), ('β_6', 1)):
        a_, b_ = tb[lo_][i], tb[hi_][i]
        tu = vn(b_, 3) + ('+' if a_ < 0 else '−') + vn(abs(a_), 3)
        s_ = f'{ten} = {vn(a_, 3)}+{fr(tu, vn(hi_, 1) + "−" + vn(lo_, 1))}×({vn(C.r_pg, 3)}−{vn(lo_, 1)}) = {vn(C.beta_int[i], 4)}'
        eq(s_.replace('-', '−'))
rows = [[vn(k, 1), vn(tb[k][0], 3)] + [vn(v, 3) for v in tb[k][1:]] for k in sorted({lo_, hi_})]
rows.append([vn(C.r_pg, 3), vn(C.k_dp, 4)] + [vn(v, 4) for v in C.beta_int[1:]])
table(['p/g', 'k', 'β_6', 'β_7', 'β_8', 'β_9', 'β_{11}', 'β_{12}'], rows, [2.0] * 8, 'Hệ số β_{min} và k của dầm phụ')
para('Mô men âm trong nhịp biên triệt tiêu tại tiết diện cách mép gối thứ hai một đoạn:', keep=True)
eq(f'x_1 = k·l_ob = {vn(C.k_dp, 4)}×{lbp} = {v0(C.k_dp * lbp)}{MM}')
para('Mô men dương triệt tiêu tại tiết diện cách mép gối một đoạn:', keep=True)
eq(f'x_2 = 0,15·l_ob = 0,15×{lbp} = {v0(.15 * lbp)}{MM}\\t{{ (nhịp biên)}};   x_3 = 0,15·l_o = 0,15×{lmp} = {v0(.15 * lmp)}{MM}\\t{{ (nhịp giữa)}}')
para('Mô men dương lớn nhất của nhịp biên cách gối A một đoạn 0,425l_{ob}:', keep=True)
eq(f'x_4 = 0,425×{lbp} = {v0(.425 * lbp)}{MM}')
para('Ví dụ tính tại nhịp biên, tiết diện 0,425l_{ob}:', keep=True)
eq(f'M_max = 0,091×{vn(C.qdp, 3)}×{lbm}^2 = {vn(C.M_dp_nb, 2)}{KNM}')
para('Ví dụ tính tại gối thứ hai (gối B), tiết diện 5:', keep=True)
eq(f'M_min = −0,0715×{vn(C.qdp, 3)}×{lbm}^2 = −{vn(C.M_dp_B, 2)}{KNM}')
z = lambda v, n: '' if v is None else vn(v, n)
table(['Nhịp', 'Tiết diện', 'x (mm)', 'l_o (m)', 'q·l_o^2 (kNm)', 'β_{max}', 'β_{min}', 'M_{max} (kNm)', 'M_{min} (kNm)'],
      [[r['span'], r['sec'], v0(r['x'] * 1000), vn(r['l'], 3), vn(r['ql2'], 1), z(r['bmax'], 4), z(r['bmin'], 4), z(r['Mmax'], 2), z(r['Mmin'], 2)] for r in C.dp_tab],
      [1.6, 1.7, 1.5, 1.4, 2.0, 1.6, 1.7, 2.1, 2.1], 'Tung độ biểu đồ bao mô men của dầm phụ', 10.5)
fig('11_bao_M_dam_phu', 'Biểu đồ bao mô men dầm phụ (một nửa dầm, phần còn lại đối xứng)', 15.8)
H('3.2. Biểu đồ bao lực cắt', 3)
para('Tung độ biểu đồ bao lực cắt tại gối biên:', keep=True)
eq(f'Q_A = 0,4·q_dp·l_ob = 0,4×{vn(C.qdp, 3)}×{lbm} = {vn(C.Q_A, 2)}{KN}')
para('Tại bên trái gối thứ hai:', keep=True)
eq(f'Q_B^{{tr}} = 0,6·q_dp·l_ob = 0,6×{vn(C.qdp, 3)}×{lbm} = {vn(C.Q_Bt, 2)}{KN}'.replace('Q_B^{tr}', 'Q_{B,tr}'))
para('Tại bên phải gối thứ hai, bên trái và bên phải các gối giữa:', keep=True)
eq(f'Q_{{B,ph}} = Q_C = 0,5·q_dp·l_o = 0,5×{vn(C.qdp, 3)}×{lmm} = {vn(C.Q_Bp, 2)}{KN}')
table(['Vị trí', 'Hệ số', 'l_o (m)', 'q_{dp} (kN/m)', 'Q (kN)'], [['Gối A', '0,4', lbm, vn(C.qdp, 3), vn(C.Q_A, 2)], ['Gối B – trái', '0,6', lbm, vn(C.qdp, 3), vn(C.Q_Bt, 2)],
      ['Gối B – phải', '0,5', lmm, vn(C.qdp, 3), vn(C.Q_Bp, 2)], ['Gối C – trái, phải', '0,5', lmm, vn(C.qdp, 3), vn(C.Q_C, 2)]], [4.2, 2.2, 2.4, 3.2, 3.0], 'Tung độ biểu đồ bao lực cắt của dầm phụ')
fig('12_bao_Q_dam_phu', 'Biểu đồ bao lực cắt dầm phụ', 15.8)
H('4. Tính cốt thép dọc', 2)
H('4.1. Xác định tiết diện tính toán', 3)
para(f'Tại nhịp, mô men dương làm bản cánh chịu nén nên tiết diện tính toán là chữ T. Tại gối, mô men âm làm bản cánh chịu kéo nên tính theo tiết diện chữ nhật {bp}×{hp} mm. Độ vươn của cánh:', keep=True)
eq(f"S_f ≤ \\t{{min}}({fr('l_o', '6')}; {fr('L_1−b_dp', '2')}; 6h_f) = \\t{{min}}({fr(str(lmp), '6')}; {fr(f'{L1m}−{bp}', '2')}; 6×{hb}) = \\t{{min}}({v0(lmp / 6)}; {v0((L1m - bp) / 2)}; {6 * hb}) = {v0(C.Sf_dp)}{MM}")
eq(f'b_f = b_dp+2S_f = {bp}+2×{v0(C.Sf_dp)} = {v0(C.bf_dp)}{MM};   h_f = h_b = {hb}{MM}')
fig('13_chu_T_dam_phu', 'Tiết diện tính toán của dầm phụ tại nhịp và tại gối', 14)
para(f'Giả thiết a = {C.a_dp_gt} mm, h_0 = {hp} − {C.a_dp_gt} = {C.h0_dp} mm. Xác định vị trí trục trung hòa:', keep=True)
eq(f'M_f = R_b·b_f·h_f·(h_0−0,5h_f) = {Rb}×{v0(C.bf_dp)}×{hb}×({h0p}−0,5×{hb})×10^{{-6}} = {vn(C.Mf_dp, 2)}{KNM}')
para(f'M_{{max}} = {vn(C.M_dp_nb, 2)} kNm < M_f = {vn(C.Mf_dp, 2)} kNm, trục trung hòa qua cánh. Tiết diện tại nhịp tính như chữ nhật lớn {v0(C.bf_dp)}×{hp} mm.')
H('4.2. Tính toán và chọn cốt thép', 3)
NAME = {'Nhịp biên': 'Nhịp biên (tiết diện 0,425l_{ob})', 'Gối B': 'Gối B (gối thứ hai)', 'Nhịp giữa': 'Nhịp giữa (tiết diện 0,5l_o)', 'Gối C': 'Gối C (gối giữa)'}


def uon(i, ten, D, h0, h, bw, lim, mumax, Asfmt):
    para(f'{"abcd"[i]}. {ten}', bold=True, indent=False, keep=True)
    para(f'Tiết diện {v0(D["b"])}×{h} mm, h_0 = {v0(h0)} mm, M = {vn(D["M"], 2)} kNm.', keep=True)
    eq(f'α_m = {fr("M", "R_b·b·h_0^2")} = {fr(vn(D["M"], 2) + P6, f"{Rb}×{v0(D[chr(98)])}×{v0(h0)}^2")} = {vn(D["am"], 4)} < {lim}')
    eq(f'ξ = 1−{sq("1−2α_m")} = 1−{sq("1−2×" + vn(D["am"], 4))} = {vn(D["xi"], 4)}')
    eq(f'A_s = {fr("ξ·R_b·b·h_0", "R_s")} = {fr(f"{vn(D[chr(120) + chr(105)], 4)}×{Rb}×{v0(D[chr(98)])}×{v0(h0)}", "260")} = {v0(D["As"])}{MM2}')
    eq(f'μ = {fr("A_s", "b·h_0")} = {fr(v0(D["As"]), f"{bw}×{v0(h0)}")}×100% = {vn(D["mu"], 2)}%')
    para(f'Thỏa điều kiện μ_{{min}} = 0,1% < μ < μ_{{max}} = {mumax}%.')
    para(f'Chọn {Asfmt} có A_{{s,ch}} = {v0(D["Asc"])} mm^2.')


for i, D in enumerate(C.dp_design):
    uon(i, NAME[D['name']], D, C.h0_dp, hp, bp, 'α_pl = 0,30', vn(C.mu_max_s, 2), C.bars_str(D['bars']))
table(['Tiết diện', 'b×h (mm)', 'M (kNm)', 'α_m', 'ξ', 'A_s (mm^2)', 'μ (%)', 'Chọn thép', 'A_{s,ch} (mm^2)', 'ΔA_s (%)'],
      [[D['name'], f'{v0(D["b"])}×{hp}', vn(D['M'], 2), vn(D['am'], 4), vn(D['xi'], 4), v0(D['As']), vn(D['mu'], 2), C.bars_str(D['bars']), v0(D['Asc']),
        vn((D['Asc'] / D['As'] - 1) * 100, 1)] for D in C.dp_design], [1.9, 1.9, 1.5, 1.5, 1.5, 1.5, 1.2, 2.5, 1.6, 1.2], 'Kết quả tính cốt thép dọc của dầm phụ', 10)
D = C.DP['nb']
n_, t_ = 2 + D['n2'], C.khe(bp, 25, DAI_P, D['bars'])
tu = f'{bp}−2×(25+{DAI_P})−2×{D["d1"]}−{D["n2"]}×{D["d2"]}'
para(f'Kiểm tra khoảng hở giữa các thanh lớp dưới tại nhịp biên ({n_} thanh đặt một lớp):', keep=True)
eq(f't = {fr(tu, str(n_ - 1))} = {vn(t_, 1)}{MM} {ss(t_, 25)} 25{MM}')
fig('14_tiet_dien_dam_phu', 'Bố trí cốt thép dọc tại các tiết diện của dầm phụ', 15.8)
H('5. Tính cốt thép ngang', 2)
SG, SN = C.st_dp_goi, C.st_dp_nhip
H('5.1. Kiểm tra điều kiện đặt cốt đai', 3)
eq(f'Q_{{b,min}} = 0,5·R_bt·b·h_0 = 0,5×{Rbt}×{bp}×{h0p}×10^{{-3}} = {vn(SG["Qb_min"], 2)}{KN} < Q_max = {vn(C.Q_Bt, 2)}{KN}')
para('Bê tông không đủ chịu cắt, cần tính cốt đai.')
para('Kiểm tra độ bền dải bê tông chịu nén giữa các vết nứt xiên:', keep=True)
eq(f'0,3·R_b·b·h_0 = 0,3×{Rb}×{bp}×{h0p}×10^{{-3}} = {vn(SG["Qstrut"], 1)}{KN} > Q_max = {vn(C.Q_Bt, 2)}{KN}\\t{{  → thỏa}}')
H('5.2. Tính cốt đai đoạn gần gối', 3)
para('Theo TCVN 5574:2018, xét các tiết diện nghiêng có hình chiếu c từ h_0 đến 3h_0:', keep=True)
eq('Q ≤ Q_b+Q_sw')
eq(f'Q_b = {fr("1,5·R_bt·b·h_0^2", "c")}\\t{{  với }}0,5·R_bt·b·h_0 ≤ Q_b ≤ 2,5·R_bt·b·h_0')
eq('Q_sw = 0,75·q_sw·c_0\\t{  với }c_0 = \\t{min}(c; 2h_0)')
para('Với tải phân bố đều, lực cắt tại cuối tiết diện nghiêng giảm dần theo c:', keep=True)
eq(f'Q = Q_max−q_1·c;   q_1 = g_dp+{fr("p_dp", "2")} = {vn(C.gdp, 3)}+{fr(vn(C.pdp, 3), "2")} = {vn(C.q1_dp, 3)}{KM}')
para(f'Chọn đai Ø{DAI_P} hai nhánh:', keep=True)
eq(f'A_sw = {fr("n·π·d^2", "4")} = {fr(f"2×3,1416×{DAI_P}^2", "4")} = {vn(C.Asw_dp, 1)}{MM2}')
c = SG['c_req']
Qc = C.Q_Bt - C.q1_dp * c / 1000
Qb_ = min(max(1.5 * C.Rbt * bp * h0p ** 2 / c, .5 * C.Rbt * bp * h0p), 2.5 * C.Rbt * bp * h0p) / 1000
para(f'Cốt đai yêu cầu lớn nhất ứng với tiết diện nghiêng c = {v0(c)} mm:', keep=True)
eq(f'Q = {vn(C.Q_Bt, 2)}−{vn(C.q1_dp, 3)}×{vn(c / 1000, 3)} = {vn(Qc, 2)}{KN};   Q_b = {fr(f"1,5×{Rbt}×{bp}×{h0p}^2", v0(c))}×10^{{-3}} = {vn(Qb_, 2)}{KN}')
eq(f'q_sw = {fr("Q−Q_b", "0,75·c_0")} = {fr(f"({vn(Qc, 2)}−{vn(Qb_, 2)}){P3}", f"0,75×{v0(min(c, 2 * h0p))}")} = {vn((Qc - Qb_) * 1e3 / .75 / min(c, 2 * h0p), 1)}{u("N/mm")}')
eq(f'q_{{sw,min}} = 0,25·R_bt·b = 0,25×{Rbt}×{bp} = {vn(.25 * C.Rbt * bp, 1)}{u("N/mm")}')
eq(f's_tt = {fr("R_sw·A_sw", "q_sw")} = {fr("210×" + vn(C.Asw_dp, 1), vn(SG["qsw_req"], 1))} = {v0(SG["s_tt"])}{MM}')
eq(f's_max = {fr("R_bt·b·h_0^2", "Q_max")} = {fr(f"{Rbt}×{bp}×{h0p}^2", vn(C.Q_Bt, 2) + P3)} = {v0(SG["s_max"])}{MM}')
eq(f's_ct = \\t{{min}}({fr("h_0", "2")}; 300) = \\t{{min}}({vn(h0p / 2, 1)}; 300) = {v0(int(C.sct_goi_dp))}{MM}')
para(f'Chọn s ≤ min(s_{{tt}}; s_{{max}}; s_{{ct}}), lấy chẵn: Ø{DAI_P}a{T.s1p} trong đoạn l/4 kể từ mép gối.', bold=True)


def kt_cat(Q, q1, b, h0, qsw, cap):
    rows = []
    for k in (1, 1.5, 2, 2.5, 3):
        c_ = k * h0
        q = Q - q1 * c_ / 1000
        qb = min(max(1.5 * C.Rbt * b * h0 ** 2 / c_, .5 * C.Rbt * b * h0), 2.5 * C.Rbt * b * h0) / 1000
        qs = .75 * qsw * min(c_, 2 * h0) / 1000
        assert q <= (qb + qs) * 1.0005
        rows.append([vn(k, 1) + 'h_0', v0(c_), vn(q, 1), vn(qb, 1), vn(qs, 1), vn(qb + qs, 1), vn(q / (qb + qs), 2), 'Đạt'])
    table(['c', 'c (mm)', 'Q (kN)', 'Q_b (kN)', 'Q_{sw} (kN)', 'Q_b + Q_{sw}', 'Q/(Q_b + Q_{sw})', 'Kết luận'], rows, [1.6, 1.7, 1.9, 1.9, 2.0, 2.3, 2.8, 1.8], cap)


para('Kiểm tra lại với cốt đai đã chọn:', keep=True)
eq(f'q_sw = {fr("R_sw·A_sw", "s")} = {fr("210×" + vn(C.Asw_dp, 1), str(T.s1p))} = {vn(SG["qsw"], 1)}{u("N/mm")} > q_{{sw,min}}')
kt_cat(C.Q_Bt, C.q1_dp, bp, h0p, SG['qsw'], f'Kiểm tra khả năng chịu cắt đoạn gần gối B của dầm phụ (Ø{DAI_P}a{T.s1p})')
H('5.3. Cốt đai đoạn giữa nhịp', 3)
para('Lực cắt tại tiết diện cách mép gối l/4:', keep=True)
eq(f'Q = {vn(C.Q_Bt, 2)}−{vn(C.qdp, 3)}×{fr(lbm, "4")} = {vn(C.Q_dp_L4, 2)}{KN}')
eq(f's_ct = \\t{{min}}(0,75h_0; 500) = \\t{{min}}({v0(.75 * h0p)}; 500) = {v0(int(C.sct_nhip_dp))}{MM}')
para(f'Chọn Ø{DAI_P}a{T.s2p} trong đoạn giữa nhịp.', bold=True, keep=True)
eq(f'q_sw = {fr("210×" + vn(C.Asw_dp, 1), str(T.s2p))} = {vn(SN["qsw"], 1)}{u("N/mm")} > q_{{sw,min}} = {vn(.25 * C.Rbt * bp, 1)}{u("N/mm")}')
kt_cat(C.Q_dp_L4, C.q1_dp, bp, h0p, SN['qsw'], f'Kiểm tra khả năng chịu cắt đoạn giữa nhịp của dầm phụ (Ø{DAI_P}a{T.s2p})')
H('6. Biểu đồ vật liệu', 2)
H('6.1. Khoảng cách từ mép bê tông đến trọng tâm cốt thép', 3)
para(f'Lớp bê tông bảo vệ 25 mm, cốt đai Ø{DAI_P}, thép dọc đặt một lớp:', keep=True)
eq(f'a_i = 25+{DAI_P}+{fr("d_i", "2")};   a_th = {fr("Σ(A_si·a_i)", "ΣA_si")};   h_0th = h−a_th')


def a_txt(bars):
    n = '+'.join(f'{v0(k * C.area(d))}×{v0(25 + DAI_P + d / 2)}' for k, d in bars)
    return n, '+'.join(v0(k * C.area(d)) for k, d in bars)


for D in C.dp_design:
    n, m = a_txt(D['bars'])
    eq(f'\\t{{{D["name"]}: }}a_th = {fr(n, m)} = {vn(D["a"], 1)}{MM};   h_0th = {vn(D["h0"], 1)}{MM}')
H('6.2. Khả năng chịu lực của tiết diện', 3)
eq(f'ξ = {fr("R_s·A_s", "R_b·b·h_0th")};   α_m = ξ·(1−0,5ξ);   [M] = α_m·R_b·b·h_0th^2')


def kncl(ten, As, b, h0, xi, am, Mu, M=None, n=2):
    para(ten, italic=True, keep=True)
    eq(f'ξ = {fr("260×" + v0(As), f"{Rb}×{v0(b)}×{vn(h0, 1)}")} = {vn(xi, 4)};   α_m = ξ·(1−0,5ξ) = {vn(am, 4)}', keep=True)
    eq(f'[M] = {vn(am, 4)}×{Rb}×{v0(b)}×{vn(h0, 1)}^2×10^{{-6}} = {vn(Mu, n)}{KNM}' + (f' > {vn(M, n)}{KNM}' if M else ''))


for D in C.dp_design:
    kncl(f'{D["name"]}, đủ thép {C.bars_str(D["bars"])}:', D['Asc'], D['b'], D['h0'], D['xi_c'], D['am_c'], D['Mu'], D['M'])
    kncl(f'{D["name"]}, cắt {C.bars_str(D["cut"])}, còn {C.bars_str(D["rem"])}:', D['Asr'], D['b'], D['h0r'], D['xi_r'], D['am_r'], D['Mur'])
rows = []
for D in C.dp_design:
    rows.append([D['name'], C.bars_str(D['bars']), v0(D['Asc']), vn(D['a'], 1), vn(D['h0'], 1), vn(D['xi_c'], 4), vn(D['am_c'], 4), vn(D['Mu'], 2), vn(D['dM'], 1)])
    rows.append([f'cắt {C.bars_str(D["cut"])}', C.bars_str(D['rem']), v0(D['Asr']), vn(D['ar'], 1), vn(D['h0r'], 1), vn(D['xi_r'], 4), vn(D['am_r'], 4), vn(D['Mur'], 2), ''])
ag = 25 + DAI_P + T.d_gia / 2
Mg12 = C.cap(2 * C.area(T.d_gia), bp, hp - ag)
rows.append(['Thép giá nhịp biên', f'2Ø{T.d_gia}', v0(2 * C.area(T.d_gia)), vn(ag, 1), vn(hp - ag, 1), vn(Mg12[0], 4), vn(Mg12[1], 4), vn(Mg12[2], 2), ''])
table(['Tiết diện', 'Cốt thép', 'A_s (mm^2)', 'a_{th} (mm)', 'h_{0th} (mm)', 'ξ', 'α_m', '[M] (kNm)', 'ΔM (%)'], rows, [2.8, 2.5, 1.6, 1.5, 1.6, 1.6, 1.6, 1.7, 1.4],
      'Khả năng chịu lực của các tiết diện dầm phụ', 10.5)
para('Mọi tiết diện đều có [M] ≥ M. Ở mỗi tiết diện, tối thiểu hai thanh ở góc đai được giữ lại kéo vào gối.')
H('6.3. Xác định điểm cắt lý thuyết', 3)
para('Điểm cắt lý thuyết là giao điểm của biểu đồ bao mô men với đường khả năng chịu lực [M] của các thanh còn lại, nội suy tuyến tính giữa hai tiết diện kề nhau:', keep=True)
eq(f'x = x_i+{fr("x_{i+1}−x_i", "M_{i+1}−M_i")}·([M]−M_i)')
fig('16_diem_cat_dam_phu', 'Xác định điểm cắt lý thuyết tại nhịp biên, phía trái', 8)


def noi_suy(pts, xc, Mr, n=2):
    """pts: (khoang cach, |M|) tang dan theo khoang cach."""
    for (x1, m1), (x2, m2) in zip(pts, pts[1:]):
        if x1 - 1e-6 <= xc <= x2 + 1e-6:
            xx = x1 + (x2 - x1) / (m2 - m1) * (Mr - m1)
            assert abs(xx - xc) < 2, (xx, xc)
            eq(f'x = {v0(x1)}+{fr(v0(x2) + "−" + v0(x1), vn(m2, n) + "−" + vn(m1, n))}×({vn(Mr, n)}−{vn(m1, n)}) = {v0(xc)}{MM}')
            return
    raise ValueError(xc)


EV = {'Nhịp biên – trái': ('Biên', 0, 0), 'Nhịp biên – phải': ('Biên', 0, 0), 'Gối B – trái': ('Biên', 1, 1), 'Gối B – phải': ('Thứ 2', 1, 0),
      'Nhịp thứ 2 – trái': ('Thứ 2', 0, 0), 'Nhịp thứ 2 – phải': ('Thứ 2', 0, 0), 'Gối C – trái': ('Thứ 2', 1, 1), 'Gối C – phải': ('Giữa', 1, 0)}
for c in C.dp_cuts:
    sp, ng, rev = EV[c['where']]
    xs, ms = (C.dp_env_neg if ng else C.dp_env_pos)(sp)
    if c['where'] in ('Gối C – trái',) or (ng and sp == 'Thứ 2' and rev):
        pass
    L = (C.lb if sp == 'Biên' else C.lm) * 1000
    pts = [(x * 1000, abs(m)) for x, m in zip(xs, ms)]
    if rev:
        pts = [(L - x, m) for x, m in reversed(pts)]
    goc = 'mép gối' if ng or sp != 'Biên' else 'trục A'
    para(f'{c["where"]} (cắt {c["bars"]}, [M] = {vn(c["Mr"], 2)} kNm), x tính từ {goc + (" trái" if not ng and sp != "Biên" else "")}:', keep=True)
    noi_suy(pts, c['x'], c['Mr'])
H('6.4. Lực cắt tại điểm cắt lý thuyết và đoạn kéo dài W', 3)
para('Khả năng chịu cắt của cốt đai trên đơn vị chiều dài:', keep=True)
dvp = [u(f'N/mm (Ø{DAI_P}a{T.s1p}, đoạn l/4 gần gối)'), u(f'N/mm (Ø{DAI_P}a{T.s2p}, đoạn giữa nhịp)')]
eq(f'q_sw = {vn(SG["qsw"], 1)}{dvp[0]};   q_sw = {vn(SN["qsw"], 1)}{dvp[1]}')
para('Đoạn kéo dài của thanh thép kể từ điểm cắt lý thuyết:', keep=True)
eq(f'W = {fr("0,8·Q", "2·q_sw")}+5d ≥ 20d')


def tinh_W(cuts):
    for c in cuts:
        para(f'{c["where"]} – cắt {c["bars"]}:', italic=True, keep=True)
        eq(f'W = {fr("0,8×" + vn(c["Q"], 1) + P3, "2×" + vn(c["qsw"], 1))}+5×{c["d"]} = {v0(c["W"])}' +
           (f' > 20d = {20 * c["d"]}' if c['W'] >= 20 * c['d'] else f' < 20d = {20 * c["d"]}') + f'  →  \\t{{chọn }}{c["Wr"]}{MM}')


tinh_W(C.dp_cuts)
table(['Vị trí', 'Thanh cắt', '[M] còn lại (kNm)', 'x (mm)', 'Q (kN)', 'q_{sw} (N/mm)', 'W tính (mm)', '20d (mm)', 'W chọn (mm)'],
      [[c['where'], c['bars'], vn(c['Mr'], 2), v0(c['x']), vn(c['Q'], 1), vn(c['qsw'], 1), v0(c['W']), 20 * c['d'], c['Wr']] for c in C.dp_cuts],
      [3.3, 1.5, 1.8, 1.5, 1.4, 1.7, 1.6, 1.4, 1.7], 'Đoạn kéo dài W của dầm phụ', 10.5, left=(0,))
para(f'Giữa nhịp thứ hai, thép trên 2Ø{T.dB} từ gối B nối chồng với 2Ø{T.dC} từ gối C. Khả năng chịu lực của 2Ø{C.d_noi_dp} là {vn(C.Mu_top_mid, 2)} kNm, lớn hơn mô men âm tại đó '
     f'({vn(C.M_neg_mid2, 2)} kNm).')
section(True)
fig('17_vat_lieu_dam_phu', 'Biểu đồ bao mô men, biểu đồ vật liệu, mặt cắt dọc và khai triển cốt thép dầm phụ', 25.2, 15.6)
section(False)
fig('18_mat_cat_dam_phu', 'Các mặt cắt ngang dầm phụ', 15.5)
H('7. Neo và nối cốt thép', 2)
para('Chiều dài neo cơ sở của thanh có gờ (TCVN 5574:2018, mục 10.3.5):', keep=True)
eq(f'R_bond = η_1·η_2·R_bt = 2,5×1,0×{Rbt} = {vn(C.Rbond, 3)}{u("MPa")};   L_{{0,an}} = {fr("R_s·A_s", "R_bond·u_s")} = {fr("R_s·d", "4·R_bond")}')
dm = max(b.d for b in T.dp)
Lm = C.anchor(dm, 1)[0]
para(f'Ví dụ thép Ø{dm}:', keep=True)
eq(f'L_{{0,an}} = {fr(f"260×{dm}", "4×" + vn(C.Rbond, 3))} = {v0(Lm)}{MM}')
eq(f'\\t{{Vùng kéo: }}L_an = 1,0×{v0(Lm)} = {v0(Lm)}{MM};   \\t{{Vùng nén: }}L_an = 0,75×{v0(Lm)} = {v0(.75 * Lm)}{MM}')


def neo_tab(ds, cap):
    rows = []
    for d in ds:
        L = C.anchor(d, 1)[0]
        rows.append([f'Ø{d}', v0(L), v0(max(L, 15 * d, 200)), v0(max(.75 * L, 15 * d, 200)), v0(1.2 * L), 15 * d])
    table(['Đường kính', 'L_{0,an} (mm)', 'Neo chịu kéo α = 1,0', 'Neo chịu nén α = 0,75', 'Nối chồng 1,2L_{0,an}', '15d (mm)'], rows, [2.3, 2.5, 3.0, 3.0, 3.0, 2.0], cap)


neo_tab(sorted({b.d for b in T.dp}), 'Chiều dài neo và nối cốt thép dầm phụ')
bullet(f'Gối biên: thanh số 1 (2Ø{T.dN}) kéo vào tường 175 mm và bẻ móc lên {10 * T.dN} mm (10d), tổng {175 + 10 * T.dN} mm > 15d = {15 * T.dN} mm.')
bullet(f'Gối B, C: thép dưới nằm trong vùng nén, kéo qua mép gối không ít hơn 15d (thanh số 1: {15 * T.dN} mm; thanh số 6: {15 * T.dG} mm).')
bullet(f'Nối chồng 2Ø{T.dB} với 2Ø{T.dC} ở giữa nhịp thứ hai: {T.noi_dp} mm ≥ 1,2L_{{0,an}} = {v0(1.2 * C.anchor(C.d_noi_dp, 1)[0])} mm. Thép giá 2Ø{T.d_gia} nối với 2Ø{T.dB} một đoạn {T.noi_gia} mm.')
H('8. Thống kê cốt thép dầm phụ', 2)
fig('33_thong_ke_dam_phu', 'Bảng thống kê cốt thép dầm phụ', 15.8)

# ===================== III. DAM CHINH =====================
H1('III. DẦM CHÍNH')
H('1. Sơ đồ tính', 2)
para('Dầm chính tính theo sơ đồ đàn hồi. Sơ đồ tính là dầm liên tục 3 nhịp tựa lên tường biên (trục 1, 4) và cột (trục 2, 3). Gối trục 1, 2, 3, 4 ký hiệu lần lượt là A, B, C, D. Nhịp tính toán lấy theo khoảng cách từ trục đến trục:', keep=True)
eq(f'L = 3·L_1 = 3×{L1m} = {Ldc}{MM}')
H('2. Xác định tải trọng', 2)
para('Tải trọng từ bản truyền lên dầm phụ, rồi từ dầm phụ truyền lên dầm chính dưới dạng lực tập trung.')
para('Tĩnh tải:', bold=True, keep=True)
para('Trọng lượng bản thân dầm chính, quy về lực tập trung trên đoạn dài L_1 (không trừ phần giao với dầm phụ, thiên về an toàn):', keep=True)
eq(f'G_0 = n·γ_bt·b_dc·(h_dc−h_b)·L_1 = 1,1×25×{gn(bc / 1000)}×({gn(hc / 1000)}−{gn(hb / 1000)})×{L1} = {vn(C.G0, 2)}{KN}')
para('Từ dầm phụ truyền lên dầm chính:', keep=True)
eq(f'G_1 = g_dp·L_2 = {vn(C.gdp, 3)}×{L2} = {vn(C.G1, 2)}{KN}')
eq(f'G = G_0+G_1 = {vn(C.G0, 2)}+{vn(C.G1, 2)} = {vn(C.G, 2)}{KN}')
para('Hoạt tải:', bold=True, keep=True)
eq(f'P = p_dp·L_2 = {vn(C.pdp, 3)}×{L2} = {vn(C.P, 2)}{KN}')
fig('19_so_do_dam_chinh', 'Sơ đồ tính dầm chính', 15.8)
H('3. Xác định nội lực', 2)
H('3.1. Các trường hợp đặt tải', 3)
para('Tĩnh tải đặt trên cả ba nhịp. Hoạt tải đặt theo 6 trường hợp để tìm nội lực bất lợi nhất tại từng tiết diện.')
table(['Trường hợp', 'Vị trí đặt tải', 'Nội lực bất lợi gây ra'], [
    ['G', C.case_desc['G'], 'Luôn có mặt trong mọi tổ hợp'], ['P1', C.case_desc['P1'], 'M dương nhịp biên, M âm nhịp giữa, Q gối A'],
    ['P2', C.case_desc['P2'], 'M dương nhịp giữa'], ['P3', C.case_desc['P3'], 'M âm gối B, Q hai bên gối B'],
    ['P4', C.case_desc['P4'], 'M âm gối C, Q hai bên gối C'], ['P5', C.case_desc['P5'], 'M_{max} tại gối C'], ['P6', C.case_desc['P6'], 'M_{max} tại gối B']],
    [2.2, 6.6, 7.0], 'Các trường hợp đặt tải của dầm chính', left=(1, 2))
fig('20_truong_hop_tai', 'Sơ đồ tính các trường hợp đặt tải', 13.5)
H('3.2. Mô men của từng trường hợp tải', 3)
para('Tung độ biểu đồ mô men tại tiết diện bất kỳ:', keep=True)
eq('M_G = α·G·L;   M_P = α·P·L')
para('Hệ số α tra bảng cho dầm liên tục 3 nhịp đều chịu 2 lực tập trung mỗi nhịp, được kiểm lại bằng cách giải dầm theo phương pháp phần tử thanh (EI không đổi). Tích số dùng chung:', keep=True)
eq(f'G·L = {vn(C.G, 2)}×{LV} = {vn(C.G * LM, 2)}{KNM};   P·L = {vn(C.P, 2)}×{LV} = {vn(C.P * LM, 2)}{KNM}')
TD = ['1', '2', 'B', '3', '4', 'C', '5', '6']
ID = [1, 2, 3, 4, 5, 6, 7, 8]
para('Ký hiệu tiết diện: 1, 2 (nhịp 1), 3, 4 (nhịp 2), 5, 6 (nhịp 3) là các vị trí đặt lực tập trung; B, C là hai gối giữa.', keep=True)
KS = list(C.cases)
al = {k: C.res[k][0] / ((C.G if k == 'G' else C.P) * LM) for k in KS}
table(['Trường hợp'] + TD, [[k] + [vn(al[k][i], 4) for i in ID] for k in KS], [2.2] + [1.7] * 8, 'Hệ số α của dầm chính', 10.5)
para('Ví dụ tính cho tiết diện 1:', keep=True)
eq(f'M_G = {vn(al["G"][1], 4)}×{vn(C.G * LM, 2)} = {vn(C.res["G"][0][1], 1)}{KNM};   M_P1 = {vn(al["P1"][1], 4)}×{vn(C.P * LM, 2)} = {vn(C.res["P1"][0][1], 1)}{KNM}')
para('Ví dụ tính cho gối B:', keep=True)
eq(f'M_G = {vn(al["G"][3], 4)}×{vn(C.G * LM, 2)} = {vn(C.res["G"][0][3], 1)}{KNM};   M_P3 = {vn(al["P3"][3], 4)}×{vn(C.P * LM, 2)} = {vn(C.res["P3"][0][3], 1)}{KNM}')
table(['Trường hợp'] + TD, [[k] + [vn(C.res[k][0][i], 1) for i in ID] for k in KS], [2.2] + [1.7] * 8, 'Mô men của từng trường hợp tải (kNm)', 10.5)
fig('21a_M_truong_hop', 'Biểu đồ mô men các trường hợp G, P1, P2, P3 (kNm)', 15.0)
fig('21b_M_truong_hop', 'Biểu đồ mô men các trường hợp P4, P5, P6 (kNm)', 15.0)
H('3.3. Tổ hợp và biểu đồ bao mô men', 3)
para('Mỗi tổ hợp gồm tĩnh tải G cộng với một trường hợp hoạt tải. Ví dụ tại gối B với tổ hợp G+P3:', keep=True)
eq(f'M_B = {vn(C.res["G"][0][3], 1)}+({vn(C.res["P3"][0][3], 1)}) = {vn(C.combos["G+P3"][0][3], 1)}{KNM}')
table(['Tổ hợp'] + TD, [[k] + [vn(v[0][i], 1) for i in ID] for k, v in C.combos.items()] + [['M_{max}'] + [vn(C.Mmax_dc[i], 1) for i in ID], ['M_{min}'] + [vn(C.Mmin_dc[i], 1) for i in ID]],
      [2.2] + [1.7] * 8, 'Tổ hợp mô men dầm chính (kNm)', 10.5)
rows = []
for nh, ks in (('Nhịp 1', [('A – phải', 0), ('1', 1), ('2', 2), ('B – trái', 3)]), ('Nhịp 2', [('B – phải', 3), ('3', 4), ('4', 5), ('C – trái', 6)]),
               ('Nhịp 3', [('C – phải', 6), ('5', 7), ('6', 8), ('D – trái', 9)])):
    for j, (t, i) in enumerate(ks):
        cm = [max(C.combos, key=lambda k: C.combos[k][0][i]), min(C.combos, key=lambda k: C.combos[k][0][i])] if i not in (0, 9) else ['–', '–']
        rows.append([nh if j == 0 else '', t, vn(C.L1 * j, 1), vn(C.Mmax_dc[i], 1), cm[0], vn(C.Mmin_dc[i], 1), cm[1]])
table(['Nhịp dầm', 'Mặt cắt', 'Vị trí (m)', 'M_{max} (kNm)', 'Tổ hợp', 'M_{min} (kNm)', 'Tổ hợp'], rows, [2.2, 2.2, 2.0, 2.6, 2.0, 2.6, 2.0], 'Tung độ biểu đồ bao mô men dầm chính')
fig('22a_M_to_hop', 'Biểu đồ mô men các tổ hợp G+P1, G+P2, G+P3 (kNm)', 13.4)
fig('22b_M_to_hop', 'Biểu đồ mô men các tổ hợp G+P4, G+P5, G+P6 (kNm)', 13.4)
fig('23_bao_M_dam_chinh', 'Biểu đồ bao mô men dầm chính', 15.8)
H('3.4. Mô men tại mép gối', 3)
Mc = C.combos[C.kB][0]
para(f'Mô men âm lớn nhất tại gối B do tổ hợp {C.kB} gây ra. Thép gối tính theo mô men tại mép cột, cách trục b_c/2 = 200 mm, nội suy theo biểu đồ của chính tổ hợp đó.')
fig('24_mo_men_mep_goi', f'Mô men tại mép gối B của tổ hợp {C.kB} (kNm)', 12)
eq(f'M_{{mg,tr}} = {fr(str(L1m - 200), str(L1m))}×({vn(abs(Mc[3]), 1)}+{vn(Mc[2], 1)})−{vn(Mc[2], 1)} = {vn(abs(C.MB_mg_tr), 1)}{KNM}')
eq(f'M_{{mg,ph}} = {fr(str(L1m - 200), str(L1m))}×({vn(abs(Mc[3]), 1)}+{vn(Mc[4], 1)})−{vn(Mc[4], 1)} = {vn(abs(C.MB_mg_ph), 1)}{KNM}')
para(f'Chọn M_{{mg}} = {vn(abs(C.MB_mg), 1)} kNm để tính cốt thép gối B. Gối C đối xứng với gối B (tổ hợp {C.kC}) nên dùng cùng giá trị.')
H('3.5. Biểu đồ bao lực cắt', 3)
para('Lực cắt trong từng đoạn giữa hai lực tập trung là hằng số, xác định từ chênh lệch mô men hai đầu đoạn:', keep=True)
eq(f'Q = {fr("M_{i+1}−M_i", "L/3")}')
para(f'Ví dụ đoạn 2–B của tổ hợp {C.kB}:', keep=True)
eq(f'Q = {fr(vn(Mc[3], 1) + "−" + vn(Mc[2], 1), L1)} = {vn(C.combos[C.kB][1][2], 1)}{KN}')
SEG = ['A–1', '1–2', '2–B', 'B–3', '3–4', '4–C', 'C–5', '5–6', '6–D']
table(['Trường hợp'] + SEG, [[k] + [vn(x, 1) for x in C.res[k][1]] for k in KS], [2.1] + [1.55] * 9, 'Lực cắt của từng trường hợp tải (kN)', 10)
table(['Tổ hợp'] + SEG, [[k] + [vn(x, 1) for x in v[1]] for k, v in C.combos.items()] + [['Q_{max}'] + [vn(x, 1) for x in C.Qmax_dc], ['Q_{min}'] + [vn(x, 1) for x in C.Qmin_dc]],
      [2.1] + [1.55] * 9, 'Tổ hợp lực cắt dầm chính (kN)', 10)
fig('25a_Q_to_hop', 'Biểu đồ lực cắt các tổ hợp G+P1, G+P2, G+P3 (kN)', 13.5)
fig('25b_Q_to_hop', 'Biểu đồ lực cắt các tổ hợp G+P4, G+P5, G+P6 (kN)', 13.5)
fig('26_bao_Q_dam_chinh', 'Biểu đồ bao lực cắt dầm chính', 15.8)
H('4. Tính cốt thép dọc', 2)
H('4.1. Xác định tiết diện tính toán', 3)
para(f'Tại nhịp, tiết diện tính toán là chữ T; tại gối là chữ nhật {bc}×{hc} mm. Độ vươn của cánh:', keep=True)
eq(f"S_f ≤ \\t{{min}}({fr('L', '6')}; {fr('L_2−b_dc', '2')}; 6h_f) = \\t{{min}}({fr(str(Ldc), '6')}; {fr(f'{L2m}−{bc}', '2')}; 6×{hb}) = \\t{{min}}({v0(Ldc / 6)}; {v0((L2m - bc) / 2)}; {6 * hb}) = {v0(C.Sf_dc)}{MM}")
eq(f'b_f = b_dc+2S_f = {bc}+2×{v0(C.Sf_dc)} = {v0(C.bf_dc)}{MM}')
fig('27_chu_T_dam_chinh', 'Tiết diện tính toán của dầm chính tại nhịp và tại gối', 14)
para(f'Giả thiết khoảng cách a: nhịp biên (thép hai lớp) a = 70 mm, h_0 = {v0(C.h0_dc_n)} mm; nhịp giữa (thép một lớp) a = 50 mm, h_0 = {v0(C.h0_dc_ng)} mm; gối B, C (thép hai lớp, '
     f'nằm dưới thép trên của dầm phụ) a = {C.a_dc_goi} mm, h_0 = {v0(C.h0_dc_g)} mm.')
eq(f'M_f = R_b·b_f·h_f·(h_0−0,5h_f) = {Rb}×{v0(C.bf_dc)}×{hb}×({C.h0_dc_n}−{gz(hb / 2)})×10^{{-6}} = {vn(C.Mf_dc, 1)}{KNM} > M_max = {vn(C.Mmax_span1, 1)}{KNM}')
para(f'Trục trung hòa qua cánh, tiết diện tại nhịp tính như chữ nhật lớn {v0(C.bf_dc)}×{hc} mm.')
H('4.2. Tính toán và chọn cốt thép', 3)
for i, D in enumerate(C.dc_design):
    s_ = C.bars_str(D['bars'])
    if len(D['layers']) > 1:
        s_ += f' ({C.bars_str(D["layers"][0])} lớp 1 + {C.bars_str(D["layers"][1])} lớp 2)'
    uon(i, D['name'], D, D['h0g'], hc, bc, f'α_R = {vn(C.alpha_R, 3)}', vn(C.xi_R * C.Rb / 260 * 100, 2), s_)
table(['Tiết diện', 'b×h (mm)', 'M (kNm)', 'h_0 (mm)', 'α_m', 'ξ', 'A_s (mm^2)', 'μ (%)', 'Chọn thép', 'A_{s,ch} (mm^2)', 'ΔA_s (%)'],
      [[D['name'], f'{v0(D["b"])}×{hc}', vn(D['M'], 1), v0(D['h0g']), vn(D['am'], 4), vn(D['xi'], 4), v0(D['As']), vn(D['mu'], 2), C.bars_str(D['bars']), v0(D['Asc']),
        vn((D['Asc'] / D['As'] - 1) * 100, 1)] for D in C.dc_design], [1.6, 1.9, 1.5, 1.3, 1.4, 1.4, 1.4, 1.1, 2.3, 1.5, 1.2], 'Kết quả tính cốt thép dọc của dầm chính', 10)
d_ = max(C.DC['nb']['d1'], C.DC['g']['d1'])
t_ = C.khe(bc, 25, DAI_C, [(4, d_)])
para(f'Kiểm tra khoảng hở của 4Ø{d_} trong một lớp:', keep=True)
eq(f't = {fr(f"{bc}−2×(25+{DAI_C})−4×{d_}", "3")} = {vn(t_, 1)}{MM} {"≥" if t_ >= max(25, d_) else "<"} \\t{{max}}(25; d) = {max(25, d_)}{MM}')
para(f'Trong nhịp giữa có mô men âm {vn(C.M_neg_span2, 1)} kNm, do 2Ø{T.dG1} thép trên kéo suốt nhịp chịu.' +
     (f' Do dầm cao {hc} mm ≥ 700 mm, đặt thêm 2Ø12 ở giữa chiều cao dầm.' if T.co_gia_giua else ''))
fig('28_tiet_dien_dam_chinh', 'Bố trí cốt thép dọc tại các tiết diện của dầm chính', 14.5)
H('5. Tính cốt thép ngang', 2)
S1, SA, S2 = C.st_dc_goi, C.st_dc_A, C.st_dc_nhip
hg = C.h0_dc_g
H('5.1. Kiểm tra điều kiện đặt cốt đai', 3)
eq(f'Q_{{b,min}} = 0,5·R_bt·b·h_0 = 0,5×{Rbt}×{bc}×{hg}×10^{{-3}} = {vn(S1["Qb_min"], 1)}{KN} < Q_max = {vn(C.Q_dc_max, 1)}{KN}')
eq(f'0,3·R_b·b·h_0 = 0,3×{Rb}×{bc}×{hg}×10^{{-3}} = {vn(S1["Qstrut"], 1)}{KN} > Q_max\\t{{  → thỏa}}')
para('Cần tính cốt đai; dải bê tông chịu nén giữa các vết nứt xiên đủ khả năng chịu lực.')
H('5.2. Cốt đai đoạn từ gối B, C đến dầm phụ gần nhất', 3)
qmin = .25 * C.Rbt * bc


def tinh_dai(Q, S):
    """Cong thuc q_sw, s_tt voi tiet dien nghieng bat loi."""
    c_ = S['c_req'] if S['qsw_req'] > 0 else 3 * hg
    qb = min(max(1.5 * C.Rbt * bc * hg ** 2 / c_, .5 * C.Rbt * bc * hg), 2.5 * C.Rbt * bc * hg) / 1000
    c0 = min(c_, 2 * hg)
    q = (Q - qb) * 1e3 / .75 / c0
    eq(f'c = {v0(c_)}{MM};   Q_b = {vn(qb, 1)}{KN};   c_0 = \\t{{min}}(c; 2h_0) = {v0(c0)}{MM}')
    eq(f'q_sw = {fr("Q−Q_b", "0,75·c_0")} = {fr(f"({vn(Q, 1)}−{vn(qb, 1)}){P3}", f"0,75×{v0(c0)}")} = {vn(q, 1)}{u("N/mm")}')
    eq(f'q_{{sw,min}} = 0,25·R_bt·b = 0,25×{Rbt}×{bc} = {vn(qmin, 1)}{u("N/mm")}')
    q = max(q, qmin)
    eq(f's_tt = {fr("R_sw·A_sw", "q_sw")} = {fr("210×" + vn(C.Asw_dc, 1), vn(q, 1))} = {v0(210 * C.Asw_dc / q)}{MM}')


para(f'Trong đoạn này lực cắt không đổi. Xét các tiết diện nghiêng có c từ h_0 đến 3h_0, trường hợp cần nhiều cốt đai nhất ứng với giá trị c dưới đây. Chọn đai Ø{DAI_C} hai nhánh:', keep=True)
eq(f'A_sw = {fr(f"2×3,1416×{DAI_C}^2", "4")} = {vn(C.Asw_dc, 1)}{MM2}')
tinh_dai(C.Q_dc_max, S1)
eq(f's_max = {fr("R_bt·b·h_0^2", "Q_max")} = {fr(f"{Rbt}×{bc}×{hg}^2", vn(C.Q_dc_max, 1) + P3)} = {v0(S1["s_max"])}{MM};   s_ct = \\t{{min}}({fr("h_0", "2")}; 300) = {v0(int(C.sct_goi_dc))}{MM}')
para(f'Chọn Ø{DAI_C}a{T.s1c}.', bold=True, keep=True)
eq(f'q_sw = {fr("210×" + vn(C.Asw_dc, 1), str(T.s1c))} = {vn(S1["qsw"], 1)}{u("N/mm")}')
kt_cat(C.Q_dc_max, 0, bc, hg, S1['qsw'], f'Kiểm tra khả năng chịu cắt đoạn gần gối B, C của dầm chính (Ø{DAI_C}a{T.s1c})')
H('5.3. Cốt đai đoạn gần gối biên A, D', 3)
eq(f'Q = {vn(C.Q_dc_A, 1)}{KN} {ss(C.Q_dc_A, S1["Qb_min"])} Q_{{b,min}} = {vn(S1["Qb_min"], 1)}{KN}')
if C.Q_dc_A > S1['Qb_min']:
    tinh_dai(C.Q_dc_A, SA)
    eq(f's_max = {v0(SA["s_max"])}{MM};   s_ct = {v0(int(C.sct_goi_dc))}{MM}')
else:
    para(f'Bê tông đủ chịu cắt, đặt đai cấu tạo s ≤ {v0(int(C.sct_goi_dc))} mm.')
para(f'Chọn Ø{DAI_C}a{T.sAc}, q_{{sw}} = {vn(SA["qsw"], 1)} N/mm.', bold=True)
kt_cat(C.Q_dc_A, 0, bc, hg, SA['qsw'], f'Kiểm tra khả năng chịu cắt đoạn gần gối biên của dầm chính (Ø{DAI_C}a{T.sAc})')
H('5.4. Cốt đai đoạn giữa nhịp', 3)
eq(f'Q = {vn(C.Q_dc_mid, 1)}{KN} {ss(C.Q_dc_mid, S2["Qb_min"])} Q_{{b,min}} = {vn(S2["Qb_min"], 1)}{KN}')
if C.Q_dc_mid <= S2['Qb_min']:
    para(f'Bê tông đủ chịu cắt, đặt đai cấu tạo s ≤ min(0,75h_0; 500) = {v0(int(C.sct_nhip_dc))} mm. Chọn Ø{DAI_C}a{T.s2c} giữa hai dầm phụ.')
else:
    para(f'Chọn Ø{DAI_C}a{T.s2c} giữa hai dầm phụ.')
    kt_cat(C.Q_dc_mid, 0, bc, C.h0_dc_n, S2['qsw'], f'Kiểm tra khả năng chịu cắt đoạn giữa nhịp của dầm chính (Ø{DAI_C}a{T.s2c})')
H('5.5. Cốt treo tại vị trí dầm phụ', 3)
para('Lực tập trung do dầm phụ truyền lên dầm chính (không kể trọng lượng bản thân dầm chính):', keep=True)
eq(f'F = G_1+P = {vn(C.G1, 2)}+{vn(C.P, 2)} = {vn(C.F_treo, 2)}{KN}')
hs = C.hs_treo
para(f'Dùng cốt treo dạng đai, với h_s = {hc} − {hp} = {hs} mm là khoảng cách từ đáy dầm phụ đến đáy dầm chính:', keep=True)
eq(f'A_{{s,tr}} = {fr("F·(1−" + fr("h_s", "h_0") + ")", "R_sw")} = {fr(vn(C.F_treo, 2) + P3 + "×(1−" + fr(str(hs), str(hg)) + ")", "210")} = {v0(C.As_treo)}{MM2}')
para(f'Số đai Ø{DAI_C} hai nhánh cần thiết:', keep=True)
eq(f'm = {fr("A_{s,tr}", "n·a_sw")} = {fr(v0(C.As_treo), vn(C.Asw_dc, 1))} = {vn(C.m_treo, 2)}')
para(f'Chọn {2 * C.n_treo} đai Ø{DAI_C}, mỗi bên dầm phụ {C.n_treo} đai cách nhau 50 mm' + (f', nằm trong phạm vi b_{{dp}} + 2h_s = {bp + 2 * hs} mm.' if 50 * C.n_treo <= hs else '.'), bold=True)
fig('29_cot_treo', 'Bố trí cốt treo tại vị trí dầm phụ', 12)
H('6. Biểu đồ vật liệu', 2)
H('6.1. Khoảng cách từ mép bê tông đến trọng tâm cốt thép', 3)
ct = C.cover_dc_t
D1, D2, D3 = C.dc_design
para(f'Thép dưới: lớp bảo vệ 25 mm. Thép trên: nằm dưới thép trên của dầm phụ (25 + {ct - 25} mm) nên lớp bảo vệ lấy {ct} mm. Khoảng hở giữa hai lớp 30 mm.', keep=True)


def a_lop(D, cv, ten):
    """a1, a2 va tu so cua a_th cho tiet dien hai lop."""
    d1, d2, n2 = D['d1'], D['d2'], D['n2']
    a1, a2 = cv + DAI_C + d1 / 2, cv + DAI_C + d1 + 30 + d2 / 2
    eq(f'\\t{{{ten}: }}a_1 = {cv}+{DAI_C}+{fr(str(d1), "2")} = {gz(a1)}{MM};   a_2 = {cv}+{DAI_C}+{d1}+30+{fr(str(d2), "2")} = {gz(a2)}{MM}')
    return f'{v0(4 * C.area(d1))}×{gz(a1)}+{v0(n2 * C.area(d2))}×{gz(a2)}'


z1, z2 = a_lop(D1, 25, 'Thép dưới nhịp biên'), a_lop(D2, ct, 'Thép trên gối B, C')
a0 = 25 + DAI_C
z3 = f'{v0(2 * C.area(D3["d1"]))}×{gz(a0 + D3["d1"] / 2)}+{v0(D3["n2"] * C.area(D3["d2"]))}×{gz(a0 + D3["d2"] / 2)}'
for D, z_ in ((D1, z1), (D2, z2), (D3, z3)):
    eq(f'\\t{{{D["name"]}: }}a_th = {fr(z_, v0(D["Asc"]))} = {vn(D["a"], 1)}{MM};   h_0th = {vn(D["h0"], 1)}{MM}')
H('6.2. Khả năng chịu lực của tiết diện', 3)
CT = {D['name']: (C.bars_str(D['bars']), f"{D['n2']}Ø{D['d2']}" + (' lớp 2' if len(D['layers']) > 1 else ''), f"{4 if len(D['layers']) > 1 else 2}Ø{D['d1']}") for D in C.dc_design}
rows = []
for D in C.dc_design:
    a, b, c = CT[D['name']]
    kncl(f'{D["name"]}, đủ thép {a}:', D['Asc'], D['b'], D['h0'], D['xi_c'], D['am_c'], D['Mu'], D['M'], 1)
    kncl(f'{D["name"]}, cắt {b}, còn {c}:', D['Asr'], D['b'], D['h0r'], D['xi_r'], D['am_r'], D['Mur'], None, 1)
    rows.append([D['name'], a, v0(D['Asc']), vn(D['a'], 1), vn(D['h0'], 1), vn(D['xi_c'], 4), vn(D['am_c'], 4), vn(D['Mu'], 1), vn(D['dM'], 1)])
    rows.append([f'cắt {b}', c, v0(D['Asr']), vn(D['ar'], 1), vn(D['h0r'], 1), vn(D['xi_r'], 4), vn(D['am_r'], 4), vn(D['Mur'], 1), ''])
    if 'Gối' in D['name']:
        dg = D['d1']
        kncl(f'Gối B, C, cắt tiếp 2Ø{dg} lớp 1, còn 2Ø{dg}:', 2 * C.area(dg), bc, hc - C.a_goc, C.xi2, C.am2, C.Mr2, None, 1)
        rows.append([f'cắt tiếp 2Ø{dg}', f'2Ø{dg}', v0(2 * C.area(dg)), vn(C.a_goc, 1), vn(hc - C.a_goc, 1), vn(C.xi2, 4), vn(C.am2, 4), vn(C.Mr2, 1), ''])
rows.append(['Thép giá nhịp biên', f'2Ø{C.d_gia_dc}', v0(2 * C.area(C.d_gia_dc)), vn(C.a_gia, 1), vn(hc - C.a_gia, 1), vn(C.xi_g, 4), vn(C.am_g, 4), vn(C.Mr_gia, 1), ''])
table(['Tiết diện', 'Cốt thép', 'A_s (mm^2)', 'a_{th} (mm)', 'h_{0th} (mm)', 'ξ', 'α_m', '[M] (kNm)', 'ΔM (%)'], rows, [3.1, 2.4, 1.6, 1.5, 1.6, 1.5, 1.5, 1.7, 1.4],
      'Khả năng chịu lực của các tiết diện dầm chính', 10.5)
dinh = abs(C.Mmin_dc[3])
para((f'Tại trục gối B, biểu đồ bao có đỉnh {vn(dinh, 1)} kNm lớn hơn [M], nhưng đỉnh này nằm trong bề rộng cột. ' if dinh > D2['Mu'] else '') + 'Tiết diện kiểm tra tại gối là mép cột với '
     f'M_{{mg}} = {vn(abs(C.MB_mg), 1)} kNm < [M] = {vn(D2["Mu"], 1)} kNm.')
H('6.3. Xác định điểm cắt lý thuyết', 3)
para('Nội suy tương tự dầm phụ, x tính từ trục 1. Nhịp 3 và gối C đối xứng với nhịp 1 và gối B.')
fig('30_diem_cat_dam_chinh', 'Xác định điểm cắt lý thuyết tại nhịp biên, phía trái', 8)
from cad_dam import goc
gx = [x * 1000 for x in C.xg]
PO, NE = goc(C.envP, gx), goc(C.envN, gx)
for c in C.dc_cuts:
    g = 'Gối' in c['where']
    para(f'{c["where"]}, cắt {c["bars"]}, [M] = {vn(c["Mr"], 1)} kNm:', keep=True)
    noi_suy([(x, (-1 if g else 1) * m) for x, m in (NE if g else PO)], c['x'], c['Mr'], 1)
H('6.4. Lực cắt tại điểm cắt lý thuyết và đoạn kéo dài W', 3)
para('Lực cắt Q lấy theo biểu đồ bao của đoạn chứa điểm cắt; q_{sw} theo cốt đai của đoạn đó:', keep=True)
for ten, S in (('đoạn gần gối A, D', SA), ('đoạn giữa nhịp', S2), ('đoạn gần gối B, C', S1)):
    dv = u(f'N/mm (Ø{DAI_C}a{int(S["s"])}, {ten})')
    eq(f'q_sw = {vn(S["qsw"], 1)}{dv}')
tinh_W(C.dc_cuts)
table(['Vị trí', 'Thanh cắt', '[M] còn lại (kNm)', 'x (mm)', 'Q (kN)', 'q_{sw} (N/mm)', 'W tính (mm)', '20d (mm)', 'W chọn (mm)'],
      [[c['where'], c['bars'].split(' (')[0], vn(c['Mr'], 1), v0(c['x']), vn(c['Q'], 1), vn(c['qsw'], 1), v0(c['W']), 20 * c['d'], c['Wr']] for c in C.dc_cuts],
      [3.5, 1.6, 1.8, 1.4, 1.3, 1.8, 1.5, 1.3, 1.6], 'Đoạn kéo dài W của dầm chính', 10.5, left=(0,))
section(True)
fig('31_vat_lieu_dam_chinh', 'Biểu đồ bao mô men, biểu đồ vật liệu, mặt cắt dọc và khai triển cốt thép dầm chính', 25.2, 15.6)
section(False)
fig('32_mat_cat_dam_chinh', 'Các mặt cắt ngang dầm chính', 15.5)
H('7. Neo và nối cốt thép', 2)
dm = max(b.d for b in T.dc)
Lm = C.anchor(dm, 1)[0]
para(f'Ví dụ thép Ø{dm}:', keep=True)
eq(f'L_{{0,an}} = {fr("R_s·d", "4·R_bond")} = {fr(f"260×{dm}", "4×" + vn(C.Rbond, 3))} = {v0(Lm)}{MM}')
eq(f'\\t{{Vùng kéo: }}L_an = 1,0×{v0(Lm)} = {v0(Lm)}{MM};   \\t{{Vùng nén: }}L_an = 0,75×{v0(Lm)} = {v0(.75 * Lm)}{MM}')
neo_tab(sorted({b.d for b in T.dc}), 'Chiều dài neo và nối cốt thép dầm chính')
bullet(f'Gối biên: thanh số 1 (4Ø{T.dN1}) kéo vào tường 175 mm và bẻ móc lên {10 * T.dN1} mm (10d), tổng {175 + 10 * T.dN1} mm > 15d = {15 * T.dN1} mm.')
bullet(f'Gối B, C: thép dưới nằm trong vùng nén, kéo qua mép cột 15d (thanh số 1: {15 * T.dN1} mm; thanh số 8: {15 * T.dM1} mm).')
bullet(f'Thép trên 2Ø{T.dG1} chạy suốt nhịp giữa nối so le (thanh số 6 và 7), đoạn nối {T.noi_dc} mm ≥ 1,2L_{{0,an}} = {v0(1.2 * C.anchor(T.dG1, 1)[0])} mm. '
       f'Thép giá 2Ø{C.d_gia_dc} nối với 2Ø{T.dG1} một đoạn {T.noi_gia_dc} mm ≥ {v0(1.2 * C.anchor(C.d_gia_dc, 1)[0])} mm.')
H('8. Thống kê cốt thép dầm chính', 2)
fig('34_thong_ke_dam_chinh', 'Bảng thống kê cốt thép dầm chính', 15.8)

# ===================== IV =====================
H1('IV. TỔNG HỢP KHỐI LƯỢNG')
tg = [(n, sum(v[1] for v in T.tong(r).values()), V) for n, r, V in (('Bản sàn', T.rows_san(), C.V_san), ('Dầm phụ', T.r_dp(), C.V_dp), ('Dầm chính', T.r_dc(), C.V_dc))]
eq(f'V_san = {gn(5 * C.L2)}×{gn(9 * C.L1)}×{gn(hb / 1000)} = {vn(C.V_san, 2)}{u("m³")}'.replace('V_san', 'V_{sàn}'))
eq(f'V_dp = 8×{gn(5 * C.L2)}×{gn(bp / 1000)}×({gn(hp / 1000)}−{gn(hb / 1000)}) = {vn(C.V_dp, 2)}{u("m³")}')
eq(f'V_dc = 4×{gn(9 * C.L1)}×{gn(bc / 1000)}×({gn(hc / 1000)}−{gn(hb / 1000)}) = {vn(C.V_dc, 2)}{u("m³")}')
rows = [[n, vn(V, 2), v0(m), v0(m / V)] for n, m, V in tg]
rows.append(['Tổng cộng', vn(sum(x[2] for x in tg), 2), v0(sum(x[1] for x in tg)), v0(sum(x[1] for x in tg) / sum(x[2] for x in tg))])
table(['Cấu kiện', 'Bê tông (m^3)', 'Cốt thép (kg)', 'Hàm lượng (kg/m^3)'], rows, [4.5, 3.5, 3.5, 4.0], 'Tổng hợp khối lượng vật liệu')
para('Khối lượng bê tông tính theo kích thước trục, phần sườn dầm tính dưới bản, chưa trừ chỗ giao nhau. Khối lượng thép chưa kể hao hụt và đoạn nối theo chiều dài cây thép.', italic=True)
H('TÀI LIỆU THAM KHẢO', 1)
for t in ['[1] TCVN 2737:2023 – Tải trọng và tác động.', '[2] TCVN 5574:2018 – Thiết kế kết cấu bê tông và bê tông cốt thép.',
          '[3] Võ Bá Tầm (chủ biên), Đồ án môn học kết cấu bê tông – Sàn sườn toàn khối loại bản dầm, NXB Xây dựng.',
          '[4] Đề bài đồ án Kết cấu BTCT 1 – Khoa Xây dựng, Trường Đại học Mở TP.HCM.']:
    para(t, indent=False)
assert W.USED == W.ORDER
