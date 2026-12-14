'use client';

// Biểu mẫu in Hồ sơ QC (khổ A4 dọc): dựng lại 100% từ các tab phiếu trong file Sheet gốc
// (bố cục, font, viền, logo, công thức). Xem formEngine.js và SheetForm.jsx.
import React from 'react';
import SheetForm, { QC_FORM_CSS } from './SheetForm';
import { evaluateForm } from './formEngine';

export { QC_FORM_CSS };

export default function QcForm({ kind, formId, row, interactive, onChecksChange }) {
  if (!row) return null;
  const view = evaluateForm(kind, formId, row);
  if (!view) return null;
  const checks = row.checks || {};
  const onToggle = interactive && onChecksChange ? (addrKey, val) => onChecksChange({ ...checks, [addrKey]: val }) : null;
  return <SheetForm layout={view.layout} values={view.values} checks={checks} onToggle={onToggle} keyPrefix={/2$/.test(formId) ? `${view.layout.id}#2` : view.layout.id} />;
}
