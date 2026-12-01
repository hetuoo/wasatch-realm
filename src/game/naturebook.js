// The Nature Book (📗): a collection log, RuneScape-style. Everything you find by touching the real world goes in it —
// bugs under rocks, flowers you smell or pick, feathers, treasures from the sandbox, and special moments (a big puddle
// splash, jumping in leaves, feeding the ducks, a wish at the well, swinging up high, the seesaw with someone).
// Every new find pays coins and gets a big moment; finishing a page gives gear for the wardrobe (game/gear.js).
import { GEAR } from './gear.js';

export const PAGES = {
  bugs: { name: 'Bugs', icon: '🐞', prize: 'pet_ladybug', items: {
    worm: ['🪱', 'Earthworm', 'Worms make the dirt good for plants.'], pillbug: ['🪲', 'Pill bug', 'It rolls into a little ball!'], beetle: ['🪲', 'Beetle', 'Beetles have hard shiny wings.'],
    cricket: ['🦗', 'Cricket', 'Crickets sing by rubbing their wings.'], snail: ['🐌', 'Snail', 'A snail carries its house.'], ant: ['🐜', 'Ant', 'Ants can carry big things.'],
    ladybug: ['🐞', 'Ladybug', 'Count the spots!'], spider: ['🕷️', 'Spider', 'Spiders spin webs. They have 8 legs.'], firefly: ['✨', 'Firefly', 'Fireflies glow at night.'], butterfly: ['🦋', 'Butterfly', 'Butterflies taste with their feet!'] } },
  flowers: { name: 'Flowers', icon: '🌸', prize: 'flower_crown', items: {
    daisy: ['🌼', 'Daisy', 'Daisies close up at night.'], poppy: ['🌺', 'Poppy', 'Bright red poppies!'], sunflower: ['🌻', 'Sunflower', 'Sunflowers turn to face the sun.'],
    bluebell: ['🪻', 'Bluebell', 'Bluebells look like little bells.'], lupine: ['💜', 'Lupine', 'Lupines grow on mountains.'], sego: ['🤍', 'Sego lily', 'Utah’s state flower!'] } },
  feathers: { name: 'Feathers', icon: '🪶', prize: 'hero_cape', items: {
    bluebird: ['💙', 'Bluebird feather', 'Mountain bluebirds live in Utah.'], robin: ['🧡', 'Robin feather', 'Robins have orange tummies.'], magpie: ['🖤', 'Magpie feather', 'Magpies are black and white.'],
    owl: ['🤎', 'Owl feather', 'Owls fly without a sound.'], duck: ['💚', 'Duck feather', 'Duck feathers keep the water out.'], gull: ['🤍', 'Seagull feather', 'The California gull is Utah’s state bird!'] } },
  treasures: { name: 'Treasures', icon: '💎', prize: 'star_wand', items: {
    shell: ['🐚', 'Seashell', 'A shell from the old lake!'], marble: ['🔵', 'Marble', 'A shiny glass marble.'], dino: ['🦖', 'Toy dinosaur', 'Rawr! A little toy dino.'],
    geode: ['🪨', 'Geode', 'Crack it open: crystals inside!'], fossil: ['🐚', 'Fossil', 'A shell turned to stone, long long ago.'], pinecone: ['🌲', 'Pinecone', 'Seeds hide inside pinecones.'],
    arrowhead: ['🔺', 'Old arrowhead', 'Made by people long, long ago.'], key: ['🗝️', 'Tiny key', 'What does it open?'] } },
  moments: { name: 'Moments', icon: '⭐', prize: 'trail_rainbow', items: {
    splash: ['💦', 'Big splash', 'You jumped in a puddle!'], leaves: ['🍂', 'Leaf jump', 'You jumped in the leaves!'], ducks: ['🦆', 'Fed the ducks', 'Quack quack, thank you!'],
    wish: ['🌟', 'Made a wish', 'You tossed a coin in the well.'], swing: ['🎠', 'Swing high', 'Up, up to the sky!'], seesaw: ['⚖️', 'Seesaw together', 'Up and down together!'],
    slide: ['🛝', 'Down the slide', 'Wheee!'], spin: ['🌀', 'Merry-go-round', 'Round and round!'], bubbles: ['🫧', 'Popped a bubble', 'Pop!'], fairy: ['🍄', 'Fairy ring', 'You found a ring of mushrooms!'],
    bouquet: ['💐', 'Gave flowers', 'You gave someone flowers.'], kite: ['🪁', 'Flew a kite', 'Way up high!'] } },
};
export const ALL = Object.entries(PAGES).flatMap(([p, P]) => Object.keys(P.items).map((k) => [p, k]));

export class NatureBook {
  constructor(g) { this.g = g; }
  get S() { const f = this.g.player.flags; return (f.nature ||= {}); }   // { 'bugs:worm': n }
  has(page, id) { return !!this.S[`${page}:${id}`]; }
  count(page) { return Object.keys(PAGES[page].items).filter((id) => this.has(page, id)).length; }
  total() { return Object.keys(this.S).length; }

  // found something: the first time is a big moment (coins, a card, Skye says what it is); later just a little ✨
  find(page, id, where = null) {
    const P = PAGES[page], it = P?.items[id]; if (!it) return false;
    const key = `${page}:${id}`, first = !this.S[key];
    this.S[key] = (this.S[key] || 0) + 1;
    const g = this.g;
    if (!first) { g.hud.chat(`${it[0]} ${it[1]}`, 'dim'); return false; }
    const coins = 5;
    g.player.add('coins', coins, true); g.hud.coinBurst?.(coins, null);
    g.hud.sfx('quest');
    this.toast(`${it[0]}`, `New in your Nature Book!`, it[1]);
    g.guide?.say(`${it[1]}! ${it[2]}`, { now: true });
    g.playlog?.add?.('find', { p: page, id });
    if (where) g.particles?.burst(where.clone ? where.clone() : where, 0xfff0a0, 16, 1, 1.2);
    // page complete: a prize for the wardrobe
    if (this.count(page) === Object.keys(P.items).length && !g.player.flags[`natprize_${page}`]) {
      g.player.flags[`natprize_${page}`] = 1;
      const W = g.player.wardrobe, gd = GEAR[P.prize];
      if (gd) { W.owned[P.prize] = Math.min(4, (W.owned[P.prize] || 0) + 1); W.wear(P.prize); setTimeout(() => g.style?.apply(), 1200); }   // new, or one tier fancier
      setTimeout(() => { this.toast(P.icon, `${P.name} page complete!`, gd ? `Prize: ${gd.icon} ${gd.name}` : 'Wow!'); g.hud.sfx('levelup'); g.guide?.say(`You finished the ${P.name} page!`, { now: true }); }, 3200);
    }
    this.g.save?.();
    return true;
  }
  toast(icon, head, text) {
    let el = document.getElementById('nbtoast');
    if (!el) { el = document.createElement('div'); el.id = 'nbtoast'; document.body.appendChild(el); }
    el.innerHTML = `<span class="nb-ic">${icon}</span><div><small>${head}</small><b>${text}</b></div>`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(this._t); this._t = setTimeout(() => el.classList.remove('show'), 4200);
  }

  // the book itself
  open() {
    const g = this.g; let el = document.getElementById('naturebook');
    if (!el) { el = document.createElement('div'); el.id = 'naturebook'; document.body.appendChild(el); }
    let page = this.page || 'bugs';
    const draw = () => {
      const P = PAGES[page], n = this.count(page), tot = Object.keys(P.items).length, gd = GEAR[P.prize];
      el.innerHTML = `<div class="nbk"><div class="nbk-head"><h2>📗 My Nature Book <small>${this.total()} of ${ALL.length} found</small></h2><button class="nbk-x" data-say="Close">✕</button></div>
        <div class="nbk-tabs">${Object.entries(PAGES).map(([id, Q]) => `<button data-p="${id}" class="${id === page ? 'on' : ''}" data-say="${Q.name}">${Q.icon}<small>${Q.name} ${this.count(id)}/${Object.keys(Q.items).length}</small></button>`).join('')}</div>
        <div class="nbk-grid">${Object.entries(P.items).map(([id, it]) => this.has(page, id) ? `<div class="nbk-it got" data-say="${it[1]}. ${it[2]}"><span>${it[0]}</span><b>${it[1]}</b><small>${it[2]}</small></div>` : `<div class="nbk-it" data-say="Not found yet"><span>❔</span><b>???</b><small>${HINT[page]}</small></div>`).join('')}</div>
        <div class="nbk-prize">${n >= tot ? `✔ Page complete! You got ${gd?.icon || ''} ${gd?.name || ''}` : `Find all ${tot} for a prize: ${gd?.icon || '🎁'} ${gd?.name || ''} <i style="--p:${n / tot}"></i>`}</div></div>`;
      el.querySelector('.nbk-x').onclick = close;
      el.querySelectorAll('.nbk-tabs button').forEach((b) => (b.onclick = () => { page = this.page = b.dataset.p; draw(); }));
    };
    const close = () => { el.classList.remove('on'); this.isOpen = false; removeEventListener('keydown', key, true); g.relock?.(); };
    const key = (e) => { if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
    addEventListener('keydown', key, true);
    el.classList.add('on'); this.isOpen = true; document.exitPointerLock?.();
    draw();
  }
}
const HINT = { bugs: 'Flip rocks to look under them!', flowers: 'Smell the flowers in the fields.', feathers: 'Look where the birds were.', treasures: 'Dig in sandboxes and look around.', moments: 'Play at the playground and in nature!' };
