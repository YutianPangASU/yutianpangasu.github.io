// Where the viewer gets its data.
//
//   local   the bundled Python server proxies and caches everything (python3 server.py).
//   hosted  a static copy of this folder plus a small relay for the feeds a browser cannot
//           call directly. Chosen when a site.json sits next to index.html
//           (written by tools/build_site.py).

const MERC = 20037508.342789244;

async function getJson(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

// The largest file fetched from the site so far and how long it took: a measure of the line.
export const download = { bytes: 0, ms: 0 };

// How fast the visitor's line is, in Mbit/s, judged from what the page has downloaded so far: the
// bytes that came over the network divided by the time something was arriving (three.js alone is
// about 170 kB on the wire). When nothing could be measured (everything came from the browser's
// cache) the browser's own estimate is used where it offers one (navigator.connection, which is
// not trusted otherwise: it can say 10 Mbit/s on a line far slower); 0 means unknown.
export function lineMbit() {
  const spans = [];
  let bytes = 0;
  for (const e of performance.getEntriesByType('resource')) {
    if (!(e.transferSize > 2000) || !(e.responseEnd > e.responseStart)) continue;
    bytes += e.transferSize;
    spans.push([e.responseStart, e.responseEnd]);
  }
  spans.sort((a, b) => a[0] - b[0]);
  let busy = 0, upTo = 0;
  for (const [a, b] of spans) { if (b > upTo) { busy += b - Math.max(a, upTo); upTo = b; } }
  if (bytes > 100000 && busy > 0) return bytes * 8 / busy / 1000;
  const c = navigator.connection;
  if (c && c.saveData) return 0.5;
  return (c && c.downlink) || 0;
}

async function getGz(url) {
  const t0 = performance.now();
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  if (typeof DecompressionStream === 'undefined') throw new Error('this browser cannot unpack the data');
  const packed = await r.blob();
  if (packed.size > download.bytes) { download.bytes = packed.size; download.ms = Math.round(performance.now() - t0); }
  return new Response(packed.stream().pipeThrough(new DecompressionStream('gzip')));
}
const getGzJson = async url => (await getGz(url)).json();

// Flight status is paid for by the query, so the backend may answer "not now" (429).
async function flightJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (r.status === 429) return { limit: true };
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

// An image tile as a bitmap; null means "nothing here", so the caller keeps the coarser picture.
// Photo services answer with a blank placeholder of another type where they have no picture
// (open water, mostly); `type` names the real thing so placeholders count as "nothing here".
async function tileBitmap(url, type) {
  const r = await fetch(url);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(r.status);
  const blob = await r.blob();
  if (type && blob.type !== type) return null;
  return createImageBitmap(blob);
}

export async function createBackend() {
  let site = null;
  try {
    const r = await fetch('site.json', { cache: 'no-cache' });
    if (r.ok) site = await r.json();
  } catch { /* no site file: the Python server is behind this page */ }
  return site ? hostedBackend(site) : localBackend();
}

// ------------------------------------------------------------------ local

function localBackend() {
  return {
    hosted: false,
    pollMs: 2000,
    airports: null,                                   // any ICAO code
    config: () => getJson('/api/config'),
    airport: icao => getJson(`/api/airport?icao=${icao}`),
    osm: icao => getJson(`/api/osm?icao=${icao}`),
    faa: icao => getJson(`/api/faa?icao=${icao}`),
    roads: icao => getJson(`/api/roads?icao=${icao}`),
    farRoads: icao => getJson(`/api/roads?icao=${icao}&far=1`),
    city: icao => getJson(`/api/city?icao=${icao}`),
    citySquare: (icao, i, j) => getGz(`/api/city?icao=${icao}&square=${i}_${j}`).then(r => r.arrayBuffer()),
    aircraft: icao => getJson(`/api/aircraft?icao=${icao}`),
    metar: icao => getJson(`/api/metar?icao=${icao}`),
    route: cs => getJson(`/api/route?callsign=${cs}`),
    flight: (icao, cs) => flightJson(`/api/flight?icao=${icao}&callsign=${cs}`),
    demUrl: (z, x, y) => `/tiles/dem/${z}/${x}/${y}.png`,
    imagery: us => us
      ? { maxZ: 17, slow: z => z >= 17, load: (z, x, y) => tileBitmap(`/tiles/${z >= 17 ? 'naip' : 'usgs'}/${z}/${x}/${y}.jpg`) }
      : { maxZ: 14, slow: () => false, load: (z, x, y) => tileBitmap(`/tiles/s2/${z}/${x}/${y}.jpg`) },
  };
}

// ------------------------------------------------------------------ hosted

// Close-up aerial photos come from an export service that takes seconds per request, so one
// large photo is fetched per block and cut into the sixteen tiles it covers.
function photoBlocks() {
  const SHIFT = 2, N = 1 << SHIFT, PX = 512;
  const blocks = new Map();          // key -> { blob: Promise<Blob>, failedAt }
  let running = 0;
  const waiting = [];
  const slot = () => new Promise(res => { if (running < 4) { running++; res(); } else waiting.push(res); });
  const release = () => { const next = waiting.shift(); if (next) next(); else running--; };

  async function fetchBlock(bz, bx, by) {
    await slot();
    try {
      const s = 2 * MERC / (1 << bz);
      const bbox = `${-MERC + bx * s},${MERC - (by + 1) * s},${-MERC + (bx + 1) * s},${MERC - by * s}`;
      const r = await fetch('https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage'
        + `?bbox=${bbox}&bboxSR=3857&imageSR=3857&size=${PX * N},${PX * N}&format=jpg&f=image`,
        { signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(r.status);
      const blob = await r.blob();
      if (!blob.type.startsWith('image/')) throw new Error('not an image');
      return blob;
    } finally { release(); }
  }

  return async (z, x, y) => {
    const bz = z - SHIFT, bx = x >> SHIFT, by = y >> SHIFT;
    const key = `${bz}/${bx}/${by}`;
    let b = blocks.get(key);
    if (b && b.failedAt && performance.now() - b.failedAt < 60000) return null;
    if (!b || b.failedAt) {
      b = { blob: fetchBlock(bz, bx, by), failedAt: 0 };
      blocks.set(key, b);
      if (blocks.size > 48) blocks.delete(blocks.keys().next().value);
    }
    let blob;
    try { blob = await b.blob; } catch { b.failedAt = performance.now(); return null; }
    return createImageBitmap(blob, (x - (bx << SHIFT)) * PX, (y - (by << SHIFT)) * PX, PX, PX);
  };
}

// Plays a recording made by tools/record.py as if it were arriving now, in a loop.
class Replay {
  constructor(rec) {
    this.rec = rec;
    this.last = new Map();
    // The file stores details that never change (type, registration) once per aircraft.
    const details = new Map();
    for (const f of rec.frames) {
      for (const a of f.ac) {
        const d = details.get(a.hex) || {};
        Object.assign(d, a);
        delete d.lat; delete d.lon; delete d.tp;
        details.set(a.hex, d);
        for (const k of ['flight', 'r', 't', 'desc', 'ownOp', 'category', 'squawk']) if (a[k] == null && d[k] != null) a[k] = d[k];
      }
      f.same = f.same ? f.same.split(',') : [];
    }
    this.restart();
  }

  restart() { this.start = Date.now(); this.index = -1; this.fresh = true; this.last.clear(); }

  next() {
    const { frames, duration } = this.rec;
    if (Date.now() - this.start > duration + 2500) this.restart();
    const elapsed = Date.now() - this.start;
    let to = this.index;
    while (to + 1 < frames.length && frames[to + 1].t <= elapsed) to++;
    const stamp = a => ({ ...a, tp: this.start + a.tp, src: 'recording' });
    const ac = [];
    let present = null;
    for (let i = this.index + 1; i <= to; i++) {
      present = new Set(frames[i].same);
      for (const a of frames[i].ac) { this.last.set(a.hex, a); present.add(a.hex); ac.push(stamp(a)); }
    }
    if (present) {
      this.present = present;
      for (const hex of frames[to].same) { const a = this.last.get(hex); if (a) ac.push(stamp(a)); }
    } else if (this.present) {
      for (const hex of this.present) { const a = this.last.get(hex); if (a) ac.push(stamp(a)); }
    }
    this.index = to;
    const reset = this.fresh;
    this.fresh = false;
    return { now: this.start + (to >= 0 ? frames[to].t : 0), sources: ['recording'], recorded: this.rec.recorded, reset, ac };
  }
}

function hostedBackend(site) {
  const relay = (site.relay || '').replace(/\/$/, '');
  let airports = null;
  const loadAirports = () => airports || (airports = getJson('data/airports.json'));
  const naip = photoBlocks();

  // Live traffic comes through the relay. If that cannot be reached, a recording stands in and
  // the relay is tried again now and then.
  let replay = null, failures = 0, retryLiveAt = 0, wasLive = false;
  const recordings = new Map();
  const recording = icao => {
    if (!(site.recordings || []).includes(icao)) return Promise.reject(new Error('live feed unavailable'));
    if (!recordings.has(icao)) recordings.set(icao, getGzJson(`data/replay/${icao}.json.gz`));
    return recordings.get(icao);
  };
  // A random name for this tab, so the backend can count how many pages are open. It says
  // nothing about the visitor and is gone when the tab closes.
  let viewer = '';
  try {
    viewer = sessionStorage.getItem('tarmac.viewer') || '';
    if (!/^[a-z0-9]{16}$/.test(viewer)) {
      viewer = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
      sessionStorage.setItem('tarmac.viewer', viewer);
    }
  } catch { /* storage switched off: the backend tells pages apart without it */ }
  // Now and then the page also says how it is doing (frame time, download speed, what is drawn),
  // so a slow page can be explained from the backend. See `perf` in main.js for what is sent.
  let polls = 0;
  const health = () => {
    if (!api.perf || polls++ % 5 !== 1) return '';
    try { return '&' + new URLSearchParams(api.perf()).toString(); } catch { return ''; }
  };
  async function live(icao, a) {
    const p = await getJson(`${relay}/aircraft?icao=${icao}&lat=${a.lat.toFixed(2)}&lon=${a.lon.toFixed(2)}${viewer ? `&v=${viewer}` : ''}${health()}`,
      { signal: AbortSignal.timeout(9000) });
    if (!p.sources || !p.sources.length) throw new Error('no feed');
    return p;
  }
  async function aircraft(icao) {
    const a = (await loadAirports())[icao];
    if (relay && Date.now() >= retryLiveAt) {
      try {
        const p = await live(icao, a);
        failures = 0;
        if (replay) { replay = null; p.reset = true; }
        wasLive = true;
        return p;
      } catch (err) {
        failures++;
        // A short hiccup is retried at once; after that the relay is left alone for a while.
        const patient = failures < (wasLive ? 5 : 2);
        if (!patient) retryLiveAt = Date.now() + ((site.recordings || []).includes(icao) ? 60000 : 15000);
        if (!replay && patient) throw err;
      }
    }
    if (!replay) replay = new Replay(await recording(icao));
    return replay.next();
  }

  const api = {
    hosted: true,
    perf: null,                      // set by the page: () => numbers describing how it is running
    pollMs: 3000,
    home: site.home || null,
    get airports() { return site.airports || []; },
    // The live backend knows which airports it currently has FAA SWIM data and audio streams for;
    // the values built into the site are the fallback when it cannot be reached.
    config: async () => {
      const cfg = { defaultAirport: site.defaultAirport || 'KAUS', audio: site.audio || {}, swim: site.swim || [], flightStatus: false };
      if (relay) {
        try {
          const live = await getJson(`${relay}/config`, { signal: AbortSignal.timeout(4000) });
          if (Array.isArray(live.swim)) cfg.swim = live.swim;
          if (live.audio && Object.keys(live.audio).length) cfg.audio = live.audio;
          cfg.flightStatus = live.flightStatus === true;
        } catch { /* keep the built-in values */ }
      }
      return cfg;
    },
    airport: async icao => {
      const a = (await loadAirports())[icao];
      if (!a) throw new Error('not in this build');
      return a;
    },
    osm: icao => getGzJson(`data/osm/${icao}.json.gz`),
    faa: async icao => (site.faa || []).includes(icao) ? getGzJson(`data/faa/${icao}.json.gz`) : null,
    roads: async icao => (site.roads || []).includes(icao) ? getGzJson(`data/roads/${icao}.json.gz`) : null,
    farRoads: async icao => (site.farRoads || []).includes(icao) ? getGzJson(`data/roads-far/${icao}.json.gz`) : null,
    city: async icao => (site.city || []).includes(icao) ? getJson(`data/city/${icao}/index.json`) : null,
    citySquare: (icao, i, j) => getGz(`data/city/${icao}/${i}_${j}.bin.gz`).then(r => r.arrayBuffer()),
    aircraft,
    metar: async icao => {
      if (relay) {
        try {
          const m = await getJson(`${relay}/metar?icao=${icao}`, { signal: AbortSignal.timeout(9000) });
          if (!m || m.rawOb) return m;
        } catch { /* fall through */ }
      }
      // No live weather: use the report saved with the recording, if this airport has one.
      try { return (await recording(icao)).metar || null; } catch { return null; }
    },
    route: async cs => {
      const r = await fetch(`https://vrs-standing-data.adsb.lol/routes/${cs.slice(0, 2)}/${cs}.json`);
      if (r.status === 404) return { callsign: cs, airports: [] };
      if (!r.ok) throw new Error(r.status);
      const d = await r.json();
      return { callsign: cs, airline: d.airline_code || '',
        airports: (d._airports || []).map(a => ({ icao: a.icao, iata: a.iata, name: a.name, city: a.location, lat: a.lat, lon: a.lon })) };
    },
    flight: (icao, cs) => flightJson(`${relay}/flight?icao=${icao}&callsign=${cs}`),
    demUrl: (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`,
    imagery: us => us
      ? { maxZ: 17, slow: z => z >= 17,
        load: (z, x, y) => z >= 17 ? naip(z, x, y)
          : tileBitmap(`https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}`, 'image/jpeg') }
      : { maxZ: 14, slow: () => false,
        load: (z, x, y) => tileBitmap(`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`, 'image/jpeg') },
  };
  return api;
}
