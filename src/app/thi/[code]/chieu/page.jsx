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
  useEffect(() => { setSanSang(true); document.title = 'Trình chiếu - Thi trực tiếp'; }, []);
  const ql = useCallback((ham, them = {}) => goi(ham, { p_user: username, p_pass: password || '', ...them }), [username, password]);
  if (!sanSang) return null;
  if (!username) return <main className="flex min-h-screen items-center justify-center bg-violet-900 p-6 text-center text-xl font-bold text-white">Hãy đăng nhập web bằng tài khoản admin, rồi bấm Xuất mã QR trong đề thi.</main>;
  return <><ThiTrucTiep code={code} ql={ql} onDong={() => window.close()} /><GlobalDialog /></>;
}
