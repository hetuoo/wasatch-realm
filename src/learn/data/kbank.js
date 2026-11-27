// Kindergarten science and social studies (Utah SEEd K and Social Studies K, see reference/utah-k-standards.md).
// Every question is spoken; every answer starts with a picture. Three answers at most.
// { q, a, w: [wrong], why }
export const KBANK = {
  'k.weather': [
    [ // K.1.1 local weather
      { q: 'Water is falling from the clouds. What is the weather?', a: '🌧️ Rainy', w: ['☀️ Sunny', '❄️ Snowy'], why: 'When water falls from the clouds, it is rainy.' },
      { q: 'The sun is out and there are no clouds. What is the weather?', a: '☀️ Sunny', w: ['🌧️ Rainy', '🌫️ Foggy'], why: 'When the sun shines and the sky is clear, it is sunny.' },
      { q: 'The trees are bending and leaves are flying. What is the weather?', a: '💨 Windy', w: ['☀️ Sunny and still', '🌧️ Rainy'], why: 'Moving air is wind. It makes trees bend.' },
      { q: 'Little white flakes fall and it is very cold. What is the weather?', a: '❄️ Snowy', w: ['☀️ Sunny', '🌧️ Rainy'], why: 'Snow falls when it is very cold.' },
      { q: 'Which season is usually the coldest?', a: '⛄ Winter', w: ['🌻 Summer', '🌷 Spring'], why: 'Winter is the coldest season. In Utah it often snows.' },
      { q: 'Which season is usually the hottest?', a: '🌻 Summer', w: ['⛄ Winter', '🍂 Fall'], why: 'Summer is the hottest season.' },
    ],
    [ // K.1.2 weather and what people do
      { q: 'It is snowing outside. What should you wear?', a: '🧥 A warm coat', w: ['🩳 Shorts', '🩴 Flip flops'], why: 'A warm coat keeps you warm in the snow.' },
      { q: 'It is raining. What helps you stay dry?', a: '☂️ An umbrella', w: ['🕶️ Sunglasses', '🧢 A cap'], why: 'An umbrella keeps the rain off you.' },
      { q: 'It is a very hot, sunny day. What should you bring?', a: '💧 Water to drink', w: ['🧤 Mittens', '🧣 A scarf'], why: 'On hot days your body needs lots of water.' },
      { q: 'You hear thunder and see lightning. What should you do?', a: '🏠 Go inside', w: ['🌳 Stand under a tree', '🏊 Go swimming'], why: 'When there is thunder and lightning, the safest place is inside.' },
      { q: 'The weather report says a big snowstorm is coming. What should your family do?', a: '🏠 Stay home and stay warm', w: ['🏖️ Go to the beach', '🩳 Wear shorts'], why: 'In a big storm it is safest to stay home and keep warm.' },
    ],
    [ // K.1.3 / K.1.4 sunlight warms things; making shade
      { q: 'Which slide feels hotter on a sunny day?', a: '☀️ The slide in the sun', w: ['🌳 The slide in the shade'], why: 'Sunlight warms things up. Things in the sun get hotter.' },
      { q: 'When is the sidewalk the warmest?', a: '☀️ In the afternoon', w: ['🌙 At night', '🌅 Very early morning'], why: 'The sun warms the ground all day, so it is warmest in the afternoon.' },
      { q: 'What could make shade on a sunny playground?', a: '⛱️ A big umbrella', w: ['🪞 A mirror', '💡 A lamp'], why: 'An umbrella blocks the sunlight and makes shade.' },
      { q: 'Your sandbox gets too hot in the sun. What could help?', a: '🌳 Plant a tree next to it', w: ['🔥 Build a fire', '☀️ Move it into more sun'], why: 'A tree makes shade, and shade keeps things cooler.' },
      { q: 'Where is a cooler place to sit on a hot day?', a: '🌳 In the shade', w: ['☀️ In the sun', '🛝 On a hot slide'], why: 'Shade blocks the sun, so it is cooler.' },
    ],
  ],
  'k.living': [
    [ // K.2.1 needs
      { q: 'What do plants need to grow?', a: '💧 Water and sunlight', w: ['🍬 Candy', '📺 Television'], why: 'Plants need water, light, air and soil to grow.' },
      { q: 'What do all animals need to live?', a: '🍎 Food and water', w: ['🧸 Toys', '👟 Shoes'], why: 'All animals need food, water and air.' },
      { q: 'What does a rabbit eat?', a: '🥕 Plants, like carrots and grass', w: ['🐟 Fish', '🪨 Rocks'], why: 'Rabbits eat plants.' },
      { q: 'What does a bird need to fly?', a: '🪽 Wings', w: ['🦶 Flippers', '🐚 A shell'], why: 'Birds use their wings to fly.' },
      { q: 'A plant is put in a dark closet for a long time. What happens?', a: '🥀 It gets weak and droopy', w: ['🌻 It grows big and strong', '🌈 It turns into a rainbow'], why: 'Plants need light. Without light they get weak.' },
    ],
    [ // K.2.2 where they live
      { q: 'Where does a fish live?', a: '🌊 In water', w: ['🌳 In a tree', '🏜️ In the dry desert'], why: 'Fish live in water. They breathe with gills.' },
      { q: 'Where does a bird often build its nest?', a: '🌳 In a tree', w: ['🌊 Under the water', '🕳️ Deep in a cave'], why: 'Many birds build nests in trees.' },
      { q: 'Which animal lives in the cold snow and ice?', a: '🐧 A penguin', w: ['🐪 A camel', '🐒 A monkey'], why: 'Penguins live where it is very cold.' },
      { q: 'Which animal lives in the hot, dry desert?', a: '🐪 A camel', w: ['🐧 A penguin', '🐟 A fish'], why: 'Camels can live in the hot, dry desert.' },
      { q: 'Where does a bee live?', a: '🐝 In a hive', w: ['🌊 In a lake', '🐚 In a shell'], why: 'Bees live together in a hive.' },
      { q: 'A deer lives in the forest. Why?', a: '🌿 It finds plants to eat there', w: ['🍕 It finds pizza there', '🏊 It likes to swim'], why: 'Animals live where they can find the food they need.' },
    ],
    [ // K.2.3 / K.2.4 living things change their surroundings
      { q: 'Which animal builds a dam in a river?', a: '🦫 A beaver', w: ['🐟 A fish', '🦆 A duck'], why: 'Beavers cut sticks with their teeth and build dams.' },
      { q: 'A squirrel digs a hole. Why?', a: '🌰 To hide food for later', w: ['🏊 To go swimming', '😴 To make a bed for a fish'], why: 'Squirrels bury nuts to eat later.' },
      { q: 'Tree roots can crack a sidewalk. Why?', a: '🌳 The roots grow bigger and push', w: ['💧 The roots are wet', '🎵 The tree sings'], why: 'As roots grow, they push hard on the ground around them.' },
      { q: 'A plant by the window leans toward the glass. Why?', a: '☀️ It grows toward the light', w: ['🌙 It wants to see the moon', '💨 The wind pushed it'], why: 'Plants grow toward the light they need.' },
      { q: 'How can people help animals and plants?', a: '♻️ Recycle and keep places clean', w: ['🗑️ Throw trash on the ground', '🪓 Cut down every tree'], why: 'Recycling and keeping places clean helps living things.' },
    ],
  ],
  'k.push': [
    [ // K.3.1 push or pull
      { q: 'You open a drawer. Is that a push or a pull?', a: '🫳 A pull', w: ['🫸 A push'], why: 'You move the drawer toward you. That is a pull.' },
      { q: 'You kick a ball. Is that a push or a pull?', a: '🫸 A push', w: ['🫳 A pull'], why: 'A kick pushes the ball away from you.' },
      { q: 'A dog pulls on its leash. Which way does the leash move?', a: '🐕 Toward the dog', w: ['🧍 Toward the person', '⬆️ Straight up'], why: 'A pull moves things toward the one pulling.' },
      { q: 'You push a swing. What happens?', a: '➡️ It moves away from you', w: ['⬅️ It moves toward you', '🛑 It does not move'], why: 'A push moves things away from you.' },
      { q: 'You pull a wagon. Which way does it go?', a: '⬅️ Toward you', w: ['➡️ Away from you', '⬇️ Into the ground'], why: 'A pull brings things toward you.' },
    ],
    [ // K.3.1 / K.3.2 strength and direction (asked separately)
      { q: 'A little push or a big push: which makes a ball roll farther?', a: '💪 A big push', w: ['🤏 A little push'], why: 'A bigger push makes things move farther and faster.' },
      { q: 'You want to knock down a tall block tower with a ball. What kind of push?', a: '💪 A strong push', w: ['🤏 A tiny push', '✋ No push at all'], why: 'A strong push gives the ball more power to knock things down.' },
      { q: 'A ball is rolling toward you. How can you stop it?', a: '✋ Put your hand in front of it', w: ['🎶 Sing to it', '👀 Look at it'], why: 'Pushing against the ball stops it.' },
      { q: 'You push a toy car to the left. Which way does it go?', a: '⬅️ To the left', w: ['➡️ To the right', '⬆️ Up into the sky'], why: 'Things move the way you push them.' },
      { q: 'You want the ball to go into the goal. What should you change?', a: '🎯 Which way you kick it', w: ['🎨 The color of the ball', '👟 The color of your shoes'], why: 'The direction of your kick changes where the ball goes.' },
    ],
  ],
  'k.history': [
    [ // K.1.1 long ago and today
      { q: 'Long ago, people used candles for light. What do we use now?', a: '💡 Light bulbs', w: ['🕯️ Only candles', '🔥 Campfires in the house'], why: 'Today we use electric light bulbs.' },
      { q: 'Long ago, people rode horses to town. What do many people use now?', a: '🚗 Cars', w: ['🐴 Only horses', '🦕 Dinosaurs'], why: 'Today many people drive cars.' },
      { q: 'Which one is from long ago?', a: '🪔 An oil lamp', w: ['📱 A phone', '💻 A computer'], why: 'Oil lamps were used long ago, before electric lights.' },
      { q: 'Long ago, how did many families get food?', a: '🌾 They grew it on farms', w: ['🛒 Big grocery stores', '📦 Ordering online'], why: 'Long ago many families grew their own food.' },
      { q: 'Long ago, how did people make clothes?', a: '🧵 They sewed them by hand', w: ['🏬 They bought them online', '🤖 Robots made them'], why: 'Long ago, most clothes were sewn by hand.' },
    ],
    [ // K.1.2 people we remember
      { q: 'Abraham Lincoln was a president. Why do we remember him?', a: '🤝 He was honest and helped end slavery', w: ['🏀 He played basketball', '🎤 He was a singer'], why: 'Abraham Lincoln was called Honest Abe. He helped end slavery.' },
      { q: 'George Washington was the first...', a: '🏛️ President of the United States', w: ['🚀 Astronaut', '⚽ Soccer player'], why: 'George Washington was the first president of the United States.' },
      { q: 'Martin Luther King Jr. worked to make laws...', a: '⚖️ Fair for everyone', w: ['🍦 About ice cream', '🚗 About fast cars'], why: 'Dr. King worked so all people would be treated fairly.' },
      { q: 'Clara Barton started the Red Cross. What does the Red Cross do?', a: '🩹 Helps people who are hurt', w: ['🎨 Paints pictures', '🍕 Makes pizza'], why: 'The Red Cross helps people who are hurt or in trouble.' },
      { q: 'Rosa Parks would not give up her seat on a bus. She was...', a: '🦁 Brave', w: ['😴 Sleepy', '😠 Mean'], why: 'Rosa Parks bravely stood up for what was fair.' },
    ],
    [ // K.1.3 families
      { q: 'You feel sad. How can your family help?', a: '🤗 Give you a hug', w: ['🚪 Close the door on you', '🙈 Ignore you'], why: 'Families help each other when someone is sad.' },
      { q: 'You are sick. What can your family do?', a: '🛏️ Take care of you', w: ['🏃 Make you run a race', '🍭 Give you only candy'], why: 'Families care for each other when someone is sick.' },
      { q: 'You are hungry. What can your family give you?', a: '🥪 Healthy food', w: ['🧦 A sock', '🪨 A rock'], why: 'Families give each other food.' },
      { q: 'Grandma tells stories about when she was little. That is your family’s...', a: '📖 History', w: ['🌦️ Weather', '🔢 Math'], why: 'Stories about your family long ago are your family history.' },
    ],
  ],
  'k.maps': [
    [ // K.2.3 features
      { q: 'Which one is a mountain?', a: '⛰️ The tall, pointy land', w: ['🌊 The water', '🛣️ The road'], why: 'A mountain is very tall land.' },
      { q: 'Which one is a lake?', a: '🌊 Water with land all around it', w: ['⛰️ A tall pointy hill', '🌲 A forest'], why: 'A lake is water with land around it, like Utah Lake.' },
      { q: 'What do cars drive on?', a: '🛣️ A road', w: ['🌊 A river', '⛰️ A mountain peak'], why: 'Cars drive on roads.' },
      { q: 'Which one is a river?', a: '🏞️ Water that flows in a long line', w: ['⛰️ A tall mountain', '🏠 A house'], why: 'A river is water that flows across the land.' },
      { q: 'Look up at the big mountains near your town. In Utah, they are called the...', a: '⛰️ Wasatch Mountains', w: ['🌊 Pacific Ocean', '🏜️ Sahara Desert'], why: 'The Wasatch Mountains are next to Salt Lake City and Provo.' },
    ],
    [ // K.2.1 / K.2.2 maps and globes
      { q: 'Which one is a model of the whole Earth?', a: '🌍 A globe', w: ['⚽ A soccer ball', '🍊 An orange'], why: 'A globe is a round model of the Earth.' },
      { q: 'On a globe, what do the blue parts show?', a: '🌊 Water', w: ['⛰️ Mountains', '🏙️ Cities'], why: 'Blue on a map or globe shows water.' },
      { q: 'What does a map show?', a: '🗺️ Where places are', w: ['🎵 Songs', '🍰 Recipes'], why: 'A map is a picture of a place from above. It shows where things are.' },
      { q: 'On a map, what does a little 🏫 picture mean?', a: '🏫 A school', w: ['🏥 A hospital', '🌳 A park'], why: 'Little pictures on a map stand for real places.' },
      { q: 'You want to find the library in town. What can help?', a: '🗺️ A map of the town', w: ['📅 A calendar', '🕐 A clock'], why: 'A map shows you where places are.' },
    ],
    [ // K.2.4 left, right, between
      { q: 'Raise your hand that you wave hello with. Most people use their...', a: '✋ Right hand', w: ['🦶 Right foot', '👃 Nose'], why: 'Most people wave with their right hand.' },
      { q: '🏠 🌳 🏫  What is between the house and the school?', a: '🌳 The tree', w: ['🏠 The house', '🏫 The school'], why: 'Between means in the middle. The tree is in the middle.' },
      { q: '🐶 🐱  The dog is on the left. Where is the cat?', a: '➡️ On the right', w: ['⬅️ On the left', '⬆️ On top'], why: 'The cat is on the other side, the right.' },
      { q: '🍎 🍌 🍇  What is on the far left?', a: '🍎 The apple', w: ['🍌 The banana', '🍇 The grapes'], why: 'We read from left to right. The apple comes first, on the left.' },
      { q: '⭐ 🌙 ☀️  What is between the star and the sun?', a: '🌙 The moon', w: ['⭐ The star', '☀️ The sun'], why: 'The moon is in the middle.' },
    ],
  ],
  'k.helpers': [
    [ // K.3.3 helpers
      { q: 'Who puts out fires?', a: '🚒 A firefighter', w: ['🧑‍🍳 A cook', '📮 A mail carrier'], why: 'Firefighters put out fires and keep us safe.' },
      { q: 'Who brings letters to your house?', a: '📮 A mail carrier', w: ['🚒 A firefighter', '👩‍⚕️ A doctor'], why: 'Mail carriers bring letters and packages.' },
      { q: 'Who helps you when you are sick?', a: '👩‍⚕️ A doctor', w: ['👨‍🌾 A farmer', '🚌 A bus driver'], why: 'Doctors and nurses help sick people get better.' },
      { q: 'Who helps you learn to read?', a: '👩‍🏫 A teacher', w: ['🚒 A firefighter', '🧑‍🔧 A mechanic'], why: 'Teachers help children learn.' },
      { q: 'Who grows food for us to eat?', a: '👨‍🌾 A farmer', w: ['👮 A police officer', '📮 A mail carrier'], why: 'Farmers grow fruits, vegetables and grains.' },
      { q: 'Who helps keep people safe and helps when you are lost?', a: '👮 A police officer', w: ['🧑‍🍳 A cook', '🎨 A painter'], why: 'Police officers keep people safe.' },
    ],
    [ // K.3.1 / K.3.2 rules and kindness
      { q: 'At school we walk in the hallway. Why?', a: '🚶 So nobody gets hurt', w: ['🐢 Because walking is slow', '😴 To make us sleepy'], why: 'Walking keeps everyone safe.' },
      { q: 'You broke a cup by accident. What is the honest thing to do?', a: '🗣️ Tell a grown-up', w: ['🙈 Hide it', '👉 Blame your friend'], why: 'Being honest means telling the truth, even when it is hard.' },
      { q: 'A friend falls down on the playground. What can you do?', a: '🤝 Help them up', w: ['😂 Laugh at them', '🏃 Run away'], why: 'Kind friends help each other.' },
      { q: 'Everyone wants a turn on the swing. What is fair?', a: '🔄 Take turns', w: ['🙅 Never get off', '😠 Push others away'], why: 'Taking turns is fair. Everyone gets a chance.' },
      { q: 'Why do we stop at a red light?', a: '🛑 To stay safe', w: ['🎨 Because red is pretty', '🎶 To sing a song'], why: 'Traffic rules keep people safe.' },
    ],
    [ // K.3.4 symbols
      { q: 'Which bird is a symbol of the United States?', a: '🦅 The bald eagle', w: ['🦆 A duck', '🐧 A penguin'], why: 'The bald eagle is a symbol of the United States.' },
      { q: 'When we say the Pledge of Allegiance, where do we put our right hand?', a: '❤️ Over our heart', w: ['🙌 Up in the air', '🦶 On our foot'], why: 'We put our right hand over our heart to show respect.' },
      { q: 'What is on Utah’s flag and is Utah’s symbol for working hard?', a: '🐝 A beehive', w: ['🦕 A dinosaur', '🍕 A pizza'], why: 'The beehive stands for hard work. Utah is the Beehive State.' },
      { q: 'What colors are on the flag of the United States?', a: '❤️🤍💙 Red, white and blue', w: ['💚💛 Green and yellow', '🖤🧡 Black and orange'], why: 'The United States flag is red, white and blue.' },
    ],
  ],
  'k.needs': [
    [ // K.4.1 needs and wants
      { q: 'Which one is a NEED? Something you must have.', a: '🥪 Food', w: ['🎮 A video game', '🧸 A teddy bear'], why: 'Everyone needs food. A game is a want.' },
      { q: 'Which one is a WANT? Something nice, but you can live without it.', a: '🍦 Ice cream', w: ['💧 Water', '🏠 A home'], why: 'Ice cream is a treat. It is a want.' },
      { q: 'Which one is a need?', a: '🧥 Warm clothes', w: ['🎈 A balloon', '🪀 A yo-yo'], why: 'People need clothes to stay warm.' },
      { q: 'Which one is a want?', a: '🎠 A ride on a carousel', w: ['💧 Clean water', '🍎 Healthy food'], why: 'A carousel ride is fun, but you do not need it to live.' },
      { q: 'Everybody needs a safe place to live. That is a...', a: '🏠 Home', w: ['🎢 Roller coaster', '🎁 Present'], why: 'A home is a need.' },
    ],
    [ // K.4.2 / K.4.3 work, saving, sharing
      { q: 'A farmer grows wheat. What can people make from it?', a: '🍞 Bread', w: ['🚗 Cars', '👟 Shoes'], why: 'Wheat is ground into flour to make bread.' },
      { q: 'You want a bike next summer. What should you do with your money?', a: '🐷 Save it in a piggy bank', w: ['🍬 Spend it all on candy today', '🗑️ Throw it away'], why: 'Saving money a little at a time helps you buy something big later.' },
      { q: 'Your friend has no snack. You have two cookies. What could you do?', a: '🍪 Share one', w: ['😋 Eat both in front of them', '🙈 Hide them'], why: 'Sharing is one good way to use what you have.' },
      { q: 'Why do grown-ups go to work?', a: '💵 To earn money for the family’s needs', w: ['🎈 To buy only balloons', '😴 To take naps'], why: 'People work to earn money for food, a home and other needs.' },
      { q: 'A baker bakes bread. Who does that help?', a: '👨‍👩‍👧 People who need food', w: ['🐟 Fish in the lake', '🚀 Rockets'], why: 'Bakers make food that people buy and eat.' },
    ],
  ],
};
