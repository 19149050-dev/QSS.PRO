import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '@/store/useStore';
import { AlertTriangle, CheckCircle, Info, X, Clock, Paperclip, FileText, Loader2, Upload, Pencil } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const ATTACH_BUCKET = 'project-notes';

const safeSegment = (s) => String(s || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .replace(/[^a-zA-Z0-9_-]+/g, '_')
  .replace(/^_+|_+$/g, '') || 'x';

export default function GlobalDialog() {
  const { globalDialog, closeGlobalDialog } = useStore();
  const [inputValue, setInputValue] = useState('');
  const [noteValue, setNoteValue] = useState('');
  const [files, setFiles] = useState([]);
  const [newPaths, setNewPaths] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [isEditing, setIsEditing] = useState(true);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const attachCfg = globalDialog.attachmentConfig;
  const isViewMode = globalDialog.type === 'prompt' && !isEditing;

  useEffect(() => {
    if (globalDialog.isOpen) {
      setFiles(Array.isArray(globalDialog.attachmentConfig?.initial) ? globalDialog.attachmentConfig.initial : []);
      setNewPaths([]);
      setUploading(false);
      setIsEditing(!globalDialog.viewFirst);
      if (globalDialog.type === 'prompt') {
        if (globalDialog.allowNote) {
          const match = String(globalDialog.defaultValue || '').match(/^(.*?)(?:\s*\((.*?)\))?$/);
          setInputValue(match[1]?.trim() || '');
          setNoteValue(match[2]?.trim() || '');
        } else {
          setInputValue(globalDialog.defaultValue || '');
          setNoteValue('');
        }
        if (!globalDialog.viewFirst) setTimeout(() => inputRef.current?.focus(), 100);
      } else {
        setInputValue(globalDialog.defaultValue || '');
      }
    }
  }, [globalDialog.isOpen, globalDialog.defaultValue, globalDialog.type, globalDialog.allowNote, globalDialog.viewFirst]);

  const startEditing = () => {
    setIsEditing(true);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  if (!globalDialog.isOpen) return null;

  const handlePickFiles = async (fileList) => {
    if (!fileList || fileList.length === 0 || !attachCfg) return;
    setUploading(true);
    const folder = (attachCfg.folder || 'misc').split('/').map(safeSegment).join('/');
    const added = [];
    try {
      for (const file of Array.from(fileList)) {
        const isOk = file.type.startsWith('image/') || file.type === 'application/pdf';
        if (!isOk) {
          alert(`File "${file.name}" không hợp lệ. Chỉ nhận ảnh hoặc PDF.`);
          continue;
        }
        if (file.size > 20 * 1024 * 1024) {
          alert(`File "${file.name}" vượt quá 20MB.`);
          continue;
        }
        const ext = (file.name.split('.').pop() || 'bin').toLowerCase();
        const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error } = await supabase.storage.from(ATTACH_BUCKET).upload(path, file, { contentType: file.type });
        if (error) throw error;
        const { data } = supabase.storage.from(ATTACH_BUCKET).getPublicUrl(path);
        added.push({ name: file.name, url: data.publicUrl, path, type: file.type });
      }
    } catch (err) {
      console.error('Lỗi upload chứng từ:', err);
      const msg = String(err?.message || err || '');
      if (/bucket not found/i.test(msg)) {
        alert(`Không thể tải file lên: chưa có bucket "${ATTACH_BUCKET}" trên Supabase.\nHãy chạy file supabase/create_project_notes_bucket.sql trong Supabase SQL Editor.`);
      } else {
        alert(`Không thể tải file lên: ${msg || 'lỗi không xác định'}`);
      }
    } finally {
      if (added.length) {
        setFiles(prev => [...prev, ...added]);
        setNewPaths(prev => [...prev, ...added.map(f => f.path)]);
      }
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveFile = (path) => {
    setFiles(prev => prev.filter(f => f.path !== path));
    if (newPaths.includes(path)) {
      supabase.storage.from(ATTACH_BUCKET).remove([path]).catch(console.error);
      setNewPaths(prev => prev.filter(p => p !== path));
    }
  };

  const handleConfirm = () => {
    if (uploading) return;
    if (attachCfg) {
      // Xóa khỏi storage các file cũ đã bị gỡ
      const kept = new Set(files.map(f => f.path));
      const removed = (attachCfg.initial || []).filter(f => f?.path && !kept.has(f.path)).map(f => f.path);
      if (removed.length) supabase.storage.from(ATTACH_BUCKET).remove(removed).catch(console.error);
    }
    if (globalDialog.onConfirm) {
      if (globalDialog.type === 'prompt') {
        const trimmedInput = String(inputValue).trim();
        const extra = attachCfg ? files : undefined;
        if (!trimmedInput || trimmedInput === '0') {
          globalDialog.onConfirm('', extra);
        } else if (globalDialog.allowNote && String(noteValue).trim()) {
          globalDialog.onConfirm(`${trimmedInput} (${String(noteValue).trim()})`, extra);
        } else {
          globalDialog.onConfirm(trimmedInput, extra);
        }
      } else {
        globalDialog.onConfirm();
      }
    }
    closeGlobalDialog();
  };

  const handleCancel = () => {
    if (newPaths.length) {
      supabase.storage.from(ATTACH_BUCKET).remove(newPaths).catch(console.error);
    }
    if (globalDialog.onCancel) {
      globalDialog.onCancel();
    }
    closeGlobalDialog();
  };

  const getIcon = () => {
    switch (globalDialog.type) {
      case 'alert':
        return <AlertTriangle className="w-6 h-6 text-amber-500" />;
      case 'confirm':
        return <Info className="w-6 h-6 text-blue-500" />;
      case 'prompt':
        return <CheckCircle className="w-6 h-6 text-indigo-500" />;
      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
        onClick={handleCancel}
      />
      
      {/* Dialog Box */}
      <div className={`relative bg-white rounded-2xl shadow-2xl w-[90%] ${globalDialog.maxWidth || 'sm:max-w-xl'} mx-auto overflow-hidden animate-in fade-in zoom-in duration-200`}>
        <div className="p-6">
          <div className="flex items-start gap-4">
            <div className="shrink-0 p-2 bg-slate-50 rounded-full">
              {getIcon()}
            </div>
            <div className="flex-1 pt-1">
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {isViewMode ? 'Chi tiết' : globalDialog.title}
              </h3>
              <div className="text-slate-600 text-sm whitespace-pre-wrap leading-relaxed w-full">
                {globalDialog.message}
              </div>

              {globalDialog.historyInfo && (
                <div className="mt-3 text-xs font-medium text-indigo-700 bg-indigo-50 px-2.5 py-1.5 rounded-md inline-flex items-center gap-1.5 border border-indigo-100 shadow-sm">
                  <Clock className="w-3.5 h-3.5" /> 
                  {globalDialog.historyInfo}
                </div>
              )}
              
              {globalDialog.type === 'prompt' && (
                <div className="mt-4 space-y-3">
                  <input
                    ref={inputRef}
                    type={globalDialog.inputType || 'text'}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    readOnly={isViewMode}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { if (isViewMode) startEditing(); else handleConfirm(); }
                      if (e.key === 'Escape') handleCancel();
                    }}
                    placeholder={isViewMode ? '(Trống)' : (globalDialog.inputPlaceholder || 'Nhập giá trị...')}
                    className={`w-full px-4 py-2 border rounded-lg focus:outline-none text-sm transition-shadow ${isViewMode ? 'bg-slate-100 border-slate-200 text-slate-700 font-semibold cursor-default' : 'bg-slate-50 border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-transparent'}`}
                  />
                  {globalDialog.allowNote && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-500 mb-1 ml-1">
                        {globalDialog.noteOptions ? 'Chọn đợt order (PO):' : 'Ghi chú (Tùy chọn):'}
                      </label>
                      {globalDialog.noteOptions ? (
                        <select
                          value={noteValue}
                          onChange={(e) => setNoteValue(e.target.value)}
                          disabled={isViewMode}
                          className="disabled:bg-slate-100 disabled:text-slate-700 disabled:opacity-100 disabled:cursor-default w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm transition-shadow"
                        >
                          <option value="">-- Chọn PO --</option>
                          {globalDialog.noteOptions.map(po => (
                            <option key={po} value={po}>{po}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={noteValue}
                          onChange={(e) => setNoteValue(e.target.value)}
                          readOnly={isViewMode}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleConfirm();
                            if (e.key === 'Escape') handleCancel();
                          }}
                          placeholder="Nhập đợt order"
                          className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm transition-shadow"
                        />
                      )}
                    </div>
                  )}
                  {attachCfg && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-500 mb-1 ml-1">
                        Chứng từ đính kèm (ảnh / PDF):
                      </label>
                      {files.length > 0 && (
                        <ul className="mb-2 space-y-1.5">
                          {files.map(f => {
                            const isImg = (f.type || '').startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|heic)$/i.test(f.name || '');
                            return (
                              <li key={f.path || f.url} className="flex items-center gap-2 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
                                {isImg ? (
                                  <img src={f.url} alt="" className="w-9 h-9 object-cover rounded border border-slate-200 shrink-0" />
                                ) : (
                                  <div className="w-9 h-9 flex items-center justify-center rounded bg-red-50 border border-red-100 shrink-0">
                                    <FileText className="w-4 h-4 text-red-600" />
                                  </div>
                                )}
                                <a href={f.url} target="_blank" rel="noopener noreferrer" className="flex-1 min-w-0 truncate text-sm text-indigo-700 hover:underline" title={f.name}>
                                  {f.name}
                                </a>
                                {!isViewMode && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveFile(f.path)}
                                    className="p-1 text-slate-400 hover:text-red-600 rounded"
                                    title="Gỡ file"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      {isViewMode ? (
                        files.length === 0 && (
                          <div className="px-3 py-2 text-xs text-slate-400 bg-slate-50 border border-slate-200 rounded-lg">Chưa có chứng từ</div>
                        )
                      ) : (
                        <>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*,application/pdf"
                            multiple
                            className="hidden"
                            onChange={(e) => handlePickFiles(e.target.files)}
                          />
                          <button
                            type="button"
                            disabled={uploading}
                            onClick={() => fileInputRef.current?.click()}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2 border-2 border-dashed border-slate-300 rounded-lg text-sm text-slate-600 hover:border-indigo-400 hover:text-indigo-600 hover:bg-indigo-50/40 disabled:opacity-60 transition-colors"
                          >
                            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                            {uploading ? 'Đang tải lên...' : 'Thêm ảnh / PDF chứng từ'}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="bg-slate-50 px-6 py-4 flex items-center justify-between border-t border-slate-100">
          <div>
            {globalDialog.type === 'prompt' && globalDialog.onDelete && !isViewMode && (
              <button
                onClick={() => {
                  const deleteFn = globalDialog.onDelete;
                  closeGlobalDialog();
                  setTimeout(() => {
                    if (deleteFn) deleteFn();
                  }, 200);
                }}
                className="px-4 py-2 text-sm font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-colors"
              >
                {globalDialog.deleteLabel || 'Xóa dòng'}
              </button>
            )}
          </div>
          {isViewMode ? (
          <div className="flex items-center gap-3">
            <button
              onClick={handleCancel}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
            >
              Đóng
            </button>
            <button
              onClick={startEditing}
              autoFocus
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
            >
              <Pencil className="w-4 h-4" />
              Chỉnh sửa
            </button>
          </div>
          ) : (
          <div className="flex items-center gap-3">
            {(globalDialog.type === 'confirm' || globalDialog.type === 'prompt') && (
              <button
                onClick={handleCancel}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
              >
                Hủy
              </button>
            )}
            <button
              onClick={handleConfirm}
              disabled={uploading}
              className="disabled:opacity-60 px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
            >
              {globalDialog.type === 'alert' ? 'Đóng' : 'Xác nhận'}
            </button>
          </div>
          )}
        </div>
      </div>
    </div>
  );
}
