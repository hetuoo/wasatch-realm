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
    const n = coinsFor(d.res, d.item, g.player);
    if (!n) return;
    g.player.add('coins', n, true);
    const from = [...document.querySelectorAll('#challenge .card, #challenge, #workshop .ws-card, #workshop, #counter')].find((e) => e.offsetParent && e.getBoundingClientRect().width > 0);
    g.hud.coinBurst(n, from || null);
  });
}
