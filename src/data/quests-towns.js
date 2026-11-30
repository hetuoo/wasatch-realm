// Town quests: every town's people have something going on. Each town's character gets a small run of quests
// (the later ones need the earlier one done), built on real local history and places. Most chains have one
// `learn` step: questions at the player's own level, so for students they count toward the day's school too.
// Same step types as data/quests.js. Places: kind 'll' = a real spot by lat/lon; 'town' = offset from a town.
export const TOWN_QUESTS = [
  // ============================================================================= Orem: Cook Delphine
  {
    id: 'orem_lunch', title: 'Lunch for the Orchard Crews', giver: 'delphine', tier: 'Novice', requires: ['hearty'],
    offer: ['Orem was orchards, end to end, before it was anything else. The pickers still eat at my range.', 'Bring me some meat and cook it right, and I’ll show you how a real lunch is done.'],
    accept: 'Deer and turkey wander the foothills. Cook the meat here at my range.',
    steps: [
      { type: 'gather', item: 'raw_meat', count: 3, text: 'Get 3 raw meat (turkeys and rabbits in the fields)' },
      { type: 'craft', item: 'cooked_meat', count: 3, text: 'Cook 3 meat at a cooking range' },
      { type: 'deliver', npc: 'delphine', item: 'cooked_meat', count: 3, text: 'Bring the cooked meat to Delphine in Orem', say: ['Not burnt! Not raw! You have hands, child.', 'The crews thank you. I thank you. Here.'] },
    ],
    rewards: { coins: 90, items: { bread: 4 }, xp: { cooking: 300 } },
  },
  {
    id: 'orem_recipe', title: 'Delphine’s Recipe Book', giver: 'delphine', tier: 'Novice', requires: ['orem_lunch'],
    offer: ['I cook by “a pinch” and “enough”. The new girl cooks by numbers. We fight.', 'Help me write my recipes down properly, with real amounts.'],
    accept: 'Sit. Think. Numbers.',
    steps: [
      { type: 'learn', npc: 'delphine', skills: ['m.measure', 'm.fractions'], count: 3, intro: 'Half a cup, a quarter cup, a whole cup. Which is more? Help me measure.', text: 'Help Delphine measure her recipes', after: 'Look at that. A book a person could actually follow.' },
    ],
    rewards: { coins: 70, items: { scone: 3 }, xp: { cooking: 200 } },
  },
  // ============================================================================= Vineyard: Marta Fenn
  {
    id: 'walleye', title: 'Walleye Run', giver: 'marta', tier: 'Novice', requires: ['june'],
    offer: ['Walleye are running. Big, gold-eyed things. They came to this lake from somewhere else, like most of us.', 'Bring me four and I’ll smoke them for the winter.'],
    accept: 'Fish from the shore. Patience, not noise.',
    steps: [
      { type: 'gather', item: 'raw_walleye', count: 4, text: 'Catch 4 walleye in Utah Lake' },
      { type: 'deliver', npc: 'marta', item: 'raw_walleye', count: 4, text: 'Bring the walleye to Marta at the Vineyard dock', say: ['Good fish. Good hands. You’ll make a fisher yet.'] },
    ],
    rewards: { coins: 110, xp: { fishing: 500 } },
  },
  {
    id: 'geneva', title: 'The Steel by the Lake', giver: 'marta', tier: 'Intermediate', requires: ['walleye'],
    offer: ['There was a steel works on this shore. Geneva. Big furnaces, smoke, thousands of jobs. Then it closed and they took it all down.', 'My father worked there. Find me something of it, would you? Anything.'],
    accept: 'It stood along the shore just south of the dock. Look where the ground is flat and bare.',
    steps: [
      { type: 'pickup', place: 'geneva_site', item: 'geneva_rivet', label: 'Dig up an old steel rivet', text: 'Search the old Geneva works by the shore' },
      { type: 'deliver', npc: 'marta', item: 'geneva_rivet', count: 1, text: 'Bring the rivet to Marta', say: ['A rivet. Heavy as a promise.', 'Dad would laugh. He said they made those by the million. This one is mine now. Thank you.'] },
    ],
    rewards: { coins: 200, xp: { mining: 400, fishing: 200 } },
  },
  // ============================================================================= Lehi: Stationmaster Abel Crane
  {
    id: 'roller_mills', title: 'Flour from the Roller Mills', giver: 'abel', tier: 'Novice', requires: ['pony'],
    offer: ['Lehi’s got a flour mill that’s been grinding since 1906. Roller Mills. You can smell it from the station on a warm day.', 'Cook Delphine in Orem wants a sack. My knees don’t want the trip.'],
    accept: 'The mill’s right here in town. Then it’s a short ride south to Orem.',
    steps: [
      { type: 'pickup', place: 'lehi_mills', item: 'flour_sack', label: 'Pick up a sack of flour', text: 'Get a sack of flour at the Lehi Roller Mills' },
      { type: 'deliver', npc: 'delphine', item: 'flour_sack', count: 1, text: 'Bring the flour to Cook Delphine in Orem', say: ['Roller Mills flour! Abel remembered!', 'Tell that old rider he gets the first loaf.'] },
    ],
    rewards: { coins: 100, items: { bread: 5 }, xp: { foraging: 200 } },
  },
  {
    id: 'pony_ride', title: 'One More Ride', giver: 'abel', tier: 'Intermediate', requires: ['roller_mills'],
    offer: ['In 1860 riders carried the mail from Missouri to California in about ten days. Ten! Changing horses every ten or fifteen miles.', 'The station at Fairfield, by Camp Floyd, was on the line. Rosa wants my old mochila to hang at her inn. Carry it there for an old man. For the memory of it.'],
    accept: 'Fairfield’s west, over the Lake Mountains in Cedar Valley. Ride hard. Don’t stop for pie.',
    steps: [
      { type: 'learn', npc: 'abel', skills: ['ss.history', 'ss.maps'], count: 3, intro: 'A rider has to know the land and the times. Quick, before you go!', text: 'Answer Abel’s rider questions' },
      { type: 'talk', npc: 'abel', text: 'Take the mochila from Abel', say: ['My old mochila. Four pockets, locked. Rosa wants it hung up at the inn, where the riders stopped.'], give: { mail_pouch: 1 } },
      { type: 'deliver', npc: 'rosa', item: 'mail_pouch', count: 1, text: 'Deliver the mochila to Rosa at the Stagecoach Inn in Fairfield', say: ['His mochila! He swore he’d never part with it. It’ll hang right over the door.', 'The riders used to water their horses right out front. Here, for your trouble.'] },
    ],
    rewards: { coins: 220, xp: { vitality: 500 } },
  },
  // ============================================================================= American Fork: Old Prospector Ezra
  {
    id: 'ezra_cave', title: 'Hansen’s Cave', giver: 'ezra', tier: 'Novice', requires: ['first_steps'],
    offer: ['1887. Martin Hansen is cutting timber up American Fork Canyon, sees cougar tracks in the snow, follows ’em up a cliff…', '…and finds a CAVE. Glittering inside like a jewel box. Folks call it Timpanogos Cave now.', 'He left his lantern at the bottom of the trail. I KNOW he did. Fetch it?'],
    accept: 'Up the canyon, past the mouth, where the trail starts climbing. Watch for cats.',
    steps: [
      { type: 'pickup', place: 'tcave', item: 'cave_lantern', label: 'Pick up the old lantern', text: 'Find Hansen’s lantern below Timpanogos Cave (American Fork Canyon)' },
      { type: 'deliver', npc: 'ezra', item: 'cave_lantern', count: 1, text: 'Bring the lantern to Ezra in American Fork', say: ['HA! Told ’em! Told every one of ’em!', 'Now. The cave. Do you know how those stone icicles grow? One drip at a time. Hundreds of years for a finger’s length.'] },
    ],
    rewards: { coins: 80, xp: { foraging: 250 } },
    young: {
      offer: ['A man found a sparkly cave!', 'He lost his lantern. Can you find it?'],
      accept: 'Go up the canyon. Look for it!',
      steps: [
        { type: 'pickup', place: 'tcave', item: 'cave_lantern', label: 'Pick up the old lantern', text: 'Find the old lantern by the cave' },
        { type: 'deliver', npc: 'ezra', item: 'cave_lantern', count: 1, text: 'Bring the lantern to Ezra', say: ['You found it! Hooray!', 'Cave icicles grow one drip at a time.'] },
      ],
    },
  },
  {
    id: 'ezra_drips', title: 'One Drip at a Time', giver: 'ezra', tier: 'Novice', requires: ['ezra_cave'],
    offer: ['Water soaks through the rock, picks up a little stone, drips, leaves the stone behind. Drip, drip, drip, for a thousand years.', 'That’s science, that is. I want to see if you understand it better than the fellows at the saloon.'],
    accept: 'Sit down. Rocks and water. Go.',
    steps: [
      { type: 'learn', npc: 'ezra', skills: ['s.earth', 's.matter'], count: 3, intro: 'Rocks, water and time. Show me what you know.', text: 'Answer Ezra’s questions about rocks and water' },
    ],
    rewards: { coins: 60, xp: { mining: 250 } },
  },
  {
    id: 'ezra_silver', title: 'Silver up the Canyon', giver: 'ezra', tier: 'Intermediate', requires: ['ezra_drips'],
    offer: ['Forest City. Up the canyon. Charcoal kilns and silver smelters, 1870s. Nobody believes me there was silver.', 'Mine me eight silver ore and bring back the old assay slip from the camp. Then they’ll believe.'],
    accept: 'Silver hides in the high rocks. The camp’s ruins are at Forest City.',
    steps: [
      { type: 'gather', item: 'ore_silver', count: 8, text: 'Mine 8 silver ore (Mining 20)' },
      { type: 'pickup', place: 'forest_city_camp', item: 'forest_assay', label: 'Take the assay slip', text: 'Find the assay slip in the Forest City ruins' },
      { type: 'deliver', npc: 'ezra', item: 'forest_assay', count: 1, text: 'Bring the slip to Ezra', say: ['“Assayed: silver, good grade.” In INK.', 'I’m framing this. You keep the ore. I keep being right.'] },
    ],
    rewards: { coins: 320, items: { pick_iron: 1 }, xp: { mining: 900 } },
  },
  // ============================================================================= Alpine: Ranger Sage Holloway
  {
    id: 'bear_aware', title: 'Bear Aware', giver: 'holloway', tier: 'Intermediate', requires: ['cougar'],
    offer: ['Black bears are coming down for the serviceberries. Most are no trouble. Two have learned that campsites mean food.', 'Those two have to go before someone gets hurt. Then help me teach people to keep a clean camp.'],
    accept: 'The forests above Alpine. Keep your distance until you’re ready.',
    steps: [
      { type: 'kill', creature: 'bear', count: 2, text: 'Deal with 2 black bears in the forest' },
      { type: 'learn', npc: 'holloway', skills: ['s.living', 's.life'], count: 3, intro: 'Why do bears come down in fall? What do they need? Help me write the camp sign.', text: 'Help Holloway write the bear safety sign' },
    ],
    rewards: { coins: 260, items: { vest_leather: 1 }, xp: { combat: 900 } },
    young: { hide: true },   // fighting: not for K/1st (Age Rules)
  },
  {
    id: 'lone_peak', title: 'Fire Watch on Lone Peak', giver: 'holloway', tier: 'Experienced', requires: ['bear_aware'],
    offer: ['Lone Peak is all granite, sharp as a knife at the top. From up there you can see smoke a long way off.', 'Climb it and look for smoke. Then come tell me what you saw.'],
    accept: 'It’s a real climb. Bring food. Turn back if the weather turns.',
    steps: [
      { type: 'visit', place: 'lone_summit', r: 30, text: 'Climb to the top of Lone Peak' },
      { type: 'study', count: 2, text: 'Study 2 animals or plants on the way (press Q)' },
      { type: 'talk', npc: 'holloway', text: 'Report to Ranger Holloway in Alpine', say: ['No smoke? Good. Good.', 'You climbed Lone Peak. Not many can say that. Here.'] },
    ],
    rewards: { coins: 380, xp: { vitality: 1200, foraging: 400 } },
  },
  // ============================================================================= Springville: Painter Cyrus
  {
    id: 'nebo_light', title: 'The Light on Nebo', giver: 'cyrus', tier: 'Intermediate', requires: ['colors'],
    offer: ['Springville. Art City! We had an art museum before we had paved roads, and we’re PROUD of it.', 'But my Nebo painting is wrong. The light is wrong. Climb it, look, come back and TELL me the light.'],
    accept: 'Mount Nebo, the tall one far to the south. The very top.',
    steps: [
      { type: 'visit', place: 'nebo_summit', r: 30, text: 'Climb to the top of Mount Nebo' },
      { type: 'learn', npc: 'cyrus', skills: ['r.vocab', 'r.vocab2'], count: 3, intro: 'Describe it! Use the right words! Golden? Gleaming? Hazy?', text: 'Describe the view to Cyrus with the right words' },
    ],
    rewards: { coins: 240, xp: { vitality: 700 } },
  },
  {
    id: 'baron_portrait', title: 'A Portrait for the Baron', giver: 'cyrus', tier: 'Intermediate', requires: ['nebo_light'],
    offer: ['The Silver Baron of Park City wants his portrait. He’s paying a fortune. He’s also… a lot of chin.', 'It’s done and drying on my easel. Carry it up to him. Gently.'],
    accept: 'Park City is over the mountains, up Parley’s way. Don’t let him see you smirk.',
    steps: [
      { type: 'pickup', place: 'cyrus_easel', item: 'baron_portrait', label: 'Take the finished portrait', text: 'Collect the portrait from Cyrus’s easel in Springville' },
      { type: 'deliver', npc: 'thaddeus', item: 'baron_portrait', count: 1, text: 'Deliver the portrait to Baron Thaddeus in Park City', say: ['Magnificent! The chin! The NOBILITY!', 'Tell the painter he may paint me again. Here, for the courier.'] },
    ],
    rewards: { coins: 300, xp: { vitality: 300 } },
  },
  // ============================================================================= Spanish Fork: Historian Lupe
  {
    id: 'escalante', title: 'The Padres’ Trail', giver: 'lupe', tier: 'Novice', requires: ['bell'],
    offer: ['In 1776, the same year as the Declaration of Independence, two Spanish friars came down Spanish Fork Canyon looking for a way to California.', 'Domínguez and Escalante. They wrote about a big lake full of fish and the people who lived by it. I have a copy of their notes, but I left it at the canyon mouth. Silly me.'],
    accept: 'The canyon opens just east of town. Look by the river.',
    steps: [
      { type: 'pickup', place: 'escalante_camp', item: 'survey_notes', label: 'Pick up the expedition notes', text: 'Find Lupe’s copy of the expedition notes at the mouth of Spanish Fork Canyon' },
      { type: 'deliver', npc: 'lupe', item: 'survey_notes', count: 1, text: 'Bring the notes to Lupe' },
      { type: 'learn', npc: 'lupe', skills: ['ss.history', 'ss.utah'], count: 3, intro: 'Now let’s see what you learned about the valley’s past.', text: 'Talk history with Lupe' },
    ],
    rewards: { coins: 140, xp: { foraging: 300 } },
  },
  {
    id: 'thistle_slide', title: 'When the Mountain Moved', giver: 'lupe', tier: 'Intermediate', requires: ['escalante'],
    offer: ['Spring of 1983. Wet winter, huge snow, then warm rain. A whole hillside started sliding, slowly, for days.', 'It dammed the river and drowned Thistle. People walked out with what they could carry. I want to understand WHY it moved.'],
    accept: 'Read the stones and the signs. Then come and explain it to me.',
    steps: [
      { type: 'lore', count: 1, text: 'Read a Lore Stone or history marker' },
      { type: 'learn', npc: 'lupe', skills: ['s.earth', 's.weather'], count: 3, intro: 'Rain, snow, slopes. Explain it to me like I’m a student.', text: 'Explain the landslide to Lupe' },
    ],
    rewards: { coins: 180, xp: { mining: 300 } },
  },
  // ============================================================================= Santaquin: Orchardist Hal
  {
    id: 'frost_watch', title: 'Frost Watch', giver: 'hal', tier: 'Novice', requires: ['orchard'],
    offer: ['Frost’s the enemy, friend. One cold night in bloom time and there go the cherries.', 'Help me figure out the weather, and keep the smudge fires burning.'],
    accept: 'Pine burns long. Bring logs and light a fire in the rows.',
    steps: [
      { type: 'gather', item: 'logs_pine', count: 6, text: 'Chop 6 pine logs' },
      { type: 'craft', item: 'fire', count: 2, text: 'Light 2 fires near the orchard' },
      { type: 'learn', npc: 'hal', skills: ['s.weather', 'k.weather'], count: 3, intro: 'Clouds, cold air, frost. Help an old farmer read the sky.', text: 'Help Hal read the weather' },
    ],
    rewards: { coins: 120, items: { apple: 6 }, xp: { firemaking: 400 } },
  },
  {
    id: 'pie_shares', title: 'Fair Shares of Pie', giver: 'hal', tier: 'Novice', requires: ['frost_watch'],
    offer: ['Harvest supper tonight. Twelve pies, thirty-some neighbours, and everybody watching everybody’s slice.', 'Bring me apples and help me cut fair.'],
    accept: 'The orchard rows outside town. Then come cut pie.',
    steps: [
      { type: 'gather', item: 'apple', count: 8, text: 'Pick 8 apples' },
      { type: 'deliver', npc: 'hal', item: 'apple', count: 8, text: 'Bring the apples to Hal' },
      { type: 'learn', npc: 'hal', skills: ['m.fractions', 'm.frac2', 'm.multdiv'], count: 3, intro: 'Halves, quarters, eighths. Who gets what?', text: 'Help Hal cut the pies into fair shares' },
    ],
    rewards: { coins: 130, items: { scone: 4 }, xp: { foraging: 400 } },
  },
  // ============================================================================= Cedar Fort / Fairfield: Sheriff Wade, Innkeeper Rosa
  {
    id: 'mercur_scale', title: 'Honest Weights', giver: 'wade', tier: 'Intermediate', requires: ['ledger'],
    offer: ['Crane’s ledger says his gang used a crooked scale to cheat the miners. The real assayer’s scale is still in Mercur somewhere.', 'Bring it to me. Then help me work out how much they stole.'],
    accept: 'Mercur, up the canyon. Some of Crane’s boys didn’t get the news.',
    steps: [
      { type: 'pickup', place: 'mercur_assay', item: 'mercur_scale', label: 'Take the brass scale', text: 'Find the assayer’s scale in Mercur' },
      { type: 'kill', creature: 'bandit', count: 3, text: 'Chase off 3 bandits' },
      { type: 'deliver', npc: 'wade', item: 'mercur_scale', count: 1, text: 'Bring the scale to Sheriff Wade in Cedar Fort' },
      { type: 'learn', npc: 'wade', skills: ['m.addsub', 'm.money', 'm.bigops'], count: 3, intro: 'Real weight, crooked weight. Help me add up the difference.', text: 'Help Wade work out what was stolen' },
    ],
    rewards: { coins: 420, xp: { combat: 1200 } },
    young: { hide: true },   // fighting: not for K/1st (Age Rules)
  },
  {
    id: 'stage_inn', title: 'The Stagecoach Inn', giver: 'rosa', tier: 'Intermediate', requires: ['first_steps'],
    offer: ['This inn fed stagecoach riders, Pony Express riders and soldiers. Built in 1858 and I’m not leaving it.', 'But bandits are camped in the ruins and they took my front-door key. Run them off and find it?'],
    accept: 'They hang around the old army camp buildings. Careful.',
    steps: [
      { type: 'kill', creature: 'bandit', count: 4, text: 'Run off 4 bandits around Fairfield' },
      { type: 'pickup', place: 'fairfield_cache', item: 'inn_key', label: 'Take the inn key', text: 'Find the inn key in the bandits’ cache' },
      { type: 'deliver', npc: 'rosa', item: 'inn_key', count: 1, text: 'Return the key to Rosa', say: ['My key! Now I can lock the door again. Not that I will. Somebody might need a bed.'] },
    ],
    rewards: { coins: 280, items: { chain_bronze: 1 }, xp: { combat: 800 } },
    young: { hide: true },   // fighting: not for K/1st (Age Rules)
  },
  {
    id: 'camp_floyd', title: 'Buttons of Camp Floyd', giver: 'rosa', tier: 'Novice', requires: ['stage_inn'],
    offer: ['In 1858 the army marched thousands of soldiers out here. For a little while Fairfield was one of the biggest towns in the territory.', 'Then war came back east, and they packed up and left in a hurry. Folks still find their brass buttons in the dirt.'],
    accept: 'The old camp ground is just past the inn.',
    steps: [
      { type: 'pickup', place: 'camp_floyd', item: 'floyd_button', label: 'Pick up the brass button', text: 'Find a brass button at old Camp Floyd' },
      { type: 'deliver', npc: 'rosa', item: 'floyd_button', count: 1, text: 'Show the button to Rosa' },
      { type: 'learn', npc: 'rosa', skills: ['ss.history', 'ss.us', 'k.history'], count: 3, intro: 'Long ago and right here. Let’s see what you know.', text: 'Talk history with Rosa' },
    ],
    rewards: { coins: 150, xp: { foraging: 300 } },
  },
  {
    id: 'rosa_supper', title: 'Supper for Travellers', giver: 'rosa', tier: 'Novice', requires: ['camp_floyd'],
    offer: ['Travellers still come through, hungry as the old stage riders. I need venison for the pot.'],
    accept: 'Mule deer graze the foothills around the valley.',
    steps: [
      { type: 'gather', item: 'raw_venison', count: 2, text: 'Get 2 raw venison (mule deer)' },
      { type: 'deliver', npc: 'rosa', item: 'raw_venison', count: 2, text: 'Bring the venison to Rosa' },
    ],
    rewards: { coins: 120, items: { bread: 3 }, xp: { combat: 300 } },
  },
  // ============================================================================= Salt Lake City: Builder Tomas, Chancellor Maren
  {
    id: 'wall_stone', title: 'Stone for the Walls', giver: 'tomas', tier: 'Novice', requires: ['timber'],
    offer: ['Timber’s up. Now the wall needs a stone footing, or the first spring flood will float it away.', 'Twenty good stones. Then help me check my measurements. My apprentice measures in “about”.'],
    accept: 'Grey rocks are everywhere in the foothills. Bring a pickaxe.',
    steps: [
      { type: 'gather', item: 'stone', count: 20, text: 'Mine 20 stone' },
      { type: 'deliver', npc: 'tomas', item: 'stone', count: 20, text: 'Bring the stone to Tomas in Salt Lake City' },
      { type: 'learn', npc: 'tomas', skills: ['m.measure', 'm.shapes', 'm.geo2'], count: 3, intro: 'Length, area, right angles. A wall is just maths you can lean on.', text: 'Check Tomas’s measurements' },
    ],
    rewards: { coins: 200, xp: { mining: 600 } },
  },
  {
    id: 'iron_gates', title: 'Iron Gates', giver: 'tomas', tier: 'Intermediate', requires: ['wall_stone'],
    offer: ['A wall with no gate is a box. Five iron bars for the hinges and bands and the Citadel has a front door.'],
    accept: 'Iron ore in the high rocks, smelted at any furnace.',
    steps: [
      { type: 'craft', item: 'bar_iron', count: 5, text: 'Smelt 5 iron bars (Smithing 15)' },
      { type: 'deliver', npc: 'tomas', item: 'bar_iron', count: 5, text: 'Bring the iron to Tomas', say: ['Good iron. Rings when you knock it. The gates go up tomorrow.'] },
    ],
    rewards: { coins: 320, items: { axe_iron: 1 }, xp: { smithing: 900 } },
  },
  {
    id: 'valley_council', title: 'The Council of Towns', giver: 'maren', tier: 'Novice', requires: ['first_steps'],
    offer: ['Every town in this valley sends someone to the Citadel council. They argue about roads, water and who pays for what.', 'Help me prepare. A good council member knows how rules get made, and how the towns fit together.'],
    accept: 'Sit with me a while.',
    steps: [
      { type: 'learn', npc: 'maren', skills: ['ss.civics', 'k.helpers', 'ss.econ'], count: 3, intro: 'Rules, voting, who decides. Let’s see.', text: 'Prepare for the council with Maren' },
      { type: 'visit', place: 'town_draper', r: 20, text: 'Carry the council’s invitation to Draper' },
      { type: 'visit', place: 'town_sandy', r: 20, text: 'And to Sandy' },
      { type: 'talk', npc: 'maren', text: 'Report back to Chancellor Maren', say: ['Both towns will come. You may have just saved me a month of letters.'] },
    ],
    rewards: { coins: 220, xp: { vitality: 400 } },
    young: {
      offer: ['Towns help each other.', 'Can you take a letter to two towns?'],
      accept: 'First, let’s talk about helpers.',
      steps: [
        { type: 'learn', npc: 'maren', skills: ['k.helpers'], count: 2, intro: 'Who helps in a town?', text: 'Talk about helpers with Maren' },
        { type: 'visit', place: 'town_draper', r: 20, text: 'Take the letter to Draper' },
        { type: 'visit', place: 'town_sandy', r: 20, text: 'Take the letter to Sandy', done: 'Both towns got the letter!' },
      ],
    },
  },
  {
    id: 'valley_roads', title: 'Roads Between Towns', giver: 'maren', tier: 'Intermediate', requires: ['valley_council'],
    offer: ['The council voted for a new road. Now everyone wants it to go past their house.', 'Help me read the maps and plan it fairly.'],
    accept: 'Bring your map sense.',
    steps: [
      { type: 'learn', npc: 'maren', skills: ['ss.maps', 'k.maps', 'm.data'], count: 4, intro: 'North, south, distance, the shortest way. Plan the road with me.', text: 'Plan the new road with Maren' },
    ],
    rewards: { coins: 180, xp: { vitality: 300 } },
  },
  // ============================================================================= Murray: Foreman Gus
  {
    id: 'murray_stacks', title: 'The Two Smokestacks', giver: 'gus', tier: 'Novice', requires: ['smoke'],
    offer: ['MURRAY HAD TWO STACKS! TALLEST THINGS IN THE VALLEY! You could see ’em from Provo!', 'They came down in the end. I want a brick for my mantel. And bring stone, we’re building a little monument.'],
    accept: 'THE OLD SMELTER GROUNDS! BY THE RIVER!',
    steps: [
      { type: 'pickup', place: 'murray_stack', item: 'stack_brick', label: 'Take a smokestack brick', text: 'Find a smokestack brick at the old smelter grounds' },
      { type: 'gather', item: 'stone', count: 10, text: 'Mine 10 stone for the monument' },
      { type: 'deliver', npc: 'gus', item: 'stack_brick', count: 1, text: 'Bring the brick to Gus', say: ['THAT’S THE ONE! LOOK AT IT! STILL SOOTY!'] },
    ],
    rewards: { coins: 160, xp: { mining: 500 } },
  },
  {
    id: 'murray_melt', title: 'Why Metal Melts', giver: 'gus', tier: 'Novice', requires: ['murray_stacks'],
    offer: ['KIDS ASK ME WHY ORE TURNS INTO METAL! I SAY “HEAT!” THEY SAY “BUT WHY!”', 'Help me explain it proper. Solids, liquids, heat. SCIENCE!'],
    accept: 'SIT! LEARN! LOUDLY!',
    steps: [
      { type: 'learn', npc: 'gus', skills: ['s.matter', 's.matter2', 's.energy'], count: 3, intro: 'HEAT! MELTING! COOLING! WHAT HAPPENS?', text: 'Help Gus explain melting and heat' },
      { type: 'craft', item: 'bar_bronze', count: 3, text: 'Smelt 3 bronze bars to show how it works' },
    ],
    rewards: { coins: 140, xp: { smithing: 500 } },
  },
  // ============================================================================= Herriman: Farmer Ruth
  {
    id: 'fence_line', title: 'Mending the Fence', giver: 'ruth', tier: 'Novice', requires: ['chickens'],
    offer: ['The coyotes are fewer now, bless you. But they came through the fence, and the fence is half rot.', 'Oak lasts. Bring me oak for new posts.'],
    accept: 'Scrub oak grows thick on the foothills.',
    steps: [
      { type: 'gather', item: 'logs_oak', count: 8, text: 'Chop 8 oak logs' },
      { type: 'deliver', npc: 'ruth', item: 'logs_oak', count: 8, text: 'Bring the oak to Ruth', say: ['Good straight oak. This fence’ll outlive me.'] },
      { type: 'learn', npc: 'ruth', skills: ['m.measure', 'm.multdiv', 'k.count'], count: 3, intro: 'Posts every eight feet. How many for the whole field? Help me count.', text: 'Help Ruth count fence posts' },
    ],
    rewards: { coins: 140, xp: { woodcutting: 500 } },
  },
  {
    id: 'hay_snakes', title: 'Snakes in the Hay', giver: 'ruth', tier: 'Intermediate', requires: ['fence_line'],
    offer: ['Rattlers. In the hay barn. They’re after mice, which, fine, but my grandkids play in there.', 'Clear three out, gently if you can, firmly if you can’t.'],
    accept: 'They like the dry rocky hills west of the farms.',
    steps: [
      { type: 'kill', creature: 'snake', count: 3, text: 'Deal with 3 rattlesnakes' },
      { type: 'talk', npc: 'ruth', text: 'Tell Ruth the barn is safe', say: ['You’re braver than my husband, and he wrestled a bull once. Lost, but still.'] },
    ],
    rewards: { coins: 200, items: { bread: 4 }, xp: { combat: 700 } },
    young: { hide: true },   // fighting: not for K/1st (Age Rules)
  },
  // ============================================================================= Copperton: Pit Boss Dana Rook
  {
    id: 'deep_pit', title: 'The Deepest Hole', giver: 'dana', tier: 'Intermediate', requires: ['copper'],
    offer: ['This pit is more than half a mile deep and over two miles across. You could stack two of the tallest buildings in the world in it and not see them from the rim.', 'Big numbers, big ore. Bring me fifteen copper and help me with the tonnage.'],
    accept: 'Copper’s in the orange-flecked rocks. Plenty down there.',
    steps: [
      { type: 'gather', item: 'ore_copper', count: 15, text: 'Mine 15 copper ore' },
      { type: 'deliver', npc: 'dana', item: 'ore_copper', count: 15, text: 'Bring the copper to Dana' },
      { type: 'learn', npc: 'dana', skills: ['m.bigops', 'm.place', 'm.multdiv'], count: 3, intro: 'Trucks, tons, thousands. Do the maths with me.', text: 'Help Dana add up the tonnage' },
    ],
    rewards: { coins: 300, items: { pick_iron: 1 }, xp: { mining: 1000 } },
  },
  // ============================================================================= Magna: Brinewife Odessa
  {
    id: 'shrimp_count', title: 'Counting Shrimp', giver: 'odessa', tier: 'Novice', requires: ['brine'],
    offer: ['The lake is saltier than the sea. Almost nothing lives in it. Almost. The brine shrimp do, and the birds come by the million to eat them.', 'Net me ten and tell me about them. The lake listens when you understand it.'],
    accept: 'Fish the salt water near Saltair.',
    steps: [
      { type: 'gather', item: 'brine_shrimp', count: 10, text: 'Net 10 brine shrimp in the Great Salt Lake' },
      { type: 'deliver', npc: 'odessa', item: 'brine_shrimp', count: 10, text: 'Bring the shrimp to Odessa' },
      { type: 'learn', npc: 'odessa', skills: ['s.life', 's.living', 'k.living', 's.life2'], count: 3, intro: 'What do living things need, even here? Tell the lake.', text: 'Tell Odessa about the lake’s living things' },
    ],
    rewards: { coins: 150, xp: { fishing: 500 } },
  },
  {
    id: 'saltair_dance', title: 'The Last Dance at Saltair', giver: 'odessa', tier: 'Novice', requires: ['shrimp_count'],
    offer: ['When I was a girl my mother danced at Saltair, the great pavilion out on the water. Moorish domes, a train out to the dance floor.', 'She lost her ticket in the sand there. Silly to hope. Look anyway?'],
    accept: 'Saltair is on the south shore, west of here.',
    steps: [
      { type: 'pickup', place: 'saltair_sand', item: 'saltair_ticket', label: 'Pick up the old ticket', text: 'Search the sand at Saltair' },
      { type: 'deliver', npc: 'odessa', item: 'saltair_ticket', count: 1, text: 'Bring the ticket to Odessa', say: ['Oh. Oh, look. “Admit one.”', 'Thank you, child. The lake gives things back, sometimes.'] },
    ],
    rewards: { coins: 120, xp: { foraging: 300 } },
  },
  // ============================================================================= Alta: Miner Josiah Bell
  {
    id: 'alta_silver', title: 'Silver in the Snow', giver: 'josiah', tier: 'Intermediate', requires: ['first_steps'],
    offer: ['Alta was a silver camp in the 1870s. Saloons, boarding houses, a few thousand souls at ten thousand feet.', 'The silver’s still in the hill. Dig me eight and I’ll show you how we used to do it.'],
    accept: 'Silver’s in the grey rocks up here. Mind your footing.',
    steps: [
      { type: 'gather', item: 'ore_silver', count: 8, text: 'Mine 8 silver ore near Alta (Mining 20)' },
      { type: 'deliver', npc: 'josiah', item: 'ore_silver', count: 8, text: 'Bring the silver to Josiah' },
    ],
    rewards: { coins: 300, xp: { mining: 900 } },
    young: { hide: true },   // Mining 20: not for K/1st yet (Age Rules)
  },
  {
    id: 'alta_snow', title: 'Snow That Moves', giver: 'josiah', tier: 'Novice', requires: ['first_steps'],
    offer: ['Avalanches. They wiped Alta out more than once. Whole streets, gone under snow in a minute.', 'Up here you live by knowing the snow. Let me teach you, and see if you can teach it back.'],
    accept: 'Sit by the stove.',
    steps: [
      { type: 'learn', npc: 'josiah', skills: ['s.weather', 's.forces', 'k.push', 's.climate'], count: 3, intro: 'Heavy snow, steep slopes, a push. What happens?', text: 'Learn about avalanches from Josiah' },
      { type: 'pickup', place: 'alta_slide', item: 'alta_lamp', label: 'Dig out the old lamp', text: 'Dig out a lamp from the old slide path' },
      { type: 'deliver', npc: 'josiah', item: 'alta_lamp', count: 1, text: 'Bring the lamp to Josiah', say: ['That’s an old one. Some miner lost that running. Hope he made it.'] },
    ],
    rewards: { coins: 160, xp: { vitality: 400 } },
    young: {
      offer: ['Snow can slide down mountains!', 'Let me tell you about snow.'],
      accept: 'Sit by the warm stove.',
      steps: [
        { type: 'learn', npc: 'josiah', skills: ['k.push', 'k.weather'], count: 2, intro: 'What happens when snow gets a push?', text: 'Learn about snow with Josiah' },
        { type: 'pickup', place: 'alta_slide', item: 'alta_lamp', label: 'Dig out the old lamp', text: 'Dig out the old lamp in the snow' },
        { type: 'deliver', npc: 'josiah', item: 'alta_lamp', count: 1, text: 'Bring the lamp to Josiah', say: ['You found it! Thank you!'] },
      ],
    },
  },
  {
    id: 'alta_cougar', title: 'Tracks by the Mine', giver: 'josiah', tier: 'Experienced', requires: ['alta_silver', 'alta_snow'],
    offer: ['Big cat tracks round the mine mouth, every morning. A cougar’s claimed my tunnel.', 'I’m not going in there with it. Are you?'],
    accept: 'They hunt the high forest at night.',
    steps: [
      { type: 'kill', creature: 'cougar', count: 1, text: 'Deal with the cougar near Alta' },
      { type: 'talk', npc: 'josiah', text: 'Tell Josiah the mine is safe', say: ['You did WHAT? Well. Back to work, then. Thank you.'] },
    ],
    rewards: { coins: 450, items: { sword_iron: 1 }, xp: { combat: 1500 } },
    young: { hide: true },   // fighting: not for K/1st (Age Rules)
  },
  // ============================================================================= Brighton: Lodgekeeper Nell
  {
    id: 'cocoa_run', title: 'Cocoa Weather', giver: 'nell', tier: 'Novice', requires: ['moose'],
    offer: ['Snowshoers coming in frozen tonight. I need a big fire going and berries for the cobbler.'],
    accept: 'Fir burns hot. Berry bushes are down the slope.',
    steps: [
      { type: 'gather', item: 'logs_fir', count: 6, text: 'Chop 6 fir logs' },
      { type: 'gather', item: 'berries', count: 8, text: 'Pick 8 serviceberries' },
      { type: 'craft', item: 'fire', count: 1, text: 'Light a fire by the lodge' },
      { type: 'talk', npc: 'nell', text: 'Tell Nell the fire’s going', say: ['Ahh. Warm hands, warm hearts. Cobbler’s on me.'] },
    ],
    rewards: { coins: 110, items: { scone: 3 }, xp: { firemaking: 400, foraging: 200 } },
  },
  {
    id: 'silver_lake', title: 'Silver Lake Survey', giver: 'nell', tier: 'Novice', requires: ['cocoa_run'],
    offer: ['Silver Lake’s just up the road: boardwalk, moose, little fish, wildflowers in July.', 'The rangers want a count of what lives there. Go look closely.'],
    accept: 'Walk the shore and study what you find.',
    steps: [
      { type: 'visit', place: 'silver_lake', r: 25, text: 'Walk to Silver Lake above Brighton' },
      { type: 'study', count: 3, text: 'Study 3 animals or plants (press Q)' },
      { type: 'talk', npc: 'nell', text: 'Report to Nell', say: ['Three new entries! The rangers will be thrilled. Have some cocoa.'] },
    ],
    rewards: { coins: 130, xp: { foraging: 400 } },
  },
  // ============================================================================= Park City: Silver Baron Thaddeus Kearns
  {
    id: 'baron_ring', title: 'A Ring Worthy of a Baron', giver: 'thaddeus', tier: 'Experienced', requires: ['silver_king'],
    offer: ['Park City silver made men rich! Rich, I say! And yet my finger is bare. BARE.', 'Smelt the silver, craft the ring, bring it to me. I pay handsomely for things that shine.'],
    accept: 'Silver ore, a furnace, then a workbench. Simple, for a person of talent.',
    steps: [
      { type: 'craft', item: 'ring_silver', count: 1, text: 'Craft a silver ring (Crafting 20)' },
      { type: 'deliver', npc: 'thaddeus', item: 'ring_silver', count: 1, text: 'Bring the ring to the Baron', say: ['Oh, it SPARKLES. Like me.'] },
    ],
    rewards: { coins: 600, xp: { crafting: 800, smithing: 400 } },
  },
  {
    id: 'baron_fortune', title: 'Counting the Fortune', giver: 'thaddeus', tier: 'Intermediate', requires: ['silver_king'],
    offer: ['My accountant quit. Said I “count with my feelings”. Ridiculous.', 'Help me tally the silver. Big numbers. Very big. Like my reputation.'],
    accept: 'Sit, sit. Mind the velvet.',
    steps: [
      { type: 'learn', npc: 'thaddeus', skills: ['m.bigops', 'm.money', 'm.place', 'm.decimals'], count: 4, intro: 'Thousands! Hundreds of thousands! Add them up!', text: 'Help the Baron count his fortune' },
    ],
    rewards: { coins: 260, xp: { vitality: 200 } },
  },
  // ============================================================================= Heber: Engineer Hattie
  {
    id: 'creeper_coal', title: 'Coal for the Creeper', giver: 'hattie', tier: 'Intermediate', requires: ['creeper'],
    offer: ['The Heber Creeper! Old steam train, slow as cold molasses up the canyon. That’s why they call it that. CHOO.', 'Her tender’s empty. Ten coal, please, and she’ll whistle for you.'],
    accept: 'Coal’s in the black-streaked rocks. Bring a good pick.',
    steps: [
      { type: 'gather', item: 'coal', count: 10, text: 'Mine 10 coal' },
      { type: 'deliver', npc: 'hattie', item: 'coal', count: 10, text: 'Bring the coal to Hattie', say: ['Chug-a-chug-a-THANK YOU!'] },
    ],
    rewards: { coins: 260, xp: { mining: 800 } },
  },
  {
    id: 'whistle_stop', title: 'Whistle Stop', giver: 'hattie', tier: 'Intermediate', requires: ['creeper_coal'],
    offer: ['Soldier Summit was a railroad town at the top of the pass. Engines stopped there to rest before the long way down.', 'There’s an old brass whistle up there somewhere. My Creeper deserves a proper voice!'],
    accept: 'South and east, up Spanish Fork Canyon, past Thistle. Bandits like the ruins.',
    steps: [
      { type: 'pickup', place: 'soldier_depot', item: 'creeper_whistle', label: 'Take the brass whistle', text: 'Find the brass whistle at Soldier Summit' },
      { type: 'deliver', npc: 'hattie', item: 'creeper_whistle', count: 1, text: 'Bring the whistle to Hattie in Heber', say: ['Listen to her! WHOOOOO! Best sound in the world.'] },
      { type: 'learn', npc: 'hattie', skills: ['s.forces', 's.energy', 'k.push'], count: 3, intro: 'Steam pushes, wheels turn. How does a train go?', text: 'Help Hattie explain how a steam train moves' },
    ],
    rewards: { coins: 300, xp: { vitality: 500 } },
  },
  // ============================================================================= Sundance: Orrin the Hermit (a riddle on the side of the main story)
  {
    id: 'orrin_riddles', title: 'The Hermit’s Riddles', giver: 'orrin', tier: 'Novice', requires: ['first_steps'],
    offer: ['Water remembers. Stone remembers. Do you?', 'Read the old words with me. Answer well, and I will tell you a secret of the mountain.'],
    accept: 'Listen closely. The answer is always in the words.',
    steps: [
      { type: 'learn', npc: 'orrin', skills: ['r.comp', 'r.comp2', 'r.vocab'], count: 3, intro: 'Read, and think, and find the answer hidden in the words.', text: 'Answer Orrin’s riddles' },
      { type: 'visit', place: 'timp_summit', r: 30, text: 'Climb Timpanogos, where Orrin says the secret is' },
    ],
    rewards: { coins: 200, xp: { vitality: 700 } },
    young: { hide: true },   // reading riddles: not for K/1st yet (Age Rules)
  },
  // ============================================================================= Kamas: Bigfoot Hunter Bertie (the Bigfoot boss)
  {
    id: 'bf_tracks', title: 'Big Feet', giver: 'bertie', tier: 'Intermediate', requires: ['first_steps'],
    offer: [
      'You! You look like somebody who believes in things. Do you believe in BIGFOOT?',
      'Every summer, folks up the Mirror Lake road see something tall and hairy step back into the trees. Every summer, the town laughs.',
      'I found three fresh footprints east of town, up toward the Uintas. Pour plaster in them for me? Proof, friend. Proof!',
    ],
    accept: 'East of Kamas, in the forest toward the mountains. Look for prints longer than your arm.',
    steps: [
      { type: 'pickup', place: 'bf_track1', item: 'bf_cast', label: 'Make a plaster cast of the footprint', text: 'Cast the first giant footprint (east of Kamas)' },
      { type: 'pickup', place: 'bf_track2', item: 'bf_cast', label: 'Make a plaster cast of the footprint', text: 'Cast the second footprint' },
      { type: 'pickup', place: 'bf_track3', item: 'bf_cast', label: 'Make a plaster cast of the footprint', text: 'Cast the third footprint' },
      { type: 'deliver', npc: 'bertie', item: 'bf_cast', count: 3, text: 'Bring the 3 casts to Bertie in Kamas', say: ['Look at the SIZE of them! Toes like potatoes!', 'Now let’s measure them properly, so nobody can say I made it up.'] },
      { type: 'learn', npc: 'bertie', skills: ['m.measure', 'm.multdiv', 'm.ratio', 'k.compare'], count: 3, intro: 'His foot, your foot, a ruler. How much bigger is he?', text: 'Measure the footprints with Bertie' },
    ],
    rewards: { coins: 180, xp: { foraging: 500 } },
    young: {
      offer: ['Do you believe in Bigfoot?', 'I found his giant footprints!'],
      accept: 'They’re in the forest. Look for big feet!',
      steps: [
        { type: 'pickup', place: 'bf_track1', item: 'bf_cast', label: 'Make a cast of the footprint', text: 'Find the first giant footprint' },
        { type: 'pickup', place: 'bf_track2', item: 'bf_cast', label: 'Make a cast of the footprint', text: 'Find the second giant footprint' },
        { type: 'deliver', npc: 'bertie', item: 'bf_cast', count: 2, text: 'Bring the footprints to Bertie', say: ['Look how BIG they are!', 'Toes like potatoes!'] },
      ],
    },
  },
  {
    id: 'bf_bait', title: 'A Snack for a Giant', giver: 'bertie', tier: 'Intermediate', requires: ['bf_tracks'],
    offer: [
      'The prints all head to one clearing. I think that’s where he eats. And what does a giant forest fellow eat? Berries and apples, I’d bet my boots.',
      'Leave him a snack, then look around for a bit of fur. Something we can SHOW people.',
    ],
    accept: 'Serviceberries grow on the bushes; apples on the orchard trees down the valleys. Then head for the clearing.',
    steps: [
      { type: 'gather', item: 'berries', count: 10, text: 'Pick 10 serviceberries for the bait' },
      { type: 'gather', item: 'apple', count: 3, text: 'Pick 3 apples' },
      { type: 'visit', place: 'bf_clearing', r: 14, text: 'Leave the snack at the clearing in the Uinta forest' },
      { type: 'pickup', place: 'bf_clearing', item: 'bf_fur', label: 'Pick up the tuft of fur', text: 'Find what he left behind' },
      { type: 'deliver', npc: 'bertie', item: 'bf_fur', count: 1, text: 'Bring the fur to Bertie', say: [
        'Reddish-brown. Coarse. Smells like wet dog and pine needles. Friend, this is REAL.',
        'Now listen close, because if he comes out, he will test you. I’ve watched him from the rocks for years. Here’s how he fights.',
        'If he raises one arm back, he’s going to SWIPE. Get out of the red, or roll away. Press X to roll: you can’t be hurt mid-roll!',
        'If he crouches with both arms up, he’s going to POUND the ground. Shockwaves roll out. JUMP over them with Space!',
        'If he paws the ground and a red lane points at you, he’s going to CHARGE. Get a tree or one of his boulders between you. If he runs into it, he’s dazed. Hit him then! Double damage!',
        'And bring food. Eat from your pack when you’re hurt.',
      ] },
    ],
    rewards: { coins: 220, items: { bread: 4, cooked_meat: 4 }, xp: { foraging: 500 } },
  },
  {
    id: 'bf_face', title: 'The Giant of the Uintas', giver: 'bertie', tier: 'Experienced', requires: ['bf_bait'],
    offer: [
      'He’s been coming down closer to town. Knocking over fences, scaring the horses. I don’t think he’s mean, friend. I think he’s grumpy, and big, and nobody’s ever stood up to him.',
      'Go to his clearing deep in the forest. Stand your ground. Show him you’re brave, not cruel, and maybe he’ll leave the town alone.',
      'Remember: swipe, roll. Pound, jump. Charge, hide behind a tree. Dazed, HIT HIM!',
    ],
    accept: 'His clearing is deep in the forest toward the Uintas, past where we left the snack. Good luck, friend. I’ll be right here. Hiding.',
    steps: [
      { type: 'kill', creature: 'bigfoot', count: 1, spawn: 'bf_lair', tag: 'bigfoot', text: 'Stand up to Bigfoot in his clearing' },
      { type: 'talk', npc: 'bertie', text: 'Tell Bertie what happened', say: [
        'He SAT DOWN? He bowed his head and WALKED AWAY?',
        'Then he respects you, friend. There’s nothing in the world better than the respect of a giant.',
        'Here. He left this on the fence post last night. I think it was meant for you.',
        'And if you ever want to test yourself again, knock on the big stump in his clearing. I bet he’ll come. And I bet he’ll be ready.',
      ] },
    ],
    rewards: { coins: 600, items: { bf_braid: 1 }, flags: { title: 'Friend of Bigfoot' }, xp: { combat: 2500, vitality: 1200 }, unlock: 'Title: Friend of Bigfoot · Rematches at his stump' },
    young: { hide: true },   // fighting: not for K/1st (Age Rules)
  },
];

export const TOWN_PLACES = {
  lehi_mills: { kind: 'll', lat: 40.3916, lon: -111.8510, r: 12 },
  tcave: { kind: 'll', lat: 40.4432, lon: -111.7103, r: 14 },
  forest_city_camp: { kind: 'town', name: 'Forest City', offset: [6, -5] },
  geneva_site: { kind: 'town', name: 'Vineyard', offset: [14, 22] },
  escalante_camp: { kind: 'll', lat: 40.0855, lon: -111.6040, r: 14 },
  camp_floyd: { kind: 'town', name: 'Fairfield', offset: [-16, 10] },
  fairfield_cache: { kind: 'town', name: 'Fairfield', offset: [12, -14] },
  mercur_assay: { kind: 'town', name: 'Mercur', offset: [-6, 6] },
  murray_stack: { kind: 'town', name: 'Murray', offset: [24, 10] },
  alta_slide: { kind: 'town', name: 'Alta', offset: [16, -14] },
  soldier_depot: { kind: 'town', name: 'Soldier Summit', offset: [5, 5] },
  saltair_sand: { kind: 'saltair', offset: [-10, 12] },
  silver_lake: { kind: 'll', lat: 40.6036, lon: -111.5853, r: 25 },
  cyrus_easel: { kind: 'town', name: 'Springville', offset: [8, -6] },
  town_draper: { kind: 'town', name: 'Draper', offset: [0, 0] },
  town_sandy: { kind: 'town', name: 'Sandy', offset: [0, 0] },
  // Bigfoot country: the forest east of Kamas, toward the High Uintas
  bf_track1: { kind: 'll', lat: 40.6560, lon: -111.2150, r: 10 },
  bf_track2: { kind: 'll', lat: 40.6300, lon: -111.1880, r: 10 },
  bf_track3: { kind: 'll', lat: 40.6700, lon: -111.1680, r: 10 },
  bf_clearing: { kind: 'll', lat: 40.6450, lon: -111.1450, r: 14 },
  bf_lair: { kind: 'll', lat: 40.6600, lon: -111.1050, r: 18 },
};
