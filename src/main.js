import * as THREE from 'three';
import { Terrain, M_PER_UNIT, DATA_DIR, MAP_SCALE } from './world/terrain.js';
import { TOWNS, planTowns, planRoads, planFields, TownBuilder } from './world/towns.js';
import { Vegetation } from './world/vegetation.js';
import { createGrass } from './world/grass.js';
import { Sky } from './world/sky.js';
import { createWater } from './world/water.js';
import { Character } from './player/character.js';
import { Controller } from './player/controller.js';
import { Colliders } from './game/colliders.js';
import { Gathering, Particles, ActionRunner, FishingSpots, rules } from './game/gathering.js';
import { events } from './game/events.js';
import { PlayerState } from './game/player.js';
import { Crafting } from './game/crafting.js';
import { Creatures, Combat } from './game/creatures.js';
import { Quests } from './game/quests.js';
import { NPCManager } from './game/npcs.js';
import { Dialogue } from './game/dialogue.js';
import { AIClient } from './game/ai.js';
import { Travel } from './game/travel.js';
import { HUD } from './ui/hud.js';
import { UI } from './ui/panels.js';
import { Overlay } from './ui/overlay.js';
import { ChallengeUI } from './ui/challenge.js';
import { ShopCounter } from './learn/do/counter.js';
import { Workshop } from './learn/do/workshop.js';
import { FORGE } from './learn/do/forge.js';
import { ORCHARD, OrchardField } from './learn/do/orchard.js';
import { BRIDGE } from './learn/do/bridge.js';
import { RUNES } from './learn/do/runes.js';
import { Notes } from './learn/do/notes.js';
import { Team } from './game/team.js';
import { Rescue } from './learn/do/rescue.js';
import { GARDEN, GardenBeds } from './learn/do/garden.js';
import { WEATHER, buildStation } from './learn/do/weather.js';
import { MUSEUM, COUNCIL } from './learn/do/civics.js';
import { Trails } from './game/trails.js';
import { Projects } from './game/projects.js';
import { autoBackup } from './net/backup.js';
import { Winter, WINTER } from './world/winter.js';
import { HOLIDAYS_P } from './learn/do/holidays.js';
import { KITCHEN } from './learn/do/kitchen.js';
import { planHome, buildHome, waveFlag, homePaved } from './world/home.js';
import { Profiles, SAVE_PREFIX, renderPicker, renderDashboard, pinGate } from './ui/profiles.js';
import { openCreator } from './ui/creator.js';
import { toCharacter } from './player/looks.js';
import { Title } from './ui/title.js';
import { Learner } from './learn/learner.js';
import { PlayLog } from './learn/playlog.js';
import { Style } from './game/style.js';
import { WardrobeUI } from './ui/wardrobe.js';
import { startRewards } from './learn/rewards.js';
import { Adventures } from './game/adventures.js';
import { PlayWorld } from './world/playworld.js';
import { NatureBook } from './game/naturebook.js';
import { Toys } from './game/toys.js';
import { RealWeather } from './world/weather.js';
import { SmartHUD } from './ui/smarthud.js';
import { LearnWorld } from './learn/world.js';
import { SUBJECTS } from './learn/curriculum.js';
import { tts } from './learn/tts.js';
import { Voice } from './learn/voice.js';
import { Spark } from './learn/spark.js';
import { SparkUI } from './ui/spark-ui.js';
import { Gamepad } from './game/gamepad.js';
import { stageOf, skyeLevel, grownUp } from './learn/stage.js';
import { T as SKYE_T } from './learn/data/skye-talk.js';
import { Guide } from './learn/guide.js';
import { Ears } from './learn/ears.js';
import { Post, defaultTier } from './world/post.js';
import { addDetail } from './world/detail.js';
import { buildRoadMap } from './world/paths.js';
import { Bosses } from './game/boss.js';
import { BigfootCountry } from './game/bigfoot-country.js';
import { Photos } from './ui/photo.js';
import { Interiors } from './world/interiors.js';
import { HetuTV } from './world/tv.js';
import { TagGame } from './game/taggame.js';
import { Radio } from './game/radio.js';
import { Garage } from './game/vehicles.js';
import { Net } from './net/mp.js';
import { Smoke } from './world/smoke.js';

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const loadBar = document.querySelector('#loading .bar'), loadStep = document.querySelector('#loading .step');
const step = async (pct, text) => {
  loadBar.style.width = pct + '%'; loadStep.textContent = text;
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
};


async function boot() {
  // graphics tier: low (phones), medium, high (ambient occlusion); ?gfx=low|medium|high overrides for testing
  const tier = ['low', 'medium', 'high'].includes(params.get('gfx')) ? params.get('gfx') : defaultTier();
  const lowGfx = tier === 'low';
  $('gfx').value = tier;

  const canvas = $('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: true });   // alpha: the TV picture shows through a hole in the scene (world/tv.js)
  renderer.setClearAlpha(1);   // anti-aliasing happens in the post chain (MSAA target)
  renderer.setPixelRatio(Math.min(devicePixelRatio, tier === 'low' ? 1 : tier === 'medium' ? 1.5 : 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = !lowGfx;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.3, 4200);
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    g.post?.setSize(innerWidth, innerHeight);
  });

  await step(5, 'Downloading the Wasatch…');
  // The map files are cached hard (Cloudflare keeps them a week), so they're fetched under a version taken from
  // meta.json (which is never cached): a re-baked map gets new URLs. If a file still comes back the wrong size
  // (an old copy from some cache), fetch it again bypassing every cache instead of building a scrambled map.
  const meta = await fetch(`./${DATA_DIR}/meta.json`, { cache: 'no-cache' }).then((r) => r.json());
  const ver = `${meta.grid}-${Math.round(meta.maxH * 1000)}`;
  const getBin = async (name, bytes) => {
    let b = await fetch(`./${DATA_DIR}/${name}?v=${ver}`).then((r) => r.arrayBuffer());
    if (b.byteLength !== bytes) b = await fetch(`./${DATA_DIR}/${name}?v=${ver}-${Date.now()}`, { cache: 'reload' }).then((r) => r.arrayBuffer());
    return b;
  };
  // heights come packed (tools/pack_heights.py): int16 decimeters above minH, as differences along each row (3x smaller)
  const NN = meta.grid * meta.grid;
  const [hbuf, wbuf] = await Promise.all([meta.h16 ? getBin('heights.d16', NN * 2) : getBin('heights.bin', NN * 4), getBin('water.bin', NN)]);
  let heights;
  if (meta.h16) {
    const d = new Int16Array(hbuf), N = meta.grid;
    heights = new Float32Array(NN);
    for (let j = 0; j < N; j++) { let acc = 0; for (let i = 0; i < N; i++) { acc += d[j * N + i]; heights[j * N + i] = meta.minH + acc / 10; } }
  } else heights = new Float32Array(hbuf);
  const terrain = new Terrain(meta, heights, new Uint8Array(wbuf));
  const colliders = new Colliders();
  const shared = {
    uTime: { value: 0 }, uSunCol: { value: new THREE.Color() }, uAmbCol: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uNight: { value: 0 },
  };
  const g = { scene, camera, renderer, terrain, colliders, shared, started: false, dead: false, params };
  window.game = g;
  g.lib = { THREE, Character, toCharacter };   // for test tools (looks-sheet, shots)
  g.towns = TOWNS;

  await step(15, 'Founding towns…');
  planTowns(terrain);
  planHome(terrain);   // the Highland rambler's lot, levelled into front + walk-out terraces
  await step(25, 'Surveying roads through the canyons…');
  const roads = planRoads(terrain);
  buildRoadMap(terrain, [...roads, ...homePaved(roads)]);   // roads + squares as a distance-field texture the ground and grass shaders read
  planFields(terrain);
  await step(38, 'Raising mountains…');
  terrain.buildMeshes(scene);
  terrain.buildDataTexture();

  await step(48, 'Building houses, keeps, forges and mines…');
  const townMats = {
    solid: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    stone: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    glow: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0xffc27a, emissiveIntensity: 0 }),
  };
  // windows at night: a third stay dark (decided per window in towns.js) and the lit ones vary (lamp, fire, a candle),
  // so towns look lived-in instead of every pane blazing the same orange
  townMats.glow.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // one random value per window: hash its colour rounded to whole 0-255 steps (hashing the raw interpolated
        // colour gave every pixel a different value, which looked like TV static)
        vec3 qc = floor(vColor * 255.0 + 0.5);
        float h = fract(sin(dot(qc, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        totalEmissiveRadiance *= 0.6 + 0.5 * h;
        totalEmissiveRadiance *= mix(vec3(1.0), vec3(1.0, 0.8, 0.6), step(0.75, h));   // some warmer, firelit`);
  };

  if (!lowGfx) {
    addDetail(townMats.solid);                                                  // plaster mottle, shingles, grain
    addDetail(townMats.stone, { mode: 'stone' });                               // fieldstone walls (only real stonework)
    addDetail(terrain.material, { mode: 'none', roofs: false, plaster: false, grain: 0.09, roads: { tex: terrain.roadTex, W: terrain.W, D: terrain.D } });   // roads, squares, ground grain
  } else addDetail(terrain.material, { mode: 'none', roofs: false, plaster: false, grain: 0, roads: { tex: terrain.roadTex, W: terrain.W, D: terrain.D } });
  const builder = new TownBuilder(terrain, colliders);
  builder.low = lowGfx;          // phones: no yard props
  g.home = buildHome(builder, scene);
  builder.buildAll(scene, townMats);
  g.interiors = new Interiors(g, builder.houses);
  g.tv = new HetuTV(g);   // hetu tv on the TVs in the family home
  const smoke = lowGfx ? null : new Smoke(scene, builder.chimneys);

  await step(58, 'Planting forests…');
  const veg = new Vegetation(terrain, colliders, shared);
  veg.low = lowGfx;              // phones: one model per species (fewer draw calls); positions stay the same
  veg.place();
  veg.addTo(scene);
  g.veg = veg;

  await step(70, 'Growing grass, filling lakes…');
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = colorCanvas.height = terrain.N;
  colorCanvas.getContext('2d').putImageData(terrain.mapImage(false), 0, 0);
  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.flipY = false;
  const grass = createGrass(terrain, colorTex, shared);
  grass.grass.userData.noAO = grass.flowers.userData.noAO = true;
  if (!lowGfx) scene.add(grass.grass, grass.flowers);
  { const w = createWater(terrain, shared); w.userData.noAO = true; scene.add(w); }
  g.sky = new Sky(scene, renderer, shared);
  g.post = new Post(renderer, scene, camera, tier);
  g.tier = tier;
  if (lowGfx) g.sky.sun.castShadow = false;
  if (tier === 'high') { g.sky.sun.shadow.mapSize.set(4096, 4096); g.sky.sun.shadow.radius = 2; }

  await step(80, 'Waking up the townsfolk…');
  g.player = new PlayerState();
  g.character = new Character({}, { showCape: false });
  scene.add(g.character.root);
  g.controller = new Controller(g.character, camera, terrain, colliders, canvas);
  g.controller.g = g;
  g.controller.g = g;
  g.hud = new HUD(terrain);
  g.hud.bind(g);
  g.particles = new Particles(scene);
  g.actions = new ActionRunner(g);
  g.gathering = new Gathering(g);
  g.fishing = new FishingSpots(terrain, scene);
  g.crafting = new Crafting(g);
  g.creatures = new Creatures(g);
  g.combat = new Combat(g);
  g.bosses = new Bosses(g);
  g.bigfootCountry = new BigfootCountry(g);   // the hunt's mood, wood knocks, footprints, the glimpse, the entrance, the drums
  g.photo = new Photos(g);
  g.quests = new Quests(g);
  g.dialogue = new Dialogue(g);
  g.ai = new AIClient(g);
  g.travel = new Travel(g);
  g.ui = new UI(g);
  g.overlay = new Overlay(g);
  g.rules = rules; g.events = events;
  g.SUBJECTS = SUBJECTS;
  g.challenge = new ChallengeUI(g);
  g.counter = new ShopCounter(g);   // learning by doing: the shop counter (learn/do/counter.js)
  g.workshop = new Workshop(g, { forge: FORGE, orchard: ORCHARD, bridge: BRIDGE, runes: RUNES, garden: GARDEN, weather: WEATHER, museum: MUSEUM, council: COUNCIL, holidays: HOLIDAYS_P, kitchen: KITCHEN });   // ...and the forge, the orchard, the footbridge
  g.orchardField = new OrchardField(g);   // the trees you planted for Hal, growing
  g.notes = new Notes(g);   // notes you act on, clue hunts
  g.rescue = new Rescue(g);   // Lost and Found: take a baby animal home (science)
  g.gardenBeds = new GardenBeds(g);   // the sun and shade garden by Juniper
  g.world = new LearnWorld(g);
  g.onPathLevel = (s, l) => g.world.onPathLevel(s, l);
  g.learner = new Learner({ id: 'none', grade: 2, settings: {} });
  g.voice = new Voice(g);
  await g.voice.init();
  tts.route = (text) => g.voice.say(text, 'skye');
  g.tts = tts;
  g.controller.onCancelAction = () => g.actions.cancel();
  g.controller.onAttack = () => g.combat.swing();
  g.controller.onDodge = () => { g.hud.sfx('whoosh'); const p = g.controller.pos; g.particles.burst(new THREE.Vector3(p.x, p.y + 0.2, p.z), 0xb8a07a, 6, 0.8, 0.3); };
  if (matchMedia('(pointer: coarse)').matches || params.has('touch')) g.controller.enableTouch();

  // first spawn: on the road just outside Provo's walls, looking at the city and the mountains
  const provo = TOWNS.find((t) => t.name === 'Provo');
  let spawn = { x: provo.x - provo.r - 11, z: provo.z };
  for (let a = Math.PI * 0.6; a < Math.PI * 1.6; a += 0.05) {
    const x = provo.x + Math.cos(a) * (provo.r + 11), z = provo.z + Math.sin(a) * (provo.r + 11);
    const k = terrain.idx(Math.round(terrain.gx(x)), Math.round(terrain.gz(z)));
    if (terrain.road[k]) { spawn = { x, z }; break; }
  }
  g.spawnPoint = spawn;
  g.npcs = new NPCManager(g);
  await step(88, 'Writing stories…');
  g.npcs.build();
  g.world.buildStones();
  g.guide = new Guide(g);
  g.spark = new Spark(g);
  g.net = new Net(g);
  g.tagGame = new TagGame(g);   // family tag games (online)
  g.trails = new Trails(g);
  for (const ev of ['keydown', 'pointerdown', 'touchstart', 'mousemove']) addEventListener(ev, () => (g._lastInput = performance.now()), { passive: true });
  g.projects = new Projects(g);
  g.winter = new Winter(g); g.WINTER = WINTER;
  g.team = new Team(g);   // co-op teams (game/team.js)
  g.sparkUI = new SparkUI(g);
  g.style = new Style(g);          // gear you can see, with powers (game/gear.js, game/style.js)
  g.wardrobeUI = new WardrobeUI(g); // the wardrobe & gear shop (O)
  startRewards(g);                  // coins for learning (learn/rewards.js)
  g.smart = new SmartHUD(g);        // one dock, a ☰ drawer, things shown only when they matter (ui/smarthud.js)
  g.nature = new NatureBook(g);     // 📗 the Nature Book (collection log)
  g.play = new PlayWorld(g);        // playgrounds in every town + nature you can touch (world/playworld.js)
  g.toys = new Toys(g);             // toys: bubbles, ball, kite, frisbee, sparkler, jump rope (Y)
  g.realWx = new RealWeather(g); g.sky.real = g.realWx;   // real Utah time and weather
  g.adv = new Adventures(g);        // family adventures (U): chicken chase, dino dig, bug safari… played together online
  g.playlog = new PlayLog(g);   // the play log for the parent dashboard (learn/playlog.js): after everything it listens to
  g.pad = new Gamepad(g);
  g.garage = new Garage(g);
  g.radio = new Radio(g);
  g.TOWNS = TOWNS;
  // back to looking around after a screen closes (called from the click/key that closed it, so the browser allows it)
  // pre-readers: rest on any button (mouse or controller highlight) and Skye says what it is
  {
    const AREAS = '#dialogue, #modal, #spark, #panel, #skye-bubble, #nextcard, #sparkbar, #menu, #profiles, #trail, #workshop, #tvremote, #wardrobe, #advmenu, #advq, #advcard, #naturebook, #moredrawer, #inventory, #tvremote, .roomfun';
    let hoverT = 0, lastEl = null;
    const hear = (el) => {
      if (!el || el === lastEl || !g.profile || !stageOf(g.profile).listen || g.voice.speaking === 'skye') return;
      const area = el.closest(AREAS);
      if (!area || el.closest('[data-nosay]')) return;
      const text = (el.dataset.say || el.textContent || '').replace(/[^\p{L}\p{N}'’ ,.!?-]/gu, ' ').replace(/\s+/g, ' ').trim();
      if (text.length < 2) return;
      lastEl = el;
      g.voice.say(text, 'skye', { hover: true });
    };
    addEventListener('mouseover', (e) => { const el = e.target.closest?.('button, [data-say]'); clearTimeout(hoverT); if (el) hoverT = setTimeout(() => hear(el), 450); else lastEl = null; });
    g.hearFocus = (el) => { clearTimeout(hoverT); hoverT = setTimeout(() => hear(el), 350); };
  }
  // ---- the mouse: ONE rule for the whole game. Whenever anything you click is on screen (questions, reading, lesson
  // screens, chests, menus, the map, the shop counter, workshops, chat...), the mouse is free; otherwise the world has
  // it. A check every frame lets go of a captured mouse if anything needs it, so two screens racing (the questions
  // closing as the Lesson Complete screen opens) can never leave you stuck with no cursor.
  // Alt = mouse mode at any time (tap again, or click the world, to look around again).
  g.wantsMouse = () => !!(g.challenge.open || g.ui.inMenus || g.wardrobeUI?.open || g.adv?.menuOpen || g.nature?.isOpen || g.smart?.moreOpen || !!document.getElementById('minigame') || !!document.querySelector('.roomfun') || !!g.tv?.full || !!document.querySelector('#creator.on') || document.getElementById('advq')?.classList.contains('on') || g.dialogue.wasOpen || g.tv?.remoteOpen || g.sparkUI.showing || g.hud.mapOpen || g.sayOpen || g.dead
    || g.freeMouse || g.notes?.open || g.team?.asking_open || document.getElementById('photo')?.className === 'show' || !document.getElementById('menu').classList.contains('hidden'));
  g.relock = () => { if (g.started && !g.wantsMouse() && !document.body.classList.contains('padmode')) g.controller.lock(); };
  g.ears = new Ears(g);
  g.title = new Title(g);

  // ---- profiles: each child has their own adventure and learning record ----
  const profiles = new Profiles();
  autoBackup(profiles);   // every player's saves -> the family backup on the game server (net/backup.js)
  g.profiles = profiles;
  g.controller.yaw = Math.atan2(provo.x - spawn.x, provo.z - spawn.z);
  g.controller.teleport(spawn.x, spawn.z);

  const applyProfile = (p) => {
    g.profile = p;
    const save = profiles.readSave(p.id);
    // a save from a different map scale: the same real place is at (x, z) * old / new (the map is centred on 0, 0)
    if (save && (save.mpu || 40) !== M_PER_UNIT) {
      const k = (save.mpu || 40) / M_PER_UNIT;
      if (save.pos) { save.pos.x *= k; save.pos.z *= k; }
      for (const r of Object.values(save.vehicle?.rides || {})) { r.x *= k; r.z *= k; }
      save.mpu = M_PER_UNIT;
    }
    g.learner = new Learner(p);
    g.learner.load(save?.learner);
    // 16+ and the parent player are adventurers: no school layer (no trail, stickers or Study Time; Skye is a quiet scout).
    // Everyone younger is a student: a little school each day (the Daily Trail), then free adventure.
    g.adventure = grownUp(p);
    document.body.classList.toggle('adventure', g.adventure);
    g.syncSkyeSetting?.();
    // rebuild the adventurer in this child's colours
    scene.remove(g.character.root);
    g.character = new Character(toCharacter(p.outfit || {}, p.role === 'parent'), { showCape: false });
    scene.add(g.character.root);
    g.controller.char = g.character;
    let pos = spawn;
    if (save?.player) {
      g.player.load(save.player);
      g.quests.load(save.quests);
      g.dialogue.history = save.hist || {};
      if (save.pos) pos = save.pos;
      if (save.yaw != null) g.controller.yaw = save.yaw;
      if (save.hour != null) g.sky.hour = save.hour;
    } else g.player.starterKit();
    g.player.name = p.name;
    g.style.apply({ send: false });   // worn gear on the character, powers on, the pet out
    const townParam = params.get('town');
    if (townParam) {
      const tw = TOWNS.find((t) => t.name.toLowerCase().replace(/\s/g, '') === townParam.toLowerCase().replace(/\s/g, ''));
      if (tw) pos = { x: tw.x + 2, z: tw.z + tw.r * 0.4 };
    }
    if (params.get('hour')) g.sky.hour = parseFloat(params.get('hour'));
    g.controller.teleport(pos.x, pos.z);
    // rides unlocked in real life: the truck stays where it was parked; a parent's first visit finds it at the roadside
    if (save?.vehicle) g.garage.load(save.vehicle);
    else if (g.garage.has('tacoma')) { const c = g.controller, r = { x: -Math.cos(c.yaw), z: Math.sin(c.yaw) }; g.garage.place('tacoma', pos.x + r.x * 6 + Math.sin(c.yaw) * 3, pos.z + r.z * 6 + Math.cos(c.yaw) * 3, c.yaw + Math.PI); }
    g.hud.renderQuickPack();
    g.hud._trailKey = null;
    return !!save?.player;
  };
  // the AI and the voice server may start after the page: keep checking quietly
  const checkServer = async () => {
    const ok = await g.ai.check();
    g.voice.setLive(g.ai.voices);
    g.ears.whisper = !!g.ai.ears && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
    if (ok && g.started && !g._aiSaid) { g._aiSaid = true; g.hud.chat('Some folk seem eager to chat — try "Say something…" when talking to people, or press H to ask Skye.', 'dim'); }
  };
  checkServer();
  setInterval(checkServer, 20000);

  // ---- knocked out / respawn ----
  g.knockOut = () => {
    if (g.dead) return;
    g.dead = true;
    g.actions.cancel(true);
    g.dialogue.close?.();
    g.ui.closeModal();
    g.controller.enabled = false;
    g.hud.sfx('ko');
    $('death').classList.add('on');
    setTimeout(() => {
      const town = TOWNS.find((t) => t.name === g.player.lastTown) || provo;
      const st = (town.stations || []).find((s) => s.type === 'waystone');
      g.controller.teleport(st ? st.x + 2.5 : town.x, st ? st.z + 2.5 : town.z);
      g.player.hp = g.player.maxHp;
      g.character.ko = 0;
      g.dead = false;
      g.controller.enabled = true;
      $('death').classList.remove('on');
      g.hud.chat(`You wake up in ${town.name}, a little bruised. Nothing was lost.`, 'dim');
    }, 3800);
  };

  // ---- interaction (E) ----
  let ePressed = false;
  addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (e.code === 'KeyE' && !e.repeat) ePressed = true;
  });
  const interact = () => {
    const pressed = ePressed; ePressed = false;
    if (g.garage.driving) { g.hud.setPrompt(null); if (pressed && !g.ui.modalOpen) g.garage.exit(); return; }
    if (g.passenger) { g.hud.setPrompt('<b>E</b> Get out'); if (pressed && !g.ui.modalOpen) g.net.unboard(); return; }
    if (g.dead || g.actions.busy || g.ui.modalOpen || g.hud.mapOpen) { if (!g.actions.busy) g.hud.setPrompt(null); return; }
    const p = g.controller.pos, out = [];
    if (g.room) { g.interiors.candidates(p.x, p.z, out); return showPrompt(out, pressed); }   // indoors: only the room's things
    g.interiors.candidates(p.x, p.z, out);
    g.npcs.candidates(p.x, p.z, out);
    g.world.candidates(p.x, p.z, out);
    g.quests.candidates(p.x, p.z, out);
    g.adv.candidates(p.x, p.z, out);
    g.play.candidates(p.x, p.z, out);
    g.crafting.candidates(p.x, p.z, out);
    g.bosses.candidates(p.x, p.z, out);
    g.bigfootCountry.candidates(p.x, p.z, out);
    g.notes.candidates(p.x, p.z, out);
    g.tagGame.candidates(p.x, p.z, out);
    g.rescue.candidates(p.x, p.z, out);
    g.gathering.candidates(p.x, p.z, out);
    g.garage.candidates(p.x, p.z, out);
    g.net.candidates(p.x, p.z, out);
    showPrompt(out, pressed);
  };
  const showPrompt = (out, pressed) => {
    const st = g.room ? null : g.world.studyNear;
    const study = st ? `<small class="study"><b>Q</b> 🔍 ${g.world.studied(st.id) ? 'Study again' : 'Study'}: ${st.name}${g.world.studied(st.id) ? '' : ' ✨'}</small>` : '';
    if (!out.length) { g.hud.setPrompt(study ? study : null); return; }
    out.sort((a, b) => a.d - b.d);
    const best = out[0];
    g.hud.setPrompt(`<b>E</b> ${best.label}${best.sub ? `<small>${best.sub}</small>` : ''}${study}`);
    if (pressed) best.run();
  };

  // ---- menu / pause ----
  const menu = $('menu'), play = $('play');
  let returning = false;
  g.paused = () => !menu.classList.contains('hidden');
  const startGame = () => {
    menu.classList.add('hidden');
    g.closeDrawers?.();
    g.title.stop();
    $('hud').classList.add('on');
    g.controller.enabled = true;
    g.controller.lock();
    g.hud.startAmbient();
    if (!g.started) {
      g.started = true;
      if (!g.adventure) g.spark.start();
      g.goOnline();
      g.hud.chat(`Welcome ${returning ? 'back' : 'to the Wasatch Realm'}, ${g.player.name}.`, 'good');
      { const u = g.garage.usable(); if (u.length) g.hud.chat(`${u.map((r) => r.icon).join(' ')} Your ${u.length > 1 ? 'rides are' : u[0].name + ' is'} ready! R hops on · E gets off · Shift+R garage.`, 'good'); }
      if (!returning) {
        g.hud.chat('Talk to Wren (the ❗ nearby) to get started. Press E to talk.', 'quest');
      }
      setTimeout(() => { const r = g.hud.regionAt(g.controller.pos.x, g.controller.pos.z, g.controller.pos.y); g.hud.showBanner(r.name, r.sub); }, 300);
      setTimeout(() => g.guide.greet(), returning ? 3500 : 2200);
      setTimeout(() => document.body.classList.add('hints-off'), returning ? 45000 : 150000);
    }
  };
  const pick = $('profiles');
  // a player 16+ gets typed chat and voice with other grown-ups online: on a family computer, a parent confirms it
  const grownCheck = async (age) => {
    if (age < 16 || !profiles.hasPin()) return true;
    const box = $('parentbox'); box.style.display = 'grid';
    const ok = await pinGate(profiles, box, 'Players 16 and older can type and voice chat with other grown-ups online. A parent confirms it with the PIN.');
    box.style.display = 'none';
    if (!ok) g.hud.chat('Saved as 15 (a parent can change it in the dashboard).', 'dim');
    return ok;
  };
  const showPicker = () => {
    play.style.display = 'none';
    renderPicker(pick, profiles, {
      onPick: async (p) => {
        // the grown-up player has the truck: keep it behind the parent PIN
        if (p.role === 'parent') {
          const box = $('parentbox'); box.style.display = 'grid';
          const ok = await pinGate(profiles, box);
          box.style.display = 'none';
          if (!ok) return;
        }
        returning = applyProfile(p); startGame();
      },
      onNew: () => openCreator({
        onCancel: showPicker,
        onDone: async (data) => {
          if (!(await grownCheck(data.age))) { data.age = 15; data.grade = Math.min(8, data.grade ?? 8); }
          const p = profiles.create(data); returning = applyProfile(p); startGame();
        },
      }),
      onEdit: async (p) => {
        if (p.role === 'parent') {
          const box = $('parentbox'); box.style.display = 'grid';
          const ok = await pinGate(profiles, box);
          box.style.display = 'none';
          if (!ok) return;
        }
        openCreator({
          profile: p, parent: p.role === 'parent', onCancel: showPicker,
          onDone: async (d) => {
            p.outfit = d.outfit; p.name = d.name;
            if (p.role !== 'parent') { if (d.age >= 16 && (p.age ?? 0) < 16 && !(await grownCheck(d.age))) d.age = p.age; p.age = d.age; p.grade = d.grade; delete p.mode; }
            profiles.update(p); showPicker();
          },
        });
      },
    });
  };
  g.showPicker = () => showPicker();
  play.disabled = false; play.textContent = 'Resume';
  play.onclick = startGame;
  $('switch').onclick = () => { save_(); location.reload(); };
  $('parents').onclick = async () => {
    const box = $('parentbox');
    box.style.display = 'grid';
    const ok = await pinGate(profiles, box);
    if (!ok) { box.style.display = 'none'; return; }
    renderDashboard(box, profiles, {
      onClose: () => { box.style.display = 'none'; if (!g.started) showPicker(); else if (!g.ui.inMenus && menu.classList.contains('hidden')) g.relock(); },
      onChanged: (p, reload) => { if (g.profile && p.id === g.profile.id) { Object.assign(g.profile, p); if (reload) location.reload(); } },
    });
  };
  showPicker();
  // title bar: drawers for how-to-play and settings, full screen
  const drawer = (id) => { for (const d of document.querySelectorAll('.t-drawer')) d.classList.toggle('on', d.id === id && !d.classList.contains('on')); };
  $('b-how').onclick = () => drawer('d-how');
  $('b-online').onclick = () => drawer('d-online');
  // ---- online play: one shared world, on by default (Play online → off for solo). Remembered per browser.
  const store = { get: (k, s = localStorage) => { try { return s.getItem(k); } catch { return null; } }, set: (k, v, s = localStorage) => { try { s.setItem(k, v); } catch {} } };
  const onBox = $('online-on'), voiceBox = $('voice-on');
  const wantOnline = () => onBox.checked;
  onBox.checked = params.get('world') ? params.get('world') !== 'solo' : store.get('wasatch-online') !== '0';
  voiceBox.checked = store.get('wasatch-voice') !== '0';
  g.net.wantVoice = voiceBox.checked;
  onBox.onchange = () => { store.set('wasatch-online', onBox.checked ? '1' : '0'); if (g.started) g.goOnline(); else setWStatus(onBox.checked ? 'You’ll join the realm when you pick your adventurer.' : 'Playing solo.'); };
  voiceBox.onchange = () => { store.set('wasatch-voice', voiceBox.checked ? '1' : '0'); g.net.wantVoice = voiceBox.checked; if (g.net.online) g.net.setVoice(voiceBox.checked).then(drawBadge); };
  const wstatus = document.querySelector('.wstatus');
  const setWStatus = (t, cls = '') => { wstatus.textContent = t; wstatus.className = 'wstatus ' + cls; };
  const badge = $('mp-badge');
  const drawBadge = () => {
    const n = g.net;
    if (n.status === 'offline') { badge.className = ''; return; }
    badge.className = 'on';
    badge.innerHTML = n.status === 'connecting' ? '<span>Connecting…</span>'
      : `<b>🌐 Wasatch Realm</b><span>${n.count()} online</span>${n.me && !n.grown ? `<span>You are <b>${n.me.name}</b></span>` : ''}<span>T: say</span>${n.voiceAllowed && n.voiceOn ? `<button class="micb ${n.talking ? 'live' : ''}">${n.talking ? '🔴 Talking…' : '🎙 Hold Z to talk'}</button>` : ''}`;
    const mb = badge.querySelector('.micb');
    if (mb) { mb.onpointerdown = (e) => { e.preventDefault(); n.ptt(true); }; mb.onpointerup = mb.onpointerleave = () => n.ptt(false); }
  };
  g.net.onStatus = drawBadge;
  g.net.onTalk = drawBadge;
  g.goOnline = async (quiet = false) => {
    if (!wantOnline()) { g.net.disconnect(); setWStatus('Playing solo.'); return; }
    if (g.net.online) return;
    setWStatus('Connecting…');
    const p = g.profile || {};
    const r = await g.net.connect({ name: g.player.name, look: g.style.look(), grown: grownUp(p), nk: p.id, voice: voiceBox.checked });
    if (r.ok) {
      const others = g.net.remotes.size;
      g.hud.chat(r.grown
        ? `🌐 You’re online in the Wasatch Realm${others ? ` with ${others} other${others > 1 ? 's' : ''}` : ''}. T to talk${g.net.voiceAllowed ? ', hold Z for voice (16+ players near you)' : ''}.`
        : `🌐 You’re online in the Wasatch Realm as ${r.name}${others ? ` with ${others} other${others > 1 ? 's' : ''}` : ''}. Press T to say hi!`, 'good');
      setWStatus(`Connected${r.grown ? '' : ` as ${r.name}`}.`, 'good');
    } else {
      if (!quiet) g.hud.chat(`Playing solo for now (${r.why || 'the realm server isn’t answering'}). I’ll keep trying.`, 'dim');
      setWStatus(r.why || 'Could not connect. Trying again soon.', 'bad');
    }
    drawBadge();
  };
  // dropped (server restart, wifi blip): come back by ourselves
  setInterval(() => { if (g.started && wantOnline() && g.net.status === 'offline') g.goOnline(true); }, 30000);
  // ---- say menu (T): phrases + emotes; free roam can also type
  const sayBox = $('mp-say');
  const EMO = { wave: '👋 Wave', cheer: '🎉 Cheer', dance: '💃 Dance', point: '👉 Point', laugh: '😄 Laugh', heart: '❤️ Heart', thumbs: '👍 Nice', sit: '🪑 Sit' };
  const PHR = ['Hi!', 'Follow me!', 'Wait for me!', 'Over here!', 'Let’s explore!', 'Good job!', 'Thank you!', 'Want to go fishing?', 'Let’s race!', 'Help!', 'I found something cool!', 'Bye!'];
  const closeSay = () => { sayBox.classList.remove('on'); g.sayOpen = false; g.relock(); };
  const openSay = () => {
    const n = g.net, free = n.textAllowed, on = n.online;
    const phrases = (n.phrases || PHR).map((t) => [t, n.phrases ? n.phrases.indexOf(t) : -1]);
    sayBox.innerHTML = `${on && free ? '<h4>Type <small>(only players 16+ see typed messages)</small></h4><input maxlength="120" placeholder="Say something… (Enter)">' : ''}${on ? `<h4 style="margin-top:${free ? 10 : 0}px">Say</h4>
      <div class="row">${phrases.map(([t, i]) => `<button data-i="${i}" data-t="${t.replace(/"/g, '&quot;')}">${t}</button>`).join('')}</div>` : ''}
      <h4>Emotes</h4><div class="row">${Object.entries(EMO).map(([k, v]) => `<button data-e="${k}">${v}</button>`).join('')}</div>${on && n.remotes.size ? `<h4>Go to</h4><div class="row">${[...n.remotes.values()].map((r) => `<button data-go="${r.id}"></button>`).join('')}</div>` : ''}`;
    sayBox.querySelectorAll('[data-go]').forEach((b) => { b.textContent = '📍 ' + (n.remotes.get(+b.dataset.go)?.name || ''); b.onclick = () => { n.goTo(+b.dataset.go); closeSay(); }; });
    // tag (game/taggame.js): start a game right here, or leave the one you're in
    if (on && n.remotes.size) {
      const tg = g.tagGame;
      sayBox.insertAdjacentHTML('beforeend', `<h4>Games</h4><div class="row">${tg.mine ? '<button data-tg="leave">🏷️ Leave the tag game</button>' : '<button data-tg="new">🏷️ Start a tag game here</button>'}</div>`);
      sayBox.querySelector('[data-tg]').onclick = (e) => { if (e.currentTarget.dataset.tg === 'new') tg.start(); else tg.leave(); closeSay(); };
    }
    // flowers you picked (world/playworld.js): give them to someone close by
    const close6 = [...n.remotes.values()].filter((r) => Math.hypot(r.pos.x - g.controller.pos.x, r.pos.z - g.controller.pos.z) < 8);
    if (on && g.player.has('bouquet') && close6.length) {
      sayBox.insertAdjacentHTML('beforeend', `<h4>Give</h4><div class="row">${close6.map((r) => `<button data-gift="${r.id}"></button>`).join('')}</div>`);
      sayBox.querySelectorAll('[data-gift]').forEach((b) => { b.textContent = '💐 Flowers for ' + (n.remotes.get(+b.dataset.gift)?.name || ''); b.onclick = () => { g.toys.give(+b.dataset.gift); closeSay(); }; });
    }
    // team up (co-op, game/team.js): ask someone to join your team
    const others = [...n.remotes.values()].filter((r) => !n.team.has(r.id));
    if (on && others.length) {
      sayBox.insertAdjacentHTML('beforeend', `<h4>Team up</h4><div class="row">${others.map((r) => `<button data-team="${r.id}"></button>`).join('')}</div>`);
      sayBox.querySelectorAll('[data-team]').forEach((b) => { b.textContent = '🤝 ' + (n.remotes.get(+b.dataset.team)?.name || ''); b.onclick = () => { n.invite(+b.dataset.team); g.hud.chat(`🤝 You asked ${n.remotes.get(+b.dataset.team)?.name} to team up.`, 'dim'); closeSay(); }; });
    }
    sayBox.classList.add('on');
    g.sayOpen = true;               // releasing the mouse for the menu must not pause the game
    document.exitPointerLock?.();
    sayBox.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { if (+b.dataset.i >= 0) n.sayPhrase(+b.dataset.i); else n.sayText(b.dataset.t); closeSay(); }));
    sayBox.querySelectorAll('[data-e]').forEach((b) => (b.onclick = () => { if (n.online) n.emote(b.dataset.e); else g.character.emote(b.dataset.e); closeSay(); }));
    const inp = sayBox.querySelector('input');
    if (inp) { setTimeout(() => inp.focus(), 30); inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' && inp.value.trim()) { n.sayText(inp.value); closeSay(); } if (e.key === 'Escape') closeSay(); }; }
  };
  g.openMenu = () => { menu.classList.remove('hidden'); menu.classList.add('paused'); play.style.display = 'inline-block'; document.exitPointerLock?.(); return true; };
  addEventListener('keydown', (e) => {
    if (!g.started || e.repeat || (e.target && e.target.tagName === 'INPUT') || g.paused() || g.challenge.open || g.dialogue.npc) return;
    if (e.code === 'KeyT' && !e.shiftKey) { e.preventDefault(); sayBox.classList.contains('on') ? closeSay() : openSay(); }
    else if (e.code === 'KeyO' && !g.wardrobeUI.open && !g.ui.inMenus) { e.preventDefault(); g.wardrobeUI.show(); }
    else if (e.code === 'KeyY' && !g.ui.inMenus && !g.wardrobeUI.open) { e.preventDefault(); g.toys.use(); }
    else if (e.code === 'KeyU' && !g.adv.menuOpen && !g.ui.inMenus && !g.wardrobeUI.open) { e.preventDefault(); g.adv.menu(); }
    else if (e.code === 'Escape' && sayBox.classList.contains('on')) { e.stopImmediatePropagation(); closeSay(); }
    else if (e.code === 'KeyZ' && g.net.online && g.net.voiceAllowed) { e.preventDefault(); g.net.ptt(true); }
  }, true);
  // push to talk: talking stops the moment Z is let go (or the window loses focus)
  addEventListener('keyup', (e) => { if (e.code === 'KeyZ') g.net.ptt(false); }, true);
  addEventListener('blur', () => g.net.ptt(false));
  $('b-set').onclick = () => drawer('d-set');
  document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => drawer(null)));
  $('b-full').onclick = () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch {} };
  g.closeDrawers = () => drawer(null);
  $('gfx').onchange = (e) => {
    try { localStorage.setItem('wasatch-gfx', e.target.value); localStorage.removeItem('wasatch-lowgfx'); } catch {}
    location.reload();
  };
  // Skye's level (per player): light / medium / heavy
  const skyeSel = $('skyelvl');
  g.syncSkyeSetting = () => { skyeSel.disabled = !g.profile; skyeSel.value = skyeLevel(g.profile); $('skyenote').style.display = g.profile ? 'none' : ''; };
  skyeSel.onchange = () => {
    if (!g.profile) return;
    g.profile.settings = { ...g.profile.settings, skye: skyeSel.value };
    profiles.update(g.profile);
    g.guide.say(SKYE_T[{ light: 'skyeLight', medium: 'skyeMedium', heavy: 'skyeHeavy' }[skyeSel.value]], { hold: 4000 });
  };
  g.syncSkyeSetting();
  $('sens').value = g.controller.sens;
  $('radiovol').value = g.radio.vol; $('radiovol').oninput = (e) => g.radio.setVolume(+e.target.value);
  $('sens').oninput = (e) => { g.controller.sens = +e.target.value; try { localStorage.setItem('wasatch-sens', e.target.value); } catch {} };
  $('mute').onchange = (e) => { g.hud.muted = e.target.checked; };
  canvas.addEventListener('click', () => {
    if (g.started && !g.controller.locked && !g.ui.modalOpen && !g.hud.mapOpen) { g.ui.closePanel(); if (g.guide.chatOpen) g.guide.toggleChat(false); else if (g.freeMouse) setFree(false); else g.controller.lock(); }
  });
  addEventListener('keydown', (e) => {
    if (!g.started || (e.target && e.target.tagName === 'INPUT')) return;
    if (e.code === 'KeyM' && !g.dialogue.npc) { g.hud.toggleMap(); if (!g.hud.mapOpen && !g.ui.inMenus) g.controller.lock(); }
    if (e.code === 'KeyC' && !g.garage.driving) g.character.capePivot.visible = !g.character.capePivot.visible;
    if (e.code === 'Slash' || e.code === 'F1') { e.preventDefault(); document.body.classList.toggle('hints-off'); }
    if (e.code === 'KeyT' && e.shiftKey) {
      // online the world has one shared clock: players 16+ can move it on for everyone
      if (g.net.online) { if (g.net.grown) g.net.send({ t: 'skip' }); else g.hud.chat('Everyone online shares the same clock.', 'dim'); }
      else { g.sky.hour = (g.sky.hour + 1) % 24; g.hud.chat(`Time passes… ${g.sky.clockText()}`, 'dim'); }
    }
    if (e.code === 'Escape' && g.hud.mapOpen) g.hud.toggleMap(false);
    // Esc / controller Start without a captured mouse: open the pause menu directly
    else if (e.code === 'Escape' && !document.pointerLockElement && !g.ui.inMenus && !g.sparkUI.open && menu.classList.contains('hidden')) g.openMenu();
  });
  // Alt: mouse mode (a free cursor without the pause menu), and back
  const mouseTag = document.createElement('div'); mouseTag.id = 'mousetag'; mouseTag.innerHTML = '🖱️ Mouse mode <small>Alt or click the world to look around</small>'; document.body.appendChild(mouseTag);
  const setFree = (on) => { g.freeMouse = on; mouseTag.classList.toggle('on', on); if (on) document.exitPointerLock?.(); else g.relock(); };
  addEventListener('keydown', (e) => {
    if ((e.code !== 'AltLeft' && e.code !== 'AltRight') || e.repeat || !g.started) return;
    e.preventDefault();                                   // (Alt alone would move focus to the browser's menu)
    if (g.freeMouse) setFree(false);
    else if (document.pointerLockElement) setFree(true);
  });
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement && g.freeMouse) { g.freeMouse = false; mouseTag.classList.remove('on'); } });
  g.mouseWatch = () => { if (document.pointerLockElement && g.wantsMouse() && !g.freeMouse) document.exitPointerLock?.(); };
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && g.started && !g.sayOpen && !g.freeMouse && !g.wantsMouse() && !g.dead && (!params.has('auto') || params.has('menus'))) {
      setTimeout(() => {
        if (document.pointerLockElement || g.sayOpen || g.freeMouse || g.wantsMouse()) return;
        menu.classList.remove('hidden'); menu.classList.add('paused'); play.style.display = 'inline-block';
      }, 60);
    }
  });
  if (params.has('auto')) {
    const parent = params.has('parent'), tname = parent ? 'Tester Parent' : (params.get('name') || 'Tester');
    let p = profiles.list.find((x) => x.name === tname);
    if (p && params.has('fresh')) { profiles.remove(p.id); p = null; }
    p ||= parent ? profiles.create({ name: tname, role: 'parent', outfit: { tunic: 0x3f7fd0, hair: 0x2a1a10, hat: 'cap', beard: 'full', top: 'jacket' } })
      : profiles.create({ name: tname, age: +(params.get('age') || 8), grade: +(params.get('grade') || 2), outfit: {} });
    returning = applyProfile(p);
    startGame();
  }

  // ---- main loop ----
  const clock = new THREE.Clock();
  let saveTimer = 0, lampTimer = 0, frames = 0, fpsT = 0;
  const lampLights = [];
  for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffb85a, 0, 22, 1.6); scene.add(l); lampLights.push(l); }
  function save_() {
    if (!g.profile || !g.started) return;
    profiles.writeSave(g.profile.id, {
      v: 3, mpu: M_PER_UNIT, pos: g.garage.driving ? g.garage.doorPoint() : g.room ? g.interiors.doorOut() : { x: g.controller.pos.x, z: g.controller.pos.z }, yaw: g.controller.yaw, hour: g.sky.hour,
      player: g.player.toJSON(), quests: g.quests.toJSON(), learner: g.learner.toJSON(), vehicle: g.garage.toJSON(),
      hist: Object.fromEntries(Object.entries(g.dialogue.history).map(([k, v]) => [k, v.slice(-8)])),
    });
  }
  g.save = save_;
  addEventListener('beforeunload', () => { if (g.started) save_(); });

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    shared.uTime.value += dt;
    const t = shared.uTime.value;
    if (g.dead) g.character.ko = Math.min(1, g.character.ko + dt * 3);
    if (g.garage.driving) g.garage.update(dt);       // the ride drives the camera and the player position
    else if (g.passenger) { g.net.rideAlong(dt); g.garage.update(dt); }   // riding along in someone's truck (online)
    else { g.controller.update(dt); g.garage.update(dt); }
    // the camera just moved: bring its view matrices up to date NOW, so everything pinned to the 3D world this frame
    // (name tags, the TV picture, markers) lines up with what gets drawn instead of trailing a frame behind
    camera.updateMatrixWorld();
    g.trails.update(dt);
    g.tagGame.update(dt, t);
    g.style.update(dt, t);
    g.adv.update(dt);
    g.play.update(dt);
    g.toys.update(dt);
    // play time for the parents' weekly report: counted only while someone's actually playing (input in the last minute)
    if (g.learner && !document.hidden && performance.now() - (g._lastInput || -1e9) < 60000) {
      const d = new Date(), k = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, P = (g.learner.s.play ||= {});
      P[k] = (P[k] || 0) + Math.min(dt, 0.25) * 1000;
    }
    waveFlag(performance.now() / 1000);
    g.bigfootCountry.update(dt);   // after the camera is placed: the boss entrance may take it over
    const view = g.title.update(dt) || g.controller.pos;   // title screen: a slow flight over the valley
    g.title.diveUpdate(dt);                                  // ...and the dive down to the player when play starts
    g.actions.update(dt);
    g.gathering.update(dt);
    g.combat.update(dt);
    if (!g.challenge.open) { g.creatures.update(dt); g.bosses.updateFx(dt); }
    g.npcs.update(dt);
    g.net.update(dt);
    g.quests.update(dt, t);
    g.crafting.update(dt, t);
    g.interiors.update(dt, t);
    g.radio.update(dt);
    g.dialogue.update();
    g.world.update(dt, t);
    g.pad.update(dt);
    g.guide.update(dt);
    if (g.started && !g.adventure) g.spark.update(dt, t);
    interact();
    g.particles.update(dt);
    g.counter.update(dt);
    g.mouseWatch();
    g.orchardField.update();
    g.notes.update();
    g.gardenBeds.update();
    if (g.started && !g._wxStation) buildStation(g);   // Hal's weather station
    g.projects.update();
    g.winter.update(dt);
    const p = view;
    veg.update(p.x, p.z);
    terrain.updateLOD(p.x, p.z);
    g.fishing.update(t, p.x, p.z);
    g.sky.update(dt, p);
    if (g.room) g.sky.rainMesh.visible = false;   // no rain indoors
    smoke?.update(dt, p, 0.6 + g.sky.weather);
    grass.uniforms.uCenter.value.copy(p);
    for (const w of builder.windmills) w.rotation.z -= dt * 0.8;

    const night = shared.uNight.value;
    townMats.glow.emissiveIntensity = night * 0.85;   // warm lamplight, not floodlights (bloom adds the halo)
    lampTimer -= dt;
    if (lampTimer <= 0) {
      lampTimer = 0.5;
      const near = builder.lights.map((l) => [l, (l.x - p.x) ** 2 + (l.z - p.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, lampLights.length);
      lampLights.forEach((l, i) => { if (near[i]) l.position.copy(near[i][0]); });
    }
    for (const l of lampLights) l.intensity = night * 7;

    g.hud.update(dt, g.controller, g.sky);
    camera.updateMatrixWorld();   // (anything above may have nudged the camera)
    g.overlay.update(dt);
    g.tv.update();
    if (g._newRatio) { renderer.setPixelRatio(g._newRatio); renderer.setSize(innerWidth, innerHeight); g.post.setSize(innerWidth, innerHeight); g._newRatio = 0; }
    g.post.render(g.room ? 0 : night);   // indoors is lamplight, not moonlight: no night bloom / wash-out
    g.photo.afterRender(renderer.domElement);

    saveTimer += dt;
    if (saveTimer > 5 && g.started) { saveTimer = 0; save_(); }
    frames++; fpsT += dt;
    if (fpsT > 1) {
      window.__fps = frames / fpsT; frames = 0; fpsT = 0;
      // adaptive resolution: drop the render scale a notch when the frame rate sags, creep back up when there's headroom
      if (document.visibilityState === 'visible' && g.started) {
        const f = window.__fps, maxR = Math.min(devicePixelRatio, tier === 'low' ? 1 : tier === 'medium' ? 1.5 : 2), minR = Math.min(maxR, 0.6);
        let r = renderer.getPixelRatio();
        if (f < 50 && r > minR + 0.01) { r = Math.max(minR, r - 0.15); g._good = 0; }
        else if (f > 58) { if (++g._good >= 6 && r < maxR - 0.01) { r = Math.min(maxR, r + 0.1); g._good = 0; } }
        else g._good = 0;
        // applied just before the next draw, never after one: resizing wipes the canvas, and a wiped canvas left on
        // screen until the next frame showed the page background for a moment (a brief white flash)
        if (Math.abs(r - renderer.getPixelRatio()) > 0.001) g._newRatio = r;
      }
    }
    requestAnimationFrame(frame);
  }
  await step(100, 'Ready!');
  document.body.classList.add('ready');
  frame();
}

boot().catch((e) => {
  console.error(e);
  const s = document.querySelector('#loading .step');
  if (s) s.textContent = 'Failed to load: ' + e.message;
});
