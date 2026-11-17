// Ghép toàn bộ chứng từ (ảnh / PDF) đã upload ở ô "Nhận" thành 1 file PDF, theo thứ tự ngày.
import { PDFDocument, rgb } from 'pdf-lib';

const A4 = [595.28, 841.89];
const MARGIN = 24;
const HEADER_H = 34;

const parseDMY = (d) => {
  const parts = String(d || '').split('/');
  if (parts.length === 3) {
    const t = new Date(`${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`).getTime();
    if (!isNaN(t)) return t;
  }
  return Infinity;
};

const isPdfFile = (f) => f?.type === 'application/pdf' || /\.pdf($|\?)/i.test(f?.name || f?.url || '');

// Vẽ dòng tiêu đề bằng canvas để hiển thị đúng tiếng Việt (font chuẩn của pdf-lib không có dấu)
const renderHeaderPng = async (text, widthPt) => {
  const scale = 3;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(widthPt * scale);
  canvas.height = Math.round(HEADER_H * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#eef2ff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#4f46e5';
  ctx.fillRect(0, 0, 4 * scale, canvas.height);
  ctx.fillStyle = '#1e1b4b';
  ctx.font = `bold ${12 * scale}px Arial, sans-serif`;
  ctx.textBaseline = 'middle';
  let t = text;
  const maxW = canvas.width - 20 * scale;
  while (ctx.measureText(t).width > maxW && t.length > 4) t = t.slice(0, -2);
  if (t !== text) t = `${t.trimEnd()}…`;
  ctx.fillText(t, 12 * scale, canvas.height / 2);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  return new Uint8Array(await blob.arrayBuffer());
};

// Chuẩn hóa mọi ảnh (webp, heic được trình duyệt hỗ trợ...) về JPEG qua canvas
const imageToJpeg = async (bytes, mime) => {
  const blob = new Blob([bytes], { type: mime || 'image/*' });
  const bmp = await createImageBitmap(blob);
  const maxSide = 2400;
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  const out = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.88));
  return new Uint8Array(await out.arrayBuffer());
};

const fitBox = (w, h, boxW, boxH) => {
  const k = Math.min(boxW / w, boxH / h, 1.5);
  return { w: w * k, h: h * k };
};

const addHeader = async (pdf, page, text) => {
  const [pw, ph] = A4;
  const png = await pdf.embedPng(await renderHeaderPng(text, pw - MARGIN * 2));
  page.drawImage(png, { x: MARGIN, y: ph - MARGIN - HEADER_H, width: pw - MARGIN * 2, height: HEADER_H });
};

const contentBox = () => {
  const [pw, ph] = A4;
  return { x: MARGIN, y: MARGIN, w: pw - MARGIN * 2, h: ph - MARGIN * 2 - HEADER_H - 8 };
};

/**
 * Thu thập danh sách chứng từ theo thứ tự ngày, rồi theo thứ tự cột vật tư.
 * rows: [{ date, values: { [itemId]: { received, receivedFiles } } }]
 * items: [{ id, name }]
 */
export const collectReceipts = (rows, items) => {
  const list = [];
  const ordered = [...(rows || [])]
    .map((r, idx) => ({ r, idx }))
    .sort((a, b) => (parseDMY(a.r.date) - parseDMY(b.r.date)) || (a.idx - b.idx));
  ordered.forEach(({ r }) => {
    (items || []).forEach((item) => {
      const cell = r.values?.[item.id];
      (cell?.receivedFiles || []).forEach((f) => {
        if (f?.url) list.push({ date: r.date || '', itemName: item.name || '', received: cell.received || '', file: f });
      });
    });
  });
  return list;
};

export const buildReceiptsPdf = async (receipts, { projectName = '', onProgress } = {}) => {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Tổng phiếu yêu cầu - ${projectName}`);
  const failed = [];

  for (let i = 0; i < receipts.length; i++) {
    const rc = receipts[i];
    onProgress?.(i + 1, receipts.length);
    const label = [rc.date, rc.itemName, rc.received ? `Nhận: ${rc.received}` : '', rc.file.name].filter(Boolean).join('  •  ');
    try {
      const res = await fetch(rc.file.url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      const box = contentBox();

      if (isPdfFile(rc.file) || res.headers.get('content-type')?.includes('pdf')) {
        const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const embedded = await pdf.embedPages(src.getPages());
        for (let p = 0; p < embedded.length; p++) {
          const ep = embedded[p];
          const page = pdf.addPage(A4);
          await addHeader(pdf, page, embedded.length > 1 ? `${label}  (trang ${p + 1}/${embedded.length})` : label);
          const { w, h } = fitBox(ep.width, ep.height, box.w, box.h);
          page.drawPage(ep, { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h), width: w, height: h });
        }
      } else {
        const jpg = await imageToJpeg(bytes, rc.file.type || res.headers.get('content-type'));
        const img = await pdf.embedJpg(jpg);
        const page = pdf.addPage(A4);
        await addHeader(pdf, page, label);
        const { w, h } = fitBox(img.width, img.height, box.w, box.h);
        page.drawImage(img, { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h), width: w, height: h });
      }
    } catch (err) {
      console.error('Không đọc được chứng từ:', rc.file?.name, err);
      failed.push(rc);
      const page = pdf.addPage(A4);
      await addHeader(pdf, page, `${label}  —  KHÔNG ĐỌC ĐƯỢC FILE`);
      page.drawRectangle({ x: MARGIN, y: A4[1] / 2 - 40, width: A4[0] - MARGIN * 2, height: 80, borderColor: rgb(0.9, 0.3, 0.3), borderWidth: 1 });
    }
  }

  const out = await pdf.save();
  return { blob: new Blob([out], { type: 'application/pdf' }), failed };
};
