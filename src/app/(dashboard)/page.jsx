'use client';

import React from 'react';
import { useStore } from '@/store/useStore';

// View Components

import ProjectsView from '@/components/Views/ProjectsView';
import ProjectDetailView from '@/components/Views/ProjectDetailView';
import TeamsView from '@/components/Views/TeamsView';
import ManageTeamsView from '@/components/Views/ManageTeamsView';
import IpcDuKienView from '@/components/Views/IpcDuKienView';
import IpcThucView from '@/components/Views/IpcThucView';
import IpcVatTuView from '@/components/Views/IpcVatTuView';
import ExportMaterialsView from '@/components/Views/ExportMaterialsView';
import TeamAttendanceView from '@/components/Views/TeamAttendanceView';
import IpcView from '@/components/Views/IpcView';
import UsersView from '@/components/Views/UsersView';
import TrashView from '@/components/Views/TrashView';
import MaterialsView from '@/components/Views/MaterialsView';
import AcceptanceView from '@/components/Views/AcceptanceView';
import ProjectNotesView from '@/components/Views/ProjectNotesView';
import EquipmentStoreView from '@/components/Views/EquipmentStoreView';
import ChecklistView from '@/components/Views/ChecklistView';
import ShopView from '@/components/Views/ShopView';
import ApprovalView from '@/components/Views/ApprovalView';
import QcRecordsView from '@/components/Views/QcRecordsView';
import Btct1View from '@/components/Views/Btct1View';

function QtpkLanding({ denied = false }) {
  return (
    <div className="p-5 md:p-8">
      <h1 className="text-xl font-bold text-slate-900">QTPK</h1>
      <p className="mt-2 text-sm text-slate-600">
        {denied ? 'Tài khoản chưa có quyền xem hồ sơ QC.' : 'Bấm QTPK trong menu bên trái để mở các chức năng.'}
      </p>
    </div>
  );
}

export default function RootRouter() {
  const { activeTab, currentUser } = useStore();

  if ((activeTab === 'qc-material' || activeTab === 'qc-quality') &&
      !['ADMIN', 'GIÁM ĐỐC'].includes(currentUser?.role) && !currentUser?.allowViewQc) {
    return <QtpkLanding denied />;
  }

  switch (activeTab) {
    case 'dashboard':
      return <QtpkLanding />;
    case 'projects':
      return <ProjectsView />;
    case 'project-detail':
      return <ProjectDetailView />;
    case 'teams':
      return <TeamsView />;
    case 'manage-teams':
      return <ManageTeamsView />;
    case 'ipc-du-kien':
      return <IpcDuKienView />;
    case 'ipc-thuc':
      return <IpcThucView />;
    case 'ipc-vat-tu':
      return <IpcVatTuView />;
    case 'export-materials':
      return <ExportMaterialsView />;
    case 'team-attendance':
      return <TeamAttendanceView />;
    case 'project-notes':
      return <ProjectNotesView />;
    case 'qc-material':
      return <QcRecordsView key="qc-material" kind="material" />;
    case 'qc-quality':
      return <QcRecordsView key="qc-quality" kind="quality" />;
    case 'equipment-store':
      return <EquipmentStoreView />;
    case 'approval':
      return <ApprovalView />;
    case 'ipc':
      return <IpcView />;
    case 'users':
      return <UsersView />;
    case 'trash':
      return <TrashView />;
    case 'materials':
      return <MaterialsView />;
    case 'acceptance':
      return <AcceptanceView />;
    case 'checklist':
      return <ChecklistView />;
    case 'btct1':
      return <Btct1View />;
    case 'shop':
      return <ShopView />;
    default:
      return <QtpkLanding />;
  }
}
