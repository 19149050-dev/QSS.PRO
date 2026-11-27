'use client';

import { Fragment, useMemo, useState, useRef, useEffect } from 'react';
import { ClipboardList, FileClock, Layers3, Boxes, Plus, RotateCcw, Trash2, FileDown, Printer, X, SlidersHorizontal, UserCheck, FileBarChart, ChevronDown, AlertTriangle, PackageCheck, Paperclip, FileText, Loader2 } from 'lucide-react';
import { useStore, useAllowedProjects } from '@/store/useStore';
import * as XLSX from 'xlsx-js-style';
import PaymentMatrix, { PaymentMatrixFilters } from '@/components/PaymentMatrix';
import ExportEntriesModal from '@/components/Modals/ExportEntriesModal';
import AddExportEntryModal from '@/components/Modals/AddExportEntryModal';
import ExportReportModal from '@/components/Modals/ExportReportModal';
import EnterPOModal from '@/components/Modals/EnterPOModal';
import OrderMaterialModal from '@/components/Modals/OrderMaterialModal';
import AttendanceReportModal from '@/components/Modals/AttendanceReportModal';
import MaterialReportModal from '@/components/Modals/MaterialReportModal';

const TAB_ITEMS = {
  planned: { label: 'IPC Dự kiến', icon: FileClock, type: 'team', hint: 'Kế hoạch thanh toán thầu phụ' },
  actual: { label: 'IPC Thực', icon: ClipboardList, type: 'ipc', hint: 'Hồ sơ thanh toán đã triển khai' },
  materials: { label: 'Nhận Vật Tư', icon: Boxes, type: 'materials', hint: 'Theo dõi vật tư theo từng công trình' },
  export_materials: { label: 'Xuất Vật Tư', icon: Boxes, type: 'materials', hint: 'Theo dõi xuất vật tư theo từng công trình' },
  attendance: { label: 'Điểm Danh Đội', icon: UserCheck, type: 'materials', hint: 'Theo dõi điểm danh tổ đội theo từng công trình' }
};

const parseNumber = (value) => {
  if (value === '' || value === null || value === undefined) return 0;
  const normalized = String(value).replace(/,/g, '').trim();
  const num = parseFloat(normalized);
  return Number.isFinite(num) ? num : 0;
};

const getDefaultDinhMuc = (name = '') => {
  if (!name) return '';
  const upper = name.trim().toUpperCase();
  
  if (upper.includes('BỘT') || upper.includes('BOT')) {
    return '25';
  }
  if (upper.includes('LÓT') || upper.includes('LOT')) {
    if (upper.includes('A300')) return '300';
    return '200';
  }
  if (upper.includes('PHỦ') || upper.includes('PHU') || upper.includes('SƠN PHỦ') || upper.includes('SON PHU')) {
    return '100';
  }
  return '';
};

const formatCell = (value) => (value === '' || value === null || value === undefined ? '' : value);

export default function IpcMatrixPage({ mode = 'planned' }) {
  const { currentUser, activeProject, setActiveProject, materialSheets, setMaterialSheet, openGlobalPrompt, openGlobalAlert, openGlobalConfirm, teams, addMaterialOrder } = useStore();
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isAddExportModalOpen, setIsAddExportModalOpen] = useState(false);
  const [isExportReportModalOpen, setIsExportReportModalOpen] = useState(false);
  const [isPOModalOpen, setIsPOModalOpen] = useState(false);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [isDinhMucModalOpen, setIsDinhMucModalOpen] = useState(false);
  const [isAttendanceReportModalOpen, setIsAttendanceReportModalOpen] = useState(false);
  const [isMaterialReportModalOpen, setIsMaterialReportModalOpen] = useState(false);

  const [dinhMucDraft, setDinhMucDraft] = useState({});
  const [unitDraft, setUnitDraft] = useState({});
  const [priceDraft, setPriceDraft] = useState({});
  const [selectedRow, setSelectedRow] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedIpcFilter, setSelectedIpcFilter] = useState('ALL');
  const [selectedPOFilter, setSelectedPOFilter] = useState('ALL');

  const projects = useAllowedProjects();

  const selectedProject = (activeProject && projects.some((p) => p.name === activeProject))
    ? activeProject
    : projects[0]?.name || '';

  const activeTab = useMemo(() => TAB_ITEMS[mode] || TAB_ITEMS.planned, [mode]);
  const Icon = activeTab.icon;

  // Material / Attendance Logic
  const isExport = mode === 'export_materials';
  const isAttendance = mode === 'attendance';
  const { paymentMatrix } = useStore.getState();

  const uniqueIpcs = useMemo(() => {
    const ipcs = new Set();
    if (activeTab.type === 'ipc') {
      const ipcMatrix = paymentMatrix[`${selectedProject}_ipc`] || [];
      ipcMatrix.forEach(row => {
        Object.values(row.items || {}).forEach(val => {
          if (val && typeof val === 'string') {
            val.split(' + ').forEach(part => {
              const match = part.match(/^([^()]+)/);
              if (match) {
                let ipcName = match[1].trim();
                ipcName = ipcName.replace(/(IPC|ĐỢT|DOT)[^\d]*(\d+)/gi, (m, p1, p2) => `IPC ${p2.padStart(2, '0')}`);
                if (ipcName.replace(/\s/g, '').toUpperCase() === 'IPC05') ipcName = 'IPC 05';
                if (ipcName.replace(/\s/g, '').toUpperCase() === 'IPC04') ipcName = 'IPC 04';
                if (ipcName.replace(/\s/g, '').toUpperCase() === 'IPC06') ipcName = 'IPC 06';
                ipcs.add(ipcName);
              }
            });
          }
        });
      });
    }
    return Array.from(ipcs).sort();
  }, [paymentMatrix, selectedProject, activeTab.type]);

  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'GIÁM ĐỐC';
  const isGiamSat = currentUser?.role === 'GIÁM SÁT';
  const isAdminOrQS = isAdmin || currentUser?.role === 'QS';
  
  const sheetKey = isAttendance ? `attendance_${selectedProject}` : selectedProject;
  const currentSheet = materialSheets[sheetKey] || { items: [], rows: [], exportRows: [], dinhMucMap: {}, unitMap: {}, ipcMap: {} };

  const allMatrixBlocks = useStore().matrixBlocks || {};
  const matrixBlocks = allMatrixBlocks[selectedProject] || [];
  const exportBlocks = isExport && matrixBlocks.length > 0 ? matrixBlocks : [{ blockName: 'DEFAULT' }];

  const projectTeams = useMemo(() => {
    if (!teams) return [];
    return teams.filter(t => {
      let projs = [];
      if (Array.isArray(t.projects) && t.projects.length > 0) {
        projs = t.projects.flatMap(p => typeof p === 'string' ? p.split(',') : p).map(s => s.trim()).filter(Boolean);
      } else {
        const nameStr = t.projectName || t.project_name || '';
        projs = nameStr.split(',').map(s => s.trim()).filter(Boolean);
      }
      return projs.includes(selectedProject);
    });
  }, [teams, selectedProject]);

  const materialItems = useMemo(() => {
    let items = currentSheet.items || [];
    if (items.length === 0) {
      if (isAttendance && projectTeams.length > 0) {
        items = projectTeams.map((t, idx) => ({
          id: t.id || `team_${t.teamName || t.team_name || idx}`,
          name: (t.teamName || t.team_name || 'ĐỘI THI CÔNG').toUpperCase()
        }));
      } else {
        items = Array.from({ length: 8 }, (_, i) => {
          return { id: `col_${i}`, name: '' };
        });
      }
    }
    return items;
  }, [currentSheet.items, isAttendance, projectTeams]);

  const materialRows = isExport 
    ? (currentSheet.exportRows || []).filter(row => row.date && row.date.trim() !== '') 
    : (currentSheet.rows || []);

  const uniquePOs = useMemo(() => {
    const pos = new Set();
    if (!isExport && !isAttendance) {
      (currentSheet.rows || []).forEach(r => {
        materialItems.forEach(item => {
          const val = r.values?.[item.id];
          if (val) {
            const match1 = String(val.order || '').match(/\((PO.*?)\)/i);
            if (match1) pos.add(match1[1].toUpperCase());
            const match2 = String(val.received || '').match(/\((PO.*?)\)/i);
            if (match2) pos.add(match2[1].toUpperCase());
          }
        });
      });
    }
    return Array.from(pos).sort();
  }, [currentSheet.rows, materialItems, isExport, isAttendance]);

  const filteredMaterialRows = useMemo(() => {
    let rows = materialRows;
    if (selectedPOFilter !== 'ALL' && !isExport && !isAttendance) {
      rows = rows.reduce((acc, r) => {
        let hasPO = false;
        const newValues = {};
        
        materialItems.forEach(item => {
          const val = r.values?.[item.id];
          if (val) {
            const strOrder = String(val.order || '');
            const strReceived = String(val.received || '');
            const matchOrder = strOrder.match(/\((PO.*?)\)/i);
            const matchReceived = strReceived.match(/\((PO.*?)\)/i);
            
            const isOrderMatch = matchOrder && matchOrder[1].toUpperCase() === selectedPOFilter;
            const isReceivedMatch = matchReceived && matchReceived[1].toUpperCase() === selectedPOFilter;
            
            // If the cell doesn't have an explicit PO in one field, but matches in the other, we keep it
            // Or if they don't explicitly write PO in 'received', but 'order' matches, we keep the received value too.
            // But if it explicitly has a DIFFERENT PO, we might want to hide it?
            // Usually, if a cell is associated with the selected PO, we keep the cell.
            if (isOrderMatch || isReceivedMatch) {
              hasPO = true;
              newValues[item.id] = val;
            } else if (!matchOrder && !matchReceived) {
               // If neither has PO explicitly, how do we know? We don't keep it because it doesn't match the filter.
            }
          }
        });

        if (hasPO) {
          acc.push({ ...r, values: newValues });
        }
        return acc;
      }, []);
    }
    return rows;
  }, [materialRows, selectedPOFilter, isExport, isAttendance, materialItems]);

  const sortedMaterialRows = [...filteredMaterialRows].sort((a, b) => {
    if (isExport) {
      const parseFloor = (str) => {
        if (!str) return -Infinity;
        const num = parseInt(String(str).replace(/[^0-9]/g, ''), 10);
        return isNaN(num) ? -Infinity : num;
      };
      return parseFloor(a.date) - parseFloor(b.date);
    }
    const parseDate = (d) => {
      if (!d) return Infinity; // Các dòng trống ngày sẽ nằm ở cuối
      const parts = d.split('/');
      if (parts.length === 3) {
        return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`).getTime();
      }
      return Infinity;
    };
    return parseDate(a.date) - parseDate(b.date);
  });

  const [receiptPdfProgress, setReceiptPdfProgress] = useState(null);
  const [isReceiptMenuOpen, setIsReceiptMenuOpen] = useState(false);
  const receiptMenuRef = useRef(null);

  useEffect(() => {
    if (!isReceiptMenuOpen) return;
    const onDown = (e) => {
      if (receiptMenuRef.current && !receiptMenuRef.current.contains(e.target)) setIsReceiptMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [isReceiptMenuOpen]);

  // PO của 1 ô nhận: ưu tiên mã PO ghi ở ô Nhận, nếu không có thì lấy theo ô Yêu cầu cùng dòng
  const getCellPO = (cell) => {
    const m = String(cell?.received || '').match(/\((PO.*?)\)/i) || String(cell?.order || '').match(/\((PO.*?)\)/i);
    return m ? m[1].toUpperCase() : '';
  };

  // Đếm số phiếu đã upload theo từng PO để hiện trong menu
  const receiptCountByPO = useMemo(() => {
    const map = {};
    let total = 0;
    if (isExport || isAttendance) return { map, total };
    (currentSheet.rows || []).forEach(r => {
      materialItems.forEach(item => {
        const cell = r.values?.[item.id];
        const n = (cell?.receivedFiles || []).length;
        if (!n) return;
        total += n;
        const po = getCellPO(cell) || '(Không có PO)';
        map[po] = (map[po] || 0) + n;
      });
    });
    return { map, total };
  }, [currentSheet.rows, materialItems, isExport, isAttendance]);

  const handleExportReceiptsPdf = async (po = 'ALL') => {
    setIsReceiptMenuOpen(false);
    if (receiptPdfProgress) return;
    const { collectReceipts, buildReceiptsPdf } = await import('@/utils/receiptPdf');
    const sourceRows = po === 'ALL'
      ? (currentSheet.rows || [])
      : (currentSheet.rows || []).map(r => {
          const values = {};
          materialItems.forEach(item => {
            const cell = r.values?.[item.id];
            if (cell && getCellPO(cell) === po) values[item.id] = cell;
          });
          return { ...r, values };
        });
    const receipts = collectReceipts(sourceRows, materialItems);
    if (receipts.length === 0) {
      openGlobalAlert(
        po !== 'ALL'
          ? `Chưa có chứng từ nào được upload cho ${po}.`
          : 'Chưa có chứng từ nào được upload ở các ô Nhận.',
        'Tổng phiếu yêu cầu'
      );
      return;
    }
    // Mở tab trước để không bị trình duyệt chặn popup
    const win = window.open('', '_blank');
    if (win) win.document.write('<p style="font-family:sans-serif;padding:24px">Đang tạo file PDF tổng phiếu yêu cầu...</p>');
    setReceiptPdfProgress({ done: 0, total: receipts.length });
    try {
      const { blob, failed } = await buildReceiptsPdf(receipts, {
        projectName: selectedProject,
        onProgress: (done, total) => setReceiptPdfProgress({ done, total })
      });
      const url = URL.createObjectURL(blob);
      const fileName = `Tong_phieu_yeu_cau_${selectedProject}${po !== 'ALL' ? `_${po}` : ''}.pdf`;
      if (win) {
        win.location.href = url;
      } else {
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
      if (failed.length) {
        openGlobalAlert(`Có ${failed.length} file không đọc được (đã đánh dấu trong PDF):\n${failed.map(f => `• ${f.date} - ${f.itemName}: ${f.file.name}`).join('\n')}`, 'Tổng phiếu yêu cầu');
      }
    } catch (err) {
      console.error('Lỗi tạo PDF tổng phiếu:', err);
      if (win) win.close();
      openGlobalAlert(`Không tạo được file PDF: ${err?.message || err}`, 'Lỗi');
    } finally {
      setReceiptPdfProgress(null);
    }
  };

  const handleUpdateName = (colId, newName) => {
    const nextItems = materialItems.map(item => item.id === colId ? { ...item, name: newName } : item);
    setMaterialSheet(sheetKey, { ...currentSheet, items: nextItems });
  };

  const handleRemoveColumn = (colId) => {
    openGlobalPrompt("Vui lòng nhập mật khẩu để xác nhận xóa:", (pwd) => {
      if (pwd === null) return;
      if (pwd !== currentUser?.password && pwd !== '0000') {
        openGlobalAlert('Mật khẩu không đúng!', 'Lỗi bảo mật');
        return;
      }
      openGlobalConfirm("Bạn có chắc chắn muốn xóa cột này? Toàn bộ dữ liệu của cột này sẽ bị mất.", () => {
        const nextItems = materialItems.filter(item => item.id !== colId);
        setMaterialSheet(sheetKey, { ...currentSheet, items: nextItems });
      }, "Xác nhận xóa");
    }, '', 'Xác thực bảo mật', 'password');
  };

  const handleUpdateRowDate = (rowId, date) => {
    const nextRows = materialRows.map(row => row.id === rowId ? { ...row, date } : row);
    setMaterialSheet(sheetKey, { ...currentSheet, [isExport ? 'exportRows' : 'rows']: nextRows });
  };

  const handleUpdateCell = (rowId, colId, field, value, extraFields = null) => {
    if (field === 'order' && !isExport && value) {
      const match = String(value).match(/\((PO.*?)\)/i);
      if (match) {
        const po = match[1].toUpperCase();
        const isDuplicate = materialRows.some(r => {
          if (r.id === rowId) return false;
          const rVal = String(r.values?.[colId]?.order || '');
          const rMatch = rVal.match(/\((PO.*?)\)/i);
          return rMatch && rMatch[1].toUpperCase() === po;
        });
        if (isDuplicate) {
          openGlobalAlert(`Mã ${po} đã tồn tại trong cột này. Mỗi cột không được trùng mã PO.`, 'Lỗi trùng PO');
          return;
        }
      }
    }

    const now = new Date();
    const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')} ${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()}`;
    const userStr = currentUser?.name || currentUser?.username || 'Unknown';

    const nextRows = materialRows.map(row => {
      if (row.id === rowId) {
        return {
          ...row,
          values: {
            ...(row.values || {}),
            [colId]: {
              ...(row.values?.[colId] || { order: '', received: '' }),
              [field]: value,
              [`${field}UpdatedBy`]: userStr,
              [`${field}UpdatedAt`]: timeStr,
              ...(extraFields || {})
            }
          }
        };
      }
      return row;
    });
    setMaterialSheet(sheetKey, { ...currentSheet, [isExport ? 'exportRows' : 'rows']: nextRows });
  };

  const handleUpdateIpc = (colId, value) => {
    const currentIpcMap = currentSheet.ipcMap || {};
    const nextIpcMap = {
      ...currentIpcMap,
      [colId]: value
    };
    setMaterialSheet(sheetKey, { ...currentSheet, ipcMap: nextIpcMap });
  };

  const handleEditIpc = (item, currentValue) => {
    openGlobalPrompt(
      `Nhập khối lượng IPC cho ${item.name || (isAttendance ? 'tổ đội này' : 'vật tư này')}:`,
      (newVal) => {
        if (newVal !== null) {
          handleUpdateIpc(item.id, newVal);
        }
      },
      currentValue || '',
      'Nhập IPC',
      'text',
      false
    );
  };

  const handleEditName = (item) => {
    openGlobalPrompt(isAttendance ? 'Nhập tên tổ đội:' : 'Nhập tên vật tư:', (newName) => {
      if (newName !== null) {
        handleUpdateName(item.id, newName);
      }
    }, item.name);
  };

  const handleEditDate = (row) => {
    if (isExport) {
      openGlobalPrompt(`Nhập tầng:`, (newVal) => {
        if (newVal !== null) {
          handleUpdateRowDate(row.id, newVal);
        }
      }, row.date || '', 'Nhập Tầng', 'text', false, null, () => {
        openGlobalPrompt("Vui lòng nhập mật khẩu để xác nhận xóa:", (pwd) => {
          if (pwd === null) return;
          if (pwd !== currentUser?.password && pwd !== '0000') {
            openGlobalAlert('Mật khẩu không đúng!', 'Lỗi bảo mật');
            return;
          }
          openGlobalConfirm('Bạn có chắc chắn muốn xóa tầng này?', () => {
            const nextRows = (currentSheet.exportRows || []).filter(r => r.id !== row.id);
            setMaterialSheet(sheetKey, { ...currentSheet, exportRows: nextRows });
          }, 'Xác nhận xóa tầng');
        }, '', 'Xác thực bảo mật', 'password');
      }, 'Xóa tầng');
      return;
    }

    const toISO = (dateStr) => {
      if (!dateStr) return '';
      const parts = dateStr.split('/');
      if (parts.length === 3) {
        let y = parts[2];
        if (y.length === 2) y = '20' + y;
        return `${y}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
      }
      return dateStr;
    };

    openGlobalPrompt(`Chọn ngày:`, (newDate) => {
      if (newDate !== null) {
        if (newDate) {
          const parts = newDate.split('-');
          if (parts.length === 3) {
             const y = parts[0];
             const m = parts[1];
             const d = parts[2];
             handleUpdateRowDate(row.id, `${d}/${m}/${y}`);
          } else {
             handleUpdateRowDate(row.id, newDate);
          }
        } else {
          handleUpdateRowDate(row.id, '');
        }
      }
    }, toISO(row.date), 'Chọn Ngày', 'date', false, null, () => {
      openGlobalPrompt("Vui lòng nhập mật khẩu để xác nhận xóa:", (pwd) => {
        if (pwd === null) return;
        if (pwd !== currentUser?.password && pwd !== '0000') {
          openGlobalAlert('Mật khẩu không đúng!', 'Lỗi bảo mật');
          return;
        }
        openGlobalConfirm('Bạn có chắc chắn muốn xóa dòng này?', () => {
          const listKey = isExport ? 'exportRows' : 'rows';
          const nextRows = (isExport ? (currentSheet.exportRows || []) : (currentSheet.rows || [])).filter(r => r.id !== row.id);
          setMaterialSheet(sheetKey, { ...currentSheet, [listKey]: nextRows });
        }, 'Xác nhận xóa dòng');
      }, '', 'Xác thực bảo mật', 'password');
    });
  };

  const handleEditValue = (row, item, field, currentValue) => {
    const fieldName = field === 'order' ? (isAttendance ? 'KẾ HOẠCH' : (isExport ? 'SỐ LƯỢNG' : 'YÊU CẦU (PO)')) : (isAttendance ? 'ĐIỂM DANH' : (isExport ? 'NGÀY' : 'NHẬN'));
    
    let poOptions = null;
    if (field === 'received' && !isExport && !isAttendance) {
      const pos = new Set();
      materialRows.forEach(r => {
        const val = r.values?.[item.id];
        if (val) {
           const match = String(val.order || '').match(/\((PO.*?)\)/i);
           if (match) pos.add(match[1].toUpperCase());
        }
      });
      poOptions = Array.from(pos).sort();
    }

    const updatedBy = row.values?.[item.id]?.[`${field}UpdatedBy`];
    const updatedAt = row.values?.[item.id]?.[`${field}UpdatedAt`];
    let msg = `Nhập ${fieldName.toLowerCase()} cho ${item.name || (isAttendance ? 'tổ đội này' : 'vật tư này')}:`;
    let historyInfo = null;
    if (updatedBy && updatedAt) {
      historyInfo = `Cập nhật bởi: ${updatedBy} lúc ${updatedAt}`;
    }

    const allowAttach = field === 'received' && !isExport && !isAttendance;
    const attachmentConfig = allowAttach
      ? {
          initial: row.values?.[item.id]?.receivedFiles || [],
          folder: `material-docs/${selectedProject}/${item.id}`
        }
      : null;

    // Ô vật tư đã có dữ liệu: mở ở chế độ xem, phải bấm "Chỉnh sửa" mới sửa được
    const hasData = String(currentValue ?? '').trim() !== '' || (attachmentConfig?.initial?.length > 0);
    const viewFirst = !isExport && !isAttendance && hasData;

    openGlobalPrompt(msg, (newVal, files) => {
      if (newVal !== null) {
        handleUpdateCell(row.id, item.id, field, newVal, allowAttach ? { receivedFiles: files || [] } : null);
      }
    }, currentValue || '', 'Nhập liệu', 'text', true, null, null, 'Xóa', poOptions, historyInfo, attachmentConfig, viewFirst);
  };

  const addRow = () => {
    let defaultDate = '';
    if (isExport && materialRows.length > 0) {
      let maxFloor = -Infinity;
      materialRows.forEach(row => {
        if (row.date) {
          const num = parseInt(String(row.date).replace(/[^0-9]/g, ''), 10);
          if (!isNaN(num) && num > maxFloor) {
            maxFloor = num;
          }
        }
      });
      if (maxFloor !== -Infinity) {
        defaultDate = `Tầng ${String(maxFloor + 1).padStart(2, '0')}`;
      } else {
        defaultDate = 'Tầng 01';
      }
    } else if (isExport && materialRows.length === 0) {
      defaultDate = 'Tầng 01';
    }

    const newRow = { id: `row-${Date.now()}`, date: defaultDate, values: {} };
    setMaterialSheet(sheetKey, { ...currentSheet, [isExport ? 'exportRows' : 'rows']: [...materialRows, newRow] });
  };

  const addMultipleRows = () => {
    openGlobalPrompt('Nhập số lượng tầng muốn thêm (VD: 5):', (val) => {
      if (val === null) return;
      const count = parseInt(val, 10);
      if (isNaN(count) || count <= 0) {
        openGlobalAlert('Vui lòng nhập một số hợp lệ lớn hơn 0.', 'Lỗi nhập liệu');
        return;
      }
      if (count > 50) {
        openGlobalAlert('Số lượng tầng thêm một lúc không được vượt quá 50.', 'Lỗi nhập liệu');
        return;
      }

      let maxFloor = 0;
      if (materialRows.length > 0) {
        materialRows.forEach(row => {
          if (row.date) {
            const num = parseInt(String(row.date).replace(/[^0-9]/g, ''), 10);
            if (!isNaN(num) && num > maxFloor) {
              maxFloor = num;
            }
          }
        });
      }

      const newRows = [];
      const timestamp = Date.now();
      for (let i = 1; i <= count; i++) {
        const floorNum = maxFloor + i;
        newRows.push({
          id: `row-${timestamp}-${i}`,
          date: `Tầng ${String(floorNum).padStart(2, '0')}`,
          values: {}
        });
      }

      setMaterialSheet(sheetKey, { ...currentSheet, exportRows: [...materialRows, ...newRows] });
    }, '', 'Thêm nhiều tầng', 'number');
  };

  const handlePOModalSubmit = (poName, quantities, date) => {
    let newDate = '';
    if (date) {
      const parts = date.split('-');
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
      const q = quantities[item.id];
      if (q) {
        values[item.id] = {
          order: `${q} (${poName})`,
          received: '',
          orderUpdatedBy: userStr,
          orderUpdatedAt: timeStr
        };
      }
    });

    const newRow = { id: newRowId, date: newDate, values };
    const listKey = isExport ? 'exportRows' : 'rows';
    setMaterialSheet(sheetKey, { 
      ...currentSheet, 
      [listKey]: [...(isExport ? (currentSheet.exportRows || []) : (currentSheet.rows || [])), newRow] 
    });
  };

  const addColumn = () => {
    const newItem = { id: `mat-${Date.now()}`, name: '' };
    setMaterialSheet(sheetKey, { ...currentSheet, items: [...materialItems, newItem] });
  };

  const resetData = () => {
    if (currentUser?.role !== 'ADMIN' && currentUser?.role !== 'GIÁM ĐỐC' && currentUser?.username !== '@admin') {
      openGlobalAlert('Chỉ tài khoản Quản trị mới có quyền xóa dữ liệu!', 'Lỗi phân quyền');
      return;
    }
    openGlobalPrompt("Vui lòng nhập mật khẩu Admin để xác nhận xóa dữ liệu:", (pwd) => {
      if (pwd === null) return;
      if (pwd !== currentUser?.password && pwd !== '0000') {
        openGlobalAlert('Mật khẩu không đúng!', 'Lỗi bảo mật');
        return;
      }
      openGlobalConfirm("Bạn có chắc chắn muốn xóa toàn bộ dữ liệu của tab này?", () => {
        setMaterialSheet(sheetKey, { ...currentSheet, [isExport ? 'exportRows' : 'rows']: [] });
      }, "Cảnh báo xóa dữ liệu");
    }, '', 'Xác thực bảo mật', 'password');
  };

  const totals = useMemo(() => materialItems.reduce((acc, item) => {
    acc[item.id] = (currentSheet.rows || []).reduce((sum, row) => {
      const value = row.values?.[item.id] || {};
      // For materials, "received" is the amount received.
      return sum + parseNumber(value.received);
    }, 0);
    return acc;
  }, {}), [materialItems, currentSheet.rows]);

  const exportTotals = useMemo(() => materialItems.reduce((acc, item) => {
    acc[item.id] = (currentSheet.exportRows || []).reduce((sum, row) => {
      const cellData = row.values?.[item.id];
      if (Array.isArray(cellData)) {
        return sum + cellData.reduce((s, entry) => {
          let entryTotal = parseNumber(entry.quantity);
          if (entry.quantities) {
            Object.values(entry.quantities).forEach(q => {
              entryTotal += parseNumber(q);
            });
          }
          return s + entryTotal;
        }, 0);
      }
      return sum;
    }, 0);
    return acc;
  }, {}), [materialItems, currentSheet.exportRows]);

  const orderTotals = useMemo(() => materialItems.reduce((acc, item) => {
    acc[item.id] = (currentSheet.rows || []).reduce((sum, row) => {
      const value = row.values?.[item.id] || {};
      return sum + parseNumber(value.order);
    }, 0);
    return acc;
  }, {}), [materialItems, currentSheet.rows]);

  const remainingByMaterial = (itemId) => parseNumber(orderTotals[itemId]) - parseNumber(totals[itemId]);

  const handleReportPO = (tab = 'shortage') => {
    setMaterialReportTab(tab);
    setIsMaterialReportModalOpen(true);
  };

  const handleExportExcel = () => {
    const table = document.getElementById('material-table');
    if (!table) return;
    const wb = XLSX.utils.table_to_book(table, { sheet: 'Sheet1' });
    const ws = wb.Sheets['Sheet1'];
    const range = XLSX.utils.decode_range(ws['!ref']);
    
    const headerColors = [
      "3B82F6", "10B981", "A855F7", "F59E0B",
      "F43F5E", "06B6D4", "6366F1", "F97316"
    ];

    for (let R = range.s.r; R <= range.e.r; ++R) {
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const cellRef = XLSX.utils.encode_cell({ c: C, r: R });
        const cell = ws[cellRef];
        if (!cell) continue;
        
        const baseStyle = {
          alignment: { horizontal: "center", vertical: "center", wrapText: true },
          border: {
            top: { style: "thin", color: { rgb: "000000" } },
            bottom: { style: "thin", color: { rgb: "000000" } },
            left: { style: "thin", color: { rgb: "000000" } },
            right: { style: "thin", color: { rgb: "000000" } },
          },
          font: { sz: 10, name: "Arial" }
        };

        if (R === 0) {
          if (C === 0) {
            cell.s = { ...baseStyle, font: { bold: true }, fill: { fgColor: { rgb: "FFFFFF" } } };
          } else {
            const materialIndex = Math.floor((C - 1) / 2);
            const color = headerColors[materialIndex % headerColors.length];
            cell.s = { ...baseStyle, font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: color } } };
          }
        } else if (R === 1) {
          if (C === 0) {
             cell.s = { ...baseStyle, font: { bold: true } };
          } else if (C % 2 === 1) {
             cell.s = { ...baseStyle, font: { bold: true, color: { rgb: "78350F" } }, fill: { fgColor: { rgb: "FFFAF0" } } };
          } else {
             cell.s = { ...baseStyle, font: { bold: true, color: { rgb: "064E3B" } }, fill: { fgColor: { rgb: "F2FBF3" } } };
          }
        } else if (R === range.e.r - 1) { 
          if (C === 0) {
             cell.s = { ...baseStyle, font: { bold: true } };
          } else if (C % 2 === 1) {
             cell.s = { ...baseStyle, font: { bold: true, color: { rgb: "78350F" } }, fill: { fgColor: { rgb: "FDE68A" } } };
          } else {
             cell.s = { ...baseStyle, font: { bold: true, color: { rgb: "064E3B" } }, fill: { fgColor: { rgb: "A7F3D0" } } };
          }
        } else if (R === range.e.r) { 
          if (C === 0) {
             cell.s = { ...baseStyle, font: { bold: true } };
          } else {
             const val = parseInt(cell.v, 10) || 0;
             if (val > 0) {
               cell.s = { ...baseStyle, font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "F87171" } } };
             } else {
               cell.s = { ...baseStyle, font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "4ADE80" } } };
             }
          }
        } else {
          if (C === 0) {
            cell.s = { ...baseStyle };
          } else if (C % 2 === 1) {
            cell.s = { ...baseStyle, font: { color: { rgb: "78350F" } }, fill: { fgColor: { rgb: "FFFAF0" } } };
          } else {
            cell.s = { ...baseStyle, font: { color: { rgb: "064E3B" } }, fill: { fgColor: { rgb: "F2FBF3" } } };
          }
        }
      }
    }
    
    ws['!cols'] = [{ wch: 18 }];
    for (let c = 1; c <= range.e.c; c++) {
      ws['!cols'].push({ wch: 12 });
    }
    
    XLSX.writeFile(wb, `${activeTab.label}_${selectedProject}.xlsx`);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleOpenDinhMucModal = () => {
    const initialDraft = { ...(currentSheet.dinhMucMap || {}) };
    const initialUnitDraft = { ...(currentSheet.unitMap || {}) };
    const initialPriceDraft = { ...(currentSheet.priceMap || {}) };
    materialItems.forEach(item => {
      if (initialDraft[item.id] === undefined || initialDraft[item.id] === '') {
        const defaultVal = getDefaultDinhMuc(item.name);
        if (defaultVal) {
          initialDraft[item.id] = defaultVal;
        }
      }
      if (initialUnitDraft[item.id] === undefined) {
        initialUnitDraft[item.id] = '';
      }
      if (initialPriceDraft[item.id] === undefined) {
        initialPriceDraft[item.id] = '';
      }
    });
    setDinhMucDraft(initialDraft);
    setUnitDraft(initialUnitDraft);
    setPriceDraft(initialPriceDraft);
    setIsDinhMucModalOpen(true);
  };

  return (
    <div className="pb-12">
      {activeTab.type === 'materials' && (
        <style>{`
          @media print {
            body * {
              visibility: hidden;
            }
            #print-section, #print-section * {
              visibility: visible;
            }
            #print-section {
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
            }
            .overflow-x-auto {
              overflow: visible !important;
            }
          }
        `}</style>
      )}
      <div className="space-y-6 p-8 w-full">
        {(activeTab.type !== 'team' && activeTab.type !== 'ipc') && (
          <div className="flex flex-col gap-3 sm:gap-4 sm:flex-row sm:items-center">
            <select
              value={selectedProject}
              onChange={(e) => setActiveProject(e.target.value)}
              className="min-w-[140px] sm:min-w-[180px] rounded-lg sm:rounded-xl border border-gray-200 bg-white px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-bold text-gray-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {projects.map((project) => (
                <option key={project.id} value={project.name}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className={(activeTab.type === 'team' || activeTab.type === 'ipc') ? "" : "rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"}>
          {!selectedProject ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center text-sm text-slate-500">
              Chưa có công trình nào để hiển thị.
            </div>
          ) : (
            <div className="mt-4 border-t border-slate-100 pt-4">
              {mode === 'materials' || mode === 'export_materials' ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    {isExport ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setIsAddExportModalOpen(true)}
                          className="inline-flex items-center gap-1 sm:gap-2 rounded-md sm:rounded-xl bg-emerald-600 px-2.5 py-1 sm:px-4 sm:py-2 text-[11px] sm:text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                        >
                          <Plus className="h-3 w-3 sm:h-4 sm:w-4" />
                          Nhập xuất vật tư
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsExportReportModalOpen(true)}
                          className="inline-flex items-center gap-1 sm:gap-2 rounded-md sm:rounded-xl bg-indigo-600 px-2.5 py-1 sm:px-4 sm:py-2 text-[11px] sm:text-sm font-semibold text-white hover:bg-indigo-700 whitespace-nowrap"
                        >
                          <FileBarChart className="h-3 w-3 sm:h-4 sm:w-4" />
                          Báo cáo
                        </button>
                        {isAdminOrQS && (
                          <button
                            type="button"
                            onClick={handleOpenDinhMucModal}
                            className="inline-flex items-center gap-1 sm:gap-2 rounded-md sm:rounded-xl border border-indigo-300 bg-indigo-50 px-2.5 py-1 sm:px-4 sm:py-2 text-[11px] sm:text-sm font-bold text-indigo-700 hover:bg-indigo-100 shadow-sm transition whitespace-nowrap"
                          >
                            <SlidersHorizontal className="h-3 w-3 sm:h-4 sm:w-4" />
                            CẤU HÌNH VẬT TƯ
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={addRow}
                        className="inline-flex items-center gap-1 sm:gap-2 rounded-md sm:rounded-xl bg-emerald-600 px-2.5 py-1 sm:px-4 sm:py-2 text-[11px] sm:text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                      >
                        <Plus className="h-3 w-3 sm:h-4 sm:w-4" />
                        Thêm dòng
                      </button>
                    )}
                    {!isExport && (
                      <button
                        type="button"
                        onClick={addColumn}
                        className="inline-flex items-center gap-1 sm:gap-2 rounded-md sm:rounded-xl bg-indigo-600 px-2.5 py-1 sm:px-4 sm:py-2 text-[11px] sm:text-sm font-semibold text-white hover:bg-indigo-700 whitespace-nowrap"
                      >
                        <Plus className="h-3 w-3 sm:h-4 sm:w-4" />
                        Thêm cột
                      </button>
                    )}
                    {isAttendance && (
                      <button
                        type="button"
                        onClick={() => setIsAttendanceReportModalOpen(true)}
                        className="inline-flex items-center gap-1 sm:gap-2 rounded-md sm:rounded-xl bg-sky-600 px-2.5 py-1 sm:px-4 sm:py-2 text-[11px] sm:text-sm font-semibold text-white hover:bg-sky-700 shadow-sm whitespace-nowrap"
                      >
                        <FileBarChart className="h-3 w-3 sm:h-4 sm:w-4" />
                        Báo cáo
                      </button>
                    )}

                    {!isExport && (
                      <>
                        <button
                          type="button"
                          onClick={() => setIsPOModalOpen(true)}
                          className="inline-flex items-center gap-1 sm:gap-2 rounded-md sm:rounded-xl border border-rose-500 bg-white px-2.5 py-1 sm:px-4 sm:py-2 text-[11px] sm:text-sm font-semibold text-rose-500 hover:bg-rose-50 shadow-sm whitespace-nowrap"
                        >
                          NHẬP PO
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsOrderModalOpen(true)}
                          className="inline-flex items-center gap-1 sm:gap-2 rounded-md sm:rounded-xl border border-orange-500 bg-orange-50 px-2.5 py-1 sm:px-4 sm:py-2 text-[11px] sm:text-sm font-semibold text-orange-600 hover:bg-orange-100 shadow-sm whitespace-nowrap"
                        >
                          ĐẶT VẬT TƯ
                        </button>
                        <div className="relative">
                          <select
                            value={selectedPOFilter}
                            onChange={(e) => setSelectedPOFilter(e.target.value)}
                            className="appearance-none rounded-md sm:rounded-xl border border-cyan-500 bg-white pl-2.5 sm:pl-4 pr-6 sm:pr-8 py-1 sm:py-2 text-[11px] sm:text-sm font-bold text-cyan-600 hover:bg-cyan-50 shadow-sm focus:outline-none cursor-pointer whitespace-nowrap"
                          >
                            <option value="ALL">LỌC PO</option>
                            {uniquePOs.map(po => (
                              <option key={po} value={po}>{po}</option>
                            ))}
                          </select>
                          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-cyan-500">
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                          </div>
                        </div>
                        {!isGiamSat && (
                          <button
                            type="button"
                            onClick={() => setIsMaterialReportModalOpen(true)}
                            className="inline-flex items-center gap-1 sm:gap-2 rounded-md sm:rounded-xl border border-purple-500 bg-white px-2.5 py-1 sm:px-4 sm:py-2 text-[11px] sm:text-sm font-semibold text-purple-600 hover:bg-purple-50 shadow-sm whitespace-nowrap"
                          >
                            BÁO CÁO
                          </button>
                        )}
                        {isAdminOrQS && (
                          <button
                            type="button"
                            onClick={handleOpenDinhMucModal}
                            className="inline-flex items-center gap-1 sm:gap-2 rounded-md sm:rounded-xl border border-indigo-300 bg-indigo-50 px-2.5 py-1 sm:px-4 sm:py-2 text-[11px] sm:text-sm font-bold text-indigo-700 hover:bg-indigo-100 shadow-sm transition whitespace-nowrap"
                          >
                            <SlidersHorizontal className="h-3 w-3 sm:h-4 sm:w-4" />
                            CẤU HÌNH VẬT TƯ
                          </button>
                        )}
                        {!isAttendance && (
                          <div className="relative" ref={receiptMenuRef}>
                            <button
                              type="button"
                              onClick={() => setIsReceiptMenuOpen(o => !o)}
                              disabled={!!receiptPdfProgress}
                              title="Gộp chứng từ đã upload thành 1 file PDF theo thứ tự ngày"
                              className="inline-flex items-center gap-1 sm:gap-2 rounded-md sm:rounded-xl border border-red-500 bg-white px-2.5 py-1 sm:px-4 sm:py-2 text-[11px] sm:text-sm font-semibold text-red-600 hover:bg-red-50 shadow-sm whitespace-nowrap disabled:opacity-70"
                            >
                              {receiptPdfProgress
                                ? <Loader2 className="h-3 w-3 sm:h-4 sm:w-4 animate-spin" />
                                : <FileText className="h-3 w-3 sm:h-4 sm:w-4" />}
                              {receiptPdfProgress
                                ? `ĐANG TẠO ${receiptPdfProgress.done}/${receiptPdfProgress.total}`
                                : 'TỔNG PHIẾU YÊU CẦU'}
                              {!receiptPdfProgress && <ChevronDown className={`h-3 w-3 sm:h-4 sm:w-4 transition-transform ${isReceiptMenuOpen ? 'rotate-180' : ''}`} />}
                            </button>
                            {isReceiptMenuOpen && (
                              <div className="absolute left-0 top-full mt-1 z-50 w-64 rounded-xl border border-slate-200 bg-white shadow-xl py-1 text-sm">
                                <button
                                  type="button"
                                  onClick={() => handleExportReceiptsPdf('ALL')}
                                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left font-semibold text-slate-800 hover:bg-red-50"
                                >
                                  <span>Xuất toàn bộ</span>
                                  <span className="text-xs font-bold text-red-600 bg-red-50 rounded-full px-2 py-0.5">{receiptCountByPO.total} phiếu</span>
                                </button>
                                <div className="my-1 border-t border-slate-100" />
                                <div className="px-3 pt-1 pb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Xuất theo PO</div>
                                <div className="max-h-64 overflow-y-auto">
                                  {uniquePOs.length === 0 && (
                                    <div className="px-3 py-2 text-xs text-slate-400">Chưa có PO nào</div>
                                  )}
                                  {uniquePOs.map(po => {
                                    const n = receiptCountByPO.map[po] || 0;
                                    return (
                                      <button
                                        key={po}
                                        type="button"
                                        onClick={() => handleExportReceiptsPdf(po)}
                                        className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-red-50 ${n ? 'text-slate-800' : 'text-slate-400'}`}
                                      >
                                        <span className="font-medium">{po}</span>
                                        <span className="text-xs">{n} phiếu</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}

                    <div className="flex-1 min-w-[20px]"></div>

                    {!isGiamSat && (
                      <>
                        <button
                          type="button"
                          onClick={resetData}
                          className="inline-flex items-center gap-1 sm:gap-2 rounded-md sm:rounded-xl border border-red-200 bg-white px-2.5 py-1 sm:px-4 sm:py-2 text-[11px] sm:text-sm font-semibold text-red-600 hover:bg-red-50 whitespace-nowrap print:hidden"
                        >
                          <RotateCcw className="h-3 w-3 sm:h-4 sm:w-4" />
                          Clear dữ liệu
                        </button>
                        <button
                          type="button"
                          onClick={handleExportExcel}
                          className="inline-flex items-center gap-1 sm:gap-2 rounded-md sm:rounded-xl bg-[#107c41] px-2.5 py-1 sm:px-4 sm:py-2 text-[11px] sm:text-sm font-semibold text-white hover:bg-[#185c37] transition print:hidden whitespace-nowrap"
                        >
                          <FileDown className="h-3 w-3 sm:h-4 sm:w-4" />
                          Xuất Excel
                        </button>
                        <button
                          type="button"
                          onClick={handlePrint}
                          className="inline-flex items-center gap-1 sm:gap-2 rounded-md sm:rounded-xl bg-slate-800 px-2.5 py-1 sm:px-4 sm:py-2 text-[11px] sm:text-sm font-semibold text-white hover:bg-slate-900 transition print:hidden whitespace-nowrap"
                        >
                          <Printer className="h-3 w-3 sm:h-4 sm:w-4" />
                          In
                        </button>
                      </>
                    )}
                  </div>
                  
                  <div id="print-section" className="overflow-hidden rounded-lg border border-slate-800 bg-white">
                    <div className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-210px)] relative print:max-h-none print:overflow-visible">
                      <table id="material-table" className="w-full border-collapse border border-slate-800 text-center text-[10px] sm:text-sm">
                        <thead className="sticky top-0 z-30 bg-white shadow-md">
                          <tr>
                            <th rowSpan={2} className="border border-slate-800 bg-white p-1 sm:px-2 sm:py-2 font-bold text-slate-900 w-[70px] sm:w-[110px] max-w-[70px] sm:max-w-[110px] text-center leading-tight sticky left-0 top-0 z-40 shadow-[2px_2px_5px_-2px_rgba(0,0,0,0.15)]">
                              {isExport ? 'TẦNG' : 'NGÀY'}
                            </th>
                            {materialItems.map((item, index) => {
                              const headerColors = [
                                'bg-blue-500 text-black',
                                'bg-emerald-500 text-black',
                                'bg-purple-500 text-black',
                                'bg-amber-500 text-black',
                                'bg-rose-500 text-black',
                                'bg-cyan-500 text-black',
                                'bg-indigo-500 text-black',
                                'bg-orange-500 text-black'
                              ];
                              const colorClass = headerColors[index % headerColors.length];
                              const colSpanAmount = (!isExport || exportBlocks.length <= 1) ? 2 : (exportBlocks.length + 1);
                              return (
                                <th key={item.id} colSpan={colSpanAmount} className={`border border-slate-800 p-0 ${colorClass.split(' ')[0]}`}>
                                  <div
                                    onClick={!isExport ? () => handleEditName(item) : undefined}
                                    className={`w-full h-full min-w-[80px] sm:min-w-[120px] p-1 sm:p-2 text-center font-bold uppercase min-h-[32px] sm:min-h-[40px] flex items-center justify-center relative group ${colorClass.split(' ')[1]} ${!isExport ? 'cursor-pointer hover:brightness-95' : ''}`}
                                  >
                                    {item.name || <span className="opacity-50 font-normal italic">{isAttendance ? 'Tên tổ đội' : 'Tên vật tư'}</span>}
                                    {!isExport && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleRemoveColumn(item.id);
                                        }}
                                        className="absolute right-1 top-1 text-slate-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                                        title="Xóa cột này"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </button>
                                    )}
                                  </div>
                                </th>
                              );
                            })}
                          </tr>
                          <tr>
                            {materialItems.map((item) => (
                              <Fragment key={`${item.id}-pair`}>
                                {!isExport || exportBlocks.length <= 1 ? (
                                  <th className="border border-slate-800 bg-white px-1 sm:px-2 py-1 font-medium text-slate-900 min-w-[50px] sm:min-w-[80px] leading-tight sm:leading-normal">{isAttendance ? 'KẾ HOẠCH' : (isExport ? 'SỐ LƯỢNG' : 'YÊU CẦU')}</th>
                                ) : (
                                  exportBlocks.map((block, idx) => (
                                    <th key={idx} className="border border-slate-800 bg-white px-1 sm:px-2 py-1 font-medium text-slate-900 min-w-[50px] sm:min-w-[80px] leading-tight sm:leading-normal">{block.blockName}</th>
                                  ))
                                )}
                                <th className="border border-slate-800 bg-white px-1 sm:px-2 py-1 font-medium text-slate-900 min-w-[50px] sm:min-w-[80px] leading-tight sm:leading-normal">{isAttendance ? 'ĐIỂM DANH' : (isExport ? 'NGÀY' : 'NHẬN')}</th>
                              </Fragment>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {sortedMaterialRows.map((row) => {
                            if (!isExport) {
                              return (
                                <tr key={row.id}>
                                  <td className="border border-slate-800 p-0 sticky left-0 z-20 bg-white shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                                    <div
                                      onClick={() => handleEditDate(row)}
                                      className="w-full h-full p-1 sm:p-2 text-center cursor-pointer hover:bg-slate-50 min-h-[28px] sm:min-h-[36px] flex items-center justify-center"
                                    >
                                      {row.date || ''}
                                    </div>
                                  </td>
                                  {materialItems.map((item) => {
                                    const orderVal = row.values?.[item.id]?.order ?? '';
                                    const receivedVal = row.values?.[item.id]?.received ?? '';
                                    const receivedFiles = (!isAttendance && row.values?.[item.id]?.receivedFiles) || [];
                                    const hasOrder = orderVal.toString().trim() !== '';
                                    const hasReceived = receivedVal.toString().trim() !== '';

                                    const match = String(orderVal).match(/\((PO.*?)\)/i);
                                    let orderBg = 'bg-white hover:bg-slate-50';
                                    let orderText = 'text-slate-900';
                                    
                                    if (match) {
                                      const po = match[1].toUpperCase();
                                      const colors = [
                                        { bg: 'bg-yellow-200 hover:bg-yellow-300', text: 'text-black font-bold' },
                                        { bg: 'bg-green-200 hover:bg-green-300', text: 'text-black font-bold' },
                                        { bg: 'bg-blue-200 hover:bg-blue-300', text: 'text-black font-bold' },
                                        { bg: 'bg-red-200 hover:bg-red-300', text: 'text-black font-bold' },
                                        { bg: 'bg-purple-200 hover:bg-purple-300', text: 'text-black font-bold' },
                                        { bg: 'bg-orange-200 hover:bg-orange-300', text: 'text-black font-bold' },
                                        { bg: 'bg-cyan-200 hover:bg-cyan-300', text: 'text-black font-bold' },
                                        { bg: 'bg-pink-200 hover:bg-pink-300', text: 'text-black font-bold' },
                                        { bg: 'bg-lime-200 hover:bg-lime-300', text: 'text-black font-bold' },
                                        { bg: 'bg-indigo-200 hover:bg-indigo-300', text: 'text-black font-bold' },
                                        { bg: 'bg-sky-200 hover:bg-sky-300', text: 'text-black font-bold' },
                                        { bg: 'bg-fuchsia-200 hover:bg-fuchsia-300', text: 'text-black font-bold' },
                                        { bg: 'bg-rose-200 hover:bg-rose-300', text: 'text-black font-bold' }
                                      ];
                                      let hash = 0;
                                      for (let i = 0; i < po.length; i++) {
                                        hash = (hash * 31 + po.charCodeAt(i)) % 1000000007;
                                      }
                                      const c = colors[hash % colors.length];
                                      orderBg = c.bg;
                                      orderText = c.text;
                                    }

                                    return (
                                      <Fragment key={`${row.id}-${item.id}`}>
                                        <td className={`border border-slate-800 p-0 transition-colors ${orderBg}`}>
                                          <div
                                            onClick={() => handleEditValue(row, item, 'order', orderVal)}
                                            className={`w-full h-full p-1 sm:p-2 text-center cursor-pointer min-h-[28px] sm:min-h-[36px] flex items-center justify-center font-medium ${orderText}`}
                                          >
                                            {orderVal}
                                          </div>
                                        </td>
                                        <td className={`p-0 transition-colors ${hasReceived ? 'border-[3px] border-red-500 z-10 relative bg-white' : 'border border-slate-800 bg-white hover:bg-slate-50 relative'}`}>
                                          <div
                                            onClick={() => handleEditValue(row, item, 'received', receivedVal)}
                                            className={`w-full h-full p-1 sm:p-2 text-center cursor-pointer min-h-[28px] sm:min-h-[36px] flex items-center justify-center ${hasReceived ? 'font-black text-red-700' : 'text-slate-900 font-medium'}`}
                                          >
                                            {receivedVal}
                                          </div>
                                          {receivedFiles.length > 0 && (
                                            <a
                                              href={receivedFiles[0].url}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                if (receivedFiles.length > 1) {
                                                  e.preventDefault();
                                                  handleEditValue(row, item, 'received', receivedVal);
                                                }
                                              }}
                                              title={receivedFiles.length > 1 ? `${receivedFiles.length} chứng từ — bấm để xem` : `Xem chứng từ: ${receivedFiles[0].name}`}
                                              className="absolute top-0 right-0 z-20 flex items-center gap-0.5 px-1 py-0.5 rounded-bl bg-indigo-600 text-white text-[9px] font-bold leading-none hover:bg-indigo-700"
                                            >
                                              <Paperclip className="w-2.5 h-2.5" />
                                              {receivedFiles.length > 1 ? receivedFiles.length : ''}
                                            </a>
                                          )}
                                        </td>
                                      </Fragment>
                                    );
                                  })}
                                </tr>
                              );
                            } else {
                              // isExport === true
                              // Compute max entries for this floor
                              let maxEntries = 1;
                              materialItems.forEach(item => {
                                const arr = row.values?.[item.id];
                                if (Array.isArray(arr) && arr.length > maxEntries) {
                                  maxEntries = arr.length;
                                }
                              });
                              
                              const rowSpans = Array.from({ length: maxEntries }).map((_, idx) => (
                                <tr key={`${row.id}-sub-${idx}`}>
                                  {idx === 0 && (
                                    <td rowSpan={maxEntries} className="border border-slate-800 p-0 align-middle sticky left-0 z-20 bg-white shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                                      <div
                                        onClick={() => handleEditDate(row)}
                                        className="w-full h-full p-2 text-center cursor-pointer hover:bg-slate-50 min-h-[36px] flex flex-col items-center justify-center font-bold"
                                      >
                                        {row.date || ''}
                                      </div>
                                    </td>
                                  )}
                                  {materialItems.map((item) => {
                                    const arr = Array.isArray(row.values?.[item.id]) ? row.values?.[item.id] : [];
                                    const entry = arr[idx] || { quantity: '', date: '' };
                                    const hasQuantity = entry.quantity && entry.quantity.toString().trim() !== '';
                                    const hasDate = entry.date && entry.date.toString().trim() !== '';
                                    
                                    return (
                                      <Fragment key={`${row.id}-${item.id}-sub-${idx}`}>
                                        {!isExport || exportBlocks.length <= 1 ? (
                                          <td className={`p-0 bg-slate-50 ${hasQuantity ? 'border-[3px] border-red-500 z-10 relative' : 'border border-slate-800'}`}>
                                            <div
                                              onClick={() => {
                                                setSelectedRow(row);
                                                setSelectedItem(item);
                                                setIsExportModalOpen(true);
                                              }}
                                              className={`w-full h-full p-2 text-center cursor-pointer hover:bg-[#ffe0b2] min-h-[36px] flex items-center justify-center transition-colors ${hasQuantity ? 'font-bold text-red-700' : 'font-medium text-slate-900'}`}
                                            >
                                              {entry.quantity || ''}
                                            </div>
                                          </td>
                                        ) : (
                                          exportBlocks.map((block, bIdx) => {
                                            const qty = entry.quantities?.[block.blockName] ?? (bIdx === 0 && entry.quantity ? entry.quantity : '');
                                            const hasQty = qty && qty.toString().trim() !== '';
                                            return (
                                              <td key={bIdx} className={`p-0 bg-slate-50 ${hasQty ? 'border-[3px] border-red-500 z-10 relative' : 'border border-slate-800'}`}>
                                                <div
                                                  onClick={() => {
                                                    setSelectedRow(row);
                                                    setSelectedItem(item);
                                                    setIsExportModalOpen(true);
                                                  }}
                                                  className={`w-full h-full p-2 text-center cursor-pointer hover:bg-[#ffe0b2] min-h-[36px] flex items-center justify-center transition-colors ${hasQty ? 'font-bold text-red-700' : 'font-medium text-slate-900'}`}
                                                >
                                                  {qty || ''}
                                                </div>
                                              </td>
                                            );
                                          })
                                        )}
                                        <td className="p-0 bg-slate-50 border border-slate-800">
                                          <div
                                            onClick={() => {
                                              setSelectedRow(row);
                                              setSelectedItem(item);
                                              setIsExportModalOpen(true);
                                            }}
                                            className={`w-full h-full p-2 text-center cursor-pointer hover:bg-[#c8e6c9] min-h-[36px] flex items-center justify-center transition-colors ${hasDate ? 'font-bold text-slate-900' : 'text-slate-900'}`}
                                          >
                                            {entry.date || ''}
                                          </div>
                                        </td>
                                      </Fragment>
                                    );
                                  })}
                                </tr>
                              ));
                              return rowSpans;
                            }
                          })}
                          {materialRows.length === 0 && (
                            <tr>
                              <td colSpan={17} className="border border-slate-800 py-6 text-slate-400">
                                Chưa có dữ liệu. Bấm "Thêm dòng" để bắt đầu.
                              </td>
                            </tr>
                          )}
                        </tbody>
                        <tfoot className="bg-white">
                          {!isExport ? (
                            <>
                              <tr className="bg-white font-bold text-black">
                                <td className="border border-slate-800 p-1 sm:p-2 text-black sticky left-0 z-30 bg-white shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] text-xs sm:text-[15px]">TỔNG</td>
                                {materialItems.map((item) => (
                                  <Fragment key={`${item.id}-totals`}>
                                    <td className="border border-slate-800 p-1 sm:p-2 text-black bg-white font-extrabold text-xs sm:text-[15px]">{formatCell(orderTotals[item.id] || 0)}</td>
                                    <td className="border border-slate-800 p-1 sm:p-2 text-black bg-white font-extrabold text-xs sm:text-[15px]">{formatCell(totals[item.id] || 0)}</td>
                                  </Fragment>
                                ))}
                              </tr>
                              <tr className="font-bold bg-white">
                                <td className="border border-slate-800 p-1 sm:p-2 text-black uppercase sticky left-0 z-30 bg-white shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] leading-tight text-xs sm:text-[15px]">Vật tư<br className="sm:hidden"/> chưa nhận</td>
                                {materialItems.map((item) => {
                                  const remaining = remainingByMaterial(item.id);
                                  let textColorClass = 'text-black';
                                  if (remaining > 0) textColorClass = 'text-red-600 font-extrabold';
                                  else if (remaining < 0) textColorClass = 'text-orange-600 font-extrabold';
                                  else textColorClass = 'text-green-600 font-extrabold';
                                  return (
                                    <td
                                      key={`${item.id}-remaining`}
                                      colSpan={2}
                                      className={`border border-slate-800 p-1 sm:p-2 bg-white text-xs sm:text-[15px] ${textColorClass}`}
                                    >
                                      {remaining}
                                    </td>
                                  );
                                })}
                              </tr>
                            </>
                          ) : (
                            <>
                              <tr className="font-bold">
                                <td className="border border-slate-800 p-2 text-slate-900 bg-slate-100 sticky left-0 z-30 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">Đã nhập</td>
                                {materialItems.map((item) => {
                                  const colSpanAmount = (!isExport || exportBlocks.length <= 1) ? 2 : (exportBlocks.length + 1);
                                  return (
                                    <td
                                      key={`${item.id}-imported`}
                                      colSpan={colSpanAmount}
                                      className="border border-slate-800 p-2 bg-[#e8f5e9] text-emerald-900"
                                    >
                                      {formatCell(totals[item.id] || 0)}
                                    </td>
                                  );
                                })}
                              </tr>
                              <tr className="font-bold">
                                <td className="border border-slate-800 p-2 text-slate-900 bg-slate-100 sticky left-0 z-30 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">Đã xuất</td>
                                {materialItems.map((item) => {
                                  const imported = parseNumber(totals[item.id] || 0);
                                  const exported = parseNumber(exportTotals[item.id] || 0);
                                  const isWarning = imported > 0 && exported >= imported * 0.9;
                                  const colSpanAmount = (!isExport || exportBlocks.length <= 1) ? 2 : (exportBlocks.length + 1);
                                  
                                  return (
                                    <td
                                      key={`${item.id}-exported`}
                                      colSpan={colSpanAmount}
                                      className={`border border-slate-800 p-2 ${isWarning ? 'bg-orange-500 text-white' : 'bg-[#fff3e0] text-amber-900'}`}
                                    >
                                      {formatCell(exported)}
                                    </td>
                                  );
                                })}
                              </tr>
                              <tr className="font-bold">
                                <td className="border border-slate-800 p-2 text-slate-900 bg-slate-100 sticky left-0 z-30 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">Còn Tồn</td>
                                {materialItems.map((item) => {
                                  const imported = parseNumber(totals[item.id] || 0);
                                  const exported = parseNumber(exportTotals[item.id] || 0);
                                  const remaining = imported - exported;
                                  const colSpanAmount = (!isExport || exportBlocks.length <= 1) ? 2 : (exportBlocks.length + 1);
                                  
                                  return (
                                    <td
                                      key={`${item.id}-remaining`}
                                      colSpan={colSpanAmount}
                                      className={`border border-slate-800 p-2 ${remaining < 0 ? 'bg-red-500 text-white' : 'bg-blue-50 text-blue-900'}`}
                                    >
                                      {formatCell(remaining)}
                                    </td>
                                  );
                                })}
                              </tr>
                            </>
                          )}
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-0 w-full">
                  <PaymentMatrix 
                    projectName={selectedProject} 
                    type={activeTab.type === 'team' ? 'ipc_select' : 'ipc'} 
                    selectedIpcFilter={selectedIpcFilter}
                    headerContent={
                      <div className="flex items-center gap-4">
                        <select
                          value={selectedProject}
                          onChange={(e) => setActiveProject(e.target.value)}
                          className="min-w-[140px] rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-gray-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          {projects.map((project) => (
                            <option key={project.id} value={project.name}>
                              {project.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    }
                    filterContent={
                      <div className="flex items-center gap-2">
                        {activeTab.type === 'ipc' && (
                          <select 
                            value={selectedIpcFilter}
                            onChange={(e) => setSelectedIpcFilter(e.target.value)}
                            className="px-4 py-2 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-2xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm min-w-[120px] cursor-pointer"
                          >
                            <option value="ALL">Tất cả IPC</option>
                            {uniqueIpcs.map(ipc => (
                              <option key={ipc} value={ipc}>{ipc}</option>
                            ))}
                          </select>
                        )}
                        <PaymentMatrixFilters projectName={selectedProject} />
                      </div>
                    }
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <ExportEntriesModal 
        isOpen={isExportModalOpen}
        onClose={() => {
          setIsExportModalOpen(false);
          setSelectedRow(null);
          setSelectedItem(null);
        }}
        project={selectedProject}
        row={selectedRow}
        item={selectedItem}
        isExport={isExport}
      />
      <EnterPOModal
        isOpen={isPOModalOpen}
        onClose={() => setIsPOModalOpen(false)}
        materialItems={materialItems}
        onSubmit={handlePOModalSubmit}
      />
      <OrderMaterialModal
        isOpen={isOrderModalOpen}
        onClose={() => setIsOrderModalOpen(false)}
        materialItems={materialItems}
        projectName={selectedProject}
        onSubmit={(orderData) => {
          addMaterialOrder({ ...orderData, projectName: selectedProject });
          openGlobalAlert('Đã gửi phiếu đặt vật tư cho QS phê duyệt thành công!', 'Gửi phê duyệt');
        }}
      />
      {/* Modal Cấu Hình Định Mức Vật Tư Theo Tên */}
      {isDinhMucModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl border border-gray-100 animate-in fade-in zoom-in duration-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-4 sm:p-5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-bold text-base sm:text-lg">Cấu Hình Thuộc Tính Vật Tư</h3>
                <p className="text-xs text-indigo-100 mt-0.5">Dự án: <span className="font-bold">{selectedProject}</span> • Tổng số: <span className="font-bold">{materialItems.length}</span> vật tư</p>
              </div>
              <button onClick={() => setIsDinhMucModalOpen(false)} className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-auto flex-1 bg-slate-50">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto max-h-[60vh] custom-scrollbar">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead className="bg-slate-100 text-slate-700 text-xs uppercase font-bold sticky top-0 z-10 shadow-xs border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-3 text-center w-14 border-r border-slate-200 bg-slate-100">STT</th>
                        <th className="px-4 py-3 border-r border-slate-200 bg-slate-100 min-w-[200px]">Tên vật tư</th>
                        <th className="px-3 py-3 text-center border-r border-slate-200 bg-slate-100 w-36">Đơn vị</th>
                        <th className="px-3 py-3 text-center border-r border-slate-200 bg-slate-100 w-28">Định mức</th>
                        <th className="px-4 py-3 text-right bg-slate-100 w-44">Đơn giá (VNĐ)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {materialItems.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-slate-500 font-medium">
                            Chưa có vật tư nào trong công trình này.
                          </td>
                        </tr>
                      ) : (
                        materialItems.map((item, idx) => {
                          const name = item.name || `Cột ${idx + 1}`;
                          const defaultVal = getDefaultDinhMuc(name);
                          const currentVal = dinhMucDraft[item.id] ?? defaultVal;
                          const currentUnit = unitDraft[item.id] ?? '';
                          return (
                            <tr key={item.id} className="hover:bg-indigo-50/30 transition-colors">
                              <td className="px-3 py-2.5 text-center font-bold text-slate-500 border-r border-slate-200 bg-slate-50/50">
                                {idx + 1}
                              </td>
                              <td className="px-4 py-2.5 font-bold text-slate-800 border-r border-slate-200">
                                {name}
                              </td>
                              <td className="px-3 py-2 border-r border-slate-200 text-center">
                                <select
                                  value={currentUnit}
                                  onChange={(e) => setUnitDraft({ ...unitDraft, [item.id]: e.target.value })}
                                  className="w-full px-2 py-1.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 focus:border-indigo-500 rounded-lg text-indigo-900 font-semibold focus:ring-1 focus:ring-indigo-500 text-center outline-none text-xs transition"
                                >
                                  <option value="">Trống</option>
                                  <option value="Bao/40kg">Bao/40kg</option>
                                  <option value="Thùng/18l">Thùng/18l</option>
                                  <option value="Thùng/25kg">Thùng/25kg</option>
                                  <option value="Bao/20kg">Bao/20kg</option>
                                  <option value="Thùng/5l">Thùng/5l</option>
                                  <option value="Thùng/5kg">Thùng/5kg</option>
                                  <option value="kg">kg</option>
                                  <option value="lít">lít</option>
                                  <option value="cái">cái</option>
                                  <option value="cuộn">cuộn</option>
                                  <option value="m2">m2</option>
                                  <option value="bộ">bộ</option>
                                </select>
                              </td>
                              <td className="px-3 py-2 border-r border-slate-200 text-center">
                                <input
                                  type="number"
                                  step="any"
                                  placeholder={defaultVal || "0"}
                                  value={currentVal}
                                  onChange={(e) => setDinhMucDraft({ ...dinhMucDraft, [item.id]: e.target.value })}
                                  className="w-full px-2 py-1.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 focus:border-indigo-500 rounded-lg text-indigo-900 font-bold focus:ring-1 focus:ring-indigo-500 text-center outline-none text-xs transition"
                                />
                              </td>
                              <td className="px-3 py-2 text-right">
                                <input
                                  type="text"
                                  placeholder="0"
                                  value={priceDraft[item.id] !== undefined && priceDraft[item.id] !== '' ? Number(String(priceDraft[item.id]).replace(/,/g, '')).toLocaleString('vi-VN') : ''}
                                  onChange={(e) => {
                                    const raw = e.target.value.replace(/[^0-9]/g, '');
                                    setPriceDraft({ ...priceDraft, [item.id]: raw });
                                  }}
                                  className="w-full px-2.5 py-1.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 focus:border-emerald-500 rounded-lg text-emerald-700 font-bold focus:ring-1 focus:ring-emerald-500 text-right outline-none text-xs transition"
                                />
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setIsDinhMucModalOpen(false)}
                className="px-4 py-2 bg-white border border-slate-300 text-slate-700 font-bold rounded-xl hover:bg-slate-100 transition text-xs shadow-xs"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  setMaterialSheet(selectedProject, { ...currentSheet, dinhMucMap: dinhMucDraft, unitMap: unitDraft, priceMap: priceDraft }, true);
                  setIsDinhMucModalOpen(false);
                  openGlobalAlert('Đã lưu cấu hình vật tư thành công!', 'Thành công');
                }}
                className="px-5 py-2 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition text-xs shadow-md"
              >
                Lưu Cấu Hình
              </button>
            </div>
          </div>
        </div>
      )}

      <AddExportEntryModal
        isOpen={isAddExportModalOpen}
        onClose={() => setIsAddExportModalOpen(false)}
        project={selectedProject}
        materialItems={materialItems}
        blocks={exportBlocks}
      />

      <ExportReportModal
        isOpen={isExportReportModalOpen}
        onClose={() => setIsExportReportModalOpen(false)}
        exportRows={currentSheet.exportRows || []}
        materialItems={materialItems}
        dinhMucMap={currentSheet.dinhMucMap || {}}
        priceMap={currentSheet.priceMap || {}}
        unitMap={currentSheet.unitMap || {}}
        projectName={selectedProject}
        onSavePrices={(updatedPrices) => {
          setMaterialSheet(selectedProject, {
            ...currentSheet,
            priceMap: { ...(currentSheet.priceMap || {}), ...updatedPrices }
          }, true);
        }}
      />
      
      <AttendanceReportModal
        isOpen={isAttendanceReportModalOpen}
        onClose={() => setIsAttendanceReportModalOpen(false)}
        rows={materialRows}
        materialItems={materialItems}
      />

      <MaterialReportModal
        isOpen={isMaterialReportModalOpen}
        onClose={() => setIsMaterialReportModalOpen(false)}
        materialItems={materialItems}
        materialRows={materialRows}
        uniquePOs={uniquePOs}
        projectName={selectedProject}
        priceMap={currentSheet.priceMap || {}}
        dinhMucMap={currentSheet.dinhMucMap || {}}
        unitMap={currentSheet.unitMap || {}}
      />
    </div>
  );
}
