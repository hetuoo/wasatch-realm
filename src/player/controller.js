import * as THREE from 'three';
import { clamp } from '../util/noise.js';

// Third-person controller: WASD relative to the camera, mouse orbit, sprint (stamina),
// jump, swim, attack. The camera is a rigid boom — only its LENGTH is smoothed — so
// it can never fall behind the player and jitter.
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
    this.yaw = Math.PI; this.pitch = 0.32; this.distTarget = 7.5;
    this.boom = 7.5;            // current (collision-shortened) boom length
    this.focusY = 0;            // smoothed camera focus height
    this.grounded = true; this.swimming = false; this.sprint = false;
    this.airTime = 0;
    this.keys = new Set();
    this.locked = false;
    this.enabled = true;
    this.coyote = 0;
    this.stamina = 1;
    this.exhausted = false;
    this.sens = 1;
    try { this.sens = parseFloat(localStorage.getItem('wasatch-sens')) || 1; } catch {}
    this._head = new THREE.Vector3(); this._cam = new THREE.Vector3();

    addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      this.keys.add(e.code);
      if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === dom; });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      // Chromium on Linux occasionally reports huge bogus deltas under pointer lock
      const mx = clamp(e.movementX, -120, 120), my = clamp(e.movementY, -120, 120);
      this.yaw -= mx * 0.0024 * this.sens;
      this.pitch = clamp(this.pitch + my * 0.0022 * this.sens, -0.55, 1.35);
    });
    dom.addEventListener('mousedown', (e) => {
      if (this.locked && e.button === 0) this.onAttack?.();
      if (this.locked && e.button === 2) this.dodge();     // right mouse: dodge roll
    });
    // X (and B on a controller): dodge roll
    addEventListener('keydown', (e) => { if (e.code === 'KeyX' && !e.repeat && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) this.dodge(); });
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
    // scroll: in and out; all the way in = first person (anywhere: walking, on a couch, in bed). In first person,
    // scrolling in zooms; scrolling back out (past the widest view) goes back behind your character.
    dom.addEventListener('wheel', (e) => {
      const out = e.deltaY > 0;
      if (this.fp) {
        if (out && (this.fpFov || 70) >= 74) { this.setFirstPerson(false); this.distTarget = 2.6; return; }
        this.fpFov = clamp((this.fpFov || 70) * (out ? 1.07 : 0.93), 22, 75); return;
      }
      if (!out && this.distTarget <= 2.62 && !this.g?.garage?.driving) { this.setFirstPerson(true, 'scroll'); return; }
      this.distTarget = clamp(this.distTarget * (out ? 1.12 : 0.89), 2.5, 28);
    }, { passive: true });
  }

  lock() {
    if (this.touch) return;
    if (this.g?.wantsMouse?.()) return;   // something on screen needs the mouse (main.js g.wantsMouse)
    try {
      const p = this.dom.requestPointerLock?.({ unadjustedMovement: true });
      // refused (no raw mouse here, or the browser's short cool-down right after letting go): plain, then once more later
      if (p && p.catch) p.catch(() => { try { this.dom.requestPointerLock?.()?.catch?.(() => setTimeout(() => { if (!document.pointerLockElement && !this.g?.wantsMouse?.()) this.dom.requestPointerLock?.()?.catch?.(() => {}); }, 1100)); } catch {} });
    } catch { this.dom.requestPointerLock?.(); }
  }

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
      if (!b) return;
      b.addEventListener('touchstart', (e) => { e.preventDefault(); this.keys.add(code); dispatchEvent(new KeyboardEvent('keydown', { code })); });
      b.addEventListener('touchend', (e) => { e.preventDefault(); this.keys.delete(code); });
    };
    hold('tb-jump', 'Space'); hold('tb-act', 'KeyE'); hold('tb-map', 'KeyM'); hold('tb-atk', 'KeyF'); hold('tb-dodge', 'KeyX'); hold('tb-pack', 'KeyI'); hold('tb-study', 'KeyQ');
  }

  // sit down on a seat (a chair, a couch) and stay there until you move or jump. lift: the seat's height
  sitAt(x, z, yaw, lift = 0, y, opt = {}) {
    this.teleport(x, z);
    this.seat = { x, z, y: y ?? this.pos.y, yaw, lift, kind: opt.kind || 'couch' };
    this.facing = yaw; this.vel.set(0, 0, 0);
    this.char.emote('sit', { hold: true, lift, recline: opt.recline, arms: opt.arms, legs: opt.legs });
  }
  standUp() {
    if (!this.seat) return;
    if (this.fp && !this.fpScroll) this.setFirstPerson(false);
    this.seat = null;
    this.char.emoteHold = false; this.char.emoteT = Math.min(this.char.emoteT, 0.25);
    this.onStand?.();
  }

  teleport(x, z) {
    this.seat = null;
    if (this.room && !this.room.contains(x, z)) this.room.leave();   // fast travel etc. from inside a house
    this.pos.set(x, this.groundAt(x, z), z);
    this.facing = this.yaw;
    this.vel.set(0, 0, 0);
    this.focusY = this.pos.y + 1.75;
  }

  groundAt(x, z, y) {
    if (this.room) return this.room.floorY;   // indoors (world/interiors.js)
    return Math.max(this.t.heightAt(x, z), this.col.platformHeight(x, z, y));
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
    if (this.padMove && this.enabled) { ix = this.padMove.x; iz = -this.padMove.y; analog = Math.min(this.padMove.mag, 1); }   // controller stick
    const moving = ix !== 0 || iz !== 0;
    this.wantsMove = moving;
    // seated: stay put (no sliding off, no pushing out of the couch) until you move or jump
    if (this.seat) {
      if ((moving || k.has('Space')) && this.enabled) this.standUp();
      else {
        const S = this.seat;
        this.pos.set(S.x, S.y, S.z); this.vel.set(0, 0, 0); this.facing = S.yaw; this.grounded = true;
        this.char.root.position.copy(this.pos); this.char.root.rotation.y = this.facing;
        this.char.update(dt, { speed: 0, grounded: true, swimming: false, vy: 0, sprint: false });
        this.updateCamera(dt, 0);
        return;
      }
    }
    // camera-relative direction
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const rx = -fz, rz = fx; // screen-right vector
    let dx = fx * iz + rx * ix, dz = fz * iz + rz * ix;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len; dz /= len;

    // water
    const R = this.room;
    const waterY = R ? -Infinity : this.t.waterLevelAt(this.pos.x, this.pos.z);
    const ground = this.groundAt(this.pos.x, this.pos.z);
    this.swimming = waterY - ground > 1.25 && this.pos.y < waterY - 0.6;

    // sprint with stamina (regenerates when not sprinting; exhausted until 30%)
    const wantSprint = (k.has('ShiftLeft') || k.has('ShiftRight') || (this.touchMove && this.touchMove.mag > 1.15)) && moving && !this.swimming;
    if (this.exhausted && this.stamina > 0.3) this.exhausted = false;
    this.sprint = wantSprint && !this.exhausted && this.stamina > 0;
    if (this.sprint && this.grounded) this.stamina = Math.max(0, this.stamina - dt / 9);
    else this.stamina = Math.min(1, this.stamina + dt / (moving ? 7 : 4));
    if (this.stamina <= 0) this.exhausted = true;

    const walk = k.has('ControlLeft');
    let speed = (this.swimming ? 4.2 : this.sprint ? 15 : walk ? 3.2 : 8.5) * (this.sprint ? 1 : Math.max(analog, 0.35));
    if (this.slowed) speed *= 0.6;
    if (this.gear?.speed > 1 && !this.swimming) speed *= this.gear.speed;   // sparkle boots and friends (game/style.js)
    // slope: slow going uphill, a bit faster downhill (sampled smoothly over 2 units)
    if (this.grounded && moving && !this.swimming && !R) {
      const ahead = this.t.heightAt(this.pos.x + dx * 2, this.pos.z + dz * 2) - this.t.heightAt(this.pos.x, this.pos.z);
      const grade = ahead / 2;
      if (grade > 0) speed *= clamp(1.15 - grade * 0.55, 0.3, 1);
      else speed *= clamp(1 - grade * 0.15, 1, 1.2);
    }
    if (busy && moving) this.onCancelAction?.();
    const targetVx = moving ? dx * speed : 0, targetVz = moving ? dz * speed : 0;
    const accel = this.grounded || this.swimming ? 12 : 3;
    const a = 1 - Math.exp(-accel * dt);
    this.vel.x += (targetVx - this.vel.x) * a;
    this.vel.z += (targetVz - this.vel.z) * a;
    // dodge roll: a quick burst along the chosen direction; untouchable while it lasts (game/creatures.js Combat)
    this.dodgeCool = Math.max(0, (this.dodgeCool || 0) - dt);
    if (this.dodgeT > 0) {
      if (!this.dodgeDir) this.dodgeDir = moving ? { x: dx, z: dz } : { x: -Math.sin(this.facing), z: -Math.cos(this.facing) };
      const k = this.dodgeT / 0.36;
      this.vel.x = this.dodgeDir.x * (9 + 13 * k); this.vel.z = this.dodgeDir.z * (9 + 13 * k);
      this.dodgeT = Math.max(0, this.dodgeT - dt);
      this.char.dodge = 1 - k;
      if (this.dodgeT === 0) { this.dodgeDir = null; this.char.dodge = 0; }
    }

    // jump / gravity
    this.coyote -= dt;
    if (this.grounded) this.coyote = 0.12;
    if (k.has('Space') && this.coyote > 0 && !this.swimming && this.enabled) {
      this.vel.y = 9.5 * Math.sqrt(this.gear?.jump || 1); this.grounded = false; this.coyote = 0; this.jumped = true;
    }
    // wings: hold jump while falling and you float down
    const glide = this.gear?.glide || 0;
    this.gliding = !!(glide && !this.grounded && !this.swimming && k.has('Space') && this.vel.y < 0);
    if (this.swimming) {
      const target = waterY - 1.05;
      this.vel.y = (target - this.pos.y) * 4;
      if (k.has('Space')) this.vel.y = 3;
    } else {
      this.vel.y -= 26 * dt;
      if (this.gliding) this.vel.y = Math.max(this.vel.y, -[0, 4, 3, 2.2, 1.5][Math.min(glide, 4)]);
    }
    const prevX = this.pos.x, prevZ = this.pos.z;
    this.pos.addScaledVector(this.vel, dt);

    // world bounds
    this.pos.x = clamp(this.pos.x, -this.t.W / 2 + 4, this.t.W / 2 - 4);
    this.pos.z = clamp(this.pos.z, -this.t.D / 2 + 4, this.t.D / 2 - 4);
    // obstacles (indoors: the room's walls and furniture)
    if (R) R.resolve(this.pos, 0.38); else this.col.resolve(this.pos, 0.42, -Infinity, 0, this.pos.y);

    const g = this.groundAt(this.pos.x, this.pos.z, this.pos.y), plat = R ? null : this.col.hit;
    const step = Math.hypot(this.pos.x - prevX, this.pos.z - prevZ);
    if (this.pos.y <= g) {
      // steep cliffs: slide back down
      const n = this.t.normalAt(this.pos.x, this.pos.z);
      if (!R && n.y < 0.5 && this.col.platformHeight(this.pos.x, this.pos.z) === -Infinity) {
        this.vel.x += n.x * 30 * dt; this.vel.z += n.z * 30 * dt;
      }
      this.pos.y = g;
      if (this.vel.y < 0) this.vel.y = 0;
      this.grounded = true; this.jumped = false;
      if (plat?.bounce && g > this.t.heightAt(this.pos.x, this.pos.z)) {   // a trampoline: boing (higher if you jump)
        this.vel.y = plat.bounce * (k.has('Space') ? 1.4 : 1); this.grounded = false; this.jumped = true; this.coyote = 0;
      }
    } else if (!this.jumped && this.grounded && this.vel.y <= 0 && this.pos.y - g < 0.35 + step * 1.6) {
      // stick to the ground when running downhill instead of hopping off every facet
      this.pos.y = g; this.vel.y = 0;
    } else if (!this.swimming) {
      this.grounded = false;
    }
    if (this.swimming) { this.grounded = false; this.jumped = false; }
    this.airTime = this.grounded || this.swimming ? 0 : this.airTime + dt;

    // face movement direction
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (hs > 0.6 && !busy && !this.lockFacing) {
      const target = Math.atan2(this.vel.x, this.vel.z);
      let d = target - this.facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.facing += d * (1 - Math.exp(-dt * 14));
    }
    this.char.root.position.copy(this.pos);
    this.char.root.rotation.y = this.facing;
    // only show the "in the air" pose after a short real fall, so bumps don't flicker the animation
    this.char.update(dt, {
      speed: hs, grounded: this.grounded || (this.airTime < 0.18 && !this.jumped), swimming: this.swimming,
      vy: this.vel.y, sprint: this.sprint,
    });

    this.updateCamera(dt, hs);
  }

  faceToward(x, z) { this.facing = Math.atan2(x - this.pos.x, z - this.pos.z); }

  // first person (sitting on a couch, a beanbag, in bed): look out of your own eyes; scroll zooms
  // src 'scroll': you scrolled all the way in (stays until you scroll out); otherwise it's for a seat (ends when you get up)
  setFirstPerson(on, src = 'seat') {
    this.fp = !!on && (!!this.seat || src === 'scroll'); this.fpScroll = this.fp && src === 'scroll';
    this.fpFov = this.seat ? 62 : 72;
    if (this.char) this.char.root.visible = !this.fp;
    if (this.fp && this.seat && !this.fpScroll) { this.yaw = this.seat.yaw; this.pitch = -0.04; }   // look the way the seat faces (at the TV)
    if (this.fp) this.pitch = Math.max(-0.6, Math.min(0.6, this.pitch * 0.4));
  }
  updateCamera(dt, hs) {
    if (this.fp && !this.seat && !this.fpScroll) this.setFirstPerson(false);
    if (this.fp && this.char?.root.visible) this.char.root.visible = false;   // (a rebuilt character comes back visible)
    const fov = this.fp ? this.fpFov : 60 + (this.fovAdd ?? (this.sprint && hs > 10 ? 7 : 0));
    if (this.fp) {
      if (Math.abs(this.cam.fov - fov) > 0.01) { this.cam.fov += (fov - this.cam.fov) * (1 - Math.exp(-dt * 10)); this.cam.updateProjectionMatrix(); }
      this.char.head.getWorldPosition(this._head);
      const cp = Math.cos(this.pitch), fx = Math.sin(this.yaw) * cp, fy = -Math.sin(this.pitch), fz = Math.cos(this.yaw) * cp;
      this._head.x += fx * 0.18; this._head.z += fz * 0.18; this._head.y += 0.05;   // just in front of the face
      this.cam.position.copy(this._head);
      this._cam.set(this._head.x + fx, this._head.y + fy, this._head.z + fz);
      this.cam.lookAt(this._cam);
      return;
    }
    if (Math.abs(this.cam.fov - fov) > 0.01) {
      this.cam.fov += (fov - this.cam.fov) * (1 - Math.exp(-dt * 5));
      this.cam.updateProjectionMatrix();
    }
    // focus point: follow x/z exactly, smooth only the height so terrain facets don't bob the view
    const fy = this.pos.y + (this.focusH || 1.75);
    if (Math.abs(fy - this.focusY) > 4) this.focusY = fy;
    else this.focusY += (fy - this.focusY) * (1 - Math.exp(-dt * 14));
    const head = this._head.set(this.pos.x, this.focusY, this.pos.z);
    const shoulder = Math.min(this.distTarget * 0.06, 0.7);
    head.x += -Math.cos(this.yaw) * shoulder;
    head.z += Math.sin(this.yaw) * shoulder;
    const cp = Math.cos(this.pitch);
    const dirX = -Math.sin(this.yaw) * cp, dirY = Math.sin(this.pitch), dirZ = -Math.cos(this.yaw) * cp;
    // Buildings shorten the boom; hills LIFT the camera instead (terrain is smooth, so the
    // lift is smooth too — shortening for hills made the camera pump on steep slopes).
    let allowed = this.distTarget;
    const N = 16;
    for (let i = 1; i <= N; i++) {
      const d = (i / N) * this.distTarget;
      if (d < (this.room ? 0.6 : 1.2)) continue;
      const px = head.x + dirX * d, py = head.y + dirY * d, pz = head.z + dirZ * d;
      if (this.room ? this.room.blocks(px, py, pz) : this.col.blocks(px, py, pz, this.t.heightAt(px, pz))) { allowed = Math.max(d - this.distTarget / N, this.room ? 0.6 : 1.2); break; }
    }
    const kIn = 1 - Math.exp(-dt * 22), kOut = 1 - Math.exp(-dt * 4);
    this.boom += (allowed - this.boom) * (allowed < this.boom ? kIn : kOut);
    const ex = head.x + dirX * this.boom, ey = head.y + dirY * this.boom, ez = head.z + dirZ * this.boom;
    // how much must the camera end rise so the whole sight line clears the ground?
    let lift = 0;
    if (!this.room) for (let i = 1; i <= N; i++) {
      const f = i / N;
      const px = head.x + (ex - head.x) * f, pz = head.z + (ez - head.z) * f;
      const need = this.t.heightAt(px, pz) + 0.7 - (head.y + (ey - head.y) * f);
      if (need > 0) lift = Math.max(lift, need / f);
    }
    lift = Math.min(lift, 14);
    this.lift = (this.lift || 0) + (lift - (this.lift || 0)) * (lift > (this.lift || 0) ? kIn : kOut);
    const c = this._cam.set(ex, ey + this.lift, ez);
    const minY = this.room ? this.room.floorY + 0.3 : this.t.heightAt(c.x, c.z) + 0.5;
    if (c.y < minY) c.y = minY;
    if (this.room && c.y > this.room.ceiling) c.y = this.room.ceiling;   // indoors: stay under the ceiling
    // screen shake (boss slams, big hits)
    if (this.shake > 0.01) {
      const s = this.shake;
      c.x += (Math.random() - 0.5) * s; c.y += (Math.random() - 0.5) * s; c.z += (Math.random() - 0.5) * s;
      this.shake *= Math.exp(-dt * 6);
    } else this.shake = 0;
    this.cam.position.copy(c);
    this.cam.lookAt(head);
  }
  dodge() {
    if (!this.enabled || this.dodgeT > 0 || this.dodgeCool > 0 || this.swimming || this.room || this.stamina < 0.12) return;
    this.dodgeT = 0.36; this.dodgeCool = 0.75; this.dodgeDir = null;
    this.stamina = Math.max(0, this.stamina - 0.12);
    this.onDodge?.();
  }
}
