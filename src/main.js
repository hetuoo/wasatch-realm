import * as THREE from 'three';
import { Terrain } from './world/terrain.js';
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

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const loadBar = document.querySelector('#loading .bar'), loadStep = document.querySelector('#loading .step');
const step = async (pct, text) => {
  loadBar.style.width = pct + '%'; loadStep.textContent = text;
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
};

const SAVE_KEY = 'wasatch-realm-save-v2';
const readSave = () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || null; } catch { return null; } };
const writeSave = (s) => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* private mode */ } };

async function boot() {
  let lowGfx = false;
  try { lowGfx = localStorage.getItem('wasatch-lowgfx') === '1'; } catch {}
  $('lowgfx').checked = lowGfx;

  const canvas = $('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowGfx, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, lowGfx ? 1 : 1.75));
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
  });

  await step(5, 'Downloading the Wasatch…');
  const [meta, hbuf, wbuf] = await Promise.all([
    fetch('./data/meta.json').then((r) => r.json()),
    fetch('./data/heights.bin').then((r) => r.arrayBuffer()),
    fetch('./data/water.bin').then((r) => r.arrayBuffer()),
  ]);
  const terrain = new Terrain(meta, new Float32Array(hbuf), new Uint8Array(wbuf));
  const colliders = new Colliders();
  const shared = {
    uTime: { value: 0 }, uSunCol: { value: new THREE.Color() }, uAmbCol: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uNight: { value: 0 },
  };
  const g = { scene, camera, renderer, terrain, colliders, shared, started: false, dead: false, params };
  window.game = g;

  await step(15, 'Founding towns…');
  planTowns(terrain);
  await step(25, 'Surveying roads through the canyons…');
  planRoads(terrain);
  planFields(terrain);
  await step(38, 'Raising mountains…');
  terrain.buildMeshes(scene);
  terrain.buildDataTexture();

  await step(48, 'Building houses, keeps, forges and mines…');
  const townMats = {
    solid: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    glow: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0xffbf5e, emissiveIntensity: 0 }),
  };
  const builder = new TownBuilder(terrain, colliders);
  builder.buildAll(scene, townMats);

  await step(58, 'Planting forests…');
  const veg = new Vegetation(terrain, colliders, shared);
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
  if (!lowGfx) scene.add(grass.grass, grass.flowers);
  scene.add(createWater(terrain, shared));
  g.sky = new Sky(scene, renderer, shared);
  if (lowGfx) g.sky.sun.castShadow = false;

  await step(80, 'Waking up the townsfolk…');
  g.player = new PlayerState();
  g.character = new Character({}, { showCape: false });
  scene.add(g.character.root);
  g.controller = new Controller(g.character, camera, terrain, colliders, canvas);
  g.hud = new HUD(terrain);
  g.hud.bind(g);
  g.particles = new Particles(scene);
  g.actions = new ActionRunner(g);
  g.gathering = new Gathering(g);
  g.fishing = new FishingSpots(terrain, scene);
  g.crafting = new Crafting(g);
  g.creatures = new Creatures(g);
  g.combat = new Combat(g);
  g.quests = new Quests(g);
  g.dialogue = new Dialogue(g);
  g.ai = new AIClient(g);
  g.travel = new Travel(g);
  g.ui = new UI(g);
  g.overlay = new Overlay(g);
  g.rules = rules; g.events = events;
  g.controller.onCancelAction = () => g.actions.cancel();
  g.controller.onAttack = () => g.combat.swing();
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

  // load save / new game
  const save = params.has('fresh') ? null : readSave();
  g.controller.yaw = Math.atan2(provo.x - spawn.x, provo.z - spawn.z);
  let pos = spawn;
  if (save) {
    g.player.load(save.player);
    g.quests.load(save.quests);
    g.dialogue.history = save.hist || {};
    if (save.pos) pos = save.pos;
    if (save.yaw != null) g.controller.yaw = save.yaw;
    if (save.hour != null) g.sky.hour = save.hour;
    $('name').value = g.player.name;
    $('newgame').style.display = 'inline-block';
  } else g.player.starterKit();
  const townParam = params.get('town');
  if (townParam) {
    const tw = TOWNS.find((t) => t.name.toLowerCase().replace(/\s/g, '') === townParam.toLowerCase().replace(/\s/g, ''));
    if (tw) pos = { x: tw.x + 2, z: tw.z + tw.r * 0.4 };
  }
  if (params.get('hour')) g.sky.hour = parseFloat(params.get('hour'));
  g.controller.teleport(pos.x, pos.z);
  g.hud.renderQuickPack();
  g.ai.check().then((ok) => { if (ok && g.started) g.hud.chat('Some folk seem eager to chat — try "Say something…" when talking to people.', 'dim'); });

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
    if (g.dead || g.actions.busy || g.ui.modalOpen || g.hud.mapOpen) { if (!g.actions.busy) g.hud.setPrompt(null); return; }
    const p = g.controller.pos, out = [];
    g.npcs.candidates(p.x, p.z, out);
    g.quests.candidates(p.x, p.z, out);
    g.crafting.candidates(p.x, p.z, out);
    g.gathering.candidates(p.x, p.z, out);
    if (!out.length) { g.hud.setPrompt(null); return; }
    out.sort((a, b) => a.d - b.d);
    const best = out[0];
    g.hud.setPrompt(`<b>E</b> ${best.label}${best.sub ? `<small>${best.sub}</small>` : ''}`);
    if (pressed) best.run();
  };

  // ---- menu / pause ----
  const menu = $('menu'), play = $('play');
  const startGame = () => {
    const nm = $('name').value.trim().slice(0, 20);
    if (nm) g.player.name = nm;
    menu.classList.add('hidden');
    $('hud').classList.add('on');
    g.controller.enabled = true;
    g.controller.lock();
    g.hud.startAmbient();
    if (!g.started) {
      g.started = true;
      g.hud.chat(`Welcome to the Wasatch Realm, ${g.player.name}.`, 'good');
      if (!save) {
        g.hud.chat('Talk to Wren (the ❗ nearby) to get started. Press E to talk.', 'quest');
        g.hud.chat('Controls: I pack · K skills · J quests · M map · click/F to fight.', 'dim');
      }
      setTimeout(() => { const r = g.hud.regionAt(g.controller.pos.x, g.controller.pos.z, g.controller.pos.y); g.hud.showBanner(r.name, r.sub); }, 300);
    }
  };
  play.disabled = false; play.textContent = save ? 'Continue' : 'Play';
  play.onclick = startGame;
  $('newgame').onclick = () => {
    if (!confirm('Start over? Your current progress will be erased.')) return;
    try { localStorage.removeItem(SAVE_KEY); } catch {}
    location.search = '';
  };
  $('lowgfx').onchange = (e) => {
    try { localStorage.setItem('wasatch-lowgfx', e.target.checked ? '1' : '0'); } catch {}
    location.reload();
  };
  $('sens').value = g.controller.sens;
  $('sens').oninput = (e) => { g.controller.sens = +e.target.value; try { localStorage.setItem('wasatch-sens', e.target.value); } catch {} };
  $('mute').onchange = (e) => { g.hud.muted = e.target.checked; };
  canvas.addEventListener('click', () => {
    if (g.started && !g.controller.locked && !g.ui.modalOpen && !g.hud.mapOpen) { g.ui.closePanel(); g.controller.lock(); }
  });
  addEventListener('keydown', (e) => {
    if (!g.started || (e.target && e.target.tagName === 'INPUT')) return;
    if (e.code === 'KeyM' && !g.dialogue.npc) { g.hud.toggleMap(); if (!g.hud.mapOpen && !g.ui.inMenus) g.controller.lock(); }
    if (e.code === 'KeyC') g.character.capePivot.visible = !g.character.capePivot.visible;
    if (e.code === 'KeyT' && e.shiftKey) { g.sky.hour = (g.sky.hour + 1) % 24; g.hud.chat(`Time passes… ${g.sky.clockText()}`, 'dim'); }
    if (e.code === 'Escape' && g.hud.mapOpen) g.hud.toggleMap(false);
  });
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && g.started && !g.ui.inMenus && !g.hud.mapOpen && !g.dead && !params.has('auto')) {
      setTimeout(() => {
        if (document.pointerLockElement || g.ui.inMenus || g.hud.mapOpen) return;
        menu.classList.remove('hidden'); play.textContent = 'Resume';
      }, 60);
    }
  });
  if (params.has('auto')) startGame();

  // ---- main loop ----
  const clock = new THREE.Clock();
  let saveTimer = 0, lampTimer = 0, frames = 0, fpsT = 0;
  const lampLights = [];
  for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffb85a, 0, 22, 1.6); scene.add(l); lampLights.push(l); }
  const save_ = () => writeSave({
    v: 2, pos: { x: g.controller.pos.x, z: g.controller.pos.z }, yaw: g.controller.yaw, hour: g.sky.hour,
    player: g.player.toJSON(), quests: g.quests.toJSON(),
    hist: Object.fromEntries(Object.entries(g.dialogue.history).map(([k, v]) => [k, v.slice(-8)])),
  });
  addEventListener('beforeunload', () => { if (g.started) save_(); });

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    shared.uTime.value += dt;
    const t = shared.uTime.value;
    if (g.dead) g.character.ko = Math.min(1, g.character.ko + dt * 3);
    g.controller.update(dt);
    g.actions.update(dt);
    g.gathering.update(dt);
    g.combat.update(dt);
    g.creatures.update(dt);
    g.npcs.update(dt);
    g.quests.update(dt, t);
    g.crafting.update(dt, t);
    g.dialogue.update();
    interact();
    g.particles.update(dt);
    const p = g.controller.pos;
    veg.update(p.x, p.z);
    g.fishing.update(t, p.x, p.z);
    g.sky.update(dt, p);
    grass.uniforms.uCenter.value.copy(p);
    for (const w of builder.windmills) w.rotation.z -= dt * 0.8;

    const night = shared.uNight.value;
    townMats.glow.emissiveIntensity = night * 1.6;
    lampTimer -= dt;
    if (lampTimer <= 0) {
      lampTimer = 0.5;
      const near = builder.lights.map((l) => [l, (l.x - p.x) ** 2 + (l.z - p.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, lampLights.length);
      lampLights.forEach((l, i) => { if (near[i]) l.position.copy(near[i][0]); });
    }
    for (const l of lampLights) l.intensity = night * 9;

    g.hud.update(dt, g.controller, g.sky);
    g.overlay.update(dt);
    renderer.render(scene, camera);

    saveTimer += dt;
    if (saveTimer > 5 && g.started) { saveTimer = 0; save_(); }
    frames++; fpsT += dt;
    if (fpsT > 1) { window.__fps = frames / fpsT; frames = 0; fpsT = 0; }
    requestAnimationFrame(frame);
  }
  await step(100, 'Ready!');
  frame();
}

boot().catch((e) => {
  console.error(e);
  const s = document.querySelector('#loading .step');
  if (s) s.textContent = 'Failed to load: ' + e.message;
});
