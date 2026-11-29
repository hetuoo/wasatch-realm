// Controller support (any standard gamepad: Xbox, PlayStation, Switch Pro…).
//   In the world:  left stick move (click it to run) · right stick look · A jump · X use/talk (E) · RT attack · LT study (Q)
//                  Y Skye (answer her / lead me) · LB Sticker Book · RB pack · D-pad: quests / paths / skills / gear
//                  View/Back map · Menu/Start pause
//   In any menu, card, story or book: D-pad / left stick moves a highlight between buttons, A presses it,
//   B goes back (Esc), right stick scrolls.  Button presses become the same key events the keyboard sends,
//   so everything that works with keys works with a controller.
const DEAD = 0.18;
const WORLD = { 0: 'Space', 2: 'KeyE', 7: 'KeyF', 6: 'KeyQ', 4: 'KeyB', 1: 'KeyX', 5: 'KeyI', 8: 'KeyM', 9: 'Escape', 12: 'KeyJ', 13: 'KeyP', 14: 'KeyK', 15: 'KeyG' };
const HOLD = new Set(['Space', 'KeyF']);   // held down (jump height, attack) instead of tapped

export class Gamepad {
  constructor(g) {
    this.g = g;
    this.prev = [];
    this.on = false;
    this.focus = null;
    this.navT = 0; this.navDir = null;
    this.sprint = false;
    addEventListener('gamepadconnected', () => { this.setOn(true); this.g.sparkUI?.toast?.('<b>🎮 Controller connected!</b> A jump · X use · Y Skye · RT attack · LB stickers', 4000); });
    addEventListener('gamepaddisconnected', () => this.release());
    // keyboard or mouse use switches the hints back
    addEventListener('mousemove', (e) => { if (this.on && (Math.abs(e.movementX) + Math.abs(e.movementY) > 6)) this.setOn(false); });
    addEventListener('keydown', (e) => { if (this.on && e.isTrusted) this.setOn(false); });
  }
  setOn(v) {
    if (this.on === v) return;
    this.on = v;
    document.body.classList.toggle('padmode', v);
    if (!v) this.clearFocus();
  }
  pad() { for (const p of navigator.getGamepads?.() || []) if (p && p.connected) return p; return null; }
  key(code, down = true) {
    const c = this.g.controller;
    if (down) { c.keys.add(code); dispatchEvent(new KeyboardEvent('keydown', { code, key: code === 'Escape' ? 'Escape' : code === 'Enter' ? 'Enter' : code === 'Space' ? ' ' : code.replace(/^Key|^Digit/, '').toLowerCase(), bubbles: true })); }
    else { c.keys.delete(code); dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); }
  }
  release() {
    const c = this.g.controller;
    for (const k of [...HOLD, 'ShiftLeft']) c.keys.delete(k);
    c.padMove = null;
    this.prev = [];
  }

  // the topmost thing on screen that takes menu input, or null when playing in the world
  layer() {
    const g = this.g, vis = (el) => el && el.offsetParent !== null && getComputedStyle(el).display !== 'none';
    const cr = document.getElementById('creator'); if (cr?.classList.contains('on')) return cr;
    if (g.sparkUI?.showing) return document.getElementById('spark');
    const pb = document.getElementById('parentbox'); if (vis(pb) && pb.children.length) return pb;
    const menu = document.getElementById('menu'); if (menu && !menu.classList.contains('hidden')) return menu;
    if (g.challenge?.open) return document.getElementById('challenge');
    if (g.dialogue?.npc) return document.getElementById('dialogue');
    if (g.guide?.chatOpen) return document.getElementById('skye-chat');
    if (g.ui?.modal) return document.getElementById('modal');
    if (g.ui?.panelOpen) return document.getElementById('panel');
    if (g.hud?.mapOpen) return document.getElementById('worldmap');
    return null;
  }
  focusables(root) {
    return [...root.querySelectorAll('button, .slot[data-i], .stk[data-s], select, input[type=checkbox], input[type=range], [data-pad]')]
      .filter((el) => !el.disabled && el.offsetParent !== null && el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden');
  }
  setFocus(el) {
    if (this.focus === el) return;
    this.clearFocus();
    this.focus = el;
    if (el) { el.classList.add('padfocus'); el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); this.g.hearFocus?.(el); }
  }
  clearFocus() { this.focus?.classList.remove('padfocus'); this.focus = null; }
  defaultFocus(root) {
    const vis = (el) => el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden';
    return [...root.querySelectorAll('#play, .cr-next, .pc-play, #pnew, .sp-go:not(:disabled), .chestbox, .bk-tabs button.on, #challenge .ch-foot .next, .choices button:not(:disabled), #dialogue .opts button, .btnrow button')].find(vis) || this.focusables(root)[0];
  }
  move(root, dir) {
    const list = this.focusables(root);
    if (!list.length) return;
    if (!this.focus || !list.includes(this.focus)) { this.setFocus(this.defaultFocus(root)); return; }
    const a = this.focus.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bs = Infinity;
    for (const el of list) {
      if (el === this.focus) continue;
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const dx = x - ax, dy = y - ay;
      const main = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
      const side = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
      if (main <= 4) continue;
      const score = main + side * 2.2;
      if (score < bs) { bs = score; best = el; }
    }
    if (best) { this.setFocus(best); this.g.hud?.sfx?.('blip'); }
  }

  update(dt) {
    const gp = this.pad();
    if (!gp) { if (this.prev.length) this.release(); return; }
    const b = gp.buttons.map((x) => x.pressed || x.value > 0.5);
    const ax = gp.axes.map((v) => (Math.abs(v) < DEAD ? 0 : v));
    const down = (i) => b[i] && !this.prev[i], up = (i) => !b[i] && this.prev[i];
    if (b.some(Boolean) || ax.some((v) => v)) this.setOn(true);
    const g = this.g, c = g.controller, root = this.layer();

    if (root) {
      // ---------------- menus: move a highlight, A presses, B backs out
      c.padMove = null; for (const k of HOLD) if (c.keys.has(k)) this.key(k, false);
      if (this.focus && !root.contains(this.focus)) this.clearFocus();
      if (!this.focus || !this.focus.isConnected || this.focus.disabled || this.focus.offsetParent === null) { const d = this.defaultFocus(root); if (d) this.setFocus(d); }
      let dir = b[12] ? 'up' : b[13] ? 'down' : b[14] ? 'left' : b[15] ? 'right' : null;
      if (!dir && Math.hypot(ax[0], ax[1]) > 0.5) dir = Math.abs(ax[0]) > Math.abs(ax[1]) ? (ax[0] < 0 ? 'left' : 'right') : (ax[1] < 0 ? 'up' : 'down');
      if (dir) {
        if (dir !== this.navDir) { this.navDir = dir; this.navT = 0.38; this.move(root, dir); }
        else if ((this.navT -= dt) <= 0) { this.navT = 0.14; this.move(root, dir); }
      } else this.navDir = null;
      if (down(0)) {
        const f = this.focus;
        if (f?.tagName === 'INPUT' && f.type === 'checkbox') { f.checked = !f.checked; f.dispatchEvent(new Event('change', { bubbles: true })); }
        else if (f) f.click();
        else this.key('Enter'), this.key('Enter', false);
      }
      if (down(1) || (down(9) && root.id !== 'menu')) {
        if (root.id === 'panel') g.ui.closePanel();
        else if (root.id === 'worldmap') g.hud.toggleMap(false);
        else { this.key('Escape'); this.key('Escape', false); }
      }
      if (down(9) && root.id === 'menu') document.getElementById('play')?.click();
      if (ax[3]) { const sc = root.querySelector('.bk-body, .ch-card, .sp-card, #panel-body, .dbody, .mbody') || root; sc.scrollBy(0, ax[3] * 900 * dt); }
      if (down(4) && root.id === 'spark' && g.sparkUI.cur?.type === 'book') { this.key('Escape'); this.key('Escape', false); }
    } else {
      // ---------------- the world
      this.clearFocus();
      const mag = Math.hypot(ax[0], ax[1]);
      c.padMove = mag > 0 ? { x: ax[0], y: ax[1], mag: Math.min(1, mag) } : null;
      if (down(10)) this.sprint = !this.sprint;
      if (mag < 0.3) this.sprint = false;
      if (this.sprint) c.keys.add('ShiftLeft'); else if (this.prevSprint) c.keys.delete('ShiftLeft');
      this.prevSprint = this.sprint;
      const sens = c.sens || 1;
      c.yaw -= ax[2] * 2.7 * sens * dt;
      c.pitch = Math.max(-0.55, Math.min(1.35, c.pitch + ax[3] * 1.9 * sens * dt));
      const driving = g.garage?.driving;   // triggers are gas/brake in the truck (read in vehicles.js)
      for (const [i, code] of Object.entries(WORLD)) {
        if (driving && (i === '6' || i === '7')) continue;
        if (down(+i)) this.key(code, true);
        if (up(+i)) { if (HOLD.has(code)) this.key(code, false); else c.keys.delete(code); }
        else if (down(+i) && !HOLD.has(code)) c.keys.delete(code);
      }
      // Y: answer Skye (her first button), go now during a countdown, or "lead me"
      if (down(3)) { const gd = g.guide; if (gd?.bubbleButtons?.length) gd.pressBubble(0); else { this.key('KeyN'); this.key('KeyN', false); } }
    }
    this.prev = b;
  }
}
