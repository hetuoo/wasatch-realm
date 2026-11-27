// The Sticker Book: collectible stickers, each with a true, kid-sized fact that Skye reads aloud.
// Rarity only changes how dramatic the reveal is (glow colour + sound); every sticker can be earned by playing.
// Sets: complete one for a bonus.  Story stickers come only from Skye's Secret (one per feather found).

export const RARITY = {
  common: { label: 'Common', color: '#5aaaf0', weight: 6 },
  rare: { label: 'Rare', color: '#a46bff', weight: 3 },
  epic: { label: 'Epic', color: '#ffb800', weight: 1 },
};

export const SETS = [
  { id: 'symbols', name: 'Utah Symbols', icon: '🐝' },
  { id: 'wild', name: 'Wild Utah', icon: '🦌' },
  { id: 'places', name: 'Amazing Places', icon: '🏔️' },
  { id: 'story', name: 'Skye’s Secret', icon: '🪶' },
];

export const STICKERS = [
  // ---- Utah Symbols
  { id: 'honeybee', set: 'symbols', icon: '🐝', name: 'Honeybee', r: 'common', fact: 'The honeybee is Utah’s state insect. That’s why Utah is called the Beehive State!' },
  { id: 'gull', set: 'symbols', icon: '🕊️', name: 'California Gull', r: 'rare', fact: 'The California gull is Utah’s state bird. Long ago, gulls ate the crickets that were eating the pioneers’ crops.' },
  { id: 'sego', set: 'symbols', icon: '🌷', name: 'Sego Lily', r: 'common', fact: 'The sego lily is Utah’s state flower. Hungry pioneers once dug up its bulbs to eat.' },
  { id: 'aspen', set: 'symbols', icon: '🌳', name: 'Quaking Aspen', r: 'rare', fact: 'The quaking aspen is Utah’s state tree. Its leaves shake and quiver in the tiniest breeze.' },
  { id: 'trout', set: 'symbols', icon: '🐟', name: 'Cutthroat Trout', r: 'common', fact: 'The Bonneville cutthroat trout is Utah’s state fish. It has a red stripe under its chin.' },
  { id: 'cherry', set: 'symbols', icon: '🍒', name: 'Tart Cherry', r: 'common', fact: 'The tart cherry is Utah’s state fruit. Lots of cherry orchards grow in Utah County.' },
  { id: 'elk', set: 'symbols', icon: '🦌', name: 'Rocky Mountain Elk', r: 'rare', fact: 'The elk is Utah’s state animal. A bull elk’s antlers can be as wide as a door!' },
  { id: 'raptor', set: 'symbols', icon: '🦖', name: 'Utahraptor', r: 'epic', fact: 'The Utahraptor is Utah’s state dinosaur. It had a giant curved claw on each foot.' },
  { id: 'topaz', set: 'symbols', icon: '💎', name: 'Topaz', r: 'epic', fact: 'Topaz is Utah’s state gem. You can find it in the desert at a place called Topaz Mountain.' },
  { id: 'copper', set: 'symbols', icon: '🟠', name: 'Copper', r: 'rare', fact: 'Copper is Utah’s state mineral. It is used to make wires that carry electricity.' },
  { id: 'dutchoven', set: 'symbols', icon: '🍲', name: 'Dutch Oven', r: 'common', fact: 'The Dutch oven is Utah’s state cooking pot. Pioneers cooked stew and bread in it over a fire.' },
  { id: 'jello', set: 'symbols', icon: '🟩', name: 'Jell-O', r: 'rare', fact: 'Jell-O is Utah’s official state snack. Utah eats a lot of it!' },

  // ---- Wild Utah
  { id: 'muledeer', set: 'wild', icon: '🦌', name: 'Mule Deer', r: 'common', fact: 'Mule deer got their name from their big ears, which look like a mule’s ears.' },
  { id: 'goat', set: 'wild', icon: '🐐', name: 'Mountain Goat', r: 'rare', fact: 'Mountain goats have soft, grippy pads on their hooves, so they can climb steep cliffs.' },
  { id: 'moose', set: 'wild', icon: '🫎', name: 'Moose', r: 'rare', fact: 'The moose is the biggest kind of deer in the world. Some live in Utah’s high forests.' },
  { id: 'bear', set: 'wild', icon: '🐻', name: 'Black Bear', r: 'rare', fact: 'Black bears are not always black. Some are brown or even cinnamon colored!' },
  { id: 'cougar', set: 'wild', icon: '🐆', name: 'Cougar', r: 'epic', fact: 'A cougar is also called a mountain lion or a puma. It is very good at hiding.' },
  { id: 'rattler', set: 'wild', icon: '🐍', name: 'Rattlesnake', r: 'common', fact: 'A rattlesnake’s rattle is made of the same stuff as your fingernails.' },
  { id: 'jackrabbit', set: 'wild', icon: '🐇', name: 'Jackrabbit', r: 'common', fact: 'A jackrabbit’s giant ears help it stay cool on hot days.' },
  { id: 'eagle', set: 'wild', icon: '🦅', name: 'Bald Eagle', r: 'epic', fact: 'Bald eagles fly to Utah in the winter to catch fish where the water doesn’t freeze.' },
  { id: 'brineshrimp', set: 'wild', icon: '🦐', name: 'Brine Shrimp', r: 'rare', fact: 'Tiny brine shrimp live in the Great Salt Lake. Millions of birds come to eat them.' },
  { id: 'coyote', set: 'wild', icon: '🐺', name: 'Coyote', r: 'common', fact: 'Coyotes talk to each other with yips and howls, mostly at night.' },
  { id: 'turkey', set: 'wild', icon: '🦃', name: 'Wild Turkey', r: 'common', fact: 'Wild turkeys can fly short distances, and they sleep up in trees at night.' },
  { id: 'junesucker', set: 'wild', icon: '🐠', name: 'June Sucker', r: 'epic', fact: 'The June sucker is a fish that lives only in Utah Lake and nowhere else in the world.' },

  // ---- Amazing Places
  { id: 'timp', set: 'places', icon: '🏔️', name: 'Mount Timpanogos', r: 'rare', fact: 'Mount Timpanogos is 11,752 feet tall. Inside it there are caves full of sparkly rock.' },
  { id: 'nebo', set: 'places', icon: '⛰️', name: 'Mount Nebo', r: 'rare', fact: 'Mount Nebo is the tallest mountain in the whole Wasatch Range.' },
  { id: 'saltlake', set: 'places', icon: '🌊', name: 'Great Salt Lake', r: 'common', fact: 'The Great Salt Lake is saltier than the ocean, so you float really easily in it.' },
  { id: 'utahlake', set: 'places', icon: '🏞️', name: 'Utah Lake', r: 'common', fact: 'Utah Lake is a big freshwater lake. Its water flows north into the Great Salt Lake.' },
  { id: 'bonneville', set: 'places', icon: '🌅', name: 'Lake Bonneville', r: 'epic', fact: 'Long ago a giant lake called Lake Bonneville covered this whole valley. You can still see its old shorelines on the mountains.' },
  { id: 'bingham', set: 'places', icon: '🕳️', name: 'Bingham Canyon Mine', r: 'rare', fact: 'Bingham Canyon Mine is one of the biggest holes people have ever dug on Earth.' },
  { id: 'saltair', set: 'places', icon: '🏛️', name: 'Saltair', r: 'rare', fact: 'Saltair was a fancy resort by the Great Salt Lake where people came to dance and swim.' },
  { id: 'spike', set: 'places', icon: '🚂', name: 'The Golden Spike', r: 'epic', fact: 'In 1869, the first railroad across America was finished in Utah with a golden spike.' },
  { id: 'ponyexpress', set: 'places', icon: '🐎', name: 'Pony Express', r: 'rare', fact: 'Pony Express riders raced across Utah carrying mail on horseback, changing horses every few miles.' },
  { id: 'alta', set: 'places', icon: '❄️', name: 'Alta', r: 'common', fact: 'Alta gets so much snow that it can pile up over 40 feet in one winter.' },
  { id: 'dinobones', set: 'places', icon: '🦴', name: 'Dinosaur Wall', r: 'epic', fact: 'At Dinosaur National Monument you can see real dinosaur bones still stuck in a wall of rock.' },
  { id: 'sundance', set: 'places', icon: '🌲', name: 'Sundance', r: 'common', fact: 'Sundance sits in a canyon at the foot of Mount Timpanogos, surrounded by tall pines.' },

  // ---- Skye's Secret (story only: one for each Song Feather piece found)
  ...Array.from({ length: 10 }, (_, i) => ({ id: `feather${i + 1}`, set: 'story', icon: '🪶', name: `Song Feather piece ${i + 1}`, r: i === 9 ? 'epic' : 'rare', story: true, fact: '' })),
];

export const STICKER = Object.fromEntries(STICKERS.map((s) => [s.id, s]));

// Skye's hats. `from` says how a hat is earned (shown in the wardrobe while it is still locked).
export const HATS = [
  { id: 'none', name: 'No hat', icon: '🐦', from: '' },
  { id: 'party', name: 'Party Hat', icon: '🥳', from: 'A welcome gift' },
  { id: 'flower', name: 'Flower Crown', icon: '🌸', from: '3-day streak' },
  { id: 'cowboy', name: 'Cowboy Hat', icon: '🤠', from: '7-day streak' },
  { id: 'wizard', name: 'Wizard Hat', icon: '🧙', from: '14-day streak' },
  { id: 'crown', name: 'Golden Crown', icon: '👑', from: '30-day streak' },
  { id: 'beanie', name: 'Cozy Beanie', icon: '🧶', from: 'Treasure chests', chest: true },
  { id: 'grad', name: 'Scholar Cap', icon: '🎓', from: 'Treasure chests', chest: true },
  { id: 'pirate', name: 'Pirate Hat', icon: '🏴‍☠️', from: 'Treasure chests', chest: true },
  { id: 'chef', name: 'Chef Hat', icon: '👨‍🍳', from: 'Treasure chests', chest: true },
  { id: 'songfeather', name: 'The Song Feather', icon: '🪶', from: 'Finish Skye’s Secret' },
];
export const HAT = Object.fromEntries(HATS.map((h) => [h.id, h]));

export const STREAK_GIFTS = { 3: { hat: 'flower' }, 7: { hat: 'cowboy', shield: 1 }, 14: { hat: 'wizard', shield: 1 }, 21: { shield: 1 }, 30: { hat: 'crown', shield: 1 }, 50: { shield: 1 }, 100: { shield: 2 } };
