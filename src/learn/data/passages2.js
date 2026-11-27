// Deeper passages for independent readers and teens (grades 4-8). Each one belongs to the same Lore Stone as the
// younger passage named in `for`, so an older child reading that stone gets this version instead.
// Question types add: infer (6.R.5), theme (5.R.6), structure (7.R.10), purpose (7.R.11), evidence (8.R.5).
export const PASSAGES2 = [
  {
    id: 'bonneville-deep', for: 'bonneville', title: 'Reading the Benches', kind: 'info', g: 4.5, subject: 'science',
    text: `Drive along the foot of the Wasatch Mountains and you will notice flat shelves cut into the slopes, as level as a tabletop. Geologists call them benches, and they are the ghost shorelines of Lake Bonneville.

During the last ice age, a cooler and wetter climate filled the Great Basin with water. By about 18,000 years ago, Lake Bonneville had grown to roughly the size of Lake Michigan and nearly 1,000 feet deep. Waves lapping against the mountains for centuries carved the benches, the same way waves shape a beach today.

Then, at its highest level about 18,000 years ago, the lake broke through a natural dam of rock and gravel at Red Rock Pass in Idaho. In a matter of weeks, a flood greater than any river on Earth today poured north into the Snake River. The lake dropped more than 300 feet. As the climate warmed and dried, it kept shrinking.

The Great Salt Lake, Utah Lake and Sevier Lake are what remain. Each year the snow that feeds them helps decide how large they will be.`,
    qs: [
      { t: 'detail', q: 'What carved the flat benches on the mountains?', a: 'Waves from Lake Bonneville over many centuries', w: ['Glaciers sliding down the canyons', 'Pioneers building roads', 'Earthquakes on the Wasatch Fault'] },
      { t: 'cause', q: 'What caused the lake to drop more than 300 feet so quickly?', a: 'It broke through a natural dam at Red Rock Pass', w: ['A long drought that lasted one summer', 'People drained it for farms', 'An earthquake split the valley'] },
      { t: 'infer', q: 'Based on the passage, why might the lake have formed during an ice age instead of today?', a: 'The cooler, wetter climate added more water than evaporated', w: ['Ice ages have no evaporation at all', 'Rivers flowed backward in the ice age', 'The mountains were taller then'], ev: [] },
      { t: 'structure', q: 'How is this passage mainly organized?', a: 'In time order, from the lake forming to what remains today', w: ['As a list of opinions', 'As a comparison of two different lakes in other states', 'Problem and solution'], ev: [] },
    ],
  },
  {
    id: 'june-deep', for: 'june-sucker', title: 'The Comeback Fish', kind: 'info', g: 5.2, subject: 'science',
    text: `For thousands of years, the June sucker lived in only one place on Earth: Utah Lake. Every June the fish swam up the Provo River to spawn, so many of them that people once caught them by the wagonload.

By the 1980s, fewer than 1,000 adults remained. Dams and canals had changed the river, carp introduced from Europe had muddied the water and eaten the plants young fish hid in, and most young suckers were eaten before they could grow. In 1986 the June sucker was listed as endangered.

Instead of giving up, scientists, farmers, cities and the Ute Indian Tribe worked together. Hatcheries raised young fish until they were big enough to survive. Crews removed millions of pounds of carp. Engineers rebuilt the mouth of the Provo River into a winding delta with shallow, plant-filled water where baby fish can hide.

In 2021 the June sucker was "downlisted" from endangered to threatened, a rare success made possible by the recovery work. The job is not finished, but the fish that almost disappeared is coming back.`,
    qs: [
      { t: 'main', q: 'What is the central idea of this passage?', a: 'Many groups working together helped an endangered fish recover', w: ['Carp are the best fish in Utah Lake', 'Utah Lake is too dirty for any fish', 'Hatcheries are the only way to save a species'], ev: [] },
      { t: 'cause', q: 'Which was NOT a reason the June sucker declined?', a: 'Too many June suckers were raised in hatcheries', w: ['Carp muddied the water', 'Dams and canals changed the river', 'Young fish were eaten before they could grow'] },
      { t: 'infer', q: 'Why did engineers build shallow, plant-filled water at the river mouth?', a: 'So young fish could hide and survive', w: ['So boats could reach the lake faster', 'To make the water saltier', 'To give carp more room'] },
      { t: 'vocab', q: 'In the passage, "downlisted" most nearly means...', a: 'Moved to a less serious level of danger', w: ['Removed from the lake', 'Made extinct', 'Listed as a food fish'] },
    ],
  },
  {
    id: 'thistle-deep', for: 'thistle', title: 'Ninety Days in Spanish Fork Canyon', kind: 'info', g: 6.0, subject: 'science',
    text: `In the spring of 1983, Utah had one of its wettest years on record. Deep snow melted fast, and water soaked into a hillside above the railroad town of Thistle in Spanish Fork Canyon.

On April 14, the ground began to move. The hillside was creeping only inches a day at first, but it did not stop. Within days, a mass of earth almost a mile long slid down and filled the canyon floor, forming a dam more than 200 feet high. The Spanish Fork River backed up behind it, and the town of Thistle disappeared under a growing lake.

Workers raced to protect the towns downstream. If the natural dam failed all at once, a wall of water could rush through Spanish Fork. Crews drilled a tunnel through the mountain to drain the lake slowly and safely. The railroad, which carried coal across the state, was closed for about three months while a new tunnel was bored.

The Thistle landslide became the most expensive landslide in United States history. Today drivers on Highway 6 still pass the scar of the slide and the ruins of a town that a rainy spring erased.`,
    qs: [
      { t: 'cause', q: 'What started the Thistle landslide?', a: 'Melting snow soaked the hillside with water', w: ['A volcano erupted nearby', 'The railroad shook the ground loose', 'Miners dug under the hill'] },
      { t: 'infer', q: 'Why were workers so worried about the natural dam?', a: 'If it burst suddenly, a flood could hit the towns downstream', w: ['It blocked the view of the canyon', 'It made the river too warm', 'It stopped tourists from visiting Thistle'] },
      { t: 'purpose', q: 'Why does the author mention that the railroad carried coal across the state?', a: 'To show the slide affected people far beyond Thistle', w: ['To explain how landslides start', 'To argue that trains cause landslides', 'To describe the color of the hillside'], ev: [] },
      { t: 'evidence', q: 'Which detail best supports the idea that the slide was enormous?', a: 'A mass almost a mile long formed a dam more than 200 feet high', w: ['The ground moved only inches a day at first', 'Drivers still pass the scar on Highway 6', 'It happened in the spring of 1983'] },
    ],
  },
  {
    id: 'aspens-deep', for: 'aspens', title: 'Pando', kind: 'info', g: 6.5, subject: 'science',
    text: `In south-central Utah, near Fish Lake, stands a grove of about 47,000 quaking aspens. Walk through it and you would think you were looking at a forest of separate trees. You would be wrong. Every trunk in the grove shares a single root system and identical DNA. Scientists consider it one living organism, and they named it Pando, Latin for "I spread."

Aspens often reproduce by sending up new shoots, called suckers, from their roots. Each sucker becomes a trunk, but the roots underground stay connected. Pando covers about 106 acres and may weigh more than 13 million pounds, which would make it among the heaviest living things on Earth.

Yet Pando is in trouble. Older trunks are dying, and few young ones survive to replace them. The main reason is browsing: deer and cattle eat the tender new shoots before they can grow. Where researchers have built fences to keep animals out, young aspens are thriving.

Pando's story shows that even a giant can depend on its smallest parts. A forest that has lived for thousands of years can still be lost one shoot at a time.`,
    qs: [
      { t: 'detail', q: 'Why do scientists consider Pando a single organism?', a: 'All its trunks share one root system and identical DNA', w: ['All the trees are exactly the same height', 'It grows inside one fence', 'It was planted by one person'] },
      { t: 'infer', q: 'What can you infer from the fact that fenced areas are thriving?', a: 'Animals eating young shoots are a major cause of Pando’s decline', w: ['Fences add nutrients to the soil', 'Aspens grow better in the shade of fences', 'Deer help aspens grow'] },
      { t: 'theme', q: 'What idea does the last paragraph express?', a: 'Large systems depend on their small, vulnerable parts', w: ['Old forests cannot be saved', 'Big things never need protection', 'Fences are bad for nature'], ev: [] },
      { t: 'vocab', q: 'In this passage, "browsing" means...', a: 'Animals eating leaves and shoots', w: ['Looking through a website', 'Shopping slowly', 'Trees growing taller'] },
    ],
  },
  {
    id: 'spike-deep', for: 'golden-spike', title: 'Two Railroads, One Spike', kind: 'info', g: 5.0, subject: 'social',
    text: `In 1862, during the Civil War, Congress passed the Pacific Railway Act. Two companies would race to build a railroad across the continent. The Union Pacific would lay track west from Nebraska, and the Central Pacific would build east from Sacramento, California. Each company was paid in land and money for every mile it built, so both had a reason to hurry.

The work was brutal. The Central Pacific had to blast tunnels through the granite of the Sierra Nevada, and thousands of Chinese immigrants did much of that dangerous work for lower pay than white workers. The Union Pacific relied heavily on Irish immigrants and Civil War veterans crossing the plains.

On May 10, 1869, the two lines met at Promontory Summit, Utah. Leland Stanford swung a silver hammer at a ceremonial golden spike. A trip from New York to San Francisco that had taken months by wagon or ship now took about a week.

The railroad tied the nation together, carried Utah's ore to distant markets and brought new settlers west. It also sped the loss of land and buffalo herds that Native nations depended on.`,
    qs: [
      { t: 'cause', q: 'Why did both companies have a reason to build quickly?', a: 'They were paid in land and money for every mile', w: ['The Civil War required them to finish in a year', 'Workers refused to work slowly', 'The golden spike had already been made'] },
      { t: 'detail', q: 'Who did much of the dangerous tunnel work in the Sierra Nevada?', a: 'Chinese immigrants', w: ['Civil War generals', 'Mormon pioneers', 'Spanish explorers'] },
      { t: 'purpose', q: 'Why does the author include the last sentence?', a: 'To show the railroad had costs as well as benefits', w: ['To prove the railroad was a failure', 'To describe how buffalo were shipped', 'To praise Leland Stanford'], ev: [] },
      { t: 'main', q: 'Which best states the central idea?', a: 'The transcontinental railroad, built through hard and unequal labor, transformed the country', w: ['Leland Stanford invented the railroad', 'Utah built the railroad by itself', 'The railroad was finished before the Civil War'], ev: [] },
    ],
  },
  {
    id: 'ute-deep', for: 'ute', title: 'The People of the Mountains', kind: 'info', g: 5.8, subject: 'social',
    text: `Long before Utah had its name, the Núuchi-u, or Ute people, lived across a huge territory that stretched over much of present-day Utah and Colorado. Different Ute bands moved with the seasons: fishing at Utah Lake in spring, gathering berries and hunting deer in the mountains in summer, and wintering in sheltered valleys.

After the Spanish brought horses to North America, the Utes became some of the most skilled riders in the West. Horses let them travel farther, trade more widely and hunt buffalo on the plains.

When settlers arrived in the 1840s and 1850s, they built farms on the same river bottoms where the Utes fished and camped. Competition for land and food led to hunger and to conflicts like the Walker War and the Black Hawk War. In the 1860s the federal government moved most Utes to the Uintah Valley, a reservation far from their traditional homelands.

Today the Ute Indian Tribe of the Uintah and Ouray Reservation is a sovereign nation with its own government, and the Ute language and culture continue. The state of Utah carries the name of a people who are still here.`,
    qs: [
      { t: 'detail', q: 'How did horses change life for the Utes?', a: 'They could travel farther, trade more and hunt buffalo', w: ['They stopped hunting completely', 'They stayed in one village all year', 'They began farming wheat'] },
      { t: 'cause', q: 'According to the passage, what led to conflicts between settlers and Utes?', a: 'Competition for the same land and food', w: ['Disagreements about horses only', 'The Utes wanted to move to Colorado', 'Settlers refused to trade at all'] },
      { t: 'infer', q: 'What does the last sentence suggest?', a: 'The Ute people are a living part of Utah, not just its history', w: ['The Utes no longer exist', 'The state was named by accident', 'Utah should change its name'], ev: [] },
      { t: 'structure', q: 'How does the author organize the passage?', a: 'Chronologically, from early life to the present day', w: ['By comparing Utes to Navajos', 'As a set of instructions', 'From the present back to the past'], ev: [] },
    ],
  },
  {
    id: 'beehive-deep', for: 'beehive', title: 'Deseret', kind: 'info', g: 6.8, subject: 'social',
    text: `When Mormon pioneers arrived in 1847, they proposed a vast new state called Deseret, a word from the Book of Mormon meaning "honeybee." The proposed state would have stretched from the Rocky Mountains to southern California. Congress rejected the plan. In 1850 it created the much smaller Utah Territory, named not after the honeybee but after the Ute people.

Still, the beehive stuck. To the settlers it stood for cooperation: in a dry land, survival depended on everyone digging irrigation ditches, sharing water and working toward a common goal. Leaders even created a Deseret alphabet and a Deseret News, which is still published today.

When Utah finally became a state in 1896, the beehive went onto the state seal with the single word "Industry." Today it appears on the state flag, highway signs and the capitol building.

Symbols can carry different meanings for different people. For many, the beehive celebrates hard work and community. For others, it is a reminder of who shaped Utah's early government and whose voices were left out. Understanding a symbol means asking what it meant to the people who chose it, and what it means to the people who live with it now.`,
    qs: [
      { t: 'detail', q: 'What does the word "Deseret" mean?', a: 'Honeybee', w: ['Desert', 'Mountain', 'Ute'] },
      { t: 'cause', q: 'Why did the beehive matter to early settlers?', a: 'Survival in a dry land depended on cooperation', w: ['Honey was their main food', 'Bees were their only livestock', 'Congress required it'] },
      { t: 'purpose', q: 'What is the author’s purpose in the last paragraph?', a: 'To encourage readers to consider different perspectives on a symbol', w: ['To argue the beehive should be removed', 'To explain how bees make honey', 'To list every place the beehive appears'], ev: [] },
      { t: 'infer', q: 'Congress named the territory after the Ute people instead of Deseret. What can you infer?', a: 'Congress did not accept the settlers’ plan as proposed', w: ['The settlers voted for the name Utah', 'The Ute people asked for statehood', 'Deseret was already taken by another state'] },
    ],
  },
  {
    id: 'canyons-deep', for: 'canyons', title: 'Time Written in Stone', kind: 'info', g: 7.4, subject: 'science',
    text: `Stand at the rim of a canyon in southern Utah and you are looking at hundreds of millions of years stacked like pages in a book. Each layer of rock records an ancient environment.

The red Navajo Sandstone that forms the cliffs of Zion began as an enormous field of sand dunes, larger than the Sahara. Geologists know this because the rock contains cross-bedding: thin, slanted lines that formed as wind piled sand on the downwind side of dunes. Below it, other layers hold ripple marks and fossils of shellfish, evidence of shallow seas and tidal flats.

How did these layers end up exposed in deep canyons? About 20 million years ago, the whole Colorado Plateau began to rise. As the land lifted, rivers like the Virgin and the Colorado cut downward. Faster uplift meant steeper rivers, and steeper rivers carved faster.

Geologists read these layers using a few simple principles. In undisturbed rock, lower layers are older than the layers above them. A layer that cuts across others must be younger than the layers it cuts. With those rules, a canyon wall becomes a timeline, and a hike to the river becomes a walk back through Earth's history.`,
    qs: [
      { t: 'evidence', q: 'Which evidence shows that Navajo Sandstone was once sand dunes?', a: 'Cross-bedding: thin slanted lines formed by wind-blown sand', w: ['Its bright red color', 'It forms the cliffs of Zion', 'It sits above other layers'] },
      { t: 'cause', q: 'According to the passage, why were the canyons carved so deep?', a: 'The Colorado Plateau rose, so rivers cut downward faster', w: ['Glaciers scraped them out', 'Earthquakes split the rock open', 'People mined them'] },
      { t: 'structure', q: 'Why does the author compare rock layers to pages in a book?', a: 'To show the layers can be read in order to learn about the past', w: ['Because the rocks contain written words', 'To explain how paper is made from rock', 'Because books are made in Zion'], ev: [] },
      { t: 'infer', q: 'A layer of volcanic rock cuts through three sandstone layers. Using the passage, what do you know?', a: 'The volcanic rock is younger than all three layers', w: ['It is older than all three layers', 'It is the same age as the top layer', 'Nothing can be known about its age'], ev: [] },
    ],
  },
  {
    id: 'wren-deep', for: 'wren-climb', title: 'The Summit Register', kind: 'story', g: 6.0, subject: 'reading',
    text: `Wren had been planning the climb for a month, and now, three hundred feet below the summit of Timpanogos, her legs had stopped listening to her. Her cousin Eli was already at the top. She could hear him whooping into the wind.

"Take your time," her grandfather said, settling onto a rock as though he had all day. He had climbed this mountain forty times. He did not seem to care whether he climbed it forty-one.

"Eli didn't take his time," Wren muttered.

"Eli didn't stop to watch the mountain goats either," Grandpa said. "Or notice the snowfield shaped like a horse."

Wren looked back down the trail. She had noticed the horse. She had named it Pickles.

When she finally reached the summit, Eli was asleep against the metal box that held the summit register, a notebook where climbers signed their names. Wren opened it. Pages and pages of names, and next to some of them, short notes. "Made it on my 70th birthday." "First climb after surgery." "For Mom."

She picked up the pencil, thought for a long moment, and wrote her name. Next to it she wrote: "Saw Pickles."`,
    qs: [
      { t: 'feel', q: 'How does Wren feel about Eli at the beginning?', a: 'Frustrated that he is faster than she is', w: ['Proud that he waited for her', 'Worried that he is lost', 'Bored by him'] },
      { t: 'infer', q: 'What does Grandpa suggest when he mentions the goats and the horse-shaped snowfield?', a: 'Going slowly let Wren notice things Eli missed', w: ['Eli should have climbed slower to win', 'Wren should stop looking at animals', 'The mountain is too dangerous'] },
      { t: 'theme', q: 'Which best states the theme of the story?', a: 'The journey can matter as much as reaching the goal', w: ['Always try to finish first', 'Mountains are too hard for kids', 'Never climb without a map'], ev: [] },
      { t: 'evidence', q: 'Which detail best shows that each climber’s journey is personal?', a: 'The notes in the register like "First climb after surgery"', w: ['Eli was asleep against the box', 'Grandpa had climbed forty times', 'The summit was three hundred feet above Wren'] },
    ],
  },
  {
    id: 'nell-deep', for: 'nell-moose', title: 'The Right Distance', kind: 'story', g: 7.0, subject: 'reading',
    text: `The moose stepped out of the willows forty feet ahead of them, and every rule Nell had ever read went quiet in her head.

It was a cow, a female, taller at the shoulder than Nell's father, and behind her a calf no bigger than a pony wobbled into the trail. The cow's ears flattened. The hair along her back rose.

"Back up," her father said. His voice was low and very calm, which was how Nell knew he was scared. "Slowly. Don't run."

Nell's phone was already in her hand. The calf was so close, so unbelievably awkward on its stilt legs, that her thumb found the camera on its own.

"Nell."

She lowered the phone.

They backed down the trail one step at a time until the willows closed between them and the moose. Only then did her father let out a breath that seemed to last a full minute.

That night Nell looked at the one blurry picture she had taken. It wasn't a good photo. But she kept staring at the flattened ears, the raised hair, and thought about how close she had come to trading a picture for something far more expensive. She didn't delete it. She wanted to remember what the right distance looked like.`,
    qs: [
      { t: 'infer', q: 'How does Nell know her father is scared?', a: 'His voice becomes unusually low and calm', w: ['He starts running', 'He shouts at the moose', 'He takes out his own phone'] },
      { t: 'evidence', q: 'Which detail warns that the cow moose was ready to charge?', a: 'Her ears flattened and the hair along her back rose', w: ['She stepped out of the willows', 'Her calf wobbled onto the trail', 'She was taller than Nell’s father'] },
      { t: 'purpose', q: 'What does "trading a picture for something far more expensive" mean?', a: 'Risking getting hurt just to take a photo', w: ['Paying too much for a new phone', 'Selling the photo for money', 'Buying a better camera'], ev: [] },
      { t: 'theme', q: 'What lesson does Nell learn?', a: 'Respecting wildlife means keeping a safe distance, even when you are curious', w: ['Always take photos of wild animals', 'Moose are friendly if you stay calm', 'Phones should never be taken hiking'], ev: [] },
    ],
  },
];
