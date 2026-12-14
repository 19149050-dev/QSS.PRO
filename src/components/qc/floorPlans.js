// Mặt bằng phạm vi kèm hồ sơ chất lượng: khớp theo khối / tầng và đổi file PDF (hoặc ảnh) thành các trang ảnh.
// Mỗi mục: { id, khoi: '' (mọi khối) | 'G8', from: '02', to: '09', files: [{ name, url, path, type }] }

const asNum = (t) => (/^\d+$/.test(String(t || '').trim()) ? Number(t) : null);

function floorInRange(tang, from, to) {
  if (!from && !to) return true; // không chọn tầng = mọi tầng
  const a = from || to;
  const b = to || from;
  const n = asNum(tang);
  if (n !== null && asNum(a) !== null && asNum(b) !== null) {
    return n >= Math.min(asNum(a), asNum(b)) && n <= Math.max(asNum(a), asNum(b));
  }
  return tang === a || tang === b; // tầng chữ (M1, TR, RF...) chỉ khớp đúng mã
}

// Mục ghi đúng khối được ưu tiên; không có thì dùng mục "mọi khối"
export function planFilesFor(plans, row) {
  if (!row) return [];
  const blocks = String(row.khoi || '').split(',').map((s) => s.trim());
  const hit = (plans || []).filter((p) => (!p.khoi || blocks.includes(p.khoi)) && floorInRange(row.tang, p.from, p.to));
  const own = hit.filter((p) => p.khoi);
  return (own.length ? own : hit).flatMap((p) => p.files || []);
}

const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
const CACHE = new Map();

async function readPages(file) {
  if (!isPdf(file)) {
    const img = new Image();
    await new Promise((ok, fail) => { img.onload = ok; img.onerror = () => fail(new Error('không mở được ảnh')); img.src = file.url; });
    return [{ src: file.url, landscape: img.naturalWidth > img.naturalHeight }];
  }
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
  const res = await fetch(file.url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await res.arrayBuffer()) }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: 2400 / Math.max(base.width, base.height) }); // đủ nét khi in A4
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    pages.push({ src: canvas.toDataURL('image/jpeg', 0.9), landscape: canvas.width > canvas.height });
  }
  return pages;
}

export function planPages(file) {
  if (!CACHE.has(file.url)) {
    CACHE.set(file.url, readPages(file).catch((e) => { CACHE.delete(file.url); throw e; }));
  }
  return CACHE.get(file.url);
}

export const PLAN_PRINT_CSS = `
@page qcpplanl{size:A4 landscape;margin:5mm}
@page qcpplanp{size:A4 portrait;margin:5mm}
.qcf-plan{display:flex;align-items:center;justify-content:center;overflow:hidden}
.qcf-plan img{max-width:100%;max-height:100%}
.qcf-plan-l{page:qcpplanl;width:285mm;height:197mm}
.qcf-plan-p{page:qcpplanp;width:198mm;height:284mm}
`;
