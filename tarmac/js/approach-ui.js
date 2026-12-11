// Panels for the Approach mode: the step-by-step tour, the profile and plan chart, and the ILS
// card for the selected aircraft. The scene itself is drawn by approach.js.
import { Approach, COLORS, num } from './approach.js';
import { FT, NM, KT } from './geo.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clock = s => `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s`;
const LAYERS = [['route', 'Route'], ['path', 'Glide path'], ['guidance', 'Guidance'], ['surfaces', 'Surfaces'], ['obstacles', 'Obstacles'],
  ['equipment', 'Equipment'], ['missed', 'Missed approach'], ['flights', 'Simulated flights']];
const deg3 = v => String(Math.round(v) % 360 || 360).padStart(3, '0');

// The tour: what each step says, shows, and looks at. cam and look are in runway coordinates
// [metres before the threshold, metres right of the course, metres above the runway].
function steps(ap) {
  const d = ap.d, ils = d.ils, P = d.profiles || {}, fx = d.fixes, m = d.missed, L = d.lights || {};
  const names = fx.filter(f => f.role !== 'Threshold');
  const lim = f => f.alt ? `${f.id} ${f.desc === 'above' ? 'at or above' : f.desc === 'below' ? 'at or below' : 'at'} ${num(f.alt)} ft` : f.id;
  const iaf = fx.find(f => f.role === 'IAF'), ifx = fx.find(f => f.role === 'IF'), faf = fx.find(f => f.role === 'FAF');
  const upstream = names.slice(0, names.indexOf(iaf) + 1).map(f => (f.study ? f.id : lim(f))).join(', ');
  // A fix the chart says to cross at one height, where the studied profile is somewhere else.
  const off = P.cda ? names.filter(f => f.desc === 'at' && !f.study && f.D != null).map(f => {
    let i = 0;
    while (i < P.cda.d.length - 1 && P.cda.d[i] < f.D) i++;
    return { f, alt: P.cda.alt[i] };
  }).filter(o => Math.abs(o.alt - o.f.alt) > 300) : [];
  const offText = off.length ? ` The profile studied is the continuous one: it does not level at ${off[0].f.id} and passes it at about ${num(Math.round(off[0].alt / 100) * 100)} ft, not the published ${num(off[0].f.alt)} ft.` : '';
  const flaps = p => p.flaps.map(f => f[1]).join(', ');
  const span = p => `${(-p.flaps[0][0]).toFixed(1)} and ${(-p.flaps[p.flaps.length - 1][0]).toFixed(1)} NM`;
  const tens = v => num(Math.round(v / 10) * 10);
  // A PAPI set to cross the threshold higher than the ILS shows an aircraft on the ILS as low close in.
  const papiGap = (L.vgsiTch || 0) - ils.tch;
  const sim = P.cda && P.dda
    ? ` Two simulated ${P.cda.type === 'B738' ? 'Boeing 737-800s' : 'aircraft'} fly it from ${num(d.entry.alt)} ft and ${Math.round(d.entry.cas)} kt at idle thrust. The continuous descent (CDA) slows early; the delayed deceleration (DDA) holds its speed longer and takes flaps later.${offText} ${fx[0].id} to the runway: CDA ${clock(P.cda.t[P.cda.t.length - 1])} and ${num(P.cda.fuelKg)} kg of fuel, DDA ${clock(P.dda.t[P.dda.t.length - 1])} and ${num(P.dda.fuelKg)} kg.`
    : '';
  const gate1000 = ap.gate(1000), sDa = ap.gate(m ? m.da - d.thr.elev : 200);
  const ob = d.obstruction;
  return [
    { tab: 'Arrival', title: `${d.star} arrival and the continuous descent`, layers: ['route', 'flights'],
      cam: [20000, 56000, 20000], look: [22000, -16000, 2500],
      text: `The ${d.star} arrival feeds runway ${d.runway} from the north-west: ${upstream}. White bars mark the published heights; a tick shows the side that is allowed.${sim}` },
    { tab: 'Intercept', title: 'Turning onto the localizer', layers: ['route', 'path', 'guidance', 'flights'],
      cam: [19000, 9500, 6500], look: [31000, -1500, 1200],
      text: `At ${iaf.id}, the initial approach fix, the route turns onto the final approach course, ${deg3(d.course.mag)}° magnetic. From ${ifx.id} the aircraft follows localizer ${ils.id} on ${ils.freq.toFixed(2)} MHz, whose aerials stand ${num(ap.sLoc - ap.rwyLen)} m beyond the far end of the runway. The filled green wedge is its course sector, ${ils.width.toFixed(2)}° wide. The green outline is where the signal is to be relied on: 10° either side out to 18 NM, and ${'{wide}'}° either side within 10 NM.` },
    { tab: 'Glide path', title: `Down the ${ils.angle.toFixed(2)}° glide path`, layers: ['route', 'path', 'guidance', 'flights'],
      cam: [23000, 4200, 3000], look: [8500, 0, 700],
      text: `The glide path aerial, beside the runway ${tens(-ap.local(ap.proj.x(ils.gs.lon), ap.proj.z(ils.gs.lat)).s / FT)} ft past the threshold, sends a beam rising at ${ils.angle.toFixed(2)}°. It passes ${faf.id}, the final approach fix, at ${num(faf.alt)} ft and crosses the threshold at ${ils.tch} ft. Bars across the path mark each nautical mile.${P.cda ? ` In the simulation the flaps go to ${flaps(P.cda)} between ${span(P.cda)} from the runway on the CDA, and between ${span(P.dda)} on the DDA.` : ''}` },
    { tab: 'Surfaces', title: 'Airspace kept clear under the approach', layers: ['path', 'surfaces', 'obstacles', 'flights'],
      cam: [15500, 1700, 2300], look: [3800, 0, 250],
      text: `Blue: the obstacle clearance surfaces a procedure designer keeps clear under the glide path, a floor rising 1 in ${Math.round(102 / ils.angle)} with steeper sides. White outline: the approach surface of 14 CFR Part 77, 1 in 50 for 10,000 ft, then 1 in 40. Posts are the ${(d.obstacles || []).length} charted obstacles near the course; ${'{above}'} of them stand above the Part 77 surface and are drawn in amber.${ob ? ` The FAA lists the controlling obstruction for this runway end as a ${ob.type.toLowerCase()} ${num(ob.height)} ft tall, ${num(ob.dist)} ft before the threshold and ${num(ob.offset)} ft ${ob.side === 'L' ? 'left' : 'right'} of the centreline.` : ''}` },
    { tab: '1,000 ft', title: 'The stable approach gate', layers: ['path', 'flights'],
      cam: [gate1000 + 2300, 1300, 520], look: [gate1000 - 500, 0, 250],
      text: `By 1,000 ft above the touchdown zone, ${num(d.tdze + 1000)} ft on the altimeter and ${(gate1000 / NM).toFixed(1)} NM from the threshold, an approach should be stable: within one dot of the localizer and the glide path, sinking at no more than 1,000 ft/min, with landing flaps and gear set. The frame is one dot wide and one dot high. Every arrival, live or simulated, is measured as it passes through.`,
      live: () => {
        const n = ap.passes.length, ok = ap.passes.filter(p => p.stable).length;
        if (!n) return 'No aircraft has passed the gate since this view was opened.';
        const last = ap.passes[0];
        return `Through the gate so far: ${ok} of ${n} stable. Last: ${last.name}, ${Math.abs(last.gsDots).toFixed(1)} dot ${last.gsDots >= 0 ? 'high' : 'low'}, sinking ${num(Math.round(last.sink / 10) * 10)} ft/min at ${Math.round(last.kt)} kt over the ground.`;
      } },
    { tab: 'Minimums', title: 'Decision altitude', layers: ['path', 'equipment', 'flights'],
      cam: [sDa + 1500, 380, 190], look: [sDa - 250, 0, 55],
      text: `At the decision altitude the crew must have the approach lights or the runway in sight, or go around. For Category I that is 200 ft above the touchdown zone: ${num(d.tdze + 200)} ft, ${(sDa / NM).toFixed(1)} NM from the threshold, where the smallest frame stands. This ILS is certified to Category ${ils.cat}, which allows lower minimums to suitably equipped aircraft and crews. The 200 ft value is the standard one and is not read from the chart.` },
    { tab: 'Touchdown', title: 'Lights, PAPI and the runway', layers: ['path', 'equipment', 'flights'],
      cam: [-950, 340, 130], look: [300, -25, 15],
      text: `${/ALSF/.test(L.als || '') ? 'High-intensity' : 'Medium-intensity'} approach lights (${(L.als || '').replace(/(\d)$/, '-$1')}) lead to the green threshold bar, with flashers running toward the runway. The four PAPI lights beside the runway show two white and two red on the ${(L.vgsiAngle || 3).toFixed(1)}° path; here they show what the camera would see from where it is. The glide path crosses the threshold at ${ils.tch} ft and meets the runway ${tens(ap.gpi / FT)} ft in.${papiGap >= 10 ? ` The PAPI path crosses the threshold higher, at ${num(L.vgsiTch)} ft, so close to the runway an aircraft exactly on the ILS sees three reds.` : ''} Amber areas are kept clear of aircraft and vehicles while the ILS is in use (shapes simplified).` },
    { tab: 'Go-around', title: 'The missed approach', layers: ['path', 'missed', 'flights'],
      cam: [6500, 9000, 6500], look: [-5000, -11000, 900],
      text: m ? `Published missed approach: climb to ${num(m.to)} ft, then a climbing ${m.turn === 'L' ? 'left' : 'right'} turn to ${num(m.top)} ft on heading ${deg3(m.heading)}° to join the ${deg3(m.course)}° course to ${m.fix.id} and hold. The amber path follows those coded legs at 200 ft per NM, the least climb the design assumes; aircraft normally climb more steeply. No simulated flight goes around.` : '' },
  ];
}

export function initApproach({ data, scene, proj, terrain, traffic, rig, camera, onPick }) {
  const ap = new Approach({ data, scene, proj, terrain, traffic });
  const tour = $('tour'), prof = $('profile'), card = $('ils');
  const list = steps(ap);
  let step = 0, shown = false, view = 'profile', range = 'final', hover = null, small = false;

  // ------------------------------------------------------------ tour panel
  tour.innerHTML = `
    <div class="tour-tabs" role="tablist">${list.map((s, i) => `<button data-step="${i}" role="tab"><i>${i + 1}</i>${esc(s.tab)}</button>`).join('')}</div>
    <div class="tour-head"><h3 id="tour-title"></h3>
      <button id="tour-prev" title="Previous step (left arrow)" aria-label="Previous step">‹</button><button id="tour-next" title="Next step (right arrow)" aria-label="Next step">›</button>
      <button id="tour-fold" title="Hide or show the text and the layer switches" aria-label="Hide or show the text">–</button></div>
    <div class="tour-more"><p id="tour-text"></p><p id="tour-live" class="tour-live"></p>
      <div class="tour-foot"><div class="tour-layers">${LAYERS.map(([k, n]) => `<button data-layer="${k}">${n}</button>`).join('')}</div>
        <div class="tour-play"><button id="tour-pause" title="Pause or resume the simulated flights">Pause</button>
          <label class="sr" for="tour-rate">Playback rate</label>
          <select id="tour-rate" title="Playback rate of the simulated flights">${[1, 4, 12, 30].map(r => `<option value="${r}"${r === 4 ? ' selected' : ''}>${r}×</option>`).join('')}</select></div></div></div>`;
  ap.rate = 4;
  const syncLayers = () => tour.querySelectorAll('[data-layer]').forEach(b => b.classList.toggle('on', !!ap.shown[b.dataset.layer]));
  function go(i, fly = true) {
    step = (i + list.length) % list.length;
    const s = list[step];
    tour.querySelectorAll('[data-step]').forEach(b => b.classList.toggle('on', +b.dataset.step === step));
    $('tour-title').textContent = `${step + 1} · ${s.title}`;
    for (const [k] of LAYERS) ap.setLayer(k, s.layers.includes(k));
    $('tour-text').textContent = s.text.replace('{wide}', ap.locWide ?? 35).replace('{above}', ap.above77 ?? 0);
    $('tour-live').textContent = s.live ? s.live() : '';
    syncLayers();
    range = step < 2 || step === 7 ? 'arrival' : 'final';
    syncProfileHead();
    if (fly) {
      if (rig.mode !== 'orbit') rig.setMode('orbit');
      const e = ap.E0;
      rig.flyTo(ap.at(s.cam[0], s.cam[1], e + s.cam[2]), ap.at(s.look[0], s.look[1], e + s.look[2]), 1.8);
    }
  }
  tour.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.step) go(+b.dataset.step);
    else if (b.dataset.layer) { ap.setLayer(b.dataset.layer, !ap.shown[b.dataset.layer]); syncLayers(); }
    else if (b.id === 'tour-prev') go(step - 1);
    else if (b.id === 'tour-next') go(step + 1);
    else if (b.id === 'tour-fold') { const f = tour.classList.toggle('folded'); b.textContent = f ? '+' : '–'; }
    else if (b.id === 'tour-pause') { ap.paused = !ap.paused; b.textContent = ap.paused ? 'Resume' : 'Pause'; b.classList.toggle('on', ap.paused); }
  });
  $('tour-rate').addEventListener('change', e => { ap.rate = +e.target.value; });
  window.addEventListener('keydown', e => {
    if (!shown || e.target.matches('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') go(step + 1);
    else if (e.key === 'ArrowLeft') go(step - 1);
  });

  // ------------------------------------------------------------ profile and plan chart
  const P = data.profiles || {}, gpiNm = ap.gpi / NM;
  const series = Object.entries(P).map(([key, p]) => ({
    key, p, name: key.toUpperCase(), color: key === 'cda' ? COLORS.path : COLORS.alt,
    nm: p.d.map(D => -D - gpiNm), alt: p.d.map((D, i) => ap.simAlt(D, p.alt[i]) / FT),
  }));
  prof.innerHTML = `
    <div class="pf-head">
      <div class="seg" id="pf-view"><button data-view="profile">Profile</button><button data-view="plan">Plan</button></div>
      <div class="seg" id="pf-range"><button data-range="arrival">Whole arrival</button><button data-range="final">Final</button></div>
      <div class="pf-legend">${series.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}<span><i class="dash"></i>ILS glide path</span><span><i class="live"></i>Live arrival</span></div>
      <button class="x" id="pf-min" title="Shrink or restore the chart" aria-label="Shrink or restore the chart">–</button>
    </div>
    <div class="pf-body"><canvas id="pf-canvas" role="img" aria-label="Altitude and airspeed against distance to the runway threshold for the simulated continuous-descent and delayed-deceleration flights, with the ILS glide path and aircraft now on the approach"></canvas><div id="pf-tip" hidden></div></div>`;
  const cv = $('pf-canvas'), g = cv.getContext('2d'), tip = $('pf-tip');
  function syncProfileHead() {
    prof.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === view));
    prof.querySelectorAll('[data-range]').forEach(b => b.classList.toggle('on', b.dataset.range === range));
  }
  prof.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.view) view = b.dataset.view;
    else if (b.dataset.range) range = b.dataset.range;
    else if (b.id === 'pf-min') { small = !small; prof.classList.toggle('small', small); b.textContent = small ? '+' : '–'; }
    syncProfileHead();
    draw();
  });
  cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); hover = { x: e.clientX - r.left, y: e.clientY - r.top }; draw(); });
  cv.addEventListener('pointerleave', () => { hover = null; tip.hidden = true; draw(); });
  cv.addEventListener('click', () => { if (marks.near) onPick(marks.near.hex); });

  const css = getComputedStyle(document.documentElement);
  const INK = css.getPropertyValue('--text').trim() || '#f3eee4', SOFT = css.getPropertyValue('--soft').trim() || '#bdb7ab';
  const GRID = 'rgba(240,228,204,0.10)', LIVE = css.getPropertyValue('--arr').trim() || '#92d2b6', SURFACE = '#0f151e';
  const marks = { list: [], near: null };
  let final = [];

  function size() {
    const r = cv.getBoundingClientRect(), k = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(r.width * k) || cv.height !== Math.round(r.height * k)) { cv.width = Math.round(r.width * k); cv.height = Math.round(r.height * k); }
    g.setTransform(k, 0, 0, k, 0, 0);
    return { w: r.width, h: r.height };
  }
  const font = (px, weight = 400) => { g.font = `${weight} ${px}px "IBM Plex Sans", system-ui, sans-serif`; };
  function dot(x, y, color, shape) {
    g.fillStyle = SURFACE; g.strokeStyle = SURFACE; g.lineWidth = 2;
    g.beginPath();
    if (shape === 'diamond') { g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.closePath(); }
    else g.arc(x, y, 5, 0, 7);
    g.fillStyle = color; g.fill(); g.stroke();
  }
  // Each aircraft to plot: where it is along the approach, and how high.
  function aircraftNow() {
    const out = [];
    for (const fl of ap.flights.values()) {
      if (fl.D == null) continue;
      out.push({ hex: fl.hex, name: fl.cs, nm: -fl.D - gpiNm, alt: fl.altFt == null ? data.thr.elev : ap.simAlt(fl.D, fl.altFt) / FT, kt: fl.cas, color: fl.key === 'cda' ? COLORS.path : COLORS.alt, shape: 'dot', x: fl.ac.pos.x, z: fl.ac.pos.z });
    }
    for (const { ac, m } of final) if (!ac.sim) out.push({ hex: ac.hex, name: ac.info.flight || ac.info.r || ac.hex, nm: m.s / NM, alt: m.alt / FT, kt: null, color: LIVE, shape: 'diamond', x: ac.pos.x, z: ac.pos.z });
    return out;
  }

  function drawProfile(w, h) {
    const left = 46, right = 14, top = 20, bottom = 20, gap = 14;
    const hA = Math.round((h - top - bottom - gap) * 0.58), hS = h - top - bottom - gap - hA, yS = top + hA + gap;
    const far = range === 'arrival' ? 50 : 18, aMax = range === 'arrival' ? 13000 : 6500, aStep = range === 'arrival' ? 2000 : 1000;
    const X = nm => left + (far - nm) / (far + 0.5) * (w - left - right);
    const YA = a => top + hA - a / aMax * hA, YS = v => yS + hS - (v - 100) / 170 * hS;
    g.lineWidth = 1; font(10.5); g.textBaseline = 'middle';
    // grid and axes
    for (let a = 0; a <= aMax; a += aStep) {
      g.strokeStyle = GRID; g.beginPath(); g.moveTo(left, YA(a)); g.lineTo(w - right, YA(a)); g.stroke();
      if (a % (aStep * 2) === 0) { g.fillStyle = SOFT; g.textAlign = 'right'; g.fillText(a ? `${a / 1000}k ft` : '0', left - 6, YA(a)); }
    }
    for (let v = 100; v <= 250; v += 50) {
      g.strokeStyle = GRID; g.beginPath(); g.moveTo(left, YS(v)); g.lineTo(w - right, YS(v)); g.stroke();
      g.fillStyle = SOFT; g.textAlign = 'right'; g.fillText(`${v} kt`, left - 6, YS(v));
    }
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (let n = 0; n <= far; n += range === 'arrival' ? 10 : 2) { g.fillStyle = SOFT; g.fillText(n ? `${n}` : '0 NM', X(n), h - bottom + 5); }
    // the ground at the runway
    g.fillStyle = 'rgba(240,228,204,0.07)'; g.fillRect(left, YA(data.thr.elev), w - left - right, YA(0) - YA(data.thr.elev));
    // fixes and their published heights
    g.textBaseline = 'alphabetic';
    let lastLabel = -99;
    for (const f of data.fixes) {
      if (f.D == null) continue;
      const nm = -f.D - gpiNm, x = X(nm);
      if (nm > far) continue;
      g.strokeStyle = 'rgba(240,228,204,0.16)'; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(x, top); g.lineTo(x, yS + hS); g.stroke(); g.setLineDash([]);
      if (x - lastLabel > 44) { g.fillStyle = INK; font(10.5, 600); g.textAlign = 'center'; g.fillText(f.role === 'Threshold' ? `RWY ${data.runway}` : f.id, Math.min(x, w - right - 18), top - 7); lastLabel = x; }
      if (f.alt && f.role !== 'Threshold') {
        const y = YA(f.alt);
        g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y);
        if (f.desc === 'above') { g.moveTo(x - 7, y); g.lineTo(x - 7, y - 5); g.moveTo(x + 7, y); g.lineTo(x + 7, y - 5); }
        g.stroke(); g.lineWidth = 1;
      }
    }
    // the ILS glide path, and the heights at which an approach is judged
    g.strokeStyle = INK; g.setLineDash([5, 4]); g.lineWidth = 1; g.beginPath();
    for (let s = -ap.gpi; s <= ap.sFinal; s += 400) { const x = X(s / NM), y = YA(ap.beam(s) / FT); s === -ap.gpi ? g.moveTo(x, y) : g.lineTo(x, y); }
    g.stroke(); g.setLineDash([]);
    if (range === 'final') {
      font(10); g.textAlign = 'left';
      for (const [hh, name] of [[1000, '1,000'], [500, '500'], [data.missed ? data.missed.da - data.thr.elev : 200, 'DA']]) {
        const s = ap.gate(hh), x = X(s / NM), y = YA(ap.beam(s) / FT);
        g.strokeStyle = INK; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x, y + 6); g.stroke();
        g.fillStyle = SOFT; g.fillText(name, x + 4, y + 13);
      }
    }
    // the simulated flights: height above, airspeed below
    for (const s of [...series].reverse()) {
      g.strokeStyle = s.color; g.lineWidth = 2; g.lineJoin = 'round';
      for (const [ys, fn] of [[s.alt, YA], [s.p.cas, YS]]) {
        g.beginPath();
        let pen = false;
        for (let i = 0; i < s.nm.length; i++) { if (s.nm[i] > far) continue; const x = X(s.nm[i]), y = fn(ys[i]); pen ? g.lineTo(x, y) : g.moveTo(x, y); pen = true; }
        g.stroke();
      }
    }
    // flap settings, named where each is selected
    font(10); g.textAlign = 'center';
    series.forEach((s, k) => {
      for (const [D, flap, cas] of s.p.flaps) {
        const nm = -D - gpiNm;
        if (nm > far || range === 'arrival') continue;
        const x = X(nm), y = YS(cas);
        g.strokeStyle = s.color; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x, y + 5); g.stroke();
        g.fillStyle = SOFT; g.fillText(`F${flap}`, x, k ? yS + hS - 3 : yS + 9);
      }
    });
    font(10.5); g.fillStyle = SOFT; g.textAlign = 'right';
    g.fillText('Height above sea level', w - right - 4, top + 11);
    g.fillText(range === 'final' ? 'Airspeed of the simulated flights; F marks each flap setting' : 'Airspeed of the simulated flights', w - right - 4, yS + 9);
    // aircraft now
    marks.list = [];
    for (const a of aircraftNow()) {
      if (a.nm > far || a.nm < -0.5) continue;
      const x = X(a.nm), y = YA(a.alt);
      dot(x, y, a.color, a.shape);
      marks.list.push({ ...a, px: x, py: y });
      if (a.kt != null) dot(x, YS(a.kt), a.color, a.shape);
    }
    // hover: a line down both plots and a note of the values there
    if (hover && hover.x >= left && hover.x <= w - right) {
      const nm = far - (hover.x - left) / (w - left - right) * (far + 0.5);
      g.strokeStyle = 'rgba(240,228,204,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(hover.x, top); g.lineTo(hover.x, yS + hS); g.stroke();
      const rows = [`<b>${Math.max(0, nm).toFixed(1)} NM to the threshold</b>`];
      for (const s of series) {
        let i = 0;
        while (i < s.nm.length - 1 && s.nm[i] > nm) i++;
        dot(hover.x, YA(s.alt[i]), s.color); dot(hover.x, YS(s.p.cas[i]), s.color);
        rows.push(`<span><i style="background:${s.color}"></i>${s.name}</span> ${num(Math.round(s.alt[i] / 10) * 10)} ft · ${Math.round(s.p.cas[i])} kt · flaps ${s.p.flap[i]}${s.p.gear[i] ? ', gear down' : ''}`);
      }
      if (nm * NM <= ap.sFinal) rows.push(`<span><i class="dash"></i>Glide path</span> ${num(Math.round(ap.beam(Math.max(0, nm) * NM) / FT / 10) * 10)} ft`);
      showTip(rows, w);
    }
  }

  // The final approach from above, with the distance across the course stretched so that a
  // wingspan of error can be seen: the same horizontal scale as the profile.
  function drawAcross(w, h) {
    const left = 46, right = 14, top = 22, bottom = 20, far = 18, span = 400;
    const X = nm => left + (far - nm) / (far + 0.5) * (w - left - right), mid = (top + h - bottom) / 2;
    const Y = c => mid + c / span * (h - top - bottom) / 2;
    font(10.5); g.lineWidth = 1;
    for (const c of [-300, -150, 0, 150, 300]) {
      g.strokeStyle = GRID; g.beginPath(); g.moveTo(left, Y(c)); g.lineTo(w - right, Y(c)); g.stroke();
      g.fillStyle = SOFT; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(c ? `${Math.abs(c)} m` : '0', left - 6, Y(c));
    }
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (let n = 0; n <= far; n += 2) { g.fillStyle = SOFT; g.fillText(n ? `${n}` : '0 NM', X(n), h - bottom + 5); }
    // one dot either side of the localizer, narrowing toward the aerial
    g.fillStyle = 'rgba(240,228,204,0.07)'; g.beginPath();
    const edge = s => Math.tan(ap.locDot) * (s + ap.sLoc);
    g.moveTo(X(far), Y(-Math.min(span, edge(far * NM)))); g.lineTo(X(0), Y(-edge(0))); g.lineTo(X(0), Y(edge(0))); g.lineTo(X(far), Y(Math.min(span, edge(far * NM)))); g.closePath(); g.fill();
    g.strokeStyle = COLORS.path; g.lineWidth = 2; g.beginPath(); g.moveTo(X(far), Y(0)); g.lineTo(X(-0.5), Y(0)); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(-0.5), Y(0)); g.stroke();
    g.textBaseline = 'alphabetic'; font(10.5, 600);
    for (const f of data.fixes) {
      const nm = f.D == null ? 99 : -f.D - gpiNm;
      if (nm > far) continue;
      g.fillStyle = INK; g.textAlign = 'center'; g.fillText(f.role === 'Threshold' ? `RWY ${data.runway}` : f.id, Math.min(X(nm), w - right - 18), top - 8);
      g.strokeStyle = 'rgba(240,228,204,0.16)'; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(X(nm), top); g.lineTo(X(nm), h - bottom); g.stroke(); g.setLineDash([]);
    }
    font(10.5); g.fillStyle = SOFT; g.textAlign = 'left';
    g.fillText('left of course', left + 4, top + 10); g.fillText('right of course', left + 4, h - bottom - 5);
    g.textAlign = 'right'; g.fillText('Distance across the course, stretched; the band is one dot of localizer', w - right - 4, top + 10);
    marks.list = [];
    for (const a of aircraftNow()) {
      if (a.nm > far || a.nm < -0.5) continue;
      const c = ap.local(a.x, a.z).c;
      if (Math.abs(c) > span) continue;
      dot(X(a.nm), Y(c), a.color, a.shape);
      marks.list.push({ ...a, px: X(a.nm), py: Y(c) });
    }
  }

  function drawPlan(w, h) {
    if (range === 'final') return drawAcross(w, h);
    const pad = 22, pts = ap.track;
    const extra = data.missed ? data.missed.path.map(([lat, lon]) => ({ x: proj.x(lon), z: proj.z(lat) })) : [];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of [...pts, ...extra]) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    if (z1 - z0 < 6000) { const c = (z0 + z1) / 2; z0 = c - 3000; z1 = c + 3000; }
    const k = Math.min((w - 2 * pad) / (x1 - x0), (h - 2 * pad) / (z1 - z0));
    const ox = (w - (x1 - x0) * k) / 2, oz = (h - (z1 - z0) * k) / 2;
    const X = x => ox + (x - x0) * k, Y = z => oz + (z - z0) * k;
    const path = (list, color, width, dash) => {
      g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash || []); g.beginPath();
      list.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.z)) : g.moveTo(X(p.x), Y(p.z))));
      g.stroke(); g.setLineDash([]);
    };
    if (extra.length) path(extra, COLORS.amber, 1.5, [5, 4]);
    path(pts.filter(p => p.D <= 0), COLORS.path, 2);
    const thr = ap.at(0, 0, 0), end = ap.at(-ap.rwyLen, 0, 0);
    path([{ x: thr.x, z: thr.z }, { x: end.x, z: end.z }], INK, 4);
    font(10.5, 600); g.textBaseline = 'alphabetic';
    const q = {};
    const placed = [];
    for (const f of data.fixes) {
      if (f.D == null || f.role === 'Threshold') continue;
      ap.simPos(f.D, q);
      const x = X(q.x), y = Y(q.z);
      g.fillStyle = INK; g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 4.5, y + 3.5); g.lineTo(x - 4.5, y + 3.5); g.closePath(); g.fill();
      // name it only where the name has room: above the final, beside the rest
      const onFinal = f.D >= ap.dFinal, lx = onFinal ? x : x + 8, ly = onFinal ? y - 9 : y + 4, tw = g.measureText(f.id).width;
      const box = [onFinal ? lx - tw / 2 : lx, ly - 10, tw, 12];
      if (placed.some(b => box[0] < b[0] + b[2] + 4 && b[0] < box[0] + box[2] + 4 && box[1] < b[1] + b[3] && b[1] < box[1] + box[3])) continue;
      placed.push(box);
      g.textAlign = onFinal ? 'center' : 'left';
      g.fillText(f.id, lx, ly);
    }
    g.fillStyle = SOFT; font(10.5); g.textAlign = 'left';
    g.fillText(`RWY ${data.runway}`, X(end.x) + 6, Y(end.z) + 4);
    g.fillText('North is up. Amber: the missed approach', 10, h - 8);
    marks.list = [];
    for (const a of aircraftNow()) {
      const x = X(a.x), y = Y(a.z);
      if (x < 0 || x > w || y < 0 || y > h) continue;
      dot(x, y, a.color, a.shape);
      marks.list.push({ ...a, px: x, py: y });
    }
  }

  function showTip(rows, w) {
    tip.innerHTML = rows.map(r => `<div>${r}</div>`).join('');
    tip.hidden = false;
    const tw = tip.offsetWidth;
    tip.style.left = `${Math.max(4, Math.min(w - tw - 4, hover.x + (hover.x > w / 2 ? -tw - 12 : 12)))}px`;
    tip.style.top = '6px';
  }

  function draw() {
    if (!shown || small) return;
    const { w, h } = size();
    if (w < 50) return;
    g.clearRect(0, 0, w, h);
    tip.hidden = true;
    if (view === 'profile') drawProfile(w, h); else drawPlan(w, h);
    // the aircraft under the pointer: name it, and a click selects it
    marks.near = null;
    if (hover) {
      let best = 14;
      for (const a of marks.list) { const dd = Math.hypot(a.px - hover.x, a.py - hover.y); if (dd < best) { best = dd; marks.near = a; } }
      cv.style.cursor = marks.near ? 'pointer' : 'crosshair';
      if (marks.near) {
        const a = marks.near;
        showTip([`<b>${esc(a.name)}</b>`, `${a.nm.toFixed(1)} NM to go · ${num(Math.round(a.alt / 10) * 10)} ft${a.kt != null ? ` · ${Math.round(a.kt)} kt` : ''}`, 'Click to select'], w);
      }
    }
    font(10.5, 600); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    for (const a of marks.list) if (a.hex === traffic.selected) {
      const tw = g.measureText(a.name).width, flip = a.px + 9 + tw > w - 4;
      g.fillStyle = INK; g.fillText(a.name, flip ? a.px - 9 - tw : a.px + 9, a.py - 7);
    }
  }

  // ------------------------------------------------------------ ILS card for the selected aircraft
  card.innerHTML = `
    <div class="ils-head"><b>ILS ${esc(data.runway)}</b><span id="ils-who"></span></div>
    <div class="ils-main"><canvas id="ils-dev" width="176" height="176" role="img" title="Diamonds show where the localizer and glide path lie from the aircraft, as on the flight deck. Each mark is one dot."></canvas>
      <dl class="d-grid" id="ils-grid"></dl></div>
    <div class="ils-papi" id="ils-papi"></div>`;
  const dv = $('ils-dev').getContext('2d');
  function drawDev(m) {
    const n = 176, c = n / 2, u = 28;
    dv.clearRect(0, 0, n, n);
    dv.strokeStyle = 'rgba(240,228,204,0.22)'; dv.lineWidth = 2;
    dv.beginPath(); dv.moveTo(c - 2.6 * u, c); dv.lineTo(c + 2.6 * u, c); dv.moveTo(c, c - 2.6 * u); dv.lineTo(c, c + 2.6 * u); dv.stroke();
    dv.fillStyle = 'rgba(240,228,204,0.5)';
    for (const k of [-2, -1, 1, 2]) { dv.beginPath(); dv.arc(c + k * u, c, 3.5, 0, 7); dv.fill(); dv.beginPath(); dv.arc(c, c + k * u, 3.5, 0, 7); dv.fill(); }
    dv.strokeStyle = INK; dv.lineWidth = 3; dv.beginPath(); dv.moveTo(c - 16, c); dv.lineTo(c - 6, c); dv.moveTo(c + 6, c); dv.lineTo(c + 16, c); dv.moveTo(c, c - 6); dv.lineTo(c, c + 6); dv.stroke();
    if (!m) return;
    const lim = v => Math.max(-2.5, Math.min(2.5, v));
    const diamond = (x, y) => { dv.fillStyle = COLORS.path; dv.strokeStyle = SURFACE; dv.lineWidth = 2; dv.beginPath(); dv.moveTo(x, y - 9); dv.lineTo(x + 9, y); dv.lineTo(x, y + 9); dv.lineTo(x - 9, y); dv.closePath(); dv.fill(); dv.stroke(); };
    diamond(c - lim(m.locDots) * u, c);           // right of course: the course lies to the left
    diamond(c, c + lim(m.gsDots) * u);            // above the path: the path lies below
  }
  let cardSig = '';
  const gapFt = ((data.lights && data.lights.vgsiTch) || 0) - data.ils.tch;
  const papiNote = gapFt >= 10 ? `The PAPI crosses the threshold at ${num(data.lights.vgsiTch)} ft and the ILS at ${data.ils.tch} ft, so close to the runway an aircraft on the ILS sees more red.` : '';
  function renderCard() {
    const ac = traffic.selectedAc;
    const m = ac ? ap.measure(ac) : null;
    if (!shown || !ac || (!m && !ac.sim)) { card.hidden = true; cardSig = ''; return; }
    card.hidden = false;
    const fl = ac.sim, rows = [];
    const off = (v, dots, a, b) => Math.abs(v) < 5 ? `on it · ${Math.abs(dots).toFixed(1)} dot` : `${num(Math.abs(v))} ft ${v > 0 ? a : b} · ${Math.abs(dots).toFixed(1)} dot`;
    if (m) {
      rows.push(['To threshold', `${(m.s / NM).toFixed(2)} NM`], ['Height', `${num(Math.round(m.hat / FT / 10) * 10)} ft above it`],
        ['Glide path', off(m.dh / FT, m.gsDots, 'high', 'low')], ['Localizer', off(m.c / FT, m.locDots, 'right', 'left')]);
    } else rows.push(['Still to fly', `${Math.max(0, -fl.D - gpiNm).toFixed(1)} NM`], ['Approach', 'not yet on final']);
    if (fl) rows.push(['Airspeed', `${Math.round(fl.cas)} kt`], ['Flaps, gear', fl.tau > fl.p.t[fl.p.t.length - 1] ? 'landing roll' : `${fl.flap} · ${fl.gear ? 'down' : 'up'}`], ['Profile', fl.key.toUpperCase()]);
    $('ils-who').textContent = `${ac.info.flight || ac.info.r || ac.hex}${fl ? ' · simulated' : ''}`;
    const sig = rows.map(r => r[0]).join('|');
    if (sig !== cardSig) { cardSig = sig; $('ils-grid').innerHTML = rows.map(r => `<dt>${r[0]}</dt><dd></dd>`).join(''); }
    $('ils-grid').querySelectorAll('dd').forEach((dd, i) => { if (dd.textContent !== rows[i][1]) dd.textContent = rows[i][1]; });
    const pp = m ? `${[0, 1, 2, 3].map(k => `<i class="${k < m.papi.white ? 'w' : 'r'}"></i>`).join('')}<span${papiNote ? ` title="${esc(papiNote)}"` : ''}>PAPI from here: ${esc(m.papi.text.toLowerCase())}</span>` : '';
    if ($('ils-papi').dataset.s !== pp) { $('ils-papi').dataset.s = pp; $('ils-papi').innerHTML = pp; }
    drawDev(m);
  }

  // ------------------------------------------------------------ switching and the frame loop
  let slow = 0;
  return {
    approach: ap,
    get shown() { return shown; },
    show(on) {
      shown = on;
      ap.setOn(on);
      tour.hidden = prof.hidden = !on;
      document.body.classList.toggle('approach-on', on);
      if (on) go(step); else card.hidden = true;
    },
    update(dt, now) {
      if (!shown) return;
      ap.update(dt, camera);
      if (now - slow < 250) return;
      slow = now;
      final = ap.onFinal();
      ap.watchGate(final);
      if (list[step].live) { const t = list[step].live(); if ($('tour-live').textContent !== t) $('tour-live').textContent = t; }
      renderCard();
      draw();
    },
  };
}
