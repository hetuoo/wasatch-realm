import { SKILLS } from './skills.js';
import { item } from './items.js';

// Client for the AI NPC server (server/ai-proxy.mjs). Disabled automatically when it isn't running.
// `npm run build:public` sets VITE_PUBLIC=1: AI chat, the AI tutor and push-to-talk are switched off for good.
export const PUBLIC = import.meta.env?.VITE_PUBLIC === '1';
export class AIClient {
  constructor(game) { this.g = game; this.enabled = false; }

  async check() {
    try {
      const ctl = new AbortController();
      setTimeout(() => ctl.abort(), 2500);
      const r = await fetch('./api/health', { signal: ctl.signal });
      const j = await r.json();
      // a public build never talks to AI or listens to the microphone, whatever the server says
      this.enabled = !!j.ok && !PUBLIC;
      this.model = j.model;
      this.voices = !!j.voices;
      this.ears = !!j.ears && !PUBLIC;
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

  kid() {
    const p = this.g.profile;
    return p ? { age: p.age, grade: p.grade, name: p.name } : null;
  }

  // Re-explain a problem in different words without giving away the answer (hint ladder step for the AI tutor)
  async tutor(item, profile) {
    try {
      const ctl = new AbortController();
      setTimeout(() => ctl.abort(), 20000);
      const a = item.answer;
      const answer = a.type === 'choice' ? a.choices[a.correct].text : String(a.value) + (a.unit ? ' ' + a.unit : '');
      const r = await fetch('./api/tutor', {
        method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctl.signal,
        body: JSON.stringify({ prompt: item.prompt, passage: item.visual?.type === 'passage' ? item.visual.text : null, answer, skill: item.levelDesc, hints: item.hints.slice(0, 2), kid: this.kid() }),
      });
      const j = await r.json();
      return j.text || null;
    } catch { return null; }
  }

  async talk(npc, message, history) {
    const g = this.g;
    const canOfferQuest = !Object.values(g.quests.dynamic).some((d) => d.giver === npc.def.id && !g.quests.isDone(d.id));
    const body = {
      npc: { id: npc.def.id, name: npc.def.name, town: npc.def.town, role: npc.def.role, persona: npc.def.persona },
      player: { summary: this.playerSummary(npc), canOfferQuest },
      world: { scene: `${g.sky.clockText()} in ${npc.def.town}${g.sky.isNight ? ', night' : ''}. Region: ${g.hud.lastRegion}.` },
      history, message, kid: this.kid(),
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
