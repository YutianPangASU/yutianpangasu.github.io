// ATC audio player. It plays stream URLs you supply: either listed in config.json on the
// server, or pasted here and remembered by this browser. No streams are bundled, because
// most ATC feeds (LiveATC.net included) may only be embedded with the provider's permission.

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class AtcAudio {
  constructor({ icao, configured }) {
    this.icao = icao;
    this.key = `tarmac.audio.${icao}`;
    this.configured = (configured || []).filter(s => s && s.url);
    this.saved = this.loadSaved();
    this.audio = new Audio();
    this.audio.preload = 'none';
    this.audio.volume = +(localStorage.getItem('tarmac.audio.volume') ?? 0.8);
    this.current = -1;
    this.state = 'idle';
    this.autoTower = localStorage.getItem('tarmac.audio.autoTower') !== '0';
    this.el = $('audio');
    for (const ev of ['playing', 'pause', 'waiting', 'error', 'stalled']) {
      this.audio.addEventListener(ev, () => {
        this.state = ev === 'playing' ? 'live' : ev === 'pause' ? 'idle' : ev === 'error' ? 'error' : 'buffering';
        this.paintState();
      });
    }
    this.el.addEventListener('click', e => this.onClick(e));
    this.el.addEventListener('input', e => {
      if (e.target.id === 'atc-vol') {
        this.audio.volume = +e.target.value;
        localStorage.setItem('tarmac.audio.volume', e.target.value);
      } else if (e.target.id === 'atc-auto') {
        this.autoTower = e.target.checked;
        localStorage.setItem('tarmac.audio.autoTower', this.autoTower ? '1' : '0');
      }
    });
    this.el.addEventListener('submit', e => {
      e.preventDefault();
      const url = $('atc-url').value.trim(), label = $('atc-label').value.trim();
      if (!/^https?:\/\/\S+$/.test(url)) { $('atc-url').focus(); return; }
      this.saved.push({ label: label || `Stream ${this.streams.length + 1}`, url });
      localStorage.setItem(this.key, JSON.stringify(this.saved));
      this.render();
    });
    this.render();
  }

  loadSaved() {
    try { return JSON.parse(localStorage.getItem(this.key) || '[]').filter(s => s && s.url); } catch { return []; }
  }

  get streams() { return [...this.configured, ...this.saved]; }

  show(on) { this.el.hidden = !on; }
  get shown() { return !this.el.hidden; }

  play(i) {
    const s = this.streams[i];
    if (!s) return;
    this.current = i;
    this.audio.src = s.url;
    this.state = 'buffering';
    this.audio.play().catch(() => { this.state = 'error'; this.paintState(); });
    this.render();
  }

  stop() {
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
    this.current = -1;
    this.state = 'idle';
    this.render();
  }

  // Called when the camera enters or leaves the tower.
  towerChanged(inTower) {
    if (inTower) {
      this.show(true);
      if (this.autoTower && this.streams.length && this.current < 0) { this.play(0); this.startedByTower = true; }
    } else if (this.startedByTower) {
      if (this.current >= 0) this.stop();
      this.startedByTower = false;
    }
  }

  onClick(e) {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const act = b.dataset.act, i = +b.dataset.i;
    if (act === 'play') { this.startedByTower = false; this.current === i ? this.stop() : this.play(i); }
    else if (act === 'remove') {
      const k = i - this.configured.length;
      if (k >= 0) {
        if (this.current === i) this.stop();
        this.saved.splice(k, 1);
        localStorage.setItem(this.key, JSON.stringify(this.saved));
        this.render();
      }
    } else if (act === 'hide') this.onHide?.();
  }

  paintState() {
    const el = $('atc-state');
    if (!el) return;
    el.dataset.state = this.state;
    el.textContent = { idle: 'Stopped', live: 'Live', buffering: 'Connecting…', error: 'Could not play this stream' }[this.state];
  }

  render() {
    const list = this.streams.map((s, i) => `
      <li class="${i === this.current ? 'on' : ''}">
        <button data-act="play" data-i="${i}" aria-label="${i === this.current ? 'Stop' : 'Play'} ${esc(s.label)}">${i === this.current ? '■' : '▶'}</button>
        <span>${esc(s.label)}</span>
        ${i >= this.configured.length ? `<button class="x" data-act="remove" data-i="${i}" aria-label="Remove ${esc(s.label)}">×</button>` : ''}
      </li>`).join('');
    this.el.innerHTML = `
      <div class="a-head"><b>ATC audio · ${esc(this.icao)}</b><span id="atc-state"></span><button class="x" data-act="hide" aria-label="Hide ATC audio">×</button></div>
      ${list ? `<ul class="streams">${list}</ul>` : `<p class="hint">No stream is set up for ${esc(this.icao)} yet. Paste a stream address you are allowed to use, or listen on LiveATC's own site.</p>`}
      <label class="vol">Volume <input id="atc-vol" type="range" min="0" max="1" step="0.05" value="${this.audio.volume}"></label>
      <label class="chk"><input id="atc-auto" type="checkbox" ${this.autoTower ? 'checked' : ''}> Start automatically in tower view</label>
      <form class="add">
        <input id="atc-label" placeholder="Name, e.g. Tower" maxlength="30">
        <input id="atc-url" placeholder="https://… stream address" inputmode="url">
        <button type="submit">Add</button>
      </form>
      <a class="ext" href="https://www.liveatc.net/search/?icao=${encodeURIComponent(this.icao)}" target="_blank" rel="noopener">Open LiveATC feeds for ${esc(this.icao)} ↗</a>`;
    this.paintState();
  }
}
