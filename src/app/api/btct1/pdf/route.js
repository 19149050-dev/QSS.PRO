import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const run = promisify(execFile);
const origins = new Set(['http://localhost:8888', 'http://127.0.0.1:8888']);
const fields = ['stt', 'ma_de', 'sv', 'mssv', 'gvhd', 'ngay', 'cad_truong', 'cad_khoa',
  'cad_bo_mon', 'cad_ten', 'cad_nhom', 'cad_nhan', 'cad_xong'];
const error = (message, status) => Response.json({ message }, { status });
const jobs = new Set();

function duLieu(raw) {
  if (!raw || raw.mat_bang !== '5x3') throw Error();
  const out = { mat_bang: raw.mat_bang };
  for (const key of ['L1', 'L2', 'ptc', 'n', 'hb', 'bdp', 'hdp', 'bdc', 'hdc']) {
    if (raw[key] === '' && !['L1', 'L2', 'ptc', 'n'].includes(key)) { out[key] = ''; continue; }
    if (!['number','string'].includes(typeof raw[key]) || String(raw[key]).length > 20) throw Error();
    const v = Number(raw[key]);
    if (!Number.isFinite(v) || v <= 0 || v > 10000) throw Error();
    out[key] = v;
  }
  const { kieu, mau } = raw.bo_tri ?? {};
  if (!['gom', 'bac', 'sole', 'tudo'].includes(kieu) || !Number.isInteger(mau) || mau < 1 || mau > 999) throw Error();
  out.bo_tri = { kieu, mau };
  const choices = JSON.stringify(raw.chon ?? {});
  if (choices.length > 1500 || !raw.chon || typeof raw.chon !== 'object' || Array.isArray(raw.chon)) throw Error();
  out.chon = raw.chon;
  for (const k of fields) out[k] = typeof raw[k] === 'string' ? raw[k].slice(0, 120) : '';
  for (const k of ['cad_tl_dam', 'cad_tl_mc_dc', 'cad_tl_san', 'cad_tl_mb', 'cad_tl_bp', 'cad_tl_bc', 'cad_tl_treo', 'cad_co_bang']) {
    if (raw[k] !== undefined) {
      if (!/^[0-9]{1,3}$/.test(String(raw[k]))) throw Error();
      out[k] = String(raw[k]);
    }
  }
  if (raw.cad_auto_layout !== undefined && typeof raw.cad_auto_layout !== 'boolean') throw Error();
  out.cad_auto_layout = raw.cad_auto_layout ?? true;
  return out;
}

export async function POST(req) {
  const origin = req.headers.get('origin');
  const site = req.headers.get('sec-fetch-site');
  if (process.platform !== 'win32' || !origins.has(origin) || new URL(req.url).origin !== origin || site !== 'same-origin') {
    return error('Chức năng tạo PDF chỉ chạy trên SW localhost dùng Windows.', 403);
  }
  if (!req.headers.get('content-type')?.startsWith('application/json')) return error('Dữ liệu PDF không hợp lệ.', 415);
  let dir, jobKind;
  try {
    let kind, data;
    try {
      const reader = req.body.getReader();
      const chunks = [];
      let n = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        n += value.length;
        if (n > 8192) { await reader.cancel(); return error('Dữ liệu PDF vượt giới hạn.', 413); }
        chunks.push(value);
      }
      const raw = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      kind = raw.kind;
      if (!['cad','word','guide'].includes(kind)) throw Error();
      data = duLieu(raw.data);
    } catch { return error('Số liệu để tạo PDF không hợp lệ.', 400); }
    if (jobs.has(kind)) return error(kind === 'cad' ? 'Bản vẽ PDF đang được tạo ở lượt khác.' : kind === 'guide' ? 'Hướng dẫn PDF đang được tạo ở lượt khác.' : 'Thuyết minh PDF đang được tạo ở lượt khác.', 409);
    jobKind = kind;
    jobs.add(jobKind);
    const streaming = req.headers.get('accept') === 'application/x-ndjson';
    const cleanup = async () => {
      if (dir && path.dirname(dir) === path.resolve(tmpdir()) && path.basename(dir).startsWith('qss-btct1-pdf-')) {
        try { await rm(dir, { recursive: true, force: true, maxRetries: 1 }); } catch { /* Windows can still be releasing Word handles. */ }
      }
      jobs.delete(kind);
    };
    const message = 'Chưa tạo được PDF trên máy. Anh thử lại hoặc tải DXF/Word trong Xuất hồ sơ.';
    const failureMessage = (e) => kind === 'word' && (e?.killed || String(e?.stderr).includes('TimeoutExpired'))
      ? 'Word mất quá nhiều thời gian để xuất PDF. Anh có thể thử lại hoặc tải bản Word trong Xuất hồ sơ.'
      : String(e?.stderr || '').match(/ValueError: QSS_SCALE_FIT: ([^\r\n]+)/)?.[1] || message;
    const build = async (progress) => {
      try {
        dir = await mkdtemp(path.join(tmpdir(), 'qss-btct1-pdf-'));
        await writeFile(path.join(dir, 'input.json'), JSON.stringify(data), 'utf8');
        const job = path.join(process.cwd(), 'scripts', 'btct1_pdf.py');
        const task = run('py', ['-X', 'utf8', job, kind, dir], {
          windowsHide: true, timeout: 275000, maxBuffer: 512 * 1024,
        });
        let pending = '';
        task.child.stdout.setEncoding('utf8');
        task.child.stdout.on('data', (b) => {
          pending += b;
          const lines = pending.split(/\r?\n/);
          pending = lines.pop();
          for (const line of lines) {
            const m = /^QSS_PROGRESS (\d{1,2}) (\w+)$/.exec(line);
            if (m) progress(Number(m[1]), m[2]);
          }
        });
        await task;
        const pdf = await readFile(path.join(dir, 'result.pdf'));
        if (pdf.subarray(0, 5).toString() !== '%PDF-') throw Error('Invalid PDF header');
        return pdf;
      } finally {
        await cleanup();
      }
    };
    if (!streaming) {
      const pdf = await build(() => {});
      return new Response(pdf, { headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
    }
    const enc = new TextEncoder();
    let cancelled = false;
    const stream = new ReadableStream({
      start(controller) {
        const write = (event) => {
          if (!cancelled) controller.enqueue(enc.encode(JSON.stringify(event) + '\n'));
        };
        write({ progress: 5, stage: 'ready' });
        void build((progress, stage) => write({ progress, stage })).then(
          (pdf) => { if (!cancelled) write({ pdf: pdf.toString('base64') }); },
          (e) => { console.error('BTCT1 local PDF:', e.stderr || e.message); write({ error: failureMessage(e) }); },
        ).finally(() => { if (!cancelled) controller.close(); });
      },
      cancel() { cancelled = true; },
    });
    return new Response(stream, { headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store, no-transform',
      'X-Content-Type-Options': 'nosniff', 'X-Accel-Buffering': 'no',
    } });
  } catch (e) {
    if (jobKind) jobs.delete(jobKind);
    console.error('BTCT1 local PDF:', e.stderr || e.message);
    return error('Chưa tạo được PDF trên máy. Anh vẫn có thể tải DXF hoặc Word trong Xuất hồ sơ.', 500);
  }
}
