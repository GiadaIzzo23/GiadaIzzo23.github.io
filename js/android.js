/*
  Half-bust android, pre-rendered in Blender Cycles from the front. One image of the plating, and two
  24-frame loops of what is under it. The pointer opens a lens in the plating and, inside it only, the
  body moves: on the human side bones in the centre, muscles and vessels on the rim; on the machine side
  a single layer of motors, gears and sensors, turning.
*/
const stage = document.getElementById('stage');
const canvas = document.getElementById('gl');
const ctx = canvas.getContext('2d');
const bar = document.getElementById('loadbar');
const tag = document.getElementById('tag');
const nameEl = document.querySelector('.name');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// render camera (see scene.py): image 900x1080, vertical field 2*atan(12/70), 2.45 m from the pivot
const IW = 1050, IH = 1260, NF = 24, FPS = 12;
const F = (IH / 2) / (12 / 70), D = 2.45, ZC = 1.315, PZ = -0.07;
function project(p, deg) { // body point (metres, three.js axes) -> image pixel, for the view turned by deg
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), dz = p[2] - PZ;
  const x = p[0] * c + dz * s, z = -p[0] * s + dz * c + PZ, depth = D + PZ - z;
  return [IW / 2 + x * F / depth, IH / 2 - (p[1] - ZC) * F / depth];
}

const LABELS = {
  skull: ['Skull', 'Software: C, C++, Java, Python, TypeScript.', '#skills'],
  eye: ['Eye', 'Curious by nature: studied in Ireland, Germany and Spain.', '#about'],
  neck: ['Spine', 'ROS 2: the backbone of my smart-walker pipeline.', '#projects'],
  ribs: ['Rib cage', 'My thesis: obstacle detection for a smart walker.', '#projects'],
  vessels: ['Vessels', 'Teaching kids to code at CoderDojo since 2016.', '#about'],
  arm: ['Arm', 'Hands-on with Arduino, Raspberry Pi and micro:bit.', '#skills'],
  board: ['Compute board', 'Linux, virtual machines, databases.', '#skills'],
  camera: ['Camera', 'Smart walker: six ultrasonic sensors, nine decision states.', '#projects'],
  drive: ['Main motor', 'Embedded C/C++ on an Arduino Mega 2560, the brain of my smart-walker sensors.', '#projects'],
  servo: ['Shoulder actuator', 'Hardware–software integration.', '#skills'],
  battery: ['Battery pack', 'BSc in Computer Engineering, University of Padua.', '#skills'],
  frame: ['Aluminium frame', 'Calm under pressure: debugging on real hardware.', '#about'],
};
const ANCHORS = {
  skull: [0.03, 1.62, 0.0], eye: [0.0316, 1.557, 0.02], neck: [0.0, 1.41, -0.05], ribs: [0.05, 1.24, 0.0], vessels: [0.08, 1.33, -0.03], arm: [0.21, 1.17, -0.08],
  board: [-0.036, 1.6, -0.05], camera: [-0.0316, 1.557, 0.02], drive: [-0.06, 1.228, -0.02], servo: [-0.17, 1.3, -0.07], battery: [-0.08, 1.165, -0.07], frame: [-0.016, 1.3, -0.1],
};

/* ---------- frames ---------- */
const frames = { ext: null, mid: [], out: [] };
const pad = (i) => String(i).padStart(2, '0');
const img = (src) => new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
async function loadAll() {
  let done = 0; const total = 1 + NF * 2; const tick = () => { bar.style.transform = `scaleX(${++done / total})`; };
  frames.ext = await img('assets/frames/ext.webp'); tick();
  if (!frames.ext) { document.body.classList.add('nogl'); return; }
  document.body.classList.add('ready'); dirty = true;
  for (let i = 0; i < NF; i++) { const [o, m] = await Promise.all([img(`assets/frames/out_${pad(i)}.webp`), img(`assets/frames/mid_${pad(i)}.webp`)]); frames.out[i] = o; frames.mid[i] = m; tick(); tick(); }
}
const pick = (arr, i) => { for (let k = 0; k < NF; k++) { const f = arr[(i - k + NF) % NF]; if (f) return f; } return null; };

/* ---------- layout: head just under the name, chest cut inside the faded band ---------- */
let W = 1, H = 1, dpr = 1, S = 1, OX = 0, OY = 0, topY = 0, bandY = 1;
function resize() {
  const b = stage.getBoundingClientRect(); W = b.width; H = b.height; dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  const top = Math.max(H * 0.08, nameEl.getBoundingClientRect().bottom - b.top + H * 0.03); topY = top;
  const [, yHead] = project([0, 1.695, 0], 0), [, yCut] = project([0, 1.15, 0.05], 0), [xL] = project([-0.26, 1.3, 0], 0), [xR] = project([0.26, 1.3, 0], 0);
  S = Math.min((H * 0.86 - top) / (yCut - yHead), W / (xR - xL));
  OX = W / 2 - IW / 2 * S; OY = top - yHead * S;
  bandY = Math.min(H * 0.82, OY + yCut * S);
  dirty = true;
}

/* ---------- pointer, lens, idle wander ---------- */
const pointer = { x: 0, y: 0, inside: false, last: -1e9 };
const lens = { x: 0, y: 0, r: 0 }; let current = null, dirty = true, last = { f: -1, x: 0, y: 0, r: 0 };
stage.addEventListener('pointermove', (e) => {
  const b = stage.getBoundingClientRect(); pointer.x = e.clientX - b.left; pointer.y = e.clientY - b.top; pointer.last = performance.now();
  pointer.inside = pointer.y < bandY && pointer.y > topY - 20; stage.style.cursor = pointer.inside ? 'crosshair' : 'default';
});
stage.addEventListener('pointerleave', () => { pointer.inside = false; pointer.last = performance.now(); });
stage.addEventListener('click', () => { if (current && pointer.inside) location.hash = LABELS[current][2]; });

const off = document.createElement('canvas'), octx = off.getContext('2d');
function draw(f) {
  const ext = frames.ext, mid = pick(frames.mid, f), out = pick(frames.out, f); if (!ext) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  ctx.drawImage(ext, OX, OY, IW * S, IH * S);
  if (lens.r < 2 || !mid || !out) return;
  if (off.width !== canvas.width || off.height !== canvas.height) { off.width = canvas.width; off.height = canvas.height; }
  const o = octx; o.setTransform(dpr, 0, 0, dpr, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, W, H);
  o.save(); o.beginPath(); o.arc(lens.x, lens.y, lens.r, 0, Math.PI * 2); o.clip();
  o.drawImage(out, OX, OY, IW * S, IH * S);                                     // rim: muscles and vessels; the whole machine
  o.save(); o.beginPath(); o.arc(lens.x, lens.y, lens.r * 0.55, 0, Math.PI * 2); o.clip();
  o.clearRect(0, 0, W, H); o.drawImage(mid, OX, OY, IW * S, IH * S); o.restore(); // centre: bones; the machine is the same single layer
  // depth under the cut edge of the plating, and the edge itself
  o.globalCompositeOperation = 'source-atop';
  const g = o.createRadialGradient(lens.x, lens.y, lens.r * 0.78, lens.x, lens.y, lens.r);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.38)'); o.fillStyle = g; o.fillRect(0, 0, W, H);
  o.beginPath(); o.arc(lens.x, lens.y, lens.r - 0.8, 0, Math.PI * 2); o.lineWidth = 1.6; o.strokeStyle = 'rgba(245,248,250,0.85)'; o.stroke();
  o.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(off, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function nearestAnchor() {
  let best = null, bd = 1e9; const deg = 0;
  for (const k in ANCHORS) { const [u, v] = project(ANCHORS[k], deg); const d = Math.hypot(OX + u * S - lens.x, OY + v * S - lens.y); if (d < bd) { bd = d; best = k; } }
  return bd < lens.r * 0.7 ? best : null;
}
let t0 = performance.now(), prev = t0;
function frame(now) {
  const dt = Math.min((now - prev) / 1000, 0.05); prev = now; const t = (now - t0) / 1000;
  const idle = !pointer.inside && now - pointer.last > 1800;
  let tx, ty, tr;
  if (idle) { const s = still ? 2 : t; tx = W * 0.5 + Math.sin(s * 0.37) * Math.min(W, H) * 0.16; ty = (topY + bandY) / 2 + Math.sin(s * 0.23 + 1.3) * (bandY - topY) * 0.3; tr = (bandY - topY) * 0.36; }
  else { tx = pointer.x; ty = pointer.y; tr = pointer.inside ? (bandY - topY) * 0.4 : 0; }
  const k = 1 - Math.pow(0.0008, dt);
  lens.x += (tx - lens.x) * k; lens.y += (ty - lens.y) * k; lens.r += (tr - lens.r) * (1 - Math.pow(0.02, dt));
  const f = still ? 0 : Math.floor(t * FPS) % NF;   // the body moves only where the plating is open
  if (dirty || f !== last.f || Math.abs(lens.x - last.x) > 0.3 || Math.abs(lens.y - last.y) > 0.3 || Math.abs(lens.r - last.r) > 0.3) {
    draw(f); last = { f, x: lens.x, y: lens.y, r: lens.r }; dirty = false;
    const lbl = lens.r > 30 ? nearestAnchor() : null;
    if (lbl !== current) { current = lbl; if (lbl) { tag.querySelector('b').textContent = LABELS[lbl][0]; tag.querySelector('span').textContent = LABELS[lbl][1]; } }
    tag.style.opacity = lbl ? 1 : 0;
    tag.style.transform = `translate(${Math.max(8, Math.min(W - 250, lens.x + lens.r * 0.8))}px,${Math.max(topY, lens.y - lens.r * 0.9)}px)`;
  }
  requestAnimationFrame(frame);
}
resize(); new ResizeObserver(resize).observe(stage);
loadAll(); requestAnimationFrame(frame);

// the address is assembled here, so bots reading the HTML do not find it
for (const a of document.querySelectorAll('a.mail')) { const m = a.dataset.k.split(',').map((n) => String.fromCharCode(n - 7)).reverse().join(''); a.href = 'mailto:' + m; a.textContent = m; }
