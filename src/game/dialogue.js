import { item, ITEMS } from './items.js';
import { SKILLS } from './skills.js';
import { CREATURES } from './creatures.js';
import { emit } from './events.js';
import { stageId, rules } from '../learn/stage.js';
// young players (Age Rules) hear a short hello instead of a character's long chat lines, unless they have their own
export const YOUNG_HI = ['Hi there, friend!', 'Hello! Nice to see you!', 'Hi! What a nice day!'];

export const ROLE_TIPS = {
  guide: ['Press I for your pack, K for skills, J for your quest journal, M for the map.', 'Waystones in every town let you travel instantly once you’ve touched them.', 'Click (or press F) to swing your sword. Eat food from your pack to heal.'],
  smith: ['Furnace: copper + tin = bronze. Iron ore alone = iron (Smithing 15). Iron + 2 coal = steel (Smithing 30).', 'Better tools chop and mine faster. Iron needs level 10, steel 25.'],
  cook: ['Cook on a range in town — you burn less than on a campfire.', 'The higher your Cooking level, the less you burn. Stews need a range.'],
  fisher: ['Look for rippling water along the shore. That’s where the fish gather.', 'Carp anyone can catch. Walleye need Fishing 30. The native cutthroat — 45, and luck.'],
  guard: ['Coyotes hunt in packs. Bears and moose leave you alone unless you get close.', 'Bandits hole up in the ghost towns: Mercur, Fairfield, Thistle, Soldier Summit.'],
  sage: ['Every peak was once an island.', 'Silver binds. Water flows. Glass remembers.'],
  lore: ['Lake Bonneville covered 20,000 square miles. The Great Salt Lake is what’s left of it.', 'When Bonneville broke through Red Rock Pass, the flood ran all the way to the Columbia River.'],
};

// Items and creatures the AI is allowed to build quests around (kept small and sane)
export const AI_QUEST_ITEMS = ['logs_pine', 'logs_oak', 'logs_aspen', 'logs_fir', 'logs_maple', 'apple', 'berries', 'ore_copper', 'ore_tin', 'ore_iron', 'coal', 'ore_silver', 'ore_gold', 'bar_bronze', 'bar_iron', 'bar_steel', 'bar_silver', 'raw_carp', 'raw_bass', 'raw_catfish', 'raw_walleye', 'brine_shrimp', 'carp', 'bass', 'catfish', 'cooked_meat', 'venison', 'hide', 'leather', 'feather', 'antler', 'bones', 'stone'];
export const AI_QUEST_CREATURES = ['rabbit', 'turkey', 'deer', 'coyote', 'snake', 'goat', 'bear', 'moose', 'cougar', 'bandit'];

export class Dialogue {
  constructor(game) {
    this.g = game;
    this.npc = null;
    this.history = {}; // npc id -> [{role, text}] for AI conversations
    this.aiQuestCount = 0;
  }

  close() {
    if (this.npc && this.g.voice.speaking === this.npc.def.id) this.g.voice.stop();
    this.npc = null;
    this.g.ui.hideDialogue();
  }

  open(npc) {
    const g = this.g;
    this.npc = npc;
    g.actions.cancel(true);
    emit('talk', { npc: npc.def.id });
    const steps = g.quests.stepsFor(npc.def.id);
    const ready = steps.find((s) => s.ready);
    if (ready && ready.step.type === 'learn') return this.playLines(ready.step.say || [ready.step.intro || 'I could use your help with something.'], () => this.runLearnStep(ready));
    if (ready && ready.step.type === 'do') return this.playLines(ready.step.say || [ready.step.intro || 'Give me a hand, would you?'], () => this.runDoStep(ready));
    if (ready) return this.playLines(ready.step.say || ['...'], () => {
      g.quests.runTalkStep(ready.quest.id);
      this.menu(true);
    });
    this.menu(false);
  }

  // Young players (Age Rules): every line is heard in full. The character waits for Skye to finish, the choices only
  // appear once the line has been spoken (so a quick tap can't cut it off), and `auto` lines flow on by themselves.
  async say(text, options, extra = {}) {
    const n = this.npc;
    if (!n) return;
    const g = this.g, young = this.young(), spoken = text !== '\u2026' && !String(text).startsWith('(');
    const tok = this.sayTok = (this.sayTok || 0) + 1;
    if (young && spoken && g.voice.enabled && g.voice.speaking && g.voice.speaking !== n.def.id) { await g.voice.idle(4000); if (tok !== this.sayTok || this.npc !== n) return; }
    g.ui.showDialogue({ name: n.def.name, sub: n.def.named ? n.def.town : `${n.def.town} villager`, text, options: young && spoken && g.voice.enabled ? [] : options, ...extra });
    if (!spoken) { g.hud.sfx('talk'); return; }
    const said = g.voice.say(String(text).replace(/^\[[^\]]*\]\s*/, ''), n.def.id, { def: n.def });
    if (!young || !g.voice.enabled) return;
    const words = String(text).split(/\s+/).length;
    await Promise.race([said, new Promise((r) => setTimeout(r, 2500 + words * 600))]);   // (a voice that never ends can't strand them)
    if (tok !== this.sayTok || this.npc !== n) return;
    if (extra.auto) { setTimeout(() => { if (tok === this.sayTok && this.npc === n) extra.auto(); }, 650); return; }
    g.ui.showDialogue({ name: n.def.name, sub: n.def.named ? n.def.town : `${n.def.town} villager`, text, options, ...extra, keepText: true });
  }

  playLines(lines, done) {
    let i = 0;
    const next = () => {
      if (!this.npc) return;
      if (i >= lines.length) { done(); return; }
      const line = lines[i++];
      // young players: the lines play one after another, like a little scene (no Next to tap)
      if (this.young() && this.g.voice.enabled) this.say(line, [], { auto: next });
      else this.say(line, [{ label: this.young() ? '▶ Next' : 'Continue ▸', fn: next, key: 'Space' }]);
    };
    next();
  }

  // learning by doing (learn/do/): the step's activity runs in the world instead of a question card
  runDoStep(ready) {
    const g = this.g, st = ready.step, n = this.npc;
    this.close();
    const onDone = () => {
      g.quests.runTalkStep(ready.quest.id);
      if (st.after) g.hud.chat(`${n.def.name.split(' ').pop()}: "${st.after}"`, 'quest');
    };
    if (st.activity === 'counter') g.counter.start({ npc: n, count: st.count || 4, ctx: 'quest:' + ready.quest.id, onDone });
    else g.workshop.start({ kind: st.activity, mode: st.mode, npc: n, count: st.count || 3, ctx: 'quest:' + ready.quest.id, onDone });
  }

  runLearnStep(ready) {
    const g = this.g, st = ready.step, n = this.npc;
    const items = st.skills ? g.world.itemsFor(st.skills, st.count || 3) : g.world.itemsFor(st.subject, st.count || 3);
    this.close();
    g.challenge.start({
      items, source: n.def.name, sourceIcon: '💬', ctx: 'quest:' + ready.quest.id,
      onDone: () => {
        g.quests.runTalkStep(ready.quest.id);
        if (st.after) g.hud.chat(`${n.def.name.split(' ')[0]}: "${st.after}"`, 'quest');
      },
    });
  }

  menu(afterQuest) {
    const g = this.g, n = this.npc, def = n.def;
    if (!n) return;
    const opts = [];
    for (const q of g.quests.available(def.id)) opts.push({ label: `${q.main ? '⭐' : '❗'} ${q.title}`, cls: q.main ? 'main' : 'quest', fn: () => this.offer(q) });
    for (const o of g.notes?.dialogueOptions(n) || []) opts.push({ ...o, cls: 'quest' });   // a note to deliver (learn/do/notes.js)
    for (const s of g.quests.stepsFor(def.id)) {
      if (!s.ready) opts.push({ label: `❓ ${s.quest.title}`, cls: 'quest', fn: () => {
        const have = g.player.count(s.step.item);
        this.say(this.young() ? `${s.step.text}!` : `Still need ${s.step.count} ${item(s.step.item).name.toLowerCase()} — you’ve got ${have}. ${s.step.text}.`, [{ label: this.young() ? '👍 OK!' : 'Back', fn: () => this.menu() }]);
      } });
    }
    for (const q of g.quests.activeFrom(def.id)) {
      if (g.quests.stepsFor(def.id).some((s) => s.quest.id === q.id)) continue;
      opts.push({ label: `❓ ${q.title}`, cls: 'quest', fn: () => {
        const st = g.quests.curStep(q.id);
        this.say(this.young() ? (st ? `${st.text}!` : 'You can do it!') : `How’s it going? ${st ? 'Remember: ' + st.text.charAt(0).toLowerCase() + st.text.slice(1) + '.' : ''}`, [{ label: this.young() ? '👍 OK!' : 'Back', fn: () => this.menu() }]);
      } });
    }
    if (def.role === 'merchant' || def.role === 'fisher') opts.push({ label: '🛒 Trade', fn: () => { this.close(); g.ui.openShop(n.town, def.name); } });
    // once you've minded Hollis's stall for the quest, you can take another shift any time (it counts as school)
    if (def.id === 'brann' && g.quests.isDone('rk2') && !g.adventure) opts.push({ label: '⚒️ Help at the forge', fn: () => { const npc = this.npc; this.close(); g.workshop.start({ kind: 'forge', npc, count: 4, ctx: 'forge' }); } });
    if (def.id === 'ingrid' && g.quests.isDone('lo_runes') && !g.adventure) opts.push({ label: '🔮 Open more rune doors', fn: () => { const npc = this.npc; this.close(); g.workshop.start({ kind: 'runes', npc, count: 4, ctx: 'runes' }); } });
    if (def.id === 'ingrid' && g.WINTER && g.quests.isDone('win1') && !g.adventure) opts.push({ label: '📅 Work on the holiday calendar', fn: () => { const npc = this.npc; this.close(); g.workshop.start({ kind: 'holidays', npc, count: 4, ctx: 'holidays' }); } });
    if (def.id === 'ingrid' && g.quests.isDone('mu1') && !g.adventure) opts.push({ label: '🏛️ Hang a museum exhibit', fn: () => { const npc = this.npc; this.close(); g.workshop.start({ kind: 'museum', npc, count: 3, ctx: 'museum' }); } });
    g.projects?.dialogueOptions(def, opts, () => this.close());
    if (def.id === 'ostrander' && g.quests.isDone('civ1') && !g.adventure) opts.push({ label: '🗳️ Sit on the town council', fn: () => { const npc = this.npc; this.close(); g.workshop.start({ kind: 'council', npc, count: 3, ctx: 'council' }); } });
    if (def.id === 'hal' && g.quests.isDone('weather1') && !g.adventure) opts.push({ label: '📈 Check the weather station', fn: () => { const npc = this.npc; this.close(); g.workshop.start({ kind: 'weather', npc, count: 4, ctx: 'weather' }); } });
    if (def.id === 'hal' && g.quests.isDone('orchard') && !g.adventure) opts.push({ label: '🌳 Plant trees with Hal', fn: () => { const npc = this.npc; this.close(); g.workshop.start({ kind: 'orchard', npc, count: 3, ctx: 'orchard' }); } });
    if (def.id === 'hollis' && g.quests.isDone('rk1') && !g.adventure) opts.push({ label: '🪙 Mind the stall', fn: () => { const npc = this.npc; this.close(); g.counter.start({ npc, count: 5, ctx: 'stall' }); } });
    if (def.role === 'banker') opts.push({ label: '🏦 Open my bank', fn: () => { this.close(); g.ui.openBank(); } });
    if (ROLE_TIPS[def.role]) opts.push({ label: '💡 Any advice?', fn: () => {
      const tips = ROLE_TIPS[def.role];
      this.say(tips[Math.floor(Math.random() * tips.length)], [{ label: 'Back', fn: () => this.menu() }]);
    } });
    if (g.world && !g.adventure && g.world.puzzleLeft(n) > 0) opts.push({ label: '🎲 Got a puzzle for me?', cls: 'puzzle', fn: () => g.world.npcPuzzle(n) });
    if (g.ai.enabled && g.profile?.settings?.aiChat !== false) opts.push({ label: '💬 Say something…', cls: 'ai', fn: () => this.freeTalk() });
    opts.push({ label: 'Goodbye', fn: () => this.close(), key: 'Escape' });
    const young = this.young();
    const lines = young ? def.young?.lines || YOUNG_HI : def.lines || ['Hello.'];
    const text = afterQuest ? 'Anything else?' : lines[Math.floor(Math.random() * lines.length)];
    this.say(text, young ? this.youngMenu(opts) : opts);
  }
  young() { const g = this.g; return !g.adventure && ['pre', 'early'].includes(stageId(g.profile)); }
  // Age Rules: a young player gets at most 3 (1st grade: 4) choices, each with a picture: the quest first (by what it
  // means to them, not its long title), one thing to do, and Bye. No tips or free-talk.
  youngMenu(opts) {
    const max = rules(this.g.profile).buttons;
    const quest = opts.filter((o) => o.cls === 'quest' || o.cls === 'main').slice(0, 1).map((o) => ({ ...o, label: o.label.startsWith('❓') ? '❓ What do I do?' : o.label.startsWith('⭐') ? '⭐ Can I help?' : o.label.startsWith('❗') ? '❗ Can I help?' : o.label }));
    const rest = opts.filter((o) => !['quest', 'main', 'ai'].includes(o.cls) && o.label !== 'Goodbye' && !o.label.startsWith('💡')).map((o) => (o.cls === 'puzzle' ? { ...o, label: '🎲 Puzzle!' } : o));
    return [...quest, ...rest.slice(0, Math.max(0, max - 1 - quest.length)), { label: '👋 Bye!', fn: () => this.close(), key: 'Escape' }];
  }

  offer(q) {
    if (this.young()) return this.playLines(q.offer, () => this.say('Will you help?', [
      { label: '👍 Yes!', cls: 'quest', fn: () => { this.g.quests.start(q.id); this.say(q.accept || 'Thank you!', [{ label: '👍 OK!', fn: () => this.close() }]); } },
      { label: '👋 Not now', fn: () => { this.g.playlog?.declined(q); this.menu(); } },
    ]));
    this.playLines(q.offer, () => {
      this.say(`${q.tier ? '[' + q.tier + '] ' : ''}Will you help?`, [
        { label: '✔ Accept', cls: 'quest', fn: () => { this.g.quests.start(q.id); this.say(q.accept || 'Thank you.', [{ label: 'Goodbye', fn: () => this.close() }, { label: 'Anything else?', fn: () => this.menu(true) }]); } },
        { label: 'Not right now', fn: () => { this.g.playlog?.declined(q); this.menu(); } },
      ]);
    });
  }

  // ------------------------------------------------------------ AI free talk
  freeTalk() {
    const n = this.npc;
    const hist = (this.history[n.def.id] ||= []);
    const render = (pending) => {
      this.say(pending ? '…' : hist.length ? hist[hist.length - 1].text : `(${n.def.name} looks at you, waiting.)`, [
        { label: 'Back', fn: () => this.menu() },
      ], { input: !pending, onSubmit: (msg) => send(msg), log: hist.slice(-6, pending ? undefined : -1) });
    };
    const send = async (msg) => {
      msg = msg.trim().slice(0, 300);
      if (!msg || !this.npc) return;
      hist.push({ role: 'player', text: msg });
      render(true);
      const res = await this.g.ai.talk(n, msg, hist.slice(0, -1));
      if (this.npc !== n) return;
      hist.push({ role: 'npc', text: res.reply });
      if (hist.length > 20) hist.splice(0, hist.length - 20);
      const quest = res.quest ? this.buildAIQuest(n, res.quest) : null;
      const opts = [{ label: 'Back', fn: () => this.menu() }];
      if (quest) opts.unshift({ label: `❗ Accept: ${quest.title}`, cls: 'quest', fn: () => { this.g.quests.addDynamic(quest); this.say('Then it’s settled.', [{ label: 'Back', fn: () => this.menu() }]); } });
      this.say(res.reply, opts, { input: true, onSubmit: (m) => send(m), log: hist.slice(-7, -1) });
    };
    render(false);
  }

  // Validate and clamp an AI-proposed quest so it always fits the game's rules
  buildAIQuest(n, q) {
    const g = this.g;
    if (!q || typeof q !== 'object') return null;
    if (Object.values(g.quests.dynamic).some((d) => d.giver === n.def.id && !g.quests.isDone(d.id))) return null; // one at a time
    const title = String(q.title || '').slice(0, 60) || 'A favour';
    const count = Math.max(1, Math.min(15, Math.round(+q.count || 1)));
    const id = `ai_${Date.now().toString(36)}_${this.aiQuestCount++}`;
    const thanks = String(q.thanks || 'Thank you, truly.').slice(0, 240);
    let steps;
    let skill = 'combat';
    if (q.type === 'deliver' && AI_QUEST_ITEMS.includes(q.target)) {
      steps = [{ type: 'deliver', npc: n.def.id, item: q.target, count, text: `Bring ${count} ${item(q.target).name.toLowerCase()} to ${n.def.name} in ${n.def.town}`, say: [thanks] }];
      skill = q.target.startsWith('logs') ? 'woodcutting' : q.target.startsWith('ore') || q.target === 'coal' || q.target === 'stone' ? 'mining'
        : q.target.startsWith('bar') ? 'smithing' : q.target.startsWith('raw') || q.target === 'brine_shrimp' ? 'fishing'
        : ['apple', 'berries'].includes(q.target) ? 'foraging' : ['carp', 'bass', 'catfish', 'cooked_meat', 'venison'].includes(q.target) ? 'cooking' : 'crafting';
    } else if (q.type === 'kill' && AI_QUEST_CREATURES.includes(q.target)) {
      steps = [
        { type: 'kill', creature: q.target, count, text: `Defeat ${count} ${CREATURES[q.target].name.toLowerCase()}${count > 1 ? 's' : ''}` },
        { type: 'talk', npc: n.def.id, text: `Return to ${n.def.name} in ${n.def.town}`, say: [thanks] },
      ];
    } else return null;
    const value = q.type === 'deliver' ? (ITEMS[q.target].value || 5) * count : (CREATURES[q.target].lvl * 6) * count;
    const coins = Math.max(10, Math.min(500, Math.round(+q.reward_coins || value * 1.4)));
    const xp = Math.max(40, Math.min(1500, Math.round(value * 4)));
    return {
      id, title, giver: n.def.id, tier: 'Rumor', dynamic: true,
      offer: [String(q.pitch || '').slice(0, 300) || 'I need a hand.'], accept: 'Thank you.',
      steps, rewards: { coins, xp: { [skill]: xp } },
    };
  }

  update() {
    if (!this.npc) return;
    const p = this.g.controller.pos;
    if (Math.hypot(this.npc.pos.x - p.x, this.npc.pos.z - p.z) > 7) this.close();
  }
}

export { SKILLS };
