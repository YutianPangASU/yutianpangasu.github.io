import * as THREE from 'three';
import { CSS2DRenderer, CSS2DObject } from '../lib/CSS2DRenderer.js';
import { Cockpit } from './cockpit.js';
import { buildRoads } from './roads.js';
import { Projection, EARTH_R, DEG } from './geo.js';
import { Terrain } from './terrain.js';
import { buildAirport, buildStreetLamps } from './airport.js';
import { City } from './city.js';
import { Loader } from './loader.js';
import { SunShadows } from './shadows.js';
import { Traffic } from './traffic.js';
import { TaxiNet } from './taxinet.js';
import { Sky } from './sky.js';
import { CameraRig } from './camera.js';
import { AtcAudio } from './audio.js';
import { createBackend, download, lineMbit } from './backend.js';
import { setAirframeLoads, airframesLeft } from './hifi.js';
import { initApproach } from './approach-ui.js';
import { renderWeather, initList, renderList, renderDetail, renderClock, renderFeed, initFlightStatus, requestFlight, hideFlight } from './ui.js';

// Code, name, latitude, longitude. The position puts the airport's pin on the globe.
const PRESETS = [
  ['KAUS', 'Austin-Bergstrom', 30.1945, -97.6699], ['KSFO', 'San Francisco', 37.6189, -122.375],
  ['KJFK', 'New York JFK', 40.6398, -73.7789], ['KLAX', 'Los Angeles', 33.9425, -118.4081],
  ['KORD', "Chicago O'Hare", 41.9786, -87.9048], ['KATL', 'Atlanta', 33.6367, -84.4281],
  ['KDFW', 'Dallas/Fort Worth', 32.8968, -97.038], ['KDEN', 'Denver', 39.8617, -104.6731],
  ['KSEA', 'Seattle-Tacoma', 47.449, -122.3093], ['KBOS', 'Boston', 42.3643, -71.0052],
  ['KLAS', 'Las Vegas', 36.0801, -115.1522], ['KPHX', 'Phoenix', 33.4343, -112.0116], ['KMIA', 'Miami', 25.7932, -80.2906],
  ['KEWR', 'Newark', 40.6925, -74.1687], ['KLGA', 'LaGuardia', 40.7772, -73.8726],
  ['KIAH', 'Houston Intercontinental', 29.9844, -95.3414], ['KDCA', 'Washington National', 38.8521, -77.0377],
  ['KSAN', 'San Diego', 32.7336, -117.1897], ['PHNL', 'Honolulu', 21.3187, -157.9225],
  ['KOKC', 'Oklahoma City', 35.3931, -97.6007],
];

const $ = id => document.getElementById(id);
const loadingText = t => { $('loading-text').textContent = t; };

function fail(msg) {
  $('loading').classList.add('error');
  loadingText(msg);
}

async function boot() {
  const backend = await createBackend();
  let cfg = { defaultAirport: 'KAUS', audio: {} };
  try { cfg = await backend.config(); } catch { /* defaults are fine */ }
  const presets = backend.airports ? PRESETS.filter(p => backend.airports.includes(p[0])) : PRESETS;
  // Airports with the FAA's own surface radar and terminal tracks (SWIM) are listed first: they
  // show aircraft on the ground that volunteer receivers miss.
  const swim = new Set(cfg.swim || []);
  const option = p => `<option value="${p[0]}">${p[0]} · ${p[1]}</option>`;
  const withSwim = presets.filter(p => swim.has(p[0])), others = presets.filter(p => !swim.has(p[0]));
  $('airport-select').innerHTML = (withSwim.length
    ? `<optgroup label="With FAA surface radar (SWIM)">${withSwim.map(option).join('')}</optgroup><optgroup label="Volunteer ADS-B feeds">${others.map(option).join('')}</optgroup>`
    : presets.map(option).join(''));
  // Changing airport rebuilds the scene around the new one. If the view is out at the globe when
  // that happens, the next airport opens from the same height and the camera descends to it.
  let viewDistance = () => 0;
  const travel = code => {
    const d = viewDistance();
    if (d > 250000) sessionStorage.setItem('tarmac.arrive', String(Math.round(d)));
    location.hash = code;
    location.reload();
  };
  $('airport-select').addEventListener('change', e => travel(e.target.value));
  $('airport-list').innerHTML = presets.map(p => `<option value="${p[0]}">${p[1]}${swim.has(p[0]) ? ' · FAA SWIM' : ''}</option>`).join('');
  // The hosted copy offers a fixed list; the local viewer also takes any ICAO code typed in.
  if (backend.airports) { $('airport-input').hidden = true; $('airport-form').querySelector('button').hidden = true; }
  if (backend.home) {
    const a = $('home-link');
    a.textContent = backend.home.label;
    a.href = backend.home.url;
    a.hidden = false;
  }
  $('airport-form').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('airport-input').value.trim().toUpperCase();
    if (!/^[A-Z0-9]{3,4}$/.test(v)) return;
    travel(v);
  });
  window.addEventListener('hashchange', () => location.reload());

  let icao = (location.hash.slice(1) || localStorage.getItem('tarmac.airport') || cfg.defaultAirport || 'KAUS').toUpperCase();
  // A remembered airport that this build does not carry should not strand the visitor.
  if (backend.airports && !location.hash && !backend.airports.includes(icao)) icao = cfg.defaultAirport || 'KAUS';
  $('airport-input').value = icao;
  if ([...$('airport-select').options].some(o => o.value === icao)) $('airport-select').value = icao;
  else $('airport-select').insertAdjacentHTML('afterbegin', `<option value="${icao}" selected>${icao}</option>`);

  loadingText(`Looking up ${icao}…`);
  let meta;
  try { meta = await backend.airport(icao); } catch {
    fail(backend.airports
      ? `"${icao}" is not part of this online demo. Pick one of these in the box at the top: ${backend.airports.join(', ')}.`
      : `Could not find airport "${icao}". Enter a four-letter ICAO code such as KAUS in the box at the top.`);
    return;
  }
  localStorage.setItem('tarmac.airport', icao);
  // Buildings, pavement and roads are asked for at once, so they download while the terrain does
  // and not behind the hundreds of map tiles that follow.
  const early = { osm: backend.osm(icao), faa: backend.faa(icao), roads: backend.roads(icao) };
  // The approach view exists only for airports with a data file (written by tools/approach_katl.py).
  const approachData = fetch(`data/approach/${icao}.json`).then(r => (r.ok ? r.json() : null)).catch(() => null);
  const health = { gpu: '', built: 0, sharp: 0, line: 0 };   // what the page reports about itself (hosted copy)
  for (const k in early) early[k].catch(() => {});
  $('airport-name').textContent = `${meta.name}${meta.iata ? ` (${meta.iata})` : ''}`;
  if (swim.has(icao)) $('airport-name').insertAdjacentHTML('beforeend', '<span class="chip" title="Surface radar and terminal tracks from the FAA SWIM feed">FAA SWIM</span>');
  document.title = `${meta.iata || icao} live · Tarmac`;

  // ------------------------------------------------------------ renderer
  const canvas = $('gl');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
  } catch {
    fail('This browser could not start WebGL, which the 3D view needs.');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    health.gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '').slice(0, 90);
  } catch { /* not told: fine */ }
  const labelRenderer = new CSS2DRenderer({ element: $('labels') });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 2, 900000);
  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    labelRenderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  // ------------------------------------------------------------ world
  const proj = new Projection(meta.lat, meta.lon);
  const us = meta.country === 'US';
  // On a slow line (the page was made for several Mbit/s) the airport comes before everything
  // else, and the rest is lighter: ground heights one level coarser (points about 15 m apart
  // instead of 8, 40% of the download), at most 8 detailed aircraft, their models two at a time.
  const line = backend.hosted ? lineMbit() : 0;
  const light = line > 0 && line < 2.5;
  health.line = Math.round(line * 1000);
  const terrain = new Terrain({ scene, proj, baseElev: meta.elev, imagery: backend.imagery(us), demUrl: backend.demUrl,
    maxAnisotropy: renderer.capabilities.getMaxAnisotropy(), demMaxZ: light ? 13 : 14 });
  if (light) terrain.othersWhileField = 1;
  setAirframeLoads(light ? 2 : 1);

  loadingText('Loading terrain…');
  const demReady = terrain.preloadDem(5600);
  await Promise.race([demReady, new Promise(r => setTimeout(r, 12000))]);

  const sky = new Sky({ scene, lat: meta.lat, lon: meta.lon, fieldElev: meta.elev });
  const traffic = new Traffic({ scene, proj, terrain, icao, fieldElev: meta.elev, geoid: meta.geoid, backend });
  if (light) { traffic.hifiMax = 8; traffic.routeHold = true; }
  const rig = new CameraRig({ camera, dom: canvas, terrain, traffic, fieldElev: meta.elev });
  rig.setTower({ x: 150, z: 150, y: terrain.heightAt(150, 150) + 50 });
  const audio = new AtcAudio({ icao, configured: (cfg.audio || {})[icao] });
  let airport = null, approachUi = null;
  const cockpit = new Cockpit();

  // From far enough out the airfield is a speck: a pin marks where it is on the globe.
  const pinEl = document.createElement('button');
  pinEl.type = 'button';
  pinEl.className = 'ap-pin here';
  pinEl.innerHTML = '<i></i><b></b>';
  pinEl.lastChild.textContent = icao;
  pinEl.title = 'Back to this airport';
  pinEl.addEventListener('pointerdown', e => e.stopPropagation());
  pinEl.addEventListener('click', () => rig.home());
  const pin = new CSS2DObject(pinEl);
  pin.center.set(0, 0.5);
  pin.position.set(0, meta.elev, 0);
  pin.visible = false;
  scene.add(pin);

  // The other airports on offer are pinned on the globe too; a click travels there.
  const globeCentre = new THREE.Vector3(0, -EARTH_R, 0), toPin = new THREE.Vector3(), toCam = new THREE.Vector3();
  const otherPins = presets.filter(p => p[0] !== icao).map(p => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'ap-pin other';
    el.innerHTML = '<i></i><b></b><span></span>';
    el.children[1].textContent = p[0];
    el.children[2].textContent = p[1] + (swim.has(p[0]) ? ' · FAA SWIM' : '');
    el.title = `Go to ${p[1]}`;
    el.addEventListener('pointerdown', e => e.stopPropagation());
    el.addEventListener('click', () => travel(p[0]));
    const o = new CSS2DObject(el);
    o.center.set(0, 0.5);
    terrain.globePoint(proj.x(p[3]), 0, proj.z(p[2]), o.position);
    o.visible = false;
    scene.add(o);
    return o;
  });
  viewDistance = () => rig.altitude();

  // Arriving from another airport's globe view: start at that height, descend once loaded.
  const arrive = +sessionStorage.getItem('tarmac.arrive') || 0;
  sessionStorage.removeItem('tarmac.arrive');
  if (arrive > 250000) {
    const d = Math.min(arrive, 6e6);
    rig.controls.target.set(0, meta.elev, 0);
    camera.position.set(-0.3 * d, meta.elev + 0.88 * d, 0.37 * d);
  }

  let city = null;
  const handheld = matchMedia('(pointer: coarse)').matches;
  const loader = new Loader();         // all scenery beyond the airport itself, one piece at a time
  const shadows = new SunShadows({ renderer, scene, sky, terrain, size: light ? 2048 : 4096 });
  const state = { buildings: true, overlay: !us, clouds: true };
  sky.onChange(s => {
    terrain.setTint(s.ground);
    terrain.setSun(s.sunDir);
    traffic.setLighting(s.night, s.sunDir);
    if (airport) airport.setLighting(s.night, s.ground);
    if (airport && airport.roads) for (const m of airport.roads.children) m.material.color.copy(s.ground);
    if (city) city.setLighting(s.night);
  });

  // Buildings and airfield detail arrive after the first frame; the first request for an airport can take a minute.
  let osmNote = 'Loading buildings from OpenStreetMap…';
  // When the airport's own files are in (or have failed for good): what was held back may follow.
  let groundAt = 0;
  const groundIn = () => {
    if (groundAt) return;
    groundAt = performance.now();
    terrain.limit = Infinity;
    traffic.routeHold = false;
    traffic.pumpRoutes();
  };
  $('tiles-status').textContent = osmNote;
  // Streets and highways around the airfield, drawn from map data. Optional: without them the
  // aerial photograph is all there is, as before.
  async function loadRoads(pause) {
    let data = null;
    try { data = await early.roads; } catch { return; }
    if (!data || !data.roads) return;
    airport.roads = await buildRoads(data, terrain, pause);
    for (const m of airport.roads.children) m.material.color.copy(sky.ground);
    airport.group.add(airport.roads);
    airport.lights.add(buildStreetLamps(data, terrain));
    airport.setLighting(sky.night, sky.ground);
  }
  // Roads further out, in squares of their own so that those out of view are not drawn.
  async function loadFarRoads() {
    const data = await backend.farRoads(icao), S = 5200, cells = new Map();
    for (const r of (data && data.roads) || []) {
      const [x, z] = r.p[r.p.length >> 1], k = `${Math.floor(x / S)},${Math.floor(z / S)}`;
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(r);
    }
    for (const [k, roads] of cells) {
      const [i, j] = k.split(',').map(Number);
      loader.add([(i + 0.5) * S, (j + 0.5) * S], async pause => {
        await terrain.demArea(i * S, j * S, (i + 1) * S, (j + 1) * S, 1);
        const g = await buildRoads({ roads }, terrain, pause);
        if (!airport.roads) { airport.roads = new THREE.Group(); airport.group.add(airport.roads); }
        for (const m of g.children.slice()) { m.material.color.copy(sky.ground); airport.roads.add(m); }
        airport.lights.add(buildStreetLamps({ roads }, terrain));
        airport.setLighting(sky.night, sky.ground);
      });
    }
  }
  // Every other building and tree within 12 km, square by square from the view outward. A slow line
  // gets the squares next to the airport and fewer trees; a phone, with less memory, stops at 7.5 km.
  async function loadCity() {
    const index = await backend.city(icao);
    if (!index || !index.tiles) return;
    city = new City({ index, terrain, fetchTile: t => backend.citySquare(icao, t.i, t.j), share: light ? 0.4 : 1, radius: light ? 4500 : handheld ? 7500 : Infinity });
    city.setLighting(sky.night);
    city.group.visible = state.buildings;
    airport.group.add(city.group);
    for (const t of city.tiles) loader.add([t.x, t.z], async pause => { await city.load(t, pause); shadows.refresh(); });
    if (!light) loader.add([20000, 20000], pause => shadows.lay(9100, pause));      // last: the ground further out takes shadows too
  }
  async function loadOsm(attempt) {
    let osm;
    try { osm = await (attempt ? backend.osm(icao) : early.osm); } catch {
      if (attempt < 6) { osmNote = 'OpenStreetMap is busy, retrying…'; setTimeout(() => loadOsm(attempt + 1), attempt ? 15000 : 3000); }
      else { osmNote = 'Buildings unavailable (OpenStreetMap did not answer).'; groundIn(); }
      return;
    }
    // Surveyed pavement outlines where the FAA publishes them; the scene works without.
    let faa = null;
    try { faa = await early.faa; } catch { /* optional */ }
    // The buildings stand on the ground heights: on a slow line those may still be coming.
    if (light) await Promise.race([demReady, new Promise(r => setTimeout(r, 60000))]);
    airport = buildAirport(osm, terrain, faa);
    airport.buildings.visible = state.buildings;
    airport.towerMesh.visible = state.buildings && rig.mode !== 'tower';
    airport.overlay.visible = state.overlay;
    airport.setLighting(sky.night, sky.ground);
    scene.add(airport.group);
    demReady.then(() => shadows.refresh());
    loader.add(null, loadRoads);
    loader.add(null, loadCity);
    if (!light) loader.add(null, loadFarRoads);
    rig.setTower(airport.tower);
    traffic.stands = (osm.stands || []).concat(osm.gates || []);
    traffic.gates = osm.gates || [];
    traffic.net = new TaxiNet(osm);
    osmNote = '';
    health.built = Math.round(performance.now());
    groundIn();
  }
  // Until the buildings are in, the map takes only a few connections, so a slow line is not
  // shared out among tiles that can wait. (The time limit is for a download that hangs.)
  if (backend.hosted) { terrain.limit = 4; setTimeout(groundIn, light ? 90000 : 20000); }
  loadOsm(0);

  async function refreshMetar() {
    try {
      const m = await backend.metar(icao);
      renderWeather(m, icao);
      if (m && m.rawOb) { sky.setWeather(m); traffic.setQnh(m.altim); }
    } catch { /* keep the previous report */ }
  }
  renderWeather(null, icao);
  refreshMetar();
  setInterval(refreshMetar, 120000);

  // ------------------------------------------------------------ UI wiring
  const modeButtons = [...document.querySelectorAll('#mode-seg button')];
  const syncMode = () => {
    document.body.classList.toggle('in-cockpit', rig.mode === 'cockpit');   // clears the side panels off the windows
    if (rig.mode !== 'cockpit') cockpit.showTags(traffic);
    const has = !!traffic.selectedAc;
    for (const b of modeButtons) {
      b.classList.toggle('on', b.dataset.mode === rig.mode);
      if (b.dataset.mode === 'follow' || b.dataset.mode === 'cockpit') b.disabled = !has;
    }
    document.body.dataset.mode = rig.mode;
  };
  let wasTower = false;
  rig.onMode = mode => {
    syncMode();
    if (airport) airport.towerMesh.visible = state.buildings && mode !== 'tower';
    if ((mode === 'tower') !== wasTower) {
      wasTower = mode === 'tower';
      audio.towerChanged(wasTower);
      setToggle('audio', audio.shown);
    }
    renderDetail(traffic, rig);
  };
  modeButtons.forEach(b => b.addEventListener('click', () => rig.setMode(b.dataset.mode)));

  document.querySelectorAll('#time-seg button').forEach(b => b.addEventListener('click', () => {
    sky.setMode(b.dataset.time);
    document.querySelectorAll('#time-seg button').forEach(x => x.classList.toggle('on', x === b));
  }));

  const toggles = {};
  document.querySelectorAll('[data-toggle]').forEach(b => { toggles[b.dataset.toggle] = b; });
  function setToggle(name, on) { toggles[name].classList.toggle('on', on); }
  function applyToggle(name, on) {
    setToggle(name, on);
    if (name === 'labels') traffic.opts.labels = on ? 'near' : 'off';
    else if (name === 'trails') traffic.opts.trails = on;
    else if (name === 'enlarge') traffic.opts.enlarge = on;
    else if (name === 'buildings') { state.buildings = on; if (airport) { airport.buildings.visible = on; airport.towerMesh.visible = on && rig.mode !== 'tower'; if (city) city.group.visible = on; shadows.refresh(); } }
    else if (name === 'overlay') { state.overlay = on; if (airport) airport.overlay.visible = on; }
    else if (name === 'clouds') { state.clouds = on; sky.cloudsOn = on; sky.clouds.visible = on; }
    else if (name === 'audio') audio.show(on);
    else if (name === 'approach' && approachUi) approachUi.show(on);
  }
  for (const [name, b] of Object.entries(toggles)) {
    b.addEventListener('click', () => applyToggle(name, !b.classList.contains('on')));
  }
  setToggle('overlay', state.overlay);
  audio.onHide = () => applyToggle('audio', false);
  // The approach view needs only the ground heights around the field, which are in by now, so
  // its button is there from the start and does not wait for the buildings.
  approachData.then(data => {
    if (!data || data.v !== 1) return;
    approachUi = initApproach({ data, scene, proj, terrain, traffic, rig, camera, onPick: hex => traffic.select(hex) });
    toggles.approach.hidden = false;
    toggles.approach.textContent = `Approach ${data.runway}`;
    $('credit-approach').hidden = false;
    if (/[?&]approach\b/.test(location.search)) applyToggle('approach', true);
  });

  $('btn-home').addEventListener('click', () => rig.home());
  $('btn-top').addEventListener('click', () => rig.top());
  $('btn-credits').addEventListener('click', () => $('credits').showModal());
  $('feed').addEventListener('click', () => $('credits').showModal());

  initList(traffic, hex => {
    traffic.select(hex);
    const ac = traffic.selectedAc;
    if (ac && rig.mode === 'orbit') {
      // Bring the aircraft into view without taking over the camera.
      const d = Math.max(400, Math.min(9000, camera.position.distanceTo(rig.controls.target)));
      const dir = camera.position.clone().sub(rig.controls.target).normalize();
      rig.flyTo(ac.pos.clone().addScaledVector(dir, d), ac.pos, 1.0);
    } else if (ac && rig.mode === 'follow') rig.setMode('follow');
    else if (ac && rig.mode === 'tower') { rig.look.tracking = true; }
  });

  // Flight status is looked up only when asked for (each answer is a paid query on the backend).
  initFlightStatus(!!cfg.flightStatus && !!backend.flight, cs => backend.flight(icao, cs), () => renderDetail(traffic, rig));
  if (cfg.flightStatus) $('credit-flightaware').hidden = false;

  $('detail').addEventListener('click', e => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'close') { traffic.select(null); return; }
    if (act === 'status') { if (traffic.selectedAc) requestFlight(traffic.selectedAc.info.flight); return; }
    if (act === 'status-hide') { if (traffic.selectedAc) hideFlight(traffic.selectedAc.info.flight); return; }
    if (act === 'tower') { rig.setMode('tower'); rig.look.tracking = true; } else rig.setMode(rig.mode === act ? 'orbit' : act);
  });

  traffic.onSelect = () => {
    if (!traffic.selectedAc && (rig.mode === 'follow' || rig.mode === 'cockpit')) rig.setMode('orbit');
    else if (traffic.selectedAc && (rig.mode === 'follow' || rig.mode === 'cockpit')) rig.setMode(rig.mode);
    if (traffic.selectedAc && rig.mode === 'tower') rig.look.tracking = true;
    syncMode();
    renderDetail(traffic, rig);
  };
  let listDirty = true;
  traffic.onChange = () => { listDirty = true; };

  // Click an aircraft to select it (a drag is a camera move, not a click).
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
    const hit = traffic.pick(e.clientX, e.clientY, camera, canvas.getBoundingClientRect());
    if (hit) traffic.select(hit.hex);
  });

  window.addEventListener('keydown', e => {
    if (e.target.matches('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const flip = n => applyToggle(n, !toggles[n].classList.contains('on'));
    if (k === 'escape') traffic.select(null);
    else if (k === '1') rig.setMode('orbit');
    else if (k === '2') rig.setMode('tower');
    else if (k === '3') rig.setMode('follow');
    else if (k === '4') rig.setMode('cockpit');
    else if (k === 'h') rig.home();
    else if (k === 'l') flip('labels');
    else if (k === 't') flip('trails');
    else if (k === 'b') flip('buildings');
    else if (k === 'm') flip('overlay');
    else if (k === 'c') flip('clouds');
    else if (k === 'e') flip('enlarge');
    else if (k === 'a') flip('audio');
    else if (k === 'p' && approachUi) flip('approach');
  });

  // The hosted build shares one small relay between all visitors, so a tab nobody is using stops asking.
  if (backend.hosted) {
    let lastInput = Date.now();
    for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) {
      window.addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true });
    }
    traffic.shouldPoll = () => {
      traffic.paused = document.hidden || Date.now() - lastInput > 20 * 60000;
      return !traffic.paused;
    };
  }

  // ------------------------------------------------------------ loop
  traffic.start();
  syncMode();
  let last = performance.now(), slow = 0, frames = 0;
  // Detailed aircraft models are megabytes each: they wait until the airfield is sharp, so the map
  // and the models do not share a slow line. In case the photographs never finish (a map server
  // down) they wait at most 12 s; on a slow line, until the airport is in and no photo has
  // arrived for 15 s, as photos that are merely slow keep arriving.
  traffic.hifiHold = true;
  const hifiHoldUntil = last + 12000;
  const hifiMayStart = now => light
    ? groundAt > 0 && (!terrain.fieldLoading || now - Math.max(groundAt, terrain.lastTileAt) > 15000)
    : !terrain.fieldLoading || now > hifiHoldUntil;
  // How this page is running, for the backend's viewer report: nothing about the visitor beyond
  // the graphics chip's name, and none of it is written to disk there.
  backend.perf = () => {
    let painted = 0;
    for (const ac of traffic.map.values()) if (ac.hifi) painted++;
    return {
      fm: Math.round(traffic.frameMs || 0), px: canvas.width * canvas.height, gl: health.gpu,
      ac: traffic.map.size, hf: painted, hc: traffic.hifiHold ? -1 : (traffic.hifiCap ?? 0),
      tp: terrain.pending, up: Math.round(performance.now() / 1000),
      bt: health.built, sh: health.sharp,
      ob: download.bytes, om: download.ms,          // the buildings file: how fast the line is
      ln: health.line, lt: light ? 1 : 0,           // the line as first measured (kbit/s), and whether that made the page lighter
    };
  };
  $('loading').classList.add('done');
  if (arrive > 250000) setTimeout(() => rig.home(), 900);

  const POLE = new THREE.Vector3(0, Math.sin(meta.lat * DEG), -Math.cos(meta.lat * DEG));   // the Earth's axis in scene coordinates
  const cUp = new THREE.Vector3(), cNorth = new THREE.Vector3(), cEast = new THREE.Vector3(), cV = new THREE.Vector3();
  const cX = new THREE.Vector3(), cY = new THREE.Vector3(), cZ = new THREE.Vector3();
  const dial = $('compass-dial');
  let shownBearing = 999;
  const cV0 = new THREE.Vector3();
  let detailAt = 0;
  $('compass').addEventListener('click', () => rig.faceNorth(POLE));
  // Name tags sit above the canvas; scrolling over one must still zoom the view.
  $('labels').addEventListener('wheel', e => { e.preventDefault(); canvas.dispatchEvent(new WheelEvent('wheel', e)); }, { passive: false });

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (approachUi) approachUi.update(dt, now);      // before the aircraft: it moves the simulated flights
    traffic.update(dt, camera);
    rig.update(dt);
    // Past this distance the haze has swallowed 99.9% of the ground's colour.
    terrain.reach = 2.6 / scene.fog.density;
    terrain.update(camera);
    if (traffic.hifiHold && hifiMayStart(now)) traffic.hifiHold = false;
    if (!health.sharp && !terrain.fieldLoading) health.sharp = Math.round(now);
    const out = camera.position.length();
    traffic.group.visible = out < 450000;
    const globe = terrain.globeK >= 1;
    toCam.copy(camera.position).sub(globeCentre);
    pin.visible = out > 450000 && toPin.copy(pin.position).sub(globeCentre).dot(toCam) > EARTH_R * EARTH_R * 1.002;
    for (const o of otherPins) {
      // shown on the globe only, and not through it from the far side
      o.visible = globe && toPin.copy(o.position).sub(globeCentre).dot(toCam) > EARTH_R * EARTH_R * 1.002;
    }
    if (airport) { airport.group.visible = out < 450000; airport.lights.visible = out < 140000; if (airport.roads) airport.roads.visible = out < 45000; }
    if (city) city.update(now, camera, terrain.reach, traffic.frameMs, loader.left > 0);
    sky.update(dt, camera);
    shadows.update(now, camera, (traffic.frameMs || 0) > 45);
    // Compass: where north lies on the screen, here or over any other part of the globe.
    cUp.copy(camera.position).sub(globeCentre).normalize();
    cNorth.copy(POLE).addScaledVector(cUp, -POLE.dot(cUp)).normalize();
    cEast.crossVectors(cNorth, cUp);
    camera.matrixWorld.extractBasis(cX, cY, cZ);
    cV.copy(cZ).negate().add(cY);                       // forward, or screen-up when looking straight down
    cV0.copy(cZ).multiplyScalar(-Math.min(4000, Math.max(camera.position.y - meta.elev, 0) / Math.max(cZ.y, 0.05)));    // the ground looked at, from here
    const bearing = Math.atan2(cV.dot(cEast), cV.dot(cNorth)) / DEG;
    if (Math.abs(bearing - shownBearing) > 0.2) { shownBearing = bearing; dial.setAttribute('transform', `rotate(${(-bearing).toFixed(1)})`); }
    renderer.render(scene, camera);
    if (rig.mode === 'cockpit' && traffic.selectedAc) {
      // the flight deck goes on top, with a depth buffer of its own
      cockpit.update(now, traffic.selectedAc, traffic, rig.cockpit, camera, sky.night, icao);
      cockpit.hideTagsBehindStructure(now, traffic, camera);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(cockpit.scene, cockpit.camera);
      renderer.autoClear = true;
    }
    labelRenderer.render(scene, camera);
    frames++;
    // The next piece of scenery starts when nothing nearer to the eye is still on its way: first
    // the airfield's photograph, then the aircraft models and the photographs in view, for which it
    // waits a few seconds at most.
    if (loader.left) {
      const quiet = now - loader.lastEnd > 4000 || (terrain.pending < 3 && airframesLeft() === 0);
      loader.tick(now, camera.position.x + cV0.x, camera.position.z + cV0.z, airport && quiet && (!terrain.fieldLoading || now > hifiHoldUntil));
    } else if (city && !light) {
      // All in: spend what the machine has left on sharper photographs further out.
      const ms = traffic.frameMs || 0;
      if (ms > 42) terrain.detail = 1;
      else if (ms < 24 && terrain.pending === 0 && now - detailAt > 3000 && terrain.detail < 1.7) { terrain.detail += 0.175; detailAt = now; }
    }
    if (now - slow > 500) {
      slow = now;
      renderClock();
      renderFeed(traffic);
      if (listDirty) { listDirty = false; renderList(traffic); }
      renderDetail(traffic, rig);
      const left = loader.left && loader.total > 3 ? `Loading the city (${loader.done} of ${loader.total})` : '';
      $('tiles-status').textContent = osmNote || left || (terrain.pending > 0 ? `Loading imagery (${terrain.pending})` : '');
    }
  }
  requestAnimationFrame(frame);

  window.tarmac = { scene, camera, renderer, terrain, traffic, rig, sky, meta, get airport() { return airport; }, get approach() { return approachUi; }, loader, shadows, get city() { return city; }, get frames() { return frames; } };
}

boot().catch(err => { console.error(err); fail(`Something went wrong while starting: ${err.message}`); });
