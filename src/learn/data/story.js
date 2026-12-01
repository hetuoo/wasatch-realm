// SKYE'S SECRET: a ten-chapter story serial, one chapter a day.
//   Chapter 1 plays on the very first day (the hook). Each chapter ends on a cliffhanger and hides a glowing
//   piece of the Song Feather at a real place; finishing the Daily Trail AND finding that piece unlocks the next
//   chapter (at most one new chapter per day, so there is always something waiting tomorrow).
// Lines are written at a 2nd-grade reading level: the kid reads along while Skye tells it (words light up).
// who: 'story' (narration in Skye's voice), 'skye', 'magnus', 'azure'.  place: a town or peak name from world/towns.js.

export const STORY_TITLE = 'Skye’s Secret';

export const CHAPTERS = [
  {
    title: 'The Night the Lake Glowed',
    art: '🌙🌊✨', sky: ['#14214a', '#3b4f9a'],
    lines: [
      ['story', 'Last night, something strange happened in the valley.'],
      ['story', 'The Great Salt Lake began to glow. It glowed bright blue, like a giant night light.'],
      ['skye', 'I was asleep in my nest when the wind went WHOOSH!'],
      ['skye', 'It blew away my most special thing. My Song Feather.'],
      ['skye', 'My grandma Azure gave it to me. It holds the old songs of this land, from long, long ago.'],
      ['story', 'The feather broke into ten glowing pieces. They flew away in every direction.'],
      ['skye', 'I need a friend to help me find them. A brave friend. A smart friend. Like YOU!'],
    ],
    cliff: 'I saw one piece land in Provo. But when it fell, I saw two shiny black eyes watching from a rooftop...',
    teaser: 'Who was watching? Find the first glowing piece in Provo to find out!',
    // the kindergarten telling (Age Rules: 8 words or fewer a page)
    young: { lines: [['story', 'Last night, the big lake glowed blue!'], ['skye', 'The wind blew my Song Feather away!'], ['skye', 'It broke into ten glowing pieces.'], ['skye', 'Will you help me find them?']], cliff: 'One piece fell in Provo!' },
    clue: { piece: 1, place: 'Provo', name: 'a glowing piece of the Song Feather' },
  },
  {
    title: 'Shiny Black Eyes',
    art: '🐦‍⬛💍🪙', sky: ['#2a3f6e', '#7d9bd6'],
    lines: [
      ['story', 'You found the first piece! It hummed a soft, sweet song.'],
      ['story', 'Then a bird swooped down. He had black and white feathers and a very long tail.'],
      ['magnus', 'Well, well! I am Magnus the Magpie, the greatest collector of shiny things!'],
      ['magnus', 'Those glowing pieces are the shiniest things I have EVER seen. I want them all!'],
      ['skye', 'But they are not yours, Magnus. They are my grandma’s Song Feather!'],
      ['magnus', 'Finders keepers! I bet I can find the next one before you can!'],
    ],
    cliff: 'Magnus zoomed toward Orem with a loud CAW. Is he going to get there first?',
    teaser: 'Race Magnus to the next piece in Orem!',
    // the kindergarten telling (Age Rules: 8 words or fewer a page)
    young: { lines: [['story', 'You found the first piece!'], ['magnus', 'I am Magnus. I love shiny things!'], ['magnus', 'I want all the pieces!'], ['skye', 'No! They are my grandma’s!']], cliff: 'Magnus flew to Orem. Hurry!' },
    clue: { piece: 2, place: 'Orem', name: 'the second piece, before Magnus gets it' },
  },
  {
    title: 'The Song of the Old Lake',
    art: '🌅🌊🏔️', sky: ['#4a6fa5', '#f5b971'],
    lines: [
      ['story', 'You beat Magnus! When you held two pieces together, they began to sing.'],
      ['story', 'And then you saw a picture, like a dream. The whole valley was full of water!'],
      ['skye', 'That is Lake Bonneville! Long ago, it covered this whole land.'],
      ['skye', 'Look at the mountains. See those flat stripes, like steps? Those were its old beaches.'],
      ['story', 'The song faded. Then a note fluttered down from the sky.'],
      ['magnus', 'Roses are red, magpies are smart. Find the next piece where the big mountain starts!'],
    ],
    cliff: 'A riddle! Which big mountain could it be? Skye thinks she knows.',
    teaser: 'Solve Magnus’s riddle at Pleasant Grove, by Mount Timpanogos!',
    // the kindergarten telling (Age Rules: 8 words or fewer a page)
    young: { lines: [['story', 'Two pieces! They sing a song!'], ['skye', 'Long ago, water filled this valley.'], ['skye', 'See the flat steps on the mountains?'], ['skye', 'Those were old beaches!']], cliff: 'The next piece is near the big mountain.' },
    clue: { piece: 3, place: 'Pleasant Grove', name: 'the piece from Magnus’s riddle' },
  },
  {
    title: 'The Empty Nest',
    art: '🪺🍂🌲', sky: ['#5a4a3a', '#c79d55'],
    lines: [
      ['story', 'Under a tree in Pleasant Grove, you found the third piece. And something else.'],
      ['story', 'It was a nest. It was full of buttons, keys, and bottle caps. But nobody was home.'],
      ['skye', 'This must be Magnus’s nest! But why is it so big, for just one bird?'],
      ['story', 'Next to the nest were seven little twigs, in a row. Like seats at a table.'],
      ['skye', 'I think Magnus used to have a big family. Where did they all go?'],
      ['magnus', 'Hey! Get away from my nest! The next piece is mine! It fell in American Fork!'],
    ],
    cliff: 'Magnus looked angry. But Skye thought he also looked a little bit sad.',
    teaser: 'Find the piece in American Fork, and find out Magnus’s secret.',
    // the kindergarten telling (Age Rules: 8 words or fewer a page)
    young: { lines: [['story', 'You found a big nest.'], ['story', 'It is full of shiny things.'], ['skye', 'This is Magnus’s nest!'], ['skye', 'Where is his family?']], cliff: 'The next piece is in American Fork.' },
    clue: { piece: 4, place: 'American Fork', name: 'the piece Magnus is racing to' },
  },
  {
    title: 'Magnus’s Secret',
    art: '🐦‍⬛💧🪶', sky: ['#3a4a6a', '#8aa4c8'],
    lines: [
      ['story', 'This time, Magnus got there first. He held the piece in his beak.'],
      ['skye', 'Magnus, why do you want shiny things so much?'],
      ['story', 'Magnus was quiet for a long time. Then he put the piece down.'],
      ['magnus', 'My family flew south one winter. I was too slow, and I got left behind.'],
      ['magnus', 'I thought, if my nest was the shiniest nest in Utah, they would see it and come back.'],
      ['skye', 'Oh, Magnus. That is not silly. That is brave. Maybe we can help each other.'],
    ],
    cliff: 'Magnus gave back the piece. Then he whispered, “I know where another one is. But it is near the water, and a storm is coming.”',
    teaser: 'Find the piece by the warm springs at Saratoga Springs, before the storm!',
    // the kindergarten telling (Age Rules: 8 words or fewer a page)
    young: { lines: [['skye', 'Magnus, why do you love shiny things?'], ['magnus', 'My family flew away.'], ['magnus', 'I want them to come back.'], ['skye', 'We can help you, Magnus!']], cliff: 'A storm is coming. Hurry!' },
    clue: { piece: 5, place: 'Saratoga Springs', name: 'the piece by the lake, before the storm' },
  },
  {
    title: 'The Storm over Utah Lake',
    art: '⛈️🌊🐟', sky: ['#2b3340', '#5d6b80'],
    lines: [
      ['story', 'Dark clouds rolled over Utah Lake. The wind blew hard. Rain came down fast.'],
      ['story', 'You found the piece just in time, right by the warm springs.'],
      ['skye', 'Look! The piece is showing us something. A fish!'],
      ['skye', 'That is a June sucker. It lives in Utah Lake and nowhere else in the whole world.'],
      ['story', 'Then they heard a cry. CAW! Magnus was stuck in a bush, and the wind was pulling at his wings!'],
      ['skye', 'Hang on, Magnus! We are coming!'],
    ],
    cliff: 'You and Skye raced through the storm. Will you reach Magnus in time?',
    teaser: 'Help Magnus! The next piece is in Springville.',
    // the kindergarten telling (Age Rules: 8 words or fewer a page)
    young: { lines: [['story', 'A big storm came! Rain and wind!'], ['skye', 'Look! The piece shows a fish!'], ['skye', 'The June sucker lives only here.'], ['story', 'Oh no! Magnus is stuck in a bush!']], cliff: 'Hurry to Springville to help Magnus!' },
    clue: { piece: 6, place: 'Springville', name: 'the piece Magnus was trying to reach' },
  },
  {
    title: 'Friends in the Rain',
    art: '🌈🐦🐦‍⬛', sky: ['#5f8fc9', '#ffd6a5'],
    lines: [
      ['story', 'In Springville, you found the piece, and you found Magnus. You pulled the branches apart. He wiggled free!'],
      ['magnus', 'You saved me. Nobody has ever done that for me before.'],
      ['story', 'The storm ended, and a big rainbow stretched over the mountains.'],
      ['magnus', 'Here. I found a piece before you did. I want you to have it.'],
      ['skye', 'Thank you, Magnus! Will you help us find the rest? Friends are better than shiny things.'],
      ['magnus', 'Okay! But only because you two are the shiniest friends I ever had.'],
    ],
    cliff: 'Then all the pieces started to shake. They pointed south, toward Spanish Fork, glowing brighter and brighter...',
    gift: 7,
    teaser: 'What are the pieces pointing at? Follow them to Spanish Fork!',
    // the kindergarten telling (Age Rules: 8 words or fewer a page)
    young: { lines: [['story', 'You helped Magnus get free!'], ['magnus', 'Thank you! You saved me!'], ['story', 'A big rainbow came out.'], ['magnus', 'Let’s be friends!']], cliff: 'The pieces point to Spanish Fork!' },
    clue: { piece: 8, place: 'Spanish Fork', name: 'the piece the others are pointing to' },
  },
  {
    title: 'Grandma Azure',
    art: '👵🐦💙', sky: ['#3a6aa0', '#bfe3ff'],
    lines: [
      ['story', 'In Spanish Fork, a little old bluebird was waiting on a fence post.'],
      ['skye', 'Grandma Azure! You came!'],
      ['azure', 'Hello, my little Skye. I felt the pieces singing, so I flew all the way here.'],
      ['azure', 'The Song Feather remembers this land. The lake, the animals, the people who came before.'],
      ['azure', 'If we lose it, those memories fade away. That is why the lake glowed. It was calling for help.'],
      ['azure', 'Two pieces are left. One is up high, in the pine trees near Sundance.'],
    ],
    cliff: 'Grandma Azure looked worried. “And the last piece,” she said, “fell somewhere I cannot reach.”',
    teaser: 'Climb up to Sundance to find the ninth piece!',
    // the kindergarten telling (Age Rules: 8 words or fewer a page)
    young: { lines: [['skye', 'Grandma Azure! You came!'], ['azure', 'Hello, my little Skye.'], ['azure', 'The feather keeps old memories.'], ['azure', 'Only two pieces are left.']], cliff: 'One is high up at Sundance.' },
    clue: { piece: 9, place: 'Sundance', name: 'the ninth piece, high in the pines' },
  },
  {
    title: 'The Ninth Piece',
    art: '🌲🌲⭐', sky: ['#1f3a2e', '#6fa58a'],
    lines: [
      ['story', 'High in the pines at Sundance, you found the ninth piece, tangled in a branch.'],
      ['story', 'Now the feather was almost whole. It sang a long, beautiful song.'],
      ['skye', 'I can hear it! It is singing about the old lake, and the gulls, and the bees.'],
      ['magnus', 'It is the shiniest song I ever heard. But one piece is still missing.'],
      ['azure', 'The last piece went back to where the glow began. The Great Salt Lake.'],
      ['skye', 'Then that is where we go. All of us. Together.'],
    ],
    cliff: 'Far away, out on the salty water, something glowed blue. It was waiting for them.',
    teaser: 'The final piece waits at the Saltair Ruins on the Great Salt Lake!',
    // the kindergarten telling (Age Rules: 8 words or fewer a page)
    young: { lines: [['story', 'You found the ninth piece!'], ['story', 'The feather sings a long song.'], ['magnus', 'One piece is still missing.'], ['skye', 'Let’s go together!']], cliff: 'The last piece is at the salty lake.' },
    clue: { piece: 10, place: 'Saltair Ruins', name: 'the LAST piece of the Song Feather' },
  },
  {
    title: 'The Song Feather',
    art: '🪶🌊🎶', sky: ['#4a3a8a', '#ffb3d1'],
    lines: [
      ['story', 'At the edge of the Great Salt Lake, you picked up the last glowing piece.'],
      ['story', 'All ten pieces flew together. FLASH! The Song Feather was whole again!'],
      ['story', 'The lake glowed one more time, and then it went calm and quiet.'],
      ['azure', 'You did it. The memories of this land are safe, because of you.'],
      ['magnus', 'And look! Up in the sky! It is my family! They saw the light and came back!'],
      ['skye', 'You helped me, and you helped Magnus too. You are the best friend a bird could have.'],
      ['skye', 'Here. This is a feather of your very own. You are now a Keeper of the Song!'],
    ],
    cliff: 'But as the sun went down, the Song Feather began to hum a brand new song. A song nobody had ever heard before...',
    teaser: 'The End of Season One. A new adventure is coming!',
    // the kindergarten telling (Age Rules: 8 words or fewer a page)
    young: { lines: [['story', 'You found the last piece!'], ['story', 'FLASH! The feather is whole again!'], ['magnus', 'Look! My family came back!'], ['skye', 'You are my best friend!'], ['skye', 'Here is a feather just for you!']], cliff: 'The feather hums a brand new song...' },
    clue: null,
  },
];

// Lines Skye says around the story (also pre-recorded)
export const STORY_LINES = {
  hook: 'Something amazing happened last night. Want to hear my secret?',
  hookY: 'Hi! I’m Skye! Want to hear a secret?',   // K/1st: the whole first hello in 8 words
  newChapter: 'A new chapter of my secret is ready! Want to hear it?',
  waitClue: 'Let’s find the next glowing piece first. Then I can tell you more of the story!',
  tomorrow: 'That’s all for today! Come back tomorrow for the next chapter.',
  foundPiece: 'You found a piece of my Song Feather! Thank you, thank you!',
  followFeather: 'I can feel the next piece! Follow me!',
};
