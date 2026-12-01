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

## Title screen, character creator, players
Look = "Trailhead" (2026-11-27, last layer of style.css): Zilla Slab headings, Figtree text, night-slate panels with gold
trim and topo contours, chamfered sandstone buttons, paper pages for anything kids read. `src/ui/art.js` draws low-poly SVG
art (story vistas per chapter, faceted badges, the chest) instead of emoji. Who plays how:
(Since 2026-11-28 there's no mode choice: under 16 = student, 16+ = adventurer, see "One world" below. body.adventure hides
the trail, stickers, study, Paths, NPC puzzles.) `?age=18` makes an adventurer auto tester.
Skye levels (Settings → Skye, per player, `settings.skye`; `skyeLevel()` + `SKYE_LEVELS` in learn/stage.js): light (text only, quiet,
no read-aloud; default for Adventure/teens/adults), medium (speaks her own lines, not her running commentary), heavy
(everything; young kids). Pre-readers always hear questions. Adventure players keep Skye as a scout (guide.spk = no school).
Picking a player dives the camera from the flyover to the player (`Title.diveUpdate`). Test: `tools/flow15.mjs`.
- Title (`src/ui/title.js`): the camera flies around Utah Valley at golden hour behind the menu; logo, player cards with
  3D portraits (`src/ui/stage3d.js` `portrait()`), ✏️ edit look, bottom bar (How to play / Settings / Parents / Full screen).
  The same `#menu` is the pause menu (`.paused`: Resume + the bar, blurred game behind).
- Creator (`src/ui/creator.js`): full screen, live spinnable preview (`Preview`), tabs Me / Body / Face / Hair / Outfit / Extras,
  🎲 Surprise me. All options + palettes live in `src/player/looks.js` (`toCharacter()` turns a saved look into a Character
  outfit). Character options: build, height, eyes, smile, freckles, blush, glasses, 13 hair styles, beards, tops
  (tunic/hoodie/jacket/vest/overalls/dress), 15 hats, scarf, backpack, cape colour.
- Storage: profiles `wasatch-profiles-v2`, saves `wasatch-realm-save-v4:<id>`. Older keys are deleted on load (the
  pre-launch reset, 2026-11-26). The parent PIN is kept. Dashboard has "Start over: delete every player".
- Key hints along the bottom fade after a couple of minutes; `?` / F1 toggles them.
- Test: `node tools/flow14.mjs <outdir>` (title flyover, creator tabs, look in game, pause menu, portrait, edit look, phone).

## Rides (real-life unlocks) + parent player
`src/game/vehicles.js`: **RIDES** ladder (scooter → bike → trail bike → canoe → 2025 Tacoma), each unlocked by a real-life
milestone a parent confirms in the 👪 dashboard ("✔ They did it for real"; `profile.unlocks[id] = date`). Built: scooter,
bike, trail bike, Tacoma. The canoe is listed but not built yet.
**SPECS** holds each ride's model builder, handling (`tune`), seat, camera and collision. `Ride` = one vehicle (model +
physics + pose); `Garage` = which you own, which you're on, HUD, sound, input, chase camera, save/load (`garage.cur`, `garage.ride(id)`).
- Keys: R hop on (calls your last ride to you) · Shift+R garage (pick a ride, paint bikes) · E get on/off ·
  W/S gas-pedal/brake · A/D steer · Space: truck drift / bike hop · Shift: truck boost / pedal hard (uses stamina) · F horn/bell.
  Bikes: A/D in the air spins (360 / 720 / FAKIE 180 tricks). Controller: RT gas, LT brake, B boost, A drift/hop, R3 horn.
- Truck ~120 mph on roads, ~165+ boosting (speed lines); knocks trees over at speed. Bikes are scaled to the rider (`K`);
  the trail bike climbs much better (`climb`). Skye rides in the truck bed / on the bike's rear rack.
- Skye's cards wait until you stop riding (spark-ui `pump`). Physics notes: velocity stays in world space while the nose
  turns (slides); vertical is ballistic over the wheel-averaged ground with extra downforce while grounded; landing always
  runs on the air→ground switch (that's where tricks are scored).
- Parent player: dashboard → "＋ 👪 Parent player" (opens the creator, role `parent`, stage `adult`, starts with the Tacoma,
  PIN to play or edit). Tests: `tools/flow13.mjs` (all rides), `tools/rides-shots.mjs` (side-on model shots).

## Going live (public site): AI chat OFF
- `npm run build:public` (VITE_PUBLIC=1): AI chat, the AI tutor and push-to-talk are off in the code, whatever the server
  says; the parent dashboard shows "AI conversations are switched off on this site". Upload `dist/` anywhere (every path is
  relative, e.g. a `/realm/` folder). Saves stay in each visitor's browser.
- Optional server for live voices: `npm run serve:public` (`--public`): /api/npc, /api/tutor, /api/guide and /api/stt
  answer 403, ElevenLabs is never called (no names leave the server), only local Kokoro.
- `public/og.png` is the share picture (`node tools/og.mjs` remakes it).
- **LIVE at https://wasatchrealm.hetuu.net** (since 2026-11-27): Cloudflare tunnel `hetuu` -> 127.0.0.1:8795, systemd user unit
  `wasatch-realm` (sandboxed, `--public --serve ~/.local/share/wasatch/live`, no voice programs of its own: uses the local
  Kokoro/Chatterbox if running). Publish: `tools/deploy.sh` (public build to a temp dir, rsync to the live folder, restart).
  Public /api/tts: 12 lines/min per visitor, 2 at a time, 200 chars. Listed under Projects on hetuu.net. The edge worker in
  ~/projects/hetuu-site/edge shows the "right back" page when the PC is off.

## One world: school, then adventure (2026-11-28)
Everyone plays in ONE online world (server/mp.mjs; no more School World / Free Roam, no password). Who you are decides
what you can do, from the profile (`learn/stage.js` `grownUp(p)`: parent player or age 16+):
- **Students (under 16)**: a little school every day, then free adventure. "School before play" (`guide.study()`) is ON by
  default (`settings.studyMode` defaults to 'daily'; parents can pick school hours only or off). Today's goal = the Daily Trail
  (dailyPerSubject correct answers in all four subjects; plus optional minutes, default 0). Until it's met Skye leads lesson to
  lesson and rides, gathering, fishing, crafting, shops and the bank wait (`guide.blocks(activity)`; the tutorial and
  quests Skye leads to still work, except rides). Then: banner "🏕 Free adventure!", everything opens for the rest of the day.
- **Always visible**: the **School today** card under the minimap (hud.renderTrail: lessons done of total, a bar, the four
  subjects, what unlocks; turns green "Free adventure!" when done; click = My progress). **P = My progress** (today, Scholar
  level, streak, stickers, how much of their grade they've mastered per subject, Path cards). Player cards on the title show
  "📚 School today 9/16" or "🏕 School done today". Online name tags show 📚 At school 9/16 · 🎓 lvl / 🏕 Free adventure / 🧭 Adventurer.
- **Adventurers (16+, parent player)**: no school layer (g.adventure), Skye a quiet scout. The creator no longer asks "School or
  Adventure": age decides (`profile.mode` is gone). Setting a player to 16+ asks for the parent PIN when one exists
  (main.js grownCheck); the dashboard has an Age setting.
- **Online**: on by default (Play online panel: one tick box, `wasatch-online`; `?world=solo` for tests), auto-reconnects every 30 s.
  Kids: a nickname that's the same every time (hash of profile id), preset phrases + emotes only, never receive typed text,
  never in voice. 16+: own name, typed text (only delivered to 16+), shared clock skip (Shift+T), **push-to-talk voice**:
  every 16+ player with voice on (Settings tick `voice-on`) is in a WebRTC mesh with the other 16+ players (server relays
  signalling only between two grown players); the mic is requested on the first **hold Z**, the track is enabled only while
  Z is held (badge "🔴 Talking…", 🔊 on your tag for other 16+ players). HRTF panner, audible within 45 units. STUN only, no TURN yet.
- Server: 60 players, clamps speed/bounds, drops silent sockets after 30 s, one clock + shared campfires (120 s).
- Remote players show on their ride (truck/bike/scooter) and as blue minimap dots; T menu → Go to (teleport next to them).
- Passengers: E next to a parked 16+/anyone's Tacoma → "Ride with ..." (seat code driverId*8+seat); riding along isn't held by school.
- Tests: `tools/flow16.mjs` (kid + parent + 18-year-old: nicknames, text/voice rules, PTT audio level, tags, ride hold),
  `tools/flow17.mjs` (grown-up Skye light, T menu, Play online on/off).

## Towns, houses, interiors (2026-11-28)
- Houses (towns.js `house()`): thick two-slab roofs with overhang + barge boards, gable ends in the wall colour, framed
  plank doors, windows on all four sides, lanterns, door hoods, cabin porches. Stonework goes in its own builder/material
  (`this.stone`, detail.js mode 'stone' = irregular fieldstone); the old grid "stone courses" shader made plaster and
  timber look like brick and is gone. Plazas: detail.js 'flags' (voronoi flagstones).
- Roads + squares (2026-11-28, v2): world/paths.js bakes a 2048² distance-field texture (R: distance outside the
  paved surface, G: signed distance across the road for ruts, B: cobble amount, A: town square). The terrain shader
  paints from it (detail.js ROADS: dirt with ruts, pebbles, grassy crown, worn verge; domed cobbles + kerb in towns,
  fading to dirt by town.r+20; flagstone squares). Grass reads the same map (no blades on the road, shorter at the
  verge); terrain.roadAt(x, z) drives the truck's on-road grip. The terrain no longer paints road/plaza cells, and the
  grass colour map (mapImage(false)) has no roads (the minimap still does). Town ground = mowed lawn (terrain.lawn).
- Grass receives the sun's shadow map (ShaderMaterial lights: true + three's shadowmap chunks): you, trees and houses
  cast shadows on it like on bare ground.
- Truck radio (game/radio.js): one station per era, number keys like car presets: 1 40s, 2 50s, 3 60s, 4 70s,
  5 80s, 6 90s, 7 2000s, 8 2010s, 9 Now; 0 off (G is the Gear panel, don't use it). Touch 📻 steps up the dial.
  Stations from radio-browser.info (Classic Vinyl HD, the "-0N- <decade> on Radio" family, 181.FM Power 181), all
  HTTPS audio/mpeg, checked 2026-11-28. Numbers are ignored while a challenge/dialogue/panel is open (they answer
  there); Skye's cards let digits through while driving. Plays from the truck: muffled + fading outside (WebAudio when
  the station allows CORS, plain <audio> otherwise), paused past 70 units. Passengers hear the driver's station (`rd`).
  A dead station says so in chat; swap its URL in STATIONS.
- Scale (2026-11-28): characters are ~2.6 tall (with hat). Buildings are designed in old units and scaled by
  BUILD_SCALE (1.4) in their base matrix (towns.js `P()`, `S_()`, house K); towns grow by TOWN_GROW (1.3, planTowns
  sets town.r, keeps town.r0). Houses carry `K`; interiors build in design units and scale the room group by K
  (interiors.dl/dw convert). Placement: rings spaced 8*1.4, two offset passes, mountain camps get extra rings.
- Church (towns.js `church()`, towns only): nave with buttresses + stained glass, slate roof, rose window, stone bell
  tower (clock, open belfry + bell, spire, weathervane), arched double door, steps, flower beds, benches. Enterable:
  houses entry with `church: true` and `doorZ` (door isn't at d/2); interior = pews, runner, altar, stained glass,
  "Sit for a moment" heals. Keep, market stalls, wells, street lamps rebuilt too; stations scaled.
- Shops (game/shops.js): the first houses around each square, per TOWN_SHOPS (general, smith, bakery, inn, tackle,
  outfitter): awning, hanging sign (one canvas atlas, TownBuilder.buildSigns), own stock (panels.openShop(town, name, stock)).
- Interiors (world/interiors.js): every house except ruins. E at the door. The room is built on entry from the house's
  seed at y = ROOM_Y (3000) above the house (same x/z: minimap/online positions stay right; two players in one house
  see each other; mp.js hides remotes >300 units above/below you). Controller uses `room` (floor, walls, furniture,
  ceiling clamp); walls between camera and player hide (dollhouse). Homes: bed (nap = heal), fireplace, table, cat
  sometimes. Shops: counter + keeper (Trade), inn has Rest by the fire. Teleporting away closes the room; saves made
  indoors store the spot outside the door. Creatures can't hit you indoors; R (summon ride) is blocked.
- Colliders have heights now (base/top; houses also a gable roof profile): rides in the air pass over anything and land
  on roofs/rocks (colliders.surfaceAt); rides roll over things lower than `climb` (Tacoma 0.85, bikes 0.3).
- Town streets are cobbled (paths.js `cobbled()`: within town.r+12, fading to dirt by r+22; ghost towns stay dirt).
  detail.js 'flags' tells cobbles from flagstones by colour: blue a hair above red = cobbles.
- Indoors the post pass renders with night = 0 (no moonlight bloom/wash-out); the room lamp dims a little at night.
- Riding along (online): walk up to another player's parked Tacoma, E "Ride with …". Seat code = driverId*8 + seat
  (front passenger, back bench x3), sent as `seat` in state/snapshots. net.rideAlong() carries the passenger
  (main loop skips controller.update); E or the driver getting out puts you back on your feet.
- Online: position jumps >12 units are flagged as teleports; the server catches up at top speed instead of freezing a
  player who moved too far in one tick (before: anyone who jumped 14-60 units looked frozen to everyone else).

- Family home pass 2 (2026-11-30, world/home.js): no street/sidewalk/fences/front walk; the driveway runs straight
  out from the garage and continues as a dirt lane to the nearest trail (homePaved(roads), HOME.lane = its length);
  the mowed yard is an irregular patch (yardE) with a rough-grass ring so it fades into the hills. Deck is walkable
  (colliders.addPlatform with `step`: only counts from above, so you still walk under it on the patio; stairs and the
  slide are ramps via `top1`, the climbing wall `alongZ`; the trampoline has `bounce`), railings are `band` colliders
  (block only at deck height; player passes its feet as resolve()'s 5th arg). E spots on a house: `h.spots`
  (Sit and relax on the deck chairs, Go inside through the slider). Interiors: `h.custom(ctx)` builds a one-off room
  (mainFloor / basementFloor in home.js), `h.roomY` (basement at ROOM_Y - 80), `enter(h, spawn)`, `switchTo` (stairs),
  `exitTo` (slider -> deck), `h.label`, `h.doorMaxY`, `h.noLights` (no holiday lights). Test: tools/flow40-home.mjs.
- Signs for 16+ (learn/world.js readPlain): a reader window (modal 'sign'): mouse free, paragraphs in big type,
  Back / Read it to me / Next-Done, keys → Space Enter E next, ← back, Esc close. Any dialogue box on screen now frees
  the mouse (g.wantsMouse includes g.dialogue.wasOpen) and hideDialogue relocks.
- Town fixes (2026-11-30): jettied upper floors carry their own window offsets (were buried = "missing upstairs
  windows") and no longer share the back wall plane (flicker); cabin windows/doors sit outside the logs; trees and
  boulders never spawn inside a building, well or post (vegetation place(): veg.cleared counts them); night window
  glow 0.85 (was 1.5). Town screenshots: tools/shots-town.mjs <dir> <Town> [hour] [views].

- Home life (2026-11-30): controller.sitAt(x, z, yaw, lift) = sit until you move or jump (character emote 'sit'
  with hold + lift = seat height); deck chairs, both couches. hetu tv (world/tv.js, g.tv): both TVs play the
  hetuu.net/tv channels live; guide via our server GET /api/tv (hetuu.net has no CORS; cached 5 min), shows stream
  from archive.org into a <video> warped onto the room's screen corners with a CSS matrix3d (rooms register
  `screens` in their custom builder); remote = #tvremote (↑↓ channel, M mute, Esc); leaving the room turns it off.
  Kitchen (learn/do/kitchen.js, workshop kind 'kitchen', stove "Cook something"): eggs/pancakes/grilled cheese/cocoa,
  4 steps gather/mix/cook/serve, each from the child's skills (k.count, k.addsub, k.compare, m.multdiv,
  m.fractions, m.measure, s.matter) or ungraded practice (grown-ups); dish (items.js) goes in the pack.
  Test: tools/flow41-home-life.mjs (needs the API server on :8787 for /api/tv).

## Skye leading (2026-11-28)
- N is on/off: while she leads or counts down, N stops her (guide.dismiss()); otherwise N leads (Shift+N: something else).
- Walking/driving clearly elsewhere (30 units further from the target than the closest you got) stops her too.
- Either way she won't start leading by herself for 3 minutes (cool = 180), Study Time included. The ✕ Stop and
  "Not now" buttons do the same. Turning auto-leading off for good: parent dashboard "Skye moves on…" or Skye = Light.

## Voices
- Skye, the read-along narrator and the story narrator use **Chatterbox** (Resemble AI, MIT, free + local):
  `tools/chatterbox_server.py` on :8790, venv `~/.local/share/wasatch/chatterbox` (Python 3.12, torch 2.6 cu124,
  needs setuptools<81 for the watermark lib). Voice `cb_skye` = zero-shot clone of `tools/voices/skye_ref.wav`
  (11 s of her Kokoro voice), so she still sounds like Skye, just natural. Turbo model by default.
- GPU only if >2.6 GB is free (Hetu's llama-server + the browser usually leave ~2 GB on the 4 GB card), otherwise CPU:
  ~13-19 s per line, so recording everything (3,707 lines) takes ~13 h at nice 15.
  `npm run bake-voices -- --new-only` (resumable; starts the server itself). Started 2026-11-26.
- Until every line is recorded the game keeps the old Kokoro voice (`fb` in cast.js); bake writes `__voices_complete`
  into the manifest when done and the new voice switches on. Preview the recorded part: `?voice=new` (`?voice=old`).
- Live lines (the child's name): Chatterbox only if it runs on a GPU, else Kokoro. vite ignores public/voices (bake writes there for hours).
- ElevenLabs (`el_*`, cast.js EL_VOICES) still works in the pipeline but the account is 10k chars/month: unused.

## Graphics tiers (`src/world/post.js`)
low (phones: no post, no grass/shadows) · medium (MSAA target, bloom, colour grade + vignette) · high (+ pixel ratio 2,
4096 shadow map). Adaptive resolution in the main loop: below 50 fps the render scale drops 0.15 a second (to 0.6),
above 58 fps for 6 s it creeps back up.
World look (overhaul step 1, 2026-11-26): baked sky visibility per terrain grid point (`terrain.buildAO`, also darkens
trees in hollows and the grass/minimap colours), building bases darken toward the ground (towns.js flush), smoother
terrain colour bands (sage on dry benches, soft-edged scrub oak groves instead of per-face confetti, less facet jitter),
half-road edge triangles (no stair-step roads), and `src/world/detail.js`: shader detail on towns + terrain (stone courses
on grey walls, cobbles on plazas, shingle rows on roofs, faint grain; fades out by 90 units). `node tools/views.mjs <dir>`
renders eight fixed scenic shots (two of the sky) for before/after; add `weather=0.9` etc. as the query. Settings → Graphics, or `?gfx=low|medium|high`. Tried three's GTAO ambient occlusion: it blackened
the terrain at this world's scale (40 m/unit, 4.2 km far plane), removed; AO is a todo (baked vertex AO is the likely route).
Sky + weather (2026-11-27, `world/sky.js`): painted fbm clouds on the sky dome (lit/shade colours follow the sun),
sunset glow on the sun's side of the horizon, sun path 6:00-19:15 matched to the colour keys (no stars in an orange sky),
twinkling stars. `sky.weather` 0 clear .. 1 overcast drifts on its own (~90 real minutes per cycle); overcast dims the sun
and greys the sky; above ~0.8 it rains (streak box that follows the player, closer fog). `?weather=0..1` locks it for tests.
The lakes reflect the sky colours (`shared.uSkyTop/uSkyHor`) and get a glitter path toward the sun.
Nights/trees/towns pass (2026-11-27): moonlit nights (silver moon, slate sky, night desaturation in post.js grade,
softer bloom); windows lit per window (towns.js `win()`/`glass()`: dark ones go in the solid mesh, lit ones carry a tiny
colour offset the glow shader in main.js turns into brightness). Trees: `VARIANTS` in vegetation.js (3 seeded models per
main species), groves + saplings; Low uses variant 0 only. Houses: cross-bars, shutters, eaves, jetties, `yard()` props
(own seed per house; off on Low). `world/smoke.js`: chimney smoke from the 36 nearest lit chimneys (off on Low).
Emotes animate the character (`Character.emote`, T works in solo too for emotes).
Character options contact sheets: `node tools/looks-sheet.mjs <outdir>` (all hair/hats/tops/faces/capes).

## Controls
WASD · Shift sprint (stamina) · Space jump/swim · E interact · Q study · Click/F attack · I pack · G gear · K skills · P paths · J quests · M map · C cape · R ride · Shift+R garage · ? key hints · Shift+T skip an hour · Esc menu.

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

## Bigger map + town quests (2026-11-28)
- Map scale: 1 unit = 32 real meters (was 40), so the whole map is 1.25x bigger (about 3,820 x 3,690 units) and the
  mountains keep their shape (heights use the same scale). Elevation re-baked at 640x640 (`DEM_GRID`, default 640 in
  tools/fetch_dem.py; tiles cached in tools/tiles) so terrain cells stay ~6 units. Road map 2560². Saves store `mpu`;
  older saves (40) are moved to the same real spot on load (x, z times old/new, also parked rides). Everything is
  placed by lat/lon or relative to towns/peaks, and altitude rules work in real meters, so nothing else needed changing.
  Scene geometry ~2.67M triangles (was 2.16M), still 60 fps. Server bounds (±2000) still cover the map.
- Town quests: `src/data/quests-towns.js` (TOWN_QUESTS + TOWN_PLACES, merged into QUESTS/PLACES at the end of
  data/quests.js). 42 quests for the 22 town characters outside Provo (75 total), each town's run unlocking in order,
  built on real history (Timpanogos Cave 1887, Lehi Roller Mills, Pony Express, Geneva steel, Domínguez–Escalante 1776,
  Thistle slide 1983, Camp Floyd 1858, Stagecoach Inn, Mercur, Murray stacks, Bingham pit, Saltair, Alta avalanches,
  Silver Lake, Park City silver, Heber Creeper, Soldier Summit). Most runs have one `learn` step (questions at the
  player's level; counts toward a student's school day). New quest items in game/items.js (flour_sack ... baron_portrait).
- Quest places: new kind `ll` (real lat/lon). `ll` and `town` pickups step out in a spiral to dry, open, not-steep ground.
- Checks: `node tools/quest-check.mjs` (all references), scratchpad qplay test (places, Skye targets, a full playthrough).

## Bigfoot boss + dodge (2026-11-28)
- `src/game/boss.js` (Bosses, g.bosses): boss fights with real mechanics; creatures with `def.ai` skip the normal AI
  (creatures.js hands them to g.bosses.update / updateDead / adjust / afterHit / defeated). Bigfoot (`CREATURES.bigfoot`,
  own low-poly model ~5.6 tall): telegraphed attacks drawn on the ground in red that brighten before they land:
  swipe (cone), pound (leap + slam circle + shockwave rings: JUMP them), boulders (circles; boulders stay 9 s),
  charge (lane; if he hits a tree/building/boulder/steep rock he's DAZED 3.6 s and takes double damage).
  Phases at 66%/33%: a roar (untouchable, shoves you), faster windups, 2 rings, 2-3 boulders, double swipe, red eyes.
  Scaled to the player: health = ~34 of your average hits (120..1400), hits = % of your max health (gentle x0.6).
  Leash: >70 away or KO -> he goes home and heals. Boss bar #bossbar; camera pulls back during the fight; Skye gives a
  one-time tip per attack. He never dies: sits, bows, walks off into the trees. Wins in player.flags.bigfootWins.
- Story (Kamas, Bigfoot Hunter Bertie; data/quests-towns.js): bf_tracks (3 footprint casts + measuring) -> bf_bait
  (bait, the clearing, fur; Bertie explains the fight) -> bf_face (the fight at `bf_lair`, east of Kamas toward the
  Uintas) -> Bigfoot's braid (+12 hp trinket), title "Friend of Bigfoot". After that: E at his stump = rematch,
  +15% health and +6% speed per win.
- Dodge roll (player/controller.js `dodge()`): X, right mouse, B on a controller, 🌀 touch button. 0.36 s burst,
  untouchable meanwhile (Combat.damagePlayer + boss hits), 0.75 s cooldown, 12% stamina. Walk-slow is Ctrl only now.
  controller.shake = screen shake. Test: `tools/flow18-bigfoot.mjs`.

## Skye in school time (2026-11-28)
- She leads by herself: whenever school is on and she isn't leading, the Next card counts down and she goes
  (guide.update, `schoolAt`). Every lead says how many lessons are left ("3 more lessons, then free adventure!").
- N / Not now during school = a one-minute break (not 3 minutes). Walking off: she calls you back (3 times) and keeps
  leading, then a 30 s break.
- She never talks over herself or anyone: guide.say queues a line while someone is speaking (bubble + voice
  together, at most 2 waiting, dropped after 14 s); ambient remarks (spot: towns, facts) are skipped; `now: true`
  (warnings, answers, things the player asked for, N) speaks at once. Test: `tools/flow19-skye-school.mjs`.

## 2x map (branch `map-2x`, 2026-11-29)
The whole land is twice as big each way (1 unit = 16 m instead of 32). Towns, buildings, trees and characters keep
their size; distances between them double. **One switch: `MAP_SCALE` in `src/world/terrain.js`** (1 = classic, 2 = big).
`?mapscale=1` / `?mapscale=2` in the URL overrides it for a quick compare. Saves record their scale (`mpu`) and are
moved to the same real place either way, so switching back and forth never loses anyone.
- Data: `public/data-x2` (1280 grid) is baked with `DEM_OUT=data-x2 DEM_GRID=1280 python3 tools/fetch_dem.py`
  (then `git checkout tools/preview.png`). The classic map still loads `public/data`.
- Terrain LOD (only when MAP_SCALE > 1): far ground is half resolution in 2x2-chunk blocks; blocks within ~260 units
  are rebuilt at full resolution (one block per frame, ~5 ms). Full-res edges follow the half-res line, so no cracks.
- Things that scale with it: AO reach, ore scatter count, road texture (4096), fog distance (x1.25), Skye's "cook what
  you have" distance. Server position clamp is ±4000 (fits both).
- Cost on the GTX 1650 Super: 12.3 ms/frame vs 9.7 classic (both had a per-frame scene-walk fix: vegetation chunks are
  now grouped), load ~9.5 s vs ~5 s, ~380k trees vs 107k.
- To go back for good: set MAP_SCALE to 1 (or just don't merge the branch: `git checkout main`).

## Age Rules batch 2 (2026-11-30): young main story + starter quests
- mq2–mq6 young: no fights (glowing glass `pickup` on Timp/Nebo/Lone/Twin), Josiah's net from 3 copper ore, Saltair
  `visit` with `done:` (a line Skye says when a step finishes; game/quests.js advance()). 34 more young versions; 21 quests
  `young: { hide: true }` (fighting, smelting, silver, reading riddles/notes/directions, multiplying). `node tools/check-age.mjs pre`.
- K/1st: bandit camps don't start fights (creatures.js gentle), fruit has no level gate (gathering.need()).
- curStep clamps to the last step when a quest switches to a shorter version mid-way.
- Test: tools/flow44-young-story.mjs (whole young main story as a kindergartner).

## Play log (2026-11-30)
- src/learn/playlog.js (g.playlog) writes learner.s.diary (in the save, so it rides the family backup): say (+c cut off,
  h ms heard), talk (s secs, early, tp taps), offer/yes/no, step, qd, stuck (4 and 10 active min), away (2+ min idle,
  with what was on screen), acts/act, card, story/storyx, lead, die. playlog-report.js tells it in plain words with
  trouble spots; parent dashboard "📝 Play log"; `node tools/playlog.mjs <name> [--days N] [--all]` on the server.
- guide.js: a "Next up" countdown that waited out a talk re-checks next(); quest changes cancel it (was leading a kid
  back to Wren right after she said Yes). Test tools/flow45-playlog.mjs.

## Gear overhaul, part 1 (2026-11-30): wardrobe, coins for learning, RuneScape-style level-ups
- game/gear.js: GEAR catalog (hat/outfit/back/feet/hand/pet/trail, themes animal/sparkle/dino/bug/explorer), every piece
  upgrades bronze→silver→gold→rainbow (TIER_PRICE ×1/3/8/20, TIER_LEVEL Scholar 1/3/6/10; adventurers: avg skill level).
  Wardrobe {owned:{id:tier}, worn:{slot:id}} in player save; look fields g_<slot>="<id>-<tier>" (server LOOK_KEYS allow them).
- player/gearlook.js draws it (gearOutfit before the body, dressUp after; c.gearFx animations); learn/pets.js new pets
  (kitten puppy dino ladybug butterfly pony) + tier collars; game/style.js (g.style): apply() rebuilds the character +
  sends look, powers (controller.gear speed/jump/glide, night light, pet finder coins every ~2-3 min), trails particles.
- ui/wardrobe.js (O or 👗): 3D try-on, buy/wear/upgrade, "Earn coins" -> Skye leads to a lesson. learn/rewards.js: coins
  per answer (3 clean / 2 first try / 1, +level/3, 0 if rushed, × coin gear) flying into the purse (hud.coinBurst).
- game/unlocks.js: what each skill level unlocks (from the real tables); hud.levelCard shows it on level-up.
- Quest rewards can include gear {id, tier}; K/1st story quests give gear (data/quests.js YOUNG_GEAR).
- Test tools/flow46-wardrobe.mjs.

## Family Adventures (2026-11-30): game/adventures.js (g.adv, U / 🎪)
- Seven scenes that pop up right where you are: chickens, dino (dig + numeral/dots bone puzzle + skeleton rises/roars),
  bugs (catch + "how many ladybugs?"), bunny (carrots, feed, it hops home to its family), eggs (in number order),
  rainbow (colors in order build the arc), treasure (two-person stone gates; solo: Skye stands on the other stone).
- Online: host sends 'start' (origin packed in i, seed with extra-player count in its low 3 bits); every critter moves
  on seeded paths; 'got' i / 'sync' bitmask between teammates (server/mp.mjs party e:'adv'); invites carry adv id
  ("Dad wants to play Chicken Chase with you!"). Grown-ups get a rotating coaching idea on the card.
- Chest: coins (+10 together) and a gear prize the first time each day (theme pick, else a free tier upgrade).
- learn/rewards.js: ❤️ family bonus ×1.5 near a grown-up online. Skye offers adventures to young players when school is
  done (adv.offer) and holds her Next-up/story while an adventure (and its prize card) is on.
- Test tools/flow47-adventures.mjs (solo all seven + Dad/kid online).

## A world you can touch + real time/weather (2026-11-30)
- world/playworld.js (g.play): a playground in ~33 towns (findSpot: open, off-road, flat; swings, slide, seesaw (Skye
  takes the other end solo), merry-go-round, duck/pony spring riders, sandbox treasure, wishing well, fountain, benches).
  Rides move controller.seat (seat.play). Nature generated per 36-unit cell in a ring around you (seeded): flowers
  (smell/pick -> 'bouquet' item, give via T menu), rocks (flip: bugs), puddles, leaf piles, feathers, treasures, fairy
  rings, birds that fly off, ducks to feed, fireflies at night.
- game/naturebook.js (g.nature, 📗): collection log, 5 pages / 42 entries, coins + page prizes (gear).
- game/toys.js (g.toys, Y): bubbles, kickball, kite, frisbee (pet fetches), sparkler, jump rope; gear slot 'toy'.
  Online: server/mp.mjs 'toy' (k word + numbers, to players within 160, rate-limited).
- world/weather.js (g.realWx): sky follows the real America/Denver clock with today's sunrise/sunset mapped to the sky
  keyframes; /api/weather (server, Open-Meteo for 40.30,-111.70, 10-min cache) drives cover/rain/snow/fog + #wxchip.
  ?hour, ?weather, ?season or ?realtime=0 turn it off (tests). Skye mentions it only when nothing else is happening.
- Test tools/flow48-realworld.mjs.

## Smart HUD + house fixes + Thalia's room (2026-11-30)
- ui/smarthud.js (g.smart): one dock (🎒 🪙 👗 🎪 📗 ☰) with badges (can afford gear / prizes today / new finds), ☰ drawer
  for everything else; no key bar (hints-off; ⌨️ Keys in the drawer or ?); vitals only when not full or fighting;
  coords hidden; tracker hidden while Skye's card shows the same; chat trimmed (young: 2 lines). Weather chip under the clock.
- House TVs are shared: server/mp.mjs 'tvs' {k: room seed, on, ch} kept in tvState and sent in welcome; tv.js share()/
  onShared()/applyShared(); leaving a room only darkens your own screen.
- Porch roofs slope the right way (home + every cabin); home porch/step are platforms, posts/railing/flower beds/round
  bed/rock rows are solid; cabin porches walkable; churchyard beds + benches and front-yard bushes solid.
- world/bedroom.js: Thalia's room behind the basement bedroom door (HOME.bed): canopy bed (lie down), TV + beanbags,
  gaming PC (ui/minigame.js Star Catcher), closet = wardrobe, toy box = toys tab, bookshelf = Skye's story, fish tank,
  easel, dollhouse, LED strips, glow stars, party lights.
- controller.setFirstPerson(on): first person while seated (couches, beanbag, bed), scroll = zoom (fpFov 22-75).
- Tests: tools/flow49-house.mjs; flow26 snoozes the story (a paused Next-up countdown now re-checks next()).

## Smart TV + Thalia's room v2 (2026-11-30)
- TV picture now sits BEHIND the canvas (#tvscreen z-index -1, body background transparent, renderer alpha:true +
  clearAlpha 1); tv.syncHole() puts a see-through (alpha 0, NoBlending) quad on the screen corners, so people in front
  of the TV are drawn over it. post.noBloom while a hole is up (bloom would bleed into it).
- Smart TV (world/tv.js): Home / hetu tv / YouTube tabs; YouTube via /api/yt/search (server: python3 -m yt_dlp
  "ytsearch24:q" --flat-playlist -J, no shell, cached 30 min, rate-limited, kid=1 drops titles with bad words), played in
  a youtube-nocookie iframe in the warped box (postMessage commands: play/pause/setVolume); kids K/1st get 12 picture
  tiles only (parent dashboard "YouTube on the house TVs": tiles / search / off); full screen (⛶ / F, Esc out).
  Shared TV state carries yt id + start time (server 'tvs' {yt, at}).
- world/bedroom.js v2: room 11×9, bed faces a 3 m TV on the right wall, door clear; light modes (Cozy, Rainbow, Party
  + disco ball + floor spots, Galaxy, Ocean, Sunset, Off) drive 48 LED segments, 4 wash lights, the room light and
  sky.roomDim; name sign; claw machine (2 coins, plushies saved in flags.plush show on the shelf); piano (teaches
  Twinkle Twinkle); karaoke (YouTube kids karaoke + party mode); egg chair (sways); teepee; mini fridge; lava lamp.
  ui/roomfun.js has the piano, claw machine and light picker. Lying in bed = first person zoomed on the TV.

## Room v3 + TV channels (2026-11-30)
- controller: scroll all the way in = first person anywhere (setFirstPerson(on,'scroll'); stays until you scroll out
  past the widest fov); seat first person ends when you get up.
- Smart TV: 📡 Channels (tv.js CHANNELS: MTV-style curated YouTube searches that autoplay; YouTube 'listening'
  postMessage -> onStateChange 0 = next), 🎵 Music (radio STATIONS via WebAudio analyser -> visualizer canvas on the
  TV), tv.ambient(t) {lvl, bass, pal} = real FFT for music, beat + thumbnail palette (i.ytimg CORS ok) for YouTube.
- Bedroom: 🎬 Cinematic light mode (dark room, LEDs/wash lights follow tv.ambient), 🎬 Movie night button, real mini
  fridge (ui/roomfun.js fridge: Dr Pepper etc., new items in game/items.js), snack shelf + popcorn maker, vanity
  makeover (creator), Peanut the hamster, beanbags sit from any side.

## Young chatter fixes (2026-11-30, from Talia's play log)
- The log's "long talk" was mostly her own play: piano keys read out on hover ("4F"), claw "DROP!", 24× "Yum!".
  playlog.js tags `r:1` on hover-to-hear lines and short (<=4 words) lines within 800 ms of a tap/key; the report
  leaves them out of long-talk runs and cut-offs. Old diary entries have no `r`, so old sessions still over-count.
- `[data-nosay]` turns off hover-to-hear inside an element (piano keys, claw DROP). Snack "Yum!" once per 4 s.
- Young (pre/early) far trips (>700 m): Skye says T.flyYoung and flies them to the town (travel.go), no waystone
  attunement or map needed; then leads the rest of the way. Test tools/flow50-young-chatter.mjs.
