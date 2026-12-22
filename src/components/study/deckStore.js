// Lưu bài thuyết trình trong IndexedDB của trình duyệt, tách khỏi localStorage của QSS vì ảnh khá nặng.
let db;
function mo() {
  db ||= new Promise((ok, hong) => {
    const r = indexedDB.open('qss-study-ppt', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('bai', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { db = null; hong(r.error); };
  });
  return db;
}
async function lam(che, f) {
  const d = await mo();
  return new Promise((ok, hong) => {
    const tx = d.transaction('bai', che);
    const r = f(tx.objectStore('bai'));
    tx.oncomplete = () => ok(r.result);
    tx.onerror = () => hong(tx.error);
    tx.onabort = () => hong(tx.error);
  });
}
export const docBai = () => lam('readonly', (s) => s.getAll());
export const luuBai = (bai) => lam('readwrite', (s) => s.put(bai));
export const xoaBai = (id) => lam('readwrite', (s) => s.delete(id));

export const MAU_MOI = `tên: Bài thuyết trình mới
giao diện: công trường
chuyển: morph
hiệu ứng: bay

---
bố cục: bìa
# Tên bài thuyết trình
## Môn học, giảng viên
- Người trình bày | Họ và tên

---
bố cục: ý
# Nội dung chính
- Ý thứ nhất | Giải thích ngắn
- Ý thứ hai | Giải thích ngắn
- Ý thứ ba | Giải thích ngắn

---
bố cục: kết
# Cảm ơn thầy cô và các bạn
## Mời đặt câu hỏi
`;

export const BAI_MAU = `tên: Phép biện chứng duy vật trong quản lý xây dựng
giao diện: công trường
chuyển: morph
hiệu ứng: bay
bấm: không

---
bố cục: bìa
# Phép biện chứng duy vật trong quản lý xây dựng
## Tiểu luận môn Triết học, học kỳ 1
- Người trình bày | Họ và tên học viên
ghi chú: Chào thầy cô, giới thiệu tên và lý do chọn đề tài trong 30 giây.

---
bố cục: chương
# Vì sao kỹ sư cần triết học?
## Công trường luôn thay đổi, người quản lý cần cách nhìn sự vật trong vận động

---
bố cục: số
# Khung lý luận của phép biện chứng duy vật
hiệu ứng: phóng
- 2 | nguyên lý: mối liên hệ phổ biến và sự phát triển
- 3 | quy luật cơ bản về nguồn gốc, cách thức và khuynh hướng phát triển
- 6 | cặp phạm trù, như nguyên nhân và kết quả, nội dung và hình thức
ghi chú: Chỉ nhắc lại khung, phần vận dụng nằm ở các slide sau.

---
bố cục: mốc
# Các tác phẩm đặt nền móng
hiệu ứng: quét
- 1845 | Luận cương về Phoiơbắc
- 1848 | Tuyên ngôn của Đảng Cộng sản
- 1867 | Tư bản, tập I
- 1878 | Chống Đuyrinh
- 1909 | Chủ nghĩa duy vật và chủ nghĩa kinh nghiệm phê phán

---
bố cục: thẻ
# Ba quy luật nhìn từ công trường
- Thống nhất và đấu tranh của các mặt đối lập | Tiến độ, chi phí và chất lượng vừa ràng buộc vừa thúc đẩy nhau
- Lượng đổi dẫn đến chất đổi | Sai lệch nhỏ tích lũy qua từng tầng có thể thành sự cố lớn
- Phủ định của phủ định | Biện pháp thi công mới kế thừa phần hợp lý của biện pháp cũ

---
bố cục: cột
# Hai cách nhìn một dự án
### Siêu hình
- Xem từng hạng mục tách rời
- Kế hoạch lập một lần rồi giữ nguyên
- Tìm một nguyên nhân duy nhất khi có sự cố
### Biện chứng
- Xem các hạng mục trong quan hệ với nhau
- Kế hoạch cập nhật theo thực tế
- Phân tích mâu thuẫn và nhiều nguyên nhân

---
bố cục: biểu đồ
# Kế hoạch và thực tế theo tháng
## Khoảng lệch tích lũy dần là dấu hiệu cần điều chỉnh
kiểu: cột
nhãn: Kế hoạch | Thực tế
- Tháng 1 | 10 | 9
- Tháng 2 | 25 | 22
- Tháng 3 | 45 | 38
- Tháng 4 | 70 | 58
nguồn: Số liệu minh họa (% khối lượng), hãy thay bằng số liệu thật

---
bố cục: bảng
# Vận dụng vào công việc hằng ngày
| Nguyên tắc | Việc cần làm | Ví dụ |
| Toàn diện | Xem đủ các bên liên quan | Họp giao ban nhiều tổ đội |
| Phát triển | Cập nhật kế hoạch thường xuyên | Rà lại tiến độ mỗi tuần |
| Lịch sử, cụ thể | Xét đúng điều kiện từng nơi | Biện pháp riêng cho mùa mưa |

---
bố cục: trích
> Các nhà triết học đã chỉ giải thích thế giới bằng nhiều cách khác nhau, song vấn đề là cải tạo thế giới.
nguồn: C. Mác, Luận cương về Phoiơbắc, luận cương thứ 11

---
bố cục: kết
# Cảm ơn thầy cô và các bạn
## Mời đặt câu hỏi và góp ý
`;

export const DOAN_MAU = {
  bia: '# Tên bài\n## Dòng phụ\n- Người trình bày | Họ và tên',
  chuong: '# Tên chương\n## Một câu dẫn vào chương',
  y: '# Tiêu đề\n- Ý chính | Giải thích ngắn\n- Ý chính | Giải thích ngắn',
  the: '# Tiêu đề\n- Thẻ 1 | Mô tả\n- Thẻ 2 | Mô tả\n- Thẻ 3 | Mô tả',
  so: '# Tiêu đề\n- 85% | Ý nghĩa con số\n- 12 | Ý nghĩa con số',
  moc: '# Tiêu đề\n- 2024 | Sự kiện\n- 2025 | Sự kiện\n- 2026 | Sự kiện',
  cot: '# Tiêu đề\n### Cột trái\n- Nội dung\n### Cột phải\n- Nội dung',
  bieudo: '# Tiêu đề\nkiểu: cột\n- Nhãn 1 | 30\n- Nhãn 2 | 45\n- Nhãn 3 | 60\nnguồn: Ghi nguồn số liệu',
  bang: '# Tiêu đề\n| Cột 1 | Cột 2 | Cột 3 |\n| Ô | Ô | Ô |\n| Ô | Ô | Ô |',
  trich: '> Câu trích dẫn\nnguồn: Tác giả, tác phẩm',
  anh: '# Tiêu đề\nảnh: ten-anh.jpg\nnguồn: Nguồn ảnh',
  ket: '# Cảm ơn thầy cô và các bạn\n## Mời đặt câu hỏi',
};
