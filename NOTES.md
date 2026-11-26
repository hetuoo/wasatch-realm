# Wasatch Realm — notes

Low-poly 3rd-person exploration/gathering game on the **real terrain of Salt Lake + Utah County**
(Three.js + Vite, no backend). Target: CrazyGames-style web game.

## Run
```
npm install
npm run dev        # http://localhost:5173  (vite --host also exposes it on the LAN)
npm run build      # static bundle in dist/  (this is what gets uploaded)
npm run dem        # re-download + re-bake elevation (only if you change the map bounds)
```
URL params for testing: `?auto=1` (skip menu) `?town=alta` (spawn at a town) `?hour=21` `?touch=1`.
Headless screenshot: `node tools/shot.mjs "auto=1&town=orem" out.png 3000 "<js to eval>"` (needs dev server on :5199).

## Map data
`tools/fetch_dem.py` pulls AWS Terrain Tiles (zoom 12) for lat 39.80–40.86, lon -112.30 to -110.86,
resamples to a 512×512 grid → `public/data/heights.bin` (float32 meters), `water.bin` (1 Utah Lake, 2 Great Salt Lake).
Lakes are flood-filled from a seed at a fixed level and carved into lakebeds.
Scale: 1 unit = 40 m horizontal, heights ×2.2. World ≈ 3050 × 2940 units.

## Code map
- `src/world/terrain.js` – heightmap, colouring rules (elevation bands, autumn scrub oak, snow), chunked flat-shaded mesh
- `src/world/towns.js` – **TOWNS / PEAKS / PIT lists (real lat/lon)**, town flattening, A* roads through canyons, fields, all building geometry
- `src/world/vegetation.js` – tree species, rocks, ore veins; per-chunk instanced meshes + LOD; harvest nodes
- `src/world/grass.js` – GPU grass/flowers sampling the heightmap in the shader
- `src/world/sky.js` – day/night keyframes, sun/moon, stars, clouds
- `src/world/water.js` – faceted lake shader
- `src/player/character.js` – the adventurer (primitives, procedural anims)
- `src/player/controller.js` – WASD/mouse/touch, jump, swim, camera boom
- `src/game/gathering.js` – **the leveling hook** (events + rules + inventory)
- `src/ui/hud.js` – minimap, world map, region banners, chat, inventory, sfx

## Leveling system hook-up
Everything flows through `src/game/gathering.js`:
```js
import { events, rules } from './game/gathering.js';
events.addEventListener('gather', (e) => { const { skill, item, type, node } = e.detail; /* add XP */ });
rules.canGather   = (node) => true | 'You need level 15 Mining';
rules.gatherTime  = (node) => seconds;   // make it faster with level
rules.depleteChance, rules.respawnSeconds
```
Skills emitted today: `woodcutting` (pine, fir, aspen, maple, oak, dead), `mining` (stone, copper, tin, iron, coal, silver, gold), `foraging` (berry bush, apple tree).
Ore placement: Copperton + Bingham pit = copper; Alta/Park City/Forest City = silver/iron/coal; Mercur = gold.
Also reachable at runtime as `window.game.events` / `window.game.rules`.

## Ideas not done yet
- leveling system (owner is designing it)
- CrazyGames SDK (ads/gameplay events), ambient audio (wind/birds/river), NPCs + quests in towns,
  Jordan River + Provo River, fishing on Utah Lake, enterable buildings, cooking/smithing at town stations
