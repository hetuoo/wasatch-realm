// Global game event bus. Events used across the game:
//   gather {skill, item, type, node}   kill {creature, id}    craft {item, count, skill}
//   xp {skill, amount}   levelup {skill, level}   inventory {}   talk {npc}   visit {place}
//   quest {id, status}   eat {item}   death {}   equip {item}
export const events = new EventTarget();
export const emit = (name, detail = {}) => events.dispatchEvent(new CustomEvent(name, { detail }));
export const on = (name, fn) => events.addEventListener(name, (e) => fn(e.detail));
