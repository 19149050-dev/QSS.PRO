/* Cây đa cổ thụ giữa tiên cảnh — vẽ hoàn toàn bằng Canvas 2D.
   Phần tĩnh (trời, núi, thân, rễ) vẽ sẵn một lần; tán lá, linh khí, sương, hạc vẽ động mỗi khung hình.
   Camera {x, y, z, ox}: ox dời cả cây sang ngang (chừa chỗ cho tiêu đề). */
window.Banyan = (function () {
  const W = 1920, H = 1080, TAU = Math.PI * 2;
  const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const bez = (p, t) => {
    const u = 1 - t;
    return [0, 1].map(i => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i]);
  };
  function glow(c, x, y, rx, ry, rgb, a) {
    c.save(); c.translate(x, y); c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
  }
  // đoạn cong thuôn dần
  function taper(c, p, w0, w1, color, from = 0, to = 1, n = 26) {
    c.strokeStyle = color; c.lineCap = 'round';
    let a = bez(p, from);
    for (let i = 1; i <= n; i++) {
      const k = from + ((to - from) * i) / n, b = bez(p, k);
      c.lineWidth = w0 + (w1 - w0) * k;
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); a = b;
    }
  }

  /* ---------- khung cành chính ---------- */
  const LIMBS = [
    { p: [[900, 600], [760, 440], [520, 470], [190, 370]], w: 78 },
    { p: [[920, 560], [800, 330], [640, 270], [400, 180]], w: 66 },
    { p: [[940, 540], [880, 360], [820, 220], [720, 60]], w: 62 },
    { p: [[975, 540], [1040, 350], [1010, 190], [1070, 20]], w: 60 },
    { p: [[1000, 560], [1110, 340], [1280, 260], [1500, 150]], w: 68 },
    { p: [[1020, 610], [1180, 450], [1420, 470], [1750, 350]], w: 76 },
    { p: [[900, 660], [700, 570], [560, 600], [330, 560]], w: 46 },
    { p: [[1030, 670], [1220, 560], [1400, 620], [1600, 530]], w: 44 }
  ];
  const TRUNK = 52; // số thớ thân

  /* ---------- tán lá ---------- */
  const TONES = [['#06231f', '#0b3a2f'], ['#0d4434', '#1b6a48'], ['#175a40', '#347f52'], ['#24704a', '#7fae5c']];
  function clumpSprite(tone, seed) {
    const [c, x] = make(220, 160), r = rng(seed);
    for (let i = 0; i < 260; i++) {
      const a = r() * TAU, d = Math.sqrt(r()), px = 110 + Math.cos(a) * d * 92, py = 80 + Math.sin(a) * d * 58;
      const lit = (1 - (py - 22) / 116) * 0.7 + r() * 0.3;
      x.save(); x.translate(px, py); x.rotate(r() * TAU);
      x.fillStyle = TONES[tone][lit > 0.55 ? 1 : 0];
      const L = 7 + r() * 6;
      x.beginPath(); x.moveTo(-L, 0); x.quadraticCurveTo(0, -L * 0.75, L, 0); x.quadraticCurveTo(0, L * 0.75, -L, 0); x.fill();
      if (tone === 3 && lit > 0.75) { x.fillStyle = 'rgba(255,236,160,.45)'; x.fillRect(-L * 0.6, -1, L * 1.2, 1.4); }
      x.restore();
    }
    return c;
  }

  function build() {
    const R = rng(29);
    const sprites = TONES.map((_, t) => [0, 1, 2].map(i => clumpSprite(t, 101 + t * 17 + i * 5)));

    // vị trí các khóm lá: men theo cành và phủ thành vòm
    const clumps = [];
    const add = (x, y, tone, s) => clumps.push({ x, y, tone, s, v: (R() * 3) | 0, ph: R() * TAU, rot: (R() - 0.5) * 0.5 });
    LIMBS.forEach(l => {
      for (let k = 0.32; k <= 1.02; k += 0.075) {
        const p = bez(l.p, k);
        for (let j = 0; j < 5; j++) {
          const dx = (R() - 0.5) * 230, dy = (R() - 0.62) * 170;
          add(p[0] + dx, p[1] + dy, dy < -40 ? 3 : dy < 5 ? 2 : 1, 0.55 + R() * 0.55);
        }
      }
    });
    for (let i = 0; i < 230; i++) {
      const a = Math.PI * (1 + R()), d = Math.sqrt(R());
      add(960 + Math.cos(a) * d * 830, 410 + Math.sin(a) * d * 400 + (R() - 0.5) * 90, R() < 0.55 ? 0 : 1, 0.75 + R() * 0.65);
    }
    clumps.sort((a, b) => a.tone - b.tone || a.y - b.y);

    // thân, rễ, cành (vẽ sẵn ở độ phân giải 1.5 lần)
    const S = 1.5, OX = 200, OY = 150;
    const [wood, c] = make((W + OX * 2) * S, (H + OY * 2) * S);
    c.scale(S, S); c.translate(OX, OY);
    const barkCols = ['#1c110d', '#2b1a12', '#3b2618', '#4c321e', '#22150f'];

    // rễ bạnh
    for (let i = 0; i < 34; i++) {
      const side = i % 2 ? 1 : -1, reach = 90 + R() * 420;
      const p = [[960 + side * R() * 60, 800 + R() * 90], [960 + side * (80 + R() * 60), 930 + R() * 40], [960 + side * reach * 0.65, 940 + R() * 60], [960 + side * reach, 985 + R() * 45]];
      taper(c, p, 24 + R() * 30, 2, barkCols[(R() * 5) | 0]);
      if (R() < 0.4) taper(c, p, 4, 1, 'rgba(214,170,96,.35)');
    }
    // cành chính và cành con
    function twig(x, y, ang, len, w, depth) {
      const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len, bend = (R() - 0.5) * len * 0.7;
      const p = [[x, y], [x + Math.cos(ang) * len * 0.35 - Math.sin(ang) * bend, y + Math.sin(ang) * len * 0.35 + Math.cos(ang) * bend], [x + Math.cos(ang) * len * 0.7, y + Math.sin(ang) * len * 0.7], [ex, ey]];
      taper(c, p, w, w * 0.45, barkCols[depth % 4], 0, 1, 12);
      if (depth > 0) for (let i = 0; i < 2; i++) twig(ex, ey, ang + (i ? 1 : -1) * (0.35 + R() * 0.5), len * 0.68, w * 0.48, depth - 1);
    }
    LIMBS.forEach(l => {
      taper(c, l.p, l.w, l.w * 0.22, '#24160f');
      for (let i = 0; i < 6; i++) {
        const off = (R() - 0.5) * l.w * 0.6;
        taper(c, l.p.map((q, j) => [q[0] + off * (j ? 0.6 : 1), q[1] + off * 0.5]), 5 + R() * 9, 2, barkCols[1 + ((R() * 3) | 0)]);
      }
      taper(c, l.p.map(q => [q[0], q[1] - l.w * 0.3]), 5, 1, 'rgba(255,205,120,.45)'); // viền nắng
      [0.35, 0.55, 0.72, 0.9].forEach((k, i) => {
        const p = bez(l.p, k), q = bez(l.p, k + 0.03);
        twig(p[0], p[1], Math.atan2(q[1] - p[1], q[0] - p[0]) + (i % 2 ? 0.85 : -0.95), 85 + R() * 55, l.w * 0.22 * (1.1 - k * 0.5), 2);
      });
    });
    // thân: nhiều thớ quấn bện
    for (let i = 0; i < TRUNK; i++) {
      const u = i / (TRUNK - 1) - 0.5, tw = (R() - 0.5) * 120;
      const limb = LIMBS[Math.min(5, Math.max(0, Math.round((u + 0.5) * 5 + (R() - 0.5) * 2)))];
      const top = bez(limb.p, 0.1 + R() * 0.12);
      const p = [[960 + u * 420 + (R() - 0.5) * 40, 950 + R() * 40], [960 + u * 170 + tw, 830], [960 + u * 190 - tw, 690], top];
      const w = 16 + R() * 30;
      taper(c, p, w * 1.25, w * 0.6, '#140c09', 0, 1, 34);
      taper(c, p, w, w * 0.45, barkCols[(R() * 4) | 0], 0, 1, 34);
      if (R() < 0.45) taper(c, p.map(q => [q[0] - w * 0.3, q[1]]), 2.4, 1, u > -0.05 ? 'rgba(255,190,105,.55)' : 'rgba(110,200,190,.35)', 0, 1, 34);
    }
    // hốc thân phát linh quang
    glow(c, 958, 790, 46, 100, '255,215,130', 0.55);
    c.fillStyle = '#150b07'; c.beginPath(); c.moveTo(958, 700); c.bezierCurveTo(995, 750, 990, 830, 965, 880); c.bezierCurveTo(930, 850, 925, 760, 958, 700); c.fill();
    glow(c, 958, 800, 20, 62, '255,236,170', 0.95);
    // rễ khí và thân phụ
    [[330, 420], [520, 430], [1430, 440], [1600, 400]].forEach(([x, y]) => {
      for (let i = 0; i < 7; i++) {
        const dx = (R() - 0.5) * 34;
        const p = [[x + dx, y], [x + dx * 2.2, y + 180], [x - dx, y + 400], [x + dx * 1.6 + (x < 960 ? -20 : 20), 975]];
        taper(c, p, 4 + R() * 9, 7 + R() * 7, barkCols[1 + ((R() * 3) | 0)], 0, 1, 30);
        if (R() < 0.3) taper(c, p, 1.6, 1.6, 'rgba(230,185,110,.4)', 0, 1, 30);
      }
    });
    // rễ buông mảnh (đung đưa)
    const vines = [];
    LIMBS.forEach(l => {
      for (let i = 0; i < 15; i++) {
        const p = bez(l.p, 0.3 + R() * 0.7);
        vines.push({ x: p[0] + (R() - 0.5) * 60, y: p[1] + 8, len: 60 + R() * 230, ph: R() * TAU, w: 0.8 + R() * 1.6 });
      }
    });
    const ribbons = Array.from({ length: 11 }, () => {
      const l = LIMBS[(R() * 8) | 0], p = bez(l.p, 0.35 + R() * 0.55);
      return { x: p[0], y: p[1] + 14, len: 55 + R() * 75, ph: R() * TAU };
    });
    const lamps = [[300, 545], [515, 520], [690, 395], [1250, 390], [1420, 545], [1625, 470]].map(([x, y]) => ({ x, y, ph: R() * TAU }));
    return { sprites, clumps, wood, vines, ribbons, lamps, S, OX, OY };
  }

  /* ---------- trời và núi ---------- */
  function buildSky() {
    const [cv, c] = make(W, H), R = rng(5);
    const g = c.createLinearGradient(0, 0, 0, H);
    [[0, '#050a1f'], [0.3, '#10284a'], [0.52, '#24606e'], [0.66, '#d9a870'], [0.72, '#7d8d84'], [1, '#08222c']].forEach(s => g.addColorStop(...s));
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(220,240,255,${R() * 0.75})`; c.beginPath(); c.arc(R() * W, R() * 430, R() * 1.5, 0, TAU); c.fill(); }
    c.globalCompositeOperation = 'lighter';
    glow(c, 960, 620, 900, 420, '255,170,90', 0.42);
    glow(c, 800, 185, 280, 280, '190,225,255', 0.3);
    for (let i = 0; i < 70; i++) glow(c, R() * W, 90 + R() * 480, 90 + R() * 240, 10 + R() * 28, R() < 0.5 ? '130,190,220' : '255,190,140', 0.05 + R() * 0.07);
    c.globalCompositeOperation = 'source-over';
    // trăng
    c.fillStyle = '#f4f6e6'; c.beginPath(); c.arc(800, 185, 66, 0, TAU); c.fill();
    [[781, 167, 17], [822, 200, 12], [788, 215, 9]].forEach(m => glow(c, m[0], m[1], m[2], m[2], '150,170,170', 0.45));
    return cv;
  }
  function peak(c, R, x, base, h, w, top, bottom) {
    const g = c.createLinearGradient(0, base - h, 0, base);
    g.addColorStop(0, top); g.addColorStop(0.75, bottom); g.addColorStop(1, 'rgba(150,185,180,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(x - w, base);
    const n = 9;
    for (let i = 1; i < n; i++) {
      const k = i / n, shoulder = Math.pow(Math.sin(k * Math.PI), 0.45);
      c.lineTo(x - w + 2 * w * k + (R() - 0.5) * w * 0.22, base - h * shoulder * (0.82 + R() * 0.26));
    }
    c.lineTo(x + w, base); c.fill();
    c.strokeStyle = 'rgba(210,235,225,.1)'; c.lineWidth = 2;
    for (let i = 0; i < 8; i++) { const sx = x + (R() - 0.5) * w * 1.1; c.beginPath(); c.moveTo(sx, base - h * (0.4 + R() * 0.35)); c.lineTo(sx + (R() - 0.5) * 18, base - h * 0.14); c.stroke(); }
  }
  function pagoda(c, x, y, s) {
    c.fillStyle = '#0c2430';
    for (let i = 0; i < 4; i++) {
      const w = (34 - i * 6) * s, yy = y - i * 20 * s;
      c.fillRect(x - w * 0.45, yy - 14 * s, w * 0.9, 14 * s);
      c.beginPath(); c.moveTo(x - w, yy - 11 * s); c.quadraticCurveTo(x - w * 0.5, yy - 15 * s, x, yy - 24 * s); c.quadraticCurveTo(x + w * 0.5, yy - 15 * s, x + w, yy - 11 * s); c.quadraticCurveTo(x, yy - 17 * s, x - w, yy - 11 * s); c.fill();
      glow(c, x, yy - 7 * s, 6 * s, 6 * s, '255,205,120', 0.9);
    }
    c.fillRect(x - 1, y - 112 * s, 2, 30 * s);
  }
  function buildMountains(seed, count, hMin, hMax, top, bottom, withPagoda) {
    const [cv, c] = make(W + 800, H), R = rng(seed);
    c.translate(400, 0);
    for (let i = 0; i < count; i++) {
      const x = -340 + (i + R() * 0.7) * ((W + 680) / count), side = Math.min(1, Math.abs(x - 960) / 760);
      const h = (hMin + R() * (hMax - hMin)) * (0.5 + side * 0.65), w = 55 + R() * 110;
      peak(c, R, x, 775, h, w, top, bottom);
      if (withPagoda && (i === 1 || i === count - 2)) pagoda(c, x, 775 - h * 0.93, 1);
    }
    for (let i = 0; i < 16; i++) glow(c, R() * W, 700 + R() * 90, 160 + R() * 300, 22 + R() * 34, '185,215,205', 0.2);
    return cv;
  }
  function buildIsland(seed) {
    const [cv, c] = make(320, 340), R = rng(seed);
    const g = c.createLinearGradient(0, 70, 0, 260);
    g.addColorStop(0, '#31565a'); g.addColorStop(1, '#0c2029');
    c.fillStyle = g; c.beginPath(); c.moveTo(40, 90);
    [[100, 72], [175, 82], [245, 68], [285, 92], [240, 135], [215, 180], [180, 165], [160, 255], [135, 180], [100, 190], [80, 130]].forEach(p => c.lineTo(p[0] + (R() - 0.5) * 14, p[1] + (R() - 0.5) * 14));
    c.fill();
    c.strokeStyle = 'rgba(12,32,36,.8)'; c.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const x = 80 + R() * 160; c.beginPath(); c.moveTo(x, 150); c.quadraticCurveTo(x + 12, 200, x - 6, 215 + R() * 80); c.stroke(); }
    for (let i = 0; i < 34; i++) glow(c, 55 + R() * 220, 62 + R() * 24, 10 + R() * 16, 8 + R() * 10, R() < 0.3 ? '255,180,190' : '80,160,110', 0.9);
    pagoda(c, 165, 68, 0.62);
    return cv;
  }

  function create(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    canvas.width = W; canvas.height = H;
    const T = build(), sky = buildSky();
    const far = buildMountains(41, 13, 190, 390, '#3d6e7c', '#5d8e8f', false);
    const mid = buildMountains(77, 9, 130, 310, '#173f4d', '#2f5f62', true);
    const isles = [buildIsland(3), buildIsland(9)];
    const R = rng(63);
    const motes = Array.from({ length: 130 }, () => ({ x: R() * W, y: R() * H, s: 0.8 + R() * 2.4, ph: R() * TAU, v: 8 + R() * 26, gold: R() < 0.65 }));
    const petals = Array.from({ length: 36 }, () => ({ x: R() * W, ph: R() * TAU, v: 26 + R() * 34, s: 5 + R() * 6, off: R() * 1000 }));
    const cam = { x: 960, y: 540, z: 1, ox: 0 };
    let tween = null, wind = 1, windTarget = 1, burst = 0;
    // nhánh tri thức mọc ra ở cảnh sơ đồ
    let grown = -1, born = [];

    function layer(d) {
      const z = 1 + (cam.z - 1) * d;
      ctx.setTransform(z, 0, 0, z, W / 2 - z * (W / 2 + (cam.x - W / 2) * d) + z * cam.ox * d, H / 2 - z * (H / 2 + (cam.y - H / 2) * d));
    }

    // cả cây thu nhỏ quanh gốc để vòm lá không bị cắt đỉnh
    function treeLayer() { layer(1); ctx.translate(960, 1000); ctx.scale(0.83, 0.83); ctx.translate(-960, -1000); }

    function backdrop(t) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(sky, 0, 0);
      layer(0.16); ctx.globalAlpha = 0.85; ctx.drawImage(far, -400 - cam.ox * 0.16, 0); ctx.globalAlpha = 1;
      layer(0.26);
      [[150, 215, 0.95, 0], [1650, 105, 0.7, 1], [520, 110, 0.45, 1]].forEach(([x, y, s, i], k) => {
        const bob = Math.sin(t * 0.45 + k * 2) * 9, xx = x - cam.ox * 0.26;
        ctx.drawImage(isles[i], xx, y + bob, 320 * s, 340 * s);
        // thác đổ
        const fx = xx + 232 * s, fy = y + bob + 98 * s;
        const g = ctx.createLinearGradient(0, fy, 0, fy + 360 * s);
        g.addColorStop(0, 'rgba(225,248,255,.75)'); g.addColorStop(1, 'rgba(225,248,255,0)');
        ctx.fillStyle = g; ctx.fillRect(fx, fy, 9 * s, 360 * s);
        ctx.fillStyle = 'rgba(255,255,255,.6)';
        for (let j = 0; j < 12; j++) { const p = (t * 0.55 + j / 12) % 1; ctx.fillRect(fx + ((j * 5) % 9) * s, fy + p * 300 * s, 1.6, 18 * s * (1 - p)); }
      });
      layer(0.4); ctx.drawImage(mid, -400 - cam.ox * 0.4, 0);
      mist(t, 0.45, 745, '180,215,205', 0.2);
    }

    function mist(t, d, y, rgb, a) {
      layer(d);
      for (let k = 0; k < 7; k++) {
        const x = ((k * 390 + t * (9 + (k % 3) * 5)) % (W + 1100)) - 550;
        glow(ctx, x, y + Math.sin(k * 2.3 + t * 0.2) * 26, 420, 52, rgb, a);
      }
    }

    function water(t) {
      layer(0.75);
      const g = ctx.createLinearGradient(0, 770, 0, 1130);
      g.addColorStop(0, 'rgba(83,135,130,.95)'); g.addColorStop(0.25, '#123b47'); g.addColorStop(1, '#030d15');
      ctx.fillStyle = g; ctx.fillRect(-900, 772, W + 1800, 700);
      ctx.lineWidth = 2;
      for (let i = 0; i < 150; i++) {
        const y = 778 + Math.pow((i % 50) / 50, 1.5) * 310, x = ((i * 397) % (W + 600)) - 300 + Math.sin(t * 0.6 + i) * 30;
        const gold = Math.max(0, 1 - Math.abs(x - 960) / 520);
        ctx.strokeStyle = gold > 0.15 ? `rgba(255,214,140,${0.1 + gold * 0.4 * Math.abs(Math.sin(t + i))})` : 'rgba(160,215,215,.15)';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 18 + (i % 6) * 12, y); ctx.stroke();
      }
    }

    // trận đồ xoay dưới gốc
    function array(t) {
      treeLayer();
      ctx.save(); ctx.translate(960, 985); ctx.scale(1, 0.2); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, 0, 0, 640, 640, '90,230,200', 0.2);
      [[560, 1, 72], [455, -1.4, 36], [330, 2, 24]].forEach(([r, v, n], k) => {
        ctx.rotate(t * 0.05 * v);
        ctx.strokeStyle = k === 1 ? 'rgba(255,214,130,.65)' : 'rgba(120,240,215,.55)';
        ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r - 30, 0, TAU); ctx.stroke();
        ctx.lineWidth = 5;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * (r - 24), Math.sin(a) * (r - 24)); ctx.lineTo(Math.cos(a + (i % 3) * 0.012) * (r - 6), Math.sin(a + (i % 3) * 0.012) * (r - 6)); ctx.stroke();
        }
        ctx.rotate(-t * 0.05 * v);
      });
      ctx.restore();
    }

    function foliage(t, lo, hi) {
      treeLayer();
      for (const k of T.clumps) {
        if (k.tone < lo || k.tone > hi) continue;
        const sway = Math.sin(t * 0.9 + k.ph + k.x * 0.004) * 5 * wind;
        const w = 220 * k.s, h = 160 * k.s;
        ctx.drawImage(T.sprites[k.tone][k.v], k.x - w / 2 + sway, k.y - h / 2 + Math.cos(t * 0.7 + k.ph) * 2.5 * wind, w, h);
      }
    }

    function tree(t) {
      treeLayer();
      // đảo đá ôm gốc
      ctx.fillStyle = '#0a1d22';
      [[960, 1030, 520, 62], [640, 1010, 170, 46], [1310, 1006, 190, 52]].forEach(r => { ctx.beginPath(); ctx.ellipse(r[0], r[1], r[2], r[3], 0, 0, TAU); ctx.fill(); });
      ctx.drawImage(T.wood, -T.OX, -T.OY, T.wood.width / T.S, T.wood.height / T.S);
      ctx.lineCap = 'round';
      T.vines.forEach(v => {
        const s = Math.sin(t * 0.8 + v.ph) * 12 * wind;
        ctx.strokeStyle = 'rgba(132,104,66,.72)'; ctx.lineWidth = v.w;
        ctx.beginPath(); ctx.moveTo(v.x, v.y); ctx.quadraticCurveTo(v.x + s * 0.3, v.y + v.len * 0.55, v.x + s, v.y + v.len); ctx.stroke();
      });
    }

    function ornaments(t) {
      treeLayer();
      T.ribbons.forEach(r => {
        const s = Math.sin(t * 1.1 + r.ph) * 14 * wind;
        ctx.strokeStyle = '#b0283a'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(r.x, r.y);
        ctx.bezierCurveTo(r.x + s * 0.2, r.y + r.len * 0.35, r.x - s * 0.4, r.y + r.len * 0.65, r.x + s, r.y + r.len); ctx.stroke();
      });
      T.lamps.forEach(l => {
        const s = Math.sin(t * 0.9 + l.ph) * 6 * wind, x = l.x + s, y = l.y + 44;
        ctx.strokeStyle = '#6b5030'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(l.x, l.y - 14); ctx.lineTo(x, y - 24); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 62, 62, '255,150,70', 0.5); ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#ff9a45'; ctx.beginPath(); ctx.ellipse(x, y, 17, 22, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.ellipse(x, y, 7, 20, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#5a2418'; ctx.fillRect(x - 10, y - 26, 20, 6); ctx.fillRect(x - 10, y + 20, 20, 6); ctx.fillRect(x - 1, y + 26, 2, 16);
      });
    }

    // linh khí xoắn quanh thân, lá sáng rơi, đom đóm, tia sáng
    function spirit(t) {
      treeLayer();
      ctx.globalCompositeOperation = 'lighter';
      for (let s = 0; s < 3; s++) {
        let prev = null;
        for (let i = 0; i < 46; i++) {
          const k = (t * (0.07 + s * 0.012) + i * 0.0085 + s / 3) % 1;
          const a = k * TAU * 2.6 + s * 2.1, rr = 250 - k * 130 + Math.sin(k * 9) * 20;
          const p = [960 + Math.cos(a) * rr, 975 - k * 560 + Math.sin(a) * 28];
          if (prev && Math.abs(prev[1] - p[1]) < 90) {
            ctx.strokeStyle = s === 1 ? `rgba(255,210,120,${(i / 46) * 0.75})` : `rgba(110,245,215,${(i / 46) * 0.7})`;
            ctx.lineWidth = 1 + (i / 46) * 6 * (0.6 + 0.4 * Math.sin(a));
            ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
          }
          prev = p;
        }
        if (prev) glow(ctx, prev[0], prev[1], 24, 24, s === 1 ? '255,220,140' : '130,250,220', 0.9);
      }
      glow(ctx, 958, 800, 130, 170, '255,200,110', 0.22 + 0.1 * Math.sin(t * 1.6) + burst * 0.4);
      // tia sáng
      for (let i = 0; i < 6; i++) {
        const x = 520 + i * 190 + Math.sin(t * 0.25 + i) * 40;
        const g = ctx.createLinearGradient(x, 0, x - 190, 900);
        g.addColorStop(0, `rgba(255,232,170,${0.07 + 0.04 * Math.sin(t * 0.6 + i * 1.7)})`); g.addColorStop(1, 'rgba(255,232,170,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, -80); ctx.lineTo(x + 66, -80); ctx.lineTo(x - 140, 960); ctx.lineTo(x - 310, 960); ctx.fill();
      }
      layer(1.12);
      motes.forEach(m => {
        const x = (m.x + Math.sin(t * 0.4 + m.ph) * 40 + W) % W, y = (((m.y - t * m.v) % H) + H) % H;
        const a = 0.25 + 0.6 * Math.abs(Math.sin(t * 1.3 + m.ph)), rgb = m.gold ? '255,218,130' : '130,245,225';
        glow(ctx, x, y, m.s * 5, m.s * 5, rgb, a * 0.6);
        ctx.fillStyle = `rgba(${rgb},${a})`; ctx.beginPath(); ctx.arc(x, y, m.s * 0.8, 0, TAU); ctx.fill();
      });
      ctx.globalCompositeOperation = 'source-over';
      petals.forEach(p => {
        const y = ((t * p.v + p.off) % 900) + 140, x = p.x + Math.sin(t * 0.8 + p.ph) * 60;
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t + p.ph) * 1.4);
        ctx.fillStyle = 'rgba(196,224,118,.85)'; ctx.beginPath(); ctx.moveTo(-p.s, 0); ctx.quadraticCurveTo(0, -p.s * 0.7, p.s, 0); ctx.quadraticCurveTo(0, p.s * 0.7, -p.s, 0); ctx.fill(); ctx.restore();
      });
    }

    function cranes(t) {
      layer(0.5);
      for (let i = 0; i < 6; i++) {
        const x = ((t * 34 + i * 74 + (i % 2) * 30) % (W + 900)) - 450, y = 190 + i * 17 + (i % 3) * 30 + Math.sin(t * 0.7 + i) * 14;
        const s = 1 - (i % 3) * 0.17, f = Math.sin(t * 3.2 + i * 0.8) * 19;
        ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = 'rgba(240,246,238,.92)';
        ctx.beginPath(); ctx.moveTo(30, -3); ctx.quadraticCurveTo(0, -5, -26, 2); ctx.quadraticCurveTo(0, 8, 30, -3); ctx.fill();
        ctx.beginPath(); ctx.moveTo(8, 0); ctx.quadraticCurveTo(-4, -12 - f, -34, -10 - f * 1.3); ctx.quadraticCurveTo(-10, -2 - f * 0.4, -10, 2); ctx.fill();
        ctx.restore();
      }
    }

    function knowledge(t, now) {
      if (grown < 0) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const nodes = DATA.tree, byId = Object.fromEntries(nodes.map(n => [n.id, n]));
      nodes.forEach((n, idx) => {
        if (n.level > grown) return;
        const k = Math.max(0, Math.min(1, (now - born[n.level] - (idx % 4) * 90) / 1300)), e = 1 - Math.pow(1 - k, 2.4);
        if (!k) return;
        const from = n.parent ? byId[n.parent] : { x: 960, y: 1060 };
        const dy = from.y - n.y, p = [[from.x, from.y], [from.x, from.y - dy * 0.75 - 40], [n.x, n.y + dy * 0.75 + 30], [n.x, n.y]];
        const w = (n.path ? 34 : 20) - n.level * 3.4;
        ctx.globalAlpha = n.path ? 1 : 0.8;
        ctx.globalCompositeOperation = 'lighter';
        taper(ctx, p, w * 2.6, w, n.path ? 'rgba(255,196,90,.07)' : 'rgba(90,225,200,.05)', 0, e, 24);
        ctx.globalCompositeOperation = 'source-over';
        taper(ctx, p, w * 1.25, w * 0.5, '#1d100a', 0, e, 36);
        taper(ctx, p, w * 0.82, w * 0.3, '#5a3a20', 0, e, 36);
        taper(ctx, p, Math.max(2, w * 0.22), 1.6, n.path ? '#ffd77e' : '#83e6cd', 0, e, 36);
        // chồi lá dọc nhánh
        for (let j = 1; j <= 5; j++) {
          const at = j / 6;
          if (e < at) break;
          const q = bez(p, at), q2 = bez(p, at + 0.02), a = Math.atan2(q2[1] - q[1], q2[0] - q[0]) + (j % 2 ? 1.15 : -1.15);
          const grow = Math.min(1, (e - at) * 4), L = (15 + (j % 3) * 4) * grow;
          ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(a + Math.sin(t * 1.5 + j + idx) * 0.12);
          ctx.fillStyle = j % 2 ? '#6fc47a' : '#b6d96a';
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L, -L * 0.75, L * 2.1, 0); ctx.quadraticCurveTo(L, L * 0.75, 0, 0); ctx.fill(); ctx.restore();
        }
        ctx.globalCompositeOperation = 'lighter';
        if (k < 1) { const tip = bez(p, e); glow(ctx, tip[0], tip[1], 56, 56, '255,236,170', 1); }
        else {
          const since = (now - born[n.level] - 1300) / 800;
          if (since > 0 && since < 1) { // bừng linh quang khi đơm ngọn
            ctx.strokeStyle = `rgba(255,226,150,${1 - since})`; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.ellipse(n.x, n.y, 80 + since * 170, 30 + since * 70, 0, 0, TAU); ctx.stroke();
          }
          glow(ctx, n.x, n.y, 190, 78, n.path ? '255,196,100' : '90,220,200', 0.22 + 0.07 * Math.sin(t * 2 + idx));
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      });
    }

    function draw(sec) {
      const now = performance.now();
      if (tween) {
        const k = Math.min(1, (now - tween.t0) / tween.ms), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        ['x', 'y', 'z', 'ox'].forEach(a => (cam[a] = tween.from[a] + (tween.to[a] - tween.from[a]) * e));
        burst = tween.spark ? Math.sin(k * Math.PI) : 0;
        if (k === 1) { tween = null; burst = 0; }
      }
      wind += (windTarget - wind) * 0.04;
      backdrop(sec); cranes(sec); water(sec);
      foliage(sec, 0, 1);
      array(sec);
      tree(sec);
      foliage(sec, 2, 3);
      ornaments(sec);
      spirit(sec);
      mist(sec, 1.2, 1035, '150,200,200', 0.17);
      knowledge(sec, now);
    }

    return {
      draw,
      move(to, ms, withSpark) {
        const dest = { ox: 0, ...to };
        if (!ms) { Object.assign(cam, dest); tween = null; burst = 0; return; }
        tween = { from: { ...cam }, to: dest, ms, t0: performance.now(), spark: withSpark };
      },
      // level = cấp đã mọc tới (-1 là ẩn); instant = không diễn hoạt
      grow(level, instant) {
        const now = performance.now();
        for (let i = 0; i <= level; i++) {
          if (i > grown) born[i] = instant ? -1e6 : now + (level - grown > 1 ? i * 500 : 0);
        }
        grown = level;
      },
      get growing() { return grown >= 0 && now() - Math.max(...born.slice(0, grown + 1)) < 2600; },
      set wind(v) { windTarget = v; }
    };
    function now() { return performance.now(); }
  }
  return { create };
})();
