// The rune doors in Ingrid's archive (letters, sounds, spelling, word parts), run by the workshop engine.
// Each sealed door has a word-rune; the right letters or picture open it. Skye says every prompt out loud (🔊 says
// it again), so a child who can't read yet plays the same game.
//   kindergarten  k.letters  find the letter / which picture starts with it / the missing vowel (c_t) / read a word,
//                            pick its picture        k.sounds  same first sound        k.sight  find the word
//   grade 2-3     r.phonics  spell the word with rune tiles (syllable tiles for long words)
//                 r.words    put words together: sun+flower, un+happy, hope+ful, dis+like
import { PICS, CVC, SIGHT, SPELL, COMPOUND, AFFIX, DECOY_PARTS, LETTERS } from '../data/runes.js';
import { T } from '../data/skye-talk.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const WORDS = Object.keys(PICS);
// a few other words whose pictures look different from the answer's
const others = (word, n, test = () => true) => shuffle(WORDS.filter((w) => w !== word && PICS[w] !== PICS[word] && test(w))).slice(0, n);

export const RUNES = {
  id: 'runes', icon: '🔮', unit: 'Door', skills: ['k.letters', 'k.sounds', 'k.sight', 'r.phonics', 'r.words'],
  hands: { 'k.letters': [0, 1, 2, 3], 'k.sounds': [1], 'k.sight': [0, 1], 'r.phonics': [0, 1, 2, 3, 4, 5], 'r.words': [0, 1, 2, 3] },
  title: () => 'The rune doors',
  task(item) {
    const lv = item.level;
    switch (item.skill) {
      case 'k.letters': return [findLetter, startsWith, vowel, readWord][Math.min(lv, 3)]();
      case 'k.sounds': return lv === 1 ? sameSound() : null;
      case 'k.sight': return sight(lv);
      case 'r.phonics': return lv === 4 ? syllables() : spell(SPELL[Math.min(lv, 5)]);
      case 'r.words': return lv === 0 ? compound() : affix(lv - 1);
      default: return null;
    }
  },
  reward(g, c, first) { if (first) g.player.add('coins', 2); },
  finished(g) { g.guide?.say(g.guideTalk?.T?.rnDone || 'The archive is open! You read the runes!', { hold: 5000, now: true }); },
};

// ---- the door: a rune slot area on top, tiles below; one tap picks (or places), the slots can be tapped to undo
function door(el, { show, slots = 0, tiles, pickOne, speak, g }) {
  el.innerHTML = `<div class="rn-door"><div class="rn-arch"><button class="rn-say" title="Hear it again">🔊</button><div class="rn-show">${show}</div>
    ${slots ? `<div class="rn-slots">${Array.from({ length: slots }, (_, i) => `<i data-s="${i}"></i>`).join('')}</div>` : ''}</div></div>
    <div class="rn-tiles">${tiles.map((t, i) => `<button class="rn-tile ${t.pic && !t.label ? 'pic' : ''}" data-i="${i}">${t.pic ? `<span>${t.pic}</span>` : ''}${t.label ? `<b>${esc(t.label)}</b>` : ''}</button>`).join('')}</div>`;
  el.querySelector('.rn-say').onclick = () => g?.guide?.say(speak, { hold: 4000, now: true });
  return el;
}

function pickTask({ key, show, tiles, answer, say, speak, hints, react }) {
  return {
    key, answer, say, speak, hints, react: react || (() => 'That rune doesn’t fit. Try another one!'), go: '🔮 Open the door', empty: T.rnTap,
    mount(el, api) {
      let chosen = null;
      door(el, { show, tiles, speak, g: api.g });
      const btns = [...el.querySelectorAll('.rn-tile')];
      btns.forEach((b) => (b.onclick = () => { chosen = +b.dataset.i; btns.forEach((x) => x.classList.toggle('on', x === b)); }));
      return {
        value: () => chosen,
        help: () => btns.forEach((b, i) => { if (i !== answer && Math.random() < 0.6) b.classList.add('dim'); }),
        solve: (done) => { chosen = answer; btns.forEach((x, i) => x.classList.toggle('on', i === answer)); btns[answer].classList.add('glow'); done(); },
        celebrate: () => el.querySelector('.rn-door').classList.add('open'),
      };
    },
  };
}

function findLetter() {
  const L = pick(LETTERS), opts = shuffle([L, ...shuffle(LETTERS.filter((x) => x !== L)).slice(0, 3)]);
  return pickTask({ key: `runes:letter:${L}`, show: '<b class="rn-q">?</b>', tiles: opts.map((x) => ({ label: x })), answer: opts.indexOf(L),
    say: `This door opens for the letter ${L}. Find it!`, speak: T.rnFindLetter(L),
    hints: [T.rnFindLetter(L), `${L} looks like this: ${L}.`, `It's this one: ${L}.`] });
}
function startsWith() {
  const word = pick(WORDS.filter((w) => w.length <= 6)), L = word[0].toUpperCase();
  const opts = shuffle([word, ...others(word, 3, (w) => w[0] !== word[0])]);
  return pickTask({ key: `runes:starts:${word}`, show: `<b class="rn-big">${L}</b>`, tiles: opts.map((w) => ({ pic: PICS[w] })), answer: opts.indexOf(word),
    say: `The rune says ${L}. Which picture starts with ${L}?`, speak: T.rnStartsWith(L),
    hints: [T.rnStartsWith(L), `Say each picture's name. Listen for the first sound.`, `${word}! ${word} starts with ${L}.`] });
}
function vowel() {
  const word = pick(CVC), i = [...word].findIndex((c) => 'aeiou'.includes(c)), v = word[i];
  const opts = ['a', 'e', 'i', 'o', 'u'];
  const shown = word.slice(0, i) + '_' + word.slice(i + 1);
  return pickTask({ key: `runes:vowel:${word}`, show: `<span class="rn-pic">${PICS[word]}</span><b class="rn-word">${shown}</b>`, tiles: opts.map((x) => ({ label: x })), answer: opts.indexOf(v),
    say: `Which letter is missing in ${word}?`, speak: T.rnVowel(word),
    hints: [T.rnVowel(word), `Say it slowly: ${[...word].join(' - ')}. What's the sound in the middle?`, `${word} needs ${v}.`] });
}
function readWord() {
  const word = pick(CVC.filter((w) => PICS[w])), opts = shuffle([word, ...others(word, 3)]);
  return pickTask({ key: `runes:read:${word}`, show: `<b class="rn-word">${word}</b>`, tiles: opts.map((w) => ({ pic: PICS[w] })), answer: opts.indexOf(word),
    say: 'Read the word on the door. Which picture is it?', speak: T.rnReadWord,
    hints: [T.rnReadWord, `Sound it out, one letter at a time: ${[...word].join(' - ')}.`, `It says ${word}.`] });
}
function sameSound() {
  const word = pick(WORDS.filter((w) => w.length <= 5)), match = pick(WORDS.filter((w) => w !== word && w[0] === word[0] && PICS[w] !== PICS[word]));
  if (!match) return startsWith();
  const opts = shuffle([match, ...others(word, 2, (w) => w[0] !== word[0])]);
  return pickTask({ key: `runes:same:${word}`, show: `<span class="rn-pic">${PICS[word]}</span>`, tiles: opts.map((w) => ({ pic: PICS[w] })), answer: opts.indexOf(match),
    say: `Which picture starts with the same sound as ${word}?`, speak: T.rnSameSound(word),
    hints: [T.rnSameSound(word), `${word} starts with ${word[0]}. Say each picture's name.`, `${match}! ${word} and ${match} both start with ${word[0]}.`] });
}
function sight(lv) {
  const list = SIGHT[Math.min(lv, 1)], w = pick(list), opts = shuffle([w, ...shuffle(list.filter((x) => x !== w)).slice(0, 3)]);
  return pickTask({ key: `runes:sight:${w}`, show: '<b class="rn-q">👂</b>', tiles: opts.map((x) => ({ label: x })), answer: opts.indexOf(w),
    say: `This door opens for the word ${w}. Find it!`, speak: T.rnSight(w),
    hints: [T.rnSight(w), `${w} starts with the letter ${w[0]}.`, `It's this one: ${w}.`] });
}

// ---- spelling: tap tiles into the slots, tap a slot to take a tile back
function spellTask({ key, pieces, answer, show, say, speak, hints, decoys }) {
  const tiles = shuffle([...pieces, ...decoys]).map((x) => ({ label: x }));
  return {
    key, answer, say, speak, hints, go: '🔮 Open the door', empty: T.rnTap,
    check: (v) => v === answer,
    react: (v) => (v.length < answer.length ? 'The rune isn’t finished yet!' : 'Hmm, the door won’t budge. Check each letter.'),
    mount(el, api) {
      door(el, { show, slots: pieces.length, tiles, speak, g: api.g });
      const btns = [...el.querySelectorAll('.rn-tile')], slots = [...el.querySelectorAll('.rn-slots i')];
      let placed = [];   // tile indexes
      const draw = () => {
        slots.forEach((s, i) => { s.textContent = placed[i] != null ? tiles[placed[i]].label : ''; s.classList.toggle('full', placed[i] != null); });
        btns.forEach((b, i) => b.classList.toggle('used', placed.includes(i)));
      };
      btns.forEach((b, i) => (b.onclick = () => { if (placed.includes(i) || placed.length >= slots.length) return; placed.push(i); api.sfx?.('tick'); draw(); }));
      slots.forEach((s, i) => (s.onclick = () => { if (placed[i] == null) return; placed.splice(i, 1); draw(); }));
      draw();
      return {
        value: () => (placed.length ? placed.map((i) => tiles[i].label).join('') : null),
        help: () => { // the first letter goes in by itself
          if (!placed.length) { const i = tiles.findIndex((t, k) => t.label === pieces[0] && !placed.includes(k)); if (i >= 0) { placed = [i]; draw(); } }
        },
        solve: (done) => {
          placed = []; draw();
          let k = 0;
          const step = () => { if (k >= pieces.length) return done(); const i = tiles.findIndex((t, j) => t.label === pieces[k] && !placed.includes(j)); placed.push(i); k++; draw(); setTimeout(step, 420); };
          setTimeout(step, 300);
        },
        celebrate: () => el.querySelector('.rn-door').classList.add('open'),
      };
    },
  };
}
function spell(list) {
  const word = pick(list), pieces = [...word];
  const decoys = shuffle('abcdefghijklmnopqrstuvwxyz'.split('').filter((c) => !word.includes(c))).slice(0, Math.max(2, 7 - word.length));
  return spellTask({ key: `runes:spell:${word}`, pieces, answer: word, decoys,
    show: PICS[word] ? `<span class="rn-pic">${PICS[word]}</span>` : '<b class="rn-q">👂</b>',
    say: `The rune on this door is the word ${word}. Spell it to open the door!`, speak: T.rnSpell(word),
    hints: [T.rnSpell(word), `Say it slowly and listen for each sound. It starts with ${word[0]}.`, `${word}: ${[...word].join(' - ')}.`] });
}
function syllables() {
  const [a, b, word] = pick(SPELL[4]);
  const decoys = shuffle(SPELL[4].flatMap((x) => [x[0], x[1]]).filter((x) => x !== a && x !== b)).slice(0, 3);
  return spellTask({ key: `runes:syl:${word}`, pieces: [a, b], answer: word, decoys,
    show: `<span class="rn-pic">${PICS[word]}</span>`, say: `This door needs ${word}. Build it from two parts!`, speak: T.rnSpell(word),
    hints: [T.rnSpell(word), `Clap it: ${a} - ${b}. Two parts.`, `${a} + ${b} = ${word}.`] });
}
function compound() {
  const [a, b] = pick(COMPOUND), word = a + b;
  const decoys = shuffle(COMPOUND.flat().filter((x) => x !== a && x !== b)).slice(0, 3);
  return spellTask({ key: `runes:comp:${word}`, pieces: [a, b], answer: word, decoys,
    show: PICS[word] ? `<span class="rn-pic">${PICS[word]}</span>` : `<b class="rn-word">?</b>`, say: `Put two words together to make ${word}!`, speak: T.rnCompound(word),
    hints: [T.rnCompound(word), `${word} is two little words stuck together. What's the first one?`, `${a} + ${b} = ${word}.`] });
}
function affix(set) {
  const [a, b, meaning] = pick(AFFIX[Math.min(set, 2)]), word = a + b;
  const decoys = shuffle(DECOY_PARTS.filter((x) => x !== a && x !== b)).slice(0, 3);
  return spellTask({ key: `runes:affix:${word}`, pieces: [a, b], answer: a + b, decoys,
    show: `<b class="rn-mean">“${esc(meaning)}”</b>`, say: `This door opens for a word that means “${meaning}”. Build it!`, speak: T.rnMeaning(meaning),
    hints: [T.rnMeaning(meaning), `Find the base word first, then the part that changes its meaning.`, `${a} + ${b} = ${a + b}.`] });
}
