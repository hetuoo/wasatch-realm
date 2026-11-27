// Full-screen character creator: live 3D preview on the left (drag to spin, scroll to zoom), tabs of
// choices on the right, 🎲 for a surprise. Used for new players, grown-up players and "edit my look".
import { Preview } from './stage3d.js';
import { PALETTE, HAIR_STYLES, TOPS, HATS, GLASSES, BEARDS, MOUTHS, BUILDS, defaultLook, randomLook, heightForAge } from '../player/looks.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = (n) => '#' + Number(n).toString(16).padStart(6, '0');
const gradeLabel = (g) => (g === 0 ? 'Kindergarten' : `Grade ${g}`);

export function openCreator({ parent = false, profile = null, onDone, onCancel }) {
  const el = document.getElementById('creator');
  const editing = !!profile;
  const st = {
    name: profile?.name || '', age: profile?.age ?? 8, grade: profile?.grade ?? 2, mode: profile?.mode || 'school',
    look: { ...defaultLook(parent), ...(profile?.outfit || {}) },
    heightTouched: !!profile?.outfit?.height,
  };
  if (!profile?.outfit?.height) st.look.height = heightForAge(st.age, parent);
  const TABS = [
    ['me', '🙂', parent ? 'Name' : 'About me'], ['body', '🧍', 'Body'], ['face', '👀', 'Face'],
    ['hair', '💇', 'Hair'], ['outfit', '👕', 'Outfit'], ['extras', '🎩', 'Extras'],
  ];
  let tab = editing ? 'body' : 'me';
  el.innerHTML = `<div class="cr-wrap">
    <div class="cr-stage"><canvas class="cr-canvas"></canvas>
      <div class="cr-nameplate"></div>
      <div class="cr-stage-btns"><button class="cr-dice" data-say="Surprise me">🎲 Surprise me</button></div>
      <div class="cr-hint">drag to spin · scroll to zoom</div></div>
    <div class="cr-panel">
      <div class="cr-head"><h2>${editing ? 'Change your look' : parent ? 'Your grown-up character' : 'Make your adventurer'}</h2>
        ${parent && !editing ? '<p>Parents play as themselves and start with a 2025 Tacoma. Kids’ rides unlock when they do the real thing.</p>' : ''}</div>
      <div class="cr-tabs">${TABS.map(([id, ic, label]) => `<button data-tab="${id}"><span>${ic}</span>${label}</button>`).join('')}</div>
      <div class="cr-body"></div>
      <div class="cr-foot"><button class="ghost cr-back">${editing ? 'Cancel' : 'Back'}</button><button class="go cr-next"></button></div>
    </div></div>`;
  el.classList.add('on');
  const prev = new Preview(el.querySelector('.cr-canvas'));
  const body = el.querySelector('.cr-body'), plate = el.querySelector('.cr-nameplate'), next = el.querySelector('.cr-next');
  const refresh = () => { prev.set(st.look, parent); plate.textContent = st.name || (parent ? 'You' : 'Your adventurer'); };

  const swatches = (key, colors, allowNone = false) => `<div class="cr-sw" data-k="${key}">${allowNone ? `<button data-v="" class="none ${st.look[key] == null ? 'on' : ''}" title="None">∅</button>` : ''}${colors.map((c) => `<button data-v="${c}" style="--c:${hex(c)}" class="${st.look[key] === c ? 'on' : ''}"></button>`).join('')}</div>`;
  const norm = (x) => (x == null || x === false ? '' : String(x));
  const chips = (key, opts) => `<div class="cr-chips" data-k="${key}">${opts.map(([v, label]) => `<button data-v="${v}" class="${norm(st.look[key]) === norm(v) ? 'on' : ''}">${label}</button>`).join('')}</div>`;
  const sect = (title, inner) => `<section><h4>${title}</h4>${inner}</section>`;

  const draw = () => {
    el.querySelectorAll('.cr-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    const L = st.look, i = TABS.findIndex((t) => t[0] === tab);
    next.textContent = i < TABS.length - 1 && !editing ? 'Next ▸' : editing ? 'Save ✔' : parent ? 'Create me ✔' : 'Let’s go! ✔';
    const q = el.querySelector('.cr-done'); if (q) q.style.display = editing || i === TABS.length - 1 || !st.name ? 'none' : '';
    let h = '';
    if (tab === 'me') {
      h = sect(parent ? 'Your name' : 'What’s your name?', `<input class="cr-name" maxlength="20" placeholder="${parent ? 'Your name (or Mom, Dad…)' : 'Type your name'}" value="${esc(st.name)}" autocomplete="off">`);
      if (!parent) h += sect('How do you want to play?', `<div class="cr-modes">
          <button data-mode="school" class="${st.mode === 'school' ? 'on' : ''}"><b>Questworld School</b><span>Adventure + learning. Skye guides you, daily trail, stories and stickers. Made for kids.</span></button>
          <button data-mode="adventure" class="${st.mode === 'adventure' ? 'on' : ''}"><b>Adventure</b><span>Just the RPG: quests, skills, combat, gathering, rides. Grind the levels at your own pace.</span></button></div>`);
      if (!parent) h += `<div class="cr-row2">${sect('How old are you?', `<div class="cr-chips" data-age>${[4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18].map((a) => `<button data-v="${a}" class="${st.age === a ? 'on' : ''}">${a === 18 ? '18+' : a}</button>`).join('')}</div>`)}</div>
        ${st.mode === 'adventure' ? '' : sect('School grade', `<select class="cr-grade">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((g) => `<option value="${g}" ${g === st.grade ? 'selected' : ''}>${gradeLabel(g)}</option>`).join('')}</select><p class="cr-note">Lessons follow the Utah Core for this grade and adapt as you play.</p>`)}`;
    } else if (tab === 'body') {
      h = sect('Skin', swatches('skin', PALETTE.skin)) + sect('Build', chips('build', BUILDS))
        + sect('Height', `<div class="cr-range"><span>shorter</span><input type="range" class="cr-height" min="0.8" max="1.14" step="0.01" value="${L.height}"><span>taller</span></div>`);
    } else if (tab === 'face') {
      h = sect('Eyes', swatches('eyes', PALETTE.eyes)) + sect('Smile', chips('mouth', MOUTHS))
        + sect('Glasses', chips('glasses', GLASSES))
        + sect('Extras', `<div class="cr-chips"><button data-tog="freckles" class="${L.freckles ? 'on' : ''}">Freckles</button><button data-tog="blush" class="${L.blush ? 'on' : ''}">Rosy cheeks</button></div>`)
        + (parent || st.age >= 13 ? sect('Facial hair', chips('beard', BEARDS)) : '');
    } else if (tab === 'hair') {
      h = sect('Style', `<div class="cr-chips grid">${HAIR_STYLES.map(([v, label]) => `<button data-k="hairStyle" data-v="${v}" class="${L.hairStyle === v ? 'on' : ''}">${label}</button>`).join('')}</div>`)
        + sect('Color', swatches('hair', PALETTE.hair));
    } else if (tab === 'outfit') {
      h = sect('Top', chips('top', TOPS)) + sect('Shirt color', swatches('tunic', PALETTE.cloth))
        + (['hoodie', 'jacket', 'vest'].includes(L.top) ? sect(L.top === 'hoodie' ? 'Pocket color' : L.top === 'vest' ? 'Vest color' : 'Shirt underneath', swatches('accent', PALETTE.cloth)) : '')
        + (L.top !== 'dress' ? sect(L.top === 'overalls' ? 'Overalls color' : 'Pants', swatches('pants', PALETTE.pants)) : '')
        + sect('Shoes', swatches('boots', PALETTE.shoes));
    } else if (tab === 'extras') {
      h = sect('Hat', `<div class="cr-hats">${HATS.map(([v, e, label]) => `<button data-k="hat" data-v="${v}" class="${L.hat === v ? 'on' : ''}" title="${label}"><span>${e}</span>${label}</button>`).join('')}</div>`)
        + (L.hat !== 'none' && L.hat !== 'crown' ? sect('Hat color', swatches('hatColor', PALETTE.cloth)) : '')
        + sect('Scarf', swatches('scarf', PALETTE.cloth, true))
        + sect('Gear', `<div class="cr-chips"><button data-tog="pack" class="${L.pack ? 'on' : ''}">🎒 Backpack</button></div>`)
        + sect('Cape color <small>(press C in the game)</small>', swatches('cape', PALETTE.cloth));
    }
    body.innerHTML = h;
    body.scrollTop = 0;
    const nm = body.querySelector('.cr-name');
    if (nm) { nm.oninput = () => { st.name = nm.value.trim(); plate.textContent = st.name || (parent ? 'You' : 'Your adventurer'); const q = el.querySelector('.cr-done'); if (q && !editing) q.style.display = st.name ? '' : 'none'; }; setTimeout(() => nm.focus(), 60); nm.onkeydown = (e) => { if (e.key === 'Enter') next.click(); }; }
    body.querySelectorAll('[data-age] button').forEach((b) => (b.onclick = () => {
      st.age = +b.dataset.v; st.grade = Math.max(0, Math.min(8, st.age - 6));
      if (!st.heightTouched) st.look.height = heightForAge(st.age, false);
      draw(); refresh();
    }));
    const gs = body.querySelector('.cr-grade'); if (gs) gs.onchange = () => (st.grade = +gs.value);
    body.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { st.mode = b.dataset.mode; draw(); }));
    body.querySelectorAll('.cr-sw').forEach((box) => box.querySelectorAll('button').forEach((b) => (b.onclick = () => { st.look[box.dataset.k] = b.dataset.v === '' ? null : +b.dataset.v; draw(); refresh(); })));
    body.querySelectorAll('.cr-chips[data-k] button').forEach((b) => (b.onclick = () => {
      const k = b.parentElement.dataset.k, v = b.dataset.v;
      st.look[k] = v === 'null' || v === '' ? null : v === 'false' ? false : v;
      draw(); refresh();
    }));
    body.querySelectorAll('button[data-k][data-v]:not(.cr-chips[data-k] button)').forEach((b) => (b.onclick = () => { st.look[b.dataset.k] = b.dataset.v; draw(); refresh(); }));
    body.querySelectorAll('[data-tog]').forEach((b) => (b.onclick = () => { st.look[b.dataset.tog] = !st.look[b.dataset.tog]; draw(); refresh(); }));
    const hr = body.querySelector('.cr-height'); if (hr) hr.oninput = () => { st.look.height = +hr.value; st.heightTouched = true; refresh(); };
  };
  el.querySelectorAll('.cr-tabs button').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; draw(); }));
  el.querySelector('.cr-dice').onclick = () => {
    const keep = { height: st.heightTouched ? st.look.height : null };
    st.look = randomLook(parent, st.age);
    if (keep.height) st.look.height = keep.height;
    draw(); refresh();
  };
  const close = () => { prev.dispose(); el.classList.remove('on'); el.innerHTML = ''; removeEventListener('keydown', onKey, true); };
  const finish = () => {
    if (!st.name && !editing) { tab = 'me'; draw(); const n = body.querySelector('.cr-name'); n?.classList.add('shake'); n?.focus(); return; }
    close();
    onDone({ name: st.name || profile?.name || 'Adventurer', age: st.age, grade: st.grade, mode: parent ? undefined : st.mode, outfit: { ...st.look }, ...(parent ? { role: 'parent' } : {}) });
  };
  next.onclick = () => {
    const i = TABS.findIndex((t) => t[0] === tab);
    if (!editing && i < TABS.length - 1) { if (tab === 'me' && !st.name) { const n = body.querySelector('.cr-name'); n?.classList.remove('shake'); void n?.offsetWidth; n?.classList.add('shake'); n?.focus(); return; } tab = TABS[i + 1][0]; draw(); return; }
    finish();
  };
  el.querySelector('.cr-back').onclick = () => { close(); onCancel?.(); };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); onCancel?.(); } };
  addEventListener('keydown', onKey, true);
  // a finish button that's always there once you have a name, so nobody has to click through every tab
  const quick = document.createElement('button'); quick.className = 'cr-done'; quick.textContent = editing ? 'Save ✔' : 'Done ✔';
  quick.onclick = finish; el.querySelector('.cr-foot').insertBefore(quick, next);
  draw(); refresh();
}
