'use client';

import React, { useState } from 'react';
import { useStore } from '@/store/useStore';
import { duocXem } from '@/lib/roles';
import { FileQuestion, Package, ShieldCheck, PackageCheck, ClipboardCheck, Folder, ChevronDown, Building2, Users, Trash2, PenTool, LogOut, X, Calculator, BookOpen, FlaskConical, Landmark, Presentation } from 'lucide-react';

export default function Sidebar({ onCloseMobile }) {
  const { activeTab, setActiveTab, currentUser, logoutUser, materialOrders } = useStore();

  const choDuyet = (materialOrders || []).filter((o) => o.status === 'pending').length;
  const [openGroups, setOpenGroups] = useState({});

  const handleLogout = () => {
    document.cookie = 'isAuthenticated=; path=/; max-age=0; samesite=lax';
    logoutUser();
    window.location.assign('/login');
  };

  const handleTabClick = (id) => {
    setActiveTab(id);
    if (onCloseMobile) onCloseMobile();
  };

  // Chỉ hiện mục mà role được mở, xem src/lib/roles.js.
  const navGroups = [
    { id: 'qtpk', label: 'QTPK', items: [
      { label: 'Hồ sơ QC Vật liệu', id: 'qc-material', icon: PackageCheck },
      { label: 'Hồ sơ QC Chất lượng', id: 'qc-quality', icon: ClipboardCheck },
      { label: 'Nhận Vật Tư', id: 'ipc-vat-tu', icon: Package },
      { label: 'Xuất Vật Tư', id: 'export-materials', icon: Package },
      { label: 'Duyệt Vật Tư', id: 'approval', icon: ShieldCheck, badge: choDuyet || null },
    ] },
    { id: 'system', label: 'HỆ THỐNG', items: [
      { label: 'QL Công trình', id: 'projects', icon: Building2 },
      { label: 'QL Thành viên', id: 'users', icon: Users },
      { label: 'Thùng rác', id: 'trash', icon: Trash2 },
    ] },
    { id: 'freelencer', label: 'FREELENCER', items: [{ label: 'BTCT1', id: 'btct1', icon: Calculator }] },
    { id: 'study', label: 'STUDY', items: [
      { label: 'Triết', id: 'study-triet', icon: BookOpen, section: 'HK1' },
      { label: 'PPNC', id: 'study-ppnc', icon: FlaskConical },
      { label: 'QLTCDNXD', id: 'study-qltcdnxd', icon: Landmark },
      { label: 'PPT', id: 'study-ppt', icon: Presentation, section: 'Công cụ' },
    ] },
    { id: 'exam', label: 'EXAM', items: [{ label: 'Đề thi', id: 'exam', icon: FileQuestion }] },
  ].map((g) => ({ ...g, items: g.items.filter((item) => duocXem(currentUser, item.id)) })).filter((g) => g.items.length);

  const isActive = (id) => activeTab === id;

  return (
    <aside className="w-52 bg-[#0a0a0a] text-zinc-400 min-h-screen flex flex-col justify-between flex-shrink-0 border-r border-zinc-900 shadow-xl relative z-20">
      <div className="relative z-10">
        {/* Brand Header */}
        <div className="p-5 flex items-center justify-between border-b border-zinc-900 bg-[#0a0a0a]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-black font-black text-xl shadow-md shadow-white/10">
              S
            </div>
            <div>
              <h1 className="font-black text-lg tracking-wider text-white flex items-center gap-1">
                SW
              </h1>
              <p className="text-[10px] text-zinc-500 font-bold tracking-widest mt-0.5 uppercase">STUDY AND WORK</p>
            </div>
          </div>
          {onCloseMobile && (
            <button 
              onClick={onCloseMobile}
              className="md:hidden p-2 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* User Card Box */}
        <div className="mx-3 my-4 p-3 rounded-xl bg-zinc-900/50 border border-zinc-800 text-xs flex flex-col gap-2 transition-colors hover:border-zinc-700 hover:bg-zinc-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-white font-bold text-xs shadow-sm">
                {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'A'}
              </div>
              <div>
                <p className="font-bold text-white leading-tight">{currentUser?.name || 'NGUYỄN CHÍ BẢO'}</p>
                <span className="inline-block text-[9px] bg-black border border-zinc-800 text-zinc-400 px-1.5 py-0.5 rounded font-black tracking-widest uppercase mt-1">
                  {currentUser?.role || 'ADMIN'}
                </span>
              </div>
            </div>
            <button type="button" onClick={handleLogout} title="Đăng xuất" className="text-zinc-500 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-zinc-800">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
          
          <button 
            type="button"
            onClick={() => useStore.getState().setIsSignatureModalOpen(true)}
            className="w-full mt-2 flex items-center justify-center gap-2 bg-[#1a1f2e] hover:bg-[#252b3d] border border-[#2d3748] text-zinc-300 hover:text-white py-2 rounded-lg font-bold transition-all text-[11px]"
          >
            <PenTool className="w-3.5 h-3.5 text-blue-400" />
            Cập nhật chữ ký
          </button>
        </div>

        <nav aria-label="Menu SW" className="space-y-2 px-3 pb-4">
          {navGroups.map(group => {
            const open = openGroups[group.id] ?? navGroups.length === 1;
            const activeGroup = group.items.some(item => isActive(item.id));
            const contentId = `qss-nav-${group.id}`;
            return (
              <div key={group.id}>
                <button type="button" aria-expanded={open} aria-controls={contentId}
                  onClick={() => setOpenGroups(prev => ({ ...prev, [group.id]: !open }))}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-sm font-bold transition-colors ${open || activeGroup ? 'bg-zinc-800 text-white' : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'}`}>
                  <span className="flex items-center gap-3"><Folder className="w-4 h-4 shrink-0" aria-hidden="true" />{group.label}</span>
                  <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
                </button>
                <div id={contentId} hidden={!open} className="ml-3 mt-1 space-y-1 border-l border-zinc-800 pl-2">
                  {group.items.map(item => {
                    const Icon = item.icon;
                    const active = isActive(item.id);
                    return (
                      <React.Fragment key={item.id}>
                      {item.section && <p className="px-3 pt-2 pb-1 text-xs font-bold text-zinc-400">{item.section}</p>}
                      <button type="button" onClick={() => handleTabClick(item.id)}
                        aria-current={active ? 'page' : undefined}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${active ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:bg-zinc-900/80 hover:text-white'}`}>
                        <span className="flex items-center gap-3 text-left">
                          <span className={`p-1.5 rounded-lg ${active ? 'bg-white text-black' : 'text-zinc-500'}`}><Icon className="w-4 h-4" aria-hidden="true" /></span>
                          <span>{item.label}</span>
                        </span>
                        {item.badge && <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-rose-500 text-white">{item.badge}</span>}
                      </button>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </div>

      {/* Footer Info */}
      <div className="p-4 border-t border-zinc-900 bg-[#0a0a0a] text-[10px] text-zinc-600 text-center uppercase tracking-widest font-bold relative z-10">
        SW &copy; 2026
      </div>
    </aside>
  );
}
