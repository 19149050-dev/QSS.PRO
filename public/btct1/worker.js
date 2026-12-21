// Chạy bộ tính BTCT1 (Python) ngay trong trình duyệt bằng Pyodide, ở luồng riêng để không treo giao diện.
import { loadPyodide } from 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs';

const V = new URL(import.meta.url).searchParams.get('v') || '1';
const FILES = ['inp', 'bo_tri', 'calc', 'chon_thep', 'thep', 'cadlib', 'cad_san', 'cad_dam', 'docw', 'tm', 'main'];
const daCai = new Set();

const khoiDong = (async () => {
  const [py, ...src] = await Promise.all([
    loadPyodide({ packages: ['numpy'] }),
    ...FILES.map(async (f) => {
      const r = await fetch(`/btct1/${f}.py?v=${V}`);
      if (!r.ok || r.redirected) throw new Error(`Không tải được ${f}.py`);
      return r.text();
    }),
  ]);
  FILES.forEach((f, i) => py.FS.writeFile(`${f}.py`, src[i]));
  py.runPython('import sys; sys.path.insert(0, "."); import main');
  return py;
})();
khoiDong.catch(() => {});

// Thư viện Word và DXF chỉ tải khi bấm xuất lần đầu.
async function cai(py, goi, phuThuoc) {
  if (daCai.has(goi)) return;
  await py.loadPackage(['micropip', ...phuThuoc]);
  await py.pyimport('micropip').install(goi);
  daCai.add(goi);
}

const VIEC = {
  san_sang: () => true,
  tinh: (py, d) => JSON.parse(py.globals.get('main').tinh(JSON.stringify(d))),
  hinh: (py, d) => JSON.parse(py.globals.get('main').hinh(JSON.stringify(d))),
  dxf: async (py, d) => {
    await cai(py, 'ezdxf==1.4.5', ['fonttools', 'pyparsing', 'typing-extensions']);
    const m = py.globals.get('main');
    m.hinh(JSON.stringify(d));
    return m.dxf(JSON.stringify(d));
  },
  word: async (py, { d, png }) => {
    await cai(py, 'python-docx==1.2.0', ['lxml', 'typing-extensions']);
    const m = py.globals.get('main');
    m.hinh(JSON.stringify(d));
    const vao = py.toPy(png);
    const ra = m.word(vao);
    const kq = ra.toJs();
    ra.destroy();
    vao.destroy();
    return kq;
  },
};

// Các việc dùng chung một trạng thái Python nên phải chạy lần lượt.
let hang = Promise.resolve();
self.onmessage = ({ data: { id, viec, du_lieu } }) => {
  hang = hang.then(async () => {
    try {
      const py = await khoiDong;
      self.postMessage({ id, kq: await VIEC[viec](py, du_lieu) });
    } catch (e) {
      const dong = String(e?.message || e).trim().split('\n');
      self.postMessage({ id, loi: dong[dong.length - 1].replace(/^inp\.LoiNhap: /, '') });
    }
  });
};
