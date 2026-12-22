'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';
import { W, H, danTrang } from './deck';
import './SlideStage.css';

const DPI = 96;
const so = (v) => v.toLocaleString('vi-VN', { maximumFractionDigits: 2 });

function BieuDo({ el }) {
  const w = el.w * DPI;
  const h = el.h * DPI;
  const { g, chuoi, nhan, mau } = el;
  const chu = { fill: `#${g.fg}`, fontFamily: `${g.body}, sans-serif`, fontSize: 17 };

  if (el.kieu === 'tron') {
    const tong = chuoi[0].gt.reduce((a, b) => a + b, 0);
    const r = h * 0.36;
    const cx = w * 0.36;
    const C = 2 * Math.PI * r;
    let da = 0;
    return (
      <svg width={w} height={h}>
        {chuoi[0].gt.map((v, i) => {
          const p = v / tong;
          const goc = (da + p / 2) * 2 * Math.PI - Math.PI / 2;
          const nut = (
            <g key={i}>
              <circle cx={cx} cy={h / 2} r={r} fill="none" stroke={`#${mau[i % mau.length]}`} strokeWidth={r * 0.52}
                strokeDasharray={`${Math.max(0, p * C - 3)} ${C}`} strokeDashoffset={-da * C} transform={`rotate(-90 ${cx} ${h / 2})`} />
              {p > 0.04 && <text {...chu} fill={`#${g.onAccent}`} fontWeight="700" textAnchor="middle" x={cx + r * Math.cos(goc)} y={h / 2 + r * Math.sin(goc) + 6}>{Math.round(p * 100)}%</text>}
              <rect x={w * 0.64} y={h / 2 - nhan.length * 17 + i * 34} width={16} height={16} fill={`#${mau[i % mau.length]}`} />
              <text {...chu} x={w * 0.64 + 26} y={h / 2 - nhan.length * 17 + i * 34 + 14}>{nhan[i]}</text>
            </g>
          );
          da += p;
          return nut;
        })}
      </svg>
    );
  }

  const tatCa = chuoi.flatMap((c) => c.gt);
  const tho = Math.max(...tatCa, 0) - Math.min(...tatCa, 0) || 1;
  const mu = 10 ** Math.floor(Math.log10(tho / 5));
  const buoc = [1, 2, 5, 10].map((k) => k * mu).find((k) => tho / k <= 6);
  const max = Math.ceil((Math.max(...tatCa, 0) + tho * 0.04) / buoc) * buoc;
  const min = Math.floor(Math.min(...tatCa, 0) / buoc) * buoc;
  const x0 = 64;
  const y0 = 18;
  const ph = h - y0 - (el.chuGiai ? 76 : 36);
  const Y = (v) => y0 + ((max - v) / (max - min)) * ph;
  const cw = (w - x0) / nhan.length;
  const bw = (cw * 0.62) / chuoi.length;
  const vach = Array.from({ length: Math.round((max - min) / buoc) + 1 }, (_, i) => min + i * buoc);
  return (
    <svg width={w} height={h}>
      {vach.map((v) => (
        <g key={v}>
          <line x1={x0} x2={w} y1={Y(v)} y2={Y(v)} stroke={`#${g.line}`} />
          <text {...chu} fontSize={15} fill={`#${g.muted}`} textAnchor="end" x={x0 - 10} y={Y(v) + 5}>{so(v)}</text>
        </g>
      ))}
      {nhan.map((n, i) => <text key={i} {...chu} textAnchor="middle" x={x0 + (i + 0.5) * cw} y={y0 + ph + 26}>{n}</text>)}
      {chuoi.map((c, k) => (
        <g key={k}>
          {el.kieu === 'duong' && <polyline fill="none" stroke={`#${mau[k]}`} strokeWidth="4" points={c.gt.map((v, i) => `${x0 + (i + 0.5) * cw},${Y(v)}`).join(' ')} />}
          {c.gt.map((v, i) => {
            const giua = x0 + (i + 0.5) * cw + (el.kieu === 'duong' ? 0 : (k - (chuoi.length - 1) / 2) * bw);
            const hien = el.kieu === 'duong' ? chuoi.length === 1 : nhan.length * chuoi.length <= 12;
            return (
              <g key={i}>
                {el.kieu === 'duong'
                  ? <circle cx={giua} cy={Y(v)} r="6" fill={`#${mau[k]}`} />
                  : <rect x={giua - bw / 2} width={bw} y={Math.min(Y(v), Y(0))} height={Math.abs(Y(v) - Y(0))} fill={`#${mau[k]}`} />}
                {hien && <text {...chu} textAnchor="middle" x={giua} y={v < 0 ? Y(v) + 20 : Y(v) - (el.kieu === 'duong' ? 14 : 7)}>{so(v)}</text>}
              </g>
            );
          })}
          {el.chuGiai && <g transform={`translate(${w / 2 + (k - chuoi.length / 2) * 170} ${h - 22})`}><rect width="16" height="16" fill={`#${mau[k]}`} /><text {...chu} x="24" y="14">{c.ten}</text></g>}
        </g>
      ))}
    </svg>
  );
}

function Khoi({ el }) {
  if (el.t === 'text') return el.text;
  if (el.t === 'img') return <img src={el.src} alt={el.alt} draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', maxWidth: 'none' }} />;
  if (el.t === 'chart') return <BieuDo el={el} />;
  if (el.t === 'table') {
    const { g } = el;
    return (
      <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontFamily: `"${g.body}", sans-serif`, fontSize: (el.size * DPI) / 72, lineHeight: 1.2 }}>
        <tbody>
          {el.rows.map((r, i) => (
            <tr key={i} style={{ height: el.rh * DPI, background: `#${i === 0 ? g.accent : i % 2 ? g.bg : g.panel}`, color: `#${i === 0 ? g.onAccent : g.fg}`, fontWeight: i === 0 ? 700 : 400 }}>
              {r.map((o, k) => <td key={k} style={{ border: `1px solid #${g.line}`, padding: '0 12px', verticalAlign: 'middle' }}>{o}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  return null;
}

const DOC = { top: 'flex-start', middle: 'center', bottom: 'flex-end' };
const NGANG = { left: 'flex-start', center: 'center', right: 'flex-end' };

function kieuKhoi(el) {
  const st = { position: 'absolute', left: el.x * DPI, top: el.y * DPI, width: el.w * DPI, height: el.h * DPI };
  if (el.t === 'shape') return { ...st, background: `#${el.fill}`, borderRadius: { ellipse: '50%', round: 0.12 * DPI }[el.shape] || 0 };
  if (el.t === 'text') {
    return {
      ...st, display: 'flex', alignItems: DOC[el.valign], justifyContent: NGANG[el.align], textAlign: el.align, color: `#${el.color}`,
      fontFamily: `"${el.font}", ${el.font === 'Segoe UI' ? 'sans-serif' : 'serif'}`, fontSize: (el.size * DPI) / 72, fontWeight: el.bold ? 700 : 400, lineHeight: 1.2,
    };
  }
  return st;
}

// tinh: ảnh tĩnh cho danh sách slide. buoc: số lượt bấm đã hiện (chế độ bấm: có).
export default function SlideStage({ deck, i, anh, tinh = false, buoc = Infinity, luot = 0 }) {
  const khung = useRef(null);
  const [tyLe, setTyLe] = useState(0);
  useLayoutEffect(() => {
    const el = khung.current;
    const do_ = () => setTyLe(el.clientWidth / (W * DPI));
    do_();
    const ro = new ResizeObserver(do_);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const s = deck.slides[i];
  const { els, bg } = danTrang(deck, i, anh);
  // Chuỗi slide morph liền nhau dùng chung một lớp, nên khung màu trượt từ slide này sang slide kia.
  let lop = i;
  while (lop > 0 && deck.slides[lop].chuyen === 'morph') lop -= 1;
  const bam = s.bam === 'co';

  return (
    <div ref={khung} className="sp-khung" style={{ background: `#${bg}` }}>
      <div className="sp-ty-le" style={{ width: W * DPI, height: H * DPI, transform: `scale(${tyLe})` }}>
        <div key={tinh ? 'tinh' : `${lop}-${luot}`} className={`sp-lop ${tinh ? '' : `sp-chuyen-${deck.slides[lop].chuyen}`}`} style={{ background: `#${bg}` }}>
          {els.map((el, k) => {
            const an = !tinh && el.b > 0 && s.hieuung !== 'khong';
            const cho = an && bam && el.b > buoc;
            return (
              <div key={el.ten || `${i}-${k}`}
                className={`${el.ten && !tinh ? 'sp-morph' : ''} ${an && !cho ? `sp-vao sp-vao-${s.hieuung}` : ''}`}
                style={{ ...kieuKhoi(el), visibility: cho ? 'hidden' : undefined, animationDelay: an && !bam ? `${(s.chuyen === 'morph' ? 350 : 250) + (el.b - 1) * 250}ms` : undefined }}>
                <Khoi el={el} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
