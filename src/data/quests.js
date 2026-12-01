// Quest content. Step types:
//   talk     {npc, say:[...]}                     - speak to an NPC (lines shown, then advance)
//   gather   {item, count}                        - collect items (counted from gather/loot events)
//   craft    {item|items, count}                  - make items (craft events; item 'fire' = light a fire)
//   kill     {creature|creatures, count, spawn?, tag?, give?}  - defeat creatures; spawn = place id for a quest foe
//   visit    {place, r}                           - reach a place
//   pickup   {place, item, label}                 - a glowing object appears at the place; E to take it
//   deliver  {npc, item, count, say:[...]}        - hand items to an NPC
//   have     {item}                               - be carrying an item
//   level    {skill, lvl}
// Optional per step: timeLimit (s) + failTo (step index) ; text = journal/tracker line
export const QUESTS = [
  // =====================================================================================
  // TUTORIAL
  // =====================================================================================
  {
    id: 'first_steps', title: 'First Steps', giver: 'wren', tier: 'Novice',
    offer: [
      'New to the valley? Then you’ll want the basics, trailmate.',
      'Out here you live off the land: chop wood, mine ore, light fires, forge your own tools.',
      'Do a few things for me and I’ll make sure you leave Provo with a fishing rod and some coin.',
    ],
    accept: 'Ha! Knew you had the look. Start with trees — any pine will do. Walk up to one and press E.',
    steps: [
      { type: 'gather', item: 'logs_pine', count: 3, text: 'Chop 3 pine logs (press E at a pine tree)' },
      { type: 'craft', item: 'fire', count: 1, text: 'Light a fire: open your pack (I) and click the logs' },
      { type: 'gather', item: 'ore_copper', count: 1, text: 'Mine 1 copper ore (orange-flecked rocks)' },
      { type: 'gather', item: 'ore_tin', count: 1, text: 'Mine 1 tin ore (pale-flecked rocks)' },
      { type: 'craft', item: 'bar_bronze', count: 1, text: 'Smelt a bronze bar at the furnace in Provo' },
      { type: 'talk', npc: 'wren', text: 'Return to Wren outside Provo', say: [
        'Look at you — wood, fire, ore AND metal. You’re practically a local.',
        'Here: a fishing rod for Utah Lake, some coin, and a word of advice.',
        'Talk to people. Everybody in this valley needs something, and they pay in coin and stories.',
        'Talk to me again — there\u2019s more to being an adventurer than chopping trees. And Archivist Ingrid in Provo has been muttering about the mountains.',
      ] },
    ],
    rewards: { coins: 60, items: { rod: 1, bread: 3 }, xp: { woodcutting: 120, mining: 100, firemaking: 80, smithing: 60 } },
    // kindergarten / 1st grade (Age Rules): two short lines, three small jobs, no fire or furnace
    young: {
      offer: ['Hi! I’m Wren. Welcome to the valley!', 'Want to learn some tricks?'],
      accept: 'Yay! Find a pine tree. Press E!',
      steps: [
        { type: 'gather', item: 'logs_pine', count: 2, text: 'Chop 2 logs at a pine tree' },
        { type: 'gather', item: 'ore_copper', count: 1, text: 'Mine an orange rock' },
        { type: 'talk', npc: 'wren', text: 'Go back to Wren', say: ['Wow! You did it!', 'Here is a fishing rod for you!'] },
      ],
    },
  },

  // =====================================================================================
  // THE FOUR PATHS (the learning layer, woven into story). `learn` steps pose adaptive
  // problems through the NPC; the child's own level decides how hard they are.
  // =====================================================================================
  {
    id: 'wf1', title: 'The Wayfinder’s Way', giver: 'wren', tier: 'Path of Wayfinding', path: 'social', requires: ['first_steps'],
    offer: [
      'Here’s a secret, trailmate: real adventurers walk four paths, not one.',
      'Reckoning for numbers, Lore for reading, Naturecraft for living things, and Wayfinding for maps and the story of the land.',
      'I’m a Wayfinder. If you can read a compass rose, I’ll give you the compass I carried as a kid.',
    ],
    accept: 'Let’s start right here.',
    steps: [
      { type: 'learn', npc: 'wren', skills: ['ss.maps'], count: 3, intro: 'Look at my compass rose. Show me what you know.', text: 'Show Wren you can read a compass rose', after: 'Now go north to Orem. North is UP on the map.' },
      { type: 'visit', place: 'town_orem', r: 30, text: 'Travel NORTH to Orem (north is up on your map)' },
      { type: 'lore', count: 1, text: 'Read a Lore Stone or history marker (they glow ✨)' },
      { type: 'talk', npc: 'wren', text: 'Return to Wren outside Provo', say: ['You found your way and read the land’s own story. That’s Wayfinding!', 'Here: my old brass compass. Look at the top of your screen — it always shows which way you face.', 'Check the notice boards in every town, too. Folks always need help, and it’s good practice.'] },
    ],
    rewards: { coins: 40, flags: { compass: true }, unlock: 'Compass at the top of your screen' },
    young: {
      offer: ['I love maps!', 'Want to play a map game?'],
      accept: 'Let’s go!',
      steps: [
        { type: 'learn', npc: 'wren', skills: ['k.maps'], count: 2, intro: 'Let’s look at a map!', text: 'Play the map game with Wren', after: 'Great job! Now find a glowing stone.' },
        { type: 'lore', count: 1, text: 'Find a glowing stone. Press E!' },
        { type: 'talk', npc: 'wren', text: 'Go back to Wren', say: ['You did it!', 'Here is my old compass!'] },
      ],
    },
  },
  {
    id: 'wf2', title: 'Map Maker', giver: 'wren', tier: 'Path of Wayfinding', path: 'social', requires: ['wf1'],
    offer: ['Ready for real map work? A good Wayfinder knows Utah’s land and its symbols, and helps anyone who asks.'],
    accept: 'Questions first, then go help somebody from a notice board.',
    steps: [
      { type: 'learn', npc: 'wren', skills: ['ss.utah', 'ss.maps'], count: 4, intro: 'Tell me about the land we stand on.', text: 'Answer Wren’s questions about Utah' },
      { type: 'errand', count: 1, text: 'Finish an errand from any notice board 📌' },
      { type: 'talk', npc: 'wren', text: 'Return to Wren', say: ['Word travels fast — they say you did good work!', 'Your world map now has a grid with letters and numbers. Call out squares like "C4" to find anything.'] },
    ],
    rewards: { coins: 60, flags: { mapGrid: true }, unlock: 'World map grid (A–H, 1–8)' },
    young: {
      offer: ['You are good at maps!', 'Want to play more map games?'],
      accept: 'Let’s go!',
      steps: [
        { type: 'learn', npc: 'wren', skills: ['k.maps'], count: 2, intro: 'Look at my map!', text: 'Play map games with Wren' },
        { type: 'talk', npc: 'wren', text: 'Talk to Wren', say: ['You are a map star!', 'Your map has letters and numbers now.'] },
      ],
    },
  },
  {
    id: 'rk1', title: 'The Counting House', giver: 'hollis', tier: 'Path of Reckoning', path: 'math',
    offer: ['Ah, a customer! Or... an apprentice? My ledgers are a mess and my eyes aren’t what they were.', 'Help me count the till and I’ll teach you the trader’s greatest trick: haggling.'],
    accept: 'Splendid! Coins first.',
    steps: [
      { type: 'do', activity: 'counter', npc: 'hollis', skills: ['m.money'], count: 4, say: ['Busy market day, and my knees are done. Mind my stall for a bit?', 'Customers pay, you count it up and give the right change. The till is under the counter.'], text: 'Mind Hollis’s stall for 4 customers', after: 'Look at you, a natural behind the counter.' },
      { type: 'learn', npc: 'pell', skills: ['m.addsub', 'm.place'], count: 3, intro: 'Hollis sent you? Good. These deposit slips need adding up.', text: 'Check the deposit slips with Banker Pell in Provo' },
      { type: 'talk', npc: 'hollis', text: 'Return to Hollis', say: ['Pell says you’re sharp! Here’s the trick: in any shop, try "Haggle". Solve the trader’s puzzle and you’ll get a fifth off.', 'And a tip from an old merchant: coins in the bank earn interest every day. Savers win in the end.'] },
    ],
    rewards: { coins: 50, flags: { haggle: true }, unlock: 'Haggling in shops' },
    young: {
      offer: ['Hi! I sell apples and bread.', 'Can you help me count?'],
      accept: 'Yay! Let’s count!',
      steps: [
        { type: 'learn', npc: 'hollis', skills: ['k.count'], count: 3, intro: 'Let’s count my things!', text: 'Count with Hollis', after: 'Great counting!' },
        { type: 'learn', npc: 'pell', skills: ['k.compare', 'k.count'], count: 2, intro: 'Hollis sent you? Let’s count!', text: 'Help Pell at the bank' },
        { type: 'talk', npc: 'hollis', text: 'Go back to Hollis', say: ['You are a great counter!', 'Here are some coins for you!'] },
      ],
    },
  },
  {
    id: 'rk2', title: 'Brann’s Big Order', giver: 'brann', tier: 'Path of Reckoning', path: 'math', requires: ['rk1'],
    offer: ['The miners of Alta ordered ten pickaxes, and the Citadel wants swords, and I’ve lost count of all of it!', 'You’ve got a head for numbers. Help me plan the order?'],
    accept: 'Grab a stool by the anvil.',
    steps: [
      { type: 'do', activity: 'forge', npc: 'brann', skills: ['m.multdiv'], count: 4, say: ['Orders on the board, bars in the rack. You stack, I hammer.', 'Get the count right. Too few and something goes out half-made. Too many and that’s my money in the scrap pile.'], text: 'Fill 4 forge orders with Brann', after: 'Good hands, good head. Now come see the footbridge out back.' },
      { type: 'do', activity: 'bridge', npc: 'brann', skills: ['m.place', 'm.measure'], count: 3, say: ['The footbridge over the creek out back has holes in it. Planks are in the shed: long ones and little ones.', 'Measure twice, nail once.'], text: 'Fix the footbridge behind the smithy' },
    ],
    rewards: { coins: 40, items: { bar_bronze: 4 }, xp: { smithing: 150 } },
    young: { hide: true },   // multiplying and place value: not for K/1st yet (Age Rules)
  },
  {
    id: 'lo1', title: 'The Faded Letter', giver: 'ingrid', tier: 'Path of Lore', path: 'reading',
    offer: ['The archive has letters so old the ink has faded to ghosts. My eyes need a rest.', 'Read with me? And while you wander, look for the old Lore Stones. They hold stories nobody has read in years.'],
    accept: 'Here, this one is from a girl who climbed the mountain.',
    steps: [
      { type: 'learn', npc: 'ingrid', skills: ['r.comp'], count: 2, intro: 'Read it carefully, then tell me what it says.', text: 'Read the faded letters with Ingrid' },
      { type: 'lore', count: 2, text: 'Read 2 Lore Stones or history markers' },
      { type: 'talk', npc: 'ingrid', text: 'Return to Ingrid', say: ['Two more pages in your Codex! Every stone tells a true piece of this land’s story.', 'Open your Paths page to see your Codex. Collect them all, and you’ll know Utah better than most scholars.'] },
    ],
    rewards: { coins: 50, items: { scone: 2 } },
    young: {
      offer: ['I love letters and stories!', 'Can you help me with letters?'],
      accept: 'Let’s look at letters!',
      steps: [
        { type: 'learn', npc: 'ingrid', skills: ['k.letters', 'k.sounds'], count: 2, intro: 'Let’s play a letter game!', text: 'Play the letter game with Ingrid' },
        { type: 'lore', count: 1, text: 'Find a glowing stone. Press E!' },
        { type: 'talk', npc: 'ingrid', text: 'Go back to Ingrid', say: ['A new page for your book!', 'Find more glowing stones!'] },
      ],
    },
  },
  {
    id: 'nc_rescue', title: 'Lost and Found', giver: 'juniper', tier: 'Path of Naturecraft', path: 'science', requires: ['first_steps'],
    offer: ['Oh no, oh no. A little one wandered into town and can’t find its family. It’s been following me around all morning!', 'Will you take it home? Not just anywhere: where its kind really lives. Think about what it needs.'],
    accept: 'It likes you already. Go on, it’ll follow you!',
    steps: [
      { type: 'rescue', text: 'Take the lost baby animal home (E by it to let it go)' },
      { type: 'talk', npc: 'juniper', text: 'Tell Juniper it’s home safe', say: ['Home with its family! You knew just where it belonged.', 'Every animal has its place: the food it eats, the shelter it needs. That’s called a habitat.'] },
    ],
    rewards: { coins: 50, items: { apple: 4 } },
    young: {
      offer: ['Oh no! A baby animal is lost.', 'Can you take it home?'],
      accept: 'It will follow you!',
      steps: [
        { type: 'rescue', text: 'Take the baby animal home. Press E!' },
        { type: 'talk', npc: 'juniper', text: 'Tell Juniper it’s home', say: ['It’s home with its family!', 'Animals live where they find food.'] },
      ],
    },
  },
  {
    id: 'nc_garden', title: 'The Sun and Shade Garden', giver: 'juniper', tier: 'Path of Naturecraft', path: 'science', requires: ['first_steps'],
    offer: ['I have a question I can’t answer by reading: does a plant care if it’s in the sun or the shade?', 'Let’s find out the way scientists do: a real experiment. Plant two seeds, wait, and measure.'],
    accept: 'The beds are right here. One in the sun, one under my little roof.',
    steps: [
      { type: 'do', activity: 'garden', mode: 'plant', npc: 'juniper', count: 1, say: ['Two beds, two bean seeds. Same soil, same water. The only difference is the sun.'], text: 'Plant the two bean seeds with Juniper' },
      { type: 'wait', flag: 'garden', text: 'Let the seedlings grow: go play and come back', doneText: '🌱 Juniper’s seedlings have grown! Go measure them.' },
      { type: 'do', activity: 'garden', mode: 'observe', npc: 'juniper', count: 3, say: ['Look how they’ve grown! Let’s measure them carefully. Good scientists measure.'], text: 'Measure the seedlings with Juniper' },
      { type: 'talk', npc: 'juniper', text: 'Talk to Juniper', say: ['A real experiment, with real results! Plants turn sunlight into food. No sun, not much food.', 'You did exactly what scientists do: ask, guess, test, measure, and think.'] },
    ],
    rewards: { coins: 60, items: { scone: 2 } },
    young: {
      offer: ['Do plants like sun or shade?', 'Let’s plant seeds and find out!'],
      accept: 'One in the sun, one in the shade.',
      steps: [
        { type: 'do', activity: 'garden', mode: 'plant', npc: 'juniper', count: 1, say: ['Plant one seed in each bed.'], text: 'Plant two seeds with Juniper' },
        { type: 'wait', flag: 'garden', text: 'Go play! The seeds are growing.', doneText: '🌱 The seeds grew! Go see Juniper.' },
        { type: 'do', activity: 'garden', mode: 'observe', npc: 'juniper', count: 3, say: ['Look how they grew!'], text: 'Look at the plants with Juniper' },
      ],
    },
  },
  // ---- Winter in the Wasatch (December 1 to January 6 only)
  {
    id: 'win1', title: 'The Winter Festival', giver: 'ingrid', tier: 'Winter in the Wasatch', path: 'social', requires: ['first_steps'], season: 'winter',
    offer: ['Snow on the benches, lights on the houses: the Winter Festival is here!', 'Every family celebrates something this time of year, and every holiday has a reason. Help me make the festival calendar?'],
    accept: 'Here are my calendar pages.',
    steps: [
      { type: 'do', activity: 'holidays', npc: 'ingrid', count: 4, say: ['A holiday is a day a lot of people remember something together.'], text: 'Make Ingrid’s holiday calendar' },
      { type: 'talk', npc: 'ingrid', text: 'Talk to Ingrid', say: ['A perfect calendar! Holidays are how people remember what matters to them.', 'Merchant Hollis has been wrapping gifts all week. I bet he needs a fast rider.'] },
    ],
    rewards: { coins: 60, items: { scone: 2 } },
    young: {
      offer: ['It’s the Winter Festival!', 'Can you help me with holidays?'],
      accept: 'Let’s look at pictures!',
      steps: [
        { type: 'do', activity: 'holidays', npc: 'ingrid', count: 3, say: ['Which holiday is in the picture?'], text: 'Play the holiday game with Ingrid' },
        { type: 'talk', npc: 'ingrid', text: 'Talk to Ingrid', say: ['You know so many holidays!', 'Hollis needs a helper next!'] },
      ],
    },
  },
  {
    id: 'win2', title: 'Gifts for the Valley', giver: 'hollis', tier: 'Winter in the Wasatch', path: 'social', requires: ['win1'], season: 'winter',
    offer: ['Four gifts, four friends, four towns, and they all need to be there before the festival tree is lit.', 'Grab your fastest ride! Delphine in Orem, Abel in Lehi, Ezra in American Fork and Ranger Holloway up in Alpine.'],
    accept: 'Mind the snow on the benches. Off you go!',
    steps: [
      { type: 'talk', npc: 'delphine', text: 'Bring Delphine her gift (Orem)', say: ['For me? Oh, Hollis remembered! Happy festival, rider!'] },
      { type: 'talk', npc: 'abel', text: 'Bring Abel his gift (Lehi)', say: ['A gift! Every train stops for that. Thank you kindly.'] },
      { type: 'talk', npc: 'ezra', text: 'Bring Ezra his gift (American Fork)', say: ['Well, I’ll be. Nobody’s brought old Ezra a gift in years. Thank you.'] },
      { type: 'talk', npc: 'holloway', text: 'Bring Ranger Holloway a gift (Alpine)', say: ['Up the snowy road on a ride! Now that’s dedication. Happy festival!'] },
      { type: 'talk', npc: 'hollis', text: 'Tell Hollis every gift arrived', say: ['All four? Before the tree is lit? You’re the fastest rider in the valley!', 'Go see Marshal Ostrander. He’s waiting for someone to light the festival tree.'] },
    ],
    rewards: { coins: 120 },
  },
  {
    id: 'win3', title: 'Light the Tree', giver: 'ostrander', tier: 'Winter in the Wasatch', path: 'social', requires: ['win2'], season: 'winter',
    offer: ['The council voted: whoever made the calendar AND brought every gift gets to light the festival tree.', 'That’s you. Ready?'],
    accept: 'Stand back from the switch... and pull!',
    steps: [ { type: 'talk', npc: 'ostrander', text: 'Light the festival tree', say: ['Look at that! The whole square is glowing.', 'Happy Winter Festival, from all of Provo. Your rides got some festive paint, too.'] } ],
    rewards: { coins: 100, flags: { festivePaint: true, treeLit: true } },
  },
  {
    id: 'wf3', title: 'Off the Map', giver: 'wren', tier: 'Path of Wayfinding', path: 'social', requires: ['wf1'],
    offer: ['A real wayfinder doesn’t need a glowing marker. They read the directions and the map, and they GO.', 'I’ll give you directions. No marker, no Skye leading. Just you, the compass and the map.'],
    accept: 'First directions are on this card. Press L to read them again.',
    steps: [
      { type: 'clue', mode: 'dir', text: 'Follow Wren’s first directions (L to read them)' },
      { type: 'clue', mode: 'dir', text: 'Follow the second directions (L)' },
      { type: 'clue', mode: 'dir', text: 'Follow the last directions (L)' },
      { type: 'talk', npc: 'wren', text: 'Tell Wren you made it', say: ['No marker, no bird, just your own two feet and a map. That’s a wayfinder.', 'The land makes sense once you can read it. Never forget that.'] },
    ],
    rewards: { coins: 70, xp: { foraging: 200 } },
    young: { hide: true },   // reading written directions: not for K/1st yet (Age Rules)
  },
  {
    id: 'mu1', title: 'The Archive Museum', giver: 'ingrid', tier: 'Path of Wayfinding', path: 'social', requires: ['first_steps'],
    offer: ['The archive is opening a museum! But the boxes from the cellar are all jumbled: old things, older things, the oldest things.', 'Help me hang each exhibit in the right order, from long ago to today.'],
    accept: 'Here’s the first crate.',
    steps: [ { type: 'do', activity: 'museum', npc: 'ingrid', count: 3, say: ['Each exhibit goes on the wall in order. The earliest on the left.'], text: 'Hang 3 museum exhibits in order' } ],
    rewards: { coins: 50, items: { scone: 2 } },
    young: {
      offer: ['We are making a museum!', 'Can you help me hang pictures?'],
      accept: 'Here is the first box.',
      steps: [
        { type: 'do', activity: 'museum', npc: 'ingrid', count: 3, say: ['Long ago goes first. Today goes last.'], text: 'Hang the museum pictures in order' },
      ],
    },
  },
  {
    id: 'civ1', title: 'The Town Council', giver: 'ostrander', tier: 'Path of Wayfinding', path: 'social', requires: ['first_steps'],
    offer: ['The council meets today and we’re one member short. You look like you can think things through.', 'A town can’t buy everything. We have to decide what matters most.'],
    accept: 'Take a seat. First item on the list.',
    steps: [ { type: 'do', activity: 'council', npc: 'ostrander', count: 3, say: ['Order! Order. The council is in session.'], text: 'Help the town council decide' } ],
    rewards: { coins: 50, items: { bread: 3 } },
    young: {
      offer: ['The town needs your help!', 'Can you help us choose?'],
      accept: 'Sit with us.',
      steps: [
        { type: 'do', activity: 'council', npc: 'ostrander', count: 3, say: ['Let’s help the town!'], text: 'Help the town choose' },
      ],
    },
  },
  {
    id: 'weather1', title: 'The Weather Station', giver: 'hal', tier: 'Path of Reckoning', path: 'math', requires: ['first_steps'],
    offer: ['Every day at noon I read my weather station and write it down. Frost is the enemy of an orchard, so I watch the numbers like a hawk.', 'My eyes aren’t what they were. Read today’s weather for me and add it to my graph?'],
    accept: 'The station’s right there: the white box, the rain gauge, the wind vane.',
    steps: [
      { type: 'do', activity: 'weather', npc: 'hal', count: 4, say: ['Here’s my notebook. Every bar is one day.'], text: 'Read the weather station with Hal' },
      { type: 'talk', npc: 'hal', text: 'Talk to Hal', say: ['Now THAT is a tidy graph. A graph shows you the whole week at one look.', 'Come check it any day. The weather’s always changing!'] },
    ],
    rewards: { coins: 50, items: { apple: 4 } },
    young: {
      offer: ['I look at the sky every day.', 'Can you help me with the weather?'],
      accept: 'Let’s look up at the sky!',
      steps: [
        { type: 'do', activity: 'weather', npc: 'hal', count: 3, say: ['Here is my weather book.'], text: 'Look at the weather with Hal' },
        { type: 'talk', npc: 'hal', text: 'Talk to Hal', say: ['Great job, weather helper!', 'Come back and check the sky!'] },
      ],
    },
  },
  {
    id: 'notes1', title: 'Market Deliveries', giver: 'hollis', tier: 'Path of Lore', path: 'reading', requires: ['first_steps'],
    offer: ['Market day, and my legs are done! I’ve written out three deliveries. Read each note carefully: I don’t write who things are for by name, I write what they do.', 'Every note is a little puzzle. Read it, then do exactly what it says.'],
    accept: 'Here’s the first note. Press L if you want to read it again.',
    steps: [
      { type: 'note', text: 'Do what Hollis’s first note says (L to read it)' },
      { type: 'note', text: 'Do what the second note says (L to read it)' },
      { type: 'note', text: 'Do what the third note says (L to read it)' },
      { type: 'talk', npc: 'hollis', text: 'Tell Hollis the deliveries are done', say: ['Every one of them, right where it belonged! You read like a scholar.', 'Come back tomorrow. There’s always more to deliver.'] },
    ],
    rewards: { coins: 60, items: { scone: 2 } },
    young: { hide: true },   // reading notes: not for K/1st yet (Age Rules)
  },
  {
    id: 'hunt1', title: 'The Wayfinder’s Treasure', giver: 'wren', tier: 'Path of Wayfinding', path: 'social', requires: ['first_steps'],
    offer: ['My grandmother hid a box of old Bonneville silver somewhere in this land, and left three riddles to find it.', 'Each riddle is about a real place. Read it, think about what you know, and go there!'],
    accept: 'Here’s the first riddle. Press L to read it again any time.',
    steps: [
      { type: 'clue', text: 'Solve the first riddle and go there (L to read it)' },
      { type: 'clue', text: 'Solve the second riddle (L to read it)' },
      { type: 'clue', last: true, text: 'Solve the last riddle and find the treasure (L)' },
      { type: 'talk', npc: 'wren', text: 'Tell Wren you found the treasure', say: ['You found Grandmother’s silver! I knew you could read a riddle AND a map.', 'Keep a coin for luck. And there are more riddles where those came from.'] },
    ],
    rewards: { coins: 80, xp: { foraging: 200 } },
    young: { hide: true },   // reading riddles: not for K/1st yet (Age Rules)
  },
  {
    id: 'lo_runes', title: 'The Sealed Archive', giver: 'ingrid', tier: 'Path of Lore', path: 'reading', requires: ['first_steps'],
    offer: ['Oh, you’ve come at a good time. The old archive doors are sealed with RUNES. Letters and words, carved in stone.', 'The right letter, the right word, and the door opens. Skye can read every rune out loud for you.'],
    accept: 'Stand right here by me. The first door is the easy one.',
    steps: [
      { type: 'do', activity: 'runes', npc: 'ingrid', skills: ['k.letters', 'k.sounds', 'k.sight', 'r.phonics', 'r.words'], count: 4, say: ['Here’s the first door. Listen to Skye, then tap the right rune.'], text: 'Open 4 rune doors in the archive', after: 'You opened them all! The archive hasn’t been this open in a hundred years.' },
    ],
    rewards: { coins: 40, items: { scone: 2 } },
    young: {
      offer: ['The doors are locked with letters!', 'Skye will read them to you.'],
      accept: 'Stand here by me.',
      steps: [
        { type: 'do', activity: 'runes', npc: 'ingrid', skills: ['k.letters', 'k.sounds'], count: 3, say: ['Listen to Skye. Tap the right letter.'], text: 'Open 3 letter doors', after: 'You opened them all!' },
      ],
    },
  },
  {
    id: 'lo2', title: 'The Word Weaver', giver: 'ingrid', tier: 'Path of Lore', path: 'reading', requires: ['lo1'],
    offer: ['Words are built like walls: little pieces stacked together. un-, re-, -ful, -less...', 'Help me sort a box of old word-tiles?'],
    accept: 'Mind the dust.',
    steps: [
      { type: 'do', activity: 'runes', npc: 'ingrid', skills: ['r.words', 'r.phonics'], count: 4, say: ['The back rooms of the archive are sealed with word-runes. Build the right word and the door swings open.'], text: 'Open 4 rune doors with Ingrid' },
      { type: 'learn', npc: 'ingrid', skills: ['r.vocab'], count: 3, intro: 'And now, what do these tricky words mean?', text: 'Work out tricky words with Ingrid' },
    ],
    rewards: { coins: 60 },
    young: { hide: true },   // word parts and vocabulary: not for K/1st yet (Age Rules)
  },
  {
    id: 'nc1', title: 'Field Notes', giver: 'juniper', tier: 'Path of Naturecraft', path: 'science',
    offer: ['Oh! Hello! Are you an adventurer? Then you’ll see more animals than anyone.', 'Will you help me with my field journal? Walk up to an animal or a plant and press Q to study it.', 'Do it three times and I’ll introduce you to a friend who needs a home...'],
    accept: 'Jackrabbits and deer are easy to find in the fields. Pine trees too!',
    steps: [
      { type: 'study', count: 3, text: 'Study 3 animals or plants (press Q near them) 🔍' },
      { type: 'learn', npc: 'juniper', skills: ['s.living', 's.life'], count: 2, intro: 'Tell me what you learned out there!', text: 'Tell Juniper what you learned' },
    ],
    rewards: { coins: 30, pet: true, unlock: 'A pet companion!' },
    young: {
      offer: ['Hi! I love animals!', 'Can you look at 3 animals?'],
      accept: 'Walk close and press Q!',
      steps: [
        { type: 'study', count: 3, text: 'Look at 3 animals or plants. Press Q!' },
        { type: 'learn', npc: 'juniper', skills: ['k.living', 'k.needs'], count: 2, intro: 'What did you see?', text: 'Tell Juniper what you saw' },
      ],
    },
  },
  {
    id: 'nc2', title: 'Land and Water', giver: 'juniper', tier: 'Path of Naturecraft', path: 'science', requires: ['nc1'],
    offer: ['See the flat ledges high on the mountain? Water made those. And canyons too. Water is the greatest sculptor there is.', 'Let’s learn how the land changes, then go see it for yourself.'],
    accept: 'Questions first!',
    steps: [
      { type: 'learn', npc: 'juniper', skills: ['s.earth'], count: 3, intro: 'How does land change?', text: 'Learn about the land with Juniper' },
      { type: 'visit', place: 'provo_bench', r: 25, text: 'Climb to the old Bonneville shoreline above Provo' },
      { type: 'talk', npc: 'juniper', text: 'Return to Juniper', say: ['You stood on an ancient beach, fifteen thousand years old! Waves made that ledge, slowly, slowly.', 'Slow changes like that, and fast ones like landslides, shape everything around us.'] },
    ],
    rewards: { coins: 60, items: { trail_stew: 2 } },
    young: {
      offer: ['See the flat ledge up high?', 'Water made it long ago!'],
      accept: 'Let’s go see it!',
      steps: [
        { type: 'visit', place: 'provo_bench', r: 25, text: 'Climb up to the flat ledge', done: 'A beach! Waves were here long ago!' },
        { type: 'talk', npc: 'juniper', text: 'Go back to Juniper', say: ['You stood on an old beach!', 'Water changes land, slowly, slowly.'] },
      ],
    },
  },

  // =====================================================================================
  // MAIN STORY — ECHOES OF BONNEVILLE
  // =====================================================================================
  {
    id: 'mq1', title: 'Echoes of Bonneville I: The Glass on the Bench', giver: 'ingrid', tier: 'Main story', main: true,
    offer: [
      'You. Yes, you — you look like someone who climbs things.',
      'Fifteen thousand years ago a freshwater sea filled these valleys. Lake Bonneville. It was as deep as the mountains are tall.',
      'Its waves carved the flat benches you see high on the Wasatch. Those are shorelines. Ancient ones.',
      'The keep’s oldest records speak of "the Tide’s Memory" — glass left on the old shore when the sea broke free and drained north.',
      'A shepherd swears he saw something glowing on the bench above the city. Find it. Bring it to me.',
    ],
    accept: 'Head east and climb until the slope flattens into a terrace. That’s the old shoreline. Look for light.',
    steps: [
      { type: 'visit', place: 'provo_bench', r: 18, text: 'Climb to the ancient Bonneville shoreline above Provo' },
      { type: 'pickup', place: 'provo_bench', item: 'shard', label: 'Take the glowing glass', text: 'Take the glowing shard' },
      { type: 'talk', npc: 'ingrid', text: 'Bring the shard to Archivist Ingrid in Provo', say: [
        'Let me see it. ... It’s warm. Glass shouldn’t be warm.',
        'Hold it to your ear. Do you hear that? Water. Waves on a shore that hasn’t existed for fifteen millennia.',
        'This is no ordinary relic. I need someone who knows old things — old in a different way than books.',
        'There is a hermit at Sundance, beneath Timpanogos. Orrin. Half the valley thinks he’s mad. I think he’s listening.',
      ] },
    ],
    rewards: { coins: 120, xp: { foraging: 400, combat: 200 } },
    young: {
      offer: ['Look up at the mountains!', 'Something glows up there. Can you find it?'],
      accept: 'Climb up. Skye will show you!',
      steps: [
        { type: 'visit', place: 'provo_bench', r: 18, text: 'Climb up to the glowing spot' },
        { type: 'pickup', place: 'provo_bench', item: 'shard', label: 'Take the glowing glass', text: 'Pick up the glowing glass' },
        { type: 'talk', npc: 'ingrid', text: 'Bring it to Ingrid', say: ['It’s warm! It hums like ocean waves!', 'A friend named Orrin can help us.'] },
      ],
    },
  },
  {
    id: 'mq2', title: 'Echoes of Bonneville II: The Hermit of Sundance', giver: 'ingrid', tier: 'Main story', main: true, requires: ['mq1'],
    offer: ['Take the shard to Orrin at Sundance. Ask him what it is. And — be careful on the mountain roads.'],
    accept: 'Sundance lies in the canyon behind Timpanogos. Follow the road north of Orem and up.',
    steps: [
      { type: 'talk', npc: 'orrin', text: 'Find Orrin the Hermit at Sundance', say: [
        'Ah. You carry the sea in your pocket. I heard you coming for three days.',
        'The shards are memories. When Bonneville broke through the north and flooded away, it did not want to forget. So it remembered in glass.',
        'Most of that memory sank into the Salt Lake — the last puddle of the old sea. But five shards fell on the high places. The peaks were islands, once.',
        'Something guards them now. Drowned echoes. Revenants of the shore. They will not like you.',
        'Climb Timpanogos. The summit. Bring back what it guards.',
      ] },
      { type: 'kill', creature: 'wraith', count: 1, spawn: 'timp_summit', tag: 'mq2', give: 'shard', text: 'Defeat the guardian on Mount Timpanogos’s summit' },
      { type: 'talk', npc: 'orrin', text: 'Return to Orrin at Sundance', say: [
        'Two shards. Can you feel how they pull toward each other? Toward the northwest. Toward the brine.',
        'The lake is waking. Each shard you take makes it remember more — and remembering is dangerous for a sea that died.',
        'To carry five, you will need a binding. Silver. The old miners at Alta know silver better than anyone.',
      ] },
    ],
    rewards: { coins: 250, xp: { combat: 1200, vitality: 400 }, items: { scone: 4 } },
    young: {
      offer: ['Take the glass to Orrin.', 'He lives by the big mountain.'],
      accept: 'Skye will show you the way!',
      steps: [
        { type: 'talk', npc: 'orrin', text: 'Find Orrin at Sundance', say: ['Hello! That glass is a sea memory.', 'More glass glows on the mountain top!'] },
        { type: 'pickup', place: 'timp_summit', item: 'shard', label: 'Take the glowing glass', text: 'Climb up and find the glowing glass' },
        { type: 'talk', npc: 'orrin', text: 'Bring it to Orrin', say: ['Two pieces! Hear them hum?', 'We need a net to hold them.'] },
      ],
    },
  },
  {
    id: 'mq3', title: 'Echoes of Bonneville III: A Lattice of Silver', giver: 'orrin', tier: 'Main story', main: true, requires: ['mq2'],
    offer: ['Go to Alta, high in Little Cottonwood. Find the miner Josiah Bell. Tell him the hermit sent you — he owes me for an avalanche.'],
    accept: 'Silver binds. Water flows. Remember that.',
    steps: [
      { type: 'talk', npc: 'josiah', text: 'Find Miner Josiah Bell in Alta', say: [
        'The hermit sent you? Then it’s about that glass. Saw a glow on Twin Peaks myself last winter. Didn’t go up. Not a fool.',
        'A lattice to hold ’em, eh? I can make that. But I need two bars of silver, smelted clean.',
        'Silver ore’s in these hills — Alta, Park City, Forest City. Mine it, smelt it at a furnace, bring me two bars.',
      ] },
      { type: 'deliver', npc: 'josiah', item: 'bar_silver', count: 2, text: 'Bring 2 silver bars to Josiah (Smithing 20 to smelt)', say: [
        'Good, clean silver. Give me a moment...',
        'There. A lattice, woven like a net. It’ll hold your glass and keep it from singing too loud.',
        'Tommyknockers have been loud since you arrived. Take that however you like.',
      ], give: { silver_lattice: 1 } },
      { type: 'talk', npc: 'orrin', text: 'Bring the lattice to Orrin at Sundance', say: [
        'Yes. Yes. Now the shards can sit together without shattering.',
        'Three remain on the islands-that-were: Nebo in the far south, and the Lone Peak and the Twin Peaks guarding the Salt Lake Valley.',
        'Start with Nebo. It is the tallest of them all. The sea remembers it best.',
      ] },
    ],
    rewards: { coins: 300, xp: { smithing: 800, mining: 600 } },
    young: {
      offer: ['Go see Josiah. He digs for rocks.', 'He can make a net for the glass!'],
      accept: 'He lives up in Alta.',
      steps: [
        { type: 'talk', npc: 'josiah', text: 'Find Josiah in Alta', say: ['A net for glass? I can do that!', 'Bring me 3 orange rocks, please.'] },
        { type: 'deliver', npc: 'josiah', item: 'ore_copper', count: 3, text: 'Bring Josiah 3 orange rocks', say: ['Thank you! Tap, tap, tap...', 'Here is your shiny net!'], give: { silver_lattice: 1 } },
        { type: 'talk', npc: 'orrin', text: 'Bring the net to Orrin', say: ['The net keeps the glass safe!', 'Next is the tallest mountain, Nebo!'] },
      ],
    },
  },
  {
    id: 'mq4', title: 'Echoes of Bonneville IV: Nebo’s Watch', giver: 'orrin', tier: 'Main story', main: true, requires: ['mq3'],
    offer: ['Mount Nebo stands at the southern edge of the realm, above Santaquin and Payson. Its guardian will be stronger. Bring food.'],
    accept: 'Go. And eat something first. You look thin.',
    steps: [
      { type: 'kill', creature: 'revenant', count: 1, spawn: 'nebo_summit', tag: 'mq4', give: 'shard', text: 'Defeat the Revenant atop Mount Nebo' },
      { type: 'talk', npc: 'orrin', text: 'Return to Orrin at Sundance', say: [
        'Three. The lake dreamt of you last night. I heard it.',
        'Two remain, above the Salt Lake Valley. Lone Peak and the Twin Peaks. Then... then we go to the shore, and we give the sea its memory back.',
      ] },
    ],
    rewards: { coins: 400, xp: { combat: 2500, vitality: 800 } },
    young: {
      offer: ['Mount Nebo is the tallest mountain.', 'Glass is glowing on the top!'],
      accept: 'Have a snack. Then let’s go!',
      steps: [
        { type: 'pickup', place: 'nebo_summit', item: 'shard', label: 'Take the glowing glass', text: 'Climb Nebo and find the glowing glass' },
        { type: 'talk', npc: 'orrin', text: 'Bring it to Orrin', say: ['Three pieces! The lake can hear them.', 'Two more glow on the big peaks!'] },
      ],
    },
  },
  {
    id: 'mq5', title: 'Echoes of Bonneville V: The Lone and the Twins', giver: 'orrin', tier: 'Main story', main: true, requires: ['mq4'],
    offer: ['Lone Peak rises above Alpine and Draper. The Twin Peaks stand above the Cottonwood canyons. Both guardians must fall.'],
    accept: 'When you hold all five, go to Archivist Ingrid. She will want to see the end of her story.',
    steps: [
      { type: 'kill', creature: 'revenant', count: 1, spawn: 'lone_summit', tag: 'mq5a', give: 'shard', text: 'Defeat the Revenant on Lone Peak' },
      { type: 'kill', creature: 'revenant', count: 1, spawn: 'twin_summit', tag: 'mq5b', give: 'shard', text: 'Defeat the Revenant on the Twin Peaks' },
      { type: 'talk', npc: 'ingrid', text: 'Bring all five shards to Ingrid in Provo', say: [
        'Five. All five. I’ve read every page in this keep and none of them prepared me for the sound they make together.',
        'Orrin sent word. The shards must be returned to the last of the sea — the Great Salt Lake.',
        'There is an old pavilion on the south shore, near Magna. Saltair. Ruins now. Ask the brinewife in Magna — Odessa. She knows the way, and she knows the lake.',
      ] },
    ],
    rewards: { coins: 500, xp: { combat: 3000, foraging: 1000 } },
    young: {
      offer: ['Two more mountains have glowing glass.', 'Lone Peak and the Twin Peaks!'],
      accept: 'Then bring them all to Ingrid.',
      steps: [
        { type: 'pickup', place: 'lone_summit', item: 'shard', label: 'Take the glowing glass', text: 'Find the glowing glass on Lone Peak' },
        { type: 'pickup', place: 'twin_summit', item: 'shard', label: 'Take the glowing glass', text: 'Find the glowing glass on Twin Peaks' },
        { type: 'talk', npc: 'ingrid', text: 'Bring all five to Ingrid', say: ['All five! Listen to them sing!', 'Let’s give them back to the lake.'] },
      ],
    },
  },
  {
    id: 'mq6', title: 'Echoes of Bonneville VI: The Salt Throne', giver: 'ingrid', tier: 'Main story', main: true, requires: ['mq5'],
    offer: ['This is the end of it, one way or another. Find Odessa in Magna. Then Saltair. I’ll be waiting — with ink ready.'],
    accept: 'Go. Write me a good ending.',
    steps: [
      { type: 'talk', npc: 'odessa', text: 'Speak to Brinewife Odessa in Magna', say: [
        'So you’re the one making the lake restless. The shrimp have been dancing for weeks.',
        'Saltair. West of here, on the shore. Folk used to dance there over the water. Now only the lake dances.',
        'Put the five on the old altar under the dome. The lake will come to take them. Be ready — grief is never gentle.',
      ] },
      { type: 'visit', place: 'saltair', r: 14, text: 'Go to the Saltair Ruins on the Great Salt Lake shore' },
      { type: 'kill', creature: 'leviathan', count: 1, spawn: 'saltair_water', tag: 'mq6', text: 'Survive the Bonneville Leviathan' },
      { type: 'talk', npc: 'ingrid', text: 'Return to Ingrid in Provo', say: [
        'You’re alive. And the lake — the whole valley felt it. A sigh, the old folks said. Like a sea finally sleeping.',
        'The shards are gone. Given back. But look at the benches on the mountains tonight. I swear they shine.',
        'The keep has a title for people like you, older than the city itself: Keeper of the Shore.',
        'These were forged from the glass that remained. Take them. You’ve earned the Wasatch, Keeper.',
      ] },
    ],
    rewards: { coins: 2000, items: { axe_crystal: 1, pick_crystal: 1, sword_crystal: 1, plate_crystal: 1, amulet_shore: 1 }, xp: { combat: 6000, vitality: 2000 }, title: 'Keeper of the Shore' },
    young: {
      offer: ['Let’s give the glass back to the lake.', 'Odessa knows the way.'],
      accept: 'She lives in Magna, by the lake.',
      steps: [
        { type: 'talk', npc: 'odessa', text: 'Find Odessa in Magna', say: ['Hello! The lake misses its glass.', 'Take it to Saltair, by the water.'] },
        { type: 'visit', place: 'saltair', r: 14, text: 'Go to Saltair by the lake', done: 'Splash! The glass went home. The lake is happy!' },
        { type: 'talk', npc: 'ingrid', text: 'Go back to Ingrid', say: ['The lake is happy and sleepy now.', 'You are a Keeper of the Shore!'] },
      ],
    },
  },

  // =====================================================================================
  // SIDE QUESTS
  // =====================================================================================
  {
    id: 'teeth', title: 'Teeth in the Tall Grass', giver: 'ostrander', tier: 'Novice',
    offer: ['Coyotes have been taking lambs on the farms west of the city. Bold ones. Hunting in daylight now.', 'Thin the pack. Three should send the message. Press F or click to swing your sword.'],
    accept: 'They come out more at night. Bring food if you’re squeamish about getting bitten.',
    steps: [
      { type: 'kill', creature: 'coyote', count: 3, text: 'Defeat 3 coyotes in the valley' },
      { type: 'talk', npc: 'ostrander', text: 'Report to Marshal Ostrander in Provo', say: ['Three. Good work. Here — bronze links. Better than that shirt.'] },
    ],
    rewards: { coins: 80, items: { chain_bronze: 1 }, xp: { combat: 300, vitality: 100 } },
    young: { hide: true },   // fighting: not for K/1st (Age Rules)
  },
  {
    id: 'forge', title: 'Forge Your Path', giver: 'brann', tier: 'Novice', requires: ['first_steps'],
    offer: ['So Wren taught you to smelt! But a bar’s just a promise. Make me something real.', 'Hammer a bronze pickaxe at my anvil. One bar of bronze, a little sweat.'],
    accept: 'Copper plus tin at the furnace, then the bar to the anvil. Go on!',
    steps: [
      { type: 'craft', item: 'pick_bronze', count: 1, text: 'Smith a bronze pickaxe at an anvil' },
      { type: 'talk', npc: 'brann', text: 'Show Brann your pickaxe', say: ['HA! Look at that edge. Ugly as a mule, strong as one too. You’re a smith now.'] },
    ],
    rewards: { coins: 60, items: { bar_bronze: 3 }, xp: { smithing: 250 } },
    young: { hide: true },   // smithing: not for K/1st yet (Age Rules)
  },
  {
    id: 'hearty', title: 'A Hearty Supper', giver: 'delphine', tier: 'Novice',
    offer: ['Half of Orem is coming to supper and I’m three dishes short.', 'Cook me three things — fish, meat, I don’t care, so long as they’re not burnt.'],
    accept: 'Use a range or a campfire. And don’t walk away from the heat!',
    steps: [
      { type: 'craft', items: ['carp', 'bass', 'catfish', 'walleye', 'cutthroat', 'cooked_meat', 'venison', 'trail_stew'], count: 3, text: 'Cook 3 meals without burning them' },
      { type: 'talk', npc: 'delphine', text: 'Return to Cook Delphine in Orem', say: ['Not a single black edge. You can come to supper. Take some scones, dear.'] },
    ],
    rewards: { coins: 50, items: { scone: 5 }, xp: { cooking: 350 } },
    young: {
      offer: ['I’m cooking supper for the whole town!', 'Can you pick 3 berries for a pie?'],
      accept: 'Berries grow on little bushes.',
      steps: [
        { type: 'gather', item: 'berries', count: 3, text: 'Pick 3 berries from a bush' },
        { type: 'deliver', npc: 'delphine', item: 'berries', count: 3, text: 'Bring the berries to Delphine', say: ['Yum! Berry pie for everyone!', 'Here are some scones for you!'] },
      ],
    },
  },
  {
    id: 'june', title: 'The Last June Sucker', giver: 'marta', tier: 'Intermediate',
    offer: [
      'The June sucker. Bottom-feeder, ugly, perfect. Lives in Utah Lake and nowhere else on the whole planet.',
      'There are almost none left. I’ve been raising young ones in pens. I need a wild one for the breeding stock.',
      'Fish the lake. If you hook a June sucker, don’t you dare cook it. Bring it to me alive.',
    ],
    accept: 'They bite anywhere on Utah Lake, if you’re patient. Bring a rod.',
    steps: [
      { type: 'have', item: 'june_sucker', text: 'Catch a June sucker while fishing on Utah Lake' },
      { type: 'deliver', npc: 'marta', item: 'june_sucker', count: 1, text: 'Bring the June sucker to Marta in Vineyard', say: [
        'Oh — look at her. Healthy. Strong.',
        'You know what you’ve done? Somewhere in fifty years, a kid’ll catch one of her great-great-grandchildren and throw it back.',
        'Take my fly rod. It’s faster than anything they sell. Don’t lose it.',
      ] },
    ],
    rewards: { coins: 150, items: { rod_fly: 1 }, xp: { fishing: 1200 } },
    young: {
      offer: ['A special fish lives in Utah Lake.', 'Can you catch one for me?'],
      accept: 'Fish in the lake. Be patient!',
      steps: [
        { type: 'have', item: 'june_sucker', text: 'Catch a June sucker in Utah Lake' },
        { type: 'deliver', npc: 'marta', item: 'june_sucker', count: 1, text: 'Bring the fish to Marta', say: ['You saved her! Thank you!', 'Here is my best fishing rod!'] },
      ],
    },
  },
  {
    id: 'pony', title: 'The Last Ride of the Pony Express', giver: 'abel', tier: 'Intermediate',
    offer: [
      'In my day, riders carried mail across the whole desert. Fresh horse every station, ten miles at a gallop.',
      'Got a sealed dispatch here for Rosa Bell at the old Stagecoach Inn in Fairfield. Urgent.',
      'Problem is, Fairfield’s crawling with bandits. And the dispatch must arrive within five minutes or it’s worthless. Interested?',
    ],
    accept: 'Ride like the wind! Well — run. Sprint! Out west through Cedar Valley, past Eagle Mountain.',
    steps: [
      { type: 'talk', npc: 'abel', text: 'Take the dispatch from Abel', say: ['Here it is. Sealed. Clock starts NOW!'], give: { pony_letter: 1 } },
      { type: 'deliver', npc: 'rosa', item: 'pony_letter', count: 1, timeLimit: 300, failTo: 0, text: 'Deliver the dispatch to Rosa at Fairfield — fast!', say: [
        'A dispatch? For me? From Abel Crane, that old show-off.',
        '"Rosa — the riders ride again. Keep the lamp lit." Ha! Sentimental fool.',
        'Tell him it arrived on time. And take this for your trouble — you ran through bandits for a love letter.',
      ] },
    ],
    failText: 'The dispatch is too late! Return to Abel for a fresh one.',
    rewards: { coins: 250, items: { scone: 3 }, xp: { combat: 500, vitality: 300 } },
    young: {
      offer: ['Long ago, riders on horses carried letters.', 'Can you carry a letter for me?'],
      accept: 'Take it to Rosa in Fairfield!',
      steps: [
        { type: 'talk', npc: 'abel', text: 'Get the letter from Abel', say: ['Here it is! Hold it tight!'], give: { pony_letter: 1 } },
        { type: 'deliver', npc: 'rosa', item: 'pony_letter', count: 1, text: 'Bring the letter to Rosa in Fairfield', say: ['A letter for me? Thank you!', 'You are a great rider!'] },
      ],
    },
  },
  {
    id: 'ledger', title: 'The Ghost Gold of Mercur', giver: 'wade', tier: 'Experienced',
    offer: [
      'Mercur was a gold camp once — thousands of folks. Now it’s ruins, and an outlaw named Silas Crane runs a gang out of it.',
      'They’ve hit every wagon in Cedar Valley. Crane keeps a ledger of every buyer of stolen gold.',
      'Thin his gang, take him down, and bring me that ledger. I can’t pay much. I can pay honest.',
    ],
    accept: 'Mercur’s up the canyon to the west. Watch the ridgelines.',
    steps: [
      { type: 'kill', creature: 'bandit', count: 5, text: 'Defeat 5 bandits (Mercur, Fairfield, Thistle, Soldier Summit)' },
      { type: 'kill', creature: 'chief', count: 1, give: 'outlaw_ledger', text: 'Defeat Outlaw Silas Crane at Mercur' },
      { type: 'deliver', npc: 'wade', item: 'outlaw_ledger', count: 1, text: 'Bring the ledger to Sheriff Wade in Cedar Fort', say: ['Well I’ll be. Half these names are respectable merchants in the Citadel. This’ll be a fun week.', 'Here. The county owes you more, but this is what the county’s got.'] },
    ],
    rewards: { coins: 500, items: { sword_steel: 1 }, xp: { combat: 2000, vitality: 600 } },
    young: { hide: true },   // fighting: not for K/1st (Age Rules)
  },
  {
    id: 'chickens', title: 'Fourteen Chickens', giver: 'ruth', tier: 'Novice',
    offer: ['Coyotes. Every night. Fourteen chickens gone. FOURTEEN.', 'Hunt six of them and I’ll bake you something you won’t forget.'],
    accept: 'They’re thick at night on the slopes below the Oquirrhs.',
    steps: [
      { type: 'kill', creature: 'coyote', count: 6, text: 'Defeat 6 coyotes' },
      { type: 'talk', npc: 'ruth', text: 'Return to Farmer Ruth in Herriman', say: ['Quiet last night. Not a single yip. Here — bread, coin, and my eternal gratitude.'] },
    ],
    rewards: { coins: 150, items: { bread: 6 }, xp: { combat: 600 } },
    young: { hide: true },   // fighting: not for K/1st (Age Rules)
  },
  {
    id: 'copper', title: 'Copper Fever', giver: 'dana', tier: 'Novice',
    offer: ['You see that pit? Deepest hole anyone ever dug. We pulled mountains of copper out of it.', 'Twelve copper ore from the terraces and I’ll set you up with a real pickaxe.'],
    accept: 'Ore rocks line the terraces down in the pit. Mind the edges.',
    steps: [
      { type: 'gather', item: 'ore_copper', count: 12, text: 'Mine 12 copper ore (the Great Copper Pit is full of it)' },
      { type: 'deliver', npc: 'dana', item: 'ore_copper', count: 12, text: 'Bring 12 copper ore to Dana in Copperton', say: ['Twelve! Not bad for a beginner. Here — iron pick. Now you’re a miner.'] },
    ],
    rewards: { coins: 100, items: { pick_iron: 1 }, xp: { mining: 700 } },
    young: {
      offer: ['This is a giant copper hole!', 'Can you dig 5 orange rocks?'],
      accept: 'Orange rocks are all around the hole.',
      steps: [
        { type: 'gather', item: 'ore_copper', count: 5, text: 'Dig 5 orange rocks' },
        { type: 'deliver', npc: 'dana', item: 'ore_copper', count: 5, text: 'Bring 5 orange rocks to Dana', say: ['Five! You are a real miner!', 'Here is a strong new pick!'] },
      ],
    },
  },
  {
    id: 'silver_king', title: 'The Silver King', giver: 'thaddeus', tier: 'Experienced',
    offer: ['I am building the finest mansion in Park City. It requires... silver. Trim. Doorknobs. A modest statue of myself.', 'Four bars of silver. I pay handsomely. Naturally.'],
    accept: 'Silver ore lies in these very hills. Or Alta, if you must.',
    steps: [
      { type: 'deliver', npc: 'thaddeus', item: 'bar_silver', count: 4, text: 'Bring 4 silver bars to Thaddeus in Park City', say: ['Magnificent. Almost as shiny as my reputation. Take this ring, and my endorsement, which is worth more.'] },
    ],
    rewards: { coins: 600, items: { ring_silver: 1 }, xp: { smithing: 800, mining: 400 } },
    young: { hide: true },   // silver bars / smelting: not for K/1st (Age Rules)
  },
  {
    id: 'bell', title: 'The Buried Bell of Thistle', giver: 'lupe', tier: 'Intermediate',
    offer: [
      'In 1983 a whole mountainside slid into Spanish Fork Canyon and dammed the river. The town of Thistle drowned under the new lake.',
      'The railroad depot had a bell. Folks say it still rings on windy nights under the mud.',
      'Find it. Dig at the old depot site. I want it in the museum, not in the mud.',
    ],
    accept: 'Thistle is up Spanish Fork Canyon to the southeast. Beware — rough sorts camp there now.',
    steps: [
      { type: 'pickup', place: 'thistle_dig', item: 'thistle_bell', label: 'Dig up the depot bell', text: 'Dig at the old depot in Thistle' },
      { type: 'deliver', npc: 'lupe', item: 'thistle_bell', count: 1, text: 'Bring the bell to Historian Lupe in Spanish Fork', say: ['The Thistle depot bell. After all these years. Listen — it still rings true.', 'Thank you. Every town deserves to be remembered.'] },
    ],
    rewards: { coins: 300, xp: { foraging: 600, mining: 300 } },
    young: {
      offer: ['A train bell is lost in the mud.', 'Can you dig it up?'],
      accept: 'It’s in Thistle, up the canyon.',
      steps: [
        { type: 'pickup', place: 'thistle_dig', item: 'thistle_bell', label: 'Dig up the bell', text: 'Dig up the old bell' },
        { type: 'deliver', npc: 'lupe', item: 'thistle_bell', count: 1, text: 'Bring the bell to Lupe', say: ['Ding, ding! It still rings!', 'Thank you for finding it!'] },
      ],
    },
  },
  {
    id: 'orchard', title: 'Apple of My Eye', giver: 'hal', tier: 'Novice',
    offer: ['Frost’s coming early. If the apples stay on the trees, they’re gone.', 'Pick a dozen from the orchards around Santaquin? I’d be ap-preciative.'],
    accept: 'The orchard trees are the neat rows outside town. Just walk up and pick.',
    steps: [
      { type: 'gather', item: 'apple', count: 12, text: 'Pick 12 apples (Foraging 5)' },
      { type: 'deliver', npc: 'hal', item: 'apple', count: 12, text: 'Bring 12 apples to Hal in Santaquin', say: ['A dozen! You’re the core of this operation. Sorry. I’m not sorry.'] },
      { type: 'do', activity: 'orchard', npc: 'hal', skills: ['m.patterns', 'm.shapes'], count: 3, say: ['Now let’s plant some new trees so there are apples for years. Saplings are in the cart.', 'Neat rows, mind. An orchard is a grid.'], text: 'Plant new trees with Hal', after: 'They’ll grow, you watch. Come back and see them.' },
    ],
    rewards: { coins: 120, xp: { foraging: 500 } },
    young: {
      offer: ['Frost is coming! Save my apples!', 'Can you pick 5 apples?'],
      accept: 'Apple trees grow in neat rows.',
      steps: [
        { type: 'gather', item: 'apple', count: 5, text: 'Pick 5 apples from the trees' },
        { type: 'deliver', npc: 'hal', item: 'apple', count: 5, text: 'Bring 5 apples to Hal', say: ['Five apples! You saved them!', 'Thank you, apple helper!'] },
      ],
    },
  },
  {
    id: 'timber', title: 'Timber for the Citadel', giver: 'tomas', tier: 'Intermediate',
    offer: ['The west wall’s scaffolding is rotten through. I need oak. Good, straight oak.', 'Ten oak logs. You’ll find oaks scattered through the valleys.'],
    accept: 'Woodcutting 10 for oak. Hurry — the wall won’t wait.',
    steps: [
      { type: 'deliver', npc: 'tomas', item: 'logs_oak', count: 10, text: 'Bring 10 oak logs to Builder Tomas in Salt Lake City', say: ['Straight and true. The wall thanks you. I thank you. Take this axe — iron, from my own kit.'] },
    ],
    rewards: { coins: 200, items: { axe_iron: 1 }, xp: { woodcutting: 900 } },
    young: {
      offer: ['My big wall needs new wood.', 'Can you chop 5 pine logs?'],
      accept: 'Pine trees are tall and pointy.',
      steps: [
        { type: 'gather', item: 'logs_pine', count: 5, text: 'Chop 5 pine logs' },
        { type: 'deliver', npc: 'tomas', item: 'logs_pine', count: 5, text: 'Bring 5 pine logs to Tomas', say: ['Thank you! The wall is strong now!', 'Here is a new axe!'] },
      ],
    },
  },
  {
    id: 'moose', title: 'Moose on the Loose', giver: 'nell', tier: 'Experienced',
    offer: ['A bull moose has decided the lodge porch is his. He has eaten two doormats and a guest’s hat.', 'Please. Deal with him. Bull moose roam the high forests around Brighton.'],
    accept: 'They look slow. They are not slow.',
    steps: [
      { type: 'kill', creature: 'moose', count: 1, text: 'Defeat a bull moose' },
      { type: 'talk', npc: 'nell', text: 'Return to Lodgekeeper Nell in Brighton', say: ['The porch is free! Cocoa for everyone! And venison, I suppose.'] },
    ],
    rewards: { coins: 400, items: { venison: 5 }, xp: { combat: 1500 } },
    young: { hide: true },   // fighting: not for K/1st (Age Rules)
  },
  {
    id: 'cougar', title: 'Cougar Tracks', giver: 'holloway', tier: 'Experienced',
    offer: ['There’s a cougar ranging too close to Alpine. Big tom. I’ve seen his tracks by the schoolhouse.', 'I’d rather relocate him, but he won’t be caught. Take him down — cleanly.'],
    accept: 'Cougars stalk the forests above town. They’ll find you before you find them.',
    steps: [
      { type: 'kill', creature: 'cougar', count: 1, text: 'Defeat a cougar' },
      { type: 'talk', npc: 'holloway', text: 'Return to Ranger Holloway in Alpine', say: ['It had to be done. Thank you. Wear this — iron mail stops claws.'] },
    ],
    rewards: { coins: 300, items: { chain_iron: 1 }, xp: { combat: 2000 } },
    young: { hide: true },   // fighting: not for K/1st (Age Rules)
  },
  {
    id: 'colors', title: 'Colors of the Canyon', giver: 'cyrus', tier: 'Intermediate',
    offer: ['I’m painting the canyons in autumn but my palette is DEAD. Grey. Lifeless.', 'Bring me aspen wood for a frame and berries for pigment. Five of each. Art demands it!'],
    accept: 'Aspens glow gold in the high forest. Berries grow on the foothills.',
    steps: [
      { type: 'deliver', npc: 'cyrus', item: 'logs_aspen', count: 5, text: 'Bring 5 aspen logs to Cyrus in Springville' },
      { type: 'deliver', npc: 'cyrus', item: 'berries', count: 5, text: 'Bring 5 serviceberries to Cyrus', say: ['Look at that purple! Look at that gold! I could weep. I may weep.', 'Take this — and my promise to paint you into the corner of a masterpiece.'] },
    ],
    rewards: { coins: 250, xp: { crafting: 700, woodcutting: 400 } },
    young: {
      offer: ['I paint pictures! My paint is gone!', 'Bring me 5 berries for purple paint.'],
      accept: 'Berries grow on little bushes.',
      steps: [
        { type: 'gather', item: 'berries', count: 5, text: 'Pick 5 berries from a bush' },
        { type: 'deliver', npc: 'cyrus', item: 'berries', count: 5, text: 'Bring 5 berries to Cyrus', say: ['Purple! What a pretty color!', 'I will paint a picture of you!'] },
      ],
    },
  },
  {
    id: 'creeper', title: 'Coal for the Creeper', giver: 'hattie', tier: 'Experienced',
    offer: ['The Heber Creeper is out of coal! A steam train with no coal is just a very heavy bench.', 'Eight coal, please! Choo choo! ...Sorry.'],
    accept: 'Coal seams are in the high mountains. Mining 30.',
    steps: [
      { type: 'deliver', npc: 'hattie', item: 'coal', count: 8, text: 'Bring 8 coal to Engineer Hattie in Heber', say: ['Full steam ahead! CHOO CHOO! I’m not sorry this time.'] },
    ],
    rewards: { coins: 400, xp: { mining: 900 } },
    young: {
      offer: ['My steam train needs wood to go!', 'Can you bring 5 pine logs?'],
      accept: 'Then the train can go choo choo!',
      steps: [
        { type: 'gather', item: 'logs_pine', count: 5, text: 'Chop 5 pine logs' },
        { type: 'deliver', npc: 'hattie', item: 'logs_pine', count: 5, text: 'Bring 5 pine logs to Hattie', say: ['Choo choo! Thank you!', 'All aboard, little helper!'] },
      ],
    },
  },
  {
    id: 'brine', title: 'Brine & Brine Again', giver: 'odessa', tier: 'Novice',
    offer: ['The brine shrimp feed half the birds on the continent, did you know? I sell them. To birds. Sort of.', 'Net me ten from the Great Salt Lake shallows.'],
    accept: 'The shore west of here. Look for the ripples.',
    steps: [
      { type: 'deliver', npc: 'odessa', item: 'brine_shrimp', count: 10, text: 'Bring 10 brine shrimp to Odessa in Magna', say: ['Lovely. Wiggly. The lake thanks you, in its salty way.'] },
    ],
    rewards: { coins: 120, xp: { fishing: 450 } },
    young: {
      offer: ['Tiny shrimp live in the salty lake.', 'Can you catch 5 for the birds?'],
      accept: 'Fish by the lake shore.',
      steps: [
        { type: 'deliver', npc: 'odessa', item: 'brine_shrimp', count: 5, text: 'Bring 5 tiny shrimp to Odessa', say: ['Wiggly! The birds will be so happy!'] },
      ],
    },
  },
  {
    id: 'smoke', title: 'Smoke over Murray', giver: 'gus', tier: 'Novice',
    offer: ['WHAT? A job? YES. The furnaces are cold and I’ve got orders for bronze.', 'Smelt FIVE bronze bars! Copper and tin!'],
    accept: 'I SAID FIVE!',
    steps: [
      { type: 'craft', item: 'bar_bronze', count: 5, text: 'Smelt 5 bronze bars' },
      { type: 'talk', npc: 'gus', text: 'Return to Foreman Gus in Murray', say: ['FIVE! GOOD! HERE’S YOUR PAY!'] },
    ],
    rewards: { coins: 150, xp: { smithing: 450 } },
    young: { hide: true },   // silver bars / smelting: not for K/1st (Age Rules)
  },
];

// Where quest places are; resolved at runtime against the real terrain.
export const PLACES = {
  provo_bench: { kind: 'bench', town: 'Provo', meters: 1590 },
  timp_summit: { kind: 'peak', name: 'Mount Timpanogos' },
  nebo_summit: { kind: 'peak', name: 'Mount Nebo' },
  lone_summit: { kind: 'peak', name: 'Lone Peak' },
  twin_summit: { kind: 'peak', name: 'Twin Peaks' },
  saltair: { kind: 'saltair' },
  saltair_water: { kind: 'saltair', offset: [-22, -6] },
  thistle_dig: { kind: 'town', name: 'Thistle', offset: [6, 4] },
  town_orem: { kind: 'town', name: 'Orem', offset: [0, 0] },
};

// every town's own quests (data/quests-towns.js)
import { TOWN_QUESTS, TOWN_PLACES } from './quests-towns.js';
QUESTS.push(...TOWN_QUESTS);
Object.assign(PLACES, TOWN_PLACES);

// K/1st (Age Rules): story moments that also fill the wardrobe (game/gear.js) — something to see on yourself right away
const YOUNG_GEAR = {
  first_steps: 'bunny_ears', wf1: 'explorer_hat', mq1: 'tiara', mq2: 'flower_crown', mq3: 'star_wand', mq4: 'fairy_wings', mq5: 'sparkle_boots',
  mq6: ['crown', 2], nc1: 'magnifier', june: 'pet_duck', copper: 'dig_shovel', bf_tracks: 'trail_dino', orchard: 'trail_leaves', colors: 'trail_hearts',
  rk1: 'kitty_ears', lo1: 'trail_sparkles', nc_rescue: 'pet_bunny', creeper: 'hero_cape', bell: 'lantern',
};
for (const q of QUESTS) {
  const gr = YOUNG_GEAR[q.id]; if (!gr || !q.young || q.young.hide) continue;
  const [id, tier] = Array.isArray(gr) ? gr : [gr, 1];
  q.young.rewards = { ...(q.young.rewards || q.rewards || {}), gear: { id, tier } };
}
