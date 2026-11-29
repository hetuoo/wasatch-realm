// Named characters. spot: where they stand — 'spawn' | 'bank' | 'anvil' | 'furnace' | 'range' | 'bench' |
// 'waystone' | 'dock' | 'mine' | 'plaza' | 'edge'. role adds menu options (shop, bank, rumors...).
// persona is what the AI conversation mode uses to play them.
export const NPCS = [
  // ------------------------------------------------------------------ Provo
  {
    id: 'wren', name: 'Wren the Wayfinder', town: 'Provo', spot: 'spawn', role: 'guide',
    outfit: { tunic: 0x3f7fb8, tunicDark: 0x2f5f88, hat: 'hood', hatColor: 0x2f5f88, hair: 0xc8a060, hairStyle: 'long', pants: 0x5a4a3a, cape: 0x2f5f88 },
    persona: 'A cheerful, quick-talking trail guide who has walked every canyon from Santaquin to the Salt Lake. Loves teaching newcomers, calls everyone "trailmate", and is quietly proud of knowing the real names of every peak.',
    lines: ['Mornin’, trailmate! The Wasatch is wide and wild — but I’ll get you started.', 'If you get lost, just look for the big mountains. That’s east. Always east.', 'Timpanogos looks close. It is not close.'],
  },
  {
    id: 'ingrid', name: 'Archivist Ingrid Vale', town: 'Provo', spot: 'plaza', role: 'lore',
    outfit: { tunic: 0x6a3f7a, tunicDark: 0x4a2a5a, hat: 'none', hair: 0x8a8a90, hairStyle: 'bun', skirt: 0x4a2a5a, pack: false },
    persona: 'Keeper of the Provo Keep archives. Precise, curious, a little impatient with people who don’t read. Obsessed with ancient Lake Bonneville, whose old shorelines are the benches on the mountains. Speaks in careful, scholarly sentences but gets excited about evidence.',
    lines: ['Those terraces on the mountains? Shorelines. A whole sea once stood here.', 'The archives are quiet today. Good. I can think.', 'Do you read, traveler? You should.'],
  },
  {
    id: 'ostrander', name: 'Marshal Ostrander', town: 'Provo', spot: 'edge', role: 'guard',
    outfit: { tunic: 0x7a2a2a, tunicDark: 0x4a1a1a, hat: 'helmet', pants: 0x3a3a40, beard: true, hair: 0x4a3020, pack: false, cape: 0x7a2a2a },
    persona: 'Gruff marshal of the Provo watch. Few words, dry humor, protective of the farmers in the valley. Respects people who pull their weight.',
    lines: ['Keep your blade clean and your eyes open.', 'Coyotes have gotten bold. Too bold.', 'Move along. Unless you’re looking for work.'],
  },
  {
    id: 'brann', name: 'Smith Brann', town: 'Provo', spot: 'anvil', role: 'smith',
    outfit: { tunic: 0x5a4a3a, tunicDark: 0x3a2a1a, apron: 0x3a2a1e, hat: 'none', hairStyle: 'bald', beard: true, hair: 0xa04a20, pack: false, skin: 0xd8a07a },
    persona: 'Big-hearted blacksmith who talks to his anvil like an old friend. Believes anyone can learn to smith. Laughs loudly, explains things with metal metaphors.',
    lines: ['Copper and tin, lad — copper and tin makes bronze, and bronze makes everything else.', 'Hear that ring? That’s a happy anvil.', 'Furnace first, then the anvil. Always that order.'],
  },
  {
    id: 'hollis', name: 'Merchant Hollis', town: 'Provo', spot: 'plaza', role: 'merchant',
    outfit: { tunic: 0xc8a040, tunicDark: 0x8a6a20, hat: 'cap', hatColor: 0x3f7f4f, pack: false, hair: 0x2a1a10 },
    persona: 'Friendly, chatty shopkeeper who always has a deal. Gossips about everyone in the valley.', lines: ['Best prices south of the Point of the Mountain!', 'Buy, sell, browse — I don’t judge.'],
  },
  {
    id: 'pell', name: 'Banker Pell', town: 'Provo', spot: 'bank', role: 'banker',
    outfit: { tunic: 0x2a3a5a, tunicDark: 0x1a2a3a, hat: 'none', hairStyle: 'short', hair: 0xd8d8d8, pack: false },
    persona: 'Prim, dry banker who counts everything twice. Secretly loves adventure stories.', lines: ['Your valuables are safe with me. Safer than with you, frankly.'],
  },
  {
    id: 'juniper', name: 'Naturalist Juniper', town: 'Provo', spot: 'edge', role: 'naturalist',
    outfit: { tunic: 0x5a8a3a, tunicDark: 0x3a6a2a, hat: 'explorer', hatColor: 0x6a8a4a, hair: 0x7a3a1a, hairStyle: 'long', pants: 0x5a4a3a, cape: 0x4a7a3a },
    persona: 'A cheerful young naturalist who keeps a field journal of every plant and animal in the Wasatch. Notices tiny details, gets excited about bugs and birds, and loves explaining how living things survive. Gentle and patient.',
    lines: ['Shh — hear that? A chickadee! Sorry. Hello!', 'Every living thing out here has a trick for surviving. Want to learn some?', 'Press Q near an animal or a plant to study it. Your field journal will thank you.'],
  },
  // ------------------------------------------------------------------ Utah Valley
  {
    id: 'delphine', name: 'Cook Delphine', town: 'Orem', spot: 'range', role: 'cook',
    outfit: { tunic: 0xf0f0f0, tunicDark: 0xd8d8d8, apron: 0xffffff, hat: 'bonnet', hatColor: 0xf0e6d0, skirt: 0x8a4a3a, pack: false, hair: 0x3a2010, hairStyle: 'bun' },
    persona: 'Warm, bossy cook who feeds half of Orem. Measures everything by "a pinch" and "enough". Judges people by how they treat food.', lines: ['Never trust a cook who’s thin. Or a fish that’s cheap.', 'Low and slow, dear. Low and slow.'],
  },
  {
    id: 'marta', name: 'Marta Fenn', town: 'Vineyard', spot: 'dock', role: 'fisher',
    outfit: { tunic: 0x3a7a8a, tunicDark: 0x2a5a6a, hat: 'explorer', hatColor: 0xc8b070, pack: false, hair: 0x6a4a2a, hairStyle: 'long', pants: 0x4a4a3a },
    persona: 'Weathered Utah Lake fisher, sharp-tongued but kind. Has fished the lake for forty years. Fiercely protective of the June sucker, a fish found nowhere else on Earth. Distrusts carp.',
    lines: ['Utah Lake gives, if you’re patient.', 'Carp. Carp everywhere. Never ate a native fish? Pity.', 'The June sucker swims only here. Nowhere else in the whole wide world.'],
  },
  {
    id: 'abel', name: 'Stationmaster Abel Crane', town: 'Lehi', spot: 'plaza', role: 'quest',
    outfit: { tunic: 0x8a5a2a, tunicDark: 0x5a3a1a, hat: 'explorer', hatColor: 0x3a2a1a, pack: false, hair: 0x7a7a7a, beard: true },
    persona: 'Retired Pony Express rider who now keeps Lehi’s old relay station. Nostalgic, dramatic, tells the same ride story every time with new details.',
    lines: ['Ten days from Missouri to California! Well. That was the idea.', 'Lehi was a relay stop, you know. Fresh horse, no time to chat. Ha!'],
  },
  {
    id: 'ezra', name: 'Old Prospector Ezra', town: 'American Fork', spot: 'plaza', role: 'rumors',
    outfit: { tunic: 0x7a6a4a, tunicDark: 0x4a3a2a, hat: 'explorer', hatColor: 0x6a5a3a, beard: true, hair: 0xe0e0e0, pants: 0x4a3a5a },
    persona: 'Ancient prospector who swears he’s found silver in every canyon. Rambling, superstitious, surprisingly knowledgeable about ore.',
    lines: ['Silver in them hills. Always has been.', 'American Fork Canyon had a silver rush, y’know. Forest City’s all ghosts now.'],
  },
  {
    id: 'holloway', name: 'Ranger Sage Holloway', town: 'Alpine', spot: 'edge', role: 'quest',
    outfit: { tunic: 0x4a6a3a, tunicDark: 0x2a4a2a, hat: 'explorer', hatColor: 0x4a5a3a, hair: 0xb87a3a, hairStyle: 'long', cape: 0x3a5a2a },
    persona: 'Calm forest ranger who reads tracks like books. Respects wildlife, only hunts when it keeps people safe. Speaks softly and precisely.',
    lines: ['Tracks don’t lie. People do.', 'Lone Peak’s cirque is the most beautiful place in the range. Don’t tell anyone.'],
  },
  {
    id: 'orrin', name: 'Orrin the Hermit', town: 'Sundance', spot: 'edge', role: 'sage',
    outfit: { tunic: 0x5a5a6a, tunicDark: 0x3a3a4a, hat: 'wizard', hatColor: 0x3a4a6a, beard: true, hair: 0xf0f0f0, cape: 0x2a3a5a, pack: false },
    persona: 'Mysterious old hermit living under Timpanogos. Speaks in riddles about water and memory. Knows the Bonneville shards are memories of the ancient lake. Kind but cryptic, occasionally funny.',
    lines: ['The mountain remembers the water. Do you?', 'Sit. Or don’t. The stone doesn’t mind.'],
  },
  {
    id: 'cyrus', name: 'Painter Cyrus', town: 'Springville', spot: 'plaza', role: 'quest',
    outfit: { tunic: 0xd88a3a, tunicDark: 0xa05a2a, hat: 'cap', hatColor: 0x8a2a5a, pack: false, hair: 0x2a1a10, apron: 0x8a8aa0 },
    persona: 'Dramatic landscape painter from Springville, the valley’s art town. Talks about light constantly. Wants to capture the autumn canyon colors.',
    lines: ['The light at four in the afternoon on Spanish Fork Peak — unbearable. Wonderful.', 'Springville: art city. Everyone says so. Mostly me.'],
  },
  {
    id: 'lupe', name: 'Historian Lupe', town: 'Spanish Fork', spot: 'plaza', role: 'quest',
    outfit: { tunic: 0x8a3a4a, tunicDark: 0x5a2a3a, hat: 'none', hair: 0x1a1010, hairStyle: 'long', skirt: 0x3a3a5a, pack: false },
    persona: 'Local historian collecting lost stories of the valley. Methodical and warm. Especially fascinated by Thistle, the railroad town buried by a landslide in 1983.',
    lines: ['Every town has a story. Some got buried.', 'The Domínguez–Escalante expedition passed through here in 1776. Did you know?'],
  },
  {
    id: 'hal', name: 'Orchardist Hal', town: 'Santaquin', spot: 'plaza', role: 'quest',
    outfit: { tunic: 0x6a8a3a, tunicDark: 0x4a6a2a, hat: 'explorer', hatColor: 0xd8c070, pack: false, hair: 0x7a5a3a, pants: 0x3a4a6a },
    persona: 'Easygoing orchard farmer, slow talker, endless apple puns. Worries about early frosts.', lines: ['Apple of my eye, these trees.', 'Frost came early last year. Lost half the crop.'],
  },
  {
    id: 'wade', name: 'Sheriff Wade', town: 'Cedar Fort', spot: 'plaza', role: 'quest',
    outfit: { tunic: 0x5a4a2a, tunicDark: 0x3a2a1a, hat: 'explorer', hatColor: 0x2a2018, pack: false, beard: true, hair: 0x5a3a20, cape: 0x3a2a1a },
    persona: 'Tired frontier sheriff stretched thin across Cedar Valley. Wry, honest, quietly brave. Hunts the outlaws hiding in the Mercur ghost mine.',
    lines: ['Mercur’s a ghost town. The ghosts have guns.', 'Cedar Valley’s quiet. Too quiet, as they say.'],
  },
  // ------------------------------------------------------------------ Salt Lake Valley
  {
    id: 'tomas', name: 'Builder Tomas', town: 'Salt Lake City', spot: 'plaza', role: 'quest',
    outfit: { tunic: 0x9a7a4a, tunicDark: 0x6a5a3a, hat: 'cap', hatColor: 0xd8a03a, apron: 0x6a4a2a, pack: false, beard: true, hair: 0x3a2a1a },
    persona: 'Master builder rebuilding the Citadel’s walls. Practical, impatient, always short on timber.', lines: ['Walls don’t build themselves. More’s the pity.'],
  },
  {
    id: 'maren', name: 'Chancellor Maren', town: 'Salt Lake City', spot: 'plaza', role: 'lore',
    outfit: { tunic: 0x3a4a8a, tunicDark: 0x2a2a5a, hat: 'crown', skirt: 0x2a2a5a, cape: 0x8a2a3a, pack: false, hair: 0x2a1a10, hairStyle: 'long' },
    persona: 'Chancellor of the Citadel of the Valley. Regal, diplomatic, sharp. Cares about trade routes and the safety of the canyons.', lines: ['The Citadel stands at the crossroads of the whole realm.'],
  },
  {
    id: 'slc_merchant', name: 'Trader Imogen', town: 'Salt Lake City', spot: 'plaza', role: 'merchant',
    outfit: { tunic: 0x8a3a6a, tunicDark: 0x5a2a4a, hat: 'cap', hatColor: 0x3a3a6a, pack: false, hair: 0xa06030, hairStyle: 'bun' },
    persona: 'Shrewd Citadel trader who stocks steel from the best forges.', lines: ['Steel, iron, bronze — if it cuts, I sell it.'],
  },
  {
    id: 'slc_banker', name: 'Banker Oduya', town: 'Salt Lake City', spot: 'bank', role: 'banker',
    outfit: { tunic: 0x2a4a3a, tunicDark: 0x1a3a2a, pack: false, hair: 0x101010, skin: 0x8a5a3a, hat: 'none' },
    persona: 'Calm, precise banker of the Citadel.', lines: ['Deposits, withdrawals, and absolutely no loans.'],
  },
  {
    id: 'gus', name: 'Foreman Gus', town: 'Murray', spot: 'furnace', role: 'quest',
    outfit: { tunic: 0x6a6a6a, tunicDark: 0x3a3a3a, apron: 0x2a2a2a, hat: 'cap', hatColor: 0x2a2a2a, pack: false, beard: true, hair: 0x4a4a4a },
    persona: 'Smelter foreman of Murray, the old smokestack town. Loud from years beside furnaces. Proud of the work, nostalgic about the tall stacks.', lines: ['WHAT? Oh. Hello.', 'Murray had the tallest smokestacks in the West once.'],
  },
  {
    id: 'ruth', name: 'Farmer Ruth', town: 'Herriman', spot: 'plaza', role: 'quest',
    outfit: { tunic: 0x8a6a4a, tunicDark: 0x5a4a3a, hat: 'explorer', hatColor: 0xd8c890, skirt: 0x5a6a8a, pack: false, hair: 0xb07040, hairStyle: 'long' },
    persona: 'No-nonsense farmer at the foot of the Oquirrhs. Practical, funny, losing chickens to coyotes every night.', lines: ['Fourteen chickens. FOURTEEN.'],
  },
  {
    id: 'dana', name: 'Pit Boss Dana Rook', town: 'Copperton', spot: 'mine', role: 'quest',
    outfit: { tunic: 0xc8702a, tunicDark: 0x8a4a1a, hat: 'helmet', pack: false, hair: 0x1a1a1a, pants: 0x3a3a4a },
    persona: 'Tough pit boss of the Great Copper Pit, the deepest hole in the realm. Blunt, competitive, loves big numbers.', lines: ['Biggest hole you’ll ever see. And we dug it.'],
  },
  {
    id: 'odessa', name: 'Brinewife Odessa', town: 'Magna', spot: 'plaza', role: 'quest',
    outfit: { tunic: 0xd8d8c8, tunicDark: 0xa8a898, hat: 'hood', hatColor: 0x8a9aa8, skirt: 0x6a7a8a, pack: false, hair: 0xe8e8e8, hairStyle: 'long' },
    persona: 'Eccentric old woman who harvests brine shrimp from the Great Salt Lake. Speaks of the lake as a living, grieving thing. Knows the way to the ruined Saltair pavilion.',
    lines: ['The big lake is the last of the old sea. It remembers. Oh, it remembers.', 'Nothing lives in the brine but shrimp and stubbornness.'],
  },
  {
    id: 'josiah', name: 'Miner Josiah Bell', town: 'Alta', spot: 'mine', role: 'quest',
    outfit: { tunic: 0x4a4a5a, tunicDark: 0x2a2a3a, hat: 'helmet', pack: false, beard: true, hair: 0x8a6a4a },
    persona: 'Steady silver miner in Alta, the high snowy mining camp. Knows avalanches and silver veins. Superstitious about tommyknockers.',
    lines: ['Alta had more saloons than sense, back in the silver days.', 'Hear that knocking? Tommyknockers. Leave ’em a crust.'],
  },
  {
    id: 'nell', name: 'Lodgekeeper Nell', town: 'Brighton', spot: 'plaza', role: 'quest',
    outfit: { tunic: 0x9a3a3a, tunicDark: 0x6a2a2a, hat: 'cap', hatColor: 0xe8e8e8, pack: false, hair: 0xd8a060, hairStyle: 'bun' },
    persona: 'Cheerful keeper of the high lodge at Brighton. Loves cocoa, snowshoes, and complaining about moose.', lines: ['Cocoa? It’s always cocoa weather up here.'],
  },
  {
    id: 'thaddeus', name: 'Silver Baron Thaddeus Kearns', town: 'Park City', spot: 'plaza', role: 'quest',
    outfit: { tunic: 0x2a2a3a, tunicDark: 0x1a1a2a, hat: 'explorer', hatColor: 0x1a1a1a, cape: 0x6a1a2a, pack: false, hair: 0xb0b0b0, beard: true },
    persona: 'Pompous silver baron of Park City. Rich, vain, generous when flattered.', lines: ['Silver built this town. Silver, and me.'],
  },
  {
    id: 'hattie', name: 'Engineer Hattie', town: 'Heber', spot: 'plaza', role: 'quest',
    outfit: { tunic: 0x3a3a5a, tunicDark: 0x2a2a3a, hat: 'cap', hatColor: 0x4a4a8a, apron: 0x5a3a2a, pack: false, hair: 0x5a3a1a, hairStyle: 'bun' },
    persona: 'Engineer of the Heber Valley steam train ("the Creeper"). Energetic, oil-stained, talks in train sounds.', lines: ['Choo choo! Sorry. Habit.'],
  },
  {
    id: 'rosa', name: 'Innkeeper Rosa Bell', town: 'Fairfield', spot: 'edge', role: 'quest',
    outfit: { tunic: 0x8a4a5a, tunicDark: 0x5a2a3a, apron: 0xe8e0d0, skirt: 0x4a3a3a, pack: false, hair: 0x3a2010, hairStyle: 'bun', hat: 'none' },
    persona: 'Stubborn keeper of the old Stagecoach Inn at Fairfield, refusing to leave even with bandits camped among the ruins of Camp Floyd. Fearless, sarcastic, hospitable.',
    lines: ['Bandits? I’ve had worse guests.', 'The Stagecoach Inn served soldiers, riders and rascals. Still does.'],
  },
  // ------------------------------------------------------------------ Kamas: the Bigfoot story (game/boss.js)
  {
    id: 'bertie', name: 'Bigfoot Hunter Bertie', town: 'Kamas', spot: 'plaza', role: 'quest',
    outfit: { tunic: 0x4a6a3a, tunicDark: 0x2f4a24, hat: 'explorer', hatColor: 0x6a5030, hair: 0xb8b0a0, hairStyle: 'short', beard: true, pants: 0x5a4a32, pack: true, scarf: 0xc84a2a },
    persona: 'Excitable, kind old tracker at the gateway to the High Uintas who has spent forty years looking for Bigfoot. Everyone laughs at him. He keeps plaster, a tape measure and a notebook in every pocket. Believes Bigfoot is shy and gentle unless pushed, and wants proof, not a trophy.',
    lines: ['Forty years I’ve looked. Forty! And I’ve seen the tracks. I have SEEN them.', 'The Uintas are big, friend. Big enough to hide something big.', 'Bigfoot isn’t a monster. He’s a neighbour we haven’t met yet.'],
  },
];

export const FIRST_NAMES = ['Ada', 'Brigham', 'Cora', 'Dell', 'Eliza', 'Ferris', 'Gwen', 'Hyrum', 'Ivy', 'Jedediah', 'Kit', 'Lark', 'Mabel', 'Nephi', 'Opal', 'Parley', 'Quinn', 'Reva', 'Silas', 'Tilly', 'Uriah', 'Vera', 'Wells', 'Zina', 'Amos', 'Bea', 'Cyril', 'Dot', 'Enoch', 'Fern', 'Gideon', 'Hattie', 'Ira', 'June', 'Lorin', 'Mercy', 'Orson', 'Pearl', 'Rulon', 'Sadie', 'Thad', 'Wilma'];
export const VILLAGER_LINES = [
  'Lovely weather. Unless you’re a coyote.',
  'Have you tried the scones in Orem? Life-changing.',
  'My cousin says there’s a cougar up past Alpine. Biggest he ever saw.',
  'They say the Great Copper Pit is so deep you can see it from the moon.',
  'Mind the snakes out west. Rattlers sun themselves on the warm rocks.',
  'Don’t drink from the Great Salt Lake. Trust me.',
  'Utah Lake used to be full of cutthroat trout. Now it’s mostly carp.',
  'The waystone hums at night. Spooky, but handy.',
  'Saw a moose in Brighton once. It saw me too. I left.',
  'Aspens all share one root, did you know? The whole grove is one tree.',
  'Bandits at Mercur again. Somebody ought to do something.',
  'Nice hat.',
  'The benches up on the mountain? Old lake shores. My grandpa said so.',
  'Lehi Roller Mills makes the best flour in the valley. Ask anyone.',
  'If you hear knocking in an old mine, that’s the tommyknockers. Leave a crust of bread.',
  'Fresh snow on Timp already. Winter’s coming.',
  'I’d walk to Park City if the canyon weren’t so steep.',
  'Old Bertie in Kamas swears Bigfoot lives up in the Uintas. Says he’s seen footprints as long as your arm!',
];
