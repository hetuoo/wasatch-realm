// Teams (co-op). Online, up to 4 players can team up (T menu -> 🤝 Team up, the other player says yes).
// Kid-safe like everything online: no text goes between players, only ids and quest step numbers (server/mp.mjs).
//   - the team card shows each teammate, what they're doing (their quest step, written by YOUR game from the
//     quest id and step number), how far away, and a Go button
//   - teammates glow gold on the minimap and over their heads
//   - doing a quest together: when a teammate on the same quest and step beats the foe or reaches the place
//     (kill / visit steps) nearby, it counts for you too. Learning steps stay each player's own work.
//   - team spirit: a right answer while a teammate is close by gives a bonus coin
import { on } from './events.js';

const SHARED = ['kill', 'visit'];   // steps the whole team does together
const NEAR = 150;                    // how close a teammate must be for a shared step to count
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Team {
  constructor(g) {
    this.g = g;
    this.card = document.createElement('div'); this.card.id = 'teamcard';
    const col = document.getElementById('rcol'); if (col) col.insertBefore(this.card, document.getElementById('trail')); else document.getElementById('hud')?.appendChild(this.card);
    this.ask = document.createElement('div'); this.ask.id = 'teamask'; document.body.appendChild(this.ask);
    this.spiritT = 0;
    on('learn', (d) => this.spirit(d));
    setInterval(() => this.render(), 1000);
  }
  get net() { return this.g.net; }
  get ids() { return this.net?.team || new Set(); }
  mates() { return [...this.ids].map((id) => this.net.remotes.get(id)).filter(Boolean); }

  // ------------------------------------------------------------------ messages from the server
  onMessage(m) {
    const g = this.g, n = this.net;
    if (m.e === 'invite') {
      const r = n.remotes.get(m.from);
      if (!r) return;
      this.asking = m.from;
      this.ask.className = 'on';
      const A = m.adv && g.adv?.def(m.adv);   // an adventure invite: "Dad wants to play Dino Dig with you!"
      this.ask.innerHTML = A ? `<div class="ta-card adv"><span class="ta-big">${A.icon}</span><b>${esc(r.name)} wants to play ${esc(A.name)} with you!</b>
        <div><button class="ta-yes">${A.icon} Yes! Let’s play!</button><button class="ta-no">Not now</button></div></div>` : `<div class="ta-card"><b>🤝 ${esc(r.name)} wants to team up!</b><small>Do quests together and see what each other is doing.</small>
        <div><button class="ta-yes">Yes, team up!</button><button class="ta-no">No thanks</button></div></div>`;
      document.exitPointerLock?.();
      this.ask.querySelector('.ta-yes').onclick = () => { n.acceptInvite(m.from); this.closeAsk(); };
      this.ask.querySelector('.ta-no').onclick = () => this.closeAsk();
      g.hud.sfx('quest');
      if (A && document.body.classList.contains('young')) g.guide?.say(`${r.name.split(' ')[0]} wants to play! Tap yes!`, { now: true });
      clearTimeout(this.askT); this.askT = setTimeout(() => this.closeAsk(), 60000);
    } else if (m.e === 'roster') {
      const was = new Set(this.ids);
      n.team = new Set(m.members.filter((id) => id !== n.me?.id));
      for (const r of n.remotes.values()) r.tag.classList.toggle('team', n.team.has(r.id));
      for (const id of n.team) if (!was.has(id)) g.hud.chat(`🤝 ${n.remotes.get(id)?.name || 'Someone'} is on your team!`, 'good');
      if (was.size && !n.team.size) g.hud.chat('🤝 Your team split up.', 'dim');
      this.render();
      g.adv?.onRoster();
    } else if (m.e === 'step') this.teamStep(m.from, m.quest, m.step);
    else if (m.e === 'full') g.hud.chat('That team is full (4 players).', 'warn');
  }
  closeAsk() { this.ask.className = ''; this.asking = null; this.g.relock?.(); }
  get asking_open() { return this.ask.className === 'on'; }

  // ------------------------------------------------------------------ doing quests together
  // called by quests.advance: tell the team I just did this step (if it's one the team shares)
  stepDone(quest, index, type) { if (SHARED.includes(type) && this.ids.size) this.net.teamStep(quest, index); }
  teamStep(from, quest, step) {
    const g = this.g, Q = g.quests, s = Q.state[quest], r = this.net.remotes.get(from);
    if (!r || !s || s.status !== 'active' || s.step !== step || !SHARED.includes(Q.curStep(quest)?.type)) return;
    const p = g.controller.pos;
    if (Math.hypot(r.pos.x - p.x, r.pos.z - p.z) > NEAR) return;
    g.hud.chat(`🤝 ${r.name} did that for the team!`, 'good');
    Q.advance(quest, true);
  }
  // a right answer with a teammate close by: team spirit
  spirit(d) {
    if (!d?.res?.firstTry || !this.ids.size) return;
    const p = this.g.controller.pos;
    if (!this.mates().some((r) => Math.hypot(r.pos.x - p.x, r.pos.z - p.z) < 40)) return;
    this.g.player.add('coins', 1);
    if (Date.now() - this.spiritT > 20000) { this.spiritT = Date.now(); this.g.hud.chat('🤝 Team spirit! +1 coin for learning together', 'good'); }
  }

  // ------------------------------------------------------------------ the team card
  render() {
    const mates = this.mates();
    this.card.classList.toggle('on', mates.length > 0);
    if (!mates.length) { this.card.innerHTML = ''; return; }
    const g = this.g, p = g.controller.pos;
    const what = (r) => {
      const t = r.status, q = t?.qid && g.quests.def(t.qid), st = q && q.steps[t.qs];
      return st ? `${q.title}: ${st.text}` : t?.s === 'school' ? 'At school' : 'Exploring';
    };
    const html = `<div class="tc-head">🤝 Your team<button class="tc-leave" title="Leave the team">✕</button></div>${mates.map((r) => {
      const d = Math.hypot(r.pos.x - p.x, r.pos.z - p.z);
      return `<div class="tc-row"><b>${esc(r.name)}</b><small>${esc(what(r))}</small><span>${d < 30 ? 'right here' : d < 300 ? Math.round(d) + ' steps' : 'far away'}</span>${d > 30 ? `<button data-go="${r.id}">Go</button>` : ''}</div>`;
    }).join('')}`;
    if (html === this._html) return;
    this._html = html;
    this.card.innerHTML = html;
    this.card.querySelector('.tc-leave').onclick = () => this.net.leaveTeam();
    this.card.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => this.net.goTo(+b.dataset.go)));
  }
}
