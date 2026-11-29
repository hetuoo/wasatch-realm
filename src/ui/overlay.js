import * as THREE from 'three';

// DOM elements pinned to 3D positions: name tags, quest markers, health bars, hit splats, waypoint.
export class Overlay {
  constructor(game) {
    this.g = game;
    this.root = document.getElementById('overlay');
    this.pool = new Map();
    this.splats = [];
    this.v = new THREE.Vector3();
    this.way = document.createElement('div');
    this.way.className = 'waypoint';
    this.root.appendChild(this.way);
  }

  project(x, y, z) {
    const v = this.v.set(x, y, z).project(this.g.camera);
    if (v.z > 1) return null;
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, behind: v.z > 1 };
  }

  el(key, cls) {
    let e = this.pool.get(key);
    if (!e) { e = document.createElement('div'); e.className = cls; this.root.appendChild(e); this.pool.set(key, e); e._html = ''; }
    e._used = true;
    return e;
  }
  set(e, html) { if (e._html !== html) { e._html = html; e.innerHTML = html; } }

  hitsplat(x, y, z, n, who) {
    const e = document.createElement('div');
    e.className = `splat ${who} ${n === 0 ? 'miss' : ''}`;
    e.textContent = n === 0 ? '0' : n;
    this.root.appendChild(e);
    this.splats.push({ e, x: x + (Math.random() - 0.5) * 0.6, y, z, t: 0 });
  }

  update(dt) {
    const g = this.g, p = g.controller.pos;
    for (const e of this.pool.values()) e._used = false;

    // NPC name tags + quest markers
    for (const n of g.npcs.list) {
      if (!n.char.root.visible) continue;
      const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z);
      const mk = n.def.named ? g.quests.marker(n.def.id) : null;
      if (d > (mk ? 70 : 22)) continue;
      const s = this.project(n.pos.x, n.pos.y + 2.55, n.pos.z);
      if (!s) continue;
      const e = this.el('npc' + n.def.id, 'tag');
      const icon = mk === 'ready' ? '<i class="mk ready">?</i>' : mk === 'new' ? '<i class="mk new">!</i>' : mk === 'main' ? '<i class="mk main">★</i>' : mk === 'busy' ? '<i class="mk busy">?</i>' : '';
      const role = n.def.role === 'merchant' || n.def.role === 'fisher' ? ' 🛒' : n.def.role === 'banker' ? ' 🏦' : '';
      this.set(e, `${icon}${d < 22 ? `<span class="nm ${n.def.named ? 'named' : ''}">${n.def.name}${role}</span>` : ''}`);
      e.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -100%)`;
      e.style.opacity = d > 18 && !mk ? 0.6 : 1;
    }

    // creature labels + HP
    for (const c of g.creatures.list) {
      if (!c.alive || !c.root.visible || c.def.ai) continue;   // bosses with a fight have the big boss bar instead
      const d = Math.hypot(c.pos.x - p.x, c.pos.z - p.z);
      const show = d < 16 || (c.hp < c.maxHp && d < 45) || (c.def.boss && d < 60);
      if (!show) continue;
      const s = this.project(c.pos.x, c.pos.y + c.height + 0.5, c.pos.z);
      if (!s) continue;
      const e = this.el('cr' + c.id, 'tag creature');
      const lvlDiff = c.def.lvl - g.player.skills.combatLevel;
      const col = lvlDiff > 8 ? 'red' : lvlDiff > 2 ? 'orange' : lvlDiff < -8 ? 'grey' : 'yellow';
      const pct = Math.max(0, c.hp / c.maxHp) * 100;
      this.set(e, `<span class="nm ${col}">${c.def.name} <small>(lvl ${c.def.lvl})</small></span>${c.hp < c.maxHp || c.def.boss ? `<div class="hp ${c.def.boss ? 'boss' : ''}"><i style="width:${pct}%"></i></div>` : ''}`);
      e.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -100%)`;
    }

    for (const [k, e] of this.pool) if (!e._used) { e.remove(); this.pool.delete(k); }

    // hit splats float up and fade
    this.splats = this.splats.filter((sp) => {
      sp.t += dt;
      if (sp.t > 1.1) { sp.e.remove(); return false; }
      const s = this.project(sp.x, sp.y + sp.t * 1.2, sp.z);
      if (!s) { sp.e.style.display = 'none'; return true; }
      sp.e.style.display = '';
      sp.e.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%) scale(${1 + Math.max(0, 0.25 - sp.t) * 2})`;
      sp.e.style.opacity = Math.min(1, (1.1 - sp.t) * 3);
      return true;
    });

    // objective waypoint (clamped to the screen edge when off-screen)
    const obj = g.quests.objective();
    if (obj && obj.pos && !g.dead) {
      const dist = Math.hypot(obj.pos.x - p.x, obj.pos.z - p.z);
      const y = (obj.pos.y ?? g.terrain.heightAt(obj.pos.x, obj.pos.z)) + 3;
      const v = this.v.set(obj.pos.x, y, obj.pos.z).project(g.camera);
      let sx = (v.x * 0.5 + 0.5) * innerWidth, sy = (-v.y * 0.5 + 0.5) * innerHeight;
      const behind = v.z > 1;
      if (behind) { sx = innerWidth - sx; sy = innerHeight - 40; }
      const m = 50;
      const clamped = behind || sx < m || sx > innerWidth - m || sy < m || sy > innerHeight - m;
      sx = Math.max(m, Math.min(innerWidth - m, sx)); sy = Math.max(m, Math.min(innerHeight - m, sy));
      this.way.style.display = dist < 4 ? 'none' : 'block';
      this.way.className = `waypoint ${obj.main ? 'main' : ''} ${clamped ? 'edge' : ''}`;
      const meters = dist * 40;
      const txt = meters > 1000 ? (meters / 1609).toFixed(1) + ' mi' : Math.round(meters * 3.28) + ' ft';
      if (this.way._t !== txt) { this.way._t = txt; this.way.innerHTML = `<i>◆</i><span>${txt}</span>`; }
      this.way.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -50%)`;
    } else this.way.style.display = 'none';
  }
}
