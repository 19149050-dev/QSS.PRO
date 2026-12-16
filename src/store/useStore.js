import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { initialUsers, initialProjects, initialTeams, initialIPCs, initialMaterials, initialPaymentMatrix, defaultMatrixBlocks, standardBlocksTemplate, thachCaoBlocksTemplate, initialEquipments } from '@/lib/mockData';
import { supabase } from '@/lib/supabase';

let matrixSyncTimeouts = {};
let materialSyncTimeouts = {};
let attendanceSyncTimeouts = {};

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

const standardBlocksTemplateLocal = standardBlocksTemplate;
const standardFloorsTemplate = [];

const defaultMatrixBlocksLocal = defaultMatrixBlocks;

export const useStore = create(
  persist(
    (set, get) => ({
      users: [],
      projects: [],
      teams: [],
      ipcs: [],
      materials: [],
      equipments: [],
      materialSheets: {},
      
      bhldSheets: {},
      setBhldSheets: (sheets) => set({ bhldSheets: sheets }),
      setBhldSheet: (projectName, sheetData) => {
        set((state) => ({
          bhldSheets: {
            ...state.bhldSheets,
            [projectName]: sheetData
          }
        }));
        get().syncBhldSheetToSupabase(projectName);
      },
      addBhldRow: (projectName, dateStr = '') => {
        set((state) => {
          const current = state.bhldSheets[projectName] || { rows: [] };
          const newRow = {
            id: 'bhld-row-' + Date.now(),
            date: dateStr || '',
            bhld: {}
          };
          const nextRows = [...(current.rows || []), newRow];
          const nextSheet = { ...current, rows: nextRows };
          return {
            bhldSheets: {
              ...state.bhldSheets,
              [projectName]: nextSheet
            }
          };
        });
        get().syncBhldSheetToSupabase(projectName);
      },
      updateBhldRowField: (projectName, rowId, field, value) => {
        set((state) => {
          const current = state.bhldSheets[projectName] || { rows: [] };
          const nextRows = (current.rows || []).map(row => {
            if (row.id !== rowId) return row;
            return { ...row, [field]: value };
          });
          const nextSheet = { ...current, rows: nextRows };
          return {
            bhldSheets: {
              ...state.bhldSheets,
              [projectName]: nextSheet
            }
          };
        });
        get().syncBhldSheetToSupabase(projectName);
      },
      deleteBhldRow: (projectName, rowId) => {
        set((state) => {
          const current = state.bhldSheets[projectName] || { rows: [] };
          const nextRows = (current.rows || []).filter(row => row.id !== rowId);
          const nextSheet = { ...current, rows: nextRows };
          return {
            bhldSheets: {
              ...state.bhldSheets,
              [projectName]: nextSheet
            }
          };
        });
        get().syncBhldSheetToSupabase(projectName);
      },
      updateBhldCellNew: (projectName, rowId, teamKey, field, value) => {
        set((state) => {
          const current = state.bhldSheets[projectName] || { rows: [] };
          const nextRows = (current.rows || []).map(row => {
            if (row.id !== rowId) return row;
            const newBhld = { ...(row.bhld || {}) };
            const teamBhld = { ...(newBhld[teamKey] || { aoGS: '', aoCN: '', khac: '' }) };
            teamBhld[field] = value;
            newBhld[teamKey] = teamBhld;
            return { ...row, bhld: newBhld };
          });
          const nextSheet = { ...current, rows: nextRows };
          return {
            bhldSheets: {
              ...state.bhldSheets,
              [projectName]: nextSheet
            }
          };
        });
        get().syncBhldSheetToSupabase(projectName);
      },
      setBhldColumns: (projectName, columns) => {
        set((state) => {
          const current = state.bhldSheets[projectName] || { rows: [] };
          const nextSheet = {
            ...current,
            columns,
            customTeams: columns
          };
          return {
            bhldSheets: {
              ...state.bhldSheets,
              [projectName]: nextSheet
            }
          };
        });
        get().syncBhldSheetToSupabase(projectName);
      },
      updateBhldRowTeamValues: (projectName, rowId, teamKey, valuesObj) => {
        set((state) => {
          const current = state.bhldSheets[projectName] || { rows: [] };
          const nextRows = (current.rows || []).map(row => {
            if (row.id !== rowId) return row;
            const newBhld = { ...(row.bhld || {}) };
            const teamBhld = { ...(newBhld[teamKey] || {}) };
            Object.assign(teamBhld, valuesObj);
            newBhld[teamKey] = teamBhld;
            return { ...row, bhld: newBhld };
          });
          const nextSheet = { ...current, rows: nextRows };
          return {
            bhldSheets: {
              ...state.bhldSheets,
              [projectName]: nextSheet
            }
          };
        });
        get().syncBhldSheetToSupabase(projectName);
      },
      syncBhldSheetToSupabase: async (projectName) => {
        const { bhldSheets } = get();
        if (!supabase) return;
        const sheet = bhldSheets[projectName];
        if (!sheet) return;
        try {
          const { data, error } = await supabase
            .from('bhld_sheets')
            .select('id')
            .eq('project_name', projectName)
            .maybeSingle();

          if (error) {
            console.error('Error fetching bhld_sheet:', error);
            return;
          }
          const customTeamsData = sheet.columns || sheet.customTeams || [];
          if (data) {
            await supabase.from('bhld_sheets').update({
              rows: sheet.rows || [],
              custom_teams: customTeamsData,
              inactive_teams: sheet.inactiveTeams || [],
              updated_at: new Date().toISOString()
            }).eq('project_name', projectName);
          } else {
            await supabase.from('bhld_sheets').insert({
              project_name: projectName,
              rows: sheet.rows || [],
              custom_teams: customTeamsData,
              inactive_teams: sheet.inactiveTeams || []
            });
          }
        } catch (err) {
          console.error('Catch error syncBhldSheet:', err);
        }
      },
inHouseSheets: {},
      setInHouseSheet: (projectName, sheetData) => {
        set((state) => ({
          inHouseSheets: {
            ...state.inHouseSheets,
            [projectName]: sheetData
          }
        }));
        // Mock sync, wait for DB table if needed
        get().syncInHouseSheetToSupabase && get().syncInHouseSheetToSupabase(projectName);
      },
      addInHouseRow: (projectName, workerName = '') => {
        set((state) => {
          const current = state.inHouseSheets[projectName] || { rows: [] };
          const newRow = {
            id: 'inhouse-' + Date.now(),
            workerName,
            unitPrice: 0,
            days: { 1: '', 2: '', 3: '', 4: '', 5: '', 6: '', 7: '' } // 1-7 for Mon-Sun
          };
          return {
            inHouseSheets: {
              ...state.inHouseSheets,
              [projectName]: { ...current, rows: [...(current.rows || []), newRow] }
            }
          };
        });
        get().syncInHouseSheetToSupabase && get().syncInHouseSheetToSupabase(projectName);
      },
      updateInHouseRow: (projectName, rowId, field, value) => {
        set((state) => {
          const current = state.inHouseSheets[projectName] || { rows: [] };
          const nextRows = (current.rows || []).map(row => {
            if (row.id !== rowId) return row;
            return { ...row, [field]: value };
          });
          return {
            inHouseSheets: {
              ...state.inHouseSheets,
              [projectName]: { ...current, rows: nextRows }
            }
          };
        });
        get().syncInHouseSheetToSupabase && get().syncInHouseSheetToSupabase(projectName);
      },
      updateInHouseDay: (projectName, rowId, dayIndex, value) => {
        set((state) => {
          const current = state.inHouseSheets[projectName] || { rows: [] };
          const nextRows = (current.rows || []).map(row => {
            if (row.id !== rowId) return row;
            return { ...row, days: { ...(row.days || {}), [dayIndex]: value } };
          });
          return {
            inHouseSheets: {
              ...state.inHouseSheets,
              [projectName]: { ...current, rows: nextRows }
            }
          };
        });
        get().syncInHouseSheetToSupabase && get().syncInHouseSheetToSupabase(projectName);
      },
      deleteInHouseRow: (projectName, rowId) => {
        set((state) => {
          const current = state.inHouseSheets[projectName] || { rows: [] };
          const nextRows = (current.rows || []).filter(row => row.id !== rowId);
          return {
            inHouseSheets: {
              ...state.inHouseSheets,
              [projectName]: { ...current, rows: nextRows }
            }
          };
        });
        get().syncInHouseSheetToSupabase && get().syncInHouseSheetToSupabase(projectName);
      },
      syncInHouseSheetToSupabase: async (projectName) => {
        const state = get();
        const sheet = state.inHouseSheets[projectName] || { rows: [] };
        try {
          const payload = {
            project_name: projectName,
            rows: sheet.rows || [],
            updated_at: new Date().toISOString()
          };
          
          const { data: existing } = await supabase.from('in_house_sheets').select('id').eq('project_name', projectName).maybeSingle();
          if (existing) {
            await supabase.from('in_house_sheets').update(payload).eq('project_name', projectName);
          } else {
            await supabase.from('in_house_sheets').insert([payload]);
          }
        } catch (err) {
          // Fall back gracefully if table does not exist
        }
      },
      attendanceSheets: {},
      projectNotes: {},
      materialOrders: [],
      paymentMatrix: initialPaymentMatrix,
      trashMatrix: {},
      matrixBlocks: defaultMatrixBlocksLocal,
      checklists: [],
      shopDrawings: [],
      matrixFilterBlock: {},
      matrixFilterGroup: {},
      matrixFilterBatch: {},
      setMatrixFilter: (projectName, block, group, batch = 'ALL') => set((state) => ({
        matrixFilterBlock: { ...state.matrixFilterBlock, [projectName]: block },
        matrixFilterGroup: { ...state.matrixFilterGroup, [projectName]: group },
        matrixFilterBatch: { ...state.matrixFilterBatch, [projectName]: batch }
      })),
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
      ipcSelections: {}, // stores selected cells for IPC: { "projectName_period": { "floor_category": true/false } }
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
      toggleIpcSelection: (projectName, period, floor, category) => set((state) => {
        const key = `${projectName}_${period}`;
        const currentSelections = state.ipcSelections[key] || {};
        const cellKey = `${floor}___${category}`;
        return {
          ipcSelections: {
            ...state.ipcSelections,
            [key]: {
              ...currentSelections,
              [cellKey]: !currentSelections[cellKey]
            }
          }
        };
      }),
      clearIpcSelections: (projectName, period) => set((state) => {
        const key = `${projectName}_${period}`;
        const newSelections = { ...state.ipcSelections };
        delete newSelections[key];
        return { ipcSelections: newSelections };
      }),
      updateProjectNote: (projectName, note) => {
        set((state) => ({
          projectNotes: {
            ...state.projectNotes,
            [projectName]: note
          }
        }));
        get().syncProjectNotesToSupabase(projectName);
      },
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
    },      // User Actions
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
          allow_view_ipc_thuc: user.allowViewIpcThuc || false,
          password: user.password
        };
        try {
          await supabase.from('users').insert([dbUser]);
        } catch (error) {
          console.error("Failed to add user to Supabase:", error);
        }
      },
      addChecklistItem: async (item) => {
        const tempId = `chk-${Date.now()}`;
        const newItem = { id: tempId, task_name: item.taskName, project_name: item.projectName || '', assignee: item.assignee || '', priority: item.priority || 'Bình thường', deadline: item.deadline || null, status: item.status || '0%', note: item.note || '' };
        set((state) => ({ checklists: [...state.checklists, newItem] }));
        try {
          const { data, error } = await supabase.from('checklists').insert([{
            task_name: item.taskName,
            project_name: item.projectName || '',
            assignee: item.assignee || '',
            priority: item.priority || 'Bình thường',
            deadline: item.deadline || null,
            status: item.status || '0%',
            note: item.note || ''
          }]).select();
          if (!error && data && data.length > 0) {
            set((state) => ({ checklists: state.checklists.map(c => c.id === tempId ? data[0] : c) }));
          }
        } catch (err) { console.error('Add checklist error:', err); }
      },
      updateChecklistItem: async (id, updatedData) => {
        set((state) => ({ checklists: state.checklists.map(c => c.id === id ? { ...c, ...updatedData } : c) }));
        if (!String(id).startsWith('chk-')) {
          try {
            await supabase.from('checklists').update(updatedData).eq('id', id);
          } catch (err) { console.error('Update checklist error:', err); }
        }
      },
      deleteChecklistItem: async (id) => {
        set((state) => ({ checklists: state.checklists.filter(c => c.id !== id) }));
        if (!String(id).startsWith('chk-')) {
          try {
            await supabase.from('checklists').delete().eq('id', id);
          } catch (err) { console.error('Delete checklist error:', err); }
        }
      },
      addShopDrawing: async (item) => {
        const tempId = `shop-${Date.now()}`;
        const newItem = { 
          id: tempId, 
          drawing_name: item.drawingName, 
          drawing_type: item.drawingType || 'Căn hộ',
          project_name: item.projectName || '', 
          approval_date: item.approvalDate || null, 
          code: item.code || '', 
          status: item.status || 'Đã duyệt', 
          note: item.note || '' 
        };
        set((state) => ({ shopDrawings: [...state.shopDrawings, newItem] }));
        try {
          const payload = {
            drawing_name: item.drawingName,
            drawing_type: item.drawingType || 'Căn hộ',
            project_name: item.projectName || '',
            approval_date: item.approvalDate || null,
            code: item.code || '',
            status: item.status || 'Đã duyệt',
            note: item.note || ''
          };
          let { data, error } = await supabase.from('shop_drawings').insert([payload]).select();
          if (error && (error.message?.includes('drawing_type') || error.code === 'PGRST204')) {
            delete payload.drawing_type;
            const res = await supabase.from('shop_drawings').insert([payload]).select();
            data = res.data;
            error = res.error;
          }
          if (!error && data && data.length > 0) {
            set((state) => ({ shopDrawings: state.shopDrawings.map(s => s.id === tempId ? { ...s, ...data[0] } : s) }));
          }
        } catch (err) { console.error('Add shop drawing error:', err); }
      },
      updateShopDrawing: async (id, updatedData) => {
        set((state) => ({ shopDrawings: state.shopDrawings.map(s => s.id === id ? { ...s, ...updatedData } : s) }));
        if (!String(id).startsWith('shop-')) {
          try {
            let { error } = await supabase.from('shop_drawings').update(updatedData).eq('id', id);
            if (error && (error.message?.includes('drawing_type') || error.code === 'PGRST204')) {
              const fallback = { ...updatedData };
              delete fallback.drawing_type;
              if (Object.keys(fallback).length > 0) {
                await supabase.from('shop_drawings').update(fallback).eq('id', id);
              }
            }
          } catch (err) { console.error('Update shop drawing error:', err); }
        }
      },
      deleteShopDrawing: async (id) => {
        set((state) => ({ shopDrawings: state.shopDrawings.filter(s => s.id !== id) }));
        if (!String(id).startsWith('shop-')) {
          try {
            await supabase.from('shop_drawings').delete().eq('id', id);
          } catch (err) { console.error('Delete shop drawing error:', err); }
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
             if (updatedData.allowViewIpcThuc !== undefined) dbData.allow_view_ipc_thuc = updatedData.allowViewIpcThuc;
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
      setUserQcAccess: async (id, allowed) => {
        const user = get().users.find(u => u.id === id);
        if (!user) return;
        const projectName = '__QSS_USER_PERMISSIONS__';
        const { data: saved, error: readError } = await supabase.from('qc_sheets')
          .select('data').eq('project_name', projectName).eq('kind', 'settings').maybeSingle();
        if (readError) {
          console.error('Không đọc được quyền QC:', readError);
          get().openGlobalAlert('Không thể cập nhật quyền xem hồ sơ QC.', 'Lỗi');
          return;
        }
        const access = { ...(saved?.data?.qcAccess || {}), [user.username]: allowed };
        const { error } = await supabase.from('qc_sheets').upsert({
          project_name: projectName, kind: 'settings',
          data: { ...(saved?.data || {}), qcAccess: access }, updated_at: new Date().toISOString()
        }, { onConflict: 'project_name,kind' });
        if (error) {
          console.error('Không lưu được quyền QC:', error);
          get().openGlobalAlert('Không thể cập nhật quyền xem hồ sơ QC.', 'Lỗi');
          return;
        }
        set(state => ({
          users: state.users.map(u => u.id === id ? { ...u, allowViewQc: allowed } : u),
          currentUser: state.currentUser?.username === user.username
            ? { ...state.currentUser, allowViewQc: allowed } : state.currentUser
        }));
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
      toggleUserLock: (id) => set((state) => ({
        users: state.users.map(u => u.id === id ? { ...u, status: u.status === 'Active' ? 'Locked' : 'Active' } : u)
      })),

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
          get().syncMatrixDataToSupabase(updatedProj.name);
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
      updateProjectBlocks: (projectName, newBlocks) => { set((state) => ({
        matrixBlocks: { ...state.matrixBlocks, [projectName]: newBlocks }
      }));
        get().syncMatrixDataToSupabase(projectName);
      },
      deleteProject: async (id) => {
        const project = get().projects.find((item) => item.id === id);
        if (!project) return false;

        try {
          // Nhờ ON DELETE CASCADE trong Supabase, ta chỉ cần xóa project, 
          // các bảng liên quan (teams, ipcs, materials, payment_matrix) sẽ tự động bị xóa theo.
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
              teams: state.teams.map((team) => {
                const updatedTeam = { ...team };
                if (Array.isArray(updatedTeam.projects)) {
                  updatedTeam.projects = updatedTeam.projects.filter(p => p !== project.name);
                }
                if (updatedTeam.projectName === project.name) {
                  updatedTeam.projectName = (updatedTeam.projects && updatedTeam.projects.length > 0) ? updatedTeam.projects[0] : '';
                }
                return updatedTeam;
              }).filter(team => team.projectName || (team.projects && team.projects.length > 0)),
              ipcs: state.ipcs.filter((ipc) => ipc.projectId !== id && ipc.projectName !== project.name),
              materials: state.materials.filter((material) => material.projectId !== id && material.projectName !== project.name),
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

      // Team Actions
      addTeam: async (team) => {
        const projNameStr = Array.isArray(team.projects) && team.projects.length > 0 
          ? team.projects.join(', ') 
          : (team.projectName || '');
        const teamData = {
          project_id: team.projectId,
          project_name: projNameStr,
          team_name: team.teamName,
          team_type: team.teamType || "Thầu phụ",
          leader_name: team.leaderName,
          phone: team.phone,
          trade_type: team.tradeType,
          worker_count: team.workerCount,
          contract_value: team.contractValue || 0,
          paid_amount: 0,
          retention_amount: team.retentionAmount || 0,
          remaining_amount: team.contractValue || 0,
          status: 'Đang thi công'
        };
        const { data, error } = await supabase.from('teams').insert([teamData]).select('*').single();
        if (error || !data) {
          console.error("Failed to insert team:", error);
          set((state) => ({
            teams: [{ id: `t-${Date.now()}`, paidAmount: 0, remainingAmount: team.contractValue || 0, status: 'Đang thi công', ...team }, ...state.teams]
          }));
          return;
        }
        const rawProjects = data.project_name ? data.project_name.split(',').map(s => s.trim()).filter(Boolean) : [];
        const newTeam = {
          id: data.id,
          projectId: data.project_id,
          projectName: data.project_name,
          projects: rawProjects.length > 0 ? rawProjects : (data.project_name ? [data.project_name] : []),
          teamName: data.team_name,
          leaderName: data.leader_name,
          phone: data.phone,
          teamType: data.team_type || "Thầu phụ",
          tradeType: data.trade_type,
          workerCount: data.worker_count,
          contractValue: data.contract_value,
          paidAmount: data.paid_amount,
          retentionAmount: data.retention_amount,
          remainingAmount: data.remaining_amount,
          status: data.status
        };
        set((state) => ({ teams: [newTeam, ...state.teams] }));
      },
      updateTeam: async (id, updatedData) => {
        console.log('updateTeam called with:', id, updatedData);
        const oldTeam = get().teams.find(t => t.id === id);
        
        let finalProjects = updatedData.projects;
        let finalProjectName = updatedData.projectName;

        if (finalProjects && Array.isArray(finalProjects)) {
          finalProjects = Array.from(new Set(finalProjects.flatMap(p => typeof p === 'string' ? p.split(',') : p).map(s => s.trim()).filter(Boolean)));
          finalProjectName = finalProjects.join(', ');
        } else if (finalProjectName && !finalProjects) {
          finalProjects = finalProjectName.split(',').map(s => s.trim()).filter(Boolean);
        }

        const dataToSave = {
          ...updatedData,
          ...(finalProjects ? { projects: finalProjects } : {}),
          ...(finalProjectName ? { projectName: finalProjectName } : {})
        };

        set((state) => ({
          teams: state.teams.map(t => t.id === id ? { ...t, ...dataToSave } : t)
        }));

        const dbData = {};
        if (finalProjects !== undefined || finalProjectName !== undefined) {
          dbData.project_name = finalProjectName || (Array.isArray(finalProjects) ? finalProjects.join(', ') : '');
        }
        if (updatedData.teamName !== undefined) dbData.team_name = updatedData.teamName;
        if (updatedData.leaderName !== undefined) dbData.leader_name = updatedData.leaderName;
        if (updatedData.phone !== undefined) dbData.phone = updatedData.phone;
        if (updatedData.teamType !== undefined) dbData.team_type = updatedData.teamType;
        if (updatedData.tradeType !== undefined) dbData.trade_type = updatedData.tradeType;
        const ensureNum = (val) => val === "" || val === null || val === undefined || isNaN(Number(val)) ? 0 : Number(val);
        if (updatedData.workerCount !== undefined) dbData.worker_count = ensureNum(updatedData.workerCount);
        if (updatedData.contractValue !== undefined) dbData.contract_value = ensureNum(updatedData.contractValue);
        if (updatedData.paidAmount !== undefined) dbData.paid_amount = ensureNum(updatedData.paidAmount);
        if (updatedData.retentionAmount !== undefined) dbData.retention_amount = ensureNum(updatedData.retentionAmount);
        if (updatedData.remainingAmount !== undefined) dbData.remaining_amount = ensureNum(updatedData.remainingAmount);
        if (updatedData.status !== undefined) dbData.status = updatedData.status;

        try {
          if (id && !String(id).startsWith('t-')) {
            const { error } = await supabase.from('teams').update(dbData).eq('id', id);
            if (error) { console.error("Failed to update team by id:", error); get().openGlobalAlert("Lỗi lưu Supabase: " + error.message); }
          } else {
            const searchTeamName = oldTeam?.teamName || updatedData.teamName;
            if (searchTeamName) {
              const { data: existing } = await supabase.from('teams').select('id').eq('team_name', searchTeamName);
              if (existing && existing.length > 0) {
                await supabase.from('teams').update(dbData).eq('team_name', searchTeamName);
              } else {
                await supabase.from('teams').insert([{
                  project_name: dbData.project_name || '',
                  team_name: searchTeamName,
                  leader_name: updatedData.leaderName || oldTeam?.leaderName || '',
                  phone: updatedData.phone || oldTeam?.phone || '',
                  trade_type: updatedData.tradeType || oldTeam?.tradeType || '',
                  worker_count: updatedData.workerCount || oldTeam?.workerCount || 10,
                  contract_value: updatedData.contractValue || oldTeam?.contractValue || 0,
                  paid_amount: updatedData.paidAmount || oldTeam?.paidAmount || 0,
                  retention_amount: updatedData.retentionAmount || oldTeam?.retentionAmount || 0,
                  remaining_amount: updatedData.remainingAmount || oldTeam?.remainingAmount || 0,
                  status: updatedData.status || oldTeam?.status || 'Đang thi công'
                }]);
              }
            }
          }
        } catch (error) {
          console.error("Failed to sync team update to Supabase:", error);
        }
      },
      deleteTeam: async (id) => {
        const teamToDelete = get().teams.find(t => t.id === id);
        set((state) => ({
          teams: state.teams.filter(t => t.id !== id)
        }));
        try {
          if (id && !String(id).startsWith('t-')) {
            await supabase.from('teams').delete().eq('id', id);
          } else if (teamToDelete?.teamName) {
            await supabase.from('teams').delete().eq('team_name', teamToDelete.teamName);
          }
        } catch (err) {
          console.error("Failed to delete team in Supabase:", err);
        }
      },
      addTeamMember: (teamId, member) => {
        set((state) => ({
          teams: state.teams.map(t => {
            if (t.id === teamId) {
              const newMember = { ...member, id: `m-${Date.now()}` };
              return { ...t, members: [...(t.members || []), newMember] };
            }
            return t;
          })
        }));
        const targetTeam = get().teams.find(t => t.id === teamId);
        if (targetTeam && !String(teamId).startsWith('t-')) {
          supabase.from('teams').update({ members: targetTeam.members }).eq('id', teamId).then();
        }
      },
      addTeamMembersBatch: (teamId, membersArray) => {
        if (!membersArray || membersArray.length === 0) return;
        const newMembersWithIds = membersArray.map((m, idx) => ({
          ...m,
          id: m.id || `m-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 5)}`
        }));
        set((state) => ({
          teams: state.teams.map(t => {
            if (t.id === teamId) {
              return { ...t, members: [...(t.members || []), ...newMembersWithIds] };
            }
            return t;
          })
        }));
        const targetTeam = get().teams.find(t => t.id === teamId);
        if (targetTeam && !String(teamId).startsWith('t-')) {
          supabase.from('teams').update({ members: targetTeam.members }).eq('id', teamId).then();
        }
      },
      updateTeamMember: (teamId, memberId, updatedData) => {
        set((state) => ({
          teams: state.teams.map(t => {
            if (t.id === teamId && t.members) {
              return {
                ...t,
                members: t.members.map(m => m.id === memberId ? { ...m, ...updatedData } : m)
              };
            }
            return t;
          })
        }));
        const targetTeam = get().teams.find(t => t.id === teamId);
        if (targetTeam && !String(teamId).startsWith('t-')) {
          supabase.from('teams').update({ members: targetTeam.members }).eq('id', teamId).then();
        }
      },
      deleteTeamMember: (teamId, memberId) => {
        set((state) => ({
          teams: state.teams.map(t => {
            if (t.id === teamId && t.members) {
              return {
                ...t,
                members: t.members.filter(m => m.id !== memberId)
              };
            }
            return t;
          })
        }));
        const targetTeam = get().teams.find(t => t.id === teamId);
        if (targetTeam && !String(teamId).startsWith('t-')) {
          supabase.from('teams').update({ members: targetTeam.members }).eq('id', teamId).then();
        }
      },

      // IPC Actions
      addIPC: async (ipc) => {
        const ipcData = {
          type: ipc.type,
          project_id: ipc.projectId,
          project_name: ipc.projectName,
          team_id: ipc.teamId,
          team_name: ipc.teamName,
          period: ipc.period,
          submit_date: new Date().toISOString().split('T')[0],
          approval_date: ipc.approvalDate,
          proposed_amount: ipc.proposedAmount,
          approved_amount: ipc.approvedAmount,
          advance_deduction: ipc.advanceDeduction,
          retention_rate: ipc.retentionRate,
          retention_amount: ipc.retentionAmount,
          net_payable: ipc.netPayable,
          status: 'Đang chờ duyệt',
          notes: ipc.notes
        };
        const { data, error } = await supabase.from('ipcs').insert([ipcData]).select('*').single();
        if (error || !data) {
          console.error("Failed to insert ipc:", error);
          const newIpc = {
            id: `ipc-${ipc.type.toLowerCase()}-${Date.now()}`,
            submitDate: new Date().toISOString().split('T')[0],
            status: 'Đang chờ duyệt',
            ...ipc
          };
          set((state) => ({ ipcs: [newIpc, ...state.ipcs] }));
          return;
        }
        const newDbIpc = {
          id: data.id,
          type: data.type,
          projectId: data.project_id,
          projectName: data.project_name,
          teamId: data.team_id,
          teamName: data.team_name,
          period: data.period,
          submitDate: data.submit_date,
          approvalDate: data.approval_date,
          proposedAmount: data.proposed_amount,
          approvedAmount: data.approved_amount,
          advanceDeduction: data.advance_deduction,
          retentionRate: data.retention_rate,
          retentionAmount: data.retention_amount,
          netPayable: data.net_payable,
          status: data.status,
          notes: data.notes
        };
        set((state) => ({ ipcs: [newDbIpc, ...state.ipcs] }));
      },
      updateIPCStatus: async (id, status) => {
        set((state) => ({
          ipcs: state.ipcs.map(ipc => ipc.id === id ? { ...ipc, status } : ipc)
        }));
        if (id && !String(id).startsWith('ipc-')) {
          await supabase.from('ipcs').update({ status }).eq('id', id);
        }
      },

      // Material Actions
      addMaterial: async (mat) => {
        const matData = {
          project_id: mat.projectId,
          project_name: mat.projectName,
          code: mat.code,
          name: mat.name,
          unit: mat.unit,
          unit_price: mat.unitPrice,
          quantity_plan: mat.quantityPlan,
          quantity_actual: mat.quantityActual,
          supplier: mat.supplier,
          status: 'Bình thường'
        };
        const { data, error } = await supabase.from('materials').insert([matData]).select('*').single();
        if (error || !data) {
          console.error("Failed to insert material:", error);
          set((state) => ({
            materials: [{ id: `m-${Date.now()}`, status: 'Bình thường', ...mat }, ...state.materials]
          }));
          return;
        }
        const newMat = {
          id: data.id,
          projectId: data.project_id,
          projectName: data.project_name,
          code: data.code,
          name: data.name,
          unit: data.unit,
          unitPrice: data.unit_price,
          quantityPlan: data.quantity_plan,
          quantityActual: data.quantity_actual,
          supplier: data.supplier,
          status: data.status
        };
        set((state) => ({ materials: [newMat, ...state.materials] }));
      },
      getMaterialSheet: (projectName) => {
        const state = get();
        return state.materialSheets[projectName] || { items: [], rows: [], exportRows: [], dinhMucMap: {}, unitMap: {}, priceMap: {}, ipcMap: {} };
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
      resetMaterialSheet: (projectName) => set((state) => {
        const current = state.materialSheets[projectName] || {};
        return {
          materialSheets: {
            ...state.materialSheets,
            [projectName]: { ...current, items: [], rows: [], exportRows: [], dinhMucMap: {}, unitMap: {}, ipcMap: {} }
          }
        };
      }),
      addMaterialColumn: (projectName, name) => set((state) => {
        if (!name) return state;
        const current = state.materialSheets[projectName] || { items: [], rows: [], exportRows: [] };
        const exists = current.items.some((item) => item.name.trim().toLowerCase() === name.trim().toLowerCase());
        if (exists) return state;
        const newItem = { id: `mat-${Date.now()}`, name: name.trim() };
        return {
          materialSheets: {
            ...state.materialSheets,
            [projectName]: {
              ...current,
              items: [...current.items, newItem],
              rows: (current.rows || []).map((row) => ({
                ...row,
                values: {
                  ...(row.values || {}),
                  [newItem.id]: { order: '', received: '' }
                }
              })),
              exportRows: (current.exportRows || []).map((row) => ({
                ...row,
                values: {
                  ...(row.values || {}),
                  [newItem.id]: { order: '', received: '' }
                }
              }))
            }
          }
        };
      }),
      updateMaterialColumn: (projectName, columnId, name) => set((state) => {
        const current = state.materialSheets[projectName];
        if (!current) return state;
        return {
          materialSheets: {
            ...state.materialSheets,
            [projectName]: {
              ...current,
              items: current.items.map((item) => (item.id === columnId ? { ...item, name } : item))
            }
          }
        };
      }),
      deleteMaterialColumn: (projectName, columnId) => set((state) => {
        const current = state.materialSheets[projectName];
        if (!current) return state;
        
        const deleteValue = (rows) => (rows || []).map((row) => {
          const nextValues = { ...(row.values || {}) };
          delete nextValues[columnId];
          return { ...row, values: nextValues };
        });

        return {
          materialSheets: {
            ...state.materialSheets,
            [projectName]: {
              ...current,
              items: current.items.filter((item) => item.id !== columnId),
              rows: deleteValue(current.rows),
              exportRows: deleteValue(current.exportRows)
            }
          }
        };
      }),
      addMaterialRow: (projectName, row = {}, isExport = false) => set((state) => {
        const current = state.materialSheets[projectName] || { items: [], rows: [], exportRows: [] };
        const values = {};
        current.items.forEach((item) => {
          values[item.id] = { order: '', received: '' };
        });
        
        if (isExport) {
          return {
            materialSheets: {
              ...state.materialSheets,
              [projectName]: {
                ...current,
                exportRows: [...(current.exportRows || []), { id: `export-row-${Date.now()}`, floor: '', values, ...row }]
              }
            }
          };
        }

        return {
          materialSheets: {
            ...state.materialSheets,
            [projectName]: {
              ...current,
              rows: [...(current.rows || []), { id: `row-${Date.now()}`, date: '', values, ...row }]
            }
          }
        };
      }),
      updateMaterialRow: (projectName, rowId, field, value, isExport = false) => set((state) => {
        const current = state.materialSheets[projectName];
        if (!current) return state;
        
        if (isExport) {
          return {
            materialSheets: {
              ...state.materialSheets,
              [projectName]: {
                ...current,
                exportRows: (current.exportRows || []).map((row) => (row.id === rowId ? { ...row, [field]: value } : row))
              }
            }
          };
        }

        return {
          materialSheets: {
            ...state.materialSheets,
            [projectName]: {
              ...current,
              rows: (current.rows || []).map((row) => (row.id === rowId ? { ...row, [field]: value } : row))
            }
          }
        };
      }),
      updateMaterialCell: (projectName, rowId, columnId, field, value, isExport = false) => set((state) => {
        const current = state.materialSheets[projectName];
        if (!current) return state;
        
        const updateRows = (rows) => (rows || []).map((row) => {
          if (row.id !== rowId) return row;
          return {
            ...row,
            values: {
              ...(row.values || {}),
              [columnId]: {
                ...(row.values?.[columnId] || {}),
                [field]: value
              }
            }
          };
        });

        if (isExport) {
          return {
            materialSheets: {
              ...state.materialSheets,
              [projectName]: {
                ...current,
                exportRows: updateRows(current.exportRows)
              }
            }
          };
        }

        return {
          materialSheets: {
            ...state.materialSheets,
            [projectName]: {
              ...current,
              rows: updateRows(current.rows)
            }
          }
        };
      }),
      updateMaterial: async (id, updatedData) => {
        set((state) => ({
          materials: state.materials.map(m => m.id === id ? { ...m, ...updatedData } : m)
        }));
        if (id && !String(id).startsWith('m-')) {
          const dbData = {};
          if (updatedData.code !== undefined) dbData.code = updatedData.code;
          if (updatedData.name !== undefined) dbData.name = updatedData.name;
          if (updatedData.unit !== undefined) dbData.unit = updatedData.unit;
          if (updatedData.unitPrice !== undefined) dbData.unit_price = updatedData.unitPrice;
          if (updatedData.quantityPlan !== undefined) dbData.quantity_plan = updatedData.quantityPlan;
          if (updatedData.quantityActual !== undefined) dbData.quantity_actual = updatedData.quantityActual;
          if (updatedData.supplier !== undefined) dbData.supplier = updatedData.supplier;
          if (updatedData.status !== undefined) dbData.status = updatedData.status;
          await supabase.from('materials').update(dbData).eq('id', id);
        }
      },
      deleteMaterial: async (id) => {
        set((state) => ({
          materials: state.materials.filter(m => m.id !== id)
        }));
        if (id && !String(id).startsWith('m-')) {
          await supabase.from('materials').delete().eq('id', id);
        }
      },

      // Team Attendance Actions
      getAttendanceSheet: (projectName) => {
        const state = get();
        return state.attendanceSheets[projectName] || { rows: [] };
      },
      setAttendanceSheet: (projectName, sheetData) => {
        set((state) => ({
          attendanceSheets: {
            ...state.attendanceSheets,
            [projectName]: sheetData
          }
        }));
        get().syncAttendanceSheetToSupabase(projectName);
      },
      addAttendanceRow: (projectName, dateStr = '') => {
        set((state) => {
          const current = state.attendanceSheets[projectName] || { rows: [] };
          const newRow = {
            id: `att-row-${Date.now()}`,
            date: dateStr || '',
            values: {}
          };
          const nextRows = [...(current.rows || []), newRow];
          const nextSheet = { ...current, rows: nextRows };
          return {
            attendanceSheets: {
              ...state.attendanceSheets,
              [projectName]: nextSheet
            }
          };
        });
        get().syncAttendanceSheetToSupabase(projectName);
      },
      updateAttendanceCell: (projectName, rowId, teamKey, value, note) => {
        set((state) => {
          const current = state.attendanceSheets[projectName] || { rows: [] };
          const nextRows = (current.rows || []).map(row => {
            if (row.id !== rowId) return row;
            const newValues = { ...(row.values || {}) };
            if (value !== undefined) {
              newValues[teamKey] = value;
            }
            const newNotes = { ...(row.notes || {}) };
            if (note !== undefined) {
              newNotes[teamKey] = note;
            }
            const newUserInfos = { ...(row.userInfos || {}) };
            const currentUser = get().currentUser;
            const now = new Date();
            const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')} ${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()}`;
            if (value !== undefined || note !== undefined) {
              newUserInfos[teamKey] = {
                user: currentUser?.name || currentUser?.username || 'Unknown',
                time: timeStr
              };
            }
            return {
              ...row,
              values: newValues,
              notes: newNotes,
              userInfos: newUserInfos
            };
          });
          const nextSheet = { ...current, rows: nextRows };
          return {
            attendanceSheets: {
              ...state.attendanceSheets,
              [projectName]: nextSheet
            }
          };
        });
        get().syncAttendanceSheetToSupabase(projectName);
      },
      updateBhldCell: (projectName, rowId, teamKey, field, value) => {
        set((state) => {
          const current = state.attendanceSheets[projectName] || { rows: [] };
          const nextRows = (current.rows || []).map(row => {
            if (row.id !== rowId) return row;
            const newBhld = { ...(row.bhld || {}) };
            const teamBhld = { ...(newBhld[teamKey] || { aoGS: '', aoCN: '', khac: '' }) };
            teamBhld[field] = value;
            newBhld[teamKey] = teamBhld;
            return {
              ...row,
              bhld: newBhld
            };
          });
          const nextSheet = { ...current, rows: nextRows };
          return {
            attendanceSheets: {
              ...state.attendanceSheets,
              [projectName]: nextSheet
            }
          };
        });
        get().syncAttendanceSheetToSupabase(projectName);
      },
      updateAttendanceRow: (projectName, rowId, field, value) => {
        set((state) => {
          const current = state.attendanceSheets[projectName] || { rows: [] };
          const nextRows = (current.rows || []).map(row => {
            if (row.id !== rowId) return row;
            return { ...row, [field]: value };
          });
          const nextSheet = { ...current, rows: nextRows };
          return {
            attendanceSheets: {
              ...state.attendanceSheets,
              [projectName]: nextSheet
            }
          };
        });
        get().syncAttendanceSheetToSupabase(projectName);
      },
      deleteAttendanceRow: (projectName, rowId) => {
        set((state) => {
          const current = state.attendanceSheets[projectName] || { rows: [] };
          const nextRows = (current.rows || []).filter(row => row.id !== rowId);
          const nextSheet = { ...current, rows: nextRows };
          return {
            attendanceSheets: {
              ...state.attendanceSheets,
              [projectName]: nextSheet
            }
          };
        });
        get().syncAttendanceSheetToSupabase(projectName);
      },

      // Equipment Store Actions
      addEquipment: (item) => {
        const newItem = {
          id: `eq-${Date.now()}`,
          name: item.name || '',
          importDate: item.importDate || '',
          price: parseFloat(item.price) || 0,
          projectName: item.projectName || '',
          warrantyPeriod: item.warrantyPeriod || '',
          status: item.status || 'Mới',
          notes: item.notes || ''
        };
        set((state) => ({
          equipments: [newItem, ...(state.equipments || [])]
        }));
        get().syncEquipmentToSupabase(newItem);
      },
      updateEquipment: (id, updatedData) => {
        set((state) => ({
          equipments: (state.equipments || []).map(eq => eq.id === id ? { ...eq, ...updatedData } : eq)
        }));
        get().syncEquipmentToSupabase({ id, ...updatedData });
      },
      deleteEquipment: async (id) => {
        set((state) => ({
          equipments: (state.equipments || []).filter(eq => eq.id !== id)
        }));
        try {
          const { error } = await supabase.from('equipments').delete().eq('id', String(id));
          if (error) {
            console.error('Lỗi xóa thiết bị trên Supabase:', error);
          }
        } catch (e) {
          console.error('Lỗi deleteEquipment:', e);
        }
      },
      syncEquipmentToSupabase: async (item) => {
        try {
          const payload = {
            id: String(item.id),
            name: item.name,
            import_date: item.importDate,
            price: item.price,
            project_name: item.projectName,
            warranty_period: item.warrantyPeriod,
            status: item.status,
            notes: item.notes,
            updated_at: new Date().toISOString()
          };
          const { data: existing } = await supabase.from('equipments').select('id').eq('id', String(item.id)).maybeSingle();
          if (existing) {
            await supabase.from('equipments').update(payload).eq('id', String(item.id));
          } else {
            await supabase.from('equipments').insert([payload]);
          }
        } catch (err) {
          console.error('Lỗi syncEquipmentToSupabase:', err);
        }
      },

      // Payment Matrix Actions
      updateMatrixCell: (key, floor, itemKey, valInput) => { set((state) => {
        let value = valInput;
        if (typeof value === 'string') {
           value = value.replace(/(IPC|ĐỢT|DOT)\s*(\d+)/gi, (m, p1, p2) => `${p1.toUpperCase()} ${p2.padStart(2, '0')}`);
        }
        const projectName = key.includes('_') ? key.split('_')[0] : key;
        const baseMatrix = state.paymentMatrix[projectName] || [];
        const currentMatrix = (state.paymentMatrix[key] && state.paymentMatrix[key].length > 0)
          ? state.paymentMatrix[key]
          : JSON.parse(JSON.stringify(baseMatrix));

        let floorExists = false;
        const newMatrix = currentMatrix.map(row => {
          if (row.floor === floor) {
            floorExists = true;
            return {
              ...row,
              items: { ...row.items, [itemKey]: value }
            };
          }
          return row;
        });

        if (!floorExists) {
          const baseRow = baseMatrix.find(r => r.floor === floor) || { floor, numApts: '', items: {} };
          newMatrix.push({
            ...baseRow,
            items: { ...baseRow.items, [itemKey]: value }
          });
        }

        let newState = {
          paymentMatrix: {
            ...state.paymentMatrix,
            [key]: newMatrix
          }
        };

        // Auto append "Đã lên HS" to ipc_select when ipc is updated
        if (key.endsWith('_ipc') && value && value.trim() !== '') {
          const selectKey = `${projectName}_ipc_select`;
          const selectMatrix = (state.paymentMatrix[selectKey] && state.paymentMatrix[selectKey].length > 0)
            ? state.paymentMatrix[selectKey]
            : JSON.parse(JSON.stringify(baseMatrix));
            
          const newSelectMatrix = selectMatrix.map(row => {
            if (row.floor === floor) {
              let existingVal = row.items[itemKey] || '';
              if (existingVal && !existingVal.includes('Đã lên HS')) {
                 const parts = existingVal.split(' + ');
                 parts[parts.length - 1] = `${parts[parts.length - 1]} - Đã lên HS`;
                 existingVal = parts.join(' + ');
                 return {
                   ...row,
                   items: { ...row.items, [itemKey]: existingVal }
                 };
              }
            }
            return row;
          });
          newState.paymentMatrix[selectKey] = newSelectMatrix;
        }

        return newState;
      });
        const projName = key.includes('_') ? key.split('_')[0] : key;
        get().syncMatrixDataToSupabase(projName);
      },
      
      addFloor: (projectName, floorName) => { set((state) => {
        const baseMatrix = state.paymentMatrix[projectName] || [];
        const teamMatrix = state.paymentMatrix[`${projectName}_team`] || [];
        const ipcMatrix = state.paymentMatrix[`${projectName}_ipc`] || [];
        const isTC = state.projects?.find(p => p.name?.trim() === projectName?.trim())?.projectType?.trim() === 'Thạch cao';
        const fallback = isTC ? thachCaoBlocksTemplate : standardBlocksTemplate;
        const blocks = (state.matrixBlocks[projectName] && state.matrixBlocks[projectName].length > 0) ? state.matrixBlocks[projectName] : fallback;
        
        if (!floorName || baseMatrix.some(r => r.floor === floorName)) return state;
        
        const emptyItems = {};
        blocks.forEach(b => {
          b.groups.forEach(g => {
            g.items.forEach(item => {
              emptyItems[`${b.blockName}_${g.groupName}_${item}`] = '';
            });
          });
        });

        const newRow = { floor: floorName, numApts: '', items: emptyItems };
        
        return {
          paymentMatrix: { 
            ...state.paymentMatrix, 
            [projectName]: sortFloors([newRow, ...baseMatrix]),
            [`${projectName}_team`]: sortFloors([newRow, ...teamMatrix]),
            [`${projectName}_ipc`]: sortFloors([newRow, ...ipcMatrix])
          }
        };
      });
        const projName = projectName;
        get().syncMatrixDataToSupabase(projName);
      },

      updateFloorName: (projectName, oldFloorName, newFloorName) => { set((state) => {
        const matrix = state.paymentMatrix[projectName] || [];
        if (!newFloorName || oldFloorName === newFloorName || matrix.some(r => r.floor === newFloorName)) return state;
        
        const newMatrix = matrix.map(row => {
          if (row.floor === oldFloorName) {
            return { ...row, floor: newFloorName };
          }
          return row;
        });
        
        return {
          paymentMatrix: { ...state.paymentMatrix, [projectName]: sortFloors(newMatrix) }
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },
      
      updateFloorNumApts: (projectName, floor, numApts) => { set((state) => {
        const targetFloor = String(floor).trim();
        const baseMatrix = state.paymentMatrix[projectName] || state.paymentMatrix[`${projectName}_team`] || standardFloorsTemplate;
        const newBaseMatrix = baseMatrix.map(row => {
          if (String(row.floor).trim() === targetFloor) {
            return { ...row, numApts };
          }
          return row;
        });

        const teamMatrix = state.paymentMatrix[`${projectName}_team`] || newBaseMatrix;
        const newTeamMatrix = teamMatrix.map(row => {
          if (String(row.floor).trim() === targetFloor) {
            return { ...row, numApts };
          }
          return row;
        });

        return {
          paymentMatrix: { 
            ...state.paymentMatrix, 
            [projectName]: newBaseMatrix,
            [`${projectName}_team`]: newTeamMatrix
          }
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },

      deleteFloor: (projectName, floorName) => { set((state) => {
        const targetFloor = String(floorName).trim();
        const newPaymentMatrix = { ...state.paymentMatrix };
        
        // Save to trash
        const trashItem = {
          id: `trash_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          type: 'floor',
          title: `Tầng: ${targetFloor}`,
          projectName: projectName,
          deletedAt: new Date().toISOString(),
          deletedBy: state.currentUser?.name || 'Unknown',
          data: {
            base: (state.paymentMatrix[projectName] || []).filter(row => String(row.floor).trim() === targetFloor),
            team: (state.paymentMatrix[`${projectName}_team`] || []).filter(row => String(row.floor).trim() === targetFloor),
            ipc: (state.paymentMatrix[`${projectName}_ipc`] || []).filter(row => String(row.floor).trim() === targetFloor)
          }
        };
        const currentTrash = state.trashMatrix[projectName] || [];

        Object.keys(newPaymentMatrix).forEach(key => {
          if (key === projectName || key.startsWith(`${projectName}_`)) {
            if (Array.isArray(newPaymentMatrix[key])) {
              newPaymentMatrix[key] = newPaymentMatrix[key].filter(row => String(row.floor).trim() !== targetFloor);
            }
          }
        });

        return { 
          paymentMatrix: newPaymentMatrix,
          trashMatrix: { ...state.trashMatrix, [projectName]: [trashItem, ...currentTrash] }
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },
      
      deleteAllFloors: (projectName) => { set((state) => {
        const newPaymentMatrix = { ...state.paymentMatrix };
        
        // Save to trash
        const trashItem = {
          id: `trash_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          type: 'all_floors',
          title: `Tất cả các tầng`,
          projectName: projectName,
          deletedAt: new Date().toISOString(),
          deletedBy: state.currentUser?.name || 'Unknown',
          data: {
            base: state.paymentMatrix[projectName] || [],
            team: state.paymentMatrix[`${projectName}_team`] || [],
            ipc: state.paymentMatrix[`${projectName}_ipc`] || []
          }
        };
        const currentTrash = state.trashMatrix[projectName] || [];

        // Clean from all keys for this project
        Object.keys(newPaymentMatrix).forEach(key => {
          if (key === projectName || key.startsWith(`${projectName}_`)) {
            if (Array.isArray(newPaymentMatrix[key])) {
              newPaymentMatrix[key] = [];
            }
          }
        });

        newPaymentMatrix[projectName] = [];
        newPaymentMatrix[`${projectName}_team`] = [];
        newPaymentMatrix[`${projectName}_ipc`] = [];

        return { 
          paymentMatrix: newPaymentMatrix,
          trashMatrix: { ...state.trashMatrix, [projectName]: [trashItem, ...currentTrash] }
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },

      deleteMultipleFloors: (projectName, floorNamesArray) => { set((state) => {
        const targetFloors = floorNamesArray.map(f => String(f).trim());
        const newPaymentMatrix = { ...state.paymentMatrix };
        
        // Save to trash
        const trashItem = {
          id: `trash_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          type: 'multiple_floors',
          title: `Nhiều tầng (${targetFloors.join(', ')})`,
          projectName: projectName,
          deletedAt: new Date().toISOString(),
          deletedBy: state.currentUser?.name || 'Unknown',
          data: {
            base: (state.paymentMatrix[projectName] || []).filter(row => targetFloors.includes(String(row.floor).trim())),
            team: (state.paymentMatrix[`${projectName}_team`] || []).filter(row => targetFloors.includes(String(row.floor).trim())),
            ipc: (state.paymentMatrix[`${projectName}_ipc`] || []).filter(row => targetFloors.includes(String(row.floor).trim()))
          }
        };
        const currentTrash = state.trashMatrix[projectName] || [];

        Object.keys(newPaymentMatrix).forEach(key => {
          if (key === projectName || key.startsWith(`${projectName}_`)) {
            if (Array.isArray(newPaymentMatrix[key])) {
              newPaymentMatrix[key] = newPaymentMatrix[key].filter(row => !targetFloors.includes(String(row.floor).trim()));
            }
          }
        });

        return { 
          paymentMatrix: newPaymentMatrix,
          trashMatrix: { ...state.trashMatrix, [projectName]: [trashItem, ...currentTrash] }
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },
      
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
      
      
      deleteCategoryName: (projectName, blockIdx, groupIdx, itemIdx) => { set((state) => {
        const isTC = state.projects?.find(p => p.name?.trim() === projectName?.trim())?.projectType?.trim() === 'Thạch cao';
        const fallback = isTC ? thachCaoBlocksTemplate : standardBlocksTemplate;
        const blocks = (state.matrixBlocks[projectName] && state.matrixBlocks[projectName].length > 0) ? state.matrixBlocks[projectName] : fallback;
        const newBlocks = JSON.parse(JSON.stringify(blocks));
        
        const blockName = newBlocks[blockIdx].blockName;
        const groupName = newBlocks[blockIdx].groups[groupIdx].groupName;
        const itemName = newBlocks[blockIdx].groups[groupIdx].items[itemIdx];
        const keyToDelete = `${blockName}_${groupName}_${itemName}`;
        
        newBlocks[blockIdx].groups[groupIdx].items.splice(itemIdx, 1);
        
        const updateMatrix = (matrixKey) => {
          const matrix = state.paymentMatrix[matrixKey] || [];
          return matrix.map(row => {
            const newItems = { ...row.items };
            delete newItems[keyToDelete];
            return { ...row, items: newItems };
          });
        };

        return { 
          matrixBlocks: { ...state.matrixBlocks, [projectName]: newBlocks }, 
          paymentMatrix: { 
            ...state.paymentMatrix, 
            [projectName]: updateMatrix(projectName),
            [`${projectName}_team`]: updateMatrix(`${projectName}_team`),
            [`${projectName}_ipc`]: updateMatrix(`${projectName}_ipc`)
          } 
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },

      deleteGroupName: (projectName, blockIdx, groupIdx) => { set((state) => {
        const isTC = state.projects?.find(p => p.name?.trim() === projectName?.trim())?.projectType?.trim() === 'Thạch cao';
        const fallback = isTC ? thachCaoBlocksTemplate : standardBlocksTemplate;
        const blocks = (state.matrixBlocks[projectName] && state.matrixBlocks[projectName].length > 0) ? state.matrixBlocks[projectName] : fallback;
        const newBlocks = JSON.parse(JSON.stringify(blocks));
        
        const blockName = newBlocks[blockIdx].blockName;
        const groupName = newBlocks[blockIdx].groups[groupIdx].groupName;
        const items = newBlocks[blockIdx].groups[groupIdx].items;
        
        const keysToDelete = items.map(item => `${blockName}_${groupName}_${item}`);
        newBlocks[blockIdx].groups.splice(groupIdx, 1);
        
        const updateMatrix = (matrixKey) => {
          const matrix = state.paymentMatrix[matrixKey] || [];
          return matrix.map(row => {
            const newItems = { ...row.items };
            keysToDelete.forEach(key => delete newItems[key]);
            return { ...row, items: newItems };
          });
        };

        return { 
          matrixBlocks: { ...state.matrixBlocks, [projectName]: newBlocks },
          paymentMatrix: { 
            ...state.paymentMatrix, 
            [projectName]: updateMatrix(projectName),
            [`${projectName}_team`]: updateMatrix(`${projectName}_team`),
            [`${projectName}_ipc`]: updateMatrix(`${projectName}_ipc`)
          }
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },

      deleteBlockName: (projectName, blockIdx) => { set((state) => {
        const isTC = state.projects?.find(p => p.name?.trim() === projectName?.trim())?.projectType?.trim() === 'Thạch cao';
        const fallback = isTC ? thachCaoBlocksTemplate : standardBlocksTemplate;
        const blocks = (state.matrixBlocks[projectName] && state.matrixBlocks[projectName].length > 0) ? state.matrixBlocks[projectName] : fallback;
        const newBlocks = JSON.parse(JSON.stringify(blocks));
        
        const blockName = newBlocks[blockIdx].blockName;
        const groups = newBlocks[blockIdx].groups;
        
        const keysToDelete = [];
        groups.forEach(group => {
          group.items.forEach(item => {
            keysToDelete.push(`${blockName}_${group.groupName}_${item}`);
          });
        });
        
        newBlocks.splice(blockIdx, 1);
        
        const updateMatrix = (matrixKey) => {
          const matrix = state.paymentMatrix[matrixKey] || [];
          return matrix.map(row => {
            const newItems = { ...row.items };
            keysToDelete.forEach(key => delete newItems[key]);
            return { ...row, items: newItems };
          });
        };

        return { 
          matrixBlocks: { ...state.matrixBlocks, [projectName]: newBlocks },
          paymentMatrix: { 
            ...state.paymentMatrix, 
            [projectName]: updateMatrix(projectName),
            [`${projectName}_team`]: updateMatrix(`${projectName}_team`),
            [`${projectName}_ipc`]: updateMatrix(`${projectName}_ipc`)
          }
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },

      updateCategoryName: (projectName, blockIdx, groupIdx, itemIdx, oldName, newName) => { set((state) => {
        if (!newName || oldName === newName) return state;
        const isTC = state.projects?.find(p => p.name?.trim() === projectName?.trim())?.projectType?.trim() === 'Thạch cao';
        const fallback = isTC ? thachCaoBlocksTemplate : standardBlocksTemplate;
        const blocks = (state.matrixBlocks[projectName] && state.matrixBlocks[projectName].length > 0) ? state.matrixBlocks[projectName] : fallback;
        const newBlocks = JSON.parse(JSON.stringify(blocks));
        
        const blockName = newBlocks[blockIdx].blockName;
        const groupName = newBlocks[blockIdx].groups[groupIdx].groupName;
        
        const oldKey = `${blockName}_${groupName}_${oldName}`;
        const newKey = `${blockName}_${groupName}_${newName}`;
        
        newBlocks[blockIdx].groups[groupIdx].items[itemIdx] = newName;
        
        const updateMatrix = (matrixKey) => {
          const matrix = state.paymentMatrix[matrixKey] || [];
          return matrix.map(row => {
            const newItems = { ...row.items };
            if (newItems[oldKey] !== undefined) {
              newItems[newKey] = newItems[oldKey];
              delete newItems[oldKey];
            }
            return { ...row, items: newItems };
          });
        };

        return { 
          matrixBlocks: { ...state.matrixBlocks, [projectName]: newBlocks }, 
          paymentMatrix: { 
            ...state.paymentMatrix, 
            [projectName]: updateMatrix(projectName),
            [`${projectName}_team`]: updateMatrix(`${projectName}_team`),
            [`${projectName}_ipc`]: updateMatrix(`${projectName}_ipc`)
          } 
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },

      updateGroupName: (projectName, blockIdx, groupIdx, newName) => { set((state) => {
        if (!newName) return state;
        const isTC = state.projects?.find(p => p.name?.trim() === projectName?.trim())?.projectType?.trim() === 'Thạch cao';
        const fallback = isTC ? thachCaoBlocksTemplate : standardBlocksTemplate;
        const blocks = (state.matrixBlocks[projectName] && state.matrixBlocks[projectName].length > 0) ? state.matrixBlocks[projectName] : fallback;
        const newBlocks = JSON.parse(JSON.stringify(blocks));
        
        const blockName = newBlocks[blockIdx].blockName;
        const oldGroupName = newBlocks[blockIdx].groups[groupIdx].groupName;
        newBlocks[blockIdx].groups[groupIdx].groupName = newName;
        
        const updateMatrix = (matrixKey) => {
          const matrix = state.paymentMatrix[matrixKey] || [];
          return matrix.map(row => {
            const newItems = { ...row.items };
            newBlocks[blockIdx].groups[groupIdx].items.forEach(item => {
               const oldKey = `${blockName}_${oldGroupName}_${item}`;
               const newKey = `${blockName}_${newName}_${item}`;
               if (newItems[oldKey] !== undefined) {
                 newItems[newKey] = newItems[oldKey];
                 delete newItems[oldKey];
               }
            });
            return { ...row, items: newItems };
          });
        };

        return { 
          matrixBlocks: { ...state.matrixBlocks, [projectName]: newBlocks },
          paymentMatrix: { 
            ...state.paymentMatrix, 
            [projectName]: updateMatrix(projectName),
            [`${projectName}_team`]: updateMatrix(`${projectName}_team`),
            [`${projectName}_ipc`]: updateMatrix(`${projectName}_ipc`)
          }
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },

      updateBlockName: (projectName, blockIdx, newName) => { set((state) => {
        if (!newName) return state;
        const isTC = state.projects?.find(p => p.name?.trim() === projectName?.trim())?.projectType?.trim() === 'Thạch cao';
        const fallback = isTC ? thachCaoBlocksTemplate : standardBlocksTemplate;
        const blocks = (state.matrixBlocks[projectName] && state.matrixBlocks[projectName].length > 0) ? state.matrixBlocks[projectName] : fallback;
        const newBlocks = JSON.parse(JSON.stringify(blocks));
        
        const oldBlockName = newBlocks[blockIdx].blockName;
        newBlocks[blockIdx].blockName = newName;
        
        const updateMatrix = (matrixKey) => {
          const matrix = state.paymentMatrix[matrixKey] || [];
          return matrix.map(row => {
            const newItems = { ...row.items };
            newBlocks[blockIdx].groups.forEach(group => {
              group.items.forEach(item => {
                 const oldKey = `${oldBlockName}_${group.groupName}_${item}`;
                 const newKey = `${newName}_${group.groupName}_${item}`;
                 if (newItems[oldKey] !== undefined) {
                   newItems[newKey] = newItems[oldKey];
                   delete newItems[oldKey];
                 }
              });
            });
            return { ...row, items: newItems };
          });
        };

        return { 
          matrixBlocks: { ...state.matrixBlocks, [projectName]: newBlocks },
          paymentMatrix: { 
            ...state.paymentMatrix, 
            [projectName]: updateMatrix(projectName),
            [`${projectName}_team`]: updateMatrix(`${projectName}_team`),
            [`${projectName}_ipc`]: updateMatrix(`${projectName}_ipc`)
          }
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },

      addBOQNode: (projectName, blockName, groupName, itemName) => { set((state) => {
        if (!blockName || !groupName || !itemName) return state;
        const isTC = state.projects?.find(p => p.name?.trim() === projectName?.trim())?.projectType?.trim() === 'Thạch cao';
        const fallback = isTC ? thachCaoBlocksTemplate : standardBlocksTemplate;
        const blocks = (state.matrixBlocks[projectName] && state.matrixBlocks[projectName].length > 0) ? state.matrixBlocks[projectName] : fallback;
        const newBlocks = JSON.parse(JSON.stringify(blocks));
        let block = newBlocks.find(b => b.blockName === blockName);
        if (!block) {
          block = { blockName, groups: [] };
          newBlocks.push(block);
        }
        let group = block.groups.find(g => g.groupName === groupName);
        if (!group) {
          group = { groupName, items: [] };
          block.groups.push(group);
        }
        if (!group.items.includes(itemName)) {
          group.items.push(itemName);
        }

        const newKey = `${blockName}_${groupName}_${itemName}`;
        const updateMatrix = (matrixKey) => {
          const matrix = state.paymentMatrix[matrixKey] || [];
          return matrix.map(row => ({
            ...row,
            items: { ...row.items, [newKey]: row.items[newKey] !== undefined ? row.items[newKey] : '' }
          }));
        };

        return { 
          matrixBlocks: { ...state.matrixBlocks, [projectName]: newBlocks }, 
          paymentMatrix: { 
            ...state.paymentMatrix, 
            [projectName]: updateMatrix(projectName),
            [`${projectName}_team`]: updateMatrix(`${projectName}_team`),
            [`${projectName}_ipc`]: updateMatrix(`${projectName}_ipc`)
          } 
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },

      moveGroup: (projectName, blockIdx, groupIdx, direction) => {
        set((state) => {
          const blocks = state.matrixBlocks[projectName];
          if (!blocks) return state;
          const newBlocks = JSON.parse(JSON.stringify(blocks));
          const block = newBlocks[blockIdx];
          if (!block || !block.groups) return state;
          
          const targetIdx = groupIdx + direction;
          if (targetIdx < 0 || targetIdx >= block.groups.length) return state;
          
          const temp = block.groups[groupIdx];
          block.groups[groupIdx] = block.groups[targetIdx];
          block.groups[targetIdx] = temp;
          
          return {
            matrixBlocks: { ...state.matrixBlocks, [projectName]: newBlocks }
          };
        });
        get().syncMatrixDataToSupabase(projectName);
      },

      moveCategoryItem: (projectName, blockIdx, groupIdx, itemIdx, direction) => {
        set((state) => {
          const blocks = state.matrixBlocks[projectName];
          if (!blocks) return state;
          const newBlocks = JSON.parse(JSON.stringify(blocks));
          const group = newBlocks[blockIdx]?.groups?.[groupIdx];
          if (!group || !group.items) return state;
          
          const targetIdx = itemIdx + direction;
          if (targetIdx < 0 || targetIdx >= group.items.length) return state;
          
          const temp = group.items[itemIdx];
          group.items[itemIdx] = group.items[targetIdx];
          group.items[targetIdx] = temp;
          
          return {
            matrixBlocks: { ...state.matrixBlocks, [projectName]: newBlocks }
          };
        });
        get().syncMatrixDataToSupabase(projectName);
      },

      addCategoryGroup: (projectName, blockIdx, groupName) => { set((state) => {
        if (!groupName) return state;
        const blocks = state.matrixBlocks[projectName] || state.matrixBlocks['BCONS TĐH'] || standardBlocksTemplateLocal;
        const newBlocks = JSON.parse(JSON.stringify(blocks));
        
        const project = state.projects?.find(p => p.name?.trim() === projectName?.trim());
        const isThachCao = project?.projectType?.trim() === 'Thạch cao';
        const initialItems = isThachCao ? [] : ['BẢ LỚP 1', 'BẢ LỚP 2', 'XẢ NHÁM', 'SƠN LÓT', 'SƠN PHỦ 1', 'SƠN PHỦ 2'];

        const existingGroup = newBlocks[blockIdx].groups.find(g => g.groupName.trim() === groupName.trim());
        if (existingGroup) {
          // If exists, just merge items
          existingGroup.items = [...new Set([...existingGroup.items, ...initialItems])];
        } else {
          newBlocks[blockIdx].groups.push({
            groupName: groupName.trim(),
            items: initialItems
          });
        }

        const blockName = newBlocks[blockIdx].blockName;
        const updateMatrix = (matrixKey) => {
          const matrix = state.paymentMatrix[matrixKey] || (matrixKey === projectName ? standardFloorsTemplate : []);
          return matrix.map(row => {
            const newItems = { ...row.items };
            initialItems.forEach(step => {
              const key = `${blockName}_${groupName}_${step}`;
              if (newItems[key] === undefined) newItems[key] = '';
            });
            return { ...row, items: newItems };
          });
        };

        return { 
          matrixBlocks: { ...state.matrixBlocks, [projectName]: newBlocks },
          paymentMatrix: { 
            ...state.paymentMatrix, 
            [projectName]: updateMatrix(projectName),
            [`${projectName}_team`]: updateMatrix(`${projectName}_team`),
            [`${projectName}_ipc`]: updateMatrix(`${projectName}_ipc`)
          } 
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },

      addCategoryItem: (projectName, blockIdx, groupIdx, itemName) => { set((state) => {
        if (!itemName) return state;
        const isTC = state.projects?.find(p => p.name?.trim() === projectName?.trim())?.projectType?.trim() === 'Thạch cao';
        const fallback = isTC ? thachCaoBlocksTemplate : standardBlocksTemplate;
        const blocks = (state.matrixBlocks[projectName] && state.matrixBlocks[projectName].length > 0) ? state.matrixBlocks[projectName] : fallback;
        const newBlocks = JSON.parse(JSON.stringify(blocks));
        if (newBlocks[blockIdx].groups[groupIdx].items.includes(itemName)) return state;
        
        newBlocks[blockIdx].groups[groupIdx].items.push(itemName);
        
        const blockName = newBlocks[blockIdx].blockName;
        const groupName = newBlocks[blockIdx].groups[groupIdx].groupName;
        const newKey = `${blockName}_${groupName}_${itemName}`;
        
        const updateMatrix = (matrixKey) => {
          const matrix = state.paymentMatrix[matrixKey] || [];
          return matrix.map(row => ({
            ...row,
            items: { ...row.items, [newKey]: '' }
          }));
        };

        return { 
          matrixBlocks: { ...state.matrixBlocks, [projectName]: newBlocks }, 
          paymentMatrix: { 
            ...state.paymentMatrix, 
            [projectName]: updateMatrix(projectName),
            [`${projectName}_team`]: updateMatrix(`${projectName}_team`),
            [`${projectName}_ipc`]: updateMatrix(`${projectName}_ipc`)
          } 
        };
      });
        get().syncMatrixDataToSupabase(projectName);
      },

      // Reset to default mock data
      resetToDefault: () => set({
        users: initialUsers,
        projects: initialProjects,
        teams: initialTeams,
        ipcs: initialIPCs,
        materials: initialMaterials,
        materialSheets: {},
        paymentMatrix: initialPaymentMatrix,
        matrixBlocks: defaultMatrixBlocksLocal
      }),

      // Supabase sync simulation / loader
      fetchSupabaseData: async () => {
        set({ isLoading: true });
        try {
          // Fetch Users
          const [{ data: usersData, error: usersError }, { data: qcPermissionRow, error: qcPermissionError }] = await Promise.all([
            supabase.from('users').select('*'),
            supabase.from('qc_sheets').select('data').eq('project_name', '__QSS_USER_PERMISSIONS__').eq('kind', 'settings').maybeSingle()
          ]);
          if (qcPermissionError) console.error('Không tải được quyền QC:', qcPermissionError);
          const qcAccess = qcPermissionRow?.data?.qcAccess || {};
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
                allowViewIpcThuc: u.allow_view_ipc_thuc || false,
                allowViewQc: qcAccess[u.username] === true,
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
              currentUser: state.currentUser
                ? { ...state.currentUser, allowViewQc: qcAccess[state.currentUser.username] === true }
                : null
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

          // Fetch Teams
          const { data: teamsData, error: teamsError } = await supabase.from('teams').select('*');
          if (!teamsError && teamsData) {
            const mappedTeams = teamsData.map(t => {
              const rawProjects = t.project_name ? t.project_name.split(',').map(s => s.trim()).filter(Boolean) : [];
              return {
                id: t.id,
                projectId: t.project_id,
                projectName: t.project_name,
                projects: rawProjects.length > 0 ? rawProjects : (t.project_name ? [t.project_name] : []),
                members: t.members || [],
                teamName: t.team_name,
                leaderName: t.leader_name,
                phone: t.phone,
                teamType: t.team_type || "Thầu phụ",
                tradeType: t.trade_type,
                workerCount: t.worker_count,
                contractValue: t.contract_value,
                paidAmount: t.paid_amount,
                retentionAmount: t.retention_amount,
                remainingAmount: t.remaining_amount,
                status: t.status
              };
            });
            set({ teams: mappedTeams });
          }

          // Fetch IPCs
          const { data: ipcsData, error: ipcsError } = await supabase.from('ipcs').select('*');
          if (!ipcsError && ipcsData) {
            const mappedIpcs = ipcsData.map(ipc => ({
              id: ipc.id,
              type: ipc.type,
              projectId: ipc.project_id,
              projectName: ipc.project_name,
              teamId: ipc.team_id,
              teamName: ipc.team_name,
              period: ipc.period,
              submitDate: ipc.submit_date,
              approvalDate: ipc.approval_date,
              proposedAmount: ipc.proposed_amount,
              approvedAmount: ipc.approved_amount,
              advanceDeduction: ipc.advance_deduction,
              retentionRate: ipc.retention_rate,
              retentionAmount: ipc.retention_amount,
              netPayable: ipc.net_payable,
              status: ipc.status,
              notes: ipc.notes
            }));
            set({ ipcs: mappedIpcs });
          }

          // Fetch Materials
          const { data: matData, error: matError } = await supabase.from('materials').select('*');
          if (!matError && matData) {
            const mappedMat = matData.map(m => ({
              id: m.id,
              projectId: m.project_id,
              projectName: m.project_name,
              code: m.code,
              name: m.name,
              unit: m.unit,
              unitPrice: m.unit_price,
              quantityPlan: m.quantity_plan,
              quantityActual: m.quantity_actual,
              supplier: m.supplier,
              status: m.status
            }));
            set({ materials: mappedMat });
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
              materialSheets: { ...state.materialSheets, ...mats }
            }));
          }

          // Fetch InHouse Sheets
          const { data: inHouseData, error: inHouseError } = await supabase.from('in_house_sheets').select('*');
          if (!inHouseError && inHouseData) {
            const inHouses = {};
            inHouseData.forEach(s => {
              inHouses[s.project_name] = { rows: s.rows || [] };
            });
            set((state) => ({ inHouseSheets: { ...state.inHouseSheets, ...inHouses } }));
          }

          // Fetch Attendance Sheets
          const { data: attData, error: attError } = await supabase.from('attendance_sheets').select('*');
          if (!attError && attData) {
            const atts = {};
            attData.forEach(s => {
              const currentSheet = get().attendanceSheets?.[s.project_name];
              const existingInactive = currentSheet?.inactiveTeams || [];
              const loadedInactive = s.inactive_teams || s.inactiveTeams || existingInactive;
              atts[s.project_name] = {
                rows: s.rows || [],
                customTeams: s.custom_teams || [],
                inactiveTeams: Array.isArray(loadedInactive) ? loadedInactive : []
              };
            });
            set((state) => ({
              attendanceSheets: { ...state.attendanceSheets, ...atts }
            }));
          }

          // Fetch BHLD Sheets
          const { data: bhldData, error: bhldError } = await supabase.from('bhld_sheets').select('*');
          if (!bhldError && bhldData) {
            const bhlds = {};
            bhldData.forEach(s => {
              const cols = Array.isArray(s.custom_teams) ? s.custom_teams : [];
              bhlds[s.project_name] = {
                rows: s.rows || [],
                columns: cols,
                customTeams: cols,
                inactiveTeams: s.inactive_teams || []
              };
            });
            set((state) => ({
              bhldSheets: { ...state.bhldSheets, ...bhlds }
            }));
          }

          // Fetch Checklists
          const { data: checkData, error: checkError } = await supabase.from('checklists').select('*');
          if (!checkError && checkData) {
            set({ checklists: checkData });
          }

          // Fetch Shop Drawings
          const { data: shopData, error: shopError } = await supabase.from('shop_drawings').select('*');
          if (!shopError && shopData) {
            set({ shopDrawings: shopData });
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

          // Fetch Equipments
          const { data: eqData, error: eqError } = await supabase.from('equipments').select('*');
          if (!eqError && Array.isArray(eqData)) {
            const mappedEq = eqData.map(e => ({
              id: String(e.id),
              name: e.name || e.equipment_name || '',
              importDate: e.import_date || e.importDate || '',
              price: parseFloat(e.price) || 0,
              projectName: e.project_name || e.projectName || '',
              warrantyPeriod: e.warranty_period || e.warrantyPeriod || '',
              status: e.status || 'Mới',
              notes: e.notes || ''
            }));
            set({ equipments: mappedEq });
          }

        } catch (err) {
          console.log('Using local mock state (Supabase fallback active):', err);
        } finally {
          set({ isLoading: false });
        }
      },

      syncProjectNotesToSupabase: async (projectName) => {
        const state = get();
        const project = state.projects.find(p => p.name === projectName);
        if (!project) return;
        const notes = state.projectNotes[projectName] || [];
        try {
          if (String(project.id).startsWith('p-')) {
            const { error } = await supabase.from('projects').update({ notes }).eq('name', projectName);
            if (error) console.error('Failed to sync notes:', error);
          } else {
            const { error } = await supabase.from('projects').update({ notes }).eq('id', project.id);
            if (error) console.error('Failed to sync notes:', error);
          }
        } catch (err) {
          console.error('Supabase sync error:', err);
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

      importPaymentMatrix: (projectName, matrixType, importedData) => { set((state) => {
        const matrixKey = matrixType === 'base' ? projectName : `${projectName}_${matrixType}`;
        
        // 1. Reconstruct base matrix to ensure it has all floors and numApts
        const baseMatrix = state.paymentMatrix[projectName] || [];
        const newBaseMatrix = [...baseMatrix];
        
        importedData.forEach(importRow => {
          const floorName = String(importRow['Tầng']).trim();
          if (!floorName || floorName === 'undefined') return;
          
          const numApts = importRow['Số căn'] && importRow['Số căn'] !== '-' ? String(importRow['Số căn']) : '';
          
          const existingIdx = newBaseMatrix.findIndex(r => String(r.floor).trim() === floorName);
          if (existingIdx !== -1) {
             if (numApts) newBaseMatrix[existingIdx] = { ...newBaseMatrix[existingIdx], numApts };
          } else {
             newBaseMatrix.push({ floor: floorName, numApts, items: {} });
          }
        });

        // 2. Reconstruct target matrix (team/ipc/base)
        const targetMatrix = state.paymentMatrix[matrixKey] || [];
        const newTargetMatrix = [...targetMatrix];
        
        importedData.forEach(importRow => {
          const floorName = String(importRow['Tầng']).trim();
          if (!floorName || floorName === 'undefined') return;
          
          const newItems = {};
          Object.keys(importRow).forEach(colName => {
             if (colName === 'Tầng' || colName === 'Số căn') return;
             const parts = colName.split(' - ');
             if (parts.length >= 3) {
               const key = parts.map(p => p.trim()).join('_');
               if (importRow[colName] !== undefined && importRow[colName] !== null) {
                 newItems[key] = String(importRow[colName]);
               }
             }
          });
          
          const numApts = importRow['Số căn'] && importRow['Số căn'] !== '-' ? String(importRow['Số căn']) : '';
          const existingIdx = newTargetMatrix.findIndex(r => String(r.floor).trim() === floorName);
          
          if (existingIdx !== -1) {
             newTargetMatrix[existingIdx] = {
               ...newTargetMatrix[existingIdx],
               numApts: numApts || newTargetMatrix[existingIdx].numApts,
               items: { ...newTargetMatrix[existingIdx].items, ...newItems }
             };
          } else {
             newTargetMatrix.push({ floor: floorName, numApts, items: newItems });
          }
        });
        
        return {
          paymentMatrix: {
            ...state.paymentMatrix,
            [projectName]: newBaseMatrix,
            [matrixKey]: newTargetMatrix
          }
        };
      });
        get().syncMatrixDataToSupabase(projectName);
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

      syncAttendanceSheetToSupabase: (projectName) => {
        if (attendanceSyncTimeouts[projectName]) {
          clearTimeout(attendanceSyncTimeouts[projectName]);
        }
        attendanceSyncTimeouts[projectName] = setTimeout(async () => {
          const state = get();
          const sheet = state.attendanceSheets[projectName] || { rows: [], customTeams: [], inactiveTeams: [] };
          try {
            const payload = {
              project_name: projectName,
              rows: sheet.rows || [],
              custom_teams: sheet.customTeams || [],
              inactive_teams: sheet.inactiveTeams || [],
              updated_at: new Date().toISOString()
            };
            
            const { data: existing } = await supabase.from('attendance_sheets').select('id').eq('project_name', projectName).maybeSingle();
            let error = null;
            
            if (existing) {
              const res = await supabase.from('attendance_sheets').update(payload).eq('project_name', projectName);
              error = res.error;
              if (error && (error.code === '42703' || error.message?.includes('inactive_teams'))) {
                delete payload.inactive_teams;
                await supabase.from('attendance_sheets').update(payload).eq('project_name', projectName);
              }
            } else {
              const res = await supabase.from('attendance_sheets').insert([payload]);
              error = res.error;
              if (error && (error.code === '42703' || error.message?.includes('inactive_teams'))) {
                delete payload.inactive_teams;
                await supabase.from('attendance_sheets').insert([payload]);
              }
            }
            
            if (error) {
              console.warn('Supabase attendance sheet sync warning:', error.message);
            }
          } catch (err) {
            // Fall back gracefully if table does not exist
          }
        }, 3000);
      }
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
  const projects = useStore((state) => state.projects);
  const currentUser = useStore((state) => state.currentUser);
  
  if (!currentUser) return projects;
  
  const role = currentUser.role || '';
  if (['ADMIN', 'GIÁM ĐỐC', 'QS', 'QSA'].includes(role.toUpperCase())) {
    return projects;
  }
  
  const uName = (currentUser.name || '').trim().toLowerCase();
  return projects.filter(p => {
    const chtList = (Array.isArray(p.cht) ? p.cht : (p.cht ? [p.cht] : [])).map(s => (s || '').toString().trim().toLowerCase());
    const gsList = (Array.isArray(p.gs) ? p.gs : (p.gs ? [p.gs] : [])).map(s => (s || '').toString().trim().toLowerCase());
    const gshtList = (Array.isArray(p.gsht) ? p.gsht : (p.gsht ? [p.gsht] : [])).map(s => (s || '').toString().trim().toLowerCase());
    return chtList.includes(uName) || gsList.includes(uName) || gshtList.includes(uName);
  });
};

/**
 * Checks if current user is allowed to manage (create, edit, delete) members of a specific team.
 * Rule: GSHT is ONLY allowed to create/manage members for teams working on projects assigned to that GSHT.
 * Other roles (ADMIN, GIÁM ĐỐC, QS, CHT, etc.) retain their full management capabilities.
 */
export const canUserManageTeamMembers = (currentUser, team, allProjects) => {
  if (!currentUser) return false;
  const role = (currentUser.role || '').toUpperCase();
  if (role !== 'GSHT') {
    return true;
  }
  if (!team) return false;

  const uName = (currentUser.name || '').trim().toLowerCase();
  
  // Find projects assigned to this GSHT
  const assignedProjects = (allProjects || []).filter(p => {
    const chtList = (Array.isArray(p.cht) ? p.cht : (p.cht ? [p.cht] : [])).map(s => (s || '').toString().trim().toLowerCase());
    const gsList = (Array.isArray(p.gs) ? p.gs : (p.gs ? [p.gs] : [])).map(s => (s || '').toString().trim().toLowerCase());
    const gshtList = (Array.isArray(p.gsht) ? p.gsht : (p.gsht ? [p.gsht] : [])).map(s => (s || '').toString().trim().toLowerCase());
    return chtList.includes(uName) || gsList.includes(uName) || gshtList.includes(uName);
  });

  const assignedProjectNames = assignedProjects.map(p => (p.name || '').trim().toLowerCase());
  if (assignedProjectNames.length === 0) return false;

  // Extract projects assigned to this team
  let teamProjs = [];
  if (Array.isArray(team.projects) && team.projects.length > 0) {
    teamProjs = team.projects.flatMap(p => typeof p === 'string' ? p.split(',') : p);
  } else if (team.projectName || team.project_name) {
    teamProjs = (team.projectName || team.project_name).split(',');
  }

  const normalizedTeamProjs = teamProjs.map(s => (s || '').trim().toLowerCase()).filter(Boolean);
  
  // Check if team has at least one project that matches the GSHT's assigned projects
  return normalizedTeamProjs.some(tp => assignedProjectNames.includes(tp));
};

