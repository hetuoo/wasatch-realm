import { TOWNS, PEAKS, PIT } from '../world/towns.js';

const ICONS = {
  'Pine logs': '🪵', 'Fir logs': '🪵', 'Aspen logs': '🪵', 'Maple logs': '🪵', 'Oak logs': '🪵', 'Old logs': '🪵',
  Apples: '🍎', Berries: '🫐', Stone: '🪨', Coal: '⚫',
  'Copper ore': '🟠', 'Tin ore': '⚪', 'Iron ore': '🟤', 'Silver ore': '💎', 'Gold ore': '🟡',
};

export class HUD {
  constructor(terrain) {
    this.t = terrain;
    this.el = (id) => document.getElementById(id);
    this.region = this.el('region');
    this.clock = this.el('clock');
    this.banner = this.el('banner');
    this.prompt = this.el('prompt');
    this.prog = this.el('progress');
    this.chatBox = this.el('chat');
    this.inv = this.el('inventory');
    this.coords = this.el('coords');
    this.mini = this.el('minimap');
    this.mctx = this.mini.getContext('2d');
    this.lastRegion = '';
    this.regionTimer = 0;
    this.audio = null;
    this.buildMapImage();
  }

  buildMapImage() {
    const t = this.t, N = t.N;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const ctx = c.getContext('2d');
    ctx.putImageData(t.mapImage(true), 0, 0);
    this.mapCanvas = c;
    // hi-res version with icons for the world map
    const S = 2048;
    const big = document.createElement('canvas');
    big.width = big.height = S;
    const b = big.getContext('2d');
    b.imageSmoothingEnabled = true;
    b.drawImage(c, 0, 0, S, S);
    this.bigMap = big;
  }

  toMap(x, z, size) { return [((x + this.t.W / 2) / this.t.W) * size, ((z + this.t.D / 2) / this.t.D) * size]; }

  // ---------------- per-frame bits ----------------
  update(dt, ctrl, sky) {
    this.clock.textContent = sky.clockText();
    this.regionTimer -= dt;
    if (this.regionTimer <= 0) {
      this.regionTimer = 0.4;
      const r = this.regionAt(ctrl.pos.x, ctrl.pos.z, ctrl.pos.y);
      if (r.name !== this.lastRegion) {
        this.lastRegion = r.name;
        this.region.textContent = r.name;
        if (r.banner) this.showBanner(r.name, r.sub);
      }
      const ll = this.t.worldToLatLon(ctrl.pos.x, ctrl.pos.z);
      const ft = Math.round(this.t.yToM(ctrl.pos.y) * 3.28084);
      this.coords.textContent = `${ll.lat.toFixed(4)}°N ${Math.abs(ll.lon).toFixed(4)}°W · ${ft.toLocaleString()} ft`;
    }
    this.drawMinimap(ctrl);
    if (this.mapOpen) this.drawWorldMap(ctrl);
  }

  regionAt(x, z, y) {
    for (const tw of TOWNS) if (Math.hypot(tw.x - x, tw.z - z) < tw.r * 1.35) return { name: tw.name, sub: tw.sub || tw.type[0].toUpperCase() + tw.type.slice(1), banner: true };
    for (const p of PEAKS) if (Math.hypot(p.x - x, p.z - z) < 30) return { name: p.name, sub: `Summit · ${Math.round(this.t.yToM(p.y) * 3.28084).toLocaleString()} ft`, banner: true };
    if (Math.hypot(PIT.x - x, PIT.z - z) < PIT.r) return { name: PIT.name, sub: PIT.sub, banner: true };
    const w = this.t.waterLevelAt(x, z);
    if (w > -Infinity && y < w) return { name: w === this.t.utahLevel ? 'Utah Lake' : 'Great Salt Lake', sub: 'Waters', banner: true };
    const { lat, lon } = this.t.worldToLatLon(x, z);
    const m = this.t.yToM(y);
    if (lon > -111.52) return { name: lat > 40.4 ? 'Wasatch Back' : 'High Uintas Foothills' };
    if (m > 1850 && lon > -111.82) return { name: lat > 40.48 ? 'Central Wasatch' : lat > 40.12 ? 'Timpanogos Wilds' : 'Southern Wasatch' };
    if (m > 1750 && lon < -112.02) return { name: lat > 40.42 ? 'Oquirrh Mountains' : 'Western Ranges' };
    if (m > 1600 && lat > 40.4 && lat < 40.5) return { name: 'Traverse Ridge' };
    if (m > 1550 && lon > -111.98 && lon < -111.84 && lat < 40.35 && lat > 40.1) return { name: 'Lake Mountains' };
    if (lat > 40.47) return { name: 'Salt Lake Valley' };
    if (lon < -111.96) return { name: 'Cedar Valley' };
    return { name: 'Utah Valley' };
  }

  showBanner(title, sub) {
    this.banner.innerHTML = `<div class="b-title">${title}</div><div class="b-sub">${sub || ''}</div>`;
    this.banner.classList.remove('show');
    void this.banner.offsetWidth;
    this.banner.classList.add('show');
  }

  setPrompt(html) {
    if (html === this._prompt) return;
    this._prompt = html;
    this.prompt.innerHTML = html || '';
    this.prompt.style.opacity = html ? 1 : 0;
  }

  setProgress(p, label) {
    if (p === null) { this.prog.style.opacity = 0; return; }
    this.prog.style.opacity = 1;
    this.prog.querySelector('.bar').style.width = `${Math.round(p * 100)}%`;
    if (label) this.prog.querySelector('.label').textContent = label;
  }

  chat(text, cls = '') {
    const d = document.createElement('div');
    d.className = 'msg ' + cls;
    d.textContent = text;
    this.chatBox.appendChild(d);
    while (this.chatBox.children.length > 7) this.chatBox.firstChild.remove();
    setTimeout(() => d.classList.add('old'), 9000);
  }

  renderInventory(inv) {
    const entries = [...inv.items.entries()].filter(([, n]) => n > 0);
    this.inv.innerHTML = entries.length
      ? entries.map(([k, n]) => `<div class="slot" title="${k}"><span class="ic">${ICONS[k] || '📦'}</span><span class="n">${n}</span><span class="nm">${k}</span></div>`).join('')
      : '<div class="empty">Your pack is empty</div>';
  }

  drawMinimap(ctrl) {
    const ctx = this.mctx, S = this.mini.width;
    const R = 220; // world units shown from centre to edge
    const t = this.t;
    ctx.save();
    ctx.clearRect(0, 0, S, S);
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2); ctx.clip();
    ctx.translate(S / 2, S / 2);
    // rotate so camera-forward is up
    ctx.rotate(ctrl.yaw - Math.PI);
    const scale = (S / 2) / R;
    const px = (ctrl.pos.x + t.W / 2) / t.cx, pz = (ctrl.pos.z + t.D / 2) / t.cz;
    ctx.imageSmoothingEnabled = true;
    ctx.scale(scale * t.cx, scale * t.cz);
    ctx.drawImage(this.mapCanvas, -px, -pz);
    ctx.restore();
    // towns
    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.rotate(ctrl.yaw - Math.PI);
    ctx.font = 'bold 11px Nunito, sans-serif';
    ctx.textAlign = 'center';
    for (const tw of TOWNS) {
      const dx = (tw.x - ctrl.pos.x) * scale, dz = (tw.z - ctrl.pos.z) * scale;
      if (Math.hypot(dx, dz) > S / 2 - 8) continue;
      ctx.save(); ctx.translate(dx, dz); ctx.rotate(-(ctrl.yaw - Math.PI));
      ctx.fillStyle = '#fff3c4'; ctx.strokeStyle = '#3a2a16'; ctx.lineWidth = 3;
      ctx.strokeText(tw.name, 0, -6); ctx.fillText(tw.name, 0, -6);
      ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    // player arrow (always points where the character faces relative to camera)
    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.rotate(-(ctrl.facing - ctrl.yaw));
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // compass N marker on the rim
    const th = ctrl.yaw - Math.PI;
    const nx = S / 2 + Math.sin(th) * (S / 2 - 12), ny = S / 2 - Math.cos(th) * (S / 2 - 12);
    ctx.fillStyle = '#c33'; ctx.beginPath(); ctx.arc(nx, ny, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny + 0.5);
    ctx.textBaseline = 'alphabetic';
  }

  toggleMap(open) {
    this.mapOpen = open ?? !this.mapOpen;
    this.el('worldmap').style.display = this.mapOpen ? 'flex' : 'none';
  }

  drawWorldMap(ctrl) {
    const cv = this.el('worldmap-canvas');
    const S = Math.min(innerWidth - 40, innerHeight - 90);
    if (cv.width !== S) { cv.width = S; cv.height = S; }
    const ctx = cv.getContext('2d');
    ctx.drawImage(this.bigMap, 0, 0, S, S);
    ctx.textAlign = 'center';
    for (const p of PEAKS) {
      const [x, y] = this.toMap(p.x, p.z, S);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 5, y + 3); ctx.lineTo(x - 5, y + 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.font = 'italic 11px Nunito, sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.6)';
      ctx.strokeText(p.name, x, y + 15); ctx.fillText(p.name, x, y + 15);
    }
    {
      const [x, y] = this.toMap(PIT.x, PIT.z, S);
      ctx.font = 'bold 11px Nunito, sans-serif'; ctx.fillStyle = '#ffcf9a'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.7)';
      ctx.strokeText('⛏ ' + PIT.name, x, y); ctx.fillText('⛏ ' + PIT.name, x, y);
    }
    // towns: cities first, skip labels that would overlap (dots always drawn)
    const order = [...TOWNS].sort((a, b) => (b.type === 'city') - (a.type === 'city') || b.r - a.r);
    const boxes = [];
    for (const tw of order) {
      const [x, y] = this.toMap(tw.x, tw.z, S);
      const big = tw.type === 'city';
      ctx.fillStyle = big ? '#ffcf3a' : tw.type === 'ghost' ? '#bbb' : '#fff3c4';
      ctx.strokeStyle = '#3a2a16'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, big ? 6 : 4, 0, 7); ctx.fill(); ctx.stroke();
      ctx.font = `${big ? 'bold 15px' : 'bold 12px'} Nunito, sans-serif`;
      const w = ctx.measureText(tw.name).width, h = big ? 15 : 12;
      const box = [x - w / 2 - 2, y - 9 - h, x + w / 2 + 2, y - 7];
      if (boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      boxes.push(box);
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(30,20,10,.85)';
      ctx.strokeText(tw.name, x, y - 9); ctx.fillText(tw.name, x, y - 9);
    }
    const [px, py] = this.toMap(ctrl.pos.x, ctrl.pos.z, S);
    ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI - ctrl.facing);
    ctx.fillStyle = '#ff4040'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // ---------------- tiny procedural sound effects ----------------
  sfx(kind) {
    try {
      this.audio ||= new AudioContext();
      const a = this.audio, now = a.currentTime;
      const g = a.createGain(); g.connect(a.destination);
      if (kind === 'get') {
        for (const [i, f] of [660, 880, 1320].entries()) {
          const o = a.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
          const gg = a.createGain(); gg.gain.setValueAtTime(0, now + i * 0.07);
          gg.gain.linearRampToValueAtTime(0.08, now + i * 0.07 + 0.01); gg.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.25);
          o.connect(gg).connect(a.destination); o.start(now + i * 0.07); o.stop(now + i * 0.07 + 0.3);
        }
        return;
      }
      // noise burst through a filter: wood thunk or rock clink
      const len = 0.18, buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, kind === 'chop' ? 3 : 6);
      const src = a.createBufferSource(); src.buffer = buf;
      const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = kind === 'chop' ? 420 : 2400; f.Q.value = kind === 'chop' ? 1.2 : 6;
      g.gain.value = kind === 'chop' ? 0.5 : 0.35;
      src.connect(f).connect(g); src.start();
      if (kind === 'mine') {
        const o = a.createOscillator(); o.frequency.value = 1900 + Math.random() * 300; o.type = 'sine';
        const og = a.createGain(); og.gain.setValueAtTime(0.06, now); og.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        o.connect(og).connect(a.destination); o.start(); o.stop(now + 0.3);
      }
    } catch { /* audio unavailable */ }
  }
}
