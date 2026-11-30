// Rider progress: every ride is earned by riding. Rider XP comes from time in the saddle (off-road counts double),
// tricks and big air, and riding with friends (x1.5, passengers earn too). Each rider level opens the next ride on
// the ladder; motor rides also cost coins. Every ride has 3 upgrade stages that need time on THAT ride plus coins.
// A grown-up can still gift a ride from the parent area (that skips the grind).
// Saved per profile: profile.rider = { xp, t: { rideId: seconds ridden }, up: { rideId: stage } }.
export const LEVELS = [0, 120, 300, 600, 1000, 1500, 2100, 2800, 3600, 4500, 5500, 6600, 7800, 9100, 10500, 12000, 13600, 15300, 17100, 19000, 21000, 23500, 26000, 29000, 32000];
export const levelOf = (xp) => { let l = 1; while (l < LEVELS.length && xp >= LEVELS[l]) l++; return l; };
export const UP_TIME = [0, 600, 1800, 3600];          // seconds on this ride before each upgrade stage
export const UP_NAME = ['Stock', 'Tuned', 'Race', 'Pro'];
export const upCost = (r, s) => Math.max(40, Math.round((r.coins || 160) / 4 / 10) * 10) * s;

export function rider(profile) {
  const p = profile || {};
  const R = (p.rider ||= { xp: 0, t: {}, up: {} });
  R.t ||= {}; R.up ||= {};
  return R;
}
// apply upgrade stage to a ride's tune: faster, grippier in the dirt, climbs better, hops higher
export function tuned(S, stage = 0) {
  if (!stage) return S;
  const U = S.tune, k = 1 + 0.07 * stage;
  return { ...S, tune: { ...U, top: U.top * k, topDirt: U.topDirt * (1 + 0.1 * stage), topBoost: U.topBoost * k, accel: U.accel * (1 + 0.09 * stage), gripDirt: U.gripDirt * (1 + 0.08 * stage), climb: U.climb * (1 - 0.07 * stage), ...(U.hop ? { hop: U.hop * (1 + 0.04 * stage) } : {}) } };
}
