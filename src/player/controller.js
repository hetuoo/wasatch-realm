import * as THREE from 'three';
import { clamp } from '../util/noise.js';

// Third-person controller: WASD relative to the camera, mouse orbit, sprint, jump, swim.
export class Controller {
  constructor(character, camera, terrain, colliders, dom) {
    this.char = character;
    this.cam = camera;
    this.t = terrain;
    this.col = colliders;
    this.dom = dom;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.facing = 0;
    this.yaw = Math.PI; this.pitch = 0.32; this.dist = 7.5; this.distTarget = 7.5;
    this.grounded = true; this.swimming = false; this.sprint = false;
    this.keys = new Set();
    this.locked = false;
    this.camPos = new THREE.Vector3();
    this.enabled = true;
    this.coyote = 0;
    this.stamina = 1;
    this.fallStart = 0;

    addEventListener('keydown', (e) => {
      if (e.target && e.target.tagName === 'INPUT') return;
      this.keys.add(e.code);
      if (e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === dom; });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.yaw -= e.movementX * 0.0024;
      this.pitch = clamp(this.pitch + e.movementY * 0.0022, -0.55, 1.35);
    });
    // drag-to-look fallback when pointer lock isn't available
    let drag = null;
    dom.addEventListener('mousedown', (e) => { if (!this.locked && e.button === 2) drag = { x: e.clientX, y: e.clientY }; });
    addEventListener('mouseup', () => (drag = null));
    addEventListener('mousemove', (e) => {
      if (!drag || this.locked) return;
      this.yaw -= (e.clientX - drag.x) * 0.005; this.pitch = clamp(this.pitch + (e.clientY - drag.y) * 0.004, -0.55, 1.35);
      drag = { x: e.clientX, y: e.clientY };
    });
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    dom.addEventListener('wheel', (e) => { this.distTarget = clamp(this.distTarget * (e.deltaY > 0 ? 1.12 : 0.89), 2.5, 28); }, { passive: true });
  }

  lock() { if (!this.touch) this.dom.requestPointerLock?.(); }

  // Virtual joystick (left half of the screen) + drag-to-look (right half)
  enableTouch() {
    this.touch = true;
    document.body.classList.add('touch');
    const stick = document.getElementById('stick'), knob = document.getElementById('knob');
    let moveId = null, lookId = null, origin = null, last = null;
    this.dom.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.45 && moveId === null) {
          moveId = t.identifier; origin = { x: t.clientX, y: t.clientY };
          stick.style.left = t.clientX - 65 + 'px'; stick.style.top = t.clientY - 65 + 'px'; stick.style.bottom = 'auto';
          stick.classList.add('on');
        } else if (lookId === null) { lookId = t.identifier; last = { x: t.clientX, y: t.clientY }; }
      }
      e.preventDefault();
    }, { passive: false });
    this.dom.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === moveId) {
          let dx = (t.clientX - origin.x) / 55, dy = (t.clientY - origin.y) / 55;
          const m = Math.hypot(dx, dy);
          if (m > 1.25) { dx *= 1.25 / m; dy *= 1.25 / m; }
          this.touchMove = { x: dx, y: dy, mag: Math.min(m, 1.25) };
          knob.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
        } else if (t.identifier === lookId) {
          this.yaw -= (t.clientX - last.x) * 0.006;
          this.pitch = clamp(this.pitch + (t.clientY - last.y) * 0.005, -0.55, 1.35);
          last = { x: t.clientX, y: t.clientY };
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === moveId) { moveId = null; this.touchMove = null; knob.style.transform = ''; stick.classList.remove('on'); }
        if (t.identifier === lookId) lookId = null;
      }
    };
    this.dom.addEventListener('touchend', end);
    this.dom.addEventListener('touchcancel', end);
    const hold = (id, code) => {
      const b = document.getElementById(id);
      b.addEventListener('touchstart', (e) => { e.preventDefault(); this.keys.add(code); dispatchEvent(new KeyboardEvent('keydown', { code })); });
      b.addEventListener('touchend', (e) => { e.preventDefault(); this.keys.delete(code); });
    };
    hold('tb-jump', 'Space'); hold('tb-act', 'KeyE'); hold('tb-map', 'KeyM');
  }

  teleport(x, z) {
    this.pos.set(x, this.groundAt(x, z), z);
    this.facing = this.yaw;
    this.vel.set(0, 0, 0);
    this.camPos.copy(this.pos).add(new THREE.Vector3(0, 4, 8));
  }

  groundAt(x, z) {
    return Math.max(this.t.heightAt(x, z), this.col.platformHeight(x, z));
  }

  update(dt) {
    const k = this.keys;
    const busy = !!this.char.action;
    let ix = 0, iz = 0;
    if (this.enabled) {
      if (k.has('KeyW') || k.has('ArrowUp')) iz += 1;
      if (k.has('KeyS') || k.has('ArrowDown')) iz -= 1;
      if (k.has('KeyA') || k.has('ArrowLeft')) ix -= 1;
      if (k.has('KeyD') || k.has('ArrowRight')) ix += 1;
    }
    let analog = 1;
    if (this.touchMove && this.enabled && this.touchMove.mag > 0.15) {
      ix = this.touchMove.x; iz = -this.touchMove.y; analog = Math.min(this.touchMove.mag, 1);
    }
    const moving = ix !== 0 || iz !== 0;
    this.wantsMove = moving;
    // camera-relative direction
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const rx = -fz, rz = fx; // screen-right vector
    let dx = fx * iz + rx * ix, dz = fz * iz + rz * ix;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len; dz /= len;

    // water
    const waterY = this.t.waterLevelAt(this.pos.x, this.pos.z);
    const ground = this.groundAt(this.pos.x, this.pos.z);
    this.swimming = waterY - ground > 1.25 && this.pos.y < waterY - 0.6;

    this.sprint = (k.has('ShiftLeft') || k.has('ShiftRight') || (this.touchMove && this.touchMove.mag > 1.15)) && moving && !this.swimming;
    const walk = k.has('ControlLeft') || k.has('KeyX');
    let speed = (this.swimming ? 4.2 : this.sprint ? 15 : walk ? 3.2 : 8.5) * (this.sprint ? 1 : Math.max(analog, 0.35));
    // slope: slow going uphill, faster downhill
    if (this.grounded && moving && !this.swimming) {
      const ahead = this.t.heightAt(this.pos.x + dx * 1.2, this.pos.z + dz * 1.2) - ground;
      const grade = ahead / 1.2;
      if (grade > 0) speed *= clamp(1.15 - grade * 0.55, 0.3, 1);
      else speed *= clamp(1 - grade * 0.15, 1, 1.2);
    }
    if (busy && moving) this.onCancelAction?.();
    const targetVx = moving ? dx * speed : 0, targetVz = moving ? dz * speed : 0;
    const accel = this.grounded || this.swimming ? 12 : 3;
    const a = 1 - Math.exp(-accel * dt);
    this.vel.x += (targetVx - this.vel.x) * a;
    this.vel.z += (targetVz - this.vel.z) * a;

    // jump / gravity
    this.coyote -= dt;
    if (this.grounded) this.coyote = 0.12;
    if (k.has('Space') && this.coyote > 0 && !this.swimming && this.enabled) {
      this.vel.y = 9.5; this.grounded = false; this.coyote = 0;
    }
    if (this.swimming) {
      const target = waterY - 1.05;
      this.vel.y = (target - this.pos.y) * 4;
      if (k.has('Space')) this.vel.y = 3;
    } else {
      this.vel.y -= 26 * dt;
    }
    this.pos.addScaledVector(this.vel, dt);

    // world bounds
    this.pos.x = clamp(this.pos.x, -this.t.W / 2 + 4, this.t.W / 2 - 4);
    this.pos.z = clamp(this.pos.z, -this.t.D / 2 + 4, this.t.D / 2 - 4);
    // obstacles
    this.col.resolve(this.pos, 0.42);

    const g = this.groundAt(this.pos.x, this.pos.z);
    if (this.pos.y <= g) {
      // steep cliffs: slide back down
      const n = this.t.normalAt(this.pos.x, this.pos.z);
      if (n.y < 0.5 && this.col.platformHeight(this.pos.x, this.pos.z) === -Infinity) {
        this.vel.x += n.x * 30 * dt; this.vel.z += n.z * 30 * dt;
      }
      this.pos.y = g;
      if (this.vel.y < 0) this.vel.y = 0;
      this.grounded = true;
    } else if (this.pos.y - g < 0.35 && this.vel.y <= 0 && this.grounded) {
      this.pos.y = g; // stick to slopes when walking downhill
    } else if (!this.swimming) {
      this.grounded = false;
    }
    if (this.swimming) this.grounded = false;

    // face movement direction
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (hs > 0.6 && !busy) {
      const target = Math.atan2(this.vel.x, this.vel.z);
      let d = target - this.facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.facing += d * (1 - Math.exp(-dt * 14));
    }
    this.char.root.position.copy(this.pos);
    this.char.root.rotation.y = this.facing;
    this.char.update(dt, { speed: hs, grounded: this.grounded, swimming: this.swimming, vy: this.vel.y, sprint: this.sprint });

    this.updateCamera(dt, hs);
  }

  faceToward(x, z) { this.facing = Math.atan2(x - this.pos.x, z - this.pos.z); }

  updateCamera(dt, hs) {
    this.dist += (this.distTarget - this.dist) * (1 - Math.exp(-dt * 8));
    const fov = 60 + (this.sprint && hs > 10 ? 8 : 0);
    this.cam.fov += (fov - this.cam.fov) * (1 - Math.exp(-dt * 5));
    this.cam.updateProjectionMatrix();
    const head = new THREE.Vector3(this.pos.x, this.pos.y + 1.75, this.pos.z);
    // over-the-shoulder offset to the right
    const shoulder = Math.min(this.dist * 0.06, 0.7);
    head.x += -Math.cos(this.yaw) * shoulder;
    head.z += Math.sin(this.yaw) * shoulder;
    const cp = Math.cos(this.pitch);
    const want = new THREE.Vector3(
      head.x - Math.sin(this.yaw) * cp * this.dist,
      head.y + Math.sin(this.pitch) * this.dist,
      head.z - Math.cos(this.yaw) * cp * this.dist
    );
    // keep the camera out of hills: march along the boom
    let lo = 0;
    for (let i = 1; i <= 12; i++) {
      const f = i / 12;
      const px = head.x + (want.x - head.x) * f, pz = head.z + (want.z - head.z) * f, py = head.y + (want.y - head.y) * f;
      const gy = this.t.heightAt(px, pz);
      if (py < gy + 0.6 || (f > 0.12 && this.col.blocks(px, py, pz, gy))) break;
      lo = f;
    }
    if (lo < 1) want.lerpVectors(head, want, Math.max(lo, 0.15));
    const minY = this.t.heightAt(want.x, want.z) + 0.6;
    if (want.y < minY) want.y = minY;
    // snap in instantly when blocked, ease back out
    const wantD = want.distanceTo(head), curD = this.camPos.distanceTo(head);
    if (wantD < curD - 0.2) this.camPos.copy(want);
    else this.camPos.lerp(want, 1 - Math.exp(-dt * 10));
    this.cam.position.copy(this.camPos);
    this.cam.lookAt(head);
  }
}
