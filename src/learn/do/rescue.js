// Lost and Found (science by doing, phase 3): a lost baby animal follows you; take it home to where its kind lives.
// Quest step type 'rescue'. Who lives where IS the answer: let it go in the right kind of place and it runs off home;
// the wrong place and it won't leave ("this isn't home"). One learner.record when it's home
// (k.living "where animals live" for kindergarten, s.living "who lives where" for grade 2+).
//   bunny     -> the valley fields (low, open grass)
//   fawn      -> the forest on the foothills (trees, a bit higher)
//   bear cub  -> the mountain forest (high, dense trees)
//   goat kid  -> the rocky peaks (very high, steep rock)
// Hints (E near the baby: "Where does it live?"): 1 a nudge, 2 a strong clue, 3 Skye leads you to the nearest
// right place (then it counts as done with help).
const HOMES = {
  rabbit: { baby: 'bunny', home: 'valley', words: 'the open valley fields', clue: 'Jackrabbits live down in the flat, grassy valley, where they can see far and run fast.' },
  deer: { baby: 'fawn', home: 'foothills', words: 'the forest on the foothills', clue: 'Deer live in the forests on the foothills, a little way up the mountains, where there are trees to hide in.' },
  bear: { baby: 'bear cub', home: 'mountain', words: 'the high mountain forest', clue: 'Black bears live high in the mountain forests, among thick, tall trees.' },
  goat: { baby: 'goat kid', home: 'peaks', words: 'the rocky peaks', clue: 'Mountain goats live way up on the rocky peaks, above the trees, where steep cliffs keep them safe.' },
};
const WHERE = { valley: 'the valley fields', foothills: 'the foothill forest', mountain: 'the mountain forest', peaks: 'the rocky peaks', lake: 'the lakeshore', town: 'town' };

export class Rescue {
  constructor(g) { this.g = g; this.baby = null; }
  get Q() { return this.g.quests; }
  active() { for (const id of this.Q.active()) { const st = this.Q.curStep(id), s = this.Q.state[id]; if (st?.type === 'rescue' && s.rescue) return { id, st, s, r: s.rescue }; } return null; }

  onStepStart(id, st, s) {
    if (st.type !== 'rescue') return;
    const L = this.g.learner, K = L.inBand('k.living') && !L.inBand('s.living');
    const pool = K ? ['rabbit', 'deer'] : L.sk('s.living').lvl >= 1 ? ['deer', 'bear', 'goat'] : ['rabbit', 'deer', 'bear'];
    const kind = pool[Math.floor(Math.random() * pool.length)];
    s.rescue = { kind, misses: 0, hints: 0, skill: K ? 'k.living' : 's.living', level: K ? 1 : Math.min(L.sk('s.living').lvl, 1) };
    this.spawn(s.rescue);
    const T = this.g.guideTalk?.T || {};
    setTimeout(() => this.g.guide?.say((T.rsFound || ((b) => `A lost ${b}! It's following you. Take it home!`))(HOMES[kind].baby), { hold: 6000, now: true }), 900);
  }
  spawn(r) {
    const g = this.g, p = g.controller.pos;
    if (this.baby) g.creatures.remove(this.baby);
    const c = g.creatures.spawn(r.kind, p.x + 2, p.z + 2, { tag: 'rescue' });
    c.follow = true; c.root.scale.setScalar(0.55); c.hp = 9999;
    this.baby = c;
  }
  // the land at a spot, as an animal would see it
  habitat(x, z) {
    const g = this.g, T = g.terrain, m = T.yToM(T.heightAt(x, z));
    for (const tw of g.TOWNS || []) if (Math.hypot(tw.x - x, tw.z - z) < tw.r + 8) return 'town';
    for (let a = 0; a < 6.28; a += 0.8) { const wx = x + Math.cos(a) * 10, wz = z + Math.sin(a) * 10; if (T.waterLevelAt(wx, wz) > T.heightAt(wx, wz)) return 'lake'; }
    let trees = 0; for (const n of g.veg.nodes) { if (n.kind === 'tree' && n.alive && Math.abs(n.x - x) < 14 && Math.abs(n.z - z) < 14) trees++; if (trees > 6) break; }
    if (m >= 2900 || (m >= 2500 && T.normalAt(x, z).y < 0.8)) return 'peaks';
    if (m >= 2200 && trees >= 3) return 'mountain';
    if (m >= 1600 && trees >= 2) return 'foothills';
    if (m < 1650) return 'valley';
    return trees >= 3 ? (m >= 2200 ? 'mountain' : 'foothills') : 'open slopes';
  }
  // the nearest right kind of place (for the third hint)
  findHome(kind) {
    const p = this.g.controller.pos, want = HOMES[kind].home;
    for (let r = 20; r < 1400; r += 20) for (let a = 0; a < 6.28; a += 12 / r + 0.05) {
      const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      if (this.g.terrain.inBounds(x, z) && this.habitat(x, z) === want) return { x, z };
    }
    return null;
  }

  // E near the baby: let it go here / where does it live?
  candidates(x, z, out) {
    const a = this.active(); if (!a) return;
    if (!this.baby || !this.baby.alive) this.spawn(a.r);
    if (Math.hypot(this.baby.pos.x - x, this.baby.pos.z - z) > 6) return;
    const H = HOMES[a.r.kind];
    out.push({ d: 0.6, label: `🐾 Let the ${H.baby} go here`, sub: 'Is this its home?', run: () => this.release(a) });
    out.push({ d: 0.9, label: `💡 Where does a ${H.baby} live?`, run: () => this.hint(a) });
  }
  release(a) {
    const g = this.g, p = g.controller.pos, H = HOMES[a.r.kind], here = this.habitat(p.x, p.z);
    if (here !== H.home) {
      a.r.misses++;
      g.hud.sfx('miss');
      g.hud.chat(`The ${H.baby} looks around ${WHERE[here] || 'here'} and stays close to you. This isn't its home.`, 'warn');
      this.baby?.char?.emote?.('sit');
      if (a.r.misses >= 2 && !a.r.hints) g.guide?.say(g.guideTalk?.T?.rsAsk || 'Not here! Press E by the baby and ask me where it lives.', { hold: 5000 });
      return;
    }
    const first = !a.r.misses && !a.r.hints;
    g.learner.record({ skill: a.r.skill, subject: 'science', level: a.r.level, review: false, prompt: `rescue:${a.r.kind}` },
      { firstTry: first, attempts: a.r.misses + 1, hints: a.r.hints, ms: 60000, ctx: 'quest:' + a.id, act: 'rescue' });
    // home: it runs off to join its family
    const c = this.baby; this.baby = null;
    if (c) { c.follow = false; c.tag = null; c.def = { ...c.def, behavior: 'flee' }; c.state = 'flee'; setTimeout(() => g.creatures.remove(c), 6000); }
    g.hud.showBanner('🐾 Home at last!', `The ${H.baby} runs off to its family in ${H.words}`);
    g.hud.sfx('fanfare');
    g.player.add('coins', first ? 25 : 10);
    a.s.rescue = null;
    g.guide?.stopLeading?.();
    this.Q.advance(a.id);
  }
  hint(a) {
    const g = this.g, H = HOMES[a.r.kind], T = g.guideTalk?.T || {};
    a.r.hints++;
    if (a.r.hints === 1) g.guide?.say((T.rsThink || ((b) => `Think about it: what does a ${b} need? Food, water, and a safe place to hide.`))(H.baby), { hold: 7000, now: true });
    else if (a.r.hints === 2) g.guide?.say(H.clue, { hold: 8000, now: true });
    else {
      const spot = this.findHome(a.r.kind);
      g.guide?.say(T.ntLead || 'Let’s go together. Follow me!', { hold: 5000, now: true });
      if (spot) g.guide?.go({ kind: 'place', x: spot.x, z: spot.z, text: `Take the ${H.baby} to ${H.words}`, say: T.follow || 'Follow me!', why: 'quest', quest: a.id }, { now: true });
    }
  }
}
export { HOMES };
