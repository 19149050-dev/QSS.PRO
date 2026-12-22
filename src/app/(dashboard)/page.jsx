'use client';

import React from 'react';
import { useStore } from '@/store/useStore';
import { duocXem } from '@/lib/roles';
import ProjectsView from '@/components/Views/ProjectsView';
import UsersView from '@/components/Views/UsersView';
import TrashView from '@/components/Views/TrashView';
import QcRecordsView from '@/components/Views/QcRecordsView';
import MaterialsPage from '@/components/MaterialsPage';
import ApprovalView from '@/components/Views/ApprovalView';
import ExamView from '@/components/Views/ExamView';
import Btct1View from '@/components/Views/Btct1View';
import StudyDocsView from '@/components/Views/StudyDocsView';
import StudyPptView from '@/components/Views/StudyPptView';

function TrangDau() {
  return (
    <div className="p-5 md:p-8">
      <h1 className="text-xl font-bold text-slate-900">SW</h1>
      <p className="mt-2 text-sm text-slate-600">Chọn một mục trong menu bên trái để bắt đầu.</p>
    </div>
  );
}

export default function RootRouter() {
  const { activeTab, currentUser } = useStore();
  if (!duocXem(currentUser, activeTab || '')) return <TrangDau />;

  switch (activeTab) {
    case 'qc-material':
      return <QcRecordsView key="qc-material" kind="material" />;
    case 'qc-quality':
      return <QcRecordsView key="qc-quality" kind="quality" />;
    case 'ipc-vat-tu':
      return <MaterialsPage key="nhan" mode="materials" />;
    case 'export-materials':
      return <MaterialsPage key="xuat" mode="export_materials" />;
    case 'approval':
      return <ApprovalView />;
    case 'projects':
      return <ProjectsView />;
    case 'users':
      return <UsersView />;
    case 'trash':
      return <TrashView />;
    case 'exam':
      return <ExamView />;
    case 'btct1':
      return <Btct1View />;
    case 'study-triet':
    case 'study-ppnc':
    case 'study-qltcdnxd':
      return <StudyDocsView key={activeTab} mon={activeTab.slice(6)} />;
    case 'study-ppt':
      return <StudyPptView />;
    default:
      return <TrangDau />;
  }
}
