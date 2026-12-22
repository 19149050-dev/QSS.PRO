// Tài liệu môn học trong menu STUDY: đọc và thêm file trong thư mục cao học trên máy.
// Chỉ mở cho localhost. Không có chức năng xóa hoặc ghi đè.
import { createReadStream, createWriteStream } from 'node:fs';
import { readdir, realpath, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const GOC = process.env.STUDY_DIR || 'D:\\0. WORKING\\9. Th.S';
// Nhận thư mục theo số thứ tự ở đầu tên, nên đổi phần chữ phía sau vẫn chạy.
const MON = { ppnc: /^01(\D|$)/, qltcdnxd: /^02(\D|$)/, triet: /^03(\D|$)/ };
const HOSTS = new Set(['localhost:8888', '127.0.0.1:8888']);
const LOOPBACK = new Set(['::1', '127.0.0.1', '::ffff:127.0.0.1']);
const MAX = 300 * 1024 * 1024;
const MIME = {
  '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
};
const CHO_PHEP = new Set([...Object.keys(MIME), '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.csv', '.zip', '.rar', '.7z']);

const loi = (message, status) => Response.json({ message }, { status });

function duocPhep(req, ghi) {
  const site = req.headers.get('sec-fetch-site');
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  if (!HOSTS.has(req.headers.get('host')) || (ip && !LOOPBACK.has(ip))) return false;
  if (ghi) return site === 'same-origin' && HOSTS.has((req.headers.get('origin') || '').replace('http://', ''));
  return !site || site === 'same-origin' || site === 'none';
}

async function thuMucMon(mon) {
  if (!Object.hasOwn(MON, mon)) return null;
  const ds = await readdir(GOC, { withFileTypes: true }).catch(() => []);
  const d = ds.find((x) => x.isDirectory() && MON[mon].test(x.name));
  return d ? realpath(path.join(GOC, d.name)) : null;
}

const anDi = (ten) => ten.startsWith('.') || ten.startsWith('~$') || ten === 'node_modules' || /^(thumbs\.db|desktop\.ini)$/i.test(ten);

// Trả về đường dẫn thật nếu nằm trong thư mục môn, ngược lại null.
async function trongMon(goc, rel) {
  if (typeof rel !== 'string' || rel.includes('\0') || rel.split(/[\\/]/).some((p) => p && anDi(p))) return null;
  const that = await realpath(path.resolve(goc, rel)).catch(() => null);
  return that && (that === goc || that.startsWith(goc + path.sep)) ? that : null;
}

async function quet(goc, rel = '', sau = 0) {
  const files = [];
  const dirs = [];
  for (const e of await readdir(path.join(goc, rel), { withFileTypes: true })) {
    if (anDi(e.name)) continue;
    const con = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory() && sau < 6) {
      const k = await quet(goc, con, sau + 1);
      dirs.push(con, ...k.dirs);
      files.push(...k.files);
    } else if (e.isFile()) {
      const s = await stat(path.join(goc, con)).catch(() => null);
      if (s) files.push({ path: con, dir: rel, name: e.name, size: s.size, mtime: s.mtimeMs });
    }
  }
  return { files, dirs };
}

export async function GET(req) {
  if (!duocPhep(req, false)) return loi('Tài liệu môn học chỉ mở được trên máy này, tại http://localhost:8888.', 403);
  const q = new URL(req.url).searchParams;
  const goc = await thuMucMon(q.get('mon'));
  if (!goc) return loi(`Không tìm thấy thư mục của môn này trong ${GOC}.`, 404);
  if (!q.has('file')) return Response.json({ thuMuc: goc, ...(await quet(goc)) });

  const p = await trongMon(goc, q.get('file'));
  const s = p && await stat(p);
  if (!s?.isFile()) return loi('File không còn trong thư mục.', 404);
  const mime = MIME[path.extname(p).toLowerCase()];
  return new Response(Readable.toWeb(createReadStream(p)), {
    headers: {
      'Content-Type': mime || 'application/octet-stream',
      'Content-Length': String(s.size),
      'Content-Disposition': `${mime ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(path.basename(p))}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    },
  });
}

export async function POST(req) {
  if (!duocPhep(req, true)) return loi('Chỉ thêm được tài liệu trên máy này, tại http://localhost:8888.', 403);
  const q = new URL(req.url).searchParams;
  const goc = await thuMucMon(q.get('mon'));
  if (!goc) return loi(`Không tìm thấy thư mục của môn này trong ${GOC}.`, 404);
  const dir = await trongMon(goc, q.get('dir') || '');
  if (!dir || !(await stat(dir)).isDirectory()) return loi('Thư mục đích không còn tồn tại.', 400);
  const ten = (q.get('name') || '').normalize('NFC');
  if (!ten || ten.length > 200 || /[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(ten) || anDi(ten)) return loi('Tên file không hợp lệ.', 400);
  if (!CHO_PHEP.has(path.extname(ten).toLowerCase())) return loi(`Không nhận loại file ${path.extname(ten) || 'này'}.`, 415);
  if (Number(req.headers.get('content-length')) > MAX) return loi('File lớn hơn 300 MB.', 413);

  const dich = path.join(dir, ten);
  let daTao = false;
  try {
    let n = 0;
    const out = createWriteStream(dich, { flags: 'wx' });
    out.once('open', () => { daTao = true; });
    await pipeline(req.body ? Readable.fromWeb(req.body) : Readable.from([]), async function* (src) {
      for await (const c of src) {
        n += c.length;
        if (n > MAX) throw Object.assign(new Error(), { code: 'TOO_BIG' });
        yield c;
      }
    }, out);
    return Response.json({ ok: true });
  } catch (e) {
    if (e.code === 'EEXIST') return loi(`"${ten}" đã có trong thư mục, không ghi đè. Đổi tên file rồi thêm lại.`, 409);
    if (daTao) await rm(dich, { force: true }).catch(() => {}); // bỏ file ghi dở
    if (e.code === 'TOO_BIG') return loi('File lớn hơn 300 MB.', 413);
    console.error('study upload', e);
    return loi('Không ghi được file vào thư mục.', 500);
  }
}
