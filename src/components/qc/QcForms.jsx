'use client';

// Biểu mẫu in Hồ sơ QC (khổ A4 dọc): dựng lại 100% từ các tab phiếu trong file Sheet gốc
// (bố cục, font, viền, logo, công thức). Xem formEngine.js và SheetForm.jsx.
import { sunsetForm } from './sunset';
import { sunsetExcelForm } from './sunsetExcel';
import React from 'react';
import SheetForm, { QC_FORM_CSS } from './SheetForm';
import { evaluateForm } from './formEngine';

export { QC_FORM_CSS };

export default function QcForm({ sunset, settings, kind, formId, row, interactive, onChecksChange }) {
  if (!row) return null;
  const excelView = sunset && sunsetExcelForm(formId, row, settings);
  let view = excelView || evaluateForm(kind, formId, row);
  if (!view) return null;
  if (sunset && !excelView) view = sunsetForm(view,settings);
  const checks = row.checks || {};
  const onToggle = interactive && onChecksChange ? (addrKey, val) => onChecksChange({ ...checks, [addrKey]: val }) : null;
  return <SheetForm layout={view.layout} values={view.values} checks={checks} onToggle={onToggle} keyPrefix={sunset ? `sunset-${formId}` : /2$/.test(formId) ? `${view.layout.id}#2` : view.layout.id} />;
}
