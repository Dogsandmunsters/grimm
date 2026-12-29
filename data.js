/* Grimm prototype: names, numbers and words. Change things here first. */
const DOM = ['lord', 'lady', 'priest', 'wizard'];

const HERO = {
  lord:   { name: 'The Lord',   power: 'Battle',           care: 'Walls',  house: 'Barracks', hp: 130, dmg: 14, rng: 1.8, spd: 3.3, col: '#c22433', lt: 'Knight' },
  lady:   { name: 'The Lady',   power: 'Wisdom',           care: 'Stores', house: 'Hall',     hp: 80,  dmg: 5,  rng: 1.8, spd: 3.7, col: '#2f8a5f', lt: 'Minister' },
  priest: { name: 'The Priest', power: 'Spirituality',     care: 'Health', house: 'Church',   hp: 95,  dmg: 7,  rng: 1.8, spd: 3.3, col: '#d99a10', lt: 'Acolyte' },
  wizard: { name: 'The Wizard', power: 'Secret knowledge', care: 'Lore',   house: 'Tower',    hp: 75,  dmg: 8,  rng: 8,   spd: 3.2, col: '#24599a', lt: null }
};

const SCHOOLS = {
  illusionist:  { name: 'Illusionist',  ab: 'mirage' },
  summoner:     { name: 'Summoner',     ab: 'servant' },
  elementalist: { name: 'Elementalist', ab: 'bolt' }
};

/* Lieutenants of the Lord, Lady and Priest have T.share of the Hero's power; the Wizard's have all of it, in one school. */
const T = {
  decline: 1, labour: 1, share: 1 / 3, clock: 1, foes: 1, company: 3, carry: 2
};
const TUNE = [
  ['decline', 'Decline while a Hero is away', 0, 3, .1, v => v.toFixed(1) + '×'],
  ['labour', 'Clansmen’s rate of work', .3, 3, .1, v => v.toFixed(1) + '×'],
  ['share', 'Power lent to a lieutenant', .1, 1, .01, v => Math.round(v * 100) + '%'],
  ['clock', 'Speed at which threats grow', .2, 3, .1, v => v.toFixed(1) + '×'],
  ['foes', 'Strength of adversaries', .3, 3, .1, v => v.toFixed(1) + '×'],
  ['company', 'Largest company on a quest', 1, 6, 1, v => String(v)],
  ['carry', 'Items each character may carry', 0, 5, 1, v => String(v)]
];

const ABIL = {
  challenge: { name: 'Challenge',  cost: 20, aim: 0, tip: 'Every foe nearby turns on him; for a few seconds he hits twice as hard and shrugs off half of what he takes.' },
  farsight:  { name: 'Far sight',  cost: 15, aim: 1, tip: 'Shows the country around the cursor, parts thorns, and sees through anything that is not what it seems.' },
  words:     { name: 'Fair words', cost: 20, aim: 0, tip: 'Men and beasts nearby stop fighting and listen. The dead do not.' },
  blessing:  { name: 'Blessing',   cost: 20, aim: 0, tip: 'Heals the company and scorches the undead.' },
  mirage:    { name: 'Mirage',     cost: 18, aim: 1, tip: 'A false company at the cursor. Foes attack it until they notice.' },
  servant:   { name: 'Servant',    cost: 22, aim: 1, tip: 'A straw man who fights for half a minute and asks for nothing.' },
  bolt:      { name: 'Bolt',       cost: 14, aim: 1, tip: 'Fire, wind and rain at the cursor. Burns thorns.' }
};
const KIT = { lord: ['challenge'], lady: ['farsight', 'words'], priest: ['blessing'], wizard: ['mirage', 'servant', 'bolt'] };

const ITEMS = {
  boots:   { name: 'Seven-League Boots', val: 45, tip: 'The wearer walks half as fast again.' },
  cap:     { name: 'Cap of Darkness',    val: 50, tip: 'Foes hardly notice the wearer until he strikes.' },
  cloth:   { name: 'Table-Be-Set Cloth', val: 45, tip: 'Out of a fight, the company dines and heals.' },
  cudgel:  { name: 'Cudgel-in-the-Sack', val: 45, tip: 'Leaps out and beats anyone who comes close to the bearer.' },
  lantern: { name: 'Night-Watchman’s Lantern', val: 35, tip: 'Sees farther, most of all in the dark. Shades dislike it.' },
  goose:   { name: 'Feather of the Golden Goose', val: 60, tip: 'A gold coin every few seconds, as long as the bearer is away from home.' },
  wand:    { name: 'Hazel Wand',         val: 40, tip: 'Thorns part for whoever holds it.' },
  spindle: { name: 'The Spindle',        val: 45, tip: 'Now and then, whoever strikes the bearer falls asleep.' },
  flute:   { name: 'The Singing Bone',   val: 45, tip: 'The dead nearby stop to listen, and move at half speed.' },
  cloak:   { name: 'Loden Cloak',        val: 40, tip: 'Turns aside a third of every blow.' },
  penny:   { name: 'Penny for the Ferryman', val: 20, tip: 'If the bearer dies, his fare is paid.' },
  mirror:  { name: 'Honest Mirror',      val: 45, tip: 'Shows things as they are. Rarely thanked for it.' },
  half:    { name: 'Half of a Broken Sword', val: 0, key: 1, tip: 'The hilt end. The Herald of the Sea Goddess left it without a word.' },
  other:   { name: 'The Other Half',     val: 0, key: 1, tip: 'The pointed end.' },
  sword:   { name: 'The Sword of the Sea', val: 200, tip: 'Hits more than twice as hard. What it kills stays dead.' },
  codex:   { name: 'Ancient Codex',      val: 60, key: 1, tip: 'Greek, water-stained, and mostly about fire. Allows a Naphtha Turret.' }
};

const UPG = {
  footings: { d: 'lord', lvl: 1, cost: 50, name: 'Stone Footings', tip: 'Walls crumble half as fast.' },
  steel:    { d: 'lord', lvl: 2, cost: 80, name: 'Good Steel', tip: 'The Lord and his Knights hit a third harder.' },
  gauge_l:  { d: 'lord', lvl: 2, cost: 60, name: 'Trophy Hall', tip: 'The Barracks broadcasts half as much power again.' },
  plough:   { d: 'lady', lvl: 1, cost: 45, name: 'The Plough', tip: 'The fields yield half as much again.' },
  charter:  { d: 'lady', lvl: 2, cost: 75, name: 'Market Charter', tip: 'Trade and prospecting bring in half as much again.' },
  gauge_y:  { d: 'lady', lvl: 2, cost: 60, name: 'The High Table', tip: 'The Hall broadcasts half as much power again.' },
  infirmary:{ d: 'priest', lvl: 1, cost: 50, name: 'Infirmary', tip: 'Everyone at home heals three times as fast.' },
  bell:     { d: 'priest', lvl: 2, cost: 80, name: 'The Great Bell', tip: 'The undead burn when they come near the walls.' },
  gauge_p:  { d: 'priest', lvl: 2, cost: 60, name: 'Relic of St Notburga', tip: 'The Church broadcasts half as much power again.' },
  orrery:   { d: 'wizard', lvl: 1, cost: 55, name: 'Orrery', tip: 'Research goes half as fast again.' },
  gauge_w:  { d: 'wizard', lvl: 2, cost: 60, name: 'Deep Well', tip: 'The Tower broadcasts half as much power again.' },
  watch:    { d: 'x', cost: 70, name: 'Watchtower', tip: 'Sends up balloons to spy out the land.' },
  naphtha:  { d: 'x', cost: 90, need: 'codex', name: 'Naphtha Turret', tip: 'Burns whatever comes at the walls. Needs an ancient codex.' }
};
const GAUGE = { lord: 'gauge_l', lady: 'gauge_y', priest: 'gauge_p', wizard: 'gauge_w' };

const ELDERS = [
  ['Jost', 'm'], ['Marthe', 'f'], ['Wenzel', 'm'], ['Ilse', 'f'], ['Tobias', 'm'], ['Hanne', 'f'],
  ['Emmerich', 'm'], ['Sabine', 'f'], ['Barnaby', 'm'], ['Gudrun', 'f'], ['Corvin', 'm'], ['Lotte', 'f'], ['Matthis', 'm'], ['Odile', 'f']
];

const LAWS = [
  'No one may attack an ally without giving one minute’s notice of breaking off the alliance.',
  'A group that includes a Priest may not kill an enemy who has surrendered.',
  'No hostilities are allowed within the Royal Parks.',
  'A Lady on her own must never be attacked.'
];

const CHAP = {
  1: { name: 'The Forest of Thorns', sub: 'Chapter the first' },
  2: { name: 'The Bones at the Edge of the Map', sub: 'Chapter the second' },
  3: { name: 'The Stolen Sun', sub: 'Chapter the third' }
};

/* ---- geography: one unit is about a pace and a half; x runs east, z runs south ---- */
const MW = 128, MH = 104;
const HOME = { x: 40, z: 66, r: 12, reach: 25, gate: { x: 52, z: 66 } };
const MAG = { x: 111, z: 22, r: 8.5, gate: { x: 102.5, z: 22 } };
const COURT = { x: 119, z: 59 };
const PARK = { x0: 94, z0: 73, x1: 124, z1: 100 };
const FPATH = [[62, 50], [61.5, 41], [56, 33], [57, 26], [65, 20], [66, 12], [62, 5]];
const GLADE = [[57, 27], [47, 24]];
const STONES = [[61.5, 39.5], [56.5, 27.5], [66, 14.5]];
const THORNS = [[61.6, 45], [57.6, 34.5], [62, 21.8], [52, 25.6]];
const RIVER = [[100, 0], [97, 14], [92, 22], [90, 30], [86, 40], [84, 52], [86, 62], [84, 74], [80, 86], [78, 104]];
const BRIDGES = [[86, 62, 4], [90, 30, 4]];
const ROADS = [
  [[52, 66], [62, 66], [74, 64.5], [86, 62], [104, 60], [119, 60]],
  [[62, 66], [62, 50]],
  [[62, 66], [67, 82], [70, 104]],
  [[74, 64.5], [79, 50], [84, 38], [90, 30], [96, 24], [102, 22]]
];
const GRAVES = { x: 24, z: 38 }, BONETOWER = { x: 13, z: 21 }, BARROW = { x: 8, z: 47 }, WELL = { x: 13, z: 93 };

const SUNSPOTS = {
  forest: { x: 47, z: 24, name: 'the glade at the heart of the Forest of Thorns', river: 0, south: 0, dead: 0 },
  barrow: { x: 9, z: 46, name: 'the barrow on the Haunted Plain', river: 0, south: 0, dead: 1 },
  well:   { x: 13, z: 92, name: 'the dry well in the southern wood', river: 0, south: 1, dead: 0 },
  park:   { x: 108, z: 88, name: 'the folly in the Royal Park', river: 1, south: 1, dead: 0 }
};
