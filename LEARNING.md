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
A little mountain bluebird who rides at the child's shoulder and keeps the day on track.
- **Daily plan:** finds the Path most behind on today's Trail, then the closest fun way to do it: an active Path quest,
  an unread Lore Stone / history marker, an unstudied animal or plant, a townsperson whose job fits, a notice board,
  or (if nothing is near) a quick 3-question quiz right where they stand.
- **Leads the way:** "Show me the way" sets the waypoint and Skye flies ahead; "Here it is! Press E" on arrival.
- **Paces the session:** greets with the plan, praises after every challenge (extra encouragement after tricky ones),
  suggests the next step, calls a brain break after N minutes of learning (parent setting), cheers when the Trail is done
  and then stops nudging. Idle nudges every 4 minutes (Gentle) or 2 minutes (Focused), never during fights, talks or menus.
- **Answers questions (H or click her portrait):** built-in answers for what-next / where / how-am-I-doing / how-do-I…,
  and Claude for everything else when the server is on (kid-safe persona; replies can trigger actions: next, show, quiz).
  During a problem she is also the tutor who re-explains after two misses (never the answer).

## Voices (`src/learn/voice.js`, `src/learn/cast.js`, `tools/tts_server.py`)
Every character has a Kokoro neural voice (local, free, CPU). Each line tries, in order:
1. a pre-recorded MP3 (`npm run bake-voices` records all scripted dialogue into `public/voices`, ~400 lines) — instant, works when hosted with no server,
2. live Kokoro through `/api/tts` (generated problems, AI replies), a sentence at a time, cached on disk,
3. the browser's built-in voice.
Questions are read aloud by Skye. Parents can turn voices off per child.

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
