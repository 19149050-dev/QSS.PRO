# -*- coding: utf-8 -*-
"""Giải thích chuyên sâu dựa trên giá trị trung gian calc.py và danh sách thanh thep.py."""
import math
import pymupdf as fitz

RED=(0.75,0.23,0.20)
BLUE=(0.10,0.28,0.55)
GREEN=(0.10,0.48,0.30)
GRAY=(0.45,0.48,0.52)

def f(x,n=2):
    return f"{float(x):.{n}f}".replace(".",",") if math.isfinite(float(x)) else "không khống chế"

def chart(d, series, xmax, ticks, title, markers=(), height=185):
    """Trục x: mm; M dương hướng xuống như bản vẽ đồ án."""
    if d.y+height+130>788:
        d.page(d.title+" (tiếp)")
    d.h(title)
    for label,_,col in series:
        d.para(label,9,True,col,gap=1)
    y0=d.y+8
    x0,x1=78,540
    ys=[float(m) for _,pts,_ in series for _,m in pts]+[float(m) for _,m,_ in markers]+[0]
    lo,hi=min(ys),max(ys)
    span=max(hi-lo,1)
    lo-=span*.11
    hi+=span*.11
    def X(x):return x0+(x1-x0)*float(x)/xmax
    def Y(m):return y0+height*(float(m)-lo)/(hi-lo)
    p=d.p
    p.draw_rect(fitz.Rect(x0,y0,x1,y0+height),color=(.85,.87,.90),width=.5)
    for m in [0,min(ys),max(ys)]:
        y=Y(m)
        p.draw_line((x0,y),(x1,y),color=(.65,.68,.72),width=.55,dashes="[3 3] 0")
        d.line(f(m,0),y+3,8,color=GRAY,x=43)
    for x,label in ticks:
        p.draw_line((X(x),y0),(X(x),y0+height),color=(.85,.87,.90),width=.5,dashes="[2 2] 0")
        d.line(label,y0+height+13,8,color=GRAY,x=min(X(x)-6,510))
    for _,pts,col in series:
        xy=[(X(x),Y(m)) for x,m in pts]
        if len(xy)>1:p.draw_polyline(xy,color=col,width=1.35)
    for x,m,label in markers:
        px,py=X(x),Y(m)
        p.draw_circle((px,py),3.1,color=RED,fill=(1,1,1),width=1.1)
        p.draw_line((px,py),(px,y0+height),color=RED,width=.65,dashes="[2 2] 0")
        d.line(label,py-7,8,True,RED,x=min(max(px-15,80),475))
    d.line("M (kNm); x (mm) • hình minh họa theo số liệu tính, không theo tỷ lệ CAD",y0+height+30,8,color=GRAY,x=42)
    d.y=y0+height+45

def basics(d,C):
    d.page("02  |  Hiểu bản chất trước khi thay số")
    d.h("01. Tải trọng đi đâu?")
    d.para("Một người đứng trên sàn không truyền tải trực tiếp vào mỗi cột. Sàn thu tải theo diện tích; dầm phụ nhận tải từ dải sàn; dầm chính nhận phản lực từ dầm phụ; cột và móng truyền tải xuống nền. Đồ án chỉ xét hệ sàn, dầm phụ, dầm chính theo sơ đồ đã chọn.")
    boxes=[("BẢN SÀN","kN/m²"),("DẦM PHỤ","kN/m"),("DẦM CHÍNH","kN"),("CỘT / MÓNG","phản lực")]
    yy=d.y+5
    for i,(a,b) in enumerate(boxes):
        x=42+131*i
        d.p.draw_rect(fitz.Rect(x,yy,x+110,yy+47),color=BLUE,fill=(.94,.96,.99),width=.8)
        d.line(a,yy+18,9,True,BLUE,x=x+7)
        d.line(b,yy+34,9,color=GRAY,x=x+7)
        if i<3:d.line("→",yy+27,14,True,BLUE,x=x+113)
    d.y=yy+62
    d.h("02. Vì sao chọn tiết diện trước?")
    d.para("Chọn b và h sơ bộ từ nhịp để tính tự trọng và khả năng chịu lực. Dầm cao hơn làm tăng h0, thường giảm As cần thiết nhưng làm tăng trọng lượng. Vì vậy phải tính lại tải và kiểm tra uốn, cắt, khoảng hở thanh; không chỉ chọn một chiều cao theo kinh nghiệm rồi dừng.")
    d.para(f"Đề này L1/L2 = {f(C.L1)}/{f(C.L2)} m; sàn {C.hb} mm; DP {C.bdp}×{C.hdp}; DC {C.bdc}×{C.hdc} mm. Khi người dùng đổi tiết diện, QSS chạy lại toàn bộ phép tính.")
    d.h("03. M, Q, As, [M] khác nhau thế nào?")
    d.para("M (kNm) là mô men uốn do tải; Q (kN) là lực cắt. M dương kéo thớ dưới, M âm kéo thớ trên. As (mm² hoặc mm²/m) là diện tích thép kéo cần có; As chọn là diện tích của số thanh và đường kính thực tế. [M] là mô men tiết diện đã đặt thép có thể chịu theo mô hình tính.")
    d.h("04. Vì sao cần biểu đồ bao?")
    d.para("Hoạt tải có thể nằm ở các nhịp khác nhau. Một trường hợp không tạo mô men lớn nhất tại mọi tiết diện. Biểu đồ bao M lấy giá trị bất lợi dương/âm; bao Q lấy lực cắt bất lợi. Sau đó mới xác định As ở nhịp và gối. Biểu đồ vật liệu là bước tiếp theo, mô tả khả năng chịu lực theo số thanh còn lại dọc dầm, không phải biểu đồ tải.")
    d.h("05. Bản dầm làm việc một phương")
    d.para(f"L2/L1 = {f(C.L2/C.L1)}. Bộ tính dùng mô hình một phương theo đề: cắt dải bản rộng 1 m theo phương ngắn L1. Nếu tỷ số hoặc sơ đồ khác phạm vi đề, không tự suy rộng kết quả.")

def dp_envelope(d,C):
    d.page("05  |  Dầm phụ: dựng bao mô men và lực cắt")
    d.para("Với dầm liên tục của đồ án, nội lực không giống dầm đơn giản ql²/8. Bộ tính dùng hệ số β của sơ đồ dầm phụ. Nhịp biên và nhịp giữa có chiều dài tính khác nhau; nhịp và gối dùng hệ số khác nhau.")
    d.eq(f"q = g+p = {f(C.qdp,3)} kN/m; l biên = {f(C.lb,3)} m; l giữa = {f(C.lm,3)} m.")
    d.h("Tạo các điểm bao ở nhịp biên")
    rr=[r for r in C.dp_tab if r['span']=="Biên"]
    for r in rr:
        beta=r['bmax'] if r['bmax'] is not None else r['bmin']
        val=r['Mmax'] if r['Mmax'] is not None else r['Mmin']
        d.para(f"Tiết diện {r['sec']}: x={f(r['x']*1000,0)} mm; β={f(beta,4)}; M=βql²={f(val,2)} kNm.",9.5,gap=1)
    xp,mp=C.dp_env_pos("Biên");xn,mn=C.dp_env_neg("Biên")
    chart(d,[("Đường bao M dương (kéo dưới)",list(zip(xp*1000,mp)),BLUE),("Đường bao M âm (kéo trên)",list(zip(xn*1000,mn)),RED)],C.lb*1000,[(0,"A"),(C.lb*1000*.425,"0,425l"),(C.lb*1000,"B")],"Minh họa nhịp biên",height=150)
    d.para(f"Tỷ số p/g = {f(C.r_pg,3)}; nội suy bảng β âm giữa {f(C.lo_k,1)} và {f(C.hi_k,1)}. Ví dụ β6 = {f(C.b6,4)}. Tên tiết diện trên bảng liên kết với hình Bao mô men dầm phụ.")
    d.para(f"Về Q, bộ tính dùng Q_A=0,4ql={f(C.Q_A,1)} kN, Q_B trái=0,6ql={f(C.Q_Bt,1)} kN; giữa nhịp Q giảm theo qx. Các giá trị này dùng kiểm tra cốt đai, không dùng thay cho M.")

def dc_envelope(d,C):
    d.page("07  |  Dầm chính: từ trường hợp tải đến đường bao")
    d.h("Vì sao có 6 trường hợp hoạt tải?")
    for key,desc in C.case_desc.items():
        loads=C.cases[key]
        d.para(f"{key}: {desc}. Đặt tại các nút {', '.join(str(n) for n in loads)}.",9.5,gap=1)
    d.para("Tĩnh tải G có mặt thường xuyên. Hoạt tải P thay đổi theo nhịp. Giải từng trường hợp riêng rồi cộng M và Q của G với một trường hợp P. Mỗi tổ hợp tương ứng một cách đặt tải cụ thể.")
    d.h("Ví dụ cách lấy bao tại các nút")
    for i,n in [(1,"Nút 1 (nhịp biên)"),(3,"Nút 3 (tim gối B)"),(4,"Nút 4 (nhịp giữa)")]:
        d.para(f"{n}, x={f(C.nodes[i]*1000,0)} mm: "+"; ".join(f"{k}: {f(v[0][i],1)}" for k,v in C.combos.items()))
        d.eq(f"Mmax = {f(C.Mmax_dc[i],1)}; Mmin = {f(C.Mmin_dc[i],1)} kNm.")
    chart(d,[("Bao Mmax",list(zip(C.xg[::3]*1000,C.envP[::3])),BLUE),("Bao Mmin",list(zip(C.xg[::3]*1000,C.envN[::3])),RED)],C.Ldc*3000,[(0,"1"),(C.Ldc*1000,"2"),(C.Ldc*2000,"3"),(C.Ldc*3000,"4")],"Bao toàn dầm chính",height=125)
    d.para("Đọc M dương lớn nhất để tính thép dưới nhịp; đọc M âm nhỏ nhất để tính thép trên gối. Bao Q tương tự nhưng mỗi đoạn dùng Q thay vì M. Tại gối B/C, nội suy mô men về mép cột để chọn thép, không lấy đỉnh tại tim cột thay cho tiết diện mép.")

def capacity_example(d,C,D,beam):
    d.h(beam+" - "+D["name"])
    d.para(f"Đủ thép: {C.bars_str(D['bars'])}; As chọn = {f(D['Asc'],1)} mm². Giữ lại {C.bars_str(D['rem'])}; As còn = {f(D['Asr'],1)} mm².")
    d.para(f"Trọng tâm thép đủ: a = {f(D['a'],1)} mm, h0 = {f(D['h0'],1)} mm; sau khi cắt a = {f(D['ar'],1)} mm, h0 = {f(D['h0r'],1)} mm. Tính lại h0 vì số lớp và trọng tâm thép thay đổi.")
    d.eq(f"ξ đủ = {f(C.Rs,0)}×{f(D['Asc'],1)}/({f(C.Rb,3)}×{f(D['b'],0)}×{f(D['h0'],1)}) = {f(D['xi_c'],4)}.")
    d.eq(f"[M] đủ = ξ(1-0,5ξ)Rb b h0²/10⁶ = {f(D['Mu'],2)} kNm; [M] còn = {f(D['Mur'],2)} kNm.")
    d.para(f"Kiểm tra tại tiết diện thiết kế: {f(D['Mu'],2)} ≥ {f(D['M'],2)} kNm. Nếu bỏ nhóm thanh thêm ở đúng tiết diện đó, {f(D['Mur'],2)} < {f(D['M'],2)} kNm, nên phải có đoạn thanh tăng cường.")

def material_intro(d,C):
    d.page("09  |  Biểu đồ bao vật liệu: tại sao phải vẽ?")
    d.h("Mô men yêu cầu và khả năng chịu lực là hai chuyện khác nhau")
    d.para("Đường bao mô men trả lời: tải trọng đòi dầm chịu bao nhiêu tại từng x? Biểu đồ vật liệu trả lời: tại x đó, số thanh thực tế còn lại chịu được bao nhiêu? Hai đường dùng chung trục x và đơn vị kNm. Đường bậc vật liệu thay đổi khi nhóm thép bắt đầu hoặc kết thúc.")
    d.para("Nếu bố trí toàn bộ thép lớn nhất chạy suốt dầm, có thể lãng phí thép và làm chật tiết diện. Nếu cắt theo cảm tính, đoạn còn lại có thể không đủ chịu uốn hoặc không đủ neo. Vì vậy cần biểu đồ vật liệu để giải bài toán vị trí thanh tăng cường, điểm cắt và chiều dài thực tế.")
    d.h("Từ đâu ra đường bậc?")
    d.para("Bước 1: lấy bao M dương và âm từ phân tích tải. Bước 2: tính As và chọn nhóm thanh ở nhịp, gối. Bước 3: tính [M] với đủ thép, sau đó giả thiết bỏ từng nhóm thanh, tính lại diện tích, trọng tâm, h0 và [M] còn lại. Bước 4: tìm nơi |M| bằng [M] còn lại. Bước 5: kéo dài thêm W, kiểm tra neo, nối, và đưa chiều dài sang mặt cắt dọc, khai triển và thống kê.")
    d.h("Tính [M] theo công thức tiết diện")
    d.para("Với mô hình tiết diện đang dùng trong bộ tính: ξ = RsAs/(Rb b h0), αm = ξ(1-0,5ξ), [M] = αm Rb b h0²×10⁻⁶. Ở nhịp dùng b cánh tính toán trong vùng nén; ở gối dùng b bụng. [M] và M cùng đơn vị kNm; phải xét đúng phía kéo.")
    capacity_example(d,C,C.DP["nb"],"Ví dụ dầm phụ")
    d.para("Trên bản vẽ QSS, bậc [M] tại điểm cắt là bậc lý thuyết; đoạn W được ghi riêng trên biểu đồ và dùng cho chiều dài thanh thực tế. Không nhầm giao điểm lý thuyết với vị trí đầu thanh.")

def bracket(xs,ys,x):
    for a,b,m,n in zip(xs[:-1],xs[1:],ys[:-1],ys[1:]):
        if a-1e-6<=x<=b+1e-6 and b>a and abs(n-m)>1e-9:return float(a),float(b),float(m),float(n)
    raise ValueError("Không tìm được đoạn nội suy phù hợp")

def cut_math(d,C,c,xs,ms,bar):
    a,b,m,n=bracket(xs,ms,c["x"])
    d.eq(f"x = x1 + (x2-x1)×([M] còn-M1)/(M2-M1)")
    d.para(f"x1={f(a,1)} mm; x2={f(b,1)} mm; M1={f(m,2)} kNm; M2={f(n,2)} kNm; [M] còn={f(c['Mr'],2)} kNm.")
    d.eq(f"x = {f(a,1)}+({f(b,1)}-{f(a,1)})×({f(c['Mr'],2)}-{f(m,2)})/({f(n,2)}-{f(m,2)}) ≈ {f(c['x'],0)} mm.")
    d.para("Tại giao điểm này, nhóm thanh còn lại vừa đủ theo mô hình uốn. Không được cắt ngay: cần thêm chiều dài phát triển lực trong thanh.")
    d.eq(f"W tính = 0,8×{f(c['Q'],1)}×1000/(2×{f(c['qsw'],1)}) + 5×{c['d']} = {f(c['W'],1)} mm.")
    d.eq(f"W ≥ 20Ø = {20*c['d']} mm; lấy max = {f(c['Wc'],1)} mm; làm tròn lên 10 mm → W chọn {c['Wr']} mm.")
    d.para(f"Mặt cắt dọc áp dụng tọa độ theo trục bản vẽ, kéo dài về vùng [M] nhỏ hơn và làm tròn ra ngoài. Thanh số {bar.no}: {bar.txt}, x đầu={bar.x0}, x cuối={bar.x1} mm; L=({bar.x1}-{bar.x0})+{bar.hL}={bar.L} mm. Đây là chiều dài 1 thanh dùng trong bảng thống kê.")

def dp_material(d,C,T):
    d.page("10  |  Dầm phụ: tìm điểm cắt và chiều dài thanh")
    D=C.DP["nb"];a,b=C.dp_cuts[:2]
    xs,ms=C.dp_env_pos("Biên");xs=xs*1000
    cap=[(0,D['Mur']),(a['x'],D['Mur']),(a['x'],D['Mu']),(b['x'],D['Mu']),(b['x'],D['Mur']),(C.lb*1000,D['Mur'])]
    chart(d,[("M yêu cầu dương nhịp biên",list(zip(xs,ms)),BLUE),("[M] lý thuyết: đủ thép / còn thép",cap,GREEN)],C.lb*1000,[(0,"A"),(C.lb*1000,"B")],"Hai đường trên cùng hệ trục",[(a['x'],a['Mr'],"x trái"),(b['x'],b['Mr'],"x phải")],height=145)
    d.para(f"Ngoài khoảng hai giao điểm, nhóm {C.bars_str(D['rem'])} có khả năng uốn đủ theo đường bao dương đang xét; giữa hai giao điểm phải có thêm {C.bars_str(D['cut'])}. Bậc tăng từ {f(D['Mur'],2)} lên {f(D['Mu'],2)} kNm.")
    d.h("Nội suy điểm trái và tính W")
    cut_math(d,C,a,xs,ms,T.dp[1])
    d.para(f"Điểm phải: x={f(b['x'],0)} mm, W chọn={b['Wr']} mm. Hai đầu thanh được kéo ra ngoài vùng yêu cầu lý thuyết; số thanh lặp lại theo dầm và nhịp trong bảng thống kê.")
    d.page("11  |  Dầm phụ: đọc các bậc còn lại")
    for D in C.dp_design:
        d.h(D["name"])
        d.para(f"Đủ {C.bars_str(D['bars'])}: [M]={f(D['Mu'],2)} kNm; cắt {C.bars_str(D['cut'])}, giữ {C.bars_str(D['rem'])}: [M]={f(D['Mur'],2)} kNm.")
    d.h("Các điểm cắt lý thuyết và W chọn")
    for c in C.dp_cuts:
        d.para(f"{c['where']}: cắt {c['bars']}, |M|=[M] còn {f(c['Mr'],1)} kNm; x={f(c['x'],0)} mm theo gốc bảng tính; W={c['Wr']} mm.",9.5,gap=2)
    d.para("Nhịp biên x từ trục A; các nhịp/gối khác bảng tính dùng khoảng cách cục bộ, rồi bản vẽ đổi về tọa độ mép/trục gối tương ứng. Không cộng x trực tiếp vào trục A cho mọi dòng. Thép trên gối B, C có đoạn nối giữa nhịp.")
    d.eq(f"Thép góc trên giữa nhịp: [M]={f(C.Mu_top_mid,2)} kNm, M âm yêu cầu={f(C.M_neg_mid2,2)} kNm.")

def dc_material(d,C,T):
    d.page("12  |  Dầm chính: bậc thép ở nhịp và gối")
    capacity_example(d,C,C.DC["nb"],"Nhịp biên dầm chính")
    D=C.DC["g"]
    d.h("Tại gối B/C vì sao có nhiều bậc?")
    d.para(f"Thép trên gối đủ {C.bars_str(D['bars'])}: [M]={f(D['Mu'],1)} kNm. Cắt nhóm lớp 2, giữ {C.bars_str(D['rem'])}: [M]={f(D['Mur'],1)} kNm. Cắt tiếp hai thanh giữa lớp 1, giữ 2Ø{D['d1']}: [M]={f(C.Mr2,1)} kNm. Xa gối chuyển nối với thép giá 2Ø{C.d_gia_dc}, [M]={f(C.Mr_gia,1)} kNm.")
    d.para(f"Tim cột B có |M|={f(abs(C.MB_goi),1)} kNm. Kiểm tra tiết diện mép cột: |M|={f(abs(C.MB_mg),1)} kNm, [M]={f(D['Mu'],1)} kNm. Nếu đường bao vượt bậc ngay trong bề rộng cột, không được lấy đó làm kết luận thiếu thép của tiết diện mép; phải đọc đúng vị trí và kiểm tra riêng vùng nút.")
    for c in C.dc_cuts:
        d.para(f"{c['where']}: x={f(c['x'],0)} mm từ trục 1; [M] còn={f(c['Mr'],1)} kNm; W={c['Wr']} mm.",9,gap=1)
    l1,l2,l3=(next(c for c in C.dc_cuts if c["where"]==f"Gối B – trái (đợt {i})") for i in (1,2,3))
    r1,r2=(next(c for c in C.dc_cuts if c["where"]==f"Gối B – phải (đợt {i})") for i in (1,2))
    end=1.5*C.Ldc*1000
    m=C.xg*1000<=end+1e-6
    cap=[(0,-l3["Mr"]),(l3["x"],-l3["Mr"]),(l3["x"],-l2["Mr"]),(l2["x"],-l2["Mr"]),(l2["x"],-l1["Mr"]),(l1["x"],-l1["Mr"]),(l1["x"],-D["Mu"]),(r1["x"],-D["Mu"]),(r1["x"],-r1["Mr"]),(r2["x"],-r1["Mr"]),(r2["x"],-r2["Mr"]),(end,-r2["Mr"])]
    chart(d,[("Bao M âm tại gối B",list(zip(C.xg[m]*1000,C.envN[m].clip(max=0))),RED),("[M] âm theo các nhóm thép",cap,GREEN)],end,[(0,"1"),(C.Ldc*1000,"2 (tim cột)"),(end,"giữa nhịp")],"Đường bậc thép trên gối B",height=115)
    d.para("Đường âm vẽ phía trên trục. Bậc càng cao về trị tuyệt đối khi thêm thép. Ba đợt cắt làm giảm từng nhóm thanh trên gối, không phải ba biểu đồ tải.",9,gap=3)
    d.page("13  |  Dầm chính: ví dụ nội suy và khai triển")
    D=C.DC["nb"];a,b=C.dc_cuts[:2]
    n=math.floor(C.Ldc/(C.xg[1]-C.xg[0])+1e-6)+1
    xs=C.xg[:n]*1000;ms=C.envP[:n].clip(min=0)
    cap=[(0,D['Mur']),(a['x'],D['Mur']),(a['x'],D['Mu']),(b['x'],D['Mu']),(b['x'],D['Mur']),(C.Ldc*1000,D['Mur'])]
    chart(d,[("Bao M dương nhịp biên",list(zip(xs,ms)),BLUE),("[M] bậc lý thuyết",cap,GREEN)],C.Ldc*1000,[(0,"1"),(C.L1*1000,"L1"),(2*C.L1*1000,"2L1"),(C.Ldc*1000,"2")],"Nhịp biên dầm chính",[(a['x'],a['Mr'],"x trái"),(b['x'],b['Mr'],"x phải")],height=150)
    d.h("Thực hiện cùng trình tự như dầm phụ")
    cut_math(d,C,a,xs,ms,T.dc[1])
    d.para(f"Dầm chính thường có nhiều lớp thép ở gối và nhịp biên. Không được dùng h0 giả định để tính tất cả các bậc [M]; bộ tính đã tính lại a và h0 cho từng nhóm thanh.")

def detail_final(d,C,T):
    d.page("15  |  Neo, nối, mặt cắt và bảng thống kê")
    d.h("Neo và nối khác với W như thế nào?")
    d.para("W là đoạn kéo dài sau điểm cắt lý thuyết. Neo bảo đảm lực từ thanh truyền vào bê tông tại đầu thanh hoặc gối; nối chồng truyền lực giữa hai thanh. Ba khái niệm đều liên quan chiều dài nhưng không được thay thế nhau.")
    dia=C.DP["nb"]["d1"]; L0,Lan=C.anchor(dia,1)
    d.eq(f"Ví dụ Ø{dia}: Rbond=η1η2Rbt={f(C.Rbond,4)} MPa; L0=Rs×Ø/(4Rbond)={f(L0,1)} mm.")
    d.para(f"Neo kéo ví dụ của bộ tính: max(L0; 15Ø; 200)={f(Lan,1)} mm. Nối chồng theo quy ước trong thep.py: làm tròn lên 50 mm của 1,2L0 = {T.noi(dia)} mm. Khi triển khai thực tế phải kiểm tra đầy đủ điều kiện neo/nối, vị trí, vật liệu và cấu tạo.")
    d.h("Tại sao cần mặt cắt ngang dầm?")
    d.para("Biểu đồ vật liệu cho biết số lượng cần thiết dọc x, nhưng không cho thấy vị trí trong b×h. Mặt cắt ngang chứng minh bố trí được thép trên, dưới, lớp 1/lớp 2, cốt đai và lớp bảo vệ. Kiểm tra ký hiệu mặt cắt trên hình dọc để biết đang xét ở đoạn nào.")
    d.h("Cốt đai và mặt cắt chịu cắt")
    r=C.st_dp_goi
    d.para(f"Ví dụ đai gần gối DP: c bất lợi={f(r['c'],1)} mm; Qc={f(r['Qc'],1)} kN; Qb={f(r['Qb'],1)}, Qsw={f(r['Qsw'],1)} kN. Tỷ số Qc/(Qb+Qsw)={f(r['ratio']*100,1)}%. Bước đai chọn {r['s']} mm phải thỏa giới hạn chịu cắt và cấu tạo trong bộ tính.")
    d.para("Ở nút dầm phụ gác vào dầm chính, tải truyền tập trung vào bụng dầm chính. Cốt treo là nhóm đai bổ sung để chuyển lực lên vùng nén, không thay thế toàn bộ cốt đai chịu cắt của dầm.")
    d.h("Từ mặt cắt đến bảng thép và khối lượng")
    for tag,bar,mult in [("DP",T.dp[1],C.n_dp_lines),("DC",T.dc[1],C.n_dc_lines)]:
        d.para(f"{tag} thanh số {bar.no} ({bar.txt}): L={bar.L} mm, {bar.n} thanh mỗi vị trí × {bar.mult} vị trí × {mult} tuyến = {bar.n*bar.mult*mult} thanh; tổng chiều dài {f(bar.L*bar.n*bar.mult*mult/1000)} m; tính kg theo đơn trọng Ø{bar.d}.")
    d.para("Khi bảo vệ: chỉ trực tiếp thanh số hiệu trên khai triển, tìm mặt cắt có thanh đó, đối chiếu đoạn cần thép trên biểu đồ vật liệu, rồi kiểm tra L và số lượng ở bảng thống kê. Đây là một chuỗi số liệu liên kết, không phải các hình vẽ độc lập.")
