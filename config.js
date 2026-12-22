// ============================================================================
// KINGDOMS OF WAR — Global Configuration, Data Tables & Presets
// ============================================================================

window.KOW = window.KOW || {};

KOW.CONFIG = {
  WORLD_SIZE: 1800,
  WORLD_HALF: 900,
  WATER_LEVEL: -0.35,
  GRAVITY: 26,
  DAY_LENGTH_SEC: 240,
  MAX_SOLDIERS_LOCAL: 150,
  START_PLAYER_SOLDIERS: 10,
  CASTLE_GARRISON_COUNT: 10,
  MAX_PLAYER_SOLDIERS: 50,
  SAVE_KEY: 'kingdoms_of_war_save_v3',
  AUTOSAVE_MS: 20000,
  NON_GRAPHIC_COMBAT: true, // Strictly no blood, gore, or dismemberment
  CAPTURE_RADIUS: 15,
  CAPTURE_RATE_PER_UNIT: 4.5,
  CAMP_COST: { wood: 40, gold: 40 },
};

KOW.AI_DIFFICULTIES = {
  easy:   { label: 'Easy',   thinkSec: 18, incomeMult: 0.75, maxArmy: 10, raidChance: 0.16 },
  normal: { label: 'Normal', thinkSec: 14, incomeMult: 1.0,  maxArmy: 14, raidChance: 0.25 },
  hard:   { label: 'Hard',   thinkSec: 10, incomeMult: 1.25, maxArmy: 18, raidChance: 0.36 },
  expert: { label: 'Expert', thinkSec: 7,  incomeMult: 1.5,  maxArmy: 22, raidChance: 0.48 },
};

KOW.GRAPHICS_PRESETS = {
  low:    { label: 'Low (1GB RAM / Smooth)',   pixelRatio: 0.72, shadows: false, shadowMapSize: 512,  fogDensity: 0.0042, maxSoldiers: 90,  treeCount: 95,  rainCount: 40,  viewDist: 235, terrainSegs: 72,  antialias: false },
  medium: { label: 'Medium (Balanced Tablet)', pixelRatio: 0.95, shadows: false, shadowMapSize: 1024, fogDensity: 0.0030, maxSoldiers: 140, treeCount: 190, rainCount: 160, viewDist: 340, terrainSegs: 100, antialias: true },
  high:   { label: 'High (Crisp Visuals)',     pixelRatio: 1.2,  shadows: true,  shadowMapSize: 1024, fogDensity: 0.0022, maxSoldiers: 185, treeCount: 320, rainCount: 340, viewDist: 470, terrainSegs: 132, antialias: true },
  ultra:  { label: 'Ultra (Max Quality)',      pixelRatio: 1.45, shadows: true,  shadowMapSize: 2048, fogDensity: 0.0015, maxSoldiers: 220, treeCount: 440, rainCount: 560, viewDist: 620, terrainSegs: 140, antialias: true },
};

KOW.APPEARANCE_POOL = {
  skinTones: [0xf1c6a5, 0xe2b18d, 0xc9936d, 0xa8714a, 0x845434],
  hairColors: [0x2b1b12, 0x4e3524, 0x7a512a, 0xa67c3b, 0x6b6762],
  armorTints: [0x8b949e, 0x6e7680, 0x565c63, 0xa4acb5, 0x7a6c5d],
  helmetStyles: ['kettle', 'nasal', 'greathelm', 'sallet', 'hood'],
  shieldShapes: ['kite', 'round', 'heater'],
  builds: [0.92, 0.97, 1.0, 1.05, 1.1],
};

// 10 INDEPENDENT KINGDOMS — Every castle fights every other castle with its own unique color
// (until captured by the player or another kingdom, when it switches to the conqueror's color)
KOW.FACTIONS = [
  { id: 'player',     name: 'Valorian Crown',      color: 0x1d4ed8, hex: '#1d4ed8', accent: 0xfef08a, banner: '🦁' }, // Royal Blue
  { id: 'ironhold',   name: 'Ironhold Clan',       color: 0xb91c1c, hex: '#b91c1c', accent: 0xfecaca, banner: '⚔️' }, // Crimson Red
  { id: 'sunspire',   name: 'Sunspire Realm',      color: 0xeab308, hex: '#eab308', accent: 0x422006, banner: '☀️' }, // Golden Yellow
  { id: 'verdant',    name: 'Verdant Keep',        color: 0x059669, hex: '#059669', accent: 0xd1fae5, banner: '🌿' }, // Emerald Green
  { id: 'frostpeak',  name: 'Frostpeak Dominion',  color: 0xea580c, hex: '#ea580c', accent: 0xffedd5, banner: '🔥' }, // Fiery Orange
  { id: 'goldhaven',  name: 'Goldhaven Syndicate', color: 0x7e22ce, hex: '#7e22ce', accent: 0xf3e8ff, banner: '👑' }, // Royal Purple
  { id: 'riverwatch', name: 'Riverwatch Order',    color: 0x0891b2, hex: '#0891b2', accent: 0xcffafe, banner: '🌊' }, // Ocean Cyan
  { id: 'falcon',     name: 'Falcon Reach',        color: 0xdb2777, hex: '#db2777', accent: 0xfce7f3, banner: '🦅' }, // Magenta Rose
  { id: 'silvergate', name: 'Silvergate League',   color: 0x65a30d, hex: '#65a30d', accent: 0xecfccb, banner: '🛡️' }, // Lime Olive
  { id: 'pinecrest',  name: 'Pinecrest Wardens',   color: 0x92400e, hex: '#92400e', accent: 0xfef3c7, banner: '🌲' }, // Bronze Brown
];

// EXACTLY 10 MAIN CASTLES — 1 independent faction & unique color per castle
KOW.KINGDOM_SITES = [
  { id: 'site_player',     name: 'Royal Valoria',     faction: 'player',     x: 0,    z: 220,  rot: Math.PI },
  { id: 'site_ironhold',   name: 'Ironhold Bastion',  faction: 'ironhold',   x: 0,    z: -220, rot: 0 },
  { id: 'site_sunspire',   name: 'Sunspire Citadel',  faction: 'sunspire',   x: 340,  z: 20,   rot: -Math.PI / 2 },
  { id: 'site_verdant',    name: 'Verdant Keep',      faction: 'verdant',    x: -340, z: 40,   rot: Math.PI / 2 },
  { id: 'site_riverwatch', name: 'Riverwatch Fort',   faction: 'riverwatch', x: 260,  z: 620,  rot: Math.PI },
  { id: 'site_falcon',     name: 'Falcon Reach',      faction: 'falcon',     x: -520, z: -420, rot: 0.4 },
  { id: 'site_silvergate', name: 'Silvergate Keep',   faction: 'silvergate', x: 580,  z: 420,  rot: -2.4 },
  { id: 'site_pinecrest',  name: 'Pinecrest Outpost', faction: 'pinecrest',  x: -580, z: 460,  rot: 2.2 },
  { id: 'site_frostpeak',  name: 'Frostpeak Citadel', faction: 'frostpeak',  x: 0,    z: -620, rot: 0 },
  { id: 'site_goldhaven',  name: 'Goldhaven Hold',    faction: 'goldhaven',  x: 600,  z: -380, rot: -0.9 },
];

KOW.STARTING_RESOURCES = {
  gold: 0, wood: 180, stone: 140, iron: 60, food: 220, weapons: 6, armor: 6,
};

KOW.BUILDINGS = {
  wall:            { id: 'wall',            name: 'Castle Wall',        icon: '🧱', category: 'defense',  cost: { stone: 45, wood: 15 },          hp: 480, desc: 'Heavy stone battlement blocking enemy infantry.', effect: '+480 Wall HP' },
  gate:            { id: 'gate',            name: 'Main Gate',          icon: '🚪', category: 'defense',  cost: { wood: 55, stone: 60, iron: 20 },hp: 620, desc: 'Interactive iron-bound gate. Press E to open/close.', effect: 'Controllable Entry' },
  watchtower:      { id: 'watchtower',      name: 'Watchtower',         icon: '🗼', category: 'defense',  cost: { stone: 70, wood: 40 },          hp: 520, desc: 'High lookout tower extending territory sight.', effect: '+15% Sight & Def' },
  archer_tower:    { id: 'archer_tower',    name: 'Archer Tower',       icon: '🏹', category: 'defense',  cost: { wood: 75, stone: 65, iron: 15 },hp: 460, desc: 'Auto-fires non-graphic arrows at enemies.', effect: '38m Auto-Fire' },
  barracks:        { id: 'barracks',        name: 'Barracks',           icon: '⚔️', category: 'military', cost: { wood: 90, stone: 60, gold: 120 },hp: 420, desc: 'Trains infantry & guards faster.', effect: '+8 Army Cap' },
  stables:         { id: 'stables',         name: 'Stables',            icon: '🐎', category: 'military', cost: { wood: 110, gold: 160, food: 40 },hp: 380, desc: 'Houses warhorses for cavalry & knights.', effect: 'Unlocks Cavalry' },
  blacksmith:      { id: 'blacksmith',      name: 'Blacksmith',         icon: '🔨', category: 'economy',  cost: { stone: 85, iron: 55, gold: 140 },hp: 400, desc: 'Forges weapons and armor passively.', effect: '+1 Weapon/Armor' },
  storage:         { id: 'storage',         name: 'Storage House',      icon: '📦', category: 'economy',  cost: { wood: 70, stone: 40 },          hp: 340, desc: 'Increases maximum kingdom stockpiles.', effect: '+500 Max Cap' },
  farm:            { id: 'farm',            name: 'Farmstead',          icon: '🌾', category: 'economy',  cost: { wood: 45, gold: 50 },           hp: 220, desc: 'Produces Food continuously for your army.', effect: '+14 Food / 10s' },
  mine:            { id: 'mine',            name: 'Stone & Iron Mine',  icon: '⛏️', category: 'economy',  cost: { wood: 65, gold: 80 },           hp: 320, desc: 'Extracts Stone, Iron, and Gold.', effect: '+10S/+6I/+8G' },
  training_ground: { id: 'training_ground', name: 'Training Grounds',   icon: '🎯', category: 'military', cost: { wood: 65, gold: 90 },           hp: 280, desc: 'Boosts stamina recovery and combat XP.', effect: '+15% Stamina' },
  hospital:        { id: 'hospital',        name: 'Royal Hospital',     icon: '➕', category: 'support',  cost: { wood: 85, stone: 55, gold: 130 },hp: 360, desc: 'Treats retreated & injured soldiers safely.', effect: 'Heals Injured Soldiers' },
  medical_tent:    { id: 'medical_tent',    name: 'Medical Tent',       icon: '⛺', category: 'support',  cost: { wood: 35, gold: 45 },           hp: 200, desc: 'Field healing tent where wounded troops bandage & rest.', effect: 'Field Recovery Zone' },
  barricade:       { id: 'barricade',       name: 'Defense Barricade',  icon: '🛡️', category: 'defense',  cost: { wood: 35, iron: 10 },           hp: 260, desc: 'Defensive spikes slowing enemy cavalry.', effect: '+260 HP Slow' },
};

KOW.MARKET_PRICES = {
  wood:    { icon: '🪵', label: 'الخشب (Wood)',      sellPerUnit: 1.5, lots: [10, 50] },
  stone:   { icon: '🪨', label: 'الحجر (Stone)',     sellPerUnit: 2.0, lots: [10, 50] },
  iron:    { icon: '⛓️', label: 'الحديد (Iron)',     sellPerUnit: 4.0, lots: [10, 50] },
  food:    { icon: '🌾', label: 'الطعام (Food)',     sellPerUnit: 1.0, lots: [10, 50] },
  weapons: { icon: '⚔️', label: 'الأسلحة (Weapons)', sellPerUnit: 12.0, lots: [1, 5] },
  armor:   { icon: '🛡️', label: 'الدروع (Armor)',    sellPerUnit: 14.0, lots: [1, 5] },
};

KOW.SOLDIERS = {
  swordsman:      { id: 'swordsman',      name: 'Swordsman',      icon: '🗡️', cost: { gold: 40, food: 10 },            upkeepGold: 1, upkeepFood: 1, killReward: 20, hp: 100, stamina: 100, atk: 16, def: 6,  speed: 6.4,  range: 2.3, atkCooldown: 0.95, strongVs: 'Archers',            weakVs: 'Heavy Knights',   color: 0x6b7b8c, weapon: 'sword',      mount: false, shield: false },
  shield_warrior: { id: 'shield_warrior', name: 'Shield Warrior', icon: '🛡️', cost: { gold: 45, food: 10 },            upkeepGold: 1, upkeepFood: 1, killReward: 20, hp: 150, stamina: 95,  atk: 12, def: 13, speed: 5.5,  range: 2.2, atkCooldown: 1.15, strongVs: 'Archers',            weakVs: 'Spearmen',        color: 0x4b5d70, weapon: 'sword',      mount: false, shield: true },
  archer:         { id: 'archer',         name: 'Archer',         icon: '🏹', cost: { gold: 50, food: 10 },            upkeepGold: 1, upkeepFood: 1, killReward: 20, hp: 78,  stamina: 100, atk: 14, def: 3,  speed: 6.1,  range: 28,  atkCooldown: 1.6,  strongVs: 'Spearmen',           weakVs: 'Horse Cavalry',   color: 0x3b6e4c, weapon: 'bow',        mount: false, shield: false },
  spearman:       { id: 'spearman',       name: 'Spearman',       icon: '🔱', cost: { gold: 50, food: 10 },            upkeepGold: 1, upkeepFood: 1, killReward: 20, hp: 112, stamina: 100, atk: 18, def: 7,  speed: 5.9,  range: 3.4, atkCooldown: 1.1,  strongVs: 'Horse Cavalry',      weakVs: 'Archers',         color: 0x7c6a4a, weapon: 'spear',      mount: false, shield: false },
  heavy_knight:   { id: 'heavy_knight',   name: 'Heavy Knight',   icon: '🦾', cost: { gold: 95, food: 15, iron: 4 },   upkeepGold: 2, upkeepFood: 1, killReward: 20, hp: 215, stamina: 90,  atk: 25, def: 16, speed: 5.0,  range: 2.5, atkCooldown: 1.25, strongVs: 'Swordsmen',          weakVs: 'Siege Engineers', color: 0x9aa4b2, weapon: 'greatsword', mount: false, shield: true },
  cavalry:        { id: 'cavalry',        name: 'Horse Cavalry',  icon: '🐎', cost: { gold: 120, food: 18, iron: 5 },  upkeepGold: 3, upkeepFood: 2, killReward: 20, hp: 185, stamina: 130, atk: 27, def: 10, speed: 11.4, range: 3.2, atkCooldown: 1.15, strongVs: 'Archers',            weakVs: 'Spearmen',        color: 0x8b5a2b, weapon: 'spear',      mount: true,  shield: false },
  elite_guard:    { id: 'elite_guard',    name: 'Elite Guard',    icon: '👑', cost: { gold: 160, food: 20, iron: 6 },  upkeepGold: 4, upkeepFood: 2, killReward: 20, hp: 245, stamina: 120, atk: 30, def: 18, speed: 6.2,  range: 2.6, atkCooldown: 0.92, strongVs: 'All Infantry',       weakVs: 'Massed Archers',  color: 0xc9a227, weapon: 'sword',      mount: false, shield: true },
  siege_engineer: { id: 'siege_engineer', name: 'Siege Engineer', icon: '💣', cost: { gold: 110, food: 15, wood: 10 }, upkeepGold: 2, upkeepFood: 1, killReward: 20, hp: 120, stamina: 95,  atk: 42, def: 5,  speed: 4.8,  range: 3.0, atkCooldown: 1.9,  strongVs: 'Castle Gates/Walls', weakVs: 'Cavalry',         color: 0x5c4738, weapon: 'hammer',     mount: false, shield: false, siegeBonus: 2.8 },
};

KOW.ARMY_COMMANDS = [
  { id: 'follow',   label: 'Follow Me',        icon: '🧭', desc: 'Army escorts your warrior' },
  { id: 'attack',   label: 'Attack',           icon: '⚔️', desc: 'Engage nearest enemy forces' },
  { id: 'defend',   label: 'Defend',           icon: '🛡️', desc: 'Guard around your position' },
  { id: 'hold',     label: 'Hold Position',    icon: '✋', desc: 'Stand firm where ordered' },
  { id: 'retreat',  label: 'Retreat',          icon: '🏳️', desc: 'Fall back to your castle/camp' },
  { id: 'protect',  label: 'Protect Castle',   icon: '🏰', desc: 'Garrison and guard the gates' },
  { id: 'target',   label: 'Follow Target',    icon: '🎯', desc: 'March to selected map castle' },
  { id: 'line',     label: 'Defensive Line',   icon: '➖', desc: 'Form shield & spear wall' },
  { id: 'charge',   label: 'Charge!',          icon: '🐎', desc: 'Full-speed cavalry & infantry push' },
];

KOW.MISSIONS = [
  { id: 'm_defend',   title: 'Defend the Gate',       type: 'defend',    reward: { gold: 20, wood: 40, stone: 30 },   desc: 'Repel a raiding patrol approaching Royal Valoria.', target: 4, progress: 0, done: false },
  { id: 'm_recruit',  title: 'Raise a Garrison',      type: 'recruit',   reward: { gold: 20, food: 60, iron: 20 }, desc: 'Command at least 16 active soldiers in your army.', target: 16, progress: 0, done: false },
  { id: 'm_build',    title: 'Fortify the Keep',      type: 'build',     reward: { gold: 25, stone: 50, iron: 25 },desc: 'Construct or upgrade 3 castle buildings.', target: 3, progress: 0, done: false },
  { id: 'm_patrol',   title: 'Clear the Crossroads',  type: 'kill',      reward: { gold: 25, weapons: 4, armor: 3 },  desc: 'Defeat 6 enemy patrol soldiers across the valley.', target: 6, progress: 0, done: false },
  { id: 'm_siege',    title: 'Storm & Capture Keep',  type: 'capture',   reward: { gold: 50, iron: 60, stone: 60 },desc: 'Capture an enemy castle inside its keep ring.', target: 1, progress: 0, done: false },
  { id: 'm_heal',     title: 'Care for the Wounded',  type: 'heal',      reward: { gold: 20, food: 50 },           desc: 'Have an injured soldier independently retreat, bandage, and self-heal.', target: 1, progress: 0, done: false },
  { id: 'm_revenge',  title: 'Recapture Your Keep',   type: 'recapture', reward: { gold: 40, weapons: 5, armor: 4 },desc: 'If you lose a castle, establish a camp and reclaim it!', target: 1, progress: 0, done: false },
  { id: 'm_tourney',  title: 'Champion Tournament',   type: 'daily',     reward: { gold: 30, weapons: 4, armor: 4 },desc: 'Daily Challenge: Win 5 personal duels.', target: 5, progress: 0, done: false },
];
