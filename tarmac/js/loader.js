// Loads the scenery one piece at a time, nearest to the view first, and builds each piece in small
// slices between frames, so the picture keeps moving while the city fills in.
export class Loader {
  constructor() {
    this.jobs = []; this.current = null; this.done = 0; this.failed = 0;
    this.budget = 4; this.until = 0; this.wake = null; this.lastEnd = 0;
  }

  // at: [x, z] in scene metres, or null for "before anything with a place"; run: an async function
  // that awaits pause() between handfuls of work.
  add(at, run) { this.jobs.push({ at, run }); }

  get left() { return this.jobs.length + (this.current ? 1 : 0); }
  get total() { return this.done + this.left; }

  // null while this frame's time is not used up, else a promise for the next frame's.
  pause = () => performance.now() < this.until ? null
    : new Promise(r => { this.wake = r; }).then(() => { this.until = performance.now() + this.budget; });

  // Once a frame. `may` says whether a new piece may start; one under way always goes on.
  tick(now, x, z, may) {
    if (this.wake) { const w = this.wake; this.wake = null; w(); return; }
    if (this.current || !this.jobs.length || !may) return;
    const far = j => (j.at ? Math.hypot(j.at[0] - x, j.at[1] - z) : -1);
    let best = 0, d = Infinity;
    this.jobs.forEach((j, i) => { const v = far(j); if (v < d) { d = v; best = i; } });
    const job = this.current = this.jobs.splice(best, 1)[0];
    this.until = 0;
    job.run(this.pause).then(() => { this.done++; }, e => {
      // A lost connection: once more, after the others.
      if (!job.again) { job.again = true; this.jobs.push(job); } else { this.failed++; console.warn(`Tarmac: a piece of scenery is missing (${e.message})`); }
    }).finally(() => { this.current = null; this.lastEnd = performance.now(); });
  }
}
