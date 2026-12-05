// The flight deck, seen from the captain's seat: window frames, glareshield, instrument panel,
// pedestal and overhead, with displays that show the selected aircraft's own data.
// It is a small scene of its own, drawn over the world after the depth buffer is cleared, so
// parts half a metre from the eye do not cost the outside view its depth precision.
import * as THREE from 'three';
import { FT, KT, NM, DEG, clamp } from './geo.js';

const EYE = new THREE.Vector3(-0.53, 0, 0);     // left seat; x right, y up, forward is -z
const PX = 384;                                 // display resolution
const FONT = '"IBM Plex Mono", ui-monospace, monospace';
const WHITE = '#f2f4f6', GREEN = '#35e06f', CYAN = '#3fd6f2', MAGENTA = '#ff5ad6', AMBER = '#ffb52e';

function makeScreen(w = PX, h = PX) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { c, g: c.getContext('2d'), tex, w, h };
}

const line = (g, x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
function text(g, s, x, y, size, color, align = 'left', weight = 500) {
  g.font = `${weight} ${size}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.fillText(s, x, y);
}

// A moving scale with the present value boxed at its middle. vertical: larger values upward.
function tape(g, x, y, w, h, value, step, px, labelEvery, fmt, ticksRight) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#1a1e24'; g.fillRect(x, y, w, h);
  const yc = y + h / 2;
  g.strokeStyle = WHITE; g.lineWidth = 2;
  const from = Math.floor((value - h / 2 / px) / step) * step;
  for (let v = from; v <= value + h / 2 / px + step; v += step) {
    const yy = yc + (value - v) * px;
    const major = Math.round(v / step) % Math.round(labelEvery / step) === 0;
    const tx = ticksRight ? x + w : x;
    line(g, tx, yy, tx + (ticksRight ? -1 : 1) * (major ? 12 : 7), yy);
    if (major && v >= 0) text(g, fmt(v), ticksRight ? x + w - 16 : x + 16, yy + 6, 17, WHITE, ticksRight ? 'right' : 'left');
  }
  g.restore();
}

function valueBox(g, x, y, w, h, s, color = WHITE, size = 22) {
  g.fillStyle = '#05070a'; g.fillRect(x, y, w, h);
  g.strokeStyle = WHITE; g.lineWidth = 2; g.strokeRect(x, y, w, h);
  text(g, s, x + w / 2, y + h / 2 + size * 0.36, size, color, 'center', 600);
}

// ---------------------------------------------------------------- displays

function drawPfd(s, d) {
  const g = s.g, W = s.w;
  g.fillStyle = '#07090c'; g.fillRect(0, 0, W, W);
  const cx = 180, cy = 182, half = 108, pp = 5.2;

  // Attitude: sky and ground behind a fixed aircraft symbol
  g.save();
  g.beginPath(); g.roundRect(cx - half, cy - half, half * 2, half * 2, 16); g.clip();
  g.translate(cx, cy); g.rotate(-d.bank); g.translate(0, d.pitch * pp);
  g.fillStyle = '#2f7fd6'; g.fillRect(-500, -900, 1000, 900);
  g.fillStyle = '#8a5a2b'; g.fillRect(-500, 0, 1000, 900);
  g.strokeStyle = WHITE; g.lineWidth = 2;
  line(g, -500, 0, 500, 0);
  for (let p = -40; p <= 40; p += 5) {
    if (!p) continue;
    const y = -p * pp, w = p % 10 === 0 ? 42 : 20;
    line(g, -w, y, w, y);
    if (p % 10 === 0) { text(g, String(Math.abs(p)), -w - 8, y + 6, 15, WHITE, 'right'); text(g, String(Math.abs(p)), w + 8, y + 6, 15, WHITE, 'left'); }
  }
  g.restore();
  // Bank pointer and scale
  g.save();
  g.translate(cx, cy);
  g.strokeStyle = WHITE; g.lineWidth = 2;
  for (const a of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) {
    const r0 = half - 4, r1 = half - (a % 30 === 0 ? 18 : 12), t = a * DEG;
    line(g, Math.sin(t) * r0, -Math.cos(t) * r0, Math.sin(t) * r1, -Math.cos(t) * r1);
  }
  g.rotate(-d.bank);
  g.fillStyle = WHITE; g.beginPath(); g.moveTo(0, -half + 20); g.lineTo(-8, -half + 34); g.lineTo(8, -half + 34); g.fill();
  g.restore();
  g.strokeStyle = '#ffd21f'; g.lineWidth = 5; g.lineCap = 'square';
  for (const m of [-1, 1]) { line(g, cx + m * 76, cy, cx + m * 30, cy); line(g, cx + m * 30, cy, cx + m * 30, cy + 13); }
  g.fillStyle = '#ffd21f'; g.fillRect(cx - 4, cy - 4, 8, 8);

  // Speed on the left, altitude on the right
  tape(g, 6, cy - half, 56, half * 2, d.spd, 10, 2.3, 20, v => String(v), true);
  valueBox(g, 2, cy - 17, 62, 34, String(Math.round(d.spd)));
  tape(g, 300, cy - half, 78, half * 2, d.alt, 100, 0.2, 500, v => String(v), false);
  valueBox(g, 296, cy - 17, 86, 34, String(Math.round(d.alt / 10) * 10), WHITE, 21);

  // Top line: what the speed is, the callsign, the altitude set on the autopilot panel
  text(g, d.spdLabel, 34, 52, 16, CYAN, 'center');
  text(g, d.flight, cx, 34, 22, GREEN, 'center', 600);
  if (d.mach) text(g, 'M ' + d.mach.toFixed(2).replace(/^0/, ''), cx, 58, 15, WHITE, 'center');
  if (d.selAlt != null) text(g, String(d.selAlt), 340, 52, 18, MAGENTA, 'center', 600);
  else text(g, 'ALT', 340, 52, 16, CYAN, 'center');

  // Vertical speed
  const vs = Math.round(d.vs / 50) * 50;
  text(g, (vs > 0 ? '▲ ' : vs < 0 ? '▼ ' : '') + Math.abs(vs), 340, 318, 17, Math.abs(vs) > 50 ? GREEN : WHITE, 'center');
  text(g, 'FT/MIN', 340, 336, 11, '#9aa3ad', 'center');

  // Heading strip
  const hy = 306, hw = 216, hx = cx - hw / 2, hp = 3.4;
  g.save();
  g.beginPath(); g.rect(hx, hy, hw, 44); g.clip();
  g.fillStyle = '#1a1e24'; g.fillRect(hx, hy, hw, 44);
  g.strokeStyle = WHITE; g.lineWidth = 2;
  for (let v = Math.floor((d.hdg - 40) / 5) * 5; v <= d.hdg + 40; v += 5) {
    const x = cx + (v - d.hdg) * hp, n = ((v % 360) + 360) % 360;
    line(g, x, hy, x, hy + (n % 10 === 0 ? 10 : 6));
    if (n % 30 === 0) text(g, n === 0 ? 'N' : n === 90 ? 'E' : n === 180 ? 'S' : n === 270 ? 'W' : String(n / 10), x, hy + 30, 17, WHITE, 'center');
  }
  g.restore();
  g.fillStyle = '#ffd21f'; g.beginPath(); g.moveTo(cx, hy + 2); g.lineTo(cx - 7, hy - 9); g.lineTo(cx + 7, hy - 9); g.fill();
  text(g, String(Math.round(d.hdg) % 360).padStart(3, '0') + '°', cx, 374, 17, GREEN, 'center', 600);
  s.tex.needsUpdate = true;
}

function drawNd(s, d) {
  const g = s.g, W = s.w;
  g.fillStyle = '#05070a'; g.fillRect(0, 0, W, W);
  const cx = W / 2, cy = 300, R = 246, h = d.hdg * DEG, k = R / (d.range * NM);
  const ch = Math.cos(h), sh = Math.sin(h);
  // Heading-up compass arc
  g.strokeStyle = WHITE; g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cy, R, Math.PI * 1.13, Math.PI * 1.87); g.stroke();
  for (let a = 0; a < 360; a += 10) {
    const t = a * DEG - h, x = Math.sin(t), y = -Math.cos(t);
    if (y > -0.35) continue;
    line(g, cx + x * R, cy + y * R, cx + x * (R - (a % 30 === 0 ? 14 : 8)), cy + y * (R - (a % 30 === 0 ? 14 : 8)));
    if (a % 30 === 0) {
      g.save(); g.translate(cx + x * (R - 30), cy + y * (R - 30)); g.rotate(t);
      text(g, String(a / 10), 0, 6, 17, WHITE, 'center'); g.restore();
    }
  }
  g.setLineDash([6, 8]);
  g.strokeStyle = '#8f98a3';
  g.beginPath(); g.arc(cx, cy, R / 2, Math.PI * 1.02, Math.PI * 1.98); g.stroke();
  g.setLineDash([]);
  text(g, String(d.range / 2), cx - R / 2 - 6, cy - 8, 14, '#8f98a3', 'right');
  g.strokeStyle = WHITE; line(g, cx, cy - 16, cx, cy - R + 16);

  const place = (e, n) => [cx + (e * ch - n * sh) * k, cy - (e * sh + n * ch) * k];
  // The airport
  const [ax, ay] = place(d.airport.e, d.airport.n);
  if (ay > 20 && ay < W - 8 && ax > 8 && ax < W - 8) {
    g.strokeStyle = CYAN; g.lineWidth = 2;
    g.beginPath(); g.arc(ax, ay, 7, 0, Math.PI * 2); g.stroke();
    text(g, d.airport.name, ax + 12, ay + 5, 15, CYAN);
  }
  // Other traffic, with height relative to this aircraft in hundreds of feet
  for (const o of d.others) {
    const [x, y] = place(o.e, o.n);
    if (y < 44 || y > W - 6 || x < 6 || x > W - 6) continue;
    const near = Math.hypot(o.e, o.n) < 6 * NM && Math.abs(o.dalt) < 1200;
    g.strokeStyle = g.fillStyle = near ? AMBER : WHITE;
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 6, y); g.lineTo(x, y + 7); g.lineTo(x - 6, y); g.closePath();
    if (near) g.fill(); else g.stroke();
    const rel = Math.round(o.dalt / 100);
    if (Math.abs(rel) < 99) text(g, (rel >= 0 ? '+' : '−') + String(Math.abs(rel)).padStart(2, '0'), x, rel >= 0 ? y - 11 : y + 22, 13, near ? AMBER : WHITE, 'center');
  }
  // Own aircraft
  g.strokeStyle = WHITE; g.lineWidth = 3;
  g.beginPath(); g.moveTo(cx, cy - 14); g.lineTo(cx - 11, cy + 12); g.lineTo(cx + 11, cy + 12); g.closePath(); g.stroke();

  g.fillStyle = '#05070a'; g.fillRect(cx - 34, 6, 68, 32);
  g.strokeStyle = WHITE; g.lineWidth = 2; g.strokeRect(cx - 34, 6, 68, 32);
  text(g, String(Math.round(d.hdg) % 360).padStart(3, '0'), cx, 30, 22, WHITE, 'center', 600);
  text(g, 'GS ' + Math.round(d.gs), 10, 26, 17, WHITE);
  text(g, 'TRK', cx - 44, 28, 13, GREEN, 'right');
  text(g, d.airport.name, W - 10, 22, 16, CYAN, 'right');
  text(g, d.airport.dist.toFixed(1) + ' NM', W - 10, 42, 15, WHITE, 'right');
  text(g, d.range + ' NM', 10, W - 12, 14, '#8f98a3');
  s.tex.needsUpdate = true;
}

function drawFlight(s, d) {
  const g = s.g, W = s.w;
  g.fillStyle = '#05070a'; g.fillRect(0, 0, W, W);
  text(g, d.flight, 20, 58, 44, WHITE, 'left', 600);
  text(g, [d.type, d.reg].filter(Boolean).join('  ·  '), 20, 92, 20, CYAN);
  g.strokeStyle = '#3a414b'; g.lineWidth = 2; line(g, 20, 112, W - 20, 112);
  text(g, 'ROUTE', 20, 142, 14, '#8f98a3');
  text(g, d.route || 'not known', 20, 172, d.route ? 26 : 20, d.route ? GREEN : '#8f98a3', 'left', 600);
  text(g, 'SQUAWK', 20, 214, 14, '#8f98a3');
  text(g, d.squawk || '----', 20, 242, 24, WHITE, 'left', 600);
  text(g, 'ALTIMETER', 200, 214, 14, '#8f98a3');
  text(g, d.qnh ? d.qnh.toFixed(0) + ' hPa' : '----', 200, 242, 24, WHITE, 'left', 600);
  text(g, 'GEAR', 20, 290, 14, '#8f98a3');
  for (let i = 0; i < 3; i++) {
    const x = 96 + i * 62;
    g.strokeStyle = d.gear ? GREEN : '#59616b'; g.lineWidth = 2; g.strokeRect(x, 268, 50, 32);
    text(g, d.gear ? 'DN' : 'UP', x + 25, 291, 17, d.gear ? GREEN : '#8f98a3', 'center', 600);
  }
  text(g, d.utc + ' UTC', 20, W - 22, 20, WHITE);
  text(g, d.src, W - 20, W - 22, 14, '#8f98a3', 'right');
  s.tex.needsUpdate = true;
}

function drawMcp(s, d) {
  const g = s.g;
  g.fillStyle = '#17191d'; g.fillRect(0, 0, s.w, s.h);
  const cells = [['SPD', d.spd], ['HDG', d.hdg], ['ALT', d.alt], ['V/S', d.vs]];
  cells.forEach(([name, v], i) => {
    const x = 40 + i * 150;
    text(g, name, x, 17, 12, '#aeb5bd');
    g.fillStyle = '#050505'; g.fillRect(x, 22, 96, 28);
    text(g, v, x + 90, 44, 22, AMBER, 'right', 600);
    g.fillStyle = '#2d3036'; g.beginPath(); g.arc(x + 118, 36, 11, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#6b7079'; g.lineWidth = 2; g.stroke();
  });
  s.tex.needsUpdate = true;
}

// Fixed artwork: the pedestal top and the overhead panel.
function drawPedestal(s) {
  const g = s.g;
  g.fillStyle = '#2b2e33'; g.fillRect(0, 0, s.w, s.h);
  for (const x of [22, 268]) {                  // two flight-management keypads with their screens
    g.fillStyle = '#16181b'; g.fillRect(x, 20, 222, 330);
    g.fillStyle = '#04100a'; g.fillRect(x + 16, 34, 190, 120);
    for (let r = 0; r < 5; r++) text(g, ['ACT RTE 1', '  DIRECT', '  ----', '  ----', '<INDEX'][r], x + 24, 56 + r * 21, 14, r === 0 ? WHITE : GREEN);
    g.fillStyle = '#3b3f46';
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) g.fillRect(x + 16 + c * 28, 170 + r * 29, 21, 21);
  }
  g.fillStyle = '#131417'; g.fillRect(150, 380, 212, 300);       // thrust lever quadrant
  g.fillStyle = '#050505';
  for (const x of [226, 274]) g.fillRect(x, 400, 12, 260);
  g.fillStyle = '#16181b'; g.fillRect(40, 720, 432, 260);        // radio panels
  for (let r = 0; r < 3; r++) for (const x of [60, 280]) {
    g.fillStyle = '#050505'; g.fillRect(x, 740 + r * 80, 120, 34);
    text(g, ['118.300', '121.900', '124.050'][r], x + 112, 765 + r * 80, 20, AMBER, 'right', 600);
    g.fillStyle = '#3b3f46'; g.beginPath(); g.arc(x + 150, 757 + r * 80, 14, 0, Math.PI * 2); g.fill();
  }
  s.tex.needsUpdate = true;
}

function drawOverhead(s) {
  const g = s.g;
  g.fillStyle = '#33373d'; g.fillRect(0, 0, s.w, s.h);
  for (let r = 0; r < 9; r++) for (let c = 0; c < 6; c++) {
    const x = 18 + c * 82, y = 18 + r * 108;
    g.fillStyle = '#1b1d21'; g.fillRect(x, y, 70, 96);
    const lit = (r * 7 + c * 3) % 5 === 0;
    g.fillStyle = lit ? '#3d5a86' : '#0b0c0e'; g.fillRect(x + 12, y + 12, 46, 26);
    g.fillStyle = '#c9ced4'; g.fillRect(x + 30, y + 54, 10, 26);
  }
  s.tex.needsUpdate = true;
}

// ---------------------------------------------------------------- the flight deck

export class Cockpit {
  constructor() {
    const scene = this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(68, 1, 0.05, 20);
    this.hemi = new THREE.HemisphereLight(0xe6eefc, 0x3b3833, 1.6);
    this.key = new THREE.DirectionalLight(0xfff4e0, 1.3);
    this.key.position.set(0.4, 1, -0.8);
    scene.add(this.hemi, this.key);

    const mat = c => new THREE.MeshLambertMaterial({ color: c });
    const FRAME = mat(0x25282d), SHELL = mat(0x4b5057), LINER = mat(0x6d7178), SHADE = mat(0x1d2024), TRIM = mat(0xb9bec5);
    const box = (w, h, d, x, y, z, m, parent = scene) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      o.position.set(x, y, z);
      parent.add(o);
      return o;
    };
    const beam = (a, b, t, m, parent = scene) => {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
      const o = new THREE.Mesh(new THREE.BoxGeometry(t, t, A.distanceTo(B)), m);
      o.position.copy(A).add(B).multiplyScalar(0.5);
      o.lookAt(B);
      parent.add(o);
      return o;
    };
    const face = (screen, w, h, parent) => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: screen.tex, toneMapped: false }));
      parent.add(o);
      return o;
    };

    // Shell: floor, bulkheads, roof, side walls and consoles
    box(2.4, 0.05, 1.9, 0, -0.93, -0.2, SHADE);
    box(2.4, 0.95, 0.04, 0, -0.67, -1.04, SHELL);
    box(2.4, 1.6, 0.05, 0, -0.2, 0.7, LINER);
    box(2.4, 0.08, 1.5, 0, 0.5, -0.03, LINER);
    for (const s of [-1, 1]) {
      box(0.06, 0.8, 1.9, s * 1.16, -0.56, -0.25, LINER);
      box(0.3, 0.26, 1.3, s * 0.99, -0.63, -0.32, SHELL);
      // Windscreen and side-window frames
      beam([s * 1.02, -0.16, -1.12], [s * 1.07, 0.47, -0.72], 0.085, FRAME);
      beam([s * 1.04, -0.15, -1.12], [s * 1.14, -0.13, 0.68], 0.07, FRAME);
      beam([s * 1.07, 0.46, -0.72], [s * 1.12, 0.46, 0.68], 0.07, FRAME);
      beam([s * 1.13, -0.16, -0.12], [s * 1.1, 0.47, -0.12], 0.06, FRAME);
    }
    beam([0, -0.16, -1.24], [0, 0.47, -0.78], 0.075, FRAME);
    beam([-1.08, 0.46, -0.75], [1.08, 0.46, -0.75], 0.08, FRAME);
    box(2.3, 0.03, 0.34, 0, -0.165, -1.17, SHADE);

    // Glareshield with the autopilot panel in its lip
    box(2.36, 0.03, 0.44, 0, -0.155, -0.83, SHADE);
    box(2.36, 0.08, 0.03, 0, -0.205, -0.615, SHADE);
    this.mcp = makeScreen(640, 56);
    face(this.mcp, 0.74, 0.065, scene).position.set(0, -0.205, -0.598);

    // Instrument panel, leaning back, with the same displays in front of both seats
    const panel = new THREE.Group();
    panel.position.set(0, -0.47, -0.86);
    panel.rotation.x = -0.26;
    scene.add(panel);
    box(2.3, 0.48, 0.04, 0, 0, -0.02, SHELL, panel);
    this.pfd = makeScreen(); this.nd = makeScreen(); this.page = makeScreen();
    const put = (screen, x) => {
      box(0.25, 0.25, 0.012, x, 0.02, 0, SHADE, panel);
      face(screen, 0.228, 0.228, panel).position.set(x, 0.02, 0.008);
    };
    put(this.pfd, -0.74); put(this.nd, -0.48); put(this.page, 0); put(this.nd, 0.48); put(this.pfd, 0.74);
    for (const s of [-1, 1]) {                    // standby instruments and the gear lever
      box(0.09, 0.09, 0.012, s * 0.24, 0.09, 0, SHADE, panel);
      box(0.09, 0.09, 0.012, s * 0.24, -0.03, 0, SHADE, panel);
    }
    beam([0.24, -0.16, 0.0], [0.24, -0.12, 0.07], 0.02, TRIM, panel);
    box(0.045, 0.045, 0.03, 0.24, -0.115, 0.085, TRIM, panel);

    // Centre pedestal with thrust levers
    box(0.52, 0.36, 1.08, 0, -0.75, -0.28, SHELL);
    const ped = makeScreen(512, 1024);
    drawPedestal(ped);
    const top = face(ped, 0.5, 1.04, scene);
    top.rotation.x = -Math.PI / 2;
    top.position.set(0, -0.568, -0.28);
    for (const x of [-0.047, 0.047]) {
      beam([x, -0.57, -0.3], [x, -0.44, -0.37], 0.028, FRAME);
      box(0.055, 0.04, 0.05, x, -0.43, -0.375, TRIM);
    }

    // Overhead panel
    const over = makeScreen(512, 1024);
    drawOverhead(over);
    const oh = face(over, 0.56, 0.95, scene);
    oh.rotation.x = Math.PI / 2;
    oh.position.set(0, 0.457, -0.2);

    // First officer's seat
    box(0.48, 0.72, 0.1, 0.53, -0.3, 0.3, SHELL);
    box(0.26, 0.2, 0.09, 0.53, 0.16, 0.3, SHELL);
    box(0.48, 0.1, 0.46, 0.53, -0.62, 0.06, SHELL);

    // Control columns, or sidesticks on Airbus types
    this.yokes = new THREE.Group();
    this.sticks = new THREE.Group();
    for (const s of [-1, 1]) {
      const x = s * 0.53;
      beam([x, -0.93, -0.6], [x, -0.6, -0.5], 0.05, FRAME, this.yokes);
      beam([x - 0.17, -0.58, -0.49], [x + 0.17, -0.58, -0.49], 0.035, FRAME, this.yokes);
      for (const e of [-1, 1]) beam([x + e * 0.17, -0.58, -0.49], [x + e * 0.19, -0.48, -0.48], 0.035, FRAME, this.yokes);
      beam([s * 0.99, -0.5, -0.42], [s * 0.99, -0.38, -0.44], 0.035, FRAME, this.sticks);
    }
    scene.add(this.yokes, this.sticks);

    this.fast = 0; this.slow = 0; this.hex = null;
    this.solid = [];
    scene.traverse(o => { if (o.isMesh) this.solid.push(o); });
    this.ray = new THREE.Raycaster();
    this.ray.far = 20;
    this.ndc = new THREE.Vector3();
    this.tags = 0;
  }

  // Name tags are drawn by the page, on top of everything. Those that would show through the
  // panel or a window post are hidden, so tags appear only through the glass.
  hideTagsBehindStructure(now, traffic, cam) {
    if (now - this.tags < 120) return;
    this.tags = now;
    this.camera.updateMatrixWorld();
    for (const ac of traffic.map.values()) {
      let hidden = false;
      if (ac.label.visible) {
        const v = this.ndc.copy(ac.label.position).project(cam);
        if (v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05) {
          this.ray.setFromCamera(v, this.camera);
          hidden = this.ray.intersectObjects(this.solid, false).length > 0;
        }
      }
      ac.el.style.visibility = hidden ? 'hidden' : '';
    }
  }

  showTags(traffic) { for (const ac of traffic.map.values()) ac.el.style.visibility = ''; }

  // ac: the aircraft being flown; traffic: everything else, for the navigation display.
  update(now, ac, traffic, look, cam, night, airportName) {
    const c = this.camera;
    if (c.fov !== cam.fov || c.aspect !== cam.aspect) { c.fov = cam.fov; c.aspect = cam.aspect; c.updateProjectionMatrix(); }
    c.position.copy(EYE);
    c.rotation.set(look.pitch, look.yaw, 0, 'YXZ');
    this.hemi.intensity = 1.7 - 1.56 * night;
    this.key.intensity = 1.3 * (1 - night);

    const i = ac.info;
    // The broadcast value carries a pressure correction; the crew's setting is a round hundred.
    const selAlt = typeof i.nav_altitude_mcp === 'number' ? Math.round(i.nav_altitude_mcp / 100) * 100 : null;
    if (this.hex !== ac.hex) {
      this.hex = ac.hex;
      const airbus = /^(A[123]\d|A2[01]N|BCS)/.test(i.t || '');
      this.sticks.visible = airbus;
      this.yokes.visible = !airbus;
      this.fast = this.slow = 0;
    }
    if (now - this.fast < 70) return;
    this.fast = now;

    const alt = (ac.pos.y - ac.model.groundOffset * ac.scale) / FT;
    const hdg = ((ac.hdg / DEG) % 360 + 360) % 360;
    const gs = ac.gs / KT;
    const airspeed = !ac.gnd && typeof i.ias === 'number';
    const flight = (i.flight || i.r || 'NO ID').trim();
    drawPfd(this.pfd, {
      pitch: clamp(ac.pitch / DEG, -40, 40), bank: ac.bank, spd: airspeed ? i.ias : gs, spdLabel: airspeed ? 'IAS' : 'GS',
      alt, vs: ac.gnd ? 0 : ac.vs / FT * 60, hdg, flight, mach: !ac.gnd && i.mach > 0.4 ? i.mach : 0,
      selAlt,
    });

    const range = ac.gnd ? 5 : 20, others = [];
    for (const o of traffic.map.values()) {
      if (o === ac || !o.shown) continue;
      const e = o.pos.x - ac.pos.x, n = -(o.pos.z - ac.pos.z);
      if (Math.abs(e) > range * NM * 1.2 || Math.abs(n) > range * NM * 1.2) continue;
      if (o.model.vehicle || (o.gnd && !ac.gnd)) continue;
      others.push({ e, n, dalt: (o.pos.y - o.model.groundOffset * o.scale) / FT - alt });
    }
    drawNd(this.nd, { hdg, gs, range, others,
      airport: { name: airportName, e: -ac.pos.x, n: ac.pos.z, dist: Math.hypot(ac.pos.x, ac.pos.z) / NM } });

    if (now - this.slow < 1000) return;
    this.slow = now;
    const rt = traffic.routeText(ac);
    const t = new Date(Date.now() + (traffic.clockOffset || 0));
    drawFlight(this.page, {
      flight, type: i.t || '', reg: i.r || '', route: rt ? rt.text : '', squawk: i.squawk || '', qnh: i.nav_qnh || 0,
      gear: ac.agl < 500, src: (i.src || '').replace('swim-', 'FAA '),
      utc: String(t.getUTCHours()).padStart(2, '0') + ':' + String(t.getUTCMinutes()).padStart(2, '0') + ':' + String(t.getUTCSeconds()).padStart(2, '0'),
    });
    drawMcp(this.mcp, {
      // Only the selected altitude is broadcast; the other windows stay blank rather than invented.
      spd: '---', hdg: '---', vs: '----',
      alt: selAlt != null ? String(selAlt) : '-----',
    });
  }
}
