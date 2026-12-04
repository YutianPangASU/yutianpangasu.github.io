// Procedural aircraft models. Every airframe is generated from a few dimensions
// (wingspan, length, layout), so there are no model files to license or download.
import * as THREE from 'three';

// type : layout : wingspan m : length m
const TYPE_TABLE = `
A318:twin:34.1:31.4 A319:twin:35.8:33.8 A320:twin:35.8:37.6 A321:twin:35.8:44.5 A19N:twin:35.8:33.8
A20N:twin:35.8:37.6 A21N:twin:35.8:44.5 B736:twin:34.3:31.2 B737:twin:35.8:33.6 B738:twin:35.8:39.5
B739:twin:35.8:42.1 B37M:twin:35.9:35.6 B38M:twin:35.9:39.5 B39M:twin:35.9:42.2 B3XM:twin:35.9:43.8
B733:twin:28.9:33.4 B734:twin:28.9:36.4 B735:twin:28.9:31 B752:twin:38.1:47.3 B753:twin:38.1:54.4
BCS1:twin:35.1:35 BCS3:twin:35.1:38.7 E170:twin:26:29.9 E175:twin:28.7:31.7 E75L:twin:28.7:31.7
E75S:twin:26:31.7 E190:twin:28.7:36.2 E195:twin:28.7:38.7 E290:twin:33.7:36.2 E295:twin:35.1:41.5
B762:wide:47.6:48.5 B763:wide:47.6:54.9 B764:wide:51.9:61.4 B772:wide:60.9:63.7 B77L:wide:64.8:63.7
B77W:wide:64.8:73.9 B788:wide:60.1:56.7 B789:wide:60.1:62.8 B78X:wide:60.1:68.3 A306:wide:44.8:54.1
A310:wide:43.9:46.7 A332:wide:60.3:58.8 A333:wide:60.3:63.7 A338:wide:64:58.8 A339:wide:64:63.7
A359:wide:64.8:66.8 A35K:wide:64.8:73.8 MD11:wide:51.7:61.6 DC10:wide:50.4:55.5
A342:quad:60.3:59.4 A343:quad:60.3:63.7 A345:quad:63.5:67.9 A346:quad:63.5:75.4 A388:quad:79.8:72.7
B744:quad:64.4:70.7 B748:quad:68.4:76.3 B74S:quad:59.6:56.3 C17:quadhigh:51.8:53 K35R:quad:39.9:41.5
A124:quadhigh:73.3:69.1 C5M:quadhigh:67.9:75.3 IL76:quadhigh:50.5:46.6 E3TF:quad:44.4:46.6 B52:quadhigh:56.4:48.5
CRJ1:rear:21.2:26.8 CRJ2:rear:21.2:26.8 CRJ7:rear:23.2:32.3 CRJ9:rear:24.9:36.2 CRJX:rear:26.2:39.1
E135:rear:20:26.3 E145:rear:20:29.9 E45X:rear:21:29.9 MD82:rear:32.8:45.1 MD83:rear:32.8:45.1
MD88:rear:32.8:45.1 MD90:rear:32.9:46.5 B712:rear:28.4:37.8 F100:rear:28.1:35.5
C25A:rear:15.2:14.5 C25B:rear:16.3:15.6 C25C:rear:15.5:16.3 C25M:rear:14.4:12.9 C510:rear:13.2:12.4
C525:rear:14.3:13 C550:rear:15.9:14.4 C560:rear:15.9:14.9 C56X:rear:17.2:16 C680:rear:19.2:19.4
C68A:rear:22:19 C700:rear:21:22.3 C750:rear:19.4:22 CL30:rear:19.5:20.9 CL35:rear:21:20.9
CL60:rear:19.6:20.9 GL5T:rear:28.7:29.5 GL7T:rear:31.7:33.9 GLEX:rear:28.7:30.3 GLF4:rear:23.7:26.9
GLF5:rear:28.5:29.4 GLF6:rear:30.4:30.4 GA5C:rear:26.3:27.9 GA6C:rear:28.8:30.6 G280:rear:19.2:20.3
E50P:rear:12.3:12.8 E55P:rear:16.2:15.6 E545:rear:21:20.7 E550:rear:21:20.7 F2TH:rear:19.3:20.2
F900:rear:19.3:20.2 FA7X:rear:26.2:23.4 FA8X:rear:26.3:24.5 FA50:rear:18.9:18.5 H25B:rear:15.7:15.6
LJ31:rear:13.4:14.8 LJ35:rear:12:14.8 LJ45:rear:14.6:17.7 LJ60:rear:13.3:17.9 LJ75:rear:15.5:17.7
PC24:rear:17:16.8 HDJT:rear:12.1:13 BE40:rear:13.3:14.8 SF50:rear:11.8:9.4 EA50:rear:11.4:10.2
T38:rear:7.7:14.1 F16:rear:9.8:15 F18:rear:12.3:17.1 F18S:rear:13.6:18.3 F15:rear:13:19.4 F35:rear:10.7:15.7
DH8A:tphigh:25.9:22.3 DH8B:tphigh:25.9:22.3 DH8C:tphigh:27.4:25.7 DH8D:tphigh:28.4:32.8
AT43:tphigh:24.6:22.7 AT45:tphigh:24.6:22.7 AT72:tphigh:27:27.2 AT75:tphigh:27:27.2 AT76:tphigh:27:27.2
C130:tp4high:40.4:29.8 C30J:tp4high:40.4:29.8 SF34:tplow:21.4:19.7 SW4:tplow:17.4:18.1
B190:tplow:17.6:17.6 BE20:tplow:16.6:13.3 B350:tplow:17.7:14.2 BE30:tplow:16.6:14 BE9L:tplow:15.3:10.8
BE99:tplow:14:13.6 C441:tplow:15:11.9 P180:tplow:14:14.4 PA31:tplow:12.4:9.9 BE58:tplow:11.5:9.1
BE55:tplow:11.5:8.5 PA34:tplow:11.9:8.7 PA44:tplow:11.8:8.4 DA42:tplow:13.4:8.6 DA62:tplow:14.6:9.2
C310:tplow:11.3:9.7 C340:tplow:11.6:10.5 C402:tplow:13.5:11.1 C414:tplow:13.5:11 C421:tplow:12.5:11
BE76:tplow:11.6:8.9 P68:tphigh:12:9.6 DHC6:tphigh:19.8:15.8 C212:tphigh:20.3:16.2 E120:tplow:19.8:20
C150:prophigh:10.2:7.3 C152:prophigh:10.2:7.3 C172:prophigh:11:8.3 C177:prophigh:10.8:8.3
C182:prophigh:11:8.8 C206:prophigh:11:8.6 C208:prophigh:15.9:11.5 C210:prophigh:11.2:8.6
C82R:prophigh:11:8.8 C72R:prophigh:11:8.3 T206:prophigh:11:8.6 PA18:prophigh:10.7:6.9 C170:prophigh:11:7.6
C180:prophigh:11:7.9 C185:prophigh:11:7.9 KODI:prophigh:13.7:10.4 DHC2:prophigh:14.6:9.2
PC12:proplow:16.3:14.4 TBM7:proplow:12.7:10.6 TBM8:proplow:12.7:10.6 TBM9:proplow:12.8:10.7
SR20:proplow:11.7:7.9 SR22:proplow:11.7:7.9 S22T:proplow:11.7:7.9 P28A:proplow:9.1:7.3 P28B:proplow:9.1:7.3
P28R:proplow:9.1:7.5 P28T:proplow:9.1:7.5 P32R:proplow:11:8.4 PA32:proplow:11:8.4 P46T:proplow:13.1:8.8
PA46:proplow:13.1:8.8 M600:proplow:13.2:9 BE33:proplow:10.2:7.8 BE35:proplow:10.2:8 BE36:proplow:10.2:8.4
DA40:proplow:11.9:8.1 DA20:proplow:10.9:7.2 M20P:proplow:11:8.2 M20T:proplow:11:8.2 RV7:proplow:7.6:6.2
RV8:proplow:7.3:6.4 RV10:proplow:9.7:7.4 RV6:proplow:7:6.2 RV12:proplow:8.2:6 AA5:proplow:9.6:6.7
TEX2:proplow:10.2:10.2 PC21:proplow:9.1:11.2 T6:proplow:12.8:8.8 COL4:proplow:10.9:7.7 EPIC:proplow:13.1:10.9
R22:heli:7.7:8.8 R44:heli:10.1:11.7 R66:heli:10.1:11.7 EC30:heli:10.7:12.6 EC35:heli:10.2:12.2
EC45:heli:11:13 AS50:heli:10.7:12.9 AS55:heli:10.7:12.9 AS65:heli:11.9:13.7 B06:heli:10.2:12
B407:heli:10.7:12.7 B412:heli:14:17.1 B429:heli:11:13 B505:heli:11.3:12.9 S76:heli:13.4:16
S92:heli:17.2:20.9 H60:heli:16.4:19.8 A109:heli:11:13 A139:heli:13.8:16.7 A169:heli:12.1:14.7
H47:heli:18.3:30.1 H64:heli:14.6:17.7 UH1:heli:14.6:17.4 MD52:heli:8.3:9.8 G2CA:heli:7.2:8.1
`;

const CATEGORY_FALLBACK = {
  A1: ['proplow', 11, 8], A2: ['rear', 16.5, 15.5], A3: ['twin', 35.8, 38], A4: ['twin', 38.1, 47.3],
  A5: ['wide', 61, 64], A6: ['rear', 10, 15], A7: ['heli', 11, 12.5], B1: ['proplow', 15, 7],
  B4: ['proplow', 9, 6], B6: ['proplow', 6, 4], C1: ['vehicle', 2.5, 6], C2: ['vehicle', 2.5, 6],
};

const TYPES = {};
for (const row of TYPE_TABLE.trim().split(/\s+/)) {
  const [t, layout, span, len] = row.split(':');
  TYPES[t] = [layout, +span, +len];
}

// Airline colours by ICAO callsign prefix: [name, tail, fuselage]. Plain colours only, no logos.
const AIRLINES = {
  AAL: ['American', '#2b5c9e', '#d9dde1'], DAL: ['Delta', '#c01933', '#ffffff'], UAL: ['United', '#1b3f8b', '#ffffff'],
  SWA: ['Southwest', '#f9b612', '#304cb2'], JBU: ['JetBlue', '#0b3b8f', '#ffffff'], ASA: ['Alaska', '#01426a', '#ffffff'],
  NKS: ['Spirit', '#1a1a1a', '#ffe600'], FFT: ['Frontier', '#1d6e3a', '#ffffff'], AAY: ['Allegiant', '#f48120', '#ffffff'],
  HAL: ['Hawaiian', '#6a2c91', '#ffffff'], SCX: ['Sun Country', '#f47b20', '#ffffff'], MXY: ['Breeze', '#2a5caa', '#b9d9eb'],
  VXP: ['Avelo', '#5b2d86', '#ffffff'], FDX: ['FedEx', '#4d148c', '#ffffff'], UPS: ['UPS', '#4e2f1e', '#ffffff'],
  GTI: ['Atlas Air', '#12326e', '#ffffff'], ABX: ['ABX Air', '#b3262d', '#ffffff'], ATN: ['Air Transport Intl', '#1c3f94', '#ffffff'],
  SKW: ['SkyWest', '#2c4a7c', '#ffffff'], RPA: ['Republic', '#3a5a8c', '#ffffff'], ENY: ['Envoy', '#2b5c9e', '#d9dde1'],
  EDV: ['Endeavor', '#c01933', '#ffffff'], JIA: ['PSA', '#2b5c9e', '#d9dde1'], PDT: ['Piedmont', '#2b5c9e', '#d9dde1'],
  ASH: ['Mesa', '#1b3f8b', '#ffffff'], GJS: ['GoJet', '#1b3f8b', '#ffffff'], QXE: ['Horizon', '#01426a', '#ffffff'],
  ACA: ['Air Canada', '#d22630', '#ffffff'], WJA: ['WestJet', '#00a99d', '#ffffff'], ROU: ['Rouge', '#a6192e', '#ffffff'],
  POE: ['Porter', '#0f2d52', '#ffffff'], AMX: ['Aeromexico', '#0b2343', '#e8eaed'], VOI: ['Volaris', '#a2238e', '#ffffff'],
  VIV: ['Viva', '#00a651', '#ffffff'], CMP: ['Copa', '#0d3b7a', '#ffffff'], AVA: ['Avianca', '#da291c', '#ffffff'],
  BAW: ['British Airways', '#1d3f77', '#ffffff'], VIR: ['Virgin Atlantic', '#da0530', '#ffffff'], DLH: ['Lufthansa', '#0a1d3d', '#ffffff'],
  AFR: ['Air France', '#002157', '#ffffff'], KLM: ['KLM', '#00a1de', '#8fd0ef'], IBE: ['Iberia', '#d7192d', '#ffffff'],
  SWR: ['Swiss', '#d5202a', '#ffffff'], AUA: ['Austrian', '#d81e05', '#ffffff'], SAS: ['SAS', '#000080', '#e8eaed'],
  FIN: ['Finnair', '#0b1560', '#ffffff'], EIN: ['Aer Lingus', '#00847c', '#ffffff'], ICE: ['Icelandair', '#003a7d', '#ffffff'],
  TAP: ['TAP', '#2e9a47', '#ffffff'], THY: ['Turkish', '#c8102e', '#ffffff'], UAE: ['Emirates', '#c8102e', '#ffffff'],
  QTR: ['Qatar', '#5c0632', '#d9dde1'], ETD: ['Etihad', '#bd8b13', '#ede6d8'], ELY: ['El Al', '#0c2c84', '#ffffff'],
  RYR: ['Ryanair', '#073590', '#ffffff'], EZY: ['easyJet', '#ff6600', '#ffffff'], WZZ: ['Wizz', '#c6007e', '#ffffff'],
  ANA: ['ANA', '#13448f', '#ffffff'], JAL: ['Japan Airlines', '#c8102e', '#ffffff'], KAL: ['Korean Air', '#0064a6', '#9ccbe8'],
  AAR: ['Asiana', '#8a8d8f', '#ffffff'], CPA: ['Cathay Pacific', '#005d63', '#ffffff'], SIA: ['Singapore', '#1a2b5c', '#ffffff'],
  CCA: ['Air China', '#c8102e', '#ffffff'], CES: ['China Eastern', '#1b3f8b', '#ffffff'], CSN: ['China Southern', '#0085c7', '#ffffff'],
  CHH: ['Hainan', '#c8102e', '#ffffff'], EVA: ['EVA Air', '#00694b', '#ffffff'], CAL: ['China Airlines', '#3e3a7c', '#ffffff'],
  QFA: ['Qantas', '#e0001b', '#ffffff'], ANZ: ['Air New Zealand', '#1a1a1a', '#ffffff'], AIC: ['Air India', '#c8102e', '#ffffff'],
  EJA: ['NetJets', '#1a1a1a', '#ffffff'], LXJ: ['Flexjet', '#7a1f2b', '#ffffff'], EJM: ['Executive Jet Mgmt', '#2c2c2c', '#ffffff'],
  JSX: ['JSX', '#c8102e', '#ffffff'], CNS: ['Cessna', '#1b3f8b', '#ffffff'], LBQ: ['Quest Diagnostics', '#00693c', '#ffffff'],
};
const PALETTE = ['#2f6db5', '#b3352f', '#2f8f5b', '#7a4ea3', '#c77a1e', '#1f8a99', '#a8324e', '#4a5a6a', '#8a7a1f', '#3b4cc0'];

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function airlineOf(flight) {
  const m = /^([A-Z]{3})\d/.exec(flight || '');
  return m ? m[1] : null;
}

export function liveryFor(info) {
  const code = airlineOf(info.flight);
  if (code && AIRLINES[code]) return { name: AIRLINES[code][0], tail: AIRLINES[code][1], body: AIRLINES[code][2] };
  const seed = code || info.hex || '';
  return { name: '', tail: PALETTE[hash(seed) % PALETTE.length], body: '#ffffff' };
}

export function specFor(info) {
  const t = TYPES[(info.t || '').toUpperCase()] || CATEGORY_FALLBACK[info.category] || CATEGORY_FALLBACK.A3;
  return { layout: t[0], span: t[1], len: t[2], key: TYPES[info.t] ? info.t : `cat:${info.category || 'A3'}` };
}

// ---------------------------------------------------------------- geometry helpers

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function paint(geom, rgb, matrix) {
  const g = geom.index ? geom.toNonIndexed() : geom;
  if (matrix) g.applyMatrix4(matrix);
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = rgb[0]; c[i * 3 + 1] = rgb[1]; c[i * 3 + 2] = rgb[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}

function merge(list) {
  if (!list.length) return null;
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o);
    nor.set(g.attributes.normal.array, o);
    col.set(g.attributes.color.array, o);
    o += g.attributes.position.count * 3;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

// A tapered slab between a root and a tip section: wings, stabilisers, fins.
function slab(rootLE, rootTE, tipLE, tipTE, n, tRoot, tTip, rgb) {
  const a = n.clone().multiplyScalar(tRoot / 2), b = n.clone().multiplyScalar(tTip / 2);
  const p = [
    rootLE.clone().add(a), rootTE.clone().add(a), tipTE.clone().add(b), tipLE.clone().add(b),
    rootLE.clone().sub(a), rootTE.clone().sub(a), tipTE.clone().sub(b), tipLE.clone().sub(b),
  ];
  const quads = [[0, 1, 2, 3], [7, 6, 5, 4], [0, 3, 7, 4], [1, 5, 6, 2], [3, 2, 6, 7], [0, 4, 5, 1]];
  const pos = [];
  for (const q of quads) {
    for (const k of [0, 1, 2, 0, 2, 3]) pos.push(p[q[k]].x, p[q[k]].y, p[q[k]].z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  return paint(g, rgb);
}

function mirrorX(v) { return V(-v.x, v.y, v.z); }

function slabPair(rootLE, rootTE, tipLE, tipTE, n, tRoot, tTip, rgb) {
  return [
    slab(rootLE, rootTE, tipLE, tipTE, n, tRoot, tTip, rgb),
    slab(mirrorX(rootLE), mirrorX(rootTE), mirrorX(tipLE), mirrorX(tipTE), mirrorX(n), tRoot, tTip, rgb),
  ];
}

// Body of revolution along the z axis, nose at -len/2. profile: [fraction along length, radius].
function fuselage(len, profile, rgb, upsweepFrom, upsweep) {
  const pts = profile.map(([f, r]) => new THREE.Vector2(Math.max(r, 0.001), f * len));
  const g = new THREE.LatheGeometry(pts, 14);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, -len / 2);
  if (upsweep) {
    const p = g.attributes.position;
    const z0 = -len / 2 + upsweepFrom * len, span = len / 2 - z0;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      if (z > z0) p.setY(i, p.getY(i) + ((z - z0) / span) ** 2 * upsweep);
    }
    g.computeVertexNormals();
  }
  return paint(g, rgb);
}

function tube(rFront, rBack, len, x, y, z, rgb, sides = 12) {
  const g = new THREE.CylinderGeometry(rBack, rFront, len, sides);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return paint(g, rgb);
}

function disc(r, x, y, z, axis, rgb) {
  const g = new THREE.CylinderGeometry(r, r, 0.05, 24);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  g.translate(x, y, z);
  return paint(g, rgb);
}

function box(w, h, d, x, y, z, rgb) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return paint(g, rgb);
}

const WHITE = [1, 1, 1], WING = [0.80, 0.82, 0.84], ENGINE = [0.74, 0.76, 0.79], DARK = [0.13, 0.13, 0.15];
const GLASS = [0.6, 0.62, 0.65], COCKPIT = [0.12, 0.16, 0.22];
const tan = d => Math.tan(d * Math.PI / 180);

// ---------------------------------------------------------------- airframes

function buildAirframe(spec) {
  const { layout, span, len } = spec;
  const body = [], accent = [], glass = [], gear = [];
  const b = span / 2, L = len, nose = -L / 2, tail = L / 2;
  let R, groundOffset;
  const lights = [];

  if (layout === 'vehicle') {
    body.push(box(span, 2, len, 0, 1, 0, [0.9, 0.75, 0.15]));
    return { body: merge(body), accent: null, glass: null, gear: null, span, len, R: 1, groundOffset: 0, lights: [[0, 2.2, 0, 1, 0.6, 0.1]] };
  }

  if (layout === 'heli') {
    R = L * 0.085;
    const cabin = new THREE.SphereGeometry(1, 14, 10);
    cabin.scale(R, R * 0.95, L * 0.2);
    cabin.translate(0, 0, -L * 0.12);
    body.push(paint(cabin, WHITE));
    body.push(tube(R * 0.34, R * 0.14, L * 0.5, 0, R * 0.3, L * 0.2, WHITE, 8));
    accent.push(slab(V(0, R * 0.2, L * 0.38), V(0, R * 0.2, L * 0.46), V(0, R * 1.6, L * 0.44), V(0, R * 1.6, L * 0.48), V(1, 0, 0), 0.08, 0.06, WHITE));
    body.push(box(R * 0.2, R * 0.6, R * 0.2, 0, R * 1.15, -L * 0.1, DARK));
    glass.push(disc(b, 0, R * 1.45, -L * 0.1, 'y', GLASS));
    glass.push(disc(span * 0.09, R * 0.2, R * 0.9, L * 0.45, 'x', GLASS));
    const gh = R * 0.5;
    gear.push(box(0.12, 0.12, L * 0.34, -R * 0.8, -R * 0.95 - gh, -L * 0.1, DARK), box(0.12, 0.12, L * 0.34, R * 0.8, -R * 0.95 - gh, -L * 0.1, DARK));
    gear.push(box(0.08, gh, 0.08, -R * 0.8, -R * 0.9 - gh / 2, -L * 0.18, DARK), box(0.08, gh, 0.08, R * 0.8, -R * 0.9 - gh / 2, -L * 0.18, DARK));
    lights.push([-R, 0, -L * 0.1, 1, 0.1, 0.1], [R, 0, -L * 0.1, 0.1, 1, 0.2], [0, R * 0.4, L * 0.45, 1, 1, 1]);
    return { body: merge(body), accent: merge(accent), glass: merge(glass), gear: merge(gear), span, len, R,
      groundOffset: R * 0.95 + gh + 0.06, lights, beacon: [0, -R, 0] };
  }

  const jet = ['twin', 'wide', 'quad', 'quadhigh', 'rear'].includes(layout);
  const high = ['quadhigh', 'tphigh', 'tp4high', 'prophigh'].includes(layout);
  const single = layout === 'prophigh' || layout === 'proplow';

  // Fuselage radius
  if (layout === 'twin') R = span < 30 ? 1.5 : 1.95;
  else if (layout === 'wide') R = span < 55 ? 2.55 : 3.0;
  else if (layout === 'quad' || layout === 'quadhigh') R = span > 75 ? 3.6 : span > 55 ? 3.15 : 2.4;
  else if (layout === 'rear') R = 0.42 + L * 0.027;
  else if (layout === 'tphigh' || layout === 'tp4high') R = 0.5 + L * 0.027;
  else if (layout === 'tplow') R = 0.42 + L * 0.027;
  else R = 0.33 + L * 0.03;

  // Fuselage
  if (single) {
    body.push(fuselage(L, [[0, 0.32 * R], [0.03, 0.6 * R], [0.12, 0.92 * R], [0.3, R], [0.45, 0.95 * R], [0.7, 0.5 * R], [1, 0.14 * R]], WHITE, 0.45, R * 0.35));
  } else {
    const nl = Math.min(0.2, 3.2 * R / L), tl = Math.min(0.38, 6 * R / L);
    body.push(fuselage(L, [[0, 0.03 * R], [nl * 0.12, 0.34 * R], [nl * 0.35, 0.66 * R], [nl * 0.65, 0.9 * R], [nl, R],
      [1 - tl, R], [1 - tl * 0.5, 0.72 * R], [1 - tl * 0.15, 0.36 * R], [1, 0.14 * R]], WHITE, 1 - tl, R * 0.72));
  }
  // Windscreen band
  if (!single) {
    const w = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    w.scale(R * 0.62, R * 0.5, R * 1.1);
    w.translate(0, R * 0.34, nose + R * 1.75);
    body.push(paint(w, COCKPIT));
  } else {
    const w = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    w.scale(R * 0.8, R * 0.7, L * 0.14);
    w.translate(0, R * 0.55, nose + L * 0.36);
    body.push(paint(w, COCKPIT));
  }

  // Wing
  const sweep = jet ? (layout === 'rear' ? 24 : 27) : 3;
  const taper = jet ? 0.26 : single ? 0.72 : 0.5;
  const cr = span * (jet ? 0.19 : single ? 0.135 : 0.12);
  const ct = cr * taper;
  const wingPos = layout === 'rear' ? 0.47 : jet ? 0.37 : single ? 0.22 : 0.36;
  const wy = high ? R * 0.82 : -R * 0.55;
  const dihedral = high ? 0 : jet ? 5 : 4;
  const zr = nose + wingPos * L;
  const rootX = R * 0.4;
  const zt = zr + (b - rootX) * tan(sweep), yt = wy + (b - rootX) * tan(dihedral);
  body.push(...slabPair(V(rootX, wy, zr), V(rootX, wy, zr + cr), V(b, yt, zt), V(b, yt, zt + ct), V(0, 1, 0), cr * 0.13, ct * 0.1, WING));
  const wingAt = f => {             // leading-edge point at a fraction of the semi-span
    const x = rootX + f * (b - rootX);
    return { x, y: wy + (x - rootX) * tan(dihedral), z: zr + (x - rootX) * tan(sweep), chord: cr + (ct - cr) * f };
  };
  if (jet && span > 15) {            // winglets, in the tail colour
    const h = span * 0.045;
    accent.push(...slabPair(V(b, yt, zt + ct * 0.15), V(b, yt, zt + ct), V(b + h * 0.25, yt + h, zt + ct * 0.75), V(b + h * 0.25, yt + h, zt + ct * 1.1), V(1, 0, 0), 0.12, 0.07, WHITE));
  }

  // Tail
  const tTail = layout === 'rear' || layout === 'tphigh' || layout === 'quadhigh';
  const cf = cr * (jet ? 0.78 : 0.85);
  const hf = span * (jet ? 0.165 : single ? 0.13 : 0.15);
  const finSweep = jet ? 40 : 25;
  const fz = tail - cf - L * 0.025, fy = R * 0.62;
  const ftz = fz + hf * tan(finSweep), fct = cf * (tTail ? 0.6 : 0.36);
  accent.push(slab(V(0, fy, fz), V(0, fy, fz + cf), V(0, fy + hf, ftz), V(0, fy + hf, ftz + fct), V(1, 0, 0), cf * 0.1, fct * 0.09, WHITE));
  const bh = span * (jet ? 0.175 : 0.19), ch = cr * 0.58, cht = ch * 0.42;
  const hsweep = jet ? 30 : 6;
  const hy = tTail ? fy + hf : R * 0.3;
  const hz = tTail ? ftz + fct * 0.1 : tail - ch - L * 0.03;
  const hroot = tTail ? 0 : R * 0.25;
  body.push(...slabPair(V(hroot, hy, hz), V(hroot, hy, hz + ch), V(bh, hy + (tTail ? 0 : bh * 0.1), hz + bh * tan(hsweep)), V(bh, hy + (tTail ? 0 : bh * 0.1), hz + bh * tan(hsweep) + cht), V(0, 1, 0), ch * 0.1, cht * 0.09, WING));

  // Engines
  if (layout === 'twin' || layout === 'wide' || layout === 'quad' || layout === 'quadhigh') {
    const re = layout === 'quad' || layout === 'quadhigh' ? R * 0.4 : R * 0.5;
    const le = re * 3.1;
    const stations = layout === 'twin' || layout === 'wide' ? [0.31] : [0.3, 0.6];
    for (const f of stations) {
      const w = wingAt(f);
      const ey = w.y - re * 1.12 - w.chord * 0.05;
      const ez = w.z - le * 0.2;
      for (const s of [-1, 1]) {
        body.push(tube(re, re * 0.62, le, s * w.x, ey, ez, ENGINE));
        body.push(disc(re * 0.86, s * w.x, ey, ez - le / 2 - 0.02, 'z', DARK));
      }
    }
  } else if (layout === 'rear') {
    const re = R * 0.46, le = re * 3.6;
    const ez = nose + L * 0.72, ey = R * 0.42, ex = R * 0.95 + re;
    for (const s of [-1, 1]) {
      body.push(tube(re, re * 0.7, le, s * ex, ey, ez, ENGINE));
      body.push(disc(re * 0.84, s * ex, ey, ez - le / 2 - 0.02, 'z', DARK));
    }
  } else if (layout === 'tphigh' || layout === 'tplow' || layout === 'tp4high') {
    const rn = R * 0.36, ln = cr * 1.5, rp = span * 0.07;
    const stations = layout === 'tp4high' ? [0.22, 0.48] : [0.27];
    for (const f of stations) {
      const w = wingAt(f);
      const ey = w.y + (high ? -rn * 0.6 : rn * 0.3);
      for (const s of [-1, 1]) {
        body.push(tube(rn * 0.75, rn, ln, s * w.x, ey, w.z - ln * 0.12, ENGINE, 10));
        glass.push(disc(rp, s * w.x, ey, w.z - ln * 0.62 - 0.1, 'z', GLASS));
      }
    }
  } else if (single) {
    glass.push(disc(span * 0.085, 0, 0, nose - 0.08, 'z', GLASS));
  }

  // Landing gear
  const gh = R * (high && !single ? 0.55 : 0.9);
  groundOffset = R + gh;
  const gw = Math.max(0.16, R * 0.22);
  const gy = -R * 0.7 - (gh + R * 0.3) / 2, gH = gh + R * 0.3;
  const track = high && !single ? R * 1.25 : single ? Math.max(R * 1.6, 1.0) : R + 0.12 * b;
  const mainZ = zr + cr * (jet ? 0.62 : 0.5);
  gear.push(box(gw, gH, gw, 0, gy, nose + L * 0.12, DARK));
  gear.push(box(gw * 1.3, gH, gw * 1.6, -track, gy, mainZ, DARK), box(gw * 1.3, gH, gw * 1.6, track, gy, mainZ, DARK));

  lights.push([-b, yt, zt + ct * 0.5, 1, 0.1, 0.1], [b, yt, zt + ct * 0.5, 0.1, 1, 0.2], [0, R * 0.5, tail, 1, 1, 1]);
  return {
    body: merge(body), accent: merge(accent), glass: merge(glass), gear: merge(gear),
    span, len, R, groundOffset, lights,
    strobes: [[-b, yt, zt + ct * 0.5], [b, yt, zt + ct * 0.5]], beacon: [0, -R, 0],
  };
}

const modelCache = new Map();
export function modelFor(info) {
  const spec = specFor(info);
  let m = modelCache.get(spec.key);
  if (!m) { m = buildAirframe(spec); modelCache.set(spec.key, m); }
  return m;
}

const matCache = new Map();
function lambert(color) {
  let m = matCache.get(color);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, vertexColors: true, side: THREE.DoubleSide });
    matCache.set(color, m);
  }
  return m;
}
const glassMat = new THREE.MeshBasicMaterial({ color: 0x9aa0a8, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });

export function createAircraftObject(info) {
  const model = modelFor(info);
  const livery = liveryFor(info);
  const group = new THREE.Group();
  const add = (geom, mat, name) => {
    if (!geom) return null;
    const mesh = new THREE.Mesh(geom, mat);
    mesh.name = name;
    mesh.renderOrder = 2;
    group.add(mesh);
    return mesh;
  };
  add(model.body, lambert(livery.body), 'body');
  add(model.accent, lambert(livery.tail), 'accent');
  const gear = add(model.gear, lambert('#ffffff'), 'gear');
  const glassMesh = add(model.glass, glassMat, 'glass');
  if (glassMesh) glassMesh.renderOrder = 4;
  return { group, model, livery, gear };
}
