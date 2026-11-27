# Wasatch Realm — notes

Low-poly 3rd-person RPG on the **real terrain of Salt Lake + Utah County** (Three.js + Vite).
Gather, craft, fight, quest, talk to (optionally AI-driven) NPCs. Target: CrazyGames-style web game.

## Run
```
npm start          # everything: game + AI server + Kokoro voices + Whisper ears (http://localhost:5173)
npm install
npm run dev        # game at http://localhost:5173
npm run ai         # (optional, 2nd terminal) AI NPC server on :8787 — needs ANTHROPIC_API_KEY
npm run ai:mock    # AI server with canned replies (no key, no cost) — for testing the chat UI
npm run build      # static bundle in dist/
npm run serve      # AI server + serves dist/ (one process for hosting on a VPS)
npm run server     # AI + voices only (Kokoro from ~/kokoro/bin/python; KOKORO_PY to override)
node tools/flow7.mjs <outdir> <mic.wav>  # lead-me / Study Time / push-to-talk test (fake mic)
npm run bake-voices  # pre-record all scripted lines into public/voices (re-run after editing dialogue)
npm run dem        # re-download + re-bake elevation (only if you change the map bounds)
```
Without the AI server the game works fully; the "Say something…" option just doesn't appear.

Test URL params: `?auto=1` skip menu · `?fresh=1` ignore save · `?town=alta` spawn at a town · `?hour=21` · `?touch=1`.
Headless tests (dev server on :5199): `node tools/flow.mjs <outdir>` (tutorial quest, crafting, combat),
`tools/flow2.mjs` (fishing, AI chat, shop, waystones, night), `tools/flow3.mjs` (boss, death, perf), `tools/jitter.mjs` (camera stability).

## Learning layer (school you don't notice)
See **LEARNING.md** for the design. Code: `src/learn/` (curriculum, learner engine, generators, data banks, world hooks,
visuals, read-aloud, pets) + `src/ui/challenge.js` (problem card) + `src/ui/profiles.js` (players + parent dashboard).
Standards sources: `reference/utah-grade-2-3-standards.md`. Content check: `node tools/learn-test.mjs`.
Headless tests: `tools/flow4.mjs` (puzzle, board, lore stone, study, Wren quest, paths, dashboard, picture gallery),
`tools/flow5.mjs` (delivery errand + AI tutor; needs `npm run ai:mock` on :8787).
Close reading at Lore Stones: `src/ui/reading.js`, test `tools/flow9.mjs`. Skye menu test: `tools/flow8.mjs`.
Engagement loop ("Spark": streak, combo, daily quests, chests, Sticker Book `B`, Skye's hats, the daily story *Skye's Secret*,
Lesson Complete, Skye's 3-2-1 auto-continue): `src/learn/spark.js` + `src/ui/spark-ui.js` + `src/learn/data/{stickers,story}.js`;
state lives in the learner save under `spark`. Test: `tools/flow10.mjs` (fresh player's first minute through end of day).
Ages: `src/learn/stage.js` (stages + `pref()`), bands in `learner.js` (`inBand`/`fit`), K content `gen/k.js` + `data/kbank.js`, grades 4-8 `gen/math2.js` + `data/upper.js` + `data/passages2.js`. Test `tools/flow12.mjs`. `?auto=1&fresh=1&grade=0&age=5` makes a kindergarten tester.
Gotcha: anything that speaks (voice.say) during a reading or story cancels it; ambient Skye lines must check `challenge.open` / `sparkUI.open`.
Skye as a guide (test `tools/flow11.mjs`): `src/learn/nav.js` (A* on a 2 m grid around colliders/water/cliffs, roads preferred;
she flies ~6 m ahead along the path), the spotter in `guide.js` (`spot()`: danger, hurt, new town,
summit, Lore Stones, animals to study, quest givers, quest trees/rocks, the feather beam, time of day, Utah facts; parent setting
*Skye talks*), every templated sentence in `src/learn/data/skye-talk.js`. The voice plays lines as runs of pre-recorded
sentences (`voice.plan`), so she's heard even without the voice server; only the child's name needs `npm start` (live voice).
Controller: `src/game/gamepad.js` (world: sticks + buttons -> the same key events; menus: D-pad highlight, A press, B back).
After editing story/sticker/Skye text: `npm run bake-voices` (one old line, "Which word describes Brann best?", fails in Kokoro and falls back to live voice).
Profiles: title screen → pick or create a player (each has its own save `wasatch-realm-save-v3:<id>`).
Parents: 👪 button → 4-digit PIN → dashboard. `?auto=1&fresh=1` makes a throwaway "Tester" (age 8, grade 2; add `&grade=3`).

## Parent player + rides (real-life unlocks)
`src/game/vehicles.js`: **RIDES** ladder (scooter → bike → trail bike → canoe → 2025 Tacoma), each unlocked by a real-life
milestone a parent confirms in the 👪 dashboard ("✔ They did it for real"; stored as `profile.unlocks[id] = date`).
Only the Tacoma has a model so far (`built: true`); the rest show in the garage as goals.
Parent player: dashboard → "＋ 👪 Parent player" (role `parent`, stage `adult` in stage.js, 1.1× size, optional beard,
starts with the Tacoma, picking that card asks for the PIN). Truck: E get in/out · R call it to you · Shift+R garage ·
W/S gas/brake-reverse · A/D steer · Space handbrake drift · Shift boost (refills from drifts + air) · F horn.
Controller: RT gas, LT brake, B boost, A drift, R3 horn, X get out. Touch: stick drives, 🔥 boost, ↯ drift, 📯 horn.
Physics notes: velocity stays in world space while the nose turns (that's what makes slides); vertical is ballistic over
the 4-wheel-averaged ground with extra grip "downforce" so facets don't hop it; fast hits (>16 u/s) knock trees over
(stump, regrows in ~60-90 s); bushes are pass-through; water deeper than 2.3 stops it. Skye rides in the bed.
Truck model is scaled by `TRUCK.K` (1.35) because the people are chunky. Test: `node tools/flow13.mjs <outdir>`
(`?auto=1&fresh=1&parent=1` = parent tester with a parked truck).

## Controls
WASD · Shift sprint (stamina) · Space jump/swim · E interact · Q study · Click/F attack · I pack · G gear · K skills · P paths · J quests · M map · C cape · Shift+T skip an hour · Esc menu.

## Systems (src/)
| file | what |
|---|---|
| `world/terrain.js` | heightmap, biome colouring, chunked mesh |
| `world/towns.js` | **TOWNS / PEAKS / PIT / SALTAIR (real lat/lon)**, A* canyon roads, buildings, crafting stations + waystones per town |
| `world/vegetation.js` | trees/rocks/ore veins, instanced + LOD, harvest nodes |
| `player/character.js` | humanoid builder (outfits, hats, beards, skirts), merged limbs, all animations |
| `player/controller.js` | movement, stamina, swim, rigid camera boom (lifts over hills, shortens for buildings) |
| `game/items.js` | every item (tools, weapons, armour, food, ores, quest items) |
| `game/skills.js` | 10 skills, RuneScape XP curve (1-99) |
| `game/player.js` | pack (28 slots), gear, bank, coins, health, save/load |
| `game/gathering.js` | **tables: TREES / ROCKS / FISH (level + xp)**, ActionRunner, fishing spots |
| `game/crafting.js` | **RECIPES** (smelt, smith, cook, craft), campfires, SHOPS |
| `game/creatures.js` | **CREATURES** (wildlife, bandits, bosses), AI, spawning, camps, player combat |
| `game/quests.js` + `data/quests.js` | quest engine + **all quest content** and PLACES |
| `game/npcs.js` + `data/npcs.js` | **named NPCs (persona, lines, outfit)** + villagers, routines |
| `game/dialogue.js` | dialogue trees, quest hand-ins, AI free-talk + validation of AI quests |
| `game/ai.js` + `server/ai-proxy.mjs` | AI NPC client + server (Claude, structured JSON output) |
| `game/travel.js` | waystone attunement + fast travel |
| `ui/hud.js` `ui/panels.js` `ui/overlay.js` | HUD, minimap/world map, sfx + ambience; side panel & modals; name tags/hp bars/splats/waypoint |

Everything tunable is plain data at the top of those files (bold above).

## Progression (as built)
- Skills: woodcutting, mining, fishing, foraging, cooking, smithing, crafting, firemaking, combat, vitality.
- Tool tiers bronze → iron (lvl 10) → steel (25) → Bonneville crystal (main quest). Tools work from the pack.
- Trees: pine 1, oak 10, aspen 20, fir 30, maple 40. Ores: copper/tin 1, iron 15, silver 20, coal 30, gold 40.
- Fish (Utah Lake): carp 1, white bass 10, catfish 20, walleye 30, cutthroat 45; brine shrimp in the Great Salt Lake.
- Combat level = (2×combat + vitality)/3; max HP = 3×vitality. Creature difficulty colours names yellow/orange/red.
- 25 authored quests: tutorial, 6-part main story "Echoes of Bonneville", 18 side quests. AI NPCs can add small "rumor" quests (validated + clamped in `dialogue.js`).

## AI NPCs
`server/ai-proxy.mjs` uses `claude-opus-5-5` (override with `NPC_MODEL`), low effort, JSON-schema structured output
(reply + optional quest whose target is an enum of real item/creature ids), server-side refusal fallback, prompt-cached lore.
Key stays on the server; per-IP rate limit 20/min. The startup check calls the Models API; if the key is bad, AI is disabled.
Each line costs roughly a fraction of a cent; for CrazyGames you'd host `npm run serve` somewhere (see hosting-plan memory).

## Ideas / next
NPC voices (local TTS), player housing, more bosses + dungeons (mine interiors), boats on Utah Lake, Jordan River,
seasons/weather, CrazyGames SDK, multiplayer.
