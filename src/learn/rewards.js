// Coins for learning: the fastest way to the gear you want (game/gear.js). Every answer pays as it lands, and the
// coins burst out of the card and fly into your purse (hud.coinBurst). Clean first try pays most; a guess picked in
// under 1.5 s pays nothing (it's not learning); gear like bunny ears or a tiara adds a percentage.
import { on } from '../game/events.js';

export function coinsFor(res, item, P) {
  if (res.rushed) return 0;
  const clean = res.firstTry && !res.hints;
  let n = clean ? 3 : res.firstTry ? 2 : 1;
  n += Math.floor((item?.level || 0) / 3);              // harder levels pay a little more
  return Math.round(n * (1 + (P?.wardrobe?.power('coins') || 0) / 100));
}

export function startRewards(g) {
  on('learn', (d) => {
    if (!g.profile || g.adventure) return;
    let n = coinsFor(d.res, d.item, g.player);
    if (!n) return;
    // ❤️ family bonus: a kid learning with a grown-up close by (online) earns half again
    const p = g.controller.pos, grown = [...(g.net?.remotes?.values?.() || [])].find((r) => r.grown && Math.hypot(r.pos.x - p.x, r.pos.z - p.z) < 30);
    if (grown && g.profile.role !== 'parent') {
      n = Math.ceil(n * 1.5);
      if (Date.now() - (g._famT || 0) > 30000) { g._famT = Date.now(); g.hud.chat(`❤️ Family bonus! Learning with ${grown.name.split(' ')[0]} pays more!`, 'good'); }
      g.particles?.burst(p.clone().setY(p.y + 2.2), 0xff6aa8, 8, 0.6, 1);
    }
    g.player.add('coins', n, true);
    const from = [...document.querySelectorAll('#challenge .card, #challenge, #workshop .ws-card, #workshop, #counter')].find((e) => e.offsetParent && e.getBoundingClientRect().width > 0);
    g.hud.coinBurst(n, from || null);
  });
}
