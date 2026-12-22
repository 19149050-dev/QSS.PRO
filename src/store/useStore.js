import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { initialUsers, standardBlocksTemplate, thachCaoBlocksTemplate } from '@/lib/mockData';
import { laAdmin, CONG_TRINH_AN } from '@/lib/roles';
import { supabase } from '@/lib/supabase';

let matrixSyncTimeouts = {};
let materialSyncTimeouts = {};

export const sortFloors = (matrix) => {
  return [...matrix].sort((a, b) => {
    const parseFloor = (name) => {
      const str = name.toString().toUpperCase().trim();
      if (str.startsWith('B') || str.includes('HẦM') || str.includes('HAM')) {
        const num = parseInt(str.replace(/[^0-9]/g, ''), 10);
        return { type: -1, val: isNaN(num) ? 0 : num, text: str };
      }
      const num = parseInt(str.replace(/[^0-9]/g, ''), 10);
      return { type: 0, val: isNaN(num) ? 999 : num, text: str };
    };

    const parsedA = parseFloor(a.floor);
    const parsedB = parseFloor(b.floor);

    if (parsedA.type !== parsedB.type) {
      return parsedA.type - parsedB.type;
    }

    if (parsedA.type === -1) {
      // Basements sorted descending: B3, B2, B1, B0
      return parsedB.val - parsedA.val;
    }

    if (parsedA.type === 0) {
      if (parsedA.val !== 999 && parsedB.val !== 999) {
        return parsedA.val - parsedB.val;
      }
      if (parsedA.val === 999 && parsedB.val !== 999) return -1;
      if (parsedB.val === 999 && parsedA.val !== 999) return 1;
      return parsedA.text.localeCompare(parsedB.text);
    }

    return 0;
  });
};

const standardFloorsTemplate = [];

export const useStore = create(
  persist(
    (set, get) => ({
      users: [],
      projects: [],
      paymentMatrix: {},
      trashMatrix: {},
      matrixBlocks: {},
      materialSheets: {},
      materialsLoaded: false,
      materialOrders: [],
      globalDialog: { isOpen: false, type: 'alert', title: '', message: '', onConfirm: null, onCancel: null, defaultValue: '', inputPlaceholder: '', inputType: 'text', allowNote: false },
      openGlobalAlert: (message, title = 'Thông báo', options = {}) => set({ globalDialog: { isOpen: true, type: 'alert', title, message, ...options } }),
      openGlobalConfirm: (message, onConfirm, title = 'Xác nhận') => set({ globalDialog: { isOpen: true, type: 'confirm', title, message, onConfirm } }),
      openGlobalPrompt: (message, onConfirm, defaultValue = '', title = 'Nhập liệu', inputType = 'text', allowNote = false, onCancel = null, onDelete = null, deleteLabel = 'Xóa', noteOptions = null, historyInfo = null, attachmentConfig = null, viewFirst = false) => set({ globalDialog: { isOpen: true, type: 'prompt', title, message, onConfirm, onCancel, onDelete, deleteLabel, defaultValue, inputType, allowNote, noteOptions, historyInfo, attachmentConfig, viewFirst } }),
      closeGlobalDialog: () => set((state) => ({ globalDialog: { ...state.globalDialog, isOpen: false } })),
      
      isLoading: false,
      error: null,
      activeProject: null,
      activeTab: 'dashboard',
      activeViewParams: null,
      viewMode: 'table', // 'table' | 'card'
      currentUser: null,
      isSignatureModalOpen: false,

      setIsSignatureModalOpen: (isOpen) => set({ isSignatureModalOpen: isOpen }),
      
      updateUserSignature: async (signatureDataUrl) => {
        const user = get().currentUser;
        if (!user) return;
        
        // Update local state
        set({ currentUser: { ...user, signature: signatureDataUrl } });
        set((state) => ({
          users: state.users.map(u => u.id === user.id ? { ...u, signature: signatureDataUrl } : u)
        }));

        // Update supabase
        const { error } = await supabase
          .from('users')
          .update({ signature_url: signatureDataUrl })
          .eq('id', user.id);
          
        if (error) {
          console.error('Lỗi khi cập nhật chữ ký:', error);
          get().openGlobalAlert('Không thể lưu chữ ký vào cơ sở dữ liệu!', 'Lỗi');
        } else {
          get().openGlobalAlert('Cập nhật chữ ký điện tử thành công!', 'Thành công');
        }
      },

      loginUser: (user) => set({ currentUser: user }),
      logoutUser: () => set({ currentUser: null }),
      setViewMode: (mode) => set({ viewMode: mode }),
      setActiveProject: (project) => set({ activeProject: project }),
      setActiveTab: (tab, params = null) => set({ activeTab: tab, activeViewParams: params }),

      // Vật tư
      addMaterialOrder: (order) => {
        const user = get().currentUser;
        const newOrder = {
          id: `ord-${Date.now()}`,
          status: 'pending',
          createdAt: new Date().toISOString(),
          createdById: user?.id,
          ...order
        };
        set((state) => ({
          materialOrders: [newOrder, ...(state.materialOrders || [])]
        }));
        get().syncMaterialOrderToSupabase(newOrder);
      },
      updateMaterialOrderStatus: (orderId, status) => {
        set((state) => ({
          materialOrders: (state.materialOrders || []).map(o => 
            o.id === orderId ? { ...o, status } : o
          )
        }));
        const updatedOrder = get().materialOrders?.find(o => o.id === orderId);
        if (updatedOrder) get().syncMaterialOrderToSupabase(updatedOrder);
      },
      deleteMaterialOrder: async (orderId) => {
        const state = get();
        const order = state.materialOrders?.find(o => o.id === orderId);
        
        set((state) => ({
          materialOrders: (state.materialOrders || []).filter(o => o.id !== orderId)
        }));

        if (order && order.projectName && order.name) {
          const poName = order.name.toUpperCase();
          const sheet = get().materialSheets[order.projectName];
          if (sheet && sheet.rows) {
            const nextRows = sheet.rows.map(row => {
              let changed = false;
              const newValues = { ...row.values };
              for (const [itemId, val] of Object.entries(newValues)) {
                if (!val) continue;
                let valChanged = false;
                let newOrderStr = val.order || '';
                let newReceivedStr = val.received || '';
                
                if (newOrderStr.toUpperCase().includes(`(${poName})`)) {
                  newOrderStr = newOrderStr.replace(new RegExp(`\\d*\\.?\\d*\\s*\\(${poName}\\)\\+?\\s*`, 'gi'), '').trim();
                  if (newOrderStr.endsWith('+')) newOrderStr = newOrderStr.slice(0, -1).trim();
                  valChanged = true;
                }
                if (newReceivedStr.toUpperCase().includes(`(${poName})`)) {
                  newReceivedStr = newReceivedStr.replace(new RegExp(`\\d*\\.?\\d*\\s*\\(${poName}\\)\\+?\\s*`, 'gi'), '').trim();
                  if (newReceivedStr.endsWith('+')) newReceivedStr = newReceivedStr.slice(0, -1).trim();
                  valChanged = true;
                }

                if (valChanged) {
                  newValues[itemId] = { ...val, order: newOrderStr, received: newReceivedStr };
                  changed = true;
                }
              }
              return changed ? { ...row, values: newValues } : row;
            });

            // Filter out completely empty rows
            const finalRows = nextRows.filter(row => {
               const hasData = Object.values(row.values || {}).some(v => (v.order && String(v.order).trim()) || (v.received && String(v.received).trim()));
               return hasData;
            });

            get().setMaterialSheet(order.projectName, { ...sheet, rows: finalRows });
          }
        }
        
        // delete from supabase
        const { error } = await supabase.from('material_orders').delete().eq('id', orderId);
        if (error) {
          console.error("Failed to delete material order:", error);
          get().openGlobalAlert("Lỗi xóa dữ liệu phiếu vật tư: " + error.message, "Lỗi");
        }
      },
      updateMaterialOrder: (orderId, updatedData) => {
        set((state) => ({
          materialOrders: (state.materialOrders || []).map(o => 
            o.id === orderId ? { ...o, ...updatedData } : o
          )
        }));
        const updatedOrder = get().materialOrders?.find(o => o.id === orderId);
        if (updatedOrder) get().syncMaterialOrderToSupabase(updatedOrder);
      },
      setOrderAsPlaced: (orderId, currentUser) => {
        set((state) => {
        const order = state.materialOrders?.find(o => o.id === orderId);
        if (!order) return state;

        const projectName = order.projectName;
        const currentSheet = state.materialSheets[projectName] || { items: [], rows: [], exportRows: [], dinhMucMap: {}, unitMap: {}, priceMap: {}, ipcMap: {} };
        const materialItems = currentSheet.items || [];
        
        let newDate = '';
        if (order.date) {
          const parts = order.date.split('-');
          if (parts.length === 3) {
            newDate = `${parts[2]}/${parts[1]}/${parts[0]}`;
          }
        }

        const now = new Date();
        const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')} ${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()}`;
        const userStr = currentUser?.name || currentUser?.username || 'Unknown';

        const newRowId = `row-${Date.now()}`;
        const values = {};
        materialItems.forEach(item => {
          const q = order.quantities?.[item.id];
          if (q) {
            values[item.id] = {
              order: `${q} (${order.name})`,
              received: '',
              orderUpdatedBy: userStr,
              orderUpdatedAt: timeStr
            };
          }
        });

        const newRow = { id: newRowId, date: newDate, values };

        const updatedOrders = (state.materialOrders || []).map(o => 
          o.id === orderId ? { ...o, status: 'ordered' } : o
        );

        return {
          materialOrders: updatedOrders,
          materialSheets: {
            ...state.materialSheets,
            [projectName]: {
              ...currentSheet,
              rows: [...(currentSheet.rows || []), newRow]
            }
          }
        };
      });
      const orderToSync = get().materialOrders?.find(o => o.id === orderId);
      if (orderToSync) {
        get().syncMaterialOrderToSupabase(orderToSync);
        get().syncMaterialSheetToSupabase(orderToSync.projectName);
      }
    },

    syncMaterialOrderToSupabase: async (order) => {
      try {
        const payload = {
          id: order.id,
          project_name: order.projectName,
          name: order.name,
          status: order.status,
          date: order.date,
          quantities: order.quantities,
          note: order.note,
          receiver: order.receiver,
          created_by_id: order.createdById,
          updated_at: new Date().toISOString()
        };
        const { data: existing } = await supabase.from('material_orders').select('id').eq('id', order.id).maybeSingle();
        if (existing) {
          await supabase.from('material_orders').update(payload).eq('id', order.id);
        } else {
          await supabase.from('material_orders').insert([payload]);
        }
      } catch (err) {
        console.error('Lỗi sync material order:', err);
      }
    },

      setMaterialSheet: (projectName, sheetData, immediate = false) => {
        set((state) => ({
          materialSheets: {
            ...state.materialSheets,
            [projectName]: sheetData
          }
        }));
        get().syncMaterialSheetToSupabase(projectName, immediate);
      },

      syncMaterialSheetToSupabase: (projectName, immediate = false) => {
        if (materialSyncTimeouts[projectName]) {
          clearTimeout(materialSyncTimeouts[projectName]);
        }
        
        const doSync = async () => {
          const state = get();
          const sheet = state.materialSheets[projectName];
          if (!sheet) return;
          
          try {
            // Merge unitMap into dinh_muc_map to avoid schema changes
            const mergedDinhMucMap = { ...(sheet.dinhMucMap || {}) };
            if (sheet.priceMap) {
              Object.keys(sheet.priceMap).forEach(key => {
                mergedDinhMucMap[`${key}__price`] = sheet.priceMap[key];
              });
            }
            if (sheet.unitMap) {
              Object.keys(sheet.unitMap).forEach(key => {
                mergedDinhMucMap[`${key}__unit`] = sheet.unitMap[key];
              });
            }

            const payload = {
              project_name: projectName,
              items: sheet.items || [],
              receive_rows: sheet.rows || [],
              export_rows: sheet.exportRows || [],
              dinh_muc_map: mergedDinhMucMap,
              ipc_map: sheet.ipcMap || {},
              updated_at: new Date().toISOString()
            };
            
            const { data: existing } = await supabase.from('material_sheets').select('id').eq('project_name', projectName).maybeSingle();
            let error = null;
            
            if (existing) {
              const res = await supabase.from('material_sheets').update(payload).eq('project_name', projectName);
              error = res.error;
            } else {
              const res = await supabase.from('material_sheets').insert([payload]);
              error = res.error;
            }
            
            if (error) {
              console.error('Failed to sync material sheet to Supabase:', error);
              get().openGlobalAlert(`Lỗi đồng bộ Supabase: ${error.message || JSON.stringify(error)}`, 'Lỗi đồng bộ');
            }
          } catch (err) {
            console.error('Supabase material sheet sync error:', err);
            get().openGlobalAlert(`Lỗi đồng bộ (Exception): ${err.message || JSON.stringify(err)}`, 'Lỗi đồng bộ');
          }
        };

        if (immediate) {
          doSync();
        } else {
          materialSyncTimeouts[projectName] = setTimeout(doSync, 3000);
        }
      },


      addUser: async (user) => {
        const newUser = { id: `u-${Date.now()}`, status: 'Active', ipHistory: ['1.54.25.78'], ...user };
        set((state) => ({ users: [newUser, ...state.users] }));

        const dbUser = {
          name: user.name,
          username: user.username,
          phone: user.phone,
          role: user.role,
          status: 'Active',
          last_login: user.lastLogin,
          ip_login: user.ipLogin,
          signature_url: user.signature,
          allow_view_financials: user.allowViewFinancials,
          password: user.password
        };
        try {
          await supabase.from('users').insert([dbUser]);
        } catch (error) {
          console.error("Failed to add user to Supabase:", error);
        }
      },
      updateUser: async (id, updatedData) => {
        const oldUser = get().users.find(u => u.id === id);
        const oldUsername = oldUser ? oldUser.username : null;

        set((state) => ({
          users: state.users.map(u => u.id === id ? { ...u, ...updatedData } : u)
        }));

        try {
          if (oldUsername) {
             const dbData = {};
             if (updatedData.name !== undefined) dbData.name = updatedData.name;
             if (updatedData.username !== undefined) dbData.username = updatedData.username;
             if (updatedData.phone !== undefined) dbData.phone = updatedData.phone;
             if (updatedData.role !== undefined) dbData.role = updatedData.role;
             if (updatedData.status !== undefined) dbData.status = updatedData.status;
             if (updatedData.signature !== undefined) dbData.signature_url = updatedData.signature;
             if (updatedData.password !== undefined && updatedData.password.trim() !== '') {
               dbData.password = updatedData.password;
             }
             
             if (id && !String(id).startsWith('u-')) {
               await supabase.from('users').update(dbData).eq('id', id);
             } else {
               await supabase.from('users').update(dbData).eq('username', oldUsername);
             }
          }
        } catch (error) {
          console.error("Failed to update user in Supabase:", error);
        }
      },
      toggleUserLock: (id) => {
        const user = get().users.find(u => u.id === id);
        if (user) get().updateUser(id, { status: user.status === 'Active' ? 'Locked' : 'Active' });
      },
      deleteUser: async (id) => {
        const userState = get().users.find(u => u.id === id);
        set((state) => ({
          users: state.users.filter(u => u.id !== id)
        }));

        if (userState && userState.username) {
          try {
            await supabase.from('users').delete().eq('username', userState.username);
          } catch (error) {
            console.error("Failed to delete user in Supabase:", error);
          }
        }
      },

      // Project Actions
      addProject: async (project) => {
        const state = get();
        if (state.projects.some(p => p.name.trim().toLowerCase() === project.name.trim().toLowerCase())) {
          state.openGlobalAlert(`Dự án có tên "${project.name}" đã tồn tại! Vui lòng chọn một tên khác để tránh trùng lặp.`);
          return false;
        }
        
        const count = Math.max(1, parseInt(project.numBlocks || project.floors || '1', 10) || 1);
        const blockLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'];
        const generatedBlocks = [];
        
        for (let i = 0; i < count; i++) {
          const letter = blockLetters[i] || (i + 1);
          const isThachCao = project.projectType?.trim() === 'Thạch cao';
          const template = isThachCao ? thachCaoBlocksTemplate : standardBlocksTemplate;
          generatedBlocks.push({
            blockName: `BLOCK ${letter}`,
            groups: JSON.parse(JSON.stringify(template[0]?.groups || []))
          });
        }

        const projectData = {
          name: project.name,
          order_type: project.projectType || 'Sơn nước',
          sub_contractor_count: 1,
          sub_contractor_info: project.subContractorInfo || '',
          address: project.address || '',
          category: project.category || '',
          investor: project.investor || '',
          receiver: project.receiver || '',
          contract_no: project.contractNo || '',
          contract_date: project.contractDate || null,
          cht: project.cht || [],
          contract_value: project.contractValue || 0,
          addendum_value: project.addendumValue || 0,
          advance_payment: project.advancePayment || 0,
          status: 'Doing',
          progress: 0,
          matrix_blocks: generatedBlocks,
          matrix_data: { base: standardFloorsTemplate, ipc: [], team: [] }
        };

        const { data, error } = await supabase.from('projects').insert([projectData]).select('*').single();

        if (error || !data) {
          console.error("Failed to insert project to Supabase:", error);
          const newProjId = `p-${Date.now()}`;
          set((state) => ({
            projects: [{ id: newProjId, status: 'Doing', progress: 0, addendumValue: 0, advancePayment: 0, ...project, numBlocks: count.toString() }, ...state.projects],
            matrixBlocks: { ...state.matrixBlocks, [project.name]: generatedBlocks },
            paymentMatrix: { ...state.paymentMatrix, [project.name]: standardFloorsTemplate }
          }));
          return;
        }

        const newProj = {
          ...project,
          id: data.id,
          subContractorInfo: data.sub_contractor_info,
          contractNo: data.contract_no,
          contractDate: data.contract_date,
          contractValue: data.contract_value,
          addendumValue: data.addendum_value,
          advancePayment: data.advance_payment,
          projectType: data.order_type || 'Sơn nước',
          numBlocks: count.toString(),
          status: data.status,
          progress: data.progress
        };

        set((state) => ({
          projects: [newProj, ...state.projects],
          matrixBlocks: { ...state.matrixBlocks, [project.name]: generatedBlocks },
          paymentMatrix: { ...state.paymentMatrix, [project.name]: standardFloorsTemplate }
        }));
      },
      updateProject: (id, updatedData) => {
        const truoc = get().projects.find(p => p.id === id);
        const doiSoBlock = updatedData.numBlocks !== undefined && String(updatedData.numBlocks) !== String(truoc?.numBlocks);
        set((state) => {
          const proj = state.projects.find(p => p.id === id);
          if (!proj) return state;

          const oldName = proj.name;
          const newName = updatedData.name || oldName;

          let newMatrixBlocks = { ...state.matrixBlocks };
          let newPaymentMatrix = { ...state.paymentMatrix };

          if (oldName !== newName) {
            if (newMatrixBlocks[oldName]) {
              newMatrixBlocks[newName] = newMatrixBlocks[oldName];
              delete newMatrixBlocks[oldName];
            }
            if (newPaymentMatrix[oldName]) {
              newPaymentMatrix[newName] = newPaymentMatrix[oldName];
              delete newPaymentMatrix[oldName];
            }
            if (newPaymentMatrix[`${oldName}_team`]) {
              newPaymentMatrix[`${newName}_team`] = newPaymentMatrix[`${oldName}_team`];
              delete newPaymentMatrix[`${oldName}_team`];
            }
            if (newPaymentMatrix[`${oldName}_ipc`]) {
              newPaymentMatrix[`${newName}_ipc`] = newPaymentMatrix[`${oldName}_ipc`];
              delete newPaymentMatrix[`${oldName}_ipc`];
            }
          }

          if (updatedData.numBlocks !== undefined && String(updatedData.numBlocks) !== String(proj.numBlocks)) {
            const count = Math.max(1, parseInt(updatedData.numBlocks, 10) || 1);
            const currentBlocks = newMatrixBlocks[newName] || [];
            const blockLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'];
            
            let updatedBlocks = [...currentBlocks];
            if (count > currentBlocks.length) {
              for (let i = currentBlocks.length; i < count; i++) {
                const letter = blockLetters[i] || (i + 1);
                const isTC = (updatedData.projectType || proj.projectType)?.trim() === 'Thạch cao';
                const template = isTC ? thachCaoBlocksTemplate : standardBlocksTemplate;
                updatedBlocks.push({
                  blockName: `BLOCK ${letter}`,
                  groups: JSON.parse(JSON.stringify(template[0]?.groups || []))
                });
              }
            } else if (count < currentBlocks.length) {
              updatedBlocks = updatedBlocks.slice(0, count);
            }
            newMatrixBlocks[newName] = updatedBlocks;
          }

          return {
            projects: state.projects.map(p => p.id === id ? { ...p, ...updatedData } : p),
            matrixBlocks: newMatrixBlocks,
            paymentMatrix: newPaymentMatrix
          };
        });
        const updatedProj = get().projects.find(p => p.id === id);
        if (updatedProj) {
          // Chỉ ghi lại ma trận khi số block đổi, để không đè dữ liệu cũ lên dữ liệu QSS đang dùng chung.
          if (doiSoBlock) get().syncMatrixDataToSupabase(updatedProj.name);
          const dbData = {
            name: updatedProj.name,
            order_type: updatedProj.projectType,
            sub_contractor_info: updatedProj.subContractorInfo,
            address: updatedProj.address,
            category: updatedProj.category,
            investor: updatedProj.investor,
            receiver: updatedProj.receiver,
            contract_no: updatedProj.contractNo,
            cht: updatedProj.cht
          };
          if (String(id).startsWith('p-')) {
            supabase.from('projects').update(dbData).eq('name', updatedProj.name).then();
          } else {
            supabase.from('projects').update(dbData).eq('id', id).then();
          }
        }
      },
      deleteProject: async (id) => {
        const project = get().projects.find((item) => item.id === id);
        if (!project) return false;

        try {
          // Nhờ ON DELETE CASCADE trong Supabase, ta chỉ cần xóa project, 
          // các bảng liên quan sẽ tự động bị xóa theo.
          if (String(id).startsWith('p-')) {
            const { error } = await supabase.from('projects').delete().eq('name', project.name);
            if (error) throw error;
          } else {
            const { error } = await supabase.from('projects').delete().eq('id', id);
            if (error) throw error;
          }

          set((state) => {
            const paymentMatrix = { ...state.paymentMatrix };
            const matrixBlocks = { ...state.matrixBlocks };
            delete paymentMatrix[project.name];
            delete paymentMatrix[`${project.name}_ipc`];
            delete paymentMatrix[`${project.name}_team`];
            delete matrixBlocks[project.name];

            return {
              projects: state.projects.filter((item) => item.id !== id),
              paymentMatrix,
              matrixBlocks,
              activeProject: (state.activeProject === project.name || state.activeProject?.id === id) ? null : state.activeProject
            };
          });

          return true;
        } catch (error) {
          console.error('Failed to delete project from Supabase:', error);
          return false;
        }
      },

// IPC Actions

// Team Attendance Actions

// Payment Matrix Actions
      

      

      

      
      restoreFromTrash: (projectName, trashId) => { set((state) => {
        const projectTrash = state.trashMatrix[projectName] || [];
        const trashItem = projectTrash.find(t => t.id === trashId);
        if (!trashItem) return state;
        
        const newPaymentMatrix = { ...state.paymentMatrix };
        
        // Helper to merge rows
        const mergeRows = (currentRows, rowsToRestore) => {
           let merged = [...(currentRows || [])];
           (rowsToRestore || []).forEach(row => {
             // If floor already exists, overwrite it? Or replace? Let's just push and sort.
             const exists = merged.some(r => r.floor === row.floor);
             if (!exists) {
                merged.push(row);
             }
           });
           return sortFloors(merged);
        };
        
        newPaymentMatrix[projectName] = mergeRows(state.paymentMatrix[projectName], trashItem.data.base);
        newPaymentMatrix[`${projectName}_team`] = mergeRows(state.paymentMatrix[`${projectName}_team`], trashItem.data.team);
        newPaymentMatrix[`${projectName}_ipc`] = mergeRows(state.paymentMatrix[`${projectName}_ipc`], trashItem.data.ipc);
        
        const newProjectTrash = projectTrash.filter(t => t.id !== trashId);
        
        return {
          paymentMatrix: newPaymentMatrix,
          trashMatrix: { ...state.trashMatrix, [projectName]: newProjectTrash }
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },
      
      permanentlyDeleteFromTrash: (projectName, trashId) => { set((state) => {
        const projectTrash = state.trashMatrix[projectName] || [];
        const newProjectTrash = projectTrash.filter(t => t.id !== trashId);
        return {
          trashMatrix: { ...state.trashMatrix, [projectName]: newProjectTrash }
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },
      
      












      // Supabase sync simulation / loader
      fetchSupabaseData: async () => {
        set({ isLoading: true });
        try {
          // Fetch Users
          const { data: usersData, error: usersError } = await supabase.from('users').select('*');
          if (!usersError && usersData && usersData.length > 0) {
            const currentUsers = get().users;
            const mappedUsers = usersData.map(u => {
              const localUser = currentUsers.find(cu => cu.username === u.username);
              return {
                id: u.id,
              name: u.name,
              username: u.username,
              phone: u.phone,
              role: u.role,
              status: u.status,
              lastLogin: u.last_login,
              ipLogin: u.ip_login,
                ipHistory: u.ip_login ? [u.ip_login] : [],
                signature: u.signature_url,
                allowViewFinancials: u.allow_view_financials,
                password: u.password || (localUser ? localUser.password : undefined)
              };
            });
            
            // Ensure @admin is always available if missing from DB
            const mergedUsers = [...mappedUsers];
            const adminUser = initialUsers.find(u => u.username === '@admin');
            if (adminUser && !mergedUsers.find(mu => mu.username === '@admin')) {
              mergedUsers.push(adminUser);
            }
            set(state => ({
              users: mergedUsers,
              // Lấy lại role mới nhất; tài khoản đã bị xóa hoặc khóa thì đăng xuất.
              currentUser: mergedUsers.find(u => u.username === state.currentUser?.username && u.status !== 'Locked') || null
            }));
          } else if (!usersError && usersData && usersData.length === 0) {
            // Table is empty, auto-seed with initialUsers!
            const usersToInsert = initialUsers.map(u => ({
              name: u.name,
              username: u.username,
              phone: u.phone,
              role: u.role,
              status: u.status,
              last_login: u.lastLogin,
              ip_login: u.ipLogin,
              signature_url: u.signature,
              allow_view_financials: u.allowViewFinancials
            }));
            supabase.from('users').insert(usersToInsert).then(({ error }) => {
              if (error) console.error("Failed to auto-seed users:", error);
              else console.log("Auto-seeded initial users to Supabase");
            });
          }

          // Fetch Projects
          const { data: projectsData, error: projectsError } = await supabase.from('projects').select('*');
          if (!projectsError && projectsData) {
            const mappedProjects = projectsData.map(p => ({
              id: p.id,
              name: p.name,
              projectType: (p.order_type === 'TRỰC TIẾP ORDER' || !p.order_type) ? 'Sơn nước' : p.order_type,
              subContractorCount: p.sub_contractor_count,
              subContractorInfo: p.sub_contractor_info,
              address: p.address,
              category: p.category,
              investor: p.investor,
              receiver: p.receiver,
              contractNo: p.contract_no,
              contractDate: p.contract_date,
              cht: p.cht || [],
              contractValue: p.contract_value,
              addendumValue: p.addendum_value,
              advancePayment: p.advance_payment,
              status: p.status,
              progress: p.progress,
              numBlocks: (p.matrix_blocks?.length || 1).toString()
            }));
            set({ projects: mappedProjects });
            
            const blocks = {};
            const matrix = {};
            const trash = {};
            const notesObj = {};
            projectsData.forEach(p => {
              if (p.notes) notesObj[p.name] = p.notes;
              if (p.matrix_blocks) {
                const sanitizeBlocks = (blks) => {
                  if (!Array.isArray(blks)) return blks;
                  return blks.map(block => {
                    const uniqueGroupsMap = new Map();
                    (block.groups || []).forEach(g => {
                      const name = g.groupName?.trim() || 'UNNAMED';
                      if (uniqueGroupsMap.has(name)) {
                        const existing = uniqueGroupsMap.get(name);
                        existing.items = [...new Set([...existing.items, ...(g.items || [])])];
                      } else {
                        uniqueGroupsMap.set(name, { groupName: name, items: [...(g.items || [])] });
                      }
                    });
                    return { ...block, groups: Array.from(uniqueGroupsMap.values()) };
                  });
                };
                blocks[p.name] = sanitizeBlocks(p.matrix_blocks);
              }
              if (p.matrix_data) {
                if (Array.isArray(p.matrix_data)) {
                  matrix[p.name] = p.matrix_data;
                } else if (typeof p.matrix_data === 'object') {
                  if (p.matrix_data.base) matrix[p.name] = p.matrix_data.base;
                  if (p.matrix_data.ipc) matrix[`${p.name}_ipc`] = p.matrix_data.ipc;
                  if (p.matrix_data.team) matrix[`${p.name}_team`] = p.matrix_data.team;
                  if (p.matrix_data.trash) trash[p.name] = p.matrix_data.trash;
                }
              }
            });
            
            set((state) => ({ 
              matrixBlocks: { ...state.matrixBlocks, ...blocks },
              paymentMatrix: { ...state.paymentMatrix, ...matrix },
              trashMatrix: { ...state.trashMatrix, ...trash },
              projects: state.projects.map(p => ({ ...p, notes: notesObj[p.name] || [] }))
            }));
          }

          // Fetch Material Sheets
          const { data: sheetsData, error: sheetsError } = await supabase.from('material_sheets').select('*');
          if (!sheetsError && sheetsData) {
            const mats = {};
            sheetsData.forEach(s => {
              const localSheet = get().materialSheets?.[s.project_name] || {};
              const rawDinhMuc = s.dinh_muc_map || {};
              const extractedDinhMuc = {};
              const extractedUnit = {};
              const extractedPrice = {};
              
              Object.keys(rawDinhMuc).forEach(k => {
                if (k.endsWith('__unit')) {
                  extractedUnit[k.replace('__unit', '')] = rawDinhMuc[k];
                } else if (k.endsWith('__price')) {
                  extractedPrice[k.replace('__price', '')] = rawDinhMuc[k];
                } else {
                  extractedDinhMuc[k] = rawDinhMuc[k];
                }
              });

              mats[s.project_name] = {
                items: s.items || [],
                rows: s.receive_rows || [],
                exportRows: s.export_rows || [],
                dinhMucMap: { ...(localSheet.dinhMucMap || {}), ...extractedDinhMuc },
                unitMap: { ...(localSheet.unitMap || {}), ...(s.unit_map || {}), ...extractedUnit },
                priceMap: { ...(localSheet.priceMap || {}), ...extractedPrice },
                ipcMap: { ...(localSheet.ipcMap || {}), ...(s.ipc_map || {}) }
              };
            });
            set((state) => ({
              materialSheets: { ...state.materialSheets, ...mats },
              materialsLoaded: true
            }));
          }

          // Fetch Material Orders
          const { data: orderData, error: orderError } = await supabase.from('material_orders').select('*');
          if (!orderError && Array.isArray(orderData)) {
            const mappedOrders = orderData.map(o => ({
              id: o.id,
              projectName: o.project_name,
              name: o.name,
              status: o.status,
              date: o.date,
              quantities: o.quantities || {},
              note: o.note || '',
              receiver: o.receiver || '',
              createdById: o.created_by_id,
              createdAt: o.created_at
            }));
            set({ materialOrders: mappedOrders });
          }
        } catch (err) {
          console.log('Using local mock state (Supabase fallback active):', err);
        } finally {
          set({ isLoading: false });
        }
      },


      syncMatrixDataToSupabase: (projectName) => {
        if (matrixSyncTimeouts[projectName]) {
          clearTimeout(matrixSyncTimeouts[projectName]);
        }

        matrixSyncTimeouts[projectName] = setTimeout(async () => {
          const state = get();
          const project = state.projects.find(p => p.name === projectName);
          if (!project) return;
          
          const isTC = state.projects?.find(p => p.name?.trim() === projectName?.trim())?.projectType?.trim() === 'Thạch cao';
          const fallback = isTC ? thachCaoBlocksTemplate : standardBlocksTemplate;
          const blocks = (state.matrixBlocks[projectName] && state.matrixBlocks[projectName].length > 0) ? state.matrixBlocks[projectName] : fallback;
          

          const matrixDataObj = {
            base: state.paymentMatrix[projectName] || [],
            ipc: state.paymentMatrix[`${projectName}_ipc`] || [],
            team: state.paymentMatrix[`${projectName}_team`] || [],
            trash: state.trashMatrix[projectName] || []
          };
          
          try {
            // Đối với các project mock (có id bắt đầu bằng 'p-'), ta phải update theo name vì id trong DB không khớp
            if (String(project.id).startsWith('p-')) {
              const { error } = await supabase
                .from('projects')
                .update({ 
                  matrix_blocks: blocks, 
                  matrix_data: matrixDataObj 
                })
                .eq('name', project.name);
              if (error) console.error('Failed to sync matrix to Supabase (by name):', error);
            } else {
              const { error } = await supabase
                .from('projects')
                .update({ 
                  matrix_blocks: blocks, 
                  matrix_data: matrixDataObj 
                })
                .eq('id', project.id);
              if (error) console.error('Failed to sync matrix to Supabase (by id):', error);
            }
          } catch (err) {
            console.error('Supabase sync error:', err);
          }
        }, 3000); // 3 seconds debounce
      },



    }),
    {
      name: 'qss-pro-storage-v2',
      storage: createJSONStorage(() => ({
        getItem: (name) => {
          try {
            if (typeof window === 'undefined') return null;
            return localStorage.getItem(name);
          } catch (e) {
            console.warn('localStorage.getItem error:', e);
            return null;
          }
        },
        setItem: (name, value) => {
          try {
            if (typeof window !== 'undefined') {
              localStorage.setItem(name, value);
            }
          } catch (e) {
            console.warn('localStorage.setItem error (QuotaExceeded/Blocked):', e);
          }
        },
        removeItem: (name) => {
          try {
            if (typeof window !== 'undefined') {
              localStorage.removeItem(name);
            }
          } catch (e) {
            console.warn('localStorage.removeItem error:', e);
          }
        },
      })),
            partialize: (state) => {
        const {
          currentUser,
          activeTab,
          selectedProject
        } = state;
        return { currentUser, activeTab, selectedProject };
      },
      // An empty project list is valid. Do not re-add mock projects after users
      // intentionally delete every project and refresh the browser.
      onRehydrateStorage: () => () => {}
    }
  )
);

export const useAllowedProjects = () => {
  const projects = useStore((state) => state.projects).filter((p) => !CONG_TRINH_AN.includes(p.name));
  const currentUser = useStore((state) => state.currentUser);
  
  if (!currentUser) return projects;
  
  if (laAdmin(currentUser)) return projects;
  
  const uName = (currentUser.name || '').trim().toLowerCase();
  return projects.filter(p => {
    const chtList = (Array.isArray(p.cht) ? p.cht : (p.cht ? [p.cht] : [])).map(s => (s || '').toString().trim().toLowerCase());
    const gsList = (Array.isArray(p.gs) ? p.gs : (p.gs ? [p.gs] : [])).map(s => (s || '').toString().trim().toLowerCase());
    const gshtList = (Array.isArray(p.gsht) ? p.gsht : (p.gsht ? [p.gsht] : [])).map(s => (s || '').toString().trim().toLowerCase());
    return chtList.includes(uName) || gsList.includes(uName) || gshtList.includes(uName);
  });
};
