# -*- coding: utf-8 -*-
"""PDF học tập BTCT1: chỉ diễn giải kết quả từ bộ tính gốc, không tính độc lập."""
import math
import os
from pathlib import Path
import pymupdf as fitz
import main; import btct1_guide_detail as detail

FONT = Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts"
BLUE = (0.10, 0.23, 0.39)
INK = (0.13, 0.17, 0.22)
GRAY = (0.34, 0.40, 0.48)
PALE = (0.94, 0.96, 0.99)

def f(x, n=2):
    if not math.isfinite(float(x)):
        return "không khống chế"
    return f"{float(x):.{n}f}".replace(".", ",")

class Guide:
    def __init__(self, data):
        self.doc = fitz.open()
        self.data = data
        self.fonts = {"R": fitz.Font(fontfile=str(FONT / "arial.ttf")),
                      "B": fitz.Font(fontfile=str(FONT / "arialbd.ttf"))}
        self.title = ""
    def line(self, s, y, size=10, bold=False, color=INK, x=42):
        self.p.insert_text((x, y), str(s), fontsize=size, fontname="B" if bold else "R", color=color)
    def page(self, title):
        self.title = title
        self.p = self.doc.new_page(width=595.276, height=841.89)
        for k, fn in [("R", "arial.ttf"), ("B", "arialbd.ttf")]:
            self.p.insert_font(fontname=k, fontfile=str(FONT / fn))
        self.p.draw_rect(fitz.Rect(0,0,595,7), color=None, fill=BLUE)
        self.line("SW  /  BTCT1", 30, 10, True, BLUE)
        self.line("HƯỚNG DẪN ĐỌC VÀ HIỂU ĐỒ ÁN", 57, 17, True, BLUE)
        self.line(title, 83, 15, True)
        label = " • ".join(x for x in [("STT " + self.data["stt"]) if self.data.get("stt") else "", ("Mã đề " + self.data["ma_de"]) if self.data.get("ma_de") else ""] if x)
        if label:
            self.line(label, 103, 10, color=GRAY)
        self.p.draw_line((42,113),(553,113),color=(0.8,0.84,0.88))
        self.y = 131
    def para(self, s, size=10.5, bold=False, color=INK, gap=7):
        font=self.fonts["B" if bold else "R"]
        lines=[]
        for part in str(s).split("\n"):
            row=""
            for w in part.split():
                v=(row+" "+w).strip()
                if font.text_length(v, fontsize=size)>505 and row:
                    lines.append(row); row=w
                else: row=v
            lines.append(row)
        need=len(lines)*(size+4)+gap
        if self.y+need>788:
            self.page(self.title+" (tiếp)")
        for line in lines:
            self.line(line,self.y,size,bold,color)
            self.y+=size+4
        self.y+=gap
    def h(self, s):
        if self.y>731:
            self.page(self.title+" (tiếp)")
        self.para(s,12,True,BLUE,3)
    def eq(self, s):
        self.para(s,10.5,True,BLUE,6)
    def save(self, path):
        for i,p in enumerate(self.doc):
            self.p=p
            p.draw_line((42,799),(553,799),color=(0.8,0.84,0.88))
            self.line("Tài liệu học tập • Số liệu theo bộ tính SW",817,9,color=GRAY)
            self.line(f"{i+1}/{len(self.doc)}",817,9,color=GRAY,x=520)
        self.doc.set_metadata({"title":"Hướng dẫn hiểu đồ án BTCT1","author":"SW"})
        self.doc.subset_fonts()
        self.doc.save(str(path),garbage=4,deflate=True)
        self.doc.close()

def render(folder, data, progress):
    C,T = main._tinh(data)
    K=main._kq(C,T)
    d=Guide(data)
    d.page("01  |  Từ đề bài đến tải trọng")
    d.para("Đọc theo thứ tự: đề bài → chọn tiết diện → tải trọng → nội lực M, Q → diện tích thép As → bố trí thép → thống kê khối lượng. Đây là hướng dẫn cho đồ án, không phải hồ sơ thi công.")
    d.h("Đề bài và kích thước")
    d.eq(f"L1 = {f(C.L1)} m; L2 = {f(C.L2)} m; L2/L1 = {f(C.L2/C.L1)}; n = {f(C.n_p)}")
    d.para("Mặt bằng gồm 5 nhịp L2 và 3 nhịp dầm chính dài 3L1. Dầm phụ đỡ bản; dầm chính nhận tải từ dầm phụ. Bộ tính đồ án giả thiết bản làm việc một phương." )
    d.eq(f"5L2 = {f(C.L_tot_x)} m; 9L1 = {f(C.L_tot_y)} m")
    h0=max(80,math.ceil(1.1/30*C.L1m/10-1e-9)*10)
    d.para(f"Chiều dày đề xuất: max(80; làm tròn lên 10 mm của 1,1L1/30) = {h0} mm. Sàn đang dùng {C.hb} mm ({'nhập tay' if data.get('hb') else 'tự chọn'}).")
    dp,dc=main._ung_vien(data)
    d.para(f"Dầm phụ thử từ {dp[0][0]}×{dp[0][1]} mm; dầm chính từ {dc[0][0]}×{dc[0][1]} mm. Bộ tính tăng tiết diện khi không đạt điều kiện uốn, cắt hoặc bố trí thép; kích thước nhập tay được giữ theo yêu cầu.")
    d.eq(f"Tiết diện đang dùng: DP {C.bdp}×{C.hdp} mm; DC {C.bdc}×{C.hdc} mm.")
    d.h("Tĩnh tải g và hoạt tải p")
    for name,h,g,tc,gf,tt in C.lay_rows:
        d.para(f"{name}: h × γ × hệ số = {f(h,3)} × {f(g,1)} × {f(gf,1)} = {f(tt,3)} kN/m².",gap=1)
    d.eq(f"gs = tổng 4 lớp = {f(C.gs,3)} kN/m².")
    d.eq(f"ps = Ptc/100 × n = {f(C.ptc*100,0)}/100 × {f(C.n_p)} = {f(C.ps,3)} kN/m².")
    d.eq(f"qs = gs + ps = {f(C.gs,3)} + {f(C.ps,3)} = {f(C.qs,3)} kN/m².")
    d.para(f"Vật liệu trong bộ tính: Rb = {f(C.Rb,3)} MPa; Rbt = {f(C.Rbt,3)} MPa; Rs = {f(C.Rs,0)} MPa; Rsw = {f(C.Rsw,0)} MPa. M đổi từ kNm sang Nmm bằng ×10⁶.")
    progress(40,"guide")
    detail.basics(d,C)
    d.page("03  |  Bản sàn: vì sao có M và As?")
    d.para("Cắt một dải bản rộng 1.000 mm. M dương ở nhịp làm kéo đáy bản, M âm tại gối làm kéo mặt trên; đặt thép chịu lực ở phía bị kéo.")
    d.eq(f"l biên = L1 - bdp/2 - tường/2 + kê tường/2 = {f(C.l_ob,3)} m; l giữa = L1 - bdp = {f(C.l_o,3)} m.")
    for S,coef,l in zip(C.slab_sec,[11,11,16],[C.l_ob,max(C.l_ob,C.l_o),C.l_o]):
        d.h(S["name"])
        d.eq(f"M = qs × l²/{coef} = {f(C.qs,3)} × {f(l,3)}²/{coef} = {f(S['M'],3)} kNm.")
        d.para(f"h0 = hb - 20 = {C.h0_s} mm; b = 1.000 mm. αm = M×10⁶/(Rb×b×h0²) = {f(S['am'],4)}; ξ = 1 - √(1 - 2αm) = {f(S['xi'],4)}.")
        d.eq(f"As = ξ×Rb×b×h0/Rs = {f(S['xi'],4)}×{f(C.Rb,3)}×1000×{C.h0_s}/{f(C.Rs,0)} ≈ {f(S['As'],0)} mm²/m.")
        d.para(f"Chọn Ø{S['d']}a{S['s']}: As chọn = π×{S['d']}²/4 × 1000/{S['s']} = {f(S['Asc'],0)} mm²/m, không nhỏ hơn As tính.")
    d.h("Thép cấu tạo và cách đọc mặt bằng")
    d.para(f"Thép phân bố Ø{C.pb[0]}a{C.pb[1]} (yêu cầu {C.pc_pb}% As nhịp biên); thép cấu tạo Ø{C.ct[0]}a{C.ct[1]} (yêu cầu lớn hơn của Ø6a200 và 50% As chọn nhịp giữa). Thép mũ vươn {C.lv_mu} mm; thép cấu tạo vươn {C.lv_ct} mm (làm tròn lên theo 50 mm).")
    d.page("04  |  Dầm phụ: tải, mô men và thép dọc")
    d.para("Dầm phụ nhận tải dải sàn rộng L1, cộng trọng lượng phần dầm dưới sàn để không tính trùng chiều dày sàn.")
    d.eq(f"g = gs×L1 + 1,1×25×(bdp/1000)×((hdp-hb)/1000) = {f(C.gs,3)}×{f(C.L1)} + {f(C.g_bt_dp,3)} = {f(C.gdp,3)} kN/m.")
    d.eq(f"p = ps×L1 = {f(C.ps,3)}×{f(C.L1)} = {f(C.pdp,3)} kN/m; q = {f(C.qdp,3)} kN/m.")
    d.para(f"Nhịp tính toán biên {f(C.lb,3)} m, giữa {f(C.lm,3)} m. M = βql²; hệ số dương/âm lấy theo sơ đồ dầm liên tục trong bộ tính, các điểm bao khác nội suy theo p/g = {f(C.r_pg,3)}.")
    d.para(f"Tại nhịp, dùng bề rộng cánh nén chữ T bf = {f(C.bf_dp,0)} mm theo giới hạn cánh; tại gối, dùng b bụng {C.bdp} mm. h0 giả thiết = hdp - 45 = {C.h0_dp} mm.")
    for D,beta,l in zip(C.dp_design,[.091,.0715,.0625,.0625],[C.lb,max(C.lb,C.lm),C.lm,C.lm]):
        d.h(D["name"])
        d.eq(f"|M| = {f(beta,4)}×{f(C.qdp,3)}×{f(l,3)}² = {f(D['M'],2)} kNm.")
        d.para(f"αm = {f(D['am'],4)}; ξ = {f(D['xi'],4)}; As = ξRb b h0/Rs = {f(D['As'],0)} mm². Chọn {C.bars_str(D['bars'])}: As chọn = Σ(nπØ²/4) = {f(D['Asc'],0)} mm².")
        d.para(f"Kiểm tra lại theo trọng tâm thép thực: h0 = {f(D['h0'],1)} mm; [M] = {f(D['Mu'],2)} ≥ {f(D['M'],2)} kNm.",gap=3)
    detail.dp_envelope(d,C)
    d.page("06  |  Dầm chính: cách hình thành biểu đồ bao")
    d.para("Dầm chính gồm 3 nhịp, mỗi nhịp dài 3L1; tải tập trung truyền tại hai vị trí giao dầm phụ trong mỗi nhịp.")
    d.eq(f"Ldc = 3L1 = {f(C.Ldc)} m; G = G0 + gdp×L2 = {f(C.G0,2)} + {f(C.G1,2)} = {f(C.G,2)} kN.")
    d.eq(f"P = pdp×L2 = {f(C.pdp,3)}×{f(C.L2)} = {f(C.P,2)} kN.")
    d.para("Bộ tính giải dầm liên tục bằng phương pháp độ cứng (10 nút, 4 gối), cộng G với từng trường hợp hoạt tải P1–P6. Tại mỗi tiết diện lấy M lớn nhất, nhỏ nhất của 6 tổ hợp để dựng bao. Không cộng đồng thời tất cả hoạt tải.")
    d.para(f"Ví dụ tại nút 1 (x = {f(C.L1)} m): "+"; ".join(f"{key} = {f(vals[0][1],1)}" for key,vals in C.combos.items())+" kNm.")
    d.eq(f"Mmax nút 1 = {f(C.Mmax_dc[1],1)} kNm; Mmin = {f(C.Mmin_dc[1],1)} kNm.")
    d.para(f"Gối B: M tại tim = {f(C.MB_goi,1)} kNm ({C.kB}); nội suy tới mép cột 400 mm, M trái = {f(C.MB_mg_tr,1)}, M phải = {f(C.MB_mg_ph,1)}; lấy trị tuyệt đối bất lợi {f(abs(C.MB_mg),1)} kNm.")
    for D in C.dc_design:
        d.h(D["name"])
        d.para(f"M thiết kế = {f(D['M'],1)} kNm; b = {f(D['b'],0)} mm; h0 giả thiết = {f(D['h0g'],0)} mm. αm = {f(D['am'],4)}; ξ = {f(D['xi'],4)}; As = {f(D['As'],0)} mm².")
        d.eq(f"Chọn {C.bars_str(D['bars'])}: As chọn {f(D['Asc'],0)} mm²; [M] = {f(D['Mu'],1)} kNm.")
    d.para("Công thức uốn: As = ξRb b h0/Rs; kiểm tra [M] = ξc(1 - 0,5ξc)Rb b h0²/10⁶ với ξc = Rs×As chọn/(Rb b h0) và h0 theo trọng tâm thép thực.")
    progress(70,"guide")
    detail.dc_envelope(d,C)
    d.page("08  |  Cốt đai, cốt treo và điểm cắt thép")
    d.para("Q là lực cắt; thường lớn gần gối nên đai dày hơn. Bộ tính lấy Q đặc trưng từ bao, kiểm tra đoạn xiên c từ h0 tới 3h0, giới hạn bước đai và khả năng chịu lực.")
    d.eq(f"DP: Q gần gối = 0,6×q×l biên = {f(C.Q_dp_max,1)} kN; tại l/4 = {f(C.Q_dp_L4,1)} kN.")
    for name,r,diam in [("DP gần gối",C.st_dp_goi,8),("DP giữa nhịp",C.st_dp_nhip,8),("DC gối B,C",C.st_dc_goi,10),("DC gối biên",C.st_dc_A,10),("DC giữa nhịp",C.st_dc_nhip,10)]:
        d.h(name)
        d.para(f"Q = {f(r['Q'],1)} kN; chọn Ø{diam}a{r['s']}; qsw = Rsw×2×πØ²/(4s) = {f(r['qsw'],1)} N/mm; mức sử dụng bất lợi Qc/(Qb+Qsw) = {f(r['ratio']*100,0)}%.",gap=4)
    d.h("Cốt treo tại giao dầm")
    d.eq(f"F = G1 + P = {f(C.G1,2)} + {f(C.P,2)} = {f(C.F_treo,1)} kN.")
    d.para(f"As treo = F×1000×(1 - hs/h0)/Rsw = {f(C.As_treo,0)} mm²; hs = {C.hs_treo} mm. Bố trí {C.n_treo} đai Ø10 mỗi bên (tổng {2*C.n_treo}), bước 50 mm.")
    d.h("Vì sao có điểm cắt trên biểu đồ vật liệu?")
    d.para("Giao của đường bao |M| và khả năng chịu mô men của nhóm thép còn lại [M] xác định điểm cắt lý thuyết. Thanh phải kéo dài thêm W; không cắt ngay tại giao điểm.")
    R=C.dp_cuts[0]
    d.para(f"Ví dụ DP {R['where']}: [M] còn lại {f(R['Mr'],1)} kNm; x = {f(R['x'],0)} mm tính từ {R['ref']}. W = max(0,8Q×1000/(2qsw)+5Ø; 20Ø) = {f(R['Wc'],0)} mm.")
    detail.material_intro(d,C)
    detail.dp_material(d,C,T)
    detail.dc_material(d,C,T)
    d.page("14  |  Khối lượng và cách kiểm tra chéo")
    d.para("Tính bê tông theo kích thước tổng mặt bằng. Phần thân dầm chỉ tính chiều cao dưới bản, tránh cộng lại phần thể tích bản. Đây là quy ước thống kê của bộ tính.")
    d.eq(f"Sàn: {f(C.L_tot_x)}×{f(C.L_tot_y)}×{f(C.hb/1000,3)} = {f(C.V_san)} m³.")
    d.eq(f"DP: {C.n_dp_lines}×{f(C.L_tot_x)}×{f(C.bdp/1000,3)}×{f((C.hdp-C.hb)/1000,3)} = {f(C.V_dp)} m³.")
    d.eq(f"DC: {C.n_dc_lines}×{f(C.L_tot_y)}×{f(C.bdc/1000,3)}×{f((C.hdc-C.hb)/1000,3)} = {f(C.V_dc)} m³.")
    d.eq(f"Tổng = {f(sum(r['bt'] for r in K['khoi_luong']),1)} m³ (theo làm tròn trên bảng kết quả).")
    d.h("Khối lượng cốt thép từ bảng thống kê")
    d.para("Mỗi loại thép: tổng chiều dài = chiều dài 1 thanh × số lượng; kg/m = πØ²/4 × 7850/10⁶ (Ø tính mm). Tổng kg là tổng các nhóm đường kính, gồm thép dọc, cấu tạo, đai và treo theo bảng.")
    r=T.rows_san()[0]
    d.para(f"Ví dụ thanh sàn số {r[0]}: Ø{r[1]}, dài {r[5]} mm, số lượng {r[7]}; tổng dài {f(r[-1])} m; khối lượng = {f(r[-1])}×{f(T.kg(r[1]),3)} = {f(r[-1]*T.kg(r[1]),1)} kg.")
    for r in K["khoi_luong"]:
        d.eq(f"{r['ten']}: {f(r['bt'])} m³; {f(r['thep'],0)} kg.")
    d.h("Tự kiểm tra trước khi bảo vệ")
    d.para("1. Giải thích đường truyền tải: bản → dầm phụ → dầm chính.\n2. Phân biệt M dương/âm và vị trí thép dưới/trên.\n3. Đọc As tính, As chọn, khả năng chịu uốn và bước đai.\n4. Đối chiếu ký hiệu, điểm cắt, chiều dài thanh với CAD và bảng thép.")
    if K["canh_bao"]:
        d.h("Lưu ý từ bộ tính")
        for warning in K["canh_bao"]:
            d.para(warning)
    d.para("Các giá trị trình bày được làm tròn; phép tính sử dụng giá trị đầy đủ của bộ tính. Không dùng hướng dẫn này thay cho việc kiểm tra tiêu chuẩn, võng, nứt, cấu tạo và hồ sơ thiết kế được duyệt.",9,color=GRAY)
    detail.detail_final(d,C,T)
    d.save(folder/"result.pdf")
