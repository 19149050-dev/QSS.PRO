'use client';

// Cửa sổ trình chiếu của phòng thi, admin mở bằng nút Xuất mã QR trong tab Đề thi.
import { useCallback, useEffect, useState } from 'react';
import GlobalDialog from '@/components/Modals/GlobalDialog';
import ThiTrucTiep from '@/components/exam/ThiTrucTiep';
import { goi } from '@/lib/exam';
import { useStore } from '@/store/useStore';

export default function TrangChieu({ params }) {
  const code = decodeURIComponent(params.code).toUpperCase();
  const { username, password } = useStore((s) => s.currentUser) || {};
  const [sanSang, setSanSang] = useState(false);
  useEffect(() => {
    document.title = 'Trình chiếu - Thi trực tiếp';
    // Khung 80 x 45 rem luôn vừa cửa sổ, nên nội dung phóng to thu nhỏ như slide.
    const goc = document.documentElement; goc.style.fontSize = 'max(8px, min(1.25vw, 2.2222vh))';
    setSanSang(true);
    return () => { goc.style.fontSize = ''; };
  }, []);
  const ql = useCallback((ham, them = {}) => goi(ham, { p_user: username, p_pass: password || '', ...them }), [username, password]);
  if (!sanSang) return null;
  if (!username) return <main className="flex min-h-screen items-center justify-center bg-violet-900 p-6 text-center text-xl font-bold text-white">Hãy đăng nhập web bằng tài khoản admin, rồi mở màn chiếu từ trang đề thi.</main>;
  return <><ThiTrucTiep code={code} ql={ql} qrBanDau={new URLSearchParams(window.location.search).has('qr')} onDong={() => window.close()} /><GlobalDialog /></>;
}
