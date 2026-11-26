// Text evidence for reading questions ("Prove it! Tap the sentence that tells you").
// Utah Core RI/RL 2.1 & 3.1: ask and answer questions, referring explicitly to the text.
// Each passage is split into paragraphs -> sentences; each question gets the sentence(s) that prove it.
// The automatic match can be overridden in the passage data with q.ev = [sentence indexes].

const STOP = new Set(('a an the and or but so to of in on at by for with from up down out into over is are was were be been am do does did ' +
  'has have had it its it\'s this that these those there their they them he she his her him you your we our us i me my what which who whom ' +
  'why how when where than then very just not no yes can could would should will one some any all each every as if about after before ' +
  'mostly passage story first last next tell tells told also too much many more most own felt feel make made get got go went').split(' '));

const norm = (s) => String(s).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]/g, ' ');
// a tiny stemmer: good enough to match "gathered"/"gather", "shelves"/"shelf", "pioneers"/"pioneer"
const stem = (w) => w.replace(/'s$/, '').replace(/(ies)$/, 'y').replace(/(ves)$/, 'f').replace(/(ing|ed|es|s)$/, '').replace(/(.)\1$/, '$1');
export const words = (s) => norm(s).split(/\s+/).filter((w) => w && !STOP.has(w)).map(stem).filter((w) => w.length > 1);

// Split into sentences; keeps closing quotes with their sentence. Same splitter is used for audio, highlight and evidence.
export function splitSentences(par) {
  const raw = (par.match(/[^.!?]+[.!?]+["'”’)]*|[^.!?]+$/g) || [par]).map((s) => s.trim()).filter(Boolean);
  const out = [];
  const nWords = (x) => x.split(/\s+/).length;
  for (const piece of raw) {
    const prev = out[out.length - 1];
    // '"A June sucker!" said Marta.' is one sentence; so is 'Clang! Clang!'
    if (prev && (/^[a-z]/.test(piece) || (nWords(prev) <= 2 && nWords(piece) <= 2))) out[out.length - 1] = prev + ' ' + piece;
    else out.push(piece);
  }
  return out;
}

// Hand-checked evidence where the automatic match isn't right: sentence snippets, [] = the whole text (traits, lessons).
const EV = {
  'beehive:0': ['called the Beehive State'],
  'marta-pail:1': ['frowned at first', 'waved goodbye'], 'marta-pail:2': ['how rare', 'babies to make'], 'marta-pail:3': [], 'marta-pail:4': ['filled a pail'],
  'thistle:2': ['began to slide'],
  'seeds:3': ['carries pollen', 'make seeds'],
  'aspens:1': ['called Pando', 'biggest living'],
  'brann-order:2': [], 'brann-order:3': ['Clang'],
  'golden-spike:2': ['about a week'],
  'ute:2': ['warm months', 'hunted deer', 'In winter they lived'],
  'pioneer-day:2': ['called irrigation', 'dug ditches'], 'pioneer-day:3': ['valley was dry', 'dug ditches'],
  'nell-moose:2': ['backed slowly', 'remembered what the ranger'],
};

export function structure(passage) {
  if (passage._st) return passage._st;
  const paras = passage.text.split(/\n\s*\n/).map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const sentences = [];
  const pages = paras.map((p, pi) => splitSentences(p).map((text) => { const s = { i: sentences.length, p: pi, text }; sentences.push(s); return s.i; }));
  Object.defineProperty(passage, '_st', { value: { paras, pages, sentences }, enumerable: false });
  return passage._st;
}

// -> { sentences: [i...], para } or null when the whole text is the evidence (main idea)
export function evidenceFor(passage, qi) {
  const q = passage.qs[qi];
  const st = structure(passage);
  const ev = q.ev || EV[`${passage.id}:${qi}`];
  if (ev) {
    if (!ev.length) return null;
    const hit = st.sentences.filter((x) => ev.some((snip) => x.text.includes(snip))).map((x) => x.i);
    if (hit.length) return { sentences: hit, para: st.sentences[hit[0]].p };
  }
  if (q.t === 'main' || q.t === 'trait') return null;
  const aw = new Set(words(q.a)), qw = new Set(words(q.q.replace(/"[^"]*"/g, (m) => m + ' ' + m)));   // quoted words in the question count double
  const scored = st.sentences.map((s) => {
    const sw = new Set(words(s.text));
    let sc = 0;
    for (const w of aw) if (sw.has(w)) sc += 2;
    for (const w of qw) if (sw.has(w)) sc += 1;
    return { i: s.i, sc };
  }).sort((a, b) => b.sc - a.sc);
  if (!scored[0].sc) return null;
  const top = scored[0].sc;
  const ok = scored.filter((s) => s.sc >= top * 0.85 && s.sc >= 2).map((s) => s.i);
  return { sentences: ok.length ? ok : [scored[0].i], para: st.sentences[(ok[0] ?? scored[0].i)].p };
}
