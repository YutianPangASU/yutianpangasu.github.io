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
  const body = `
    <div class="d-head">
      <div><h2>${esc(name)}</h2><p>${esc([op, type].filter(Boolean).join(' · '))}</p></div>
      <button class="x" data-act="close" aria-label="Deselect aircraft">×</button>
    </div>
    <div class="phase" data-phase="${ac.phase}">${PHASE_WORD[ac.phase] || ''}</div>
    ${route}
    <dl class="d-grid">${fields.map(f => `<dt>${f[0]}</dt><dd>${esc(f[1])}</dd>`).join('')}</dl>
    <div class="actions">
      <button data-act="follow" class="${rig.mode === 'follow' ? 'on' : ''}">Chase</button>
      <button data-act="cockpit" class="${rig.mode === 'cockpit' ? 'on' : ''}">Cockpit</button>
      <button data-act="tower" class="${rig.mode === 'tower' && rig.look.tracking ? 'on' : ''}">Watch from tower</button>
    </div>`;
  const sig = [ac.hex, name, op, type, ac.phase, rt ? rt.text : '', rig.mode, rig.look.tracking].join('|');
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
