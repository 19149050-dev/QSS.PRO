'use client';

import React, { useState } from 'react';
import { useStore } from '@/store/useStore';
import { NHOM_MON_HOC, QC_BCH, KY_SU, ADMIN } from '@/lib/roles';
import AddUserModal from '@/components/Modals/AddUserModal';
import EditUserModal from '@/components/Modals/EditUserModal';
import ConfirmModal from '@/components/Modals/ConfirmModal';
import { UserPlus, Search, Edit3, Lock, Unlock, Trash2 } from 'lucide-react';

export default function UsersPage() {
  const { users, deleteUser, toggleUserLock } = useStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedUserToEdit, setSelectedUserToEdit] = useState(null);
  
  const [confirmDeleteState, setConfirmDeleteState] = useState({
    isOpen: false,
    userToDelete: null
  });

  const getRoleBadgeStyle = (role) => {
    switch (role) {
      case ADMIN:
        return 'bg-black text-white font-black';
      case NHOM_MON_HOC:
        return 'bg-sky-100 text-sky-800 font-bold border border-sky-300';
      case QC_BCH:
        return 'bg-amber-100 text-amber-800 font-bold border border-amber-300';
      case KY_SU:
        return 'bg-emerald-100 text-emerald-800 font-bold border border-emerald-300';
      default:
        return 'bg-gray-100 text-gray-700 font-semibold';
    }
  };

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (u.phone && u.phone.includes(searchTerm)) ||
    (u.role || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="pb-12">

      <div className="p-8 space-y-6 w-full">
        {/* Top Control Bar with Tabs matching Screenshot 1 */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="text-xl font-bold text-gray-900">Thành viên</h1>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-bold shadow-md shadow-indigo-500/20 transition active:scale-95 self-start sm:self-auto"
          >
            <UserPlus className="w-4 h-4" /> Thêm thành viên
          </button>
        </div>

        {/* User Search Bar matching Screenshot 1 */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Tìm theo tên, tài khoản, số điện thoại, role..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-2xl text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-xs"
          />
        </div>

        {/* Users Table */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left qss-table">
                <thead>
                  <tr>
                    <th>Tên</th>
                    <th>Tài khoản</th>
                    <th>Số ĐT</th>
                    <th>Role</th>
                    <th className="text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-50 transition">
                      <td className="font-bold text-gray-900">{user.name}</td>
                      <td className="text-xs text-indigo-600 font-medium">{user.username}</td>
                      <td className="text-xs text-gray-500 font-medium">{user.phone || '---'}</td>
                      <td>
                        <span className={`inline-block px-2.5 py-0.5 text-[10px] rounded-md tracking-wider uppercase ${getRoleBadgeStyle(user.role)}`}>
                          {user.role}
                        </span>
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1.5 text-gray-400">
                          <button 
                            title="Sửa" 
                            onClick={() => {
                              setSelectedUserToEdit(user);
                              setIsEditModalOpen(true);
                            }}
                            className="p-1.5 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button 
                            title={user.status === 'Active' ? 'Khóa tài khoản' : 'Mở khóa'} 
                            onClick={() => toggleUserLock(user.id)}
                            className="p-1.5 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition"
                          >
                            {user.status === 'Active' ? <Lock className="w-3.5 h-3.5 text-amber-600" /> : <Unlock className="w-3.5 h-3.5 text-emerald-600" />}
                          </button>
                          <button 
                            title="Xóa" 
                            onClick={() => {
                              if (user.role === 'ADMIN') {
                                alert('Không thể xóa tài khoản Quản trị viên (ADMIN)!');
                                return;
                              }
                              setConfirmDeleteState({ isOpen: true, userToDelete: user });
                            }}
                            className="p-1.5 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-400" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
      </div>

      <AddUserModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} />
      <EditUserModal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} userToEdit={selectedUserToEdit} />
      
      <ConfirmModal
        isOpen={confirmDeleteState.isOpen}
        onClose={() => setConfirmDeleteState({ isOpen: false, userToDelete: null })}
        onConfirm={() => {
          if (confirmDeleteState.userToDelete) {
            deleteUser(confirmDeleteState.userToDelete.id);
          }
        }}
        title="Xác nhận xóa tài khoản"
        message={`Bạn có chắc chắn muốn xóa tài khoản của "${confirmDeleteState.userToDelete?.name}" không? Hành động này không thể hoàn tác.`}
      />
    </div>
  );
}
