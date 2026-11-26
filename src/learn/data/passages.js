// Reading passages (original text). kind: 'info' (RI) | 'story' (RL). g = reading grade.
// Question types: detail (who/what/where/when), why, feel, main, order, evidence, cause, trait, vocab
// q: { t, q, a: correct answer, w: [wrong answers] }
// place: a world location where this passage turns up as a Lore Stone / History Marker
export const PASSAGES = [
  {
    id: 'beehive', title: 'The Beehive State', kind: 'info', g: 2.0, subject: 'social', place: 'Salt Lake City',
    text: `Utah has a nickname. It is called the Beehive State. A beehive is a home where many bees live and work together. Each bee has a job. Some bees gather food, and some bees build the hive.

The pioneers who settled Utah liked this idea. They wanted people to work hard and help each other, just like bees. That is why Utah's motto is one word: "Industry." Industry means working hard.

Today you can see beehives all over Utah. There is a beehive on the state flag. Even some highway signs are shaped like a beehive. The honeybee is the state insect.`,
    qs: [
      { t: 'detail', q: 'What is Utah’s nickname?', a: 'The Beehive State', w: ['The Honey State', 'The Mountain State', 'The Lake State'] },
      { t: 'vocab', q: 'In this passage, what does "industry" mean?', a: 'Working hard', w: ['Making honey', 'Building roads', 'Flying fast'] },
      { t: 'why', q: 'Why did the pioneers like the beehive idea?', a: 'They wanted people to work hard and help each other', w: ['They liked to eat honey', 'Bees lived in every house', 'Beehives are easy to draw'] },
      { t: 'main', q: 'What is this passage mostly about?', a: 'Why the beehive is a symbol of Utah', w: ['How bees make honey', 'Utah’s highways', 'How to build a beehive'] },
    ],
  },
  {
    id: 'wren-climb', title: 'Wren’s First Climb', kind: 'story', g: 2.0, subject: 'reading', place: 'Provo',
    text: `When Wren was eight, she wanted to see the whole valley. Her grandpa pointed to the mountain. "Climb to the big rock," he said, "and you will see everything."

The trail was steep. Wren's legs got tired, and the wind pushed at her hat. She almost turned back. Then she remembered her grandpa's smile. She took a deep breath and kept going, one step at a time.

At last she reached the big rock. Below her, Utah Lake shined like a silver plate. The towns looked as small as toys. Wren laughed out loud. She was tired, but she was proud.`,
    qs: [
      { t: 'detail', q: 'Where did Grandpa tell Wren to climb to?', a: 'The big rock', w: ['The lake', 'The tall tree', 'The town'] },
      { t: 'feel', q: 'How did Wren feel at the end?', a: 'Proud', w: ['Angry', 'Bored', 'Afraid'] },
      { t: 'why', q: 'Why did Wren keep going when she wanted to turn back?', a: 'She remembered her grandpa’s smile', w: ['The wind pushed her up', 'Her hat blew away', 'She saw a deer'] },
      { t: 'order', q: 'What happened FIRST?', a: 'Grandpa pointed to the mountain', w: ['Wren laughed out loud', 'Wren reached the big rock', 'Wren saw Utah Lake'] },
      { t: 'vocab', q: '"Utah Lake shined like a silver plate." This compares the lake to a plate because both are...', a: 'Shiny', w: ['Round and hot', 'Made of metal', 'Full of food'] },
    ],
  },
  {
    id: 'bonneville', title: 'The Giant Lake of Long Ago', kind: 'info', g: 2.5, subject: 'science', place: 'Provo',
    text: `About fifteen thousand years ago, a giant lake covered much of Utah. Scientists call it Lake Bonneville. It was so deep that the water came high up the sides of the mountains.

Waves splashed against the mountains for a very long time. Slowly, the waves wore the rock into flat shelves. You can still see these flat shelves, called benches, high on the Wasatch Mountains today. They are the old shores of Lake Bonneville.

Then the water broke through a low spot in the north and rushed away in a huge flood. Over time, most of the lake dried up. The Great Salt Lake is what is left of it.`,
    qs: [
      { t: 'detail', q: 'What was the giant lake called?', a: 'Lake Bonneville', w: ['Utah Lake', 'Lake Wasatch', 'Bear Lake'] },
      { t: 'cause', q: 'What made the flat benches on the mountains?', a: 'Waves wearing away the rock', w: ['People digging roads', 'Snow falling', 'A big earthquake'] },
      { t: 'detail', q: 'What lake is left over from Lake Bonneville?', a: 'The Great Salt Lake', w: ['Lake Powell', 'Bear Lake', 'Strawberry Reservoir'] },
      { t: 'main', q: 'What is the main idea?', a: 'A giant lake once covered Utah and left clues behind', w: ['Waves are fun to watch', 'Floods happen every year', 'Mountains are made of salt'] },
    ],
  },
  {
    id: 'june-sucker', title: 'A Fish Found Nowhere Else', kind: 'info', g: 2.3, subject: 'science', place: 'Vineyard',
    text: `The June sucker is a fish that lives in only one place in the whole world: Utah Lake. It has a big lip that it uses to eat tiny plants and animals in the water.

Every year, the June sucker swims up the Provo River to lay its eggs. It got its name because this trip happens in June.

Long ago there were many June suckers. Then their numbers dropped. The river changed, and other fish ate their babies. People worked hard to help. They raised young fish in safe ponds and fixed parts of the river. Today there are many more June suckers than there were before.`,
    qs: [
      { t: 'detail', q: 'Where does the June sucker live?', a: 'Only in Utah Lake', w: ['In every ocean', 'In the Great Salt Lake', 'In all of Utah’s rivers'] },
      { t: 'why', q: 'Why is it called the June sucker?', a: 'It swims up the river to lay eggs in June', w: ['It was found by a girl named June', 'It sucks on rocks', 'It only eats in June'] },
      { t: 'cause', q: 'What is one reason the June suckers almost disappeared?', a: 'Other fish ate their babies', w: ['People ate too many', 'The lake froze', 'They swam away to the ocean'] },
      { t: 'evidence', q: 'Which sentence shows people helped the fish?', a: 'They raised young fish in safe ponds', w: ['It has a big lip', 'Long ago there were many June suckers', 'It got its name in June'] },
    ],
  },
  {
    id: 'marta-pail', title: 'Marta’s Choice', kind: 'story', g: 2.3, subject: 'reading', place: 'Vineyard',
    text: `Marta's line pulled hard. She reeled and reeled until a fish flopped into the boat. It had a big, funny lip.

"A June sucker!" said Marta. Her little brother clapped. "Let's cook it for supper!"

Marta looked at the fish for a long time. She knew how rare they were. "No," she said softly. "This one has babies to make." She filled a pail with lake water and set the fish inside.

They rowed to the shore by the river. Marta tipped the pail, and the fish slid into the water with a splash. Her brother frowned at first. Then he waved goodbye to the fish.`,
    qs: [
      { t: 'detail', q: 'What did Marta catch?', a: 'A June sucker', w: ['A carp', 'A boot', 'A trout'] },
      { t: 'feel', q: 'How did Marta’s brother feel when she did not cook the fish?', a: 'Upset at first, then okay', w: ['Happy the whole time', 'Scared of the fish', 'Sleepy'] },
      { t: 'why', q: 'Why did Marta let the fish go?', a: 'It was rare and could have babies', w: ['It was too small to eat', 'Her brother told her to', 'It bit her finger'] },
      { t: 'trait', q: 'Which word best describes Marta?', a: 'Caring', w: ['Greedy', 'Lazy', 'Silly'] },
      { t: 'order', q: 'What did Marta do right before she rowed to shore?', a: 'Put the fish in a pail of lake water', w: ['Cooked supper', 'Clapped', 'Waved goodbye'] },
    ],
  },
  {
    id: 'canyons', title: 'How Canyons Are Made', kind: 'info', g: 2.3, subject: 'science', place: 'Alta',
    text: `A canyon is a deep, narrow valley with steep sides. Utah has many canyons, like Little Cottonwood Canyon and American Fork Canyon.

Most canyons are made by water. A river carries sand and small rocks. As the water rushes along, the sand and rocks scrape the riverbed like sandpaper. Little by little, the river cuts deeper into the land. This is called erosion.

Making a canyon is a slow change. It takes thousands and thousands of years. Some changes to the land are fast, like a landslide or an earthquake. But a river carving a canyon is one of the slowest changes on Earth.`,
    qs: [
      { t: 'vocab', q: 'What is a canyon?', a: 'A deep, narrow valley with steep sides', w: ['A tall, pointy mountain', 'A wide, flat field', 'A big lake'] },
      { t: 'cause', q: 'What carves most canyons?', a: 'Water carrying sand and rocks', w: ['People with shovels', 'Strong winds only', 'Animals digging'] },
      { t: 'detail', q: 'What is this wearing away of land called?', a: 'Erosion', w: ['Freezing', 'Melting', 'Pollination'] },
      { t: 'evidence', q: 'Which words tell you canyon-making is slow?', a: 'It takes thousands and thousands of years', w: ['The water rushes along', 'A landslide is fast', 'Utah has many canyons'] },
    ],
  },
  {
    id: 'thistle', title: 'The Town That Became a Lake', kind: 'info', g: 2.8, subject: 'science', place: 'Thistle',
    text: `Thistle was a small railroad town in Spanish Fork Canyon. In the spring of 1983, after a very snowy winter, the ground on the mountainside became soaked with water.

In April, a huge piece of the mountain began to slide. The landslide moved down into the canyon and blocked the Spanish Fork River like a giant dam. The river had nowhere to go. Water piled up behind the landslide and made a new lake. The lake slowly covered the town of Thistle.

The people of Thistle had to leave their homes. Workers built a tunnel so the water could drain and dug new paths for the railroad and highway. Today, you can still see a few old buildings where the town once stood.`,
    qs: [
      { t: 'when', q: 'When did the Thistle landslide happen?', a: 'In the spring of 1983', w: ['In the summer of 1883', 'Last winter', 'In the fall of 1776'] },
      { t: 'cause', q: 'Why did a lake form?', a: 'The landslide blocked the river', w: ['It rained for one day', 'People built a pool', 'The lake was always there'] },
      { t: 'cause', q: 'What happened because the ground got soaked after a snowy winter?', a: 'A piece of the mountain slid', w: ['The trains got faster', 'The river dried up', 'The town grew bigger'] },
      { t: 'main', q: 'What is the main idea?', a: 'A landslide made a lake that covered a town', w: ['Trains are useful', 'Winter is very snowy', 'Tunnels are dark'] },
    ],
  },
  {
    id: 'seeds', title: 'Seeds on the Move', kind: 'info', g: 2.6, subject: 'science', place: 'Mapleton',
    text: `Plants cannot walk, but their seeds can travel far. Plants have clever ways to move their seeds.

Some seeds ride the wind. A dandelion seed has a fluffy top like a tiny umbrella. When the wind blows, it floats away.

Some seeds hitch a ride on animals. A burr has little hooks that stick to fur, feathers, or even your socks. Later the seed falls off somewhere new.

Other seeds are inside tasty fruit. A bird eats a berry and flies away. Later the seeds drop to the ground in a new place.

Bees help plants too. When a bee visits flowers, it carries pollen from one flower to the next. This helps the plant make seeds.`,
    qs: [
      { t: 'detail', q: 'How does a dandelion seed travel?', a: 'It floats on the wind', w: ['A bee carries it', 'It rolls down a hill', 'A fish eats it'] },
      { t: 'detail', q: 'What helps a burr stick to fur?', a: 'Little hooks', w: ['Sticky honey', 'A fluffy top', 'Water'] },
      { t: 'main', q: 'What is this passage mostly about?', a: 'Ways seeds travel to new places', w: ['How to plant a garden', 'Why bees sting', 'The best fruit to eat'] },
      { t: 'why', q: 'Why do bees matter to plants?', a: 'They carry pollen so plants can make seeds', w: ['They eat the bad leaves', 'They keep the plants warm', 'They water the flowers'] },
    ],
  },
  {
    id: 'aspens', title: 'The Trees That Share a Root', kind: 'info', g: 3.0, subject: 'science', place: 'Sundance',
    text: `The quaking aspen is Utah's state tree. It has smooth, white bark and round leaves. Its leaves hang on flat stems, so even a soft breeze makes them shake and flutter. That is why it is called "quaking."

Aspens are unusual. A whole grove of aspens can grow from one shared root system. New trees sprout up from the roots, so many trunks can really be one living thing. In south-central Utah there is a grove called Pando. Scientists think it is one of the biggest living things on Earth.

In the fall, aspen leaves turn bright gold. Whole mountainsides in the Wasatch glow yellow for a few short weeks.`,
    qs: [
      { t: 'why', q: 'Why are aspens called "quaking"?', a: 'Their leaves shake in the breeze', w: ['They fall down easily', 'They make a quacking sound', 'Their roots move'] },
      { t: 'detail', q: 'What is Pando?', a: 'A huge aspen grove that may be one living thing', w: ['A kind of bear', 'A mountain peak', 'A river in Utah'] },
      { t: 'evidence', q: 'Which sentence explains how many trunks can be one living thing?', a: 'New trees sprout up from the roots', w: ['The bark is smooth and white', 'Leaves turn gold in the fall', 'It is Utah’s state tree'] },
      { t: 'main', q: 'What is the main idea?', a: 'Aspens are special trees with shared roots and shaking leaves', w: ['Fall is the best season', 'Pando is in southern Utah', 'Trees need water'] },
    ],
  },
  {
    id: 'brann-order', title: 'Brann’s Big Order', kind: 'story', g: 2.7, subject: 'reading', place: 'Provo',
    text: `Smith Brann had a big order: ten new pickaxes for the miners in Alta. He had three days.

First, he heated copper and tin in the roaring furnace until they melted together into bronze. Next, he poured the hot bronze into molds to cool. When the bars were hard, he carried them to his anvil. Clang! Clang! He hammered each bar into the shape of a pickaxe head. Finally, he fixed each head onto a strong wooden handle.

On the third night, Brann's arms ached, but ten pickaxes stood in a shiny row. He smiled and wiped his forehead. "Slow and steady," he said, "makes the strongest tools."`,
    qs: [
      { t: 'order', q: 'What did Brann do FIRST?', a: 'Melted copper and tin in the furnace', w: ['Hammered the bars', 'Fixed the handles', 'Smiled at the pickaxes'] },
      { t: 'order', q: 'What did Brann do LAST?', a: 'Fixed each head onto a wooden handle', w: ['Poured bronze into molds', 'Heated the furnace', 'Hammered the bars'] },
      { t: 'trait', q: 'Which word describes Brann best?', a: 'Hard-working', w: ['Careless', 'Lazy', 'Rude'] },
      { t: 'vocab', q: '"Clang! Clang!" helps you...', a: 'Hear the hammer hitting metal', w: ['See the color of bronze', 'Smell the smoke', 'Taste the food'] },
    ],
  },
  {
    id: 'golden-spike', title: 'The Golden Spike', kind: 'info', g: 3.0, subject: 'social', place: null,
    text: `Long ago, crossing the United States took months. People rode in wagons or sailed around South America.

In the 1860s, two railroad companies raced to build a railroad across the country. The Central Pacific started in California and built east. The Union Pacific started in the middle of the country and built west. Thousands of workers laid track through deserts and over mountains.

On May 10, 1869, the two railroads met at Promontory Summit in northern Utah. A special golden spike was tapped into the last tie. Now people could cross the country in about a week. Utah had helped connect the nation.`,
    qs: [
      { t: 'when', q: 'When did the two railroads meet?', a: 'May 10, 1869', w: ['July 4, 1776', 'July 24, 1847', 'April 1983'] },
      { t: 'detail', q: 'Where did the railroads meet?', a: 'Promontory Summit, Utah', w: ['Provo, Utah', 'New York City', 'California'] },
      { t: 'cause', q: 'How did the railroad change travel?', a: 'A trip that took months took about a week', w: ['People stopped traveling', 'Wagons got faster', 'Travel took longer'] },
      { t: 'main', q: 'What is the main idea?', a: 'A railroad joined in Utah connected the country', w: ['Gold is very valuable', 'Wagons were slow', 'California is far away'] },
    ],
  },
  {
    id: 'ute', title: 'Named for the Ute People', kind: 'info', g: 2.8, subject: 'social', place: 'Spanish Fork',
    text: `The state of Utah is named after the Ute people. The Utes have lived in the mountains and valleys of this land for a very long time, long before cities and roads were built.

Long ago, Ute families moved with the seasons. In warm months they fished in lakes like Utah Lake and gathered seeds and berries. They hunted deer and elk in the mountains. In winter they lived in lower, warmer valleys.

Today, Ute people still live in Utah and keep their traditions alive with songs, dances, and stories. American Indian tribes from five groups call Utah home: the Ute, the Diné (Navajo), the Paiute, the Goshute, and the Shoshone.`,
    qs: [
      { t: 'detail', q: 'Who is the state of Utah named after?', a: 'The Ute people', w: ['A pioneer named Utah', 'A river', 'A king'] },
      { t: 'detail', q: 'What did Ute families do in the warm months long ago?', a: 'Fished and gathered seeds and berries', w: ['Built railroads', 'Skied in the mountains', 'Sailed on the ocean'] },
      { t: 'why', q: 'Why did Ute families move with the seasons?', a: 'To find food and stay warm', w: ['To visit cities', 'To get away from trains', 'They did not like one place'] },
      { t: 'detail', q: 'Which of these is one of the five tribal groups in Utah?', a: 'Goshute', w: ['Cherokee', 'Apache', 'Iroquois'] },
    ],
  },
  {
    id: 'saving', title: 'Pip Saves Up', kind: 'story', g: 2.3, subject: 'social', place: 'Provo',
    text: `Pip wanted a bronze sword from Hollis's shop. It cost 30 coins. Pip had 8.

Every day Pip did small jobs. Pip swept the bakery and carried water for the smith. Each job paid a coin or two. Pip put every coin into a clay jar.

One day the baker offered Pip a honey scone for 3 coins. It smelled so good! Pip thought about it. "If I buy the scone, I have to wait longer for the sword," Pip said. Pip said no thank you.

After three weeks, the jar was full. Pip counted 30 coins and ran to the shop. The sword shined in the sun.`,
    qs: [
      { t: 'detail', q: 'How much did the sword cost?', a: '30 coins', w: ['8 coins', '3 coins', '13 coins'] },
      { t: 'why', q: 'Why did Pip say no to the scone?', a: 'Buying it meant waiting longer for the sword', w: ['Pip did not like scones', 'The scone was burnt', 'Pip had no coins'] },
      { t: 'detail', q: 'How did Pip earn coins?', a: 'By doing small jobs', w: ['By finding a treasure', 'By selling the jar', 'By asking for gifts'] },
      { t: 'main', q: 'What lesson does this story teach?', a: 'Saving takes time but helps you get what you want', w: ['Swords are dangerous', 'Scones are tasty', 'Jars are useful'] },
    ],
  },
  {
    id: 'pioneer-day', title: 'Pioneer Day', kind: 'info', g: 2.6, subject: 'social', place: 'Salt Lake City',
    text: `Every year on July 24, people in Utah celebrate Pioneer Day. There are parades, fireworks, and picnics.

The holiday remembers July 24, 1847. On that day, the first group of pioneers arrived in the Salt Lake Valley. They had traveled more than a thousand miles from the east. Many rode in covered wagons, and later groups pushed handcarts. The trip took months and was very hard.

When they arrived, the valley was dry. The pioneers dug ditches to bring water from the mountain streams to their crops. This is called irrigation. Soon they had farms, homes, and new towns.`,
    qs: [
      { t: 'when', q: 'When is Pioneer Day?', a: 'July 24', w: ['July 4', 'May 10', 'December 25'] },
      { t: 'detail', q: 'What happened on July 24, 1847?', a: 'The first pioneers arrived in the Salt Lake Valley', w: ['Utah became a state', 'The railroad was finished', 'A landslide hit Thistle'] },
      { t: 'vocab', q: 'What is irrigation?', a: 'Bringing water to crops with ditches', w: ['Building wagons', 'Lighting fireworks', 'Pushing a handcart'] },
      { t: 'cause', q: 'Why did the pioneers dig ditches?', a: 'The valley was dry and crops needed water', w: ['To make a parade route', 'To hide from storms', 'To catch fish'] },
    ],
  },
  {
    id: 'ice', title: 'Ice, Eggs and Bronze', kind: 'info', g: 2.6, subject: 'science', place: 'Murray',
    text: `Heating and cooling can change things. Some changes can be undone, and some cannot.

In winter, water in a pond freezes into ice. In spring, the sun warms the ice and it melts back into water. Freezing and melting can go back and forth, so this is a change that can be undone.

A smith melts metal in a hot furnace and pours it into a mold. When it cools, it is solid again. Melting metal can be undone too.

But cook an egg, and it can never become a raw egg again. Burn a log in a campfire, and it turns into ash and smoke. These changes cannot be undone.`,
    qs: [
      { t: 'detail', q: 'What happens to pond water in winter?', a: 'It freezes into ice', w: ['It turns into ash', 'It cooks', 'It disappears forever'] },
      { t: 'main', q: 'What is the main idea?', a: 'Some changes from heating or cooling can be undone and some cannot', w: ['Eggs are good to eat', 'Furnaces are hot', 'Winter is cold'] },
      { t: 'detail', q: 'Which change CANNOT be undone?', a: 'Cooking an egg', w: ['Freezing water', 'Melting ice', 'Melting metal'] },
      { t: 'evidence', q: 'Which sentence shows melting metal can be undone?', a: 'When it cools, it is solid again', w: ['Burn a log and it turns to ash', 'In spring the sun warms the ice', 'Cook an egg'] },
    ],
  },
  {
    id: 'frog', title: 'From Egg to Frog', kind: 'info', g: 2.9, subject: 'science', place: 'Saratoga Springs',
    text: `Every frog starts its life as a tiny egg in the water. Frogs lay hundreds of eggs in a jelly-like clump.

Soon a tadpole hatches from each egg. A tadpole looks more like a fish than a frog. It has a tail for swimming and breathes underwater.

As the tadpole grows, its body changes. First it grows back legs, then front legs. Its tail gets shorter and shorter. Now it is called a froglet.

Finally, the tail is gone, and the young frog hops onto land. When it is grown, it will lay eggs of its own, and the life cycle starts again.`,
    qs: [
      { t: 'order', q: 'Which comes right after the egg?', a: 'Tadpole', w: ['Froglet', 'Grown frog', 'Back legs'] },
      { t: 'detail', q: 'What does a tadpole use to swim?', a: 'Its tail', w: ['Its front legs', 'Its tongue', 'Its back legs'] },
      { t: 'order', q: 'Which legs grow first?', a: 'Back legs', w: ['Front legs', 'All four at once', 'No legs grow'] },
      { t: 'main', q: 'What is this passage mostly about?', a: 'The life cycle of a frog', w: ['What frogs eat', 'Where fish live', 'How to catch a frog'] },
    ],
  },
  {
    id: 'weather', title: 'Four Seasons in the Wasatch', kind: 'info', g: 3.0, subject: 'science', place: 'Brighton',
    text: `The Wasatch Mountains have four very different seasons.

Winter brings deep snow, especially high in the mountains. Some places, like Alta and Brighton, can get more than 40 feet of snow in one winter! Down in the valleys it is colder, but there is less snow.

In spring, the snow melts and rushes down the canyons. Rivers run full and fast.

Summer is hot and dry in the valleys. On many afternoons, puffy clouds build over the peaks and thunderstorms rumble.

In fall, the air cools, the scrub oak turns red, and the aspens turn gold. Then the first snow dusts the peaks again.`,
    qs: [
      { t: 'detail', q: 'Which season brings deep snow?', a: 'Winter', w: ['Summer', 'Fall', 'Spring'] },
      { t: 'cause', q: 'Why do rivers run full and fast in spring?', a: 'Snow melts and rushes down the canyons', w: ['It rains every day', 'The lake overflows', 'Thunderstorms happen'] },
      { t: 'detail', q: 'What often happens on summer afternoons?', a: 'Thunderstorms build over the peaks', w: ['It snows in the valleys', 'The aspens turn gold', 'Rivers freeze'] },
      { t: 'main', q: 'What is the main idea?', a: 'Each season in the Wasatch has its own weather', w: ['Alta gets a lot of snow', 'Aspens are gold', 'Summer is the best season'] },
    ],
  },
  {
    id: 'gravity', title: 'Pushes, Pulls and Gravity', kind: 'info', g: 3.2, subject: 'science', place: 'Copperton',
    text: `A force is a push or a pull. Forces can make things start moving, stop moving, or change direction.

Imagine two teams playing tug-of-war. If both teams pull with the same strength, the rope does not move. The forces are balanced. If one team pulls harder, the rope moves toward that team. The forces are unbalanced.

Gravity is a force too. It is a pull that we cannot see. Earth's gravity pulls everything toward the center of the Earth. That is why a dropped apple falls down and why a ball you throw up always comes back. Even on the other side of the world, "down" means toward the center of the Earth.`,
    qs: [
      { t: 'vocab', q: 'What is a force?', a: 'A push or a pull', w: ['A kind of rope', 'A heavy rock', 'A team'] },
      { t: 'cause', q: 'In tug-of-war, what happens when one team pulls harder?', a: 'The rope moves toward that team', w: ['The rope stays still', 'The rope breaks', 'Both teams fall down'] },
      { t: 'detail', q: 'Which way does gravity pull?', a: 'Toward the center of the Earth', w: ['Up to the sky', 'Toward the sun', 'Sideways'] },
      { t: 'evidence', q: 'Which sentence is an example of gravity?', a: 'A dropped apple falls down', w: ['Both teams pull the same', 'The rope does not move', 'A force is a push'] },
    ],
  },
  {
    id: 'nell-moose', title: 'Nell and the Moose', kind: 'story', g: 3.3, subject: 'reading', place: 'Brighton',
    text: `Lodgekeeper Nell stepped onto the porch with a mug of cocoa and froze. A bull moose stood by the steps, chewing on her doormat.

Nell's first thought was to shoo him away with a broom. But she remembered what the ranger had said: a moose looks calm, but it can charge if it feels trapped. So Nell backed slowly inside and closed the door.

She watched through the window. The moose finished the doormat, sniffed the air, and wandered toward the willows by the lake.

When he was gone, Nell laughed and put a new doormat on her list. "Better a lost mat," she said, "than a moose on the porch."`,
    qs: [
      { t: 'feel', q: 'How did Nell feel when she first saw the moose?', a: 'Surprised', w: ['Bored', 'Sleepy', 'Angry at the ranger'] },
      { t: 'cause', q: 'Why did Nell go back inside instead of using the broom?', a: 'She remembered a moose can charge if it feels trapped', w: ['Her cocoa was cold', 'She was afraid of brooms', 'The ranger was inside'] },
      { t: 'trait', q: 'Which word best describes Nell in this story?', a: 'Careful', w: ['Reckless', 'Grumpy', 'Lazy'] },
      { t: 'order', q: 'What did the moose do after it finished the doormat?', a: 'Wandered toward the willows', w: ['Charged at the door', 'Drank the cocoa', 'Lay down on the porch'] },
    ],
  },
  {
    id: 'compass', title: 'Reading a Compass Rose', kind: 'info', g: 2.1, subject: 'social', place: 'Lehi',
    text: `Maps help us find our way. Most maps have a compass rose. It is a drawing that shows directions.

The four main directions are north, south, east, and west. On most maps, north points to the top. South is at the bottom. East is to the right, and west is to the left.

Between them are four more directions. Northeast is between north and east. Southeast is between south and east. Southwest and northwest fill the last two spaces. Together they make an 8-point compass rose.

In the Salt Lake and Utah valleys, there is an easy trick: the big Wasatch Mountains are to the east.`,
    qs: [
      { t: 'detail', q: 'What does a compass rose show?', a: 'Directions', w: ['Flowers', 'Weather', 'How far away things are'] },
      { t: 'detail', q: 'On most maps, which direction is at the top?', a: 'North', w: ['South', 'East', 'West'] },
      { t: 'detail', q: 'Which direction is between north and east?', a: 'Northeast', w: ['Southwest', 'Northwest', 'Southeast'] },
      { t: 'detail', q: 'In the Salt Lake and Utah valleys, which way are the Wasatch Mountains?', a: 'East', w: ['West', 'South', 'North'] },
    ],
  },
];

export const passageById = (id) => PASSAGES.find((p) => p.id === id);
