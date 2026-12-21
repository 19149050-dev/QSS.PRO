'use client';

// Biểu mẫu in Hồ sơ QC (khổ A4 dọc): dựng lại 100% từ các tab phiếu trong file Sheet gốc
// (bố cục, font, viền, logo, công thức). Xem formEngine.js và SheetForm.jsx.
import { sunsetForm } from './sunset';
import { sunsetExcelForm } from './sunsetExcel';
import React from 'react';
import SheetForm, { QC_FORM_CSS } from './SheetForm';
import { evaluateForm } from './formEngine';

export { QC_FORM_CSS };

function formView({ sunset, settings, kind, formId, row }) {
  if (!row) return null;
  const excelView = sunset && sunsetExcelForm(formId, row, settings);
  let view = excelView || evaluateForm(kind, formId, row, { hideUnconfirmedTime: !sunset });
  if (view && sunset && !excelView) view = sunsetForm(view,settings);
  return view;
}

// Số trang giấy của một phiếu (theo các điểm ngắt trang trong bố cục)
export function formPageCount(props) {
  const view = formView(props);
  return view ? 1 + (view.layout.pageBreakBefore?.length || 0) : 0;
}

export default function QcForm({ sunset, settings, kind, formId, row, interactive, onChecksChange, wrapPage }) {
  const view = formView({ sunset, settings, kind, formId, row });
  if (!view) return null;
  const checks = row.checks || {};
  const onToggle = interactive && onChecksChange ? (addrKey, val) => onChecksChange({ ...checks, [addrKey]: val }) : null;
  const omitMasticAppendix = !sunset && kind === 'quality' && formId === 'bbnt' && !!row.masticDossier;
  return <SheetForm layout={view.layout} values={view.values} omitMasticAppendix={omitMasticAppendix} checks={checks} onToggle={onToggle} wrapPage={wrapPage} keyPrefix={sunset ? `sunset-${formId}` : /2$/.test(formId) ? `${view.layout.id}#2` : view.layout.id} />;
}
