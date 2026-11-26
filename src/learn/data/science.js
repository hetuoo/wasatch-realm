// Science item banks (Utah SEEd grades 2–3). Each level is a list of items:
// { q, a, w: [wrong answers], why: explanation (also the last hint), e?: picture, tags?: creatures/things for Field Study }
// Wrong answers are hand-picked so none of them could be argued as right.
export const SCIENCE = {
  's.earth': [
    [ // 2.1.1 landforms and water
      { q: 'What is a deep, narrow valley with steep rock sides, often carved by a river?', a: 'A canyon', w: ['A plain', 'A peak', 'An island'], why: 'A canyon is a deep, narrow valley with steep sides. Rivers carve most canyons.', e: '🏞️' },
      { q: 'What do we call low land between mountains?', a: 'A valley', w: ['A peak', 'A cliff', 'A glacier'], why: 'A valley is the low land between hills or mountains, like the Salt Lake Valley.' },
      { q: 'Flat land beside a river that gets covered with water when the river floods is a...', a: 'Floodplain', w: ['Mountain', 'Canyon', 'Desert'], why: 'A floodplain is flat land next to a river that floods when the river overflows.' },
      { q: 'Water can be liquid or solid. Which one is SOLID water?', a: 'Ice on a pond', w: ['Rain falling', 'A flowing river', 'Water in a cup'], why: 'Ice and snow are water in its solid form.', e: '🧊' },
      { q: 'Where would you find the most salt water on Earth?', a: 'In the oceans', w: ['In rivers', 'In rain', 'In snow'], why: 'Most of Earth’s water is in the oceans, and ocean water is salty.' },
      { q: 'The highest point of a mountain is called its...', a: 'Peak', w: ['Valley', 'Floodplain', 'Shore'], why: 'The peak, or summit, is the top of a mountain, like the top of Timpanogos.' },
    ],
    [ // 2.1.2 fast vs slow changes
      { q: 'Which change to the land happens FAST?', a: 'A landslide', w: ['A river carving a canyon', 'Wind wearing down a rock', 'A mountain slowly wearing away'], why: 'A landslide can happen in minutes. Carving a canyon takes thousands of years.' },
      { q: 'Which change to the land happens very SLOWLY?', a: 'A river carving a canyon', w: ['An earthquake', 'A volcano erupting', 'A landslide'], why: 'Rivers take thousands of years to carve canyons. That is a slow change.' },
      { q: 'An earthquake shakes the ground and cracks a road. Is that a fast or slow change?', a: 'Fast', w: ['Slow'], why: 'Earthquakes happen in seconds or minutes, so they are fast changes.' },
      { q: 'Wind blows sand against a rock for thousands of years until it has a hole in it. Fast or slow?', a: 'Slow', w: ['Fast'], why: 'Wind wearing rock away takes a very long time. That is a slow change.' },
      { q: 'In 1983 a landslide blocked a river and flooded the town of Thistle. What kind of change was it?', a: 'A fast change', w: ['A slow change', 'No change at all'], why: 'The Thistle landslide moved in days and changed the canyon quickly.' },
      { q: 'What is erosion?', a: 'Wind or water moving rock and soil away', w: ['Water turning into ice', 'Plants making seeds', 'A volcano making new rock'], why: 'Erosion is when wind, water or ice carries bits of rock and soil away.' },
    ],
    [ // 2.1.3 slowing erosion
      { q: 'Rain keeps washing the soil off a hill. What could help hold the soil in place?', a: 'Plant grass and shrubs', w: ['Cut down all the trees', 'Pour more water on it', 'Dig up the roots'], why: 'Plant roots grip the soil and keep water from washing it away.' },
      { q: 'Wind blows soil off a farm field. What would help most?', a: 'Plant a row of trees as a windbreak', w: ['Mow the grass shorter', 'Take away the fence', 'Plow the field more'], why: 'A row of trees slows the wind before it reaches the field.' },
      { q: 'A river keeps eating away its bank near a road. What could protect the road?', a: 'A retaining wall of rocks', w: ['A paper fence', 'Painting the road', 'Removing the plants'], why: 'A strong wall of rocks or concrete holds back the water and the soil.' },
      { q: 'What is a dike?', a: 'A wall that holds back water', w: ['A kind of fish', 'A hole in the ground', 'A tall tree'], why: 'A dike is a wall or bank built to keep water from flooding land.' },
    ],
  ],
  's.living': [
    [ // 2.2.1 who lives where
      { q: 'Which animal lives in a desert habitat?', a: 'A lizard', w: ['A whale', 'A penguin', 'A beaver'], why: 'Lizards can live in hot, dry deserts. They don’t need much water.', e: '🦎' },
      { q: 'Which plant grows well in a dry desert?', a: 'A cactus', w: ['A water lily', 'Seaweed', 'A cattail'], why: 'Cacti store water in their stems, so they can live where it rarely rains.', e: '🌵' },
      { q: 'Which animal lives in the water of a lake?', a: 'A fish', w: ['A rattlesnake', 'A mountain goat', 'A cougar'], why: 'Fish breathe underwater with gills, so they live in water habitats.', e: '🐟' },
      { q: 'High in the Wasatch, where it is cold and rocky, you might see a...', a: 'Mountain goat', w: ['Pelican', 'Alligator', 'Parrot'], why: 'Mountain goats are great climbers with thick coats for the cold peaks.', e: '🐐', tags: ['goat'] },
      { q: 'What do ALL living things need?', a: 'Water', w: ['Snow', 'Toys', 'Sunglasses'], why: 'Every plant and animal needs water to live.' },
      { q: 'Beavers build their homes in...', a: 'Rivers and ponds', w: ['Deserts', 'Caves deep underground', 'Treetops'], why: 'Beavers build lodges out of sticks and mud in ponds and rivers.', e: '🦫' },
    ],
    [ // 2.2.2 structures for survival
      { q: 'Why does a cactus have shallow roots that spread out wide?', a: 'To soak up rain quickly before it dries up', w: ['To hold onto rocks in the ocean', 'To climb trees', 'To keep warm in snow'], why: 'Desert rain is rare. Wide, shallow roots grab water fast when it does rain.', e: '🌵' },
      { q: 'A wolf grows a thick fur coat each winter. Why?', a: 'To stay warm in the cold', w: ['To swim faster', 'To look bigger to friends', 'To hide from the sun'], why: 'A thicker winter coat keeps the wolf warm. It sheds some in summer.' },
      { q: 'Why do ducks have webbed feet?', a: 'To push through water when they swim', w: ['To climb trees', 'To dig holes', 'To catch bugs in the air'], why: 'Webbed feet work like paddles to push the water.', e: '🦆' },
      { q: 'What do a deer’s long, strong legs help it do?', a: 'Run fast and jump away from danger', w: ['Swim underwater', 'Dig tunnels', 'Climb trees'], why: 'Long legs help deer run and leap away from predators.', e: '🦌', tags: ['deer'] },
      { q: 'Why does a coyote have big ears?', a: 'To hear small animals and danger', w: ['To keep the rain off', 'To fly', 'To smell food'], why: 'Big ears catch sounds, helping coyotes hunt and stay safe.', tags: ['coyote'] },
      { q: 'A rattlesnake shakes the rattle on its tail. What does that do?', a: 'Warns other animals to stay away', w: ['Helps it swim', 'Helps it see in the dark', 'Makes it go faster'], why: 'The rattling sound is a warning: "Back off!"', tags: ['snake'] },
      { q: 'Why do moose have long legs?', a: 'To walk through deep snow and marshy water', w: ['To climb trees', 'To swim like a fish', 'To hide in small holes'], why: 'Long legs help moose step through deep snow and wade into ponds to eat plants.', tags: ['moose'] },
    ],
    [ // 2.2.3 seeds and pollination
      { q: 'A burr sticks to a dog’s fur and falls off far away. How did the seed travel?', a: 'On an animal', w: ['By the wind', 'In the water', 'It walked'], why: 'Burrs have hooks that grab fur, so animals carry the seeds.' },
      { q: 'How does a dandelion seed travel?', a: 'It floats on the wind', w: ['A bee carries it', 'It rolls', 'A fish eats it'], why: 'Dandelion seeds have fluffy tops that catch the wind.' },
      { q: 'A bird eats a berry and later drops the seeds somewhere new. This helps the plant...', a: 'Spread its seeds to new places', w: ['Grow bigger leaves', 'Make the berries sweeter', 'Stop growing'], why: 'Animals that eat fruit carry the seeds away and drop them in new places.' },
      { q: 'How do bees help flowers?', a: 'They carry pollen from flower to flower', w: ['They water the flowers', 'They eat the weeds', 'They keep flowers warm'], why: 'Moving pollen between flowers lets the plants make seeds. That is pollination.', e: '🐝' },
      { q: 'Why do many flowers have bright colors and sweet smells?', a: 'To attract animals that carry pollen', w: ['To scare animals away', 'To keep warm', 'To hold water'], why: 'Bright colors and scents attract bees, butterflies and birds that pollinate.' },
    ],
    [ // 2.2.4 copying nature
      { q: 'Swim fins are shaped like...', a: 'A duck’s webbed feet', w: ['A bird’s beak', 'A deer’s antlers', 'A cactus spine'], why: 'People copied webbed feet to make fins that push water.' },
      { q: 'A warm winter coat works like an animal’s...', a: 'Thick fur', w: ['Sharp claws', 'Long tail', 'Big ears'], why: 'Fur traps warm air near the body. Coats copy that idea.' },
      { q: 'Snowshoes are wide and flat so you don’t sink in snow. Which animal has wide feet for snow?', a: 'A snowshoe hare', w: ['A fish', 'A snake', 'A frog'], why: 'Snowshoe hares have big furry feet that spread their weight on snow.' },
      { q: 'Inventors copied burrs with tiny hooks to make...', a: 'Hook-and-loop fasteners (like Velcro)', w: ['Rubber bands', 'Zippers', 'Glass windows'], why: 'An inventor saw burrs stuck to his dog and made a hook-and-loop fastener.' },
    ],
  ],
  's.matter': [
    [ // 2.3.1 properties
      { q: 'Which material is the HARDEST?', a: 'A rock', w: ['A cotton ball', 'A rubber band', 'A sponge'], why: 'Rock does not bend or squish. It is hard.' },
      { q: 'Which material is FLEXIBLE (it can bend without breaking)?', a: 'A rubber band', w: ['A glass cup', 'A brick', 'A stone'], why: 'Flexible things bend. A rubber band stretches and bends.' },
      { q: 'Which is a LIQUID?', a: 'Milk', w: ['A spoon', 'A rock', 'Ice'], why: 'Liquids flow and take the shape of their container.' },
      { q: 'You can see through glass. Glass is...', a: 'Transparent', w: ['Soft', 'Stretchy', 'Fuzzy'], why: 'Transparent means light goes through it, so you can see through it.' },
      { q: 'Which pair are both SOLIDS?', a: 'A log and a coin', w: ['Water and juice', 'Milk and a coin', 'Juice and honey'], why: 'Solids keep their own shape. Logs and coins are solids.' },
    ],
    [ // 2.3.2 material for the job
      { q: 'Why do builders use wood for houses?', a: 'It is strong but light enough to carry', w: ['It melts in the sun', 'It is see-through', 'It is very soft'], why: 'Wood is strong and not too heavy, so it is good for building.' },
      { q: 'What is the best material for a cooking pot?', a: 'Metal', w: ['Paper', 'Ice', 'Cotton'], why: 'Metal does not burn or melt on a stove and it passes heat to the food.' },
      { q: 'What is the best material for a window?', a: 'Glass', w: ['Wood', 'Steel', 'Stone'], why: 'Glass is transparent, so light comes in.' },
      { q: 'Why are shirts often made of cotton?', a: 'It is soft and bends easily', w: ['It is hard as rock', 'It is see-through', 'It is shiny metal'], why: 'Cotton is soft and flexible, so it feels good to wear.' },
      { q: 'Which material is best for a strong bridge?', a: 'Steel', w: ['Paper', 'Rubber', 'Cotton'], why: 'Steel is very strong and holds heavy loads.' },
    ],
    [ // 2.3.4 reversible / irreversible
      { q: 'Water freezes into ice. Can it change back?', a: 'Yes, it can melt back into water', w: ['No, it stays ice forever'], why: 'Freezing and melting can go back and forth. It is a reversible change.', e: '🧊' },
      { q: 'You cook an egg. Can it become a raw egg again?', a: 'No, it cannot change back', w: ['Yes, if you cool it down'], why: 'Cooking changes the egg forever. It is an irreversible change.', e: '🍳' },
      { q: 'A smith melts metal and lets it cool in a mold. The metal is...', a: 'Solid again, so melting can be undone', w: ['Gone forever', 'Turned into ash', 'Changed into water'], why: 'Melted metal hardens again when it cools. That change can be undone.' },
      { q: 'Logs burn in a campfire and turn into ash. Can the ash become logs again?', a: 'No', w: ['Yes, if you add water'], why: 'Burning is an irreversible change. Ash can’t turn back into wood.', e: '🔥' },
      { q: 'A crayon melts in the hot sun. What happens if it cools down?', a: 'It hardens again', w: ['It turns to smoke', 'It becomes paper', 'It stays liquid forever'], why: 'Melted crayon cools back into a solid. That change can be undone.' },
      { q: 'Which change CANNOT be undone?', a: 'Baking bread', w: ['Freezing juice', 'Melting butter', 'Melting snow'], why: 'Baking changes dough into bread for good. The others can go back.' },
    ],
  ],
  's.weather': [
    [ // 3.1.1 seasons
      { q: 'In the Wasatch Mountains, which season usually brings the most snow?', a: 'Winter', w: ['Summer', 'Fall', 'Late spring'], why: 'Winter storms drop deep snow, especially high in the mountains.' },
      { q: 'In Utah’s valleys, summer days are usually...', a: 'Hot and dry', w: ['Cold and snowy', 'Foggy and freezing', 'Rainy every day'], why: 'Utah summers are hot, and it does not rain much in the valleys.' },
      { q: 'Spring snowmelt makes Utah’s rivers...', a: 'Run high and fast', w: ['Dry up', 'Freeze solid', 'Turn salty'], why: 'Melting snow pours down the canyons and fills the rivers.' },
      { q: 'A chart shows these July high temperatures: 92°, 95°, 97°, 94°. What is the pattern?', a: 'July is hot', w: ['July is cold', 'July is snowy', 'It gets colder every day'], why: 'All the temperatures are in the 90s. That is hot!' },
      { q: 'A chart shows January in Alta: snow, snow, sun, snow, snow. What weather is most likely next January?', a: 'Lots of snow', w: ['A heat wave', 'No clouds all month', 'Rainbows every day'], why: 'Patterns help us predict. Alta’s Januarys are usually snowy.' },
    ],
    [ // 3.1.2 climate
      { q: 'A place that is hot and gets very little rain all year has a...', a: 'Desert climate', w: ['Rainforest climate', 'Polar climate', 'Ocean climate'], why: 'Deserts are dry. They get very little rain or snow.' },
      { q: 'Where is it cold and icy almost all year?', a: 'Near the North and South Poles', w: ['Near the equator', 'In a rainforest', 'In a desert'], why: 'Polar climates are cold all year.' },
      { q: 'A rainforest climate is...', a: 'Warm and very wet', w: ['Cold and dry', 'Snowy and windy', 'Dry and dusty'], why: 'Rainforests get rain almost every day and stay warm.' },
      { q: 'What is the difference between weather and climate?', a: 'Weather is today; climate is the usual pattern over many years', w: ['They are exactly the same', 'Climate is only about rain', 'Weather never changes'], why: 'Weather changes day to day. Climate is the typical weather of a place over a long time.' },
    ],
    [ // 3.1.3 hazards
      { q: 'A town near a river floods every spring. What could help?', a: 'Build a levee or flood wall', w: ['Plant flowers in the river', 'Paint the houses', 'Open all the windows'], why: 'A levee or wall keeps rising water out of town.' },
      { q: 'Strong winds keep blowing roofs off. What would help?', a: 'Strap roofs down tightly to the walls', w: ['Use lighter paper roofs', 'Take the walls away', 'Build taller chimneys'], why: 'Roofs tied tightly to the walls resist strong winds.' },
      { q: 'A thunderstorm with lightning is coming. What is safest?', a: 'Go inside a building', w: ['Stand under a tall tree', 'Climb to a mountain top', 'Go swimming'], why: 'Buildings protect you. Tall trees and high places attract lightning.' },
      { q: 'Deep snow on steep slopes can slide in an avalanche. What keeps skiers safe?', a: 'Closing risky slopes and controlling the snow', w: ['Skiing faster', 'Yelling loudly', 'Adding more snow'], why: 'Ski patrols close dangerous slopes and set off small, safe slides.' },
    ],
  ],
  's.life': [
    [ // 3.2.1 life cycles
      { q: 'What comes after the egg in a frog’s life cycle?', a: 'Tadpole', w: ['Adult frog', 'Froglet', 'Seed'], why: 'Egg, tadpole, froglet, adult frog.', e: '🐸' },
      { q: 'Put a butterfly’s life in order. What comes after the caterpillar?', a: 'Chrysalis', w: ['Egg', 'Tadpole', 'Seedling'], why: 'Egg, caterpillar, chrysalis, butterfly.', e: '🦋' },
      { q: 'What does a seed grow into first?', a: 'A seedling (sprout)', w: ['A fruit', 'A flower', 'A tall tree'], why: 'Seed, seedling, grown plant, flowers, fruit with new seeds.', e: '🌱' },
      { q: 'A baby deer is called a fawn. As it grows it...', a: 'Gets bigger and loses its spots', w: ['Turns into a moose', 'Grows wings', 'Becomes a tadpole'], why: 'Fawns have spots that fade as they grow into adult deer.', tags: ['deer'] },
      { q: 'Every living thing’s life cycle includes being born, growing, and...', a: 'Making new living things', w: ['Turning into a rock', 'Changing into another animal', 'Staying the same size'], why: 'Birth, growth, reproduction and death are part of every life cycle.' },
    ],
    [ // 3.2.2-3 traits
      { q: 'A brown horse and a brown horse have a foal. The foal will most likely be...', a: 'Brown, like its parents', w: ['Green', 'Striped like a zebra', 'A different animal'], why: 'Offspring inherit traits from their parents.' },
      { q: 'Which trait comes from your parents?', a: 'Eye color', w: ['A scar from a fall', 'Knowing how to ride a bike', 'Your favorite food'], why: 'Eye color is inherited. Scars and skills come from your life.' },
      { q: 'Two bean plants come from the same seeds. One gets no water. What happens?', a: 'It grows small and weak', w: ['It grows taller', 'It turns into a tree', 'Nothing changes'], why: 'The environment affects traits. Without water a plant can’t grow well.' },
      { q: 'Puppies in the same litter can look a little different. This is called...', a: 'Variation', w: ['Erosion', 'Pollination', 'Gravity'], why: 'Living things of the same kind vary a little in their traits.' },
    ],
    [ // 3.2.4-5 survival
      { q: 'Rose bushes have sharp thorns. How do thorns help the plant?', a: 'They keep animals from eating it', w: ['They help it swim', 'They make it grow faster', 'They catch the rain'], why: 'Thorns protect plants from hungry animals.' },
      { q: 'Why do elk live in herds?', a: 'Being in a group helps protect them', w: ['They like to be cold', 'They can’t walk alone', 'Herds make them faster'], why: 'Many eyes watching for danger keep the group safer.' },
      { q: 'Why do some birds fly south in the fall?', a: 'To find food and warmer weather', w: ['To see the ocean', 'Because they are bored', 'To find snow'], why: 'Migrating helps animals find food when winter comes.' },
      { q: 'A cactus is planted in wet, soggy soil. What will most likely happen?', a: 'It will not survive well', w: ['It will grow faster', 'It will turn into a water lily', 'Nothing will change'], why: 'Cacti are built for dry places. Too much water rots their roots.' },
      { q: 'A white hare lives where there is snow all winter. How does being white help?', a: 'It is hard for predators to see', w: ['It stays cooler', 'It runs faster', 'It can swim'], why: 'Blending in with the snow is camouflage.' },
      { q: 'A cougar’s tan fur helps it...', a: 'Blend in with rocks and dry grass while it hunts', w: ['Stay cool in the water', 'Fly between trees', 'Scare away birds'], why: 'Camouflage helps the cougar sneak close to its prey.', tags: ['cougar'] },
      { q: 'Black bears sleep through most of the winter. Why?', a: 'Food is hard to find in winter', w: ['They are scared of snow', 'They are bored', 'The sun is too bright'], why: 'Sleeping through winter saves energy when there is little food.', tags: ['bear'] },
    ],
  ],
  's.forces': [
    [ // 3.3.1 balanced/unbalanced
      { q: 'Two kids push a box from opposite sides with the same strength. What happens?', a: 'The box does not move', w: ['It flies up', 'It moves left', 'It breaks in half'], why: 'Equal pushes from both sides are balanced forces. Nothing moves.' },
      { q: 'You kick a ball that was sitting still. Why does it move?', a: 'An unbalanced force pushed it', w: ['Balanced forces', 'Magnets', 'It was tired'], why: 'An unbalanced force starts motion.' },
      { q: 'In tug-of-war, the rope moves toward the stronger team. The forces are...', a: 'Unbalanced', w: ['Balanced', 'Gone'], why: 'When one pull is stronger, the forces are unbalanced and the rope moves.' },
      { q: 'What is a force?', a: 'A push or a pull', w: ['A kind of rock', 'A color', 'A sound'], why: 'Every force is a push or a pull.' },
    ],
    [ // 3.3.2-3 motion & gravity
      { q: 'A swing goes forward and back, forward and back. What comes next?', a: 'Forward again', w: ['It stops in the air', 'It flies away', 'It goes sideways'], why: 'A swing has a pattern of motion we can predict.' },
      { q: 'A ball rolls down a ramp. What happens to its speed?', a: 'It speeds up', w: ['It slows down to a stop', 'It goes back up', 'It stays still'], why: 'Gravity pulls the ball down the ramp, so it speeds up.' },
      { q: 'You drop an apple. Why does it fall down?', a: 'Gravity pulls it toward the Earth', w: ['The wind pushes it', 'It is scared', 'Magnets pull apples'], why: 'Gravity pulls objects toward the center of the Earth.', e: '🍎' },
      { q: 'A kid in Australia drops a ball. Which way does it fall?', a: 'Down, toward the center of the Earth', w: ['Up into space', 'Sideways', 'It floats'], why: '"Down" always means toward Earth’s center, everywhere on Earth.' },
    ],
    [ // 3.3.4-5 magnets
      { q: 'Which object will a magnet pick up?', a: 'An iron nail', w: ['A wooden spoon', 'A plastic cup', 'A paper clip made of plastic'], why: 'Magnets pull on iron and steel, not wood or plastic.', e: '🧲' },
      { q: 'You hold two magnets with the same poles facing (north to north). What happens?', a: 'They push apart', w: ['They stick together', 'Nothing at all', 'They melt'], why: 'Like poles repel. Opposite poles attract.' },
      { q: 'A magnet pulls a paper clip. What happens when you move the magnet farther away?', a: 'The pull gets weaker', w: ['The pull gets stronger', 'The clip turns to gold', 'Nothing changes'], why: 'Magnetic forces get weaker with distance.' },
      { q: 'You rub a balloon on your hair and it makes your hair stand up. This is...', a: 'Static electricity', w: ['Gravity', 'Erosion', 'Melting'], why: 'Static electricity can pull on things without touching them.', e: '🎈' },
      { q: 'Which is a good use for a magnet?', a: 'A latch that keeps a cabinet door shut', w: ['A window you can see through', 'A soft pillow', 'A rubber ball'], why: 'Magnets can hold doors closed without a lock.' },
    ],
  ],
};

// Field Study: facts learned when you study a creature or plant (shown in the Field Journal)
export const FIELD_NOTES = {
  rabbit: { name: 'Jackrabbit', fact: 'Jackrabbits are really hares. Their huge ears hear danger and also let off heat to keep them cool in hot weather.' },
  turkey: { name: 'Wild turkey', fact: 'Wild turkeys sleep up in trees at night to stay safe, and they can fly short distances.' },
  deer: { name: 'Mule deer', fact: 'Mule deer are named for their big mule-like ears. Fawns are born with white spots for camouflage.' },
  goat: { name: 'Mountain goat', fact: 'Mountain goats have split hooves with grippy pads, perfect for climbing steep rock.' },
  coyote: { name: 'Coyote', fact: 'Coyotes eat almost anything and can live in deserts, mountains and even towns.' },
  snake: { name: 'Great Basin rattlesnake', fact: 'Rattlesnakes are cold-blooded. They sun themselves on warm rocks and rattle to warn you away.' },
  bear: { name: 'Black bear', fact: 'Black bears can be brown or cinnamon colored. They sleep through much of winter when food is scarce.' },
  moose: { name: 'Bull moose', fact: 'Moose are the biggest deer. They wade into ponds to eat water plants and can swim well.' },
  cougar: { name: 'Cougar', fact: 'Cougars hunt alone, mostly at dawn and dusk. Their tan fur blends in with rocks and dry grass.' },
  pine: { name: 'Pine tree', fact: 'Pines keep their needles all winter. Their seeds grow inside cones.' },
  fir: { name: 'Fir tree', fact: 'Firs grow high in the mountains. Their cones point up instead of hanging down.' },
  aspen: { name: 'Quaking aspen', fact: 'Utah’s state tree! Whole aspen groves can share one root system.' },
  maple: { name: 'Bigtooth maple', fact: 'Maples paint the Wasatch red and orange each fall when their leaves stop making green chlorophyll.' },
  oak: { name: 'Gambel oak', fact: 'Scrub oak grows in thickets on the foothills. Its acorns feed deer, turkeys and bears.' },
  fruit: { name: 'Apple tree', fact: 'Bees pollinate apple blossoms in spring. Without bees, there would be no apples!' },
  bush: { name: 'Serviceberry', fact: 'Birds eat the berries and spread the seeds far away in their droppings.' },
};
