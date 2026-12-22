/* Trạng thái, điều khiển, chuyển cảnh, chế độ người nói / tập / in. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const SC = DATA.scenes, LV = DATA.leaves, KEY = 'caylieu-state-v1';
  const scene = id => SC.find(s => s.id === id);
  const leaf = id => LV.find(l => l.id === id);
  const fmt = s => { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const qs = new URLSearchParams(location.search);

  if (location.hash === '#noi') return speakerView();
  if (qs.has('print')) return printView();

  /* ====== trạng thái ====== */
  const fresh = () => ({ sceneId: 'S01', beat: 0, visitedLeaves: [], quizChoice: null, elapsedSec: 0, history: [], lastLeaf: null });
  let st = fresh(), running = false, paused = false, rehearsal = false, busy = false, skip = false, speaker = null;
  let reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = $('#stage'), content = $('#content'), canopy = $('#canopy'), fx = $('#fx').getContext('2d');
  const tree = Banyan.create($('#bg'));
  if (!tree) document.body.classList.add('nocanvas');

  function fit() {
    const k = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.transform = `translate(${(innerWidth - 1920 * k) / 2}px, ${(innerHeight - 1080 * k) / 2}px) scale(${k})`;
  }
  addEventListener('resize', fit); fit();

  let lastDraw = 0;
  (function loop(now = 0) {
    requestAnimationFrame(loop);
    // nền mờ sau cảnh nội dung: vẽ thưa để nhẹ máy
    const quiet = document.body.dataset.view === 'content' && !(tree && tree.growing);
    if (tree && now - lastDraw > (quiet ? 200 : 30)) { lastDraw = now; tree.draw(now / 1000); }
  })();

  /* ====== tán sáu lá ====== */
  const POS = LV.map(l => ({ x: l.x * 19.2, y: l.y * 10.8, left: l.x < 50 }));
  const leafPath = 'M0 0 C20 -78 170 -92 222 -30 Q240 -8 272 0 Q240 8 222 30 C170 92 20 78 0 0Z'; // lá đa
  function canopyHTML() {
    let art = `<path d="M960 0 C930 180 1000 300 955 470 C920 620 985 760 960 900" fill="none" stroke="#5a3a22" stroke-width="22" stroke-linecap="round"/>`;
    LV.forEach((l, i) => {
      const p = POS[i], dir = p.left ? -1 : 1;
      const sx = 960 + dir * 70, ex = 960 + dir * 330; // cuống (sx) → đầu lá (ex)
      art += `<g class="leafart" data-leaf="${l.id}" style="--c:${l.color}">
        <path class="twig" d="M960 ${p.y - 90} Q${960 + dir * 40} ${p.y - 10} ${sx} ${p.y}" />
        <g transform="translate(${sx} ${p.y}) scale(${dir} 1)">
          <path class="blade" d="${leafPath}"/>
          <path class="vein" d="M0 0 Q135 -6 262 0 M55 -2 L100 -44 M55 -2 L100 42 M112 -4 L162 -48 M112 -4 L162 46 M170 -3 L212 -34 M170 -3 L212 32"/>
        </g>
        <path class="link" d="M${ex} ${p.y} H${p.x + (p.left ? 1 : -1) * 228}"/></g>`;
    });
    const labels = LV.map((l, i) => `<button class="leaflabel" data-leaf="${l.id}" style="left:${POS[i].x}px;top:${POS[i].y}px;--c:${l.color}">
      <span class="no">${l.no}</span><span>${l.name}</span><span class="done">✓</span></button>`).join('');
    return `<svg class="art" viewBox="0 0 1920 1080">${art}</svg><h1 class="head">Sáu cặp phạm trù</h1>${labels}`;
  }
  canopy.innerHTML = canopyHTML();

  function paintCanopy(sel) {
    $$('[data-leaf]', canopy).forEach(el => {
      const id = el.dataset.leaf;
      el.classList.toggle('visited', st.visitedLeaves.includes(id));
      el.classList.toggle('active', id === sel);
      el.classList.toggle('dimmed', !!sel && id !== sel);
    });
  }

  /* ====== dựng cảnh ====== */
  const inCanopy = id => id === 'TREE' || id === 'S03' || ['S17', 'S18', 'S19'].includes(id);
  const CAMS = {
    S01: { x: 960, y: 540, z: 1, ox: 420 }, S02: { x: 960, y: 540, z: 1, ox: 0 }, canopy: { x: 960, y: 420, z: 1.5, ox: 0 },
    content: { x: 960, y: 480, z: 1.2, ox: 0 }, S22: { x: 960, y: 540, z: 1, ox: 480 }
  };
  function applyBeat(root, beat) {
    $$('[data-b]', root).forEach(el => el.classList.toggle('on', beat >= +el.dataset.b));
    $$('[data-only]', root).forEach(el => el.classList.toggle('on', beat === +el.dataset.only));
    $$('.lvl', root).forEach(el => el.classList.toggle('past', +el.dataset.b < beat - 1));
  }
  function crumb(id) {
    const s = scene(id);
    if (id === 'TREE') return 'Triết học › … › 6 cặp phạm trù';
    if (s.leaf) { const l = leaf(s.leaf); return `6 cặp phạm trù › ${l.no} · ${l.name}`; }
    return s.path;
  }
  let shown = null;
  function render(prevId) {
    const id = st.sceneId, s = scene(id);
    const view = id === 'S01' ? 'lake' : id === 'S02' ? 'map' : id === 'S22' ? 'finale' : inCanopy(id) ? 'canopy' : 'content';
    document.body.dataset.view = view;
    document.body.dataset.overlay = ['S17', 'S18', 'S19'].includes(id) ? '1' : '';
    if (tree && shown !== id) {
      tree.wind = view === 'canopy' ? 0.3 : view === 'content' ? 0.5 : 1;
      if (id === 'S01') { tree.move({ x: 960, y: 900, z: 2.1, ox: 300 }, 0); tree.move(CAMS.S01, reduced ? 0 : 9000); }
      else if (id === 'S02') tree.move(CAMS.S02, reduced ? 0 : 6000, !reduced);
      else if (id === 'S22') { tree.move(CAMS.canopy, 0); tree.move(CAMS.S22, reduced ? 0 : 7000); }
      else tree.move(view === 'canopy' ? CAMS.canopy : CAMS.content, reduced ? 0 : 1200);
    }
    if (shown !== id) {
      content.innerHTML = Visuals[id] ? Visuals[id]({ quiz: st.quizChoice }) : '';
      content.classList.remove('enter'); void content.offsetWidth; content.classList.add('enter');
      shown = id;
    }
    applyBeat(content, st.beat);
    if (tree) tree.grow(id === 'S02' ? st.beat : -1, reduced);
    paintCanopy(s && ['S17', 'S18', 'S19'].includes(id) ? s.leaf : null);
    $('#crumb').textContent = crumb(id);
    $('#assume').hidden = !(s && ((s.leaf && !['S04', 'S05', 'S19'].includes(id)) || id === 'S20' || id === 'S21'));
    save(); tell();
  }

  /* ====== hiệu ứng lá ====== */
  const N = 48;
  const poly = pts => { // nội suy lại thành N điểm đều nhau
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = len[len.length - 1] || 1, out = [];
    for (let i = 0, j = 1; i < N; i++) {
      const d = (i / (N - 1)) * total;
      while (j < pts.length - 1 && len[j] < d) j++;
      const k = (d - len[j - 1]) / (len[j] - len[j - 1] || 1);
      out.push([0, 1].map(a => pts[j - 1][a] + (pts[j][a] - pts[j - 1][a]) * k));
    }
    return out;
  };
  const rectPts = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
  const petal = (cx, cy, a, r) => Array.from({ length: 30 }, (_, i) => {
    const t = (i / 29) * Math.PI * 2 - Math.PI, rr = r * Math.cos(t / 2) * (1 + 0.12 * Math.cos(3 * t));
    return [cx + Math.cos(a + t * 0.33) * rr, cy + Math.sin(a + t * 0.33) * rr];
  });
  // 7 đường gân (toạ độ lá: cuống 0,0 → đầu 270,0)
  const VEINS = [[[0, 0], [135, -5], [262, 0]], [[55, -2], [100, -44]], [[55, -2], [100, 42]], [[112, -4], [162, -48]], [[112, -4], [162, 46]], [[170, -3], [212, -34]], [[170, -3], [212, 32]]].map(poly);
  const TARGETS = {
    rose: Array.from({ length: 7 }, (_, i) => poly(petal(960, 540, (i / 7) * Math.PI * 2, i % 2 ? 260 : 340))),
    L1: [rectPts(360, 270, 1200, 540), [[360, 540], [1560, 540]], [[660, 270], [660, 540]], [[960, 270], [960, 540]], [[1260, 270], [1260, 540]], [[760, 540], [760, 810]], [[1160, 540], [1160, 810]]].map(poly),
    L2: [[[200, 330], [620, 390], [820, 500], [905, 520], [905, 650], [1040, 730], [1500, 760]], [[850, 240], [850, 860]], [[1110, 240], [1110, 860]], [[1150, 240], [1150, 860]], [[850, 240], [1150, 240]], [[850, 860], [1150, 860]], [[850, 500], [1110, 500]]].map(poly),
    L3: [rectPts(390, 290, 1122, 542), [[609, 290], [609, 832]], [[837, 290], [837, 832]], [[1065, 290], [1065, 832]], [[1293, 290], [1293, 832]], [[390, 421], [1512, 421]], [[390, 561], [1512, 561]]].map(poly)
  };
  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = v => (v < 0.5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2);
  function drawFx(i, t) {
    const l = LV[i], p = POS[i], dir = p.left ? -1 : 1;
    fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, 1920, 1080);
    if (t <= 0) return;
    const light = clamp((t - 0.25) / 0.6), zoom = ease(clamp((t - 0.85) / 0.8)), morph = ease(clamp((t - 1.65) / 0.55));
    fx.fillStyle = `rgba(7,22,28,${clamp((zoom - 0.55) / 0.45)})`; fx.fillRect(0, 0, 1920, 1080);
    const s = 1 + zoom * 9;
    const ox = (960 + dir * 70) * (1 - zoom) + (960 - dir * 135 * s) * zoom, oy = p.y * (1 - zoom) + 540 * zoom;
    const map = q => [ox + dir * q[0] * s, oy + q[1] * s];
    // phiến lá
    fx.save(); fx.translate(ox, oy); fx.scale(dir * s, s); fx.globalAlpha = 1 - morph;
    const blade = new Path2D(leafPath);
    fx.fillStyle = '#17463c'; fx.fill(blade); fx.strokeStyle = l.color; fx.lineWidth = 3 / s; fx.stroke(blade);
    fx.restore();
    // gân sáng → đường nét không gian mới
    fx.lineCap = 'round'; fx.strokeStyle = l.color; fx.shadowColor = l.color; fx.shadowBlur = 16;
    VEINS.forEach((v, k) => {
      const part = k === 0 ? clamp(light * 1.6) : clamp(light * 1.6 - 0.6);
      if (!part) return;
      let pts = v.map(map);
      if (morph) {
        const target = TARGETS[l.id][k];
        pts = pts.map((q, j) => {
          if (l.id === 'L1') { // cánh hồng rồi mới thành mặt bằng tầng
            const a = TARGETS.rose[k][j];
            return morph < 0.5 ? [0, 1].map(n => q[n] + (a[n] - q[n]) * morph * 2) : [0, 1].map(n => a[n] + (target[j][n] - a[n]) * (morph * 2 - 1));
          }
          return [0, 1].map(n => q[n] + (target[j][n] - q[n]) * morph);
        });
      }
      fx.lineWidth = 5; fx.beginPath();
      const last = Math.max(1, Math.floor((N - 1) * part));
      for (let j = 0; j <= last; j++) j ? fx.lineTo(...pts[j]) : fx.moveTo(...pts[j]);
      fx.stroke();
    });
    fx.shadowBlur = 0;
  }
  function animate(ms, step) {
    return new Promise(res => {
      const t0 = performance.now();
      (function tick() {
        const k = skip || reduced ? 1 : Math.min(1, (performance.now() - t0) / ms);
        step(k);
        k < 1 ? setTimeout(tick, 16) : res();
      })();
    });
  }
  const fxEl = $('#fx');
  async function enterLeaf(i, to) {
    busy = true; skip = false; $('#skip').hidden = false;
    paintCanopy(LV[i].id); chime();
    if (!reduced) {
      fxEl.style.opacity = 1;
      let swapped = false;
      await animate(2200, k => {
        drawFx(i, k * 2.2);
        if (!swapped && k * 2.2 >= 1.65) { swapped = true; go(to, 0); document.body.classList.add('arriving'); }
      });
      if (!swapped) go(to, 0);
      document.body.classList.remove('arriving');
      await animate(350, k => (fxEl.style.opacity = 1 - k));
    } else go(to, 0);
    drawFx(i, 0); busy = false; $('#skip').hidden = true;
  }
  async function leaveLeaf(i) {
    busy = true; skip = false; $('#skip').hidden = false;
    if (!reduced) {
      fxEl.style.opacity = 1; drawFx(i, 1.65);
      go('TREE', 0);
      await animate(1200, k => drawFx(i, 1.65 * (1 - k)));
    } else go('TREE', 0);
    drawFx(i, 0); busy = false; $('#skip').hidden = true;
  }

  /* ====== điều hướng ====== */
  function push() { st.history.push({ sceneId: st.sceneId, beat: st.beat }); if (st.history.length > 200) st.history.shift(); }
  function go(id, beat) {
    const prev = st.sceneId;
    st.sceneId = id; st.beat = beat;
    const s = scene(id);
    if (s && s.leaf) { st.lastLeaf = s.leaf; }
    render(prev);
  }
  function visit(id) { if (!st.visitedLeaves.includes(id)) st.visitedLeaves.push(id); }
  async function openLeaf(lid) {
    if (busy) return;
    push();
    const i = LV.findIndex(l => l.id === lid);
    if (i < 3) await enterLeaf(i, LV[i].first);
    else { chime(); go(LV[i].first, 0); }
  }
  async function next() {
    if (busy) return;
    const id = st.sceneId;
    if (id === 'TREE') {
      const i = LV.findIndex(l => l.id === st.lastLeaf);
      if (i < 5) return openLeaf(LV[i + 1].id);
      push(); return go('S20', 0);
    }
    const s = scene(id);
    if (st.beat < s.beats) { push(); st.beat++; return render(); }
    if (id === 'S22') return;
    if (id === 'S03') return openLeaf('L1');
    const li = s.leaf ? LV.findIndex(l => l.id === s.leaf) : -1;
    if (li >= 0 && leaf(s.leaf).last === id) {
      visit(s.leaf);
      if (li < 3) { push(); return leaveLeaf(li); }
    }
    push(); go(SC[SC.indexOf(s) + 1].id, 0);
  }
  function prev() {
    if (busy || !st.history.length) return;
    const h = st.history.pop();
    drawFx(0, 0); go(h.sceneId, h.beat);
  }
  function openTree() {
    if (busy || st.sceneId === 'TREE' || st.sceneId === 'S03') return;
    push(); go('TREE', 0);
  }
  function vote(c) {
    if (busy || st.sceneId !== 'S20') return;
    st.quizChoice = c; push(); go('S21', 0);
  }

  /* ====== âm thanh (tổng hợp tại chỗ, không dùng tệp nhạc ngoài) ====== */
  let ac = null, soundOn = false, master = null;
  function toggleSound() {
    soundOn = !soundOn;
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
      [146.8, 220, 293.7].forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
        o.frequency.value = f; g.gain.value = 0.012; lfo.frequency.value = 0.05 + i * 0.03; lg.gain.value = 0.008;
        lfo.connect(lg).connect(g.gain); o.connect(g).connect(master); o.start(); lfo.start();
      });
    }
    ac.resume(); master.gain.setTargetAtTime(soundOn ? 1 : 0, ac.currentTime, 0.4);
    toast(soundOn ? 'Âm thanh: bật' : 'Âm thanh: tắt');
  }
  function chime() {
    if (!soundOn || !ac) return;
    [880, 1318.5].forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.08;
      o.frequency.value = f; g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1.5);
    });
  }
  let toastTimer;
  function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 1800); }

  /* ====== đồng hồ, tập tự chạy, lưu ====== */
  let lastTick = performance.now();
  setInterval(() => {
    const now = performance.now(), dt = (now - lastTick) / 1000; lastTick = now;
    if (!running || paused) return;
    st.elapsedSec = Math.min(st.elapsedSec + dt, rehearsal ? DATA.duration : 1e5);
    if (rehearsal) autoplay();
    if (Math.floor(st.elapsedSec) % 2 === 0) save();
    tell();
  }, 250);
  async function autoplay() {
    if (busy) return;
    const t = st.elapsedSec, s = SC.find(x => t < x.end) || SC[SC.length - 1];
    const beat = (s.at || []).filter(a => t - s.start >= a).length;
    if (st.sceneId === s.id) { if (beat > st.beat) { st.beat = beat; render(); } return; }
    const cur = scene(st.sceneId);
    if (cur && cur.leaf) visit(cur.leaf);
    const li = s.leaf ? LV.findIndex(l => l.id === s.leaf) : -1;
    if (li >= 0 && li < 3 && leaf(s.leaf).first === s.id) {
      const ci = cur && cur.leaf ? LV.findIndex(l => l.id === cur.leaf) : -1;
      if (ci >= 0 && ci < 3) await leaveLeaf(ci);
      await enterLeaf(li, s.id);
    } else {
      if (cur && cur.id === 'S16') await leaveLeaf(2);
      go(s.id, beat);
    }
  }
  function save() { if (running) try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  /* ====== người nói ====== */
  function openSpeaker() {
    speaker = window.open(location.pathname + '#noi', 'nguoinoi', 'width=900,height=760');
    if (!speaker) toast('Trình duyệt chặn cửa sổ mới — hãy cho phép pop-up');
    setTimeout(tell, 600);
  }
  function tell() {
    if (speaker && !speaker.closed) speaker.postMessage({ caylieu: 'state', st: { sceneId: st.sceneId, beat: st.beat, lastLeaf: st.lastLeaf, elapsedSec: st.elapsedSec }, running, paused }, '*');
  }
  addEventListener('message', e => {
    if (!speaker || e.source !== speaker || !e.data) return;
    const c = e.data.caylieu;
    if (c === 'next') next(); else if (c === 'prev') prev(); else if (c === 'pause') { paused = !paused; tell(); } else if (c === 'hello') tell();
  });

  /* ====== sự kiện ====== */
  function start(resume, auto) {
    if (running) return;
    if (!resume) st = fresh();
    rehearsal = auto; running = true; lastTick = performance.now(); shown = null;
    $('#start').hidden = true;
    document.activeElement && document.activeElement.blur();
    render();
  }
  function fullscreen() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); }
  const closeLayers = () => { if (!$('#sources').hidden) { $('#sources').hidden = true; return true; } return false; };

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'f') return fullscreen();
    if (k === 'm') return toggleSound();
    if (k === 'Escape') return void closeLayers();
    if (!running) return; // màn chờ: bấm nút bằng chuột hoặc Enter trên nút đang chọn
    if ([' ', 'Enter', 'PageDown', 'ArrowRight', 'PageUp', 'ArrowLeft'].includes(k)) e.preventDefault();
    if (e.repeat || !$('#sources').hidden) return;
    if ([' ', 'Enter', 'PageDown', 'ArrowRight'].includes(k)) next();
    else if (k === 'PageUp' || k === 'ArrowLeft') prev();
    else if (k === 't') openTree();
    else if (k === 'p') openSpeaker();
  });
  addEventListener('keyup', e => { if (running && e.key === ' ') e.preventDefault(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) b.blur();
    if (e.detail > 1) return; // khóa click kép
    const lf = e.target.closest('#canopy [data-leaf]');
    if (lf && inCanopy(st.sceneId)) return openLeaf(lf.dataset.leaf);
    if (!b) return;
    if (b.dataset.vote) return vote(b.dataset.vote);
    const a = b.dataset.act;
    if (a === 'start') start(false, false);
    else if (a === 'resume') start(true, false);
    else if (a === 'rehearse') start(false, true);
    else if (a === 'print') location.search = '?print=1';
    else if (a === 'sources') $('#sources').hidden = false;
    else if (a === 'close') closeLayers();
    else if (a === 'skip') skip = true;
  });
  $('#reduce').checked = reduced;
  $('#reduce').addEventListener('change', e => { reduced = e.target.checked; document.body.classList.toggle('reduced', reduced); });
  document.body.classList.toggle('reduced', reduced);
  $('#sources ol').innerHTML = DATA.sources.map(s => `<li>${s}</li>`).join('');

  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && (saved.sceneId === 'TREE' || scene(saved.sceneId))) {
      st = { ...fresh(), ...saved };
      const b = $('[data-act=resume]'); b.hidden = false;
      b.textContent = `Tiếp tục (${st.sceneId === 'TREE' ? 'tán cây' : st.sceneId} · ${fmt(st.elapsedSec)})`;
      $('[data-act=start]').textContent = 'Bắt đầu lại';
    }
  } catch (e) {}
  if (tree) tree.move(CAMS.S01, 0);

  /* ====== cửa sổ người nói ====== */
  function speakerView() {
    document.body.className = 'speaker';
    document.title = 'Người nói · Cây đa';
    document.body.innerHTML = `<header><b id="clk">00:00</b><span> / 20:00</span><em id="pace"></em></header>
      <h2 id="now"></h2><p id="note"></p><p id="nxt"></p>
      <nav><button data-c="prev">◀ Lùi</button><button data-c="pause" id="pz">Tạm dừng</button><button data-c="next">Tiến ▶</button></nav>`;
    const host = window.opener || (window.parent !== window ? window.parent : null);
    const send = c => host && host.postMessage({ caylieu: c }, '*');
    document.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { b.blur(); send(b.dataset.c); } });
    addEventListener('keydown', e => {
      if ([' ', 'Enter', 'PageDown', 'ArrowRight'].includes(e.key)) { e.preventDefault(); if (!e.repeat) send('next'); }
      if (['PageUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); if (!e.repeat) send('prev'); }
    });
    addEventListener('message', e => {
      if (e.source !== host || !e.data || e.data.caylieu !== 'state') return;
      const { st: s, running, paused } = e.data, t = s.elapsedSec;
      const i = s.sceneId === 'TREE' ? -1 : SC.findIndex(x => x.id === s.sceneId);
      const li = LV.findIndex(l => l.id === s.lastLeaf);
      const cur = i >= 0 ? SC[i] : null;
      const upcoming = cur ? SC[i + 1] : scene(li < 5 ? LV[li + 1].first : 'S20');
      $('#clk').textContent = fmt(t);
      let pace = '', cls = '';
      if (cur && running) {
        if (t < cur.start) { pace = `Sớm ${fmt(cur.start - t)}`; cls = 'early'; }
        else if (t > cur.end) { pace = `Trễ ${fmt(t - cur.end)}`; cls = 'late'; }
        else pace = `Đúng nhịp · cảnh này đến ${fmt(cur.end)}`;
      }
      $('#pace').textContent = pace; $('#pace').className = cls;
      $('#now').textContent = cur ? `${cur.id} · ${cur.title}${cur.beats ? ` · nhịp ${s.beat + 1}/${cur.beats + 1}` : ''}` : 'Tán sáu lá';
      $('#note').textContent = cur ? cur.notes : 'Bấm tiến để mở lá kế tiếp, hoặc bấm vào một lá trên màn chiếu.';
      $('#nxt').textContent = upcoming ? `Cảnh tiếp: ${upcoming.id} · ${upcoming.title}` : 'Hết.';
      $('#pz').textContent = paused ? 'Chạy tiếp' : 'Tạm dừng';
    });
    send('hello');
  }

  /* ====== bản in: mỗi cảnh một trang ====== */
  function printView() {
    document.body.className = 'print reduced';
    document.body.innerHTML = '';
    const bg = document.createElement('canvas');
    const w = Banyan.create(bg);
    if (w) { w.move({ x: 960, y: 540, z: 1, ox: 0 }, 0); w.draw(3); }
    const url = w ? bg.toDataURL('image/jpeg', 0.85) : '';
    SC.forEach(s => {
      const page = document.createElement('section');
      const view = ['S01', 'S02', 'S22'].includes(s.id) ? s.id : 'x';
      page.className = 'page v-' + view;
      let body = Visuals[s.id] ? Visuals[s.id]({ quiz: 'B' }) : '';
      if (s.id === 'S03') body = `<h1 class="head">Sáu cặp phạm trù</h1><div class="printleaves">${LV.map(l => `<p style="border-color:${l.color}">${l.no} · ${l.name}</p>`).join('')}</div>`;
      page.innerHTML = `${url ? `<img class="bgimg" src="${url}">` : ''}<div class="shade"></div><div class="content">${body}</div><span class="pageno">${s.id} · ${s.title}</span>`;
      document.body.appendChild(page);
      applyBeat(page, s.beats);
      $$('[data-only]', page).forEach(el => el.classList.toggle('on', +el.dataset.only === (s.id === 'S04' ? 0 : s.beats)));
    });
  }
})();
