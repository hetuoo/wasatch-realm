import { SKILLS } from './skills.js';
import { item } from './items.js';

// Client for the AI NPC server (server/ai-proxy.mjs). Disabled automatically when it isn't running.
export class AIClient {
  constructor(game) { this.g = game; this.enabled = false; }

  async check() {
    try {
      const ctl = new AbortController();
      setTimeout(() => ctl.abort(), 2500);
      const r = await fetch('./api/health', { signal: ctl.signal });
      const j = await r.json();
      this.enabled = !!j.ok;
      this.model = j.model;
    } catch { this.enabled = false; }
    return this.enabled;
  }

  playerSummary(npc) {
    const g = this.g, P = g.player, S = P.skills;
    const skills = Object.keys(SKILLS).map((k) => `${SKILLS[k].name} ${S.level(k)}`).join(', ');
    const active = g.quests.active().map((id) => g.quests.def(id).title);
    const done = Object.entries(g.quests.state).filter(([, s]) => s.status === 'done').map(([id]) => g.quests.def(id)?.title).filter(Boolean);
    const gear = Object.values(P.equip).filter(Boolean).map((id) => item(id).name);
    const pack = P.slots.filter(Boolean).slice(0, 10).map((s) => `${s.n} ${item(s.id).name}`);
    return [
      `${P.flags.title ? `Known as "${P.flags.title}". ` : ''}Combat level ${S.combatLevel}, total level ${S.total}. Skills: ${skills}.`,
      `Wearing/wielding: ${gear.join(', ') || 'nothing special'}. Carrying: ${pack.join(', ') || 'little'}. Coins: ${P.coins}.`,
      `Active quests: ${active.join('; ') || 'none'}. Completed: ${done.slice(-8).join('; ') || 'none yet'}.`,
      `Health ${P.hp}/${P.maxHp}.`,
    ].join(' ');
  }

  async talk(npc, message, history) {
    const g = this.g;
    const canOfferQuest = !Object.values(g.quests.dynamic).some((d) => d.giver === npc.def.id && !g.quests.isDone(d.id));
    const body = {
      npc: { id: npc.def.id, name: npc.def.name, town: npc.def.town, role: npc.def.role, persona: npc.def.persona },
      player: { summary: this.playerSummary(npc), canOfferQuest },
      world: { scene: `${g.sky.clockText()} in ${npc.def.town}${g.sky.isNight ? ', night' : ''}. Region: ${g.hud.lastRegion}.` },
      history, message,
    };
    try {
      const ctl = new AbortController();
      setTimeout(() => ctl.abort(), 45000);
      const r = await fetch('./api/npc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
      const j = await r.json();
      return { reply: j.reply || '...', quest: j.quest || null };
    } catch {
      return { reply: '(They seem lost in thought.)', quest: null };
    }
  }
}
