// Camera modes: free orbit, chase a selected aircraft, sit in its cockpit, or stand in the control tower.
import * as THREE from 'three';
import { OrbitControls } from '../lib/OrbitControls.js';
import { clamp, angleDiff, EARTH_R } from './geo.js';

export class CameraRig {
  constructor({ camera, dom, terrain, traffic, fieldElev }) {
    this.camera = camera;
    this.dom = dom;
    this.terrain = terrain;
    this.traffic = traffic;
    this.fieldElev = fieldElev;
    this.mode = 'orbit';
    this.tower = { x: 150, y: fieldElev + 50, z: 150 };
    this.look = { yaw: 0, pitch: -0.05, tracking: true };
    this.cockpit = { yaw: 0, pitch: 0 };
    this.fly = null;
    this.lastTarget = new THREE.Vector3();
    this.onMode = () => {};

    const c = this.controls = new OrbitControls(camera, dom);
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.minDistance = 25;
    c.maxDistance = 1.6e7;            // far enough to see the whole Earth
    c.maxPolarAngle = Math.PI * 0.497;
    c.zoomSpeed = 1.1;
    c.screenSpacePanning = false;
    c.target.set(0, fieldElev, 0);
    camera.position.set(-1900, fieldElev + 1300, 2600);

    // Drag to look around in the tower and cockpit; wheel zooms like binoculars.
    let drag = null;
    dom.addEventListener('pointerdown', e => {
      if (this.mode !== 'tower' && this.mode !== 'cockpit') return;
      drag = { x: e.clientX, y: e.clientY };
      dom.setPointerCapture(e.pointerId);
    });
    dom.addEventListener('pointermove', e => {
      if (!drag) return;
      const k = camera.fov / 60 * 0.0032;
      const dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k;
      drag.x = e.clientX; drag.y = e.clientY;
      const s = this.mode === 'tower' ? this.look : this.cockpit;
      s.yaw += dx;
      s.pitch = clamp(s.pitch + dy, -1.3, 1.3);
      if (this.mode === 'tower' && Math.abs(dx) + Math.abs(dy) > 0) { this.look.tracking = false; this.onMode(this.mode); }
    });
    const end = e => { if (drag) { drag = null; try { dom.releasePointerCapture(e.pointerId); } catch { /* already released */ } } };
    dom.addEventListener('pointerup', end);
    dom.addEventListener('pointercancel', end);
    dom.addEventListener('wheel', e => {
      if (this.mode !== 'tower' && this.mode !== 'cockpit') return;
      e.preventDefault();
      camera.fov = clamp(camera.fov * Math.exp(e.deltaY * 0.0012), 3, 75);
      camera.updateProjectionMatrix();
    }, { passive: false });
  }

  setTower(t) { this.tower = t; }

  setMode(mode) {
    const ac = this.traffic.selectedAc;
    if ((mode === 'follow' || mode === 'cockpit') && !ac) mode = 'orbit';
    const prev = this.mode;
    this.mode = mode;
    this.traffic.hideHex = mode === 'cockpit' ? ac.hex : null;
    this.controls.enabled = mode === 'orbit' || mode === 'follow';
    const cam = this.camera;
    if (prev === 'tower' || prev === 'cockpit' || mode === 'tower' || mode === 'cockpit') {
      cam.fov = mode === 'tower' ? 45 : mode === 'cockpit' ? 68 : 50;
      cam.updateProjectionMatrix();
    }
    if (mode === 'orbit') {
      if (prev === 'tower' || prev === 'cockpit') {
        this.controls.target.set(0, this.fieldElev, 0);
        cam.position.set(-1900, this.fieldElev + 1300, 2600);
      }
    } else if (mode === 'follow') {
      const d = clamp(ac.model.span * 4 * ac.scale, 90, 6000);
      const back = new THREE.Vector3(-Math.sin(ac.hdg), 0.35, Math.cos(ac.hdg)).normalize();
      this.flyTo(ac.pos.clone().addScaledVector(back, d), ac.pos, 0.9, true);
      this.lastTarget.copy(ac.pos);
      this.lastHdg = ac.hdg;
    } else if (mode === 'tower') {
      this.look.tracking = true;
      this.fly = null;
    } else if (mode === 'cockpit') {
      this.cockpit.yaw = 0; this.cockpit.pitch = -0.17;   // eyes a little down: horizon and panel both in view
      this.fly = null;
    }
    this.onMode(mode);
  }

  // Smoothly move the orbit camera. If `relative`, the destination rides along with the followed aircraft.
  flyTo(pos, target, seconds = 1.2, relative = false) {
    const f = this.fly = { p0: this.camera.position.clone(), t0: this.controls.target.clone(), p1: pos.clone(), t1: target.clone(),
      t: 0, dur: seconds, relative, ref: target.clone() };
    // Across a large change of distance (down from the globe, say) the zoom is made even to the
    // eye: the distance shrinks by a constant factor per second, with time allowed in proportion.
    const l0 = f.p0.distanceTo(f.t0), l1 = f.p1.distanceTo(f.t1);
    const steps = Math.abs(Math.log(Math.max(l0, 1) / Math.max(l1, 1)));
    if (steps > 2) { f.log = [Math.log(l0), Math.log(l1)]; f.dur = seconds + 0.5 * steps; }
  }

  home() {
    if (this.mode !== 'orbit') this.setMode('orbit');
    this.flyTo(new THREE.Vector3(-1900, this.fieldElev + 1300, 2600), new THREE.Vector3(0, this.fieldElev, 0));
  }

  top() {
    if (this.mode !== 'orbit') this.setMode('orbit');
    this.flyTo(new THREE.Vector3(0, this.fieldElev + 6500, 60), new THREE.Vector3(0, this.fieldElev, 0));
  }

  update(dt) {
    const cam = this.camera;
    const ac = this.traffic.selectedAc;
    if ((this.mode === 'follow' || this.mode === 'cockpit') && !ac) this.setMode('orbit');

    if (this.mode === 'orbit' || this.mode === 'follow') {
      if (this.mode === 'follow') {
        const delta = ac.pos.clone().sub(this.lastTarget);
        this.lastTarget.copy(ac.pos);
        // Stay behind the tail: when the aircraft turns, the camera swings round with it, keeping
        // whatever angle the user has dragged it to.
        const turn = angleDiff(this.lastHdg ?? ac.hdg, ac.hdg);
        this.lastHdg = ac.hdg;
        if (this.fly) { this.fly.p1.add(delta); this.fly.t1.copy(ac.pos); } else {
          cam.position.add(delta);
          this.controls.target.copy(ac.pos);
          if (turn && Math.abs(turn) < 0.5) {
            const ox = cam.position.x - ac.pos.x, oz = cam.position.z - ac.pos.z, c = Math.cos(turn), s = Math.sin(turn);
            cam.position.x = ac.pos.x + ox * c - oz * s;
            cam.position.z = ac.pos.z + ox * s + oz * c;
          }
        }
      }
      if (this.fly) {
        const f = this.fly;
        f.t = Math.min(1, f.t + dt / f.dur);
        const e = f.t * f.t * (3 - 2 * f.t);
        this.controls.target.lerpVectors(f.t0, f.t1, e);
        if (f.log) {
          const a = f.p0.clone().sub(f.t0).normalize(), b = f.p1.clone().sub(f.t1).normalize();
          cam.position.copy(a.lerp(b, e).normalize()).multiplyScalar(Math.exp(f.log[0] + (f.log[1] - f.log[0]) * e)).add(this.controls.target);
        } else cam.position.lerpVectors(f.p0, f.p1, e);
        if (f.t >= 1) this.fly = null;
      }
      this.controls.update();
      const floor = this.terrain.heightAt(cam.position.x, cam.position.z) + 2.5;
      if (cam.position.y < floor) cam.position.y = floor;
    } else if (this.mode === 'tower') {
      const t = this.tower;
      cam.position.set(t.x, t.y, t.z);
      if (ac && this.look.tracking) {
        const dx = ac.pos.x - t.x, dy = ac.pos.y - t.y, dz = ac.pos.z - t.z;
        const yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(dy, Math.hypot(dx, dz));
        const k = 1 - Math.exp(-dt / 0.25);
        let d = (yaw - this.look.yaw) % (2 * Math.PI);
        if (d > Math.PI) d -= 2 * Math.PI;
        if (d < -Math.PI) d += 2 * Math.PI;
        this.look.yaw += d * k;
        this.look.pitch += (pitch - this.look.pitch) * k;
      }
      cam.rotation.set(this.look.pitch, this.look.yaw, 0, 'YXZ');
    } else if (this.mode === 'cockpit') {
      const m = ac.model;
      const q = ac.obj.quaternion;
      const off = new THREE.Vector3(0, m.R * 0.45, -m.len * 0.5 + m.R * 2.4).multiplyScalar(ac.scale).applyQuaternion(q);
      cam.position.copy(ac.pos).add(off);
      const look = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.cockpit.pitch, this.cockpit.yaw, 0, 'YXZ'));
      cam.quaternion.copy(q).multiply(look);
    }
    // The clip planes follow the camera out, so depth stays precise from the apron to orbit.
    const d = cam.position.length();
    const orbit = this.mode === 'orbit' || this.mode === 'follow';
    const near = orbit ? Math.max(2, (cam.position.distanceTo(this.controls.target) - 50000) * 0.01) : 2;
    const far = Math.max(900000, d + 1.3 * Math.sqrt(d * d + 2 * EARTH_R * d));
    if (Math.abs(near - cam.near) > cam.near * 0.02 || Math.abs(far - cam.far) > cam.far * 0.02) {
      cam.near = near; cam.far = far;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
  }
}
