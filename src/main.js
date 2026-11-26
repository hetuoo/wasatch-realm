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
import { Gathering, Inventory, Particles, events, rules } from './game/gathering.js';
import { HUD } from './ui/hud.js';

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const loadBar = document.querySelector('#loading .bar'), loadStep = document.querySelector('#loading .step');
const step = async (pct, text) => {
  loadBar.style.width = pct + '%'; loadStep.textContent = text;
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
};

const SAVE_KEY = 'wasatch-realm-save-v1';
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

  await step(15, 'Founding towns…');
  planTowns(terrain);
  await step(25, 'Surveying roads through the canyons…');
  planRoads(terrain);
  planFields(terrain);
  await step(40, 'Raising mountains…');
  terrain.buildMeshes(scene);
  terrain.buildDataTexture();

  await step(52, 'Building houses, keeps and mines…');
  const townMats = {
    solid: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    glow: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0xffbf5e, emissiveIntensity: 0 }),
  };
  const builder = new TownBuilder(terrain, colliders);
  builder.buildAll(scene, townMats);

  await step(64, 'Planting forests…');
  const veg = new Vegetation(terrain, colliders, shared);
  veg.place();
  veg.addTo(scene);

  await step(80, 'Growing grass, filling lakes…');
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = colorCanvas.height = terrain.N;
  colorCanvas.getContext('2d').putImageData(terrain.mapImage(false), 0, 0);
  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.flipY = false;
  const grass = createGrass(terrain, colorTex, shared);
  if (!lowGfx) scene.add(grass.grass, grass.flowers);
  scene.add(createWater(terrain, shared));
  const sky = new Sky(scene, renderer, shared);
  if (lowGfx) sky.sun.castShadow = false;

  await step(90, 'Waking up the adventurer…');
  const character = new Character();
  scene.add(character.root);
  const controller = new Controller(character, camera, terrain, colliders, canvas);
  const hud = new HUD(terrain);
  if (matchMedia('(pointer: coarse)').matches || params.has('touch')) controller.enableTouch();
  const inventory = new Inventory();
  const particles = new Particles(scene);
  const gathering = new Gathering({ veg, controller, character, hud, inventory, particles });

  // night lamps: a few real point lights follow the nearest lanterns
  const lampLights = [];
  for (let i = 0; i < 6; i++) {
    const l = new THREE.PointLight(0xffb85a, 0, 22, 1.6);
    scene.add(l); lampLights.push(l);
  }

  // spawn
  const save = readSave();
  const provo = TOWNS.find((t) => t.name === 'Provo');
  // first spawn: on the road just outside Provo's walls, looking at the city and the mountains
  let spawn = { x: provo.x - provo.r - 18, z: provo.z };
  for (let a = Math.PI * 0.6; a < Math.PI * 1.6; a += 0.05) {
    const x = provo.x + Math.cos(a) * (provo.r + 11), z = provo.z + Math.sin(a) * (provo.r + 11);
    const k = terrain.idx(Math.round(terrain.gx(x)), Math.round(terrain.gz(z)));
    if (terrain.road[k]) { spawn = { x, z }; break; }
  }
  controller.yaw = Math.atan2(provo.x - spawn.x, provo.z - spawn.z);
  const townParam = params.get('town');
  if (townParam) {
    const tw = TOWNS.find((t) => t.name.toLowerCase().replace(/\s/g, '') === townParam.toLowerCase().replace(/\s/g, ''));
    if (tw) spawn = { x: tw.x + 2, z: tw.z + tw.r * 0.4 };
  } else if (save && save.pos) {
    spawn = save.pos;
    controller.yaw = save.yaw ?? controller.yaw;
    if (save.hour != null) sky.hour = save.hour;
  }
  if (save && save.inv) inventory.load(save.inv);
  if (params.get('hour')) sky.hour = parseFloat(params.get('hour'));
  controller.teleport(spawn.x, spawn.z);
  hud.renderInventory(inventory);
  events.addEventListener('inventory', () => hud.renderInventory(inventory));

  // ---- menu / pause ----
  const menu = $('menu'), play = $('play');
  let started = false;
  const startGame = () => {
    menu.classList.add('hidden');
    $('hud').classList.add('on');
    controller.enabled = true;
    controller.lock();
    if (!started) {
      started = true;
      hud.chat('Welcome to the Wasatch Realm.', 'good');
      hud.chat('Walk up to a tree or rock and press E to gather.', 'dim');
      setTimeout(() => { const r = hud.regionAt(controller.pos.x, controller.pos.z, controller.pos.y); hud.showBanner(r.name, r.sub); }, 300);
    }
  };
  play.disabled = false; play.textContent = 'Play';
  play.onclick = startGame;
  $('lowgfx').onchange = (e) => {
    try { localStorage.setItem('wasatch-lowgfx', e.target.checked ? '1' : '0'); } catch {}
    location.reload();
  };
  canvas.addEventListener('click', () => { if (started && !controller.locked && !hud.mapOpen) controller.lock(); });
  addEventListener('keydown', (e) => {
    if (!started) return;
    if (e.code === 'KeyM') { hud.toggleMap(); if (hud.mapOpen) document.exitPointerLock?.(); }
    if (e.code === 'KeyC') character.capePivot.visible = !character.capePivot.visible;
    if (e.code === 'KeyT') { sky.hour = (sky.hour + 1) % 24; hud.chat(`Time passes… ${sky.clockText()}`, 'dim'); }
    if (e.code === 'Escape') {
      if (hud.mapOpen) hud.toggleMap(false);
      else if (menu.classList.contains('hidden') && !controller.locked) { /* lock already released by browser */ }
    }
  });
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && started && !hud.mapOpen && !params.has('auto')) {
      menu.classList.remove('hidden'); play.textContent = 'Resume';
    }
  });
  if (params.has('auto')) startGame();

  // ---- debug / modding handle (the leveling system plugs in here) ----
  window.game = { scene, camera, renderer, terrain, veg, controller, character, sky, hud, inventory, events, rules, towns: TOWNS, colliders };

  // ---- main loop ----
  const clock = new THREE.Clock();
  let saveTimer = 0, lampTimer = 0, frames = 0, fpsT = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    shared.uTime.value += dt;
    controller.update(dt);
    gathering.update(dt);
    particles.update(dt);
    const p = controller.pos;
    veg.update(p.x, p.z);
    sky.update(dt, p);
    grass.uniforms.uCenter.value.copy(p);
    for (const w of builder.windmills) w.rotation.z -= dt * 0.8;

    // night glow
    const night = shared.uNight.value;
    townMats.glow.emissiveIntensity = night * 1.6;
    lampTimer -= dt;
    if (lampTimer <= 0) {
      lampTimer = 0.5;
      const near = builder.lights
        .map((l) => [l, (l.x - p.x) ** 2 + (l.z - p.z) ** 2])
        .sort((a, b) => a[1] - b[1]).slice(0, lampLights.length);
      lampLights.forEach((l, i) => { if (near[i]) l.position.copy(near[i][0]); });
    }
    for (const l of lampLights) l.intensity = night * 9;

    hud.update(dt, controller, sky);
    renderer.render(scene, camera);

    saveTimer += dt;
    if (saveTimer > 5) {
      saveTimer = 0;
      writeSave({ pos: { x: p.x, z: p.z }, yaw: controller.yaw, inv: inventory.toJSON(), hour: sky.hour });
    }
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
