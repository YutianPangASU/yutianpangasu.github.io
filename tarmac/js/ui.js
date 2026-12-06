// Panels: weather card, traffic list, selected-aircraft card.
import { FT, KT } from './geo.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Math.round(n).toLocaleString('en-US');

export function altText(ac) {
  if (ac.gnd) return 'Ground';
  const ft = (ac.pos.y - ac.model.groundOffset * ac.scale) / FT;
  return ft >= 18000 ? `FL${Math.round(ft / 100)}` : `${num(Math.round(ft / 50) * 50)} ft`;
}

// ---------------------------------------------------------------- weather

const COVER_WORD = { FEW: 'Few', SCT: 'Scattered', BKN: 'Broken', OVC: 'Overcast', OVX: 'Obscured', CLR: 'Clear', SKC: 'Clear', CAVOK: 'Clear', NSC: 'Clear' };

export function renderWeather(m, icao) {
  const el = $('weather');
  if (!m || !m.rawOb) {
    el.innerHTML = `<div class="wx-head"><b>${esc(icao)}</b><span>No METAR available</span></div>`;
    return;
  }
  const age = Math.max(0, Math.round((Date.now() / 1000 - m.obsTime) / 60));
  const calm = !m.wspd;
  const vrb = m.wdir === 'VRB';
  const wind = calm ? 'Calm' : `${vrb ? 'Variable' : String(m.wdir).padStart(3, '0') + '°'} at ${m.wspd} kt${m.wgst ? `, gusts ${m.wgst}` : ''}`;
  const arrow = calm || vrb ? '' :
    `<svg class="wind" viewBox="0 0 24 24" style="transform:rotate(${(+m.wdir + 180) % 360}deg)" aria-hidden="true"><path d="M12 2l5 9h-3.4v11h-3.2V11H7z"/></svg>`;
  const layers = (m.clouds || []).filter(c => c.cover);
  const clouds = !layers.length ? 'Clear' : layers.map(c => c.base != null ? `${COVER_WORD[c.cover] || c.cover} ${num(c.base)} ft` : (COVER_WORD[c.cover] || c.cover)).join(', ');
  const vis = m.visib == null ? 'n/a' : `${m.visib} sm`;
  const hpa = m.altim;
  const cat = m.fltCat || '';
  el.innerHTML = `
    <div class="wx-head"><span class="cat ${esc(cat)}">${esc(cat || 'WX')}</span><b>${esc(m.icaoId || icao)}</b><span>observed ${age} min ago</span></div>
    <dl class="wx-grid">
      <dt>Wind</dt><dd>${arrow}${esc(wind)}</dd>
      <dt>Visibility</dt><dd>${esc(vis)}</dd>
      <dt>Clouds</dt><dd>${esc(clouds)}</dd>
      <dt>Temperature</dt><dd>${m.temp != null ? Math.round(m.temp) + ' °C' : 'n/a'}${m.dewp != null ? `, dew point ${Math.round(m.dewp)} °C` : ''}</dd>
      <dt>Altimeter</dt><dd>${hpa ? `${(hpa / 33.8639).toFixed(2)} inHg, ${Math.round(hpa)} hPa` : 'n/a'}</dd>
    </dl>
    <code class="raw">${esc(m.rawOb)}</code>`;
}

// ---------------------------------------------------------------- traffic list

let tab = 'arrival';
export function initList(traffic, onPick) {
  document.querySelectorAll('#traffic .tabs button').forEach(b => {
    b.addEventListener('click', () => {
      tab = b.dataset.tab;
      document.querySelectorAll('#traffic .tabs button').forEach(x => x.classList.toggle('on', x === b));
      renderList(traffic);
    });
  });
  $('list').addEventListener('pointerdown', () => { pressed = true; });
  window.addEventListener('pointerup', () => { pressed = false; });
  window.addEventListener('pointercancel', () => { pressed = false; });
  $('list').addEventListener('click', e => {
    const row = e.target.closest('[data-hex]');
    if (row) onPick(row.dataset.hex);
  });
}

let pressed = false;
export function renderList(traffic) {
  if (pressed) return;
  const all = [...traffic.map.values()].filter(a => a.samples.length);
  const count = { arrival: 0, departure: 0, ground: 0 };
  for (const a of all) if (count[a.phase] != null) count[a.phase]++;
  $('n-arrival').textContent = count.arrival;
  $('n-departure').textContent = count.departure;
  $('n-ground').textContent = count.ground;
  $('n-all').textContent = all.length;

  let rows = tab === 'all' ? all : all.filter(a => a.phase === tab);
  if (tab === 'ground') rows.sort((a, b) => (b.gs > 1.5) - (a.gs > 1.5) || a.distNm - b.distNm);
  else rows.sort((a, b) => a.distNm - b.distNm);
  rows = rows.slice(0, 120);

  const html = rows.map(a => {
    const i = a.info;
    const name = i.flight || i.r || (a.hex[0] === '~' ? (a.model.vehicle ? 'Vehicle' : 'No ID') : a.hex.toUpperCase());
    const rt = traffic.routeText(a);
    let where = '';
    if (rt && rt.other && tab !== 'all') where = esc(rt.other.iata || rt.other.icao);
    else if (rt) where = esc(rt.text);
    let status;
    if (a.phase === 'ground' || a.gnd) status = a.gs > 25 ? `Rolling ${Math.round(a.gs / KT)} kt` : a.gs > 1.5 ? `Taxi ${Math.round(a.gs / KT)} kt` : 'Parked';
    else if (a.phase === 'arrival' && a.gs > 30) status = `${altText(a)} · ${Math.max(1, Math.round(a.distNm * 1852 / a.gs / 60))} min`;
    else status = `${altText(a)} · ${a.distNm.toFixed(0)} nm`;
    return `<div class="row${a.hex === traffic.selected ? ' sel' : ''}" role="listitem" data-hex="${a.hex}" data-phase="${a.phase}">
      <b>${esc(name)}</b><span class="t">${esc(i.t || '')}</span><span class="w">${where}</span><span class="s">${status}</span></div>`;
  }).join('');
  const empty = { arrival: 'No arrivals in range right now.', departure: 'No departures in range right now.',
    ground: 'No aircraft reporting on the ground.', all: 'Waiting for aircraft…' }[tab];
  $('list').innerHTML = html || `<p class="empty">${empty}</p>`;
}

// ---------------------------------------------------------------- flight status
//
// Gate, schedule and delay for one flight, from FlightAware. Each answer costs the backend a paid
// query, so nothing is asked until the viewer presses the button, and an answer is kept.

const FS_OLD_MS = 10 * 60000;
const fs = { on: false, ask: null, redraw: null, got: new Map() };   // got: callsign -> { state, d }

export function initFlightStatus(on, ask, redraw) { fs.on = on; fs.ask = ask; fs.redraw = redraw; }

export function requestFlight(cs) {
  const had = fs.got.get(cs);
  if (!fs.on || !cs || (had && had.state === 'wait')) return;
  // An answer that is still fresh is shown again without asking twice.
  if (had && had.state === 'ok' && had.hidden && Date.now() - had.d.asOf < FS_OLD_MS) { had.hidden = false; fs.redraw(); return; }
  fs.got.set(cs, { state: 'wait' });
  fs.redraw();
  fs.ask(cs).then(d => {
    fs.got.set(cs, d.limit ? { state: 'limit' } : d.found ? { state: 'ok', d } : { state: 'none' });
  }).catch(() => {
    fs.got.set(cs, { state: 'error' });
  }).finally(() => fs.redraw());
}

export function hideFlight(cs) {
  const had = fs.got.get(cs);
  if (had && had.state === 'ok') { had.hidden = true; fs.redraw(); }
}

// Clock time at the airport: "14:05", or "Sat 14:05" when it is not today's.
function clock(ms, tz) {
  const opt = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
  if (Math.abs(ms - Date.now()) > 18 * 3600e3) opt.weekday = 'short';
  try { return new Intl.DateTimeFormat('en-US', { ...opt, timeZone: tz || 'UTC' }).format(ms); }
  catch { return new Intl.DateTimeFormat('en-US', { ...opt, timeZone: 'UTC' }).format(ms); }
}

// "14:05" for what happened, "est. 14:05" or "sched. 14:05" for what has not.
function timeCell(t, tz) {
  const shown = t.a ?? t.e ?? t.s;
  if (shown == null) return null;
  return (t.a != null ? '' : t.e != null ? 'est. ' : 'sched. ') + clock(shown, tz);
}

function lateText(sec) {
  if (sec == null || Math.abs(sec) < 60) return null;
  const m = Math.round(Math.abs(sec) / 60);
  return `${m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`} ${sec > 0 ? 'late' : 'early'}`;
}

function flightBlock(ac) {
  const cs = ac.info.flight;
  if (!fs.on || !cs || ac.model.vehicle || !/^[A-Z0-9]{3,8}$/.test(cs)) return { html: '', sig: '' };
  const f = fs.got.get(cs);
  const ask = label => `<div class="actions fs-ask"><button data-act="status">${label}</button></div>`;
  if (!f) return { html: ask('Flight status'), sig: 'ask' };
  if (f.state === 'wait') return { html: '<p class="fs-msg">Asking FlightAware…</p>', sig: 'wait' };
  if (f.state === 'limit') return { html: '<p class="fs-msg">Flight status has reached its limit for now. Try again later.</p>', sig: 'limit' };
  if (f.state === 'none') return { html: '<p class="fs-msg">FlightAware has no status for this flight.</p>', sig: 'none' };
  if (f.state === 'error') return { html: '<p class="fs-msg">Flight status could not be reached.</p>' + ask('Try again'), sig: 'error' };
  if (f.hidden) return { html: ask('Flight status'), sig: 'hid' };
  const d = f.d, o = d.origin, to = d.destination, t = d.times;
  const end = (a, rows) => `<div><b>${esc(a.iata || a.icao || '')}</b><dl class="fs-grid">${rows.filter(r => r[1]).map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl></div>`;
  const dep = lateText(d.depDelay), arr = lateText(d.arrDelay);
  const late = [dep ? `${t.out.a != null || t.off.a != null ? 'Left' : 'Leaving'} ${dep}` : '',
    arr ? `${t.in.a != null || t.on.a != null ? 'arrived' : 'arriving'} ${arr}` : ''].filter(Boolean).join(', ');
  const filed = [d.filedAlt ? `FL${d.filedAlt}` : '', d.filedSpeed ? `${d.filedSpeed} kt` : '', d.distance ? `${num(d.distance)} mi` : ''].filter(Boolean).join(' · ');
  const old = Date.now() - d.asOf > FS_OLD_MS;
  const at = new Date(d.asOf), p = n => String(n).padStart(2, '0');
  const html = `
    <div class="fs">
      <div class="fs-head"><b>${esc(d.status || (d.cancelled ? 'Cancelled' : 'Status unknown'))}</b>${d.progress != null && d.progress > 0 && d.progress < 100 ? `<span>${d.progress}% flown</span>` : ''}</div>
      <div class="fs-ends">
        ${end(o, [['Terminal', o.terminal], ['Gate', o.gate], ['Gate out', timeCell(t.out, o.tz)], ['Takeoff', timeCell(t.off, o.tz)]])}
        ${end(to, [['Landing', timeCell(t.on, to.tz)], ['Gate in', timeCell(t.in, to.tz)], ['Terminal', to.terminal], ['Gate', to.gate], ['Bags', to.baggage]])}
      </div>
      ${late ? `<p class="fs-line">${esc(late[0].toUpperCase() + late.slice(1))}</p>` : ''}
      ${filed ? `<p class="fs-line">Filed ${esc(filed)}</p>` : ''}
      ${d.route ? `<code class="raw">${esc(d.route)}</code>` : ''}
      <p class="fs-note"><span>FlightAware, ${p(at.getUTCHours())}:${p(at.getUTCMinutes())} UTC. Times are local to each airport.</span>${old ? '<button class="link" data-act="status">Update</button>' : ''}<button class="link" data-act="status-hide">Hide</button></p>
    </div>`;
  return { html, sig: `ok${d.asOf}${old}` };
}

// ---------------------------------------------------------------- selected aircraft

const PHASE_WORD = { arrival: 'Arriving', departure: 'Departing', ground: 'On the ground', other: 'In flight' };

export function renderDetail(traffic, rig) {
  const el = $('detail');
  const ac = traffic.selectedAc;
  if (!ac) { el.hidden = true; el.dataset.hex = ''; el.dataset.sig = ''; return; }
  const i = ac.info;
  const name = i.flight || i.r || (ac.hex[0] === '~' ? (ac.model.vehicle ? 'Vehicle' : 'No ID') : ac.hex.toUpperCase());
  const rt = traffic.routeText(ac);
  const type = ac.model.vehicle ? 'Ground vehicle' : i.desc ? titleCase(i.desc) : (i.t || 'Unknown type');
  const op = ac.livery.name || (i.ownOp ? titleCase(i.ownOp) : '');
  const hdg = ((ac.hdg / Math.PI * 180) % 360 + 360) % 360;
  const age = ac.samples.length ? Math.max(0, (Date.now() + traffic.clockOffset - ac.samples[ac.samples.length - 1].t) / 1000) : 0;
  const route = rt ? `<div class="route"><b>${esc(rt.text)}</b><span>${rt.airports.map(a => esc(a.city || a.name || '')).join(' to ')}</span></div>` : '';
  const fields = [
    ['Altitude', altText(ac)],
    ['Ground speed', `${Math.round(ac.gs / KT)} kt`],
    ['Vertical rate', ac.gnd ? '0 ft/min' : `${ac.vs >= 0 ? '+' : '−'}${num(Math.abs(Math.round(ac.vs / FT * 60 / 50) * 50))} ft/min`],
    ['Heading', `${String(Math.round(hdg)).padStart(3, '0')}°`],
    ['Distance', `${ac.distNm.toFixed(1)} nm`],
    ['Squawk', i.squawk || 'n/a'],
    ['Registration', i.r || 'n/a'],
    ['Type code', i.t || 'n/a'],
    ['Source', `${i.src || 'n/a'}${(i.type || '').startsWith('mlat') ? ' (MLAT)' : ''}`],
    ['Last report', `${age.toFixed(0)} s ago`],
  ];
  const status = flightBlock(ac);
  const body = `
    <div class="d-head">
      <div><h2>${esc(name)}</h2><p>${esc([op, type].filter(Boolean).join(' · '))}</p></div>
      <button class="x" data-act="close" aria-label="Deselect aircraft">×</button>
    </div>
    <div class="phase" data-phase="${ac.phase}">${PHASE_WORD[ac.phase] || ''}</div>
    ${route}
    ${status.html}
    <dl class="d-grid">${fields.map(f => `<dt>${f[0]}</dt><dd>${esc(f[1])}</dd>`).join('')}</dl>
    <div class="actions">
      <button data-act="follow" class="${rig.mode === 'follow' ? 'on' : ''}">Track</button>
      <button data-act="cockpit" class="${rig.mode === 'cockpit' ? 'on' : ''}">Cockpit</button>
      <button data-act="tower" class="${rig.mode === 'tower' && rig.look.tracking ? 'on' : ''}">Watch from tower</button>
    </div>`;
  const sig = [ac.hex, name, op, type, ac.phase, rt ? rt.text : '', rig.mode, rig.look.tracking, status.sig].join('|');
  el.hidden = false;
  el.dataset.hex = ac.hex;
  if (el.dataset.sig === sig) {
    const dds = el.querySelectorAll('.d-grid dd');
    fields.forEach((f, k) => { if (dds[k] && dds[k].textContent !== f[1]) dds[k].textContent = f[1]; });
    return;
  }
  el.dataset.sig = sig;
  el.innerHTML = body;
}

function titleCase(s) {
  return String(s).toLowerCase().replace(/\b([a-z])/g, (m, c) => c.toUpperCase())
    .replace(/\b(Llc|Inc|Usa|Ii|Iii|Lp|Llp)\b/g, m => m.toUpperCase());
}

// ---------------------------------------------------------------- misc

export function renderClock() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  $('clock').textContent = `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} UTC`;
}

export function renderFeed(traffic) {
  const el = $('feed');
  const st = traffic.status;
  const stale = Date.now() - traffic.lastOk > 12000;
  el.dataset.state = !traffic.lastOk ? 'wait' : stale ? 'bad' : 'ok';
  $('feed-text').textContent = !traffic.lastOk ? 'connecting' :
    stale ? (traffic.paused ? 'paused while idle' : 'feed interrupted') :
    st.recorded ? `${traffic.map.size} aircraft · recorded ${st.recorded.slice(0, 10)}` :
    `${traffic.map.size} aircraft · ${st.sources.join(' + ')}`;
}
