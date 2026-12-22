/* Hình từng cảnh (SVG + HTML). Phần tử có data-b="n" chỉ hiện khi đã tới nhịp n; data-only="n" chỉ hiện đúng nhịp n. */
window.Visuals = (function () {
  const svg = (body, cls = '') => `<svg class="art ${cls}" viewBox="0 0 1920 1080">${body}</svg>`;
  const t = (x, y, s, size = 34, fill = '#eef4ec', anchor = 'middle', extra = '') =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" ${extra}>${s}</text>`;
  const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
  const line = (d, stroke, w = 3, extra = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const G = (b, body, cls = '') => `<g data-b="${b}" class="${cls}">${body}</g>`;
  const h1 = (s, b) => `<h1 class="head" ${b ? `data-b="${b}"` : ''}>${s}</h1>`;
  const foot = (s, b) => `<p class="foot" ${b != null ? `data-b="${b}"` : ''}>${s}</p>`;
  const box = (x, y, w, h, label, color, size = 34) =>
    `${rect(x - w / 2, y - h / 2, w, h, '#0d252e', `rx="16" stroke="${color}" stroke-width="3"`)}${t(x, y + size * 0.36, label, size)}`;

  /* ---------- hoa hồng ---------- */
  function rose(x, y, s, color = '#c8455a', stem = true) {
    let p = '';
    if (stem) p += line(`M0 30 C-6 80 8 120 0 175`, '#4f8a5e', 8) + `<path d="M0 105 C30 80 55 90 62 74 C40 66 12 76 0 105Z" fill="#4f8a5e"/>`;
    for (let r = 0; r < 3; r++) {
      const R = 52 - r * 15, n = 5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 360 + r * 37;
        p += `<path transform="rotate(${a})" d="M0 0 C${-R * 0.95} ${-R * 0.35} ${-R * 0.6} ${-R * 1.15} 0 ${-R} C${R * 0.6} ${-R * 1.15} ${R * 0.95} ${-R * 0.35} 0 0Z" fill="${color}" stroke="#ffd9d2" stroke-opacity=".55" stroke-width="${1.6}" fill-opacity="${0.72 + r * 0.14}"/>`;
      }
    }
    return `<g transform="translate(${x} ${y}) scale(${s})">${p}</g>`;
  }
  function garden() {
    let out = '';
    const pos = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) pos.push([170 + c * 198 + (r % 2) * 70, 480 + r * 105, 0.45 + r * 0.07]);
    pos.forEach(p => { if (Math.abs(p[0] - 960) > 130) out += rose(p[0], p[1], p[2], '#b8475a'); });
    return out;
  }

  /* ---------- mặt cắt tường (trong → ngoài = trái → phải) ---------- */
  const LAYERS = [['Tường trát', 150, '#8d8578'], ['Bả matic 1', 62, '#e8e2d2'], ['Bả matic 2', 62, '#f4efe2'], ['Lót', 46, '#9fd0c4'], ['Phủ 1', 40, '#e7bd74'], ['Phủ 2', 40, '#f2d08f']];

  /* mảng bong: mode A = bong kéo theo bả (tách giữa trát và bả); B = lót tách khỏi bả, có bột mịn */
  function peelSection(x, y, mode, color) {
    let p = rect(x, y, 170, 440, '#8d8578');
    const split = mode === 'A' ? x + 170 : x + 290;
    if (mode === 'B') p += rect(x + 170, y, 60, 440, '#e8e2d2') + rect(x + 230, y, 60, 440, '#f4efe2');
    const outer = mode === 'A' ? [['#e8e2d2', 60], ['#f4efe2', 60], ['#9fd0c4', 44], ['#e7bd74', 38], ['#f2d08f', 38]] : [['#9fd0c4', 44], ['#e7bd74', 38], ['#f2d08f', 38]];
    let dx = 0;
    outer.forEach(([c, w]) => {
      p += line(`M${split + dx + w / 2} ${y + 440} L${split + dx + w / 2} ${y + 250} Q${split + dx + w / 2} ${y + 120} ${split + dx + w / 2 + 110} ${y + 40}`, c, w, 'style="stroke-linecap:butt"');
      dx += w;
    });
    p += line(`M${split} ${y - 10} L${split} ${y + 450}`, color, 6, 'stroke-dasharray="14 12"');
    if (mode === 'B') for (let i = 0; i < 70; i++) p += `<circle cx="${split + 4 + ((i * 37) % 40)}" cy="${y + 20 + ((i * 53) % 220)}" r="${2 + (i % 3)}" fill="#fff6d8"/>`;
    return p;
  }

  /* ---------- lưới 20 căn ---------- */
  function units(x0, y0, w, h, fn) {
    let out = '';
    for (let i = 0; i < 20; i++) out += fn(i, x0 + (i % 5) * (w + 18), y0 + Math.floor(i / 5) * (h + 18), w, h);
    return out;
  }
  const check = (x, y, c = '#6ee7b0') => line(`M${x - 26} ${y} l18 20 l36 -42`, c, 10);
  const clock = (x, y, c = '#f0b04a') => `<circle cx="${x}" cy="${y}" r="28" fill="none" stroke="${c}" stroke-width="6"/>` + line(`M${x} ${y - 16} V${y} H${x + 14}`, c, 6);
  const brush = (x, y) => rect(x - 30, y - 30, 60, 24, '#e7bd74', 'rx="4"') + rect(x - 24, y - 6, 48, 16, '#f4efe2') + rect(x - 7, y + 10, 14, 30, '#8a6a45', 'rx="6"');
  const lens = (x, y) => `<circle cx="${x - 6}" cy="${y - 6}" r="22" fill="none" stroke="#6cc8f5" stroke-width="7"/>` + line(`M${x + 11} ${y + 11} l20 20`, '#6cc8f5', 9);
  const unitName = i => 'Căn ' + String(i + 1).padStart(2, '0');

  function building(x, y, w, floors, fh, lit = {}) {
    let out = rect(x, y, w, floors * fh, '#0e2831', 'stroke="#8fd8cc" stroke-width="2.5"');
    for (let i = 0; i < floors; i++) {
      const yy = y + i * fh, f = floors - i;
      out += line(`M${x} ${yy} h${w}`, '#8fd8cc', 1, 'opacity=".55"');
      for (let c = 0; c < 6; c++) out += rect(x + 12 + c * ((w - 24) / 6) + 4, yy + fh * 0.22, (w - 24) / 6 - 8, fh * 0.56, lit[f + '-' + c] || '#1c4450');
    }
    return out;
  }

  const S = {};

  S.S01 = () => `<div class="titleblock">
      <p class="kicker">Triết học cao học · Nhóm 11</p>
      <h1>${DATA.topic}</h1>
      <p class="question">Hai bức tường cùng màu, cùng tổ thi công, cùng lô sơn.<br>Vì sao ta có thể phải sửa chúng theo hai cách khác nhau?</p>
    </div>`;

  // Bảng tên treo ở ngọn từng nhánh; nhánh do tree.js mọc ra
  S.S02 = () => DATA.tree.map(n => `<div class="plaque ${n.path ? 'path' : ''} lv${n.level}" data-b="${n.level}" style="left:${n.x}px;top:${n.y}px">${n.label}</div>`).join('');

  S.S04 = () => svg(
    G(1, garden()) +
    `<g class="herose">${rose(960, 600, 1.7, '#d34a60')}</g>` +
    `<g data-only="0">${line('M760 850 V520 C760 270 1160 270 1160 520 V850 Z', '#cfeeea', 4, 'opacity=".7"')}${line('M800 520 C805 380 880 330 940 320', '#fff', 6, 'opacity=".35"')}<path class="drop" d="M1010 570 q18 30 0 36 q-18 -6 0 -36" fill="#bfeaff"/></g>`
  ) + h1('Giống nhau đến đâu thì có thể thay thế nhau?') + foot('Giữa rất nhiều bông hồng, điều gì khiến cậu vẫn muốn trở về với đúng bông ấy?', 1);

  S.S05 = () => {
    const xs = [330, 750, 1170, 1590];
    let p = xs.map((x, i) => rose(x, 500, 1.35, '#c4485c')).join('');
    p += G(1, xs.map(x => `<circle cx="${x}" cy="500" r="112" fill="none" stroke="#6cc8f5" stroke-width="5" stroke-dasharray="4 12"/>`).join('') + t(960, 790, 'CÁI RIÊNG · mỗi bông cụ thể', 42, '#9fdcff'));
    p += G(2, xs.map(x => `<circle cx="${x}" cy="500" r="62" fill="#ffe8a0" fill-opacity=".22" stroke="#ffd98a" stroke-width="5"/>`).join('') + t(960, 855, 'CÁI CHUNG · đặc điểm lặp lại ở nhiều bông', 42, '#ffd98a'));
    p += G(3, rect(215, 300, 230, 440, 'none', 'rx="24" stroke="#4fd1a5" stroke-width="6"') +
      line('M470 620 q20 30 0 38 q-20 -8 0 -38', '#bfeaff', 4) + line('M190 430 q-40 70 0 150', '#bfeaff', 5) +
      t(330, 280, 'được chăm sóc', 34, '#8ff0c8') + t(960, 920, 'CÁI ĐƠN NHẤT · lịch sử chăm sóc riêng của một bông', 42, '#8ff0c8'));
    return svg(p) + h1('Cái riêng · Cái chung · Cái đơn nhất');
  };

  S.S06 = () => {
    const bx = 130, by = 190, fh = 22.5;
    let p = `<g class="cad">${building(bx, by, 420, 30, fh)}</g>`;
    [[5, '#4fd1a5', ['Tầng 5', 'căn mẫu đạt']], [12, '#f0b04a', ['Tầng 12', 'cùng mặt bằng']]].forEach(([f, c, label]) => {
      const y = by + (30 - f) * fh;
      p += G(0, rect(bx + 40, y, 420, fh, c, 'fill-opacity=".85"') + line(`M${bx + 460} ${y + 11} h90`, c) + t(bx + 565, y + 8, label[0], 34, c, 'start') + t(bx + 565, y + 46, label[1], 34, c, 'start'), 'slide');
    });
    // căn hộ 1208
    p += G(1, `<g transform="translate(30 0)">` + rect(1010, 250, 780, 620, '#d9d3c3') + rect(1010, 790, 780, 80, '#6d665c') +
      rect(1450, 390, 250, 400, '#16333f', 'stroke="#4d4a45" stroke-width="16"') + line('M1575 390 v400 M1450 590 h250', '#4d4a45', 8) +
      t(1400, 235, 'Căn 1208 · tường cạnh cửa logia', 36) + t(1575, 840, 'Cửa logia', 32) + '</g>');
    p += G(2, `<g transform="translate(30 0)"><path d="M1270 520 q70 -50 140 -10 q40 60 20 140 q-10 90 -90 110 q-90 10 -100 -80 q-20 -90 30 -160Z" fill="#a89f8d" stroke="#e0603f" stroke-width="7" stroke-dasharray="14 10"/>` +
      line('M1290 650 H1140', '#e0603f', 4) + t(1140, 620, 'Mảng đục,', 34, '#8a2d14') + t(1140, 662, 'trát vá sau', 34, '#8a2d14') + '</g>');
    return svg(p) + h1('Có thể nghiệm thu tầng 12 bằng kết quả của tầng 5?') + foot('Cùng một bức tường, hai vùng nền có “tuổi” khác nhau.', 2);
  };

  S.S07 = () => {
    let x = 420, p = '';
    LAYERS.forEach(([name, w, c], i) => {
      p += rect(x, 300, w, 440, c, 'stroke="#10262e" stroke-width="2"');
      const [ly, anchor, dx] = [[262, 'end', 30], [822, 'end', 20], [262, 'middle', -10], [822, 'middle', 0], [222, 'middle', 0], [822, 'start', -20]][i];
      p += line(`M${x + w / 2} ${ly < 500 ? 300 : 740} V${ly < 500 ? ly + 14 : 785}`, '#8fd8cc', 2) + t(x + w / 2 + dx, ly, name, 32, '#eef4ec', anchor);
      if (i === 2) p += line(`M${x + w} 280 V760`, '#ff9a6b', 7, 'stroke-dasharray="6 12"');
      x += w;
    });
    p += line('M700 790 V880', '#ff9a6b', 3) + t(700, 922, 'Thao tác: xả nhám + làm sạch (không phải lớp vật liệu)', 34, '#ffb390');
    p += t(400, 320, 'TRONG', 30, '#9db5ae', 'end') + t(x + 16, 320, 'NGOÀI', 30, '#9db5ae', 'start');
    p += G(1, ['Xác nhận nền đạt', 'Khoanh vùng trát vá trên mặt bằng', 'Kiểm chứng rồi nhân rộng'].map((s, i) =>
      box(1420, 360 + i * 170, 660, 100, s, '#4fd1a5', 34) + (i < 2 ? line(`M1420 ${415 + i * 170} v55 m-14 -16 l14 16 l14 -16`, '#4fd1a5', 5) : '')).join(''));
    return svg(p) + h1('Giữ quy trình chung. Kiểm tra từng nền tường.');
  };

  const peelPatch = (x, y) => `<path d="M${x} ${y} q90 -60 170 -10 q70 50 20 130 q-40 90 -140 60 q-110 -40 -50 -180Z" fill="#a89f8d" stroke="#6d665c" stroke-width="4"/>` +
    `<path d="M${x + 170} ${y - 10} q70 50 20 130 q30 -10 55 -55 q10 -55 -75 -75Z" fill="#f7f1e0" stroke="#bdb49e" stroke-width="3"/>`;

  S.S08 = () => svg(
    rect(120, 240, 820, 620, '#d9d3c3') + rect(590, 360, 250, 500, '#16333f', 'stroke="#4d4a45" stroke-width="16"') + peelPatch(330, 640) +
    t(530, 912, 'A · Căn 1208, sát cửa logia', 38, '#ffd98a') +
    rect(980, 240, 820, 620, '#d3cdbd') + [1060, 1600].map(x => rect(x, 320, 130, 540, '#6d5a46')).join('') +
    [1230, 1330, 1430].map(x => peelPatch(x, 560).replace(/q90 -60 170 -10/, 'q60 -30 100 -5')).join('') +
    t(1390, 912, 'B · Dải tường hành lang', 38, '#ffd98a') +
    G(1, box(960, 300, 620, 100, '“Đổi cả lô sơn?”  Ai đồng ý?', '#f0b04a', 40))
  ) + h1('Cùng tổ thợ. Cùng lô sơn. Hai mảng bong.');

  S.S09 = () => svg(
    peelSection(270, 310, 'A', '#ffd98a') + peelSection(1150, 310, 'B', '#ffd98a') +
    t(470, 810, 'A · bong kéo theo cả bả', 38, '#ffd98a') + t(470, 858, 'mặt tách: trát ↔ bả · có vệt ẩm', 34) +
    t(1430, 810, 'B · lót tách khỏi bả', 38, '#ffd98a') + t(1430, 858, 'mặt tách: bả ↔ lót · có bột mịn', 34) +
    `<ellipse cx="440" cy="600" rx="55" ry="150" fill="#3d6f8a" opacity=".55"/>` +
    G(1, box(960, 935, 1250, 76, 'Vệt ẩm, bột mịn là DẤU HIỆU — chưa phải nguyên nhân', '#6cc8f5', 36))
  ) + h1('Chính xác lớp nào đã tách khỏi lớp nào?');

  S.S10 = () => {
    let rain = '';
    for (let i = 0; i < 80; i++) rain += `M${120 + ((i * 149) % 620)} ${200 + ((i * 97) % 660)} l-22 46 `;
    const water = 'M640 330 C760 380 790 470 860 505 L905 520 L905 640 C905 700 960 720 1030 730';
    return svg(
      `<path class="rain" d="${rain}" stroke="#8fc4e0" stroke-width="3" opacity=".55"/>` + t(330, 915, 'Ngoài logia · mưa xiên', 34) +
      rect(850, 240, 260, 250, '#8d8578') + rect(850, 530, 260, 330, '#8d8578') + rect(880, 500, 60, 28, '#2a2a28') +
      rect(760, 240, 90, 620, '#3c5660', 'opacity=".55"') + rect(850, 488, 260, 18, '#4d4a45') + rect(940, 506, 170, 24, '#4d4a45') +
      t(980, 915, 'Khe tiếp giáp khung cửa – tường', 34) + rect(1110, 240, 40, 620, '#e8e2d2') +
      `<ellipse cx="1060" cy="725" rx="90" ry="110" fill="#3d6f8a" opacity=".6"/>` +
      `<g data-only="0">${line(water, '#6cc8f5', 9, 'stroke-dasharray="18 16" class="flow"')}</g>` +
      `<g data-only="1">${line(water, '#6cc8f5', 11)}</g>` +
      G(2, `<circle cx="895" cy="515" r="44" fill="none" stroke="#4fd1a5" stroke-width="8"/>` + check(895, 515)) +
      rect(1420, 300, 330, 380, '#d9d3c3') + check(1585, 490, '#2f9d6e') + t(1585, 730, 'Vùng khô đối chứng', 34) +
      `<g data-only="0">${t(1585, 790, 'Nét đứt = giả thuyết', 34, '#9fdcff')}</g><g data-only="1">${t(1585, 790, 'Nét liền = đã kiểm tra', 34, '#9fdcff')}</g>` +
      G(2, t(1585, 835, 'Xử lý khe → kiểm tra lại:', 34, '#8ff0c8') + t(1585, 880, 'hết đường nước cũ', 34, '#8ff0c8'))
    ) + h1('Nước đi vào từ đâu?') + foot('Ẩm kéo dài → suy giảm liên kết giữa bả và nền tại A.', 2);
  };

  S.S11 = () => {
    const step = (x, label, c) => box(x, 340, 420, 100, label, c, 34);
    let dust = '';
    for (let i = 0; i < 90; i++) dust += `<circle cx="${760 + ((i * 71) % 900)}" cy="${420 + ((i * 29) % 80)}" r="${2 + (i % 3)}" fill="#fff0c8" opacity=".8"/>`;
    return svg(
      step(360, 'Tổ sơn vệ sinh', '#4fd1a5') + line('M580 340 H730 m-20 -14 l20 14 l-20 14', '#8fd8cc', 5) +
      G(1, step(960, 'Tổ bên tiếp tục xả nhám', '#f0b04a') + dust + line('M1180 340 H1330 m-20 -14 l20 14 l-20 14', '#8fd8cc', 5) + step(1560, 'Bụi bám lại → lăn lót', '#e0603f')) +
      G(2, rect(440, 560, 420, 250, '#f4efe2') + rect(440, 560, 420, 60, '#9fd0c4') + check(650, 720, '#2f9d6e') + t(650, 865, 'Mẫu sạch: bám dính đạt', 36) +
        rect(1060, 590, 420, 220, '#f4efe2') + line('M1060 588 H1480', '#c9b46a', 8, 'stroke-dasharray="3 11"') + `<g transform="rotate(-7 1060 560)">${rect(1060, 500, 420, 55, '#9fd0c4')}</g>` +
        t(1270, 865, 'Mẫu có bụi: tách đúng mặt như hiện trường', 36, '#ffd98a'))
    ) + h1('Bụi còn sót, bụi tái bám hay lớp bả yếu?') + foot('Cùng nền, cùng vật liệu — chỉ khác bụi. (Giả sử kiểm tra xác nhận lớp bả đạt.)', 2);
  };

  S.S12 = () => {
    const arrow = (d, c = '#ffd98a', extra = '') => line(d, c, 7, `marker-end="url(#ah)" ${extra}`);
    return svg(
      `<defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="#ffd98a"/></marker></defs>` +
      box(430, 330, 420, 110, 'Bong sơn tầng 12', '#e0603f', 38) +
      G(1, arrow('M650 330 H1240') + box(1490, 330, 460, 110, 'Điều thợ về sửa lại', '#f0b04a', 36)) +
      G(2, arrow('M1490 395 V640') + box(1490, 720, 460, 110, 'Tầng 13 thiếu người', '#f0b04a', 36)) +
      G(3, arrow('M1250 720 H660') + box(430, 720, 420, 110, 'Chồng việc: xả + lót', '#f0b04a', 36)) +
      G(4, arrow('M430 655 V405', '#ff9a6b', 'stroke-dasharray="20 14" class="flow"') + t(470, 510, 'nguy cơ bụi tái bám', 36, '#ffb390', 'start') + t(470, 556, 'tăng tiếp', 36, '#ffb390', 'start')) +
      G(3, t(960, 560, 'Áp lực bàn giao ↑', 36, '#9db5ae') + t(960, 900, 'Một nguyên nhân → nhiều kết quả (chi phí ↑, lịch lùi). Mỗi mắt xích cần bằng chứng.', 34))
    ) + h1('Bong sơn → Sửa lại → Thiếu người → Chồng việc');
  };

  S.S13 = () => svg(
    rect(150, 290, 720, 540, '#0d252e', 'rx="24" stroke="#6cc8f5" stroke-width="3"') +
    rect(360, 370, 90, 380, '#8d8578') + rect(450, 370, 40, 380, '#e8e2d2') + line('M210 420 C280 430 300 500 352 520', '#6cc8f5', 9) +
    line('M356 490 v70', '#4fd1a5', 16) + check(360, 640) + t(680, 480, 'Xử lý khe', 38) + t(680, 540, 'Xác minh hiệu quả', 34, '#9fdcff') +
    t(510, 800, 'A · đường nước dừng ở khe', 36, '#ffd98a') +
    rect(1050, 290, 720, 540, '#0d252e', 'rx="24" stroke="#f0b04a" stroke-width="3"') +
    rect(1110, 370, 280, 300, '#3a2f24') + t(1250, 530, 'Vùng xả nhám', 34) + rect(1430, 370, 280, 300, '#173a35') + t(1570, 530, 'Vùng lăn lót', 34) +
    line('M1410 340 V700', '#fff', 10, 'stroke-dasharray="22 16"') + t(1410, 800, 'B · tách khu, kiểm tra trước lót', 36, '#ffd98a') +
    G(1, box(960, 920, 1400, 78, 'Đã làm sạch mà bả vẫn rã → phải ĐỔI GIẢ THUYẾT', '#e0603f', 36))
  ) + h1('A · Xử lý đường nước &nbsp;&nbsp; B · Kiểm soát bụi');

  S.S14 = () => {
    const state = i => [0, 1, 4, 7, 9, 12, 13, 18].includes(i) ? 2 : [2, 5, 10, 15, 17].includes(i) ? 1 : 0;
    const p = units(390, 290, 210, 122, (i, x, y, w, h) => {
      const s = state(i);
      return rect(x, y, w, h, '#0f2b35', 'rx="12" stroke="#6b9089" stroke-width="2"') + t(x + 58, y + h / 2 + 10, unitName(i), 30) +
        `<g data-only="0">${brush(x + 160, y + h / 2)}</g>` +
        `<g data-only="1">${s >= 1 ? lens(x + 160, y + h / 2) : brush(x + 160, y + h / 2)}</g>` +
        G(2, s === 2 ? check(x + 160, y + h / 2) : s === 1 ? lens(x + 160, y + h / 2) : brush(x + 160, y + h / 2));
    });
    const legend = brush(520, 905) + t(575, 917, 'Đã thi công', 36, '#eef4ec', 'start') +
      G(1, lens(900, 905) + t(955, 917, 'Đã kiểm tra', 36, '#eef4ec', 'start')) +
      G(2, check(1270, 905) + t(1320, 917, 'Đủ điều kiện bàn giao', 36, '#eef4ec', 'start'));
    return svg(p + legend) + h1('Đã thi công · Đã kiểm tra · Đủ điều kiện bàn giao') ;
  };

  S.S15 = () => {
    const p = units(170, 310, 190, 130, (i, x, y, w, h) => {
      const day = i < 6 ? 1 : i < 12 ? 2 : 0;
      let s = rect(x, y, w, h, '#0f2b35', 'rx="12" stroke="#6b9089" stroke-width="2"') + t(x + w / 2, y + 40, unitName(i), 30);
      if (day) s += G(day, rect(x, y, w, h, '#2f9d6e', 'rx="12" fill-opacity=".28"') + check(x + 70, y + 88) + t(x + 145, y + 100, 'N' + day, 30, '#8ff0c8'));
      else s += G(2, clock(x + w / 2, y + 88));
      return s;
    });
    return svg(p +
      t(1545, 390, 'Đội sửa', 36, '#9db5ae') + t(1545, 450, '10 căn/ngày', 52) + t(1545, 560, 'Nhóm kiểm tra', 36, '#9db5ae') + t(1545, 620, '6 căn/ngày', 52, '#ffd98a') +
      `<g data-only="0">${t(1545, 760, 'Sau 2 ngày,', 40, '#6cc8f5') + t(1545, 815, 'tối đa mấy căn', 40, '#6cc8f5') + t(1545, 870, 'được kiểm tra?', 40, '#6cc8f5')}</g>` +
      `<g data-only="1">${t(1545, 780, 'Ngày 1', 40, '#8ff0c8') + t(1545, 850, '6 / 20', 72, '#8ff0c8')}</g>` +
      G(2, t(1545, 740, 'Sau 2 ngày · tối đa', 36) + t(1545, 830, '12 / 20', 90, '#8ff0c8') + t(1545, 890, 'được kiểm tra', 36) + t(1545, 945, '≥ 8 căn chờ', 44, '#f0b04a'))
    ) + h1('Đội sửa 10 căn/ngày · Nhóm kiểm tra 6 căn/ngày') + foot('12 là giới hạn số căn <b>được kiểm tra</b> — chưa phải số căn đủ điều kiện bàn giao.', 2);
  };

  S.S16 = () => {
    const p = units(170, 310, 190, 130, (i, x, y, w, h) =>
      rect(x, y, w, h, '#0f2b35', 'rx="12" stroke="#6b9089" stroke-width="2"') + t(x + w / 2, y + 75, unitName(i), 30) +
      G(1, rect(x, y, w, h, 'none', 'rx="12" stroke="#6cc8f5" stroke-width="5" stroke-dasharray="14 10" class="glow"')) +
      (i === 13 ? G(2, rect(x, y, w, h, '#3a2a12', 'rx="12" stroke="#f0b04a" stroke-width="5"') + clock(x + 50, y + h / 2) + t(x + 132, y + 60, 'Sửa', 32, '#ffd98a') + t(x + 132, y + 100, 'lại', 32, '#ffd98a')) : ''));
    return svg(p +
      G(1, t(1545, 420, 'Nâng năng lực', 36, '#9db5ae') + t(1545, 485, '10 lượt/ngày', 58, '#6cc8f5') + t(1545, 560, '× 2 ngày = 20 lượt', 38) + t(1545, 660, 'Viền đứt = KHẢ NĂNG', 34, '#9fdcff')) +
      G(2, t(1545, 790, 'Một căn phải', 36, '#ffd98a') + t(1545, 840, 'kiểm tra lần hai?', 36, '#ffd98a'))
    ) + h1('10 lượt kiểm tra/ngày là điều kiện cần trong mô hình này');
  };

  S.S17 = () => `<div class="card"><p class="cardhead">04 · Tất nhiên – Ngẫu nhiên</p><h2>Điều gì buộc phải xảy ra trong điều kiện đã cho?</h2>
    <div class="nums"><div><b>20</b>yêu cầu</div><div><b>12</b>lượt tối đa</div><div class="warn"><b>≥ 8</b>tất yếu chưa kiểm tra</div></div>
    <p data-b="1">Cư dân tình cờ đến đúng lúc đội kiểm tra đi ngang: <b>ngẫu nhiên</b> đối với giới hạn năng lực ấy.</p></div>`;

  S.S18 = () => {
    const jobs = ['Bả', 'Xả nhám', 'Làm sạch', 'Lót', 'Phủ'];
    return `<div class="card wide"><p class="cardhead">05 · Nội dung – Hình thức</p><h2>Cùng công việc, tổ chức theo cách nào?</h2>
      <div class="swap" data-only="0"><ul>${jobs.map(j => `<li>${j}</li>`).join('')}</ul></div>
      <div class="swap zones" data-b="1"><div><h3>Khu 1 · phát sinh bụi</h3><span>Bả</span><span>Xả nhám</span></div><div><h3>Khu 2 · vùng sạch</h3><span>Làm sạch</span><span>Lót</span><span>Phủ</span></div></div>
      <p data-b="1">Đầu việc giữ nguyên, <b>cách tổ chức</b> thay đổi — và có thể tác động đến chất lượng.</p></div>`;
  };

  S.S19 = () => {
    let cut = '';
    let x = 0;
    [['Nền', 120, '#8d8578'], ['Bả', 80, '#f4efe2'], ['Lót', 50, '#9fd0c4'], ['Phủ', 60, '#f2d08f']].forEach(([n, w, c]) => {
      cut += rect(x, 0, w, 260, c) + `<text x="${x + w / 2}" y="300" font-size="30" fill="#eef4ec" text-anchor="middle">${n}</text>`; x += w;
    });
    return `<div class="card wide"><p class="cardhead">06 · Bản chất – Hiện tượng</p><h2>Màu sơn đều cho ta biết được bao nhiêu?</h2>
      <div class="halves"><figure><div class="paint"></div><figcaption>Quan sát được: màu đều, phẳng</figcaption></figure>
      <figure data-b="1"><svg viewBox="0 0 310 320" height="330">${cut}</svg><figcaption>Cần tìm hiểu: quan hệ nền – bả – lót – môi trường</figcaption></figure></div></div>`;
  };

  S.S20 = () => `<div class="meet">
      <svg class="art" viewBox="0 0 1920 1080">${rect(0, 0, 1920, 1080, '#0a1b23')}${rect(120, 200, 560, 640, '#7fa9a4', 'fill-opacity=".18"')}${building(230, 250, 340, 24, 23)}
      ${line('M400 200 V840 M120 200 H680 V840 H120 Z', '#8a6a45', 16)}<path d="M0 960 L260 880 H1660 L1920 960 V1080 H0Z" fill="#3a2a1d"/></svg>
      <h1 class="head">Tách khu vực xả nhám có làm giảm 75% tỷ lệ bong sơn?</h1>
      <div class="board"><div class="row"><div><span>Trước</span><b>8/40</b><small>mảng bong</small></div><i>→</i><div><span>Sau</span><b>2/40</b><small>mảng bong</small></div></div>
      <p>Thay đổi <u>cùng lúc</u>: ① phân khu xả nhám &nbsp;② kiểm tra lại trước lót</p>
      <div class="vote"><button data-vote="A">A · Đủ căn cứ</button><button data-vote="B">B · Chưa tách được tác dụng</button></div></div></div>`;

  S.S21 = (st) => {
    const base = 840, k = 24;
    const lead = st.quiz === 'A' ? 'Con số đúng. Còn nguyên nhân?' : st.quiz === 'B' ? 'Đúng, ta đã thay đổi hai yếu tố.' : '';
    return svg(
      line(`M300 ${base} H1000 M300 ${base} V300`, '#8fd8cc', 3) + [0, 5, 10, 15, 20].map(v => t(280, base - v * k + 10, v + '%', 30, '#9db5ae', 'end') + line(`M300 ${base - v * k} H1000`, '#8fd8cc', 1, 'opacity=".2"')).join('') +
      rect(400, base - 20 * k, 180, 20 * k, '#e0603f') + rect(720, base - 5 * k, 180, 5 * k, '#4fd1a5') +
      t(490, base - 20 * k - 20, '20%', 52) + t(810, base - 5 * k - 20, '5%', 52) + t(490, 892, 'Trước · 8/40', 34) + t(810, 892, 'Sau · 2/40', 34) +
      t(1420, 380, 'Giảm 15 điểm phần trăm', 46) + t(1420, 455, '(20% − 5%) / 20% = 75%', 46, '#ffd98a') + t(1420, 510, 'mức giảm tương đối', 34, '#9db5ae') +
      G(1, box(1420, 610, 800, 92, 'B · Chưa tách được tác dụng ✓', '#4fd1a5', 40)) +
      G(2, box(1225, 760, 350, 130, '① Phân khu', '#f0b04a', 36) + box(1615, 760, 350, 130, '② Kiểm tra lại', '#f0b04a', 36) + t(1420, 875, 'diễn ra song song · nền, độ ẩm chưa chắc giống nhau', 30, '#ffd98a'))
    ) + h1('20% → 5% · Giảm 15 điểm phần trăm · Giảm tương đối 75%') + (lead ? `<p class="lead">${lead}</p>` : '');
  };

  S.S22 = () => {
    const tower = building(1010, 260, 300, 20, 24.5);
    const lit = [[1060, 320, 'Kế thừa'], [1180, 463, 'Phát sinh'], [1096, 610, 'Còn thiếu']].map((w, i) =>
      `<g class="lit" style="animation-delay:${1.6 + i * 1.1}s">${rect(w[0], w[1], 72, 40, '#ffd36e')}</g>`).join('');
    return `<div class="finale">${svg(
      `<g class="door">${tower}${lit}<g transform="translate(0 1500) scale(1 -1)" opacity=".22">${tower}</g></g>` +
      `<path class="doorframe" fill-rule="evenodd" fill="#140e0a" d="M-1200 -800H3120V1880H-1200Z M660 180H1420V900H660Z"/>`
    )}<div class="closing"><p>Kế thừa điều gì?</p><p>Vì sao phát sinh?</p><p>Điều kiện nào còn thiếu?</p><h2 data-b="1">Nhóm 11 xin cảm ơn</h2></div>
    <button class="srcbtn" data-act="sources">Nguồn</button></div>`;
  };

  return S;
})();
