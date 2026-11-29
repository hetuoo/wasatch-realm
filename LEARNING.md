# Wasatch Realm — the learning layer ("school you don't notice")

The Questworld idea (4 subjects, Utah Core, adaptive pacing, hint ladder, no fail screens) rebuilt
inside the open world. A child never "goes to class": they help townsfolk, read old stones, study
animals, haggle, find their way — and every one of those moments is a Utah Core standard at the
right level for *that* child.

## Design principles
1. **Learning is the verb, not a detour.** Problems come from NPCs with reasons ("my ledger got rained on"),
   from places (history markers at the real sites), and from play (studying the coyote you're fighting).
2. **Learning makes you a better adventurer.** Wayfinding gives a compass and map grid; studying a species
   makes you stronger against it; Reckoning lets you haggle and grow savings; Naturecraft earns a pet.
3. **Own pace, always.** Every skill is a ladder; the child sits where they are, not where their grade is.
4. **Never fail.** Wrong answers climb a hint ladder (nudge → picture labels → worked example + glowing answer,
   optional AI re-explanation). The task always completes.
5. **Parents see the school; kids see the adventure.** The kid sees Paths, ranks, stars and a Codex.
   The parent sees Utah standard codes, accuracy, minutes and a plain-English summary.

## The four Paths
| School subject | In-game Path | Mentor | Feels like |
|---|---|---|---|
| Math | ⚖️ Reckoning | Merchant Hollis, Smith Brann | counting coins, forge orders, measuring fences, fair shares |
| Reading | 📜 Lore | Archivist Ingrid | faded letters, Lore Stones, word-tiles, riddles |
| Science | 🍃 Naturecraft | Naturalist Juniper (new) | field study (Q), landforms, materials & heat at the forge |
| Social Studies | 🧭 Wayfinding | Wren | compass rose, grid maps, Utah symbols, history markers, town council |

Path levels use the same 1–99 curve as the RPG skills; ranks at 1/5/10/15/20/30/40
(Novice → Apprentice → Journeyman → Adept → Expert → Master → Grandmaster).
**Scholar level** = the average of the four.

## Where the learning lives (all adaptive)
- **Path questlines** (`data/quests.js`, ids wf*, rk*, lo*, nc*): story quests whose `learn` steps are problems posed by the NPC.
- **Notice boards** in every town: 3 daily errands from real local NPCs, subjects behind on today's Trail first;
  some send you to another town (a short trip, then the problems on arrival).
- **NPC puzzles**: "🎲 Got a puzzle for me?" on any named NPC, themed to their job, 3 per NPC per day.
- **Lore Stones / history markers / ranger signs**: 20 original passages placed at the real places they describe; reading + questions fills the **Codex**.
- **Field Study (Q)**: any animal or plant → field note + a science question → **Field Journal** + combat bonus.
- **Shops**: Haggle (money problem → 20% off). **Bank**: saved coins earn 2%/day interest (2.4.1).
- **Daily Trail**: a goal per subject per day (parent-set, default 4 right answers); finishing all four drops a chest.

## Skye, the guide bird (`src/learn/guide.js`)
A little mountain bluebird who rides at the child's shoulder. She always knows **the one best next thing**.
- **"Lead me" is one action:** press **N**, tap the yellow *Next up* card, or say/type "take me to the next thing".
  Skye works out the destination and flies ahead with a sparkle trail and a waypoint; on arrival she says what to press.
  Long trips go through waystones ("touch it, then pick Orem"). Quizzes start right where they stand. *Shift+N* / "something else" picks a different subject.
- **How she picks:** tutorial with Wren first → today's Daily Trail (the Path most behind; Path quests and mentors first because they
  carry the story, then unread Lore Stones/history markers, unstudied animals/plants, townsfolk puzzles by job, notice boards, or a quiz)
  → once the Trail is done: the tracked story quest, a nearby quest giver, or a fun idea (fishing, a peak, a new town).
  Every quest step (all 79) resolves to a place: the NPC, a tree/rock of the right type, a fishing spot, a furnace/anvil/range, a camp, or a hunting tip.
- **Paces the session:** praise after challenges, brain break after N minutes, Trail celebration, idle nudges every 4 min (Gentle) / 2 min (Focused).
- **Answers questions:** **H** to type, **hold V** to talk (local Whisper `small.en`, ~1.4 s on CPU). Built-in answers for lead/next/progress/how-to;
  Claude for everything else when the key works (actions: lead, other, fun, quiz, next).

## Fitting the child: stages and grade bands (`src/learn/stage.js`, test `tools/flow12.mjs`)
Every child gets a **stage** from their grade (and age), and the whole game follows it. Parents can override any setting;
anything left alone keeps following the stage, so moving a child up a grade changes everything at once.

| Stage | Who | Reading | Answers | Skye |
|---|---|---|---|---|
| pre | Kindergarten, not reading yet | everything spoken; stories read *and* paged by Skye ("just listen"); rest on any button to hear it | 3 at most, pictures, numbers or letters, each with 🔊 | leads every step, chatty, story hook |
| early | 1st grade (or "not reading yet") | same as pre | 3, pictures where possible | leads, chatty |
| kid | 2nd–3rd | questions read aloud, read-along passages, "prove it" | 4 | guides with countdowns, celebrates |
| tween | 4th–5th | reads on their own (tap to hear), "prove it" | 4 | helps when asked, no countdowns |
| teen | 6th and up | reads on their own, deeper passages | 4 | a quiet scout: short hello, no story pushed, speaks only for danger and new places |

**Grade bands.** The adaptive engine only draws from skills that have levels in the child's band (about 1.5 grades below to
1 grade above). This applies everywhere questions come from: Skye's quizzes, notice boards, townsfolk puzzles, quest steps
that name a skill (they are swapped for an in-band skill of the same subject, keeping the job's role), haggling, field
study, Lore Stones. Kindergarten picture skills stop at 1st grade.

**Content by band.** K (14 skills, Utah K standards in `reference/utah-k-standards.md`): counting, more/fewer,
adding and taking away with pictures, shapes and positions, letters, first/last sounds, syllables, compound words, sight
words, weather, living things, pushes and pulls, long ago, maps, helpers and rules, needs and wants. Grades 2–3: the
original ladders. Grades 4–8 (`reference/utah-grade-4-8-standards.md`): big-number arithmetic, fractions, decimals,
ratios and percents, integers, expressions and equations through systems and slope, geometry through the Pythagorean
theorem and volume, data/probability/exponents; Earth and space, energy and forces, matter and chemistry, life science,
climate and resources; Utah Studies (4th and 7th grade), founding of the United States; word roots, figurative language,
connotation; close reading of 10 deeper passages (inference, theme, structure, author's purpose, best evidence).
Lore Stones give older readers the deeper passage for the same place, and pre-readers just the who/what questions.

**Voice.** `npx vite` now starts the voice/AI server too (unless `NO_AUTO_VOICES=1`), so a child who can't read always
hears the questions. Every kindergarten question and answer is also pre-recorded.

## Skye gets around (paths, pointing, talking)
- **Leads around things, not through them:** a walkable path (A*) around buildings, town walls, water and cliffs, preferring
  roads; she flies a few metres ahead along it, so you just follow her. Wander off and she calls you back.
- **Points things out:** she flies over, a ring glows under the thing, and she says what it is and which key to press:
  Lore Stones, animals and plants to study, people with quests, the tree or rock your quest needs, fishing spots, the feather beam.
- **Always talking (parents can turn it down):** danger and low health, "Welcome to Orem!", summits, dusk and dawn,
  "we're almost there", and Utah facts from the Sticker Book while you explore. Every sentence is pre-recorded.
- **Controller:** works with any standard gamepad, in the world and in every menu (see NOTES.md for the buttons).

## The engagement loop: Spark (`src/learn/spark.js`, `src/ui/spark-ui.js`, test `tools/flow10.mjs`)
Duolingo-style "you're always being rewarded", pointed at **effort and learning**, with a reason to come back **tomorrow**
rather than a reason to never stop. Rules we keep: nothing is bought, no ads, guessing earns nothing (rushed or hinted
answers don't build a combo), every reward is earned by playing, and the day ends on a high note with a teaser for tomorrow.

**The first minute (the hook):** Skye: "Something amazing happened last night. Want to hear my secret?" → Chapter 1 of
*Skye's Secret* (read-along, words light up) → cliffhanger → Welcome Gift chest (party hat for Skye, a sticker, a Flame Shield)
→ Skye leads to a glowing feather piece 30 seconds away in Provo (a beam of light) → found! → countdown → the tutorial.

**Every lesson:** combo flame in the card (3/5/10 in a row pay coins, rising notes) → **Lesson Complete** screen: the streak flame
lights first, then XP / first-try % / best combo / coins count up, Trail and daily-quest bars fill, a finished quest shows 🎁.
Single quick questions (a haggle, a field note) get a small toast instead.

**Momentum (Skye moves on by herself):** whenever something finishes (a lesson, a quest step, a feather piece) the Next card
counts down 3-2-1 and Skye flies to the next thing. "Not now" pauses her for 3 minutes; how-to tips are said at once; fun
ideas are only offered; "Later" on a chapter or feather hunt is respected. Parent switch: *Skye moves on by herself*.

**Every day:** 🔥 **streak** (a day counts at the first finished lesson; Flame Shields, max 2, cover a missed day; parents can make
weekends not count; milestones 3/7/14/30 give Skye hats + shields). 🎯 **3 daily quests** (2 learning + 1 adventure; day one is
easy so the first chest comes fast) → a chest each, all three → Daily Chest. **Trail done** → Trail Treasure + the next chapter
(if the last feather piece was found; max one chapter a day) + a "Today's Trail is done!" wrap with tomorrow's teaser.

**Collect:** 📖 **Sticker Book (B)**: 46 stickers in 4 sets (Utah Symbols, Wild Utah, Amazing Places, the story's 10 feather
pieces), each a true Utah fact Skye reads aloud; chests never give duplicates; a pity counter keeps the wait short; a full set
pays 150 coins. **Skye's hats** (11, shown on her in 3D) from streaks, chests and finishing the story.

**Skye's Secret** (`src/learn/data/story.js`): 10 chapters at a 2nd-grade reading level: the lake glows, Skye's Song Feather
shatters, Magnus the show-off magpie races her for the pieces, turns out to be lonely, becomes a friend; Grandma Azure; the
finale at Saltair. Each chapter ends on a cliffhanger and hides the next piece at a real place (Provo → Orem → Pleasant Grove →
American Fork → Saratoga Springs → Springville → Spanish Fork → Sundance → Saltair). Season 2 can reuse the same machinery.

Tuning knobs: `DQ` (quest pool and goals) and chest odds in `spark.js`; `STREAK_GIFTS`, stickers and hats in `data/stickers.js`.

## School before play (on by default for every student, 2026-11-28)
Everyone shares one online world; anyone under 16 does a little school each day before free adventure.
Parent dashboard → *School before play*: every day (default) / only during school hours (days + times) / off.
- Today's goal: the Daily Trail (the daily goal per subject, in all four) and optionally N minutes of **active** learning
  (time answering, reading, or walking to a learning stop with recent input; default no minimum).
- Until then Skye leads from one learning stop to the next. Rides, gathering, fishing, crafting, shops and the bank wait
  ("Rides wait until school's done! 9 of 16 lessons done today." + Lead me). Exceptions: the tutorial, anything Skye is
  leading to (a quest that needs ore still works; not rides), riding along in someone else's truck, and combat.
- Always visible: the **School today** card under the minimap (lessons done of total, a bar, the four subjects, what
  unlocks; click it for My progress), **P = My progress** (today, Scholar level, streak, stickers, grade mastery per subject,
  Paths), the player card on the title screen, and online name tags (📚 At school 9/16 / 🏕 Free adventure).
- Done: banner + fanfare "🏕 Free adventure!", the card turns green, free roam for the rest of the day.

## Voices (`src/learn/voice.js`, `src/learn/cast.js`, `tools/tts_server.py`)
Every character has a Kokoro neural voice (local, free, CPU). Each line tries, in order:
1. a pre-recorded MP3 (`npm run bake-voices` records all scripted dialogue into `public/voices`, ~400 lines) — instant, works when hosted with no server,
2. live Kokoro through `/api/tts` (generated problems, AI replies), a sentence at a time, cached on disk,
3. the browser's built-in voice.
Questions are read aloud by Skye. Parents can turn voices off per child.
Speech-to-text (`tools/stt_server.py`, port 8789) uses the faster-whisper install from the HETU voice venv (`~/.local/share/hetu/voice/venv`; override with WHISPER_PY).

## The adaptive engine (`src/learn/learner.js`)
- 25 skills, 115 levels, each level tagged with grade + Utah codes (`curriculum.js`).
- Placement: start slightly below grade; in a skill's first 6 problems each clean answer jumps a level.
- Mastery: 3 clean answers in a row → level mastered, move up. 2 first-try misses in a row → step down.
- Spaced review of mastered levels at 1, 3, 7, 21 days.
- Every answer is logged (skill, level, right first try, attempts, hints, time, where it happened). Reports are computed from that log.
- Problems are generated lazily, one at a time, so a level-up applies to the very next problem.
- Content: math is fully generated (infinite); reading uses word banks + 20 passages; science and social use
  hand-checked banks where every wrong answer is really wrong. `node tools/learn-test.mjs` checks ~47,000 generated problems.

## Standards coverage (from the official USBE PDFs, see reference/)
Grades 2–3 across Math, ELA reading, SEEd science and Social Studies, plus grade-1 review at the bottom of
some ladders. Not covered yet: writing (W strand), speaking/listening, fluency timing (R.4), 3.4.x (a world community), engineering-design standards.

## AI (optional, server-side key)
- **NPC conversations** know the child's age/grade: short simple sentences, encouraging, never ask for personal info.
- **Owl the tutor**: after 2 misses, re-explains the idea in new words; the server refuses to pass any text that contains the answer.
- Without the server everything still works (mock mode: `npm run ai:mock`).

## Multiplayer plan (recommended, not built yet)
**Shared world, private progress** — exactly what this codebase already assumes:
- Each client owns its quests, problems, wildlife and NPC conversations. Nothing about learning is shared.
- The server only relays **presence**: position, facing, animation, outfit, pet, name, Path badges, emotes.
- **Kid-safe social**: no free text between players. Emotes + a fixed phrase wheel ("Follow me!", "Look!", "Good job!").
  Friends only by parent-approved friend codes. Family/classroom **realms** joined by code, not public lobbies.
- Later: co-op errands (two kids, one board errand, each answers their own adaptive problems), a shared Daily Trail bonus.
- Accounts: a parent account owns child profiles and holds the saves server-side so they follow the child between devices.
  **Before any public launch:** COPPA (US) requires verifiable parental consent to collect data from under-13s — design consent in from day one (it's already an open question in the Product Overview).
- Tech: the existing Node server + WebSockets (`ws`), 10 Hz state, interpolation on clients, rooms of ~20.

## Roadmap
1. **Playtest with the 8-year-old** (now): watch where they get stuck, which errands they pick, whether the Trail pulls them back.
2. Tune: level ladders, daily goal, hint wording, which subjects feel like "school".
3. More content: passages (target 60), more errand flavours per town, grade 1 and grade 4 ladders, writing prompts that an AI can respond to kindly.
4. Presence multiplayer (family realm), then co-op errands.
5. Voices: Kokoro TTS for NPC lines and read-aloud.
6. Parent weekly email/summary, server-side saves, consent flow.

## Open decisions for the family
- The 8-year-old's actual grade (2nd or 3rd) and what their school uses for reading (phonics order, sight words).
- Daily goal size (default 4 right answers per subject ≈ 10–15 minutes).
- Gentle adventure on or off.
- Whether AI conversations are on for the kids.
