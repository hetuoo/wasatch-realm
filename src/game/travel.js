import * as THREE from 'three';
import { emit } from './events.js';

// Waystones: touch one to attune; touch any attuned stone to open the map and travel.
export class Travel {
  constructor(game) { this.g = game; this.cooldown = 0; }

  useWaystone(s) {
    const g = this.g, P = g.player, name = s.town.name;
    if (!P.waystones.has(name)) {
      P.waystones.add(name);
      P.lastTown = name;
      g.hud.chat(`You attune to the ${name} waystone. You can now travel here from any waystone.`, 'quest');
      g.hud.showBanner('Waystone attuned', name);
      g.hud.sfx('travel');
      g.particles.burst(new THREE.Vector3(s.x, g.terrain.heightAt(s.x, s.z) + 4.5, s.z), 0x7fe8ff, 30, 1.2, 1.2);
      emit('attune', { town: name });
      return;
    }
    g.hud.toggleMap(true, true);
  }

  go(town) {
    const g = this.g;
    if (g.dead) return;
    const st = (town.stations || []).find((s) => s.type === 'waystone');
    const x = st ? st.x + 2.5 : town.x + 3, z = st ? st.z + 2.5 : town.z + 3;
    g.hud.toggleMap(false);
    g.actions.cancel(true);
    const fade = document.getElementById('fade');
    fade.classList.add('on');
    g.hud.sfx('travel');
    setTimeout(() => {
      g.controller.teleport(x, z);
      g.player.lastTown = town.name;
      g.hud.chat(`You travel to ${town.name}.`, 'dim');
      setTimeout(() => fade.classList.remove('on'), 250);
    }, 600);
  }
}
