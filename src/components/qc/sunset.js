export const SUNSET = 'SUNSET TOWN 4.7';
export const sunsetFields = Object.entries({
  codePrefix:'Tiền tố mã phiếu', duAn:'Dự án', congTrinh:'Công trình', diaDiem:'Địa điểm',
  hangMuc:'Hạng mục', tvgsCongTy:'Đơn vị TVGS', nhaThauCongTy:'Nhà thầu',
  daiDienNhaThau:'Đại diện nhà thầu', daiDienGiaoThau:'Đại diện bên giao thầu',
  daiDienQLDA:'Đại diện ban QLDA', benGiaoThau:'Bên giao thầu',
  giamSatTruong:'Giám sát trưởng', chiHuyTruong:'Chỉ huy trưởng', chiHuyPho:'Chỉ huy phó',
  hopDongTVGS:'Hợp đồng TVGS', hopDongThiCong:'Hợp đồng thi công', tieuChuanDuAn:'Tiêu chuẩn dự án'
}).map(([key,label])=>({key,label}));
export const sunsetSettings = {
  codePrefix:'ST47',
  duAn:'Khu Đô Thị Hỗn Hợp Du Lịch Sinh Thái Núi Ông Quán',
  congTrinh:'Sunset Town High - Rise',
  diaDiem:'Đặc khu Phú Quốc, Tỉnh An Giang',
  hangMuc:'Thi công sơn nước mặt ngoài Block 4.7',
  tvgsCongTy:'Ban quản lí Dự án Phú Quốc',
  nhaThauCongTy:'Công ty TNHH Xây dựng Thương mại Trang trí Nội thất Quốc tế Phúc Khang',
  daiDienNhaThau:'La Trang Thái Dương', daiDienGiaoThau:'Vũ Hồng An',
  daiDienQLDA:'Ngô Quang Lập', benGiaoThau:'Công ty TNHH Xây dựng Dân dụng Phú Quốc',
  hopDongThiCong:'232/2026/HĐ/PCC-QTPK',
  tieuChuanDuAn:'TCVN 5674:1992 - Công tác hoàn thiện trong xây dựng'
};
export const sunsetLists = {
  khoi:[{name:'BLOCK 4.7',code:'4.7'}], bce:[{name:'Công ty TNHH Xây dựng Thương mại Trang trí Nội thất Quốc tế Phúc Khang'}], tvgs:[{name:'Ban quản lí Dự án Phú Quốc'}],
  tinhTrang:['Chưa ký','Đã ký','Đang xuất','Đang trình'],
  congTac:['Công tác sơn hoàn thiện mặt ngoài','Bả mastic (trong nhà)','Bả mastic (ngoài nhà)','Sơn lót (trong nhà)','Sơn lót (ngoài nhà)','Sơn phủ (trong nhà)','Sơn phủ (ngoài nhà)']
    .map((name,i)=>({name,code:String(i+1).padStart(2,'0')}))
};
export const sunsetLabel = label => label.replaceAll('BCE','nhà thầu').replaceAll('IDCo','TVGS');

// Giữ kết quả công thức và bố cục của mẫu, thay các ô cố định theo dự án.
export function sunsetForm(view, settings) {
  const s = {...sunsetSettings,...settings};
  const field = key => s[key] || '........................';
  const supervisor=field('tvgsCongTy'), contractor=field('nhaThauCongTy');
  const chief=field('chiHuyTruong'), lead=field('giamSatTruong');
  const project=field('duAn'), site=field('congTrinh'), location=field('diaDiem');
  const overrides = {
    'quality/pyc':{
      '7,1':'Kính gửi: '+supervisor,'8,1':project,'9,1':site,'10,1':location,
      '11,1':field('hangMuc'),'18,1':location,'37,6':lead
    },
    'quality/bbnt':{
      '7,1':project,'8,1':site,'9,1':location,'10,1':field('hangMuc'),
      '14,0':'Tư vấn giám sát: '+supervisor,'15,0':'+ Ông: '+lead,
      '17,0':'Nhà thầu thi công: '+contractor,'18,0':'+ Ông: '+chief,'19,0':'+ Ông: '+field('chiHuyPho'),
      '24,0':'Tại công trình: '+site,'27,0':'+ Căn cứ hợp đồng tư vấn giám sát số: '+field('hopDongTVGS'),
      '28,0':'+ Căn cứ hợp đồng thi công số: '+field('hopDongThiCong'),
      '29,0':'+ Quy chuẩn, quy phạm và tiêu chuẩn áp dụng: '+field('tieuChuanDuAn'),
      '46,1':lead,'46,6':chief
    }
  };
  const values=overrides[view.layout.id] || {'3,2':supervisor,'3,12':project,'4,2':contractor,'4,12':site,'5,12':location};
  const styles=view.layout.styles.map(st=>st.nf ? {...st,nf:st.nf.replace(/TP\. Hồ Chí Minh, ngày/gi,'Ngày')} : st);
  return {layout:{...view.layout,styles,images:[]},values:{...view.values,...values}};
}
